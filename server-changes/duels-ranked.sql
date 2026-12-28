-- EduVerse ranked duels, friends and profile cards.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels.sql (the 1v1 duel step; it is also inside ALL-NEW-FEATURES.sql).
-- IMPORTANT: this file replaces five functions of duels.sql with longer versions (state, progress and three helpers).
--            If you ever run duels.sql or ALL-NEW-FEATURES.sql again, run THIS file again straight afterwards.
--
-- What it adds
--   * A public player code ("handle") for every account: 8 random characters, never made from the account id.
--   * Friends: requests, at most 10 friends each, and "challenge a friend" invitations that last 10 minutes.
--   * Duels against a random opponent, one subject or "general" (questions from the subjects both chose). The student
--     chooses "Ranked" (changes the rating) or "Not ranked" (just for fun); the two kinds are never matched together.
--   * Ratings (Elo): a general rating and one rating for each subject, with a top-100 leaderboard.
--   * A memory of which questions each account has been asked, so ranked questions do not repeat until the pool
--     is used up (after that, the ones asked longest ago come first).
--   * Sudden death: equal points at the end of a random-opponent duel adds one more question (at most 3).
--   * A not-ranked random duel is the same game (the server chooses the questions, the same clock, sudden death) but it
--     changes no rating, is never on the leaderboard, and leaving it costs nothing.
--   * Friend duels made with a link keep working exactly as before and are NEVER rated.
--   * Online status: next to a player's name the site shows "Online", "In a duel", "Away" or "Offline". Only friends see
--     how long ago a friend was last here. Any student can switch their own status off (they then look "Offline" to all).
--   * Add a friend during a duel: the duel tells each player how they stand with the other while the questions run.
--   * Match review: the server notes how long each answer took, so the review can say who was faster on a question.
--
-- =================================================================================================================
-- FAIR PLAY: WHAT THIS CAN AND CANNOT STOP. Please read.
-- =================================================================================================================
--   The marks (1, 0.5 or 0) are still worked out in each student's browser, because the answers a student types
--   never leave their device. A determined cheat who edits the page can therefore send marks they did not earn.
--   This file cannot make that impossible. It makes it harder and less useful:
--     1. Only duels against a RANDOM opponent, started as "Ranked", are rated. Duels with a friend never change a rating.
--     2. The SERVER chooses the questions of a ranked duel (from the easier three tiers both players have).
--     3. An answer cannot arrive faster than 1.2 seconds after its question opened, by the server's clock.
--        A faster answer is counted as missed. The time a player reports must also agree with the server's clock.
--     4. Two students can play each other at most 3 ranked duels a day, so friends cannot feed each other points.
--     5. An account can play at most 40 ranked duels a day.
--     6. Leaving a ranked duel is a loss.
--     7. Ratings are changed only inside eduverse_ranked__settle(), once for each duel, under a lock.
--   Ranked duels give NO XP and no credits, so a forged rating wins nothing except a place on one leaderboard.
--   If one account's rating looks impossible, look at it here (SQL Editor):
--     select * from public.duel_matches order by matched_at desc limit 200;
--
-- Privacy
--   Other students only ever see a first name (letters only), a player code, a level, a rating and results.
--   Never an email, a surname or an account id. A student must agree once before their first ranked duel
--   ("Other students will see your first name and rating"); the answer is kept in duel_accounts.ranked_ok_at.
--   Online status is one of four words and nothing more. The minutes ("last seen 3 hours ago") go only to friends.
--   A student who switches their status off (duel_accounts.show_status = false) is "Offline" to everyone, friends too.
--
-- It needs these, which the site already has: auth.users, public.profiles, public.account_bans, the tables of
-- duels.sql, and (for the XP shown on a profile card) public.xp_entries. Without xp_entries the card shows 0 XP.

do $$ begin
  if to_regclass('public.duels') is null or to_regclass('public.duel_players') is null then
    raise exception 'Run duels.sql first (the 1v1 duel step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- =================================================================================================================
create or replace function public.eduverse_ranked__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'start',           1000,  -- everyone's rating before their first ranked duel
    'floor',           100,   -- a rating never goes below this
    'k_new',           32,    -- how fast a rating moves in a player's first games
    'k',               24,    -- and after that
    'k_games',         10,    -- how many games count as "first games"
    'friends_max',     10,    -- most friends one student can have
    'requests_day',    20,    -- friend requests one student can send in a day
    'pending_max',     30,    -- unanswered requests one student can have waiting
    'decline_days',    7,     -- after "Decline", the same student cannot ask again for this many days
    'challenge_min',   10,    -- a "challenge a friend" invitation lasts this many minutes
    'challenges_hour', 300,   -- invitations one student can send in an hour (only stops a script)
    'pair_day',        3,     -- ranked duels the same two students can play in a day
    'rated_day',       40,    -- ranked duels one account can play in a day
    'casual_day',      100,   -- not-ranked random duels one account can play in a day
    'queue_secs',      15,    -- a student who stops asking for this long is taken out of the queue
    'joins_10min',     40,    -- times one student can start a search in 10 minutes
    'gap_start',       150,   -- rating difference allowed at the start of a search
    'gap_step',        20,    -- extra difference allowed for each second of waiting
    'gap_open',        40,    -- after this many seconds any rating can be matched
    'tiebreak_max',    3,     -- most sudden-death questions in one duel
    'tiebreak_wait',   4,     -- seconds between "Tie!" and the sudden-death question
    'q_secs',          25,    -- seconds for each question
    'q_floor_ms',      1200,  -- an answer faster than this (milliseconds) is counted as missed (random-opponent duels)
    'n',               7,     -- questions in a ranked duel
    'countdown',       8,     -- seconds between "matched" and the first question
    'online_secs',     130,   -- "Online": the site was open in the last 2 minutes (and 10 seconds to spare, because the
                              --   site only checks in about once a minute and the time is written at most once a minute)
    'away_secs',       900,   -- "Away": not in the last 2 minutes but in the last 15; longer than that is "Offline"
    'duel_secs',       30     -- "In a duel": in a countdown or a running duel, and on that page in the last 30 seconds
  )
$$;

-- =================================================================================================================
-- Tables. All closed: the site can only use the functions below.
-- =================================================================================================================
create table if not exists public.duel_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[A-HJ-NP-Z2-9]{8}$'),
  ranked_ok_at timestamptz,                         -- when the student agreed to ranked play (null = not yet)
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- true = other students may see this student's online status; false = they look "Offline" to everyone
alter table public.duel_accounts add column if not exists show_status boolean not null default true;

-- One row for each (student, scope). scope is 'general' or a subject such as 'olevel/phys5054'.
create table if not exists public.duel_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope ~ '^[a-z0-9][a-z0-9/_-]{0,59}$'),
  elo integer not null default 1000 check (elo between 100 and 9999),
  games integer not null default 0 check (games >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  peak integer not null default 1000,
  streak integer not null default 0 check (streak >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, scope)
);
create index if not exists duel_ratings_top_idx on public.duel_ratings (scope, elo desc, games desc, user_id);

-- A friendship or a waiting request. a is always the smaller id, so two students have at most one row.
create table if not exists public.duel_friends (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  asked_by uuid not null,
  state text not null default 'pending' check (state in ('pending', 'friends')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (a, b),
  check (a < b),
  check (asked_by = a or asked_by = b)
);
create index if not exists duel_friends_b_idx on public.duel_friends (b);

-- "Decline" means: this student (other) cannot ask user_id again until the date.
create table if not exists public.duel_friend_blocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  other uuid not null references auth.users(id) on delete cascade,
  until timestamptz not null,
  primary key (user_id, other)
);

create table if not exists public.duel_friend_challenges (
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  code text not null,
  title text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (from_user, to_user)
);
create index if not exists duel_friend_challenges_to_idx on public.duel_friend_challenges (to_user, expires_at);

-- Counts for the limits (friend requests, invitations, searches). Old rows are cleared by the functions.
create table if not exists public.duel_ranked_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists duel_ranked_log_idx on public.duel_ranked_log (user_id, kind, at desc);
create index if not exists duel_ranked_log_at_idx on public.duel_ranked_log (at);

-- Students looking for a ranked opponent right now.
create table if not exists public.duel_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mode text not null check (mode in ('subject', 'general')),
  refs jsonb not null,
  n integer not null check (n in (5, 7, 10)),
  elo integer not null,
  joined_at timestamptz not null default now(),
  polled_at timestamptz not null default now(),
  matched_code text
);
alter table public.duel_queue add column if not exists rated boolean not null default true;   -- Ranked, or Not ranked (just for fun)

-- Which questions each account has been asked in ranked duels.
create table if not exists public.duel_asked (
  user_id uuid not null references auth.users(id) on delete cascade,
  ref text not null,
  idx integer not null,
  asked_at timestamptz not null default now(),
  primary key (user_id, ref, idx)
);

-- One row for each random-opponent duel, kept after the duel itself is cleared. unique (duel_id) and settled_at make
-- "each duel is rated exactly once" a rule of the database. a is seat 1, b is seat 2.
-- rated = false is a "Not ranked" duel: it is only counted for the daily limit and never changes a rating.
create table if not exists public.duel_matches (
  id bigint generated always as identity primary key,
  duel_id uuid unique references public.duels(id) on delete set null,
  code text not null,
  mode text not null check (mode in ('subject', 'general')),
  ref text not null,
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  matched_at timestamptz not null default now(),
  settled_at timestamptz,
  result text check (result in ('a', 'b', 'draw')),
  a_before integer, a_after integer, b_before integer, b_after integer,
  a_scope_before integer, a_scope_after integer, b_scope_before integer, b_scope_after integer,
  check (a <> b)
);
alter table public.duel_matches add column if not exists rated boolean not null default true;
create index if not exists duel_matches_a_idx on public.duel_matches (a, matched_at desc);
create index if not exists duel_matches_b_idx on public.duel_matches (b, matched_at desc);

-- New columns on the two duel tables. Friend duels keep the defaults (not rated, mode 'friend').
-- mode 'subject' or 'general' = a duel against a random opponent (rated or not); rated = it changes ratings.
alter table public.duels add column if not exists rated boolean not null default false;
alter table public.duels add column if not exists mode text not null default 'friend';
alter table public.duels add column if not exists tiebreak integer not null default 0;
alter table public.duels add column if not exists extra jsonb;          -- spare questions for sudden death
alter table public.duels add column if not exists decks jsonb;          -- general mode: {subject: deck size}
alter table public.duels add column if not exists tb_at timestamptz;    -- when the newest sudden-death question opens
alter table public.duels add column if not exists tb_ms0 jsonb;         -- each seat's time when it was added
alter table public.duel_players add column if not exists q_at timestamptz;      -- when this player's last answer arrived
alter table public.duel_players add column if not exists left_at timestamptz;   -- the player left a ranked duel
alter table public.duel_players add column if not exists q_ms jsonb not null default '[]'::jsonb;   -- how long each answer took (milliseconds, the server's clock)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'duels_mode_check' and conrelid = 'public.duels'::regclass) then
    alter table public.duels add constraint duels_mode_check check (mode in ('friend', 'subject', 'general'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'duels_tiebreak_check' and conrelid = 'public.duels'::regclass) then
    alter table public.duels add constraint duels_tiebreak_check check (tiebreak between 0 and 3);
  end if;
end $$;
-- a ranked duel can grow from 10 to 13 questions (sudden death)
alter table public.duel_players drop constraint if exists duel_players_idx_check;
alter table public.duel_players add constraint duel_players_idx_check check (idx between 0 and 13);
alter table public.duel_players drop constraint if exists duel_players_score_check;
alter table public.duel_players add constraint duel_players_score_check check (score between 0 and 13);

alter table public.duel_accounts enable row level security;
alter table public.duel_ratings enable row level security;
alter table public.duel_friends enable row level security;
alter table public.duel_friend_blocks enable row level security;
alter table public.duel_friend_challenges enable row level security;
alter table public.duel_ranked_log enable row level security;
alter table public.duel_queue enable row level security;
alter table public.duel_asked enable row level security;
alter table public.duel_matches enable row level security;
revoke all on public.duel_accounts, public.duel_ratings, public.duel_friends, public.duel_friend_blocks, public.duel_friend_challenges,
  public.duel_ranked_log, public.duel_queue, public.duel_asked, public.duel_matches from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- Every site function starts here: the caller must be signed in and not suspended. Returns the caller's id.
create or replace function public.eduverse_ranked__gate()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return auth.uid();
end $$;

-- First name only, letters only (so it can never carry a phone number, a link or an email).
-- A name the site's own name check refuses is shown as "Student".
create or replace function public.eduverse_ranked__name(p_user uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text; v_ok boolean := true;
begin
  select left(regexp_replace(split_part(btrim(p.full_name), ' ', 1), '[^[:alpha:]]', '', 'g'), 20) into v
    from public.profiles p where p.id = p_user;
  if v is null or char_length(v) < 1 then return 'Student'; end if;
  if to_regprocedure('public.eduverse_username_ok(text)') is not null then
    execute 'select public.eduverse_username_ok($1)' into v_ok using v;
  end if;
  if not coalesce(v_ok, false) then return 'Student'; end if;
  return v;
end $$;

-- A new player code: 8 characters from 32 (no 0, O, 1 or I), from the database's strong random source.
create or replace function public.eduverse_ranked__newhandle()
returns text language sql volatile security definer set search_path = public, pg_temp as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(u.b, i.i) & 31), 1), '')
    from (select uuid_send(gen_random_uuid()) as b) u, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i(i)
$$;

-- Gives an account its player code the first time it is needed. Returns the code (null if the account is gone).
create or replace function public.eduverse_ranked__ensure(p_user uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v text; i integer := 0;
begin
  if p_user is null then return null; end if;
  select handle into v from public.duel_accounts where user_id = p_user;
  while v is null loop
    begin
      insert into public.duel_accounts (user_id, handle) values (p_user, public.eduverse_ranked__newhandle()) on conflict do nothing;
    exception when foreign_key_violation then return null;
    end;
    select handle into v from public.duel_accounts where user_id = p_user;
    i := i + 1; if v is null and i > 10 then raise exception 'Please try again.'; end if;
  end loop;
  return v;
end $$;

-- Notes that the student is using the site (at most one write a minute). The online status is worked out from this.
-- It is called by everything the site asks while it is open: the inbox check (about once a minute), the search for an
-- opponent, the duel itself, profile cards, the friends list and the leaderboard.
create or replace function public.eduverse_ranked__touch(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.duel_accounts set last_seen = clock_timestamp()
   where user_id = p_user and last_seen < clock_timestamp() - interval '60 seconds'
$$;

-- A player's online status as OTHER students see it. One of four words, never a time:
--   duel     in a countdown or a running duel right now (and on that page in the last 30 seconds)
--   online   the site was open in the last 2 minutes
--   away     not in the last 2 minutes, but in the last 15
--   offline  longer ago than that, OR the student has switched their status off
create or replace function public.eduverse_ranked__status(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when a.user_id is null or not a.show_status then 'offline'
    when exists (select 1 from public.duel_players p join public.duels d on d.id = p.duel_id
                  where p.user_id = p_user and p.left_at is null and d.state in ('countdown', 'playing')
                    and p.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'duel_secs')::integer)) then 'duel'
    when a.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'online_secs')::integer) then 'online'
    when a.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'away_secs')::integer) then 'away'
    else 'offline' end
    from (select public.eduverse_ranked__cfg() as cfg) c
    left join public.duel_accounts a on a.user_id = p_user
$$;

-- How many minutes ago a player was last here. ONLY for friends: every function that returns it checks the friendship.
-- Null when the student has switched their status off, or has been away for more than 30 days.
create or replace function public.eduverse_ranked__seen_min(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case when not a.show_status or a.last_seen < now() - interval '30 days' then null
              else greatest(0, floor(extract(epoch from (clock_timestamp() - a.last_seen)) / 60))::integer end
    from public.duel_accounts a where a.user_id = p_user
$$;

-- The server's own XP total for a student (0 when the XP table is not there).
create or replace function public.eduverse_ranked__xp(p_user uuid)
returns integer language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v bigint := 0;
begin
  if to_regclass('public.xp_entries') is null then return 0; end if;
  execute 'select coalesce(sum(x.xp), 0) from public.xp_entries x where x.user_id = $1' into v using p_user;
  return least(coalesce(v, 0), 2000000000)::integer;
end $$;

-- A student's place on one ladder (1 = top). Null until they have played a ranked duel in that scope.
-- The order is: higher rating, then more games, then the account id (only to make the order steady).
create or replace function public.eduverse_ranked__pos(p_user uuid, p_scope text)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select (1 + (select count(*) from public.duel_ratings o
                where o.scope = p_scope and o.games >= 1
                  and (o.elo > r.elo or (o.elo = r.elo and (o.games > r.games or (o.games = r.games and o.user_id < r.user_id))))
                  and not exists (select 1 from public.account_bans b where b.user_id = o.user_id)))::integer
    from public.duel_ratings r where r.user_id = p_user and r.scope = p_scope and r.games >= 1
$$;

-- The small card of a player: code, first name, general rating, games. With p_full also the XP and the position.
create or replace function public.eduverse_ranked__card(p_user uuid, p_full boolean)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_handle text; r public.duel_ratings%rowtype; v jsonb;
begin
  select handle into v_handle from public.duel_accounts where user_id = p_user;
  if v_handle is null then return null; end if;
  select * into r from public.duel_ratings where user_id = p_user and scope = 'general';
  v := jsonb_build_object('handle', v_handle, 'name', public.eduverse_ranked__name(p_user),
         'elo', coalesce(r.elo, (public.eduverse_ranked__cfg() ->> 'start')::integer), 'games', coalesce(r.games, 0));
  if p_full then
    v := v || jsonb_build_object('xp', public.eduverse_ranked__xp(p_user), 'rank', public.eduverse_ranked__pos(p_user, 'general'));
  end if;
  return v;
end $$;

-- Who a player code belongs to. An unknown code and a suspended account look the same.
create or replace function public.eduverse_ranked__who(p_handle text)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_h text := upper(btrim(coalesce(p_handle, ''))); v uuid;
begin
  if v_h ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select a.user_id into v from public.duel_accounts a
     where a.handle = v_h and not exists (select 1 from public.account_bans b where b.user_id = a.user_id);
  end if;
  if v is null then raise exception 'That player was not found.'; end if;
  return v;
end $$;

-- How p_me stands with p_other: me, friend, sent (I asked), received (they asked) or none.
create or replace function public.eduverse_ranked__rel(p_me uuid, p_other uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_me = p_other then 'me' else coalesce((
    select case when f.state = 'friends' then 'friend' when f.asked_by = p_me then 'sent' else 'received' end
      from public.duel_friends f where f.a = least(p_me, p_other) and f.b = greatest(p_me, p_other)), 'none') end
$$;

create or replace function public.eduverse_ranked__friend_count(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_friends f where f.state = 'friends' and (f.a = p_user or f.b = p_user)
$$;

-- A limit: at most p_max of one kind of action in p_window. Raises p_msg when the limit is reached.
create or replace function public.eduverse_ranked__limit(p_user uuid, p_kind text, p_max integer, p_window interval, p_msg text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.duel_ranked_log l where l.user_id = p_user and l.kind = p_kind and l.at > now() - p_window) >= p_max then
    raise exception '%', p_msg;
  end if;
  insert into public.duel_ranked_log (user_id, kind) values (p_user, p_kind);
end $$;

-- The usual Elo step. p_score: 1 win, 0.5 draw, 0 loss. p_games: rated games this player had before this one.
create or replace function public.eduverse_ranked__elo(p_rating integer, p_opponent integer, p_score numeric, p_games integer)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select greatest((c.cfg ->> 'floor')::integer,
           round(p_rating + (case when p_games < (c.cfg ->> 'k_games')::integer then (c.cfg ->> 'k_new')::numeric else (c.cfg ->> 'k')::numeric end)
                            * (p_score - 1.0 / (1.0 + power(10.0::numeric, (p_opponent - p_rating)::numeric / 400.0))))::integer)
    from (select public.eduverse_ranked__cfg() as cfg) c
$$;

-- Ranked duels the two have played with each other in the last 24 hours (not-ranked ones are not counted).
create or replace function public.eduverse_ranked__pair_count(p_a uuid, p_b uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_matches m
   where m.rated and m.matched_at > now() - interval '24 hours' and ((m.a = p_a and m.b = p_b) or (m.a = p_b and m.b = p_a))
$$;

-- Random-opponent duels one account has played in the last 24 hours: ranked ones (p_rated) or not-ranked ones.
create or replace function public.eduverse_ranked__day_count(p_user uuid, p_rated boolean)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_matches m
   where m.rated = p_rated and m.matched_at > now() - interval '24 hours' and (m.a = p_user or m.b = p_user)
$$;

-- Checks and tidies the subjects a student sends when they look for a ranked duel.
-- Each entry: {ref: subject, deck: how many flashcards the subject has on this device, easy: [card numbers in tiers 1 to 3]}.
create or replace function public.eduverse_ranked__refs(p_mode text, p_refs jsonb, p_n integer)
returns jsonb language plpgsql immutable set search_path = public, pg_temp as $$
declare e jsonb; v_out jsonb := '[]'::jsonb; v_ref text; v_deck numeric; v_easy jsonb; v_seen text[] := '{}'; v_cnt integer;
        v_tb integer := (public.eduverse_ranked__cfg() ->> 'tiebreak_max')::integer;
begin
  if p_refs is null or jsonb_typeof(p_refs) <> 'array' or jsonb_array_length(p_refs) < 1 then raise exception 'Choose a subject.'; end if;
  if p_mode = 'subject' and jsonb_array_length(p_refs) <> 1 then raise exception 'Choose one subject.'; end if;
  if jsonb_array_length(p_refs) > 8 then raise exception 'Choose 1 to 8 subjects.'; end if;
  for e in select x.v from jsonb_array_elements(p_refs) x(v) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'ref') is distinct from 'string' or jsonb_typeof(e -> 'deck') is distinct from 'number'
       or jsonb_typeof(e -> 'easy') is distinct from 'array' then raise exception 'The subjects were not valid.'; end if;
    v_ref := e ->> 'ref'; v_deck := (e ->> 'deck')::numeric; v_easy := e -> 'easy';
    if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' or v_ref = 'general' or v_ref = any (v_seen) then raise exception 'The subjects were not valid.'; end if;
    if v_deck <> floor(v_deck) or v_deck < 12 or v_deck > 5000 then raise exception 'The subjects were not valid.'; end if;
    if jsonb_array_length(v_easy) > 1200 then raise exception 'The subjects were not valid.'; end if;
    if exists (select 1 from jsonb_array_elements(v_easy) x(v) where jsonb_typeof(x.v) <> 'number') then raise exception 'The subjects were not valid.'; end if;
    if exists (select 1 from jsonb_array_elements(v_easy) x(v)
                where (x.v #>> '{}')::numeric < 0 or (x.v #>> '{}')::numeric >= v_deck or (x.v #>> '{}')::numeric <> floor((x.v #>> '{}')::numeric)) then
      raise exception 'The subjects were not valid.'; end if;
    select count(distinct (x.v #>> '{}')::numeric) into v_cnt from jsonb_array_elements(v_easy) x(v);
    if v_cnt <> jsonb_array_length(v_easy) then raise exception 'The subjects were not valid.'; end if;
    if p_mode = 'subject' and v_cnt < p_n + v_tb then raise exception 'This subject does not have enough questions for a ranked duel yet.'; end if;
    v_seen := v_seen || v_ref;
    v_out := v_out || jsonb_build_array(jsonb_build_object('ref', v_ref, 'deck', v_deck::integer,
      'easy', (select coalesce(jsonb_agg(t.i order by t.i), '[]'::jsonb) from (select (x.v #>> '{}')::integer as i from jsonb_array_elements(v_easy) x(v)) t)));
  end loop;
  return v_out;
end $$;

-- Starts a duel between two students who are both in the queue (both Ranked, or both Not ranked). p_a has waited longer (seat 1).
-- The server chooses the questions: only ones BOTH listed, first the ones neither has been asked, then the ones only
-- one has been asked, then the ones asked longest ago; spread across the subjects they share.
-- Returns the duel code, or null when the two do not share enough questions.
create or replace function public.eduverse_ranked__start(p_a uuid, p_b uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare qa public.duel_queue%rowtype; qb public.duel_queue%rowtype; cfg jsonb := public.eduverse_ranked__cfg();
        v_tb integer := (cfg ->> 'tiebreak_max')::integer; v_all jsonb; v_picks jsonb; v_extra jsonb; v_decks jsonb;
        v_ref text; v_deck integer; v_code text; v_id uuid; i integer := 0; v_n integer;
begin
  select * into qa from public.duel_queue where user_id = p_a;
  select * into qb from public.duel_queue where user_id = p_b;
  if qa.user_id is null or qb.user_id is null or qa.mode <> qb.mode or qa.n <> qb.n or qa.rated <> qb.rated then return null; end if;
  v_n := qa.n;

  with ma as (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck, e.v -> 'easy' as easy from jsonb_array_elements(qa.refs) e(v)),
       mb as (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck, e.v -> 'easy' as easy from jsonb_array_elements(qb.refs) e(v)),
       pool as (select ma.ref, (x.v #>> '{}')::integer as idx
                  from ma join mb on mb.ref = ma.ref and mb.deck = ma.deck
                  cross join lateral jsonb_array_elements(ma.easy) x(v)
                 where mb.easy @> x.v),
       scored as (select p.ref, p.idx,
                         (sa.asked_at is not null)::integer + (sb.asked_at is not null)::integer as seen,
                         greatest(sa.asked_at, sb.asked_at) as last_at
                    from pool p
                    left join public.duel_asked sa on sa.user_id = p_a and sa.ref = p.ref and sa.idx = p.idx
                    left join public.duel_asked sb on sb.user_id = p_b and sb.ref = p.ref and sb.idx = p.idx),
       turns as (select s.*, row_number() over (partition by s.ref, s.seen order by s.last_at asc nulls first, random()) as rn from scored s),
       lined as (select t.*, row_number() over (order by t.seen, t.rn, random()) as ord from turns t)
  select jsonb_agg(jsonb_build_object('ref', l.ref, 'i', l.idx) order by l.ord) into v_all from lined l where l.ord <= v_n + v_tb;
  if v_all is null or jsonb_array_length(v_all) < v_n + v_tb then return null; end if;

  select jsonb_object_agg(ma.ref, ma.deck) into v_decks
    from (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck from jsonb_array_elements(qa.refs) e(v)) ma
    join (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck from jsonb_array_elements(qb.refs) e(v)) mb
      on mb.ref = ma.ref and mb.deck = ma.deck;
  if qa.mode = 'subject' then
    v_ref := v_all -> 0 ->> 'ref'; v_deck := (v_decks ->> v_ref)::integer;
    select jsonb_agg((t.e ->> 'i')::integer order by t.o) filter (where t.o <= v_n),
           jsonb_agg((t.e ->> 'i')::integer order by t.o) filter (where t.o > v_n)
      into v_picks, v_extra from jsonb_array_elements(v_all) with ordinality as t(e, o);
  else
    v_ref := 'general'; v_deck := least(5000, (select sum((x.value #>> '{}')::integer) from jsonb_each(v_decks) x))::integer;
    select jsonb_agg(t.e order by t.o) filter (where t.o <= v_n), jsonb_agg(t.e order by t.o) filter (where t.o > v_n)
      into v_picks, v_extra from jsonb_array_elements(v_all) with ordinality as t(e, o);
  end if;

  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.duels where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.duels (code, creator, opponent, ref, title, picks, deck, state, starts_at, rated, mode, extra, decks)
  values (v_code, p_a, p_b, v_ref, left(case when qa.rated then 'Ranked ' else 'Not ranked ' end || case when qa.mode = 'general' then 'general' else v_ref end, 80),
          v_picks, v_deck, 'countdown', clock_timestamp() + make_interval(secs => (cfg ->> 'countdown')::integer), qa.rated, qa.mode, v_extra, v_decks)
  returning id into v_id;
  insert into public.duel_players (duel_id, user_id, seat, ready) values (v_id, p_a, 1, true), (v_id, p_b, 2, true);
  insert into public.duel_matches (duel_id, code, mode, ref, a, b, rated) values (v_id, v_code, qa.mode, v_ref, p_a, p_b, qa.rated);
  -- remember what each of them has now been asked
  insert into public.duel_asked (user_id, ref, idx, asked_at)
  select u.id, t.e ->> 'ref', (t.e ->> 'i')::integer, clock_timestamp()
    from jsonb_array_elements(v_all) with ordinality as t(e, o), (values (p_a), (p_b)) as u(id)
   where t.o <= v_n
  on conflict (user_id, ref, idx) do update set asked_at = excluded.asked_at;
  update public.duel_queue set matched_code = v_code where user_id in (p_a, p_b);
  return v_code;
end $$;

-- Looks for an opponent for p_me among the students in the queue. The caller holds the queue lock.
-- Same kind of duel, same choice of Ranked or Not ranked, same number of questions; never yourself; for ranked duels
-- never a pair that has played 3 ranked duels today; closest rating first; the rating difference allowed grows with
-- the time the longer-waiting player has waited.
create or replace function public.eduverse_ranked__match(p_me uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare me public.duel_queue%rowtype; c public.duel_queue%rowtype; cfg jsonb := public.eduverse_ranked__cfg();
        v_now timestamptz := clock_timestamp(); v_wait numeric; v_code text;
begin
  delete from public.duel_queue
   where (matched_code is null and polled_at < v_now - make_interval(secs => (cfg ->> 'queue_secs')::integer))
      or (matched_code is not null and polled_at < v_now - interval '2 minutes');
  select * into me from public.duel_queue where user_id = p_me and matched_code is null;
  if me.user_id is null then return null; end if;
  for c in select q.* from public.duel_queue q
            where q.user_id <> p_me and q.matched_code is null and q.mode = me.mode and q.n = me.n and q.rated = me.rated
              and not exists (select 1 from public.account_bans b where b.user_id = q.user_id)
            order by abs(q.elo - me.elo), q.joined_at limit 40
  loop
    v_wait := extract(epoch from (v_now - least(me.joined_at, c.joined_at)));
    if v_wait < (cfg ->> 'gap_open')::numeric
       and abs(c.elo - me.elo) > (cfg ->> 'gap_start')::numeric + (cfg ->> 'gap_step')::numeric * greatest(v_wait, 0) then continue; end if;
    if me.rated then
      if public.eduverse_ranked__pair_count(p_me, c.user_id) >= (cfg ->> 'pair_day')::integer then continue; end if;
      if public.eduverse_ranked__day_count(c.user_id, true) >= (cfg ->> 'rated_day')::integer then continue; end if;
    elsif public.eduverse_ranked__day_count(c.user_id, false) >= (cfg ->> 'casual_day')::integer then continue;
    end if;
    if me.joined_at <= c.joined_at then v_code := public.eduverse_ranked__start(p_me, c.user_id);
    else v_code := public.eduverse_ranked__start(c.user_id, p_me); end if;
    if v_code is not null then return v_code; end if;
  end loop;
  return null;
end $$;

-- Changes the ratings for one finished ranked duel. Safe to call any number of times, from both players at the same
-- moment: the row of duel_matches is locked, and settled_at means it can only ever be done once.
-- Who wins: a player who left loses; a player who finished beats one who did not; then more points; then, when both
-- finished, the shorter time; otherwise it is a draw.
-- A "subject" duel moves the subject rating AND the general rating; a "general" duel moves the general rating only.
create or replace function public.eduverse_ranked__settle(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.duel_matches%rowtype; d public.duels%rowtype; pa public.duel_players%rowtype; pb public.duel_players%rowtype;
        ga public.duel_ratings%rowtype; gb public.duel_ratings%rowtype; sa public.duel_ratings%rowtype; sb public.duel_ratings%rowtype;
        v_n integer; v_res text; v_sa numeric; v_sb numeric; a_out boolean; b_out boolean; a_fin boolean; b_fin boolean;
        v_ga integer; v_gb integer; v_ssa integer; v_ssb integer;
begin
  select * into m from public.duel_matches where duel_id = p_id for update;
  if m.id is null or m.settled_at is not null or not m.rated then return; end if;
  select * into d from public.duels where id = p_id;
  if d.id is null or d.state <> 'done' or not d.rated then return; end if;
  v_n := jsonb_array_length(d.picks);
  select * into pa from public.duel_players where duel_id = p_id and user_id = m.a;
  select * into pb from public.duel_players where duel_id = p_id and user_id = m.b;
  a_out := pa.user_id is null or pa.left_at is not null; b_out := pb.user_id is null or pb.left_at is not null;
  a_fin := not a_out and pa.idx >= v_n; b_fin := not b_out and pb.idx >= v_n;
  v_res := case
    when a_out and b_out then 'draw'
    when a_out then 'b' when b_out then 'a'
    when a_fin <> b_fin then case when a_fin then 'a' else 'b' end
    when pa.score <> pb.score then case when pa.score > pb.score then 'a' else 'b' end
    when a_fin and pa.ms <> pb.ms then case when pa.ms < pb.ms then 'a' else 'b' end
    else 'draw' end;
  v_sa := case v_res when 'a' then 1 when 'b' then 0 else 0.5 end; v_sb := 1 - v_sa;

  -- one player at a time, always in the same order, so two duels ending together cannot block each other
  perform pg_advisory_xact_lock(hashtext('duel-rating:' || least(m.a, m.b)::text));
  perform pg_advisory_xact_lock(hashtext('duel-rating:' || greatest(m.a, m.b)::text));
  insert into public.duel_ratings (user_id, scope) values (m.a, 'general'), (m.b, 'general') on conflict do nothing;
  select * into ga from public.duel_ratings where user_id = m.a and scope = 'general';
  select * into gb from public.duel_ratings where user_id = m.b and scope = 'general';
  v_ga := public.eduverse_ranked__elo(ga.elo, gb.elo, v_sa, ga.games);
  v_gb := public.eduverse_ranked__elo(gb.elo, ga.elo, v_sb, gb.games);
  update public.duel_ratings set elo = v_ga, games = games + 1, wins = wins + (v_sa = 1)::integer, losses = losses + (v_sa = 0)::integer,
         draws = draws + (v_sa = 0.5)::integer, peak = greatest(peak, v_ga), streak = case when v_sa = 1 then streak + 1 else 0 end, updated_at = now()
   where user_id = m.a and scope = 'general';
  update public.duel_ratings set elo = v_gb, games = games + 1, wins = wins + (v_sb = 1)::integer, losses = losses + (v_sb = 0)::integer,
         draws = draws + (v_sb = 0.5)::integer, peak = greatest(peak, v_gb), streak = case when v_sb = 1 then streak + 1 else 0 end, updated_at = now()
   where user_id = m.b and scope = 'general';
  if m.mode = 'subject' then
    insert into public.duel_ratings (user_id, scope) values (m.a, m.ref), (m.b, m.ref) on conflict do nothing;
    select * into sa from public.duel_ratings where user_id = m.a and scope = m.ref;
    select * into sb from public.duel_ratings where user_id = m.b and scope = m.ref;
    v_ssa := public.eduverse_ranked__elo(sa.elo, sb.elo, v_sa, sa.games);
    v_ssb := public.eduverse_ranked__elo(sb.elo, sa.elo, v_sb, sb.games);
    update public.duel_ratings set elo = v_ssa, games = games + 1, wins = wins + (v_sa = 1)::integer, losses = losses + (v_sa = 0)::integer,
           draws = draws + (v_sa = 0.5)::integer, peak = greatest(peak, v_ssa), streak = case when v_sa = 1 then streak + 1 else 0 end, updated_at = now()
     where user_id = m.a and scope = m.ref;
    update public.duel_ratings set elo = v_ssb, games = games + 1, wins = wins + (v_sb = 1)::integer, losses = losses + (v_sb = 0)::integer,
           draws = draws + (v_sb = 0.5)::integer, peak = greatest(peak, v_ssb), streak = case when v_sb = 1 then streak + 1 else 0 end, updated_at = now()
     where user_id = m.b and scope = m.ref;
  end if;
  update public.duel_matches set settled_at = clock_timestamp(), result = v_res,
         a_before = ga.elo, a_after = v_ga, b_before = gb.elo, b_after = v_gb,
         a_scope_before = sa.elo, a_scope_after = v_ssa, b_scope_before = sb.elo, b_scope_after = v_ssb
   where id = m.id;
end $$;

-- =================================================================================================================
-- The duel helpers of duels.sql, replaced by longer versions. Friend duels behave exactly as before.
-- =================================================================================================================

-- Moves a duel on when it is time: lobby -> countdown (both ready and both on the page), countdown -> playing (the start
-- time has come), playing -> done (both finished, or one finished and the other left, or it ran far too long).
-- New for duels against a random opponent: equal points when both have finished adds one sudden-death question (at
-- most 3), and a player who left ends the duel at once. Ranked ones change the ratings the moment the duel is done.
-- This function never changes a row of duel_players, so two players asking at the same moment cannot block each other.
create or replace function public.eduverse_duel__tick(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; v_now timestamptz := clock_timestamp(); v_n integer; cfg jsonb;
        v_players integer; v_ready integer; v_here integer; v_fin integer; v_gone integer; v_left integer;
        v_top numeric; v_low numeric; v_late boolean;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null then return; end if;
  if d.state = 'done' then
    if d.rated and exists (select 1 from public.duel_matches m where m.duel_id = p_id and m.settled_at is null) then
      perform public.eduverse_ranked__settle(p_id);
    end if;
    return;
  end if;
  v_n := jsonb_array_length(d.picks);
  if d.state = 'lobby' then
    select count(*), count(*) filter (where ready), count(*) filter (where last_seen > v_now - interval '20 seconds')
      into v_players, v_ready, v_here from public.duel_players where duel_id = p_id;
    if v_players = 2 and v_ready = 2 and v_here = 2 and d.created_at > v_now - interval '30 minutes' then
      update public.duels set state = 'countdown', starts_at = clock_timestamp() + interval '5 seconds' where id = p_id and state = 'lobby';
    end if;
    return;
  end if;
  select count(*), count(*) filter (where left_at is null and idx >= v_n),
         count(*) filter (where left_at is null and idx < v_n and last_seen < v_now - interval '30 seconds'),
         count(*) filter (where left_at is not null), max(score), min(score)
    into v_players, v_fin, v_gone, v_left, v_top, v_low from public.duel_players where duel_id = p_id;
  if d.state = 'countdown' then
    if d.starts_at > v_now then
      if v_left = 0 then return; end if;          -- still counting down, and nobody has left
    else
      update public.duels set state = 'playing' where id = p_id and state = 'countdown';
    end if;
  end if;
  -- sudden death: a random-opponent duel, both finished, equal points, and a spare question is left
  if d.mode <> 'friend' and v_left = 0 and v_players = 2 and v_fin = 2 and v_top = v_low then
    cfg := public.eduverse_ranked__cfg();
    if d.tiebreak < (cfg ->> 'tiebreak_max')::integer and d.extra is not null and jsonb_array_length(d.extra) > d.tiebreak then
      update public.duels
         set picks = picks || jsonb_build_array(extra -> tiebreak), tiebreak = tiebreak + 1,
             tb_at = clock_timestamp() + make_interval(secs => (cfg ->> 'tiebreak_wait')::integer),
             tb_ms0 = (select jsonb_object_agg(p.seat::text, p.ms) from public.duel_players p where p.duel_id = p_id)
       where id = p_id and state = 'playing' and tiebreak = d.tiebreak and jsonb_array_length(picks) = v_n;
      if found then
        insert into public.duel_asked (user_id, ref, idx, asked_at)
        select p.user_id, case when d.mode = 'general' then (d.extra -> d.tiebreak) ->> 'ref' else d.ref end,
               case when d.mode = 'general' then ((d.extra -> d.tiebreak) ->> 'i')::integer else ((d.extra -> d.tiebreak) #>> '{}')::integer end,
               clock_timestamp()
          from public.duel_players p where p.duel_id = p_id
        on conflict (user_id, ref, idx) do update set asked_at = excluded.asked_at;
      end if;
      return;
    end if;
  end if;
  -- a sudden-death question has one minute; the questions before it have 30 seconds each and a minute to spare
  v_late := case when d.tb_at is not null then v_now > d.tb_at + interval '60 seconds'
                 else v_now > d.starts_at + make_interval(secs => v_n * 30 + 60) end;
  if v_left > 0 or (v_fin >= 1 and v_fin + v_gone >= v_players) or v_late then
    update public.duels set state = 'done', done_at = clock_timestamp() where id = p_id and state in ('countdown', 'playing');
    if d.rated then perform public.eduverse_ranked__settle(p_id); end if;
  end if;
end $$;

-- The whole duel as the caller should see it. A visitor (not one of the two players) only gets what the join screen needs.
-- New: rated, mode, tiebreak, each player's card, and the rating change when a ranked duel is finished.
-- Friends: them.friend says how the caller stands with the other player (friend, sent, received, none) in EVERY state,
-- so "Add friend" works during a duel and turns into "Accept" on the other screen. While the questions run that is the
-- only extra look-up (this is asked every 1.5 seconds). In the lobby, the countdown and on the results it also says
-- whether a request is possible (can_add), who is at the limit of friends if not (add_cap: 'me' or 'them'), and the
-- other player's online status (them.status). A finished duel also carries how long each answer took (q_ms).
create or replace function public.eduverse_duel__view(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; me public.duel_players%rowtype; th public.duel_players%rowtype; m public.duel_matches%rowtype;
        cfg jsonb := public.eduverse_ranked__cfg();
        v_now timestamptz := clock_timestamp(); v_n integer; v_exp boolean; v_rc text; v_win text; v_them jsonb; v_me jsonb;
        v_full boolean; v_out jsonb; v_elo jsonb; v_rel text; v_can boolean; v_pair integer; v_mc jsonb; v_tc jsonb;
        v_cap text; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null then return null; end if;
  v_n := jsonb_array_length(d.picks);
  v_exp := d.state = 'lobby' and d.created_at < v_now - interval '30 minutes';
  select * into me from public.duel_players where duel_id = p_id and user_id = auth.uid();
  if me.user_id is null then
    return jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code, 'role', 'visitor', 'state', d.state,
      'expired', v_exp, 'full', (select count(*) from public.duel_players where duel_id = p_id) >= 2,
      'ref', d.ref, 'n', v_n, 'deck', d.deck, 'host', public.eduverse_duel__name(d.creator), 'rated', d.rated, 'mode', d.mode);
  end if;
  select * into th from public.duel_players where duel_id = p_id and user_id <> auth.uid() order by seat limit 1;
  v_full := d.state <> 'playing';       -- while the questions run the cards stay small (this is asked every 1.5 seconds)
  v_mc := public.eduverse_ranked__card(me.user_id, v_full);
  v_me := jsonb_build_object('name', public.eduverse_duel__name(me.user_id), 'ready', me.ready, 'idx', me.idx, 'score', me.score, 'ms', me.ms,
      'marks', me.marks, 'done', me.finished_at is not null and me.idx >= v_n, 'left', me.left_at is not null, 'card', v_mc);
  if th.user_id is not null then
    v_tc := public.eduverse_ranked__card(th.user_id, v_full);
    v_them := jsonb_build_object('name', public.eduverse_duel__name(th.user_id), 'ready', th.ready, 'idx', th.idx, 'score', th.score, 'ms', th.ms,
      'marks', th.marks, 'done', th.finished_at is not null and th.idx >= v_n,
      'here', th.last_seen > v_now - interval '12 seconds', 'away', th.last_seen < v_now - interval '30 seconds',
      'left', th.left_at is not null, 'card', v_tc);
    v_rel := public.eduverse_ranked__rel(me.user_id, th.user_id);
    v_them := v_them || jsonb_build_object('friend', v_rel);
    if v_full then
      if v_rel in ('none', 'received') then
        v_cap := case when public.eduverse_ranked__friend_count(me.user_id) >= v_max then 'me'
                      when public.eduverse_ranked__friend_count(th.user_id) >= v_max then 'them' end;
      end if;
      v_can := v_rel in ('none', 'received') and v_tc is not null and v_cap is null
               and not exists (select 1 from public.account_bans b where b.user_id = th.user_id);
      v_them := v_them || jsonb_build_object('status', public.eduverse_ranked__status(th.user_id));
    end if;
  end if;
  if d.state = 'done' then
    v_me := v_me || jsonb_build_object('q_ms', me.q_ms);
    if th.user_id is not null then v_them := v_them || jsonb_build_object('q_ms', th.q_ms); end if;
    if d.rated then select * into m from public.duel_matches where duel_id = p_id; end if;
    if m.result is not null then
      v_win := case when m.result = 'draw' then 'tie' when (m.result = 'a') = (m.a = auth.uid()) then 'me' else 'them' end;
      v_elo := jsonb_build_array(
        jsonb_build_object('handle', (select handle from public.duel_accounts where user_id = m.a), 'is_me', m.a = auth.uid(),
          'before', m.a_before, 'after', m.a_after, 'delta', m.a_after - m.a_before, 'scope_before', m.a_scope_before, 'scope_after', m.a_scope_after),
        jsonb_build_object('handle', (select handle from public.duel_accounts where user_id = m.b), 'is_me', m.b = auth.uid(),
          'before', m.b_before, 'after', m.b_after, 'delta', m.b_after - m.b_before, 'scope_before', m.b_scope_before, 'scope_after', m.b_scope_after));
    else
      v_win := case
        when th.user_id is null then 'me'
        when (me.left_at is not null) <> (th.left_at is not null) then case when th.left_at is not null then 'me' else 'them' end
        when (me.finished_at is not null and me.idx >= v_n) <> (th.finished_at is not null and th.idx >= v_n)
          then case when me.finished_at is not null and me.idx >= v_n then 'me' else 'them' end
        when me.score <> th.score then case when me.score > th.score then 'me' else 'them' end
        when me.ms <> th.ms then case when me.ms < th.ms then 'me' else 'them' end
        else 'tie' end;
    end if;
    -- a rematch that can still be joined (friend duels only: a ranked duel is followed by a new search)
    select r.code into v_rc from public.duels r
     where r.code = d.rematch_code and r.state = 'lobby' and r.created_at > v_now - interval '30 minutes'
       and (r.creator = auth.uid() or r.opponent is null or r.opponent = auth.uid());
    if th.user_id is not null and d.rated then
      v_pair := greatest(0, (cfg ->> 'pair_day')::integer - public.eduverse_ranked__pair_count(me.user_id, th.user_id));
    end if;
  end if;
  v_out := jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code,
    'role', case when me.seat = 1 then 'creator' else 'opponent' end, 'state', d.state, 'expired', v_exp,
    'ref', d.ref, 'n', v_n, 'deck', d.deck, 'picks', case when d.state = 'lobby' then null else d.picks end,
    'starts_ms', case when d.starts_at is null then null else (extract(epoch from d.starts_at) * 1000)::bigint end,
    'me', v_me, 'them', v_them, 'winner', v_win, 'rematch_code', v_rc, 'rematch_mine', coalesce(d.rematch_by = auth.uid(), false));
  return v_out || jsonb_build_object('rated', d.rated, 'mode', d.mode, 'tiebreak', d.tiebreak, 'n_base', v_n - d.tiebreak,
    'decks', d.decks, 'tb_ms', case when d.tb_at is null then null else (extract(epoch from d.tb_at) * 1000)::bigint end,
    'q_secs', (cfg ->> 'q_secs')::integer, 'elo', v_elo, 'can_add', coalesce(v_can, false), 'add_cap', v_cap, 'pair_left', v_pair,
    'players', jsonb_build_array(jsonb_build_object('is_me', true, 'card', v_mc)) ||
               case when th.user_id is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('is_me', false, 'card', v_tc)) end);
end $$;

-- =================================================================================================================
-- Functions the site calls: duels.
-- =================================================================================================================

-- The whole duel in one call. Also notes that the caller is still on the page, and returns the server time (now_ms).
create or replace function public.eduverse_duel_state(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select id into v_id from public.duels where code = v_code;
  if v_id is null then perform public.eduverse_duel__miss(); return null; end if;
  -- every player gets a player code before any row is locked (always in the same order)
  perform public.eduverse_ranked__ensure(p.user_id) from public.duel_players p
    where p.duel_id = v_id and not exists (select 1 from public.duel_accounts a where a.user_id = p.user_id) order by p.user_id;
  perform public.eduverse_ranked__touch(auth.uid());
  update public.duel_players set last_seen = clock_timestamp()
   where duel_id = v_id and user_id = auth.uid() and last_seen < clock_timestamp() - interval '3 seconds';
  perform public.eduverse_duel__tick(v_id);
  return public.eduverse_duel__view(v_id);
end $$;

-- After each answer: how many questions are done, the mark for each (1, 0.5 or 0) and the time taken so far.
-- The score is the sum of the marks. There is no going back: earlier marks cannot be changed.
-- New for duels against a random opponent: the server keeps the marks it already has and only takes the new ones; an answer that arrives
-- faster than 1.2 seconds after its question opened (by the server's clock) is counted as missed; and the time of a
-- sudden-death question is counted from the moment that question opened, so waiting for the other player costs nothing.
-- It also notes how long each answer took (q_ms), from the moment its question opened to the moment the answer arrived,
-- by the server's clock. The review of a finished duel uses it to say who was faster. It never changes a result.
create or replace function public.eduverse_duel_progress(p_code text, p_idx integer, p_marks jsonb, p_ms integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype; me public.duel_players%rowtype;
        v_n integer; v_el integer; v_ms integer; v_score numeric; v_marks jsonb; v_open timestamptz; v_fast boolean; v_base integer;
        v_floor numeric; v_took integer; v_qms jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into d from public.duels where code = v_code;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  select * into me from public.duel_players where duel_id = d.id and user_id = auth.uid() for update;
  if me.user_id is null then raise exception 'You are not in this duel.'; end if;
  update public.duel_players set last_seen = clock_timestamp() where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  select * into d from public.duels where id = d.id;
  if d.state = 'done' or me.left_at is not null then return public.eduverse_duel__view(d.id); end if;
  if d.state <> 'playing' then raise exception 'This duel has not started yet.'; end if;
  v_n := jsonb_array_length(d.picks);
  if p_idx is null or p_idx < 0 or p_idx > v_n then raise exception 'The progress was not valid.'; end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) <> p_idx then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where jsonb_typeof(e) <> 'number') then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where (e #>> '{}')::numeric not in (0, 0.5, 1)) then raise exception 'The progress was not valid.'; end if;
  if p_ms is null or p_ms < 0 then raise exception 'The progress was not valid.'; end if;
  if p_idx <= me.idx then return public.eduverse_duel__view(d.id); end if;  -- an old or repeated message: nothing changes
  -- when did the question this player is answering open? (the start, their last answer, or the sudden-death moment)
  v_open := greatest(d.starts_at, coalesce(me.q_at, d.starts_at));
  if d.mode <> 'friend' and d.tb_at is not null and me.idx >= v_n - 1 then v_open := greatest(v_open, d.tb_at); end if;
  -- how long the new answer took. More than one answer arrives together only after a lost message: they share the time.
  v_took := least(600000, greatest(0, floor(extract(epoch from (clock_timestamp() - v_open)) * 1000)))::integer;
  select coalesce(jsonb_agg(case when g <= me.idx then coalesce(me.q_ms -> (g - 1), 'null'::jsonb)
                                 else to_jsonb(v_took / (p_idx - me.idx)) end order by g), '[]'::jsonb) into v_qms
    from generate_series(1, p_idx) g;
  if d.mode = 'friend' then
    if me.idx > 0 and (select jsonb_agg(t.e order by t.o) from jsonb_array_elements(p_marks) with ordinality as t(e, o) where t.o <= me.idx) is distinct from me.marks then
      raise exception 'The progress was not valid.'; end if;
    v_marks := p_marks;
  else
    v_floor := (public.eduverse_ranked__cfg() ->> 'q_floor_ms')::numeric / 1000.0;
    v_fast := clock_timestamp() < v_open + make_interval(secs => v_floor * (p_idx - me.idx));
    select me.marks || coalesce(jsonb_agg(case when v_fast then to_jsonb(0) else t.e end order by t.o), '[]'::jsonb) into v_marks
      from jsonb_array_elements(p_marks) with ordinality as t(e, o) where t.o > me.idx;
  end if;
  select coalesce(sum((e #>> '{}')::numeric), 0) into v_score from jsonb_array_elements(v_marks) e;
  -- the time must agree with the server's own clock (a little room for a slow connection)
  if d.mode <> 'friend' and d.tb_at is not null and me.idx >= v_n - 1 then
    v_base := coalesce((d.tb_ms0 ->> me.seat::text)::integer, me.ms);
    v_el := least(3600000, greatest(0, floor(extract(epoch from (clock_timestamp() - d.tb_at)) * 1000)))::integer;
    v_ms := v_base + least(greatest(p_ms - v_base, v_el - 15000, 0), v_el + 3000);
  else
    v_el := least(3600000, greatest(0, floor(extract(epoch from (clock_timestamp() - d.starts_at)) * 1000)))::integer;
    v_ms := greatest(me.ms, least(greatest(p_ms, v_el - 15000, 0), v_el + 3000));
  end if;
  update public.duel_players
     set idx = p_idx, marks = v_marks, score = v_score, ms = least(v_ms, 3600000), q_at = clock_timestamp(), q_ms = v_qms,
         finished_at = case when p_idx >= v_n then clock_timestamp() else null end
   where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  return public.eduverse_duel__view(d.id);
end $$;

-- Leave a duel against a random opponent that is still running. It ends at once. In a ranked duel that is a loss for
-- the player who left; in a not-ranked duel no rating changes.
-- In a friend duel, or when the caller has already answered every question, this changes nothing.
create or replace function public.eduverse_duel_forfeit(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
        me public.duel_players%rowtype;
begin
  select * into d from public.duels where code = v_code;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  select * into me from public.duel_players where duel_id = d.id and user_id = v_me for update;
  if me.user_id is null then raise exception 'You are not in this duel.'; end if;
  perform public.eduverse_duel__tick(d.id);
  select * into d from public.duels where id = d.id;
  if d.mode <> 'friend' and d.state in ('countdown', 'playing') and me.left_at is null and me.idx < jsonb_array_length(d.picks) then
    update public.duel_players set left_at = clock_timestamp(), last_seen = clock_timestamp() where duel_id = d.id and user_id = v_me;
    perform public.eduverse_duel__tick(d.id);
  end if;
  return public.eduverse_duel__view(d.id);
end $$;

-- =================================================================================================================
-- Functions the site calls: looking for a ranked opponent.
-- =================================================================================================================

-- Start looking. p_mode: 'subject' (one subject in p_refs) or 'general' (1 to 8 subjects).
-- p_refs: [{ref, deck, easy}] (see eduverse_ranked__refs). p_rated: true = Ranked (changes the rating), false = Not
-- ranked (just for fun); a student is only matched with someone who made the same choice.
-- p_consent: the student has just agreed that other students will see their first name and rating; it is saved once
-- (it is needed for not-ranked duels too, because the other student still sees the name). Returns {state, code, waited}:
--   consent   the student has not agreed yet (nothing else happens)
--   waiting   in the queue; keep asking with eduverse_duel_queue_poll about every 2 seconds
--   matched   a duel is ready (or one is still running): open it with its code
drop function if exists public.eduverse_duel_queue_join(text, jsonb, integer, boolean);
create or replace function public.eduverse_duel_queue_join(p_mode text, p_refs jsonb, p_n integer default 7, p_rated boolean default true, p_consent boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg();
        v_mode text := lower(btrim(coalesce(p_mode, ''))); v_n integer := coalesce(p_n, (cfg ->> 'n')::integer);
        v_refs jsonb; v_code text; v_elo integer; r record; v_rated boolean := coalesce(p_rated, true);
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  if v_mode not in ('subject', 'general') then raise exception 'Choose a kind of ranked duel.'; end if;
  if v_n not in (5, 7, 10) then raise exception 'A duel has 5, 7 or 10 questions.'; end if;
  if coalesce(p_consent, false) then
    update public.duel_accounts set ranked_ok_at = now() where user_id = v_me and ranked_ok_at is null;
  end if;
  if not exists (select 1 from public.duel_accounts where user_id = v_me and ranked_ok_at is not null) then
    return jsonb_build_object('state', 'consent', 'waited', 0);
  end if;
  -- a random-opponent duel of mine that is still running? Go back to it instead of starting another.
  for r in select d.id from public.duels d join public.duel_players p on p.duel_id = d.id
            where p.user_id = v_me and d.mode <> 'friend' and d.state in ('countdown', 'playing') loop
    perform public.eduverse_duel__tick(r.id);
  end loop;
  select d.code into v_code from public.duels d join public.duel_players p on p.duel_id = d.id
   where p.user_id = v_me and d.mode <> 'friend' and d.state in ('countdown', 'playing') and p.left_at is null
   order by d.created_at desc limit 1;
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', 0);
  end if;
  v_refs := public.eduverse_ranked__refs(v_mode, p_refs, v_n);
  if v_rated and public.eduverse_ranked__day_count(v_me, true) >= (cfg ->> 'rated_day')::integer then
    raise exception 'You have played % ranked duels today. That is the limit for one day. Come back tomorrow.', (cfg ->> 'rated_day');
  end if;
  if not v_rated and public.eduverse_ranked__day_count(v_me, false) >= (cfg ->> 'casual_day')::integer then
    raise exception 'You have played % not-ranked duels today. That is the limit for one day. Come back tomorrow.', (cfg ->> 'casual_day');
  end if;
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  perform public.eduverse_ranked__limit(v_me, 'queue', (cfg ->> 'joins_10min')::integer, interval '10 minutes',
    'You have started a lot of searches. Please wait a few minutes and try again.');
  select coalesce((select elo from public.duel_ratings where user_id = v_me and scope = 'general'), (cfg ->> 'start')::integer) into v_elo;
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  insert into public.duel_queue as q (user_id, mode, refs, n, elo, joined_at, polled_at, matched_code, rated)
  values (v_me, v_mode, v_refs, v_n, v_elo, clock_timestamp(), clock_timestamp(), null, v_rated)
  on conflict (user_id) do update set mode = excluded.mode, refs = excluded.refs, n = excluded.n, elo = excluded.elo, rated = excluded.rated,
    joined_at = excluded.joined_at, polled_at = excluded.polled_at, matched_code = null;
  v_code := public.eduverse_ranked__match(v_me);
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', 0);
  end if;
  return jsonb_build_object('state', 'waiting', 'waited', 0);
end $$;

-- Still looking? Call this about every 2 seconds. It is also the heartbeat: 15 quiet seconds and the student is
-- taken out of the queue. The choice of Ranked or Not ranked made when joining is kept.
-- Returns the same shape; state 'none' means "you are not in the queue (any more)".
create or replace function public.eduverse_duel_queue_poll()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); q public.duel_queue%rowtype; v_code text; v_waited integer;
begin
  perform public.eduverse_ranked__touch(v_me);       -- a student who is searching is online
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  select * into q from public.duel_queue where user_id = v_me;
  if q.user_id is null then return jsonb_build_object('state', 'none', 'waited', 0); end if;
  v_waited := greatest(0, floor(extract(epoch from (clock_timestamp() - q.joined_at))))::integer;
  if q.matched_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', q.matched_code, 'waited', v_waited);
  end if;
  update public.duel_queue set polled_at = clock_timestamp() where user_id = v_me;
  v_code := public.eduverse_ranked__match(v_me);
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', v_waited);
  end if;
  return jsonb_build_object('state', 'waiting', 'waited', v_waited);
end $$;

-- Stop looking.
create or replace function public.eduverse_duel_queue_leave()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  delete from public.duel_queue where user_id = v_me and matched_code is null;
end $$;

-- The duel leaderboard. p_scope: 'general' or a subject such as 'olevel/phys5054'. At most 100 rows.
-- Only students with at least one ranked duel in that scope are on it. First names only.
-- Each row also carries the player's online status (one of four words, never a time).
create or replace function public.eduverse_duel_top(p_scope text default 'general', p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_scope text := lower(btrim(coalesce(p_scope, 'general')));
        v_lim integer := least(greatest(coalesce(p_limit, 100), 1), 100); v_top jsonb; v_total integer; v_mine jsonb;
begin
  if v_scope !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' then raise exception 'That leaderboard was not found.'; end if;
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select count(*) into v_total from public.duel_ratings r
   where r.scope = v_scope and r.games >= 1 and not exists (select 1 from public.account_bans b where b.user_id = r.user_id);
  select coalesce(jsonb_agg(jsonb_build_object('pos', t.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(t.user_id),
           'elo', t.elo, 'games', t.games, 'wins', t.wins, 'losses', t.losses, 'draws', t.draws, 'is_me', t.user_id = v_me,
           'status', public.eduverse_ranked__status(t.user_id)) order by t.pos), '[]'::jsonb)
    into v_top
    from (select r.user_id, r.elo, r.games, r.wins, r.losses, r.draws,
                 row_number() over (order by r.elo desc, r.games desc, r.user_id) as pos
            from public.duel_ratings r
           where r.scope = v_scope and r.games >= 1 and not exists (select 1 from public.account_bans b where b.user_id = r.user_id)
           order by r.elo desc, r.games desc, r.user_id limit v_lim) t
    join public.duel_accounts a on a.user_id = t.user_id;
  select jsonb_build_object('pos', public.eduverse_ranked__pos(v_me, v_scope), 'elo', r.elo, 'games', r.games,
           'wins', r.wins, 'losses', r.losses, 'draws', r.draws) into v_mine
    from public.duel_ratings r where r.user_id = v_me and r.scope = v_scope and r.games >= 1;
  return jsonb_build_object('scope', v_scope, 'total', v_total, 'top', v_top, 'me', v_mine);
end $$;

-- =================================================================================================================
-- Functions the site calls: profile cards and friends.
-- =================================================================================================================

-- A player's card. With no code: the caller's own card (which also says whether they agreed to ranked play).
-- rank is the player's place on the general ladder and rank_total how many players are on it ("#12 of 340").
-- status is the player's online status (duel, online, away, offline). last_seen_min (minutes since they were last here)
-- is there ONLY when the caller is that player's friend. The caller's own card has show_status (their own switch) and
-- its status is what other students see.
create or replace function public.eduverse_profile_card(p_handle text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_who uuid; r public.duel_ratings%rowtype; v jsonb; v_top jsonb; v_joined timestamptz;
        v_rel text;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  if p_handle is null or btrim(p_handle) = '' then v_who := v_me; else v_who := public.eduverse_ranked__who(p_handle); end if;
  select * into r from public.duel_ratings where user_id = v_who and scope = 'general';
  select coalesce(jsonb_agg(jsonb_build_object('ref', t.scope, 'elo', t.elo, 'games', t.games) order by t.games desc, t.elo desc), '[]'::jsonb) into v_top
    from (select s.scope, s.elo, s.games from public.duel_ratings s
           where s.user_id = v_who and s.scope <> 'general' and s.games >= 1 order by s.games desc, s.elo desc limit 3) t;
  select u.created_at into v_joined from auth.users u where u.id = v_who;
  v_rel := public.eduverse_ranked__rel(v_me, v_who);
  v := public.eduverse_ranked__card(v_who, true) || jsonb_build_object(
    'wins', coalesce(r.wins, 0), 'losses', coalesce(r.losses, 0), 'draws', coalesce(r.draws, 0),
    'peak', coalesce(r.peak, (public.eduverse_ranked__cfg() ->> 'start')::integer), 'streak', coalesce(r.streak, 0),
    'joined', to_char(coalesce(v_joined, now()) at time zone 'UTC', 'YYYY-MM'), 'top_subjects', v_top,
    'rank_total', (select count(*) from public.duel_ratings t where t.scope = 'general' and t.games >= 1
                      and not exists (select 1 from public.account_bans b where b.user_id = t.user_id))::integer,
    'is_me', v_who = v_me, 'friend', v_rel, 'status', public.eduverse_ranked__status(v_who));
  if v_who = v_me then
    v := v || jsonb_build_object('ranked_ok', exists (select 1 from public.duel_accounts a where a.user_id = v_me and a.ranked_ok_at is not null),
           'show_status', coalesce((select a.show_status from public.duel_accounts a where a.user_id = v_me), true));
  elsif v_rel = 'friend' then
    v := v || jsonb_build_object('last_seen_min', public.eduverse_ranked__seen_min(v_who));
  end if;
  return v;
end $$;

-- My friends, the requests waiting for me, and the requests I have sent. Every player in the three lists has an online
-- status. Only friends have last_seen_min (and not when that friend has switched their status off).
create or replace function public.eduverse_friends()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_fr jsonb; v_in jsonb; v_out jsonb;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select coalesce(jsonb_agg(t.card || jsonb_build_object('since', t.since, 'last_seen_min', public.eduverse_ranked__seen_min(t.id),
             'status', public.eduverse_ranked__status(t.id))
           order by t.card ->> 'name', t.card ->> 'handle'), '[]'::jsonb) into v_fr
    from (select public.eduverse_ranked__card(o.id, false) as card, f.accepted_at as since, o.id
            from public.duel_friends f cross join lateral (select case when f.a = v_me then f.b else f.a end as id) o
           where f.state = 'friends' and (f.a = v_me or f.b = v_me)
             and not exists (select 1 from public.account_bans b where b.user_id = o.id)) t
   where t.card is not null;
  select coalesce(jsonb_agg(t.card || jsonb_build_object('at', t.at, 'status', public.eduverse_ranked__status(t.id)) order by t.at desc), '[]'::jsonb) into v_in
    from (select public.eduverse_ranked__card(f.asked_by, false) as card, f.created_at as at, f.asked_by as id
            from public.duel_friends f
           where f.state = 'pending' and (f.a = v_me or f.b = v_me) and f.asked_by <> v_me
             and not exists (select 1 from public.account_bans b where b.user_id = f.asked_by)) t
   where t.card is not null;
  select coalesce(jsonb_agg(t.card || jsonb_build_object('at', t.at, 'status', public.eduverse_ranked__status(t.id)) order by t.at desc), '[]'::jsonb) into v_out
    from (select public.eduverse_ranked__card(case when f.a = v_me then f.b else f.a end, false) as card, f.created_at as at,
                 case when f.a = v_me then f.b else f.a end as id
            from public.duel_friends f
           where f.state = 'pending' and f.asked_by = v_me) t
   where t.card is not null;
  return jsonb_build_object('me', public.eduverse_ranked__card(v_me, false),
    'max', (public.eduverse_ranked__cfg() ->> 'friends_max')::integer, 'friends', v_fr, 'incoming', v_in, 'outgoing', v_out);
end $$;

-- Ask a player to be friends. If they had already asked the caller, the two are friends at once.
create or replace function public.eduverse_friend_request(p_handle text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_to uuid; v_a uuid; v_b uuid;
        f public.duel_friends%rowtype; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  v_to := public.eduverse_ranked__who(p_handle);
  if v_to = v_me then raise exception 'That is your own friend code.'; end if;
  v_a := least(v_me, v_to); v_b := greatest(v_me, v_to);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  select * into f from public.duel_friends where a = v_a and b = v_b;
  if f.state = 'friends' then raise exception 'You are already friends.'; end if;
  if f.state = 'pending' and f.asked_by = v_me then return jsonb_build_object('state', 'sent'); end if;
  if public.eduverse_ranked__friend_count(v_me) >= v_max then
    raise exception 'You already have % friends. Remove one to add another.', v_max; end if;
  if public.eduverse_ranked__friend_count(v_to) >= v_max then
    raise exception '% already has % friends, so they cannot add another yet.', public.eduverse_ranked__name(v_to), v_max; end if;
  if f.state = 'pending' then
    update public.duel_friends set state = 'friends', accepted_at = now() where a = v_a and b = v_b;
    return jsonb_build_object('state', 'friend');
  end if;
  if exists (select 1 from public.duel_friend_blocks k where k.user_id = v_to and k.other = v_me and k.until > now()) then
    raise exception 'This player is not taking friend requests from you right now.'; end if;
  if (select count(*) from public.duel_friends w where w.state = 'pending' and (w.a = v_to or w.b = v_to) and w.asked_by <> v_to) >= (cfg ->> 'pending_max')::integer then
    raise exception '% has a lot of friend requests waiting. Please try again later.', public.eduverse_ranked__name(v_to); end if;
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  delete from public.duel_friend_blocks where until < now();
  perform public.eduverse_ranked__limit(v_me, 'friend', (cfg ->> 'requests_day')::integer, interval '1 day',
    'You have sent ' || (cfg ->> 'requests_day') || ' friend requests today. Try again tomorrow.');
  insert into public.duel_friends (a, b, asked_by) values (v_a, v_b, v_me);
  return jsonb_build_object('state', 'sent');
end $$;

-- Answer a friend request: accept or decline. After "decline" the same player cannot ask again for a week.
create or replace function public.eduverse_friend_respond(p_handle text, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_from uuid; v_a uuid; v_b uuid;
        f public.duel_friends%rowtype; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  perform public.eduverse_ranked__ensure(v_me);
  v_from := public.eduverse_ranked__who(p_handle);
  if v_from = v_me then raise exception 'There is no friend request from that player.'; end if;
  v_a := least(v_me, v_from); v_b := greatest(v_me, v_from);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  select * into f from public.duel_friends where a = v_a and b = v_b;
  if f.state = 'friends' and coalesce(p_accept, false) then return jsonb_build_object('state', 'friend'); end if;
  if f.state is distinct from 'pending' or f.asked_by <> v_from then raise exception 'There is no friend request from that player.'; end if;
  if coalesce(p_accept, false) then
    if public.eduverse_ranked__friend_count(v_me) >= v_max then
      raise exception 'You already have % friends. Remove one to add another.', v_max; end if;
    if public.eduverse_ranked__friend_count(v_from) >= v_max then
      raise exception '% already has % friends, so they cannot add another yet.', public.eduverse_ranked__name(v_from), v_max; end if;
    update public.duel_friends set state = 'friends', accepted_at = now() where a = v_a and b = v_b;
    return jsonb_build_object('state', 'friend');
  end if;
  delete from public.duel_friends where a = v_a and b = v_b;
  insert into public.duel_friend_blocks (user_id, other, until)
  values (v_me, v_from, now() + make_interval(days => (cfg ->> 'decline_days')::integer))
  on conflict (user_id, other) do update set until = excluded.until;
  return jsonb_build_object('state', 'none');
end $$;

-- Remove a friend. Also takes back a request that is still waiting, in either direction.
create or replace function public.eduverse_friend_remove(p_handle text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_to uuid; v_a uuid; v_b uuid;
begin
  v_to := public.eduverse_ranked__who(p_handle);
  if v_to = v_me then return; end if;
  v_a := least(v_me, v_to); v_b := greatest(v_me, v_to);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  delete from public.duel_friends where a = v_a and b = v_b;
  delete from public.duel_friend_challenges where (from_user = v_me and to_user = v_to) or (from_user = v_to and to_user = v_me);
end $$;

-- Invite a friend to a duel the caller has just made (it must still be waiting for its second player).
-- The invitation shows in the friend's inbox for 10 minutes.
create or replace function public.eduverse_friend_challenge(p_handle text, p_code text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_to uuid;
        v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
begin
  perform public.eduverse_ranked__ensure(v_me);
  v_to := public.eduverse_ranked__who(p_handle);
  if public.eduverse_ranked__rel(v_me, v_to) <> 'friend' then raise exception 'You can only challenge a friend. Add this player as a friend first.'; end if;
  select * into d from public.duels where code = v_code;
  if d.id is null or d.creator <> v_me or d.mode <> 'friend' or d.state <> 'lobby' or d.opponent is not null
     or d.created_at < now() - interval '30 minutes' then
    raise exception 'That duel is not open any more. Make a new one and try again.'; end if;
  delete from public.duel_friend_challenges where expires_at < now() - interval '1 hour';
  perform public.eduverse_ranked__limit(v_me, 'challenge', (cfg ->> 'challenges_hour')::integer, interval '1 hour',
    'You have sent a lot of challenges. Please wait a little and try again.');
  insert into public.duel_friend_challenges (from_user, to_user, code, title, created_at, expires_at)
  values (v_me, v_to, d.code, d.title, now(), now() + make_interval(mins => (cfg ->> 'challenge_min')::integer))
  on conflict (from_user, to_user) do update set code = excluded.code, title = excluded.title, created_at = excluded.created_at, expires_at = excluded.expires_at;
end $$;

-- "Show when I am online": the student's own switch. Off = they look "Offline" to everyone (friends too) and nobody
-- sees when they were last here. Returns the new setting and the status other students now see.
create or replace function public.eduverse_presence_set(p_show boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_show boolean := coalesce(p_show, true);
begin
  perform public.eduverse_ranked__ensure(v_me);
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  perform public.eduverse_ranked__limit(v_me, 'presence', 30, interval '10 minutes',
    'You have changed this a lot. Please wait a few minutes and try again.');
  update public.duel_accounts set show_status = v_show, last_seen = clock_timestamp() where user_id = v_me;
  return jsonb_build_object('show_status', v_show, 'status', public.eduverse_ranked__status(v_me));
end $$;

-- The light check the site makes about once a minute: how many friend requests are waiting, and the challenges
-- from friends that can still be joined. It is also what keeps a student "Online" while the site is open.
create or replace function public.eduverse_friend_inbox()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_req integer; v_ch jsonb;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select count(*) into v_req from public.duel_friends f
   where f.state = 'pending' and (f.a = v_me or f.b = v_me) and f.asked_by <> v_me
     and not exists (select 1 from public.account_bans b where b.user_id = f.asked_by);
  select coalesce(jsonb_agg(jsonb_build_object('handle', a.handle, 'name', public.eduverse_ranked__name(c.from_user),
           'code', c.code, 'title', c.title, 'at', c.created_at) order by c.created_at desc), '[]'::jsonb) into v_ch
    from public.duel_friend_challenges c
    join public.duel_accounts a on a.user_id = c.from_user
    join public.duels d on d.code = c.code
   where c.to_user = v_me and c.expires_at > now()
     and d.state = 'lobby' and d.opponent is null and d.creator = c.from_user and d.created_at > now() - interval '30 minutes'
     and public.eduverse_ranked__rel(v_me, c.from_user) = 'friend'
     and not exists (select 1 from public.account_bans b where b.user_id = c.from_user);
  return jsonb_build_object('requests', v_req, 'challenges', v_ch);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_ranked__cfg(), public.eduverse_ranked__gate(), public.eduverse_ranked__name(uuid),
  public.eduverse_ranked__newhandle(), public.eduverse_ranked__ensure(uuid), public.eduverse_ranked__touch(uuid), public.eduverse_ranked__xp(uuid),
  public.eduverse_ranked__status(uuid), public.eduverse_ranked__seen_min(uuid),
  public.eduverse_ranked__pos(uuid, text), public.eduverse_ranked__card(uuid, boolean), public.eduverse_ranked__who(text),
  public.eduverse_ranked__rel(uuid, uuid), public.eduverse_ranked__friend_count(uuid),
  public.eduverse_ranked__limit(uuid, text, integer, interval, text), public.eduverse_ranked__elo(integer, integer, numeric, integer),
  public.eduverse_ranked__pair_count(uuid, uuid), public.eduverse_ranked__day_count(uuid, boolean), public.eduverse_ranked__refs(text, jsonb, integer),
  public.eduverse_ranked__start(uuid, uuid), public.eduverse_ranked__match(uuid), public.eduverse_ranked__settle(uuid),
  public.eduverse_duel__tick(uuid), public.eduverse_duel__view(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_duel_state(text), public.eduverse_duel_progress(text, integer, jsonb, integer),
  public.eduverse_duel_forfeit(text), public.eduverse_duel_queue_join(text, jsonb, integer, boolean, boolean), public.eduverse_duel_queue_poll(),
  public.eduverse_duel_queue_leave(), public.eduverse_duel_top(text, integer), public.eduverse_profile_card(text), public.eduverse_friends(),
  public.eduverse_friend_request(text), public.eduverse_friend_respond(text, boolean), public.eduverse_friend_remove(text),
  public.eduverse_friend_challenge(text, text), public.eduverse_friend_inbox(), public.eduverse_presence_set(boolean) from public, anon;
grant execute on function public.eduverse_duel_state(text), public.eduverse_duel_progress(text, integer, jsonb, integer),
  public.eduverse_duel_forfeit(text), public.eduverse_duel_queue_join(text, jsonb, integer, boolean, boolean), public.eduverse_duel_queue_poll(),
  public.eduverse_duel_queue_leave(), public.eduverse_duel_top(text, integer), public.eduverse_profile_card(text), public.eduverse_friends(),
  public.eduverse_friend_request(text), public.eduverse_friend_respond(text, boolean), public.eduverse_friend_remove(text),
  public.eduverse_friend_challenge(text, text), public.eduverse_friend_inbox(), public.eduverse_presence_set(boolean) to authenticated;
