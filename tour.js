/* EduVerse · tour.js: the first-time tour.
   A NEWLY CREATED account is greeted by a big welcome screen ("Welcome to EduVerse, <first name>!", Start the tour /
   Not now). After "Start the tour" comes a short guided walk:
     level → subjects → exam date → meet Knovo → one real flashcard → "your dashboard is ready",
   then a light spotlight walk over the real dashboard (the row of dashboard pages, number boxes, the Plan card,
   the Continue shortcuts, the menu, Ask Knovo). Every stop exists on a computer and on a phone, and a stop whose
   element is not on the page is skipped.

   WHEN IT OPENS BY ITSELF: only for a new account.
     A new account is marked on the device in localStorage "ev_tour_new" = the account's email, at the two places a new
     account first enters the app: (a) Create account succeeds in this browser (EVLive.signUp), (b) the visitor arrives
     from the "confirm your email" link (EVLive.adoptLink with a type other than "recovery"). The welcome screen opens
     only when the signed-in account's email is the same as that mark, on the Home page or the dashboard (so a student
     who signed in through a link to one thing, such as a duel, a test, a class or a kit, is not interrupted). The mark
     is removed when the tour is finished or skipped. An older account that signs in, on any device, gets nothing
     automatic. A tour that was started and not finished carries on after a reload, for the same account only.
     "🧭 Take the tour" in the ☰ menu (or #tour) starts it for anyone.
   WHAT IT SAVES (all on the device, nothing is sent anywhere)
     EV.ST.tour = { done, step, at, who, levels, picks, date, card, skipped }
     subjects  → EV.ST.favs (liked subjects) and EV.ST.recent (first pick first), with EV.toggleFav / EV.touchRecent
     exam date → EV.planSetExam (boost.js, the Exam plan page) for each chosen subject, and EV.ST.exam._global
     flashcard → EV.reviewCard
   VOICE
     While the tour is open the "Want to use your voice?" card (#voiceAsk, voice.js) is held back, and the Knovo step
     offers the same choice by pressing that card's own two buttons, so "Not now" is remembered exactly the same way.
   API: EV.tour = { start(force), reset(), state() } */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !EV.ST || !EV.views || EV.tour) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }

  var STEPS = ["level", "subjects", "exam", "knovo", "card", "done"];
  var NAMES = { level: "Your level", subjects: "Your subjects", exam: "Your exam date", knovo: "Meet Knovo", card: "Try one flashcard", done: "All set" };
  var LEVELS = [["olevel", "O Level / IGCSE", "Cambridge"], ["alevel", "Cambridge A Level", "AS and A2"], ["alevel_edx", "Edexcel IAL", "Pearson"]];
  var MAX = 8, Z = 9000, FLAG = "ev_tour_new", STORE = "ev_design_v1";

  /* ---------------- saved state ---------------- */
  function T() { if (!ST.tour || typeof ST.tour !== "object") ST.tour = {}; return ST.tour; }
  /* EV.save() waits a moment before it writes. A tour answer must survive a tab that is closed or reloaded at once,
     so the same saved object is also written straight away. */
  function flush() { try { localStorage.setItem(STORE, JSON.stringify(ST)); } catch (e) { } }
  function save() { T().at = Date.now(); EV.save(); flush(); }
  function signedIn() { return !!(ST.profile && LV && LV.hasSession && LV.hasSession()); }
  function isTeacher() { try { return ((LV.user() || {}).role || "") === "teacher"; } catch (e) { return false; } }
  function low(x) { return String(x || "").trim().toLowerCase(); }
  function me() { try { return low((LV.user() || {}).email); } catch (e) { return ""; } }
  function firstName() { return String((ST.profile && ST.profile.name) || "").trim().split(/\s+/)[0] || ""; }
  /* the tour on this device belongs to this account (or to nobody yet) */
  function mine() { var w = T().who; return !w || w === me(); }
  function started() { var t = T(); return typeof t.step === "number" && !t.done && !!t.who && t.who === me(); }

  /* ---------------- the mark of a newly created account ---------------- */
  function flag() { try { return low(localStorage.getItem(FLAG)); } catch (e) { return ""; } }
  function setFlag(email) { email = low(email); if (!email) return; try { localStorage.setItem(FLAG, email); } catch (e) { } }
  function clearFlag() { try { if (flag() && flag() === me()) localStorage.removeItem(FLAG); } catch (e) { } }
  function isNew() { var m = me(); return !!m && flag() === m && !(mine() && T().done); }
  /* Both hooks only listen to the result: the functions themselves and what they return are untouched. */
  function watch(name, seen) {
    if (!LV || typeof LV[name] !== "function") return;
    var f = LV[name];
    LV[name] = function () {
      var args = arguments, p = f.apply(this, args);
      try { if (p && p.then) p.then(function (x) { try { seen(x, args); } catch (e) { } }, function () { }); } catch (e) { }
      return p;
    };
  }
  /* (a) Create account worked in this browser (with or without "confirm your email" still to do) */
  watch("signUp", function (x, args) { var f = args[0] || {}; if (x && x.ok && f.role !== "teacher") setFlag(f.email); });
  /* (b) arrived from the "confirm your email" link. A password-reset link is never a new account. */
  watch("adoptLink", function (x) { if (x && x.ok && x.type !== "recovery" && !isTeacher()) setFlag((LV.user() || {}).email); });

  /* ---------------- subjects ---------------- */
  function levelList() {
    return LEVELS.map(function (l) {
      var L = (EV.LEVELS || []).filter(function (x) { return x.lk === l[0]; })[0];
      var subs = L ? L.subjects.filter(function (o) { return !o.soon; }) : [];
      return { lk: l[0], name: l[1], sub: l[2], subjects: subs };
    }).filter(function (l) { return l.subjects.length; });
  }
  function shownLevels() {
    var all = levelList(), want = (T().levels || []).filter(function (k) { return all.some(function (l) { return l.lk === k; }); });
    return want.length ? all.filter(function (l) { return want.indexOf(l.lk) >= 0; }) : all;
  }
  function picks() {
    var t = T();
    if (!Array.isArray(t.picks)) t.picks = (ST.favs || []).filter(function (r) { return EV.BYREF[r] && !EV.BYREF[r].soon; }).slice(0, MAX);
    t.picks = t.picks.filter(function (r) { return EV.BYREF[r]; });
    return t.picks;
  }
  /* liked subjects + recent subjects, the student's first pick first */
  function commitSubjects() {
    var t = T(); if (!Array.isArray(t.picks) || !t.touched) return;
    var chosen = picks().slice(0, MAX), old = (ST.favs || []).slice();
    var shown = {}; shownLevels().forEach(function (l) { l.subjects.forEach(function (o) { shown[o.ref] = 1; }); });
    /* a subject that was on the screen and is not ticked is no longer liked; liked subjects from other levels stay */
    old.forEach(function (r) { if (chosen.indexOf(r) < 0 && shown[r] && ST.favs.indexOf(r) >= 0) EV.toggleFav(r); });
    chosen.forEach(function (r) { if (ST.favs.indexOf(r) < 0) EV.toggleFav(r); });
    var keep = ST.favs.filter(function (r) { return chosen.indexOf(r) < 0; });
    ST.favs.length = 0; chosen.concat(keep).forEach(function (r) { ST.favs.push(r); });
    chosen.slice().reverse().forEach(function (r) { EV.touchRecent(r); });
    t.touched = 0; EV.save();
  }
  function firstSubject() {
    var all = picks().concat(ST.favs || [], ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean);
    return all[0] || null;
  }

  /* ---------------- exam date ---------------- */
  function today() { return EV.today(); }
  function okDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || "") && d >= today() && !isNaN(new Date(d + "T12:00:00")); }
  function niceDate(d) { try { return new Date(d + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return d; } }
  function planExams() { return (ST.plan && ST.plan.exams) || []; }
  /* take back only what the tour itself set */
  function clearDate() {
    var t = T(), d = t.date; if (!d) return;
    if (ST.plan && ST.plan.exams) ST.plan.exams = ST.plan.exams.filter(function (e) { return !(e.date === d && (t.dated || []).indexOf(e.ref) >= 0); });
    if (ST.exam && ST.exam._global === d) delete ST.exam._global;
    t.date = ""; t.dated = []; EV.save();
  }
  function setDate(d) {
    var t = T(); if (t.date && t.date !== d) clearDate();
    ST.exam = ST.exam || {}; ST.exam._global = d;
    var done = [];
    picks().forEach(function (r) {
      var own = planExams().filter(function (e) { return e.ref === r; })[0];
      if (own && (t.dated || []).indexOf(r) < 0 && own.date !== d) return; /* the student set this subject's own date before: leave it */
      if (EV.planSetExam && !EV.planSetExam(r, d)) done.push(r);
    });
    t.date = d; t.dated = done; EV.save();
  }

  /* ---------------- voice (voice.js) ---------------- */
  function voiceOK() { return !!(EV.voice && EV.voice.supported && EV.voice.prefs); }
  function voiceOn() { try { return !!EV.voice.prefs().on; } catch (e) { return false; } }
  function voiceAsked() { try { return !!EV.voice.prefs().asked; } catch (e) { return false; } }
  /* the real card: made by voice.js (pressing the 🎙 button while voice is off draws it), kept out of sight by our CSS */
  function voiceCard() {
    var c = document.getElementById("voiceAsk"); if (c) return c;
    var b = document.getElementById("voiceBtn"); if (b && !voiceOn()) b.click();
    return document.getElementById("voiceAsk");
  }
  function voiceChoose(yes) {
    if (!voiceOK()) return false;
    if (yes && voiceOn()) return true;
    if (!yes && voiceAsked() && !document.getElementById("voiceAsk")) return true; /* already answered "Not now" */
    var c = voiceCard(), b = c && c.querySelector('[data-v="' + (yes ? "yes" : "no") + '"]');
    if (!b) return false;
    b.click();
    if (yes) setTimeout(function () { var d = $('#voiceCoach [data-vc="done"]'); if (d && wiz) try { d.focus(); } catch (e) { } }, 80);
    return true;
  }

  /* ---------------- style ---------------- */
  var CSS =
    "body.evTourOn #voiceAsk,body.evTourOn #voiceFloat{display:none!important}body.evTourOn #toast{z-index:" + (Z + 60) + "}html.evTourLock{overflow:hidden}" +
    ".evTour{position:fixed;inset:0;z-index:" + Z + ";display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(3,4,5,.9);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:var(--ivory,#eceee8);animation:tourIn .25s ease}" +
    "@keyframes tourIn{from{opacity:0}to{opacity:1}}" +
    ".tourCard{position:relative;display:flex;flex-direction:column;width:min(680px,100%);max-height:min(780px,100%);background:var(--deck,#0b0e12);border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:22px;box-shadow:0 30px 90px rgba(0,0,0,.7);overflow:hidden}" +
    ".tourTop{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--rim,rgba(255,255,255,.07))}" +
    ".tourProg{flex:1;min-width:0;display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}" +
    ".tourDots{display:flex;gap:5px;list-style:none;margin:0;padding:0}.tourDots li{width:20px;height:6px;border-radius:99px;background:var(--deck3,#191f27)}.tourDots li.was{background:var(--goldline,rgba(240,180,41,.35))}.tourDots li.on{background:var(--gold,#f0b429)}" +
    ".tourStepTx{font-size:.78rem;color:#aab1b9;font-weight:600;white-space:nowrap}" +
    ".tourSkip{flex:none;min-height:42px;padding:0 15px;border-radius:999px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:transparent;color:var(--ivory,#eceee8);font-weight:600;font-size:.82rem;white-space:nowrap}.tourSkip:hover{border-color:var(--goldline,rgba(240,180,41,.35))}" +
    ".tourBody{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:22px 22px 18px;overscroll-behavior:contain}" +
    ".tourBody h2{font-size:1.5rem;line-height:1.22;margin:0 0 8px;outline:none}.tourBody p{margin:0 0 12px;color:#c9ced4;line-height:1.6;font-size:.95rem}.tourBody p.tourNote{font-size:.84rem;color:#aab1b9}" +
    ".tourHi{font-size:2.4rem;line-height:1;margin:0 0 12px}" +
    ".tourFoot{display:flex;gap:10px;justify-content:flex-end;align-items:center;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--rim,rgba(255,255,255,.07))}.tourFoot .btn{min-height:46px}" +
    ".tourLvs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:6px}" +
    ".tourLv,.tourSub{position:relative;display:flex;align-items:center;gap:10px;text-align:left;border-radius:14px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);min-width:0}" +
    ".tourLv{flex-direction:column;align-items:flex-start;gap:4px;min-height:92px;padding:14px}.tourLv b{font-size:1rem;line-height:1.25}.tourLv span{font-size:.78rem;color:#aab1b9}" +
    ".tourLv[aria-pressed=true],.tourSub[aria-pressed=true]{border-color:var(--gold,#f0b429);background:var(--goldsoft,rgba(240,180,41,.13))}" +
    ".tourLv .tourTk,.tourSub .tourOrd{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:.8rem;line-height:1;font-style:normal;background:var(--gold,#f0b429);color:#1b1300}" +
    ".tourLv .tourTk{position:absolute;top:10px;right:10px}.tourLv[aria-pressed=false] .tourTk,.tourSub[aria-pressed=false] .tourOrd{display:none}" +
    ".tourGridH{font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:#aab1b9;font-weight:700;margin:16px 0 8px}" +
    ".tourGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}" +
    ".tourSub{min-height:56px;padding:8px 10px}.tourSub .tourIc{flex:none;font-size:1.25rem;width:28px;text-align:center}.tourSub .tourTx{flex:1;min-width:0}.tourSub .tourNm{display:block;font-weight:700;font-size:.88rem;line-height:1.25;overflow-wrap:anywhere}.tourSub .tourCd{display:block;font:500 .7rem var(--mono,monospace);color:#aab1b9;overflow-wrap:anywhere}" +
    ".tourSub.full{opacity:.5;cursor:not-allowed}.tourSub[hidden],.tourGridH[hidden],.tourGrid[hidden]{display:none}" +
    ".tourCount{position:sticky;bottom:-18px;margin:14px -22px -18px;padding:10px 22px;background:var(--deck,#0b0e12);border-top:1px solid var(--rim,rgba(255,255,255,.07));font-size:.86rem;font-weight:600;color:var(--ivory,#eceee8)}" +
    ".tourField{display:grid;gap:6px;font-size:.84rem;color:#c9ced4;font-weight:600;margin:0 0 10px}.tourField input{min-height:46px;background:var(--deck2,#12171d);border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:12px;color:var(--ivory,#eceee8);padding:10px 12px;font:500 1rem var(--body,inherit);width:100%;max-width:100%}.tourField input:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:2px}" +
    ".tourMsg{min-height:1.4em;font-size:.86rem;color:var(--gold,#f0b429);margin:0 0 10px}" +
    ".tourList{list-style:none;margin:6px 0 14px;padding:0;display:grid;gap:8px}.tourList li{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:14px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d)}.tourList .tourIc{flex:none;font-size:1.3rem;width:30px;text-align:center}.tourList b{display:block;font-size:.95rem}.tourList span.tourDs{display:block;font-size:.86rem;color:#c9ced4;line-height:1.5}.tourList .tourCr{display:inline-block;margin-top:5px;font-size:.74rem;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid var(--tealline,rgba(47,224,205,.38));color:var(--teal,#2fe0cd)}" +
    ".tourVoice{padding:14px;border-radius:14px;border:1px dashed var(--tealline,rgba(47,224,205,.38));background:var(--tealsoft,rgba(47,224,205,.11))}.tourVoice b{display:block;margin-bottom:4px}.tourVoice p{font-size:.86rem;margin:0 0 10px}.tourRow{display:flex;gap:8px;flex-wrap:wrap}.tourRow .btn{min-height:44px}" +
    ".tourFc{border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:18px;background:linear-gradient(170deg,#101722,#0b0e12);padding:18px;margin:6px 0 14px}.tourFc .tourTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold,#f0b429);font-weight:700;margin:0 0 8px}.tourFc .tourQ{font-size:1.12rem;line-height:1.45;color:var(--ivory,#eceee8);margin:0}.tourFc .tourA{margin:14px 0 0;padding-top:14px;border-top:1px dashed var(--rim2,rgba(255,255,255,.14));color:var(--ivory,#eceee8)}.tourFc .tourA small{display:block;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--teal,#2fe0cd);font-weight:700;margin-bottom:4px}" +
    ".tourWait{display:flex;gap:12px;align-items:center;padding:18px;border-radius:14px;border:1px solid var(--rim2,rgba(255,255,255,.14));margin:6px 0 14px}.tourSpin{flex:none;width:22px;height:22px;border-radius:50%;border:3px solid var(--deck3,#191f27);border-top-color:var(--gold,#f0b429);animation:tourSpin 1s linear infinite}@keyframes tourSpin{to{transform:rotate(360deg)}}" +
    ".tourActs{display:grid;gap:8px;margin:6px 0 4px}.tourAct{display:flex;gap:12px;align-items:center;min-height:56px;padding:10px 14px;border-radius:14px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);text-align:left}.tourAct:hover{border-color:var(--goldline,rgba(240,180,41,.35))}.tourAct .tourIc{flex:none;font-size:1.3rem;width:30px;text-align:center}.tourAct b{display:block;font-size:.95rem}.tourAct span.tourDs{display:block;font-size:.82rem;color:#aab1b9}.tourAct .tourGo{margin-left:auto;color:var(--gold,#f0b429);font-weight:700}" +
    ".tourCf{position:absolute;inset:0;z-index:2;display:grid;place-items:center;padding:20px;background:rgba(3,4,5,.86)}.tourCf[hidden]{display:none}.tourCfBox{width:min(420px,100%);padding:20px;border-radius:18px;background:var(--deck2,#12171d);border:1px solid var(--rim2,rgba(255,255,255,.14))}.tourCfBox h3{font-size:1.15rem;margin:0 0 6px;outline:none}.tourCfBox p{margin:0 0 14px;color:#c9ced4;font-size:.9rem;line-height:1.55}" +
    /* the big welcome screen */
    ".evTour.intro .tourCard{width:min(900px,100%);min-height:min(640px,100%);border-color:var(--goldline,rgba(240,180,41,.35));background:radial-gradient(120% 90% at 50% 0%,rgba(240,180,41,.14),transparent 60%),radial-gradient(90% 70% at 50% 100%,rgba(47,224,205,.1),transparent 65%),var(--deck,#0b0e12);box-shadow:0 40px 120px rgba(0,0,0,.8),0 0 0 1px rgba(240,180,41,.12)}" +
    ".evTour.intro .tourTop,.evTour.intro .tourFoot{display:none}.evTour.intro .tourBody{display:flex;padding:40px 28px}" +
    ".tourIntro{margin:auto;width:100%;max-width:640px;display:flex;flex-direction:column;align-items:center;text-align:center}" +
    ".tourLogo{width:124px;height:124px;object-fit:cover;border-radius:50%;margin:0 0 22px;filter:drop-shadow(0 12px 34px rgba(240,180,41,.35))}" +
    ".tourIntro .tourEy{font-size:.76rem;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--gold,#f0b429);margin:0 0 10px}" +
    ".tourBody .tourIntro h2{font-size:clamp(2rem,5.2vw,3.1rem);line-height:1.08;margin:0 0 16px}.tourBody .tourIntro p.tourLead{font-size:1.1rem;line-height:1.6;color:#d6dadf;margin:0 0 28px;max-width:52ch}" +
    ".tourIntroBtns{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%}" +
    ".tourBig{min-height:60px;min-width:min(340px,100%);padding:0 34px;border-radius:999px;border:1px solid var(--gold,#f0b429);background:var(--gold,#f0b429);color:#1b1300;font-weight:800;font-size:1.12rem;box-shadow:0 14px 40px rgba(240,180,41,.28)}.tourBig:hover{background:#ffc53d}" +
    ".tourLater{min-height:46px;padding:0 22px;border-radius:999px;border:1px solid transparent;background:transparent;color:#c9ced4;font-weight:600;font-size:.95rem;text-decoration:underline;text-underline-offset:4px}.tourLater:hover{color:var(--ivory,#eceee8);border-color:var(--rim2,rgba(255,255,255,.14))}" +
    ".tourBody .tourIntro p.tourNote{margin:22px 0 0}" +
    "@media(max-width:720px){.evTour.intro .tourBody{padding:28px 20px}.tourLogo{width:104px;height:104px}.tourBig{width:100%}}" +
    "@media(max-width:720px){.evTour{padding:0}.tourCard{width:100%;height:100%;max-height:none;border-radius:0;border:0}.tourTop{padding-top:calc(10px + env(safe-area-inset-top,0px))}.tourBody{padding:20px 16px 16px}.tourCount{margin:14px -16px -16px;padding:10px 16px;bottom:-16px}.tourFoot .btn{flex:1}.tourLvs{grid-template-columns:1fr}.tourLv{min-height:64px;flex-direction:row;align-items:center;flex-wrap:wrap;padding-right:44px}.tourLv .tourTk{top:50%;margin-top:-12px}.tourGrid{grid-template-columns:repeat(2,minmax(0,1fr))}.tourDots li{width:14px}}" +
    /* spotlight walk */
    ".evSpot{position:fixed;inset:0;z-index:" + Z + "}.spotCatch{position:absolute;inset:0;background:transparent}" +
    ".spotHole{position:fixed;border-radius:16px;border:2px solid var(--gold,#f0b429);box-shadow:0 0 0 200vmax rgba(3,4,5,.78);pointer-events:none}" +
    ".spotTip{position:fixed;width:min(340px,calc(100vw - 24px));padding:16px;border-radius:16px;background:var(--deck2,#12171d);border:1px solid var(--goldline,rgba(240,180,41,.35));box-shadow:0 20px 60px rgba(0,0,0,.75);color:var(--ivory,#eceee8)}" +
    ".spotTip .tourNm{font-size:.74rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gold,#f0b429);margin:0 0 4px}.spotTip h2{font-size:1.1rem;margin:0 0 6px;outline:none}.spotTip p.tourDs{margin:0 0 12px;font-size:.9rem;line-height:1.55;color:#c9ced4}.spotTip .tourRow{justify-content:space-between}.spotTip .btn{min-height:44px}" +
    "@media(prefers-reduced-motion:reduce){.evTour,.tourSpin{animation:none}}";
  function css() { if (document.getElementById("evTourCss")) return; var s = document.createElement("style"); s.id = "evTourCss"; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------------- shared overlay helpers ---------------- */
  var wiz = null, spot = null, prevFocus = null, paused = false, confirmOn = false;
  function visible(n) { return !!n && !n.hidden && n.getClientRects().length > 0; }
  /* another pop-up, panel or full-screen tool is open: the tour waits */
  function otherOpen() {
    if (document.body.classList.contains("pvOpen") || document.body.classList.contains("inMock") || document.body.classList.contains("tqOpen")) return true;
    try { if (EV.wsIsOpen && EV.wsIsOpen()) return true; } catch (e) { }
    return $$('[aria-modal="true"],.sheet.open,#drawer.open,.modal.open,.modal.on,#tqRoot,#chRoot,#pvRoot,.ttOver,#knovoLiveModal,#voiceCoach,#shWrap,#calcPopup.open,#streakPop')
      .some(function (n) { return n !== wiz && n !== spot && !(wiz && wiz.contains(n)) && !(spot && spot.contains(n)) && visible(n); });
  }
  function focusables(root) {
    return $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', root).filter(visible);
  }
  /* voice.js may open its own small cards because the student pressed "Turn on voice": they stay reachable */
  function outsideOK(n) { return !!(n && n.closest && n.closest("#voiceCoach,#voiceTalk,#voiceBubble")); }
  function trap(e, root) {
    if (e.key !== "Tab" || outsideOK(document.activeElement)) return;
    var f = focusables(root); if (!f.length) { e.preventDefault(); return; }
    var i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  }
  function onFocusIn(e) {
    var root = spot ? $(".spotTip", spot) : wiz ? (confirmOn ? $("#evTourCf", wiz) : wiz) : null;
    if (!root || root.contains(e.target) || outsideOK(e.target)) return;
    var f = focusables(root); if (f.length) try { f[0].focus(); } catch (x) { }
  }
  function lock(on) {
    document.body.classList.toggle("evTourOn", on);
    document.documentElement.classList.toggle("evTourLock", !!(on && wiz));
  }
  function giveBack() {
    var p = prevFocus; prevFocus = null;
    if (!p || p === document.body || p === document.documentElement || !p.isConnected || !visible(p) || (p.closest && p.closest('[aria-hidden="true"],[hidden]'))) p = document.getElementById("menuBtn");
    if (p && p.focus) try { p.focus({ preventScroll: true }); } catch (e) { }
  }

  /* ============================================================
     THE WIZARD
     ============================================================ */
  function step() { var t = T(), n = typeof t.step === "number" ? t.step : 0; return Math.max(0, Math.min(STEPS.length - 1, n)); }
  function openWizard() {
    if (wiz) return;
    css(); endSpot(true);
    var t = T(); if (!mine()) t = ST.tour = {};      /* someone else's tour was left on this device: start clean */
    t.who = me(); t.done = false; save();
    prevFocus = document.activeElement;
    wiz = document.createElement("div"); wiz.id = "evTour"; wiz.className = "evTour";
    wiz.setAttribute("role", "dialog"); wiz.setAttribute("aria-modal", "true"); wiz.setAttribute("aria-labelledby", "evTourH");
    wiz.innerHTML = '<div class="tourCard"><div class="tourTop"><div class="tourProg"><ol class="tourDots" aria-hidden="true"></ol><span class="tourStepTx" id="evTourStep"></span></div>' +
      '<button type="button" class="tourSkip" id="evTourSkip">Skip the tour</button></div>' +
      '<p class="sr" id="evTourLive" role="status" aria-live="polite"></p>' +
      '<div class="tourBody" id="evTourBody"></div>' +
      '<div class="tourFoot"><button type="button" class="btn" id="evTourBack">← Back</button><button type="button" class="btn gold" id="evTourNext">Next →</button></div>' +
      '<div class="tourCf" id="evTourCf" hidden><div class="tourCfBox" role="alertdialog" aria-modal="true" aria-labelledby="evTourCfH" aria-describedby="evTourCfP"><h3 id="evTourCfH" tabindex="-1">Skip the tour?</h3>' +
      '<p id="evTourCfP">Nothing is lost. What you chose so far is saved, and you can take the tour any time from the ☰ menu.</p>' +
      '<div class="tourRow"><button type="button" class="btn gold" id="evTourCfNo">Keep going</button><button type="button" class="btn" id="evTourCfYes">Skip the tour</button></div></div></div></div>';
    document.body.appendChild(wiz); lock(true);
    wiz.addEventListener("click", onWizClick);
    wiz.addEventListener("input", onWizInput);
    document.addEventListener("keydown", onWizKey, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("ev-flash", onFlash);
    draw(true);
  }
  function closeWizard() {
    if (!wiz) return;
    document.removeEventListener("keydown", onWizKey, true);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("ev-flash", onFlash);
    wiz.remove(); wiz = null; confirmOn = false; lock(!!spot);
  }
  function onFlash() { if (wiz && !intro() && STEPS[step()] === "card") draw(false); }

  function intro() { return typeof T().step !== "number"; }
  function draw(focus) {
    if (!wiz) return;
    var body = $("#evTourBody", wiz), isIntro = intro();
    wiz.classList.toggle("intro", isIntro);
    if (isIntro) {
      $("#evTourLive", wiz).textContent = "";
      wiz.setAttribute("aria-describedby", "evTourLead");
      body.innerHTML = HTML.intro(); body.scrollTop = 0;
      if (focus) { var st = $("#evTourStart", wiz); if (st) try { st.focus({ preventScroll: true }); } catch (e) { } }
      return;
    }
    var i = step(), id = STEPS[i];
    wiz.removeAttribute("aria-describedby");
    $(".tourDots", wiz).innerHTML = STEPS.map(function (_, k) { return '<li class="' + (k === i ? "on" : k < i ? "was" : "") + '"></li>'; }).join("");
    var tx = "Step " + (i + 1) + " of " + STEPS.length;
    $("#evTourStep", wiz).textContent = tx;
    $("#evTourLive", wiz).textContent = tx + ": " + NAMES[id];
    body.innerHTML = HTML[id]();
    body.scrollTop = 0;
    var back = $("#evTourBack", wiz), next = $("#evTourNext", wiz);
    back.hidden = i === 0;
    next.textContent = nextLabel(id);
    $("#evTourSkip", wiz).hidden = id === "done";
    if (id === "subjects") paintSubjects();
    if (focus) { var h = $("#evTourH", wiz); if (h) try { h.focus({ preventScroll: true }); } catch (e) { } }
  }
  function nextLabel(id) {
    if (id === "done") return "Open my dashboard →";
    if (id === "level") return (T().levels || []).length ? "Next →" : "Skip this step →";
    if (id === "subjects") return picks().length ? "Next →" : "Skip this step →";
    if (id === "exam") { var d = $("#evTourDate", wiz); return (d && d.value) || T().date ? "Next →" : "Skip this step →"; }
    if (id === "card") return T().card ? "Next →" : "Skip this step →";
    return "Next →";
  }

  var HTML = {
    /* the big welcome screen: the first thing a new account sees */
    intro: function () {
      var n = firstName();
      return '<div class="tourIntro"><img class="tourLogo" src="assets/eduverse-logo.png" alt="EduVerse" width="124" height="124">' +
        '<p class="tourEy">Your account is ready</p><h2 id="evTourH" tabindex="-1">Welcome to EduVerse' + (n ? ", " + esc(n) : "") + "!</h2>" +
        '<p class="tourLead" id="evTourLead">Take a quick tour to set EduVerse up for you: pick your subjects, add your exam date, meet Knovo and try one flashcard. It takes about 1 minute.</p>' +
        '<div class="tourIntroBtns"><button type="button" class="tourBig" id="evTourStart">Start the tour</button><button type="button" class="tourLater" id="evTourNotNow">Not now</button></div>' +
        '<p class="tourNote">You can skip any step. If you choose “Not now”, the tour waits for you in the ☰ menu.</p></div>';
    },
    level: function () {
      var cur = T().levels || [];
      return '<h2 id="evTourH" tabindex="-1">What are you studying?</h2><p>Choose one or more. This only decides which subjects you see next.</p>' +
        '<div class="tourLvs" role="group" aria-label="Your level">' + levelList().map(function (l) {
          var on = cur.indexOf(l.lk) >= 0;
          return '<button type="button" class="tourLv" data-lk="' + esc(l.lk) + '" aria-pressed="' + on + '"><b>' + esc(l.name) + "</b><span>" + esc(l.sub) + " · " + l.subjects.length + ' subjects</span><span class="tourTk" aria-hidden="true">✓</span></button>';
        }).join("") + "</div>";
    },
    subjects: function () {
      var ls = shownLevels();
      return '<h2 id="evTourH" tabindex="-1">Pick your subjects</h2><p>Choose 1 to ' + MAX + ". Tap your most important subject first. Your dashboard and your plan will use them straight away.</p>" +
        '<label class="tourField" for="evTourQ">Find a subject<input id="evTourQ" type="search" autocomplete="off" placeholder="Type a name or a code, like Physics or 9709"></label>' +
        ls.map(function (l) {
          return '<p class="tourGridH" data-lh="' + esc(l.lk) + '">' + esc(l.name) + '</p><div class="tourGrid" role="group" aria-label="' + esc(l.name) + ' subjects" data-lg="' + esc(l.lk) + '">' + l.subjects.map(function (o) {
            return '<button type="button" class="tourSub" data-ref="' + esc(o.ref) + '" data-find="' + esc((o.s.name + " " + o.s.code).toLowerCase()) + '" aria-pressed="false"><span class="tourIc" aria-hidden="true">' + esc(o.s.icon || "📘") + '</span><span class="tourTx"><span class="tourNm">' + esc(o.s.name) + '</span><span class="tourCd">' + esc(o.s.code || "") + '</span></span><span class="tourOrd" aria-hidden="true"></span></button>';
          }).join("") + "</div>";
        }).join("") +
        '<p class="tourNote" id="evTourNone" hidden style="margin-top:14px">No subject matches that. Try a shorter word or the syllabus code.</p>' +
        '<p class="tourCount" id="evTourCount" role="status" aria-live="polite"></p>';
    },
    exam: function () {
      var d = T().date || "", n = picks().length;
      return '<h2 id="evTourH" tabindex="-1">When is your first exam?</h2><p>EduVerse counts down to it and builds a short plan for every day until then. You can change the date, or set one for each subject, later on the Exam plan page.</p>' +
        '<label class="tourField" for="evTourDate">Exam date' + (n > 1 ? " (one date for all " + n + " subjects)" : "") + '<input type="date" id="evTourDate" min="' + today() + '" value="' + esc(d) + '"></label>' +
        '<p class="tourMsg" id="evTourDateMsg" role="status" aria-live="polite"></p>' +
        '<div class="tourRow"><button type="button" class="btn" id="evTourNoDate">I do not know yet</button></div>' +
        (n ? "" : '<p class="tourNote" style="margin-top:12px">You have not picked a subject yet, so the date is saved for your countdown only. Add subjects on the Plan page for a day-by-day plan.</p>');
    },
    knovo: function () {
      var C = (LV && LV.CREDIT_COSTS) || {}, line = "";
      try { line = EV.creditLine ? EV.creditLine() : ""; } catch (e) { }
      var h = '<h2 id="evTourH" tabindex="-1">Meet Knovo, your study tutor</h2><p>Knovo knows the EduVerse notes for your subjects. Three things to try:</p><ul class="tourList">' +
        '<li><span class="tourIc" aria-hidden="true">💬</span><span><b>Ask on any page</b><span class="tourDs">Press “Ask Knovo” (the Knovo tab on a phone) and type your question. Knovo explains it step by step, in English unless you choose another language.</span>' + (typeof C.chat === "number" ? '<span class="tourCr">' + C.chat + " credit for a normal message</span>" : "") + "</span></li>" +
        '<li><span class="tourIc" aria-hidden="true">🎙</span><span><b>Talk quiz</b><span class="tourDs">Knovo asks flashcard questions out loud. You answer by voice or by typing.</span><span class="tourCr">Uses no credits</span></span></li>' +
        '<li><span class="tourIc" aria-hidden="true">✨</span><span><b>Live Lesson</b><span class="tourDs">Name a topic and Knovo teaches it on a board, step by step, with voice.</span>' + (typeof C.whiteboard === "number" ? '<span class="tourCr">' + C.whiteboard + " credits for one lesson</span>" : "") + "</span></li></ul>" +
        (line ? '<p class="tourNote">Your Knovo credits: <b style="color:var(--ivory,#eceee8)">' + esc(line) + "</b>. Reading notes, flashcards, practice questions and mocks never use credits.</p>" : "");
      if (!voiceOK()) return h + '<p class="tourNote">Voice control needs Chrome, Edge or Safari. Everything else works without it.</p>';
      var st = T().voice || "";
      if (voiceOn()) return h + '<div class="tourVoice"><b>🎙 Voice is on</b><p style="margin:0">Say “Hey Knovo” once, then just keep talking until you say “goodbye”. Or press 🎙 at the top. You can switch it off in ☰ → Profile & settings.</p></div>';
      return h + '<div class="tourVoice"><b>🎙 Want to use your voice?</b><p>Say “Hey Knovo” once and have a conversation: ask a question, open a page, or say “speak in another language”. Your browser will ask for the microphone. You can switch it off any time in ☰ → Profile & settings.</p>' +
        '<div class="tourRow"><button type="button" class="btn teal" id="evTourVoiceYes">Turn on voice</button><button type="button" class="btn" id="evTourVoiceNo" aria-pressed="' + (st === "no") + '">Not now</button></div>' +
        '<p class="tourNote" id="evTourVoiceMsg" role="status" aria-live="polite" style="margin:10px 0 0">' + (st === "no" ? "No problem. Voice stays off." : "") + "</p></div>";
    },
    card: function () {
      var o = firstSubject(), t = T();
      var head = '<h2 id="evTourH" tabindex="-1">Try one flashcard</h2>';
      if (!EV.flashReady) return head + "<p>One real card" + (o ? " from " + esc(o.s.name) : "") + ', so you leave the tour having done something.</p><div class="tourWait" role="status" aria-live="polite"><span class="tourSpin" aria-hidden="true"></span><span>Getting your flashcards ready. This takes a moment.</span></div>';
      var c = pickCard();
      if (!c) return head + '<p>There are no flashcards for your subjects yet. They are being prepared.</p><p class="tourNote">You can go on. Every subject page has a Flashcards tab when its cards are ready.</p>';
      var tier = (EV.TIERS || [])[c.card.d - 1], saw = t.card && t.card.key === c.card.key, open = saw || t.cardOpen === c.card.key;
      var h = head + "<p>One real card from " + esc(c.o.s.name) + ". Say the answer in your head, then check it.</p>" +
        '<div class="tourFc"><p class="tourTp">' + (tier ? esc(tier.ic + " " + tier.name) : "Question") + (c.card.tp ? " · " + esc(c.card.tp) : "") + '</p><p class="tourQ">' + esc(c.card.q) + "</p>" +
        (open ? '<div class="tourA" id="evTourAns" tabindex="-1"><small>Answer</small>' + esc(c.card.a) + "</div>" : "") + "</div>";
      if (!open) return h + '<div class="tourRow"><button type="button" class="btn gold" id="evTourShow">Show the answer</button></div>';
      if (!saw) return h + '<div class="tourRow" role="group" aria-label="How did you do?"><button type="button" class="btn ok" id="evTourKnew">✓ I knew it</button><button type="button" class="btn" id="evTourNotYet">Not yet</button></div><p class="tourNote" style="margin-top:10px">Be honest. Flashcards build memory, they do not give XP.</p>';
      return h + '<p class="tourMsg" role="status" aria-live="polite" style="color:var(--ok,#5ee39a)">' + (t.card.ok ? "✓ Saved. That card now counts as one you are learning." : "Saved. EduVerse will show you that card again.") + '</p><p class="tourNote">There are ' + EV.cardsFor(c.o).length + " more in " + esc(c.o.s.name) + ", in four levels from Fresh Spawn to Demon Lord.</p>";
    },
    done: function () {
      var o = firstSubject(), t = T(), n = picks().length, bits = [];
      if (n) bits.push(n + " subject" + (n === 1 ? "" : "s") + " pinned");
      if (t.date) bits.push("exam on " + niceDate(t.date));
      if (t.card) bits.push("first flashcard done");
      return '<p class="tourHi" aria-hidden="true">🎉</p><h2 id="evTourH" tabindex="-1">Your dashboard is ready</h2>' +
        "<p>" + (bits.length ? esc(bits.join(" · ")) + ". " : "") + "Here are three good first steps. Choose one, or open your dashboard for a quick look around.</p>" +
        '<div class="tourActs"><button type="button" class="tourAct" data-fin="plan"><span class="tourIc" aria-hidden="true">🎯</span><span><b>My plan for today</b><span class="tourDs">About 20 minutes, picked for you</span></span><span class="tourGo" aria-hidden="true">→</span></button>' +
        (o ? '<button type="button" class="tourAct" data-fin="notes"><span class="tourIc" aria-hidden="true">📖</span><span><b>' + esc(o.s.name) + ' notes</b><span class="tourDs">Start with the first topic</span></span><span class="tourGo" aria-hidden="true">→</span></button>' : "") +
        '<button type="button" class="tourAct" data-fin="knovo"><span class="tourIc" aria-hidden="true">✦</span><span><b>Ask Knovo</b><span class="tourDs">Type any question about your syllabus</span></span><span class="tourGo" aria-hidden="true">→</span></button></div>';
    }
  };

  /* the first Fresh Spawn card the student has not rated yet, from their first subject that has cards */
  function pickCard() {
    var t = T(), list = picks().concat(ST.favs || [], ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean);
    if (!list.length) list = shownLevels().reduce(function (a, l) { return a.concat(l.subjects); }, []);
    for (var i = 0; i < list.length; i++) {
      var cs = EV.cardsFor(list[i]); if (!cs.length) continue;
      if (t.card) { var same = cs.filter(function (c) { return c.key === t.card.key; })[0]; if (same) return { o: list[i], card: same }; continue; }
      var easy = cs.filter(function (c) { return c.d === 1; }), pool = easy.length ? easy : cs;
      var c = pool.filter(function (x) { return !ST.cards[x.key]; })[0] || pool[0];
      return { o: list[i], card: c };
    }
    return null;
  }

  function paintSubjects() {
    if (!wiz) return;
    var p = picks(), q = (($("#evTourQ", wiz) || {}).value || "").trim().toLowerCase(), any = 0;
    $$(".tourSub", wiz).forEach(function (b) {
      var i = p.indexOf(b.dataset.ref), on = i >= 0, full = !on && p.length >= MAX;
      b.setAttribute("aria-pressed", on); b.classList.toggle("full", full);
      if (full) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
      $(".tourOrd", b).textContent = on ? String(i + 1) : "";
      var show = !q || b.dataset.find.indexOf(q) >= 0; b.hidden = !show; if (show) any++;
    });
    $$(".tourGrid", wiz).forEach(function (g) {
      var has = $$(".tourSub", g).some(function (b) { return !b.hidden; });
      g.hidden = !has; var h = $('[data-lh="' + g.dataset.lg + '"]', wiz); if (h) h.hidden = !has;
    });
    $("#evTourNone", wiz).hidden = any > 0;
    $("#evTourCount", wiz).textContent = p.length ? p.length + " of " + MAX + " chosen" + (p.length >= MAX ? ". That is the most for now. Untick one to change it." : "") : "Nothing chosen yet";
    $("#evTourNext", wiz).textContent = nextLabel("subjects");
  }

  /* leaving a step saves what was chosen on it; returns false to stay (only a wrong exam date does that) */
  function leave(id, forward) {
    if (id === "subjects") commitSubjects();
    if (id === "exam") {
      var inp = $("#evTourDate", wiz), v = inp ? inp.value : "", msg = $("#evTourDateMsg", wiz);
      if (v && !okDate(v)) { if (forward) { if (msg) msg.textContent = "Choose a date that is today or later, or press “I do not know yet”."; if (inp) inp.focus(); return false; } return true; }
      if (v) setDate(v); else if (forward && T().date) clearDate();
    }
    if (id === "knovo" && forward && voiceOK() && !voiceOn() && !T().voice) { if (voiceChoose(false)) T().voice = "no"; }
    return true;
  }
  function go(d) {
    if (!wiz || intro()) return;
    var i = step(), id = STEPS[i];
    if (!leave(id, d > 0)) return;
    if (d > 0 && i === STEPS.length - 1) { finish("dash"); return; }
    T().step = Math.max(0, Math.min(STEPS.length - 1, i + d)); save(); draw(true);
  }
  function onWizInput(e) {
    if (e.target.id === "evTourQ") paintSubjects();
    if (e.target.id === "evTourDate") { var m = $("#evTourDateMsg", wiz); if (m) m.textContent = ""; $("#evTourNext", wiz).textContent = e.target.value ? "Next →" : "Skip this step →"; }
  }
  function onWizClick(e) {
    var t = e.target, b = t.closest ? t.closest("button") : null; if (!b || !wiz) return;
    if (b.id === "evTourStart") { T().step = 0; save(); draw(true); return; }
    if (b.id === "evTourNotNow") return skipTour("later");
    if (b.id === "evTourNext") return go(1);
    if (b.id === "evTourBack") return go(-1);
    if (b.id === "evTourSkip") return askSkip(true);
    if (b.id === "evTourCfNo") return askSkip(false);
    if (b.id === "evTourCfYes") return skipTour();
    if (b.dataset.lk) {
      var L = T().levels = (T().levels || []).slice(), k = L.indexOf(b.dataset.lk);
      if (k >= 0) L.splice(k, 1); else L.push(b.dataset.lk);
      b.setAttribute("aria-pressed", k < 0); save(); $("#evTourNext", wiz).textContent = nextLabel("level"); return;
    }
    if (b.dataset.ref) {
      var p = picks(), j = p.indexOf(b.dataset.ref);
      if (j >= 0) p.splice(j, 1);
      else if (p.length >= MAX) { $("#evTourCount", wiz).textContent = "You can choose up to " + MAX + ". Untick one to change it."; return; }
      else p.push(b.dataset.ref);
      T().touched = 1; save(); paintSubjects(); return;
    }
    if (b.id === "evTourNoDate") { var inp = $("#evTourDate", wiz); if (inp) inp.value = ""; if (T().date) clearDate(); T().step = step() + 1; save(); draw(true); return; }
    if (b.id === "evTourVoiceYes") {
      var ok = voiceChoose(true); T().voice = ok ? "yes" : ""; save();
      if (ok && voiceOn()) { draw(false); var v = $(".tourVoice", wiz); if (v) { v.setAttribute("tabindex", "-1"); if (!$("#voiceCoach")) v.focus(); } }
      else { var m = $("#evTourVoiceMsg", wiz); if (m) m.textContent = ok ? "Follow the small voice card to finish." : "Voice could not start here. You can turn it on later in ☰ → Profile & settings."; }
      return;
    }
    if (b.id === "evTourVoiceNo") { if (voiceChoose(false)) { T().voice = "no"; save(); b.setAttribute("aria-pressed", "true"); var m2 = $("#evTourVoiceMsg", wiz); if (m2) m2.textContent = "No problem. Voice stays off."; } return; }
    if (b.id === "evTourShow") { var c0 = pickCard(); if (c0) { T().cardOpen = c0.card.key; save(); draw(false); var a = $("#evTourAns", wiz); if (a) a.focus(); } return; }
    if (b.id === "evTourKnew" || b.id === "evTourNotYet") {
      var c = pickCard(); if (!c) return;
      var good = b.id === "evTourKnew";
      EV.reviewCard(c.card.key, good); EV.touchRecent(c.o.ref);
      T().card = { key: c.card.key, ok: good, ref: c.o.ref }; save(); draw(true);
      $("#evTourLive", wiz).textContent = good ? "Saved as a card you knew." : "Saved. You will see that card again."; return;
    }
    if (b.dataset.fin) return finish(b.dataset.fin);
  }
  function askSkip(on) {
    if (!wiz) return;
    confirmOn = !!on; $("#evTourCf", wiz).hidden = !on;
    if (on) { var h = $("#evTourCfNo", wiz); if (h) h.focus(); }
    else { var s = intro() ? $("#evTourStart", wiz) : $("#evTourSkip", wiz); if (s && !s.hidden) s.focus(); else { var x = $("#evTourH", wiz); if (x) x.focus(); } }
  }
  function onWizKey(e) {
    if (!wiz) return;
    if (e.key === "Escape") {
      var vc = $('#voiceCoach [data-vc="done"]'); if (vc) { vc.click(); return; }
      e.preventDefault(); e.stopPropagation(); askSkip(!confirmOn); return;
    }
    trap(e, confirmOn ? $("#evTourCf", wiz) : wiz);
  }
  function markDone(skipped) { var t = T(); t.done = true; t.skipped = !!skipped; t.who = t.who || me(); clearFlag(); save(); }
  function skipTour(how) {
    if (!intro()) leave(STEPS[step()], false);
    markDone(true); closeWizard(); giveBack();
    EV.toast(how === "later" ? "No problem. The tour waits in the ☰ menu: Take the tour." : "Tour skipped. You can take it any time: ☰ menu → Take the tour.");
    if (EV.route && /^(home|dashboard)$/.test(EV.route.name)) EV.render();
  }
  /* system Back (backnav.js): put the tour away for now. It carries on next time, or from the ☰ menu. */
  function pauseTour() {
    if (!wiz) return;
    if (!intro()) leave(STEPS[step()], false);
    paused = true; save(); closeWizard(); giveBack();
    EV.toast("Tour paused. Carry on from the ☰ menu → Take the tour.");
  }
  function finish(what) {
    var o = firstSubject();
    markDone(false); closeWizard(); prevFocus = null;
    if (what === "notes" && o) { EV.go("notes-" + o.slug); return; }
    EV.go("dashboard");
    if (what === "knovo") { setTimeout(function () { if (EV.askKnovo) EV.askKnovo(); }, 350); return; }
    if (what === "plan") { whenDash(function () { var c = document.getElementById("coachCard"); if (c) { c.setAttribute("tabindex", "-1"); c.scrollIntoView({ block: "start", behavior: EV.reduce ? "auto" : "smooth" }); try { c.focus({ preventScroll: true }); } catch (e) { } } }); return; }
    whenDash(startSpot);
  }
  function whenDash(fn) {
    var n = 0, iv = setInterval(function () {
      n++;
      var ok = EV.route && EV.route.name === "dashboard" && $("#view .dashTop");
      if (ok || n > 30) { clearInterval(iv); if (ok) setTimeout(fn, 250); }
    }, 100);
  }

  /* ============================================================
     THE SPOTLIGHT WALK on the real dashboard
     ============================================================ */
  /* the names of the categories that exist now, for the sentence about the menu ("Study, Knovo, Squads, Ranks and the Store") */
  function menuNames() {
    var cs = EV.nav && EV.nav.cats ? EV.nav.cats().filter(function (c) { return c.id !== "dashboard"; }).map(function (c) { return c.id === "store" ? "the Store" : c.t; }) : [];
    if (!cs.length) return "Everything else";
    return cs.length === 1 ? cs[0] : cs.slice(0, -1).join(", ") + " and " + cs[cs.length - 1];
  }
  /* a category in the top row on a computer, or in the bottom bar on a phone */
  function catLink(id) { var a = $('#nav a[data-cat="' + id + '"]'); return visible(a) ? a : $('#tabbar a[data-cat="' + id + '"]'); }
  var STOPS = [
    { find: function () { return $("#evSubnav"); }, t: "The pages of your dashboard",
      d: function (el) { var n = el ? el.querySelectorAll("a.snTab").length : 0; return "Your dashboard has " + (n > 1 ? n + " pages" : "more pages") + ": your plan, your mistakes, exam technique, mocks and more. This row takes you to each one."; } },
    { find: function () { return $("#view .dashTop"); }, t: "Your numbers", d: "Your streak, today’s questions and the mistakes waiting for you. They only move when you really study." },
    { find: function () { return $("#coachCard .card") || $("#coachCard"); }, t: "Your plan", d: "A short plan for today, built from your subjects. Each task ticks itself off when you do it. “Open my plan” shows your exam countdown too." },
    { find: function () { return $("#dlContinue"); }, t: "Carry on quickly", d: "Shortcuts to what you used last, and to anything that is waiting for you." },
    { fixed: true, find: function () { var n = $("#nav"); if (visible(n)) return n; return $("#tabbar"); }, t: "The menu",
      d: function (el) { return el && el.id === "nav" ? menuNames() + " are up here. Rest the mouse on a name with a small arrow to see its pages. The ☰ button has your profile and settings, and the Tools button in the corner has messages (your squad and your friends) and the calculator." : menuNames() + " are down here. “More” has your profile and settings, and every page under “All pages”. The Tools button has messages (your squad and your friends) and the calculator."; } },
    { fixed: true, find: function () { return catLink("universe"); }, t: "Your Universe", d: "Each subject you choose becomes a planet. It gets brighter as you learn its topics, and red where you need more work. Press Study tonight to go straight to the topic that needs you, or visit a friend’s sky." },
    { fixed: true, find: function () { return catLink("arena"); }, t: "Arena and the monthly boss", d: "Race another student in a duel, or fight this month’s boss: a study problem such as cramming or forgetting, with its own entrance, music and sounds (the 🔊 button sets volumes). You need a squad to damage it; practice runs are open to everyone. Good fighters win XP, credits and profile frames." },
    { fixed: true, find: function () { return catLink("squads"); }, t: "Squads, study hall and your class", d: "Join a public squad or make your own, chat with your squad, study quietly together in the hall, and read messages from your teacher in your class." },
    { fixed: true, find: function () { var d = $("#dock"); if (visible(d)) return d; return $('#tabbar a[data-n="knovo"]'); },
      t: "Ask Knovo", d: function (el) { return el && el.id === "dock" ? "Stuck on something? Press this on any page and type your question, or talk to Knovo. Say “open” and a page name and it takes you there." : "Stuck on something? Open the Knovo tab and type your question, or talk to Knovo. Type “open” and a page name and it takes you there."; } }
  ];
  var spotI = 0, spotList = [], spotIv = 0;
  function usable(s) { var el = null; try { el = s.find(); } catch (e) { } return visible(el) ? el : null; }
  function startSpot() {
    if (spot || wiz || !signedIn() || !EV.route || EV.route.name !== "dashboard" || otherOpen()) return;
    css();
    spotList = STOPS.filter(usable); if (!spotList.length) return;
    prevFocus = document.activeElement; spotI = 0;
    spot = document.createElement("div"); spot.id = "evTourSpot"; spot.className = "evSpot";
    spot.innerHTML = '<div class="spotCatch"></div><div class="spotHole" aria-hidden="true"></div>' +
      '<div class="spotTip" role="dialog" aria-modal="true" aria-labelledby="evSpotH" aria-describedby="evSpotP"><p class="tourNm" id="evSpotN"></p><h2 id="evSpotH" tabindex="-1"></h2><p class="tourDs" id="evSpotP"></p>' +
      '<div class="tourRow"><button type="button" class="btn" id="evSpotEnd">End the walk</button><button type="button" class="btn gold" id="evSpotNext">Next →</button></div></div>';
    document.body.appendChild(spot); lock(true);
    spot.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.id === "evSpotEnd") endSpot(); else if (b.id === "evSpotNext") spotGo(spotI + 1);
    });
    document.addEventListener("keydown", onSpotKey, true);
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("scroll", place, true); window.addEventListener("resize", place);
    spotIv = setInterval(place, 300);
    spotGo(0);
  }
  function spotGo(i) {
    if (!spot) return;
    /* a stop whose element is not on the page (or has gone) is skipped */
    while (i < spotList.length && !usable(spotList[i])) i++;
    if (i >= spotList.length) { endSpot(); return; }
    spotI = i;
    var s = spotList[i], el = usable(s), last = !spotList.slice(i + 1).some(usable);
    $("#evSpotN", spot).textContent = (i + 1) + " of " + spotList.length;
    $("#evSpotH", spot).textContent = s.t;
    $("#evSpotP", spot).textContent = typeof s.d === "function" ? s.d(el) : s.d;
    $("#evSpotNext", spot).textContent = last ? "Done ✓" : "Next →";
    if (!s.fixed) {
      var r = el.getBoundingClientRect(), vh = window.innerHeight, y = window.scrollY + r.top;
      var to = r.height + 200 < vh ? y - (vh - r.height) / 2 + 60 : y - 86;
      try { window.scrollTo({ top: Math.max(0, to), behavior: EV.reduce ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, Math.max(0, to)); }
    }
    place();
    var h = $("#evSpotH", spot); try { h.focus({ preventScroll: true }); } catch (e) { }
  }
  function place() {
    if (!spot) return;
    if (!EV.route || EV.route.name !== "dashboard" || !ST.profile) { endSpot(true); return; }
    var s = spotList[spotI], el = s && usable(s);
    if (!el) { spotGo(spotI + 1); return; }
    var r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight, pad = 6;
    var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), x2 = Math.min(vw - 4, r.right + pad), y2 = Math.min(vh - 4, r.bottom + pad);
    var hole = $(".spotHole", spot), tip = $(".spotTip", spot);
    hole.style.left = x + "px"; hole.style.top = y + "px"; hole.style.width = Math.max(0, x2 - x) + "px"; hole.style.height = Math.max(0, y2 - y) + "px";
    var tw = tip.offsetWidth, th = tip.offsetHeight, top;
    if (vh - y2 >= th + 14) top = y2 + 10;
    else if (y >= th + 14) top = y - th - 10;
    else top = Math.max(8, vh - th - 12); /* the element fills the screen: the note sits over its lower part */
    tip.style.top = Math.round(top) + "px";
    tip.style.left = Math.round(Math.max(12, Math.min(vw - tw - 12, r.left + r.width / 2 - tw / 2))) + "px";
  }
  function onSpotKey(e) {
    if (!spot) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endSpot(); return; }
    trap(e, $(".spotTip", spot));
  }
  function endSpot(quiet) {
    if (!spot) return;
    clearInterval(spotIv); spotIv = 0;
    document.removeEventListener("keydown", onSpotKey, true);
    document.removeEventListener("focusin", onFocusIn, true);
    window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place);
    spot.remove(); spot = null; lock(!!wiz);
    if (!quiet) giveBack(); else prevFocus = null;
  }

  /* ============================================================
     WHEN IT STARTS
     ============================================================ */
  function autoOK() {
    var r = EV.route || {};
    return !!(EV.ready && signedIn() && !isTeacher() && !wiz && !spot && !paused && (isNew() || started()) && /^(home|dashboard)$/.test(r.name || ""));
  }
  var autoT = 0, tries = 0;
  function autoCheck() {
    autoT = 0;
    if (!autoOK()) return;
    if (otherOpen() || document.visibilityState === "hidden") { if (tries++ < 40) autoT = setTimeout(autoCheck, 1500); return; }
    openWizard();
  }
  function autoSoon() { if (autoT || wiz || spot) return; tries = 0; autoT = setTimeout(autoCheck, 500); }

  var render0 = EV.render;
  EV.render = function () {
    var r = render0.apply(this, arguments);
    try {
      if (wiz && !ST.profile) closeWizard();          /* signed out somewhere else */
      if (spot) place();
      if (autoOK()) autoSoon();
    } catch (e) { }
    return r;
  };

  function start(force) {
    if (!ST.profile) return false;
    if (wiz) return true;
    if (!force) { if (!autoOK() || otherOpen()) return false; openWizard(); return true; }
    /* asked for by the student (☰ menu, #tour): no welcome screen, straight to the first step */
    endSpot(true); paused = false;
    var t = T();
    if (t.done || !mine() || typeof t.step !== "number") ST.tour = { step: 0, done: false, levels: mine() ? (t.levels || []) : [] };
    openWizard(); return true;
  }
  /* forget the tour on this device and treat the signed-in account as new again (for the owner to preview it) */
  function reset() {
    closeWizard(); endSpot(true); paused = false;
    ST.tour = {}; setFlag(me()); EV.save();
    if (autoOK()) autoSoon();
  }
  EV.tour = {
    start: start, reset: reset,
    state: function () { var t = T(), n = typeof t.step === "number"; return { done: !!(t.done && mine()), step: n ? t.step : null, stepName: wiz && intro() ? "intro" : n ? STEPS[step()] : null, at: t.at || 0, due: isNew(), skipped: !!t.skipped, open: wiz ? "wizard" : spot ? "walk" : null, steps: STEPS.slice() }; },
    walk: startSpot /* the spotlight walk on its own (dashboard only) */
  };

  /* ---------------- ☰ menu entry and #tour ---------------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="#tour"]'); if (!a) return;
    e.preventDefault();
    try { if (EV.closeDrawer) EV.closeDrawer(); } catch (x) { }
    setTimeout(function () { start(true); }, 260);
  }, true);
  V.tour = function (el, r) {
    /* opened by its address: show the dashboard underneath and start */
    try { history.replaceState(history.state, "", "#dashboard"); } catch (e) { }
    el.innerHTML = "";
    setTimeout(function () { try { EV.render(); } catch (e) { } start(true); }, 0);
  };
  if (EV.backnav) {
    try {
      EV.backnav.hide("tour");
      EV.backnav.overlay({ id: "tour", isOpen: function () { return !!wiz; }, close: pauseTour });
      EV.backnav.overlay({ id: "tourWalk", isOpen: function () { return !!spot; }, close: function () { endSpot(); } });
    } catch (e) { }
  }
})();
