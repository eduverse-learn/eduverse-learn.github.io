-- =================================================================================================================
-- EduVerse boss rewards and profile frames.
--
-- Paste this whole file into the Supabase SQL editor and press Run. It is safe to run more than once.
-- It needs, already in the database: the main setup, boss.sql and owner-console.sql.
--
--   First Blow              the first attack of the month that does damage       badge + 100 XP
--   Final Blow              the attack that beats the boss                       badge + 300 XP
--   Boss Slayer             boss beaten and 1,500+ damage                        badge + 20 Knovo credits, never expire
--   Took part               boss beaten, under 1,500 damage                      50 XP
--   1st / 2nd / 3rd         of the month's damage table                          1,000 / 600 / 400 XP + a frame of that year
--   4th to 10th             with 1,500+ damage                                   200 XP
--   Squad of the Month      each member with 300+ damage                         200 XP + the squad crown for a month
--   Level 25 / 50 / 75 / 100  reached with the XP saved on the account           a frame: Scholar / Sage / Legend / Immortal
--
-- Each reward is written in public.award_log, which is what stops it from ever being given twice.
-- =================================================================================================================

do $$ begin
  if to_regclass('public.boss_badges') is null or to_regclass('public.boss_runs') is null then
    raise exception 'Run boss.sql first, then this file again.';
  end if;
  if to_regprocedure('public.eduverse_console_ok()') is null then
    raise exception 'Run owner-console.sql first, then this file again.';
  end if;
  if to_regclass('public.xp_entries') is null or to_regclass('public.user_limits') is null then
    raise exception 'The main EduVerse database setup is missing. Run it first, then this file again.';
  end if;
end $$;

-- ---------- Tables. All closed: the site can only use the functions below. ----------
-- The frames a student owns. until = null means for ever (only the squad crown has a date).
create table if not exists public.user_frames (
  user_id uuid not null references auth.users(id) on delete cascade,
  frame text not null check (frame ~ '^[a-z]{2,16}(-20[0-9]{2})?$'),
  got_at timestamptz not null default now(),
  until timestamptz,
  primary key (user_id, frame)
);
-- The one frame a student is wearing.
create table if not exists public.user_frame_worn (
  user_id uuid primary key references auth.users(id) on delete cascade,
  frame text not null
);
create table if not exists public.award_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  kind text not null,
  xp integer not null default 0,
  credits integer not null default 0,
  at timestamptz not null default now(),
  primary key (user_id, month, kind)
);
alter table public.user_frames enable row level security;
alter table public.user_frame_worn enable row level security;
alter table public.award_log enable row level security;
revoke all on public.user_frames, public.user_frame_worn, public.award_log from anon, authenticated;

-- ---------- Allow the new badge, and boss XP. ----------
do $$ declare c record; begin
  for c in select conname from pg_constraint
            where conrelid = 'public.boss_badges'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ '\mbadge\M' loop
    execute format('alter table public.boss_badges drop constraint %I', c.conname);
  end loop;
  alter table public.boss_badges add constraint boss_badges_badge_ok check (badge in ('slayer', 'hero', 'squad', 'final', 'first'));
  for c in select conname from pg_constraint
            where conrelid = 'public.xp_entries'::regclass and contype = 'c'
              and (pg_get_constraintdef(oid) ~ '\maction\M' or pg_get_constraintdef(oid) ~ '\mxp\M') loop
    execute format('alter table public.xp_entries drop constraint %I', c.conname);
  end loop;
  -- 'boss' XP is only ever written by the functions below: the function students' browsers use refuses that word.
  alter table public.xp_entries add constraint xp_entries_action_ok check (action in ('topic', 'question', 'card', 'streak', 'mock', 'boss'));
  alter table public.xp_entries add constraint xp_entries_xp_ok check (xp in (3, 10, 15, 20, 50, 100) or (action = 'boss' and xp between 1 and 2000));
end $$;

-- ---------- Prize credits never expire. ----------
-- While an account holds extra credits that never expire, a later gift or top-up must not put an end date on them.
-- (So while somebody holds prize credits, their other extra credits do not expire either.)
create or replace function public.eduverse_award__keep_credits()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if old.topup_expires_at is null and old.topup_credits_left > 0 and new.topup_expires_at is not null then
    new.topup_expires_at := null;
  end if;
  return new;
end $$;
drop trigger if exists user_limits_keep_prize on public.user_limits;
create trigger user_limits_keep_prize before update on public.user_limits
  for each row execute function public.eduverse_award__keep_credits();

-- ---------- Giving one reward, exactly once. ----------
create or replace function public.eduverse_award__give(p_user uuid, p_month date, p_kind text, p_xp integer, p_credits integer,
                                                       p_frame text default null, p_until timestamptz default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null or exists (select 1 from public.account_bans b where b.user_id = p_user) then return; end if;
  insert into public.award_log (user_id, month, kind, xp, credits) values (p_user, p_month, p_kind, p_xp, p_credits)
  on conflict do nothing;
  if not found then return; end if;
  if p_xp > 0 then
    insert into public.xp_entries (user_id, action, event_key, correct, xp)
    values (p_user, 'boss', 'boss:' || p_kind || ':' || to_char(p_month, 'YYYY-MM'), false, p_xp)
    on conflict (user_id, event_key) do nothing;
  end if;
  if p_credits > 0 then
    insert into public.user_limits as l (user_id, topup_credits_left, topup_expires_at)
    values (p_user, p_credits, null)
    on conflict (user_id) do update set
      topup_credits_left = case when l.topup_expires_at is not null and l.topup_expires_at <= now() then 0
                                else greatest(coalesce(l.topup_credits_left, 0), 0) end + p_credits,
      topup_expires_at = null;
  end if;
  if p_frame is not null then
    insert into public.user_frames as f (user_id, frame, until) values (p_user, p_frame, p_until)
    on conflict (user_id, frame) do update
      set until = case when f.until is null or excluded.until is null then null else greatest(f.until, excluded.until) end;
  end if;
end $$;

create or replace function public.eduverse_award__badge(p_user uuid, p_month date, p_badge text, p_at timestamptz)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_badge = 'first' then perform public.eduverse_award__give(p_user, p_month, 'first', 100, 0);
  elsif p_badge = 'final' then perform public.eduverse_award__give(p_user, p_month, 'final', 300, 0);
  elsif p_badge = 'slayer' then perform public.eduverse_award__give(p_user, p_month, 'slayer', 0, 20);
  elsif p_badge = 'squad' then perform public.eduverse_award__give(p_user, p_month, 'squad', 200, 0, 'crown', p_at + interval '1 month');
  end if;
end $$;

-- A reward that goes wrong must never stop an attack on the boss, so each of the three watchers below only warns.
create or replace function public.eduverse_award__on_badge()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.eduverse_award__badge(new.user_id, new.month, new.badge, new.at);
  return new;
exception when others then raise warning 'eduverse reward (badge): %', sqlerrm; return new;
end $$;
drop trigger if exists boss_badges_reward on public.boss_badges;
create trigger boss_badges_reward after insert on public.boss_badges
  for each row execute function public.eduverse_award__on_badge();

-- First Blow. Attacks are written one at a time (the month is locked), so there is exactly one first.
create or replace function public.eduverse_award__on_run()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.damage > 0 and not exists (select 1 from public.boss_badges g where g.month = new.month and g.badge = 'first') then
    insert into public.boss_badges (user_id, month, badge, at) values (new.user_id, new.month, 'first', new.at) on conflict do nothing;
  end if;
  return new;
exception when others then raise warning 'eduverse reward (first blow): %', sqlerrm; return new;
end $$;
drop trigger if exists boss_runs_first_blow on public.boss_runs;
create trigger boss_runs_first_blow after insert on public.boss_runs
  for each row execute function public.eduverse_award__on_run();

-- The month has ended and its tables will not change any more.
create or replace function public.eduverse_award__on_month()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; v_year text := to_char(new.month, 'YYYY'); v_slayer bigint := (public.eduverse_boss__cfg() ->> 'slayer_min')::bigint;
begin
  if old.settled_at is not null or new.settled_at is null then return new; end if;
  for r in select p.user_id, p.damage, row_number() over (order by p.damage desc, p.last_at, p.user_id) as pos
             from public.boss_players p
            where p.month = new.month and p.damage > 0
              and not exists (select 1 from public.account_bans b where b.user_id = p.user_id) loop
    if r.pos = 1 then perform public.eduverse_award__give(r.user_id, new.month, 'place', 1000, 0, 'gold-' || v_year);
    elsif r.pos = 2 then perform public.eduverse_award__give(r.user_id, new.month, 'place', 600, 0, 'silver-' || v_year);
    elsif r.pos = 3 then perform public.eduverse_award__give(r.user_id, new.month, 'place', 400, 0, 'bronze-' || v_year);
    elsif r.pos <= 10 and r.damage >= v_slayer then perform public.eduverse_award__give(r.user_id, new.month, 'place', 200, 0);
    end if;
    if new.defeated_at is not null and r.damage < v_slayer then
      perform public.eduverse_award__give(r.user_id, new.month, 'helper', 50, 0);
    end if;
  end loop;
  return new;
exception when others then raise warning 'eduverse reward (month end): %', sqlerrm; return new;
end $$;
drop trigger if exists boss_months_reward on public.boss_months;
create trigger boss_months_reward after update of settled_at on public.boss_months
  for each row execute function public.eduverse_award__on_month();

-- ---------- The month that is running now, if the fight started before this file was run. ----------
insert into public.boss_badges (user_id, month, badge, at)
select distinct on (r.month) r.user_id, r.month, 'first', r.at
  from public.boss_runs r join public.boss_months m on m.month = r.month and m.settled_at is null
 where r.damage > 0 and not exists (select 1 from public.boss_badges g where g.month = r.month and g.badge = 'first')
 order by r.month, r.at, r.id
on conflict do nothing;
select count(public.eduverse_award__badge(g.user_id, g.month, g.badge, g.at))
  from public.boss_badges g join public.boss_months m on m.month = g.month and m.settled_at is null;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================
-- The level frames, given by the account's own XP total (the same total the leaderboard uses; level = floor(sqrt(xp/60))+1).
create or replace function public.eduverse_award__levels(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_level integer;
begin
  if p_user is null or exists (select 1 from public.account_bans b where b.user_id = p_user) then return; end if;
  select floor(sqrt(coalesce(sum(x.xp), 0) / 60.0))::integer + 1 into v_level from public.xp_entries x where x.user_id = p_user;
  insert into public.user_frames (user_id, frame)
  select p_user, t.frame from (values (25, 'scholar'), (50, 'sage'), (75, 'legend'), (100, 'immortal')) as t(level, frame)
   where v_level >= t.level
  on conflict (user_id, frame) do nothing;
end $$;

-- My frames: { owned: [{ frame, until }], worn: 'aurora' | null }
create or replace function public.eduverse_frames_mine()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  perform public.eduverse_award__levels(v_me);
  return jsonb_build_object(
    'owned', coalesce((select jsonb_agg(jsonb_build_object('frame', f.frame, 'until', f.until) order by f.got_at desc, f.frame)
                         from public.user_frames f where f.user_id = v_me and (f.until is null or f.until > now())), '[]'::jsonb),
    'worn', (select w.frame from public.user_frame_worn w join public.user_frames f
               on f.user_id = w.user_id and f.frame = w.frame and (f.until is null or f.until > now())
              where w.user_id = v_me));
end $$;

-- Put one of my frames on. An empty name takes it off.
create or replace function public.eduverse_frame_wear(p_frame text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := auth.uid(); v_f text := btrim(coalesce(p_frame, ''));
begin
  if v_me is null then raise exception 'Sign in required'; end if;
  if v_f = '' then
    delete from public.user_frame_worn where user_id = v_me;
  else
    if not exists (select 1 from public.user_frames f where f.user_id = v_me and f.frame = v_f and (f.until is null or f.until > now())) then
      raise exception 'You do not have that frame.';
    end if;
    insert into public.user_frame_worn (user_id, frame) values (v_me, v_f) on conflict (user_id) do update set frame = excluded.frame;
  end if;
  return public.eduverse_frames_mine();
end $$;

-- The frames other students are wearing, for the lists on screen: { "h:<player code>": frame, "u:<account id>": frame }.
create or replace function public.eduverse_frames_of(p_handles text[] default null, p_ids uuid[] default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if coalesce(cardinality(p_handles), 0) > 120 or coalesce(cardinality(p_ids), 0) > 120 then raise exception 'Too many names at once.'; end if;
  if to_regclass('public.duel_accounts') is not null and coalesce(cardinality(p_handles), 0) > 0 then
    select v || coalesce(jsonb_object_agg('h:' || a.handle, f.frame), '{}'::jsonb) into v
      from public.duel_accounts a
      join public.user_frame_worn w on w.user_id = a.user_id
      join public.user_frames f on f.user_id = w.user_id and f.frame = w.frame and (f.until is null or f.until > now())
     where a.handle = any (p_handles);
  end if;
  if coalesce(cardinality(p_ids), 0) > 0 then
    select v || coalesce(jsonb_object_agg('u:' || f.user_id, f.frame), '{}'::jsonb) into v
      from public.user_frame_worn w
      join public.user_frames f on f.user_id = w.user_id and f.frame = w.frame and (f.until is null or f.until > now())
     where w.user_id = any (p_ids);
  end if;
  return v;
end $$;

-- The owner gives a frame (for example one that was paid for) or takes it away.
create or replace function public.eduverse_console_frame(p_email text, p_frame text, p_give boolean default true)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid; v_f text := btrim(coalesce(p_frame, ''));
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  if v_f !~ '^[a-z]{2,16}(-20[0-9]{2})?$' then raise exception 'That frame does not exist.'; end if;
  select u.id into v_uid from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_uid is null then raise exception 'No EduVerse account uses that email yet.'; end if;
  if p_give then
    insert into public.user_frames (user_id, frame, until) values (v_uid, v_f, null)
    on conflict (user_id, frame) do update set until = null;
  else
    delete from public.user_frames where user_id = v_uid and frame = v_f;
    delete from public.user_frame_worn where user_id = v_uid and frame = v_f;
  end if;
  return 'ok';
end $$;

-- The owner's own attacks for today, given back (for trying the fight out). Nothing is deleted: today's attacks are
-- moved to a date long ago, so they stop counting towards the daily limit. The damage they did stays.
create or replace function public.eduverse_console_new_attacks()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_now timestamptz := public.eduverse_boss__now(); v_day date; v_n integer;
begin
  if not public.eduverse_console_ok() then raise exception 'Owner only'; end if;
  v_day := public.eduverse_boss__day(v_now, public.eduverse_boss__month(v_now));
  update public.boss_runs set day = day - 10000 where user_id = auth.uid() and day = v_day;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.eduverse_console_new_attacks() from public, anon;
grant execute on function public.eduverse_console_new_attacks() to authenticated;

revoke execute on function public.eduverse_award__give(uuid, date, text, integer, integer, text, timestamptz),
  public.eduverse_award__badge(uuid, date, text, timestamptz), public.eduverse_award__on_badge(), public.eduverse_award__on_run(),
  public.eduverse_award__on_month(), public.eduverse_award__keep_credits(), public.eduverse_award__levels(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_frames_mine(), public.eduverse_frame_wear(text), public.eduverse_frames_of(text[], uuid[]),
  public.eduverse_console_frame(text, text, boolean) from public, anon;
grant execute on function public.eduverse_frames_mine(), public.eduverse_frame_wear(text), public.eduverse_frames_of(text[], uuid[]),
  public.eduverse_console_frame(text, text, boolean) to authenticated;

select 'Boss rewards and frames are ready.' as result;
