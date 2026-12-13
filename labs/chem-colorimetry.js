/* EduVerse lab: rate of the acid-catalysed reaction of iodine with propanone, followed with a colorimeter (A Level).
   Absorbance falls in a straight line with time, which shows the reaction is zero order in iodine. Changing the
   propanone or the acid gives the order for each of them. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-colorimetry',
  title: 'Rate by colorimetry: iodine and propanone',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Follow the reaction between iodine and propanone with a colorimeter, and find the order of reaction with respect to iodine, propanone and acid.',
  theory: { a: 'CH₃COCH₃ + I₂ → CH₃COCH₂I + HI, catalysed by H⁺. Iodine is the only coloured substance, so the absorbance is proportional to [I₂]. If a graph of absorbance against time is a straight line, the rate does not change as iodine is used up: the reaction is zero order with respect to iodine. The rate is the size of the gradient. Comparing the rates for different concentrations of propanone and acid gives their orders. The rate equation is rate = k[CH₃COCH₃][H⁺].' },
  apparatus: ['colorimeter with a blue filter and cuvettes', 'iodine solution, 0.020 mol dm⁻³', 'propanone solution, 2.0 mol dm⁻³', 'hydrochloric acid, 1.0 mol dm⁻³', 'distilled water', 'burettes for measuring the volumes', 'stop clock'],
  method: ['Zero the colorimeter with a cuvette of distilled water.', 'Measure the propanone, the acid and the water into a small beaker. The total volume is always 50 cm³.', 'Add 5.0 cm³ of iodine solution, start the clock, mix, and fill a cuvette.', 'Record the absorbance every 20 to 30 s until the colour has almost gone.', 'Plot absorbance against time and find the gradient.', 'Repeat with different volumes of propanone, then with different volumes of acid, changing one at a time.'],
  safety: ['Propanone is highly flammable: no flames.', 'Iodine solution stains and is harmful: wear eye protection and gloves.', 'The product, iodopropanone, is a lachrymator: work in a well-ventilated room and dispose of mixtures promptly.', 'Wipe the clear faces of the cuvette and hold it by the ridged sides.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, K = 1.0e-4, EPS = 400, vP = 10, vA = 10, run = 0, going = false, conc = 0, rate = 0, lastRec = -1, shown = 0;
    var cP = b.control({ id: 'prop', label: 'Propanone solution (2.0 mol dm⁻³)', type: 'range', min: 5, max: 25, step: 5, value: 10, unit: 'cm³', dp: 0, onChange: function (v) { if (going) { cP.set(vP); return; } vP = v; } });
    var cA = b.control({ id: 'acid', label: 'Hydrochloric acid (1.0 mol dm⁻³)', type: 'range', min: 5, max: 25, step: 5, value: 10, unit: 'cm³', dp: 0, onChange: function (v) { if (going) { cA.set(vA); return; } vA = v; } });
    var T = b.timer({ label: 'Stop clock', speed: 12, max: 600, onTick: function (t) { conc = Math.max(0, 0.002 - rate * t); shown = Math.max(0, Math.round((EPS * conc + b.noise(0.004)) * 1000) / 1000); if (conc <= 0 && going) { going = false; T.pause(); sync(); b.note('The colour has gone: all the iodine has reacted. Set up the next mixture.', 'ok'); } }, onEnd: function () { going = false; sync(); } });
    b.stageSize(640, 370); b.scene({ bench: 222 });
    b.draw(function (g) {
      var f = conc / 0.002, col = 'rgba(190,120,30,' + (0.12 + 0.6 * f).toFixed(2) + ')', i;
      /* reagent bottles */
      [['iodine', 'rgba(150,80,20,.75)'], ['propanone', 'rgba(200,228,255,.25)'], ['acid', 'rgba(200,228,255,.25)'], ['water', 'rgba(120,180,255,.3)']].forEach(function (q, k) { var x = 50 + k * 56; A.shadow(g, x + 5, 322, 24, 4, .3); A.rect(g, x - 18, 262, 36, 56, 'rgba(200,228,255,.08)', C.glass, 5); A.rect(g, x - 16, 284, 32, 32, q[1], null, 3); A.rect(g, x - 9, 252, 18, 12, '#2a313b', 'rgba(255,255,255,.2)', 3); A.glint(g, x - 15, 266, 3, 48); A.label(g, q[0], x, 334, { align: 'center', size: 10.5 }); });
      /* beaker with the reaction mixture */
      A.beaker(g, 286, 254, 76, 70, { level: run ? 0.7 : 0, liquid: col });
      A.label(g, run ? 'reaction mixture' : 'empty beaker', 324, 340, { align: 'center', size: 11 });
      /* colorimeter */
      A.shadow(g, 500, 336, 110, 8, .38); A.box3(g, 400, 238, 200, 90, { d: 12, color: '#2f3a44' });
      A.rect(g, 414, 250, 112, 34, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 20px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(run ? shown.toFixed(3) : '0.000', 470, 267.5); g.restore();
      A.label(g, 'ABSORBANCE', 470, 296, { align: 'center', size: 9, color: '#c3ccd3' }); A.circle(g, 426, 312, 4, '#59a8ff'); A.label(g, 'blue filter', 436, 312, { size: 10, color: '#c3ccd3' });
      A.rect(g, 544, 246, 40, 70, '#0a0e12', 'rgba(255,255,255,.2)', 4); A.rect(g, 552, 228, 24, 70, 'rgba(200,228,255,.10)', C.glass, 2); if (run) A.rect(g, 554, 246, 20, 50, col, null, 2); A.glint(g, 554, 232, 3, 62);
      A.label(g, 'cuvette', 564, 216, { align: 'center', size: 11 });
      /* light path inside the colorimeter */
      A.rect(g, 398, 96, 204, 86, 'rgba(8,12,16,.72)', C.rim, 10); A.label(g, 'Inside the colorimeter', 500, 110, { align: 'center', size: 11, color: C.ink });
      A.ball(g, 424, 146, 9, '#ffd866'); A.arrow(g, 436, 146, 468, 146, '#59a8ff', 2); A.rect(g, 472, 130, 6, 32, '#59a8ff'); A.arrow(g, 482, 146, 508, 146, '#59a8ff', 2);
      A.rect(g, 512, 126, 22, 40, 'rgba(200,228,255,.10)', C.glass, 2); if (run) A.rect(g, 514, 136, 18, 28, col);
      A.arrow(g, 538, 146, 566, 146, 'rgba(89,168,255,' + (1 - 0.75 * f).toFixed(2) + ')', 2); A.rect(g, 570, 132, 10, 28, '#9aa4b0');
      ['lamp', 'filter', 'mixture', 'sensor'].forEach(function (s, k) { A.label(g, s, [424, 475, 523, 575][k], 172, { align: 'center', size: 9.5 }); });
      A.label(g, run ? 'Run ' + run + ': [propanone] = ' + (2 * vP / 50).toFixed(2) + ', [H⁺] = ' + (vA / 50).toFixed(2) + ', [I₂] at the start = 0.0020 mol dm⁻³' : 'Choose the volumes of propanone and acid. The total volume is always 50 cm³.', 320, 24, { align: 'center', size: 13, color: C.ink });
      A.label(g, 'water added: ' + (45 - vP - vA) + ' cm³', 134, 228, { align: 'center', size: 11 });
    });
    function sync() { go.disabled = going; rec.disabled = !run || lastRec === Math.round(T.t()) || (!going && conc <= 0 && lastRec >= 0); cP.disable(going); cA.disable(going); }
    var go = b.action('Add the iodine and start the clock', function () { run++; going = true; lastRec = -1; rate = K * (2 * vP / 50) * (vA / 50) * (1 + b.noise(0.015)); conc = 0.002; shown = 0.8; T.reset(); T.start(); sync(); b.note('The clock is running. Record the absorbance every 20 to 30 s.'); }, { gold: true, id: 'go' });
    var rec = b.action('Record the absorbance', function () { if (!run) return; var t = Math.round(T.t()); if (t === lastRec) { b.note('You have already recorded this time. Let the clock run on.', 'gold'); return; } lastRec = t; b.record({ run: 'Run ' + run + ': ' + vP + ' cm³ propanone, ' + vA + ' cm³ acid', n: run, cP: 2 * vP / 50, cH: vA / 50, t: t, A: shown }); }, { id: 'record' });
    b.hotspot({ x: 398, y: 224, w: 204, h: 108, tip: 'Touch the colorimeter to record the absorbance', onTap: function () { if (run) rec.click(); else b.note('Start a run first.'); } });
    b.hotspot({ x: 284, y: 250, w: 80, h: 76, tip: 'Touch the beaker to add the iodine and start', onTap: function () { if (!go.disabled) go.click(); } });
    function fitRun(n) { return b.fit('t', 'A', { filter: function (r) { return r.n === n && r.A > 0.02; } }); }
    function rateRun(n) { var f = fitRun(n); return f && f.m < 0 ? -f.m / EPS : NaN; }
    function firstOf(r) { var first = null; b.rows().forEach(function (q) { if (q.n === r.n && (first == null || q.t < first)) first = q.t; }); return first === r.t; }
    b.table({ columns: [
      { id: 'run', head: 'Run', text: true }, { id: 't', head: 'Time t / s', dp: 0 }, { id: 'A', head: 'Absorbance', dp: 3 },
      { id: 'cI', head: '[I₂] / 10⁻³ mol dm⁻³', dp: 2, calc: function (r) { return r.A / EPS * 1000; } }
    ], empty: 'No readings yet. Add the iodine to start the clock, then record the absorbance as it falls.' });
    b.graph({ title: 'Absorbance against time', x: 't', y: 'A', xLabel: 'time t / s', yLabel: 'absorbance', fit: 'linear', series: 'n', seriesLabel: 'Run ', filter: function (r) { return r.A > 0.02; } });
    b.graph({ title: 'Rate against [propanone], with [H⁺] = 0.20 mol dm⁻³', x: 'cP', y: function (r) { return firstOf(r) ? rateRun(r.n) * 1e6 : NaN; }, filter: function (r) { return Math.abs(r.cH - 0.2) < 1e-6; }, xLabel: '[propanone] / mol dm⁻³', yLabel: 'rate / 10⁻⁶ mol dm⁻³ s⁻¹', fit: 'origin' });
    b.graph({ title: 'Rate against [H⁺], with [propanone] = 0.40 mol dm⁻³', x: 'cH', y: function (r) { return firstOf(r) ? rateRun(r.n) * 1e6 : NaN; }, filter: function (r) { return Math.abs(r.cP - 0.4) < 1e-6; }, xLabel: '[H⁺] / mol dm⁻³', yLabel: 'rate / 10⁻⁶ mol dm⁻³ s⁻¹', fit: 'origin' });
    function lastRun(rows) { var n = 0; rows.forEach(function (r) { if (r.n > n) n = r.n; }); return n; }
    b.conclusion(function (rows) {
      var n = lastRun(rows), f = n ? fitRun(n) : null;
      if (!f || !(f.m < 0)) return '<span class="muted">Record the absorbance at three or more times in one run. The rate from your own line then appears here.</span>';
      var r = rows.filter(function (q) { return q.n === n; })[0], rt = -f.m / EPS, k = rt / (r.cP * r.cH);
      return 'Run ' + n + ': gradient of absorbance against time = <b>' + f.m.toFixed(5) + ' s⁻¹</b>. The points lie on a straight line, so the rate stays the same while iodine is used up: the reaction is <b>zero order with respect to iodine</b>. Absorbance = 400 × [I₂] here, so rate = −gradient ÷ 400 = <b>' + (rt * 1e6).toFixed(2) + ' × 10⁻⁶ mol dm⁻³ s⁻¹</b>. With rate = k[propanone][H⁺], k = rate ÷ (' + r.cP.toFixed(2) + ' × ' + r.cH.toFixed(2) + ') = <b>' + (k * 1e5).toFixed(2) + ' × 10⁻⁵ dm³ mol⁻¹ s⁻¹</b>. Run other mixtures: if doubling a concentration doubles the rate, the order for that reactant is 1.';
    }, { hide: true, when: function (rows) { var n = lastRun(rows), f = n ? fitRun(n) : null; return !!(f && f.m < 0); } });
    b.work({ intro: 'Use your absorbance against time graph for your latest run. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your absorbance against time line (it is negative)', unit: 's⁻¹', dp: 5, tol: 0.06, need: 'Record three or more absorbances in one run first.', answer: function (rows) { var f = fitRun(lastRun(rows)); return f && f.m < 0 ? f.m : null; }, how: 'Gradient = change in absorbance ÷ change in time, from two points far apart on the line.' },
      { id: 'rate', q: 'Rate of reaction for that run (absorbance = 400 × [I₂])', unit: '× 10⁻⁶ mol dm⁻³ s⁻¹', dp: 2, tol: 0.06, need: 'Record three or more absorbances in one run first.', answer: function (rows) { var f = fitRun(lastRun(rows)); return f && f.m < 0 ? -f.m / EPS * 1e6 : null; }, how: 'Rate = −gradient ÷ 400, which changes absorbance per second into mol dm⁻³ per second.' },
      { id: 'order', q: 'Order of reaction with respect to iodine, shown by the shape of that graph', unit: '', dp: 0, tol: 0, abs: 0.2, need: 'Record three or more absorbances in one run first.', answer: function (rows) { var f = fitRun(lastRun(rows)); return f && f.m < 0 ? 0 : null; }, how: 'A straight line means the rate is constant even though [I₂] is falling, so the rate does not depend on [I₂]: zero order.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'There is a delay between mixing and the first absorbance reading.', ok: 1, why: 'The start of the line is missed.' },
        { t: 'The temperature of the mixture may change during a run or between runs.', ok: 1, why: 'The rate constant depends on temperature.' },
        { t: 'Fingerprints or scratches on the cuvette absorb light.', ok: 1, why: 'The absorbance is then too high.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'Iodine is coloured.', ok: 0, why: 'That is what makes colorimetry possible.' },
        { t: 'The total volume was kept at 50 cm³.', ok: 0, why: 'That is correct method: it makes concentration proportional to volume.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Connect the colorimeter to a data logger.', ok: 1, why: 'Readings start at once and are taken continuously.' },
        { t: 'Keep the solutions in a water bath at a fixed temperature before mixing.', ok: 1, why: 'Every run is at the same temperature.' },
        { t: 'Zero the colorimeter with a blank and use the same clean cuvette each time.', ok: 1, why: 'Only the iodine contributes to the absorbance.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Change the propanone and the acid together to save time.', ok: 0, why: 'The effect of each could not be separated.' },
        { t: 'Use a red filter because iodine solution is brown.', ok: 0, why: 'The filter should pass the colour the solution absorbs most, which is blue.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain how the graph of absorbance against time shows the order with respect to iodine.', a: 'The graph is a straight line, so its gradient, the rate, is constant. The concentration of iodine falls during the run but the rate does not change, so the rate is independent of [I₂]: the reaction is zero order with respect to iodine.', marks: 2 },
      { q: 'Doubling [propanone] doubles the rate, and doubling [H⁺] doubles the rate. Write the rate equation and give the units of k.', a: 'rate = k[CH₃COCH₃][H⁺]. Units of k = mol dm⁻³ s⁻¹ ÷ (mol dm⁻³)² = dm³ mol⁻¹ s⁻¹.', marks: 3 },
      { q: 'What does the rate equation suggest about the mechanism?', a: 'Iodine does not appear in the rate equation, so it is not involved in or before the rate-determining step. The slow step involves propanone and H⁺ only; iodine reacts in a later, fast step.', marks: 2 }
    ]);
    b.onReset(function () { T.reset(); run = 0; going = false; conc = 0; shown = 0; lastRec = -1; vP = 10; cP.set(10); vA = 10; cA.set(10); sync(); b.note(''); });
    sync();
  }
});
})();
