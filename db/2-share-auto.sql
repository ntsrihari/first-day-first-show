-- Share Auto DJ: teaches the three scoring functions the new game. Same text as in schema.sql.
create or replace function private.worth(p_mode text, p_log jsonb, out pot numeric, out secs float8, out misses int, out n int, out exact boolean) language plpgsql immutable set search_path = '' as $$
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

create or replace function public.start_run(p_player uuid, p_run uuid, p_mode text, p_daily int default null) returns void language plpgsql security definer set search_path = '' as $$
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

create or replace function public.finish_run(p_player uuid, p_run uuid, p_how text, p_score int, p_log jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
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
