-- EduVerse: ALL new server features in ONE file (squads, squad challenges, My tests & community library, teacher classes, 1v1 duels, ranked duels with friends and ratings).
-- Paste ALL of this into the Supabase SQL Editor and press Run once. Safe to run again.
-- Order inside this file: squads, squad challenges, tests and sheets, teacher classes.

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
declare v_sid uuid; v_id uuid; v_n integer; v_title text := left(btrim(regexp_replace(coalesce(p_title,''), '[[:cntrl:]]', ' ', 'g')), 80);
        v_ref text := left(btrim(coalesce(p_ref,'')), 60);
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select squad_id into v_sid from public.squad_members where user_id = auth.uid();
  if v_sid is null then raise exception 'Join or create a squad first.'; end if;
  if char_length(v_ref) < 1 or char_length(v_title) < 1 then raise exception 'Choose a subject.'; end if;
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
revoke all on function public.eduverse_text_why(text), public.eduverse_text_ok(text), public.eduverse_test_chk(text, text),
  public.eduverse_test_line(text, integer), public.eduverse_test_block(text, integer), public.eduverse_test_is_site_owner(),
  public.eduverse_test_first_name(uuid), public.eduverse_test_save(jsonb), public.eduverse_test_delete(uuid),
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
-- Limits: 10 open classes per teacher, 60 students per class, 30 open assignments per class, 10 classes per student.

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

-- True when the signed-in person is a VERIFIED educator (the same status the website shows; stays true until the owner removes it).
create or replace function public.eduverse_class_is_teacher()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_status text;
begin
  if auth.uid() is null then return false; end if;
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
  if v_n >= 60 then raise exception 'This class is full (60 students).'; end if;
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
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text),
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) from public, anon;
-- the helpers stay internal; only these are called by the website
revoke execute on function public.eduverse_class_is_teacher(), public.eduverse_class_need_teacher(), public.eduverse_class_text_ok(text, boolean),
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text) from authenticated;
grant execute on function
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) to authenticated;

notify pgrst, 'reload schema';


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
        v_n integer; v_code text; v_id uuid; i integer := 0;
begin
  if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' or char_length(v_title) < 1 then raise exception 'Choose a subject.'; end if;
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
  if (select count(*) from public.duels where creator = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You have started 10 duels in the last hour. Take a short break, or ask your friend to start the next one.'; end if;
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
  if (select count(*) from public.duel_players where user_id = auth.uid() and joined_at > now() - interval '1 hour') >= 30 then
    raise exception 'You have joined a lot of duels. Please take a short break.'; end if;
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
    'challenges_hour', 12,    -- invitations one student can send in an hour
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
