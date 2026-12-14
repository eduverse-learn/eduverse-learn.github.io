-- Short voice answers ("Hey Knovo, what is ...?") get their own daily allowance, separate from credits.
-- Free accounts: 15 a day. Paid accounts: 200 a day. The day starts with the first voice answer.
-- Paste ALL of this into the SQL Editor and press Run. It is safe to run more than once.

alter table public.user_limits
  add column if not exists voice_count integer not null default 0,
  add column if not exists voice_window_start timestamptz not null default '2000-01-01';

-- What the website shows: how many short voice answers the signed-in student has left today.
create or replace function public.eduverse_my_voice()
returns table (voice_left integer, voice_size integer, voice_resets_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r public.user_limits%rowtype; v_paid boolean; v_size integer; v_fresh boolean;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.user_limits where user_id = auth.uid();
  if not found then
    return query select 15, 15, null::timestamptz;
    return;
  end if;
  v_paid := r.plan = 'pro' and (r.pro_until is null or r.pro_until > now());
  v_size := case when v_paid then 200 else 15 end;
  v_fresh := now() - r.voice_window_start >= interval '24 hours';
  return query select
    case when v_fresh then v_size else greatest(0, v_size - r.voice_count) end,
    v_size,
    case when v_fresh then null else r.voice_window_start + interval '24 hours' end;
end;
$$;
revoke execute on function public.eduverse_my_voice() from public, anon;
grant execute on function public.eduverse_my_voice() to authenticated;
