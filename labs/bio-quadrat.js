/* EduVerse lab: sampling with quadrats (A Level).
   A 20 m × 20 m field holds a few thousand plants of six species. The student places quadrats at random coordinates,
   counts each species, estimates the populations and works out Simpson's index of diversity for two habitats.
   A third field has a hedge along one side, for a belt transect across the gradient. */
(function () {
"use strict";
var L = window.EVLab, TAU = 6.2832, SIDE = 20, AREA = SIDE * SIDE;
var SP = [{ name: 'Buttercup', col: '#ffd400' }, { name: 'Daisy', col: '#ffffff' }, { name: 'Dandelion', col: '#ff9f1a' }, { name: 'Clover', col: '#46d47f' }, { name: 'Plantain', col: '#c9a36b' }, { name: 'Nettle', col: '#4db6ac' }];

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function simpson(n) { var N = n.reduce(function (a, v) { return a + v; }, 0), s = 0; if (!N) return NaN; n.forEach(function (v) { s += Math.pow(v / N, 2); }); return 1 - s; }

/* the three fields. sp: one entry per species (null = absent). n plants, of which a fraction cl grow in nc clumps of spread sd (m).
   den(x): density per m² at x metres from the hedge, for the transect field. Fixed seeds, so the field is the same every visit. */
var HAB = {
  meadow: { name: 'Ungrazed meadow', short: 'Meadow', seed: 7341, bg: '#16351f', sp: [{ n: 1280, cl: 0.6, nc: 9, sd: 2.4 }, { n: 1040, cl: 0.5, nc: 11, sd: 1.6 }, { n: 560, cl: 0, nc: 0, sd: 0 }, { n: 880, cl: 0.7, nc: 8, sd: 1.5 }, { n: 400, cl: 0.3, nc: 6, sd: 2 }, { n: 240, cl: 0.9, nc: 3, sd: 1.3 }] },
  path: { name: 'Trampled path edge', short: 'Path edge', seed: 2917, bg: '#1b3120', path: [8.6, 11.4], sp: [null, { n: 480, cl: 0.6, nc: 7, sd: 1.6 }, { n: 200, cl: 0, nc: 0, sd: 0 }, { n: 120, cl: 0.8, nc: 3, sd: 1.2 }, { n: 1800, cl: 0.25, nc: 8, sd: 2.5 }, null] },
  hedge: { name: 'Hedge to open field (belt transect)', short: 'Transect', seed: 5528, bg: '#16351f', transect: true, sp: [
    { den: function (x) { return 0.4 + 3.6 * Math.exp(-Math.pow((x - 6) / 4, 2)); }, max: 4 }, { den: function (x) { return 4.2 * (1 - Math.exp(-Math.max(0, x - 3) / 5)); }, max: 4.2 }, { den: function () { return 0.9; }, max: 0.9 },
    { den: function (x) { return 3.2 * (1 - Math.exp(-Math.max(0, x - 5) / 5)); }, max: 3.2 }, { den: function (x) { return 0.3 + 0.07 * x; }, max: 1.7 }, { den: function (x) { return 9 * Math.exp(-x / 3); }, max: 9 }] }
};
function build(h) {
  if (h.pts) return h;
  var R = rng(h.seed), occ = {}, i, n, t, x, y, c;
  h.pts = []; h.tot = [0, 0, 0, 0, 0, 0]; h.bucket = []; for (i = 0; i < AREA; i++) h.bucket.push([]);
  function gauss() { var u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * R()); }
  function free(px, py) { var gx = Math.floor(px * 10), gy = Math.floor(py * 10), a, b2, cell, k; for (a = gx - 1; a <= gx + 1; a++) for (b2 = gy - 1; b2 <= gy + 1; b2++) { cell = occ[a + ',' + b2]; if (cell) for (k = 0; k < cell.length; k++) if (Math.pow(cell[k][0] - px, 2) + Math.pow(cell[k][1] - py, 2) < 0.0072) return false; } return true; }
  h.sp.forEach(function (s, k) {
    if (!s) return;
    var cl = [], N = s.n;
    if (s.den) { N = 0; for (i = 0; i < 200; i++) N += s.den((i + 0.5) / 10) * 0.1 * SIDE; N = Math.round(N); }
    for (i = 0; i < (s.nc || 0); i++) cl.push([R() * SIDE, R() * SIDE]);
    for (n = 0; n < N; n++) for (t = 0; t < 60; t++) {
      if (s.den) { x = R() * SIDE; if (R() * s.max > s.den(x)) continue; y = R() * SIDE; }
      else if (cl.length && R() < s.cl) { c = cl[Math.floor(R() * cl.length)]; x = c[0] + gauss() * s.sd; y = c[1] + gauss() * s.sd; }
      else { x = R() * SIDE; y = R() * SIDE; }
      if (x < 0 || x >= SIDE || y < 0 || y >= SIDE) continue;
      if (h.path && y > h.path[0] && y < h.path[1] && R() < 0.85) continue;      /* little grows on the worn path itself */
      if (!free(x, y)) continue;
      var p = [x, y, k], key = Math.floor(x * 10) + ',' + Math.floor(y * 10); (occ[key] = occ[key] || []).push(p);
      h.pts.push(p); h.tot[k]++; h.bucket[Math.floor(y) * SIDE + Math.floor(x)].push(p); break;
    }
  });
  h.D = simpson(h.tot);
  return h;
}
function within(h, x0, y0, side) {
  var out = [], bx, by, i, list;
  for (by = Math.floor(y0); by <= Math.floor(y0 + side - 1e-9); by++) for (bx = Math.floor(x0); bx <= Math.floor(x0 + side - 1e-9); bx++) { list = h.bucket[by * SIDE + bx] || []; for (i = 0; i < list.length; i++) if (list[i][0] >= x0 && list[i][0] < x0 + side && list[i][1] >= y0 && list[i][1] < y0 + side) out.push(list[i]); }
  return out;
}
/* one small symbol for each species: different shapes as well as colours */
function glyph(g, k, x, y, r) {
  var i, a;
  g.save(); g.translate(x, y);
  if (k === 0) { g.fillStyle = SP[0].col; for (i = 0; i < 5; i++) { a = i * TAU / 5 - 1.57; g.beginPath(); g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.45, 0, TAU); g.fill(); } g.fillStyle = '#a87400'; g.beginPath(); g.arc(0, 0, r * 0.26, 0, TAU); g.fill(); }
  else if (k === 1) { g.strokeStyle = SP[1].col; g.lineWidth = Math.max(1, r * 0.24); g.lineCap = 'round'; g.beginPath(); for (i = 0; i < 10; i++) { a = i * TAU / 10; g.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); g.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); } g.stroke(); g.fillStyle = '#ffd400'; g.beginPath(); g.arc(0, 0, r * 0.36, 0, TAU); g.fill(); }
  else if (k === 2) { g.fillStyle = SP[2].col; g.beginPath(); for (i = 0; i < 24; i++) { a = i * TAU / 24; var rr = i % 2 ? r : r * 0.6; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.fillStyle = '#b85c00'; g.beginPath(); g.arc(0, 0, r * 0.24, 0, TAU); g.fill(); }
  else if (k === 3) { g.fillStyle = SP[3].col; for (i = 0; i < 3; i++) { a = i * TAU / 3 - 1.57; g.beginPath(); g.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.48, 0, TAU); g.fill(); } g.fillStyle = '#0f4a2a'; g.beginPath(); g.arc(0, 0, r * 0.16, 0, TAU); g.fill(); }
  else if (k === 4) { g.fillStyle = SP[4].col; for (i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5 + 0.3); g.beginPath(); g.ellipse(r * 0.55, 0, r * 0.48, r * 0.2, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#5a3516'; g.beginPath(); g.arc(0, 0, r * 0.24, 0, TAU); g.fill(); }
  else { g.fillStyle = SP[5].col; for (i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + 0.785); g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.45, -r * 0.3); g.lineTo(r, 0); g.lineTo(r * 0.45, r * 0.3); g.closePath(); g.fill(); g.restore(); } }
  g.restore();
}

L.add({
  id: 'bio-quadrat',
  title: 'Sampling with quadrats',
  papers: { a: 'Paper 3 (Advanced Practical Skills) and Paper 5 (Planning, Analysis and Evaluation)' },
  aim: 'Use random sampling with quadrats to estimate the population of each plant species in a field, calculate Simpson’s index of diversity for two habitats, and use a belt transect to show how abundance changes across a gradient.',
  theory: 'A sample must be random to avoid bias. Estimated population = mean number per quadrat × (area of field ÷ area of quadrat). Simpson’s index of diversity <b>D = 1 − Σ(n/N)²</b>, where n is the number of individuals of one species and N is the total number of individuals of all species. D lies between 0 and 1: a value near 1 means many species with no single species dominating.',
  apparatus: ['frame quadrats, 0.5 m × 0.5 m and 1 m × 1 m', 'two 20 m tape measures laid at right angles along two sides of the field', 'random number table or calculator', 'identification key for the plants', 'a 20 m tape for the belt transect'],
  method: ['Choose a habitat and a quadrat size. Keep the same size for every quadrat in that habitat.', 'Press Random coordinates to get two random numbers. They are the x and y coordinates, in metres, of the bottom left-hand corner of the quadrat.', 'Move the quadrat to those coordinates with the sliders, or tap the field. A position you pick yourself is not random.', 'Count the plants of each species inside the quadrat and record them. Tick "I will read the scales myself" to type your own counts and have them checked.', 'Repeat for at least 10 quadrats. Watch the running mean: when it stops changing, you have enough.', 'Use the totals to estimate each population and to calculate Simpson’s index of diversity. Then sample the second habitat and compare.', 'Belt transect: choose the hedge field. Place the quadrat beside the tape every 1 m or 2 m from the hedge, record each one and study the graph.'],
  safety: ['Use random numbers for every quadrat. Choosing where to put it, or throwing it, gives a biased sample.', 'Decide a rule for plants on the edge of the frame and keep to it, for example count a plant only if it is rooted inside the frame.', 'Use the same size of quadrat for every sample in a habitat so that the counts can be compared.', 'Wear gloves near nettles and brambles, cover cuts, and wash your hands after fieldwork.', 'Do not trample or pick the plants you are studying, and leave the site as you found it.'],
  setup: function (b, ctx) {
    var C = b.col, A = b.art, host = (ctx && ctx.frame && ctx.frame.main) || document;
    var narrow = (window.innerWidth || 1000) < 620;
    var SW = narrow ? 400 : 680, SH = narrow ? 640 : 440, FX = narrow ? 40 : 50, FY = narrow ? 12 : 14, FS = narrow ? 344 : 380, PM = FS / SIDE;
    var VX = narrow ? 16 : 462, VY = narrow ? 426 : 40, VS = narrow ? 170 : 200, LX = narrow ? 204 : 462, LY = narrow ? 436 : 288;
    var st = { hab: 'meadow', side: 1, x: 0, y: 0 }, rnd = null, maps = {};
    Object.keys(HAB).forEach(function (k) { build(HAB[k]); });
    function hab() { return HAB[st.hab]; }
    function qy() { return hab().transect ? 10 : st.y; }
    function fx(x) { return FX + x * PM; } function fy(y) { return FY + FS - y * PM; }
    function f1(v) { return String(parseFloat(v.toFixed(1))); }
    function counts(list) { var n = [0, 0, 0, 0, 0, 0]; list.forEach(function (p) { n[p[2]]++; }); return n; }

    b.stageSize(SW, SH);
    var cHab = b.control({ id: 'hab', label: 'Habitat', type: 'select', options: [['meadow', HAB.meadow.name], ['path', HAB.path.name], ['hedge', HAB.hedge.name]], value: 'meadow', onChange: function (v) { st.hab = v; rnd = null; limits(); tell(); } });
    var cSize = b.control({ id: 'size', label: 'Quadrat', type: 'select', options: [[1, '1 m × 1 m'], [0.5, '0.5 m × 0.5 m']], value: 1, onChange: function (v) { st.side = v; rnd = null; limits(); tell(); } });
    var cX = b.control({ id: 'x', label: 'x coordinate', type: 'range', min: 0, max: 19, step: 0.5, value: 0, unit: 'm', dp: 1, onChange: function (v) { st.x = v; tell(); } });
    var cY = b.control({ id: 'y', label: 'y coordinate', type: 'range', min: 0, max: 19, step: 0.5, value: 0, unit: 'm', dp: 1, onChange: function (v) { st.y = v; tell(); } });
    var rd = b.readout('Random numbers (x, y)');
    function limits() {             /* the sliders move in steps of one quadrat width and keep the quadrat inside the field */
      [cX, cY].forEach(function (c) { c.el.step = String(st.side); c.el.max = String(SIDE - st.side); });
      st.x = Math.min(SIDE - st.side, Math.floor(st.x / st.side) * st.side); st.y = Math.min(SIDE - st.side, Math.floor(st.y / st.side) * st.side);
      cX.set(st.x); cY.set(st.y); cY.disable(!!hab().transect); cX.el.previousSibling.firstChild.nodeValue = hab().transect ? 'Distance from the hedge: ' : 'x coordinate: ';
      rd.set(rnd ? f1(rnd.x) + ', ' + f1(rnd.y) : '–');
    }

    /* ---------- the drawing ---------- */
    function fieldMap(k) {          /* the whole field, drawn once: every plant as a faint dot */
      if (maps[k]) return maps[k];
      var h = HAB[k], cv = document.createElement('canvas'), g = cv.getContext('2d'), i, p, S = FS * 2; cv.width = cv.height = S;
      g.fillStyle = h.bg; g.fillRect(0, 0, S, S);
      if (h.transect) { var gr = g.createLinearGradient(0, 0, S * 0.45, 0); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
      if (h.path) { g.fillStyle = '#4a3a28'; g.fillRect(0, S - h.path[1] / SIDE * S, S, (h.path[1] - h.path[0]) / SIDE * S); }
      for (i = 0; i <= SIDE; i++) { g.fillStyle = i % 5 === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.06)'; g.fillRect(Math.round(i / SIDE * S) - (i === SIDE ? 1 : 0), 0, 1, S); g.fillRect(0, Math.round(i / SIDE * S) - (i === SIDE ? 1 : 0), S, 1); }
      g.globalAlpha = 0.5; for (i = 0; i < h.pts.length; i++) { p = h.pts[i]; g.fillStyle = SP[p[2]].col; g.fillRect(p[0] / SIDE * S - 1.5, S - p[1] / SIDE * S - 1.5, 3, 3); }
      return (maps[k] = cv);
    }
    b.draw(function (g) {
      var h = hab(), y0 = qy(), i, rows = b.rows().filter(function (r) { return r.hk === st.hab; }), sidePx = st.side * PM;
      g.drawImage(fieldMap(st.hab), FX, FY, FS, FS); A.rect(g, FX, FY, FS, FS, null, C.rim);
      for (i = 0; i <= SIDE; i += 2) { A.label(g, String(i), fx(i), FY + FS + 10, { align: 'center', size: 10 }); if (!h.transect) A.label(g, String(i), FX - 6, fy(i), { align: 'right', size: 10 }); }
      A.label(g, h.transect ? 'distance from the hedge / m' : 'x / m', FX + FS / 2, FY + FS + 27, { align: 'center', size: 11 });
      if (h.transect) {
        g.save(); g.fillStyle = '#0d5a2c'; for (i = 0; i < 16; i++) { g.beginPath(); g.arc(FX - 12 + (i % 2) * 5, FY + 12 + i * (FS - 24) / 15, 13, 0, TAU); g.fill(); } g.restore();
        g.save(); g.translate(FX - 30, FY + FS / 2); g.rotate(-Math.PI / 2); A.label(g, 'hedge', 0, 0, { align: 'center', size: 11 }); g.restore();
        A.line(g, [[fx(0), fy(10)], [fx(SIDE), fy(10)]], C.gold, 1.6); for (i = 0; i <= SIDE; i++) A.line(g, [[fx(i), fy(10) - 3], [fx(i), fy(10) + 3]], C.gold, 1);
        A.label(g, 'tape measure', fx(SIDE) - 4, fy(10) + 12, { align: 'right', size: 10, color: C.gold });
      } else { g.save(); g.translate(FX - 30, FY + FS / 2); g.rotate(-Math.PI / 2); A.label(g, 'y / m', 0, 0, { align: 'center', size: 11 }); g.restore(); }
      if (h.path) A.label(g, 'worn path', fx(SIDE) - 6, fy((h.path[0] + h.path[1]) / 2), { align: 'right', size: 10, color: 'rgba(255,255,255,.55)' });
      rows.forEach(function (r) { var s = r.side * PM; A.rect(g, fx(r.x), fy(r.y + r.side), s, s, r.how === 'chosen' ? 'rgba(255,107,107,.18)' : 'rgba(47,224,205,.16)', r.how === 'chosen' ? C.bad : C.teal); });
      if (!h.transect) { A.line(g, [[fx(st.x), fy(y0)], [fx(st.x), FY + FS]], 'rgba(240,180,41,.5)', 1, [3, 3]); A.line(g, [[fx(st.x), fy(y0)], [FX, fy(y0)]], 'rgba(240,180,41,.5)', 1, [3, 3]); }
      g.save(); g.strokeStyle = C.gold; g.lineWidth = 2.2; g.strokeRect(fx(st.x), fy(y0 + st.side), sidePx, sidePx); g.restore();
      A.circle(g, fx(st.x), fy(y0), 2.6, C.gold);
      /* what is inside the quadrat */
      var inQ = within(h, st.x, y0, st.side), gr = st.side === 1 ? 7 : 9, n = Math.round(st.side * 10);
      A.label(g, 'Inside the quadrat', VX + VS / 2, VY - 14, { align: 'center', color: C.ink, bold: true });
      A.rect(g, VX, VY, VS, VS, h.path && y0 + st.side / 2 > h.path[0] && y0 + st.side / 2 < h.path[1] ? '#3d3122' : '#173a22');
      for (i = 1; i < n; i++) { A.line(g, [[VX + i * VS / n, VY], [VX + i * VS / n, VY + VS]], 'rgba(255,255,255,.09)', 1); A.line(g, [[VX, VY + i * VS / n], [VX + VS, VY + i * VS / n]], 'rgba(255,255,255,.09)', 1); }
      inQ.forEach(function (p) { glyph(g, p[2], VX + (p[0] - st.x) / st.side * VS, VY + VS - (p[1] - y0) / st.side * VS, gr); });
      g.save(); g.strokeStyle = C.gold; g.lineWidth = 3; g.strokeRect(VX, VY, VS, VS); g.restore();
      A.label(g, f1(st.side) + ' m × ' + f1(st.side) + ' m ' + (h.transect ? 'at ' + f1(st.x) + ' m from the hedge' : 'at (' + f1(st.x) + ', ' + f1(st.y) + ')'), VX + VS / 2, VY + VS + 13, { align: 'center', size: 11 });
      SP.forEach(function (s, k) { var lx = LX + (narrow ? 0 : (k % 2) * 108), ly = LY + (narrow ? k * 23 : Math.floor(k / 2) * 26); glyph(g, k, lx + 8, ly, 7); A.label(g, s.name, lx + 22, ly, { color: C.ink, size: 12 }); });
      var ky = narrow ? LY + 146 : LY + 86;
      g.save(); g.strokeStyle = C.gold; g.lineWidth = 2; g.strokeRect(LX + 2, ky - 5, 11, 11); g.restore(); A.label(g, 'quadrat now', LX + 22, ky, { size: 11 });
      A.rect(g, LX + 2, ky + 15, 11, 11, 'rgba(47,224,205,.16)', C.teal); A.label(g, h.transect ? 'recorded' : 'recorded, random', LX + 22, ky + 20, { size: 11 });
      if (!h.transect) { A.rect(g, LX + 2, ky + 35, 11, 11, 'rgba(255,107,107,.18)', C.bad); A.label(g, 'recorded, not random', LX + 22, ky + 40, { size: 11 }); }
    });
    b.onPointer(function (x, y, kind) {
      if (kind !== 'down' && kind !== 'drag') return;
      if (x < FX - 4 || x > FX + FS + 4 || y < FY - 4 || y > FY + FS + 4) return;
      var s = st.side, qx = Math.max(0, Math.min(SIDE - s, Math.floor((x - FX) / PM / s) * s)), q2 = Math.max(0, Math.min(SIDE - s, Math.floor((FY + FS - y) / PM / s) * s));
      st.x = qx; cX.set(qx); if (!hab().transect) { st.y = q2; cY.set(q2); } tell();
    });

    /* ---------- messages ---------- */
    function atRandom() { return !!rnd && rnd.hab === st.hab && rnd.side === st.side && Math.abs(rnd.x - st.x) < 1e-6 && Math.abs(rnd.y - st.y) < 1e-6; }
    function tell() {
      rd.set(rnd ? f1(rnd.x) + ', ' + f1(rnd.y) : '–');
      if (hab().transect) { b.note('Belt transect: this is systematic sampling, not random sampling. Place the quadrat beside the tape at regular intervals from the hedge (every 1 m or 2 m) and record each one.', 'gold'); return; }
      if (!rnd) { b.note('Press Random coordinates to get the position of your next quadrat.', 'gold'); return; }
      if (atRandom()) b.note('The quadrat is at the random coordinates (' + f1(rnd.x) + ', ' + f1(rnd.y) + '). Count the plants of each species inside it, then record the quadrat.', 'ok');
      else b.note('Move the quadrat so that its bottom left-hand corner is at x = ' + f1(rnd.x) + ' m, y = ' + f1(rnd.y) + ' m.', 'gold');
    }

    /* ---------- actions ---------- */
    b.action('Random coordinates', function () {
      if (hab().transect) { b.note('A belt transect does not use random coordinates. Move the quadrat along the tape in equal steps from the hedge.', 'gold'); return; }
      var n = Math.round((SIDE - st.side) / st.side) + 1, tries = 0, x, y;
      do { x = Math.floor(Math.random() * n) * st.side; y = Math.floor(Math.random() * n) * st.side; } while (tries++ < 50 && b.rows().some(function (r) { return r.hk === st.hab && r.side === st.side && r.x === x && r.y === y; }));
      rnd = { x: x, y: y, hab: st.hab, side: st.side }; tell();
    }, { gold: true, id: 'rand' });
    b.action('Record this quadrat', function () {
      var h = hab(), y0 = qy(), rows = b.rows().filter(function (r) { return r.hk === st.hab; });
      if (rows.some(function (r) { return r.side === st.side && r.x === st.x && r.y === y0; })) { b.note(h.transect ? 'You have already recorded the quadrat at this distance. Move it along the tape.' : 'You have already sampled this position. Press Random coordinates for a new one.', 'bad'); if (atRandom()) rnd = null; rd.set('–'); return; }
      var how = h.transect ? 'transect' : atRandom() ? 'random' : 'chosen', n = counts(within(h, st.x, y0, st.side)), q = rows.reduce(function (m, r) { return Math.max(m, r.q || 0); }, 0) + 1;
      var mixed = rows.some(function (r) { return r.side !== st.side; });
      var row = { hab: h.short, hk: st.hab, q: q, side: st.side, x: st.x, y: y0, pos: h.transect ? f1(st.x) + ' m from hedge' : '(' + f1(st.x) + ', ' + f1(y0) + ')', how: how };
      n.forEach(function (v, k) { row['s' + k] = v; });
      b.record(row);
      var man = host.querySelector('#lb-manual'), typing = man && man.checked, done = rows.length + 1;
      if (how === 'random') rnd = null;
      rd.set(rnd ? f1(rnd.x) + ', ' + f1(rnd.y) : '–');
      if (how === 'chosen') b.note('You chose this position yourself, so this quadrat is not a random sample. Choosing by eye is biased: people tend to pick patches that look interesting. It is marked "chosen" in the table. Use the random coordinates for the next one.', 'bad');
      else if (mixed) b.note('This quadrat is a different size from your others in this habitat. Keep to one size so that the counts can be compared fairly.', 'bad');
      else if (typing) b.note('Count each species in the quadrat and type your counts in the box above the table.', 'gold');
      else if (h.transect) b.note('Quadrat at ' + f1(st.x) + ' m recorded. Move it along the tape by the same step each time until you reach the far side of the field.', 'ok');
      else b.note('Quadrat ' + done + ' recorded. ' + (done < 10 ? 'Take at least 10 quadrats in this habitat: ' + (10 - done) + ' to go.' : 'Look at the running mean graph to judge whether you have taken enough.') + ' Press Random coordinates for the next position.', 'ok');
    }, { id: 'record' });

    /* ---------- results ---------- */
    var cols = [{ id: 'hab', head: 'Habitat', text: true }, { id: 'side', head: 'Quadrat side / m', dp: 1 }, { id: 'pos', head: 'Position (x, y) / m', text: true }, { id: 'how', head: 'Placed', text: true }];
    SP.forEach(function (s, k) { cols.push({ id: 's' + k, head: s.name, dp: 0, read: { tol: 0, hint: 'Count every ' + s.name.toLowerCase() + ' symbol inside the frame. Use the key under the quadrat.' } }); });
    b.table({ columns: cols, title: 'Results table: number of plants of each species', empty: 'No quadrats yet. Press Random coordinates, move the quadrat there and record it.' });

    function stats(rows, k) {
      var rs = rows.filter(function (r) { return r.hk === k; }), tot = [0, 0, 0, 0, 0, 0], area = 0, sides = {};
      rs.forEach(function (r) { area += r.side * r.side; sides[r.side] = 1; SP.forEach(function (s, i) { tot[i] += parseFloat(r['s' + i]) || 0; }); });
      return { rs: rs, n: rs.length, tot: tot, area: area, N: tot.reduce(function (a, v) { return a + v; }, 0), one: Object.keys(sides).length === 1 ? parseFloat(Object.keys(sides)[0]) : 0, chosen: rs.filter(function (r) { return r.how === 'chosen'; }).length };
    }
    b.conclusion(function (rows) {
      if (!rows.length) return '<span class="muted">After 10 quadrats in a habitat, the totals, means, population estimates and Simpson’s index of diversity are worked out here from your counts.</span>';
      var h = [], Ds = {};
      ['meadow', 'path'].forEach(function (k) {
        var s = stats(rows, k), H = HAB[k]; if (!s.n) return;
        if (s.n < 10) { h.push('<b>' + H.name + '</b>: ' + s.n + ' of 10 quadrats recorded. The totals, means and Simpson’s index appear after 10 quadrats.'); return; }
        var qa = s.one ? s.one * s.one : 0, D = simpson(s.tot), sum = 0;
        var t = '<b>' + H.name + '</b>: ' + s.n + ' quadrats' + (s.one ? ' of ' + f1(s.one) + ' m × ' + f1(s.one) + ' m (' + f1(qa) + ' m² each)' : ' of mixed sizes') + ', total area sampled ' + parseFloat(s.area.toFixed(2)) + ' m² out of ' + AREA + ' m². ' +
          (s.one ? 'Estimated population = mean per quadrat × (' + AREA + ' m² ÷ ' + f1(qa) + ' m²).' : 'You used two sizes of quadrat, so the estimate uses the mean number per m² × ' + AREA + ' m².');
        t += '<span class="lbScroll" style="display:block;max-height:none;margin:8px 0"><table class="lbTable"><tr><th>Species</th><th>Total, n</th><th>' + (s.one ? 'Mean per quadrat' : 'Mean per m²') + '</th><th>Estimated population</th><th>Actual population</th><th>n/N</th><th>(n/N)²</th></tr>';
        SP.forEach(function (sp, i) {
          var p = s.N ? s.tot[i] / s.N : 0; sum += p * p;
          t += '<tr><td>' + sp.name + '</td><td>' + s.tot[i] + '</td><td>' + (s.one ? s.tot[i] / s.n : s.tot[i] / s.area).toFixed(2) + '</td><td>' + Math.round(s.tot[i] / s.area * AREA) + '</td><td>' + H.tot[i] + '</td><td>' + p.toFixed(3) + '</td><td>' + (p * p).toFixed(4) + '</td></tr>';
        });
        t += '<tr><td><b>Total</b></td><td>N = ' + s.N + '</td><td>' + (s.one ? s.N / s.n : s.N / s.area).toFixed(2) + '</td><td>' + Math.round(s.N / s.area * AREA) + '</td><td>' + H.pts.length + '</td><td></td><td>Σ = ' + sum.toFixed(4) + '</td></tr></table></span>';
        t += 'Simpson’s index of diversity D = 1 − Σ(n/N)² = 1 − ' + sum.toFixed(3) + ' = <b>' + D.toFixed(2) + '</b>. Counting every plant in the field gives D = ' + H.D.toFixed(2) + ', so your sample is ' + (Math.abs(D - H.D) <= 0.03 ? 'very close.' : Math.abs(D - H.D) <= 0.07 ? 'close.' : 'some way off: take more quadrats.');
        if (s.chosen) t += ' <span style="color:' + C.bad + '">' + s.chosen + ' of these quadrats ' + (s.chosen === 1 ? 'was' : 'were') + ' placed by choice, not at random, so the estimates may be biased.</span>';
        Ds[k] = D; h.push(t);
      });
      if (Ds.meadow != null && Ds.path != null) h.push('<b>Comparison</b>: the ' + (Ds.meadow > Ds.path ? 'meadow has the higher index (' + Ds.meadow.toFixed(2) + ' against ' + Ds.path.toFixed(2) + '). It has more species and none of them dominates. The path edge is dominated by plantain, which tolerates trampling, so its diversity is lower.' : 'path edge has the higher index in your sample (' + Ds.path.toFixed(2) + ' against ' + Ds.meadow.toFixed(2) + '). That is not true of the whole fields, so check your counts and take more random quadrats.'));
      var tr = rows.filter(function (r) { return r.hk === 'hedge'; }).length;
      if (tr) h.push('<b>Belt transect</b>: ' + tr + ' quadrat' + (tr === 1 ? '' : 's') + ' recorded. See the transect graph below.');
      return h.join('<br><br>');
    });

    /* ---------- running mean graph ---------- */
    var runBox = b.panel('Running mean: how many quadrats are enough?');
    runBox.innerHTML = '<label class="lbCtl"><span>Species</span><select id="lb-runsp">' + SP.map(function (s, k) { return '<option value="' + k + '"' + (k === 1 ? ' selected' : '') + '>' + s.name + '</option>'; }).join('') + '</select></label><canvas class="lbGraph" aria-label="Running mean graph"></canvas><p class="lbResult" id="lb-runtxt"></p>';
    var runSel = runBox.querySelector('select'), runCv = runBox.querySelector('canvas'), runTxt = runBox.querySelector('p');
    function running(rows, k, i) { var c = 0, a = 0, out = []; rows.filter(function (r) { return r.hk === k; }).forEach(function (r, j) { c += parseFloat(r['s' + i]) || 0; a += r.side * r.side; out.push({ x: j + 1, y: c / a }); }); return out; }
    function drawRun() {
      var rows = b.rows(), i = parseInt(runSel.value, 10), series = [], msg = [];
      ['meadow', 'path'].forEach(function (k) {
        var pts = running(rows, k, i), H = HAB[k]; if (!pts.length) return;
        series.push({ name: H.short + ': your running mean', pts: pts });
        if (pts.length >= 2) series.push({ name: H.short + ': whole field', pts: [{ x: 1, y: H.tot[i] / AREA }, { x: pts.length, y: H.tot[i] / AREA }] });
        if (pts.length >= 6) { var now = pts[pts.length - 1].y, was = pts[pts.length - 4].y, ch = now ? Math.abs(now - was) / now * 100 : 0; msg.push(H.short + ': over your last three quadrats the running mean changed by ' + ch.toFixed(0) + '%. ' + (ch <= 5 ? 'It has levelled off, so the sample is probably large enough for this species.' : 'It is still changing, so take more quadrats.')); }
      });
      L.plot(runCv, series.length ? series : [{ name: '', pts: [] }], { xLabel: 'number of quadrats', yLabel: 'running mean of ' + SP[i].name.toLowerCase() + ' per m²', fit: 'smooth' });
      runTxt.innerHTML = msg.length ? msg.join('<br>') : '<span class="muted">After each quadrat the mean number per m² so far is plotted. It swings at first, then settles as the sample grows. When more quadrats no longer change it, you have taken enough.</span>';
    }
    runSel.addEventListener('change', drawRun);

    /* ---------- belt transect graph ---------- */
    var trBox = b.panel('Belt transect: abundance against distance from the hedge');
    trBox.innerHTML = '<canvas class="lbGraph" aria-label="Belt transect graph"></canvas><p class="lbResult"></p>';
    var trCv = trBox.querySelector('canvas'), trTxt = trBox.querySelector('p');
    function drawTr() {
      var rs = b.rows().filter(function (r) { return r.hk === 'hedge'; }).sort(function (a, c) { return a.x - c.x; });
      L.plot(trCv, SP.map(function (s, i) { return { name: s.name, pts: rs.map(function (r) { return { x: r.x + r.side / 2, y: (parseFloat(r['s' + i]) || 0) / (r.side * r.side) }; }) }; }), { xLabel: 'distance from the hedge to the middle of the quadrat / m', yLabel: 'number of plants per m²', fit: 'smooth' });
      if (rs.length < 5) { trTxt.innerHTML = '<span class="muted">Choose the hedge field and record quadrats along the tape, from the hedge to the far side. Five or more are needed to see the pattern.</span>'; return; }
      var half = Math.floor(rs.length / 2), fall = [], rise = [];
      SP.forEach(function (s, i) {
        var a = 0, c = 0, aa = 0, ca = 0; rs.forEach(function (r, j) { var v = parseFloat(r['s' + i]) || 0, ar = r.side * r.side; if (j < half) { a += v; aa += ar; } else if (j >= rs.length - half) { c += v; ca += ar; } });
        a /= aa; c /= ca; if (a + c < 0.6) return; if (a > 2 * c + 0.3) fall.push(s.name.toLowerCase() + ' (' + a.toFixed(1) + ' to ' + c.toFixed(1) + ' per m²)'); else if (c > 2 * a + 0.3) rise.push(s.name.toLowerCase() + ' (' + a.toFixed(1) + ' to ' + c.toFixed(1) + ' per m²)');
      });
      trTxt.innerHTML = 'From the half of your transect nearer the hedge to the half further away: ' + (fall.length ? 'the mean density falls for ' + fall.join(', ') + '. ' : '') + (rise.length ? 'It rises for ' + rise.join(', ') + '. ' : '') + (!fall.length && !rise.length ? 'no species changes by a factor of two or more yet. ' : '') + 'The hedge shades the ground beside it, so the species found there are those that grow well in low light, and species that need full light become more common further out. To test this, measure the light intensity at each quadrat as well.';
    }
    b.onChange = function () { drawRun(); drawTr(); };
    drawRun(); drawTr();

    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Too few quadrats were used to represent the whole area.', ok: 1, why: 'The estimate depends on where they happened to fall.' },
        { t: 'Percentage cover is estimated by eye.', ok: 1, why: 'Different people give different estimates.' },
        { t: 'Plants on the edge of the quadrat are counted inconsistently.', ok: 1, why: 'A rule is needed for which ones to include.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Random numbers were used to place the quadrats.', ok: 0, why: 'Random placing avoids bias.' },
        { t: 'The quadrat is square.', ok: 0, why: 'Its shape does not affect the estimate.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use more quadrats, until the running mean stops changing.', ok: 1, why: 'The sample then represents the area.' },
        { t: 'Place the quadrats using random coordinates on a grid.', ok: 1, why: 'The person sampling cannot choose where to look.' },
        { t: 'Use a gridded quadrat or a point frame for percentage cover.', ok: 1, why: 'The estimate is less subjective.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Place the quadrats where there are most plants.', ok: 0, why: 'That is biased sampling.' },
        { t: 'Use a different quadrat size in each habitat.', ok: 0, why: 'The size must be the same to compare habitats.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the quadrats must be placed using random coordinates.', a: 'Random sampling avoids bias: the person sampling cannot choose areas that look interesting or are easy to reach. Every part of the field has an equal chance of being sampled, so the sample is representative and the results can be used in statistical tests.', marks: 2 },
      { q: 'Describe how you would decide how many quadrats are enough.', a: 'Calculate the running mean of the number of a species per quadrat after each new quadrat (or plot the cumulative number of species found) against the number of quadrats. At first it changes a lot. When the line levels off, extra quadrats no longer change the mean, so that number of quadrats is enough.', marks: 2 },
      { q: 'A quadrat sample contains 30 plants of species A, 10 of species B and 10 of species C. Calculate Simpson’s index of diversity.', a: 'N = 50. n/N = 0.6, 0.2 and 0.2. (n/N)² = 0.36, 0.04 and 0.04, so Σ(n/N)² = 0.44. D = 1 − 0.44 = 0.56.', marks: 3 },
      { q: 'State what a high value and a low value of Simpson’s index of diversity tell you about a habitat.', a: 'A high value (close to 1) means there are many species and the individuals are shared fairly evenly between them, so no species dominates. Such a community tends to be stable and better able to withstand change. A low value (close to 0) means there are few species or one species dominates, as in a harsh or disturbed habitat such as a trampled path.', marks: 3 },
      { q: 'When is it better to estimate percentage cover than to count individual plants? Give one disadvantage of percentage cover.', a: 'When individual plants cannot be told apart or counting would take too long, for example grasses, clover or moss that grow as a continuous mat. Disadvantage: the estimate is subjective, so different people get different values (and overlapping plants can make the total more than 100%). Using a quadrat divided into 100 small squares makes it more reliable.', marks: 3 },
      { q: 'Why is a belt transect, not random sampling, used to study the plants between a hedge and the middle of a field?', a: 'There is a gradual change in conditions (an environmental gradient) from the hedge outwards, for example in light intensity. A transect samples systematically along this gradient, so it shows how the abundance and distribution of each species change with distance. Random quadrats would mix the zones together and hide the pattern.', marks: 2 }
    ]);

    b.onReset(function () { st = { hab: 'meadow', side: 1, x: 0, y: 0 }; rnd = null; cHab.set('meadow'); cSize.set(1); limits(); tell(); });
    limits(); tell();
  }
});
})();
