/* EduVerse · tests-play.js: playing a student-made test, flashcard set or revision sheet, and the Report button.
   Part of tests.js (see the top of that file). Page: #test-<id or link code>. Also EV.tests.play(key, {onFinish}). */
(function () {
"use strict";
var EV = window.EV;
if (!EV || !EV.tests || !EV.tests._) return;
var T = EV.tests, U = T._, $ = EV.$, esc = EV.esc, V = EV.views, KINDS = U.KINDS, fmt = U.fmt, rpc = U.rpc;
var REASONS = ["Inappropriate", "Hate or bullying", "Dangerous", "Wrong or misleading", "Spam", "Other"];

var css = document.createElement("style");
css.textContent =
  ".tpWrap{display:grid;gap:16px;max-width:760px}.tpWrap h1{font-size:clamp(1.5rem,5vw,2.2rem);margin:0;line-height:1.15;overflow-wrap:anywhere}" +
  ".tpBox{border-radius:var(--r);background:var(--deck);border:1px solid var(--rim);padding:20px;display:grid;gap:14px;min-width:0}" +
  ".tpBox h2{margin:0;font-size:1.2rem;line-height:1.4;font-weight:700;overflow-wrap:anywhere}.tpBox p{margin:0;line-height:1.6;overflow-wrap:anywhere}" +
  ".tpTop{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}.tpTime{font-weight:700;font-size:1rem;font-family:var(--mono,monospace);padding:6px 12px;border-radius:999px;border:1px solid var(--rim2)}.tpTime.low{color:var(--bad);border-color:var(--bad)}" +
  ".tpOpts{display:grid;gap:10px;border:0;margin:0;padding:0}.tpOpts legend{position:absolute;left:-9999px}" +
  ".tpOpt{display:flex;gap:12px;align-items:flex-start;min-height:48px;padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);cursor:pointer;line-height:1.45;overflow-wrap:anywhere}" +
  ".tpOpt:hover{border-color:var(--rim2)}.tpOpt input{margin-top:3px;accent-color:var(--gold);width:18px;height:18px;flex:none}.tpOpt:has(input:checked){border-color:var(--goldline);background:var(--goldsoft)}" +
  ".tpOpt b{flex:none;color:var(--gold)}.tpOpt.right{border-color:rgba(94,227,154,.5);background:var(--oksoft)}.tpOpt.wrong{border-color:rgba(255,107,107,.5);background:var(--badsoft)}" +
  ".tpNav{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between}" +
  ".tpBig{font-weight:800;font-size:clamp(2.2rem,9vw,3.4rem);line-height:1;letter-spacing:-.03em}" +
  ".tpCard{min-height:180px;display:grid;place-items:center;text-align:center;padding:22px;border-radius:18px;border:1px solid var(--goldline);background:linear-gradient(165deg,rgba(240,180,41,.1),rgba(240,180,41,0) 55%),var(--deck2);font-size:1.15rem;line-height:1.5;overflow-wrap:anywhere}" +
  ".tpCard.back{border-color:var(--tealline);background:linear-gradient(165deg,rgba(47,224,205,.1),rgba(47,224,205,0) 55%),var(--deck2)}" +
  ".tpRev{display:grid;gap:6px;padding:14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);min-width:0}.tpRev.ok{border-color:rgba(94,227,154,.4)}.tpRev.no{border-color:rgba(255,107,107,.4)}" +
  ".tpRev p,.tpRev li{margin:0;font-size:.9rem;line-height:1.55;overflow-wrap:anywhere}.tpRev ul{margin:4px 0 0;padding-left:18px}.tpNote{font-size:.8rem;color:var(--dim);line-height:1.5}" +
  ".tpAns{width:100%;min-height:130px;resize:vertical;background:var(--deck2);border:1px solid var(--rim);border-radius:14px;color:var(--ivory);padding:12px 14px;font:500 .95rem/1.55 var(--body);outline:none}.tpAns:focus{border-color:var(--goldline)}" +
  ".tpSheet h2{font-size:1.15rem;margin:0 0 6px}.tpSheet section{padding:14px 0;border-top:1px solid var(--rim)}.tpSheet section:first-child{border-top:0}.tpSheet ul{margin:6px 0;padding-left:20px}.tpSheet p,.tpSheet li{line-height:1.65;font-size:.95rem;margin:0 0 6px;overflow-wrap:anywhere}" +
  ".ttOver{position:fixed;inset:0;z-index:250;background:var(--void);overflow:auto;padding:14px 16px 40px}.ttOver .in{max-width:800px;margin:0 auto}" +
  ".tpRadio{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}.tpRadio input{width:18px;height:18px;accent-color:var(--gold)}";
document.head.appendChild(css);

function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
function niceTime(s) { s = Math.round(s); return s < 60 ? s + " sec" : Math.floor(s / 60) + " min " + (s % 60) + " sec"; }
function num(x) { return String(Math.round(x * 10) / 10); }

/* ------------------------------------------------------------------ report ------------------------------------------------------------------ */
function reportDialog(t, key, done) {
  var m = U.modal('<h3>Report this ' + (t.kind === "sheet" ? "sheet" : "test") + '</h3><p>Tell us what is wrong. Three different reports hide it until the owner has checked it. Please do not write names or contact details.</p>' +
    '<form id="rpF" class="stack"><fieldset class="tpOpts" style="gap:6px"><legend>Why are you reporting it?</legend>' +
    REASONS.map(function (r, i) { return '<label class="tpRadio"><input type="radio" name="why" value="' + esc(r) + '"' + (i === 0 ? " data-first" : "") + "> " + esc(r) + "</label>"; }).join("") + "</fieldset>" +
    '<label class="field" for="rpN">Anything to add? (optional, up to 140 letters)<textarea id="rpN" maxlength="140" style="min-height:70px"></textarea></label>' +
    '<div class="ttMsg" id="rpM" role="status" aria-live="polite"></div><div class="row"><button class="btn gold" type="submit">Send report</button><button class="btn ghost" type="button" id="rpX">Cancel</button></div></form>', "Report this item");
  var f = $("#rpF", m.dlg), msg = $("#rpM", m.dlg);
  m.dlg.addEventListener("click", function (e) { if (e.target.closest("#rpX")) m.close(); });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var why = (f.querySelector('input[name="why"]:checked') || {}).value, note = $("#rpN", f).value.trim();
    if (!why) { msg.className = "ttMsg bad"; msg.textContent = "Please choose a reason."; return; }
    var chk = EV.textCheck ? EV.textCheck([{ label: "note", text: note }]) : null;
    if (chk) { msg.className = "ttMsg bad"; msg.textContent = chk.msg; return; }
    var btn = f.querySelector('button[type="submit"]'); btn.disabled = true; msg.className = "ttMsg"; msg.textContent = "Sending…";
    rpc("eduverse_test_report", { p_key: key, p_reason: why, p_note: note }).then(function (r) {
      m.close(); t.reported = true; T.bust();
      EV.toast(r && r.hidden ? "Thank you. It is hidden now while the owner checks it." : "Thank you. We will look at it.");
      if (done) done(r || {});
    }, function (er) { btn.disabled = false; msg.className = "ttMsg bad"; msg.textContent = er.setup ? "Reporting is not ready yet." : er.message; });
  });
}

/* ------------------------------------------------------------------ the player ------------------------------------------------------------------ */
function mount(box, t, o) {
  o = o || {};
  var key = o.key || t.id, kind = t.kind, S = null, timer = null;
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function head() {
    return '<div class="tpTop"><div class="ttMeta">' + U.kindPill(kind) + '<span class="pill">' + esc(t.subject) + '</span><span class="pill">' + esc(t.level) + "</span>" + (t.lang ? '<span class="pill">' + esc(t.lang) + "</span>" : "") + "</div></div>";
  }
  function unit(n) { var u = KINDS[kind].unit; return n + " " + u + (n === 1 ? "" : "s"); }
  function frame(inner) {
    box.innerHTML = '<div class="tpWrap">' + (t.status === "hidden" ? '<div class="saMsg" role="status" style="border:1px solid var(--bad);border-radius:12px;padding:10px 14px;color:var(--bad)">Hidden, under review. Other students reported this, so only you can see it for now.</div>' : "") +
      '<div><h1>' + esc(t.title) + "</h1>" + '<p class="ttSmall" style="margin:6px 0 0">' + (t.mine ? "Made by you" : "By " + esc(t.by || "a student")) + " · made by a student, not checked by EduVerse or an exam board</p></div>" + head() + '<div id="tpBody" aria-live="polite">' + inner + "</div>" + foot() + "</div>";
  }
  function foot() {
    if (t.mine) return '<div class="row"><a class="btn sm" href="#testedit-' + esc(t.id) + '">Edit</a></div>';
    return '<div class="row"><button class="btn ghost sm" type="button" id="tpReport"' + (t.reported ? " disabled" : "") + ">" + (t.reported ? "⚑ You reported this" : "⚑ Report") + "</button></div>";
  }
  function body(h) { $("#tpBody", box).innerHTML = h; }
  function backBtn() { return o.onExit ? '<button class="btn ghost" type="button" id="tpBack">Back</button>' : '<a class="btn ghost" href="' + (t.mine ? "#study-create" : "#community") + '">Back</a>'; }

  /* --- intro --- */
  function intro() {
    var n = kind === "cards" ? t.body.c.length : (t.body.q || []).length;
    frame('<div class="tpBox">' + (t.description ? "<p>" + esc(t.description) + "</p>" : "") + '<div class="ttMeta"><span class="pill">' + unit(n) + "</span>" + (t.time_limit ? '<span class="pill">⏱ ' + t.time_limit + " min</span>" : "") + (kind !== "sheet" ? '<span class="pill">' + t.plays + " play" + (t.plays === 1 ? "" : "s") + "</span>" : "") + "</div>" +
      (kind === "cards" ? '<label class="tpRadio"><input type="checkbox" id="tpShuf"> Shuffle the cards</label>' : "") +
      (kind === "written" ? '<p class="tpNote">You type each answer. EduVerse checks that the key words are there, then shows the model answer. The check cannot understand meaning, so you can always change the mark yourself.</p>' : "") +
      '<div class="row"><button class="btn gold" type="button" id="tpStart">Start</button>' + backBtn() + "</div></div>");
    var s = $("#tpStart", box); if (s) s.focus();
  }
  function begin(only) {
    stop();
    S = { i: 0, ans: [], res: [], t0: Date.now(), left: t.time_limit ? t.time_limit * 60 : 0, over: false, flipped: false, order: null };
    if (kind === "cards") {
      var shuf = $("#tpShuf", box), idx = t.body.c.map(function (_, i) { return i; });
      if (only) idx = only; else if (shuf && shuf.checked) idx = shuffle(idx);
      S.order = idx;
    }
    if (S.left) timer = setInterval(tick, 1000);
    run();
  }
  function tick() {
    if (!box.isConnected) { stop(); return; }
    S.left--; var el = $("#tpTime", box); if (el) { el.textContent = "⏱ " + mmss(S.left); el.classList.toggle("low", S.left <= 30); }
    if (S.left <= 0) { stop(); S.over = true; EV.toast("Time is up."); finish(); }
  }
  function timeHTML() { return S.left || t.time_limit ? '<span class="tpTime' + (S.left <= 30 ? " low" : "") + '" id="tpTime" role="timer">⏱ ' + mmss(S.left) + "</span>" : ""; }
  function bar(i, n) { return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + i + '"><i style="width:' + Math.round(100 * i / n) + '%"></i></div>'; }

  /* --- running --- */
  function run() {
    if (kind === "mcq") return runMcq();
    if (kind === "written") return runWritten();
    return runCard();
  }
  function runMcq() {
    var Q = t.body.q, i = S.i, q = Q[i], last = i === Q.length - 1;
    body('<div class="tpBox"><div class="tpTop"><span class="ttSmall">Question ' + (i + 1) + " of " + Q.length + "</span>" + timeHTML() + "</div>" + bar(i, Q.length) +
      '<fieldset class="tpOpts"><legend>' + esc(q.q) + "</legend><h2>" + esc(q.q) + "</h2>" +
      q.o.map(function (opt, j) { return '<label class="tpOpt"><input type="radio" name="tpO" value="' + j + '"' + (S.ans[i] === j ? " checked" : "") + "><b>" + "ABCD".charAt(j) + "</b><span>" + esc(opt) + "</span></label>"; }).join("") + "</fieldset>" +
      '<div class="ttMsg" id="tpM" role="status"></div><div class="tpNav"><button class="btn ghost" type="button" id="tpPrev"' + (i === 0 ? " disabled" : "") + '>← Previous</button><button class="btn gold" type="button" id="tpNext">' + (last ? "Finish" : "Next →") + "</button></div></div>");
    var f = $('input[name="tpO"]', box); if (f && S.ans[i] == null) f.focus();
  }
  function runWritten() {
    var Q = t.body.q, i = S.i, q = Q[i], last = i === Q.length - 1, r = S.res[i];
    var h = '<div class="tpBox"><div class="tpTop"><span class="ttSmall">Question ' + (i + 1) + " of " + Q.length + " · " + q.m + " mark" + (q.m === 1 ? "" : "s") + "</span>" + timeHTML() + "</div>" + bar(i, Q.length) + "<h2>" + esc(q.q) + "</h2>";
    if (!r) {
      h += '<label class="field" for="tpA">Your answer<textarea class="tpAns" id="tpA" maxlength="1500" placeholder="Type your answer here"></textarea></label><div class="tpNav"><span></span><button class="btn gold" type="button" id="tpCheck">Check my answer</button></div></div>';
      body(h); var a = $("#tpA", box); if (a) a.focus(); return;
    }
    var kp = (q.k || []).map(function (k) { var j = EV.judge ? EV.judge(r.said, k) : { verdict: "miss" }; return { k: k, hit: j.verdict !== "miss" }; });
    h += '<div class="tpRev ' + (r.final >= q.m ? "ok" : r.final > 0 ? "" : "no") + '"><p><b>Your answer</b></p><p>' + (r.said ? esc(r.said) : "<i>You did not type an answer.</i>") + "</p></div>" +
      '<div class="tpRev"><p><b>Model answer</b></p>' + fmt(q.a) + (kp.length ? "<p><b>Key points</b></p><ul>" + kp.map(function (x) { return "<li>" + (x.hit ? "✓ " : "✗ ") + esc(x.k) + "</li>"; }).join("") + "</ul>" : "") + "</div>" +
      '<p class="tpNote" role="status">The check looked for the key words from the model answer and gave <b>' + num(r.auto) + " / " + q.m + '</b>. It cannot judge meaning, so if you know better, choose your own mark.</p>' +
      '<div class="row"><button class="btn ok sm" type="button" data-self="full" aria-pressed="' + (r.final === q.m) + '">✓ I got it right (' + q.m + ")</button>" + (q.m > 1 ? '<button class="btn sm" type="button" data-self="half" aria-pressed="' + (r.final === q.m / 2) + '">Half right (' + num(q.m / 2) + ")</button>" : "") + '<button class="btn bad sm" type="button" data-self="none" aria-pressed="' + (r.final === 0) + '">✗ I missed it (0)</button></div>' +
      '<div class="tpNote" aria-live="polite">Your mark for this question: <b>' + num(r.final) + " / " + q.m + '</b></div><div class="tpNav"><span></span><button class="btn gold" type="button" id="tpNext2">' + (last ? "See my result" : "Next question →") + "</button></div></div>";
    body(h);
  }
  function runCard() {
    var n = S.order.length, i = S.i, c = t.body.c[S.order[i]];
    body('<div class="tpBox"><div class="tpTop"><span class="ttSmall">Card ' + (i + 1) + " of " + n + "</span></div>" + bar(i, n) +
      '<div class="tpCard' + (S.flipped ? " back" : "") + '" id="tpCardFace" aria-live="polite">' + esc(S.flipped ? c.a : c.q) + "</div>" +
      (S.flipped ? '<div class="tpNav"><button class="btn bad" type="button" data-got="0">✗ Missed it</button><button class="btn ok" type="button" data-got="1">✓ Got it</button></div>' : '<div class="tpNav"><span class="ttSmall">Think of the answer first.</span><button class="btn gold" type="button" id="tpFlip">Show answer</button></div>') + "</div>");
    var f = $("#tpFlip", box) || $("[data-got]", box); if (f) f.focus();
  }

  /* --- finishing --- */
  function finish() {
    stop();
    var secs = Math.round((Date.now() - S.t0) / 1000), score = 0, total = 0;
    if (kind === "mcq") { total = t.body.q.length; t.body.q.forEach(function (q, i) { if (S.ans[i] === q.c) score++; }); }
    else if (kind === "written") { t.body.q.forEach(function (q, i) { total += q.m; if (S.res[i]) score += S.res[i].final; }); }
    else { total = S.order.length; S.order.forEach(function (_, i) { if (S.ans[i] === 1) score++; }); }
    S.score = score; S.total = total; S.secs = secs;
    if (!t.mine && !o.noRecord) rpc("eduverse_test_play", { p_key: key, p_score: score, p_total: total, p_secs: secs }).catch(function () { });
    if (o.onFinish) { try { o.onFinish({ id: t.id, title: t.title, kind: kind, score: score, total: total, secs: secs }); } catch (e) { if (window.console) console.error(e); } }
    result();
  }
  function result() {
    var sc = S.score, tot = S.total, pct = tot ? Math.round(100 * sc / tot) : 0, h = "";
    var line = pct >= 90 ? "Excellent work!" : pct >= 70 ? "Well done. Nearly there." : pct >= 40 ? "A good start. Look at what you missed and try again." : "Do not worry. Read the answers below and try again.";
    h += '<div class="tpBox"><h2>Your result</h2><div class="tpBig">' + num(sc) + ' <span style="font-size:.5em;color:var(--dim)">/ ' + tot + "</span></div><p>" + pct + "% · " + niceTime(S.secs) + (S.over ? " · time ran out" : "") + "</p><p>" + line + "</p>";
    if (kind === "mcq") {
      h += t.body.q.map(function (q, i) {
        var a = S.ans[i], right = a === q.c;
        return '<div class="tpRev ' + (right ? "ok" : "no") + '"><p><b>' + (i + 1) + ". " + esc(q.q) + "</b></p><p>" + (right ? "✓ " : "✗ ") + "Your answer: " + (a == null ? "<i>none</i>" : esc(q.o[a])) + "</p>" + (right ? "" : "<p>Correct answer: <b>" + esc(q.o[q.c]) + "</b></p>") + (q.e ? '<p class="tpNote">' + esc(q.e) + "</p>" : "") + "</div>";
      }).join("");
    } else if (kind === "written") {
      h += t.body.q.map(function (q, i) { var r = S.res[i] || { said: "", final: 0 };
        return '<div class="tpRev ' + (r.final >= q.m ? "ok" : r.final > 0 ? "" : "no") + '"><p><b>' + (i + 1) + ". " + esc(q.q) + "</b> · " + num(r.final) + " / " + q.m + "</p><p>Model answer: " + esc(q.a) + "</p></div>"; }).join("");
    } else {
      var missed = S.order.filter(function (_, i) { return S.ans[i] !== 1; });
      if (missed.length) h += "<p><b>To practise (" + missed.length + ")</b></p>" + missed.map(function (ci) { var c = t.body.c[ci]; return '<div class="tpRev no"><p><b>' + esc(c.q) + "</b></p><p>" + esc(c.a) + "</p></div>"; }).join("");
    }
    var missedIdx = kind === "cards" ? S.order.filter(function (_, i) { return S.ans[i] !== 1; }) : [];
    h += '<div class="row"><button class="btn gold" type="button" id="tpAgain">Try again</button>' + (missedIdx.length ? '<button class="btn teal" type="button" id="tpMissed">Practise the ' + missedIdx.length + " I missed</button>" : "") +
      '<button class="btn" type="button" id="tpSimilar">Make a similar one</button>' + backBtn() + "</div></div>";
    body(h); var a = $("#tpAgain", box); if (a) a.focus(); window.scrollTo(0, 0);
    S.missedIdx = missedIdx;
  }

  /* --- sheet --- */
  function sheetView() {
    if (!t.mine && !o.noRecord) rpc("eduverse_test_play", { p_key: key, p_score: 0, p_total: 0, p_secs: 0 }).catch(function () { });
    frame('<div class="tpBox tpSheet" id="tpSheet">' + (t.description ? '<p class="ttSmall">' + esc(t.description) + "</p>" : "") + t.body.s.map(function (s) { return "<section>" + (s.h ? "<h2>" + esc(s.h) + "</h2>" : "") + fmt(s.t) + "</section>"; }).join("") +
      '</div><div class="row"><button class="btn gold" type="button" id="tpPrint">🖨 Print</button><button class="btn teal" type="button" id="tpRead">✓ I have read it</button>' + backBtn() + "</div>");
  }
  function printSheet() {
    var old = $("#printSheet"); if (old) old.remove();
    var s = document.createElement("div"); s.id = "printSheet";
    s.innerHTML = '<header class="psHead"><div><h1>' + esc(t.title) + "</h1><p>" + esc(t.subject) + " · " + esc(t.level) + (t.mine ? "" : " · by " + esc(t.by || "a student")) + "</p></div></header>" +
      t.body.s.map(function (x) { return '<section class="psPart">' + (x.h ? "<h2>" + esc(x.h) + "</h2>" : "") + fmt(x.t) + "</section>"; }).join("") +
      '<footer class="psFoot">Made by a student on EduVerse. Not checked by EduVerse or an exam board.</footer>';
    document.body.appendChild(s); document.body.classList.add("printing");
    function done() { document.body.classList.remove("printing"); var x = $("#printSheet"); if (x) x.remove(); window.removeEventListener("afterprint", done); }
    window.addEventListener("afterprint", done);
    setTimeout(function () { try { window.print(); } catch (e) { done(); EV.toast("Printing is not available in this browser."); } }, 60);
  }

  /* --- events --- */
  box.addEventListener("click", function (e) {
    var b = e.target.closest("button,a"); if (!b) return;
    var id = b.id;
    if (id === "tpBack") { stop(); if (o.onExit) o.onExit(); return; }
    if (id === "tpReport") { reportDialog(t, key, function (r) { if (r.hidden && !t.mine) { stop(); box.innerHTML = '<div class="empty"><b>Hidden for now</b><span>Thank you for telling us. It is hidden while the owner checks it.</span><a class="btn gold sm" href="#community">Community library</a></div>'; } else { var rb = $("#tpReport", box); if (rb) { rb.disabled = true; rb.textContent = "⚑ You reported this"; } } }); return; }
    if (id === "tpStart") { begin(); return; }
    if (id === "tpPrint") { printSheet(); return; }
    if (id === "tpRead") { if (o.onFinish) { try { o.onFinish({ id: t.id, title: t.title, kind: kind, score: 0, total: 0, secs: 0 }); } catch (x) { } } EV.toast("Nice reading!"); if (o.onExit) o.onExit(); return; }
    if (!S) return;
    if (id === "tpAgain") { begin(); return; }
    if (id === "tpMissed") { begin(S.missedIdx); return; }
    if (id === "tpSimilar") { T._prefill = { kind: kind, topic: t.title, subject: t.subject, level: t.level }; if (o.onExit) o.onExit(); EV.go("testmake"); return; }
    if (kind === "mcq") {
      if (id === "tpPrev" && S.i > 0) { S.i--; runMcq(); return; }
      if (id === "tpNext") {
        var Q = t.body.q;
        if (S.i < Q.length - 1) { S.i++; runMcq(); return; }
        var left = Q.filter(function (_, i) { return S.ans[i] == null; }).length, m = $("#tpM", box);
        if (left && !S.warned) { S.warned = true; m.className = "ttMsg bad"; m.textContent = left + " question" + (left === 1 ? " has" : "s have") + " no answer. Press Finish again to finish anyway, or go back."; return; }
        finish(); return;
      }
    }
    if (kind === "written") {
      if (id === "tpCheck") {
        var q = t.body.q[S.i], said = ($("#tpA", box).value || "").trim(), j = EV.judge ? EV.judge(said, q.a + " " + (q.k || []).join(" ")) : { ratio: 0 };
        var auto = !said ? 0 : j.ratio >= 0.6 ? q.m : j.ratio >= 0.34 ? q.m / 2 : 0;
        S.res[S.i] = { said: said, auto: auto, final: auto }; runWritten(); return;
      }
      var self = b.dataset && b.dataset.self;
      if (self) { var q2 = t.body.q[S.i], r = S.res[S.i]; r.final = self === "full" ? q2.m : self === "half" ? q2.m / 2 : 0; runWritten(); var nb = $("#tpNext2", box); if (nb) nb.focus(); return; }
      if (id === "tpNext2") { if (S.i < t.body.q.length - 1) { S.i++; runWritten(); } else finish(); return; }
    }
    if (kind === "cards") {
      if (id === "tpFlip") { S.flipped = true; runCard(); return; }
      if (b.dataset && b.dataset.got != null) { S.ans[S.i] = +b.dataset.got; S.flipped = false; if (S.i < S.order.length - 1) { S.i++; runCard(); } else finish(); return; }
    }
  });
  box.addEventListener("change", function (e) { if (e.target.name === "tpO" && S) { S.ans[S.i] = +e.target.value; S.warned = false; } });

  /* go */
  if (kind === "sheet") sheetView(); else { frame(""); intro(); }
  return { stop: stop };
}

/* ------------------------------------------------------------------ the page #test-<key> ------------------------------------------------------------------ */
function notFound(box, back) {
  box.innerHTML = '<div class="empty"><b>We could not find this</b><span>The link may be wrong, or the person who made it may have deleted it or made it private.</span><a class="btn gold sm" href="' + back + '">Community library</a></div>';
}
function hiddenMsg(box) {
  box.innerHTML = '<div class="empty"><b>This was hidden while it is checked</b><span>Other students reported it, so the owner is looking at it. Please try something else for now.</span><a class="btn gold sm" href="#community">Community library</a></div>';
}
V.tplay = function (el, r) {
  el.innerHTML = '<div class="in page ttPage"><a class="ttBack" id="tpBk" href="#community">← Community library</a><div id="tpHost"><p class="small muted">Opening…</p></div></div>';
  var host = $("#tpHost", el), bk = $("#tpBk", el), ctl = null;
  T.get(r.key).then(function (t) {
    if (!host.isConnected) return;
    if (!t) { notFound(host, "#community"); return; }
    if (t.hidden) { hiddenMsg(host); return; }
    if (t.mine) { bk.setAttribute("href", "#study-create"); bk.innerHTML = "← My tests &amp; sheets"; }
    ctl = mount(host, t, { key: r.key });
  }, function (e) { if (host.isConnected) host.innerHTML = e.setup ? U.setupHTML() : U.errHTML(e.message, "tpRetry"); });
  el.addEventListener("click", function (e) { if (e.target.closest("#tpRetry")) EV.render(); });
  EV.cleanup = function () { if (ctl) ctl.stop(); };
};

/* ------------------------------------------------------------------ EV.tests.play: a full-screen player for other features ------------------------------------------------------------------ */
T.play = function (key, opts) {
  opts = opts || {};
  var ov = document.createElement("div"), prev = document.activeElement; ov.className = "ttOver ttPage"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Test");
  ov.innerHTML = '<div class="in"><button class="ttBack" type="button" id="tpClose">← Back</button><div id="tpHost"><p class="small muted">Opening…</p></div></div>';
  document.body.appendChild(ov); var host = $("#tpHost", ov), ctl = null;
  function close() { if (ctl) ctl.stop(); document.removeEventListener("keydown", esc2, true); if (ov.parentNode) ov.parentNode.removeChild(ov); try { if (prev && prev.focus) prev.focus(); } catch (e) { } if (opts.onClose) try { opts.onClose(); } catch (e2) { } }
  function esc2(e) { if (e.key === "Escape" && !document.querySelector(".ttOv")) close(); }
  document.addEventListener("keydown", esc2, true);
  $("#tpClose", ov).addEventListener("click", close); $("#tpClose", ov).focus();
  T.get(key).then(function (t) {
    if (!t) { notFound(host, "#community"); return; }
    if (t.hidden) { hiddenMsg(host); return; }
    ctl = mount(host, t, { key: key, onFinish: opts.onFinish, onExit: close });
  }, function (e) { host.innerHTML = e.setup ? U.setupHTML() : U.errHTML(e.message); });
  return { close: close };
};
})();
