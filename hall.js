/* EduVerse · hall.js: the Study hall (#hall), a live, silent study room with a focus timer.
   Needs server-changes/hall.sql for the shared parts (run after duels-ranked.sql and squads.sql). Until that has been
   run, or when the student is signed out, the timer and the student's own numbers still work on this device and the
   shared parts say "almost ready".

   The timer
     25 or 50 minutes, or a custom length (10 to 120), with an optional short break after. It is based on clock times,
     not on counting ticks: the session is { t0, len, paused, pausedAt } in EV.ST.hall.cur, so it survives a reload and a
     sleeping tab. While a session runs ONE timer runs for the whole site (it draws the clock, notices the end and sends
     the beat); it stops when the session is over. The Study hall page has one more slow timer for the room list,
     which stops when the student leaves the page. With no session and off the page, nothing of this file is running.
   The shared hall (server)
     eduverse_hall_enter / _beat / _leave / _state / _top. The beat goes about once a minute and carries no number: the
     server counts the focus time from its own clock. If the server ended the session (the tab slept for more than about
     3 minutes) the site simply starts it again; the gap is not counted on the server.
   Numbers
     "My focus" shows, for each day, the larger of what this device counted and what the account has on the server, so a
     new device shows the account's numbers and a phone that slept still shows the time the student really sat.
     Squad numbers (the Squads page, the "Squad focus" table on Ranks) are the server's only.
   Days and weeks
     One clock for every student, wherever they live: a day runs from 00:00 to 00:00 in world time (UTC) and a week
     starts on Monday, on the server and on this device alike (the device keeps its days under the same dates as the
     server, so the two never count one session on two different days). The page never names a time zone. It shows a
     countdown ("ends in 2 d 4 h") and says when a new day starts on the student's OWN clock ("5:00 AM").
   A session counts as finished (streak, achievements) when its timer reaches the end, or when it is ended early after
   at least 10 minutes of focus. Focus sessions give no XP: XP comes only from questions, topics and exams.
   Sound: a soft chime at the end ONLY when the student switched it on (the same setting as the dashboard focus timer,
   ST.focusSound === true). No chat, no messages, no reactions anywhere: silence is the point.

   Pieces other files may use (always check they exist first)
     EV.hall.load(force)   a promise of { st, err }: st is the last answer of eduverse_hall_state (or undefined),
                           err is "", "signin", "setup" or a plain message. Asked at most every 20 seconds.
     EV.hall.state()       the same, without asking
     EV.hall.session()     null, or { phase: "focus" | "break" | "done", paused, left (seconds), ref }
     EV.hall.dur(min)      "45 min", "1 h 15 min"
     EV.hall.subject(ref)  the name of a subject code ("" when unknown)
   Events: "ev-hall" on document whenever the server answer or the session changed. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !EV.views || EV.hall) return;
  var esc = EV.esc, V = EV.views;
  var MIN = 10, MAX = 120, FIN = 600, BEAT = 60000, STORE = "ev_design_v1";
  var WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function $(s, r) { return (r || document).querySelector(s); }
  function now() { return Date.now(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(secs) { secs = Math.max(0, Math.ceil(secs)); var h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60; return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s); }
  function dur(min) { min = Math.max(0, Math.floor(Number(min) || 0)); if (min < 60) return min + " min"; var h = Math.floor(min / 60), m = min % 60; return h + " h" + (m ? " " + m + " min" : ""); }
  /* a day is the world-time (UTC) day, the same as on the server: see "Days and weeks" above */
  function dayKey(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function keyAdd(key, n) { var p = String(key).split("-"); return dayKey(Date.UTC(+p[0], +p[1] - 1, +p[2] + n, 12)); }
  function keyDow(key) { var p = String(key).split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).getUTCDay(); }
  /* the moments the day and the week end, and how to say them without naming a time zone */
  function dayEnd(t) { var d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); }
  function weekEnd(t) { var d = new Date(t), dow = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow + 7); }
  function inText(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60; return d ? d + " d " + h + " h" : h ? h + " h " + mi + " min" : mi + " min"; }
  /* "A new day starts at 5:00 AM on your clock, and a new week every Monday at 5:00 AM." (the student's own clock) */
  function rollText() {
    var de = dayEnd(now()), we = weekEnd(now()), tm = timeOfDay(de), wd;
    try { wd = new Date(we).toLocaleDateString("en-US", { weekday: "long" }); } catch (e) { wd = WD[new Date(we).getDay()]; }
    if (new Date(de).getHours() === 0 && new Date(de).getMinutes() === 0) return "A new day starts at midnight on your clock, and a new week every " + wd + ".";
    return "A new day starts at " + tm + " on your clock, and a new week every " + wd + " at " + timeOfDay(we) + ".";
  }
  function timeOfDay(t) { try { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { var d = new Date(t); return d.getHours() + ":" + pad(d.getMinutes()); } }
  /* the hall offers school subjects only (O Level, IGCSE, A Level, Edexcel IAL): no SAT, ACT or IELTS */
  function school(o) { return !!o && !/^(sat|act|ielts)(\/|$)/i.test(String(o.ref || "")) && !/^(sat|act|ielts)$/i.test(String(o.lk || "")); }
  function subject(ref) { var o = ref && EV.BYREF && EV.BYREF[ref]; return school(o) ? (o.s.name + " " + (o.s.code || "")).trim() : ""; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function fire() { try { document.dispatchEvent(new CustomEvent("ev-hall")); } catch (e) { } }
  function onPage() { return !!(EV.route && EV.route.name === "hall" && document.getElementById("hlPage")); }

  /* ------------------------------------------------------------------ what this device remembers ------------------------------------------------------------------ */
  function H() {
    var ST = EV.ST; if (!ST.hall || typeof ST.hall !== "object") ST.hall = {};
    var h = ST.hall; if (!h.days || typeof h.days !== "object") h.days = {}; if (!h.pref || typeof h.pref !== "object") h.pref = {};
    h.done = Number(h.done) || 0; h.best = Number(h.best) || 0; return h;
  }
  function cur() { var c = H().cur; return c && typeof c === "object" && c.t0 > 0 && c.len > 0 ? c : null; }
  function save() { try { EV.save(); } catch (e) { } }
  /* focus seconds of a session at time t (the clock, minus the pauses) */
  function elapsed(c, t) { return Math.max(0, Math.min(c.len, ((c.pausedAt || t) - c.t0 - (c.paused || 0)) / 1000)); }
  function endsAt(c) { return c.t0 + (c.paused || 0) + c.len * 1000; }
  function soundOn() { return EV.ST.focusSound === true; }
  function localDays() {
    var h = H(), out = {}, k, c = cur();
    for (k in h.days) if (h.days.hasOwnProperty(k) && h.days[k]) out[k] = { s: Number(h.days[k].s) || 0, n: Number(h.days[k].n) || 0 };
    if (c && c.phase === "focus") { k = dayKey(now()); out[k] = out[k] || { s: 0, n: 0 }; out[k].s += Math.floor(elapsed(c, now())); }
    return out;
  }
  /* days in a row with a finished session, ending today (or yesterday, when today has none yet) */
  function streakOf(days, today) {
    var n = 0, k = today; if (!(days[k] && days[k].n)) k = keyAdd(k, -1);
    while (days[k] && days[k].n) { n++; k = keyAdd(k, -1); }
    return n;
  }
  /* my numbers: for each day the larger of this device's count and the account's count on the server */
  function mine() {
    var t = now(), tk = dayKey(t), ld = localDays(), me = SRV.st && SRV.st.me, sd = {}, i, days = [];
    if (me && Array.isArray(me.days) && /^\d{4}-\d\d-\d\d$/.test(me.day || "")) for (i = 0; i < 7; i++) sd[keyAdd(me.day, i - 6)] = Math.max(0, Math.floor(Number(me.days[i]) || 0));
    for (i = 6; i >= 0; i--) { var k = keyAdd(tk, -i); days.push({ k: k, min: Math.max(ld[k] ? Math.floor(ld[k].s / 60) : 0, sd[k] || 0), today: i === 0, wd: WD[keyDow(k)] }); }
    var dow = (keyDow(tk) + 6) % 7, week = 0; days.forEach(function (d, ix) { if (ix >= 6 - dow) week += d.min; });
    var ls = streakOf(ld, tk);
    return { days: days, today: days[6].min, week: week, streak: Math.max(ls, me ? Number(me.streak) || 0 : 0), best: Math.max(H().best, ls, me ? Number(me.best_streak) || 0 : 0), done: H().done };
  }

  /* ------------------------------------------------------------------ the server ------------------------------------------------------------------ */
  var SRV = { st: undefined, err: "", at: 0, wait: null, beatAt: 0, beating: false, enterAt: 0, booted: false, note: "" };
  function can() { return !!(LV && LV.rpc && LV.hasSession && LV.hasSession() && EV.ST.profile); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function take(st) {
    if (!st || typeof st !== "object" || !st.me) return;
    SRV.st = st; SRV.err = ""; SRV.at = now();
    if (!Array.isArray(st.room)) st.room = [];
    fire(); paintRoom(); paintMine();
  }
  function fail(e) { SRV.err = e && e.setup ? "setup" : ((e && e.message) || "Could not reach the hall."); SRV.at = now(); fire(); paintRoom(); }
  function snapshot() { return { st: SRV.st, err: can() ? SRV.err : "signin" }; }
  /* the room and my account's numbers (asked at most every 20 seconds unless forced) */
  function load(force) {
    if (!can()) return Promise.resolve(snapshot());
    if (SRV.wait) return SRV.wait;
    if (!force && SRV.at && now() - SRV.at < 20000) return Promise.resolve(snapshot());
    SRV.wait = rpc("eduverse_hall_state").then(function (st) { SRV.wait = null; take(st); reconcile(); return snapshot(); }, function (e) { SRV.wait = null; fail(e); return snapshot(); });
    return SRV.wait;
  }
  function enterServer() {
    var c = cur(); if (!c || c.phase !== "focus" || c.pausedAt || !can() || SRV.err === "setup") return;
    if (now() - SRV.enterAt < 30000) return; SRV.enterAt = now();
    var left = c.len - elapsed(c, now()), mins = Math.min(MAX, Math.max(MIN, Math.ceil(left / 60)));
    rpc("eduverse_hall_enter", { p_minutes: mins, p_ref: c.ref || null, p_show_subject: c.show !== false }).then(function (st) { SRV.beatAt = now(); SRV.note = ""; take(st); },
      function (e) { if (e.setup) { fail(e); return; } SRV.note = e.message || ""; say(SRV.note, true); });
  }
  function beat() {
    var c = cur(); if (!c || c.phase !== "focus" || !can() || SRV.err === "setup") return;
    if (SRV.beating && now() - SRV.beatAt < 30000) return;       /* one at a time (a beat that never comes back does not block the next for ever) */
    SRV.beating = true; SRV.beatAt = now();
    rpc("eduverse_hall_beat", { p_paused: !!c.pausedAt }).then(function (st) {
      SRV.beating = false; take(st);
      var c2 = cur(); if (c2 && c2.phase === "focus" && !c2.pausedAt && st && st.me && st.me.in === false) enterServer();   /* the server ended it (a long gap): start again */
    }, function (e) { SRV.beating = false; if (e.setup) fail(e); });
  }
  function leaveServer() {
    if (!can() || SRV.err === "setup") return;
    rpc("eduverse_hall_leave").then(take, function (e) { if (e.setup) fail(e); });
  }
  /* after the first answer of a visit: a session that runs on the account but not on this device (it was started on
     another device) is shown here too. A session on the server is NEVER ended from here just because this device does not
     know it: it may belong to another device, and one that nobody keeps alive ends by itself after about 3 minutes. */
  function reconcile() {
    var me = SRV.st && SRV.st.me, c = cur(), h = H(); if (!me) return;
    if (me.in && !c) {
      var first = !SRV.booted, plan = Number(me.minutes_planned) || 0, done = Math.max(0, Number(me.mins) || 0) * 60;
      if (first && plan >= MIN && done < plan * 60 && !(h.endedAt && now() - h.endedAt < 240000)) {
        h.cur = { id: String(now()), t0: now() - done * 1000, len: plan * 60, brk: 0, ref: me.ref || "", show: me.show_subject !== false, paused: 0, pausedAt: me.paused ? now() : 0, phase: "focus" };
        save(); keeper(); paintTimer(); paintRoom(); say("Your focus session is still running.", false);
      }
    } else if (c && c.phase === "focus" && !c.pausedAt && !me.in) enterServer();
    SRV.booted = true;
  }

  /* ------------------------------------------------------------------ the session ------------------------------------------------------------------ */
  var AC = null, T = { tick: 0, page: 0, title: null };
  function audio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; } }
  /* three soft notes, made in the browser (no sound file); only when the student switched the chime on */
  function chime() {
    if (!soundOn() || !AC) return;
    try { [[523.25, 0], [659.25, .28], [783.99, .56]].forEach(function (n) { var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + n[1]; o.type = "sine"; o.frequency.value = n[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + .05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1.6); }); } catch (e) { }
  }
  function say(t, bad) { var m = document.getElementById("hlMsg"); if (m && onPage()) { m.textContent = t || ""; m.className = "hlMsg" + (t && bad ? " hlBad" : ""); } else if (t && bad) EV.toast(t); }
  function start(o) {
    var h = H(), mins = Math.round(Number(o.minutes));
    if (!(mins >= MIN && mins <= MAX)) return false;
    h.pref = { len: mins, brk: o.brk || 0, ref: o.ref || "", show: o.show !== false, custom: !!o.custom };
    h.cur = { id: String(now()) + Math.floor(Math.random() * 1000), t0: now(), len: mins * 60, brk: o.brk || 0, ref: o.ref || "", show: o.show !== false, paused: 0, pausedAt: 0, phase: "focus" };
    save(); if (soundOn()) audio();
    SRV.enterAt = 0; SRV.beatAt = now(); SRV.note = ""; enterServer(); keeper(); paintTimer(); paintRoom(); paintMine(); fire();
    tick(); say("Focus session started: " + dur(mins) + ". Good luck.", false);
    return true;
  }
  function pause() {
    var c = cur(); if (!c || c.phase !== "focus" || c.pausedAt) return;
    c.pausedAt = now(); save(); beat0(); paintTimer(); paintRoom(); tick(); fire(); say("Paused. Your time is safe.", false);
  }
  function resume() {
    var c = cur(); if (!c || c.phase !== "focus" || !c.pausedAt) return;
    c.paused = (c.paused || 0) + Math.max(0, now() - c.pausedAt); c.pausedAt = 0; save(); beat0(); paintTimer(); paintRoom(); tick(); fire(); say("Back to focus.", false);
  }
  function beat0() { SRV.beating = false; beat(); }          /* a pause or a resume is told to the server at once */
  /* end the focus part: early = the student stopped it; at = when the clock ran out (may be in the past after a sleep) */
  function finish(early, at) {
    var h = H(), c = cur(); if (!c || c.phase !== "focus") return;
    at = at || now();
    var secs = early ? Math.floor(elapsed(c, at)) : c.len, counted = !early || secs >= FIN, dup = false;
    /* two tabs of this device may both see the end: the first one counts it, the other takes over what the first saved */
    try { dup = localStorage.getItem("ev_hall_fin") === String(c.id); if (!dup) localStorage.setItem("ev_hall_fin", String(c.id)); } catch (e) { }
    if (dup) { c.dup = (c.dup || 0) + 1; if (c.dup <= 6) { setTimeout(fromStore, 350); return; } }
    {
      var k = dayKey(at), d = h.days[k] || (h.days[k] = { s: 0, n: 0 }); d.s = (Number(d.s) || 0) + secs;
      if (counted) { d.n = (Number(d.n) || 0) + 1; h.done++; EV.ST.focusDone = (EV.ST.focusDone || 0) + 1; }
      var keys = Object.keys(h.days).sort(); while (keys.length > 120) delete h.days[keys.shift()];
      h.best = Math.max(h.best, streakOf(h.days, dayKey(now())));
    }
    c.sum = { secs: secs, early: !!early, counted: counted }; c.endAt = at; c.pausedAt = 0; h.endedAt = now();
    if (!early && c.brk > 0 && at + c.brk * 60000 > now()) { c.phase = "break"; c.bEnd = at + c.brk * 60000; } else c.phase = "done";
    save(); leaveServer(); chime();
    var msg = early ? (counted ? "Session ended: " + dur(secs / 60) + " of focus." : "Session ended after " + dur(secs / 60) + ".") : "Session complete: " + dur(secs / 60) + " of focus." + (c.phase === "break" ? " Time for a short break." : "");
    if (!onPage()) EV.toast((early ? "" : "🎉 ") + msg);
    keeper(); paintTimer(); paintRoom(); paintMine(); fire(); say(msg, false); title();
    try { if (EV.checkBadges) EV.checkBadges(); } catch (e) { }
  }
  function endBreak(skipped) {
    var c = cur(); if (!c || c.phase !== "break") return;
    c.phase = "done"; c.breakOver = !skipped; save(); if (!skipped) chime();
    keeper(); paintTimer(); fire(); say(skipped ? "Break skipped." : "Break over. Ready for another session?", false); title();
    if (!skipped && !onPage()) EV.toast("Break over. Ready for another session?");
  }
  function clear() { var h = H(); if (h.cur) { delete h.cur; save(); } fromPref(); keeper(); paintTimer(); paintRoom(); fire(); title(); }

  /* the one timer of a running session: the clock, the end, the beat */
  function tick() {
    var c = cur(), t = now();
    if (!c || c.phase === "done") { keeper(); title(); drawClock(); return; }      /* the session went away (ended in another tab, progress reset): stop */
    if (c && c.phase === "focus" && !c.pausedAt && t >= endsAt(c)) { finish(false, endsAt(c)); return; }
    if (c && c.phase === "break" && t >= c.bEnd) { endBreak(false); return; }
    if (c && c.phase === "focus" && t - SRV.beatAt >= BEAT) beat();
    drawClock(); title(); chip();
  }
  function keeper() {
    var c = cur(), need = !!(c && (c.phase === "focus" || c.phase === "break"));
    if (need && !T.tick) T.tick = setInterval(tick, 1000);
    else if (!need && T.tick) { clearInterval(T.tick); T.tick = 0; }
    chip();
  }
  function title() {
    var c = cur(), on = c && (c.phase === "focus" || c.phase === "break");
    if (!on) { if (T.title !== null) { document.title = T.title; T.title = null; } return; }
    if (T.title === null) T.title = document.title;
    var txt = c.phase === "break" ? clock((c.bEnd - now()) / 1000) + " · Break" : (c.pausedAt ? "⏸ " : "") + clock(c.len - elapsed(c, now())) + (c.pausedAt ? " · Paused" : " · Focus");
    txt += " | EduVerse"; if (document.title !== txt) document.title = txt;
  }
  /* a small link back to the hall while a session runs and the student is on another page */
  function chip() {
    var c = cur(), el = document.getElementById("hlChip"), r = EV.route || {}, b = document.body;
    var show = !!(c && (c.phase === "focus" || c.phase === "break")) && r.name !== "hall" && r.name !== "signin" && !!EV.ST.profile &&
      !(b.classList.contains("inMock") || b.classList.contains("chOpen") || b.classList.contains("pfOpen") || b.classList.contains("inKnovo") || document.getElementById("duRoot"));
    if (!show) { if (el) el.remove(); return; }
    css();
    if (!el) { el = document.createElement("a"); el.id = "hlChip"; el.className = "hlChip"; el.href = "#hall"; el.innerHTML = '<i aria-hidden="true"></i><span id="hlChipT"></span>'; document.body.appendChild(el); }
    var brk = c.phase === "break", left = brk ? (c.bEnd - now()) / 1000 : c.len - elapsed(c, now()), txt = clock(left), word = brk ? "Break" : c.pausedAt ? "Paused" : "Focus";
    var sp = el.lastChild; if (sp.textContent !== word + " " + txt) sp.textContent = word + " " + txt;
    el.className = "hlChip" + (brk ? " brk" : c.pausedAt ? " pau" : "");
    var lab = word + ": " + Math.ceil(left / 60) + " min left. Open the Study hall"; if (el.getAttribute("aria-label") !== lab) el.setAttribute("aria-label", lab);
  }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".hlPage .btn{white-space:normal;text-align:center;line-height:1.25}.hlPage .btn.sm{min-height:40px}" +
    ".hlGrid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:16px;align-items:start}.hlSide{display:grid;gap:16px;min-width:0}" +
    "@media(max-width:860px){.hlGrid{grid-template-columns:minmax(0,1fr)}}" +
    ".hlH{font-size:1.18rem;font-weight:700;letter-spacing:-.01em}" +
    ".hlTimer{display:grid;gap:18px;justify-items:center;text-align:center;padding:30px 22px 26px;background:radial-gradient(120% 80% at 50% 0%,rgba(47,224,205,.09),transparent 62%),var(--deck);border-color:var(--rim2)}" +
    ".hlTimer.run{background:radial-gradient(120% 80% at 50% 0%,rgba(240,180,41,.10),transparent 62%),var(--deck)}" +
    ".hlRing{position:relative;width:min(300px,70vw);aspect-ratio:1}.hlRing svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}" +
    ".hlRing .trk{fill:none;stroke:var(--deck3);stroke-width:7}.hlRing .arc{fill:none;stroke:var(--gold);stroke-width:7;stroke-linecap:round;transition:stroke-dashoffset 1s linear}" +
    ".hlTimer.brk .arc,.hlTimer.idle .arc{stroke:var(--teal)}.hlTimer.pau .arc{stroke:#8b939c}" +
    ".hlClock{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:6px;padding:0 26px}" +
    "#hlTime{font-family:var(--display);font-weight:800;font-size:clamp(3rem,15vw,4.7rem);line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}#hlTime.long{font-size:clamp(2.3rem,11vw,3.5rem)}" +
    ".hlPhase{font-size:.74rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#a9b0b8}.hlTimer.run .hlPhase{color:var(--gold)}.hlTimer.brk .hlPhase{color:var(--teal)}" +
    ".hlNow{font-size:1.02rem;font-weight:600;overflow-wrap:anywhere}.hlEnds{font-size:.86rem;color:#a9b0b8;margin-top:-10px}" +
    ".hlForm{display:grid;gap:14px;width:100%;max-width:440px;text-align:left}" +
    ".hlSeg{border:0;padding:0;margin:0;min-width:0;display:grid;gap:7px}.hlSeg legend{padding:0;font-size:.74rem;color:#a9b0b8}.hlSeg>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}" +
    ".hlSeg label{position:relative;display:block;cursor:pointer}.hlSeg input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}" +
    ".hlSeg span{display:flex;align-items:center;justify-content:center;gap:4px;min-height:46px;padding:4px 8px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);font-weight:700;font-size:.9rem;text-align:center;line-height:1.2}" +
    ".hlSeg input:checked+span{border-color:var(--gold);background:var(--goldsoft);color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold)}.hlSeg input:checked+span::before{content:\"✓ \"}" +
    ".hlSeg input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}" +
    ".hlForm .field{color:#a9b0b8}.hlForm .field input,.hlForm .field select{min-height:46px}" +
    ".hlCheck{display:flex;align-items:center;gap:11px;min-height:44px;cursor:pointer;font-size:.9rem;line-height:1.4}.hlCheck input{flex:none;width:22px;height:22px;accent-color:var(--gold);margin:0}" +
    ".hlGo{min-height:54px;font-size:1rem;width:100%}.hlActs{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;width:100%}.hlActs .btn{min-width:150px;min-height:48px}" +
    ".hlMsg{font-size:.88rem;min-height:1.4em;line-height:1.5;margin:0;color:#b9c0c8}.hlMsg.hlBad{color:var(--bad)}" +
    ".hlDone h3{font-size:1.5rem;font-weight:800}.hlDone{display:grid;gap:8px;justify-items:center}.hlDone p{color:#b9c0c8;line-height:1.55;max-width:38ch}" +
    ".hlTimer.fin .arc{stroke:var(--ok)}.hlTimer.fin .hlRing{animation:hlGlow 2.4s ease-out 2}@keyframes hlGlow{0%{filter:drop-shadow(0 0 0 rgba(94,227,154,0))}40%{filter:drop-shadow(0 0 22px rgba(94,227,154,.55))}100%{filter:drop-shadow(0 0 0 rgba(94,227,154,0))}}" +
    ".hlTick{font-size:2.6rem;line-height:1;color:var(--ok)}" +
    /* the room */
    ".hlList{list-style:none;margin:0;padding:0;display:grid;gap:8px}.hlRow{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px 12px;align-items:center;padding:9px 12px;border-radius:12px;border:1px solid var(--rim);min-height:56px}" +
    ".hlRow.me{border-color:var(--goldline);background:var(--goldsoft)}.hlAv{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--tealsoft);border:1px solid var(--tealline);color:var(--teal);font-weight:800;font-size:.9rem}" +
    ".hlRow.me .hlAv{background:var(--goldsoft);border-color:var(--goldline);color:var(--gold)}" +
    ".hlWho{display:grid;gap:1px;min-width:0;justify-items:start}.hlWho .nm{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}" +
    ".hlName{font-weight:700;font-size:.95rem;background:none;border:0;padding:0;color:var(--ivory);text-align:left;overflow-wrap:anywhere}button.hlName{min-height:40px;min-width:40px;margin:-9px 0;text-decoration:underline;text-decoration-color:var(--rim2);text-underline-offset:3px}button.hlName:hover{text-decoration-color:var(--gold)}" +
    ".hlWho small{color:#a9b0b8;font-size:.8rem;overflow-wrap:anywhere}.hlMins{font-weight:700;font-size:.86rem;white-space:nowrap;font-variant-numeric:tabular-nums}" +
    ".hlQuiet{color:#b9c0c8;font-size:.9rem;line-height:1.55;margin:0}.hlFine{color:#a9b0b8;font-size:.8rem;line-height:1.55;margin:0}" +
    ".hlSoft{padding:14px 16px;border-radius:14px;border:1px dashed var(--rim2);display:grid;gap:8px;justify-items:start;color:#b9c0c8;font-size:.9rem;line-height:1.55}.hlSoft b{color:var(--ivory)}" +
    /* my focus */
    ".hlStats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hlStat{padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);display:grid;gap:2px;min-width:0}" +
    ".hlStat span{font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#a9b0b8;font-weight:700}.hlStat b{font-family:var(--display);font-size:1.45rem;line-height:1.15;font-variant-numeric:tabular-nums}.hlStat small{color:#a9b0b8;font-size:.76rem}" +
    ".hlChart{margin:0;display:grid;gap:8px}.hlChart figcaption{font-size:.74rem;color:#a9b0b8;font-weight:600}" +
    ".hlBars{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:150px;padding-top:4px;border-bottom:1px solid var(--rim2)}" +
    ".hlCol{display:grid;grid-template-rows:auto 1fr;justify-items:center;align-items:end;height:100%;min-width:0;gap:4px}.hlCol .v{font-size:.74rem;font-weight:700;color:var(--ivory);font-variant-numeric:tabular-nums;white-space:nowrap}.hlCol .v.z{color:#8b939c;font-weight:500}" +
    ".hlCol .b{width:min(24px,62%);border-radius:4px 4px 0 0;background:var(--teal);min-height:2px;align-self:end}.hlCol .b.z{background:var(--rim2)}" +
    ".hlDays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;text-align:center;font-size:.74rem;color:#a9b0b8}.hlDays .t{color:var(--ivory);font-weight:800}" +
    /* squad focus table on Ranks */
    ".hlTop .btn.sm{min-height:40px}.hlTopRow{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--rim);min-height:52px}.hlTopRow.me{border-color:var(--goldline);background:var(--goldsoft)}" +
    ".hlTopRow .pos{min-width:26px;text-align:center;font-weight:800;color:#a9b0b8;font-variant-numeric:tabular-nums}.hlTopRow b.nm{overflow-wrap:anywhere}.hlTopRow .mn{font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}" +
    /* the small link on other pages */
    ".hlChip{position:fixed;left:calc(14px + env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:66;display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 15px 0 12px;border-radius:999px;background:rgba(11,14,18,.96);border:1px solid var(--goldline);color:var(--ivory);font-weight:700;font-size:.84rem;text-decoration:none;font-variant-numeric:tabular-nums;box-shadow:0 10px 30px rgba(0,0,0,.55)}" +
    ".hlChip i{width:9px;height:9px;border-radius:50%;background:var(--gold)}.hlChip.brk{border-color:var(--tealline)}.hlChip.brk i{background:var(--teal)}.hlChip.pau i{background:transparent;border:2px solid #a9b0b8}" +
    ".hlChip:focus-visible{outline:2px solid var(--gold);outline-offset:3px}@media(max-width:720px){.hlChip{bottom:calc(82px + env(safe-area-inset-bottom,0px))}}" +
    "@media(prefers-reduced-motion:reduce){.hlRing .arc{transition:none}.hlTimer.fin .hlRing{animation:none}}" +
    "@media print{.hlChip{display:none}}";
  function css() { if (document.getElementById("hlStyle")) return; var st = document.createElement("style"); st.id = "hlStyle"; st.textContent = CSS; document.head.appendChild(st); }

  /* ------------------------------------------------------------------ #hall: the timer card ------------------------------------------------------------------ */
  var R = 54, C = 2 * Math.PI * R, UI = { len: 25, custom: false, mins: 30, brk: 0, ref: "", show: true, sure: 0 };
  function ringHTML(time, phase) {
    return '<div class="hlRing"><svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><circle class="trk" cx="60" cy="60" r="' + R + '"/><circle class="arc" id="hlArc" cx="60" cy="60" r="' + R + '" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="0"/></svg>' +
      '<div class="hlClock"><div id="hlTime" role="timer" aria-live="off" aria-atomic="true">' + time + '</div><div class="hlPhase" id="hlPhase">' + phase + "</div></div></div>";
  }
  function seg(name, legend, opts, val) {
    return '<fieldset class="hlSeg"><legend>' + legend + "</legend><div>" + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (String(o[0]) === String(val) ? " checked" : "") + "><span>" + o[1] + "</span></label>";
    }).join("") + "</div></fieldset>";
  }
  function subjectOptions(sel) {
    var all = (EV.SUBJ || []).filter(school), rec = (EV.ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(school);
    function opt(o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === sel ? " selected" : "") + ">" + esc(subject(o.ref)) + "</option>"; }
    var rest = all.filter(function (o) { return rec.indexOf(o) < 0; }).sort(function (a, b) { return subject(a.ref) < subject(b.ref) ? -1 : 1; });
    return '<option value="">I would rather not say</option>' + (rec.length ? '<optgroup label="My subjects">' + rec.map(opt).join("") + "</optgroup>" : "") + (rest.length ? '<optgroup label="' + (rec.length ? "All other subjects" : "Subjects") + '">' + rest.map(opt).join("") + "</optgroup>" : "");
  }
  function planned() { return UI.custom ? UI.mins : UI.len; }
  /* the form opens with what the student chose last time */
  function fromPref() {
    var p = H().pref;
    if (p.len >= MIN && p.len <= MAX) { if (p.custom || (p.len !== 25 && p.len !== 50)) { UI.custom = true; UI.mins = p.len; } else { UI.custom = false; UI.len = p.len; } }
    UI.brk = p.brk === 5 || p.brk === 10 ? p.brk : 0; UI.ref = p.ref && EV.BYREF && school(EV.BYREF[p.ref]) ? p.ref : ""; UI.show = p.show !== false;
  }
  function timerHTML() {
    var c = cur(), h;
    if (!c) {
      var val = UI.custom ? "custom" : String(UI.len), okLen = planned() >= MIN && planned() <= MAX;
      return { cls: "idle", html: '<h2 class="hlH" id="hlTimerH">Focus timer</h2>' + ringHTML(okLen ? clock(planned() * 60) : "--:--", "Ready when you are") +
        '<div class="hlForm">' + seg("hlLen", "Session length", [[25, "25 min"], [50, "50 min"], ["custom", "Custom"]], val) +
        '<label class="field" for="hlMin" id="hlMinBox"' + (UI.custom ? "" : " hidden") + '>Minutes (10 to 120)<input id="hlMin" type="number" inputmode="numeric" min="' + MIN + '" max="' + MAX + '" step="1" value="' + (UI.mins > 0 ? esc(String(UI.mins)) : "") + '" aria-describedby="hlMsg"></label>' +
        seg("hlBrk", "Short break after", [[0, "No break"], [5, "5 min"], [10, "10 min"]], UI.brk) +
        '<label class="field" for="hlRef">What I am studying (optional)<select id="hlRef">' + subjectOptions(UI.ref) + "</select></label>" +
        '<label class="hlCheck" for="hlShow" id="hlShowBox"' + (UI.ref ? "" : " hidden") + '><input type="checkbox" id="hlShow"' + (UI.show ? " checked" : "") + "><span>Let my squad and friends see this subject in the hall</span></label>" +
        '<label class="hlCheck" for="hlSnd"><input type="checkbox" id="hlSnd"' + (soundOn() ? " checked" : "") + "><span>Play a soft chime when the session ends</span></label>" +
        '<button class="btn gold hlGo" type="button" id="hlStart">Start focus</button></div>' +
        '<p class="hlMsg" id="hlMsg" role="status" aria-live="polite"></p>' };
    }
    if (c.phase === "focus") {
      var p = !!c.pausedAt, sj = subject(c.ref);
      return { cls: p ? "run pau" : "run", html: '<h2 class="hlH" id="hlTimerH">Focus timer</h2>' + ringHTML(clock(c.len - elapsed(c, now())), p ? "Paused" : "Focus") +
        '<p class="hlNow" id="hlNow">' + (sj ? "Studying " + esc(sj) : "Quiet study") + ' · ' + dur(c.len / 60) + '</p><p class="hlEnds" id="hlEnds"></p>' +
        '<div class="hlActs">' + (p ? '<button class="btn gold" type="button" id="hlResume">Resume</button>' : '<button class="btn" type="button" id="hlPause">Pause</button>') +
        '<button class="btn ghost" type="button" id="hlEnd">Finish early</button></div><p class="hlMsg" id="hlMsg" role="status" aria-live="polite"></p>' };
    }
    var sum = c.sum || { secs: 0 }, m = mine(), mins = dur(sum.secs / 60);
    if (c.phase === "break") {
      return { cls: "brk", html: '<h2 class="hlH" id="hlTimerH">Short break</h2>' + ringHTML(clock((c.bEnd - now()) / 1000), "Break") +
        '<p class="hlNow">Well done: ' + mins + ' of focus.</p><p class="hlEnds">Stand up, stretch, drink some water.</p>' +
        '<div class="hlActs"><button class="btn" type="button" id="hlSkip">Skip the break</button></div><p class="hlMsg" id="hlMsg" role="status" aria-live="polite"></p>' };
    }
    h = '<h2 class="hlH" id="hlTimerH">Focus timer</h2>' + ringHTML('<span class="hlTick" aria-hidden="true">✓</span><span class="sr">Finished</span>', sum.counted ? "Session complete" : "Session ended") +
      '<div class="hlDone"><h3>' + (sum.counted ? mins + " of focus" : "You studied " + mins) + "</h3><p>" +
      (sum.counted ? (m.streak > 1 ? "🔥 " + m.streak + " days in a row. " : "") + (m.today ? "That is " + dur(m.today) + " today. " : "") + "Rest your eyes for a moment." : "Every minute counts. A session counts for your streak when you finish it, or stop after at least 10 minutes.") + "</p></div>" +
      '<div class="hlActs"><button class="btn gold" type="button" id="hlAgain">Start another session</button><a class="btn" href="#squad" id="hlToSquad">Back to my squad</a></div><p class="hlMsg" id="hlMsg" role="status" aria-live="polite"></p>';
    return { cls: "fin", html: h };
  }
  function paintTimer() {
    var box = document.getElementById("hlTimer"); if (!box || !onPage()) return;
    var c = cur(), key = c ? c.phase + ":" + (c.pausedAt ? 1 : 0) + ":" + c.id : "idle";
    var act = document.activeElement, had = !!(act && box.contains(act)), id = had ? act.id : "";
    var t = timerHTML(); box.className = "card hlTimer " + t.cls; box.innerHTML = t.html; box.__key = key; UI.sure = 0;
    drawClock();
    if (had) { var to = (id && document.getElementById(id)) || $("#hlResume,#hlPause,#hlAgain,#hlSkip,#hlStart", box); if (to) try { to.focus({ preventScroll: true }); } catch (e) { } }
  }
  /* once a second: only the numbers and the ring move (the buttons stay where they are) */
  function drawClock() {
    if (!onPage()) return;
    var box = document.getElementById("hlTimer"), c = cur(); if (!box) return;
    var key = c ? c.phase + ":" + (c.pausedAt ? 1 : 0) + ":" + c.id : "idle"; if (box.__key !== key) { paintTimer(); return; }
    var arc = document.getElementById("hlArc"), tm = document.getElementById("hlTime"), frac = 0, txt = null;
    if (!c) { var ok = planned() >= MIN && planned() <= MAX; txt = ok ? clock(planned() * 60) : "--:--"; frac = 0; }
    else if (c.phase === "focus") {
      var left = c.len - elapsed(c, now()); txt = clock(left); frac = 1 - left / c.len;
      var e = document.getElementById("hlEnds"), et = c.pausedAt ? "Paused. Take your time." : "Ends at " + timeOfDay(endsAt(c)); if (e && e.textContent !== et) e.textContent = et;
    } else if (c.phase === "break") { var bl = Math.max(0, (c.bEnd - now()) / 1000); txt = clock(bl); frac = 1 - bl / Math.max(1, c.brk * 60); }
    else frac = 0;
    if (tm && txt !== null) { if (tm.textContent !== txt) tm.textContent = txt; tm.classList.toggle("long", txt.length > 5); }
    if (arc) arc.setAttribute("stroke-dashoffset", (C * Math.max(0, Math.min(1, frac))).toFixed(2));
  }

  /* ------------------------------------------------------------------ #hall: in the hall now ------------------------------------------------------------------ */
  function whoHTML(r) {
    var nm = esc(String(r.name || "Student")), h = String(r.handle || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return h && EV.profile ? '<button type="button" class="hlName" data-profile="' + h + '" aria-label="Open the profile of ' + nm + '">' + nm + "</button>" : '<span class="hlName">' + nm + "</span>";
  }
  function roomHTML() {
    var c = cur(), inMe = !!(c && c.phase === "focus"), st = SRV.st, h = "", rows = [], others = 0, ok = false;
    if (inMe) {
      var sj = subject(c.ref), mins = Math.floor(elapsed(c, now()) / 60);
      rows.push('<li class="hlRow me"><span class="hlAv" aria-hidden="true">' + esc(String((EV.ST.profile && EV.ST.profile.name) || "Y").charAt(0).toUpperCase()) + '</span><div class="hlWho"><span class="nm"><span class="hlName">You</span></span><small>' +
        (c.pausedAt ? "On a short pause" : sj ? esc(sj) : "Studying quietly") + '</small></div><span class="hlMins" id="hlMyMins">' + mins + " min</span></li>");
    }
    if (can() && !SRV.err && st) {
      ok = true; others = Math.max(0, Number(st.others) || 0);
      st.room.forEach(function (r) {
        var sj = subject(r.subject);
        rows.push('<li class="hlRow"><span class="hlAv" aria-hidden="true">' + esc(String(r.name || "S").charAt(0).toUpperCase()) + '</span><div class="hlWho"><span class="nm">' + whoHTML(r) +
          '<span class="pill' + (r.rel === "squad" ? " gold" : " teal") + '">' + (r.rel === "squad" ? "Squad" : "Friend") + "</span></span><small>" + (r.paused ? "On a short pause" : sj ? esc(sj) : "Studying quietly") +
          '</small></div><span class="hlMins">' + Math.max(0, Math.floor(Number(r.mins) || 0)) + " min</span></li>");
      });
    }
    var total = rows.length + others;
    h += '<div class="hd"><h2 class="hlH" id="hlRoomH">In the hall now</h2>' + (ok ? '<span class="pill teal" id="hlCount">' + total + " studying</span>" : "") + "</div>";
    if (rows.length) h += '<ul class="hlList" id="hlList">' + rows.join("") + "</ul>";
    if (!can()) h += '<div class="hlSoft" id="hlSignin"><b>Sign in to see who is studying</b><span>Your timer and your own numbers work on this device without it.</span><a class="btn gold sm" href="#signin">Sign in</a></div>';
    else if (SRV.err === "setup") h += '<div class="hlSoft" id="hlSetup"><b>The shared hall is almost ready</b><span>The Study hall database step has not been finished yet. Your timer and your own numbers already work on this device.</span></div>';
    else if (SRV.err) h += '<div class="hlSoft" id="hlErr"><b>Could not look into the hall</b><span>' + esc(SRV.err) + '</span><button class="btn sm" type="button" id="hlRetry">Try again</button></div>';
    else if (!st) h += '<p class="hlQuiet" id="hlLoading">Looking into the hall…</p>';
    else {
      var named = st.room.length;
      if (!named) h += '<p class="hlQuiet" id="hlNone">None of your squad-mates or friends is in the hall right now.</p>';
      h += '<p class="hlQuiet" id="hlOthers">' + (others ? "<b>" + others + "</b> other student" + (others === 1 ? " is" : "s are") + " studying now, quietly." : (inMe || named ? "Nobody else is here right now." : "The hall is empty right now. Start a session and be the first.")) + "</p>";
      h += '<p class="hlFine">Only your squad-mates and friends see your first name here. Everyone else is just a number. No chat, no messages: silence is the point.' +
        (EV.profile ? ' To hide yourself, switch off <button type="button" class="hlName" id="hlHide" style="font-size:inherit">Show when I am online</button> in your profile.' : "") + "</p>";
    }
    return h;
  }
  function paintRoom() {
    var box = document.getElementById("hlRoom"); if (!box || !onPage()) return;
    var h = roomHTML(); if (box.__h === h) return;
    var act = document.activeElement, id = act && box.contains(act) ? (act.id || "") : null, prof = act && box.contains(act) ? act.getAttribute("data-profile") : null;
    box.__h = h; box.innerHTML = h;
    if (id !== null) { var to = (id && document.getElementById(id)) || (prof && box.querySelector('[data-profile="' + prof + '"]')); if (to) try { to.focus({ preventScroll: true }); } catch (e) { } }
  }

  /* ------------------------------------------------------------------ #hall: my focus ------------------------------------------------------------------ */
  function stat(label, big, small, id) { return '<div class="hlStat"><span>' + label + "</span><b id=\"" + id + '">' + big + "</b><small>" + small + "</small></div>"; }
  function mineHTML() {
    var m = mine(), max = Math.max(30, Math.max.apply(null, m.days.map(function (d) { return d.min; })));
    var label = "Minutes of focus in the last 7 days. " + m.days.map(function (d) { return (d.today ? "Today" : d.wd) + ": " + d.min; }).join(", ") + ".";
    return '<h2 class="hlH" id="hlMineH">My focus</h2><div class="hlStats">' +
      stat("Today", dur(m.today), m.today ? "of focus" : "Nothing yet today", "hlToday") + stat("This week", dur(m.week), "ends in " + inText(weekEnd(now()) - now()), "hlWeek") +
      stat("Streak", plural(m.streak, "day"), m.streak ? "with a finished session" : "Finish a session to start one", "hlStreak") + stat("Best streak", plural(m.best, "day"), plural(m.done, "session") + " on this device", "hlBest") + "</div>" +
      '<figure class="hlChart" id="hlChart"><figcaption>Last 7 days, in minutes</figcaption><div class="hlBars" role="img" aria-label="' + esc(label) + '">' +
      m.days.map(function (d) { var z = !d.min; return '<div class="hlCol" title="' + esc((d.today ? "Today" : d.wd) + ": " + dur(d.min)) + '"><span class="v' + (z ? " z" : "") + '">' + d.min + '</span><span class="b' + (z ? " z" : "") + '" style="height:' + (z ? 2 : Math.max(4, Math.round(100 * d.min / max))) + (z ? "px" : "%") + '"></span></div>'; }).join("") +
      '</div><div class="hlDays" aria-hidden="true">' + m.days.map(function (d) { return "<span" + (d.today ? ' class="t"' : "") + ">" + (d.today ? "Today" : d.wd.slice(0, 3)) + "</span>"; }).join("") + "</div></figure>" +
      '<p class="hlFine">A session counts for your streak when you finish it, or stop after at least 10 minutes. ' + (can() && !SRV.err && SRV.st ? "Your squad\u2019s focus minutes are counted by EduVerse while a session runs and this page stays awake." : "These numbers are kept on this device.") + "</p>" +
      '<p class="hlFine" id="hlRoll">' + esc(rollText()) + " It is the same moment for every student.</p>" +
      (SRV.st && SRV.st.me && SRV.st.me.capped ? '<p class="hlFine" id="hlCap">You have reached ' + dur(SRV.st.me.cap_min || 360) + " of counted focus today. That is a lot: time to rest.</p>" : "");
  }
  function paintMine() {
    var box = document.getElementById("hlMine"); if (!box || !onPage()) return;
    var h = mineHTML(); if (box.__h !== h) { box.__h = h; box.innerHTML = h; }
  }

  /* ------------------------------------------------------------------ #hall: the page ------------------------------------------------------------------ */
  function readForm() {
    var box = document.getElementById("hlTimer"); if (!box) return;
    var len = $('input[name="hlLen"]:checked', box), brk = $('input[name="hlBrk"]:checked', box), mi = $("#hlMin", box), rf = $("#hlRef", box), sh = $("#hlShow", box);
    if (len) { UI.custom = len.value === "custom"; if (!UI.custom) UI.len = +len.value; }
    if (mi) { var v = String(mi.value).trim(); UI.mins = /^\d{1,4}$/.test(v) ? +v : NaN; }
    if (brk) UI.brk = +brk.value; if (rf) UI.ref = rf.value; if (sh) UI.show = !!sh.checked;
  }
  function onChange(e) {
    if (!onPage()) return; var t = e.target; if (!t || !t.closest || !t.closest("#hlTimer")) return;
    if (t.id === "hlSnd") { EV.ST.focusSound = !!t.checked; save(); if (t.checked) { audio(); chime(); } say(t.checked ? "The chime is on." : "The chime is off.", false); return; }
    readForm();
    var mb = document.getElementById("hlMinBox"), sb = document.getElementById("hlShowBox"); if (mb) mb.hidden = !UI.custom; if (sb) sb.hidden = !UI.ref;
    if (t.name === "hlLen" && UI.custom) { var mi = document.getElementById("hlMin"); if (mi) try { mi.focus(); mi.select(); } catch (x) { } }
    if (t.id === "hlMin" || t.name === "hlLen") say(UI.custom && !(UI.mins >= MIN && UI.mins <= MAX) ? "Choose a whole number of minutes from 10 to 120." : "", true);
    drawClock();
  }
  function onClick(e) {
    if (!onPage()) return; var t = e.target; if (!t || !t.closest) return;
    if (t.closest("#hlStart")) {
      readForm();
      if (UI.custom && !(UI.mins >= MIN && UI.mins <= MAX && Math.floor(UI.mins) === UI.mins)) { say("Choose a whole number of minutes from 10 to 120.", true); var mi = document.getElementById("hlMin"); if (mi) try { mi.focus(); } catch (x) { } return; }
      start({ minutes: planned(), brk: UI.brk, ref: UI.ref, show: UI.show, custom: UI.custom });
      var p = document.getElementById("hlPause"); if (p) try { p.focus({ preventScroll: true }); } catch (x) { }
      return;
    }
    if (t.closest("#hlPause")) { pause(); return; }
    if (t.closest("#hlResume")) { resume(); return; }
    if (t.closest("#hlEnd")) {
      var b = t.closest("#hlEnd");
      if (!UI.sure) { UI.sure = 1; b.textContent = "Tap again to finish"; setTimeout(function () { if (b.isConnected && UI.sure) { UI.sure = 0; b.textContent = "Finish early"; } }, 4000); return; }
      finish(true); return;
    }
    if (t.closest("#hlSkip")) { endBreak(true); return; }
    if (t.closest("#hlAgain")) { clear(); var s = document.getElementById("hlStart"); if (s) try { s.focus({ preventScroll: true }); } catch (x) { } return; }
    if (t.closest("#hlToSquad")) { var h = H(); if (h.cur && h.cur.phase === "done") { delete h.cur; save(); fire(); } return; }
    if (t.closest("#hlRetry")) { SRV.err = ""; SRV.at = 0; paintRoom(); load(true); return; }
    if (t.closest("#hlHide") && EV.profile) { EV.profile.open(""); return; }
  }
  function pagePoll() {
    if (!onPage()) { stopPage(); return; }
    paintRoom(); paintMine();                                      /* my own minutes move while a session runs */
    var c = cur(); if (document.hidden || !can() || SRV.err === "setup") return;
    if (!(c && c.phase === "focus") && now() - SRV.at >= BEAT - 2000) load(true);    /* a running session already asks with its beat */
  }
  function stopPage() { if (T.page) { clearInterval(T.page); T.page = 0; } }
  V.hall = function (el) {
    css();
    fromPref();
    el.innerHTML = '<div class="in page hlPage" id="hlPage"><div class="pageHead"><span class="eyebrow"><b>Study together</b> · in silence</span><h1>Study hall</h1>' +
      '<p class="sub">A quiet room for focus. Start a timer, see which friends are studying right now, and build a streak. No chat and no messages.</p></div>' +
      '<div class="hlGrid"><section class="card hlTimer" id="hlTimer" aria-labelledby="hlTimerH"></section><div class="hlSide"><section class="card stack" id="hlRoom" aria-labelledby="hlRoomH"></section><section class="card stack" id="hlMine" aria-labelledby="hlMineH"></section></div></div></div>';
    if (!el.__hlWired) { el.__hlWired = 1; el.addEventListener("click", onClick); el.addEventListener("change", onChange); el.addEventListener("input", function (e) { if (e.target && e.target.id === "hlMin") onChange(e); }); }
    tick(); paintTimer(); paintRoom(); paintMine(); keeper(); chip();
    stopPage(); T.page = setInterval(pagePoll, 20000);
    var prev = EV.cleanup; EV.cleanup = function () { stopPage(); if (typeof prev === "function") try { prev(); } catch (e) { } };
    if (can()) { if (SRV.err && SRV.err !== "setup") SRV.err = ""; load(now() - SRV.at > 1500); }
  };

  /* ------------------------------------------------------------------ site-wide: keep a running session alive ------------------------------------------------------------------ */
  document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (cur()) { tick(); if (onPage()) { paintRoom(); paintMine(); } } });
  window.addEventListener("hashchange", function () { setTimeout(function () { if (!onPage()) stopPage(); chip(); title(); }, 0); });
  /* another tab of this device started, paused or ended the session: this tab shows the same */
  function adopt(raw) {
    try { var o = JSON.parse(raw); if (o && o.hall && typeof o.hall === "object" && JSON.stringify(o.hall) !== JSON.stringify(EV.ST.hall || {})) { EV.ST.hall = o.hall; fromPref(); keeper(); paintTimer(); paintRoom(); paintMine(); title(); chip(); } } catch (x) { }
  }
  function fromStore() { try { var raw = localStorage.getItem(STORE); if (raw) adopt(raw); } catch (e) { } }
  window.addEventListener("storage", function (e) { if (e.key === STORE && e.newValue) adopt(e.newValue); });
  function boot() { var c = cur(); if (!c) return; keeper(); tick(); if (c.phase === "focus" && can()) load(true); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 600); }); else setTimeout(boot, 600);

  /* ------------------------------------------------------------------ Ranks: "Squad focus" ------------------------------------------------------------------ */
  var TOP = { data: undefined, err: "", at: 0, wait: null };
  function loadTop(force) {
    if (!can()) { TOP.err = "signin"; return Promise.resolve(); }
    if (TOP.wait) return TOP.wait;
    if (!force && TOP.data && now() - TOP.at < 30000) return Promise.resolve();
    TOP.wait = rpc("eduverse_hall_top").then(function (r) { TOP.wait = null; TOP.data = r && Array.isArray(r.top) ? r : { top: [], mine: null }; TOP.err = ""; TOP.at = now(); ranksChanged(); },
      function (e) { TOP.wait = null; TOP.err = e.setup ? "setup" : (e.message || "Could not load the table."); TOP.at = now(); ranksChanged(); });
    return TOP.wait;
  }
  function ranksChanged() { try { document.dispatchEvent(new CustomEvent("ev-ranks")); } catch (e) { } }
  function topHTML() {
    css();
    var h = '<div class="hlTop" id="hlTop">', d = TOP.data;
    if (!can()) return h + '<div class="empty" style="padding:28px"><b>Sign in to see the squad focus table</b><span>Squads use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>';
    if (TOP.err === "setup") return h + '<div class="empty" style="padding:28px" id="hlTopSetup"><b>Squad focus is almost ready</b><span>The Study hall database step has not been finished yet. Please check back soon.</span><a class="btn gold sm" href="#hall">Open the Study hall</a></div></div>';
    if (TOP.err && !d) return h + '<div class="empty" style="padding:28px"><b>Could not load the table</b><span>' + esc(TOP.err) + '</span><button class="btn gold sm" type="button" data-hl-top="retry">Try again</button></div></div>';
    if (!d) return h + '<div class="empty" style="padding:28px"><b>Loading squad focus…</b></div></div>';
    h += '<div class="card stack"><div class="hd"><h3>📚 Squad focus this week</h3><a class="btn teal sm" href="#hall">Enter the Study hall</a></div>';
    if (!d.top.length) h += '<p class="small muted" style="margin:0" id="hlTopNone">No squad has focus minutes this week yet. Start a session in the Study hall and put your squad on top.</p>';
    else h += d.top.map(function (s) {
      return '<div class="hlTopRow' + (s.mine ? " me" : "") + '"><span class="pos">' + (Number(s.pos) || "") + '</span><div><b class="nm">' + esc(String(s.name || "Squad")) + (s.mine ? " (your squad)" : "") + '</b><div class="small muted">' + plural(Number(s.members) || 0, "member") + '</div></div><span class="mn">' + dur(s.week_min) + "</span></div>";
    }).join("");
    if (d.mine && !d.top.some(function (s) { return s.mine; })) h += '<div class="hlTopRow me" id="hlTopMine"><span class="pos">' + (Number(d.mine.pos) || "") + '</span><div><b class="nm">' + esc(String(d.mine.name || "My squad")) + ' (your squad)</b></div><span class="mn">' + dur(d.mine.week_min) + "</span></div>";
    return h + '<p class="small muted" style="margin:0" id="hlTopWeek">Focus minutes are counted while a focus session runs in the Study hall. They give no XP. This week ends in ' + inText(weekEnd(now()) - now()) + ", for every squad at the same moment.</p></div></div>";
  }
  document.addEventListener("click", function (e) { var b = e.target && e.target.closest && e.target.closest('[data-hl-top="retry"]'); if (!b) return; TOP.err = ""; TOP.data = undefined; ranksChanged(); loadTop(true); });
  EV.ranksExtra = EV.ranksExtra || [];
  EV.ranksExtra.push({ id: "focus", label: "📚 Squad focus", order: 40, html: topHTML, load: function () { return loadTop(false); }, onShow: function () { loadTop(false); } });

  /* ------------------------------------------------------------------ one achievement, the page name, the Back button ------------------------------------------------------------------ */
  var badges0 = EV.badges;
  if (typeof badges0 === "function") EV.badges = function (raw) {
    var b = badges0.apply(this, arguments), t = "Hall Regular", ok = H().done >= 10;
    if (!ok && !raw && (EV.ST.badgeSeen || []).indexOf(t) >= 0) ok = true;       /* once earned, it stays earned (as in core.js) */
    /* s: 2 = not part of the first achievement set, so the achievement wheel asks for exactly what it asked before */
    b.push({ ok: ok, ic: "🏛️", t: t, d: "Finish 10 focus sessions in the Study hall", s: 2 });
    return b;
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments); if (EV.route && EV.route.name === "hall") c.label = "Study hall"; return c; };
  if (EV.backnav) { EV.backnav.parent("hall", function () { return { to: "#squad", label: "Squads" }; }); EV.backnav.title("hall", function () { return "Study hall"; }); }

  EV.hall = {
    open: function () { EV.go("hall"); }, load: load, state: snapshot, top: function () { return TOP; },
    session: function () { var c = cur(); return c ? { phase: c.phase, paused: !!c.pausedAt, left: c.phase === "focus" ? c.len - elapsed(c, now()) : c.phase === "break" ? Math.max(0, (c.bEnd - now()) / 1000) : 0, ref: c.ref || "" } : null; },
    mine: mine, dur: dur, subject: subject, weekEnd: function () { return weekEnd(now()); }, timers: function () { return { tick: !!T.tick, page: !!T.page }; }
  };
})();
