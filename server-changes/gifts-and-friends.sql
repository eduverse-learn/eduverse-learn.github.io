-- EduVerse: a unique ID for everyone, gift notices, and unlimited duels between friends.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels.sql and duels-ranked.sql (already in). If either is run again, run this again too.
--
--   EduVerse ID   the 8-character code a student already uses for friends. Every account now has one.
--   Gifts         the owner can gift by ID instead of email; the student sees "You got a gift" the next time.
--   Friends       friend duels, rematches and challenges have no limit a person can reach.

do $$ begin
  if to_regclass('public.duel_accounts') is null or to_regprocedure('public.eduverse_ranked__ensure(uuid)') is null then
    raise exception 'Run duels.sql and duels-ranked.sql first, then this file.'; end if;
end $$;

-- ---------------------------------------------------------------------------------------------------- everyone gets an ID
-- (the old date keeps students who are not here from showing as "Online")
do $$ declare r record; i integer;
begin
  for r in select u.id from auth.users u where not exists (select 1 from public.duel_accounts a where a.user_id = u.id) loop
    for i in 1..5 loop
      insert into public.duel_accounts (user_id, handle, last_seen) values (r.id, public.eduverse_ranked__newhandle(), '2000-01-01')
        on conflict do nothing;
      exit when exists (select 1 from public.duel_accounts a where a.user_id = r.id);
    end loop;
  end loop;
end $$;

create or replace function public.eduverse_my_id()
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return public.eduverse_ranked__ensure(auth.uid());
end $$;

-- ------------------------------------------------------------------------------------------------------------- for gifts
-- Who may look an ID up and leave a gift notice: the site owner (public Owner panel), or the private site's owner and
-- co-owner after the entry password.
create or replace function public.eduverse_gift__allowed()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return false; end if;
  begin
    if public.eduverse_console_ok() then return true; end if;
  exception when undefined_function then null;
  end;
  begin
    return coalesce(public.eduverse_is_admin() and public.eduverse_admin_code_ok(), false);
  exception when undefined_function then return false;
  end;
end $$;

create or replace function public.eduverse_id_lookup(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_id text := upper(btrim(coalesce(p_id, ''))); v_uid uuid; v_role text;
        v_mine text := coalesce((select to_jsonb(p) ->> 'role' from public.profiles p where p.id = auth.uid()), '');
begin
  if not public.eduverse_gift__allowed() then raise exception 'Only the owner can look up an ID'; end if;
  select a.user_id into v_uid from public.duel_accounts a where a.handle = v_id;
  if v_uid is null then raise exception 'No student has that EduVerse ID. Check it and try again.'; end if;
  select coalesce(to_jsonb(p) ->> 'role', 'student') into v_role from public.profiles p where p.id = v_uid;
  if coalesce(v_role, 'student') <> 'student' and v_mine = 'co-owner' and v_uid <> auth.uid() then
    raise exception 'That ID belongs to a team member.'; end if;
  return (select jsonb_build_object('id', v_id, 'email', u.email,
            'name', left(coalesce(nullif(btrim((select to_jsonb(p) ->> 'full_name' from public.profiles p where p.id = u.id)), ''),
                               nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'username'), ''), 'Student'), 40))
          from auth.users u where u.id = v_uid);
end $$;

-- email -> ID, for the private site's Students list
create or replace function public.eduverse_admin_ids()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_owner boolean := coalesce((select to_jsonb(p) ->> 'role' from public.profiles p where p.id = auth.uid()), '') = 'owner';
begin
  if not public.eduverse_gift__allowed() then raise exception 'Only the owner can see this list'; end if;
  perform public.eduverse_ranked__ensure(u.id) from auth.users u
    where not exists (select 1 from public.duel_accounts a where a.user_id = u.id);
  return coalesce((select jsonb_object_agg(lower(u.email), a.handle)
    from auth.users u join public.duel_accounts a on a.user_id = u.id left join public.profiles p on p.id = u.id
    where u.email is not null and (v_owner or coalesce(to_jsonb(p) ->> 'role', 'student') = 'student' or u.id = auth.uid())), '{}'::jsonb);
end $$;

create table if not exists public.gift_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists gift_notes_new_idx on public.gift_notes (user_id) where seen_at is null;
alter table public.gift_notes enable row level security;
revoke all on public.gift_notes from anon, authenticated;

create or replace function public.eduverse_gift_note(p_email text, p_title text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid; v_title text := left(btrim(coalesce(p_title, '')), 80);
begin
  if not public.eduverse_gift__allowed() then raise exception 'Only the owner can send a gift'; end if;
  select u.id into v_uid from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, '')));
  if v_uid is null or v_title = '' then return false; end if;
  delete from public.gift_notes where created_at < now() - interval '90 days';
  insert into public.gift_notes (user_id, title) values (v_uid, v_title);
  return true;
end $$;

-- the student's new gifts, each shown once
create or replace function public.eduverse_gifts_take()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  with t as (update public.gift_notes set seen_at = now() where user_id = auth.uid() and seen_at is null returning id, title)
  select coalesce(jsonb_agg(t.title order by t.id), '[]'::jsonb) into v from t;
  return v;
end $$;

revoke execute on function public.eduverse_gift__allowed() from public, anon, authenticated;
revoke execute on function public.eduverse_my_id(), public.eduverse_id_lookup(text), public.eduverse_admin_ids(),
  public.eduverse_gift_note(text, text), public.eduverse_gifts_take() from public, anon;
grant execute on function public.eduverse_my_id(), public.eduverse_id_lookup(text), public.eduverse_admin_ids(),
  public.eduverse_gift_note(text, text), public.eduverse_gifts_take() to authenticated;

-- ------------------------------------------------------------------------------------- friends play as much as they like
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

notify pgrst, 'reload schema';
select 'IDs, gift notices and unlimited friend duels are ready.' as result;
