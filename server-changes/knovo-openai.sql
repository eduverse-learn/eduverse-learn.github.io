-- Knovo now runs on OpenAI. This lets the cost log accept it and adds the model prices.
-- Paste it all into the Supabase SQL editor and press Run. Safe to run more than once. Nothing is deleted:
-- older cost-log rows stay as they are.
alter table public.knovo_usage_log drop constraint if exists knovo_usage_log_provider_check;
alter table public.knovo_usage_log add constraint knovo_usage_log_provider_check
  check (provider in ('openai','gemini','grok','cloudflare'));
alter table public.knovo_usage_log alter column provider set default 'openai';

-- US dollars per 1,000,000 tokens, as read in December 2026. Check them on OpenAI's pricing page.
insert into public.knovo_model_prices (model, input_per_million, output_per_million) values
  ('gpt-6-luna', 0.10, 0.50),
  ('gpt-5.4-nano', 0.20, 1.25),
  ('gpt-5.4-mini', 0.75, 4.50),
  ('gpt-4o-mini-transcribe', 1.25, 5.00)
on conflict (model) do update set input_per_million = excluded.input_per_million,
                                  output_per_million = excluded.output_per_million;

select 'Done. Knovo can log OpenAI costs.' as result;
