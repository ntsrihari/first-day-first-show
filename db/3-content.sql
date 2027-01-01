-- Films, memes and songs live here. The game reads approved ones, and only the owner can approve.
create table private.content (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,60}$'), kind text not null check (kind in ('film', 'meme', 'song')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000), flags jsonb not null default '[]' check (jsonb_typeof(flags) = 'array'),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  clues jsonb check (clues is null or jsonb_typeof(clues) = 'array'), -- the owner's own wording of a film's clues
  sort int not null default 0, added_at timestamptz not null default now(), decided_at timestamptz);
create index content_status on private.content (status, kind);
-- goes up with every change, so a browser that already has the newest content downloads nothing
create table private.content_version (one boolean primary key default true check (one), v bigint not null default 1);
insert into private.content_version default values;
-- working notes of the weekly pull, such as films it already looked at
create table private.notes (k text primary key check (k ~ '^[a-z-]{1,40}$'), v jsonb not null check (pg_column_size(v) < 400000));
-- short-lived keys for the weekly pull. Only a hash is stored. A key can add waiting items and nothing else.
create table private.ingest_keys (hash text primary key, until timestamptz not null);
alter table private.content enable row level security; alter table private.content_version enable row level security; alter table private.notes enable row level security; alter table private.ingest_keys enable row level security;

create function private.bump() returns trigger language plpgsql security definer set search_path = '' as $$ begin update private.content_version set v = v + 1 where one; return null; end $$;
create trigger content_changed after insert or update or delete on private.content for each statement execute function private.bump();

-- "on" is the day it was approved. Today's show uses only older items, so it stays the same for everyone all day.
create function public.game_content(p_version bigint default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare cur bigint := (select v from private.content_version);
begin
  perform private.throttle();
  if p_version = cur then return jsonb_build_object('version', cur); end if;
  return (select jsonb_build_object('version', cur,
    'films', coalesce(jsonb_agg(d order by sort, id) filter (where kind = 'film'), '[]'), 'memes', coalesce(jsonb_agg(d order by sort, id) filter (where kind = 'meme'), '[]'), 'songs', coalesce(jsonb_agg(d order by sort, id) filter (where kind = 'song'), '[]'))
    from (select id, kind, sort, data || jsonb_build_object('id', id, 'on', (decided_at at time zone 'Asia/Kolkata')::date - date '1970-01-01') || case when clues is null then '{}' else jsonb_build_object('clues', clues) end as d
      from private.content where status = 'approved' and (data ->> 'until' is null or data ->> 'until' >= (private.today() - 1)::text)) x);
end $$;

create function public.admin_content() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'flags', flags, 'status', status, 'clues', clues, 'added', added_at) order by added_at desc, sort, id), '[]') from private.content);
end $$;

create function public.admin_review(p_ids text[], p_status text, p_clues jsonb default null) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_clues is not null and (cardinality(p_ids) <> 1 or jsonb_typeof(p_clues) <> 'array' or jsonb_array_length(p_clues) not between 1 and 5) then raise exception 'bad clues'; end if;
  update private.content set status = p_status, clues = coalesce(p_clues, clues), decided_at = case when p_status = 'waiting' then null else now() end where id = any (p_ids);
  get diagnostics n = row_count; return n;
end $$;

create function private.check_key(p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.throttle();
  if not exists (select 1 from private.ingest_keys where hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') and until > now()) then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;
-- New items wait for approval. A waiting item can be corrected, and a trend's end date can move, but nothing approved changes its wording.
create function public.ingest_content(p_key text, p_items jsonb, p_notes jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare a int; u int;
begin
  perform private.check_key(p_key);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then raise exception 'bad items'; end if;
  with new as (select x ->> 'id' as id, x ->> 'kind' as kind, x -> 'data' as data, coalesce(x -> 'flags', '[]') as flags, coalesce((x ->> 'sort')::int, 0) as sort from jsonb_array_elements(p_items) x),
  done as (insert into private.content as c (id, kind, data, flags, sort) select id, kind, data, flags, sort from new
    on conflict (id) do update set data = case when c.status = 'waiting' then excluded.data else c.data || jsonb_build_object('until', excluded.data -> 'until') end, flags = case when c.status = 'waiting' then excluded.flags else c.flags end
    where c.kind = excluded.kind and ((c.status = 'waiting' and (c.data, c.flags) is distinct from (excluded.data, excluded.flags)) or (c.kind = 'meme' and c.data -> 'until' is distinct from excluded.data -> 'until')) returning (xmax = 0) as fresh)
  select count(*) filter (where fresh), count(*) filter (where not fresh) into a, u from done;
  insert into private.notes (k, v) select key, value from jsonb_each(p_notes) on conflict (k) do update set v = excluded.v;
  return jsonb_build_object('added', a, 'updated', u);
end $$;
create function public.export_content(p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_key(p_key);
  return jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'flags', flags, 'sort', sort, 'status', status) order by sort, id), '[]') from private.content), 'notes', (select coalesce(jsonb_object_agg(k, v), '{}') from private.notes));
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.game_content, public.admin_content, public.admin_review, public.ingest_content, public.export_content from public, anon, authenticated;
grant execute on function public.game_content, public.ingest_content, public.export_content to anon, authenticated;
grant execute on function public.admin_content, public.admin_review to authenticated;
