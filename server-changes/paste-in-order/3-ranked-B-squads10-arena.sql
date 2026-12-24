-- EduVerse server setup, file 3 of 4: ranked duels and friends, second half, then squads of up to 10 and the Arena weekly tournament.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- =================================================================================================================
-- The duel helpers of duels.sql, replaced by longer versions. Friend duels behave exactly as before.
-- =================================================================================================================

-- Moves a duel on when it is time: lobby -> countdown (both ready and both on the page), countdown -> playing (the start
-- time has come), playing -> done (both finished, or one finished and the other left, or it ran far too long).
-- New for duels against a random opponent: equal points when both have finished adds one sudden-death question (at
-- most 3), and a player who left ends the duel at once. Ranked ones change the ratings the moment the duel is done.
-- This function never changes a row of duel_players, so two players asking at the same moment cannot block each other.
create or replace function public.eduverse_duel__tick(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; v_now timestamptz := clock_timestamp(); v_n integer; cfg jsonb;
        v_players integer; v_ready integer; v_here integer; v_fin integer; v_gone integer; v_left integer;
        v_top numeric; v_low numeric; v_late boolean;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null then return; end if;
  if d.state = 'done' then
    if d.rated and exists (select 1 from public.duel_matches m where m.duel_id = p_id and m.settled_at is null) then
      perform public.eduverse_ranked__settle(p_id);
    end if;
    return;
  end if;
  v_n := jsonb_array_length(d.picks);
  if d.state = 'lobby' then
    select count(*), count(*) filter (where ready), count(*) filter (where last_seen > v_now - interval '20 seconds')
      into v_players, v_ready, v_here from public.duel_players where duel_id = p_id;
    if v_players = 2 and v_ready = 2 and v_here = 2 and d.created_at > v_now - interval '30 minutes' then
      update public.duels set state = 'countdown', starts_at = clock_timestamp() + interval '5 seconds' where id = p_id and state = 'lobby';
    end if;
    return;
  end if;
  select count(*), count(*) filter (where left_at is null and idx >= v_n),
         count(*) filter (where left_at is null and idx < v_n and last_seen < v_now - interval '30 seconds'),
         count(*) filter (where left_at is not null), max(score), min(score)
    into v_players, v_fin, v_gone, v_left, v_top, v_low from public.duel_players where duel_id = p_id;
  if d.state = 'countdown' then
    if d.starts_at > v_now then
      if v_left = 0 then return; end if;          -- still counting down, and nobody has left
    else
      update public.duels set state = 'playing' where id = p_id and state = 'countdown';
    end if;
  end if;
  -- sudden death: a random-opponent duel, both finished, equal points, and a spare question is left
  if d.mode <> 'friend' and v_left = 0 and v_players = 2 and v_fin = 2 and v_top = v_low then
    cfg := public.eduverse_ranked__cfg();
    if d.tiebreak < (cfg ->> 'tiebreak_max')::integer and d.extra is not null and jsonb_array_length(d.extra) > d.tiebreak then
      update public.duels
         set picks = picks || jsonb_build_array(extra -> tiebreak), tiebreak = tiebreak + 1,
             tb_at = clock_timestamp() + make_interval(secs => (cfg ->> 'tiebreak_wait')::integer),
             tb_ms0 = (select jsonb_object_agg(p.seat::text, p.ms) from public.duel_players p where p.duel_id = p_id)
       where id = p_id and state = 'playing' and tiebreak = d.tiebreak and jsonb_array_length(picks) = v_n;
      if found then
        insert into public.duel_asked (user_id, ref, idx, asked_at)
        select p.user_id, case when d.mode = 'general' then (d.extra -> d.tiebreak) ->> 'ref' else d.ref end,
               case when d.mode = 'general' then ((d.extra -> d.tiebreak) ->> 'i')::integer else ((d.extra -> d.tiebreak) #>> '{}')::integer end,
               clock_timestamp()
          from public.duel_players p where p.duel_id = p_id
        on conflict (user_id, ref, idx) do update set asked_at = excluded.asked_at;
      end if;
      return;
    end if;
  end if;
  -- a sudden-death question has one minute; the questions before it have 30 seconds each and a minute to spare
  v_late := case when d.tb_at is not null then v_now > d.tb_at + interval '60 seconds'
                 else v_now > d.starts_at + make_interval(secs => v_n * 30 + 60) end;
  if v_left > 0 or (v_fin >= 1 and v_fin + v_gone >= v_players) or v_late then
    update public.duels set state = 'done', done_at = clock_timestamp() where id = p_id and state in ('countdown', 'playing');
    if d.rated then perform public.eduverse_ranked__settle(p_id); end if;
  end if;
end $$;

-- The whole duel as the caller should see it. A visitor (not one of the two players) only gets what the join screen needs.
-- New: rated, mode, tiebreak, each player's card, and the rating change when a ranked duel is finished.
-- Friends: them.friend says how the caller stands with the other player (friend, sent, received, none) in EVERY state,
-- so "Add friend" works during a duel and turns into "Accept" on the other screen. While the questions run that is the
-- only extra look-up (this is asked every 1.5 seconds). In the lobby, the countdown and on the results it also says
-- whether a request is possible (can_add), who is at the limit of friends if not (add_cap: 'me' or 'them'), and the
-- other player's online status (them.status). A finished duel also carries how long each answer took (q_ms).
create or replace function public.eduverse_duel__view(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.duels%rowtype; me public.duel_players%rowtype; th public.duel_players%rowtype; m public.duel_matches%rowtype;
        cfg jsonb := public.eduverse_ranked__cfg();
        v_now timestamptz := clock_timestamp(); v_n integer; v_exp boolean; v_rc text; v_win text; v_them jsonb; v_me jsonb;
        v_full boolean; v_out jsonb; v_elo jsonb; v_rel text; v_can boolean; v_pair integer; v_mc jsonb; v_tc jsonb;
        v_cap text; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  select * into d from public.duels where id = p_id;
  if d.id is null then return null; end if;
  v_n := jsonb_array_length(d.picks);
  v_exp := d.state = 'lobby' and d.created_at < v_now - interval '30 minutes';
  select * into me from public.duel_players where duel_id = p_id and user_id = auth.uid();
  if me.user_id is null then
    return jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code, 'role', 'visitor', 'state', d.state,
      'expired', v_exp, 'full', (select count(*) from public.duel_players where duel_id = p_id) >= 2,
      'ref', d.ref, 'n', v_n, 'deck', d.deck, 'host', public.eduverse_duel__name(d.creator), 'rated', d.rated, 'mode', d.mode);
  end if;
  select * into th from public.duel_players where duel_id = p_id and user_id <> auth.uid() order by seat limit 1;
  v_full := d.state <> 'playing';       -- while the questions run the cards stay small (this is asked every 1.5 seconds)
  v_mc := public.eduverse_ranked__card(me.user_id, v_full);
  v_me := jsonb_build_object('name', public.eduverse_duel__name(me.user_id), 'ready', me.ready, 'idx', me.idx, 'score', me.score, 'ms', me.ms,
      'marks', me.marks, 'done', me.finished_at is not null and me.idx >= v_n, 'left', me.left_at is not null, 'card', v_mc);
  if th.user_id is not null then
    v_tc := public.eduverse_ranked__card(th.user_id, v_full);
    v_them := jsonb_build_object('name', public.eduverse_duel__name(th.user_id), 'ready', th.ready, 'idx', th.idx, 'score', th.score, 'ms', th.ms,
      'marks', th.marks, 'done', th.finished_at is not null and th.idx >= v_n,
      'here', th.last_seen > v_now - interval '12 seconds', 'away', th.last_seen < v_now - interval '30 seconds',
      'left', th.left_at is not null, 'card', v_tc);
    v_rel := public.eduverse_ranked__rel(me.user_id, th.user_id);
    v_them := v_them || jsonb_build_object('friend', v_rel);
    if v_full then
      if v_rel in ('none', 'received') then
        v_cap := case when public.eduverse_ranked__friend_count(me.user_id) >= v_max then 'me'
                      when public.eduverse_ranked__friend_count(th.user_id) >= v_max then 'them' end;
      end if;
      v_can := v_rel in ('none', 'received') and v_tc is not null and v_cap is null
               and not exists (select 1 from public.account_bans b where b.user_id = th.user_id);
      v_them := v_them || jsonb_build_object('status', public.eduverse_ranked__status(th.user_id));
    end if;
  end if;
  if d.state = 'done' then
    v_me := v_me || jsonb_build_object('q_ms', me.q_ms);
    if th.user_id is not null then v_them := v_them || jsonb_build_object('q_ms', th.q_ms); end if;
    if d.rated then select * into m from public.duel_matches where duel_id = p_id; end if;
    if m.result is not null then
      v_win := case when m.result = 'draw' then 'tie' when (m.result = 'a') = (m.a = auth.uid()) then 'me' else 'them' end;
      v_elo := jsonb_build_array(
        jsonb_build_object('handle', (select handle from public.duel_accounts where user_id = m.a), 'is_me', m.a = auth.uid(),
          'before', m.a_before, 'after', m.a_after, 'delta', m.a_after - m.a_before, 'scope_before', m.a_scope_before, 'scope_after', m.a_scope_after),
        jsonb_build_object('handle', (select handle from public.duel_accounts where user_id = m.b), 'is_me', m.b = auth.uid(),
          'before', m.b_before, 'after', m.b_after, 'delta', m.b_after - m.b_before, 'scope_before', m.b_scope_before, 'scope_after', m.b_scope_after));
    else
      v_win := case
        when th.user_id is null then 'me'
        when (me.left_at is not null) <> (th.left_at is not null) then case when th.left_at is not null then 'me' else 'them' end
        when (me.finished_at is not null and me.idx >= v_n) <> (th.finished_at is not null and th.idx >= v_n)
          then case when me.finished_at is not null and me.idx >= v_n then 'me' else 'them' end
        when me.score <> th.score then case when me.score > th.score then 'me' else 'them' end
        when me.ms <> th.ms then case when me.ms < th.ms then 'me' else 'them' end
        else 'tie' end;
    end if;
    -- a rematch that can still be joined (friend duels only: a ranked duel is followed by a new search)
    select r.code into v_rc from public.duels r
     where r.code = d.rematch_code and r.state = 'lobby' and r.created_at > v_now - interval '30 minutes'
       and (r.creator = auth.uid() or r.opponent is null or r.opponent = auth.uid());
    if th.user_id is not null and d.rated then
      v_pair := greatest(0, (cfg ->> 'pair_day')::integer - public.eduverse_ranked__pair_count(me.user_id, th.user_id));
    end if;
  end if;
  v_out := jsonb_build_object('now_ms', (extract(epoch from v_now) * 1000)::bigint, 'code', d.code,
    'role', case when me.seat = 1 then 'creator' else 'opponent' end, 'state', d.state, 'expired', v_exp,
    'ref', d.ref, 'n', v_n, 'deck', d.deck, 'picks', case when d.state = 'lobby' then null else d.picks end,
    'starts_ms', case when d.starts_at is null then null else (extract(epoch from d.starts_at) * 1000)::bigint end,
    'me', v_me, 'them', v_them, 'winner', v_win, 'rematch_code', v_rc, 'rematch_mine', coalesce(d.rematch_by = auth.uid(), false));
  return v_out || jsonb_build_object('rated', d.rated, 'mode', d.mode, 'tiebreak', d.tiebreak, 'n_base', v_n - d.tiebreak,
    'decks', d.decks, 'tb_ms', case when d.tb_at is null then null else (extract(epoch from d.tb_at) * 1000)::bigint end,
    'q_secs', (cfg ->> 'q_secs')::integer, 'elo', v_elo, 'can_add', coalesce(v_can, false), 'add_cap', v_cap, 'pair_left', v_pair,
    'players', jsonb_build_array(jsonb_build_object('is_me', true, 'card', v_mc)) ||
               case when th.user_id is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('is_me', false, 'card', v_tc)) end);
end $$;

-- =================================================================================================================
-- Functions the site calls: duels.
-- =================================================================================================================

-- The whole duel in one call. Also notes that the caller is still on the page, and returns the server time (now_ms).
create or replace function public.eduverse_duel_state(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select id into v_id from public.duels where code = v_code;
  if v_id is null then perform public.eduverse_duel__miss(); return null; end if;
  -- every player gets a player code before any row is locked (always in the same order)
  perform public.eduverse_ranked__ensure(p.user_id) from public.duel_players p
    where p.duel_id = v_id and not exists (select 1 from public.duel_accounts a where a.user_id = p.user_id) order by p.user_id;
  perform public.eduverse_ranked__touch(auth.uid());
  update public.duel_players set last_seen = clock_timestamp()
   where duel_id = v_id and user_id = auth.uid() and last_seen < clock_timestamp() - interval '3 seconds';
  perform public.eduverse_duel__tick(v_id);
  return public.eduverse_duel__view(v_id);
end $$;

-- After each answer: how many questions are done, the mark for each (1, 0.5 or 0) and the time taken so far.
-- The score is the sum of the marks. There is no going back: earlier marks cannot be changed.
-- New for duels against a random opponent: the server keeps the marks it already has and only takes the new ones; an answer that arrives
-- faster than 1.2 seconds after its question opened (by the server's clock) is counted as missed; and the time of a
-- sudden-death question is counted from the moment that question opened, so waiting for the other player costs nothing.
-- It also notes how long each answer took (q_ms), from the moment its question opened to the moment the answer arrived,
-- by the server's clock. The review of a finished duel uses it to say who was faster. It never changes a result.
create or replace function public.eduverse_duel_progress(p_code text, p_idx integer, p_marks jsonb, p_ms integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype; me public.duel_players%rowtype;
        v_n integer; v_el integer; v_ms integer; v_score numeric; v_marks jsonb; v_open timestamptz; v_fast boolean; v_base integer;
        v_floor numeric; v_took integer; v_qms jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into d from public.duels where code = v_code;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  select * into me from public.duel_players where duel_id = d.id and user_id = auth.uid() for update;
  if me.user_id is null then raise exception 'You are not in this duel.'; end if;
  update public.duel_players set last_seen = clock_timestamp() where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  select * into d from public.duels where id = d.id;
  if d.state = 'done' or me.left_at is not null then return public.eduverse_duel__view(d.id); end if;
  if d.state <> 'playing' then raise exception 'This duel has not started yet.'; end if;
  v_n := jsonb_array_length(d.picks);
  if p_idx is null or p_idx < 0 or p_idx > v_n then raise exception 'The progress was not valid.'; end if;
  if p_marks is null or jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) <> p_idx then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where jsonb_typeof(e) <> 'number') then raise exception 'The progress was not valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_marks) e where (e #>> '{}')::numeric not in (0, 0.5, 1)) then raise exception 'The progress was not valid.'; end if;
  if p_ms is null or p_ms < 0 then raise exception 'The progress was not valid.'; end if;
  if p_idx <= me.idx then return public.eduverse_duel__view(d.id); end if;  -- an old or repeated message: nothing changes
  -- when did the question this player is answering open? (the start, their last answer, or the sudden-death moment)
  v_open := greatest(d.starts_at, coalesce(me.q_at, d.starts_at));
  if d.mode <> 'friend' and d.tb_at is not null and me.idx >= v_n - 1 then v_open := greatest(v_open, d.tb_at); end if;
  -- how long the new answer took. More than one answer arrives together only after a lost message: they share the time.
  v_took := least(600000, greatest(0, floor(extract(epoch from (clock_timestamp() - v_open)) * 1000)))::integer;
  select coalesce(jsonb_agg(case when g <= me.idx then coalesce(me.q_ms -> (g - 1), 'null'::jsonb)
                                 else to_jsonb(v_took / (p_idx - me.idx)) end order by g), '[]'::jsonb) into v_qms
    from generate_series(1, p_idx) g;
  if d.mode = 'friend' then
    if me.idx > 0 and (select jsonb_agg(t.e order by t.o) from jsonb_array_elements(p_marks) with ordinality as t(e, o) where t.o <= me.idx) is distinct from me.marks then
      raise exception 'The progress was not valid.'; end if;
    v_marks := p_marks;
  else
    v_floor := (public.eduverse_ranked__cfg() ->> 'q_floor_ms')::numeric / 1000.0;
    v_fast := clock_timestamp() < v_open + make_interval(secs => v_floor * (p_idx - me.idx));
    select me.marks || coalesce(jsonb_agg(case when v_fast then to_jsonb(0) else t.e end order by t.o), '[]'::jsonb) into v_marks
      from jsonb_array_elements(p_marks) with ordinality as t(e, o) where t.o > me.idx;
  end if;
  select coalesce(sum((e #>> '{}')::numeric), 0) into v_score from jsonb_array_elements(v_marks) e;
  -- the time must agree with the server's own clock (a little room for a slow connection)
  if d.mode <> 'friend' and d.tb_at is not null and me.idx >= v_n - 1 then
    v_base := coalesce((d.tb_ms0 ->> me.seat::text)::integer, me.ms);
    v_el := least(3600000, greatest(0, floor(extract(epoch from (clock_timestamp() - d.tb_at)) * 1000)))::integer;
    v_ms := v_base + least(greatest(p_ms - v_base, v_el - 15000, 0), v_el + 3000);
  else
    v_el := least(3600000, greatest(0, floor(extract(epoch from (clock_timestamp() - d.starts_at)) * 1000)))::integer;
    v_ms := greatest(me.ms, least(greatest(p_ms, v_el - 15000, 0), v_el + 3000));
  end if;
  update public.duel_players
     set idx = p_idx, marks = v_marks, score = v_score, ms = least(v_ms, 3600000), q_at = clock_timestamp(), q_ms = v_qms,
         finished_at = case when p_idx >= v_n then clock_timestamp() else null end
   where duel_id = d.id and user_id = auth.uid();
  perform public.eduverse_duel__tick(d.id);
  return public.eduverse_duel__view(d.id);
end $$;

-- Leave a duel against a random opponent that is still running. It ends at once. In a ranked duel that is a loss for
-- the player who left; in a not-ranked duel no rating changes.
-- In a friend duel, or when the caller has already answered every question, this changes nothing.
create or replace function public.eduverse_duel_forfeit(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
        me public.duel_players%rowtype;
begin
  select * into d from public.duels where code = v_code;
  if d.id is null then raise exception 'That duel was not found.'; end if;
  select * into me from public.duel_players where duel_id = d.id and user_id = v_me for update;
  if me.user_id is null then raise exception 'You are not in this duel.'; end if;
  perform public.eduverse_duel__tick(d.id);
  select * into d from public.duels where id = d.id;
  if d.mode <> 'friend' and d.state in ('countdown', 'playing') and me.left_at is null and me.idx < jsonb_array_length(d.picks) then
    update public.duel_players set left_at = clock_timestamp(), last_seen = clock_timestamp() where duel_id = d.id and user_id = v_me;
    perform public.eduverse_duel__tick(d.id);
  end if;
  return public.eduverse_duel__view(d.id);
end $$;

-- =================================================================================================================
-- Functions the site calls: looking for a ranked opponent.
-- =================================================================================================================

-- Start looking. p_mode: 'subject' (one subject in p_refs) or 'general' (1 to 8 subjects).
-- p_refs: [{ref, deck, easy}] (see eduverse_ranked__refs). p_rated: true = Ranked (changes the rating), false = Not
-- ranked (just for fun); a student is only matched with someone who made the same choice.
-- p_consent: the student has just agreed that other students will see their first name and rating; it is saved once
-- (it is needed for not-ranked duels too, because the other student still sees the name). Returns {state, code, waited}:
--   consent   the student has not agreed yet (nothing else happens)
--   waiting   in the queue; keep asking with eduverse_duel_queue_poll about every 2 seconds
--   matched   a duel is ready (or one is still running): open it with its code
drop function if exists public.eduverse_duel_queue_join(text, jsonb, integer, boolean);
create or replace function public.eduverse_duel_queue_join(p_mode text, p_refs jsonb, p_n integer default 7, p_rated boolean default true, p_consent boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg();
        v_mode text := lower(btrim(coalesce(p_mode, ''))); v_n integer := coalesce(p_n, (cfg ->> 'n')::integer);
        v_refs jsonb; v_code text; v_elo integer; r record; v_rated boolean := coalesce(p_rated, true);
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  if v_mode not in ('subject', 'general') then raise exception 'Choose a kind of ranked duel.'; end if;
  if v_n not in (5, 7, 10) then raise exception 'A duel has 5, 7 or 10 questions.'; end if;
  if coalesce(p_consent, false) then
    update public.duel_accounts set ranked_ok_at = now() where user_id = v_me and ranked_ok_at is null;
  end if;
  if not exists (select 1 from public.duel_accounts where user_id = v_me and ranked_ok_at is not null) then
    return jsonb_build_object('state', 'consent', 'waited', 0);
  end if;
  -- a random-opponent duel of mine that is still running? Go back to it instead of starting another.
  for r in select d.id from public.duels d join public.duel_players p on p.duel_id = d.id
            where p.user_id = v_me and d.mode <> 'friend' and d.state in ('countdown', 'playing') loop
    perform public.eduverse_duel__tick(r.id);
  end loop;
  select d.code into v_code from public.duels d join public.duel_players p on p.duel_id = d.id
   where p.user_id = v_me and d.mode <> 'friend' and d.state in ('countdown', 'playing') and p.left_at is null
   order by d.created_at desc limit 1;
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', 0);
  end if;
  v_refs := public.eduverse_ranked__refs(v_mode, p_refs, v_n);
  if v_rated and public.eduverse_ranked__day_count(v_me, true) >= (cfg ->> 'rated_day')::integer then
    raise exception 'You have played % ranked duels today. That is the limit for one day. Come back tomorrow.', (cfg ->> 'rated_day');
  end if;
  if not v_rated and public.eduverse_ranked__day_count(v_me, false) >= (cfg ->> 'casual_day')::integer then
    raise exception 'You have played % not-ranked duels today. That is the limit for one day. Come back tomorrow.', (cfg ->> 'casual_day');
  end if;
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  perform public.eduverse_ranked__limit(v_me, 'queue', (cfg ->> 'joins_10min')::integer, interval '10 minutes',
    'You have started a lot of searches. Please wait a few minutes and try again.');
  select coalesce((select elo from public.duel_ratings where user_id = v_me and scope = 'general'), (cfg ->> 'start')::integer) into v_elo;
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  insert into public.duel_queue as q (user_id, mode, refs, n, elo, joined_at, polled_at, matched_code, rated)
  values (v_me, v_mode, v_refs, v_n, v_elo, clock_timestamp(), clock_timestamp(), null, v_rated)
  on conflict (user_id) do update set mode = excluded.mode, refs = excluded.refs, n = excluded.n, elo = excluded.elo, rated = excluded.rated,
    joined_at = excluded.joined_at, polled_at = excluded.polled_at, matched_code = null;
  v_code := public.eduverse_ranked__match(v_me);
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', 0);
  end if;
  return jsonb_build_object('state', 'waiting', 'waited', 0);
end $$;

-- Still looking? Call this about every 2 seconds. It is also the heartbeat: 15 quiet seconds and the student is
-- taken out of the queue. The choice of Ranked or Not ranked made when joining is kept.
-- Returns the same shape; state 'none' means "you are not in the queue (any more)".
create or replace function public.eduverse_duel_queue_poll()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); q public.duel_queue%rowtype; v_code text; v_waited integer;
begin
  perform public.eduverse_ranked__touch(v_me);       -- a student who is searching is online
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  select * into q from public.duel_queue where user_id = v_me;
  if q.user_id is null then return jsonb_build_object('state', 'none', 'waited', 0); end if;
  v_waited := greatest(0, floor(extract(epoch from (clock_timestamp() - q.joined_at))))::integer;
  if q.matched_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', q.matched_code, 'waited', v_waited);
  end if;
  update public.duel_queue set polled_at = clock_timestamp() where user_id = v_me;
  v_code := public.eduverse_ranked__match(v_me);
  if v_code is not null then
    delete from public.duel_queue where user_id = v_me;
    return jsonb_build_object('state', 'matched', 'code', v_code, 'waited', v_waited);
  end if;
  return jsonb_build_object('state', 'waiting', 'waited', v_waited);
end $$;

-- Stop looking.
create or replace function public.eduverse_duel_queue_leave()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate();
begin
  perform pg_advisory_xact_lock(hashtext('eduverse-duel-queue'));
  delete from public.duel_queue where user_id = v_me and matched_code is null;
end $$;

-- The duel leaderboard. p_scope: 'general' or a subject such as 'olevel/phys5054'. At most 100 rows.
-- Only students with at least one ranked duel in that scope are on it. First names only.
-- Each row also carries the player's online status (one of four words, never a time).
create or replace function public.eduverse_duel_top(p_scope text default 'general', p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_scope text := lower(btrim(coalesce(p_scope, 'general')));
        v_lim integer := least(greatest(coalesce(p_limit, 100), 1), 100); v_top jsonb; v_total integer; v_mine jsonb;
begin
  if v_scope !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' then raise exception 'That leaderboard was not found.'; end if;
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select count(*) into v_total from public.duel_ratings r
   where r.scope = v_scope and r.games >= 1 and not exists (select 1 from public.account_bans b where b.user_id = r.user_id);
  select coalesce(jsonb_agg(jsonb_build_object('pos', t.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(t.user_id),
           'elo', t.elo, 'games', t.games, 'wins', t.wins, 'losses', t.losses, 'draws', t.draws, 'is_me', t.user_id = v_me,
           'status', public.eduverse_ranked__status(t.user_id)) order by t.pos), '[]'::jsonb)
    into v_top
    from (select r.user_id, r.elo, r.games, r.wins, r.losses, r.draws,
                 row_number() over (order by r.elo desc, r.games desc, r.user_id) as pos
            from public.duel_ratings r
           where r.scope = v_scope and r.games >= 1 and not exists (select 1 from public.account_bans b where b.user_id = r.user_id)
           order by r.elo desc, r.games desc, r.user_id limit v_lim) t
    join public.duel_accounts a on a.user_id = t.user_id;
  select jsonb_build_object('pos', public.eduverse_ranked__pos(v_me, v_scope), 'elo', r.elo, 'games', r.games,
           'wins', r.wins, 'losses', r.losses, 'draws', r.draws) into v_mine
    from public.duel_ratings r where r.user_id = v_me and r.scope = v_scope and r.games >= 1;
  return jsonb_build_object('scope', v_scope, 'total', v_total, 'top', v_top, 'me', v_mine);
end $$;

-- =================================================================================================================
-- Functions the site calls: profile cards and friends.
-- =================================================================================================================

-- A player's card. With no code: the caller's own card (which also says whether they agreed to ranked play).
-- rank is the player's place on the general ladder and rank_total how many players are on it ("#12 of 340").
-- status is the player's online status (duel, online, away, offline). last_seen_min (minutes since they were last here)
-- is there ONLY when the caller is that player's friend. The caller's own card has show_status (their own switch) and
-- its status is what other students see.
create or replace function public.eduverse_profile_card(p_handle text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_who uuid; r public.duel_ratings%rowtype; v jsonb; v_top jsonb; v_joined timestamptz;
        v_rel text;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  if p_handle is null or btrim(p_handle) = '' then v_who := v_me; else v_who := public.eduverse_ranked__who(p_handle); end if;
  select * into r from public.duel_ratings where user_id = v_who and scope = 'general';
  select coalesce(jsonb_agg(jsonb_build_object('ref', t.scope, 'elo', t.elo, 'games', t.games) order by t.games desc, t.elo desc), '[]'::jsonb) into v_top
    from (select s.scope, s.elo, s.games from public.duel_ratings s
           where s.user_id = v_who and s.scope <> 'general' and s.games >= 1 order by s.games desc, s.elo desc limit 3) t;
  select u.created_at into v_joined from auth.users u where u.id = v_who;
  v_rel := public.eduverse_ranked__rel(v_me, v_who);
  v := public.eduverse_ranked__card(v_who, true) || jsonb_build_object(
    'wins', coalesce(r.wins, 0), 'losses', coalesce(r.losses, 0), 'draws', coalesce(r.draws, 0),
    'peak', coalesce(r.peak, (public.eduverse_ranked__cfg() ->> 'start')::integer), 'streak', coalesce(r.streak, 0),
    'joined', to_char(coalesce(v_joined, now()) at time zone 'UTC', 'YYYY-MM'), 'top_subjects', v_top,
    'rank_total', (select count(*) from public.duel_ratings t where t.scope = 'general' and t.games >= 1
                      and not exists (select 1 from public.account_bans b where b.user_id = t.user_id))::integer,
    'is_me', v_who = v_me, 'friend', v_rel, 'status', public.eduverse_ranked__status(v_who));
  if v_who = v_me then
    v := v || jsonb_build_object('ranked_ok', exists (select 1 from public.duel_accounts a where a.user_id = v_me and a.ranked_ok_at is not null),
           'show_status', coalesce((select a.show_status from public.duel_accounts a where a.user_id = v_me), true));
  elsif v_rel = 'friend' then
    v := v || jsonb_build_object('last_seen_min', public.eduverse_ranked__seen_min(v_who));
  end if;
  return v;
end $$;

-- My friends, the requests waiting for me, and the requests I have sent. Every player in the three lists has an online
-- status. Only friends have last_seen_min (and not when that friend has switched their status off).
create or replace function public.eduverse_friends()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_fr jsonb; v_in jsonb; v_out jsonb;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select coalesce(jsonb_agg(t.card || jsonb_build_object('since', t.since, 'last_seen_min', public.eduverse_ranked__seen_min(t.id),
             'status', public.eduverse_ranked__status(t.id))
           order by t.card ->> 'name', t.card ->> 'handle'), '[]'::jsonb) into v_fr
    from (select public.eduverse_ranked__card(o.id, false) as card, f.accepted_at as since, o.id
            from public.duel_friends f cross join lateral (select case when f.a = v_me then f.b else f.a end as id) o
           where f.state = 'friends' and (f.a = v_me or f.b = v_me)
             and not exists (select 1 from public.account_bans b where b.user_id = o.id)) t
   where t.card is not null;
  select coalesce(jsonb_agg(t.card || jsonb_build_object('at', t.at, 'status', public.eduverse_ranked__status(t.id)) order by t.at desc), '[]'::jsonb) into v_in
    from (select public.eduverse_ranked__card(f.asked_by, false) as card, f.created_at as at, f.asked_by as id
            from public.duel_friends f
           where f.state = 'pending' and (f.a = v_me or f.b = v_me) and f.asked_by <> v_me
             and not exists (select 1 from public.account_bans b where b.user_id = f.asked_by)) t
   where t.card is not null;
  select coalesce(jsonb_agg(t.card || jsonb_build_object('at', t.at, 'status', public.eduverse_ranked__status(t.id)) order by t.at desc), '[]'::jsonb) into v_out
    from (select public.eduverse_ranked__card(case when f.a = v_me then f.b else f.a end, false) as card, f.created_at as at,
                 case when f.a = v_me then f.b else f.a end as id
            from public.duel_friends f
           where f.state = 'pending' and f.asked_by = v_me) t
   where t.card is not null;
  return jsonb_build_object('me', public.eduverse_ranked__card(v_me, false),
    'max', (public.eduverse_ranked__cfg() ->> 'friends_max')::integer, 'friends', v_fr, 'incoming', v_in, 'outgoing', v_out);
end $$;

-- Ask a player to be friends. If they had already asked the caller, the two are friends at once.
create or replace function public.eduverse_friend_request(p_handle text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_to uuid; v_a uuid; v_b uuid;
        f public.duel_friends%rowtype; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  v_to := public.eduverse_ranked__who(p_handle);
  if v_to = v_me then raise exception 'That is your own friend code.'; end if;
  v_a := least(v_me, v_to); v_b := greatest(v_me, v_to);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  select * into f from public.duel_friends where a = v_a and b = v_b;
  if f.state = 'friends' then raise exception 'You are already friends.'; end if;
  if f.state = 'pending' and f.asked_by = v_me then return jsonb_build_object('state', 'sent'); end if;
  if public.eduverse_ranked__friend_count(v_me) >= v_max then
    raise exception 'You already have % friends. Remove one to add another.', v_max; end if;
  if public.eduverse_ranked__friend_count(v_to) >= v_max then
    raise exception '% already has % friends, so they cannot add another yet.', public.eduverse_ranked__name(v_to), v_max; end if;
  if f.state = 'pending' then
    update public.duel_friends set state = 'friends', accepted_at = now() where a = v_a and b = v_b;
    return jsonb_build_object('state', 'friend');
  end if;
  if exists (select 1 from public.duel_friend_blocks k where k.user_id = v_to and k.other = v_me and k.until > now()) then
    raise exception 'This player is not taking friend requests from you right now.'; end if;
  if (select count(*) from public.duel_friends w where w.state = 'pending' and (w.a = v_to or w.b = v_to) and w.asked_by <> v_to) >= (cfg ->> 'pending_max')::integer then
    raise exception '% has a lot of friend requests waiting. Please try again later.', public.eduverse_ranked__name(v_to); end if;
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  delete from public.duel_friend_blocks where until < now();
  perform public.eduverse_ranked__limit(v_me, 'friend', (cfg ->> 'requests_day')::integer, interval '1 day',
    'You have sent ' || (cfg ->> 'requests_day') || ' friend requests today. Try again tomorrow.');
  insert into public.duel_friends (a, b, asked_by) values (v_a, v_b, v_me);
  return jsonb_build_object('state', 'sent');
end $$;

-- Answer a friend request: accept or decline. After "decline" the same player cannot ask again for a week.
create or replace function public.eduverse_friend_respond(p_handle text, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_from uuid; v_a uuid; v_b uuid;
        f public.duel_friends%rowtype; v_max integer := (cfg ->> 'friends_max')::integer;
begin
  perform public.eduverse_ranked__ensure(v_me);
  v_from := public.eduverse_ranked__who(p_handle);
  if v_from = v_me then raise exception 'There is no friend request from that player.'; end if;
  v_a := least(v_me, v_from); v_b := greatest(v_me, v_from);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  select * into f from public.duel_friends where a = v_a and b = v_b;
  if f.state = 'friends' and coalesce(p_accept, false) then return jsonb_build_object('state', 'friend'); end if;
  if f.state is distinct from 'pending' or f.asked_by <> v_from then raise exception 'There is no friend request from that player.'; end if;
  if coalesce(p_accept, false) then
    if public.eduverse_ranked__friend_count(v_me) >= v_max then
      raise exception 'You already have % friends. Remove one to add another.', v_max; end if;
    if public.eduverse_ranked__friend_count(v_from) >= v_max then
      raise exception '% already has % friends, so they cannot add another yet.', public.eduverse_ranked__name(v_from), v_max; end if;
    update public.duel_friends set state = 'friends', accepted_at = now() where a = v_a and b = v_b;
    return jsonb_build_object('state', 'friend');
  end if;
  delete from public.duel_friends where a = v_a and b = v_b;
  insert into public.duel_friend_blocks (user_id, other, until)
  values (v_me, v_from, now() + make_interval(days => (cfg ->> 'decline_days')::integer))
  on conflict (user_id, other) do update set until = excluded.until;
  return jsonb_build_object('state', 'none');
end $$;

-- Remove a friend. Also takes back a request that is still waiting, in either direction.
create or replace function public.eduverse_friend_remove(p_handle text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_to uuid; v_a uuid; v_b uuid;
begin
  v_to := public.eduverse_ranked__who(p_handle);
  if v_to = v_me then return; end if;
  v_a := least(v_me, v_to); v_b := greatest(v_me, v_to);
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_a::text));
  perform pg_advisory_xact_lock(hashtext('duel-friend:' || v_b::text));
  delete from public.duel_friends where a = v_a and b = v_b;
  delete from public.duel_friend_challenges where (from_user = v_me and to_user = v_to) or (from_user = v_to and to_user = v_me);
end $$;

-- Invite a friend to a duel the caller has just made (it must still be waiting for its second player).
-- The invitation shows in the friend's inbox for 10 minutes.
create or replace function public.eduverse_friend_challenge(p_handle text, p_code text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_ranked__cfg(); v_to uuid;
        v_code text := upper(btrim(coalesce(p_code, ''))); d public.duels%rowtype;
begin
  perform public.eduverse_ranked__ensure(v_me);
  v_to := public.eduverse_ranked__who(p_handle);
  if public.eduverse_ranked__rel(v_me, v_to) <> 'friend' then raise exception 'You can only challenge a friend. Add this player as a friend first.'; end if;
  select * into d from public.duels where code = v_code;
  if d.id is null or d.creator <> v_me or d.mode <> 'friend' or d.state <> 'lobby' or d.opponent is not null
     or d.created_at < now() - interval '30 minutes' then
    raise exception 'That duel is not open any more. Make a new one and try again.'; end if;
  delete from public.duel_friend_challenges where expires_at < now() - interval '1 hour';
  perform public.eduverse_ranked__limit(v_me, 'challenge', (cfg ->> 'challenges_hour')::integer, interval '1 hour',
    'You have sent a lot of challenges. Please wait a little and try again.');
  insert into public.duel_friend_challenges (from_user, to_user, code, title, created_at, expires_at)
  values (v_me, v_to, d.code, d.title, now(), now() + make_interval(mins => (cfg ->> 'challenge_min')::integer))
  on conflict (from_user, to_user) do update set code = excluded.code, title = excluded.title, created_at = excluded.created_at, expires_at = excluded.expires_at;
end $$;

-- "Show when I am online": the student's own switch. Off = they look "Offline" to everyone (friends too) and nobody
-- sees when they were last here. Returns the new setting and the status other students now see.
create or replace function public.eduverse_presence_set(p_show boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_show boolean := coalesce(p_show, true);
begin
  perform public.eduverse_ranked__ensure(v_me);
  delete from public.duel_ranked_log where at < now() - interval '2 days';
  perform public.eduverse_ranked__limit(v_me, 'presence', 30, interval '10 minutes',
    'You have changed this a lot. Please wait a few minutes and try again.');
  update public.duel_accounts set show_status = v_show, last_seen = clock_timestamp() where user_id = v_me;
  return jsonb_build_object('show_status', v_show, 'status', public.eduverse_ranked__status(v_me));
end $$;

-- The light check the site makes about once a minute: how many friend requests are waiting, and the challenges
-- from friends that can still be joined. It is also what keeps a student "Online" while the site is open.
create or replace function public.eduverse_friend_inbox()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); v_req integer; v_ch jsonb;
begin
  perform public.eduverse_ranked__ensure(v_me);
  perform public.eduverse_ranked__touch(v_me);
  select count(*) into v_req from public.duel_friends f
   where f.state = 'pending' and (f.a = v_me or f.b = v_me) and f.asked_by <> v_me
     and not exists (select 1 from public.account_bans b where b.user_id = f.asked_by);
  select coalesce(jsonb_agg(jsonb_build_object('handle', a.handle, 'name', public.eduverse_ranked__name(c.from_user),
           'code', c.code, 'title', c.title, 'at', c.created_at) order by c.created_at desc), '[]'::jsonb) into v_ch
    from public.duel_friend_challenges c
    join public.duel_accounts a on a.user_id = c.from_user
    join public.duels d on d.code = c.code
   where c.to_user = v_me and c.expires_at > now()
     and d.state = 'lobby' and d.opponent is null and d.creator = c.from_user and d.created_at > now() - interval '30 minutes'
     and public.eduverse_ranked__rel(v_me, c.from_user) = 'friend'
     and not exists (select 1 from public.account_bans b where b.user_id = c.from_user);
  return jsonb_build_object('requests', v_req, 'challenges', v_ch);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_ranked__cfg(), public.eduverse_ranked__gate(), public.eduverse_ranked__name(uuid),
  public.eduverse_ranked__newhandle(), public.eduverse_ranked__ensure(uuid), public.eduverse_ranked__touch(uuid), public.eduverse_ranked__xp(uuid),
  public.eduverse_ranked__status(uuid), public.eduverse_ranked__seen_min(uuid),
  public.eduverse_ranked__pos(uuid, text), public.eduverse_ranked__card(uuid, boolean), public.eduverse_ranked__who(text),
  public.eduverse_ranked__rel(uuid, uuid), public.eduverse_ranked__friend_count(uuid),
  public.eduverse_ranked__limit(uuid, text, integer, interval, text), public.eduverse_ranked__elo(integer, integer, numeric, integer),
  public.eduverse_ranked__pair_count(uuid, uuid), public.eduverse_ranked__day_count(uuid, boolean), public.eduverse_ranked__refs(text, jsonb, integer),
  public.eduverse_ranked__start(uuid, uuid), public.eduverse_ranked__match(uuid), public.eduverse_ranked__settle(uuid),
  public.eduverse_duel__tick(uuid), public.eduverse_duel__view(uuid) from public, anon, authenticated;
revoke execute on function public.eduverse_duel_state(text), public.eduverse_duel_progress(text, integer, jsonb, integer),
  public.eduverse_duel_forfeit(text), public.eduverse_duel_queue_join(text, jsonb, integer, boolean, boolean), public.eduverse_duel_queue_poll(),
  public.eduverse_duel_queue_leave(), public.eduverse_duel_top(text, integer), public.eduverse_profile_card(text), public.eduverse_friends(),
  public.eduverse_friend_request(text), public.eduverse_friend_respond(text, boolean), public.eduverse_friend_remove(text),
  public.eduverse_friend_challenge(text, text), public.eduverse_friend_inbox(), public.eduverse_presence_set(boolean) from public, anon;
grant execute on function public.eduverse_duel_state(text), public.eduverse_duel_progress(text, integer, jsonb, integer),
  public.eduverse_duel_forfeit(text), public.eduverse_duel_queue_join(text, jsonb, integer, boolean, boolean), public.eduverse_duel_queue_poll(),
  public.eduverse_duel_queue_leave(), public.eduverse_duel_top(text, integer), public.eduverse_profile_card(text), public.eduverse_friends(),
  public.eduverse_friend_request(text), public.eduverse_friend_respond(text, boolean), public.eduverse_friend_remove(text),
  public.eduverse_friend_challenge(text, text), public.eduverse_friend_inbox(), public.eduverse_presence_set(boolean) to authenticated;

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

-- EduVerse Arena: the weekly tournament.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels-ranked.sql (the ranked duel step). It changes no table and no function of that file.
--
-- What it adds
--   * A weekly tournament made from the RANKED duels against a random opponent that students already play.
--     Nothing new is written while a duel runs: the table is worked out from public.duel_matches (one row for each
--     random-opponent duel; settled_at and result are written once, by eduverse_ranked__settle, when the duel ends).
--   * A week runs from Monday 00:00 to Sunday 23:59 in ONE time zone (Asia/Karachi, set below). A duel belongs to the
--     week in which it ENDED.
--   * Points: a win 3, a draw 1, a loss 0. Equal points: more wins first, then fewer games, then the higher duel rating
--     (the general rating straight after the player's last ranked duel of that week), then whoever won first.
--   * Only ranked duels count. Not-ranked duels and duels with a friend never count (they are not rated).
--   * The top three of a finished week are written down once (public.arena_week_winners), by the first student who
--     opens the Arena after the week has ended, so past champions never change afterwards.
--   * eduverse_arena_week()    the table of this week, my own row, and last week's three winners
--   * eduverse_arena_titles()  how many times a player finished first, second and third
--
-- Fair play: the marks of a duel are worked out in each student's browser (see "FAIR PLAY" at the top of
-- duels-ranked.sql), so a determined cheat can win duels they did not earn. The tournament adds no new way to do that
-- and it is held back by the limits ranked duels already have on the server: the same two students can play at most
-- 3 ranked duels a day, one account at most 40 a day, the server chooses the questions, and leaving is a loss.
-- The tournament gives no XP and no credits, so a forged week wins nothing but a line on one table.
--
-- Privacy: other students only ever see a first name (letters only) and a player code, exactly as on the duel
-- leaderboard. Never an email, a surname or an account id. Only students who agreed to ranked play can have ranked
-- duels, so only they can appear. Suspended accounts are left out everywhere.
--
-- One small addition to an existing table: an INDEX on duel_matches (settled_at), so reading one week does not read
-- every duel ever played. It changes no column and no rule of that table.

do $$ begin
  if to_regclass('public.duel_matches') is null or to_regclass('public.duel_accounts') is null
     or to_regprocedure('public.eduverse_ranked__gate()') is null or to_regprocedure('public.eduverse_ranked__cfg()') is null
     or to_regprocedure('public.eduverse_ranked__name(uuid)') is null or to_regprocedure('public.eduverse_ranked__who(text)') is null
     or to_regprocedure('public.eduverse_ranked__touch(uuid)') is null
     or to_regprocedure('public.eduverse_ranked__limit(uuid, text, integer, interval, text)') is null then
    raise exception 'Run duels-ranked.sql first (the ranked duel step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- =================================================================================================================
create or replace function public.eduverse_arena__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tz',           'Asia/Karachi',  -- the ONE time zone of the tournament week (Monday 00:00 to Sunday 23:59 there)
    'win',          3,               -- points for a win
    'draw',         1,               -- points for a draw
    'loss',         0,               -- points for a loss
    'min_games',    1,               -- ranked duels a student needs in the week to be on the table
    'top',          50,              -- most rows the table gives
    'calls_10min',  60               -- times one student can ask for the table in 10 minutes
  )
$$;

-- The time "now". It is its own function so that the tests can set the clock; the site cannot call it.
create or replace function public.eduverse_arena__now()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select clock_timestamp()
$$;

-- The Monday (a calendar date in the tournament's time zone) of the week that holds the moment p_at.
create or replace function public.eduverse_arena__monday(p_at timestamptz)
returns date language sql stable set search_path = public, pg_temp as $$
  select date_trunc('week', p_at at time zone (public.eduverse_arena__cfg() ->> 'tz'))::date
$$;

-- The moment a calendar day starts (00:00) in the tournament's time zone.
create or replace function public.eduverse_arena__at(p_day date)
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select p_day::timestamp at time zone (public.eduverse_arena__cfg() ->> 'tz')
$$;

-- =================================================================================================================
-- Tables. Both closed: the site can only use the functions below.
-- =================================================================================================================

-- One row for each week that has been closed (also a week in which nobody played).
create table if not exists public.arena_weeks (
  week_start date primary key,                      -- the Monday of the week, in the tournament's time zone
  players integer not null default 0 check (players >= 0),
  closed_at timestamptz not null default now()
);

-- The top three of a closed week. Written once, never changed afterwards.
create table if not exists public.arena_week_winners (
  week_start date not null references public.arena_weeks(week_start) on delete cascade,
  pos smallint not null check (pos between 1 and 3),
  user_id uuid not null references auth.users(id) on delete cascade,
  points integer not null check (points >= 0),
  wins integer not null check (wins >= 0),
  draws integer not null check (draws >= 0),
  losses integer not null check (losses >= 0),
  games integer not null check (games >= 1),
  elo integer not null,
  primary key (week_start, pos),
  unique (week_start, user_id)
);
create index if not exists arena_week_winners_user_idx on public.arena_week_winners (user_id);

-- Reading one week of ranked duels must not read every duel ever played.
create index if not exists duel_matches_arena_idx on public.duel_matches (settled_at) where rated and settled_at is not null;

alter table public.arena_weeks enable row level security;
alter table public.arena_week_winners enable row level security;
revoke all on public.arena_weeks, public.arena_week_winners from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom).
-- =================================================================================================================

-- The table of the ranked duels that ENDED from p_from up to (not including) p_to, best first.
-- Left out: suspended accounts, accounts that never agreed to ranked play, and students with too few games.
-- elo is the student's general rating straight after their last ranked duel in that time, so the order of a
-- finished week can always be worked out again in exactly the same way.
create or replace function public.eduverse_arena__board(p_from timestamptz, p_to timestamptz)
returns table (pos integer, user_id uuid, points integer, wins integer, draws integer, losses integer, games integer, elo integer, first_win timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  with c as (select public.eduverse_arena__cfg() as cfg, (public.eduverse_ranked__cfg() ->> 'start')::integer as start_elo),
  g as (       -- one row for each player of each ranked duel: 1 = won, 0 = drew, -1 = lost
    select m.a as uid, case m.result when 'a' then 1 when 'draw' then 0 else -1 end as r, m.settled_at, m.id, m.a_after as after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
    union all
    select m.b, case m.result when 'b' then 1 when 'draw' then 0 else -1 end, m.settled_at, m.id, m.b_after
      from public.duel_matches m
     where m.rated and m.result is not null and m.settled_at is not null and m.settled_at >= p_from and m.settled_at < p_to
  ),
  s as (
    select g.uid,
           (count(*) filter (where g.r = 1))::integer as wins,
           (count(*) filter (where g.r = 0))::integer as draws,
           (count(*) filter (where g.r = -1))::integer as losses,
           count(*)::integer as games,
           min(g.settled_at) filter (where g.r = 1) as first_win,
           (array_agg(g.after order by g.settled_at desc, g.id desc))[1] as after
      from g group by g.uid
  ),
  t as (
    select s.uid, s.wins, s.draws, s.losses, s.games, s.first_win, coalesce(s.after, c.start_elo) as elo,
           s.wins * (c.cfg ->> 'win')::integer + s.draws * (c.cfg ->> 'draw')::integer + s.losses * (c.cfg ->> 'loss')::integer as points
      from s cross join c
      join public.duel_accounts a on a.user_id = s.uid and a.ranked_ok_at is not null
     where s.games >= (c.cfg ->> 'min_games')::integer
       and not exists (select 1 from public.account_bans b where b.user_id = s.uid)
  )
  select (row_number() over (order by t.points desc, t.wins desc, t.games asc, t.elo desc, t.first_win asc nulls last, t.uid))::integer,
         t.uid, t.points, t.wins, t.draws, t.losses, t.games, t.elo, t.first_win
    from t
$$;

-- Writes down the top three of every week that has ended and has not been closed yet. Called by the two site
-- functions, so the first student who opens the Arena after Sunday midnight closes the week. Safe when many students
-- do that at the same moment: one of them does the work under a lock, the others wait and find it done.
create or replace function public.eduverse_arena__close()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_this date := public.eduverse_arena__monday(public.eduverse_arena__now());
        v_prev date; v_last date; v_w date; v_first timestamptz; v_new integer; v_players integer;
begin
  v_prev := v_this - 7;
  select max(w.week_start) into v_last from public.arena_weeks w;
  if v_last is not null and v_last >= v_prev then return; end if;                 -- nearly always: nothing to do
  perform pg_advisory_xact_lock(hashtext('eduverse-arena-close'));
  select max(w.week_start) into v_last from public.arena_weeks w;                -- someone else may have done it while we waited
  if v_last is not null and v_last >= v_prev then return; end if;
  if v_last is not null then
    v_w := v_last + 7;
  else                                                                            -- the very first time: start at the first ranked duel
    select min(m.settled_at) into v_first from public.duel_matches m where m.rated and m.result is not null and m.settled_at is not null;
    v_w := least(coalesce(public.eduverse_arena__monday(v_first), v_prev), v_prev);
  end if;
  v_w := greatest(v_w, v_prev - 7 * 156);                                         -- never more than three years in one go
  while v_w <= v_prev loop
    select count(*) into v_players from public.eduverse_arena__board(public.eduverse_arena__at(v_w), public.eduverse_arena__at(v_w + 7));
    insert into public.arena_weeks (week_start, players) values (v_w, v_players) on conflict do nothing;
    get diagnostics v_new = row_count;
    if v_new = 1 then
      insert into public.arena_week_winners (week_start, pos, user_id, points, wins, draws, losses, games, elo)
      select v_w, b.pos, b.user_id, b.points, b.wins, b.draws, b.losses, b.games, b.elo
        from public.eduverse_arena__board(public.eduverse_arena__at(v_w), public.eduverse_arena__at(v_w + 7)) b
       where b.pos <= 3
      on conflict do nothing;
    end if;
    v_w := v_w + 7;
  end loop;
end $$;

-- =================================================================================================================
-- Functions the site calls.
-- =================================================================================================================

-- This week's tournament.
--   week_start, week_end   the moment the week starts and the moment it ends (the next Monday 00:00)
--   starts_on, ends_on     the same as calendar dates in the tournament's time zone (Monday and Sunday), tz = that zone
--   ends_in_secs           seconds until the table starts again from zero
--   total                  how many students are on this week's table
--   top                    the best p_limit (at most 50): pos, handle, name (first name), points, wins, draws, losses,
--                          games, elo, is_me
--   me                     my own row (pos, points, wins, draws, losses, games), or null when I have no ranked duel this week
--   last                   last week's top three (week_start, starts_on, winners: pos, handle, name, points, is_me),
--                          or null when nobody was on last week's table
--   rules                  the points for a win, a draw and a loss
create or replace function public.eduverse_arena_week(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_arena__cfg();
        v_lim integer; v_now timestamptz; v_this date; v_from timestamptz; v_to timestamptz;
        v_total integer; v_top jsonb; v_mine jsonb; v_last jsonb;
begin
  perform public.eduverse_ranked__limit(v_me, 'arena', (cfg ->> 'calls_10min')::integer, interval '10 minutes',
    'You are refreshing the tournament very often. Please wait a few minutes.');
  perform public.eduverse_ranked__touch(v_me);
  perform public.eduverse_arena__close();
  v_lim := least(greatest(coalesce(p_limit, (cfg ->> 'top')::integer), 1), (cfg ->> 'top')::integer);
  v_now := public.eduverse_arena__now();
  v_this := public.eduverse_arena__monday(v_now);
  v_from := public.eduverse_arena__at(v_this); v_to := public.eduverse_arena__at(v_this + 7);

  select count(*), coalesce(jsonb_agg(jsonb_build_object('pos', b.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(b.user_id),
           'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games, 'elo', b.elo,
           'is_me', b.user_id = v_me) order by b.pos) filter (where b.pos <= v_lim), '[]'::jsonb),
         (jsonb_agg(jsonb_build_object('pos', b.pos, 'points', b.points, 'wins', b.wins, 'draws', b.draws, 'losses', b.losses, 'games', b.games))
            filter (where b.user_id = v_me)) -> 0
    into v_total, v_top, v_mine
    from public.eduverse_arena__board(v_from, v_to) b
    join public.duel_accounts a on a.user_id = b.user_id;

  select jsonb_build_object('week_start', public.eduverse_arena__at(v_this - 7), 'starts_on', to_char(v_this - 7, 'YYYY-MM-DD'),
           'winners', jsonb_agg(jsonb_build_object('pos', w.pos, 'handle', a.handle, 'name', public.eduverse_ranked__name(w.user_id),
                        'points', w.points, 'is_me', w.user_id = v_me) order by w.pos))
    into v_last
    from public.arena_week_winners w
    join public.duel_accounts a on a.user_id = w.user_id
   where w.week_start = v_this - 7
     and not exists (select 1 from public.account_bans x where x.user_id = w.user_id);
  if v_last is null or v_last -> 'winners' is null or jsonb_typeof(v_last -> 'winners') <> 'array' then v_last := null; end if;

  return jsonb_build_object(
    'week_start', v_from, 'week_end', v_to,
    'starts_on', to_char(v_this, 'YYYY-MM-DD'), 'ends_on', to_char(v_this + 6, 'YYYY-MM-DD'), 'tz', cfg ->> 'tz',
    'ends_in_secs', greatest(0, ceil(extract(epoch from (v_to - v_now))))::integer,
    'total', coalesce(v_total, 0), 'top', coalesce(v_top, '[]'::jsonb), 'me', v_mine, 'last', v_last,
    'rules', jsonb_build_object('win', (cfg ->> 'win')::integer, 'draw', (cfg ->> 'draw')::integer, 'loss', (cfg ->> 'loss')::integer,
                                'min_games', (cfg ->> 'min_games')::integer));
end $$;

-- How often a player finished a week in the top three. With no code: the caller's own.
--   golds, silvers, bronzes   weeks finished first, second and third
--   last_week_pos             1, 2 or 3 when they were in the top three of the week that has just ended, else null
-- Unknown code or a suspended account: "That player was not found."
create or replace function public.eduverse_arena_titles(p_handle text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_me uuid := public.eduverse_ranked__gate(); cfg jsonb := public.eduverse_arena__cfg(); v_who uuid; v_this date;
begin
  perform public.eduverse_ranked__limit(v_me, 'arena-titles', (cfg ->> 'calls_10min')::integer, interval '10 minutes',
    'You are asking very often. Please wait a few minutes.');
  if p_handle is null or btrim(p_handle) = '' then v_who := v_me; else v_who := public.eduverse_ranked__who(p_handle); end if;
  perform public.eduverse_arena__close();
  v_this := public.eduverse_arena__monday(public.eduverse_arena__now());
  return (
    select jsonb_build_object(
             'golds',   (count(*) filter (where w.pos = 1))::integer,
             'silvers', (count(*) filter (where w.pos = 2))::integer,
             'bronzes', (count(*) filter (where w.pos = 3))::integer,
             'last_week_pos', (max(w.pos) filter (where w.week_start = v_this - 7))::integer)
      from public.arena_week_winners w where w.user_id = v_who);
end $$;

-- =================================================================================================================
-- Who may call what. Only signed-in students may call the two site functions; nobody may call the helpers or read the tables.
-- =================================================================================================================
revoke execute on function public.eduverse_arena__cfg(), public.eduverse_arena__now(), public.eduverse_arena__monday(timestamptz),
  public.eduverse_arena__at(date), public.eduverse_arena__board(timestamptz, timestamptz), public.eduverse_arena__close()
  from public, anon, authenticated;
revoke execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) from public, anon;
grant execute on function public.eduverse_arena_week(integer), public.eduverse_arena_titles(text) to authenticated;
