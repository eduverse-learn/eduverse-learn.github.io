-- EduVerse server setup, file 4 of 6: squads of up to 15 and public squads, then the Arena weekly tournament.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- EduVerse: squads of up to 15 members, and PUBLIC squads (find a squad and join it with one tap), each with an emblem
-- and a motto, and tools for the squad's owner.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER squads.sql (that step is also inside squads-and-challenges.sql and ALL-NEW-FEATURES.sql).
-- It takes the place of squads-10.sql (squads of 10): a database that already ran squads-10.sql is upgraded by this
-- file, and a new database does not need squads-10.sql at all.
--
-- What it does to a database that is already in use
--   * Nothing is deleted. Every squad keeps its members, its code, its goal and its owner.
--   * Every squad that exists stays INVITE ONLY (joined with its 6-letter code, as before) until its owner makes it public.
--   * Squads can now have 15 members (the number is members_max in the list of numbers below).
--   * New columns on public.squads (public or not, emblem, colour, motto, a hold after reports) and one on
--     public.squad_members (a key the owner's buttons use). Two new tables: public.squad_log and public.squad_reports.
--   * It REPLACES these functions of squads.sql with newer ones that take the same input and give the same answer, so a
--     browser that still has the older site keeps working: eduverse_squad_create(text), eduverse_squad_join(text),
--     eduverse_squad_leave(), eduverse_my_squad() (more is added to its answer) and eduverse_squad_top().
--     eduverse_squad_set_goal(integer) is not touched.
--
-- IMPORTANT: squads.sql, squads-and-challenges.sql and ALL-NEW-FEATURES.sql (and the old squads-10.sql) contain the
--            older versions of those functions. If you ever run one of them again, run THIS file again straight
--            afterwards. Nothing is lost in between; the squad size and the limits below are simply not applied
--            until you do.
--
-- =================================================================================================================
-- THE RULES, in one place
-- =================================================================================================================
--   A squad      up to 15 members. A student is in one squad at a time.
--   Two kinds    PUBLIC: it is on the "Find a squad" list and anyone can join it with one tap while it has room.
--                INVITE ONLY: joined with the 6-letter code. (The code also works for a public squad.)
--                The squad's owner chooses, and can change it at any time.
--   Identity     a name (as before), an emblem and a colour from a fixed list (no pictures can be uploaded), and an
--                optional motto of at most 60 characters. No chat and no messages between students.
--   The motto    letters, numbers (at most 4 digits) and plain punctuation only (no @ and no /), nothing that looks
--                like a web address, and no names of chat apps. It also goes through the same name check squad names
--                use, and through the word check of "My tests" when that step has been run (rude, hateful, violent
--                or sexual words, adverts, contact details).
--                A squad's NAME goes through the same checks before the squad can be public.
--   The owner    can make the squad public or invite only, change the emblem and the motto, make a new invite code,
--                remove a member, and pass the squad on to another member.
--   Owner leaves if the owner leaves without passing the squad on, the member who has been in the squad longest becomes
--                the owner (as before; an account that is suspended is only chosen when there is nobody else).
--                When the last member leaves, the squad is deleted (as before).
--   Limits       * joining: a student can join or create at most 3 squads in 24 hours (this stops squad hopping, for
--                  example to spread Monthly Boss damage over many squads)
--                * creating: 10 minutes between two squads made by the same student (as before)
--                * wrong codes: 15 in an hour, then the student waits (as before)
--                * removed by the owner: that student cannot join the same squad again for 7 days (by the list or by code)
--                * the owner: at most 10 removals a day, 30 changes an hour, 5 new invite codes a day
--                * reports: a student can report at most 5 squads a day, and each squad only once
--   Reports      every squad on the public list has a "Report" button. When 3 different students have reported a
--                squad, it goes off the public list for 7 days (it becomes invite only) and its motto is cleared.
--                Its owner can make it public again after that. To see the reports (SQL Editor):
--                  select s.name, s.motto, count(*) as reports, max(r.at) as newest
--                    from public.squad_reports r join public.squads s on s.id = r.squad_id group by s.id order by 3 desc;
--                To take one squad off the public list for good:
--                  update public.squads set is_public = false, motto = '', public_hold_until = 'infinity' where name = 'THE NAME';
--                To let it be public again: update public.squads set public_hold_until = null where name = 'THE NAME';
--   Suspended    a suspended account cannot create, join, change or report anything; a squad whose owner is suspended
--                is not on the public list.
--   Privacy      the public list shows a squad's name, emblem, motto, number of members and XP this week. Never a
--                student: no names, no player codes, no ids of accounts.
--   Weeks        a week runs from Monday 00:00 to Monday 00:00 in UTC (world time), the same for every student. The
--                site shows a countdown and, where a moment is named, the student's own clock.

do $$ begin
  if to_regclass('public.squads') is null or to_regclass('public.squad_members') is null or to_regclass('public.squad_join_fails') is null then
    raise exception 'Run squads.sql first (the study squads step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- (The site reads members_max from the server. The emblem and colour lists must match the drawings in squads.js.)
-- =================================================================================================================
create or replace function public.eduverse_squad__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'members_max',     15,   -- most members one squad can have
    'joins_day',       3,    -- squads one student can join or create in 24 hours
    'create_wait_min', 10,   -- minutes between two squads created by the same student
    'fails_hour',      15,   -- wrong invite codes in an hour before the student has to wait
    'removed_days',    7,    -- a member the owner removed cannot join that squad again for this many days
    'removes_day',     10,   -- members one squad's owner can remove in 24 hours
    'edits_hour',      30,   -- changes (public or not, emblem, motto, new owner) an owner can make in an hour
    'codes_day',       5,    -- new invite codes an owner can make in 24 hours
    'motto_max',       60,   -- longest motto, in characters
    'find_page',       10,   -- squads on one page of the public list
    'reports_day',     5,    -- squads one student can report in 24 hours
    'reports_hide',    3,    -- this many different reporters take a squad off the public list ...
    'hold_days',       7,    -- ... for this many days
    'emblems', jsonb_build_array('star', 'bolt', 'flame', 'book', 'crown', 'leaf', 'atom', 'peak', 'moon', 'sun', 'gem',
                                 'rocket', 'compass', 'anchor', 'flag', 'wave'),
    'colors',  jsonb_build_array('gold', 'teal', 'green', 'rose', 'blue', 'violet')
  )
$$;

-- =================================================================================================================
-- Tables. All closed: the site can only use the functions below.
-- =================================================================================================================
alter table public.squads add column if not exists is_public boolean not null default false;
alter table public.squads add column if not exists emblem text;             -- null = not chosen yet: a steady one is shown
alter table public.squads add column if not exists emblem_color text;       -- null = not chosen yet
alter table public.squads add column if not exists motto text not null default '' check (char_length(motto) <= 80);
alter table public.squads add column if not exists public_hold_until timestamptz;   -- off the public list until then (reports)
-- a key for each membership, so the owner's buttons can name a member without the site ever seeing an account id
alter table public.squad_members add column if not exists mkey uuid not null default gen_random_uuid();
create unique index if not exists squad_members_mkey_idx on public.squad_members (mkey);
create index if not exists squads_public_idx on public.squads (is_public) where is_public;

-- What happened, for the limits: create, join, leave, removed (user_id = the member who was removed), edit and code
-- (by the owner) and report. squad_id has no link to public.squads on purpose: the rows stay when a squad is deleted.
create table if not exists public.squad_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  squad_id uuid,
  kind text not null check (kind in ('create', 'join', 'leave', 'removed', 'edit', 'code', 'report')),
  at timestamptz not null default now()
);
create index if not exists squad_log_user_idx on public.squad_log (user_id, kind, at desc);
create index if not exists squad_log_squad_idx on public.squad_log (squad_id, kind, at desc);

-- One row for each (squad, student who reported it). counted = it was already used to take the squad off the list.
create table if not exists public.squad_reports (
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  counted boolean not null default false,
  primary key (squad_id, user_id)
);

alter table public.squad_log enable row level security;
alter table public.squad_reports enable row level security;
revoke all on public.squad_log, public.squad_reports from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- Every new site function starts here: the caller must be signed in and not suspended. Returns the caller's id.
create or replace function public.eduverse_squad__gate()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return auth.uid();
end $$;

-- The start of this week: Monday 00:00 UTC, whatever the database's own time zone setting is.
create or replace function public.eduverse_squad__week()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'
$$;

-- One line of text: control characters removed, spaces tidied, trimmed, cut to p_max.
create or replace function public.eduverse_squad__line(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select btrim(left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', ' ', 'g'), '[[:space:]]+', ' ', 'g')), p_max))
$$;

-- "1 day", "3 days"
create or replace function public.eduverse_squad__count(p_n integer, p_word text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select p_n::text || ' ' || p_word || case when p_n = 1 then '' else 's' end
$$;

-- May this text be shown to other students (a motto, or the name of a public squad)? See "The motto" at the top.
create or replace function public.eduverse_squad__text_ok(p text)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text := lower(coalesce(p, '')); v_ok boolean;
begin
  if btrim(v) = '' then return true; end if;
  -- letters (of any language), digits, spaces and plain punctuation only: no @ / \ _ = < > and no pictures
  if v ~ '[^[:alpha:][:digit:] .,!?''’:&()*+%#-]' then return false; end if;
  -- at most 4 digits, in any script (a phone number can be written in Urdu or Arabic digits too)
  if char_length(regexp_replace(v, '[^0-9٠-٩۰-۹०-९০-৯０-９]', '', 'g')) > 4 then return false; end if;
  if v ~ '\mwww\M' or v ~ '[[:alnum:]]\.[[:alpha:]]{2}' then return false; end if;      -- looks like a web address
  if v ~ '\m(whatsapp|whats app|insta|instagram|snapchat|snap|telegram|discord|tiktok|tik tok|facebook|messenger|skype|gmail|hotmail|yahoo|e-?mail|dm me|add me|call me|text me|msg me|message me|follow me|my number|phone number|dot com)\M' then
    return false;
  end if;
  if to_regprocedure('public.eduverse_username_ok(text)') is not null then
    execute 'select public.eduverse_username_ok($1)' into v_ok using p;
    if not coalesce(v_ok, false) then return false; end if;
  end if;
  if to_regprocedure('public.eduverse_text_ok(text)') is not null then
    execute 'select public.eduverse_text_ok($1)' into v_ok using p;
    if not coalesce(v_ok, false) then return false; end if;
  end if;
  return true;
end $$;

-- The emblem and the colour that are shown for a squad: the chosen one, or (nothing chosen yet, or one that is no
-- longer on the list) a steady one worked out from the squad's id, so squads do not all look the same.
create or replace function public.eduverse_squad__pick(p_squad uuid, p_chosen text, p_list text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case when p_chosen is not null and (c.l ? p_chosen) then p_chosen
              else c.l ->> (mod(abs(hashtext(p_list || p_squad::text)::bigint), jsonb_array_length(c.l)))::integer end
    from (select public.eduverse_squad__cfg() -> p_list as l) c
$$;

-- A new invite code: 6 characters from 32 (no 0, O, 1 or I) that no squad has.
create or replace function public.eduverse_squad__newcode()
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text; i integer := 0;
begin
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.squads where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  return v_code;
end $$;

-- Raises a plain message when the student has joined or created too many squads in the last 24 hours.
create or replace function public.eduverse_squad__join_limit(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer; v_first timestamptz; v_hours integer;
begin
  select count(*), min(l.at) into v_n, v_first from public.squad_log l
   where l.user_id = p_user and l.kind in ('create', 'join') and l.at > now() - interval '24 hours';
  if v_n >= (public.eduverse_squad__cfg() ->> 'joins_day')::integer then
    v_hours := greatest(1, ceil(extract(epoch from (v_first + interval '24 hours' - now())) / 3600.0)::integer);
    raise exception 'You have joined % in the last day. You can join another one in about %.',
      public.eduverse_squad__count(v_n, 'squad'), public.eduverse_squad__count(v_hours, 'hour');
  end if;
end $$;

-- Puts a student into a squad. One at a time for each squad (a lock), so a squad can never get more members than
-- members_max however many students tap "Join" in the same moment. Returns the squad's name.
-- p_public = the student came from the public list (the squad must still be public and not on hold).
create or replace function public.eduverse_squad__enter(p_user uuid, p_squad uuid, p_public boolean)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare c jsonb := public.eduverse_squad__cfg(); v_max integer := (public.eduverse_squad__cfg() ->> 'members_max')::integer;
        s public.squads%rowtype; v_n integer; v_until timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext(p_squad::text));
  select * into s from public.squads where id = p_squad;
  if not found then raise exception 'That squad is no longer there. Pick another one.'; end if;
  if p_public and (not s.is_public or coalesce(s.public_hold_until > now(), false)) then
    raise exception 'This squad is invite only now. Ask one of its members for the code.';
  end if;
  select max(l.at) + make_interval(days => (c ->> 'removed_days')::integer) into v_until
    from public.squad_log l where l.user_id = p_user and l.squad_id = p_squad and l.kind = 'removed';
  if v_until is not null and v_until > now() then
    raise exception 'The owner of this squad removed you. You can join it again in %, or pick another squad.',
      public.eduverse_squad__count(greatest(1, ceil(extract(epoch from (v_until - now())) / 86400.0)::integer), 'day');
  end if;
  select count(*) into v_n from public.squad_members where squad_id = p_squad;
  if v_n >= v_max then
    if p_public then raise exception 'This squad has just filled up (% members). Pick another one.', v_max; end if;
    raise exception 'This squad is full (% members).', v_max;
  end if;
  begin
    insert into public.squad_members (squad_id, user_id) values (p_squad, p_user);
  exception when unique_violation then
    raise exception 'Leave your current squad first.';
  end;
  insert into public.squad_log (user_id, squad_id, kind) values (p_user, p_squad, 'join');
  return s.name;
end $$;

-- Creates a squad for a student and makes them its first member and its owner. Returns the squad's id.
create or replace function public.eduverse_squad__create(p_user uuid, p_name text, p_public boolean, p_emblem text, p_color text, p_motto text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare c jsonb := public.eduverse_squad__cfg();
        v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', ' ', 'g')), 30);
        v_motto text := public.eduverse_squad__line(p_motto, (public.eduverse_squad__cfg() ->> 'motto_max')::integer);
        v_emblem text := nullif(lower(btrim(coalesce(p_emblem, ''))), ''); v_color text := nullif(lower(btrim(coalesce(p_color, ''))), '');
        v_wait interval := make_interval(mins => (public.eduverse_squad__cfg() ->> 'create_wait_min')::integer); v_id uuid;
begin
  if char_length(v_name) < 2 then raise exception 'Give your squad a name (2 to 30 characters).'; end if;
  if not public.eduverse_username_ok(v_name) then raise exception 'That squad name is not allowed.'; end if;
  perform pg_advisory_xact_lock(hashtext('squad-user:' || p_user::text));
  if exists (select 1 from public.squad_members where user_id = p_user) then raise exception 'Leave your current squad first.'; end if;
  if exists (select 1 from public.squads where owner_id = p_user and created_at > now() - v_wait)
     or exists (select 1 from public.squad_log l where l.user_id = p_user and l.kind = 'create' and l.at > now() - v_wait) then
    raise exception 'Please wait a few minutes before creating another squad.'; end if;
  perform public.eduverse_squad__join_limit(p_user);
  if v_emblem is not null and not ((c -> 'emblems') ? v_emblem) then raise exception 'Choose an emblem from the list.'; end if;
  if v_color is not null and not ((c -> 'colors') ? v_color) then raise exception 'Choose a colour from the list.'; end if;
  if not public.eduverse_squad__text_ok(v_motto) then
    raise exception 'That motto is not allowed. Use plain, kind words, with no names of apps, links or phone numbers.'; end if;
  -- every squad's name is seen by all students (leaderboard, Study hall, Boss), so invite-only names follow the rule too
  if not public.eduverse_squad__text_ok(v_name) then
    raise exception 'That squad name is not allowed. Use letters and numbers, with no names of apps, links or phone numbers.'; end if;
  if coalesce(p_public, false) then
    if exists (select 1 from public.squads q where q.is_public and lower(q.name) = lower(v_name)) then
      raise exception 'A public squad already has that name. Choose another name.'; end if;
  end if;
  insert into public.squads (name, code, owner_id, is_public, emblem, emblem_color, motto)
    values (v_name, public.eduverse_squad__newcode(), p_user, coalesce(p_public, false), v_emblem, v_color, v_motto) returning id into v_id;
  insert into public.squad_members (squad_id, user_id) values (v_id, p_user);
  insert into public.squad_log (user_id, squad_id, kind) values (p_user, v_id, 'create');
  return v_id;
end $$;

-- The squad a student is in, as the site shows it (null = no squad). See eduverse_my_squad() for the shape.
create or replace function public.eduverse_squad__view(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_id uuid; r jsonb; wk timestamptz := public.eduverse_squad__week(); c jsonb := public.eduverse_squad__cfg();
begin
  select squad_id into v_id from public.squad_members where user_id = p_user;
  if v_id is null then return null; end if;
  select jsonb_build_object('name', s.name, 'code', s.code, 'weekly_goal', s.weekly_goal, 'is_owner', s.owner_id = p_user,
    'week_starts', wk, 'week_ends', wk + interval '7 days', 'max', (c ->> 'members_max')::integer,
    'is_public', s.is_public and not coalesce(s.public_hold_until > now(), false),
    'hold_until', case when s.public_hold_until > now() then s.public_hold_until end,
    'emblem', public.eduverse_squad__pick(s.id, s.emblem, 'emblems'), 'color', public.eduverse_squad__pick(s.id, s.emblem_color, 'colors'),
    'motto', s.motto, 'motto_max', (c ->> 'motto_max')::integer, 'removed_days', (c ->> 'removed_days')::integer,
    'members', coalesce((select jsonb_agg(jsonb_build_object('name', m.nm, 'xp', m.xp, 'is_me', m.is_me, 'is_owner', m.is_owner, 'key', m.key)
                                          order by m.xp desc, m.nm, m.joined_at)
      from (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm,
                   coalesce((select sum(x.xp) from public.xp_entries x where x.user_id = sm.user_id and x.awarded_at >= wk), 0)::integer as xp,
                   (sm.user_id = p_user) as is_me, (sm.user_id = s.owner_id) as is_owner, sm.joined_at,
                   -- only the owner gets the keys of the other members (for "remove" and "make owner")
                   case when s.owner_id = p_user and sm.user_id <> p_user then sm.mkey end as key
              from public.squad_members sm left join public.profiles p on p.id = sm.user_id
             where sm.squad_id = v_id) m), '[]'::jsonb))
    into r from public.squads s where s.id = v_id;
  return r;
end $$;

-- The squad the caller OWNS (and is a member of), locked for a change. Raises a plain message when there is none.
create or replace function public.eduverse_squad__mine(p_user uuid)
returns public.squads language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; s public.squads%rowtype;
begin
  select m.squad_id into v_id from public.squad_members m where m.user_id = p_user;
  if v_id is null then raise exception 'You are not in a squad.'; end if;
  perform pg_advisory_xact_lock(hashtext(v_id::text));
  select q.* into s from public.squads q where q.id = v_id and q.owner_id = p_user
     and exists (select 1 from public.squad_members m where m.squad_id = q.id and m.user_id = p_user);
  if not found then raise exception 'Only the squad owner can do this.'; end if;
  return s;
end $$;

-- =================================================================================================================
-- Functions the site calls: the ones squads.sql already had (same input, same answer).
-- =================================================================================================================

-- Create an INVITE ONLY squad. Returns its 6-letter code. (The older site calls this one.)
create or replace function public.eduverse_squad_create(p_name text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); v_id uuid;
begin
  v_id := public.eduverse_squad__create(v_me, p_name, false, null, null, '');
  return (select code from public.squads where id = v_id);
end $$;

-- Join a squad with its code (a public squad can be joined with its code too).
-- Returns the squad's name, or '' when no squad has that code.
create or replace function public.eduverse_squad_join(p_code text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('squad-user:' || v_me::text));
  if exists (select 1 from public.squad_members where user_id = v_me) then raise exception 'Leave your current squad first.'; end if;
  delete from public.squad_join_fails where user_id = v_me and at < now() - interval '1 day';
  if (select count(*) from public.squad_join_fails where user_id = v_me and at > now() - interval '1 hour')
       >= (public.eduverse_squad__cfg() ->> 'fails_hour')::integer then
    raise exception 'Too many wrong codes. Try again in an hour.'; end if;
  select s.id into v_id from public.squads s where s.code = upper(btrim(coalesce(p_code, '')));
  if v_id is null then
    insert into public.squad_join_fails (user_id) values (v_me);
    return '';
  end if;
  perform public.eduverse_squad__join_limit(v_me);
  return public.eduverse_squad__enter(v_me, v_id, false);
end $$;

-- Leave your squad. The last member leaving deletes the squad. When the owner leaves, the member who has been in the
-- squad longest becomes the owner (a suspended account only when there is nobody else).
create or replace function public.eduverse_squad_leave()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); v_sid uuid; v_owner uuid;
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtext('squad-user:' || v_me::text));
  select m.squad_id into v_sid from public.squad_members m where m.user_id = v_me;
  if v_sid is null then return; end if;
  perform pg_advisory_xact_lock(hashtext(v_sid::text));
  select s.owner_id into v_owner from public.squads s where s.id = v_sid;
  delete from public.squad_members where user_id = v_me and squad_id = v_sid;
  if not found then return; end if;                       -- the owner removed this member in the same moment
  insert into public.squad_log (user_id, squad_id, kind) values (v_me, v_sid, 'leave');
  delete from public.squad_log where user_id = v_me and at < now() - interval '60 days';
  if not exists (select 1 from public.squad_members where squad_id = v_sid) then
    delete from public.squads where id = v_sid;
  elsif v_owner = v_me or not exists (select 1 from public.squad_members where squad_id = v_sid and user_id = v_owner) then
    update public.squads set owner_id = (
      select m.user_id from public.squad_members m where m.squad_id = v_sid
       order by exists (select 1 from public.account_bans b where b.user_id = m.user_id), m.joined_at, m.user_id limit 1)
     where id = v_sid;
  end if;
end $$;

-- My squad, or null.
--   { name, code, weekly_goal, is_owner, week_starts, members: [{ name, xp, is_me, ... }], ... }      as before, plus
--   { week_ends, max, is_public, hold_until | null, emblem, color, motto, motto_max, removed_days }
--   and for each member { is_owner, key }: key is null unless the caller is the owner and the member is someone else.
create or replace function public.eduverse_my_squad()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return public.eduverse_squad__view(auth.uid());
end $$;

-- The 20 squads with the most XP this week (the older shape: a table of name, members, weekly_xp).
create or replace function public.eduverse_squad_top()
returns table (name text, members integer, weekly_xp bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare wk timestamptz := public.eduverse_squad__week();
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return query
    select case when public.eduverse_squad__text_ok(s.name)
                  or exists (select 1 from public.squad_members m where m.squad_id = s.id and m.user_id = auth.uid())
                then s.name else 'Private squad' end,
           (select count(*)::integer from public.squad_members m where m.squad_id = s.id),
           coalesce((select sum(x.xp) from public.xp_entries x join public.squad_members m on m.user_id = x.user_id
                      where m.squad_id = s.id and x.awarded_at >= wk), 0)::bigint as wxp
      from public.squads s order by wxp desc, s.name limit 20;
end $$;

-- =================================================================================================================
-- Functions the site calls: the new ones.
-- =================================================================================================================

-- Create a squad, public or invite only, with an emblem, a colour and a motto (each may be null). Returns "my squad".
create or replace function public.eduverse_squad_start(p_name text, p_public boolean, p_emblem text, p_color text, p_motto text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate();
begin
  perform public.eduverse_squad__create(v_me, p_name, coalesce(p_public, false), p_emblem, p_color, coalesce(p_motto, ''));
  return public.eduverse_squad__view(v_me);
end $$;

-- The public list: public squads that have room, the most active this week first. With a search (part of a name) the
-- full ones are listed too, after the others, so a student can see why a friend's squad cannot be joined.
--   { page, size, total, more, max, search, joins_left, next_join_at | null,
--     squads: [{ id, name, emblem, color, motto, members, weekly_xp, weekly_goal, full }] }
-- Squads only: never a student. Not listed: a squad whose owner is suspended, a squad that is on hold after reports,
-- a squad the caller reported, and a squad whose owner removed the caller in the last removed_days days.
create or replace function public.eduverse_squad_find(p_search text default '', p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg();
        v_q text := lower(public.eduverse_squad__line(p_search, 30)); v_page integer := least(greatest(coalesce(p_page, 0), 0), 500);
        v_size integer := (public.eduverse_squad__cfg() ->> 'find_page')::integer; v_max integer := (public.eduverse_squad__cfg() ->> 'members_max')::integer;
        wk timestamptz := public.eduverse_squad__week(); v_rows jsonb; v_total integer; v_n integer; v_first timestamptz;
begin
  with pub as (
    select s.id, s.name, s.motto, s.emblem, s.emblem_color, s.weekly_goal, s.created_at,
           (select count(*)::integer from public.squad_members m where m.squad_id = s.id) as members
      from public.squads s
     where s.is_public and not coalesce(s.public_hold_until > now(), false)
       and (v_q = '' or position(v_q in lower(s.name)) > 0)
       and not exists (select 1 from public.account_bans b where b.user_id = s.owner_id)
       and not exists (select 1 from public.squad_reports r where r.squad_id = s.id and r.user_id = v_me)
       and not exists (select 1 from public.squad_log l where l.user_id = v_me and l.squad_id = s.id and l.kind = 'removed'
                          and l.at > now() - make_interval(days => (c ->> 'removed_days')::integer))),
  x as (
    select p.*, coalesce((select sum(e.xp) from public.xp_entries e join public.squad_members m on m.user_id = e.user_id
                           where m.squad_id = p.id and e.awarded_at >= wk), 0)::bigint as wxp
      from pub p where p.members < v_max or v_q <> ''),
  r as (select x.*, row_number() over (order by (x.members < v_max) desc, x.wxp desc, x.members desc, x.created_at, x.id) as pos,
               count(*) over () as total from x)
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
             'emblem', public.eduverse_squad__pick(r.id, r.emblem, 'emblems'), 'color', public.eduverse_squad__pick(r.id, r.emblem_color, 'colors'),
             'motto', r.motto, 'members', r.members, 'weekly_xp', r.wxp, 'weekly_goal', r.weekly_goal, 'full', r.members >= v_max) order by r.pos)
             filter (where r.pos > v_page * v_size and r.pos <= (v_page + 1) * v_size), '[]'::jsonb),
         coalesce(max(r.total), 0)::integer
    into v_rows, v_total from r;
  select count(*), min(l.at) into v_n, v_first from public.squad_log l
   where l.user_id = v_me and l.kind in ('create', 'join') and l.at > now() - interval '24 hours';
  return jsonb_build_object('page', v_page, 'size', v_size, 'total', v_total, 'more', v_total > (v_page + 1) * v_size,
    'max', v_max, 'search', v_q, 'squads', v_rows,
    'joins_left', greatest(0, (c ->> 'joins_day')::integer - v_n),
    'next_join_at', case when v_n >= (c ->> 'joins_day')::integer then v_first + interval '24 hours' end);
end $$;

-- Join a public squad from the list (p_squad = the id the list gave). Returns { name }.
create or replace function public.eduverse_squad_join_public(p_squad uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); v_name text;
begin
  if p_squad is null then raise exception 'Choose a squad from the list.'; end if;
  perform pg_advisory_xact_lock(hashtext('squad-user:' || v_me::text));
  if exists (select 1 from public.squad_members where user_id = v_me) then raise exception 'Leave your current squad first.'; end if;
  perform public.eduverse_squad__join_limit(v_me);
  v_name := public.eduverse_squad__enter(v_me, p_squad, true);
  return jsonb_build_object('name', v_name);
end $$;

-- The owner changes the squad. Each value may be null (= leave it as it is); p_motto '' clears the motto.
-- Returns "my squad".
create or replace function public.eduverse_squad_edit(p_public boolean default null, p_emblem text default null, p_color text default null, p_motto text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg(); s public.squads%rowtype;
        v_emblem text := nullif(lower(btrim(coalesce(p_emblem, ''))), ''); v_color text := nullif(lower(btrim(coalesce(p_color, ''))), '');
        v_motto text := public.eduverse_squad__line(p_motto, (public.eduverse_squad__cfg() ->> 'motto_max')::integer);
begin
  s := public.eduverse_squad__mine(v_me);
  delete from public.squad_log where user_id = v_me and kind in ('edit', 'code') and at < now() - interval '2 days';      -- tidy: only the last day is ever counted
  if (select count(*) from public.squad_log l where l.user_id = v_me and l.kind = 'edit' and l.at > now() - interval '1 hour') >= (c ->> 'edits_hour')::integer then
    raise exception 'You have changed your squad a lot. Please wait a little and try again.'; end if;
  if v_emblem is not null and not ((c -> 'emblems') ? v_emblem) then raise exception 'Choose an emblem from the list.'; end if;
  if v_color is not null and not ((c -> 'colors') ? v_color) then raise exception 'Choose a colour from the list.'; end if;
  if p_motto is not null and not public.eduverse_squad__text_ok(v_motto) then
    raise exception 'That motto is not allowed. Use plain, kind words, with no names of apps, links or phone numbers.'; end if;
  if coalesce(p_public, false) then
    if s.public_hold_until = 'infinity' then
      raise exception 'EduVerse has taken this squad off the public list. It stays invite only.'; end if;
    if s.public_hold_until is not null and s.public_hold_until > now() then
      raise exception 'Other students reported this squad, so it stays invite only for now. You can make it public again in %.',
        public.eduverse_squad__count(greatest(1, ceil(extract(epoch from (s.public_hold_until - now())) / 86400.0)::integer), 'day');
    end if;
    if not s.is_public then
      if not public.eduverse_squad__text_ok(s.name) then
        raise exception 'This squad''s name cannot be shown on the public list, so the squad stays invite only.'; end if;
      if exists (select 1 from public.squads q where q.is_public and q.id <> s.id and lower(q.name) = lower(s.name)) then
        raise exception 'A public squad already has this name, so this squad stays invite only.'; end if;
    end if;
  end if;
  update public.squads
     set is_public = coalesce(p_public, is_public),
         emblem = coalesce(v_emblem, emblem), emblem_color = coalesce(v_color, emblem_color),
         motto = case when p_motto is null then motto else v_motto end
   where id = s.id;
  insert into public.squad_log (user_id, squad_id, kind) values (v_me, s.id, 'edit');
  return public.eduverse_squad__view(v_me);
end $$;

-- The owner removes a member (p_member = that member's key from "my squad"). The member cannot join this squad again
-- for removed_days days. Returns "my squad".
create or replace function public.eduverse_squad_remove(p_member uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg(); s public.squads%rowtype; v_u uuid;
begin
  s := public.eduverse_squad__mine(v_me);
  select m.user_id into v_u from public.squad_members m where m.squad_id = s.id and m.mkey = p_member;
  if v_u is null then raise exception 'That member has already left the squad.'; end if;
  if v_u = v_me then raise exception 'You cannot remove yourself. Use "Leave squad" instead.'; end if;
  if (select count(*) from public.squad_log l where l.squad_id = s.id and l.kind = 'removed' and l.at > now() - interval '24 hours') >= (c ->> 'removes_day')::integer then
    raise exception 'You have removed a lot of members today. Please try again tomorrow.'; end if;
  delete from public.squad_members where squad_id = s.id and user_id = v_u;
  insert into public.squad_log (user_id, squad_id, kind) values (v_u, s.id, 'removed');
  return public.eduverse_squad__view(v_me);
end $$;

-- The owner passes the squad on: another member (their key) becomes the owner. Returns "my squad".
create or replace function public.eduverse_squad_pass(p_member uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg(); s public.squads%rowtype; v_u uuid;
begin
  s := public.eduverse_squad__mine(v_me);
  select m.user_id into v_u from public.squad_members m where m.squad_id = s.id and m.mkey = p_member;
  if v_u is null then raise exception 'That member has already left the squad.'; end if;
  if v_u = v_me then raise exception 'You are already the owner.'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_u) then raise exception 'That member cannot own a squad right now.'; end if;
  if (select count(*) from public.squad_log l where l.user_id = v_me and l.kind = 'edit' and l.at > now() - interval '1 hour') >= (c ->> 'edits_hour')::integer then
    raise exception 'You have changed your squad a lot. Please wait a little and try again.'; end if;
  update public.squads set owner_id = v_u where id = s.id;
  insert into public.squad_log (user_id, squad_id, kind) values (v_me, s.id, 'edit');
  return public.eduverse_squad__view(v_me);
end $$;

-- The owner makes a new invite code (the old one stops working at once). Returns "my squad".
create or replace function public.eduverse_squad_new_code()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg(); s public.squads%rowtype;
begin
  s := public.eduverse_squad__mine(v_me);
  if (select count(*) from public.squad_log l where l.user_id = v_me and l.kind = 'code' and l.at > now() - interval '24 hours') >= (c ->> 'codes_day')::integer then
    raise exception 'You have made a lot of new codes today. Please try again tomorrow.'; end if;
  update public.squads set code = public.eduverse_squad__newcode() where id = s.id;
  insert into public.squad_log (user_id, squad_id, kind) values (v_me, s.id, 'code');
  return public.eduverse_squad__view(v_me);
end $$;

-- Report a squad on the public list (a name or a motto that should not be there). Returns { ok: true }.
-- See "Reports" at the top for what happens.
create or replace function public.eduverse_squad_report(p_squad uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_squad__gate(); c jsonb := public.eduverse_squad__cfg(); v_new integer;
begin
  if p_squad is null then raise exception 'Choose a squad from the list.'; end if;
  if exists (select 1 from public.squad_members m where m.squad_id = p_squad and m.user_id = v_me) then
    raise exception 'You are in this squad. Talk to its owner, or leave the squad.'; end if;
  if exists (select 1 from public.squad_reports r where r.squad_id = p_squad and r.user_id = v_me) then return jsonb_build_object('ok', true); end if;
  delete from public.squad_log where user_id = v_me and kind = 'report' and at < now() - interval '2 days';
  if (select count(*) from public.squad_log l where l.user_id = v_me and l.kind = 'report' and l.at > now() - interval '24 hours') >= (c ->> 'reports_day')::integer then
    raise exception 'You have sent a lot of reports today. Thank you. Please try again tomorrow.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_squad::text));
  if not exists (select 1 from public.squads s where s.id = p_squad and s.is_public) then return jsonb_build_object('ok', true); end if;
  insert into public.squad_reports (squad_id, user_id) values (p_squad, v_me) on conflict do nothing;
  insert into public.squad_log (user_id, squad_id, kind) values (v_me, p_squad, 'report');
  select count(*) into v_new from public.squad_reports r where r.squad_id = p_squad and not r.counted
     and not exists (select 1 from public.account_bans b where b.user_id = r.user_id);
  if v_new >= (c ->> 'reports_hide')::integer then
    update public.squads set is_public = false, motto = '',
           public_hold_until = greatest(coalesce(public_hold_until, now()), now() + make_interval(days => (c ->> 'hold_days')::integer))
     where id = p_squad;
    update public.squad_reports set counted = true where squad_id = p_squad;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- "Top squads" with their emblems: the 20 squads with the most XP this week.
--   { week_ends, top: [{ pos, name, emblem, color, members, weekly_xp, is_public, mine }] }
create or replace function public.eduverse_squad_board()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); wk timestamptz := public.eduverse_squad__week(); v_sid uuid; v_top jsonb;
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  select squad_id into v_sid from public.squad_members where user_id = v_me;
  with t as (
    select s.id, s.name, s.emblem, s.emblem_color, s.is_public and not coalesce(s.public_hold_until > now(), false) as pub,
           (select count(*)::integer from public.squad_members m where m.squad_id = s.id) as members,
           coalesce((select sum(x.xp) from public.xp_entries x join public.squad_members m on m.user_id = x.user_id
                      where m.squad_id = s.id and x.awarded_at >= wk), 0)::bigint as wxp
      from public.squads s),
  r as (select t.*, row_number() over (order by t.wxp desc, t.name, t.id) as pos from t)
  select coalesce(jsonb_agg(jsonb_build_object('pos', r.pos,
           'name', case when r.id = v_sid or public.eduverse_squad__text_ok(r.name) then r.name else 'Private squad' end,
           'emblem', public.eduverse_squad__pick(r.id, r.emblem, 'emblems'), 'color', public.eduverse_squad__pick(r.id, r.emblem_color, 'colors'),
           'members', r.members, 'weekly_xp', r.wxp, 'is_public', r.pub, 'mine', r.id = v_sid) order by r.pos), '[]'::jsonb)
    into v_top from r where r.pos <= 20;
  return jsonb_build_object('week_ends', wk + interval '7 days', 'top', v_top);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_squad__cfg(), public.eduverse_squad__gate(), public.eduverse_squad__week(),
  public.eduverse_squad__line(text, integer), public.eduverse_squad__count(integer, text), public.eduverse_squad__text_ok(text),
  public.eduverse_squad__pick(uuid, text, text), public.eduverse_squad__newcode(), public.eduverse_squad__join_limit(uuid),
  public.eduverse_squad__enter(uuid, uuid, boolean), public.eduverse_squad__create(uuid, text, boolean, text, text, text),
  public.eduverse_squad__view(uuid), public.eduverse_squad__mine(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_squad_create(text), public.eduverse_squad_join(text), public.eduverse_squad_leave(),
  public.eduverse_my_squad(), public.eduverse_squad_top(), public.eduverse_squad_start(text, boolean, text, text, text),
  public.eduverse_squad_find(text, integer), public.eduverse_squad_join_public(uuid),
  public.eduverse_squad_edit(boolean, text, text, text), public.eduverse_squad_remove(uuid), public.eduverse_squad_pass(uuid),
  public.eduverse_squad_new_code(), public.eduverse_squad_report(uuid), public.eduverse_squad_board() from public, anon;
grant execute on function public.eduverse_squad_create(text), public.eduverse_squad_join(text), public.eduverse_squad_leave(),
  public.eduverse_my_squad(), public.eduverse_squad_top(), public.eduverse_squad_start(text, boolean, text, text, text),
  public.eduverse_squad_find(text, integer), public.eduverse_squad_join_public(uuid),
  public.eduverse_squad_edit(boolean, text, text, text), public.eduverse_squad_remove(uuid), public.eduverse_squad_pass(uuid),
  public.eduverse_squad_new_code(), public.eduverse_squad_report(uuid), public.eduverse_squad_board() to authenticated;

notify pgrst, 'reload schema';

-- EduVerse Arena: the weekly tournament.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels-ranked.sql (the ranked duel step). It changes no table and no function of that file.
--
-- THIS IS AN UPGRADE of the Arena step you already ran. It keeps every table and every row (the weeks that were
-- closed and their winners). One rule changes: GENERAL TIME, see "THE CLOCK" below.
--
-- What it adds
--   * A weekly tournament made from the RANKED duels against a random opponent that students already play.
--     Nothing new is written while a duel runs: the table is worked out from public.duel_matches (one row for each
--     random-opponent duel; settled_at and result are written once, by eduverse_ranked__settle, when the duel ends).
--   * A week runs from Monday 00:00 to the next Monday 00:00 on ONE clock: UTC, the world's standard time (set
--     below). The site shows a countdown and each student's own local time, never the name of a place. A duel belongs
--     to the week in which it ENDED.
--   * Points: a win 3, a draw 1, a loss 0. Equal points: more wins first, then fewer games, then the higher duel rating
--     (the general rating straight after the player's last ranked duel of that week), then whoever won first.
--   * Only ranked duels count. Not-ranked duels and duels with a friend never count (they are not rated).
--   * The top three of a finished week are written down once (public.arena_week_winners), by the first student who
--     opens the Arena after the week has ended, so past champions never change afterwards.
--   * eduverse_arena_week()    the table of this week, my own row, and last week's three winners
--   * eduverse_arena_titles()  how many times a player finished first, second and third
--
-- Fair play: the marks of a duel are worked out in each student's browser (see "FAIR PLAY" at the top of
-- duels-ranked.sql), so a determined cheat can win duels they did not earn. The tournament adds no new way to do that
-- and it is held back by the limits ranked duels already have on the server: the same two students can play at most
-- 3 ranked duels a day, one account at most 40 a day, the server chooses the questions, and leaving is a loss.
-- The tournament gives no XP and no credits, so a forged week wins nothing but a line on one table.
--
-- Privacy: other students only ever see a first name (letters only) and a player code, exactly as on the duel
-- leaderboard. Never an email, a surname or an account id. Only students who agreed to ranked play can have ranked
-- duels, so only they can appear. Suspended accounts are left out everywhere.
--
-- One small addition to an existing table: an INDEX on duel_matches (settled_at), so reading one week does not read
-- every duel ever played. It changes no column and no rule of that table.
--
-- =================================================================================================================
-- THE CLOCK: what happens when this upgrade is run on a database that already has tournament weeks.
-- =================================================================================================================
--   Before this upgrade a week ended 5 hours before Monday 00:00 UTC. From now on it ends at Monday 00:00 UTC.
--   * Weeks follow each other with no gap and no overlap: a week starts at the moment the week before it ended, as
--     that week was closed. So every ranked duel counts for exactly one week, never for two and never for none.
--     (public.arena_weeks gets one new column for this, ends_at. For the weeks closed before this upgrade it is
--     filled in once, below.)
--   * The week that is running when you run this file keeps all its points. It ends 5 hours later than it would have.
--   * If you run this file in the last 5 hours of a week (UTC), the old clock has already closed that week and written
--     down its winners. They are never changed. The new week it started simply goes on, and lasts 7 days and 5 hours.
--   * Past winners and titles are never worked out again.

do $$ begin
  if to_regclass('public.duel_matches') is null or to_regclass('public.duel_accounts') is null
     or to_regprocedure('public.eduverse_ranked__gate()') is null or to_regprocedure('public.eduverse_ranked__cfg()') is null
     or to_regprocedure('public.eduverse_ranked__name(uuid)') is null or to_regprocedure('public.eduverse_ranked__who(text)') is null
     or to_regprocedure('public.eduverse_ranked__touch(uuid)') is null
     or to_regprocedure('public.eduverse_ranked__limit(uuid, text, integer, interval, text)') is null then
    raise exception 'Run duels-ranked.sql first (the ranked duel step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- =================================================================================================================
create or replace function public.eduverse_arena__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tz',           'UTC',           -- the ONE clock of the tournament week (UTC = the world's standard time)
    'win',          3,               -- points for a win
    'draw',         1,               -- points for a draw
    'loss',         0,               -- points for a loss
    'min_games',    1,               -- ranked duels a student needs in the week to be on the table
    'top',          50,              -- most rows the table gives
    'calls_10min',  60               -- times one student can ask for the table in 10 minutes
  )
$$;

-- The time "now". It is its own function so that the tests can set the clock; the site cannot call it.
create or replace function public.eduverse_arena__now()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select clock_timestamp()
$$;

-- The Monday (a calendar date on the tournament's clock) of the week that holds the moment p_at.
create or replace function public.eduverse_arena__monday(p_at timestamptz)
returns date language sql stable set search_path = public, pg_temp as $$
  select date_trunc('week', p_at at time zone (public.eduverse_arena__cfg() ->> 'tz'))::date
$$;

-- The moment a calendar day starts (00:00) on the tournament's clock.
create or replace function public.eduverse_arena__at(p_day date)
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select p_day::timestamp at time zone (public.eduverse_arena__cfg() ->> 'tz')
$$;

-- =================================================================================================================
-- Tables. Both closed: the site can only use the functions below.
-- =================================================================================================================

-- One row for each week that has been closed (also a week in which nobody played).
create table if not exists public.arena_weeks (
  week_start date primary key,                      -- the Monday of the week
  players integer not null default 0 check (players >= 0),
  closed_at timestamptz not null default now(),
  ends_at timestamptz                               -- the moment this week ended = the moment the next one started
);
-- The upgrade (see "THE CLOCK" at the top): the new column, and its value for the weeks that were closed before it
-- existed. Those weeks ended 5 hours before Monday 00:00 UTC. Weeks closed from now on always get their own value,
-- so running this file again changes nothing here.
alter table public.arena_weeks add column if not exists ends_at timestamptz;
update public.arena_weeks set ends_at = ((week_start + 7)::timestamp at time zone 'UTC') - interval '5 hours' where ends_at is null;

-- The top three of a closed week. Written once, never changed afterwards.
create table if not exists public.arena_week_winners (
  week_start date not null references public.arena_weeks(week_start) on delete cascade,
  pos smallint not null check (pos between 1 and 3),
  user_id uuid not null references auth.users(id) on delete cascade,
  points integer not null check (points >= 0),
  wins integer not null check (wins >= 0),
  draws integer not null check (draws >= 0),
  losses integer not null check (losses >= 0),
  games integer not null check (games >= 1),
  elo integer not null,
  primary key (week_start, pos),
  unique (week_start, user_id)
);
create index if not exists arena_week_winners_user_idx on public.arena_week_winners (user_id);

-- Reading one week of ranked duels must not read every duel ever played.
create index if not exists duel_matches_arena_idx on public.duel_matches (settled_at) where rated and settled_at is not null;

alter table public.arena_weeks enable row level security;
alter table public.arena_week_winners enable row level security;
revoke all on public.arena_weeks, public.arena_week_winners from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom).
-- =================================================================================================================

-- The table of the ranked duels that ENDED from p_from up to (not including) p_to, best first.
-- Left out: suspended accounts, accounts that never agreed to ranked play, and students with too few games.
-- elo is the student's general rating straight after their last ranked duel in that time, so the order of a
-- finished week can always be worked out again in exactly the same way.
create or replace function public.eduverse_arena__board(p_from timestamptz, p_to timestamptz)
returns table (pos integer, user_id uuid, points integer, wins integer, draws integer, losses integer, games integer, elo integer, first_win timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  with c as (select public.eduverse_arena__cfg() as cfg, (public.eduverse_ranked__cfg() ->> 'start')::integer as start_elo),
  g as (       -- one row for each player of each ranked duel: 1 = won, 0 = drew, -1 = lost
    select m.a as uid, case m.result when 'a' then 1 when 'draw' then 0 else -1 end as r, m.settled_at, m.id, m.a_after as after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
    union all
    select m.b, case m.result when 'b' then 1 when 'draw' then 0 else -1 end, m.settled_at, m.id, m.b_after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
  ),
  s as (
    select g.uid,
           (count(*) filter (where g.r = 1))::integer as wins,
           (count(*) filter (where g.r = 0))::integer as draws,
           (count(*) filter (where g.r = -1))::integer as losses,
           count(*)::integer as games,
           min(g.settled_at) filter (where g.r = 1) as first_win,
           (array_agg(g.after order by g.settled_at desc, g.id desc))[1] as after
      from g group by g.uid
  ),
  t as (
    select s.uid, s.wins, s.draws, s.losses, s.games, s.first_win, coalesce(s.after, c.start_elo) as elo,
           s.wins * (c.cfg ->> 'win')::integer + s.draws * (c.cfg ->> 'draw')::integer + s.losses * (c.cfg ->> 'loss')::integer as points
      from s cross join c
      join public.duel_accounts a on a.user_id = s.uid and a.ranked_ok_at is not null
     where s.games >= (c.cfg ->> 'min_games')::integer
       and not exists (select 1 from public.account_bans b where b.user_id = s.uid)
  )
  select (row_number() over (order by t.points desc, t.wins desc, t.games asc, t.elo desc, t.first_win asc nulls last, t.uid))::integer,
         t.uid, t.points, t.wins, t.draws, t.losses, t.games, t.elo, t.first_win
    from t
$$;

-- The Monday of the week that is running now. Nearly always that is simply the Monday of today's week. The one
-- exception: a week that has already been closed is never opened again, so if this week's Monday already has a row
-- (only possible in the hours after the clock was changed, see "THE CLOCK"), the running week is the next one.
create or replace function public.eduverse_arena__this()
returns date language sql stable security definer set search_path = public, pg_temp as $$
  select case when exists (select 1 from public.arena_weeks w where w.week_start = t.d) then t.d + 7 else t.d end
    from (select public.eduverse_arena__monday(public.eduverse_arena__now()) as d) t
$$;

-- The moment the week of p_monday starts: the moment the week before it ended, as it was closed; else Monday 00:00.
create or replace function public.eduverse_arena__from(p_monday date)
returns timestamptz language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select w.ends_at from public.arena_weeks w where w.week_start = p_monday - 7), public.eduverse_arena__at(p_monday))
$$;

-- Writes down the top three of every week that has ended and has not been closed yet. Called by the two site
-- functions, so the first student who opens the Arena after a week has ended closes it. Safe when many students
-- do that at the same moment: one of them does the work under a lock, the others wait and find it done.
create or replace function public.eduverse_arena__close()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_this date := public.eduverse_arena__this();
        v_prev date; v_last date; v_w date; v_first timestamptz; v_new integer; v_players integer; v_from timestamptz; v_to timestamptz;
begin
  v_prev := v_this - 7;
  select max(w.week_start) into v_last from public.arena_weeks w;
  if v_last is not null and v_last >= v_prev then return; end if;                 -- nearly always: nothing to do
  perform pg_advisory_xact_lock(hashtext('eduverse-arena-close'));
  select max(w.week_start) into v_last from public.arena_weeks w;                -- someone else may have done it while we waited
  if v_last is not null and v_last >= v_prev then return; end if;
  if v_last is not null then
    v_w := v_last + 7;
  else                                                                            -- the very first time: start at the first ranked duel
    select min(m.settled_at) into v_first from public.duel_matches m where m.rated and m.result is not null and m.settled_at is not null;
    v_w := least(coalesce(public.eduverse_arena__monday(v_first), v_prev), v_prev);
  end if;
  v_w := greatest(v_w, v_prev - 7 * 156);                                         -- never more than three years in one go
  while v_w <= v_prev loop
    v_from := public.eduverse_arena__from(v_w); v_to := public.eduverse_arena__at(v_w + 7);
    select count(*) into v_players from public.eduverse_arena__board(v_from, v_to);
    insert into public.arena_weeks (week_start, players, ends_at) values (v_w, v_players, v_to) on conflict do nothing;
    get diagnostics v_new = row_count;
    if v_new = 1 then
      insert into public.arena_week_winners (week_start, pos, user_id, points, wins, draws, losses, games, elo)
      select v_w, b.pos, b.user_id, b.points, b.wins, b.draws, b.losses, b.games, b.elo
        from public.eduverse_arena__board(v_from, v_to) b
       where b.pos <= 3
      on conflict do nothing;
    end if;
    v_w := v_w + 7;
  end loop;
end $$;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================

-- This week's tournament.
--   week_start, week_end   the moment the week starts and the moment it ends (the next Monday 00:00 UTC). The site
--                          shows week_end in each student's own local time.
--   starts_on, ends_on     the week's Monday and Sunday as calendar dates on the tournament's clock, tz = that clock
--   ends_in_secs           seconds until the table starts again from zero
--   total                  how many students are on this week's table
--   top                    the best p_limit (at most 50): pos, handle, name (first name), points, wins, draws, losses,
--                          games, elo, is_me
--   me                     my own row (pos, points, wins, draws, losses, games), or null when I have no ranked duel this week
--   last                   last week's top three (week_start, starts_on, winners: pos, handle, name, points, is_me),
--                          or null when nobody was on last week's table
--   rules                  the points for a win, a draw and a loss
create or replace function public.eduverse_arena_week(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_arena__cfg();
        v_lim integer; v_now timestamptz; v_this date; v_from timestamptz; v_to timestamptz;
        v_total integer; v_top jsonb; v_mine jsonb; v_last jsonb;
begin
  perform public.eduverse_ranked__limit(v_me, 'arena', (cfg ->> 'calls_10min')::integer, interval '10 minutes',
    'You are refreshing the tournament very often. Please wait a few minutes.');
  perform public.eduverse_ranked__touch(v_me);
  perform public.eduverse_arena__close();
  v_lim := least(greatest(coalesce(p_limit, (cfg ->> 'top')::integer), 1), (cfg ->> 'top')::integer);
  v_now := public.eduverse_arena__now();
  v_this := public.eduverse_arena__this();
  v_from := public.eduverse_arena__from(v_this); v_to := public.eduverse_arena__at(v_this + 7);

  select count(*), coalesce(jsonb_agg(jsonb_build_object('pos', b.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(b.user_id),
           'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games, 'elo', b.elo,
           'is_me', b.user_id = v_me) order by b.pos) filter (where b.pos <= v_lim), '[]'::jsonb),
         (jsonb_agg(jsonb_build_object('pos', b.pos, 'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games))
            filter (where b.user_id = v_me)) -> 0
    into v_total, v_top, v_mine
    from public.eduverse_arena__board(v_from, v_to) b
    join public.duel_accounts a on a.user_id = b.user_id;

  select jsonb_build_object('week_start', public.eduverse_arena__from(v_this - 7), 'starts_on', to_char(v_this - 7, 'YYYY-MM-DD'),
           'winners', jsonb_agg(jsonb_build_object('pos', w.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(w.user_id),
                        'points', w.points, 'is_me', w.user_id = v_me) order by w.pos))
    into v_last
    from public.arena_week_winners w
    join public.duel_accounts a on a.user_id = w.user_id
   where w.week_start = v_this - 7
     and not exists (select 1 from public.account_bans x where x.user_id = w.user_id);
  if v_last is null or v_last -> 'winners' is null or jsonb_typeof(v_last -> 'winners') <> 'array' then v_last := null; end if;

  return jsonb_build_object(
    'week_start', v_from, 'week_end', v_to,
    'starts_on', to_char(v_this, 'YYYY-MM-DD'), 'ends_on', to_char(v_this + 6, 'YYYY-MM-DD'), 'tz', cfg ->> 'tz',
    'ends_in_secs', greatest(0, ceil(extract(epoch from (v_to - v_now))))::integer,
    'total', coalesce(v_total, 0), 'top', coalesce(v_top, '[]'::jsonb), 'me', v_mine, 'last', v_last,
    'rules', jsonb_build_object('win', (cfg ->> 'win')::integer, 'draw', (cfg ->> 'draw')::integer, 'loss', (cfg ->> 'loss')::integer,
                                'min_games', (cfg ->> 'min_games')::integer));
end $$;

-- How often a player finished a week in the top three. With no code: the caller's own.
--   golds, silvers, bronzes   weeks finished first, second and third
--   last_week_pos             1, 2 or 3 when they were in the top three of the week that has just ended, else null
-- Unknown code or a suspended account: "That player was not found."
create or replace function public.eduverse_arena_titles(p_handle text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_arena__cfg(); v_who uuid; v_this date;
begin
  perform public.eduverse_ranked__limit(v_me, 'arena-titles', (cfg ->> 'calls_10min')::integer, interval '10 minutes',
    'You are asking very often. Please wait a few minutes.');
  if p_handle is null or btrim(p_handle) = '' then v_who := v_me; else v_who := public.eduverse_ranked__who(p_handle); end if;
  perform public.eduverse_arena__close();
  v_this := public.eduverse_arena__this();
  return (
    select jsonb_build_object(
             'golds',   (count(*) filter (where w.pos = 1))::integer,
             'silvers', (count(*) filter (where w.pos = 2))::integer,
             'bronzes', (count(*) filter (where w.pos = 3))::integer,
             'last_week_pos', (max(w.pos) filter (where w.week_start = v_this - 7))::integer)
      from public.arena_week_winners w where w.user_id = v_who);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the two site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_arena__cfg(), public.eduverse_arena__now(), public.eduverse_arena__monday(timestamptz),
  public.eduverse_arena__at(date), public.eduverse_arena__board(timestamptz, timestamptz), public.eduverse_arena__close(),
  public.eduverse_arena__this(), public.eduverse_arena__from(date)
  from public, anon, authenticated;
revoke execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) from public, anon;
grant execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) to authenticated;
