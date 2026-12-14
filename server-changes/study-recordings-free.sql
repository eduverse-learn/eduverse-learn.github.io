-- Study area: one free hour of "notes from a recording" every day, for every account.
-- The Knovo function counts the free time in these two columns. Until this is run, recordings still work
-- but every 5 minutes costs 3 credits.
-- Paste ALL of this into the SQL Editor and press Run. It is safe to run more than once.

alter table public.user_limits
  add column if not exists audio_count integer not null default 0,
  add column if not exists audio_window_start timestamptz not null default '2000-01-01';
