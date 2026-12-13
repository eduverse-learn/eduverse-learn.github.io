/* EduVerse lab: acid–base titration (the free Chemistry starter lab).
   The student fills the burette, pipettes the alkali, adds an indicator, runs acid in to the end point and reads the
   burette to 0.05 cm³. The concentration of the alkali is different in every session. The flask colour comes from the
   real pH of the mixture, so a wrong indicator for a weak acid gives no sharp end point.
   The burette, flask and table logic is shared with chem-redox.js and lives in chem-titrate-kit.js. */
(function () {
"use strict";
var L = window.EVLab;

var ACIDS = {
  hcl: { name: 'hydrochloric acid', f: 'HCl', c: 0.1, cs: '0.100', n: 1, weak: false, eq: 'HCl + NaOH → NaCl + H₂O, so 1 mol of acid reacts with 1 mol of alkali' },
  h2so4: { name: 'sulfuric acid', f: 'H₂SO₄', c: 0.05, cs: '0.0500', n: 2, weak: false, eq: 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O, so 1 mol of acid reacts with 2 mol of alkali' },
  eth: { name: 'ethanoic acid', f: 'CH₃COOH', c: 0.1, cs: '0.100', n: 1, weak: true, eq: 'CH₃COOH + NaOH → CH₃COONa + H₂O, so 1 mol of acid reacts with 1 mol of alkali' }
};
var YELLOW = [245, 200, 40, 0.82], ORANGE = [245, 128, 30, 0.86], RED = [226, 54, 62, 0.86], PINK = [240, 70, 160, 0.8], BLUE = [58, 122, 240, 0.8];
var WEAK = 'Ethanoic acid is a weak acid. With a strong alkali the equivalence point is at about pH 9, so the indicator must change colour above pH 7. Phenolphthalein (pH 8.2 to 10.0) and thymolphthalein (pH 9.3 to 10.5) are suitable. Methyl orange (pH 3.1 to 4.4) is not: it would change slowly, long after the equivalence point.';

var DEF = {
  id: 'chem-titration',
  title: 'Acid–base titration',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Find the concentration of a solution of sodium hydroxide by titrating it with hydrochloric acid of known concentration.', a: 'Find the concentration of a solution of sodium hydroxide by titration with a standard acid, choose a suitable indicator, and estimate the percentage uncertainty in the result.' },
  theory: { o: 'The acid neutralises the alkali: HCl + NaOH → NaCl + H₂O. Number of moles = concentration × volume in dm³. One mole of HCl reacts with one mole of NaOH, so at the end point the moles of acid run in from the burette equal the moles of alkali in the flask.', a: 'At the end point the acid has just neutralised the alkali, so n(NaOH) = n(HCl) or 2 × n(H₂SO₄), with n = c × V and V in dm³. The indicator must change colour in the steep part of the pH curve. Any common indicator suits a strong acid with a strong alkali. A weak acid with a strong alkali needs an indicator that changes above pH 7, such as phenolphthalein.' },
  apparatus: { o: ['50 cm³ burette, clamp stand and small funnel', '25.0 cm³ pipette and pipette filler', '250 cm³ conical flask', 'white tile', 'hydrochloric acid, 0.100 mol/dm³', 'sodium hydroxide solution of unknown concentration', 'indicator: methyl orange, thymolphthalein or phenolphthalein', 'wash bottle of distilled water'], a: ['50 cm³ burette, clamp stand and small funnel', '25.0 cm³ pipette and pipette filler', '250 cm³ conical flask', 'white tile', 'standard acid: hydrochloric acid 0.100 mol dm⁻³, sulfuric acid 0.0500 mol dm⁻³ or ethanoic acid 0.100 mol dm⁻³', 'sodium hydroxide solution of unknown concentration', 'indicator: methyl orange, phenolphthalein or thymolphthalein', 'wash bottle of distilled water'] },
  method: { o: [
    'Rinse the burette with a little of the acid, then fill it. The jet below the tap must be full and the funnel must be taken out.',
    'Use the pipette to put 25.0 cm³ of the sodium hydroxide into the conical flask. The flask stands on a white tile.',
    'Choose an indicator and add 3 drops.',
    'Record the initial burette reading to the nearest 0.05 cm³. Read the bottom of the meniscus at eye level.',
    'Rough titration: run in the acid 1 cm³ at a time, swirling, until the indicator changes colour. Record the final reading.',
    'Empty and rinse the flask. For an accurate titration, run the acid in quickly until about 2 cm³ before your rough titre, then add it one drop at a time. Stop at the first permanent colour change and record the final reading.',
    'Repeat until two accurate titres are within 0.10 cm³ of each other (concordant titres). Use their mean in the calculation.'
  ], a: [
    'Choose the acid. Rinse the burette with a little of it, then fill it. The jet below the tap must be full and the funnel must be taken out.',
    'Pipette 25.0 cm³ of the sodium hydroxide into the conical flask on the white tile.',
    'Choose an indicator that suits the acid and add 3 drops.',
    'Record the initial burette reading to the nearest 0.05 cm³. Read the bottom of the meniscus at eye level.',
    'Rough titration: run in the acid 1 cm³ at a time, swirling, until the indicator changes colour. Record the final reading.',
    'Empty and rinse the flask. For an accurate titration, run the acid in quickly until about 2 cm³ before your rough titre, then add it dropwise to the first permanent colour change.',
    'Repeat until two accurate titres are within 0.10 cm³ of each other. Use their mean, and work out the percentage uncertainty from the burette (±0.05 cm³ for each reading) and the pipette (±0.06 cm³).'
  ] },
  safety: { o: [
    'Wear eye protection. Dilute sodium hydroxide and dilute acid are irritants.',
    'Fill the burette below eye level, using a funnel. Take the funnel out before you titrate, or drops from it will change the reading.',
    'Read the bottom of the meniscus with your eye level with it, to avoid parallax error.',
    'Swirl the flask all the time and add the acid drop by drop near the end point.',
    'Use only a few drops of indicator, and use a pipette filler, never your mouth.'
  ], a: [
    'Wear eye protection. Dilute sodium hydroxide and the dilute acids are irritants.',
    'Fill the burette below eye level and remove the funnel before titrating.',
    'Record every burette reading to 0.05 cm³, with your eye level with the bottom of the meniscus.',
    'Swirl continuously and add the acid dropwise near the end point. Rinse the inside of the flask with a little distilled water if drops have splashed on to the sides.',
    'Use only 2 or 3 drops of indicator: indicators are themselves weak acids.'
  ] },
  mount: function (host, ctx) {
    var alive = true, bench = null, kit = null;
    host.innerHTML = '<div class="empty"><b>Setting up the lab…</b></div>';
    L.script('chem-titrate-kit').then(function () {
      if (!alive) return;
      bench = L.Bench(DEF, host, ctx); kit = setup(bench, host);
      DEF.reset = function () { if (bench) bench.reset(); };
      var tq = ctx.teacher && ctx.teacher.body && ctx.teacher.body.questions;
      if (tq && tq.length) bench.questions(tq.map(function (q) { return { q: 'Your teacher asks: ' + q.q, a: q.a }; }));
    }, function () { if (alive) host.innerHTML = '<div class="empty"><b>The lab could not be loaded</b><span>Check your internet connection and open the lab again.</span></div>'; });
    return function () { alive = false; DEF.reset = null; if (kit) kit.destroy(); if (bench) bench.destroy(); };
  }
};
L.add(DEF);

function setup(b, host) {
  var T = L.titrateTools, CLEAR = T.CLEAR, lvA = b.level === 'a', U = lvA ? 'mol dm⁻³' : 'mol/dm³', G = lvA ? 'g dm⁻³' : 'g/dm³', MR = lvA ? '40.0' : '40';
  var acidId = 'hcl', unk = 0, getAcid = null, getInd = null;
  function newUnknown() { unk = Math.round(b.rand(0.08, 0.13) * 10000) / 10000; }
  newUnknown();
  var INDS = {
    mo: { name: 'methyl orange', lo: 3.1, hi: 4.4, end: 0.8, land: RED, bottle: [240, 140, 40, 0.85],
      rgba: function (f) { return f >= 0.7 ? T.mix(ORANGE, YELLOW, (f - 0.7) / 0.2) : f >= 0.25 ? ORANGE : T.mix(RED, ORANGE, (f - 0.05) / 0.2); },
      word: function (f) { return f > 0.8 ? 'yellow' : f > 0.15 ? 'orange' : 'red'; },
      tip: 'Methyl orange is yellow in alkali and red in acid. The end point is the first permanent orange. If the solution turns red, too much acid has been added.' },
    tp: { name: 'thymolphthalein', lo: 9.3, hi: 10.5, end: 0.05, land: { clear: true }, bottle: [210, 225, 245, 0.3],
      rgba: function (f) { return T.mix(CLEAR, BLUE, (f - 0.05) / 0.75); },
      word: function (f) { return f <= 0.05 ? 'colourless' : f < 0.6 ? 'pale blue' : 'blue'; },
      tip: 'Thymolphthalein is blue in alkali and colourless in acid. The end point is when the blue colour just disappears.' },
    pp: { name: 'phenolphthalein', lo: 8.2, hi: 10, end: 0.05, land: { clear: true }, bottle: [210, 225, 245, 0.3],
      rgba: function (f) { return T.mix(CLEAR, PINK, (f - 0.05) / 0.6); },
      word: function (f) { return f <= 0.05 ? 'colourless' : f < 0.45 ? 'pale pink' : 'pink'; },
      tip: 'Phenolphthalein is pink in alkali and colourless in acid. The end point is when the pink colour just disappears.' }
  };
  function acid() { return ACIDS[acidId]; }
  function indTip(id) { return INDS[id].tip + (acid().weak && id === 'mo' ? ' <b>Methyl orange does not suit ethanoic acid</b>: it changes colour at pH 3.1 to 4.4, long after the equivalence point (about pH 9).' : ''); }

  /* pH of the flask after v cm³ of acid, from the charge balance [Na⁺] + [H⁺] = [OH⁻] + [anions] */
  function model(fl) {
    var a = acid(), ind = fl.steps.ind ? INDS[fl.ind] : null, nOH = unk * fl.pv / 1000, KW = 1e-14, KA = 1.74e-5, vEnd = Infinity, lo, hi, i, m;
    function pH(v) {
      var vt = (fl.pv + v) / 1000, na = nOH / vt, ca = a.c * v / 1000 / vt, s = a.weak ? 0 : a.n * ca, p0 = 0, p1 = 14, k, p, h;
      for (k = 0; k < 44; k++) { p = (p0 + p1) / 2; h = Math.pow(10, -p); if (na + h - KW / h - s - (a.weak ? ca * KA / (KA + h) : 0) > 0) p0 = p; else p1 = p; }
      return (p0 + p1) / 2;
    }
    function frac(v) { return Math.max(0, Math.min(1, (pH(v) - ind.lo) / (ind.hi - ind.lo))); }
    if (ind && frac(200) <= ind.end) { lo = 0; hi = 200; for (i = 0; i < 50; i++) { m = (lo + hi) / 2; if (frac(m) <= ind.end) hi = m; else lo = m; } vEnd = hi; }
    return {
      vEnd: vEnd,
      look: function (v) { if (!ind) return { rgba: CLEAR, name: 'colourless', reached: false }; var f = frac(v); return { rgba: ind.rgba(f), name: ind.word(f), reached: f <= ind.end }; },
      land: function (v) { return !ind || frac(v) <= ind.end ? null : ind.land; }
    };
  }

  var kit = L.titration(b, host, {
    controls: function (api) {
      if (lvA) getAcid = b.control({ id: 'acid', label: 'Acid in the burette', type: 'select', value: 'hcl', options: [['hcl', 'hydrochloric acid, 0.100 mol dm⁻³'], ['h2so4', 'sulfuric acid, 0.0500 mol dm⁻³'], ['eth', 'ethanoic acid, 0.100 mol dm⁻³ (weak acid)']], onChange: function (v) {
        acidId = v; api.emptyBurette();
        b.note('The burette must now be rinsed and filled with ' + acid().name + '.' + (acid().weak ? ' ' + WEAK : acid().n === 2 ? ' Sulfuric acid is dibasic: 1 mol neutralises 2 mol of sodium hydroxide.' : ''), 'gold');
      } });
      getInd = b.control({ id: 'ind', label: 'Indicator', type: 'select', value: 'mo', options: (lvA ? ['mo', 'pp', 'tp'] : ['mo', 'tp', 'pp']).map(function (k) { return [k, INDS[k].name]; }), onChange: function (v) { b.note(indTip(v), acid().weak && v === 'mo' ? 'bad' : 'gold'); } });
    },
    lock: function (st) { if (getAcid) getAcid.disable(st.running || st.busy); getInd.disable(st.busy || !!st.fl.steps.ind); },
    steps: [{ id: 'ind', label: 'Add 3 drops of indicator', tool: 'dropper', ms: 1000, vol: 0, need: 'Add the indicator first. Without it you cannot see the end point.',
      rgba: function () { var k = getInd(); return k === 'mo' ? [245, 150, 40, 0.95] : [220, 232, 250, 0.8]; },
      done: function (fl) { fl.ind = getInd(); },
      note: function (fl) { return '3 drops of ' + INDS[fl.ind].name + ' added. ' + indTip(fl.ind) + ' Now record the initial burette reading, then start running in the acid.'; } }],
    model: model,
    group: function () { return acidId; },
    groupName: function () { return lvA ? 'With ' + acid().name : ''; },
    rowExtra: function () { return { u: unk, a: acid().f }; },
    columns: lvA ? [{ id: 'a', head: 'Acid' }] : [],
    titrant: function () { return { label: acid().name + '\n' + acid().cs + ' ' + U, rgba: [150, 200, 255, 0.2], stream: 'rgba(200,228,255,.8)', dark: false }; },
    sample: function () { return { label: 'sodium hydroxide\n(unknown)', rgba: [150, 200, 255, 0.24] }; },
    bottle: function () { var k = getInd(); return { label: INDS[k].name + '\nindicator', rgba: INDS[k].bottle }; },
    flaskLines: function (fl) { return !fl.alk ? ['(empty)'] : ['25.0 cm³ of alkali'].concat(fl.steps.ind ? ['+ ' + INDS[fl.ind].name] : []); },
    hint: 'Read the bottom of the meniscus at eye level, to the nearest 0.05 cm³. The numbers on a burette increase downwards.',
    zoomNote: 'read the bottom of the meniscus',
    ranOut: function (fl, m) {
      if (acid().weak && fl.ind === 'mo') return 'The burette is empty and the methyl orange is still yellow. With a weak acid the pH falls only slowly after the equivalence point, so methyl orange (pH 3.1 to 4.4) gives no sharp end point. Empty the flask, refill the burette and use phenolphthalein or thymolphthalein.';
      return 'The acid has run below the 50.00 cm³ mark, so the final reading cannot be taken and this titration cannot be used. Empty the flask, refill the burette and start the titration again.';
    },
    result: function (r) {
      if (r.rough) return ['Rough titre recorded. It is only a guide and is not used in the mean. Empty and rinse the flask. In your accurate titrations, run the acid in quickly until about 2 cm³ before the rough titre, then add it one drop at a time.', 'gold'];
      if (r.ov > 0.10) return ['You overshot the end point by about ' + r.ov.toFixed(2) + ' cm³ (' + Math.round(r.ov / 0.05) + ' drops)' + (r.name === 'red' ? ': the solution is red, not orange' : '') + '. This titre is too large, so it is marked as not usable. Empty the flask and repeat, adding the acid one drop at a time near the end point.', 'bad'];
      return ['Good: you stopped within ' + (r.ov > 0.055 ? 'two drops' : 'one drop') + ' of the end point. Empty and rinse the flask, then repeat until two accurate titres agree within 0.10 cm³.', 'ok'];
    },
    text: {
      swirlLabel: 'Swirl the flask as the acid runs in',
      swirlOff: 'You have stopped swirling. The acid is not mixing in, so the colour in the flask no longer shows how close the end point is.',
      fillBtn: 'Rinse and fill the burette',
      pipBtn: 'Pipette 25.0 cm³ of alkali into the flask',
      start: 'Start by rinsing and filling the burette with the acid. Then pipette the alkali into the flask and add the indicator.',
      filled: 'The burette has been rinsed with the acid and filled. The jet below the tap is full and the funnel has been removed. Record the initial reading: it does not have to be 0.00.',
      pipetted: '25.0 cm³ of sodium hydroxide is in the flask. The pipette was rinsed with the alkali first, and the last drop was left in its tip. Now add the indicator.',
      needFill: 'Fill the burette before you take a reading.',
      needPip: 'Pipette 25.0 cm³ of the alkali into the flask first.',
      needInit: 'Record the initial burette reading before you open the tap.',
      washFirst: 'This flask cannot be used any more. Empty and rinse it, then start a new titration.',
      notEnough: function (est) { return est ? 'There is not enough acid left in the burette for another titration (your largest titre so far is ' + est.toFixed(2) + ' cm³). Refill the burette first.' : 'There is not much acid left in the burette. Refill it before you start a titration.'; },
      tapOpen: 'Close the tap and let the last drop fall before you take the reading.',
      nothingYet: 'No acid has been run into the flask yet, so there is no final reading to take.',
      unmixed: 'Swirl the flask and let the colour settle before you take the final reading.',
      notYet: function (name) { return 'The solution is still ' + name + '. The indicator has not changed colour, so the end point has not been reached and there is no final reading to take yet.'; },
      washed: 'Flask emptied and rinsed with distilled water. It does not need to be dry: a little water does not change the number of moles of alkali you pipette in.',
      abandoned: 'That titration was abandoned and its row removed. The flask has been emptied and rinsed with distilled water.',
      gone: 'The row for this titration was removed, so it cannot be finished. Empty and rinse the flask, then start the titration again.',
      empty: 'No readings yet. Fill the burette and record the initial reading to begin your rough titration.'
    },
    conclude: function (r) {
      var a = acid(), nA = a.c * r.mean / 1000, nB = nA * a.n, c = nB / 0.025, diff = (c - unk) / unk * 100, m = r.mean.toFixed(2), h;
      h = (lvA ? '<b>With ' + a.name + '.</b> ' : '') + 'Concordant titres: ' + r.list + ' cm³. Mean titre = <b>' + m + ' cm³</b>.<br>' +
        'Moles of ' + a.f + ' = ' + a.cs + ' × ' + m + ' ÷ 1000 = <b>' + T.sci(nA) + ' mol</b>.<br>' +
        a.eq + ': moles of NaOH in 25.0 cm³ = ' + (a.n === 2 ? '2 × ' + T.sci(nA) + ' = ' : '') + '<b>' + T.sci(nB) + ' mol</b>.<br>' +
        'Concentration of NaOH = ' + T.sci(nB) + ' ÷ (25.0 ÷ 1000) = <b>' + T.sf(c, 3) + ' ' + U + '</b>.<br>' +
        'M<sub>r</sub> of NaOH = ' + MR + ', so this is ' + T.sf(c, 3) + ' × ' + MR + ' = <b>' + T.sf(c * 40, 3) + ' ' + G + '</b>.<br>';
      if (lvA) {
        var pb = 2 * 0.05 / r.mean * 100, pp = 0.06 / 25 * 100;
        h += 'Percentage uncertainty: burette 2 × 0.05 ÷ ' + m + ' × 100 = ' + pb.toFixed(2) + '%; pipette 0.06 ÷ 25.0 × 100 = ' + pp.toFixed(2) + '%; total ' + (pb + pp).toFixed(2) + '%, so the concentration is ' + T.sf(c, 3) + ' ± ' + T.sf(c * (pb + pp) / 100, 1) + ' ' + U + '.<br>';
      }
      return h + 'The sodium hydroxide was made up as <b>' + unk.toFixed(4) + ' ' + U + '</b>. ' + (Math.abs(diff) < 0.05 ? 'Your value agrees with this.' : 'Your value is ' + Math.abs(diff).toFixed(1) + '% ' + (diff > 0 ? 'above' : 'below') + ' this.') + (Math.abs(diff) <= 1 ? ' A difference of less than 1% is a good result for a titration.' : ' A difference of more than 1% suggests an error in an end point or in a burette reading.');
    },
    questions: lvA ? [
      { q: 'A student records these titres: 23.90 cm³ (rough), 23.45 cm³, 23.70 cm³ and 23.50 cm³. Which titres should be used to find the mean, and what is the mean?', a: '23.45 cm³ and 23.50 cm³, because they are concordant (within 0.10 cm³ of each other). The rough titre and 23.70 cm³ are not used. Mean = (23.45 + 23.50) ÷ 2 = 23.48 cm³ (23.475, given to 2 decimal places).', marks: 2 },
      { q: 'Each burette reading has an uncertainty of ±0.05 cm³. Calculate the percentage uncertainty in a titre of 22.50 cm³, and suggest how it could be made smaller using the same burette.', a: 'A titre is the difference between two readings, so its uncertainty is 2 × 0.05 = 0.10 cm³. Percentage uncertainty = 0.10 ÷ 22.50 × 100 = 0.44%. Make the titre larger, for example by using a more dilute acid in the burette, so that 0.10 cm³ is a smaller fraction of it.', marks: 3 },
      { q: 'Explain why methyl orange is not a suitable indicator for titrating ethanoic acid with sodium hydroxide, and name a suitable indicator.', a: 'For a weak acid with a strong alkali the steep part of the pH curve is above pH 7 (roughly pH 7 to 11), and the equivalence point is at about pH 9. Methyl orange changes colour at pH 3.1 to 4.4, outside this range, so it changes gradually and at the wrong volume. Phenolphthalein (pH 8.2 to 10.0) changes within the steep part, so it is suitable.', marks: 3 },
      { q: 'State and explain the effect on the titre if the burette is rinsed with distilled water, but not with the acid, before it is filled.', a: 'Water left in the burette dilutes the acid, so its concentration is lower than the stated value. A larger volume is needed to neutralise the same amount of alkali, so the titre is too large and the calculated concentration of the alkali is too high.', marks: 2 }
    ] : [
      { q: 'Before the titration, the burette is rinsed with the acid but the conical flask is rinsed only with distilled water. Explain why.', a: 'Water left in the burette would dilute the acid, so more acid would be needed and the titre would be too large. Water left in the flask does not matter, because it does not change the number of moles of alkali added from the pipette. Rinsing the flask with the alkali would leave extra alkali in it.', marks: 3 },
      { q: 'Why is the flask placed on a white tile and swirled during the titration?', a: 'The white tile makes the colour change of the indicator easier to see. Swirling mixes the acid and alkali, so the colour seen is that of the whole solution and the end point is not missed.', marks: 2 },
      { q: 'A student gets titres of 24.60 cm³ (rough), 24.10 cm³ and 24.15 cm³. Which results should be used to work out the mean titre? Explain your answer.', a: '24.10 cm³ and 24.15 cm³, giving a mean of 24.13 cm³ (24.125). They are concordant: within 0.10 cm³ of each other. The rough titre is not used because the acid was added quickly, so the end point was probably overshot.', marks: 2 },
      { q: '25.0 cm³ of sodium hydroxide is neutralised by 20.00 cm³ of 0.100 mol/dm³ hydrochloric acid. Calculate the concentration of the sodium hydroxide in mol/dm³.', a: 'Moles of HCl = 0.100 × 20.00 ÷ 1000 = 0.00200 mol. HCl and NaOH react 1 : 1, so moles of NaOH = 0.00200 mol. Concentration = 0.00200 ÷ (25.0 ÷ 1000) = 0.0800 mol/dm³.', marks: 3 }
    ],
    restore: function (rows) {
      var last = rows[rows.length - 1];
      if (last && last.u > 0.05 && last.u < 0.2) unk = last.u;
      if (last && lvA && ACIDS[last.g] && getAcid) { acidId = last.g; getAcid.set(acidId); }
    },
    reset: function () { newUnknown(); }
  });
  b.evaluate({ parts: [
    { head: 'Tick the limitations an examiner would accept', options: [
      { t: 'It is hard to judge the exact point at which the colour changes.', ok: 1, why: 'One drop too many gives a titre that is too large.' },
      { t: 'Each burette reading is uncertain by ±0.05 cm³, so a titre is uncertain by ±0.10 cm³.', ok: 1, why: 'This is a larger percentage of a small titre.' },
      { t: 'The pipette and the volumetric flask have their own tolerances.', ok: 1, why: 'The volume delivered is not exactly 25.0 cm³.' },
      { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
      { t: 'The burette has a tap.', ok: 0, why: 'The tap is what lets the liquid be added drop by drop.' },
      { t: 'The flask was rinsed with distilled water.', ok: 0, why: 'Water in the flask does not change the number of moles in it.' }
    ] },
    { head: 'Tick the improvements an examiner would accept', options: [
      { t: 'Add the solution drop by drop near the end-point, swirling, over a white tile.', ok: 1, why: 'The colour change is seen at the right moment.' },
      { t: 'Repeat until two titres agree within 0.10 cm³ and use their mean.', ok: 1, why: 'Concordant titres show the result is reliable.' },
      { t: 'Use more dilute solution in the burette to give a larger titre.', ok: 1, why: 'The same ±0.10 cm³ is a smaller percentage of a larger titre.' },
      { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
      { t: 'Add extra indicator to make the colour stronger.', ok: 0, why: 'The indicator itself reacts, so too much changes the titre.' },
      { t: 'Include the rough titre in the mean.', ok: 0, why: 'The rough titre overshoots the end-point.' }
    ] }
  ] });
  return kit;
}
})();
