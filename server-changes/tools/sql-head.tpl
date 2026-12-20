-- EduVerse "My tests & sheets" (a community library of tests and revision sheets made by students).
-- Paste ALL of this into the Supabase SQL Editor and press Run. Safe to run again.
-- Needs the existing tables public.account_bans and public.profiles and the function public.eduverse_is_admin()
-- (the same owner check the website already uses for EVLive.isOwner).
--
-- How it keeps school-safe:
--   * every text field goes through public.eduverse_text_ok() before it is saved (the same rules as the website's safety.js,
--     generated from the same list). The website check is a convenience; THIS is the real gate.
--   * public.eduverse_test_report(): anyone who opens somebody else's item can report it. 3 different reporters hide it
--     automatically until the owner has looked at it (owner review page: #testreview).
--   * limits per student: 15 new items a day, 60 saves a day, 100 stored items, 10 reports a day. Banned accounts cannot
--     create, report or play.
-- No word list catches everything. The report button and the owner's review are the real safety net.

create table if not exists public.user_tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mcq', 'written', 'cards', 'sheet')),
  title text not null check (char_length(title) between 3 and 80),
  subject text not null default 'Other' check (char_length(subject) between 1 and 60),
  level text not null default 'Other' check (level in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other')),
  description text not null default '' check (char_length(description) <= 200),
  time_limit integer not null default 0 check (time_limit between 0 and 180),
  lang text not null default '' check (char_length(lang) <= 20),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  token text not null unique,
  status text not null default 'live' check (status in ('live', 'hidden')),
  body jsonb not null,
  plays integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_tests_owner_idx on public.user_tests (owner_id, updated_at desc);
create index if not exists user_tests_public_idx on public.user_tests (visibility, status, created_at desc);

create table if not exists public.user_test_reports (
  test_id uuid not null references public.user_tests(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('Inappropriate', 'Hate or bullying', 'Dangerous', 'Wrong or misleading', 'Spam', 'Other')),
  note text not null default '' check (char_length(note) <= 140),
  created_at timestamptz not null default now(),
  primary key (test_id, reporter_id)
);
create table if not exists public.user_test_plays (
  test_id uuid not null references public.user_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  score numeric(5,1) not null default 0,
  total integer not null default 0,
  secs integer not null default 0,
  primary key (test_id, user_id, day)
);
create table if not exists public.user_test_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  act text not null check (act in ('create', 'save', 'report')),
  at timestamptz not null default now()
);
create index if not exists user_test_log_idx on public.user_test_log (user_id, act, at desc);
alter table public.user_tests enable row level security;
alter table public.user_test_reports enable row level security;
alter table public.user_test_plays enable row level security;
alter table public.user_test_log enable row level security;
revoke all on public.user_tests, public.user_test_reports, public.user_test_plays, public.user_test_log from anon, authenticated;

-- ---------- 1. The safety check (generated from safety.js by tests/gen-sql-rules.js: do not edit by hand) ----------
-- BEGIN GENERATED RULES
-- END GENERATED RULES

create or replace function public.eduverse_text_ok(p text)
returns boolean language sql stable set search_path = public, pg_temp as $$ select public.eduverse_text_why(p) is null $$;

-- Raises a plain-English error when a field is not allowed. p_label is for example 'question 3' or 'title'.
create or replace function public.eduverse_test_chk(p text, p_label text)
returns void language plpgsql stable set search_path = public, pg_temp as $$
begin
  if p is not null and p <> '' and not public.eduverse_text_ok(p) then
    raise exception 'Your % has something that is not allowed on EduVerse. Please change it.', p_label;
  end if;
end $$;

-- One line of text: no control characters, trimmed, cut to p_max.
create or replace function public.eduverse_test_line(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[\x01-\x1F\x7F]', ' ', 'g'), ' +', ' ', 'g')), p_max) $$;
-- Several lines of text (a sheet block): keeps new lines.
create or replace function public.eduverse_test_block(p text, p_max integer)
returns text language sql immutable set search_path = public, pg_temp as $$
  select left(btrim(regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\x01-\x09\x0B-\x1F\x7F]', ' ', 'g')), p_max) $$;

create or replace function public.eduverse_test_is_site_owner()
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return false; end if;
  begin return coalesce(public.eduverse_is_admin(), false); exception when others then return false; end;
end $$;

create or replace function public.eduverse_test_first_name(p_uid uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nullif(split_part(btrim(pr.full_name), ' ', 1), '') from public.profiles pr where pr.id = p_uid), 'A student') $$;

-- ---------- 2. Save (create or change) ----------
create or replace function public.eduverse_test_save(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid; v_old public.user_tests%rowtype;
  v_kind text; v_title text; v_subject text; v_level text; v_desc text; v_lang text; v_vis text; v_time integer;
  v_body jsonb; v_in jsonb := coalesce(p -> 'body', '{}'::jsonb);
  v_arr jsonb; v_it jsonb; v_n integer; i integer; j integer; v_q text; v_a text; v_e text; v_o jsonb; v_c integer; v_m integer; v_k jsonb;
  v_opts jsonb; v_o1 text; v_all text; v_keys jsonb; v_h text; v_t text; v_total integer := 0; v_token text; v_row public.user_tests%rowtype;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Nothing to save.'; end if;
  perform pg_advisory_xact_lock(hashtext('user_tests:' || v_uid::text));
  v_id := nullif(p ->> 'id', '')::uuid;
  if v_id is not null then
    select * into v_old from public.user_tests where id = v_id and owner_id = v_uid;
    if not found then raise exception 'You can only change your own tests and sheets.'; end if;
    v_kind := v_old.kind;
  else
    v_kind := lower(coalesce(p ->> 'kind', ''));
    if v_kind not in ('mcq', 'written', 'cards', 'sheet') then raise exception 'Choose what you want to make: multiple choice, written, flashcards or a sheet.'; end if;
  end if;

  -- limits
  delete from public.user_test_log where at < now() - interval '3 days';
  if (select count(*) from public.user_test_log where user_id = v_uid and act in ('create', 'save') and at > now() - interval '24 hours') >= 60 then
    raise exception 'You have saved a lot today (60 saves a day). Please try again tomorrow.'; end if;
  if v_id is null then
    if (select count(*) from public.user_tests where owner_id = v_uid) >= 100 then
      raise exception 'You already have 100 tests and sheets. Please delete some first.'; end if;
    if (select count(*) from public.user_test_log where user_id = v_uid and act = 'create' and at > now() - interval '24 hours') >= 15 then
      raise exception 'You have made 15 new ones today, which is the most for one day. Please come back tomorrow.'; end if;
  end if;

  -- details
  v_title := public.eduverse_test_line(p ->> 'title', 80);
  if char_length(v_title) < 3 then raise exception 'Give it a title (3 to 80 letters).'; end if;
  perform public.eduverse_test_chk(v_title, 'title');
  v_subject := public.eduverse_test_line(p ->> 'subject', 60); if v_subject = '' then v_subject := 'Other'; end if;
  perform public.eduverse_test_chk(v_subject, 'subject');
  v_level := coalesce(p ->> 'level', 'Other'); if v_level not in ('O Level', 'IGCSE', 'A Level', 'Edexcel IAL', 'Other') then v_level := 'Other'; end if;
  v_desc := public.eduverse_test_line(p ->> 'description', 200);
  perform public.eduverse_test_chk(v_desc, 'description');
  v_lang := public.eduverse_test_line(p ->> 'lang', 20);
  perform public.eduverse_test_chk(v_lang, 'language note');
  v_vis := coalesce(p ->> 'visibility', case when v_id is null then 'private' else v_old.visibility end);
  if v_vis not in ('private', 'public') then raise exception 'Choose private or public.'; end if;
  v_time := 0;
  if v_kind in ('mcq', 'written') then
    begin v_time := coalesce(nullif(p ->> 'time_limit', '')::integer, 0); exception when others then v_time := 0; end;
    if v_time < 0 or v_time > 180 then raise exception 'The time limit must be from 1 to 180 minutes, or none.'; end if;
  end if;

  -- content
  if v_kind = 'mcq' then
    v_arr := v_in -> 'q';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your questions.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 3 or v_n > 40 then raise exception 'A multiple-choice test needs 3 to 40 questions (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Question % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 300);
      if v_q = '' then raise exception 'Question % needs some words.', i + 1; end if;
      v_all := v_q;
      v_o := v_it -> 'o';
      if v_o is null or jsonb_typeof(v_o) <> 'array' or jsonb_array_length(v_o) <> 4 then raise exception 'Question % needs exactly 4 answer choices.', i + 1; end if;
      v_opts := '[]'::jsonb;
      for j in 0 .. 3 loop
        v_o1 := public.eduverse_test_line(v_o ->> j, 120);
        if v_o1 = '' then raise exception 'Question % has an empty answer choice.', i + 1; end if;
        v_all := v_all || ' | ' || v_o1;
        v_opts := v_opts || to_jsonb(v_o1);
      end loop;
      begin v_c := (v_it ->> 'c')::integer; exception when others then v_c := null; end;
      if v_c is null or v_c < 0 or v_c > 3 then raise exception 'Question % needs one correct answer.', i + 1; end if;
      v_e := public.eduverse_test_line(v_it ->> 'e', 300);
      perform public.eduverse_test_chk(v_all || ' | ' || v_e, 'question ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'o', v_opts, 'c', v_c, 'e', v_e));
    end loop;
    v_body := jsonb_build_object('q', v_body);
  elsif v_kind = 'written' then
    v_arr := v_in -> 'q';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your questions.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 1 or v_n > 20 then raise exception 'A written test needs 1 to 20 questions (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Question % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 300);
      if v_q = '' then raise exception 'Question % needs some words.', i + 1; end if;
      v_a := public.eduverse_test_block(v_it ->> 'a', 600);
      if v_a = '' then raise exception 'Question % needs a model answer.', i + 1; end if;
      v_all := v_q || ' | ' || v_a;
      begin v_m := coalesce(nullif(v_it ->> 'm', '')::integer, 1); exception when others then v_m := 1; end;
      if v_m < 1 or v_m > 6 then raise exception 'Marks for question % must be from 1 to 6.', i + 1; end if;
      v_keys := '[]'::jsonb; v_k := v_it -> 'k';
      if v_k is not null and jsonb_typeof(v_k) = 'array' then
        for j in 0 .. least(jsonb_array_length(v_k), 6) - 1 loop
          v_o1 := public.eduverse_test_line(v_k ->> j, 100);
          if v_o1 <> '' then
            v_all := v_all || ' | ' || v_o1;
            v_keys := v_keys || to_jsonb(v_o1);
          end if;
        end loop;
      end if;
      perform public.eduverse_test_chk(v_all, 'question ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'a', v_a, 'm', v_m, 'k', v_keys));
    end loop;
    v_body := jsonb_build_object('q', v_body);
  elsif v_kind = 'cards' then
    v_arr := v_in -> 'c';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add your flashcards.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 4 or v_n > 100 then raise exception 'A flashcard set needs 4 to 100 cards (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Card % is not filled in.', i + 1; end if;
      v_q := public.eduverse_test_line(v_it ->> 'q', 200);
      v_a := public.eduverse_test_line(v_it ->> 'a', 300);
      if v_q = '' or v_a = '' then raise exception 'Card % needs both a front and a back.', i + 1; end if;
      perform public.eduverse_test_chk(v_q || ' | ' || v_a, 'card ' || (i + 1));
      v_body := v_body || jsonb_build_array(jsonb_build_object('q', v_q, 'a', v_a));
    end loop;
    v_body := jsonb_build_object('c', v_body);
  else
    v_arr := v_in -> 's';
    if v_arr is null or jsonb_typeof(v_arr) <> 'array' then raise exception 'Add some text to your sheet.'; end if;
    v_n := jsonb_array_length(v_arr);
    if v_n < 1 or v_n > 12 then raise exception 'A sheet can have 1 to 12 sections (you have %).', v_n; end if;
    v_body := '[]'::jsonb;
    for i in 0 .. v_n - 1 loop
      v_it := v_arr -> i;
      if jsonb_typeof(v_it) <> 'object' then raise exception 'Section % is not filled in.', i + 1; end if;
      v_h := public.eduverse_test_line(v_it ->> 'h', 80);
      v_t := public.eduverse_test_block(v_it ->> 't', 2000);
      if v_t = '' then raise exception 'Section % needs some text.', i + 1; end if;
      perform public.eduverse_test_chk(v_h || ' | ' || v_t, 'section ' || (i + 1));
      v_total := v_total + char_length(v_h) + char_length(v_t);
      v_body := v_body || jsonb_build_array(jsonb_build_object('h', v_h, 't', v_t));
    end loop;
    if v_total > 8000 then raise exception 'A sheet can hold 8000 letters in all. Yours has %. Please shorten it.', v_total; end if;
    v_body := jsonb_build_object('s', v_body);
  end if;

  if v_id is null then
    v_token := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32);
    insert into public.user_tests (owner_id, kind, title, subject, level, description, time_limit, lang, visibility, token, body)
      values (v_uid, v_kind, v_title, v_subject, v_level, v_desc, v_time, v_lang, v_vis, v_token, v_body)
      returning * into v_row;
    insert into public.user_test_log (user_id, act) values (v_uid, 'create');
  else
    update public.user_tests set title = v_title, subject = v_subject, level = v_level, description = v_desc, time_limit = v_time,
        lang = v_lang, visibility = v_vis, body = v_body, updated_at = now()
      where id = v_id returning * into v_row;
    insert into public.user_test_log (user_id, act) values (v_uid, 'save');
  end if;
  return jsonb_build_object('id', v_row.id, 'token', v_row.token, 'visibility', v_row.visibility, 'status', v_row.status);
end $$;

-- ---------- 3. Delete, visibility, new link ----------
create or replace function public.eduverse_test_delete(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  delete from public.user_tests where id = p_id and owner_id = auth.uid();
  return found;
end $$;

create or replace function public.eduverse_test_set_visibility(p_id uuid, p_vis text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = auth.uid()) then raise exception 'This account is suspended'; end if;
  if p_vis not in ('private', 'public') then raise exception 'Choose private or public.'; end if;
  update public.user_tests set visibility = p_vis, updated_at = now() where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'You can only change your own tests and sheets.'; end if;
  return p_vis;
end $$;

create or replace function public.eduverse_test_new_token(p_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_t text := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32);
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.user_tests set token = v_t where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'You can only change your own tests and sheets.'; end if;
  return v_t;
end $$;

-- ---------- 4. Read ----------
-- p_key is the id of a public item, or the long link code of any item. Hidden items show only "hidden" to everyone but the owner.
create or replace function public.eduverse_test_get(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_mine boolean; v_site boolean;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null then return null; end if;
  v_mine := (t.owner_id = v_uid);
  v_site := public.eduverse_test_is_site_owner();
  if not v_mine and not v_site and exists (select 1 from public.account_bans b where b.user_id = t.owner_id) then return null; end if;
  if t.status = 'hidden' and not v_mine and not v_site then return jsonb_build_object('hidden', true, 'id', t.id); end if;
  return jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level, 'description', t.description,
    'time_limit', t.time_limit, 'lang', t.lang, 'visibility', t.visibility, 'status', t.status, 'body', t.body, 'plays', t.plays,
    'created_at', t.created_at, 'updated_at', t.updated_at, 'mine', v_mine,
    'token', case when v_mine then t.token else null end,
    'by', public.eduverse_test_first_name(t.owner_id),
    'reported', exists (select 1 from public.user_test_reports r where r.test_id = t.id and r.reporter_id = v_uid));
end $$;

create or replace function public.eduverse_my_tests()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level,
      'description', t.description, 'visibility', t.visibility, 'token', t.token, 'status', t.status, 'plays', t.plays, 'updated_at', t.updated_at,
      'n', coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0), 'time_limit', t.time_limit)
      order by t.updated_at desc)
    from public.user_tests t where t.owner_id = auth.uid()), '[]'::jsonb);
end $$;

create or replace function public.eduverse_test_list_public(p_q text default '', p_subject text default '', p_level text default '',
  p_kind text default '', p_sort text default 'new', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_q text := left(btrim(coalesce(p_q, '')), 60); v_like text; v_page integer := greatest(coalesce(p_page, 1), 1); v_total integer; v_items jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  select count(*) into v_total from public.user_tests t
    where t.visibility = 'public' and t.status = 'live'
      and not exists (select 1 from public.account_bans b where b.user_id = t.owner_id)
      and (v_q = '' or t.title ilike v_like escape '\' or t.description ilike v_like escape '\' or t.subject ilike v_like escape '\')
      and (coalesce(p_subject, '') = '' or t.subject = p_subject) and (coalesce(p_level, '') = '' or t.level = p_level) and (coalesce(p_kind, '') = '' or t.kind = p_kind);
  select coalesce(jsonb_agg(x.j order by x.ord), '[]'::jsonb) into v_items from (
    select jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level, 'description', t.description,
        'time_limit', t.time_limit, 'plays', t.plays, 'created_at', t.created_at, 'by', public.eduverse_test_first_name(t.owner_id),
        'n', coalesce(jsonb_array_length(coalesce(t.body -> 'q', t.body -> 'c', t.body -> 's')), 0)) as j,
      row_number() over (order by case when p_sort = 'plays' then t.plays end desc nulls last, t.created_at desc) as ord
    from public.user_tests t
    where t.visibility = 'public' and t.status = 'live'
      and not exists (select 1 from public.account_bans b where b.user_id = t.owner_id)
      and (v_q = '' or t.title ilike v_like escape '\' or t.description ilike v_like escape '\' or t.subject ilike v_like escape '\')
      and (coalesce(p_subject, '') = '' or t.subject = p_subject) and (coalesce(p_level, '') = '' or t.level = p_level) and (coalesce(p_kind, '') = '' or t.kind = p_kind)
    order by case when p_sort = 'plays' then t.plays end desc nulls last, t.created_at desc
    offset (v_page - 1) * 20 limit 20) x;
  return jsonb_build_object('total', v_total, 'page', v_page, 'per', 20, 'items', v_items);
end $$;

-- ---------- 5. Play and report ----------
-- Counts one play per student per item per day. The owner's own plays are not counted. Returns true when it was counted.
create or replace function public.eduverse_test_play(p_key text, p_score numeric, p_total integer, p_secs integer)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_n integer;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null or t.status <> 'live' or t.owner_id = v_uid then return false; end if;
  insert into public.user_test_plays (test_id, user_id, score, total, secs)
    values (t.id, v_uid, least(greatest(coalesce(p_score, 0), 0), 999), least(greatest(coalesce(p_total, 0), 0), 999), least(greatest(coalesce(p_secs, 0), 0), 20000))
    on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.user_tests set plays = plays + 1 where id = t.id; end if;
  return v_n > 0;
end $$;

-- Report an item that somebody else made. 3 different people hide it until the owner has checked it.
create or replace function public.eduverse_test_report(p_key text, p_reason text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); t public.user_tests%rowtype; v_key text := btrim(coalesce(p_key, '')); v_note text := public.eduverse_test_line(p_note, 140); v_cnt integer; v_hidden boolean := false; v_n integer;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if exists (select 1 from public.account_bans b where b.user_id = v_uid) then raise exception 'This account is suspended'; end if;
  if p_reason not in ('Inappropriate', 'Hate or bullying', 'Dangerous', 'Wrong or misleading', 'Spam', 'Other') then raise exception 'Please choose a reason.'; end if;
  perform public.eduverse_test_chk(v_note, 'note');
  if v_key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    select * into t from public.user_tests where id = v_key::uuid;
    if found and t.owner_id <> v_uid and t.visibility <> 'public' then t := null; end if;
  elsif v_key ~ '^[0-9a-zA-Z]{20,64}$' then
    select * into t from public.user_tests where token = v_key;
  end if;
  if t.id is null then raise exception 'That item could not be found.'; end if;
  if t.owner_id = v_uid then raise exception 'This one is yours. You can delete it instead.'; end if;
  if (select count(*) from public.user_test_log where user_id = v_uid and act = 'report' and at > now() - interval '24 hours') >= 10 then
    raise exception 'You have sent 10 reports today. Thank you. Please try again tomorrow.'; end if;
  insert into public.user_test_reports (test_id, reporter_id, reason, note) values (t.id, v_uid, p_reason, v_note) on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n > 0 then insert into public.user_test_log (user_id, act) values (v_uid, 'report'); end if;
  select count(distinct reporter_id) into v_cnt from public.user_test_reports where test_id = t.id;
  if v_cnt >= 3 and t.status = 'live' then update public.user_tests set status = 'hidden' where id = t.id; v_hidden := true; end if;
  return jsonb_build_object('ok', true, 'already', v_n = 0, 'hidden', v_hidden or t.status = 'hidden');
end $$;

-- ---------- 6. Owner review (only the site owner, the same check as the Owner site) ----------
create or replace function public.eduverse_test_review_list()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_test_is_site_owner() then raise exception 'Owner only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'subject', t.subject, 'level', t.level,
      'visibility', t.visibility, 'status', t.status, 'description', t.description, 'body', t.body, 'plays', t.plays,
      'by', public.eduverse_test_first_name(t.owner_id), 'created_at', t.created_at,
      'reports', (select count(*) from public.user_test_reports r where r.test_id = t.id),
      'reasons', coalesce((select jsonb_agg(jsonb_build_object('reason', r.reason, 'note', r.note, 'at', r.created_at) order by r.created_at)
                            from public.user_test_reports r where r.test_id = t.id), '[]'::jsonb))
      order by (t.status = 'hidden') desc, t.created_at desc)
    from public.user_tests t where t.status = 'hidden' or exists (select 1 from public.user_test_reports r where r.test_id = t.id)), '[]'::jsonb);
end $$;

create or replace function public.eduverse_test_review_set(p_id uuid, p_action text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_test_is_site_owner() then raise exception 'Owner only'; end if;
  if p_action = 'restore' then
    update public.user_tests set status = 'live' where id = p_id;
    delete from public.user_test_reports where test_id = p_id;
    return 'restored';
  elsif p_action = 'delete' then
    delete from public.user_tests where id = p_id;
    return 'deleted';
  end if;
  raise exception 'Unknown action';
end $$;

-- ---------- 7. Who may call what ----------
revoke all on function public.eduverse_text_why(text), public.eduverse_text_ok(text), public.eduverse_test_chk(text, text),
  public.eduverse_test_line(text, integer), public.eduverse_test_block(text, integer), public.eduverse_test_is_site_owner(),
  public.eduverse_test_first_name(uuid), public.eduverse_test_save(jsonb), public.eduverse_test_delete(uuid),
  public.eduverse_test_set_visibility(uuid, text), public.eduverse_test_new_token(uuid), public.eduverse_test_get(text),
  public.eduverse_my_tests(), public.eduverse_test_list_public(text, text, text, text, text, integer),
  public.eduverse_test_play(text, numeric, integer, integer), public.eduverse_test_report(text, text, text),
  public.eduverse_test_review_list(), public.eduverse_test_review_set(uuid, text) from public, anon;
grant execute on function public.eduverse_test_save(jsonb),
  public.eduverse_test_delete(uuid), public.eduverse_test_set_visibility(uuid, text), public.eduverse_test_new_token(uuid),
  public.eduverse_test_get(text), public.eduverse_my_tests(), public.eduverse_test_list_public(text, text, text, text, text, integer),
  public.eduverse_test_play(text, numeric, integer, integer), public.eduverse_test_report(text, text, text),
  public.eduverse_test_review_list(), public.eduverse_test_review_set(uuid, text) to authenticated;

notify pgrst, 'reload schema';
