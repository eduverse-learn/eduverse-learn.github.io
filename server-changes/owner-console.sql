-- EduVerse owner command area: lets the owner choose this month's boss from the website.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again. Run it after the Monthly Boss step.
-- It adds two functions. It changes no table and no student data.
-- Only one account may use it: the one whose email address matches the fingerprint below (SHA-256 of the address).

create or replace function public.eduverse_console_ok()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null
     and exists (select 1 from auth.users u where u.id = auth.uid()
                  and encode(sha256(convert_to(lower(u.email), 'utf8')), 'hex') = '82cc84853419cc9460e14d6bac016f87240bb8d7ec5ac9134c3d1623827c6c72')
     and not exists (select 1 from public.account_bans b where b.user_id = auth.uid())
$$;

create or replace function public.eduverse_console_set_boss(p_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_month date;
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  if p_key is null or p_key not in ('glacius', 'mole', 'entropy', 'hydra', 'chronos', 'kraken', 'ghost', 'dragon', 'quadratica', 'spider', 'magmar', 'examiner') then
    raise exception 'That boss does not exist.'; end if;
  v_month := public.eduverse_boss__month(public.eduverse_boss__now());
  perform public.eduverse_boss__open(v_month);
  update public.boss_months set boss_key = p_key where month = v_month;
  return jsonb_build_object('month', v_month, 'key', p_key);
end $$;

revoke execute on function public.eduverse_console_ok(), public.eduverse_console_set_boss(text) from public, anon;
grant execute on function public.eduverse_console_ok(), public.eduverse_console_set_boss(text) to authenticated;
