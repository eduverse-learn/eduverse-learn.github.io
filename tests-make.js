/* EduVerse · tests-make.js: the creator for tests, flashcards and sheets, and "Make it with Knovo".
   Part of tests.js (see the top of that file). Pages: #testmake (new) and #testedit-<id> (change one of yours).
   Nothing is saved or published unless the student presses Save. Knovo only fills in the form. */
(function () {
"use strict";
var EV = window.EV;
if (!EV || !EV.tests || !EV.tests._) return;
var T = EV.tests, U = T._, $ = EV.$, esc = EV.esc, V = EV.views, KINDS = U.KINDS, LEVELS = U.LEVELS, rpc = U.rpc;
var LIM = { mcq: [3, 40], written: [1, 20], cards: [4, 100], sheet: [1, 12] };
var DRAFT_KEY = "ev_test_draft_v1";

var css = document.createElement("style");
css.textContent =
  ".tmWrap{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;max-width:820px;overflow-wrap:anywhere}.tmWrap h2{margin:0;font-size:1.2rem}" +
  ".tmKinds{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:560px){.tmKinds{grid-template-columns:minmax(0,1fr)}}" +
  ".tmKind{display:grid;gap:4px;text-align:left;min-height:84px;padding:14px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--deck);color:var(--ivory);cursor:pointer;font:inherit}.tmKind:hover{border-color:var(--goldline)}.tmKind b{font-size:1.02rem}.tmKind span{font-size:.84rem;color:var(--dim);line-height:1.45}" +
  ".tmCard{border-radius:var(--r);background:var(--deck);border:1px solid var(--rim);padding:18px;display:grid;gap:12px;min-width:0}.tmCard>p{margin:0;color:var(--dim);font-size:.9rem;line-height:1.55}" +
  ".tmK{border-color:var(--tealline);background:linear-gradient(165deg,rgba(47,224,205,.08),rgba(47,224,205,0) 50%),var(--deck)}.tmK summary{cursor:pointer;font-weight:800;color:var(--teal);min-height:40px;display:flex;align-items:center;font-size:1.02rem}" +
  ".tmRow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tmRow3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}@media(max-width:620px){.tmRow,.tmRow3{grid-template-columns:minmax(0,1fr)}}" +
  ".tmItem{border:1px solid var(--rim);border-radius:16px;padding:14px;display:grid;gap:10px;min-width:0;margin:0;background:var(--deck2)}.tmItem legend{font-weight:800;font-size:.92rem;padding:0 6px;color:var(--gold)}" +
  ".tmTools{display:flex;gap:6px;justify-content:flex-end}.tmTools button{min-width:40px;min-height:40px;border-radius:12px;border:1px solid var(--rim);background:var(--deck);color:var(--ivory);cursor:pointer;font:700 .9rem var(--body)}.tmTools button:disabled{opacity:.35;cursor:default}" +
  ".tmOpt{display:flex;gap:10px;align-items:center}.tmOpt input[type=radio]{width:22px;height:22px;flex:none;accent-color:var(--ok)}.tmOpt input[type=text]{flex:1;min-width:0}" +
  ".tmOpt .inp,.tmItem .inp{background:var(--deck);border:1px solid var(--rim);border-radius:12px;color:var(--ivory);padding:10px 12px;font:500 .9rem var(--body);outline:none;width:100%}.tmItem .inp:focus{border-color:var(--goldline)}" +
  ".tmVis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:560px){.tmVis{grid-template-columns:minmax(0,1fr)}}" +
  ".tmVis label{display:flex;gap:10px;align-items:flex-start;padding:14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);cursor:pointer;min-height:56px}.tmVis label:has(input:checked){border-color:var(--goldline);background:var(--goldsoft)}.tmVis input{margin-top:3px;accent-color:var(--gold);width:18px;height:18px;flex:none}.tmVis span{font-size:.84rem;color:var(--dim);line-height:1.45}.tmVis b{display:block;color:var(--ivory);font-size:.95rem}" +
  ".tmErr{font-size:.92rem;color:var(--bad);min-height:1.2em;line-height:1.5}.tmOk{color:var(--ok)}.tmCount{font-size:.76rem;color:var(--dim)}" +
  ".tmLink{display:flex;gap:8px;flex-wrap:wrap}.tmLink input{flex:1;min-width:200px}.tmSticky{position:sticky;bottom:0;padding:12px 0;background:linear-gradient(0deg,var(--void) 70%,rgba(3,4,5,0));z-index:5}@media(max-width:720px){.tmSticky{bottom:calc(68px + env(safe-area-inset-bottom,0px))}}";
document.head.appendChild(css);

/* ------------------------------------------------------------------ the draft ------------------------------------------------------------------ */
function blank(kind) {
  if (kind === "mcq") return { q: "", o: ["", "", "", ""], c: -1, e: "" };
  if (kind === "written") return { q: "", a: "", m: 1, k: "" };
  if (kind === "cards") return { q: "", a: "" };
  return { h: "", t: "" };
}
function listKey(kind) { return kind === "cards" ? "c" : kind === "sheet" ? "s" : "q"; }
function newDraft(kind, pre) {
  var d = { id: "", kind: kind || "", title: "", subject: "", level: "", description: "", time_limit: "", lang: "", visibility: "private", items: [] };
  if (pre) { d.subject = pre.subject || ""; d.level = pre.level || ""; }
  if (kind) for (var i = 0; i < LIM[kind][0]; i++) d.items.push(blank(kind));
  return d;
}
function hasContent(d) {
  if (!d) return false;
  if ((d.title || "").trim() || (d.description || "").trim()) return true;
  return d.items.some(function (x) { return Object.keys(x).some(function (k) { var v = x[k]; return Array.isArray(v) ? v.some(function (s) { return String(s).trim(); }) : (k !== "m" && k !== "c" && String(v).trim()); }); });
}
function saveDraft(d) { try { if (d && !d.id && hasContent(d)) localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); else localStorage.removeItem(DRAFT_KEY); } catch (e) { } }
function loadDraft() {
  try { var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); if (d && LIM[d.kind] && Array.isArray(d.items) && !d.id) return d; } catch (e) { }
  return null;
}
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) { } }
function fromServer(t) {
  var d = newDraft(t.kind); d.id = t.id; d.title = t.title; d.subject = t.subject; d.level = t.level; d.description = t.description || ""; d.lang = t.lang || "";
  d.time_limit = t.time_limit ? String(t.time_limit) : ""; d.visibility = t.visibility; d.token = t.token;
  var b = t.body || {};
  if (t.kind === "mcq") d.items = (b.q || []).map(function (x) { return { q: x.q, o: x.o.slice(), c: x.c, e: x.e || "" }; });
  else if (t.kind === "written") d.items = (b.q || []).map(function (x) { return { q: x.q, a: x.a, m: x.m || 1, k: (x.k || []).join("\n") }; });
  else if (t.kind === "cards") d.items = (b.c || []).map(function (x) { return { q: x.q, a: x.a }; });
  else d.items = (b.s || []).map(function (x) { return { h: x.h || "", t: x.t }; });
  return d;
}
function payload(d) {
  var o = { kind: d.kind, title: d.title.trim(), subject: d.subject, level: d.level, description: d.description.trim(), lang: d.lang.trim(), visibility: d.visibility, body: {} };
  if (d.id) o.id = d.id;
  if (d.kind === "mcq" || d.kind === "written") o.time_limit = d.time_limit === "" ? 0 : parseInt(d.time_limit, 10) || 0;
  if (d.kind === "mcq") o.body.q = d.items.map(function (x) { return { q: x.q.trim(), o: x.o.map(function (s) { return s.trim(); }), c: x.c, e: (x.e || "").trim() }; });
  else if (d.kind === "written") o.body.q = d.items.map(function (x) { return { q: x.q.trim(), a: x.a.trim(), m: x.m, k: String(x.k || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean) }; });
  else if (d.kind === "cards") o.body.c = d.items.map(function (x) { return { q: x.q.trim(), a: x.a.trim() }; });
  else o.body.s = d.items.map(function (x) { return { h: (x.h || "").trim(), t: x.t.trim() }; });
  return o;
}

/* ------------------------------------------------------------------ checks before saving ------------------------------------------------------------------ */
/* returns the first problem as {msg, sel}, or null */
function validate(d) {
  function bad(msg, sel) { return { msg: msg, sel: sel }; }
  function tc(label, text, sel) { var r = EV.textCheck ? EV.textCheck([{ label: label, text: text }]) : null; return r ? bad(r.msg, sel) : null; }
  var K = LIM[d.kind], n = d.items.length, p, i;
  if (!d.kind) return bad("Choose what you want to make first.", "#tmKinds button");
  if (d.title.trim().length < 3) return bad("Give it a title of at least 3 letters.", "#tmTitle");
  if ((p = tc("title", d.title, "#tmTitle"))) return p;
  if (!d.subject) return bad("Choose a subject. “Other” is fine too.", "#tmSub");
  if (!d.level) return bad("Choose a level. “Other” is fine too.", "#tmLvl");
  if ((p = tc("description", d.description, "#tmDesc"))) return p;
  if ((p = tc("language note", d.lang, "#tmLang"))) return p;
  if (d.kind === "mcq" || d.kind === "written") {
    if (d.time_limit !== "" && !/^\d+$/.test(String(d.time_limit).trim())) return bad("The time limit must be a whole number of minutes, or empty for no limit.", "#tmTime");
    var tl = d.time_limit === "" ? 0 : parseInt(d.time_limit, 10);
    if (tl < 0 || tl > 180) return bad("The time limit must be from 1 to 180 minutes, or empty for no limit.", "#tmTime");
  }
  if (n < K[0]) return bad("Add at least " + K[0] + " " + KINDS[d.kind].unit + "s (you have " + n + ").", "#tmAdd");
  if (n > K[1]) return bad("You can have at most " + K[1] + " " + KINDS[d.kind].unit + "s (you have " + n + ").", "#tmAdd");
  var total = 0;
  for (i = 0; i < n; i++) {
    var x = d.items[i], nm = KINDS[d.kind].unit + " " + (i + 1), at = function (f) { return '[data-i="' + i + '"][data-f="' + f + '"]'; };
    if (d.kind === "mcq") {
      if (!x.q.trim()) return bad("Question " + (i + 1) + " needs some words.", at("q"));
      for (var j = 0; j < 4; j++) if (!x.o[j].trim()) return bad("Question " + (i + 1) + ": answer " + "ABCD".charAt(j) + " is empty. Every question needs four answers.", '[data-i="' + i + '"][data-o="' + j + '"]');
      if (new Set(x.o.map(function (s) { return s.trim().toLowerCase(); })).size < 4) return bad("Question " + (i + 1) + " has two answers that are the same. Please make all four different.", '[data-i="' + i + '"][data-o="0"]');
      if (!(x.c >= 0 && x.c <= 3)) return bad("Question " + (i + 1) + " needs one correct answer. Tick the circle next to the right one.", '[data-i="' + i + '"][data-c="0"]');
      if ((p = tc(nm, [x.q].concat(x.o, [x.e || ""]).join(" | "), at("q")))) return p;
    } else if (d.kind === "written") {
      if (!x.q.trim()) return bad("Question " + (i + 1) + " needs some words.", at("q"));
      if (!x.a.trim()) return bad("Question " + (i + 1) + " needs a model answer.", at("a"));
      var ks = String(x.k || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      if (ks.length > 6) return bad("Question " + (i + 1) + " has " + ks.length + " key points. Please keep the best 6.", at("k"));
      if (ks.some(function (s) { return s.length > 100; })) return bad("A key point in question " + (i + 1) + " is longer than 100 letters. Please shorten it.", at("k"));
      if ((p = tc(nm, [x.q, x.a].concat(ks).join(" | "), at("q")))) return p;
    } else if (d.kind === "cards") {
      if (!x.q.trim() || !x.a.trim()) return bad("Card " + (i + 1) + " needs both a front and a back.", x.q.trim() ? at("a") : at("q"));
      if ((p = tc(nm, x.q + " | " + x.a, at("q")))) return p;
    } else {
      if (!x.t.trim()) return bad("Section " + (i + 1) + " needs some text.", at("t"));
      total += (x.h || "").trim().length + x.t.trim().length;
      if ((p = tc(nm, (x.h || "") + " | " + x.t, at("t")))) return p;
    }
  }
  if (d.kind === "sheet" && total > 8000) return bad("A sheet can hold 8,000 letters in all. Yours has " + total.toLocaleString("en-US") + ". Please shorten it.", "#tmTot");
  return null;
}

/* ------------------------------------------------------------------ Make it with Knovo ------------------------------------------------------------------ */
/* the first complete { ... } in the text, ignoring braces inside quotes */
function firstObject(s) {
  var st = s.indexOf("{"); if (st < 0) return null;
  var depth = 0, inStr = false, esc_ = false;
  for (var i = st; i < s.length; i++) {
    var c = s.charAt(i);
    if (inStr) { if (esc_) esc_ = false; else if (c === "\\") esc_ = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) return s.slice(st, i + 1); }
  }
  return s.slice(st) /* cut off: let the repair step try */;
}
function parseKnovo(text) {
  var s = String(text || "").replace(/^\uFEFF/, "").replace(/```[a-zA-Z]*\s*/g, "").replace(/```/g, "");
  var obj = firstObject(EV.texJSON(s)); if (!obj) throw new Error("Knovo did not send a test in the form I expected. Please try again.");
  var tries = [obj,
    obj.replace(/,\s*([}\]])/g, "$1"),
    obj.replace(/\/\/[^\n"]*$/gm, "").replace(/,\s*([}\]])/g, "$1").replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'")];
  var tail = tries[1], open = (tail.match(/{/g) || []).length - (tail.match(/}/g) || []).length, openA = (tail.match(/\[/g) || []).length - (tail.match(/\]/g) || []).length;
  if (open > 0 || openA > 0) tries.push(tail.replace(/,\s*$/, "") + new Array(Math.max(openA, 0) + 1).join("]") + new Array(Math.max(open, 0) + 1).join("}"));
  for (var i = 0; i < tries.length; i++) { try { var r = JSON.parse(tries[i]); if (r && typeof r === "object" && !Array.isArray(r)) return r; } catch (e) { } }
  throw new Error("Knovo's answer was not readable. Please try again.");
}
function cut(s, n) {
  s = EV.readable(String(s == null ? "" : s)).replace(/\s+/g, " ").trim(); if (s.length <= n) return s;
  var c = s.slice(0, n), sp = c.lastIndexOf(" "); return (sp > n * 0.6 ? c.slice(0, sp) : c).replace(/[ ,;:\-]+$/, "");
}
function cutBlock(s, n) {
  if (Array.isArray(s)) s = s.map(function (x) { return "- " + String(x).replace(/^\s*[-•*]\s+/, ""); }).join("\n");
  s = EV.readable(String(s == null ? "" : s)).replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "");
}
function pickKey(o, names) { for (var i = 0; i < names.length; i++) if (o && o[names[i]] != null && o[names[i]] !== "") return o[names[i]]; return undefined; }
function okText(s) { if (!s) return true; var r = EV.textOk ? EV.textOk(s) : { ok: true }; return r.ok; }
function normalizeKnovo(kind, o, want) {
  var out = { items: [], dropped: 0 }, K = LIM[kind];
  out.title = cut(pickKey(o, ["title", "name"]), 80); out.description = cut(pickKey(o, ["description", "summary", "about"]), 200); out.subject = cut(pickKey(o, ["subject"]), 60);
  if (!okText(out.title)) out.title = ""; if (!okText(out.description)) out.description = "";
  var list = pickKey(o, kind === "cards" ? ["cards", "flashcards", "items"] : kind === "sheet" ? ["sections", "blocks", "items"] : ["questions", "items"]);
  if (!Array.isArray(list)) throw new Error("Knovo did not send any " + KINDS[kind].unit + "s. Please try again.");
  var oneBased = false;
  if (kind === "mcq") { var nums = list.map(function (x) { return x && typeof x.answer === "number" ? x.answer : null; }).filter(function (x) { return x != null; }); oneBased = nums.length && nums.indexOf(0) < 0 && nums.indexOf(4) >= 0; }
  list.forEach(function (x) {
    if (!x || typeof x !== "object") { out.dropped++; return; }
    var it;
    if (kind === "mcq") {
      var q = cut(pickKey(x, ["q", "question", "text"]), 300), opts = pickKey(x, ["options", "choices", "o", "answers"]);
      if (opts && !Array.isArray(opts) && typeof opts === "object") opts = Object.keys(opts).sort().map(function (k) { return opts[k]; });
      if (!Array.isArray(opts) || opts.length !== 4) { out.dropped++; return; }
      opts = opts.map(function (s) { if (s && typeof s === "object") s = s.text || s.option || ""; return cut(String(s).replace(/^\s*\(?[A-Da-d][\)\.:]\s+/, ""), 120); });
      var a = pickKey(x, ["answer", "correct", "correctAnswer", "c"]), idx = -1;
      if (typeof a === "number") idx = oneBased ? a - 1 : a;
      else if (typeof a === "string") { var m = /^\s*\(?([A-Da-d])\)?(?:[\).:\s]|$)/.exec(a); if (m) idx = "abcd".indexOf(m[1].toLowerCase()); else { var li = opts.map(function (s) { return s.toLowerCase(); }).indexOf(cut(a, 120).toLowerCase()); idx = li; } }
      if (!q || opts.some(function (s) { return !s; }) || !(idx >= 0 && idx <= 3)) { out.dropped++; return; }
      it = { q: q, o: opts, c: idx, e: cut(pickKey(x, ["explanation", "why", "e"]), 300) };
    } else if (kind === "written") {
      var wq = cut(pickKey(x, ["q", "question"]), 300), wa = cutBlock(pickKey(x, ["answer", "modelAnswer", "model_answer", "a"]), 600), mk = parseInt(pickKey(x, ["marks", "m"]), 10);
      var kp = pickKey(x, ["keyPoints", "key_points", "points", "k"]); kp = Array.isArray(kp) ? kp : typeof kp === "string" ? kp.split(/\n|;/) : [];
      if (!wq || !wa) { out.dropped++; return; }
      it = { q: wq, a: wa, m: mk >= 1 && mk <= 6 ? mk : 1, k: kp.map(function (s) { return cut(s, 100); }).filter(Boolean).slice(0, 6).join("\n") };
    } else if (kind === "cards") {
      var f = cut(pickKey(x, ["front", "q", "question", "term"]), 200), b = cut(pickKey(x, ["back", "a", "answer", "definition"]), 300);
      if (!f || !b) { out.dropped++; return; } it = { q: f, a: b };
    } else {
      var h = cut(pickKey(x, ["heading", "h", "title"]), 80), t = cutBlock(pickKey(x, ["text", "t", "body", "points"]), 2000);
      if (!t) { out.dropped++; return; } it = { h: h, t: t };
    }
    var all = Object.keys(it).map(function (k) { return Array.isArray(it[k]) ? it[k].join(" | ") : it[k]; }).filter(function (v) { return typeof v === "string"; }).join(" | ");
    if (!okText(all)) { out.dropped++; return; }
    out.items.push(it);
  });
  if (out.items.length > K[1]) out.items = out.items.slice(0, K[1]);
  if (kind === "sheet") { var tot = 0; out.items = out.items.filter(function (s) { tot += s.h.length + s.t.length; return tot <= 8000; }); }
  if (out.items.length < K[0]) throw new Error(out.dropped ? "Knovo's answer was too short or had something that is not allowed on EduVerse. Please try again." : "Knovo only made " + out.items.length + " " + KINDS[kind].unit + (out.items.length === 1 ? "" : "s") + ", and you need at least " + K[0] + ". Please try again.");
  return out;
}
function buildPrompt(kind, topic, n, level, subs) {
  var shape = {
    mcq: '{"title":"short title","subject":"one of the subjects listed","description":"one sentence","questions":[{"q":"the question","options":["first answer","second answer","third answer","fourth answer"],"answer":"B","explanation":"one short sentence saying why"}]}',
    written: '{"title":"short title","subject":"one of the subjects listed","description":"one sentence","questions":[{"q":"the question","answer":"a model answer in 1 to 3 sentences","marks":2,"keyPoints":["key word or idea","another key idea"]}]}',
    cards: '{"title":"short title","subject":"one of the subjects listed","description":"one sentence","cards":[{"front":"term or question","back":"short answer or meaning"}]}',
    sheet: '{"title":"short title","subject":"one of the subjects listed","description":"one sentence","sections":[{"heading":"short heading","text":"clear revision notes. Use lines that start with - for bullet points"}]}'
  }[kind];
  var rules = {
    mcq: "Write exactly " + n + " questions. Each has exactly 4 different answers and exactly ONE correct answer; \"answer\" is the letter A, B, C or D. Questions under 250 letters, answers under 100, explanations under 250. Spread the correct letters around.",
    written: "Write exactly " + n + " questions. Each model answer is under 400 letters, marks is a whole number from 1 to 6, keyPoints has 2 to 4 short items (under 80 letters each).",
    cards: "Write exactly " + n + " flashcards. Front under 150 letters, back under 250 letters.",
    sheet: "Write exactly " + Math.min(n, 12) + " sections. Each heading is under 60 letters and each text is under 600 letters. The whole sheet must stay under 6,000 letters."
  }[kind];
  return "Make a " + KINDS[kind].name.toLowerCase() + " for " + (level || "IGCSE") + " students on this topic: \"" + topic + "\".\n" +
    "Reply with ONLY one JSON object in exactly this shape, with no markdown, no code fences and no words before or after it:\n" + shape + "\n" +
    rules + "\nPlain text only. No links, no web addresses, no emails, no phone numbers, no names of real people other than famous scientists, writers or historical figures. Keep it accurate, kind and suitable for school students. The subject must be one of: " + subs.join(", ") + ".";
}

/* ------------------------------------------------------------------ the page ------------------------------------------------------------------ */
V.tmake = function (el, r) {
  var armTm = null, KS = { topic: "", kind: "", n: 10, level: "" }, DR = null, DIRTY = false, root = null, saving = false, armedBack = false, armedReplace = false, kBusy = false, saveTm = null, pre = null;
  var subs = U.subjects();
  el.innerHTML = '<div class="in page ttPage"><div id="tmTop"></div><div id="tmMain"><p class="small muted">Loading…</p></div></div>';
  root = el.firstChild; var main = $("#tmMain", root), top = $("#tmTop", root);
  function backHTML() { return '<a class="ttBack" id="tmBack" href="#study-create">← My tests &amp; sheets</a>'; }
  function opt(list, val, ph) { return (ph ? '<option value="">' + esc(ph) + "</option>" : "") + list.map(function (s) { return "<option" + (s === val ? " selected" : "") + ">" + esc(s) + "</option>"; }).join(""); }
  function touch() { DIRTY = true; clearTimeout(saveTm); saveTm = setTimeout(function () { saveDraft(DR); }, 400); }

  /* ----- start ----- */
  if (r && r.id) {
    top.innerHTML = backHTML();
    T.get(r.id).then(function (t) {
      if (!root.isConnected) return;
      if (!t || t.hidden) { main.innerHTML = '<div class="empty"><b>We could not find this</b><span>It may have been deleted.</span><a class="btn gold sm" href="#study-create">Back to my list</a></div>'; return; }
      if (!t.mine) { main.innerHTML = '<div class="empty"><b>This one belongs to someone else</b><span>You can only change your own tests and sheets.</span><a class="btn gold sm" href="#test-' + esc(r.id) + '">Open it</a></div>'; return; }
      DR = fromServer(t); render();
    }, function (e) { main.innerHTML = e.setup ? U.setupHTML() : U.errHTML(e.message); });
  } else {
    top.innerHTML = backHTML();
    pre = T._prefill || null; T._prefill = null;
    var saved = pre ? null : loadDraft();
    DR = saved || newDraft(pre ? pre.kind : "", pre);
    if (pre && pre.kind) { DR.title = ""; }
    render(saved ? "We kept your unfinished draft from last time." : "");
  }

  /* ----- drawing ----- */
  function kindsHTML() {
    return '<div class="tmCard"><h2>What do you want to make?</h2><div class="tmKinds" id="tmKinds">' + Object.keys(KINDS).map(function (k) { return '<button class="tmKind" type="button" data-kind="' + k + '"><b>' + KINDS[k].icon + " " + esc(KINDS[k].name) + "</b><span>" + esc(KINDS[k].about) + "</span></button>"; }).join("") + "</div></div>";
  }
  function knovoHTML() {
    var kind = DR.id ? DR.kind : (KS.kind || DR.kind || (pre && pre.kind) || "mcq"), lv = KS.level || DR.level || (pre && pre.level) || "IGCSE";
    return '<details class="tmCard tmK" id="tmK"' + ((pre || !DR.kind) ? " open" : "") + '><summary>✦ Make it with Knovo</summary><p>Tell Knovo what you want and it fills in the form below. Then <b>you</b> read it, fix anything and press Save. Knovo can make mistakes, so please check the facts.</p>' +
      '<label class="field" for="tkTopic">What is it about?<input id="tkTopic" maxlength="120" placeholder="For example: photosynthesis, or Newton’s laws" value="' + esc(KS.topic || (pre && pre.topic) || "") + '"></label>' +
      '<div class="tmRow3"><label class="field" for="tkKind">Type<select id="tkKind"' + (DR.id ? " disabled" : "") + ">" + Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (k === kind ? " selected" : "") + ">" + esc(KINDS[k].name) + "</option>"; }).join("") + "</select></label>" +
      '<label class="field" for="tkN">How many?<select id="tkN">' + [5, 8, 10, 15].map(function (n) { return "<option" + (n === KS.n ? " selected" : "") + ">" + n + "</option>"; }).join("") + "</select></label>" +
      '<label class="field" for="tkL">Level<select id="tkL">' + opt(LEVELS, lv) + "</select></label></div>" +
      '<div class="row"><button class="btn tealfill" type="button" id="tkGo">✦ Make it with Knovo</button><span class="ttSmall">This uses Knovo credits: about 1 message.</span></div><div class="ttMsg" id="tkMsg" role="status" aria-live="polite"></div></details>';
  }
  function detailsHTML() {
    var tl = DR.kind === "mcq" || DR.kind === "written";
    return '<div class="tmCard"><h2>About it</h2>' +
      '<label class="field" for="tmTitle">Title (3 to 80 letters)<input id="tmTitle" data-m="title" maxlength="80" value="' + esc(DR.title) + '"></label>' +
      '<div class="tmRow"><label class="field" for="tmSub">Subject<select id="tmSub" data-m="subject">' + opt(subs, DR.subject, "Choose…") + '</select></label><label class="field" for="tmLvl">Level<select id="tmLvl" data-m="level">' + opt(LEVELS, DR.level, "Choose…") + "</select></label></div>" +
      '<label class="field" for="tmDesc">Short description (optional, up to 200 letters)<textarea id="tmDesc" data-m="description" maxlength="200" style="min-height:70px">' + esc(DR.description) + "</textarea></label>" +
      '<div class="tmRow">' + (tl ? '<label class="field" for="tmTime">Time limit in minutes (empty = no limit)<input id="tmTime" data-m="time_limit" inputmode="numeric" maxlength="3" value="' + esc(DR.time_limit) + '"></label>' : "") +
      '<label class="field" for="tmLang">Language note (optional, for example English)<input id="tmLang" data-m="lang" maxlength="20" value="' + esc(DR.lang) + '"></label></div></div>';
  }
  function itemHTML(x, i) {
    var n = DR.items.length, K = LIM[DR.kind], nm = KINDS[DR.kind].unit.replace(/^./, function (c) { return c.toUpperCase(); }) + " " + (i + 1), a = function (f) { return 'data-i="' + i + '" data-f="' + f + '"'; };
    var h = '<fieldset class="tmItem" data-item="' + i + '"><legend>' + nm + '</legend><div class="tmTools"><button type="button" data-mv="-1" data-i="' + i + '" aria-label="Move ' + nm + ' up"' + (i === 0 ? " disabled" : "") + '>↑</button><button type="button" data-mv="1" data-i="' + i + '" aria-label="Move ' + nm + ' down"' + (i === n - 1 ? " disabled" : "") + '>↓</button><button type="button" data-rm="' + i + '" aria-label="Remove ' + nm + '"' + (n <= K[0] ? " disabled" : "") + ">✕</button></div>";
    if (DR.kind === "mcq") {
      h += '<label class="field" for="q' + i + '">Question<textarea class="inp" id="q' + i + '" ' + a("q") + ' maxlength="300" style="min-height:70px">' + esc(x.q) + "</textarea></label><div class=\"ttSmall\">Tick the circle next to the correct answer.</div>";
      for (var j = 0; j < 4; j++) h += '<div class="tmOpt"><input type="radio" name="c' + i + '" data-i="' + i + '" data-c="' + j + '" aria-label="Answer ' + "ABCD".charAt(j) + ' is correct"' + (x.c === j ? " checked" : "") + '><input class="inp" type="text" data-i="' + i + '" data-o="' + j + '" maxlength="120" placeholder="Answer ' + "ABCD".charAt(j) + '" aria-label="Answer ' + "ABCD".charAt(j) + ' for ' + nm + '" value="' + esc(x.o[j]) + '"></div>';
      h += '<label class="field" for="e' + i + '">Why is it right? (optional)<input class="inp" id="e' + i + '" ' + a("e") + ' maxlength="300" value="' + esc(x.e) + '"></label>';
    } else if (DR.kind === "written") {
      h += '<label class="field" for="q' + i + '">Question<textarea class="inp" id="q' + i + '" ' + a("q") + ' maxlength="300" style="min-height:70px">' + esc(x.q) + '</textarea></label><label class="field" for="a' + i + '">Model answer<textarea class="inp" id="a' + i + '" ' + a("a") + ' maxlength="600" style="min-height:90px">' + esc(x.a) + "</textarea></label>" +
        '<div class="tmRow"><label class="field" for="m' + i + '">Marks<select class="inp" id="m' + i + '" ' + a("m") + ">" + [1, 2, 3, 4, 5, 6].map(function (m) { return "<option" + (m === x.m ? " selected" : "") + ">" + m + "</option>"; }).join("") + '</select></label><label class="field" for="k' + i + '">Key points (optional, one per line, up to 6)<textarea class="inp" id="k' + i + '" ' + a("k") + ' style="min-height:70px">' + esc(x.k) + "</textarea></label></div>";
    } else if (DR.kind === "cards") {
      h += '<div class="tmRow"><label class="field" for="q' + i + '">Front<textarea class="inp" id="q' + i + '" ' + a("q") + ' maxlength="200" style="min-height:70px">' + esc(x.q) + '</textarea></label><label class="field" for="a' + i + '">Back<textarea class="inp" id="a' + i + '" ' + a("a") + ' maxlength="300" style="min-height:70px">' + esc(x.a) + "</textarea></label></div>";
    } else {
      h += '<label class="field" for="h' + i + '">Heading (optional)<input class="inp" id="h' + i + '" ' + a("h") + ' maxlength="80" value="' + esc(x.h) + '"></label><label class="field" for="t' + i + '">Text (start a line with - to make a bullet point)<textarea class="inp" id="t' + i + '" ' + a("t") + ' maxlength="2000" style="min-height:130px">' + esc(x.t) + "</textarea></label>";
    }
    return h + "</fieldset>";
  }
  function itemsHTML() {
    var K = LIM[DR.kind], n = DR.items.length, unit = KINDS[DR.kind].unit;
    return '<div class="tmCard"><div class="ttHead"><h2>' + (DR.kind === "cards" ? "Cards" : DR.kind === "sheet" ? "Sections" : "Questions") + ' <span class="tmCount">' + n + " of " + K[1] + " (at least " + K[0] + ")</span></h2></div>" +
      DR.items.map(itemHTML).join("") +
      '<div class="row"><button class="btn teal" type="button" id="tmAdd"' + (n >= K[1] ? " disabled" : "") + ">＋ Add " + (unit === "section" ? "a section" : "a " + unit) + "</button>" + (DR.kind === "cards" ? '<button class="btn" type="button" id="tmPaste">📋 Paste a list</button>' : "") + "</div>" +
      (DR.kind === "sheet" ? '<div class="tmCount" id="tmTot" tabindex="-1"></div>' : "") + "</div>";
  }
  function visHTML() {
    return '<div class="tmCard"><h2>Who can open it?</h2><div class="tmVis" role="radiogroup" aria-label="Who can open it"><label><input type="radio" name="vis" value="private"' + (DR.visibility === "private" ? " checked" : "") + '><span><b>🔒 Private</b>Only people you send the link to. It is not listed anywhere.</span></label>' +
      '<label><input type="radio" name="vis" value="public"' + (DR.visibility === "public" ? " checked" : "") + '><span><b>🌍 Public</b>Every EduVerse student can find it in the Community library.</span></label></div>' +
      '<p>Please keep it kind and school-safe. No rude words, no contact details, no links. Other students can report anything that does not belong, and the owner checks reports.</p></div>';
  }
  function render(note) {
    if (!root.isConnected) return;
    if (!DR.kind) {
      main.innerHTML = '<div class="tmWrap"><div class="pageHead" style="padding-bottom:0"><span class="eyebrow"><b>✏️ Create</b></span><h1>Make a test or sheet</h1><p class="sub">Make it yourself, or let Knovo write a first version for you to fix.</p></div>' + (note ? '<p class="ttSmall">' + esc(note) + "</p>" : "") + knovoHTML() + kindsHTML() + "</div>";
      return;
    }
    main.innerHTML = '<div class="tmWrap"><div class="pageHead" style="padding-bottom:0"><span class="eyebrow"><b>' + KINDS[DR.kind].icon + " " + esc(KINDS[DR.kind].name) + '</b></span><h1>' + (DR.id ? "Change it" : "Make it") + "</h1>" +
      (note ? '<p class="ttSmall">' + esc(note) + (DR.id ? "" : ' <button class="ttBack" type="button" id="tmReset" style="display:inline-flex;min-height:36px;color:var(--gold)">Start over</button>') + "</p>" : (DR.id ? "" : '<p class="ttSmall"><button class="ttBack" type="button" id="tmReset" style="min-height:36px;color:var(--dim)">Change type or start over</button></p>')) + "</div>" +
      knovoHTML() + detailsHTML() + '<div id="tmItems">' + itemsHTML() + "</div>" + visHTML() +
      '<div class="tmSticky"><div class="tmErr" id="tmErr" role="alert"></div><div class="row"><button class="btn gold" type="button" id="tmSave">' + (DR.id ? "Save changes" : "Save") + '</button><a class="btn ghost" id="tmCancel" href="#study-create">Cancel</a></div></div></div>';
    sheetCount();
  }
  function sheetCount() { var e = $("#tmTot", root); if (!e || DR.kind !== "sheet") return; var t = 0; DR.items.forEach(function (x) { t += (x.h || "").trim().length + x.t.trim().length; }); e.textContent = t.toLocaleString("en-US") + " of 8,000 letters used"; e.style.color = t > 8000 ? "var(--bad)" : ""; }
  function redrawItems(focusSel) {
    var box = $("#tmItems", root); if (!box) return; box.innerHTML = itemsHTML(); sheetCount();
    if (focusSel) { var f = $(focusSel, box); if (f) f.focus(); }
  }

  /* ----- Knovo ----- */
  function runKnovo(btn) {
    if (kBusy) return;
    var msg = $("#tkMsg", root), topic = ($("#tkTopic", root).value || "").replace(/\s+/g, " ").trim(), kind = $("#tkKind", root).value, n = parseInt($("#tkN", root).value, 10), level = $("#tkL", root).value;
    function say(t, cls) { msg.className = "ttMsg " + (cls || ""); msg.textContent = t; }
    if (topic.length < 3) { say("Tell Knovo what it is about first (at least 3 letters).", "bad"); $("#tkTopic", root).focus(); return; }
    var chk = EV.textCheck ? EV.textCheck([{ label: "topic", text: topic }]) : null; if (chk) { say(chk.msg, "bad"); return; }
    if (typeof EV.knovoAsk !== "function") { say("Knovo is not available right now.", "bad"); return; }
    if (DR.id) kind = DR.kind;
    if (hasContent(DR) && DR.items.length && !armedReplace) { armedReplace = true; say("This will replace what you wrote. Press the button again if that is fine.", "bad"); clearTimeout(armTm); armTm = setTimeout(function () { armedReplace = false; }, 8000); return; }
    KS = { topic: topic, kind: kind, n: n, level: level };
    clearTimeout(armTm); armedReplace = false; kBusy = true; btn.disabled = true; say("Knovo is writing… this can take up to half a minute.");
    var prompt = buildPrompt(kind, topic, n, level, subs);
    EV.knovoAsk([{ role: "user", content: prompt }], { ctx: { label: "Making a " + KINDS[kind].name.toLowerCase(), ref: null, topic: null, extra: "" } }).then(function (res) {
      var out = normalizeKnovo(kind, parseKnovo(res && res.text), n);
      var d = DR.id ? DR : newDraft(""); d.kind = kind; d.items = out.items;
      if (out.title) d.title = out.title; else if (!d.title) d.title = cut(topic, 80);
      if (out.description) d.description = out.description;
      var sub = subs.filter(function (s) { return s.toLowerCase() === (out.subject || "").toLowerCase(); })[0] || subs.filter(function (s) { return out.subject && s !== "Other" && (out.subject.toLowerCase().indexOf(s.toLowerCase()) >= 0 || s.toLowerCase().indexOf(out.subject.toLowerCase()) >= 0); })[0];
      d.subject = sub || d.subject || "Other"; d.level = level;
      if (d.id) { DR = d; } else { d.visibility = "private"; DR = d; }
      DIRTY = true; saveDraft(DR); pre = null; kBusy = false;
      render(); var k2 = $("#tmK", root); if (k2) k2.open = true;
      var m2 = $("#tkMsg", root); if (m2) { m2.className = "ttMsg ok"; m2.textContent = "Knovo filled in the form" + (out.dropped ? " (" + out.dropped + " item" + (out.dropped === 1 ? " was" : "s were") + " left out)" : "") + ". Please read every line, fix anything that is wrong, and press Save when you are happy."; }
      var t2 = $("#tmTitle", root); if (t2) t2.scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function (e) {
      var m3 = $("#tkMsg", root), text = e && e.code ? EV.knovoErr(e) : (e && e.message) || "Knovo could not answer just now. Try again in a moment.";
      if (m3) { m3.className = "ttMsg bad"; m3.textContent = text; }
    }).then(function () { kBusy = false; var bt = $("#tkGo", root); if (bt) bt.disabled = false; });
  }

  /* ----- saving ----- */
  function showErr(p) {
    var e = $("#tmErr", root); if (e) e.textContent = p ? p.msg : "";
    if (p && p.sel) { var f = $(p.sel, root); if (f) { try { f.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (x) { } f.focus(); } }
  }
  function save() {
    if (saving) return;
    var p = validate(DR); showErr(p); if (p) return;
    saving = true; var b = $("#tmSave", root); b.disabled = true; b.textContent = "Saving…";
    rpc("eduverse_test_save", { p: payload(DR) }).then(function (res) {
      saving = false; DIRTY = false; clearTimeout(saveTm); clearDraft(); T.bust(); done(res);
    }, function (e) {
      saving = false; var b2 = $("#tmSave", root); if (b2) { b2.disabled = false; b2.textContent = DR.id ? "Save changes" : "Save"; }
      showErr({ msg: e.setup ? "Saving is not ready yet. The database step has not been finished." : e.message });
    });
  }
  function done(res) {
    var link = U.linkOf(res.token), pub = res.visibility === "public";
    main.innerHTML = '<div class="tmWrap"><div class="tmCard"><h2>✓ Saved</h2><p><b>' + esc(DR.title) + "</b> is saved." + (pub ? " It is <b>public</b>: every EduVerse student can find it in the Community library." : " It is <b>private</b>: only people with this link can open it.") + '</p>' +
      '<div class="tmLink"><input class="inp" id="tmLinkBox" readonly aria-label="Link to your ' + (DR.kind === "sheet" ? "sheet" : "test") + '" value="' + esc(link) + '"><button class="btn teal" type="button" id="tmCopy">Copy link</button>' + (navigator.share ? '<button class="btn" type="button" id="tmShare">Share</button>' : "") + "</div>" +
      "<p class=\"ttSmall\">Anyone signed in to EduVerse who has the link can open it. Only share it with people you trust. You can make a new link any time from My tests &amp; sheets.</p>" +
      '<div class="row"><a class="btn gold" href="#test-' + esc(res.token) + '">Open it</a><a class="btn" href="#testmake" id="tmAnother">Make another</a><a class="btn ghost" href="#study-create">My tests &amp; sheets</a></div></div></div>';
    DR.token = res.token; window.scrollTo(0, 0);
    var a = $("#tmAnother", root); if (a) a.addEventListener("click", function (e) { e.preventDefault(); DR = newDraft(""); pre = null; DIRTY = false; render(); window.scrollTo(0, 0); if (location.hash !== "#testmake") history.replaceState(null, "", "#testmake"); });
  }

  /* ----- paste a list of cards ----- */
  function pasteList() {
    var m = U.modal('<h3>Paste a list of cards</h3><p>One card per line, with the front and the back separated by a <b>|</b> (the straight line key) or a tab. For example:<br><code>Symbol for sodium | Na</code></p><label class="field" for="plT">Your list<textarea id="plT" style="min-height:160px" data-first></textarea></label><div class="ttMsg bad" id="plM" role="alert"></div><div class="row"><button class="btn gold" type="button" id="plGo">Add the cards</button><button class="btn ghost" type="button" id="plX">Cancel</button></div>', "Paste a list of cards");
    m.dlg.addEventListener("click", function (e) {
      if (e.target.closest("#plX")) { m.close(); return; }
      if (!e.target.closest("#plGo")) return;
      var lines = $("#plT", m.dlg).value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean), add = [], skipped = 0;
      lines.forEach(function (ln) { var k = ln.indexOf("|"); if (k < 0) k = ln.indexOf("\t"); if (k < 1) { skipped++; return; } var f = ln.slice(0, k).trim(), b = ln.slice(k + 1).trim(); if (!f || !b) { skipped++; return; } add.push({ q: f.slice(0, 200), a: b.slice(0, 300) }); });
      var msg = $("#plM", m.dlg);
      if (!add.length) { msg.textContent = "I could not find any lines with a | in the middle."; return; }
      var room = LIM.cards[1] - DR.items.length; if (add.length > room) { add = add.slice(0, room); EV.toast("Only " + room + " more cards fit. The rest were left out."); }
      /* an empty first card is replaced instead of kept blank */
      DR.items = DR.items.filter(function (x) { return x.q.trim() || x.a.trim(); }).concat(add);
      while (DR.items.length < LIM.cards[0]) DR.items.push(blank("cards"));
      touch(); m.close(); redrawItems(); EV.toast(add.length + " card" + (add.length === 1 ? "" : "s") + " added" + (skipped ? " (" + skipped + " line" + (skipped === 1 ? "" : "s") + " skipped)" : "") + ".");
    });
  }

  /* ----- events ----- */
  root.addEventListener("input", function (e) {
    var t = e.target; if (!DR) return;
    if (t.dataset.m) { DR[t.dataset.m] = t.value; touch(); return; }
    if (t.dataset.f != null && t.dataset.i != null) { var x = DR.items[+t.dataset.i]; if (!x) return; x[t.dataset.f] = t.dataset.f === "m" ? +t.value : t.value; touch(); if (DR.kind === "sheet") sheetCount(); return; }
    if (t.dataset.o != null) { DR.items[+t.dataset.i].o[+t.dataset.o] = t.value; touch(); }
  });
  root.addEventListener("change", function (e) {
    var t = e.target; if (!DR) return;
    if (t.dataset.m) { DR[t.dataset.m] = t.value; touch(); return; }
    if (t.dataset.f === "m") { DR.items[+t.dataset.i].m = +t.value; touch(); return; }
    if (t.dataset.c != null) { DR.items[+t.dataset.i].c = +t.dataset.c; touch(); return; }
    if (t.name === "vis") { DR.visibility = t.value; touch(); return; }
    if (t.id === "tkKind" && !DR.kind) { /* just the box choice */ }
  });
  root.addEventListener("click", function (e) {
    var b = e.target.closest("button,a"); if (!b) return;
    if (b.id === "tmBack" || b.id === "tmCancel") { if (DIRTY && !armedBack && DR && hasContent(DR)) { e.preventDefault(); armedBack = true; var oldTxt = b.innerHTML; b.textContent = "Tap again to leave without saving"; setTimeout(function () { armedBack = false; if (b.isConnected) b.innerHTML = oldTxt; }, 4000); } return; }
    if (b.dataset.kind) { DR = newDraft(b.dataset.kind, DR); DR.kind = b.dataset.kind; DIRTY = true; render(); var tt = $("#tmTitle", root); if (tt) tt.focus(); return; }
    if (b.id === "tkGo") { runKnovo(b); return; }
    if (b.id === "tmReset") { if (hasContent(DR) && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: this clears what you wrote"; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Start over"; } }, 4000); return; } clearDraft(); DR = newDraft(""); DIRTY = false; render(); return; }
    if (b.id === "tmAdd") { if (DR.items.length < LIM[DR.kind][1]) { DR.items.push(blank(DR.kind)); touch(); redrawItems('[data-item="' + (DR.items.length - 1) + '"] textarea, [data-item="' + (DR.items.length - 1) + '"] input[type=text]'); } return; }
    if (b.id === "tmPaste") { pasteList(); return; }
    if (b.dataset.rm != null) { var i = +b.dataset.rm; if (DR.items.length > LIM[DR.kind][0]) { DR.items.splice(i, 1); touch(); redrawItems('[data-item="' + Math.min(i, DR.items.length - 1) + '"] textarea, [data-item="' + Math.min(i, DR.items.length - 1) + '"] input[type=text]'); } return; }
    if (b.dataset.mv != null) { var k = +b.dataset.i, d = +b.dataset.mv, j = k + d; if (j >= 0 && j < DR.items.length) { var tmp = DR.items[k]; DR.items[k] = DR.items[j]; DR.items[j] = tmp; touch(); redrawItems('[data-item="' + j + '"] [data-mv="' + d + '"]'); } return; }
    if (b.id === "tmSave") { save(); return; }
    if (b.id === "tmCopy") { U.copyText(U.linkOf(DR.token), "Link copied."); return; }
    if (b.id === "tmShare") { U.shareLink({ title: DR.title }, DR.token); }
  });
  EV.cleanup = function () { clearTimeout(saveTm); if (DR && DIRTY && !saving) saveDraft(DR); };
};

/* exposed for the tests */
T._make = { parseKnovo: parseKnovo, normalizeKnovo: normalizeKnovo, buildPrompt: buildPrompt, validate: validate };
})();
