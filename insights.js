/* EduVerse · insights.js: weak-topic map (#insights), grade estimate, and the "My weak topics" dashboard card.
   Everything is worked out on the student's device from what they already did. No server, no Knovo credits.

   HOW A TOPIC IS SCORED (kept simple so a student can understand it)
   A "topic" is one block of the subject's notes (the group heading, e.g. "Atoms and bonding"). Four kinds of evidence are
   gathered for each topic, and each piece of evidence has a SCORE (0 to 100) and a WEIGHT:
     flashcard reviewed   score by level: missed last time 0, level 1 = 35, level 2 = 65, level 3 = 85, level 4 = 100   weight 1
     question answered    latest answer right = 100, wrong = 0 (one piece per question)                                 weight 1.5
     note section ticked  75 (a tick is a claim, not proof)                                                            weight 1
     open mistake         0 (only when no recorded answer already covers that question)                                weight 1.2
   DECAY: evidence from the last 60 days counts in full. After that its weight falls steadily: 0.5 at 160 days, never below 0.3.
   MASTERY = weighted average of the scores (so recent answers and questions pull hardest).
   CONFIDENCE = (total weight) / (weight a topic of that size needs), at most 1. The need is 4 + sections/2, between 5 and 10.
   COLOURS: no evidence at all = grey "Not started" (never red). Confidence under 0.3 = "Early days" (shown, but never red).
   From 0.3 up: below 40 red "Needs work", 40 to 69 amber "Getting there", 70 and over green "Strong".
   Flashcards, questions and mistakes are placed into a topic by matching their words with the topic's titles and key points.
   Mocks do not name a topic, so they feed the GRADE ESTIMATE only (never a tile colour).

   HOW THE GRADE ESTIMATE WORKS
   Mock average = the latest 3 mocks for the subject, newest counted most (weights 3, 2, 1).
   Topic average = average mastery of topics that are coloured (not grey, not early).
   Estimate = 70% mock average + 30% topic average (or just one of them if only one exists).
   It needs 2 data points: each mock (up to 3) is one, and topic evidence is one (3 coloured topics) or two (6 or more).
   The range is the estimate plus and minus a margin that gets smaller with more data; letter bands come from EV.grade.
   FIX FIRST = coloured topics with mastery under 85, ranked by (100 minus mastery) times the topic's size
   (its flashcards + questions + half its note sections). If fewer than 3, "early days" topics follow, then the biggest topics
   not started yet (marked as such).

   Public:  EV.insights.topics(ref) · .weakest(n) · .estimate(ref) · .prepare(refs) · .open(ref, topicId) */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views) return;
  var V = EV.views, esc = EV.esc, $ = EV.$;
  function S() { return EV.ST; }
  var DAY = 864e5;

  /* ------------------------------------------------------------ words */
  var STOP = {};
  ("the and for with from that this are was were what why how which when where who whom its into out use used using one two can may not all any per each than then them they their there these those also more most such only own your you has have had being been will would should could does did doing about over under between both other some many much very just but nor off via our ours his her him she").split(" ").forEach(function (w) { STOP[w] = 1; });
  function toks(s) {
    var w = String(s || "").replace(/<[^>]*>/g, " ").toLowerCase().replace(/&[a-z]+;/g, " ").replace(/[^a-z\s]/g, " ").split(/\s+/), o = [];
    w.forEach(function (x) { if (x.length < 3 || STOP[x]) return; x = x.replace(/(ies)$/, "y").replace(/(es|s)$/, ""); if (x.length >= 3) o.push(x.slice(0, 5)); });
    return o;
  }

  /* ------------------------------------------------------------ the topics of a subject */
  var IDX = {};
  function usable(o) { return !!(o && o.s && !/^(ielts|sat|act)\//.test(o.ref)); }
  function shortName(g) {
    var m = /^((?:AS|A2)\b[^:]*|[^:]*\bPapers?\b[^:]*):\s+(.+)$/.exec(String(g || ""));
    return m ? { name: m[2], sub: m[1] } : { name: String(g || ""), sub: "" };
  }
  /* groups of notes that are about the exam itself, not a syllabus topic: they get no tile */
  var NONTOPIC = /(^|\b)(how the exams? works?|start here|practice papers?|revision|exam technique|exam skills|exam week|exam and reading strategies|exam strategy|marking and exam skills|the written exam|essay technique)(\b|$)/i;
  function skipNote(n) { return !!(n.g && NONTOPIC.test(shortName(n.g).name)); }
  function buildIndex(o) {
    var notes = EV.notesOf(o) || [], key = o.ref + "|" + notes.length + "|" + (o.bigDone ? 1 : 0), hit = IDX[o.ref];
    if (hit && hit.key === key) return hit;
    var gs = {}, cs = {};
    notes.forEach(function (n) { if (skipNote(n)) return; if (n.g) gs[n.g] = 1; if (n.gi != null) cs[n.gi] = 1; });
    var gc = Object.keys(gs).length, cc = Object.keys(cs).length;
    var lvl = gc >= 5 && gc <= 36 ? "g" : (cc >= 2 && cc <= 40 ? "gi" : "n");
    var tiles = [], by = {}, ofNote = [];
    notes.forEach(function (n, i) {
      if (skipNote(n)) { ofNote.push(-1); return; }
      var k = lvl === "g" ? "g:" + (n.g || "") : lvl === "gi" ? "c:" + n.gi : "n:" + i;
      var t = by[k];
      if (!t) {
        var nm, sub = "";
        if (lvl === "g") { var sn = shortName(n.g); nm = sn.name; sub = sn.sub; }
        else if (lvl === "gi") { nm = n.gn || n.t; sub = n.g || ""; }
        else nm = String(n.t || "Section " + (i + 1)).replace(/<[^>]*>/g, "").replace(/^\s*\d+[.)]\s*/, "");
        t = by[k] = { id: "t" + tiles.length, name: nm, sub: sub, notes: [], strong: {}, weak: {} }; tiles.push(t);
      }
      t.notes.push(i); ofNote.push(tiles.indexOf(t));
      toks((lvl === "g" ? (n.g || "") + " " : "") + (n.gn || "") + " " + (n.t || "")).forEach(function (w) { t.strong[w] = 1; });
      var m = /<ul[^>]*>([\s\S]*?)<\/ul>/.exec(n.b || ""); toks(m ? m[1] : "").forEach(function (w) { t.weak[w] = 1; });
    });
    var df = {}; tiles.forEach(function (t) { var seen = {}; Object.keys(t.strong).concat(Object.keys(t.weak)).forEach(function (w) { if (!seen[w]) { seen[w] = 1; df[w] = (df[w] || 0) + 1; } }); });
    var idx = { key: key, lvl: lvl, tiles: tiles, ofNote: ofNote, df: df, n: tiles.length, cache: {} };
    IDX[o.ref] = idx; return idx;
  }
  /* which topic does a piece of text belong to? (-1 when it is not clear) */
  function place(idx, text, tp) {
    if (!idx.n) return -1;
    var ck = tp + "|" + text, c = idx.cache[ck]; if (c !== undefined) return c;
    var it = {}; toks(tp).forEach(function (w) { it[w] = 2; }); toks(text).forEach(function (w) { it[w] = Math.max(it[w] || 0, 1); });
    var best = -1, bs = 0, second = 0;
    idx.tiles.forEach(function (t, i) {
      var s = 0;
      for (var w in it) { var idf = Math.log(1 + idx.n / (idx.df[w] || 1)); if (t.strong[w]) s += it[w] * idf; else if (t.weak[w]) s += it[w] * idf * 0.4; }
      if (s > bs) { second = bs; bs = s; best = i; } else if (s > second) second = s;
    });
    var r = bs >= 1.2 && bs > second * 1.15 ? best : -1;
    idx.cache[ck] = r; return r;
  }

  /* ------------------------------------------------------------ evidence */
  function decay(t, now) {
    var age = t ? Math.max(0, (now - t) / DAY) : 0;
    return age <= 60 ? 1 : Math.max(0.3, 1 - (age - 60) / 200);
  }
  var CARD_SCORE = [0, 35, 65, 85, 100];
  var STATE = { none: "Not started", early: "Early days", red: "Needs work", amber: "Getting there", green: "Strong" };
  /* a different SHAPE for each state, so colour is never the only signal (drawn as small SVGs: every font shows them) */
  var SHAPE = {
    none: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2.4"/>',
    early: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/>',
    red: '<path d="M8 1.8 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6.2v4M8 11.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    amber: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/>',
    green: '<circle cx="8" cy="8" r="6.2" fill="currentColor"/><path d="M5 8.2l2.2 2.2L11 6" fill="none" stroke="#04140c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  var ICON = {}; Object.keys(SHAPE).forEach(function (k) { ICON[k] = '<svg class="insIc" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' + SHAPE[k] + '</svg>'; });
  function ago(t, now) {
    if (!t) return "";
    var d = Math.floor((now - t) / DAY); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 60 ? d + " days ago" : Math.round(d / 30) + " months ago";
  }
  function plural(n, w, w2) { return n + " " + (n === 1 ? w : (w2 || w + "s")); }

  function compute(o, now) {
    now = now || Date.now();
    var ST = S(), idx = buildIndex(o), cards = EV.cardsFor(o) || [], qs = EV.allQuestions(o) || [];
    var T = idx.tiles.map(function (t) {
      return { id: t.id, name: t.name, sub: t.sub, ref: o.ref, sections: t.notes.length, ticked: 0, cardsTotal: 0, cardsSeen: 0, cardsKnown: 0,
        qTotal: 0, qDone: 0, qRight: 0, mistakes: 0, W: 0, sum: 0, count: 0, last: 0 };
    });
    function add(i, score, w, t) { var x = T[i]; w = w * decay(t, now); x.W += w; x.sum += w * score; x.count++; if (t && t > x.last) x.last = t; }
    /* flashcards */
    cards.forEach(function (c) {
      var i = place(idx, c.q, c.tp); if (i < 0) return; T[i].cardsTotal++;
      var st = ST.cards && ST.cards[c.key]; if (!st || !(st.n > 0 || st.lv > 0)) return;
      T[i].cardsSeen++; if (EV.cardKnown(c.key)) T[i].cardsKnown++;
      add(i, CARD_SCORE[Math.max(0, Math.min(4, st.lv | 0))], 1, st.t > now ? now : st.t);
    });
    /* questions: latest answer for each question */
    var qmap = {}, latest = {};
    qs.forEach(function (q) { var i = place(idx, q.q, q.t || ""); qmap[q.id] = i; if (i >= 0) T[i].qTotal++; });
    (ST.attempts || []).forEach(function (a) { if (a && a.id != null && qmap[a.id] !== undefined && (!latest[a.id] || (a.t || 0) >= (latest[a.id].t || 0))) latest[a.id] = a; });
    Object.keys(latest).forEach(function (id) {
      var i = qmap[id]; if (i < 0) return; var a = latest[id]; T[i].qDone++; if (a.ok) T[i].qRight++;
      add(i, a.ok ? 100 : 0, 1.5, a.t);
    });
    /* open mistakes that no recorded answer covers (for example ones saved from another device) */
    (ST.mistakes || []).forEach(function (m) {
      if (!m || m.resolved || m.ref !== o.ref || latest[m.id]) return;
      var i = place(idx, m.q || "", ""); if (i < 0) return; T[i].mistakes++; add(i, 0, 1.2, m.t);
    });
    /* ticked notes */
    var done = {}; (ST.topicsDone || []).forEach(function (k) { done[k] = 1; });
    (EV.notesOf(o) || []).forEach(function (n, i) {
      var ti = idx.ofNote[i]; if (ti < 0 || ti === undefined || !done[o.ref + "#n" + i]) return; T[ti].ticked++; add(ti, 75, 1, 0);
    });
    /* Maths topic engine ticks */
    if (o.db && o.db.chapters) o.db.chapters.forEach(function (c) { c.topics.forEach(function (t) {
      if (!done["db:" + t.id]) return;
      var i = place(idx, (c.name || "") + " " + (t.name || ""), t.name || ""); if (i < 0) return; T[i].ticked++; add(i, 75, 1, 0);
    }); });
    /* turn the sums into mastery, confidence and a colour */
    T.forEach(function (x) {
      var need = Math.max(5, Math.min(10, 4 + x.sections / 2));
      x.mastery = x.count ? Math.round(x.sum / x.W) : null;
      x.conf = x.count ? Math.min(1, x.W / need) : 0;
      x.state = !x.count ? "none" : x.conf < 0.3 ? "early" : x.mastery < 40 ? "red" : x.mastery < 70 ? "amber" : "green";
      x.size = Math.max(1, Math.round((x.cardsTotal + x.qTotal + x.sections / 2) * 10) / 10);
      x.evidence = x.cardsSeen + x.qDone + x.ticked + x.mistakes;
    });
    return T;
  }
  function bigWait(o) { return !!(o && EV.bigPending && EV.bigPending(o)); }

  /* ------------------------------------------------------------ grade estimate */
  function nextBand(pct) {
    var g = EV.grade(pct);
    for (var p = Math.floor(pct) + 1; p <= 100; p++) if (EV.grade(p) !== g) return { pct: p, grade: EV.grade(p) };
    return null;
  }
  function mockTime(m) { return m.ts || Date.parse(m.date) || 0; }
  function mocksFor(o) {
    var nm = String(o.s.name || "").toLowerCase();
    return (S().mocks || []).filter(function (m) {
      if (!m || typeof m.pct !== "number") return false;
      return m.ref ? m.ref === o.ref : !!(nm && String(m.subject || "").toLowerCase().indexOf(nm) === 0);
    }).sort(function (a, b) { return mockTime(b) - mockTime(a); });
  }
  function estimate(ref, T) {
    var o = EV.BYREF && EV.BYREF[ref]; if (!usable(o)) return null;
    T = T || compute(o);
    var ms = mocksFor(o).slice(0, 3), rated = T.filter(function (x) { return x.state === "red" || x.state === "amber" || x.state === "green"; });
    var out = { ref: ref, mocks: ms.length, rated: rated.length, total: T.length, pending: bigWait(o) };
    var mAvg = null, tAvg = null;
    if (ms.length) { var w = [3, 2, 1], sw = 0, sv = 0; ms.forEach(function (m, i) { sw += w[i]; sv += w[i] * m.pct; }); mAvg = sv / sw; }
    if (rated.length) { var tw = 0, tv = 0; rated.forEach(function (x) { tw += x.conf; tv += x.conf * x.mastery; }); tAvg = tv / tw; }
    out.mockAvg = mAvg === null ? null : Math.round(mAvg); out.topicAvg = tAvg === null ? null : Math.round(tAvg);
    out.mockList = ms.map(function (m) { return Math.round(m.pct); });
    var points = ms.length + (rated.length >= 6 ? 2 : rated.length >= 3 ? 1 : 0);
    out.points = points;
    /* fix these first */
    function byPriority(a, b) { return (100 - b.mastery) * b.size - (100 - a.mastery) * a.size; }
    var fix = rated.filter(function (x) { return x.mastery < 85; }).sort(byPriority).slice(0, 3).map(function (x) { return { t: x, early: false, notStarted: false }; });
    if (fix.length < 3) T.filter(function (x) { return x.state === "early" && x.mastery < 85; }).sort(byPriority).slice(0, 3 - fix.length).forEach(function (x) { fix.push({ t: x, early: true, notStarted: false }); });
    if (fix.length < 3) T.filter(function (x) { return !x.count; }).sort(function (a, b) { return b.size - a.size; }).slice(0, 3 - fix.length).forEach(function (x) { fix.push({ t: x, early: false, notStarted: true }); });
    out.fix = fix;
    if (points < 2) {
      out.ok = false;
      var tips = [];
      if (ms.length < 2) tips.push("sit " + (ms.length ? "one more timed mock" : "a timed mock") + " in the Mock area");
      if (rated.length < 3) tips.push("do some flashcards and questions until at least 3 topics show a colour (you have " + rated.length + " so far)");
      out.need = "To get an estimate, " + tips.join(", or ") + ". With only " + (points ? "one" : "no") + " measure so far, any grade would be a guess.";
      return out;
    }
    var centre = mAvg !== null && tAvg !== null ? 0.7 * mAvg + 0.3 * tAvg : (mAvg !== null ? mAvg : tAvg);
    var margin = points >= 4 ? 7 : points === 3 ? 10 : 14;
    if (ms.length > 1) { var mx = Math.max.apply(null, ms.map(function (m) { return m.pct; })), mn = Math.min.apply(null, ms.map(function (m) { return m.pct; })); margin += Math.min(8, Math.round((mx - mn) / 4)); }
    if (mAvg === null) margin += 3;
    out.ok = true; out.centre = Math.round(centre); out.margin = margin;
    out.lo = Math.max(0, Math.round(centre - margin)); out.hi = Math.min(100, Math.round(centre + margin));
    out.loGrade = EV.grade(out.lo); out.hiGrade = EV.grade(out.hi); out.grade = EV.grade(out.centre);
    out.band = out.loGrade === out.hiGrade ? "around " + out.loGrade : out.loGrade + " to " + out.hiGrade;
    out.confidence = points >= 4 && rated.length >= T.length / 2 ? "good" : points >= 3 ? "medium" : "low";
    out.confText = out.confidence + ": you have done " + (ms.length ? plural(ms.length, "mock") : "no mocks yet") + " and " + rated.length + " of " + T.length + " topics show a colour";
    out.next = nextBand(out.centre);
    out.nextGap = out.next ? Math.max(1, out.next.pct - out.centre) : 0;
    return out;
  }

  /* ------------------------------------------------------------ used subjects, public API */
  function usedRefs(limit) {
    var ST = S(), c = {}, order = [];
    function bump(r) { if (!r || !usable(EV.BYREF[r])) return; if (!c[r]) { c[r] = 0; order.push(r); } c[r]++; }
    Object.keys(ST.cards || {}).forEach(function (k) { var m = /^fc2:(.+)#\d+$/.exec(k); if (m) bump(m[1]); });
    (ST.attempts || []).forEach(function (a) { bump(a.ref); });
    (ST.topicsDone || []).forEach(function (k) { var m = /^(.+)#n\d+$/.exec(k); if (m) bump(m[1]); else if (/^db:/.test(k)) bump("olevel/math4024"); });
    (ST.mocks || []).forEach(function (m) { bump(m.ref); });
    (ST.mistakes || []).forEach(function (m) { bump(m.ref); });
    var rec = (ST.recent || []).filter(function (r) { return usable(EV.BYREF[r]) && c[r]; });
    var rest = order.filter(function (r) { return rec.indexOf(r) < 0; }).sort(function (a, b) { return c[b] - c[a]; });
    return rec.concat(rest).slice(0, limit || 5);
  }
  function prepare(refs) {
    var ps = (refs || []).map(function (r) { var o = EV.BYREF[r]; return o && bigWait(o) ? EV.loadBig(o) : null; }).filter(Boolean);
    return Promise.all(ps);
  }
  function weakest(n, refs) {
    var list = [];
    (refs || usedRefs(5)).forEach(function (r) {
      var o = EV.BYREF[r]; if (!usable(o)) return;
      compute(o).forEach(function (t) { if (t.state === "red" || t.state === "amber") list.push({ ref: r, slug: o.slug, subject: o.s.name, icon: o.s.icon, tile: t }); });
    });
    list.sort(function (a, b) { return a.tile.mastery - b.tile.mastery || b.tile.size - a.tile.size; });
    return list.slice(0, n || 3);
  }
  EV.insights = {
    topics: function (ref) { var o = EV.BYREF[ref]; return usable(o) ? compute(o) : []; },
    weakest: weakest,
    estimate: function (ref) { return estimate(ref); },
    prepare: prepare,
    used: usedRefs,
    /* which flashcards and questions belong to which topic (used by tests and by anyone who wants to link to them) */
    assigned: function (ref) {
      var o = EV.BYREF[ref], out = { cards: {}, questions: {}, notes: {} }; if (!usable(o)) return out; var idx = buildIndex(o);
      (EV.cardsFor(o) || []).forEach(function (c) { var i = place(idx, c.q, c.tp); if (i >= 0) (out.cards[idx.tiles[i].id] = out.cards[idx.tiles[i].id] || []).push(c.key); });
      (EV.allQuestions(o) || []).forEach(function (q) { var i = place(idx, q.q, q.t || ""); if (i >= 0) (out.questions[idx.tiles[i].id] = out.questions[idx.tiles[i].id] || []).push(q.id); });
      idx.tiles.forEach(function (t) { out.notes[t.id] = t.notes.slice(); });
      return out;
    },
    open: function (ref, tid) { var ST = S(); ST.insRef = ref; ST.insOpen = tid || null; if (EV.save) EV.save(); EV.go("insights"); }
  };

  /* ------------------------------------------------------------ styles */
  function css() {
    if (document.getElementById("insCss")) return;
    var s = document.createElement("style"); s.id = "insCss";
    s.textContent =
      ".insPick{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}.insPick .field{min-width:min(100%,280px);flex:1 1 280px}" +
      ".insPick select{min-height:44px;width:100%}" +
      ".insChips{display:flex;gap:8px;flex-wrap:wrap}.insChip{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);font:inherit;font-size:.85rem;cursor:pointer}" +
      ".insChip[aria-pressed=true]{border-color:var(--goldline);background:var(--goldsoft);color:var(--gold)}" +
      ".insGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:10px;list-style:none;margin:0;padding:0}" +
      ".insTile{all:unset;box-sizing:border-box;display:grid;gap:6px;width:100%;min-height:118px;padding:14px 14px 12px;border-radius:14px;border:2px solid var(--rim2);background:var(--deck);cursor:pointer;position:relative;overflow:hidden;color:var(--ivory)}" +
      ".insTile:focus-visible{outline:3px solid var(--gold);outline-offset:2px}.insTile:hover{border-color:var(--ivory)}" +
      ".insTile .tn{font-weight:700;font-size:.95rem;line-height:1.2;overflow-wrap:anywhere}.insTile .ts{font-size:.68rem;color:var(--dim)}" +
      ".insTile .tp{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.insTile .pc{font-family:var(--display);font-weight:800;font-size:1.7rem;line-height:1;font-variant-numeric:tabular-nums}" +
      ".insTile .sw{font-size:.74rem;font-weight:700;display:inline-flex;gap:5px;align-items:center}.insTile .ev{font-size:.72rem;color:var(--dim);line-height:1.3}" +
      ".insTile .mb{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.insTile .mb i{display:block;height:100%}" +
      ".insTile.red{border-color:var(--bad);background:linear-gradient(var(--badsoft),var(--badsoft)),repeating-linear-gradient(135deg,transparent 0 7px,rgba(255,107,107,.16) 7px 9px)}" +
      ".insTile.red .sw,.insTile.red .pc{color:var(--bad)}.insTile.red .mb i{background:var(--bad)}" +
      ".insTile.amber{border-color:var(--warn);border-style:dashed;background:rgba(245,165,36,.10)}.insTile.amber .sw,.insTile.amber .pc{color:var(--warn)}.insTile.amber .mb i{background:var(--warn)}" +
      ".insTile.green{border-color:var(--ok);background:var(--oksoft)}.insTile.green .sw,.insTile.green .pc{color:var(--ok)}.insTile.green .mb i{background:var(--ok)}" +
      ".insTile.none{border-style:dotted;color:var(--dim)}.insTile.none .pc{color:var(--dim);font-size:1.2rem}.insTile.early{border-style:dotted;border-color:var(--dim)}.insTile.early .mb i{background:var(--dim)}" +
      ".insIc{flex:0 0 auto;vertical-align:-2px}" +
      ".insLegend{display:flex;gap:8px 16px;flex-wrap:wrap;font-size:.76rem;color:var(--dim)}.insLegend span{display:inline-flex;gap:6px;align-items:center}" +
      ".insSw{width:16px;height:16px;border-radius:5px;border:2px solid var(--rim2);display:inline-block}" +
      ".insSw.red{border-color:var(--bad);background:repeating-linear-gradient(135deg,transparent 0 3px,var(--bad) 3px 4px)}.insSw.amber{border-color:var(--warn);border-style:dashed;background:rgba(245,165,36,.25)}.insSw.green{border-color:var(--ok);background:var(--ok)}.insSw.none{border-style:dotted}.insSw.early{border-style:dotted;border-color:var(--dim);background:rgba(255,255,255,.12)}" +
      ".insBand{font-family:var(--display);font-weight:800;font-size:clamp(2rem,7vw,3rem);line-height:1;letter-spacing:-.03em}" +
      ".insFix{display:grid;gap:8px;list-style:none;margin:0;padding:0}.insFix button{all:unset;box-sizing:border-box;display:flex;gap:12px;align-items:center;width:100%;min-height:52px;padding:10px 12px;border-radius:12px;border:1px solid var(--rim2);cursor:pointer;color:var(--ivory)}" +
      ".insFix button:hover{border-color:var(--ivory)}.insFix button:focus-visible{outline:3px solid var(--gold);outline-offset:2px}.insFix .rk{flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:.85rem;background:var(--goldsoft);color:var(--gold);border:1px solid var(--goldline)}" +
      ".insFix .tx{flex:1;min-width:0;display:grid;gap:2px}.insFix .tx b{overflow-wrap:anywhere}.insFix .tx span{font-size:.76rem;color:var(--dim)}" +
      ".insBack{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:10060;display:flex;align-items:flex-end;justify-content:center}" +
      ".insSheet{width:min(100%,560px);max-height:92vh;overflow:auto;background:var(--deck2,#14181d);border:1px solid var(--rim2);border-radius:20px 20px 0 0;padding:20px 18px 24px;display:grid;gap:12px}" +
      ".insSheet:focus{outline:none}.insSheet h2{font-size:1.4rem;line-height:1.15;overflow-wrap:anywhere}" +
      ".insSheet ul.why{margin:0;padding-left:20px;display:grid;gap:4px;font-size:.9rem}" +
      ".insAct{display:grid;gap:8px}.insAct .btn,.insSheet .hd .btn{min-height:44px;justify-content:center;text-align:center}" +
      "@media(min-width:720px){.insBack{align-items:center}.insSheet{border-radius:20px}}" +
      ".insDash .rowL{display:flex;gap:12px;align-items:center;min-height:52px;padding:10px 12px;border-radius:12px;border:1px solid var(--rim2);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;width:100%}" +
      ".insDash .rowL:hover{border-color:var(--ivory)}.insDash .rowL:focus-visible{outline:3px solid var(--gold);outline-offset:2px}" +
      ".insDash .pcs{font-family:var(--display);font-weight:800;font-size:1.25rem;white-space:nowrap}.insDash .pcs.red{color:var(--bad)}.insDash .pcs.amber{color:var(--warn)}" +
      "@media(max-width:480px){.insGrid{grid-template-columns:repeat(2,minmax(0,1fr))}.insTile{min-height:128px;padding:12px}}";
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ the page */
  var ctx = { ref: null, loading: false, open: null };
  function pickSubjects() {
    var used = usedRefs(8), all = (EV.SUBJ || []).filter(function (o) { return usable(o) && (EV.cardsFor(o).length || EV.notesOf(o).length); });
    return { used: used, all: all };
  }
  function chosen() {
    var ST = S(), subs = pickSubjects(), ref = ctx.ref || ST.insRef;
    if (!ref || !usable(EV.BYREF[ref]) || !subs.all.some(function (o) { return o.ref === ref; })) ref = subs.used[0] || (subs.all[0] && subs.all[0].ref) || null;
    return ref;
  }
  function tileHtml(t, o) {
    var parts = [];
    if (t.cardsSeen) parts.push(plural(t.cardsSeen, "card"));
    if (t.qDone) parts.push(plural(t.qDone, "answer"));
    if (t.ticked) parts.push(t.ticked + " of " + t.sections + " notes");
    if (t.mistakes) parts.push(plural(t.mistakes, "open mistake"));
    var ev = t.count ? parts.join(" · ") : "Nothing done here yet";
    var pc = t.count ? (t.state === "early" ? "~" : "") + t.mastery + "%" : "—";
    var label = t.name + ": " + (t.count ? t.mastery + " percent. " : "") + STATE[t.state] + ". " + ev + ". Open details.";
    return '<li><button type="button" class="insTile ' + t.state + '" data-t="' + t.id + '" aria-label="' + esc(label) + '">' +
      '<span class="tn">' + esc(t.name) + '</span>' + (t.sub ? '<span class="ts">' + esc(t.sub) + '</span>' : '') +
      '<span class="tp"><span class="pc" aria-hidden="true">' + pc + '</span><span class="sw" aria-hidden="true">' + ICON[t.state] + STATE[t.state] + '</span></span>' +
      '<span class="mb" aria-hidden="true"><i style="width:' + (t.count ? t.mastery : 0) + '%"></i></span><span class="ev" aria-hidden="true">' + esc(ev) + '</span></button></li>';
  }
  function estimateHtml(o, est) {
    var h = '<div class="card stack" id="insEst"><div class="hd"><h2 style="font-size:1.3rem">🎓 Grade estimate · ' + esc(o.s.name) + '</h2><span class="pill gold">EduVerse estimate</span></div>';
    if (est.pending) h += '<p class="small muted" role="status" style="margin:0">Still loading the full notes for this subject…</p>';
    if (!est.ok) {
      h += '<p style="margin:0"><b>No grade estimate yet.</b></p><p class="small" style="margin:0">' + esc(est.need) + '</p>' +
        '<div class="row"><a class="btn gold sm" href="#mock">⏱ Open the Mock area</a><a class="btn sm" href="#cards-' + o.slug + '">🃏 Flashcards</a></div>';
    } else {
      h += '<div><div class="small muted">Your current level looks like</div><div class="insBand">' + esc(est.band) + '</div><div class="small muted" style="margin-top:6px">about ' + est.lo + '% to ' + est.hi + '%</div></div>' +
        '<p class="small" style="margin:0"><b>How sure are we?</b> ' + esc(est.confText.charAt(0).toUpperCase() + est.confText.slice(1)) + '.</p>' +
        '<p class="small muted" style="margin:0">Based on ' + (est.mocks ? 'your last ' + plural(est.mocks, "mock") + ' (' + est.mockList.join('%, ') + '%)' : 'your topic scores only') + (est.mocks && est.topicAvg !== null ? ' and your topic scores (average ' + est.topicAvg + '%)' : '') + '.</p>';
    }
    var fx = est.fix || [];
    if (fx.length) {
      var head = est.ok && est.next ? 'To reach ' + est.next.grade + ' (about ' + est.next.pct + '%), fix these ' + fx.length + ' topic' + (fx.length > 1 ? 's' : '') + ' first' : (est.ok ? 'To stay strong, keep these topics sharp' : 'Good places to start');
      h += '<div><h3 style="font-size:1.05rem;margin:4px 0 8px">' + esc(head) + '</h3><ol class="insFix">' + fx.map(function (f, i) {
        var t = f.t, why = f.notStarted ? 'Not started yet. It is a big topic, so try it soon.' : t.mastery + '% now · ' + plural(t.cardsTotal, "flashcard") + ' and ' + plural(t.qTotal, "question") + ' to practise';
        return '<li><button type="button" data-t="' + t.id + '" aria-label="' + esc((i + 1) + '. ' + t.name + '. ' + why + '. Open details.') + '"><span class="rk" aria-hidden="true">' + (i + 1) + '</span><span class="tx"><b>' + esc(t.name) + '</b><span>' + esc(why) + '</span></span><span aria-hidden="true">›</span></button></li>';
      }).join('') + '</ol></div>';
    }
    h += '<p class="small muted" style="margin:0;border-top:1px solid var(--rim);padding-top:10px">This is an estimate from your practice on EduVerse, not an exam prediction.</p></div>';
    return h;
  }
  function paint(el) {
    if (!el.isConnected || EV.route.name !== "insights") return;
    css();
    var ST = S(), ref = chosen(), subs = pickSubjects(), o = ref ? EV.BYREF[ref] : null;
    var h = '<div class="in page"><a class="crumb" href="#dashboard" id="insBack">← Back to my dashboard</a><div class="pageHead" style="margin-top:10px"><span class="eyebrow">Your topic map</span><h1>Weak topics &amp; grade estimate</h1>' +
      '<p class="sub">See which topics are strong and which need work, based on your flashcards, answers and ticked notes. It all stays on your device and costs no Knovo credits.</p></div>';
    if (!o) { el.innerHTML = h + '<div class="empty"><b>No subjects yet</b><span>Open a subject and try some flashcards or questions. Then come back here.</span><a class="btn gold sm" href="#qualifications">Choose a subject</a></div></div>'; return; }
    h += '<div class="insPick"><label class="field" for="insSubj">Subject<select id="insSubj">';
    var seen = {};
    if (subs.used.length) { h += '<optgroup label="Your subjects">' + subs.used.map(function (r) { seen[r] = 1; var x = EV.BYREF[r]; return '<option value="' + esc(r) + '"' + (r === ref ? ' selected' : '') + '>' + esc(x.s.name + ' ' + (x.s.code || '')) + '</option>'; }).join('') + '</optgroup>'; }
    h += '<optgroup label="All subjects">' + subs.all.filter(function (x) { return !seen[x.ref]; }).map(function (x) { return '<option value="' + esc(x.ref) + '"' + (x.ref === ref ? ' selected' : '') + '>' + esc(x.s.name + ' ' + (x.s.code || '')) + '</option>'; }).join('') + '</optgroup></select></label></div>';
    if (subs.used.length > 1) h += '<div class="insChips" role="group" aria-label="Your subjects" style="margin-top:12px">' + subs.used.slice(0, 5).map(function (r) { var x = EV.BYREF[r]; return '<button type="button" class="insChip" data-r="' + esc(r) + '" aria-pressed="' + (r === ref ? 'true' : 'false') + '">' + x.s.icon + ' ' + esc(x.s.name) + '</button>'; }).join('') + '</div>';
    if (ctx.loading) { el.innerHTML = h + '<div class="empty" role="status" aria-live="polite" style="margin-top:18px"><b>Loading your topics…</b><span>Getting the full notes for ' + esc(o.s.name) + '.</span></div></div>'; wire(el, ref); return; }
    var T = compute(o), est = estimate(ref, T);
    h += '<section class="sect" style="padding-top:22px">' + estimateHtml(o, est) + '</section>';
    h += '<section class="sect" style="padding-top:26px"><div class="hd"><h2 style="font-size:1.3rem">Topic map</h2><span class="small muted">Tap a topic for details</span></div>';
    if (!T.length) h += '<div class="empty" style="margin-top:12px"><b>No topics for this subject yet</b><span>Pick another subject.</span></div>';
    else {
      h += '<div class="insLegend" style="margin:12px 0" aria-label="What the tile styles mean">' +
        ['green', 'amber', 'red', 'early', 'none'].map(function (k) { return '<span><i class="insSw ' + k + '" aria-hidden="true"></i>' + ICON[k] + STATE[k] + '</span>'; }).join('') + '</div>' +
        '<ul class="insGrid" role="list">' + T.map(function (t) { return tileHtml(t, o); }).join('') + '</ul>' +
        '<p class="small muted" style="margin-top:14px">A topic turns a colour once you have done enough in it. “Early days” means a few results so far, so it is not judged yet. Grey means nothing done yet, which is not the same as weak.</p>';
    }
    h += '</section></div>';
    el.innerHTML = h; wire(el, ref, T, est);
    if (ST.insOpen) { var id = ST.insOpen; ST.insOpen = null; var tt = T.filter(function (x) { return x.id === id; })[0]; if (tt) sheet(el, o, tt); }
  }
  function wire(el, ref, T, est) {
    var sel = el.querySelector("#insSubj");
    function pick(r) { ctx.ref = r; var ST = S(); ST.insRef = r; if (EV.save) EV.save(); load(el); }
    if (sel) sel.addEventListener("change", function () { pick(this.value); });
    el.querySelectorAll(".insChip").forEach(function (b) { b.addEventListener("click", function () { pick(b.dataset.r); }); });
    var root = el.querySelector(".in.page"); if (!T || !root) return;
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]"); if (!b || !root.contains(b)) return;
      var t = T.filter(function (x) { return x.id === b.dataset.t; })[0]; if (t) sheet(el, EV.BYREF[ref], t, b);
    });
  }
  function load(el) {
    var ref = chosen(), o = EV.BYREF[ref]; ctx.ref = ref;
    if (o && bigWait(o)) { ctx.loading = true; paint(el); EV.loadBig(o).then(function () { ctx.loading = false; paint(el); }, function () { ctx.loading = false; paint(el); }); }
    else { ctx.loading = false; paint(el); }
  }

  /* ------------------------------------------------------------ the details sheet */
  function sheet(el, o, t, opener) {
    var old = el.querySelector(".insBack"); if (old) old.remove();
    var now = Date.now(), why = [];
    why.push(t.cardsTotal ? "Flashcards: " + t.cardsSeen + " of " + t.cardsTotal + " reviewed, " + t.cardsKnown + " known" : "Flashcards: none matched to this topic");
    why.push(t.qTotal ? "Questions: " + t.qDone + " answered, " + t.qRight + " right (of " + t.qTotal + ")" : "Questions: none matched to this topic");
    why.push("Notes: " + t.ticked + " of " + t.sections + " section" + (t.sections === 1 ? "" : "s") + " ticked as learned");
    if (t.mistakes) why.push("Open mistakes: " + t.mistakes);
    if (t.last) why.push("Last practised " + ago(t.last, now));
    var words = t.state === "none" ? "You have not started this topic yet. Grey means no data, not weak." : t.state === "early" ? "You have a few results here. Do a few more and this topic will get a colour." :
      "Mastery " + t.mastery + "%. It comes from your flashcards, answers and ticks, where recent results count most and results older than about two months count less.";
    var ask = 'Please teach me the topic "' + t.name + '" for ' + o.s.name + ' ' + (o.s.code || '') + '.' + (t.count && t.mastery !== null ? ' EduVerse shows I am at ' + t.mastery + '% here.' : '') + ' Start with the key ideas, then give me two short practice questions.';
    var back = document.createElement("div"); back.className = "insBack";
    back.innerHTML = '<div class="insSheet" role="dialog" aria-modal="true" aria-labelledby="insSh" tabindex="-1">' +
      '<div class="hd"><span class="pill ' + (t.state === "green" ? "ok" : t.state === "red" ? "bad" : "") + '">' + ICON[t.state] + STATE[t.state] + '</span><button class="btn ghost sm" type="button" id="insShX" aria-label="Close details">✕ Close</button></div>' +
      '<div><h2 id="insSh">' + esc(t.name) + '</h2>' + (t.sub ? '<div class="small muted">' + esc(t.sub) + '</div>' : '') + '</div>' +
      '<div class="big" aria-label="' + (t.count ? t.mastery + ' percent' : 'no score yet') + '">' + (t.count ? (t.state === "early" ? "~" : "") + t.mastery + "<small>%</small>" : "—") + '</div>' +
      '<p class="small" style="margin:0">' + esc(words) + '</p>' +
      '<div><b class="small">What this is based on</b><ul class="why">' + why.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></div>' +
      '<div class="insAct"><a class="btn gold" href="#notes-' + o.slug + '">📖 Study the notes</a><a class="btn" href="#cards-' + o.slug + '">🃏 Practise flashcards</a><a class="btn" href="#questions-' + o.slug + '">✏️ Try questions</a>' +
      '<button class="btn teal" type="button" id="insKnovo">✦ Ask Knovo to teach me this topic</button></div></div>';
    el.appendChild(back);
    var box = back.querySelector(".insSheet");
    function close() { document.removeEventListener("keydown", onKey, true); back.remove(); if (opener && opener.isConnected) opener.focus(); }
    function onKey(e) {
      if (!back.isConnected) { document.removeEventListener("keydown", onKey, true); return; }
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key === "Tab") { var f = box.querySelectorAll("a[href],button:not([disabled])"); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    document.addEventListener("keydown", onKey, true);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    back.querySelector("#insShX").addEventListener("click", close);
    back.querySelector("#insKnovo").addEventListener("click", function () { close(); if (EV.askKnovo) EV.askKnovo(ask); });
    box.querySelectorAll("a[href]").forEach(function (a) { a.addEventListener("click", function () { document.removeEventListener("keydown", onKey, true); }); });
    box.focus();
  }

  V.insights = function (el) { css(); ctx.ref = null; ctx.loading = false; load(el); };

  /* ------------------------------------------------------------ dashboard card */
  function dashHtml(waiting) {
    var h = '<div class="card stack insDash"><div class="hd"><h3 style="font-size:1.3rem">📊 My weak topics</h3><span class="pill">From your practice</span></div>';
    if (waiting) return h + '<p class="small muted" role="status" aria-live="polite" style="margin:0">Looking at your topics…</p></div>';
    var refs = usedRefs(5), w = weakest(3, refs), any = false;
    refs.forEach(function (r) { compute(EV.BYREF[r]).forEach(function (t) { if (t.count) any = true; }); });
    if (w.length) {
      h += '<div style="display:grid;gap:8px">' + w.map(function (x) {
        var t = x.tile;
        return '<button type="button" class="rowL" data-ir="' + esc(x.ref) + '" data-it="' + t.id + '" aria-label="' + esc(t.name + ' in ' + x.subject + ': ' + t.mastery + ' percent, ' + STATE[t.state] + '. Open details.') + '">' +
          '<span aria-hidden="true" style="font-size:1.3rem">' + x.icon + '</span><span style="flex:1;min-width:0"><b style="display:block;overflow-wrap:anywhere">' + esc(t.name) + '</b><span class="small muted">' + esc(x.subject) + ' · ' + ICON[t.state] + ' ' + STATE[t.state] + '</span></span>' +
          '<span class="pcs ' + t.state + '">' + t.mastery + '%</span></button>';
      }).join('') + '</div>';
    } else if (any) h += '<p class="small" style="margin:0">Nothing looks weak yet. A topic gets a colour after around five results in it. Keep going.</p>';
    else h += '<p class="small" style="margin:0">Try some flashcards or questions and your weakest topics will show up here, with a grade estimate for each subject.</p>';
    return h + '<div class="row"><a class="btn gold sm" href="#insights" id="insGo">📊 Open my topic map</a></div></div>';
  }
  function dashWire(host) {
    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ir]"); if (!b) return; EV.insights.open(b.dataset.ir, b.dataset.it);
    });
  }
  var origDash = V.dashboard;
  V.dashboard = function (el) {
    origDash.apply(this, arguments);
    try {
      if (!S().profile || !el || el.querySelector("#insDash")) return;
      css();
      var anchor = el.querySelector("#sqDash") || el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
      var refs = usedRefs(4), pend = refs.filter(function (r) { return bigWait(EV.BYREF[r]); });
      anchor.insertAdjacentHTML("afterend", '<section class="sect" id="insDash" style="padding-top:18px">' + dashHtml(pend.length > 0) + '</section>');
      var host = el.querySelector("#insDash"); dashWire(host);
      if (pend.length) prepare(pend).then(function () { if (host.isConnected) host.innerHTML = dashHtml(false); });
    } catch (e) { if (window.console) console.error(e); }
  };
})();
