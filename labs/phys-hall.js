/* EduVerse A Level Physics lab: phys-hall */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-hall',
  title: 'Magnetic field with a Hall probe',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure magnetic flux density at the centre of a solenoid and along its axis using a calibrated Hall probe.',
  theory: { a: 'At the centre of a long solenoid, B = μ0nI. At the end of an ideal long solenoid the field is approximately half the central value.' },
  apparatus: ['long solenoid with 1200 turns per metre', 'd.c. supply and ammeter', 'calibrated Hall probe in mT', 'metre rule and clamp'],
  method: ['Place the probe at the solenoid centre. Record B for at least five supply currents.', 'Drag the probe along the axis through one end and record B against position.', 'Compare B against I at the centre and the field at the end with the centre.'],
  safety: ['Keep the supply current within the solenoid rating and switch off between adjustments.', 'Keep ferromagnetic objects away from the probe.', 'Align the probe along the solenoid axis for comparable readings.'],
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


    var current = 1, S = makeScene(b, { control: { id: 'position', label: 'Probe position along axis', type: 'range', min: -.3, max: .3, step: .01, value: 0, unit: 'm', dp: 2 },
      drag: { x: 200, y: 232, w: 240, h: 150 }, note: 'The Hall probe and position control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var x = 320 + 400 * S.display, i, sp;
        sp = A.supply(g, 30, 282, 112, 56, { value: current.toFixed(1) + ' A', label: 'd.c. supply' });
        /* solenoid on two supports, with a rule under its axis */
        A.shadow(g, 320, 348, 150, 8, .38); A.rect(g, 214, 316, 10, 26, '#3a444d'); A.rect(g, 416, 316, 10, 26, '#3a444d');
        A.rect(g, 200, 252, 240, 64, 'rgba(200,228,255,.10)', C.glass, 8);
        for (i = 0; i < 30; i++) { g.save(); g.strokeStyle = i % 2 ? 'rgba(214,140,78,.95)' : 'rgba(170,104,52,.95)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(204 + i * 8, 284, 5, 33, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); g.restore(); }
        A.wire(g, [sp.plus, [150, 300], [176, 268], [200, 262]], '#c0392b', 3.4, true); A.wire(g, [sp.minus, [120, 350], [300, 364], [452, 340], [440, 308]], '#20252b', 3.4, true);
        A.ruler(g, 200, 372, 240, { max: 60, major: 10, minor: 1 }); A.label(g, 'cm along the axis (the centre of the solenoid is at 30)', 320, 404, { align: 'center', size: 11 });
        /* Hall probe on its rod, entering from the right */
        A.wire(g, [[x + 4, 284], [470, 284]], '#9aa6b1', 4); A.rect(g, 470, 276, 34, 16, A.grad(g, 0, 276, 0, 292, [[0, '#4a555f'], [1, '#1c232a']]), 'rgba(255,255,255,.2)', 4);
        A.rect(g, x - 6, 276 - (S.dragging ? 2 : 0), 12, 16, '#1f262d', C.gold, 2); A.line(g, [[x, 292], [x, 372]], 'rgba(240,180,41,.5)', 1, [3, 3]);
        A.label(g, 'Hall probe: drag it', x, 238, { align: 'center', size: 11, color: C.gold });
        A.wire(g, [[504, 284], [530, 300], [540, 322]], '#20252b', 2.6, true);
        A.shadow(g, 560, 346, 60, 6, .35); A.box3(g, 500, 290, 116, 48, { d: 8, color: '#2f3a44' }); scr(g, 508, 298, 100, fieldAt(S.value).toFixed(2) + ' mT'); A.label(g, 'TESLAMETER', 558, 330, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.label(g, 'solenoid: 1200 turns per metre', 320, 222, { align: 'center', size: 11 });
        A.label(g, 'Probe ' + (Math.abs(S.value) < .005 ? 'at the centre' : (Math.abs(S.value) * 100).toFixed(0) + ' cm from the centre') + (Math.abs(S.value) >= .295 ? ', at the end of the solenoid' : ''), 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var cI = b.control({ id: 'current', label: 'Supply current', type: 'range', min: 0, max: 5, step: .1, value: 1, unit: 'A', dp: 1, onChange: function (v) { current = v; } });
    function fieldAt(x) { var z = Math.abs(x) < .2 ? 1 : Math.max(.5, 1 - (Math.abs(x) - .2) * 2); return 4 * Math.PI * 1e-7 * 1200 * current * z * 1000; }
    b.action('Record field and position', function () { b.record({ x: S.value, I: current, B: fieldAt(S.value) * (1 + b.noise(.006)) }); b.note('Hall reading recorded. Keep the probe orientation unchanged.', 'ok'); }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'x', head: 'Position x / m', dp: 2, read: { tol: .005, hint: 'Read the probe position on the metre rule to the nearest 5 mm.' } }, { id: 'I', head: 'Current I / A', dp: 1 }, { id: 'B', head: 'Flux density B / mT', dp: 2 }], empty: 'No field readings yet. Drag the Hall probe and record B and position.' });
    b.graph({ title: 'Flux density against current at the centre', x: 'I', y: 'B', xLabel: 'current I / A', yLabel: 'flux density B / mT', fit: 'origin', filter: function (r) { return Math.abs(r.x) < .001; } });
    b.graph({ title: 'Flux density against position along the axis', x: 'x', y: 'B', xLabel: 'position along axis x / m', yLabel: 'flux density B / mT', fit: 'smooth', zeroX: false, zeroY: false });
    analysis(b, { fitIndex: 0, gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m / (1200 * 1000) : null; }, uncQ: 'Percentage uncertainty in the first flux density in your table, taking its uncertainty as ±0.02 mT', uncertainty: function (rows) { return rows.length && rows[0].B > 0 ? .02 / rows[0].B * 100 : null; }, gradUnit: 'mT A⁻¹', finalQ: 'Permeability of free space from your graph', finalUnit: 'H m⁻¹', finalDp: 7,
      finalHow: 'The gradient is μ0n. Divide by n = 1200 turns per metre, remembering that mT means 10⁻³ T.',
      result: function (rows, fit) { if (!fit) return 'Record central readings at three or more currents.'; var mu = fit.m / (1200 * 1000), expected = 4 * Math.PI * 1e-7; var end = rows.filter(function (r) { return Math.abs(r.x - .2) < .005 && Math.abs(r.I - current) < .001; })[0]; var h = 'Gradient = <b>' + fit.m.toFixed(3) + ' mT A⁻¹</b>, so μ0 = gradient ÷ n = <b>' + mu.toExponential(3) + ' H m⁻¹</b>. Accepted μ0 = 4π × 10⁻⁷ H m⁻¹ (' + Math.abs((mu - expected) / expected * 100).toFixed(1) + '% difference).'; if (end) h += '<br>End field = ' + end.B.toFixed(2) + ' mT; central field is approximately twice this.'; return h; },
      limitations: [{ t: 'It is difficult to hold the probe exactly on the solenoid axis.', ok: 1, why: 'Field strength varies with position.' }, { t: 'The solenoid has a finite length.', ok: 1, why: 'B = μ0nI applies exactly only to an ideal long solenoid.' }, { t: 'The Hall probe calibration and orientation affect the reading.', ok: 1, why: 'The probe measures the component of B in a particular direction.' }],
      improvements: [{ t: 'Use a probe holder that keeps it on the axis.', ok: 1, why: 'It improves position and alignment consistency.' }, { t: 'Take readings at the same current at the centre and end.', ok: 1, why: 'It gives a direct field-ratio comparison.' }, { t: 'Check and correct the probe zero before measuring.', ok: 1, why: 'It removes systematic offset from every reading.' }],
      questions: [{ q: 'Why is the field at one end approximately half the central field?', a: 'The field lines spread out near the end instead of remaining confined along the axis, so the flux density falls to approximately half for an ideal long solenoid.', marks: 2 }, { q: 'How does increasing the number of turns per metre affect B?', a: 'B is directly proportional to n, so doubling n doubles B at the same current and position.', marks: 1 }, { q: 'Why should the supply be switched off between adjustments?', a: 'It prevents overheating of the solenoid and avoids changing current while the probe position is being set.', marks: 2 }] });

    b.onReset(function () { current = 1; cI.set(1); });

  }
});
})();
