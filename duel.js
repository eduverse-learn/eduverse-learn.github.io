/* EduVerse · duel.js: 1v1 quiz duels. Needs server-changes/duels.sql, and server-changes/duels-ranked.sql for random opponents.
   Two students race through the same flashcard questions at the same time. Two ways to play:
     1. Random opponent   (1 to 8 subjects; the questions come from the subjects both students chose; the student chooses
                          "Ranked" or "Not ranked: just for fun")
     2. Challenge a friend   (a link or a friend from the friends list; 5, 7 or 10 questions; never rated)
   A friend duel: one student makes a duel and sends the link (site#duel-CODE); the friend opens it, both press Ready, the
   server sets one start time and both screens count down to it.
   A random duel: the student waits in a queue (#duel-ranked); the SERVER picks the opponent and the questions (the easier
   three levels, and not the ones either player was asked before); the countdown starts at once; equal points at the end
   add one sudden-death question (at most 3). A ranked one changes the duel rating (Elo); a not-ranked one changes nothing.
   Answers are typed and checked on the device with EV.judge() (grade.js), or picked from four with "Show options" (the
   three wrong ones are other answers of the same subject; a right pick counts as half). Only marks (1, 0.5, 0), the
   running score and the time go to the server: what a student types never leaves their device, so nobody sees another
   student's words.
   Leaving: a player who leaves, or is gone for 40 seconds, loses at once (server-changes/duel-leave.sql).
   The site has no live channel, so "live" means asking eduverse_duel_state about every 1.5 seconds while a duel runs
   (4 seconds in the lobby and on the results page; never while the tab is hidden), and eduverse_duel_queue_poll every
   2 seconds while looking for an opponent.
   Marks are worked out in the browser, so no duel ever gives XP.
   Add a friend: one tap in the top bar of a running duel (the countdown and every question) sends a friend request
   without opening anything, without stopping the clock and without taking the keyboard out of the answer box; the
   other player's bar turns into "Accept" on their next check. The results page has the same button.
   Review: every finished match gets "Review this match" (each question, the model answer, my own typed answer and mark,
   the other player's MARK only, who was faster when both were right), "Add my misses to Mistakes" and "Ask Knovo to
   explain". The last 20 matches are kept on this device (EV.ST.duelLog) and can be opened again from "Recent matches"
   at #duel-review-<CODE> with no server call.
   Pages: #duel (start), #duel-ranked (looking for an opponent), #duel-<CODE> and #duel-review-<CODE>.
   Other code can use: EV.duel.open(), EV.duel.startHTML() (a small "1v1 duel" button to place anywhere),
   EV.duel.ranked(mode, refs, rated) (refs = subject refs as strings, rated default true; mode is not used any more),
   EV.duel.friendDuel(ref, n) (makes a friend duel lobby without leaving the page; gives a Promise of its code) and
   EV.duel.busy() (true in the queue, a countdown or a running duel). A running duel is also marked by #duRoot and body.duOpen.
   It uses, when they are loaded: EV.profile.open(handle), EV.profile.miniHTML(mini), EV.profile.presenceHTML(),
   EV.friends.list(), EV.fresh.pick(). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.judge) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var QSECS = 25, FAST = 1500, SLOW = 4000, COUNTS = [5, 7, 10], CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/, HANDLE_RE = /^[A-HJ-NP-Z2-9]{8}$/, REF_RE = /^[a-z0-9][a-z0-9/_-]{0,59}$/;
  var RK_N = 7, RK_NEED = 12, QPOLL = 2000, NUDGE = 60000, GIVEUP = 300000, GUARD = 1500, ACK = 1300, LOG_MAX = 20;
  var D = null;                                   /* the duel page that is open now */
  var NEW = { ref: "", n: 7, busy: false };       /* the "challenge a friend" form */
  var Q = null, ASK = null, RESUME = null;        /* the "looking for an opponent" page, and what it was asked to look for */
  var ME = { card: null, at: 0, setup: false, busy: false };    /* my own profile card (rating, position) */
  var INVITED = {}, NOTE = {}, FOCUS = "";

  function $(s, r) { return (r || document).querySelector(s); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
  function linkOf(code) { return siteUrl() + "#duel-" + code; }
  function decks() { return (EV.SUBJ || []).filter(function (o) { return EV.cardsFor(o).length >= 12; }); }
  function subjName(o) { return o ? (o.s.name + " " + (o.s.code || "")).trim() : "A subject"; }
  function pts(x) { return String(Math.round((Number(x) || 0) * 2) / 2); }
  function mmss(ms) { var s = Math.max(0, Math.round((Number(ms) || 0) / 1000)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function mCls(m) { return m >= 1 ? "duG" : m > 0 ? "duP" : "duM"; }
  function mWord(m) { return m >= 1 ? "right" : m > 0 ? "half right" : "missed"; }
  function mIcon(m) { return m >= 1 ? "✓" : m > 0 ? "◐" : "✗"; }
  function sum(a) { var t = 0; (a || []).forEach(function (x) { t += Number(x) || 0; }); return t; }
  function copyText(txt, okMsg) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { EV.toast(okMsg); }, function () { EV.toast(txt); }); return; } } catch (e) { }
    EV.toast(txt);
  }
  function canProfile() { return !!(EV.profile && typeof EV.profile.open === "function"); }
  function openProfile(h) { if (canProfile() && HANDLE_RE.test(h || "")) try { EV.profile.open(h); } catch (e) { if (window.console) console.error(e); } }

  /* ---- random-opponent duels: which subjects can be used, and what is sent to the server ---- */
  function isRandom(s) { return !!s && (s.mode === "subject" || s.mode === "general"); }
  function qsecs(s) { var n = s && Number(s.q_secs); return n >= 5 && n <= 120 ? n : QSECS; }
  /* the card numbers of the easier three levels (random duels never use the hardest level) */
  function easyOf(o) { var out = []; EV.cardsFor(o).forEach(function (c, i) { if ((Number(c.d) || 1) <= 3) out.push(i); }); return out; }
  function rankable() { return decks().filter(function (o) { return REF_RE.test(o.ref) && easyOf(o).length >= RK_NEED; }); }
  function payload(refs) {
    var seen = {}, out = [];
    (refs || []).forEach(function (r) { var o = EV.BYREF[r]; if (!o || seen[r] || out.length >= 8) return; var e = easyOf(o); if (!REF_RE.test(r) || e.length < RK_NEED) return; seen[r] = 1; out.push({ ref: r, deck: EV.cardsFor(o).length, easy: e }); });
    return out;
  }
  function ratedPref() { return ST.duelRated !== false; }
  function kindPill(rated) { return rated ? '<span class="pill gold duKind">🏆 Ranked</span>' : '<span class="pill teal duKind">🎈 Not ranked</span>'; }
  /* the subjects ticked for a general duel: the last choice on this device, else favourites, else recent subjects */
  function genRefs() {
    var ok = {}; rankable().forEach(function (o) { ok[o.ref] = 1; });
    var a = (Array.isArray(ST.duelGen) ? ST.duelGen : []).filter(function (r) { return ok[r]; });
    if (!a.length) (ST.favs || []).concat(ST.recent || []).forEach(function (r) { if (ok[r] && a.indexOf(r) < 0 && a.length < 4) a.push(r); });
    if (!a.length) { var first = rankable()[0]; if (first) a.push(first.ref); }
    return a.slice(0, 8);
  }

  /* "Show options": the right answer and three wrong ones from other cards of the same subject, the ones that look most
     alike (same topic, numbers with numbers, about as long). The same duel gives the same options on every device. */
  function seeded(text) {
    var h = 2166136261, i; for (i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return function () { h = (h + 0x6D2B79F5) | 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function optionsFor(q, code) {
    var o = EV.BYREF[q.ref]; if (!o) return null;
    function norm(t) { return String(t).toLowerCase().replace(/\s+/g, " ").replace(/[.;,\s]+$/, "").trim(); }
    var right = String(q.a), used = {}, rand = seeded(code + "|" + q.q), num = /\d/.test(right), list = [], i, j, t;
    used[norm(right)] = 1;
    var near = EV.cardsFor(o).map(function (c) {
      var a = String(c.a), k = norm(a); if (!k || used[k]) return null; used[k] = 1;
      return { a: a, s: (c.tp === q.tp ? 2 : 0) + (/\d/.test(a) === num ? 1.5 : 0) + 2 * Math.min(a.length, right.length) / Math.max(a.length, right.length, 1) + 1.2 * rand() };
    }).filter(Boolean).sort(function (x, y) { return y.s - x.s; });
    for (i = 0; i < near.length && list.length < 3; i++) if (EV.judge(near[i].a, right).verdict === "miss") list.push(near[i].a);   /* never a second right answer */
    if (list.length < 3) return null;
    list.push(right);
    for (i = list.length - 1; i > 0; i--) { j = Math.floor(rand() * (i + 1)); t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }

  /* choose the questions of a friend duel: a spread from easy to hard, as indexes into the subject's deck (the same idea as squad challenges).
     "avoid" holds question numbers to leave out when there are enough others (a rematch gets new questions). */
  function choose(o, n, avoid) {
    var cs = EV.cardsFor(o), skip = {}, by = { 1: [], 2: [], 3: [], 4: [] };
    if (avoid && cs.length - avoid.length >= n) avoid.forEach(function (i) { skip[i] = 1; });
    cs.forEach(function (c, i) { if (!skip[i]) (by[c.d] || by[1]).push(i); });
    var want = { 1: Math.round(n * 0.25), 2: Math.round(n * 0.3), 3: Math.round(n * 0.3), 4: 0 }; want[4] = Math.max(0, n - want[1] - want[2] - want[3]);
    var pick = [];
    [1, 2, 3, 4].forEach(function (d) { var a = by[d].slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } pick = pick.concat(a.slice(0, want[d])); });
    if (pick.length < n) { var rest = cs.map(function (c, i) { return i; }).filter(function (i) { return pick.indexOf(i) < 0 && !skip[i]; }); while (pick.length < n && rest.length) pick.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]); }
    return { picks: pick.slice(0, n), deck: cs.length };
  }
  /* the same, but with the no-repeat picker (fresh.js) when it is loaded: cards the student has not seen lately come first */
  function pickQs(o, n, avoid) {
    var cs = EV.cardsFor(o);
    if (EV.fresh && typeof EV.fresh.pick === "function") {
      try {
        var p = EV.fresh.pick(o, n, { tiers: [1, 2, 3, 4], avoid: avoid || [] }), seen = {};
        if (Array.isArray(p) && p.length === n && p.every(function (i) { var good = i === Math.floor(i) && i >= 0 && i < cs.length && !seen[i]; seen[i] = 1; return good; })) return { picks: p, deck: cs.length };
      } catch (e) { if (window.console) console.error(e); }
    }
    return choose(o, n, avoid);
  }
  /* the subject of a duel, only when this device has exactly the same deck (else the question numbers would not match) */
  function deckOf(s) { var o = s && EV.BYREF[s.ref]; return o && EV.cardsFor(o).length === s.deck ? o : null; }
  /* the questions of a duel as cards, or null when this device cannot show them (an older copy of a subject) */
  function qsOf(s) {
    var picks = (s && s.picks) || [], out;
    if (s && s.mode === "general") {
      var dk = s.decks || {}, refs = Object.keys(dk);
      if (!refs.length || !refs.every(function (r) { var o = EV.BYREF[r]; return o && EV.cardsFor(o).length === Number(dk[r]); })) return null;
      out = picks.map(function (p) { var o = p && EV.BYREF[p.ref], c = o && dk[p.ref] != null && EV.cardsFor(o)[p.i]; return c ? { q: c.q, a: c.a, tp: c.tp, sub: subjName(o), ref: p.ref } : null; });
    } else {
      var o1 = deckOf(s); if (!o1) return null; var cs = EV.cardsFor(o1);
      out = picks.map(function (i) { var c = cs[i]; return c ? { q: c.q, a: c.a, tp: c.tp, ref: s.ref } : null; });
    }
    return out.every(Boolean) ? out : null;
  }
  function titleOf(s) {
    if (!s || s.mode !== "general") return subjName(EV.BYREF[s && s.ref]);
    var refs = Object.keys(s.decks || {}); return refs.length === 1 ? subjName(EV.BYREF[refs[0]]) : "General";
  }
  function nameOfRef(r) { return r === "general" ? "General" : subjName(EV.BYREF[r]); }

  /* my recent duels, kept on this device only */
  function remember(code, patch) {
    var list = ST.duels = Array.isArray(ST.duels) ? ST.duels : [], it = list.filter(function (x) { return x.c === code; })[0];
    if (!it) { it = { c: code, t: Date.now() }; list.unshift(it); }
    Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
    if (list.length > 10) list.length = 10;
    if (EV.save) EV.save();
  }
  /* ---- the last 20 finished matches, kept on this device only (EV.ST.duelLog), so a review can be opened again with no server call.
     One entry: { c code, t when, mode, rated, ref, title, nm (the other player's first name), w ("w" | "l" | "t"), me, th (points), n, tb,
     myMs, thMs, why, eb, ea, de (rating before, after, change), sb, sa (subject rating), added (my misses were put in Mistakes),
     qs: [ { q, a, sub, ref, i, sd (sudden death), m (my mark), o (their mark), s (what I typed), mt, ot (milliseconds each took) } ] }.
     It never holds anything the other player typed: that text never reaches this device. ---- */
  function logList() { return (Array.isArray(ST.duelLog) ? ST.duelLog : []).filter(function (x) { return x && CODE_RE.test(x.c || "") && Array.isArray(x.qs); }); }
  function logFind(code) { return logList().filter(function (x) { return x.c === code; })[0] || null; }
  function logSave(rec) {
    var list = logList(), old = list.filter(function (x) { return x.c === rec.c; })[0];
    if (old) {       /* the same match seen again (the page was opened a second time): keep the date, the "added" mark and what I typed */
      rec.t = old.t || rec.t; rec.added = old.added || rec.added;
      rec.qs.forEach(function (q, k) { var o = old.qs[k]; if (q.s == null && o && typeof o.s === "string") q.s = o.s; });
      list = list.filter(function (x) { return x !== old; });
    }
    list.unshift(rec); list.sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    if (list.length > LOG_MAX) list.length = LOG_MAX;
    ST.duelLog = list; if (EV.save) EV.save();
    return rec;
  }
  function clip(t, n) { t = String(t == null ? "" : t); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function numOrNull(x) { return x === undefined || x === null || isNaN(Number(x)) ? null : Number(x); }
  function buildRec(s, why) {
    var qs = qsOf(s) || [], mine = said(s.code), me = s.me || {}, th = s.them, tb = Number(s.tiebreak) || 0, n = Number(s.n) || qs.length, e = myElo(s), picks = s.picks || [];
    return {
      c: s.code, t: Date.now(), mode: isRandom(s) ? s.mode : "friend", rated: !!s.rated, ref: s.mode === "general" ? "general" : s.ref, title: titleOf(s),
      nm: th ? String(th.name || "") : "", w: s.winner === "me" ? "w" : s.winner === "tie" ? "t" : "l", me: Number(me.score) || 0, th: th ? Number(th.score) || 0 : null,
      n: n, tb: tb, myMs: me.done ? Number(me.ms) || 0 : null, thMs: th && th.done ? Number(th.ms) || 0 : null, why: clip(why, 200),
      eb: e ? numOrNull(e.before) : null, ea: e ? numOrNull(e.after) : null, de: e ? Number(e.delta) || 0 : null, sb: e ? numOrNull(e.scope_before) : null, sa: e ? numOrNull(e.scope_after) : null, added: 0,
      qs: qs.map(function (q, k) {
        var pk = picks[k], gen = pk && typeof pk === "object";
        return { q: clip(q.q, 500), a: clip(q.a, 800), sub: q.sub || "", ref: gen ? pk.ref : s.ref, i: gen ? pk.i : pk, sd: tb && k >= n - tb ? 1 : 0,
          m: numOrNull((me.marks || [])[k]), o: th ? numOrNull((th.marks || [])[k]) : null, s: numOrNull((me.marks || [])[k]) !== null && typeof mine[k] === "string" ? clip(mine[k], 400) : null,
          mt: numOrNull((me.q_ms || [])[k]), ot: th ? numOrNull((th.q_ms || [])[k]) : null };
      })
    };
  }
  function said(code) { try { var a = JSON.parse(sessionStorage.getItem("ev_duel_said_" + code) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveSaid(code, a) { try { sessionStorage.setItem("ev_duel_said_" + code, JSON.stringify(a)); } catch (e) { } }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    "a.btn.duStart{min-height:40px}.duPage .btn{white-space:normal;text-align:center;line-height:1.25}.duPage .btn.sm{min-height:40px}" +
    ".duPage .field input,.duPage .field select{min-height:44px}.duNote{font-size:.84rem;color:var(--dim);line-height:1.55;margin:0}" +
    ".duMsg{font-size:.88rem;min-height:1.3em;margin:0}.duMsg.duBad{color:var(--bad)}" +
    ".duWho{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;padding:12px 14px;border-radius:12px;border:1px solid var(--rim);min-height:52px}.duWho.duMe{border-color:var(--goldline);background:var(--goldsoft)}.duWho small{display:block;color:var(--dim);font-size:.78rem}" +
    ".duLinkRow{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:end}@media(max-width:560px){.duLinkRow{grid-template-columns:1fr 1fr}.duLinkRow .field{grid-column:1/-1}}" +
    ".duHow{margin:0;padding-left:1.2em;color:var(--dim);font-size:.86rem;line-height:1.6}" +
    ".duScore{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:12px 14px;border-radius:12px;border:1px solid var(--rim)}.duScore.duWin{border-color:var(--goldline);background:var(--goldsoft)}.duScore .duPts{font-family:var(--display);font-weight:800;font-size:1.5rem}" +
    ".duRev{display:grid;gap:6px;padding:12px 14px;border-radius:12px;border:1px solid var(--rim);font-size:.9rem;line-height:1.5;overflow-wrap:anywhere;min-width:0}.duRev p{margin:0}.duRev .duPills{display:flex;gap:6px;flex-wrap:wrap}.duRev .duMine{color:var(--dim)}" +
    ".duRec{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--rim);min-height:52px}.duRec small{display:block;color:var(--dim);font-size:.78rem}" +
    "body.duOpen{overflow:hidden}body.duOpen #voiceAsk,body.duOpen #voiceFloat,body.duOpen #voiceBubble{display:none!important}" +
    "#duRoot:focus{outline:none}#duRoot{position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;z-index:9990;background:var(--void);color:var(--ivory);display:flex;flex-direction:column;font-family:var(--body)}" +
    ".duTop{padding:10px 14px;border-bottom:1px solid var(--rim2);background:var(--deck)}.duTopIn{max-width:720px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}" +
    ".duHead{display:flex;align-items:center;gap:10px}.duHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.92rem}" +
    ".duHead button{font:inherit;font-size:.84rem;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);cursor:pointer}" +
    ".duHead .duOppBtn{max-width:9.5em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 12px;border-color:var(--tealline);color:var(--teal)}.duHead .pill{flex:none}@media(max-width:420px){.duHead{gap:6px}.duHead button{padding:0 11px}}" +
    ".duRow{display:grid;grid-template-columns:minmax(0,5.6em) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:.82rem}.duRow .duNm{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.duRow.duMe .duNm{color:var(--gold)}.duRow .duPt{font-variant-numeric:tabular-nums;color:var(--dim);white-space:nowrap}.duRow .duPt b{color:var(--ivory)}" +
    ".duRow.duRk{grid-template-columns:minmax(0,8.2em) minmax(0,1fr) auto}.duRow .duEl{font-weight:600;color:var(--dim);font-variant-numeric:tabular-nums;margin-left:4px}" +
    ".duSeg{display:flex;gap:3px}.duSeg i{flex:1;height:12px;border-radius:4px;background:var(--deck3);border:1px solid transparent}.duSeg i.duG{background:var(--ok)}.duSeg i.duP{background:var(--gold)}.duSeg i.duM{background:var(--bad)}.duSeg i.duCur{border-color:var(--ivory)}.duSeg i.duTb{border-style:dashed;border-color:var(--goldline)}" +
    ".duAway{margin:0;font-size:.8rem;color:var(--warn)}" +
    ".duMain{flex:1;min-height:0;overflow:auto;padding:16px 14px;display:flex;justify-content:center}.duIn{width:100%;max-width:720px;display:grid;gap:12px;align-content:start}" +
    ".duHud{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.84rem;color:var(--dim)}.duHud b{color:var(--gold)}.duHud .duSecs{font-variant-numeric:tabular-nums;font-weight:700;color:var(--ivory)}.duHud .duSecs.duLow{color:var(--bad)}" +
    ".duTime{height:8px;border-radius:99px;background:var(--deck3);overflow:hidden}.duTime i{display:block;height:100%;width:100%;border-radius:99px;background:var(--teal)}.duTime.duLow i{background:var(--bad)}" +
    ".duCard{background:var(--deck2);border:1px solid var(--rim2);border-radius:16px;padding:16px}.duTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold);margin:0 0 6px}.duQ{font-size:1.2rem;line-height:1.45;margin:0;overflow-wrap:anywhere}" +
    ".duLast{margin:0;font-size:.86rem;font-weight:600}.duLast.duG{color:var(--ok)}.duLast.duP{color:var(--gold)}.duLast.duM{color:var(--bad)}" +
    ".duFoot{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--rim2);background:var(--deck)}.duFootIn{max-width:720px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end}" +
    "#duA{width:100%;box-sizing:border-box;min-height:52px;max-height:120px;font:500 16px/1.4 var(--body);padding:12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);resize:none}#duA:focus{outline:2px solid var(--gold);outline-offset:1px}" +
    ".duCount{display:grid;gap:10px;justify-items:center;text-align:center;align-content:center;min-height:50vh}.duCount .duNum{font-family:var(--display);font-weight:800;font-size:clamp(4.5rem,24vw,9rem);line-height:1;color:var(--gold)}.duCount p{margin:0;color:var(--dim)}" +
    ".duBig{font-family:var(--display);font-weight:800;font-size:2.6rem;line-height:1}" +
    /* profile chips, the Ranked / Not ranked switch, the general subject buttons, the queue page, the rating card */
    ".duChip{display:flex;align-items:center;gap:10px;min-height:52px;min-width:0;padding:8px 12px;border-radius:14px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:inherit;text-align:left}button.duChip{cursor:pointer}button.duChip:hover{border-color:var(--tealline)}button.duChip:focus-visible,.duOppBtn:focus-visible,.duSub:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    ".duChip.duMe{border-color:var(--goldline);background:var(--goldsoft)}.duAv{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-family:var(--display);font-weight:800;background:var(--deck3);color:var(--teal)}.duChip.duMe .duAv{color:var(--gold)}" +
    ".duChT{display:grid;min-width:0}.duChT b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.duChT small{color:var(--dim);font-size:.76rem;line-height:1.35}" +
    ".duVs{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center;width:100%;max-width:560px}.duVsX{font-family:var(--display);font-weight:800;color:var(--dim)}@media(max-width:480px){.duVs{grid-template-columns:minmax(0,1fr)}.duVsX{justify-self:center}}" +
    ".duSw{display:grid;grid-template-columns:1fr 1fr;gap:8px;border:0;padding:0;margin:0;min-width:0}.duSw legend{font-size:.74rem;color:var(--dim);padding:0;margin:0 0 5px}" +
    ".duSwO{position:relative;display:grid;gap:2px;align-content:center;min-height:56px;padding:8px 12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);cursor:pointer;font-size:.86rem;line-height:1.3}.duSwO small{color:var(--dim);font-size:.76rem}" +
    ".duSwO input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}.duSwO.on{border-color:var(--goldline);background:var(--goldsoft)}.duSwO.on.duFun{border-color:var(--tealline);background:var(--tealsoft)}.duSwO:focus-within{outline:2px solid var(--gold);outline-offset:2px}" +
    ".duSubs{display:flex;flex-wrap:wrap;gap:8px}.duSub{font:inherit;font-size:.84rem;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck2);color:var(--dim);cursor:pointer;text-align:left}.duSub.on{border-color:var(--goldline);background:var(--goldsoft);color:var(--ivory)}" +
    ".duMeBar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:12px 14px;border-radius:14px;border:1px solid var(--rim2);background:var(--deck2);margin-bottom:14px}.duMeBar .duMeN{font-family:var(--display);font-weight:800;font-size:1.6rem;line-height:1;color:var(--gold)}.duMeBar .duMeT{flex:1;min-width:160px;font-size:.86rem;color:var(--dim)}" +
    ".duFr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;border:1px solid var(--rim);min-height:52px}.duFr small{display:block;color:var(--dim);font-size:.78rem}.duH4{margin:6px 0 0;font-size:.92rem}" +
    ".duQueue{justify-items:center;text-align:center}.duRadar{position:relative;width:120px;height:120px;display:grid;place-items:center;font-size:2rem}.duRadar i{position:absolute;inset:0;border-radius:50%;border:2px solid var(--goldline);opacity:0;animation:duPing 2.4s ease-out infinite}.duRadar i:nth-child(2){animation-delay:.8s}.duRadar i:nth-child(3){animation-delay:1.6s}" +
    "@keyframes duPing{0%{transform:scale(.25);opacity:.9}100%{transform:scale(1);opacity:0}}@media(prefers-reduced-motion:reduce){.duRadar i{animation:none;opacity:.35}.duRadar i:nth-child(2){inset:18px}.duRadar i:nth-child(3){inset:36px}}" +
    ".duQSay{margin:0;font-size:1.05rem;font-weight:600}.duQTime{margin:0;color:var(--dim);font-variant-numeric:tabular-nums}.duQTime b{color:var(--ivory)}.duNudge{display:grid;gap:10px;justify-items:center;padding:12px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft);width:100%;box-sizing:border-box}.duNudge p{margin:0}" +
    ".duElo{display:grid;gap:6px;padding:12px 14px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft)}.duElo.duFun{border-color:var(--tealline);background:var(--tealsoft)}.duEloNums{display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-family:var(--display);font-weight:800;font-size:1.5rem}.duEloNums .duWas{color:var(--dim);font-weight:600}.duElo p{margin:0;font-size:.86rem}" +
    ".duTieTag{font-size:.74rem;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)!important;font-weight:700}" +
    /* add a friend during a duel: one small control beside the live bar, and a short line that fades */
    ".duBarRow{display:flex;align-items:center;gap:10px;min-width:0}.duBarRow #duBar{flex:1;min-width:0}#duFr{flex:none;display:flex;align-items:center}#duFr:empty{display:none}" +
    ".duFrBtn{font:inherit;font-size:.78rem;font-weight:700;line-height:1.2;min-height:40px;min-width:44px;padding:4px 12px;border-radius:12px;border:1px solid var(--tealline);background:var(--tealsoft);color:var(--teal);cursor:pointer;text-align:center}" +
    ".duFrBtn:focus-visible{outline:2px solid var(--gold);outline-offset:2px}.duFrBtn.duFrAcc{border-color:var(--goldline);background:var(--goldsoft);color:var(--gold)}.duFrBtn.duFrOff{border-color:var(--rim2);background:transparent;color:#a9b0b8}.duFrBtn[disabled]{cursor:default}" +
    ".duFrSt{display:inline-block;font-size:.76rem;font-weight:700;line-height:1.25;color:var(--ok);text-align:center}@media(max-width:480px){.duFrBtn{max-width:5.4em;padding:4px 8px}.duFrSt{max-width:5.4em}}" +
    ".duFrMsg{margin:0;font-size:.8rem;line-height:1.35;color:var(--ok);transition:opacity .7s}.duFrMsg:empty{display:none}.duNet{margin:0;font-size:.8rem;line-height:1.35;color:var(--warn)}.duNet:empty{display:none}.duFrMsg.duBad{color:var(--warn)}.duFrMsg.duOut{opacity:0}@media(prefers-reduced-motion:reduce){.duFrMsg{transition:none}}" +
    ".btn.duCapped{border-color:var(--rim2);background:transparent;color:#a9b0b8}.duChT .pfPres{margin-top:2px;font-size:.76rem}" +
    /* the review of a match */
    ".duRevSum{margin:0;font-size:1rem;line-height:1.5;font-weight:600}.duRev .duFast{color:#b9c0c8;font-size:.84rem}.duRev .duSd{color:var(--gold);font-weight:700}.duRev .row{margin-top:2px}" +
    ".duRecList{display:grid;gap:8px}" +
    ".duFootBtns{display:grid;gap:8px}.duFootBtns .btn{min-height:42px;justify-content:center;white-space:nowrap}" +
    ".duOpts{display:grid;gap:8px}.duOpts p{margin:0;font-size:.86rem;color:var(--dim)}" +
    ".duOpt{display:flex;gap:10px;align-items:flex-start;text-align:left;min-height:48px;padding:10px 12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:inherit;line-height:1.4;cursor:pointer}.duOpt:hover{border-color:var(--goldline)}.duOpt:focus-visible{outline:2px solid var(--gold);outline-offset:2px}.duOpt span{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--rim2);font-size:.8rem}.duOpt b{font-weight:500;overflow-wrap:anywhere;min-width:0}";
  function css() { if (document.getElementById("duStyle")) return; var st = document.createElement("style"); st.id = "duStyle"; st.textContent = CSS; document.head.appendChild(st); }
  css();

  /* ------------------------------------------------------------------ profile chips ------------------------------------------------------------------ */
  function played(n) { n = Number(n) || 0; return n === 1 ? "1 ranked duel" : n + " ranked duels"; }
  /* the other player's online status as a mark and a word (drawn by friends.js); "" when there is none to show */
  function presHTML(status) {
    var P = EV.profile; if (!status || !P || typeof P.presenceHTML !== "function") return "";
    try { return P.presenceHTML({ status: status }, {}) || ""; } catch (e) { return ""; }
  }
  function chipHTML(c, isMe, status) {
    if (!c || !HANDLE_RE.test(c.handle || "")) return "";
    var lv = c.xp != null && EV.level ? " · Level " + EV.level(Number(c.xp) || 0) : "";
    var inner = '<span class="duAv" aria-hidden="true">' + esc(String(c.name || "S").charAt(0).toUpperCase()) + '</span><span class="duChT"><b>' + esc(c.name || "Student") + (isMe ? " (you)" : "") +
      "</b><small>Rating " + (Number(c.elo) || 1000) + lv + "</small><small>" + played(c.games) + (c.rank ? " · #" + Number(c.rank) : "") + "</small>" + (isMe ? "" : presHTML(status)) + "</span>";
    return canProfile() ? '<button type="button" class="duChip' + (isMe ? " duMe" : "") + '" data-prof="' + esc(c.handle) + '" aria-label="See the profile of ' + esc(c.name || "this player") + '">' + inner + "</button>"
      : '<div class="duChip' + (isMe ? " duMe" : "") + '">' + inner + "</div>";
  }
  /* the newest card of each player in this duel (the server sends the small form while questions run, so the bigger one is kept) */
  function keepCards(d, s) {
    [s.me, s.them].forEach(function (p) {
      var c = p && p.card; if (!c || !HANDLE_RE.test(c.handle || "")) return;
      var old = d.cards[c.handle] || {}, k; for (k in c) if (c[k] != null || old[k] == null) old[k] = c[k];
      d.cards[c.handle] = old; p.card = old;
    });
  }
  function vsHTML(s) {
    /* in a countdown the other player is in THIS duel: "In a duel" would say nothing new, so it reads "Online".
       A player who has hidden their status ("offline") gets no mark here: they are plainly present. */
    var st = s.them && s.them.status, shown = st === "duel" ? "online" : st === "offline" ? "" : st;
    var a = chipHTML(s.me && s.me.card, true), b = chipHTML(s.them && s.them.card, false, shown);
    return a && b ? '<div class="duVs">' + a + '<span class="duVsX" aria-hidden="true">VS</span>' + b + "</div>" : "";
  }

  /* ------------------------------------------------------------------ #duel: start a duel ------------------------------------------------------------------ */
  var NOXP = '<p class="duNote">Duels are a friendly game between friends. They do not give XP.</p>';
  function noXp(s) {
    if (!isRandom(s)) return NOXP;
    return s.rated ? '<p class="duNote">Ranked duels change your duel rating. They do not give XP.</p>' : '<p class="duNote">Not-ranked duels are just for fun. They do not give XP.</p>';
  }
  function howHTML() {
    return '<ul class="duHow"><li>You both get the same questions at the same time.</li><li>Type each answer and press Enter. You have ' + QSECS + ' seconds for each question.</li>' +
      '<li>EduVerse checks the key words, so write the important facts.</li><li>Stuck? Press <b>Show options</b> and pick one of four. A right pick counts as half a point.</li>' +
      '<li>Most points wins. If the points are equal, the faster player wins.</li><li>If a player leaves, or is gone for 40 seconds, the other player wins straight away.</li></ul>';
  }
  function howRandomHTML() {
    return '<ul class="duHow"><li>EduVerse finds you another student and chooses ' + RK_N + ' questions from the easier three levels.</li>' +
      "<li>Equal points at the end? You both get one more question (sudden death), up to 3 times.</li>" +
      "<li><b>Ranked</b> changes your duel rating. Everyone starts at 1000; beating a stronger player gives more points. Leaving a ranked duel counts as a loss.</li>" +
      "<li><b>Not ranked</b> is the same game just for fun: your rating does not change.</li>" +
      "<li>Duels with a friend are never ranked.</li>" +
      "<li><b>Fair play:</b> after a ranked duel you rest for 2 minutes, and you can play up to 15 ranked duels in 24 hours. Not-ranked duels and duels with a friend have no rest.</li></ul>";
  }
  /* "Recent matches": the finished matches kept on this device (each opens its review again), and duels that are still open */
  function recentHTML() {
    var log = logList(), inLog = {}, rows = [];
    log.forEach(function (x) { inLog[x.c] = 1; rows.push({ c: x.c, t: x.t, r: x.ref, n: x.n, w: x.w, me: x.me, th: x.th == null ? 0 : x.th, nm: x.nm, rk: x.mode === "friend" ? 0 : x.rated ? 1 : 2, de: x.de, log: true }); });
    (Array.isArray(ST.duels) ? ST.duels : []).forEach(function (x) { if (x && CODE_RE.test(x.c || "") && !inLog[x.c]) rows.push(x); });
    rows.sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    if (!rows.length) return '<p class="duNote">Your matches on this device will show here.</p>';
    return '<div class="duRecList" id="duRecList">' + rows.slice(0, LOG_MAX + 4).map(function (x) {
      var nm = nameOfRef(x.r), age = Date.now() - (x.t || 0), line;
      if (x.w) line = (x.w === "w" ? "You won" : x.w === "l" ? "You lost" : "A tie") + " · " + pts(x.me) + " to " + pts(x.th) + (x.nm ? " against " + esc(x.nm) : "");
      else line = age < 30 * 60000 ? "Not finished yet" : "Not finished";
      if (x.rk === 1) line += " · Ranked" + (x.w && typeof x.de === "number" ? " (" + (x.de > 0 ? "+" : "") + x.de + ")" : "");
      else if (x.rk === 2) line += " · Not ranked";
      var open = !x.log && ((x.w && age < 24 * 3600000) || (!x.w && age < 30 * 60000));
      return '<div class="duRec"><div><b>' + esc(nm) + '</b><small>' + line + " · " + (x.n || 7) + " questions · " + esc(new Date(x.t || Date.now()).toLocaleDateString(undefined, { day: "numeric", month: "short" })) + "</small></div>" +
        (x.log ? '<a class="btn sm" href="#duel-review-' + esc(x.c) + '" data-review="' + esc(x.c) + '" aria-label="Review the ' + esc(nm) + " match" + (x.nm ? " against " + esc(x.nm) : "") + '">Review</a>'
          : open ? '<a class="btn sm" href="#duel-' + esc(x.c) + '" aria-label="Open the ' + esc(nm) + ' duel">Open</a>' : "") + "</div>";
    }).join("") + "</div>";
  }
  function switchHTML(name) {
    var r = ratedPref();
    function opt(val, on, cls, big, small) {
      return '<label class="duSwO' + cls + (on ? " on" : "") + '"><input type="radio" name="' + name + '" value="' + val + '"' + (on ? " checked" : "") + '><span><b>' + big + "</b></span><small>" + small + "</small></label>";
    }
    return '<fieldset class="duSw" data-sw><legend>Ranked or just for fun?</legend>' + opt("1", r, "", "🏆 Ranked", "changes your rating") + opt("0", !r, " duFun", "🎈 Not ranked", "just for fun") + "</fieldset>";
  }
  function meBarHTML() {
    var c = ME.card; if (!c || !HANDLE_RE.test(c.handle || "")) return "";
    var g = Number(c.games) || 0;
    return '<div class="duMeBar"><div><div class="small muted">Your duel rating</div><div class="duMeN">' + (Number(c.elo) || 1000) + '</div></div><div class="duMeT">' +
      (g ? (c.rank ? "Position #" + Number(c.rank) + (Number(c.rank_total) > 0 ? " of " + Number(c.rank_total) : "") + " · " : "") + played(g) + " · " + (Number(c.wins) || 0) + " won · " + (Number(c.losses) || 0) + " lost · " + (Number(c.draws) || 0) + " drawn"
        : "Everyone starts at 1000. Play a ranked duel to get your place on the duel leaderboard.") +
      '</div><a class="btn sm" href="#ranks">Leaderboards</a></div>';
  }
  function loadMe(force) {
    if (ME.busy || (!force && ME.at && Date.now() - ME.at < 20000)) return;
    ME.busy = true;
    rpc("eduverse_profile_card", {}).then(function (c) { ME.busy = false; ME.at = Date.now(); ME.setup = false; ME.card = c && c.handle ? c : null; paintMe(); },
      function (e) { ME.busy = false; ME.at = Date.now(); if (e.setup) { ME.setup = true; ME.card = null; } paintMe(); });
  }
  function paintMe() {
    if (!EV.route || EV.route.name !== "duel") return;
    var box = document.getElementById("duMe"); if (box) box.innerHTML = meBarHTML();
    var warn = document.getElementById("duRkSetup"); if (warn) warn.hidden = !ME.setup;
  }
  /* the friends list (friends.js keeps it; if that has nothing yet, the server is asked once) */
  function friendsList() {
    if (!EV.friends) return Promise.resolve(null);
    var got = null; try { got = typeof EV.friends.list === "function" ? EV.friends.list() : null; } catch (e) { got = null; }
    return Promise.resolve(got).then(function (r) {
      var a = Array.isArray(r) ? r : r && Array.isArray(r.friends) ? r.friends : null;
      if (a && a.length) return a;
      return rpc("eduverse_friends", {}).then(function (x) { return x && Array.isArray(x.friends) ? x.friends : []; });
    }).then(function (a) { return a.filter(function (f) { return f && HANDLE_RE.test(f.handle || ""); }); }, function () { return []; });
  }
  function friendRowsHTML(list, attr, word) {
    return list.slice(0, 10).map(function (f) {
      return '<div class="duFr"><div><b>' + esc(f.name || "Student") + "</b><small>Rating " + (Number(f.elo) || 1000) + " · " + played(f.games) + "</small></div>" +
        '<button class="btn teal sm" type="button" ' + attr + '="' + esc(f.handle) + '" data-nm="' + esc(f.name || "Student") + '" aria-label="' + word + " " + esc(f.name || "this friend") + '">' + word + "</button></div>";
    }).join("");
  }
  /* makes a friend duel lobby and gives its code; the page does not change */
  function friendDuel(ref, n) {
    var o = EV.BYREF[ref]; n = COUNTS.indexOf(Number(n)) >= 0 ? Number(n) : 7;
    if (!o || EV.cardsFor(o).length < 12) return Promise.reject(new Error("Choose a subject that has flashcards."));
    var ch = pickQs(o, n);
    return rpc("eduverse_duel_create", { p_ref: o.ref, p_picks: ch.picks, p_deck: ch.deck, p_title: subjName(o) }).then(function (code) {
      if (!CODE_RE.test(String(code || ""))) throw new Error("Something went wrong. Please try again.");
      remember(code, { r: o.ref, n: n, t: Date.now() }); return code;
    });
  }
  var SETUP_MSG = "Duels are almost ready. The database step has not been finished yet. Please check back soon.";

  V.duel = function (el) {
    stop(); qStop();
    var list = decks(), rk = rankable();
    if (!NEW.ref && list.length) { var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(function (o) { return o && list.indexOf(o) >= 0; })[0]; NEW.ref = (rec || list[0]).ref; }
    var h = '<div class="in page duPage"><div class="pageHead"><span class="eyebrow"><b>Play another student</b></span><h1>1v1 duel</h1><p class="sub">Race another student through the same flashcard questions at the same time. Play a random opponent, ranked or just for fun, or challenge a friend.</p></div>';
    if (!LV.hasSession()) { el.innerHTML = h + '<div class="empty"><b>Sign in to play a duel</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>'; return; }
    var gen = genRefs();
    function opts(arr, sel) { return arr.map(function (o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === sel ? " selected" : "") + ">" + esc(subjName(o)) + "</option>"; }).join(""); }
    h += '<div id="duMe">' + meBarHTML() + "</div>" +
      '<p class="duMsg duBad" id="duRkSetup"' + (ME.setup ? "" : " hidden") + '>Duels against a random opponent are almost ready. Duels with a friend already work.</p>' +
      '<div class="grid g2">' +
      /* 1. random opponent */
      '<div class="card stack" id="duGenCard"><h3>🌍 Random opponent</h3><p class="duNote">Pick 1 to 8 subjects (tap one to tick or untick it). You play someone who shares at least one. ' + RK_N + " questions, " + QSECS + " seconds each. Other students will see your first name and rating.</p>" +
      (rk.length ? '<div class="duSubs" id="duGenSubs" role="group" aria-label="Subjects for a general duel">' + gen.map(function (r) { return '<button type="button" class="duSub on" aria-pressed="true" data-gen="' + esc(r) + '">✓ ' + esc(subjName(EV.BYREF[r])) + "</button>"; }).join("") + "</div>" +
        '<label class="field" for="duGenAdd">Add a subject<select id="duGenAdd"><option value="">Choose a subject…</option>' + opts(rk.filter(function (o) { return gen.indexOf(o.ref) < 0; }), "") + "</select></label>" + switchHTML("duGenKind") +
        '<div class="row"><button class="btn gold" type="button" id="duGenGo">Find an opponent</button></div><p class="duMsg" id="duGenMsg" role="status" aria-live="polite"></p>' : '<p class="duNote">The flashcards are still loading. Please try again in a moment.</p>') +
      "</div>" +
      /* 2. challenge a friend */
      '<div class="card stack" id="duFrCard"><h3>🤝 Challenge a friend</h3><p class="duNote">Never ranked. Make a duel and send the link' + (EV.friends ? ", or challenge a friend from your list" : "") + ".</p>" +
      '<label class="field" for="duRef">Subject<select id="duRef">' + opts(list, NEW.ref) + "</select></label>" +
      '<label class="field" for="duN">Questions<select id="duN">' + COUNTS.map(function (n) { return '<option value="' + n + '"' + (n === NEW.n ? " selected" : "") + ">" + n + " questions</option>"; }).join("") + "</select></label>" +
      '<div class="row"><button class="btn gold" type="button" id="duCreate">Make my duel link</button></div><p class="duMsg" id="duNewMsg" role="status" aria-live="polite"></p>' +
      (EV.friends ? '<div id="duFriends" class="stack"></div>' : "") + "</div>" +
      '<div class="card stack"><h3>Join with a code</h3><p class="duNote">Did a friend send you a 6-character duel code? Type it here. A duel link opens the duel by itself.</p>' +
      '<label class="field" for="duCode">Duel code<input id="duCode" maxlength="6" placeholder="ABC234" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"></label>' +
      '<div class="row"><button class="btn teal" type="button" id="duJoinCode">Open the duel</button></div><p class="duMsg" id="duCodeMsg" role="status" aria-live="polite"></p></div></div>' +
      '<div class="card stack" style="margin-top:14px"><h3>How a duel works</h3>' + howHTML() + '<h4 class="duH4">Random opponents</h4>' + howRandomHTML() + NOXP + "</div>" +
      '<div class="card stack" style="margin-top:14px" id="duRecent"><h3>Recent matches</h3><p class="duNote">My recent duels are kept on this device only, the last ' + LOG_MAX + ". Tap Review to see the questions and answers of a match again.</p>" + recentHTML() + "</div></div>";
    el.innerHTML = h;
    var page = el.firstChild;
    function msg(id, t, bad) { var m = $(id, page); if (m) { m.textContent = t; m.className = "duMsg" + (bad ? " duBad" : ""); } }
    function openCode() {
      var c = $("#duCode", page).value.trim().toUpperCase();
      if (!CODE_RE.test(c)) { msg("#duCodeMsg", "A duel code has 6 letters and numbers. Check it and try again.", true); return; }
      EV.go("duel-" + c);
    }
    function paintSwitches() {
      var r = ratedPref();
      [].forEach.call(page.querySelectorAll("[data-sw] input"), function (i) { var on = (i.value === "1") === r; i.checked = on; i.parentNode.classList.toggle("on", on); });
    }
    function genNow() { return [].map.call(page.querySelectorAll("#duGenSubs .duSub.on"), function (b) { return b.getAttribute("data-gen"); }); }
    function saveGen() { ST.duelGen = genNow(); if (EV.save) EV.save(); }
    page.addEventListener("change", function (e) {
      var t = e.target;
      if (t.id === "duRef") NEW.ref = t.value;
      if (t.id === "duN") NEW.n = +t.value;
      if (t.name === "duGenKind") { ST.duelRated = t.value === "1"; if (EV.save) EV.save(); paintSwitches(); }
      if (t.id === "duGenAdd" && t.value) {
        var box = $("#duGenSubs", page), ref = t.value, o = EV.BYREF[ref];
        if (genNow().length >= 8) { msg("#duGenMsg", "A general duel can have up to 8 subjects. Take one off to add another.", true); t.value = ""; return; }
        if (o && box) {
          var old = box.querySelector('[data-gen="' + ref.replace(/"/g, "") + '"]');
          if (old) { old.classList.add("on"); old.setAttribute("aria-pressed", "true"); old.textContent = "✓ " + subjName(o); }
          else box.insertAdjacentHTML("beforeend", '<button type="button" class="duSub on" aria-pressed="true" data-gen="' + esc(ref) + '">✓ ' + esc(subjName(o)) + "</button>");
          var op = t.querySelector('option[value="' + ref.replace(/"/g, "") + '"]'); if (op) op.remove();
          msg("#duGenMsg", subjName(o) + " added."); saveGen();
        }
        t.value = "";
      }
    });
    page.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "duCode") { e.preventDefault(); openCode(); } });
    page.addEventListener("click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-prof]"))) { openProfile(b.getAttribute("data-prof")); return; }
      if (t.closest("#duJoinCode")) { openCode(); return; }
      if ((b = t.closest(".duSub"))) {
        var on = !b.classList.contains("on"), o2 = EV.BYREF[b.getAttribute("data-gen")];
        if (on && genNow().length >= 8) { msg("#duGenMsg", "A general duel can have up to 8 subjects. Take one off to add another.", true); return; }
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = (on ? "✓ " : "+ ") + subjName(o2);
        msg("#duGenMsg", genNow().length ? "" : "Choose at least one subject.", !genNow().length); saveGen(); return;
      }
      if (t.closest("#duGenGo")) {
        var refs = genNow(); if (!refs.length) { msg("#duGenMsg", "Choose at least one subject.", true); return; }
        saveGen(); ranked("general", refs, ratedPref()); return;
      }
      if ((b = t.closest("[data-chal]"))) {
        if (NEW.busy) return;
        var hd = b.getAttribute("data-chal"), nm = b.getAttribute("data-nm") || "your friend";
        NEW.ref = $("#duRef", page).value; NEW.n = +$("#duN", page).value; NEW.busy = true; b.disabled = true; msg("#duNewMsg", "Making a duel for you and " + nm + "…");
        friendDuel(NEW.ref, NEW.n).then(function (code) {
          return rpc("eduverse_friend_challenge", { p_handle: hd, p_code: code }).then(function () { INVITED[code] = nm; }, function (er) {
            NOTE[code] = er.setup ? "The invitation could not be sent yet. Send the link instead." : (er.message || "The invitation could not be sent.") + " You can still send the link.";
          }).then(function () { NEW.busy = false; EV.go("duel-" + code); });
        }, function (er) { NEW.busy = false; b.disabled = false; msg("#duNewMsg", er.setup ? SETUP_MSG : er.message, true); });
        return;
      }
      if (!t.closest("#duCreate") || NEW.busy) return;
      var o = EV.BYREF[$("#duRef", page).value]; if (!o) return;
      NEW.ref = o.ref; NEW.n = +$("#duN", page).value;
      var btn = $("#duCreate", page); NEW.busy = true; btn.disabled = true; msg("#duNewMsg", "Making your duel…");
      friendDuel(o.ref, NEW.n).then(function (code) { NEW.busy = false; EV.go("duel-" + code); },
        function (er) { NEW.busy = false; btn.disabled = false; msg("#duNewMsg", er.setup ? SETUP_MSG : er.message, true); });
    });
    loadMe(false);
    if (EV.friends) friendsList().then(function (fl) {
      var box = document.getElementById("duFriends"); if (!box || !page.isConnected || !fl) return;
      box.innerHTML = '<h4 class="duH4">Your friends</h4>' + (fl.length ? '<p class="duNote">Choose the subject and questions above, then challenge a friend. They get the invitation on their screen.</p>' + friendRowsHTML(fl, "data-chal", "Challenge")
        : '<p class="duNote">You have no friends on EduVerse yet. Add some to challenge them here.</p><div class="row"><a class="btn sm" href="#friends" style="min-height:40px;display:inline-flex;align-items:center">🤝 Open the Friends page</a></div>');
    });
    if (FOCUS) { var f = $(FOCUS, page); FOCUS = ""; if (f) try { f.scrollIntoView({ block: "center" }); f.focus({ preventScroll: true }); } catch (e) { } }
  };

  /* ------------------------------------------------------------------ #duel-ranked: looking for a random opponent ------------------------------------------------------------------ */
  function ranked(mode, refs, rated) {
    /* refs: subject refs as plain strings (the {ref, ...} object form is accepted too); the deck sizes and easy card numbers are worked out here */
    var list = (Array.isArray(refs) ? refs : refs ? [refs] : []).map(function (r) { return r && typeof r === "object" ? r.ref : r; }).filter(function (r) { return typeof r === "string" && !!EV.BYREF[r]; });
    if (!list.length) list = genRefs();
    ASK = { mode: "general", refs: list.slice(0, 8), rated: rated !== false };
    ST.duelRated = ASK.rated; ST.duelLast = { mode: "general", refs: ASK.refs.slice(), rated: ASK.rated }; if (EV.save) EV.save();
    if (EV.route && EV.route.name === "duelq") EV.render(); else EV.go("duel-ranked");
  }
  function qAbout(q) {
    return (q.refs.length === 1 ? subjName(EV.BYREF[q.refs[0]]) : q.refs.length + " subjects") + " · " + RK_N + " questions · " + QSECS + " seconds each";
  }
  V.duelq = function (el) {
    stop();
    var ask = ASK || (RESUME && Date.now() - RESUME.at < 1500 ? RESUME : null); ASK = null; RESUME = null;
    if (Q) { var old = Q; Q = null; old.alive = false; clearTimeout(old.t); clearInterval(old.tick); }
    el.innerHTML = '<div class="in page duPage"><div id="dqBody"></div></div>';
    if (!LV.hasSession()) { $("#dqBody", el).innerHTML = '<div class="empty"><b>Sign in to play a duel</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div>'; return; }
    if (!ask) { setTimeout(function () { if (EV.route && EV.route.name === "duelq" && !Q) EV.go("duel"); }, 0); return; }
    var q = Q = { mode: ask.mode, refs: ask.refs, rated: ask.rated, el: el, alive: true, state: "search", t: 0, tick: 0, t0: ask.t0 || Date.now(), keepAt: ask.keepAt || Date.now(), fails: 0, busy: false, err: "", net: "", html: null };
    EV.cleanup = qStop;
    el.firstChild.addEventListener("click", function (e) {
      var t = e.target; if (q !== Q) return;
      if (t.closest("#dqCancel")) { EV.go("duel"); return; }
      if (t.closest("#dqFriend")) { FOCUS = "#duRef"; EV.go("duel"); return; }
      if (t.closest("#dqKeep")) { q.keepAt = Date.now(); q.html = null; paintQ(); var c = document.getElementById("dqCancel"); if (c) try { c.focus(); } catch (x) { } return; }
      if (t.closest("#dqAgree")) { q.keepAt = q.t0 = Date.now(); qJoin(true); return; }
      if (t.closest("#dqAgain")) { q.keepAt = q.t0 = Date.now(); q.fails = 0; qJoin(false); return; }
    });
    q.tick = setInterval(function () { qTick(q); }, 1000);
    qJoin(false);
  };
  function qStop() {
    var q = Q; if (!q) return; Q = null; q.alive = false; clearTimeout(q.t); clearInterval(q.tick);
    if (q.state !== "search") return;
    RESUME = { mode: q.mode, refs: q.refs, rated: q.rated, t0: q.t0, keepAt: q.keepAt, at: Date.now() };       /* the same page drawn again a moment later carries on */
    setTimeout(function () { if (!Q) rpc("eduverse_duel_queue_leave", {}).catch(function () { }); }, 400);
  }
  function qJoin(consent) {
    var q = Q; if (!q || !q.alive) return; clearTimeout(q.t);
    var refs = payload(q.refs);
    if (!refs.length) { q.state = "nodeck"; paintQ(); return; }
    q.state = "search"; q.err = ""; q.busy = true; paintQ();
    var body = { p_mode: q.mode, p_refs: refs, p_n: RK_N, p_rated: !!q.rated }; if (consent) body.p_consent = true;
    rpc("eduverse_duel_queue_join", body).then(function (r) {
      q.busy = false;
      if (q !== Q || !q.alive) {      /* the student left this page while the request was on its way */
        if (r && r.state === "matched" && CODE_RE.test(r.code || "") && !Q && !D) { EV.toast("An opponent was found just as you left."); EV.go("duel-" + r.code); }
        return;
      }
      q.fails = 0; qTake(r);
    }, function (e) {
      q.busy = false; if (q !== Q || !q.alive) return;
      var rest = /Arena rest.*?(\d+) seconds/.exec(e.message || "");     /* arena-limits.sql: a short break between ranked duels */
      if (e.setup) q.state = "setup"; else if (rest) { q.state = "rest"; q.until = Date.now() + Number(rest[1]) * 1000; } else { q.state = "error"; q.err = e.message || "Something went wrong"; }
      paintQ();
    });
  }
  function qTake(r) {
    var q = Q; if (!q) return;
    if (!r || !r.state) { q.state = "setup"; paintQ(); return; }
    if (r.state === "consent") { q.state = "consent"; paintQ(); var h = $("#dqBody h1", q.el); if (h) try { h.tabIndex = -1; h.style.outline = "none"; h.focus(); } catch (e) { } return; }
    if (r.state === "matched" && CODE_RE.test(r.code || "")) {
      q.state = "matched"; clearTimeout(q.t); clearInterval(q.tick);
      remember(r.code, { r: q.refs.length === 1 ? q.refs[0] : "general", n: RK_N, t: Date.now(), rk: q.rated ? 1 : 2 });
      EV.go("duel-" + r.code); return;
    }
    if (r.state === "none") { qJoin(false); return; }       /* dropped from the queue (a sleeping phone): join again */
    q.state = "search"; q.net = ""; paintQ();
    clearTimeout(q.t); q.t = setTimeout(qPoll, QPOLL);
  }
  function qPoll() {
    var q = Q; if (!q || !q.alive || q.state !== "search") return; clearTimeout(q.t);
    if (document.hidden || q.busy) return;        /* a hidden tab stops asking, so the server drops it from the queue; it joins again when shown */
    q.busy = true;
    rpc("eduverse_duel_queue_poll", {}).then(function (r) { q.busy = false; if (q !== Q || !q.alive || q.state !== "search") return; q.fails = 0; qTake(r); },
      function (e) {
        q.busy = false; if (q !== Q || !q.alive || q.state !== "search") return;
        if (e.setup) { q.state = "setup"; paintQ(); return; }
        q.fails++; q.net = "Connection problem. Trying again…"; paintQ(); q.t = setTimeout(qPoll, Math.min(8000, QPOLL * (1 + q.fails)));
      });
  }
  function qTick(q) {
    if (q === Q && q.alive && q.state === "rest") {
      var r = document.getElementById("dqRest");
      if (Date.now() >= q.until) { if (r && !r.hidden) paintQ(); }
      else if (r) r.textContent = mmss(q.until - Date.now());
      return;
    }
    if (q !== Q || !q.alive || q.state !== "search") return;
    var t = document.getElementById("dqTime"), txt = mmss(Date.now() - q.t0); if (t && t.textContent !== txt) t.textContent = txt;
    if (Date.now() - q.keepAt >= GIVEUP) {       /* five minutes without a tap: nobody should be matched with an empty chair */
      q.state = "stopped"; clearTimeout(q.t); rpc("eduverse_duel_queue_leave", {}).catch(function () { }); paintQ(); return;
    }
    if (Date.now() - q.keepAt >= NUDGE && !document.getElementById("dqNudge")) paintQ();
  }
  function qHead(h1, sub, rated) { return '<div class="pageHead"><span class="eyebrow"><b>Random opponent</b></span><h1>' + h1 + "</h1>" + (sub ? '<p class="sub">' + sub + "</p>" : "") + (rated === undefined ? "" : '<div class="row" id="dqKind">' + kindPill(rated) + '<span class="small muted">' + (rated ? "This duel changes your rating." : "Just for fun: your rating will not change.") + "</span></div>") + "</div>"; }
  function paintQ() {
    var q = Q; if (!q || !q.alive) return; var body = $("#dqBody", q.el); if (!body) return;
    var html, back = '<a class="btn ghost" href="#duel">Back</a>';
    if (q.state === "setup") html = qHead("Random opponent", "") + '<div class="empty"><b>Duels against a random opponent are almost ready</b><span>The database step has not been finished yet. Please check back soon. Duels with a friend already work.</span><a class="btn gold sm" href="#duel">Challenge a friend</a></div>';
    else if (q.state === "nodeck") html = qHead("Random opponent", "") + '<div class="empty"><b>Choose a subject first</b><span>We could not find flashcards for that choice on this device. Reload the page, or pick another subject.</span><a class="btn gold sm" href="#duel">Choose a subject</a></div>';
    else if (q.state === "error") html = qHead("We could not start the search", esc(qAbout(q)), q.rated) + '<div class="card stack"><p class="duMsg duBad" role="alert">' + esc(q.err) + '</p><div class="row"><button class="btn gold" type="button" id="dqAgain">Try again</button>' + back + "</div></div>";
    else if (q.state === "rest") { var open = Date.now() >= q.until; html = qHead(open ? "Ready for the next one" : "Arena rest", esc(qAbout(q)), q.rated) +
      '<div class="card stack" style="text-align:center;justify-items:center">' + (open ? '<p style="margin:0">Your rest is over.</p>' : '<p style="margin:0">A short break between ranked duels keeps the Arena fair.</p><p id="dqRest" role="timer" style="margin:0;font:800 2.6rem var(--display);color:var(--gold)">' + mmss(q.until - Date.now()) + "</p>") +
      '<div class="row">' + (open ? '<button class="btn gold" type="button" id="dqAgain">Find an opponent</button>' : "") + back + "</div></div>"; }
    else if (q.state === "consent") html = qHead("Before your first duel with a random opponent", esc(qAbout(q)), q.rated) +
      '<div class="card stack" id="dqConsent"><h3>Who sees what</h3><p style="margin:0">You will play a student you do not know. <b>Other students will see your first name and rating</b>, and your level and duel results.</p>' +
      '<p class="duNote">They never see your email, your surname or anything you type. You only need to agree once. Duels with a friend work without this.</p>' +
      '<div class="row"><button class="btn gold" type="button" id="dqAgree">I agree, find me an opponent</button><a class="btn ghost" href="#duel">Not now</a></div></div>';
    else if (q.state === "stopped") html = qHead("The search has stopped", esc(qAbout(q)), q.rated) +
      '<div class="card stack"><p style="margin:0">Nobody was free for five minutes, so we stopped looking. Most students play after school and in the evening.</p>' +
      '<div class="row"><button class="btn gold" type="button" id="dqAgain">Search again</button><button class="btn" type="button" id="dqFriend">Challenge a friend instead</button></div></div>';
    else {
      var nudge = Date.now() - q.keepAt >= NUDGE;
      html = qHead("Finding an opponent…", esc(qAbout(q)), q.rated) + '<div class="card stack duQueue">' +
        '<div class="duRadar" aria-hidden="true"><i></i><i></i><i></i><span>⚔️</span></div>' +
        '<p class="duQSay" id="dqSay" role="status" aria-live="polite">' + (nudge ? "Nobody is free right now." : "Looking for a student to play…") + "</p>" +
        '<p class="duQTime">Waiting <b id="dqTime">' + mmss(Date.now() - q.t0) + "</b></p>" +
        (nudge ? '<div class="duNudge" id="dqNudge"><p>Most students play after school and in the evening. You can keep waiting, or play a friend now.</p><div class="row" style="justify-content:center"><button class="btn gold" type="button" id="dqKeep">Keep waiting</button><button class="btn" type="button" id="dqFriend">Challenge a friend instead</button></div></div>' : "") +
        '<div class="row" style="justify-content:center"><button class="btn ghost" type="button" id="dqCancel">Cancel</button></div>' +
        '<p class="duNote">Stay on this page. The duel starts by itself as soon as someone is found.</p>' +
        '<p class="duMsg" id="dqNet" role="status" aria-live="polite">' + esc(q.net) + "</p></div>";
    }
    if (html === q.html) return;
    var keep = html.replace(/<b id="dqTime">[^<]*<\/b>/, ""), was = (q.html || "").replace(/<b id="dqTime">[^<]*<\/b>/, "");
    if (keep === was) return;                      /* only the clock moved: the tick updates it */
    var act = document.activeElement, id = act && body.contains(act) ? act.id : "";
    q.html = html; body.innerHTML = html;
    if (id) { var again = document.getElementById(id); if (again) try { again.focus(); } catch (e) { } }
  }

  /* ------------------------------------------------------------------ #duel-<CODE>: one duel ------------------------------------------------------------------ */
  V.duelgo = function (el, r) {
    stop(); qStop();
    var code = String(r.code || "").toUpperCase();
    el.innerHTML = '<div class="in page duPage"><div id="duBody"></div><p class="duMsg" id="duNet" role="status" aria-live="polite"></p></div>';
    if (!LV.hasSession()) { $("#duBody", el).innerHTML = '<div class="empty"><b>Sign in to play this duel</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div>'; return; }
    D = { code: code, el: el, s: null, off: 0, rtt: 0, synced: false, t: 0, fails: 0, busy: false, alive: true, doneAt: 0, html: null, P: null, act: false, note: NOTE[code] || "", cards: {}, friends: null, pos: null, fr: null, cap: "", frBusy: false, frWas: false, rec: null };
    delete NOTE[code];
    EV.cleanup = stop;
    if (!CODE_RE.test(code)) { D.gone = true; paint(); return; }
    el.firstChild.addEventListener("click", onClick);
    paint(); poll();
  };
  function stop() {
    if (!D) return; var d = D; d.alive = false; clearTimeout(d.t); D = null; closeStage(d);
  }
  /* the difference between this device's clock and the server's, from the middle of the request */
  function clock(d, t0, t1, serverMs) {
    var rtt = t1 - t0; if (!(serverMs > 0) || rtt < 0 || rtt > 5000) return;
    if (d.synced && rtt > 900 && rtt > d.rtt * 2) return;      /* a slow answer is a poor measurement: keep the better one */
    d.off = serverMs - (t0 + rtt / 2); d.rtt = rtt; d.synced = true;
  }
  /* a request that hangs (a train tunnel, a sleeping phone) must not freeze the duel: give up after 8 seconds and ask again */
  function call(name, body) {
    var d = D, t0 = Date.now();
    return new Promise(function (res, rej) {
      var over = false, t = setTimeout(function () { if (!over) { over = true; rej(new Error("The connection is slow.")); } }, 8000);
      rpc(name, body).then(function (s) { if (over) return; over = true; clearTimeout(t); if (s && s.now_ms) clock(d, t0, Date.now(), Number(s.now_ms)); res(s); },
        function (e) { if (over) return; over = true; clearTimeout(t); rej(e); });
    });
  }
  function poll() {
    var d = D; if (!d || !d.alive) return; clearTimeout(d.t);
    if (document.hidden || d.busy) return;          /* a hidden tab does not ask; it starts again when it is shown */
    d.busy = true;
    call("eduverse_duel_state", { p_code: d.code }).then(function (s) {
      d.busy = false; if (d !== D) return; d.fails = 0; d.err = ""; take(s); plan();
    }, function (e) {
      d.busy = false; if (d !== D) return;
      if (e.setup) { d.setup = true; paint(); return; }
      d.fails++; d.err = e.message || "Something went wrong"; paint(); plan();
    });
  }
  function plan() {
    var d = D; if (!d || !d.alive) return; clearTimeout(d.t);
    var ms = every(d); if (ms) d.t = setTimeout(poll, ms);
  }
  /* how long until the next question to the server (0 = stop asking) */
  function every(d) {
    var s = d.s; if (d.setup || d.gone) return 0;
    if (!s) return Math.min(8000, 2000 * Math.max(1, d.fails));
    var base = SLOW;
    if (s.role === "visitor") { if (s.full || s.expired || s.state !== "lobby") return 0; }
    else if (s.expired) return 0;
    else if (s.state === "countdown" || s.state === "playing") base = FAST;
    else if (s.state === "done" && Date.now() - d.doneAt > 180000) return 0;   /* 3 minutes of looking for a rematch is enough */
    return d.fails ? Math.min(8000, base * (1 + d.fails)) : base;
  }
  function take(s) {
    var d = D; if (!d) return;
    if (s == null) { d.gone = true; paint(); return; }
    if (d.s && Number(s.now_ms) < Number(d.s.now_ms)) return;     /* an older answer that arrived late */
    keepCards(d, s);
    if (s.role !== "visitor" && s.state !== "playing") d.cap = capNow(s);
    if (d.P && s.them && s.them.friend === "received" && d.s && d.s.them && d.s.them.friend !== "received" && !d.fr) {       /* the other player has just asked */
      frSay(d, s.them.name + " sent you a friend request.", false); live(s.them.name + " sent you a friend request. The Accept button is in the top bar.");
    }
    d.s = s; d.gone = false;
    if (s.state === "done" && !d.doneAt) d.doneAt = Date.now();
    paint();
    var P = d.P;
    if (P && s.me && s.state === "playing" && s.me.idx < P.i && !P.pushing) push();   /* an answer did not reach the server: send it again */
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    if (D) poll();
    if (Q && Q.alive && Q.state === "search" && !Q.busy) qJoin(false);
  });
  window.addEventListener("online", function () { if (D) poll(); if (Q && Q.alive && Q.state === "search" && !Q.busy) qPoll(); });

  function eyebrow(s) { return isRandom(s) ? (s.rated ? "Ranked duel" : "Not-ranked duel") : "1v1 duel"; }
  function headHTML(title, sub, s) { return '<div class="pageHead"><span class="eyebrow"><b>' + eyebrow(s) + "</b></span><h1>" + title + "</h1>" + (sub ? '<p class="sub">' + sub + "</p>" : "") + "</div>"; }
  function emptyHTML(b, span, btn) { return headHTML("1v1 duel", "") + '<div class="empty"><b>' + b + "</b><span>" + span + "</span>" + (btn || '<a class="btn gold sm" href="#duel">Start a new duel</a>') + "</div>"; }
  function aboutHTML(s) { return esc(titleOf(s)) + " · " + s.n + " questions · " + qsecs(s) + " seconds each"; }
  function oldHTML() { return emptyHTML("This duel needs the newest EduVerse", "Your device has an older copy of this subject, so the questions would not match. Reload the page and open the link again.", '<button class="btn gold sm" type="button" id="duReload">Reload the page</button>'); }
  function oppWord(s) { return isRandom(s) ? "opponent" : "friend"; }

  function visitorHTML(s) {
    if (s.state !== "lobby" || s.full) return emptyHTML("This duel is full", "A duel is for two players, and this one already has both. You can start your own and send the link to a friend.");
    if (s.expired) return emptyHTML("This duel link has expired", "A duel link works for 30 minutes. Ask your friend for a new one, or start your own.");
    if (!deckOf(s)) return oldHTML();
    return headHTML(esc(s.host) + " challenged you to a duel", aboutHTML(s)) +
      '<div class="card stack"><h3>⚔️ Ready to play?</h3>' + howHTML() + '<div class="row"><button class="btn gold" type="button" id="duJoin">Join the duel</button><a class="btn ghost" href="#duel">Not now</a></div>' +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note) + "</p>" + NOXP + "</div>";
  }
  function whoLine(p, text) {
    var c = p && p.card;
    return text + (c && HANDLE_RE.test(c.handle || "") ? " · Rating " + (Number(c.elo) || 1000) : "");
  }
  function profBtn(p) {
    var c = p && p.card;
    return c && HANDLE_RE.test(c.handle || "") && canProfile() ? ' <button class="btn ghost sm" type="button" data-prof="' + esc(c.handle) + '" aria-label="See the profile of ' + esc(p.name) + '">Profile</button>' : "";
  }
  function lobbyHTML(s) {
    if (s.expired) return emptyHTML("This duel link has expired", "A duel link works for 30 minutes. Start a new duel and send the new link.");
    if (!deckOf(s)) return oldHTML();
    var th = s.them, me = s.me, url = linkOf(s.code), say, d = D;
    if (!th) say = "Waiting for your friend to open the link.";
    else if (me.ready && th.ready) say = th.here ? "Both ready. Starting…" : "Waiting for " + th.name + " to come back to this page.";
    else if (me.ready) say = "You are ready. Waiting for " + th.name + " to press Ready.";
    else if (th.ready) say = th.name + " is ready. Press Ready to start.";
    else say = th.name + " is here. Press Ready when you are.";
    var h = headHTML("Duel lobby", aboutHTML(s)) + '<div class="card stack">';
    if (!th) {
      h += '<h3>Send this link to one friend</h3><div class="duLinkRow"><label class="field" for="duLink">Duel link<input id="duLink" readonly value="' + esc(url) + '"></label>' +
        '<button class="btn teal" type="button" id="duCopy">Copy link</button><button class="btn" type="button" id="duShare">Share</button></div>' +
        '<div><div class="small muted">Or tell them the code</div><div class="sqCode">' + esc(s.code) + '</div></div><p class="duNote">The link works for 30 minutes and for one friend.</p>';
      if (INVITED[s.code]) h += '<p class="duNote" id="duInv" style="color:var(--ok)">✓ ' + esc(INVITED[s.code]) + " has been invited. The invitation stays on their screen for 10 minutes.</p>";
      if (d.friends && d.friends.length && s.role === "creator") h += '<h4 class="duH4">Or invite a friend from your list</h4>' + friendRowsHTML(d.friends, "data-inv", "Invite");
    }
    h += '<div class="duWho duMe"><div><b>' + esc(me.name) + ' (you)</b><small>' + (s.role === "creator" ? "Made this duel" : "Joined with the link") + '</small></div><span class="pill ' + (me.ready ? "ok" : "") + '">' + (me.ready ? "✓ Ready" : "Not ready yet") + "</span></div>" +
      (th ? '<div class="duWho"><div><b>' + esc(th.name) + "</b><small>" + whoLine(th, th.here ? "On this page now" : "Away from the page") + "</small>" + profBtn(th) + '</div><span class="pill ' + (th.ready ? "ok" : "") + '">' + (th.ready ? "✓ Ready" : "Not ready yet") + "</span></div>"
        : '<div class="duWho"><div><b>Your friend</b><small>Has not opened the link yet</small></div><span class="pill">Waiting</span></div>') +
      '<div class="row"><button class="btn gold" type="button" id="duReady"' + (me.ready ? " disabled" : "") + ">" + (me.ready ? "✓ You are ready" : "I am ready") + '</button><a class="btn ghost" href="#duel">Leave</a></div>' +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note || say) + "</p></div>" +
      '<div class="card stack" style="margin-top:14px"><h3>How a duel works</h3>' + howHTML() + NOXP + "</div>";
    return h;
  }
  function myElo(s) { return (s.elo || []).filter(function (x) { return x && x.is_me; })[0] || null; }
  /* the rating card on the results of a random-opponent duel */
  function eloHTML(s) {
    if (!isRandom(s)) return "";
    if (!s.rated) return '<div class="duElo duFun" id="duElo"><p><b>🎈 Not ranked: your rating did not change.</b></p><p>This one was just for fun. Choose Ranked next time to play for your rating.</p></div>';
    var e = myElo(s); if (!e) return "";
    var dl = Number(e.delta) || 0, d = D, rank = s.me.card && s.me.card.rank, pos = "";
    if (d.pos && d.pos.pos) pos = "You are now #" + d.pos.pos + " of " + d.pos.total + (d.pos.total === 1 ? " ranked player." : " ranked players.");
    else if (rank) pos = "You are now #" + Number(rank) + " on the duel leaderboard.";
    return '<div class="duElo" id="duElo"><div class="small muted">🏆 Ranked: your duel rating</div>' +
      '<div class="duEloNums" aria-hidden="true"><span class="duWas">' + e.before + '</span><span>→</span><span>' + e.after + '</span><span class="pill ' + (dl > 0 ? "ok" : dl < 0 ? "bad" : "") + '">' + (dl > 0 ? "+" : "") + dl + "</span></div>" +
      '<p class="sr">Your rating went from ' + e.before + " to " + e.after + (dl ? ", " + (dl > 0 ? "up " : "down ") + Math.abs(dl) : ", no change") + ".</p>" +
      (e.scope_after != null ? '<p id="duEloSub">' + esc(titleOf(s)) + " rating: " + e.scope_before + " → " + e.scope_after + "</p>" : "") +
      (pos ? '<p id="duPos">' + pos + ' <a href="#ranks">See the leaderboard</a></p>' : "") + "</div>";
  }
  /* ------------------------------------------------------------------ add the other player as a friend (during and after a match) ------------------------------------------------------------------ */
  function maxFriends() { return (EV.friends && Number(EV.friends.MAX)) || 10; }
  /* how I stand with the other player: "friend", "sent" (I asked), "received" (they asked), "none", or "" when the server does not say.
     The server's word wins; for a few seconds after my own tap my own result is used, so an older answer cannot flip the button back. */
  function relOf(d) {
    var th = d.s && d.s.them, sv = th ? th.friend : undefined, f = d.fr;
    if (f && (sv === f.v || (sv !== undefined && Date.now() - f.at > 6000))) d.fr = f = null;
    if (sv === "friend") return "friend";
    if (f) return f.v;
    return sv === "sent" || sv === "received" || sv === "none" ? sv : "";
  }
  /* why a request cannot be sent: "me" / "them" (that player already has the most friends allowed), "x" (not possible, no reason given), "" (it can).
     The server only says this outside the questions, so the last answer is kept while they run. */
  function capNow(s) {
    if (s.add_cap === "me" || s.add_cap === "them") return s.add_cap;
    if (s.can_add === false && (s.state === "done" || s.add_cap !== undefined)) return "x";
    return "";
  }
  function capText(cap, name) { return cap === "me" ? "You already have " + maxFriends() + " friends. Remove one to add another." : name + " already has " + maxFriends() + " friends, so they cannot add another yet."; }
  function frWho(d) {
    var s = d.s, th = s && s.role !== "visitor" && s.them, c = th && th.card;
    if (!c || !HANDLE_RE.test(c.handle || "") || (s.me && s.me.card && s.me.card.handle === c.handle)) return null;
    return { handle: c.handle, name: String(th.name || "this player") };
  }
  /* the small control beside the live bar of a running duel */
  function frCtlHTML(d) {
    var w = frWho(d), rel = w ? relOf(d) : ""; if (!w || !rel) return "";
    if (rel === "friend") return d.frWas ? '<span class="duFrSt" id="duFrSt" data-fr="friend">Friends ✓</span>' : "";       /* friends before the match: nothing to show */
    d.frWas = true;
    if (rel === "sent") return '<span class="duFrSt" id="duFrSt" data-fr="sent">Request sent ✓</span>';
    var cap = d.cap === "me" || d.cap === "them", busy = d.frBusy ? " disabled" : "";
    if (rel === "received") return '<button type="button" class="duFrBtn duFrAcc' + (cap ? " duFrOff" : "") + '" id="duFrGo" data-fr="received"' + (cap ? ' aria-disabled="true"' : "") + busy + ' aria-label="Accept the friend request from ' + esc(w.name) + '">Accept ✓</button>';
    if (d.cap === "x") return "";
    return '<button type="button" class="duFrBtn' + (cap ? " duFrOff" : "") + '" id="duFrGo" data-fr="none"' + (cap ? ' aria-disabled="true"' : "") + busy + ' aria-label="Add ' + esc(w.name) + ' as a friend">＋ Add friend</button>';
  }
  /* the same on the results page, as a full button */
  function friendBtnHTML(s) {
    var d = D, w = frWho(d), rel = w ? relOf(d) : ""; if (!w || !rel) return "";
    if (rel === "friend") return '<span class="pill ok" id="duFrState">✓ Friends</span>';
    if (rel === "sent") return '<span class="pill" id="duFrState">Friend request sent ✓</span>';
    var cap = d.cap === "me" || d.cap === "them";
    if (d.cap === "x") return "";
    return '<button class="btn ' + (cap ? "duCapped" : "teal") + '" type="button" id="duAddFr"' + (cap ? ' aria-disabled="true"' : "") + (d.frBusy ? " disabled" : "") + ">" +
      (rel === "received" ? "Accept " + esc(w.name) + "’s friend request" : "Add " + esc(w.name) + " as a friend") + "</button>";
  }
  /* a short line about the friend request. In a running duel it sits under the live bar and fades; it never covers the question. */
  function frSay(d, text, bad) {
    var el = d.P ? document.getElementById("duFrMsg") : null;
    if (!el) {
      if (bad) { d.note = text; d.html = null; paint(); } else EV.toast(text);
      return;
    }
    clearTimeout(d.frT1); clearTimeout(d.frT2);
    el.textContent = text; el.className = "duFrMsg" + (bad ? " duBad" : "");
    d.frT1 = setTimeout(function () { el.classList.add("duOut"); }, 4200);
    d.frT2 = setTimeout(function () { el.textContent = ""; el.className = "duFrMsg"; }, 5000);
  }
  function frRedraw(d) { if (d !== D) return; if (d.P) bar(); else { d.html = null; paint(); } }
  /* one tap: send the request (or accept theirs). Nothing opens, the clock keeps running, the answer box keeps the keyboard. */
  function frTap() {
    var d = D, w = d && frWho(d); if (!w || d.frBusy) return;
    var rel = relOf(d); if (rel !== "none" && rel !== "received") return;
    if (d.cap === "me" || d.cap === "them") { frSay(d, capText(d.cap, w.name), true); return; }
    d.frBusy = true; d.note = ""; frRedraw(d);
    call("eduverse_friend_request", { p_handle: w.handle }).then(function (r) {
      d.frBusy = false; if (d !== D) return;
      d.fr = { v: r && r.state === "friend" ? "friend" : "sent", at: Date.now() };
      frSay(d, d.fr.v === "friend" ? "You and " + w.name + " are now friends." : "Friend request sent to " + w.name + ".", false);
      frRedraw(d);
    }, function (er) {
      d.frBusy = false; if (d !== D) return;
      var m = er.setup ? "Friends are almost ready. The database step has not been finished yet." : (er.message || "Something went wrong");
      if (/already friends/i.test(m)) { d.fr = { v: "friend", at: Date.now() }; m = "You and " + w.name + " are already friends."; }
      else if (/^You already have \d+ friends/i.test(m)) d.cap = "me";
      else if (/already has \d+ friends/i.test(m)) d.cap = "them";
      frSay(d, m, true); frRedraw(d);
      if (!d.P) poll();
    });
  }

  /* ------------------------------------------------------------------ review of a finished match ------------------------------------------------------------------ */
  function secsText(ms) { return (Math.round(Number(ms) / 100) / 10).toFixed(1) + " s"; }
  function missed(rec) { return rec.qs.map(function (q, k) { return q.m === 0 ? k : -1; }).filter(function (k) { return k >= 0; }); }
  /* who was faster on one question, when both got it right and the server timed both: "me", "them", "same" or "" */
  function faster(q) {
    if (!(q.m >= 1) || !(q.o >= 1) || q.mt == null || q.ot == null) return "";
    return Math.abs(q.mt - q.ot) < 100 ? "same" : q.mt < q.ot ? "me" : "them";
  }
  /* "You got 5 of 7. Bilal got 4. You were faster on 3." */
  function sumLine(rec) {
    var n = rec.qs.length, nm = rec.nm || "Your opponent";
    function got(key) {
      var r = 0, h = 0; rec.qs.forEach(function (q) { if (q[key] >= 1) r++; else if (q[key] > 0) h++; });
      return r + (h ? " and " + h + " half right" : "");
    }
    var fm = 0, ft = 0; rec.qs.forEach(function (q) { var f = faster(q); if (f === "me") fm++; else if (f === "them") ft++; });
    return "You got " + got("m") + " of " + n + "." + (rec.th == null ? "" : " " + esc(nm) + " got " + got("o") + ".") +
      (fm ? " You were faster on " + fm + "." : "") + (ft ? " " + esc(nm) + " was faster on " + ft + "." : "");
  }
  function reviewHTML(rec, note) {
    if (!rec || !rec.qs.length) return "";
    var nm = rec.nm || "Your opponent", has = rec.th != null, miss = missed(rec), any = rec.qs.some(function (q) { return q.m != null && q.m < 1; });
    function pill(who, m) { return m == null ? '<span class="pill">' + who + ": no answer</span>" : '<span class="pill ' + (m >= 1 ? "ok" : m > 0 ? "gold" : "bad") + '">' + who + ": " + mIcon(+m) + " " + mWord(+m) + "</span>"; }
    var h = '<div class="card stack" style="margin-top:14px" id="duReview"><h3>Review this match</h3><p class="duRevSum" id="duRevSum">' + sumLine(rec) + "</p>";
    if (miss.length || rec.added) h += '<div class="row" id="duRevActs">' + (rec.added ? '<span class="pill ok" id="duRevDone">✓ Added to your Mistakes</span>'
      : '<button class="btn teal" type="button" id="duRevAdd">' + (miss.length === 1 ? "Add my 1 miss to Mistakes" : "Add my " + miss.length + " misses to Mistakes") + "</button>") +
      '<a class="btn ghost sm" id="duRevOpen" href="#mistakes" style="min-height:40px;display:inline-flex;align-items:center">Open Mistakes</a></div>';
    h += '<p class="duMsg" id="duRevMsg" role="status" aria-live="polite">' + esc(note || "") + "</p>";
    if (any) h += '<p class="duNote" id="duRevCredits">“Ask Knovo to explain” sends that question to Knovo. Each one uses your Knovo credits.</p>';
    h += rec.qs.map(function (q, k) {
      var f = faster(q), tag = (q.sub ? esc(q.sub) : "") + (q.sd ? (q.sub ? " · " : "") + '<span class="duSd">Sudden death</span>' : "");
      return '<div class="duRev" data-k="' + k + '"><p><b>' + (k + 1) + ". " + esc(q.q) + "</b></p>" + (tag ? '<p class="small muted">' + tag + "</p>" : "") +
        '<div class="duPills">' + pill("You", q.m) + (has ? pill(esc(nm), q.o) : "") + "</div>" +
        (f ? '<p class="duFast">⚡ ' + (f === "same" ? "You both took " + secsText(q.mt) + "." : f === "me" ? "You were faster: " + secsText(q.mt) + " against " + secsText(q.ot) + "." : esc(nm) + " was faster: " + secsText(q.ot) + " against your " + secsText(q.mt) + ".") + "</p>" : "") +
        (q.m != null && typeof q.s === "string" ? '<p class="duMine">Your answer: ' + esc(q.s || "(nothing)") + "</p>" : "") +
        "<p>Answer: " + esc(q.a) + "</p>" +
        (q.m != null && q.m < 1 ? '<div class="row"><button class="btn sm" type="button" data-rev-ask="' + k + '" aria-label="Ask Knovo to explain question ' + (k + 1) + '">✦ Ask Knovo to explain</button></div>' : "") + "</div>";
    }).join("") + "</div>";
    return h;
  }
  /* the two buttons of a review. Returns true when the click was one of them. */
  function revClick(e, rec, root) {
    var t = e.target, b; if (!rec) return false;
    function msg(text) { var m = $("#duRevMsg", root); if (m) m.textContent = text; if (D && D.rec === rec) D.revMsg = text; }
    if (t.closest("#duRevAdd")) {
      var miss = missed(rec); if (rec.added || !miss.length) return true;
      rec.added = 1;       /* once only: the same miss must not be counted twice */
      miss.forEach(function (k) {
        var q = rec.qs[k];
        try { EV.attempt({ id: "duel:" + q.ref + ":" + q.i, ref: EV.BYREF[q.ref] ? q.ref : null, q: q.q, a: q.a, src: "1v1 duel" }, false); } catch (x) { if (window.console) console.error(x); }
      });
      logSave(rec);
      var btn = $("#duRevAdd", root), next = $("#duRevOpen", root);
      if (btn) btn.outerHTML = '<span class="pill ok" id="duRevDone">✓ Added to your Mistakes</span>';
      if (next) try { next.focus({ preventScroll: true }); } catch (x) { }
      msg(miss.length === 1 ? "1 question was added to your Mistakes notebook." : miss.length + " questions were added to your Mistakes notebook.");
      return true;
    }
    if ((b = t.closest("[data-rev-ask]"))) {
      var q2 = rec.qs[+b.getAttribute("data-rev-ask")]; if (!q2) return true;
      if (!EV.askKnovo) { msg("Knovo is not ready yet. Please try again in a moment."); return true; }
      EV.askKnovo("Explain this question from my 1v1 duel in simple steps, say what a full answer needs, then ask me one quick question to check I understand.\n\nQuestion: " + q2.q + "\nModel answer: " + q2.a +
        (typeof q2.s === "string" && q2.s ? "\nMy answer: " + q2.s : "\nI did not answer it."), "1v1 duel review. Question: " + q2.q + " | Model answer: " + q2.a);
      return true;
    }
    return false;
  }
  function ratingHTML(rec) {
    if (rec.mode === "friend") return "";
    if (!rec.rated) return '<div class="duElo duFun" id="duElo"><p><b>🎈 Not ranked: your rating did not change.</b></p></div>';
    if (rec.eb == null || rec.ea == null) return "";
    var dl = Number(rec.de) || 0;
    return '<div class="duElo" id="duElo"><div class="small muted">🏆 Ranked: your duel rating</div><div class="duEloNums" aria-hidden="true"><span class="duWas">' + rec.eb + '</span><span>→</span><span>' + rec.ea + '</span><span class="pill ' + (dl > 0 ? "ok" : dl < 0 ? "bad" : "") + '">' + (dl > 0 ? "+" : "") + dl + "</span></div>" +
      '<p class="sr">Your rating went from ' + rec.eb + " to " + rec.ea + (dl ? ", " + (dl > 0 ? "up " : "down ") + Math.abs(dl) : ", no change") + ".</p>" +
      (rec.sa != null && rec.sb != null ? "<p>" + esc(rec.title) + " rating: " + rec.sb + " → " + rec.sa + "</p>" : "") + "</div>";
  }
  /* #duel-review-<CODE>: a finished match from this device's copy. It asks the server nothing. */
  V.duelrev = function (el, r) {
    stop(); qStop();
    var code = String((r && r.code) || "").toUpperCase(), rec = logFind(code);
    if (!rec) {
      el.innerHTML = '<div class="in page duPage"><div class="pageHead"><span class="eyebrow"><b>1v1 duel</b></span><h1>Match review</h1></div><div class="empty" id="duRevGone"><b>This match is not saved on this device</b><span>Only the last ' + LOG_MAX + ' matches played on this device are kept.</span><a class="btn gold sm" href="#duel">Back to duels</a></div></div>';
      return;
    }
    var nm = rec.nm || (rec.mode === "friend" ? "Your friend" : "Your opponent"), n = rec.n || rec.qs.length;
    var title = rec.w === "w" ? "You won! 🏆" : rec.w === "t" ? (rec.mode === "friend" ? "It was a tie" : "It was a draw") : esc(nm) + " won this one";
    var when = new Date(rec.t || Date.now()).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    function row(who, score, ms, win) {
      return '<div class="duScore' + (win ? " duWin" : "") + '"><span aria-hidden="true">' + (win ? "🏆" : "⚔️") + "</span><div><b>" + who + '</b><div class="small muted">' + (ms != null ? "Time " + mmss(ms) : "Did not finish") + '</div></div><span class="duPts">' + pts(score) + " / " + n + "</span></div>";
    }
    el.innerHTML = '<div class="in page duPage"><div class="pageHead"><span class="eyebrow"><b>' + (rec.mode === "friend" ? "1v1 duel" : rec.rated ? "Ranked duel" : "Not-ranked duel") + ' · saved on this device</b></span><h1>' + title + '</h1><p class="sub" id="duRevAbout">' + esc(rec.title || nameOfRef(rec.ref)) + " · " + n + " questions · " + esc(when) + "</p></div>" +
      '<div class="card stack" id="duRevTop">' + (rec.mode === "friend" ? "" : '<div class="row" id="duKindRow">' + kindPill(!!rec.rated) + "</div>") + row("You", rec.me, rec.myMs, rec.w === "w") + (rec.th != null ? row(esc(nm), rec.th, rec.thMs, rec.w === "l") : "") +
      (rec.why ? '<p class="duNote">' + esc(rec.why) + "</p>" : "") + ratingHTML(rec) +
      '<div class="row"><a class="btn gold" href="#duel">Back to duels</a></div><p class="duNote">This is the copy saved on this device.</p></div>' +
      (reviewHTML(rec) || '<div class="card stack" style="margin-top:14px"><p class="duNote">The questions of this match could not be kept on this device.</p></div>') + "</div>";
    el.firstChild.addEventListener("click", function (e) { revClick(e, rec, el); });
  };

  /* one plain sentence about how the match was decided ("" when the points say it all) */
  function whyText(s) {
    var th = s.them, me = s.me, n = s.n, w = s.winner, rnd = isRandom(s), name = th ? th.name : (rnd ? "Your opponent" : "Your friend"), tb = Number(s.tiebreak) || 0;
    if (!th) return rnd ? "Your opponent is no longer in this duel." : "Your friend is no longer in this duel.";
    if (me.left) return s.rated ? "You left the duel, so it counts as a loss." : "You left the duel, so " + name + " wins it.";
    if (th.left) return name + " left the duel, so the win is yours.";
    if (me.done && !th.done) return name + " left before the end, so the win is yours.";
    if (!me.done && th.done) return "You did not finish, so " + name + " takes this one.";
    if (!me.done && !th.done) return "Time ran out before either of you finished.";
    if (Number(me.score) === Number(th.score) && w !== "tie") return tb ? "Still level after " + tb + " extra question" + (tb === 1 ? "" : "s") + ", so the faster player wins." : "The points are equal, so the faster player wins.";
    if (w === "tie") return rnd ? "Same points and the same time, even after " + tb + " extra question" + (tb === 1 ? "" : "s") + ". A draw." : "Same points and the same time. Play again to settle it.";
    if (tb) return "It was a tie after " + (n - tb) + " questions, so sudden death decided it.";
    return "";
  }
  function resultsHTML(s) {
    var th = s.them, me = s.me, n = s.n, w = s.winner, rnd = isRandom(s), name = th ? th.name : (rnd ? "Your opponent" : "Your friend"), title, why = esc(whyText(s));
    title = w === "me" ? "You won! 🏆" : w === "tie" ? (rnd ? "It is a draw!" : "It is a tie!") : esc(name) + " won this one";
    function row(nm, p, isMe) {
      return '<div class="duScore' + ((isMe && w === "me") || (!isMe && w === "them") ? " duWin" : "") + '"><span aria-hidden="true">' + ((isMe && w === "me") || (!isMe && w === "them") ? "🏆" : "⚔️") + "</span><div><b>" + nm + '</b><div class="small muted">' +
        (p.done ? "Time " + mmss(p.ms) : "Answered " + p.idx + " of " + n) + '</div></div><span class="duPts">' + pts(p.score) + " / " + n + "</span></div>";
    }
    var rm, fb = friendBtnHTML(s);
    if (rnd) rm = '<div class="row"><button class="btn gold" type="button" id="duAgain">Play again</button>' + fb + '<a class="btn ghost" href="#duel">Back</a></div>' +
      (s.rated && s.pair_left === 0 && th ? '<p class="duNote" id="duPair">You and ' + esc(name) + " have played 3 ranked duels today, so your next ranked duel will be with someone else.</p>" : "");
    else if (s.rematch_code && !s.rematch_mine) rm = '<p class="duMsg" style="color:var(--gold)"><b>' + esc(name) + ' wants a rematch!</b></p><div class="row"><button class="btn gold" type="button" id="duRematch">Join the rematch</button>' + fb + '<a class="btn ghost" href="#duel">Back</a></div>';
    else if (s.rematch_code) rm = '<div class="row"><a class="btn gold" href="#duel-' + esc(s.rematch_code) + '" id="duRematchGo">Go to your rematch</a>' + fb + '<a class="btn ghost" href="#duel">Back</a></div>';
    else rm = '<div class="row"><button class="btn gold" type="button" id="duRematch">Rematch</button>' + fb + '<a class="btn ghost" href="#duel">Back</a></div>';
    var h = headHTML(title, esc(titleOf(s)) + " · " + n + " questions", s) +
      '<div class="card stack">' + (rnd ? '<div class="row" id="duKindRow">' + kindPill(!!s.rated) + "</div>" : "") + row("You", me, true) + (th ? row(esc(name), th, false) : "") + (why ? '<p class="duNote">' + why + "</p>" : "") + eloHTML(s) +
      (th && th.card && canProfile() && (rnd || th.status) ? '<div class="row" id="duOppChip">' + chipHTML(th.card, false, th.status) + "</div>" : "") + rm +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note) + "</p>" + noXp(s) + "</div>";
    return h + reviewHTML(D.rec, D.revMsg);
  }
  function paint() {
    var d = D; if (!d || !d.alive) return; var s = d.s, body = $("#duBody", d.el), net = $("#duNet", d.el); if (!body) return;
    var html;
    if (d.setup) html = emptyHTML("Duels are almost ready", "The duel database step has not been finished yet. Please check back soon.", '<a class="btn gold sm" href="#squad">Study squads</a>');
    else if (d.gone) html = emptyHTML("We could not find this duel", "The link or code may be wrong, or the duel is more than a day old.");
    else if (!s) html = d.err ? emptyHTML("Could not open the duel", esc(d.err), '<button class="btn gold sm" type="button" id="duRetry">Try again</button>') : headHTML("1v1 duel", "") + '<div class="empty"><b>Opening the duel…</b></div>';
    else if (s.role === "visitor") html = visitorHTML(s);
    else if (s.state === "lobby") {
      if (!d.friends && EV.friends && s.role === "creator" && !s.them) { d.friends = []; friendsList().then(function (fl) { if (d !== D || !fl || !fl.length) return; d.friends = fl; paint(); }); }
      html = lobbyHTML(s);
    }
    else if (s.state === "done") {
      if (d.P) { d.toTop = true; if (s.winner === "me" && s.them && s.them.left) d.wonBy = s.them.name; }
      closeStage(d);
      if (!d.saved) {
        d.saved = true; var e = myElo(s);
        var patch = { r: s.ref, n: s.n, w: s.winner === "me" ? "w" : s.winner === "tie" ? "t" : "l", me: Number(s.me.score), th: s.them ? Number(s.them.score) : 0, nm: s.them ? s.them.name : "" };
        if (isRandom(s)) { patch.rk = s.rated ? 1 : 2; if (e) patch.de = Number(e.delta) || 0; }
        remember(s.code, patch);
        try { d.rec = logSave(buildRec(s, whyText(s))); } catch (x) { d.rec = null; if (window.console) console.error(x); }   /* the copy for "Review this match" and "Recent matches" */
        if (isRandom(s)) { ME.at = 0; }                 /* my rating may have changed: the start page asks again */
        if (s.rated && s.elo) rpc("eduverse_duel_top", { p_scope: "general", p_limit: 1 }).then(function (t) { if (d !== D || !t || !t.me || !t.me.pos) return; d.pos = { pos: Number(t.me.pos), total: Number(t.total) || 0 }; paint(); }, function () { });
      }
      html = resultsHTML(s);
    } else if (!stage()) html = oldHTML();
    else html = headHTML("Duel in progress", aboutHTML(s), s) + '<div class="empty"><b>Your duel is on</b><span>The questions are on the screen in front of this page.</span></div>';
    if (html !== d.html) {
      var act = document.activeElement, id = act && body.contains(act) ? act.id : "";
      d.html = html; body.innerHTML = html;
      if (id) { var again = document.getElementById(id); if (again && !again.disabled) try { again.focus(); } catch (e2) { } }
      if (d.toTop) {       /* the duel just ended: show the result from the top and put the keyboard on its heading */
        d.toTop = false; var h1 = body.querySelector("h1");
        try { window.scrollTo(0, 0); if (h1) { h1.tabIndex = -1; h1.style.outline = "none"; h1.focus({ preventScroll: true }); } } catch (e3) { }
      }
    }
    if (net) net.textContent = s && d.err ? "Connection problem. Trying again…" : "";
    var lost = d.P && document.getElementById("duNet");       /* the running duel covers the page, so it says it itself */
    if (lost) { var lt = d.err ? "Connection problem. Keep this page open: your answers are sent again." : ""; if (lost.textContent !== lt) lost.textContent = lt; }
    if (d.P) bar();
    if (d.wonBy) { var who = d.wonBy; d.wonBy = ""; EV.ask({ icon: "🏆", title: "You win!", text: who + " left the duel, so the win is yours.", ok: "See the result", no: "" }); }
  }
  function onClick(e) {
    var d = D, t = e.target, pb; if (!d) return;
    if ((pb = t.closest("[data-prof]"))) { openProfile(pb.getAttribute("data-prof")); return; }
    if (d.rec && revClick(e, d.rec, d.el)) return;
    if (t.closest("#duAddFr")) { frTap(); return; }
    if (t.closest("#duRetry")) { d.err = ""; d.html = null; paint(); poll(); return; }
    if (t.closest("#duReload")) { location.reload(); return; }
    if (t.closest("#duCopy")) { var inp = $("#duLink", d.el); if (inp) try { inp.select(); } catch (x) { } copyText(linkOf(d.code), "Link copied. Send it to your friend."); return; }
    if (t.closest("#duShare")) {
      var url = linkOf(d.code), txt = "Duel me on EduVerse: " + subjName(EV.BYREF[d.s && d.s.ref]) + ", " + ((d.s && d.s.n) || 7) + " questions.";
      if (navigator.share) navigator.share({ title: "EduVerse 1v1 duel", text: txt, url: url }).catch(function () { });
      else copyText(txt + " " + url, "Invite copied. Paste it to your friend.");
      return;
    }
    function act(name, body, after) {
      if (d.act) return; d.act = true; d.note = "";
      var b = t.closest("button"); if (b) b.disabled = true;
      call(name, body).then(function (r) { d.act = false; if (d !== D) return; after(r); }, function (er) {
        d.act = false; if (d !== D) return;
        d.note = er.setup ? "Duels are almost ready. The database step has not been finished yet." : (er.message || "Something went wrong");
        d.html = null; paint(); poll();
      });
    }
    if (t.closest("#duJoin")) { act("eduverse_duel_join", { p_code: d.code }, function (s) { if (s && s.role !== "visitor") remember(d.code, { r: s.ref, n: s.n, t: Date.now() }); take(s); plan(); }); return; }
    if (t.closest("#duReady")) { act("eduverse_duel_ready", { p_code: d.code }, function (s) { take(s); plan(); }); return; }
    if ((pb = t.closest("[data-inv]"))) {
      var nm = pb.getAttribute("data-nm") || "Your friend";
      act("eduverse_friend_challenge", { p_handle: pb.getAttribute("data-inv"), p_code: d.code }, function () { INVITED[d.code] = nm; d.html = null; paint(); EV.toast(nm + " has been invited."); });
      return;
    }
    if (t.closest("#duAgain")) {
      var s1 = d.s; if (!s1) return;
      var last = ST.duelLast || {}, refs = s1.mode === "general" ? (last.mode === "general" && Array.isArray(last.refs) && last.refs.length ? last.refs : Object.keys(s1.decks || {})) : [s1.ref];
      ranked(s1.mode, refs, !!s1.rated); return;
    }
    if (t.closest("#duRematch")) {
      var s0 = d.s, o = s0 && deckOf(s0); if (!o) { d.note = "Reload the page to get the newest EduVerse, then try again."; d.html = null; paint(); return; }
      var ch = pickQs(o, s0.n, s0.picks || []);
      act("eduverse_duel_rematch", { p_code: d.code, p_picks: ch.picks, p_deck: ch.deck }, function (r) {
        if (!r || !CODE_RE.test(String(r.code || ""))) { d.note = "Something went wrong. Please try again."; d.html = null; paint(); return; }
        remember(r.code, { r: s0.ref, n: s0.n, t: Date.now() }); EV.go("duel-" + r.code);
      });
    }
  }

  /* ------------------------------------------------------------------ the duel itself (full screen) ------------------------------------------------------------------ */
  function stage() {
    var d = D, s = d.s;
    if (!d.P) {
      var qs = qsOf(s), rnd = isRandom(s);
      if (!qs || qs.length !== s.n) return false;
      var root = document.createElement("div"); root.id = "duRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", rnd ? (s.rated ? "Ranked duel" : "Not-ranked duel") : "1v1 duel"); root.tabIndex = -1;
      root.innerHTML = '<div class="duTop"><div class="duTopIn"><div class="duHead"><b>⚔️ ' + esc(titleOf(s)) + "</b>" + (rnd ? kindPill(!!s.rated) : "") + '<span id="duOpp"></span><button type="button" id="duX">Leave</button></div><div class="duBarRow"><div id="duBar"></div><div id="duFr"></div></div><p class="duFrMsg" id="duFrMsg" role="status" aria-live="polite"></p><p class="duNet" id="duNet" role="status" aria-live="polite"></p></div></div>' +
        '<div class="duMain" id="duMain"></div><div class="duFoot" id="duFoot" hidden></div><p class="sr" id="duLive" role="status" aria-live="polite"></p>';
      var old = document.getElementById("duRoot"); if (old) old.remove();
      document.body.appendChild(root); document.body.classList.add("duOpen");
      try { root.focus({ preventScroll: true }); } catch (e) { }      /* the keyboard and screen readers move into the duel */
      var i0 = Math.min(s.n, s.me.idx || 0);
      d.P = { root: root, qs: qs, rnd: rnd, secs: qsecs(s), i: i0, marks: (s.me.marks || []).slice(0, i0).map(Number), said: said(s.code), phase: "", shown: -1, ms: s.me.ms || 0, last: null, theirIdx: -1, pushing: false, again: false, ackIdx: i0, ackAt: i0 ? Date.now() : 0 };
      root.addEventListener("click", function (e) {
        var pb = e.target.closest("[data-prof]"); if (pb) { openProfile(pb.getAttribute("data-prof")); return; }
        if (e.target.closest("#duGo")) { submit(false); return; }
        if (e.target.closest("#duFrGo")) {
          frTap();
          var box = document.getElementById("duA");       /* the keyboard stays in the answer box */
          if (box && document.activeElement !== box) try { box.focus({ preventScroll: true }); } catch (x) { }
          return;
        }
        if (e.target.closest("#duX")) { leave(); return; }
        if (e.target.closest("#duOpt")) { showOptions(); return; }
        var pick = e.target.closest("[data-pick]"); if (pick) submit(false, +pick.getAttribute("data-pick"));
      });
      /* a tap on "Add friend" must not take the keyboard away from the answer the student is typing */
      root.addEventListener("mousedown", function (e) { if (e.target.closest("#duFrGo") && document.getElementById("duA")) e.preventDefault(); });
      root.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && e.target.id === "duA" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) submit(false); return; }
        if (/^[1-4]$/.test(e.key) && e.target.id !== "duA" && d.P && d.P.opts && !e.repeat) { e.preventDefault(); submit(false, +e.key - 1); return; }
        if (e.key !== "Tab") return;       /* keep the keyboard inside the duel */
        var f = [].slice.call(root.querySelectorAll("button,textarea")).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!f.length) return; var a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      });
      /* a phone keyboard covers the bottom of the page: keep the whole duel inside the part that is still visible */
      var vv = window.visualViewport;
      d.P.fit = function () { if (!vv) return; root.style.height = vv.height + "px"; root.style.top = vv.offsetTop + "px"; };
      if (vv) { vv.addEventListener("resize", d.P.fit); vv.addEventListener("scroll", d.P.fit); d.P.fit(); }
      d.P.loop = setInterval(frame, 100);
    }
    var P = d.P;
    if (P.qs.length !== s.n) { var q2 = qsOf(s); if (q2 && q2.length === s.n) { P.qs = q2; P.barHtml = ""; } }       /* a sudden-death question was added */
    if (s.me.idx > P.i) { P.i = Math.min(s.n, s.me.idx); P.marks = (s.me.marks || []).slice(0, P.i).map(Number); P.last = null; }   /* the server is ahead (this duel is open twice) */
    if (P.rnd && s.me.idx >= P.i) {
      /* the server keeps the marks of a random-opponent duel: if it counted an answer as missed (it came too fast), show that */
      var sm = (s.me.marks || []).slice(0, P.i).map(Number), diff = false, k;
      for (k = 0; k < P.i; k++) if (sm[k] !== P.marks[k]) diff = true;
      if (diff && sm.length === P.i) { P.marks = sm; P.barHtml = ""; if (!P.toldFast) { P.toldFast = true; EV.toast("One answer came in too fast to count."); } }
      if (P.ackIdx !== P.i) { P.ackIdx = P.i; P.ackAt = Date.now(); }
    }
    frame();
    return true;
  }
  function closeStage(d) {
    var P = d && d.P; if (!P) return; d.P = null;
    clearInterval(P.loop); clearTimeout(P.wait);
    if (P.asking) EV.ask.close();                 /* "Leave this duel?" is no longer a question */
    var vv = window.visualViewport; if (vv && P.fit) { vv.removeEventListener("resize", P.fit); vv.removeEventListener("scroll", P.fit); }
    if (P.root && P.root.parentNode) P.root.parentNode.removeChild(P.root);
    document.body.classList.remove("duOpen");
  }
  function leave() {
    var d = D; if (!d || !d.P) return; var P = d.P, s = d.s || {};
    if (P.asking || P.leaving) return;
    function ask(o, yes) { P.asking = true; EV.ask(o).then(function (ok) { P.asking = false; if (ok && d === D && d.P === P) yes(); }); }
    if (P.i >= P.qs.length) {         /* every question is answered: the answers stand */
      if (!P.rnd) { EV.go("duel"); return; }
      ask({ icon: "⏳", title: "Leave before the result?", text: "Your answers stand. If the duel ends level, you will miss the sudden-death question.", ok: "Leave now", no: "Wait for the result" }, function () { EV.go("duel"); });
      return;
    }
    ask({ icon: "🚪", title: "Leave this duel?", ok: "Leave, and lose", no: "Keep playing",
      text: !P.rnd ? "Your friend wins straight away." : s.rated ? "Your opponent wins straight away, and it counts as a loss for your rating." : "Your opponent wins straight away. It is not ranked, so your rating will not change." }, function () {
      P.leaving = true;
      call("eduverse_duel_forfeit", { p_code: d.code }).then(function (r) {
        if (d !== D) return;
        if (r && r.state === "done") { take(r); plan(); } else EV.go("duel");
      }, function () { if (d === D) EV.go("duel"); });
    });
  }
  function live(t) { var el = document.getElementById("duLive"); if (el && t) el.textContent = t; }
  /* the live bar: both players' progress and points (and, against a random opponent, both ratings) */
  function bar() {
    var d = D, P = d && d.P, s = d && d.s; if (!P || !s) return;
    var n = P.qs.length, th = s.them, box = document.getElementById("duBar"); if (!box) return;
    var nb = n - (Number(s.tiebreak) || 0);
    function elo(p) { var c = p && p.card; return P.rnd && c && c.elo != null ? ' <span class="duEl">' + Number(c.elo) + "</span>" : ""; }
    function row(cls, name, marks, idx, score, p) {
      var seg = ""; for (var k = 0; k < n; k++) seg += '<i class="' + (k < marks.length ? mCls(+marks[k]) : k === idx ? "duCur" : "") + (k >= nb ? " duTb" : "") + '"></i>';
      return '<div class="duRow ' + cls + (P.rnd ? " duRk" : "") + '"><span class="duNm">' + name + elo(p) + '</span><span class="duSeg" aria-hidden="true">' + seg + '</span><span class="duPt">' + Math.min(idx, n) + "/" + n + " · <b>" + pts(score) + "</b> pts</span></div>";
    }
    var h = row("duMe", "You", P.marks, P.i, sum(P.marks), s.me) + (th ? row("duThem", esc(th.name), th.marks || [], th.idx, th.score, th) : "");
    var gone = "Your " + oppWord(s) + " seems to have gone. If they are not back in a few seconds, you win.";
    if (!th || (th.away && !th.done)) h += '<p class="duAway" id="duAway">' + gone + "</p>";
    if (h !== P.barHtml) { P.barHtml = h; box.innerHTML = h; }
    var opp = document.getElementById("duOpp"), c = th && th.card, oh = c && HANDLE_RE.test(c.handle || "") && canProfile() ? '<button type="button" class="duOppBtn" data-prof="' + esc(c.handle) + '" aria-label="See the profile of ' + esc(th.name) + '">👤 ' + esc(th.name) + "</button>" : "";
    if (opp && oh !== P.oppHtml) { P.oppHtml = oh; opp.innerHTML = oh; }
    var fbox = document.getElementById("duFr"), fh = frCtlHTML(d);
    if (fbox && fh !== P.frHtml) {
      var hadFocus = fbox.contains(document.activeElement);
      P.frHtml = fh; fbox.innerHTML = fh;
      if (hadFocus) { var nf = document.getElementById("duFrGo") || document.getElementById("duA") || P.root; try { nf.focus({ preventScroll: true }); } catch (x) { } }
    }
    if (th && th.idx !== P.theirIdx) { if (P.theirIdx >= 0) live(th.name + " has answered " + th.idx + " of " + n + " and has " + pts(th.score) + " points."); P.theirIdx = th.idx; }
    if (th && th.away && !th.done && !P.saidAway) { P.saidAway = true; live(gone); }
  }
  function setPhase(name, html) {
    var P = D.P; if (P.phase === name) return false; P.phase = name;
    document.getElementById("duMain").innerHTML = '<div class="duIn">' + html + "</div>";
    var foot = document.getElementById("duFoot"); foot.hidden = true; foot.innerHTML = "";
    return true;
  }
  /* is the question on screen a sudden-death one that has not opened yet? (milliseconds until it opens, or 0) */
  function tieWait(d) {
    var P = d.P, s = d.s, tb = Number(s.tiebreak) || 0;
    if (!P.rnd || !tb || !s.tb_ms || P.i !== P.qs.length - 1 || P.qs.length !== s.n) return 0;
    return Math.max(0, Number(s.tb_ms) - (Date.now() + d.off));
  }
  /* runs ten times a second: the countdown, the question clock and the time limit */
  function frame() {
    var d = D, P = d && d.P; if (!P) return; var s = d.s, n = P.qs.length;
    if (s.state === "done") return;
    if (P.i >= n) {
      setPhase("wait" + n, '<div class="duCount"><p>You have finished</p><div class="duBig">' + pts(sum(P.marks)) + " / " + n + '</div><p id="duWait" role="status" aria-live="polite"></p></div>');
      var w = document.getElementById("duWait"), th = s.them, ow = oppWord(s), t = !th || th.away ? "Your " + ow + " left the duel. Working out the result…" : th.done ? "Working out the result…" : "Waiting for " + th.name + " to finish (question " + Math.min(n, th.idx + 1) + " of " + n + ")…";
      if (w && w.textContent !== t) w.textContent = t;
      bar(); return;
    }
    var left = Number(s.starts_ms) - (Date.now() + d.off);
    if (left > 0) {
      setPhase("count", '<div class="duCount">' + (P.rnd ? '<p id="duFound"><b style="color:var(--ivory)">Opponent found!</b></p>' + vsHTML(s) : "") + "<p>" + esc(titleOf(s)) + " · " + n + ' questions</p><div class="duNum" id="duNum" aria-live="assertive"></div><p>You and ' + esc(s.them ? s.them.name : "your " + oppWord(s)) + " start at the same moment.</p></div>");
      var k = Math.ceil(left / 1000), txt = k > 3 ? "Get ready" : String(k), num = document.getElementById("duNum");
      if (num && num.textContent !== txt) { num.textContent = txt; num.style.fontSize = k > 3 ? "clamp(2.2rem,11vw,4rem)" : ""; }
      bar(); return;
    }
    var tw = tieWait(d);
    if (tw > 0) {
      var tb = Number(s.tiebreak) || 0;
      if (setPhase("tie" + tb, '<div class="duCount"><p class="duTieTag">Sudden death</p><div class="duBig" id="duTie">' + (tb === 1 ? "Tie! One more question" : tb === 2 ? "Still a tie! One more question" : "Still a tie! Last question") + "</div><p>You both have " + pts(sum(P.marks)) + " points. " +
        (tb >= 3 ? "If you are still level after this one, the faster player wins." : "The next question decides it.") + '</p><div class="duNum" id="duNum" aria-live="assertive"></div></div>')) live("Tie! One more question.");
      var k2 = String(Math.ceil(tw / 1000)), num2 = document.getElementById("duNum");
      if (num2 && num2.textContent !== k2) num2.textContent = k2;
      bar(); return;
    }
    if (P.phase !== "q" || P.shown !== P.i) showQ();
    var ql = P.deadline - Date.now(), secs = Math.max(0, Math.ceil(ql / 1000)), se = document.getElementById("duSecs"), tbar = document.getElementById("duTime");
    if (se && se.textContent !== secs + " s") { se.textContent = secs + " s"; se.classList.toggle("duLow", secs <= 5); if (secs === 10 || secs === 5) live(secs + " seconds left."); }
    if (tbar) { tbar.classList.toggle("duLow", secs <= 5); tbar.firstChild.style.width = Math.max(0, Math.min(100, ql / (P.secs * 10))) + "%"; }
    if (ql <= 0) submit(true);
  }
  function showQ() {
    var d = D, P = d.P, q = P.qs[P.i], n = P.qs.length, last = P.last, s = d.s, tb = Number(s.tiebreak) || 0, sd = P.rnd && tb > 0 && P.i >= n - tb;
    P.phase = "q"; P.shown = P.i; P.shownAt = Date.now(); P.deadline = P.shownAt + P.secs * 1000; P.opts = null; clearTimeout(P.wait); P.wait = 0;
    document.getElementById("duMain").innerHTML = '<div class="duIn">' +
      (last ? '<p class="duLast ' + mCls(last.m) + '" id="duLast">' + (last.auto ? "Time ran out. " : "") + "Question " + P.i + ": " + mIcon(last.m) + " " + (last.pick ? "right pick" : mWord(last.m)) + (last.m ? " (+" + pts(last.m) + ")" : "") + "</p>" : "") +
      '<div class="duHud"><span>' + (sd ? "Sudden death · question <b>" + (P.i + 1) + "</b>" : "Question <b>" + (P.i + 1) + "</b> of " + n) + '</span><span class="duSecs" id="duSecs">' + P.secs + ' s</span></div><div class="duTime" id="duTime"><i></i></div>' +
      '<div class="duCard"><p class="duTp" id="duTp">' + esc(q.sub ? q.sub + (q.tp ? " · " + q.tp : "") : (q.tp || titleOf(s))) + '</p><p class="duQ" id="duQ">' + esc(q.q) + "</p></div></div>";
    var foot = document.getElementById("duFoot"); foot.hidden = false;
    foot.innerHTML = '<div class="duFootIn"><div><label class="sr" for="duA">Your answer</label><textarea id="duA" rows="2" maxlength="600" placeholder="Type your answer, then press Enter" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-describedby="duQ"></textarea></div>' +
      '<div class="duFootBtns"><button class="btn gold" type="button" id="duGo">' + (P.i + 1 >= n ? "Finish" : "Next") + '</button><button class="btn ghost sm" type="button" id="duOpt">💡 Show options</button></div></div>';
    document.getElementById("duMain").scrollTop = 0;
    var a = document.getElementById("duA"); if (!P.asking) try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); }
    if (last) live((last.auto ? "Time ran out. " : "") + "Question " + P.i + " " + mWord(last.m) + ". " + (sd ? "Sudden death question." : "Question " + (P.i + 1) + " of " + n + "."));
    bar();
  }
  /* Against a random opponent the server counts an answer as missed when it arrives less than 1.2 seconds after the
     question opened (its own clock). So the app does not send one that early: 1.5 seconds after the question appeared,
     and 1.3 seconds after the server confirmed the answer before it. */
  function canSend(P) {
    var since = Date.now() - P.shownAt;
    if (since < GUARD) return false;
    if (P.ackIdx === P.i) return Date.now() - P.ackAt >= ACK;
    return since >= 4000;
  }
  function showOptions() {
    var d = D, P = d && d.P; if (!P || P.phase !== "q" || P.opts) return;
    var list = optionsFor(P.qs[P.i], d.code), box = P.root.querySelector("#duMain .duIn"), btn = document.getElementById("duOpt");
    if (!box) return;
    if (!list) { if (btn) btn.disabled = true; live("There are no options for this one. Type your best guess."); EV.toast("There are no options for this one. Type your best guess."); return; }
    P.opts = list;
    var el = document.createElement("div"); el.className = "duOpts"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Answer options");
    el.innerHTML = "<p>Pick one. A right pick counts as half a point.</p>" + list.map(function (t, i) { return '<button type="button" class="duOpt" data-pick="' + i + '"><span aria-hidden="true">' + (i + 1) + "</span><b>" + esc(t) + "</b></button>"; }).join("");
    box.appendChild(el);
    var foot = document.getElementById("duFoot"); if (foot) foot.hidden = true;      /* the four answers need the room */
    try { el.querySelector("button").focus({ preventScroll: true }); el.lastChild.scrollIntoView({ block: "nearest" }); } catch (e) { }
    live("Four options. " + list.map(function (t, i) { return (i + 1) + ": " + t; }).join(". "));
  }
  function submit(auto, picked) {
    var d = D, P = d && d.P; if (!P || P.phase !== "q" || P.i >= P.qs.length) return;
    if (!auto && Date.now() - P.shownAt < 350) return;          /* a held key or a double tap must not answer the next question */
    var isPick = picked != null && !!P.opts && P.opts[picked] != null;
    if (!auto && P.rnd && !canSend(P)) {                        /* a quick pick is kept and sent as soon as it may be */
      if (isPick && !P.wait) { var at = P.i; P.wait = setTimeout(function () { P.wait = 0; if (D === d && d.P === P && P.i === at) submit(false, picked); }, 200); }
      return;
    }
    var a = document.getElementById("duA"), v = (isPick ? P.opts[picked] : a ? a.value : "").trim().slice(0, 600), q = P.qs[P.i], s = d.s, tb = Number(s.tiebreak) || 0;
    var r = isPick ? null : EV.judge(v, q.a), m = isPick ? (P.opts[picked] === String(q.a) ? 0.5 : 0) : r.verdict === "good" ? 1 : r.verdict === "part" ? 0.5 : 0;
    var sd = P.rnd && tb > 0 && s.tb_ms && P.i === P.qs.length - 1 && P.qs.length === s.n;
    P.marks.push(m); P.said[P.i] = v; P.i++; P.last = { m: m, auto: !!auto, pick: isPick && m > 0 };
    /* a sudden-death question is timed from the moment it opened, so waiting for the other player costs nothing */
    if (sd) P.ms = (Number(s.me.ms) || 0) + Math.max(0, Math.round(Date.now() + d.off - Number(s.tb_ms)));
    else P.ms = Math.max(P.ms, Math.round(Date.now() + d.off - Number(s.starts_ms)));
    saveSaid(d.code, P.said);
    push(); frame();
  }
  /* tell the server how far I am. Every message carries all my marks so far, so a lost one is healed by the next. */
  function push() {
    var d = D, P = d && d.P; if (!P) return;
    if (P.pushing) { P.again = true; return; }
    P.pushing = true; P.again = false; var idx = P.i;
    call("eduverse_duel_progress", { p_code: d.code, p_idx: idx, p_marks: P.marks.slice(0, idx), p_ms: P.ms }).then(function (s) {
      P.pushing = false; if (d !== D) return;
      if (s) take(s);
      if (D === d && d.P === P && (P.again || P.i > idx)) push();
    }, function () { P.pushing = false; });       /* the regular check (take) sends it again while the duel is playing */
  }

  /* ------------------------------------------------------------------ routes, back button, entry points ------------------------------------------------------------------ */
  var parse0 = EV.parse;
  EV.parse = function () {
    var h = (location.hash || "").slice(1), m;
    if (h === "duel") return { name: "duel" };
    if (h === "duel-ranked") return { name: "duelq" };
    if ((m = /^duel-review-([A-Za-z0-9]{6})$/.exec(h))) return { name: "duelrev", code: m[1].toUpperCase() };
    if ((m = /^duel-([A-Za-z0-9]{1,12})$/.exec(h))) return { name: "duelgo", code: m[1].toUpperCase() };
    return parse0.apply(this, arguments);
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments), n = EV.route && EV.route.name; if (n === "duel" || n === "duelgo" || n === "duelq" || n === "duelrev") c.label = "1v1 duel"; return c; };
  if (EV.backnav) {
    var up = function () { return { to: "#squad", label: "Study squads" }; };
    EV.backnav.parent("duel", up); EV.backnav.parent("duelgo", up); EV.backnav.parent("duelq", function () { return { to: "#duel", label: "1v1 duel", force: true }; });
    EV.backnav.title("duel", function () { return "1v1 duel"; }); EV.backnav.title("duelgo", function () { return "1v1 duel"; }); EV.backnav.title("duelq", function () { return "1v1 duel"; });
    EV.backnav.key("duelgo", function () { return "duel"; }); EV.backnav.key("duelq", function () { return "duel"; });
    EV.backnav.parent("duelrev", function () { return { to: "#duel", label: "1v1 duel", force: true }; }); EV.backnav.title("duelrev", function () { return "Match review"; }); EV.backnav.key("duelrev", function () { return "duel"; });
    /* the phone's Back button asks before leaving a running duel */
    EV.backnav.overlay({ id: "duel", isOpen: function () { return !!document.getElementById("duRoot"); }, close: leave });
  }
  function startHTML() { return '<a class="btn teal sm duStart" href="#duel" data-duel-start>⚔️ 1v1 duel</a>'; }
  /* a "1v1 duel" button on the Squads page. That page draws itself more than once, so the button is put back each time. */
  var squad0 = V.squad;
  if (squad0) V.squad = function (el) {
    var out = squad0.apply(this, arguments);
    try {
      var add = function () {
        if (!EV.route || EV.route.name !== "squad") { mo.disconnect(); return; }
        var head = el.querySelector(".pageHead");
        if (head && !head.querySelector("#duSquad")) head.insertAdjacentHTML("beforeend", '<div class="row" id="duSquad">' + startHTML() + '<span class="small muted">Race one friend through the same questions.</span></div>');
      };
      var mo = new MutationObserver(add); mo.observe(el, { childList: true, subtree: true }); add();
    } catch (e) { if (window.console) console.error(e); }
    return out;
  };

  /* true while the student is looking for an opponent, in a countdown or in a running duel (not in a lobby that waits for a friend, not on results).
     Other pop-ups (a friend's challenge, for example) ask this so they never appear on top of a duel. */
  function busy() {
    if (Q && Q.alive && (Q.state === "search" || Q.state === "consent")) return true;
    if (document.getElementById("duRoot")) return true;
    var s = D && D.alive && D.s;
    return !!(s && s.role !== "visitor" && (s.state === "countdown" || s.state === "playing"));
  }
  EV.duel = { open: function () { EV.go("duel"); }, startHTML: startHTML, choose: choose, state: function () { return D; }, queue: function () { return Q; }, ranked: ranked, friendDuel: friendDuel, busy: busy, log: logList };
})();
