/* EduVerse — tools for paper-by-paper notes (A Level and Edexcel IAL).
   Each notes file adds to window.EV_PAPER_NOTES[<subject ref>] a list of papers:
     { g: "P1 · WMA11", n: "Pure Mathematics 1", s: [ { t: "Section title", b: "<html>" }, … ] }
   The Notes tab shows one heading per paper, with the sections under it.
   Diagrams are drawn here as small inline pictures, so they need no image files. */
(function () {
  var N = window.EVN = {};
  window.EV_PAPER_NOTES = window.EV_PAPER_NOTES || {};
  /* Pictures share one page, so their arrow heads need their own names: two with the same id would both point at the
     first, and an arrow head inside a closed section does not draw at all. */
  var pic = 0;
  function ownIds(papers) {
    papers.forEach(function (g) { (g.s || []).forEach(function (x) {
      if (String(x.b).indexOf('url(#') < 0) return;
      x.b = x.b.replace(/<svg[\s\S]*?<\/svg>/g, function (svg) {
        var ids = (svg.match(/\sid="[^"]+"/g) || []).map(function (m) { return m.slice(5, -1); }), tail = '-p' + (++pic);
        ids.forEach(function (id) { svg = svg.split('id="' + id + '"').join('id="' + id + tail + '"').split('url(#' + id + ')').join('url(#' + id + tail + ')'); });
        return svg;
      });
    }); });
    return papers;
  }
  N.add = function (ref, papers) { window.EV_PAPER_NOTES[ref] = ownIds(papers); };
  /* big subjects are written in numbered part files; the parts are joined in order and replace any earlier notes */
  var PARTS = {};
  N.part = function (ref, i, papers) { var p = PARTS[ref] = PARTS[ref] || []; p[i] = ownIds(papers); window.EV_PAPER_NOTES[ref] = [].concat.apply([], p.filter(Boolean)); };
  /* a stacked fraction */
  N.f = function (a, b) { return '<span class="frc"><i>' + a + '</i><i>' + b + '</i></span>'; };
  /* drawing pieces: c = "" (white line), "g" (gold), "d" (dim), "b" (blue); add " dash" for a dashed line */
  N.L = function (x1, y1, x2, y2, c) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (c || '') + '"/>'; };
  N.P = function (d, c) { return '<path d="' + d + '" class="' + (c || '') + '"/>'; };
  N.C = function (x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + (c || '') + '"/>'; };
  N.R = function (x, y, w, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="' + (c || '') + '"/>'; };
  N.D = function (x, y, c) { return '<circle cx="' + x + '" cy="' + y + '" r="3.2" class="dot ' + (c || '') + '"/>'; };
  N.T = function (x, y, s, a, c) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (a || 'start') + '" class="' + (c || '') + '">' + s + '</text>'; };
  /* an arrow from (x1,y1) to (x2,y2) */
  N.A = function (x1, y1, x2, y2, c) {
    var a = Math.atan2(y2 - y1, x2 - x1), s = 7, p = function (t) { return (x2 - s * Math.cos(a + t)).toFixed(1) + ',' + (y2 - s * Math.sin(a + t)).toFixed(1); };
    return N.L(x1, y1, x2, y2, c) + '<polygon points="' + x2 + ',' + y2 + ' ' + p(0.4) + ' ' + p(-0.4) + '" class="head ' + (c || '') + '"/>';
  };
  /* x and y axes meeting at (ox,oy) */
  N.AX = function (ox, oy, x0, x1, y0, y1, xl, yl) {
    return N.A(x0, oy, x1, oy, 'd') + N.A(ox, y1, ox, y0, 'd') + N.T(x1 - 2, oy + 16, xl || 'x', 'end', 'sm') + N.T(ox + 7, y0 + 10, yl || 'y', 'start', 'sm');
  };
  /* a curve y = fn(x) drawn between x = a and x = b. sx, sy = pixels per unit; (ox,oy) = where the origin sits */
  N.plot = function (fn, a, b, ox, oy, sx, sy, c, steps) {
    var d = '', n = steps || 60, i, x, y, pen = false;
    for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; y = fn(x); if (!isFinite(y) || Math.abs(y) > 1e4) { pen = false; continue; } d += (pen ? 'L' : 'M') + (ox + x * sx).toFixed(1) + ' ' + (oy - y * sy).toFixed(1); pen = true; }
    return N.P(d, c);
  };
  N.fig = function (w, h, inner, cap) {
    return '<figure class="fig"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + String(cap).replace(/<[^>]+>/g, '').replace(/"/g, '') + '">' + inner + '</svg><figcaption>' + cap + '</figcaption></figure>';
  };
  /* small boxes used in every section */
  N.ex = function (html) { return '<div class="nbx ex"><b>Worked example</b>' + html + '</div>'; };
  N.tip = function (html) { return '<div class="nbx tip"><b>Exam tip</b>' + html + '</div>'; };
  N.trap = function (html) { return '<div class="nbx trap"><b>Common mistake</b>' + html + '</div>'; };
})();
