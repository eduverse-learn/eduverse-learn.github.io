-- EduVerse Labs: Lab Pass and teacher-made experiments.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- The labs work without this file. It adds two things: giving a student a Lab Pass, and letting verified
-- educators publish their own experiments to students.

-- ---------- 1. Lab Pass ----------
create table if not exists public.lab_passes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz not null,
  kind text not null default 'month',
  given_at timestamptz not null default now()
);
alter table public.lab_passes enable row level security;
revoke all on public.lab_passes from anon, authenticated;

alter table public.lab_passes add column if not exists subject text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'lab_passes_kind_ok') then
    update public.lab_passes set kind = 'month' where kind not in ('subject', 'month', 'monthplus', 'season', 'annual');
    alter table public.lab_passes add constraint lab_passes_kind_ok check (kind in ('subject', 'month', 'monthplus', 'season', 'annual'));
  end if;
end $$;

-- The signed-in student's Labs plan: { until, kind, subject }, or null when there is none or it has ended.
drop function if exists public.eduverse_my_lab();
create function public.eduverse_my_lab()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('until', p.until, 'kind', p.kind, 'subject', p.subject)
    from public.lab_passes p where p.user_id = auth.uid() and p.until > now();
$$;
revoke all on function public.eduverse_my_lab() from public, anon;
grant execute on function public.eduverse_my_lab() to authenticated;

-- Give (or extend) a Labs plan. The owner can call it from the owner site, or run it here in the SQL Editor.
-- Kinds: 'subject' (one subject, permanent: also give 'physics', 'chemistry', 'biology' or 'cs'),
--        'month' ($5), 'monthplus' ($7, with experiments), 'season' ($10, 120 days), 'annual' ($15).
--   select public.eduverse_owner_gift_lab('student@example.com', 30, 'month');
--   select public.eduverse_owner_gift_lab('student@example.com', 30, 'monthplus');
--   select public.eduverse_owner_gift_lab('student@example.com', 120, 'season');
--   select public.eduverse_owner_gift_lab('student@example.com', 365, 'annual');
--   select public.eduverse_owner_gift_lab('student@example.com', 1, 'subject', 'physics');   -- permanent
--   select public.eduverse_owner_gift_lab('student@example.com', 0);                          -- take the plan away
drop function if exists public.eduverse_owner_gift_lab(text, integer);
create or replace function public.eduverse_owner_gift_lab(p_email text, p_days integer, p_kind text default 'month', p_subject text default '')
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_until timestamptz; v_kind text := lower(btrim(coalesce(p_kind, 'month'))); v_sub text := lower(btrim(coalesce(p_subject, '')));
begin
  -- From the website only the owner may do this. In the SQL Editor there is no signed-in user, and that is allowed.
  if auth.uid() is not null and not public.eduverse_is_owner() then raise exception 'Owner only'; end if;
  if p_days is null or p_days < 0 or p_days > 1100 then raise exception 'Days must be from 0 to 1100'; end if;
  if v_kind not in ('subject', 'month', 'monthplus', 'season', 'annual') then raise exception 'Unknown plan'; end if;
  if v_kind = 'subject' and v_sub not in ('physics', 'chemistry', 'biology', 'cs') then raise exception 'Choose the subject: physics, chemistry, biology or cs'; end if;
  select u.id into v_id from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_id is null then raise exception 'No account uses that email'; end if;
  if p_days = 0 then delete from public.lab_passes where user_id = v_id; return 'Labs plan removed'; end if;
  if v_kind = 'subject' then v_until := now() + interval '100 years';
  else v_until := greatest(coalesce((select until from public.lab_passes where user_id = v_id and kind <> 'subject'), now()), now()) + make_interval(days => p_days);
  end if;
  insert into public.lab_passes (user_id, until, kind, subject) values (v_id, v_until, v_kind, case when v_kind = 'subject' then v_sub else '' end)
    on conflict (user_id) do update set until = excluded.until, kind = excluded.kind, subject = excluded.subject, given_at = now();
  return case when v_kind = 'subject' then 'Permanent access for ' || v_sub else 'Labs plan (' || v_kind || ') active until ' || to_char(v_until, 'DD Mon YYYY') end;
end $$;
revoke all on function public.eduverse_owner_gift_lab(text, integer, text, text) from public, anon;
grant execute on function public.eduverse_owner_gift_lab(text, integer, text, text) to authenticated;

-- ---------- 2. Teacher-made experiments ----------
create table if not exists public.lab_experiments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  level text not null check (level in ('o', 'a')),
  title text not null check (char_length(title) between 3 and 90),
  body jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lab_experiments_subject on public.lab_experiments (subject, level, created_at desc);
alter table public.lab_experiments enable row level security;
revoke all on public.lab_experiments from anon, authenticated;

-- True for the owner and for a verified educator. It reads the same status the site shows.
create or replace function public.eduverse_lab_can_make()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_status text;
begin
  if auth.uid() is null then return false; end if;
  begin
    if public.eduverse_is_owner() then return true; end if;
  exception when others then null; end;
  begin
    select coalesce(to_jsonb(t) ->> 'status', to_jsonb(t) -> 'eduverse_teacher_status' ->> 'status') into v_status
      from public.eduverse_teacher_status() t limit 1;
  exception when others then v_status := null; end;
  return coalesce(v_status = 'approved', false);   -- no request at all is "no", never empty
end $$;
revoke all on function public.eduverse_lab_can_make() from public, anon;
grant execute on function public.eduverse_lab_can_make() to authenticated;

-- Save a new experiment (p_id null) or update one of your own. Returns its id.
create or replace function public.eduverse_lab_save(p_id uuid, p_subject text, p_level text, p_title text, p_body jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_title text := left(btrim(regexp_replace(coalesce(p_title, ''), '[[:cntrl:]]', ' ', 'g')), 90);
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if public.eduverse_lab_can_make() is not true then raise exception 'Only verified educators can publish experiments.'; end if;
  if char_length(v_title) < 3 then raise exception 'Give the experiment a title.'; end if;
  if p_body is null or jsonb_typeof(p_body) <> 'object' or octet_length(p_body::text) > 24000 then raise exception 'The experiment is too long. Shorten the text and try again.'; end if;
  if p_id is null then
    if (select count(*) from public.lab_experiments where owner_id = auth.uid()) >= 60 then raise exception 'You have reached the limit of 60 experiments. Delete one first.'; end if;
    insert into public.lab_experiments (owner_id, subject, level, title, body) values (auth.uid(), p_subject, p_level, v_title, p_body) returning id into v_id;
  else
    update public.lab_experiments set subject = p_subject, level = p_level, title = v_title, body = p_body, updated_at = now()
      where id = p_id and owner_id = auth.uid() returning id into v_id;
    if v_id is null then raise exception 'That experiment was not found.'; end if;
  end if;
  return v_id;
end $$;
revoke all on function public.eduverse_lab_save(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.eduverse_lab_save(uuid, text, text, text, jsonb) to authenticated;

-- The experiments for one subject and level, newest first. "mine" is true for the caller's own.
create or replace function public.eduverse_lab_list(p_subject text, p_level text)
returns table (id uuid, title text, subject text, level text, body jsonb, teacher text, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.id, e.title, e.subject, e.level, e.body,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), 'an EduVerse educator') as teacher,
         e.owner_id = auth.uid() as mine
    from public.lab_experiments e join auth.users u on u.id = e.owner_id
   where auth.uid() is not null and e.subject = p_subject and e.level = p_level
   order by e.created_at desc limit 60;
$$;
revoke all on function public.eduverse_lab_list(text, text) from public, anon;
grant execute on function public.eduverse_lab_list(text, text) to authenticated;

create or replace function public.eduverse_lab_get(p_id uuid)
returns table (id uuid, title text, subject text, level text, body jsonb, teacher text, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.id, e.title, e.subject, e.level, e.body,
         coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), 'an EduVerse educator') as teacher,
         e.owner_id = auth.uid() as mine
    from public.lab_experiments e join auth.users u on u.id = e.owner_id
   where auth.uid() is not null and e.id = p_id;
$$;
revoke all on function public.eduverse_lab_get(uuid) from public, anon;
grant execute on function public.eduverse_lab_get(uuid) to authenticated;

-- Delete one of your own experiments. The owner can delete any.
create or replace function public.eduverse_lab_delete(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  begin v_owner := public.eduverse_is_owner(); exception when others then v_owner := false; end;
  delete from public.lab_experiments where id = p_id and (owner_id = auth.uid() or v_owner);
  return found;
end $$;
revoke all on function public.eduverse_lab_delete(uuid) from public, anon;
grant execute on function public.eduverse_lab_delete(uuid) to authenticated;

notify pgrst, 'reload schema';
