/* EduVerse · remind.js: study reminders, a calendar file and a weekly report card.
   What it does (all on the device, no server, no Knovo credits):
   1. Calendar file (.ics): exam dates and 14 daily study blocks, with alarms. A student's own calendar app can then
      remind them even when EduVerse is closed. Page: #remind.
   2. Reminders on this device: while EduVerse is open the student gets a notification (if they allowed it) and an
      in-page banner at their study time; if they open the site later that day and the plan is not done, a gentle
      banner once. Nothing can reach a closed browser from here: that needs a server.
   3. "My week" (#week): a report card of the last 7 days written for a parent to read, as a picture, a print page
      (PDF) or a text summary.
   Saved in EV.ST.remind (settings) and EV.ST.week (snapshots and a small Talk quiz log). */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views) return;
  var ST = EV.ST, V = EV.views, esc = EV.esc, LV = window.EVLive;

  /* ---------------------------------------------------------------- dates (local calendar days, no time-zone traps) */
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  /* parse "YYYY-MM-DD" into a UTC-based number (only used for day arithmetic, so daylight saving never matters) */
  function dayNum(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  function fromNum(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function addDays(s, n) { var t = dayNum(s); return t === null ? null : fromNum(t + n * 864e5); }
  function nice(s, withYear) { var t = dayNum(s); if (t === null) return ""; var d = new Date(t); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + (withYear ? " " + d.getUTCFullYear() : ""); }
  function localStart(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0).getTime(); }
  function dayOf(ts) { return ymd(new Date(ts)); }
  function toMin(hm) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || "")); if (!m) return null; var h = +m[1], n = +m[2]; return h > 23 || n > 59 ? null : h * 60 + n; }
  function cleanTime(hm) { var v = toMin(hm); return v === null ? "18:00" : pad(Math.floor(v / 60)) + ":" + pad(v % 60); }
  function words(hm) { var v = toMin(cleanTime(hm)), h = Math.floor(v / 60), m = v % 60, ap = h >= 12 ? "pm" : "am", h12 = h % 12 || 12; return h12 + (m ? ":" + pad(m) : "") + " " + ap; }

  /* ---------------------------------------------------------------- saved settings */
  function R() {
    var r = ST.remind;
    if (!r || typeof r !== "object") r = ST.remind = {};
    if (r.on === undefined) r.on = false;
    r.time = cleanTime(r.time);
    return r;
  }
  function W() {
    var w = ST.week;
    if (!w || typeof w !== "object") w = ST.week = {};
    if (!Array.isArray(w.snaps)) w.snaps = [];
    if (!Array.isArray(w.tqLog)) w.tqLog = [];
    return w;
  }
  function save() { try { EV.save && EV.save(); } catch (e) {} }
  function signedIn() { return !!(ST.profile && LV && LV.hasSession && LV.hasSession()); }
  function firstName() {
    var n = String((ST.profile && ST.profile.name) || (LV && LV.user && (LV.user() || {}).name) || "").trim();
    if (/@/.test(n)) n = n.split("@")[0];
    n = n.split(/[\s._\-]+/)[0].replace(/[0-9]+/g, "");
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : "";
  }
  function who() { return firstName() || "This student"; }
  function planNow() { try { return EV.coach && EV.coach.plan ? EV.coach.plan() : { tasks: [], done: 0, total: 0, mins: 0 }; } catch (e) { return { tasks: [], done: 0, total: 0, mins: 0 }; } }

  /* ================================================================ 1. CALENDAR FILE (RFC 5545) */
  function icsEsc(s) {
    return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
      .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
  }
  function u8(cp) { return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; }
  /* fold a content line so no line is longer than 75 octets (UTF-8), never splitting a character */
  function fold(line) {
    var out = [], cur = "", n = 0, ch, i, cp, l;
    for (i = 0; i < line.length; i++) {
      cp = line.codePointAt(i); ch = String.fromCodePoint(cp); if (cp > 0xffff) i++;
      l = u8(cp);
      if (n + l > 75) { out.push(cur); cur = " "; n = 1; }
      cur += ch; n += l;
    }
    out.push(cur);
    return out.join("\r\n");
  }
  function stamp(ms) { var d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z"; }
  function dstr(s) { return s.replace(/-/g, ""); }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x"; }
  function siteUrl() { return /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, "") : ""; }

  function examList() {
    var ex = ST.exam || {}, t0 = today(), out = [];
    Object.keys(ex).forEach(function (k) {
      var v = ex[k]; if (!v || dayNum(v) === null || v < t0) return;
      var o = k === "_global" ? null : EV.BYREF && EV.BYREF[k];
      out.push({ key: k, date: v, name: o && o.s ? o.s.name : "" });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }
  function planMinutes(p) { var m = Math.round(((p && p.mins) || 30) / 5) * 5; return Math.max(20, Math.min(45, m)); }

  /* opts: {time:"18:00", days:14, now:Date.now()} */
  EV.icsBuild = function (opts) {
    opts = opts || {};
    var nowMs = opts.now || Date.now(), nowD = new Date(nowMs), stampNow = stamp(nowMs);
    var hm = cleanTime(opts.time || R().time), tm = toMin(hm), nDays = opts.days || 14;
    var plan = planNow(), dur = planMinutes(plan), url = siteUrl();
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EduVerse//Study plan//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:EduVerse study plan"];
    function alarm(trigger, text) { L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(text), "TRIGGER:" + trigger, "END:VALARM"); }
    /* (a) exam days: all-day events, a reminder a week before and a day before (both at 9 am) */
    var exams = examList();
    exams.forEach(function (e) {
      var title = e.name ? e.name + " exam" : "Exam day";
      L.push("BEGIN:VEVENT", "UID:eduverse-exam-" + slug(e.key) + "-" + dstr(e.date) + "@eduverse.study", "DTSTAMP:" + stampNow,
        "DTSTART;VALUE=DATE:" + dstr(e.date), "DTEND;VALUE=DATE:" + dstr(addDays(e.date, 1)),
        "SUMMARY:" + icsEsc("EduVerse: " + title), "DESCRIPTION:" + icsEsc("Your exam date saved in EduVerse. Good luck! Made by EduVerse."), "CATEGORIES:EduVerse", "TRANSP:TRANSPARENT");
      if (url) L.push("URL:" + url);
      alarm("-P6DT15H", title + " is in one week.");
      alarm("-PT15H", title + " is tomorrow.");
      L.push("END:VEVENT");
    });
    /* (b) a daily study block for the next 14 days. Floating local time: it stays at 6 pm wherever the calendar is. */
    var desc = plan.tasks.length ? "Today's plan from EduVerse:\n" + plan.tasks.map(function (t, i) { return (i + 1) + ". " + t.t + " (" + (t.id === "mk" ? "about 30" : t.min) + " min)"; }).join("\n") + "\nOpen EduVerse to start and for your up-to-date plan." : "Open EduVerse for your plan for the day.";
    var start = ymd(nowD), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
    if (tm <= nowMin) start = addDays(start, 1);
    var endMin = tm + dur, endDay = 0;
    while (endMin >= 1440) { endMin -= 1440; endDay++; }
    for (var i = 0; i < nDays; i++) {
      var day = addDays(start, i), eDay = addDays(day, endDay);
      L.push("BEGIN:VEVENT", "UID:eduverse-plan-" + dstr(day) + "@eduverse.study", "DTSTAMP:" + stampNow,
        "DTSTART:" + dstr(day) + "T" + hm.replace(":", "") + "00", "DTEND:" + dstr(eDay) + "T" + pad(Math.floor(endMin / 60)) + pad(endMin % 60) + "00",
        "SUMMARY:" + icsEsc("EduVerse: today's plan"), "DESCRIPTION:" + icsEsc(desc), "CATEGORIES:EduVerse");
      if (url) L.push("URL:" + url);
      alarm("-PT10M", "EduVerse: today's plan starts in 10 minutes.");
      L.push("END:VEVENT");
    }
    L.push("END:VCALENDAR");
    return L.map(fold).join("\r\n") + "\r\n";
  };
  function download(blob, name) {
    var a = document.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; a.rel = "noopener"; a.style.display = "none"; document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(u); } catch (e) {} }, 1500);
  }
  EV.icsDownload = function (opts) {
    var text = EV.icsBuild(opts);
    download(new Blob([text], { type: "text/calendar;charset=utf-8" }), "eduverse-plan.ics");
    return text;
  };

  /* ================================================================ 2. REMINDERS ON THIS DEVICE */
  var prev = null, timer = null, DAYKEY = "ev_remind_day";
  function claimed(day) { try { return localStorage.getItem(DAYKEY) === day; } catch (e) { return false; } }
  function claim(day) { try { localStorage.setItem(DAYKEY, day); } catch (e) {} var r = R(); r.last = day; save(); }
  function canNotify() { return typeof window.Notification === "function" && Notification.permission === "granted"; }
  function banner(title, text) {
    var b = document.getElementById("remindBanner");
    if (!b) { b = document.createElement("div"); b.id = "remindBanner"; b.setAttribute("role", "status"); b.setAttribute("aria-live", "polite"); document.body.appendChild(b); }
    b.innerHTML = '<div class="rbIc" aria-hidden="true">🎯</div><div class="rbTx"><b>' + esc(title) + '</b><span>' + esc(text) + '</span></div>' +
      '<a class="btn gold sm" href="#dashboard" id="rbGo">Open my plan</a><button type="button" class="rbX" id="rbX" aria-label="Dismiss reminder">✕</button>';
    b.querySelector("#rbX").addEventListener("click", function () { b.remove(); });
    b.querySelector("#rbGo").addEventListener("click", function () { b.remove(); });
    return b;
  }
  function notify(title, body) {
    if (!canNotify()) return false;
    try { new Notification(title, { body: body, tag: "eduverse-plan", icon: "assets/eduverse-logo.png" }); return true; }
    catch (e) {
      /* phones only allow notifications through the service worker */
      try { navigator.serviceWorker.getRegistration().then(function (reg) { if (reg && reg.showNotification) reg.showNotification(title, { body: body, tag: "eduverse-plan", icon: "assets/eduverse-logo.png" }); }); return true; } catch (e2) { return false; }
    }
  }
  /* the checker runs every 20 seconds while the site is open; it is cheap and does nothing unless a reminder is due */
  function tick() {
    trackTalk();
    var r = R(); if (!r.on || !signedIn()) return;
    var now = new Date(), day = ymd(now), hm = now.getHours() * 60 + now.getMinutes(), tm = toMin(r.time);
    if (r.last === day || claimed(day)) { prev = { day: day, before: hm < tm }; return; }
    if (hm < tm) { prev = { day: day, before: true }; return; }
    var live = !!(prev && prev.day === day && prev.before);   /* we watched the clock reach the time */
    prev = { day: day, before: false };
    claim(day);                                               /* at most one reminder a day, across all open tabs */
    var p = planNow(); if (p.total && p.done >= p.total) return;   /* plan already finished: say nothing */
    if (live) {
      var t = "Time for today's plan", body = "It is " + words(r.time) + ". About " + (p.mins || 20) + " minutes, one small step at a time.";
      notify(t, body); banner(t, body);
    } else banner("You planned to study at " + words(r.time), "Your plan is waiting. Even 10 minutes helps.");
  }
  function startTimer() { if (timer) return; timer = setInterval(tick, 20000); document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); }); window.addEventListener("focus", tick); }
  function setReminder(on, hm) {
    var r = R(); if (hm) r.time = cleanTime(hm); r.on = !!on;
    if (on) { var n = new Date(); if (n.getHours() * 60 + n.getMinutes() >= toMin(r.time)) claim(ymd(n)); }   /* no instant banner for a time that has already passed */
    save(); prev = null;
  }
  function permState() {
    if (typeof window.Notification !== "function") return "none";
    return Notification.permission;   /* granted | denied | default */
  }
  function askPermission() {
    return new Promise(function (res) {
      if (permState() !== "default") return res(permState());
      try {
        var p = Notification.requestPermission(function (v) { res(v); });
        if (p && p.then) p.then(res, function () { res("default"); });
      } catch (e) { res("default"); }
    });
  }

  /* ================================================================ 3. THE WEEK REPORT */
  /* Talk quizzes only keep a running total, so a small dated log is kept here (the site is open whenever a quiz is done) */
  function trackTalk() {
    try {
      var w = W(), s = (ST.tq && ST.tq.sessions) || 0;
      if (w.tqSeen === undefined) { w.tqSeen = s; if (s > 0 && ST.tq && dayNum(ST.tq.d) !== null) w.tqLog.push({ d: ST.tq.d, n: 1 }); save(); return; }
      if (s > w.tqSeen) { w.tqLog.push({ d: (ST.tq && dayNum(ST.tq.d) !== null ? ST.tq.d : today()), n: s - w.tqSeen }); w.tqSeen = s; if (w.tqLog.length > 80) w.tqLog = w.tqLog.slice(-80); save(); }
      else if (s < w.tqSeen) { w.tqSeen = s; save(); }
    } catch (e) {}
  }
  function slugT(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function topicOf(id) { var m = /^db:([^#]+)#/.exec(String(id || "")); if (!m || !EV.DBTOPIC) return null; var T = EV.DBTOPIC[slugT(m[1])]; return T && T.t ? T.t.name : null; }
  function subjName(ref) { var o = EV.BYREF && EV.BYREF[ref]; return o && o.s ? o.s.name : ""; }

  /* every number for the 7 days ending on endDay (inclusive), worked out from what is saved on the device */
  function windowStats(endDay, full) {
    var days = [], i; for (i = 6; i >= 0; i--) days.push(addDays(endDay, -i));
    var a0 = localStart(days[0]), a1 = localStart(addDays(endDay, 1)), studied = {};
    var q = 0, ok = 0, byRef = {}, byTop = {};
    (ST.attempts || []).forEach(function (a) {
      if (!a || typeof a.t !== "number" || a.t < a0 || a.t >= a1) return;
      q++; if (a.ok) ok++; studied[dayOf(a.t)] = 1;
      var s = byRef[a.ref] = byRef[a.ref] || { n: 0, ok: 0 }; s.n++; if (a.ok) s.ok++;
      var tn = topicOf(a.id); if (tn) { var t = byTop[tn] = byTop[tn] || { n: 0, ok: 0 }; t.n++; if (a.ok) t.ok++; }
    });
    var fixed = 0; (ST.mistakes || []).forEach(function (m) { if (m && m.resolved && typeof m.rt === "number" && m.rt >= a0 && m.rt < a1) { fixed++; studied[dayOf(m.rt)] = 1; } });
    var mocks = []; (ST.mocks || []).forEach(function (m) { var ts = Number(m && m.ts); if (!ts || ts < a0 || ts >= a1) return; studied[dayOf(ts)] = 1; mocks.push({ name: m.subject || subjName(m.ref) || "Mock", paper: m.paper || "", pct: Math.round(Number(m.pct) || 0), grade: m.grade || "" }); });
    var xp = 0; (ST.xpLog || []).forEach(function (x) { if (x && typeof x.t === "number" && x.t >= a0 && x.t < a1) xp += Number(x.a) || 0; });
    var res = { end: endDay, from: days[0], q: q, ok: ok, pct: q ? Math.round(100 * ok / q) : null, fixed: fixed, mocks: mocks.length, mockList: mocks, xp: xp, byRef: byRef, byTop: byTop };
    if (full) {
      var cards = 0; Object.keys(ST.cards || {}).forEach(function (k) { var c = ST.cards[k]; if (c && typeof c.t === "number" && c.t >= a0 && c.t < a1) { cards++; studied[dayOf(c.t)] = 1; } });
      var tq = 0; W().tqLog.forEach(function (e) { if (e && days.indexOf(e.d) >= 0) { tq += Number(e.n) || 0; studied[e.d] = 1; } });
      res.cards = cards; res.tq = tq;
      res.days = days.filter(function (d) { return studied[d]; }).length;
      res.dayList = days.map(function (d) { return { d: d, on: !!studied[d] }; });
    }
    return res;
  }
  function ranked(byRef) {
    return Object.keys(byRef).filter(function (r) { return byRef[r].n >= 3 && subjName(r); }).map(function (r) { return { ref: r, name: subjName(r), n: byRef[r].n, pct: Math.round(100 * byRef[r].ok / byRef[r].n) }; })
      .sort(function (a, b) { return b.pct - a.pct || b.n - a.n; });
  }
  function findPrev(end, cur) {
    var snaps = W().snaps, want = addDays(end, -7), best = null, bd = 99;
    snaps.forEach(function (s) { var d = Math.abs((dayNum(s.end) - dayNum(want)) / 864e5); if (s.end !== end && d <= 2 && d < bd) { bd = d; best = s; } });
    if (best) return { src: "snap", end: best.end, q: best.q, pct: best.pct, days: best.days, cards: best.cards, tq: best.tq, fixed: best.fixed, mocks: best.mocks, xp: best.xp };
    var d = windowStats(want, false);   /* no snapshot: what can be worked out from dated answers, mistakes and mocks */
    if (d.q || d.fixed || d.mocks) return { src: "derived", end: want, q: d.q, pct: d.pct, fixed: d.fixed, mocks: d.mocks, xp: d.xp };
    return null;
  }
  function record(stats) {   /* keep one small snapshot per week-ending day, newest 10 */
    var w = W(), s = { end: stats.end, q: stats.q, pct: stats.pct, days: stats.days, cards: stats.cards, tq: stats.tq, fixed: stats.fixed, mocks: stats.mocks, xp: stats.xp }, i;
    for (i = 0; i < w.snaps.length; i++) if (w.snaps[i].end === s.end) { w.snaps[i] = s; s = null; break; }
    if (s) w.snaps.push(s);
    w.snaps.sort(function (a, b) { return a.end < b.end ? -1 : 1; });
    if (w.snaps.length > 10) w.snaps = w.snaps.slice(-10);
    save();
  }
  function effectiveStreak() {
    var s = ST.streak || {}, t = today();
    return s.last === t || s.last === addDays(t, -1) ? (s.count || 0) : 0;
  }
  function delta(cur, old, unit, higherIsGood) {
    if (old === undefined || old === null || cur === null || cur === undefined) return null;
    var d = cur - old;
    return { d: d, text: d === 0 ? "same as last week" : (d > 0 ? "up " : "down ") + Math.abs(d) + (unit ? " " + unit : "") + " from last week", good: d === 0 ? null : (d > 0) === (higherIsGood !== false) };
  }

  EV.weekReport = function (endDay) {
    endDay = endDay || today();
    var c = windowStats(endDay, true), pv = findPrev(endDay, c), name = who(), openM = (ST.mistakes || []).filter(function (m) { return m && !m.resolved; }).length;
    var rk = ranked(c.byRef), best = null, weak = null;
    if (rk.length === 1) { if (rk[0].pct >= 70) best = rk[0]; else weak = rk[0]; }
    else if (rk.length > 1) { best = rk[0]; if (rk[rk.length - 1].pct < rk[0].pct) weak = rk[rk.length - 1]; }
    var wt = null; Object.keys(c.byTop).forEach(function (n) { var t = c.byTop[n]; if (t.n < 3) return; var p = Math.round(100 * t.ok / t.n); if (p < 80 && (!wt || p < wt.pct)) wt = { name: n, pct: p, n: t.n }; });
    var streak = effectiveStreak();
    var r = { name: name, first: firstName(), end: endDay, from: c.from, range: nice(c.from) + " to " + nice(endDay, true), days: c.days, dayList: c.dayList, q: c.q, ok: c.ok, pct: c.pct, cards: c.cards, tq: c.tq,
      mocks: c.mocks, mockList: c.mockList, fixed: c.fixed, open: openM, streak: streak, xp: c.xp, best: best, weak: weak, weakTopic: wt, prev: pv, first7: !pv, cmp: {} };
    if (pv) {
      r.cmp.q = delta(c.q, pv.q, "question" + "s"); r.cmp.pct = (c.pct !== null && pv.pct !== null && pv.pct !== undefined) ? delta(c.pct, pv.pct, "points") : null;
      r.cmp.days = delta(c.days, pv.days, "day" + "s"); r.cmp.cards = delta(c.cards, pv.cards, "cards"); r.cmp.tq = delta(c.tq, pv.tq, "quizzes");
      r.cmp.fixed = delta(c.fixed, pv.fixed, "fixed"); r.cmp.mocks = delta(c.mocks, pv.mocks, "mocks"); r.cmp.xp = delta(c.xp, pv.xp, "XP");
    }
    r.tips = tips(r);
    r.headline = headline(r);
    r.stats = c;
    return r;
  };
  function plural(n, a, b) { return n + " " + (n === 1 ? a : b || a + "s"); }
  function headline(r) {
    var n = r.name;
    if (!r.days && !r.q && !r.cards && !r.tq && !r.mocks && !r.fixed) return n + " did not record any study on this device in the last 7 days. A fresh start next week would be a great step.";
    var s = n + " studied on " + r.days + " of the last 7 days";
    var parts = [];
    if (r.q) parts.push("answered " + plural(r.q, "question") + " and got " + r.pct + "% right");
    if (r.cards) parts.push("practised " + plural(r.cards, "flashcard"));
    if (r.mocks) parts.push("sat " + plural(r.mocks, "timed mock exam"));
    if (r.fixed) parts.push("fixed " + plural(r.fixed, "mistake"));
    if (parts.length) s += ", " + (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0]);
    s += ".";
    if (r.cmp.pct && r.cmp.pct.d !== 0) s += " Accuracy is " + (r.cmp.pct.d > 0 ? "up " : "down ") + Math.abs(r.cmp.pct.d) + " points on the week before.";
    else if (r.cmp.q && r.cmp.q.d !== 0) s += " That is " + Math.abs(r.cmp.q.d) + (r.cmp.q.d > 0 ? " more" : " fewer") + " questions than the week before.";
    return s;
  }
  /* two specific, rule-based suggestions: no AI and no credits */
  function tips(r) {
    var out = [], left = null, ex = examList(); if (ex.length) left = Math.round((dayNum(ex[0].date) - dayNum(today())) / 864e5);
    function add(t) { if (out.length < 2 && out.indexOf(t) < 0) out.push(t); }
    if (r.weak && r.weak.pct < 70) add("Spend 15 minutes on " + r.weak.name + " questions. " + r.name + " got " + r.weak.pct + "% right there this week; the goal is 70% or more.");
    if (r.open > 0) add((r.open <= 3 ? "Fix your " + plural(r.open, "open mistake") : "Fix 3 of your " + r.open + " open mistakes") + " in the Mistakes notebook. Redoing a missed question until it is right is one of the best ways to learn.");
    if (left !== null && left <= 30 && !r.mocks) add("Sit one timed mock exam. The exam is in " + left + " day" + (left === 1 ? "" : "s") + " and practising under real conditions helps most.");
    if (r.days < 5) add("Aim for " + Math.min(7, Math.max(4, r.days + 2)) + " study days next week. Short 15 minute sessions count, so choose a regular time.");
    if (!r.cards && !r.q) add("Start small: 10 flashcards a day in one subject builds the habit.");
    else if (r.cards < 10) add("Review 10 flashcards on each study day. Little and often makes facts stick.");
    if (!r.tq) add("Try one Talk quiz. Answering out loud shows what is really remembered.");
    if (r.pct !== null && r.pct >= 75 && r.best) add("Keep " + r.best.name + " strong with the harder flashcards, then move your attention to the weaker subjects.");
    var fill = ["Open the Today's plan card each day; it takes about 20 minutes.", "Ask Knovo to explain one topic that felt hard this week."];
    fill.forEach(add);
    return out;
  }
  function summaryText(r) {
    var L = [r.name + "'s week on EduVerse (" + r.range + ")", r.headline];
    var bits = [];
    if (r.streak) bits.push("Current streak: " + plural(r.streak, "day"));
    if (r.tq) bits.push(plural(r.tq, "Talk quiz", "Talk quizzes"));
    if (r.best) bits.push("Strongest subject: " + r.best.name + " (" + r.best.pct + "%)");
    if (r.weak) bits.push("Needs the most work: " + r.weak.name + " (" + r.weak.pct + "%)");
    if (bits.length) L.push(bits.join(". ") + ".");
    r.mockList.forEach(function (m) { L.push("Mock: " + m.name + (m.paper ? " " + m.paper : "") + " " + m.pct + "%" + (m.grade ? " (grade " + m.grade + ")" : "")); });
    L.push("Next week: " + r.tips.map(function (t, i) { return (i + 1) + ") " + t; }).join(" "));
    L.push("Made by EduVerse on the student's own device.");
    return L.join("\n");
  }

  /* ---- the picture (canvas). dark or light, 1080 x 1350 ---- */
  var PW = 1080, PH = 1350;
  function wrap(ctx, text, maxW, maxLines) {
    var words = String(text).split(/\s+/), lines = [], cur = "", i;
    for (i = 0; i < words.length; i++) {
      var t = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); var l = lines[maxLines - 1]; while (l.length > 1 && ctx.measureText(l + "…").width > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/[ ,.;:]+$/, "") + "…"; }
    return lines;
  }
  /* the picture is 1080 wide and at least 1350 tall; it grows only if the text needs more room */
  EV.weekPicture = function (r, light) {
    var dry = paint(r, light, 2600), H = Math.max(PH, dry.end + 120);
    return paint(r, light, H).cv;
  };
  function paint(r, light, H) {
    var cv = document.createElement("canvas"); cv.width = PW; cv.height = H; var x = cv.getContext("2d");
    var C = light ? { bg: "#ffffff", ink: "#14181d", dim: "#56606b", tile: "#f3f5f7", line: "#d5dae0", gold: "#9a6a00", ok: "#13804a", bad: "#c23030", band: "#0a2c4d", bandInk: "#ffffff" }
      : { bg: "#0b0e12", ink: "#eceee8", dim: "#9aa3ad", tile: "#161c23", line: "#2a323b", gold: "#f0b429", ok: "#5ee39a", bad: "#ff6b6b", band: "#12171d", bandInk: "#eceee8" };
    var F = 'system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
    x.fillStyle = C.bg; x.fillRect(0, 0, PW, PH);
    x.fillStyle = C.band; x.fillRect(0, 0, PW, 150);
    x.textBaseline = "alphabetic"; x.textAlign = "left";
    x.fillStyle = light ? "#e7c04a" : C.gold; x.font = "700 30px " + F; x.fillText("EDUVERSE  ·  WEEKLY REPORT", 60, 66);
    x.fillStyle = C.bandInk; x.font = "500 28px " + F; x.fillText(r.range, 60, 112);
    var y = 232; x.fillStyle = C.ink; x.font = "800 64px " + F;
    var title = (r.first ? r.first + "'s week" : "My week"); while (x.measureText(title).width > PW - 120 && title.length > 4) title = title.slice(0, -2);
    x.fillText(title, 60, y); y += 28;
    x.fillStyle = C.ink; x.font = "400 32px " + F;
    wrap(x, r.headline, PW - 120, 5).forEach(function (l) { y += 46; x.fillText(l, 60, y); });
    y += 40;
    /* 8 tiles, 4 x 2 */
    var tiles = [["Days studied", r.days + " / 7", r.cmp.days], ["Questions", String(r.q), r.cmp.q], ["Accuracy", r.pct === null ? "n/a" : r.pct + "%", r.cmp.pct], ["Flashcards", String(r.cards), r.cmp.cards],
      ["Mistakes fixed", String(r.fixed), r.cmp.fixed], ["Talk quizzes", String(r.tq), r.cmp.tq], ["Mock exams", String(r.mocks), r.cmp.mocks], ["Day streak", String(r.streak), null]];
    var tw = (PW - 120 - 3 * 18) / 4, th = 168, ti;
    for (ti = 0; ti < tiles.length; ti++) {
      var tx = 60 + (ti % 4) * (tw + 18), ty = y + Math.floor(ti / 4) * (th + 18), t = tiles[ti];
      x.fillStyle = C.tile; x.beginPath(); x.roundRect ? x.roundRect(tx, ty, tw, th, 22) : x.rect(tx, ty, tw, th); x.fill();
      x.strokeStyle = C.line; x.lineWidth = 2; x.stroke();
      x.fillStyle = C.ink; x.font = "800 52px " + F; x.fillText(t[1], tx + 20, ty + 76);
      x.fillStyle = C.dim; x.font = "500 22px " + F; x.fillText(t[0], tx + 20, ty + 114);
      if (t[2] && t[2].d !== 0) { x.fillStyle = t[2].good ? C.ok : C.bad; x.font = "700 21px " + F; x.fillText((t[2].d > 0 ? "▲ " : "▼ ") + Math.abs(t[2].d) + (t[0] === "Accuracy" ? " pts" : ""), tx + 20, ty + 146); }
      else if (t[2]) { x.fillStyle = C.dim; x.font = "500 21px " + F; x.fillText("= same", tx + 20, ty + 146); }
    }
    y += 2 * th + 18 + 56;
    x.font = "600 28px " + F;
    function line(label, text, col) { x.fillStyle = C.dim; x.font = "600 26px " + F; x.fillText(label, 60, y); x.fillStyle = col || C.ink; x.font = "600 28px " + F; var l = wrap(x, text, PW - 120 - 250, 1)[0]; x.fillText(l, 310, y); y += 46; }
    line("Strongest", r.best ? r.best.name + " · " + r.best.pct + "%" : "Not enough answers yet", r.best ? C.ok : C.dim);
    line("Needs work", r.weak ? r.weak.name + " · " + r.weak.pct + "%" : "Not enough answers yet", r.weak ? C.bad : C.dim);
    if (r.weakTopic) line("Hardest topic", r.weakTopic.name + " · " + r.weakTopic.pct + "%", C.ink);
    if (r.mockList.length) { var m = r.mockList[r.mockList.length - 1]; line("Latest mock", m.name + " · " + m.pct + "%" + (m.grade ? " · grade " + m.grade : ""), C.ink); }
    y += 18; x.strokeStyle = C.line; x.lineWidth = 2; x.beginPath(); x.moveTo(60, y); x.lineTo(PW - 60, y); x.stroke(); y += 50;
    x.fillStyle = C.gold; x.font = "700 30px " + F; x.fillText("Two things to try next week", 60, y); y += 14;
    r.tips.forEach(function (tp, i) {
      x.fillStyle = C.ink; x.font = "400 28px " + F;
      wrap(x, (i + 1) + ".  " + tp, PW - 120, 3).forEach(function (l) { y += 40; x.fillText(l, 60, y); });
      y += 14;
    });
    var end = y;
    x.fillStyle = C.dim; x.font = "400 22px " + F;
    wrap(x, "Made by EduVerse on " + (r.first ? r.first + "'s" : "the student's") + " own device, from what was done on this device. Work done elsewhere is not counted.", PW - 120, 2).forEach(function (l, i) { x.fillText(l, 60, H - 62 + i * 30); });
    return { cv: cv, end: end };
  }
  function pngBlob(cv) { return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, "image/png"); }); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    try { var a = document.createElement("textarea"); a.value = t; a.setAttribute("readonly", ""); a.style.cssText = "position:fixed;left:-999px;top:0"; document.body.appendChild(a); a.select(); var ok = document.execCommand("copy"); document.body.removeChild(a); return !!ok; } catch (e) { return false; }
  }
  EV.weekShare = function (r) {
    r = r || EV.weekReport();
    var text = summaryText(r);
    return pngBlob(EV.weekPicture(r, false)).then(function (blob) {
      var f = null; try { f = new File([blob], "eduverse-week.png", { type: "image/png" }); } catch (e) {}
      if (f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) {
        return navigator.share({ files: [f], title: r.name + "'s week on EduVerse", text: text }).then(function () { return "shared"; }, function (e) { return e && e.name === "AbortError" ? "cancelled" : copyText(text).then(function (ok) { return ok ? "copied" : "failed"; }); });
      }
      return copyText(text).then(function (ok) { return ok ? "copied" : "failed"; });
    });
  };

  /* ================================================================ pages */
  var css = document.createElement("style");
  css.textContent =
    "#remindBanner{position:fixed;z-index:200;right:16px;top:76px;left:16px;max-width:440px;margin-left:auto;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:'ic tx x' '. go .';gap:8px 12px;align-items:start;padding:14px;border-radius:16px;background:var(--deck2,#12171d);border:1px solid var(--goldline,rgba(240,180,41,.35));box-shadow:0 12px 40px rgba(0,0,0,.55)}" +
    "#remindBanner .rbIc{grid-area:ic;font-size:1.5rem;line-height:1.2}#remindBanner .rbTx{grid-area:tx;display:grid;gap:2px;font-size:.84rem;color:var(--dim)}#remindBanner .rbTx b{color:var(--ivory);font-size:.95rem}#remindBanner #rbGo{grid-area:go;justify-self:start}" +
    "#remindBanner .rbX{grid-area:x;width:40px;height:40px;border-radius:50%;border:1px solid var(--rim2);background:transparent;color:var(--ivory);cursor:pointer;font-size:1rem;margin:-6px -6px 0 0}" +
    ".rmBack{display:inline-flex;align-items:center;gap:6px;min-height:40px;color:var(--dim);text-decoration:none;font-weight:600;font-size:.88rem;margin-bottom:6px}.rmBack:hover{color:var(--ivory)}" +
    ".rmRow{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}.rmRow .field{min-width:150px}.rmRow input[type=time]{min-height:44px;color-scheme:dark}" +
    ".rmSw{display:inline-flex;align-items:center;gap:12px;min-height:44px;padding:4px 16px 4px 6px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:600 .88rem var(--body);cursor:pointer}" +
    ".rmSw i{width:44px;height:26px;border-radius:99px;background:var(--deck3);border:1px solid var(--rim2);position:relative;transition:background .2s}.rmSw i:after{content:'';position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:var(--dim);transition:transform .2s,background .2s}" +
    ".rmSw[aria-checked=true] i{background:var(--oksoft);border-color:var(--ok)}.rmSw[aria-checked=true] i:after{transform:translateX(18px);background:var(--ok)}" +
    ".rmNote{font-size:.82rem;color:var(--dim);line-height:1.5;margin:0}.rmNote.ok{color:var(--ok)}.rmNote.warn{color:var(--gold)}" +
    ".wkCard{--wk-bg:var(--deck);--wk-ink:var(--ivory);--wk-dim:var(--dim);--wk-tile:var(--deck2);--wk-line:var(--rim2);padding:24px;border-radius:var(--r);background:var(--wk-bg);color:var(--wk-ink);border:1px solid var(--wk-line);display:grid;gap:18px}" +
    ".wkCard .wkTop{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline;font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}.wkCard .wkTop span:last-child{color:var(--wk-dim);letter-spacing:.04em;text-transform:none;font-weight:600;font-size:.82rem}" +
    ".wkCard h2{font:800 clamp(1.7rem,6vw,2.5rem)/1.05 var(--display);letter-spacing:-.03em;margin:0}.wkCard .wkHead{font-size:1.04rem;line-height:1.55;margin:0}" +
    ".wkTiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}@media(max-width:560px){.wkTiles{grid-template-columns:repeat(2,minmax(0,1fr))}}.wkTile{background:var(--wk-tile);border:1px solid var(--wk-line);border-radius:14px;padding:12px 14px;display:grid;gap:2px;min-width:0}" +
    ".wkTile b{font:800 1.7rem/1.1 var(--display)}.wkTile span{font-size:.76rem;color:var(--wk-dim)}.wkTile em{font-style:normal;font-size:.72rem;font-weight:700}.wkTile em.up{color:var(--ok)}.wkTile em.dn{color:var(--bad)}.wkTile em.eq{color:var(--wk-dim)}" +
    ".wkDays{display:flex;gap:6px}.wkDays i{flex:1;height:30px;border-radius:8px;display:grid;place-items:center;font-style:normal;font-size:.7rem;font-weight:700;background:var(--wk-tile);border:1px solid var(--wk-line);color:var(--wk-dim)}.wkDays i.on{background:var(--oksoft);border-color:var(--ok);color:var(--ok)}" +
    ".wkKV{display:grid;gap:6px;font-size:.92rem}.wkKV div{display:flex;gap:10px;flex-wrap:wrap}.wkKV span{color:var(--wk-dim);min-width:104px}.wkKV b.g{color:var(--ok)}.wkKV b.r{color:var(--bad)}" +
    ".wkTips{margin:0;padding-left:1.2em;display:grid;gap:8px;font-size:.95rem;line-height:1.5}.wkCard h3{font-size:.95rem;margin:0;color:var(--gold)}" +
    ".wkFoot{font-size:.76rem;color:var(--wk-dim);margin:0;border-top:1px solid var(--wk-line);padding-top:12px}" +
    "@media print{" +
    "@page{margin:14mm 13mm}:root{color-scheme:light!important}html,body{background:#fff!important;color:#111!important}" +
    "html:has(body.wkPrint),body.wkPrint{height:auto!important;min-height:0!important;overflow:visible!important}body.wkPrint>*:not(#view){display:none!important}body.wkPrint #view{display:block!important;min-height:0!important;animation:none!important}body.wkPrint #view .in{max-width:none;padding:0!important}" +
    "body.wkPrint .wkNo{display:none!important}" +
    "body.wkPrint .wkCard{--wk-bg:#fff;--wk-ink:#111;--wk-dim:#555;--wk-tile:#f3f5f7;--wk-line:#c9ced4;--gold:#8a5d00;--ok:#13804a;--bad:#b02a2a;--oksoft:#e6f5ec;border:1px solid #c9ced4;box-shadow:none;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "body.wkPrint .wkCard *{color-scheme:light}}";
  document.head.appendChild(css);

  /* the site-wide Back button (backnav.js) already sits at the top of the page; this link is only a fallback */
  function back(label) { return EV.backnav ? '' : '<a class="rmBack wkNo" href="#dashboard">← ' + esc(label || "Back to dashboard") + '</a>'; }

  V.remind = function (el) {
    var r = R(); trackTalk();
    var ex = examList(), plan = planNow(), dur = planMinutes(plan);
    var h = '<div class="in page">' + back() + '<div class="pageHead"><span class="eyebrow"><b>Stay on track</b></span><h1>Reminders &amp; calendar</h1><p class="sub">Choose the time you like to study. EduVerse can remind you while it is open, and you can add your plan to your calendar so your phone or computer reminds you even when EduVerse is closed.</p></div>' +
      '<div class="grid g2">' +
      '<div class="card stack" id="rmCal"><h3>📅 Add my plan to my calendar</h3>' +
      '<p class="rmNote">This makes a calendar file with your exam dates (' + (ex.length ? ex.length + ' saved' : 'none saved yet') + ') and a daily study block for the next 14 days, each with a reminder. Open the file on your phone or computer and choose your calendar app. <b>This is how you get reminders when EduVerse is closed.</b></p>' +
      '<div class="rmRow"><label class="field" for="rmCalTime">Study time<input type="time" id="rmCalTime" value="' + esc(r.time) + '" step="300"></label><button class="btn gold" type="button" id="rmDl">⬇ Download calendar file</button></div>' +
      '<p class="rmNote" id="rmCalMsg" aria-live="polite">Each block is about ' + dur + ' minutes. ' + (ex.length ? '' : 'Tip: save your exam date in the Exam plan page and it will appear too. ') + 'The file is a snapshot, so download it again if you change your exam date.</p></div>' +
      '<div class="card stack" id="rmDev"><h3>🔔 Reminders on this device</h3>' +
      '<p class="rmNote">Reminders work while EduVerse is open in your browser. To get reminders when it is closed, add the plan to your calendar.</p>' +
      '<div class="rmRow"><button class="rmSw" type="button" role="switch" id="rmSw" aria-checked="' + (r.on ? 'true' : 'false') + '"><i aria-hidden="true"></i><span>Daily reminder</span></button>' +
      '<label class="field" for="rmDevTime">Remind me at<input type="time" id="rmDevTime" value="' + esc(r.time) + '" step="300"></label></div>' +
      '<p class="rmNote" id="rmDevMsg" aria-live="polite"></p>' +
      '<div class="row"><button class="btn" type="button" id="rmTest">Show me a test reminder</button></div></div></div>' +
      '<div class="row" style="margin-top:16px"><a class="btn" href="#week">📄 See my week</a><a class="btn ghost" href="#dashboard">Today\'s plan</a></div></div>';
    el.innerHTML = h;
    var sw = el.querySelector("#rmSw"), tA = el.querySelector("#rmCalTime"), tB = el.querySelector("#rmDevTime"), msg = el.querySelector("#rmDevMsg"), cm = el.querySelector("#rmCalMsg");
    function status() {
      var r2 = R(), p = permState(), t;
      if (!r2.on) t = ["Reminders are off.", ""];
      else if (p === "granted") t = ["On. At " + words(r2.time) + " you will get a notification and a banner while EduVerse is open.", "ok"];
      else if (p === "denied") t = ["On, as a banner only. Your browser is blocking notifications, so EduVerse will show a banner at " + words(r2.time) + " instead.", "warn"];
      else if (p === "none") t = ["On, as a banner. This browser does not support notifications, so you will see a banner at " + words(r2.time) + " while EduVerse is open.", "warn"];
      else t = ["On, as a banner at " + words(r2.time) + ". Notifications have not been allowed yet.", "warn"];
      msg.textContent = t[0]; msg.className = "rmNote " + t[1];
    }
    status();
    function setTime(v) { v = cleanTime(v); tA.value = tB.value = v; var r2 = R(); r2.time = v; if (r2.on) setReminder(true, v); else save(); status(); }
    tA.addEventListener("change", function () { setTime(tA.value); }); tB.addEventListener("change", function () { setTime(tB.value); });
    sw.addEventListener("click", function () {
      var on = sw.getAttribute("aria-checked") !== "true";
      if (on && !signedIn()) { EV.toast("Please sign in first."); return; }
      sw.setAttribute("aria-checked", on ? "true" : "false");
      if (!on) { setReminder(false); status(); EV.toast("Reminders are off"); return; }
      setReminder(true, tB.value); status();
      askPermission().then(function () { status(); });   /* the browser asks only now, because the student turned reminders on */
    });
    el.querySelector("#rmDl").addEventListener("click", function () {
      setTime(tA.value);
      var text = EV.icsDownload({ time: tA.value });
      var nEv = (text.match(/BEGIN:VEVENT/g) || []).length;
      cm.textContent = "Downloaded eduverse-plan.ics with " + nEv + " events. Open it to add it to your calendar.";
      EV.toast("Calendar file downloaded");
    });
    el.querySelector("#rmTest").addEventListener("click", function () {
      var n = notify("EduVerse reminder test", "This is how your daily reminder will look."); banner("This is a test reminder", n ? "You should also see a notification." : "Your daily reminder will look like this.");
    });
  };

  function tileHTML(label, val, c, unit) {
    var d = c && c.d !== 0 ? '<em class="' + (c.good ? "up" : "dn") + '">' + (c.d > 0 ? "▲ " : "▼ ") + Math.abs(c.d) + (unit || "") + '</em>' : c ? '<em class="eq">same as last week</em>' : "";
    return '<div class="wkTile"><b>' + esc(val) + '</b><span>' + esc(label) + '</span>' + d + '</div>';
  }
  EV.weekHTML = function (r) {
    var c = r.cmp, h = '<article class="wkCard" id="wkCard" aria-label="Weekly report for ' + esc(r.name) + '">' +
      '<div class="wkTop"><span>EduVerse · Weekly report</span><span>' + esc(r.range) + '</span></div>' +
      '<h2>' + esc(r.first ? r.first + "’s week" : "My week") + '</h2><p class="wkHead" id="wkHead">' + esc(r.headline) + '</p>' +
      '<div class="wkDays" role="img" aria-label="Days studied: ' + r.days + ' of 7">' + r.dayList.map(function (d) { var t = dayNum(d.d); return '<i class="' + (d.on ? "on" : "") + '" title="' + esc(nice(d.d)) + '">' + "SMTWTFS".charAt(new Date(t).getUTCDay()) + '</i>'; }).join("") + '</div>' +
      '<div class="wkTiles">' + tileHTML("Days studied", r.days + " / 7", c.days) + tileHTML("Questions answered", r.q, c.q) + tileHTML("Accuracy", r.pct === null ? "n/a" : r.pct + "%", c.pct, " pts") +
      tileHTML("Flashcards practised", r.cards, c.cards) + tileHTML("Mistakes fixed", r.fixed, c.fixed) + tileHTML("Talk quizzes", r.tq, c.tq) + tileHTML("Mock exams", r.mocks, c.mocks) + tileHTML("Day streak", r.streak, null) + '</div>' +
      '<div class="wkKV"><div><span>Strongest subject</span><b class="g">' + (r.best ? esc(r.best.name) + " · " + r.best.pct + "%" : "Not enough answers yet") + '</b></div>' +
      '<div><span>Needs most work</span><b class="r">' + (r.weak ? esc(r.weak.name) + " · " + r.weak.pct + "%" : "Not enough answers yet") + '</b></div>' +
      (r.weakTopic ? '<div><span>Hardest topic</span><b>' + esc(r.weakTopic.name) + " · " + r.weakTopic.pct + '%</b></div>' : "") +
      r.mockList.map(function (m) { return '<div><span>Mock exam</span><b>' + esc(m.name + (m.paper ? " " + m.paper : "")) + " · " + m.pct + "%" + (m.grade ? " · grade " + esc(m.grade) : "") + '</b></div>'; }).join("") + '</div>' +
      (r.first7 ? '<p class="rmNote" style="margin:0">This is the first weekly report on this device, so there is nothing to compare with yet. Next week this card will show what changed.</p>' : "") +
      '<div><h3>Two things to try next week</h3><ol class="wkTips" id="wkTips">' + r.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ol></div>' +
      '<p class="wkFoot">Made by EduVerse on ' + esc(r.first ? r.first + "’s" : "the student’s") + ' own device, from what was done on this device. Work done elsewhere is not counted.</p></article>';
    return h;
  };
  V.week = function (el) {
    var r = EV.weekReport(); document.body.classList.add("wkPrint");
    EV.cleanup = function () { document.body.classList.remove("wkPrint"); };
    record(r.stats); trackTalk();
    el.innerHTML = '<div class="in page">' + back() + '<div class="pageHead wkNo"><span class="eyebrow"><b>For parents too</b></span><h1>My week</h1><p class="sub">A summary of the last 7 days, worked out on this device. Share it with a parent or teacher.</p></div>' +
      EV.weekHTML(r) +
      '<div class="row wkNo" style="margin-top:16px"><button class="btn gold" type="button" id="wkPng">⬇ Download as picture</button><button class="btn" type="button" id="wkPngL">⬇ Printable picture (light)</button>' +
      '<button class="btn" type="button" id="wkPrint">🖨 Print or save as PDF</button><button class="btn" type="button" id="wkShare">↗ Share</button></div>' +
      '<p class="rmNote wkNo" id="wkMsg" aria-live="polite" style="margin-top:10px"></p>' +
      '<p class="rmNote wkNo" style="margin-top:10px">Want a reminder to study? <a href="#remind" style="color:var(--gold)">Set up reminders and a calendar</a>.</p></div>';
    var msg = el.querySelector("#wkMsg");
    function pic(light) { return pngBlob(EV.weekPicture(r, light)).then(function (b) { download(b, "eduverse-week-" + r.end + (light ? "-light" : "") + ".png"); msg.textContent = "Picture saved."; }); }
    el.querySelector("#wkPng").addEventListener("click", function () { pic(false); });
    el.querySelector("#wkPngL").addEventListener("click", function () { pic(true); });
    el.querySelector("#wkPrint").addEventListener("click", function () { document.body.classList.add("wkPrint"); window.print(); });
    el.querySelector("#wkShare").addEventListener("click", function () {
      EV.weekShare(r).then(function (s) { msg.textContent = s === "shared" ? "Shared." : s === "copied" ? "Sharing is not available here, so the summary was copied. Paste it into a message." : s === "cancelled" ? "" : "Could not share or copy. Please download the picture instead."; });
    });
  };

  EV.remind = { tick: tick, state: R, setReminder: setReminder, icsBuild: EV.icsBuild, report: EV.weekReport, open: function () { EV.go("remind"); } };

  /* ---- start ---- */
  function boot() {
    try {
      R(); W(); startTimer();
      setTimeout(function () {
        if (!signedIn()) return;
        trackTalk(); var t = today(), w = W();
        if (w.snapDay !== t) { w.snapDay = t; record(windowStats(t, true)); }   /* one weekly snapshot a day, so next week can show change */
        tick();
      }, 1800);
    } catch (e) { if (window.console) console.error(e); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
