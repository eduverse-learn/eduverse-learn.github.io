/* EduVerse A Level Physics lab: phys-inverse */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-inverse',
  title: 'Inverse-square law for gamma radiation',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure corrected gamma count rate against distance from a sealed source and test the inverse-square law.',
  theory: { a: 'For a point gamma source in air, C = k/d² after subtracting background. A graph of C against 1/d² is a straight line through the origin.' },
  apparatus: ['sealed Co-60 source and tongs', 'GM tube on a metre rule', 'counter and lab clock', 'lead shielding and a source store'],
  method: ['Measure background count first with the source in its store. Subtract it from every reading.', 'Use tongs to place the source. Drag the GM tube to distances from 5 to 40 cm.', 'Record counts for equal time intervals and plot corrected count rate against 1/d².'],
  safety: ['Use tongs and keep the source as far from the body as possible.', 'Never open the sealed source. Return it to its shielded store immediately after use.', 'Minimise exposure time, keep other people away and obey local radiation rules.', 'Measure background separately and never touch the source with bare hands.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;

function makeScene(b, o) {
  var C = b.col, A = b.art, cache = {}, staticCanvas = null, S = { value: o.control.value, display: o.control.value, hover: false, dragging: false, motion: 0, time: 0 };
  function linear(g, key, x0, y0, x1, y1, stops) {
    if (!cache[key]) { var z = g.createLinearGradient(x0, y0, x1, y1), i; for (i = 0; i < stops.length; i++) z.addColorStop(stops[i][0], stops[i][1]); cache[key] = z; }
    return cache[key];
  }
  function shadow(g, cx, cy, rx, ry, alpha) {
    var z = g.createRadialGradient(cx, cy, 1, cx, cy, rx); z.addColorStop(0, 'rgba(0,0,0,' + (alpha || .35) + ')'); z.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = z; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  function box(g, x, y, w, h, d) {
    A.rect(g, x + d, y + d, w, h, '#172029', 'rgba(0,0,0,.4)', 7);
    g.fillStyle = linear(g, 'boxtop', x, y, x + w, y + d, [[0, '#71808c'], [.5, '#4d5b66'], [1, '#29353f']]);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + d, y + d); g.lineTo(x + d, y + d); g.closePath(); g.fill();
    A.rect(g, x, y, w, h, linear(g, 'boxface', x, 0, x + w, 0, [[0, '#65747f'], [.3, '#43515c'], [.8, '#2a353e'], [1, '#1e2830']]), 'rgba(255,255,255,.18)', 7);
    A.line(g, [[x + 6, y + 2], [x + w - 7, y + 2]], 'rgba(255,255,255,.3)', 1);
  }
  function cyl(g, x, y, w, h, key) {
    var z = linear(g, key || 'metal', x, 0, x + w, 0, [[0, '#2a343c'], [.18, '#e1e8ec'], [.38, '#98a6b0'], [.7, '#56636d'], [1, '#242d34']]);
    A.rect(g, x, y, w, h, z, 'rgba(255,255,255,.15)', Math.min(3, w / 2));
    g.fillStyle = z; g.beginPath(); g.ellipse(x + w / 2, y + 2, w / 2, 2.3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#303a42'; g.beginPath(); g.ellipse(x + w / 2, y + h, w / 2, 2.1, 0, 0, Math.PI * 2); g.fill();
  }
  function sphere(g, x, y, r, key) {
    var z = g.createRadialGradient(x - r * .35, y - r * .4, 1, x, y, r * 1.15);
    z.addColorStop(0, '#fff2c2'); z.addColorStop(.2, key === 'silver' ? '#e7edf0' : '#e7bd5c'); z.addColorStop(.58, key === 'silver' ? '#98a5ae' : '#a47625'); z.addColorStop(1, '#251c10');
    A.circle(g, x, y, r, z, 'rgba(255,255,255,.25)');
  }
  function meter(g, x, y, w, label, value, unit) {
    box(g, x, y, w, 62, 8); A.rect(g, x + 10, y + 12, w - 20, 32, '#06110f', '#53615b', 5);
    A.label(g, label, x + w / 2, y + 7, { align: 'center', size: 10, color: C.dim });
    g.save(); g.font = '600 16px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = C.teal; g.shadowBlur = 7; g.fillStyle = '#65f7df'; g.fillText(String(value) + (unit ? ' ' + unit : ''), x + w / 2, y + 28); g.restore();
    g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(x + 13, y + 14); g.lineTo(x + w * .55, y + 14); g.lineTo(x + w * .3, y + 31); g.lineTo(x + 13, y + 38); g.closePath(); g.fill();
  }
  function wire(g, pts, colour, width) {
    g.save(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = (width || 5) + 2; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]); g.stroke();
    g.strokeStyle = colour; g.lineWidth = width || 5; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pts[0][0], pts[0][1] - 1); g.bezierCurveTo(pts[1][0], pts[1][1] - 1, pts[2][0], pts[2][1] - 1, pts[3][0], pts[3][1] - 1); g.stroke(); g.restore();
  }
  function buildStatic() {
    staticCanvas = document.createElement('canvas'); staticCanvas.width = 1280; staticCanvas.height = 920;
    var g = staticCanvas.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = linear(g, 'wall', 0, 0, 640, 460, [[0, '#26323d'], [.4, '#151e27'], [1, '#080d13']]); g.fillRect(0, 0, 640, 460);
    var glow = g.createRadialGradient(85, 30, 8, 85, 30, 410); glow.addColorStop(0, 'rgba(190,215,230,.12)'); glow.addColorStop(1, 'rgba(190,215,230,0)'); g.fillStyle = glow; g.fillRect(0, 0, 640, 380);
    var v = g.createRadialGradient(320, 210, 170, 320, 210, 460); v.addColorStop(.45, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = v; g.fillRect(0, 0, 640, 460);
    g.fillStyle = linear(g, 'bench', 0, 320, 0, 460, [[0, '#4b3d31'], [.45, '#342b24'], [1, '#1d1916']]);
    g.beginPath(); g.moveTo(65, 326); g.lineTo(575, 326); g.lineTo(640, 414); g.lineTo(640, 460); g.lineTo(0, 460); g.lineTo(0, 414); g.closePath(); g.fill();
    A.line(g, [[65, 326], [575, 326]], 'rgba(255,225,185,.24)', 1.4);
    var i; for (i = 0; i < 10; i++) A.line(g, [[82 + i * 52, 328], [-80 + i * 89, 460]], 'rgba(225,190,145,.05)', 1);
    g.fillStyle = linear(g, 'edge', 0, 419, 0, 460, [[0, '#30261f'], [.2, '#1e1814'], [1, '#100d0b']]); g.fillRect(0, 419, 640, 41);
    A.line(g, [[0, 420], [640, 420]], 'rgba(235,195,145,.16)', 2);
  }
  function area() { return typeof o.drag === 'function' ? o.drag(S) : o.drag; }
  S.set = function (v, direct) {
    var step = o.control.step || 1;
    S.value = Math.max(o.control.min, Math.min(o.control.max, Math.round(v / step) * step));
    S.control.set(S.value); var from = S.display, id = ++S.motion;
    if (direct) S.display = S.value; else b.tween(170, function (k) { if (id === S.motion) S.display = from + (S.value - from) * k; });
    if (o.changed) o.changed(S);
  };
  S.control = b.control({ id: o.control.id, label: o.control.label, type: o.control.type || 'range', min: o.control.min, max: o.control.max, step: o.control.step, value: o.control.value, unit: o.control.unit, dp: o.control.dp, options: o.control.options, onChange: function (v) { S.set(v, false); } });
  S.reset = function () { S.dragging = false; S.hover = false; S.time = 0; S.motion++; S.set(o.control.value, true); b.note(''); };
  b.stageSize(640, 460);
  b.draw(function (g, t) {
    if (!staticCanvas) buildStatic(); g.drawImage(staticCanvas, 0, 0, 640, 460);
    S.time = t;
    var drawFn = o.draw || o.control.draw;
    if (drawFn) drawFn(g, t, S, { A: A, C: C, box: box, cyl: cyl, sphere: sphere, meter: meter, shadow: shadow, wire: wire, linear: linear });
    var d = area();
    if (S.hover || S.dragging) { g.save(); g.shadowColor = C.gold; g.shadowBlur = 16; A.rect(g, d.x - 5, d.y - 5, d.w + 10, d.h + 10, 'rgba(240,180,41,.06)', C.gold, 9); g.restore(); }
    if (g.canvas) g.canvas.style.cursor = S.dragging ? 'grabbing' : S.hover ? 'pointer' : 'default';
  });
  b.onPointer(function (x, y, kind) {
    var d = area(), inside = x >= d.x - 12 && x <= d.x + d.w + 12 && y >= d.y - 12 && y <= d.y + d.h + 12;
    if (kind === 'move') { S.hover = inside; return; }
    if (kind === 'down') { if (!inside) return; S.dragging = true; S.hover = true; }
    if (!S.dragging) return;
    var f = o.axis === 'y' ? (y - d.y) / d.h : (x - d.x) / d.w;
    S.set(o.control.min + Math.max(0, Math.min(1, f)) * (o.control.max - o.control.min), true);
    if (kind === 'up') { S.dragging = false; b.note(o.note || 'The apparatus and its control are set to the same value.', 'ok'); }
  });
  b.onReset(function () { S.reset(); if (o.reset) o.reset(S); });
  return S;
}
function analysis(b, o) {
  function fitAt(fit) { return o.fitIndex == null ? fit : fit && fit[o.fitIndex]; }
  b.conclusion(function (rows, fit) { return o.result(rows, fitAt(fit)); }, { hide: true });
  b.work({ intro: o.intro || 'Use your own table and best-fit line, then check each step.', items: [
    { id: 'grad', q: o.gradQ || 'Gradient of your best-fit line', unit: o.gradUnit || '', dp: o.gradDp == null ? 3 : o.gradDp, tol: .06, need: 'Take enough readings to draw the line first.', answer: function (rows, fit) { fit = fitAt(fit); return o.gradient ? o.gradient(rows, fit) : fit && fit.m; }, how: o.gradHow || 'Choose two points far apart on the line and divide the change in y by the change in x.' },
    { id: 'final', q: o.finalQ || 'Final quantity from your readings', unit: o.finalUnit || '', dp: o.finalDp == null ? 3 : o.finalDp, tol: .06, need: 'Complete your readings and gradient first.', answer: function (rows, fit) { return o.final(rows, fitAt(fit)); }, how: o.finalHow || 'Substitute your own gradient into the equation given in the theory.' },
    { id: 'unc', q: o.uncQ || 'Percentage uncertainty in one reading', unit: '%', dp: 1, tol: .08, abs: .2, need: 'Take at least one reading first.', answer: function (rows) { return o.uncertainty ? o.uncertainty(rows) : null; }, how: o.uncHow || 'Percentage uncertainty = absolute uncertainty ÷ reading × 100.' }
  ] });
  var wrong1 = { t: 'Human error.', ok: 0, why: 'Too vague: name the exact action that caused uncertainty.' }, wrong2 = { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or piece of apparatus.' };
  var wrong3 = { t: 'The results were not accurate.', ok: 0, why: 'Too vague: say which measurement was uncertain and why.' };
  b.evaluate({ parts: [
    { head: 'Tick the limitations an examiner would accept', options: o.limitations.concat([wrong1, wrong3, { t: 'The calculator rounds the answers.', ok: 0, why: 'This is not a limitation of the experiment.' }]) },
    { head: 'Tick the improvements an examiner would accept', options: o.improvements.concat([wrong2, { t: 'Use better equipment.', ok: 0, why: 'Too vague: name the instrument and say what it improves.' }, { t: 'Use a computer.', ok: 0, why: 'Too vague: say what is measured or logged, and how that helps.' }]) }
  ] });
  b.questions(o.questions);
}


    var S = makeScene(b, { control: { id: 'distance', label: 'Distance from source', type: 'range', min: 5, max: 40, step: 1, value: 20, unit: 'cm', dp: 0 },
      drag: { x: 188, y: 262, w: 266, h: 120 }, note: 'The GM tube and distance control are synchronised.',
      changed: function () { ready = false; count = 0; },
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var x = 150 + 7.6 * S.display, i, inten = Math.min(1, 60 / (S.display * S.display) + .08), shown = ready ? target : Math.round((target || 0) * (count || 0) / 10);
        /* counter */
        A.shadow(g, 576, 338, 60, 6, .35); A.box3(g, 524, 270, 104, 60, { d: 9, color: '#2f3a44' }); scr(g, 532, 280, 88, String(clock && (clock.running() || ready) ? shown : 0)); A.label(g, clock && clock.running() ? 'COUNTING' : 'COUNTER', 576, 318, { align: 'center', size: 9, color: clock && clock.running() ? C.gold : '#c3ccd3' });
        /* sealed source in its holder */
        A.shadow(g, 104, 350, 60, 7, .4); A.box3(g, 56, 276, 86, 68, { d: 12, color: '#4a525a' }); A.rect(g, 70, 290, 58, 40, '#f0b429', 'rgba(0,0,0,.5)', 4);
        g.save(); g.translate(99, 310); g.fillStyle = '#1a1a1a'; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 14, i * 2.094 - .52, i * 2.094 + .52); g.closePath(); g.fill(); } g.fillStyle = '#f0b429'; g.beginPath(); g.arc(0, 0, 5, 0, 6.2832); g.fill(); g.restore();
        A.rect(g, 142, 304, 8, 12, A.metal(g, 0, 304, 0, 316)); A.label(g, 'sealed gamma source', 99, 262, { align: 'center', size: 11, color: C.ink });
        /* rule from the source, and the GM tube on its stand */
        A.ruler(g, 150, 356, 304, { max: 40, major: 10, minor: 1 }); A.label(g, 'distance from the source / cm', 302, 392, { align: 'center', size: 11 });
        for (i = -2; i <= 2; i++) A.line(g, [[152, 310], [x, 310 + i * (3 + S.display * .25)]], 'rgba(240,180,41,' + (inten * .7).toFixed(2) + ')', 1.2, [5, 5]);
        A.rect(g, x + 26, 322, 8, 30, A.metal(g, x + 26, 0, x + 34, 0)); A.rect(g, x + 10, 350, 40, 6, '#3a444d', null, 2);
        A.rect(g, x, 296 - (S.dragging ? 2 : 0), 62, 28, A.grad(g, 0, 296, 0, 324, [[0, '#e3e9ee'], [.3, '#9aa6b1'], [.8, '#56626c'], [1, '#2a323a']]), S.hover || S.dragging ? C.gold : 'rgba(255,255,255,.2)', 8);
        g.save(); g.fillStyle = 'rgba(40,46,52,.9)'; g.beginPath(); g.ellipse(x + 2, 310, 4, 13, 0, 0, 6.2832); g.fill(); g.restore();
        A.label(g, 'GM tube: drag it', x + 32, 282, { align: 'center', size: 11, color: C.gold });
        A.wire(g, [[x + 62, 310], [x + 84, 300], [524, 304]], '#20252b', 2.6, true);
        A.label(g, bg == null ? 'Measure the background first, then count for 10 s at each distance.' : 'Window of the GM tube at ' + S.value.toFixed(0) + ' cm. Background: ' + bg.toFixed(2) + ' counts per second.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var bg = null, count = 0, target = 0, ready = false, clock = b.timer({ label: 'Count clock', speed: 10, max: 10, onTick: function (t) { count = t; }, onEnd: function () { ready = true; b.animate(false); b.note('Count finished: ' + target + ' counts in 10 s. Record the corrected rate.', 'ok'); } });
    function expected(d) { return 18000 / (d * d); }
    function pois(m) {
      if (!(m > 0)) return 0;
      if (m > 30) return Math.max(0, Math.round(m + Math.sqrt(m) * b.noise(1)));
      var lim = Math.exp(-m), k = 0, p = 1;
      do { k++; p *= Math.random(); } while (p > lim);
      return k - 1;
    }
    b.action('Measure background for 10 s', function () { bg = Math.max(.05, .4 + b.noise(.04)); b.note('Background count rate recorded: ' + bg.toFixed(2) + ' s⁻¹. Keep it for every corrected reading.', 'ok'); }, { id: 'background' });
    b.action('Start a 10 s count', function () { target = pois((expected(S.value) + (bg == null ? .4 : bg)) * 10); ready = false; count = 0; clock.reset(); clock.start(); b.animate(true); b.note('Counting for 10 s. Keep the source and tube fixed.'); }, { gold: true, id: 'count' });
    b.action('Record corrected rate', function () {
      if (bg == null) { b.note('Measure the background count rate first.', 'bad'); return; }
      if (!ready) { b.note('Start a 10 s count at this distance first, and wait for it to finish.', 'bad'); return; }
      var counts = target, raw = counts / 10, corrected = Math.max(0, raw - bg); ready = false;
      b.record({ d: S.value, raw: raw, C: corrected, inv: 1 / (S.value * S.value) });
      b.note('Corrected count rate recorded with background subtracted.', 'ok');
    }, { id: 'record' });
    b.table({ columns: [{ id: 'd', head: 'Distance d / cm', dp: 0, read: { tol: 1, hint: 'Read the GM tube position on the rule to the nearest 1 cm.' } }, { id: 'raw', head: 'Measured rate / s⁻¹', dp: 1 }, { id: 'C', head: 'Corrected rate C / s⁻¹', dp: 1 }, { id: 'inv', head: '1/d² / cm⁻²', dp: 5, calc: function (r) { return r.inv; } }], empty: 'No count rates yet. Measure background, then record at each distance.' });
    b.graph({ title: 'Corrected count rate against reciprocal distance squared', x: 'inv', y: 'C', xLabel: 'reciprocal distance squared 1/d² / cm⁻²', yLabel: 'corrected count rate C / s⁻¹', fit: 'origin', zeroX: true, zeroY: true });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows) { if (rows.length < 2) return null; var lo = rows[0].d, hi = rows[rows.length - 1].d; return hi > lo ? rows[0].C / rows[rows.length - 1].C / Math.pow(hi / lo, 2) : null; }, uncQ: 'Percentage uncertainty in the first distance in your table, taking its uncertainty as ±1 cm', uncertainty: function (rows) { return rows.length ? 1 / rows[0].d * 100 : null; }, gradUnit: 's⁻¹ cm²', finalQ: 'Inverse-square ratio from your extreme readings', finalUnit: '', finalDp: 3,
      finalHow: 'C1/C2 should equal (d2/d1)². A value near 1 supports the inverse-square law.',
      result: function (rows, fit) { if (!fit) return 'Record corrected rates at three or more distances.'; var expectedC = expected(20); return 'The points follow C ∝ 1/d² with gradient <b>' + fit.m.toFixed(1) + ' s⁻¹ cm²</b>. At 20 cm this gives approximately ' + (fit.m / 400).toFixed(1) + ' s⁻¹, compared with the model value of ' + expectedC.toFixed(1) + ' s⁻¹.'; },
      limitations: [{ t: 'The effective source-to-detector distance includes parts inside the source holder and GM tube.', ok: 1, why: 'The scale distance is not exactly the physical distance.' }, { t: 'Background and Poisson randomness affect low count rates.', ok: 1, why: 'Counts fluctuate naturally, especially at large distances.' }, { t: 'The source and detector are not ideal points.', ok: 1, why: 'Their finite sizes make inverse-square behaviour approximate at short distances.' }],
      improvements: [{ t: 'Subtract a separately measured background count rate.', ok: 1, why: 'It leaves the rate due to the source alone.' }, { t: 'Count for longer intervals, especially at large distances.', ok: 1, why: 'It reduces the relative Poisson uncertainty.' }, { t: 'Use an offset correction if fitting 1/√C against d.', ok: 1, why: 'It accounts for the effective positions inside the holders.' }],
      questions: [{ q: 'Why must background be measured separately?', a: 'The counter detects radiation from the surroundings as well as the source. Subtracting background leaves the source count rate and prevents a false non-zero intercept.', marks: 2 }, { q: 'Why do repeated counts differ even with identical apparatus?', a: 'Radioactive decay is random, so counts in equal intervals follow Poisson statistics and fluctuate about the mean.', marks: 2 }, { q: 'Why can the graph have an offset in a real experiment?', a: 'The source and detector have finite dimensions, so the effective radiation distance differs from the scale reading by a constant offset.', marks: 2 }] });

    b.onReset(function () { bg = null; clock.reset(); });

  }
});
})();
