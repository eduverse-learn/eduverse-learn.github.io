-- EduVerse: a signed-in student can never give themselves a role (owner, co-owner or developer).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again. It changes no data.
-- It does not depend on the rules already on public.profiles: it refuses the change even if a rule allows it.
-- Sign-up, the owner tools and the SQL editor still set roles (they do not run as the website's two roles).
create or replace function public.eduverse_protect_role()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('anon', 'authenticated') then
    if (tg_op = 'INSERT' and coalesce(new.role, 'student') <> 'student')
       or (tg_op = 'UPDATE' and (new.role is distinct from old.role or new.id is distinct from old.id)) then   -- a new id would hand a role to another account
      raise exception 'The account role cannot be changed from the website';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists eduverse_protect_role on public.profiles;
create trigger eduverse_protect_role before insert or update on public.profiles
  for each row execute function public.eduverse_protect_role();
select 'The account role is protected.' as result;
