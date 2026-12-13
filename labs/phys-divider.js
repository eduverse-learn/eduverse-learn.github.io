/* EduVerse A Level Physics lab: phys-divider */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-divider',
  title: 'Potential divider and potentiometer',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure the output of a potential divider along a resistance wire, then use balance lengths to compare cell e.m.f.s.',
  theory: { a: 'For a uniform wire the p.d. per unit length is constant, so V = kl. At balance, the galvanometer reads zero and E2 = E1 × l2 ÷ l1.' },
  apparatus: ['1.000 m resistance wire on a metre rule', '3.0 V driver cell and 1.50 V standard cell', 'unknown cell', 'voltmeter and centre-zero galvanometer', 'sliding jockey and connecting leads'],
  method: ['Set the output mode and drag the jockey along the wire. Record output p.d. at six or more lengths.', 'Choose the standard cell and find the balance length where the galvanometer is exactly zero.', 'Repeat with the unknown cell. Use E2 = E1 × l2 ÷ l1.'],
  safety: ['Do not exceed 3.0 V across the resistance wire.', 'Open the circuit between readings to limit heating.', 'Balance the galvanometer with a final small movement, not by estimating between widely separated points.'],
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


    var mode = 'output', S = makeScene(b, { control: { id: 'length', label: 'Jockey position along wire', type: 'range', min: .05, max: 1, step: .01, value: .5, unit: 'm', dp: 2 },
      drag: { x: 121, y: 296, w: 399, h: 90 }, note: 'Jockey and length control are synchronised.',
      draw: function (g, t, S, H) {
        function scr(g, x, y, w, text, col) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = col || '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
        var x = 100 + 420 * S.display, gal = 3 * S.value - testE(), out = mode === 'output', sp;
        /* driver cell at the back of the bench, with the wire stretched along a metre rule in front */
        sp = A.supply(g, 36, 266, 112, 56, { value: '3.0 V', label: 'driver cell' });
        A.wire(g, [sp.plus, [150, 300], [118, 330], [100, 344]], '#c0392b', 3.6); A.wire(g, [sp.minus, [120, 336], [300, 330], [500, 332], [520, 344]], '#20252b', 3.6);
        A.shadow(g, 310, 384, 230, 7, .32); A.ruler(g, 100, 352, 420, { max: 100, major: 10, minor: 1 });
        A.block(g, 84, 336, 16, 40, '#8a6a45'); A.block(g, 520, 336, 16, 40, '#8a6a45');
        A.line(g, [[100, 347.5], [520, 347.5]], 'rgba(0,0,0,.5)', 3); A.line(g, [[100, 346], [520, 346]], '#d9e0e5', 2.2);
        A.label(g, 'resistance wire on a metre rule / cm', 310, 388, { align: 'center', size: 11 });
        /* meter: a voltmeter for part 1, a centre-zero galvanometer and a test cell for the balance */
        A.shadow(g, 520, 330, 76, 6, .35); A.box3(g, 452, 250, 136, 72, { d: 10, color: '#2f3a44' });
        if (out) { scr(g, 462, 262, 116, (3 * S.value).toFixed(2) + ' V'); A.label(g, 'VOLTMETER', 520, 304, { align: 'center', size: 9, color: '#c3ccd3' }); }
        else {
          A.rect(g, 462, 258, 116, 46, '#f1f1e6', 'rgba(0,0,0,.5)', 4);
          g.save(); g.strokeStyle = '#333'; g.lineWidth = 1; g.beginPath(); g.arc(520, 306, 40, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.restore();
          A.label(g, '0', 520, 262, { align: 'center', size: 9, color: '#111' }); A.label(g, '−', 486, 276, { align: 'center', size: 10, color: '#111' }); A.label(g, '+', 554, 276, { align: 'center', size: 10, color: '#111' });
          var ang = -Math.PI / 2 + Math.max(-1, Math.min(1, gal / 1.2)) * 0.9; A.line(g, [[520, 306], [520 + 38 * Math.cos(ang), 306 + 38 * Math.sin(ang)]], Math.abs(gal) < .03 ? '#1c8a4a' : '#c0392b', 2);
          A.label(g, 'GALVANOMETER', 520, 314, { align: 'center', size: 8.5, color: '#c3ccd3' });
          A.shadow(g, 300, 330, 44, 5, .35); A.board(g, 262, 314, 76, 10, '#2b333b'); g.save(); g.translate(300, 300); A.cell(g, 0, 0, 2); g.restore();
          A.label(g, mode === 'standard' ? 'standard cell, 1.50 V' : 'unknown cell', 300, 256, { align: 'center', size: 11, color: C.ink });
          A.wire(g, [[278, 300], [200, 310], [120, 330], [102, 344]], '#c0392b', 2.4); A.wire(g, [[322, 300], [400, 296], [452, 290]], '#20252b', 2.4);
        }
        if (out) A.wire(g, [[452, 300], [300, 316], [130, 334], [104, 344]], '#20252b', 2.4);
        /* the jockey: a knife edge on a handle, joined to the meter by a flying lead */
        A.wire(g, [[x, 300], [x + (520 - x) * .5, 270 + Math.abs(520 - x) * .04], [588, 300]], '#c79a2b', 2.6, true);
        A.rect(g, x - 7, 296 - (S.dragging ? 3 : 0), 14, 34, A.grad(g, x - 7, 0, x + 7, 0, [[0, '#8a1f17'], [.35, '#e2574a'], [1, '#5c120d']]), 'rgba(255,255,255,.25)', 4);
        g.save(); g.fillStyle = A.metal(g, x - 4, 0, x + 4, 0); g.beginPath(); g.moveTo(x - 4, 330); g.lineTo(x + 4, 330); g.lineTo(x, 346); g.closePath(); g.fill(); g.restore();
        A.label(g, 'jockey: drag it along the wire', x, 284, { align: 'center', size: 11, color: C.gold });
        A.label(g, out ? 'Part 1: output p.d. against length. l = ' + S.value.toFixed(2) + ' m' : (Math.abs(gal) < .03 ? 'Balanced: the galvanometer reads zero at l = ' : 'Not balanced yet. Move the jockey until the needle is at zero. l = ') + S.value.toFixed(2) + ' m', 320, 26, { align: 'center', size: 13, color: !out && Math.abs(gal) < .03 ? C.ok : C.ink });
      } });
    var cMode = b.control({ id: 'mode', label: 'Measurement', type: 'select', value: 'output', options: [['output', 'Output against length'], ['standard', 'Standard cell balance'], ['unknown', 'Unknown cell balance']], onChange: function (v) { mode = v; } });
    function testE() { return mode === 'standard' ? 1.5 : 1.08; }
    b.action('Record this reading', function () {
      var l = S.value, output = mode === 'output';
      b.record({ mode: mode, l: l, V: output ? 3 * l * (1 + b.noise(.003)) : null, gal: (3 * l - testE()) * (1 + b.noise(.002)), balance: Math.abs(3 * l - testE()) < .03 ? 'zero' : 'not zero' });
      b.note(output ? 'Output p.d. recorded. Move the jockey to a new length.' : 'Balance reading recorded. Adjust until the galvanometer is exactly zero.', output ? 'ok' : 'gold');
    }, { gold: true, id: 'record' });
    b.table({ columns: [
      { id: 'mode', head: 'Measurement', text: true }, { id: 'l', head: 'Length l / m', dp: 2, read: { tol: .005, hint: 'Read the jockey position on the metre rule to the nearest 5 mm.' } },
      { id: 'V', head: 'Output V / V', dp: 2 }, { id: 'gal', head: 'Galvanometer / V', dp: 2 }, { id: 'balance', head: 'Balance?', text: true }
    ], empty: 'No readings yet. Move the jockey and record output or balance readings.' });
    b.graph({ title: 'Output p.d. against length', x: 'l', y: 'V', xLabel: 'length l / m', yLabel: 'output p.d. V / V', fit: 'origin', filter: function (r) { return r.mode === 'output'; } });
    function unknown(rows) { var s = rows.filter(function (r) { return r.mode === 'standard'; })[0], u = rows.filter(function (r) { return r.mode === 'unknown'; })[0]; return s && u && Math.abs(s.gal) < .1 && Math.abs(u.gal) < .1 ? 1.5 * u.l / s.l : null; }
    analysis(b, { gradient: function (rows, fit) { return fit && fit.m; }, final: function (rows) { return unknown(rows); }, uncQ: 'Percentage uncertainty in the first length in your table, taking its uncertainty as ±0.005 m', uncertainty: function (rows) { return rows.length ? .005 / rows[0].l * 100 : null; },
      gradUnit: 'V m⁻¹', finalQ: 'Unknown e.m.f. from your balance lengths', finalUnit: 'V', finalDp: 2,
      finalHow: 'Use E2 = 1.50 × balance length for unknown ÷ balance length for standard.',
      result: function (rows, fit) {
        var u = unknown(rows), h = fit ? 'Gradient = <b>' + fit.m.toFixed(3) + ' V m⁻¹</b>, close to the driver p.d. of 3.0 V across 1.000 m.' : 'Record output readings at three or more lengths.';
        if (u) h += '<br>Unknown e.m.f. = 1.50 × l2 ÷ l1 = <b>' + u.toFixed(2) + ' V</b>, compared with the accepted 1.08 V (' + Math.abs((u - 1.08) / 1.08 * 100).toFixed(1) + '% difference).';
        else h += '<br>Record a zero-balance length for both the standard and unknown cells.';
        return h;
      },
      limitations: [{ t: 'It is difficult to judge the exact point where the galvanometer reaches zero.', ok: 1, why: 'This directly affects the balance length.' }, { t: 'The resistance wire warms when current flows for a long time.', ok: 1, why: 'Its resistance and p.d. per unit length change.' }, { t: 'The jockey contact can be intermittent.', ok: 1, why: 'A poor contact makes the output unstable.' }],
      improvements: [{ t: 'Use a sensitive centre-zero galvanometer and approach balance slowly.', ok: 1, why: 'It makes the null position easier to judge.' }, { t: 'Open the switch between readings.', ok: 1, why: 'It reduces heating of the wire.' }, { t: 'Repeat balance lengths from above and below and take a mean.', ok: 1, why: 'It reduces random positioning error.' }],
      questions: [
        { q: 'Why is the balance method better than measuring the unknown e.m.f. directly with a voltmeter?', a: 'At balance no current is drawn from the test cell, so there is no lost p.d. across its internal resistance. The balance lengths can also be compared precisely.', marks: 2 },
        { q: 'Why must the resistance wire be uniform?', a: 'The p.d. per unit length must be constant so that output is proportional to length. A changing cross-section or material would change the resistance per metre.', marks: 2 },
        { q: 'The balance lengths are 0.625 m for a 1.50 V standard cell and 0.450 m for an unknown cell. Find the unknown e.m.f.', a: 'E2 = E1 × l2/l1 = 1.50 × 0.450 ÷ 0.625 = 1.08 V.', marks: 2 }
      ] });

    b.onReset(function () { mode = 'output'; cMode.set('output'); });

  }
});
})();
