/* EduVerse A Level Physics lab: phys-bil */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-bil',
  title: 'Force on a current-carrying wire',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure the magnetic force on a wire in a U-magnet and use it to find the magnetic flux density.',
  theory: { a: 'For a wire perpendicular to the field, F = BIL. A graph of force against current has gradient BL.' },
  apparatus: ['U-magnet on a 0.01 g top-pan balance', 'clamped wire with 5.0 cm in the magnetic field', 'd.c. supply and ammeter', 'reversing switch and connecting leads'],
  method: ['Zero the balance with no current. Record balance change for at least five currents.', 'Reverse the current and confirm that the force changes sign.', 'Convert mass change to force with F = mg and plot F against I.'],
  safety: ['Keep the current below the safe limit for the clamped wire.', 'Do not touch the wire while it carries current.', 'Keep the wire perpendicular to the magnetic field for F = BIL.'],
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


    var S = makeScene(b, { control: { id: 'current', label: 'Current in the wire', type: 'range', min: -5, max: 5, step: .1, value: 0, unit: 'A', dp: 1 },
      drag: { x: 44, y: 372, w: 126, h: 30 }, note: 'The supply knob and current control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var I = S.display, dm = S.value * .08 * .05 / 9.81 * 1000, kx = 44 + 126 * (I + 5) / 10, i, ph;
        /* supply with a current control */
        A.shadow(g, 112, 414, 90, 7, .35); A.box3(g, 30, 336, 156, 72, { d: 10, color: '#2f3a44' }); scr(g, 42, 346, 132, (I >= 0 ? '+' : '−') + Math.abs(S.value).toFixed(1) + ' A'); A.label(g, 'SUPPLY: current in the wire', 108, 396, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.rect(g, 44, 380, 126, 6, '#12161a', 'rgba(255,255,255,.2)', 3); A.line(g, [[107, 376], [107, 390]], 'rgba(255,255,255,.5)', 1); A.ball(g, kx, 383, 8 + (S.dragging ? 1.5 : 0), C.gold);
        /* top-pan balance with the magnet on it */
        A.shadow(g, 360, 414, 120, 8, .38); A.box3(g, 262, 356, 196, 50, { d: 10, color: '#2f3a44' }); scr(g, 302, 368, 116, (dm >= 0 ? '+' : '−') + Math.abs(dm).toFixed(2) + ' g'); A.label(g, 'BALANCE (zeroed with no current)', 360, 398, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.rect(g, 276, 340, 168, 7, A.metal(g, 0, 340, 0, 347), null, 3);
        A.rect(g, 296, 316, 128, 24, A.grad(g, 0, 316, 0, 340, [[0, '#7d8993'], [1, '#2c343b']]), 'rgba(255,255,255,.2)', 3);
        A.block(g, 296, 256, 34, 62, '#c0392b', 'N'); A.block(g, 390, 256, 34, 62, '#2b6fd6', 'S');
        /* the clamped wire between the poles */
        A.stand(g, 214, 196, 150, 284, 30); A.stand(g, 506, 196, 150, 284, -30);
        A.line(g, [[244, 285.5], [476, 285.5]], 'rgba(0,0,0,.5)', 5); A.line(g, [[244, 284], [476, 284]], '#d9925a', 4);
        A.wire(g, [[186, 356], [200, 320], [230, 296], [244, 284]], '#c0392b', 3.2, true); A.wire(g, [[476, 284], [560, 300], [600, 380], [420, 432], [150, 426], [140, 408]], '#20252b', 3.2, true);
        if (Math.abs(I) > .05) { for (i = 0; i < 5; i++) { ph = ((t * .5 * (I > 0 ? 1 : -1) + i / 5) % 1 + 1) % 1; A.circle(g, 252 + ph * 216, 284, 2.4, '#ffe08a'); }
          A.arrow(g, 360, I > 0 ? 300 : 268, 360, I > 0 ? 300 + Math.abs(I) * 8 : 268 - Math.abs(I) * 8, C.teal, 2.4); A.label(g, 'force on the magnet', 372, I > 0 ? 312 : 252, { size: 10.5, color: C.teal }); }
        A.label(g, 'wire: 5.0 cm of it is in the field', 360, 236, { align: 'center', size: 11, color: C.ink });
        A.label(g, 'Drag the supply control. The balance shows the change in reading.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    b.action('Record the force', function () {
      var F = .08 * S.value * .05;
      b.record({ I: S.value, dm: F / 9.81 * 1000 * (1 + b.noise(.004)), F: F * (1 + b.noise(.004)) });
      b.note(S.value < 0 ? 'The balance change is reversed, as expected when current reverses.' : 'Force recorded. Change current without moving the magnet or wire.', S.value < 0 ? 'gold' : 'ok');
    }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'I', head: 'Current I / A', dp: 1 }, { id: 'dm', head: 'Mass change / g', dp: 2 }, { id: 'F', head: 'Force F / N', dp: 4 }], empty: 'No force readings yet. Change the supply current and record the balance change.' });
    b.graph({ title: 'Magnetic force against current', x: 'I', y: 'F', xLabel: 'current I / A', yLabel: 'force F / N', fit: 'origin', zeroX: false, zeroY: false });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m / .05 : null; }, uncQ: 'Percentage uncertainty in the first mass change in your table, taking its uncertainty as ±0.01 g', uncertainty: function (rows) { return rows.length ? .01 / Math.abs(rows[0].dm) * 100 : null; }, gradUnit: 'N A⁻¹', finalQ: 'Magnetic flux density from your gradient', finalUnit: 'T', finalDp: 3,
      finalHow: 'The gradient is BL, so divide it by L = 0.050 m.',
      result: function (rows, fit) { if (!fit) return 'Record at least two currents to calculate B.'; var B = fit.m / .05; return 'Gradient = <b>' + fit.m.toFixed(4) + ' N A⁻¹</b>, so B = gradient ÷ L = <b>' + B.toFixed(3) + ' T</b>. Accepted value: 0.080 T (' + Math.abs((B - .08) / .08 * 100).toFixed(1) + '% difference). Negative currents give negative forces, as expected.'; },
      limitations: [{ t: 'The balance reading is affected by vibration.', ok: 1, why: 'A top-pan balance is sensitive to small movements.' }, { t: 'The wire may not be exactly perpendicular to B.', ok: 1, why: 'Only the perpendicular component of the field contributes to F = BIL.' }, { t: 'The effective length in the field is uncertain.', ok: 1, why: 'The field is not uniform with sharp edges.' }],
      improvements: [{ t: 'Place the balance on a stable, level surface.', ok: 1, why: 'It reduces random balance fluctuations.' }, { t: 'Use an ammeter with suitable resolution and repeat each current.', ok: 1, why: 'It improves current reliability and the gradient.' }, { t: 'Check the alignment and measure the field length carefully.', ok: 1, why: 'It makes the F = BIL model valid.' }],
      questions: [{ q: 'Why does reversing the current reverse the balance change?', a: 'The magnetic force on a current-carrying wire reverses when the current direction reverses, as shown by Fleming’s left-hand rule.', marks: 2 }, { q: 'Why is the force converted from mass change using F = mg?', a: 'The balance reports the equivalent mass that would produce the measured normal force, so multiply mass in kilograms by g to obtain newtons.', marks: 2 }, { q: 'What would happen to the force if the field length doubled?', a: 'For the same B and I, the force would double because F = BIL.', marks: 1 }] });

  }
});
})();
