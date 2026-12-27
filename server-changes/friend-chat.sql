-- EduVerse: messages between friends, and friends' skies. Paste the whole file into the Supabase SQL editor and press
-- Run. Safe to run again.
-- Run these first: duels-ranked.sql (friends) and squad-chat.sql (the chat safety check). If you ever run
-- squad-chat.sql again, run this file again after it (both write the owner's "Chat reports" list).
--
--   Who          only two students who are friends right now can message each other or see each other's sky.
--                Removing a friend stops both at once.
--   Text only    one line, up to 300 characters. A "beam" is a message about one topic of a friend's planet.
--   Safety       the same word check as squad chat (no links, social apps or phone numbers), a speed limit, report
--                (it goes to the site owner), and the site owner's chat block also stops friend messages.
--   Sky          shared only if the student switches it on. It holds subject codes, one colour letter for each topic
--                and how lit each planet is (0 to 100). No words typed by anyone.
--   Kept         the last 500 messages of a pair, for up to 90 days (reported ones stay until reviewed).

do $$ begin
  if to_regprocedure('public.eduverse_ranked__rel(uuid,uuid)') is null then
    raise exception 'Run duels-ranked.sql first (it has friends), then run this file again.'; end if;
  if to_regclass('public.squad_chat_bans') is null or to_regprocedure('public.eduverse_chat__why(text)') is null then
    raise exception 'Run squad-chat.sql first, then run this file again.'; end if;
end $$;

create table if not exists public.friend_messages (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  ref text check (ref ~ '^[a-z0-9_]{1,20}/[a-z0-9_-]{1,40}$'),     -- a beam: which subject
  topic text check (topic ~ '^t[0-9]{1,3}$'),                      --         and which topic
  at timestamptz not null default now(),
  read_at timestamptz,
  deleted_at timestamptz,
  deleted_by text check (deleted_by in ('self', 'admin')),
  reported_at timestamptz,
  kept boolean not null default false                              -- the site owner looked at it and let it stay
);
create index if not exists friend_messages_pair_idx on public.friend_messages (least(from_user, to_user), greatest(from_user, to_user), id desc);
create index if not exists friend_messages_unread_idx on public.friend_messages (to_user) where read_at is null;
create index if not exists friend_messages_from_idx on public.friend_messages (from_user, at desc);

create table if not exists public.sky_shares (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  at timestamptz not null default now()
);

alter table public.friend_messages enable row level security;
alter table public.sky_shares enable row level security;
revoke all on public.friend_messages, public.sky_shares from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers (not callable by the site)

-- The friend behind a friend code. Anyone who is not my friend is refused.
create or replace function public.eduverse_dm__friend(p_me uuid, p_handle text)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid := public.eduverse_ranked__who(p_handle);
begin
  if v = p_me or public.eduverse_ranked__rel(p_me, v) <> 'friend' then
    raise exception 'You can only do that with your friends. Add them on the Friends page first.'; end if;
  return v;
end $$;

-- One message as the site shows it, for the student p_me.
create or replace function public.eduverse_dm__msg(m public.friend_messages, p_me uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'mine', m.from_user = p_me, 'at', m.at, 'gone', m.deleted_by,
    'reported', x.hid, 'seen', m.from_user = p_me and m.read_at is not null,
    'text', case when m.deleted_at is null and not x.hid then m.body end,
    'ref', case when m.deleted_at is null and not x.hid then m.ref end,
    'topic', case when m.deleted_at is null and not x.hid then m.topic end)
  from (select m.to_user = p_me and m.reported_at is not null and not m.kept as hid) x
$$;

-- ---------------------------------------------------------------- messages: what the site calls

-- My friends, newest conversation first, with the number of unread messages.
create or replace function public.eduverse_dm_threads()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('handle', t.card ->> 'handle', 'name', t.card ->> 'name', 'unread', t.unread,
           'last', case when (t.l).id is not null then public.eduverse_dm__msg(t.l, v_me) end)
           order by (t.l).id desc nulls last, t.card ->> 'name'), '[]'::jsonb) into v
    from (select public.eduverse_ranked__card(o.id, false) as card,
                 (select m from public.friend_messages m where least(m.from_user, m.to_user) = least(v_me, o.id)
                     and greatest(m.from_user, m.to_user) = greatest(v_me, o.id) order by m.id desc limit 1) as l,
                 (select count(*) from public.friend_messages m where m.to_user = v_me and m.from_user = o.id
                     and m.read_at is null and m.deleted_at is null and (m.reported_at is null or m.kept)) as unread
            from public.duel_friends f cross join lateral (select case when f.a = v_me then f.b else f.a end as id) o
           where f.state = 'friends' and (f.a = v_me or f.b = v_me)
             and not exists (select 1 from public.account_bans b where b.user_id = o.id)) t
   where t.card is not null;
  return jsonb_build_object('friends', v, 'blocked', exists (select 1 from public.squad_chat_bans b where b.user_id = v_me));
end $$;

-- p_after = 0: the newest messages (p_before > 0: the ones older than that). p_after > 0: only what is new since.
create or replace function public.eduverse_dm(p_handle text, p_after bigint default 0, p_before bigint default 0, p_seen boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_them uuid; v_list jsonb; v_gone jsonb; v_first bigint; v_more boolean := false;
        v_after bigint := greatest(coalesce(p_after, 0), 0); v_before bigint := greatest(coalesce(p_before, 0), 0);
begin
  v_them := public.eduverse_dm__friend(v_me, p_handle);
  with page as (
    select m.id from public.friend_messages m
     where least(m.from_user, m.to_user) = least(v_me, v_them) and greatest(m.from_user, m.to_user) = greatest(v_me, v_them)
       and (v_after = 0 or m.id > v_after) and (v_before = 0 or m.id < v_before)
     order by m.id desc limit 50)
  select coalesce(jsonb_agg(public.eduverse_dm__msg(m, v_me) order by m.id), '[]'::jsonb), min(m.id) into v_list, v_first
    from public.friend_messages m join page on page.id = m.id;
  if v_after = 0 and v_first is not null then
    v_more := exists (select 1 from public.friend_messages m where m.id < v_first
       and least(m.from_user, m.to_user) = least(v_me, v_them) and greatest(m.from_user, m.to_user) = greatest(v_me, v_them));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'by', m.deleted_by)), '[]'::jsonb) into v_gone
    from public.friend_messages m where v_after > 0 and m.id <= v_after and m.deleted_at > now() - interval '1 day'
     and least(m.from_user, m.to_user) = least(v_me, v_them) and greatest(m.from_user, m.to_user) = greatest(v_me, v_them);
  if coalesce(p_seen, false) and v_before = 0 then
    update public.friend_messages set read_at = now() where to_user = v_me and from_user = v_them and read_at is null;
  end if;
  return jsonb_build_object('name', public.eduverse_ranked__name(v_them), 'messages', v_list, 'gone', v_gone, 'more', v_more,
    'blocked', exists (select 1 from public.squad_chat_bans b where b.user_id = v_me));
end $$;

create or replace function public.eduverse_dm_send(p_handle text, p_body text, p_ref text default null, p_topic text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_them uuid; m public.friend_messages%rowtype; v text; v_why text;
        v_beam boolean := coalesce(p_ref, '') <> '' and coalesce(p_topic, '') <> '';
begin
  v_them := public.eduverse_dm__friend(v_me, p_handle);
  if exists (select 1 from public.squad_chat_bans b where b.user_id = v_me) then
    raise exception 'You cannot send chat messages. EduVerse turned chat off for your account.'; end if;
  v := public.eduverse_squad__line(p_body, 1000);
  if v = '' then raise exception 'Write a message first.'; end if;
  if char_length(v) > 300 then raise exception 'A message can have up to 300 characters.'; end if;
  perform pg_advisory_xact_lock(hashtext('friend-chat-' || v_me::text));
  if exists (select 1 from public.friend_messages where from_user = v_me and at > clock_timestamp() - interval '1.5 seconds') then
    raise exception 'Slow down a little.'; end if;
  if (select count(*) from public.friend_messages where from_user = v_me and at > now() - interval '1 minute') >= 15 then
    raise exception 'That is a lot of messages. Wait a minute.'; end if;
  if (select count(*) from public.friend_messages where from_user = v_me and at > now() - interval '1 day') >= 300 then
    raise exception 'You have reached today''s message limit.'; end if;
  if exists (select 1 from public.friend_messages where from_user = v_me and to_user = v_them and body = v and at > now() - interval '1 minute') then
    raise exception 'You already sent that.'; end if;
  v_why := public.eduverse_chat__why(v);
  if v_why is not null then raise exception '%', v_why; end if;
  insert into public.friend_messages (from_user, to_user, body, ref, topic, at)
  values (v_me, v_them, v, case when v_beam then p_ref end, case when v_beam then p_topic end, clock_timestamp()) returning * into m;
  -- keep the table small
  delete from public.friend_messages x
   where least(x.from_user, x.to_user) = least(v_me, v_them) and greatest(x.from_user, x.to_user) = greatest(v_me, v_them)
     and (x.reported_at is null or x.kept)
     and (x.at < now() - interval '90 days' or x.id <= (select y.id from public.friend_messages y
           where least(y.from_user, y.to_user) = least(v_me, v_them) and greatest(y.from_user, y.to_user) = greatest(v_me, v_them)
           order by y.id desc offset 500 limit 1));
  return public.eduverse_dm__msg(m, v_me);
end $$;

create or replace function public.eduverse_dm_delete(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  update public.friend_messages set deleted_at = coalesce(deleted_at, now()), deleted_by = coalesce(deleted_by, 'self')
   where id = p_id and from_user = v_me;
  if not found then raise exception 'That message was not found.'; end if;
end $$;

-- Report a message a friend sent me: it is hidden from me and shown to the site owner.
create or replace function public.eduverse_dm_report(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  if (select count(*) from public.friend_messages where to_user = v_me and reported_at > now() - interval '1 day') >= 20 then
    raise exception 'You have sent a lot of reports today. Please tell an adult you trust if something is wrong.'; end if;
  update public.friend_messages set reported_at = coalesce(reported_at, now()) where id = p_id and to_user = v_me;
  if not found then raise exception 'That message was not found.'; end if;
end $$;

-- How many friend messages I have not read (up to 99).
create or replace function public.eduverse_dm_unread()
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from (
    select 1 from public.friend_messages m
     where m.to_user = auth.uid() and m.read_at is null and m.deleted_at is null and (m.reported_at is null or m.kept)
       and public.eduverse_ranked__rel(m.to_user, m.from_user) = 'friend'
     limit 99) t
$$;

-- ---------------------------------------------------------------- friends' skies

-- Share my sky (p_data = {"p": [{"r": "olevel/phys5054", "s": "ggrann", "l": 45}]}) or stop sharing it (null).
create or replace function public.eduverse_sky_set(p_data jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) = 'null' then
    delete from public.sky_shares where user_id = v_me;
    return jsonb_build_object('shared', false);
  end if;
  if jsonb_typeof(p_data -> 'p') is distinct from 'array' then raise exception 'Your sky could not be shared.'; end if;
  if jsonb_array_length(p_data -> 'p') not between 1 and 10 then raise exception 'Choose 1 to 10 subjects first.'; end if;
  if exists (select 1 from jsonb_array_elements(p_data -> 'p') e
              where coalesce(e ->> 'r', '') !~ '^[a-z0-9_]{1,20}/[a-z0-9_-]{1,40}$' or coalesce(e ->> 's', 'x') !~ '^[nerag]{0,80}$'
                  or coalesce(e ->> 'l', '0') !~ '^(100|[0-9]{1,2})$') then
    raise exception 'Your sky could not be shared.'; end if;
  -- only the parts that are checked above are stored
  select jsonb_build_object('p', jsonb_agg(jsonb_build_object('r', e ->> 'r', 's', e ->> 's', 'l', coalesce((e ->> 'l')::integer, 0)))) into v from jsonb_array_elements(p_data -> 'p') e;
  insert into public.sky_shares (user_id, data) values (v_me, v)
  on conflict (user_id) do update set data = excluded.data, at = now();
  return jsonb_build_object('shared', true);
end $$;

-- Do I share mine, and which of my friends share theirs?
create or replace function public.eduverse_sky_list()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('handle', t.card ->> 'handle', 'name', t.card ->> 'name', 'shared', t.at is not null, 'at', t.at)
           order by (t.at is null), t.card ->> 'name'), '[]'::jsonb) into v
    from (select public.eduverse_ranked__card(o.id, false) as card, (select s.at from public.sky_shares s where s.user_id = o.id) as at
            from public.duel_friends f cross join lateral (select case when f.a = v_me then f.b else f.a end as id) o
           where f.state = 'friends' and (f.a = v_me or f.b = v_me)
             and not exists (select 1 from public.account_bans b where b.user_id = o.id)) t
   where t.card is not null;
  return jsonb_build_object('mine', exists (select 1 from public.sky_shares s where s.user_id = v_me), 'friends', v);
end $$;

create or replace function public.eduverse_sky_get(p_handle text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_them uuid; s public.sky_shares%rowtype;
begin
  v_them := public.eduverse_dm__friend(v_me, p_handle);
  select * into s from public.sky_shares where user_id = v_them;
  return jsonb_build_object('name', public.eduverse_ranked__name(v_them), 'shared', s.user_id is not null, 'at', s.at,
    'p', coalesce(s.data -> 'p', '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- the site owner
-- The same "Chat reports" list as squad chat. A friend message has a negative id here, so the two never mix up.

create or replace function public.eduverse_console_chat_reports()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  return jsonb_build_object(
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'squad', t.squad, 'text', t.body,
        'at', t.at, 'count', t.n, 'hidden', t.hidden) order by t.last desc)
      from (select * from (
              select m.id, public.eduverse_chat__name(m.user_id) as name, s.name as squad, m.body, m.at, m.deleted_at is not null as hidden,
                     count(*) as n, max(r.at) as last
                from public.squad_msg_reports r join public.squad_messages m on m.id = r.message_id join public.squads s on s.id = m.squad_id
               where not m.kept and coalesce(m.deleted_by, '') <> 'admin'
               group by m.id, s.name
              union all
              select -f.id, public.eduverse_chat__name(f.from_user), 'Friend message to ' || public.eduverse_chat__name(f.to_user), f.body, f.at,
                     true, 1, f.reported_at
                from public.friend_messages f
               where f.reported_at is not null and not f.kept and coalesce(f.deleted_by, '') <> 'admin') u
             order by last desc limit 50) t), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'at', b.at) order by b.at desc) from public.squad_chat_bans b), '[]'::jsonb));
end $$;

-- p_action: 'remove' or 'keep' a reported message, 'block' its sender from all chats, 'unblock' (p_id = the block).
create or replace function public.eduverse_console_chat_act(p_id bigint, p_action text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare m public.squad_messages%rowtype; f public.friend_messages%rowtype; v_who uuid;
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  if p_action = 'unblock' then delete from public.squad_chat_bans where id = p_id; return; end if;
  if p_action not in ('keep', 'remove', 'block') then raise exception 'Unknown action'; end if;
  if p_id < 0 then
    select * into f from public.friend_messages where id = -p_id;
    if f.id is null then raise exception 'That message is gone.'; end if;
    v_who := f.from_user;
    if p_action = 'keep' then update public.friend_messages set kept = true where id = f.id;
    else update public.friend_messages set deleted_at = now(), deleted_by = 'admin' where id = f.id; end if;
  else
    select * into m from public.squad_messages where id = p_id;
    if m.id is null then raise exception 'That message is gone.'; end if;
    v_who := m.user_id;
    if p_action = 'keep' then
      update public.squad_messages set kept = true, deleted_at = case when deleted_by = 'reports' then null else deleted_at end,
        deleted_by = nullif(deleted_by, 'reports') where id = m.id;
    else update public.squad_messages set deleted_at = now(), deleted_by = 'admin' where id = m.id; end if;
  end if;
  if p_action = 'block' then
    insert into public.squad_chat_bans (user_id, name) values (v_who, public.eduverse_chat__name(v_who)) on conflict (user_id) do nothing;
  end if;
end $$;

revoke execute on function public.eduverse_dm__friend(uuid, text), public.eduverse_dm__msg(public.friend_messages, uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_dm_threads(), public.eduverse_dm(text, bigint, bigint, boolean), public.eduverse_dm_send(text, text, text, text),
  public.eduverse_dm_delete(bigint), public.eduverse_dm_report(bigint), public.eduverse_dm_unread(), public.eduverse_sky_set(jsonb),
  public.eduverse_sky_list(), public.eduverse_sky_get(text), public.eduverse_console_chat_reports(), public.eduverse_console_chat_act(bigint, text) from public, anon;
grant execute on function public.eduverse_dm_threads(), public.eduverse_dm(text, bigint, bigint, boolean), public.eduverse_dm_send(text, text, text, text),
  public.eduverse_dm_delete(bigint), public.eduverse_dm_report(bigint), public.eduverse_dm_unread(), public.eduverse_sky_set(jsonb),
  public.eduverse_sky_list(), public.eduverse_sky_get(text), public.eduverse_console_chat_reports(), public.eduverse_console_chat_act(bigint, text) to authenticated;

notify pgrst, 'reload schema';
select 'Friend messages and friends'' skies are ready.' as result;
