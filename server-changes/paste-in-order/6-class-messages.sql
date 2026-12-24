-- EduVerse server setup, file 6 of 6: classes of any size and the class board.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- EduVerse: classes of any size, and the class board (teacher messages with polls, pins, stars and "Got it").
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER the classes step (server-changes/classes.sql, which is inside paste-in-order file 2).
--
-- This is an UPGRADE. It is safe on a database that already has classes, students and results:
--   * no existing table is changed and no existing row is touched;
--   * ONE function of classes.sql is replaced: public.eduverse_class_join(text). It is the same function, line for line,
--     except that the number 60 written inside it is gone (see PART 1). classes.sql now carries the same new version;
--   * everything else here is new: new tables (all empty at first) and new functions.
--
-- PART 1. Classes of any size.
--   A class was limited to 60 students. Now it is not: the only limit left is a safety number (5,000), which lives in
--   public.eduverse_class_members_max() below. A big class is read in pages (the teacher's page asks for 50 students at a
--   time, with a search box), so a class of 500 opens as fast as a class of 5.
--
-- PART 2. The class board.
--   The TEACHER of a class writes messages to the class. Students read them. Students do NOT write text to the class
--   (this is a school site for teens): they take part with "Got it", a star, and a vote in the teacher's poll.
--   * send (no double posts: every send carries a key, and the same key always gives the same message), edit ("edited"
--     is shown), delete for everyone (the votes, stars and "Got it" marks on it go too), pin (up to 3 on top for everyone),
--     star and hide for me (private to each person), polls (2 to 6 choices, one choice or several, an optional closing time;
--     a student can change a vote until the poll closes), "Got it", and a count of unread messages.
--   * a poll is ANONYMOUS: nobody, not even the teacher, can ask this file who voted for what. The teacher sees totals and
--     how many students have not voted yet. A student sees the totals after voting, or when the poll has closed.
--   * the teacher sees "23 of 31 have seen it" and "18 got it": numbers only, never names.
--   * every text goes through the same word check as class names and assignment notes (public.eduverse_class_text_ok).
--     Links, e-mail addresses and phone numbers are refused by that check. Text only: no pictures, no files.
--     The board refuses to take a message at all when that word check is missing from the database (it is part of the
--     "My tests" step, paste-in-order file 1, which is already in place on the live site).
--   * a student who leaves or is removed loses the board at once, and their votes, stars and marks are deleted.
--   * an archived class has a read-only board (the teacher can still delete a message; stars and "hide" still work).
--
-- THE NUMBERS (all in public.eduverse_class_board__cfg() below; change them there and run the file again):
--   message length 1,000 characters · 3 pinned messages per class · 30 messages a page · 3,000 messages kept per class
--   poll: question up to 200 characters, 2 to 6 choices of up to 80 characters, closing time between 5 minutes and 60 days
--   teacher, across all classes: 30 messages an hour, 100 a day, 15 polls a day, 60 edits an hour, 60 pin changes an hour
--   each person: 20 votes a minute, 60 stars / hides / "Got it" a minute

-- =================================================================================================================
-- PART 1: classes of any size
-- =================================================================================================================

-- THE SAFETY NUMBER for the size of one class. (classes.sql has the same function with the same number.)
create or replace function public.eduverse_class_members_max()
returns integer language sql immutable set search_path = public, pg_temp as $$ select 5000 $$;

-- Join a class with its code. The same function as in classes.sql; the size limit is the safety number above.
create or replace function public.eduverse_class_join(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype; v_n integer;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if (select count(*) from public.class_join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'Too many wrong codes. Try again in an hour.'; end if;
  select * into c from public.classes where code = upper(btrim(coalesce(p_code, '')));
  if c.id is null then
    insert into public.class_join_fails (user_id) values (auth.uid());
    delete from public.class_join_fails where at < now() - interval '1 day';
    return null;
  end if;
  if c.archived then raise exception 'This class has been closed by the teacher.'; end if;
  if c.owner_id = auth.uid() then raise exception 'You are the teacher of this class.'; end if;
  perform pg_advisory_xact_lock(hashtext(c.id::text));
  if exists (select 1 from public.class_members where class_id = c.id and user_id = auth.uid()) then raise exception 'You are already in this class.'; end if;
  if (select count(*) from public.class_members where user_id = auth.uid()) >= 10 then raise exception 'You can be in up to 10 classes. Leave one first.'; end if;
  select count(*) into v_n from public.class_members where class_id = c.id;
  if v_n >= public.eduverse_class_members_max() then raise exception 'This class is full. Please tell your teacher.'; end if;
  insert into public.class_members (class_id, user_id) values (c.id, auth.uid());
  return jsonb_build_object('id', c.id, 'name', c.name);
end $$;

-- The students of one class with the name the teacher sees: the FIRST NAME only, and "Sara", "Sara 2" for two students
-- with the same first name (the same rule, in the same order, as public.eduverse_class_detail). Internal.
create or replace function public.eduverse_class__names(p_class uuid)
returns table (user_id uuid, mid uuid, name text, nm text, rn bigint, joined_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.user_id, r.mid, case when r.rn > 1 then r.nm || ' ' || r.rn else r.nm end, r.nm, r.rn, r.joined_at
    from (select m.user_id, m.mid, m.joined_at, x.nm,
                 row_number() over (partition by lower(x.nm) order by m.joined_at, m.mid) as rn
            from public.class_members m
            left join public.profiles p on p.id = m.user_id
            cross join lateral (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm) x
           where m.class_id = p_class) r $$;

-- The same students with how many of the newest 60 assignments each has done and their average in percent. Internal.
create or replace function public.eduverse_class__stats(p_class uuid)
returns table (user_id uuid, mid uuid, name text, nm text, rn bigint, joined_at timestamptz, done integer, avg numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with a as (select id from public.class_assignments where class_id = p_class order by created_at desc limit 60),
       r as (select x.user_id, count(*)::integer as done, round(avg(100.0 * x.score / x.total), 1) as avg
               from public.class_results x join a on a.id = x.assignment_id group by x.user_id)
  select n.user_id, n.mid, n.name, n.nm, n.rn, n.joined_at, coalesce(r.done, 0), r.avg
    from public.eduverse_class__names(p_class) n left join r on r.user_id = n.user_id $$;

-- The teacher's page for one class, without the list of students: the class, how many students it has, the newest 60
-- assignments (each with how many have done it and the class average), and who has not started or is finding it hard
-- (a count, and the first 8 first names).
create or replace function public.eduverse_class_overview(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype;
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  return (
    with s as (select * from public.eduverse_class__stats(c.id)),
         a as (select * from public.class_assignments where class_id = c.id order by created_at desc limit 60)
    select jsonb_build_object(
      'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code, 'archived', c.archived, 'created_at', c.created_at),
      'students', (select count(*) from s),
      'members_max', public.eduverse_class_members_max(),
      'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
          'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at, 'done', coalesce(d.n, 0), 'avg', d.avg) order by a.created_at desc)
        from a left join lateral (select count(*) as n, round(avg(100.0 * r.score / r.total), 1) as avg
                                    from public.class_results r join s on s.user_id = r.user_id where r.assignment_id = a.id) d on true), '[]'::jsonb),
      'not_started', jsonb_build_object('n', (select count(*) from s where s.done = 0),
        'names', coalesce((select jsonb_agg(t.name order by t.o) from (select s.name, row_number() over (order by lower(s.nm), s.rn, s.mid) as o
                             from s where s.done = 0 order by o limit 8) t), '[]'::jsonb)),
      'low', jsonb_build_object('n', (select count(*) from s where s.avg < 40),
        'names', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'avg', t.avg) order by t.o) from (select s.name, s.avg, row_number() over (order by s.avg, lower(s.nm), s.rn, s.mid) as o
                             from s where s.avg < 40 order by o limit 8) t), '[]'::jsonb))));
end $$;

-- One page of the students of a class, for the teacher. p_sort: 'name' (A to Z), 'high' (highest average first),
-- 'low' (lowest average first), 'missing' (the most not done first). p_search: a part of a first name. p_cells: also give
-- every score of these students (for the results table and the CSV file). At most 100 students a page.
create or replace function public.eduverse_class_students(p_class uuid, p_offset integer default 0, p_limit integer default 50,
  p_sort text default 'name', p_search text default '', p_cells boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_off integer := greatest(coalesce(p_offset, 0), 0); v_lim integer := least(greatest(coalesce(p_limit, 50), 1), 100);
        v_sort text := coalesce(p_sort, 'name'); v_q text := lower(left(btrim(coalesce(p_search, '')), 40));
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  return (
    with s as (select * from public.eduverse_class__stats(p_class)),
         f as (select s.*, row_number() over (order by
                   case when v_sort = 'high' then -coalesce(s.avg, -1) end,
                   case when v_sort = 'low' then coalesce(s.avg, 999) end,
                   case when v_sort = 'missing' then s.done end,
                   lower(s.nm), s.rn, s.mid) as pos
                 from s where v_q = '' or position(v_q in lower(s.name)) > 0),
         pg as (select * from f where f.pos > v_off and f.pos <= v_off + v_lim),
         a as (select id from public.class_assignments where class_id = p_class order by created_at desc limit 60)
    select jsonb_build_object('total', (select count(*) from s), 'matched', (select count(*) from f), 'offset', v_off, 'limit', v_lim,
      'rows', coalesce((select jsonb_agg(jsonb_build_object('mid', pg.mid, 'name', pg.name, 'joined_at', pg.joined_at, 'done', pg.done, 'avg', pg.avg)
          || case when coalesce(p_cells, false) then jsonb_build_object('cells', coalesce((select jsonb_agg(jsonb_build_object('aid', r.assignment_id,
                 'score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at))
               from public.class_results r join a on a.id = r.assignment_id where r.user_id = pg.user_id), '[]'::jsonb)) else '{}'::jsonb end
          order by pg.pos) from pg), '[]'::jsonb)));
end $$;

-- =================================================================================================================
-- PART 2: the class board
-- =================================================================================================================

-- THE NUMBERS of the board. Change them here, then run the whole file again.
create or replace function public.eduverse_class_board__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'body_max', 1000,       -- longest message, in characters
    'pins_max', 3,          -- pinned messages per class
    'page', 30,             -- messages a page
    'board_max', 3000,      -- messages kept per class (the teacher deletes old ones to make room)
    'poll_q_max', 200,      -- longest poll question
    'poll_opt_max', 80,     -- longest poll choice
    'poll_opts_min', 2, 'poll_opts_max', 6,
    'poll_days_max', 60,    -- a poll can stay open this many days at most when it has a closing time
    'send_hour', 30,        -- messages per teacher per hour (all classes together)
    'send_day', 100,        -- messages per teacher per day
    'polls_day', 15,        -- polls per teacher per day
    'edits_hour', 60,       -- edits per teacher per hour
    'pins_hour', 60,        -- pin and unpin per teacher per hour
    'votes_min', 20,        -- votes (and vote changes) per person per minute
    'marks_min', 60         -- stars, hides and "Got it" per person per minute
  )
$$;

create table if not exists public.class_messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,            -- the order of messages; a higher number is a newer message
  class_id uuid not null references public.classes(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  client_key text not null check (char_length(client_key) between 8 and 64),  -- the key of one send: the same key is the same message
  poll jsonb,                                         -- null, or {"q": "question", "options": ["a", "b"], "multi": false}
  poll_closes_at timestamptz,
  poll_closed_at timestamptz,
  pinned_at timestamptz,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists class_messages_key_idx on public.class_messages (class_id, client_key);
create unique index if not exists class_messages_seq_idx on public.class_messages (class_id, seq);
create index if not exists class_messages_pin_idx on public.class_messages (class_id) where pinned_at is not null;

-- One row per choice a student ticked (a poll with several choices gives several rows).
create table if not exists public.class_message_votes (
  message_id uuid not null references public.class_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice smallint not null check (choice between 0 and 5),
  at timestamptz not null default now(),
  primary key (message_id, user_id, choice)
);
create index if not exists class_message_votes_user_idx on public.class_message_votes (user_id);

-- What one person did with one message: a star, "hide for me", "Got it". Private to that person.
create table if not exists public.class_message_marks (
  message_id uuid not null references public.class_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  starred boolean not null default false,
  hidden boolean not null default false,
  got_at timestamptz,
  primary key (message_id, user_id)
);
create index if not exists class_message_marks_user_idx on public.class_message_marks (user_id);

-- How far each student has read the board of a class.
create table if not exists public.class_board_reads (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seq bigint not null default 0,
  at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_board_reads_seq_idx on public.class_board_reads (class_id, last_seq);

-- A number per class that goes up whenever the teacher changes the board (the website asks for it to know when to refresh).
create table if not exists public.class_board_state (
  class_id uuid primary key references public.classes(id) on delete cascade,
  rev bigint not null default 0
);

-- A short diary for the limits ("30 messages an hour") and for the send keys. Old lines are removed as people use the board.
create table if not exists public.class_board_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) <= 12),
  key text not null default '' check (char_length(key) <= 120),
  at timestamptz not null default now()
);
create index if not exists class_board_log_idx on public.class_board_log (user_id, kind, at desc);
create index if not exists class_board_log_at_idx on public.class_board_log (at);

alter table public.class_messages enable row level security;
alter table public.class_message_votes enable row level security;
alter table public.class_message_marks enable row level security;
alter table public.class_board_reads enable row level security;
alter table public.class_board_state enable row level security;
alter table public.class_board_log enable row level security;
revoke all on public.class_messages, public.class_message_votes, public.class_message_marks, public.class_board_reads,
  public.class_board_state, public.class_board_log from anon, authenticated;

-- ---------------------------------------------------------------- small helpers (internal)

-- A student left or was removed: their votes, stars, marks and reading place for that class go at once.
create or replace function public.eduverse_class__member_gone()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.class_message_votes v using public.class_messages m
   where m.class_id = old.class_id and v.message_id = m.id and v.user_id = old.user_id;
  delete from public.class_message_marks k using public.class_messages m
   where m.class_id = old.class_id and k.message_id = m.id and k.user_id = old.user_id;
  delete from public.class_board_reads where class_id = old.class_id and user_id = old.user_id;
  return old;
end $$;
drop trigger if exists class_members_board_gone on public.class_members;
create trigger class_members_board_gone after delete on public.class_members
  for each row execute function public.eduverse_class__member_gone();

-- Who the signed-in person is in this class: 'teacher' (it is their class and they are a verified educator) or
-- 'student' (a member). Anyone else gets "not found": the same words whether the class exists or not.
create or replace function public.eduverse_class__role(p_class uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then
    perform public.eduverse_class_need_teacher();
    return 'teacher';
  end if;
  if exists (select 1 from public.class_members where class_id = p_class and user_id = auth.uid()) then return 'student'; end if;
  raise exception 'That class was not found.';
end $$;

-- Several lines of text: line breaks kept, other control characters and invisible characters removed, spaces at the
-- ends of lines and more than one empty line in a row removed.
create or replace function public.eduverse_class_block(p text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
           replace(replace(coalesce(p, ''), E'\r\n', E'\n'), E'\r', E'\n'),
           '[\x01-\x09\x0B-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]', ' ', 'g'),
           ' +\n', E'\n', 'g'), '\n +\n', E'\n\n', 'g'), '\n{3,}', E'\n\n', 'g'), E' \n') $$;

-- Counts one action in the diary and refuses when there were too many. Internal.
create or replace function public.eduverse_class__limit(p_kind text, p_max integer, p_within interval, p_error text, p_key text default '')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.class_board_log where user_id = auth.uid() and kind = p_kind and at > now() - p_within) >= p_max then
    raise exception '%', p_error; end if;
  insert into public.class_board_log (user_id, kind, key) values (auth.uid(), p_kind, coalesce(p_key, ''));
end $$;

create or replace function public.eduverse_class__bump(p_class uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.class_board_state (class_id, rev) values (p_class, 1)
  on conflict (class_id) do update set rev = public.class_board_state.rev + 1 $$;

-- How many messages a student has not seen yet in one class (only messages sent after they joined). Internal.
create or replace function public.eduverse_class__unread(p_class uuid, p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.class_messages m
   where m.class_id = p_class
     and m.seq > coalesce((select r.last_seq from public.class_board_reads r where r.class_id = p_class and r.user_id = p_user), 0)
     and m.created_at > coalesce((select k.joined_at from public.class_members k where k.class_id = p_class and k.user_id = p_user), 'infinity'::timestamptz) $$;

-- One message as the signed-in person may see it. Poll totals are given to the teacher, to a student who has voted and
-- to everyone once the poll is closed. "seen" and "got it" numbers are given to the teacher only. Internal.
create or replace function public.eduverse_class__msg(m public.class_messages, p_role text, p_members integer, p_last bigint, p_joined timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare k public.class_message_marks%rowtype; o jsonb; v_poll jsonb; v_mine jsonb; v_closed boolean; v_voters integer; v_n integer;
begin
  select * into k from public.class_message_marks where message_id = m.id and user_id = auth.uid();
  o := jsonb_build_object('id', m.id, 'seq', m.seq, 'body', m.body, 'at', m.created_at, 'edited_at', m.edited_at,
    'pinned', m.pinned_at is not null, 'starred', coalesce(k.starred, false), 'hidden', coalesce(k.hidden, false),
    'got', k.got_at is not null,
    'is_new', p_role = 'student' and m.seq > coalesce(p_last, 0) and p_joined is not null and m.created_at > p_joined);
  if m.poll is not null then
    v_n := jsonb_array_length(m.poll -> 'options');
    v_closed := m.poll_closed_at is not null or (m.poll_closes_at is not null and m.poll_closes_at <= now());
    select coalesce(jsonb_agg(v.choice order by v.choice), '[]'::jsonb) into v_mine
      from public.class_message_votes v where v.message_id = m.id and v.user_id = auth.uid();
    v_poll := jsonb_build_object('q', m.poll ->> 'q', 'options', m.poll -> 'options', 'multi', coalesce((m.poll ->> 'multi')::boolean, false),
      'closes_at', m.poll_closes_at, 'closed', v_closed, 'mine', v_mine);
    if p_role = 'teacher' or v_closed or jsonb_array_length(v_mine) > 0 then
      select count(distinct v.user_id) into v_voters from public.class_message_votes v where v.message_id = m.id;
      v_poll := v_poll || jsonb_build_object('voters', v_voters, 'counts',
        (select jsonb_agg(coalesce(c.n, 0) order by g.i) from generate_series(0, v_n - 1) g(i)
           left join (select v.choice, count(*) as n from public.class_message_votes v where v.message_id = m.id group by v.choice) c on c.choice = g.i));
      if p_role = 'teacher' then v_poll := v_poll || jsonb_build_object('members', p_members, 'waiting', greatest(p_members - v_voters, 0)); end if;
    end if;
    o := o || jsonb_build_object('poll', v_poll);
  end if;
  if p_role = 'teacher' then
    o := o || jsonb_build_object('key', m.client_key, 'stats', jsonb_build_object('members', p_members,
      'seen', (select count(*) from public.class_board_reads r where r.class_id = m.class_id and r.last_seq >= m.seq),
      'got', (select count(*) from public.class_message_marks g where g.message_id = m.id and g.got_at is not null)));
  end if;
  return o;
end $$;

-- The same, for the functions that change one message and give it back.
create or replace function public.eduverse_class__msg_now(p_message uuid, p_role text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.eduverse_class__msg(m, p_role, (select count(*)::integer from public.class_members k where k.class_id = m.class_id),
           case when p_role = 'student' then (select r.last_seq from public.class_board_reads r where r.class_id = m.class_id and r.user_id = auth.uid()) end,
           case when p_role = 'student' then (select k.joined_at from public.class_members k where k.class_id = m.class_id and k.user_id = auth.uid()) end)
    from public.class_messages m where m.id = p_message $$;

-- The board carries a teacher's own words to students, so it only works when the word check is there
-- (public.eduverse_text_ok, from the "My tests" step in paste-in-order file 1). Internal.
create or replace function public.eduverse_class__need_word_check()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if to_regprocedure('public.eduverse_text_ok(text)') is null then
    raise exception 'The class board cannot take messages yet: the word check is not set up. Please tell the site owner.'; end if;
end $$;

-- Checks one message text and gives it back cleaned. Internal.
create or replace function public.eduverse_class__body(p_body text, p_has_poll boolean)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text := public.eduverse_class_block(p_body); v_max integer := (public.eduverse_class_board__cfg() ->> 'body_max')::integer;
begin
  perform public.eduverse_class__need_word_check();
  if v = '' and not coalesce(p_has_poll, false) then raise exception 'Write a message first.'; end if;
  if char_length(v) > v_max then raise exception 'Your message is too long. It can have up to % characters.', to_char(v_max, 'FM999,999'); end if;
  if v <> '' and not public.eduverse_class_text_ok(v, false) then
    raise exception 'Your message has something that is not allowed on EduVerse. Please change it.'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------- reading the board

-- One page of the board (newest first). p_before: give messages older than this "seq" (for "Show older").
-- p_filter: 'all', 'starred', 'polls' or 'hidden' (my own stars and hides). The first page of 'all' also carries the
-- pinned messages, which are not repeated in the list under them.
create or replace function public.eduverse_class_board(p_class uuid, p_before bigint default null, p_filter text default 'all', p_limit integer default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.eduverse_class__role(p_class); cfg jsonb := public.eduverse_class_board__cfg();
        c public.classes%rowtype; v_members integer; v_last bigint; v_joined timestamptz;
        v_f text := case when p_filter in ('starred', 'polls', 'hidden') then p_filter else 'all' end;
        v_lim integer := least(greatest(coalesce(p_limit, (cfg ->> 'page')::integer), 1), 60);
        v_list jsonb; v_more boolean; v_pinned jsonb := '[]'::jsonb; v_star integer; v_hid integer;
begin
  select * into c from public.classes where id = p_class;
  select count(*) into v_members from public.class_members where class_id = p_class;
  if v_role = 'student' then
    select k.joined_at into v_joined from public.class_members k where k.class_id = p_class and k.user_id = auth.uid();
    select coalesce((select r.last_seq from public.class_board_reads r where r.class_id = p_class and r.user_id = auth.uid()), 0) into v_last;
  end if;
  with x as (select m.id, m.seq from public.class_messages m
              left join public.class_message_marks k on k.message_id = m.id and k.user_id = auth.uid()
             where m.class_id = p_class and (p_before is null or m.seq < p_before)
               and case v_f when 'hidden' then coalesce(k.hidden, false)
                            when 'starred' then coalesce(k.starred, false) and not coalesce(k.hidden, false)
                            when 'polls' then m.poll is not null and not coalesce(k.hidden, false)
                            else m.pinned_at is null and not coalesce(k.hidden, false) end
             order by m.seq desc limit v_lim + 1),
       y as (select x.id from x order by x.seq desc limit v_lim)
  select coalesce((select jsonb_agg(public.eduverse_class__msg(m, v_role, v_members, v_last, v_joined) order by m.seq desc)
                     from y join public.class_messages m on m.id = y.id), '[]'::jsonb),
         (select count(*) from x) > v_lim
    into v_list, v_more;
  if p_before is null and v_f = 'all' then
    select coalesce(jsonb_agg(public.eduverse_class__msg(m, v_role, v_members, v_last, v_joined) order by m.pinned_at desc, m.seq desc), '[]'::jsonb) into v_pinned
      from public.class_messages m
     where m.class_id = p_class and m.pinned_at is not null
       and not exists (select 1 from public.class_message_marks k where k.message_id = m.id and k.user_id = auth.uid() and k.hidden);
  end if;
  select count(*) filter (where k.starred and not k.hidden), count(*) filter (where k.hidden) into v_star, v_hid
    from public.class_message_marks k join public.class_messages m on m.id = k.message_id
   where k.user_id = auth.uid() and m.class_id = p_class;
  return jsonb_build_object(
    'role', v_role,
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'archived', c.archived, 'students', v_members)
      || case when v_role = 'student' then jsonb_build_object('teacher', coalesce(nullif(left(btrim(regexp_replace(coalesce(
           (select tp.full_name from public.profiles tp where tp.id = c.owner_id), ''), '[[:cntrl:]]', ' ', 'g')), 40), ''), 'Your teacher')) else '{}'::jsonb end,
    'filter', v_f,
    'rev', coalesce((select s.rev from public.class_board_state s where s.class_id = p_class), 0),
    'top', coalesce((select max(m.seq) from public.class_messages m where m.class_id = p_class), 0),
    'total', (select count(*) from public.class_messages m where m.class_id = p_class),
    'last_read', coalesce(v_last, 0),
    'unread', case when v_role = 'student' then public.eduverse_class__unread(p_class, auth.uid()) else 0 end,
    'starred_n', v_star, 'hidden_n', v_hid,
    'pinned', v_pinned, 'messages', v_list, 'more', v_more,
    'limits', jsonb_build_object('body_max', cfg -> 'body_max', 'pins_max', cfg -> 'pins_max', 'page', cfg -> 'page',
      'poll_q_max', cfg -> 'poll_q_max', 'poll_opt_max', cfg -> 'poll_opt_max', 'poll_opts_min', cfg -> 'poll_opts_min', 'poll_opts_max', cfg -> 'poll_opts_max',
      'poll_days_max', cfg -> 'poll_days_max', 'board_max', cfg -> 'board_max'));
end $$;

-- "Anything new?" A very small answer: the board's change number, my unread count and whether the class is archived.
create or replace function public.eduverse_class_board_check(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.eduverse_class__role(p_class);
begin
  return jsonb_build_object(
    'rev', coalesce((select s.rev from public.class_board_state s where s.class_id = p_class), 0),
    'top', coalesce((select max(m.seq) from public.class_messages m where m.class_id = p_class), 0),
    'archived', (select c.archived from public.classes c where c.id = p_class),
    'unread', case when v_role = 'student' then public.eduverse_class__unread(p_class, auth.uid()) else 0 end);
end $$;

-- My unread count in every class I am a student in (for the numbers on the class cards and in the menu).
create or replace function public.eduverse_class_unread()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.class_id, 'unread', public.eduverse_class__unread(k.class_id, auth.uid())) order by k.joined_at)
    from public.class_members k join public.classes c on c.id = k.class_id and not c.archived
   where k.user_id = auth.uid()), '[]'::jsonb);
end $$;

-- "I have read the board up to here." Only ever moves forward. Students only (a teacher has nothing unread).
create or replace function public.eduverse_class_board_read(p_class uuid, p_seq bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_top bigint; v_seq bigint;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then return jsonb_build_object('unread', 0); end if;
  perform 1 from public.class_members where class_id = p_class and user_id = auth.uid() for key share;
  if not found then raise exception 'That class was not found.'; end if;
  select coalesce(max(m.seq), 0) into v_top from public.class_messages m where m.class_id = p_class;
  v_seq := least(greatest(coalesce(p_seq, 0), 0), v_top);
  if v_seq > 0 then
    insert into public.class_board_reads as r (class_id, user_id, last_seq) values (p_class, auth.uid(), v_seq)
    on conflict (class_id, user_id) do update set last_seq = excluded.last_seq, at = now() where r.last_seq < excluded.last_seq;
  end if;
  return jsonb_build_object('unread', public.eduverse_class__unread(p_class, auth.uid()));
end $$;

-- ---------------------------------------------------------------- the teacher writes

-- Send a message to the class. p_key is made by the website for this one send: sending the same key again (a double
-- tap, a slow network, "try again") never makes a second message, it gives back the first one.
-- p_poll (optional): {"q": "question", "options": ["a", "b", ...], "multi": false, "closes_at": "2027-01-31T10:00:00Z" or null}
create or replace function public.eduverse_class_board_send(p_class uuid, p_body text, p_key text, p_poll jsonb default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cfg jsonb := public.eduverse_class_board__cfg(); c public.classes%rowtype; m public.class_messages%rowtype;
        v_key text := btrim(coalesce(p_key, '')); v_body text; v_poll jsonb; v_q text; v_opts text[]; v_n integer; v_multi boolean := false;
        v_closes timestamptz; v_has_poll boolean := p_poll is not null and jsonb_typeof(p_poll) = 'object';
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  if v_key !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'That message could not be sent. Please try again.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-board-' || p_class::text));
  -- the same send again: answer with the message that is already there
  select * into m from public.class_messages where class_id = p_class and client_key = v_key;
  if m.id is not null then
    return jsonb_build_object('id', m.id, 'again', true, 'message', public.eduverse_class__msg_now(m.id, 'teacher'));
  end if;
  if exists (select 1 from public.class_board_log where user_id = auth.uid() and kind = 'send' and key = p_class::text || ':' || v_key) then
    return jsonb_build_object('id', null, 'again', true, 'gone', true);   -- it was sent, then deleted
  end if;
  if c.archived then raise exception 'This class is archived, so its board is read only. Restore the class to send a message.'; end if;
  perform public.eduverse_class__need_word_check();

  if v_has_poll then
    v_q := public.eduverse_class_line(p_poll ->> 'q', 4000);
    if v_q = '' then raise exception 'Write the question for your poll.'; end if;
    if char_length(v_q) > (cfg ->> 'poll_q_max')::integer then raise exception 'Your poll question is too long. It can have up to % characters.', cfg ->> 'poll_q_max'; end if;
    if jsonb_typeof(p_poll -> 'options') is distinct from 'array' or jsonb_array_length(p_poll -> 'options') > 20 then
      raise exception 'A poll needs % to % choices.', cfg ->> 'poll_opts_min', cfg ->> 'poll_opts_max'; end if;
    select array_agg(t.o order by t.ord) into v_opts
      from (select public.eduverse_class_line(e.value, 4000) as o, e.ord from jsonb_array_elements_text(p_poll -> 'options') with ordinality e(value, ord)) t
     where t.o <> '';
    v_n := coalesce(array_length(v_opts, 1), 0);
    if v_n < (cfg ->> 'poll_opts_min')::integer or v_n > (cfg ->> 'poll_opts_max')::integer then
      raise exception 'A poll needs % to % choices.', cfg ->> 'poll_opts_min', cfg ->> 'poll_opts_max'; end if;
    if exists (select 1 from unnest(v_opts) o where char_length(o) > (cfg ->> 'poll_opt_max')::integer) then
      raise exception 'A poll choice is too long. Each one can have up to % characters.', cfg ->> 'poll_opt_max'; end if;
    if (select count(distinct lower(o)) from unnest(v_opts) o) < v_n then raise exception 'Two choices of your poll are the same. Please change one.'; end if;
    if not public.eduverse_class_text_ok(v_q, false) or exists (select 1 from unnest(v_opts) o where not public.eduverse_class_text_ok(o, false)) then
      raise exception 'Your poll has something that is not allowed on EduVerse. Please change it.'; end if;
    v_multi := coalesce(p_poll -> 'multi' = 'true'::jsonb, false);
    if coalesce(p_poll ->> 'closes_at', '') <> '' then
      begin v_closes := (p_poll ->> 'closes_at')::timestamptz;
      exception when others then raise exception 'The closing time of your poll was not understood. Please choose it again.'; end;
      if v_closes < now() + interval '4 minutes' then raise exception 'Choose a closing time at least 5 minutes from now.'; end if;
      if v_closes > now() + make_interval(days => (cfg ->> 'poll_days_max')::integer) then
        raise exception 'A poll can stay open for up to % days.', cfg ->> 'poll_days_max'; end if;
    end if;
    v_poll := jsonb_build_object('q', v_q, 'options', to_jsonb(v_opts), 'multi', v_multi);
  end if;
  v_body := public.eduverse_class__body(p_body, v_has_poll);

  if (select count(*) from public.class_messages where class_id = p_class) >= (cfg ->> 'board_max')::integer then
    raise exception 'This board is full (% messages). Delete some old messages first.', to_char((cfg ->> 'board_max')::integer, 'FM999,999'); end if;
  if (select count(*) from public.class_board_log where user_id = auth.uid() and kind = 'send' and at > now() - interval '1 day') >= (cfg ->> 'send_day')::integer then
    raise exception 'You have sent % messages today, which is the most allowed in a day. Please send more tomorrow.', cfg ->> 'send_day'; end if;
  if v_has_poll then
    perform public.eduverse_class__limit('poll', (cfg ->> 'polls_day')::integer, interval '1 day',
      'You have made ' || (cfg ->> 'polls_day') || ' polls today, which is the most allowed in a day. You can still send a message without a poll.');
  end if;
  perform public.eduverse_class__limit('send', (cfg ->> 'send_hour')::integer, interval '1 hour',
    'You have sent a lot of messages in the last hour. Please wait a little before sending more.', p_class::text || ':' || v_key);
  delete from public.class_board_log where at < now() - interval '2 days';

  insert into public.class_messages (class_id, author_id, body, client_key, poll, poll_closes_at)
    values (p_class, auth.uid(), v_body, v_key, v_poll, v_closes) returning * into m;
  perform public.eduverse_class__bump(p_class);
  return jsonb_build_object('id', m.id, 'again', false, 'message', public.eduverse_class__msg_now(m.id, 'teacher'));
end $$;

-- The teacher's own message with this id, locked for a change. Raises when it is not theirs or is gone. Internal.
create or replace function public.eduverse_class__own_message(p_message uuid, p_need_open boolean)
returns public.class_messages language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_class uuid; v_arch boolean;
begin
  perform public.eduverse_class_need_teacher();
  select x.class_id, c.archived into v_class, v_arch from public.class_messages x join public.classes c on c.id = x.class_id
   where x.id = p_message and c.owner_id = auth.uid();
  if v_class is null then raise exception 'That message was not found. It may have been deleted.'; end if;
  if p_need_open and v_arch then raise exception 'This class is archived, so its board is read only. Restore the class to change it.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-board-' || v_class::text));
  select * into m from public.class_messages where id = p_message for update;
  if m.id is null then raise exception 'That message was not found. It may have been deleted.'; end if;
  return m;
end $$;

-- Change the text of a message. Everyone then sees "edited". (The poll of a message cannot be changed: delete the
-- message and send a new one.)
create or replace function public.eduverse_class_board_edit(p_message uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true); v_body text;
begin
  v_body := public.eduverse_class__body(p_body, m.poll is not null);
  if v_body is distinct from m.body then
    perform public.eduverse_class__limit('edit', (public.eduverse_class_board__cfg() ->> 'edits_hour')::integer, interval '1 hour',
      'You have edited a lot of messages in the last hour. Please wait a little.');
    update public.class_messages set body = v_body, edited_at = now() where id = m.id;
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- Delete a message for everyone. Its votes, stars and "Got it" marks go with it. Deleting twice is fine.
create or replace function public.eduverse_class_board_delete(p_message uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_class uuid;
begin
  perform public.eduverse_class_need_teacher();
  select x.class_id into v_class from public.class_messages x join public.classes c on c.id = x.class_id
   where x.id = p_message and c.owner_id = auth.uid();
  if v_class is null then return jsonb_build_object('deleted', false); end if;   -- already gone (or never yours): nothing to do
  perform pg_advisory_xact_lock(hashtext('class-board-' || v_class::text));
  delete from public.class_messages where id = p_message;
  perform public.eduverse_class__bump(v_class);
  return jsonb_build_object('deleted', true);
end $$;

-- Pin a message to the top of the board for everyone, or take the pin off.
create or replace function public.eduverse_class_board_pin(p_message uuid, p_on boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true); cfg jsonb := public.eduverse_class_board__cfg();
        v_on boolean := coalesce(p_on, true);
begin
  if v_on is distinct from (m.pinned_at is not null) then
    if v_on and (select count(*) from public.class_messages where class_id = m.class_id and pinned_at is not null) >= (cfg ->> 'pins_max')::integer then
      raise exception 'You can pin up to % messages. Take the pin off one first.', cfg ->> 'pins_max'; end if;
    perform public.eduverse_class__limit('pin', (cfg ->> 'pins_hour')::integer, interval '1 hour', 'You have pinned and unpinned a lot in the last hour. Please wait a little.');
    update public.class_messages set pinned_at = case when v_on then now() end where id = m.id;
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- Close the poll of a message now. Nobody can vote or change a vote after that; everyone then sees the totals.
create or replace function public.eduverse_class_poll_close(p_message uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages := public.eduverse_class__own_message(p_message, true);
begin
  if m.poll is null then raise exception 'That message has no poll.'; end if;
  if m.poll_closed_at is null then
    update public.class_messages set poll_closed_at = clock_timestamp() where id = m.id;   -- the real moment: after every vote that was on its way
    perform public.eduverse_class__bump(m.class_id);
  end if;
  return public.eduverse_class__msg_now(m.id, 'teacher');
end $$;

-- ---------------------------------------------------------------- everyone in the class takes part

-- Vote in a poll, or change my vote (the new choices replace the old ones). p_choices: the numbers of the choices,
-- starting at 0. One number for a one-choice poll, one or more for a poll with several choices.
create or replace function public.eduverse_class_poll_vote(p_message uuid, p_choices integer[])
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_ch integer[]; v_n integer; v_arch boolean; v_in boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  -- the message stays as it is until this vote is saved (a "close poll" or a delete waits, or is seen here)
  select * into m from public.class_messages where id = p_message for share;
  if m.id is not null then
    perform 1 from public.class_members where class_id = m.class_id and user_id = auth.uid() for key share;
    v_in := found;
    if not v_in and exists (select 1 from public.classes where id = m.class_id and owner_id = auth.uid()) then
      raise exception 'Teachers do not vote in their own poll. You see the totals as the votes come in.'; end if;
  end if;
  if not v_in then raise exception 'That message was not found. It may have been deleted.'; end if;
  select c.archived into v_arch from public.classes c where c.id = m.class_id;
  if v_arch then raise exception 'This class is archived, so voting is closed.'; end if;
  if m.poll is null then raise exception 'That message has no poll.'; end if;
  if m.poll_closed_at is not null or (m.poll_closes_at is not null and m.poll_closes_at <= now()) then raise exception 'This poll is closed.'; end if;
  v_n := jsonb_array_length(m.poll -> 'options');
  select array_agg(distinct x order by x) into v_ch from unnest(coalesce(p_choices, '{}'::integer[])) x where x is not null;
  if v_ch is null then raise exception 'Choose an answer first.'; end if;
  if exists (select 1 from unnest(v_ch) x where x < 0 or x >= v_n) then raise exception 'That choice is not in this poll.'; end if;
  if not coalesce((m.poll ->> 'multi')::boolean, false) and array_length(v_ch, 1) > 1 then raise exception 'Choose one answer only.'; end if;
  perform pg_advisory_xact_lock(hashtext('class-vote-' || p_message::text || auth.uid()::text));
  perform public.eduverse_class__limit('vote', (public.eduverse_class_board__cfg() ->> 'votes_min')::integer, interval '1 minute',
    'You are changing your vote very fast. Please wait a moment.');
  delete from public.class_board_log where user_id = auth.uid() and kind in ('vote', 'mark') and at < now() - interval '10 minutes';
  delete from public.class_message_votes where message_id = m.id and user_id = auth.uid() and choice <> all (v_ch);
  insert into public.class_message_votes (message_id, user_id, choice) select m.id, auth.uid(), x from unnest(v_ch) x
    on conflict do nothing;
  return public.eduverse_class__msg_now(m.id, 'student');
end $$;

-- A star, "hide for me" or "Got it" on one message. Leave a value out (null) to keep it as it is.
-- Stars and hides are private. "Got it" is for students; the teacher sees how many, never who.
create or replace function public.eduverse_class_board_mark(p_message uuid, p_star boolean default null, p_hide boolean default null, p_got boolean default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.class_messages%rowtype; v_role text := 'student'; v_got boolean := p_got; v_arch boolean; v_in boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into m from public.class_messages where id = p_message for key share;
  if m.id is not null then
    if exists (select 1 from public.classes where id = m.class_id and owner_id = auth.uid()) then
      perform public.eduverse_class_need_teacher(); v_role := 'teacher'; v_got := null; v_in := true;
    else
      perform 1 from public.class_members where class_id = m.class_id and user_id = auth.uid() for key share;
      v_in := found;
    end if;
  end if;
  if not v_in then raise exception 'That message was not found. It may have been deleted.'; end if;
  if v_got is not null then
    select c.archived into v_arch from public.classes c where c.id = m.class_id;
    if v_arch then raise exception 'This class is archived, so its board is read only.'; end if;
  end if;
  if p_star is null and p_hide is null and v_got is null then return public.eduverse_class__msg_now(m.id, v_role); end if;
  perform public.eduverse_class__limit('mark', (public.eduverse_class_board__cfg() ->> 'marks_min')::integer, interval '1 minute',
    'That was a lot of taps. Please wait a moment.');
  delete from public.class_board_log where user_id = auth.uid() and kind in ('vote', 'mark') and at < now() - interval '10 minutes';
  insert into public.class_message_marks as k (message_id, user_id, starred, hidden, got_at)
    values (m.id, auth.uid(), coalesce(p_star, false), coalesce(p_hide, false), case when v_got then now() end)
  on conflict (message_id, user_id) do update set
    starred = coalesce(p_star, k.starred), hidden = coalesce(p_hide, k.hidden),
    got_at = case when v_got is null then k.got_at when v_got then coalesce(k.got_at, now()) else null end;
  delete from public.class_message_marks where message_id = m.id and user_id = auth.uid() and not starred and not hidden and got_at is null;
  return public.eduverse_class__msg_now(m.id, v_role);
end $$;

-- ---------------------------------------------------------------- permissions

revoke execute on function
  public.eduverse_class_members_max(), public.eduverse_class_join(text),
  public.eduverse_class__names(uuid), public.eduverse_class__stats(uuid), public.eduverse_class_overview(uuid),
  public.eduverse_class_students(uuid, integer, integer, text, text, boolean),
  public.eduverse_class_board__cfg(), public.eduverse_class__member_gone(), public.eduverse_class__role(uuid), public.eduverse_class_block(text),
  public.eduverse_class__limit(text, integer, interval, text, text), public.eduverse_class__bump(uuid), public.eduverse_class__unread(uuid, uuid),
  public.eduverse_class__msg(public.class_messages, text, integer, bigint, timestamptz), public.eduverse_class__msg_now(uuid, text),
  public.eduverse_class__body(text, boolean), public.eduverse_class__own_message(uuid, boolean), public.eduverse_class__need_word_check(),
  public.eduverse_class_board(uuid, bigint, text, integer), public.eduverse_class_board_check(uuid), public.eduverse_class_unread(),
  public.eduverse_class_board_read(uuid, bigint), public.eduverse_class_board_send(uuid, text, text, jsonb),
  public.eduverse_class_board_edit(uuid, text), public.eduverse_class_board_delete(uuid), public.eduverse_class_board_pin(uuid, boolean),
  public.eduverse_class_poll_close(uuid), public.eduverse_class_poll_vote(uuid, integer[]),
  public.eduverse_class_board_mark(uuid, boolean, boolean, boolean) from public, anon;
-- the helpers stay internal; only the functions granted below are called by the website
revoke execute on function
  public.eduverse_class_members_max(), public.eduverse_class__names(uuid), public.eduverse_class__stats(uuid),
  public.eduverse_class_board__cfg(), public.eduverse_class__member_gone(), public.eduverse_class__role(uuid), public.eduverse_class_block(text),
  public.eduverse_class__limit(text, integer, interval, text, text), public.eduverse_class__bump(uuid), public.eduverse_class__unread(uuid, uuid),
  public.eduverse_class__msg(public.class_messages, text, integer, bigint, timestamptz), public.eduverse_class__msg_now(uuid, text),
  public.eduverse_class__body(text, boolean), public.eduverse_class__own_message(uuid, boolean), public.eduverse_class__need_word_check() from authenticated;
grant execute on function
  public.eduverse_class_join(text), public.eduverse_class_overview(uuid),
  public.eduverse_class_students(uuid, integer, integer, text, text, boolean),
  public.eduverse_class_board(uuid, bigint, text, integer), public.eduverse_class_board_check(uuid), public.eduverse_class_unread(),
  public.eduverse_class_board_read(uuid, bigint), public.eduverse_class_board_send(uuid, text, text, jsonb),
  public.eduverse_class_board_edit(uuid, text), public.eduverse_class_board_delete(uuid), public.eduverse_class_board_pin(uuid, boolean),
  public.eduverse_class_poll_close(uuid), public.eduverse_class_poll_vote(uuid, integer[]),
  public.eduverse_class_board_mark(uuid, boolean, boolean, boolean) to authenticated;

notify pgrst, 'reload schema';
