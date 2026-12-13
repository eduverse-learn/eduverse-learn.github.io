/* EduVerse A Level Physics lab: phys-cantilever */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-cantilever',
  title: 'Bending a loaded beam',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure depression of a clamped metre rule against load and projecting length.',
  theory: { a: 'For a cantilever, depression s = kFL³. A graph of s against F is linear, and a graph of lg s against lg L has gradient 3.' },
  apparatus: ['metre rule clamped to the bench', 'slotted masses and hanger', 'vertical millimetre rule and pointer', 'G-clamp and wooden blocks'],
  method: ['Set the projecting length and drag masses onto the end. Read the depression with the magnified pointer scale.', 'Vary load for a fixed length and plot s against F.', 'Use a fixed load and vary projecting length from 0.40 to 0.90 m. Plot lg s against lg L.'],
  safety: ['Clamp the rule securely and keep feet away from falling masses.', 'Do not exceed the elastic range of the rule.', 'Read the pointer at eye level after the beam stops moving.'],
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


    var S = makeScene(b, { control: { id: 'length', label: 'Projecting length', type: 'range', min: .4, max: .9, step: .05, value: .8, unit: 'm', dp: 2 },
      drag: { x: 264, y: 150, w: 190, h: 150 }, note: 'The projecting length and control are synchronised.',
      draw: function (g, t, S, H) {
        var F = load || 2, Lp = 380 * S.display, xe = 112 + Lp, dep = .02 * F * Math.pow(S.display, 3), dpx = dep * 900, y0 = 222, xx, i, ye = y0 + dpx;
        /* bench block and G-clamp holding the rule */
        A.shadow(g, 86, 350, 70, 8, .38); A.box3(g, 30, 232, 96, 110, { d: 12, color: '#6b5236' });
        A.wire(g, [[60, 206], [60, 196], [26, 196], [26, 262], [60, 262], [60, 250]], '#9aa6b1', 5); A.rect(g, 52, 206, 16, 14, '#3a444d', 'rgba(255,255,255,.2)', 3);
        /* the beam: a metre rule that bends under the load */
        g.save(); g.lineCap = 'butt'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 12; g.beginPath(); g.moveTo(40, y0 + 4); g.lineTo(112, y0 + 4); for (xx = 0; xx <= Lp; xx += 6) g.lineTo(112 + xx, y0 + 4 + dpx * (3 * xx * xx * Lp - xx * xx * xx) / (2 * Lp * Lp * Lp)); g.stroke();
        g.strokeStyle = A.grad(g, 0, y0 - 6, 0, y0 + 6 + dpx, [[0, '#e2bd83'], [1, '#a57f47']]); g.lineWidth = 10; g.beginPath(); g.moveTo(40, y0); g.lineTo(112, y0); for (xx = 0; xx <= Lp; xx += 6) g.lineTo(112 + xx, y0 + dpx * (3 * xx * xx * Lp - xx * xx * xx) / (2 * Lp * Lp * Lp)); g.lineTo(xe, ye); g.stroke(); g.restore();
        A.line(g, [[112, 240], [112, 262]], C.dim, 1); A.line(g, [[xe, ye + 46 + F * 7], [xe, ye + 60 + F * 7]], C.dim, 1);
        A.arrow(g, (112 + xe) / 2, 256, 114, 256, C.dim, 1); A.arrow(g, (112 + xe) / 2, 256, xe - 2, 256, C.dim, 1); A.label(g, 'projecting length L = ' + S.value.toFixed(2) + ' m', (112 + xe) / 2, 270, { align: 'center', size: 11, color: C.ink });
        /* masses hung from the free end */
        A.line(g, [[xe - 6, ye + 5], [xe - 6, ye + 30]], '#e9e2cf', 1.4); A.mass(g, xe - 6, ye + 30, 22, 4, ''); for (i = 0; i < Math.round(F * 2); i++) A.mass(g, xe - 6, ye + 35 + i * 6, 30, 5, '');
        A.label(g, 'load ' + F.toFixed(1) + ' N', xe - 30, ye + 44, { size: 11, color: C.gold, align: 'right' });
        A.circle(g, xe, ye, 6, S.hover || S.dragging ? C.gold : 'rgba(240,180,41,.5)'); A.label(g, 'free end: drag to change L', xe, y0 - 22, { align: 'center', size: 11, color: C.gold });
        /* vertical rule with a pointer, and the magnified scale */
        A.stand(g, 560, 180, 232, 0, 0); A.ruler(g, 524, 222, 180, { vertical: true, max: 20, major: 5, minor: .5 }); A.label(g, 'cm', 534, 212, { align: 'center', size: 10 });
        A.line(g, [[xe + 6, ye], [522, ye]], C.teal, 1.4, [4, 4]);
        A.zoom(g, 60, 60, { value: dep * 100, minor: .1, major: 1, unit: 'cm', title: 'Depression of the free end', w: 120, h: 130, color: C.gold });
        A.label(g, 'Read the depression of the free end. Change the load, then the projecting length.', 330, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var load = 2, cLoad = b.control({ id: 'load', label: 'Load on the beam', type: 'range', min: .5, max: 5, step: .5, value: 2, unit: 'N', dp: 1, onChange: function (v) { load = v; } });
    b.action('Record the depression', function () { var s = .02 * load * Math.pow(S.value, 3) * (1 + b.noise(.008)); b.record({ L: S.value, F: load, s: s * 100, logL: (1 / Math.LN10) * Math.log(S.value), logS: (1 / Math.LN10) * Math.log(s * 100) }); b.note('Depression recorded after the beam stopped moving.', 'ok'); }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'L', head: 'Projecting length L / m', dp: 2 }, { id: 'F', head: 'Load F / N', dp: 1 }, { id: 's', head: 'Depression s / cm', dp: 2, read: { tol: .05, hint: 'Read the pointer to the nearest 0.05 cm at eye level.' } }, { id: 'logL', head: 'lg L', dp: 3 }, { id: 'logS', head: 'lg s', dp: 3 }], empty: 'No depressions yet. Set length and load, then record the pointer reading.' });
    b.graph({ title: 'Depression against load', x: 'F', y: 's', xLabel: 'load F / N', yLabel: 'depression s / cm', fit: 'origin', filter: function (r) { return Math.abs(r.L - S.value) < .001; } });
    b.graph({ title: 'lg s against lg L: depression against projecting length', x: 'logL', y: 'logS', xLabel: 'lg L', yLabel: 'lg s', fit: 'linear', zeroX: false, zeroY: false, filter: function (r) { return Math.abs(r.F - load) < .001; } });
    analysis(b, { fitIndex: 1, gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m : null; }, uncQ: 'Percentage uncertainty in the first depression in your table, taking its uncertainty as ±0.05 cm', uncertainty: function (rows) { return rows.length ? .05 / rows[0].s * 100 : null; }, gradUnit: '', finalQ: 'Power of projecting length from your log graph', finalUnit: '', finalDp: 2,
      finalHow: 'The gradient of lg s against lg L is the power n in s ∝ Lⁿ. It should be close to 3.',
      result: function (rows, fit) { if (!fit) return 'Record at least three projecting lengths for the log graph.'; return 'Gradient of lg s against lg L = <b>' + fit.m.toFixed(2) + '</b>. Accepted power: 3.00 (' + Math.abs((fit.m - 3) / 3 * 100).toFixed(1) + '% difference). Depression also increases linearly with load at fixed length.'; },
      limitations: [{ t: 'The beam continues to move slightly after a mass is added.', ok: 1, why: 'Reading before equilibrium changes the measured depression.' }, { t: 'The clamp is not perfectly rigid.', ok: 1, why: 'Movement at the support adds to the apparent bending.' }, { t: 'The pointer and vertical rule have finite precision.', ok: 1, why: 'Small depressions have large percentage uncertainty.' }],
      improvements: [{ t: 'Wait for the beam to stop moving before reading.', ok: 1, why: 'It gives a consistent equilibrium depression.' }, { t: 'Use a rigid clamp and check for movement at the support.', ok: 1, why: 'It makes the cantilever model valid.' }, { t: 'Use a longer projecting length for larger depression.', ok: 1, why: 'It reduces percentage scale uncertainty.' }],
      questions: [{ q: 'Why is the log graph used for the length investigation?', a: 'Taking logs (lg) of s = kL³ gives lg s = 3 lg L + log k, so the gradient is the power 3.', marks: 2 }, { q: 'Why should only one variable be changed at a time?', a: 'Both load and length affect depression. Keeping one fixed allows the effect of the other to be identified.', marks: 2 }, { q: 'Why must the beam remain elastic?', a: 'The cantilever relation assumes bending is proportional to load and length cubed. Permanent deformation would change the rule’s behaviour.', marks: 2 }] });

    b.onReset(function () { load = 2; cLoad.set(2); });

  }
});
})();
