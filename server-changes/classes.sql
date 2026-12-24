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
