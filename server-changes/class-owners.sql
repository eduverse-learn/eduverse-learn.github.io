-- EduVerse: the site owner and co-owners may make classes too (before this, only verified educators could).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again. Run it after the classes step.
-- It changes ONE function and no data. Everyone else stays as before: only VERIFIED educators can make a class.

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
