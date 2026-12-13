/* EduVerse lab: resistance of a wire. V–I readings at a chosen length, then resistance against length.
   A Level adds the resistivity from the gradient of R against L. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-ohm',
  title: 'Resistance of a wire',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Find the resistance of a length of wire from readings of p.d. and current, and investigate how the resistance depends on the length.', a: 'Investigate how the resistance of a constantan wire depends on its length, and use the gradient of R against L to find the resistivity of constantan.' },
  theory: { o: 'Resistance R = V ÷ I. For a wire at constant temperature, V is proportional to I, and the resistance is proportional to the length.', a: 'R = ρL/A, so a graph of R against L is a straight line through the origin with gradient ρ/A. The area A = πd²/4 comes from the diameter, measured with a micrometer.' },
  apparatus: ['constantan wire taped to a metre rule', 'd.c. power supply', 'ammeter and voltmeter', 'two crocodile clips and connecting leads', 'switch', 'micrometer screw gauge (A Level)'],
  method: ['Connect the ammeter in series with the wire and the voltmeter in parallel with it.', 'Set the length of wire between the crocodile clips.', 'Close the switch, read the ammeter and voltmeter, then open the switch again.', 'For one length, take readings at five or more supply settings and plot V against I.', 'Then keep the supply the same and take readings for at least six lengths. Plot R against L.'],
  safety: ['Open the switch between readings so the wire does not heat up: a hot wire has a higher resistance.', 'Keep the current small (below about 1 A) for the same reason.', 'Make sure the crocodile clips grip the wire firmly: a loose contact adds resistance.', 'Do not touch the wire while the current is on. It can get hot.'],
  setup: function (b) {
    var C = b.col, A = b.art, RHO = 4.9e-7, D = 0.00038, AREA = Math.PI * D * D / 4, RINT = 0.6;
    var len = 0.5, emf = 2, closed = false, heat = 0, shown = { V: 0, I: 0 };
    function truth() { var Rw = RHO * len / AREA * (1 + 0.00002 * heat), I = emf / (Rw + RINT); return { I: I, V: I * Rw, R: Rw }; }
    function measure() { var t = truth(); shown = { V: Math.max(0, t.V * (1 + b.noise(0.006))), I: Math.max(0, t.I * (1 + b.noise(0.006))) }; }
    b.stageSize(640, 300);
    var cLen = b.control({ id: 'len', label: 'Length of wire between the clips', type: 'range', min: 0.1, max: 1, step: 0.05, value: 0.5, unit: 'm', onChange: function (v) { len = v; if (closed) measure(); } });
    var cEmf = b.control({ id: 'emf', label: 'Power supply setting', type: 'range', min: 1, max: 6, step: 0.5, value: 2, unit: 'V', dp: 1, onChange: function (v) { emf = v; if (closed) measure(); } });
    var x0 = 90, x1 = 550, yW = 250, SL = [208, 194], SR = [268, 194], AL = [316, 186], AR = [428, 186];
    var phase = 0, pT = 0, hov = '', dragClip = false;
    function clipX() { return x0 + (x1 - x0) * len; }
    function dots(g, path, ph) {
      var segs = [], total = 0, i, d, q, r, k;
      for (i = 1; i < path.length; i++) { d = Math.sqrt(Math.pow(path[i][0] - path[i - 1][0], 2) + Math.pow(path[i][1] - path[i - 1][1], 2)); segs.push(d); total += d; }
      for (q = ((ph % 26) + 26) % 26; q < total; q += 26) { r = q; for (i = 0; i < segs.length - 1 && r > segs[i]; i++) r -= segs[i]; k = segs[i] ? r / segs[i] : 0; A.circle(g, path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k, 2.4, '#ffe08a'); }
    }
    function screen(g, x, y, w, text) { A.rect(g, x, y, w, 26, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 16px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 13.5); g.restore(); }
    function croc(g, x, lit) { if (lit) { g.save(); g.shadowColor = C.gold; g.shadowBlur = 16; A.rect(g, x - 13, 214, 26, 46, 'rgba(240,180,41,.08)', C.gold, 6); g.restore(); } A.rect(g, x - 5, 222, 10, 22, A.grad(g, x - 5, 0, x + 5, 0, [[0, '#8a1f17'], [.35, '#e2574a'], [1, '#5c120d']]), null, 3); g.save(); g.fillStyle = A.grad(g, x - 5, 0, x + 5, 0, [[0, '#7a5a16'], [.3, '#f3d27a'], [1, '#6a4a10']]); g.beginPath(); g.moveTo(x - 5, 244); g.lineTo(x + 5, 244); g.lineTo(x + 2, 254); g.lineTo(x - 2, 254); g.closePath(); g.fill(); g.restore(); }
    b.scene({ bench: 72 });
    b.draw(function (g, t) {
      var clip = clipX(), dt = pT ? Math.min(0.1, Math.max(0, t - pT)) : 0, hot = Math.max(0, Math.min(1, (heat - 15) / 40)), sp, Wa, Wb, Wc, Wd; pT = t;
      if (closed) phase += dt * Math.min(240, 40 + 60 * shown.I);
      g.save(); g.translate(0, -60);
      /* power supply, switch, ammeter and voltmeter standing at the back of the bench */
      sp = A.supply(g, 36, 148, 112, 56, { value: emf.toFixed(1) + ' V', label: 'power supply' });
      Wa = [sp.plus, [160, 176], [192, 182], SL]; Wb = [SR, [292, 190], AL]; Wc = [AR, [444, 208], [clip, 224]]; Wd = [[x0, 224], [72, 216], [84, 200], sp.minus];
      A.wire(g, Wa, '#c0392b', 4); A.wire(g, Wb, '#c0392b', 4); A.wire(g, Wc, '#c0392b', 4); A.wire(g, Wd, '#20252b', 4);
      A.shadow(g, 244, 214, 48, 5, .35); A.box3(g, 196, 196, 84, 12, { d: 10, color: '#3a2d22' });
      if (hov === 'sw') { g.save(); g.shadowColor = C.gold; g.shadowBlur = 14; A.rect(g, 190, 160, 98, 54, 'rgba(240,180,41,.05)', C.gold, 8); g.restore(); }
      A.post(g, SL[0], SL[1] + 4, '#b9882a'); A.post(g, SR[0], SR[1] + 4, '#b9882a');
      A.wire(g, [[SL[0], SL[1] - 3], closed ? [SR[0], SR[1] - 3] : [SR[0] - 8, SR[1] - 28]], '#dfe6ea', 5); A.ball(g, closed ? SR[0] - 12 : SR[0] - 14, closed ? SR[1] - 8 : SR[1] - 30, 5.5, '#c0392b');
      A.label(g, 'switch (' + (closed ? 'closed' : 'open') + ')', 240, 152, { align: 'center', size: 12, color: hov === 'sw' ? C.gold : C.ink });
      A.shadow(g, 378, 210, 68, 6, .35); A.box3(g, 316, 150, 112, 54, { d: 9, color: '#2f3a44' }); screen(g, 324, 158, 96, (closed ? shown.I.toFixed(2) : '0.00') + ' A'); A.label(g, 'AMMETER', 372, 194, { align: 'center', size: 9, color: '#c3ccd3' });
      A.wire(g, [[500, 204], [470, 222], [112, 234], [x0 + 3, 244]], '#20252b', 2.2); A.wire(g, [[560, 204], [562, 226], [clip + 4, 242]], '#c0392b', 2.2);
      A.shadow(g, 540, 210, 68, 6, .35); A.box3(g, 478, 150, 112, 54, { d: 9, color: '#2f3a44' }); screen(g, 486, 158, 96, (closed ? shown.V.toFixed(2) : '0.00') + ' V'); A.label(g, 'VOLTMETER', 534, 194, { align: 'center', size: 9, color: '#c3ccd3' });
      /* the wire stretched along a metre rule between two blocks */
      A.shadow(g, 326, 286, 250, 7, .3);
      A.ruler(g, x0, yW + 8, x1 - x0, { max: 100, major: 10, minor: 1 });
      A.block(g, x0 - 16, yW - 12, 16, 40, '#8a6a45'); A.block(g, x1, yW - 12, 16, 40, '#8a6a45');
      if (hot > 0) { g.save(); g.shadowColor = '#ff7a3c'; g.shadowBlur = 10 * hot; A.line(g, [[x0, yW], [clip, yW]], 'rgba(255,140,70,' + (0.5 + 0.5 * hot) + ')', 3); g.restore(); }
      A.line(g, [[x0, yW + 1.5], [x1, yW + 1.5]], 'rgba(0,0,0,.5)', 3); A.line(g, [[x0, yW], [x1, yW]], hot > 0 ? '#ffb07a' : '#d9e0e5', 2.2);
      A.label(g, 'constantan wire', x1 + 16, yW + 42, { size: 12, color: C.ink, align: 'right' });
      A.label(g, 'metre rule / cm', (x0 + x1) / 2, yW + 42, { align: 'center', size: 11 });
      croc(g, x0, false); croc(g, clip, hov === 'clip' || dragClip);
      A.label(g, 'drag this clip', clip, 206, { align: 'center', color: C.gold, size: 11 });
      if (closed && shown.I > 0) { dots(g, Wa, phase); dots(g, Wb, phase); dots(g, Wc, phase); dots(g, [[clip, yW], [x0, yW]], phase); dots(g, Wd, phase); }
      if (heat > 25) A.label(g, 'The wire is getting warm', 320, 322, { align: 'center', color: C.bad, size: 13 });
      g.restore();
      if (g.canvas) g.canvas.style.cursor = dragClip ? 'grabbing' : hov ? 'pointer' : 'default';
    });
    function setLen(v) { v = Math.max(0.1, Math.min(1, Math.round(v / 0.05) * 0.05)); v = Math.round(v * 100) / 100; if (v === len) return; len = v; cLen.set(v); if (closed) measure(); }
    b.onPointer(function (x, y, kind) {
      y += 60;
      var onSw = x >= 188 && x <= 290 && y >= 156 && y <= 216, onClip = y >= 210 && y <= 284 && x >= x0 + 20 && x <= x1 + 14;
      if (kind === 'move') { var h = onSw ? 'sw' : onClip && Math.abs(x - clipX()) < 26 ? 'clip' : ''; if (h !== hov) { hov = h; b.redraw(); } return; }
      if (kind === 'down') { if (onSw) { swBtn.click(); return; } if (onClip) { dragClip = true; setLen((x - x0) / (x1 - x0)); } return; }
      if (kind === 'drag' && dragClip) { setLen((x - x0) / (x1 - x0)); return; }
      if (kind === 'up' && dragClip) { dragClip = false; b.note('Clip at ' + (len * 100).toFixed(0) + ' cm: the length of wire in the circuit is ' + len.toFixed(2) + ' m.'); }
    });
    var swBtn = b.action('Close the switch', function (bt) { closed = !closed; bt.textContent = closed ? 'Open the switch' : 'Close the switch'; if (closed) { measure(); tick(); } rec.disabled = !closed; }, { gold: true, id: 'switch' });
    var rec = b.action('Record the readings', function () { b.record({ L: len, V: shown.V, I: shown.I }); }, { id: 'record' });
    rec.disabled = true;
    var timer = 0;
    function tick() { clearTimeout(timer); if (!closed) { heat = Math.max(0, heat - 2); if (heat > 0) timer = setTimeout(tick, 1000); b.redraw(); return; } heat = Math.min(60, heat + truth().I * 1.5); if (heat > 25) b.note('The switch has been closed for a while and the wire is warming up. Its resistance is rising. Open the switch between readings.', 'bad'); else b.note(''); b.redraw(); timer = setTimeout(tick, 1000); }
    b.onReset(function () { dragClip = false; closed = false; heat = 0; clearTimeout(timer); swBtn.textContent = 'Close the switch'; rec.disabled = true; b.note(''); });
    b.table({ columns: [
      { id: 'L', head: 'Length L / m', dp: 2 }, { id: 'V', head: 'p.d. V / V', dp: 2 }, { id: 'I', head: 'Current I / A', dp: 2 },
      { id: 'R', head: 'Resistance R / Ω', dp: 2, calc: function (r) { return r.V / r.I; } }
    ], empty: 'No readings yet. Close the switch, then record the ammeter and voltmeter readings.' });
    b.graph({ title: 'Graph of V against I (one line for each length)', x: 'I', y: 'V', xLabel: 'current I / A', yLabel: 'p.d. V / V', fit: 'origin', series: 'L', seriesLabel: 'L = ' });
    b.graph({ title: 'Graph of resistance against length', x: 'L', y: 'R', xLabel: 'length L / m', yLabel: 'resistance R / Ω', fit: 'origin' });
    function fitRL(rows) { var kinds = {}, pts = []; rows.forEach(function (r) { if (isFinite(r.R) && isFinite(r.L)) { pts.push({ x: +r.L, y: r.R }); kinds[(+r.L).toFixed(3)] = 1; } }); return Object.keys(kinds).length >= 2 ? b.linfit(pts, true) : null; }
    b.conclusion(function (rows, fits) {
      var f = fits[1];
      if (!f) return '<span class="muted">Record readings at two or more different lengths to see how resistance depends on length.</span>';
      var h = 'Gradient of R against L = <b>' + f.m.toFixed(2) + ' Ω m⁻¹</b>. The line passes through the origin, so the resistance is proportional to the length.';
      if (b.level === 'a') { var rho = f.m * AREA; h += ' With diameter d = 0.38 mm, A = πd²/4 = ' + (AREA * 1e6).toFixed(3) + ' mm², so ρ = gradient × A = <b>' + (rho * 1e7).toFixed(2) + ' × 10⁻⁷ Ω m</b> (accepted value for constantan: about 4.9 × 10⁻⁷ Ω m).'; }
      return h;
    }, { hide: true, when: function (rows) { return !!fitRL(rows); } });
    b.work({ intro: 'Use your graph of resistance against length. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your R against L line', unit: 'Ω m⁻¹', dp: 2, tol: 0.05, need: 'Record readings at two or more different lengths first.', answer: function (rows) { var f = fitRL(rows); return f ? f.m : null; }, how: 'Gradient = change in R ÷ change in L, from two points far apart on the line. The line passes through the origin.' },
      { id: 'rho', q: 'Resistivity of constantan, given the diameter of the wire is 0.38 mm', unit: '× 10⁻⁷ Ω m', dp: 2, tol: 0.06, need: 'Record readings at two or more different lengths first.', answer: function (rows) { var f = fitRL(rows); return f ? f.m * AREA * 1e7 : null; }, how: 'R = ρL/A, so the gradient is ρ/A and ρ = gradient × A, with A = πd²/4 = 1.13 × 10⁻⁷ m².' },
      { id: 'unc', q: 'Percentage uncertainty in the cross-sectional area, if d = 0.38 ± 0.01 mm', unit: '%', dp: 1, tol: 0.05, abs: 0.2, answer: function () { return 0.01 / 0.38 * 200; }, how: 'A depends on d², so the percentage uncertainty in A is twice that in d: 2 × (0.01 ÷ 0.38) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The wire heats up while the current flows, so its resistance changes.', ok: 1, why: 'Resistivity depends on temperature.' },
        { t: 'The diameter is small, so its percentage uncertainty is large.', ok: 1, why: '0.01 mm in 0.38 mm is 2.6%, and it is doubled in the area.' },
        { t: 'The clip touches the wire over a few millimetres, so the length is uncertain.', ok: 1, why: 'It is hard to say exactly where contact is made.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was hard and why.' },
        { t: 'The ammeter is connected in series.', ok: 0, why: 'That is the correct way to connect an ammeter.' },
        { t: 'Constantan is an alloy.', ok: 0, why: 'This is why it is used: its resistivity changes very little with temperature.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Open the switch between readings and keep the current small.', ok: 1, why: 'The wire stays at a constant temperature.' },
        { t: 'Measure the diameter with a micrometer at several places and take the mean.', ok: 1, why: 'It reduces the uncertainty in d and allows for a non-uniform wire.' },
        { t: 'Use a longer wire and a wider range of lengths.', ok: 1, why: 'The percentage uncertainty in L is smaller and the line is better defined.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a thicker wire to make the resistance larger.', ok: 0, why: 'A thicker wire has a smaller resistance, which is harder to measure.' },
        { t: 'Use a larger current so the readings are bigger.', ok: 0, why: 'A larger current heats the wire and changes its resistance.' }
      ] }
    ] });
    b.questions(b.level === 'a' ? [
      { q: 'Why is the diameter measured at several places along the wire and in two directions at right angles?', a: 'The wire may not be uniform or perfectly round. Averaging several readings gives a better value of d, which matters because the area depends on d², so the percentage uncertainty in d is doubled.', marks: 2 },
      { q: 'Which measurement contributes most to the percentage uncertainty in ρ?', a: 'The diameter. It is very small, so the micrometer precision of 0.01 mm is a large percentage of it, and that percentage is doubled when d is squared.', marks: 2 },
      { q: 'Why should the current be kept small?', a: 'A large current heats the wire. Resistivity changes with temperature, so the resistance would change during the experiment.', marks: 1 }
    ] : [
      { q: 'Why is the switch opened between readings?', a: 'To stop the wire heating up. The resistance of a metal wire increases when its temperature rises, so the readings would no longer be for a wire at constant temperature.', marks: 2 },
      { q: 'How is the voltmeter connected, and why?', a: 'In parallel with the wire, because it measures the potential difference across the wire. The ammeter is in series, because it measures the current through the wire.', marks: 2 },
      { q: 'What does a straight line through the origin on the R against L graph show?', a: 'The resistance is directly proportional to the length: doubling the length doubles the resistance.', marks: 1 }
    ]);
  }
});
})();
