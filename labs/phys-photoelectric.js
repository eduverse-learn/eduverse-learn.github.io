/* EduVerse A Level Physics lab: phys-photoelectric */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-photoelectric',
  title: 'Planck constant with LEDs',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Find the threshold p.d. of five LEDs and use their wavelengths to determine the Planck constant.',
  theory: { a: 'At the photoelectric threshold, eV = hc/λ − W. A graph of threshold V against 1/λ has gradient hc/e.' },
  apparatus: ['red 630 nm, orange 605 nm, green 525 nm, blue 470 nm and violet 405 nm LEDs', 'potentiometer and d.c. supply', 'voltmeter and microammeter', 'dark viewing tube'],
  method: ['Choose an LED. Drag the potentiometer knob until the LED just begins to glow through the viewing tube.', 'Record the threshold p.d. and repeat for all five LEDs.', 'Plot threshold p.d. against reciprocal wavelength and calculate h from the gradient.'],
  safety: ['Do not stare directly at bright LEDs; use the viewing tube.', 'Keep the current within the LED rating by using a series resistor.', 'Judge the first visible glow under the same low-light conditions each time.'],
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


    var lambda = 630, S = makeScene(b, { control: { id: 'voltage', label: 'Potentiometer output', type: 'range', min: 0, max: 3, step: .01, value: 0, unit: 'V', dp: 2 },
      drag: { x: 52, y: 372, w: 126, h: 30 }, note: 'The knob and potentiometer control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var threshold = 1239.84 / lambda - .35, glow = Math.max(0, Math.min(1, (S.display - threshold) / .45)), kx = 52 + 126 * S.display / 3;
        var COLS = { 630: '255,60,48', 605: '255,138,31', 525: '51,209,122', 470: '61,139,255', 405: '155,92,255' }, rgb = COLS[lambda] || '255,220,120', cx = 318, cy = 322;
        /* supply with a potentiometer slider */
        A.shadow(g, 120, 414, 90, 7, .35); A.box3(g, 38, 336, 156, 72, { d: 10, color: '#2f3a44' }); scr(g, 50, 346, 132, S.value.toFixed(2) + ' V'); A.label(g, 'POTENTIOMETER', 116, 396, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.rect(g, 52, 380, 126, 6, '#12161a', 'rgba(255,255,255,.2)', 3); A.ball(g, kx, 383, 8 + (S.dragging ? 1.5 : 0), C.gold);
        /* meters */
        A.shadow(g, 520, 330, 76, 6, .35); A.box3(g, 452, 262, 136, 60, { d: 9, color: '#2f3a44' }); scr(g, 462, 272, 116, S.value.toFixed(2) + ' V'); A.label(g, 'VOLTMETER', 520, 310, { align: 'center', size: 9, color: '#c3ccd3' });
        A.shadow(g, 520, 414, 76, 6, .35); A.box3(g, 452, 346, 136, 60, { d: 9, color: '#2f3a44' }); scr(g, 462, 356, 116, (Math.max(0, S.value - threshold) * 4).toFixed(2) + ' µA'); A.label(g, 'MICROAMMETER', 520, 394, { align: 'center', size: 9, color: '#c3ccd3' });
        /* LED on a board, viewed down a black tube so the first glow can be judged */
        A.wire(g, [[194, 360], [240, 352], [286, 340]], '#c0392b', 3.2, true); A.wire(g, [[350, 340], [400, 352], [452, 376]], '#c0392b', 3.2, true);
        A.wire(g, [[330, 340], [390, 312], [452, 300]], '#20252b', 2.2, true); A.wire(g, [[306, 340], [380, 296], [452, 284]], '#c0392b', 2.2, true);
        A.wire(g, [[588, 376], [612, 398], [330, 424], [150, 418], [140, 408]], '#20252b', 3.2, true);
        A.board(g, 276, 344, 84, 10, '#27402f'); A.post(g, 286, 346, '#b9882a'); A.post(g, 350, 346, '#b9882a');
        if (glow > 0) { var z = g.createRadialGradient(cx, cy, 3, cx, cy, 30 + 70 * glow); z.addColorStop(0, 'rgba(' + rgb + ',' + (.35 + .6 * glow).toFixed(2) + ')'); z.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = z; g.fillRect(cx - 110, cy - 110, 220, 220); }
        A.rect(g, cx - 3, cy + 6, 2, 16, '#c9d2d9'); A.rect(g, cx + 2, cy + 6, 2, 16, '#c9d2d9');
        var bg = g.createRadialGradient(cx - 4, cy - 6, 1, cx, cy, 14); bg.addColorStop(0, glow > 0 ? '#ffffff' : 'rgba(' + rgb + ',.55)'); bg.addColorStop(1, 'rgba(' + rgb + ',' + (.3 + .6 * glow).toFixed(2) + ')'); A.circle(g, cx, cy, 12, bg, 'rgba(255,255,255,.35)');
        A.label(g, 'LED, ' + lambda + ' nm', cx, 286, { align: 'center', size: 12, color: C.ink });
        A.label(g, glow <= 0 ? 'not lit' : glow < .14 ? 'just glowing: this is the threshold' : 'clearly bright: you have gone past the threshold', cx, 268, { align: 'center', size: 11, color: glow > 0 && glow < .14 ? C.ok : glow > 0 ? C.gold : C.dim });
        A.label(g, 'Raise the p.d. slowly until the LED just starts to glow.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var cL = b.control({ id: 'led', label: 'LED wavelength', type: 'select', value: 630, options: [[630, 'Red: 630 nm'], [605, 'Orange: 605 nm'], [525, 'Green: 525 nm'], [470, 'Blue: 470 nm'], [405, 'Violet: 405 nm']], onChange: function (v) { lambda = v; } });
    b.action('Record the threshold', function () {
      var threshold = 1239.84 / lambda - .35;
      if (S.value < threshold - .005) { b.note('The LED is not lit yet. Raise the p.d. slowly until it just starts to glow.', 'bad'); return; }
      if (S.value > threshold + .06) { b.note('The LED is clearly bright. Lower the p.d. until it only just glows, then record.', 'bad'); return; }
      b.record({ lambda: lambda, V: S.value + b.noise(.005), inv: 1000 / lambda });
      b.note('Threshold recorded. Judge the first glow, not a clearly bright LED, for every wavelength.', 'ok');
    }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'lambda', head: 'Wavelength λ / nm', dp: 0 }, { id: 'V', head: 'Threshold V / V', dp: 2 }, { id: 'inv', head: '1/λ / 10⁶ m⁻¹', dp: 3, calc: function (r) { return r.inv; } }], empty: 'No thresholds yet. Raise the p.d. until each LED just lights and record.' });
    b.graph({ title: 'Threshold p.d. against reciprocal wavelength', x: 'inv', y: 'V', xLabel: '1/λ / 10⁶ m⁻¹', yLabel: 'threshold p.d. V / V', fit: 'linear', zeroX: false, zeroY: false });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m * 1e-6 * 1.602176634e-19 / 299792458 / 1e-34 : null; }, uncQ: 'Percentage uncertainty in the first threshold p.d. in your table, taking its uncertainty as ±0.01 V', uncertainty: function (rows) { return rows.length ? .01 / rows[0].V * 100 : null; }, gradUnit: '× 10⁻⁶ V m', finalQ: 'Planck constant from your gradient', finalUnit: '× 10⁻³⁴ J s', finalDp: 2,
      finalHow: 'The gradient is hc/e, so multiply it by e = 1.602 × 10⁻¹⁹ C and divide by c = 3.00 × 10⁸ m s⁻¹.',
      result: function (rows, fit) { if (!fit) return 'Record thresholds for at least three LEDs to determine h.'; var h = fit.m * 1e-6 * 1.602176634e-19 / 299792458; return 'Gradient = <b>' + fit.m.toFixed(3) + ' × 10⁻⁶ V m</b>, so h = gradient × e = <b>' + (h / 1e-34).toFixed(2) + ' × 10⁻³⁴ J s</b>. Accepted value: 6.63 × 10⁻³⁴ J s (' + Math.abs((h - 6.63e-34) / 6.63e-34 * 100).toFixed(1) + '% difference).'; },
      limitations: [{ t: 'The point where the LED first glows is subjective.', ok: 1, why: 'Small currents and ambient light make the threshold uncertain.' }, { t: 'The LED wavelengths have manufacturing tolerances.', ok: 1, why: 'The stated wavelength may differ from the actual peak.' }, { t: 'Contact p.d. affects the intercept.', ok: 1, why: 'The threshold includes circuit contact potentials as well as photon energy.' }],
      improvements: [{ t: 'Use the same dark viewing conditions for every LED.', ok: 1, why: 'It makes the first-glow judgement consistent.' }, { t: 'Approach the threshold from above and below and take a mean.', ok: 1, why: 'It reduces the subjective threshold error.' }, { t: 'Use all five wavelengths over a wide range.', ok: 1, why: 'It improves the reliability of the gradient.' }],
      questions: [{ q: 'What does the gradient of threshold V against 1/λ represent?', a: 'The gradient is hc/e, the energy of one photon per unit charge. Multiplying by e gives the Planck constant.', marks: 2 }, { q: 'Why is the threshold higher for violet light than red light?', a: 'Violet photons have shorter wavelength and therefore higher photon energy, so a larger threshold p.d. is required.', marks: 2 }, { q: 'What does a non-zero intercept suggest?', a: 'There is a contact or work-function p.d. in the circuit, so the threshold is not simply photon energy divided by e alone.', marks: 2 }] });

    b.onReset(function () { lambda = 630; cL.set(630); });

  }
});
})();
