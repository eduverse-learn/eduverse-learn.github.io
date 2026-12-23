/* EduVerse · duel.js: 1v1 quiz duels. Needs server-changes/duels.sql.
   Two students race through the same 5, 7 or 10 flashcard questions at the same time. One makes a duel and sends the link
   (site#duel-CODE); the friend opens it, both press Ready, the server sets one start time and both screens count down to it.
   Answers are typed and checked on the device with EV.judge() (grade.js). Only marks (1, 0.5, 0), the running score and the
   time go to the server: what a student types never leaves their device, so nobody sees another student's words.
   The site has no live channel, so "live" means asking eduverse_duel_state about every 1.5 seconds while a duel runs
   (4 seconds in the lobby and on the results page; never while the tab is hidden).
   Scores are worked out in the browser, so this is a friendly game: it gives no XP.
   Pages: #duel (start a duel, join with a code, my recent duels) and #duel-<CODE>.
   Other code can use: EV.duel.open() and EV.duel.startHTML() (a small "1v1 duel" button to place anywhere). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.judge) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var QSECS = 25, FAST = 1500, SLOW = 4000, COUNTS = [5, 7, 10], CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
  var D = null;                                   /* the duel page that is open now */
  var NEW = { ref: "", n: 7, busy: false };       /* the "start a duel" form */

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

  /* choose the questions: a spread from easy to hard, as indexes into the subject's deck (the same idea as squad challenges).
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
  /* the subject of a duel, only when this device has exactly the same deck (else the question numbers would not match) */
  function deckOf(s) { var o = s && EV.BYREF[s.ref]; return o && EV.cardsFor(o).length === s.deck ? o : null; }

  /* my recent duels, kept on this device only */
  function remember(code, patch) {
    var list = ST.duels = Array.isArray(ST.duels) ? ST.duels : [], it = list.filter(function (x) { return x.c === code; })[0];
    if (!it) { it = { c: code, t: Date.now() }; list.unshift(it); }
    Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
    if (list.length > 10) list.length = 10;
    if (EV.save) EV.save();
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
    ".duTop{padding:10px 14px;border-bottom:1px solid var(--rim2);background:var(--deck)}.duTopIn{max-width:720px;margin:0 auto;display:grid;gap:8px}" +
    ".duHead{display:flex;align-items:center;gap:10px}.duHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.92rem}" +
    ".duHead button{font:inherit;font-size:.84rem;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);cursor:pointer}" +
    ".duRow{display:grid;grid-template-columns:minmax(0,5.6em) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:.82rem}.duRow .duNm{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.duRow.duMe .duNm{color:var(--gold)}.duRow .duPt{font-variant-numeric:tabular-nums;color:var(--dim);white-space:nowrap}.duRow .duPt b{color:var(--ivory)}" +
    ".duSeg{display:flex;gap:3px}.duSeg i{flex:1;height:12px;border-radius:4px;background:var(--deck3);border:1px solid transparent}.duSeg i.duG{background:var(--ok)}.duSeg i.duP{background:var(--gold)}.duSeg i.duM{background:var(--bad)}.duSeg i.duCur{border-color:var(--ivory)}" +
    ".duAway{margin:0;font-size:.8rem;color:var(--warn)}" +
    ".duMain{flex:1;min-height:0;overflow:auto;padding:16px 14px;display:flex;justify-content:center}.duIn{width:100%;max-width:720px;display:grid;gap:12px;align-content:start}" +
    ".duHud{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.84rem;color:var(--dim)}.duHud b{color:var(--gold)}.duHud .duSecs{font-variant-numeric:tabular-nums;font-weight:700;color:var(--ivory)}.duHud .duSecs.duLow{color:var(--bad)}" +
    ".duTime{height:8px;border-radius:99px;background:var(--deck3);overflow:hidden}.duTime i{display:block;height:100%;width:100%;border-radius:99px;background:var(--teal)}.duTime.duLow i{background:var(--bad)}" +
    ".duCard{background:var(--deck2);border:1px solid var(--rim2);border-radius:16px;padding:16px}.duTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold);margin:0 0 6px}.duQ{font-size:1.2rem;line-height:1.45;margin:0;overflow-wrap:anywhere}" +
    ".duLast{margin:0;font-size:.86rem;font-weight:600}.duLast.duG{color:var(--ok)}.duLast.duP{color:var(--gold)}.duLast.duM{color:var(--bad)}" +
    ".duFoot{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--rim2);background:var(--deck)}.duFootIn{max-width:720px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end}" +
    "#duA{width:100%;box-sizing:border-box;min-height:52px;max-height:120px;font:500 16px/1.4 var(--body);padding:12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);resize:none}#duA:focus{outline:2px solid var(--gold);outline-offset:1px}" +
    ".duCount{display:grid;gap:10px;justify-items:center;text-align:center;align-content:center;min-height:50vh}.duCount .duNum{font-family:var(--display);font-weight:800;font-size:clamp(4.5rem,24vw,9rem);line-height:1;color:var(--gold)}.duCount p{margin:0;color:var(--dim)}" +
    ".duBig{font-family:var(--display);font-weight:800;font-size:2.6rem;line-height:1}";
  function css() { if (document.getElementById("duStyle")) return; var st = document.createElement("style"); st.id = "duStyle"; st.textContent = CSS; document.head.appendChild(st); }
  css();

  /* ------------------------------------------------------------------ #duel: start a duel ------------------------------------------------------------------ */
  var NOXP = '<p class="duNote">Duels are a friendly game between friends. They do not give XP.</p>';
  function howHTML() {
    return '<ul class="duHow"><li>You both get the same questions at the same time.</li><li>Type each answer and press Enter. You have ' + QSECS + ' seconds for each question.</li>' +
      '<li>EduVerse checks the key words, so write the important facts.</li><li>Most points wins. If the points are equal, the faster player wins.</li></ul>';
  }
  function recentHTML() {
    var list = (Array.isArray(ST.duels) ? ST.duels : []).filter(function (x) { return x && CODE_RE.test(x.c || ""); });
    if (!list.length) return '<p class="duNote">Your duels on this device will show here.</p>';
    return list.map(function (x) {
      var o = EV.BYREF[x.r], age = Date.now() - (x.t || 0), line;
      if (x.w) line = (x.w === "w" ? "You won" : x.w === "l" ? "You lost" : "A tie") + " · " + pts(x.me) + " to " + pts(x.th) + (x.nm ? " against " + esc(x.nm) : "");
      else line = age < 30 * 60000 ? "Not finished yet" : "Not finished";
      var open = (x.w && age < 24 * 3600000) || (!x.w && age < 30 * 60000);
      return '<div class="duRec"><div><b>' + esc(subjName(o)) + '</b><small>' + line + " · " + (x.n || 7) + " questions · " + esc(new Date(x.t || Date.now()).toLocaleDateString(undefined, { day: "numeric", month: "short" })) + "</small></div>" +
        (open ? '<a class="btn sm" href="#duel-' + esc(x.c) + '" aria-label="Open the ' + esc(subjName(o)) + ' duel">Open</a>' : "") + "</div>";
    }).join("");
  }
  V.duel = function (el) {
    stop();
    var list = decks();
    if (!NEW.ref && list.length) { var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(function (o) { return o && list.indexOf(o) >= 0; })[0]; NEW.ref = (rec || list[0]).ref; }
    var h = '<div class="in page duPage"><div class="pageHead"><span class="eyebrow"><b>Play a friend</b></span><h1>1v1 duel</h1><p class="sub">Race one friend through the same flashcard questions at the same time. Make a duel, send the link, press Ready and go.</p></div>';
    if (!LV.hasSession()) { el.innerHTML = h + '<div class="empty"><b>Sign in to play a duel</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>'; return; }
    h += '<div class="grid g2"><div class="card stack"><h3>⚔️ Start a duel</h3>' +
      '<label class="field" for="duRef">Subject<select id="duRef">' + list.map(function (o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === NEW.ref ? " selected" : "") + ">" + esc(subjName(o)) + "</option>"; }).join("") + "</select></label>" +
      '<label class="field" for="duN">Questions<select id="duN">' + COUNTS.map(function (n) { return '<option value="' + n + '"' + (n === NEW.n ? " selected" : "") + ">" + n + " questions</option>"; }).join("") + "</select></label>" +
      '<div class="row"><button class="btn gold" type="button" id="duCreate">Make my duel link</button></div><p class="duMsg" id="duNewMsg" role="status" aria-live="polite"></p></div>' +
      '<div class="card stack"><h3>Join with a code</h3><p class="duNote">Did a friend send you a 6-character duel code? Type it here. A duel link opens the duel by itself.</p>' +
      '<label class="field" for="duCode">Duel code<input id="duCode" maxlength="6" placeholder="ABC234" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"></label>' +
      '<div class="row"><button class="btn teal" type="button" id="duJoinCode">Open the duel</button></div><p class="duMsg" id="duCodeMsg" role="status" aria-live="polite"></p></div></div>' +
      '<div class="card stack" style="margin-top:14px"><h3>How a duel works</h3>' + howHTML() + NOXP + "</div>" +
      '<div class="card stack" style="margin-top:14px"><h3>My recent duels</h3>' + recentHTML() + "</div></div>";
    el.innerHTML = h;
    var page = el.firstChild;
    function msg(id, t, bad) { var m = $(id, page); if (m) { m.textContent = t; m.className = "duMsg" + (bad ? " duBad" : ""); } }
    function openCode() {
      var c = $("#duCode", page).value.trim().toUpperCase();
      if (!CODE_RE.test(c)) { msg("#duCodeMsg", "A duel code has 6 letters and numbers. Check it and try again.", true); return; }
      EV.go("duel-" + c);
    }
    page.addEventListener("change", function (e) { if (e.target.id === "duRef") NEW.ref = e.target.value; if (e.target.id === "duN") NEW.n = +e.target.value; });
    page.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "duCode") { e.preventDefault(); openCode(); } });
    page.addEventListener("click", function (e) {
      if (e.target.closest("#duJoinCode")) { openCode(); return; }
      if (!e.target.closest("#duCreate") || NEW.busy) return;
      var o = EV.BYREF[$("#duRef", page).value]; if (!o) return;
      NEW.ref = o.ref; NEW.n = +$("#duN", page).value;
      var ch = choose(o, NEW.n), btn = $("#duCreate", page); NEW.busy = true; btn.disabled = true; msg("#duNewMsg", "Making your duel…");
      rpc("eduverse_duel_create", { p_ref: o.ref, p_picks: ch.picks, p_deck: ch.deck, p_title: subjName(o) }).then(function (code) {
        NEW.busy = false;
        if (!CODE_RE.test(String(code || ""))) { btn.disabled = false; msg("#duNewMsg", "Something went wrong. Please try again.", true); return; }
        remember(code, { r: o.ref, n: NEW.n, t: Date.now() }); EV.go("duel-" + code);
      }, function (er) { NEW.busy = false; btn.disabled = false; msg("#duNewMsg", er.setup ? "Duels are almost ready. The database step has not been finished yet. Please check back soon." : er.message, true); });
    });
  };

  /* ------------------------------------------------------------------ #duel-<CODE>: one duel ------------------------------------------------------------------ */
  V.duelgo = function (el, r) {
    stop();
    var code = String(r.code || "").toUpperCase();
    el.innerHTML = '<div class="in page duPage"><div id="duBody"></div><p class="duMsg" id="duNet" role="status" aria-live="polite"></p></div>';
    if (!LV.hasSession()) { $("#duBody", el).innerHTML = '<div class="empty"><b>Sign in to play this duel</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div>'; return; }
    D = { code: code, el: el, s: null, off: 0, rtt: 0, synced: false, t: 0, fails: 0, busy: false, alive: true, doneAt: 0, html: null, P: null, act: false, note: "" };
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
    d.s = s; d.gone = false;
    if (s.state === "done" && !d.doneAt) d.doneAt = Date.now();
    paint();
    var P = d.P;
    if (P && s.me && s.state === "playing" && s.me.idx < P.i && !P.pushing) push();   /* an answer did not reach the server: send it again */
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && D) poll(); });
  window.addEventListener("online", function () { if (D) poll(); });

  function headHTML(title, sub) { return '<div class="pageHead"><span class="eyebrow"><b>1v1 duel</b></span><h1>' + title + "</h1>" + (sub ? '<p class="sub">' + sub + "</p>" : "") + "</div>"; }
  function emptyHTML(b, span, btn) { return headHTML("1v1 duel", "") + '<div class="empty"><b>' + b + "</b><span>" + span + "</span>" + (btn || '<a class="btn gold sm" href="#duel">Start a new duel</a>') + "</div>"; }
  function aboutHTML(s) { return esc(subjName(EV.BYREF[s.ref])) + " · " + s.n + " questions · " + QSECS + " seconds each"; }
  function oldHTML() { return emptyHTML("This duel needs the newest EduVerse", "Your device has an older copy of this subject, so the questions would not match. Reload the page and open the link again.", '<button class="btn gold sm" type="button" id="duReload">Reload the page</button>'); }

  function visitorHTML(s) {
    if (s.state !== "lobby" || s.full) return emptyHTML("This duel is full", "A duel is for two players, and this one already has both. You can start your own and send the link to a friend.");
    if (s.expired) return emptyHTML("This duel link has expired", "A duel link works for 30 minutes. Ask your friend for a new one, or start your own.");
    if (!deckOf(s)) return oldHTML();
    return headHTML(esc(s.host) + " challenged you to a duel", aboutHTML(s)) +
      '<div class="card stack"><h3>⚔️ Ready to play?</h3>' + howHTML() + '<div class="row"><button class="btn gold" type="button" id="duJoin">Join the duel</button><a class="btn ghost" href="#duel">Not now</a></div>' +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note) + "</p>" + NOXP + "</div>";
  }
  function lobbyHTML(s) {
    if (s.expired) return emptyHTML("This duel link has expired", "A duel link works for 30 minutes. Start a new duel and send the new link.");
    if (!deckOf(s)) return oldHTML();
    var th = s.them, me = s.me, url = linkOf(s.code), say;
    if (!th) say = "Waiting for your friend to open the link.";
    else if (me.ready && th.ready) say = th.here ? "Both ready. Starting…" : "Waiting for " + th.name + " to come back to this page.";
    else if (me.ready) say = "You are ready. Waiting for " + th.name + " to press Ready.";
    else if (th.ready) say = th.name + " is ready. Press Ready to start.";
    else say = th.name + " is here. Press Ready when you are.";
    var h = headHTML("Duel lobby", aboutHTML(s)) + '<div class="card stack">';
    if (!th) h += '<h3>Send this link to one friend</h3><div class="duLinkRow"><label class="field" for="duLink">Duel link<input id="duLink" readonly value="' + esc(url) + '"></label>' +
      '<button class="btn teal" type="button" id="duCopy">Copy link</button><button class="btn" type="button" id="duShare">Share</button></div>' +
      '<div><div class="small muted">Or tell them the code</div><div class="sqCode">' + esc(s.code) + '</div></div><p class="duNote">The link works for 30 minutes and for one friend.</p>';
    h += '<div class="duWho duMe"><div><b>' + esc(me.name) + ' (you)</b><small>' + (s.role === "creator" ? "Made this duel" : "Joined with the link") + '</small></div><span class="pill ' + (me.ready ? "ok" : "") + '">' + (me.ready ? "✓ Ready" : "Not ready yet") + "</span></div>" +
      (th ? '<div class="duWho"><div><b>' + esc(th.name) + "</b><small>" + (th.here ? "On this page now" : "Away from the page") + '</small></div><span class="pill ' + (th.ready ? "ok" : "") + '">' + (th.ready ? "✓ Ready" : "Not ready yet") + "</span></div>"
        : '<div class="duWho"><div><b>Your friend</b><small>Has not opened the link yet</small></div><span class="pill">Waiting</span></div>') +
      '<div class="row"><button class="btn gold" type="button" id="duReady"' + (me.ready ? " disabled" : "") + ">" + (me.ready ? "✓ You are ready" : "I am ready") + '</button><a class="btn ghost" href="#duel">Leave</a></div>' +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note || say) + "</p></div>" +
      '<div class="card stack" style="margin-top:14px"><h3>How a duel works</h3>' + howHTML() + NOXP + "</div>";
    return h;
  }
  function resultsHTML(s) {
    var o = EV.BYREF[s.ref], th = s.them, me = s.me, n = s.n, w = s.winner, name = th ? th.name : "Your friend", title, why = "";
    var cs = o ? EV.cardsFor(o) : [], qs = (s.picks || []).map(function (i) { return cs[i]; }), mine = said(s.code);
    title = w === "me" ? "You won! 🏆" : w === "tie" ? "It is a tie!" : esc(name) + " won this one";
    if (!th) why = "Your friend is no longer in this duel.";
    else if (me.done && !th.done) why = esc(name) + " left before the end, so the win is yours.";
    else if (!me.done && th.done) why = "You did not finish, so " + esc(name) + " takes this one.";
    else if (!me.done && !th.done) why = "Time ran out before either of you finished.";
    else if (Number(me.score) === Number(th.score) && w !== "tie") why = "The points are equal, so the faster player wins.";
    else if (w === "tie") why = "Same points and the same time. Play again to settle it.";
    function row(nm, p, isMe) {
      return '<div class="duScore' + ((isMe && w === "me") || (!isMe && w === "them") ? " duWin" : "") + '"><span aria-hidden="true">' + ((isMe && w === "me") || (!isMe && w === "them") ? "🏆" : "⚔️") + "</span><div><b>" + nm + '</b><div class="small muted">' +
        (p.done ? "Time " + mmss(p.ms) : "Answered " + p.idx + " of " + n) + '</div></div><span class="duPts">' + pts(p.score) + " / " + n + "</span></div>";
    }
    var rm;
    if (s.rematch_code && !s.rematch_mine) rm = '<p class="duMsg" style="color:var(--gold)"><b>' + esc(name) + ' wants a rematch!</b></p><div class="row"><button class="btn gold" type="button" id="duRematch">Join the rematch</button><a class="btn ghost" href="#duel">Back</a></div>';
    else if (s.rematch_code) rm = '<div class="row"><a class="btn gold" href="#duel-' + esc(s.rematch_code) + '" id="duRematchGo">Go to your rematch</a><a class="btn ghost" href="#duel">Back</a></div>';
    else rm = '<div class="row"><button class="btn gold" type="button" id="duRematch">Rematch</button><a class="btn ghost" href="#duel">Back</a></div>';
    var h = headHTML(title, esc(subjName(o)) + " · " + n + " questions") +
      '<div class="card stack">' + row("You", me, true) + (th ? row(esc(name), th, false) : "") + (why ? '<p class="duNote">' + why + "</p>" : "") + rm +
      '<p class="duMsg' + (D.note ? " duBad" : "") + '" id="duSay" role="status" aria-live="polite">' + esc(D.note) + "</p>" + NOXP + "</div>";
    if (qs.length && qs.every(Boolean)) {
      h += '<div class="card stack" style="margin-top:14px"><h3>The questions</h3>' + qs.map(function (q, k) {
        var a = (me.marks || [])[k], b = th ? (th.marks || [])[k] : undefined;
        function pill(who, m) { return m === undefined ? '<span class="pill">' + who + ": no answer</span>" : '<span class="pill ' + (m >= 1 ? "ok" : m > 0 ? "gold" : "bad") + '">' + who + ": " + mIcon(+m) + " " + mWord(+m) + "</span>"; }
        return '<div class="duRev"><p><b>' + (k + 1) + ". " + esc(q.q) + '</b></p><div class="duPills">' + pill("You", a) + (th ? pill(esc(name), b) : "") + "</div>" +
          (a !== undefined && typeof mine[k] === "string" ? '<p class="duMine">You wrote: ' + esc(mine[k] || "(nothing)") + "</p>" : "") +
          "<p>Answer: " + esc(q.a) + "</p></div>";
      }).join("") + "</div>";
    }
    return h;
  }
  function paint() {
    var d = D; if (!d || !d.alive) return; var s = d.s, body = $("#duBody", d.el), net = $("#duNet", d.el); if (!body) return;
    var html;
    if (d.setup) html = emptyHTML("Duels are almost ready", "The duel database step has not been finished yet. Please check back soon.", '<a class="btn gold sm" href="#squad">Study squads</a>');
    else if (d.gone) html = emptyHTML("We could not find this duel", "The link or code may be wrong, or the duel is more than a day old.");
    else if (!s) html = d.err ? emptyHTML("Could not open the duel", esc(d.err), '<button class="btn gold sm" type="button" id="duRetry">Try again</button>') : headHTML("1v1 duel", "") + '<div class="empty"><b>Opening the duel…</b></div>';
    else if (s.role === "visitor") html = visitorHTML(s);
    else if (s.state === "lobby") html = lobbyHTML(s);
    else if (s.state === "done") {
      if (d.P) d.toTop = true;
      closeStage(d);
      if (!d.saved) { d.saved = true; remember(s.code, { r: s.ref, n: s.n, w: s.winner === "me" ? "w" : s.winner === "tie" ? "t" : "l", me: Number(s.me.score), th: s.them ? Number(s.them.score) : 0, nm: s.them ? s.them.name : "" }); }
      html = resultsHTML(s);
    } else if (!deckOf(s) || !stage()) html = oldHTML();
    else html = headHTML("Duel in progress", aboutHTML(s)) + '<div class="empty"><b>Your duel is on</b><span>The questions are on the screen in front of this page.</span></div>';
    if (html !== d.html) {
      var act = document.activeElement, id = act && body.contains(act) ? act.id : "";
      d.html = html; body.innerHTML = html;
      if (id) { var again = document.getElementById(id); if (again && !again.disabled) try { again.focus(); } catch (e) { } }
      if (d.toTop) {       /* the duel just ended: show the result from the top and put the keyboard on its heading */
        d.toTop = false; var h1 = body.querySelector("h1");
        try { window.scrollTo(0, 0); if (h1) { h1.tabIndex = -1; h1.style.outline = "none"; h1.focus({ preventScroll: true }); } } catch (e) { }
      }
    }
    if (net) net.textContent = s && d.err ? "Connection problem. Trying again…" : "";
    if (d.P) bar();
  }
  function onClick(e) {
    var d = D, t = e.target; if (!d) return;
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
    if (t.closest("#duRematch")) {
      var s0 = d.s, o = s0 && deckOf(s0); if (!o) { d.note = "Reload the page to get the newest EduVerse, then try again."; d.html = null; paint(); return; }
      var ch = choose(o, s0.n, s0.picks || []);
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
      var o = deckOf(s), cs = o ? EV.cardsFor(o) : [], qs = (s.picks || []).map(function (i) { return cs[i]; });
      if (!o || qs.length !== s.n || !qs.every(Boolean)) return false;
      var root = document.createElement("div"); root.id = "duRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "1v1 duel"); root.tabIndex = -1;
      root.innerHTML = '<div class="duTop"><div class="duTopIn"><div class="duHead"><b>⚔️ ' + esc(subjName(o)) + '</b><button type="button" id="duX">Leave</button></div><div id="duBar"></div></div></div>' +
        '<div class="duMain" id="duMain"></div><div class="duFoot" id="duFoot" hidden></div><p class="sr" id="duLive" role="status" aria-live="polite"></p>';
      var old = document.getElementById("duRoot"); if (old) old.remove();
      document.body.appendChild(root); document.body.classList.add("duOpen");
      try { root.focus({ preventScroll: true }); } catch (e) { }      /* the keyboard and screen readers move into the duel */
      d.P = { root: root, o: o, qs: qs, i: Math.min(s.n, s.me.idx || 0), marks: (s.me.marks || []).slice(0, s.me.idx || 0).map(Number), said: said(s.code), phase: "", shown: -1, ms: s.me.ms || 0, last: null, theirIdx: -1, pushing: false, again: false };
      root.addEventListener("click", function (e) {
        if (e.target.closest("#duGo")) { submit(false); return; }
        if (e.target.closest("#duX")) leave();
      });
      root.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && e.target.id === "duA" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) submit(false); return; }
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
    if (s.me.idx > P.i) { P.i = Math.min(s.n, s.me.idx); P.marks = (s.me.marks || []).slice(0, P.i).map(Number); P.last = null; }   /* the server is ahead (this duel is open twice) */
    frame();
    return true;
  }
  function closeStage(d) {
    var P = d && d.P; if (!P) return; d.P = null;
    clearInterval(P.loop);
    var vv = window.visualViewport; if (vv && P.fit) { vv.removeEventListener("resize", P.fit); vv.removeEventListener("scroll", P.fit); }
    if (P.root && P.root.parentNode) P.root.parentNode.removeChild(P.root);
    document.body.classList.remove("duOpen");
  }
  function leave() {
    var d = D; if (!d || !d.P) return;
    if (d.P.i < d.P.qs.length && !window.confirm("Leave the duel? Your friend will win this one.")) return;
    EV.go("duel");
  }
  function live(t) { var el = document.getElementById("duLive"); if (el && t) el.textContent = t; }
  /* the live bar: both players' progress and points */
  function bar() {
    var d = D, P = d && d.P, s = d && d.s; if (!P || !s) return;
    var n = P.qs.length, th = s.them, box = document.getElementById("duBar"); if (!box) return;
    function row(cls, name, marks, idx, score) {
      var seg = ""; for (var k = 0; k < n; k++) seg += '<i class="' + (k < marks.length ? mCls(+marks[k]) : k === idx ? "duCur" : "") + '"></i>';
      return '<div class="duRow ' + cls + '"><span class="duNm">' + name + '</span><span class="duSeg" aria-hidden="true">' + seg + '</span><span class="duPt">' + Math.min(idx, n) + "/" + n + " · <b>" + pts(score) + "</b> pts</span></div>";
    }
    var h = row("duMe", "You", P.marks, P.i, sum(P.marks)) + (th ? row("duThem", esc(th.name), th.marks || [], th.idx, th.score) : "");
    if (!th || (th.away && !th.done)) h += '<p class="duAway" id="duAway">Your friend left the duel. You can still finish.</p>';
    if (h !== P.barHtml) { P.barHtml = h; box.innerHTML = h; }
    if (th && th.idx !== P.theirIdx) { if (P.theirIdx >= 0) live(th.name + " has answered " + th.idx + " of " + n + " and has " + pts(th.score) + " points."); P.theirIdx = th.idx; }
    if (th && th.away && !th.done && !P.saidAway) { P.saidAway = true; live("Your friend left the duel. You can still finish."); }
  }
  function setPhase(name, html) {
    var P = D.P; if (P.phase === name) return false; P.phase = name;
    document.getElementById("duMain").innerHTML = '<div class="duIn">' + html + "</div>";
    var foot = document.getElementById("duFoot"); foot.hidden = true; foot.innerHTML = "";
    return true;
  }
  /* runs ten times a second: the countdown, the question clock and the time limit */
  function frame() {
    var d = D, P = d && d.P; if (!P) return; var s = d.s, n = P.qs.length;
    if (s.state === "done") return;
    if (P.i >= n) {
      setPhase("wait", '<div class="duCount"><p>You have finished</p><div class="duBig">' + pts(sum(P.marks)) + " / " + n + '</div><p id="duWait" role="status" aria-live="polite"></p></div>');
      var w = document.getElementById("duWait"), th = s.them, t = !th || th.away ? "Your friend left the duel. Working out the result…" : th.done ? "Working out the result…" : "Waiting for " + th.name + " to finish (question " + Math.min(n, th.idx + 1) + " of " + n + ")…";
      if (w && w.textContent !== t) w.textContent = t;
      bar(); return;
    }
    var left = Number(s.starts_ms) - (Date.now() + d.off);
    if (left > 0) {
      setPhase("count", '<div class="duCount"><p>' + esc(subjName(P.o)) + " · " + n + ' questions</p><div class="duNum" id="duNum" aria-live="assertive"></div><p>You and ' + esc(s.them ? s.them.name : "your friend") + " start at the same moment.</p></div>");
      var k = Math.ceil(left / 1000), txt = k > 3 ? "Get ready" : String(k), num = document.getElementById("duNum");
      if (num && num.textContent !== txt) { num.textContent = txt; num.style.fontSize = k > 3 ? "clamp(2.2rem,11vw,4rem)" : ""; }
      bar(); return;
    }
    if (P.phase !== "q" || P.shown !== P.i) showQ();
    var ql = P.deadline - Date.now(), secs = Math.max(0, Math.ceil(ql / 1000)), se = document.getElementById("duSecs"), tb = document.getElementById("duTime");
    if (se && se.textContent !== secs + " s") { se.textContent = secs + " s"; se.classList.toggle("duLow", secs <= 5); if (secs === 10 || secs === 5) live(secs + " seconds left."); }
    if (tb) { tb.classList.toggle("duLow", secs <= 5); tb.firstChild.style.width = Math.max(0, Math.min(100, ql / (QSECS * 10))) + "%"; }
    if (ql <= 0) submit(true);
  }
  function showQ() {
    var d = D, P = d.P, q = P.qs[P.i], n = P.qs.length, last = P.last;
    P.phase = "q"; P.shown = P.i; P.shownAt = Date.now(); P.deadline = P.shownAt + QSECS * 1000;
    document.getElementById("duMain").innerHTML = '<div class="duIn">' +
      (last ? '<p class="duLast ' + mCls(last.m) + '" id="duLast">' + (last.auto ? "Time ran out. " : "") + "Question " + P.i + ": " + mIcon(last.m) + " " + mWord(last.m) + (last.m ? " (+" + pts(last.m) + ")" : "") + "</p>" : "") +
      '<div class="duHud"><span>Question <b>' + (P.i + 1) + "</b> of " + n + '</span><span class="duSecs" id="duSecs">' + QSECS + ' s</span></div><div class="duTime" id="duTime"><i></i></div>' +
      '<div class="duCard"><p class="duTp">' + esc(q.tp || subjName(P.o)) + '</p><p class="duQ" id="duQ">' + esc(q.q) + "</p></div></div>";
    var foot = document.getElementById("duFoot"); foot.hidden = false;
    foot.innerHTML = '<div class="duFootIn"><div><label class="sr" for="duA">Your answer</label><textarea id="duA" rows="2" maxlength="600" placeholder="Type your answer, then press Enter" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-describedby="duQ"></textarea></div>' +
      '<button class="btn gold" type="button" id="duGo">' + (P.i + 1 >= n ? "Finish" : "Next") + "</button></div>";
    document.getElementById("duMain").scrollTop = 0;
    var a = document.getElementById("duA"); try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); }
    if (last) live((last.auto ? "Time ran out. " : "") + "Question " + P.i + " " + mWord(last.m) + ". Question " + (P.i + 1) + " of " + n + ".");
    bar();
  }
  function submit(auto) {
    var d = D, P = d && d.P; if (!P || P.phase !== "q" || P.i >= P.qs.length) return;
    if (!auto && Date.now() - P.shownAt < 350) return;          /* a held key or a double tap must not answer the next question */
    var a = document.getElementById("duA"), v = (a ? a.value : "").trim().slice(0, 600), q = P.qs[P.i];
    var r = EV.judge(v, q.a), m = r.verdict === "good" ? 1 : r.verdict === "part" ? 0.5 : 0;
    P.marks.push(m); P.said[P.i] = v; P.i++; P.last = { m: m, auto: !!auto };
    P.ms = Math.max(P.ms, Math.round(Date.now() + d.off - Number(d.s.starts_ms)));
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
    if ((m = /^duel-([A-Za-z0-9]{1,12})$/.exec(h))) return { name: "duelgo", code: m[1].toUpperCase() };
    return parse0.apply(this, arguments);
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments), n = EV.route && EV.route.name; if (n === "duel" || n === "duelgo") c.label = "1v1 duel"; return c; };
  if (EV.backnav) {
    var up = function () { return { to: "#squad", label: "Study squads" }; };
    EV.backnav.parent("duel", up); EV.backnav.parent("duelgo", up);
    EV.backnav.title("duel", function () { return "1v1 duel"; }); EV.backnav.title("duelgo", function () { return "1v1 duel"; });
    EV.backnav.key("duelgo", function () { return "duel"; });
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

  EV.duel = { open: function () { EV.go("duel"); }, startHTML: startHTML, choose: choose, state: function () { return D; } };
})();
