/* EduVerse A Level Physics lab: phys-doubleslit */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-doubleslit',
  title: "Young's double-slit experiment",
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure fringe spacing at different screen distances and use the result to find the wavelength of laser light.',
  theory: { a: 'For small angles, fringe spacing x = λD/a. A graph of x against D has gradient λ/a.' },
  apparatus: ['laser of wavelength 635 nm', 'double slit of separation 0.25 mm or 0.50 mm', 'screen on an optical rail', 'metre rule and millimetre fringe scale'],
  method: ['Set the slit separation. Drag the screen to choose D between 1.0 and 3.0 m.', 'Measure the distance across 10 fringe spacings, then divide by 10.', 'Repeat for at least five screen distances and plot fringe spacing against D.'],
  safety: ['Never look into the laser beam or point it at anyone.', 'Remove reflective objects and use a matt screen to avoid stray reflections.', 'Switch off the laser when adjusting the apparatus.'],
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


    var a = .25, S = makeScene(b, { control: { id: 'distance', label: 'Screen distance D', type: 'range', min: 1, max: 3, step: .1, value: 2, unit: 'm', dp: 1 },
      drag: { x: 315, y: 236, w: 230, h: 130 }, note: 'The screen and distance control are synchronised.',
      draw: function (g, t, S, H) {
        var spacing = .635 * S.display / a, x = 200 + 115 * S.display, i, px, sc = Math.max(1.6, spacing * 2.2);
        /* optical bench with a scale: the zero is at the double slit */
        A.shadow(g, 330, 384, 300, 8, .35); A.rect(g, 36, 346, 580, 8, A.metal(g, 0, 346, 0, 354), null, 3);
        A.ruler(g, 200, 356, 345, { max: 3, major: 1, minor: .1 }); A.label(g, 'distance from the slits / m', 372, 392, { align: 'center', size: 11 });
        /* laser */
        A.shadow(g, 92, 350, 60, 5, .35); A.box3(g, 44, 300, 98, 44, { d: 8, color: '#3b4650' }); A.rect(g, 142, 314, 14, 14, A.metal(g, 0, 314, 0, 328)); A.label(g, 'LASER', 93, 322, { align: 'center', size: 9, color: '#c3ccd3' });
        g.save(); g.fillStyle = '#f0b429'; g.beginPath(); g.moveTo(60, 286); g.lineTo(74, 262); g.lineTo(88, 286); g.closePath(); g.fill(); g.restore(); A.label(g, '!', 74, 278, { align: 'center', size: 12, color: '#11161b', bold: true });
        /* beam, slits and screen */
        g.save(); g.shadowColor = '#ff4d3d'; g.shadowBlur = 8; A.line(g, [[156, 321], [200, 321]], '#ff5a4a', 2); g.restore();
        g.save(); g.fillStyle = 'rgba(255,90,74,.10)'; g.beginPath(); g.moveTo(200, 321); g.lineTo(x, 262); g.lineTo(x, 340); g.closePath(); g.fill(); g.restore();
        A.rect(g, 196, 262, 8, 84, A.grad(g, 196, 0, 204, 0, [[0, '#4a555f'], [.4, '#20272e'], [1, '#12161a']]), 'rgba(255,255,255,.2)', 2); A.rect(g, 190, 340, 20, 8, '#3a444d');
        A.label(g, 'double slit, a = ' + a.toFixed(2) + ' mm', 200, 248, { align: 'center', size: 11, color: C.ink });
        A.rect(g, x - 5, 240 - (S.dragging ? 3 : 0), 10, 106, A.grad(g, x - 5, 0, x + 5, 0, [[0, '#ffffff'], [.5, '#dcdcd4'], [1, '#8c8c84']]), 'rgba(255,255,255,.3)', 2); A.rect(g, x - 12, 340, 24, 8, '#3a444d');
        A.label(g, 'screen: drag it', x, 226, { align: 'center', size: 11, color: C.gold });
        /* front view of the screen with a millimetre scale */
        A.rect(g, 250, 58, 250, 110, 'rgba(8,12,16,.78)', C.rim, 10); A.label(g, 'Front view of the screen', 375, 74, { align: 'center', size: 11.5, color: C.ink });
        g.save(); g.beginPath(); g.rect(262, 86, 226, 50); g.clip(); g.fillStyle = '#f4f4ec'; g.fillRect(262, 86, 226, 50);
        for (i = -40; i <= 40; i++) { px = 375 + i * sc; g.fillStyle = 'rgba(235,60,50,' + (.25 + .7 * Math.exp(-i * i / 220)).toFixed(2) + ')'; g.fillRect(px - sc * .28, 88, sc * .56, 46); } g.restore();
        A.line(g, [[375 - 5 * sc, 142], [375 + 5 * sc, 142]], C.gold, 1.6); A.line(g, [[375 - 5 * sc, 138], [375 - 5 * sc, 146]], C.gold, 1.6); A.line(g, [[375 + 5 * sc, 138], [375 + 5 * sc, 146]], C.gold, 1.6);
        A.label(g, 'ten fringe spacings', 375, 156, { align: 'center', size: 10.5, color: C.gold });
        A.zoom(g, 520, 66, { value: 10 * spacing, minor: 1, major: 10, unit: 'mm', title: 'Ten spacings', w: 104, h: 150, color: C.gold });
        A.label(g, 'D = ' + S.value.toFixed(1) + ' m. Read the distance across ten fringe spacings.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var cA = b.control({ id: 'slits', label: 'Slit separation', type: 'select', value: .25, options: [[.25, '0.25 mm'], [.5, '0.50 mm']], onChange: function (v) { a = v; } });
    b.action('Record across 10 fringes', function () {
      var x = .635 * S.value / a, measured = 10 * x * (1 + b.noise(.008));
      b.record({ D: S.value, a: a, span: measured, x: measured / 10 });
      b.note('Distance across 10 spacings recorded. Divide by 10 to find one fringe spacing.', 'ok');
    }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'D', head: 'Screen distance D / m', dp: 1 }, { id: 'a', head: 'Slit separation a / mm', dp: 2 }, { id: 'span', head: 'Across 10 fringes / mm', dp: 1, read: { tol: .5, hint: 'Read across 10 complete fringe spacings to the nearest 0.5 mm.' } }, { id: 'x', head: 'Fringe spacing x / mm', dp: 2, calc: function (r) { return r.span / 10; } }], empty: 'No fringe measurements yet. Measure across 10 spacings for each screen distance.' });
    b.graph({ title: 'Fringe spacing against screen distance', x: 'D', y: 'x', xLabel: 'screen distance D / m', yLabel: 'fringe spacing x / mm', fit: 'origin' });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m * a * 1000 : null; }, uncQ: 'Percentage uncertainty in the first distance across 10 fringes in your table, taking its uncertainty as ±0.5 mm', uncertainty: function (rows) { return rows.length ? .5 / rows[0].span * 100 : null; }, gradUnit: 'mm m⁻¹', finalQ: 'Wavelength from your gradient', finalUnit: 'nm', finalDp: 0,
      finalHow: 'Use λ = gradient × slit separation. With x in mm and D in m, the wavelength is in nm when a is in mm.',
      result: function (rows, fit) { if (!fit) return 'Record at least two screen distances to find the wavelength.'; var lam = fit.m * a * 1000; return 'Gradient = <b>' + fit.m.toFixed(3) + ' mm m⁻¹</b>, so λ = gradient × a = <b>' + lam.toFixed(0) + ' nm</b>. Accepted value: 635 nm (' + Math.abs((lam - 635) / 635 * 100).toFixed(1) + '% difference).'; },
      limitations: [{ t: 'Fringe centres are difficult to judge because the bright bands have width.', ok: 1, why: 'This affects the measured spacing.' }, { t: 'The screen may not be exactly parallel to the slits.', ok: 1, why: 'The measured distance D differs from the perpendicular distance.' }, { t: 'The small-angle approximation introduces a small systematic error.', ok: 1, why: 'It is less accurate at larger fringe angles.' }],
      improvements: [{ t: 'Measure across many fringe spacings rather than one.', ok: 1, why: 'The same scale uncertainty becomes a smaller percentage.' }, { t: 'Use a larger screen distance while keeping fringes visible.', ok: 1, why: 'It increases the measured spacing.' }, { t: 'Check that the screen is parallel to the slit plane.', ok: 1, why: 'It makes D the correct geometric distance.' }],
      questions: [{ q: 'Why is the distance across 10 fringes measured instead of one?', a: 'It increases the measured distance by a factor of ten, so the absolute scale uncertainty is a much smaller percentage of the fringe spacing.', marks: 2 }, { q: 'What happens to fringe spacing when slit separation is halved?', a: 'The fringe spacing doubles because x = λD/a.', marks: 1 }, { q: 'Why are laser safety precautions necessary even though the beam is narrow?', a: 'A narrow laser beam can concentrate energy into a small area of the retina and cause permanent eye damage. Avoid direct and reflected beams.', marks: 2 }] });

    b.onReset(function () { a = .25; cA.set(.25); });

  }
});
})();
