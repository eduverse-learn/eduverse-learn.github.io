/* EduVerse · grade.js: a fair, free (no Knovo credits) check of a short answer against a model answer.
   EV.judge(said, model) looks for the key words of the model answer in what the student said or typed, allowing
   simple word endings and small spelling slips (a speech recogniser often changes a letter or two).
   Returns { ratio 0..1, verdict: 'good' | 'part' | 'miss', hit: [...], missing: [...] }.
   It cannot understand meaning; it checks that the important words are there. Used by the Talk quiz and Squad challenges. */
(function () {
  "use strict";
  var EV = window.EV = window.EV || {};
  var STOP = {};
  ("a an the and or but if then so of to in on at by for from with without into onto over under about as is are was were be been being am do does did done have has had having it its this that these those there here " +
   "which who whom whose what when where why how not no nor than too very can could should would will shall may might must also just only each every any all some such other another both either neither " +
   "their them they he she him her his hers you your yours we our ours i me my mine one two three four five six seven eight nine ten used use using called known state give name describe explain define " +
   "because while during after before between through per via etc eg ie").split(" ").forEach(function (w) { STOP[w] = 1; });
  function stem(w) {
    if (/^\d/.test(w)) return w;
    w = w.replace(/'s$/, "");
    if (w.length > 5) w = w.replace(/(ations|ation|ings|ing|ments|ment|ness|ities|ity|ially|ally|edly|ly|ies|ied|ed|es|s)$/, function (m) { return m === "ies" || m === "ied" ? "y" : ""; });
    else if (w.length > 3) w = w.replace(/(es|s)$/, "");
    return w;
  }
  function clean(t) {
    return String(t == null ? "" : t).toLowerCase()
      .replace(/<[^>]+>/g, " ").replace(/[\u2212\u2013\u2014]/g, "-").replace(/\u00b0/g, " degrees ")
      .replace(/(\d),(\d{3})/g, "$1$2").replace(/%/g, " percent ").replace(/\+/g, " plus ")
      .replace(/[^a-z0-9.\-\s']/g, " ").replace(/(^|\s)[.\-']+|[.\-']+(\s|$)/g, " ").replace(/\s+/g, " ").trim();
  }
  var NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function tokens(t) {
    return clean(t).split(" ").filter(Boolean).map(function (w) { return Object.prototype.hasOwnProperty.call(NUM, w) ? String(NUM[w]) : w; });
  }
  function keys(model) {
    var seen = {}, out = [];
    tokens(model).forEach(function (w) {
      if (STOP[w] && !/^\d/.test(w)) return;
      if (!/\d/.test(w) && w.length < 3) return;
      var s = stem(w); if (!s || seen[s]) return; seen[s] = 1; out.push({ w: w, s: s });
    });
    return out;
  }
  function lev1(a, b) {
    if (a === b) return true; var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
    var i = 0, j = 0, d = 0;
    while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
    return d + (la - i) + (lb - j) <= 1;
  }
  EV.judge = function (said, model) {
    var K = keys(model), S = tokens(said), have = {}, i;
    S.forEach(function (w) { have[stem(w)] = 1; });
    var sv = Object.keys(have);
    var hit = [], missing = [];
    K.forEach(function (k) {
      var ok = !!have[k.s];
      if (!ok && k.s.length >= 5) for (i = 0; i < sv.length && !ok; i++) if (sv[i].length >= 5 && lev1(sv[i], k.s)) ok = true;
      (ok ? hit : missing).push(k.w);
    });
    var need = Math.max(1, Math.min(K.length, 8)), got = Math.min(hit.length, need);
    var ratio = K.length ? got / need : 0;
    if (!S.length) ratio = 0;
    /* longer model answers: the student cannot say everything, so the longest words matter most */
    return { ratio: ratio, verdict: ratio >= 0.6 ? "good" : ratio >= 0.34 ? "part" : "miss", hit: hit, missing: missing.sort(function (a, b) { return b.length - a.length; }), keys: K.length };
  };
  /* the first sentence or two of a model answer, short enough to say aloud */
  EV.shortAnswer = function (a, maxWords) {
    var t = String(a || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), max = maxWords || 38;
    var parts = t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [t], out = "", i;
    for (i = 0; i < parts.length; i++) { var nxt = (out ? out + " " : "") + parts[i].trim(); if (out && nxt.split(" ").length > max) break; out = nxt; if (out.split(" ").length >= max) break; }
    var w = out.split(" "); if (w.length > max + 8) out = w.slice(0, max).join(" ") + "…";
    return out;
  };
})();
