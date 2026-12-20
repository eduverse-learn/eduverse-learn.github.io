/* EduVerse · coach.js: "Today's plan" on the dashboard.
   A short daily plan (about 20 minutes) built on the device from what the student has actually done: open mistakes,
   the flashcard deck they know least, the subject they answer worst, a Talk quiz, and (when the exam is close) a
   timed mock. Tasks tick themselves off as the student does them. It costs no Knovo credits and needs no server.
   EV.coach.plan() returns the plan; the card is added to the dashboard automatically. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views) return;
  var ST = EV.ST, V = EV.views, esc = EV.esc;

  function counts() {
    var rev = 0; Object.keys(ST.cards || {}).forEach(function (k) { rev += (ST.cards[k] && ST.cards[k].n) || 0; });
    return { att: (ST.attempts || []).length, rev: rev, res: (ST.mistakes || []).filter(function (m) { return m.resolved; }).length,
             talk: (ST.tq && ST.tq.sessions) || 0, mock: (ST.mocks || []).length };
  }
  function lvl() { return String((ST.profile && ST.profile.level) || '').toLowerCase().charAt(0) === 'o' ? 'olevel/' : 'alevel/'; }
  function subjects() { return (EV.SUBJ || []).filter(function (o) { return o && o.ref && EV.cardsFor(o).length >= 8; }); }
  function pct(a, b) { return b ? a / b : 0; }

  /* the deck the student knows least among the subjects they use */
  function weakDeck() {
    var recent = (ST.recent || []).filter(Boolean), pool = subjects(), best = null, bs = 2;
    var used = {}; Object.keys(ST.cards || {}).forEach(function (k) { var m = /^fc2:(.+)#\d+$/.exec(k); if (m) used[m[1]] = 1; });
    var cand = pool.filter(function (o) { return recent.indexOf(o.ref) >= 0 || used[o.ref]; });
    if (!cand.length) cand = pool.filter(function (o) { return o.ref.indexOf(lvl()) === 0; }).slice(0, 12);
    cand.forEach(function (o) {
      var cs = EV.cardsFor(o), known = cs.filter(function (c) { return EV.cardKnown(c.key); }).length, r = pct(known, cs.length);
      if (r < bs) { bs = r; best = o; }
    });
    return best;
  }
  /* the subject they answer worst (at least 3 attempts), else the one they opened last */
  function weakSubject() {
    var by = {}; (ST.attempts || []).forEach(function (a) { var s = by[a.ref] = by[a.ref] || { n: 0, ok: 0 }; s.n++; if (a.ok) s.ok++; });
    var best = null, bs = 2; Object.keys(by).forEach(function (r) { var o = EV.BYREF[r]; if (!o || by[r].n < 3) return; var p = pct(by[r].ok, by[r].n); if (p < bs) { bs = p; best = o; } });
    if (best) return { o: best, acc: Math.round(100 * bs) };
    var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean)[0];
    return rec ? { o: rec, acc: null } : null;
  }
  function daysLeft() {
    var ex = ST.exam || {}, soon = null, now = new Date(); now.setHours(0, 0, 0, 0);
    Object.keys(ex).forEach(function (k) { if (!ex[k]) return; var d = new Date(ex[k] + 'T00:00:00'); if (isNaN(d)) return; var n = Math.round((d - now) / 864e5); if (n >= 0 && (soon === null || n < soon)) soon = n; });
    return soon;
  }

  function snap() {
    var d = EV.today(), c = ST.coach;
    if (!c || c.d !== d) {
      var openM = (ST.mistakes || []).filter(function (m) { return !m.resolved; }).length;
      c = ST.coach = { d: d, base: counts(), openM: openM, skip: {} };
      EV.save && EV.save();
    }
    return c;
  }

  EV.coach = {
    plan: function () {
      var c = snap(), now = counts(), b = c.base, left = daysLeft(), near = left !== null && left <= 14, T = [];
      var dm = now.res - b.res, dr = now.rev - b.rev, da = now.att - b.att, dt = now.talk - b.talk, dk = now.mock - b.mock;
      if (c.openM > 0) { var tg = Math.min(3, c.openM); T.push({ id: 'mis', ic: '📓', t: 'Fix ' + tg + ' mistake' + (tg > 1 ? 's' : ''), s: c.openM + ' in your notebook. Redo them until you get them right.', min: 5, href: '#mistakes', have: Math.min(dm, tg), need: tg }); }
      var wd = weakDeck(); if (wd) { var cs = EV.cardsFor(wd), kn = cs.filter(function (x) { return EV.cardKnown(x.key); }).length; T.push({ id: 'fc', ic: '🃏', t: 'Review 10 flashcards: ' + wd.s.name, s: kn + ' of ' + cs.length + ' known. This is your weakest deck.', min: 5, href: '#cards-' + wd.slug, have: Math.min(dr, 10), need: 10 }); }
      var ws = weakSubject(); if (ws) { var n = near ? 10 : 5; T.push({ id: 'qs', ic: '✏️', t: 'Answer ' + n + ' questions: ' + ws.o.s.name, s: ws.acc !== null ? 'You are getting ' + ws.acc + '% right here. Push it up.' : 'Keep this subject warm.', min: near ? 10 : 6, href: '#questions-' + ws.o.slug, have: Math.min(da, n), need: n }); }
      if (EV.talkQuiz) T.push({ id: 'tq', ic: '🎙', t: 'Talk quiz: 5 questions out loud', s: 'Knovo asks, you answer by voice. Good for remembering under pressure.', min: 4, act: 'talk', ref: wd ? wd.ref : (ws ? ws.o.ref : ''), have: Math.min(dt, 1), need: 1 });
      if (near) T.push({ id: 'mk', ic: '⏱', t: 'Sit one timed mock', s: left + ' day' + (left === 1 ? '' : 's') + ' to your exam. Practise under real conditions.', min: 30, href: '#mock', have: Math.min(dk, 1), need: 1 });
      T.forEach(function (t) { t.done = t.have >= t.need; });
      var min = 0; T.forEach(function (t) { if (t.id !== 'mk') min += t.min; });
      var done = T.filter(function (t) { return t.done; }).length;
      return { tasks: T, done: done, total: T.length, mins: min, left: left, near: near };
    },
    refresh: function () { var host = document.getElementById('coachCard'); if (host && host.isConnected) host.outerHTML = card(); },
    card: card
  };

  function card() {
    var p = EV.coach.plan(); if (!p.total) return '';
    var pctDone = Math.round(100 * p.done / p.total), all = p.done === p.total;
    var h = '<section class="sect" id="coachCard" style="padding-top:26px"><div class="card stack" style="border-color:' + (all ? 'var(--ok)' : 'var(--rim2,rgba(255,255,255,.14))') + '">' +
      '<div class="hd"><h3 style="font-size:1.3rem">🎯 Today’s plan · about ' + p.mins + ' minutes</h3><span class="pill ' + (all ? 'ok' : 'gold') + '">' + p.done + ' / ' + p.total + ' done</span></div>' +
      (p.near ? '<p class="small" style="margin:0;color:var(--gold)">Your exam is in ' + p.left + ' day' + (p.left === 1 ? '' : 's') + '. This plan leans on practice.</p>' : '') +
      '<div class="bar"><i style="width:' + pctDone + '%"></i></div><div class="coachList" style="display:grid;gap:8px;margin-top:10px">';
    p.tasks.forEach(function (t) {
      var inner = '<span class="coachTick" aria-hidden="true" style="flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:.85rem;border:2px solid ' + (t.done ? 'var(--ok)' : 'var(--rim2,rgba(255,255,255,.25))') + ';background:' + (t.done ? 'var(--ok)' : 'transparent') + ';color:#06201c">' + (t.done ? '✓' : '') + '</span>' +
        '<span style="flex:1;min-width:0"><b style="' + (t.done ? 'text-decoration:line-through;opacity:.65' : '') + '">' + t.ic + ' ' + esc(t.t) + '</b><span class="small muted" style="display:block">' + esc(t.s) + (t.need > 1 && !t.done ? ' <b>' + t.have + '/' + t.need + '</b>' : '') + '</span></span>' +
        '<span class="small muted" style="white-space:nowrap">' + (t.id === 'mk' ? '~30 min' : t.min + ' min') + '</span>';
      var st = 'display:flex;gap:11px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--rim2,rgba(255,255,255,.12));text-decoration:none;color:inherit;font:inherit;text-align:left;background:transparent;cursor:pointer;width:100%';
      h += t.act === 'talk' ? '<button type="button" class="coachRow" data-talkquiz="' + esc(t.ref || '') + '" style="' + st + '">' + inner + '</button>' : '<a class="coachRow" href="' + t.href + '" style="' + st + '">' + inner + '</a>';
    });
    h += '</div>' + (all ? '<p style="margin:10px 0 0;color:var(--ok)"><b>🎉 Plan complete.</b> That is a proper day of revision. Come back tomorrow for a new one.</p>' :
      '<div class="row" style="margin-top:10px"><button class="btn sm" type="button" id="coachKnovo">✦ Ask Knovo to adjust my plan</button></div>') +
      '<div class="row" style="margin-top:' + (all ? '12' : '8') + 'px"><a class="btn sm" style="min-height:40px" href="#remind" id="coachCal">📅 Add to my calendar</a><a class="btn sm" style="min-height:40px" href="#week" id="coachWeek">📄 My week</a></div></div></section>';
    return h;
  }

  var orig = V.dashboard;
  V.dashboard = function (el) {
    orig(el);
    try {
      if (!ST.profile || !el) return;
      var top = el.querySelector('.dashTop'); if (!top || el.querySelector('#coachCard')) return;
      top.insertAdjacentHTML('afterend', card());
      var kb = el.querySelector('#coachKnovo');
      if (kb) kb.addEventListener('click', function () {
        var p = EV.coach.plan(), list = p.tasks.map(function (t, i) { return (i + 1) + '. ' + t.t + (t.done ? ' (done)' : ''); }).join('\n');
        var ex = p.left !== null ? ' My exam is in ' + p.left + ' days.' : '';
        if (EV.askKnovo) EV.askKnovo('Here is my study plan for today:\n' + list + '\nI have about ' + p.mins + ' minutes.' + ex + ' Adjust it to suit me, and tell me what to focus on first.');
      });
    } catch (e) { if (window.console) console.error(e); }
  };
})();
