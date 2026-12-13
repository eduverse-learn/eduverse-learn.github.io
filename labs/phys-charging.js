/* EduVerse A Level Physics lab: phys-charging */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-charging',
  title: 'Charging and discharging a capacitor',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Record capacitor current against time and use a logarithmic graph to find the time constant RC.',
  theory: { a: 'During charging or discharging, I = I0e^(−t/RC). A graph of ln I against t has gradient −1/RC.' },
  apparatus: ['470 µF capacitor and 22 kΩ resistor', '6.0 V d.c. supply and two-way switch', 'microammeter and voltmeter', 'lab clock'],
  method: ['Set the switch to charge. Record the current at 5 s intervals with the lab clock.', 'Plot ln I against time and use the gradient to find RC.', 'Compare your result with R × C = 10.3 s.'],
  safety: ['Check capacitor polarity before connecting the supply.', 'Do not exceed the capacitor voltage rating.', 'Read current and time at the same instant, especially when current changes quickly.'],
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


    var switchOptions = { control: { id: 'switch', label: 'Switch: 0 = open, 1 = closed (charging)', type: 'range', min: 0, max: 1, step: 1, value: 0, dp: 0,
      drag: { x: 228, y: 280, w: 110, h: 60 }, note: 'The switch and charging circuit are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var on = S.value >= 1, tt = on ? S.display : 0, V = 6 * (1 - Math.exp(-tt / 10.34)), I = on ? currentAt(tt) : 0, q = V / 6, sp, i, ph, SL = [246, 322], SR = [320, 322], path = [[320, 322], [370, 330], [404, 356]], dots = [[132, 316], [170, 300], [214, 312], [246, 322]];
        sp = A.supply(g, 30, 266, 112, 56, { value: '6.0 V', label: 'd.c. supply', on: on });
        A.wire(g, [sp.plus, [170, 300], [214, 312], SL], '#c0392b', 3.6, true);
        /* switch: touch it to close or open it */
        A.shadow(g, 284, 344, 50, 5, .35); A.box3(g, 232, 324, 104, 12, { d: 10, color: '#3a2d22' }); A.post(g, SL[0], SL[1] + 4, '#b9882a'); A.post(g, SR[0], SR[1] + 4, '#b9882a');
        A.wire(g, [[SL[0], SL[1] - 3], on ? [SR[0], SR[1] - 3] : [SR[0] - 10, SR[1] - 30]], '#dfe6ea', 5); A.ball(g, on ? SR[0] - 14 : SR[0] - 16, on ? SR[1] - 8 : SR[1] - 32, 5.5, '#c0392b');
        A.label(g, 'switch (' + (on ? 'closed' : 'open') + '): touch it', 284, 282, { align: 'center', size: 11, color: C.gold });
        /* resistor, microammeter and capacitor in series */
        A.wire(g, path, '#c0392b', 3.6, true); A.board(g, 396, 362, 96, 10, '#27402f'); A.resistor(g, 444, 350, 56); A.post(g, 404, 364, '#b9882a'); A.post(g, 484, 364, '#b9882a');
        A.label(g, 'resistor, 22 kΩ', 444, 326, { align: 'center', size: 11, color: C.ink });
        A.wire(g, [[484, 360], [520, 330], [536, 300]], '#c0392b', 3.6, true);
        A.shadow(g, 548, 300, 66, 6, .35); A.box3(g, 486, 232, 124, 60, { d: 9, color: '#2f3a44' }); scr(g, 496, 242, 104, I.toFixed(1) + ' µA'); A.label(g, 'MICROAMMETER', 548, 280, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.wire(g, [[490, 262], [440, 250], [388, 262]], '#c0392b', 3.6, true);
        A.board(g, 330, 266, 80, 10, '#27402f'); A.can(g, 370, 206, 34, 58, { charge: q }); A.post(g, 340, 268, '#c0392b'); A.post(g, 400, 268, '#20252b');
        A.label(g, 'capacitor, 470 µF', 370, 190, { align: 'center', size: 11, color: C.ink });
        A.wire(g, [[340, 264], [250, 236], [160, 250], sp.minus], '#20252b', 3.6, true);
        /* voltmeter across the capacitor */
        A.shadow(g, 250, 214, 66, 6, .35); A.box3(g, 188, 148, 124, 58, { d: 9, color: '#2f3a44' }); scr(g, 198, 158, 104, V.toFixed(2) + ' V'); A.label(g, 'VOLTMETER', 250, 196, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.wire(g, [[312, 176], [330, 220], [340, 262]], '#c0392b', 2.2, true); A.wire(g, [[312, 190], [400, 200], [400, 262]], '#20252b', 2.2, true);
        if (on && I > 2) for (i = 0; i < 4; i++) { ph = ((t * (.3 + I / 300) + i / 4) % 1); A.circle(g, 132 + (246 - 132) * ph, 300 + 22 * Math.sin(ph * 3.14) * .5 + 12 * ph, 2.4, '#ffe08a'); }
        A.label(g, on ? 'Charging: the current falls as the p.d. across the capacitor rises. t = ' + tt.toFixed(0) + ' s' : 'Switch open. Close it to start charging, and record the current every 5 s.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } } };
    switchOptions.drag = switchOptions.control.drag; switchOptions.note = 'Switch closed: the capacitor charges and the clock runs.';
    var clock = null;
    switchOptions.changed = function (Z) { if (!clock) return; if (Z.value >= 1) clock.start(); else clock.reset(); };
    var S = makeScene(b, switchOptions);
    function currentAt(t) { return 6 / 22000 * Math.exp(-t / (22000 * 470e-6)) * 1e6; }
    clock = b.timer({ label: 'Lab clock', speed: 10, max: 60, onTick: function (t) { S.display = t; } });
    b.action('Record current and time', function () { var t = clock.t(); if (!(t > 0)) { b.note('Close the switch first: the clock starts as the capacitor begins to charge.', 'bad'); return; } b.record({ t: t, I: currentAt(t) * (1 + b.noise(.006)) }); b.note('Current and clock reading recorded at the same instant.', 'ok'); }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 't', head: 'Time t / s', dp: 1 }, { id: 'I', head: 'Current I / µA', dp: 1 }, { id: 'lnI', head: 'ln I', dp: 3, calc: function (r) { return r.I > 0 ? Math.log(r.I) : NaN; } }], empty: 'No current readings yet. Close the switch and record every 5 s.' });
    b.graph({ title: 'Log current against time', x: 't', y: 'lnI', xLabel: 'time t / s', yLabel: 'ln I', fit: 'linear', zeroX: false, zeroY: false });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? -1 / fit.m : null; }, uncQ: 'Percentage uncertainty in the first current in your table, taking its uncertainty as ±0.1 µA', uncertainty: function (rows) { return rows.length && rows[0].I > 0 ? .1 / rows[0].I * 100 : null; }, gradUnit: 's⁻¹', finalQ: 'Time constant from your log graph', finalUnit: 's', finalDp: 1,
      finalHow: 'The gradient is −1/RC, so RC = −1 ÷ gradient.',
      result: function (rows, fit) { if (!fit) return 'Record at least three current readings to find RC.'; var tau = -1 / fit.m; return 'Gradient = <b>' + fit.m.toFixed(4) + ' s⁻¹</b>, so RC = <b>' + tau.toFixed(1) + ' s</b>. Accepted nominal value: 10.3 s (' + Math.abs((tau - 10.34) / 10.34 * 100).toFixed(1) + '% difference).'; },
      limitations: [{ t: 'Current changes quickly at the start, so clock and meter must be read together.', ok: 1, why: 'A small timing mismatch changes early points.' }, { t: 'The capacitor and resistor have tolerances.', ok: 1, why: 'The actual RC differs from the nominal product.' }, { t: 'The meter can alter the discharge circuit slightly.', ok: 1, why: 'Real instruments are not ideal.' }],
      improvements: [{ t: 'Use a data logger to sample current and time together.', ok: 1, why: 'It removes reaction-time mismatch.' }, { t: 'Use all readings over several time constants.', ok: 1, why: 'It improves the logarithmic gradient.' }, { t: 'Check the capacitor polarity and allow full initial charging.', ok: 1, why: 'It gives a consistent starting condition.' }],
      questions: [{ q: 'Why is ln I plotted against time?', a: 'For exponential current I = I0e^(−t/RC), taking logs gives ln I = ln I0 − t/RC, a straight line of gradient −1/RC.', marks: 2 }, { q: 'What does the time constant mean physically?', a: 'It is the time for current or charge to fall to 1/e, about 37%, of its starting value.', marks: 2 }, { q: 'How would increasing R affect the time constant?', a: 'It would increase RC, so the capacitor would charge and discharge more slowly.', marks: 1 }] });

    b.onReset(function () { clock.reset(); });

  }
});
})();
