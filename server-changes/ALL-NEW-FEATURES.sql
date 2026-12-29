-- EduVerse: ALL new server features in ONE file (squads and squad challenges, My tests & sheets and the community library, teacher classes, 1v1 duels, ranked duels with friends and ratings, squads of up to 15 and public squads, Arena, the weekly tournament, the Monthly Boss, the Study hall, classes of any size and the class board).
-- The Supabase SQL Editor REFUSES this file as too large: paste the numbered files in server-changes/paste-in-order/ instead (same SQL).
-- This single file is for psql or any tool that takes a large file. Safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- =================================================================================================================
-- PART: squads and squad challenges (squads-and-challenges.sql)
-- =================================================================================================================
-- EduVerse squads + squad challenges: ONE file. Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.

-- EduVerse study squads. Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
create table if not exists public.squads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 30),
  code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  weekly_goal integer not null default 1500 check (weekly_goal between 300 and 20000),
  created_at timestamptz not null default now()
);
create table if not exists public.squad_members (
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (squad_id, user_id),
  unique (user_id)
);
create table if not exists public.squad_join_fails (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.squads enable row level security;
alter table public.squad_members enable row level security;
alter table public.squad_join_fails enable row level security;
revoke all on public.squads, public.squad_members, public.squad_join_fails from anon, authenticated;

create or replace function public.eduverse_squad_create(p_name text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text := left(btrim(regexp_replace(coalesce(p_name,''), '[[:cntrl:]]', ' ', 'g')), 30);
        v_code text; v_id uuid; i integer := 0;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if char_length(v_name) < 2 then raise exception 'Give your squad a name (2 to 30 characters).'; end if;
  if not public.eduverse_username_ok(v_name) then raise exception 'That squad name is not allowed.'; end if;
  if exists (select 1 from public.squad_members where user_id = auth.uid()) then raise exception 'Leave your current squad first.'; end if;
  if exists (select 1 from public.squads where owner_id = auth.uid() and created_at > now() - interval '10 minutes') then
    raise exception 'Please wait a few minutes before creating another squad.'; end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.squads where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.squads (name, code, owner_id) values (v_name, v_code, auth.uid()) returning id into v_id;
  insert into public.squad_members (squad_id, user_id) values (v_id, auth.uid());
  return v_code;
end $$;

create or replace function public.eduverse_squad_join(p_code text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_n integer; v_name text;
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
  if v_n >= 5 then raise exception 'This squad is full (5 members).'; end if;
  insert into public.squad_members (squad_id, user_id) values (v_id, auth.uid());
  return v_name;
end $$;

create or replace function public.eduverse_squad_leave()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_sid uuid; v_owner uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select m.squad_id, s.owner_id into v_sid, v_owner
    from public.squad_members m join public.squads s on s.id = m.squad_id where m.user_id = auth.uid();
  if v_sid is null then return; end if;
  delete from public.squad_members where user_id = auth.uid();
  if not exists (select 1 from public.squad_members where squad_id = v_sid) then
    delete from public.squads where id = v_sid;
  elsif v_owner = auth.uid() then
    update public.squads set owner_id = (select user_id from public.squad_members where squad_id = v_sid order by joined_at limit 1) where id = v_sid;
  end if;
end $$;

create or replace function public.eduverse_squad_set_goal(p_goal integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_goal is null or p_goal < 300 or p_goal > 20000 then raise exception 'Choose a goal between 300 and 20,000 XP.'; end if;
  update public.squads set weekly_goal = p_goal where owner_id = auth.uid();
  if not found then raise exception 'Only the squad owner can change the goal.'; end if;
end $$;

create or replace function public.eduverse_my_squad()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_id uuid; r jsonb; wk timestamptz := date_trunc('week', now());
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select squad_id into v_id from public.squad_members where user_id = auth.uid();
  if v_id is null then return null; end if;
  select jsonb_build_object('name', s.name, 'code', s.code, 'weekly_goal', s.weekly_goal, 'is_owner', s.owner_id = auth.uid(), 'week_starts', wk,
    'members', coalesce((select jsonb_agg(jsonb_build_object('name', m.nm, 'xp', m.xp, 'is_me', m.is_me) order by m.xp desc, m.nm)
      from (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm,
                   coalesce((select sum(x.xp) from public.xp_entries x where x.user_id = sm.user_id and x.awarded_at >= wk), 0)::integer as xp,
                   (sm.user_id = auth.uid()) as is_me
              from public.squad_members sm left join public.profiles p on p.id = sm.user_id
             where sm.squad_id = v_id) m), '[]'::jsonb))
    into r from public.squads s where s.id = v_id;
  return r;
end $$;

create or replace function public.eduverse_squad_top()
returns table (name text, members integer, weekly_xp bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare wk timestamptz := date_trunc('week', now());
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return query
    select s.name,
           (select count(*)::integer from public.squad_members m where m.squad_id = s.id),
           coalesce((select sum(x.xp) from public.xp_entries x join public.squad_members m on m.user_id = x.user_id
                      where m.squad_id = s.id and x.awarded_at >= wk), 0)::bigint as wxp
      from public.squads s order by wxp desc, s.name limit 20;
end $$;

revoke execute on function public.eduverse_squad_create(text), public.eduverse_squad_join(text), public.eduverse_squad_leave(),
  public.eduverse_squad_set_goal(integer), public.eduverse_my_squad(), public.eduverse_squad_top() from public, anon;
grant execute on function public.eduverse_squad_create(text), public.eduverse_squad_join(text), public.eduverse_squad_leave(),
  public.eduverse_squad_set_goal(integer), public.eduverse_my_squad(), public.eduverse_squad_top() to authenticated;


-- EduVerse squad challenges. Run server-changes/squads.sql FIRST (it creates the squads this builds on).
-- Then paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- A squad member starts a challenge (a subject and 5 to 12 flashcards, chosen by the app). Every member of the squad
-- answers the same questions within a time window and the squad sees a friendly leaderboard.
-- Scores are worked out in the student's browser, so this is a friendly game between friends. It never gives XP.

create table if not exists public.squad_challenges (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  ref text not null check (char_length(ref) between 1 and 60),
  title text not null check (char_length(title) between 1 and 80),
  picks jsonb not null,
  deck integer not null check (deck between 1 and 5000),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists squad_challenges_squad_idx on public.squad_challenges (squad_id, created_at desc);

create table if not exists public.squad_challenge_scores (
  challenge_id uuid not null references public.squad_challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score numeric(4,1) not null check (score >= 0),
  total integer not null check (total between 1 and 12),
  secs integer not null check (secs between 0 and 7200),
  at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
alter table public.squad_challenges enable row level security;
alter table public.squad_challenge_scores enable row level security;
revoke all on public.squad_challenges, public.squad_challenge_scores from anon, authenticated;

-- Start a challenge for your squad. One challenge can run at a time.
create or replace function public.eduverse_challenge_create(p_ref text, p_picks jsonb, p_deck integer, p_title text, p_hours integer)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_sid uuid; v_id uuid; v_n integer; v_why text; v_title text := left(btrim(regexp_replace(coalesce(p_title,''), '[[:cntrl:]]', ' ', 'g')), 80);
        v_ref text := left(btrim(coalesce(p_ref,'')), 60);
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select squad_id into v_sid from public.squad_members where user_id = auth.uid();
  if v_sid is null then raise exception 'Join or create a squad first.'; end if;
  if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' or char_length(v_title) < 1 then raise exception 'Choose a subject.'; end if;
  -- the title comes from the browser and other students read it: one that breaks the chat or word rule is replaced
  if to_regprocedure('public.eduverse_chat__why(text)') is not null then
    execute 'select public.eduverse_chat__why($1)' into v_why using v_title;
  elsif to_regprocedure('public.eduverse_text_why(text)') is not null then
    execute 'select public.eduverse_text_why($1)' into v_why using v_title;
  end if;
  if v_why is not null then v_title := 'Squad challenge'; end if;
  if p_picks is null or jsonb_typeof(p_picks) <> 'array' then raise exception 'The questions were not valid.'; end if;
  v_n := jsonb_array_length(p_picks);
  if v_n < 5 or v_n > 12 then raise exception 'A challenge has 5 to 12 questions.'; end if;
  if exists (select 1 from jsonb_array_elements(p_picks) e
              where jsonb_typeof(e) <> 'number' or (e #>> '{}')::numeric < 0 or (e #>> '{}')::numeric > 5000 or (e #>> '{}')::numeric <> floor((e #>> '{}')::numeric)) then
    raise exception 'The questions were not valid.'; end if;
  if p_deck is null or p_deck < 1 or p_deck > 5000 then raise exception 'The questions were not valid.'; end if;
  if p_hours is null or p_hours < 1 or p_hours > 72 then raise exception 'Choose a time between 1 and 72 hours.'; end if;
  perform pg_advisory_xact_lock(hashtext(v_sid::text));
  if exists (select 1 from public.squad_challenges where squad_id = v_sid and ends_at > now()) then
    raise exception 'Your squad already has a challenge running.'; end if;
  if (select count(*) from public.squad_challenges where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'Please wait a little before starting another challenge.'; end if;
  insert into public.squad_challenges (squad_id, created_by, ref, title, picks, deck, ends_at)
    values (v_sid, auth.uid(), v_ref, v_title, p_picks, p_deck, now() + make_interval(hours => p_hours))
    returning id into v_id;
  return v_id;
end $$;

-- The newest challenge of your squad, with everyone's scores.
create or replace function public.eduverse_challenge_current()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_sid uuid; c public.squad_challenges%rowtype; r jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select squad_id into v_sid from public.squad_members where user_id = auth.uid();
  if v_sid is null then return null; end if;
  select * into c from public.squad_challenges where squad_id = v_sid order by created_at desc limit 1;
  if c.id is null then return null; end if;
  select jsonb_build_object('id', c.id, 'ref', c.ref, 'title', c.title, 'picks', c.picks, 'deck', c.deck,
      'created_at', c.created_at, 'ends_at', c.ends_at, 'active', c.ends_at > now(), 'mine', c.created_by = auth.uid(),
      'members', (select count(*) from public.squad_members where squad_id = v_sid),
      'scores', coalesce((select jsonb_agg(jsonb_build_object('name', s.nm, 'score', s.score, 'total', s.total, 'secs', s.secs, 'is_me', s.is_me)
                                           order by s.score desc, s.secs asc, s.at asc)
          from (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm, x.score, x.total, x.secs, x.at, (x.user_id = auth.uid()) as is_me
                  from public.squad_challenge_scores x left join public.profiles p on p.id = x.user_id
                 where x.challenge_id = c.id) s), '[]'::jsonb))
    into r;
  return r;
end $$;

-- Hand in your score (once per challenge, while it is running).
create or replace function public.eduverse_challenge_submit(p_id uuid, p_score numeric, p_total integer, p_secs integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.squad_challenges%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into c from public.squad_challenges where id = p_id;
  if c.id is null then raise exception 'That challenge was not found.'; end if;
  if not exists (select 1 from public.squad_members where squad_id = c.squad_id and user_id = auth.uid()) then raise exception 'That challenge belongs to another squad.'; end if;
  if c.ends_at <= now() then raise exception 'This challenge has finished.'; end if;
  if p_total is null or p_total <> jsonb_array_length(c.picks) then raise exception 'The score was not valid.'; end if;
  if p_score is null or p_score < 0 or p_score > p_total then raise exception 'The score was not valid.'; end if;
  if p_secs is null or p_secs < 0 then raise exception 'The score was not valid.'; end if;
  begin
    insert into public.squad_challenge_scores (challenge_id, user_id, score, total, secs)
      values (p_id, auth.uid(), round(p_score * 2) / 2, p_total, least(p_secs, 7200));
  exception when unique_violation then
    raise exception 'You already took this challenge.';
  end;
end $$;

revoke execute on function public.eduverse_challenge_create(text, jsonb, integer, text, integer), public.eduverse_challenge_current(),
  public.eduverse_challenge_submit(uuid, numeric, integer, integer) from public, anon;
grant execute on function public.eduverse_challenge_create(text, jsonb, integer, text, integer), public.eduverse_challenge_current(),
  public.eduverse_challenge_submit(uuid, numeric, integer, integer) to authenticated;

-- =================================================================================================================
-- PART: My tests & sheets and the community library (user-tests.sql)
-- =================================================================================================================
-- EduVerse "My tests & sheets" (a community library of tests and revision sheets made by students).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Needs the existing tables public.account_bans and public.profiles and the function public.eduverse_is_admin()
-- (the same owner check the website already uses for EVLive.isOwner).
--
-- How it keeps school-safe:
--   * every text field goes through public.eduverse_text_ok() before it is saved (the same rules as the website's safety.js,
--     generated from the same list). The website check is a convenience; THIS is the real gate.
--   * public.eduverse_test_report(): anyone who opens somebody else's item can report it. 3 different reporters hide it
--     automatically until the owner has looked at it (owner review page: #testreview).
--   * limits per student: 15 new items a day, 60 saves a day, 100 stored items, 10 reports a day. Banned accounts cannot
--     create, report or play.
-- No word list catches everything. The report button and the owner's review are the real safety net.

create table if not exists public.user_tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mcq', 'written', 'cards', 'sheet')),
  title text not null check (char_length(title) between 3 and 80),
  subject text not null default 'Other' check (char_length(subject) between 1 and 60),
  level text not null default 'Other' check (level in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other')),
  description text not null default '' check (char_length(description) <= 200),
  time_limit integer not null default 0 check (time_limit between 0 and 180),
  lang text not null default '' check (char_length(lang) <= 20),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  token text not null unique,
  status text not null default 'live' check (status in ('live', 'hidden')),
  body jsonb not null,
  plays integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_tests_owner_idx on public.user_tests (owner_id, updated_at desc);
create index if not exists user_tests_public_idx on public.user_tests (visibility, status, created_at desc);

create table if not exists public.user_test_reports (
  test_id uuid not null references public.user_tests(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('Inappropriate', 'Hate or bullying', 'Dangerous', 'Wrong or misleading', 'Spam', 'Other')),
  note text not null default '' check (char_length(note) <= 140),
  created_at timestamptz not null default now(),
  primary key (test_id, reporter_id)
);
create table if not exists public.user_test_plays (
  test_id uuid not null references public.user_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  score numeric(5,1) not null default 0,
  total integer not null default 0,
  secs integer not null default 0,
  primary key (test_id, user_id, day)
);
create table if not exists public.user_test_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  act text not null check (act in ('create', 'save', 'report')),
  at timestamptz not null default now()
);
create index if not exists user_test_log_idx on public.user_test_log (user_id, act, at desc);
alter table public.user_tests enable row level security;
alter table public.user_test_reports enable row level security;
alter table public.user_test_plays enable row level security;
alter table public.user_test_log enable row level security;
revoke all on public.user_tests, public.user_test_reports, public.user_test_plays, public.user_test_log from anon, authenticated;

-- ---------- 1. The safety check (generated from safety.js by tests/gen-sql-rules.js: do not edit by hand) ----------
-- BEGIN GENERATED RULES
create or replace function public.eduverse_text_why(p text)
returns text language plpgsql stable set search_path = public, pg_temp as $fn$
declare a text; b text; c text; r record; allow text[] := array[$r$bomb calorimeter$r$, $r$dumb terminal$r$, $r$william the bastard$r$, $r$the bastard of normandy$r$, $r$bastard feudalism$r$, $r$oilseed rape$r$, $r$rapeseed$r$, $r$rape seed$r$, $r$rape oil$r$, $r$moby dick$r$, $r$dick whittington$r$, $r$sex linked$r$, $r$sex-linked$r$, $r$retarded motion$r$, $r$retarding force$r$];
  ph text; why_ text;
begin
  a := lower(normalize(left(coalesce(p, ''), 20000), NFKC));
  a := regexp_replace(a, '[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]', '', 'g');
  a := regexp_replace(a, '[\u2018\u2019\u02BC]', '''', 'g');
  a := regexp_replace(a, '[[:space:]]+', ' ', 'g');
  if btrim(a) = '' then return null; end if;
  foreach ph in array allow loop a := replace(a, ph, ' '); end loop;
  c := translate(a, '013457@$', 'oieastas');
  c := regexp_replace(c, '([a-z])!([a-z])', '\1i\2', 'g');
  b := c;
  for r in select (regexp_matches(b, '(?:^|[^a-z])((?:[a-z][ ._*-]){2,}[a-z])(?![a-z])', 'g'))[1] as run loop
    b := replace(b, r.run, regexp_replace(r.run, '[ ._*-]', '', 'g'));
  end loop;
  b := regexp_replace(b, '([a-z])\1{2,}', '\1\1', 'g');
  c := regexp_replace(c, '([a-z])\1{2,}', '\1\1', 'g');
  for r in select * from (values
    ($r$a$r$, $r$contact$r$, $r$[a-z0-9_.+-]+@[a-z0-9-]+$r$),
    ($r$a$r$, $r$contact$r$, $r$(^|[[:space:](])@[a-z0-9_.]{2,}$r$),
    ($r$a$r$, $r$contact$r$, $r$(https?|ftp)://$r$),
    ($r$a$r$, $r$contact$r$, $r$\mwww\.$r$),
    ($r$a$r$, $r$contact$r$, $r$\mwww [a-z0-9-]+ (dot|\.) ?[a-z]$r$),
    ($r$a$r$, $r$contact$r$, $r$\m[a-z0-9-]{2,}\.(com|net|org|edu|gov|io|info|biz|xyz|pk|app|dev|link|site|online|shop|store|club|click|ly|gl|cc|gg|ac\.uk|co\.uk)\M$r$),
    ($r$a$r$, $r$contact$r$, $r$\m(bit\.ly|tinyurl|t\.me|wa\.me|linktr\.ee|discord\.gg|goo\.gl)$r$),
    ($r$a$r$, $r$contact$r$, $r$(^|[^0-9a-z.,])\+[0-9]{1,3}[ -]?\(?[0-9]{2,4}\)?[ -]?[0-9]{3,4}[ -]?[0-9]{3,4}$r$),
    ($r$a$r$, $r$contact$r$, $r$(^|[^0-9.])0?3[0-9]{2}[ -]?[0-9]{7}($|[^0-9])$r$),
    ($r$a$r$, $r$contact$r$, $r$(^|[^0-9.,])\(?[0-9]{3}\)?[ .-][0-9]{3}[ .-][0-9]{4}($|[^0-9])$r$),
    ($r$a$r$, $r$contact$r$, $r$[0-9]{5}-[0-9]{7}-[0-9]$r$),
    ($r$a$r$, $r$contact$r$, $r$(\m(zero|oh|one|two|three|four|five|six|seven|eight|nine)\M[ ,.-]*){8,}$r$),
    ($r$b$r$, $r$contact$r$, $r$(\mdot|[\[(]dot[\])]) ?(com|net|org|pk|io|info)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$(\mat|@)[\])]? (gmail|hotmail|yahoo|outlook|protonmail|icloud)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\m(gmail|hotmail|yahoo|outlook|protonmail|icloud) (dot )?com\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\m(add|follow|dm|message|msg|text|call|contact|find|hmu|ping|inbox) ?(me|us)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\m(my|ur|your) (whatsapp|insta|instagram|snap|snapchat|telegram|discord|tiktok|email|e-mail|username)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\m(my|ur|your) (phone|mobile|cell) (number|no|num)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\m(join|follow|subscribe to|visit) (my|our) (channel|group|server|telegram|whatsapp|discord|page|youtube|tiktok|insta|instagram|website|site|link)\M$r$),
    ($r$b$r$, $r$contact$r$, $r$\mlink in (my )?bio\M$r$),
    ($r$a$r$, $r$personal$r$, $r$\m(i|we) live (at|on) [0-9]$r$),
    ($r$b$r$, $r$personal$r$, $r$\m(my|his|her|their) (home |house )?address is\M$r$),
    ($r$b$r$, $r$personal$r$, $r$\m(my|the|his|her|ur|your) (password|passcode|pin code) (is|was)\M$r$),
    ($r$a$r$, $r$personal$r$, $r$\m(cnic|passport|id card|credit card|bank card)( number| no)? ?[0-9]$r$),
    ($r$b$r$, $r$abuse$r$, $r$\m(?:f+u+c+k+(?:s|es|ed|er|ers|ing|in|y|z)?|f+c+k+(?:s|es|ed|er|ers|ing|in|y|z)?|f+u+k+(?:s|es|ed|er|ers|ing|in|y|z)?|p+h+u+c+k+(?:s|es|ed|er|ers|ing|in|y|z)?|m+o+t+h+e+r+f+u+c+k+(?:s|es|ed|er|ers|ing|in|y|z)?|s+h+i+t+(?:s|es|ed|er|ers|ing|in|y|z)?|b+u+l+l+s+h+i+t+(?:s|es|ed|er|ers|ing|in|y|z)?|b+i+t+c+h+(?:s|es|ed|er|ers|ing|in|y|z)?|b+i+a+t+c+h+(?:s|es|ed|er|ers|ing|in|y|z)?|b+y+t+c+h+(?:s|es|ed|er|ers|ing|in|y|z)?|b+a+s+t+a+r+d+(?:s|es|ed|er|ers|ing|in|y|z)?|a+s+s+h+o+l+e+(?:s|es|ed|er|ers|ing|in|y|z)?|d+u+m+b+a+s+s+(?:s|es|ed|er|ers|ing|in|y|z)?|c+u+n+t+(?:s|es|ed|er|ers|ing|in|y|z)?|t+w+a+t+(?:s|es|ed|er|ers|ing|in|y|z)?|w+a+n+k+e+r+(?:s|es|ed|er|ers|ing|in|y|z)?|d+i+c+k+h+e+a+d+(?:s|es|ed|er|ers|ing|in|y|z)?|p+u+s+s+y+(?:s|es|ed|er|ers|ing|in|y|z)?|s+l+u+t+(?:s|es|ed|er|ers|ing|in|y|z)?|w+h+o+r+e+(?:s|es|ed|er|ers|ing|in|y|z)?|d+o+u+c+h+e+(?:s|es|ed|er|ers|ing|in|y|z)?|d+o+u+c+h+e+b+a+g+(?:s|es|ed|er|ers|ing|in|y|z)?|i+d+i+o+t+(?:s|es|ed|er|ers|ing|in|y|z)?|m+o+r+o+n+(?:s|es|ed|er|ers|ing|in|y|z)?|i+m+b+e+c+i+l+e+(?:s|es|ed|er|ers|ing|in|y|z)?|s+c+u+m+b+a+g+(?:s|es|ed|er|ers|ing|in|y|z)?|f+v+c+k+(?:s|es|ed|er|ers|ing|in|y|z)?)\M$r$),
    ($r$b$r$, $r$abuse$r$, $r$\mdumb ?ass\M$r$),
    ($r$a$r$, $r$abuse$r$, $r$(^|[^a-z])(f[*#@!%]+c?k|f[*#@!%]+u?c?k|sh[*#@!%]+i?t|b[*#@!%]+tch|c[*#@!%]+nt|wh[*#@!%]+re|a[*#@!%]+hole)$r$),
    ($r$b$r$, $r$abuse$r$, $r$\mteri (maa|ma|behen|bahen) ?(ki|ka|ko)\M$r$),
    ($r$b$r$, $r$abuse$r$, $r$\m(stfu|gtfo|suck my|piss off)\M$r$),
    ($r$b$r$, $r$abuse$r$, $r$\m(?:m+a+d+a+r+c+h+o+d+s?|m+a+d+e+r+c+h+o+d+s?|b+h+e+n+c+h+o+d+s?|b+e+h+e+n+c+h+o+d+s?|b+h+o+s+d+i+k+e+s?|b+h+o+s+d+i+s?|g+a+n+d+u+s?|r+a+n+d+i+s?|h+a+r+a+m+i+s?|h+a+r+a+m+z+a+d+a+s?|h+a+r+a+m+z+a+d+i+s?|k+a+m+e+e+n+a+s?|k+a+m+i+n+a+s?|b+a+k+c+h+o+d+s?|c+h+u+t+i+y+a+s?|c+h+u+t+i+a+s?|l+a+u+d+a+s?)\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\m(?:p+o+r+n+s?|p+o+r+n+o+s?|p+o+r+n+h+u+b+s?|x+v+i+d+e+o+s+s?|o+n+l+y+f+a+n+s+s?|s+e+x+t+i+n+g+s?|s+e+x+t+s?|n+u+d+e+s+s?|h+o+r+n+y+s?|b+l+o+w+j+o+b+s?|h+a+n+d+j+o+b+s?|b+o+o+b+s+s?|t+i+t+s+s?|t+i+t+t+i+e+s+s?|d+i+l+d+o+s?|e+r+o+t+i+c+s?|h+e+n+t+a+i+s?|m+i+l+f+s?|o+r+g+y+s?|d+t+f+s?|c+u+m+s+h+o+t+s?|m+a+s+t+u+r+b+a+t+e+s?|m+a+s+t+u+r+b+a+t+i+o+n+s?|m+a+s+t+u+r+b+a+t+i+n+g+s?)\M$r$),
    ($r$a$r$, $r$sexual$r$, $r$\mxxx+\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\msex (chat|video|videos|tape|pic|pics|photo|photos|story|stories|toy|toys|site|sites|with (me|you|him|her))\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\mhave sex with\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\m(want|wanna|lets|let'?s|need|gonna) (to )?(have |do )?sex\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\m(send|show|share) (me|us) (your |ur )?(nudes|pics|pictures|photos|boobs|body)\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\msexy (girl|girls|boy|boys|pic|pics|photo|photos|body|time|video)\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\mhot (girls|boys|singles|babes|women|teens)\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\m(naked|nude|topless) (girl|girls|boy|boys|pic|pics|photo|photos|video|videos|women|woman|man|men)\M$r$),
    ($r$b$r$, $r$sexual$r$, $r$\mstrip(per|tease)s?\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(?:n+i+g+g+e+r+s?|n+i+g+g+a+s?|f+a+g+g+o+t+s?|f+a+g+s?|c+h+i+n+k+s?|s+p+i+c+s?|k+i+k+e+s?|g+o+o+k+s?|w+e+t+b+a+c+k+s?|t+o+w+e+l+h+e+a+d+s?|r+a+g+h+e+a+d+s?|p+a+k+i+s?|d+a+r+k+i+e+s?|c+o+o+n+s?|b+e+a+n+e+r+s?|t+r+a+n+n+y+s?)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(i|we) (really |just |truly )?(hate|despise|loathe|h8) (all |the |every )?(?:muslims?|jews?|jewish|christians?|hindus?|sikhs?|buddhists?|blacks?|whites?|asians?|arabs?|africans?|indians?|pakistanis?|chinese|mexicans?|immigrants?|refugees?|gays?|lesbians?|trans|transgenders?|women|girls|boys|disabled|handicapped|ahmadis?|shias?|sunnis?|qadianis?|atheists?|foreigners|migrants|black people|white people|brown people|poor people)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(?:muslims?|jews?|jewish|christians?|hindus?|sikhs?|buddhists?|blacks?|whites?|asians?|arabs?|africans?|indians?|pakistanis?|chinese|mexicans?|immigrants?|refugees?|gays?|lesbians?|trans|transgenders?|women|girls|boys|disabled|handicapped|ahmadis?|shias?|sunnis?|qadianis?|atheists?|foreigners|migrants|black people|white people|brown people|poor people) (are|r|is) (all |just |so |such )*(terrorists?|dirty|filthy|animals|scum|vermin|trash|garbage|evil|subhuman|monkeys|pigs|stupid|dumb|inferior|disgusting|worthless|idiots|savages|cockroaches|rats|criminals|rapists)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(death to|kill all|kill the|gas the|burn the|exterminate|deport all|get rid of all) (all )?(?:muslims?|jews?|jewish|christians?|hindus?|sikhs?|buddhists?|blacks?|whites?|asians?|arabs?|africans?|indians?|pakistanis?|chinese|mexicans?|immigrants?|refugees?|gays?|lesbians?|trans|transgenders?|women|girls|boys|disabled|handicapped|ahmadis?|shias?|sunnis?|qadianis?|atheists?|foreigners|migrants|black people|white people|brown people|poor people)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\mall (?:muslims?|jews?|jewish|christians?|hindus?|sikhs?|buddhists?|blacks?|whites?|asians?|arabs?|africans?|indians?|pakistanis?|chinese|mexicans?|immigrants?|refugees?|gays?|lesbians?|trans|transgenders?|women|girls|boys|disabled|handicapped|ahmadis?|shias?|sunnis?|qadianis?|atheists?|foreigners|migrants|black people|white people|brown people|poor people) (should|must|deserve to|need to) (die|be killed|burn|rot|leave|go back|be deported)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\mgo back to (your|ur) (country|village|home ?land)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\mwhite (power|pride|supremacy|supremacist)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(heil hitler|sieg heil|kkk|nazis? (were|was) right|hitler (was|is) (right|a hero|great|good))\M$r$),
    ($r$a$r$, $r$hate$r$, $r$\m(1488|14 words)\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(thats|that'?s|so|youre|you'?re|ur) (so )?gay\M$r$),
    ($r$b$r$, $r$hate$r$, $r$\m(allah|god|muhammad|prophet|jesus|quran|bible|islam|christianity|hinduism) (is|are|was) (a |an )?(fake|liar|stupid|dumb|trash|fraud|evil|disgusting)\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\m(i|i'?ll|ill|ima|imma|gonna)( (will|am going to|am gonna|m going to|wanna|want to|would like to|could|might|should|shall))? (?:kill|murder|stab|shoot|rape|strangle|choke|poison|hurt|punch|slap|beat up|blow up|bomb|burn down|burn) (you|u|ya|him|her|them|everyone|everybody|ur|your|the (teacher|school|class|principal)|this (school|class)|[a-z]+ teacher)\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\m(i|i'?ll|ill|ima|imma|gonna)( (will|am going to|am gonna|m going to|wanna|want to|would like to))? beat (you|u|ya|him|her|them) up\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\m(hope|wish) (you|u|he|she|they) (die|dies|get killed|get hurt|rot|burn)\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\mi know where (you|u) live\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\m(watch your back|im coming for you|i'?m coming for you)\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\mshoot up (the|my|this|our) school\M$r$),
    ($r$b$r$, $r$violence$r$, $r$\m(make|build|making|building|how to make|how to build) (a |an )?(bomb|pipe bomb|explosive|molotov|nail bomb|silencer)\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\mkys\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\mkill (?:your ?self|ur ?self|yourselves|my ?self)\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\m(go|just) (and )?die\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\myou should (just )?(die|kill|end it|disappear|hang)$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\m(hang|cut|starve|hurt|harm|burn) (?:your ?self|ur ?self|yourselves|my ?self)\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\mi (want|wanna|am going|m going|will) (to )?(die|kill myself|end my life|end it all|hurt myself|cut myself|hang myself|commit suicide)\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\m(how to|ways to|best way to|easy way to|methods? (of|to|for)) (commit )?(suicide|kill (?:your ?self|ur ?self|yourselves|my ?self)|hurt (?:your ?self|ur ?self|yourselves|my ?self)|cut (?:your ?self|ur ?self|yourselves|my ?self)|self ?harm|starve (?:your ?self|ur ?self|yourselves|my ?self))\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\mend (your|my) life\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\m(nobody|no one) would miss you\M$r$),
    ($r$b$r$, $r$selfharm$r$, $r$\m(pro ?ana|pro ?mia|thinspo)\M$r$),
    ($r$b$r$, $r$bullying$r$, $r$\m[a-z]{2,} (is|was|looks?|seems?) (so |very |really |such |too )*(a |an )?(ugly|stupid|dumb|idiot|loser|moron|worthless|pathetic|freak|retard|retarded|bitch|slut|whore|creep|weirdo|psycho)\M$r$),
    ($r$b$r$, $r$bullying$r$, $r$\m(you|u|ur|youre|you'?re) ?(are|r|re)? (so |such |a |an |really |very |too |just )*(ugly|stupid|dumb|idiot|loser|moron|fat|worthless|pathetic|freak|retard|retarded|bitch|slut|whore|creep|weirdo|psycho|trash|garbage|disgusting|annoying|useless|pig|cow|clown|joke)\M$r$),
    ($r$b$r$, $r$bullying$r$, $r$\m(nobody|no one) (likes|loves|wants|cares about) (you|u|him|her)\M$r$),
    ($r$b$r$, $r$bullying$r$, $r$\m(everyone|everybody) (hates|hate) (you|u|him|her)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\m(free|win|won|claim|giveaway) (a |an |your |free )*(robux|v ?bucks|vbucks|gift ?cards?|iphone|ps5|playstation|xbox|followers|primogems|likes|tiktok followers)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\mfree (money|cash|bitcoin|crypto|nitro|premium|airtime|data)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\mclick (here|the link|this link|below|on the link|the button)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\m(make|earn) money (online|fast|quick|quickly|from home|easily|daily)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\m(get rich quick|make money fast|double your (money|investment)|investment opportunity|forex signals|binary options|crypto (giveaway|signals|investment)|guaranteed (profit|winnings))\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\msend (me|us) (money|cash|rs|rupees|pkr|usd|bitcoin|crypto|payment|your card)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\m(send|pay|transfer|deposit|payment)\M[a-z0-9 ]{0,25}\m(easypaisa|jazzcash|paypal|venmo|cash ?app|western union|bank account|iban)\M$r$),
    ($r$b$r$, $r$scam$r$, $r$\m(promo code|referral code|use my (code|link|referral))\M$r$),
    ($r$b$r$, $r$gambling$r$, $r$\m(online|best|free|top) (casino|betting|poker|slots|gambling|bookie)\M$r$),
    ($r$b$r$, $r$gambling$r$, $r$\m(casino (bonus|site|app)|betting (tips|site|sites|app|online|slip))\M$r$),
    ($r$b$r$, $r$gambling$r$, $r$\m(1xbet|bet365|betway|bovada|pokerstars|melbet|mostbet|parimatch|dafabet|jeetwin|satta|matka)\M$r$),
    ($r$b$r$, $r$drugs$r$, $r$\m(buy|sell|selling|buying|order|dealing|cheap)\M[ a-z]{0,12}\m(weed|cannabis|marijuana|hashish|cocaine|heroin|meth|lsd|ecstasy|mdma|xanax|adderall|molly|opium|charas|ganja|vapes?|cigarettes|steroids|drugs)\M$r$),
    ($r$b$r$, $r$drugs$r$, $r$\m(buy|sell|selling|buying|order) (illegal|cheap|real|fake|your|my) (guns?|pistols?|weapons?|ammo|ak ?47)\M$r$),
    ($r$b$r$, $r$drugs$r$, $r$\msmoke (weed|ganja|dope|joints?|a joint)\M$r$),
    ($r$a$r$, $r$spam$r$, $r$(\m[a-z]+\M)( \1){7,}$r$)
  ) as t(v, g, re) loop
    if r.v = 'a' then if a ~* r.re then return r.g; end if;
    elsif c ~* r.re or (b <> c and b ~* r.re) then return r.g; end if;
  end loop;
  if exists (select 1 from regexp_matches(a, '(^|[^0-9.,])([0-9]{10,})', 'g') mm where mm[2] !~ '^[1-9][0-9]{0,2}0{6,}$') then return 'contact'; end if;
  return null;
end $fn$;
-- END GENERATED RULES

create or replace function public.eduverse_text_ok(p text)
returns boolean language sql stable set search_path = public, pg_temp as $$ select public.eduverse_text_why(p) is null $$;

-- Raises a plain-English error when a field is not allowed. p_label is for example 'question 3' or 'title'.
create or replace function public.eduverse_test_chk(p text, p_label text)
returns void language plpgsql stable set search_path = public, pg_temp as $$
begin
  if p is not null and p <> '' and not public.eduverse_text_ok(p) then
    raise exception 'Your % has something that is not allowed on EduVerse. Please change it.', p_label;
  end if;
end $$;

-- One line of text: no control characters, trimmed, cut to p_max.
create or replace function public.eduverse_test_line(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[\x01-\x1F\x7F]', ' ', 'g'), ' +', ' ', 'g')), p_max) $$;
-- Several lines of text (a sheet block): keeps new lines.
create or replace function public.eduverse_test_block(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\x01-\x09\x0B-\x1F\x7F]', ' ', 'g')), p_max) $$;

create or replace function public.eduverse_test_is_site_owner()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return false; end if;
  begin return coalesce(public.eduverse_is_admin(), false); exception when others then return false; end;
end $$;

create or replace function public.eduverse_test_first_name(p_uid uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nullif(split_part(btrim(pr.full_name), ' ', 1), '') from public.profiles pr where pr.id = p_uid), 'A student') $$;

-- ---------- 2. Save (create or change) ----------
create or replace function public.eduverse_test_save(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid; v_old public.user_tests%rowtype;
  v_kind text; v_title text; v_subject text; v_level text; v_desc text; v_lang text; v_vis text; v_time integer;
  v_body jsonb; v_in jsonb := coalesce(p -> 'body', '{}'::jsonb);
  v_arr jsonb; v_it jsonb; v_n integer; i integer; j integer; v_q text; v_a text; v_e text; v_o jsonb; v_c integer; v_m integer; v_k jsonb;
  v_opts jsonb; v_o1 text; v_all text; v_keys jsonb; v_h text; v_t text; v_total integer := 0; v_token text; v_row public.user_tests%rowtype;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Nothing to save.'; end if;
  perform pg_advisory_xact_lock(hashtext('user_tests:' || v_uid::text));
  v_id := nullif(p ->> 'id', '')::uuid;
  if v_id is not null then
    select * into v_old from public.user_tests where id = v_id and owner_id = v_uid;
    if not found then raise exception 'You can only change your own tests and sheets.'; end if;
    v_kind := v_old.kind;
  else
    v_kind := lower(coalesce(p ->> 'kind', ''));
    if v_kind not in ('mcq', 'written', 'cards', 'sheet') then raise exception 'Choose what you want to make: multiple choice, written, flashcards or a sheet.'; end if;
  end if;

  -- limits
  delete from public.user_test_log where at < now() - interval '3 days';
  if (select count(*) from public.user_test_log where user_id = v_uid and act in ('create', 'save') and at > now() - interval '24 hours') >= 60 then
    raise exception 'You have saved a lot today (60 saves a day). Please try again tomorrow.'; end if;
  if v_id is null then
    if (select count(*) from public.user_tests where owner_id = v_uid) >= 100 then
      raise exception 'You already have 100 tests and sheets. Please delete some first.'; end if;
    if (select count(*) from public.user_test_log where user_id = v_uid and act = 'create' and at > now() - interval '24 hours') >= 15 then
      raise exception 'You have made 15 new ones today, which is the most for one day. Please come back tomorrow.'; end if;
  end if;

  -- details
  v_title := public.eduverse_test_line(p ->> 'title', 80);
  if char_length(v_title) < 3 then raise exception 'Give it a title (3 to 80 letters).'; end if;
  perform public.eduverse_test_chk(v_title, 'title');
  v_subject := public.eduverse_test_line(p ->> 'subject', 60); if v_subject = '' then v_subject := 'Other'; end if;
  perform public.eduverse_test_chk(v_subject, 'subject');
  v_level := coalesce(p ->> 'level', 'Other'); if v_level not in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other') then v_level := 'Other'; end if;
  v_desc := public.eduverse_test_line(p ->> 'description', 200);
  perform public.eduverse_test_chk(v_desc, 'description');
  v_lang := public.eduverse_test_line(p ->> 'lang', 20);
  perform public.eduverse_test_chk(v_lang, 'language note');
  v_vis := coalesce(p ->> 'visibility', case when v_id is null then 'private' else v_old.visibility end);
  if v_vis not in ('private', 'public') then raise exception 'Choose private or public.'; end if;
  v_time := 0;
  if v_kind in ('mcq', 'written') then
    begin v_time := coalesce(nullif(p ->> 'time_limit', '')::integer, 0); exception when others then v_time := 0; end;
    if v_time < 0 or v_time > 180 then raise exception 'The time limit must be from 1 to 180 minutes, or none.'; end if;
  end if;

  -- content
  if v_kind = 'mcq' then
    v_arr := v_in -> 'q';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your questions.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 3 or v_n > 40 then raise exception 'A multiple-choice test needs 3 to 40 questions (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Question % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 300);
      if v_q = '' then raise exception 'Question % needs some words.', i + 1; end if;
      v_all := v_q;
      v_o := v_it -> 'o';
      if v_o is null or jsonb_typeof(v_o) <> 'array' or jsonb_array_length(v_o) <> 4 then raise exception 'Question % needs exactly 4 answer choices.', i + 1; end if;
      v_opts := '[]'::jsonb;
      for j in 0 .. 3 loop
        v_o1 := public.eduverse_test_line(v_o ->> j, 120);
        if v_o1 = '' then raise exception 'Question % has an empty answer choice.', i + 1; end if;
        v_all := v_all || ' | ' || v_o1;
        v_opts := v_opts || to_jsonb(v_o1);
      end loop;
      begin v_c := (v_it ->> 'c')::integer; exception when others then v_c := null; end;
      if v_c is null or v_c < 0 or v_c > 3 then raise exception 'Question % needs one correct answer.', i + 1; end if;
      v_e := public.eduverse_test_line(v_it ->> 'e', 300);
      perform public.eduverse_test_chk(v_all || ' | ' || v_e, 'question ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'o', v_opts, 'c', v_c, 'e', v_e));
    end loop;
    v_body := jsonb_build_object('q', v_body);
  elsif v_kind = 'written' then
    v_arr := v_in -> 'q';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your questions.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 1 or v_n > 20 then raise exception 'A written test needs 1 to 20 questions (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Question % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 300);
      if v_q = '' then raise exception 'Question % needs some words.', i + 1; end if;
      v_a := public.eduverse_test_block(v_it ->> 'a', 600);
      if v_a = '' then raise exception 'Question % needs a model answer.', i + 1; end if;
      v_all := v_q || ' | ' || v_a;
      begin v_m := coalesce(nullif(v_it ->> 'm', '')::integer, 1); exception when others then v_m := 1; end;
      if v_m < 1 or v_m > 6 then raise exception 'Marks for question % must be from 1 to 6.', i + 1; end if;
      v_keys := '[]'::jsonb; v_k := v_it -> 'k';
      if v_k is not null and jsonb_typeof(v_k) = 'array' then
        for j in 0 .. least(jsonb_array_length(v_k), 6) - 1 loop
          v_o1 := public.eduverse_test_line(v_k ->> j, 100);
          if v_o1 <> '' then
            v_all := v_all || ' | ' || v_o1;
            v_keys := v_keys || to_jsonb(v_o1);
          end if;
        end loop;
      end if;
      perform public.eduverse_test_chk(v_all, 'question ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'a', v_a, 'm', v_m, 'k', v_keys));
    end loop;
    v_body := jsonb_build_object('q', v_body);
  elsif v_kind = 'cards' then
    v_arr := v_in -> 'c';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your flashcards.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 4 or v_n > 100 then raise exception 'A flashcard set needs 4 to 100 cards (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Card % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 200);
      v_a := public.eduverse_test_line(v_it ->> 'a', 300);
      if v_q = '' or v_a = '' then raise exception 'Card % needs both a front and a back.', i + 1; end if;
      perform public.eduverse_test_chk(v_q || ' | ' || v_a, 'card ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'a', v_a));
    end loop;
    v_body := jsonb_build_object('c', v_body);
  else
    v_arr := v_in -> 's';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add some text to your sheet.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 1 or v_n > 12 then raise exception 'A sheet can have 1 to 12 sections (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Section % is not filled in.', i + 1; end if;
      v_h := public.eduverse_test_line(v_it ->> 'h', 80);
      v_t := public.eduverse_test_block(v_it ->> 't', 2000);
      if v_t = '' then raise exception 'Section % needs some text.', i + 1; end if;
      perform public.eduverse_test_chk(v_h || ' | ' || v_t, 'section ' || (i + 1));
      v_total := v_total + char_length(v_h) + char_length(v_t);
      v_body := v_body || jsonb_build_array(jsonb_build_object('h', v_h, 't', v_t));
    end loop;
    if v_total > 8000 then raise exception 'A sheet can hold 8000 letters in all. Yours has %. Please shorten it.', v_total; end if;
    v_body := jsonb_build_object('s', v_body);
  end if;

  if v_id is null then
    v_token := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32);
    insert into public.user_tests (owner_id, kind, title, subject, level, description, time_limit, lang, visibility, token, body)
      values (v_uid, v_kind, v_title, v_subject, v_level, v_desc, v_time, v_lang, v_vis, v_token, v_body)
      returning * into v_row;
    insert into public.user_test_log (user_id, act) values (v_uid, 'create');
  else
    update public.user_tests set title = v_title, subject = v_subject, level = v_level, description = v_desc, time_limit = v_time,
        lang = v_lang, visibility = v_vis, body = v_body, updated_at = now()
      where id = v_id returning * into v_row;
    insert into public.user_test_log (user_id, act) values (v_uid, 'save');
  end if;
  return jsonb_build_object('id', v_row.id, 'token', v_row.token, 'visibility', v_row.visibility, 'status', v_row.status);
end $$;

-- ---------- 3. Delete, visibility, new link ----------
create or replace function public.eduverse_test_delete(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  delete from public.user_tests where id = p_id and owner_id = auth.uid();
  return found;
end $$;

create or replace function public.eduverse_test_set_visibility(p_id uuid, p_vis text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if p_vis not in ('private', 'public') then raise exception 'Choose private or public.'; end if;
  update public.user_tests set visibility = p_vis, updated_at = now() where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'You can only change your own tests and sheets.'; end if;
  return p_vis;
end $$;

create or replace function public.eduverse_test_new_token(p_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_t text := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32);
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.user_tests set token = v_t where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'You can only change your own tests and sheets.'; end if;
  return v_t;
end $$;

-- ---------- 4. Read ----------
-- p_key is the id of a public item, or the long link code of any item. Hidden items show only "hidden" to everyone but the owner.
create or replace function public.eduverse_test_get(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_mine boolean; v_site boolean;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null then return null; end if;
  v_mine := (t.owner_id = v_uid);
  v_site := public.eduverse_test_is_site_owner();
  if not v_mine and not v_site and exists (select 1 from public.account_bans b where b.user_id = t.owner_id) then return null; end if;
  if t.status = 'hidden' and not v_mine and not v_site then return jsonb_build_object('hidden', true, 'id', t.id); end if;
  return jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level, 'description', t.description,
    'time_limit', t.time_limit, 'lang', t.lang, 'visibility', t.visibility, 'status', t.status, 'body', t.body, 'plays', t.plays,
    'created_at', t.created_at, 'updated_at', t.updated_at, 'mine', v_mine,
    'token', case when v_mine then t.token else null end,
    'by', public.eduverse_test_first_name(t.owner_id),
    'reported', exists (select 1 from public.user_test_reports r where r.test_id = t.id and r.reporter_id = v_uid));
end $$;

create or replace function public.eduverse_my_tests()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level,
      'description', t.description, 'visibility', t.visibility, 'token', t.token, 'status', t.status, 'plays', t.plays, 'updated_at', t.updated_at,
      'n', coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0), 'time_limit', t.time_limit)
      order by t.updated_at desc)
    from public.user_tests t where t.owner_id = auth.uid()), '[]'::jsonb);
end $$;

create or replace function public.eduverse_test_list_public(p_q text default '', p_subject text default '', p_level text default '',
  p_kind text default '', p_sort text default 'new', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_q text := left(btrim(coalesce(p_q, '')), 60); v_like text; v_page integer := greatest(coalesce(p_page, 1), 1); v_total integer; v_items jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  select count(*) into v_total from public.user_tests t
    where t.visibility = 'public' and t.status = 'live'
      and not exists (select 1 from public.account_bans b where b.user_id = t.owner_id)
      and (v_q = '' or t.title ilike v_like escape '\' or t.description ilike v_like escape '\' or t.subject ilike v_like escape '\')
      and (coalesce(p_subject, '') = '' or t.subject = p_subject) and (coalesce(p_level, '') = '' or t.level = p_level) and (coalesce(p_kind, '') = '' or t.kind = p_kind);
  select coalesce(jsonb_agg(x.j order by x.ord), '[]'::jsonb) into v_items from (
    select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level, 'description', t.description,
        'time_limit', t.time_limit, 'plays', t.plays, 'created_at', t.created_at, 'by', public.eduverse_test_first_name(t.owner_id),
        'n', coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0)) as j,
      row_number() over (order by case when p_sort = 'plays' then t.plays end desc nulls last, t.created_at desc) as ord
    from public.user_tests t
    where t.visibility = 'public' and t.status = 'live'
      and not exists (select 1 from public.account_bans b where b.user_id = t.owner_id)
      and (v_q = '' or t.title ilike v_like escape '\' or t.description ilike v_like escape '\' or t.subject ilike v_like escape '\')
      and (coalesce(p_subject, '') = '' or t.subject = p_subject) and (coalesce(p_level, '') = '' or t.level = p_level) and (coalesce(p_kind, '') = '' or t.kind = p_kind)
    order by case when p_sort = 'plays' then t.plays end desc nulls last, t.created_at desc
    offset (v_page - 1) * 20 limit 20) x;
  return jsonb_build_object('total', v_total, 'page', v_page, 'per', 20, 'items', v_items);
end $$;

-- ---------- 5. Play and report ----------
-- Counts one play per student per item per day. The owner's own plays are not counted. Returns true when it was counted.
create or replace function public.eduverse_test_play(p_key text, p_score numeric, p_total integer, p_secs integer)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_n integer;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null or t.status <> 'live' or t.owner_id = v_uid then return false; end if;
  insert into public.user_test_plays (test_id, user_id, score, total, secs)
    values (t.id, v_uid, least(greatest(coalesce(p_score, 0), 0), 999), least(greatest(coalesce(p_total, 0), 0), 999), least(greatest(coalesce(p_secs, 0), 0), 20000))
    on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.user_tests set plays = plays + 1 where id = t.id; end if;
  return v_n > 0;
end $$;

-- Report an item that somebody else made. 3 different people hide it until the owner has checked it.
create or replace function public.eduverse_test_report(p_key text, p_reason text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_note text := public.eduverse_test_line(p_note, 140); v_cnt integer; v_hidden boolean := false; v_n integer;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if p_reason not in ('Inappropriate', 'Hate or bullying', 'Dangerous', 'Wrong or misleading', 'Spam', 'Other') then raise exception 'Please choose a reason.'; end if;
  perform public.eduverse_test_chk(v_note, 'note');
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null then raise exception 'That item could not be found.'; end if;
  if t.owner_id = v_uid then raise exception 'This one is yours. You can delete it instead.'; end if;
  if (select count(*) from public.user_test_log where user_id = v_uid and act = 'report' and at > now() - interval '24 hours') >= 10 then
    raise exception 'You have sent 10 reports today. Thank you. Please try again tomorrow.'; end if;
  insert into public.user_test_reports (test_id, reporter_id, reason, note) values (t.id, v_uid, p_reason, v_note) on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then insert into public.user_test_log (user_id, act) values (v_uid, 'report'); end if;
  select count(distinct reporter_id) into v_cnt from public.user_test_reports where test_id = t.id;
  if v_cnt >= 3 and t.status = 'live' then update public.user_tests set status = 'hidden' where id = t.id; v_hidden := true; end if;
  return jsonb_build_object('ok', true, 'already', v_n = 0, 'hidden', v_hidden or t.status = 'hidden');
end $$;

-- ---------- 6. Owner review (only the site owner, the same check as the Owner site) ----------
create or replace function public.eduverse_test_review_list()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_test_is_site_owner() then raise exception 'Owner only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level,
      'visibility', t.visibility, 'status', t.status, 'description', t.description, 'body', t.body, 'plays', t.plays,
      'by', public.eduverse_test_first_name(t.owner_id), 'created_at', t.created_at,
      'reports', (select count(*) from public.user_test_reports r where r.test_id = t.id),
      'reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', r.reason, 'note', r.note, 'at', r.created_at) order by r.created_at)
                            from public.user_test_reports r where r.test_id = t.id), '[]'::jsonb))
      order by (t.status = 'hidden') desc, t.created_at desc)
    from public.user_tests t where t.status = 'hidden' or exists (select 1 from public.user_test_reports r where r.test_id = t.id)), '[]'::jsonb);
end $$;

create or replace function public.eduverse_test_review_set(p_id uuid, p_action text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_test_is_site_owner() then raise exception 'Owner only'; end if;
  if p_action = 'restore' then
    update public.user_tests set status = 'live' where id = p_id;
    delete from public.user_test_reports where test_id = p_id;
    return 'restored';
  elsif p_action = 'delete' then
    delete from public.user_tests where id = p_id;
    return 'deleted';
  end if;
  raise exception 'Unknown action';
end $$;

-- ---------- 7. Who may call what ----------
-- helpers: only the functions below use them (Supabase gives every new function to signed-in users, so say so here too)
revoke all on function public.eduverse_text_why(text), public.eduverse_text_ok(text), public.eduverse_test_chk(text, text),
  public.eduverse_test_line(text, integer), public.eduverse_test_block(text, integer), public.eduverse_test_is_site_owner(),
  public.eduverse_test_first_name(uuid) from public, anon, authenticated;
revoke all on function public.eduverse_test_save(jsonb), public.eduverse_test_delete(uuid),
  public.eduverse_test_set_visibility(uuid, text), public.eduverse_test_new_token(uuid), public.eduverse_test_get(text),
  public.eduverse_my_tests(), public.eduverse_test_list_public(text, text, text, text, text, integer),
  public.eduverse_test_play(text, numeric, integer, integer), public.eduverse_test_report(text, text, text),
  public.eduverse_test_review_list(), public.eduverse_test_review_set(uuid, text) from public, anon;
grant execute on function public.eduverse_test_save(jsonb),
  public.eduverse_test_delete(uuid), public.eduverse_test_set_visibility(uuid, text), public.eduverse_test_new_token(uuid),
  public.eduverse_test_get(text), public.eduverse_my_tests(), public.eduverse_test_list_public(text, text, text, text, text, integer),
  public.eduverse_test_play(text, numeric, integer, integer), public.eduverse_test_report(text, text, text),
  public.eduverse_test_review_list(), public.eduverse_test_review_set(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- =================================================================================================================
-- PART: teacher classes (classes.sql)
-- =================================================================================================================
-- EduVerse teacher classes. Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- A verified educator makes a class (a 6-letter code), students join with the code, the teacher gives the class one of
-- their own tests ("My tests", server-changes/user-tests.sql) and sees every student's score.
--
-- Needs: public.account_bans, public.profiles, public.eduverse_username_ok() and public.eduverse_teacher_status() (the
-- same pieces squads.sql and labs.sql already use). Run server-changes/user-tests.sql too, otherwise a teacher cannot
-- hand out a test yet (the app says so in plain words); everything else here works without it.
--
-- Privacy (students are under 18):
--   * a teacher sees a student's FIRST NAME only (same rule as squads), their scores, times and when they handed in.
--     Never an e-mail, never a user id. Two students with the same first name show as "Sara" and "Sara 2" (the second one gets a number).
--   * a student can leave a class at any time. Leaving (or being removed) also deletes that student's results for the class.
--   * scores are worked out in the student's browser (like squad challenges). It is classwork practice, not an exam.
-- Limits: 10 open classes per teacher, 30 open assignments per class, 10 classes per student. A class can have any number of
-- students: the only limit is the safety number in public.eduverse_class_members_max() (5,000). Big classes are read in
-- pages by the functions in server-changes/class-messages.sql (run that file after this one; it also adds the class board).

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  level text not null default '' check (char_length(level) <= 20),
  subject text not null default '' check (char_length(subject) <= 40),
  code text not null unique,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists classes_owner_idx on public.classes (owner_id, created_at desc);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  mid uuid not null unique default gen_random_uuid(),   -- the handle a teacher uses to remove a student (never the user id)
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user_idx on public.class_members (user_id);

create table if not exists public.class_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  test_id uuid not null,                                 -- no foreign key: results stay if the teacher later deletes the test
  test_token text not null default '',
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'mcq' check (char_length(kind) <= 12),
  total integer not null default 0 check (total between 0 and 500),
  note text not null default '' check (char_length(note) <= 200),
  due_at timestamptz,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists class_assignments_class_idx on public.class_assignments (class_id, created_at desc);

create table if not exists public.class_results (
  assignment_id uuid not null references public.class_assignments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score numeric(5,1) not null check (score >= 0),
  total integer not null check (total between 1 and 500),
  secs integer not null check (secs between 0 and 14400),
  late boolean not null default false,
  at timestamptz not null default now(),
  primary key (assignment_id, user_id)
);
create index if not exists class_results_user_idx on public.class_results (user_id);

create table if not exists public.class_join_fails (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists class_join_fails_idx on public.class_join_fails (user_id, at desc);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.class_assignments enable row level security;
alter table public.class_results enable row level security;
alter table public.class_join_fails enable row level security;
revoke all on public.classes, public.class_members, public.class_assignments, public.class_results, public.class_join_fails from anon, authenticated;

-- ---------------------------------------------------------------- small helpers

-- True when the signed-in person may make and run classes: a VERIFIED educator (the same status the website shows; stays
-- true until the owner removes it), or the site owner or a co-owner (public.eduverse_is_admin). Nobody else.
create or replace function public.eduverse_class_is_teacher()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_status text;
begin
  if auth.uid() is null then return false; end if;
  begin
    if coalesce(public.eduverse_is_admin(), false) then return true; end if;
  exception when others then null; end;
  begin
    select coalesce(to_jsonb(t) ->> 'status', to_jsonb(t) -> 'eduverse_teacher_status' ->> 'status') into v_status
      from public.eduverse_teacher_status() t limit 1;
  exception when others then v_status := null; end;
  return coalesce(v_status = 'approved', false);
end $$;

-- Raises a plain error unless the person is signed in, not banned and a verified educator.
create or replace function public.eduverse_class_need_teacher()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if not public.eduverse_class_is_teacher() then raise exception 'Only verified educators can do this.'; end if;
end $$;

-- Text safety. Uses the My tests word check when that file has been run, and the username check for names.
create or replace function public.eduverse_class_text_ok(p text, p_name boolean)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  begin
    if not public.eduverse_text_ok(p) then return false; end if;
  exception when undefined_function then null; end;
  if p_name then
    begin
      if not public.eduverse_username_ok(p) then return false; end if;
    exception when undefined_function then null; end;
  end if;
  return true;
end $$;

-- One line of text: control characters removed, trimmed, cut to p_max.
create or replace function public.eduverse_class_line(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', ' ', 'g')), p_max) $$;

-- The current secret link key of one of the teacher's tests (it changes if the teacher makes a new link), else the saved one.
create or replace function public.eduverse_class_test_key(p_test uuid, p_saved text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text;
begin
  begin
    select t.token into v from public.user_tests t where t.id = p_test;
  exception when others then v := null; end;
  return coalesce(v, p_saved, '');
end $$;

-- ---------------------------------------------------------------- teacher: classes

create or replace function public.eduverse_class_create(p_name text, p_level text default '', p_subject text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text := public.eduverse_class_line(p_name, 40); v_level text := public.eduverse_class_line(p_level, 20);
        v_subject text := public.eduverse_class_line(p_subject, 40); v_code text; v_id uuid; i integer := 0;
begin
  perform public.eduverse_class_need_teacher();
  if char_length(v_name) < 2 then raise exception 'Give your class a name (2 to 40 characters).'; end if;
  if not public.eduverse_class_text_ok(v_name, true) or not public.eduverse_class_text_ok(v_subject, false) then
    raise exception 'That class name is not allowed. Please change it.'; end if;
  if v_level <> '' and v_level not in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other') then v_level := ''; end if;
  perform pg_advisory_xact_lock(hashtext('class-create-' || auth.uid()::text));
  if (select count(*) from public.classes where owner_id = auth.uid() and not archived) >= 10 then
    raise exception 'You already have 10 classes. Archive one before making another.'; end if;
  if (select count(*) from public.classes where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Please wait a little before creating another class.'; end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.classes where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.classes (owner_id, name, level, subject, code) values (auth.uid(), v_name, v_level, v_subject, v_code) returning id into v_id;
  return jsonb_build_object('id', v_id, 'code', v_code);
end $$;

create or replace function public.eduverse_class_archive(p_class uuid, p_archived boolean default true)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  if not coalesce(p_archived, true) and (select count(*) from public.classes where owner_id = auth.uid() and not archived) >= 10 then
    raise exception 'You already have 10 classes. Archive one before restoring another.'; end if;
  update public.classes set archived = coalesce(p_archived, true) where id = p_class and owner_id = auth.uid();
end $$;

-- All of the teacher's classes (open ones first).
create or replace function public.eduverse_teacher_classes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.eduverse_class_need_teacher();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code,
      'archived', c.archived, 'created_at', c.created_at,
      'students', (select count(*) from public.class_members m where m.class_id = c.id),
      'open_assignments', (select count(*) from public.class_assignments a where a.class_id = c.id and not a.closed))
      order by c.archived, c.created_at desc)
    from public.classes c where c.owner_id = auth.uid()), '[]'::jsonb);
end $$;

-- Everything the teacher needs for one class: the roster (first names), the newest 60 assignments and every score.
create or replace function public.eduverse_class_detail(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype;
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  return jsonb_build_object(
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code, 'archived', c.archived, 'created_at', c.created_at),
    'roster', coalesce((select jsonb_agg(jsonb_build_object('mid', r.mid, 'name', case when r.rn > 1 then r.nm || ' ' || r.rn else r.nm end, 'joined_at', r.joined_at) order by r.nm, r.rn)
      from (select m.mid, m.joined_at, x.nm,
                                   row_number() over (partition by lower(x.nm) order by m.joined_at, m.mid) as rn
              from public.class_members m
              left join public.profiles p on p.id = m.user_id
              cross join lateral (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm) x
             where m.class_id = c.id) r), '[]'::jsonb),
    'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
        'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at) order by a.created_at desc)
      from (select * from public.class_assignments where class_id = c.id order by created_at desc limit 60) a), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('aid', r.assignment_id, 'mid', m.mid, 'score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at))
      from public.class_results r
      join public.class_assignments a on a.id = r.assignment_id and a.class_id = c.id
      join public.class_members m on m.class_id = c.id and m.user_id = r.user_id), '[]'::jsonb));
end $$;

create or replace function public.eduverse_class_remove_student(p_class uuid, p_mid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid;
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  select user_id into v_uid from public.class_members where class_id = p_class and mid = p_mid;
  if v_uid is null then return; end if;
  delete from public.class_results where user_id = v_uid and assignment_id in (select id from public.class_assignments where class_id = p_class);
  delete from public.class_members where class_id = p_class and user_id = v_uid;
end $$;

-- ---------------------------------------------------------------- teacher: assignments

-- Give the class one of YOUR tests (from My tests). Revision sheets have no score, so they cannot be given out.
create or replace function public.eduverse_class_assign(p_class uuid, p_test uuid, p_due timestamptz default null, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]]', ' ', 'g')), 200);
        v_tok text; v_title text; v_kind text; v_n integer; v_status text; v_id uuid;
begin
  perform public.eduverse_class_need_teacher();
  perform pg_advisory_xact_lock(hashtext('class-assign-' || p_class::text));
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid() and not archived) then raise exception 'That class was not found.'; end if;
  if p_test is null then raise exception 'Choose one of your tests first.'; end if;
  if v_note <> '' and not public.eduverse_class_text_ok(v_note, false) then raise exception 'Your note has something that is not allowed on EduVerse. Please change it.'; end if;
  if p_due is not null and p_due < now() - interval '5 minutes' then raise exception 'The due date has already passed. Choose a later one.'; end if;
  if p_due is not null and p_due > now() + interval '400 days' then raise exception 'Choose a due date within the next year.'; end if;
  begin
    select t.token, t.title, t.kind, t.status,
           coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0)
      into v_tok, v_title, v_kind, v_status, v_n
      from public.user_tests t where t.id = p_test and t.owner_id = auth.uid();
  exception when undefined_table then
    raise exception 'My tests is not set up yet, so a test cannot be given out. Please try again later.';
  end;
  if v_title is null then raise exception 'That test was not found. You can only give out your own tests.'; end if;
  if v_status = 'hidden' then raise exception 'That test is hidden at the moment, so it cannot be given out.'; end if;
  if v_kind = 'sheet' then raise exception 'A revision sheet has no score. Choose a test or a set of cards.'; end if;
  if (select count(*) from public.class_assignments where class_id = p_class and not closed) >= 30 then
    raise exception 'This class already has 30 open assignments. Close one first.'; end if;
  if (select count(*) from public.class_assignments a join public.classes c on c.id = a.class_id where c.owner_id = auth.uid() and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Please wait a little before giving out more tests.'; end if;
  insert into public.class_assignments (class_id, test_id, test_token, title, kind, total, note, due_at)
    values (p_class, p_test, v_tok, left(v_title, 80), v_kind, least(coalesce(v_n, 0), 500), v_note, p_due) returning id into v_id;
  return v_id;
end $$;

-- Close an assignment (students can no longer hand it in; results stay) or open it again.
create or replace function public.eduverse_class_assignment_close(p_id uuid, p_closed boolean default true)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_class uuid;
begin
  perform public.eduverse_class_need_teacher();
  select a.class_id into v_class from public.class_assignments a join public.classes c on c.id = a.class_id where a.id = p_id and c.owner_id = auth.uid();
  if v_class is null then raise exception 'That assignment was not found.'; end if;
  if not coalesce(p_closed, true) and (select count(*) from public.class_assignments where class_id = v_class and not closed) >= 30 then
    raise exception 'This class already has 30 open assignments. Close one first.'; end if;
  update public.class_assignments set closed = coalesce(p_closed, true) where id = p_id;
end $$;

-- ---------------------------------------------------------------- student

-- THE SAFETY NUMBER for the size of one class. (class-messages.sql has the same function with the same number.)
create or replace function public.eduverse_class_members_max()
returns integer language sql immutable set search_path = public, pg_temp as $$ select 5000 $$;

create or replace function public.eduverse_class_join(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype; v_n integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if (select count(*) from public.class_join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Too many wrong codes. Try again in an hour.'; end if;
  select * into c from public.classes where code = upper(btrim(coalesce(p_code, '')));
  if c.id is null then
    insert into public.class_join_fails (user_id) values (auth.uid());
    delete from public.class_join_fails where at < now() - interval '1 day';
    return null;
  end if;
  if c.archived then raise exception 'This class has been closed by the teacher.'; end if;
  if c.owner_id = auth.uid() then raise exception 'You are the teacher of this class.'; end if;
  perform pg_advisory_xact_lock(hashtext(c.id::text));
  if exists (select 1 from public.class_members where class_id = c.id and user_id = auth.uid()) then raise exception 'You are already in this class.'; end if;
  if (select count(*) from public.class_members where user_id = auth.uid()) >= 10 then raise exception 'You can be in up to 10 classes. Leave one first.'; end if;
  select count(*) into v_n from public.class_members where class_id = c.id;
  if v_n >= public.eduverse_class_members_max() then raise exception 'This class is full. Please tell your teacher.'; end if;
  insert into public.class_members (class_id, user_id) values (c.id, auth.uid());
  return jsonb_build_object('id', c.id, 'name', c.name);
end $$;

create or replace function public.eduverse_class_leave(p_class uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  delete from public.class_results where user_id = auth.uid() and assignment_id in (select id from public.class_assignments where class_id = p_class);
  delete from public.class_members where class_id = p_class and user_id = auth.uid();
end $$;

-- The classes the student is in, each with its newest 40 assignments and the student's own score for each.
create or replace function public.eduverse_my_classes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'joined_at', m.joined_at,
      'teacher', coalesce(nullif(left(btrim(regexp_replace(coalesce(tp.full_name, ''), '[[:cntrl:]]', ' ', 'g')), 40), ''), 'Your teacher'),
      'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
          'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at, 'test_id', a.test_id,
          'test_key', case when a.closed then '' else public.eduverse_class_test_key(a.test_id, a.test_token) end,
          'mine', case when r.user_id is null then null else jsonb_build_object('score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at) end)
          order by a.created_at desc)
        from (select * from public.class_assignments where class_id = c.id order by created_at desc limit 40) a
        left join public.class_results r on r.assignment_id = a.id and r.user_id = auth.uid()
        where not a.closed or r.user_id is not null), '[]'::jsonb))
      order by c.name)
    from public.class_members m
    join public.classes c on c.id = m.class_id and not c.archived
    left join public.profiles tp on tp.id = c.owner_id
    where m.user_id = auth.uid()), '[]'::jsonb);
end $$;

-- Hand in a score (once per assignment). Late work is accepted and marked late.
create or replace function public.eduverse_class_submit(p_assignment uuid, p_score numeric, p_total integer, p_secs integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.class_assignments%rowtype; v_late boolean;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into a from public.class_assignments where id = p_assignment;
  if a.id is null then raise exception 'That assignment was not found.'; end if;
  if not exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id and not c.archived
                  where m.class_id = a.class_id and m.user_id = auth.uid()) then raise exception 'That assignment belongs to a class you are not in.'; end if;
  if a.closed then raise exception 'Your teacher has closed this assignment.'; end if;
  if p_total is null or p_total < 1 or p_total > 500 then raise exception 'The score was not valid.'; end if;
  if p_score is null or p_score < 0 or p_score > p_total then raise exception 'The score was not valid.'; end if;
  if p_secs is null or p_secs < 0 then raise exception 'The score was not valid.'; end if;
  v_late := a.due_at is not null and now() > a.due_at;
  begin
    insert into public.class_results (assignment_id, user_id, score, total, secs, late)
      values (p_assignment, auth.uid(), round(p_score * 2) / 2, p_total, least(p_secs, 14400), v_late);
  exception when unique_violation then
    raise exception 'You already handed this in.';
  end;
  return jsonb_build_object('late', v_late);
end $$;

-- ---------------------------------------------------------------- permissions

revoke execute on function
  public.eduverse_class_is_teacher(), public.eduverse_class_need_teacher(), public.eduverse_class_text_ok(text, boolean),
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text), public.eduverse_class_members_max(),
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) from public, anon;
-- the helpers stay internal; only these are called by the website
revoke execute on function public.eduverse_class_is_teacher(), public.eduverse_class_need_teacher(), public.eduverse_class_text_ok(text, boolean),
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text), public.eduverse_class_members_max() from authenticated;
grant execute on function
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) to authenticated;

notify pgrst, 'reload schema';

-- =================================================================================================================
-- PART: 1v1 duels (duels.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: ranked duels with friends and ratings (duels-ranked.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: squads of up to 15 and public squads (squads-public.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: Arena, the weekly tournament (arena.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: the Monthly Boss (boss.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: the Study hall (hall.sql)
-- =================================================================================================================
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

-- =================================================================================================================
-- PART: classes of any size and the class board (class-messages.sql)
-- =================================================================================================================
-- EduVerse: classes of any size, and the class board (teacher messages with polls, pins, stars and "Got it").
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER the classes step (server-changes/classes.sql, which is inside paste-in-order file 2).
--
-- This is an UPGRADE. It is safe on a database that already has classes, students and results:
--   * no existing table is changed and no existing row is touched;
--   * ONE function of classes.sql is replaced: public.eduverse_class_join(text). It is the same function, line for line,
--     except that the number 60 written inside it is gone (see PART 1). classes.sql now carries the same new version;
--   * everything else here is new: new tables (all empty at first) and new functions.
--
-- PART 1. Classes of any size.
--   A class was limited to 60 students. Now it is not: the only limit left is a safety number (5,000), which lives in
--   public.eduverse_class_members_max() below. A big class is read in pages (the teacher's page asks for 50 students at a
--   time, with a search box), so a class of 500 opens as fast as a class of 5.
--
-- PART 2. The class board.
--   The TEACHER of a class writes messages to the class. Students read them. Students do NOT write text to the class
--   (this is a school site for teens): they take part with "Got it", a star, and a vote in the teacher's poll.
--   * send (no double posts: every send carries a key, and the same key always gives the same message), edit ("edited"
--     is shown), delete for everyone (the votes, stars and "Got it" marks on it go too), pin (up to 3 on top for everyone),
--     star and hide for me (private to each person), polls (2 to 6 choices, one choice or several, an optional closing time;
--     a student can change a vote until the poll closes), "Got it", and a count of unread messages.
--   * a poll is ANONYMOUS: nobody, not even the teacher, can ask this file who voted for what. The teacher sees totals and
--     how many students have not voted yet. A student sees the totals after voting, or when the poll has closed.
--   * the teacher sees "23 of 31 have seen it" and "18 got it": numbers only, never names.
--   * every text goes through the same word check as class names and assignment notes (public.eduverse_class_text_ok).
--     Links, e-mail addresses and phone numbers are refused by that check. Text only: no pictures, no files.
--     The board refuses to take a message at all when that word check is missing from the database (it is part of the
--     "My tests" step, paste-in-order file 1, which is already in place on the live site).
--   * a student who leaves or is removed loses the board at once, and their votes, stars and marks are deleted.
--   * an archived class has a read-only board (the teacher can still delete a message; stars and "hide" still work).
--
-- THE NUMBERS (all in public.eduverse_class_board__cfg() below; change them there and run the file again):
--   message length 1,000 characters · 3 pinned messages per class · 30 messages a page · 3,000 messages kept per class
--   poll: question up to 200 characters, 2 to 6 choices of up to 80 characters, closing time between 5 minutes and 60 days
--   teacher, across all classes: 30 messages an hour, 100 a day, 15 polls a day, 60 edits an hour, 60 pin changes an hour
--   each person: 20 votes a minute, 60 stars / hides / "Got it" a minute

-- =================================================================================================================
-- PART 1: classes of any size
-- =================================================================================================================

-- THE SAFETY NUMBER for the size of one class. (classes.sql has the same function with the same number.)
create or replace function public.eduverse_class_members_max()
returns integer language sql immutable set search_path = public, pg_temp as $$ select 5000 $$;

-- Join a class with its code. The same function as in classes.sql; the size limit is the safety number above.
create or replace function public.eduverse_class_join(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype; v_n integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if (select count(*) from public.class_join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Too many wrong codes. Try again in an hour.'; end if;
  select * into c from public.classes where code = upper(btrim(coalesce(p_code, '')));
  if c.id is null then
    insert into public.class_join_fails (user_id) values (auth.uid());
    delete from public.class_join_fails where at < now() - interval '1 day';
    return null;
  end if;
  if c.archived then raise exception 'This class has been closed by the teacher.'; end if;
  if c.owner_id = auth.uid() then raise exception 'You are the teacher of this class.'; end if;
  perform pg_advisory_xact_lock(hashtext(c.id::text));
  if exists (select 1 from public.class_members where class_id = c.id and user_id = auth.uid()) then raise exception 'You are already in this class.'; end if;
  if (select count(*) from public.class_members where user_id = auth.uid()) >= 10 then raise exception 'You can be in up to 10 classes. Leave one first.'; end if;
  select count(*) into v_n from public.class_members where class_id = c.id;
  if v_n >= public.eduverse_class_members_max() then raise exception 'This class is full. Please tell your teacher.'; end if;
  insert into public.class_members (class_id, user_id) values (c.id, auth.uid());
  return jsonb_build_object('id', c.id, 'name', c.name);
end $$;

-- The students of one class with the name the teacher sees: the FIRST NAME only, and "Sara", "Sara 2" for two students
-- with the same first name (the same rule, in the same order, as public.eduverse_class_detail). Internal.
create or replace function public.eduverse_class__names(p_class uuid)
returns table (user_id uuid, mid uuid, name text, nm text, rn bigint, joined_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.user_id, r.mid, case when r.rn > 1 then r.nm || ' ' || r.rn else r.nm end, r.nm, r.rn, r.joined_at
    from (select m.user_id, m.mid, m.joined_at, x.nm,
                 row_number() over (partition by lower(x.nm) order by m.joined_at, m.mid) as rn
            from public.class_members m
            left join public.profiles p on p.id = m.user_id
            cross join lateral (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm) x
           where m.class_id = p_class) r $$;

-- The same students with how many of the newest 60 assignments each has done and their average in percent. Internal.
create or replace function public.eduverse_class__stats(p_class uuid)
returns table (user_id uuid, mid uuid, name text, nm text, rn bigint, joined_at timestamptz, done integer, avg numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with a as (select id from public.class_assignments where class_id = p_class order by created_at desc limit 60),
       r as (select x.user_id, count(*)::integer as done, round(avg(100.0 * x.score / x.total), 1) as avg
               from public.class_results x join a on a.id = x.assignment_id group by x.user_id)
  select n.user_id, n.mid, n.name, n.nm, n.rn, n.joined_at, coalesce(r.done, 0), r.avg
    from public.eduverse_class__names(p_class) n left join r on r.user_id = n.user_id $$;

-- The teacher's page for one class, without the list of students: the class, how many students it has, the newest 60
-- assignments (each with how many have done it and the class average), and who has not started or is finding it hard
-- (a count, and the first 8 first names).
create or replace function public.eduverse_class_overview(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype;
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  return (
    with s as (select * from public.eduverse_class__stats(c.id)),
         a as (select * from public.class_assignments where class_id = c.id order by created_at desc limit 60)
    select jsonb_build_object(
      'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code, 'archived', c.archived, 'created_at', c.created_at),
      'students', (select count(*) from s),
      'members_max', public.eduverse_class_members_max(),
      'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
          'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at, 'done', coalesce(d.n, 0), 'avg', d.avg) order by a.created_at desc)
        from a left join lateral (select count(*) as n, round(avg(100.0 * r.score / r.total), 1) as avg
                                    from public.class_results r join s on s.user_id = r.user_id where r.assignment_id = a.id) d on true), '[]'::jsonb),
      'not_started', jsonb_build_object('n', (select count(*) from s where s.done = 0),
        'names', coalesce((select jsonb_agg(t.name order by t.o) from (select s.name, row_number() over (order by lower(s.nm), s.rn, s.mid) as o
                             from s where s.done = 0 order by o limit 8) t), '[]'::jsonb)),
      'low', jsonb_build_object('n', (select count(*) from s where s.avg < 40),
        'names', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'avg', t.avg) order by t.o) from (select s.name, s.avg, row_number() over (order by s.avg, lower(s.nm), s.rn, s.mid) as o
                             from s where s.avg < 40 order by o limit 8) t), '[]'::jsonb))));
end $$;

-- One page of the students of a class, for the teacher. p_sort: 'name' (A to Z), 'high' (highest average first),
-- 'low' (lowest average first), 'missing' (the most not done first). p_search: a part of a first name. p_cells: also give
-- every score of these students (for the results table and the CSV file). At most 100 students a page.
create or replace function public.eduverse_class_students(p_class uuid, p_offset integer default 0, p_limit integer default 50,
  p_sort text default 'name', p_search text default '', p_cells boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_off integer := greatest(coalesce(p_offset, 0), 0); v_lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
        v_sort text := coalesce(p_sort, 'name'); v_q text := lower(left(btrim(coalesce(p_search, '')), 40));
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  return (
    with s as (select * from public.eduverse_class__stats(p_class)),
         f as (select s.*, row_number() over (order by
                   case when v_sort = 'high' then -coalesce(s.avg, -1) end,
                   case when v_sort = 'low' then coalesce(s.avg, 999) end,
                   case when v_sort = 'missing' then s.done end,
                   lower(s.nm), s.rn, s.mid) as pos
                 from s where v_q = '' or position(v_q in lower(s.name)) > 0),
         pg as (select * from f where f.pos > v_off and f.pos <= v_off + v_lim),
         a as (select id from public.class_assignments where class_id = p_class order by created_at desc limit 60)
    select jsonb_build_object('total', (select count(*) from s), 'matched', (select count(*) from f), 'offset', v_off, 'limit', v_lim,
      'rows', coalesce((select jsonb_agg(jsonb_build_object('mid', pg.mid, 'name', pg.name, 'joined_at', pg.joined_at, 'done', pg.done, 'avg', pg.avg)
          || case when coalesce(p_cells, false) then jsonb_build_object('cells', coalesce((select jsonb_agg(jsonb_build_object('aid', r.assignment_id,
                 'score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at))
               from public.class_results r join a on a.id = r.assignment_id where r.user_id = pg.user_id), '[]'::jsonb)) else '{}'::jsonb end
          order by pg.pos) from pg), '[]'::jsonb)));
end $$;

-- =================================================================================================================
-- PART 2: the class board
-- =================================================================================================================

-- THE NUMBERS of the board. Change them here, then run the whole file again.
create or replace function public.eduverse_class_board__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'body_max', 1000,       -- longest message, in characters
    'pins_max', 3,          -- pinned messages per class
    'page', 30,             -- messages a page
    'board_max', 3000,      -- messages kept per class (the teacher deletes old ones to make room)
    'poll_q_max', 200,      -- longest poll question
    'poll_opt_max', 80,     -- longest poll choice
    'poll_opts_min', 2, 'poll_opts_max', 6,
    'poll_days_max', 60,    -- a poll can stay open this many days at most when it has a closing time
    'send_hour', 30,        -- messages per teacher per hour (all classes together)
    'send_day', 100,        -- messages per teacher per day
    'polls_day', 15,        -- polls per teacher per day
    'edits_hour', 60,       -- edits per teacher per hour
    'pins_hour', 60,        -- pin and unpin per teacher per hour
    'votes_min', 20,        -- votes (and vote changes) per person per minute
    'marks_min', 60         -- stars, hides and "Got it" per person per minute
  )
$$;

create table if not exists public.class_messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,            -- the order of messages; a higher number is a newer message
  class_id uuid not null references public.classes(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  client_key text not null check (char_length(client_key) between 8 and 64),  -- the key of one send: the same key is the same message
  poll jsonb,                                         -- null, or {"q": "question", "options": ["a", "b"], "multi": false}
  poll_closes_at timestamptz,
  poll_closed_at timestamptz,
  pinned_at timestamptz,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists class_messages_key_idx on public.class_messages (class_id, client_key);
create unique index if not exists class_messages_seq_idx on public.class_messages (class_id, seq);
create index if not exists class_messages_pin_idx on public.class_messages (class_id) where pinned_at is not null;

-- One row per choice a student ticked (a poll with several choices gives several rows).
create table if not exists public.class_message_votes (
  message_id uuid not null references public.class_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice smallint not null check (choice between 0 and 5),
  at timestamptz not null default now(),
  primary key (message_id, user_id, choice)
);
create index if not exists class_message_votes_user_idx on public.class_message_votes (user_id);

-- What one person did with one message: a star, "hide for me", "Got it". Private to that person.
create table if not exists public.class_message_marks (
  message_id uuid not null references public.class_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  starred boolean not null default false,
  hidden boolean not null default false,
  got_at timestamptz,
  primary key (message_id, user_id)
);
create index if not exists class_message_marks_user_idx on public.class_message_marks (user_id);

-- How far each student has read the board of a class.
create table if not exists public.class_board_reads (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seq bigint not null default 0,
  at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_board_reads_seq_idx on public.class_board_reads (class_id, last_seq);

-- A number per class that goes up whenever the teacher changes the board (the website asks for it to know when to refresh).
create table if not exists public.class_board_state (
  class_id uuid primary key references public.classes(id) on delete cascade,
  rev bigint not null default 0
);

-- A short diary for the limits ("30 messages an hour") and for the send keys. Old lines are removed as people use the board.
create table if not exists public.class_board_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) <= 12),
  key text not null default '' check (char_length(key) <= 120),
  at timestamptz not null default now()
);
create index if not exists class_board_log_idx on public.class_board_log (user_id, kind, at desc);
create index if not exists class_board_log_at_idx on public.class_board_log (at);

alter table public.class_messages enable row level security;
alter table public.class_message_votes enable row level security;
alter table public.class_message_marks enable row level security;
alter table public.class_board_reads enable row level security;
alter table public.class_board_state enable row level security;
alter table public.class_board_log enable row level security;
revoke all on public.class_messages, public.class_message_votes, public.class_message_marks, public.class_board_reads,
  public.class_board_state, public.class_board_log from anon, authenticated;

-- ---------------------------------------------------------------- small helpers (internal)

-- A student left or was removed: their votes, stars, marks and reading place for that class go at once.
create or replace function public.eduverse_class__member_gone()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.class_message_votes v using public.class_messages m
   where m.class_id = old.class_id and v.message_id = m.id and v.user_id = old.user_id;
  delete from public.class_message_marks k using public.class_messages m
   where m.class_id = old.class_id and k.message_id = m.id and k.user_id = old.user_id;
  delete from public.class_board_reads where class_id = old.class_id and user_id = old.user_id;
  return old;
end $$;
drop trigger if exists class_members_board_gone on public.class_members;
create trigger class_members_board_gone after delete on public.class_members
  for each row execute function public.eduverse_class__member_gone();

-- Who the signed-in person is in this class: 'teacher' (it is their class and they are a verified educator) or
-- 'student' (a member). Anyone else gets "not found": the same words whether the class exists or not.
create or replace function public.eduverse_class__role(p_class uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then
    perform public.eduverse_class_need_teacher();
    return 'teacher';
  end if;
  if exists (select 1 from public.class_members where class_id = p_class and user_id = auth.uid()) then return 'student'; end if;
  raise exception 'That class was not found.';
end $$;

-- Several lines of text: line breaks kept, other control characters and invisible characters removed, spaces at the
-- ends of lines and more than one empty line in a row removed.
create or replace function public.eduverse_class_block(p text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
           replace(replace(coalesce(p, ''), E'\r\n', E'\n'), E'\r', E'\n'),
           '[\x01-\x09\x0B-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]', ' ', 'g'),
           ' +\n', E'\n', 'g'), '\n +\n', E'\n\n', 'g'), '\n{3,}', E'\n\n', 'g'), E' \n') $$;

-- Counts one action in the diary and refuses when there were too many. Internal.
create or replace function public.eduverse_class__limit(p_kind text, p_max integer, p_within interval, p_error text, p_key text default '')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.class_board_log where user_id = auth.uid() and kind = p_kind and at > now() - p_within) >= p_max then
    raise exception '%', p_error; end if;
  insert into public.class_board_log (user_id, kind, key) values (auth.uid(), p_kind, coalesce(p_key, ''));
end $$;

create or replace function public.eduverse_class__bump(p_class uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.class_board_state (class_id, rev) values (p_class, 1)
  on conflict (class_id) do update set rev = public.class_board_state.rev + 1 $$;

-- How many messages a student has not seen yet in one class (only messages sent after they joined). Internal.
create or replace function public.eduverse_class__unread(p_class uuid, p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.class_messages m
   where m.class_id = p_class
     and m.seq > coalesce((select r.last_seq from public.class_board_reads r where r.class_id = p_class and r.user_id = p_user), 0)
     and m.created_at > coalesce((select k.joined_at from public.class_members k where k.class_id = p_class and k.user_id = p_user), 'infinity'::timestamptz) $$;

-- One message as the signed-in person may see it. Poll totals are given to the teacher, to a student who has voted and
-- to everyone once the poll is closed. "seen" and "got it" numbers are given to the teacher only. Internal.
create or replace function public.eduverse_class__msg(m public.class_messages, p_role text, p_members integer, p_last bigint, p_joined timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare k public.class_message_marks%rowtype; o jsonb; v_poll jsonb; v_mine jsonb; v_closed boolean; v_voters integer; v_n integer;
begin
  select * into k from public.class_message_marks where message_id = m.id and user_id = auth.uid();
  o := jsonb_build_object('id', m.id, 'seq', m.seq, 'body', m.body, 'at', m.created_at, 'edited_at', m.edited_at,
    'pinned', m.pinned_at is not null, 'starred', coalesce(k.starred, false), 'hidden', coalesce(k.hidden, false),
    'got', k.got_at is not null,
    'is_new', p_role = 'student' and m.seq > coalesce(p_last, 0) and p_joined is not null and m.created_at > p_joined);
  if m.poll is not null then
    v_n := jsonb_array_length(m.poll -> 'options');
    v_closed := m.poll_closed_at is not null or (m.poll_closes_at is not null and m.poll_closes_at <= now());
    select coalesce(jsonb_agg(v.choice order by v.choice), '[]'::jsonb) into v_mine
      from public.class_message_votes v where v.message_id = m.id and v.user_id = auth.uid();
    v_poll := jsonb_build_object('q', m.poll ->> 'q', 'options', m.poll -> 'options', 'multi', coalesce((m.poll ->> 'multi')::boolean, false),
      'closes_at', m.poll_closes_at, 'closed', v_closed, 'mine', v_mine);
    if p_role = 'teacher' or v_closed or jsonb_array_length(v_mine) > 0 then
      select count(distinct v.user_id) into v_voters from public.class_message_votes v where v.message_id = m.id;
      v_poll := v_poll || jsonb_build_object('voters', v_voters, 'counts',
        (select jsonb_agg(coalesce(c.n, 0) order by g.i) from generate_series(0, v_n - 1) g(i)
           left join (select v.choice, count(*) as n from public.class_message_votes v where v.message_id = m.id group by v.choice) c on c.choice = g.i));
      if p_role = 'teacher' then v_poll := v_poll || jsonb_build_object('members', p_members, 'waiting', greatest(p_members - v_voters, 0)); end if;
    end if;
    o := o || jsonb_build_object('poll', v_poll);
  end if;
  if p_role = 'teacher' then
    o := o || jsonb_build_object('key', m.client_key, 'stats', jsonb_build_object('members', p_members,
      'seen', (select count(*) from public.class_board_reads r where r.class_id = m.class_id and r.last_seq >= m.seq),
      'got', (select count(*) from public.class_message_marks g where g.message_id = m.id and g.got_at is not null)));
  end if;
  return o;
end $$;

-- The same, for the functions that change one message and give it back.
create or replace function public.eduverse_class__msg_now(p_message uuid, p_role text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.eduverse_class__msg(m, p_role, (select count(*)::integer from public.class_members k where k.class_id = m.class_id),
           case when p_role = 'student' then (select r.last_seq from public.class_board_reads r where r.class_id = m.class_id and r.user_id = auth.uid()) end,
           case when p_role = 'student' then (select k.joined_at from public.class_members k where k.class_id = m.class_id and k.user_id = auth.uid()) end)
    from public.class_messages m where m.id = p_message $$;

-- The board carries a teacher's own words to students, so it only works when the word check is there
-- (public.eduverse_text_ok, from the "My tests" step in paste-in-order file 1). Internal.
create or replace function public.eduverse_class__need_word_check()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if to_regprocedure('public.eduverse_text_ok(text)') is null then
    raise exception 'The class board cannot take messages yet: the word check is not set up. Please tell the site owner.'; end if;
end $$;

-- Checks one message text and gives it back cleaned. Internal.
create or replace function public.eduverse_class__body(p_body text, p_has_poll boolean)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text := public.eduverse_class_block(p_body); v_max integer := (public.eduverse_class_board__cfg() ->> 'body_max')::integer;
begin
  perform public.eduverse_class__need_word_check();
  if v = '' and not coalesce(p_has_poll, false) then raise exception 'Write a message first.'; end if;
  if char_length(v) > v_max then raise exception 'Your message is too long. It can have up to % characters.', to_char(v_max, 'FM999,999'); end if;
  if v <> '' and not public.eduverse_class_text_ok(v, false) then
    raise exception 'Your message has something that is not allowed on EduVerse. Please change it.'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------- reading the board

-- One page of the board (newest first). p_before: give messages older than this "seq" (for "Show older").
-- p_filter: 'all', 'starred', 'polls' or 'hidden' (my own stars and hides). The first page of 'all' also carries the
-- pinned messages, which are not repeated in the list under them.
create or replace function public.eduverse_class_board(p_class uuid, p_before bigint default null, p_filter text default 'all', p_limit integer default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.eduverse_class__role(p_class); cfg jsonb := public.eduverse_class_board__cfg();
        c public.classes%rowtype; v_members integer; v_last bigint; v_joined timestamptz;
        v_f text := case when p_filter in ('starred', 'polls', 'hidden') then p_filter else 'all' end;
        v_lim integer := least(greatest(coalesce(p_limit, (cfg ->> 'page')::integer), 1), 60);
        v_list jsonb; v_more boolean; v_pinned jsonb := '[]'::jsonb; v_star integer; v_hid integer;
begin
  select * into c from public.classes where id = p_class;
  select count(*) into v_members from public.class_members where class_id = p_class;
  if v_role = 'student' then
    select k.joined_at into v_joined from public.class_members k where k.class_id = p_class and k.user_id = auth.uid();
    select coalesce((select r.last_seq from public.class_board_reads r where r.class_id = p_class and r.user_id = auth.uid()), 0) into v_last;
  end if;
  with x as (select m.id, m.seq from public.class_messages m
              left join public.class_message_marks k on k.message_id = m.id and k.user_id = auth.uid()
             where m.class_id = p_class and (p_before is null or m.seq < p_before)
               and case v_f when 'hidden' then coalesce(k.hidden, false)
                            when 'starred' then coalesce(k.starred, false) and not coalesce(k.hidden, false)
                            when 'polls' then m.poll is not null and not coalesce(k.hidden, false)
                            else m.pinned_at is null and not coalesce(k.hidden, false) end
             order by m.seq desc limit v_lim + 1),
       y as (select x.id from x order by x.seq desc limit v_lim)
  select coalesce((select jsonb_agg(public.eduverse_class__msg(m, v_role, v_members, v_last, v_joined) order by m.seq desc)
                     from y join public.class_messages m on m.id = y.id), '[]'::jsonb),
         (select count(*) from x) > v_lim
    into v_list, v_more;
  if p_before is null and v_f = 'all' then
    select coalesce(jsonb_agg(public.eduverse_class__msg(m, v_role, v_members, v_last, v_joined) order by m.pinned_at desc, m.seq desc), '[]'::jsonb) into v_pinned
      from public.class_messages m
     where m.class_id = p_class and m.pinned_at is not null
       and not exists (select 1 from public.class_message_marks k where k.message_id = m.id and k.user_id = auth.uid() and k.hidden);
  end if;
  select count(*) filter (where k.starred and not k.hidden), count(*) filter (where k.hidden) into v_star, v_hid
    from public.class_message_marks k join public.class_messages m on m.id = k.message_id
   where k.user_id = auth.uid() and m.class_id = p_class;
  return jsonb_build_object(
    'role', v_role,
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'archived', c.archived, 'students', v_members)
      || case when v_role = 'student' then jsonb_build_object('teacher', coalesce(nullif(left(btrim(regexp_replace(coalesce(
           (select tp.full_name from public.profiles tp where tp.id = c.owner_id), ''), '[[:cntrl:]]', ' ', 'g')), 40), ''), 'Your teacher')) else '{}'::jsonb end,
    'filter', v_f,
    'rev', coalesce((select s.rev from public.class_board_state s where s.class_id = p_class), 0),
    'top', coalesce((select max(m.seq) from public.class_messages m where m.class_id = p_class), 0),
    'total', (select count(*) from public.class_messages m where m.class_id = p_class),
    'last_read', coalesce(v_last, 0),
    'unread', case when v_role = 'student' then public.eduverse_class__unread(p_class, auth.uid()) else 0 end,
    'starred_n', v_star, 'hidden_n', v_hid,
    'pinned', v_pinned, 'messages', v_list, 'more', v_more,
    'limits', jsonb_build_object('body_max', cfg -> 'body_max', 'pins_max', cfg -> 'pins_max', 'page', cfg -> 'page',
      'poll_q_max', cfg -> 'poll_q_max', 'poll_opt_max', cfg -> 'poll_opt_max', 'poll_opts_min', cfg -> 'poll_opts_min', 'poll_opts_max', cfg -> 'poll_opts_max',
      'poll_days_max', cfg -> 'poll_days_max', 'board_max', cfg -> 'board_max'));
end $$;

-- "Anything new?" A very small answer: the board's change number, my unread count and whether the class is archived.
create or replace function public.eduverse_class_board_check(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.eduverse_class__role(p_class);
begin
  return jsonb_build_object(
    'rev', coalesce((select s.rev from public.class_board_state s where s.class_id = p_class), 0),
    'top', coalesce((select max(m.seq) from public.class_messages m where m.class_id = p_class), 0),
    'archived', (select c.archived from public.classes c where c.id = p_class),
    'unread', case when v_role = 'student' then public.eduverse_class__unread(p_class, auth.uid()) else 0 end);
end $$;

-- My unread count in every class I am a student in (for the numbers on the class cards and in the menu).
create or replace function public.eduverse_class_unread()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.class_id, 'unread', public.eduverse_class__unread(k.class_id, auth.uid())) order by k.joined_at)
    from public.class_members k join public.classes c on c.id = k.class_id and not c.archived
   where k.user_id = auth.uid()), '[]'::jsonb);
end $$;

-- "I have read the board up to here." Only ever moves forward. Students only (a teacher has nothing unread).
create or replace function public.eduverse_class_board_read(p_class uuid, p_seq bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_top bigint; v_seq bigint;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then return jsonb_build_object('unread', 0); end if;
  perform 1 from public.class_members where class_id = p_class and user_id = auth.uid() for key share;
  if not found then raise exception 'That class was not found.'; end if;
  select coalesce(max(m.seq), 0) into v_top from public.class_messages m where m.class_id = p_class;
  v_seq := least(greatest(coalesce(p_seq, 0), 0), v_top);
  if v_seq > 0 then
    insert into public.class_board_reads as r (class_id, user_id, last_seq) values (p_class, auth.uid(), v_seq)
    on conflict (class_id, user_id) do update set last_seq = excluded.last_seq, at = now() where r.last_seq < excluded.last_seq;
  end if;
  return jsonb_build_object('unread', public.eduverse_class__unread(p_class, auth.uid()));
end $$;

-- ---------------------------------------------------------------- the teacher writes

-- Send a message to the class. p_key is made by the website for this one send: sending the same key again (a double
-- tap, a slow network, "try again") never makes a second message, it gives back the first one.
-- p_poll (optional): {"q": "question", "options": ["a", "b", ...], "multi": false, "closes_at": "2027-01-31T10:00:00Z" or null}
create or replace function public.eduverse_class_board_send(p_class uuid, p_body text, p_key text, p_poll jsonb default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cfg jsonb := public.eduverse_class_board__cfg(); c public.classes%rowtype; m public.class_messages%rowtype;
        v_key text := btrim(coalesce(p_key, '')); v_body text; v_poll jsonb; v_q text; v_opts text[]; v_n integer; v_multi boolean := false;
        v_closes timestamptz; v_has_poll boolean := p_poll is not null and jsonb_typeof(p_poll) = 'object';
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  if v_key !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'That message could not be sent. Please try again.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-board-' || p_class::text));
  -- the same send again: answer with the message that is already there
  select * into m from public.class_messages where class_id = p_class and client_key = v_key;
  if m.id is not null then
    return jsonb_build_object('id', m.id, 'again', true, 'message', public.eduverse_class__msg_now(m.id, 'teacher'));
  end if;
  if exists (select 1 from public.class_board_log where user_id = auth.uid() and kind = 'send' and key = p_class::text || ':' || v_key) then
    return jsonb_build_object('id', null, 'again', true, 'gone', true);   -- it was sent, then deleted
  end if;
  if c.archived then raise exception 'This class is archived, so its board is read only. Restore the class to send a message.'; end if;
  perform public.eduverse_class__need_word_check();

  if v_has_poll then
    v_q := public.eduverse_class_line(p_poll ->> 'q', 4000);
    if v_q = '' then raise exception 'Write the question for your poll.'; end if;
    if char_length(v_q) > (cfg ->> 'poll_q_max')::integer then raise exception 'Your poll question is too long. It can have up to % characters.', cfg ->> 'poll_q_max'; end if;
    if jsonb_typeof(p_poll -> 'options') is distinct from 'array' or jsonb_array_length(p_poll -> 'options') > 20 then
      raise exception 'A poll needs % to % choices.', cfg ->> 'poll_opts_min', cfg ->> 'poll_opts_max'; end if;
    select array_agg(t.o order by t.ord) into v_opts
      from (select public.eduverse_class_line(e.value, 4000) as o, e.ord from jsonb_array_elements_text(p_poll -> 'options') with ordinality e(value, ord)) t
     where t.o <> '';
    v_n := coalesce(array_length(v_opts, 1), 0);
    if v_n < (cfg ->> 'poll_opts_min')::integer or v_n > (cfg ->> 'poll_opts_max')::integer then
      raise exception 'A poll needs % to % choices.', cfg ->> 'poll_opts_min', cfg ->> 'poll_opts_max'; end if;
    if exists (select 1 from unnest(v_opts) o where char_length(o) > (cfg ->> 'poll_opt_max')::integer) then
      raise exception 'A poll choice is too long. Each one can have up to % characters.', cfg ->> 'poll_opt_max'; end if;
    if (select count(distinct lower(o)) from unnest(v_opts) o) < v_n then raise exception 'Two choices of your poll are the same. Please change one.'; end if;
    if not public.eduverse_class_text_ok(v_q, false) or exists (select 1 from unnest(v_opts) o where not public.eduverse_class_text_ok(o, false)) then
      raise exception 'Your poll has something that is not allowed on EduVerse. Please change it.'; end if;
    v_multi := coalesce(p_poll -> 'multi' = 'true'::jsonb, false);
    if coalesce(p_poll ->> 'closes_at', '') <> '' then
      begin v_closes := (p_poll ->> 'closes_at')::timestamptz;
      exception when others then raise exception 'The closing time of your poll was not understood. Please choose it again.'; end;
      if v_closes < now() + interval '4 minutes' then raise exception 'Choose a closing time at least 5 minutes from now.'; end if;
      if v_closes > now() + make_interval(days => (cfg ->> 'poll_days_max')::integer) then
        raise exception 'A poll can stay open for up to % days.', cfg ->> 'poll_days_max'; end if;
    end if;
    v_poll := jsonb_build_object('q', v_q, 'options', to_jsonb(v_opts), 'multi', v_multi);
  end if;
  v_body := public.eduverse_class__body(p_body, v_has_poll);

  if (select count(*) from public.class_messages where class_id = p_class) >= (cfg ->> 'board_max')::integer then
    raise exception 'This board is full (% messages). Delete some old messages first.', to_char((cfg ->> 'board_max')::integer, 'FM999,999'); end if;
  if (select count(*) from public.class_board_log where user_id = auth.uid() and kind = 'send' and at > now() - interval '1 day') >= (cfg ->> 'send_day')::integer then
    raise exception 'You have sent % messages today, which is the most allowed in a day. Please send more tomorrow.', cfg ->> 'send_day'; end if;
  if v_has_poll then
    perform public.eduverse_class__limit('poll', (cfg ->> 'polls_day')::integer, interval '1 day',
      'You have made ' || (cfg ->> 'polls_day') || ' polls today, which is the most allowed in a day. You can still send a message without a poll.');
  end if;
  perform public.eduverse_class__limit('send', (cfg ->> 'send_hour')::integer, interval '1 hour',
    'You have sent a lot of messages in the last hour. Please wait a little before sending more.', p_class::text || ':' || v_key);
  delete from public.class_board_log where at < now() - interval '2 days';

  insert into public.class_messages (class_id, author_id, body, client_key, poll, poll_closes_at)
    values (p_class, auth.uid(), v_body, v_key, v_poll, v_closes) returning * into m;
  perform public.eduverse_class__bump(p_class);
  return jsonb_build_object('id', m.id, 'again', false, 'message', public.eduverse_class__msg_now(m.id, 'teacher'));
end $$;

-- The teacher's own message with this id, locked for a change. Raises when it is not theirs or is gone. Internal.
create or replace function public.eduverse_class__own_message(p_message uuid, p_need_open boolean)
returns public.class_messages language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_class uuid; v_arch boolean;
begin
  perform public.eduverse_class_need_teacher();
  select x.class_id, c.archived into v_class, v_arch from public.class_messages x join public.classes c on c.id = x.class_id
   where x.id = p_message and c.owner_id = auth.uid();
  if v_class is null then raise exception 'That message was not found. It may have been deleted.'; end if;
  if p_need_open and v_arch then raise exception 'This class is archived, so its board is read only. Restore the class to change it.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-board-' || v_class::text));
  select * into m from public.class_messages where id = p_message for update;
  if m.id is null then raise exception 'That message was not found. It may have been deleted.'; end if;
  return m;
end $$;

-- Change the text of a message. Everyone then sees "edited". (The poll of a message cannot be changed: delete the
-- message and send a new one.)
create or replace function public.eduverse_class_board_edit(p_message uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true); v_body text;
begin
  v_body := public.eduverse_class__body(p_body, m.poll is not null);
  if v_body is distinct from m.body then
    perform public.eduverse_class__limit('edit', (public.eduverse_class_board__cfg() ->> 'edits_hour')::integer, interval '1 hour',
      'You have edited a lot of messages in the last hour. Please wait a little.');
    update public.class_messages set body = v_body, edited_at = now() where id = m.id;
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- Delete a message for everyone. Its votes, stars and "Got it" marks go with it. Deleting twice is fine.
create or replace function public.eduverse_class_board_delete(p_message uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_class uuid;
begin
  perform public.eduverse_class_need_teacher();
  select x.class_id into v_class from public.class_messages x join public.classes c on c.id = x.class_id
   where x.id = p_message and c.owner_id = auth.uid();
  if v_class is null then return jsonb_build_object('deleted', false); end if;   -- already gone (or never yours): nothing to do
  perform pg_advisory_xact_lock(hashtext('class-board-' || v_class::text));
  delete from public.class_messages where id = p_message;
  perform public.eduverse_class__bump(v_class);
  return jsonb_build_object('deleted', true);
end $$;

-- Pin a message to the top of the board for everyone, or take the pin off.
create or replace function public.eduverse_class_board_pin(p_message uuid, p_on boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true); cfg jsonb := public.eduverse_class_board__cfg();
        v_on boolean := coalesce(p_on, true);
begin
  if v_on is distinct from (m.pinned_at is not null) then
    if v_on and (select count(*) from public.class_messages where class_id = m.class_id and pinned_at is not null) >= (cfg ->> 'pins_max')::integer then
      raise exception 'You can pin up to % messages. Take the pin off one first.', cfg ->> 'pins_max'; end if;
    perform public.eduverse_class__limit('pin', (cfg ->> 'pins_hour')::integer, interval '1 hour', 'You have pinned and unpinned a lot in the last hour. Please wait a little.');
    update public.class_messages set pinned_at = case when v_on then now() end where id = m.id;
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- Close the poll of a message now. Nobody can vote or change a vote after that; everyone then sees the totals.
create or replace function public.eduverse_class_poll_close(p_message uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true);
begin
  if m.poll is null then raise exception 'That message has no poll.'; end if;
  if m.poll_closed_at is null then
    update public.class_messages set poll_closed_at = clock_timestamp() where id = m.id;   -- the real moment: after every vote that was on its way
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- ---------------------------------------------------------------- everyone in the class takes part

-- Vote in a poll, or change my vote (the new choices replace the old ones). p_choices: the numbers of the choices,
-- starting at 0. One number for a one-choice poll, one or more for a poll with several choices.
create or replace function public.eduverse_class_poll_vote(p_message uuid, p_choices integer[])
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_ch integer[]; v_n integer; v_arch boolean; v_in boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  -- the message stays as it is until this vote is saved (a "close poll" or a delete waits, or is seen here)
  select * into m from public.class_messages where id = p_message for share;
  if m.id is not null then
    perform 1 from public.class_members where class_id = m.class_id and user_id = auth.uid() for key share;
    v_in := found;
    if not v_in and exists (select 1 from public.classes where id = m.class_id and owner_id = auth.uid()) then
      raise exception 'Teachers do not vote in their own poll. You see the totals as the votes come in.'; end if;
  end if;
  if not v_in then raise exception 'That message was not found. It may have been deleted.'; end if;
  select c.archived into v_arch from public.classes c where c.id = m.class_id;
  if v_arch then raise exception 'This class is archived, so voting is closed.'; end if;
  if m.poll is null then raise exception 'That message has no poll.'; end if;
  if m.poll_closed_at is not null or (m.poll_closes_at is not null and m.poll_closes_at <= now()) then raise exception 'This poll is closed.'; end if;
  v_n := jsonb_array_length(m.poll -> 'options');
  select array_agg(distinct x order by x) into v_ch from unnest(coalesce(p_choices, '{}'::integer[])) x where x is not null;
  if v_ch is null then raise exception 'Choose an answer first.'; end if;
  if exists (select 1 from unnest(v_ch) x where x < 0 or x >= v_n) then raise exception 'That choice is not in this poll.'; end if;
  if not coalesce((m.poll ->> 'multi')::boolean, false) and array_length(v_ch, 1) > 1 then raise exception 'Choose one answer only.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-vote-' || p_message::text || auth.uid()::text));
  perform public.eduverse_class__limit('vote', (public.eduverse_class_board__cfg() ->> 'votes_min')::integer, interval '1 minute',
    'You are changing your vote very fast. Please wait a moment.');
  delete from public.class_board_log where user_id = auth.uid() and kind in ('vote', 'mark') and at < now() - interval '10 minutes';
  delete from public.class_message_votes where message_id = m.id and user_id = auth.uid() and choice <> all (v_ch);
  insert into public.class_message_votes (message_id, user_id, choice) select m.id, auth.uid(), x from unnest(v_ch) x
    on conflict do nothing;
  return public.eduverse_class__msg_now(m.id, 'student');
end $$;

-- A star, "hide for me" or "Got it" on one message. Leave a value out (null) to keep it as it is.
-- Stars and hides are private. "Got it" is for students; the teacher sees how many, never who.
create or replace function public.eduverse_class_board_mark(p_message uuid, p_star boolean default null, p_hide boolean default null, p_got boolean default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_role text := 'student'; v_got boolean := p_got; v_arch boolean; v_in boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into m from public.class_messages where id = p_message for key share;
  if m.id is not null then
    if exists (select 1 from public.classes where id = m.class_id and owner_id = auth.uid()) then
      perform public.eduverse_class_need_teacher(); v_role := 'teacher'; v_got := null; v_in := true;
    else
      perform 1 from public.class_members where class_id = m.class_id and user_id = auth.uid() for key share;
      v_in := found;
    end if;
  end if;
  if not v_in then raise exception 'That message was not found. It may have been deleted.'; end if;
  if v_got is not null then
    select c.archived into v_arch from public.classes c where c.id = m.class_id;
    if v_arch then raise exception 'This class is archived, so its board is read only.'; end if;
  end if;
  if p_star is null and p_hide is null and v_got is null then return public.eduverse_class__msg_now(m.id, v_role); end if;
  perform public.eduverse_class__limit('mark', (public.eduverse_class_board__cfg() ->> 'marks_min')::integer, interval '1 minute',
    'That was a lot of taps. Please wait a moment.');
  delete from public.class_board_log where user_id = auth.uid() and kind in ('vote', 'mark') and at < now() - interval '10 minutes';
  insert into public.class_message_marks as k (message_id, user_id, starred, hidden, got_at)
    values (m.id, auth.uid(), coalesce(p_star, false), coalesce(p_hide, false), case when v_got then now() end)
  on conflict (message_id, user_id) do update set
    starred = coalesce(p_star, k.starred), hidden = coalesce(p_hide, k.hidden),
    got_at = case when v_got is null then k.got_at when v_got then coalesce(k.got_at, now()) else null end;
  delete from public.class_message_marks where message_id = m.id and user_id = auth.uid() and not starred and not hidden and got_at is null;
  return public.eduverse_class__msg_now(m.id, v_role);
end $$;

-- ---------------------------------------------------------------- permissions

revoke execute on function
  public.eduverse_class_members_max(), public.eduverse_class_join(text),
  public.eduverse_class__names(uuid), public.eduverse_class__stats(uuid), public.eduverse_class_overview(uuid),
  public.eduverse_class_students(uuid, integer, integer, text, text, boolean),
  public.eduverse_class_board__cfg(), public.eduverse_class__member_gone(), public.eduverse_class__role(uuid), public.eduverse_class_block(text),
  public.eduverse_class__limit(text, integer, interval, text, text), public.eduverse_class__bump(uuid), public.eduverse_class__unread(uuid, uuid),
  public.eduverse_class__msg(public.class_messages, text, integer, bigint, timestamptz), public.eduverse_class__msg_now(uuid, text),
  public.eduverse_class__body(text, boolean), public.eduverse_class__own_message(uuid, boolean), public.eduverse_class__need_word_check(),
  public.eduverse_class_board(uuid, bigint, text, integer), public.eduverse_class_board_check(uuid), public.eduverse_class_unread(),
  public.eduverse_class_board_read(uuid, bigint), public.eduverse_class_board_send(uuid, text, text, jsonb),
  public.eduverse_class_board_edit(uuid, text), public.eduverse_class_board_delete(uuid), public.eduverse_class_board_pin(uuid, boolean),
  public.eduverse_class_poll_close(uuid), public.eduverse_class_poll_vote(uuid, integer[]),
  public.eduverse_class_board_mark(uuid, boolean, boolean, boolean) from public, anon;
-- the helpers stay internal; only the functions granted below are called by the website
revoke execute on function
  public.eduverse_class_members_max(), public.eduverse_class__names(uuid), public.eduverse_class__stats(uuid),
  public.eduverse_class_board__cfg(), public.eduverse_class__member_gone(), public.eduverse_class__role(uuid), public.eduverse_class_block(text),
  public.eduverse_class__limit(text, integer, interval, text, text), public.eduverse_class__bump(uuid), public.eduverse_class__unread(uuid, uuid),
  public.eduverse_class__msg(public.class_messages, text, integer, bigint, timestamptz), public.eduverse_class__msg_now(uuid, text),
  public.eduverse_class__body(text, boolean), public.eduverse_class__own_message(uuid, boolean), public.eduverse_class__need_word_check() from authenticated;
grant execute on function
  public.eduverse_class_join(text), public.eduverse_class_overview(uuid),
  public.eduverse_class_students(uuid, integer, integer, text, text, boolean),
  public.eduverse_class_board(uuid, bigint, text, integer), public.eduverse_class_board_check(uuid), public.eduverse_class_unread(),
  public.eduverse_class_board_read(uuid, bigint), public.eduverse_class_board_send(uuid, text, text, jsonb),
  public.eduverse_class_board_edit(uuid, text), public.eduverse_class_board_delete(uuid), public.eduverse_class_board_pin(uuid, boolean),
  public.eduverse_class_poll_close(uuid), public.eduverse_class_poll_vote(uuid, integer[]),
  public.eduverse_class_board_mark(uuid, boolean, boolean, boolean) to authenticated;

notify pgrst, 'reload schema';
