/* EduVerse · boss.js: the Monthly Boss (#boss), a co-op raid for the whole site. Needs server-changes/boss.sql
   (run it after squads.sql and duels-ranked.sql). Until that is done the page still opens, shows this month's boss
   and offers a practice run that records nothing.

   The idea
     One boss for each calendar month, twelve in a fixed yearly cycle. Everyone on EduVerse fights the same boss.
     Each boss is a STUDY ENEMY (blanking out, running out of time, distraction ...): an original creature built from
     the things students use (flashcards, past papers, pens, a mock timer, the mistakes notebook, textbooks ...).
     Every right answer sends flashcards at it. Each one says what it does to you and one honest way to beat it, with
     a link to the page of the site that helps.
     CUTSCENES. Each creature arrives in its own way when an attack or a practice run starts, and there is a short
     scene at the end of every attack (it staggers or strikes back, by how the run went). When the boss is beaten
     every student sees it fall apart once on their next visit, then the squad's victory screen. All can be skipped
     (button, Escape, a tap), are shorter after the first view that day, never touch the clock of a question, the
     damage or the number of attacks, and are still pictures with reduced motion or without 3D.
     An attack is one run of 8 timed GENERAL KNOWLEDGE questions (boss-quiz.js: EduVerse's own, easy to medium, from
     ten groups such as Science, World and History). They are NOT taken from the student's subjects, and there is no
     chooser. A question counts as "seen" only when it really appears; unseen ones come first.
     Answers are typed and marked on the device with EVBossQuiz.judge() (strict, for short answers). Right answers in a row build a
     combo (up to x2), fast right answers add a little, a miss lets the boss strike back (the combo is lost, nothing
     else). Up to 3 runs a day. Only the marks (1, 0.5, 0) and the time of each answer go to the server; the SERVER
     works out the damage with the same formula (boss.sql), so what a student types never leaves the device and the
     page cannot send a damage number. The boss gives no XP.

   The rules a student meets
     ONLY SQUADS CAN DAMAGE THE BOSS. A student who is not in a squad sees "Join a squad to attack" (one button to
       #squad) and can still do a practice run. The server refuses a real run from a student without a squad.
     GENERAL TIME. The month and the day change at 00:00 UTC on the server. The page never names a place or a time
       zone: it shows countdowns ("leaves in 2 d 4 h") and, where a moment is named, that moment on the student's own
       device clock.
     LEAVING A FIGHT. The Leave button, the Escape key and the Back button all open the same screen inside the fight:
       what leaving costs, "Keep fighting" (the safe choice, it has the keyboard) and "Leave the fight". The question
       clock does NOT stop while that screen is open; if it runs out, that question is marked as missed and the next
       one waits (it is not shown) until the student chooses. Once the first question has appeared, leaving ends the
       attack: it is sent with what was answered (the rest count as missed) and uses one of the day's attacks. Leaving
       during the 3, 2, 1 countdown costs nothing. Going to another page in the middle of an attack counts as leaving.
     ONLY WHAT WAS REACHED IS SHOWN. The result lists the questions that really appeared on screen, never a question
       the student did not reach, and only those are saved on the device.

   Pages and parts
     #boss                       the page: the boss, its health with the two phase marks, what it does and how to beat it,
                                 my numbers, my squad, the two top-10 tables, the badges, last month
     the victory screen          #bsShow on <body>: the big finisher, then the squad's part in the win
     the pictures                boss-art.js shows a still photo of the 3D model (assets/bosses/) which is there first.
                                 boss-3d.js then draws the 3D one on top, in a worker of its own (three.js runs there,
                                 never on the page). No 3D (old browser, no WebGL, a lost context, a failed load): the
                                 still picture stays, with no error. One 3D engine is kept and moved between the page and
                                 the fight; it is paused when off screen and let go after 10 minutes without use.
     the sound                   boss-audio.js makes every sound and each boss's battle music with WebAudio on the
                                 device: no files, nothing copied. The 🔊 button (fight, victory screen, this page)
                                 opens master / music / effects volumes, a mute and the calm reduced-effects switch.
     a full-screen fight         #bsRoot on <body>, body.bsOpen (a real run, or a practice run that records nothing)
     the result                  on the page after the fight: damage, best combo, each question the student reached with
                                 the model answer and their own answer, "Add my misses to Mistakes", "Ask Knovo"
   For other code
     EV.boss.open()              go to #boss
     EV.boss.cardHTML()          a compact card for the Arena page (it paints its own small picture after it is placed);
                                 redraw it on the "ev-boss" event
     EV.boss.state()             the last answer of eduverse_boss_state (or null)
     EV.boss.refresh(force)      ask the server again -> Promise(state or null). Fires "ev-boss" when something changed.
     EV.boss.busy()              true while a fight (or the victory screen) is on screen
     EV.ranksExtra               gets two entries: "Boss: players" and "Boss: squads"
     EV.badges()                 is wrapped: the four boss badges are appended (group 2, so the achievement wheel's set is unchanged)
   Saved on the device (EV.ST.boss): my badges as last told by the server, my last run (the questions I reached and my
   own typed answers), which month's victory and month-over scenes I have seen, and which cutscenes I watched today. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.views || EV.boss) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var REF_RE = /^[a-z0-9][a-z0-9/_-]{0,59}$/, MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var POLL = 45000, FRESH = 20000, GUARD = 1300, FB_MS = 1150, FB_STILL = 750, END_MS = 2600, END_STILL = 1500, WIN_MS = 9000;
  /* the same numbers as eduverse_boss__cfg() in boss.sql; the server's own copy (state.rules) replaces them when it answers */
  var RULES = { q_n: 8, q_secs: 25, q_floor_ms: 1200, runs_day: 3, gap_secs: 20, base: 100, combo_step: 20, combo_cap: 200, fast_ms: 8000, fast_bonus: 25, quick_ms: 14000, quick_bonus: 10, run_max: 1500, pace_pct: 7, slayer_min: 1500, hero_top: 10, hero_min: 1500, squad_members: 2, squad_min: 300 };
  var PRACTICE_HP = 1000, SQUAD_MAX = 15;

  /* ------------------------------------------------------------------ the twelve bosses ------------------------------------------------------------------ */
  /* The words on the left are what the server stores (boss.sql). Two of them are older than the names students see:
     "entropy" is now The Scatterstorm and "chronos" is The Deadline King. The stored words stay so that nothing on the server changes. */
  var KEYS = ["glacius", "mole", "entropy", "hydra", "chronos", "kraken", "ghost", "dragon", "quadratica", "spider", "magmar", "examiner"];
  /* name, short · theme: the study problem · story: one line · does: what it does to you · tip: one practical way to
     beat it · go: the page of the site that helps ("cards" = the flashcards of one of the student's subjects) */
  var BOSS = {
    glacius: { name: "The Blank-Out", short: "The Blank-Out", theme: "Exam blank-outs", c: "#8fd0ff", story: "A golem of frozen blank flashcards with an empty exam page for a face. When it looks at you, what you knew turns white.",
      does: "It wipes your mind the moment the paper opens, so you cannot get started.", tip: "Write first. Jot down one formula, key word or step that you do know. One line helps to bring back the next.", go: ["#technique", "Exam technique"] },
    mole: { name: "The Snooze Sloth", short: "The Snooze Sloth", theme: "Tired all-nighters", c: "#c9a2ff", story: "It hangs from your timetable and whispers that five more minutes will fix everything.",
      does: "It trades your fresh morning brain for one more scroll at midnight, so nothing sticks the next day.", tip: "Sleep is part of learning. Study fresh for 25 minutes, then go to bed on time.", go: ["#plan", "Make my plan"] },
    entropy: { name: "The Scatterstorm", short: "The Scatterstorm", theme: "Scattered notes", c: "#7fd8ff", story: "A storm bird of loose notes and highlighters. One beat of its wings and your revision flies everywhere.",
      does: "It spreads one topic over ten places, so you cannot find it when you revise.", tip: "Put each topic on one page with clear headings. Close it, write what you remember, then check.", go: ["#study", "Study area"] },
    hydra: { name: "The Scroll Serpent", short: "The Scroll Serpent", theme: "Past papers piling up", c: "#f3e7b5", story: "A serpent coiled from every past paper you meant to do. It grew a loop for each one you put off.",
      does: "It makes the pile of papers look so big that you never start the first one.", tip: "Do just one paper this week, against the clock. Mark it, then fix only what you lost.", go: ["#mock", "Mock papers"] },
    chronos: { name: "The Deadline King", short: "The Deadline King", theme: "Putting it off", c: "#ffc766", story: "A king crowned with unstarted homework. He rules the land of Later, and his sticky notes never lie.",
      does: "He tells you there is plenty of time, until there is none.", tip: "Start tiny. Ten minutes today beats five hours the night before it is due.", go: ["#plan", "Make my plan"] },
    kraken: { name: "The Careless Kraken", short: "The Careless Kraken", theme: "Careless mistakes", c: "#8fb0ff", story: "It lives in your mistakes notebook, and its ink hides minus signs, units and the little word \u201cnot\u201d.",
      does: "It takes marks from questions you could do, through slips you did not see.", tip: "Underline the command word and the units first. Save your slips and retry them until they stop.", go: ["#mistakes", "My Mistakes notebook"] },
    ghost: { name: "Sir Forget-a-Lot", short: "Sir Forget-a-Lot", theme: "Forgetting", c: "#8ff0d8", story: "A ghost knight in armour of old flashcards. Where he passes, what you learned yesterday fades.",
      does: "He makes a topic feel clear today and empty next week.", tip: "Test yourself from memory today, again in a few days, then again next week.", go: ["cards", "Flashcards"] },
    dragon: { name: "The Distraction Dragon", short: "The Distraction Dragon", theme: "Distraction", c: "#7fe3a8", story: "It has stolen your focus timer, and it grows a little every time your phone buzzes.",
      does: "It cuts your study into tiny pieces, so nothing has time to sink in.", tip: "Put your phone in another room, study for 25 minutes, then take a real break.", go: ["#hall", "Study hall timer"] },
    quadratica: { name: "Queen Quadratica", short: "Queen Quadratica", theme: "Missing working", c: "#ff9cc8", story: "Her gown is sewn from formula sheets, her crown is pencils, and she forgives no missing step.",
      does: "She takes your method marks when you jump straight to the answer.", tip: "Write every step, even the easy ones. Clear working can earn marks when the answer is wrong.", go: ["#examiner", "Mark like an examiner"] },
    spider: { name: "The Shortcut Bot", short: "The Shortcut Bot", theme: "Copying without understanding", c: "#9fb8ff", story: "It was built to do your homework for you. It offers every answer, and none of the learning.",
      does: "It hands you finished answers, so the exam finds you empty-handed.", tip: "Try it yourself first, even badly. Check the answer after, not before: your brain is the part that is being trained.", go: ["#examiner", "Mark like an examiner"] },
    magmar: { name: "The Cramosaurus", short: "The Cramosaurus", theme: "Cramming", c: "#ffa45c", story: "A beast of stacked textbooks. It swallowed every chapter you left for later, and mock week set it on fire.",
      does: "It piles weeks of work into one tired night.", tip: "Cut the work into small daily pieces and put them on your plan. A little every day beats one long night.", go: ["#plan", "Make my plan"] },
    examiner: { name: "The Final Examiner", short: "The Final Examiner", theme: "The whole year", c: "#b3a6ff", story: "The last test of the year. It has heard every excuse and marks every line.",
      does: "It asks about the whole course, and rewards only what is written on the page.", tip: "Mark sample answers yourself to see what earns a mark, then write your own the same way.", go: ["#examiner", "You are the examiner"] }
  };
  var PHASE = { 1: "Awake", 2: "Angry", 3: "Furious" };
  /* the motto shown under a creature's name while it arrives */
  var TAG = {
    glacius: "Only clear thinking can break the freeze.",
    mole: "Five… more… minutes…",
    entropy: "Knowledge takes flight when you understand it.",
    hydra: "More papers… always more…",
    kraken: "Every mistake leaves a clue.",
    ghost: "What you can recall, you keep.",
    dragon: "Focus on what matters.",
    quadratica: "Every step earns its mark.",
    spider: "Press my buttons. No thinking needed.",
    chronos: "Later is his favourite word.",
    magmar: "A little every day beats one long night.",
    examiner: "Show what you truly understand."
  };
  /* what each creature says: when it turns Angry or Furious (ph), and as it comes apart (fall). The words always
     show on screen; the voice is the creature's own synthesized one (boss-audio.js, EVBossAudio.talk). */
  var LINES = {
    glacius: { ph: "Cold… colder…", ph3: "Now… freeze completely.", fall: "Snow… remembers…", intro: ["Your mind will freeze. Only clear thinking saves you.", "Welcome, little student. Let us see what melts first.", "Brrr… blank minds are my favourite weather."] },
    mole: { ph: "Wha… five more minutes…", ph3: "It's three in the morning. Sleep!", fall: "Just… five… more…", intro: ["Shhh… five more minutes won't hurt…", "Yaaawn… you woke me for THIS?", "Come back at midnight… like always…"] },
    entropy: { ph: "Scatter!", ph3: "No page goes home tonight!", fall: "File… me…", intro: ["Your notes fly with ME now!", "One topic? Ten places! Catch them if you can!", "I am every page you never filed."] },
    hydra: { ph: "Another one!", ph3: "Three heads. Three times the papers.", fall: "One… was… enough…", intro: ["More papers… always… more…", "Every paper you skipped… I kept it warm.", "Behind every paper… two more."] },
    chronos: { ph: "How DARE you start early!", ph3: "Midnight! Your time is mine!", fall: "I'll start… tomorrow…", intro: ["Start tomorrow. Start never. Ha!", "Kneel before the land of Later.", "Your deadline is my best friend."] },
    kraken: { ph: "Ink everywhere!", ph3: "Drown in your own mistakes!", fall: "Corrected… at last…", intro: ["Every mistake of yours… I keep them ALL.", "I underlined your favourite errors.", "Minus signs? I ate them."] },
    ghost: { ph: "Forgotten already?", ph3: "I will erase… everything.", fall: "Remember… me…", intro: ["What did you learn yesterday? …Exactly.", "I am the chapter you knew last week.", "Clear today… empty next week."] },
    dragon: { ph: "Ping! Ping! Ping!", ph3: "Every screen… is mine!", fall: "Silence… at last…", intro: ["Your focus belongs to me.", "One notification… and you're mine.", "Ping! Was that your phone?"] },
    quadratica: { ph: "WHERE is your working?!", ph3: "Zero marks! Zero!", fall: "Full… marks…", intro: ["Show. Every. Step.", "The answer is nothing without the working.", "I forgive no missing step."] },
    spider: { ph: "Error: learning detected.", ph3: "Overclocking. Copy. Copy. Copy.", fall: "Rebooting… as a student…", intro: ["Press my buttons. Thinking not required.", "Beep. I already did it for you.", "Download complete. Understanding: 0%."] },
    magmar: { ph: "Burn the midnight oil!", ph3: "No sleep until it's ALL in!", fall: "Bed… time…", intro: ["Everything… TONIGHT!", "I ate the chapters you saved for later.", "One night. One you. All of it."] },
    examiner: { ph: "Interesting approach…", ph3: "Five minutes remaining.", fall: "Class… dismissed…", intro: ["Begin. Show me what you truly understand.", "I have heard every excuse. Write.", "The whole year… in one seat. Yours."] }
  };
  /* one of the boss's own lines, at random */
  function introLine(f) { var L = (LINES[f.key] || {}).intro; return Array.isArray(L) ? L[Math.floor(Math.random() * L.length)] : L; }
  /* the creature talks: the words on screen, its own voice, its mouth moving (when there is a 3D picture) */
  function bossTalk(f, dur, words) {
    var a = AU(); if (a) a.talk(f.key, dur, words);
    if (f.art && f.art.talk) f.art.talk(dur);
  }
  var BADGE = {
    slayer: { ic: "\uD83D\uDC09", t: "Boss Slayer", how: function () { return "Do " + num(rules().slayer_min) + " damage in a month when the boss is beaten"; }, got: "Helped to beat" },
    hero:   { ic: "\u2694\uFE0F", t: "Raid Hero", how: function () { return "Finish a month in the top " + rules().hero_top + " for boss damage"; }, got: "Top " + 10 + " against" },
    squad:  { ic: "\uD83D\uDC51", t: "Squad of the Month", how: function () { return "Be in the squad that does the most boss damage in a month"; }, got: "Top squad against" },
    final:  { ic: "\uD83D\uDCA5", t: "Final Blow", how: function () { return "Land the hit that beats the monthly boss"; }, got: "Struck the final blow on" },
    first:  { ic: "\uD83C\uDFF9", t: "First Blow", how: function () { return "Land the first hit of a month on the boss"; }, got: "Struck first at" }
  };
  var BADGE_ORDER = ["slayer", "hero", "squad", "final", "first"];

  function $(s, r) { return (r || document).querySelector(s); }
  function num(x) { return Math.round(Number(x) || 0).toLocaleString("en-US"); }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  /* the calm switch (in the sound panel) does the same as the device's reduced-motion setting */
  function still() { if (store().calm) return true; try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  /* every sound of the fight is made by code (boss-audio.js) */
  function AU() { return window.EVBossAudio || null; }
  function sfx(name) { var a = AU(); if (a) a.sfx(name); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function store() { if (!ST.boss || typeof ST.boss !== "object" || Array.isArray(ST.boss)) ST.boss = {}; return ST.boss; }
  function save() { try { if (EV.save) EV.save(); } catch (e) { } }
  function monthName(ym) { var m = /^(\d{4})-(\d{2})$/.exec(String(ym || "")); return m ? MONTHS[+m[2] - 1] + " " + m[1] : ""; }
  function monthOnly(ym) { var m = /^(\d{4})-(\d{2})$/.exec(String(ym || "")); return m ? MONTHS[+m[2] - 1] : ""; }
  function bossOf(key) { return BOSS[key] || BOSS.examiner; }
  function plural(n, one, many) { return num(n) + " " + (Number(n) === 1 ? one : many); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* a cutscene watched earlier today is played short. "Today" is the date on the student's own device. */
  function watched(tag) {
    var b = store(), now = new Date(), day = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
    if (!b.cine || b.cine.d !== day || !b.cine.k) b.cine = { d: day, k: {} };
    var seen = !!b.cine.k[tag]; if (!seen) { b.cine.k[tag] = 1; save(); }
    return seen;
  }
  /* the filmed scenes: assets/cutscenes/<key>-in.mp4 (the arrival) and <key>-out.mp4 (the defeat), made by tools/film/.
     A boss listed here plays its film; the 3D scene is only the stand-in when the film cannot load. */
  var FILMS = { glacius: 1, mole: 1, entropy: 1, hydra: 1, chronos: 1, kraken: 1, ghost: 1, dragon: 1, quadratica: 1, spider: 1, examiner: 1, magmar: 1 };
  var PHASES = { dragon: 1, quadratica: 1, spider: 1, glacius: 1, magmar: 1, entropy: 1, mole: 1, hydra: 1, chronos: 1, kraken: 1, ghost: 1, examiner: 1 };     /* bosses that also have -p2.mp4 and -p3.mp4 (phase 2 "Angry", phase 3 "Furious") */
  /* plays one film over `host`. done(true) when it has played, done(false) when it could not. stop() ends it silently.
     again: it was already watched today, so only the last few seconds (the name, or "beaten") are shown */
  function playFilm(host, key, kind, again, done) {
    var box = document.createElement("div"); box.className = "bsFilm";
    var L = LINES[key] || {}, line = kind === "in" ? (L.intro && L.intro[0]) : kind === "p2" ? L.ph : kind === "p3" ? L.ph3 : L.fall;
    box.innerHTML = '<video playsinline preload="auto" aria-label="' + esc(bossOf(key).short + (kind === "in" ? " arrives" : kind === "out" ? " is beaten" : " gets stronger")) + '"></video><p class="bsFilmCap"><b>' + esc(bossOf(key).short) + "</b><span>\u201C" + esc(line || "") + "\u201D</span></p>";
    var v = box.firstChild, over = false, last = -1, stuck = 0, dog = 0;
    function sound() { var a = AU(); if (!a) return; var s = a.settings(); v.muted = v.bsQuiet || s.mute; v.volume = Math.max(0, Math.min(1, s.master * Math.max(s.sfx, s.music) * 1.15)); }
    function stop() { if (over) return false; over = true; clearInterval(dog); v.pause(); v.removeAttribute("src"); try { v.load(); } catch (e) { } box.remove(); return true; }
    function end(ok) { if (stop()) done(ok); }
    v.addEventListener("ended", function () { end(true); });
    v.addEventListener("error", function () { end(false); });
    v.addEventListener("timeupdate", sound);
    v.addEventListener("loadedmetadata", function () { if (again && v.duration > 3.2) v.currentTime = v.duration - 3.2; });
    /* a slow or lost connection must never hold the fight: give up after 8 seconds without moving */
    dog = setInterval(function () { if (!host.isConnected) { stop(); return; } if (document.hidden) return; if (v.currentTime === last) { if (++stuck >= 8) end(last > 1); } else { stuck = 0; last = v.currentTime; } }, 1000);
    host.appendChild(box); sound();
    v.src = "assets/cutscenes/" + key + "-" + kind + ".mp4";
    var p = v.play();
    if (p && p.catch) p.catch(function () { if (over) return; v.bsQuiet = v.muted = true; var q = v.play(); if (q && q.catch) q.catch(function () { end(false); }); });     /* the browser will not start sound by itself */
    return { stop: stop };
  }
  /* how long each takes, in milliseconds: the full one, and the one after the first view that day (boss-3d.js plays these) */
  var CINE = { intro: [6200, 2000], fall: [9600, 2800], stagger: [3400, 1700], strike: [3200, 1600], clash: [3200, 1600] };
  /* bosses with their own longer, film-length scenes */
  var CINEK = { glacius: { intro: [8200, 2200], fall: [11500, 3000] }, examiner: { intro: [8000, 2200], fall: [11000, 3000] } };
  function cineMs(key, kind, short) { var d = CINEK[key] && CINEK[key][kind] || CINE[kind]; return d[short ? 1 : 0]; }

  /* ------------------------------------------------------------------ general time ------------------------------------------------------------------ */
  /* the month on the world's standard clock (UTC), worked out on the device: used before the server answers, and when
     its step is missing. The server is the one that decides; this only chooses which picture to show meanwhile. */
  /* a month where the owner chose another boss than the calendar's (the server holds the same choice): it shows before
     the server answers, and to visitors who are not signed in */
  var PICK = { "2026-12": "glacius" };
  function deviceMonth() {
    var now = new Date(), y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate(), next = Date.UTC(y, m, 1);
    var month = y + "-" + ("0" + m).slice(-2), seen = store().now, key = seen && seen.m === month && BOSS[seen.k] ? seen.k : PICK[month] || KEYS[m - 1];
    return { month: month, key: key, n: m, day: d, ends: Math.max(0, Math.floor((next - now.getTime()) / 1000)) };
  }
  function rules() {
    var r = S.st && S.st.rules, o = {}, k; for (k in RULES) o[k] = r && Number(r[k]) > 0 ? Number(r[k]) : RULES[k];
    o.squad_needed = r && r.squad_needed != null && Number(r.squad_needed) === 0 ? 0 : 1;      /* only the server can switch the squad rule off */
    return o;
  }
  /* seconds the server gave, less the time that has passed since it answered */
  function secsNow(base) { base = Number(base); if (!(base >= 0)) return null; return Math.max(0, base - Math.max(0, (Date.now() - S.at) / 1000)); }
  function leftText(secs) {
    secs = Math.max(0, Number(secs) || 0); var d = Math.floor(secs / 86400), h = Math.floor(secs / 3600), mi = Math.floor(secs / 60);
    if (d >= 2) return d + " days left"; if (h >= 24) return "1 day left"; if (h >= 2) return h + " hours left"; if (mi >= 2) return mi + " minutes left"; return "Ends in a moment";
  }
  /* "2 d 4 h", "5 h 12 min", "12 min" */
  function inText(secs) {
    secs = Math.max(0, Number(secs) || 0); var d = Math.floor(secs / 86400), h = Math.floor((secs % 86400) / 3600), mi = Math.floor((secs % 3600) / 60);
    if (d >= 1) return d + " d " + h + " h"; if (h >= 1) return h + " h " + mi + " min"; if (mi >= 1) return mi + " min"; return "less than a minute";
  }
  /* a moment on the student's OWN device clock (no time zone is asked for, so the device's own is used) */
  function whenText(secs) {
    var d = new Date(Math.round((Date.now() + Math.max(0, Number(secs) || 0) * 1000) / 60000) * 60000);
    try { return d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d.toDateString(); }
  }
  function dateText(iso) { var d = new Date(iso); if (isNaN(d.getTime())) return "this month"; try { return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" }); } catch (e) { return d.toDateString(); } }

  /* ------------------------------------------------------------------ the damage of a run (the same sums as eduverse_boss__damage in boss.sql) ------------------------------------------------------------------ */
  /* one answer: m = mark (1, 0.5, 0), t = milliseconds, k = combo before it. Gives { pts, k (combo after), mult } */
  function strike(m, t, k, R) {
    if (t < R.q_floor_ms) m = 0;
    if (m >= 1) k = k + 1; else if (m <= 0) k = 0;
    var pts = 0, mult = Math.min(R.combo_cap, 100 + R.combo_step * Math.max(k - 1, 0));
    if (m > 0) {
      pts = Math.round(R.base * m * mult / 100);
      if (m >= 1 && t <= R.fast_ms) pts += R.fast_bonus; else if (m >= 1 && t <= R.quick_ms) pts += R.quick_bonus;
    }
    return { pts: pts, k: k, mult: mult, m: m };
  }
  function calc(marks, ms, R) {
    R = R || rules(); var k = 0, best = 0, total = 0, per = [], i, s;
    for (i = 0; i < marks.length; i++) { s = strike(Number(marks[i]) || 0, Number(ms[i]) || 0, k, R); k = s.k; best = Math.max(best, k); total += s.pts; per.push(s.pts); }
    return { damage: Math.min(total, R.run_max), combo: best, per: per };
  }
  function multOf(k, R) { R = R || rules(); return Math.min(R.combo_cap, 100 + R.combo_step * Math.max((k || 0) - 1, 0)) / 100; }

  /* ------------------------------------------------------------------ the student's subjects (for the "Beat it" link) and the questions ------------------------------------------------------------------ */
  var OFF_LEVEL = { sat: 1, act: 1, ielts: 1 }, MIN_DECK = 4;
  function fits(o) { return !!(o && o.ref && REF_RE.test(o.ref) && !OFF_LEVEL[o.lk] && !o.soon && EV.cardsFor(o).length >= MIN_DECK); }
  /* the student's own subjects: liked subjects, the subjects ticked for general
     duels, the subjects of their universe, then the ones they opened lately */
  function ownSubjects() {
    var out = [], seen = {};
    function add(r) { var o = typeof r === "string" ? (EV.BYREF || {})[r] : null; if (o && !seen[o.ref] && fits(o)) { seen[o.ref] = 1; out.push(o); } }
    (ST.favs || []).forEach(add); (Array.isArray(ST.duelGen) ? ST.duelGen : []).forEach(add);
    (ST.universe && Array.isArray(ST.universe.refs) ? ST.universe.refs : []).forEach(add);
    (ST.recent || []).forEach(add);
    return out;
  }
  /* the n questions of one attack: one from each of n groups (in a random order), unseen ones first */
  function seenList(name) { var b = store(); b.seen = b.seen || {}; if (!Array.isArray(b.seen[name])) b.seen[name] = []; return b.seen[name]; }
  function quizGroups() { return window.EVBossQuiz ? window.EVBossQuiz.BANK : []; }
  function pickGeneral(n) {
    var bank = quizGroups(), order = shuffle(bank.map(function (g, i) { return i; })), out = [], took = {};
    if (!order.length) return null;
    for (var j = 0; out.length < n && j < n * 3; j++) {
      var gi = order[j % order.length], g = bank[gi], all = g.list.map(function (x, i) { return i; }), old = seenList(g.name);
      var free = all.filter(function (i) { return old.indexOf(i) < 0 && !took[gi + ":" + i]; });
      if (!free.length) { old.length = 0; free = all.filter(function (i) { return !took[gi + ":" + i]; }); }          /* every question of this group has been seen: start it again */
      if (!free.length) continue;
      var i = free[Math.floor(Math.random() * free.length)], c = g.list[i]; took[gi + ":" + i] = 1;
      out.push({ ref: "gk", i: gi * 1000 + i, g: gi, n: i, q: c.q, a: c.a, alt: c.alt, w: c.w, sub: g.name });
    }
    return out.length === n ? { qs: shuffle(out) } : null;
  }
  /* "Show options": the question's own three wrong answers and the right one. A right pick counts as half right:
     half damage, the combo is kept. */
  function optionsFor(q) { return q.w && q.w.length ? shuffle(q.w.concat([q.a])) : null; }
  function brief(x) { x = String(x || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); return x.length > 170 ? x.slice(0, 167) + "\u2026" : x; }
  function shown(q) { var g = quizGroups()[q.g]; if (!g) return; var old = seenList(g.name); if (old.indexOf(q.n) < 0) { old.push(q.n); save(); } }

  /* ------------------------------------------------------------------ the server state ------------------------------------------------------------------ */
  var S = { st: null, at: 0, err: "", setup: false, setupAt: 0, loading: null, top: null, topAt: 0, topLoading: null, sig: "" };
  function fire(name) { try { document.dispatchEvent(new CustomEvent(name)); } catch (e) { } }
  function sigOf() {
    var s = S.st; if (!s) return (S.setup ? "setup" : S.err ? "err:" + S.err : "none") + "|" + (signedIn() ? 1 : 0);
    return JSON.stringify([s.month, s.boss, s.players, s.me, s.squad, s.top_players, s.top_squads, s.last, s.badges, leftText(s.ends_in_secs)]);
  }
  function changed() { var g = sigOf(); if (g === S.sig) return false; S.sig = g; return true; }
  function take(st) {
    if (!st || typeof st !== "object" || !st.boss || !BOSS[st.boss.key]) { S.err = "The boss did not answer properly. Please try again."; return; }
    S.st = st; S.at = Date.now(); S.err = ""; S.setup = false;
    var b = store(), list = Array.isArray(st.badges) ? st.badges.filter(function (x) { return x && BADGE[x.badge] && /^\d{4}-\d{2}$/.test(x.month || ""); }).slice(0, 120) : [];
    var before = JSON.stringify(b.badges || []), after = JSON.stringify(list);
    if (!b.now || b.now.m !== st.month || b.now.k !== st.boss.key) { b.now = { m: st.month, k: st.boss.key }; save(); }
    if (before !== after) { b.badges = list; save(); try { if (EV.checkBadges) EV.checkBadges(); } catch (e) { } if (EV.route && EV.route.name === "dashboard" && !document.getElementById("bsRoot")) setTimeout(function () { try { if (EV.route && EV.route.name === "dashboard") EV.render(); } catch (e) { } }, 0); }
  }
  function refresh(force) {
    if (!signedIn()) { if (S.st || S.err || S.setup) { S.st = null; S.err = ""; S.setup = false; S.top = null; } if (changed()) { fire("ev-boss"); fire("ev-ranks"); } return Promise.resolve(null); }
    if (S.loading) return S.loading;
    if (!force && S.st && Date.now() - S.at < FRESH) return Promise.resolve(S.st);
    if (!force && S.setup && Date.now() - S.setupAt < 600000) return Promise.resolve(null);       /* the server step is missing: ask again in ten minutes, not on every page */
    S.loading = rpc("eduverse_boss_state").then(function (st) { S.loading = null; take(st); }, function (e) {
      S.loading = null;
      if (e.setup) { S.setup = true; S.setupAt = Date.now(); S.st = null; S.err = ""; } else { S.err = e.message || "Could not reach the boss."; }
    }).then(function () { if (changed()) { fire("ev-boss"); fire("ev-ranks"); } return S.st; });
    return S.loading;
  }
  function loadTop(force) {
    if (!signedIn()) return Promise.resolve(null);
    if (S.topLoading) return S.topLoading;
    if (!force && S.top && Date.now() - S.topAt < FRESH) return Promise.resolve(S.top);
    if (S.setup && Date.now() - S.setupAt < 600000) return Promise.resolve(null);
    S.topLoading = Promise.all([rpc("eduverse_boss_top", { p_limit: 50 }).then(function (t) { if (t && Array.isArray(t.top_players)) { S.top = t; S.topAt = Date.now(); } }, function (e) { if (e.setup) { S.setup = true; S.setupAt = Date.now(); } }), refresh(false)])
      .then(function () { S.topLoading = null; fire("ev-ranks"); return S.top; });
    return S.topLoading;
  }
  function needSquad(st) { return !!(st && rules().squad_needed && !st.squad); }

  /* ------------------------------------------------------------------ the pictures (boss-art.js is fetched only when a boss is shown) ------------------------------------------------------------------ */
  var artP = null, ARTS = [];
  function loadArt() {
    if (window.EVBossArt) return Promise.resolve(window.EVBossArt);
    if (artP) return artP;
    artP = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = "boss-art.js"; sc.onload = function () { if (window.EVBossArt) res(window.EVBossArt); else { artP = null; rej(new Error("art")); } }; sc.onerror = function () { artP = null; rej(new Error("art")); }; document.head.appendChild(sc); });
    return artP;
  }
  /* ---- the 3D picture (boss-3d.js, in a worker of its own). G = the one engine of this visit. */
  var G = null, G_BAD = 0, G_AWAY = 600000;
  function can3d() {
    if (G_BAD >= 2 || window.EV_BOSS_NO3D || location.protocol === "file:") return false;
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || !window.HTMLCanvasElement || !HTMLCanvasElement.prototype.transferControlToOffscreen) return false;
    var n = navigator.connection; return !(n && n.saveData);
  }
  function g3Send(m) { if (G && G.booted) { try { G.worker.postMessage(m); } catch (e) { g3Drop(1); } } }
  /* let the engine go. bad = it failed: two failures (or one that means "this browser cannot") and the visit keeps the still pictures */
  function g3Drop(bad) {
    var g = G; if (!g) return; var h = g.owner; if (h) g3Detach(h);
    clearTimeout(g.away); G = null; G_BAD += bad || 0;
    try { g.worker.terminate(); } catch (e) { }
    Object.keys(g.waits).forEach(function (k) { g.waits[k](null); }); cineFlush(g);
    if (bad && h) h.back2d();
  }
  /* a cutscene that can no longer end by itself (the picture moved or failed) is over */
  function cineFlush(g) { var c = g.cines; g.cines = {}; Object.keys(c).forEach(function (k) { setTimeout(c[k], 0); }); }
  function g3Start() {
    if (G) return G;
    var c = document.createElement("canvas"); c.className = "bsGL"; c.setAttribute("aria-hidden", "true");
    var g = { canvas: c, worker: null, booted: false, owner: null, seq: 0, shown: "", bound: false, away: 0, offs: [], waits: {}, tok: 0, cines: {}, cid: 0 };
    try {
      var off = c.transferControlToOffscreen();
      g.worker = new Worker("boss-3d.js");
      g.worker.onerror = function (e) { try { e.preventDefault(); } catch (x) { } if (G === g) g3Drop(g.booted ? 1 : 2); };
      g.worker.onmessage = function (e) {
        if (G !== g) return; var m = e.data || {};
        if (m.t === "boot") { if (!m.ok) { g3Drop(2); return; } g.booted = true; if (g.owner) g3Bind(g.owner); }
        else if (m.t === "ready") { if (m.seq === g.seq && g.owner) { g.shown = g.owner.key; g.owner.shown3d(false); } }
        else if (m.t === "fail") g3Drop(1);
        else if (m.t === "cue") { var au = AU(); if (au && g.owner) au.cue(g.owner.key, m.cue); }
        else if (m.t === "cineEnd") { var d = g.cines[m.id]; if (d) { delete g.cines[m.id]; d(); } }
        else if (m.t === "info") { var f = g.waits[m.token]; if (f) { delete g.waits[m.token]; f(m.info); } }
      };
      g.worker.postMessage({ t: "init", canvas: off, three: new URL("vendor/three-r128.min.js", document.baseURI).href, flags: { notSoft: !!window.EV_BOSS_NOTSOFT } }, [off]);
    } catch (e) { G_BAD = 2; return null; }
    G = g; return g;
  }
  function g3Bind(h) {
    var g = G; if (!g || !g.booted || g.owner !== h || !h.stage) return;
    var w = h.stage.clientWidth, ht = h.stage.clientHeight; if (!w || !ht) return;          /* not laid out yet: the size watcher calls again */
    g.bound = true;
    g3Send({ t: "bind", seq: ++g.seq, key: h.key, phase: h.st.phase, dead: h.st.dead, hp: h.st.hp, look: h.opts.look || "trophy", reduced: h.still, inset: h.opts.inset, w: w, h: ht, dpr: window.devicePixelRatio || 1, hidden: document.hidden });
    if (h.partying) g3Send({ t: "party", on: true });
  }
  function g3Attach(h) {
    var g = g3Start(); if (!g || !h.canvas.isConnected) return;
    if (g.owner && g.owner !== h) { var old = g.owner; g3Detach(old); old.back2d(); }
    clearTimeout(g.away);
    var warm = g.shown === h.key, stage = h.canvas.parentNode, seen = true;
    g.owner = h; g.bound = false; h.g3 = true; h.stage = stage; stage.insertBefore(g.canvas, h.canvas.nextSibling);
    g.canvas.classList.toggle("bsGLon", warm); if (warm) h.shown3d(true);
    function vis() { g3Send({ t: "vis", visible: seen && stage.isConnected, hidden: document.hidden }); }
    function size() { if (G !== g || g.owner !== h) return; if (!g.bound) { g3Bind(h); return; } var w = stage.clientWidth, ht = stage.clientHeight; if (w && ht) g3Send({ t: "size", w: w, h: ht, dpr: window.devicePixelRatio || 1 }); }
    if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; vis(); }); io.observe(stage); g.offs.push(function () { io.disconnect(); }); }
    if (window.ResizeObserver) { var ro = new ResizeObserver(size); ro.observe(stage); g.offs.push(function () { ro.disconnect(); }); }
    else { window.addEventListener("resize", size); g.offs.push(function () { window.removeEventListener("resize", size); }); }
    document.addEventListener("visibilitychange", vis); g.offs.push(function () { document.removeEventListener("visibilitychange", vis); });
    g3Bind(h);
  }
  /* the picture leaves this place: the engine keeps everything and draws nothing */
  function g3Detach(h) {
    var g = G; if (!g || g.owner !== h) return;
    g3Send({ t: "unbind" }); g.seq++; g.bound = false; g.owner = null; h.g3 = false; cineFlush(g);
    g.offs.forEach(function (f) { try { f(); } catch (e) { } }); g.offs = [];
    if (g.canvas.parentNode) g.canvas.parentNode.removeChild(g.canvas);
    clearTimeout(g.away); g.away = setTimeout(function () { if (G === g && !g.owner) g3Drop(0); }, G_AWAY);
  }
  /* draws a boss into a canvas. Returns a small handle at once; the still picture appears when the art file has arrived,
     and with opts.three the 3D picture fades in over it when it is ready. Every call goes to whichever is showing. */
  function art(canvas, key, opts) {
    opts = opts || {};
    var h = { api: null, gone: false, q: [], key: key, canvas: canvas, opts: opts, stage: null, g3: false, on3: false, still: !!opts.still, partying: false, later: 0, swap: 0, loading: false, mounted: false, waiting: null,
      st: { phase: opts.phase || 1, dead: !!opts.dead, hp: opts.hp == null ? 1 : opts.hp } };
    function two(fn, a) { if (h.api) { if (typeof h.api[fn] === "function") h.api[fn].apply(h.api, a); } else if (!h.on3) h.q.push([fn, a]); }
    function start2d() {
      if (h.api || h.loading || h.gone) return; h.loading = true;
      loadArt().then(function (A) {
        h.loading = false;
        if (h.gone || !canvas.isConnected) { h.stop(); return; }
        if (h.on3) return;
        var o = {}, k; for (k in opts) o[k] = opts[k]; o.phase = h.st.phase; o.dead = h.st.dead; if (h.mounted) o.intro = false;
        h.api = A.mount(canvas, key, o); h.mounted = true;
        h.q.forEach(function (c) { if (typeof h.api[c[0]] === "function") h.api[c[0]].apply(h.api, c[1]); }); h.q = [];
      }, function () { h.loading = false; canvas.classList.add("bsNoArt"); });
    }
    h.set = function (o) { if (o.phase) h.st.phase = o.phase; if (o.dead != null) h.st.dead = !!o.dead; if (o.hp != null) h.st.hp = o.hp; two("set", [o]); if (h.g3) g3Send({ t: "set", phase: o.phase, dead: o.dead, hp: o.hp }); };
    h.hit = function (k, x, y, combo) { two("hit", [k, x, y, combo]); if (h.g3) g3Send({ t: "hit", k: k, combo: combo }); };
    h.attack = function () { two("attack", []); if (h.g3) g3Send({ t: "attack" }); };
    h.surge = function () { two("surge", []); if (h.g3) g3Send({ t: "surge" }); };
    h.defeat = function () { h.st.dead = true; two("defeat", []); if (h.g3) g3Send({ t: "defeat" }); };
    /* call yes() as soon as the 3D picture is showing, or no() if it is not there within ms (or never will be) */
    h.when3d = function (ms, yes, no) {
      if (h.gone) return; if (h.on3) { yes(); return; }
      if (!opts.three || h.still || !can3d()) { no(); return; }
      var done = false, t = setTimeout(function () { if (!done) { done = true; h.waiting = null; no(); } }, ms);
      h.waiting = function () { if (!done) { done = true; clearTimeout(t); h.waiting = null; yes(); } };
    };
    /* play a cutscene in the 3D picture. false = there is no 3D picture to play it in */
    h.cine = function (kind, short, done) {
      if (h.gone || h.still || !h.on3 || !G || G.owner !== h) return false;
      var id = ++G.cid; G.cines[id] = done; if (kind === "fall") h.st.dead = true;
      var ht = h.stage ? h.stage.clientHeight : 0;          /* the words of the scene sit at the bottom: the creature stays above them */
      g3Send({ t: "cine", kind: kind, short: !!short, id: id, inset: { top: 0, bottom: Math.round(ht * (kind === "intro" ? .3 : .17)) } }); return true;
    };
    h.skip = function () { if (h.g3) g3Send({ t: "skip" }); };
    h.talk = function (dur) { if (h.g3) g3Send({ t: "talk", dur: dur }); };
    h.party = function (on) { h.partying = on !== false; two("party", [on]); if (h.g3) g3Send({ t: "party", on: h.partying }); };
    /* the 3D picture has been drawn: fade it in, then drop the still one */
    h.shown3d = function (now) {
      if (h.gone || !G || G.owner !== h) return; h.on3 = true; h.q = []; G.canvas.classList.add("bsGLon");
      clearTimeout(h.swap); var rest = function () { if (h.gone || !h.on3) return; canvas.style.visibility = "hidden"; if (h.api) { h.api.stop(); h.api = null; } };
      if (now) rest(); else h.swap = setTimeout(rest, 750);
      if (h.waiting) h.waiting();
    };
    h.back2d = function () { clearTimeout(h.swap); h.g3 = false; h.on3 = false; if (h.gone) return; canvas.style.visibility = ""; if (h.api) { h.api.stop(); h.api = null; } start2d(); };
    h.stop = function () { h.gone = true; clearTimeout(h.later); clearTimeout(h.swap); if (h.api) { h.api.stop(); h.api = null; } g3Detach(h); var i = ARTS.indexOf(h); if (i >= 0) ARTS.splice(i, 1); };
    ARTS.push(h);
    if (opts.three && can3d()) {
      if (G && G.booted && G.shown === key && canvas.isConnected) g3Attach(h);        /* the engine has this boss already: at once */
      else {
        start2d();
        h.later = setTimeout(function () {                                              /* the page first; the 3D in a spare moment */
          var go = function () { if (!h.gone && canvas.isConnected) g3Attach(h); };
          if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 700 }); else go();
        }, G ? 20 : 260);
      }
    } else start2d();
    return h;
  }
  /* the small still pictures (the Arena card, the row of twelve): any <canvas data-bs-art="key"> that is not painted yet */
  function paintMinis() {
    var list = [].slice.call(document.querySelectorAll("canvas[data-bs-art]:not([data-bs-on])")); if (!list.length) return;
    list.forEach(function (c) { c.setAttribute("data-bs-on", "1"); });
    loadArt().then(function (A) {
      var i = 0;
      (function next() {
        var t0 = performance.now();
        while (i < list.length && performance.now() - t0 < 8) paint(A, list[i++]);
        if (i < list.length) setTimeout(next, 0);
      })();
    }, function () { list.forEach(function (c) { c.removeAttribute("data-bs-on"); }); });
    function paint(A, c) { if (!c.isConnected || !BOSS[c.getAttribute("data-bs-art")]) return; try { A.mount(c, c.getAttribute("data-bs-art"), { still: true, small: true, phase: +c.getAttribute("data-bs-phase") || 1, dead: c.getAttribute("data-bs-dead") === "1" }); } catch (e) { if (window.console) console.error(e); } }
  }
  function minisSoon() { setTimeout(paintMinis, 0); setTimeout(paintMinis, 200); }

  /* ------------------------------------------------------------------ the sound & effects panel ------------------------------------------------------------------
     One small panel, opened from the fight, the boss page and the victory screen: master / music /
     effects volumes, a mute, and the calm switch for reduced effects. Saved on the device. */
  var SND = null;
  function sndClose() { if (!SND) return; try { SND.remove(); } catch (e) { } SND = null; document.removeEventListener("click", sndOut, true); }
  function sndOut(e) { if (SND && !e.target.closest("#bsSndP") && !e.target.closest("#bsSnd") && !e.target.closest("#bsSndBtn") && !e.target.closest("#bsSndV")) sndClose(); }
  function sndBtn() { var a = AU(), on = a ? !a.muted() : true; return '<button type="button" class="bsSndBtn" id="bsSnd" aria-label="Sound and effects settings" aria-haspopup="dialog">' + (on ? "\uD83D\uDD0A" : "\uD83D\uDD07") + "</button>"; }
  function sndPanel(host) {
    var a = AU(); if (!a) return;
    if (SND) { sndClose(); return; }
    var s = a.settings(), b = store();
    var d = document.createElement("div"); d.id = "bsSndP"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Sound and effects");
    d.innerHTML = '<div class="bsSndIn"><h3>Sound &amp; effects</h3>' +
      '<label class="bsSndR">Master volume<input type="range" id="bsSvM" min="0" max="100" value="' + Math.round(s.master * 100) + '" aria-label="Master volume"></label>' +
      '<label class="bsSndR">Music<input type="range" id="bsSvMu" min="0" max="100" value="' + Math.round(s.music * 100) + '" aria-label="Music volume"></label>' +
      '<label class="bsSndR">Sound effects<input type="range" id="bsSvFx" min="0" max="100" value="' + Math.round(s.sfx * 100) + '" aria-label="Sound effects volume"></label>' +
      '<div class="bsRow2"><button class="btn sm" type="button" id="bsSMute">' + (s.mute ? "\uD83D\uDD07 Muted" : "\uD83D\uDD0A Sound on") + '</button>' +
      '<label class="bsSndCalm"><input type="checkbox" id="bsSCalm"' + (b.calm ? " checked" : "") + "> Reduced effects</label></div>" +
      '<p class="small muted" style="margin:0">Saved on this device. Reduced effects calms the motion and the flashes.</p></div>';
    (host || document.body).appendChild(d); SND = d;
    d.addEventListener("input", function (e) {
      var a2 = AU(); if (!a2) return;
      if (e.target.id === "bsSvM") a2.setVol("master", e.target.value / 100);
      else if (e.target.id === "bsSvMu") a2.setVol("music", e.target.value / 100);
      else if (e.target.id === "bsSvFx") { a2.setVol("sfx", e.target.value / 100); a2.sfx("hit"); }
      else if (e.target.id === "bsSCalm") { store().calm = e.target.checked ? 1 : 0; save(); }
    });
    d.addEventListener("click", function (e) {
      if (e.target.closest("#bsSMute")) { var a2 = AU(); if (a2) { a2.setMute(!a2.muted()); e.target.textContent = a2.muted() ? "\uD83D\uDD07 Muted" : "\uD83D\uDD0A Sound on"; } }
    });
    setTimeout(function () { document.addEventListener("click", sndOut, true); }, 0);
  }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS = [
    ".bsPage .btn{white-space:normal;text-align:center;line-height:1.25}.bsPage .btn.sm,.bsMiniCard .btn.sm,.bsRk .btn.sm{min-height:40px;padding:0 16px;font-size:.84rem}.bsPage .btn:focus-visible,.bsMiniCard .btn:focus-visible,.bsRk .btn:focus-visible,.bsPage summary:focus-visible,.bsWho:focus-visible,.bsMix a:focus-visible{outline:2px solid var(--gold);outline-offset:2px}",
    ".bsPage .muted,.bsMiniCard .muted,.bsRk .muted{color:#a9b0b8}.bsPage .small{font-size:.84rem}",
    /* the boss and its stage */
    ".bsHero{--bsC:#f0b429;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);padding:0;overflow:hidden;border-color:var(--rim2);background:linear-gradient(180deg,#0d1118,#080a0e);box-shadow:0 18px 60px -30px var(--bsC)}",
    ".bsStage{position:relative;min-height:460px;background:#05070a;overflow:hidden}",
    ".bsStage::after{content:\"\";position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 95% at 50% 42%,rgba(0,0,0,0) 52%,rgba(0,0,0,.62) 100%)}",
    ".bsStage canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}.bsNoArt{opacity:0}.bsStage canvas.bsGL,.bsArena canvas.bsGL{opacity:0;transition:opacity .7s ease}.bsStage canvas.bsGL.bsGLon,.bsArena canvas.bsGL.bsGLon{opacity:1}",
    /* what the enemy does, and how to beat it */
    ".bsKnow{--bsC:#f0b429;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px 24px;border-left:3px solid var(--bsC)}.bsKnow p{margin:0;line-height:1.55;overflow-wrap:anywhere}.bsKnow h3{margin:0 0 4px;font-size:.7rem;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:var(--bsC)}.bsKnow .btn{margin-top:10px}.bsKnow .bsThreat{grid-column:1/-1;border-top:1px solid var(--rim);padding-top:10px;color:#b9c0c8;font-size:.86rem}@media(max-width:620px){.bsKnow{grid-template-columns:minmax(0,1fr)}}",
    ".bsIn0 canvas:not(.bsGL){animation:bsIn0 .7s cubic-bezier(.2,.8,.2,1) both}@keyframes bsIn0{0%{opacity:0;transform:scale(1.08)}100%{opacity:1;transform:none}}",
    ".bsTags{position:absolute;left:14px;right:14px;top:14px;z-index:2;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;pointer-events:none}.bsTags .pill{background:rgba(3,4,5,.78);color:var(--ivory);border-color:var(--rim2);font-size:.72rem;padding:5px 11px;font-weight:700}",
    ".bsTags .pill.bsP2{border-color:#f0b429;color:#ffd98a}.bsTags .pill.bsP3{position:relative;border-color:#ff6b6b;color:#ffb3b3}.bsTags .pill.bsP3::after,#bsAttack:not([disabled])::after{content:\"\";position:absolute;inset:-2px;border-radius:inherit;border:2px solid #ff6b6b;opacity:0;pointer-events:none;animation:bsRing 1.6s ease-out infinite;will-change:transform,opacity}@keyframes bsRing{0%{opacity:.7;transform:scale(1)}70%,100%{opacity:0;transform:scale(1.14,1.5)}}",
    ".bsPlate{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:44px 18px 14px;text-align:center;pointer-events:none;background:linear-gradient(180deg,rgba(3,4,5,0),rgba(3,4,5,.9) 62%)}.bsPlate span{display:block;font-size:.66rem;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--bsC)}.bsPlate b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.25rem,3.6vw,1.9rem);line-height:1.12;color:#fff;text-shadow:0 2px 14px #000}",
    ".bsBanner{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:40px 18px 16px;text-align:center;background:linear-gradient(180deg,rgba(3,4,5,0),rgba(3,4,5,.94) 50%)}.bsBanner i{display:block;font-style:normal;font-size:1.7rem;line-height:1}.bsBanner b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.7rem,5vw,2.6rem);letter-spacing:.1em;line-height:1.1;color:var(--gold);text-shadow:0 0 26px rgba(240,180,41,.55)}.bsBanner span{display:block;color:#d6dbe0;font-size:.88rem;margin-top:4px}",
    ".bsSide{padding:24px;display:grid;gap:14px;align-content:center;min-width:0}",
    ".bsHpTop{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.bsHpTop b{font-family:var(--display);font-weight:800;font-size:1.7rem;line-height:1.1;font-variant-numeric:tabular-nums}.bsHpTop span{color:#a9b0b8;font-size:.84rem}",
    /* the health bar: the bright part is the health, the pale part behind it is the hit that has just landed */
    ".bsHp{position:relative;height:22px;border-radius:99px;background:#0a0d11;border:1px solid var(--rim2);overflow:hidden;box-shadow:inset 0 2px 6px rgba(0,0,0,.7)}",
    ".bsHp s{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:#fff;opacity:.6;text-decoration:none;transition:width .9s ease-out .3s}",
    ".bsHp i{position:absolute;left:0;top:0;bottom:0;display:block;border-radius:99px;background:linear-gradient(90deg,#17b890,#8be36b);transition:width .35s ease-out;overflow:hidden}",
    ".bsHp i::after{content:\"\";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.38),rgba(255,255,255,0) 58%)}",
    ".bsHp i::before{content:\"\";position:absolute;top:0;bottom:0;left:0;width:60px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.5),rgba(255,255,255,0));transform:translateX(-80px);animation:bsShine 3.2s ease-in-out infinite}@keyframes bsShine{0%,55%{transform:translateX(-80px)}100%{transform:translateX(900px)}}",
    ".bsHp.bsH2 i{background:linear-gradient(90deg,#f0802b,#f0b429)}.bsHp.bsH3 i{background:linear-gradient(90deg,#d83a3f,#ff7a59)}",
    ".bsHp u{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:rgba(255,255,255,.85);text-decoration:none;z-index:2}.bsHp.bsDown i,.bsHp.bsDown s{background:#3a424c}.bsHp.bsDown i::before{display:none}",
    ".bsHit .bsHp{animation:bsHpHit .32s linear}@keyframes bsHpHit{0%,100%{transform:none}25%{transform:translate(-3px,1px)}50%{transform:translate(3px,-1px)}75%{transform:translate(-2px,0)}}",
    ".bsMarks{position:relative;height:1.2em;font-size:.72rem;color:#a9b0b8;margin-top:4px}.bsMarks span{position:absolute;transform:translateX(-50%);white-space:nowrap}",
    ".bsShield{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;border-radius:12px;border:1px solid var(--tealline);background:var(--tealsoft);font-size:.86rem;line-height:1.5}.bsShield b{color:var(--teal)}",
    ".bsNeed{display:grid;gap:4px;padding:12px 14px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft);font-size:.88rem;line-height:1.5}.bsNeed b{font-family:var(--display);font-size:1.08rem;color:var(--gold)}.bsNeed span{color:#d6dbe0}",
    ".bsCta{display:grid;gap:10px}.bsCta .btn.gold{min-height:56px;font-size:1.04rem;font-weight:800}#bsAttack:not([disabled]){position:relative;overflow:visible}#bsAttack:not([disabled])::after{border-color:var(--gold);animation-duration:2.2s;animation-name:bsRing2}@keyframes bsRing2{0%{opacity:.75;transform:scale(1)}70%,100%{opacity:0;transform:scale(1.05,1.4)}}",
    ".bsRow2{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.bsMsg{margin:0;font-size:.86rem;min-height:1.3em;color:#c9cfd6}.bsMsg:empty{min-height:0}.bsMsg.bsBad{color:var(--bad)}",
    ".bsMix{margin:0;font-size:.82rem;line-height:1.5;color:#b9c0c8}.bsMix b{color:var(--ivory)}.bsMix a{color:var(--gold);font-weight:700;text-underline-offset:3px;display:inline-block;padding:9px 0}",
    ".bsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}.bsGrid>.card{align-content:start}.bsOne{margin-top:14px}",
    ".bsNums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.bsNum{padding:12px 10px;border-radius:12px;border:1px solid var(--rim);background:var(--deck2);min-width:0}.bsNum b{display:block;font-family:var(--display);font-weight:800;font-size:1.35rem;line-height:1.15;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}.bsNum span{display:block;font-size:.72rem;color:#a9b0b8;line-height:1.3}",
    ".bsLine{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:9px 12px;border-radius:12px;border:1px solid var(--rim);min-height:48px}.bsLine.bsMe{border-color:var(--goldline);background:var(--goldsoft)}.bsLine .bsPos{font-family:var(--display);font-weight:800;min-width:1.6em;text-align:center;color:#a9b0b8}.bsLine.bsMe .bsPos{color:var(--gold)}",
    ".bsLine .bsNm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}.bsLine .bsNm small{font-weight:500;color:#a9b0b8;font-size:.78rem;margin-left:6px}.bsLine .bsD{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}.bsLine .bsD small{font-weight:500;color:#a9b0b8;font-size:.72rem;margin-left:4px}",
    ".bsWho{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left;min-height:40px;min-width:40px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;text-decoration:underline;text-decoration-color:var(--rim2);text-underline-offset:3px}",
    ".bsList{display:grid;gap:6px}.bsEmpty{margin:0;color:#a9b0b8;font-size:.88rem;line-height:1.55}",
    ".bsBadges{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}.bsBadge{display:grid;gap:4px;justify-items:center;text-align:center;padding:16px 10px;border-radius:14px;border:1px dashed var(--rim2);background:var(--deck2);min-width:0}.bsBadge .e{font-size:1.9rem;line-height:1;filter:grayscale(1);opacity:.55}.bsBadge b{font-family:var(--display);font-size:.98rem}.bsBadge span{font-size:.76rem;color:#a9b0b8;line-height:1.4}.bsBadge i{font-style:normal;font-size:.68rem;font-weight:800;letter-spacing:.1em;color:#a9b0b8}",
    ".bsBadge.on{border-style:solid;border-color:var(--goldline);background:var(--goldsoft)}.bsBadge.on .e{filter:none;opacity:1}.bsBadge.on i{color:var(--gold)}.bsBadge.on span{color:#d6dbe0}",
    ".bsHow{margin:0;padding-left:1.2em;color:#c9cfd6;font-size:.9rem;line-height:1.7}.bsPage details>summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:700;list-style:none}.bsPage details>summary::-webkit-details-marker{display:none}.bsPage details>summary::after{content:\"\\25BE\";margin-left:8px;color:#a9b0b8}.bsPage details[open]>summary::after{content:\"\\25B4\"}",
    ".bsRes{border-color:var(--goldline);scroll-margin-top:96px}.bsRes:focus{outline:none}.bsBig{font-family:var(--display);font-weight:800;font-size:clamp(2.4rem,8vw,3.6rem);line-height:1;color:var(--gold);font-variant-numeric:tabular-nums}",
    ".bsRev{display:grid;gap:6px;padding:12px 14px;border-radius:12px;border:1px solid var(--rim);font-size:.9rem;line-height:1.5;overflow-wrap:anywhere;min-width:0}.bsRev p{margin:0}.bsRev .bsMine{color:#a9b0b8}.bsRev .bsPills{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.bsRev .pill{font-size:.72rem}",
    /* the month that has just ended */
    ".bsOver{display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;align-items:center}.bsOver.bsOverNew{border-color:var(--goldline);background:radial-gradient(520px 220px at 0% 0%,rgba(240,180,41,.14),transparent 70%),var(--deck)}",
    ".bsOverArt{position:relative;width:150px;height:150px;border-radius:16px;overflow:hidden;background:#05070a}.bsOverArt canvas{width:150px;height:150px;display:block}.bsStamp{position:absolute;left:50%;bottom:10px;transform:translateX(-50%) rotate(-7deg);padding:3px 10px;border-radius:8px;border:2px solid currentColor;font-family:var(--display);font-weight:800;font-size:.8rem;letter-spacing:.12em;white-space:nowrap;background:rgba(3,4,5,.82)}.bsStamp.ok{color:#5ee39a}.bsStamp.no{color:#ffb3b3}",
    ".bsOverT{display:grid;gap:8px;min-width:0}.bsOverT h3{font-size:1.3rem;line-height:1.15}.bsOverT p{margin:0}",
    ".bsFootIn>div:first-child{grid-row:1/span 2;align-self:stretch;display:flex}.bsFootIn textarea{height:100%;min-height:84px}.bsFootIn>#bsGo{grid-column:2;grid-row:1;justify-content:center;min-height:42px}.bsFootIn>.bsOptBtn{grid-column:2;grid-row:2;min-height:42px;justify-content:center;white-space:nowrap}.bsOpts{display:grid;gap:8px}.bsOpts p{margin:0}" +
    "#bsRoot.bsChoosing .bsArena{flex:0 0 auto;height:clamp(84px,18vh,170px);min-height:0}#bsRoot.bsChoosing .bsOptA{min-height:44px;padding:8px 10px;font-size:.92rem;line-height:1.4}" +
    ".bsOptA{display:flex;gap:10px;align-items:flex-start;text-align:left;min-height:48px;padding:10px 12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:inherit;cursor:pointer}.bsOptA span{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--rim2);font-size:.8rem}.bsOptA b{font-weight:500;overflow-wrap:anywhere}" +
    ".bsOptA.bsRight{border-color:var(--ok);box-shadow:0 0 0 1px var(--ok)}.bsOptA.bsWrong{border-color:var(--bad);box-shadow:0 0 0 1px var(--bad)}" +
    "@media(max-width:860px){.bsHero{grid-template-columns:minmax(0,1fr)}.bsStage{min-height:340px}.bsSide{padding:18px}.bsGrid{grid-template-columns:minmax(0,1fr)}.bsBadges{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media(max-width:520px){.bsOver{grid-template-columns:96px minmax(0,1fr);gap:12px;align-items:start}.bsOverArt,.bsOverArt canvas{width:96px;height:96px}.bsStamp{font-size:.62rem;bottom:6px;padding:2px 6px}}",
    "@media(max-width:420px){.bsNums{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    /* the compact card for the Arena page, and the Ranks tabs */
    ".bsMiniCard{display:grid;grid-template-columns:112px minmax(0,1fr);gap:16px;align-items:center}.bsMiniCard canvas{width:112px;height:112px;border-radius:14px;background:#05070a;display:block}.bsMiniCard h3{font-size:1.25rem;line-height:1.15}.bsMiniCard .bsMiniT{display:grid;gap:8px;min-width:0}.bsMiniCard .bsHp{height:12px}.bsMiniCard p{margin:0}",
    "@media(max-width:420px){.bsMiniCard{grid-template-columns:84px minmax(0,1fr);gap:12px}.bsMiniCard canvas{width:84px;height:84px}}",
    ".bsRk{display:grid;gap:12px;min-width:0}.bsRkHead{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.bsRkHead h3{font-size:1.2rem}",
    /* the fight */
    "body.bsOpen{overflow:hidden}body.bsOpen #voiceAsk,body.bsOpen #voiceFloat,body.bsOpen #voiceBubble{display:none!important}",
    "#bsRoot:focus{outline:none}#bsRoot{--bsC:#f0b429;position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;z-index:9990;background:var(--void);color:var(--ivory);display:flex;flex-direction:column;font-family:var(--body)}",
    ".bsTop{padding:10px 14px;border-bottom:1px solid var(--rim2);background:var(--deck);flex:none}.bsTopIn{max-width:760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:7px}",
    ".bsHead{display:flex;align-items:center;gap:10px}.bsHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--display);font-size:1.02rem}.bsHead .pill{flex:none}",
    ".bsHead button{font:inherit;font-size:.84rem;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);cursor:pointer;flex:none}.bsHead button:focus-visible,#bsGo:focus-visible,.bsEnd .btn:focus-visible,.bsAskIn .btn:focus-visible{outline:2px solid var(--gold);outline-offset:2px}",
    ".bsHpRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;font-size:.8rem;color:#b9c0c8;font-variant-numeric:tabular-nums}.bsTop .bsHp{height:16px}",
    ".bsArena{position:relative;flex:none;height:clamp(170px,38vh,400px);background:#05070a;overflow:hidden;border-bottom:1px solid var(--rim)}.bsArena canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}",
    ".bsArena::after{content:\"\";position:absolute;inset:0;pointer-events:none;background:radial-gradient(110% 100% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.6) 100%)}",
    ".bsChip{position:absolute;bottom:10px;z-index:3;padding:6px 12px;border-radius:999px;background:rgba(3,4,5,.8);border:1px solid var(--rim2);font-size:.8rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.bsChip b{color:var(--gold)}.bsChip.bsL{left:10px}.bsChip.bsR{right:10px}.bsChip.bsHot{border-color:var(--gold);background:rgba(46,30,0,.9);box-shadow:0 0 18px rgba(240,180,41,.45)}.bsChip.bsPop{animation:bsPop .34s cubic-bezier(.2,.9,.3,1.4)}@keyframes bsPop{0%{transform:scale(1)}45%{transform:scale(1.22)}100%{transform:scale(1)}}",
    ".bsFloat{position:absolute;left:50%;top:30%;z-index:3;transform:translate(-50%,0);font-family:var(--display);font-weight:800;font-size:clamp(1.9rem,8vw,3.1rem);line-height:1;color:var(--gold);text-shadow:0 2px 0 #000,0 0 8px #000,0 0 22px rgba(240,180,41,.7);pointer-events:none;white-space:nowrap;text-align:center;will-change:transform,opacity;animation:bsRise 1.05s cubic-bezier(.2,.8,.2,1) forwards}.bsFloat small{display:block;font-family:var(--body);font-size:.82rem;font-weight:800;color:#fff;text-align:center;letter-spacing:.06em;text-transform:uppercase;text-shadow:0 1px 0 #000,0 0 6px #000,0 0 10px #000;margin-top:4px}",
    ".bsFloat.bsMiss{color:#ff7b7b;text-shadow:0 2px 0 #000,0 0 8px #000,0 0 22px rgba(255,107,107,.7)}.bsFloat.bsHalf{color:#ffd98a}.bsFloat.bsCrit{color:#fff3c4;font-size:clamp(2.2rem,9.5vw,3.7rem);text-shadow:0 2px 0 #000,0 0 10px #000,0 0 30px rgba(255,200,60,.95)}",
    /* the boss talks: a speech bubble over the arena, bottom left */
    ".bsSpeak{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:7;width:max-content;max-width:min(560px,88%);padding:8px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.08);background:rgba(3,4,5,.8);box-shadow:0 10px 30px -10px #000;animation:bsSpeakIn .25s ease-out both;pointer-events:none;text-align:center}.bsSpeak b{display:block;font-size:.6rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--bsC,#f0b429);margin-bottom:2px}.bsSpeak span{display:block;font-size:.88rem;font-weight:600;line-height:1.35;color:var(--ivory)}@keyframes bsSpeakIn{0%{opacity:0;transform:translate(-50%,8px)}100%{opacity:1;transform:translate(-50%,0)}}@media(prefers-reduced-motion:reduce){.bsSpeak{animation:none}}",
    "#bsRoot.bsOutro .bsSpeak{bottom:calc(env(safe-area-inset-bottom,0px) + 138px)}",          /* above the ending's big title, which fills the bottom on a phone */
    /* the letterbox bars: on while a film scene plays */
    "#bsRoot.bsMovie::before,#bsRoot.bsMovie::after{content:\"\";position:absolute;left:0;right:0;height:9vh;background:#000;z-index:6;pointer-events:none}",
    "#bsRoot.bsMovie::before{top:0}#bsRoot.bsMovie::after{bottom:0}",
    "@keyframes bsRise{0%{opacity:0;transform:translate(-50%,22px) scale(.5) rotate(var(--bsTilt,0deg))}16%{opacity:1;transform:translate(-50%,0) scale(1.2) rotate(var(--bsTilt,0deg))}30%{transform:translate(-50%,-4px) scale(1) rotate(var(--bsTilt,0deg))}100%{opacity:0;transform:translate(-50%,-60px) scale(1) rotate(var(--bsTilt,0deg))}}",
    ".bsVig{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at center,rgba(229,72,77,0) 40%,rgba(229,72,77,.78) 100%);opacity:0;will-change:opacity}.bsVig.on{animation:bsVig .75s ease-out}@keyframes bsVig{0%{opacity:1}100%{opacity:0}}",
    ".bsGlow{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at center,rgba(255,236,170,.5),rgba(255,236,170,0) 62%);opacity:0;will-change:opacity}.bsGlow.on{animation:bsVig .42s ease-out}",
    ".bsCry{position:absolute;left:0;right:0;top:50%;z-index:7;transform:translateY(-50%);padding:10px 0;text-align:center;pointer-events:none;background:linear-gradient(90deg,rgba(229,72,77,0),rgba(229,72,77,.82) 22%,rgba(229,72,77,.82) 78%,rgba(229,72,77,0));animation:bsCry 1.7s cubic-bezier(.2,.8,.2,1) forwards;will-change:transform,opacity}.bsCry b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.6rem,7vw,2.6rem);letter-spacing:.14em;line-height:1;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.6)}.bsCry span{display:block;font-size:.74rem;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#ffe1e1;margin-top:3px}",
    "@keyframes bsCry{0%{opacity:0;transform:translateY(-50%) scaleX(.2)}14%{opacity:1;transform:translateY(-50%) scaleX(1.04)}22%{transform:translateY(-50%) scaleX(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-50%) scaleX(1)}}",
    "#bsRoot.bsShake .bsMain{animation:bsShake .38s linear;will-change:transform}@keyframes bsShake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}",
    ".bsMain{flex:1;min-height:0;overflow:auto;padding:12px 14px;display:flex;justify-content:center}.bsIn{width:100%;max-width:760px;display:grid;gap:10px;align-content:start}",
    ".bsHud{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;font-size:.84rem;color:#b9c0c8}.bsHud b{color:var(--gold)}.bsHud .bsSecs{font-variant-numeric:tabular-nums;font-weight:800;color:var(--ivory);min-width:2.6em;text-align:right}.bsHud .bsSecs.bsLow{color:var(--bad)}",
    ".bsPips{display:flex;gap:5px;justify-content:center;min-width:0}.bsPips i{width:100%;max-width:26px;height:6px;border-radius:99px;background:var(--deck3);border:1px solid var(--rim2)}.bsPips i.bsPg{background:var(--ok);border-color:var(--ok)}.bsPips i.bsPp{background:#ffd98a;border-color:#ffd98a}.bsPips i.bsPm{background:var(--bad);border-color:var(--bad)}.bsPips i.bsPc{border-color:var(--gold);background:rgba(240,180,41,.35)}",
    ".bsTime{height:8px;border-radius:99px;background:var(--deck3);overflow:hidden}.bsTime i{display:block;height:100%;width:100%;border-radius:99px;background:var(--teal)}.bsTime.bsMid i{background:var(--gold)}.bsTime.bsLow i{background:var(--bad)}",
    ".bsQCard{background:var(--deck2);border:1px solid var(--rim2);border-left:4px solid var(--bsC);border-radius:16px;padding:14px 16px;animation:bsQIn .28s ease-out both}@keyframes bsQIn{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:none}}.bsTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold);margin:0 0 6px;font-weight:700}.bsQ{font-size:1.15rem;line-height:1.45;margin:0;overflow-wrap:anywhere}",
    ".bsLast{margin:0;font-size:.88rem;font-weight:600;min-height:1.4em}.bsLast.bsG{color:var(--ok)}.bsLast.bsP{color:#ffd98a}.bsLast.bsM{color:var(--bad)}",
    ".bsFoot{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--rim2);background:var(--deck);flex:none}.bsFootIn{max-width:760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end}",
    "#bsA{width:100%;box-sizing:border-box;min-height:52px;max-height:120px;font:500 16px/1.4 var(--body);padding:12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);resize:none}#bsA:focus{outline:2px solid var(--gold);outline-offset:1px}#bsGo{min-height:52px;min-width:88px}",
    ".bsCount{display:grid;gap:8px;justify-items:center;text-align:center;align-content:center;min-height:30vh}.bsCount p{margin:0;color:#b9c0c8;max-width:48ch}",
    ".bsCount .bsK{font-size:.7rem;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--bsC);animation:bsQIn .4s ease-out both}.bsCount h2{font-size:clamp(1.5rem,6vw,2.4rem);line-height:1.1;animation:bsName .6s cubic-bezier(.2,.8,.2,1) both}@keyframes bsName{0%{opacity:0;transform:scale(1.35,1.15)}100%{opacity:1;transform:none}}.bsTag{margin:0;color:var(--bsC);font-weight:600;font-size:1rem;line-height:1.4;text-shadow:0 1px 8px #000}",
    ".bsCount .bsNumBig{font-family:var(--display);font-weight:800;font-size:clamp(3.6rem,20vw,6.4rem);line-height:1;color:var(--gold);text-shadow:0 0 34px rgba(240,180,41,.5)}.bsNumBig.bsTick{animation:bsTick .5s cubic-bezier(.2,.9,.3,1.3)}@keyframes bsTick{0%{transform:scale(1.7);opacity:.2}100%{transform:scale(1);opacity:1}}",
    ".bsEnd{display:grid;gap:12px;justify-items:center;text-align:center;align-content:center;min-height:30vh}.bsEnd p{margin:0;color:#c9cfd6;max-width:46ch}.bsEnd .bsRow2{justify-content:center}.bsEnd .bsIc{font-size:2.2rem;line-height:1}.bsEnd .bsBig{animation:bsTick .5s cubic-bezier(.2,.9,.3,1.3)}.bsEnd.bsWin h2{color:var(--gold);font-size:clamp(1.7rem,7vw,2.6rem);text-shadow:0 0 26px rgba(240,180,41,.5)}.bsEnd .btn{min-width:160px;min-height:48px}",
    ".bsStats{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.bsStats .pill{font-size:.78rem;padding:6px 12px}",
    /* cutscenes: the arena takes the screen; the words stay, the rest steps back */
    ".bsSkip{position:absolute;right:12px;z-index:30;min-height:44px;min-width:84px;padding:0 20px;border-radius:999px;border:1px solid var(--rim2);background:rgba(3,4,5,.72);color:var(--ivory);font:700 .9rem var(--body);cursor:pointer}.bsSkip[hidden]{display:none}.bsSkip:focus-visible{outline:2px solid var(--gold);outline-offset:2px}",
    "#bsRoot .bsSkip{top:calc(env(safe-area-inset-top,0px) + 108px)}",
    /* the sound & effects button and its panel */
    ".bsSndBtn{position:absolute;left:12px;z-index:30;min-height:44px;min-width:54px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2);background:rgba(3,4,5,.72);color:var(--ivory);font-size:1rem;cursor:pointer}.bsSndBtn:focus-visible{outline:2px solid var(--gold);outline-offset:2px}",
    "#bsRoot .bsSndBtn{top:calc(env(safe-area-inset-top,0px) + 108px)}#bsShow .bsSndBtn{top:calc(env(safe-area-inset-top,0px) + 12px)}",
    "#bsSndP{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:10010;animation:bsQIn .22s ease-out both}",
    ".bsSndIn{display:grid;gap:12px;padding:16px;border-radius:16px;border:1px solid var(--goldline);background:var(--deck);box-shadow:0 30px 80px -20px #000;width:min(320px,calc(100vw - 24px))}",
    ".bsSndIn h3{margin:0;font-size:1.05rem}.bsSndR{display:grid;gap:4px;font-size:.84rem;color:#c9cfd6}.bsSndR input{width:100%;min-height:32px;accent-color:var(--gold)}.bsSndCalm{display:flex;gap:8px;align-items:center;font-size:.88rem;min-height:40px}",
    "@media(max-width:520px){#bsSndP{left:12px;right:12px}.bsSndIn{width:auto}}",
    "#bsRoot.bsCine .bsArena{flex:1;height:auto;min-height:0}#bsRoot.bsCine .bsChip,#bsRoot.bsCine .bsFoot{display:none}#bsRoot.bsCine .bsMain{position:absolute;left:0;right:0;bottom:0;z-index:4;flex:none;overflow:hidden;padding:56px 14px calc(14px + env(safe-area-inset-bottom,0px));background:linear-gradient(180deg,rgba(3,4,5,0),rgba(3,4,5,.82) 55%);pointer-events:none}",
    "#bsRoot.bsCine .bsCount{min-height:0;gap:5px}#bsRoot.bsCine .bsCount h2{font-size:clamp(1.7rem,7vw,3rem);text-shadow:0 3px 18px #000}#bsRoot.bsCine .bsSoft{display:none}#bsRoot.bsCine .bsNumBig{font-size:clamp(2.6rem,12vw,4.4rem);min-height:1em}#bsRoot.bsCine .bsCountTip{border:0;padding:0;max-width:56ch;text-shadow:0 1px 8px #000}#bsRoot.bsOutro .bsMain{display:none}",
    "#bsRoot.bsCine.bsAsking .bsMain{visibility:hidden}#bsRoot.bsAsking .bsSkip{display:none}",
    ".bsFilm{position:absolute;left:0;top:0;right:0;bottom:0;z-index:20;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer}.bsFilm video{display:block;width:100%;height:100%;min-height:0;object-fit:contain}.bsFilmCap{display:none;margin:0;padding:6px 22px;text-align:center;color:#eef3f8}.bsFilmCap b{display:block;font:700 1.05rem var(--body);margin-bottom:6px}.bsFilmCap span{font-size:1.02rem;line-height:1.5}",
    "@media(orientation:portrait) and (max-width:820px){.bsFilm video{height:auto;aspect-ratio:16/9}.bsFilmCap{display:block}}",
    ".bsTitle{position:absolute;left:0;right:0;bottom:6%;z-index:7;text-align:center;padding:0 14px;pointer-events:none;animation:bsName .7s cubic-bezier(.2,.8,.2,1) both}.bsTitle span{display:block;font-size:.72rem;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:var(--bsC,#f0b429);text-shadow:0 1px 8px #000}.bsTitle b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.8rem,7vw,3.4rem);line-height:1.08;color:#fff;text-shadow:0 3px 20px #000,0 0 26px rgba(240,180,41,.35)}",
    /* the victory screen */
    "#bsShow{--bsC:#f0b429;position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;z-index:9990;background:var(--void);color:var(--ivory);display:flex;flex-direction:column;font-family:var(--body)}#bsShow:focus{outline:none}#bsShow .bsSkip{top:calc(env(safe-area-inset-top,0px) + 12px)}",
    ".bsShowStage{position:relative;flex:1;min-height:0;background:#05070a;overflow:hidden}.bsShowStage canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}.bsShowStage canvas.bsGL{opacity:0;transition:opacity .5s ease}.bsShowStage canvas.bsGL.bsGLon{opacity:1}#bsShow.bsDoneCine .bsShowStage{flex:none;height:clamp(180px,38vh,360px);border-bottom:1px solid var(--goldline)}",
    ".bsWinBody{flex:1;min-height:0;overflow:auto;padding:16px 14px calc(20px + env(safe-area-inset-bottom,0px))}.bsWinBody[hidden]{display:none}.bsWinIn{max-width:620px;margin:0 auto;display:grid;gap:10px;animation:bsQIn .3s ease-out both}.bsWinIn h2{font-size:clamp(1.5rem,6vw,2.2rem);line-height:1.1;color:var(--gold)}.bsWinIn h2:focus{outline:none}.bsWinIn h3{font-size:1.3rem;margin:0}.bsWinIn h4{margin:6px 0 0;font-size:.72rem;letter-spacing:.18em;text-transform:uppercase;color:#a9b0b8}.bsWinIn p{margin:0;line-height:1.55;overflow-wrap:anywhere}.bsWinIn a{color:var(--gold);font-weight:700}.bsWinSq{display:flex;gap:14px;align-items:center;padding:14px;border-radius:16px;border:1px solid var(--goldline);background:var(--goldsoft)}.bsWinSq>div{min-width:0}.bsCrest{font-size:2.2rem;line-height:1;flex:none;display:block}.bsWinIn .bsRow2 .btn{min-height:48px;flex:1 1 180px}",
    "@media(max-height:560px){#bsRoot.bsCine .bsCountTip{display:none}}",
    "@media(prefers-reduced-motion:reduce){.bsTitle,.bsWinIn{animation:none}}",
    /* "Leave the fight?" */
    "#bsRoot.bsAsking .bsMain,#bsRoot.bsAsking .bsFoot{visibility:hidden}#bsAsk{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,4,5,.82);overflow:auto}",
    ".bsAskIn{width:100%;max-width:460px;display:grid;gap:12px;padding:22px;border-radius:18px;border:1px solid var(--goldline);background:var(--deck);box-shadow:0 30px 80px -20px #000;animation:bsQIn .22s ease-out both}.bsAskIn h2{font-size:1.5rem;line-height:1.15}.bsAskIn p{margin:0;color:#d6dbe0;font-size:.95rem;line-height:1.55}",
    ".bsAskL{margin:0;padding-left:1.2em;display:grid;gap:6px;color:#d6dbe0;font-size:.95rem;line-height:1.5}.bsAskL b,.bsAskIn p b{color:var(--ivory)}.bsAskClock{padding:9px 12px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck2)}.bsAskClock b{font-variant-numeric:tabular-nums;color:var(--gold)!important}",
    ".bsAskBtns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:4px}.bsAskBtns .btn{min-height:50px;white-space:normal;line-height:1.2}#bsQuit{color:#ffb3b3;border-color:rgba(255,107,107,.45)}@media(max-width:420px){.bsAskBtns{grid-template-columns:minmax(0,1fr)}.bsAskIn{padding:18px}}",
    /* a phone with its keyboard up: the boss gets small so that the question and the answer box both stay on screen */
    "#bsRoot.bsTight .bsArena{height:88px}#bsRoot.bsTight .bsTop{padding:6px 14px}#bsRoot.bsTight .bsMain{padding:8px 14px}#bsRoot.bsTight .bsIn{gap:6px}#bsRoot.bsTight .bsChip{bottom:6px;padding:4px 10px;font-size:.74rem}#bsRoot.bsTight .bsFloat{top:8%;font-size:1.5rem}#bsRoot.bsTight .bsFloat small,#bsRoot.bsTight .bsCry span{display:none}#bsRoot.bsTight .bsCry{padding:4px 0}#bsRoot.bsTight .bsCry b{font-size:1.3rem}",
    "#bsRoot.bsTight .bsLast{font-size:.8rem;min-height:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bsRoot.bsTight .bsQCard{padding:10px 12px}#bsRoot.bsTight .bsQ{font-size:1.05rem}#bsRoot.bsTight .bsFoot{padding-top:8px;padding-bottom:calc(8px + env(safe-area-inset-bottom,0px))}#bsRoot.bsTight .bsCount{min-height:0}#bsRoot.bsTight .bsCount .bsNumBig{font-size:3rem}",
    "@media(prefers-reduced-motion:reduce){.bsFloat{animation:none;opacity:1;top:22%}.bsVig.on{animation:none;opacity:.6}.bsGlow.on{animation:none;opacity:0}#bsRoot.bsShake .bsMain{animation:none}.bsHp i,.bsHp s{transition:none}.bsHp i::before{animation:none;display:none}.bsHit .bsHp{animation:none}.bsCry{animation:none;opacity:1}.bsChip.bsPop,.bsNumBig.bsTick,.bsEnd .bsBig,.bsQCard,.bsCount h2,.bsCount .bsK,.bsAskIn,.bsIn0 canvas{animation:none}.bsGL{transition:none!important}.bsTags .pill.bsP3::after,#bsAttack:not([disabled])::after{animation:none;display:none}}"
  ].join("");
  function css() { if (document.getElementById("bsCss")) return; var s = document.createElement("style"); s.id = "bsCss"; s.textContent = CSS; document.head.appendChild(s); }

  /* ------------------------------------------------------------------ pieces of the page ------------------------------------------------------------------ */
  function pct(left, max) { max = Number(max) || 0; if (max <= 0) return 0; var p = 100 * (Number(left) || 0) / max; return p <= 0 ? 0 : p < 1 ? 1 : p > 99 && p < 100 ? 99 : Math.round(p); }
  function hpClass(p, down) { return "bsHp" + (down ? " bsDown" : p <= 33 ? " bsH3" : p <= 66 ? " bsH2" : ""); }
  function hpBar(p, down, label) {
    return '<div class="' + hpClass(p, down) + '" role="progressbar" aria-label="' + esc(label || "Boss health") + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-valuetext="' + p + ' percent health left"><s style="width:' + p + '%"></s><i style="width:' + p + '%"></i><u style="left:33%"></u><u style="left:66%"></u></div>';
  }
  function who(p) {
    var nm = esc(p.name || "Student");
    if (EV.profile && typeof EV.profile.open === "function" && /^[A-HJ-NP-Z2-9]{8}$/.test(p.handle || "")) return '<button type="button" class="bsWho" data-bs-prof="' + esc(p.handle) + '" aria-label="Open the profile of ' + nm + '">' + nm + "</button>";
    return nm;
  }
  function playerLines(list) {
    return (list || []).map(function (p) { var me = !!p.is_me; return '<div class="bsLine' + (me ? " bsMe" : "") + '" style="grid-template-columns:auto auto minmax(0,1fr) auto"><span class="bsPos">' + (Number(p.pos) || "") + '</span><span class="efAv" style="margin:0 4px" aria-hidden="true"' + (p.handle ? ' data-fh="' + esc(p.handle) + '"' : "") + ">" + esc(String(p.name || "S").charAt(0).toUpperCase()) + '</span><span class="bsNm">' + who(p) + (me ? "<small>you</small>" : "") + '</span><span class="bsD">' + num(p.damage) + "<small>damage</small></span></div>"; }).join("");
  }
  function squadLines(list) {
    return (list || []).map(function (q) { var me = !!q.is_mine; return '<div class="bsLine' + (me ? " bsMe" : "") + '"><span class="bsPos">' + (Number(q.pos) || "") + '</span><span class="bsNm">' + esc(q.name || "A squad") + (me ? "<small>your squad</small>" : "") + '</span><span class="bsD">' + num(q.damage) + "<small>damage</small></span></div>"; }).join("");
  }
  function myBadges() { var b = store().badges; return Array.isArray(b) ? b.filter(function (x) { return x && BADGE[x.badge]; }) : []; }
  /* what each month pays out (server-changes/awards.sql gives these; shown once the server has them) */
  function rewardsHTML() {
    var F = window.EVFrames; if (!F || F.state() !== "ok") return "";
    var year = Math.max(new Date().getUTCFullYear(), 2027), need = num(rules().slayer_min);
    var rows = [["Boss beaten, " + need + "+ damage", "Boss Slayer badge and 20 Knovo credits that never expire"],
      ["Boss beaten, less damage", "50 XP"], ["First hit of the month", "First Blow badge and 100 XP"], ["The hit that beats the boss", "Final Blow badge and 300 XP"],
      ["1st, 2nd and 3rd for damage", "1,000, 600 and 400 XP, each with a " + year + " frame"], ["4th to 10th, " + need + "+ damage", "200 XP"],
      ["Top squad, members with 300+ damage", "200 XP each and the Squad Crown frame for a month"]];
    return '<section class="card stack bsOne" aria-label="Rewards"><div class="hd"><h3>\uD83C\uDF81 What you can win</h3><a class="btn sm ghost" href="#frames">See the frames</a></div><div class="bsList">' +
      rows.map(function (r) { return '<div class="bsLine" style="grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)"><b>' + esc(r[0]) + "</b><span>" + esc(r[1]) + "</span></div>"; }).join("") +
      '</div><p class="small muted" style="margin:0">Places and squad rewards are given when the month ends.</p></section>';
  }
  function badgeTiles() {
    var mine = myBadges();
    return '<div class="bsBadges">' + BADGE_ORDER.map(function (k) {
      var B = BADGE[k], got = mine.filter(function (x) { return x.badge === k; }), first = got[0];
      return '<div class="bsBadge' + (first ? " on" : "") + '"><span class="e" aria-hidden="true">' + B.ic + "</span><b>" + B.t + "</b><span>" +
        (first ? esc((k === "hero" ? "Top " + rules().hero_top + " against" : B.got) + " " + bossOf(first.key).short + " \u00b7 " + monthName(first.month)) + (got.length > 1 ? " and " + (got.length - 1) + " more month" + (got.length > 2 ? "s" : "") : "") : esc(B.how())) +
        "</span><i>" + (first ? "EARNED" + (got.length > 1 ? " \u00d7" + got.length : "") : "LOCKED") + "</i></div>";
    }).join("") + "</div>";
  }
  function howHTML() {
    var R = rules();
    return '<details class="card bsOne" id="bsHowBox"><summary>How the fight works</summary><ol class="bsHow">' +
      "<li><b>One boss a month.</b> Everyone on EduVerse fights the same boss: a study enemy, and every right answer pushes it back. A short cutscene with its own music and sounds plays when an attack starts and ends; Skip, Escape or a tap skips it. The 🔊 button in the fight sets the volumes and a calmer reduced-effects mode. The countdown at the top shows when it leaves and the next one arrives.</li>" +
      "<li><b>Only squads can damage the boss.</b> You must be in a squad (up to " + SQUAD_MAX + " members) to attack. A practice run needs no squad and records nothing.</li>" +
      "<li><b>An attack is " + R.q_n + " general knowledge questions</b>, " + R.q_secs + " seconds each, from all around: science, nature, space, the world, history, maths, words, technology, health and culture. They are not from your school subjects, and they are not meant to be very hard. You type a short answer; it is checked on your device and what you type is never sent anywhere.</li>" +
      "<li><b>Damage:</b> a right answer does " + R.base + ", a right pick from the options " + Math.round(R.base / 2) + ". Right answers in a row build a combo: each one adds " + R.combo_step + "%, up to \u00d7" + (R.combo_cap / 100) + ". A right answer in " + Math.round(R.fast_ms / 1000) + " seconds or less adds " + R.fast_bonus + " more.</li>" +
      "<li><b>A miss</b> lets the boss strike back: your combo goes back to zero. Nothing else is lost. You are then shown the right answer.</li>" +
      "<li><b>Stuck?</b> Press <b>Show options</b> to pick from four answers (or press 1 to 4 after they appear). A right pick does half damage and keeps your combo.</li>" +
      "<li><b>" + R.runs_day + " attacks a day.</b> New ones arrive once a day, for everyone at the same moment; the page shows how long is left. The best possible attack does " + num(R.run_max) + " damage.</li>" +
      "<li><b>Leaving a fight:</b> you are always asked first, and the question clock does not stop while you decide. Once the first question has appeared, leaving ends the attack: it uses one of today\u2019s attacks, the damage you had done still counts, and the questions you had not answered count as missed. Leaving during the 3, 2, 1 countdown costs nothing. Afterwards you see only the questions you reached.</li>" +
      "<li><b>The boss grows</b> when more students join, and it can lose at most " + R.pace_pct + "% of its health for each day of the month, so nobody misses the fight. Damage above that still counts for you, your squad and the tables.</li>" +
      "<li><b>Squads:</b> all the damage you do counts for you and for the squad you are in when you attack. If you leave a squad you keep your own damage and your place on the players\u2019 table; what you did for that squad stays with it.</li>" +
      "<li><b>Badges:</b> Boss Slayer (" + num(R.slayer_min) + " damage in a month when the boss is beaten), Raid Hero (top " + R.hero_top + " of the month), Squad of the Month, and Final Blow. They appear in your Achievements.</li>" +
      "<li>The boss is for practice and fun. It gives no XP and no credits.</li></ol></details>";
  }
  /* where "Beat it" leads. Flashcards open for one of the student's own subjects. */
  function goOf(B) {
    if (B.go[0] !== "cards") return { href: B.go[0], label: B.go[1] };
    var o = ownSubjects()[0];
    return o && o.slug ? { href: "#cards-" + o.slug, label: B.go[1] + ": " + o.s.name } : { href: "#study", label: B.go[1] };
  }
  function knowHTML(B, down) {
    var go = goOf(B);
    return '<section class="card bsOne bsKnow" id="bsKnow" style="--bsC:' + B.c + '" aria-label="Know your enemy"><div><h3>What it does to you</h3><p id="bsDoes">' + esc(B.does) + '</p></div><div><h3>Beat it</h3><p id="bsTip">' + esc(B.tip) + '</p><a class="btn sm ghost" id="bsGoHelp" href="' + esc(go.href) + '">' + esc(go.label) + ' \u2192</a></div>' +
      '<p class="bsThreat" id="bsThreat">' + (down ? "\uD83C\uDFC6 Beaten together. A new study enemy arrives next month." : "\u26A1 Every right answer sends a flashcard flying at it and pushes it back.") + "</p></section>";
  }
  /* what the questions are, in words */
  function mixHTML() {
    return '<p class="bsMix" id="bsMix"><b>General knowledge questions:</b> science, nature, space, the world, history, maths, words, technology, health and culture. Not from your school subjects.</p>';
  }

  /* my last run, shown at the top of the page after a fight. Only the questions that appeared on screen are in it. */
  var LAST = null;
  function mWord(m) { return m >= 1 ? "Right" : m > 0 ? "Half right" : "Missed"; }
  function mIcon(m) { return m >= 1 ? "\u2713" : m > 0 ? "\u25D0" : "\u2717"; }
  function mPill(m) { return m >= 1 ? "ok" : m > 0 ? "gold" : "bad"; }
  /* a result kept by an older copy of this file may hold questions the student never reached: it is not used */
  function lastOk(r) { return !!(r && typeof r === "object" && r.v === 2 && Array.isArray(r.qs) && r.qs.length <= 8); }
  function resultHTML(r) {
    if (!lastOk(r)) return "";
    if (r.hid) return '<div class="bsOne" id="bsResHidden"><button class="btn sm ghost" type="button" id="bsResShow">\u25B6 Show my last attack</button></div>';          /* hidden, not thrown away */
    var B = bossOf(r.key), R = rules(), of = Number(r.of) || R.q_n, n = r.qs.length, misses = r.qs.filter(function (q) { return q.m === 0; }).length, rights = r.qs.filter(function (q) { return q.m >= 1; }).length;
    var tag = r.practice ? "Practice: nothing was recorded" : r.lost ? "Not confirmed" : r.left ? "You left after question " + n : "General questions";
    var h = '<section class="card stack bsRes bsOne" id="bsRes" tabindex="-1" aria-label="Your attack"><div class="hd"><h3>' + (r.practice ? "Practice run" : "Your attack") + " on " + esc(B.short) + '</h3><span class="pill' + (r.practice ? " teal" : r.lost ? " bad" : " gold") + '">' + esc(tag) + "</span></div>" +
      '<div><div class="bsBig" id="bsResDmg">' + num(r.damage) + '</div><div class="muted small">damage' + (r.killing ? " \u00b7 and the final blow!" : "") + "</div></div>" +
      '<div class="bsNums"><div class="bsNum"><b>' + rights + " / " + n + '</b><span>right answers</span></div><div class="bsNum"><b>\u00d7' + multOf(r.combo, R) + '</b><span>best combo (' + (r.combo || 0) + ' in a row)</span></div><div class="bsNum"><b>' + misses + '</b><span>missed</span></div><div class="bsNum"><b>' + num(Math.max.apply(null, r.qs.map(function (q) { return q.pts || 0; }).concat([0]))) + "</b><span>best single hit</span></div></div>";
    var go = goOf(B);
    h += '<p class="bsTipLine" id="bsResTip"><b>Beat ' + esc(B.short) + ":</b> " + esc(B.tip) + ' <a href="' + esc(go.href) + '">' + esc(go.label) + "</a></p>";
    if (r.lost) h += '<p style="margin:0" id="bsResLost"><b style="color:var(--bad)">No answer came back for this attack, so it may not have been counted.</b> The number of attacks you have left today is shown above.</p>';
    else if (r.wait) h += '<p class="small muted" style="margin:0">Sending your attack\u2026</p>';
    if (r.left && !r.practice && !r.lost) h += '<p class="small muted" style="margin:0" id="bsResLeft">You left this attack, so it ended there. ' + (n < of ? "The " + plural(of - n, "question", "questions") + " you did not reach counted as missed and " + (of - n === 1 ? "is" : "are") + " not shown. " : "") + "It used one of today\u2019s attacks.</p>";
    if (r.left && r.practice) h += '<p class="small muted" style="margin:0" id="bsResLeft">You left this practice run' + (n < of ? ", so only the " + plural(n, "question", "questions") + " you reached " + (n === 1 ? "is" : "are") + " shown" : "") + ".</p>";
    if (!r.practice && r.killing) h += '<p style="margin:0"><b style="color:var(--gold)">\uD83D\uDCA5 You struck the final blow.</b> The boss is beaten, and the Final Blow badge is yours.</p>';
    else if (!r.practice && r.shield) h += '<p class="small muted" style="margin:0">\uD83D\uDEE1\uFE0F The boss has reached today\u2019s limit, so its health bar waits until tomorrow. All ' + num(r.damage) + " of your damage still counts for you, your squad and the tables.</p>";
    else if (!r.practice && r.down) h += '<p class="small muted" style="margin:0">The boss is already beaten this month. Your damage still counts for you, your squad and the tables.</p>';
    if (r.practice) h += '<p class="small muted" style="margin:0">That was a practice shadow of the boss. Real attacks count for you, your squad and the whole of EduVerse.</p>';
    h += '<div class="bsRow2">' + (!n ? "" : misses && !r.added ? '<button class="btn teal sm" type="button" id="bsAdd">Add my ' + (misses === 1 ? "miss" : misses + " misses") + " to Mistakes</button>" : misses ? '<span class="pill ok" id="bsAdded">\u2713 Added to your Mistakes</span>' : '<span class="pill ok">No misses. Well done!</span>') +
      (r.practice ? '<button class="btn sm ghost" type="button" id="bsPracFin">\u25B6 Watch the practice finisher</button>' : "") +
      '<button class="btn sm ghost" type="button" id="bsResX">Hide this</button></div><p class="bsMsg" id="bsResMsg" role="status" aria-live="polite"></p>';
    if (n) h += '<details' + (misses ? " open" : "") + '><summary>' + (n < of ? "The " + plural(n, "question", "questions") + " you reached" : "The " + n + " questions") + ' and the answers</summary><div class="bsList">' + r.qs.map(function (q, i) {
      return '<div class="bsRev"><div class="bsPills"><span class="pill ' + (q.un ? "bad" : mPill(q.m)) + '">' + (q.un ? "\u2717 Not answered: you left here" : mIcon(q.m) + " " + mWord(q.m)) + '</span><span class="pill">' + (q.pts ? "+" + num(q.pts) + " damage" : "no damage") + "</span>" + (q.fast ? '<span class="pill">too fast to count</span>' : "") + (q.sub ? '<span class="pill">' + esc(q.sub) + "</span>" : "") + "</div>" +
        "<p><b>" + (i + 1) + ". " + esc(q.q) + "</b></p><p><b>Answer:</b> " + esc(q.a) + "</p>" + (q.un ? "" : '<p class="bsMine"><b>You wrote:</b> ' + (q.said ? esc(q.said) : "<i>nothing</i>") + "</p>") +
        (q.m < 1 ? '<div><button class="btn sm ghost" type="button" data-bs-ask="' + i + '">Ask Knovo to explain</button></div>' : "") + "</div>";
    }).join("") + "</div></details>";
    return h + "</section>";
  }

  /* ------------------------------------------------------------------ the page ------------------------------------------------------------------ */
  var PG = null;          /* the open page: { el, art, poll, key } */
  /* The three countdowns on the page stand in the HTML as marks and are filled in afterwards. When only they have
     changed, only their own text is replaced: the page (and the moving picture of the boss) is not drawn again. */
  var MARK = { ends: "\u0001E", when: "\u0001W", back: "\u0001B" };
  function fillMarks(h, dyn) { return h.split(MARK.ends).join(dyn.ends).split(MARK.when).join(dyn.when).split(MARK.back).join(dyn.back); }
  function stopPage() {
    var p = PG; PG = null; if (!p) return;
    if (p.poll) clearInterval(p.poll);
    if (p.art) p.art.stop();
    document.removeEventListener("ev-boss", p.onBoss); document.removeEventListener("ev-flash", p.onFlash); document.removeEventListener("visibilitychange", p.onVis);
  }
  function view(el) {
    css(); stopPage();
    var p = PG = { el: el, art: null, poll: 0, html: "", artKey: "" };
    p.onBoss = function () { if (PG === p) paint(); };
    p.onFlash = function () { if (PG === p) paint(); };
    p.onVis = function () { if (PG === p && !document.hidden && signedIn() && !F) refresh(false); };
    document.addEventListener("ev-boss", p.onBoss); document.addEventListener("ev-flash", p.onFlash); document.addEventListener("visibilitychange", p.onVis);
    p.poll = setInterval(function () {
      if (PG !== p || !el.isConnected || !EV.route || EV.route.name !== "boss") { if (PG === p) stopPage(); else clearInterval(p.poll); return; }
      if (!document.hidden && !F && signedIn()) refresh(true).then(function () { if (PG === p && !F) paint(); });         /* the countdowns move on even when nothing else changed */
    }, POLL);
    /* the site draws a page again before it shows another one. Only really going to another page is "leaving the fight". */
    EV.cleanup = function () { if (!(EV.route && EV.route.name === "boss")) leavePage(); stopPage(); };
    var b = store(); if (b.ref) { delete b.ref; save(); }                                    /* the subject chooser is gone */
    if (b.last && !lastOk(b.last)) { delete b.last; save(); }
    if (!LAST && lastOk(b.last)) LAST = b.last;
    S.sig = sigOf(); paint();
    if (signedIn()) refresh(Date.now() - S.at > 3000);
  }
  function paint() {
    var p = PG; if (!p || !p.el.isConnected || !EV.route || EV.route.name !== "boss") return;
    var el = p.el, st = signedIn() ? S.st : null, L = deviceMonth(), key = st ? st.boss.key : L.key, B = bossOf(key), month = st ? st.month : L.month, ends = st ? secsNow(st.ends_in_secs) : L.ends;
    var down = !!(st && st.boss.defeated_at), phase = st ? (Number(st.boss.phase) || 1) : 1, R = rules(), b = store();
    var head = '<span class="eyebrow"><b>Arena</b> \u00b7 Monthly boss \u00b7 ' + esc(monthName(month)) + "</span><h1>" + esc(B.name) + '</h1><p class="sub">' + esc(B.story) + "</p>";
    /* the boss and its health */
    var hp = st ? pct(st.boss.hp_left, st.boss.hp_max) : 100, h = "";
    h += '<section class="card bsHero" style="--bsC:' + B.c + '" aria-label="This month\u2019s boss"><div class="bsStage' + (down ? " bsBeaten" : "") + '" id="bsStage"><canvas id="bsArt" role="img" aria-label="' + esc(B.name + (down ? ", beaten" : ", " + PHASE[phase].toLowerCase())) + '"></canvas>' +
      '<div class="bsTags"><span class="pill' + (down ? "" : phase === 3 ? " bsP3" : phase === 2 ? " bsP2" : "") + '" id="bsPhase">' + (down ? "Beaten" : "Phase " + phase + " of 3 \u00b7 " + PHASE[phase]) + '</span><span class="pill" id="bsEnds">' + MARK.ends + "</span></div>" +
      (down ? '<div class="bsBanner" id="bsBanner"><i aria-hidden="true">\uD83C\uDFC6</i><b>DEFEATED</b><span>Beaten on ' + esc(dateText(st.boss.defeated_at)) + " by the whole of EduVerse" + (st.boss.final_me ? ". You struck the final blow!" : st.boss.final_by ? ". Final blow: " + esc(st.boss.final_by) + "." : ".") + (st.squad && st.squad.rank ? " " + esc(st.squad.name) + " finished #" + num(st.squad.rank) + "." : "") + "</span></div>"
        : '<div class="bsPlate" aria-hidden="true"><span>The boss of ' + esc(monthOnly(month)) + "</span><b>" + esc(B.name) + "</b></div>") + "</div>" +
      '<div class="bsSide">';
    var when = '<p class="small muted" id="bsWhen" style="margin:6px 0 0">' + MARK.when + "</p>", dayLeft = st ? secsNow(st.day_ends_in_secs) : null;
    var dyn = { ends: '<span aria-hidden="true">\u23F3 </span>' + esc(leftText(ends)),
      when: (down ? "The next boss arrives in " : "This boss leaves in ") + "<b style=\"color:var(--ivory)\">" + esc(inText(ends)) + "</b> (" + esc(whenText(ends)) + ", your time).",
      back: esc(plural(R.runs_day, "new attack arrives", "new attacks arrive") + (dayLeft == null ? " tomorrow." : " in " + inText(dayLeft) + ".")) };
    if (st) {
      h += '<div><div class="bsHpTop"><b id="bsHpNum">' + (down ? "0" : num(st.boss.hp_left)) + '</b><span>of ' + num(st.boss.hp_max) + " health \u00b7 " + hp + "% left</span></div>" + hpBar(hp, down) +
        '<div class="bsMarks" aria-hidden="true"><span style="left:33%">Furious</span><span style="left:66%">Angry</span></div>' +
        '<p class="small muted" style="margin:6px 0 0">' + (Number(st.players) === 1 ? "1 student has" : num(st.players) + " students have") + " joined the fight. Theme: <b style=\"color:var(--ivory)\">" + esc(B.theme) + "</b>.</p>" + when + "</div>";
      if (st.boss.shield && !down) h += '<div class="bsShield" id="bsShield"><span aria-hidden="true">\uD83D\uDEE1\uFE0F</span><span><b>Shield up for today.</b> The boss can lose only ' + R.pace_pct + "% of its health for each day of the month, and today\u2019s share is gone. Attacks still count for you, your squad and the tables; its health bar moves again tomorrow.</span></div>";
    } else {
      h += '<div><div class="bsHpTop"><b>' + esc(B.short) + "</b><span>Theme: " + esc(B.theme) + "</span></div>" + hpBar(100, false) + '<div class="bsMarks" aria-hidden="true"><span style="left:33%">Furious</span><span style="left:66%">Angry</span></div>' + when + "</div>";
    }
    h += ctaHTML(st, B) + "</div></section>";
    if (LAST) h += resultHTML(LAST);
    h += knowHTML(B, down);
    /* the month that has just ended: shown once near the top to a student who fought in it, afterwards lower down */
    var over = st && st.last ? st.last : null, overNew = !!(over && Number(over.my_damage) > 0 && b.seenOver !== over.month);
    if (overNew) h += lastHTML(over, true, B);
    if (!LV.hasSession()) {
      h += '<div class="empty bsOne"><b>Sign in to join the fight</b><span>The boss uses your EduVerse account, so your damage counts for you and your squad.</span><a class="btn gold sm" href="#signin">Sign in</a></div>';
    } else if (st) {
      var me = st.me || {}, need = Math.max(0, R.slayer_min - (Number(me.damage) || 0)), sq = st.squad;
      h += '<div class="bsGrid"><section class="card stack" aria-label="Your damage"><div class="hd"><h3>Your damage</h3><span class="pill' + (me.rank ? " gold" : "") + '">' + (me.rank ? "#" + num(me.rank) + " of " + num(st.players) : "Not on the table yet") + "</span></div>" +
        '<div class="bsNums"><div class="bsNum"><b id="bsMyDmg">' + num(me.damage) + '</b><span>damage this month</span></div><div class="bsNum"><b>' + num(me.best_run) + '</b><span>best attack</span></div><div class="bsNum"><b>' + num(me.runs) + '</b><span>attacks</span></div><div class="bsNum"><b>' + (me.best_combo ? "\u00d7" + multOf(me.best_combo, R) : "\u2013") + "</b><span>best combo</span></div></div>" +
        '<div><div class="row" style="justify-content:space-between"><b class="small">\uD83D\uDC09 Boss Slayer badge</b><span class="small muted">' + (need ? num(need) + " damage to go" : "Damage reached \u2713") + '</span></div><div class="bar" role="progressbar" aria-label="Progress to the Boss Slayer badge" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(100 * (Number(me.damage) || 0) / R.slayer_min)) + '"><i style="width:' + Math.min(100, Math.round(100 * (Number(me.damage) || 0) / R.slayer_min)) + '%"></i></div>' +
        '<p class="small muted" style="margin:6px 0 0">' + (need ? "Do " + num(R.slayer_min) + " damage this month. If the boss is beaten, the badge is yours." : down ? "You have the damage and the boss is beaten: the badge is yours." : "You have the damage. Now the boss has to fall before the month ends.") + "</p></div></section>";
      h += '<section class="card stack" aria-label="Your squad" id="bsSquad"><div class="hd"><h3>' + (sq ? "\uD83D\uDC65 " + esc(sq.name) : "Your squad") + "</h3>" + (sq ? '<span class="pill' + (sq.rank ? " gold" : "") + '">' + (sq.rank ? "Squad #" + num(sq.rank) : "No damage yet") + "</span>" : '<span class="pill">Not in a squad</span>') + "</div>";
      if (sq) {
        var mx = Math.max.apply(null, (sq.members || []).map(function (m) { return Number(m.damage) || 0; }).concat([1]));
        h += '<p style="margin:0"><b style="font-family:var(--display);font-size:1.5rem">' + num(sq.damage) + '</b> <span class="muted small">squad damage this month</span></p><div class="bsList">' + (sq.members || []).map(function (m) {
          return '<div class="bsLine' + (m.is_me ? " bsMe" : "") + '" style="grid-template-columns:minmax(0,1fr) auto"><span class="bsNm">' + who(m) + (m.is_me ? "<small>you</small>" : "") + '<span class="bar" style="display:block;margin-top:6px"><i style="width:' + Math.round(100 * (Number(m.damage) || 0) / mx) + '%"></i></span></span><span class="bsD">' + num(m.damage) + "</span></div>";
        }).join("") + "</div>" + (Number(sq.former) > 0 ? '<p class="small muted" style="margin:0">' + num(sq.former) + " more came from students who have since left the squad.</p>" : "") +
          '<p class="small muted" style="margin:0">Damage counts for the squad you are in when you attack. A squad has up to ' + SQUAD_MAX + " members.</p>";
      } else {
        h += '<p class="bsEmpty">' + (R.squad_needed ? "Only squads can damage the boss. " : "") + "Find a public squad or create your own (up to " + SQUAD_MAX + " members): all the damage you do then counts for you and for your squad, and the top squad of the month earns a badge." +
          (Number(me.damage) > 0 ? " The " + num(me.damage) + " damage you have already done this month stays yours." : "") + '</p><div class="bsRow2"><a class="btn teal sm" href="#squad">\uD83D\uDC65 Find or create a squad</a></div>';
      }
      h += "</section></div>";
      h += '<div class="bsGrid"><section class="card stack" aria-label="Top players"><div class="hd"><h3>\uD83C\uDFC6 Top players</h3>' + (V.ranks ? '<a class="btn sm ghost" href="#ranks">All ranks</a>' : "") + '</div><div class="bsList" id="bsTopP">' + (playerLines(st.top_players) || '<p class="bsEmpty">Nobody has attacked yet this month. Be the first.</p>') + "</div></section>" +
        '<section class="card stack" aria-label="Top squads"><div class="hd"><h3>\uD83D\uDC51 Top squads</h3></div><div class="bsList" id="bsTopS">' + (squadLines(st.top_squads) || '<p class="bsEmpty">No squad has done damage yet this month.</p>') + "</div></section></div>";
      h += rewardsHTML();
      h += '<section class="card stack bsOne" aria-label="Boss badges"><div class="hd"><h3>\uD83C\uDFC5 Boss badges</h3><span class="pill">They show in your Achievements</span></div>' + badgeTiles() + "</section>";
      if (over && !overNew) h += lastHTML(over, false, B);
    } else if (S.setup) {
      h += '<section class="card stack bsOne" aria-label="Boss badges"><div class="hd"><h3>\uD83C\uDFC5 Boss badges</h3><span class="pill">Coming with the fight</span></div>' + badgeTiles() + "</section>";
    }
    h += howHTML();   /* only this month's boss is shown */
    /* the page keeps one outer box for its whole life and only its own two parts are redrawn, so anything another
       part of the site adds around them (the row of sub-pages above the heading, a Back button) stays where it is */
    var root = $(".bsPage", el), hd = root && $("#bsHead", root), body = root && $("#bsBody", root);
    if (!root || !hd || !body) { el.innerHTML = '<div class="in page bsPage"><div class="pageHead" id="bsHead"></div><div id="bsBody"></div></div>'; root = $(".bsPage", el); hd = $("#bsHead", root); body = $("#bsBody", root); p.html = ""; p.head = ""; }
    if (head !== p.head) { p.head = head; hd.innerHTML = head; }
    if (h === p.html) {                                   /* nothing but the countdowns can have changed */
      [["#bsEnds", dyn.ends], ["#bsWhen", dyn.when], ["#bsBack[data-bs-back]", dyn.back]].forEach(function (x) { var e = $(x[0], body); if (e && e.__t !== x[1]) { e.__t = x[1]; e.innerHTML = x[1]; } });
      return;
    }
    /* keep what the student is doing: the open "How the fight works", the keyboard's place, the scroll */
    var hadFocus = document.activeElement && body.contains(document.activeElement) ? document.activeElement.id : "", sy = window.scrollY, howOpen = !!($("#bsHowBox", el) && $("#bsHowBox", el).open);
    if (p.art) { p.art.stop(); p.art = null; }
    p.html = h; body.innerHTML = fillMarks(h, dyn);
    if (howOpen && $("#bsHowBox", el)) $("#bsHowBox", el).open = true;
    if (hadFocus && document.getElementById(hadFocus)) { try { document.getElementById(hadFocus).focus({ preventScroll: true }); } catch (e) { } }
    if (sy && Math.abs(window.scrollY - sy) > 4) window.scrollTo(0, sy);
    wire(el);
    /* the picture. The boss makes its entrance once for each visit; one that fell since the last visit falls once in front of the student. */
    var cv = $("#bsArt", el), fresh = down && b.seenDef !== month, artSig = key + "|" + (down ? 1 : 0), first = p.artSig !== artSig;
    p.artSig = artSig;
    if (cv) {
      var calm = still();
      if (first && !calm) $("#bsStage", el).classList.add("bsIn0");
      p.art = art(cv, key, pageArt(phase, down, calm, first && !down, st, down));
      if (fresh) { b.seenDef = month; save(); }
    }
    minisSoon();
    winDue(st);
  }
  /* how the big picture of the page is drawn. While a fight is on screen the page rests: the fight has the 3D. */
  function pageArt(phase, dead, calm, intro, st, down) {
    return { phase: phase, dead: dead, still: calm || !!F, intro: intro, three: !F && !SHOW, look: "trophy", hp: st && Number(st.boss.hp_max) > 0 ? Math.max(0, Math.min(1, Number(st.boss.hp_left) / Number(st.boss.hp_max))) : 1, inset: { top: 34, bottom: down ? 140 : 58 } };
  }
  function sndPageBtn() { return '<div class="bsRow2"><button class="btn sm ghost" type="button" id="bsSndBtn">\uD83D\uDD0A Sound &amp; effects</button></div>'; }
  function ctaHTML(st, B) {
    var R = rules(), h = '<div class="bsCta">';
    if (!LV.hasSession()) return h + '<a class="btn gold" href="#signin">Sign in to attack</a><p class="bsMsg">Everyone on EduVerse fights the same boss each month.</p>' + sndPageBtn() + '</div>';
    if (!quizGroups().length) return h + '<p class="bsMsg">The questions could not load. Refresh the page.</p>' + sndPageBtn() + '</div>';
    var what = R.q_n + " general knowledge questions \u00b7 " + R.q_secs + " seconds each";
    if (st && st.boss.defeated_at) h += '<div class="bsRow2" id="bsWinRow"><button class="btn teal sm" type="button" id="bsAgain">\u25B6 Watch the finisher again</button><button class="btn sm ghost" type="button" id="bsWinOpen">\uD83C\uDFC6 Squad victory screen</button></div>';
    if (st) {
      var left = Number((st.me || {}).runs_left) || 0, down = !!st.boss.defeated_at;
      if (needSquad(st)) {
        h += '<div class="bsNeed" id="bsNeed"><b>\uD83D\uDC65 Join a squad to attack</b><span>Only squads can damage the boss. Find a public squad or create your own (up to ' + SQUAD_MAX + " members), then come back" + (left ? ": your " + plural(left, "attack", "attacks") + " for today " + (left === 1 ? "is" : "are") + " waiting." : ".") + "</span></div>" +
          '<a class="btn gold" href="#squad" id="bsToSquad">\uD83D\uDC65 Find or create a squad</a>' +
          '<div class="bsRow2"><button class="btn sm ghost" type="button" id="bsPractice">Practice run</button><span class="small muted">A practice run needs no squad. Nothing is recorded.</span></div>' +
          '<p class="bsMsg" id="bsMsg" role="status" aria-live="polite"></p>';
      } else {
        h += '<button class="btn gold" type="button" id="bsAttack"' + (left ? "" : ' disabled aria-disabled="true"') + ">" + (left ? "\u2694\uFE0F Attack \u00b7 " + left + " of " + R.runs_day + " left today" : "No attacks left today") + "</button>" +
          '<div class="bsRow2"><button class="btn sm ghost" type="button" id="bsPractice">Practice run</button><span class="small muted" id="bsBack"' + (left ? ">" + what : " data-bs-back>" + MARK.back) + "</span></div>" +
          '<p class="bsMsg" id="bsMsg" role="status" aria-live="polite">' + (down && left ? "The boss is beaten, but your attacks still count on the tables until the month ends." : "") + "</p>";
      }
    } else if (S.setup) {
      h += '<button class="btn gold" type="button" id="bsPractice">\u2694\uFE0F Practice run</button>' +
        '<p class="bsMsg" id="bsMsg" role="status" aria-live="polite"><b>Attacks are almost ready.</b> The last step of setting up the boss has not been finished yet. Until then you can fight a practice shadow of ' + esc(B.short) + ": nothing is recorded.</p>";
    } else if (S.err) {
      h += '<button class="btn gold" type="button" id="bsRetry">Try again</button><div class="bsRow2"><button class="btn sm ghost" type="button" id="bsPractice">Practice run</button></div><p class="bsMsg bsBad" id="bsMsg" role="status" aria-live="polite">' + esc(S.err) + "</p>";
    } else {
      h += '<button class="btn gold" type="button" disabled>Finding the boss\u2026</button><p class="bsMsg" id="bsMsg" role="status" aria-live="polite">Checking on the boss.</p>';
    }
    return h + mixHTML() + sndPageBtn() + "</div>";
  }
  /* the boss before this one: beaten or got away, who struck the final blow, the Squad of the Month, my own part */
  function lastHTML(l, isNew, B) {
    var Bl = bossOf(l.key), mine = Array.isArray(l.my_badges) ? l.my_badges.filter(function (k) { return BADGE[k]; }) : [], mo = monthOnly(l.month) || "Last month";
    return '<section class="card bsOne bsOver' + (isNew ? " bsOverNew" : "") + '" id="bsOver" aria-label="Last time"><div class="bsOverArt"><canvas data-bs-art="' + esc(l.key) + '" data-bs-phase="3" data-bs-dead="' + (l.defeated ? 1 : 0) + '" width="150" height="150" aria-hidden="true"></canvas><span class="bsStamp ' + (l.defeated ? "ok" : "no") + '" aria-hidden="true">' + (l.defeated ? "BEATEN" : "GOT AWAY") + '</span></div><div class="bsOverT"><span class="eyebrow"><b>' + esc(monthName(l.month)) + "</b> \u00b7 " + (isNew ? "the month is over" : "the boss before this one") + "</span><h3>" + (isNew ? esc(mo) + " is over: " : "") + esc(Bl.name) + "</h3>" +
      "<p>" + (l.defeated ? "<b style=\"color:var(--ok)\">\u2713 Beaten</b> by " + num(l.players) + " student" + (Number(l.players) === 1 ? "" : "s") + (l.final_by ? ". Final blow: <b>" + esc(l.final_by) + "</b>" : "") + "." : "<b>It got away.</b> " + num(l.players) + " student" + (Number(l.players) === 1 ? "" : "s") + " fought it, but its health did not reach zero.") +
      (l.squad_of_month ? " Squad of the Month: <b>" + esc(l.squad_of_month) + "</b>." : "") + "</p>" +
      '<p class="small muted">You did ' + num(l.my_damage) + " damage." + (mine.length ? " Your badges: " + mine.map(function (k) { return BADGE[k].ic + " " + BADGE[k].t; }).join(", ") + "." : "") + "</p>" +
      (l.defeated ? '<div class="bsRow2"><button class="btn sm ghost" type="button" id="bsOverWatch">\u25B6 Watch the finisher</button></div>' : "") + (isNew ? '<div class="bsRow2"><button class="btn gold sm" type="button" id="bsOverOk">Now meet ' + esc(B.short) + "</button></div>" : "") + "</div></section>";
  }
  function say(t, bad) { var m = document.getElementById("bsMsg"); if (!m) { EV.toast(t); return; } m.textContent = t; m.classList.toggle("bsBad", !!bad); }
  function wire(el) {
    var root = $(".bsPage", el); if (!root || root.__bs) return; root.__bs = 1;
    root.addEventListener("click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-bs-prof]"))) { try { EV.profile.open(b.getAttribute("data-bs-prof")); } catch (x) { } return; }
      if (t.closest("#bsRetry")) { S.err = ""; refresh(true); paint(); return; }
      if (t.closest("#bsSndBtn")) { sfx("click"); sndPanel(document.body); return; }
      if (t.closest("#bsAttack")) { start(false); return; }
      if (t.closest("#bsPractice")) { start(true); return; }
      if (t.closest("#bsResX")) { hideLast(true); return; }
      if (t.closest("#bsResShow")) { hideLast(false); return; }
      if (t.closest("#bsOverOk")) { var st = S.st; if (st && st.last) { store().seenOver = st.last.month; save(); } if (PG) { PG.html = ""; paint(); } try { window.scrollTo(0, 0); } catch (x) { } return; }
      if (t.closest("#bsAdd")) { addMisses(); return; }
      if (t.closest("#bsAgain")) { showVictory(winNow(), { cine: true, replay: true }); return; }
      if (t.closest("#bsWinOpen")) { showVictory(winNow(), { cine: false }); return; }
      if (t.closest("#bsOverWatch")) { showVictory(winLast(), { cine: true, replay: true }); return; }
      if (t.closest("#bsPracFin")) { if (LAST) showVictory({ key: LAST.key, month: LAST.month, practice: true }, { cine: true }); return; }
      if ((b = t.closest("[data-bs-ask]"))) {
        var q = LAST && LAST.qs[+b.getAttribute("data-bs-ask")], m = document.getElementById("bsResMsg"); if (!q) return;
        if (!EV.askKnovo) { if (m) m.textContent = "Knovo is not ready yet. Please try again in a moment."; return; }
        EV.askKnovo("Explain the answer to this general knowledge question in simple words, then ask me one quick question to check I understand.\n\nQuestion: " + q.q + "\nAnswer: " + q.a + (q.said ? "\nMy answer: " + q.said : ""));
      }
    });
  }
  /* "Hide this" folds the last result away and leaves a button that brings it back */
  function hideLast(hide) {
    if (!LAST) return;
    if (hide) LAST.hid = 1; else delete LAST.hid;
    store().last = LAST; save();
    if (PG) { PG.html = ""; paint(); }
    var f = document.getElementById(hide ? "bsResShow" : "bsRes"); if (f) try { f.focus(); } catch (e) { }
  }
  function addMisses() {
    var r = LAST; if (!r || r.added) return;
    var n = 0; r.qs.forEach(function (q) { if (q.m !== 0) return; n++; try { EV.attempt({ id: "boss:" + q.ref + ":" + q.i, ref: EV.BYREF[q.ref] ? q.ref : null, q: q.q, a: q.a, src: "Monthly boss" }, false); } catch (x) { if (window.console) console.error(x); } });
    r.added = 1; store().last = r; save();
    var btn = document.getElementById("bsAdd"), msg = document.getElementById("bsResMsg"), x = document.getElementById("bsResX");
    if (btn) btn.outerHTML = '<span class="pill ok" id="bsAdded">\u2713 Added to your Mistakes</span>';
    if (x) try { x.focus({ preventScroll: true }); } catch (e) { }
    if (msg) msg.textContent = n === 1 ? "1 question was added to your Mistakes notebook." : n + " questions were added to your Mistakes notebook.";
    if (PG) PG.html = "";
  }

  /* ------------------------------------------------------------------ the victory: the finisher, then the squad's part in it ------------------------------------------------------------------
     Shown once to each student for each beaten boss, on their next visit to this page (also to squad members who did
     not land the last hit), and again whenever they ask. */
  var SHOW = null;
  function winNow() { var st = S.st; if (!st) return null; return { key: st.boss.key, month: st.month, at: st.boss.defeated_at, by: st.boss.final_me ? "you" : st.boss.final_by, players: st.players, squad: st.squad, mine: (st.me || {}).damage, rank: (st.me || {}).rank }; }
  function winLast() { var l = S.st && S.st.last; if (!l) return null; return { key: l.key, month: l.month, last: true, by: l.final_by, players: l.players, mine: l.my_damage, sotm: l.squad_of_month }; }
  function winDue(st) {
    if (!st || F || SHOW || !signedIn() || !EV.route || EV.route.name !== "boss" || document.hidden) return;
    var b = store(), due = null;
    if (st.boss.defeated_at) { if (b.seenWin !== st.month) due = winNow(); }
    else if (st.last && st.last.defeated && b.seenWin !== st.last.month && (Number(st.last.my_damage) > 0 || st.squad)) due = winLast();
    if (!due) return;
    var seenFight = b.seenWinCine === due.month; b.seenWin = due.month; save();
    setTimeout(function () { if (!F && !SHOW && EV.route && EV.route.name === "boss") showVictory(due, { cine: !seenFight }); }, 0);
  }
  function badgeNames(month) { var got = myBadges().filter(function (x) { return x.month === month; }); return got.map(function (x) { return BADGE[x.badge].ic + " " + BADGE[x.badge].t; }); }
  function winPanel(v) {
    var B = bossOf(v.key), h = "";
    if (v.practice) return '<span class="eyebrow"><b>Practice finisher</b> \u00b7 nothing is recorded</span><h2 id="bsWinT" tabindex="-1">This is what beating ' + esc(B.short) + " looks like</h2><p>Everyone on EduVerse brings it down together. Attack with your squad to make it happen for real.</p>";
    h += '<span class="eyebrow"><b>' + esc(monthName(v.month)) + "</b> \u00b7 victory</span><h2 id=\"bsWinT\" tabindex=\"-1\">" + esc(B.name) + " is beaten!</h2>";
    h += "<p>" + (v.at ? "Beaten on <b>" + esc(dateText(v.at)) + "</b> by " : "Beaten by ") + plural(v.players, "student", "students") + "." + (v.by ? ' <span id="bsWinBlow">Final blow: <b>' + esc(v.by) + "</b>.</span>" : "") + "</p>";
    var sq = v.squad;
    if (sq) {
      var mem = (sq.members || []).filter(function (m) { return Number(m.damage) > 0; }).slice().sort(function (a, b) { return Number(b.damage) - Number(a.damage); });
      h += '<div class="bsWinSq" id="bsWinSq"><span class="bsCrest" id="bsCrest" aria-hidden="true">\uD83D\uDC65</span><div><h3>' + esc(sq.name) + '</h3><p><b id="bsWinTotal">' + num(sq.damage) + "</b> squad damage" + (sq.rank ? " \u00b7 squad #" + num(sq.rank) : "") + "</p></div></div>";
      h += mem.length ? '<h4>Who fought</h4><div class="bsList" id="bsWinMem">' + mem.map(function (m, i) { return '<div class="bsLine' + (m.is_me ? " bsMe" : "") + '"><span class="bsPos">' + (i ? i + 1 : "\u2b50") + '</span><span class="bsNm">' + esc(m.name || "Student") + (m.is_me ? "<small>you</small>" : "") + (i ? "" : "<small>top attacker</small>") + '</span><span class="bsD">' + num(m.damage) + "<small>damage</small></span></div>"; }).join("") + "</div>" : "<p>No damage from the squad this month.</p>";
      if (Number(sq.former) > 0) h += '<p class="small muted">' + num(sq.former) + " more came from students who have since left the squad.</p>";
    } else if (!v.last) h += '<p id="bsWinNoSq">You were not in a squad for this one. Join one before the next boss arrives: <a href="#squad">find a squad</a>.</p>';
    if (v.sotm) h += "<p>Squad of the Month: <b>" + esc(v.sotm) + "</b>.</p>";
    h += '<p id="bsWinMine">Your own damage: <b>' + num(v.mine) + "</b>" + (v.rank ? " \u00b7 #" + num(v.rank) + " of " + num(v.players) : "") + "</p>";
    var bd = badgeNames(v.month);
    h += '<p id="bsWinBadges">' + (bd.length ? "Badges you earned: <b>" + bd.map(esc).join(", ") + "</b>." : "Badges: none yet for this boss.") + (v.last ? "" : " Raid Hero and Squad of the Month are decided when the month ends.") + "</p>";
    return h;
  }
  function showVictory(v, o) {
    if (!v || SHOW || F) return; css(); o = o || {};
    var B = bossOf(v.key), calm = still();
    if (PG && PG.art) { PG.art.stop(); PG.art = null; PG.html = ""; }
    var root = document.createElement("div"); root.id = "bsShow"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", (v.practice ? "Practice finisher: " : "Victory over ") + B.name); root.style.setProperty("--bsC", B.c); root.tabIndex = -1;
    root.innerHTML = '<div class="bsShowStage" id="bsShowStage"><canvas id="bsWinArt" role="img" aria-label="' + esc(B.name + ", beaten") + '"></canvas><div class="bsTitle" id="bsWinTitle" aria-live="polite"></div></div><button type="button" class="bsSkip" id="bsWinSkip">Skip</button>' + sndBtn() +
      '<div class="bsWinBody" id="bsWin" hidden><div class="bsWinIn">' + winPanel(v) + '<div class="bsRow2"><button class="btn ghost" type="button" id="bsWinAgain">\u25B6 Watch again</button><button class="btn gold" type="button" id="bsWinClose">Back to the boss</button></div></div></div>';
    var old = document.getElementById("bsShow"); if (old) old.remove();
    document.body.appendChild(root); document.body.classList.add("bsOpen");
    var R = SHOW = { v: v, root: root, art: null, playing: false, timer: 0, from: document.activeElement };
    function title(a, b) { var t = $("#bsWinTitle", root); t.innerHTML = a ? "<span>" + esc(a) + "</span><b>" + esc(b) + "</b>" : ""; }
    function panel() {
      if (SHOW !== R) return; R.playing = false; clearTimeout(R.timer); title("", "");
      root.classList.add("bsDoneCine"); $("#bsWinSkip", root).hidden = true; var w = $("#bsWin", root); if (w.hidden) { w.hidden = false; var t = $("#bsWinT", w); if (t) try { t.focus({ preventScroll: true }); } catch (e) { } }
      if (v.squad && EV.squads && EV.squads.crest) rpc("eduverse_my_squad").then(function (sq) { var c = document.getElementById("bsCrest"); if (SHOW === R && c && sq) c.innerHTML = EV.squads.crest(sq.emblem, sq.color, 64); }, function () { });
    }
    function play(full) {
      var tag = "win:" + v.key + (v.practice ? ":p" : ""), short = full ? false : watched(tag); if (full) watched(tag);
      root.classList.remove("bsDoneCine"); $("#bsWin", root).hidden = true; var sk = $("#bsWinSkip", root); sk.hidden = false; try { sk.focus({ preventScroll: true }); } catch (e) { }
      R.playing = true; title(v.practice ? "Practice finisher" : monthName(v.month) + " \u00b7 beaten", B.name);
      var aW = AU(), filmed = FILMS[v.key] && !calm; if (aW) { aW.stopLoop(); if (!filmed) { aW.victory(v.key); aW.talk(v.key, 1.8); } }
      if (R.art) R.art.stop();
      var cv = $("#bsWinArt", root); cv.style.visibility = "";
      R.art = art(cv, v.key, { phase: 3, dead: calm, still: calm, three: true, look: "trophy", inset: { top: 10, bottom: 56 } });
      if (R.art.talk && !filmed) R.art.talk(1.8);
      var two = function () { if (SHOW !== R || !R.playing) return; if (!calm) { R.art.defeat(); R.art.party(true); } R.timer = setTimeout(panel, calm ? 600 : short ? 1600 : 3200); };
      if (calm) { two(); return; }
      if (R.film) R.film.stop();
      if (filmed) { R.film = playFilm(root, v.key, "out", short, function () { if (SHOW !== R || !R.playing) return; R.film = null; R.art.defeat(); R.art.party(true); panel(); }); return; }
      R.art.when3d(2500, function () {
        if (SHOW !== R || !R.playing) return;
        if (!R.art.cine("fall", short, panel)) { two(); return; }
        R.timer = setTimeout(panel, cineMs(v.key, "fall", short) + 6000);        /* if the answer never comes */
      }, two);
    }
    R.skip = function () { if (SHOW !== R || !R.playing) return; if (R.film) { R.film.stop(); R.film = null; if (R.art) { R.art.defeat(); R.art.party(true); } } else if (R.art) R.art.skip(); panel(); };
    R.close = function () {
      if (SHOW !== R) return; SHOW = null; sndClose(); clearTimeout(R.timer); if (R.film) R.film.stop(); if (R.art) R.art.stop(); document.removeEventListener("keydown", R.onKey, true); root.remove(); document.body.classList.remove("bsOpen");
      if (PG && EV.route && EV.route.name === "boss") { PG.html = ""; paint(); var f = R.from && R.from.id && document.getElementById(R.from.id); if (f) try { f.focus({ preventScroll: true }); } catch (e) { } }
    };
    R.onKey = function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (R.playing) R.skip(); else R.close(); return; }
      if (e.key !== "Tab") return;
      var c = [].slice.call(root.querySelectorAll("button,a[href]")).filter(function (x) { return !x.hidden && x.offsetParent !== null; }); if (!c.length) return;
      var a = c[0], z = c[c.length - 1];
      if (e.shiftKey && (document.activeElement === a || c.indexOf(document.activeElement) < 0)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (document.activeElement === z || c.indexOf(document.activeElement) < 0)) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", R.onKey, true);
    root.addEventListener("click", function (e) {
      if (e.target.closest("#bsSnd")) { sfx("click"); sndPanel(root); return; }
      if (e.target.closest("#bsWinClose")) { R.close(); return; }
      if (e.target.closest("#bsWinAgain")) { play(true); return; }
      if (e.target.closest("#bsWinNoSq a")) { R.close(); return; }
      if (R.playing && (e.target.closest("#bsWinSkip") || e.target.closest("#bsShowStage") || e.target.closest(".bsFilm"))) R.skip();
    });
    if (o.cine) play(!!o.replay);
    else { var cv = $("#bsWinArt", root); R.art = art(cv, v.key, { phase: 3, dead: true, still: calm, three: true, look: "trophy", inset: { top: 6, bottom: 6 } }); panel(); }
  }

  /* ------------------------------------------------------------------ the fight (full screen) ------------------------------------------------------------------ */
  var F = null;
  /* test: { key, hp } for the owner's command area: a practice run against any boss, starting at that share of health */
  function start(practice, test) {
    if (F || SHOW) return;
    if (!LV.hasSession()) { EV.go("signin"); return; }
    var st = S.st, R = rules();
    if (!practice) {
      if (!st) { say(S.setup ? "Attacks are almost ready. You can do a practice run for now." : "The boss has not answered yet. Please try again.", true); return; }
      if (needSquad(st)) { say("Only squads can damage the boss. Join or create a squad first.", true); return; }
      if (!(Number((st.me || {}).runs_left) > 0)) { say("You have used your " + R.runs_day + " attacks for today.", true); return; }
    }
    var g = pickGeneral(R.q_n);
    if (!g) { say("The questions could not load. Refresh the page.", true); return; }
    var L = deviceMonth(), key = practice && test && BOSS[test.key] ? test.key : st ? st.boss.key : L.key;
    var hpMax = practice || !st ? PRACTICE_HP : Number(st.boss.hp_max) || 1, hpLeft = practice || !st ? Math.round(PRACTICE_HP * (test && test.hp > 0 && test.hp <= 1 ? test.hp : 1)) : Math.max(0, Number(st.boss.hp_left) || 0);
    F = { practice: !!practice, ref: "general", key: key, month: st ? st.month : L.month, title: "General knowledge", qs: g.qs, R: R, i: 0, k: 0, best: 0, total: 0, marks: [], ms: [], said: [], per: [], seen: 0,
      phase: "", timers: [], hpMax: hpMax, hp0: hpLeft, floor: practice || !st || st.boss.defeated_at ? 0 : Math.min(hpLeft, Math.max(0, Number(st.boss.floor_left) || 0)), down: !practice && !!(st && st.boss.defeated_at),
      look: practice || !st ? 1 : Number(st.boss.phase) || 1, still: still(), sent: false, sending: false, failed: false, left: false, ask: false, pend: null, runsLeft: st ? Number((st.me || {}).runs_left) || 0 : 0, runs0: st ? Number((st.me || {}).runs) || 0 : 0, dmg0: st ? Number((st.me || {}).damage) || 0 : 0, startedAt: Date.now() };
    openStage();
  }
  function after(ms, fn) { var f = F, id = setTimeout(function () { if (F === f) fn(); }, ms); if (f) f.timers.push(id); return id; }
  function live(t) { var l = document.getElementById("bsLive"); if (l) l.textContent = t; }
  function hpNow() { var f = F; return f.down ? 0 : Math.max(f.floor, f.hp0 - f.total); }
  function lookNow() { var f = F, p = 100 * hpNow() / f.hpMax; return Math.max(f.look, p <= 33 ? 3 : p <= 66 ? 2 : 1); }
  function openStage() {
    css(); var f = F, B = bossOf(f.key);
    if (PG && PG.art) { PG.art.stop(); PG.art = null; PG.html = ""; }              /* the page is covered: it rests, and the 3D moves into the fight */
    var root = document.createElement("div"); root.id = "bsRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", (f.practice ? "Practice run against " : "Boss fight: ") + B.name); root.tabIndex = -1;
    root.style.setProperty("--bsC", B.c);
    root.innerHTML = '<div class="bsTop" id="bsTop"><div class="bsTopIn"><div class="bsHead"><b>' + esc(B.name) + "</b>" + (f.practice ? '<span class="pill teal">Practice</span>' : '<span class="pill gold" id="bsLook">Phase ' + f.look + "</span>") + sndBtn() + '<button type="button" id="bsX">Leave</button></div>' +
      '<div class="bsHpRow"><div id="bsHpBox">' + hpBar(pct(hpNow(), f.hpMax), f.down, f.practice ? "Practice shadow health" : "Boss health") + '</div><span id="bsHpTxt"></span></div></div></div>' +
      '<div class="bsArena" id="bsArena"><canvas id="bsFArt" aria-hidden="true"></canvas><div class="bsVig" id="bsVig"></div><div class="bsGlow" id="bsGlow"></div><span class="bsChip bsL" id="bsCombo">Combo <b>\u00d71</b></span><span class="bsChip bsR" id="bsDmg">Damage <b>0</b></span></div>' +
      '<div class="bsMain" id="bsMain"></div><div class="bsFoot" id="bsFoot" hidden></div><button type="button" class="bsSkip" id="bsSkip" hidden>Skip</button><p class="sr" id="bsLive" role="status" aria-live="polite"></p>';
    var old = document.getElementById("bsRoot"); if (old) old.remove();
    document.body.appendChild(root); document.body.classList.add("bsOpen"); f.root = root;
    try { root.focus({ preventScroll: true }); } catch (e) { }
    f.art = art($("#bsFArt", root), f.key, { phase: f.look, dead: f.down, still: f.still, cap: 1.5, intro: !f.down, three: true, look: "husk", hp: hpNow() / f.hpMax, inset: { top: 0, bottom: 8 } });      /* a little softer than the page picture: the fight has to stay smooth on a phone */
    f.lookShown = f.look; f.hpShown = hpNow() / f.hpMax;
    root.addEventListener("click", function (e) {
      if (e.target.closest("#bsStay")) { askClose(true); return; }
      if (e.target.closest("#bsQuit")) { quit(); return; }
      if (f.ask) return;
      if (e.target.closest("#bsSnd")) { sfx("click"); sndPanel(f.root); return; }
      if (e.target.closest("#bsSkip") || ((e.target.closest("#bsArena") || e.target.closest(".bsFilm")) && f.cine)) { skipCine(); return; }
      if (e.target.closest("#bsGo")) { submit(false); return; }
      if (e.target.closest("#bsOpt")) { showOptions(); return; }
      var pick = e.target.closest("[data-bs-pick]"); if (pick) { submit(false, +pick.getAttribute("data-bs-pick")); return; }
      if (e.target.closest("#bsX")) { leave(); return; }
      if (e.target.closest("#bsDone")) { done(); return; }
      if (e.target.closest("#bsRetrySend")) { send(true); return; }
      if (e.target.closest("#bsGiveUp")) { closeFight(); if (PG) { PG.html = ""; paint(); } if (signedIn()) refresh(true); return; }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.id === "bsA" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat && !f.ask) submit(false); return; }
      if (/^[1-4]$/.test(e.key) && e.target.id !== "bsA" && f.opts && f.phase === "q" && !f.ask && !e.repeat && f.opts[+e.key - 1] != null) { e.preventDefault(); submit(false, +e.key - 1); return; }
      if (e.key !== "Tab") return;        /* keep the keyboard inside the fight (inside the question about leaving while it is open) */
      var c = [].slice.call((f.ask ? $("#bsAsk", root) : root).querySelectorAll("button,textarea")).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!c.length) return; var a = c[0], z = c[c.length - 1];
      if (e.shiftKey && (document.activeElement === a || c.indexOf(document.activeElement) < 0)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (document.activeElement === z || (c.indexOf(document.activeElement) < 0 && document.activeElement.id !== "bsMain"))) { e.preventDefault(); a.focus(); }
    });
    /* Escape asks the same question as the Leave button (and closes that question again: the safe choice) */
    f.onKey = function (e) { if (e.key !== "Escape" || F !== f) return; e.preventDefault(); e.stopPropagation(); if (f.cine && !f.ask) skipCine(); else leave(); };
    document.addEventListener("keydown", f.onKey, true);
    /* closing the tab in the middle of a real attack: the browser asks first, in its own words */
    f.onUnload = function (e) { if (F === f && !f.practice && f.seen > 0 && !f.sent && !f.failed) { e.preventDefault(); e.returnValue = ""; return ""; } };
    window.addEventListener("beforeunload", f.onUnload);
    /* a phone keyboard covers the bottom of the page: keep the whole fight inside the part that is still visible */
    var vv = window.visualViewport;
    f.fit = function () { var hgt = vv ? vv.height : window.innerHeight; if (vv) { root.style.height = vv.height + "px"; root.style.top = vv.offsetTop + "px"; } root.classList.toggle("bsTight", hgt < 560); };
    if (vv) { vv.addEventListener("resize", f.fit); vv.addEventListener("scroll", f.fit); } window.addEventListener("resize", f.fit); f.fit();
    hud();
    /* the entrance: the boss arrives, its name, then 3, 2, 1 */
    f.phase = "count";
    /* practice runs always show the full film: the short repeat version is only for real attacks later the same day */
    var short = f.practice ? false : watched("intro:" + f.key), dur = cineMs(f.key, "intro", short);
    $("#bsMain", root).innerHTML = '<div class="bsIn"><div class="bsCount"><span class="bsK">' + (f.practice ? "Practice run" : f.down ? "Already beaten" : "Phase " + f.look + " \u00b7 " + PHASE[f.look]) + " \u00b7 " + esc(B.theme) + "</span><h2>" + (f.practice ? "Practice run" : "Attack!") + " " + esc(B.short) + '</h2>' + (TAG[f.key] ? '<p class="bsTag">' + esc(TAG[f.key]) + "</p>" : "") + '<div class="bsNumBig" id="bsNum" aria-hidden="true"></div><p class="bsSoft">' + f.R.q_n + " general knowledge questions \u00b7 " + f.R.q_secs + " seconds each</p><p class=\"bsSoft\">" +
      (f.practice ? "This is a practice shadow. Nothing is recorded." : f.down ? "The boss is beaten. Your damage still counts on the tables." : "Right answers in a row hit harder. Stuck? Press Show options.") + '</p><p class="bsCountTip"><b>Beat it:</b> ' + esc(B.tip) + "</p></div></div>";
    live((f.practice ? "Practice run. " : "Attack. ") + f.R.q_n + " general knowledge questions, " + f.R.q_secs + " seconds each. Get ready.");
    /* the arrival: in 3D when that is ready in time, else the still picture with a shorter wait. The question clock starts
       only when this is over (or skipped): showQ is what starts it. */
    f.cine = "wait"; f.goAt = f.cineEnd = Date.now() + 30000; cineOn(f, true);
    var plain = function () { if (F !== f || f.cine !== "wait") return; f.cine = "still"; speakLine(f, introLine(f), short ? 1500 : 2400); f.goAt = f.cineEnd = Date.now() + (short ? 1800 : 3200); };
    var in3d = function () {
      f.art.when3d(4200, function () {
        if (F !== f || f.cine !== "wait" || f.phase !== "count") return;
        if (f.down || !f.art.cine("intro", short, function () { if (F === f && f.cine === "intro") arrive(f, short); })) { plain(); return; }
        f.cine = "intro"; f.cineEnd = Date.now() + dur; f.goAt = f.cineEnd + 5000;          /* the picture says when it has finished; this is only in case it cannot */
        var aIn = AU(); if (aIn) aIn.enter(f.key);
        bossTalk(f, 1.7);                                                            /* it introduces itself, in its own voice */
      }, plain);
    };
    if (FILMS[f.key] && !f.still && !f.down) {
      f.cine = "film"; f.goAt = f.cineEnd = Date.now() + 60000;
      var aF = AU(); if (aF) aF.stopLoop();
      var later = short && f.look > 1 && PHASES[f.key] && !watched("phase:" + f.key + ":" + f.look);
      f.film = playFilm(f.root, f.key, later ? "p" + f.look : "in", short && !later, function (ok) {
        if (F !== f || f.cine !== "film") return; f.film = null;
        if (ok) { f.cine = "talk"; f.goAt = Date.now() + 3000; } else { f.cine = "wait"; f.goAt = f.cineEnd = Date.now() + 30000; in3d(); }
        frame();
      });
    } else in3d();
    f.loop = setInterval(frame, 100); frame();
  }
  /* the arena takes the whole screen for a cutscene, with a Skip button */
  /* the entrance has played: the boss introduces itself in its own voice, then the countdown */
  function arrive(f, short) {
    f.cine = "talk";
    speakLine(f, introLine(f), short ? 1900 : 2900);
    f.goAt = Date.now() + (short ? 1900 : 2900);
    frame();
  }
  function cineOn(f, movie) { f.root.classList.remove("bsShake"); f.root.classList.add("bsCine"); if (movie) f.root.classList.add("bsMovie"); var k = $("#bsSkip", f.root); if (k) k.hidden = false; }
  function cineOff(f) { if (!f || !f.root) return; f.cine = ""; f.root.classList.remove("bsCine", "bsOutro", "bsMovie"); var k = $("#bsSkip", f.root); if (k) { if (document.activeElement === k) try { f.root.focus({ preventScroll: true }); } catch (e) { } k.hidden = true; } var t = $("#bsTitle", f.root); if (t) t.remove(); }
  function skipCine() {
    var f = F; if (!f || !f.cine) return;
    if (f.phaseDone) { if (f.film) f.film.stop(); f.phaseDone(true); return; }
    if (f.film) { f.film.stop(); f.film = null; if (f.phase === "count") f.cine = "talk"; }
    if (f.phase === "count") { if (f.art) f.art.skip(); f.goAt = Date.now(); frame(); return; }
    if (f.phase === "outro" && f.outroDone) { if (f.art) f.art.skip(); f.outroDone(); }
  }
  function hud(hitNow) {
    var f = F; if (!f || !f.root) return; var left = hpNow(), p = pct(left, f.hpMax), look = lookNow();
    var box = $("#bsHpBox", f.root), bar = box && box.firstChild, i = bar && bar.querySelector("i"), tr = bar && bar.querySelector("s");
    if (i) i.style.width = p + "%"; if (tr) tr.style.width = p + "%";
    if (bar) { bar.className = hpClass(p, f.down); bar.setAttribute("aria-valuenow", p); bar.setAttribute("aria-valuetext", p + " percent health left"); }
    if (box && hitNow && !f.still) { box.classList.remove("bsHit"); void box.offsetWidth; box.classList.add("bsHit"); }
    var tx = $("#bsHpTxt", f.root); if (tx) tx.textContent = f.down ? "Beaten" : num(left) + " / " + num(f.hpMax);
    var lk = $("#bsLook", f.root); if (lk) lk.textContent = f.down ? "Beaten" : "Phase " + look;
    var cb = $("#bsCombo", f.root), mult = multOf(f.k, f.R);
    if (cb) { var was = cb.getAttribute("data-m"); cb.innerHTML = (f.k >= 2 ? "\uD83D\uDD25 " : "") + "Combo <b>\u00d7" + mult + "</b>"; cb.setAttribute("data-m", mult); cb.classList.toggle("bsHot", f.k >= 2); if (was && was !== String(mult) && mult > 1 && !f.still) { cb.classList.remove("bsPop"); void cb.offsetWidth; cb.classList.add("bsPop"); } }
    var dm = $("#bsDmg", f.root); if (dm) dm.innerHTML = "Damage <b>" + num(f.total) + "</b>";
    if (f.art && f.hpShown !== left / f.hpMax) { f.hpShown = left / f.hpMax; f.art.set({ hp: f.hpShown }); }          /* pushed back as its health goes */
    /* the boss gets angrier: a new look, a wave of light, and a banner across the arena */
    if (f.art && look !== f.lookShown) {
      var up = look > f.lookShown; f.lookShown = look; f.art.set({ phase: look });
      if (up && !f.down) { f.art.surge(); if (PHASES[f.key] && !f.still && hpNow() > 0) f.next = look; else angry(f, look); return "The boss is now " + PHASE[look].toLowerCase() + "."; }
    }
    return "";
  }
  function angry(f, look) {
    var L = LINES[f.key] || {};
    cry(PHASE[look].toUpperCase() + "!", (look > 2 ? L.ph3 : L.ph) || "Phase " + look + " of 3"); bossTalk(f, 1.3); sfx("surge");
  }
  /* the filmed change of phase, between two questions: no clock runs while it plays */
  function phaseFilm(f, then) {
    var look = f.next, a = AU(); f.next = 0; if (a) a.stopLoop();
    f.phase = "phase"; f.cine = "film"; cineOn(f, false);
    f.phaseDone = function (ok) {
      if (F !== f || f.phase !== "phase") return; f.film = null; f.phaseDone = null; cineOff(f);
      var m = AU(); if (m) m.loop(f.key);
      if (!ok) angry(f, look);
      then();
    };
    f.film = playFilm(f.root, f.key, "p" + look, false, function (ok) { if (f.phaseDone) f.phaseDone(ok); });
  }
  function cry(big, small) {
    var f = F, ar = f && f.root && $("#bsArena", f.root); if (!ar) return;
    [].forEach.call(ar.querySelectorAll(".bsCry"), function (x) { x.remove(); });
    var d = document.createElement("div"); d.className = "bsCry"; d.id = "bsCry"; d.setAttribute("aria-hidden", "true"); d.innerHTML = "<b>" + esc(big) + "</b><span>" + esc(small) + "</span>"; ar.appendChild(d);
    after(f.still ? 1200 : 1750, function () { if (d.parentNode) d.remove(); });
  }
  /* the boss says a line: a subtitle at the bottom of the arena, the line said out loud in its own voice
     (real speech, tuned per boss), its mouth moving. The subtitle stays for as long as it speaks. */
  function speakLine(f, text, ms) {
    var ar = f && f.root && $("#bsArena", f.root); if (!ar || !text) return;
    [].forEach.call(ar.querySelectorAll(".bsSpeak"), function (x) { x.remove(); });
    var d = document.createElement("div"); d.className = "bsSpeak"; d.setAttribute("role", "status");
    d.innerHTML = "<b>" + esc(bossOf(f.key).short) + "</b><span>\u201C" + esc(text) + "\u201D</span>";
    ar.appendChild(d);
    var a = AU(), secs = a && a.say && !f.still ? (a.say(f.key, text) || 0) : 0;
    if (secs) { if (f.art && f.art.talk) f.art.talk(Math.min(6, secs + .3)); }
    else bossTalk(f, f.still ? 1.2 : Math.min(2.6, (ms || 2400) / 1000), text.split(/\s+/).length);
    var show = Math.max(ms || 2400, secs * 1000 + 400);
    after(f.still ? Math.max(1800, show - 800) : show, function () { if (d.parentNode) d.remove(); });
  }
  function frame() {
    var f = F; if (!f || !f.root) return;
    if (!f.root.isConnected) { closeFight(); return; }
    if (f.ask) askTick();
    if (f.phase === "count") {
      var left = f.goAt - Date.now(), shownLeft = f.cine === "wait" ? 0 : (f.cine === "intro" ? f.cineEnd : f.goAt) - Date.now(), n = document.getElementById("bsNum"), txt = shownLeft > 0 && shownLeft <= 3050 ? String(Math.min(3, Math.ceil(shownLeft / 1000))) : "";
      if (left <= 0) { if (f.ask) { f.pend = showQ; return; } showQ(); return; }          /* the first question waits behind the question about leaving */
      if (n && n.textContent !== txt) { n.textContent = txt; if (txt) sfx("tick"); if (!f.still && txt) { n.classList.remove("bsTick"); void n.offsetWidth; n.classList.add("bsTick"); } }
      return;
    }
    if (f.phase !== "q") return;
    var ql = f.deadline - Date.now(), secs = Math.max(0, Math.ceil(ql / 1000)), se = document.getElementById("bsSecs"), tb = document.getElementById("bsTime");
    if (se && se.textContent !== secs + " s") { se.textContent = secs + " s"; se.classList.toggle("bsLow", secs <= 5); if ((secs === 10 || secs === 5) && !f.ask) live(secs + " seconds left."); }
    if (tb) { tb.classList.toggle("bsLow", secs <= 5); tb.classList.toggle("bsMid", secs > 5 && secs <= 10); tb.firstChild.style.width = Math.max(0, Math.min(100, ql / (f.R.q_secs * 10))) + "%"; }
    if (ql <= 0) submit(true);
  }
  function pipsHTML() {
    var f = F, h = "", i; for (i = 0; i < f.qs.length; i++) h += '<i class="' + (i < f.marks.length ? (f.marks[i] >= 1 && f.ms[i] >= f.R.q_floor_ms ? "bsPg" : f.marks[i] > 0 && f.ms[i] >= f.R.q_floor_ms ? "bsPp" : "bsPm") : i === f.i ? "bsPc" : "") + '"></i>';
    return h;
  }
  function showQ() {
    var f = F, q = f.qs[f.i], n = f.qs.length, root = f.root;
    if (f.cine) { if (f.art) f.art.skip(); cineOff(f); }
    f.phase = "q"; f.shownAt = Date.now(); f.deadline = f.shownAt + f.R.q_secs * 1000; f.seen = f.i + 1; shown(q);
    if (f.i === 0) { var a0 = AU(); if (a0) { a0.sfx("go"); a0.loop(f.key); } if (!f.still) cry("BEGIN!", "Question 1 of " + n); }
    var last = f.last;
    $("#bsMain", root).innerHTML = '<div class="bsIn"><p class="bsLast ' + (last ? (last.m >= 1 ? "bsG" : last.m > 0 ? "bsP" : "bsM") : "") + '" id="bsLast">' + (last ? esc(last.text) : "") + "</p>" +
      '<div class="bsHud"><span>Question <b>' + (f.i + 1) + "</b> of " + n + '</span><span class="bsPips" id="bsPips" aria-hidden="true">' + pipsHTML() + '</span><span class="bsSecs" id="bsSecs">' + f.R.q_secs + ' s</span></div><div class="bsTime" id="bsTime"><i></i></div>' +
      '<div class="bsQCard"><p class="bsTp">' + esc(q.sub + (q.tp ? " \u00b7 " + q.tp : "")) + '</p><p class="bsQ" id="bsQ">' + esc(q.q) + "</p></div></div>";
    var foot = $("#bsFoot", root);
    root.classList.remove("bsChoosing");
    if (foot.hidden || !$("#bsA", root)) {
      foot.hidden = false;
      foot.innerHTML = '<div class="bsFootIn"><div><label class="sr" for="bsA">Your answer</label><textarea id="bsA" rows="2" maxlength="600" placeholder="Type your answer, then press Enter" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-describedby="bsQ"></textarea></div><button class="btn gold" type="button" id="bsGo">Strike</button><button class="btn ghost sm bsOptBtn" type="button" id="bsOpt">\uD83D\uDCA1 Show options</button></div>';
    }
    var a = $("#bsA", root); a.value = ""; a.readOnly = false; $("#bsGo", root).disabled = false;
    f.opts = null; var ob = $("#bsOpt", root); if (ob) ob.hidden = false;
    $("#bsMain", root).scrollTop = 0;
    try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); }
    live((last ? last.text + " " : "") + "Question " + (f.i + 1) + " of " + n + ". " + q.sub + ". " + q.q);
    if (f.fit) f.fit(); frame();
  }
  function showOptions() {
    var f = F; if (!f || f.phase !== "q" || f.ask || f.opts) return;
    var q = f.qs[f.i], list = optionsFor(q), box = f.root && $("#bsMain .bsIn", f.root), btn = f.root && $("#bsOpt", f.root);
    if (!list || !box) { say("There are no options for this one. Type your best guess."); return; }
    f.opts = list; if (btn) btn.hidden = true;
    var d = document.createElement("div"); d.className = "bsOpts"; d.setAttribute("role", "group"); d.setAttribute("aria-label", "Answer options");
    d.innerHTML = '<p class="bsSoft">Pick one. A right pick does half damage and keeps your combo.</p>' + list.map(function (t, i) { return '<button type="button" class="bsOptA" data-bs-pick="' + i + '"><span aria-hidden="true">' + (i + 1) + "</span><b>" + esc(t) + "</b></button>"; }).join("");
    box.appendChild(d);
    /* make room: a smaller picture and no typing box, and the question stays at the top, above its four answers */
    f.root.classList.add("bsChoosing"); var foot = $("#bsFoot", f.root); if (foot) foot.hidden = true;
    var first = d.querySelector("button"); try { first.focus({ preventScroll: true }); } catch (e) { }          /* this also puts a phone keyboard away */
    var main = $("#bsMain", f.root), card = main && main.querySelector(".bsQCard"); if (card) main.scrollTop += card.getBoundingClientRect().top - main.getBoundingClientRect().top - 6;
    live("Four options. " + list.map(function (t, i) { return (i + 1) + ": " + t; }).join(". "));
  }
  function floater(cls, big, small) {
    var f = F, ar = f && f.root && $("#bsArena", f.root); if (!ar) return;
    [].forEach.call(ar.querySelectorAll(".bsFloat"), function (x) { x.remove(); });
    var d = document.createElement("div"); d.className = "bsFloat" + (cls ? " " + cls : ""); d.setAttribute("aria-hidden", "true"); d.innerHTML = esc(big) + (small ? "<small>" + esc(small) + "</small>" : "");
    if (!f.still) { d.style.left = (50 + Math.round((Math.random() - 0.5) * 24)) + "%"; d.style.setProperty("--bsTilt", Math.round((Math.random() - 0.5) * 12) + "deg"); }
    ar.appendChild(d);
    after(f.still ? FB_STILL : 1100, function () { if (d.parentNode) d.remove(); });
  }
  function pulse(id) { var f = F, e = f && f.root && $(id, f.root); if (e) { e.classList.remove("on"); void e.offsetWidth; e.classList.add("on"); } }
  function submit(auto, picked) {
    var f = F; if (!f || f.phase !== "q" || f.i >= f.qs.length) return;
    var took = Date.now() - f.shownAt;
    if (!auto && took < GUARD) return;                  /* a held key or a double tap must not answer the next question (and the server refuses answers this fast) */
    var a = document.getElementById("bsA"), q = f.qs[f.i], isPick = picked != null && !!f.opts && f.opts[picked] != null;
    var v = String(isPick ? f.opts[picked] : a ? a.value : "").trim().slice(0, 600);
    var m = isPick ? (v === q.a ? 0.5 : 0) : window.EVBossQuiz.judge(v, q) ? 1 : 0, t = Math.max(0, Math.min(600000, Math.round(took)));
    if (f.opts) [].forEach.call(f.root.querySelectorAll("[data-bs-pick]"), function (b) { var i = +b.getAttribute("data-bs-pick"); b.disabled = true; if (f.opts[i] === String(q.a)) b.classList.add("bsRight"); else if (i === picked) b.classList.add("bsWrong"); });
    var s = strike(m, t, f.k, f.R), room = Math.max(0, f.R.run_max - f.total), pts = Math.min(s.pts, room), had = f.k, wasDown = hpNow() <= 0;
    f.k = s.k; f.best = Math.max(f.best, f.k); f.total += pts; f.marks.push(m); f.ms.push(t); f.said.push(v); f.per.push(pts); f.i++;
    var text;
    if (m >= 1) text = "Question " + f.i + ": right. " + num(pts) + " damage" + (f.k >= 2 ? ", combo " + f.k + " in a row" : "") + ".";
    else if (m > 0) text = "Question " + f.i + ": half right. " + num(pts) + " damage. Your combo is safe.";
    else text = (auto ? "Time ran out. " : "") + "Question " + f.i + ": missed. The boss strikes back" + (had >= 2 ? " and your combo is lost." : ".");
    if (isPick && m > 0) text = "Question " + f.i + ": right pick. " + num(pts) + " damage. Your combo is safe.";
    if (m < (isPick ? 0.5 : 1)) text += " The answer: " + brief(q.a);
    f.last = { m: m, text: text, auto: !!auto };
    f.phase = "fb"; if (a) a.value = "";
    var go = document.getElementById("bsGo"); if (go) go.disabled = true;
    var lastEl = document.getElementById("bsLast"); if (lastEl) { lastEl.textContent = text; lastEl.className = "bsLast " + (m >= 1 ? "bsG" : m > 0 ? "bsP" : "bsM"); }
    var pp = document.getElementById("bsPips"); if (pp) pp.innerHTML = pipsHTML();
    if (pts > 0) {
      f.art.hit(m >= 1 ? Math.min(1, 0.72 + f.k * 0.07) : 0.5, null, null, f.k);
      floater(m >= 1 ? (f.k >= 3 ? "bsCrit" : "") : "bsHalf", "\u2212" + num(pts), m >= 1 ? (f.k >= 2 ? "Combo \u00d7" + (s.mult / 100) : "Hit!") : isPick ? "Right pick" : "Half right");
      if (!f.still) pulse("#bsGlow");
      sfx(m >= 1 ? "hit" : "half"); if (m >= 1 && f.k >= 2 && f.k > had) sfx("combo");
    } else {
      f.art.attack(); floater("bsMiss", had >= 2 ? "Combo lost" : "Miss", "The boss strikes back"); pulse("#bsVig");
      sfx("miss");
      if (!f.still) { f.root.classList.remove("bsShake"); void f.root.offsetWidth; f.root.classList.add("bsShake"); }
    }
    var more = hud(pts > 0); live(text + (more ? " " + more : ""));
    if (m >= 1 && f.k > had && !f.still && (f.k === 2 || f.k === 4 || f.k >= 6)) cry("COMBO \u00d7" + (s.mult / 100), f.k >= 6 ? "On fire!" : "Keep it going!");
    if (!wasDown && hpNow() <= 0 && f.practice && !f.fell) { f.fell = true; f.art.surge(); cry("DOWN!", "Finisher at the end"); }
    if (f.ask) askPaint();
    after(f.still ? FB_STILL : FB_MS, step);
  }
  /* after an answer: the next question, or the end. While the question about leaving is open the next question waits (it is not shown). */
  function step() {
    var f = F; if (!f) return;
    if (f.next && !f.ask && hpNow() > 0) { phaseFilm(f, step); return; }
    if (f.i >= f.qs.length) { if (f.ask) askClose(false); finish(); return; }
    if (f.ask) { f.pend = step; askPaint(); return; }
    showQ();
  }

  /* ---- "Leave the fight?": the same screen for the Leave button, the Escape key and the Back button ---- */
  function leave() {
    var f = F; if (!f) return;
    if (f.ask) { askClose(true); return; }                              /* pressed again: stay (the safe choice) */
    if (f.phase === "end") { done(); return; }                          /* the run is over and counted: nothing to ask */
    if (f.phase === "send") return;                                     /* being sent: a moment */
    if (f.phase === "outro") { skipCine(); return; }                    /* the run is over and counted: nothing to ask */
    if (f.phase === "fail") { var b = $("#bsRetrySend", f.root) || $("#bsGiveUp", f.root); if (b) try { b.focus(); } catch (e) { } return; }
    askOpen();
  }
  function askBody() {
    var f = F, R = f.R, n = f.qs.length, did = f.said.length, rest = n - did, h, clock = "";
    if (f.phase === "q") clock = '<p class="bsAskClock"><span aria-hidden="true">\u23F1 </span>The clock does not stop: <b id="bsAskSecs">' + Math.max(0, Math.ceil((f.deadline - Date.now()) / 1000)) + " s</b> left for this question.</p>";
    else if (f.seen > 0) clock = '<p class="bsAskClock" id="bsAskWait">' + (f.last && f.last.auto ? "Time ran out on question " + f.i + " while you were deciding, so it was marked as missed. " : "") + "The next question waits until you choose.</p>";
    if (f.practice) return "<p>This is a practice run. Nothing is recorded, so <b>leaving costs nothing</b>.</p>" + clock;
    if (!f.seen) return "<p>The attack has not started yet, so <b>leaving now costs nothing</b>. You keep all " + f.runsLeft + " of today\u2019s attacks.</p>";
    h = '<p><b>If you leave now:</b></p><ul class="bsAskL"><li>This attack ends and <b>uses 1 of today\u2019s ' + R.runs_day + " attacks</b>. You will have " + Math.max(0, f.runsLeft - 1) + " left today.</li>" +
      (f.total > 0 ? "<li>The <b>" + num(f.total) + " damage</b> you have done so far still counts for you and your squad.</li>" : "<li>You have done no damage yet, so this attack will count as <b>0 damage</b>.</li>") +
      "<li>The " + (rest === 1 ? "1 question you have not answered counts" : rest + " questions you have not answered count") + " as missed.</li></ul>";
    return h + clock;
  }
  function askOpen() {
    var f = F; if (!f || f.ask || !f.root) return;
    f.ask = true; f.root.classList.add("bsAsking");
    var d = document.createElement("div"); d.id = "bsAsk"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "bsAskT"); d.setAttribute("aria-describedby", "bsAskB");
    d.innerHTML = '<div class="bsAskIn"><h2 id="bsAskT">Leave the fight?</h2><div id="bsAskB" style="display:grid;gap:10px">' + askBody() + '</div><div class="bsAskBtns"><button class="btn gold" type="button" id="bsStay">Keep fighting</button><button class="btn ghost" type="button" id="bsQuit">Leave the fight</button></div></div>';
    f.root.appendChild(d);
    ["#bsTop", "#bsArena", "#bsMain", "#bsFoot"].forEach(function (s) { var e = $(s, f.root); if (e) { e.setAttribute("inert", ""); e.setAttribute("aria-hidden", "true"); } });
    try { $("#bsStay", d).focus({ preventScroll: true }); } catch (e) { }
    live("Leave the fight? " + $("#bsAskB", d).textContent.replace(/\s+/g, " ").trim());
  }
  function askPaint() { var f = F, b = f && f.root && $("#bsAskB", f.root); if (b) b.innerHTML = askBody(); }
  function askTick() { var f = F, e = f && f.root && $("#bsAskSecs", f.root); if (e && f.phase === "q") { var t = Math.max(0, Math.ceil((f.deadline - Date.now()) / 1000)) + " s"; if (e.textContent !== t) e.textContent = t; } }
  function askClose(resume) {
    var f = F; if (!f || !f.ask) return;
    f.ask = false; f.root.classList.remove("bsAsking"); var d = $("#bsAsk", f.root); if (d) d.remove();
    ["#bsTop", "#bsArena", "#bsMain", "#bsFoot"].forEach(function (s) { var e = $(s, f.root); if (e) { e.removeAttribute("inert"); e.removeAttribute("aria-hidden"); } });
    var fn = f.pend; f.pend = null;
    if (!resume) return;
    if (fn) { fn(); return; }
    var a = f.phase === "q" ? $("#bsA", f.root) : null;
    try { (a || f.root).focus({ preventScroll: true }); } catch (e) { }
    live("You are still in the fight.");
  }
  function quit() {
    var f = F; if (!f) return;
    askClose(false);
    f.timers.forEach(function (id) { clearTimeout(id); }); f.timers = [];
    if (f.phaseDone) { if (f.film) f.film.stop(); f.film = null; f.phaseDone = null; cineOff(f); }
    if (!f.seen) { closeFight(); if (PG) { PG.html = ""; paint(); } return; }          /* still in the 3, 2, 1: nothing has happened yet */
    f.left = f.i < f.qs.length; finish();          /* (all answered already: the run is simply complete) */
  }

  /* ---- the end of a run ---- */
  /* what is kept of a run: only the questions that appeared on screen (answered, timed out, or on screen when the student left) */
  function record(f) {
    var c = calc(f.marks, f.ms, f.R), did = f.said.length, reached = Math.min(f.qs.length, Math.max(did, f.seen));
    return { v: 2, practice: f.practice, key: f.key, month: f.month, ref: "general", title: f.title, damage: c.damage, combo: c.combo, at: Date.now(), added: 0, left: f.left ? 1 : 0, of: f.qs.length,
      qs: f.qs.slice(0, reached).map(function (q, i) { var ans = i < did; return { ref: q.ref, i: q.i, sub: q.sub, q: q.q, a: q.a, said: ans ? f.said[i] : "", m: ans ? (f.ms[i] < f.R.q_floor_ms ? 0 : f.marks[i]) : 0, pts: ans ? c.per[i] || 0 : 0, fast: ans && f.ms[i] < f.R.q_floor_ms && f.marks[i] > 0 ? 1 : 0, un: ans ? 0 : 1 }; }) };
  }
  function pad(f) { while (f.marks.length < f.R.q_n) { f.marks.push(0); f.ms.push(0); } }          /* questions that were not reached count as missed */
  function endHTML(r, kind, f) {
    var B = bossOf(f.key), n = r.qs.length, rights = r.qs.filter(function (q) { return q.m >= 1; }).length, title, line, ic;
    if (kind === "kill") { ic = "\uD83C\uDFC6"; title = "The final blow!"; line = "damage. " + esc(B.short) + " is beaten!"; }
    else if (kind === "practice") { ic = "\uD83C\uDFAF"; title = hpNow() <= 0 ? "The practice shadow is down!" : f.left ? "Practice run ended" : "Practice run finished"; line = "damage. Nothing was recorded."; }
    else if (kind === "left") { ic = "\uD83D\uDEAA"; title = "You left the fight"; line = "damage. Your attack was counted and it used one of today\u2019s attacks."; }
    else { ic = "\u2694\uFE0F"; title = "Attack finished"; line = "damage."; }
    return '<div class="bsIn"><div class="bsEnd' + (kind === "kill" ? " bsWin" : "") + '" id="bsEnd"><span class="bsIc" aria-hidden="true">' + ic + "</span><h2>" + title + '</h2><div class="bsBig" id="bsEndDmg">' + num(r.damage) + "</div><p>" + line + "</p>" +
      '<div class="bsStats"><span class="pill">' + rights + " of " + n + ' right</span><span class="pill">Best combo \u00d7' + multOf(r.combo, f.R) + "</span>" + (kind === "practice" ? "" : '<span class="pill">' + plural(Math.max(0, f.runsLeft - 1), "attack", "attacks") + " left today</span>") + "</div>" +
      '<button class="btn gold" type="button" id="bsDone">' + (kind === "kill" ? "See the victory" : "Continue") + "</button></div></div>";
  }
  function endShow(r, kind) {
    var f = F; f.phase = "end";
    if (kind === "kill") sfx("reward");
    $("#bsMain", f.root).innerHTML = endHTML(r, kind, f);
    live($("#bsEnd", f.root).textContent.replace(/\s+/g, " ").replace(/Continue$|See the victory$/, "").trim());
    var b = $("#bsDone", f.root); if (b) try { b.focus({ preventScroll: true }); } catch (e) { }
    after(kind === "kill" ? WIN_MS : f.still ? END_STILL : END_MS, done);
  }
  function finish() {
    var f = F; if (!f) return;
    f.phase = "send";
    var foot = $("#bsFoot", f.root); if (foot) { foot.hidden = true; foot.innerHTML = ""; }
    f.rec = record(f); pad(f);
    if (f.practice) { LAST = f.rec; store().last = f.rec; save(); outro(f.rec, "practice"); return; }
    send();
  }
  /* the short scene before the result: it staggers or strikes back by how the run went; a beaten boss comes apart.
     It never touches what was counted: a real run has already been answered by the server when this starts. */
  function outro(r, end) {
    var f = F; if (!f) return;
    var aOut = AU(); if (aOut) aOut.stopLoop();                                     /* the battle music bows out here */
    var rights = r.qs.filter(function (q) { return q.m >= 1; }).length, fall = end === "kill" || (f.practice && f.fell), kind = fall ? "fall" : rights >= 6 ? "stagger" : rights <= 3 ? "strike" : "clash";
    var over = function () { if (F !== f || f.phase !== "outro") return; clearTimeout(f.outroT); f.outroDone = null; cineOff(f); if (fall) f.art.set({ dead: true }); endShow(r, end); };
    if (end === "kill") { store().seenWinCine = f.month; save(); }
    if (fall && FILMS[f.key] && !f.still && !f.left) {
      f.phase = "outro"; f.cine = "film"; f.outroDone = over; cineOn(f, false); f.root.classList.add("bsOutro");
      $("#bsMain", f.root).innerHTML = ""; live(bossOf(f.key).short + " is beaten.");
      f.film = playFilm(f.root, f.key, "out", !f.practice && watched("fall:" + f.key), function () { f.film = null; over(); });
      return;
    }
    if (f.still || f.left || (f.down && !fall) || !f.art.cine) { if (fall) { f.art.defeat(); f.art.party(true); if (aOut) aOut.defeat(f.key); } endShow(r, end); return; }
    var short = f.practice && fall ? false : watched((fall ? "fall:" : "outro:") + f.key);
    f.phase = "outro";
    var played = f.art.cine(kind, short, over);
    if (!played) { if (fall) { f.art.defeat(); f.art.party(true); if (aOut) aOut.defeat(f.key); } f.phase = "send"; endShow(r, end); return; }          /* no 3D: the still picture and the result */
    f.cine = "outro"; f.outroDone = over; cineOn(f, fall); f.root.classList.add("bsOutro");
    var say = fall ? (f.practice ? ["Practice finisher \u00b7 nothing is recorded", "It comes apart!"] : ["The final blow", (LINES[f.key] || {}).fall || (bossOf(f.key).short + " is beaten!")]) : kind === "stagger" ? ["Great run", "It staggers!"] : kind === "strike" ? ["Next time", "It strikes back!"] : ["Good fight", "Still standing"];
    if (fall) { speakLine(f, (LINES[f.key] || {}).fall, 2600); }                 /* its last words, in its own voice */
    var t = document.createElement("div"); t.id = "bsTitle"; t.className = "bsTitle"; t.innerHTML = "<span>" + esc(say[0]) + "</span><b>" + esc(say[1]) + "</b>"; $("#bsArena", f.root).appendChild(t);
    $("#bsMain", f.root).innerHTML = "";
    live(say[0] + ". " + say[1]);
    f.outroT = after(cineMs(f.key, kind, short) + 5000, over);
  }
  /* sends one run once. It works with or without the fight on screen, so a student who walks away still has the run counted.
     again = the first try got no answer: the server may still have counted it, so ask before sending it a second time. */
  function post(f, again) {
    f.sending = true;
    function hit() { return rpc("eduverse_boss_hit", { p_ref: "general", p_marks: f.marks.slice(0, f.R.q_n), p_ms: f.ms.slice(0, f.R.q_n) }); }
    var ask = !again ? hit() : rpc("eduverse_boss_state").then(function (st) {
      var me = (st && st.me) || {};
      if (!(Number(me.runs) > f.runs0 && Number(me.damage) - f.dmg0 === f.rec.damage)) return hit();
      return { state: st, damage: f.rec.damage, combo: f.rec.combo, killing: !!(st.boss && st.boss.final_me), shield: !!(st.boss && st.boss.shield), applied: f.rec.damage };
    });
    return ask.then(function (res) {
      f.sending = false; f.sent = true;
      var r = f.rec; delete r.wait;
      if (res && typeof res === "object") {
        if (Number(res.damage) >= 0) r.damage = Number(res.damage); if (Number(res.combo) >= 0) r.combo = Number(res.combo);
        if (Array.isArray(res.per)) r.qs.forEach(function (q, i) { if (!q.un) q.pts = Number(res.per[i]) || 0; });
        r.killing = !!res.killing; r.shield = !!res.shield; r.applied = Number(res.applied) || 0; r.down = f.down;
        if (res.state) take(res.state);
      }
      LAST = r; store().last = r; if (r.killing) store().seenDef = "";      /* the student who beat it sees it fall */
      save(); S.topAt = 0;
      if (changed()) { fire("ev-boss"); fire("ev-ranks"); }
      return r;
    }, function (e) { f.sending = false; throw e; });
  }
  function send(again) {
    var f = F; if (!f || f.sending) return; f.phase = "send"; f.failed = false;
    $("#bsMain", f.root).innerHTML = '<div class="bsIn"><div class="bsEnd"><h2>The dust settles\u2026</h2><p role="status">Counting your damage.</p></div></div>';
    live("Counting your damage.");
    post(f, again).then(function (r) {
      if (F !== f) return;
      if (r.killing) { f.down = true; hud(); }
      outro(r, r.killing ? "kill" : f.left ? "left" : "hit");
    }, function (e) {
      if (F !== f) return; f.phase = "fail"; f.failed = true;
      var gone = e.setup, msg = gone ? "Attacks are almost ready: the last step of setting up the boss is not finished yet. This run could not be counted." : (e.message || "Could not send your attack.");
      $("#bsMain", f.root).innerHTML = '<div class="bsIn"><div class="bsEnd"><h2>Your attack was not counted yet</h2><p id="bsFail" role="alert">' + esc(msg) + '</p><div class="bsRow2">' + (gone ? "" : '<button class="btn gold" type="button" id="bsRetrySend">Try again</button>') + '<button class="btn ghost" type="button" id="bsGiveUp">' + (gone ? "Back to the boss" : "Leave without counting it") + "</button></div></div></div>";
      live(msg); var b = $("#bsRetrySend", f.root) || $("#bsGiveUp", f.root); if (b) try { b.focus(); } catch (x) { }
      if (gone) { S.setup = true; S.setupAt = Date.now(); S.st = null; }
    });
  }
  function done() {
    closeFight();
    if (EV.route && EV.route.name === "boss" && PG) { PG.html = ""; paint(); var res = document.getElementById("bsRes"); if (res) { try { res.focus({ preventScroll: true }); } catch (e) { } try { res.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" }); } catch (e) { } } }
    if (signedIn()) refresh(true);
  }
  function closeFight() {
    var f = F; if (!f) return; F = null;
    if (f.film) f.film.stop();
    var aC = AU(); if (aC) aC.stopLoop();
    sndClose();
    clearInterval(f.loop); f.timers.forEach(function (id) { clearTimeout(id); });
    if (f.art) f.art.stop();
    if (f.onKey) document.removeEventListener("keydown", f.onKey, true);
    if (f.onUnload) window.removeEventListener("beforeunload", f.onUnload);
    var vv = window.visualViewport; if (vv && f.fit) { vv.removeEventListener("resize", f.fit); vv.removeEventListener("scroll", f.fit); } if (f.fit) window.removeEventListener("resize", f.fit);
    if (f.root && f.root.parentNode) f.root.parentNode.removeChild(f.root);
    document.body.classList.remove("bsOpen");
    if (PG) PG.html = "";                                                          /* the page draws its picture again */
  }
  /* the student went to another page in the middle of a fight. That is leaving too: a real attack whose first question
     had appeared is sent with what was answered (it uses one of the day's attacks); anything else simply closes. */
  function leavePage() {
    if (SHOW) SHOW.close();
    var f = F; if (!f) return;
    if (f.practice || !f.seen || f.sent || f.failed || f.phase === "end") { closeFight(); return; }
    if (!f.sending) {
      f.left = true; f.rec = record(f); pad(f); f.rec.wait = 1; LAST = f.rec; store().last = f.rec; save();
      post(f).then(function (r) { try { EV.toast("You left the fight. Your attack was counted: " + num(r.damage) + " damage."); } catch (e) { } if (PG) { PG.html = ""; paint(); } },
        function () { var r = f.rec; delete r.wait; r.lost = 1; if (LAST === r) { store().last = r; save(); } try { EV.toast("You left the fight. No answer came back for your attack. Your attacks left show on the Boss page."); } catch (e) { } if (PG) { PG.html = ""; paint(); } });
    }
    closeFight();
  }

  /* ------------------------------------------------------------------ the compact card for the Arena page ------------------------------------------------------------------ */
  function cardHTML() {
    css();
    var st = signedIn() ? S.st : null, L = deviceMonth(), key = st ? st.boss.key : L.key, B = bossOf(key), down = !!(st && st.boss.defeated_at), phase = st ? Number(st.boss.phase) || 1 : 1;
    var hp = st ? pct(st.boss.hp_left, st.boss.hp_max) : 100, left = st ? Number((st.me || {}).runs_left) || 0 : 0, need = needSquad(st);
    if (signedIn() && !st && !S.loading) refresh(false);
    minisSoon();
    return '<div class="card bsMiniCard" id="bsArenaCard"><canvas data-bs-art="' + key + '" data-bs-phase="' + phase + '" data-bs-dead="' + (down ? 1 : 0) + '" width="112" height="112" aria-hidden="true"></canvas><div class="bsMiniT">' +
      '<span class="eyebrow"><b>Monthly boss</b> \u00b7 ' + esc(monthName(st ? st.month : L.month)) + "</span><h3>" + esc(B.name) + "</h3>" +
      (st ? hpBar(hp, down) + '<p class="small muted">' + (down ? "Beaten! Attacks still count on the tables" : hp + "% health left") + " \u00b7 " + esc(leftText(secsNow(st.ends_in_secs))) + " \u00b7 your damage: <b style=\"color:var(--ivory)\">" + num((st.me || {}).damage) + "</b>" + (need ? " \u00b7 only squads can attack" : "") + "</p>"
          : '<p class="small muted">' + (S.setup ? "Attacks are almost ready. You can meet the boss and try a practice run." : !signedIn() ? "Everyone on EduVerse fights the same boss each month." : S.err ? esc(S.err) : "Checking on the boss\u2026") + " \u00b7 " + esc(leftText(L.ends)) + "</p>") +
      '<div class="bsRow2"><a class="btn gold sm" href="#boss">' + (need ? "\uD83D\uDC65 Join a squad to attack" : st && left ? "\u2694\uFE0F Attack \u00b7 " + left + " left today" : st ? "See the boss" : S.setup ? "Meet the boss" : "\u2694\uFE0F Open the boss") + "</a></div></div></div>";
  }

  /* ------------------------------------------------------------------ the two Ranks tabs ------------------------------------------------------------------ */
  function ranksHTML(kind) {
    css();
    var st = signedIn() ? S.st : null, T = S.top && st && S.top.month === st.month ? S.top : null, L = deviceMonth(), key = st ? st.boss.key : L.key, B = bossOf(key);
    var head = '<div class="bsRk" data-bs-rk="' + kind + '"><div class="bsRkHead"><div><span class="eyebrow"><b>Monthly boss</b> \u00b7 ' + esc(monthName(st ? st.month : L.month)) + "</span><h3>" + esc(B.name) + (kind === "players" ? ": top players" : ": top squads") + '</h3></div><a class="btn gold sm" href="#boss">\u2694\uFE0F Open the boss</a></div>';
    if (!signedIn()) return head + '<p class="bsEmpty">Sign in to see who is doing the most damage this month.</p></div>';
    if (!st) return head + '<p class="bsEmpty">' + (S.setup ? "The boss tables are almost ready. The last step of setting up the boss has not been finished yet." : S.err ? esc(S.err) : "Loading the boss tables\u2026") + "</p></div>";
    var list = kind === "players" ? (T ? T.top_players : st.top_players) : (T ? T.top_squads : st.top_squads), body;
    if (kind === "players") {
      var me = st.me || {}, shownMe = (list || []).some(function (p) { return p.is_me; });
      body = (me.rank && !shownMe ? playerLines([{ pos: me.rank, name: me.name || "You", handle: "", damage: me.damage, is_me: true }]) : "") + (playerLines(list) || '<p class="bsEmpty">Nobody has attacked yet this month. Be the first.</p>') +
        '<p class="small muted" style="margin:0">' + num(st.players) + " student" + (Number(st.players) === 1 ? "" : "s") + " in the fight. First names only. The table starts again with a new boss each month.</p>";
    } else {
      var sq = st.squad, shownS = (list || []).some(function (q) { return q.is_mine; });
      body = (sq && sq.rank && !shownS ? squadLines([{ pos: sq.rank, name: sq.name, damage: sq.damage, is_mine: true }]) : "") + (squadLines(list) || '<p class="bsEmpty">No squad has done damage yet this month.</p>') +
        '<p class="small muted" style="margin:0">A squad\u2019s damage is what its members did while they were in it. The top squad of the month earns the Squad of the Month badge.' + (sq ? "" : " You are not in a squad yet.") + "</p>";
    }
    return head + '<div class="bsList">' + body + "</div></div>";
  }
  EV.ranksExtra = EV.ranksExtra || [];
  EV.ranksExtra.push({ id: "boss-players", label: "\uD83D\uDC09 Boss: players", order: 40, html: function () { return ranksHTML("players"); }, load: function () { return loadTop(false); }, onShow: function () { } });
  EV.ranksExtra.push({ id: "boss-squads", label: "\uD83D\uDC09 Boss: squads", order: 41, html: function () { return ranksHTML("squads"); }, load: function () { return loadTop(false); }, onShow: function () { } });
  /* a name in one of those tables opens the player's profile (the tabs are drawn on another page, so the click is caught here) */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".bsRk [data-bs-prof],.bsMiniCard [data-bs-prof]") : null;
    if (b && EV.profile && typeof EV.profile.open === "function") { try { EV.profile.open(b.getAttribute("data-bs-prof")); } catch (x) { } }
  });

  /* ------------------------------------------------------------------ badges in Achievements ------------------------------------------------------------------ */
  var badges0 = EV.badges, askedBadges = false;
  if (typeof badges0 === "function") EV.badges = function (raw) {
    var b = badges0.apply(this, arguments);
    try {
      var mine = myBadges(), seen = ST.badgeSeen || [];
      BADGE_ORDER.forEach(function (k) {
        var B = BADGE[k], got = mine.filter(function (x) { return x.badge === k; }), first = got[0], ok = !!first;
        if (!ok && !raw && seen.indexOf(B.t) >= 0) ok = true;
        b.push({ ok: ok, ic: B.ic, t: B.t, s: 2, d: first ? (k === "hero" ? "Top " + rules().hero_top + " against" : B.got) + " " + bossOf(first.key).short + " \u00b7 " + monthName(first.month) + (got.length > 1 ? " (+" + (got.length - 1) + " more)" : "") : B.how() });
      });
      /* the first time Achievements are drawn in a visit, ask the server once whether a new badge has arrived */
      if (!askedBadges && signedIn() && EV.ready) { askedBadges = true; setTimeout(function () { refresh(false); }, 1200); }
    } catch (e) { if (window.console) console.error(e); }
    return b;
  };

  /* ------------------------------------------------------------------ routes, back button, entry points ------------------------------------------------------------------ */
  var parse0 = EV.parse;
  EV.parse = function () { var h = (location.hash || "").slice(1); if (h === "boss") return { name: "boss" }; return parse0.apply(this, arguments); };
  V.boss = function (el) { view(el); };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments); if (EV.route && EV.route.name === "boss") c.label = "Monthly boss"; return c; };
  if (EV.backnav) {
    EV.backnav.parent("boss", function () { return V.arena ? { to: "#arena", label: "Arena" } : { to: "#dashboard", label: "Dashboard" }; });
    EV.backnav.title("boss", function () { return "Monthly boss"; });
    /* the phone's Back button asks before leaving a running fight (the same screen as the Leave button) */
    EV.backnav.overlay({ id: "boss", isOpen: function () { return !!document.getElementById("bsRoot"); }, close: leave });
    EV.backnav.overlay({ id: "bossWin", isOpen: function () { return !!SHOW; }, close: function () { if (SHOW) SHOW.close(); } });
  }
  window.addEventListener("hashchange", function () { if ((F || SHOW) && (location.hash || "") !== "#boss") leavePage(); });

  EV.boss = {
    open: function () { EV.go("boss"); }, cardHTML: cardHTML, state: function () { return S.st; }, refresh: refresh, busy: function () { return !!(F || SHOW); },
    test: function (key, hp) { if (!BOSS[key] || F || SHOW) return; store().cine = null; start(true, { key: key, hp: hp }); },          /* with the full cutscenes */
    finisher: function (key) { if (!BOSS[key] || F || SHOW) return; store().cine = null; showVictory({ key: key, month: deviceMonth().month, practice: true }, { cine: true }); },
    KEYS: KEYS.slice(), info: function (key) { var b = BOSS[key]; return b ? { key: key, name: b.name, short: b.short, theme: b.theme, story: b.story } : null; },
    calc: function (marks, ms) { return calc(marks, ms, rules()); },
    /* which subjects an attack would use now: { own: true|false, refs: [...] } */
    mix: function () { return { general: true, groups: quizGroups().map(function (g) { return g.name; }) }; },
    /* for the tests: what is still running */
    _three: function () { return { can: can3d(), engine: !!G, booted: !!(G && G.booted), owner: G && G.owner ? (G.owner.canvas.id || "") : "", on: !!(G && G.owner && G.owner.on3), bad: G_BAD }; },
    /* a fresh report from the 3D engine (null when there is none) */
    _info: function () { var g = G; if (!g || !g.booted) return Promise.resolve(null); return new Promise(function (ok) { var t = ++g.tok; g.waits[t] = ok; g3Send({ t: "info", token: t }); setTimeout(function () { if (g.waits[t]) { delete g.waits[t]; ok(null); } }, 4000); }); },
    _letGo: function () { if (G && !G.owner) g3Drop(0); },
    _lose: function () { g3Send({ t: "lose" }); },
    _live: function () { return { fight: !!F, page: !!PG, poll: !!(PG && PG.poll), arts: ARTS.length, loops: window.EVBossArt ? window.EVBossArt.live() : 0, look: F ? F.lookShown || F.look : 0, fell: !!(F && F.fell), phase: F ? F.phase : "", i: F ? F.i : -1, seen: F ? F.seen : -1, ask: !!(F && F.ask), wait: !!(F && F.pend), cine: F ? F.cine || "" : "", show: !!SHOW, playing: !!(SHOW && SHOW.playing) }; }
  };
})();
