# EduVerse: handover guide

This repository is the EduVerse website: **`index.html` is the black 3D design**, connected to the real
backend. The old "classic" site has been removed; its study data and its Live Lesson board were moved into
this design first (`data/site-data.js`, `lesson.js`). The old files are still in the Git history.
Work happens on the branch `claude/new-design`; `main` (the live site) changes only when the owner says so.
EduVerse launches in **January 2027**.

---

## 1. Run it

```bash
cd Edu-Verse            # the repo root
python3 -m http.server 8767
# open http://localhost:8767/index.html
```

On GitHub Pages it works as is (static files, no build step). Double-clicking `index.html` also works, with
the same data; it only shows a flat Earth instead of the 3D one (browsers block 3D textures on `file://`).
All code is local, including Three.js r128 (`vendor/three-r128.min.js`, MIT licence). The only external requests
are Supabase, Google Fonts, the contact-form service (formsubmit.co) and, for photo scans, Tesseract from jsDelivr.

## 2. Files

| File | What it holds |
|---|---|
| `index.html` | The new design: page shell and **all CSS** (design tokens on `:root`), top bar, ☰ drawer, bell, Knovo side sheet, Knovo plans modal |
| `live.js` | **Every real connection** (`window.EVLive`): Supabase sign-in / sign-up / refresh / sign-out, Knovo edge function, XP ledger + leaderboard sync, leaderboard choice, seasons, owner tools, photo text reader, saved progress (`ev_state_v1`) |
| `core.js` | `window.EV`: reads the data files, saved progress, effort-only XP, router + members-only gate, Knovo engine (`EV.knovoAsk`, `EV.kSend`, `EV.kFlash`), Markdown, side sheet |
| `hero.js` | **Home hero**: 4-slide slideshow (`EV.heroHTML`), the real Earth in WebGL, floating formula / equation / quote / fact cards, ticker and stats band. Defines `EV.mountHero` |
| `tex/` | Earth textures used by `hero.js` (see the licence note in section 8) |
| `views.js` | Home (with the Contact section), qualification shelves, level pages, subject hub tabs (PDF library with the Pro lock on topical material), Maths topic engine |
| `views2.js` | Dashboard, technique, mistakes, **mock area (free mock papers)**, **papers (topical, Pro only)**, ranks + seasons, **admin** (rewards, Gift Pro, database setup helper), Knovo workspace, about, sign in / create account, ideas |
| `grade.js` | `EV.judge(said, model)`: a free (no Knovo credits) key-word check of a short answer against a model answer, tolerant of word endings and small speech-recogniser slips. Used by the Talk quiz and Squad challenges |
| `talkquiz.js` | **Talk quiz**: Knovo asks flashcard questions out loud, the student answers by voice (or types), the level goes up after two good answers and down after a miss. Opens with `EV.talkQuiz.open()`, any `[data-talkquiz]` button, or the voice command "quiz me out loud". Uses `EV.voice.capture/release/sayWait` (added to `voice.js`) |
| `coach.js` | **Today's plan** card on the dashboard: about 20 minutes built on the device from open mistakes, the weakest flashcard deck, the weakest subject, a Talk quiz and (exam within 14 days) a timed mock. Ticks itself off. No server, no credits |
| `challenge.js` | **Squad challenges** on the Squads page. Needs `server-changes/squad-challenges.sql` (run `squads.sql` first). A squad picks a subject and 5 to 12 flashcards; every member answers the same questions and sees a leaderboard. Scores are worked out in the browser (a friendly game, never XP) |
| `backnav.js` | One consistent "← Back" at the top of every inner page (goes to the page the student came from, else the logical parent; API `EV.backnav.parent(route, fn)`), and makes the phone Back button close overlays instead of leaving the page |
| `remind.js` | `#remind` (calendar `.ics` export of exam dates and daily study blocks, daily reminders that work while the site is open) and `#week` ("My week" report card for parents: picture, print/PDF, share). Device only, no server |
| `knovo-lang.js`, `markphoto.js` | Knovo answers in English / اردو / Roman Urdu (`EV.ST.klang`, rule added first in Knovo's instructions, RTL drawing) and "Mark my handwriting" from 1 to 3 photos inside the Mark my answer mode. No server change |
| `insights.js` | `#insights`: weak-topic colour map per subject and an EduVerse grade ESTIMATE, plus a dashboard card. Device only |
| `safety.js`, `tests.js`, `tests-make.js`, `tests-play.js` | **My tests & sheets**: students make MCQ, written, flashcard and sheet items, private (secret link) or public (community library `#community`), report button, owner review `#testreview`, "Make it with Knovo". `EV.textOk` is the shared text-safety check; the same rules are in SQL (regenerate with `node server-changes/tools/gen-sql-rules.js`). Needs the SQL below |
| `classes.js` | Teacher classes (`#classes`): verified educators make a class code, assign a test from My tests, see scores and download CSV; students join and do assignments from a dashboard card |
| `server-changes/paste-in-order/1-…sql` to `6-…sql`, `server-changes/ALL-NEW-FEATURES.sql` | **The server setup the owner pastes into Supabase.** The SQL Editor refuses one large file, so the owner pastes the six numbered files in order (each about 1,000 lines or fewer). `ALL-NEW-FEATURES.sql` is the same SQL as one file for psql. Both are BUILT from the single files by `python3 server-changes/tools/make-paste-parts.py`: after changing any single SQL file, run it and send the owner the numbered files that changed. Order: squads + squad challenges, duels, My tests; classes, ranked duels (two halves); public squads, Arena; Study hall, Monthly Boss; class board. Every file is an upgrade that is safe to run again |
| `kitdata.js`, `kithub.js`, `kitmock.js` | **Interactive Exam Kits** for the 40 paid revision books. The kit data (`decoded`, `power`, `recall`, `mock`, `system`, `meta`; same shapes the writer checker validates) is embedded INSIDE each paid PDF as an attachment `eduverse-kit.json` (made by `attach_kit.py` in the kit workspace, not in this repo), so it has exactly the book's permission. `kitdata.js` reads it through `EVLive.paidBlob`; `kithub.js` = `#kit` and `#kit-<key>` (spaced-repetition recall deck, gap-fill, A to Z terms, decoded answers, power pages, plan, dashboard card, Store button); `kitmock.js` = `#kitmock-<key>-<n>` timed mini-mock player with free key-word marking, optional Knovo marking, results and history. Progress is saved on the device in `EV.ST.kit[key]` |
| `data/formulas.js`, `data/formulas-maths.js`, `-science.js`, `-commerce.js`, `-computing.js`, `formulas.js` | **Formula sheets**: `window.EV_FORMULAS[ref]` = groups of [name, formula html] rows, shown on each subject's Notes tab (collapsible, printable). 43 subjects now have one (maths, sciences, geography, psychology, accounting, business, economics, commerce, tourism, computing, ICT/IT, food, D&T and short sheets for sociology and thinking skills). The extra files load after `data/formulas.js` and extend or add sheets, never removing rows. `formulas.js` is the `#formulas` page: every sheet in one place, search across all formulae, print. Written by EduVerse from the EduVerse notes; machine-checked where a formula is checkable |
| `dashlayout.js` | Keeps the dashboard about progress. Loaded after every file that adds to the dashboard; it orders the page (number boxes, Your study progress, Achievements with a short badge row and "See all", Today's plan, one row of shortcuts), hides the squad / class / kits / tests cards (they stay in the page as the data source for the shortcut badges) and moves the wheel to the bottom. The "Founding 100" tile is display only (coming soon): it is not in `EV.badges()`; starting it needs a server check of the first 100 accounts |
| `twins.js` | **Mistake twins** on the Mistakes page: Knovo writes a fresh question like an old mistake (1 credit), free key-word marking with ticks the student can change; a right answer resolves the original (`fixedBy:'twin'`), saved in `EV.ST.twins` |
| Loading order note | `vendor/three-r128.min.js` is fetched only when the home hero is shown (`EV.loadThree` in hero.js) and `data/flashcards.js` loads with `defer` after the first page is drawn, then calls `EV.flashLoaded()` (core.js) which gives every subject its cards and redraws card-dependent pages. Keep both out of the blocking script list |
| `duel.js` | **1v1 quiz duels** (`#duel`, `#duel-<CODE>`): two students race through the same flashcard questions; create, share the link, both press Ready, a server-timed countdown, a live bar (polling `eduverse_duel_state` about every 1.5 s), results and rematch. Needs `server-changes/duels.sql` (also inside `ALL-NEW-FEATURES.sql`). Scores are worked out in the browser, so it never gives XP; typed answers never leave the device |
| `invite.js` | **Invite a friend** (`#invite`, `#join-<CODE>`): a personal link; a NEW account (14 days) claims one friend's code once; when the server's XP ledger shows the friend earned 45 XP in one day after joining, both get bonus Knovo credits once (added to `user_limits.topup_credits_left`, one month, like wheel prizes). Needs `server-changes/invites.sql` (numbers in `eduverse_invite__cfg()`: reward 20, cap 20 friends). Students with the leaderboard switched off do not send XP, so they never count as having studied |
| `tour.js` | **First-time tour**. Starts by itself ONLY for a newly created account (device mark `localStorage.ev_tour_new` = the account email, set when Create account succeeds or a confirm-email link is adopted; never for a recovery link or an old account). A big welcome screen first, then 6 steps (level, subjects -> `ST.favs`/`ST.recent`, exam date through `EV.planSetExam` in boost.js, meet Knovo, one real flashcard, done) and a spotlight walk on the dashboard. State in `EV.ST.tour`; `EV.tour.start(true)` or the menu link `#tour` replays it; `EV.tour.reset()` lets the owner preview the welcome screen |
| `duel.js` (ranked part), `server-changes/duels-ranked.sql` | **Random-opponent duels**: by subject or general (1 to 8 subjects, questions only from the subjects both players share), each **Ranked** (Elo rating: start 1000, K 32 then 24; a subject duel moves that subject's rating and the general one) or **Not ranked**. The server picks the questions (tiers 1 to 3, no repeats per account), a tie adds a sudden-death question (max 3), leaving a ranked duel is a loss. Friend duels by link are never rated. `duels-ranked.sql` must run AFTER `duels.sql` and again whenever `duels.sql` is re-run (it replaces five of its functions); numbers in `eduverse_ranked__cfg()`. Marks are still worked out in the browser: see the comment block at the top of the SQL for the limits on cheating |
| `friends.js`, `duelranks.js`, `fresh.js` | **Friends** (`#friends`, `#friend-<HANDLE>`; max 10; requests, challenge inbox polled about once a minute), **profile window** (`EV.profile.open(handle)`: first name, level, rating, position, results), the **Ranks page** with position cards and Duels / XP / Squads tabs (the duel leaderboard shows the top 100 plus the student's own row; the old Ranks content sits in the XP tab), and **`EV.fresh.pick`**: flashcards that do not repeat until every card of the wanted levels has been used (Talk quiz, squad challenges, friend duels) |
| `duel.js` + `friends.js` (match extras) | **Add friend inside a match** (one tap beside the live bar; the opponent's control turns into Accept; `them.friend`, `can_add`, `add_cap` in the duel state), **match review** (`#duel-review-<CODE>`, the last 20 matches in `EV.ST.duelLog`; own typed answers only, the opponent's marks and times from `q_ms`, never their text), and **online status** (In a duel / Online / Away / Offline from `duel_accounts.last_seen`; friends also get `last_seen_min`; `eduverse_presence_set(p_show)` hides it; thresholds in `eduverse_ranked__cfg()`: online 130 s, away 900 s) |
| `print/eduverse-flyer.pdf`, `print/eduverse-flyer-ink-saver.pdf` (and their `.html` sources) | A printable hand-out in black ink only, in a bold version and an ink-saving line version (page 1: A4 poster with the QR code for the site; page 2: four cards to cut out). Not linked from the site and not loaded by it |
| `navfit.js` | The top row of links always fits or scrolls: it tightens in two steps only when needed (`nvT1`, `nvT2` on `.topbar .in`), then shows ‹ › buttons with faded edges; the mouse wheel and a mouse drag move the row; the open page's link is kept in view. Before this the last links (Store, Ranks) were cut off on 1024 to 1366 px screens and a mouse could not reach them |
| `navmenu.js` (loaded last), `menu.js`, `dashlayout.js` | **The site layout: eight categories.** `EV.nav.MAP` in `navmenu.js` is the one site map: Dashboard (Overview, Plan, Mistakes, Technique, You are the examiner, Mocks, Weak topics, My week) · Study (Study area, Formula sheets, Revision kits, Tests & sheets, Labs) · Knovo · Universe · Arena (Arena, 1v1 duels, Monthly boss) · Squads (My squad, Study hall, Friends, My class, Invite friends) · Ranks · Store (always last). A page is listed only while `EV.views[route]` exists. The top row shows the categories with numbered drop-downs (hover or click; a second click opens the first page); under 821 px there is a seven-tab bar (Dashboard · Study · Knovo · Universe · Arena · Squads · More). The ☰ menu (`menu.js`) is drawn from the same map: one wide NAVIGATION panel with numbered columns on 821 px and up, a drawer with groups that open and close on phones. **`EV.subnav`**: the row of numbered sub-pages between the top bar and `#view` on every page of a category with more than one page (`EV.subnav.refresh()`, `.state()`); it hides in full-screen modes (mock running, `#duRoot`, `#bsRoot`, `#chRoot`, talk quiz, tour, Live Lesson). `EV.nav.cats()`, `.where(route)`, `.refresh()`, `.badge(route, fn)`. To add a page: add it to `EV.nav.MAP`. **Dashboard Overview** (`dashlayout.js`): progress, one **Plan** card, achievements, Continue shortcuts; `#plan` shows 01 Today then 02 Exam countdown plan. Everything removed from the Overview is in a menu |
| `duelranks.js` (Ranks) | **Ranks is leaderboards only**: Duels · XP · Squads tabs plus every entry of **`EV.ranksExtra`** (`{id, label, order, html(), load(), onShow(el)}`), redrawn on the `ev-ranks` event (coalesced, safe to fire from `onShow`). `EV.duelRanks.tab(id)` opens a tab; `EV.ranksWant = id` opens it once on the next draw. Extra tabs today: `week` (Arena), `focus` (Study hall), `boss-players`, `boss-squads` |
| `arena.js`, `server-changes/arena.sql` | **Arena** (`#arena`): the home of every fight. Play now (Ranked / Not ranked / Challenge a friend through `EV.duel.ranked`), the Monthly Boss card (`EV.boss.cardHTML()`, redrawn on `ev-boss`), the **weekly tournament** (Monday 00:00 to Monday 00:00 UTC, shown as a countdown and in the student's own time; win 3, draw 1; worked out from the ranked random duels in `duel_matches`, nothing new is written during a duel; last week's winners keep a title), recent matches. `EV.arena.place()`, event `ev-arena`. Server: `eduverse_arena_week(p_limit)`, `eduverse_arena_titles(p_handle)`; run after `duels-ranked.sql`. No XP or credits |
| `knovo-lang.js`, `voice.js`, `views2.js` (`V.knovo`) | **The Knovo page and Knovo's languages.** The page is one screen tall: the conversation in the middle, one collapsible side column (chats, subject, plan and credits, flashcards, help; a slide-over under 1100 px), a "Talk to Knovo" button and a mic beside Send. **English by default; no Urdu is shown unless chosen**: the Language button (page, side sheet, ☰ settings) takes a country, then offers that country's languages (Pakistan: Urdu, Roman Urdu, Punjabi, Pashto, Sindhi). "Speak in Spanish / reply in French…" by voice or typing switches Knovo until "speak English" (chip on screen); without a device voice it says so and shows text. **"Hey Knovo"** answers "Yes, I'm listening" and stays in conversation until stop / goodbye / two quiet minutes. The typist, Talk quiz and Live Lesson stay English. Known: the server's voice rule in `server-changes/Knovo-index.ts` says "plain spoken English" and may need ", unless the student asks for another language" if spoken answers ignore the choice |
| `boss.js`, `boss-art.js`, `boss-3d.js` (both fetched on demand), `server-changes/boss.sql` | **Monthly Boss** (`#boss`): one boss a calendar month (UTC) for the whole site, twelve in a yearly cycle, each drawn in its own moving scene (`boss-art.js`). **Only a student in a squad can do damage** (`squad_needed` in `eduverse_boss__cfg()`; the practice run needs no squad). An attack is 8 **general** questions (a mix from the student's own subjects, no chooser; `p_ref` is the word `general`) × 25 s, at most 3 a day; the SERVER works out the damage (`eduverse_boss_hit`). Leaving (button, Escape, Back) opens a confirm inside the fight; the clock keeps running; once question 1 has appeared, leaving ends the attack and uses it. Only questions that appeared on screen are ever shown or saved. Health grows with the number of players (`hp_player` is the tuning number); a pace limit stops the boss falling before about day 15. Badges (group 2): Boss Slayer, Raid Hero, Squad of the Month, Final Blow. `EV.boss = {open, cardHTML, state, refresh, ...}`, event `ev-boss`. No XP or credits. Never names a place: countdowns and the student's own clock. **The twelve are original creatures made from study things** (never planets), each a real study problem with one tip and a link. `boss-3d.js` draws them in 3D in a Web Worker on an OffscreenCanvas (no main-thread 3D: without it, or with reduced motion, the 2D art of `boss-art.js`): an arrival cutscene before each attack (the question clock starts after it or Skip), a short finisher after each attack, a big one when the boss is beaten (shown once per device, then the squad victory screen; "Watch again") and a practice finisher. Known: opening the page and cutscene starts can take 60 to 230 ms tasks at 4x CPU slowdown; a victory first seen after the month ended has no squad list or date (the server does not send them) |
| `squads.js`, `hall.js`, `challenge.js`, `server-changes/squads-public.sql`, `server-changes/hall.sql` | **Squads hub** (`#squad`). No squad: Find a public squad (search, paging, one-tap Join, Report), Join with a code, Create a squad (emblem from 16, colour from 6, optional motto, then public or invite only). In a squad: crest, motto, members, squad challenges, Study hall, Top squads; the owner can switch public / invite only, edit emblem and motto, make a new invite code, remove a member, pass the squad on. **Up to 15 members** (`members_max` in `eduverse_squad__cfg()`, with every other limit: 3 joins or creates in 24 hours, 7 days before a removed member may rejoin, 3 different reports put a squad on invite only for 7 days). `squads-public.sql` replaces the old `squads-10.sql` and the join / create / leave / my-squad functions of `squads.sql` (same inputs and answers); run it again after any re-run of `squads.sql`. No chat anywhere. **Study hall** (`#hall`): a silent room with a focus timer (25 / 50 / custom 10 to 120 minutes, break); the server counts focus time from its own clock between beats (`eduverse_hall_enter / beat / leave / state / top`); friends and squad mates who allow it are listed; site-wide "Focus mm:ss" link; badge Hall Regular; Ranks tab `focus`. **General time**: days and weeks turn at 00:00 UTC; pages show countdowns and the student's own clock and never name a place. No XP |
| `classes.js`, `classboard.js`, `server-changes/class-messages.sql` | **Classes of any size and the class board.** **Who may make and run a class**: a verified educator, or the owner / co-owner (`eduverse_class_is_teacher()` in `classes.sql`; `class-owners.sql` is that one function, for pasting on its own). The class page `#classes-<id>` has tabs (teacher: Board · Class work · Results · Students; student: Board · Class work); roster and results are paged from the server (`eduverse_class_overview`, `eduverse_class_students`), the size limit is the safety number in `eduverse_class_members_max()` (5,000). **Board**: only the class's teacher writes (up to 1,000 characters, server word check + `EV.textOk`, never turned into links); send carries a key so a repeat makes no second message; edit, delete for everyone, pin (3), private star and hide, anonymous polls (2 to 6 choices, one or several, optional closing time), "Got it", seen counts, unread numbers on the class card and the menu (`EV.nav.badge("classes")`). Polling every 45 s while the board is on screen. All limits in `eduverse_class_board__cfg()`. `EV.classBoard`, event `ev-classboard`. Server: `eduverse_class_board`, `_check`, `_read`, `_send`, `_edit`, `_delete`, `_pin`, `_mark`, `eduverse_class_unread`, `eduverse_class_poll_vote`, `eduverse_class_poll_close` |
| `examiner.js`, `data/examiner-<pack>.js` (12 packs, fetched on demand), `tools/examiner-check.js`, `tools/examiner-numbers.js` | **You are the examiner** (`#examiner`, `#examiner-<pack>`): the student marks EduVerse-written sample answers against a mark scheme (tick the points, give a total), then sees the examiner's mark with a reason for every point and a calibration score; "Mark my own answer" uses Knovo (1 credit). 12 subjects × 12 questions × 3 sample answers. State in `EV.ST.examiner`; badge Chief Examiner; no XP, no SQL. After editing a pack run `node tools/examiner-check.js` and `node tools/examiner-numbers.js` |
| `universe.js`, `universe-3d.js` (fetched on demand with three.js) | **Your Universe** (`#universe`): a 3D star system with one procedural planet for each subject the student chooses (1 to 10, `EV.ST.universe`); the surface shows topic mastery from `EV.insights.topics(ref)` (not started = the planet's own colours, quieter and without lights; strong = bright with city lights; red glow = weak. Each popular subject has its own family in `RULES`). **Built to stay light**: planet surfaces, the sky and region maps are made as plain arrays in a Web Worker (the "forge") and kept in IndexedDB `eduverse-universe` (up to 14 surfaces, about 20 MB, nothing personal); the whole 3D scene runs in its own worker on an OffscreenCanvas (falls back to the page, then to the flat 2D map); leaving the page PAUSES the engine and keeps everything (let go after 10 minutes away), so coming back never rebuilds; quality starts Low and steps up only after measured smooth frames; 15 to 20 pictures a second at rest, none when hidden. Budget to keep: no page task over 50 ms at 4x CPU slowdown (`t_perf` in the builder's tests). Actions: drag to spin a planet, region tips, Launch a probe (3 cards on the weakest region), Take a tour, Name it (`EV.textOk`), Save a picture, Catch the comet (due flashcards), keyboard keys; moons for strong topics, rings that fill, aurora on a streak. An old `universe.js` with a new `universe-3d.js` (or the reverse) falls back to 2D without an error. Badge World builder; no XP; no SQL. `EV.universe` |
| `menu.js` | ☰ menu drawn from `EV.nav.MAP` (see the `navmenu.js` row): pages, profile and log out, liked and recent subjects, settings (leaderboard switch, text size, voice), Start a Live Lesson, notifications bell, owner admin link |
| `lesson.js`, `lesson.css` | **Live Lesson board**: Knovo teaches a topic on a board with voice (`window.knovoLiveLesson(topic)`). Opened from Knovo's "Live lesson" mode, the ☰ menu, and the "✨ Live Lesson" button under any Knovo answer. Start screen (a lesson only starts after the student types a topic and presses Start), sentence-by-sentence voice engine, neat boards (tables and statements, working, graphs, flows, timelines, code, points), raise-hand questions with lesson memory |
| `data/site-data.js` | **All study content, the single source of truth**: `EV_DB` (Maths topic engine), `EV_HUB` (every subject: papers, notes, flashcards, questions), `EV_HUB_DEEP` (longer notes), `EV_RESOURCES` (PDF lists). Edit content here |
| `data/pastpapers.js` | `EV_PASTPAPERS`: past-paper question bank (still empty; the schema is in the file) |
| `data/extra.js` | `EV_EXTRA`: exam command words and the home-page FAQ |
| `sw.js`, `manifest.webmanifest` | Offline support and "install app". The worker is **network-first**, so updates always show at once; bump `CACHE` in `sw.js` only if you change how it works |
| `signin.html` | A small forwarder: old links land on the sign-in page inside `index.html` |
| `vendor/` | Three.js r128 and its licence |
| `assets/` | `eduverse-logo.png`, `knovo-logo-sm.png`, and `eduverse-social.png` (the picture shown when the site link is shared) |
| `server-changes/knovo-credits.md` | The by-hand Supabase steps for Knovo plans and credits: the SQL, the edge-function logic and the cost log |
| `resources/`, `notes/` | The PDFs listed in `EV_RESOURCES` |

## 3. How it works

- **Data:** `index.html` loads `data/site-data.js`, `data/pastpapers.js` and `data/extra.js` with plain
  script tags before the app scripts, so `EV.load()` just reads `window.EV_HUB`, `EV_DB`, `EV_HUB_DEEP`,
  `EV_RESOURCES`, `EV_PASTPAPERS` and `EV_EXTRA`. `site-data.js` keeps the original readable source (including
  the step that merges each O Level subject with its IGCSE twin into one shared folder). PDFs open with relative
  paths through `EV.pdfView`. `EV.boot()` is called at the bottom of `index.html`, after every script has loaded.
- **Members only:** `EV.render` shows the sign-in page for every route until a student is signed in, then
  returns them to the page they asked for. Top-bar navigation, Knovo and the menu are hidden while signed out.
- **Signed-out page:** besides the forms it shows a static "Take a look inside" preview (`peekHTML` in
  `views2.js`): one real Physics note and flashcard read from `data/site-data.js`, and a fixed sample Knovo
  exchange. It makes no network request and does not open the members-only gate. The header Sign in button is
  hidden there (`body.onSignin`, set in `EV.render`).
- **Educators:** in Create account the role list is "a Student" / "an Educator (teacher)". Choosing Educator
  shows extra fields (school, city, subjects, school email, a school contact) which travel in the sign-up
  metadata. It grants nothing by itself. `#educator` (`V.educator` in `views2.js`) shows the request: a personal
  request sent to the owner (who is also emailed through formsubmit.co), a "we check in about 24 hours"
  message, and, as an optional faster route, a personal code such as `EV-7K2Q9M` with three ways to prove it by email (an email from the school address, a photo of a
  staff card with the handwritten code, or a photo of a Cambridge / Pearson teacher account with the code).
  The owner approves or rejects in the private owner site; approval lasts 12 months and shows a "Verified
  Educator" badge in the menu (`EVLive.isEducator`, cached in `ev_educator`). Server functions:
  `eduverse_teacher_status`, `eduverse_teacher_apply`, and for the owner `eduverse_admin_teacher_requests`,
  `eduverse_admin_teacher_decide`.
- **Banned accounts:** the owner site can ban an account. When the site opens it calls
  `eduverse_account_state` (`EVLive.accountState`); a banned account is signed out and the sign-in page shows
  the reason and the support email. Sign-in is refused the same way, and Knovo answers `ACCOUNT_SUSPENDED`.
- **Email links:** `EVLive.adoptLink()` runs before the page is built (bottom of `index.html`). A link from a
  Supabase email (confirm email, reset password) carries the session in the address, as `#access_token=…` or
  `?token_hash=…&type=…`. It signs the visitor in, cleans the address, and for a reset opens `#newpassword`
  (`V.newpassword`, `EVLive.updatePassword`). Expired links show a message on the sign-in page. Sign-up and
  "Forgot your password?" ask Supabase to send people back to `EVLive.siteUrl()`; that address must be in
  Supabase → Authentication → URL Configuration.
- **Paid papers are private:** every paid PDF (topical banks, topical past papers, topic tests) has a path that
  starts with `paid/` in `data/site-data.js`. `EV.pdfRow` draws buttons for them and `EV.openPaid` fetches the
  file with the student's session (`EVLive.paidBlob`). The file comes from the **Papers** Supabase edge function
  (shown as "Paper" in Supabase; its address is `/functions/v1/smooth-processor?path=…`, set in `EVLive.PAPERS_FN`), which checks the account (owner, developer or an active plan, and not banned)
  and then reads the PDF from a **private GitHub repository** named in its secrets (`PAPERS_REPO`,
  `PAPERS_TOKEN`). If that function is not connected, the private Supabase Storage bucket `paid-papers` is tried
  (read rule: `eduverse_can_read_paid`). **No paid PDF is in this public repository**: the private repository
  is `eduverse-learn/eduverse-papers`, with the same folder and file names as the `paid/…` paths. To add
  a paid paper, upload it there and add its entry to `site-data.js`; never add it to this repository.
- **Sign-in:** Supabase email + password through `live.js`, stored under `ev_auth_token`, `ev_auth_refresh`,
  `ev_auth_expires` and `ev_auth_user`. Sign-up keeps the classic
  site's fields and username rules. Tokens renew silently.
- **Saved progress:** design settings are in `localStorage["ev_design_v1"]`. Study progress is also kept in
  `ev_state_v1`, the key the classic site used, so students who studied on the old site keep everything
  (`EV.syncFromLive` / `EV.syncToLive`): streak, daily
  goal, topics, cards, attempts, mistakes, mocks, liked subjects, display name. Maths topic-engine ids are
  mapped to the classic ids (`chapter/topic[/n]`). Changes made in another tab are picked up.
- **XP (effort only):** XP is one ledger (`ev_state_v1.xpLedger`), synced with `eduverse_sync_xp`,
  `eduverse_leaderboard` and `eduverse_my_xp`. The design only creates these events:
  `q:<id>` +15 for a correct answer (once per question, not faster than one per 15 s),
  `mastery:<topic>` +50 when every question in a Maths topic is right, and
  `exam:<subject>:<paper>:w<week>` +100 for a timed mock with half the time used and 40%+ scored.
  Ticking chapters, flashcards, daily visits and wrong answers earn nothing. `database-update.sql` makes the
  **server** enforce the same rules with daily caps (40 answers, 5 masteries, 3 mocks), so XP cannot be farmed
  by editing the page or calling the server directly. XP students earned before stays earned.
- **Leaderboard choice:** asked at sign-in and sign-up, changeable in the ☰ menu (`ev_lb_optin`). "Off" stops
  XP syncing and, after the database update, hides the student on the server too.
- **Seasons:** January–June and July–December (UTC), starting January 2027. Ranks shows a countdown and the
  season standings. After a season ends, the top 3 by season XP each pick one of three mystery rewards that the
  owner sets in Admin. Server functions: `eduverse_season_board`, `eduverse_my_season_reward`,
  `eduverse_claim_season_reward`.
- **Knovo credits:** 1 credit = 1 normal message. Costs: message 1 (+1 if very long), Live Lesson question 1,
  Live Lesson 10, image 3 (`EVLive.CREDIT_COSTS`). **Free** accounts get 20 credits a day
  (`EVLive.DAILY_CREDITS`), refilled 24 hours after the first use. **Paid plans** have a pool with no daily
  limit: Knovo Plus Monthly and Annual 1,500 a month, Exam Season Pass 5,000 for 120 days
  (`EVLive.PLAN_POOL`). **Top-up** credits (300 per pack, valid 12 months) are spent after the daily or plan
  credits. Only the owner is unlimited. The Knovo server does the counting and returns
  `usage.credits = {plan, left, daily, cost, resetMs, poolLeft, poolSize, poolResetsAt, topupLeft}`, kept in
  `EVLive.lastUsage`; `EVLive.loadCredits()` reads the same balance from `eduverse_my_credits` before the
  first message. `EV.allowance()` and `EV.creditLine()` in `core.js` turn it into the text students see.
  The server steps (SQL and edge function) are in `server-changes/knovo-credits.md`.
- **Knovo plans window** (`#plans` in `index.html`): Free, Knovo Plus Monthly, Exam Season Pass ("Best for
  exams"), Knovo Plus Annual and the Top-up pack. Each price is written twice on the element
  (`data-pkr`, `data-usd`); `EV.paintPrices` shows rupees when the browser's time zone is Asia/Karachi or
  its language is Urdu, dollars otherwise, and the two buttons at the top switch by hand. Every paid button
  is disabled and says "Not on sale yet".
- **Knovo attachments:** up to 5 photos, text files, or one zip, 10 MB at most (`EV.readAttachments` in
  `core.js`). Photos are read with the in-browser scanner; a zip is opened in the browser and only its photos
  and text files are used.
- **Phone layout:** at 720 px and below the top menu row is replaced by a bottom tab bar (`#tabbar`), and the
  floating Ask Knovo button is hidden because Knovo has its own tab.
- **Knovo:** `EV.knovoAsk` calls the Supabase `Knovo` edge function with the student's Bearer token. The rules
  from `EV.knovoRules` go in `systemInstruction` (the server adds its own rules first and keeps up to 3,000
  characters of ours); the subject's EduVerse notes go in the first student message. 429 `LIMIT_REACHED` with
  `msLeft` shows the real wait and sets `knovo_chat_blocked_until`. Photo scans read the text in the browser
  with Tesseract, then ask Knovo. Flashcards from an answer also go through the edge function. Modes: chat,
  mark my answer, scan a question, and live lesson, which opens the Live Lesson board.
- **Live Lesson board (`lesson.js`):** `mode:"whiteboard"` asks the server for a lesson as JSON (steps with
  `voice` plus either a structured `board` or `svgElements`); questions use `mode:"lesson_qa"` and carry the
  lesson plan, current step, board text and earlier Q&A. The lesson is tailored to the subject chosen in the
  Knovo workspace. Free accounts get 3 lessons per 6 hours (counted by the server; refunded if generation fails).
- **Free and Pro:** everything is free with an account except the **topical** material. Pro only:
  the whole **Papers** section (topical past papers, `papersLocked` in `views2.js`), topical question banks
  and topic tests (`PRO_CATS` in `views.js`). **Mock papers are free**: the Mock area lists each subject's
  challenge mocks, full yearly practice papers, mixed-topic tests and full-syllabus assessments (`MOCK_CATS`
  in `views2.js`) next to the interactive timed papers. `EVLive.isPro()` is true for the owner, for accounts
  the owner gave Pro to, and for old early-access accounts (`ev_state_v1.plan.tier === "pro"`). This is a
  display lock; the PDF files are still public in the repository.
- **No purchases:** nothing is on sale and there is no checkout code anywhere. The Knovo plans window shows
  the plans and prices with every paid button disabled ("Not on sale yet"). A plan or a top-up reaches a
  student only when the owner gives it.
- **Paid plans and gifts:** every paid plan sets `user_limits.plan = 'pro'` (with `pro_until`), which opens
  the topical material, plus `plan_type` (monthly / season / annual) and a credit pool for Knovo. In the
  private owner site, "Gift a plan or credits" takes the student's email, a plan and a length, and has a
  "Give 300 top-up credits" button (`EVLive.adminGiftPlan`, `EVLive.adminGiftTopup`). Accounts gifted Pro
  before plans existed, and season winners given Pro, get the Knovo Plus Monthly allowance. The student sees
  "You now have EduVerse Pro" next time they open the site (`EVLive.loadPlan` → `eduverse_my_plan`).
- **Admin (`#admin`):** owner and co-owner only (checked on the server with `eduverse_is_admin`). Site counts,
  Gift Pro, season reward options, winners and their choices, "mark delivered", the Students list, leaderboard snapshot, messages, and
  **Server features**: five lines (XP leaderboard, seasons and rewards, leaderboard choice, Gift Pro, students and roles) that
  show ✓ On once `database-update.sql` has been run. Until then the card shows the steps with two buttons:
  "Copy the setup code" and "Open Supabase".
- **Owner Admin (not in this repository):** the owner's tools (Gift Pro, Students, developers, season
  rewards, database setup code) live on a separate private site that the owner uploads to Cloudflare. Its
  files are encrypted behind an access password, then it asks for the EduVerse sign-in, then the owner
  entry password. This repository holds no Admin page and no database setup files; `#admin` here shows
  "Page not found". The database still checks every owner action (role + entry password,
  `eduverse_admin_code_ok()`). The Admin source and the database setup are not in this repository or its
  history; the owner keeps the current files privately.
- **Contact:** the home page ends with the Contact EduVerse section. It sends through formsubmit.co to
  educationalverse2027@gmail.com, with an email-app fallback.

## 4. Owner checklist before launch

1. Run the database setup once: Admin → "Server features" → **Copy the setup code** → **Open Supabase** →
   paste → Run. (It is the file `database-update.sql`; tested on PostgreSQL 16, safe to run twice.) Admin
   should then show ✓ On for all five lines, and Gift Pro and the Students list start working.
   Run it again after any update to `database-update.sql`.
2. In Admin, set the three mystery rewards for Season 2027-H1 before it ends on 30 June 2027.
3. Decide whether **topic tests** stay Pro (they are, as "topical" material) and whether solved/practice
   **questions** should also be Pro (this design keeps them open because the Questions tab, daily quiz and
   mocks depend on them).
4. To go live, merge `claude/new-design` into `main` (GitHub Pages serves `main`). Use "Squash and merge".

## 5. Not connected yet / known limits

| Item | Status |
|---|---|
| Payments | Switched off on purpose (no payment account is linked). No checkout code exists; plans and top-ups are given only by the owner |
| Light theme | Black only |
| Paid PDFs | Private (see above). The history of this repository was rewritten on 26 Nov 2026 to remove every old copy of the paid PDFs, the Admin page, the database setup files and the Knovo server code |
| Past-paper questions | `EV_PASTPAPERS` (interactive past-paper questions) is still empty; Papers shows the topical PDF papers only |
| XP from Knovo marking | Not awarded (cannot be verified yet) |

## 6. Testing

Tested with Playwright against a stand-in Supabase (sign-in, sign-up, Knovo, leaderboard, owner check,
contact form) at 1366 px and 390 px: every page, no sideways scrolling, no console errors; plus the progress
bridge, the XP rules, Knovo requests (system prompt size, notes, 429, flashcards, photo scan), seasons UI,
the Papers lock for free students and its opening for gifted Pro and the owner, free mock papers (every PDF
link checked), "nothing can be bought" on every page, Gift Pro (give, list, remove), the database setup
helper, admin and sign-out; the Live Lesson board (start screen, lesson, board table, question, close) at both
widths; offline reload through the service worker; and double-click opening. The SQL was run on a local PostgreSQL 16 on top of the owner setup, including a
season-end test with the clock set to August 2027 and the gift functions (give, expire, remove).

## 7. Design rules to keep

- Colours come from the two logos: **gold = EduVerse actions, teal = Knovo only**, navy for depth, true-black ground.
- Fonts: Bricolage Grotesque (headings), Inter (text), JetBrains Mono (syllabus codes).
- One 3D moment per screen: the Earth (home hero), book shelves (qualifications), star map (subject overview), flip cards (quiz and flashcards).
- Honest labels: estimates are marked "indicative", payments say "coming soon", and original practice is not presented as official papers.

## 8. The home hero (hero.js)

- **Earth:** a custom three.js shader (day map, night city lights, ocean sun-glint, clouds, atmosphere glow). Each slide turns the globe to a region; visitors can drag to rotate.
- **Cards:** content pools are in `hero.js` (`FORMULAS`, `CHEMS`, `QUOTES`, `FACTS`, `ELEMENTS`). Cards that would overlap are hidden automatically. The "Your progress" card shows the real streak and XP (`EV.shownXP`).
- **Accuracy rule:** quotes must be word-for-word with a named source; facts and equations must be checkable.
- **Fallbacks:** without WebGL the page shows a flat CSS Earth. With reduced-motion settings there is no autoplay.
- **Earth image licence — confirm before launch:** the four files in `tex/` came from the open-source three-globe package and look like NASA Blue Marble data, but their original licence was not confirmed. Before launch, re-download the originals from NASA Visible Earth (public domain), replace the files in `tex/`, and update the footer credit.

## Premium notes and the syllabus map (26 Nov 2026, work branch)

- **Premium notes** sit directly under the free "Full study book" on a subject's Notes tab. They appear only when the subject has a `premium` list in `data/site-data.js` (same shape as `detailed`, with `paid/...` paths, so the files live in the private papers store). Without a plan the files are listed with a lock and no Open button; with a plan they open through the Paper function. The PDF library locks the same list. No subject has premium notes yet, so nothing shows on the site today.
- **Syllabus map** (Overview tab): sections now run down two arcs, each on its own row, so labels cannot overlap and every dot sits on its line. The box grows taller for subjects with many sections.
- **Classroom tab** (after Study tools): a teacher's notes and recorded lessons together. Every subject has the tab; one not listed in `window.EV_CLASSROOM` shows "being prepared". A subject is listed in `window.EV_CLASSROOM` at the bottom of `data/extra.js` (teacher name, one line, photo in `assets/teachers/`, optional `whatsapp` number shown on the card, then `free` and `paid` items). Locked items show the teacher's photo instead of a padlock. An item with an `includes` list gets a **Details** button that opens a small pop-up (what the course includes). Never put the link of a paid item in that file: it is public. Pakistan Studies 2059 (Sir Alam) is the first one; its recordings are not connected yet, so plan holders see "Being added".
- The word "Pro" is no longer shown on the premium notes box.
- Screen sizes checked on every page: 320, 360, 375, 390, 414, 430, 600, 768, 1024, 1366 and 1920 wide (no sideways scroll, nothing sticking out, no controls overlapping).
- **Prices are in US dollars for everyone** (the automatic switch to rupees for Pakistan is off; `EV.paintPrices(true)` still shows rupees if ever wanted). A classroom item can carry a `price` label such as `"$20"`; it is only a label, nothing can be bought.
- **Educators (26 Nov 2026):** a verified educator stays verified until the owner removes it (no end date). They see a gold "Verified Educator" badge in the top bar and the ☰ menu, and a one-time welcome. When a verified educator opens the site, `EVLive.educatorSeen()` records the time, device type, time zone and country once per session (`eduverse_teacher_seen`); only the owner can read it on the owner site. Educator requests are owner-only too. The header subject box is hidden on every screen.
- **Access to one paper for one person (29 Nov 2026):** paid papers stay paid, but the owner can open one file (or one folder) for one account from the owner site. The list lives in `paper_access`; the website reads its own list with `eduverse_my_paper_access` (`EVLive.canOpenPaid(path)`), and the Paper function checks the same table before serving a file. Needs `Paper-access.sql` and the updated Paper function.
- **Live Lesson: attach your question (29 Nov 2026).** On the lesson's start screen a student can add up to 5 photos, text files or a zip (10 MB). The words are read on the student's own device (`EVLive.ocr`, the same reader Knovo uses) and sent with the lesson request, so no server change is needed. During a lesson the 📎 in the ask bar asks about a photo. The reader sees words, not diagrams.
- **Workshop alerts (29 Nov 2026).** In `data/extra.js`, a classroom can carry `"workshop": {"date": "2027-01-20", "time": "…", "title": "…", "where": "…"}` (or `null` while the date is not fixed). The Classroom page shows it, and from 7 days before until the day it is pinned in the 🔔 bell for every signed-in account. To announce one: set the date in that file and publish.
- **Paper-by-paper notes (29 Nov 2026).** `data/notes-kit.js` holds the drawing tools; `data/notes-maths.js`, `data/notes-physics.js` and `data/notes-chemistry.js` hold the notes for A Level (9709, 9702, 9701) and Edexcel IAL (Maths, Physics, Chemistry). Each file calls `EVN.add(<subject ref>, [ {g: paper label, n: paper name, s: [ {t: title, b: html} ]} ])`. The Notes tab shows a jump button and a heading per paper. Diagrams are drawn in code with `EVN.fig(...)`, so there are no image files. To add another subject, copy the pattern in one of those files. Edexcel Maths now shows the unit codes (WMA11–WMA14, with WME01, WME02, WST01, WST02 in the notes); its internal id is still `edx_maths_yma01` so saved progress is not lost.
- **Globe pictures (29 Nov 2026).** The four files in `tex/` were replaced so their licence is clear: the day map is NASA Blue Marble (public domain), the water mask is worked out from it, the clouds are drawn by code, and the night-lights file is plain black for now. See `tex/CREDITS.txt`. To bring city lights back, save a NASA Black Marble picture as `tex/earth_lights.jpg` (2048 x 1024, greyscale).
- **Printing and formula sheets (29 Nov 2026).** Every subject's Notes tab has "Print these notes" (and "Print this paper" on paper-by-paper notes). `EV.printSheet()` builds a white print-only page; the styles are under `@media print` in `index.html`. Formula sheets live in `data/formulas.js` (`EV_FORMULAS[<subject ref>]`), show as their own block on the Notes tab, and print separately.
- **Partner area (29 Nov 2026).** The owner names a partner for a subject on the owner site (table `partners`). That partner sees "Partner area" in the ☰ menu (`#partner`, `V.partner`) and sets their workshop's date, time and time zone (table `workshops`, `eduverse_partner_set_workshop`). Every signed-in account reads coming workshops (`eduverse_workshops`), shown in the reader's own local time on the Classroom page and in the bell from 7 days before. A workshop set this way takes priority over one typed into `data/extra.js`. Needs `Partners-and-workshops.sql`.
- **Live Lesson attachments and credits (29 Nov 2026).** A lesson's start screen takes photos, text files, a zip, and now one PDF (read on the device with pdf.js; scanned pages fall back to the photo reader; more than 20 pages is refused). Extra credits on top of the 10 for a lesson: each photo 1; a PDF 3 (up to 10 pages) or 5 (up to 20). Asking about a photo during a lesson is 1 + 1. The website sends `attach: {images, pdfPages}` and the full text as `attachment`; the Knovo function (v6, `attachInfo`) adds the cost and uses up to 12,000 characters of the text. An older Knovo function ignores both, charges 10, and sees only a 2,900-character excerpt.
- **Knovo can see pictures (29 Nov 2026).** Photos in chat and in a Live Lesson, and the chosen pages of a lesson's PDF, are shrunk on the device (`EVLive.imageForAI`, longest side 1400 px) and sent as `images: [{mime, data}]`. The Knovo function (v7, `cleanImages`) passes up to 6 of them to Gemini, which reads diagrams, graphs and handwriting. The words are still read on the device as well, for the backup model and for older servers. For a PDF the student types which pages to use (`EVLive.pageList`, up to 20); credits follow the number of pages chosen.
- **A Level study books and short notes (29 Nov 2026).** On the six paper-by-paper subjects the Notes tab has a switch: **Short notes** (key points only, the default) and **Detailed notes** (diagrams, worked examples, tips). The detailed notes are also PDFs in `notes/alevel/` (one per paper, one for the whole subject, plus the formula sheet), listed for the site in `data/notes-books.js` so they appear under "Full study book" and in the PDF library. That list and the PDFs are made by a script from the notes files; if the notes change, the PDFs need making again.

## 29 Nov 2026 (evening): home page, classroom bell, owner categories, more Edexcel Maths

- **Streak:** after a missed day `touchStreak()` (core.js) picks one of `EV.STREAK_MISS` (48 kind messages) at random, stores it in `ST.streak.miss` for the day, shows it once as a toast and under the streak number (`#streakMiss`).
- **Focus timer:** minutes and seconds boxes (`#tMin`, `#tSec`), remembered in `ST.focusSecs`; a four-note chime made with WebAudio at the end (`#tSnd` switches it off, `ST.focusSound`). 0:00 does not start.
- **Early workshop notice:** button `#wsBell` on the Classroom workshop card. `EV.wsBell(ref)` / `EV.setWsBell(ref,on)` store `ST.wsBell`. A student who asked sees the workshop in the bell straight away, not only from one week before.
- **Owner site (zip v13):** categories bar `.admTabs` (Give, People, Plans and money, Seasons and messages, Setup, Show all; remembered in `localStorage.ev_admin_tab`). Owner-only cards carry class `own`, stay `display:none` until the server RPC `eduverse_is_owner` says yes, and are removed from the page for a developer. No "Owner only" labels remain.
- **Edexcel IAL Maths notes:** added M3 (WME03), S3 (WST03) and D1 (WDM11): 46 sections across 11 units, 13 study-book PDFs, formula sheet extended. M3 and S3 are normally used for Further Mathematics.

## 29–30 Nov 2026: big detailed A Level notes (8 courses)

- **Content:** `data/notes2/<prefix>-<k>.js` part files, each calling `EVN.part(ref, k, chapters)` (notes-kit.js). Prefixes: `ph9702`, `edxphys`, `ch9701`, `edxchem`, `bio9700`, `edxbio`, `m9709`, `edxmaths`. About 52,000–75,000 words per course, 103–146 sections, chapter by chapter (Cambridge: `g` = `AS · n` / `A2 · n`; Edexcel: `g` = unit and code). Written from knowledge of the syllabuses, NOT from the official documents: **a subject teacher must check them before launch.** Each writer's list of doubtful points is in the session notes given to the owner.
- **Loading:** `data/notes2/index.js` (made by a script) lists the files per subject in `window.EV_NOTES2`. They are fetched only when that subject is opened: `EV.bigPending(o)`, `EV.loadBig(o)`, `EV.attachPapers(o)` in core.js; `V.subject` starts the load and re-renders. The older short notes in `data/notes-*.js` stay as the fallback if a file fails to load.
- **Notes tab:** Short notes = the first `<ul>` of each section; Detailed = everything. One heading per chapter (`gi`), jump bar, "Print this chapter".
- **Overview tab:** subjects with more than 50 sections show a chapter list with progress bars (`#chapList`) instead of the star map.
- **Printing / PDF:** for a big subject the printout is a book: contents page, part dividers (AS, A2 or each unit), chapters. One main PDF per course in `notes/alevel/*-Complete-Detailed-Notes.pdf` (151–187+ pages), listed by `data/notes-books.js`. If notes change, rebuild the PDFs.
- **Checker for new notes files:** each section must start with a key-points `<ul>` of 3–8 bullets; diagrams use only the `EVN` helpers.

## 30 Nov 2026: owner app on the phone, authenticator, covers, wording

- **Owner site as a phone app (zip v14+):** `port/build_door.js` now also writes `manifest.json`, a `sw.js` that stores nothing and touches no request, and app icons. Installed from Chrome: ⋮ → Add to Home screen → Install. It always shows the newest upload.
- **Authenticator (zip v15 + `Authenticator.sql`):** Supabase Auth TOTP. Table `public.admin_mfa` holds factors approved from inside the owner area (`eduverse_admin_mfa_approve`, needs the entry password in the last 15 minutes). `eduverse_admin_code_ok()` now means: approved authenticator → the session must be `aal2` (and no unapproved verified factor may exist); otherwise the old entry-password pass. `eduverse_admin_entry_state()` can return `code`. Client: `EVLive.mfaFactors/mfaEnroll/mfaVerify/mfaRemove/mfaState/mfaApprove/mfaForget`, the code screen in `adminCodeLock`, and the Authenticator card (`#mfaSect`, Setup). Lost phone: run `Authenticator-RESET.sql`. Not yet tested against the real Supabase project.
- **Cover page:** `EV.coverHTML()` is the first page of everything printed (`EV.printSheet(title, sub, parts, cover)`); the PDFs in `notes/alevel/` have it full-page.
- **Wording:** students no longer see "EduVerse Pro" on locked papers; papers are "sold one by one, not on sale yet". "Mark as learned" says plainly that the tick gives no XP.
- **Trailer:** final cut is `EduVerse-Launch-Trailer-HYPE-v7-Final.mp4` (sources `trailer9.html`, `soundtrack9.py` in the session scratchpad, not in the repo).
- **Owner site doors (zip v17+):** `vault.js` holds the bundle locked under the owner's own door password (`window.EV_VAULT`) and again under the developers' earlier door password (`window.EV_VAULT2`, from `door_pw_extra.txt`). Either opens the door; the door only hides the page, the server enforces everything else.
- **Team card and Co-owner role (zip v18 + `Team-and-co-owner.sql`):** new role stored as `deputy` (shown as "Co-owner"); developers are still stored as `co-owner`. `eduverse_is_admin()` = owner, deputy, co-owner. `eduverse_is_owner()` = owner or deputy (so a co-owner gets every owner-only card). Only the real owner can change roles (`eduverse_owner_set_deputy`, `eduverse_admin_make_coowner`, `eduverse_admin_student_role`). `eduverse_admin_team()` and `eduverse_admin_students_list()` never send the owner or a co-owner to a developer. Client: `teamCard()` in admin.js (`#teamSect`, People), `EVLive.adminTeam`, `EVLive.ownerSetDeputy`.
- **Live Lesson (30 Nov, late):** while a lesson is live the only playback button is Pause; back/forward/replay/rewind and the plan list carry class `klRecOnly` and show only once the lesson has finished (`L.finished` → modal class `klRec`, "● Recording"). The step pill and the student's eraser/clear/undo/clean buttons are hidden and dragging is off (`klEnableDrag` returns at once). A question wipes the board (`boardForAnswer`) and the answer is written on it: Knovo's own board if it sent one, else the answer as key points; `boardAfterAnswer` puts the lesson back. "Export SVG" became "⬇ Download video" (`exportLessonVideo`): the lesson is replayed silently and filmed from the board plus captions with MediaRecorder (mp4 where the browser can, else webm). No voice in the file: a browser cannot record its own speech.
- **Knovo page on phones:** `.kctx` (plan, credits, costs) now sits under the chat below 1100px instead of being hidden.
- **Gifts arrive by themselves:** `EV.freshGifts()` re-asks the server for given papers, plans and partner roles on tab focus and when Papers or a PDF library opens (at most every 10 s).
- **Notes tab for big subjects (1 Dec):** no more long list. `TAB.notes` builds `PARTS` (one per paper or unit; AS / A2 when a course has more than 12 chapter labels), shows them as `#partPick` buttons, then `#chapPick` chips for the chosen part, and renders only that chapter's sections. The choice lives in `EV.notesSel[ref]`; `EV.openNote` (from the Overview chapter list) selects the right part and chapter. Each section has "▶ Live Lesson on this section" (`data-nlive`), which sets `EV.lessonNote` (title, place, key points) and opens the lesson; `liveChatContext()` in lesson.js adds those key points to the lesson request.
- **Live Lesson voice:** `PACE` 0.86, longer gaps, speed slider down to 0.60×; Female / Male buttons (`#klGender`, `prefs.gender`) pick a voice by name, with a pitch change when the device has only one voice.
- **Nine more big A Level courses (1 Dec):** `data/notes2/` now also holds `acc9706`, `eco9708`, `psy9990`, `eng9093` (Cambridge) and `edxfmaths`, `edxecon`, `edxbiz`, `edxacct`, `edxeng` (Edexcel IAL): 101–132 sections each, one main PDF each in `notes/alevel/` (161–221 pages). Cambridge Business 9609 is deliberately left for the owner's own notes. All written from knowledge of the courses, not from the official documents: a subject teacher must check them. Their writers also found that some paper cards in `data/site-data.js` look out of date (Edexcel Accounting lists four units but the course has two; Economics 9708 Paper 4; English Language 9093 papers; Psychology 9990 option names; Edexcel Business Unit 4 "pre-release"; Further Maths unit rules). These cards have NOT been changed and need checking against the boards' sites.
- **Paper cards checked against the official syllabuses (1 Dec):** all 32 subjects were read in the Cambridge syllabus PDFs and Pearson specifications for 2027 exams; 26 were corrected in `data/site-data.js` (codes, paper names, times, marks, weightings, descriptions). The IGCSE halves of the shared O Level / IGCSE folders are set by a marked block just before `EV_SUBJECT_ALIASES` ("IGCSE paper cards, checked…"); the O Level halves and all A Level and Edexcel subjects are in the `window.EV_HUB` line. Business Studies 0450 / 7115 became Business 0264 / 7081 (new syllabus from 2027; the notes still follow the old content). The environment now allows `www.cambridgeinternational.org` and `qualifications.pearson.com`, so the syllabuses can be read directly next time. `parseDur` (timed mocks) now reads "1h 30m" as 90 minutes.
- **Streak, achievements and the wheel (4 Dec):** `touchStreak()` keeps `ST.streak.best` and `comebacks`; `EV.streakPop()` opens the "streak ended" card (`#streakPop`) once on the day a student returns (home and dashboard); `EV.bestStreak()` is shown as `#bestStreak` / `#dashBest`. `EV.badges()` has 21 achievements (streak ones count the best streak). `EV.wheelCard()` / `EV.wheelWire()` draw the achievement wheel on the dashboard: one spin per complete set (`EV.WHEEL_SET`, `set-1`), the **server** picks the prize (`eduverse_spin`: 50 ≈70%, 100 ≈25%, 250 ≈5%; kept small on purpose so paid plans stay worth buying), adds it to `user_limits.topup_credits_left` with a one-month `topup_expires_at`, and writes a row to `owner_inbox`. The site calls that bucket "extra credits" (earned or gifted). To grant another spin later: add badges, add a row to `spin_sets`, and point `EV.WHEEL_SET` at it. The server cannot see badges (they live on the device); it only checks sign-in, one spin per set and `min_xp`.
- **Owner streak reset and inbox (owner zip v20 + `Rewards-and-inbox.sql`):** `eduverse_owner_reset_streak(email)` writes `streak_resets`; the student's site reads `eduverse_my_streak_reset()` at startup and on tab focus (`EV.streakReset()`), applies it once per device (`ST.streak.resetSeen`): a reset zeroes the current streak and keeps the best; `eduverse_owner_set_streak(email, days)` gives a streak of 1 to 365 days (`eduverse_my_streak_order()` returns `{at, days}`). Owner site: `#rsSect` in Give, `#inboxSect` in its own Inbox category with an unread count; both carry `.own`, so developers never receive them.
- **Overview tab (4 Dec):** every subject now shows the `#chapList` rows (chapters with progress for big subjects, sections with Learned / Opened / Not started for the others); the star map is no longer drawn. While a big subject's part files load, `#chapWait` is shown instead of the short notes, and `EV.loadBig` fetches the part files in parallel.
- **Store (4 Dec, late):** the "Papers" menu entry is now **Store** (`#store`, `V.store` in `views2.js`): tiles for Knovo plans (`#store-knovo`), Past papers (the existing `#papers` page, unchanged), Classrooms (`#store-classrooms`, every priced item in `EV_CLASSROOM`), Library ("Coming after launch", not a link yet) and the basket (`#store-basket`). The basket is `ST.cart` (`EV.cartToggle`, `EV.cartTotal`, `EV.paintCart`, badge `#cartN`); it is saved on the device only, nothing is sent anywhere, and the checkout button is disabled ("Checkout opens at launch"). No payment code exists. Paper files have no basket buttons.
- **Owner zip v22 + newer `Rewards-and-inbox.sql`:** every owner card has a minimise button (`.cardMin`, remembered in `ev_admin_min`) and the tab bar has "Minimise all"; the streak card gives any number of days (1–100,000) and can also reset the best streak (`eduverse_owner_reset_streak(email, p_best)`); the inbox has filter buttons and also receives real purchases (trigger on `purchases`, gifts excluded) and messages from the site's contact form (`eduverse_contact_note`, callable without an account, capped at 40 an hour), each with "Open in Gmail".
- **Mechanics 1 rewritten (4 Dec):** `data/notes2/edxmaths-5.js` (M1 · WME01) is now 10 chapters, 55 sections, about 45,000 words, 37 figures: a "How to score 90+" chapter, key-word tables and written-answer model answers and a full walk-through for every chapter, and 15 original exam-style questions with solutions. All 149 worked examples were recomputed by a second, independent pass. Section numbers after M1 in Edexcel Maths shifted, so "learned" ticks made before this date on M2–D1 sections may point one place off. The main PDF `Edexcel-IAL-Mathematics-Complete-Detailed-Notes.pdf` was rebuilt (326 pages).

## 5 Dec 2026: second classroom, Sir Sheher Yar (Business Studies)
- `data/extra.js` → `EV_CLASSROOM["olevel/bus7115"]`: teacher Sir Sheher Yar (spelling taken from the cover of his notes), photo `assets/teachers/sir-sheher-yar.jpg`, WhatsApp shown, one paid item "Business Studies: complete notes" with a `$7` label. No `workshop` key, so no workshop card shows: he does not offer workshops.
- His notes PDF (71 pages) is a paid file and is NOT in this repository. It is in the private repository at `classroom/bus7115/Sir-Sheher-Yar-Business-Studies-Notes.pdf`. A classroom paid item can now carry `"file": "paid/…"` (a path in the private store, never a link): accounts the Papers door lets in (owner, developer, plan holders) get Open and Download buttons (`data-paid`, `EV.openPaid`); everyone else sees the lock.
- Service worker cache `eduverse-v79`.

## 5 Dec 2026: AS / A2 on top of the Notes tab (all A Level subjects)
- `TAB.notes` in `views.js`: when a subject's parts are papers or units, a two-button level switch `#lvPick` (`[data-lv="AS"|"A2"]`, style `.lvPick`) sits above the paper/unit buttons, and `#partPick` shows only that level's parts. Cambridge groups carry AS/A2 in their name. Edexcel is sorted in code: the first half of the numbered units is AS; Maths P1, P2, M1, S1, D1 and FP1 are AS; P3, P4, M2, M3, S2, S3, FP2, FP3 are A2.
- Subjects whose groups are only `AS · n` / `A2 · n` (now also Economics 9708) keep the two big AS Level / A2 Level buttons with chapter chips below.
- O Level subjects are unchanged: O Level has no AS/A2.
- Test `nd_lv.js` (688 checks). `nd_bignav.js` still assumes every unit button is on one screen and needs the same update.

- **Flashcards and achievements (7 Dec):** every old flashcard was removed (the subject `flash` arrays in EV_HUB and the Maths topic `cards` in EV_DB are now empty). `data/flashcards.js` (`window.EV_FLASH`, keyed by subject ref, each card `{d,tp,q,a}`) holds the new decks: 62 subjects, about 4,800 cards, four tiers: 1 Fresh Spawn (beginner), 2 Aura Farmer (easy), 3 Sigma Grindset (medium), 4 Demon Lord (hard). `EV.TIERS`, `EV.cardsFor(o)` (keys `fc2:<ref>#<i>`), `EV.cardKnown` (level 2+), `EV.tierStats`, `EV.cardIndex` are in core.js; `TAB.cards` in views.js draws the tier picker (the Demon Lord shows "Demon HP"), `EV.deck` shows the tier tag and the combo. Every deck was fact-checked against the study notes by a second pass. `EV.badges()` now has 28 achievements: the original 21 (set 1, "Tested" now means 50%+ in a timed mock because nothing ever set `ST.lastTest`) plus 7 new ones (`s:2`: Fresh Spawn, Aura Farmer, Sigma Grind, Demon Hunter, Demon Lord Dethroned, Combo x10, Self-Marker). Earned achievements are permanent (`ST.badgeSeen`), and `EV.checkBadges()` shows a toast when one unlocks. The wheel still uses `set-1` and counts only the 21 classic achievements: giving a spin for the new seven needs a new row in the database table `spin_sets` and `EV.WHEEL_SET` pointed at it.

## Boost features (exam plan, Mistake Boss, squads, share cards, voice, shields, offline)
- `boost.js` + `boost.css`: Exam plan (`#plan`, saved in `ST.plan`), Mistake Boss (button on the Mistakes page, 3 right answers defeat a mistake, `ST.bossWins`), share cards (`EV.shareCard`, `EV.shareBtn`; on dashboard streak, mock result, cleared flashcard tiers, boss wins, plan countdown, squads), examiner voice (`EV.speak`, "Hear the examiner explain" in `checker.js`, uses the device voice, no credits), offline PDFs (`EV.offline`, free PDFs only, up to 8 files / 90 MB, Cache name `eduverse-offline-v1`), dashboard cards (plan, offline library, shield count).
- Streak shields: `ST.shields` (everyone starts with 1, max 2, +1 every 7th streak day), used automatically in `touchStreak()` in `core.js` when days are missed.
- `squads.js` + `server-changes/squads.sql`: study squads (`#squad`). The SQL must be run in Supabase for squads to work; until then the page says "almost ready".
