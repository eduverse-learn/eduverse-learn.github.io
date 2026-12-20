/* EduVerse · kitdata.js: opens the Exam Kit data that travels INSIDE each paid revision-book PDF.
   Each book PDF carries one attachment, "eduverse-kit.json" (deflated), made by attach_kit.py. Because it is inside the
   book, it is protected by exactly the same permission as the book: the site fetches the book through the Papers function
   (EVLive.paidBlob) and reads the attachment out of the bytes. Nothing extra is public.

   EV.kit.all()          -> every revision book: { key, title, code, level, folder, file, pages, path (when owned), owned }
   EV.kit.books()        -> only the books this account can open
   EV.kit.get(key)       -> one entry (or null)
   EV.kit.load(key)      -> Promise of the kit data { v, id, decoded, power, recall, mock, system, meta } (cached in memory)
                            errors have e.code: auth | refused | missing | network | format | browser
   EV.kit.err(e)         -> a plain-English sentence for an error
   EV.kit.clean(str)     -> safe HTML: keeps only <b> <i> <sup> <sub> <br>, escapes everything else (the kit text uses only these)
   EV.kit.prog(key)      -> the student's saved progress object for that book (EV.ST.kit[key]); call EV.save() after changing it
   The shape of every data file is the one checked by /tmp kit tools (validate.py): see HANDOFF.md, "Exam Kit data". */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV) return;
  var ST = EV.ST, cache = {}, pend = {};

  function packs() { return window.EV_STUDY_PACKS || []; }
  function level(p) { return p.key === "alevel" ? "A Level" : "O Level / IGCSE"; }
  function pathFor(p, it) {
    if (!ST.profile) return "";
    var own = "paid/" + p.folder + "/" + it.f; if (LV.canOpenPaid(own)) return own;
    for (var a = 0; a < (p.also || []).length; a++) { var alt = "paid/" + p.also[a] + "/" + it.f; if (LV.canOpenPaid(alt)) return alt; }
    return "";
  }
  function all() {
    var out = [], seen = {};
    packs().forEach(function (p) {
      p.items.forEach(function (it) {
        var key = String(it.f).replace(/^EduVerse_|\.pdf$/g, ""), path = pathFor(p, it), prev = seen[key];
        if (prev) { if (!prev.path && path) { prev.path = path; prev.owned = true; } return; }
        var e = { key: key, title: it.t, code: it.c || "", level: level(p), folder: p.folder, file: it.f, pages: it.p || 0, path: path, owned: !!path };
        seen[key] = e; out.push(e);
      });
    });
    return out;
  }
  function get(key) { return all().filter(function (b) { return b.key === key; })[0] || null; }

  /* ---- reading the attachment out of the PDF bytes ---- */
  function find(u8, str, from) {
    var n = str.length, c0 = str.charCodeAt(0);
    for (var i = from || 0, L = u8.length - n; i <= L; i++) {
      if (u8[i] !== c0) continue; var j = 1; while (j < n && u8[i + j] === str.charCodeAt(j)) j++; if (j === n) return i;
    }
    return -1;
  }
  function ascii(u8, a, b) { var s = ""; for (var i = a; i < b; i++) s += String.fromCharCode(u8[i]); return s; }
  function extract(buf) {
    var u8 = new Uint8Array(buf), at = find(u8, "/EmbeddedFile", 0);
    if (at < 0) { var e = new Error("This book has no interactive kit."); e.code = "format"; throw e; }
    var dictStart = at, k; for (k = at; k > Math.max(0, at - 400); k--) if (u8[k] === 60 && u8[k - 1] === 60) { dictStart = k - 1; break; }
    var sIdx = find(u8, "stream", at); if (sIdx < 0) { var e2 = new Error("The kit data could not be read."); e2.code = "format"; throw e2; }
    var head = ascii(u8, dictStart, sIdx), m = /\/Length\s+(\d+)/.exec(head);
    if (!m) { var e3 = new Error("The kit data could not be read."); e3.code = "format"; throw e3; }
    var start = sIdx + 6; if (u8[start] === 13) start++; if (u8[start] === 10) start++;
    return u8.subarray(start, start + Number(m[1]));
  }
  function inflate(bytes) {
    if (typeof DecompressionStream === "undefined") { var e = new Error("Please update your browser to open the interactive kit."); e.code = "browser"; return Promise.reject(e); }
    var ds = new DecompressionStream("deflate"), w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Response(ds.readable).text();
  }
  function parse(blob) {
    return blob.arrayBuffer().then(function (buf) { return inflate(extract(buf)); }).then(function (txt) {
      var d; try { d = JSON.parse(txt); } catch (x) { var e = new Error("The kit data could not be read."); e.code = "format"; throw e; }
      if (!d || !d.mock || !d.recall) { var e2 = new Error("The kit data could not be read."); e2.code = "format"; throw e2; }
      return d;
    });
  }
  function load(key) {
    if (cache[key]) return Promise.resolve(cache[key]);
    if (pend[key]) return pend[key];
    var b = get(key);
    if (!b || !b.path) { var e = new Error("This book is not on your account."); e.code = "refused"; return Promise.reject(e); }
    var pr = LV.paidBlob(b.path).then(parse).then(function (d) { cache[key] = d; delete pend[key]; return d; }, function (er) { delete pend[key]; throw er; });
    pend[key] = pr; return pr;
  }
  function err(e) {
    var c = e && e.code;
    return c === "auth" ? "Please sign in again to open your kit." : c === "refused" ? "This kit is not on your account." : c === "missing" ? "This kit could not be found. It may not have been added yet." :
      c === "network" ? "Could not reach EduVerse. Check your internet and try again." : (e && e.message) || "Something went wrong opening the kit.";
  }
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function clean(s) {
    s = String(s == null ? "" : s).replace(/&(lt|gt|amp|quot|#39);/g, function (m, t) { return t === "lt" ? "<" : t === "gt" ? ">" : t === "amp" ? "&" : t === "quot" ? '"' : "'"; }); /* the kit text writes a few symbols as entities: show them as the symbol, safely */
    return s.replace(/<(\/?)(b|i|sup|sub)>/gi, "\u0001$1$2\u0002").replace(/<br\s*\/?>/gi, "\u0001br\u0002")
      .replace(/[&<>"']/g, function (c) { return ESC[c]; }).replace(/\u0001(\/?)(b|i|sup|sub|br)\u0002/g, function (_, sl, t) { return t === "br" ? "<br>" : "<" + sl + t + ">"; });
  }
  function prog(key) { ST.kit = ST.kit || {}; return ST.kit[key] || (ST.kit[key] = { cards: {}, gaps: {}, mocks: [], seen: {} }); }

  EV.kit = { all: all, books: function () { return all().filter(function (b) { return b.owned; }); }, get: get, load: load, err: err, clean: clean, prog: prog, _extract: extract, _parse: parse };
})();
