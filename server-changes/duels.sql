-- EduVerse 1v1 quiz duels. Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- It needs nothing from the squad files: only public.profiles and public.account_bans, which the site already has.
-- Two students race through the same 5, 7 or 10 flashcard questions at the same time. A friend joins with a link.
-- The site has no live channel, so each player asks eduverse_duel_state about every 1.5 seconds; one call returns the whole duel.
-- Scores are worked out in the student's browser, so this is a friendly game between friends. It never gives XP.
-- Nothing a student types is stored here: only marks (1, 0.5 or 0), a running score and the time taken.

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  creator uuid not null references auth.users(id) on delete cascade,
  opponent uuid references auth.users(id) on delete set null,
  ref text not null check (ref ~ '^[a-z0-9][a-z0-9/_-]{0,59}$'),
  title text not null check (char_length(title) between 1 and 80),
  picks jsonb not null,
  deck integer not null check (deck between 1 and 5000),
  state text not null default 'lobby' check (state in ('lobby', 'countdown', 'playing', 'done')),
  starts_at timestamptz,
  done_at timestamptz,
  rematch_code text,
  rematch_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists duels_creator_idx on public.duels (creator, created_at desc);
create index if not exists duels_created_idx on public.duels (created_at);

create table if not exists public.duel_players (
  duel_id uuid not null references public.duels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat smallint not null check (seat in (1, 2)),
  ready boolean not null default false,
  idx integer not null default 0 check (idx between 0 and 10),
  score numeric(4,1) not null default 0 check (score between 0 and 10),
  ms integer not null default 0 check (ms between 0 and 3600000),
  marks jsonb not null default '[]'::jsonb,
  last_seen timestamptz not null default now(),
  finished_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (duel_id, user_id),
  unique (duel_id, seat)
);
create index if not exists duel_players_user_idx on public.duel_players (user_id, joined_at desc);

create table if not exists public.duel_join_fails (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists duel_join_fails_user_idx on public.duel_join_fails (user_id, at desc);

alter table public.duels enable row level security;
alter table public.duel_players enable row level security;
alter table public.duel_join_fails enable row level security;
revoke all on public.duels, public.duel_players, public.duel_join_fails from anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- ---------------------------------------------------------------------------------------------------------------

-- First name only, the same rule as squads.
create or replace function public.eduverse_duel__name(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nullif(left(split_part(btrim(p.full_name), ' ', 1), 20), '') from public.profiles p where p.id = p_user), 'Student')
$$;

-- A wrong code was tried. Stops someone guessing codes all day.
create or replace function public.eduverse_duel__miss()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.duel_join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many wrong duel codes. Try again in an hour.'; end if;
  insert into public.duel_join_fails (user_id) values (auth.uid());
end $$;

-- Makes a new duel for the caller and returns its code. Checks every argument, the hourly limit, and clears old duels.
create or replace function public.eduverse_duel__new(p_ref text, p_picks jsonb, p_deck integer, p_title text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_ref text := btrim(coalesce(p_ref, ''));
        v_title text := left(btrim(regexp_replace(regexp_replace(coalesce(p_title, ''), '[^A-Za-z0-9 &(),.''/+:-]', ' ', 'g'), '\s+', ' ', 'g')), 80);
        v_n integer; v_code text; v_id uuid; i integer := 0; v_why text;
begin
  if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' or char_length(v_title) < 1 then raise exception 'Choose a subject.'; end if;
  -- the title comes from the browser and other students read it: one that breaks the chat or word rule is replaced
  if to_regprocedure('public.eduverse_chat__why(text)') is not null then
    execute 'select public.eduverse_chat__why($1)' into v_why using v_title;
  elsif to_regprocedure('public.eduverse_text_why(text)') is not null then
    execute 'select public.eduverse_text_why($1)' into v_why using v_title;
  end if;
  if v_why is not null then v_title := 'Quiz duel'; end if;
  if p_picks is null or jsonb_typeof(p_picks) <> 'array' then raise exception 'The questions were not valid.'; end if;
  v_n := jsonb_array_length(p_picks);
  if v_n not in (5, 7, 10) then raise exception 'A duel has 5, 7 or 10 questions.'; end if;
  if p_deck is null or p_deck < 12 or p_deck > 5000 then raise exception 'The questions were not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_picks) e where jsonb_typeof(e) <> 'number') then raise exception 'The questions were not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_picks) e
              where (e #>> '{}')::numeric < 0 or (e #>> '{}')::numeric >= p_deck or (e #>> '{}')::numeric <> floor((e #>> '{}')::numeric)) then
    raise exception 'The questions were not valid.'; end if;
  if (select count(distinct (e #>> '{}')::numeric) from jsonb_array_elements(p_picks) e) <> v_n then raise exception 'The questions were not valid.'; end if;

  perform pg_advisory_xact_lock(hashtext('duel:' || auth.uid()::text));
  -- tidy up: unused links after 2 hours, finished duels after 24 hours, anything else after 2 days
  delete from public.duels
   where (state = 'lobby' and created_at < now() - interval '2 hours')
      or (state = 'done' and coalesce(done_at, created_at) < now() - interval '24 hours')
      or created_at < now() - interval '48 hours';
  delete from public.duel_join_fails where at < now() - interval '1 day';
  if (select count(*) from public.duels where creator = auth.uid() and created_at > now() - interval '1 hour') >= 300 then      -- friends play as much as they like: this only stops a script
    raise exception 'That is a lot of duels at once. Please wait a few minutes.'; end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.duels where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.duels (code, creator, ref, title, picks, deck) values (v_code, auth.uid(), v_ref, v_title, p_picks, p_deck) returning id into v_id;
  insert into public.duel_players (duel_id, user_id, seat) values (v_id, auth.uid(), 1);
  return v_code;
end $$;

-- Moves a duel on when it is time: lobby -> countdown (both ready and both on the page), countdown -> playing (the start
-- time has come), playing -> done (both finished, or one finished and the other left, or it ran far too long).
create or replace function public.eduverse_duel__tick(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; v_now timestamptz := clock_timestamp(); v_n integer;
        v_players integer; v_ready integer; v_here integer; v_fin integer; v_gone integer;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null or d.state = 'done' then return; end if;
  v_n := jsonb_array_length(d.picks);
  if d.state = 'lobby' then
    select count(*), count(*) filter (where ready), count(*) filter (where last_seen > v_now - interval '20 seconds')
      into v_players, v_ready, v_here from public.duel_players where duel_id = p_id;
    if v_players = 2 and v_ready = 2 and v_here = 2 and d.created_at > v_now - interval '30 minutes' then
      update public.duels set state = 'countdown', starts_at = clock_timestamp() + interval '5 seconds' where id = p_id and state = 'lobby';
    end if;
    return;
  end if;
  if d.state = 'countdown' then
    if d.starts_at > v_now then return; end if;
    update public.duels set state = 'playing' where id = p_id and state = 'countdown';
  end if;
  select count(*) filter (where finished_at is not null),
         count(*) filter (where finished_at is null and last_seen < v_now - interval '30 seconds')
    into v_fin, v_gone from public.duel_players where duel_id = p_id;
  select count(*) into v_players from public.duel_players where duel_id = p_id;
  if (v_fin >= 1 and v_fin + v_gone >= v_players) or v_now > d.starts_at + make_interval(secs => v_n * 30 + 60) then
    update public.duels set state = 'done', done_at = clock_timestamp() where id = p_id and state in ('countdown', 'playing');
  end if;
end $$;

-- The whole duel as the caller should see it. A visitor (not one of the two players) only gets what the join screen needs.
create or replace function public.eduverse_duel__view(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; me public.duel_players%rowtype; th public.duel_players%rowtype;
        v_now timestamptz := clock_timestamp(); v_n integer; v_exp boolean; v_rc text; v_win text; v_them jsonb;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null then return null; end if;
  v_n := jsonb_array_length(d.picks);
  v_exp := d.state = 'lobby' and d.created_at < v_now - interval '30 minutes';
  select * into me from public.duel_players where duel_id = p_id and user_id = auth.uid();
  if me.user_id is null then
    return jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code, 'role', 'visitor', 'state', d.state,
      'expired', v_exp, 'full', (select count(*) from public.duel_players where duel_id = p_id) >= 2,
      'ref', d.ref, 'n', v_n, 'deck', d.deck, 'host', public.eduverse_duel__name(d.creator));
  end if;
  select * into th from public.duel_players where duel_id = p_id and user_id <> auth.uid() order by seat limit 1;
  if th.user_id is not null then
    v_them := jsonb_build_object('name', public.eduverse_duel__name(th.user_id), 'ready', th.ready, 'idx', th.idx, 'score', th.score, 'ms', th.ms,
      'marks', th.marks, 'done', th.finished_at is not null,
      'here', th.last_seen > v_now - interval '12 seconds', 'away', th.last_seen < v_now - interval '30 seconds');
  end if;
  if d.state = 'done' then
    v_win := case
      when th.user_id is null then 'me'
      when (me.finished_at is not null) <> (th.finished_at is not null) then case when me.finished_at is not null then 'me' else 'them' end
      when me.score <> th.score then case when me.score > th.score then 'me' else 'them' end
      when me.ms <> th.ms then case when me.ms < th.ms then 'me' else 'them' end
      else 'tie' end;
    -- a rematch that can still be joined
    select r.code into v_rc from public.duels r
     where r.code = d.rematch_code and r.state = 'lobby' and r.created_at > v_now - interval '30 minutes'
       and (r.creator = auth.uid() or r.opponent is null or r.opponent = auth.uid());
  end if;
  return jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code,
    'role', case when me.seat = 1 then 'creator' else 'opponent' end, 'state', d.state, 'expired', v_exp,
    'ref', d.ref, 'n', v_n, 'deck', d.deck, 'picks', case when d.state = 'lobby' then null else d.picks end,
    'starts_ms', case when d.starts_at is null then null else (extract(epoch from d.starts_at) * 1000)::bigint end,
    'me', jsonb_build_object('name', public.eduverse_duel__name(me.user_id), 'ready', me.ready, 'idx', me.idx, 'score', me.score, 'ms', me.ms,
      'marks', me.marks, 'done', me.finished_at is not null),
    'them', v_them, 'winner', v_win, 'rematch_code', v_rc, 'rematch_mine', coalesce(d.rematch_by = auth.uid(), false));
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- The six functions the site calls.
-- ---------------------------------------------------------------------------------------------------------------

-- Start a duel: a subject and 5, 7 or 10 different question numbers chosen by the app. Returns the 6-character code.
create or replace function public.eduverse_duel_create(p_ref text, p_picks jsonb, p_deck integer, p_title text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return public.eduverse_duel__new(p_ref, p_picks, p_deck, p_title);
end $$;

-- Join a friend's duel with its code. A duel has exactly two players. Returns the duel, or null when no duel has that code.
create or replace function public.eduverse_duel_join(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into d from public.duels where code = v_code for update;
  if d.id is null then perform public.eduverse_duel__miss(); return null; end if;
  if exists (select 1 from public.duel_players where duel_id = d.id and user_id = auth.uid()) then
    -- already in it (the person who made it, or the friend opening the link again): nothing to add
    update public.duel_players set last_seen = clock_timestamp() where duel_id = d.id and user_id = auth.uid();
    perform public.eduverse_duel__tick(d.id);
    return public.eduverse_duel__view(d.id);
  end if;
  if d.opponent is not null or (select count(*) from public.duel_players where duel_id = d.id) >= 2 then raise exception 'This duel is full.'; end if;
  if d.state <> 'lobby' then raise exception 'This duel has already started.'; end if;
  if d.created_at < now() - interval '30 minutes' then raise exception 'This duel link has expired. Ask your friend for a new one.'; end if;
  if (select count(*) from public.duel_players where user_id = auth.uid() and joined_at > now() - interval '1 hour') >= 300 then
    raise exception 'That is a lot of duels at once. Please wait a few minutes.'; end if;
  insert into public.duel_players (duel_id, user_id, seat) values (d.id, auth.uid(), 2);
  update public.duels set opponent = auth.uid() where id = d.id;
  return public.eduverse_duel__view(d.id);
end $$;

-- The whole duel in one call. Also notes that the caller is still on the page, and returns the server time (now_ms).
create or replace function public.eduverse_duel_state(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select id into v_id from public.duels where code = v_code;
  if v_id is null then perform public.eduverse_duel__miss(); return null; end if;
  update public.duel_players set last_seen = clock_timestamp()
   where duel_id = v_id and user_id = auth.uid() and last_seen < clock_timestamp() - interval '3 seconds';
  perform public.eduverse_duel__tick(v_id);
  return public.eduverse_duel__view(v_id);
end $$;

-- Press Ready. When both players are ready (and both are on the page) the server sets the start time 5 seconds ahead.
create or replace function public.eduverse_duel_ready(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into d from public.duels where code = v_code;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  if not exists (select 1 from public.duel_players where duel_id = d.id and user_id = auth.uid()) then raise exception 'Join this duel first.'; end if;
  if d.state = 'lobby' and d.created_at < now() - interval '30 minutes' then raise exception 'This duel link has expired. Start a new one.'; end if;
  update public.duel_players set ready = true, last_seen = clock_timestamp() where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  return public.eduverse_duel__view(d.id);
end $$;

-- After each answer: how many questions are done, the mark for each (1, 0.5 or 0) and the time taken so far.
-- The score is the sum of the marks. There is no going back: earlier marks cannot be changed.
create or replace function public.eduverse_duel_progress(p_code text, p_idx integer, p_marks jsonb, p_ms integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype; me public.duel_players%rowtype;
        v_n integer; v_el integer; v_ms integer; v_score numeric;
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
  if d.state = 'done' then return public.eduverse_duel__view(d.id); end if;
  if d.state <> 'playing' then raise exception 'This duel has not started yet.'; end if;
  v_n := jsonb_array_length(d.picks);
  if p_idx is null or p_idx < 0 or p_idx > v_n then raise exception 'The progress was not valid.'; end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) <> p_idx then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where jsonb_typeof(e) <> 'number') then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where (e #>> '{}')::numeric not in (0, 0.5, 1)) then raise exception 'The progress was not valid.'; end if;
  if p_ms is null or p_ms < 0 then raise exception 'The progress was not valid.'; end if;
  if p_idx <= me.idx then return public.eduverse_duel__view(d.id); end if;  -- an old or repeated message: nothing changes
  if me.idx > 0 and (select jsonb_agg(t.e order by t.o) from jsonb_array_elements(p_marks) with ordinality as t(e, o) where t.o <= me.idx) is distinct from me.marks then
    raise exception 'The progress was not valid.'; end if;
  select coalesce(sum((e #>> '{}')::numeric), 0) into v_score from jsonb_array_elements(p_marks) e;
  -- the time must agree with the server's own clock (a little room for a slow connection)
  v_el := least(3600000, greatest(0, floor(extract(epoch from (clock_timestamp() - d.starts_at)) * 1000)))::integer;
  v_ms := greatest(me.ms, least(greatest(p_ms, v_el - 15000, 0), v_el + 3000));
  update public.duel_players
     set idx = p_idx, marks = p_marks, score = v_score, ms = least(v_ms, 3600000),
         finished_at = case when p_idx >= v_n then clock_timestamp() else null end
   where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  return public.eduverse_duel__view(d.id);
end $$;

-- Rematch: a new duel with the same subject and number of questions (the app sends new question numbers).
-- Its code is saved on the finished duel so the other player sees it. If the other player already asked for a rematch,
-- the caller simply joins that one, so both end up in the same new duel.
create or replace function public.eduverse_duel_rematch(p_code text, p_picks jsonb, p_deck integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype; r public.duels%rowtype; v_new text;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into d from public.duels where code = v_code for update;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  if not exists (select 1 from public.duel_players where duel_id = d.id and user_id = auth.uid()) then raise exception 'You are not in this duel.'; end if;
  perform public.eduverse_duel__tick(d.id);
  select * into d from public.duels where id = d.id;
  if d.state <> 'done' then raise exception 'Finish this duel first.'; end if;
  if p_picks is null or jsonb_typeof(p_picks) <> 'array' or jsonb_array_length(p_picks) <> jsonb_array_length(d.picks) then
    raise exception 'The questions were not valid.'; end if;
  if d.rematch_code is not null then
    select * into r from public.duels where code = d.rematch_code for update;
    if r.id is not null and r.state = 'lobby' and r.created_at > now() - interval '30 minutes' then
      if exists (select 1 from public.duel_players where duel_id = r.id and user_id = auth.uid()) then
        return jsonb_build_object('code', r.code, 'created', false);
      end if;
      if r.opponent is null and (select count(*) from public.duel_players where duel_id = r.id) < 2 then
        insert into public.duel_players (duel_id, user_id, seat) values (r.id, auth.uid(), 2);
        update public.duels set opponent = auth.uid() where id = r.id;
        return jsonb_build_object('code', r.code, 'created', false);
      end if;
    end if;
  end if;
  v_new := public.eduverse_duel__new(d.ref, p_picks, p_deck, d.title);
  update public.duels set rematch_code = v_new, rematch_by = auth.uid() where id = d.id;
  return jsonb_build_object('code', v_new, 'created', true);
end $$;

-- Only signed-in students may call the six functions; nobody may call the helpers or read the tables directly.
revoke execute on function public.eduverse_duel__name(uuid), public.eduverse_duel__miss(), public.eduverse_duel__new(text, jsonb, integer, text),
  public.eduverse_duel__tick(uuid), public.eduverse_duel__view(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_duel_create(text, jsonb, integer, text), public.eduverse_duel_join(text), public.eduverse_duel_state(text),
  public.eduverse_duel_ready(text), public.eduverse_duel_progress(text, integer, jsonb, integer), public.eduverse_duel_rematch(text, jsonb, integer) from public, anon;
grant execute on function public.eduverse_duel_create(text, jsonb, integer, text), public.eduverse_duel_join(text), public.eduverse_duel_state(text),
  public.eduverse_duel_ready(text), public.eduverse_duel_progress(text, integer, jsonb, integer), public.eduverse_duel_rematch(text, jsonb, integer) to authenticated;
