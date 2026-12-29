# EduVerse backend security hardening

The front-end changes are already in this repository (see "What changed in the site"). Everything below is done by hand in Supabase
(project `yazzyldmohngmotiozlj`). I could not see your live database or the `Knovo` / `smooth-processor` / `eduverse_sync_xp` source,
so each patch is written to work without knowing it, and step 0 gives you read-only queries to check the real state.
Paste the step 0 results (and the source of `smooth-processor`, `Knovo`, `eduverse_sync_xp`, `handle_new_user`) back to me and I will
confirm each item as ✅/⚠️/❌ against the real code.

## What changed in the site (already done)
- `paidBlob()` in `live.js` no longer reads the `paid-papers` bucket with the student's token. Failures are now `auth`, `refused`, `missing` or `network`.
- `eduNotify()` in `views2.js` no longer sends teacher details to formsubmit.co. It calls the new `eduverse_notify_educator` function with only the
  student's login token. The function reads the request from the database itself.

## What you do (in order)
1. Run the step 0 queries and save the results.
2. Run SQL 1 (lock the bucket). Then test that a free account can no longer open a paid paper.
3. Redeploy `smooth-processor` (section 2).
4. Redeploy `Knovo` and run the SQL in section 3.
5. Run SQL 4 (XP filter) and call it first inside `eduverse_sync_xp`.
6. Run SQL 5 (username), SQL 6 (RLS fixes from the step 0 findings).
7. Deploy `eduverse_notify_educator` (section 7).
8. Turn on Auth rate limits and CAPTCHA in the dashboard.
9. Run the test script at the end.

---

## 0. Read-only audit queries (run each, nothing changes)

```sql
-- A. Tables without row level security (every row here is a problem)
select schemaname, tablename from pg_tables
 where schemaname = 'public' and not rowsecurity;

-- B. Wide-open policies
select schemaname, tablename, policyname, cmd, roles, qual, with_check
  from pg_policies
 where schemaname in ('public','storage')
   and (qual in ('true') or qual ilike '%auth.role()%authenticated%' or with_check in ('true'));

-- C. Policies on the paid papers bucket
select policyname, cmd, roles, qual, with_check from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
   and (qual ilike '%paid-papers%' or with_check ilike '%paid-papers%');
select id, public from storage.buckets where id = 'paid-papers';   -- public must be false

-- D. Every eduverse_* function: security definer? who may run it?
select p.proname, p.prosecdef as security_definer,
       has_function_privilege('anon', p.oid, 'execute') as anon_can_run,
       has_function_privilege('authenticated', p.oid, 'execute') as signed_in_can_run,
       p.proconfig as settings
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname like 'eduverse\_%'
 order by p.proname;
```

What to look for:
- A: any table listed → `alter table public.<name> enable row level security;` and add a policy.
- B/C: any policy that lets `authenticated` read `paid-papers`, or `using (true)` on credits, plans, bans, teacher requests, XP, paper access.
- D: `anon_can_run = true` on any `eduverse_admin_*` function, or `security_definer = false` on anything that writes. Also `settings` should contain `search_path=public, pg_temp`.

---

## 1. Lock the paid papers bucket (CRITICAL)

```sql
-- The bucket must be private.
update storage.buckets set public = false where id = 'paid-papers';

-- Remove every policy that mentions the bucket. The service role (used only by smooth-processor) bypasses RLS, so it keeps working.
do $$
declare r record;
begin
  for r in select policyname from pg_policies
            where schemaname = 'storage' and tablename = 'objects'
              and (coalesce(qual,'') ilike '%paid-papers%' or coalesce(with_check,'') ilike '%paid-papers%')
  loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
end $$;

-- Safety net: a restrictive policy so a future permissive policy cannot re-open it for signed-in users.
drop policy if exists "paid-papers: no client access" on storage.objects;
create policy "paid-papers: no client access"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'paid-papers') with check (bucket_id <> 'paid-papers');
```

Policies that use `bucket_id = 'paid-papers'` without quoting the name are caught by the loop as well. If you also have a broad policy such as
`using (auth.role() = 'authenticated')` on `storage.objects` with no bucket test, the restrictive policy above still blocks this bucket.

---

## 2. What `smooth-processor` must check on every call

The checks are in `server-changes/smooth-processor-index.ts`. Redeploy it whole: Supabase → Edge Functions →
**Paper** (`smooth-processor`) → Code. A signed-in, unbanned account gets a file when it is the owner,
co-owner or deputy, or has an active plan, or was given that path (`paper_access`). A plan does not open
revision books (the `StudyNotes_` folders) or teachers' courses (`classroom/`). File names may not contain `%`.

---

## 3. Credits for Knovo (CRITICAL)

`server-changes/Knovo-index.ts` counts the credits itself, with the service role. No database function is
needed. An earlier version of this page suggested two that any signed-in student may call, one of which gives
credits back. If you ever ran that SQL, remove them (safe to run either way):

```sql
drop function if exists public.eduverse_refund_credits(integer);
drop function if exists public.eduverse_spend_credits(integer);
revoke insert, update, delete on public.user_limits from anon, authenticated;
```

---

## 4. XP forgery (CRITICAL)

I do not have your `eduverse_sync_xp`, so this patch is a filter you call as the first line of it. It rejects replays, future or old dates, unknown actions, and caps XP
per action and per day. Paste your function and I will merge it into one.

```sql
create table if not exists public.xp_event_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null,
  action text not null,
  xp integer not null,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);
alter table public.xp_event_log enable row level security;       -- no policies: only security definer functions touch it

create or replace function public.eduverse_xp_filter(events jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e jsonb; v_action text; v_key text; v_at timestamptz; v_xp integer;
  v_today integer; v_accept jsonb := '[]'::jsonb; v_n integer := 0;
  v_day_cap constant integer := 600;      -- XP per user per day
  v_batch_cap constant integer := 300;    -- events per call
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select coalesce(sum(xp), 0) into v_today from public.xp_event_log
   where user_id = auth.uid() and created_at > now() - interval '24 hours';

  for e in select * from jsonb_array_elements(coalesce(events, '[]'::jsonb)) loop
    v_n := v_n + 1; exit when v_n > v_batch_cap;
    v_action := e->>'action'; v_key := left(coalesce(e->>'event_key', ''), 80);
    begin v_at := (e->>'occurred_at')::timestamptz; exception when others then continue; end;
    -- XP per action: edit this list to match what the site really awards
    v_xp := case v_action
              when 'topic'  then 20
              when 'answer' then case when (e->>'correct')::boolean then 10 else 2 end
              when 'mock'   then 40
              when 'focus'  then 15
              when 'card'   then 3
              else 0 end;
    continue when v_xp = 0 or v_key = '';
    continue when v_at > now() + interval '5 minutes' or v_at < now() - interval '45 days';
    continue when v_today + v_xp > v_day_cap;
    insert into public.xp_event_log (user_id, event_key, action, xp, occurred_at)
      values (auth.uid(), v_key, v_action, v_xp, v_at)
      on conflict (user_id, event_key) do nothing;
    if found then
      v_today := v_today + v_xp;
      v_accept := v_accept || jsonb_build_array(e);
    end if;
  end loop;
  return v_accept;
end $$;
revoke execute on function public.eduverse_xp_filter(jsonb) from public, anon, authenticated;   -- only called from inside eduverse_sync_xp
```

Then, as the first statement in the body of `eduverse_sync_xp`: `events := public.eduverse_xp_filter(events);` and let the rest of the function process only what is returned.
If the existing function inserts events with its own unique key already, keep it too. The action names in the `case` must match what `live.js` sends: check them with
`grep -n "action:" live.js` (the XP ledger builder) and edit the list. Note: the 45-day window also stops brand-new accounts from importing very old history, which is the intended behavior.

---

## 5. Username policy (trigger)

Replace the word list with the same one used in `live.js` (search for the banned words array in that file).

```sql
create or replace function public.eduverse_username_ok(p text)
returns boolean language plpgsql immutable as $$
declare n text; w text;
  words text[] := array['admin','owner','moderator','support','eduverse','knovo','staff'];   -- paste the real list from live.js
begin
  n := lower(coalesce(p, ''));
  n := translate(n, '01345789@$!|', 'oieastbgasil');
  n := regexp_replace(n, '[^a-z]', '', 'g');
  foreach w in array words loop
    if position(w in n) > 0 then return false; end if;
  end loop;
  return true;
end $$;

-- Add this near the top of handle_new_user (or a before insert/update trigger on profiles), using the same column you read the name from:
--   if not public.eduverse_username_ok(new_name) then raise exception 'That username is not allowed'; end if;
```

---

## 6. RLS fixes

Use the step 0 results. The usual pattern for every sensitive table (credits, plans, bans, teacher requests, XP, paper access):

```sql
alter table public.<table> enable row level security;
drop policy if exists "<bad policy name>" on public.<table>;
create policy "own rows read" on public.<table> for select to authenticated using (user_id = auth.uid());
-- no insert/update/delete policy: writes happen only through security definer functions
revoke insert, update, delete on public.<table> from anon, authenticated;
```

Each `eduverse_admin_*` function must start with an explicit role check and must not be executable by `anon`:

```sql
-- first lines of every eduverse_admin_* function:
--   if not public.eduverse_is_admin() then raise exception 'Not allowed'; end if;
-- partner functions (eduverse_partner_set_workshop / clear_workshop):
--   if not exists (select 1 from <partner table> where user_id = auth.uid() and subject_ref = p_subject) then raise exception 'Not allowed'; end if;
revoke execute on function public.<name>(<args>) from public, anon;
grant  execute on function public.<name>(<args>) to authenticated;
```

Send me the step 0 D result and the source of the `eduverse_admin_*`, `eduverse_partner_*`, `eduverse_spin`, `eduverse_claim_season_reward`, `eduverse_log_usage` and `eduverse_contact_note` functions
so I can mark each ✅/⚠️/❌ and write the exact fixes instead of the pattern.

---

## 7. `eduverse_notify_educator` (replaces formsubmit.co)

The code is `server-changes/eduverse_notify_educator-index.ts`. Its secrets are `GMAIL_USER`,
`GMAIL_APP_PASSWORD` and, optionally, `NOTIFY_TO`. Run `server-changes/teacher-notify.sql` once so that one
request sends one email.

---

## 8. Dashboard settings (you do these)

Supabase → Authentication:
- Rate Limits: lower sign-ups and sign-ins per hour per IP, and email sends per hour.
- Attack Protection: turn on CAPTCHA (Cloudflare Turnstile or hCaptcha). The sign-in page then needs the captcha token passed in the sign-up/recover calls, so tell me when it is on and I will add it to `signin.html` and `live.js`.
- Email: turn on "Confirm email" and set a minimum password length.

---

## 9. Test script (use a fresh free account)

1. **Paid paper refused.** Sign in with the new free account, open any paid paper: it must show "Pro required". Then in DevTools console run:
   `fetch('https://yazzyldmohngmotiozlj.supabase.co/storage/v1/object/authenticated/paid-papers/<any real file path>',{headers:{apikey:'<publishable key>',Authorization:'Bearer '+(await EVLive.getSession()).access_token}}).then(r=>r.status)`
   Expected: 400/404/403, never 200.
2. **Fake plan.** Console: `localStorage.ev_plan=JSON.stringify({plan:'pro',email:EVLive.user().email})`, reload, open a paid paper: still refused. Ask Knovo 21 messages: the 21st is refused with 429 and a wait time.
3. **Parallel spend.** Send 30 Knovo messages at once: at most 20 succeed in total.
4. **Fake XP.** Console: `EVLive.rpc('eduverse_sync_xp',{events:[{action:'mock',event_key:'x1',correct:true,occurred_at:'2099-01-01T00:00:00Z'},{action:'topic',event_key:'x2',correct:true,occurred_at:new Date().toISOString()},{action:'topic',event_key:'x2',correct:true,occurred_at:new Date().toISOString()}]})`
   Expected: the 2099 event is dropped, `x2` counts once; sending 100 different keys stops at the daily cap.
5. **Username.** Sign up with `4dm1n` or `0wner`: rejected by the server.
6. **Admin RPC.** As the free account: `EVLive.rpc('eduverse_admin_gift_pro',{p_email:'a@b.c',p_days:30})` must fail with "Not allowed".
7. **Teacher form.** Submit an educator request; check your inbox for one email and that the browser Network tab shows no request to formsubmit.co.
