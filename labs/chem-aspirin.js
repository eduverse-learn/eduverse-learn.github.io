/* EduVerse lab: preparing and purifying aspirin (A Level organic synthesis).
   The student carries out the preparation step by step, chooses how long to heat and whether to recrystallise,
   then finds the percentage yield and tests the purity with a melting point. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-aspirin',
  title: 'Preparing aspirin',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Prepare aspirin from 2-hydroxybenzoic acid, purify it by recrystallisation, calculate the percentage yield and check its purity from its melting point.',
  theory: { a: '2-hydroxybenzoic acid (Mr 138.1) reacts with ethanoic anhydride, with a few drops of concentrated acid as catalyst, to form aspirin, 2-ethanoyloxybenzoic acid (Mr 180.2), and ethanoic acid. One mole of the acid gives one mole of aspirin. The crude product is purified by recrystallisation: it is dissolved in the minimum volume of hot solvent and cooled, so that pure aspirin crystallises and the impurities stay in solution. A pure substance melts sharply at its data-book melting point (aspirin: 136 °C). Impurities lower the melting point and make it melt over a range.' },
  apparatus: ['2-hydroxybenzoic acid', 'ethanoic anhydride and concentrated sulfuric acid', 'conical flask and water bath', 'ice bath', 'Büchner funnel, flask and pump for filtering under reduced pressure', 'ethanol and water for recrystallisation', 'balance reading to 0.01 g', 'melting point apparatus'],
  method: ['Weigh about 2.00 g of 2-hydroxybenzoic acid into a dry conical flask.', 'In a fume cupboard, add 4 cm³ of ethanoic anhydride and 5 drops of concentrated sulfuric acid. Swirl.', 'Warm the flask in a water bath at about 60 °C.', 'Add cold water to destroy the excess ethanoic anhydride, then cool in ice until crystals form.', 'Filter under reduced pressure and wash the crystals with a little ice-cold water.', 'Recrystallise: dissolve in the minimum volume of hot ethanol, add warm water, cool slowly, then filter again.', 'Dry the crystals, weigh them and measure the melting point.'],
  safety: ['Ethanoic anhydride and concentrated sulfuric acid are corrosive: use a fume cupboard, eye protection and gloves.', 'Ethanol is flammable: heat it with a water bath, never a flame.', 'Add the water slowly: the reaction with the excess anhydride gives out heat.', 'The product is not for consumption.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, STEPS = ['weigh', 'mix', 'heat', 'cool', 'filter', 'recryst', 'dry', 'mp'], step = 0, m0 = null, m1 = null, mp = null, heatMin = 10, didRec = false, busy = false, glow = 0, gen = 0;
    var cH = b.control({ id: 'heat', label: 'Time in the water bath', type: 'select', value: 10, options: [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes']], onChange: function (v) { heatMin = v; } });
    b.stageSize(640, 380); b.scene({ bench: 236 });
    var ST = { weigh: 72, mix: 196, heat: 196, cool: 316, filter: 432, recryst: 432, dry: 72, mp: 556 };
    function station(g, x, label, on) { if (on) { g.save(); g.shadowColor = C.gold; g.shadowBlur = 16; A.rect(g, x - 52, 196, 104, 150, 'rgba(240,180,41,.05)', C.gold, 10); g.restore(); } A.label(g, label, x, 362, { align: 'center', size: 11, color: on ? C.gold : C.dim }); }
    b.draw(function (g, t) {
      var cur = STEPS[Math.min(step, STEPS.length - 1)], crystals = step >= 4, pure = didRec && step >= 6;
      station(g, 72, 'balance', cur === 'weigh' || cur === 'dry'); station(g, 196, 'water bath, 60 °C', cur === 'mix' || cur === 'heat'); station(g, 316, 'ice bath', cur === 'cool'); station(g, 432, 'Büchner funnel', cur === 'filter' || cur === 'recryst'); station(g, 556, 'melting point', cur === 'mp');
      /* balance */
      A.shadow(g, 72, 338, 56, 6, .35); A.box3(g, 24, 290, 96, 40, { d: 7, color: '#2f3a44' }); A.rect(g, 31, 297, 82, 22, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 14px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((m1 != null ? m1 : step === 1 && m0 != null ? m0 : 0).toFixed(2) + ' g', 72, 308.5); g.restore();
      A.rect(g, 34, 276, 76, 5, A.metal(g, 0, 276, 0, 281), null, 2);
      if (step === 1 || m1 != null) { g.save(); g.fillStyle = '#f4f4ef'; g.beginPath(); g.moveTo(52, 275); g.quadraticCurveTo(72, 258, 92, 275); g.closePath(); g.fill(); g.restore(); }
      /* water bath with the flask */
      A.beaker(g, 150, 262, 92, 70, { level: 0.6, liquid: 'rgba(90,170,255,.3)' });
      if (step >= 1 && step <= 3) { A.flask(g, 168, 232, 56, 84, { level: 0.36, liquid: step >= 3 ? 'rgba(240,235,220,.4)' : 'rgba(235,230,200,.3)' }); if (busy && step === 3) A.bubbles(g, 176, 276, 40, 36, 8, t); }
      A.thermometer(g, 232, 206, 112, { t: 60, min: 0, max: 100 });
      /* ice bath */
      A.beaker(g, 270, 262, 92, 70, { level: 0.55, liquid: 'rgba(190,225,255,.22)' });
      [[284, 300], [306, 292], [330, 302], [296, 316], [322, 318], [344, 312]].forEach(function (q) { A.rect(g, q[0], q[1], 13, 11, 'rgba(225,240,255,.5)', 'rgba(255,255,255,.5)', 2); });
      if (step === 4) { A.flask(g, 288, 232, 56, 84, { level: 0.42, liquid: 'rgba(240,238,228,.5)' }); for (var i = 0; i < 9; i++) A.rect(g, 298 + (i * 7) % 34, 300 + (i * 5) % 10, 3, 3, '#ffffff'); }
      /* Büchner funnel and flask */
      A.flask(g, 400, 262, 64, 70, { level: step >= 5 ? 0.3 : 0, liquid: 'rgba(200,228,255,.2)' });
      g.save(); g.fillStyle = '#eceee8'; g.beginPath(); g.moveTo(402, 228); g.lineTo(462, 228); g.lineTo(446, 256); g.lineTo(418, 256); g.closePath(); g.fill(); g.fillStyle = A.grad(g, 402, 0, 462, 0, [[0, 'rgba(0,0,0,.2)'], [.3, 'rgba(255,255,255,.25)'], [1, 'rgba(0,0,0,.35)']]); g.fill(); g.restore(); A.rect(g, 428, 256, 8, 14, '#d5d8d2');
      if (step >= 5 && step <= 6) { g.save(); g.fillStyle = pure || didRec ? '#ffffff' : '#f3efe2'; g.beginPath(); g.ellipse(432, 229, 26, 5, 0, 0, 6.2832); g.fill(); g.restore(); }
      A.wire(g, [[464, 286], [486, 280], [492, 300]], '#8a6a45', 3, true); A.label(g, 'to pump', 470, 318, { size: 10 });
      /* melting point apparatus */
      A.shadow(g, 556, 338, 50, 6, .35); A.box3(g, 516, 252, 80, 78, { d: 8, color: '#3a444d' }); A.circle(g, 556, 290, 20, '#0d1117', 'rgba(255,255,255,.25)'); A.rect(g, 553, 274, 6, 30, 'rgba(200,228,255,.25)', C.glass, 2);
      if (step >= 7 || mp) A.rect(g, 554, 290, 4, 12, glow > 0.5 ? 'rgba(220,235,255,.7)' : '#ffffff');
      A.thermometer(g, 584, 196, 120, { t: mp && !busy ? mp.hi : 20 + 110 * glow, min: 0, max: 200 });
      A.label(g, cur === 'weigh' && m0 == null ? 'Step 1: weigh the 2-hydroxybenzoic acid.' : mp ? 'Finished: record the result.' : 'Step ' + (step + 1) + ' of 8. The gold box shows where you are working.', 320, 24, { align: 'center', size: 13, color: C.ink });
      if (m0 != null) A.label(g, 'acid: ' + m0.toFixed(2) + ' g' + (m1 != null ? '   product: ' + m1.toFixed(2) + ' g' : '') + (mp ? '   melts at ' + mp.lo + '–' + mp.hi + ' °C' : ''), 320, 44, { align: 'center', size: 12, color: C.gold });
    });
    function yieldFrac() { return (heatMin >= 15 ? 0.93 : heatMin >= 10 ? 0.85 : 0.68) * 0.9 * (didRec ? 0.82 : 1) * (1 + b.noise(0.012)); }
    function wait(ms, done) { var my = ++gen; busy = true; sync(); b.animate(true); b.tween(ms, function (k) { if (my === gen) glow = k; }, function () { if (my !== gen) return; busy = false; glow = 0; b.animate(false); done(); sync(); b.redraw(); }); }
    var LABELS = ['Weigh the 2-hydroxybenzoic acid', 'Add ethanoic anhydride and 5 drops of acid', 'Warm in the water bath', 'Add cold water and cool in ice', 'Filter under reduced pressure and wash', 'Recrystallise from hot ethanol and water', 'Dry and weigh the product', 'Measure the melting point'];
    var NOTES = ['Now add the ethanoic anhydride and the acid catalyst, in the fume cupboard.', 'Swirl, then warm the flask in the water bath for the time you chose.', 'The reaction is complete. Add cold water to destroy the excess anhydride and cool in ice.', 'White crystals of crude aspirin have formed. Filter them under reduced pressure.', 'Crude aspirin collected. Recrystallise it to purify it, or go straight on to dry and weigh it.', 'Recrystallised: pure crystals collected. Some product stays dissolved, so the yield is lower.', 'Dry product weighed. Measure its melting point to check the purity.', 'Melting point measured. Record the result.'];
    function doStep(i) {
      if (busy || i !== step || mp) return;
      if (i === 0) { m0 = Math.round((2.0 + b.noise(0.03)) * 100) / 100; step = 1; b.note(NOTES[0]); sync(); return; }
      if (i === 5) didRec = true;
      wait(i === 2 ? 2400 : 1400, function () {
        if (i === 6) m1 = Math.round(m0 / 138.1 * 180.2 * yieldFrac() * 100) / 100;
        if (i === 7) { mp = didRec ? { lo: 135, hi: 136 } : heatMin >= 10 ? { lo: 129, hi: 133 } : { lo: 124, hi: 131 }; }
        step = i + 1; b.note(NOTES[i], 'ok');
      });
    }
    var btns = LABELS.map(function (lab, i) { return b.action(lab, function () { doStep(i); }, { id: 'do-' + STEPS[i], gold: i === 0 }); });
    var skip = b.action('Skip the recrystallisation', function () { if (step === 5 && !busy) { step = 6; b.note('You skipped the recrystallisation. Dry and weigh the crude product.'); sync(); } }, { id: 'skip' });
    var rec = b.action('Record the result', function () { if (!mp) return; b.record({ m0: m0, heat: heatMin, rc: didRec ? 'yes' : 'no', m1: m1, mp: mp.lo + '–' + mp.hi, lo: mp.lo, hi: mp.hi }); again(); b.note('Recorded. Try again with a different heating time, or with and without recrystallising.', 'ok'); }, { id: 'record' });
    function again() { gen++; step = 0; m0 = null; m1 = null; mp = null; didRec = false; busy = false; glow = 0; sync(); b.redraw(); }
    function sync() { btns.forEach(function (bt, i) { bt.disabled = busy || i !== step || !!mp; bt.className = bt.className.replace(/ ?gold/g, '') + (i === step && !mp ? ' gold' : ''); }); skip.disabled = busy || step !== 5; rec.disabled = !mp || busy; cH.disable(step > 2); }
    b.hotspot({ rect: function () { var s = STEPS[Math.min(step, 7)]; return mp || busy ? null : { x: ST[s] - 50, y: 198, w: 100, h: 146 }; }, tip: 'Touch here for the next step', onTap: function () { doStep(step); } });
    function theo(r) { return r.m0 / 138.1 * 180.2; }
    b.table({ columns: [
      { id: 'm0', head: 'Mass of acid / g', dp: 2 }, { id: 'heat', head: 'Heating / min', dp: 0 }, { id: 'rc', head: 'Recrystallised', text: true },
      { id: 'th', head: 'Theoretical yield / g', dp: 2, calc: theo }, { id: 'm1', head: 'Mass of product / g', dp: 2 },
      { id: 'pc', head: 'Percentage yield / %', dp: 1, calc: function (r) { return r.m1 / theo(r) * 100; } }, { id: 'mp', head: 'Melting point / °C', text: true }
    ], empty: 'No results yet. Carry out the eight steps in order, then record the result.' });
    b.conclusion(function (rows) {
      var r = rows[rows.length - 1]; if (!r) return '<span class="muted">Complete one preparation and record it. Your yield and purity then appear here.</span>';
      var sharp = r.hi - r.lo <= 1 && r.hi >= 135;
      return 'Theoretical yield = ' + r.m0.toFixed(2) + ' ÷ 138.1 × 180.2 = <b>' + theo(r).toFixed(2) + ' g</b>. You obtained ' + r.m1.toFixed(2) + ' g, a percentage yield of <b>' + (r.m1 / theo(r) * 100).toFixed(1) + '%</b>. Your product melted at ' + r.mp + ' °C; pure aspirin melts sharply at 136 °C. ' + (sharp ? 'A sharp melting point at the data-book value shows the product is pure.' : 'It melts below 136 °C and over a range of several degrees, so it is impure. Recrystallising removes the impurities, at the cost of some yield.') + ' The yield is below 100% because the reaction does not go to completion, some product stays dissolved, and some is lost on the glassware and the filter paper.';
    }, { hide: true, when: function (rows) { return rows.length > 0; } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'th', q: 'Theoretical yield of aspirin (Mr of the acid = 138.1, Mr of aspirin = 180.2)', unit: 'g', dp: 2, tol: 0.02, need: 'Complete and record a preparation first.', answer: function (rows) { var r = rows[0]; return r ? theo(r) : null; }, how: 'Moles of acid = mass ÷ 138.1. One mole of acid gives one mole of aspirin, so mass = moles × 180.2.' },
      { id: 'pc', q: 'Percentage yield', unit: '%', dp: 1, tol: 0.03, need: 'Complete and record a preparation first.', answer: function (rows) { var r = rows[0]; return r ? r.m1 / theo(r) * 100 : null; }, how: 'Percentage yield = actual mass ÷ theoretical mass × 100.' },
      { id: 'range', q: 'Range of temperature over which your product melted', unit: '°C', dp: 0, tol: 0, abs: 0.5, need: 'Complete and record a preparation first.', answer: function (rows) { var r = rows[0]; return r ? r.hi - r.lo : null; }, how: 'Range = temperature at which it has all melted − temperature at which it starts to melt. A pure substance melts over 1 °C or less.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the reasons an examiner would accept for a yield below 100%', options: [
        { t: 'Some product stays dissolved in the solvent after recrystallisation.', ok: 1, why: 'Aspirin is slightly soluble even in the cold solvent.' },
        { t: 'Some product is left on the flask, the filter paper and the funnel.', ok: 1, why: 'These are transfer losses.' },
        { t: 'The reaction did not go to completion in the time allowed.', ok: 1, why: 'Some 2-hydroxybenzoic acid is left unreacted.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say where product was lost.' },
        { t: 'The product is a white solid.', ok: 0, why: 'Its appearance does not affect the yield.' },
        { t: 'Ethanoic anhydride was in excess.', ok: 0, why: 'An excess of the other reagent helps the acid to react fully.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use the minimum volume of hot solvent for recrystallisation.', ok: 1, why: 'Less product stays in solution when it cools.' },
        { t: 'Cool the solution in ice before filtering, and wash with ice-cold solvent.', ok: 1, why: 'Aspirin is least soluble when cold.' },
        { t: 'Heat for longer, with swirling.', ok: 1, why: 'More of the acid reacts.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a step in the method.' },
        { t: 'Wash the crystals with plenty of hot water.', ok: 0, why: 'Hot water dissolves the product.' },
        { t: 'Leave out the recrystallisation to raise the yield.', ok: 0, why: 'The product would be impure, so its mass would not all be aspirin.' }
      ] }
    ] });
    b.questions([
      { q: 'Describe how recrystallisation purifies a solid, and why the minimum volume of hot solvent is used.', a: 'The impure solid is dissolved in the minimum volume of hot solvent to make a saturated solution. On cooling, the solubility of the product falls and pure crystals form, while the impurities, present in small amounts, stay in solution. Using the minimum volume means as little product as possible is left dissolved, so the yield is higher.', marks: 3 },
      { q: 'A student uses 2.50 g of 2-hydroxybenzoic acid and obtains 2.28 g of aspirin. Calculate the percentage yield.', a: 'Moles of acid = 2.50 ÷ 138.1 = 0.0181 mol. Theoretical mass of aspirin = 0.0181 × 180.2 = 3.26 g. Percentage yield = 2.28 ÷ 3.26 × 100 = 69.9%.', marks: 3 },
      { q: 'A sample of aspirin melts between 128 °C and 133 °C. What does this show?', a: 'Pure aspirin melts sharply at 136 °C. This sample melts at a lower temperature and over a range of 5 °C, so it is impure: impurities lower the melting point and broaden the range.', marks: 2 }
    ]);
    b.onReset(function () { heatMin = 10; cH.set(10); again(); b.note(''); });
    sync();
  }
});
})();
