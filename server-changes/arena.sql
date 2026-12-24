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
