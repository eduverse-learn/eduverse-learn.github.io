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
