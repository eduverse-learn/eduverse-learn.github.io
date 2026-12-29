-- EduVerse: who can change account roles. It only LOOKS: it changes nothing.
-- Paste into the Supabase SQL Editor, press Run, and keep the result. Do not post it publicly: it prints some of your
-- database functions, and one of them may have an email address written inside it.
-- 1. The rules on public.profiles (the "role" column decides who is owner or developer).
select 'policy' as what, policyname::text as name, cmd || ' using ' || coalesce(qual, '-') || ' check ' || coalesce(with_check, '-') as detail
  from pg_policies where schemaname = 'public' and tablename = 'profiles'
union all
select 'row security', 'profiles', (select relrowsecurity::text from pg_class where oid = 'public.profiles'::regclass)
union all
select 'signed-in may UPDATE (the rules above still apply)', c, has_column_privilege('authenticated', 'public.profiles', c, 'UPDATE')::text
  from unnest(array['role', 'id', 'xp']) c where exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = c)
union all
select 'role guard installed (should be true)', 'profiles', exists (select 1 from pg_trigger where tgname = 'eduverse_protect_role' and tgrelid = 'public.profiles'::regclass)::text
union all
-- 2. How many accounts have a role other than student. More than you know about = look into it.
select 'accounts with role', role::text, count(*)::text from public.profiles where coalesce(role, 'student') <> 'student' group by role
union all
-- 3. Sign-up: what runs when an account is made. It must not copy "role" from what the new user typed (raw_user_meta_data).
select 'runs at sign-up', p.proname::text, p.prosrc from pg_trigger t join pg_proc p on p.oid = t.tgfoid
 where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
union all
-- 4. How the database decides who is owner or developer. It must read public.profiles, never user metadata.
select 'role check', p.proname::text, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('eduverse_is_owner', 'eduverse_is_admin')
union all
-- 5. Functions a signed-in user can call that write public.profiles. Each one that sets "role" must check the owner first.
select 'callable function writes profiles', p.proname::text, case when p.prosrc ~* '\mrole\M' then 'mentions role' else 'other columns' end
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE') and p.prorettype <> 'trigger'::regtype
   and p.prosrc ~* '(update|insert\s+into)\s+(public\.)?profiles\M'
union all
-- 6. Owner and admin functions that a visitor who is not signed in could call (should be none).
select 'open to anon', p.proname::text, 'should not be' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname ~ '^eduverse_(admin|owner|console)_' and has_function_privilege('anon', p.oid, 'EXECUTE')
order by 1, 2;
