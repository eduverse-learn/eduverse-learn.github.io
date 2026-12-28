-- EduVerse server setup, file 2 of 6: teacher classes, then ranked duels and friends, first half (run file 3 straight after this one).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.
-- Paste the files in the order of their numbers. Every file is safe to run again.
-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)

-- EduVerse teacher classes. Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- A verified educator makes a class (a 6-letter code), students join with the code, the teacher gives the class one of
-- their own tests ("My tests", server-changes/user-tests.sql) and sees every student's score.
--
-- Needs: public.account_bans, public.profiles, public.eduverse_username_ok() and public.eduverse_teacher_status() (the
-- same pieces squads.sql and labs.sql already use). Run server-changes/user-tests.sql too, otherwise a teacher cannot
-- hand out a test yet (the app says so in plain words); everything else here works without it.
--
-- Privacy (students are under 18):
--   * a teacher sees a student's FIRST NAME only (same rule as squads), their scores, times and when they handed in.
--     Never an e-mail, never a user id. Two students with the same first name show as "Sara" and "Sara 2" (the second one gets a number).
--   * a student can leave a class at any time. Leaving (or being removed) also deletes that student's results for the class.
--   * scores are worked out in the student's browser (like squad challenges). It is classwork practice, not an exam.
-- Limits: 10 open classes per teacher, 30 open assignments per class, 10 classes per student. A class can have any number of
-- students: the only limit is the safety number in public.eduverse_class_members_max() (5,000). Big classes are read in
-- pages by the functions in server-changes/class-messages.sql (run that file after this one; it also adds the class board).

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  level text not null default '' check (char_length(level) <= 20),
  subject text not null default '' check (char_length(subject) <= 40),
  code text not null unique,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists classes_owner_idx on public.classes (owner_id, created_at desc);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  mid uuid not null unique default gen_random_uuid(),   -- the handle a teacher uses to remove a student (never the user id)
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index if not exists class_members_user_idx on public.class_members (user_id);

create table if not exists public.class_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  test_id uuid not null,                                 -- no foreign key: results stay if the teacher later deletes the test
  test_token text not null default '',
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'mcq' check (char_length(kind) <= 12),
  total integer not null default 0 check (total between 0 and 500),
  note text not null default '' check (char_length(note) <= 200),
  due_at timestamptz,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists class_assignments_class_idx on public.class_assignments (class_id, created_at desc);

create table if not exists public.class_results (
  assignment_id uuid not null references public.class_assignments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score numeric(5,1) not null check (score >= 0),
  total integer not null check (total between 1 and 500),
  secs integer not null check (secs between 0 and 14400),
  late boolean not null default false,
  at timestamptz not null default now(),
  primary key (assignment_id, user_id)
);
create index if not exists class_results_user_idx on public.class_results (user_id);

create table if not exists public.class_join_fails (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists class_join_fails_idx on public.class_join_fails (user_id, at desc);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.class_assignments enable row level security;
alter table public.class_results enable row level security;
alter table public.class_join_fails enable row level security;
revoke all on public.classes, public.class_members, public.class_assignments, public.class_results, public.class_join_fails from anon, authenticated;

-- ---------------------------------------------------------------- small helpers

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

-- Raises a plain error unless the person is signed in, not banned and a verified educator.
create or replace function public.eduverse_class_need_teacher()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if not public.eduverse_class_is_teacher() then raise exception 'Only verified educators can do this.'; end if;
end $$;

-- Text safety. Uses the My tests word check when that file has been run, and the username check for names.
create or replace function public.eduverse_class_text_ok(p text, p_name boolean)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  begin
    if not public.eduverse_text_ok(p) then return false; end if;
  exception when undefined_function then null; end;
  if p_name then
    begin
      if not public.eduverse_username_ok(p) then return false; end if;
    exception when undefined_function then null; end;
  end if;
  return true;
end $$;

-- One line of text: control characters removed, trimmed, cut to p_max.
create or replace function public.eduverse_class_line(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', ' ', 'g')), p_max) $$;

-- The current secret link key of one of the teacher's tests (it changes if the teacher makes a new link), else the saved one.
create or replace function public.eduverse_class_test_key(p_test uuid, p_saved text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text;
begin
  begin
    select t.token into v from public.user_tests t where t.id = p_test;
  exception when others then v := null; end;
  return coalesce(v, p_saved, '');
end $$;

-- ---------------------------------------------------------------- teacher: classes

create or replace function public.eduverse_class_create(p_name text, p_level text default '', p_subject text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text := public.eduverse_class_line(p_name, 40); v_level text := public.eduverse_class_line(p_level, 20);
        v_subject text := public.eduverse_class_line(p_subject, 40); v_code text; v_id uuid; i integer := 0;
begin
  perform public.eduverse_class_need_teacher();
  if char_length(v_name) < 2 then raise exception 'Give your class a name (2 to 40 characters).'; end if;
  if not public.eduverse_class_text_ok(v_name, true) or not public.eduverse_class_text_ok(v_subject, false) then
    raise exception 'That class name is not allowed. Please change it.'; end if;
  if v_level <> '' and v_level not in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other') then v_level := ''; end if;
  perform pg_advisory_xact_lock(hashtext('class-create-' || auth.uid()::text));
  if (select count(*) from public.classes where owner_id = auth.uid() and not archived) >= 10 then
    raise exception 'You already have 10 classes. Archive one before making another.'; end if;
  if (select count(*) from public.classes where owner_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Please wait a little before creating another class.'; end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.classes where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.classes (owner_id, name, level, subject, code) values (auth.uid(), v_name, v_level, v_subject, v_code) returning id into v_id;
  return jsonb_build_object('id', v_id, 'code', v_code);
end $$;

create or replace function public.eduverse_class_archive(p_class uuid, p_archived boolean default true)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  if not coalesce(p_archived, true) and (select count(*) from public.classes where owner_id = auth.uid() and not archived) >= 10 then
    raise exception 'You already have 10 classes. Archive one before restoring another.'; end if;
  update public.classes set archived = coalesce(p_archived, true) where id = p_class and owner_id = auth.uid();
end $$;

-- All of the teacher's classes (open ones first).
create or replace function public.eduverse_teacher_classes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.eduverse_class_need_teacher();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code,
      'archived', c.archived, 'created_at', c.created_at,
      'students', (select count(*) from public.class_members m where m.class_id = c.id),
      'open_assignments', (select count(*) from public.class_assignments a where a.class_id = c.id and not a.closed))
      order by c.archived, c.created_at desc)
    from public.classes c where c.owner_id = auth.uid()), '[]'::jsonb);
end $$;

-- Everything the teacher needs for one class: the roster (first names), the newest 60 assignments and every score.
create or replace function public.eduverse_class_detail(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare c public.classes%rowtype;
begin
  perform public.eduverse_class_need_teacher();
  select * into c from public.classes where id = p_class and owner_id = auth.uid();
  if c.id is null then raise exception 'That class was not found.'; end if;
  return jsonb_build_object(
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'code', c.code, 'archived', c.archived, 'created_at', c.created_at),
    'roster', coalesce((select jsonb_agg(jsonb_build_object('mid', r.mid, 'name', case when r.rn > 1 then r.nm || ' ' || r.rn else r.nm end, 'joined_at', r.joined_at) order by r.nm, r.rn)
      from (select m.mid, m.joined_at, x.nm,
                                   row_number() over (partition by lower(x.nm) order by m.joined_at, m.mid) as rn
              from public.class_members m
              left join public.profiles p on p.id = m.user_id
              cross join lateral (select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Student') as nm) x
             where m.class_id = c.id) r), '[]'::jsonb),
    'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
        'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at) order by a.created_at desc)
      from (select * from public.class_assignments where class_id = c.id order by created_at desc limit 60) a), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('aid', r.assignment_id, 'mid', m.mid, 'score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at))
      from public.class_results r
      join public.class_assignments a on a.id = r.assignment_id and a.class_id = c.id
      join public.class_members m on m.class_id = c.id and m.user_id = r.user_id), '[]'::jsonb));
end $$;

create or replace function public.eduverse_class_remove_student(p_class uuid, p_mid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid;
begin
  perform public.eduverse_class_need_teacher();
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid()) then raise exception 'That class was not found.'; end if;
  select user_id into v_uid from public.class_members where class_id = p_class and mid = p_mid;
  if v_uid is null then return; end if;
  delete from public.class_results where user_id = v_uid and assignment_id in (select id from public.class_assignments where class_id = p_class);
  delete from public.class_members where class_id = p_class and user_id = v_uid;
end $$;

-- ---------------------------------------------------------------- teacher: assignments

-- Give the class one of YOUR tests (from My tests). Revision sheets have no score, so they cannot be given out.
create or replace function public.eduverse_class_assign(p_class uuid, p_test uuid, p_due timestamptz default null, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]]', ' ', 'g')), 200);
        v_tok text; v_title text; v_kind text; v_n integer; v_status text; v_id uuid;
begin
  perform public.eduverse_class_need_teacher();
  perform pg_advisory_xact_lock(hashtext('class-assign-' || p_class::text));
  if not exists (select 1 from public.classes where id = p_class and owner_id = auth.uid() and not archived) then raise exception 'That class was not found.'; end if;
  if p_test is null then raise exception 'Choose one of your tests first.'; end if;
  if v_note <> '' and not public.eduverse_class_text_ok(v_note, false) then raise exception 'Your note has something that is not allowed on EduVerse. Please change it.'; end if;
  if p_due is not null and p_due < now() - interval '5 minutes' then raise exception 'The due date has already passed. Choose a later one.'; end if;
  if p_due is not null and p_due > now() + interval '400 days' then raise exception 'Choose a due date within the next year.'; end if;
  begin
    select t.token, t.title, t.kind, t.status,
           coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0)
      into v_tok, v_title, v_kind, v_status, v_n
      from public.user_tests t where t.id = p_test and t.owner_id = auth.uid();
  exception when undefined_table then
    raise exception 'My tests is not set up yet, so a test cannot be given out. Please try again later.';
  end;
  if v_title is null then raise exception 'That test was not found. You can only give out your own tests.'; end if;
  if v_status = 'hidden' then raise exception 'That test is hidden at the moment, so it cannot be given out.'; end if;
  if v_kind = 'sheet' then raise exception 'A revision sheet has no score. Choose a test or a set of cards.'; end if;
  if (select count(*) from public.class_assignments where class_id = p_class and not closed) >= 30 then
    raise exception 'This class already has 30 open assignments. Close one first.'; end if;
  if (select count(*) from public.class_assignments a join public.classes c on c.id = a.class_id where c.owner_id = auth.uid() and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Please wait a little before giving out more tests.'; end if;
  insert into public.class_assignments (class_id, test_id, test_token, title, kind, total, note, due_at)
    values (p_class, p_test, v_tok, left(v_title, 80), v_kind, least(coalesce(v_n, 0), 500), v_note, p_due) returning id into v_id;
  return v_id;
end $$;

-- Close an assignment (students can no longer hand it in; results stay) or open it again.
create or replace function public.eduverse_class_assignment_close(p_id uuid, p_closed boolean default true)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_class uuid;
begin
  perform public.eduverse_class_need_teacher();
  select a.class_id into v_class from public.class_assignments a join public.classes c on c.id = a.class_id where a.id = p_id and c.owner_id = auth.uid();
  if v_class is null then raise exception 'That assignment was not found.'; end if;
  if not coalesce(p_closed, true) and (select count(*) from public.class_assignments where class_id = v_class and not closed) >= 30 then
    raise exception 'This class already has 30 open assignments. Close one first.'; end if;
  update public.class_assignments set closed = coalesce(p_closed, true) where id = p_id;
end $$;

-- ---------------------------------------------------------------- student

-- THE SAFETY NUMBER for the size of one class. (class-messages.sql has the same function with the same number.)
create or replace function public.eduverse_class_members_max()
returns integer language sql immutable set search_path = public, pg_temp as $$ select 5000 $$;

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

create or replace function public.eduverse_class_leave(p_class uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  delete from public.class_results where user_id = auth.uid() and assignment_id in (select id from public.class_assignments where class_id = p_class);
  delete from public.class_members where class_id = p_class and user_id = auth.uid();
end $$;

-- The classes the student is in, each with its newest 40 assignments and the student's own score for each.
create or replace function public.eduverse_my_classes()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'level', c.level, 'subject', c.subject, 'joined_at', m.joined_at,
      'teacher', coalesce(nullif(left(btrim(regexp_replace(coalesce(tp.full_name, ''), '[[:cntrl:]]', ' ', 'g')), 40), ''), 'Your teacher'),
      'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'total', a.total, 'note', a.note,
          'due_at', a.due_at, 'closed', a.closed, 'created_at', a.created_at, 'test_id', a.test_id,
          'test_key', case when a.closed then '' else public.eduverse_class_test_key(a.test_id, a.test_token) end,
          'mine', case when r.user_id is null then null else jsonb_build_object('score', r.score, 'total', r.total, 'secs', r.secs, 'late', r.late, 'at', r.at) end)
          order by a.created_at desc)
        from (select * from public.class_assignments where class_id = c.id order by created_at desc limit 40) a
        left join public.class_results r on r.assignment_id = a.id and r.user_id = auth.uid()
        where not a.closed or r.user_id is not null), '[]'::jsonb))
      order by c.name)
    from public.class_members m
    join public.classes c on c.id = m.class_id and not c.archived
    left join public.profiles tp on tp.id = c.owner_id
    where m.user_id = auth.uid()), '[]'::jsonb);
end $$;

-- Hand in a score (once per assignment). Late work is accepted and marked late.
create or replace function public.eduverse_class_submit(p_assignment uuid, p_score numeric, p_total integer, p_secs integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.class_assignments%rowtype; v_late boolean;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  select * into a from public.class_assignments where id = p_assignment;
  if a.id is null then raise exception 'That assignment was not found.'; end if;
  if not exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id and not c.archived
                  where m.class_id = a.class_id and m.user_id = auth.uid()) then raise exception 'That assignment belongs to a class you are not in.'; end if;
  if a.closed then raise exception 'Your teacher has closed this assignment.'; end if;
  if p_total is null or p_total < 1 or p_total > 500 then raise exception 'The score was not valid.'; end if;
  if p_score is null or p_score < 0 or p_score > p_total then raise exception 'The score was not valid.'; end if;
  if p_secs is null or p_secs < 0 then raise exception 'The score was not valid.'; end if;
  v_late := a.due_at is not null and now() > a.due_at;
  begin
    insert into public.class_results (assignment_id, user_id, score, total, secs, late)
      values (p_assignment, auth.uid(), round(p_score * 2) / 2, p_total, least(p_secs, 14400), v_late);
  exception when unique_violation then
    raise exception 'You already handed this in.';
  end;
  return jsonb_build_object('late', v_late);
end $$;

-- ---------------------------------------------------------------- permissions

revoke execute on function
  public.eduverse_class_is_teacher(), public.eduverse_class_need_teacher(), public.eduverse_class_text_ok(text, boolean),
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text), public.eduverse_class_members_max(),
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) from public, anon;
-- the helpers stay internal; only these are called by the website
revoke execute on function public.eduverse_class_is_teacher(), public.eduverse_class_need_teacher(), public.eduverse_class_text_ok(text, boolean),
  public.eduverse_class_line(text, integer), public.eduverse_class_test_key(uuid, text), public.eduverse_class_members_max() from authenticated;
grant execute on function
  public.eduverse_class_create(text, text, text), public.eduverse_class_archive(uuid, boolean), public.eduverse_teacher_classes(),
  public.eduverse_class_detail(uuid), public.eduverse_class_remove_student(uuid, uuid),
  public.eduverse_class_assign(uuid, uuid, timestamptz, text), public.eduverse_class_assignment_close(uuid, boolean),
  public.eduverse_class_join(text), public.eduverse_class_leave(uuid), public.eduverse_my_classes(),
  public.eduverse_class_submit(uuid, numeric, integer, integer) to authenticated;

notify pgrst, 'reload schema';

-- EduVerse ranked duels, friends and profile cards.
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Run it AFTER duels.sql (the 1v1 duel step; it is also inside ALL-NEW-FEATURES.sql).
-- IMPORTANT: this file replaces five functions of duels.sql with longer versions (state, progress and three helpers).
--            If you ever run duels.sql or ALL-NEW-FEATURES.sql again, run THIS file again straight afterwards.
--
-- What it adds
--   * A public player code ("handle") for every account: 8 random characters, never made from the account id.
--   * Friends: requests, at most 10 friends each, and "challenge a friend" invitations that last 10 minutes.
--   * Duels against a random opponent, one subject or "general" (questions from the subjects both chose). The student
--     chooses "Ranked" (changes the rating) or "Not ranked" (just for fun); the two kinds are never matched together.
--   * Ratings (Elo): a general rating and one rating for each subject, with a top-100 leaderboard.
--   * A memory of which questions each account has been asked, so ranked questions do not repeat until the pool
--     is used up (after that, the ones asked longest ago come first).
--   * Sudden death: equal points at the end of a random-opponent duel adds one more question (at most 3).
--   * A not-ranked random duel is the same game (the server chooses the questions, the same clock, sudden death) but it
--     changes no rating, is never on the leaderboard, and leaving it costs nothing.
--   * Friend duels made with a link keep working exactly as before and are NEVER rated.
--   * Online status: next to a player's name the site shows "Online", "In a duel", "Away" or "Offline". Only friends see
--     how long ago a friend was last here. Any student can switch their own status off (they then look "Offline" to all).
--   * Add a friend during a duel: the duel tells each player how they stand with the other while the questions run.
--   * Match review: the server notes how long each answer took, so the review can say who was faster on a question.
--
-- =================================================================================================================
-- FAIR PLAY: WHAT THIS CAN AND CANNOT STOP. Please read.
-- =================================================================================================================
--   The marks (1, 0.5 or 0) are still worked out in each student's browser, because the answers a student types
--   never leave their device. A determined cheat who edits the page can therefore send marks they did not earn.
--   This file cannot make that impossible. It makes it harder and less useful:
--     1. Only duels against a RANDOM opponent, started as "Ranked", are rated. Duels with a friend never change a rating.
--     2. The SERVER chooses the questions of a ranked duel (from the easier three tiers both players have).
--     3. An answer cannot arrive faster than 1.2 seconds after its question opened, by the server's clock.
--        A faster answer is counted as missed. The time a player reports must also agree with the server's clock.
--     4. Two students can play each other at most 3 ranked duels a day, so friends cannot feed each other points.
--     5. An account can play at most 40 ranked duels a day.
--     6. Leaving a ranked duel is a loss.
--     7. Ratings are changed only inside eduverse_ranked__settle(), once for each duel, under a lock.
--   Ranked duels give NO XP and no credits, so a forged rating wins nothing except a place on one leaderboard.
--   If one account's rating looks impossible, look at it here (SQL Editor):
--     select * from public.duel_matches order by matched_at desc limit 200;
--
-- Privacy
--   Other students only ever see a first name (letters only), a player code, a level, a rating and results.
--   Never an email, a surname or an account id. A student must agree once before their first ranked duel
--   ("Other students will see your first name and rating"); the answer is kept in duel_accounts.ranked_ok_at.
--   Online status is one of four words and nothing more. The minutes ("last seen 3 hours ago") go only to friends.
--   A student who switches their status off (duel_accounts.show_status = false) is "Offline" to everyone, friends too.
--
-- It needs these, which the site already has: auth.users, public.profiles, public.account_bans, the tables of
-- duels.sql, and (for the XP shown on a profile card) public.xp_entries. Without xp_entries the card shows 0 XP.

do $$ begin
  if to_regclass('public.duels') is null or to_regclass('public.duel_players') is null then
    raise exception 'Run duels.sql first (the 1v1 duel step), then run this file again.';
  end if;
end $$;

-- =================================================================================================================
-- THE NUMBERS. Change a number here, then run the whole file again.
-- =================================================================================================================
create or replace function public.eduverse_ranked__cfg()
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'start',           1000,  -- everyone's rating before their first ranked duel
    'floor',           100,   -- a rating never goes below this
    'k_new',           32,    -- how fast a rating moves in a player's first games
    'k',               24,    -- and after that
    'k_games',         10,    -- how many games count as "first games"
    'friends_max',     10,    -- most friends one student can have
    'requests_day',    20,    -- friend requests one student can send in a day
    'pending_max',     30,    -- unanswered requests one student can have waiting
    'decline_days',    7,     -- after "Decline", the same student cannot ask again for this many days
    'challenge_min',   10,    -- a "challenge a friend" invitation lasts this many minutes
    'challenges_hour', 300,   -- invitations one student can send in an hour (only stops a script)
    'pair_day',        3,     -- ranked duels the same two students can play in a day
    'rated_day',       40,    -- ranked duels one account can play in a day
    'casual_day',      100,   -- not-ranked random duels one account can play in a day
    'queue_secs',      15,    -- a student who stops asking for this long is taken out of the queue
    'joins_10min',     40,    -- times one student can start a search in 10 minutes
    'gap_start',       150,   -- rating difference allowed at the start of a search
    'gap_step',        20,    -- extra difference allowed for each second of waiting
    'gap_open',        40,    -- after this many seconds any rating can be matched
    'tiebreak_max',    3,     -- most sudden-death questions in one duel
    'tiebreak_wait',   4,     -- seconds between "Tie!" and the sudden-death question
    'q_secs',          25,    -- seconds for each question
    'q_floor_ms',      1200,  -- an answer faster than this (milliseconds) is counted as missed (random-opponent duels)
    'n',               7,     -- questions in a ranked duel
    'countdown',       8,     -- seconds between "matched" and the first question
    'online_secs',     130,   -- "Online": the site was open in the last 2 minutes (and 10 seconds to spare, because the
                              --   site only checks in about once a minute and the time is written at most once a minute)
    'away_secs',       900,   -- "Away": not in the last 2 minutes but in the last 15; longer than that is "Offline"
    'duel_secs',       30     -- "In a duel": in a countdown or a running duel, and on that page in the last 30 seconds
  )
$$;

-- =================================================================================================================
-- Tables. All closed: the site can only use the functions below.
-- =================================================================================================================
create table if not exists public.duel_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[A-HJ-NP-Z2-9]{8}$'),
  ranked_ok_at timestamptz,                         -- when the student agreed to ranked play (null = not yet)
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- true = other students may see this student's online status; false = they look "Offline" to everyone
alter table public.duel_accounts add column if not exists show_status boolean not null default true;

-- One row for each (student, scope). scope is 'general' or a subject such as 'olevel/phys5054'.
create table if not exists public.duel_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope ~ '^[a-z0-9][a-z0-9/_-]{0,59}$'),
  elo integer not null default 1000 check (elo between 100 and 9999),
  games integer not null default 0 check (games >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  peak integer not null default 1000,
  streak integer not null default 0 check (streak >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, scope)
);
create index if not exists duel_ratings_top_idx on public.duel_ratings (scope, elo desc, games desc, user_id);

-- A friendship or a waiting request. a is always the smaller id, so two students have at most one row.
create table if not exists public.duel_friends (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  asked_by uuid not null,
  state text not null default 'pending' check (state in ('pending', 'friends')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (a, b),
  check (a < b),
  check (asked_by = a or asked_by = b)
);
create index if not exists duel_friends_b_idx on public.duel_friends (b);

-- "Decline" means: this student (other) cannot ask user_id again until the date.
create table if not exists public.duel_friend_blocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  other uuid not null references auth.users(id) on delete cascade,
  until timestamptz not null,
  primary key (user_id, other)
);

create table if not exists public.duel_friend_challenges (
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  code text not null,
  title text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (from_user, to_user)
);
create index if not exists duel_friend_challenges_to_idx on public.duel_friend_challenges (to_user, expires_at);

-- Counts for the limits (friend requests, invitations, searches). Old rows are cleared by the functions.
create table if not exists public.duel_ranked_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists duel_ranked_log_idx on public.duel_ranked_log (user_id, kind, at desc);
create index if not exists duel_ranked_log_at_idx on public.duel_ranked_log (at);

-- Students looking for a ranked opponent right now.
create table if not exists public.duel_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mode text not null check (mode in ('subject', 'general')),
  refs jsonb not null,
  n integer not null check (n in (5, 7, 10)),
  elo integer not null,
  joined_at timestamptz not null default now(),
  polled_at timestamptz not null default now(),
  matched_code text
);
alter table public.duel_queue add column if not exists rated boolean not null default true;   -- Ranked, or Not ranked (just for fun)

-- Which questions each account has been asked in ranked duels.
create table if not exists public.duel_asked (
  user_id uuid not null references auth.users(id) on delete cascade,
  ref text not null,
  idx integer not null,
  asked_at timestamptz not null default now(),
  primary key (user_id, ref, idx)
);

-- One row for each random-opponent duel, kept after the duel itself is cleared. unique (duel_id) and settled_at make
-- "each duel is rated exactly once" a rule of the database. a is seat 1, b is seat 2.
-- rated = false is a "Not ranked" duel: it is only counted for the daily limit and never changes a rating.
create table if not exists public.duel_matches (
  id bigint generated always as identity primary key,
  duel_id uuid unique references public.duels(id) on delete set null,
  code text not null,
  mode text not null check (mode in ('subject', 'general')),
  ref text not null,
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  matched_at timestamptz not null default now(),
  settled_at timestamptz,
  result text check (result in ('a', 'b', 'draw')),
  a_before integer, a_after integer, b_before integer, b_after integer,
  a_scope_before integer, a_scope_after integer, b_scope_before integer, b_scope_after integer,
  check (a <> b)
);
alter table public.duel_matches add column if not exists rated boolean not null default true;
create index if not exists duel_matches_a_idx on public.duel_matches (a, matched_at desc);
create index if not exists duel_matches_b_idx on public.duel_matches (b, matched_at desc);

-- New columns on the two duel tables. Friend duels keep the defaults (not rated, mode 'friend').
-- mode 'subject' or 'general' = a duel against a random opponent (rated or not); rated = it changes ratings.
alter table public.duels add column if not exists rated boolean not null default false;
alter table public.duels add column if not exists mode text not null default 'friend';
alter table public.duels add column if not exists tiebreak integer not null default 0;
alter table public.duels add column if not exists extra jsonb;          -- spare questions for sudden death
alter table public.duels add column if not exists decks jsonb;          -- general mode: {subject: deck size}
alter table public.duels add column if not exists tb_at timestamptz;    -- when the newest sudden-death question opens
alter table public.duels add column if not exists tb_ms0 jsonb;         -- each seat's time when it was added
alter table public.duel_players add column if not exists q_at timestamptz;      -- when this player's last answer arrived
alter table public.duel_players add column if not exists left_at timestamptz;   -- the player left a ranked duel
alter table public.duel_players add column if not exists q_ms jsonb not null default '[]'::jsonb;   -- how long each answer took (milliseconds, the server's clock)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'duels_mode_check' and conrelid = 'public.duels'::regclass) then
    alter table public.duels add constraint duels_mode_check check (mode in ('friend', 'subject', 'general'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'duels_tiebreak_check' and conrelid = 'public.duels'::regclass) then
    alter table public.duels add constraint duels_tiebreak_check check (tiebreak between 0 and 3);
  end if;
end $$;
-- a ranked duel can grow from 10 to 13 questions (sudden death)
alter table public.duel_players drop constraint if exists duel_players_idx_check;
alter table public.duel_players add constraint duel_players_idx_check check (idx between 0 and 13);
alter table public.duel_players drop constraint if exists duel_players_score_check;
alter table public.duel_players add constraint duel_players_score_check check (score between 0 and 13);

alter table public.duel_accounts enable row level security;
alter table public.duel_ratings enable row level security;
alter table public.duel_friends enable row level security;
alter table public.duel_friend_blocks enable row level security;
alter table public.duel_friend_challenges enable row level security;
alter table public.duel_ranked_log enable row level security;
alter table public.duel_queue enable row level security;
alter table public.duel_asked enable row level security;
alter table public.duel_matches enable row level security;
revoke all on public.duel_accounts, public.duel_ratings, public.duel_friends, public.duel_friend_blocks, public.duel_friend_challenges,
  public.duel_ranked_log, public.duel_queue, public.duel_asked, public.duel_matches from anon, authenticated;

-- =================================================================================================================
-- Helpers. These are NOT callable by the site (execute is taken away at the bottom); only the functions below use them.
-- =================================================================================================================

-- Every site function starts here: the caller must be signed in and not suspended. Returns the caller's id.
create or replace function public.eduverse_ranked__gate()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  return auth.uid();
end $$;

-- First name only, letters only (so it can never carry a phone number, a link or an email).
-- A name the site's own name check refuses is shown as "Student".
create or replace function public.eduverse_ranked__name(p_user uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v text; v_ok boolean := true;
begin
  select left(regexp_replace(split_part(btrim(p.full_name), ' ', 1), '[^[:alpha:]]', '', 'g'), 20) into v
    from public.profiles p where p.id = p_user;
  if v is null or char_length(v) < 1 then return 'Student'; end if;
  if to_regprocedure('public.eduverse_username_ok(text)') is not null then
    execute 'select public.eduverse_username_ok($1)' into v_ok using v;
  end if;
  if not coalesce(v_ok, false) then return 'Student'; end if;
  return v;
end $$;

-- A new player code: 8 characters from 32 (no 0, O, 1 or I), from the database's strong random source.
create or replace function public.eduverse_ranked__newhandle()
returns text language sql volatile security definer set search_path = public, pg_temp as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(u.b, i.i) & 31), 1), '')
    from (select uuid_send(gen_random_uuid()) as b) u, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i(i)
$$;

-- Gives an account its player code the first time it is needed. Returns the code (null if the account is gone).
create or replace function public.eduverse_ranked__ensure(p_user uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v text; i integer := 0;
begin
  if p_user is null then return null; end if;
  select handle into v from public.duel_accounts where user_id = p_user;
  while v is null loop
    begin
      insert into public.duel_accounts (user_id, handle) values (p_user, public.eduverse_ranked__newhandle()) on conflict do nothing;
    exception when foreign_key_violation then return null;
    end;
    select handle into v from public.duel_accounts where user_id = p_user;
    i := i + 1; if v is null and i > 10 then raise exception 'Please try again.'; end if;
  end loop;
  return v;
end $$;

-- Notes that the student is using the site (at most one write a minute). The online status is worked out from this.
-- It is called by everything the site asks while it is open: the inbox check (about once a minute), the search for an
-- opponent, the duel itself, profile cards, the friends list and the leaderboard.
create or replace function public.eduverse_ranked__touch(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.duel_accounts set last_seen = clock_timestamp()
   where user_id = p_user and last_seen < clock_timestamp() - interval '60 seconds'
$$;

-- A player's online status as OTHER students see it. One of four words, never a time:
--   duel     in a countdown or a running duel right now (and on that page in the last 30 seconds)
--   online   the site was open in the last 2 minutes
--   away     not in the last 2 minutes, but in the last 15
--   offline  longer ago than that, OR the student has switched their status off
create or replace function public.eduverse_ranked__status(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when a.user_id is null or not a.show_status then 'offline'
    when exists (select 1 from public.duel_players p join public.duels d on d.id = p.duel_id
                  where p.user_id = p_user and p.left_at is null and d.state in ('countdown', 'playing')
                    and p.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'duel_secs')::integer)) then 'duel'
    when a.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'online_secs')::integer) then 'online'
    when a.last_seen > clock_timestamp() - make_interval(secs => (c.cfg ->> 'away_secs')::integer) then 'away'
    else 'offline' end
    from (select public.eduverse_ranked__cfg() as cfg) c
    left join public.duel_accounts a on a.user_id = p_user
$$;

-- How many minutes ago a player was last here. ONLY for friends: every function that returns it checks the friendship.
-- Null when the student has switched their status off, or has been away for more than 30 days.
create or replace function public.eduverse_ranked__seen_min(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case when not a.show_status or a.last_seen < now() - interval '30 days' then null
              else greatest(0, floor(extract(epoch from (clock_timestamp() - a.last_seen)) / 60))::integer end
    from public.duel_accounts a where a.user_id = p_user
$$;

-- The server's own XP total for a student (0 when the XP table is not there).
create or replace function public.eduverse_ranked__xp(p_user uuid)
returns integer language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v bigint := 0;
begin
  if to_regclass('public.xp_entries') is null then return 0; end if;
  execute 'select coalesce(sum(x.xp), 0) from public.xp_entries x where x.user_id = $1' into v using p_user;
  return least(coalesce(v, 0), 2000000000)::integer;
end $$;

-- A student's place on one ladder (1 = top). Null until they have played a ranked duel in that scope.
-- The order is: higher rating, then more games, then the account id (only to make the order steady).
create or replace function public.eduverse_ranked__pos(p_user uuid, p_scope text)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select (1 + (select count(*) from public.duel_ratings o
                where o.scope = p_scope and o.games >= 1
                  and (o.elo > r.elo or (o.elo = r.elo and (o.games > r.games or (o.games = r.games and o.user_id < r.user_id))))
                  and not exists (select 1 from public.account_bans b where b.user_id = o.user_id)))::integer
    from public.duel_ratings r where r.user_id = p_user and r.scope = p_scope and r.games >= 1
$$;

-- The small card of a player: code, first name, general rating, games. With p_full also the XP and the position.
create or replace function public.eduverse_ranked__card(p_user uuid, p_full boolean)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_handle text; r public.duel_ratings%rowtype; v jsonb;
begin
  select handle into v_handle from public.duel_accounts where user_id = p_user;
  if v_handle is null then return null; end if;
  select * into r from public.duel_ratings where user_id = p_user and scope = 'general';
  v := jsonb_build_object('handle', v_handle, 'name', public.eduverse_ranked__name(p_user),
         'elo', coalesce(r.elo, (public.eduverse_ranked__cfg() ->> 'start')::integer), 'games', coalesce(r.games, 0));
  if p_full then
    v := v || jsonb_build_object('xp', public.eduverse_ranked__xp(p_user), 'rank', public.eduverse_ranked__pos(p_user, 'general'));
  end if;
  return v;
end $$;

-- Who a player code belongs to. An unknown code and a suspended account look the same.
create or replace function public.eduverse_ranked__who(p_handle text)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_h text := upper(btrim(coalesce(p_handle, ''))); v uuid;
begin
  if v_h ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select a.user_id into v from public.duel_accounts a
     where a.handle = v_h and not exists (select 1 from public.account_bans b where b.user_id = a.user_id);
  end if;
  if v is null then raise exception 'That player was not found.'; end if;
  return v;
end $$;

-- How p_me stands with p_other: me, friend, sent (I asked), received (they asked) or none.
create or replace function public.eduverse_ranked__rel(p_me uuid, p_other uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_me = p_other then 'me' else coalesce((
    select case when f.state = 'friends' then 'friend' when f.asked_by = p_me then 'sent' else 'received' end
      from public.duel_friends f where f.a = least(p_me, p_other) and f.b = greatest(p_me, p_other)), 'none') end
$$;

create or replace function public.eduverse_ranked__friend_count(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_friends f where f.state = 'friends' and (f.a = p_user or f.b = p_user)
$$;

-- A limit: at most p_max of one kind of action in p_window. Raises p_msg when the limit is reached.
create or replace function public.eduverse_ranked__limit(p_user uuid, p_kind text, p_max integer, p_window interval, p_msg text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.duel_ranked_log l where l.user_id = p_user and l.kind = p_kind and l.at > now() - p_window) >= p_max then
    raise exception '%', p_msg;
  end if;
  insert into public.duel_ranked_log (user_id, kind) values (p_user, p_kind);
end $$;

-- The usual Elo step. p_score: 1 win, 0.5 draw, 0 loss. p_games: rated games this player had before this one.
create or replace function public.eduverse_ranked__elo(p_rating integer, p_opponent integer, p_score numeric, p_games integer)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select greatest((c.cfg ->> 'floor')::integer,
           round(p_rating + (case when p_games < (c.cfg ->> 'k_games')::integer then (c.cfg ->> 'k_new')::numeric else (c.cfg ->> 'k')::numeric end)
                            * (p_score - 1.0 / (1.0 + power(10.0::numeric, (p_opponent - p_rating)::numeric / 400.0))))::integer)
    from (select public.eduverse_ranked__cfg() as cfg) c
$$;

-- Ranked duels the two have played with each other in the last 24 hours (not-ranked ones are not counted).
create or replace function public.eduverse_ranked__pair_count(p_a uuid, p_b uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_matches m
   where m.rated and m.matched_at > now() - interval '24 hours' and ((m.a = p_a and m.b = p_b) or (m.a = p_b and m.b = p_a))
$$;

-- Random-opponent duels one account has played in the last 24 hours: ranked ones (p_rated) or not-ranked ones.
create or replace function public.eduverse_ranked__day_count(p_user uuid, p_rated boolean)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.duel_matches m
   where m.rated = p_rated and m.matched_at > now() - interval '24 hours' and (m.a = p_user or m.b = p_user)
$$;

-- Checks and tidies the subjects a student sends when they look for a ranked duel.
-- Each entry: {ref: subject, deck: how many flashcards the subject has on this device, easy: [card numbers in tiers 1 to 3]}.
create or replace function public.eduverse_ranked__refs(p_mode text, p_refs jsonb, p_n integer)
returns jsonb language plpgsql immutable set search_path = public, pg_temp as $$
declare e jsonb; v_out jsonb := '[]'::jsonb; v_ref text; v_deck numeric; v_easy jsonb; v_seen text[] := '{}'; v_cnt integer;
        v_tb integer := (public.eduverse_ranked__cfg() ->> 'tiebreak_max')::integer;
begin
  if p_refs is null or jsonb_typeof(p_refs) <> 'array' or jsonb_array_length(p_refs) < 1 then raise exception 'Choose a subject.'; end if;
  if p_mode = 'subject' and jsonb_array_length(p_refs) <> 1 then raise exception 'Choose one subject.'; end if;
  if jsonb_array_length(p_refs) > 8 then raise exception 'Choose 1 to 8 subjects.'; end if;
  for e in select x.v from jsonb_array_elements(p_refs) x(v) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'ref') is distinct from 'string' or jsonb_typeof(e -> 'deck') is distinct from 'number'
       or jsonb_typeof(e -> 'easy') is distinct from 'array' then raise exception 'The subjects were not valid.'; end if;
    v_ref := e ->> 'ref'; v_deck := (e ->> 'deck')::numeric; v_easy := e -> 'easy';
    if v_ref !~ '^[a-z0-9][a-z0-9/_-]{0,59}$' or v_ref = 'general' or v_ref = any (v_seen) then raise exception 'The subjects were not valid.'; end if;
    if v_deck <> floor(v_deck) or v_deck < 12 or v_deck > 5000 then raise exception 'The subjects were not valid.'; end if;
    if jsonb_array_length(v_easy) > 1200 then raise exception 'The subjects were not valid.'; end if;
    if exists (select 1 from jsonb_array_elements(v_easy) x(v) where jsonb_typeof(x.v) <> 'number') then raise exception 'The subjects were not valid.'; end if;
    if exists (select 1 from jsonb_array_elements(v_easy) x(v)
                where (x.v #>> '{}')::numeric < 0 or (x.v #>> '{}')::numeric >= v_deck or (x.v #>> '{}')::numeric <> floor((x.v #>> '{}')::numeric)) then
      raise exception 'The subjects were not valid.'; end if;
    select count(distinct (x.v #>> '{}')::numeric) into v_cnt from jsonb_array_elements(v_easy) x(v);
    if v_cnt <> jsonb_array_length(v_easy) then raise exception 'The subjects were not valid.'; end if;
    if p_mode = 'subject' and v_cnt < p_n + v_tb then raise exception 'This subject does not have enough questions for a ranked duel yet.'; end if;
    v_seen := v_seen || v_ref;
    v_out := v_out || jsonb_build_array(jsonb_build_object('ref', v_ref, 'deck', v_deck::integer,
      'easy', (select coalesce(jsonb_agg(t.i order by t.i), '[]'::jsonb) from (select (x.v #>> '{}')::integer as i from jsonb_array_elements(v_easy) x(v)) t)));
  end loop;
  return v_out;
end $$;

-- Starts a duel between two students who are both in the queue (both Ranked, or both Not ranked). p_a has waited longer (seat 1).
-- The server chooses the questions: only ones BOTH listed, first the ones neither has been asked, then the ones only
-- one has been asked, then the ones asked longest ago; spread across the subjects they share.
-- Returns the duel code, or null when the two do not share enough questions.
create or replace function public.eduverse_ranked__start(p_a uuid, p_b uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare qa public.duel_queue%rowtype; qb public.duel_queue%rowtype; cfg jsonb := public.eduverse_ranked__cfg();
        v_tb integer := (cfg ->> 'tiebreak_max')::integer; v_all jsonb; v_picks jsonb; v_extra jsonb; v_decks jsonb;
        v_ref text; v_deck integer; v_code text; v_id uuid; i integer := 0; v_n integer;
begin
  select * into qa from public.duel_queue where user_id = p_a;
  select * into qb from public.duel_queue where user_id = p_b;
  if qa.user_id is null or qb.user_id is null or qa.mode <> qb.mode or qa.n <> qb.n or qa.rated <> qb.rated then return null; end if;
  v_n := qa.n;

  with ma as (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck, e.v -> 'easy' as easy from jsonb_array_elements(qa.refs) e(v)),
       mb as (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck, e.v -> 'easy' as easy from jsonb_array_elements(qb.refs) e(v)),
       pool as (select ma.ref, (x.v #>> '{}')::integer as idx
                  from ma join mb on mb.ref = ma.ref and mb.deck = ma.deck
                  cross join lateral jsonb_array_elements(ma.easy) x(v)
                 where mb.easy @> x.v),
       scored as (select p.ref, p.idx,
                         (sa.asked_at is not null)::integer + (sb.asked_at is not null)::integer as seen,
                         greatest(sa.asked_at, sb.asked_at) as last_at
                    from pool p
                    left join public.duel_asked sa on sa.user_id = p_a and sa.ref = p.ref and sa.idx = p.idx
                    left join public.duel_asked sb on sb.user_id = p_b and sb.ref = p.ref and sb.idx = p.idx),
       turns as (select s.*, row_number() over (partition by s.ref, s.seen order by s.last_at asc nulls first, random()) as rn from scored s),
       lined as (select t.*, row_number() over (order by t.seen, t.rn, random()) as ord from turns t)
  select jsonb_agg(jsonb_build_object('ref', l.ref, 'i', l.idx) order by l.ord) into v_all from lined l where l.ord <= v_n + v_tb;
  if v_all is null or jsonb_array_length(v_all) < v_n + v_tb then return null; end if;

  select jsonb_object_agg(ma.ref, ma.deck) into v_decks
    from (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck from jsonb_array_elements(qa.refs) e(v)) ma
    join (select e.v ->> 'ref' as ref, (e.v ->> 'deck')::integer as deck from jsonb_array_elements(qb.refs) e(v)) mb
      on mb.ref = ma.ref and mb.deck = ma.deck;
  if qa.mode = 'subject' then
    v_ref := v_all -> 0 ->> 'ref'; v_deck := (v_decks ->> v_ref)::integer;
    select jsonb_agg((t.e ->> 'i')::integer order by t.o) filter (where t.o <= v_n),
           jsonb_agg((t.e ->> 'i')::integer order by t.o) filter (where t.o > v_n)
      into v_picks, v_extra from jsonb_array_elements(v_all) with ordinality as t(e, o);
  else
    v_ref := 'general'; v_deck := least(5000, (select sum((x.value #>> '{}')::integer) from jsonb_each(v_decks) x))::integer;
    select jsonb_agg(t.e order by t.o) filter (where t.o <= v_n), jsonb_agg(t.e order by t.o) filter (where t.o > v_n)
      into v_picks, v_extra from jsonb_array_elements(v_all) with ordinality as t(e, o);
  end if;

  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.duels where code = v_code);
    i := i + 1; if i > 20 then raise exception 'Please try again.'; end if;
  end loop;
  insert into public.duels (code, creator, opponent, ref, title, picks, deck, state, starts_at, rated, mode, extra, decks)
  values (v_code, p_a, p_b, v_ref, left(case when qa.rated then 'Ranked ' else 'Not ranked ' end || case when qa.mode = 'general' then 'general' else v_ref end, 80),
          v_picks, v_deck, 'countdown', clock_timestamp() + make_interval(secs => (cfg ->> 'countdown')::integer), qa.rated, qa.mode, v_extra, v_decks)
  returning id into v_id;
  insert into public.duel_players (duel_id, user_id, seat, ready) values (v_id, p_a, 1, true), (v_id, p_b, 2, true);
  insert into public.duel_matches (duel_id, code, mode, ref, a, b, rated) values (v_id, v_code, qa.mode, v_ref, p_a, p_b, qa.rated);
  -- remember what each of them has now been asked
  insert into public.duel_asked (user_id, ref, idx, asked_at)
  select u.id, t.e ->> 'ref', (t.e ->> 'i')::integer, clock_timestamp()
    from jsonb_array_elements(v_all) with ordinality as t(e, o), (values (p_a), (p_b)) as u(id)
   where t.o <= v_n
  on conflict (user_id, ref, idx) do update set asked_at = excluded.asked_at;
  update public.duel_queue set matched_code = v_code where user_id in (p_a, p_b);
  return v_code;
end $$;

-- Looks for an opponent for p_me among the students in the queue. The caller holds the queue lock.
-- Same kind of duel, same choice of Ranked or Not ranked, same number of questions; never yourself; for ranked duels
-- never a pair that has played 3 ranked duels today; closest rating first; the rating difference allowed grows with
-- the time the longer-waiting player has waited.
create or replace function public.eduverse_ranked__match(p_me uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare me public.duel_queue%rowtype; c public.duel_queue%rowtype; cfg jsonb := public.eduverse_ranked__cfg();
        v_now timestamptz := clock_timestamp(); v_wait numeric; v_code text;
begin
  delete from public.duel_queue
   where (matched_code is null and polled_at < v_now - make_interval(secs => (cfg ->> 'queue_secs')::integer))
      or (matched_code is not null and polled_at < v_now - interval '2 minutes');
  select * into me from public.duel_queue where user_id = p_me and matched_code is null;
  if me.user_id is null then return null; end if;
  for c in select q.* from public.duel_queue q
            where q.user_id <> p_me and q.matched_code is null and q.mode = me.mode and q.n = me.n and q.rated = me.rated
              and not exists (select 1 from public.account_bans b where b.user_id = q.user_id)
            order by abs(q.elo - me.elo), q.joined_at limit 40
  loop
    v_wait := extract(epoch from (v_now - least(me.joined_at, c.joined_at)));
    if v_wait < (cfg ->> 'gap_open')::numeric
       and abs(c.elo - me.elo) > (cfg ->> 'gap_start')::numeric + (cfg ->> 'gap_step')::numeric * greatest(v_wait, 0) then continue; end if;
    if me.rated then
      if public.eduverse_ranked__pair_count(p_me, c.user_id) >= (cfg ->> 'pair_day')::integer then continue; end if;
      if public.eduverse_ranked__day_count(c.user_id, true) >= (cfg ->> 'rated_day')::integer then continue; end if;
    elsif public.eduverse_ranked__day_count(c.user_id, false) >= (cfg ->> 'casual_day')::integer then continue;
    end if;
    if me.joined_at <= c.joined_at then v_code := public.eduverse_ranked__start(p_me, c.user_id);
    else v_code := public.eduverse_ranked__start(c.user_id, p_me); end if;
    if v_code is not null then return v_code; end if;
  end loop;
  return null;
end $$;

-- Changes the ratings for one finished ranked duel. Safe to call any number of times, from both players at the same
-- moment: the row of duel_matches is locked, and settled_at means it can only ever be done once.
-- Who wins: a player who left loses; a player who finished beats one who did not; then more points; then, when both
-- finished, the shorter time; otherwise it is a draw.
-- A "subject" duel moves the subject rating AND the general rating; a "general" duel moves the general rating only.
create or replace function public.eduverse_ranked__settle(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.duel_matches%rowtype; d public.duels%rowtype; pa public.duel_players%rowtype; pb public.duel_players%rowtype;
        ga public.duel_ratings%rowtype; gb public.duel_ratings%rowtype; sa public.duel_ratings%rowtype; sb public.duel_ratings%rowtype;
        v_n integer; v_res text; v_sa numeric; v_sb numeric; a_out boolean; b_out boolean; a_fin boolean; b_fin boolean;
        v_ga integer; v_gb integer; v_ssa integer; v_ssb integer;
begin
  select * into m from public.duel_matches where duel_id = p_id for update;
  if m.id is null or m.settled_at is not null or not m.rated then return; end if;
  select * into d from public.duels where id = p_id;
  if d.id is null or d.state <> 'done' or not d.rated then return; end if;
  v_n := jsonb_array_length(d.picks);
  select * into pa from public.duel_players where duel_id = p_id and user_id = m.a;
  select * into pb from public.duel_players where duel_id = p_id and user_id = m.b;
  a_out := pa.user_id is null or pa.left_at is not null; b_out := pb.user_id is null or pb.left_at is not null;
  a_fin := not a_out and pa.idx >= v_n; b_fin := not b_out and pb.idx >= v_n;
  v_res := case
    when a_out and b_out then 'draw'
    when a_out then 'b' when b_out then 'a'
    when a_fin <> b_fin then case when a_fin then 'a' else 'b' end
    when pa.score <> pb.score then case when pa.score > pb.score then 'a' else 'b' end
    when a_fin and pa.ms <> pb.ms then case when pa.ms < pb.ms then 'a' else 'b' end
    else 'draw' end;
  v_sa := case v_res when 'a' then 1 when 'b' then 0 else 0.5 end; v_sb := 1 - v_sa;

  -- one player at a time, always in the same order, so two duels ending together cannot block each other
  perform pg_advisory_xact_lock(hashtext('duel-rating:' || least(m.a, m.b)::text));
  perform pg_advisory_xact_lock(hashtext('duel-rating:' || greatest(m.a, m.b)::text));
  insert into public.duel_ratings (user_id, scope) values (m.a, 'general'), (m.b, 'general') on conflict do nothing;
  select * into ga from public.duel_ratings where user_id = m.a and scope = 'general';
  select * into gb from public.duel_ratings where user_id = m.b and scope = 'general';
  v_ga := public.eduverse_ranked__elo(ga.elo, gb.elo, v_sa, ga.games);
  v_gb := public.eduverse_ranked__elo(gb.elo, ga.elo, v_sb, gb.games);
  update public.duel_ratings set elo = v_ga, games = games + 1, wins = wins + (v_sa = 1)::integer, losses = losses + (v_sa = 0)::integer,
         draws = draws + (v_sa = 0.5)::integer, peak = greatest(peak, v_ga), streak = case when v_sa = 1 then streak + 1 else 0 end, updated_at = now()
   where user_id = m.a and scope = 'general';
  update public.duel_ratings set elo = v_gb, games = games + 1, wins = wins + (v_sb = 1)::integer, losses = losses + (v_sb = 0)::integer,
         draws = draws + (v_sb = 0.5)::integer, peak = greatest(peak, v_gb), streak = case when v_sb = 1 then streak + 1 else 0 end, updated_at = now()
   where user_id = m.b and scope = 'general';
  if m.mode = 'subject' then
    insert into public.duel_ratings (user_id, scope) values (m.a, m.ref), (m.b, m.ref) on conflict do nothing;
    select * into sa from public.duel_ratings where user_id = m.a and scope = m.ref;
    select * into sb from public.duel_ratings where user_id = m.b and scope = m.ref;
    v_ssa := public.eduverse_ranked__elo(sa.elo, sb.elo, v_sa, sa.games);
    v_ssb := public.eduverse_ranked__elo(sb.elo, sa.elo, v_sb, sb.games);
    update public.duel_ratings set elo = v_ssa, games = games + 1, wins = wins + (v_sa = 1)::integer, losses = losses + (v_sa = 0)::integer,
           draws = draws + (v_sa = 0.5)::integer, peak = greatest(peak, v_ssa), streak = case when v_sa = 1 then streak + 1 else 0 end, updated_at = now()
     where user_id = m.a and scope = m.ref;
    update public.duel_ratings set elo = v_ssb, games = games + 1, wins = wins + (v_sb = 1)::integer, losses = losses + (v_sb = 0)::integer,
           draws = draws + (v_sb = 0.5)::integer, peak = greatest(peak, v_ssb), streak = case when v_sb = 1 then streak + 1 else 0 end, updated_at = now()
     where user_id = m.b and scope = m.ref;
  end if;
  update public.duel_matches set settled_at = clock_timestamp(), result = v_res,
         a_before = ga.elo, a_after = v_ga, b_before = gb.elo, b_after = v_gb,
         a_scope_before = sa.elo, a_scope_after = v_ssa, b_scope_before = sb.elo, b_scope_after = v_ssb
   where id = m.id;
end $$;

