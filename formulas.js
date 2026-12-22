/* EduVerse · formulas.js: "Formula sheets" page (#formulas).
   Every subject that has a formula sheet in window.EV_FORMULAS, in one place: search every formula across all subjects,
   open a sheet, print it. The sheets themselves live in data/formulas*.js and also appear on each subject's Notes tab. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views) return;
  var esc = EV.esc, V = EV.views, Q = { q: "", open: "" };

  function levelOf(ref) { return /^olevel\//.test(ref) ? "O Level and IGCSE" : /^alevel_edx\//.test(ref) ? "Edexcel International A Level" : "Cambridge AS and A Level"; }
  function strip(h) { return String(h || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&times;/g, "×").replace(/&divide;/g, "÷").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
  function sheets() {
    var F = window.EV_FORMULAS || {}, out = [];
    Object.keys(F).forEach(function (ref) {
      var o = EV.BYREF[ref]; if (!o) return;
      var rows = 0; F[ref].forEach(function (g) { rows += g.r.length; });
      out.push({ ref: ref, o: o, level: levelOf(ref), rows: rows });
    });
    var order = { "O Level and IGCSE": 0, "Cambridge AS and A Level": 1, "Edexcel International A Level": 2 };
    out.sort(function (a, b) { return order[a.level] - order[b.level] || a.o.s.name.localeCompare(b.o.s.name); });
    return out;
  }
  function printOne(o) {
    var sub0 = o.s.name + " " + (o.s.code || ""), subC = sub0;
    EV.printSheet(o.s.name + " formula sheet", sub0, [{ h: "", html: '<div class="rich">' + EV.formulaHTML(o) + '</div><p class="psNote">In the exam, use the official formula list or data booklet you are given.</p>' }],
      { label: "Formula sheet", title: o.s.name + "\nFormula Sheet", l1: subC, l2: "Every formula for the course in one place", detail: "In the exam, use the official formula list you are given" });
  }
  function search(q) {
    q = q.toLowerCase().split(/\s+/).filter(Boolean); if (!q.length) return [];
    var F = window.EV_FORMULAS || {}, hits = [];
    Object.keys(F).forEach(function (ref) {
      var o = EV.BYREF[ref]; if (!o) return;
      F[ref].forEach(function (g) {
        if (g.h === "About this sheet") return;
        g.r.forEach(function (r) {
          var hay = (r[0] + " " + strip(r[1]) + " " + g.h + " " + o.s.name + " " + (o.s.code || "")).toLowerCase();
          if (q.every(function (w) { return hay.indexOf(w) >= 0; })) hits.push({ o: o, ref: ref, g: g.h, r: r });
        });
      });
    });
    return hits;
  }
  function paint(el) {
    var all = sheets(), q = Q.q.trim(), h = '<div class="in page"><div class="pageHead"><span class="eyebrow"><b>ƒ Quick reference</b></span><h1>Formula sheets</h1><p class="sub">Every subject that has formulae, in one place. These are EduVerse revision sheets. In the exam, use the official formula list or data booklet you are given.</p></div>' +
      '<div class="card stack"><label class="field" for="fsQ">Search every formula<input id="fsQ" type="search" autocomplete="off" placeholder="For example: elasticity, break-even, Kc, magnification" value="' + esc(Q.q) + '"></label><div id="fsOut" aria-live="polite"></div></div>';
    if (!q) {
      var lv = "";
      all.forEach(function (s) {
        if (s.level !== lv) { lv = s.level; h += '<h2 class="h2" style="margin:26px 0 10px;font-size:1.25rem">' + esc(lv) + "</h2>"; }
        var open = Q.open === s.ref;
        h += '<details class="note fsBox" data-ref="' + esc(s.ref) + '"' + (open ? " open" : "") + '><summary><span class="nn">ƒ</span><b>' + esc(s.o.s.name) + '</b> <span class="small muted">' + esc(s.o.s.code || "") + ' · ' + s.rows + ' rows</span><span class="chev" aria-hidden="true">›</span></summary><div class="nb"><div class="rich fsBody"></div>' +
          '<div class="row" style="margin-top:12px"><button class="btn sm gold" type="button" data-print="' + esc(s.ref) + '">🖨 Print this sheet</button><a class="btn sm" href="#notes-' + esc(s.o.slug) + '">Open the notes</a></div></div></details>';
      });
    }
    el.innerHTML = h + "</div>";
    function showHits() {
      var out = el.querySelector("#fsOut"), v = Q.q.trim(); if (!v) { out.innerHTML = ""; return; }
      var hits = search(v), shown = hits.slice(0, 60);
      out.innerHTML = hits.length ? '<p class="small muted">' + hits.length + " match" + (hits.length === 1 ? "" : "es") + (hits.length > shown.length ? ", showing the first " + shown.length : "") + '</p><div class="scrollx"><table class="fsTable"><tbody>' +
        shown.map(function (x) { return '<tr><th scope="row">' + x.r[0] + '<br><span class="small muted">' + esc(x.o.s.name) + " · " + esc(x.g) + "</span></th><td>" + x.r[1] + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="small muted">No formula matches that. Try a shorter word.</p>';
    }
    showHits();
    var inp = el.querySelector("#fsQ");
    inp.addEventListener("input", function () { Q.q = inp.value; var pos = inp.selectionStart; paint(el); var n = el.querySelector("#fsQ"); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } });
    [].forEach.call(el.querySelectorAll("details[data-ref]"), function (d) {
      d.addEventListener("toggle", function () {
        if (d.open) { Q.open = d.dataset.ref; var b = d.querySelector(".fsBody"); if (!b.innerHTML) b.innerHTML = EV.formulaHTML(EV.BYREF[d.dataset.ref]); }
      });
      if (d.open) d.querySelector(".fsBody").innerHTML = EV.formulaHTML(EV.BYREF[d.dataset.ref]);
    });
    if (!el.__fsClick) { el.__fsClick = 1; el.addEventListener("click", function (e) { var b = e.target.closest("[data-print]"); if (b) printOne(EV.BYREF[b.dataset.print]); }); }
  }
  V.formulas = function (el) { paint(el); };
  if (EV.backnav && EV.backnav.parent) EV.backnav.parent("formulas", function () { return "#dashboard"; });
  EV.formulaSheets = sheets;
})();
