/* EduVerse · classes.js: teacher classes. Needs server-changes/classes.sql (and server-changes/user-tests.sql for "My tests").
   A verified educator makes a class (6-letter code), students join with the code, the teacher gives the class one of their own
   tests and sees every student's score. Teachers see a student's FIRST NAME, scores and times only. Scores are worked out in the
   student's browser (like squad challenges): it is classwork practice, not an exam.
   Pages: #classes (teacher's classes / the student's classes) and #classes-<id> (one class). The class page has parts
   (tabs): for the teacher Board · Class work · Results · Students, for a student Board · Class work.
   The Board is drawn by classboard.js (EV.classBoard, needs server-changes/class-messages.sql).
   A class can have any number of students: the class page asks the server for one page of students at a time
   (eduverse_class_overview + eduverse_class_students, also in class-messages.sql). When that file has not been run yet the
   page falls back to the older all-in-one call (eduverse_class_detail) and pages through it on the device.
   Uses these from the "My tests" feature, each one guarded: EV.tests.pick(cb), EV.tests.play(key, {onFinish}), EV.textOk(str). */
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var $ = EV.$, esc = EV.esc, V = EV.views;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var LEVELS = ["O Level", "IGCSE", "A Level", "Edexcel IAL", "Other"];

/* ------------------------------------------------------------------ server calls */
function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; x.status = e.status; throw x;
  });
}
/* who may make and run classes: a verified educator, or the site owner or a co-owner (the server checks the same) */
function isTeacher() { return !!((LV.isEducator && LV.isEducator()) || (LV.isOwner && LV.isOwner())); }

/* ------------------------------------------------------------------ small helpers */
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function mmss(s) { s = Math.max(0, Math.round(Number(s) || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
function num(x) { x = Number(x) || 0; return Math.round(x * 10) / 10; }
function pct(score, total) { return total > 0 ? Math.round(1000 * Number(score) / Number(total)) / 10 : 0; }
function when(iso) {
  var d = new Date(iso); if (isNaN(d)) return "";
  try { return d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d.toString().slice(0, 21); }
}
function kindName(k) { return k === "mcq" ? "Multiple choice" : k === "written" ? "Written" : k === "cards" ? "Cards" : "Test"; }
function badText(str) {
  if (!str || !EV.textOk) return "";
  var r; try { r = EV.textOk(str); } catch (e) { return ""; }
  return r && r.ok === false ? "That has something that is not allowed on EduVerse" + (r.why ? " (" + r.why + ")" : "") + ". Please change it." : "";
}
function copyText(txt, okMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast(okMsg); }, function () { EV.toast(txt); });
  else EV.toast(txt);
}
function inviteText(c) { return 'Join my EduVerse class "' + c.name + '": open ' + siteUrl() + "#classes and enter the code " + c.code; }
function localNow() { var d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }
function setupBox(what) { return '<div class="empty"><b>' + what + ' are almost ready</b><span>The classes database step has not been finished yet. Please check back soon.</span></div>'; }
/* tap twice to confirm (used for leaving, removing, archiving) */
function armed(btn, label, run) {
  if (btn.dataset.sure) { delete btn.dataset.sure; run(); return; }
  var old = btn.textContent; btn.dataset.sure = "1"; btn.textContent = label;
  setTimeout(function () { if (btn.isConnected && btn.dataset.sure) { delete btn.dataset.sure; btn.textContent = old; } }, 4000);
}

/* ------------------------------------------------------------------ styles (one block, added once) */
(function () {
  if (document.getElementById("clsCss")) return;
  var s = document.createElement("style"); s.id = "clsCss";
  s.textContent =
    ".clsCode{font:700 1.5rem var(--mono,monospace);letter-spacing:.22em;color:var(--gold)}" +
    ".clsTabs{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 0}" +
    ".clsTabs button{min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--dim);font:600 .86rem var(--body);cursor:pointer}" +
    ".clsTabs button[aria-selected=true]{color:var(--gold);border-color:var(--goldline);background:var(--goldsoft)}" +
    ".clsForm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:10px;align-items:end}" +
    ".clsForm.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.clsForm .wide{grid-column:1/-1}" +
    ".clsJoin{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}.clsJoin .field{flex:1;min-width:140px}" +
    ".clsJoin input{text-transform:uppercase;letter-spacing:.2em;font-family:var(--mono,monospace)}" +
    ".clsAs{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--rim);border-radius:12px;background:var(--deck2)}" +
    ".clsAs.done{border-color:rgba(94,227,154,.35)}.clsAs>div{min-width:0}.clsAs b{overflow-wrap:anywhere}" +
    ".clsTblWrap{overflow-x:auto;border:1px solid var(--rim);border-radius:12px;max-width:100%}" +
    ".clsTbl{border-collapse:collapse;width:100%;font-size:.82rem}" +
    ".clsTbl th,.clsTbl td{padding:9px 11px;border-bottom:1px solid var(--rim);text-align:left;vertical-align:top;white-space:nowrap}" +
    ".clsTbl thead th{font-size:.72rem;color:var(--dim);font-weight:700;background:var(--deck2);white-space:normal;min-width:96px;max-width:170px}" +
    ".clsTbl th:first-child,.clsTbl td:first-child{position:sticky;left:0;background:var(--deck);z-index:1;min-width:92px;font-weight:700}.clsTbl thead th:first-child{background:var(--deck2)}" +
    ".clsTbl tfoot td,.clsTbl tfoot th{border-bottom:0;background:var(--deck2);color:var(--dim)}" +
    ".clsTbl small{color:var(--dim);font-weight:500}.clsNo{color:var(--dim);font-style:italic}.clsLow{color:var(--bad)}" +
    ".clsPage .btn,#clsDash .btn{min-height:40px}.clsList{display:grid;gap:10px}.clsMem{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--rim)}" +
    ".clsNote{border-left:3px solid var(--goldline);padding:2px 0 2px 12px;margin:0}" +
    ".clsMem small{margin-left:auto;text-align:right}.clsMem span{overflow-wrap:anywhere;min-width:0}" +
    ".clsPager{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:6px}" +
    ".clsTabs button .cbUn{margin-left:6px}.clsFind{max-width:340px}.clsFind input{font-size:16px;min-height:44px}" +
    "@media(max-width:700px){.clsForm{grid-template-columns:minmax(0,1fr)}.clsForm.two{grid-template-columns:minmax(0,1fr)}.clsAs .btn{width:100%}}";
  document.head.appendChild(s);
})();

/* ------------------------------------------------------------------ shared state */
var S = { mode: "", list: undefined, det: null, ov: null, legacy: false, kind: "", cls: null, tab: "", noBoard: false, mine: undefined, err: "", seq: 0, busy: false, form: {}, pick: null, sort: "name",
  stu: { q: "", off: 0, data: null, seq: 0 }, res: { off: 0, data: null, seq: 0 } };
var STU_PAGE = 50, RES_PAGE = 25;
/* a short-lived copy of "my classes" for the dashboard card */
var DASH = { at: 0, mine: undefined, setup: false, email: "" };
var FIELDS = ["clsName", "clsLevel", "clsSubject", "asDue", "asNote", "clsJoinCode", "clsFind"];
function keep(el) { FIELDS.forEach(function (id) { var n = el.querySelector("#" + id); if (n) S.form[id] = n.value; }); }
function restore(el) { FIELDS.forEach(function (id) { var n = el.querySelector("#" + id); if (n && S.form[id] != null) n.value = S.form[id]; }); }
function clearFields(el, ids) { ids.forEach(function (id) { var n = el.querySelector("#" + id); if (n) n.value = ""; S.form[id] = ""; }); }
function say(el, t, bad) { var m = el.querySelector("#clsMsg"); if (!m) { EV.toast(t); return; } m.textContent = t; m.style.color = bad ? "var(--bad)" : ""; }
function errText(e) { return e.setup ? "Classes are not ready yet." : (e.message || "Something went wrong."); }
/* a different account on the same page (sign out, sign in): forget everything the last one saw */
function sameUser() {
  var e = (LV.user() || {}).email || "";
  if (e === DASH.email) return;
  DASH.email = e; DASH.mine = undefined; DASH.at = 0; DASH.setup = false;
  S.list = undefined; S.mine = undefined; S.det = null; S.ov = null; S.cls = null; S.kind = ""; S.tab = ""; S.noBoard = false; S.pick = null; S.form = {}; S.mode = ""; S.forced = false; S.asked = false; S.sel = "";
  S.stu = { q: "", off: 0, data: null, seq: 0 }; S.res = { off: 0, data: null, seq: 0 };
}
function myClasses(force) {
  sameUser();
  if (!force && DASH.mine !== undefined && Date.now() - DASH.at < 60000) return Promise.resolve(DASH.mine);
  return rpc("eduverse_my_classes").then(function (r) { DASH.mine = Array.isArray(r) ? r : []; DASH.at = Date.now(); DASH.setup = false; return DASH.mine; },
    function (e) { if (e.setup) DASH.setup = true; DASH.mine = e.setup ? null : DASH.mine; DASH.at = Date.now(); throw e; });
}
function forgetDash() { DASH.at = 0; }

/* ------------------------------------------------------------------ joining and leaving (page and dashboard) */
function join(code, done) {
  code = String(code || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) { EV.toast("A class code has 6 letters and numbers."); return; }
  if (S.busy) return; S.busy = true;
  rpc("eduverse_class_join", { p_code: code }).then(function (r) {
    S.busy = false;
    if (!r) { EV.toast("No class has that code. Check it and try again."); return; }
    forgetDash(); S.form.clsJoinCode = "";
    EV.toast("🎉 You joined " + r.name + "!"); if (done) done(r);
  }, function (e) { S.busy = false; EV.toast(e.setup ? "Classes are not ready yet." : e.message); });
}

/* ------------------------------------------------------------------ doing an assignment */
/* A finished score stays on this device (for this account only) until the server has it, so a lost connection does not lose the work. */
function me() { return (LV.user() || {}).email || ""; }
function waiting(id) { var w = (EV.ST.clsWaiting || {})[id]; return w && w.u === me() ? w : null; }
function drop(id) { if (EV.ST.clsWaiting && EV.ST.clsWaiting[id]) { delete EV.ST.clsWaiting[id]; EV.save(); } }
function handIn(id, cls, after) {
  var w = waiting(id); if (!w) { if (after) after(); return; }
  var to = cls && cls.teacher || "your teacher";
  rpc("eduverse_class_submit", { p_assignment: id, p_score: w.score, p_total: w.total, p_secs: w.secs }).then(function (res) {
    drop(id); forgetDash(); EV.toast("✓ Handed in to " + to + "." + (res && res.late ? " It is marked late." : "")); if (after) after();
  }, function (e) {
    var had = /already handed/i.test(e.message);                /* it arrived; only the answer was lost */
    if (had || (!e.setup && e.status === 400)) drop(id);
    forgetDash();
    EV.toast(had ? "✓ Handed in to " + to + "." : e.setup ? "Classes are not ready yet." : e.status === 400 ? e.message : e.message + " Your score is kept: press “Hand it in” on your class page.");
    if (after) after();
  });
}
function doAssignment(a, cls, after) {
  if (!EV.tests || !EV.tests.play) { EV.toast("My tests is not available yet. Please try again soon."); return; }
  if (!a || !a.test_key) { EV.toast("This test cannot be opened right now. Ask your teacher."); return; }
  var sent = false;
  EV.tests.play(a.test_key, { onFinish: function (r) {
    if (sent) return; sent = true;
    r = r || {};
    if (!(Number(r.total) >= 1)) { EV.toast("That test had no marked questions, so nothing was handed in."); return; }
    (EV.ST.clsWaiting = EV.ST.clsWaiting || {})[a.id] = { u: me(), score: Number(r.score) || 0, total: Math.round(Number(r.total)), secs: Math.max(0, Math.round(Number(r.secs) || 0)) };
    EV.save(); handIn(a.id, cls, after);
  } });
}

/* ------------------------------------------------------------------ CSV and the two ways of reading a class */
function csvCell(v) {
  v = String(v == null ? "" : v);
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; /* a spreadsheet would run it as a formula otherwise */
  return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
/* the older all-in-one answer (eduverse_class_detail) as a table: one row per student, one cell per assignment */
function table(det) {
  var as = (det.assignments || []).slice().reverse(), roster = det.roster || [], by = {};
  (det.results || []).forEach(function (r) { by[r.mid + "|" + r.aid] = r; });
  var rows = roster.map(function (s) {
    var cells = as.map(function (a) { return by[s.mid + "|" + a.id] || null; });
    var done = cells.filter(Boolean), avg = done.length ? done.reduce(function (t, r) { return t + pct(r.score, r.total); }, 0) / done.length : null;
    return { mid: s.mid, name: s.name, cells: cells, done: done.length, avg: avg === null ? null : Math.round(avg * 10) / 10 };
  });
  var cols = as.map(function (a, i) {
    var got = rows.map(function (r) { return r.cells[i]; }).filter(Boolean);
    return { a: a, n: got.length, avg: got.length ? Math.round(got.reduce(function (t, r) { return t + pct(r.score, r.total); }, 0) / got.length * 10) / 10 : null };
  });
  return { as: as, rows: rows, cols: cols };
}
function sortRows(rows, how) {
  var r = rows.slice();
  function a(x) { return x.avg === null ? -1 : x.avg; }
  if (how === "high") r.sort(function (x, y) { return a(y) - a(x) || x.name.localeCompare(y.name); });
  else if (how === "low") r.sort(function (x, y) { return (x.avg === null ? 999 : x.avg) - (y.avg === null ? 999 : y.avg) || x.name.localeCompare(y.name); });
  else if (how === "missing") r.sort(function (x, y) { return (x.done - x.cells.length) - (y.done - y.cells.length) || x.name.localeCompare(y.name); });
  else r.sort(function (x, y) { return x.name.localeCompare(y.name); });
  return r;
}
/* the older answer, turned into what eduverse_class_overview gives ... */
function localOverview(det) {
  var t = table(det), cols = {};
  t.cols.forEach(function (c) { cols[c.a.id] = c; });
  var none = sortRows(t.rows.filter(function (r) { return r.done === 0; }), "name"), low = sortRows(t.rows.filter(function (r) { return r.avg !== null && r.avg < 40; }), "low");
  return { "class": det["class"], students: (det.roster || []).length,
    assignments: (det.assignments || []).map(function (a) { var c = cols[a.id]; return { id: a.id, title: a.title, kind: a.kind, total: a.total, note: a.note, due_at: a.due_at, closed: a.closed, created_at: a.created_at, done: c ? c.n : 0, avg: c ? c.avg : null }; }),
    not_started: { n: none.length, names: none.slice(0, 8).map(function (r) { return r.name; }) },
    low: { n: low.length, names: low.slice(0, 8).map(function (r) { return { name: r.name, avg: r.avg }; }) } };
}
/* ... and into what one page of eduverse_class_students gives */
function localStudents(det, o) {
  var t = table(det), rows = sortRows(t.rows, o.sort || "name"), q = String(o.q || "").trim().toLowerCase();
  var f = q ? rows.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0; }) : rows;
  return { total: rows.length, matched: f.length, offset: o.off, limit: o.limit, rows: f.slice(o.off, o.off + o.limit).map(function (r) {
    var x = { mid: r.mid, name: r.name, done: r.done, avg: r.avg };
    if (o.cells) x.cells = r.cells.filter(Boolean).map(function (c) { return { aid: c.aid, score: c.score, total: c.total, secs: c.secs, late: c.late }; });
    return x;
  }) };
}
/* assignments: newest first, as the server gives them. rows: students, each with its cells */
function csvBuild(assignments, rows) {
  var as = assignments.slice().reverse(), out = [["Student"].concat(as.map(function (a) { return a.title; }), ["Average %"])];
  rows.forEach(function (r) {
    var by = {}; (r.cells || []).forEach(function (c) { by[c.aid] = c; });
    out.push([r.name].concat(as.map(function (a) { var c = by[a.id]; return c ? num(c.score) + "/" + c.total + (c.late ? " (late)" : "") : "not done"; }), [r.avg == null ? "" : Number(r.avg)]));
  });
  out.push(["Class average"].concat(as.map(function (a) { return a.avg == null ? "" : Number(a.avg) + "%"; }), [""]));
  return out.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
}
function csvFor(det, how) { return csvBuild(localOverview(det).assignments, localStudents(det, { off: 0, limit: 1e9, sort: how || "name", cells: true }).rows); }
function download(name, text) {
  var blob = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; a.style.display = "none"; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
}
function fileName(c) { return "class-" + String(c.name || "results").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) + "-results.csv"; }

/* one class for its teacher: the new paged calls, or the older call when the newer SQL step has not been run */
function odd() { return new Error("Something went wrong. Please try again."); }
function getOverview() {
  return rpc("eduverse_class_overview", { p_class: S.sel }).then(function (r) {
    if (!r || !r["class"] || !Array.isArray(r.assignments)) throw odd();
    S.legacy = false; S.det = null; return r;
  }, function (e) {
    if (!e.setup) throw e;
    return rpc("eduverse_class_detail", { p_class: S.sel }).then(function (d) {
      if (!d || !d["class"]) throw odd();
      S.legacy = true; S.det = d; return localOverview(d);
    });
  });
}
function getStudents(o) {
  if (S.legacy) return S.det ? Promise.resolve(localStudents(S.det, o)) : Promise.reject(odd());
  return rpc("eduverse_class_students", { p_class: S.sel, p_offset: o.off, p_limit: o.limit, p_sort: o.sort || "name", p_search: o.q || "", p_cells: !!o.cells }).then(function (d) {
    if (!d || !Array.isArray(d.rows)) throw odd();
    return d;
  });
}
/* every student with every score, for the CSV file: 100 students a call */
function allRows(sort) {
  var rows = [];
  function next(off) {
    return getStudents({ off: off, limit: 100, sort: sort, q: "", cells: true }).then(function (d) {
      rows = rows.concat(d.rows || []);
      return d.rows && d.rows.length && rows.length < d.matched && rows.length < 20000 ? next(off + d.rows.length) : rows;
    });
  }
  return next(0);
}

/* ------------------------------------------------------------------ the page */
function head(sub) {
  return '<div class="pageHead"><span class="eyebrow"><b>Classes</b></span><h1>' + (S.mode === "teach" ? "Teacher classes" : "My classes") + '</h1><p class="sub">' + sub + "</p></div>";
}
function shell(el, sub, inner) {
  var tabs = "";
  if (isTeacher() && !S.sel) tabs = '<div class="clsTabs" role="tablist" aria-label="Classes view"><button type="button" role="tab" data-mode="teach" aria-selected="' + (S.mode === "teach") + '">🎓 Classes I teach</button><button type="button" role="tab" data-mode="learn" aria-selected="' + (S.mode === "learn") + '">🏫 Classes I joined</button></div>';
  keep(el);
  if (S.sel && EV.classBoard && EV.classBoard.hold) EV.classBoard.hold(S.sel);
  el.innerHTML = '<div class="in page clsPage">' + head(sub) + tabs + '<div style="margin-top:14px" id="clsBody">' + inner + "</div></div>";
  restore(el);
  wire(el);
}
function gate(el) {
  if (!LV.hasSession()) { el.innerHTML = '<div class="in page clsPage">' + head("Classes link a teacher with their students.") + '<div class="empty"><b>Sign in to use classes</b><span>Join a class with a code, or make one if you are a verified educator.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>'; return false; }
  return true;
}
V.classes = function (el, r) {
  regNav(); sameUser();
  var sel = r && r.id && UUID.test(r.id) ? r.id : "";
  if (sel !== S.sel) {
    S.pick = null; S.form.asDue = ""; S.form.asNote = ""; S.form.clsFind = ""; S.tab = ""; S.ov = null; S.det = null; S.cls = null; S.kind = "";
    S.stu = { q: "", off: 0, data: null, seq: 0 }; S.res = { off: 0, data: null, seq: 0 };
  }
  S.sel = sel;
  if (!gate(el)) return;
  /* the owner check comes from the server: ask once, then draw again */
  if (!isTeacher() && LV.checkOwner && !S.askedOwner) {
    S.askedOwner = true; LV.checkOwner().then(function () { if (isTeacher() && live(el)) EV.render(); }, function () { });
  }
  /* someone who signed up as an educator: ask once whether they are verified, then draw again */
  if (!isTeacher() && (LV.user() || {}).role === "teacher" && LV.educatorStatus && !S.asked) {
    S.asked = true; LV.educatorStatus().then(function () { if (isTeacher() && live(el)) EV.render(); }, function () { });
  }
  /* one class: a teacher gets the teacher page, unless this class is already known to be one they are a student in */
  if (!isTeacher()) { S.mode = "learn"; S.forced = true; }
  else {
    if (S.forced) { S.forced = false; S.mode = ""; }   /* this account turned out to be a verified educator after the first draw: start on "Classes I teach" */
    if (S.sel) S.mode = S.kind === "student" && S.cls && S.cls.id === S.sel ? "learn" : "teach"; else if (!S.mode) S.mode = "teach";
  }
  S.err = "";
  if (S.sel) return S.mode === "teach" ? loadDetail(el) : loadStudentClass(el);
  if (S.mode === "teach") return loadTeach(el);
  loadLearn(el);
};
function live(el) { return el.isConnected && EV.route && EV.route.name === "classes"; }
function students(n) { n = Number(n) || 0; return n + (n === 1 ? " student" : " students"); }
function boardPill(id) { return '<span data-cbun="' + esc(id) + '">' + (EV.classBoard ? EV.classBoard.pill(EV.classBoard.unread(id)) : "") + "</span>"; }
document.addEventListener("ev-classboard", function () {
  if (!EV.classBoard) return;
  [].forEach.call(document.querySelectorAll("[data-cbun]"), function (n) { var h = EV.classBoard.pill(EV.classBoard.unread(n.getAttribute("data-cbun"))); if (n.innerHTML !== h) n.innerHTML = h; });
});

/* ---- teacher: the list of classes ---- */
function loadTeach(el) {
  var q = ++S.seq; S.list = undefined; paintTeach(el);
  rpc("eduverse_teacher_classes").then(function (r) { if (q !== S.seq) return; S.list = Array.isArray(r) ? r : []; paintTeach(el); },
    function (e) { if (q !== S.seq) return; S.list = null; S.err = e.setup ? "setup" : e.message; paintTeach(el); });
}
function classCard(c) {
  return '<div class="card stack"><div class="hd"><h3>' + esc(c.name) + '</h3><span class="pill gold">' + students(c.students) + "</span></div>" +
    '<p class="small muted" style="margin:0">' + [c.level, c.subject].filter(Boolean).map(esc).join(" · ") + (c.level || c.subject ? " · " : "") + c.open_assignments + " open assignment" + (Number(c.open_assignments) === 1 ? "" : "s") + "</p>" +
    '<div class="row" style="justify-content:space-between"><div><div class="small muted">Class code</div><div class="clsCode">' + esc(c.code) + "</div></div>" +
    '<div class="row"><button class="btn sm" type="button" data-copy="' + esc(c.id) + '">Copy invite</button><a class="btn gold sm" href="#classes-' + esc(c.id) + '" data-open="' + esc(c.id) + '">Open class</a></div></div></div>';
}
function paintTeach(el) {
  if (!live(el)) return;
  var sub = "Make a class, write to it on its board, give it one of your tests and see everyone's scores. Students share only their first name with you.";
  if (S.err === "setup") { shell(el, sub, setupBox("Classes")); return; }
  if (S.err) { shell(el, sub, '<div class="empty"><b>Could not load your classes</b><span>' + esc(S.err) + '</span><button class="btn gold sm" type="button" id="clsRetry">Try again</button></div>'); return; }
  if (S.list === undefined) { shell(el, sub, '<div class="empty" role="status"><b>Loading your classes…</b></div>'); return; }
  var open = (S.list || []).filter(function (c) { return !c.archived; }), arch = (S.list || []).filter(function (c) { return c.archived; });
  var h = '<div class="card stack"><h3>Make a class</h3><p class="small muted" style="margin:0">You get a 6-letter code to give your students. You can have up to 10 classes. A class can be any size.</p>' +
    '<div class="clsForm"><label class="field" for="clsName">Class name<input id="clsName" maxlength="40" autocomplete="off" placeholder="For example: 10B Chemistry"></label>' +
    '<label class="field" for="clsLevel">Level (optional)<select id="clsLevel"><option value="">Not set</option>' + LEVELS.map(function (l) { return "<option>" + l + "</option>"; }).join("") + "</select></label>" +
    '<label class="field" for="clsSubject">Subject (optional)<input id="clsSubject" maxlength="40" autocomplete="off" placeholder="For example: Chemistry"></label>' +
    '<button class="btn gold" type="button" id="clsCreate">Create class</button></div><div class="small" id="clsMsg" role="status" aria-live="polite"></div></div>';
  h += '<section class="clsList" style="margin-top:14px">' + (open.length ? open.map(classCard).join("") : '<div class="empty"><b>No classes yet</b><span>Make your first class above, then share its code.</span></div>') + "</section>";
  if (arch.length) h += '<details style="margin-top:14px"><summary class="small" style="cursor:pointer;min-height:40px;display:flex;align-items:center">Archived classes (' + arch.length + ")</summary><div class=\"clsList\">" +
    arch.map(function (c) { return '<div class="card stack"><div class="hd"><h3>' + esc(c.name) + '</h3><span class="pill">Archived</span></div><div class="row"><a class="btn sm" href="#classes-' + esc(c.id) + '">See results</a><button class="btn sm" type="button" data-restore="' + esc(c.id) + '">Restore class</button></div></div>'; }).join("") + "</div></details>";
  shell(el, sub, h);
}

/* ---- one class: the parts (tabs) ---- */
function curTab(kinds) { return kinds.indexOf(S.tab) >= 0 ? S.tab : (S.legacy || S.noBoard || !EV.classBoard ? "work" : "board"); }
function tabsHTML(items, cur) {
  return '<div class="clsTabs" role="tablist" aria-label="Parts of this class" id="clsParts">' + items.map(function (x) {
    return '<button type="button" role="tab" id="clsTab-' + x[0] + '" data-tab="' + x[0] + '" aria-selected="' + (cur === x[0]) + '" aria-controls="clsTabBody" tabindex="' + (cur === x[0] ? "0" : "-1") + '">' + x[1] + "</button>";
  }).join("") + "</div>";
}
function panel(tab, inner) { return '<div id="clsTabBody" role="tabpanel" aria-labelledby="clsTab-' + tab + '" style="margin-top:14px">' + inner + "</div>"; }
function repaintClass(el) { if (S.mode === "learn") paintStudentClass(el); else paintDetail(el); }
function mountBoard(el) {
  var slot = el.querySelector("#clsBoard"); if (!slot) return;
  if (!EV.classBoard) { slot.innerHTML = '<div class="empty"><b>The class board is almost ready</b><span>Please check back soon.</span></div>'; return; }
  var id = S.sel;
  EV.classBoard.mount(slot, { id: id, onState: function (st) {
    if (!live(el) || S.sel !== id) return;
    if (st.setup && !S.noBoard) { S.noBoard = true; if (!S.tab) repaintClass(el); }
    else if (st.loaded) S.noBoard = false;
    /* students joined or left while the teacher's page was open: the board knows the new number, so bring the top of the page up to date */
    if (st.loaded && S.mode === "teach" && S.ov && st.students != null && st.students !== Number(S.ov.students) && Date.now() - (S.ovAt || 0) > 8000) {
      S.ovAt = Date.now();
      getOverview().then(function (r) { if (!live(el) || S.sel !== id) return; if (JSON.stringify(r) !== JSON.stringify(S.ov)) { S.ov = r; S.stu.data = null; S.res.data = null; paintDetail(el); } }, function () { });
    }
  } });
}
function pager(kind, d, word) {
  var from = d.matched ? d.offset + 1 : 0, to = Math.min(d.matched, d.offset + d.rows.length);
  if (d.offset === 0 && to >= d.matched) return "";
  return '<div class="clsPager"><span class="small muted">' + word + " " + from + " to " + to + " of " + d.matched + '</span><div class="row"><button class="btn sm" type="button" data-pg="' + kind + '" data-dir="-1"' + (d.offset <= 0 ? " disabled" : "") + '>← Previous</button><button class="btn sm" type="button" data-pg="' + kind + '" data-dir="1"' + (to >= d.matched ? " disabled" : "") + ">Next →</button></div></div>";
}
/* draw a box again and keep the keyboard on the pager button that was pressed */
function setBox(box, html) {
  var a = document.activeElement, pg = a && box.contains(a) && a.getAttribute("data-pg") ? [a.getAttribute("data-pg"), a.getAttribute("data-dir")] : null;
  box.innerHTML = html;
  if (pg) { var n = box.querySelector('[data-pg="' + pg[0] + '"][data-dir="' + pg[1] + '"]:not(:disabled)') || box.querySelector("[data-pg]:not(:disabled)"); if (n) n.focus({ preventScroll: true }); }
}

/* ---- teacher: one class ---- */
function loadDetail(el) {
  var q = ++S.seq, had = S.ov && S.kind === "teacher" && S.ov["class"] && S.ov["class"].id === S.sel ? JSON.stringify(S.ov) : "";
  S.err = "";
  if (had) paintDetail(el);   /* drawn again for another reason: show what we have, then check for changes */
  else el.innerHTML = '<div class="in page clsPage">' + head("") + '<div class="empty" role="status"><b>Loading your class…</b></div></div>';
  getOverview().then(function (r) { if (q !== S.seq) return; S.ov = r; S.kind = "teacher"; if (JSON.stringify(r) !== had) paintDetail(el); },
    function (e) {
      if (q !== S.seq) return;
      S.ov = null; S.kind = "";
      if (!e.setup && /not found/i.test(e.message || "")) { S.mode = "learn"; loadStudentClass(el); return; }   /* a teacher who is a student in this class */
      S.err = e.setup ? "setup" : e.message; paintDetail(el);
    });
}
function summary(o) {
  if (!o.students) return '<p class="small muted" style="margin:0">No students have joined yet. Share the class code.</p>';
  if (!o.assignments.length) return '<p class="small muted" style="margin:0">Give the class a test to see results here.</p>';
  var ns = o.not_started || { n: 0, names: [] }, lw = o.low || { n: 0, names: [] };
  function more(x) { return x.n > x.names.length ? " and " + (x.n - x.names.length) + " more" : ""; }
  return '<div class="stack" style="gap:6px"><p style="margin:0"><b>Not started yet:</b> ' + (ns.n ? esc(ns.names.join(", ")) + more(ns) : "nobody 🎉") + "</p>" +
    '<p style="margin:0"><b>Finding it hard (under 40%):</b> ' + (lw.n ? esc(lw.names.map(function (x) { return x.name + " (" + Math.round(x.avg) + "%)"; }).join(", ")) + more(lw) : "nobody") + "</p></div>";
}
function workHTML(o) {
  var c = o["class"], h = "";
  if (!c.archived) {
    var pickLabel = S.pick ? esc(S.pick.title) + ' <span class="small muted">· ' + esc(kindName(S.pick.kind)) + (S.pick.questions ? " · " + S.pick.questions + " questions" : "") + "</span>" : '<span class="muted">No test chosen yet</span>';
    h += '<div class="card stack"><h3>Give the class a test</h3><p class="small muted" style="margin:0">Choose one of your own tests from My tests. Students do it on EduVerse and you see their scores under Results.</p>' +
      '<div class="row" style="gap:10px"><button class="btn teal" type="button" id="asPick">📚 Choose one of my tests</button><span id="asPicked" aria-live="polite">' + pickLabel + "</span></div>" +
      '<div class="clsForm two"><label class="field" for="asDue">Due date and time (optional)<input id="asDue" type="datetime-local" min="' + localNow() + '"></label>' +
      '<label class="field" for="asNote">Note for students (optional)<input id="asNote" maxlength="200" autocomplete="off" placeholder="For example: Do this before Friday\'s lesson"></label></div>' +
      '<div class="row"><button class="btn gold" type="button" id="asGo"' + (S.pick ? "" : " disabled") + '>Give to class</button></div></div>';
  }
  h += '<div class="card stack"' + (c.archived ? "" : ' style="margin-top:14px"') + '><h3>Assignments</h3>' + (o.assignments.length ? '<div class="clsList">' + o.assignments.map(function (a) {
    return '<div class="clsAs"><div><b>' + esc(a.title) + '</b> <span class="pill">' + esc(kindName(a.kind)) + "</span>" + (a.closed ? ' <span class="pill">Closed</span>' : "") +
      '<div class="small muted">' + (a.due_at ? "Due " + esc(when(a.due_at)) : "No due date") + " · " + (Number(a.done) || 0) + " of " + o.students + " done" + (a.avg != null ? " · average " + Math.round(a.avg) + "%" : "") + "</div>" +
      (a.note ? '<p class="small clsNote">' + esc(a.note) + "</p>" : "") + '</div><button class="btn sm" type="button" data-close="' + esc(a.id) + '" data-to="' + (a.closed ? "0" : "1") + '">' + (a.closed ? "Open again" : "Close assignment") + "</button></div>";
  }).join("") + "</div>" : '<p class="small muted" style="margin:0">Nothing has been given out yet.</p>') + "</div>";
  return h;
}
function resultsHTML(o) {
  if (!o.students || !o.assignments.length) return '<div class="card stack"><h3>Results</h3>' + summary(o) + "</div>";
  return '<div class="card stack"><div class="hd"><h3>Results</h3><div class="row"><label class="field" for="clsSort" style="margin:0"><span class="sr">Sort students</span><select id="clsSort">' +
    [["name", "Sort: name A to Z"], ["high", "Sort: highest average"], ["low", "Sort: lowest average"], ["missing", "Sort: most not done"]].map(function (x) { return '<option value="' + x[0] + '"' + (S.sort === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") +
    '</select></label><button class="btn sm" type="button" id="clsCsv">⬇ Download CSV</button></div></div>' +
    '<div id="clsResBox"><p class="small muted" role="status" style="margin:0">Loading the results…</p></div>' +
    '<p class="small muted" style="margin:0">Scores are worked out in the student\'s browser. They are classwork practice, not exam marks. Times are shown as minutes:seconds.' + (o.students > RES_PAGE ? " The table shows " + RES_PAGE + " students at a time; the CSV file has everyone." : "") + "</p></div>";
}
function loadResults(el) {
  var box = el.querySelector("#clsResBox"); if (!box) return;
  var q = ++S.res.seq;
  if (S.res.data) paintResults(el);
  getStudents({ off: S.res.off, limit: RES_PAGE, sort: S.sort, q: "", cells: true }).then(function (d) {
    if (q !== S.res.seq) return;
    if (!d.rows.length && S.res.off > 0) { S.res.off = Math.max(0, Math.floor((d.matched - 1) / RES_PAGE) * RES_PAGE); loadResults(el); return; }
    S.res.data = d; paintResults(el);
  }, function (e) { if (q !== S.res.seq) return; var b = el.querySelector("#clsResBox"); if (b) b.innerHTML = '<p class="small" role="alert" style="margin:0;color:var(--bad)">' + esc(errText(e)) + ' <button class="btn sm" type="button" data-again="res">Try again</button></p>'; });
}
function paintResults(el) {
  var box = el.querySelector("#clsResBox"), d = S.res.data, o = S.ov; if (!box || !d || !o) return;
  var as = o.assignments.slice().reverse();
  var h = '<div class="clsTblWrap" role="region" aria-label="Class results table" tabindex="0"><table class="clsTbl"><thead><tr><th scope="col">Student</th>' +
    as.map(function (a) { return '<th scope="col">' + esc(a.title) + (a.due_at ? "<br><small>due " + esc(when(a.due_at)) + "</small>" : "") + (a.closed ? '<br><small>closed</small>' : "") + "</th>"; }).join("") + '<th scope="col">Average</th></tr></thead><tbody>' +
    d.rows.map(function (r) {
      var by = {}; (r.cells || []).forEach(function (c) { by[c.aid] = c; });
      return "<tr><th scope=\"row\">" + esc(r.name) + "</th>" + as.map(function (a) {
        var c = by[a.id];
        return c ? "<td><b" + (pct(c.score, c.total) < 40 ? ' class="clsLow"' : "") + ">" + num(c.score) + "/" + c.total + "</b> <small>" + mmss(c.secs) + "</small>" + (c.late ? ' <span class="pill bad">Late</span>' : "") + "</td>" : '<td><span class="clsNo">not done</span></td>';
      }).join("") + "<td>" + (r.avg == null ? '<span class="clsNo">–</span>' : "<b" + (r.avg < 40 ? ' class="clsLow"' : "") + ">" + Math.round(r.avg) + "%</b>") + "</td></tr>";
    }).join("") + "</tbody><tfoot><tr><th scope=\"row\">Class average</th>" + as.map(function (a) { return "<td>" + (a.avg == null ? "–" : "<b>" + Math.round(a.avg) + "%</b>") + " <small>· " + (Number(a.done) || 0) + " of " + o.students + " done</small></td>"; }).join("") + "<td></td></tr></tfoot></table></div>" +
    pager("res", d, "Students");
  setBox(box, h);
}
function studentsHTML(o) {
  var c = o["class"];
  return '<div class="card stack"><h3>Students</h3><p class="small muted" style="margin:0">You see first names only. Students can leave the class whenever they like.</p>' +
    (o.students ? (o.students > 8 ? '<label class="field clsFind" for="clsFind">Find a student<input id="clsFind" type="search" maxlength="40" autocomplete="off" placeholder="Type a first name"></label>' : "") +
      '<div id="clsStuBox"><p class="small muted" role="status" style="margin:0">Loading the students…</p></div><div class="sr" id="clsStuSay" role="status" aria-live="polite"></div>'
      : '<p class="small muted" style="margin:0">Nobody has joined yet. Share the code <b>' + esc(c.code) + "</b>.</p>") + "</div>";
}
function loadStudents(el) {
  var box = el.querySelector("#clsStuBox"); if (!box) return;
  var q = ++S.stu.seq;
  if (S.stu.data) paintStudents(el);
  getStudents({ off: S.stu.off, limit: STU_PAGE, sort: "name", q: S.stu.q }).then(function (d) {
    if (q !== S.stu.seq) return;
    if (!d.rows.length && S.stu.off > 0) { S.stu.off = Math.max(0, Math.floor((d.matched - 1) / STU_PAGE) * STU_PAGE); loadStudents(el); return; }
    S.stu.data = d; paintStudents(el);
    var say = el.querySelector("#clsStuSay"); if (say) say.textContent = S.stu.q ? d.matched + (d.matched === 1 ? " student found" : " students found") : "";
  }, function (e) { if (q !== S.stu.seq) return; var b = el.querySelector("#clsStuBox"); if (b) b.innerHTML = '<p class="small" role="alert" style="margin:0;color:var(--bad)">' + esc(errText(e)) + ' <button class="btn sm" type="button" data-again="stu">Try again</button></p>'; });
}
function paintStudents(el) {
  var box = el.querySelector("#clsStuBox"), d = S.stu.data, o = S.ov; if (!box || !d || !o) return;
  var n = o.assignments.length;
  var h = d.rows.length ? d.rows.map(function (s) {
    return '<div class="clsMem"><span>' + esc(s.name) + "</span>" + (n ? '<small class="muted">' + (Number(s.done) || 0) + " of " + n + " done" + (s.avg != null ? " · " + Math.round(s.avg) + "%" : "") + "</small>" : "") +
      '<button class="btn ghost sm" type="button" data-rm="' + esc(s.mid) + '" aria-label="Remove ' + esc(s.name) + ' from the class">Remove</button></div>';
  }).join("") : '<p class="small muted" style="margin:0">No student has a first name with “' + esc(S.stu.q) + "”.</p>";
  setBox(box, h + pager("stu", d, "Students"));
}
function paintDetail(el) {
  if (!live(el) || !S.sel) return;
  var sub = "";
  if (S.err === "setup") { shell(el, sub, setupBox("Classes")); return; }
  if (S.err || !S.ov) { shell(el, sub, '<div class="empty"><b>Could not open this class</b><span>' + esc(S.err || "Something went wrong.") + '</span><a class="btn gold sm" href="#classes">Back to my classes</a></div>'); return; }
  var o = S.ov, c = o["class"], tab = curTab(["board", "work", "results", "students"]), h = "", body;
  var back = EV.backnav && EV.backnav.parent ? "" : '<div class="row" style="margin-bottom:12px"><a class="btn ghost sm" href="#classes">← All my classes</a></div>';
  h += back + '<div class="card stack"><div class="hd"><h3 style="font-size:1.4rem">🏫 ' + esc(c.name) + '</h3><span class="pill gold">' + students(o.students) + "</span></div>" +
    '<p class="small muted" style="margin:0">' + [c.level, c.subject].filter(Boolean).map(esc).join(" · ") + (c.archived ? " · Archived" : "") + "</p>" +
    '<div class="row" style="justify-content:space-between"><div><div class="small muted">Class code</div><div class="clsCode">' + esc(c.code) + '</div></div><button class="btn sm" type="button" id="clsCopy">Copy invite</button></div>' +
    summary(o) +
    '<div class="row"><button class="btn ghost sm" type="button" id="clsArchive">' + (c.archived ? "Restore class" : "Archive class") + '</button></div><div class="small" id="clsMsg" role="status" aria-live="polite"></div></div>';
  h += tabsHTML([["board", "📣 Board"], ["work", "📝 Class work"], ["results", "📊 Results"], ["students", "👥 Students (" + (Number(o.students) || 0) + ")"]], tab);
  body = tab === "board" ? '<div id="clsBoard"></div>' : tab === "work" ? workHTML(o) : tab === "results" ? resultsHTML(o) : studentsHTML(o);
  shell(el, sub, h + panel(tab, body));
  if (tab === "board") mountBoard(el); else if (tab === "results") loadResults(el); else if (tab === "students") loadStudents(el);
}
function refreshDetail(el) {
  if (!S.sel) return;
  getOverview().then(function (r) { S.ov = r; paintDetail(el); }, function (e) { say(el, errText(e), true); });
}

/* ---- student: the classes I joined ---- */
function loadLearn(el) {
  var q = ++S.seq; S.mine = undefined; S.err = ""; paintLearn(el);
  if (EV.classBoard) EV.classBoard.refresh();
  myClasses(true).then(function (r) { if (q !== S.seq) return; S.mine = r; paintLearn(el); },
    function (e) { if (q !== S.seq) return; S.mine = null; S.err = e.setup ? "setup" : e.message; paintLearn(el); });
}
function status(a) {
  var m = a.mine, over = a.due_at && new Date(a.due_at).getTime() < Date.now(), w = !m && !a.closed && waiting(a.id);
  if (w) return { cls: "", pill: '<span class="pill bad">Not sent yet</span>', text: "Your score of " + num(w.score) + " / " + Number(w.total) + " has not reached your teacher yet." };
  if (m) return { cls: "done", pill: m.late ? '<span class="pill bad">Handed in late</span>' : '<span class="pill ok">Done</span>', text: "You scored <b>" + num(m.score) + " / " + m.total + "</b> (" + Math.round(pct(m.score, m.total)) + "%) in " + mmss(m.secs) };
  if (a.closed) return { cls: "", pill: '<span class="pill">Closed</span>', text: "Your teacher closed this one" };
  if (over) return { cls: "", pill: '<span class="pill bad">Overdue</span>', text: "It was due " + esc(when(a.due_at)) + ". You can still do it and it will be marked late." };
  return { cls: "", pill: '<span class="pill gold">To do</span>', text: a.due_at ? "Due " + esc(when(a.due_at)) : "No due date" };
}
function asRow(a) {
  var st = status(a);
  return '<div class="clsAs ' + st.cls + '"><div><b>' + esc(a.title) + "</b> " + st.pill + ' <span class="pill">' + esc(kindName(a.kind)) + "</span>" +
    '<div class="small muted">' + st.text + "</div>" + (a.note ? '<p class="small clsNote">' + esc(a.note) + "</p>" : "") + "</div>" +
    (!a.mine && !a.closed ? '<button class="btn gold sm" type="button" data-do="' + esc(a.id) + '">' + (waiting(a.id) ? "Hand it in" : "Do it now") + "</button>" : "") + "</div>";
}
function asList(c) {
  var open = (c.assignments || []).filter(function (a) { return !a.mine && !a.closed; }).sort(function (x, y) { return (x.due_at ? new Date(x.due_at).getTime() : 9e15) - (y.due_at ? new Date(y.due_at).getTime() : 9e15); }), rest = (c.assignments || []).filter(function (a) { return a.mine || a.closed; });
  return (c.assignments || []).length ? '<div class="clsList">' + open.map(asRow).join("") + rest.map(asRow).join("") + "</div>" : '<p class="small muted" style="margin:0">Your teacher has not given the class a test yet.</p>';
}
function paintLearn(el) {
  if (!live(el)) return;
  var sub = "Join your teacher's class with the code they give you. Your teacher sees your first name, your scores and how long you took. Never your email.";
  if (S.err === "setup") { shell(el, sub, setupBox("Classes")); return; }
  if (S.err) { shell(el, sub, '<div class="empty"><b>Could not load your classes</b><span>' + esc(S.err) + '</span><button class="btn gold sm" type="button" id="clsRetry">Try again</button></div>'); return; }
  if (S.mine === undefined) { shell(el, sub, '<div class="empty" role="status"><b>Loading your classes…</b></div>'); return; }
  var h = '<div class="card stack"><h3>Join a class</h3><div class="clsJoin"><label class="field" for="clsJoinCode">Class code<input id="clsJoinCode" maxlength="6" placeholder="ABC123" autocomplete="off"></label><button class="btn teal" type="button" id="clsJoinGo">Join</button></div>' +
    '<p class="small muted" style="margin:0">Class work is practice: your score is worked out in your browser and shared with your teacher. It is not an exam.</p></div>';
  if (!S.mine.length) h += '<div class="empty" style="margin-top:14px"><b>You are not in a class yet</b><span>Ask your teacher for the 6-letter code.</span></div>';
  S.mine.forEach(function (c) {
    h += '<div class="card stack" style="margin-top:14px"><div class="hd"><h3 style="font-size:1.3rem">🏫 ' + esc(c.name) + '</h3><span class="pill teal">Teacher: ' + esc(c.teacher) + "</span></div>" +
      '<p class="small muted" style="margin:0">' + [c.level, c.subject].filter(Boolean).map(esc).join(" · ") + "</p>" + asList(c) +
      '<div class="row"><a class="btn teal sm" href="#classes-' + esc(c.id) + '">📣 Class board ' + boardPill(c.id) + '</a><button class="btn ghost sm" type="button" data-leave="' + esc(c.id) + '">Leave this class</button></div></div>';
  });
  h += '<div class="small" id="clsMsg" role="status" aria-live="polite" style="margin-top:10px"></div>';
  shell(el, sub, h);
}

/* ---- student: one class (its board and its work) ---- */
function loadStudentClass(el) {
  var q = ++S.seq; S.mode = "learn"; S.err = "";
  if (S.kind === "student" && S.cls && S.cls.id === S.sel) paintStudentClass(el);
  else { S.cls = null; el.innerHTML = '<div class="in page clsPage">' + head("") + '<div class="empty" role="status"><b>Loading your class…</b></div></div>'; }
  myClasses(false).then(function (list) {
    if (q !== S.seq) return;
    S.mine = list || [];
    var c = S.mine.filter(function (x) { return x.id === S.sel; })[0];
    if (c) { S.cls = c; S.kind = "student"; paintStudentClass(el); return; }
    /* not in my list: a class that was archived while I am still in it, or not my class at all. The board knows. */
    if (!EV.classBoard) throw new Error("That class was not found.");
    return EV.classBoard.info(S.sel).then(function (i) {
      if (q !== S.seq) return;
      if (i.role !== "student") {
        /* the server says this is my own class: my "verified educator" mark on this device was out of date. Check it, then open the teacher page. */
        var asTeacher = function () { if (q !== S.seq) return; if (!isTeacher()) throw new Error("Open this class from “Classes I teach”."); S.mode = "teach"; loadDetail(el); };
        return LV.educatorStatus ? LV.educatorStatus().then(asTeacher, asTeacher) : asTeacher();
      }
      var k = i["class"] || {};
      S.cls = { id: S.sel, name: k.name || "Class", level: k.level || "", subject: k.subject || "", teacher: k.teacher || "Your teacher", assignments: [], archived: !!k.archived, boardOnly: true };
      S.kind = "student"; paintStudentClass(el);
    }, function (e) { throw new Error(e.setup ? "That class was not found." : e.message); });
  }).catch(function (e) { if (q !== S.seq) return; S.cls = null; S.kind = ""; S.err = e.setup ? "setup" : (e.message || "That class was not found."); paintStudentClass(el); });
}
function paintStudentClass(el) {
  if (!live(el) || !S.sel) return;
  var sub = "";
  if (S.err === "setup") { shell(el, sub, setupBox("Classes")); return; }
  if (S.err || !S.cls) { shell(el, sub, '<div class="empty"><b>Could not open this class</b><span>' + esc(S.err || "That class was not found.") + '</span><a class="btn gold sm" href="#classes">Back to my classes</a></div>'); return; }
  var c = S.cls, todo = (c.assignments || []).filter(function (a) { return !a.mine && !a.closed; }).length, tab = curTab(["board", "work"]), h = "";
  var back = EV.backnav && EV.backnav.parent ? "" : '<div class="row" style="margin-bottom:12px"><a class="btn ghost sm" href="#classes">← All my classes</a></div>';
  h += back + '<div class="card stack"><div class="hd"><h3 style="font-size:1.4rem">🏫 ' + esc(c.name) + '</h3><span class="pill teal">Teacher: ' + esc(c.teacher) + "</span></div>" +
    '<p class="small muted" style="margin:0">' + [c.level, c.subject].filter(Boolean).map(esc).join(" · ") + (c.archived ? (c.level || c.subject ? " · " : "") + "Archived by your teacher" : "") + "</p>" +
    '<div class="row"><button class="btn ghost sm" type="button" data-leave="' + esc(c.id) + '">Leave this class</button></div><div class="small" id="clsMsg" role="status" aria-live="polite"></div></div>';
  h += tabsHTML([["board", "📣 Board" + boardPill(c.id)], ["work", "📝 Class work" + (todo ? " (" + todo + " to do)" : "")]], tab);
  h += panel(tab, tab === "board" ? '<div id="clsBoard"></div>' :
    '<div class="card stack"><h3>Class work</h3>' + (c.boardOnly ? '<p class="small muted" style="margin:0">This class is archived, so there is no work to do.</p>' : asList(c)) +
    '<p class="small muted" style="margin:0">Class work is practice: your score is worked out in your browser and shared with your teacher. It is not an exam.</p></div>');
  shell(el, sub, h);
  if (tab === "board") mountBoard(el);
}

/* ---- clicks ---- */
function wire(el) {
  var root = el.firstChild || el;
  if (root.__clsWired) return; root.__clsWired = true;
  var findT = null;
  root.addEventListener("click", function (e) {
    var t = e.target, b;
    if (t.closest("#clsBoard")) return;                       /* the board looks after its own buttons */
    if ((b = t.closest("[data-mode]"))) { S.mode = b.dataset.mode; if (S.mode === "teach") loadTeach(el); else loadLearn(el); return; }
    if ((b = t.closest("[data-tab]"))) { if (S.tab !== b.dataset.tab || b.getAttribute("aria-selected") !== "true") { S.tab = b.dataset.tab; repaintClass(el); var nb = el.querySelector("#clsTab-" + S.tab); if (nb) nb.focus({ preventScroll: true }); } return; }
    if ((b = t.closest("[data-pg]"))) {
      var st = b.dataset.pg === "res" ? S.res : S.stu, size = b.dataset.pg === "res" ? RES_PAGE : STU_PAGE;
      st.off = Math.max(0, st.off + Number(b.dataset.dir) * size); if (b.dataset.pg === "res") loadResults(el); else loadStudents(el); return;
    }
    if ((b = t.closest("[data-again]"))) { if (b.dataset.again === "res") loadResults(el); else loadStudents(el); return; }
    if (t.closest("#clsRetry")) { if (S.sel) V.classes(el, { id: S.sel }); else if (S.mode === "teach") loadTeach(el); else loadLearn(el); return; }
    if (t.closest("#clsCreate")) { createClass(el); return; }
    if ((b = t.closest("[data-copy]"))) { var c = (S.list || []).filter(function (x) { return x.id === b.dataset.copy; })[0]; if (c) copyText(inviteText(c), "Invite copied. Paste it to your students."); return; }
    if ((b = t.closest("[data-restore]"))) { rpc("eduverse_class_archive", { p_class: b.dataset.restore, p_archived: false }).then(function () { EV.toast("Class restored."); loadTeach(el); }, function (er) { EV.toast(errText(er)); }); return; }
    if (t.closest("#clsCopy") && S.ov) { copyText(inviteText(S.ov["class"]), "Invite copied. Paste it to your students."); return; }
    if ((b = t.closest("#clsArchive")) && S.ov) {
      var arch = !S.ov["class"].archived; /* true: we are archiving it now */
      armed(b, arch ? "Tap again to archive" : "Tap again to restore", function () {
        rpc("eduverse_class_archive", { p_class: S.sel, p_archived: arch }).then(function () { EV.toast(arch ? "Class archived." : "Class restored."); S.pick = null; refreshDetail(el); }, function (er) { say(el, errText(er), true); });
      }); return;
    }
    if (t.closest("#asPick")) { pickTest(el); return; }
    if (t.closest("#asGo")) { assign(el); return; }
    if ((b = t.closest("[data-close]"))) { rpc("eduverse_class_assignment_close", { p_id: b.dataset.close, p_closed: b.dataset.to === "1" }).then(function () { refreshDetail(el); }, function (er) { say(el, errText(er), true); }); return; }
    if ((b = t.closest("[data-rm]"))) {
      armed(b, "Tap again to remove", function () { rpc("eduverse_class_remove_student", { p_class: S.sel, p_mid: b.dataset.rm }).then(function () { EV.toast("Student removed."); S.res.data = null; refreshDetail(el); }, function (er) { say(el, errText(er), true); }); }); return;
    }
    if ((b = t.closest("#clsCsv")) && S.ov) {
      if (b.disabled) return; b.disabled = true; var old = b.textContent; b.textContent = "Preparing the file…";
      allRows(S.sort).then(function (rows) { download(fileName(S.ov["class"]), csvBuild(S.ov.assignments, rows)); EV.toast("Results downloaded."); },
        function (er) { say(el, errText(er), true); }).then(function () { if (b.isConnected) { b.disabled = false; b.textContent = old; } });
      return;
    }
    if (t.closest("#clsJoinGo")) { join(($("#clsJoinCode", el) || {}).value, function () { loadLearn(el); }); return; }
    if ((b = t.closest("[data-do]"))) {
      var cls, as; (S.mine || []).forEach(function (c) { (c.assignments || []).forEach(function (a) { if (a.id === b.dataset["do"]) { cls = c; as = a; } }); });
      var again = function () { if (!live(el) || S.mode !== "learn") return; if (S.sel) loadStudentClass(el); else loadLearn(el); };
      if (waiting(b.dataset["do"])) { b.disabled = true; handIn(b.dataset["do"], cls, again); } else doAssignment(as, cls, again);
      return;
    }
    if ((b = t.closest("[data-leave]"))) {
      armed(b, "Tap again to leave", function () {
        rpc("eduverse_class_leave", { p_class: b.dataset.leave }).then(function () {
          forgetDash(); EV.toast("You left the class."); if (EV.classBoard) EV.classBoard.refresh();
          if (S.sel) location.hash = "classes"; else loadLearn(el);
        }, function (er) { say(el, errText(er), true); });
      }); return;
    }
  });
  root.addEventListener("change", function (e) { if (e.target.id === "clsSort") { S.sort = e.target.value; S.res.off = 0; loadResults(el); } });
  root.addEventListener("input", function (e) {
    if (e.target.id !== "clsFind") return;
    var v = e.target.value; clearTimeout(findT);
    findT = setTimeout(function () { S.stu.q = v.trim().slice(0, 40); S.stu.off = 0; loadStudents(el); }, 250);
  });
  root.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.id === "clsJoinCode") { e.preventDefault(); join(e.target.value, function () { loadLearn(el); }); return; }
    var tab = e.target.closest && e.target.closest("#clsParts [role=tab]");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End")) {
      var all = [].slice.call(el.querySelectorAll("#clsParts [role=tab]")), i = all.indexOf(tab);
      var n = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length;
      e.preventDefault(); all[n].click();
    }
  });
}
function createClass(el) {
  if (S.busy) return;
  var name = ($("#clsName", el).value || "").trim(), level = $("#clsLevel", el).value, subject = ($("#clsSubject", el).value || "").trim();
  if (name.length < 2) { say(el, "Give your class a name (2 to 40 characters).", true); return; }
  var bad = badText(name) || badText(subject); if (bad) { say(el, bad, true); return; }
  S.busy = true;
  rpc("eduverse_class_create", { p_name: name, p_level: level, p_subject: subject }).then(function (r) {
    S.busy = false; clearFields(el, ["clsName", "clsSubject", "clsLevel"]); EV.toast("🏫 Class created. Share the code " + (r && r.code || "") + ".");
    if (r && r.id) { location.hash = "classes-" + r.id; } else loadTeach(el);
  }, function (e) { S.busy = false; say(el, errText(e), true); });
}
function pickTest(el) {
  if (!EV.tests || !EV.tests.pick) { say(el, "My tests is not available yet. Please try again soon.", true); return; }
  EV.tests.pick(function (t) {
    if (!t) return;
    if (t.kind === "sheet") { EV.toast("A revision sheet has no score. Choose a test or a set of cards."); return; }
    S.pick = { id: t.id, title: t.title, kind: t.kind, questions: Array.isArray(t.questions) ? t.questions.length : Number(t.questions) || 0 };
    keep(el); if (live(el)) paintDetail(el);
    var g = $("#asGo", el); if (g) g.focus();
  });
}
function assign(el) {
  if (S.busy || !S.pick) return;
  var due = ($("#asDue", el).value || ""), note = ($("#asNote", el).value || "").trim(), dueIso = null;
  if (due) { var d = new Date(due); if (isNaN(d) || d.getTime() < Date.now() - 60000) { say(el, "That due date has already passed. Choose a later one.", true); return; } dueIso = d.toISOString(); }
  var bad = badText(note); if (bad) { say(el, bad, true); return; }
  S.busy = true; var btn = $("#asGo", el); if (btn) btn.disabled = true;
  rpc("eduverse_class_assign", { p_class: S.sel, p_test: S.pick.id, p_due: dueIso, p_note: note }).then(function () {
    S.busy = false; var title = S.pick.title; S.pick = null; clearFields(el, ["asDue", "asNote"]); S.res.data = null;
    EV.toast("✓ " + title + " is now with the class."); refreshDetail(el);
  }, function (e) { S.busy = false; if (btn) btn.disabled = false; say(el, errText(e), true); });
}

/* ------------------------------------------------------------------ dashboard card (same wrapping pattern as squads.js) */
function nextTask(list) {
  var all = [];
  (list || []).forEach(function (c) { (c.assignments || []).forEach(function (a) { if (!a.mine && !a.closed) all.push({ c: c, a: a }); }); });
  all.sort(function (x, y) { var dx = x.a.due_at ? new Date(x.a.due_at).getTime() : 9e15, dy = y.a.due_at ? new Date(y.a.due_at).getTime() : 9e15; return dx - dy; });
  return { next: all[0] || null, count: all.length };
}
function dashBody() {
  var list = DASH.mine, h = '<div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">🏫 My class</h3>' + (list && list.length ? '<span class="pill gold">' + list.length + (list.length === 1 ? " class" : " classes") + "</span>" : "") + "</div>";
  if (list === undefined) return h + '<p class="small muted" style="margin:0" role="status">Loading your classes…</p></div>';
  var nt = nextTask(list);
  if (!list || !list.length) h += '<p class="small muted" style="margin:0">Does your teacher use EduVerse? Enter the 6-letter class code to join. Your teacher sees your first name and your scores only.</p>';
  else {
    h += list.slice(0, 3).map(function (c) { return '<p style="margin:0"><b>' + esc(c.name) + '</b> <span class="small muted">· Teacher ' + esc(c.teacher) + "</span></p>"; }).join("") + (list.length > 3 ? '<p class="small muted" style="margin:0">and ' + (list.length - 3) + " more</p>" : "");
    if (nt.next) {
      var a = nt.next.a, over = a.due_at && new Date(a.due_at).getTime() < Date.now();
      h += '<div class="clsAs"><div><span class="small muted">Next up' + (nt.count > 1 ? " · " + nt.count + " to do" : "") + "</span><div><b>" + esc(a.title) + '</b></div><div class="small ' + (over ? "" : "muted") + '"' + (over ? ' style="color:var(--bad)"' : "") + ">" + (a.due_at ? (over ? "Overdue, it was due " : "Due ") + esc(when(a.due_at)) : "No due date") + "</div></div>" +
        '<button class="btn gold sm" type="button" data-cdo="' + esc(a.id) + '">' + (waiting(a.id) ? "Hand it in" : "Do it now") + "</button></div>";
    } else h += '<p style="margin:0">✅ You are all caught up. Nothing is waiting for you.</p>';
  }
  h += '<div class="clsJoin"><label class="field" for="clsDJoin">Join a class<input id="clsDJoin" maxlength="6" placeholder="ABC123" autocomplete="off"></label><button class="btn teal sm" type="button" id="clsDJoinGo">Join</button></div>' +
    '<div class="row"><a class="btn sm" href="#classes" id="clsDashGo">' + (list && list.length ? "Open my classes" : "About classes") + "</a></div>" +
    '<p class="small muted" style="margin:0">Class work is practice, not an exam.</p></div>';
  return h;
}
function dashPaint(el) {
  var box = el.querySelector("#clsDash"); if (!box) return;
  if (DASH.setup) { box.remove(); return; }
  var keepVal = box.querySelector("#clsDJoin"), v = keepVal ? keepVal.value : "";
  box.innerHTML = dashBody(); var n = box.querySelector("#clsDJoin"); if (n && v) n.value = v;
}
function dashLoad(el, force) {
  if (!force && DASH.mine !== undefined && Date.now() - DASH.at < 60000) { dashPaint(el); return; }
  dashPaint(el);
  myClasses(true).then(function () { dashPaint(el); }, function (e) { if (!e.setup) DASH.mine = DASH.mine === undefined ? [] : DASH.mine; dashPaint(el); });
}
var origDash = V.dashboard;
V.dashboard = function (el) {
  origDash(el);
  try {
    sameUser();
    if (!LV.hasSession() || !el || el.querySelector("#clsDash") || DASH.setup) return;
    var anchor = el.querySelector("#sqDash") || el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", '<section class="sect" id="clsDash" style="padding-top:18px"></section>');
    dashLoad(el);
    var box = el.querySelector("#clsDash");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cdo]");
      if (b) { var cls, as; (DASH.mine || []).forEach(function (c) { (c.assignments || []).forEach(function (a) { if (a.id === b.dataset.cdo) { cls = c; as = a; } }); }); var again = function () { if (box.isConnected) dashLoad(el, true); }; if (waiting(b.dataset.cdo)) { b.disabled = true; handIn(b.dataset.cdo, cls, again); } else doAssignment(as, cls, again); return; }
      if (e.target.closest("#clsDJoinGo")) { join(($("#clsDJoin", box) || {}).value, function () { dashLoad(el, true); }); }
    });
    box.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "clsDJoin") { e.preventDefault(); join(e.target.value, function () { dashLoad(el, true); }); } });
  } catch (e) { if (window.console) console.error(e); }
};

/* ------------------------------------------------------------------ links: educator page, ☰ menu */
var origEdu = V.educator;
if (origEdu) V.educator = function (el, r) {
  origEdu(el, r);
  try {
    var head0 = el.querySelector(".pageHead");
    if (isTeacher() && head0 && !el.querySelector("#clsEduLink")) head0.insertAdjacentHTML("beforeend", '<div class="row" style="margin-top:12px"><a class="btn gold sm" id="clsEduLink" href="#classes">🏫 My classes</a></div>');
  } catch (e) { if (window.console) console.error(e); }
};
var origDrawer = EV.renderDrawer;
if (origDrawer) EV.renderDrawer = function () {
  var out = origDrawer.apply(this, arguments);
  try {
    var grid = document.querySelector("#drawer .dGrid");
    if (grid && !grid.querySelector("#dClasses") && LV.hasSession()) grid.insertAdjacentHTML("beforeend", '<a href="#classes" data-dclose id="dClasses"><span>🏫</span>' + (isTeacher() ? "My classes" : "My class") + "</a>");
  } catch (e) { }
  return out;
};

/* ------------------------------------------------------------------ the page address #classes-<id> and the Back button */
var parse0 = EV.parse;
EV.parse = function () {
  var h = (location.hash || "").slice(1), m = /^classes-([0-9a-f-]{36})$/i.exec(h);
  if (m && UUID.test(m[1])) return { name: "classes", id: m[1].toLowerCase() };
  return parse0.apply(this, arguments);
};
var navDone = false;
function regNav() {
  if (navDone || !EV.backnav || !EV.backnav.parent) return;
  navDone = true;
  EV.backnav.parent("classes", function (r) {
    if (r && r.id) return { to: "#classes", label: "My classes", force: true };
    return isTeacher() ? { to: "#educator", label: "Educator area" } : { to: "#dashboard", label: "Dashboard" };
  });
  if (EV.backnav.title) EV.backnav.title("classes", function (r) { return r && r.id ? "Class" : "My classes"; });
  if (EV.backnav.key) EV.backnav.key("classes", function (r) { return "classes" + (r && r.id ? ":" + r.id : ""); });
}
regNav();

/* a small handle for the tests and for other pages */
EV.classes = { csv: csvFor, csvCell: csvCell, table: table, open: function (id) { EV.go(id ? "classes-" + id : "classes"); } };
})();
