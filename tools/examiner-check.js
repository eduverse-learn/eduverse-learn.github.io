/* EduVerse · checks every item of "You are the examiner" (data/examiner-*.js) and the pack list in examiner.js.
   Run from the site folder:  node tools/examiner-check.js
   It prints one line per subject and ends with "0 problems" when everything is in order (exit code 1 otherwise). */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var problems = [];
function bad(where, msg) { problems.push(where + ": " + msg); }

/* the pack list is kept as strict JSON between two markers in examiner.js */
var src = fs.readFileSync(path.join(ROOT, "examiner.js"), "utf8");
var m = /\/\*PACKS\*\/\s*var PACKS = (\[[\s\S]*?\]);\s*\/\*END PACKS\*\//.exec(src);
if (!m) { console.log("The PACKS list was not found in examiner.js"); process.exit(1); }
var PACKS = JSON.parse(m[1]);
var tr = /var TRAPS = \{([\s\S]*?)\n  \};/.exec(src);
var TRAPS = {}; (tr ? tr[1] : "").replace(/^\s*([a-z]+): \{/gm, function (_, k) { TRAPS[k] = 1; });

var win = {}; win.window = win;
var files = fs.readdirSync(path.join(ROOT, "data")).filter(function (f) { return /^examiner-.*\.js$/.test(f); });
files.forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data", f), "utf8"), win, { filename: f }); });
var D = win.EV_EXAMINER || {};

var MIN_SUBJECTS = 12, MIN_QUESTIONS = 12;
var ids = {}, qTexts = {}, aTexts = {}, lessons = {}, grand = { q: 0, s: 0 }, trapCount = {};
function str(where, v, min, max) {
  if (typeof v !== "string") return bad(where, "is not text");
  if (v !== v.trim()) bad(where, "has spaces at the start or end");
  if (v.length < min) bad(where, "is too short (" + v.length + " characters)");
  if (v.length > max) bad(where, "is too long (" + v.length + " characters)");
  if (/\b(SAT|ACT|IELTS)\b/.test(v)) bad(where, "mentions SAT, ACT or IELTS");
  if (/\u2014/.test(v)) bad(where, "has a long dash (use a colon or a comma)");
  if (/\s{2,}/.test(v.replace(/\n +/g, "\n").replace(/ {2,}(?=\d|[A-Z(])/g, " ")) && !/\n/.test(v)) bad(where, "has double spaces");
  if (/(undefined|NaN|\[object)/.test(v)) bad(where, "looks broken");
}
if (PACKS.length < MIN_SUBJECTS) bad("packs", "only " + PACKS.length + " subjects");
PACKS.forEach(function (p) {
  var list = D[p.id], W = p.id;
  if (!fs.existsSync(path.join(ROOT, "data", p.file))) bad(W, "file data/" + p.file + " is missing");
  if (!Array.isArray(list)) return bad(W, "no data found (window.EV_EXAMINER." + p.id + ")");
  if (list.length < MIN_QUESTIONS) bad(W, "only " + list.length + " questions");
  var n = { o: 0, a: 0 }, marks = 0, samples = 0, pre = null;
  if (!p.o.length && !p.a.length) bad(W, "no site subjects listed");
  list.forEach(function (q, qi) {
    var Q = W + " " + (q && q.id || "#" + qi);
    if (!q || typeof q !== "object") return bad(Q, "is not an item");
    if (!/^[a-z]{2}\d{2}$/.test(q.id || "")) bad(Q, "id should be two letters and two digits");
    if (ids[q.id]) bad(Q, "id used twice"); ids[q.id] = 1;
    var px = String(q.id).slice(0, 2); if (pre && pre !== px) bad(Q, "id prefix differs from the others in this file"); pre = px;
    if (q.lv !== "o" && q.lv !== "a") bad(Q, "lv must be o or a"); else n[q.lv]++;
    if (q.lv === "a" && !p.a.length) bad(Q, "is A Level but the pack has no A Level subject");
    if (q.lv === "o" && !p.o.length) bad(Q, "is O Level but the pack has no O Level subject");
    str(Q + " topic", q.topic, 3, 40); str(Q + " question", q.q, 20, 700);
    if (qTexts[q.q]) bad(Q, "same question text as " + qTexts[q.q]); qTexts[q.q] = q.id;
    if (!(Number.isInteger(q.m) && q.m >= 2 && q.m <= 6)) bad(Q, "marks must be 2 to 6");
    if (!Array.isArray(q.pts) || q.pts.length !== q.m) return bad(Q, "needs exactly one mark point for each mark");
    var seenPts = {};
    q.pts.forEach(function (t, i) { str(Q + " point " + (i + 1), t, 2, 230); if (seenPts[t]) bad(Q, "mark point " + (i + 1) + " is repeated"); seenPts[t] = 1; });
    if (q.n !== undefined) str(Q + " note", q.n, 15, 520);
    if (q.any) {
      if (!q.n) bad(Q, "a free-choice item needs an examiner note that lists what is accepted");
      if (!q.pts.every(function (t) { return /^(First|Second|Third|Fourth|Fifth|Sixth) correct /.test(t); })) bad(Q, "a free-choice item should word its points 'First correct ...'");
    }
    Object.keys(q).forEach(function (k) { if (["id", "lv", "topic", "m", "any", "q", "pts", "n", "s"].indexOf(k) < 0) bad(Q, "unknown field " + k); });
    if (!Array.isArray(q.s) || q.s.length !== 3) return bad(Q, "needs exactly three sample answers");
    var got = [], les = {};
    q.s.forEach(function (s, si) {
      var A = Q + " sample " + (si + 1);
      if (!s || typeof s !== "object") return bad(A, "is not a sample");
      str(A + " answer", s.a, 3, 700);
      if (aTexts[s.a]) bad(A, "same answer text as " + aTexts[s.a]); aTexts[s.a] = q.id + ":" + si;
      if (s.a === q.q) bad(A, "is the question itself");
      if (!Array.isArray(s.g) || s.g.length !== q.m || !s.g.every(function (x) { return x === 0 || x === 1; })) return bad(A, "g must be 0 or 1 for each of the " + q.m + " mark points");
      if (!Array.isArray(s.w) || s.w.length !== q.m) return bad(A, "needs a reason for each of the " + q.m + " mark points");
      var seenW = {};
      s.w.forEach(function (t, i) { str(A + " reason " + (i + 1), t, 12, 260); if (seenW[t]) bad(A, "reason " + (i + 1) + " is repeated"); seenW[t] = 1; });
      var mark = s.g.reduce(function (a, b) { return a + b; }, 0);
      if (mark > q.m) bad(A, "awards more than the maximum");
      if (got.indexOf(mark) >= 0) bad(A, "has the same mark (" + mark + ") as another sample of this question");
      got.push(mark);
      if (!TRAPS[s.t]) bad(A, "unknown kind of answer: " + s.t);
      if (s.t === "full" && mark !== q.m) bad(A, "is called a complete answer but does not get full marks");
      if (mark === q.m && s.t !== "full" && s.t !== "working") bad(A, "gets full marks but is not called a complete answer");
      if (mark === 0 && s.t === "full") bad(A, "0 marks cannot be a complete answer");
      trapCount[s.t] = (trapCount[s.t] || 0) + 1;
      str(A + " lesson", s.l, 15, 150);
      if (les[s.l]) bad(A, "same lesson as another sample of this question"); les[s.l] = 1;
      if (lessons[s.l]) bad(A, "same lesson as " + lessons[s.l]); lessons[s.l] = q.id + ":" + si;
      Object.keys(s).forEach(function (k) { if (["a", "g", "w", "t", "l"].indexOf(k) < 0) bad(A, "unknown field " + k); });
      samples++; marks += mark;
    });
    if (got.indexOf(q.m) < 0) bad(Q, "no sample earns full marks");
  });
  if (n.o !== p.n.o || n.a !== p.n.a) bad(W, "the pack list says " + p.n.o + " + " + p.n.a + " questions but the file has " + n.o + " + " + n.a);
  grand.q += list.length; grand.s += samples;
  console.log((p.title + "                                  ").slice(0, 34) + String(list.length).padStart(3) + " questions  (" + n.o + " O Level / IGCSE, " + n.a + " A Level)  " + samples + " sample answers");
});
Object.keys(D).forEach(function (k) { if (!PACKS.some(function (p) { return p.id === k; })) bad(k, "data exists but the pack is not in the list in examiner.js"); });
console.log("TOTAL: " + PACKS.length + " subjects, " + grand.q + " questions, " + grand.s + " sample answers");
console.log("Kinds of answer: " + Object.keys(trapCount).sort(function (a, b) { return trapCount[b] - trapCount[a]; }).map(function (k) { return k + " " + trapCount[k]; }).join(", "));
Object.keys(TRAPS).forEach(function (k) { if (!trapCount[k]) bad("kinds", "'" + k + "' is never used"); });
problems.forEach(function (x) { console.log("PROBLEM  " + x); });
console.log(problems.length + " problems");
process.exit(problems.length ? 1 : 0);
