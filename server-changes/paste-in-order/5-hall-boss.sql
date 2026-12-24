-- EduVerse server setup, file 5 of 6: the Study hall and the Monthly Boss.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- EduVerse Study hall: a live, silent study room with a focus timer.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels-ranked.sql (friends, player codes, online status) and squads.sql (study squads).
-- Run squads-public.sql too (before or after this file): the Squads page then knows the squad size from the server.
-- It does not replace or change any function or table of another file. It only CALLS the helpers of duels-ranked.sql
-- (sign-in and suspension check, first names, player codes, friendships, online status, the limit counter).
--
-- What it adds
--   * A student starts a focus session (10 to 120 minutes, with an optional subject) and is "in the hall".
--   * While the session runs the site checks in about once a minute (a "beat"). The SERVER counts the focus time from
--     its own clock between two beats. The browser never sends a number of minutes or seconds.
--   * A gap of more than about 3 minutes between beats ends the session (the tab was closed or the phone slept).
--   * Squad-mates and accepted friends who are in a session right now are listed with their first name, their subject
--     (only if they chose to show it) and their minutes so far. Everyone else is only a number ("27 students").
--   * Focus minutes for each day, a streak of days with a finished session, and each squad's focus minutes this week.
--
-- =================================================================================================================
-- FAIR PLAY: WHAT THIS CAN AND CANNOT STOP. Please read.
-- =================================================================================================================
--   The server cannot see whether a student is really studying. It can only see that the site is open and checking in.
--   So the minutes are "time with a focus session running", counted by the server's clock. What limits abuse:
--     1. A beat carries no number. A forged call cannot add minutes; it can only be one more beat, and beats that
--        arrive early add nothing extra (the time between two beats is counted once, under a lock).
--     2. One session at a time for an account, and a session never counts more than its planned length.
--     3. At most 6 hours a day are counted for one account.
--     4. Starting sessions is limited (20 in 10 minutes).
--   Focus minutes give NO XP and no credits. A student who leaves a tab open all day gains at most 6 hours on a
--   friendly squad table. If one account looks impossible, look here (SQL Editor):
--     select * from public.hall_days order by day desc, secs desc limit 200;
--
-- Privacy
--   Other students only ever see a first name (letters only), a player code, a subject (if shown) and minutes.
--   Never an email, a surname or an account id. Only squad-mates and accepted friends see a name at all.
--   A student who switched their online status off ("Show when I am online", duel_accounts.show_status = false) is
--   never listed in the hall. They are counted in the plain number, and their minutes of a running session are added
--   to their squad's numbers only when that session has ended, so nobody can watch them study minute by minute.
--   No chat, no messages, no free text of any kind: the subject is one of the site's own subject codes.
--
-- Days and weeks: one clock for every student, wherever they live. A day runs from 00:00 to 00:00 UTC (world time)
-- and a week starts on Monday at 00:00 UTC. The site never shows the name of a time zone: it shows a countdown, or the
-- moment on the student's own clock.
--
-- Running this file on a database that used the older version of it (days of another time zone)
--   Nothing is deleted and nothing is moved: every focus second stays in the day it was counted in, and from now on new
--   seconds go into the UTC day. The older zone was ahead of UTC, so a student who studied in the first hours of that
--   zone's new day has one row dated a day ahead. That row is not shown and not added to anything until its date begins
--   in UTC (a few hours later); from then on it is that day's row. So no second is counted twice, in a day or in a week,
--   and no finished session is lost. The only visible effect, for those few students: in the hours after the switch
--   "this week" can show a little less than before, and it is back when the next day starts.

do $$ begin
  if to_regclass('public.duel_accounts') is null or to_regprocedure('public.eduverse_ranked__gate()') is null
     or to_regprocedure('public.eduverse_ranked__limit(uuid, text, integer, interval, text)') is null then
    raise exception 'Run duels-ranked.sql first (ranked duels and friends), then run this file again.';
  end if;
  if to_regclass('public.squads') is null or to_regclass('public.squad_members') is null then
    raise exception 'Run squads.sql first (the study squads step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- =================================================================================================================
create or replace function public.eduverse_hall__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tz',             'UTC',  -- the clock of "today" and "this week": one for all students (see "Days and weeks" above)
    'min_minutes',    10,     -- shortest session a student can plan
    'max_minutes',    120,    -- longest session a student can plan
    'gap_secs',       190,    -- no beat for longer than this (about 3 minutes) ends the session; that gap is not counted
    'beat_min_secs',  10,     -- a beat that comes sooner than this after the last one changes nothing
    'pause_max_secs', 1800,   -- a pause longer than 30 minutes ends the session
    'day_cap_secs',   21600,  -- most focus time counted for one account in one day (6 hours)
    'finish_secs',    600,    -- a session that is ended early counts as "finished" once it has 10 minutes of focus
    'finish_grace',   30,     -- a session counts as finished this many seconds before its planned end (beats are a minute apart)
    'enters_10min',   20,     -- sessions one student can start in 10 minutes
    'top',            20      -- squads on the "Squad focus" table
  )
$$;

-- =================================================================================================================
-- Tables. Both closed: the site can only use the functions below.
-- =================================================================================================================
-- The session a student is in right now (at most one row for each student).
create table if not exists public.hall_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_beat timestamptz not null default now(),      -- the last moment up to which focus time has been counted
  planned_min integer not null check (planned_min between 1 and 600),
  ref text check (ref is null or ref ~ '^[a-z0-9][a-z0-9/_-]{0,59}$'),   -- a subject code of the site, never free text
  show_subject boolean not null default true,
  secs integer not null default 0 check (secs >= 0), -- focus seconds counted in this session
  paused boolean not null default false,
  paused_at timestamptz,
  done boolean not null default false                -- true once this session has been counted as a finished session
);
create index if not exists hall_sessions_beat_idx on public.hall_sessions (last_beat);

-- One row for each (student, day): the focus seconds counted that day and how many sessions were finished.
create table if not exists public.hall_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  secs integer not null default 0 check (secs >= 0),
  sessions integer not null default 0 check (sessions >= 0),
  primary key (user_id, day)
);
create index if not exists hall_days_day_idx on public.hall_days (day, user_id);

alter table public.hall_sessions enable row level security;
alter table public.hall_days enable row level security;
revoke all on public.hall_sessions, public.hall_days from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- The one place this file reads the clock. (Kept apart so that the tests can move time forward.)
create or replace function public.eduverse_hall__now()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select clock_timestamp()
$$;

-- The calendar day of a moment, in the zone of the numbers above.
create or replace function public.eduverse_hall__day(p_at timestamptz)
returns date language sql stable set search_path = public, pg_temp as $$
  select (p_at at time zone (public.eduverse_hall__cfg() ->> 'tz'))::date
$$;

-- The focus seconds of one student from p_from (a day) up to today, as OTHER students may see them.
-- For a student who switched their online status off, the seconds of a session that is still running are held back
-- until that session has ended (see "Privacy" at the top).
create or replace function public.eduverse_hall__shown_secs(p_user uuid, p_from date)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0,
           coalesce((select sum(d.secs) from public.hall_days d where d.user_id = p_user and d.day >= p_from
                        and d.day <= public.eduverse_hall__day(public.eduverse_hall__now())), 0)
           - coalesce((select h.secs from public.hall_sessions h
                        where h.user_id = p_user
                          and h.last_beat > public.eduverse_hall__now() - make_interval(secs => (public.eduverse_hall__cfg() ->> 'gap_secs')::integer)
                          and exists (select 1 from public.duel_accounts a where a.user_id = p_user and not a.show_status)), 0))::integer
$$;

-- Ends a student's session: counts it as a finished session if it earned that, then removes it.
-- The focus seconds themselves were already counted, beat by beat.
create or replace function public.eduverse_hall__close(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.hall_sessions%rowtype; cfg jsonb := public.eduverse_hall__cfg();
begin
  select * into s from public.hall_sessions where user_id = p_user for update;
  if not found then return; end if;
  if not s.done and s.secs >= (cfg ->> 'finish_secs')::integer then
    insert into public.hall_days (user_id, day, secs, sessions) values (p_user, public.eduverse_hall__day(s.last_beat), 0, 1)
    on conflict (user_id, day) do update set sessions = public.hall_days.sessions + 1;
  end if;
  delete from public.hall_sessions where user_id = p_user;
end $$;

-- One beat. Counts the time since the last beat (by the server's clock) and notes whether the student is on a pause.
-- p_paused null = keep the pause as it is. Does nothing when the student has no session.
--   * a gap longer than gap_secs, or a pause longer than pause_max_secs: the session ends and the gap is not counted
--   * a beat sooner than beat_min_secs after the last one (with the same pause setting): nothing changes
--   * while paused nothing is counted
--   * never more than the planned length of the session, never more than day_cap_secs in one day
create or replace function public.eduverse_hall__beat(p_user uuid, p_paused boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.hall_sessions%rowtype; cfg jsonb := public.eduverse_hall__cfg(); v_now timestamptz := public.eduverse_hall__now();
        v_gap numeric; v_whole integer; v_add integer := 0; v_day date := public.eduverse_hall__day(public.eduverse_hall__now());
        v_have integer; v_pause boolean; v_done boolean; v_plan integer;
begin
  select * into s from public.hall_sessions where user_id = p_user for update;
  if not found then return; end if;
  v_pause := coalesce(p_paused, s.paused);
  v_gap := extract(epoch from (v_now - s.last_beat));
  if v_gap > (cfg ->> 'gap_secs')::integer
     or (s.paused and s.paused_at is not null and s.paused_at < v_now - make_interval(secs => (cfg ->> 'pause_max_secs')::integer)) then
    perform public.eduverse_hall__close(p_user);
    return;
  end if;
  if v_gap < (cfg ->> 'beat_min_secs')::integer and v_pause = s.paused then return; end if;
  v_whole := greatest(0, floor(v_gap)::integer);
  v_plan := s.planned_min * 60;
  if not s.paused and v_whole > 0 then
    v_add := least(v_whole, greatest(0, v_plan - s.secs));
    insert into public.hall_days (user_id, day) values (p_user, v_day) on conflict (user_id, day) do nothing;
    select d.secs into v_have from public.hall_days d where d.user_id = p_user and d.day = v_day for update;
    v_add := least(v_add, greatest(0, (cfg ->> 'day_cap_secs')::integer - v_have));
    if v_add > 0 then update public.hall_days set secs = secs + v_add where user_id = p_user and day = v_day; end if;
  end if;
  v_done := s.done;
  if not s.done and s.secs + v_add >= v_plan - (cfg ->> 'finish_grace')::integer then
    insert into public.hall_days (user_id, day, secs, sessions) values (p_user, v_day, 0, 1)
    on conflict (user_id, day) do update set sessions = public.hall_days.sessions + 1;
    v_done := true;
  end if;
  update public.hall_sessions
     set secs = s.secs + v_add, done = v_done, paused = v_pause,
         paused_at = case when not v_pause then null when s.paused then coalesce(s.paused_at, v_now) else v_now end,
         -- running on: keep the part of a second that was not counted; a pause starts or ends: start counting afresh
         last_beat = case when s.paused or v_pause then v_now else s.last_beat + make_interval(secs => v_whole) end
   where user_id = p_user;
end $$;

-- Everything the Study hall page shows to one student. See eduverse_hall_state() for the shape.
create or replace function public.eduverse_hall__state(p_me uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cfg jsonb := public.eduverse_hall__cfg(); v_now timestamptz := public.eduverse_hall__now();
        v_today date := public.eduverse_hall__day(public.eduverse_hall__now()); v_week date; v_live timestamptz;
        s public.hall_sessions%rowtype; v_in boolean; v_days jsonb; v_today_secs integer; v_week_secs integer;
        v_best integer; v_streak integer; v_sid uuid; v_room jsonb; v_all integer; v_squad jsonb; v_members jsonb; v_max integer; v_squad_secs integer;
begin
  v_week := date_trunc('week', v_today::timestamp)::date;
  v_live := v_now - make_interval(secs => (cfg ->> 'gap_secs')::integer);
  select * into s from public.hall_sessions where user_id = p_me and last_beat > v_live;
  v_in := found;

  -- my own numbers
  select coalesce(jsonb_agg(coalesce(d.secs, 0) / 60 order by g.i), '[]'::jsonb) into v_days
    from generate_series(0, 6) g(i) left join public.hall_days d on d.user_id = p_me and d.day = v_today - 6 + g.i;
  select coalesce(sum(d.secs) filter (where d.day = v_today), 0)::integer, coalesce(sum(d.secs), 0)::integer
    into v_today_secs, v_week_secs from public.hall_days d where d.user_id = p_me and d.day >= v_week and d.day <= v_today;
  with d as (select day from public.hall_days where user_id = p_me and sessions >= 1 and day <= v_today),
       g as (select day, day - (row_number() over (order by day))::integer as grp from d),
       r as (select count(*)::integer as n, max(day) as last from g group by grp)
  select coalesce(max(n), 0), coalesce(max(n) filter (where last >= v_today - 1), 0) into v_best, v_streak from r;

  select squad_id into v_sid from public.squad_members where user_id = p_me;

  -- squad-mates and friends who are in a session right now (never one who switched their status off)
  select coalesce(jsonb_agg(jsonb_build_object('handle', t.handle, 'name', t.name, 'rel', t.rel,
           'subject', case when t.show_subject then t.ref end, 'mins', t.secs / 60, 'paused', t.paused)
           order by (t.rel = 'squad') desc, t.name, t.handle), '[]'::jsonb) into v_room
    from (select a.handle, public.eduverse_ranked__name(h.user_id) as name, h.show_subject, h.ref, h.secs, h.paused,
                 case when sm.user_id is not null then 'squad' else 'friend' end as rel
            from public.hall_sessions h
            join public.duel_accounts a on a.user_id = h.user_id and a.show_status
            left join public.squad_members sm on sm.user_id = h.user_id and sm.squad_id = v_sid
           where h.user_id <> p_me and h.last_beat > v_live
             and (sm.user_id is not null or public.eduverse_ranked__rel(p_me, h.user_id) = 'friend')
             and not exists (select 1 from public.account_bans b where b.user_id = h.user_id)) t;
  select count(*)::integer into v_all from public.hall_sessions h
   where h.user_id <> p_me and h.last_beat > v_live
     and not exists (select 1 from public.account_bans b where b.user_id = h.user_id);

  -- my squad: its focus minutes this week, member by member
  if v_sid is not null then
    if to_regprocedure('public.eduverse_squad__cfg()') is not null then
      execute 'select (public.eduverse_squad__cfg() ->> ''members_max'')::integer' into v_max;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('handle', m.handle, 'name', m.name, 'week_min', m.secs / 60, 'is_me', m.is_me,
             'xp', m.xp, 'status', m.status, 'studying', m.studying) order by m.secs desc, m.name, m.handle), '[]'::jsonb),
           coalesce(sum(m.secs), 0)::integer
      into v_members, v_squad_secs
      from (select a.handle, public.eduverse_ranked__name(sm.user_id) as name, sm.user_id = p_me as is_me,
                   public.eduverse_hall__shown_secs(sm.user_id, v_week) as secs,
                   coalesce((select sum(x.xp) from public.xp_entries x where x.user_id = sm.user_id and x.awarded_at >= date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'), 0)::integer as xp,
                   public.eduverse_ranked__status(sm.user_id) as status,
                   exists (select 1 from public.hall_sessions h where h.user_id = sm.user_id and h.last_beat > v_live
                             and (sm.user_id = p_me or coalesce(a.show_status, false))) as studying
              from public.squad_members sm left join public.duel_accounts a on a.user_id = sm.user_id
             where sm.squad_id = v_sid
               and not exists (select 1 from public.account_bans b where b.user_id = sm.user_id)) m;
    select jsonb_build_object('name', q.name, 'week_min', v_squad_secs / 60, 'max', v_max, 'members', v_members) into v_squad
      from public.squads q where q.id = v_sid;
  end if;

  return jsonb_build_object(
    'me', jsonb_build_object('in', v_in,
            'since', case when v_in then s.started_at end, 'minutes_planned', case when v_in then s.planned_min end,
            'ref', case when v_in then s.ref end, 'show_subject', case when v_in then s.show_subject end,
            'paused', case when v_in then s.paused else false end, 'mins', case when v_in then s.secs / 60 else 0 end,
            'day', to_char(v_today, 'YYYY-MM-DD'), 'today_min', v_today_secs / 60, 'week_min', v_week_secs / 60,
            'streak', v_streak, 'best_streak', v_best, 'days', v_days,
            'capped', v_today_secs >= (cfg ->> 'day_cap_secs')::integer, 'cap_min', (cfg ->> 'day_cap_secs')::integer / 60),
    'room', v_room, 'others', greatest(0, v_all - jsonb_array_length(v_room)), 'squad', v_squad);
end $$;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================

-- Everything the page shows:
--   me     {in, since, minutes_planned, ref, show_subject, paused, mins, day, today_min, week_min, streak, best_streak,
--           days: [7 numbers, the oldest first, the last is today], capped, cap_min}
--   room   [{handle, name, rel: 'squad' | 'friend', subject | null, mins, paused}]   squad-mates and friends in a session now
--   others how many other students are in a session now (a number, no names)
--   squad  {name, week_min, max, members: [{handle, name, week_min, is_me, xp, status, studying}]} or null (no squad)
create or replace function public.eduverse_hall_state()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  -- a session whose beats stopped is closed here, so its finished session is counted on the right day
  if exists (select 1 from public.hall_sessions h where h.user_id = v_me
              and h.last_beat <= public.eduverse_hall__now() - make_interval(secs => (public.eduverse_hall__cfg() ->> 'gap_secs')::integer)) then
    perform public.eduverse_hall__close(v_me);
  end if;
  return public.eduverse_hall__state(v_me);
end $$;

-- Start a focus session. p_minutes: the planned length (10 to 120). p_ref: a subject code of the site, or null.
-- p_show_subject: whether squad-mates and friends may see that subject. A session that was still running ends first.
create or replace function public.eduverse_hall_enter(p_minutes integer, p_ref text default null, p_show_subject boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_hall__cfg();
        v_ref text := nullif(lower(btrim(coalesce(p_ref, ''))), ''); v_now timestamptz;
begin
  if p_minutes is null or p_minutes < (cfg ->> 'min_minutes')::integer or p_minutes > (cfg ->> 'max_minutes')::integer then
    raise exception 'Choose a session between % and % minutes.', cfg ->> 'min_minutes', cfg ->> 'max_minutes';
  end if;
  if v_ref is not null and v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' then raise exception 'Choose a subject from the list.'; end if;
  perform public.eduverse_ranked__ensure(v_me);
  perform pg_advisory_xact_lock(hashtext('hall:' || v_me::text));     -- two tabs starting together: one at a time, one session
  delete from public.duel_ranked_log where user_id = v_me and kind = 'hall_enter' and at < now() - interval '1 day';
  perform public.eduverse_ranked__limit(v_me, 'hall_enter', (cfg ->> 'enters_10min')::integer, interval '10 minutes',
    'You have started a lot of sessions. Please wait a few minutes and try again.');
  perform public.eduverse_ranked__touch(v_me);
  perform public.eduverse_hall__beat(v_me, null);                      -- the time of a session that is still running is counted up to now
  perform public.eduverse_hall__close(v_me);
  v_now := public.eduverse_hall__now();
  insert into public.hall_sessions (user_id, started_at, last_beat, planned_min, ref, show_subject)
  values (v_me, v_now, v_now, p_minutes, v_ref, coalesce(p_show_subject, true));
  return public.eduverse_hall__state(v_me);
end $$;

-- The beat, about once a minute while a session runs. It takes NO number: the server counts the time itself.
-- p_paused true = the student is on a pause (nothing is counted until a beat says false again).
-- Returns the same answer as eduverse_hall_state(). me.in is false when the session has ended (a long gap).
-- It is also what keeps the student "Online" for friends while they study.
create or replace function public.eduverse_hall_beat(p_paused boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  perform public.eduverse_hall__beat(v_me, coalesce(p_paused, false));
  return public.eduverse_hall__state(v_me);
end $$;

-- Leave the hall: the time up to now is counted and the session ends. Safe to call with no session.
create or replace function public.eduverse_hall_leave()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  perform public.eduverse_hall__beat(v_me, null);
  perform public.eduverse_hall__close(v_me);
  return public.eduverse_hall__state(v_me);
end $$;

-- "Squad focus": the squads with the most focus minutes this week (at most 20, only squads with at least one minute).
--   {week_starts, top: [{pos, name, members, week_min, mine}], mine: {pos, name, week_min} | null}
-- Only squad names and numbers: never a student.
create or replace function public.eduverse_hall_top()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_hall__cfg(); v_week date; v_sid uuid; v_top jsonb; v_mine jsonb;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  v_week := date_trunc('week', public.eduverse_hall__day(public.eduverse_hall__now())::timestamp)::date;
  select squad_id into v_sid from public.squad_members where user_id = v_me;
  with t as (
    select q.id, q.name,
           (select count(*)::integer from public.squad_members m where m.squad_id = q.id) as members,
           coalesce((select sum(public.eduverse_hall__shown_secs(m.user_id, v_week)) from public.squad_members m
                      where m.squad_id = q.id
                        and not exists (select 1 from public.account_bans b where b.user_id = m.user_id)), 0)::integer as secs
      from public.squads q
     where exists (select 1 from public.squad_members m join public.hall_days d on d.user_id = m.user_id and d.day >= v_week where m.squad_id = q.id)),
  r as (select t.*, row_number() over (order by t.secs desc, t.name, t.id) as pos from t where t.secs >= 60)
  select coalesce((select jsonb_agg(jsonb_build_object('pos', r.pos, 'name', r.name, 'members', r.members, 'week_min', r.secs / 60,
                     'mine', r.id = v_sid) order by r.pos) from r where r.pos <= (cfg ->> 'top')::integer), '[]'::jsonb),
         (select jsonb_build_object('pos', r.pos, 'name', r.name, 'week_min', r.secs / 60) from r where r.id = v_sid)
    into v_top, v_mine;
  return jsonb_build_object('week_starts', to_char(v_week, 'YYYY-MM-DD'), 'top', v_top, 'mine', v_mine);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_hall__cfg(), public.eduverse_hall__now(), public.eduverse_hall__day(timestamptz),
  public.eduverse_hall__shown_secs(uuid, date), public.eduverse_hall__close(uuid), public.eduverse_hall__beat(uuid, boolean),
  public.eduverse_hall__state(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_hall_state(), public.eduverse_hall_enter(integer, text, boolean),
  public.eduverse_hall_beat(boolean), public.eduverse_hall_leave(), public.eduverse_hall_top() from public, anon;
grant execute on function public.eduverse_hall_state(), public.eduverse_hall_enter(integer, text, boolean),
  public.eduverse_hall_beat(boolean), public.eduverse_hall_leave(), public.eduverse_hall_top() to authenticated;

-- EduVerse Monthly Boss (a co-op raid for the whole site, with squads and badges).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER these two files (both are also inside ALL-NEW-FEATURES.sql + duels-ranked.sql):
--   1. squads.sql          (the squads: this file reads public.squads and public.squad_members)
--   2. duels-ranked.sql    (player codes, first names, the ban check and the rate-limit helper: this file CALLS them)
-- It does not change or replace anything of those files. If you run them again, you do NOT need to run this one again.
--
-- THIS IS AN UPGRADE of the boss step you already ran. It keeps every table and every row (this month's boss, the
-- damage, the runs, the badges). Three rules change; they are marked "NEW" below.
--
-- What it adds
--   * One boss for each calendar month. Twelve bosses in a fixed yearly cycle: January is always the first one in
--     the list below, December the last.
--   * NEW: GENERAL TIME. The month and the day now change at 00:00 UTC (the world's standard clock), not in one
--     country's time. The site shows a countdown and each student's own local time, never the name of a place.
--     What happens at the moment you run this file is written at "THE CLOCK" below. Nothing is lost or counted twice.
--   * The whole of EduVerse fights the same boss. A student attacks with one "run" of 8 flashcard questions,
--     at most 3 runs a day. Every run does damage, and it counts for the student and for their squad.
--   * NEW: ONLY SQUADS CAN DAMAGE THE BOSS. A run is refused, with a plain message, when the student is not in a
--     squad at that moment (squad_needed below; 0 switches the rule off). A practice run on the site needs no squad
--     and never reaches this file. A student who leaves a squad, or whose squad is closed, keeps all the damage they
--     have done (their place on the players' table and their badges do not change). The damage they did for the squad
--     stays with that squad while the squad exists.
--   * NEW: GENERAL QUESTIONS. The site no longer lets the student choose one subject: a run mixes the student's own
--     subjects, and sends the word 'general' where the subject used to be. Older copies of the site that still send a
--     subject keep working: the server only writes that word down, it never used it for the damage.
--   * The boss's health grows with the number of students who have joined the fight (the formula is explained at
--     the numbers below). It never goes down when students join.
--   * Tables: the top players and the top squads of the month.
--   * Four badges: Boss Slayer, Raid Hero, Squad of the Month, Final Blow (the rules are at eduverse_boss__settle).
--
-- =================================================================================================================
-- FAIR PLAY: WHAT THIS CAN AND CANNOT STOP. Please read.
-- =================================================================================================================
--   The marks (1, 0.5 or 0 for each question) are worked out in the student's browser, exactly as in duels, because
--   the answers a student types never leave their device. A determined cheat who edits the page can therefore send
--   marks they did not earn. This file cannot make that impossible. It limits what a cheat can gain:
--     1. The SERVER works out the damage from the marks and the times. The browser never sends a damage number.
--     2. A run is exactly 8 marks, each one 0, 0.5 or 1. Anything else is refused.
--     3. An answer that arrives faster than 1.2 seconds after its question is counted as missed.
--     4. One run can never do more than 1,500 damage (the best possible honest run).
--     5. At most 3 runs a day for each account, and at least 20 seconds between two runs. A student who leaves a
--        fight after the first question has appeared has still used that run: the site sends what they answered and
--        the questions they did not reach count as missed.
--     6. The boss cannot fall faster than 7% of its health for each day of the month, however much damage arrives,
--        so one account (or a few) cannot end the month's fight for everyone in the first days.
--   So the most a forged account can do is 4,500 damage a day. The boss gives NO XP and no Knovo credits: a forged
--   run wins a place on one monthly table and a badge picture, nothing else. To look at one month's runs:
--     select * from public.boss_runs order by at desc limit 200;
--   One more thing to know: every account that does damage makes the boss a little bigger (see the numbers below).
--   Somebody who made many accounts only to do one weak run each could make a month harder to win. Each such
--   account needs its own confirmed email, and suspending an account takes it off the tables, but the health it
--   added stays. If that ever happens, lower hp_player below and run this file again: it is used for the students
--   who join after that.
--
-- Privacy
--   Other students only ever see a first name (letters only), a player code and a damage number. Never an email,
--   a surname or an account id. Suspended accounts are left out of every table and get no badge.
--   What a student types as an answer is never sent to the server.
--
-- It needs these, which the site already has: auth.users, public.profiles, public.account_bans, public.squads,
-- public.squad_members (squads.sql) and the helpers of duels-ranked.sql.
--
-- =================================================================================================================
-- THE CLOCK: what happens when this upgrade is run on a database that already has boss rows.
-- =================================================================================================================
--   Before this upgrade the month and the day changed 5 hours before 00:00 UTC. From now on they change at 00:00 UTC.
--   * This month's boss keeps its row, its health and everybody's damage: a month is stored as the date of its first
--     day, and that date is the same on both clocks.
--   * The boss simply lives 5 hours longer than it would have (until 00:00 UTC on the 1st).
--   * If you run this file in the last 5 hours of a month (UTC), the NEXT month's boss may already have been opened by
--     the old clock. A month that has been opened is never closed again: that boss stays the boss of the moment, the
--     month that ended stays ended (its badges were given once and are not given again), and the day counts as day 1.
--   * "3 runs a day" is counted for each calendar day. A day's runs are stored under that day's date, so no date can
--     ever hold more than 3 runs for one student, whichever clock wrote them.
--   * Badges: nothing is given twice (each badge is one row for one student and one month) and no month is settled
--     twice (settled_at).

do $$ begin
  if to_regclass('public.squads') is null or to_regclass('public.squad_members') is null then
    raise exception 'Run squads.sql first (the study squads step), then run this file again.';
  end if;
  if to_regclass('public.duel_accounts') is null or to_regprocedure('public.eduverse_ranked__gate()') is null
     or to_regprocedure('public.eduverse_ranked__name(uuid)') is null or to_regprocedure('public.eduverse_ranked__ensure(uuid)') is null
     or to_regprocedure('public.eduverse_ranked__limit(uuid,text,integer,interval,text)') is null then
    raise exception 'Run duels-ranked.sql first (ranked duels and friends), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again. The site reads them from the server, so the
-- page and the server always use the same ones.
-- =================================================================================================================
--
-- HOW MUCH HEALTH THE BOSS HAS
--   Every student who joins the fight (their first run that does any damage) adds health to the boss:
--       a student who joins on day 1 of the month adds          hp_player            (3,000)
--       a student who joins later adds less, in step with the days that are left:
--                                                               hp_player x (days left, counting today) / (days in the month)
--       but never less than                                     hp_player x late_min_pct / 100   (750)
--   The boss's full health is the sum of all those shares, and never less than hp_min (9,000 = three full shares),
--   so a tiny community of three students can still win: about six ordinary runs each.
--   An ordinary run does about 500 to 700 damage (the best possible run does 1,500), so one full share is about
--   five or six ordinary runs spread over the month.
--   Health only ever goes UP when a student joins. After the boss is beaten its health is frozen.
--
-- HOW FAST IT CAN FALL
--   The boss can lose at most pace_pct (7%) of its full health for each day of the month so far: 7% by the end of
--   day 1, 14% by the end of day 2, ... and all of it from day 15. So it can never be beaten in the first two weeks,
--   and the students who join in the second week still have a boss to fight. Damage that arrives while that limit
--   is reached is NOT lost: it still counts for the student, their squad, the tables and the badges. Only the
--   boss's health bar waits for the next day. (A lively community beats it around day 15 to 18, a quieter one
--   around day 20 to 28. These days come from a simple model, not from real students: change hp_player if the
--   boss turns out too easy or too hard.)
--
-- THE DAMAGE OF ONE RUN (8 questions, in order)
--   right answer (mark 1):        base (100) x the combo multiplier, plus a speed bonus
--   half-right answer (mark 0.5): half of base (50) x the combo multiplier, no speed bonus
--   missed (mark 0):              nothing, and the combo goes back to 0 ("the boss strikes back")
--   The combo is the number of RIGHT answers in a row. A half-right answer keeps the combo where it is.
--   Combo multiplier: 1.0 with a combo of 0 or 1, then +0.2 for each step (1.2, 1.4, 1.6, 1.8), and 2.0 from a combo of 6.
--   Speed bonus for a right answer: +25 if it took 8 seconds or less, +10 if it took 14 seconds or less.
--   An answer faster than q_floor_ms (1.2 seconds) is counted as missed.
--   Best possible run: 100 x (1 + 1.2 + 1.4 + 1.6 + 1.8 + 2 + 2 + 2) + 8 x 25 = 1,500.
create or replace function public.eduverse_boss__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tz',            'UTC',  -- the month and the day change at 00:00 on this clock (UTC = the world's standard time)
    -- the twelve bosses, January first. The site has the picture and the story of each one under the same word.
    'bosses',        jsonb_build_array('glacius', 'mole', 'entropy', 'hydra', 'chronos', 'kraken',
                                       'ghost', 'dragon', 'quadratica', 'spider', 'magmar', 'examiner'),
    'q_n',           8,      -- questions in one run
    'q_secs',        25,     -- seconds for each question
    'q_floor_ms',    1200,   -- an answer faster than this (milliseconds) is counted as missed
    'runs_day',      3,      -- runs one student can make in a day
    'squad_needed',  1,      -- 1 = only a student who is in a squad can attack the boss; 0 = anyone can
    'gap_secs',      20,     -- seconds that must pass between two runs of the same student
    'base',          100,    -- damage of a right answer before the combo
    'combo_step',    20,     -- each right answer in a row adds this many percent
    'combo_cap',     200,    -- the combo multiplier never goes above this many percent
    'fast_ms',       8000,   -- a right answer this fast gets fast_bonus
    'fast_bonus',    25,
    'quick_ms',      14000,  -- a right answer this fast gets quick_bonus
    'quick_bonus',   10,
    'run_max',       1500,   -- one run never does more than this, whatever the numbers above are
    'hp_player',     3000,   -- health added by a student who joins on day 1
    'hp_min',        9000,   -- the boss never has less health than this
    'late_min_pct',  25,     -- a student who joins on the last days still adds this share of hp_player
    'pace_pct',      7,      -- the boss can lose at most this share of its health for each day of the month so far
    'slayer_min',    1500,   -- "Boss Slayer": damage a student needs in a month in which the boss was beaten
    'hero_top',      10,     -- "Raid Hero": the top this-many players of the month ...
    'hero_min',      1500,   --   ... who each did at least this much damage
    'squad_members', 2,      -- "Squad of the Month": the top squad with at least this many members who each did ...
    'squad_min',     300,    --   ... at least this much damage for it
    'state_min',     60      -- times one student can ask for the boss page in a minute
  )
$$;

-- =================================================================================================================
-- Tables. All closed: the site can only use the functions below.
-- =================================================================================================================
-- One row for each month that has been opened. month is the first day of that month.
create table if not exists public.boss_months (
  month date primary key,
  boss_key text not null,
  boss_n integer not null check (boss_n between 1 and 12),
  hp_sum bigint not null default 0 check (hp_sum >= 0),     -- the sum of the shares of every student who joined
  hp_max bigint not null check (hp_max > 0),                -- greatest(hp_min, hp_sum); frozen once the boss is beaten
  dealt bigint not null default 0 check (dealt >= 0),       -- the damage that has reached the boss's health
  players integer not null default 0 check (players >= 0),  -- students who have done damage this month
  phase integer not null default 1 check (phase between 1 and 3),   -- 2 from 66% health left, 3 from 33%; never goes back
  defeated_at timestamptz,
  final_by uuid references auth.users(id) on delete set null,       -- who struck the final blow
  settled_at timestamptz,                                           -- when the month's badges were given (once)
  top_squad_name text,                                              -- the Squad of the Month, kept as a name
  created_at timestamptz not null default now(),
  check (dealt <= hp_max)
);

-- One row for each (month, student). damage counts every run of the month, also after the boss is beaten.
create table if not exists public.boss_players (
  month date not null references public.boss_months(month) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  damage bigint not null default 0 check (damage >= 0),
  runs integer not null default 0 check (runs >= 0),
  best_run integer not null default 0 check (best_run >= 0),
  best_combo integer not null default 0 check (best_combo >= 0),
  hp_share integer not null default 0 check (hp_share >= 0),        -- the health this student added when they joined
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (month, user_id)
);
create index if not exists boss_players_top_idx on public.boss_players (month, damage desc, last_at, user_id);

-- Every finished run: what was sent (marks and times, never a typed answer) and what the server made of it.
create table if not exists public.boss_runs (
  id bigint generated always as identity primary key,
  month date not null references public.boss_months(month) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,                                                -- the calendar day of the run (for "3 runs a day")
  ref text not null,                                                -- 'general' (a mix of the student's subjects); older rows: one subject
  marks jsonb not null,
  ms jsonb not null,
  damage integer not null check (damage >= 0),
  combo integer not null check (combo >= 0),
  applied integer not null check (applied >= 0),                    -- how much of it reached the boss's health
  killing boolean not null default false,
  squad_id uuid,                                                    -- the squad it counted for (null = none: only rows from before squads were needed)
  at timestamptz not null default now()
);
create index if not exists boss_runs_user_idx on public.boss_runs (user_id, day);
create index if not exists boss_runs_month_idx on public.boss_runs (month, at);

-- The damage each student did FOR a squad in a month. A run counts for the squad the student is in at that moment:
-- leaving a squad does not take the damage away from it, and joining one does not bring old damage along.
-- (If a squad is closed, its rows here go with it. The students keep their own damage in boss_players.)
create table if not exists public.boss_squad_damage (
  month date not null references public.boss_months(month) on delete cascade,
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  damage bigint not null default 0 check (damage >= 0),
  last_at timestamptz not null default now(),
  primary key (month, squad_id, user_id)
);
create index if not exists boss_squad_damage_user_idx on public.boss_squad_damage (user_id, month);

-- The badges. badge: slayer = Boss Slayer, hero = Raid Hero, squad = Squad of the Month, final = Final Blow.
create table if not exists public.boss_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null references public.boss_months(month) on delete cascade,
  badge text not null check (badge in ('slayer', 'hero', 'squad', 'final')),
  at timestamptz not null default now(),
  primary key (user_id, month, badge)
);
create index if not exists boss_badges_month_idx on public.boss_badges (month, badge);

alter table public.boss_months enable row level security;
alter table public.boss_players enable row level security;
alter table public.boss_runs enable row level security;
alter table public.boss_squad_damage enable row level security;
alter table public.boss_badges enable row level security;
revoke all on public.boss_months, public.boss_players, public.boss_runs, public.boss_squad_damage, public.boss_badges from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- The time the boss functions use. It is the real time; it is a function of its own only so that the tests can
-- put a pretend clock in its place.
create or replace function public.eduverse_boss__now()
returns timestamptz language sql volatile set search_path = public, pg_temp as $$
  select clock_timestamp()
$$;

-- The month a moment belongs to (its first day), on the boss's clock.
-- A month that has been opened is never closed again: if the NEXT month already has a row (it can only have one when
-- the clock was changed in the last hours of a month, see "THE CLOCK" at the top), that month is the month of the moment.
create or replace function public.eduverse_boss__month(p_at timestamptz)
returns date language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(c.m, coalesce((select max(b.month) from public.boss_months b where b.month <= (c.m + interval '1 month')::date), c.m))
    from (select date_trunc('month', p_at at time zone (public.eduverse_boss__cfg() ->> 'tz'))::date as m) c
$$;

-- The calendar day a moment belongs to, on the boss's clock, never before the first day of p_month (see above).
create or replace function public.eduverse_boss__day(p_at timestamptz, p_month date)
returns date language sql stable set search_path = public, pg_temp as $$
  select greatest((p_at at time zone (public.eduverse_boss__cfg() ->> 'tz'))::date, p_month)
$$;

-- The boss of a month: January the first of the list, December the last, every year the same.
create or replace function public.eduverse_boss__key(p_month date)
returns text language sql immutable set search_path = public, pg_temp as $$
  select public.eduverse_boss__cfg() -> 'bosses' ->> (extract(month from p_month)::integer - 1)
$$;

-- The health a student adds when they join on p_day (see "HOW MUCH HEALTH THE BOSS HAS").
create or replace function public.eduverse_boss__share(p_day date)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select greatest(
           floor((c.cfg ->> 'hp_player')::numeric * (c.cfg ->> 'late_min_pct')::numeric / 100),
           floor((c.cfg ->> 'hp_player')::numeric * (d.n - extract(day from p_day)::integer + 1) / d.n))::integer
    from (select public.eduverse_boss__cfg() as cfg) c,
         (select extract(day from (date_trunc('month', p_day) + interval '1 month - 1 day'))::integer as n) d
$$;

-- The most health the boss may have lost by the end of p_day (see "HOW FAST IT CAN FALL").
create or replace function public.eduverse_boss__cap(p_hp_max bigint, p_day date)
returns bigint language sql immutable set search_path = public, pg_temp as $$
  select floor(p_hp_max::numeric * least(100, (public.eduverse_boss__cfg() ->> 'pace_pct')::numeric * extract(day from p_day)::integer) / 100)::bigint
$$;

-- The damage of one run (see "THE DAMAGE OF ONE RUN"). p_marks and p_ms must already be checked.
-- Returns { damage, combo (the best combo), per: [damage of each question], marks: [the marks as counted] }.
create or replace function public.eduverse_boss__damage(p_marks jsonb, p_ms jsonb)
returns jsonb language plpgsql immutable set search_path = public, pg_temp as $$
declare c jsonb := public.eduverse_boss__cfg();
        v_base numeric := (c ->> 'base')::numeric; v_step numeric := (c ->> 'combo_step')::numeric; v_capm numeric := (c ->> 'combo_cap')::numeric;
        v_floor numeric := (c ->> 'q_floor_ms')::numeric;
        i integer; m numeric; t numeric; k integer := 0; v_best integer := 0; v_mult numeric; v_pts integer; v_total integer := 0;
        v_per jsonb := '[]'::jsonb; v_marks jsonb := '[]'::jsonb;
begin
  for i in 0 .. jsonb_array_length(p_marks) - 1 loop
    m := (p_marks ->> i)::numeric; t := (p_ms ->> i)::numeric;
    if t < v_floor then m := 0; end if;                    -- too fast to be a real answer: counted as missed
    if m >= 1 then k := k + 1; elsif m <= 0 then k := 0; end if;   -- a half-right answer keeps the combo
    v_pts := 0;
    if m > 0 then
      v_mult := least(v_capm, 100 + v_step * greatest(k - 1, 0));
      v_pts := round(v_base * m * v_mult / 100)::integer;
      if m >= 1 and t <= (c ->> 'fast_ms')::numeric then v_pts := v_pts + (c ->> 'fast_bonus')::integer;
      elsif m >= 1 and t <= (c ->> 'quick_ms')::numeric then v_pts := v_pts + (c ->> 'quick_bonus')::integer;
      end if;
    end if;
    v_best := greatest(v_best, k); v_total := v_total + v_pts;
    v_per := v_per || to_jsonb(v_pts); v_marks := v_marks || to_jsonb(m);
  end loop;
  return jsonb_build_object('damage', least(v_total, (c ->> 'run_max')::integer), 'combo', v_best, 'per', v_per, 'marks', v_marks);
end $$;

-- Makes the row of a month the first time it is needed.
create or replace function public.eduverse_boss__open(p_month date)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.boss_months (month, boss_key, boss_n, hp_max)
  values (p_month, public.eduverse_boss__key(p_month), extract(month from p_month)::integer, (public.eduverse_boss__cfg() ->> 'hp_min')::bigint)
  on conflict (month) do nothing
$$;

-- Gives the badges of every month that has ended and has not been settled yet. Each month is settled exactly once,
-- under a lock on its row, and what was given is never changed afterwards.
--   Boss Slayer         the boss was beaten that month and the student did at least slayer_min damage in it.
--                       (Given at once when the boss falls, and to anyone who reaches the damage later in that month;
--                        this is the last check.)
--   Final Blow          the student whose run beat the boss. (Given in eduverse_boss_hit at that moment.)
--   Raid Hero           the top hero_top players of the month who each did at least hero_min damage.
--   Squad of the Month  the squad with the most damage among the squads in which at least squad_members students each
--                       did squad_min damage for it. Every one of those students gets the badge.
-- Raid Hero and Squad of the Month are given when the month ends, because the tables keep moving until then.
create or replace function public.eduverse_boss__settle(p_before date)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; c jsonb := public.eduverse_boss__cfg(); v_def timestamptz; v_now timestamptz := public.eduverse_boss__now();
        v_sq uuid; v_name text;
begin
  for r in select month from public.boss_months where month < p_before and settled_at is null order by month loop
    select defeated_at into v_def from public.boss_months where month = r.month and settled_at is null for update;
    if not found then continue; end if;                     -- another student's visit settled it while this one waited
    if v_def is not null then
      insert into public.boss_badges (user_id, month, badge, at)
      select p.user_id, r.month, 'slayer', v_now from public.boss_players p
       where p.month = r.month and p.damage >= (c ->> 'slayer_min')::bigint
         and not exists (select 1 from public.account_bans b where b.user_id = p.user_id)
      on conflict do nothing;
    end if;
    insert into public.boss_badges (user_id, month, badge, at)
    select t.user_id, r.month, 'hero', v_now
      from (select p.user_id from public.boss_players p
             where p.month = r.month and p.damage >= greatest((c ->> 'hero_min')::bigint, 1)
               and not exists (select 1 from public.account_bans b where b.user_id = p.user_id)
             order by p.damage desc, p.last_at, p.user_id limit (c ->> 'hero_top')::integer) t
    on conflict do nothing;
    v_sq := null; v_name := null;
    select t.squad_id, s.name into v_sq, v_name
      from (select d.squad_id, sum(d.damage) as damage, max(d.last_at) as last_at,
                   count(*) filter (where d.damage >= (c ->> 'squad_min')::bigint) as strong
              from public.boss_squad_damage d
             where d.month = r.month and not exists (select 1 from public.account_bans b where b.user_id = d.user_id)
             group by d.squad_id) t
      join public.squads s on s.id = t.squad_id
     where t.strong >= (c ->> 'squad_members')::integer and t.damage > 0
     order by t.damage desc, t.last_at, t.squad_id limit 1;
    if v_sq is not null then
      insert into public.boss_badges (user_id, month, badge, at)
      select d.user_id, r.month, 'squad', v_now from public.boss_squad_damage d
       where d.month = r.month and d.squad_id = v_sq and d.damage >= (c ->> 'squad_min')::bigint
         and not exists (select 1 from public.account_bans b where b.user_id = d.user_id)
      on conflict do nothing;
    end if;
    update public.boss_months set settled_at = v_now, top_squad_name = v_name where month = r.month;
  end loop;
end $$;

-- A student's badges, newest first: [{ badge, month 'YYYY-MM', key (that month's boss) }].
create or replace function public.eduverse_boss__badges(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('badge', t.badge, 'month', to_char(t.month, 'YYYY-MM'), 'key', t.boss_key)
                            order by t.month desc, t.badge), '[]'::jsonb)
    from (select g.badge, g.month, m.boss_key from public.boss_badges g join public.boss_months m on m.month = g.month
           where g.user_id = p_user order by g.month desc, g.badge limit 120) t
$$;

-- The top players of a month: [{ pos, handle, name, damage, is_me }]. First names and player codes only.
create or replace function public.eduverse_boss__top_players(p_month date, p_me uuid, p_limit integer)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('pos', t.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(t.user_id),
                                               'damage', t.damage, 'is_me', t.user_id = p_me) order by t.pos), '[]'::jsonb)
    from (select p.user_id, p.damage, row_number() over (order by p.damage desc, p.last_at, p.user_id) as pos
            from public.boss_players p
           where p.month = p_month and p.damage > 0
             and not exists (select 1 from public.account_bans b where b.user_id = p.user_id)
           order by p.damage desc, p.last_at, p.user_id limit p_limit) t
    left join public.duel_accounts a on a.user_id = t.user_id
$$;

-- Every squad's damage in a month, in order (suspended accounts are not counted).
create or replace function public.eduverse_boss__squads(p_month date)
returns table (pos bigint, squad_id uuid, name text, damage bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select row_number() over (order by t.damage desc, t.last_at, t.squad_id), t.squad_id, s.name, t.damage::bigint
    from (select d.squad_id, sum(d.damage) as damage, max(d.last_at) as last_at
            from public.boss_squad_damage d
           where d.month = p_month and not exists (select 1 from public.account_bans b where b.user_id = d.user_id)
           group by d.squad_id having sum(d.damage) > 0) t
    join public.squads s on s.id = t.squad_id
$$;

-- A student's place among the players of a month (null until they have done damage).
create or replace function public.eduverse_boss__pos(p_month date, p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case when me.damage > 0 then 1 + (select count(*)::integer from public.boss_players p
           where p.month = p_month and p.user_id <> p_user and p.damage > 0
             and not exists (select 1 from public.account_bans b where b.user_id = p.user_id)
             and (p.damage > me.damage or (p.damage = me.damage and (p.last_at < me.last_at or (p.last_at = me.last_at and p.user_id < me.user_id))))) end
    from public.boss_players me where me.month = p_month and me.user_id = p_user
$$;

-- Everything the boss page shows, for one student at one moment.
-- 'squad' is null when the student is not in a squad: the page then explains that only squads can attack.
create or replace function public.eduverse_boss__view(p_me uuid, p_now timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare c jsonb := public.eduverse_boss__cfg(); v_tz text := c ->> 'tz';
        v_month date := public.eduverse_boss__month(p_now); v_day date := public.eduverse_boss__day(p_now, v_month);
        v_next timestamptz := ((v_month + interval '1 month')::timestamp at time zone v_tz);
        v_morrow timestamptz := ((v_day + 1)::timestamp at time zone v_tz);
        m public.boss_months%rowtype; my public.boss_players%rowtype; lm public.boss_months%rowtype;
        v_runs integer; v_cap bigint; v_me jsonb; v_sid uuid; v_squad jsonb; v_last jsonb; v_sq record; v_mine bigint; v_tot bigint;
begin
  select * into m from public.boss_months where month = v_month;
  if not found then return null; end if;
  select * into my from public.boss_players where month = v_month and user_id = p_me;
  select count(*) into v_runs from public.boss_runs where user_id = p_me and day = v_day;
  v_cap := public.eduverse_boss__cap(m.hp_max, v_day);
  v_me := jsonb_build_object(
    'handle', (select a.handle from public.duel_accounts a where a.user_id = p_me),
    'name', public.eduverse_ranked__name(p_me),
    'damage', coalesce(my.damage, 0), 'runs', coalesce(my.runs, 0), 'best_run', coalesce(my.best_run, 0), 'best_combo', coalesce(my.best_combo, 0),
    'runs_today', v_runs, 'runs_left', greatest(0, (c ->> 'runs_day')::integer - v_runs),
    'rank', public.eduverse_boss__pos(v_month, p_me));
  -- my squad: its damage this month, its place, and its members with the damage each did FOR this squad
  select squad_id into v_sid from public.squad_members where user_id = p_me;
  if v_sid is not null then
    select q.pos, q.damage into v_sq from public.eduverse_boss__squads(v_month) q where q.squad_id = v_sid;
    select coalesce(sum(d.damage), 0) into v_mine from public.boss_squad_damage d join public.squad_members sm on sm.squad_id = d.squad_id and sm.user_id = d.user_id
     where d.month = v_month and d.squad_id = v_sid and not exists (select 1 from public.account_bans b where b.user_id = d.user_id);
    v_tot := coalesce(v_sq.damage, 0);
    select jsonb_build_object('name', s.name, 'damage', v_tot, 'rank', v_sq.pos, 'former', greatest(0, v_tot - v_mine),
             'members', coalesce((select jsonb_agg(jsonb_build_object('handle', x.handle, 'name', x.nm, 'damage', x.damage, 'is_me', x.is_me) order by x.damage desc, x.nm, x.handle)
               from (select a.handle, public.eduverse_ranked__name(sm.user_id) as nm, (sm.user_id = p_me) as is_me,
                            coalesce((select d.damage from public.boss_squad_damage d where d.month = v_month and d.squad_id = v_sid and d.user_id = sm.user_id), 0) as damage
                       from public.squad_members sm left join public.duel_accounts a on a.user_id = sm.user_id
                      where sm.squad_id = v_sid and not exists (select 1 from public.account_bans b where b.user_id = sm.user_id)) x), '[]'::jsonb))
      into v_squad from public.squads s where s.id = v_sid;
  end if;
  -- the boss before this one
  select * into lm from public.boss_months where month < v_month order by month desc limit 1;
  if found then
    v_last := jsonb_build_object('month', to_char(lm.month, 'YYYY-MM'), 'key', lm.boss_key, 'n', lm.boss_n,
      'defeated', lm.defeated_at is not null, 'players', lm.players, 'squad_of_month', lm.top_squad_name,
      'final_by', case when lm.final_by is not null and not exists (select 1 from public.account_bans b where b.user_id = lm.final_by)
                       then public.eduverse_ranked__name(lm.final_by) end,
      'my_damage', coalesce((select p.damage from public.boss_players p where p.month = lm.month and p.user_id = p_me), 0),
      'my_badges', coalesce((select jsonb_agg(g.badge order by g.badge) from public.boss_badges g where g.month = lm.month and g.user_id = p_me), '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'month', to_char(v_month, 'YYYY-MM'),
    'boss', jsonb_build_object('key', m.boss_key, 'n', m.boss_n, 'hp_max', m.hp_max, 'hp_left', m.hp_max - m.dealt, 'phase', m.phase,
                               'defeated_at', m.defeated_at,
                               'final_by', case when m.final_by is not null and not exists (select 1 from public.account_bans b where b.user_id = m.final_by)
                                                then public.eduverse_ranked__name(m.final_by) end,
                               'final_me', (m.final_by is not null and m.final_by = p_me),
                               'shield', (m.defeated_at is null and v_cap < m.hp_max and m.dealt >= v_cap),
                               'floor_left', m.hp_max - v_cap),
    'ends_in_secs', greatest(0, floor(extract(epoch from (v_next - p_now)))::bigint),
    'day_ends_in_secs', greatest(0, floor(extract(epoch from (v_morrow - p_now)))::bigint),
    'day', extract(day from v_day)::integer,
    'players', m.players,
    'me', v_me,
    'squad', v_squad,
    'top_players', public.eduverse_boss__top_players(v_month, p_me, 10),
    'top_squads', coalesce((select jsonb_agg(jsonb_build_object('pos', q.pos, 'name', q.name, 'damage', q.damage, 'is_mine', q.squad_id = v_sid) order by q.pos)
                              from (select * from public.eduverse_boss__squads(v_month) order by pos limit 10) q), '[]'::jsonb),
    'last', v_last,
    'badges', public.eduverse_boss__badges(p_me),
    'rules', c - 'bosses' - 'tz' - 'hp_player' - 'hp_min' - 'late_min_pct' - 'state_min');
end $$;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================

-- The boss page: this month's boss, its health, my numbers, my squad, the two top-10 tables, the boss before this
-- one and my badges. It also opens a new month the first time anyone looks, and gives last month's badges once.
--   { month, boss: { key, n, hp_max, hp_left, phase, defeated_at, final_by, final_me, shield, floor_left }, ends_in_secs,
--     day_ends_in_secs (seconds until the 3 runs of a day come back), day, players,
--     me: { handle, name, damage, runs, best_run, best_combo, runs_today, runs_left, rank },
--     squad: { name, damage, rank, former, members: [{ handle, name, damage, is_me }] } | null,
--     top_players: [{ pos, handle, name, damage, is_me }], top_squads: [{ pos, name, damage, is_mine }],
--     last: { month, key, n, defeated, players, squad_of_month, final_by, my_damage, my_badges: [...] } | null,
--     badges: [{ badge, month, key }], rules: { the numbers of eduverse_boss__cfg the page needs } }
create or replace function public.eduverse_boss_state()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_now timestamptz := public.eduverse_boss__now(); v_month date := public.eduverse_boss__month(v_now);
begin
  perform public.eduverse_ranked__limit(v_me, 'boss_state', (public.eduverse_boss__cfg() ->> 'state_min')::integer, interval '1 minute',
    'Too many requests. Please wait a moment and try again.');
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_boss__open(v_month);
  perform public.eduverse_boss__settle(v_month);
  return public.eduverse_boss__view(v_me, v_now);
end $$;

-- One finished run. p_ref: 'general' (older copies of the site send one subject; both are accepted and only written
-- down). p_marks: 8 marks (0, 0.5 or 1). p_ms: how long each answer took (milliseconds).
-- The student must be in a squad (squad_needed): if not, the run is refused and nothing is written.
-- The SERVER works out the damage. Returns { damage, combo, per: [...], marks: [...], applied (how much reached the
-- boss's health), killing (this run beat the boss), shield (the daily limit held some of it back), state: {...} }.
create or replace function public.eduverse_boss_hit(p_ref text, p_marks jsonb, p_ms jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); c jsonb := public.eduverse_boss__cfg();
        v_now timestamptz := public.eduverse_boss__now();
        v_month date := public.eduverse_boss__month(v_now); v_day date := public.eduverse_boss__day(v_now, v_month);
        v_ref text := lower(btrim(coalesce(p_ref, ''))); v_n integer := (c ->> 'q_n')::integer;
        m public.boss_months%rowtype; my public.boss_players%rowtype;
        v_calc jsonb; v_dmg integer; v_runs integer; v_last timestamptz; v_share integer := 0; v_new boolean := false;
        v_cap bigint; v_room bigint; v_applied bigint := 0; v_kill boolean := false; v_phase integer; v_left bigint; v_sid uuid; v_shield boolean := false;
        h_sum bigint; h_max bigint; h_dealt bigint; h_players integer; h_phase integer; h_def timestamptz; h_final uuid;
begin
  if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' then raise exception 'That attack was not valid. Please try again.'; end if;
  if p_marks is null or p_ms is null or jsonb_typeof(p_marks) <> 'array' or jsonb_typeof(p_ms) <> 'array'
     or jsonb_array_length(p_marks) <> v_n or jsonb_array_length(p_ms) <> v_n then
    raise exception 'An attack has exactly % questions.', v_n;
  end if;
  -- (case ... end keeps the order of the two checks: a value that is not a number is never read as one)
  if exists (select 1 from jsonb_array_elements(p_marks) e
              where case when jsonb_typeof(e.value) <> 'number' or char_length(e.value::text) > 12 then true
                         else (e.value::text)::numeric not in (0, 0.5, 1) end) then
    raise exception 'The answers were not valid.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_ms) e
              where case when jsonb_typeof(e.value) <> 'number' or char_length(e.value::text) > 12 then true
                         else (e.value::text)::numeric < 0 or (e.value::text)::numeric > 600000
                              or (e.value::text)::numeric <> floor((e.value::text)::numeric) end) then
    raise exception 'The answer times were not valid.';
  end if;
  -- Only squads can damage the boss. The student's membership row is held until this run is written, so "leaves the
  -- squad" and "attacks" can never cross: either the run comes first and counts for that squad, or leaving comes first
  -- and the run is refused.
  select sm.squad_id into v_sid from public.squad_members sm where sm.user_id = v_me for share;
  if v_sid is null and (c ->> 'squad_needed')::integer <> 0 then
    raise exception 'Only squads can damage the boss. Join or create a squad, then attack again.';
  end if;
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_boss__open(v_month);
  perform public.eduverse_boss__settle(v_month);
  -- one run at a time for the whole month: the health, the final blow and the limits are all decided under this lock
  select * into m from public.boss_months where month = v_month for update;
  if m.settled_at is not null then      -- midnight passed while this run waited: that month's badges are already given
    raise exception 'This month''s boss has just left. Open the page again to meet the new one.';
  end if;
  select count(*), max(at) into v_runs, v_last from public.boss_runs where user_id = v_me and day = v_day;
  if v_runs >= (c ->> 'runs_day')::integer then
    raise exception 'You have used your % attacks for today. Come back tomorrow.', (c ->> 'runs_day')::integer;
  end if;
  if v_last is not null and v_last > v_now - make_interval(secs => (c ->> 'gap_secs')::integer) then
    raise exception 'Catch your breath: wait a few seconds before your next attack.';
  end if;

  v_calc := public.eduverse_boss__damage(p_marks, p_ms);
  v_dmg := (v_calc ->> 'damage')::integer;

  insert into public.boss_players (month, user_id, first_at, last_at) values (v_month, v_me, v_now, v_now) on conflict do nothing;
  select * into my from public.boss_players where month = v_month and user_id = v_me for update;
  h_sum := m.hp_sum; h_max := m.hp_max; h_dealt := m.dealt; h_players := m.players; h_phase := m.phase; h_def := m.defeated_at; h_final := m.final_by;
  -- the first run that does damage: the student joins the fight, and (while the boss stands) adds their share of health
  if my.damage = 0 and v_dmg > 0 then
    v_new := true;
    if h_def is null then
      v_share := public.eduverse_boss__share(v_day);
      h_sum := h_sum + v_share; h_max := greatest(h_max, (c ->> 'hp_min')::bigint, h_sum);
    end if;
    h_players := h_players + 1;
  end if;
  if h_def is null then
    v_cap := public.eduverse_boss__cap(h_max, v_day);
    v_room := greatest(0, least(v_cap, h_max) - h_dealt);
    v_applied := least(v_dmg, v_room);
    v_shield := v_applied < v_dmg and v_cap < h_max;
    h_dealt := h_dealt + v_applied;
    if h_dealt >= h_max then v_kill := true; h_def := v_now; h_final := v_me; end if;
    v_left := h_max - h_dealt;
    v_phase := case when v_left * 100 <= h_max * 33 then 3 when v_left * 100 <= h_max * 66 then 2 else 1 end;
    h_phase := greatest(h_phase, v_phase);
  end if;
  update public.boss_months set hp_sum = h_sum, hp_max = h_max, dealt = h_dealt, players = h_players, phase = h_phase,
         defeated_at = h_def, final_by = h_final where month = v_month;
  update public.boss_players set damage = damage + v_dmg, runs = runs + 1, best_run = greatest(best_run, v_dmg),
         best_combo = greatest(best_combo, (v_calc ->> 'combo')::integer), hp_share = hp_share + v_share, last_at = v_now
   where month = v_month and user_id = v_me;
  if v_sid is not null and v_dmg > 0 then
    insert into public.boss_squad_damage (month, squad_id, user_id, damage, last_at) values (v_month, v_sid, v_me, v_dmg, v_now)
    on conflict (month, squad_id, user_id) do update set damage = public.boss_squad_damage.damage + excluded.damage, last_at = excluded.last_at;
  end if;
  insert into public.boss_runs (month, user_id, day, ref, marks, ms, damage, combo, applied, killing, squad_id, at)
  values (v_month, v_me, v_day, v_ref, p_marks, p_ms, v_dmg, (v_calc ->> 'combo')::integer, v_applied, v_kill, v_sid, v_now);

  -- badges that can be given at once
  if v_kill then
    insert into public.boss_badges (user_id, month, badge, at) values (v_me, v_month, 'final', v_now) on conflict do nothing;
    insert into public.boss_badges (user_id, month, badge, at)
    select p.user_id, v_month, 'slayer', v_now from public.boss_players p
     where p.month = v_month and p.damage >= (c ->> 'slayer_min')::bigint
       and not exists (select 1 from public.account_bans b where b.user_id = p.user_id)
    on conflict do nothing;
  elsif h_def is not null and my.damage + v_dmg >= (c ->> 'slayer_min')::bigint then
    insert into public.boss_badges (user_id, month, badge, at) values (v_me, v_month, 'slayer', v_now) on conflict do nothing;
  end if;
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  return v_calc || jsonb_build_object('applied', v_applied, 'killing', v_kill, 'shield', v_shield, 'joined', v_new,
                                      'state', public.eduverse_boss__view(v_me, v_now));
end $$;

-- My boss badges, newest first: [{ badge: 'slayer' | 'hero' | 'squad' | 'final', month: 'YYYY-MM', key }].
create or replace function public.eduverse_boss_badges()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_month date := public.eduverse_boss__month(public.eduverse_boss__now());
begin
  perform public.eduverse_ranked__limit(v_me, 'boss_state', (public.eduverse_boss__cfg() ->> 'state_min')::integer, interval '1 minute',
    'Too many requests. Please wait a moment and try again.');
  perform public.eduverse_boss__settle(v_month);
  return public.eduverse_boss__badges(v_me);
end $$;

-- The longer tables for the Ranks page (at most 50 rows each), with my own place and my squad's place.
--   { month, key, players, total_squads, top_players: [...], top_squads: [...],
--     me: { pos, damage } | null, my_squad: { pos, name, damage } | null }
create or replace function public.eduverse_boss_top(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_now timestamptz := public.eduverse_boss__now(); v_month date := public.eduverse_boss__month(v_now);
        v_lim integer := least(greatest(coalesce(p_limit, 50), 1), 50); m public.boss_months%rowtype; v_sid uuid; v_pos integer;
begin
  perform public.eduverse_ranked__limit(v_me, 'boss_state', (public.eduverse_boss__cfg() ->> 'state_min')::integer, interval '1 minute',
    'Too many requests. Please wait a moment and try again.');
  perform public.eduverse_boss__open(v_month);
  perform public.eduverse_boss__settle(v_month);
  select * into m from public.boss_months where month = v_month;
  select squad_id into v_sid from public.squad_members where user_id = v_me;
  v_pos := public.eduverse_boss__pos(v_month, v_me);
  return jsonb_build_object('month', to_char(v_month, 'YYYY-MM'), 'key', m.boss_key, 'players', m.players,
    'total_squads', (select count(*) from public.eduverse_boss__squads(v_month)),
    'top_players', public.eduverse_boss__top_players(v_month, v_me, v_lim),
    'top_squads', coalesce((select jsonb_agg(jsonb_build_object('pos', q.pos, 'name', q.name, 'damage', q.damage, 'is_mine', q.squad_id = v_sid) order by q.pos)
                              from (select * from public.eduverse_boss__squads(v_month) order by pos limit v_lim) q), '[]'::jsonb),
    'me', case when v_pos is not null then jsonb_build_object('pos', v_pos,
            'damage', (select p.damage from public.boss_players p where p.month = v_month and p.user_id = v_me)) end,
    'my_squad', (select jsonb_build_object('pos', q.pos, 'name', q.name, 'damage', q.damage) from public.eduverse_boss__squads(v_month) q where q.squad_id = v_sid));
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the four site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_boss__cfg(), public.eduverse_boss__now(), public.eduverse_boss__month(timestamptz),
  public.eduverse_boss__day(timestamptz, date), public.eduverse_boss__key(date), public.eduverse_boss__share(date), public.eduverse_boss__cap(bigint, date),
  public.eduverse_boss__damage(jsonb, jsonb), public.eduverse_boss__open(date), public.eduverse_boss__settle(date),
  public.eduverse_boss__badges(uuid), public.eduverse_boss__top_players(date, uuid, integer), public.eduverse_boss__squads(date),
  public.eduverse_boss__pos(date, uuid), public.eduverse_boss__view(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.eduverse_boss_state(), public.eduverse_boss_hit(text, jsonb, jsonb), public.eduverse_boss_badges(),
  public.eduverse_boss_top(integer) from public, anon;
grant execute on function public.eduverse_boss_state(), public.eduverse_boss_hit(text, jsonb, jsonb), public.eduverse_boss_badges(),
  public.eduverse_boss_top(integer) to authenticated;
