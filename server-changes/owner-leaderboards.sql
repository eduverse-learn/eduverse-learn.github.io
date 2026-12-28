-- EduVerse: the leaderboards with their details, for the owner's private site. Paste into the Supabase SQL editor and
-- press Run. Safe to run again. It only reads: it changes no table and no student data.
-- Who may call it: the same people as the private site's Students list (owner, co-owner, developer), and only after the
-- owner entry password. Emails of the owner and developers stay hidden from everyone but the owner, as in that list.

do $$ begin
  if to_regprocedure('public.eduverse_is_admin()') is null or to_regprocedure('public.eduverse_admin_code_ok()') is null then
    raise exception 'The owner tools are not installed yet. Run the private site setup first, then this file.'; end if;
end $$;

-- One person as the private site may show them.
create or replace function public.eduverse_admin__who(p_user uuid, p_owner boolean)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  select jsonb_build_object(
    'id', (select a.handle from public.duel_accounts a where a.user_id = u.id),
    'name', case when p_owner or coalesce(p.role, 'student') = 'student' or u.id = auth.uid()
      then left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'username'), ''), 'Student'), 40)
      else case when p.role = 'owner' then 'Owner' else 'Developer' end end,
    'email', case when p_owner or coalesce(p.role, 'student') = 'student' or u.id = auth.uid() then u.email::text else 'hidden' end)
  into v from auth.users u left join public.profiles p on p.id = u.id where u.id = p_user;
  return v;
end $$;

create or replace function public.eduverse_admin_leaderboards()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner boolean := coalesce((select role from public.profiles where id = auth.uid()), '') = 'owner';
        v_duels jsonb := '[]'; v_xp jsonb := '[]'; v_week jsonb := '[]'; v_boss jsonb := '[]'; v_month date; v_monday date;
begin
  if not public.eduverse_is_admin() then raise exception 'Owner only'; end if;
  if not public.eduverse_admin_code_ok() then raise exception 'Owner code required'; end if;

  -- duel ratings: the first 100 of General and of every subject
  if to_regclass('public.duel_ratings') is not null then
    select coalesce(jsonb_agg(public.eduverse_admin__who(r.user_id, v_owner) || jsonb_build_object('scope', r.scope, 'pos', r.pos,
             'elo', r.elo, 'games', r.games, 'wins', r.wins, 'losses', r.losses, 'draws', r.draws) order by r.scope, r.pos), '[]'::jsonb) into v_duels
      from (select x.*, row_number() over (partition by x.scope order by x.elo desc, x.games desc, x.user_id) as pos
              from public.duel_ratings x where x.games > 0) r
     where r.pos <= 100;
  end if;

  -- study XP: the first 200
  if to_regclass('public.xp_entries') is not null then
    select coalesce(jsonb_agg(public.eduverse_admin__who(r.user_id, v_owner) || jsonb_build_object('pos', r.pos, 'xp', r.total,
             'week', r.week, 'last', r.last) order by r.pos), '[]'::jsonb) into v_xp
      from (select s.*, row_number() over (order by s.total desc, s.last, s.user_id) as pos
              from (select e.user_id, sum(e.xp)::bigint as total,
                           coalesce(sum(e.xp) filter (where e.occurred_at >= date_trunc('week', now())), 0)::bigint as week,
                           max(e.awarded_at) as last
                      from public.xp_entries e group by e.user_id) s) r
     where r.pos <= 200;
  end if;

  -- this week's Arena tournament, counted the same way the site counts it
  if to_regprocedure('public.eduverse_arena__board(timestamptz,timestamptz)') is not null then
    v_monday := public.eduverse_arena__this();
    select coalesce(jsonb_agg(public.eduverse_admin__who(b.user_id, v_owner) || jsonb_build_object('pos', b.pos, 'points', b.points,
             'games', b.games, 'wins', b.wins, 'losses', b.losses, 'draws', b.draws) order by b.pos), '[]'::jsonb) into v_week
      from public.eduverse_arena__board(public.eduverse_arena__from(v_monday), public.eduverse_arena__at(v_monday + 7)) b
     where b.pos <= 100;
  end if;

  -- this month's boss
  if to_regclass('public.boss_players') is not null then
    v_month := public.eduverse_boss__month(public.eduverse_boss__now());
    select coalesce(jsonb_agg(public.eduverse_admin__who(r.user_id, v_owner) || jsonb_build_object('pos', r.pos, 'damage', r.damage,
             'last', r.last_at) order by r.pos), '[]'::jsonb) into v_boss
      from (select p.user_id, p.damage, p.last_at, row_number() over (order by p.damage desc, p.last_at, p.user_id) as pos
              from public.boss_players p where p.month = v_month and p.damage > 0) r
     where r.pos <= 100;
  end if;

  return jsonb_build_object('duels', v_duels, 'xp', v_xp, 'week', v_week, 'boss', v_boss);
end $$;

revoke execute on function public.eduverse_admin__who(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.eduverse_admin_leaderboards() from public, anon;
grant execute on function public.eduverse_admin_leaderboards() to authenticated;

notify pgrst, 'reload schema';
select 'The leaderboard details are ready.' as result;
