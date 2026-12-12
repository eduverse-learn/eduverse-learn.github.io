/* EduVerse lab: gel electrophoresis of DNA (A Level). The student loads a DNA ladder and three digests, runs the
   gel, stains it, measures how far each band has moved, and uses the ladder to find the size of each fragment. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-gel',
  title: 'Gel electrophoresis of DNA',
  papers: { a: 'Paper 5: Planning, Analysis and Evaluation · Paper 4 theory' },
  aim: 'Separate fragments of DNA by gel electrophoresis and use a DNA ladder to find the size of each fragment.',
  theory: { a: 'DNA is negatively charged because of its phosphate groups, so in an electric field the fragments move through the agarose gel towards the positive electrode (anode). The gel acts as a sieve: small fragments move faster and travel further than large ones. A DNA ladder is a mixture of fragments of known size. A graph of lg(size in base pairs) against distance moved is close to a straight line, and is used as a calibration to find the size of unknown fragments.' },
  apparatus: ['agarose gel in a tank of buffer solution', 'power supply, about 100 V d.c.', 'micropipette and tips', 'DNA ladder and three samples of DNA cut with a restriction enzyme, each mixed with loading dye', 'DNA stain and a light box', 'ruler with a millimetre scale'],
  method: ['Place the gel in the tank with the wells at the negative electrode (cathode) and cover it with buffer.', 'Load the ladder into the first well and each sample into its own well, using a fresh tip each time.', 'Connect the power supply and run the gel until the dye has moved most of the way along it.', 'Switch off, stain the gel and view it on the light box.', 'Measure the distance from the well to the middle of each band.', 'Plot lg(size) against distance for the ladder, then use the line to find the size of each sample fragment.'],
  safety: ['Switch off the power supply before touching the tank.', 'Wear gloves: some DNA stains are harmful.', 'Use a fresh tip for each sample so that the samples are not mixed.', 'Do not look directly at an ultraviolet light box without a shield.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, LANES = [{ n: 'Ladder', bp: [10000, 5000, 3000, 2000, 1000, 500], known: 1 }, { n: 'Sample 1', bp: [6000, 2500, 800] }, { n: 'Sample 2', bp: [4000, 1500] }, { n: 'Sample 3', bp: [6000, 1500, 800] }];
    var phase = 'empty', prog = 0, gen = 0, GX = 120, GY = 70, GW = 240, PX = 3.3, done = {}, hov = null;
    function dist(bp) { return 50 * (4.2 - Math.log(bp) / Math.LN10); }
    function laneX(i) { return GX + 36 + i * 56; }
    function bandAt(x, y) { var hit = null; LANES.forEach(function (ln, i) { ln.bp.forEach(function (bp, j) { var by = GY + 14 + dist(bp) * PX; if (Math.abs(x - laneX(i)) < 24 && Math.abs(y - by) < 7) hit = { i: i, j: j }; }); }); return hit; }
    b.stageSize(640, 420); b.scene({ bench: false });
    b.draw(function (g) {
      var i, f = phase === 'running' ? prog : phase === 'run' || phase === 'stained' ? 1 : 0;
      /* tank, buffer and electrodes */
      A.shadow(g, GX + GW / 2 + 10, GY + 318, 170, 12, .4);
      A.rect(g, GX - 34, GY - 34, GW + 68, 340, 'rgba(200,228,255,.07)', C.glass, 10); A.rect(g, GX - 28, GY - 28, GW + 56, 328, 'rgba(120,180,255,.10)', null, 8);
      A.rect(g, GX - 26, GY - 26, GW + 52, 6, '#20252b'); A.label(g, 'cathode (−)', GX - 40, GY - 23, { align: 'right', size: 11, color: C.blue });
      A.rect(g, GX - 26, GY + 292, GW + 52, 6, '#c0392b'); A.label(g, 'anode (+)', GX - 40, GY + 295, { align: 'right', size: 11, color: C.pink });
      A.rect(g, GX, GY, GW, 280, phase === 'stained' ? '#101826' : 'rgba(210,225,240,.22)', 'rgba(255,255,255,.3)', 4);
      LANES.forEach(function (ln, k) {
        var x = laneX(k); A.rect(g, x - 18, GY + 8, 36, 8, phase === 'empty' ? 'rgba(0,0,0,.35)' : 'rgba(60,90,220,.75)', 'rgba(255,255,255,.3)', 2);
        A.label(g, ln.n, x, GY - 12, { align: 'center', size: 10.5, color: C.ink });
        if (phase === 'running' || phase === 'run') A.rect(g, x - 16, GY + 14 + 78 * PX * f - 3, 32, 5, 'rgba(60,90,220,.55)', null, 2);
        if (phase === 'stained') ln.bp.forEach(function (bp, j) { var y = GY + 14 + dist(bp) * PX, on = hov && hov.i === k && hov.j === j, got = done[k + ':' + j]; g.save(); g.shadowColor = on ? C.gold : '#7fe0ff'; g.shadowBlur = on ? 14 : 8; A.rect(g, x - 20, y - 3, 40, 6, on ? C.gold : got ? '#5ee39a' : '#bff3ff', null, 3); g.restore(); });
      });
      /* a ruler beside the gel, zero at the wells */
      for (i = 0; i <= 80; i += 2) { var y = GY + 14 + i * PX; A.line(g, [[GX + GW + 8, y], [GX + GW + (i % 10 ? 13 : 20), y]], C.dim, 1); if (i % 10 === 0) A.label(g, String(i), GX + GW + 24, y, { size: 9.5 }); }
      A.label(g, 'mm from the wells', GX + GW + 44, GY + 150, { size: 10 });
      /* power supply */
      A.shadow(g, 520, 182, 70, 6, .35); A.box3(g, 458, 112, 124, 62, { d: 9, color: '#2f3a44' }); A.rect(g, 468, 122, 104, 24, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(phase === 'running' ? '100 V' : 'off', 520, 134.5); g.restore(); A.label(g, 'POWER SUPPLY', 520, 160, { align: 'center', size: 9, color: '#c3ccd3' });
      A.wire(g, [[470, 174], [430, 210], [400, GY - 20], [GX + GW + 26, GY - 23]], '#20252b', 3, true); A.wire(g, [[570, 174], [632, 204], [632, 352], [440, GY + 304], [GX + GW + 26, GY + 295]], '#c0392b', 3, true);
      A.rect(g, 446, 230, 180, 96, 'rgba(8,12,16,.72)', C.rim, 10);
      ['Ladder sizes / base pairs', '10 000, 5000, 3000,', '2000, 1000, 500', 'Largest fragment is nearest the wells.'].forEach(function (t, k) { A.label(g, t, 536, 248 + k * 20, { align: 'center', size: k ? 11 : 11.5, color: k ? C.dim : C.ink }); });
      A.label(g, phase === 'empty' ? 'The gel is in the tank, with the wells at the cathode. Load the wells.' : phase === 'loaded' ? 'Wells loaded. Connect the supply and run the gel.' : phase === 'running' ? 'Running: the DNA moves towards the anode.' : phase === 'run' ? 'The run is finished and the supply is off. Stain the gel.' : 'Stained. Touch each band to measure how far it has moved.', 320, 22, { align: 'center', size: 13, color: C.ink });
      if (g.canvas) g.canvas.style.cursor = hov ? 'pointer' : 'default';
    });
    function sync() { s1.disabled = phase !== 'empty'; s2.disabled = phase !== 'loaded'; s3.disabled = phase !== 'run'; }
    var s1 = b.action('Load the wells', function () { phase = 'loaded'; sync(); }, { gold: true, id: 'load' });
    var s2 = b.action('Switch on and run the gel', function () { var my = ++gen; phase = 'running'; prog = 0; sync(); b.tween(3200, function (k) { if (my === gen) prog = k; }, function () { if (my !== gen) return; phase = 'run'; sync(); b.redraw(); }); }, { id: 'run' });
    var s3 = b.action('Stain the gel and view it', function () { phase = 'stained'; sync(); b.note('Touch a band to measure it. Measure all six bands of the ladder first, then the sample bands.', 'ok'); }, { id: 'stain' });
    b.action('New gel', function () { gen++; phase = 'empty'; prog = 0; done = {}; hov = null; sync(); b.note(''); b.redraw(); }, { id: 'new' });
    function measure(h) { var ln = LANES[h.i], k = h.i + ':' + h.j; if (done[k]) { b.note('You have already measured that band.', 'gold'); return; } done[k] = 1; b.record({ lane: ln.n, band: h.j + 1, d: Math.round((dist(ln.bp[h.j]) + b.noise(0.35)) * 2) / 2, bp: ln.known ? ln.bp[h.j] : null }); }
    b.onPointer(function (x, y, kind) {
      var inGel = x >= GX && x <= GX + GW && y >= GY && y <= GY + 280;
      if (kind === 'move') { var h = phase === 'stained' ? bandAt(x, y) : null; if ((h && (!hov || h.i !== hov.i || h.j !== hov.j)) || (!h && hov)) { hov = h; b.redraw(); } return; }
      if (kind !== 'down' || !inGel) return;
      if (phase === 'empty') { s1.click(); return; } if (phase === 'loaded') { s2.click(); return; } if (phase === 'run') { s3.click(); return; }
      if (phase === 'stained') { var q = bandAt(x, y); if (q) measure(q); }
    });
    /* the ladder calibration, from the rows as recorded (a calculated column uses it) */
    function cal() { var pts = [], kinds = {}; b.raw().forEach(function (r) { if (!(r.bp > 0)) return; pts.push({ x: +r.d, y: Math.log(r.bp) / Math.LN10 }); kinds[(+r.d).toFixed(1)] = 1; }); return Object.keys(kinds).length >= 3 ? b.linfit(pts) : null; }
    function est(r) { var f = cal(); return f && !(r.bp > 0) ? Math.pow(10, f.m * r.d + f.c) : NaN; }
    b.table({ columns: [
      { id: 'lane', head: 'Lane', text: true }, { id: 'band', head: 'Band', dp: 0 }, { id: 'd', head: 'Distance moved / mm', dp: 1 },
      { id: 'bp', head: 'Size / base pairs', dp: 0 }, { id: 'lg', head: 'lg(size)', dp: 3, calc: function (r) { return r.bp > 0 ? Math.log(r.bp) / Math.LN10 : NaN; } },
      { id: 'est', head: 'Size from your line / base pairs', dp: 0, calc: est }
    ], empty: 'No measurements yet. Load, run and stain the gel, then touch each band to measure it.' });
    b.graph({ title: 'Calibration: lg(size) against distance moved, for the ladder', x: 'd', y: function (r) { return r.bp > 0 ? Math.log(r.bp) / Math.LN10 : NaN; }, xLabel: 'distance moved / mm', yLabel: 'lg(size / base pairs)', fit: 'linear', zeroX: false, zeroY: false, filter: function (r) { return r.bp > 0; } });
    b.conclusion(function (rows) {
      var f = cal(), un = rows.filter(function (r) { return !(r.bp > 0); });
      if (!f) return '<span class="muted">Measure three or more bands of the ladder to draw the calibration line. Then measure the sample bands.</span>';
      var h = 'Your calibration line has gradient <b>' + f.m.toFixed(4) + ' per mm</b>: smaller fragments travel further, so lg(size) falls as the distance rises.';
      if (un.length) { h += ' Sizes read from your line: ' + un.map(function (r) { return EV.esc(r.lane) + ' band ' + r.band + ' ≈ <b>' + (Math.round(est(r) / 50) * 50) + ' bp</b>'; }).join('; ') + '.'; var s1r = un.filter(function (r) { return r.lane === 'Sample 1'; }).length, s3r = un.filter(function (r) { return r.lane === 'Sample 3'; }).length; if (s1r >= 3 && s3r >= 3) h += ' Samples 1 and 3 share two fragments (about 6000 and 800 bp) but differ in the third, so they were not cut from identical DNA.'; }
      else h += ' <span class="muted">Now touch the bands in the sample lanes.</span>';
      return h;
    }, { hide: true, when: function () { return !!cal(); } });
    b.work({ intro: 'Use your calibration graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your calibration line (it is negative)', unit: 'per mm', dp: 4, tol: 0.06, need: 'Measure three or more bands of the ladder first.', answer: function () { var f = cal(); return f ? f.m : null; }, how: 'Gradient = change in lg(size) ÷ change in distance, from two points far apart on the line.' },
      { id: 'size', q: 'Size of the first sample fragment you measured, read from your line', unit: 'base pairs', dp: 0, tol: 0.12, need: 'Measure three or more ladder bands and a sample band first.', answer: function (rows) { var r = rows.filter(function (q) { return !(q.bp > 0); })[0]; return r && cal() ? est(r) : null; }, how: 'Find the distance on the x-axis, read up to the line and across to lg(size), then size = 10 to the power of that value.' },
      { id: 'lg', q: 'lg(size) for a fragment of 2000 base pairs', unit: '', dp: 2, tol: 0.01, abs: 0.01, answer: function () { return Math.log(2000) / Math.LN10; }, how: 'lg 2000 = 3.30.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The bands are a few millimetres thick, so the distance to the middle is uncertain.', ok: 1, why: 'Each distance is only good to about ±0.5 mm.' },
        { t: 'Fragments of similar size are not separated and appear as one band.', ok: 1, why: 'The gel cannot resolve small differences in length.' },
        { t: 'The calibration is only reliable inside the range of the ladder.', ok: 1, why: 'The line should not be extended far beyond the largest and smallest ladder fragments.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'DNA is negatively charged.', ok: 0, why: 'That is why it moves towards the anode; it is not a limitation.' },
        { t: 'A ladder was run on the same gel.', ok: 0, why: 'Running the ladder alongside the samples is correct method.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Run the gel for longer, or use a longer gel.', ok: 1, why: 'The bands spread further apart and are easier to measure.' },
        { t: 'Use a gel with a different concentration of agarose to suit the fragment sizes.', ok: 1, why: 'A more concentrated gel separates small fragments better.' },
        { t: 'Load smaller volumes so that the bands are thinner.', ok: 1, why: 'Thin bands have a clearer centre.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Put the wells at the anode end.', ok: 0, why: 'The DNA would move off the gel into the buffer.' },
        { t: 'Use the same pipette tip for every sample.', ok: 0, why: 'The samples would contaminate each other.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why DNA fragments move through the gel and why they separate.', a: 'The phosphate groups give DNA a negative charge, so the fragments are attracted towards the positive electrode. The agarose gel is a mesh of fibres. Small fragments pass through the pores more easily, so they move faster and travel further than large fragments in the same time.', marks: 3 },
      { q: 'State the purpose of the loading dye and of the DNA ladder.', a: 'The loading dye is dense, so the sample sinks into the well, and coloured, so the progress of the run can be seen. The ladder contains fragments of known size, which are used to draw a calibration and estimate the size of the unknown fragments.', marks: 2 },
      { q: 'Two DNA samples give identical patterns of bands. What can and cannot be concluded?', a: 'The fragments produced are the same sizes, which is strong evidence that the two samples have the same restriction sites and may come from the same source. It does not prove the base sequences are identical: different fragments of the same length move the same distance.', marks: 2 }
    ]);
    b.onReset(function () { gen++; phase = 'empty'; prog = 0; done = {}; hov = null; sync(); b.note(''); });
    sync();
  }
});
})();
