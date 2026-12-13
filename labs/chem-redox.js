/* EduVerse lab: redox titration of iron(II) with potassium manganate(VII) (A Level).
   The student pipettes the iron(II) solution, acidifies it with dilute sulfuric acid and titrates with 0.0200 mol dm⁻³
   KMnO₄ to the first permanent pale pink. The burette is read at the top of the meniscus because the solution is dark.
   Two samples: iron tablets (mass and percentage of iron) and hydrated ammonium iron(II) sulfate (the value of x).
   The burette, flask and table logic is shared with chem-titration.js and lives in chem-titrate-kit.js. */
(function () {
"use strict";
var L = window.EVLab;
var EQ = 'MnO₄⁻ + 8H⁺ + 5Fe²⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O';
var GREEN = [170, 225, 175, 0.2], STRAW = [235, 222, 150, 0.22], PALEPINK = [248, 150, 200, 0.5], PURPLE = [158, 56, 198, 0.86], BROWN = [140, 88, 44, 0.88];

var DEF = {
  id: 'chem-redox',
  title: 'Redox titration with manganate(VII)',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Titrate iron(II) ions with potassium manganate(VII), and use the result to find the mass and percentage of iron in iron tablets, or the value of x in hydrated ammonium iron(II) sulfate, (NH₄)₂Fe(SO₄)₂·xH₂O.',
  theory: 'In acid solution, ' + EQ + ', so moles of Fe²⁺ = 5 × moles of MnO₄⁻. Purple MnO₄⁻ is reduced to almost colourless Mn²⁺, so the first permanent pale pink colour shows that all the Fe²⁺ has been oxidised. The titration is self-indicating.',
  apparatus: ['50 cm³ burette, clamp stand and small funnel', '25.0 cm³ pipette and pipette filler', '250 cm³ conical flask and white tile', '25 cm³ measuring cylinder', 'potassium manganate(VII), 0.0200 mol dm⁻³', 'iron(II) solution made from iron tablets, or from hydrated ammonium iron(II) sulfate', 'dilute sulfuric acid, about 1 mol dm⁻³'],
  method: [
    'Choose the solution to analyse and note the data given for it: the mass used and the volume it was made up to.',
    'Rinse the burette with a little potassium manganate(VII), then fill it.',
    'Pipette 25.0 cm³ of the iron(II) solution into the conical flask on the white tile.',
    'Add about 20 cm³ of dilute sulfuric acid from a measuring cylinder. The acid is in excess, so this volume does not need to be exact.',
    'Record the initial burette reading to the nearest 0.05 cm³. Read the top of the meniscus: the solution is too dark for the bottom to be seen.',
    'Rough titration: run in the manganate(VII) 1 cm³ at a time, swirling. The purple colour disappears as it reacts. Stop when a pale pink colour stays, and record the final reading.',
    'Empty and rinse the flask. Repeat accurately, adding the manganate(VII) drop by drop near the end point, until two titres are within 0.10 cm³ of each other.'
  ],
  safety: [
    'Wear eye protection. Potassium manganate(VII) solution stains skin and clothing, and dilute sulfuric acid is an irritant.',
    'Read the top of the meniscus for both the initial and the final reading.',
    'The end point is the first pale pink that does not disappear on swirling. A deeper pink or purple means too much has been added.',
    'Titrate soon after pipetting: iron(II) ions are slowly oxidised to iron(III) by oxygen in the air.',
    'A brown colour in the flask means there is not enough acid. Start that titration again.'
  ],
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
  var T = L.titrateTools, CLEAR = T.CLEAR, U = 'mol dm⁻³', CM = 0.02, AR = 55.8, MR0 = 284.0, NTAB = 8;
  var sampleId = 'tab', getSample = null, info = null;
  /* hidden values for this session: iron in each tablet / mg, mass of the 8 tablets / g, mass of the salt / g */
  var tab = { fe: 65, mass: 2.96 }, fas = { mass: 9.2 };
  function newSamples() { tab = { fe: Math.round(b.rand(60, 70) * 10) / 10, mass: Math.round(NTAB * b.rand(0.355, 0.385) * 100) / 100 }; fas = { mass: Math.round(b.rand(8.6, 9.8) * 100) / 100 }; }
  newSamples();
  /* true concentration of Fe²⁺ in the solution in the beaker, mol dm⁻³ */
  function cFe() { return sampleId === 'tab' ? NTAB * tab.fe / 1000 / AR / 0.1 : fas.mass / (MR0 + 6 * 18) / 0.25; }
  function paintInfo() {
    if (!info) return;
    info.innerHTML = sampleId === 'tab'
      ? '<p style="margin:0;font-size:.88rem">' + NTAB + ' iron tablets with a total mass of <b>' + tab.mass.toFixed(2) + ' g</b> were crushed and dissolved in distilled water containing a little dilute sulfuric acid. The mixture was filtered and the solution was made up to <b>100.0 cm³</b> in a volumetric flask.</p><p class="small muted" style="margin:0">You titrate 25.0 cm³ portions. Find the mass of iron in one tablet and the percentage by mass of iron in the tablets. A<sub>r</sub> of Fe = 55.8.</p>'
      : '<p style="margin:0;font-size:.88rem"><b>' + fas.mass.toFixed(2) + ' g</b> of hydrated ammonium iron(II) sulfate, (NH₄)₂Fe(SO₄)₂·xH₂O, was dissolved in distilled water containing a little dilute sulfuric acid. The solution was made up to <b>250.0 cm³</b> in a volumetric flask.</p><p class="small muted" style="margin:0">You titrate 25.0 cm³ portions. Find the value of x. A<sub>r</sub>: H 1.0, N 14.0, O 16.0, S 32.1, Fe 55.8.</p>';
  }

  function model(fl) {
    var vEq = cFe() * fl.pv / 1000 / 5 / CM * 1000, acid = !!fl.steps.acid;
    return {
      vEnd: vEq + 0.004,
      look: function (v) {
        if (!acid && v > 2.5) return { rgba: T.mix(STRAW, BROWN, (v - 2.5) / 1.5), name: 'brown and cloudy', reached: false, spoil: v > 3.5 ? 'A brown precipitate has formed in the flask. There is not enough acid: without excess H⁺ ions, manganate(VII) is reduced to brown manganese(IV) oxide, MnO₂, and not to Mn²⁺. This titration cannot be used. Empty the flask and start again, adding dilute sulfuric acid before you titrate.' : null };
        var ex = v - vEq, k = Math.max(0, Math.min(1, v / vEq));
        if (ex <= 0.004) return { rgba: T.mix(GREEN, STRAW, k), name: k < 0.35 ? 'very pale green' : 'very pale yellow', reached: false };
        return { rgba: ex <= 0.06 ? T.mix(STRAW, PALEPINK, 0.6 + 0.4 * ex / 0.06) : T.mix(PALEPINK, PURPLE, (ex - 0.06) / 1.2), name: ex <= 0.13 ? 'pale pink' : ex <= 0.7 ? 'pink' : 'purple', reached: true };
      },
      land: function (v) { return v - vEq > 0.004 || (!acid && v > 2.5) ? null : PURPLE; }
    };
  }

  var kit = L.titration(b, host, {
    controls: function () {
      getSample = b.control({ id: 'sample', label: 'Solution to analyse', type: 'select', value: 'tab', options: [['tab', 'made from iron tablets'], ['fas', 'made from hydrated ammonium iron(II) sulfate']], onChange: function (v) { sampleId = v; paintInfo(); b.note('The beaker now holds the iron(II) solution made from ' + (v === 'tab' ? 'the iron tablets' : 'hydrated ammonium iron(II) sulfate') + '. Its details are shown above the results table.', 'gold'); } });
    },
    lock: function (st) { getSample.disable(st.busy || st.running || st.fl.alk); },
    before: function () { info = b.panel('The solution you are analysing'); paintInfo(); },
    steps: [{ id: 'acid', label: 'Add 20 cm³ of dilute sulfuric acid', tool: 'cyl', ms: 1100, vol: 20, need: null,
      rgba: function () { return [190, 220, 255, 0.45]; },
      note: 'About 20 cm³ of dilute sulfuric acid added from a measuring cylinder. It supplies the H⁺ ions for the reaction and is in excess, so the volume does not need to be exact. Now record the initial burette reading.' }],
    model: model,
    group: function () { return sampleId; },
    groupName: function () { return sampleId === 'tab' ? 'Iron tablets' : 'Hydrated salt'; },
    rowExtra: function () { return sampleId === 'tab' ? { s: 'tablets', u: tab.fe, m: tab.mass } : { s: 'salt', u: 6, m: fas.mass }; },
    columns: [{ id: 's', head: 'Sample' }],
    titrant: function () { return { label: 'potassium\nmanganate(VII)\n0.0200 ' + U, rgba: [150, 50, 190, 0.85], stream: 'rgba(176,84,216,.95)', dark: true }; },
    sample: function () { return { label: 'iron(II) solution\n(from the ' + (sampleId === 'tab' ? 'tablets' : 'salt') + ')', rgba: [170, 225, 175, 0.26] }; },
    bottle: function () { return { label: 'dilute\nsulfuric acid', rgba: [190, 220, 255, 0.22] }; },
    flaskLines: function (fl) { return !fl.alk ? ['(empty)'] : ['25.0 cm³ of iron(II)', 'solution'].concat(fl.steps.acid ? ['+ dilute H₂SO₄'] : []); },
    hint: 'The solution is too dark to see the bottom of the meniscus, so read the top of it, to the nearest 0.05 cm³. The numbers on a burette increase downwards.',
    zoomNote: 'read the top of the meniscus',
    ranOut: function () { return 'The manganate(VII) has run below the 50.00 cm³ mark, so the final reading cannot be taken and this titration cannot be used. Empty the flask, refill the burette and start the titration again.'; },
    result: function (r) {
      if (r.rough) return ['Rough titre recorded. It is only a guide and is not used in the mean. Empty and rinse the flask. In your accurate titrations, run the manganate(VII) in quickly until about 2 cm³ before the rough titre, then add it one drop at a time.', 'gold'];
      if (r.ov > 0.10) return ['You overshot the end point by about ' + r.ov.toFixed(2) + ' cm³ (' + Math.round(r.ov / 0.05) + ' drops): the solution is ' + r.name + ', not the first pale pink. This titre is too large, so it is marked as not usable. Empty the flask and repeat, adding the manganate(VII) one drop at a time near the end point.', 'bad'];
      return ['Good: the first permanent pale pink, within ' + (r.ov > 0.055 ? 'two drops' : 'one drop') + ' of the end point. Empty and rinse the flask, then repeat until two accurate titres agree within 0.10 cm³.', 'ok'];
    },
    text: {
      swirlLabel: 'Swirl the flask as the manganate(VII) runs in',
      swirlOff: 'You have stopped swirling. The manganate(VII) is not mixing in, so the colour in the flask no longer shows how close the end point is.',
      fillBtn: 'Rinse and fill the burette',
      pipBtn: 'Pipette 25.0 cm³ of iron(II) solution into the flask',
      start: 'Start by rinsing and filling the burette with potassium manganate(VII). Then pipette the iron(II) solution into the flask and acidify it.',
      filled: 'The burette has been rinsed with potassium manganate(VII) and filled. The jet below the tap is full and the funnel has been removed. The solution is too dark to see the bottom of the meniscus, so read the top of it for every reading.',
      pipetted: '25.0 cm³ of the iron(II) solution is in the flask. Now add dilute sulfuric acid so that there is an excess of H⁺ ions.',
      needFill: 'Fill the burette before you take a reading.',
      needPip: 'Pipette 25.0 cm³ of the iron(II) solution into the flask first.',
      needInit: 'Record the initial burette reading before you open the tap.',
      washFirst: 'This flask cannot be used any more. Empty and rinse it, then start a new titration.',
      notEnough: function (est) { return est ? 'There is not enough manganate(VII) left in the burette for another titration (your largest titre so far is ' + est.toFixed(2) + ' cm³). Refill the burette first.' : 'There is not much manganate(VII) left in the burette. Refill it before you start a titration.'; },
      tapOpen: 'Close the tap and let the last drop fall before you take the reading.',
      nothingYet: 'No manganate(VII) has been run into the flask yet, so there is no final reading to take.',
      unmixed: 'Swirl the flask and let the colour settle before you take the final reading.',
      notYet: function (name) { return 'The solution is still ' + name + '. The end point is the first pale pink colour that stays after swirling, so there is no final reading to take yet.'; },
      washed: 'Flask emptied and rinsed with distilled water. It does not need to be dry: a little water does not change the number of moles of iron(II) you pipette in.',
      abandoned: 'That titration was abandoned and its row removed. The flask has been emptied and rinsed with distilled water.',
      gone: 'The row for this titration was removed, so it cannot be finished. Empty and rinse the flask, then start the titration again.',
      empty: 'No readings yet. Fill the burette and record the initial reading to begin your rough titration.'
    },
    conclude: function (r) {
      var m = r.mean.toFixed(2), n1 = CM * r.mean / 1000, n25 = 5 * n1, pb = 2 * 0.05 / r.mean * 100, h, d;
      h = '<b>' + (sampleId === 'tab' ? 'Iron tablets' : 'Hydrated salt') + '.</b> Concordant titres: ' + r.list + ' cm³. Mean titre = <b>' + m + ' cm³</b>.<br>' +
        'Moles of MnO₄⁻ = 0.0200 × ' + m + ' ÷ 1000 = <b>' + T.sci(n1) + ' mol</b>.<br>' +
        EQ + ', so moles of Fe²⁺ in 25.0 cm³ = 5 × ' + T.sci(n1) + ' = <b>' + T.sci(n25) + ' mol</b>.<br>';
      if (sampleId === 'tab') {
        var nT = n25 * 4, mFe = nT * AR, per = mFe / NTAB * 1000, pct = mFe / tab.mass * 100, truePct = NTAB * tab.fe / 1000 / tab.mass * 100;
        d = (per - tab.fe) / tab.fe * 100;
        h += 'Moles of Fe²⁺ in 100.0 cm³ = ' + T.sci(n25) + ' × 100.0 ÷ 25.0 = ' + T.sci(nT) + ' mol.<br>' +
          'Mass of iron = ' + T.sci(nT) + ' × 55.8 = ' + T.sf(mFe, 3) + ' g in ' + NTAB + ' tablets, which is <b>' + T.sf(per, 3) + ' mg in one tablet</b>.<br>' +
          'Percentage of iron by mass = ' + T.sf(mFe, 3) + ' ÷ ' + tab.mass.toFixed(2) + ' × 100 = <b>' + T.sf(pct, 3) + '%</b>.<br>' +
          'Percentage uncertainty in the titre = 2 × 0.05 ÷ ' + m + ' × 100 = ' + pb.toFixed(2) + '%.<br>' +
          'These tablets were made with <b>' + tab.fe.toFixed(1) + ' mg</b> of iron in each (' + T.sf(truePct, 3) + '% by mass). ' + (Math.abs(d) < 0.05 ? 'Your value agrees with this.' : 'Your value is ' + Math.abs(d).toFixed(1) + '% ' + (d > 0 ? 'above' : 'below') + ' this.') + (Math.abs(d) <= 1 ? ' A difference of less than 1% is a good result for a titration.' : ' A difference of more than 1% suggests an error in an end point or in a burette reading.');
      } else {
        var nS = n25 * 10, mr = fas.mass / nS, x = (mr - MR0) / 18;
        h += 'Moles of Fe²⁺ in 250.0 cm³ = ' + T.sci(n25) + ' × 250.0 ÷ 25.0 = ' + T.sci(nS) + ' mol. One mole of the salt contains one mole of Fe²⁺, so this is also the moles of the salt.<br>' +
          'M<sub>r</sub> of the hydrated salt = ' + fas.mass.toFixed(2) + ' ÷ ' + T.sci(nS) + ' = ' + mr.toFixed(1) + '.<br>' +
          'M<sub>r</sub> of (NH₄)₂Fe(SO₄)₂ = 284.0 and M<sub>r</sub> of H₂O = 18.0, so 18.0x = ' + mr.toFixed(1) + ' − 284.0 and x = ' + x.toFixed(2) + ', which is <b>x = ' + Math.round(x) + '</b> to the nearest whole number.<br>' +
          'Percentage uncertainty in the titre = 2 × 0.05 ÷ ' + m + ' × 100 = ' + pb.toFixed(2) + '%.<br>' +
          'The accepted formula is (NH₄)₂Fe(SO₄)₂·6H₂O, so x = 6. ' + (Math.round(x) === 6 ? 'Your result agrees with this.' : 'Your result does not agree: check your end points and your burette readings.');
      }
      return h;
    },
    questions: [
      { q: 'Explain why dilute sulfuric acid, and not hydrochloric acid, is used to acidify the iron(II) solution.', a: 'Manganate(VII) ions are a strong enough oxidising agent to oxidise chloride ions to chlorine. Some MnO₄⁻ would be used up in this reaction, so the titre would be too large. Sulfate ions are not oxidised by MnO₄⁻, and dilute sulfuric acid does not oxidise Fe²⁺.', marks: 2 },
      { q: 'Explain why no indicator is added in this titration.', a: 'Manganate(VII) ions are purple and are reduced to Mn²⁺ ions, which are almost colourless. While Fe²⁺ remains, each portion of MnO₄⁻ is decolourised. The first drop in excess is not reduced and leaves a permanent pale pink colour, so the titration is self-indicating.', marks: 2 },
      { q: 'Why are the burette readings taken from the top of the meniscus? Explain why this does not make the titre inaccurate.', a: 'Potassium manganate(VII) solution is so dark that the bottom of the meniscus cannot be seen clearly. The titre is the difference between two readings. If both are taken at the top of the meniscus, the same small offset is in each reading and cancels out.', marks: 2 },
      { q: '25.0 cm³ of a solution of iron(II) ions needs 22.40 cm³ of 0.0200 mol dm⁻³ potassium manganate(VII) to reach the end point. Calculate the concentration of Fe²⁺ in the solution.', a: 'Moles of MnO₄⁻ = 0.0200 × 22.40 ÷ 1000 = 4.48 × 10⁻⁴ mol. Moles of Fe²⁺ = 5 × 4.48 × 10⁻⁴ = 2.24 × 10⁻³ mol. Concentration = 2.24 × 10⁻³ ÷ (25.0 ÷ 1000) = 0.0896 mol dm⁻³.', marks: 3 }
    ],
    restore: function (rows) {
      rows.forEach(function (r) {
        if (r.g === 'tab' && r.u >= 50 && r.u <= 80 && r.m > 2 && r.m < 4) tab = { fe: r.u, mass: r.m };
        if (r.g === 'fas' && r.m > 7 && r.m < 11) fas = { mass: r.m };
      });
      var last = rows[rows.length - 1];
      if (last && (last.g === 'tab' || last.g === 'fas')) { sampleId = last.g; getSample.set(sampleId); }
      paintInfo();
    },
    reset: function () { newSamples(); paintInfo(); }
  });
  b.evaluate({ parts: [
    { head: 'Tick the limitations an examiner would accept', options: [
      { t: 'It is hard to see the first permanent pale pink colour.', ok: 1, why: 'One drop too many gives a titre that is too large.' },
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
