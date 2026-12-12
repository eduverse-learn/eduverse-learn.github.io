/* EduVerse Labs kit: the bench every science experiment is built on.
   An experiment file calls EVLab.add({ id, title, aim, theory, apparatus, method, safety, setup(bench) }).
   The bench gives it a drawing stage, controls, a results table, graphs, a stopwatch and examiner questions,
   so every experiment looks and behaves the same. See labs/README.md for the full list of bench functions. */
(function () {
"use strict";
var EV = window.EV; if (!EV) return;
var esc = EV.esc;
var L = window.EVLab = window.EVLab || {};

/* ---------- colours used on every stage (the site is dark only) ---------- */
var COL = L.COL = {
  ink: '#eceee8', dim: '#8b939c', faint: '#5d656e', rim: 'rgba(255,255,255,.18)', bg: '#07090c',
  gold: '#f0b429', teal: '#2fe0cd', ok: '#5ee39a', bad: '#ff6b6b', blue: '#59a8ff', violet: '#b58cff', pink: '#ff8fc7',
  glass: 'rgba(200,228,255,.6)', water: 'rgba(90,170,255,.32)', metal: '#9aa4b0', dark: '#2a313b', wood: '#8a6a45', flame: '#59a8ff',
  series: ['#f0b429', '#2fe0cd', '#b58cff', '#ff8fc7', '#59a8ff', '#5ee39a']
};

/* ---------- small maths helpers ---------- */
function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function nice(max) { if (!(max > 0)) return 1; var e = Math.pow(10, Math.floor(Math.log10(max))), f = max / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
function fmt(v, dp) { if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return ''; return typeof v === 'number' ? v.toFixed(dp == null ? 2 : dp) : String(v); }
function sig(v, n) { if (!isFinite(v) || v === 0) return String(v); return String(parseFloat(v.toPrecision(n || 3))); }
L.fmt = fmt; L.sig = sig;
function linfit(pts, origin) {
  var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
  if (n < 2) return null;
  pts.forEach(function (p) { sx += p.x; sy += p.y; sxx += p.x * p.x; sxy += p.x * p.y; });
  var m, c;
  if (origin) { if (!sxx) return null; m = sxy / sxx; c = 0; }
  else { var d = n * sxx - sx * sx; if (Math.abs(d) < 1e-12) return null; m = (n * sxy - sx * sy) / d; c = (sy - m * sx) / n; }
  return { m: m, c: c, n: n };
}
L.linfit = linfit;

/* ---------- graph plotter (also used by the own-practical workspace) ----------
   series: [{ name, pts:[{x,y}] }]   opts: { xLabel, yLabel, fit:'linear'|'origin'|'smooth'|'none', zeroX, zeroY }
   returns one fit per series (null when there is none) */
L.plot = function (canvas, series, opts) {
  opts = opts || {};
  var W = 560, H = 300, g = canvas.getContext('2d'); canvas.width = W * 2; canvas.height = H * 2; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
  var m = { l: 58, r: 16, t: 14, b: 44 }, pw = W - m.l - m.r, ph = H - m.t - m.b, all = [];
  series.forEach(function (s) { s.pts.forEach(function (p) { if (isFinite(p.x) && isFinite(p.y)) all.push(p); }); });
  var xs = all.map(function (p) { return p.x; }), ys = all.map(function (p) { return p.y; });
  function range(v, zero) {
    if (!v.length) return [0, 1];
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    if (zero !== false && lo >= 0) lo = 0;
    if (hi === lo) { hi = lo + (Math.abs(lo) || 1); }
    var step = nice((hi - lo) / 5); lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step; if (hi === lo) hi = lo + step;
    return [lo, hi, step];
  }
  var rx = range(xs, opts.zeroX), ry = range(ys, opts.zeroY);
  function X(v) { return m.l + (v - rx[0]) / (rx[1] - rx[0]) * pw; } function Y(v) { return m.t + ph - (v - ry[0]) / (ry[1] - ry[0]) * ph; }
  function tick(v, step) { var d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); if (step / Math.pow(10, -d) % 1) d++; return v.toFixed(Math.min(d, 4)); }
  g.font = '11px Inter, sans-serif'; g.lineWidth = 1;
  var v, i;
  for (i = 0, v = ry[0]; v <= ry[1] + 1e-9; v += ry[2] || (ry[1] - ry[0]), i++) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(m.l, Y(v)); g.lineTo(m.l + pw, Y(v)); g.stroke(); g.fillStyle = COL.dim; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(tick(v, ry[2] || 1), m.l - 8, Y(v)); if (i > 40) break; }
  for (i = 0, v = rx[0]; v <= rx[1] + 1e-9; v += rx[2] || (rx[1] - rx[0]), i++) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(X(v), m.t); g.lineTo(X(v), m.t + ph); g.stroke(); g.fillStyle = COL.dim; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(tick(v, rx[2] || 1), X(v), m.t + ph + 7); if (i > 40) break; }
  g.strokeStyle = COL.rim; g.strokeRect(m.l, m.t, pw, ph);
  g.fillStyle = COL.ink; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(opts.xLabel || 'x', m.l + pw / 2, H - 4);
  g.save(); g.translate(14, m.t + ph / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(opts.yLabel || 'y', 0, 0); g.restore();
  var fits = [];
  g.save(); g.beginPath(); g.rect(m.l, m.t, pw, ph); g.clip();
  series.forEach(function (s, k) {
    var col = COL.series[k % COL.series.length], pts = s.pts.filter(function (p) { return isFinite(p.x) && isFinite(p.y); }).slice().sort(function (a, b) { return a.x - b.x; }), fit = null;
    var kinds = {}; pts.forEach(function (p) { kinds[p.x.toFixed(6)] = 1; });
    if ((opts.fit === 'linear' || opts.fit === 'origin') && Object.keys(kinds).length >= (opts.fit === 'origin' ? 2 : 3)) {
      fit = linfit(pts, opts.fit === 'origin');
      if (fit) { g.strokeStyle = series.length > 1 ? col : COL.teal; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(rx[0]), Y(fit.m * rx[0] + fit.c)); g.lineTo(X(rx[1]), Y(fit.m * rx[1] + fit.c)); g.stroke(); }
    } else if (opts.fit === 'smooth' && pts.length >= 2) {
      g.strokeStyle = series.length > 1 ? col : COL.teal; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(pts[0].x), Y(pts[0].y));
      /* monotone cubic through the points (averaging repeats at the same x), so the curve never wiggles between readings */
      var u = []; pts.forEach(function (p) { var l = u[u.length - 1]; if (l && Math.abs(l.x - p.x) < 1e-9) { l.s += p.y; l.n++; l.y = l.s / l.n; } else u.push({ x: p.x, y: p.y, s: p.y, n: 1 }); });
      g.beginPath(); g.moveTo(X(u[0].x), Y(u[0].y));
      if (u.length === 2) g.lineTo(X(u[1].x), Y(u[1].y));
      else if (u.length > 2) {
        var d = [], mm = [], j;
        for (j = 0; j < u.length - 1; j++) d.push((u[j + 1].y - u[j].y) / (u[j + 1].x - u[j].x));
        mm.push(d[0]); for (j = 1; j < u.length - 1; j++) mm.push(d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2); mm.push(d[d.length - 1]);
        for (j = 0; j < d.length; j++) { if (d[j] === 0) { mm[j] = 0; mm[j + 1] = 0; } else { var aa = mm[j] / d[j], bb = mm[j + 1] / d[j], q = aa * aa + bb * bb; if (q > 9) { var tt = 3 / Math.sqrt(q); mm[j] = tt * aa * d[j]; mm[j + 1] = tt * bb * d[j]; } } }
        for (j = 0; j < u.length - 1; j++) { var hx = (u[j + 1].x - u[j].x) / 3; g.bezierCurveTo(X(u[j].x + hx), Y(u[j].y + mm[j] * hx), X(u[j + 1].x - hx), Y(u[j + 1].y - mm[j + 1] * hx), X(u[j + 1].x), Y(u[j + 1].y)); }
      }
      g.stroke();
    }
    fits.push(fit);
    pts.forEach(function (p) { g.fillStyle = col; g.beginPath(); g.arc(X(p.x), Y(p.y), 4, 0, 6.2832); g.fill(); });
  });
  g.restore();
  if (series.length > 1) { var lx = m.l + 8, ly = m.t + 8; series.forEach(function (s, k) { g.fillStyle = COL.series[k % COL.series.length]; g.fillRect(lx, ly, 10, 10); g.fillStyle = COL.ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(String(s.name), lx + 15, ly + 5); ly += 16; }); }
  if (!all.length) { g.fillStyle = COL.dim; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Your points appear here as you take readings.', m.l + pw / 2, m.t + ph / 2); }
  return fits;
};

/* ---------- apparatus drawing helpers: every function takes the canvas context first ---------- */
var A = L.art = {};
var METAL = [[0, '#3a444d'], [.22, '#e3e9ee'], [.45, '#9aa6b1'], [.75, '#5c6873'], [1, '#2a323a']];
/* light and shade helpers: every stage is lit from the top left */
A.grad = function (g, x0, y0, x1, y1, stops) { var z = g.createLinearGradient(x0, y0, x1, y1), i; for (i = 0; i < stops.length; i++) z.addColorStop(stops[i][0], stops[i][1]); return z; };
A.metal = function (g, x0, y0, x1, y1) { return A.grad(g, x0, y0, x1, y1, METAL); };
/* a soft elliptical shadow on the bench under an object */
A.shadow = function (g, cx, cy, rx, ry, alpha) { if (!(rx > 0) || !(ry > 0)) return; var z = g.createRadialGradient(0, 0, 1, 0, 0, rx); z.addColorStop(0, 'rgba(0,0,0,' + (alpha || .35) + ')'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = z; g.beginPath(); g.arc(0, 0, rx, 0, 6.2832); g.fill(); g.restore(); };
/* the bright vertical reflection on glassware */
A.glint = function (g, x, y, w, h) { if (!(h > 0)) return; g.save(); g.fillStyle = A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.34)'], [1, 'rgba(255,255,255,.04)']]); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, w / 2); else g.rect(x, y, w, h); g.fill(); g.restore(); };
/* a thick insulated wire through the points, with a shadow and a highlight; curved:true bends it smoothly */
A.wire = function (g, pts, color, w, curved) { function path(dy) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + dy); var i; if (curved && pts.length > 2) { for (i = 1; i < pts.length - 1; i++) { var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; if (i === pts.length - 2) g.quadraticCurveTo(pts[i][0], pts[i][1] + dy, pts[i + 1][0], pts[i + 1][1] + dy); else g.quadraticCurveTo(pts[i][0], pts[i][1] + dy, mx, my + dy); } } else for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1] + dy); } w = w || 4; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = w + 2; path(2); g.stroke(); g.strokeStyle = color || '#c0392b'; g.lineWidth = w; path(0); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; path(-w / 4); g.stroke(); g.restore(); };
/* bench-top electrical parts, for circuits laid out as real apparatus instead of symbols */
/* a 4 mm binding post seen from the front */
A.post = function (g, x, y, color) { g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + 1.5, y + 3, 6, 2.6, 0, 0, 6.2832); g.fill(); g.fillStyle = A.grad(g, x - 5, 0, x + 5, 0, [[0, '#7a5a16'], [.3, '#f3d27a'], [1, '#6a4a10']]); g.fillRect(x - 3, y - 2, 6, 5); var c = color || '#c0392b'; g.fillStyle = c; g.beginPath(); if (g.roundRect) g.roundRect(x - 5.5, y - 9, 11, 8, 2); else g.rect(x - 5.5, y - 9, 11, 8); g.fill(); g.fillStyle = A.grad(g, x - 5.5, 0, x + 5.5, 0, [[0, 'rgba(255,255,255,.35)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.35)']]); g.fill(); g.restore(); };
/* a low-voltage power supply: returns the positions of its + and - posts. o: { label, value, on } */
A.supply = function (g, x, y, w, h, o) { o = o || {}; A.shadow(g, x + w / 2 + 10, y + h + 3, w * .62, 7, .4); A.box3(g, x, y, w, h, { d: 12, color: '#34404a' }); A.rect(g, x + 8, y + 9, w - 16, 22, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 13px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = COL.teal; g.shadowBlur = 6; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.value == null ? '' : String(o.value), x + w / 2, y + 20.5); g.restore(); A.label(g, o.label || 'd.c. supply', x + w / 2, y + h - 22, { align: 'center', size: 9, color: '#c3ccd3' }); A.circle(g, x + 14, y + h - 10, 3, o.on === false ? '#3a2a2a' : '#5ee39a'); var pl = [x + w - 16, y + h - 6], mi = [x + w - 38, y + h - 6]; A.post(g, pl[0], pl[1], '#c0392b'); A.post(g, mi[0], mi[1], '#20252b'); return { plus: [pl[0], pl[1] - 6], minus: [mi[0], mi[1] - 6] }; };
/* a small base board that components are mounted on */
A.board = function (g, x, y, w, h, color) { A.shadow(g, x + w / 2 + 6, y + h + 3, w * .58, 5, .35); A.box3(g, x, y, w, h, { d: 10, color: color || '#27402f' }); };
/* an electrolytic capacitor standing on its end. o: { color, charge 0..1 } */
A.can = function (g, x, y, w, h, o) { o = o || {}; var c = o.color || '#2b4f8a'; g.save(); if (o.charge > 0) { var gl = g.createRadialGradient(x, y + h / 2, 4, x, y + h / 2, w * 1.8); gl.addColorStop(0, 'rgba(240,180,41,' + (.28 * o.charge) + ')'); gl.addColorStop(1, 'rgba(240,180,41,0)'); g.fillStyle = gl; g.fillRect(x - w * 2, y - w, w * 4, h + w * 2); } g.fillStyle = c; g.fillRect(x - w / 2, y, w, h); g.fillStyle = A.grad(g, x - w / 2, 0, x + w / 2, 0, [[0, 'rgba(0,0,0,.45)'], [.25, 'rgba(255,255,255,.35)'], [.5, 'rgba(255,255,255,.05)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(x - w / 2, y, w, h); g.fillStyle = 'rgba(235,240,245,.85)'; g.fillRect(x + w * .18, y + 3, w * .2, h - 6); g.fillStyle = '#0d1117'; g.font = '700 9px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (var i = 0; i < 3; i++) g.fillText('−', x + w * .28, y + h * (.25 + i * .25)); g.fillStyle = '#aeb9c2'; g.beginPath(); g.ellipse(x, y, w / 2, w * .16, 0, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + h, w / 2, w * .16, 0, 0, Math.PI); g.fill(); g.restore(); };
/* a ball with a highlight (bob, ball bearing, bung) */
A.ball = function (g, x, y, r, color) { var z = g.createRadialGradient(x - r * .35, y - r * .4, r * .08, x, y, r * 1.1); z.addColorStop(0, '#ffffff'); z.addColorStop(.25, color || '#c9d2d9'); z.addColorStop(1, 'rgba(10,12,16,.92)'); A.circle(g, x, y, r, color || '#c9d2d9'); A.circle(g, x, y, r, z, 'rgba(255,255,255,.2)'); };
/* a box with a top face and a lit front, for supplies, meters and blocks: d is the depth of the top face */
A.box3 = function (g, x, y, w, h, o) { o = o || {}; var d = o.d == null ? 8 : o.d, c = o.color || '#3b4650'; g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 5, y + 6, w, h); g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y - d); g.lineTo(x + w + d, y - d); g.lineTo(x + w, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + d, y - d); g.lineTo(x + w + d, y + h - d); g.lineTo(x + w, y + h); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.restore(); A.rect(g, x, y, w, h, c, null, 2); A.rect(g, x, y, w, h, A.grad(g, x, y, x + w, y + h, [[0, 'rgba(255,255,255,.18)'], [.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.28)']]), 'rgba(255,255,255,.2)', 2); };
A.label = function (g, text, x, y, o) { o = o || {}; g.save(); g.font = (o.bold ? '600 ' : '') + (o.size || 12) + 'px Inter, sans-serif'; g.fillStyle = o.color || COL.dim; g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle'; String(text).split('\n').forEach(function (t, i) { g.fillText(t, x, y + i * ((o.size || 12) + 3)); }); g.restore(); };
A.line = function (g, pts, color, w, dash) { g.save(); g.strokeStyle = color || COL.ink; g.lineWidth = w || 1.4; if (dash) g.setLineDash(dash); g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); g.restore(); };
A.arrow = function (g, x1, y1, x2, y2, color, w) { var a = Math.atan2(y2 - y1, x2 - x1), c = color || COL.dim; A.line(g, [[x1, y1], [x2, y2]], c, w || 1.4); g.save(); g.fillStyle = c; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 8 * Math.cos(a - .4), y2 - 8 * Math.sin(a - .4)); g.lineTo(x2 - 8 * Math.cos(a + .4), y2 - 8 * Math.sin(a + .4)); g.closePath(); g.fill(); g.restore(); };
/* a label joined to a point on the apparatus by a thin leader line */
A.leader = function (g, text, tx, ty, px, py, o) { A.line(g, [[tx, ty], [px, py]], COL.faint, 1); A.label(g, text, tx + (tx >= px ? 4 : -4), ty, Object.assign({ align: tx >= px ? 'left' : 'right' }, o || {})); };
A.rect = function (g, x, y, w, h, fill, stroke, r) { g.save(); g.beginPath(); if (r && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.4; g.stroke(); } g.restore(); };
A.circle = function (g, x, y, r, fill, stroke) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.4; g.stroke(); } g.restore(); };
/* glassware. x,y is the top-left corner; level is 0 to 1; liquid is a CSS colour */
A.beaker = function (g, x, y, w, h, o) { o = o || {}; A.shadow(g, x + w / 2 + 6, y + h + 2, w * .62, 5, .3); A.rect(g, x, y + 2, w, h - 2, 'rgba(200,228,255,.045)', null, 5); if (o.level > 0) { var lh = (h - 6) * Math.min(1, o.level), ly = y + h - lh; A.rect(g, x + 2, ly, w - 4, lh - 1, o.liquid || COL.water); A.rect(g, x + 2, ly, w - 4, lh - 1, A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.10)'], [.35, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']])); g.save(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(x + w / 2, ly, w / 2 - 2, Math.min(3.5, w * .06), 0, 0, 6.2832); g.fill(); g.restore(); } g.save(); g.strokeStyle = COL.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + 3); g.lineTo(x, y + h - 5); g.quadraticCurveTo(x, y + h, x + 5, y + h); g.lineTo(x + w - 5, y + h); g.quadraticCurveTo(x + w, y + h, x + w, y + h - 5); g.lineTo(x + w, y); g.stroke(); g.restore(); A.glint(g, x + 4, y + 6, Math.max(3, w * .09), h - 14); if (o.label) A.label(g, o.label, x + w / 2, y + h + 12, { align: 'center' }); };
A.tube = function (g, x, y, w, h, o) { o = o || {}; var r = w / 2; g.save(); g.fillStyle = 'rgba(200,228,255,.045)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h - r); g.arc(x + r, y + h - r, r, Math.PI, 0, true); g.lineTo(x + w, y); g.closePath(); g.fill(); if (o.level > 0) { var top = y + h - (h - 4) * Math.min(1, o.level); g.fillStyle = o.liquid || COL.water; g.beginPath(); g.moveTo(x + 2, top); g.lineTo(x + 2, y + h - r); g.arc(x + r, y + h - r, r - 2, Math.PI, 0, true); g.lineTo(x + w - 2, top); g.closePath(); g.fill(); g.fillStyle = A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.10)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']]); g.fill(); if (o.ppt) { g.fillStyle = o.ppt; g.beginPath(); g.moveTo(x + 2, y + h - r - 6); g.lineTo(x + 2, y + h - r); g.arc(x + r, y + h - r, r - 2, Math.PI, 0, true); g.lineTo(x + w - 2, y + h - r - 6); g.closePath(); g.fill(); } g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(x + r, top, r - 2, Math.min(2.5, r * .3), 0, 0, 6.2832); g.fill(); } g.strokeStyle = COL.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h - r); g.arc(x + r, y + h - r, r, Math.PI, 0, true); g.lineTo(x + w, y); g.stroke(); g.restore(); A.glint(g, x + 2.5, y + 4, Math.max(2, w * .14), h - r - 6); if (o.label) A.label(g, o.label, x + r, y + h + 12, { align: 'center' }); };
A.flask = function (g, x, y, w, h, o) { o = o || {}; var nw = w * .28, nx = x + (w - nw) / 2, nh = h * .38; A.shadow(g, x + w / 2 + 6, y + h + 2, w * .6, 5, .3); g.save(); g.fillStyle = 'rgba(200,228,255,.045)'; g.beginPath(); g.moveTo(nx, y); g.lineTo(nx, y + nh); g.lineTo(x, y + h - 4); g.lineTo(x + w, y + h - 4); g.lineTo(nx + nw, y + nh); g.lineTo(nx + nw, y); g.closePath(); g.fill(); if (o.level > 0) { var lh = (h - nh - 4) * Math.min(1, o.level), ty = y + h - 2 - lh, k = lh / (h - nh), half = (w / 2 - 3) - ((w - nw) / 2 - 3) * k; g.fillStyle = o.liquid || COL.water; g.beginPath(); g.moveTo(x + w / 2 - half, ty); g.lineTo(x + 3, y + h - 3); g.lineTo(x + w - 3, y + h - 3); g.lineTo(x + w / 2 + half, ty); g.closePath(); g.fill(); g.fillStyle = A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.10)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']]); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(x + w / 2, ty, half, Math.min(3, half * .12), 0, 0, 6.2832); g.fill(); } g.strokeStyle = COL.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(nx, y); g.lineTo(nx, y + nh); g.lineTo(x, y + h - 4); g.quadraticCurveTo(x, y + h, x + 5, y + h); g.lineTo(x + w - 5, y + h); g.quadraticCurveTo(x + w, y + h, x + w, y + h - 4); g.lineTo(nx + nw, y + nh); g.lineTo(nx + nw, y); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(nx + 3, y + 4); g.lineTo(nx + 3, y + nh); g.lineTo(x + w * .16, y + h - 12); g.stroke(); g.restore(); if (o.label) A.label(g, o.label, x + w / 2, y + h + 12, { align: 'center' }); };
/* measuring cylinder with a printed scale: o.max is the full-scale volume, o.value the volume in it */
A.cylinder = function (g, x, y, w, h, o) { o = o || {}; var max = o.max || 100, val = Math.max(0, Math.min(max, o.value || 0)), top = y + h - 6 - (h - 16) * val / max; A.shadow(g, x + w / 2 + 5, y + h + 4, w * .8, 4.5, .3); A.rect(g, x, y, w, h, 'rgba(200,228,255,.045)'); if (val > 0) { A.rect(g, x + 2, top, w - 4, y + h - 3 - top, o.liquid || COL.water); A.rect(g, x + 2, top, w - 4, y + h - 3 - top, A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.10)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']])); g.save(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(x + w / 2, top, w / 2 - 2, Math.min(3, w * .08), 0, 0, 6.2832); g.fill(); g.restore(); } g.save(); g.strokeStyle = COL.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(x - 8, y + h + 2); g.lineTo(x + w + 8, y + h + 2); g.stroke(); g.lineWidth = 1; g.strokeStyle = COL.dim; var step = o.step || max / 10; for (var v = 0; v <= max + 1e-9; v += step) { var ty = y + h - 6 - (h - 16) * v / max; g.beginPath(); g.moveTo(x + w, ty); g.lineTo(x + w - 7, ty); g.stroke(); } g.restore(); A.glint(g, x + 3, y + 5, Math.max(2.5, w * .1), h - 12); if (o.label) A.label(g, o.label, x + w / 2, y + h + 16, { align: 'center' }); };
/* burette clamped vertically. o.reading is the scale reading in cm³ (0 at the top, 50 at the bottom) */
A.burette = function (g, x, y, h, o) { o = o || {}; var w = 14, r = Math.max(0, Math.min(50, o.reading == null ? 0 : o.reading)), top = y + 8 + (h - 30) * r / 50; A.rect(g, x, y, w, h - 20, 'rgba(200,228,255,.05)'); A.rect(g, x + 2, top, w - 4, y + h - 20 - top, o.liquid || COL.water); A.rect(g, x + 2, top, w - 4, y + h - 20 - top, A.grad(g, x, 0, x + w, 0, [[0, 'rgba(255,255,255,.12)'], [.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']])); g.save(); g.strokeStyle = COL.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h - 20); g.lineTo(x + w / 2 - 2, y + h - 8); g.lineTo(x + w / 2 - 2, y + h); g.moveTo(x + w, y); g.lineTo(x + w, y + h - 20); g.lineTo(x + w / 2 + 2, y + h - 8); g.lineTo(x + w / 2 + 2, y + h); g.stroke(); g.strokeStyle = COL.dim; g.lineWidth = 1; for (var v = 0; v <= 50; v += 5) { var ty = y + 8 + (h - 30) * v / 50; g.beginPath(); g.moveTo(x + w, ty); g.lineTo(x + w - (v % 10 ? 4 : 7), ty); g.stroke(); } g.fillStyle = o.open ? COL.gold : A.grad(g, 0, y + h - 16, 0, y + h - 11, [[0, '#dfe6ea'], [1, '#56626c']]); g.fillRect(x - 6, y + h - 16, w + 12, 5); g.restore(); A.glint(g, x + 2, y + 3, 2.5, h - 28); };
/* a magnified view of any vertical scale, for reading practice.
   o: { value, minor (size of the smallest division), major (labelled every), unit, title, invert (numbers grow downwards, as on a burette), meniscus, color } */
A.zoom = function (g, x, y, o) {
  var w = o.w || 96, h = o.h || 168, minor = o.minor || 0.1, major = o.major || minor * 10, span = minor * (o.divs || 24), v0 = o.value;
  A.rect(g, x, y, w, h, '#0d1117', COL.rim, 8);
  g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip();
  var px = (h - 16) / span, first = Math.ceil((v0 - span / 2) / minor - 1e-6), last = Math.floor((v0 + span / 2) / minor + 1e-6);
  g.font = '10px "JetBrains Mono", monospace'; g.textBaseline = 'middle'; g.textAlign = 'left';
  for (var k = first; k <= last; k++) {
    var v = k * minor, d = (v - v0) * px, ty = y + h / 2 + (o.invert ? d : -d), n = Math.round(v / minor), perMajor = Math.round(major / minor), isMajor = n % perMajor === 0, isMid = n % Math.max(1, Math.round(perMajor / 2)) === 0;
    g.strokeStyle = COL.ink; g.lineWidth = isMajor ? 1.4 : 1; g.beginPath(); g.moveTo(x + 8, ty); g.lineTo(x + 8 + (isMajor ? 26 : isMid ? 18 : 11), ty); g.stroke();
    if (isMajor) { g.fillStyle = COL.ink; g.fillText(String(parseFloat(v.toFixed(6))), x + 40, ty); }
  }
  g.strokeStyle = o.color || COL.teal; g.lineWidth = 1.6; g.beginPath();
  if (o.meniscus) { g.moveTo(x + 4, y + h / 2 - 5); g.quadraticCurveTo(x + w / 2, y + h / 2 + 5, x + w - 4, y + h / 2 - 5); } else { g.moveTo(x + 4, y + h / 2); g.lineTo(x + w - 4, y + h / 2); }
  g.stroke(); g.restore();
  A.label(g, (o.title || 'Scale') + (o.unit ? ' / ' + o.unit : ''), x + w / 2, y - 9, { align: 'center', size: 11 });
};
A.thermometer = function (g, x, y, h, o) { o = o || {}; var mn = o.min == null ? -10 : o.min, mx = o.max == null ? 110 : o.max, t = Math.max(mn, Math.min(mx, o.t == null ? 20 : o.t)), top = y + 6 + (h - 26) * (1 - (t - mn) / (mx - mn)), c = o.color || COL.bad; A.rect(g, x - 3, y, 6, h - 12, 'rgba(255,255,255,.07)', COL.glass, 3); A.rect(g, x - 1.5, top, 3, y + h - 14 - top, c); A.circle(g, x, y + h - 8, 7, c, COL.glass); A.circle(g, x - 2.2, y + h - 10.5, 2, 'rgba(255,255,255,.55)'); A.line(g, [[x - 1.6, y + 3], [x - 1.6, y + h - 18]], 'rgba(255,255,255,.3)', 1); };
A.stand = function (g, x, y, h, armY, armLen) { g.save(); A.shadow(g, x + 8, y + h + 1, 46, 6, .38); g.fillStyle = '#5d6a75'; g.beginPath(); g.moveTo(x - 30, y + h - 11); g.lineTo(x + 38, y + h - 11); g.lineTo(x + 34, y + h - 6); g.lineTo(x - 34, y + h - 6); g.closePath(); g.fill(); g.fillStyle = A.grad(g, x - 34, 0, x + 34, 0, [[0, '#515d68'], [.3, '#3a444d'], [1, '#20272e']]); g.fillRect(x - 34, y + h - 6, 68, 6); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x - 30, y + h - 11, 68, 1); g.fillStyle = A.grad(g, x - 3, 0, x + 3, 0, METAL); g.fillRect(x - 3, y, 6, h - 10); if (armLen) { var ax = armLen > 0 ? x : x + armLen; g.fillStyle = A.grad(g, 0, armY - 3, 0, armY + 3, METAL); g.fillRect(ax, armY - 3, Math.abs(armLen), 6); A.rect(g, x - 7, armY - 8, 14, 16, A.grad(g, x - 7, 0, x + 7, 0, [[0, '#4a5560'], [.4, '#2d353d'], [1, '#161b20']]), 'rgba(255,255,255,.18)', 3); A.circle(g, x + (armLen > 0 ? -9 : 9), armY, 3.5, '#77838d', 'rgba(255,255,255,.3)'); } g.restore(); };
A.bunsen = function (g, x, y, o) { o = o || {}; g.save(); A.shadow(g, x + 5, y + 1, 24, 4, .35); g.fillStyle = A.grad(g, x - 5, 0, x + 5, 0, METAL); g.fillRect(x - 5, y - 46, 10, 42); g.fillStyle = A.grad(g, x - 18, 0, x + 18, 0, [[0, '#59656f'], [.3, '#a9b4bd'], [1, '#2a323a']]); g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y - 9); g.lineTo(x + 18, y); g.lineTo(x - 18, y); g.closePath(); g.fill(); g.fillStyle = '#20272e'; g.fillRect(x - 6.5, y - 22, 13, 4); if (o.on) { var f = o.size || 1, gl = g.createRadialGradient(x, y - 46 - 16 * f, 2, x, y - 46 - 16 * f, 46 * f); gl.addColorStop(0, 'rgba(120,190,255,.28)'); gl.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = gl; g.fillRect(x - 50 * f, y - 46 - 64 * f, 100 * f, 90 * f); g.fillStyle = 'rgba(89,168,255,.75)'; g.beginPath(); g.moveTo(x - 8 * f, y - 46); g.quadraticCurveTo(x, y - 46 - 44 * f, x + 8 * f, y - 46); g.closePath(); g.fill(); g.fillStyle = 'rgba(190,230,255,.9)'; g.beginPath(); g.moveTo(x - 4 * f, y - 46); g.quadraticCurveTo(x, y - 46 - 20 * f, x + 4 * f, y - 46); g.closePath(); g.fill(); } g.restore(); };
A.block = function (g, x, y, w, h, color, label) { A.rect(g, x, y, w, h, color || COL.metal, null, 3); A.rect(g, x, y, w, h, A.grad(g, x, y, x + w * .25, y + h, [[0, 'rgba(255,255,255,.30)'], [.45, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.30)']]), 'rgba(255,255,255,.25)', 3); if (label) A.label(g, label, x + w / 2, y + h / 2, { align: 'center', color: '#0b0e12', bold: true, size: 11 }); };
/* a digital meter box, e.g. an ammeter or a balance */
A.meter = function (g, x, y, o) { o = o || {}; var w = o.w || 96, h = 46; A.rect(g, x + 4, y + 5, w, h, 'rgba(0,0,0,.4)', null, 8); A.rect(g, x, y, w, h, A.grad(g, x, y, x + w, y + h, [[0, '#56636e'], [.5, '#333e47'], [1, '#1c232a']]), 'rgba(255,255,255,.2)', 8); A.line(g, [[x + 8, y + 1.5], [x + w - 8, y + 1.5]], 'rgba(255,255,255,.3)', 1); A.label(g, o.label || '', x + w / 2, y + 9, { align: 'center', size: 9, color: '#c3ccd3' }); A.rect(g, x + 7, y + 16, w - 14, 25, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 16px "JetBrains Mono", monospace'; g.fillStyle = o.color || '#65f7df'; g.shadowColor = o.color || COL.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(o.value == null ? '' : o.value) + (o.unit ? ' ' + o.unit : ''), x + w / 2, y + 29); g.restore(); g.save(); g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(x + 9, y + 18); g.lineTo(x + w * .5, y + 18); g.lineTo(x + w * .3, y + 39); g.lineTo(x + 9, y + 39); g.closePath(); g.fill(); g.restore(); };
/* circuit symbols. x,y is the centre of the symbol; wires are drawn with A.line */
A.cell = function (g, x, y, n) { n = n || 1; g.save(); for (var i = 0; i < n; i++) { var cx = x + (i - (n - 1) / 2) * 14; g.fillStyle = A.grad(g, 0, y - 10, 0, y + 10, [[0, '#f6d77a'], [.3, '#e0a52a'], [.75, '#9a6a12'], [1, '#5a3d0a']]); g.beginPath(); if (g.roundRect) g.roundRect(cx - 5.5, y - 10, 11.5, 20, 2); else g.rect(cx - 5.5, y - 10, 11.5, 20); g.fill(); g.fillStyle = A.grad(g, 0, y - 10, 0, y + 10, [[0, '#59636c'], [.3, '#2c343b'], [1, '#12161a']]); g.fillRect(cx + 2.5, y - 10, 3.5, 20); g.fillStyle = A.grad(g, 0, y - 4, 0, y + 4, [[0, '#f0f3f5'], [1, '#77828b']]); g.fillRect(cx - 7.5, y - 3.5, 2.2, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(cx - 5, y - 8.5, 7, 1.2); } g.restore(); return n * 7 + 3; };
A.resistor = function (g, x, y, w, vertical) { w = w || 46; g.save(); if (vertical) { g.translate(x, y); g.rotate(Math.PI / 2); g.translate(-x, -y); } g.fillStyle = A.grad(g, 0, y - 8, 0, y + 8, [[0, '#f2e3c0'], [.3, '#d3b987'], [.75, '#927748'], [1, '#55431f']]); g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - 8, w, 16, 6); else g.rect(x - w / 2, y - 8, w, 16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.stroke(); var bands = ['#7a2e1f', '#1c1c1c', '#c9601f', '#c9a227'], i; for (i = 0; i < 4; i++) { g.fillStyle = bands[i]; g.globalAlpha = .85; g.fillRect(x - w / 2 + w * (.2 + i * .18), y - 8, Math.max(2, w * .07), 16); } g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x - w / 2 + 5, y - 6, w - 10, 1.4); g.restore(); };
A.rheostat = function (g, x, y, w) { A.resistor(g, x, y, w); A.arrow(g, x - 16, y + 18, x + 14, y - 16, COL.gold, 2); };
A.lamp = function (g, x, y, lit) { g.save(); if (lit) { var gl = g.createRadialGradient(x, y, 3, x, y, 34); gl.addColorStop(0, 'rgba(255,214,110,.55)'); gl.addColorStop(1, 'rgba(255,214,110,0)'); g.fillStyle = gl; g.fillRect(x - 36, y - 36, 72, 72); } var bg = g.createRadialGradient(x - 4, y - 5, 1, x, y, 13); bg.addColorStop(0, lit ? '#fff6cf' : 'rgba(235,245,255,.5)'); bg.addColorStop(.55, lit ? 'rgba(250,196,70,.75)' : 'rgba(170,195,215,.2)'); bg.addColorStop(1, lit ? 'rgba(170,110,20,.6)' : 'rgba(90,110,130,.28)'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, 12, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(230,240,250,.55)'; g.lineWidth = 1.3; g.stroke(); g.strokeStyle = lit ? '#fff' : '#9aa4b0'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 7, y + 3); g.lineTo(x - 3.5, y - 3); g.lineTo(x, y + 3); g.lineTo(x + 3.5, y - 3); g.lineTo(x + 7, y + 3); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - 4.5, y - 5.5, 2, 0, 6.2832); g.fill(); g.restore(); };
A.gauge = function (g, x, y, letter) { g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + 2.5, y + 3, 14, 0, 6.2832); g.fill(); g.fillStyle = A.grad(g, x - 14, y - 14, x + 14, y + 14, [[0, '#e6ecf0'], [.5, '#7d8993'], [1, '#2c343b']]); g.beginPath(); g.arc(x, y, 14, 0, 6.2832); g.fill(); var f = g.createRadialGradient(x - 3, y - 4, 1, x, y, 11); f.addColorStop(0, '#26303a'); f.addColorStop(1, '#0a0e12'); g.fillStyle = f; g.beginPath(); g.arc(x, y, 11, 0, 6.2832); g.fill(); g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(x, y, 11, Math.PI * 1.05, Math.PI * 1.75); g.lineTo(x, y); g.closePath(); g.fill(); g.restore(); A.label(g, letter, x, y + 1, { align: 'center', color: COL.ink, bold: true, size: 13 }); };
A.swtch = function (g, x, y, closed) { g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 12, y + 1.5); if (closed) g.lineTo(x + 12, y + 1.5); else g.lineTo(x + 9, y - 9.5); g.stroke(); g.strokeStyle = A.grad(g, 0, y - 12, 0, y + 3, [[0, '#f1f4f6'], [1, '#7b8791']]); g.lineWidth = 3.2; g.beginPath(); g.moveTo(x - 12, y); if (closed) g.lineTo(x + 12, y); else g.lineTo(x + 9, y - 11); g.stroke(); g.restore(); [x - 12, x + 12].forEach(function (px) { var r = g.createRadialGradient(px - 1.2, y - 1.2, .5, px, y, 4); r.addColorStop(0, '#fff'); r.addColorStop(.5, '#b9882a'); r.addColorStop(1, '#5a3d0a'); A.circle(g, px, y, 3.6, r); }); };
/* mechanics */
A.spring = function (g, x, y1, y2, coils, w) { coils = coils || 10; w = w || 12; g.save(); g.lineCap = 'round'; var n = coils * 2, seg = (y2 - y1 - 12) / n, i, pts = [[x, y1], [x, y1 + 6]]; for (i = 0; i < n; i++) pts.push([x + (i % 2 ? -w : w), y1 + 6 + seg * (i + .5)]); pts.push([x, y2 - 6]); pts.push([x, y2]); for (i = 1; i < pts.length; i++) { var back = i > 1 && i < pts.length - 1 && i % 2 === 1; g.strokeStyle = back ? '#56626c' : '#1a2026'; g.lineWidth = back ? 2.2 : 3.6; g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); if (!back) { g.strokeStyle = '#dfe6ea'; g.lineWidth = 1.8; g.stroke(); } } g.restore(); };
A.mass = function (g, x, y, w, h, label) { A.rect(g, x - w / 2, y, w, h, A.grad(g, x - w / 2, 0, x + w / 2, 0, [[0, '#4a555f'], [.2, '#e6ecef'], [.45, '#aab5be'], [.8, '#66727c'], [1, '#2c343b']]), 'rgba(255,255,255,.3)', 3); g.save(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - w / 2 + 2, y + 1, w - 4, 1.2); g.restore(); if (label) A.label(g, label, x, y + h / 2, { align: 'center', color: '#0b0e12', bold: true, size: 11 }); };
/* a ruler: o = { vertical, max, major, minor, unit, flip (numbers on the other side) }; len is its length in pixels */
A.ruler = function (g, x, y, len, o) { o = o || {}; var max = o.max || 100, minor = o.minor || max / 50, major = o.major || max / 10, th = 20; g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; if (o.vertical) g.fillRect(x + 3, y + 3, th, len); else g.fillRect(x + 3, y + 3, len, th); g.fillStyle = o.vertical ? A.grad(g, x, 0, x + th, 0, [[0, '#dcb57a'], [.5, '#c19a5e'], [1, '#8f6c3c']]) : A.grad(g, 0, y, 0, y + th, [[0, '#dcb57a'], [.5, '#c19a5e'], [1, '#8f6c3c']]); g.strokeStyle = 'rgba(255,235,200,.4)'; g.lineWidth = 1; if (o.vertical) { g.fillRect(x, y, th, len); g.strokeRect(x, y, th, len); } else { g.fillRect(x, y, len, th); g.strokeRect(x, y, len, th); } g.strokeStyle = '#24170b'; g.fillStyle = '#24170b'; g.font = '600 9px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var n = Math.round(max / minor), pm = Math.round(major / minor); for (var i = 0; i <= n; i++) { var p = len * i / n, big = i % pm === 0, tl = big ? 8 : i % Math.max(1, Math.round(pm / 2)) === 0 ? 6 : 3; g.lineWidth = big ? 1.1 : .8; g.beginPath(); if (o.vertical) { g.moveTo(x, y + p); g.lineTo(x + tl, y + p); } else { g.moveTo(x + p, y); g.lineTo(x + p, y + tl); } g.stroke(); if (big) { var txt = String(parseFloat((i * minor).toFixed(6))); if (o.vertical) g.fillText(txt, x + 14, y + p); else g.fillText(txt, x + p, y + 14); } } g.restore(); };
A.bubbles = function (g, x, y, w, h, n, t) { g.save(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; for (var i = 0; i < n; i++) { var ph = (i * 0.618 + (t || 0) * (0.25 + (i % 5) * 0.06)) % 1, bx = x + ((i * 37) % 100) / 100 * w, by = y + h - ph * h; g.beginPath(); g.arc(bx, by, 1.5 + (i % 3), 0, 6.2832); g.stroke(); } g.restore(); };
A.drop = function (g, x, y, color) { g.save(); g.fillStyle = color || COL.water; g.beginPath(); g.moveTo(x, y - 6); g.quadraticCurveTo(x + 5, y + 2, x, y + 5); g.quadraticCurveTo(x - 5, y + 2, x, y - 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - 1.2, y + 1, 1, 0, 6.2832); g.fill(); g.restore(); };

/* ---------- the bench ---------- */
L.Bench = function (def, host, ctx) {
  var b = { level: ctx.level, col: COL, art: A, fmt: fmt, sig: sig, linfit: linfit }, key = def.id + ':' + ctx.level;
  var cols = [], rows = [], graphs = [], concl = null, conclEl = null, conclHide = false, conclWhen = null, conclShown = false, conclBtn = null, lastFit = null, drawFn = null, raf = 0, anim = false, tweens = [], timers = [], sw = null, dead = false, resetFns = [], manual = false, pending = null, tableEl = null, tableBox = null, tableOpts = {};
  host.innerHTML = '<div class="lbBench sci"><div class="lbCol"></div><div class="lbCol"></div></div>';
  var left = host.firstChild.children[0], right = host.firstChild.children[1];
  var stageBox = null, canvas = null, SW = 640, SH = 400, ctlEl = null, actEl = null, readEl = null, noteEl = null;
  function box(parent, title, cls) { var d = document.createElement('div'); d.className = 'lbBox' + (cls ? ' ' + cls : ''); if (title) d.innerHTML = '<h3><span>' + esc(title) + '</span></h3>'; parent.appendChild(d); return d; }
  function ensureStage() {
    if (stageBox) return;
    stageBox = box(left, ''); left.insertBefore(stageBox, left.firstChild);
    stageBox.innerHTML = '<canvas class="lbStage" aria-label="' + esc(def.title) + ' apparatus"></canvas><div class="lbReads" hidden></div><div class="lbControls" hidden></div><div class="lbActions" hidden></div><div class="lbNote" hidden></div>';
    canvas = stageBox.children[0]; readEl = stageBox.children[1]; ctlEl = stageBox.children[2]; actEl = stageBox.children[3]; noteEl = stageBox.children[4];
    canvas.width = SW * 2; canvas.height = SH * 2;
  }
  function saved() { try { return (JSON.parse(localStorage.getItem('ev_lab_v1') || '{}').rows || {})[key] || []; } catch (e) { return []; } }
  function persist() { try { var s = JSON.parse(localStorage.getItem('ev_lab_v1') || '{}'); s.rows = s.rows || {}; s.rows[key] = rows.slice(0, 200); localStorage.setItem('ev_lab_v1', JSON.stringify(s)); } catch (e) {} }

  /* size of the drawing stage in its own units (default 640 x 400). Call before draw(). */
  b.stageSize = function (w, h) { SW = w || 640; SH = h || 400; if (canvas) { canvas.width = SW * 2; canvas.height = SH * 2; } return b; };
  b.W = function () { return SW; }; b.H = function () { return SH; };
  /* draw(fn): fn(g, t) paints the apparatus; t is seconds since the lab opened. Called on redraw() and on every frame while animating. */
  b.draw = function (fn) { drawFn = fn; ensureStage(); b.redraw(); return b; };
  function paint(now) { if (!drawFn || !canvas || dead) return; var g = canvas.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, SW, SH); g.lineJoin = 'round'; g.lineCap = 'round'; if (backdropOn) { if (!backdrop || backdrop.width !== SW * 2 || backdrop.height !== SH * 2 || backdropKey !== benchY) makeBackdrop(); g.drawImage(backdrop, 0, 0, SW, SH); } try { drawFn(g, (now || performance.now()) / 1000); } catch (e) { if (window.console) console.error(e); /* a failed drawing can leave a clip or transform behind: start the canvas afresh */ canvas.width = canvas.width; g.setTransform(2, 0, 0, 2, 0, 0); } paintSpots(g); }
  /* the lit wall and the bench drawn behind every stage. scene({ bench: y }) moves the back edge of the bench; scene(false) turns it off */
  var backdrop = null, backdropOn = true, benchY = null, backdropKey = null;
  function makeBackdrop() {
    backdrop = document.createElement('canvas'); backdrop.width = SW * 2; backdrop.height = SH * 2; backdropKey = benchY;
    var g = backdrop.getContext('2d'), by = benchY == null ? Math.round(SH * .8) : benchY, fy = SH - Math.max(10, Math.round(SH * .035)), i;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = A.grad(g, 0, 0, SW, SH, [[0, '#232e38'], [.4, '#141c24'], [1, '#080c11']]); g.fillRect(0, 0, SW, SH);
    var glow = g.createRadialGradient(SW * .14, SH * .06, 6, SW * .14, SH * .06, SW * .7); glow.addColorStop(0, 'rgba(190,215,230,.11)'); glow.addColorStop(1, 'rgba(190,215,230,0)'); g.fillStyle = glow; g.fillRect(0, 0, SW, SH);
    if (benchY !== false) {
      g.fillStyle = A.grad(g, 0, by, 0, SH, [[0, '#43372d'], [.5, '#2f2721'], [1, '#1b1714']]);
      g.beginPath(); g.moveTo(SW * .07, by); g.lineTo(SW * .93, by); g.lineTo(SW, fy); g.lineTo(SW, SH); g.lineTo(0, SH); g.lineTo(0, fy); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,225,185,.2)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(SW * .07, by); g.lineTo(SW * .93, by); g.stroke();
      g.strokeStyle = 'rgba(225,190,145,.045)'; g.lineWidth = 1; for (i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(SW * (.07 + .086 * i), by); g.lineTo(SW * (-.12 + .124 * i), SH); g.stroke(); }
      g.fillStyle = A.grad(g, 0, fy, 0, SH, [[0, '#2c231c'], [.25, '#1b1612'], [1, '#0e0b09']]); g.fillRect(0, fy, SW, SH - fy);
      g.strokeStyle = 'rgba(235,195,145,.15)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, fy); g.lineTo(SW, fy); g.stroke();
    }
    var v = g.createRadialGradient(SW / 2, SH * .46, Math.min(SW, SH) * .35, SW / 2, SH * .46, Math.max(SW, SH) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = v; g.fillRect(0, 0, SW, SH);
  }
  /* hotspot({ x, y, w, h | rect(), tip, onTap }): a part of the apparatus the student can touch. It gets a faint gold outline, glows on hover and shows its tip. */
  var spots = [], spotHover = null, spotsWired = false;
  function spotRect(o) { return typeof o.rect === 'function' ? o.rect() : o; }
  function spotAt(e) { var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * SW, y = (e.clientY - r.top) / r.height * SH, hit = null; spots.forEach(function (o) { var q = spotRect(o); if (q && !o.off && x >= q.x - 6 && x <= q.x + q.w + 6 && y >= q.y - 6 && y <= q.y + q.h + 6) hit = o; }); return hit; }
  function paintSpots(g) {
    spots.forEach(function (o) {
      var q = spotRect(o); if (!q || o.off) return; var on = o === spotHover;
      g.save(); if (on) { g.shadowColor = COL.gold; g.shadowBlur = 14; } g.setLineDash(on ? [] : [4, 5]); A.rect(g, q.x - 4, q.y - 4, q.w + 8, q.h + 8, on ? 'rgba(240,180,41,.07)' : null, on ? COL.gold : 'rgba(240,180,41,.38)', 7); g.restore();
      if (on && o.tip) { g.save(); g.font = '600 11px Inter, sans-serif'; var tw = g.measureText(o.tip).width + 14, tx = Math.max(4, Math.min(SW - tw - 4, q.x + q.w / 2 - tw / 2)), ty = q.y - 28 < 4 ? q.y + q.h + 8 : q.y - 28; g.restore(); A.rect(g, tx, ty, tw, 20, 'rgba(8,12,16,.92)', COL.gold, 6); A.label(g, o.tip, tx + tw / 2, ty + 10.5, { align: 'center', size: 11, color: COL.gold, bold: true }); }
    });
  }
  b.hotspot = function (o) {
    ensureStage(); spots.push(o);
    if (!spotsWired) {
      spotsWired = true; canvas.style.touchAction = 'manipulation';
      canvas.addEventListener('pointermove', function (e) { var h = spotAt(e); if (h !== spotHover) { spotHover = h; canvas.style.cursor = h ? 'pointer' : ''; b.redraw(); } });
      canvas.addEventListener('pointerleave', function () { if (spotHover) { spotHover = null; b.redraw(); } });
      canvas.addEventListener('pointerdown', function (e) { var h = spotAt(e); if (h && h.onTap) { spotHover = e.pointerType === 'mouse' ? h : null; try { h.onTap(); } catch (x) { if (window.console) console.error(x); } b.redraw(); } });
    }
    b.redraw(); return o;
  };
  /* fit(x, y, { origin, filter }): the best-fit line through the student's rows; x and y are column ids or functions of a row. Null until there are enough different x values. */
  b.fit = function (x, y, o) { o = o || {}; var pts = [], kinds = {}; b.rows().forEach(function (r) { if (o.filter && !o.filter(r)) return; var X = typeof x === 'function' ? x(r) : parseFloat(r[x]), Y = typeof y === 'function' ? y(r) : parseFloat(r[y]); if (isFinite(X) && isFinite(Y)) { pts.push({ x: X, y: Y }); kinds[X.toFixed(6)] = 1; } }); return Object.keys(kinds).length >= (o.origin ? 2 : 3) ? linfit(pts, o.origin) : null; };
  b.scene = function (o) { if (o === false) backdropOn = false; else { backdropOn = true; if (o && o.bench !== undefined) benchY = o.bench; } b.redraw(); return b; };
  var last = 0;
  function loop(now) {
    raf = 0; if (dead) return;
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    timers.forEach(function (T) { if (T.on) { T.t += dt * T.speed; if (T.max && T.t >= T.max) { T.t = T.max; T.on = false; T.paint(); if (T.end) T.end(); } T.paint(); if (T.tick) T.tick(T.t, dt * T.speed); } });
    tweens = tweens.filter(function (w) { var k = Math.min(1, (now - w.t0) / w.ms); try { w.step(k); } catch (e) {} if (k >= 1) { if (w.done) w.done(); return false; } return true; });
    if (sw && sw.on) sw.paint(now);
    paint(now);
    if (busy()) raf = requestAnimationFrame(loop); else last = 0;
  }
  function busy() { return anim || tweens.length || (sw && sw.on) || timers.some(function (T) { return T.on; }); }
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(loop); }
  b.redraw = function () { if (busy()) kick(); else paint(); };
  /* animate(true) repaints every frame (for moving apparatus); animate(false) stops */
  b.animate = function (on) { anim = !!on; if (anim) kick(); };
  /* tween(ms, step(k from 0 to 1), done) for a short one-off animation */
  b.tween = function (ms, step, done) { tweens.push({ t0: performance.now(), ms: ms, step: step, done: done }); kick(); };
  b.noise = function (sd) { return gauss() * (sd || 1); };
  b.rand = function (lo, hi) { return lo + Math.random() * (hi - lo); };

  /* control({ id, label, type:'range'|'select'|'toggle', min, max, step, value, unit, dp, options:[[value,label]], onChange })
     returns a function that gives the current value; it also has .set(v) and .disable(bool) */
  b.control = function (o) {
    ensureStage(); ctlEl.hidden = false;
    var w = document.createElement('label'), get, el, out;
    if (o.type === 'toggle') { w.className = 'lbCheck'; w.innerHTML = '<input type="checkbox"' + (o.value ? ' checked' : '') + '> ' + esc(o.label); el = w.firstChild; get = function () { return el.checked; }; get.set = function (v) { el.checked = !!v; }; }
    else if (o.type === 'select') { w.className = 'lbCtl'; w.innerHTML = '<span>' + esc(o.label) + '</span><select>' + o.options.map(function (p) { p = Array.isArray(p) ? p : [p, p]; return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(o.value) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; el = w.lastChild; get = function () { var v = el.value; return v !== '' && !isNaN(v) ? parseFloat(v) : v; }; get.set = function (v) { el.value = v; }; }
    else { var dp = o.dp != null ? o.dp : (String(o.step || 1).split('.')[1] || '').length; w.className = 'lbCtl'; w.innerHTML = '<span>' + esc(o.label) + ': <output></output></span><input type="range" min="' + o.min + '" max="' + o.max + '" step="' + (o.step || 1) + '" value="' + o.value + '">'; el = w.lastChild; out = w.querySelector('output'); var show = function () { out.textContent = parseFloat(el.value).toFixed(dp) + (o.unit ? ' ' + o.unit : ''); }; show(); get = function () { return parseFloat(el.value); }; get.set = function (v) { el.value = v; show(); }; el.addEventListener('input', show); }
    if (o.id) el.id = 'lb-' + o.id;
    el.addEventListener(o.type === 'range' || !o.type ? 'input' : 'change', function () { if (o.onChange) o.onChange(get()); b.redraw(); });
    get.disable = function (d) { el.disabled = !!d; }; get.el = el;
    ctlEl.appendChild(w); return get;
  };
  /* action(label, fn, { gold:true }) adds a button under the stage; returns the button element */
  b.action = function (label, fn, o) { ensureStage(); actEl.hidden = false; var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn sm' + (o && o.gold ? ' gold' : ''); bt.textContent = label; if (o && o.id) bt.id = 'lb-' + o.id; bt.addEventListener('click', function () { fn(bt); b.redraw(); }); actEl.appendChild(bt); return bt; };
  /* readout(label) adds a digital display; returns { set(text) } */
  b.readout = function (label) { ensureStage(); readEl.hidden = false; var d = document.createElement('div'); d.className = 'lbRead'; d.innerHTML = '<small>' + esc(label) + '</small><b>–</b>'; readEl.appendChild(d); return { set: function (v) { d.lastChild.textContent = v; } }; };
  /* note(html, kind) shows one message under the stage; kind is 'ok', 'bad', 'gold' or nothing. note('') hides it. The html is trusted: only pass text written in the experiment file. */
  b.note = function (html, kind) { ensureStage(); noteEl.hidden = !html; noteEl.className = 'lbNote' + (kind ? ' ' + kind : ''); noteEl.innerHTML = html || ''; };
  /* timer({ label, speed, max, onTick(t, dt), onEnd }) is a lab clock that can run faster than real time.
     returns { start(), pause(), reset(), t(), running() } */
  b.timer = function (o) {
    o = o || {}; var rd = b.readout((o.label || 'Time') + (o.speed && o.speed !== 1 ? ' (×' + o.speed + ' speed)' : ''));
    var T = { t: 0, on: false, speed: o.speed || 1, max: o.max || 0, tick: o.onTick, end: o.onEnd, paint: function () { rd.set(T.t.toFixed(T.t < 100 && T.speed <= 2 ? 1 : 0) + ' s'); } };
    T.paint(); timers.push(T);
    return { start: function () { if (T.max && T.t >= T.max) return; T.on = true; kick(); }, pause: function () { T.on = false; }, reset: function () { T.on = false; T.t = 0; T.paint(); b.redraw(); }, t: function () { return T.t; }, running: function () { return T.on; } };
  };
  /* stopwatch({ onStop(seconds) }) adds a real-time stopwatch the student starts and stops; returns { t(), running(), reset() } */
  b.stopwatch = function (o) {
    o = o || {}; var bx = box(left, 'Stopwatch');
    bx.innerHTML = '<h3><span>Stopwatch</span><span class="lbWatch">0.00 s</span></h3><div class="lbActions"><button type="button" class="btn sm gold" id="lb-sw">Start timing</button><button type="button" class="btn sm" id="lb-swreset">Reset</button></div>' + (o.hint ? '<p class="small muted" style="margin:0">' + esc(o.hint) + '</p>' : '');
    var disp = bx.querySelector('.lbWatch'), go = bx.querySelector('#lb-sw');
    sw = { on: false, t: 0, t0: 0, paint: function (now) { sw.t = (now - sw.t0) / 1000; disp.textContent = sw.t.toFixed(2) + ' s'; } };
    go.addEventListener('click', function () { if (!sw.on) { sw.on = true; sw.t0 = performance.now(); go.textContent = 'Stop timing'; kick(); } else { sw.on = false; sw.t = (performance.now() - sw.t0) / 1000; disp.textContent = sw.t.toFixed(2) + ' s'; go.textContent = 'Start timing'; if (o.onStop) o.onStop(sw.t); } });
    bx.querySelector('#lb-swreset').addEventListener('click', function () { api.reset(); });
    var api = { t: function () { return sw.t; }, running: function () { return sw.on; }, reset: function () { sw.on = false; sw.t = 0; disp.textContent = '0.00 s'; go.textContent = 'Start timing'; } };
    return api;
  };

  /* table({ columns:[{ id, head, dp, text, edit, calc(row), read:{ tol, hint } }], title, max })
     - a plain column shows a number the experiment records;  text:true shows words
     - calc(row) works the value out from the other columns
     - edit:true lets the student type the cell (for example an inference)
     - read:{tol,hint} marks a reading the student can choose to take from the scale themselves */
  b.table = function (o) {
    cols = o.columns; tableOpts = o; tableBox = box(right, o.title || 'Results table');
    var canRead = cols.some(function (c) { return c.read; });
    tableBox.innerHTML = '<h3><span>' + esc(o.title || 'Results table') + '</span>' + (canRead ? '<label class="lbCheck"><input type="checkbox" id="lb-manual"> I will read the scales myself</label>' : '') + '</h3><div class="lbPend" hidden></div><div class="lbScroll"><table class="lbTable"></table></div><div class="lbActions"><button type="button" class="btn sm" id="lb-copy">Copy the table</button><button type="button" class="btn sm" id="lb-clear">Clear all readings</button></div>';
    tableEl = tableBox.querySelector('table');
    if (canRead) tableBox.querySelector('#lb-manual').addEventListener('change', function () { manual = this.checked; });
    tableBox.querySelector('#lb-clear').addEventListener('click', function () { rows = []; changed(); });
    tableBox.querySelector('#lb-copy').addEventListener('click', function () { var t = cols.map(function (c) { return c.head; }).join('\t') + '\n' + b.rows().map(function (r) { return cols.map(function (c) { return cell(c, r); }).join('\t'); }).join('\n'); try { navigator.clipboard.writeText(t).then(function () { EV.toast('Table copied'); }, function () { EV.toast('Copy is not available in this browser'); }); } catch (e) { EV.toast('Copy is not available in this browser'); } });
    tableEl.addEventListener('click', function (e) { var x = e.target.closest('[data-del]'); if (x) { rows.splice(parseInt(x.dataset.del, 10), 1); changed(); } });
    tableEl.addEventListener('change', function (e) { var i = e.target.closest('[data-edit]'); if (i) { var p = i.dataset.edit.split('|'); rows[parseInt(p[0], 10)][p[1]] = i.value; persist(); refresh(); } });
    rows = saved(); renderTable(); return b;
  };
  function cell(c, r) { var v = r[c.id]; return c.text || c.edit ? (v == null ? '' : String(v)) : fmt(typeof v === 'string' && v !== '' && !isNaN(v) ? parseFloat(v) : v, c.dp); }
  function computed(r) { var o = {}; for (var k in r) o[k] = r[k]; cols.forEach(function (c) { if (c.calc) { try { o[c.id] = c.calc(o); } catch (e) { o[c.id] = NaN; } } }); return o; }
  /* rows() gives every row with its calculated columns filled in */
  b.rows = function () { return rows.map(computed); };
  function renderTable() {
    if (!tableEl) return;
    var h = '<tr>' + cols.map(function (c) { return '<th>' + esc(c.head) + '</th>'; }).join('') + '<th></th></tr>';
    rows.forEach(function (raw, i) {
      var r = computed(raw);
      h += '<tr>' + cols.map(function (c) { return c.edit ? '<td class="t"><input data-edit="' + i + '|' + esc(c.id) + '" value="' + esc(raw[c.id] == null ? '' : raw[c.id]) + '" placeholder="' + esc(c.placeholder || 'type here') + '"></td>' : '<td' + (c.text ? ' class="t"' : '') + '>' + esc(cell(c, r)) + (raw._flag && raw._flag[c.id] ? ' <span class="flag" title="Your reading was outside the tolerance">⚠</span>' : '') + '</td>'; }).join('') + '<td><button type="button" class="x" data-del="' + i + '" aria-label="Delete this row" title="Delete this row">✕</button></td></tr>';
    });
    if (!rows.length) h += '<tr><td colspan="' + (cols.length + 1) + '" class="muted" style="white-space:normal">' + esc(tableOpts.empty || 'No readings yet. Set up the apparatus on the left and take your first reading.') + '</td></tr>';
    tableEl.innerHTML = h;
  }
  function refresh() {
    var rs = b.rows(), fits = [];
    graphs.forEach(function (G) {
      var names = [], by = {};
      rs.forEach(function (r) { if (G.o.filter && !G.o.filter(r)) return; var x = typeof G.o.x === 'function' ? G.o.x(r) : parseFloat(r[G.o.x]), y = typeof G.o.y === 'function' ? G.o.y(r) : parseFloat(r[G.o.y]); if (!isFinite(x) || !isFinite(y)) return; var s = G.o.series ? String(r[G.o.series]) : ''; if (!by[s]) { by[s] = []; names.push(s); } by[s].push({ x: x, y: y }); });
      if (!names.length) names = [''], by[''] = [];
      var f = L.plot(G.canvas, names.map(function (n) { return { name: (G.o.seriesLabel || '') + n, pts: by[n] }; }), G.o);
      G.fits = f; fits.push(f.length === 1 ? f[0] : f);
    });
    lastFit = fits.length === 1 ? fits[0] : fits;
    if (concl && conclEl) { var html = '', veil = false; try { html = concl(rs, lastFit) || ''; } catch (e) { html = ''; } veil = conclHide && !conclShown && !!html && (conclWhen ? !!conclWhen(rs, lastFit) : (!!lastFit && lastFit.length == null)); conclEl.innerHTML = html; conclEl.hidden = !html || veil; if (conclBtn) conclBtn.hidden = !veil; }
  }
  function changed() { persist(); renderTable(); refresh(); if (b.onChange) try { b.onChange(b.rows()); } catch (e) {} }
  /* record(row) adds one row. In "I will read the scales myself" mode the student types the columns marked read:{} and the lab checks them. */
  b.record = function (row) {
    var rd = cols.filter(function (c) { return c.read && row[c.id] != null; });
    if (tableOpts.max && rows.length >= tableOpts.max) { EV.toast('The table is full. Delete a row to add another.'); return false; }
    if (!manual || !rd.length) { rows.push(row); changed(); return true; }
    pending = { row: row, cols: rd, tries: 0 }; drawPending(''); return true;
  };
  function drawPending(msg) {
    var p = tableBox.querySelector('.lbPend'); p.hidden = !pending; if (!pending) { p.innerHTML = ''; return; }
    p.innerHTML = '<b>Read the scale and type your reading</b><div class="f">' + pending.cols.map(function (c) { return '<label>' + esc(c.head) + '<input type="number" step="any" data-r="' + esc(c.id) + '"></label>'; }).join('') + '<button type="button" class="btn sm gold" id="lb-pend">Record</button><button type="button" class="btn sm" id="lb-pendx">Cancel</button></div>' + (msg ? '<div class="lbNote bad">' + msg + '</div>' : '');
    p.querySelector('#lb-pendx').addEventListener('click', function () { pending = null; drawPending(''); });
    p.querySelector('#lb-pend').addEventListener('click', function () {
      var bad = [], row = Object.assign({}, pending.row), flag = {};
      pending.cols.forEach(function (c) { var v = parseFloat(p.querySelector('[data-r="' + c.id + '"]').value), tr = pending.row[c.id]; if (!isFinite(v) || Math.abs(v - tr) > (c.read.tol || 0) + 1e-9) bad.push(c); else row[c.id] = v; });
      if (bad.length && pending.tries < 1) { pending.tries++; drawPending(bad.map(function (c) { return esc(c.head) + ': not quite. ' + esc(c.read.hint || 'Look at the scale again and read to the nearest division.'); }).join('<br>')); return; }
      bad.forEach(function (c) { flag[c.id] = 1; });
      if (bad.length) { row._flag = flag; EV.toast('Recorded with the true reading: ' + bad.map(function (c) { return c.head + ' = ' + fmt(pending.row[c.id], c.dp); }).join(', ')); }
      pending = null; drawPending(''); rows.push(row); changed();
    });
    var f = p.querySelector('input'); if (f) f.focus();
  }
  b.clear = function () { rows = []; changed(); };
  /* graph({ title, x, y, xLabel, yLabel, fit:'linear'|'origin'|'smooth'|'none', series, seriesLabel, zeroX, zeroY, filter(row) })
     x and y are column ids or functions of a row. More than one graph is allowed. */
  b.graph = function (o) { var bx = box(right, o.title || 'Graph'); bx.innerHTML = '<h3><span>' + esc(o.title || 'Graph') + '</span></h3><canvas class="lbGraph" aria-label="' + esc(o.title || 'Graph') + '"></canvas>'; graphs.push({ o: o, canvas: bx.querySelector('canvas') }); refresh(); return b; };
  /* conclusion(fn): fn(rows, fit) returns the html shown under the last graph. fit is { m, c, n } or null (an array when there are several graphs or series). */
  /* conclusion(fn, { hide: true }) keeps the worked result behind a "Show the worked result" button, so the student tries first (use with b.work) */
  b.conclusion = function (fn, opt) { concl = fn; var bx = graphs.length ? graphs[graphs.length - 1].canvas.parentNode : (tableBox || box(right, 'Result')); conclEl = document.createElement('p'); conclEl.className = 'lbResult'; bx.appendChild(conclEl);
    if (opt && opt.hide) { conclHide = true; conclWhen = opt.when || null; conclBtn = document.createElement('button'); conclBtn.type = 'button'; conclBtn.className = 'btn sm'; conclBtn.id = 'lb-showres'; conclBtn.textContent = 'Show the worked result'; conclBtn.hidden = true; conclBtn.style.justifySelf = 'start'; bx.appendChild(conclBtn); conclBtn.addEventListener('click', function () { conclShown = true; refresh(); }); }
    refresh(); return b; };
  /* work({ title, intro, items:[{ id, q, unit, tol, abs, dp, answer(rows, fit), how }] }): "work it out yourself" boxes.
     The student types a value; it is checked against answer(rows, fit) within tol (a fraction, default 0.05) or abs. After two wrong tries the value and the method (how) are shown. */
  b.work = function (o) {
    var bx = box(left, o.title || 'Work it out yourself'); if (o.intro) bx.innerHTML += '<p class="small muted" style="margin:0">' + esc(o.intro) + '</p>';
    o.items.forEach(function (it, i) {
      var d = document.createElement('div'); d.className = 'lbWork'; var tries = 0;
      d.innerHTML = '<label for="lb-w-' + esc(it.id || i) + '">' + esc(it.q) + '</label><div class="f"><input type="number" step="any" id="lb-w-' + esc(it.id || i) + '"><span class="u">' + esc(it.unit || '') + '</span><button type="button" class="btn sm gold">Check</button></div><div class="lbNote" hidden></div>';
      var inp = d.querySelector('input'), out = d.querySelector('.lbNote');
      function say(m, k) { out.hidden = false; out.className = 'lbNote' + (k ? ' ' + k : ''); out.textContent = m; }
      d.querySelector('button').addEventListener('click', function () {
        var want = null, v = parseFloat(inp.value); try { want = it.answer(b.rows(), lastFit && lastFit.length == null ? lastFit : null); } catch (e) { want = null; }
        if (want == null || !isFinite(want)) { say(it.need || 'Take your readings first, then come back to this.'); return; }
        if (!isFinite(v)) { say('Type your value first.'); return; }
        var ok = Math.abs(v - want) <= Math.max(Math.abs(want) * (it.tol == null ? 0.05 : it.tol), it.abs || 0);
        if (ok) { say('Correct. The value from your readings is ' + fmt(want, it.dp) + (it.unit ? ' ' + it.unit : '') + '.', 'ok'); return; }
        tries++; if (tries < 2) say('Not quite. ' + (it.how || 'Check your working and try once more.'), 'bad'); else say('The value from your readings is ' + fmt(want, it.dp) + (it.unit ? ' ' + it.unit : '') + '. ' + (it.how || ''), 'gold');
      });
      bx.appendChild(d);
    });
    return b;
  };
  /* evaluate({ title, parts:[{ head, pick, options:[{ t, ok, why }] }] }): the student ticks the statements an examiner would accept, then checks them */
  b.evaluate = function (o) {
    var bx = box(left, o.title || 'Evaluate the experiment');
    o.parts.forEach(function (pt, pi) {
      /* a fixed shuffle, so the accepted statements are not always listed first */
      function hsh(t) { var h = 7, i; for (i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 9973; return h; }
      pt = { head: pt.head, options: pt.options.slice().sort(function (x, y) { return hsh(x.t) - hsh(y.t); }) };
      var d = document.createElement('div'); d.className = 'lbEval';
      d.innerHTML = '<b>' + esc(pt.head) + '</b>' + pt.options.map(function (x, i) { return '<label class="lbCheck"><input type="checkbox" data-i="' + i + '"><span>' + esc(x.t) + '</span></label><div class="why" hidden></div>'; }).join('') + '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-ev-' + pi + '">Check my choices</button></div><div class="lbNote" hidden></div>';
      d.querySelector('button').addEventListener('click', function () {
        var right = 0, total = 0, whys = d.querySelectorAll('.why');
        [].forEach.call(d.querySelectorAll('input'), function (c, i) { var x = pt.options[i]; if (x.ok) total++; var good = !!x.ok === c.checked; if (x.ok && c.checked) right++; whys[i].hidden = false; whys[i].className = 'why ' + (x.ok ? 'ok' : 'bad'); whys[i].textContent = (x.ok ? 'Accepted. ' : 'Not accepted. ') + (x.why || ''); });
        var wrong = [].filter.call(d.querySelectorAll('input'), function (c, i) { return c.checked && !pt.options[i].ok; }).length, n = d.querySelector('.lbNote');
        n.hidden = false; n.className = 'lbNote ' + (right === total && !wrong ? 'ok' : 'gold'); n.textContent = 'You found ' + right + ' of the ' + total + ' an examiner would accept' + (wrong ? ', and ticked ' + wrong + ' that would not score.' : '.');
      });
      bx.appendChild(d);
    });
    return b;
  };
  /* update(i, patch) changes columns of row i (for example to add a repeat reading) */
  b.update = function (i, patch) { if (!rows[i]) return false; for (var k in patch) rows[i][k] = patch[k]; changed(); return true; };
  /* raw() gives the rows as recorded, without calculated columns */
  b.raw = function () { return rows.slice(); };
  /* questions([{ q, a, marks }]) adds the examiner questions with answers the student can reveal */
  b.questions = function (list) { var bx = box(right, 'Questions examiners ask'); bx.innerHTML += list.map(function (x) { return '<details class="lbQ"><summary>' + esc(x.q) + (x.marks ? ' <span class="pill">' + x.marks + ' mark' + (x.marks === 1 ? '' : 's') + '</span>' : '') + '</summary><p>' + esc(x.a) + '</p></details>'; }).join(''); return b; };
  /* panel(title, side) gives an empty box to fill with your own html; side is 'left' or 'right' (default right) */
  b.panel = function (title, side) { var bx = box(side === 'left' ? left : right, title); var d = document.createElement('div'); d.style.display = 'grid'; d.style.gap = '10px'; bx.appendChild(d); return d; };
  /* onPointer(fn): fn(x, y, kind) gets pointer positions on the stage in stage units; kind is 'down', 'drag', 'move' or 'up'. For dragging apparatus. */
  b.onPointer = function (fn) {
    ensureStage(); var down = false; canvas.style.touchAction = 'none'; canvas.style.cursor = 'pointer';
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * SW, y: (e.clientY - r.top) / r.height * SH }; }
    canvas.addEventListener('pointerdown', function (e) { down = true; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} var p = pos(e); fn(p.x, p.y, 'down'); b.redraw(); });
    canvas.addEventListener('pointermove', function (e) { var p = pos(e); fn(p.x, p.y, down ? 'drag' : 'move'); if (down) b.redraw(); });
    canvas.addEventListener('pointerup', function (e) { if (!down) return; down = false; var p = pos(e); fn(p.x, p.y, 'up'); b.redraw(); });
    canvas.addEventListener('pointercancel', function () { down = false; });
  };
  b.onReset = function (fn) { resetFns.push(fn); };
  b.reset = function () { rows = []; pending = null; conclShown = false; if (tableBox) drawPending(''); timers.forEach(function (T) { T.on = false; T.t = 0; T.paint(); }); if (sw) { sw.on = false; sw.t = 0; } resetFns.forEach(function (f) { try { f(); } catch (e) {} }); changed(); b.redraw(); };
  b.destroy = function () { dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; timers = []; tweens = []; };
  b.toast = function (m) { EV.toast(m); };
  return b;
};
})();
