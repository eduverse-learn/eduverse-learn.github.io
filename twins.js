/* EduVerse · twins.js: "Mistake twins" on the Mistakes page.
   For an old mistake, Knovo writes ONE fresh question of the same type (same idea, new numbers and a new context), so the
   student can prove the mistake is fixed. Each twin is one Knovo message (1 credit). Checking an answer is free: it is the
   key-word check from grade.js plus ticks the student can change.
   - a right answer marks the ORIGINAL mistake as resolved (fixedBy: 'twin'); twins never give XP
   - a wrong answer saves the twin itself as one new open mistake (src "Mistake twin"), once
   - twins are kept in EV.ST.twins (one per mistake, 60 at most), so a reload never loses a paid-for question
   Knovo is asked for JSON only; the reply is read carefully, checked and cleaned before anything is shown.
   Nothing here talks to a server except through EV.knovoAsk. No change to index.html's stylesheet: the CSS is below.
   API: EV.twins = { make(mistakeId), drill(n), stop(), count() }. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !LV || !EV.views || !EV.ST || !EV.views.mistakes) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var CAP = 60, DRILL_N = 3, AI_LABEL = "Written by Knovo (AI). Check anything that looks wrong with your notes.";
  var BUSY = null;    /* id of the mistake Knovo is writing a twin for right now */
  var BUSYNOTE = "";  /* an extra line while waiting (the second try) */
  var DRILL = null;   /* { list, i, total, made, failed, stop } while a twin drill runs */
  var NOTE = {};      /* mistake id -> the last message for that card */
  var TOPNOTE = "";   /* the last message of the drill */
  var askedCredits = false;

  /* ---------------- saved twins ---------------- */
  function store() { if (!Array.isArray(ST.twins)) ST.twins = []; return ST.twins; }
  function twinOf(mid) { var L = store(); for (var i = L.length - 1; i >= 0; i--) if (L[i] && L[i].mid === mid) return L[i]; return null; }
  function putTwin(tw) {
    var L = store().filter(function (x) { return x && x.mid !== tw.mid; }); L.push(tw);
    while (L.length > CAP) { /* the oldest goes first; one that is already answered goes before one still waiting */
      var k = -1; for (var i = 0; i < L.length - 1; i++) if (L[i].res) { k = i; break; }
      L.splice(k < 0 ? 0 : k, 1);
    }
    ST.twins = L; EV.save();
  }
  function dropTwin(mid) { ST.twins = store().filter(function (x) { return x && x.mid !== mid; }); EV.save(); }
  function mistake(id) { var L = ST.mistakes || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function openOnes() { return (ST.mistakes || []).filter(function (m) { return !m.resolved; }); }
  function prune() { /* twins whose mistake was removed are no use any more */
    var L = store(), keep = L.filter(function (x) { return x && typeof x.q === "string" && mistake(x.mid); });
    if (keep.length !== L.length) { ST.twins = keep; EV.save(); }
  }
  function unlimited() { try { return !!(EV.allowance && EV.allowance().unlimited); } catch (e) { return false; } }

  /* ---------------- text: plain, with only <sup> and <sub> kept ---------------- */
  var SUP = { "0": "\u2070", "1": "\u00B9", "2": "\u00B2", "3": "\u00B3", "4": "\u2074", "5": "\u2075", "6": "\u2076", "7": "\u2077", "8": "\u2078", "9": "\u2079", "+": "\u207A", "-": "\u207B", "n": "\u207F" };
  var SUB = { "0": "\u2080", "1": "\u2081", "2": "\u2082", "3": "\u2083", "4": "\u2084", "5": "\u2085", "6": "\u2086", "7": "\u2087", "8": "\u2088", "9": "\u2089", "+": "\u208A", "-": "\u208B" };
  var TAGS = /<\/?(?:b|i|u|em|strong|p|div|span|code|pre|ul|ol|li|h[1-6]|table|thead|tbody|tr|td|th|font|small|big|mark|a|img|script|style|iframe|svg|math)(?:\s+[a-zA-Z-]+\s*=[^<>]*)?\s*\/?>/gi;
  function wellFormed(s) { /* every <sup>/<sub> is closed, in order, and not nested */
    var re = /<(\/?)(sup|sub)>/g, m, open = "";
    while ((m = re.exec(s))) { if (!m[1]) { if (open) return false; open = m[2]; } else { if (open !== m[2]) return false; open = ""; } }
    return !open;
  }
  function tidy(v, max) {
    var s = EV.readable(String(v == null ? "" : v))
      .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]+/g, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\s*(\/?)\s*(sup|sub)\s*>/gi, function (m, c, t) { return "<" + c + t.toLowerCase() + ">"; })
      .replace(TAGS, "").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
    if (max && s.length > max) { var c = s.slice(0, max), sp = c.lastIndexOf(" "); s = (sp > max * 0.6 ? c.slice(0, sp) : c).replace(/<[^>]*$/, "").replace(/[ ,;:\-]+$/, ""); }
    if (!wellFormed(s)) s = s.replace(/<\/?su[pb]>/g, "");
    return s;
  }
  function rich(s) { return esc(s).replace(/&lt;(\/?)(sup|sub)&gt;/g, "<$1$2>"); }
  function mapAll(x, M) { var o = ""; for (var i = 0; i < x.length; i++) { var c = M[x.charAt(i)]; if (!c) return null; o += c; } return o; }
  /* for places that show text only (the Mistakes notebook): x<sup>2</sup> -> x², H<sub>2</sub>O -> H₂O */
  function plain(s) {
    return String(s == null ? "" : s)
      .replace(/<sup>(.*?)<\/sup>/g, function (m, x) { return mapAll(x, SUP) || "^" + (x.length > 1 ? "(" + x + ")" : x); })
      .replace(/<sub>(.*?)<\/sub>/g, function (m, x) { return mapAll(x, SUB) || "_" + (/\s/.test(x) ? "(" + x + ")" : x); })
      .replace(/<\/?su[pb]>/g, "");
  }
  function clip(s, n) { s = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + " \u2026" : s; }
  function safe(s) { return EV.textOk ? EV.textOk(s) : { ok: true, why: "" }; }

  /* ---------------- reading Knovo's reply ---------------- */
  var QK = ["q", "question", "text"], AK = ["a", "answer", "model_answer", "modelAnswer", "model"],
    SK = ["steps", "working", "solution", "method"], CK = ["check", "key_points", "keyPoints", "points", "checks", "keys"], MK = ["marks", "mark", "m", "total"];
  function pick(o, names) { for (var i = 0; i < names.length; i++) if (o && o[names[i]] != null && o[names[i]] !== "") return o[names[i]]; return undefined; }
  function isObj(o) { return !!o && typeof o === "object" && !Array.isArray(o); }
  function hasQ(o) { var q = pick(o, QK); return isObj(o) && (typeof q === "string" || typeof q === "number") && String(q).trim() !== ""; }
  /* the index of the } that closes the { at s (quotes and escapes respected), or -1 when the text stops first */
  function endOf(text, s) {
    var depth = 0, inStr = false, e1 = false;
    for (var j = s; j < text.length; j++) {
      var ch = text.charAt(j);
      if (inStr) { if (e1) e1 = false; else if (ch === "\\") e1 = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true; else if (ch === "{") depth++; else if (ch === "}") { depth--; if (depth === 0) return j; }
    }
    return -1;
  }
  function loose(str) {
    str = EV.texJSON(str); /* LaTeX sent with a single backslash would turn into a tab or break the JSON */
    var t1 = str.replace(/,\s*([}\]])/g, "$1"),
      t2 = t1.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/:\s*True\b/g, ": true").replace(/:\s*False\b/g, ": false").replace(/:\s*None\b/g, ": null"),
      t3 = t2.replace(/\\(?!["\\\/bfnrtu])/g, "\\\\"), tries = [str, t1, t2, t3];
    for (var i = 0; i < tries.length; i++) { try { return JSON.parse(tries[i]); } catch (e) { } }
    return null;
  }
  /* a reply that was cut off: close it at the last complete value. A string that was cut in the middle is never kept. */
  function repairCut(tail) {
    var stack = [], inStr = false, e1 = false, commas = [], i, ch;
    for (i = 0; i < tail.length; i++) {
      ch = tail.charAt(i);
      if (inStr) { if (e1) e1 = false; else if (ch === "\\") e1 = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true; else if (ch === "{" || ch === "[") stack.push(ch); else if (ch === "}" || ch === "]") stack.pop();
      else if (ch === ",") commas.push({ at: i, st: stack.join("") });
    }
    function close(st) { return st.split("").reverse().map(function (c) { return c === "{" ? "}" : "]"; }).join(""); }
    var tries = [];
    if (!inStr) tries.push(tail.replace(/[\s,]+$/, "") + close(stack.join("")));
    for (i = commas.length - 1; i >= 0 && tries.length < 12; i--) tries.push(tail.slice(0, commas[i].at) + close(commas[i].st));
    for (i = 0; i < tries.length; i++) { var o = loose(tries[i]); if (isObj(o)) return o; }
    return null;
  }
  function inner(o) { /* {"twin": {...}} or {"question": {...}} */
    if (hasQ(o)) return o;
    if (isObj(o)) for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && hasQ(o[k])) return o[k];
    return null;
  }
  function extract(text) {
    text = String(text == null ? "" : text).replace(/^\uFEFF/, "").replace(/```[a-zA-Z]*/g, " ");
    var i = 0, guard = 0;
    while (i < text.length && guard++ < 200) {
      var s = text.indexOf("{", i); if (s < 0) break;
      var e = endOf(text, s), o;
      if (e < 0) { o = inner(repairCut(text.slice(s))); if (o) return o; i = s + 1; continue; }
      o = loose(text.slice(s, e + 1));
      if (inner(o)) return inner(o);
      i = o ? e + 1 : s + 1;
    }
    return null;
  }
  function list(v) {
    if (v == null) return [];
    if (typeof v === "string") v = v.split(/\n+|;\s+/); else if (!Array.isArray(v)) v = [v];
    return v.map(function (x) {
      if (x && typeof x === "object") x = x.text || x.point || x.step || x.s || "";
      return String(x == null ? "" : x).replace(/^\s*(?:[-\u2022*]|(?:step\s*)?\d{1,2}[.):])\s+/i, "");
    });
  }

  /* ---------------- is the new question a near-copy of the old one? ---------------- */
  function words(s) {
    return plain(String(s == null ? "" : s).replace(/<[a-zA-Z\/][^<>]*>/g, " ")).toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
      .replace(/[^a-z0-9.]+/g, " ").replace(/(^|\s)\.+|\.+(?=\s|$)/g, " ").trim().split(/\s+/).filter(Boolean);
  }
  function similar(a, b) {
    var A = words(a), B = words(b);
    if (!A.length || !B.length) return false;
    if (A.join(" ") === B.join(" ")) return true;
    function isNum(w) { return /^\d/.test(w); }
    var nA = A.filter(isNum).sort().join(","), nB = B.filter(isNum).sort().join(",");
    if (nA && nA !== nB) return false; /* the numbers changed: that is what a twin is */
    var sa = {}, sb = {}, na = 0, nb = 0, inter = 0, k;
    A.forEach(function (w) { if (!isNum(w) && !sa[w]) { sa[w] = 1; na++; } });
    B.forEach(function (w) { if (!isNum(w) && !sb[w]) { sb[w] = 1; nb++; } });
    for (k in sa) if (sb[k]) inter++;
    var union = na + nb - inter; if (!union) return true;
    var lo = Math.min(na, nb), hi = Math.max(na, nb);
    return inter / union >= 0.8 || (lo >= 5 && inter / lo >= 0.9 && lo / hi >= 0.7);
  }

  /* ---------------- checking and cleaning what Knovo sent ---------------- */
  function fail(code, msg, halt) { return { ok: false, code: code, msg: msg, halt: !!halt }; }
  function newId() { return "twin:" + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); }
  /* text = Knovo's reply, m = the mistake. -> { ok:true, twin } or { ok:false, code, msg } */
  function read(text, m) {
    var o = extract(text);
    if (!o) return fail("unreadable", "Knovo's answer could not be read, so no twin was saved.");
    var rawQ = String(pick(o, QK)), av = pick(o, AK);
    if (Array.isArray(av)) av = av.join(" ");
    var q = tidy(rawQ, 700), a = tidy(isObj(av) ? "" : av, 900);
    var steps = list(pick(o, SK)).map(function (s) { return tidy(s, 300); }).filter(Boolean).slice(0, 8);
    var check = list(pick(o, CK)).map(function (s) { return tidy(s, 160); }).filter(function (s) { return s.length >= 2; }).slice(0, 6);
    if (q.length < 12 || rawQ.length > 1000 || !a) return fail("unreadable", "Knovo's answer was not a complete question, so no twin was saved.");
    if (!check.length) check = [clip(a, 160)];
    var mk = parseInt(pick(o, MK), 10); if (!(mk >= 1)) mk = Math.max(1, Math.min(6, check.length)); mk = Math.min(12, mk);
    var all = [q, a].concat(steps, check), i;
    for (i = 0; i < all.length; i++) if (!safe(plain(all[i])).ok) return fail("unsafe", "Knovo's question had something that is not allowed on EduVerse, so it was thrown away.");
    if (/\bIELTS\b|\bTOEFL\b|\bSAT\b|\bACT (?:exam|test|score|prep)/.test(all.join(" "))) return fail("unsafe", "Knovo's question was not about your syllabus, so it was thrown away.");
    if (similar(q, m.q)) return fail("copy", "Knovo wrote a question that is too close to your old one, so no twin was saved.");
    return { ok: true, twin: { id: newId(), mid: m.id, ref: m.ref || null, q: q, a: a, steps: steps, marks: mk, check: check, t: Date.now(), said: "", pts: null, res: "" } };
  }

  /* ---------------- the message Knovo gets ---------------- */
  function prompt(m, again) {
    var o = m.ref && EV.BYREF ? EV.BYREF[m.ref] : null;
    var subj = o ? o.s.name + " " + o.s.code + (o.s.board ? " (" + o.s.board + ")" : "") : "not known: keep the subject and level of my old question";
    var steps = (m.steps || []).map(function (s, i) { return (i + 1) + ". " + clip(s, 200); }).join(" ");
    return 'Write ONE new exam-style question for me. It is a "twin" of a question I got wrong: it must test the same idea and the same skill, at the same difficulty and for the same syllabus, ' +
      "but with different numbers and a different context. Never reuse the numbers, the names or the sentences of my old question.\n\n" +
      "Subject: " + clip(subj, 120) + "\nMy old question: " + clip(m.q, 1000) + "\n" + (m.a ? "Its correct answer: " + clip(m.a, 550) + "\n" : "") + (steps ? "Its working: " + clip(steps, 600) + "\n" : "") +
      "\nRules for the new question:\n" +
      "- It must make sense on its own. Do not mention a diagram, graph, picture or table that I cannot see.\n" +
      "- Write in English, in plain text. The only tags allowed are <sup> and <sub> (for powers and chemical formulae). No Markdown and no LaTeX.\n" +
      '- "q" is the question, at most 120 words. "a" is the full correct answer in one to three short sentences; for a calculation it gives the final value with its unit. ' +
      '"steps" are 2 to 6 short steps of working or reasoning. "marks" is a whole number from 1 to 12. "check" is 2 to 5 short key points, a few words each, that a correct answer must contain; ' +
      "for a calculation one of them is only the final value with its unit.\n" +
      "- Work the answer out twice so that it is correct.\n" +
      (again ? "- Your last try was almost a copy of my old question. This time change the numbers AND the context.\n" : "") +
      "\nReply with ONLY one JSON object and nothing else: no code fences, no words before or after it. Use exactly this shape:\n" +
      '{"q":"...","a":"...","steps":["..."],"marks":3,"check":["key point 1","key point 2"]}';
  }
  /* one Knovo message. No subject notes ride along (ref: null), so it stays a normal 1-credit message, and it is always asked in English
     because the free check reads English key words. */
  function ask(m, again) {
    try { return Promise.resolve(EV.knovoAsk([{ role: "user", content: prompt(m, again) }], { ctx: { label: "Mistake twins", ref: null, topic: null, extra: "", lang: "en" } })); }
    catch (e) { return Promise.reject(e); }
  }
  function paid(calls) { return !calls || unlimited() ? "" : calls === 1 ? " That try still used 1 credit." : " Those tries used " + calls + " credits."; }
  /* asks Knovo for a twin of mistake `mid`, saves it and repaints. Resolves { ok, twin | code, msg, halt, calls }. Never rejects. */
  function run(mid) {
    var m = mistake(mid), calls = 0;
    if (!m) return Promise.resolve(fail("gone", "That mistake is no longer in your notebook."));
    BUSY = mid; BUSYNOTE = ""; delete NOTE[mid]; paintBox(mid); lock(); paintTop(); say("Knovo is writing a twin question.");
    return ask(m, false).then(function (res) {
      calls = 1; var r = read(res && res.text, m);
      if (r.ok || r.code !== "copy") return r;
      BUSYNOTE = "Knovo's first try was too close to your old question, so it is trying once more" + (unlimited() ? "." : ". This uses 1 more credit.");
      paintBox(mid); say(BUSYNOTE);
      return ask(m, true).then(function (res2) {
        calls = 2; var r2 = read(res2 && res2.text, m);
        if (!r2.ok && r2.code === "copy") r2.msg = "Knovo wrote a question too close to your old one twice, so no twin was saved.";
        return r2;
      });
    }).then(null, function (e) {
      var r = fail((e && e.code) || "error", e && e.code && EV.knovoErr ? EV.knovoErr(e) : "Knovo could not answer just now. Try again in a moment.", true);
      r.thrown = true; return r;
    }).then(function (r) {
      r.calls = calls;
      if (r.ok && !mistake(mid)) r = fail("gone", "That mistake is no longer in your notebook.");
      if (r.ok) { putTwin(r.twin); delete NOTE[mid]; say("Your twin question is ready."); }
      else { if (!r.thrown) r.msg += paid(calls) + " You can try again."; else if (calls) r.msg += paid(calls); NOTE[mid] = r.msg; say(r.msg); }
      BUSY = null; BUSYNOTE = "";
      paintBox(mid); lock(); paintTop(); paintCosts();
      return r;
    });
  }
  function make(mid, opts) {
    var m = mistake(mid), tw = twinOf(mid);
    if (!m) return Promise.resolve(fail("gone", "That mistake is no longer in your notebook."));
    if (m.resolved) return Promise.resolve(fail("resolved", "That mistake is already fixed."));
    if (tw && !tw.res && !(opts && opts.fresh)) return Promise.resolve({ ok: true, twin: tw, saved: true, calls: 0 }); /* the same twin is never paid for twice */
    if (BUSY || DRILL) return Promise.resolve(fail("busy", "Knovo is already writing a twin. Please wait for it to finish."));
    if (typeof EV.knovoAsk !== "function") return Promise.resolve(fail("off", "Knovo is not available right now."));
    return run(mid);
  }

  /* ---------------- twin drill: the oldest open mistakes, one after another ---------------- */
  function drillList(n) {
    return openOnes().filter(function (m) { var tw = twinOf(m.id); return !(tw && !tw.res); })
      .sort(function (a, b) { return (a.t || 0) - (b.t || 0); }).slice(0, n);
  }
  function drill(n) {
    n = Math.max(1, Math.min(5, parseInt(n, 10) || DRILL_N));
    if (BUSY || DRILL) return Promise.resolve({ ok: false, made: 0, failed: 0, tried: 0, msg: "Knovo is already writing a twin. Please wait for it to finish." });
    if (typeof EV.knovoAsk !== "function") return Promise.resolve({ ok: false, made: 0, failed: 0, tried: 0, msg: "Knovo is not available right now." });
    var L = drillList(n);
    if (!L.length) return Promise.resolve({ ok: false, made: 0, failed: 0, tried: 0, msg: "There is no open mistake that still needs a twin." });
    var D = DRILL = { list: L.map(function (m) { return m.id; }), i: 0, total: L.length, made: 0, failed: 0, stop: false, halt: "" };
    TOPNOTE = ""; paintTop(); lock();
    function done() {
      var made = D.made, t = made ? made + " twin" + (made === 1 ? " was" : "s were") + " made and kept. Scroll down to answer " + (made === 1 ? "it" : "them") + "." : "No twin was made.";
      if (D.halt) t = D.halt + " " + (made ? made + " twin" + (made === 1 ? " was" : "s were") + " made before that and " + (made === 1 ? "is" : "are") + " kept." : "No twin was made.");
      else if (D.stop && D.i < D.total) t = "You stopped the drill. " + t;
      else if (D.failed) t += " " + D.failed + " could not be made: the reason is on " + (D.failed === 1 ? "that mistake" : "those mistakes") + ".";
      DRILL = null; TOPNOTE = t; paintTop(); lock(); say(t);
      return { ok: made > 0, made: made, failed: D.failed, tried: D.i, stopped: D.stop && D.i < D.total, halted: !!D.halt, msg: t };
    }
    function next() {
      if (D.stop || D.i >= D.total) return done();
      var mid = D.list[D.i]; paintTop();
      if (!mistake(mid) || mistake(mid).resolved) { D.i++; return next(); }
      var going = run(mid); say("Making twin " + (D.i + 1) + " of " + D.total + ".");
      return going.then(function (r) {
        D.i++;
        if (r.ok) D.made++; else { D.failed++; if (r.halt) { D.halt = r.msg; return done(); } }
        return next();
      });
    }
    return next();
  }
  function stopDrill() { if (DRILL && !DRILL.stop) { DRILL.stop = true; paintTop(); say("Stopping. The question Knovo is writing now will be kept."); } }

  /* ---------------- marking (free): key words, numbers made comparable ---------------- */
  function forJudge(s) {
    return String(s == null ? "" : s)
      .replace(/<sup>(.*?)<\/sup>/g, "^$1 ").replace(/<\/?su[pb]>/g, "")
      .replace(/[\u2070\u00B9\u00B2\u00B3\u2074-\u2079]+/g, function (m) { var o = "^"; for (var i = 0; i < m.length; i++) for (var k in SUP) if (SUP[k] === m.charAt(i)) o += k; return o + " "; })
      .replace(/[\u2080-\u2089]/g, function (c) { return String(c.charCodeAt(0) - 0x2080); })
      .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
      .replace(/([a-zA-Z])[-\u2212\u2013](?=\d)/g, "$1 ")
      .replace(/[-\u2212\u2013]\s*(?=\.?\d)/g, " minus ").replace(/\bnegative\b/gi, " minus ")
      .replace(/(^|[^\d.])\.(?=\d)/g, "$10.")
      .replace(/\d+\.\d+|\d+/g, function (n) { if (n.length > 15) return n; var x = parseFloat(n); return isFinite(x) && !/e/.test(String(x)) ? String(x) : n; })
      .replace(/(\d)(?=[a-zA-Z\u00B5\u03BC\u00B0\u03A9])/g, "$1 ");
  }
  function squash(s) { return String(s).toLowerCase().replace(/\s+/g, ""); }
  /* numbers in a text that forJudge() has cleaned, in order: [{ v: value, s: digits as written }] */
  function numsOf(S) { var out = [], re = /(minus\s+)?(\d+(?:\.\d+)?)/g, m; while ((m = re.exec(S))) out.push({ v: (m[1] ? -1 : 1) * parseFloat(m[2]), s: m[2] }); return out; }
  function sig(s) { s = s.replace(/^0+(?=\d)/, ""); s = s.indexOf(".") < 0 ? s.replace(/0+$/, "") : s.replace(".", "").replace(/^0+/, ""); return Math.max(1, s.length); }
  /* the same number, allowing sensible rounding (3.3 for 3.33, 25.0 for 25) but never a different value */
  function near(a, b) {
    if (a.v === b.v) return true;
    if (!a.v || !b.v || (a.v < 0) !== (b.v < 0)) return false;
    var k = Math.max(2, Math.min(sig(a.s), sig(b.s)));
    return Number(a.v.toPrecision(k)) === Number(b.v.toPrecision(k));
  }
  function noPowers(S) { return S.replace(/\^\s*(?:minus\s+)?\d+/g, ""); }
  /* a key point that is only a final value, such as "3 Ω", "x = 5" or "25 m/s": returns that number, else null */
  function valueOf(C) {
    var m = /^\s*(?:[a-z]{1,12}\s*=\s*)?((?:minus\s+)?\d+(?:\.\d+)?)((?:\s+\S{1,8}){0,3})\s*\.?\s*$/i.exec(noPowers(C));
    return !m || /\d/.test(m[2]) ? null : numsOf(m[1])[0];
  }
  /* is that value the student's result? It has to be the first or the last number they wrote, or come straight after "=" or "is",
     so a number that is only part of the working (the 3 in "9 x 3 = 27") does not count. */
  function hasValue(S, N) {
    S = noPowers(S); var L = numsOf(S), re = /(?:=|\bis\b|\banswer\b|\bequals\b|\bgives\b)\s*((?:minus\s+)?\d+(?:\.\d+)?)/gi, m;
    if (!L.length) return false;
    if (near(L[0], N) || near(L[L.length - 1], N)) return true;
    while ((m = re.exec(S))) if (near(numsOf(m[1])[0], N)) return true;
    return false;
  }
  function grade(tw, said) {
    var S = forJudge(said), j = EV.judge(S, forJudge(tw.a)), vals = 0, valsHit = 0;
    var pts = tw.check.map(function (c) {
      var C = forJudge(c), N = valueOf(C), r;
      if (N) { vals++; r = hasValue(S, N); if (r) valsHit++; return r; }
      r = EV.judge(S, C);
      if (!r.keys) { var b = squash(C); return b.length >= 2 && squash(S).indexOf(b) >= 0; } /* a point with no key words, such as "R = V / I" */
      return r.verdict === "good";
    });
    var n = pts.filter(Boolean).length;
    /* right = every key point found, or: the whole answer matches the model answer, at least half the key points are there
       and no final value is missing */
    return { pts: pts, good: n === pts.length || (j.verdict === "good" && n >= Math.ceil(pts.length / 2) && valsHit === vals) };
  }
  function fix(m, tw) {
    var now = Date.now(), day = EV.today ? EV.today() : new Date(now).toISOString().slice(0, 10);
    tw.res = "fixed"; tw.t2 = now;
    m.resolved = true; m.rt = now; m.fixedBy = "twin"; m.fixedOn = day;
    var f = tw.failId ? mistake(tw.failId) : null;
    if (f && !f.resolved) { f.resolved = true; f.rt = now; f.fixedBy = "twin"; f.fixedOn = day; }
    delete NOTE[m.id]; EV.save(); EV.toast("Fixed with a twin \u2713");
    redraw(m.id, "Fixed with a twin. Your old mistake is marked as resolved.");
  }
  function miss(m, tw) {
    tw.res = "missed"; tw.t2 = Date.now();
    if (!tw.failId) { /* the twin becomes ONE new open mistake */
      tw.failId = tw.id;
      if (!mistake(tw.id)) EV.attempt({ id: tw.id, ref: m.ref || null, q: plain(tw.q), a: plain(tw.a), steps: tw.steps.map(plain), src: "Mistake twin" }, false);
    }
    EV.save();
    redraw(m.id, "Not there yet. The model answer is shown, and this twin is saved in your notebook.");
  }
  function checkAnswer(mid, said) {
    var m = mistake(mid), tw = twinOf(mid);
    if (!m || !tw || tw.res) return false;
    said = String(said == null ? "" : said).slice(0, 2000);
    if (!said.replace(/\s+/g, "")) { NOTE[mid] = "Write your answer first, then press Check my answer."; paintBox(mid); say(NOTE[mid]); return false; }
    var ok = safe(said);
    if (!ok.ok && ok.cat === "contact") ok = safe(said.replace(/\d{10,}/g, " ")); /* a long number in a maths answer is not a phone number */
    if (!ok.ok) { NOTE[mid] = "Your answer has something that is not allowed on EduVerse (" + ok.why + "). Please change it."; paintBox(mid); say(NOTE[mid]); return false; }
    var g = grade(tw, said); tw.said = said; tw.pts = g.pts; delete NOTE[mid];
    if (g.good) fix(m, tw); else miss(m, tw);
    return true;
  }
  function toggle(mid, i) {
    var m = mistake(mid), tw = twinOf(mid);
    if (!m || !tw || tw.res !== "missed" || !tw.pts || i < 0 || i >= tw.pts.length) return;
    tw.pts[i] = !tw.pts[i];
    if (tw.pts.every(Boolean)) { fix(m, tw); return; }
    EV.save(); paintBox(mid);
    var n = tw.pts.filter(Boolean).length;
    say("Key point " + (i + 1) + (tw.pts[i] ? " ticked. " : " not ticked. ") + n + " of " + tw.pts.length + " key points ticked.");
    var b = boxOf(mid), t = b && b.querySelector('[data-tw="tick"][data-i="' + i + '"]'); if (t) t.focus();
  }
  function report(mid) {
    var tw = twinOf(mid); if (!tw) return;
    var f = tw.failId ? mistake(tw.failId) : null, full = false;
    if (f && !f.resolved) { ST.mistakes = ST.mistakes.filter(function (x) { return x !== f; }); full = true; } /* a bad question should not stay in the notebook */
    dropTwin(mid);
    NOTE[mid] = "That question has been removed. A new twin " + (unlimited() ? "can be made any time." : "uses 1 more credit.");
    if (full) redraw(mid, NOTE[mid]); else { paintBox(mid); paintTop(); say(NOTE[mid]); var b = boxOf(mid), k = b && b.querySelector('[data-tw="make"]'); if (k) k.focus(); }
  }

  /* ---------------- drawing ---------------- */
  var css = document.createElement("style");
  css.textContent =
    ".twTop{margin-top:16px;padding:14px 16px;border:1px solid var(--tealline);border-radius:16px;background:linear-gradient(170deg,rgba(47,224,205,.07),rgba(255,255,255,.02));display:grid;gap:8px;min-width:0}" +
    ".twTop h2{font-size:1.08rem}.twAct{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}" +
    ".twTop .btn,.twBox .btn,.twBox .btn.sm{min-height:44px;height:auto;padding-block:8px;white-space:normal;text-align:center;max-width:100%}" +
    ".twProg{font-size:.88rem;min-height:1.3em;overflow-wrap:anywhere}.twProg:empty{display:none}" +
    ".twSr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}" +
    ".twBox{display:grid;gap:10px;padding-top:12px;border-top:1px dashed var(--rim2);min-width:0}.twBox p{margin:0}" +
    ".twCard{display:grid;gap:10px;padding:14px;border:1px solid var(--tealline);border-radius:14px;background:rgba(47,224,205,.05);min-width:0}" +
    ".twQ{font-size:1rem;line-height:1.55;overflow-wrap:anywhere}.twQ:focus{outline:none}.twAi{font-size:.8rem;color:var(--dim)}" +
    ".twBox label{font-size:.8rem;font-weight:600;color:var(--dim)}" +
    ".twBox textarea{display:block;width:100%;min-height:104px;background:var(--deck2);border:1px solid var(--rim2);border-radius:12px;padding:10px 12px;font-size:16px;line-height:1.5;color:var(--ivory);resize:vertical}" +
    ".twBox textarea:focus{border-color:var(--teal);outline:2px solid var(--teal);outline-offset:1px}" +
    ".twErr{padding:10px 12px;border-radius:12px;background:var(--badsoft);border:1px solid rgba(255,107,107,.35);font-size:.86rem;overflow-wrap:anywhere}" +
    ".twNote{padding:10px 12px;border-radius:12px;background:var(--goldsoft);border:1px solid var(--goldline);font-size:.84rem;line-height:1.5}" +
    ".twRes{padding:12px 14px;border-radius:12px;font-size:.9rem;line-height:1.5}.twRes:focus{outline:none}.twRes b{display:block;font-size:1.02rem}" +
    ".twRes.ok{background:var(--oksoft);border:1px solid rgba(94,227,154,.4)}.twRes.no{background:var(--badsoft);border:1px solid rgba(255,107,107,.35)}" +
    ".twPts{list-style:none;margin:0;padding:0;display:grid;gap:8px}.twPts li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);overflow-wrap:anywhere}" +
    ".twTick{width:44px;height:44px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck2);color:var(--bad);font:800 1.15rem var(--body);cursor:pointer}" +
    ".twTick[aria-pressed=true]{color:#032a14;background:var(--ok);border-color:var(--ok)}" +
    ".twSub{font-size:.8rem;color:var(--dim);margin-bottom:4px}" +
    ".twMine,.twModel{padding:10px 12px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);font-size:.9rem;line-height:1.5;overflow-wrap:anywhere}.twMine{white-space:pre-wrap}" +
    ".twModel{background:var(--goldsoft);border-color:var(--goldline)}.twModel ol{margin:6px 0 0;padding-left:20px}" +
    ".twSpin{display:inline-block;width:14px;height:14px;border:2px solid var(--tealline);border-top-color:var(--teal);border-radius:50%;animation:twSp .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes twSp{to{transform:rotate(360deg)}}" +
    "@media(prefers-reduced-motion:reduce){.twSpin{animation:none}}" +
    /* resolved cards are faded by the page's own stylesheet (opacity .6), which makes their small text too faint to read
       (it fails the WCAG AA contrast check). They stay faded, only less, so the "Fixed with a twin" label can be read. */
    ".mi.res{opacity:.88}" +
    ".twDone{font-size:.88rem;min-width:0}.twDone summary{cursor:pointer;min-height:44px;display:flex;align-items:center}.twDone>div{display:grid;gap:8px;padding-top:4px}";
  document.head.appendChild(css);

  function onPage() { return !!(EV.route && EV.route.name === "mistakes"); }
  function cardOf(mid) {
    if (!onPage()) return null;
    var L = document.querySelectorAll("#mList [data-mid]");
    for (var i = 0; i < L.length; i++) if (L[i].dataset.mid === mid) return L[i];
    return null;
  }
  function boxOf(mid) { var c = cardOf(mid); return c ? c.querySelector("[data-twbox]") : null; }
  function say(t) { var n = document.getElementById("twLive"); if (n) n.textContent = t; }
  function credits(n) { return n + " credit" + (n === 1 ? "" : "s"); }
  /* the cost in plain words, and the balance when the site knows it (the same source as the Knovo page) */
  function costText(n) {
    var a = null; try { a = EV.allowance ? EV.allowance() : null; } catch (e) { }
    if (a && a.unlimited) return "The owner account is not charged credits.";
    var t = "This uses " + credits(n) + " from your Knovo credits.";
    if (!a) return t;
    var extra = Number(a.topupLeft) || 0;
    if (a.blockedFor > 0) return t + " Your credits are used up for now. They refill in " + LV.fmtWait(a.blockedFor) + ".";
    if (a.left != null) {
      t += " You have " + a.left + " left" + (extra ? " (plus " + extra + " extra)" : "") + ".";
      if (a.left + extra < n) t += " That is not enough right now.";
    }
    return t;
  }
  function paintCosts() {
    if (!onPage()) return;
    Array.prototype.forEach.call(document.querySelectorAll("#view [data-twcost]"), function (e) { e.textContent = costText(Number(e.getAttribute("data-twcost")) || 1); });
  }
  function lock() { /* one Knovo request at a time: the other "make" buttons wait */
    if (!onPage()) return; var on = !!(BUSY || DRILL);
    Array.prototype.forEach.call(document.querySelectorAll('#mList [data-tw="make"],#mList [data-tw="again"]'), function (b) { b.disabled = on; });
  }
  function domId(tw) { return String(tw.id).replace(/[^a-zA-Z0-9]/g, ""); }
  function modelHTML(tw) {
    return '<div><div class="twSub">Model answer</div><div class="twModel">' + rich(tw.a) +
      (tw.steps.length ? "<ol>" + tw.steps.map(function (s) { return "<li>" + rich(s) + "</li>"; }).join("") + "</ol>" : "") + "</div></div>";
  }
  function boxHTML(m) {
    var tw = twinOf(m.id), off = BUSY || DRILL ? " disabled" : "", h = "";
    if (BUSY === m.id) {
      return '<p class="twAi"><span class="twSpin" aria-hidden="true"></span>Knovo is writing your twin question\u2026 this can take up to half a minute.</p>' + (BUSYNOTE ? '<p class="twNote">' + esc(BUSYNOTE) + "</p>" : "");
    }
    if (!tw) {
      h = '<div class="twAct"><button class="btn sm teal" type="button" data-tw="make"' + off + ">\u2726 Make a twin question (1 credit)</button></div>" +
        '<p class="small muted">Knovo writes a new question on the same idea, so you can prove you have fixed this. <span data-twcost="1">' + esc(costText(1)) + "</span></p>";
    } else if (!tw.res) {
      var id = domId(tw);
      h = '<div class="twCard"><div class="row"><span class="pill teal">\u2726 Twin question</span><span class="pill">' + tw.marks + (tw.marks === 1 ? " mark" : " marks") + "</span></div>" +
        '<p class="twAi">' + AI_LABEL + "</p>" +
        '<div class="twQ" tabindex="-1" data-twq>' + rich(tw.q) + "</div>" +
        '<div><label for="twa' + id + '">Your answer</label><textarea id="twa' + id + '" rows="4" maxlength="2000" data-twsaid placeholder="Write your answer here. For a calculation, show your working.">' + esc(tw.said || "") + "</textarea></div>" +
        '<div class="twAct"><button class="btn sm gold" type="button" data-tw="check">Check my answer</button><button class="btn sm ghost" type="button" data-tw="report">Report a bad question</button></div>' +
        '<p class="small muted">Checking is free. It looks for the key words of the model answer, and you can change any tick afterwards.</p></div>';
    } else {
      var n = tw.pts ? tw.pts.filter(Boolean).length : 0, tot = tw.check.length;
      h = '<div class="twCard"><div class="row"><span class="pill teal">\u2726 Twin question</span><span class="pill">' + tw.marks + (tw.marks === 1 ? " mark" : " marks") + "</span></div>" +
        '<p class="twAi">' + AI_LABEL + "</p>" +
        '<div class="twQ">' + rich(tw.q) + "</div>" +
        '<div class="twRes no" tabindex="-1" data-twres><b>Not there yet</b>The check found ' + n + " of " + tot + " key point" + (tot === 1 ? "" : "s") + " in your answer. This twin is now saved in your notebook as a new mistake, so you can come back to it.</div>" +
        '<div><div class="twSub">Your answer</div><div class="twMine">' + esc(tw.said || "") + "</div></div>" +
        '<div class="twNote"><b>This is a key-word check, not a person.</b> Read the model answer, then change any tick you disagree with. If you tick every key point, your old mistake is marked as fixed.</div>' +
        '<ul class="twPts" aria-label="Key points">' + tw.check.map(function (c, i) {
          var on = !!(tw.pts && tw.pts[i]);
          return '<li><button type="button" class="twTick" data-tw="tick" data-i="' + i + '" aria-pressed="' + on + '" aria-label="' + esc("Key point " + (i + 1) + ": " + (on ? "found" : "not found") + ". Press to change") + '">' + (on ? "\u2713" : "\u2717") + "</button><span>" + rich(c) + "</span></li>";
        }).join("") + "</ul>" + modelHTML(tw) +
        '<div class="twAct"><button class="btn sm teal" type="button" data-tw="again"' + off + '>\u2726 Make another twin (1 credit)</button><button class="btn sm ghost" type="button" data-tw="report">Report a bad question</button></div>' +
        '<p class="small muted">A new twin replaces this one. <span data-twcost="1">' + esc(costText(1)) + "</span></p></div>";
    }
    if (NOTE[m.id]) h += '<p class="twErr">' + esc(NOTE[m.id]) + "</p>";
    return h;
  }
  function paintBox(mid) {
    var card = cardOf(mid), m = mistake(mid); if (!card || !m || m.resolved) return;
    reopened(m);
    var box = card.querySelector("[data-twbox]");
    if (!box) { box = document.createElement("div"); box.className = "twBox"; box.setAttribute("data-twbox", ""); card.appendChild(box); }
    box.innerHTML = boxHTML(m);
  }
  /* a mistake that was fixed with a twin and then got wrong again somewhere else starts fresh */
  function reopened(m) {
    var tw = twinOf(m.id);
    if (tw && tw.res === "fixed") dropTwin(m.id);
    if (m.fixedBy === "twin") { delete m.fixedBy; delete m.fixedOn; EV.save(); }
  }
  function fixedHTML(m) {
    var tw = twinOf(m.id); if (!tw || tw.res !== "fixed") return "";
    return '<details class="twDone"><summary>See the twin you solved</summary><div><p class="twAi">' + AI_LABEL + '</p><div class="twQ">' + rich(tw.q) + "</div>" +
      '<div><div class="twSub">Your answer</div><div class="twMine">' + esc(tw.said || "") + "</div></div>" + modelHTML(tw) + "</div></details>";
  }
  function topHTML() {
    var D = DRILL, L = D ? null : drillList(DRILL_N), n = D ? D.total : L.length, waiting = store().filter(function (t) { var m = mistake(t.mid); return !t.res && m && !m.resolved; }).length;
    var label = n > 1 ? "\u2726 Twin my " + n + " oldest mistakes (" + n + " credits)" : n === 1 ? "\u2726 Twin my oldest mistake (1 credit)" : "\u2726 Twin my oldest mistakes";
    var prog = D ? (D.stop ? "Stopping after this one. The question Knovo is writing now will be kept." : "Making twin " + Math.min(D.i + 1, D.total) + " of " + D.total + "\u2026 " + D.made + " made so far.") : TOPNOTE;
    return '<h2>\u2726 Mistake twins</h2><p class="small muted">Knovo writes a fresh question of the same type as an old mistake. Get it right and the old mistake is fixed. Each twin uses 1 Knovo credit; checking your answer is free.</p>' +
      '<div class="twAct"><button class="btn teal" type="button" id="twDrill"' + (D || BUSY || !n ? " disabled" : "") + ">" + label + "</button>" +
      (D ? '<button class="btn" type="button" id="twStop"' + (D.stop ? " disabled" : "") + ">" + (D.stop ? "Stopping\u2026" : "Stop") + "</button>" : "") +
      (!D && waiting ? '<button class="btn ghost" type="button" id="twFirst">Go to my first waiting twin (' + waiting + ")</button>" : "") + "</div>" +
      '<p class="small muted">' + (n ? '<span data-twcost="' + n + '">' + esc(costText(n)) + "</span> " + (unlimited() ? "" : "Now and then Knovo's first try is too close to your old question; it then tries once more, which uses 1 more credit.") : "Every open mistake already has a twin waiting. Answer those first.") + "</p>" +
      '<p class="twProg" id="twProg">' + (prog ? (D ? '<span class="twSpin" aria-hidden="true"></span>' : "") + esc(prog) : "") + "</p>";
  }
  function paintTop() {
    var top = onPage() ? document.getElementById("twTop") : null; if (!top) return;
    var act = document.activeElement, had = act && top.contains(act) ? act.id : "";
    top.querySelector("[data-twtop]").innerHTML = topHTML();
    if (had) { /* keep the keyboard where it was: the same button, or the one that took its place */
      var ids = [had, "twStop", "twDrill", "twFirst"];
      for (var i = 0; i < ids.length; i++) { var nb = document.getElementById(ids[i]); if (nb && !nb.disabled) { nb.focus(); break; } }
    }
  }
  /* after an answer changes the list (a mistake resolved or a new one added): draw the page again and go back to the same card */
  function redraw(mid, msg) {
    if (!onPage()) return;
    EV.render();
    var card = cardOf(mid); if (!card) return;
    var t = card.querySelector("[data-twres]") || card.querySelector("[data-twfixed]") || card.querySelector('[data-tw="make"]') || card;
    if (!t.hasAttribute("tabindex") && t.tagName !== "BUTTON") t.setAttribute("tabindex", "-1");
    try { card.scrollIntoView({ block: "center" }); } catch (e) { card.scrollIntoView(); }
    try { t.focus({ preventScroll: true }); } catch (e) { }
    if (msg) say(msg);
  }
  function onListClick(e) {
    var b = e.target.closest("[data-tw]"); if (!b || b.disabled) return;
    var card = b.closest("[data-mid]"); if (!card) return;
    var mid = card.dataset.mid, act = b.getAttribute("data-tw");
    if (act === "make" || act === "again") {
      make(mid, { fresh: act === "again" }).then(function (r) {
        var box = boxOf(mid), a = document.activeElement; if (!box) return;
        if (a && a !== document.body && !box.contains(a) && a !== b) return; /* the student moved on: leave their place alone */
        var t = r.ok ? box.querySelector("[data-twq]") : box.querySelector('[data-tw="make"],[data-tw="again"]');
        if (t) try { t.focus({ preventScroll: true }); } catch (x) { }
      });
    } else if (act === "check") {
      var ta = card.querySelector("[data-twsaid]");
      if (!checkAnswer(mid, ta ? ta.value : "")) { var t2 = card.querySelector("[data-twsaid]"); if (t2) t2.focus(); }
    } else if (act === "tick") toggle(mid, Number(b.getAttribute("data-i")));
    else if (act === "report") report(mid);
  }
  function onListInput(e) { /* keep what the student has typed, so a reload does not lose it */
    var ta = e.target; if (!ta || !ta.hasAttribute || !ta.hasAttribute("data-twsaid")) return;
    var card = ta.closest("[data-mid]"), tw = card && twinOf(card.dataset.mid);
    if (tw && !tw.res) { tw.said = String(ta.value).slice(0, 2000); EV.save(); }
  }
  function decorate(el) {
    prune();
    var list = el.querySelector("#mList"), plan = el.querySelector("#plan"), open = openOnes();
    if (open.length && plan && plan.parentNode && plan.parentNode.parentNode) {
      var top = document.createElement("section"); top.className = "twTop"; top.id = "twTop"; top.setAttribute("aria-label", "Mistake twins");
      top.innerHTML = '<div data-twtop style="display:grid;gap:8px;min-width:0">' + topHTML() + '</div><p class="twSr" id="twLive" role="status" aria-live="polite"></p>';
      plan.parentNode.parentNode.insertBefore(top, plan.parentNode.nextSibling);
      top.addEventListener("click", function (e) {
        if (e.target.closest("#twDrill")) { drill(DRILL_N); return; }
        if (e.target.closest("#twStop")) { stopDrill(); return; }
        if (e.target.closest("#twFirst")) {
          var q = el.querySelector("#mList [data-twq]"); if (!q) return;
          try { q.closest("[data-mid]").scrollIntoView({ block: "start", behavior: "smooth" }); } catch (x) { }
          try { q.focus({ preventScroll: true }); } catch (x) { }
        }
      });
    }
    if (!list) return;
    Array.prototype.forEach.call(list.querySelectorAll("[data-mid]"), function (card) {
      var m = mistake(card.dataset.mid); if (!m) return;
      if (!m.resolved) { paintBox(m.id); return; }
      if (m.fixedBy !== "twin") return;
      var row = card.querySelector(".row");
      if (row) row.insertAdjacentHTML("beforeend", '<span class="pill ok" data-twfixed>Fixed with a twin \u2713' + (m.rt && EV.fmtDay ? " \u00B7 " + esc(EV.fmtDay(m.rt)) : "") + "</span>");
      var d = fixedHTML(m); if (d) card.insertAdjacentHTML("beforeend", d);
    });
    list.addEventListener("click", onListClick);
    list.addEventListener("input", onListInput);
    if (open.length && !askedCredits && !LV.lastUsage && LV.loadCredits) { /* the balance, before the first Knovo message of this visit */
      askedCredits = true;
      try { var p = LV.loadCredits(); if (p && p.then) p.then(function () { paintCosts(); }, function () { }); } catch (e) { }
    }
  }
  var base = V.mistakes;
  V.mistakes = function (el) {
    base.apply(this, arguments);
    decorate(el);
  };

  EV.twins = {
    /* make(mistakeId) -> Promise of { ok, twin } or { ok:false, code, msg }. A twin that is still waiting is returned as it is, with no Knovo call. */
    make: function (mistakeId) { return make(String(mistakeId)); },
    /* drill(n) -> Promise of { ok, made, failed, tried, stopped, halted, msg }: twins for the n oldest open mistakes (3 by default, 5 at most), one after another. */
    drill: function (n) { return drill(n); },
    stop: stopDrill,
    /* count() -> twins waiting for an answer; count(true) -> every saved twin */
    count: function (all) { return store().filter(function (t) { var m = mistake(t.mid); return all ? true : !t.res && m && !m.resolved; }).length; },
    get: function (mistakeId) { return twinOf(String(mistakeId)); },
    _: { extract: extract, read: read, similar: similar, prompt: prompt, grade: grade, forJudge: forJudge, tidy: tidy, plain: plain, drillList: drillList, check: checkAnswer }
  };
})();
