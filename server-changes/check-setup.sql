-- EduVerse: which SQL files are already in your database, and which still need running.
-- Paste into the Supabase SQL editor and press Run. It only LOOKS: it changes nothing.
-- Run the files marked "RUN THIS", from the top of the list downwards, then run this again.

with f as (
  select p.proname::text as name, p.prosrc as src
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
), list(step, file, done) as (values
  ( 1, 'squads.sql + squads-public.sql',  exists (select 1 from f where name = 'eduverse_squad_report' and src like '%kind = ''report'' and at <%')),
  ( 2, 'squad-challenges.sql',            exists (select 1 from f where name = 'eduverse_challenge_submit')),
  ( 3, 'user-tests.sql',                  exists (select 1 from f where name = 'eduverse_test_save')),
  ( 4, 'classes.sql + class-owners.sql',  exists (select 1 from f where name = 'eduverse_class_is_teacher' and src like '%eduverse_is_admin%')),
  ( 5, 'duels.sql',                       to_regclass('public.duel_players') is not null),
  ( 6, 'duels-ranked.sql',                exists (select 1 from f where name = 'eduverse_ranked__cfg' and src like '%online_secs%')),
  ( 7, 'class-messages.sql',              exists (select 1 from f where name = 'eduverse_class_board')),
  ( 8, 'arena.sql',                       exists (select 1 from f where name = 'eduverse_arena__cfg' and src like '%UTC%')),
  ( 9, 'hall.sql',                        exists (select 1 from f where name = 'eduverse_hall__cfg' and src like '%UTC%')),
  (10, 'boss.sql',                        exists (select 1 from f where name = 'eduverse_boss__cfg' and src like '%squad_needed%')),
  (11, 'owner-console.sql',               exists (select 1 from f where name = 'eduverse_console_ok')),
  (12, 'awards.sql',                      exists (select 1 from f where name = 'eduverse_award__levels')),
  (13, 'invites.sql',                     exists (select 1 from f where name = 'eduverse_invite_claim')),
  (14, 'labs.sql',                        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'lab_passes' and column_name = 'subject')
                                          and exists (select 1 from f where name = 'eduverse_lab_can_make' and src like '%coalesce(v_status%')),
  (15, 'profile.sql',                     exists (select 1 from f where name = 'eduverse_picture_set')),
  (16, 'squad-chat.sql',                  to_regclass('public.squad_msg_reactions') is not null),
  (17, 'arena-limits.sql',                exists (select 1 from f where name = 'eduverse_arena_rest')
                                          and exists (select 1 from f where name = 'eduverse_arena__board' and src like '%quit_under%')),
  (18, 'friend-chat.sql',                 exists (select 1 from f where name = 'eduverse_dm_send')),
  (19, 'duel-leave.sql',                  exists (select 1 from f where name = 'eduverse_duel__gone')
                                          and exists (select 1 from f where name = 'eduverse_duel_state' and src like '%eduverse_duel__gone%')),
  (20, 'owner-leaderboards.sql',          exists (select 1 from f where name = 'eduverse_admin__who' and src like '%handle%')),
  (21, 'gifts-and-friends.sql',           exists (select 1 from f where name = 'eduverse_gifts_take')
                                          and exists (select 1 from f where name = 'eduverse_duel__new' and src like '%>= 300%'))
)
select step, file, case when done then '✅ done' else '❌ RUN THIS' end as status from list order by step;
