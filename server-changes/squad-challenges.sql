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
