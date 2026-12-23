/* EduVerse · boost.js
   Exam countdown plan, Mistake Boss, share cards, examiner voice, offline PDFs, streak shield display.
   Everything here works on the student's device. Nothing is sent to a server. */
(function () {
"use strict";
var EV = window.EV, $ = EV.$, $$ = EV.$$, esc = EV.esc, ST = EV.ST, V = EV.views;
if (!EV || !ST) return;

function pad(n) { return String(n).padStart(2, "0"); }
function fmtDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function addDays(s, n) { var d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return fmtDate(d); }
function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5); }
function firstName() { return String((ST.profile && ST.profile.name) || "").trim().split(/\s+/)[0] || ""; }
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function save() { EV.save(); }

/* ============================================================
   SHARE CARDS: a picture of a result, ready for WhatsApp or Instagram
   ============================================================ */
var logoImg = null;
function loadLogo(cb) {
  if (logoImg) return cb(logoImg);
  var i = new Image();
  i.onload = function () { logoImg = i; cb(i); };
  i.onerror = function () { cb(null); };
  i.src = "assets/eduverse-logo.png";
}
function wrapText(g, text, x, y, w, lh, maxLines) {
  var words = String(text || "").split(/\s+/), line = "", n = 0;
  for (var i = 0; i < words.length; i++) {
    var t = line ? line + " " + words[i] : words[i];
    if (g.measureText(t).width > w && line) {
      n++; if (n >= maxLines) { g.fillText(line + "…", x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i];
    } else line = t;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}
/* o: {e: emoji, ey: small heading, b: big text, bs: text under the big text, l: a sentence, a: accent colour} */
EV.shareCard = function (o) {
  loadLogo(function (img) {
    var W = 1080, H = 1350, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d"), acc = o.a || "#f0b429", font = '"Inter","Segoe UI",system-ui,-apple-system,Arial,sans-serif';
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0c1219"); bg.addColorStop(1, "#04060a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var r1 = g.createRadialGradient(W * 0.8, 160, 20, W * 0.8, 160, 560); r1.addColorStop(0, acc + "55"); r1.addColorStop(1, "transparent");
    g.fillStyle = r1; g.fillRect(0, 0, W, H);
    var r2 = g.createRadialGradient(140, H - 120, 20, 140, H - 120, 520); r2.addColorStop(0, "#2fe0cd33"); r2.addColorStop(1, "transparent");
    g.fillStyle = r2; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 3; g.strokeRect(36, 36, W - 72, H - 72);
    var by = 120;
    if (img) g.drawImage(img, 84, 84, 72, 72);
    g.fillStyle = "#ffffff"; g.font = "800 44px " + font; g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.fillText("EduVerse", img ? 176 : 84, 134);
    g.textAlign = "center";
    g.font = "180px " + font; g.fillStyle = "#fff"; g.fillText(o.e || "⭐", W / 2, 470);
    g.font = "800 38px " + font; g.fillStyle = acc;
    g.fillText(String(o.ey || "").toUpperCase().split("").join(" "), W / 2, 570);
    var big = String(o.b || ""), size = big.length > 8 ? 150 : big.length > 5 ? 220 : 300;
    g.font = "900 " + size + "px " + font; g.fillStyle = "#ffffff"; g.fillText(big, W / 2, 570 + size * 0.95, W - 160);
    var y = 570 + size * 0.95 + 70;
    g.font = "700 54px " + font; g.fillStyle = acc; g.fillText(String(o.bs || ""), W / 2, y, W - 160); y += 90;
    g.font = "500 40px " + font; g.fillStyle = "rgba(255,255,255,.82)";
    wrapText(g, o.l || "", W / 2, y, W - 200, 56, 3);
    g.font = "600 36px " + font; g.fillStyle = "rgba(255,255,255,.62)";
    var nm = firstName();
    g.fillText((nm ? nm + " · " : "") + "studying on EduVerse", W / 2, H - 150);
    g.font = "700 38px " + font; g.fillStyle = acc;
    g.fillText(siteUrl().replace(/^https?:\/\//, "").replace(/\/$/, ""), W / 2, H - 92, W - 160);
    c.toBlob(function (blob) { if (blob) openShare(blob, o); else EV.toast("Could not make the picture on this device."); }, "image/png");
  });
};
var shareUrl = null;
function closeShare() {
  var w = $("#shWrap"); if (w) w.remove();
  if (shareUrl) { try { URL.revokeObjectURL(shareUrl); } catch (e) {} shareUrl = null; }
  document.removeEventListener("keydown", shareKey);
}
function shareKey(e) { if (e.key === "Escape") closeShare(); }
function openShare(blob, o) {
  closeShare();
  shareUrl = URL.createObjectURL(blob);
  var file = null;
  try { file = new File([blob], "eduverse-" + (o.k || "result") + ".png", { type: "image/png" }); } catch (e) {}
  var canFile = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  var w = document.createElement("div"); w.id = "shWrap"; w.className = "shWrap"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", "Share your result");
  w.innerHTML = '<div class="shBox"><button class="shX" type="button" aria-label="Close">✕</button><img src="' + shareUrl + '" alt="Your EduVerse share card">' +
    '<div class="shRow">' + (canFile ? '<button class="btn gold" type="button" id="shGo">↗ Share</button>' : "") +
    '<a class="btn' + (canFile ? "" : " gold") + '" id="shSave" href="' + shareUrl + '" download="eduverse-' + esc(o.k || "result") + '.png">⬇ Save picture</a></div>' +
    '<p class="small muted" style="margin:0;text-align:center">' + (canFile ? "Share it to WhatsApp, Instagram or anywhere." : "Save it, then post it to your WhatsApp status or Instagram story.") + "</p></div>";
  document.body.appendChild(w);
  w.addEventListener("click", function (e) { if (e.target === w || e.target.closest(".shX")) closeShare(); });
  var go = $("#shGo");
  if (go) go.addEventListener("click", function () {
    navigator.share({ files: [file], text: (o.l || "My EduVerse result") + " " + siteUrl() }).catch(function () {});
  });
  document.addEventListener("keydown", shareKey);
  setTimeout(function () { var x = $(".shX", w); if (x) x.focus(); }, 40);
}
EV.shareBtn = function (o) {
  return '<button class="btn sm shareBtn" type="button" data-share="' + esc(o.k || "result") + '" data-e="' + esc(o.e || "") + '" data-ey="' + esc(o.ey || "") + '" data-b="' + esc(o.b || "") +
    '" data-bs="' + esc(o.bs || "") + '" data-l="' + esc(o.l || "") + '"' + (o.a ? ' data-a="' + esc(o.a) + '"' : "") + ">↗ Share</button>";
};
document.addEventListener("click", function (e) {
  var t = e.target.closest("[data-share]"); if (!t) return;
  e.preventDefault();
  EV.shareCard({ k: t.dataset.share, e: t.dataset.e, ey: t.dataset.ey, b: t.dataset.b, bs: t.dataset.bs, l: t.dataset.l, a: t.dataset.a });
});

/* ============================================================
   EXAM COUNTDOWN PLAN
   ============================================================ */
if (!ST.plan || typeof ST.plan !== "object") ST.plan = { exams: [], done: {}, snap: {} };
ST.plan.exams = ST.plan.exams || []; ST.plan.done = ST.plan.done || {}; ST.plan.snap = ST.plan.snap || {};

function planSubjects() { return EV.SUBJ.filter(function (o) { return !o.soon && EV.notesOf(o).length; }); }
function exams() {
  return ST.plan.exams.filter(function (e) { return EV.BYREF[e.ref] && /^\d{4}-\d{2}-\d{2}$/.test(e.date); })
    .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
}
function activeMistakes(ref) { return ST.mistakes.filter(function (m) { return !m.resolved && m.ref === ref; }); }
function topicStats(o) {
  var n = EV.notesOf(o), done = 0;
  n.forEach(function (x, i) { if (ST.topicsDone.indexOf(o.ref + "#n" + i) >= 0) done++; });
  return { total: n.length, done: done, pct: n.length ? Math.round(100 * done / n.length) : 0 };
}
/* Remember which topics were still open when today began, so today's list does not change as topics are ticked off. */
function snapshot(e, o) {
  var t = EV.today(), s = ST.plan.snap[e.ref];
  if (!s || s.d !== t) {
    var rest = []; EV.notesOf(o).forEach(function (x, i) { if (ST.topicsDone.indexOf(o.ref + "#n" + i) < 0) rest.push(i); });
    s = ST.plan.snap[e.ref] = { d: t, rest: rest }; save();
  }
  return s;
}
function attemptsToday(ref) {
  var start = new Date(); start.setHours(0, 0, 0, 0); start = start.getTime();
  return ST.attempts.filter(function (a) { return a.ref === ref && a.t >= start; }).length;
}
function tasksFor(offset) {
  var today = EV.today(), day = addDays(today, offset), out = [], list = exams().filter(function (e) { return daysBetween(day, e.date) >= 0; });
  list.forEach(function (e, ei) {
    var o = EV.BYREF[e.ref], left = daysBetween(day, e.date), leftNow = daysBetween(today, e.date), prefix = o.s.icon + " ";
    function task(type, ic, t, d, href, auto) { return { id: e.ref + ":" + type, ref: e.ref, ic: ic, t: t, d: d, href: href, auto: auto || null, day: day }; }
    if (left === 0) { out.push(task("exam", "🎓", "Exam day: " + o.s.name, "Light revision only. Skim your formula sheet and key flashcards, then sleep early.", "#cards-" + o.slug)); return; }
    var revision = left <= 3, light = ei > 0 && left > 14, snap = snapshot(e, o), learnDays = Math.max(1, leftNow - 3);
    var per = Math.max(1, Math.ceil(snap.rest.length / learnDays)), notes = EV.notesOf(o);
    if (!revision && snap.rest.length) {
      snap.rest.slice(offset * per, offset * per + per).forEach(function (i) {
        var key = o.ref + "#n" + i;
        out.push(task("learn" + i, "📖", prefix + "Learn: " + notes[i].t, "Read the notes, then tick it as learned inside the subject.", "#notes-" + o.slug,
          offset === 0 ? function () { return ST.topicsDone.indexOf(key) >= 0; } : null));
      });
    }
    if (light) return;
    if (EV.cardsFor(o).length) out.push(task("cards", "🃏", prefix + "Flashcards: 10 cards", "Go up a tier when you get 8 of 10 right.", "#cards-" + o.slug));
    if (EV.allQuestions(o).length) out.push(task("practice", "🎯", prefix + "Practise 10 questions", "Mixed topics. Be honest when you mark yourself.", "#questions-" + o.slug,
      offset === 0 ? function () { return attemptsToday(o.ref) >= 10; } : null));
    var am = activeMistakes(o.ref).length;
    if (am) out.push(task("mist", "👹", prefix + "Beat " + Math.min(am, 5) + " mistake" + (Math.min(am, 5) > 1 ? "s" : ""), "Retry the questions you got wrong. Three right answers defeat one.", "#mistakes"));
    if ((left <= 8 && left % 3 === 1) || left === 2) out.push(task("mock", "⏱", prefix + "Timed mock paper", "Do it under exam conditions, then review every lost mark.", "#mock"));
  });
  return out.slice(0, 9);
}
function taskDone(t, offset) {
  if (offset !== 0) return false;
  return !!(ST.plan.done[t.day + "|" + t.id] || (t.auto && t.auto()));
}
function readiness(o) {
  var ts = topicStats(o), cards = EV.cardsFor(o), known = 0;
  cards.forEach(function (c) { if (EV.cardKnown(c.key)) known++; });
  var cp = cards.length ? Math.round(100 * known / cards.length) : ts.pct;
  return Math.round(ts.pct * 0.6 + cp * 0.4);
}
function examLabel(left) { return left === 0 ? "Exam day" : left === 1 ? "Tomorrow" : left + " days"; }
function planSummary() {
  var l = exams().filter(function (e) { return daysBetween(EV.today(), e.date) >= 0; });
  if (!l.length) return null;
  var e = l[0], o = EV.BYREF[e.ref], tasks = tasksFor(0), done = tasks.filter(function (t) { return taskDone(t, 0); }).length;
  return { e: e, o: o, left: daysBetween(EV.today(), e.date), tasks: tasks, done: done };
}
V.plan = function (el) {
  var h = '<div class="in page"><div class="pageHead"><span class="eyebrow"><b>Countdown · Daily plan</b></span><h1>Exam plan</h1><p class="sub">Tell EduVerse when each exam is. You get a short list every day: topics to learn, flashcards, practice, mistakes and timed mocks. Miss a day and the plan adjusts by itself.</p></div>';
  var list = exams(), upcoming = list.filter(function (e) { return daysBetween(EV.today(), e.date) >= 0; });
  h += '<div class="card stack" style="margin-top:14px"><h3>Add an exam</h3><div class="plAdd"><label class="field" for="plSubj">Subject<select id="plSubj"><option value="">Choose a subject…</option>' +
    planSubjects().map(function (o) { return '<option value="' + esc(o.ref) + '">' + esc(o.s.name + " " + o.s.code) + "</option>"; }).join("") + '</select></label>' +
    '<label class="field" for="plDate">Exam date<input type="date" id="plDate" min="' + EV.today() + '"></label><button class="btn gold" type="button" id="plAddBtn">Add exam</button></div><div class="small muted" id="plMsg"></div></div>';
  if (!upcoming.length) {
    h += '<div class="empty" style="margin-top:20px"><b>No exam added yet</b><span>Add your first exam date above and your daily plan appears here.</span></div></div>';
    el.innerHTML = h; wirePlan(el); return;
  }
  h += '<div class="plChips">' + upcoming.map(function (e) {
    var o = EV.BYREF[e.ref], left = daysBetween(EV.today(), e.date), r = readiness(o);
    return '<div class="plChip"><div class="plTop"><b>' + o.s.icon + " " + esc(o.s.name) + '</b><button type="button" class="plRm" data-rm="' + esc(e.ref) + '" aria-label="Remove ' + esc(o.s.name) + '">✕</button></div>' +
      '<div class="plBig">' + esc(examLabel(left)) + '</div><div class="small muted">' + esc(new Date(e.date + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })) + " · " + esc(o.s.code) + '</div>' +
      '<div class="bar"><i style="width:' + r + '%"></i></div><div class="small muted">' + r + "% ready" + "</div>" +
      EV.shareBtn({ k: "countdown", e: "⏳", ey: "Exam countdown", b: String(left), bs: left === 1 ? "day to go" : "days to go", l: o.s.name + " exam on " + new Date(e.date + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "long" }) + ". " + r + "% ready.", a: "#2fe0cd" }) + "</div>";
  }).join("") + "</div>";
  var sm = planSummary(), tasks = sm.tasks;
  h += '<section class="sect" style="padding-top:22px"><div class="card stack"><div class="hd"><h3>📅 Today</h3><span class="pill gold">' + sm.done + " / " + tasks.length + ' done</span></div>' +
    '<div class="bar"><i style="width:' + (tasks.length ? Math.round(100 * sm.done / tasks.length) : 0) + '%"></i></div>' + taskRows(tasks, 0) + "</div></section>";
  h += '<section class="sect" style="padding-top:18px"><div class="card stack"><h3>Coming up</h3>';
  for (var k = 1; k <= 6; k++) {
    var tk = tasksFor(k); if (!tk.length) continue;
    var dd = new Date(addDays(EV.today(), k) + "T12:00:00");
    h += '<details class="plDay"><summary><b>' + esc(dd.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })) + '</b><span class="small muted"> · ' + tk.length + " tasks</span></summary>" + taskRows(tk, k) + "</details>";
  }
  h += '<p class="small muted" style="margin:6px 0 0">Future days can change: tick topics off and the plan moves forward. Ticking a task here gives no XP. XP only comes from real answers and mocks.</p></div></section></div>';
  el.innerHTML = h; wirePlan(el);
};
function taskRows(tasks, offset) {
  return '<div class="plTasks">' + tasks.map(function (t) {
    var done = taskDone(t, offset), manual = !!ST.plan.done[t.day + "|" + t.id];
    return '<div class="plTask' + (done ? " done" : "") + '"><label class="plCk"><input type="checkbox" data-tid="' + esc(t.id) + '" data-tday="' + esc(t.day) + '"' + (done ? " checked" : "") + (offset !== 0 || (done && !manual) ? " disabled" : "") + '><span aria-hidden="true"></span></label>' +
      '<div class="plTx"><b>' + esc(t.ic) + " " + esc(t.t) + "</b><span>" + esc(t.d) + '</span></div><a class="btn sm' + (done ? "" : " teal") + '" href="' + esc(t.href) + '">' + (done ? "Open again" : "Go →") + "</a></div>";
  }).join("") + "</div>";
}
/* Add one exam date, or move it (the Exam plan page and the first-time tour both use this).
   Returns "" when it is saved, or a plain reason why not. */
EV.planSetExam = function (ref, date) {
  if (!ref || !planSubjects().some(function (o) { return o.ref === ref; })) return "Choose a subject first.";
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !(daysBetween(EV.today(), date) >= 0)) return "Choose an exam date that is today or later.";
  if (exams().length >= 8) return "You can plan up to 8 exams at once. Remove one first.";
  ST.plan.exams = ST.plan.exams.filter(function (e) { return e.ref !== ref; });
  ST.plan.exams.push({ ref: ref, date: date }); delete ST.plan.snap[ref]; save();
  return "";
};
function wirePlan(el) {
  var root = el.firstChild || el;
  var add = $("#plAddBtn", el);
  if (add) add.addEventListener("click", function () {
    var ref = $("#plSubj").value, date = $("#plDate").value, msg = $("#plMsg");
    var why = EV.planSetExam(ref, date);
    if (why) { msg.textContent = why; return; }
    EV.toast("📅 Exam added. Your plan is ready."); EV.render();
  });
  root.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-rm]");
    if (rm) { ST.plan.exams = ST.plan.exams.filter(function (x) { return x.ref !== rm.dataset.rm; }); save(); EV.render(); }
  });
  root.addEventListener("change", function (e) {
    var c = e.target.closest("[data-tid]"); if (!c) return;
    var key = c.dataset.tday + "|" + c.dataset.tid;
    if (c.checked) ST.plan.done[key] = 1; else delete ST.plan.done[key];
    save();
    var sm = planSummary();
    if (c.checked && sm && sm.done === sm.tasks.length && sm.tasks.length) EV.toast("🎉 Today's plan is complete. Great work!");
    var y = window.scrollY; EV.render(); window.scrollTo(0, y);
  });
}

/* ============================================================
   MISTAKE BOSS: each wrong question is a boss with 3 HP. Three right answers in a row defeat it.
   ============================================================ */
ST.bossWins = ST.bossWins || 0;
var BOSS = null;
function bossQueue() {
  return ST.mistakes.filter(function (m) { return !m.resolved; })
    .sort(function (a, b) { return (b.misses || 1) - (a.misses || 1) || (a.t || 0) - (b.t || 0); }).slice(0, 10);
}
function hpHtml(m) {
  var hp = 3 - Math.min(3, m.hits || 0), s = "";
  for (var i = 0; i < 3; i++) s += '<i class="' + (i < hp ? "on" : "") + '">♥</i>';
  return '<span class="mbHp" aria-label="' + hp + ' of 3 health left">' + s + "</span>";
}
EV.mistakeBoss = function () {
  var q = bossQueue();
  if (!q.length) { EV.toast("No mistakes to fight. Answer some questions first."); return; }
  BOSS = { start: q.length, q: q, i: 0, beaten: 0, hits: 0, misses: 0, again: {}, shown: false };
  paintBoss(); document.addEventListener("keydown", bossKey);
};
function bossKey(e) { if (e.key === "Escape") closeBoss(); }
function closeBoss() {
  var w = $("#mbWrap"); if (w) w.remove();
  document.removeEventListener("keydown", bossKey);
  var wasBoss = !!BOSS; BOSS = null;
  if (wasBoss && EV.route && EV.route.name === "mistakes") EV.render();
}
function paintBoss() {
  var w = $("#mbWrap");
  if (!w) {
    w = document.createElement("div"); w.id = "mbWrap"; w.className = "mbWrap"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", "Mistake Boss");
    document.body.appendChild(w);
    w.addEventListener("click", function (e) {
      if (e.target.closest("[data-mbclose]")) { closeBoss(); return; }
      if (!BOSS) return;
      if (e.target.closest("[data-mbshow]")) { BOSS.shown = true; paintBoss(); return; }
      if (e.target.closest("[data-mbok]")) { bossAnswer(true); return; }
      if (e.target.closest("[data-mbno]")) { bossAnswer(false); return; }
      if (e.target.closest("[data-mbagain]")) { closeBoss(); EV.mistakeBoss(); return; }
    });
  }
  var B = BOSS;
  if (B.i >= B.q.length) {
        w.innerHTML = '<div class="mbBox"><button class="shX" type="button" data-mbclose aria-label="Close">✕</button><div class="mbDone"><div style="font-size:3.2rem">' + (B.beaten ? "🏆" : "💪") + "</div><h2>" +
      (B.beaten ? B.beaten + " boss" + (B.beaten > 1 ? "es" : "") + " defeated" : "Round over") + '</h2><p class="muted">' + B.hits + " right, " + B.misses + " missed. " +
      (B.beaten < B.start ? "Bosses you missed healed to full health. Read their answers, then fight again." : "Your notebook is clearer now.") + '</p><div class="shRow"><button class="btn gold" type="button" data-mbagain>Fight again</button>' +
      (B.beaten ? EV.shareBtn({ k: "boss", e: "👹", ey: "Mistake Boss", b: String(B.beaten), bs: B.beaten > 1 ? "mistakes defeated" : "mistake defeated", l: "I turned my wrong answers into wins on EduVerse. " + (ST.bossWins || 0) + " mistakes defeated in total.", a: "#ff5d6c" }).replace("btn sm", "btn") : "") +
      '<button class="btn" type="button" data-mbclose>Close</button></div></div></div>';
    return;
  }
  var m = B.q[B.i], o = EV.BYREF[m.ref];
  w.innerHTML = '<div class="mbBox"><button class="shX" type="button" data-mbclose aria-label="Close">✕</button><div class="mbHead"><span class="pill gold">' + (o ? esc(o.s.icon + " " + o.s.name) : "Mistake") + '</span><span class="small muted">Boss ' + (B.i + 1) + " of " + B.q.length + "</span>" + hpHtml(m) + "</div>" +
    '<div class="mbQ">' + esc(m.q) + "</div>" +
    (B.shown ? '<div class="mbAns">' + (m.steps && m.steps.length ? '<ol style="margin:0 0 6px;padding-left:18px">' + m.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" : "") + "<b>Answer:</b> " + esc(m.a || "Open the subject to see the worked solution.") + "</div>" +
      '<p class="small muted" style="margin:0">Be honest. Did you get it right without looking?</p><div class="shRow"><button class="btn ok" type="button" data-mbok>✓ I got it</button><button class="btn bad" type="button" data-mbno>✗ Missed</button></div>'
      : '<p class="small muted" style="margin:0">Think of the answer first, then reveal it.</p><div class="shRow"><button class="btn gold" type="button" data-mbshow>Reveal answer</button></div>') + "</div>";
}
function bossAnswer(ok) {
  var B = BOSS, m = B.q[B.i];
  if (ok) {
    m.hits = Math.min(3, (m.hits || 0) + 1); B.hits++;
    if (m.hits >= 3) { m.resolved = true; m.rt = Date.now(); ST.bossWins = (ST.bossWins || 0) + 1; B.beaten++; EV.toast("💀 Boss defeated: it is out of your notebook."); }
    else { EV.toast("Hit! " + (3 - m.hits) + " HP left."); B.q.push(m); } /* it comes back until it is defeated or you miss */
  } else {
    m.hits = 0; m.misses = (m.misses || 1) + 1; m.t = Date.now(); B.misses++;
    EV.toast("It healed to full health. Study the answer, then come back to it.");
  }
  save(); B.i++; B.shown = false; paintBoss();
}
/* add the Boss button and health hearts to the Mistakes page */
var origMist = V.mistakes;
V.mistakes = function (el) {
  origMist(el);
  var act = ST.mistakes.filter(function (m) { return !m.resolved; }).length, row = $("#plan", el);
  if (row && row.parentNode) {
    var b = document.createElement("button"); b.type = "button"; b.className = "btn gold"; b.id = "mbStart"; b.disabled = !act;
    b.textContent = "👹 Mistake Boss · " + (ST.bossWins || 0) + " defeated"; b.addEventListener("click", EV.mistakeBoss);
    row.parentNode.insertBefore(b, row.nextSibling);
  }
  $$("[data-mid]", el).forEach(function (card) {
    var m = ST.mistakes.find(function (x) { return x.id === card.dataset.mid; });
    if (m && !m.resolved) { var first = $(".row", card); if (first) first.insertAdjacentHTML("beforeend", hpHtml(m)); }
  });
};

/* ============================================================
   EXAMINER VOICE: reads feedback aloud with the device's own voice (no credits used)
   ============================================================ */
var speaking = null;
EV.canSpeak = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
EV.speak = function (text, btn) {
  if (!EV.canSpeak) return;
  var ss = window.speechSynthesis;
  if (speaking && speaking.btn) speaking.btn.textContent = speaking.label;
  if (ss.speaking) { ss.cancel(); if (speaking && speaking.btn === btn) { speaking = null; return; } }
  var u = new SpeechSynthesisUtterance(String(text).slice(0, 3000));
  u.lang = "en-GB"; u.rate = 0.96; u.pitch = 1;
  var vs = ss.getVoices().filter(function (v) { return /^en[-_](GB|IN|US)/i.test(v.lang); });
  if (vs.length) u.voice = vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); })[0] || vs[0];
  var label = btn ? btn.textContent : "";
  speaking = { btn: btn, label: label };
  if (btn) btn.textContent = "⏹ Stop";
  function end() { if (btn) btn.textContent = label; if (speaking && speaking.btn === btn) speaking = null; }
  u.onend = end; u.onerror = end;
  ss.speak(u);
};
window.addEventListener("hashchange", function () { if (EV.canSpeak) window.speechSynthesis.cancel(); });

/* ============================================================
   OFFLINE PDFs: free PDFs saved on this device. Paid papers are never saved.
   ============================================================ */
ST.offline = Array.isArray(ST.offline) ? ST.offline : [];
var OFF = "eduverse-offline-v1", OFF_MAX_FILES = 8, OFF_MAX_BYTES = 90 * 1024 * 1024;
EV.offline = {
  supported: "caches" in window,
  has: function (f) { return ST.offline.some(function (x) { return x.f === f; }); },
  bytes: function () { return ST.offline.reduce(function (s, x) { return s + (x.size || 0); }, 0); },
  save: function (f, title) {
    if (!EV.offline.supported) { EV.toast("This browser cannot save files for offline use."); return Promise.resolve(false); }
    if (window.EVLive && EVLive.isPaidPath && EVLive.isPaidPath(f)) { EV.toast("Paid papers cannot be saved for offline use."); return Promise.resolve(false); }
    if (EV.offline.has(f)) return Promise.resolve(true);
    if (ST.offline.length >= OFF_MAX_FILES) { EV.toast("You can keep " + OFF_MAX_FILES + " PDFs offline. Remove one first (Dashboard → Offline library)."); return Promise.resolve(false); }
    EV.toast("Saving for offline…");
    var url = EV.pdfView(f);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("http");
      var copy = r.clone();
      return r.blob().then(function (b) {
        if (EV.offline.bytes() + b.size > OFF_MAX_BYTES) { EV.toast("Not enough offline space. Remove a PDF first."); return false; }
        return caches.open(OFF).then(function (c) { return c.put(url, copy); }).then(function () {
          ST.offline.push({ f: f, t: title || f.split("/").pop(), size: b.size, ts: Date.now() }); save();
          EV.toast("✓ Saved. You can open it without internet."); return true;
        });
      });
    }).catch(function () { EV.toast("Could not save it. Check your connection and try again."); return false; });
  },
  remove: function (f) {
    ST.offline = ST.offline.filter(function (x) { return x.f !== f; }); save();
    if (!EV.offline.supported) return Promise.resolve();
    return caches.open(OFF).then(function (c) { return c.delete(EV.pdfView(f)); }).catch(function () {});
  },
  open: function (url) {
    return caches.open(OFF).then(function (c) { return c.match(url); }).then(function (r) {
      if (!r) return false;
      return r.blob().then(function (b) {
        var p = b.type === "application/pdf" ? b : new Blob([b], { type: "application/pdf" });
        window.open(URL.createObjectURL(p), "_blank"); return true;
      });
    }).catch(function () { return false; });
  }
};
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-off]");
  if (b) {
    e.preventDefault();
    var f = b.dataset.off;
    if (EV.offline.has(f)) { EV.offline.remove(f).then(function () { EV.toast("Removed from offline."); paintOffBtns(); }); return; }
    EV.offline.save(f, b.dataset.offt).then(paintOffBtns); return;
  }
  if (!navigator.onLine) {
    var a = e.target.closest("a[href]");
    if (a && /\.pdf(\?|#|$)/i.test(a.getAttribute("href") || "")) {
      e.preventDefault();
      EV.offline.open(a.href).then(function (ok) { if (!ok) EV.toast("You are offline, and this PDF was not saved. Save PDFs for offline while you have internet."); });
    }
  }
}, true);
function paintOffBtns() {
  $$("[data-off]").forEach(function (b) {
    var has = EV.offline.has(b.dataset.off);
    b.textContent = has ? "✓ Offline" : "⬇ Offline"; b.classList.toggle("gold", has);
  });
}
var offTimer = null;
try { new MutationObserver(function () { clearTimeout(offTimer); offTimer = setTimeout(paintOffBtns, 60); }).observe($("#view"), { childList: true, subtree: true }); } catch (e) {}

/* ============================================================
   DASHBOARD additions: shields, plan card, offline library
   ============================================================ */
var origDash = V.dashboard;
V.dashboard = function (el) {
  origDash(el);
  var best = $("#dashBest", el), sh = Math.max(0, ST.shields || 0);
  if (best) best.insertAdjacentHTML("afterend", '<span class="small muted" title="A shield saves your streak when you miss one day. You earn one every 7 days of a streak (keep up to 2).">🛡️ Streak shields: <b>' + sh + "</b> of 2</span>");
  var top = $(".dashTop", el); if (!top) return;
  var sm = planSummary(), card;
  if (sm) {
    card = '<section class="sect" style="padding-top:18px"><a class="card stack plDash" href="#plan"><div class="hd"><h3>📅 Exam plan · ' + esc(sm.o.s.name) + " in " + esc(examLabel(sm.left)) + '</h3><span class="pill gold">' + sm.done + " / " + sm.tasks.length + ' today</span></div><div class="bar"><i style="width:' + (sm.tasks.length ? Math.round(100 * sm.done / sm.tasks.length) : 0) + '%"></i></div><span class="small muted">Open today\'s plan →</span></a></section>';
  } else {
    card = '<section class="sect" style="padding-top:18px"><a class="card stack plDash" href="#plan"><div class="hd"><h3>📅 Exam countdown plan</h3><span class="pill">New</span></div><span class="small muted">Add your exam date and get a short daily plan that adjusts when you miss a day. →</span></a></section>';
  }
  var off = "";
  if (EV.offline.supported && ST.offline.length) {
    off = '<section class="sect" style="padding-top:18px"><div class="card stack"><div class="hd"><h3>📥 Offline library</h3><span class="pill">' + ST.offline.length + " / " + OFF_MAX_FILES + " · " + (EV.offline.bytes() / 1048576).toFixed(1) + ' MB</span></div>' +
      ST.offline.map(function (x) { return '<div class="row" style="justify-content:space-between;gap:10px"><span class="small">' + esc(x.t) + '</span><span class="row"><a class="btn sm" href="' + esc(EV.pdfView(x.f)) + '" target="_blank" rel="noopener">Open</a><button class="btn sm ghost" type="button" data-offrm="' + esc(x.f) + '">Remove</button></span></div>'; }).join("") + "</div></section>";
  }
  var holder = document.createElement("div"); holder.innerHTML = card + off;
  var ref = top.nextSibling;
  while (holder.firstChild) top.parentNode.insertBefore(holder.firstChild, ref);
  (el.firstChild || el).addEventListener("click", function (e) { var r = e.target.closest("[data-offrm]"); if (r) EV.offline.remove(r.dataset.offrm).then(function () { EV.render(); }); });
  var streakCell = $(".dashTop .cell", el);
  if (streakCell && ST.streak.count >= 2 && !$("[data-share=streak]", el)) {
    streakCell.insertAdjacentHTML("beforeend", EV.shareBtn({ k: "streak", e: "🔥", ey: "Daily streak", b: String(ST.streak.count), bs: ST.streak.count === 1 ? "day streak" : "day streak", l: "Best streak: " + EV.bestStreak() + " days · Level " + EV.levelProgress(EV.shownXP()).l + " · " + EV.shownXP() + " XP" }));
  }
};
})();
