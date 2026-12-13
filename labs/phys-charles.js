/* EduVerse A Level Physics lab: phys-charles */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-charles',
  title: 'Gas laws and absolute zero',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure pressure against temperature for a fixed mass of gas and extrapolate to absolute zero.',
  theory: { a: 'For a fixed volume of ideal gas, p/T is constant. A graph of p against Celsius temperature has x-intercept at absolute zero.' },
  apparatus: ['round-bottom flask of trapped air', 'pressure gauge in kPa', 'water bath, heater and ice', 'thermometer and lab clock'],
  method: ['Cool the flask in an ice-water bath and record pressure near 0 °C.', 'Warm the bath slowly. Record pressure and temperature at at least six temperatures up to 100 °C.', 'Plot p against θ and extrapolate to find the Celsius zero of the ideal-gas scale.'],
  safety: ['Use a flask rated for the pressure and temperature range.', 'Take care with hot water and the heater.', 'Allow the gas and bath to reach thermal equilibrium before each reading.'],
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


    var S = makeScene(b, { control: { id: 'temperature', label: 'Water-bath temperature', type: 'range', min: 0, max: 100, step: 2, value: 20, unit: '°C', dp: 0 },
      drag: { x: 256, y: 384, w: 168, h: 26 }, note: 'The heater and temperature control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var T = S.display, kx = 256 + 168 * T / 100, i, hot = T / 100;
        /* hot plate with its control */
        A.shadow(g, 340, 420, 130, 8, .38); A.box3(g, 236, 372, 208, 40, { d: 10, color: '#3b4650' }); A.rect(g, 246, 366, 188, 6, 'rgb(' + Math.round(70 + 170 * hot) + ',' + Math.round(70 + 20 * hot) + ',' + Math.round(70 - 30 * hot) + ')', null, 2);
        A.rect(g, 256, 392, 168, 6, '#12161a', 'rgba(255,255,255,.2)', 3); A.ball(g, kx, 395, 8 + (S.dragging ? 1.5 : 0), C.gold); A.label(g, 'heater control', 340, 428, { align: 'center', size: 10.5 });
        /* water bath with the flask of trapped air */
        A.beaker(g, 256, 212, 168, 154, { level: .8, liquid: 'rgba(' + Math.round(90 + 120 * hot) + ',170,' + Math.round(255 - 120 * hot) + ',.28)' });
        if (T < 8) [[274, 262], [300, 252], [380, 258], [396, 270]].forEach(function (q) { A.rect(g, q[0], q[1], 14, 12, 'rgba(225,240,255,.55)', 'rgba(255,255,255,.6)', 2); });
        if (T > 70) A.bubbles(g, 262, 250, 156, 110, 10, t);
        var fz = g.createRadialGradient(326, 286, 4, 340, 300, 50); fz.addColorStop(0, 'rgba(255,255,255,.35)'); fz.addColorStop(1, 'rgba(180,220,245,.10)'); A.circle(g, 340, 300, 46, fz, C.glass); A.rect(g, 332, 226, 16, 34, 'rgba(180,220,245,.14)', C.glass, 2);
        A.label(g, 'trapped air', 340, 302, { align: 'center', size: 11, color: C.ink });
        A.thermometer(g, 404, 150, 200, { min: -10, max: 110, t: T, color: C.bad });
        /* pressure sensor */
        A.wire(g, [[340, 226], [350, 190], [450, 180], [500, 236], [512, 262]], '#9aa6b1', 3, true);
        A.shadow(g, 548, 330, 66, 6, .35); A.box3(g, 486, 262, 124, 60, { d: 9, color: '#2f3a44' }); scr(g, 496, 272, 104, pressure(S.value).toFixed(1) + ' kPa'); A.label(g, 'PRESSURE SENSOR', 548, 310, { align: 'center', size: 8.5, color: '#c3ccd3' });
        A.zoom(g, 60, 150, { value: T, minor: 1, major: 10, unit: '°C', title: 'Thermometer', w: 110, h: 170, divs: 24, color: C.bad });
        A.label(g, 'Bath at ' + S.value.toFixed(0) + ' °C. Stir, wait for the air to reach this temperature, then record.', 320, 26, { align: 'center', size: 13, color: C.ink });
      } });
    function pressure(tc) { return 100 * (tc + 273.15) / 293.15; }
    b.action('Record pressure and temperature', function () { b.record({ th: S.value, p: pressure(S.value) * (1 + b.noise(.003)) }); b.note('Pressure recorded after the gas and bath reached the same temperature.', 'ok'); }, { gold: true, id: 'record' });
    b.table({ columns: [{ id: 'th', head: 'Temperature θ / °C', dp: 0, read: { tol: .5, hint: 'Read the thermometer to the nearest 0.5 °C after equilibrium.' } }, { id: 'p', head: 'Pressure p / kPa', dp: 1 }], empty: 'No gas readings yet. Set the bath temperature and record pressure.' });
    b.graph({ title: 'Pressure against Celsius temperature', x: 'th', y: 'p', xLabel: 'temperature θ / °C', yLabel: 'pressure p / kPa', fit: 'linear', zeroX: false, zeroY: false });
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows, fit) { return fit ? -fit.c / fit.m : null; }, uncQ: 'Percentage uncertainty in the first pressure in your table, taking its uncertainty as ±0.5 kPa', uncertainty: function (rows) { return rows.length ? .5 / rows[0].p * 100 : null; }, gradUnit: 'kPa °C⁻¹', finalQ: 'Absolute zero from your x-intercept', finalUnit: '°C', finalDp: 0,
      finalHow: 'At p = 0, x = −intercept ÷ gradient. Compare with −273 °C.',
      result: function (rows, fit) { if (!fit) return 'Record pressure at three or more temperatures to extrapolate.'; var zero = -fit.c / fit.m; return 'The extrapolated x-intercept is <b>' + zero.toFixed(0) + ' °C</b>. Accepted absolute zero: −273 °C (difference ' + Math.abs(zero + 273).toFixed(0) + ' °C). The gradient is ' + fit.m.toFixed(3) + ' kPa °C⁻¹.'; },
      limitations: [{ t: 'The gas and bath may not be at the same temperature.', ok: 1, why: 'The thermometer measures bath temperature, not necessarily gas temperature.' }, { t: 'The flask volume changes slightly with temperature.', ok: 1, why: 'The ideal relation assumes fixed volume.' }, { t: 'Extrapolation is sensitive to scatter at higher temperatures.', ok: 1, why: 'The intercept is far outside the measured range.' }],
      improvements: [{ t: 'Stir the bath and allow equilibrium before each reading.', ok: 1, why: 'It makes gas temperature match the thermometer.' }, { t: 'Use a rigid flask and a sensitive pressure gauge.', ok: 1, why: 'It keeps volume constant and improves pressure readings.' }, { t: 'Include a wide temperature range from ice-water to near boiling.', ok: 1, why: 'It improves the reliability of the extrapolation.' }],
      questions: [{ q: 'Why is the graph of p against Celsius temperature a straight line?', a: 'For fixed mass and volume, p = nRT/V and T = θ + 273.15, so p = (nR/V)θ + 273.15nR/V.', marks: 2 }, { q: 'Why does the x-intercept estimate absolute zero?', a: 'The ideal-gas model predicts zero pressure at T = 0 K. On the Celsius scale this is −273.15 °C.', marks: 2 }, { q: 'Why can a small volume change affect the intercept?', a: 'The relation pV = nRT assumes V is constant. If V changes, p is no longer exactly linear with θ and the extrapolated zero shifts.', marks: 2 }] });

  }
});
})();
