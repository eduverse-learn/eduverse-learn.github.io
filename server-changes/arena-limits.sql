-- EduVerse: Arena fair play. Paste into the Supabase SQL editor and press Run. Safe to run again.
-- Run it after duels-ranked.sql and arena.sql (already in). If arena.sql is ever run again, run this file again too.
--
--   Rest      after a ranked duel ends, 2 minutes before the same student can search for the next one.
--   Per day   at most 15 ranked duels in 24 hours (was 40).
--   Weekly    the tournament counts a student's first 10 ranked duels of each day, and a win over an opponent who
--             answered fewer than 3 questions (quit early) gives no tournament points.
-- Not-ranked duels and duels with friends are not limited.

do $$ begin
  if to_regclass('public.duel_queue') is null or to_regclass('public.duel_matches') is null or to_regclass('public.duel_players') is null
     or to_regprocedure('public.eduverse_arena__cfg()') is null then
    raise exception 'Run duels-ranked.sql and arena.sql first, then run this file again.'; end if;
end $$;

-- THE NUMBERS. Change a number here, then run the whole file again.
create or replace function public.eduverse_fair__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object('rest_secs', 120, 'day_max', 15, 'week_day_counts', 10, 'quit_under', 3)
$$;

-- Seconds a student still has to rest, and how many ranked duels they played in the last 24 hours.
create or replace function public.eduverse_fair__state(p_user uuid)
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'secs', greatest(0, ceil(coalesce((public.eduverse_fair__cfg() ->> 'rest_secs')::numeric - extract(epoch from (clock_timestamp() -
              (select max(m.settled_at) from public.duel_matches m where m.rated and (m.a = p_user or m.b = p_user)))), 0)))::integer,
    'today', (select count(*) from public.duel_matches m where m.rated and m.matched_at > now() - interval '24 hours' and (m.a = p_user or m.b = p_user)),
    'day_max', (public.eduverse_fair__cfg() ->> 'day_max')::integer)
$$;

create or replace function public.eduverse_arena_rest()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return public.eduverse_fair__state(auth.uid());
end $$;

-- A search for a ranked opponent is refused while the student is resting or has had enough for the day.
create or replace function public.eduverse_fair__queue()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare s jsonb; v_secs integer;
begin
  if not new.rated then return new; end if;
  s := public.eduverse_fair__state(new.user_id);
  v_secs := (s ->> 'secs')::integer;
  if (s ->> 'today')::integer >= (s ->> 'day_max')::integer then
    raise exception 'You have played % ranked duels today. That is the limit for one day. Not-ranked duels are still open.', s ->> 'day_max'; end if;
  if v_secs > 0 then
    raise exception 'Arena rest: your next ranked duel opens in % seconds.', v_secs; end if;
  return new;
end $$;
drop trigger if exists eduverse_fair_queue on public.duel_queue;
create trigger eduverse_fair_queue before insert on public.duel_queue for each row execute function public.eduverse_fair__queue();

-- The weekly table (the same one as in arena.sql) with the two fair-play rules.
create or replace function public.eduverse_arena__board(p_from timestamptz, p_to timestamptz)
returns table (pos integer, user_id uuid, points integer, wins integer, draws integer, losses integer, games integer, elo integer, first_win timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  with c as (select public.eduverse_arena__cfg() as cfg, public.eduverse_fair__cfg() as fair, (public.eduverse_ranked__cfg() ->> 'start')::integer as start_elo),
  p as (       -- one row for each player of each ranked duel: 1 = won, 0 = drew, -1 = lost; opp = the other player
    select m.a as uid, m.b as opp, m.duel_id, case m.result when 'a' then 1 when 'draw' then 0 else -1 end as r, m.settled_at, m.id, m.a_after as after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
    union all
    select m.b, m.a, m.duel_id, case m.result when 'b' then 1 when 'draw' then 0 else -1 end, m.settled_at, m.id, m.b_after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
  ),
  g as (       -- only the first duels of each day, and no points for beating someone who walked away at the start
    select n.uid, n.r, n.settled_at, n.id, n.after
      from (select p.*, row_number() over (partition by p.uid, (p.settled_at at time zone 'UTC')::date order by p.settled_at, p.id) as nth from p) n
      cross join c
     where n.nth <= (c.fair ->> 'week_day_counts')::integer
       and not (n.r = 1 and exists (select 1 from public.duel_players q where q.duel_id = n.duel_id and q.user_id = n.opp
                                       and q.left_at is not null and q.idx < (c.fair ->> 'quit_under')::integer))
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

revoke execute on function public.eduverse_fair__cfg(), public.eduverse_fair__state(uuid), public.eduverse_fair__queue(),
  public.eduverse_arena__board(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.eduverse_arena_rest() from public, anon;
grant execute on function public.eduverse_arena_rest() to authenticated;

notify pgrst, 'reload schema';
select 'Arena fair play is ready.' as result;
