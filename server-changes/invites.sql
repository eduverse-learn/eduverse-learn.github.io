-- EduVerse "Invite a friend". Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
--
-- What it does
--   Every signed-in student gets one personal invite code (8 letters and numbers, made at random, never from the
--   account id). A NEW student (account made in the last 14 days) can add one friend's code, once. When that new
--   student then studies for a day (earns 45 XP in one day after joining, which is 3 correct answers), BOTH students
--   get bonus Knovo credits, exactly once.
--
-- Where the credits go
--   Into the same place as the achievement wheel's prizes and the owner's gifted top-ups: the "extra credits" of the
--   account (public.user_limits.topup_credits_left, with public.user_limits.topup_expires_at). Knovo already spends
--   those after the daily or plan credits, so the Knovo function needs NO change. Invite credits last one month, like
--   a wheel prize. An expiry that is already later than one month (a bought top-up pack, for example) is never made
--   shorter by an invite reward.
--
-- It needs these, which the site already has: auth.users, public.profiles, public.account_bans, public.xp_entries,
-- and public.user_limits with the columns from the Knovo plans and credits step (server-changes/knovo-credits.md).
--
-- To look at the results later (SQL Editor):  select * from public.invite_rewards order by granted_at desc;

do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'user_limits' and column_name = 'topup_expires_at') then
    raise exception 'Run the Knovo plans and credits SQL first (server-changes/knovo-credits.md, step 1), then run this file again.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'xp_entries' and column_name = 'awarded_at') then
    raise exception 'The XP table (public.xp_entries) was not found. Run the main EduVerse database setup first, then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again. The website reads them from the server.
-- =================================================================================================================
create or replace function public.eduverse_invite__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'reward',   20,   -- bonus Knovo credits for EACH of the two students
    'cap',      20,   -- an inviter is rewarded for at most this many friends (more can join, the inviter earns no more)
    'xp',       45,   -- XP the new student must earn in ONE day after joining (15 XP for each correct answer)
    'new_days', 14,   -- an account can add an invite code only in its first 14 days
    'fails',    10    -- wrong codes allowed for one account in one hour
  )
$$;

-- =================================================================================================================
-- Tables. All closed: the site can only use the functions below.
-- =================================================================================================================
create table if not exists public.invite_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

-- One row for each new student who used an invite. The primary key makes "one inviter per account, set once" a rule
-- of the database itself.
create table if not exists public.invite_claims (
  friend_id uuid primary key references auth.users(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  studied_at timestamptz,
  check (friend_id <> inviter_id)
);
create index if not exists invite_claims_inviter_idx on public.invite_claims (inviter_id, claimed_at desc);

-- One row for each side of a reward. unique (friend_id, side) makes "exactly once" a rule of the database itself.
-- credits = 0 on the inviter's side means: this friend studied, but the inviter had already reached the limit.
create table if not exists public.invite_rewards (
  id bigint generated always as identity primary key,
  friend_id uuid not null references public.invite_claims(friend_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  side text not null check (side in ('friend', 'inviter')),
  credits integer not null check (credits between 0 and 1000),
  granted_at timestamptz not null default now(),
  seen_at timestamptz,
  unique (friend_id, side)
);
create index if not exists invite_rewards_user_idx on public.invite_rewards (user_id, side);

create table if not exists public.invite_fails (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists invite_fails_user_idx on public.invite_fails (user_id, at desc);

-- How many times "who invited me?" was asked in each minute, by everyone together. No visitor data is kept.
create table if not exists public.invite_peeks (
  minute timestamptz primary key,
  n integer not null default 0
);

alter table public.invite_codes enable row level security;
alter table public.invite_claims enable row level security;
alter table public.invite_rewards enable row level security;
alter table public.invite_fails enable row level security;
alter table public.invite_peeks enable row level security;
revoke all on public.invite_codes, public.invite_claims, public.invite_rewards, public.invite_fails, public.invite_peeks from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- First name only, letters only (so it can never carry a phone number, a link or an email). The same idea as squads.
-- A name the site's own name check refuses is shown as "A friend".
create or replace function public.eduverse_invite__name(p_user uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text; v_ok boolean := true;
begin
  select left(regexp_replace(split_part(btrim(p.full_name), ' ', 1), '[^[:alpha:]]', '', 'g'), 20) into v
    from public.profiles p where p.id = p_user;
  if v is null or char_length(v) < 2 then return 'A friend'; end if;
  if to_regprocedure('public.eduverse_username_ok(text)') is not null then
    execute 'select public.eduverse_username_ok($1)' into v_ok using v;
  end if;
  if not coalesce(v_ok, false) then return 'A friend'; end if;
  return v;
end $$;

create or replace function public.eduverse_invite__banned(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.account_bans b where b.user_id = p_user)
$$;

-- A new code: 8 characters from 32 (no 0, O, 1 or I), taken from the database's strong random source.
create or replace function public.eduverse_invite__newcode()
returns text language sql volatile security definer set search_path = public, pg_temp as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(u.b, i.i) & 31), 1), '')
    from (select uuid_send(gen_random_uuid()) as b) u, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i(i)
$$;

-- Adds bonus credits to an account's extra credits (the same bucket as the wheel's prizes and gifted top-ups).
-- They last one month. Credits that are already there and still valid are kept, and their expiry is never shortened.
create or replace function public.eduverse_invite__grant(p_user uuid, p_credits integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null or p_credits is null or p_credits < 1 or p_credits > 1000 then raise exception 'Bad invite reward'; end if;
  insert into public.user_limits as l (user_id, topup_credits_left, topup_expires_at)
  values (p_user, p_credits, now() + interval '1 month')
  on conflict (user_id) do update set
    topup_credits_left = case when l.topup_expires_at is not null and l.topup_expires_at <= now() then 0
                              else greatest(coalesce(l.topup_credits_left, 0), 0) end + p_credits,
    topup_expires_at = case when coalesce(l.topup_credits_left, 0) > 0 and l.topup_expires_at is null then null
                            when coalesce(l.topup_credits_left, 0) > 0 and l.topup_expires_at > now()
                              then greatest(l.topup_expires_at, now() + interval '1 month')
                            else now() + interval '1 month' end;
end $$;

-- Looks at ONE invited student and gives the rewards that are due. Safe to call any number of times, from either
-- student, at the same moment: one lock per inviter puts the calls in a queue, and the unique rule on
-- invite_rewards means a second reward can never be written.
create or replace function public.eduverse_invite__settle(p_friend uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.invite_claims%rowtype; cfg jsonb := public.eduverse_invite__cfg();
        v_reward integer := (cfg ->> 'reward')::integer; v_given integer;
begin
  select * into c from public.invite_claims where friend_id = p_friend;
  if not found then return; end if;
  perform pg_advisory_xact_lock(hashtext('invite:' || c.inviter_id::text));
  select * into c from public.invite_claims where friend_id = p_friend;
  if not found then return; end if;
  -- a suspended student earns nothing and unlocks nothing
  if public.eduverse_invite__banned(c.friend_id) then return; end if;

  if c.studied_at is null then
    -- the server's own XP record: 45 XP or more inside one day (UTC), counted from the moment of joining
    if not exists (select 1 from public.xp_entries x
                    where x.user_id = c.friend_id and x.awarded_at >= c.claimed_at
                    group by (x.awarded_at at time zone 'UTC')::date
                   having sum(x.xp) >= (cfg ->> 'xp')::integer) then
      return;
    end if;
    update public.invite_claims set studied_at = now() where friend_id = p_friend;
  end if;

  -- the new student's side
  insert into public.invite_rewards (friend_id, user_id, side, credits) values (p_friend, c.friend_id, 'friend', v_reward)
    on conflict (friend_id, side) do nothing;
  if found then perform public.eduverse_invite__grant(c.friend_id, v_reward); end if;

  -- the inviter's side. A suspended inviter gets nothing now (it stays open in case the suspension is lifted).
  if exists (select 1 from public.invite_rewards where friend_id = p_friend and side = 'inviter') then return; end if;
  if public.eduverse_invite__banned(c.inviter_id) then return; end if;
  select count(*) into v_given from public.invite_rewards where user_id = c.inviter_id and side = 'inviter' and credits > 0;
  if v_given >= (cfg ->> 'cap')::integer then
    insert into public.invite_rewards (friend_id, user_id, side, credits, seen_at) values (p_friend, c.inviter_id, 'inviter', 0, now())
      on conflict (friend_id, side) do nothing;
    return;
  end if;
  insert into public.invite_rewards (friend_id, user_id, side, credits) values (p_friend, c.inviter_id, 'inviter', v_reward)
    on conflict (friend_id, side) do nothing;
  if found then perform public.eduverse_invite__grant(c.inviter_id, v_reward); end if;
end $$;

-- Checks everything that is still open for one student: their own invite, and the friends they invited.
create or replace function public.eduverse_invite__sweep(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare f uuid;
begin
  if exists (select 1 from public.invite_claims c where c.friend_id = p_user
                and (select count(*) from public.invite_rewards r where r.friend_id = c.friend_id) < 2) then
    perform public.eduverse_invite__settle(p_user);
  end if;
  for f in select c.friend_id from public.invite_claims c
            where c.inviter_id = p_user and c.claimed_at > now() - interval '120 days'
              and (select count(*) from public.invite_rewards r where r.friend_id = c.friend_id) < 2
            order by c.claimed_at desc limit 60
  loop
    perform public.eduverse_invite__settle(f);
  end loop;
end $$;

-- Rewards this student has not been told about yet (for the small "you got credits" message). Each is returned once.
create or replace function public.eduverse_invite__fresh(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  with got as (
    update public.invite_rewards w set seen_at = now()
     where w.user_id = p_user and w.seen_at is null and w.credits > 0
    returning w.friend_id, w.side, w.credits
  )
  select coalesce(jsonb_agg(jsonb_build_object('side', g.side, 'credits', g.credits,
           'name', public.eduverse_invite__name(case when g.side = 'inviter' then g.friend_id
                     else (select c.inviter_id from public.invite_claims c where c.friend_id = g.friend_id) end))), '[]'::jsonb)
    into r from got g;
  return r;
end $$;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================

-- "Who invited me?" for the sign-up page. Works without an account, so it gives away as little as possible:
-- for a real code ONLY the inviter's first name and the reward size; nothing else, ever. At most 120 questions a
-- minute are answered for everyone together, and a code is 8 random characters, so codes cannot be found by guessing.
create or replace function public.eduverse_invite_peek(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_n integer; v_uid uuid;
begin
  if v_code !~ '^[A-HJ-NP-Z2-9]{8}$' then return jsonb_build_object('ok', false); end if;
  insert into public.invite_peeks as p (minute, n) values (date_trunc('minute', now()), 1)
    on conflict (minute) do update set n = p.n + 1
    returning p.n into v_n;
  if v_n = 1 then delete from public.invite_peeks where minute < now() - interval '1 day'; end if;
  if v_n > 120 then return jsonb_build_object('ok', false, 'busy', true); end if;
  select user_id into v_uid from public.invite_codes where code = v_code;
  if v_uid is null or public.eduverse_invite__banned(v_uid) then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'name', public.eduverse_invite__name(v_uid),
                            'reward', (public.eduverse_invite__cfg() ->> 'reward')::integer);
end $$;

-- A new student adds a friend's code. Returns {status: ...}:
--   claimed   it worked                         already   this account has used an invite before
--   wrong     no such code (counted)            self      it is the student's own code
--   old       the account is not new            inactive  the inviter's account is suspended
--   loop      the code belongs to a friend this student invited
create or replace function public.eduverse_invite_claim(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); cfg jsonb := public.eduverse_invite__cfg();
        v_code text := upper(btrim(coalesce(p_code, ''))); v_inv uuid; v_have uuid; v_made timestamptz;
        v_reward integer := (cfg ->> 'reward')::integer;
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if public.eduverse_invite__banned(v_me) then raise exception 'This account is suspended'; end if;
  perform pg_advisory_xact_lock(hashtext('invite-claim:' || v_me::text));
  select inviter_id into v_have from public.invite_claims where friend_id = v_me;
  if v_have is not null then
    return jsonb_build_object('status', 'already', 'inviter', public.eduverse_invite__name(v_have), 'reward', v_reward);
  end if;
  if (select count(*) from public.invite_fails where user_id = v_me and at > now() - interval '1 hour') >= (cfg ->> 'fails')::integer then
    raise exception 'Too many wrong invite codes. Please try again in an hour.'; end if;
  if v_code ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select user_id into v_inv from public.invite_codes where code = v_code;
  end if;
  if v_inv is null then
    delete from public.invite_fails where at < now() - interval '1 day';
    insert into public.invite_fails (user_id) values (v_me);
    return jsonb_build_object('status', 'wrong');
  end if;
  if v_inv = v_me then return jsonb_build_object('status', 'self'); end if;
  if public.eduverse_invite__banned(v_inv) then return jsonb_build_object('status', 'inactive'); end if;
  if exists (select 1 from public.invite_claims where friend_id = v_inv and inviter_id = v_me) then
    return jsonb_build_object('status', 'loop', 'inviter', public.eduverse_invite__name(v_inv));
  end if;
  select u.created_at into v_made from auth.users u where u.id = v_me;
  if v_made is null or v_made < now() - make_interval(days => (cfg ->> 'new_days')::integer) then
    return jsonb_build_object('status', 'old', 'new_days', (cfg ->> 'new_days')::integer);
  end if;
  insert into public.invite_claims (friend_id, inviter_id) values (v_me, v_inv) on conflict (friend_id) do nothing;
  return jsonb_build_object('status', 'claimed', 'inviter', public.eduverse_invite__name(v_inv), 'reward', v_reward,
                            'xp', (cfg ->> 'xp')::integer);
end $$;

-- Everything the "Invite friends" page shows. Makes the student's code the first time, gives any reward that is due,
-- and never returns an email or a full name: only first names.
create or replace function public.eduverse_invite_home()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); cfg jsonb := public.eduverse_invite__cfg(); v_code text; i integer := 0;
        v_fresh jsonb; v_friends jsonb; v_mine jsonb; v_made timestamptz; v_joined integer; v_rewarded integer; v_credits integer;
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if public.eduverse_invite__banned(v_me) then raise exception 'This account is suspended'; end if;
  select code into v_code from public.invite_codes where user_id = v_me;
  while v_code is null loop
    insert into public.invite_codes (user_id, code) values (v_me, public.eduverse_invite__newcode()) on conflict do nothing;
    select code into v_code from public.invite_codes where user_id = v_me;
    i := i + 1; if v_code is null and i > 10 then raise exception 'Please try again.'; end if;
  end loop;

  perform public.eduverse_invite__sweep(v_me);
  v_fresh := public.eduverse_invite__fresh(v_me);

  select count(*) into v_joined from public.invite_claims where inviter_id = v_me;
  select count(*) filter (where side = 'inviter' and credits > 0), coalesce(sum(credits), 0)
    into v_rewarded, v_credits from public.invite_rewards where user_id = v_me;
  select coalesce(jsonb_agg(jsonb_build_object('name', t.nm, 'joined_at', t.claimed_at, 'status', t.st, 'credits', t.cr)
                            order by t.claimed_at desc), '[]'::jsonb) into v_friends
    from (select public.eduverse_invite__name(c.friend_id) as nm, c.claimed_at,
                 case when coalesce(r.credits, 0) > 0 then 'rewarded' when c.studied_at is not null then 'studied' else 'joined' end as st,
                 coalesce(r.credits, 0) as cr
            from public.invite_claims c
            left join public.invite_rewards r on r.friend_id = c.friend_id and r.side = 'inviter'
           where c.inviter_id = v_me order by c.claimed_at desc limit 100) t;
  select jsonb_build_object('inviter', public.eduverse_invite__name(c.inviter_id), 'joined_at', c.claimed_at,
           'status', case when r.id is not null then 'rewarded' else 'joined' end, 'credits', coalesce(r.credits, 0)) into v_mine
    from public.invite_claims c left join public.invite_rewards r on r.friend_id = c.friend_id and r.side = 'friend'
   where c.friend_id = v_me;
  select u.created_at into v_made from auth.users u where u.id = v_me;

  return jsonb_build_object(
    'code', v_code, 'reward', (cfg ->> 'reward')::integer, 'cap', (cfg ->> 'cap')::integer,
    'xp', (cfg ->> 'xp')::integer, 'new_days', (cfg ->> 'new_days')::integer,
    'joined', v_joined, 'rewarded', v_rewarded, 'credits', v_credits,
    'friends', v_friends, 'me', v_mine,
    'can_claim', v_mine is null and v_made is not null and v_made >= now() - make_interval(days => (cfg ->> 'new_days')::integer),
    'fresh', v_fresh);
end $$;

-- The light check the site makes once after sign-in: gives any reward that is due and returns the new ones.
create or replace function public.eduverse_invite_tick()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if public.eduverse_invite__banned(v_me) then raise exception 'This account is suspended'; end if;
  perform public.eduverse_invite__sweep(v_me);
  return jsonb_build_object('fresh', public.eduverse_invite__fresh(v_me),
                            'reward', (public.eduverse_invite__cfg() ->> 'reward')::integer);
end $$;

-- =================================================================================================================
-- Who may call what.
-- =================================================================================================================
revoke execute on function public.eduverse_invite__cfg(), public.eduverse_invite__name(uuid), public.eduverse_invite__banned(uuid),
  public.eduverse_invite__newcode(), public.eduverse_invite__grant(uuid, integer), public.eduverse_invite__settle(uuid),
  public.eduverse_invite__sweep(uuid), public.eduverse_invite__fresh(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_invite_peek(text), public.eduverse_invite_claim(text),
  public.eduverse_invite_home(), public.eduverse_invite_tick() from public, anon;
grant execute on function public.eduverse_invite_claim(text), public.eduverse_invite_home(), public.eduverse_invite_tick() to authenticated;
-- the sign-up page asks "who invited me?" before there is an account
grant execute on function public.eduverse_invite_peek(text) to anon, authenticated;
