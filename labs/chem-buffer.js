/* EduVerse lab: buffer solutions (A Level). Part 1: mix ethanoic acid and sodium ethanoate in different ratios,
   measure the pH and find Ka. Part 2: add small volumes of acid or alkali to a buffer and to water and compare. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-buffer',
  title: 'Buffer solutions',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Make buffer solutions from ethanoic acid and sodium ethanoate, find the acid dissociation constant of ethanoic acid from their pH, and see how a buffer resists changes in pH.',
  theory: { a: 'A buffer contains a weak acid and its conjugate base: CH₃COOH ⇌ CH₃COO⁻ + H⁺. Ka = [H⁺][CH₃COO⁻] ÷ [CH₃COOH], so pH = pKa + lg([salt] ÷ [acid]). A graph of pH against lg([salt] ÷ [acid]) is a straight line of gradient 1 and intercept pKa. Added H⁺ is removed by CH₃COO⁻ and added OH⁻ is removed by CH₃COOH, so the ratio, and the pH, change only a little.' },
  apparatus: ['ethanoic acid, 0.100 mol dm⁻³', 'sodium ethanoate solution, 0.100 mol dm⁻³', 'hydrochloric acid and sodium hydroxide, 0.100 mol dm⁻³, in dropping burettes', 'pH meter, calibrated with buffers of pH 4 and pH 7', 'beakers and burettes', 'distilled water'],
  method: ['Calibrate the pH meter.', 'Part 1: put 25.0 cm³ of ethanoic acid in a beaker. Add a measured volume of sodium ethanoate solution, stir and record the pH.', 'Repeat with at least five different volumes of sodium ethanoate.', 'Plot pH against lg([salt] ÷ [acid]). Both solutions have the same concentration, so the ratio of concentrations equals the ratio of volumes.', 'Part 2: make a buffer from 25.0 cm³ of each solution. Add hydrochloric acid 1.0 cm³ at a time, recording the pH each time.', 'Repeat with 50.0 cm³ of distilled water in place of the buffer, then repeat both with sodium hydroxide.'],
  safety: ['Wear eye protection.', 'Rinse the pH probe with distilled water between solutions.', 'Stir before each reading and wait for the reading to settle.', 'Keep the probe in its storage solution when it is not in use.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, PKA = 4.76, part = 'ratio', vs = 25, liq = 'buffer', reagent = 'acid', added = 0, off = b.noise(0.015);
    b.control({ id: 'part', label: 'Investigation', type: 'select', value: 'ratio', options: [['ratio', 'Part 1: pH of different buffer mixtures'], ['resist', 'Part 2: adding acid or alkali']], onChange: function (v) { part = v; added = 0; sync(); } });
    var cS = b.control({ id: 'salt', label: 'Sodium ethanoate added to 25.0 cm³ of ethanoic acid', type: 'range', min: 5, max: 50, step: 5, value: 25, unit: 'cm³', dp: 0, onChange: function (v) { vs = v; } });
    var cL = b.control({ id: 'liquid', label: 'Liquid in the beaker (Part 2)', type: 'select', value: 'buffer', options: [['buffer', 'Buffer: 25.0 cm³ acid + 25.0 cm³ salt'], ['water', '50.0 cm³ of distilled water']], onChange: function (v) { liq = v; added = 0; } });
    var cR = b.control({ id: 'reagent', label: 'Solution added (Part 2)', type: 'select', value: 'acid', options: [['acid', 'Hydrochloric acid, 0.100 mol dm⁻³'], ['alkali', 'Sodium hydroxide, 0.100 mol dm⁻³']], onChange: function (v) { reagent = v; added = 0; } });
    function pH() {
      if (part === 'ratio') return PKA + Math.log(vs / 25) / Math.LN10 + off;
      var n = added * 1e-4, V = (50 + added) / 1000, a = 2.5e-3, s = 2.5e-3;
      if (liq === 'buffer') { if (reagent === 'acid') { a += n; s -= n; } else { a -= n; s += n; } if (s <= 1e-6) return -Math.log((n - 2.5e-3 + 1e-6) / V) / Math.LN10; if (a <= 1e-6) return 14 + Math.log((n - 2.5e-3 + 1e-6) / V) / Math.LN10; return PKA + Math.log(s / a) / Math.LN10 + off; }
      if (!added) return 7.0 + off;
      return (reagent === 'acid' ? -Math.log(n / V) / Math.LN10 : 14 + Math.log(n / V) / Math.LN10) + off;
    }
    b.stageSize(640, 370); b.scene({ bench: 224 });
    b.draw(function (g) {
      var ph = pH(), lvl = part === 'ratio' ? 0.3 + vs / 120 : 0.55 + added / 120;
      /* stock bottles */
      [['ethanoic\nacid', 50], ['sodium\nethanoate', 150]].forEach(function (q) { var x = q[1]; A.shadow(g, x + 5, 326, 28, 5, .3); A.rect(g, x - 22, 256, 44, 64, 'rgba(200,228,255,.08)', C.glass, 6); A.rect(g, x - 20, 282, 40, 36, 'rgba(170,215,255,.28)', null, 4); A.rect(g, x - 11, 244, 22, 14, '#2a313b', 'rgba(255,255,255,.2)', 3); A.glint(g, x - 19, 260, 4, 56); A.label(g, q[0], x, 336, { align: 'center', size: 10.5 }); });
      /* dropping burette for Part 2 */
      A.stand(g, 250, 60, 272, 110, 56);
      A.burette(g, 300, 76, 150, { reading: Math.min(50, added * 3), liquid: reagent === 'acid' ? 'rgba(255,170,170,.3)' : 'rgba(170,215,255,.35)' });
      A.label(g, part === 'ratio' ? 'burette (not used in Part 1)' : reagent === 'acid' ? 'HCl, 0.100 mol dm⁻³' : 'NaOH, 0.100 mol dm⁻³', 322, 66, { size: 11, color: part === 'ratio' ? C.dim : C.ink });
      /* beaker and pH probe */
      A.beaker(g, 262, 246, 96, 84, { level: Math.min(0.92, lvl), liquid: 'rgba(170,215,255,.26)' });
      A.rect(g, 334, 196, 8, 118, A.metal(g, 334, 0, 342, 0), null, 3); A.ball(g, 338, 316, 5, '#c9d2d9');
      A.wire(g, [[338, 196], [352, 160], [430, 170], [470, 196]], '#20252b', 2.6, true);
      A.label(g, part === 'ratio' ? '25.0 cm³ acid + ' + vs + ' cm³ salt' : (liq === 'buffer' ? 'buffer' : 'distilled water') + ' + ' + added.toFixed(0) + ' cm³ ' + (reagent === 'acid' ? 'HCl' : 'NaOH'), 310, 346, { align: 'center', size: 11, color: C.ink });
      /* pH meter */
      A.shadow(g, 526, 262, 78, 7, .38); A.box3(g, 456, 186, 140, 68, { d: 10, color: '#2f3a44' }); A.rect(g, 466, 196, 120, 30, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 20px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ph.toFixed(2), 526, 211.5); g.restore();
      A.label(g, 'pH METER', 526, 240, { align: 'center', size: 9, color: '#c3ccd3' });
      A.label(g, part === 'ratio' ? 'Part 1: [salt] ÷ [acid] = ' + vs + ' ÷ 25 = ' + (vs / 25).toFixed(2) : 'Part 2: add 1.0 cm³ at a time and record the pH each time', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { cS.disable(part !== 'ratio'); cL.disable(part === 'ratio'); cR.disable(part === 'ratio'); addBtn.disabled = part === 'ratio'; newBtn.disabled = part === 'ratio'; }
    var recBtn = b.action('Record the pH', function () { var ph = Math.round(pH() * 100) / 100; if (part === 'ratio') b.record({ part: 'Part 1', vs: vs, pH: ph }); else b.record({ part: 'Part 2', liq: (liq === 'buffer' ? 'Buffer' : 'Water') + ' + ' + (reagent === 'acid' ? 'HCl' : 'NaOH'), vol: added, pH: ph }); off = b.noise(0.015); }, { gold: true, id: 'record' });
    var addBtn = b.action('Add 1.0 cm³ from the burette', function () { if (added >= 15) { b.note('That is enough for this run. Take a fresh beaker.', 'gold'); return; } added++; b.redraw(); }, { id: 'add' });
    var newBtn = b.action('Fresh beaker', function () { added = 0; off = b.noise(0.015); b.redraw(); }, { id: 'fresh' });
    b.hotspot({ x: 454, y: 172, w: 144, h: 86, tip: 'Touch the pH meter to record the pH', onTap: function () { recBtn.click(); } });
    b.hotspot({ x: 292, y: 74, w: 32, h: 156, tip: 'Touch the burette to add 1.0 cm³', onTap: function () { if (part === 'ratio') b.note('The burette is used in Part 2. In Part 1, change the volume of sodium ethanoate.'); else addBtn.click(); } });
    function lg(r) { return r.part === 'Part 1' ? Math.log(r.vs / 25) / Math.LN10 : NaN; }
    b.table({ columns: [
      { id: 'part', head: 'Part', text: true }, { id: 'vs', head: 'Salt solution / cm³', dp: 0 },
      { id: 'ratio', head: '[salt] ÷ [acid]', dp: 2, calc: function (r) { return r.part === 'Part 1' ? r.vs / 25 : NaN; } },
      { id: 'lg', head: 'lg([salt] ÷ [acid])', dp: 3, calc: lg },
      { id: 'liq', head: 'Part 2 mixture', text: true }, { id: 'vol', head: 'Volume added / cm³', dp: 0 }, { id: 'pH', head: 'pH', dp: 2 }
    ], empty: 'No readings yet. In Part 1, change the volume of sodium ethanoate and record the pH each time.' });
    b.graph({ title: 'Part 1: pH against lg([salt] ÷ [acid])', x: lg, y: 'pH', filter: function (r) { return r.part === 'Part 1'; }, xLabel: 'lg([salt] ÷ [acid])', yLabel: 'pH', fit: 'linear', zeroX: false, zeroY: false });
    b.graph({ title: 'Part 2: pH against volume of acid or alkali added', x: 'vol', y: 'pH', filter: function (r) { return r.part === 'Part 2'; }, xLabel: 'volume added / cm³', yLabel: 'pH', fit: 'smooth', series: 'liq', zeroY: false });
    function fit1() { return b.fit(lg, 'pH', { filter: function (r) { return r.part === 'Part 1'; } }); }
    b.conclusion(function (rows) {
      var f = fit1(), h = '';
      if (f) h = 'Part 1: your line has gradient <b>' + f.m.toFixed(2) + '</b> (theory: 1.00) and meets the pH axis at <b>' + f.c.toFixed(2) + '</b>. When [salt] = [acid], lg of the ratio is 0 and pH = pKa, so pKa = ' + f.c.toFixed(2) + ' and Ka = 10^(−pKa) = <b>' + (Math.pow(10, -f.c) * 1e5).toFixed(2) + ' × 10⁻⁵ mol dm⁻³</b>. The accepted value for ethanoic acid is 1.74 × 10⁻⁵ mol dm⁻³ (pKa 4.76).';
      else h = '<span class="muted">Part 1: record the pH for three or more different volumes of sodium ethanoate to find Ka.</span>';
      var by = {}; rows.forEach(function (r) { if (r.part !== 'Part 2') return; var q = by[r.liq] = by[r.liq] || { lo: null, hi: null }; if (q.lo == null || r.vol < q.lo.vol) q.lo = r; if (q.hi == null || r.vol > q.hi.vol) q.hi = r; });
      Object.keys(by).forEach(function (k) { var q = by[k]; if (q.hi.vol > q.lo.vol) h += '<br>Part 2, ' + k + ': the pH changed from ' + q.lo.pH.toFixed(2) + ' to ' + q.hi.pH.toFixed(2) + ' when ' + (q.hi.vol - q.lo.vol) + ' cm³ was added, a change of <b>' + Math.abs(q.hi.pH - q.lo.pH).toFixed(2) + '</b>.'; });
      return h;
    }, { hide: true, when: function () { return !!fit1(); } });
    b.work({ intro: 'Use your Part 1 graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'pka', q: 'pKa of ethanoic acid (the intercept of your line on the pH axis)', unit: '', dp: 2, tol: 0.01, abs: 0.05, need: 'Record the pH for three or more buffer mixtures in Part 1 first.', answer: function () { var f = fit1(); return f ? f.c : null; }, how: 'pH = pKa + lg([salt] ÷ [acid]). When the ratio is 1, lg(1) = 0, so the intercept is pKa.' },
      { id: 'ka', q: 'Ka of ethanoic acid from your pKa', unit: '× 10⁻⁵ mol dm⁻³', dp: 2, tol: 0.12, need: 'Record the pH for three or more buffer mixtures in Part 1 first.', answer: function () { var f = fit1(); return f ? Math.pow(10, -f.c) * 1e5 : null; }, how: 'Ka = 10^(−pKa).' },
      { id: 'pred', q: 'pH you would predict for a buffer with [salt] ÷ [acid] = 4.0, using your pKa', unit: '', dp: 2, tol: 0.01, abs: 0.06, need: 'Record the pH for three or more buffer mixtures in Part 1 first.', answer: function () { var f = fit1(); return f ? f.c + Math.log(4) / Math.LN10 : null; }, how: 'pH = pKa + lg(4.0) = pKa + 0.60.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The pH meter drifts and may not be accurately calibrated.', ok: 1, why: 'Every pH reading could be shifted by the same amount.' },
        { t: 'The pH depends on temperature.', ok: 1, why: 'Ka changes with temperature, so the solutions should all be at the same temperature.' },
        { t: 'Small volumes measured with a measuring cylinder give an uncertain ratio.', ok: 1, why: 'The ratio of salt to acid is then not the one calculated.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'Ethanoic acid is a weak acid.', ok: 0, why: 'A weak acid is needed to make a buffer.' },
        { t: 'Both solutions have the same concentration.', ok: 0, why: 'This is helpful: the ratio of concentrations equals the ratio of volumes.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Calibrate the pH meter with two standard buffers before use.', ok: 1, why: 'The readings are then accurate across the range.' },
        { t: 'Measure both solutions with burettes.', ok: 1, why: 'The ratio of volumes is known precisely.' },
        { t: 'Stir, wait for a steady reading, and rinse the probe between solutions.', ok: 1, why: 'The reading is for the whole solution and nothing is carried over.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use hydrochloric acid in place of ethanoic acid.', ok: 0, why: 'A strong acid and its salt do not form a buffer.' },
        { t: 'Use universal indicator paper for the pH.', ok: 0, why: 'It only gives the pH to the nearest whole number.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain, with equations, how this buffer resists a change in pH when a small amount of acid or alkali is added.', a: 'Added acid: CH₃COO⁻ + H⁺ → CH₃COOH. The ethanoate ions remove most of the added H⁺. Added alkali: CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O. The ethanoic acid removes the added OH⁻. In both cases the ratio [CH₃COO⁻] ÷ [CH₃COOH] changes only slightly, so the pH changes very little.', marks: 4 },
      { q: 'Calculate the pH of a buffer made from 20.0 cm³ of 0.100 mol dm⁻³ ethanoic acid and 30.0 cm³ of 0.100 mol dm⁻³ sodium ethanoate. (Ka = 1.74 × 10⁻⁵ mol dm⁻³)', a: 'pKa = −lg(1.74 × 10⁻⁵) = 4.76. [salt] ÷ [acid] = 30.0 ÷ 20.0 = 1.50. pH = 4.76 + lg 1.50 = 4.76 + 0.18 = 4.94.', marks: 3 },
      { q: 'Why does the buffer stop working if too much acid is added?', a: 'The added H⁺ uses up the ethanoate ions. Once almost all of them have been converted to ethanoic acid, there is nothing left to remove further H⁺, so the pH falls sharply. This is the buffer capacity.', marks: 2 }
    ]);
    b.onReset(function () { added = 0; off = b.noise(0.015); b.note(''); });
    sync();
  }
});
})();
