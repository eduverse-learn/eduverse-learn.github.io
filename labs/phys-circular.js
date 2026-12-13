/* EduVerse A Level Physics lab: phys-circular */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-circular',
  title: 'Centripetal force',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Time a rubber bung in horizontal circular motion and use the results to test F = mrω².',
  theory: { a: 'The tension supplies the centripetal force F = mrω². A graph of F against ω² has gradient mr.' },
  apparatus: ['rubber bung of mass 20 g and string', 'glass tube and hanging masses', 'radius marker', 'stopwatch and ruler'],
  method: ['Set the radius between 0.40 and 0.80 m and choose hanging mass to provide tension.', 'Time 10 revolutions twice with the stopwatch. Keep the marker fixed.', 'Calculate angular speed and plot F against ω².'],
  safety: ['Keep the path of the bung clear of people and apparatus.', 'Hold the glass tube securely and do not swing above head height.', 'Use a small, steady radius and inspect the string before use.'],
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


    var F = 2, S = makeScene(b, { control: { id: 'radius', label: 'Radius of circular motion', type: 'range', min: .4, max: .8, step: .05, value: .6, unit: 'm', dp: 2 },
      drag: { x: 395, y: 122, w: 85, h: 76 }, note: 'The radius marker and control are synchronised.',
      draw: function (g, t, S, H) {
        var rx = 170 * S.display / .8, ry = 44 * S.display / .8, a = t * Math.sqrt(F / (.02 * S.value)), x = 310 + rx * Math.cos(a), y = 160 + ry * Math.sin(a), i, back = Math.sin(a) < 0;
        /* stand and clamp holding the glass tube */
        A.stand(g, 196, 110, 236, 236, 104);
        g.save(); g.strokeStyle = 'rgba(200,228,255,.25)'; g.lineWidth = 1.2; g.setLineDash([5, 6]); g.beginPath(); g.ellipse(310, 160, rx, ry, 0, 0, 6.2832); g.stroke(); g.restore();
        if (back) { A.line(g, [[310, 160], [x, y]], '#e9e2cf', 1.4); A.ball(g, x, y, 12, '#3a3f45'); }
        A.rect(g, 304, 150, 12, 110, 'rgba(200,228,255,.16)', C.glass, 4); A.glint(g, 306, 154, 3, 100);
        if (!back) { A.line(g, [[310, 160], [x, y]], '#e9e2cf', 1.4); A.ball(g, x, y, 14, '#3a3f45'); }
        A.shadow(g, x + 8, 344, 16, 4, .25);
        /* string down the tube to the masses, with a marker to keep the radius the same */
        A.line(g, [[310, 160], [310, 296]], '#e9e2cf', 1.4); A.rect(g, 305, 270, 10, 4, C.gold); A.mass(g, 310, 296, 22, 4, ''); for (i = 0; i < F; i++) A.mass(g, 310, 301 + i * 7, 30, 6, '');
        A.label(g, 'masses: F = ' + F + ' N', 352, 312, { size: 11, color: C.gold }); A.leader(g, 'marker on the string', 372, 262, 316, 272, { size: 11 });
        /* radius scale */
        A.line(g, [[310, 204], [480, 204]], C.dim, 1); [.4, .5, .6, .7, .8].forEach(function (r) { var px = 310 + 170 * r / .8; A.line(g, [[px, 200], [px, 208]], C.dim, 1); A.label(g, r.toFixed(1), px, 218, { align: 'center', size: 9.5 }); });
        A.label(g, 'radius r / m', 440, 232, { align: 'center', size: 10.5 });
        g.save(); g.fillStyle = C.gold; g.beginPath(); g.moveTo(310 + rx, 198); g.lineTo(310 + rx - 6, 186); g.lineTo(310 + rx + 6, 186); g.closePath(); g.fill(); g.restore();
        A.label(g, 'drag to set r', 310 + rx, 176, { align: 'center', size: 10.5, color: C.gold });
        A.leader(g, 'rubber bung, 20 g', 150, 96, x - 10, y - 8, { size: 11, color: C.ink }); A.leader(g, 'glass tube', 250, 254, 304, 240, { size: 11 });
        A.label(g, 'Whirl the bung so the marker stays just below the tube. Time 10 revolutions.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var cF = b.control({ id: 'force', label: 'Tension from hanging masses', type: 'select', value: 2, options: [[1, '1 N'], [2, '2 N'], [4, '4 N'], [6, '6 N']], onChange: function (v) { F = v; } });
    var sw = b.stopwatch({ hint: 'Time 10 revolutions, then repeat immediately and record both times.' });
    b.action('Record 10 revolutions', function () {
      if (sw.running() || !(sw.t() > 0)) { b.note('Time 10 revolutions with the stopwatch first, then record.', 'bad'); return; }
      var raw = b.raw(), i, done = false;
      for (i = raw.length - 1; i >= 0; i--) if (raw[i].t1 != null && raw[i].t2 == null && Math.abs(raw[i].r - S.value) < 1e-6 && raw[i].F === F) { b.update(i, { t2: sw.t() }); done = true; break; }
      if (done) b.note('Second timing recorded; the table now uses the mean.', 'ok');
      else { b.record({ r: S.value, F: F, t1: sw.t() }); b.note('First timing recorded. Repeat 10 revolutions for the second timing.'); }
      sw.reset();
    }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'r', head: 'Radius r / m', dp: 2 }, { id: 'F', head: 'Force F / N', dp: 1 }, { id: 't1', head: 'Time 1 for 10 rev / s', dp: 2 }, { id: 't2', head: 'Time 2 for 10 rev / s', dp: 2 }, { id: 't', head: 'Mean time / s', dp: 2, calc: function (r) { return r.t2 != null ? (r.t1 + r.t2) / 2 : r.t1; } }, { id: 'omega2', head: 'ω² / s⁻²', dp: 2, calc: function (r) { return Math.pow(20 * Math.PI / r.t, 2); } }], empty: 'No timings yet. Time 10 revolutions twice for each radius.' });
    b.graph({ title: 'Centripetal force against angular speed squared', x: 'omega2', y: 'F', xLabel: 'angular speed squared ω² / s⁻²', yLabel: 'force F / N', fit: 'origin' });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? fit.m / .02 : null; }, uncQ: 'Percentage uncertainty in the first mean time for 10 revolutions in your table, taking its uncertainty as ±0.2 s', uncertainty: function (rows) { return rows.length ? .2 / rows[0].t * 100 : null; }, gradUnit: 'kg m', finalQ: 'Radius from your gradient', finalUnit: 'm', finalDp: 2,
      finalHow: 'The gradient is mr. Divide by the bung mass 0.020 kg.',
      result: function (rows, fit) { if (!fit) return 'Record at least two different radii to find the gradient.'; var r = fit.m / .02; return 'Gradient = <b>' + fit.m.toFixed(3) + ' kg m</b>, so r = gradient ÷ 0.020 kg = <b>' + r.toFixed(2) + ' m</b>. This agrees with the radii used (0.40 to 0.80 m) when the result is within that range.'; },
      limitations: [{ t: 'It is difficult to keep the radius constant while the bung moves.', ok: 1, why: 'Changing r changes the required centripetal force.' }, { t: 'Reaction time affects both stopwatch timings.', ok: 1, why: 'Ten revolutions reduce but do not remove this uncertainty.' }, { t: 'The string is not perfectly horizontal and has mass.', ok: 1, why: 'The simple F = mrω² model is approximate.' }],
      improvements: [{ t: 'Use a marker and keep it at the same position for every run.', ok: 1, why: 'It fixes the radius.' }, { t: 'Time more revolutions and repeat each run.', ok: 1, why: 'It reduces the percentage effect of reaction time.' }, { t: 'Keep the tube vertical and the motion horizontal.', ok: 1, why: 'It makes tension close to the centripetal force.' }],
      questions: [{ q: 'Why must the radius be kept constant?', a: 'The gradient F/ω² equals mr. If r changes during the motion, this ratio is no longer constant.', marks: 2 }, { q: 'Why are 10 revolutions timed rather than one?', a: 'The same reaction-time uncertainty becomes a much smaller percentage of the total time and of the period.', marks: 2 }, { q: 'What happens to angular speed when tension increases at fixed radius?', a: 'From F = mrω², angular speed increases in proportion to the square root of tension.', marks: 1 }] });

    b.onReset(function () { F = 2; cF.set(2); sw.reset(); });

  }
});
})();
