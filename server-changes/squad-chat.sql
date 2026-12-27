-- EduVerse: squad chat. Paste the whole file into the Supabase SQL editor and press Run. Safe to run again.
-- Run these first: squads.sql, squads-public.sql, user-tests.sql (the word check), owner-console.sql and awards.sql
-- (already in), then profile.sql (new).
--
--   Who          only the members of a squad read and write its chat. You see messages sent since you joined.
--   Text only    one line, up to 300 characters, with replies and reactions. No uploads, no private messages.
--   Safety       the site's word check; no links, social apps or phone numbers; a speed limit; any member can report or
--                mute; the squad owner can delete messages and remove members; two reports hide a message; the site
--                owner reviews reports in the command area and can block a student from all chats.
--   Kept         the last 1,000 messages of a squad, for up to 90 days (reported ones stay until reviewed).

do $$ begin
  if to_regprocedure('public.eduverse_squad__gate()') is null or to_regprocedure('public.eduverse_squad__line(text,integer)') is null then
    raise exception 'Run squads.sql and squads-public.sql first, then run this file again.'; end if;
  if to_regprocedure('public.eduverse_text_why(text)') is null then
    raise exception 'Run user-tests.sql first (it has the word check), then run this file again.'; end if;
  if to_regprocedure('public.eduverse_console_ok()') is null then
    raise exception 'Run owner-console.sql first, then run this file again.'; end if;
  if to_regclass('public.user_frame_worn') is null then
    raise exception 'Run awards.sql first, then run this file again.'; end if;
  if to_regclass('public.user_pictures') is null then
    raise exception 'Run profile.sql first, then run this file again.'; end if;
end $$;

create table if not exists public.squad_messages (
  id bigint generated always as identity primary key,
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text check (deleted_by in ('self', 'owner', 'reports', 'admin')),
  kept boolean not null default false                       -- the site owner looked at it and let it stay
);
create index if not exists squad_messages_squad_idx on public.squad_messages (squad_id, id desc);
create index if not exists squad_messages_user_idx on public.squad_messages (user_id, at desc);

create table if not exists public.squad_msg_reports (
  message_id bigint not null references public.squad_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create table if not exists public.squad_chat_mutes (
  user_id uuid not null references auth.users(id) on delete cascade,
  muted_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, muted_id)
);
create table if not exists public.squad_chat_bans (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default '',
  at timestamptz not null default now()
);
alter table public.squad_members add column if not exists chat_read bigint not null default 0;
alter table public.squad_messages add column if not exists reply_to bigint references public.squad_messages(id) on delete set null;
create table if not exists public.squad_msg_reactions (
  message_id bigint not null references public.squad_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '🔥', '🎉', '🤔')),
  primary key (message_id, user_id)
);
alter table public.squad_msg_reactions enable row level security;
revoke all on public.squad_msg_reactions from public, anon, authenticated;
drop function if exists public.eduverse_squad_chat_send(text);

alter table public.squad_messages enable row level security;
alter table public.squad_msg_reports enable row level security;
alter table public.squad_chat_mutes enable row level security;
alter table public.squad_chat_bans enable row level security;
revoke all on public.squad_messages, public.squad_msg_reports, public.squad_chat_mutes, public.squad_chat_bans from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers (not callable by the site)

create or replace function public.eduverse_chat__name(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nullif(split_part(btrim(p.full_name), ' ', 1), '') from public.profiles p where p.id = p_user), 'Student')
$$;

-- Why a message may not be sent, in words for the student. null = it may be sent.
create or replace function public.eduverse_chat__why(p text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text := lower(normalize(coalesce(p, ''), NFKC)); g text;
begin
  v := regexp_replace(v, '[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]', '', 'g');
  v := translate(v, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  g := public.eduverse_text_why(v);
  if g = 'selfharm' then
    return 'That was not sent. If you are thinking about hurting yourself, please tell an adult you trust now, or call your local emergency number.'; end if;
  if g = 'contact' or g = 'personal'
     or v ~ '\m(whatsapp|whats app|insta|instagram|snapchat|snap ?id|telegram|discord|tiktok|tik tok|facebook|messenger|skype|gmail|hotmail|yahoo|dm me|add me|my number|phone number)\M'
     or v ~ '([0-9][ ._()-]){7,}[0-9]'                     -- a number spelled out digit by digit
     or v ~ '[0-9]{3,5}[ ()-]+[0-9]{3,4}[ ()-]+[0-9]{3,4}'   -- a number typed in groups
     or v ~ '[[:alnum:]-]{2,}\.(com|net|org|pk|io|me|co|app|gg|ly)\M' then
    return 'For your safety, chat does not allow phone numbers, social media, links or other contact details.'; end if;
  if g is not null then return 'That message has something that is not allowed on EduVerse.'; end if;
  return null;
end $$;

-- One message as the site shows it, for the student p_me.
create or replace function public.eduverse_chat__msg(m public.squad_messages, p_me uuid, p_owner uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'name', public.eduverse_chat__name(m.user_id), 'mine', m.user_id = p_me,
    'owner', m.user_id = p_owner, 'at', m.at,
    'gone', m.deleted_by,
    'reported', r.yes,
    'text', case when m.deleted_at is null and not r.yes then m.body end,
    'reply', (select jsonb_build_object('id', q.id, 'name', public.eduverse_chat__name(q.user_id),
                 'text', case when q.deleted_at is null and not exists (select 1 from public.squad_msg_reports x where x.message_id = q.id and x.user_id = p_me)
                              and not exists (select 1 from public.squad_chat_mutes u where u.user_id = p_me and u.muted_id = q.user_id) then left(q.body, 90) end)
                from public.squad_messages q where q.id = m.reply_to and q.squad_id = m.squad_id
                 and q.at >= (select k.joined_at from public.squad_members k where k.user_id = p_me)),
    'pic', (select p.pic from public.user_pictures p where p.user_id = m.user_id),
    'frame', (select w.frame from public.user_frame_worn w join public.user_frames f on f.user_id = w.user_id and f.frame = w.frame
               where w.user_id = m.user_id and (f.until is null or f.until > now())))
  from (select exists (select 1 from public.squad_msg_reports x where x.message_id = m.id and x.user_id = p_me) as yes) r
$$;

-- ---------------------------------------------------------------- what the site calls

-- p_after = 0: the newest messages (p_before > 0: the ones older than that). p_after > 0: only what is new since.
-- p_seen: the chat is on the screen, so everything up to now counts as read.
create or replace function public.eduverse_squad_chat(p_after bigint default 0, p_before bigint default 0, p_seen boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); k public.squad_members%rowtype; v_owner uuid; v_list jsonb; v_gone jsonb;
        v_after bigint := greatest(coalesce(p_after, 0), 0); v_before bigint := greatest(coalesce(p_before, 0), 0);
        v_first bigint; v_more boolean := false; v_top bigint;
begin
  select * into k from public.squad_members where user_id = v_me;
  if k.user_id is null then return null; end if;
  select owner_id into v_owner from public.squads where id = k.squad_id;
  with page as (
    select m.* from public.squad_messages m
     where m.squad_id = k.squad_id and m.at >= k.joined_at
       and (v_after = 0 or m.id > v_after) and (v_before = 0 or m.id < v_before)
       and not exists (select 1 from public.squad_chat_mutes u where u.user_id = v_me and u.muted_id = m.user_id)
     order by m.id desc limit 50)
  select coalesce(jsonb_agg(public.eduverse_chat__msg((select x from public.squad_messages x where x.id = page.id), v_me, v_owner) order by page.id), '[]'::jsonb),
         min(page.id), max(page.id)
    into v_list, v_first, v_top from page;
  if v_after = 0 and v_first is not null then
    v_more := exists (select 1 from public.squad_messages m where m.squad_id = k.squad_id and m.at >= k.joined_at and m.id < v_first
       and not exists (select 1 from public.squad_chat_mutes u where u.user_id = v_me and u.muted_id = m.user_id));
  end if;
  -- messages the site already shows that were deleted or hidden in the last day
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'by', m.deleted_by)), '[]'::jsonb) into v_gone
    from public.squad_messages m where v_after > 0 and m.squad_id = k.squad_id and m.id <= v_after and m.deleted_at > now() - interval '1 day';
  if coalesce(p_seen, false) and v_before = 0 then
    select max(m.id) into v_top from public.squad_messages m where m.squad_id = k.squad_id;
    if v_top > k.chat_read then update public.squad_members set chat_read = v_top where user_id = v_me; end if;
  end if;
  return jsonb_build_object('messages', v_list, 'gone', v_gone, 'more', v_more, 'owner', v_owner = v_me,
    'squad', (select s.name from public.squads s where s.id = k.squad_id),
    'reactions', (select coalesce(jsonb_object_agg(z.id, z.r), '{}'::jsonb) from (
        select t.message_id as id, jsonb_build_object('list', jsonb_agg(jsonb_build_array(t.emoji, t.n) order by t.n desc, t.emoji),
                 'mine', max(t.emoji) filter (where t.me)) as r
          from (select x.message_id, x.emoji, count(*) as n, bool_or(x.user_id = v_me) as me
                  from public.squad_msg_reactions x
                  join (select y.id from public.squad_messages y where y.squad_id = k.squad_id and y.at >= k.joined_at and y.deleted_at is null
                         order by y.id desc limit 100) last on last.id = x.message_id
                 group by x.message_id, x.emoji) t
         group by t.message_id) z),
    'muted', (select count(*) from public.squad_chat_mutes u where u.user_id = v_me),
    'blocked', exists (select 1 from public.squad_chat_bans b where b.user_id = v_me));
end $$;

create or replace function public.eduverse_squad_chat_send(p_body text, p_reply bigint default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); k public.squad_members%rowtype; m public.squad_messages%rowtype;
        v text; v_why text; v_owner uuid;
begin
  select * into k from public.squad_members where user_id = v_me;
  if k.user_id is null then raise exception 'Join a squad first.'; end if;
  if exists (select 1 from public.squad_chat_bans b where b.user_id = v_me) then
    raise exception 'You cannot send chat messages. EduVerse turned chat off for your account.'; end if;
  v := public.eduverse_squad__line(p_body, 1000);
  if v = '' then raise exception 'Write a message first.'; end if;
  if char_length(v) > 300 then raise exception 'A message can have up to 300 characters.'; end if;
  perform pg_advisory_xact_lock(hashtext('squad-chat-' || v_me::text));
  if exists (select 1 from public.squad_messages where user_id = v_me and at > clock_timestamp() - interval '1.5 seconds') then
    raise exception 'Slow down a little.'; end if;
  if (select count(*) from public.squad_messages where user_id = v_me and at > now() - interval '1 minute') >= 15 then
    raise exception 'That is a lot of messages. Wait a minute.'; end if;
  if (select count(*) from public.squad_messages where user_id = v_me and at > now() - interval '1 day') >= 300 then
    raise exception 'You have reached today''s message limit.'; end if;
  if exists (select 1 from public.squad_messages where user_id = v_me and squad_id = k.squad_id and body = v and at > now() - interval '1 minute') then
    raise exception 'You already sent that.'; end if;
  v_why := public.eduverse_chat__why(v);
  if v_why is not null then raise exception '%', v_why; end if;
  insert into public.squad_messages (squad_id, user_id, body, at, reply_to) values (k.squad_id, v_me, v, clock_timestamp(),
    (select q.id from public.squad_messages q where q.id = p_reply and q.squad_id = k.squad_id and q.at >= k.joined_at and q.deleted_at is null)) returning * into m;
  -- keep the table small
  delete from public.squad_messages x where x.squad_id = k.squad_id
     and (x.at < now() - interval '90 days' or x.id <= (select y.id from public.squad_messages y where y.squad_id = k.squad_id order by y.id desc offset 1000 limit 1))
     and not exists (select 1 from public.squad_msg_reports r where r.message_id = x.id and not x.kept);
  select owner_id into v_owner from public.squads where id = k.squad_id;
  return public.eduverse_chat__msg(m, v_me, v_owner);
end $$;

-- My own message, or (for the squad owner) anyone's in the squad.
create or replace function public.eduverse_squad_chat_delete(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); m public.squad_messages%rowtype; v_owner uuid;
begin
  select x.* into m from public.squad_messages x join public.squad_members k on k.squad_id = x.squad_id and k.user_id = v_me where x.id = p_id;
  if m.id is null then raise exception 'That message was not found.'; end if;
  select owner_id into v_owner from public.squads where id = m.squad_id;
  if m.user_id <> v_me and v_owner <> v_me then raise exception 'Only the squad owner can delete other people''s messages.'; end if;
  update public.squad_messages set deleted_at = coalesce(deleted_at, now()), deleted_by = coalesce(deleted_by, case when m.user_id = v_me then 'self' else 'owner' end)
   where id = m.id;
end $$;

create or replace function public.eduverse_squad_chat_report(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); m public.squad_messages%rowtype;
begin
  select x.* into m from public.squad_messages x join public.squad_members k on k.squad_id = x.squad_id and k.user_id = v_me where x.id = p_id;
  if m.id is null or m.user_id = v_me then raise exception 'That message was not found.'; end if;
  if (select count(*) from public.squad_msg_reports where user_id = v_me and at > now() - interval '1 day') >= 20 then
    raise exception 'You have sent a lot of reports today. Please tell an adult you trust if something is wrong.'; end if;
  insert into public.squad_msg_reports (message_id, user_id) values (m.id, v_me) on conflict do nothing;
  if not m.kept and (select count(*) from public.squad_msg_reports where message_id = m.id) >= 2 then
    update public.squad_messages set deleted_at = coalesce(deleted_at, now()), deleted_by = coalesce(deleted_by, 'reports') where id = m.id;
  end if;
end $$;

-- Hide everything from the student who sent this message (only for me).
create or replace function public.eduverse_squad_chat_mute(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); v_them uuid;
begin
  select x.user_id into v_them from public.squad_messages x join public.squad_members k on k.squad_id = x.squad_id and k.user_id = v_me where x.id = p_id;
  if v_them is null or v_them = v_me then raise exception 'That message was not found.'; end if;
  insert into public.squad_chat_mutes (user_id, muted_id) values (v_me, v_them) on conflict do nothing;
end $$;

create or replace function public.eduverse_squad_chat_unmute()
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  delete from public.squad_chat_mutes where user_id = public.eduverse_squad__gate();
end $$;

-- One reaction per student per message; '' takes it off.
create or replace function public.eduverse_squad_chat_react(p_id bigint, p_emoji text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate();
begin
  if not exists (select 1 from public.squad_messages x join public.squad_members k on k.squad_id = x.squad_id and k.user_id = v_me
                  where x.id = p_id and x.deleted_at is null and x.at >= k.joined_at) then raise exception 'That message was not found.'; end if;
  if exists (select 1 from public.squad_chat_bans b where b.user_id = v_me) then raise exception 'EduVerse turned chat off for your account.'; end if;
  if coalesce(p_emoji, '') = '' then delete from public.squad_msg_reactions where message_id = p_id and user_id = v_me;
  else insert into public.squad_msg_reactions (message_id, user_id, emoji) values (p_id, v_me, p_emoji)
         on conflict (message_id, user_id) do update set emoji = excluded.emoji; end if;
end $$;

-- How many messages I have not read (up to 99).
create or replace function public.eduverse_squad_chat_unread()
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from (
    select 1 from public.squad_members k join public.squad_messages m on m.squad_id = k.squad_id
     where k.user_id = auth.uid() and m.id > k.chat_read and m.at >= k.joined_at and m.user_id <> k.user_id and m.deleted_at is null
       and not exists (select 1 from public.squad_chat_mutes u where u.user_id = k.user_id and u.muted_id = m.user_id)
     limit 99) t
$$;

-- ---------------------------------------------------------------- the site owner

create or replace function public.eduverse_console_chat_reports()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  return jsonb_build_object(
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', public.eduverse_chat__name(t.user_id), 'squad', t.squad, 'text', t.body,
        'at', t.at, 'count', t.n, 'hidden', t.deleted_at is not null) order by t.last desc)
      from (select m.id, m.user_id, m.body, m.at, m.deleted_at, s.name as squad, count(*) as n, max(r.at) as last
              from public.squad_msg_reports r join public.squad_messages m on m.id = r.message_id join public.squads s on s.id = m.squad_id
             where not m.kept and coalesce(m.deleted_by, '') <> 'admin'
             group by m.id, s.name order by max(r.at) desc limit 50) t), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'at', b.at) order by b.at desc) from public.squad_chat_bans b), '[]'::jsonb));
end $$;

-- p_action: 'remove' or 'keep' a reported message, 'block' its sender from all chats, 'unblock' (p_id = the block).
create or replace function public.eduverse_console_chat_act(p_id bigint, p_action text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare m public.squad_messages%rowtype;
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  if p_action = 'unblock' then delete from public.squad_chat_bans where id = p_id; return; end if;
  select * into m from public.squad_messages where id = p_id;
  if m.id is null then raise exception 'That message is gone.'; end if;
  if p_action = 'keep' then
    update public.squad_messages set kept = true, deleted_at = case when deleted_by = 'reports' then null else deleted_at end,
      deleted_by = nullif(deleted_by, 'reports') where id = m.id;
  elsif p_action in ('remove', 'block') then
    update public.squad_messages set deleted_at = now(), deleted_by = 'admin' where id = m.id;
    if p_action = 'block' then
      insert into public.squad_chat_bans (user_id, name) values (m.user_id, public.eduverse_chat__name(m.user_id)) on conflict (user_id) do nothing;
    end if;
  else raise exception 'Unknown action'; end if;
end $$;

revoke execute on function public.eduverse_chat__name(uuid), public.eduverse_chat__why(text), public.eduverse_chat__msg(public.squad_messages, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.eduverse_squad_chat(bigint, bigint, boolean), public.eduverse_squad_chat_send(text, bigint), public.eduverse_squad_chat_delete(bigint),
  public.eduverse_squad_chat_react(bigint, text),
  public.eduverse_squad_chat_report(bigint), public.eduverse_squad_chat_mute(bigint), public.eduverse_squad_chat_unmute(), public.eduverse_squad_chat_unread(),
  public.eduverse_console_chat_reports(), public.eduverse_console_chat_act(bigint, text) from public, anon;
grant execute on function public.eduverse_squad_chat(bigint, bigint, boolean), public.eduverse_squad_chat_send(text, bigint), public.eduverse_squad_chat_delete(bigint),
  public.eduverse_squad_chat_react(bigint, text),
  public.eduverse_squad_chat_report(bigint), public.eduverse_squad_chat_mute(bigint), public.eduverse_squad_chat_unmute(), public.eduverse_squad_chat_unread(),
  public.eduverse_console_chat_reports(), public.eduverse_console_chat_act(bigint, text) to authenticated;

notify pgrst, 'reload schema';
select 'Squad chat is ready.' as result;
