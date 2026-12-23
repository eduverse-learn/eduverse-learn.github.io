-- EduVerse: squads of up to 10 members (they were 5).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER squads.sql (that step is also inside squads-and-challenges.sql and ALL-NEW-FEATURES.sql).
--
-- What it changes
--   It replaces ONE function of squads.sql: public.eduverse_squad_join(text). The new one is the same function, line for
--   line, except that the size of a squad is no longer the number 5 written inside it: it reads the number from
--   public.eduverse_squad__cfg() below (10), and the message says that number.
--   Nothing else of squads.sql is touched: creating, leaving, the weekly goal, "my squad" and "top squads" are as before.
--   No table changes and no data changes: squads that exist keep their members, their code and their goal.
--
-- IMPORTANT: squads.sql, squads-and-challenges.sql and ALL-NEW-FEATURES.sql still contain the old 5-member version of
--            this function. If you ever run one of them again, run THIS file again straight afterwards.
--
-- The weekly goal: it is a number of XP the squad owner chooses (300 to 20,000; a new squad starts at 1,500). It does not
-- depend on how many members a squad has, so it is not changed here. The site now offers two larger goals for big squads.

do $$ begin
  if to_regclass('public.squads') is null or to_regclass('public.squad_members') is null or to_regclass('public.squad_join_fails') is null then
    raise exception 'Run squads.sql first (the study squads step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBER. Change it here, then run the whole file again. (The site shows "up to 10": change squads.js too.)
-- =================================================================================================================
create or replace function public.eduverse_squad__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'members_max', 10    -- most members one squad can have
  )
$$;

-- Join a squad with its code. Returns the squad's name, or '' when no squad has that code.
create or replace function public.eduverse_squad_join(p_code text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_n integer; v_name text;
        v_max integer := (public.eduverse_squad__cfg() ->> 'members_max')::integer;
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
  if v_n >= v_max then raise exception 'This squad is full (% members).', v_max; end if;
  insert into public.squad_members (squad_id, user_id) values (v_id, auth.uid());
  return v_name;
end $$;

-- Who may call what: the site may join a squad as before; nobody may call the number function directly.
revoke execute on function public.eduverse_squad__cfg() from public, anon, authenticated;
revoke execute on function public.eduverse_squad_join(text) from public, anon;
grant execute on function public.eduverse_squad_join(text) to authenticated;
