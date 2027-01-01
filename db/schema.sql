-- First Day First Show: leaderboard and statistics.
-- Tables live in a schema the web API cannot see. The only way in is the few functions at the bottom.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.admins (id uuid primary key);
-- a player is a random id made in the browser. It is never shown to anyone else, because it is also their key.
create table private.players (
  id uuid primary key, name text, hidden boolean not null default false,
  first_at timestamptz not null default now(), last_at timestamptz not null default now());
create unique index players_name on private.players (lower(name));
create table private.runs (
  id uuid primary key, player uuid not null references private.players on delete cascade, mode text not null, daily_no int,
  started_at timestamptz not null default now(), ended_at timestamptz,
  how text check (how in ('won', 'lost', 'left', 'rejected')), score int, n int not null default 0);
create index runs_player on private.runs (player, started_at);
create index runs_started on private.runs (started_at);
create index runs_score on private.runs (mode, score desc) where score > 0;
create index runs_daily on private.runs (daily_no) where daily_no is not null;
create table private.answers (
  run uuid not null references private.runs on delete cascade, i int not null, item text not null, kind text not null, ok boolean not null, sec real not null, primary key (run, i));
create index answers_item on private.answers (item, kind);
-- request counts per minute, kept for an hour. The address is hashed and never stored next to a player.
create table private.calls (who text not null, minute timestamptz not null, n int not null default 1, primary key (who, minute));
create index calls_minute on private.calls (minute);
alter table private.admins enable row level security; alter table private.players enable row level security; alter table private.runs enable row level security;
alter table private.answers enable row level security; alter table private.calls enable row level security;

create function private.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.admins where id = auth.uid()) $$;

create function private.throttle() returns void language plpgsql security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; w text; c int;
begin
  w := md5(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'none') || private.today()::text);
  insert into private.calls as k (who, minute) values (w, date_trunc('minute', now())) on conflict (who, minute) do update set n = k.n + 1 returning n into c;
  if c > 240 then raise exception 'Too many requests. Try again in a minute.' using errcode = 'P0001'; end if;
  if random() < 0.01 then delete from private.calls where minute < now() - interval '1 hour'; end if;
end $$;

create function private.mult(streak int, a int, b int, c int) returns int language sql immutable set search_path = '' as $$ select case when streak >= c then 5 when streak >= b then 3 when streak >= a then 2 else 1 end $$;

-- What a list of moves is worth. Quizzes and the tower are exact. Rush and drop give the most that run could have made.
create function private.worth(p_mode text, p_log jsonb, out pot numeric, out secs float8, out misses int, out n int, out exact boolean) language plpgsql immutable set search_path = '' as $$
declare e jsonb; k text; ok boolean; s float8; streak int := 0; base int; v float8; i int := 0; hits int := 0; fares int := 0;
begin
  pot := 0; secs := 0; misses := 0; exact := p_mode not in ('rush', 'drop');
  for e in select value from jsonb_array_elements(p_log) loop
    i := i + 1; k := e ->> 1; ok := (e ->> 2)::boolean; s := (e ->> 3)::float8;
    if (e ->> 0) !~ '^[A-Za-z0-9_-]{1,60}$' or s < 0 or s > 120 then raise exception 'bad move'; end if;
    secs := secs + s;
    if p_mode = 'tower' then
      if k not in ('perfect', 'cut') then raise exception 'bad move'; end if;
      if ok then streak := streak + 1; else streak := 0; end if;
      pot := pot + floor((8 + i * 1.5) * case when ok then least(5, 1 + streak) else 1 end + 0.5); continue;
    end if;
    if p_mode = 'auto' then
      -- a wrong song costs no life, a passenger jumping out does, and a fare needs at least two songs first
      if k = 'fare' then fares := fares + 1; if fares * 2 > hits then raise exception 'bad move'; end if; pot := pot + 15;
      elsif k = 'left' then streak := 0; misses := misses + 1;
      elsif k = 'wrong' then streak := 0;
      elsif k ~ '^[sd][123]$' then streak := streak + 1; hits := hits + 1;
        pot := pot + (case right(k, 1) when '1' then 3 when '2' then 6 else 12 end) * (case left(k, 1) when 'd' then 2 else 1 end) * private.mult(streak, 3, 6, 9);
      else raise exception 'bad move'; end if;
      continue;
    end if;
    if not ok then streak := 0; misses := misses + 1; continue; end if;
    streak := streak + 1;
    if p_mode = 'rush' then pot := pot + (10 + i * 2) * 2 * private.mult(streak, 3, 6, 9) + 1;
    elsif p_mode = 'drop' then pot := pot + (case k when 't1' then 15 when 't2' then 50 when 't3' then 150 else 0 end) * 2 * private.mult(streak, 3, 6, 9) + 1;
    else
      base := case k when 'plot' then 14 when 'crew' then 10 when 'link' then 12 when 'odd' then 11 when 'trend' then 13 when 'first' then 11 end;
      if base is null then raise exception 'bad move'; end if;
      v := floor(greatest(1, least(3, 3 - (s - 2) * 0.25)) * 100 + 0.5) / 100;
      pot := pot + floor(base * v * private.mult(streak, 3, 6, 10) * case when p_mode = 'blast' then 1 else (i - 1) / 8 + 1 end + 0.5);
    end if;
  end loop;
  n := i;
end $$;

-- ---------- called by the game ----------
create function public.start_run(p_player uuid, p_run uuid, p_mode text, p_daily int default null) returns void language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  perform private.throttle();
  if p_mode not in ('daily', 'blast', 'meme', 'plot', 'crew', 'link', 'odd', 'first', 'mix', 'auto', 'rush', 'drop', 'tower') then raise exception 'bad mode'; end if;
  if (p_mode = 'daily') <> (p_daily is not null) or abs(p_daily - (now()::date - date '1970-01-01')) > 1 then raise exception 'bad day'; end if;
  insert into private.players (id) values (p_player) on conflict (id) do update set last_at = now();
  select count(*) into c from private.runs where player = p_player and started_at > now() - interval '10 minutes';
  if c >= 60 then raise exception 'Too many games. Try again soon.'; end if;
  insert into private.runs (id, player, mode, daily_no) values (p_run, p_player, p_mode, p_daily) on conflict (id) do nothing;
end $$;

-- How far a player has got, in case they never come back to finish.
create function public.save_progress(p_player uuid, p_run uuid, p_n int) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.throttle();
  update private.runs set n = greatest(n, least(p_n, 600)) where id = p_run and player = p_player and ended_at is null;
end $$;

create function public.finish_run(p_player uuid, p_run uuid, p_how text, p_score int, p_log jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r private.runs; w record; took float8; s int; h text := p_how; good boolean;
begin
  perform private.throttle();
  select * into r from private.runs where id = p_run and player = p_player for update;
  if r.id is null then raise exception 'no such game'; end if;
  if r.ended_at is not null then return jsonb_build_object('score', r.score, 'ok', r.how <> 'rejected'); end if;
  if p_how not in ('won', 'lost', 'left') or jsonb_typeof(p_log) <> 'array' or jsonb_array_length(p_log) > 600 then raise exception 'bad result'; end if;
  select * into w from private.worth(r.mode, p_log);
  took := extract(epoch from now() - r.started_at) + 4;
  if r.mode in ('auto', 'rush', 'drop', 'tower') then
    s := p_score;
    good := p_score >= 0 and w.misses <= 3 and case when w.exact then p_score = w.pot else p_score <= w.pot end
      and (r.mode <> 'auto' or took >= w.secs) and took >= w.n * case r.mode when 'auto' then 0.5 when 'rush' then 1.1 when 'drop' then 2 else 0.15 end;
  else
    -- a quarter is kept unless it was banked at an interval, or it is the blast
    s := case when h = 'won' or (r.mode = 'blast' and h <> 'left') then w.pot else floor(w.pot / 4 + 0.5) end;
    good := (r.mode = 'blast' or w.misses <= 3) and (h <> 'won' or r.mode = 'blast' or (w.n > 0 and w.n % 8 = 0))
      and took >= w.secs + greatest(0, w.n - 1) * case when r.mode = 'blast' then 0.45 else 0.8 end
      and (r.mode <> 'blast' or w.secs + greatest(0, w.misses - 1) * 3 <= 61) and abs(s - p_score) <= 1;
  end if;
  if not good then h := 'rejected'; s := null; end if;
  update private.runs set ended_at = now(), how = h, score = s, n = w.n where id = p_run;
  update private.players set last_at = now() where id = p_player;
  if good and r.mode <> 'tower' then
    insert into private.answers select p_run, (o - 1)::int, v ->> 0, case when r.mode = 'auto' then 'song' else v ->> 1 end, (v ->> 2)::boolean, (v ->> 3)::real from jsonb_array_elements(p_log) with ordinality t(v, o) where v ->> 1 not in ('fare', 'left');
  end if;
  return jsonb_build_object('score', s, 'ok', good);
end $$;

create function public.set_name(p_player uuid, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := regexp_replace(trim(p_name), '\s+', ' ', 'g'); flat text := regexp_replace(lower(p_name), '[^a-z஀-௿]', '', 'g');
begin
  perform private.throttle();
  if v !~ '^[A-Za-z0-9஀-௿ ._-]{2,16}$' or v !~ '[A-Za-z஀-௿]' then return '{"error":"Use 2 to 16 letters or numbers, with at least one letter."}'; end if;
  if v ~ '\d{5}' then return '{"error":"Leave out phone numbers and other long numbers."}'; end if;
  if flat ~ '(fuck|shit|cunt|bitch|nigg|rape|porn|whore|slut|thevdiya|thevidiya|otha$|ommala|punda|sunni$|koothi|baadu|தேவடியா|புண்டை|கூதி|admin|official)' then return '{"error":"Pick another name."}'; end if;
  if (select hidden from private.players where id = p_player) then return '{"error":"This player cannot use the leaderboard."}'; end if;
  insert into private.players (id, name) values (p_player, v) on conflict (id) do update set name = excluded.name, last_at = now();
  return jsonb_build_object('name', v);
exception when unique_violation then return '{"error":"Someone already has that name."}';
end $$;

-- Best score per player. Today's show counts only the first try. Names only: other players' ids never leave the database.
create function public.leaderboard(p_player uuid, p_scope text, p_mode text default null, p_daily int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare since timestamptz := case when p_scope = 'week' then date_trunc('week', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' else '-infinity' end; res jsonb;
begin
  perform private.throttle();
  if p_scope not in ('daily', 'week', 'all') then raise exception 'bad scope'; end if;
  with c as (
    select distinct on (r.player) r.player, r.score, r.mode, r.ended_at from private.runs r
    where r.score > 0 and case when p_scope = 'daily' then r.mode = 'daily' and r.daily_no = p_daily else r.started_at >= since and (p_mode is null or r.mode = p_mode) end
    order by r.player, case when p_scope = 'daily' then extract(epoch from r.started_at) else -r.score end, r.ended_at
  ), ranked as (
    select c.*, p.name, rank() over (order by c.score desc) rk from c join private.players p on p.id = c.player where not p.hidden and (p.name is not null or p.id = p_player)
  )
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'score', score, 'mode', mode, 'me', player = p_player) order by rk, ended_at) from (select * from ranked where name is not null order by rk, ended_at limit 25) t), '[]'),
    'me', (select jsonb_build_object('rank', rk, 'score', score, 'mode', mode) from ranked where player = p_player),
    'players', (select count(*) from ranked), 'name', (select name from private.players where id = p_player)) into res;
  return res;
end $$;

-- ---------- called by the owner's statistics page ----------
create function public.am_admin() returns boolean language sql stable security definer set search_path = '' as $$ select private.is_admin() $$;

create function public.admin_stats(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t date := private.today(); res jsonb; d int := greatest(1, least(p_days, 365));
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  with r as materialized (select r.*, (started_at at time zone 'Asia/Kolkata')::date as day, coalesce(how, case when started_at > now() - interval '30 minutes' then 'playing' else 'vanished' end) as fate from private.runs r),
  pd as materialized (select distinct player, day from r), f as materialized (select player, min(day) as day from pd group by 1), w as materialized (select * from r where day > t - d),
  days as (select x::date as day from generate_series(t - d + 1, t, interval '1 day') x)
  select jsonb_build_object(
    'players', jsonb_build_object('today', (select count(*) from pd where day = t), 'yesterday', (select count(*) from pd where day = t - 1), 'week', (select count(distinct player) from pd where day > t - 7), 'total', (select count(*) from f),
      'newToday', (select count(*) from f where day = t), 'named', (select count(*) from private.players where name is not null),
      'next', (select jsonb_build_object('of', count(*), 'back', count(*) filter (where exists (select 1 from pd where pd.player = f.player and pd.day = f.day + 1))) from f where f.day < t and f.day >= t - d),
      'seven', (select jsonb_build_object('of', count(*), 'back', count(*) filter (where exists (select 1 from pd where pd.player = f.player and pd.day between f.day + 1 and f.day + 7))) from f where f.day < t - 6 and f.day >= t - d - 6)),
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'new', (select count(*) from f where f.day = days.day), 'back', (select count(*) from pd where pd.day = days.day) - (select count(*) from f where f.day = days.day), 'runs', (select count(*) from r where r.day = days.day)) order by day) from days),
    'games', (select coalesce(jsonb_agg(g order by g ->> 'mode'), '[]') from (select jsonb_build_object('mode', mode, 'plays', count(*), 'players', count(distinct player), 'won', count(*) filter (where fate = 'won'), 'lost', count(*) filter (where fate = 'lost'), 'left', count(*) filter (where fate = 'left'),
      'vanished', count(*) filter (where fate = 'vanished'), 'playing', count(*) filter (where fate = 'playing'), 'rejected', count(*) filter (where fate = 'rejected'), 'avg', round(avg(score)), 'median', percentile_cont(0.5) within group (order by score), 'best', max(score),
      'secs', round(extract(epoch from percentile_cont(0.5) within group (order by ended_at - started_at)))) g from w group by mode) x),
    'questions', (select coalesce(jsonb_agg(q), '[]') from (select jsonb_build_object('item', a.item, 'kind', a.kind, 'seen', count(*), 'ok', count(*) filter (where a.ok), 'sec', round((avg(a.sec) filter (where a.ok))::numeric, 1)) q from private.answers a join w on w.id = a.run group by a.item, a.kind order by count(*) desc limit 1500) x),
    'quits', (select coalesce(jsonb_agg(q order by (q ->> 'at')::int), '[]') from (select jsonb_build_object('at', least(n, 24), 'quit', count(*)) q from w where mode in ('daily', 'mix', 'meme', 'plot', 'crew', 'link', 'odd', 'first') and fate in ('left', 'vanished') group by least(n, 24)) x),
    'quizRuns', (select count(*) from w where mode in ('daily', 'mix', 'meme', 'plot', 'crew', 'link', 'odd', 'first')),
    'latest', (select coalesce(jsonb_agg(q), '[]') from (select jsonb_build_object('run', r.id, 'player', p.id, 'name', p.name, 'hidden', p.hidden, 'mode', r.mode, 'score', r.score, 'at', r.ended_at) q from r join private.players p on p.id = r.player where r.score > 0 and p.name is not null order by r.score desc limit 60) x)) into res;
  return res;
end $$;

-- clear: take the name away. hide: also keep them off every board. show: undo hide. drop: delete one score.
create function public.admin_moderate(p_action text, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_action = 'clear' then update private.players set name = null where id = p_id;
  elsif p_action in ('hide', 'show') then update private.players set hidden = p_action = 'hide' where id = p_id;
  elsif p_action = 'drop' then update private.runs set score = null, how = 'rejected' where id = p_id;
  else raise exception 'bad action'; end if;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.start_run, public.save_progress, public.finish_run, public.set_name, public.leaderboard, public.am_admin, public.admin_stats, public.admin_moderate from public, anon, authenticated;
grant execute on function public.start_run, public.save_progress, public.finish_run, public.set_name, public.leaderboard to anon, authenticated;
grant execute on function public.am_admin, public.admin_stats, public.admin_moderate to authenticated;
