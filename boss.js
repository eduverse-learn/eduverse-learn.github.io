/* EduVerse · boss.js: the Monthly Boss (#boss), a co-op raid for the whole site. Needs server-changes/boss.sql
   (run it after squads.sql and duels-ranked.sql). Until that is done the page still opens, shows this month's boss
   and offers a practice run that records nothing.

   The idea
     One boss for each calendar month (the month in Pakistan time), twelve in a fixed yearly cycle. Everyone on EduVerse
     fights the same boss. An attack is one run of 8 timed questions from the student's own flashcards (chosen with
     EV.fresh.pick so they do not repeat), typed and marked on the device with EV.judge() exactly like a duel.
     Right answers in a row build a combo (up to x2), fast right answers add a little, a miss lets the boss strike back
     (the combo is lost, nothing else). Up to 3 runs a day. Only the marks (1, 0.5, 0) and the time of each answer go to
     the server; the SERVER works out the damage with the same formula (boss.sql), so what a student types never leaves
     the device and the page cannot send a damage number. The boss gives no XP.
     Damage done while in a squad also counts for that squad. Four badges show in Achievements.

   Pages and parts
     #boss                       the page: the boss (drawn by boss-art.js, loaded only when needed), its health with the
                                 two phase marks, my numbers, my squad, the two top-10 tables, the badges, last month
     a full-screen fight         #bsRoot on <body>, body.bsOpen (a real run, or a practice run that records nothing)
     the result                  on the page after the fight: damage, best combo, every question with the model answer and
                                 the student's own answer, "Add my misses to Mistakes", "Ask Knovo"
   For other code
     EV.boss.open()              go to #boss
     EV.boss.cardHTML()          a compact card for the Arena page (it paints its own small picture after it is placed);
                                 redraw it on the "ev-boss" event
     EV.boss.state()             the last answer of eduverse_boss_state (or null)
     EV.boss.refresh(force)      ask the server again -> Promise(state or null). Fires "ev-boss" when something changed.
     EV.boss.busy()              true while a fight is on screen
     EV.ranksExtra               gets two entries: "Boss: players" and "Boss: squads"
     EV.badges()                 is wrapped: the four boss badges are appended (group 2, so the achievement wheel's set is unchanged)
   Saved on the device (EV.ST.boss): my badges as last told by the server, the subject I chose, my last run (my own
   typed answers), and which month's defeat scene I have already seen. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.views || EV.boss) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var REF_RE = /^[a-z0-9][a-z0-9/_-]{0,59}$/, MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var POLL = 45000, FRESH = 20000, GUARD = 1300, FB_MS = 1150, FB_STILL = 750;
  /* the same numbers as eduverse_boss__cfg() in boss.sql; the server's own copy (state.rules) replaces them when it answers */
  var RULES = { q_n: 8, q_secs: 25, q_floor_ms: 1200, runs_day: 3, gap_secs: 20, base: 100, combo_step: 20, combo_cap: 200, fast_ms: 8000, fast_bonus: 25, quick_ms: 14000, quick_bonus: 10, run_max: 1500, pace_pct: 7, slayer_min: 1500, hero_top: 10, hero_min: 1500, squad_members: 2, squad_min: 300 };
  var PRACTICE_HP = 1000;

  /* ------------------------------------------------------------------ the twelve bosses ------------------------------------------------------------------ */
  var KEYS = ["glacius", "mole", "entropy", "hydra", "chronos", "kraken", "ghost", "dragon", "quadratica", "spider", "magmar", "examiner"];
  var BOSS = {
    glacius:    { name: "Glacius, the Blank Page", short: "Glacius", theme: "Getting started", story: "He freezes every pen before the first word is written. Answer anything at all and the ice begins to crack.", c: "#8fd0ff" },
    mole:       { name: "The Mole Monster", short: "The Mole Monster", theme: "Careful working", story: "It digs through your working and swaps the numbers while you are not looking. Check each step and it has nowhere to hide.", c: "#ffc15a" },
    entropy:    { name: "Lord Entropy", short: "Lord Entropy", theme: "Order out of chaos", story: "He turns tidy notes into a storm. Every clear answer puts one more piece back where it belongs.", c: "#c58bff" },
    hydra:      { name: "The Paper Hydra", short: "The Paper Hydra", theme: "Past papers", story: "Finish one past paper and two more appear. Keep answering: even a hydra runs out of heads.", c: "#f3e7b5" },
    chronos:    { name: "Chronos, the Clock Eater", short: "Chronos", theme: "Exam timing", story: "He eats every minute you waste. Answer quickly and calmly, and he goes hungry.", c: "#ffc766" },
    kraken:     { name: "The Careless Kraken", short: "The Careless Kraken", theme: "Careless mistakes", story: "Its ink hides minus signs, units and the word \u201cnot\u201d. Read each question twice and the ink clears.", c: "#8fb0ff" },
    ghost:      { name: "Sir Forget-a-Lot", short: "Sir Forget-a-Lot", theme: "Memory", story: "This ghost knight makes facts fade the day after you learn them. Recall them again, and he is the one who fades.", c: "#8ff0d8" },
    dragon:     { name: "The Distraction Dragon", short: "The Distraction Dragon", theme: "Focus", story: "Every scale is a notification, and it grows each time you look away. Stay with the question and it shrinks.", c: "#7fe3a8" },
    quadratica: { name: "Queen Quadratica", short: "Queen Quadratica", theme: "Showing your method", story: "She rules by formula and forgives no missing step. Show your method and her crown begins to slip.", c: "#ff9cc8" },
    spider:     { name: "The Syntax Spider", short: "The Syntax Spider", theme: "Exact answers", story: "One missing bracket and you are caught in its web. Careful, exact answers cut every thread.", c: "#7dffad" },
    magmar:     { name: "Magmar, the Mock Volcano", short: "Magmar", theme: "Mock exam pressure", story: "The pressure of mock exams has built a volcano. Steady practice lets the heat out, a little every day.", c: "#ffa45c" },
    examiner:   { name: "The Final Examiner", short: "The Final Examiner", theme: "The whole year", story: "The last test of the year. He has heard every excuse and marks without mercy. Show him what you have learned.", c: "#b3a6ff" }
  };
  var PHASE = { 1: "Awake", 2: "Angry", 3: "Furious" };
  var BADGE = {
    slayer: { ic: "\uD83D\uDC09", t: "Boss Slayer", how: function () { return "Do " + num(rules().slayer_min) + " damage in a month when the boss is beaten"; }, got: "Helped to beat" },
    hero:   { ic: "\u2694\uFE0F", t: "Raid Hero", how: function () { return "Finish a month in the top " + rules().hero_top + " for boss damage"; }, got: "Top " + 10 + " against" },
    squad:  { ic: "\uD83D\uDC51", t: "Squad of the Month", how: function () { return "Be in the squad that does the most boss damage in a month"; }, got: "Top squad against" },
    final:  { ic: "\uD83D\uDCA5", t: "Final Blow", how: function () { return "Land the hit that beats the monthly boss"; }, got: "Struck the final blow on" }
  };
  var BADGE_ORDER = ["slayer", "hero", "squad", "final"];

  function $(s, r) { return (r || document).querySelector(s); }
  function num(x) { return Math.round(Number(x) || 0).toLocaleString("en-US"); }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function still() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function store() { if (!ST.boss || typeof ST.boss !== "object" || Array.isArray(ST.boss)) ST.boss = {}; return ST.boss; }
  function save() { try { if (EV.save) EV.save(); } catch (e) { } }
  function subjName(o) { return o ? (o.s.name + " " + (o.s.code || "")).trim() : "A subject"; }
  function monthName(ym) { var m = /^(\d{4})-(\d{2})$/.exec(String(ym || "")); return m ? MONTHS[+m[2] - 1] + " " + m[1] : ""; }
  function bossOf(key) { return BOSS[key] || BOSS.examiner; }

  /* the month in Pakistan time, worked out on the device (used before the server answers, and when its step is missing) */
  function localMonth() {
    var now = new Date(), y, m, d;
    try {
      var p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now), o = {};
      p.forEach(function (x) { o[x.type] = x.value; }); y = +o.year; m = +o.month; d = +o.day;
    } catch (e) { y = 0; }
    if (!y || !m || !d) { var k = new Date(now.getTime() + 5 * 3600000); y = k.getUTCFullYear(); m = k.getUTCMonth() + 1; d = k.getUTCDate(); }
    var next = Date.UTC(y, m, 1) - 5 * 3600000;
    return { month: y + "-" + ("0" + m).slice(-2), key: KEYS[m - 1], n: m, day: d, ends: Math.max(0, Math.floor((next - now.getTime()) / 1000)) };
  }
  function rules() { var r = S.st && S.st.rules; if (!r) return RULES; var o = {}, k; for (k in RULES) o[k] = Number(r[k]) > 0 ? Number(r[k]) : RULES[k]; return o; }
  function leftText(secs) {
    secs = Math.max(0, Number(secs) || 0); var d = Math.floor(secs / 86400), h = Math.floor(secs / 3600), mi = Math.floor(secs / 60);
    if (d >= 2) return d + " days left"; if (h >= 24) return "1 day left"; if (h >= 2) return h + " hours left"; if (mi >= 2) return mi + " minutes left"; return "Ends in a moment";
  }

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

  /* ------------------------------------------------------------------ the pictures (boss-art.js is fetched only when a boss is shown) ------------------------------------------------------------------ */
  var artP = null, ARTS = [];
  function loadArt() {
    if (window.EVBossArt) return Promise.resolve(window.EVBossArt);
    if (artP) return artP;
    artP = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = "boss-art.js"; sc.onload = function () { if (window.EVBossArt) res(window.EVBossArt); else { artP = null; rej(new Error("art")); } }; sc.onerror = function () { artP = null; rej(new Error("art")); }; document.head.appendChild(sc); });
    return artP;
  }
  /* draws a boss into a canvas. Returns a small handle at once; the picture appears when the art file has arrived. */
  function art(canvas, key, opts) {
    var h = { api: null, gone: false, q: [], key: key };
    ["set", "hit", "attack", "defeat"].forEach(function (fn) { h[fn] = function () { var a = arguments; if (h.api) h.api[fn].apply(h.api, a); else h.q.push([fn, a]); }; });
    h.stop = function () { h.gone = true; if (h.api) h.api.stop(); var i = ARTS.indexOf(h); if (i >= 0) ARTS.splice(i, 1); };
    ARTS.push(h);
    loadArt().then(function (A) { if (h.gone || !canvas.isConnected) { h.stop(); return; } h.api = A.mount(canvas, key, opts || {}); h.q.forEach(function (c) { h.api[c[0]].apply(h.api, c[1]); }); h.q = []; }, function () { canvas.classList.add("bsNoArt"); });
    return h;
  }
  /* the small still pictures (the Arena card, the row of twelve): any <canvas data-bs-art="key"> that is not painted yet */
  function paintMinis() {
    var list = [].slice.call(document.querySelectorAll("canvas[data-bs-art]:not([data-bs-on])")); if (!list.length) return;
    list.forEach(function (c) { c.setAttribute("data-bs-on", "1"); });
    loadArt().then(function (A) {
      list.forEach(function (c) { if (!c.isConnected || !BOSS[c.getAttribute("data-bs-art")]) return; try { A.mount(c, c.getAttribute("data-bs-art"), { still: true, small: true, phase: +c.getAttribute("data-bs-phase") || 1, dead: c.getAttribute("data-bs-dead") === "1" }); } catch (e) { if (window.console) console.error(e); } });
    }, function () { list.forEach(function (c) { c.removeAttribute("data-bs-on"); }); });
  }
  function minisSoon() { setTimeout(paintMinis, 0); setTimeout(paintMinis, 200); }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".bsPage .btn{white-space:normal;text-align:center;line-height:1.25}.bsPage .btn.sm,.bsMiniCard .btn.sm,.bsRk .btn.sm{min-height:40px;padding:0 16px;font-size:.84rem}.bsPage .btn:focus-visible,.bsMiniCard .btn:focus-visible,.bsRk .btn:focus-visible,.bsPage summary:focus-visible,.bsPage select:focus-visible,.bsWho:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    ".bsPage .muted,.bsMiniCard .muted,.bsRk .muted{color:#a9b0b8}.bsPage .small{font-size:.84rem}" +
    ".bsHero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);padding:0;overflow:hidden;border-color:var(--rim2);background:linear-gradient(180deg,#0d1118,#080a0e)}" +
    ".bsStage{position:relative;min-height:400px;background:radial-gradient(120% 90% at 50% 40%,rgba(255,255,255,.05),rgba(0,0,0,0) 60%),#05070a;overflow:hidden}" +
    ".bsStage canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}.bsStage.bsBeaten canvas{height:calc(100% - 64px)}.bsNoArt{opacity:0}" +
    ".bsTags{position:absolute;left:14px;right:14px;top:14px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;pointer-events:none}.bsTags .pill{background:rgba(3,4,5,.72);color:var(--ivory);border-color:var(--rim2);font-size:.72rem;padding:5px 11px}" +
    ".bsBanner{position:absolute;left:0;right:0;bottom:0;padding:26px 18px 16px;text-align:center;background:linear-gradient(180deg,rgba(3,4,5,0),rgba(3,4,5,.92) 55%)}.bsBanner b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.6rem,5vw,2.4rem);letter-spacing:.08em;color:var(--gold);line-height:1.1}.bsBanner span{display:block;color:#c9cfd6;font-size:.88rem;margin-top:4px}" +
    ".bsSide{padding:26px;display:grid;gap:16px;align-content:center;min-width:0}" +
    ".bsHpTop{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.bsHpTop b{font-family:var(--display);font-weight:800;font-size:1.5rem;line-height:1.1;font-variant-numeric:tabular-nums}.bsHpTop span{color:#a9b0b8;font-size:.84rem}" +
    ".bsHp{position:relative;height:20px;border-radius:99px;background:var(--deck3);border:1px solid var(--rim2);overflow:hidden}.bsHp i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#e5484d,#f0b429 70%,#ffd36b);transition:width .5s ease-out}" +
    ".bsHp u{position:absolute;top:0;bottom:0;width:2px;background:rgba(255,255,255,.75);text-decoration:none}.bsHp.bsDown i{background:#3a424c}" +
    ".bsMarks{position:relative;height:1.2em;font-size:.72rem;color:#a9b0b8;margin-top:4px}.bsMarks span{position:absolute;transform:translateX(-50%);white-space:nowrap}" +
    ".bsShield{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;border-radius:12px;border:1px solid var(--tealline);background:var(--tealsoft);font-size:.86rem;line-height:1.5}.bsShield b{color:var(--teal)}" +
    ".bsCta{display:grid;gap:10px}.bsCta .btn.gold{min-height:54px;font-size:1.02rem;font-weight:800}.bsCta .field{margin:0;display:grid;gap:5px;font-size:.78rem;color:#a9b0b8}.bsCta select{min-height:46px}" +
    ".bsRow2{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.bsMsg{margin:0;font-size:.86rem;min-height:1.3em;color:#c9cfd6}.bsMsg.bsBad{color:var(--bad)}" +
    ".bsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}.bsGrid>.card{align-content:start}.bsOne{margin-top:14px}" +
    ".bsNums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.bsNum{padding:12px 10px;border-radius:12px;border:1px solid var(--rim);background:var(--deck2);min-width:0}.bsNum b{display:block;font-family:var(--display);font-weight:800;font-size:1.35rem;line-height:1.15;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}.bsNum span{display:block;font-size:.72rem;color:#a9b0b8;line-height:1.3}" +
    ".bsLine{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:9px 12px;border-radius:12px;border:1px solid var(--rim);min-height:48px}.bsLine.bsMe{border-color:var(--goldline);background:var(--goldsoft)}.bsLine .bsPos{font-family:var(--display);font-weight:800;min-width:1.6em;text-align:center;color:#a9b0b8}.bsLine.bsMe .bsPos{color:var(--gold)}" +
    ".bsLine .bsNm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}.bsLine .bsNm small{font-weight:500;color:#a9b0b8;font-size:.78rem;margin-left:6px}.bsLine .bsD{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}.bsLine .bsD small{font-weight:500;color:#a9b0b8;font-size:.72rem;margin-left:4px}" +
    ".bsWho{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left;min-height:40px;min-width:40px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;text-decoration:underline;text-decoration-color:var(--rim2);text-underline-offset:3px}" +
    ".bsList{display:grid;gap:6px}.bsEmpty{margin:0;color:#a9b0b8;font-size:.88rem;line-height:1.55}" +
    ".bsBadges{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.bsBadge{display:grid;gap:4px;justify-items:center;text-align:center;padding:16px 10px;border-radius:14px;border:1px dashed var(--rim2);background:var(--deck2);min-width:0}.bsBadge .e{font-size:1.9rem;line-height:1;filter:grayscale(1);opacity:.55}.bsBadge b{font-family:var(--display);font-size:.98rem}.bsBadge span{font-size:.76rem;color:#a9b0b8;line-height:1.4}.bsBadge i{font-style:normal;font-size:.68rem;font-weight:800;letter-spacing:.1em;color:#a9b0b8}" +
    ".bsBadge.on{border-style:solid;border-color:var(--goldline);background:var(--goldsoft)}.bsBadge.on .e{filter:none;opacity:1}.bsBadge.on i{color:var(--gold)}.bsBadge.on span{color:#d6dbe0}" +
    ".bsYear{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.bsMon{display:grid;gap:2px;justify-items:center;text-align:center;padding:8px 4px 10px;border-radius:12px;border:1px solid var(--rim);background:var(--deck2);min-width:0}.bsMon canvas{width:100%;max-width:96px;aspect-ratio:1;display:block}.bsMon b{font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#a9b0b8}.bsMon span{font-size:.74rem;line-height:1.25;overflow-wrap:anywhere}.bsMon.on{border-color:var(--goldline);background:var(--goldsoft)}.bsMon.on b{color:var(--gold)}" +
    ".bsHow{margin:0;padding-left:1.2em;color:#c9cfd6;font-size:.9rem;line-height:1.7}.bsPage details>summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:700;list-style:none}.bsPage details>summary::-webkit-details-marker{display:none}.bsPage details>summary::after{content:\"\\25BE\";margin-left:8px;color:#a9b0b8}.bsPage details[open]>summary::after{content:\"\\25B4\"}" +
    ".bsRes{border-color:var(--goldline);scroll-margin-top:96px}.bsRes:focus{outline:none}.bsBig{font-family:var(--display);font-weight:800;font-size:clamp(2.4rem,8vw,3.6rem);line-height:1;color:var(--gold);font-variant-numeric:tabular-nums}" +
    ".bsRev{display:grid;gap:6px;padding:12px 14px;border-radius:12px;border:1px solid var(--rim);font-size:.9rem;line-height:1.5;overflow-wrap:anywhere;min-width:0}.bsRev p{margin:0}.bsRev .bsMine{color:#a9b0b8}.bsRev .bsPills{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.bsRev .pill{font-size:.72rem}" +
    "@media(max-width:860px){.bsHero{grid-template-columns:minmax(0,1fr)}.bsStage{min-height:300px}.bsSide{padding:18px}.bsGrid{grid-template-columns:minmax(0,1fr)}.bsBadges{grid-template-columns:repeat(2,minmax(0,1fr))}.bsYear{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    "@media(max-width:420px){.bsNums{grid-template-columns:repeat(2,minmax(0,1fr))}.bsYear{grid-template-columns:repeat(3,minmax(0,1fr))}}" +
    /* the compact card for the Arena page, and the Ranks tabs */
    ".bsMiniCard{display:grid;grid-template-columns:112px minmax(0,1fr);gap:16px;align-items:center}.bsMiniCard canvas{width:112px;height:112px;border-radius:14px;background:#05070a;display:block}.bsMiniCard h3{font-size:1.25rem;line-height:1.15}.bsMiniCard .bsMiniT{display:grid;gap:8px;min-width:0}.bsMiniCard .bsHp{height:12px}.bsMiniCard p{margin:0}" +
    "@media(max-width:420px){.bsMiniCard{grid-template-columns:84px minmax(0,1fr);gap:12px}.bsMiniCard canvas{width:84px;height:84px}}" +
    ".bsRk{display:grid;gap:12px;min-width:0}.bsRkHead{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.bsRkHead h3{font-size:1.2rem}" +
    /* the fight */
    "body.bsOpen{overflow:hidden}body.bsOpen #voiceAsk,body.bsOpen #voiceFloat,body.bsOpen #voiceBubble{display:none!important}" +
    "#bsRoot:focus{outline:none}#bsRoot{position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;z-index:9990;background:var(--void);color:var(--ivory);display:flex;flex-direction:column;font-family:var(--body)}" +
    ".bsTop{padding:10px 14px;border-bottom:1px solid var(--rim2);background:var(--deck);flex:none}.bsTopIn{max-width:760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:7px}" +
    ".bsHead{display:flex;align-items:center;gap:10px}.bsHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.95rem}.bsHead .pill{flex:none}" +
    ".bsHead button{font:inherit;font-size:.84rem;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);cursor:pointer;flex:none}.bsHead button:focus-visible,#bsGo:focus-visible,.bsEnd .btn:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    ".bsHpRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;font-size:.8rem;color:#b9c0c8;font-variant-numeric:tabular-nums}.bsTop .bsHp{height:14px}" +
    ".bsArena{position:relative;flex:none;height:clamp(150px,34vh,330px);background:#05070a;overflow:hidden;border-bottom:1px solid var(--rim)}.bsArena canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}" +
    ".bsChip{position:absolute;bottom:10px;padding:6px 12px;border-radius:999px;background:rgba(3,4,5,.78);border:1px solid var(--rim2);font-size:.8rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.bsChip b{color:var(--gold)}.bsChip.bsL{left:10px}.bsChip.bsR{right:10px}.bsChip.bsHot{border-color:var(--goldline);background:rgba(40,28,0,.85)}" +
    ".bsFloat{position:absolute;left:50%;top:34%;transform:translate(-50%,0);font-family:var(--display);font-weight:800;font-size:clamp(1.7rem,7vw,2.7rem);line-height:1;color:var(--gold);text-shadow:0 2px 0 #000,0 0 8px #000,0 0 18px rgba(240,180,41,.6);pointer-events:none;white-space:nowrap;will-change:transform,opacity;animation:bsRise 1.05s cubic-bezier(.2,.8,.2,1) forwards}.bsFloat small{display:block;font-family:var(--body);font-size:.8rem;font-weight:800;color:#fff;text-align:center;letter-spacing:.04em;text-shadow:0 1px 0 #000,0 0 6px #000,0 0 10px #000;margin-top:4px}" +
    ".bsFloat.bsMiss{color:var(--bad);text-shadow:0 2px 0 #000,0 0 18px rgba(255,107,107,.6)}.bsFloat.bsHalf{color:#ffd98a}" +
    "@keyframes bsRise{0%{opacity:0;transform:translate(-50%,18px) scale(.6)}18%{opacity:1;transform:translate(-50%,0) scale(1.12)}32%{transform:translate(-50%,-4px) scale(1)}100%{opacity:0;transform:translate(-50%,-54px) scale(1)}}" +
    ".bsVig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(229,72,77,0) 45%,rgba(229,72,77,.7) 100%);opacity:0;will-change:opacity}.bsVig.on{animation:bsVig .7s ease-out}@keyframes bsVig{0%{opacity:1}100%{opacity:0}}" +
    "#bsRoot.bsShake .bsMain{animation:bsShake .38s linear;will-change:transform}@keyframes bsShake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}" +
    ".bsMain{flex:1;min-height:0;overflow:auto;padding:12px 14px;display:flex;justify-content:center}.bsIn{width:100%;max-width:760px;display:grid;gap:10px;align-content:start}" +
    ".bsHud{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.84rem;color:#b9c0c8}.bsHud b{color:var(--gold)}.bsHud .bsSecs{font-variant-numeric:tabular-nums;font-weight:700;color:var(--ivory)}.bsHud .bsSecs.bsLow{color:var(--bad)}" +
    ".bsTime{height:8px;border-radius:99px;background:var(--deck3);overflow:hidden}.bsTime i{display:block;height:100%;width:100%;border-radius:99px;background:var(--teal)}.bsTime.bsLow i{background:var(--bad)}" +
    ".bsQCard{background:var(--deck2);border:1px solid var(--rim2);border-radius:16px;padding:14px 16px}.bsTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold);margin:0 0 6px}.bsQ{font-size:1.15rem;line-height:1.45;margin:0;overflow-wrap:anywhere}" +
    ".bsLast{margin:0;font-size:.88rem;font-weight:600;min-height:1.4em}.bsLast.bsG{color:var(--ok)}.bsLast.bsP{color:#ffd98a}.bsLast.bsM{color:var(--bad)}" +
    ".bsFoot{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--rim2);background:var(--deck);flex:none}.bsFootIn{max-width:760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end}" +
    "#bsA{width:100%;box-sizing:border-box;min-height:52px;max-height:120px;font:500 16px/1.4 var(--body);padding:12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);resize:none}#bsA:focus{outline:2px solid var(--gold);outline-offset:1px}#bsGo{min-height:52px;min-width:88px}" +
    ".bsCount{display:grid;gap:8px;justify-items:center;text-align:center;align-content:center;min-height:34vh}.bsCount .bsNumBig{font-family:var(--display);font-weight:800;font-size:clamp(3.6rem,20vw,7rem);line-height:1;color:var(--gold)}.bsCount p{margin:0;color:#b9c0c8}.bsCount h2{font-size:clamp(1.4rem,5vw,2rem)}" +
    ".bsEnd{display:grid;gap:12px;justify-items:center;text-align:center;align-content:center;min-height:30vh}.bsEnd p{margin:0;color:#c9cfd6;max-width:46ch}.bsEnd .bsRow2{justify-content:center}" +
    /* a phone with its keyboard up: the boss gets small so that the question and the answer box both stay on screen */
    "#bsRoot.bsTight .bsArena{height:88px}#bsRoot.bsTight .bsTop{padding:6px 14px}#bsRoot.bsTight .bsMain{padding:8px 14px}#bsRoot.bsTight .bsIn{gap:6px}#bsRoot.bsTight .bsChip{bottom:6px;padding:4px 10px;font-size:.74rem}#bsRoot.bsTight .bsFloat{top:8%;font-size:1.5rem}#bsRoot.bsTight .bsFloat small{display:none}" +
    "#bsRoot.bsTight .bsLast{font-size:.8rem;min-height:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bsRoot.bsTight .bsQCard{padding:10px 12px}#bsRoot.bsTight .bsQ{font-size:1.05rem}#bsRoot.bsTight .bsFoot{padding-top:8px;padding-bottom:calc(8px + env(safe-area-inset-bottom,0px))}" +
    "@media(prefers-reduced-motion:reduce){.bsFloat{animation:none;opacity:1;top:22%}.bsVig.on{animation:none;opacity:.6}#bsRoot.bsShake .bsMain{animation:none}.bsHp i{transition:none}}";
  function css() { if (document.getElementById("bsCss")) return; var s = document.createElement("style"); s.id = "bsCss"; s.textContent = CSS; document.head.appendChild(s); }

  /* ------------------------------------------------------------------ pieces of the page ------------------------------------------------------------------ */
  function pct(left, max) { max = Number(max) || 0; if (max <= 0) return 0; var p = 100 * (Number(left) || 0) / max; return p <= 0 ? 0 : p < 1 ? 1 : p > 99 && p < 100 ? 99 : Math.round(p); }
  function hpBar(p, down, label) {
    return '<div class="bsHp' + (down ? " bsDown" : "") + '" role="progressbar" aria-label="' + esc(label || "Boss health") + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-valuetext="' + p + ' percent health left"><i style="width:' + p + '%"></i><u style="left:33%"></u><u style="left:66%"></u></div>';
  }
  function decks() { return (EV.SUBJ || []).filter(function (o) { return o && o.ref && REF_RE.test(o.ref) && EV.cardsFor(o).length >= RULES.q_n; }); }
  function myRef(list) {
    var ok = {}; list.forEach(function (o) { ok[o.ref] = 1; });
    var b = store(), pick = b.ref && ok[b.ref] ? b.ref : "";
    if (!pick) (ST.favs || []).concat(ST.recent || []).forEach(function (r) { if (!pick && ok[r]) pick = r; });
    return pick || (list[0] ? list[0].ref : "");
  }
  function refOptions(list, cur) {
    var mine = [], seen = {}, h = "";
    (ST.favs || []).concat(ST.recent || []).forEach(function (r) { var o = EV.BYREF[r]; if (o && !seen[r] && list.indexOf(o) >= 0) { seen[r] = 1; mine.push(o); } });
    function opt(o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === cur ? " selected" : "") + ">" + esc(subjName(o)) + "</option>"; }
    if (mine.length) h += '<optgroup label="Your subjects">' + mine.map(opt).join("") + "</optgroup>";
    var rest = list.filter(function (o) { return !seen[o.ref]; });
    if (rest.length) h += (mine.length ? '<optgroup label="All subjects">' : "") + rest.map(opt).join("") + (mine.length ? "</optgroup>" : "");
    return h;
  }
  function who(p) {
    var nm = esc(p.name || "Student");
    if (EV.profile && typeof EV.profile.open === "function" && /^[A-HJ-NP-Z2-9]{8}$/.test(p.handle || "")) return '<button type="button" class="bsWho" data-bs-prof="' + esc(p.handle) + '" aria-label="Open the profile of ' + nm + '">' + nm + "</button>";
    return nm;
  }
  function playerLines(list) {
    return (list || []).map(function (p) { var me = !!p.is_me; return '<div class="bsLine' + (me ? " bsMe" : "") + '"><span class="bsPos">' + (Number(p.pos) || "") + '</span><span class="bsNm">' + who(p) + (me ? "<small>you</small>" : "") + '</span><span class="bsD">' + num(p.damage) + "<small>damage</small></span></div>"; }).join("");
  }
  function squadLines(list) {
    return (list || []).map(function (q) { var me = !!q.is_mine; return '<div class="bsLine' + (me ? " bsMe" : "") + '"><span class="bsPos">' + (Number(q.pos) || "") + '</span><span class="bsNm">' + esc(q.name || "A squad") + (me ? "<small>your squad</small>" : "") + '</span><span class="bsD">' + num(q.damage) + "<small>damage</small></span></div>"; }).join("");
  }
  function myBadges() { var b = store().badges; return Array.isArray(b) ? b.filter(function (x) { return x && BADGE[x.badge]; }) : []; }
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
    return '<details class="card bsOne"><summary>How the fight works</summary><ol class="bsHow">' +
      "<li><b>One boss a month.</b> Everyone on EduVerse fights the same boss. A new one arrives on the 1st of each month (Pakistan time).</li>" +
      "<li><b>An attack is " + R.q_n + " questions</b> from your own flashcards, " + R.q_secs + " seconds each. You type the answer; it is checked on your device and what you type is never sent anywhere.</li>" +
      "<li><b>Damage:</b> a right answer does " + R.base + ", a half-right answer " + Math.round(R.base / 2) + ". Right answers in a row build a combo: each one adds " + R.combo_step + "%, up to \u00d7" + (R.combo_cap / 100) + ". A right answer in " + Math.round(R.fast_ms / 1000) + " seconds or less adds " + R.fast_bonus + " more.</li>" +
      "<li><b>A miss</b> lets the boss strike back: your combo goes back to zero. Nothing else is lost. A half-right answer keeps your combo.</li>" +
      "<li><b>" + R.runs_day + " attacks a day.</b> The best possible attack does " + num(R.run_max) + " damage.</li>" +
      "<li><b>The boss grows</b> when more students join, and it can lose at most " + R.pace_pct + "% of its health for each day of the month, so nobody misses the fight. Damage above that still counts for you, your squad and the tables.</li>" +
      "<li><b>Squads:</b> the damage you do while you are in a squad (up to 10 members) also counts for your squad.</li>" +
      "<li><b>Badges:</b> Boss Slayer (" + num(R.slayer_min) + " damage in a month when the boss is beaten), Raid Hero (top " + R.hero_top + " of the month), Squad of the Month, and Final Blow. They appear in your Achievements.</li>" +
      "<li>The boss is for practice and fun. It gives no XP and no credits.</li></ol></details>";
  }
  function yearHTML(curKey) {
    return '<section class="card stack bsOne" aria-label="The twelve bosses of the year"><div class="hd"><h3>The twelve bosses of the year</h3><span class="pill">One each month</span></div><div class="bsYear">' +
      KEYS.map(function (k, i) { return '<div class="bsMon' + (k === curKey ? " on" : "") + '"><canvas data-bs-art="' + k + '" width="96" height="96" aria-hidden="true"></canvas><b>' + MONTHS[i].slice(0, 3) + (k === curKey ? " \u00b7 now" : "") + "</b><span>" + esc(BOSS[k].short) + "</span></div>"; }).join("") + "</div></section>";
  }

  /* my last run, shown at the top of the page after a fight */
  var LAST = null;
  function mWord(m) { return m >= 1 ? "Right" : m > 0 ? "Half right" : "Missed"; }
  function mIcon(m) { return m >= 1 ? "\u2713" : m > 0 ? "\u25D0" : "\u2717"; }
  function mPill(m) { return m >= 1 ? "ok" : m > 0 ? "gold" : "bad"; }
  function resultHTML(r) {
    if (!r || !Array.isArray(r.qs)) return "";
    var B = bossOf(r.key), misses = r.qs.filter(function (q) { return q.m === 0; }).length, rights = r.qs.filter(function (q) { return q.m >= 1; }).length;
    var h = '<section class="card stack bsRes bsOne" id="bsRes" tabindex="-1" aria-label="Your attack"><div class="hd"><h3>' + (r.practice ? "Practice run" : "Your attack") + " on " + esc(B.short) + '</h3><span class="pill' + (r.practice ? " teal" : " gold") + '">' + (r.practice ? "Practice: nothing was recorded" : esc(r.title || "")) + "</span></div>" +
      '<div><div class="bsBig" id="bsResDmg">' + num(r.damage) + '</div><div class="muted small">damage' + (r.killing ? " \u00b7 and the final blow!" : "") + "</div></div>" +
      '<div class="bsNums"><div class="bsNum"><b>' + rights + " / " + r.qs.length + '</b><span>right answers</span></div><div class="bsNum"><b>\u00d7' + (Math.min(rules().combo_cap, 100 + rules().combo_step * Math.max((r.combo || 0) - 1, 0)) / 100) + '</b><span>best combo (' + (r.combo || 0) + ' in a row)</span></div><div class="bsNum"><b>' + misses + '</b><span>missed</span></div><div class="bsNum"><b>' + num(Math.max.apply(null, r.qs.map(function (q) { return q.pts || 0; }).concat([0]))) + "</b><span>best single hit</span></div></div>";
    if (!r.practice && r.killing) h += '<p style="margin:0"><b style="color:var(--gold)">\uD83D\uDCA5 You struck the final blow.</b> The boss is beaten, and the Final Blow badge is yours.</p>';
    else if (!r.practice && r.shield) h += '<p class="small muted" style="margin:0">\uD83D\uDEE1\uFE0F The boss has reached today\u2019s limit, so its health bar waits until tomorrow. All ' + num(r.damage) + " of your damage still counts for you, your squad and the tables.</p>";
    else if (!r.practice && r.down) h += '<p class="small muted" style="margin:0">The boss is already beaten this month. Your damage still counts for you, your squad and the tables.</p>';
    if (r.practice) h += '<p class="small muted" style="margin:0">That was a practice shadow of the boss. Real attacks count for you, your squad and the whole of EduVerse.</p>';
    h += '<div class="bsRow2">' + (misses && !r.added ? '<button class="btn teal sm" type="button" id="bsAdd">Add my ' + (misses === 1 ? "miss" : misses + " misses") + " to Mistakes</button>" : misses ? '<span class="pill ok" id="bsAdded">\u2713 Added to your Mistakes</span>' : '<span class="pill ok">No misses. Well done!</span>') +
      '<button class="btn sm ghost" type="button" id="bsResX">Hide this</button></div><p class="bsMsg" id="bsResMsg" role="status" aria-live="polite"></p>' +
      '<details' + (misses ? " open" : "") + '><summary>The ' + r.qs.length + ' questions and the model answers</summary><div class="bsList">' + r.qs.map(function (q, i) {
        return '<div class="bsRev"><div class="bsPills"><span class="pill ' + mPill(q.m) + '">' + mIcon(q.m) + " " + mWord(q.m) + '</span><span class="pill">' + (q.pts ? "+" + num(q.pts) + " damage" : "no damage") + "</span>" + (q.fast ? '<span class="pill">too fast to count</span>' : "") + "</div>" +
          "<p><b>" + (i + 1) + ". " + esc(q.q) + "</b></p><p><b>Model answer:</b> " + esc(q.a) + '</p><p class="bsMine"><b>You wrote:</b> ' + (q.said ? esc(q.said) : "<i>nothing</i>") + "</p>" +
          (q.m < 1 ? '<div><button class="btn sm ghost" type="button" data-bs-ask="' + i + '">Ask Knovo to explain</button></div>' : "") + "</div>";
      }).join("") + "</div></details></section>";
    return h;
  }

  /* ------------------------------------------------------------------ the page ------------------------------------------------------------------ */
  var PG = null;          /* the open page: { el, art, poll, key } */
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
      if (!document.hidden && !F && signedIn()) refresh(true);
    }, POLL);
    EV.cleanup = function () { closeFight(); stopPage(); };
    if (!LAST && store().last && typeof store().last === "object") LAST = store().last;
    S.sig = sigOf(); paint();
    if (signedIn()) refresh(Date.now() - S.at > 3000);
  }
  function paint() {
    var p = PG; if (!p || !p.el.isConnected || !EV.route || EV.route.name !== "boss") return;
    var el = p.el, st = signedIn() ? S.st : null, L = localMonth(), key = st ? st.boss.key : L.key, B = bossOf(key), month = st ? st.month : L.month, ends = st ? st.ends_in_secs : L.ends;
    var down = !!(st && st.boss.defeated_at), phase = st ? (Number(st.boss.phase) || 1) : 1, R = rules();
    var head = '<span class="eyebrow"><b>Arena</b> \u00b7 Monthly boss \u00b7 ' + esc(monthName(month)) + "</span><h1>" + esc(B.name) + '</h1><p class="sub">' + esc(B.story) + "</p>";
    /* the boss and its health */
    var hp = st ? pct(st.boss.hp_left, st.boss.hp_max) : 100, h = "";
    h += '<section class="card bsHero" aria-label="This month\u2019s boss"><div class="bsStage' + (down ? " bsBeaten" : "") + '"><canvas id="bsArt" role="img" aria-label="' + esc(B.name + (down ? ", beaten" : ", " + PHASE[phase].toLowerCase())) + '"></canvas>' +
      '<div class="bsTags"><span class="pill" id="bsPhase">' + (down ? "Beaten" : "Phase " + phase + " of 3 \u00b7 " + PHASE[phase]) + '</span><span class="pill" id="bsEnds">' + esc(leftText(ends)) + "</span></div>" +
      (down ? '<div class="bsBanner" id="bsBanner"><b>DEFEATED</b><span>Beaten on ' + esc(dateText(st.boss.defeated_at)) + " by the whole of EduVerse</span></div>" : "") + "</div>" +
      '<div class="bsSide">';
    if (st) {
      h += '<div><div class="bsHpTop"><b id="bsHpNum">' + (down ? "0" : num(st.boss.hp_left)) + '</b><span>of ' + num(st.boss.hp_max) + " health \u00b7 " + hp + "% left</span></div>" + hpBar(hp, down) +
        '<div class="bsMarks" aria-hidden="true"><span style="left:33%">Furious</span><span style="left:66%">Angry</span></div>' +
        '<p class="small muted" style="margin:6px 0 0">' + (Number(st.players) === 1 ? "1 student has" : num(st.players) + " students have") + " joined the fight. Theme: <b style=\"color:var(--ivory)\">" + esc(B.theme) + "</b>.</p></div>";
      if (st.boss.shield && !down) h += '<div class="bsShield" id="bsShield"><span aria-hidden="true">\uD83D\uDEE1\uFE0F</span><span><b>Shield up for today.</b> The boss can lose only ' + R.pace_pct + "% of its health for each day of the month, and today\u2019s share is gone. Attacks still count for you, your squad and the tables; its health bar moves again tomorrow.</span></div>";
    } else {
      h += '<div><div class="bsHpTop"><b>' + esc(B.short) + "</b><span>Theme: " + esc(B.theme) + "</span></div>" + hpBar(100, false) + '<div class="bsMarks" aria-hidden="true"><span style="left:33%">Furious</span><span style="left:66%">Angry</span></div></div>';
    }
    h += ctaHTML(st, B) + "</div></section>";
    if (LAST) h += resultHTML(LAST);
    if (!LV.hasSession()) {
      h += '<div class="empty bsOne"><b>Sign in to join the fight</b><span>The boss uses your EduVerse account, so your damage counts for you and your squad.</span><a class="btn gold sm" href="#signin">Sign in</a></div>';
    } else if (st) {
      var me = st.me || {}, need = Math.max(0, R.slayer_min - (Number(me.damage) || 0)), sq = st.squad;
      h += '<div class="bsGrid"><section class="card stack" aria-label="Your damage"><div class="hd"><h3>Your damage</h3><span class="pill' + (me.rank ? " gold" : "") + '">' + (me.rank ? "#" + num(me.rank) + " of " + num(st.players) : "Not on the table yet") + "</span></div>" +
        '<div class="bsNums"><div class="bsNum"><b id="bsMyDmg">' + num(me.damage) + '</b><span>damage this month</span></div><div class="bsNum"><b>' + num(me.best_run) + '</b><span>best attack</span></div><div class="bsNum"><b>' + num(me.runs) + '</b><span>attacks</span></div><div class="bsNum"><b>' + (me.best_combo ? "\u00d7" + (Math.min(R.combo_cap, 100 + R.combo_step * Math.max(me.best_combo - 1, 0)) / 100) : "\u2013") + "</b><span>best combo</span></div></div>" +
        '<div><div class="row" style="justify-content:space-between"><b class="small">\uD83D\uDC09 Boss Slayer badge</b><span class="small muted">' + (need ? num(need) + " damage to go" : "Damage reached \u2713") + '</span></div><div class="bar" role="progressbar" aria-label="Progress to the Boss Slayer badge" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(100 * (Number(me.damage) || 0) / R.slayer_min)) + '"><i style="width:' + Math.min(100, Math.round(100 * (Number(me.damage) || 0) / R.slayer_min)) + '%"></i></div>' +
        '<p class="small muted" style="margin:6px 0 0">' + (need ? "Do " + num(R.slayer_min) + " damage this month. If the boss is beaten, the badge is yours." : down ? "You have the damage and the boss is beaten: the badge is yours." : "You have the damage. Now the boss has to fall before the month ends.") + "</p></div></section>";
      h += '<section class="card stack" aria-label="Your squad"><div class="hd"><h3>' + (sq ? "\uD83D\uDC65 " + esc(sq.name) : "Your squad") + "</h3>" + (sq ? '<span class="pill' + (sq.rank ? " gold" : "") + '">' + (sq.rank ? "Squad #" + num(sq.rank) : "No damage yet") + "</span>" : "") + "</div>";
      if (sq) {
        var mx = Math.max.apply(null, (sq.members || []).map(function (m) { return Number(m.damage) || 0; }).concat([1]));
        h += '<p style="margin:0"><b style="font-family:var(--display);font-size:1.5rem">' + num(sq.damage) + '</b> <span class="muted small">squad damage this month</span></p><div class="bsList">' + (sq.members || []).map(function (m) {
          return '<div class="bsLine' + (m.is_me ? " bsMe" : "") + '" style="grid-template-columns:minmax(0,1fr) auto"><span class="bsNm">' + who(m) + (m.is_me ? "<small>you</small>" : "") + '<span class="bar" style="display:block;margin-top:6px"><i style="width:' + Math.round(100 * (Number(m.damage) || 0) / mx) + '%"></i></span></span><span class="bsD">' + num(m.damage) + "</span></div>";
        }).join("") + "</div>" + (Number(sq.former) > 0 ? '<p class="small muted" style="margin:0">' + num(sq.former) + " more came from students who have since left the squad.</p>" : "") +
          '<p class="small muted" style="margin:0">Damage counts for the squad you are in when you attack.</p>';
      } else {
        h += '<p class="bsEmpty">Fight together: the damage you do while you are in a squad (up to 10 members) also counts for the squad, and the top squad of the month earns a badge.</p><div class="bsRow2"><a class="btn teal sm" href="#squad">\uD83D\uDC65 Find or make a squad</a></div>';
      }
      h += "</section></div>";
      h += '<div class="bsGrid"><section class="card stack" aria-label="Top players"><div class="hd"><h3>\uD83C\uDFC6 Top players</h3>' + (V.ranks ? '<a class="btn sm ghost" href="#ranks">All ranks</a>' : "") + '</div><div class="bsList" id="bsTopP">' + (playerLines(st.top_players) || '<p class="bsEmpty">Nobody has attacked yet this month. Be the first.</p>') + "</div></section>" +
        '<section class="card stack" aria-label="Top squads"><div class="hd"><h3>\uD83D\uDC51 Top squads</h3></div><div class="bsList" id="bsTopS">' + (squadLines(st.top_squads) || '<p class="bsEmpty">No squad has done damage yet this month.</p>') + "</div></section></div>";
      h += '<section class="card stack bsOne" aria-label="Boss badges"><div class="hd"><h3>\uD83C\uDFC5 Boss badges</h3><span class="pill">They show in your Achievements</span></div>' + badgeTiles() + "</section>";
      if (st.last) h += lastHTML(st.last);
    } else if (S.setup) {
      h += '<section class="card stack bsOne" aria-label="Boss badges"><div class="hd"><h3>\uD83C\uDFC5 Boss badges</h3><span class="pill">Coming with the fight</span></div>' + badgeTiles() + "</section>";
    }
    h += yearHTML(key) + howHTML();
    /* the page keeps one outer box for its whole life and only its own two parts are redrawn, so anything another
       part of the site adds around them (the row of sub-pages above the heading, a Back button) stays where it is */
    var root = $(".bsPage", el), hd = root && $("#bsHead", root), body = root && $("#bsBody", root);
    if (!root || !hd || !body) { el.innerHTML = '<div class="in page bsPage"><div class="pageHead" id="bsHead"></div><div id="bsBody"></div></div>'; root = $(".bsPage", el); hd = $("#bsHead", root); body = $("#bsBody", root); p.html = ""; p.head = ""; }
    if (head !== p.head) { p.head = head; hd.innerHTML = head; }
    if (h === p.html) return;
    /* keep what the student is doing: the chosen subject, the keyboard's place, the scroll */
    var keepRef = $("#bsRef", el) ? $("#bsRef", el).value : "", hadFocus = document.activeElement && body.contains(document.activeElement) ? document.activeElement.id : "", sy = window.scrollY;
    if (p.art) { p.art.stop(); p.art = null; }
    p.html = h; body.innerHTML = h;
    if (keepRef && $("#bsRef", el)) { var op = [].filter.call($("#bsRef", el).options, function (o) { return o.value === keepRef; })[0]; if (op) $("#bsRef", el).value = keepRef; }
    if (hadFocus && document.getElementById(hadFocus)) { try { document.getElementById(hadFocus).focus({ preventScroll: true }); } catch (e) { } }
    if (sy && Math.abs(window.scrollY - sy) > 4) window.scrollTo(0, sy);
    wire(el);
    /* the picture. A boss that fell since the last visit falls once in front of the student. */
    var cv = $("#bsArt", el), b = store(), fresh = down && b.seenDef !== month;
    if (cv) { p.art = art(cv, key, { phase: phase, dead: down && !fresh, still: still() }); if (fresh) { b.seenDef = month; save(); setTimeout(function () { if (PG === p && p.art) p.art.defeat(); }, 500); } }
    minisSoon();
  }
  function dateText(iso) { var d = new Date(iso); if (isNaN(d.getTime())) return "this month"; try { return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Karachi" }); } catch (e) { return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" }); } }
  function ctaHTML(st, B) {
    var R = rules(), h = '<div class="bsCta">';
    if (!LV.hasSession()) return h + '<a class="btn gold" href="#signin">Sign in to attack</a><p class="bsMsg">Everyone on EduVerse fights the same boss each month.</p></div>';
    if (!EV.flashReady) return h + '<button class="btn gold" type="button" disabled>Loading the questions\u2026</button><p class="bsMsg" role="status">One moment.</p></div>';
    var list = decks(); if (!list.length) return h + '<p class="bsMsg">There are no flashcards to fight with yet. Open a subject first.</p></div>';
    h += '<label class="field" for="bsRef">Fight with questions from<select id="bsRef">' + refOptions(list, myRef(list)) + "</select></label>";
    if (st) {
      var left = Number((st.me || {}).runs_left) || 0, down = !!st.boss.defeated_at;
      h += '<button class="btn gold" type="button" id="bsAttack"' + (left ? "" : ' disabled aria-disabled="true"') + ">" + (left ? "\u2694\uFE0F Attack \u00b7 " + left + " of " + R.runs_day + " left today" : "No attacks left today") + "</button>" +
        '<div class="bsRow2"><button class="btn sm ghost" type="button" id="bsPractice">Practice run</button><span class="small muted">' + (left ? R.q_n + " questions \u00b7 " + R.q_secs + " seconds each" : "Three new attacks arrive at midnight (Pakistan time).") + "</span></div>" +
        '<p class="bsMsg" id="bsMsg" role="status" aria-live="polite">' + (down && left ? "The boss is beaten, but your attacks still count on the tables until the month ends." : "") + "</p>";
    } else if (S.setup) {
      h += '<button class="btn gold" type="button" id="bsPractice">\u2694\uFE0F Practice run</button>' +
        '<p class="bsMsg" id="bsMsg" role="status" aria-live="polite"><b>Attacks are almost ready.</b> The last step of setting up the boss has not been finished yet. Until then you can fight a practice shadow of ' + esc(B.short) + ": nothing is recorded.</p>";
    } else if (S.err) {
      h += '<button class="btn gold" type="button" id="bsRetry">Try again</button><div class="bsRow2"><button class="btn sm ghost" type="button" id="bsPractice">Practice run</button></div><p class="bsMsg bsBad" id="bsMsg" role="status" aria-live="polite">' + esc(S.err) + "</p>";
    } else {
      h += '<button class="btn gold" type="button" disabled>Finding the boss\u2026</button><p class="bsMsg" id="bsMsg" role="status" aria-live="polite">Checking on the boss.</p>';
    }
    return h + "</div>";
  }
  function lastHTML(l) {
    var B = bossOf(l.key), mine = Array.isArray(l.my_badges) ? l.my_badges.filter(function (k) { return BADGE[k]; }) : [];
    return '<section class="card bsOne bsMiniCard" aria-label="Last time"><canvas data-bs-art="' + esc(l.key) + '" data-bs-phase="3" data-bs-dead="' + (l.defeated ? 1 : 0) + '" width="112" height="112" aria-hidden="true"></canvas><div class="bsMiniT"><span class="eyebrow"><b>' + esc(monthName(l.month)) + "</b> \u00b7 the boss before this one</span><h3>" + esc(B.name) + "</h3>" +
      "<p>" + (l.defeated ? "<b style=\"color:var(--ok)\">\u2713 Beaten</b> by " + num(l.players) + " student" + (Number(l.players) === 1 ? "" : "s") + (l.final_by ? ". Final blow: <b>" + esc(l.final_by) + "</b>" : "") + "." : "<b>It got away.</b> " + num(l.players) + " student" + (Number(l.players) === 1 ? "" : "s") + " fought it, but its health did not reach zero.") +
      (l.squad_of_month ? " Squad of the Month: <b>" + esc(l.squad_of_month) + "</b>." : "") + "</p>" +
      '<p class="small muted">You did ' + num(l.my_damage) + " damage." + (mine.length ? " Your badges: " + mine.map(function (k) { return BADGE[k].ic + " " + BADGE[k].t; }).join(", ") + "." : "") + "</p></div></section>";
  }
  function say(t, bad) { var m = document.getElementById("bsMsg"); if (!m) { EV.toast(t); return; } m.textContent = t; m.classList.toggle("bsBad", !!bad); }
  function wire(el) {
    var root = $(".bsPage", el); if (!root || root.__bs) return; root.__bs = 1;
    root.addEventListener("click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-bs-prof]"))) { try { EV.profile.open(b.getAttribute("data-bs-prof")); } catch (x) { } return; }
      if (t.closest("#bsRetry")) { S.err = ""; refresh(true); paint(); return; }
      if (t.closest("#bsAttack")) { start(false); return; }
      if (t.closest("#bsPractice")) { start(true); return; }
      if (t.closest("#bsResX")) { LAST = null; delete store().last; save(); if (PG) { PG.html = ""; paint(); } return; }
      if (t.closest("#bsAdd")) { addMisses(); return; }
      if ((b = t.closest("[data-bs-ask]"))) {
        var q = LAST && LAST.qs[+b.getAttribute("data-bs-ask")], m = document.getElementById("bsResMsg"); if (!q) return;
        if (!EV.askKnovo) { if (m) m.textContent = "Knovo is not ready yet. Please try again in a moment."; return; }
        EV.askKnovo("Explain this flashcard question in simple steps, say what a full answer needs, then ask me one quick question to check I understand.\n\nQuestion: " + q.q + "\nModel answer: " + q.a + (q.said ? "\nMy answer: " + q.said : ""));
      }
    });
    root.addEventListener("change", function (e) { var s = e.target.closest("#bsRef"); if (s) { store().ref = s.value; save(); } });
  }
  function addMisses() {
    var r = LAST; if (!r || r.added) return;
    var n = 0; r.qs.forEach(function (q) { if (q.m !== 0) return; n++; try { EV.attempt({ id: "boss:" + r.ref + ":" + q.i, ref: EV.BYREF[r.ref] ? r.ref : null, q: q.q, a: q.a, src: "Monthly boss" }, false); } catch (x) { if (window.console) console.error(x); } });
    r.added = 1; store().last = r; save();
    var btn = document.getElementById("bsAdd"), msg = document.getElementById("bsResMsg"), x = document.getElementById("bsResX");
    if (btn) btn.outerHTML = '<span class="pill ok" id="bsAdded">\u2713 Added to your Mistakes</span>';
    if (x) try { x.focus({ preventScroll: true }); } catch (e) { }
    if (msg) msg.textContent = n === 1 ? "1 question was added to your Mistakes notebook." : n + " questions were added to your Mistakes notebook.";
    if (PG) PG.html = "";
  }

  /* ------------------------------------------------------------------ the fight (full screen) ------------------------------------------------------------------ */
  var F = null;
  function pickQs(o, n) {
    var cs = EV.cardsFor(o), p = null, seen = {};
    if (EV.fresh && typeof EV.fresh.pick === "function") { try { p = EV.fresh.pick(o, n, { tiers: [1, 2, 3, 4] }); } catch (e) { p = null; if (window.console) console.error(e); } }
    if (!Array.isArray(p) || p.length !== n || !p.every(function (i) { var good = i === Math.floor(i) && i >= 0 && i < cs.length && !seen[i]; seen[i] = 1; return good; })) {
      var all = cs.map(function (c, i) { return i; }), j, t; for (j = all.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); t = all[j]; all[j] = all[k]; all[k] = t; } p = all.slice(0, n);
    }
    return p.map(function (i) { return { i: i, q: cs[i].q, a: cs[i].a, tp: cs[i].tp || "" }; });
  }
  function start(practice) {
    if (F) return;
    if (!LV.hasSession()) { EV.go("signin"); return; }
    if (!EV.flashReady) { say("The questions are still loading. Try again in a moment."); return; }
    var sel = document.getElementById("bsRef"), list = decks(), ref = sel && sel.value ? sel.value : myRef(list), o = EV.BYREF[ref], st = S.st, R = rules();
    if (!o || list.indexOf(o) < 0) { say("Choose a subject first.", true); return; }
    if (!practice) {
      if (!st) { say(S.setup ? "Attacks are almost ready. You can do a practice run for now." : "The boss has not answered yet. Please try again.", true); return; }
      if (!(Number((st.me || {}).runs_left) > 0)) { say("You have used your " + R.runs_day + " attacks for today. Come back tomorrow.", true); return; }
    }
    store().ref = ref; save();
    var L = localMonth(), key = st ? st.boss.key : L.key, qs = pickQs(o, R.q_n);
    if (qs.length !== R.q_n) { say("This subject does not have enough flashcards yet. Choose another one.", true); return; }
    var hpMax = practice || !st ? PRACTICE_HP : Number(st.boss.hp_max) || 1, hpLeft = practice || !st ? PRACTICE_HP : Math.max(0, Number(st.boss.hp_left) || 0);
    F = { practice: !!practice, o: o, ref: ref, key: key, month: st ? st.month : L.month, title: subjName(o), qs: qs, R: R, i: 0, k: 0, best: 0, total: 0, marks: [], ms: [], said: [], per: [], fast: [],
      phase: "", timers: [], hpMax: hpMax, hp0: hpLeft, floor: practice || !st || st.boss.defeated_at ? 0 : Math.min(hpLeft, Math.max(0, Number(st.boss.floor_left) || 0)), down: !practice && !!(st && st.boss.defeated_at),
      look: practice || !st ? 1 : Number(st.boss.phase) || 1, still: still(), sent: false, startedAt: Date.now() };
    openStage();
  }
  function after(ms, fn) { var f = F, id = setTimeout(function () { if (F === f) fn(); }, ms); if (f) f.timers.push(id); return id; }
  function live(t) { var l = document.getElementById("bsLive"); if (l) l.textContent = t; }
  function hpNow() { var f = F; return f.down ? 0 : Math.max(f.floor, f.hp0 - f.total); }
  function lookNow() { var f = F, p = 100 * hpNow() / f.hpMax; return Math.max(f.look, p <= 33 ? 3 : p <= 66 ? 2 : 1); }
  function openStage() {
    css(); var f = F, B = bossOf(f.key);
    var root = document.createElement("div"); root.id = "bsRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", (f.practice ? "Practice run against " : "Boss fight: ") + B.name); root.tabIndex = -1;
    root.innerHTML = '<div class="bsTop"><div class="bsTopIn"><div class="bsHead"><b>' + esc(B.name) + "</b>" + (f.practice ? '<span class="pill teal">Practice</span>' : '<span class="pill gold" id="bsLook">Phase ' + f.look + "</span>") + '<button type="button" id="bsX">Leave</button></div>' +
      '<div class="bsHpRow"><div id="bsHpBox">' + hpBar(pct(hpNow(), f.hpMax), f.down, f.practice ? "Practice shadow health" : "Boss health") + '</div><span id="bsHpTxt"></span></div></div></div>' +
      '<div class="bsArena" id="bsArena"><canvas id="bsFArt" aria-hidden="true"></canvas><div class="bsVig" id="bsVig"></div><span class="bsChip bsL" id="bsCombo">Combo <b>\u00d71</b></span><span class="bsChip bsR" id="bsDmg">Damage <b>0</b></span></div>' +
      '<div class="bsMain" id="bsMain"></div><div class="bsFoot" id="bsFoot" hidden></div><p class="sr" id="bsLive" role="status" aria-live="polite"></p>';
    var old = document.getElementById("bsRoot"); if (old) old.remove();
    document.body.appendChild(root); document.body.classList.add("bsOpen"); f.root = root;
    try { root.focus({ preventScroll: true }); } catch (e) { }
    f.art = art($("#bsFArt", root), f.key, { phase: f.look, dead: f.down, still: f.still, cap: 1.5 });      /* a little softer than the page picture: the fight has to stay smooth on a phone */
    root.addEventListener("click", function (e) {
      if (e.target.closest("#bsGo")) { submit(false); return; }
      if (e.target.closest("#bsX")) { leave(); return; }
      if (e.target.closest("#bsRetrySend")) { send(); return; }
      if (e.target.closest("#bsGiveUp")) { closeFight(); if (PG) { PG.html = ""; paint(); } return; }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.id === "bsA" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) submit(false); return; }
      if (e.key !== "Tab") return;        /* keep the keyboard inside the fight */
      var c = [].slice.call(root.querySelectorAll("button,textarea")).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!c.length) return; var a = c[0], z = c[c.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    /* a phone keyboard covers the bottom of the page: keep the whole fight inside the part that is still visible */
    var vv = window.visualViewport;
    f.fit = function () { var hgt = vv ? vv.height : window.innerHeight; if (vv) { root.style.height = vv.height + "px"; root.style.top = vv.offsetTop + "px"; } root.classList.toggle("bsTight", hgt < 560); };
    if (vv) { vv.addEventListener("resize", f.fit); vv.addEventListener("scroll", f.fit); } window.addEventListener("resize", f.fit); f.fit();
    hud();
    /* get ready: 3, 2, 1 */
    f.phase = "count"; f.goAt = Date.now() + 3200;
    $("#bsMain", root).innerHTML = '<div class="bsIn"><div class="bsCount"><h2>' + (f.practice ? "Practice run" : "Attack!") + "</h2><p>" + f.R.q_n + " questions from " + esc(f.title) + " \u00b7 " + f.R.q_secs + ' seconds each</p><div class="bsNumBig" id="bsNum" aria-hidden="true">3</div><p>' +
      (f.practice ? "This is a practice shadow. Nothing is recorded." : f.down ? "The boss is beaten. Your damage still counts on the tables." : "Right answers in a row hit harder. A miss lets the boss strike back.") + "</p></div></div>";
    live((f.practice ? "Practice run. " : "Attack. ") + f.R.q_n + " questions, " + f.R.q_secs + " seconds each. Get ready.");
    f.loop = setInterval(frame, 100); frame();
  }
  function hud() {
    var f = F; if (!f || !f.root) return; var left = hpNow(), p = pct(left, f.hpMax), look = lookNow();
    var box = $("#bsHpBox", f.root), i = box && box.querySelector("i"), bar = box && box.firstChild;
    if (i) i.style.width = p + "%"; if (bar) { bar.setAttribute("aria-valuenow", p); bar.setAttribute("aria-valuetext", p + " percent health left"); }
    var tx = $("#bsHpTxt", f.root); if (tx) tx.textContent = f.down ? "Beaten" : num(left) + " / " + num(f.hpMax);
    var lk = $("#bsLook", f.root); if (lk) lk.textContent = f.down ? "Beaten" : "Phase " + look;
    var cb = $("#bsCombo", f.root), mult = Math.min(f.R.combo_cap, 100 + f.R.combo_step * Math.max(f.k - 1, 0)) / 100;
    if (cb) { cb.innerHTML = "Combo <b>\u00d7" + mult + "</b>"; cb.classList.toggle("bsHot", f.k >= 2); }
    var dm = $("#bsDmg", f.root); if (dm) dm.innerHTML = "Damage <b>" + num(f.total) + "</b>";
    if (f.art && look !== f.lookShown) { f.lookShown = look; f.art.set({ phase: look }); }
  }
  function frame() {
    var f = F; if (!f || !f.root) return;
    if (!f.root.isConnected) { closeFight(); return; }
    if (f.phase === "count") {
      var left = f.goAt - Date.now(), n = document.getElementById("bsNum"), txt = left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : "";
      if (left <= 0) { showQ(); return; }
      if (n && n.textContent !== txt) n.textContent = txt;
      return;
    }
    if (f.phase !== "q") return;
    var ql = f.deadline - Date.now(), secs = Math.max(0, Math.ceil(ql / 1000)), se = document.getElementById("bsSecs"), tb = document.getElementById("bsTime");
    if (se && se.textContent !== secs + " s") { se.textContent = secs + " s"; se.classList.toggle("bsLow", secs <= 5); if (secs === 10 || secs === 5) live(secs + " seconds left."); }
    if (tb) { tb.classList.toggle("bsLow", secs <= 5); tb.firstChild.style.width = Math.max(0, Math.min(100, ql / (f.R.q_secs * 10))) + "%"; }
    if (ql <= 0) submit(true);
  }
  function showQ() {
    var f = F, q = f.qs[f.i], n = f.qs.length, root = f.root;
    f.phase = "q"; f.shownAt = Date.now(); f.deadline = f.shownAt + f.R.q_secs * 1000;
    var last = f.last;
    $("#bsMain", root).innerHTML = '<div class="bsIn"><p class="bsLast ' + (last ? (last.m >= 1 ? "bsG" : last.m > 0 ? "bsP" : "bsM") : "") + '" id="bsLast">' + (last ? esc(last.text) : "") + "</p>" +
      '<div class="bsHud"><span>Question <b>' + (f.i + 1) + "</b> of " + n + '</span><span class="bsSecs" id="bsSecs">' + f.R.q_secs + ' s</span></div><div class="bsTime" id="bsTime"><i></i></div>' +
      '<div class="bsQCard"><p class="bsTp">' + esc(q.tp || f.title) + '</p><p class="bsQ" id="bsQ">' + esc(q.q) + "</p></div></div>";
    var foot = $("#bsFoot", root);
    if (foot.hidden || !$("#bsA", root)) {
      foot.hidden = false;
      foot.innerHTML = '<div class="bsFootIn"><div><label class="sr" for="bsA">Your answer</label><textarea id="bsA" rows="2" maxlength="600" placeholder="Type your answer, then press Enter" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-describedby="bsQ"></textarea></div><button class="btn gold" type="button" id="bsGo">Strike</button></div>';
    }
    var a = $("#bsA", root); a.value = ""; a.readOnly = false; $("#bsGo", root).disabled = false;
    $("#bsMain", root).scrollTop = 0;
    try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); }
    live((last ? last.text + " " : "") + "Question " + (f.i + 1) + " of " + n + ". " + q.q);
    if (f.fit) f.fit(); frame();
  }
  function floater(cls, big, small) {
    var f = F, ar = f && f.root && $("#bsArena", f.root); if (!ar) return;
    [].forEach.call(ar.querySelectorAll(".bsFloat"), function (x) { x.remove(); });
    var d = document.createElement("div"); d.className = "bsFloat" + (cls ? " " + cls : ""); d.setAttribute("aria-hidden", "true"); d.innerHTML = esc(big) + (small ? "<small>" + esc(small) + "</small>" : ""); ar.appendChild(d);
    after(f.still ? FB_STILL : 1100, function () { if (d.parentNode) d.remove(); });
  }
  function submit(auto) {
    var f = F; if (!f || f.phase !== "q" || f.i >= f.qs.length) return;
    var took = Date.now() - f.shownAt;
    if (!auto && took < GUARD) return;                  /* a held key or a double tap must not answer the next question (and the server refuses answers this fast) */
    var a = document.getElementById("bsA"), v = (a ? a.value : "").trim().slice(0, 600), q = f.qs[f.i];
    var r = EV.judge(v, q.a), m = r.verdict === "good" ? 1 : r.verdict === "part" ? 0.5 : 0, t = Math.max(0, Math.min(600000, Math.round(took)));
    var s = strike(m, t, f.k, f.R), room = Math.max(0, f.R.run_max - f.total), pts = Math.min(s.pts, room), had = f.k, wasDown = hpNow() <= 0;
    f.k = s.k; f.best = Math.max(f.best, f.k); f.total += pts; f.marks.push(m); f.ms.push(t); f.said.push(v); f.per.push(pts); f.i++;
    var text;
    if (m >= 1) text = "Question " + f.i + ": right. " + num(pts) + " damage" + (f.k >= 2 ? ", combo " + f.k + " in a row" : "") + ".";
    else if (m > 0) text = "Question " + f.i + ": half right. " + num(pts) + " damage. Your combo is safe.";
    else text = (auto ? "Time ran out. " : "") + "Question " + f.i + ": missed. The boss strikes back" + (had >= 2 ? " and your combo is lost." : ".");
    f.last = { m: m, text: text };
    f.phase = "fb"; if (a) a.value = "";
    var go = document.getElementById("bsGo"); if (go) go.disabled = true;
    var lastEl = document.getElementById("bsLast"); if (lastEl) { lastEl.textContent = text; lastEl.className = "bsLast " + (m >= 1 ? "bsG" : m > 0 ? "bsP" : "bsM"); }
    if (pts > 0) { f.art.hit(m >= 1 ? 1 : 0.6); floater(m >= 1 ? "" : "bsHalf", "\u2212" + num(pts), m >= 1 ? (f.k >= 2 ? "Combo \u00d7" + (s.mult / 100) : "Hit!") : "Half right"); }
    else { f.art.attack(); floater("bsMiss", had >= 2 ? "Combo lost" : "Miss", "The boss strikes back"); var vg = $("#bsVig", f.root); if (vg) { vg.classList.remove("on"); void vg.offsetWidth; vg.classList.add("on"); } if (!f.still) { f.root.classList.remove("bsShake"); void f.root.offsetWidth; f.root.classList.add("bsShake"); } }
    hud(); live(text);
    if (!wasDown && hpNow() <= 0 && f.practice && !f.fell) { f.fell = true; f.art.defeat(); }
    after(f.still ? FB_STILL : FB_MS, function () { if (f.i >= f.qs.length) finish(); else showQ(); });
  }
  function record() {
    var f = F, c = calc(f.marks, f.ms, f.R);
    return { practice: f.practice, key: f.key, month: f.month, ref: f.ref, title: f.title, damage: c.damage, combo: c.combo, at: Date.now(), added: 0,
      qs: f.qs.map(function (q, i) { var done = i < f.said.length; return { i: q.i, q: q.q, a: q.a, said: done ? f.said[i] : "", m: done ? (f.ms[i] < f.R.q_floor_ms ? 0 : f.marks[i]) : 0, pts: c.per[i] || 0, fast: done && f.ms[i] < f.R.q_floor_ms && f.marks[i] > 0 ? 1 : 0 }; }) };
  }
  function finish() {
    var f = F; if (!f) return;
    f.phase = "send";
    var foot = $("#bsFoot", f.root); if (foot) { foot.hidden = true; foot.innerHTML = ""; }
    while (f.marks.length < f.R.q_n) { f.marks.push(0); f.ms.push(0); }           /* questions that were not reached count as missed */
    if (f.practice) {
      var r = record(); LAST = r; store().last = r; save();
      $("#bsMain", f.root).innerHTML = '<div class="bsIn"><div class="bsEnd"><h2>' + (hpNow() <= 0 ? "The practice shadow is down!" : "Practice run finished") + '</h2><div class="bsBig">' + num(r.damage) + "</div><p>damage. Nothing was recorded.</p></div></div>";
      live("Practice run finished. " + num(r.damage) + " damage. Nothing was recorded.");
      after(f.still ? 900 : 1700, done); return;
    }
    send();
  }
  function send() {
    var f = F; if (!f || f.sending) return; f.sending = true;
    $("#bsMain", f.root).innerHTML = '<div class="bsIn"><div class="bsEnd"><h2>The dust settles\u2026</h2><p role="status">Counting your damage.</p></div></div>';
    live("Counting your damage.");
    rpc("eduverse_boss_hit", { p_ref: f.ref, p_marks: f.marks.slice(0, f.R.q_n), p_ms: f.ms.slice(0, f.R.q_n) }).then(function (res) {
      if (F !== f) return; f.sending = false; f.sent = true;
      var r = record();
      if (res && typeof res === "object") {
        if (Number(res.damage) >= 0) r.damage = Number(res.damage); if (Number(res.combo) >= 0) r.combo = Number(res.combo);
        if (Array.isArray(res.per) && res.per.length === r.qs.length) r.qs.forEach(function (q, i) { q.pts = Number(res.per[i]) || 0; });
        r.killing = !!res.killing; r.shield = !!res.shield; r.applied = Number(res.applied) || 0; r.down = f.down;
        if (res.state) take(res.state);
      }
      LAST = r; store().last = r; if (r.killing) store().seenDef = "";      /* the student who beat it sees it fall */
      save(); S.topAt = 0;
      if (changed()) { fire("ev-boss"); fire("ev-ranks"); }
      $("#bsMain", f.root).innerHTML = '<div class="bsIn"><div class="bsEnd"><h2>' + (r.killing ? "The final blow!" : "Attack finished") + '</h2><div class="bsBig">' + num(r.damage) + "</div><p>damage" + (r.killing ? ". " + esc(bossOf(f.key).short) + " is beaten!" : ".") + "</p></div></div>";
      live((r.killing ? "The final blow! " : "Attack finished. ") + num(r.damage) + " damage.");
      if (r.killing) { f.down = true; hud(); if (f.art) f.art.defeat(); }
      after(f.still ? 900 : (r.killing ? 2800 : 1500), done);
    }, function (e) {
      if (F !== f) return; f.sending = false;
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
    clearInterval(f.loop); f.timers.forEach(function (id) { clearTimeout(id); });
    if (f.art) f.art.stop();
    var vv = window.visualViewport; if (vv && f.fit) { vv.removeEventListener("resize", f.fit); vv.removeEventListener("scroll", f.fit); } if (f.fit) window.removeEventListener("resize", f.fit);
    if (f.root && f.root.parentNode) f.root.parentNode.removeChild(f.root);
    document.body.classList.remove("bsOpen");
  }
  function leave() {
    var f = F; if (!f) return;
    if (f.phase === "send") { if (f.sending) return; closeFight(); if (PG) { PG.html = ""; paint(); } return; }
    if (f.practice || f.i === 0) { if (f.i > 0 && !window.confirm("Leave the practice run?")) return; closeFight(); return; }
    if (!window.confirm("Leave the fight? The " + num(f.total) + " damage you have done so far will still count, and this uses one of today\u2019s attacks.")) return;
    f.timers.forEach(function (id) { clearTimeout(id); }); f.timers = [];
    finish();
  }

  /* ------------------------------------------------------------------ the compact card for the Arena page ------------------------------------------------------------------ */
  function cardHTML() {
    css();
    var st = signedIn() ? S.st : null, L = localMonth(), key = st ? st.boss.key : L.key, B = bossOf(key), down = !!(st && st.boss.defeated_at), phase = st ? Number(st.boss.phase) || 1 : 1;
    var hp = st ? pct(st.boss.hp_left, st.boss.hp_max) : 100, left = st ? Number((st.me || {}).runs_left) || 0 : 0;
    if (signedIn() && !st && !S.loading) refresh(false);
    minisSoon();
    return '<div class="card bsMiniCard" id="bsArenaCard"><canvas data-bs-art="' + key + '" data-bs-phase="' + phase + '" data-bs-dead="' + (down ? 1 : 0) + '" width="112" height="112" aria-hidden="true"></canvas><div class="bsMiniT">' +
      '<span class="eyebrow"><b>Monthly boss</b> \u00b7 ' + esc(monthName(st ? st.month : L.month)) + "</span><h3>" + esc(B.name) + "</h3>" +
      (st ? hpBar(hp, down) + '<p class="small muted">' + (down ? "Beaten! Attacks still count on the tables" : hp + "% health left") + " \u00b7 " + esc(leftText(st.ends_in_secs)) + " \u00b7 your damage: <b style=\"color:var(--ivory)\">" + num((st.me || {}).damage) + "</b></p>"
          : '<p class="small muted">' + (S.setup ? "Attacks are almost ready. You can meet the boss and try a practice run." : !signedIn() ? "Everyone on EduVerse fights the same boss each month." : S.err ? esc(S.err) : "Checking on the boss\u2026") + " \u00b7 " + esc(leftText(L.ends)) + "</p>") +
      '<div class="bsRow2"><a class="btn gold sm" href="#boss">' + (st && left ? "\u2694\uFE0F Attack \u00b7 " + left + " left today" : st ? "See the boss" : S.setup ? "Meet the boss" : "\u2694\uFE0F Open the boss") + "</a></div></div></div>";
  }

  /* ------------------------------------------------------------------ the two Ranks tabs ------------------------------------------------------------------ */
  function ranksHTML(kind) {
    css();
    var st = signedIn() ? S.st : null, T = S.top && st && S.top.month === st.month ? S.top : null, L = localMonth(), key = st ? st.boss.key : L.key, B = bossOf(key);
    var head = '<div class="bsRk" data-bs-rk="' + kind + '"><div class="bsRkHead"><div><span class="eyebrow"><b>Monthly boss</b> \u00b7 ' + esc(monthName(st ? st.month : L.month)) + "</span><h3>" + esc(B.name) + (kind === "players" ? ": top players" : ": top squads") + '</h3></div><a class="btn gold sm" href="#boss">\u2694\uFE0F Open the boss</a></div>';
    if (!signedIn()) return head + '<p class="bsEmpty">Sign in to see who is doing the most damage this month.</p></div>';
    if (!st) return head + '<p class="bsEmpty">' + (S.setup ? "The boss tables are almost ready. The last step of setting up the boss has not been finished yet." : S.err ? esc(S.err) : "Loading the boss tables\u2026") + "</p></div>";
    var list = kind === "players" ? (T ? T.top_players : st.top_players) : (T ? T.top_squads : st.top_squads), body;
    if (kind === "players") {
      var me = st.me || {}, shown = (list || []).some(function (p) { return p.is_me; });
      body = (me.rank && !shown ? playerLines([{ pos: me.rank, name: me.name || "You", handle: "", damage: me.damage, is_me: true }]) : "") + (playerLines(list) || '<p class="bsEmpty">Nobody has attacked yet this month. Be the first.</p>') +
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
    /* the phone's Back button asks before leaving a running fight */
    EV.backnav.overlay({ id: "boss", isOpen: function () { return !!document.getElementById("bsRoot"); }, close: leave });
  }
  window.addEventListener("hashchange", function () { if (F && (location.hash || "") !== "#boss") closeFight(); });

  EV.boss = {
    open: function () { EV.go("boss"); }, cardHTML: cardHTML, state: function () { return S.st; }, refresh: refresh, busy: function () { return !!F; },
    KEYS: KEYS.slice(), info: function (key) { var b = BOSS[key]; return b ? { key: key, name: b.name, short: b.short, theme: b.theme, story: b.story } : null; },
    calc: function (marks, ms) { return calc(marks, ms, rules()); },
    /* for the tests: what is still running */
    _live: function () { return { fight: !!F, page: !!PG, poll: !!(PG && PG.poll), arts: ARTS.length, loops: window.EVBossArt ? window.EVBossArt.live() : 0, look: F ? F.lookShown || F.look : 0, fell: !!(F && F.fell), phase: F ? F.phase : "", i: F ? F.i : -1 }; }
  };
})();
