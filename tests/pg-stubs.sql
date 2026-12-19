-- test-only stand-ins for what Supabase provides
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table if not exists public.account_bans (user_id uuid primary key);
create table if not exists public.profiles (id uuid primary key, full_name text);
create or replace function public.eduverse_is_admin() returns boolean language sql stable as $$ select coalesce(nullif(current_setting('test.admin', true), '')::boolean, false) $$;
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end $$;
