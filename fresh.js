/* EduVerse · fresh.js: flashcards that do not repeat.
   One small memory per subject of which cards a student has been shown, so that quizzes built from the flashcards
   (the Talk quiz, squad challenges, anything else that asks) bring new cards first and never the same ones again
   and again. It is kept on the device in EV.ST.fresh and saved with EV.save(). No server, no credits.

   The rule
     1. Cards that were never shown come first.
     2. Every card of the wanted levels is shown once before any card comes back (one "round").
     3. Inside a round the cards shown longest ago come before the ones shown lately, and a card that was shown in
        the last 20 picks of the subject, or in the pick just before this one, is used only when nothing else is left.
     4. One pick never holds the same card twice.

   For other code
     EV.fresh.pick(o, n, opts)  -> n card numbers (indexes into EV.cardsFor(o)). o is a subject or its ref.
         opts.tiers   levels to use, default [1,2,3,4]
         opts.spread  default true: a mix of levels, easy to hard, like a squad challenge. false = any level
         opts.avoid   card numbers to leave out (they are used only if there is nothing else)
         opts.prefer  card numbers to take first among cards that are equally new
         opts.note    default true: remember these cards as shown. false = only look
     EV.fresh.seen(o, index)    -> remember one card as shown (for places that show one card at a time)
     EV.fresh.order(o, indexes) -> the same card numbers, newest-to-the-student first (never shown, then shown longest ago)
     EV.fresh.state(o)          -> { deck, picks, shown, round } (round = cards already used in this round)
     EV.fresh.reset(o)          -> forget one subject (or everything when o is left out)
   Flashcards looked at in the normal flashcard deck count as shown too (EV.reviewCard is watched). */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.cardsFor || EV.fresh) return;
  var ST = EV.ST, RECENT = 20, KEEP = 40, W = { 1: 0.25, 2: 0.3, 3: 0.3, 4: 0.15 };

  function subj(o) { return typeof o === "string" ? (EV.BYREF || {})[o] : o; }
  function store() { if (!ST.fresh || typeof ST.fresh !== "object" || Array.isArray(ST.fresh)) ST.fresh = {}; return ST.fresh; }
  /* the memory of one subject: n = cards in its deck, p = picks so far, l[i] = the pick in which card i was last
     shown (0 = never), c[i] = 1 when card i has been used in the round that is running, t = last use (to drop old ones) */
  function hist(o, n) {
    var all = store(), h = all[o.ref];
    var good = h && h.n === n && Array.isArray(h.l) && h.l.length === n && typeof h.c === "string" && h.c.length === n && h.p >= 0;
    if (!good) { h = all[o.ref] = { n: n, p: 0, l: zeros(n), c: rep("0", n), t: Date.now() }; }
    return h;
  }
  function zeros(n) { var a = [], i; for (i = 0; i < n; i++) a.push(0); return a; }
  function rep(ch, n) { var s = ""; while (s.length < n) s += ch; return s; }
  function keep() {
    var all = store(), ks = Object.keys(all);
    if (ks.length > KEEP) { ks.sort(function (a, b) { return (all[b].t || 0) - (all[a].t || 0); }).slice(KEEP).forEach(function (k) { delete all[k]; }); }
    if (EV.save) EV.save();
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function tierSet(t) { var s = {}; (Array.isArray(t) && t.length ? t : [1, 2, 3, 4]).forEach(function (d) { d = +d; if (d >= 1 && d <= 4) s[d] = 1; }); if (!Object.keys(s).length) s = { 1: 1, 2: 1, 3: 1, 4: 1 }; return s; }
  function numSet(a) { var s = {}; (Array.isArray(a) ? a : []).forEach(function (i) { i = +i; if (i >= 0 && i % 1 === 0) s[i] = 1; }); return s; }

  /* how many cards of each level one pick should hold: half from the usual easy-to-hard mix, half from what is
     still unused, so that a round stays mixed to its end instead of leaving one level for last */
  function quota(n, pool, cs) {
    var left = { 1: 0, 2: 0, 3: 0, 4: 0 }, tot = 0, wsum = 0, want = { 1: 0, 2: 0, 3: 0, 4: 0 }, raw = [], given = 0, d;
    pool.forEach(function (i) { left[cs[i].d || 1]++; tot++; });
    for (d = 1; d <= 4; d++) if (left[d]) wsum += W[d];
    if (!tot) return want;
    for (d = 1; d <= 4; d++) { if (!left[d]) continue; var x = n * (0.5 * W[d] / wsum + 0.5 * left[d] / tot), f = Math.min(left[d], Math.floor(x)); want[d] = f; given += f; raw.push({ d: d, r: x - Math.floor(x) }); }
    raw.sort(function (a, b) { return b.r - a.r || a.d - b.d; });
    for (var k = 0; given < n && k < raw.length * 3; k++) { d = raw[k % raw.length].d; if (want[d] < left[d]) { want[d]++; given++; } }
    return want;
  }

  function pick(o, n, opts) {
    o = subj(o); opts = opts || {}; n = Math.max(0, Math.floor(Number(n) || 0));
    var cs = o && o.s ? EV.cardsFor(o) : []; if (!cs.length || !n) return [];
    var h = hist(o, cs.length), tiers = tierSet(opts.tiers), av = numSet(opts.avoid), pf = numSet(opts.prefer), hasPf = Array.isArray(opts.prefer) && opts.prefer.length > 0;
    var P = h.p + 1, last = h.p, cyc = h.c.split(""), out = [], taken = {}, i;
    var E = [], ok = [], held = [];
    for (i = 0; i < cs.length; i++) if (tiers[cs[i].d || 1]) { E.push(i); (av[i] ? held : ok).push(i); }
    n = Math.min(n, E.length);
    var unused = ok.filter(function (x) { return cyc[x] !== "1"; });
    var want = opts.spread === false ? { 1: 0, 2: 0, 3: 0, 4: 0 } : quota(n, unused.length >= n ? unused : ok, cs);

    /* take up to "need" cards from list: first the wanted number of each level, then anything */
    function draw(list, need) {
      if (need <= 0 || !list.length) return 0;
      var a = shuffle(list.slice()), got = 0, rest = [], k, d;
      if (hasPf) a = a.filter(function (x) { return pf[x]; }).concat(a.filter(function (x) { return !pf[x]; }));
      for (k = 0; k < a.length; k++) { d = cs[a[k]].d || 1; if (got < need && want[d] > 0) { want[d]--; out.push(a[k]); taken[a[k]] = 1; got++; } else rest.push(a[k]); }
      for (k = 0; k < rest.length && got < need; k++) { out.push(rest[k]); taken[rest[k]] = 1; got++; }
      return got;
    }
    /* cards shown before, oldest first: the choice is made among the older half, so the newest wait their turn */
    function old(list, need) {
      if (need <= 0 || !list.length) return;
      if (list.length <= need) { draw(list, need); return; }
      var a = list.slice().sort(function (x, y) { return h.l[x] - h.l[y]; });
      draw(a.slice(0, Math.max(need * 2, Math.ceil(a.length / 2))), need);
    }
    function stages(list) {
      var never = [], calm = [], recent = [], just = [];
      list.forEach(function (x) { var l = h.l[x]; if (taken[x]) return; if (!l) never.push(x); else if (l === last) just.push(x); else if (l > P - 1 - RECENT) recent.push(x); else calm.push(x); });
      draw(never, n - out.length); old(calm, n - out.length); old(recent, n - out.length); draw(just, n - out.length);
    }
    stages(unused);
    if (out.length < n) {                       /* the round is finished for these levels: start the next one */
      E.forEach(function (x) { cyc[x] = "0"; });
      stages(ok);
    }
    if (out.length < n) stages(held);          /* nothing else is left: the cards we were asked to leave out */
    out = out.slice(0, n);
    if (opts.note !== false) {
      out.forEach(function (x) { h.l[x] = P; cyc[x] = "1"; });
      h.p = P; h.c = cyc.join(""); h.t = Date.now(); keep();
    }
    return out;
  }

  function seen(o, index) {
    o = subj(o); index = +index;
    var cs = o && o.s ? EV.cardsFor(o) : []; if (!(index >= 0) || index % 1 || index >= cs.length) return false;
    var h = hist(o, cs.length);
    if (h.p > 0 && h.l[index] === h.p) return true;          /* it is the card that was just picked */
    h.p++; h.l[index] = h.p; h.c = h.c.slice(0, index) + "1" + h.c.slice(index + 1); h.t = Date.now(); keep();
    return true;
  }
  function order(o, indexes) {
    o = subj(o); var cs = o && o.s ? EV.cardsFor(o) : [], list = (Array.isArray(indexes) ? indexes : cs.map(function (c, i) { return i; })).filter(function (i) { return i >= 0 && i < cs.length; });
    if (!cs.length) return list;
    var h = hist(o, cs.length);
    return shuffle(list.slice()).sort(function (a, b) { return h.l[a] - h.l[b]; });
  }
  function state(o) {
    o = subj(o); var cs = o && o.s ? EV.cardsFor(o) : []; if (!cs.length) return { deck: 0, picks: 0, shown: 0, round: 0 };
    var h = hist(o, cs.length);
    return { deck: h.n, picks: h.p, shown: h.l.filter(function (x) { return x > 0; }).length, round: h.c.split("1").length - 1, last: h.l.slice() };
  }
  function reset(o) {
    if (o === undefined) ST.fresh = {}; else { o = subj(o); if (o) delete store()[o.ref]; }
    if (EV.save) EV.save();
  }

  /* a card marked in the normal flashcard deck (or anywhere that uses EV.reviewCard) counts as shown */
  var review0 = EV.reviewCard;
  if (typeof review0 === "function") EV.reviewCard = function (key) {
    var out = review0.apply(this, arguments);
    try { var m = /^fc2:(.+)#(\d+)$/.exec(String(key || "")); if (m && EV.BYREF && EV.BYREF[m[1]]) seen(EV.BYREF[m[1]], +m[2]); } catch (e) { }
    return out;
  };

  EV.fresh = { pick: pick, seen: seen, order: order, state: state, reset: reset, RECENT: RECENT };
})();
