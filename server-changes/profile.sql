-- EduVerse: profile pictures and the 7-day name rule. Paste into the Supabase SQL editor and press Run. Safe to run again.
-- Run it BEFORE squad-chat.sql.
--
--   Pictures  a student picks one of EduVerse's drawn pictures. No uploads. It is kept on the account, so it is the
--             same on every device until the student picks another.
--   Names     a name can be changed once every 7 days. The rule is enforced here, so it cannot be skipped from a browser.

do $$ begin
  if to_regprocedure('public.eduverse_text_why(text)') is null then
    raise exception 'Run user-tests.sql first (it has the word check), then run this file again.'; end if;
end $$;

create table if not exists public.user_pictures (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pic text not null check (pic in ('owl', 'fox', 'cat', 'panda', 'penguin', 'frog', 'lion', 'whale', 'rocket', 'planet', 'atom', 'book')),
  at timestamptz not null default now()
);
create table if not exists public.name_changes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  changed_at timestamptz not null default now()
);
alter table public.user_pictures enable row level security;
alter table public.name_changes enable row level security;
revoke all on public.user_pictures, public.name_changes from public, anon, authenticated;

-- ---------------------------------------------------------------- the name rule

-- What is wrong with a name, in words for the student. null = fine.
create or replace function public.eduverse_name__why(p text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text := btrim(coalesce(p, '')); v_ok boolean;
begin
  if char_length(v) < 2 or char_length(v) > 30 then return 'A name has 2 to 30 characters.'; end if;
  if v !~ '^[[:alpha:][:digit:] .''’_-]+$' or v !~ '[[:alpha:]]' then return 'Use letters, numbers and spaces only.'; end if;
  if char_length(regexp_replace(v, '[^0-9]', '', 'g')) > 4 then return 'A name can have at most 4 numbers.'; end if;
  if public.eduverse_text_why(v) is not null then return 'That name is not allowed on EduVerse.'; end if;
  if to_regprocedure('public.eduverse_username_ok(text)') is not null then
    execute 'select public.eduverse_username_ok($1)' into v_ok using v;
    if not coalesce(v_ok, false) then return 'That name is not allowed on EduVerse.'; end if;
  end if;
  return null;
end $$;

-- Every change of the account's name goes through here, however it is made. Too soon or not allowed: the old name stays.
create or replace function public.eduverse_name__guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old text := btrim(coalesce(old.raw_user_meta_data ->> 'full_name', '')); v_new text := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
begin
  if v_old = v_new then return new; end if;
  if v_old = '' then   -- the first name of an account that had none: the same word rule, but no 7 day wait
    if public.eduverse_name__why(v_new) is not null then
      new.raw_user_meta_data := (new.raw_user_meta_data - 'full_name' - 'name')
        || case when old.raw_user_meta_data ? 'name' then jsonb_build_object('name', old.raw_user_meta_data -> 'name') else '{}'::jsonb end;
    end if;
    return new;
  end if;
  if exists (select 1 from public.name_changes c where c.user_id = new.id and c.changed_at > now() - interval '7 days')
     or public.eduverse_name__why(v_new) is not null then
    new.raw_user_meta_data := new.raw_user_meta_data || jsonb_build_object('full_name', v_old)
      || case when old.raw_user_meta_data ? 'name' then jsonb_build_object('name', old.raw_user_meta_data -> 'name') else '{}'::jsonb end;
    return new;
  end if;
  insert into public.name_changes (user_id, changed_at) values (new.id, now()) on conflict (user_id) do update set changed_at = excluded.changed_at;
  return new;
end $$;
drop trigger if exists eduverse_name_guard on auth.users;
create trigger eduverse_name_guard before update of raw_user_meta_data on auth.users
  for each row execute function public.eduverse_name__guard();

-- The copy of the name in public.profiles may only be changed by EduVerse's own functions.
create or replace function public.eduverse_profile__guard()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') and new.full_name is distinct from old.full_name then new.full_name := old.full_name; end if;
  return new;
end $$;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'full_name') then
    drop trigger if exists eduverse_profile_name_guard on public.profiles;
    create trigger eduverse_profile_name_guard before update on public.profiles for each row execute function public.eduverse_profile__guard();
  end if;
end $$;

-- ---------------------------------------------------------------- what the site calls

create or replace function public.eduverse_me()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  return jsonb_build_object(
    'name', (select coalesce(u.raw_user_meta_data ->> 'full_name', '') from auth.users u where u.id = v_me),
    'pic', (select p.pic from public.user_pictures p where p.user_id = v_me),
    'name_next_at', (select c.changed_at + interval '7 days' from public.name_changes c where c.user_id = v_me and c.changed_at > now() - interval '7 days'));
end $$;

create or replace function public.eduverse_name_set(p_name text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); v text := btrim(regexp_replace(coalesce(p_name, ''), '[[:space:]]+', ' ', 'g')); v_old text; v_why text;
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_me) then raise exception 'This account is suspended'; end if;
  select btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')) into v_old from auth.users u where u.id = v_me for update;
  if v = v_old then return public.eduverse_me(); end if;
  if exists (select 1 from public.name_changes c where c.user_id = v_me and c.changed_at > now() - interval '7 days') then
    raise exception 'You can change your name once every 7 days.'; end if;
  v_why := public.eduverse_name__why(v);
  if v_why is not null then raise exception '%', v_why; end if;
  update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', v, 'name', v) where id = v_me;
  insert into public.name_changes (user_id, changed_at) values (v_me, now()) on conflict (user_id) do update set changed_at = excluded.changed_at;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'full_name') then
    execute 'update public.profiles set full_name = $1 where id = $2' using v, v_me;
  end if;
  return public.eduverse_me();
end $$;

create or replace function public.eduverse_picture_set(p_pic text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if coalesce(p_pic, '') = '' then delete from public.user_pictures where user_id = v_me;
  else
    insert into public.user_pictures (user_id, pic) values (v_me, p_pic) on conflict (user_id) do update set pic = excluded.pic, at = now();
  end if;
  return public.eduverse_me();
end $$;

-- The pictures of other students, asked by player code or account id (like the frames).
create or replace function public.eduverse_pics_of(p_handles text[] default null, p_ids uuid[] default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if coalesce(cardinality(p_handles), 0) > 120 or coalesce(cardinality(p_ids), 0) > 120 then raise exception 'Too many names at once.'; end if;
  if to_regclass('public.duel_accounts') is not null and coalesce(cardinality(p_handles), 0) > 0 then
    select v || coalesce(jsonb_object_agg('h:' || a.handle, p.pic), '{}'::jsonb) into v
      from public.duel_accounts a join public.user_pictures p on p.user_id = a.user_id where a.handle = any (p_handles);
  end if;
  if coalesce(cardinality(p_ids), 0) > 0 then
    select v || coalesce(jsonb_object_agg('u:' || p.user_id, p.pic), '{}'::jsonb) into v from public.user_pictures p where p.user_id = any (p_ids);
  end if;
  return v;
end $$;

revoke execute on function public.eduverse_name__why(text), public.eduverse_name__guard() from public, anon, authenticated;
revoke execute on function public.eduverse_me(), public.eduverse_name_set(text), public.eduverse_picture_set(text), public.eduverse_pics_of(text[], uuid[]) from public, anon;
grant execute on function public.eduverse_me(), public.eduverse_name_set(text), public.eduverse_picture_set(text), public.eduverse_pics_of(text[], uuid[]) to authenticated;

notify pgrst, 'reload schema';
select 'Profile pictures and the name rule are ready.' as result;
