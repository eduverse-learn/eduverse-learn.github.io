/* EduVerse lab: the light microscope and magnification.
   The student focuses on a prepared slide (cells are drawn procedurally, so every part of the slide is different),
   measures cells with a ruler on the image (O Level / IGCSE) or with a calibrated eyepiece graticule (A Level),
   and works out the actual size. The lab checks every typed answer. */
(function () {
"use strict";
var L = window.EVLab, TAU = 6.2832;

/* ---------- small helpers ---------- */
function hsh(a, b, c) { var n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); }
function inside(p, x, y) { var c = false; for (var i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; }
/* where the horizontal line through (x, y) leaves the polygon, to the left and to the right, and through which edges */
function span(p, x, y) { var l = -Infinity, r = Infinity, li = -1, ri = -1; for (var i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y)) { var xi = (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]; if (xi <= x && xi > l) { l = xi; li = i; } if (xi > x && xi < r) { r = xi; ri = i; } } } return [l, r, li, ri]; }
function trace(g, T, p) { g.moveTo(T.X(p[0][0]), T.Y(p[0][1])); for (var i = 1; i < p.length; i++) g.lineTo(T.X(p[i][0]), T.Y(p[i][1])); g.closePath(); }
function num(v) { if (v == null) return NaN; var s = String(v).replace(/,/g, '.').replace(/[^0-9.eE+\-]/g, ''); return s === '' ? NaN : parseFloat(s); }
function near(a, b, tol) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= Math.abs(b) * tol + 1e-12; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* ---------- the specimens. All positions are in micrometres on the slide. ----------
   tissue(): rows of box-shaped plant cells (onion epidermis, pondweed leaf). The same cell always comes out the same,
   so the slide can be moved and magnified without storing anything. */
function tissue(o) {
  function rowY(j) { return j * o.RH + (hsh(j, 9, o.seed) - 0.5) * o.jy; }
  function wallX(k, j, off) { return k * o.P + off + (hsh(k, j, o.seed + 1) - 0.5) * o.amp; }
  function slant(k, j) { return (hsh(k, j, o.seed + 2) - 0.5) * 2 * o.slant; }
  function warp(x, y) { return [x + o.wx * Math.sin(y / 120 + x / 500), y + o.wy * Math.sin(x / 190 + 1.3 * Math.sin(y / 300)) + o.wy * 0.4 * Math.sin(x / 61 + y / 140)]; }
  return function (x0, y0, x1, y1) {
    var out = [], m = o.wy * 1.5 + o.jy, j0 = Math.floor((y0 - m) / o.RH) - 1, j1 = Math.floor((y1 + m) / o.RH) + 1;
    for (var j = j0; j <= j1; j++) {
      var yt = rowY(j), yb = rowY(j + 1), off = hsh(j, 5, o.seed) * o.P, k0 = Math.floor((x0 - off) / o.P) - 1, k1 = Math.floor((x1 - off) / o.P) + 1;
      for (var k = k0; k <= k1; k++) {
        var xa = wallX(k, j, off), xb = wallX(k + 1, j, off), sa = slant(k, j), sb = slant(k + 1, j), p = [], i;
        for (i = 0; i <= o.N; i++) p.push(warp(xa + sa + (xb + sb - xa - sa) * i / o.N, yt));
        for (i = 0; i <= o.N; i++) p.push(warp(xb - sb + (xa - sa - xb + sb) * i / o.N, yb));
        out.push({ id: k + ':' + j, k: k, j: j, x: xa, y: yt, len: xb - xa, h: yb - yt, poly: p, warp: warp });
      }
    }
    return out;
  };
}
/* loose, flat animal cells scattered on the slide (cheek cells) */
function cheekCells(x0, y0, x1, y1) {
  var G = 100, out = [], i0 = Math.floor(x0 / G) - 1, i1 = Math.floor(x1 / G) + 1, j0 = Math.floor(y0 / G) - 1, j1 = Math.floor(y1 / G) + 1;
  for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
    if (hsh(i, j, 31) >= 0.5) continue;
    var mx = (i + 0.15 + 0.7 * hsh(i, j, 32)) * G, my = (j + 0.15 + 0.7 * hsh(i, j, 33)) * G, r = 26.5 + 8 * hsh(i, j, 34), a1 = TAU * hsh(i, j, 35), a2 = TAU * hsh(i, j, 36), a3 = TAU * hsh(i, j, 37), p = [];
    for (var n = 0; n < 30; n++) { var th = n / 30 * TAU, rr = r * (1 + 0.09 * Math.cos(2 * th + a1) + 0.055 * Math.cos(3 * th + a2) + 0.03 * Math.cos(5 * th + a3)); p.push([mx + rr * Math.cos(th), my + rr * Math.sin(th)]); }
    out.push({ id: i + ':' + j, i: i, j: j, cx: mx, cy: my, r: r, poly: p });
  }
  return out;
}

/* painters: g is a canvas context, T = { s: pixels per micrometre, X(), Y() } */
function paintOnion(g, T, cells) {
  var s = T.s, i, n, c, p, d = Math.min(4, Math.max(1.2, 1.5 * s));
  g.beginPath(); for (i = 0; i < cells.length; i++) trace(g, T, cells[i].poly);
  g.fillStyle = 'rgba(228,186,86,.30)'; g.fill();
  if (s > 0.6) {                                   /* granular cytoplasm lining the wall, seen at high power */
    g.fillStyle = 'rgba(120,80,24,.30)'; g.beginPath();
    for (i = 0; i < cells.length; i++) { c = cells[i]; for (n = 0; n < 36; n++) { var u = hsh(c.k * 131 + n, c.j, 41), w = hsh(c.k * 131 + n, c.j, 42), dd = w * w * 0.42; p = c.warp(c.x + 6 + u * (c.len - 12), hsh(c.k * 131 + n, c.j, 43) < 0.5 ? c.y + 3 + dd * c.h : c.y + c.h - 3 - dd * c.h); g.rect(T.X(p[0]), T.Y(p[1]), d, d); } }
    g.fill();
  }
  g.beginPath(); for (i = 0; i < cells.length; i++) trace(g, T, cells[i].poly);
  g.strokeStyle = 'rgba(110,72,20,.85)'; g.lineWidth = Math.max(1.1, 2.6 * s); g.stroke();
  for (i = 0; i < cells.length; i++) {             /* nucleus, stained brown by the iodine */
    c = cells[i]; p = c.warp(c.x + (0.2 + 0.6 * hsh(c.k, c.j, 21)) * c.len, c.y + (hsh(c.k, c.j, 22) < 0.5 ? 0.3 : 0.7) * c.h);
    g.fillStyle = 'rgba(150,80,18,.92)'; g.beginPath(); g.ellipse(T.X(p[0]), T.Y(p[1]), Math.max(1.1, 11 * s), Math.max(0.9, 7.5 * s), (hsh(c.k, c.j, 23) - 0.5) * 0.8, 0, TAU); g.fill();
    if (s > 0.6) { g.fillStyle = 'rgba(80,40,8,.9)'; g.beginPath(); g.arc(T.X(p[0] + 2.5), T.Y(p[1] - 1), 2.2 * s, 0, TAU); g.fill(); }
  }
}
function paintPond(g, T, cells) {
  var s = T.s, i, n, c, p;
  g.beginPath(); for (i = 0; i < cells.length; i++) trace(g, T, cells[i].poly);
  g.fillStyle = s < 0.17 ? 'rgba(120,180,76,.55)' : 'rgba(176,216,128,.34)'; g.fill();
  if (s >= 0.17) {                                 /* chloroplasts: green discs, mostly close to the cell wall */
    var r = Math.max(0.9, 2.6 * s);
    g.fillStyle = '#4f9e2c'; g.beginPath();
    for (i = 0; i < cells.length; i++) {
      c = cells[i]; var N = 15 + Math.floor(hsh(c.k, c.j, 50) * 12);
      for (n = 0; n < N; n++) {
        var u = hsh(c.k * 131 + n, c.j, 51), v = hsh(c.k * 131 + n, c.j, 52), w = hsh(c.k * 131 + n, c.j, 53), m = 5.5, x, y;
        if (w < 0.36) { x = c.x + m + u * (c.len - 2 * m); y = v < 0.5 ? c.y + m : c.y + c.h - m; }
        else if (w < 0.6) { x = u < 0.5 ? c.x + m + 1 : c.x + c.len - m - 1; y = c.y + m + v * (c.h - 2 * m); }
        else { x = c.x + m + u * (c.len - 2 * m); y = c.y + m + v * (c.h - 2 * m); }
        p = c.warp(x, y); g.moveTo(T.X(p[0]) + r, T.Y(p[1])); g.arc(T.X(p[0]), T.Y(p[1]), r, 0, TAU);
      }
    }
    g.fill();
    if (s > 1) { g.strokeStyle = 'rgba(30,84,20,.55)'; g.lineWidth = 1; g.stroke(); }
  }
  g.beginPath(); for (i = 0; i < cells.length; i++) trace(g, T, cells[i].poly);
  g.strokeStyle = 'rgba(64,104,44,.9)'; g.lineWidth = Math.max(1.1, 3.2 * s); g.stroke();
}
function paintCheek(g, T, cells) {
  var s = T.s, i, n, c, d = Math.min(4, Math.max(1.1, 1.3 * s));
  for (i = 0; i < cells.length; i++) {
    c = cells[i];
    g.beginPath(); trace(g, T, c.poly); g.fillStyle = 'rgba(118,156,222,.30)'; g.fill();
    if (s > 0.6) { g.fillStyle = 'rgba(60,90,170,.28)'; g.beginPath(); for (n = 0; n < 44; n++) { var rr = c.r * 0.86 * Math.sqrt(hsh(c.i * 131 + n, c.j, 61)), th = TAU * hsh(c.i * 131 + n, c.j, 62); g.rect(T.X(c.cx + rr * Math.cos(th)), T.Y(c.cy + rr * Math.sin(th)), d, d); } g.fill(); }
    g.beginPath(); trace(g, T, c.poly); g.strokeStyle = 'rgba(52,84,168,.72)'; g.lineWidth = Math.max(0.9, 1.1 * s); g.stroke();
    if (s > 0.3 && hsh(c.i, c.j, 63) < 0.4) { var a = TAU * hsh(c.i, c.j, 64), q = c.r * 0.62; g.beginPath(); g.moveTo(T.X(c.cx + q * Math.cos(a) - q * 0.6 * Math.sin(a)), T.Y(c.cy + q * Math.sin(a) + q * 0.6 * Math.cos(a))); g.quadraticCurveTo(T.X(c.cx + q * 0.75 * Math.cos(a)), T.Y(c.cy + q * 0.75 * Math.sin(a)), T.X(c.cx + q * Math.cos(a) + q * 0.6 * Math.sin(a)), T.Y(c.cy + q * Math.sin(a) - q * 0.6 * Math.cos(a))); g.strokeStyle = 'rgba(52,84,168,.35)'; g.stroke(); }
    var nx = c.cx + (hsh(c.i, c.j, 65) - 0.5) * 10, ny = c.cy + (hsh(c.i, c.j, 66) - 0.5) * 10;
    g.fillStyle = 'rgba(28,44,132,.93)'; g.beginPath(); g.ellipse(T.X(nx), T.Y(ny), Math.max(1.1, 5.2 * s), Math.max(1, 4.3 * s), TAU * hsh(c.i, c.j, 67), 0, TAU); g.fill();
  }
}
/* stage micrometer: a 1 mm scale engraved on a slide, 100 divisions of 0.01 mm. Its lines hang down from y = 0. */
function paintMic(g, T) {
  var s = T.s, i;
  g.strokeStyle = 'rgba(30,34,40,.5)'; g.lineWidth = Math.max(1.2, 5 * s); g.beginPath(); g.arc(T.X(500), T.Y(0), 760 * s, 0, TAU); g.stroke();
  g.strokeStyle = '#1b1f25'; g.lineWidth = Math.min(5, Math.max(1, 1.5 * s)); g.beginPath();
  for (i = 0; i <= 100; i++) { if (!(i % 10 === 0 || (i % 5 === 0 && 50 * s >= 4) || 10 * s >= 2.4)) continue; var x = T.X(i * 10); g.moveTo(x, T.Y(0)); g.lineTo(x, T.Y(0) + (i % 10 === 0 ? 92 : i % 5 === 0 ? 66 : 46) * s); }
  g.stroke();
  var fs = Math.min(34 * s, 34);
  if (fs >= 7) { g.fillStyle = '#1b1f25'; g.font = '500 ' + fs.toFixed(1) + 'px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; for (i = 0; i <= 10; i++) g.fillText(i === 10 ? '1.0 mm' : i === 0 ? '0' : (i / 10).toFixed(1), T.X(i * 100), T.Y(0) + 100 * s); }
}
var SL = {
  onion: { name: 'Onion epidermis', stain: 'stained with iodine solution', what: 'length', bg: '#f5efd8', cells: tissue({ seed: 100, RH: 62, jy: 14, P: 300, amp: 110, slant: 18, N: 5, wx: 5, wy: 7 }), paint: paintOnion, lo: 200, hi: 400, typ: 'Onion epidermal cells are typically about 0.2 to 0.4 mm (200 to 400 µm) long' },
  cheek: { name: 'Human cheek cells', stain: 'stained with methylene blue', what: 'width', bg: '#eef1f7', cells: cheekCells, paint: paintCheek, lo: 50, hi: 70, typ: 'Human cheek cells are typically about 60 µm (0.06 mm) across' },
  pond: { name: 'Pondweed leaf', stain: 'mounted in water, no stain', what: 'length', bg: '#f2f6e8', cells: tissue({ seed: 200, RH: 38, jy: 6, P: 110, amp: 36, slant: 4, N: 2, wx: 2, wy: 3 }), paint: paintPond, lo: 80, hi: 140, typ: 'Pondweed (Elodea) leaf cells are typically roughly 0.1 mm (100 µm) long' },
  mic: { name: 'Stage micrometer', stain: '1 mm scale, 100 divisions of 0.01 mm', bg: '#eef0ee', cells: null, paint: paintMic }
};

function sketch(sk, dl) {
  var ink = 'fill="none" stroke="#2b2f36" stroke-width="1.6" stroke-linejoin="round"', thin = 'stroke="#2b2f36" stroke-width="1"', tx = 'font-family="Inter, sans-serif" font-size="11" fill="#2b2f36"', body, lab;
  if (sk === 'cheek') { body = '<path d="M30 58 C28 34 66 20 104 24 C140 28 168 40 162 64 C156 88 118 98 82 94 C50 90 32 80 30 58 Z" ' + ink + '/><ellipse cx="98" cy="60" rx="10" ry="8" ' + ink + '/>'; lab = [[150, 42, 'cell membrane', 26], [106, 58, 'nucleus', 58], [128, 80, 'cytoplasm', 90]]; }
  else if (sk === 'pond') { body = '<rect x="28" y="30" width="136" height="60" rx="3" ' + ink + '/>' + [[44, 40], [70, 38], [98, 41], [128, 39], [150, 52], [142, 82], [116, 81], [86, 79], [56, 80], [40, 62]].map(function (p) { return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="6" ry="4" ' + ink + '/>'; }).join(''); lab = [[150, 31, 'cell wall', 26], [154, 52, 'chloroplast', 58], [104, 62, 'cytoplasm', 90]]; }
  else { body = '<path d="M28 60 L40 36 L150 33 L164 58 L152 84 L38 86 Z" ' + ink + '/><ellipse cx="66" cy="70" rx="10" ry="7" ' + ink + '/>'; lab = [[140, 34, 'cell wall', 26], [74, 68, 'nucleus', 58], [120, 74, 'cytoplasm', 90]]; }
  return '<svg viewBox="0 0 290 128" role="img" aria-label="Pencil drawing of the cell with ruled label lines" style="width:100%;max-width:330px;height:auto;display:block;background:#fbfaf5;border-radius:10px">' + body +
    lab.map(function (l) { return '<line x1="' + l[0] + '" y1="' + l[1] + '" x2="204" y2="' + l[3] + '" ' + thin + '/><text x="208" y="' + (l[3] + 4) + '" ' + tx + '>' + l[2] + '</text>'; }).join('') +
    '<line x1="28" y1="108" x2="164" y2="108" ' + thin + '/><line x1="28" y1="103" x2="28" y2="113" ' + thin + '/><line x1="164" y1="103" x2="164" y2="113" ' + thin + '/><text x="96" y="123" text-anchor="middle" ' + tx + '>' + dl + ' mm</text></svg>';
}

L.add({
  id: 'bio-microscope',
  title: 'Microscope and magnification',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Focus a light microscope on plant and animal cells, measure the image of a cell and use the magnification to calculate its actual size.', a: 'Calibrate an eyepiece graticule with a stage micrometer for each objective lens, then use it to measure cells in micrometres.' },
  theory: { o: 'magnification = image size ÷ actual size, so <b>actual size = image size ÷ magnification</b>. For a microscope, total magnification = eyepiece lens × objective lens. Cells are small, so their sizes are given in micrometres: 1 mm = 1000 µm.', a: 'The divisions of an eyepiece graticule have no units of their own, and the size they stand for changes with the objective lens. A stage micrometer is a slide with a 1 mm scale divided into 100 divisions of 0.01 mm (10 µm). If n eyepiece units match a length x on the stage micrometer, <b>1 eyepiece unit = x ÷ n</b>. Then actual size = number of eyepiece units × that calibration value.' },
  apparatus: { o: ['light microscope with ×4, ×10 and ×40 objective lenses and a ×10 eyepiece lens', 'prepared slides: onion epidermis (iodine solution), human cheek cells (methylene blue), pondweed leaf (water)', 'transparent ruler marked in mm, laid on the image', 'calculator'], a: ['light microscope with ×4, ×10 and ×40 objective lenses and a ×10 eyepiece lens', 'eyepiece graticule (scale of 100 divisions inside the eyepiece)', 'stage micrometer (1 mm scale, 100 divisions of 0.01 mm)', 'prepared slides: onion epidermis (iodine solution), human cheek cells (methylene blue), pondweed leaf (water)'] },
  method: { o: ['Choose a slide. Start with the ×4 objective lens, the lowest power.', 'Turn the coarse focus slowly until the cells appear, then use the fine focus to make the image sharp. Set the light so the image is clear.', 'Change to a higher power objective lens if the cells look small. Refocus with the fine focus only, and turn up the light.', 'Drag the slide (or use the Slide buttons) until the pointer in the centre is on one whole cell. The ruler then lies along that cell with its zero at the left-hand end.', 'Read the image length in mm from the magnified ruler and record it.', 'Work out the magnification (eyepiece × objective). Calculate actual length = image length ÷ magnification, and type it into the table in mm and in µm.', 'Measure at least five cells on each slide and compare your mean with the typical size.', 'Then find the magnification of the drawing shown under the table.'], a: ['Put the stage micrometer on the stage. Focus on it with the ×4 objective lens: coarse focus first, then fine focus.', 'Drag the slide until the stage micrometer scale meets the eyepiece scale. Look along the two scales for lines that coincide (tap the view to move the second magnifier).', 'Count the eyepiece units between two coinciding lines and the length on the stage micrometer between the same lines. Enter them and calculate the value of 1 eyepiece unit in µm.', 'Repeat the calibration for the ×10 and ×40 objective lenses. Use only the fine focus at ×40.', 'Change to a slide of cells and focus. Move the slide until the pointer is on one whole cell lying along the scale.', 'Read the eyepiece scale at both ends of the cell and record the readings.', 'Convert each length to µm with your calibration for that objective lens and type it into the table.', 'Measure at least five cells on each slide. Compare your mean with the typical size and consider the uncertainty.'] },
  safety: ['Always start with the lowest power objective lens: it has the widest field of view and is furthest from the slide.', 'Never use the coarse focus with the ×40 objective lens. The lens is very close to the slide and can crack the cover slip.', 'Lower a cover slip at an angle with a mounted needle so that no air bubbles are trapped.', 'Iodine solution and methylene blue stain skin and clothes: wear eye protection and wipe up spills.', 'Take cheek cells only with a clean cotton bud, and put the used bud and slide straight into disinfectant.', 'Carry a microscope with two hands. If it has a mirror instead of a lamp, never point the mirror at the Sun.'],
  setup: function (b, ctx) {
    var C = b.col, A = b.art, AL = b.level === 'a', INK = '#14181d', MARK = '#00695f', host = (ctx && ctx.frame && ctx.frame.main) || document;
    var narrow = (window.innerWidth || 1000) < 620;
    var SW = narrow ? 400 : 680, SH = narrow ? 624 : 440, cx = narrow ? 200 : 196, cy = narrow ? 214 : 222, R = 180, ZM = 5;
    var LENS = narrow ? [{ x: 16, y: 440, w: 368, h: 74 }, { x: 16, y: 540, w: 368, h: 74 }] : [{ x: 396, y: 250, w: 272, h: 76 }, { x: 396, y: 356, w: 272, h: 76 }];
    /* micrometres for one division of the scale: 1 mm of image at O Level, 1 eyepiece unit at A Level.
       At A Level the real objectives are not exactly their nominal power, which is why the graticule has to be calibrated. */
    var U = AL ? { 4: 25.3, 10: 9.7, 40: 2.46 } : { 4: 25, 10: 10, 40: 2.5 };
    var DOF = { 4: 1.4, 10: 0.42, 40: 0.09 }, BK = { 4: 3, 10: 7, 40: 22 }, LK = { 4: 1.7, 10: 1, 40: 0.42 };
    var gx0 = cx - 100, SMAX = AL ? 100 : 160;
    var st, views, F0, PF, seen, warn = '', specKey = '', cal = {};
    var spec = document.createElement('canvas'), lensC = document.createElement('canvas'), pool = [document.createElement('canvas'), document.createElement('canvas')];
    var KEY = 'ev_lab_bio_microscope';
    function loadCal() { try { cal = (JSON.parse(localStorage.getItem(KEY) || '{}') || {}).cal || {}; } catch (e) { cal = {}; } }
    function saveCal() { try { localStorage.setItem(KEY, JSON.stringify({ cal: cal })); } catch (e) {} }
    function fresh() {
      st = { slide: AL ? 'mic' : 'onion', obj: 4, coarse: 24, fine: 0, light: 5, tap: 60 };
      views = { onion: { x: b.rand(-2500, 2500), y: b.rand(-2500, 2500) }, cheek: { x: b.rand(-2500, 2500), y: b.rand(-2500, 2500) }, pond: { x: b.rand(-2500, 2500), y: b.rand(-2500, 2500) }, mic: { x: 500 + b.rand(250, 600) * (Math.random() < 0.5 ? -1 : 1), y: b.rand(-420, -220) } };
      F0 = { onion: b.rand(42, 60), cheek: b.rand(42, 60), pond: b.rand(42, 60), mic: b.rand(42, 60) };
      PF = { 4: 0, 10: b.rand(-0.3, 0.3), 40: b.rand(-0.3, 0.3) };
      seen = {}; warn = ''; specKey = '';
    }
    fresh(); if (AL) loadCal();
    function sc() { return 2 / U[st.obj]; }                    /* stage pixels per micrometre */
    function blurPx() { var d = Math.abs(st.coarse + st.fine * 0.04 - F0[st.slide] - PF[st.obj]); return Math.min(28, BK[st.obj] * Math.max(0, d - DOF[st.obj])); }
    function lightFx() { var E = st.light * LK[st.obj]; return { dark: clamp((3.2 - E) / 3.2 * 0.9, 0, 0.85), wash: clamp((E - 7.2) / 9.8 * 0.75, 0, 0.75) }; }
    /* the cell under the pointer, with the stage x of the two places where the scale line crosses its edge */
    function target() {
      var sl = SL[st.slide]; if (!sl.cells) return null;
      var v = views[st.slide], cs = sl.cells(v.x - 2, v.y - 2, v.x + 2, v.y + 2), hit = null, i;
      for (i = 0; i < cs.length; i++) if (inside(cs[i].poly, v.x, v.y)) hit = cs[i];
      if (!hit) return null;
      var sp = span(hit.poly, v.x, v.y), lo = Infinity, hi = -Infinity; if (!isFinite(sp[0]) || !isFinite(sp[1])) return null;
      for (i = 0; i < hit.poly.length; i++) { lo = Math.min(lo, hit.poly[i][0]); hi = Math.max(hi, hit.poly[i][0]); }
      /* a box-shaped plant cell must be crossed from end wall to end wall, not through a side wall */
      var ends = hit.len == null || (sp[2] === 0 && sp[3] === hit.poly.length / 2);
      return { cell: hit, L: cx + (sp[0] - v.x) * sc(), R: cx + (sp[1] - v.x) * sc(), um: sp[1] - sp[0], full: hi - lo, ends: ends };
    }
    function render(cv, w, h, ux, uy, s) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var g = cv.getContext('2d'), sl = SL[st.slide], T = { s: s, X: function (x) { return (x - ux) * s + w / 2; }, Y: function (y) { return (y - uy) * s + h / 2; } };
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = sl.bg; g.fillRect(0, 0, w, h); g.lineJoin = 'round'; g.lineCap = 'butt';
      sl.paint(g, T, sl.cells ? sl.cells(ux - w / 2 / s, uy - h / 2 / s, ux + w / 2 / s, uy + h / 2 / s) : null);
    }
    /* draws src out of focus: shrink it in halving steps, then stretch it back (works in every browser) */
    function soft(g, src, dx, dy, dw, dh, amt) {
      if (amt < 0.6) { g.drawImage(src, dx, dy, dw, dh); return; }
      var f = 1 + amt * 0.9, w = Math.max(2, Math.round(src.width / f)), h = Math.max(2, Math.round(src.height / f)), cur = src, cw = src.width, ch = src.height, i = 0, t, tg, nw, nh;
      do { nw = Math.max(w, Math.ceil(cw / 2)); nh = Math.max(h, Math.ceil(ch / 2)); t = pool[i++ % 2]; t.width = nw; t.height = nh; tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh); cur = t; cw = nw; ch = nh; } while (cw > w || ch > h);
      while (cw * 2 < src.width) { nw = cw * 2; nh = ch * 2; t = pool[i++ % 2]; t.width = nw; t.height = nh; tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh); cur = t; cw = nw; ch = nh; }
      g.imageSmoothingEnabled = true; g.drawImage(cur, 0, 0, cw, ch, dx, dy, dw, dh);
    }
    function shade(g, x, y, w, h, lt) { if (lt.dark > 0) { g.fillStyle = 'rgba(0,0,0,' + lt.dark.toFixed(3) + ')'; g.fillRect(x, y, w, h); } if (lt.wash > 0) { g.fillStyle = 'rgba(255,255,255,' + lt.wash.toFixed(3) + ')'; g.fillRect(x, y, w, h); } }
    function scale0(tg) { return AL ? gx0 : (tg ? tg.L : cx - 90); }      /* stage x of division 0 */

    b.stageSize(SW, SH);
    var slideOpts = (AL ? [['mic', 'Stage micrometer (for calibrating)']] : []).concat([['onion', 'Onion epidermis (iodine solution)'], ['cheek', 'Human cheek cells (methylene blue)'], ['pond', 'Pondweed leaf (no stain)']]);
    var cSlide = b.control({ id: 'slide', label: 'Slide on the stage', type: 'select', options: slideOpts, value: st.slide, onChange: function (v) { st.slide = v; warn = ''; advise(); } });
    var cObj = b.control({ id: 'obj', label: 'Objective lens (eyepiece is ×10)', type: 'select', options: [[4, '×4 (low power)'], [10, '×10 (medium power)'], [40, '×40 (high power)']], value: 4, onChange: function (v) { st.obj = v; warn = ''; advise(); } });
    var cCoarse = b.control({ id: 'coarse', label: 'Coarse focus', type: 'range', min: 0, max: 100, step: 1, value: st.coarse, onChange: function (v) { st.coarse = v; warn = st.obj === 40 ? 'Careful: at ×40 the objective lens is very close to the slide. Use only the fine focus, or the lens may crack the cover slip.' : ''; advise(); } });
    var cFine = b.control({ id: 'fine', label: 'Fine focus', type: 'range', min: -50, max: 50, step: 1, value: 0, onChange: function (v) { st.fine = v; warn = ''; advise(); } });
    var cLight = b.control({ id: 'light', label: 'Light (lamp brightness)', type: 'range', min: 1, max: 10, step: 1, value: 5, onChange: function (v) { st.light = v; warn = ''; advise(); } });

    /* ---------- the drawing ---------- */
    function drawScale(g, tg) {
      var x0 = scale0(tg), d, x, big;
      g.save(); g.strokeStyle = INK; g.fillStyle = INK; g.font = '8px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!AL) { g.fillStyle = 'rgba(255,255,255,.36)'; g.fillRect(x0 - 5, cy, SMAX * 2 + 10, 20); g.lineWidth = 0.8; g.strokeStyle = 'rgba(20,24,29,.55)'; g.strokeRect(x0 - 5, cy, SMAX * 2 + 10, 20); g.strokeStyle = INK; g.fillStyle = INK; }
      g.lineWidth = 0.9; g.beginPath(); g.moveTo(x0, cy); g.lineTo(x0 + SMAX * 2, cy); g.stroke();
      for (d = 0; d <= SMAX; d++) {
        x = x0 + d * 2; big = d % 10 === 0;
        g.globalAlpha = big || d % 5 === 0 ? 1 : 0.45; g.lineWidth = big ? 1 : 0.6; g.beginPath(); g.moveTo(x, cy); g.lineTo(x, cy + (AL ? -1 : 1) * (big ? 9 : d % 5 === 0 ? 6 : 3)); g.stroke();
        if (big) { g.globalAlpha = 1; g.fillText(String(d), x, cy + (AL ? -14 : 14)); }
      }
      g.globalAlpha = 1;
      /* the pointer in the centre of the field of view, and marks at the two ends of the cell under it */
      var dir = AL ? 1 : -1; g.fillStyle = st.slide === 'mic' ? 'rgba(0,0,0,0)' : MARK; g.beginPath(); g.moveTo(cx, cy + dir * 2); g.lineTo(cx - 4, cy + dir * 10); g.lineTo(cx + 4, cy + dir * 10); g.closePath(); g.fill();
      if (tg) { g.strokeStyle = MARK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(tg.L, cy + dir * 1); g.lineTo(tg.L, cy + dir * 8); g.moveTo(tg.R, cy + dir * 1); g.lineTo(tg.R, cy + dir * 8); g.stroke(); }
      g.restore();
    }
    /* a magnified strip of the image and the scale. at = stage x at the centre of the strip, mark = stage x to point at */
    function lens(g, m, title, at, tg, mark, bl, lt) {
      var s = sc(), v = views[st.slide], by = m.y + m.h * (AL ? 0.6 : 0.4), x0 = scale0(tg), d, x, big, mid;
      render(lensC, m.w * 2, m.h * 2, v.x + (at - cx) / s, v.y + (m.y + m.h / 2 - by) / (s * ZM), s * ZM * 2);
      g.save(); g.beginPath(); if (g.roundRect) g.roundRect(m.x, m.y, m.w, m.h, 8); else g.rect(m.x, m.y, m.w, m.h); g.clip();
      soft(g, lensC, m.x, m.y, m.w, m.h, bl * ZM * 2); shade(g, m.x, m.y, m.w, m.h, lt);
      function X(dv) { return m.x + m.w / 2 + (x0 + dv * 2 - at) * ZM; }
      if (!AL) { g.fillStyle = 'rgba(255,255,255,.36)'; g.fillRect(X(0) - 25, by, SMAX * 2 * ZM + 50, m.h); }
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(Math.max(m.x, X(0) - (AL ? 0 : 25)), by); g.lineTo(Math.min(m.x + m.w, X(SMAX) + (AL ? 0 : 25)), by); g.stroke();
      g.font = '11px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (d = Math.max(0, Math.ceil((at - m.w / 2 / ZM - x0) / 2) - 1); d <= Math.min(SMAX, Math.floor((at + m.w / 2 / ZM - x0) / 2) + 1); d++) {
        x = X(d); big = d % 10 === 0; mid = d % 5 === 0;
        g.lineWidth = big ? 1.5 : 1; g.beginPath(); g.moveTo(x, by); g.lineTo(x, by + (AL ? -1 : 1) * (big ? 19 : mid ? 14 : 9)); g.stroke();
        if (mid) g.fillText(String(d), x, by + (AL ? -28 : 28));
      }
      if (mark != null) { var mx = m.x + m.w / 2 + (mark - at) * ZM, dir = AL ? 1 : -1; g.fillStyle = MARK; g.beginPath(); g.moveTo(mx, by + dir * 2); g.lineTo(mx - 6, by + dir * 13); g.lineTo(mx + 6, by + dir * 13); g.closePath(); g.fill(); }
      g.restore();
      A.rect(g, m.x, m.y, m.w, m.h, null, C.rim, 8);
      A.label(g, title, m.x + m.w / 2, m.y - 10, { align: 'center', size: 11 });
    }
    /* side view of the microscope: shows the objective in use, the stage moving with the focus and the lamp */
    function scope(g) {
      var o = st.obj, len = o === 4 ? 14 : o === 10 ? 22 : 32, band = { 4: '#e04b4b', 10: '#f0b429', 40: '#59a8ff' }, ys = 160 - (st.coarse + st.fine * 0.04 - 50) * 0.1, lit = 0.25 + 0.075 * st.light, X = 506;
      A.rect(g, X - 62, 204, 150, 8, C.dark, C.metal, 3); A.rect(g, X + 66, 56, 12, 148, C.dark, C.metal, 2); A.rect(g, X, 56, 72, 10, C.dark, C.metal, 2);
      A.rect(g, X - 10, 44, 20, 62, '#3a424d', C.metal, 2); A.rect(g, X - 7, 22, 14, 22, C.metal, null, 2); A.rect(g, X - 18, 106, 36, 6, C.metal, null, 2);
      [[4, 14], [10, 22], [40, 32]].filter(function (p) { return p[0] !== o; }).forEach(function (p, i) { g.save(); g.translate(X + 8, 109); g.rotate(-(0.62 + i * 0.5)); g.fillStyle = '#5a6470'; g.fillRect(-4, 2, 8, p[1] - 3); g.fillStyle = band[p[0]]; g.fillRect(-4, p[1] - 5, 8, 3); g.restore(); });
      A.rect(g, X - 6, 112, 12, len, C.metal); A.rect(g, X - 6, 112 + len - 6, 12, 3, band[o]);
      g.save(); g.fillStyle = 'rgba(240,180,41,' + (0.06 + 0.045 * st.light).toFixed(3) + ')'; g.beginPath(); g.moveTo(X - 6, 190); g.lineTo(X + 6, 190); g.lineTo(X + 3, ys + 5); g.lineTo(X - 3, ys + 5); g.closePath(); g.fill(); g.restore();
      A.rect(g, X - 40, ys, 34, 5, C.metal); A.rect(g, X + 6, ys, 44, 5, C.metal); A.rect(g, X + 50, ys + 1, 16, 3, C.metal); A.rect(g, X - 22, ys - 3, 44, 3, 'rgba(200,228,255,.75)');
      A.circle(g, X, 196, 6, 'rgba(240,180,41,' + lit.toFixed(2) + ')', C.gold);
      A.circle(g, X + 72, 150, 10, C.dark, C.metal); A.line(g, [[X + 72, 150], [X + 72 + 9 * Math.cos(st.coarse * 0.3), 150 + 9 * Math.sin(st.coarse * 0.3)]], C.ink, 1.4);
      A.circle(g, X + 72, 178, 6, C.dark, C.metal); A.line(g, [[X + 72, 178], [X + 72 + 5 * Math.cos(st.fine * 0.2), 178 + 5 * Math.sin(st.fine * 0.2)]], C.ink, 1.2);
      A.leader(g, 'eyepiece lens ×10', X - 22, 30, X - 7, 32, { size: 11 });
      A.leader(g, 'objective lens ×' + o, X - 30, 122, X - 6, 112 + len / 2, { size: 11, color: C.ink });
      A.leader(g, 'slide', X - 50, ys - 12, X - 20, ys - 2, { size: 11 }); A.leader(g, 'stage', X - 50, ys + 14, X - 38, ys + 3, { size: 11 });
      A.leader(g, 'lamp', X - 50, 196, X - 7, 196, { size: 11 });
      A.leader(g, 'coarse focus', X + 92, 142, X + 80, 146, { size: 11 }); A.leader(g, 'fine focus', X + 92, 186, X + 77, 181, { size: 11 });
    }
    b.draw(function (g) {
      var s = sc(), v = views[st.slide], bl = blurPx(), lt = lightFx(), tg = target(), isMic = st.slide === 'mic', sl = SL[st.slide];
      var key = [st.slide, st.obj, v.x.toFixed(2), v.y.toFixed(2)].join('|');
      if (key !== specKey) { render(spec, R * 4, R * 4, v.x, v.y, s * 2); specKey = key; }
      A.circle(g, cx, cy, R + 5, '#000');
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
      soft(g, spec, cx - R, cy - R, R * 2, R * 2, bl * 2); shade(g, cx - R, cy - R, R * 2, R * 2, lt);
      var vg = g.createRadialGradient(cx, cy, R * 0.72, cx, cy, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.36)'); g.fillStyle = vg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
      drawScale(g, tg); g.restore();
      A.circle(g, cx, cy, R, null, C.rim);
      A.label(g, 'View through the eyepiece', cx, narrow ? 16 : 22, { align: 'center', color: C.ink, bold: true });
      A.label(g, sl.name + ': ' + sl.stain, cx, cy + R + 16, { align: 'center', size: 11 });
      if (isMic) {
        lens(g, LENS[0], 'Magnified: the scales at eyepiece division 0', gx0, null, null, bl, lt);
        lens(g, LENS[1], 'Magnified: near division ' + st.tap + ' (tap the view to move it)', gx0 + st.tap * 2, null, null, bl, lt);
      } else if (tg) {
        lens(g, LENS[0], AL ? 'Magnified: left-hand end of the cell' : 'Magnified: left-hand end (zero of the ruler)', tg.L, tg, tg.L, bl, lt);
        lens(g, LENS[1], AL ? 'Magnified: right-hand end of the cell' : 'Magnified: right-hand end. Read the ruler / mm', tg.R, tg, tg.R, bl, lt);
      } else {
        lens(g, LENS[0], 'Magnified view: put the pointer on a cell', cx - 40, null, null, bl, lt);
        lens(g, LENS[1], AL ? 'Eyepiece scale / eyepiece units' : 'Ruler / mm', cx + 40, null, null, bl, lt);
      }
      if (!narrow) scope(g);
    });

    /* ---------- moving the slide ---------- */
    function bound() { var v = views[st.slide]; if (st.slide === 'mic') { v.x = clamp(v.x, -600, 1600); v.y = clamp(v.y, -700, 700); } else { v.x = clamp(v.x, -4000, 4000); v.y = clamp(v.y, -4000, 4000); } }
    function snapMic() {            /* when the two scales are brought together they settle with a pair of lines in step */
      var v = views.mic, s = sc(), step = 10 * s * 2 >= 2.4 ? 10 : 50, xz = v.x + (gx0 - cx) / s, xl = clamp(Math.round(xz / step) * step, 0, 1000);
      if (Math.abs(v.y) * s <= 30) { v.y = 0; if (Math.abs(xz - xl) * s <= 12) v.x += xl - xz; }
    }
    function nudge(dx, dy) { var v = views[st.slide], s = sc(); v.x += dx / s; v.y += dy / s; bound(); if (st.slide === 'mic') snapMic(); warn = ''; advise(); }
    var drag = null;
    b.onPointer(function (x, y, kind) {
      if (kind === 'down') { drag = Math.pow(x - cx, 2) + Math.pow(y - cy, 2) <= R * R ? { x: x, y: y, moved: 0 } : null; return; }
      if (!drag) return;
      if (kind === 'drag') { var v = views[st.slide], s = sc(); v.x -= (x - drag.x) / s; v.y -= (y - drag.y) / s; drag.moved += Math.abs(x - drag.x) + Math.abs(y - drag.y); drag.x = x; drag.y = y; bound(); }
      if (kind === 'up') { if (st.slide === 'mic') { if (drag.moved < 4) st.tap = clamp(Math.round((x - gx0) / 2), 0, 100); else snapMic(); } drag = null; warn = ''; advise(); }
    });

    /* ---------- advice under the stage: what a teacher would say looking over the student's shoulder ---------- */
    function advise() {
      var bl = blurPx(), lt = lightFx(), what = AL ? 'eyepiece scale' : 'ruler';
      if (warn) { b.note(warn, 'bad'); return; }
      if (bl >= 27.5) { b.note(st.obj === 40 ? 'Nothing is in focus. It is very hard to find the focus at ×40: go back to the ×4 or ×10 objective lens, focus there, then return to ×40.' : 'Nothing is in focus yet. Turn the coarse focus slowly until shapes appear.', 'gold'); return; }
      if (bl > 0.5 && Math.abs(st.fine) >= 50) { b.note('The fine focus has reached the end of its travel. Turn it back to the middle (0). ' + (st.obj === 40 ? 'Then go back to the ×10 objective lens, refocus there and return to ×40.' : 'Then move the coarse focus a little and try again.'), 'gold'); return; }
      if (bl > 0.5) { b.note(st.obj === 40 ? 'Nearly there. At ×40 use only the fine focus.' : bl > 6 ? 'Shapes are appearing. Keep turning the coarse focus slowly.' : 'Nearly sharp. Finish with the fine focus.', 'gold'); return; }
      if (lt.dark > 0.2) { b.note('The image is in focus but dim. ' + (st.obj === 40 ? 'A high power objective lens lets less light through, so turn up the light.' : 'Turn up the light.'), 'gold'); return; }
      if (lt.wash > 0.3) { b.note('The image is in focus, but the light is too bright and the glare hides the detail. Turn the light down.', 'gold'); return; }
      if (st.slide === 'mic') {
        if (views.mic.y === 0) { seen[st.obj] = 1; b.note('The two scales are lined up at ×' + st.obj + '. Look along them for two lines that coincide, as far apart as possible, then fill in the calibration for this objective lens.', 'ok'); }
        else b.note('The stage micrometer is in focus. Drag the slide until its scale meets the eyepiece scale.', 'ok');
        return;
      }
      var tg = target();
      if (tg && !tg.ends) { b.note('In focus. The ' + what + ' leaves this cell through a side wall. Move the slide up or down a little so that it lies along the middle of the cell.', 'gold'); return; }
      b.note(tg ? 'In focus. The pointer is on a cell: read the ' + what + ' in the magnified views, then record it.' : 'In focus. Now drag the slide until the pointer in the centre is on one cell.', 'ok');
    }

    /* ---------- taking a reading ---------- */
    function half(v) { return Math.round((v + b.noise(0.12)) * 2) / 2; }
    b.action('Record this cell', function () {
      var bl = blurPx(), lt = lightFx(), tg = target(), sl = SL[st.slide];
      if (st.slide === 'mic') { b.note('The stage micrometer is only for calibrating. Enter what you see in the calibration box, then change to a slide of cells.', 'bad'); return; }
      if (bl > 0.5) { b.note('The image is not in focus, so the edges of the cell are blurred and cannot be measured. Focus first.', 'bad'); return; }
      if (lt.dark > 0.2 || lt.wash > 0.3) { b.note(lt.dark > 0.2 ? 'The image is too dim to see the edges of the cell clearly. Turn up the light.' : 'The light is too bright to see the edges of the cell clearly. Turn it down.', 'bad'); return; }
      if (!tg) { b.note('The pointer is not on a cell. Drag the slide until the pointer in the centre is on one cell.', 'bad'); return; }
      if (tg.L < cx - R + 5 || tg.R > cx + R - 5) { b.note('You cannot see both ends of this cell. Move the slide, or use a lower power objective lens.', 'bad'); return; }
      var e1 = (tg.L - gx0) / 2, e2 = (tg.R - gx0) / 2, len = (tg.R - tg.L) / 2;
      if (AL && (e1 < 0 || e2 > 100)) { b.note('The cell does not lie completely on the eyepiece scale. Move the slide so that both ends are on the scale, or use a lower power objective lens.', 'bad'); return; }
      if (!AL && len > SMAX) { b.note('The image of this cell is longer than the ruler. Use a lower power objective lens.', 'bad'); return; }
      if (!tg.ends) { b.note('The ' + (AL ? 'scale' : 'ruler') + ' leaves this cell through a side wall, so it does not measure the whole length. Move the slide up or down until it lies along the middle of the cell, from end wall to end wall.', 'bad'); return; }
      if (st.slide === 'cheek' && tg.um < 0.86 * tg.full) { b.note('The ' + (AL ? 'scale' : 'ruler') + ' does not cross the widest part of this cell. Move the slide up or down a little.', 'bad'); return; }
      var id = st.slide + '|' + st.obj + '|' + tg.cell.id;
      if (b.rows().some(function (r) { return r.cid === id; })) { b.note('You have already measured this cell with this objective lens. Choose a different cell so that your mean is from separate cells.', 'bad'); return; }
      b.record(AL ? { slide: sl.name.replace(/ /g, '\u00a0'), sk: st.slide, cid: id, obj: st.obj, e1: half(e1), e2: half(e2), um: '' } : { slide: sl.name.replace(/ /g, '\u00a0'), sk: st.slide, cid: id, obj: st.obj, img: half(len), mm: '', um: '' });
      var man = host.querySelector('#lb-manual');
      if (man && man.checked) b.note('Read the ' + (AL ? 'eyepiece scale at both ends of the cell' : 'ruler at the right-hand end of the cell') + ' in the magnified views and type your reading in the box above the table.', 'gold');
      else if (len < 10) b.note('Recorded, but the image of this cell covers only about ' + Math.round(len) + ' divisions, so the percentage uncertainty is large. A higher power objective lens gives a bigger image and a more precise measurement.', 'gold');
      else b.note(AL ? 'Recorded. Now convert the length to µm with your calibration for the ×' + st.obj + ' objective lens and type it into the table.' : 'Recorded. Now calculate the actual length (image length ÷ magnification) and type it into the table in mm and in µm.', 'ok');
    }, { gold: true, id: 'record' });
    b.action('Slide ←', function () { nudge(14, 0); }, { id: 'left' }); b.action('Slide →', function () { nudge(-14, 0); }, { id: 'right' });
    b.action('Slide ↑', function () { nudge(0, 14); }, { id: 'up' }); b.action('Slide ↓', function () { nudge(0, -14); }, { id: 'down' });

    /* ---------- checking the student's calculation for one row ---------- */
    function verdict(r) {
      var um = num(r.um);
      if (AL) {
        var n = r.e2 - r.e1, c = cal[r.obj];
        if (!isFinite(um)) return { text: '', msg: '' };
        if (!c) return { text: 'calibrate ×' + r.obj + ' first', msg: 'Calibrate the eyepiece graticule for the ×' + r.obj + ' objective lens first. Without it the eyepiece units cannot be changed into µm.' };
        var want = n * c.u;
        if (near(um, want, 0.025)) return { ok: 1, text: '✓ correct', msg: 'Correct: ' + b.fmt(n, 1) + ' eyepiece units × ' + b.sig(c.u, 3) + ' µm = ' + b.sig(want, 3) + ' µm.' };
        return { text: '✗ try again', msg: near(um, n / c.u, 0.03) ? 'Multiply, do not divide: length = eyepiece units × the value of 1 eyepiece unit.' : near(um, want / 1000, 0.03) ? 'That is the length in mm. Give it in µm (1 mm = 1000 µm).' : 'Not quite. Length = ' + b.fmt(n, 1) + ' eyepiece units × your calibration for ×' + r.obj + ' (' + b.sig(c.u, 3) + ' µm per unit).' };
      }
      var M = 10 * r.obj, mmT = r.img / M, mm = num(r.mm), okMm = near(mm, mmT, 0.03), okUm = near(um, mmT * 1000, 0.03);
      if (!isFinite(mm) && !isFinite(um)) return { text: '', msg: '' };
      if (isFinite(mm) && !okMm) return { text: '✗ check mm', msg: near(mm, r.img * M, 0.03) ? 'You multiplied by the magnification. Actual size = image size ÷ magnification.' : near(mm, r.img / r.obj, 0.03) ? 'Use the total magnification: eyepiece ×10 × objective ×' + r.obj + ' = ×' + M + '.' : near(mm, mmT * 1000, 0.03) ? 'That is the length in µm. In mm it is 1000 times smaller.' : 'Not quite. Actual length = image length ÷ magnification = ' + b.fmt(r.img, 1) + ' mm ÷ ' + M + '. Give 2 or 3 significant figures.' };
      if (isFinite(um) && !okUm) return { text: '✗ check µm', msg: near(um, mmT, 0.03) ? 'That is still in mm. 1 mm = 1000 µm, so multiply by 1000.' : 'Not quite. 1 mm = 1000 µm, so multiply the length in mm by 1000.' };
      if (okMm && okUm) return { ok: 1, text: '✓ correct', msg: 'Correct: ' + b.fmt(r.img, 1) + ' mm ÷ ' + M + ' = ' + b.sig(mmT, 3) + ' mm = ' + b.sig(mmT * 1000, 3) + ' µm.' };
      return { text: okMm ? '✓ mm, now µm' : '✓ µm, now mm', msg: okMm ? 'The length in mm is correct. Now give it in µm (1 mm = 1000 µm).' : 'The length in µm is correct. Now give it in mm as well.' };
    }

    /* ---------- A Level: the calibration box (above the table, because it is done first) ---------- */
    var calBox = AL ? b.panel('Calibrating the eyepiece graticule') : null;
    function drawCal() {
      if (!calBox) return;
      var h = '<p class="small muted" style="margin:0">With the stage micrometer in focus and the scales lined up, find two lines that coincide. Enter the number of eyepiece units between them and the length on the stage micrometer between the same lines (each small division is 0.01 mm). Do this for each objective lens.</p>';
      [4, 10, 40].forEach(function (o) {
        var c = cal[o] || {};
        h += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.88rem"><b style="min-width:2.4em">×' + o + '</b><input class="lbIn" type="number" step="any" min="0" id="lb-cal-e-' + o + '" value="' + (c.e || '') + '" style="width:72px" aria-label="eyepiece units at ×' + o + '"> eyepiece units = <input class="lbIn" type="number" step="any" min="0" id="lb-cal-mm-' + o + '" value="' + (c.mm || '') + '" style="width:78px" aria-label="length on the stage micrometer in mm at ×' + o + '"> mm on the stage micrometer, so 1 eyepiece unit = <input class="lbIn" type="number" step="any" min="0" id="lb-cal-u-' + o + '" value="' + (c.u || '') + '" style="width:78px" aria-label="micrometres for one eyepiece unit at ×' + o + '"> µm <button type="button" class="btn sm" data-cal="' + o + '" id="lb-cal-chk-' + o + '">Check</button></div><div class="lbNote' + (c.u ? ' ok' : '') + '" id="lb-cal-res-' + o + '"' + (c.u ? '' : ' hidden') + '>' + (c.u ? '✓ Calibrated: at ×' + o + ', 1 eyepiece unit = ' + b.sig(c.u, 3) + ' µm.' : '') + '</div>';
      });
      calBox.innerHTML = h;
    }
    if (calBox) {
      drawCal();
      calBox.addEventListener('click', function (ev) {
        var bt = ev.target.closest('[data-cal]'); if (!bt) return;
        var o = parseInt(bt.getAttribute('data-cal'), 10), e = num(calBox.querySelector('#lb-cal-e-' + o).value), mm = num(calBox.querySelector('#lb-cal-mm-' + o).value), u = num(calBox.querySelector('#lb-cal-u-' + o).value), res = calBox.querySelector('#lb-cal-res-' + o), msg = '', ok = false;
        if (!(e > 0) || !(mm > 0) || !(u > 0)) msg = 'Type all three numbers for the ×' + o + ' objective lens.';
        else if (!seen[o] && !cal[o]) msg = 'First look at the stage micrometer through the ×' + o + ' objective lens: focus on it and line up the two scales.';
        else if (e < 20) msg = 'Use lines that are further apart, at least 20 eyepiece units. The more divisions you count, the smaller the percentage uncertainty.';
        else if (!near(mm * 1000 / e, U[o], 0.025)) msg = near(mm * 10 / e, U[o], 0.025) || near(mm * 100 / e, U[o], 0.025) ? 'Give the length on the stage micrometer in mm: each small division is 0.01 mm and each numbered division is 0.1 mm.' : 'Those two lines do not coincide at ×' + o + '. Line up the scales, then look in the magnified views for lines that meet exactly, and count again.';
        else if (!near(u, mm * 1000 / e, 0.02)) msg = near(u, mm / e, 0.02) ? 'That is the value in mm. Change it to µm: 1 mm = 1000 µm.' : 'Your counts are right, but check the calculation: 1 eyepiece unit = length on the stage micrometer ÷ number of eyepiece units, in µm.';
        else { ok = true; cal[o] = { e: e, mm: mm, u: u }; saveCal(); msg = '✓ Calibrated: at ×' + o + ', 1 eyepiece unit = ' + b.sig(u, 3) + ' µm.'; }
        res.hidden = false; res.className = 'lbNote ' + (ok ? 'ok' : 'bad'); res.textContent = msg;
        if (ok) { patch(); drawTask(); }
      });
    }

    /* ---------- results ---------- */
    var chk = { id: 'chk', head: 'Check', text: true, calc: function (r) { return verdict(r).text; } };
    var colsO = [{ id: 'slide', head: 'Slide', text: true }, { id: 'M', head: 'Magnification', text: true, calc: function (r) { return '10\u00a0×\u00a0' + r.obj + '\u00a0=\u00a0×' + 10 * r.obj; } },
      { id: 'img', head: 'Image length / mm', dp: 1, read: { tol: 0.5, hint: 'The zero of the ruler is at the left-hand end of the cell. Read the ruler at the marker in the right-hand magnified view, to the nearest 0.5 mm.' } },
      { id: 'mm', head: 'Actual length / mm', edit: true, placeholder: 'you calculate' }, { id: 'um', head: 'Actual length / µm', edit: true, placeholder: 'you calculate' }, chk];
    var colsA = [{ id: 'slide', head: 'Slide', text: true }, { id: 'objT', head: 'Objective', text: true, calc: function (r) { return '×' + r.obj; } },
      { id: 'e1', head: 'Left end / epu', dp: 1, read: { tol: 0.5, hint: 'Read the eyepiece scale at the marker in the left-hand magnified view, to the nearest 0.5 of a division.' } },
      { id: 'e2', head: 'Right end / epu', dp: 1, read: { tol: 0.5, hint: 'Read the eyepiece scale at the marker in the right-hand magnified view, to the nearest 0.5 of a division.' } },
      { id: 'n', head: 'Length / epu', dp: 1, calc: function (r) { return r.e2 - r.e1; } }, { id: 'um', head: 'Actual length / µm', edit: true, placeholder: 'you calculate' }, chk];
    var cols = AL ? colsA : colsO, chkAt = cols.length - 1;
    b.table({ columns: cols, title: AL ? 'Results table (epu = eyepiece units)' : 'Results table', empty: AL ? 'No cells measured yet. Calibrate the eyepiece graticule, then put the pointer on a cell and record it.' : 'No cells measured yet. Focus the microscope, put the pointer on a cell and record it.' });
    var tbl = host.querySelector('.lbTable');
    /* the kit redraws the table only when rows are added or removed, so refresh the Check cells ourselves after typing */
    function patch() { if (!tbl) return; var rs = b.rows(), trs = tbl.querySelectorAll('tr'); rs.forEach(function (r, i) { var td = trs[i + 1] && trs[i + 1].children[chkAt]; if (td) td.textContent = verdict(r).text; }); }
    if (tbl) tbl.addEventListener('change', function (ev) {
      var inp = ev.target.closest('[data-edit]'); if (!inp) return;
      var r = b.rows()[parseInt(inp.getAttribute('data-edit'), 10)]; if (!r) return;
      var v = verdict(r); patch(); if (v.msg) b.note(v.msg, v.ok ? 'ok' : v.text.charAt(0) === '✓' ? 'gold' : 'bad'); drawTask();
    });

    b.conclusion(function (rows) {
      if (!rows.length) return '<span class="muted">Your mean cell size for each slide appears here once you have measured some cells and worked out their actual lengths.</span>';
      var h = [], todo = 0;
      ['onion', 'cheek', 'pond'].forEach(function (k) {
        var rs = rows.filter(function (r) { return r.sk === k; }), sl = SL[k]; if (!rs.length) return;
        var good = rs.filter(function (r) { return verdict(r).ok; }), vals = good.map(function (r) { return num(r.um); });
        todo += rs.length - good.length;
        if (good.length < 3) { h.push('<b>' + sl.name + '</b>: ' + good.length + ' of ' + rs.length + ' cell' + (rs.length === 1 ? '' : 's') + ' with a correct actual ' + sl.what + '. A mean needs at least three.'); return; }
        var mean = vals.reduce(function (a, v) { return a + v; }, 0) / vals.length, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
        var t = '<b>' + sl.name + '</b>: mean actual ' + sl.what + ' of ' + vals.length + ' cells = <b>' + b.sig(mean, 3) + ' µm</b> (' + b.sig(mean / 1000, 3) + ' mm), range ' + b.sig(lo, 3) + ' to ' + b.sig(hi, 3) + ' µm. ' + sl.typ + ', so your mean is ' + (mean >= sl.lo && mean <= sl.hi ? 'in good agreement.' : mean < sl.lo ? 'on the small side. Check that you measured whole cells.' : 'on the large side. Check that you measured single cells.');
        if (AL) { var pu = good.reduce(function (a, r) { return a + 100 / r.n; }, 0) / good.length; t += ' Each end is read to ±0.5 of a division, so each length is uncertain by ±1 eyepiece unit. For these cells that is a percentage uncertainty of about ±' + b.sig(pu, 2) + '% on average.'; }
        if (vals.length < 5) t += ' Measure at least five cells for a more reliable mean.';
        h.push(t);
      });
      if (todo) h.push('<span class="muted">' + todo + ' cell' + (todo === 1 ? ' is' : 's are') + ' left out because the actual size is missing or not yet correct.</span>');
      return h.join('<br><br>');
    });

    /* ---------- magnification of a drawing ---------- */
    var drawBox = b.panel('Magnification of a drawing');
    function drawTask() {
      var rs = b.rows(), pick = null, idx = -1, i;
      for (i = rs.length - 1; i >= 0; i--) if (verdict(rs[i]).ok) { pick = rs[i]; idx = i; break; }
      if (!pick) { drawBox.innerHTML = '<p class="small muted" style="margin:0">Measure a cell and work out its actual size first. Then you will be asked for the magnification of a drawing of that cell.</p>'; return; }
      var um = num(pick.um), sl = SL[pick.sk] || SL.onion, dl = 46 + (Math.round(um * 7) + idx * 13) % 70, want = dl / (um / 1000);
      if (drawBox.getAttribute('data-k') === idx + '|' + um) return;
      drawBox.setAttribute('data-k', idx + '|' + um);
      drawBox.innerHTML = sketch(pick.sk, dl) + '<p style="margin:0;font-size:.9rem">You draw the last cell you measured (' + sl.name.toLowerCase() + ', actual ' + sl.what + ' ' + b.sig(um, 3) + ' µm). In your drawing the cell is <b>' + dl + ' mm</b> ' + (sl.what === 'width' ? 'wide' : 'long') + '. Calculate the magnification of your drawing.</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:.9rem">Magnification = × <input class="lbIn" type="number" step="any" min="0" id="lb-drawmag" style="width:110px" aria-label="magnification of the drawing"><button type="button" class="btn sm gold" id="lb-drawchk">Check</button></div><div class="lbNote" id="lb-drawres" hidden></div>' +
        '<p class="small muted" style="margin:0">The drawing follows the rules: a sharp pencil, clear unbroken lines, no shading, and label lines drawn with a ruler that do not cross.</p>';
      drawBox.querySelector('#lb-drawchk').addEventListener('click', function () {
        var a = num(drawBox.querySelector('#lb-drawmag').value), res = drawBox.querySelector('#lb-drawres'), ok = near(a, want, 0.03), msg;
        if (!isFinite(a)) msg = 'Type your answer first.';
        else if (ok) msg = '✓ Correct. Magnification = size of drawing ÷ actual size = ' + dl + ' mm ÷ ' + b.sig(um / 1000, 3) + ' mm = ×' + b.sig(want, 2) + '. A magnification has no unit.';
        else if (near(a, dl / um, 0.03)) msg = 'Both lengths must be in the same unit before you divide. Change ' + b.sig(um, 3) + ' µm to mm (or ' + dl + ' mm to µm) first.';
        else if (near(a, 1 / want, 0.03) || near(a, um / dl, 0.03)) msg = 'It is the other way up: magnification = size of drawing ÷ actual size.';
        else msg = 'Not quite. Magnification = size of drawing ÷ actual size, with both in the same unit. Give 2 or 3 significant figures.';
        res.hidden = false; res.className = 'lbNote ' + (ok ? 'ok' : 'bad'); res.textContent = msg;
      });
    }
    drawTask();
    b.onChange = function () { drawBox.removeAttribute('data-k'); drawTask(); };

    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The image is measured with a ruler to the nearest 0.5 mm.', ok: 1, why: 'This is a large percentage of a small image.' },
        { t: 'The edge of a cell is not sharp, so its ends are hard to judge.', ok: 1, why: 'The length measured is uncertain.' },
        { t: 'One cell may not be typical of the tissue.', ok: 1, why: 'Cells of the same type vary in size.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'A light microscope was used.', ok: 0, why: 'It is the right instrument for cells of this size.' },
        { t: 'The specimen was stained.', ok: 0, why: 'Staining makes the structures visible.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Calibrate the eyepiece graticule with a stage micrometer at each magnification.', ok: 1, why: 'Lengths are measured in real units.' },
        { t: 'Measure several cells and take the mean.', ok: 1, why: 'Variation between cells is allowed for.' },
        { t: 'Use the highest magnification at which the whole cell can be seen.', ok: 1, why: 'The image is larger, so its percentage uncertainty is smaller.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Estimate the size by eye.', ok: 0, why: 'An estimate cannot be checked or repeated.' },
        { t: 'Use the same calibration for every objective lens.', ok: 0, why: 'Each objective needs its own calibration.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why the eyepiece graticule must be calibrated again for each objective lens.', a: 'The graticule is inside the eyepiece, so its scale always looks the same size. The image of the specimen is magnified by a different amount by each objective lens, so one eyepiece division covers a different actual length each time. It has no fixed units until it is compared with the known divisions of a stage micrometer.', marks: 2 },
      { q: 'With a ×40 objective lens, 80 eyepiece units line up with 20 divisions of a stage micrometer. Each stage micrometer division is 0.01 mm. A chloroplast is 2 eyepiece units long. Calculate its length in µm.', a: '20 × 0.01 mm = 0.20 mm = 200 µm. 1 eyepiece unit = 200 ÷ 80 = 2.5 µm. Length of chloroplast = 2 × 2.5 = 5 µm.', marks: 3 },
      { q: 'A cell is 12 eyepiece units long with the ×10 objective lens. Each end is read to ±0.5 of a division. Calculate the percentage uncertainty in the length and suggest how to reduce it.', a: 'The uncertainty in the length is ±1 unit (0.5 at each end), so the percentage uncertainty = 1 ÷ 12 × 100 = 8.3%. Use the ×40 objective lens: the same cell then covers about 48 units, so the percentage uncertainty falls to about 2%. Measuring several cells and taking a mean also helps.', marks: 3 },
      { q: 'The pondweed leaf was mounted in water, but the cheek cells were stained with methylene blue. Explain why.', a: 'Most cell contents are colourless and transparent, so there is little contrast. A stain is taken up by some structures more than others (methylene blue stains the nucleus dark blue), which makes them visible. Pondweed cells already contain green chloroplasts and have clear cell walls, so they can be seen without a stain.', marks: 2 },
      { q: 'State four features of a good low-power plan drawing of a specimen.', a: 'Any four: drawn with a sharp pencil in clear, continuous lines; no shading or colour; shows the outlines of the tissues only, with no individual cells; tissues in the correct proportions; large, using at least half of the space; label lines drawn with a ruler, not crossing and without arrowheads; a title and the magnification or a scale.', marks: 4 }
    ] : [
      { q: 'A cell is 0.25 mm long. Give its length in micrometres (µm).', a: '1 mm = 1000 µm, so 0.25 mm = 0.25 × 1000 = 250 µm.', marks: 1 },
      { q: 'In a photomicrograph the image of a cell is 45 mm long. The magnification is ×150. Calculate the actual length of the cell in µm.', a: 'Actual size = image size ÷ magnification = 45 ÷ 150 = 0.30 mm. 0.30 mm × 1000 = 300 µm.', marks: 3 },
      { q: 'Why were the onion cells stained with iodine solution and the cheek cells with methylene blue?', a: 'Most parts of a cell are colourless and transparent, so they are hard to see. A stain colours some structures more than others, for example the nucleus, so they stand out clearly against the rest of the cell.', marks: 2 },
      { q: 'Why should you always start with the lowest power objective lens?', a: 'It gives the widest field of view, so the specimen is easy to find, and it is easiest to focus. It is also furthest from the slide, so there is less risk of the lens hitting the slide.', marks: 2 },
      { q: 'State three rules for making a good biological drawing.', a: 'Any three: use a sharp pencil; draw clear, continuous lines with no sketching; no shading or colour; make the drawing large, at least half of the space; keep the parts in the correct proportions; draw label lines with a ruler, touching the structure, not crossing and without arrowheads; give a title and the magnification.', marks: 3 }
    ]);

    b.onReset(function () {
      fresh(); if (AL) { cal = {}; saveCal(); drawCal(); }
      cSlide.set(st.slide); cObj.set(4); cCoarse.set(st.coarse); cFine.set(0); cLight.set(5); drawBox.removeAttribute('data-k'); advise();
    });
    advise();
  }
});
})();
