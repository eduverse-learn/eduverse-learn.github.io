-- EduVerse server setup, file 6 of 7: squads of up to 10, the Arena weekly tournament and the Study hall.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- EduVerse: squads of up to 10 members (they were 5).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER squads.sql (that step is also inside squads-and-challenges.sql and ALL-NEW-FEATURES.sql).
--
-- What it changes
--   It replaces ONE function of squads.sql: public.eduverse_squad_join(text). The new one is the same function, line for
--   line, except that the size of a squad is no longer the number 5 written inside it: it reads the number from
--   public.eduverse_squad__cfg() below (10), and the message says that number.
--   Nothing else of squads.sql is touched: creating, leaving, the weekly goal, "my squad" and "top squads" are as before.
--   No table changes and no data changes: squads that exist keep their members, their code and their goal.
--
-- IMPORTANT: squads.sql, squads-and-challenges.sql and ALL-NEW-FEATURES.sql still contain the old 5-member version of
--            this function. If you ever run one of them again, run THIS file again straight afterwards.
--
-- The weekly goal: it is a number of XP the squad owner chooses (300 to 20,000; a new squad starts at 1,500). It does not
-- depend on how many members a squad has, so it is not changed here. The site now offers two larger goals for big squads.

do $$ begin
  if to_regclass('public.squads') is null or to_regclass('public.squad_members') is null or to_regclass('public.squad_join_fails') is null then
    raise exception 'Run squads.sql first (the study squads step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBER. Change it here, then run the whole file again. (The site shows "up to 10": change squads.js too.)
-- =================================================================================================================
create or replace function public.eduverse_squad__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'members_max', 10    -- most members one squad can have
  )
$$;

-- Join a squad with its code. Returns the squad's name, or '' when no squad has that code.
create or replace function public.eduverse_squad_join(p_code text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_n integer; v_name text;
        v_max integer := (public.eduverse_squad__cfg() ->> 'members_max')::integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.squad_members where user_id = auth.uid()) then raise exception 'Leave your current squad first.'; end if;
  if (select count(*) from public.squad_join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Too many wrong codes. Try again in an hour.'; end if;
  select s.id, s.name into v_id, v_name from public.squads s where s.code = upper(btrim(coalesce(p_code,'')));
  if v_id is null then
    insert into public.squad_join_fails (user_id) values (auth.uid());
    return '';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_id::text));
  select count(*) into v_n from public.squad_members where squad_id = v_id;
  if v_n >= v_max then raise exception 'This squad is full (% members).', v_max; end if;
  insert into public.squad_members (squad_id, user_id) values (v_id, auth.uid());
  return v_name;
end $$;

-- Who may call what: the site may join a squad as before; nobody may call the number function directly.
revoke execute on function public.eduverse_squad__cfg() from public, anon, authenticated;
revoke execute on function public.eduverse_squad_join(text) from public, anon;
grant execute on function public.eduverse_squad_join(text) to authenticated;

-- EduVerse Arena: the weekly tournament.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels-ranked.sql (the ranked duel step). It changes no table and no function of that file.
--
-- What it adds
--   * A weekly tournament made from the RANKED duels against a random opponent that students already play.
--     Nothing new is written while a duel runs: the table is worked out from public.duel_matches (one row for each
--     random-opponent duel; settled_at and result are written once, by eduverse_ranked__settle, when the duel ends).
--   * A week runs from Monday 00:00 to Sunday 23:59 in ONE time zone (Asia/Karachi, set below). A duel belongs to the
--     week in which it ENDED.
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
    'tz',           'Asia/Karachi',  -- the ONE time zone of the tournament week (Monday 00:00 to Sunday 23:59 there)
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

-- The Monday (a calendar date in the tournament's time zone) of the week that holds the moment p_at.
create or replace function public.eduverse_arena__monday(p_at timestamptz)
returns date language sql stable set search_path = public, pg_temp as $$
  select date_trunc('week', p_at at time zone (public.eduverse_arena__cfg() ->> 'tz'))::date
$$;

-- The moment a calendar day starts (00:00) in the tournament's time zone.
create or replace function public.eduverse_arena__at(p_day date)
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select p_day::timestamp at time zone (public.eduverse_arena__cfg() ->> 'tz')
$$;

-- =================================================================================================================
-- Tables. Both closed: the site can only use the functions below.
-- =================================================================================================================

-- One row for each week that has been closed (also a week in which nobody played).
create table if not exists public.arena_weeks (
  week_start date primary key,                      -- the Monday of the week, in the tournament's time zone
  players integer not null default 0 check (players >= 0),
  closed_at timestamptz not null default now()
);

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

-- Writes down the top three of every week that has ended and has not been closed yet. Called by the two site
-- functions, so the first student who opens the Arena after Sunday midnight closes the week. Safe when many students
-- do that at the same moment: one of them does the work under a lock, the others wait and find it done.
create or replace function public.eduverse_arena__close()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_this date := public.eduverse_arena__monday(public.eduverse_arena__now());
        v_prev date; v_last date; v_w date; v_first timestamptz; v_new integer; v_players integer;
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
    select count(*) into v_players from public.eduverse_arena__board(public.eduverse_arena__at(v_w), public.eduverse_arena__at(v_w + 7));
    insert into public.arena_weeks (week_start, players) values (v_w, v_players) on conflict do nothing;
    get diagnostics v_new = row_count;
    if v_new = 1 then
      insert into public.arena_week_winners (week_start, pos, user_id, points, wins, draws, losses, games, elo)
      select v_w, b.pos, b.user_id, b.points, b.wins, b.draws, b.losses, b.games, b.elo
        from public.eduverse_arena__board(public.eduverse_arena__at(v_w), public.eduverse_arena__at(v_w + 7)) b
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
--   week_start, week_end   the moment the week starts and the moment it ends (the next Monday 00:00)
--   starts_on, ends_on     the same as calendar dates in the tournament's time zone (Monday and Sunday), tz = that zone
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
  v_this := public.eduverse_arena__monday(v_now);
  v_from := public.eduverse_arena__at(v_this); v_to := public.eduverse_arena__at(v_this + 7);

  select count(*), coalesce(jsonb_agg(jsonb_build_object('pos', b.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(b.user_id),
           'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games, 'elo', b.elo,
           'is_me', b.user_id = v_me) order by b.pos) filter (where b.pos <= v_lim), '[]'::jsonb),
         (jsonb_agg(jsonb_build_object('pos', b.pos, 'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games))
            filter (where b.user_id = v_me)) -> 0
    into v_total, v_top, v_mine
    from public.eduverse_arena__board(v_from, v_to) b
    join public.duel_accounts a on a.user_id = b.user_id;

  select jsonb_build_object('week_start', public.eduverse_arena__at(v_this - 7), 'starts_on', to_char(v_this - 7, 'YYYY-MM-DD'),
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
  v_this := public.eduverse_arena__monday(public.eduverse_arena__now());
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
  public.eduverse_arena__at(date), public.eduverse_arena__board(timestamptz, timestamptz), public.eduverse_arena__close()
  from public, anon, authenticated;
revoke execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) from public, anon;
grant execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) to authenticated;

-- EduVerse Study hall: a live, silent study room with a focus timer.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels-ranked.sql (friends, player codes, online status) and squads.sql (study squads).
-- Run squads-10.sql too (before or after this file): the Squads page then knows the squad size from the server.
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
-- A day and a week are those of Pakistan (Asia/Karachi). A week starts on Monday.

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
    'tz',             'Asia/Karachi',  -- the time zone of "today" and "this week"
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

-- The focus seconds of one student from p_from (a day) onwards, as OTHER students may see them.
-- For a student who switched their online status off, the seconds of a session that is still running are held back
-- until that session has ended (see "Privacy" at the top).
create or replace function public.eduverse_hall__shown_secs(p_user uuid, p_from date)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0,
           coalesce((select sum(d.secs) from public.hall_days d where d.user_id = p_user and d.day >= p_from), 0)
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
                   coalesce((select sum(x.xp) from public.xp_entries x where x.user_id = sm.user_id and x.awarded_at >= date_trunc('week', now())), 0)::integer as xp,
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
