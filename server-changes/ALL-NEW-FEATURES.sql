-- EduVerse: ALL new server features in ONE file (squads, squad challenges, My tests & community library, teacher classes, 1v1 duels).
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
