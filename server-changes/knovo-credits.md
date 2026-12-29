# Knovo plans and credits: the server steps

The website in this repository already shows the new plans and reads the new credit balances.
The counting itself happens on the Knovo server (a Supabase Edge Function) and in the database.
Neither is in this repository, so these steps are done by hand in Supabase.

Do them in this order. Until both are done, Knovo keeps working with the old limits.

> **Short voice answers** ("Hey Knovo, what is ...?") have their own daily allowance, apart from these credits.
> Its two steps are in `server-changes/voice-allowance.md`. The function code is
> `server-changes/Knovo-index.ts`.
>
> **Notes from a recording** (Study area): the first hour each day is free for every account, then
> 3 credits for every 5 minutes. Its two steps are in `server-changes/study-area-recordings.md`.

| Step | Where | Time |
|---|---|---|
| 1. Run the SQL below | Supabase → SQL Editor | 1 minute |
| 2. Replace the Knovo function code | Supabase → Edge Functions → Knovo → Code | 3 minutes |
| 3. Check it | The website, signed in as a normal student | 1 minute |

## What the new system does

1 credit = 1 normal Knovo message.

| Plan | Credits |
|---|---|
| Knovo Free | 20, refilled 5 hours after the first one is used (so more than once a day) |
| Knovo Plus Monthly | 1,500 a month, no daily limit |
| Exam Season Pass | 5,000 in total, usable for 120 days, no refill |
| Knovo Plus Annual | 1,500 a month, refilled each month for 12 months |
| Top-up pack | 300 credits, valid 12 months |

| Action | Credits |
|---|---|
| Chat message | 1 (a very long message: 2) |
| Raised-hand question in a Live Lesson | 1 |
| Live Lesson | 10 |
| Image | 3 |
| Photo attached to a lesson | 1 each |
| PDF attached to a lesson | 3 (up to 10 pages) or 5 (up to 20), its page pictures included |

- **Image price:** the Knovo function generates images with Cloudflare `@cf/black-forest-labs/flux-1-schnell`,
  the small fast model, so an image costs 3 credits.
- **Spending order:** a paid student uses plan credits first, then top-up credits. A free student uses the
  20 free credits first, then top-up credits.
- **Only the owner is unlimited.** Developers (co-owners) are also not charged, because the function treats
  them like the owner; change `isOwner` in the function if you want them charged.
- **Gifted Pro** (and season winners given Pro) get the Knovo Plus Monthly allowance until `pro_until`.
- Every paid plan keeps `plan = 'pro'` in `user_limits`, so the topical papers stay included. Revision books and
  teachers' courses are not part of any plan (see `smooth-processor-index.ts`).
- If the AI fails or refuses to answer, the credits taken for that request are given back.
- **Safety:** what students type is checked by Llama Guard and attached pictures by a second check before the
  tutor sees them, and the tutor rules keep answers suitable for a 13 year old. The website asks each student to confirm they are 13 or
  over (with a parent or guardian's permission if under 18) before the first use. A refused question
  costs nothing and is not retried on another model.

---

## Step 1. Database (SQL)

Open https://supabase.com/dashboard/project/yazzyldmohngmotiozlj/sql/new, paste everything in the box
below, and press **Run**. It is safe to run more than once.

What it adds:

1. **Columns on `user_limits`:** `plan_type` (free / monthly / season / annual), `pool_credits_left`,
   `pool_size`, `pool_resets_at`, `topup_credits_left`, `topup_expires_at` (and the two daily-credit columns
   `credits_used`, `credits_window_start` if they are not there yet).
2. **`eduverse_my_credits()`**: the student's own balance, which the website shows before the first message.
3. **Gift functions for the owner:** `eduverse_admin_gift_plan(email, plan, days)`,
   `eduverse_admin_gift_topup(email, credits)`, and updates to `eduverse_admin_gift_pro`,
   `eduverse_admin_remove_pro` and `eduverse_my_plan` so they set and clear the plan type and pool.
4. **Cost log:** the `knovo_usage_log` table, a small price table, and a view that shows the average cost per
   action for the last 7 days.

```sql
/* =====================================================================
   EDUVERSE — KNOVO PLANS AND CREDITS (run once in Supabase; safe to run again)
   Run this AFTER the main EduVerse database setup.
   ===================================================================== */

/* ---------- 1. New columns on user_limits ---------- */
alter table public.user_limits
  add column if not exists credits_used integer not null default 0,
  add column if not exists credits_window_start timestamptz not null default '2000-01-01',
  add column if not exists plan_type text not null default 'free',
  add column if not exists pool_credits_left integer not null default 0,
  add column if not exists pool_size integer not null default 0,
  add column if not exists pool_resets_at timestamptz,
  add column if not exists topup_credits_left integer not null default 0,
  add column if not exists topup_expires_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'user_limits_plan_type_ok') then
    alter table public.user_limits add constraint user_limits_plan_type_ok
      check (plan_type in ('free','monthly','season','annual'));
  end if;
end $$;

/* Accounts that already have Pro (gifts made before today) get the monthly allowance. */
update public.user_limits
   set plan_type = 'monthly', pool_size = 1500, pool_credits_left = 1500, pool_resets_at = now() + interval '1 month'
 where plan = 'pro' and plan_type = 'free';

/* ---------- 2. The student's own balance (the website reads this) ---------- */
create or replace function public.eduverse_my_credits()
returns table (my_plan text, daily_left integer, daily_size integer, daily_resets_at timestamptz,
               pool_left integer, pool_size integer, pool_resets_at timestamptz,
               topup_left integer, plan_until timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r public.user_limits%rowtype; v_paid boolean; v_type text; v_fresh boolean;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into r from public.user_limits where user_id = auth.uid();
  if not found then
    return query select 'free'::text, 20, 20, null::timestamptz, null::integer, null::integer, null::timestamptz, 0, null::timestamptz;
    return;
  end if;
  v_paid := r.plan = 'pro' and (r.pro_until is null or r.pro_until > now());
  v_type := case when r.plan_type in ('monthly','season','annual') then r.plan_type else 'monthly' end;
  v_fresh := now() - r.credits_window_start >= interval '5 hours';
  return query select
    case when v_paid then v_type else 'free' end,
    case when v_fresh then 20 else greatest(0, 20 - r.credits_used) end,
    20,
    case when v_fresh then null else r.credits_window_start + interval '5 hours' end,
    case when not v_paid then null
         when r.pool_size = 0 then case v_type when 'season' then 5000 else 1500 end
         when v_type <> 'season' and (r.pool_resets_at is null or r.pool_resets_at <= now()) then r.pool_size
         else r.pool_credits_left end,
    case when not v_paid then null when r.pool_size = 0 then case v_type when 'season' then 5000 else 1500 end else r.pool_size end,
    case when not v_paid then null when v_type = 'season' then r.pro_until else r.pool_resets_at end,
    case when r.topup_credits_left > 0 and (r.topup_expires_at is null or r.topup_expires_at > now()) then r.topup_credits_left else 0 end,
    case when v_paid then r.pro_until else null end;
end;
$$;
revoke execute on function public.eduverse_my_credits() from public, anon;
grant execute on function public.eduverse_my_credits() to authenticated;

/* ---------- 3. Owner: give a plan or a top-up by email ---------- */
/* p_plan: 'monthly' (1,500 credits a month), 'season' (5,000 credits for 120 days),
           'annual' (1,500 a month for 12 months).
   p_days: how long it lasts. 0 = the usual length (30 / 120 / 365 days). */
create or replace function public.eduverse_admin_gift_plan(p_email text, p_plan text default 'monthly', p_days integer default 0)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid; v_name text; v_days integer; v_pool integer;
begin
  if not public.eduverse_is_admin() then raise exception 'Owner only'; end if;
  if not public.eduverse_admin_code_ok() then raise exception 'Owner code required'; end if;
  if p_plan not in ('monthly','season','annual') then raise exception 'Choose monthly, season or annual'; end if;
  select u.id, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'),''), 'Student'),40)
    into v_uid, v_name from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_uid is null then raise exception 'No EduVerse account uses that email yet. Ask them to create a free account first.'; end if;
  v_days := case when coalesce(p_days,0) > 0 then p_days when p_plan = 'season' then 120 when p_plan = 'annual' then 365 else 30 end;
  v_pool := case when p_plan = 'season' then 5000 else 1500 end;
  insert into public.user_limits (user_id, plan, pro_until, plan_type, pool_size, pool_credits_left, pool_resets_at)
  values (v_uid, 'pro', now() + make_interval(days => v_days), p_plan, v_pool, v_pool,
          case when p_plan = 'season' then null else now() + interval '1 month' end)
  on conflict (user_id) do update set plan = 'pro', pro_until = excluded.pro_until, plan_type = excluded.plan_type,
    pool_size = excluded.pool_size, pool_credits_left = excluded.pool_credits_left, pool_resets_at = excluded.pool_resets_at;
  return v_name;
end;
$$;

/* The existing "Gift Pro" button keeps working: it now gives the monthly allowance.
   p_days = 0 still means "until I remove it". */
create or replace function public.eduverse_admin_gift_pro(p_email text, p_days integer default 0)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  v_name := public.eduverse_admin_gift_plan(p_email, 'monthly', case when coalesce(p_days,0) > 0 then p_days else 30 end);
  if coalesce(p_days,0) <= 0 then
    update public.user_limits l set pro_until = null
      from auth.users u where u.id = l.user_id and lower(u.email) = lower(btrim(p_email));
  end if;
  return v_name;
end;
$$;

/* 300 top-up credits, valid 12 months. Top-ups add up; the 12 months restart with each new pack. */
create or replace function public.eduverse_admin_gift_topup(p_email text, p_credits integer default 300)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid; v_left integer;
begin
  if not public.eduverse_is_admin() then raise exception 'Owner only'; end if;
  if not public.eduverse_admin_code_ok() then raise exception 'Owner code required'; end if;
  if coalesce(p_credits,0) < 1 or p_credits > 5000 then raise exception 'Choose between 1 and 5000 credits'; end if;
  select u.id into v_uid from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_uid is null then raise exception 'No EduVerse account uses that email yet. Ask them to create a free account first.'; end if;
  insert into public.user_limits (user_id, topup_credits_left, topup_expires_at)
  values (v_uid, p_credits, now() + interval '12 months')
  on conflict (user_id) do update set
    topup_credits_left = case when public.user_limits.topup_expires_at is not null and public.user_limits.topup_expires_at <= now()
                              then 0 else public.user_limits.topup_credits_left end + p_credits,
    topup_expires_at = now() + interval '12 months'
  returning topup_credits_left into v_left;
  return v_left;
end;
$$;

/* Taking a plan away also clears its credit pool (top-up credits stay: they were given separately). */
create or replace function public.eduverse_admin_remove_pro(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.eduverse_is_admin() then raise exception 'Owner only'; end if;
  if not public.eduverse_admin_code_ok() then raise exception 'Owner code required'; end if;
  update public.user_limits set plan = 'free', pro_until = null, plan_type = 'free',
    pool_size = 0, pool_credits_left = 0, pool_resets_at = null where user_id = p_user_id;
  return found;
end;
$$;

/* A plan whose time is up goes back to free the next time that student opens EduVerse. */
create or replace function public.eduverse_my_plan()
returns table (my_plan text, my_pro_until timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.user_limits set plan = 'free', pro_until = null, plan_type = 'free',
    pool_size = 0, pool_credits_left = 0, pool_resets_at = null
    where user_id = auth.uid() and plan = 'pro' and pro_until is not null and pro_until < now();
  return query select coalesce((select l.plan from public.user_limits l where l.user_id = auth.uid()),'free'),
                      (select l.pro_until from public.user_limits l where l.user_id = auth.uid());
end;
$$;

revoke execute on function public.eduverse_admin_gift_plan(text,text,integer) from public, anon;
revoke execute on function public.eduverse_admin_gift_topup(text,integer) from public, anon;
grant execute on function public.eduverse_admin_gift_plan(text,text,integer) to authenticated;
grant execute on function public.eduverse_admin_gift_topup(text,integer) to authenticated;
grant execute on function public.eduverse_admin_gift_pro(text,integer) to authenticated;
grant execute on function public.eduverse_admin_remove_pro(uuid) to authenticated;
grant execute on function public.eduverse_my_plan() to authenticated;

/* ---------- 4. Cost log ---------- */
create table if not exists public.knovo_usage_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  mode text not null default 'chat',
  model text not null default '',
  provider text not null default 'cloudflare' check (provider in ('gemini','grok','cloudflare')),
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  thinking_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists knovo_usage_log_time_idx on public.knovo_usage_log (created_at);
alter table public.knovo_usage_log enable row level security;
revoke all on public.knovo_usage_log from anon, authenticated;

/* Prices in US dollars per 1,000,000 tokens. Thinking tokens are charged as output.
   '*' is the price used for any model that has no row of its own.
   EDIT THESE to the real prices of the models you use (see the note in knovo-credits.md). */
create table if not exists public.knovo_model_prices (
  model text primary key,
  input_per_million numeric not null,
  output_per_million numeric not null
);
alter table public.knovo_model_prices enable row level security;
revoke all on public.knovo_model_prices from anon, authenticated;
insert into public.knovo_model_prices (model, input_per_million, output_per_million) values
  ('*', 0.30, 2.50),                                          -- any model without its own row
  ('@cf/google/gemma-4-26b-a4b-it', 0.10, 0.30),
  ('@cf/meta/llama-4-scout-17b-16e-instruct', 0.27, 0.85)
on conflict (model) do nothing;

/* Average cost per action, last 7 days. Run it in the SQL editor whenever you want to look. */
create or replace view public.knovo_cost_last_7_days as
select l.mode, l.model, count(*) as requests,
       round(avg(l.input_tokens)) as avg_input_tokens,
       round(avg(l.output_tokens + l.thinking_tokens)) as avg_output_tokens,
       round(avg((l.input_tokens * p.input_per_million + (l.output_tokens + l.thinking_tokens) * p.output_per_million) / 1000000.0)::numeric, 6) as avg_cost_usd,
       round(sum((l.input_tokens * p.input_per_million + (l.output_tokens + l.thinking_tokens) * p.output_per_million) / 1000000.0)::numeric, 4) as total_cost_usd
from public.knovo_usage_log l
join public.knovo_model_prices p on p.model = coalesce((select m.model from public.knovo_model_prices m where m.model = l.model), '*')
where l.created_at >= now() - interval '7 days'
group by l.mode, l.model
order by l.mode, requests desc;
revoke all on public.knovo_cost_last_7_days from anon, authenticated;
```

### See what Knovo costs you

Run this in the SQL editor any time:

```sql
select * from public.knovo_cost_last_7_days;
```

It lists each action (chat, lesson_qa, whiteboard, image) and model with the number of requests, the average
tokens and the average cost in US dollars.

**About the prices.** These are Cloudflare's published prices as read in December 2026
([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)). On the free plan **you pay none of
it**: the view shows what the same use would cost if you ever moved to the paid plan. A model without a row of its
own is counted at the `*` price. To add or change one:

```sql
insert into public.knovo_model_prices (model, input_per_million, output_per_million)
values ('@cf/google/gemma-4-26b-a4b-it', 0.10, 0.30)
on conflict (model) do update set input_per_million = excluded.input_per_million,
                                  output_per_million = excluded.output_per_million;
```

### How far the free allowance goes

Cloudflare gives the whole site **10,000 neurons a day** at no cost; they start again at midnight UTC. These are
estimates worked out from the list prices, not measured:

| One | About | So a day holds about |
|---|---|---|
| Chat message, safety check included | 50 neurons | 200 |
| Live Lesson | 200 neurons | 50 |
| 5 minutes of a recording | 350 neurons | 28 |
| Image | 100 neurons | 100 |

It is one pool for everyone, so a day of busy use of one kind leaves less for the others. When it is used up,
students are told when Knovo is back and nothing is taken from their credits. The paid plan ($5 a month, then
$0.011 per 1,000 neurons above the free 10,000) removes the ceiling.

---

## Step 2. Knovo edge function

Open https://supabase.com/dashboard/project/yazzyldmohngmotiozlj/functions → **Knovo** → **Code**. Select all
the old code, paste the whole of `server-changes/Knovo-index.ts` over it and press **Deploy updates**.

It needs the secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (Edge Functions → Secrets; the token
comes from Cloudflare's **Workers AI → Use REST API** page). The models: `@cf/google/gemma-4-26b-a4b-it`, then
`@cf/meta/llama-4-scout-17b-16e-instruct`. Recordings are first turned into text by
`@cf/openai/whisper-large-v3-turbo`. The secret `KNOVO_MODELS` changes the models without editing the code.

**Optional backup (Groq).** When Cloudflare cannot answer a typed chat message, Groq can. It is off until the
secret `GROQ_API_KEY` exists (from https://console.groq.com/keys; the account holder must be 18 or older). Turn on
**Zero Data Retention** in Groq's Data Controls first. Pictures, recordings, Live Lessons and voice never go to
Groq. `GROQ_MODELS` changes its models. In the cost log these answers start with `groq/`; the dollar figure shown
for them uses the `*` price and is not a real charge on Groq's free plan. To turn the backup off, delete the secret.

### What the function sends back to the website

Every successful reply carries:

```ts
usage: {
  plan: "free" | "pro" | "owner",
  remaining,              // plan or free credits left + top-up credits, or "unlimited" for the owner
  credits: {
    plan,                 // "free" | "monthly" | "season" | "annual"
    left,                 // free credits left, or pool credits left (paid)
    daily,                // 20
    cost,                 // what this request cost
    resetMs,              // milliseconds until the free refill, the monthly refill, or the pass ending
    poolLeft, poolSize,   // paid plans only (null for free)
    poolResetsAt,         // next monthly refill, or the end date of a Season Pass
    topupLeft
  },
  model
}
```

When there are not enough credits it answers with HTTP 429:

```ts
{ error: "LIMIT_REACHED", mode, msLeft, credits: { plan, left, need, daily, topupLeft, poolSize, poolResetsAt } }
```

Here `left` is everything the student could still spend (own credits plus top-up). When the balance is being
changed by many requests at once it may answer 503 `TEMPORARILY_UNAVAILABLE`; nothing is taken.

---

## Step 3. Check it

1. Sign in on the website with a normal student account (not the owner account).
2. Open Knovo. Above the message box it should say **20 credits per 5 hours**.
3. Send one message. It should change to **19 / 20 credits**.
4. In the private owner site, give that account a Monthly plan. After the next message it should show
   **1,499 / 1,500 credits this month, refills on …**.
5. Give it a top-up. The line should end with **+ 300 top-up credits**.

## Not done

- **Payments.** Nothing can be bought. A plan or a top-up reaches a student only when the owner gives it.
- **Automatic renewal.** Monthly and Annual plans end on `pro_until`; nothing charges or extends them.
