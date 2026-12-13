/* EduVerse lab: the diffraction grating and the wavelength of laser light (A Level).
   A laser shines through a grating on to a screen with a millimetre scale. The student reads the positions of the two
   maxima of one order, and the table works out x, θ, sin θ and λ = d sin θ ÷ n. A double slit can replace the grating:
   it obeys the same equation with d equal to the slit separation a, so the same table and graph are used.
   The magnified views of the horizontal scale are drawn here, because art.zoom is for vertical scales only. */
(function () {
"use strict";
var L = window.EVLab;
var UNK = [405, 450, 633];                     /* laser X is one of these, chosen at random */
var KNOWN = [[405, 'a violet diode laser (405 nm)'], [450, 'a blue diode laser (450 nm)'], [532, 'a green laser pointer (532 nm)'], [633, 'a helium–neon laser (633 nm)'], [650, 'a red diode laser (650 nm)']];
function rgb(nm) {
  var r = 0, g = 0, bl = 0;
  if (nm < 440) { r = (440 - nm) / 70; bl = 1; } else if (nm < 490) { g = (nm - 440) / 50; bl = 1; } else if (nm < 510) { g = 1; bl = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  function ch(v) { return Math.round(255 * (0.18 + 0.82 * v)); }
  return ch(r) + ',' + ch(g) + ',' + ch(bl);
}
function colourName(nm) { return nm < 450 ? 'violet' : nm < 495 ? 'blue' : nm < 570 ? 'green' : nm < 590 ? 'yellow' : nm < 620 ? 'orange' : 'red'; }
function mean(a) { var s = 0; a.forEach(function (v) { s += v; }); return a.length ? s / a.length : NaN; }

L.add({
  id: 'phys-grating',
  title: 'Diffraction grating',
  papers: 'Papers 2, 3 and 5: superposition and practical skills',
  aim: 'Use a diffraction grating to measure the wavelength of laser light, and use the result to identify an unknown laser.',
  theory: 'A grating with N lines per metre has slit spacing d = 1/N. Light from the slits superposes to give bright maxima at angles θ where d sin θ = nλ, with n = 0, 1, 2, … On a screen a distance D away, the nth maximum is a distance x from the centre, where tan θ = x/D. A graph of sin θ against n is a straight line through the origin with gradient λ/d. A double slit of separation a obeys the same equation with d = a. Its angles are small, so the fringe spacing is λD/a.',
  apparatus: ['class 2 laser: red (650 nm), green (532 nm) and an unknown laser X', 'diffraction gratings: 100, 300 and 600 lines per mm', 'double slits of separation 0.10, 0.25 and 0.50 mm', 'matt white screen, 3 m wide, with a millimetre scale', 'tape measure for the distance D', 'laser warning sign'],
  method: [
    'Choose the laser and the grating. The beam meets the grating at right angles and the screen is parallel to the grating.',
    'Set the distance D from the grating to the screen.',
    'Choose the order n to measure. The two maxima of that order are marked on the screen and shown in the magnified views.',
    'Read the scale at the centre of the left maximum and of the right maximum, to the nearest millimetre, and record them.',
    'Half the distance between the two maxima is x. Then tan θ = x/D and λ = d sin θ ÷ n.',
    'Repeat for the other orders, then for other gratings, distances and lasers.',
    'Plot sin θ against n. The gradient is λ/d. Find the wavelength of laser X and identify it.'
  ],
  safety: [
    'Never look into the laser beam, and never point it at anyone.',
    'Use a matt screen and remove shiny objects, so that the beam is not reflected into anyone\'s eyes.',
    'Put a laser warning sign on the door. Keep the beam below eye level and switch the laser off when it is not in use.',
    'Measure across both maxima of the same order and halve the distance. Do not measure from the central maximum.',
    'Make the distance between the maxima large (a large D, or more lines per mm) so the percentage uncertainty is small.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art;
    var mode = 'G', laser = 'red', N = 300, a = 0.25, D = 2, ord = 1, uIdx = 0, c0 = 150, alpha = 0, jit = {};
    var GX = 100, CY = 128, PS = 70, FX = 20, FW = 600, FY = 276, FH = 44, MX = 372, MW = 252, MH = 84, PPC = 84, SIDE = [C.gold, C.pink];
    function newBench() { c0 = 150 + Math.round(b.rand(-30, 30)) / 10; alpha = b.rand(-0.009, 0.009); jit = {}; }
    function pickX() { uIdx = Math.floor(Math.random() * UNK.length) % UNK.length; }
    function lamNm() { return laser === 'red' ? 650 : laser === 'green' ? 532 : UNK[uIdx]; }
    function dM() { return mode === 'G' ? 1e-3 / N : a * 1e-3; }
    function sinN(sn) { return sn * lamNm() * 1e-9 / dM(); }
    /* position on the screen scale, in cm, of the maximum of signed order sn. null if the order does not exist.
       The screen is tilted by a tiny angle alpha, as a real screen always is; measuring across both sides cancels it. */
    function truePos(sn) { var s = sinN(sn); if (Math.abs(s) >= 1 - 1e-9) return null; var th = Math.asin(s), c = Math.cos(th + alpha); return c <= 0.02 ? (s > 0 ? 1e6 : -1e6) : c0 + 100 * D * Math.sin(th) / c; }
    function pos(sn) { var p = truePos(sn); if (p == null) return null; if (jit[sn] == null) jit[sn] = b.noise(0.03); return p + jit[sn]; }
    function maxOrder() { return mode === 'S' ? 7 : Math.min(30, Math.floor(dM() / (lamNm() * 1e-9) - 1e-9)); }
    function bright(n) { n = Math.abs(n); return n === 0 ? 1 : Math.max(0.3, 1 / (1 + 0.3 * n)); }
    /* double slit: relative intensity at a point on the screen (two-slit fringes inside the single-slit envelope) */
    function inten(cm) { var xm = (cm - c0) / 100, s = xm / Math.sqrt(xm * xm + D * D), k = Math.PI * s / (lamNm() * 1e-9), be = k * a * 1e-3, al = be / 8, env = al ? Math.sin(al) / al : 1; return Math.pow(Math.cos(be), 2) * env * env; }
    function lname() { return laser === 'X' ? 'X' : laser; }
    function changed() { jit = {}; b.note(''); }
    newBench(); pickX();

    b.stageSize(640, 370);
    var cMode = b.control({ id: 'mode', label: 'In the beam', type: 'select', value: 'G', options: [['G', 'Diffraction grating'], ['S', 'Double slit']], onChange: function (v) { mode = v; layout(); changed(); } });
    b.control({ id: 'laser', label: 'Laser', type: 'select', value: 'red', options: [['red', 'Red laser, 650 nm'], ['green', 'Green laser, 532 nm'], ['X', 'Laser X, wavelength unknown']], onChange: function (v) { laser = v; changed(); } });
    var cG = b.control({ id: 'grating', label: 'Grating', type: 'select', value: 300, options: [[100, '100 lines per mm'], [300, '300 lines per mm'], [600, '600 lines per mm']], onChange: function (v) { N = v; changed(); } });
    var cA = b.control({ id: 'slits', label: 'Slit separation a', type: 'select', value: 0.25, options: [[0.1, '0.10 mm'], [0.25, '0.25 mm'], [0.5, '0.50 mm']], onChange: function (v) { a = v; changed(); } });
    b.control({ id: 'D', label: 'Distance to the screen D', type: 'range', min: 1, max: 3, step: 0.1, value: 2, unit: 'm', onChange: function (v) { D = v; changed(); } });
    b.control({ id: 'order', label: 'Order n to measure', type: 'select', value: 1, options: [[1, 'n = 1'], [2, 'n = 2'], [3, 'n = 3'], [4, 'n = 4'], [5, 'n = 5']], onChange: function (v) { ord = v; b.note(''); } });
    function layout() { cG.el.parentNode.style.display = mode === 'G' ? '' : 'none'; cA.el.parentNode.style.display = mode === 'S' ? '' : 'none'; }
    layout();

    /* the light on a strip of the screen from v0 to v1 cm, drawn in the box x, y, w, h */
    function light(g, x, y, w, h, v0, v1) {
      var col = rgb(lamNm()), ppc = w / (v1 - v0), i, j;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (mode === 'S') {
        for (i = 0; i < w; i++) { var I = 0; for (j = 0; j < 3; j++) I += inten(v0 + (i + (j + 0.5) / 3) / ppc); g.fillStyle = 'rgba(' + col + ',' + Math.min(1, Math.pow(I / 3, 0.8)).toFixed(3) + ')'; g.fillRect(x + i, y + 3, 1.05, h - 6); }
      } else {
        var M = maxOrder(), R = Math.max(6, 0.16 * ppc);
        for (i = -M; i <= M; i++) {
          var p = truePos(i); if (p == null || p < v0 - 1 || p > v1 + 1) continue;
          var px = x + (p - v0) * ppc, py = y + h / 2, gr = g.createRadialGradient(px, py, 0, px, py, R), br = bright(i);
          gr.addColorStop(0, 'rgba(255,255,255,' + br + ')'); gr.addColorStop(0.3, 'rgba(' + col + ',' + br + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
          g.fillStyle = gr; g.beginPath(); g.arc(px, py, R, 0, 6.2832); g.fill();
        }
      }
      g.restore();
    }
    /* a magnified view of the screen and its millimetre scale, centred on one maximum */
    function mag(g, y, sn, title, colr) {
      var p = pos(sn), x = MX, k, tx;
      A.rect(g, x, y, MW, MH, '#0d1117', C.rim, 8);
      A.label(g, title + ' / cm', x + MW / 2, y - 9, { align: 'center', size: 11 });
      if (p == null || p < 0 || p > 300) { A.label(g, p == null ? 'There is no n = ' + Math.abs(sn) + ' maximum' : 'This maximum misses the screen', x + MW / 2, y + MH / 2, { align: 'center', size: 11 }); return; }
      g.save(); g.beginPath(); g.rect(x + 1, y + 1, MW - 2, MH - 2); g.clip();
      light(g, x, y + 4, MW, 32, p - MW / 2 / PPC, p + MW / 2 / PPC);
      g.strokeStyle = C.ink; g.fillStyle = C.ink; g.font = '10px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (k = Math.ceil((p - 1.6) * 10); k <= Math.floor((p + 1.6) * 10); k++) {
        tx = x + MW / 2 + (k / 10 - p) * PPC; g.lineWidth = k % 10 === 0 ? 1.4 : 1;
        g.beginPath(); g.moveTo(tx, y + 40); g.lineTo(tx, y + 40 + (k % 10 === 0 ? 17 : k % 5 === 0 ? 12 : 7)); g.stroke();
        if (k % 10 === 0) g.fillText(String(k / 10), tx, y + 68);
      }
      g.strokeStyle = colr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + MW / 2, y + 3); g.lineTo(x + MW / 2, y + MH - 3); g.stroke();
      g.restore();
    }

    b.draw(function (g) {
      var nm = lamNm(), col = rgb(nm), sx = GX + D * PS, M = maxOrder(), i, used = [], S = mode === 'S';
      A.label(g, 'View from above', 12, 12, { size: 11 });
      /* laser, warning sign, grating */
      A.rect(g, 14, CY - 10, 52, 20, C.dark, C.rim, 3);
      A.label(g, laser === 'X' ? 'laser X\nλ unknown' : laser + ' laser\n' + nm + ' nm', 40, CY - 38, { align: 'center', size: 11, color: C.ink });
      g.save(); g.fillStyle = C.gold; g.beginPath(); g.moveTo(26, CY + 62); g.lineTo(38, CY + 84); g.lineTo(14, CY + 84); g.closePath(); g.fill(); g.restore();
      A.label(g, '!', 26, CY + 76, { align: 'center', size: 12, bold: true, color: '#0b0e12' }); A.label(g, 'laser\nwarning sign', 44, CY + 68, { size: 11 });
      A.line(g, [[66, CY], [GX, CY]], 'rgb(' + col + ')', 2);
      A.line(g, [[GX, CY - 17], [GX, CY + 17]], C.ink, 3);
      A.label(g, S ? 'double slit\na = ' + a.toFixed(2) + ' mm' : 'grating\n' + N + ' per mm', GX + 5, CY + 32, { align: 'right', size: 11, color: C.ink });
      /* the diffracted beams */
      g.save(); g.beginPath(); g.rect(GX, CY - 108, 226, 216); g.clip();
      for (i = -Math.min(M, 12); i <= Math.min(M, 12); i++) {
        var s = sinN(i); if (Math.abs(s) >= 1) continue;
        var xm = D * s / Math.sqrt(1 - s * s), hit = Math.abs(xm) <= 1.5;
        g.strokeStyle = 'rgba(' + col + ',' + (hit ? bright(i) : 0.22) + ')'; g.lineWidth = i === 0 ? 2 : 1.3;
        g.beginPath(); g.moveTo(GX, CY); if (hit) g.lineTo(sx, CY + xm * PS); else g.lineTo(GX + 400 * Math.sqrt(1 - s * s), CY + 400 * s); g.stroke();
      }
      g.restore();
      for (i = 0; i <= Math.min(M, 3); i++) [i, -i].forEach(function (sn) {
        var s = sinN(sn), xm = D * s / Math.sqrt(1 - s * s), y = CY + xm * PS;
        if (Math.abs(xm) > 1.5 || used.some(function (u) { return Math.abs(u - y) < 11; })) return;
        used.push(y); A.label(g, sn === 0 ? 'n = 0' : String(Math.abs(sn)), sx + 6, y, { size: 10 });
      });
      /* screen and the distance D */
      A.line(g, [[sx, CY - 105], [sx, CY + 105]], C.ink, 3); A.label(g, 'screen', sx, CY - 114, { align: 'center', size: 11 });
      A.line(g, [[GX, CY + 106], [GX, CY + 118]], C.faint, 1);
      A.arrow(g, (GX + sx) / 2, CY + 113, sx, CY + 113); A.arrow(g, (GX + sx) / 2, CY + 113, GX, CY + 113);
      A.label(g, 'D = ' + D.toFixed(2) + ' m', (GX + sx) / 2, CY + 125, { align: 'center', size: 11, color: C.ink });
      /* front view of the screen with its scale */
      var v0 = S ? 135 : 0, v1 = S ? 165 : 300, ppc = FW / (v1 - v0), step = S ? 1 : 10, big = S ? 5 : 50, v, x;
      A.label(g, S ? 'Front view of the screen: the central 30 cm' : 'Front view of the screen (3 m wide)', FX, FY - 11, { size: 11 });
      A.rect(g, FX, FY, FW, FH, '#0b0e12', C.rim, 4);
      light(g, FX, FY, FW, FH, v0, v1);
      for (v = v0; v <= v1 + 1e-9; v += step) { x = FX + (v - v0) * ppc; A.line(g, [[x, FY + FH], [x, FY + FH + (v % big ? 4 : 8)]], C.dim, 1); if (v % big === 0) A.label(g, v, x, FY + FH + 17, { align: 'center', size: 10 }); }
      A.label(g, 'scale on the screen / cm', FX + FW / 2, FY + FH + 34, { align: 'center', size: 11 });
      [-ord, ord].forEach(function (sn, j) {
        var p = pos(sn); if (p == null || p < v0 || p > v1) return;
        var px = FX + (p - v0) * ppc;
        g.save(); g.fillStyle = SIDE[j]; g.beginPath(); g.moveTo(px, FY - 1); g.lineTo(px - 5, FY - 9); g.lineTo(px + 5, FY - 9); g.closePath(); g.fill(); g.restore();
      });
      /* magnified views of the two maxima being measured */
      mag(g, 36, -ord, 'Left n = ' + ord + ' maximum', SIDE[0]);
      mag(g, 152, ord, 'Right n = ' + ord + ' maximum', SIDE[1]);
    });

    b.action('Record the two positions', function () {
      var pl = pos(-ord), pr = pos(ord), what = mode === 'S' ? 'these slits' : 'this grating';
      if (pl == null || pr == null) { b.note('There is no n = ' + ord + ' maximum with ' + what + '. It would need sin θ = nλ/d to be greater than 1, which is impossible. Measure a lower order.', 'bad'); return; }
      if (pl < 0 || pr > 300) { b.note('The n = ' + ord + ' maxima miss the 3 m wide screen. Move the screen closer to the grating, or measure a lower order.', 'bad'); return; }
      b.record({ src: laser === 'X' ? 'X, unknown' : laser + ', ' + lamNm() + ' nm', gr: mode === 'S' ? 'double slit, a = ' + a.toFixed(2) + ' mm' : N + ' lines per mm',
        key: lname() + ', ' + (mode === 'S' ? 'a = ' + a.toFixed(2) + ' mm' : N + ' per mm'), m: mode, L: laser, N: mode === 'G' ? N : null, a: mode === 'S' ? a : null, D: D, n: ord,
        xl: Math.round(pl * 10) / 10, xr: Math.round(pr * 10) / 10, u: laser === 'X' ? uIdx : null });
      if (pr - pl < 10) b.note('These two maxima are only ' + (pr - pl).toFixed(1) + ' cm apart, so a reading error of 1 mm is a large percentage of the distance. A larger D, a higher order or ' + (mode === 'S' ? 'a smaller slit separation' : 'a grating with more lines per mm') + ' gives a larger distance.', 'gold');
      else b.note('');
    }, { gold: true, id: 'record' });

    function dUm(r) { return r.m === 'S' ? r.a * 1000 : 1000 / r.N; }                 /* slit spacing in micrometres */
    function xCm(r) { return (r.xr - r.xl) / 2; }
    function sinT(r) { return Math.sin(Math.atan(xCm(r) / 100 / r.D)); }
    function lamOf(r) { return dUm(r) * 1000 * sinT(r) / r.n; }                        /* in nm */
    var HINT = 'Each small division is 1 mm (0.1 cm). Read the scale at the coloured line through the centre of the maximum.';
    b.table({ columns: [
      { id: 'src', head: 'Laser', text: true },
      { id: 'gr', head: 'Grating or slits', text: true },
      { id: 'dd', head: 'Slit spacing d / 10⁻⁶ m', dp: 2, calc: dUm },
      { id: 'D', head: 'D / m', dp: 2 },
      { id: 'n', head: 'Order n', dp: 0 },
      { id: 'xl', head: 'Left maximum / cm', dp: 1, read: { tol: 0.1, hint: HINT } },
      { id: 'xr', head: 'Right maximum / cm', dp: 1, read: { tol: 0.1, hint: HINT } },
      { id: 'x', head: 'x = half the distance / cm', dp: 2, calc: xCm },
      { id: 'th', head: 'θ = tan⁻¹(x/D) / °', text: true, calc: function (r) { return (Math.atan(xCm(r) / 100 / r.D) * 180 / Math.PI).toPrecision(4); } },
      { id: 'sin', head: 'sin θ', text: true, calc: function (r) { return sinT(r).toPrecision(4); } },
      { id: 'lam', head: 'λ = d sin θ ÷ n / nm', dp: 0, calc: lamOf }
    ], empty: 'No readings yet. Choose the order, read the scale at the left and right maxima and record the two positions.' });
    (function () { var r = b.rows().filter(function (x) { return x.u != null && UNK[x.u]; }); if (r.length) uIdx = +r[r.length - 1].u; })();
    b.onReset(function () { newBench(); pickX(); b.note(''); });

    function valid(r) { return isFinite(lamOf(r)) && r.n > 0 && r.xr > r.xl; }
    b.graph({ title: 'Grating: graph of sin θ against n', x: 'n', y: sinT, filter: function (r) { return r.m === 'G' && valid(r); }, xLabel: 'order n', yLabel: 'sin θ', fit: 'origin', series: 'key' });
    b.graph({ title: 'Double slit: graph of sin θ against n', x: 'n', y: sinT, filter: function (r) { return r.m === 'S' && valid(r); }, xLabel: 'order n', yLabel: 'sin θ', fit: 'origin', series: 'key' });
    b.conclusion(function (rows) {
      var ok = rows.filter(valid), by = {}, keys = [], h = [], lines = [];
      if (!ok.length) return '<span class="muted">Record the positions of the maxima for two or more orders. The gradient of sin θ against n and your value for the wavelength then appear here.</span>';
      ok.forEach(function (r) { if (!by[r.key]) { by[r.key] = []; keys.push(r.key); } by[r.key].push(r); });
      keys.slice(0, 8).forEach(function (k) {
        var rs = by[k], r0 = rs[0], d = dUm(r0), kinds = {}, name = (r0.L === 'X' ? 'Laser X' : r0.L === 'green' ? 'Green laser' : 'Red laser') + ', ' + r0.gr, f;
        rs.forEach(function (r) { kinds[r.n] = 1; });
        f = Object.keys(kinds).length >= 2 ? b.linfit(rs.map(function (r) { return { x: +r.n, y: sinT(r) }; }), true) : null;
        if (f) lines.push('<b>' + name + '.</b> Gradient of sin θ against n = ' + f.m.toPrecision(4) + '. The gradient is λ/d, so λ = ' + f.m.toPrecision(4) + ' × ' + d.toPrecision(3) + ' × 10⁻⁶ m = <b>' + (f.m * d * 1000).toFixed(0) + ' nm</b>.');
        else lines.push('<b>' + name + '.</b> One order measured: λ = d sin θ ÷ n = <b>' + mean(rs.map(lamOf)).toFixed(0) + ' nm</b>. Measure a second order to draw the line.');
      });
      h.push(lines.join('<br>'));
      var res = [];
      ['red', 'green', 'X'].forEach(function (Ls) {
        var rs = ok.filter(function (r) { return r.L === Ls; }), m, s;
        if (!rs.length) return;
        m = mean(rs.map(lamOf));
        if (Ls !== 'X') { var st = Ls === 'red' ? 650 : 532, df = (m - st) / st * 100; res.push('Mean wavelength for the ' + Ls + ' laser = <b>' + m.toFixed(0) + ' nm</b> (' + (m / 100).toFixed(2) + ' × 10⁻⁷ m), which is ' + Math.abs(df).toFixed(1) + '% ' + (df >= 0 ? 'above' : 'below') + ' the stated ' + st + ' nm.'); return; }
        var c = KNOWN.map(function (kn) { return { nm: kn[0], what: kn[1], d: Math.abs(m - kn[0]) / kn[0] * 100 }; }).sort(function (p, q) { return p.d - q.d; });
        s = 'Mean wavelength for laser X = <b>' + m.toFixed(0) + ' nm</b> (' + (m / 100).toFixed(2) + ' × 10⁻⁷ m). This is ' + colourName(m) + ' light. ';
        if (c[0].d < 1.5 && c[1].d >= 1.5) s += 'The nearest common laser wavelength is ' + c[0].nm + ' nm, so laser X is most likely <b>' + c[0].what + '</b>.' + (rs.length < 3 ? ' Take more readings to be sure.' : '');
        else if (c[0].d < 3) s += 'It is close to ' + c[0].nm + ' nm (' + c[0].what + ')' + (c[1].d < 3 ? ' and to ' + c[1].nm + ' nm (' + c[1].what + ')' : '') + ', but your readings are not precise enough to be sure. Use a larger D or a grating with more lines per mm, and measure more orders.';
        else s += 'It does not match a common laser wavelength. Check your readings.';
        res.push(s);
      });
      h.push(res.join('<br>'));
      var seps = ok.map(function (r) { return r.xr - r.xl; }), lo = Math.min.apply(null, seps), hi = Math.max.apply(null, seps);
      h.push('<b>Uncertainty.</b> Each position is read to ±1 mm, so the distance between the two maxima is uncertain by ±2 mm. ' + (hi > lo ? 'That is ' + (20 / lo).toFixed(1) + '% of your smallest distance (' + lo.toFixed(1) + ' cm) but only ' + (20 / hi).toFixed(1) + '% of your largest (' + hi.toFixed(1) + ' cm).' : 'That is ' + (20 / lo).toFixed(1) + '% of your distance of ' + lo.toFixed(1) + ' cm.') + ' The readings with the largest distances give the most reliable wavelength.');
      var sl = ok.filter(function (r) { return r.m === 'S'; }), last = sl[sl.length - 1];
      if (last) h.push('<b>Double slit.</b> In your last double-slit reading the fringe spacing is x ÷ n = ' + (xCm(last) * 10 / last.n).toFixed(1) + ' mm. The angles are small, so λ = a × (fringe spacing) ÷ D = ' + (last.a * 1e-3 * xCm(last) / 100 / last.n / last.D * 1e9).toFixed(0) + ' nm, the same as from d sin θ = nλ.');
      return h.join('<br><br>');
    });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'sin', q: 'sin θ for the first row of your table', unit: '', dp: 4, tol: 0.03, need: 'Record the positions of a pair of maxima first.', answer: function (rows) { var r = rows[0]; return r && valid(r) ? sinT(r) : null; }, how: 'x is half the distance between the two maxima. tan θ = x ÷ D, so θ = tan⁻¹(x ÷ D), then take sin θ.' },
      { id: 'lam', q: 'Wavelength of the light from that row', unit: 'nm', dp: 0, tol: 0.03, need: 'Record the positions of a pair of maxima first.', answer: function (rows) { var r = rows[0]; return r && valid(r) ? lamOf(r) : null; }, how: 'd sin θ = nλ, so λ = d sin θ ÷ n. For a grating d = 1 ÷ (lines per metre).' },
      { id: 'unc', q: 'Percentage uncertainty in x for that row, taking the uncertainty in x as ±0.1 cm', unit: '%', dp: 2, tol: 0.06, abs: 0.05, need: 'Record the positions of a pair of maxima first.', answer: function (rows) { var r = rows[0]; return r && xCm(r) > 0 ? 0.1 / xCm(r) * 100 : null; }, how: 'Percentage uncertainty = (0.1 ÷ x) × 100. It is smaller for higher orders, which are further apart.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Each maximum is a spot with some width, so its centre is hard to judge.', ok: 1, why: 'The position read depends on where the centre is taken to be.' },
        { t: 'The screen may not be exactly at right angles to the beam.', ok: 1, why: 'The two sides are then at different distances.' },
        { t: 'For the double slit the fringes are close together.', ok: 1, why: 'A small error in x is a large percentage of it.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Laser light is monochromatic.', ok: 0, why: 'This is why it gives sharp maxima; it is an advantage.' },
        { t: 'The grating has many slits.', ok: 0, why: 'More slits give sharper, brighter maxima.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Measure across from one maximum to the matching one on the other side and halve it.', ok: 1, why: 'The percentage uncertainty in x is halved.' },
        { t: 'Use a larger distance D to the screen.', ok: 1, why: 'The maxima are further apart, so x is measured more precisely.' },
        { t: 'Use higher orders, or measure across several fringes.', ok: 1, why: 'A larger distance has a smaller percentage uncertainty.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Look into the laser beam to line it up.', ok: 0, why: 'Laser light can damage the eye: never look along the beam.' },
        { t: 'Move the screen closer.', ok: 0, why: 'The maxima would be closer together and harder to measure.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the distance between the two first-order maxima is measured and halved, instead of measuring from the central maximum to one first-order maximum.', a: 'The distance measured is twice as large, so the same reading uncertainty is a smaller percentage of it. The centre of the central maximum does not have to be found. If the screen or the grating is not exactly at right angles to the beam, one maximum is a little too far from the centre and the other a little too close, and taking half the total distance cancels most of this error.', marks: 3 },
      { q: 'Light of wavelength 650 nm is incident normally on a grating with 600 lines per mm. Calculate the highest order that can be seen and the total number of maxima.', a: 'd = 1 ÷ (600 × 10³) = 1.67 × 10⁻⁶ m. sin θ cannot be greater than 1, so n < d/λ = 1.67 × 10⁻⁶ ÷ 650 × 10⁻⁹ = 2.56. The highest order is n = 2. There are two maxima on each side and the central maximum, so 5 maxima in total.', marks: 3 },
      { q: 'The grating is replaced by one with more lines per mm. State and explain the effect on the pattern and on the accuracy of the wavelength.', a: 'The slit spacing d is smaller, so sin θ = nλ/d is larger for each order. The maxima are further apart and fewer orders are seen. The distance x is larger, so its percentage uncertainty is smaller and the wavelength is more accurate.', marks: 3 },
      { q: 'State three safety precautions when using a laser in this experiment.', a: 'Never look into the beam or point the laser at anyone. Use a matt (non-reflecting) screen and remove shiny objects so the beam is not reflected into an eye. Display a laser warning sign, keep the beam below eye level and switch the laser off when it is not being used.', marks: 3 }
    ]);
  }
});
})();
