/* EduVerse A Level Physics lab: phys-resonance */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-resonance',
  title: 'Damping and resonance',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure driven oscillation amplitude against frequency and compare resonance for three levels of damping.',
  theory: { a: 'A driven mass–spring system peaks near its natural frequency. Greater damping lowers and broadens the resonance peak and shifts it slightly lower.' },
  apparatus: ['mass on a spring and vibration generator', 'signal generator and frequency control', 'damping cards of three sizes', 'vertical millimetre rule'],
  method: ['Choose a damping card. Drag the driver frequency control and wait for steady motion.', 'Read the steady amplitude at frequencies from 0.5 to 3.0 Hz.', 'Repeat for all three damping levels and plot amplitude against frequency.'],
  safety: ['Secure the vibration generator and stand.', 'Keep hands clear of the moving mass and spring.', 'Wait for transient motion to die away before reading amplitude.'],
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


    var damping = 'none', S = makeScene(b, { control: { id: 'frequency', label: 'Driver frequency', type: 'range', min: .5, max: 3, step: .05, value: 1.6, unit: 'Hz', dp: 2 },
      drag: { x: 44, y: 372, w: 126, h: 30 }, note: 'The driver dial and frequency control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var kx = 44 + 126 * (S.display - .5) / 2.5, ampMm = amplitude(S.display), amp = ampMm * 0.867, ph = Math.sin(t * 2 * Math.PI * Math.min(3, S.display)), y = 250 + ph * amp, drv = Math.sin(t * 2 * Math.PI * Math.min(3, S.display) + 1.2) * 4;
        /* signal generator driving the vibration generator at the top */
        A.shadow(g, 112, 414, 90, 7, .35); A.box3(g, 30, 336, 156, 72, { d: 10, color: '#2f3a44' }); scr(g, 42, 346, 132, S.value.toFixed(2) + ' Hz'); A.label(g, 'SIGNAL GENERATOR', 108, 396, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.rect(g, 44, 380, 126, 6, '#12161a', 'rgba(255,255,255,.2)', 3); A.ball(g, kx, 383, 8 + (S.dragging ? 1.5 : 0), C.gold);
        A.stand(g, 250, 60, 286, 78, 90); A.box3(g, 310, 60, 60, 40, { d: 8, color: '#3b4650' }); A.rect(g, 336, 100, 8, 14 + drv, A.metal(g, 336, 0, 344, 0), null, 2);
        A.wire(g, [[186, 356], [220, 300], [240, 120], [310, 84]], '#20252b', 2.6, true); A.label(g, 'vibration generator', 392, 70, { size: 11 });
        A.spring(g, 340, 114 + drv, y, 14, 13);
        /* the mass, its pointer and the damping card */
        A.mass(g, 340, y, 56, 34, '100 g'); if (damping !== 'none') A.rect(g, 340 - (damping === 'large' ? 52 : 34), y + 36, damping === 'large' ? 104 : 68, 5, damping === 'large' ? C.violet : C.teal, 'rgba(255,255,255,.3)', 2);
        A.line(g, [[368, y + 17], [430, y + 17]], C.gold, 2);
        /* rule to read the amplitude */
        A.ruler(g, 430, 120, 260, { vertical: true, max: 300, major: 50, minor: 5 }); A.label(g, 'rule / mm', 462, 392, { size: 10.5 });
        A.line(g, [[400, 250 + 17 - amp], [428, 250 + 17 - amp]], 'rgba(47,224,205,.7)', 1, [3, 3]); A.line(g, [[400, 250 + 17 + amp], [428, 250 + 17 + amp]], 'rgba(47,224,205,.7)', 1, [3, 3]);
        A.rect(g, 486, 150, 130, 86, 'rgba(8,12,16,.76)', C.rim, 10); A.label(g, 'Steady amplitude', 551, 168, { align: 'center', size: 11, color: C.ink });
        g.save(); g.font = '600 22px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ampMm.toFixed(1) + ' mm', 551, 198); g.restore(); A.label(g, damping === 'none' ? 'no card' : damping + ' card', 551, 222, { align: 'center', size: 10.5, color: damping === 'large' ? C.violet : damping === 'small' ? C.teal : C.dim });
        A.label(g, 'Drag the dial. The amplitude is largest when the driver matches the natural frequency.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    var cD = b.control({ id: 'damping', label: 'Damping card', type: 'select', value: 'none', options: [['none', 'No card'], ['small', 'Small card'], ['large', 'Large card']], onChange: function (v) { damping = v; } });
    function amplitude(f) { var z = damping === 'large' ? .18 : damping === 'small' ? .08 : .03, f0 = 1.6 - (damping === 'large' ? .08 : damping === 'small' ? .03 : 0); return 5 / Math.sqrt(Math.pow(1 - Math.pow(f / f0, 2), 2) + Math.pow(2 * z * f / f0, 2)); }
    b.action('Record steady amplitude', function () { b.record({ f: S.value, A: amplitude(S.value) * (1 + b.noise(.012)), damping: damping }); b.note('Steady-state amplitude recorded. Wait for transients to settle before the next reading.', 'ok'); }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'f', head: 'Driver frequency f / Hz', dp: 2 }, { id: 'A', head: 'Amplitude A / mm', dp: 1, read: { tol: .5, hint: 'Read the maximum displacement from the equilibrium position to the nearest 0.5 mm.' } }, { id: 'damping', head: 'Damping', text: true }], empty: 'No amplitudes yet. Set driver frequency and damping, then record steady amplitude.' });
    b.graph({ title: 'Amplitude against driver frequency', x: 'f', y: 'A', xLabel: 'driver frequency f / Hz', yLabel: 'amplitude A / mm', fit: 'smooth', series: 'damping', zeroX: false, zeroY: false });
    function peak(rows) { return rows.slice().sort(function (a, z) { return a.A - z.A; }); }
    analysis(b, { gradient: function (rows) { var peaks = peak(rows); return peaks.length ? peaks[peaks.length - 1].f : null; }, final: function (rows) { var peaks = peak(rows); return peaks.length ? peaks[peaks.length - 1].A : null; }, uncQ: 'Percentage uncertainty in the first amplitude in your table, taking its uncertainty as ±0.5 mm', uncertainty: function (rows) { return rows.length ? .5 / rows[0].A * 100 : null; }, gradQ: 'Frequency at your largest amplitude', gradUnit: 'Hz', finalQ: 'Peak amplitude from your readings', finalUnit: 'mm', finalDp: 1,
      finalHow: 'Read the largest recorded amplitude. Compare its frequency with the natural frequency of about 1.6 Hz.',
      result: function (rows) { if (!rows.length) return 'Record amplitudes over a range of frequencies for each damping level.'; var h = '', best = null; ['none', 'small', 'large'].forEach(function (d) { var top = null; rows.forEach(function (r) { if (r.damping === d && (!top || r.A > top.A)) top = r; }); if (!top) return; if (!best || top.A > best.A) best = top; h += '<br>' + (d === 'large' ? 'Large' : d === 'small' ? 'Small' : 'No') + ' damping: largest amplitude ' + top.A.toFixed(1) + ' mm at ' + top.f.toFixed(2) + ' Hz.'; }); return 'Your largest amplitude is <b>' + best.A.toFixed(1) + ' mm</b> at ' + best.f.toFixed(2) + ' Hz. The natural frequency is about 1.6 Hz: take more readings close to it to find the top of the peak.' + h; },
      limitations: [{ t: 'It is difficult to read the maximum displacement of a moving mass.', ok: 1, why: 'The mass passes through the extreme position quickly.' }, { t: 'The transient motion can distort the steady-state amplitude.', ok: 1, why: 'Readings taken too early are not at the driven amplitude.' }, { t: 'The damping force is not perfectly viscous.', ok: 1, why: 'Air resistance and card drag vary with conditions.' }],
      improvements: [{ t: 'Wait several cycles before reading each amplitude.', ok: 1, why: 'It allows transient motion to die away.' }, { t: 'Use a vertical scale and view it at eye level.', ok: 1, why: 'It reduces parallax error.' }, { t: 'Take closely spaced frequencies around the peak.', ok: 1, why: 'It locates the resonance maximum more accurately.' }],
      questions: [{ q: 'Why does amplitude peak near the natural frequency?', a: 'The driver transfers energy most effectively when its frequency matches the natural frequency, producing resonance.', marks: 2 }, { q: 'What happens to the resonance peak as damping increases?', a: 'The peak becomes lower and broader, and its maximum shifts to a slightly lower frequency.', marks: 2 }, { q: 'Why should readings not be taken immediately after changing frequency?', a: 'The motion includes a transient response as well as the steady driven response. Waiting lets the transient decay.', marks: 2 }] });

    b.onReset(function () { damping = 'none'; cD.set('none'); });

  }
});
})();
