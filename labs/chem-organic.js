/* EduVerse lab: organic functional group tests (A Level). The student is given an unknown liquid from a bank of twelve,
   chooses test-tube reactions, writes an inference for each observation, then names the functional group and picks the
   compound from a shortlist. Every observation is one the Cambridge 9701 syllabus asks for. Tests whose result is not
   defined by the syllabus for a class of compound are not offered for that class (see locked()).
   All state is worked out from the table rows, so the lab continues correctly after it is re-opened. */
(function () {
"use strict";
var L = window.EVLab;

/* colours as [r, g, b, alpha] so that they can be blended during a test */
var CLEAR = [200, 228, 255, 0.16], ORANGE = [240, 150, 40, 0.8], GREEN = [70, 175, 110, 0.8], PURPLE = [165, 70, 205, 0.8],
  DNPH = [245, 165, 50, 0.7], BLUE = [70, 120, 255, 0.75], IODINE = [225, 190, 95, 0.42], BROMINE = [238, 160, 50, 0.72];
function css(c) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (+c[3]).toFixed(3) + ')'; }
function mix(a, b, k) { k = Math.max(0, Math.min(1, k)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; }

/* the bank. cls: functional group. me: 1 if the compound has a CH3CO- group, or is an alcohol with a CH3CH(OH)- group.
   list: the shortlist shown to the student. Every compound in a shortlist gives a different set of results. */
var BANK = [
  { name: 'cyclohexene', f: 'C₆H₁₀', cls: 'alkene', me: 0, list: ['cyclohexene', 'propan-1-ol', '2-methylpropan-2-ol', 'pentan-3-one', '1-bromobutane'] },
  { name: 'ethanol', f: 'CH₃CH₂OH', cls: 'alc12', me: 1, list: ['ethanol', 'propan-1-ol', '2-methylpropan-2-ol', 'ethanal', 'ethanoic acid'] },
  { name: 'propan-1-ol', f: 'CH₃CH₂CH₂OH', cls: 'alc12', me: 0, list: ['propan-1-ol', 'propan-2-ol', '2-methylpropan-2-ol', 'propanal', 'propanone'] },
  { name: 'propan-2-ol', f: 'CH₃CH(OH)CH₃', cls: 'alc12', me: 1, list: ['propan-1-ol', 'propan-2-ol', '2-methylpropan-2-ol', 'propanal', 'propanone'] },
  { name: '2-methylpropan-2-ol', f: '(CH₃)₃COH', cls: 'alc3', me: 0, list: ['propan-1-ol', 'propan-2-ol', '2-methylpropan-2-ol', 'butanone', '1-bromobutane'] },
  { name: 'ethanal', f: 'CH₃CHO', cls: 'ald', me: 1, list: ['ethanol', 'ethanal', 'propanal', 'propanone', 'ethanoic acid'] },
  { name: 'propanal', f: 'CH₃CH₂CHO', cls: 'ald', me: 0, list: ['propan-1-ol', 'ethanal', 'propanal', 'propanone', 'pentan-3-one'] },
  { name: 'propanone', f: 'CH₃COCH₃', cls: 'ket', me: 1, list: ['propan-2-ol', 'ethanal', 'propanal', 'propanone', 'pentan-3-one'] },
  { name: 'butanone', f: 'CH₃COCH₂CH₃', cls: 'ket', me: 1, list: ['2-methylpropan-2-ol', 'ethanal', 'propanal', 'butanone', 'pentan-3-one'] },
  { name: 'pentan-3-one', f: 'CH₃CH₂COCH₂CH₃', cls: 'ket', me: 0, list: ['cyclohexene', 'propanal', 'propanone', 'butanone', 'pentan-3-one'] },
  { name: 'ethanoic acid', f: 'CH₃COOH', cls: 'acid', me: 0, list: ['ethanol', 'ethanal', 'propanone', 'ethanoic acid', '1-bromobutane'] },
  { name: '1-bromobutane', f: 'CH₃CH₂CH₂CH₂Br', cls: 'halo', me: 0, list: ['cyclohexene', 'propan-1-ol', '2-methylpropan-2-ol', 'butanone', '1-bromobutane'] }
];
var GROUPS = [['alkene', 'alkene (C=C)'], ['alc12', 'primary or secondary alcohol'], ['alc3', 'tertiary alcohol'], ['ald', 'aldehyde'], ['ket', 'ketone'], ['acid', 'carboxylic acid'], ['halo', 'halogenoalkane (bromoalkane)']];
var GROUP = {}; GROUPS.forEach(function (p) { GROUP[p[0]] = p[1]; });
function idx(name) { for (var i = 0; i < BANK.length; i++) if (BANK[i].name === name) return i; return -1; }

/* the tests. need: 'carbonyl' = offered only after 2,4-DNPH has given a precipitate; 'other' = only after it has given none */
var TESTS = [
  { id: 'dnph', name: '2,4-dinitrophenylhydrazine (2,4-DNPH)', short: '2,4-DNPH', bottle: '2,4-DNPH', reagent: DNPH,
    how: 'A few drops of the unknown are added to 2,4-DNPH reagent and the tube is shaken.',
    pos: { obs: 'A yellow-orange precipitate forms.', tag: 'yellow-orange precipitate', liquid: [245, 180, 80, 0.4], ppt: [245, 160, 40] },
    neg: { obs: 'No precipitate forms. The mixture stays a clear orange solution.', tag: 'no precipitate', liquid: DNPH },
    say: { pos: 'gives a yellow-orange precipitate with 2,4-DNPH', neg: 'gives no precipitate with 2,4-DNPH' } },
  { id: 'tol', name: 'Tollens’ reagent, warmed', short: 'Tollens’', bottle: 'Tollens’ reagent', reagent: CLEAR, warm: true, need: 'carbonyl',
    how: 'The unknown is added to freshly made Tollens’ reagent and the tube is warmed in a beaker of hot water.',
    pos: { obs: 'A silver mirror forms on the inside of the test-tube.', tag: 'silver mirror', liquid: [170, 175, 185, 0.22], mirror: true },
    neg: { obs: 'No silver mirror forms. The mixture stays colourless.', tag: 'no silver mirror', liquid: CLEAR },
    say: { pos: 'gives a silver mirror with Tollens’ reagent', neg: 'gives no silver mirror with Tollens’ reagent' } },
  { id: 'feh', name: 'Fehling’s solution, warmed', short: 'Fehling’s', bottle: 'Fehling’s solution', reagent: BLUE, warm: true, need: 'carbonyl',
    how: 'The unknown is added to Fehling’s solution and the tube is warmed in a beaker of hot water.',
    pos: { obs: 'A brick-red precipitate forms from the blue solution.', tag: 'brick-red precipitate', liquid: [95, 125, 215, 0.4], ppt: [186, 74, 48] },
    neg: { obs: 'No change. The solution stays blue.', tag: 'stays blue', liquid: BLUE },
    say: { pos: 'gives a brick-red precipitate with Fehling’s solution', neg: 'gives no change with Fehling’s solution' } },
  { id: 'cr', name: 'Acidified potassium dichromate(VI), warmed', short: 'K₂Cr₂O₇/H⁺', bottle: 'K₂Cr₂O₇(aq) + H₂SO₄(aq)', reagent: ORANGE, warm: true,
    how: 'Acidified potassium dichromate(VI) is added to the unknown and the tube is warmed in a beaker of hot water.',
    pos: { obs: 'The colour of the mixture changes from orange to green.', tag: 'orange to green', liquid: GREEN },
    neg: { obs: 'No change. The mixture stays orange.', tag: 'stays orange', liquid: ORANGE },
    say: { pos: 'turns acidified potassium dichromate(VI) from orange to green', neg: 'gives no change with acidified potassium dichromate(VI)' } },
  { id: 'mn', name: 'Acidified potassium manganate(VII), warmed', short: 'KMnO₄/H⁺', bottle: 'KMnO₄(aq) + H₂SO₄(aq)', reagent: PURPLE, warm: true,
    how: 'A few drops of acidified potassium manganate(VII) are added to the unknown and the tube is warmed in a beaker of hot water.',
    pos: { obs: 'The purple colour disappears. The mixture changes from purple to colourless.', tag: 'purple to colourless', liquid: CLEAR },
    neg: { obs: 'No change. The mixture stays purple.', tag: 'stays purple', liquid: PURPLE },
    say: { pos: 'decolourises acidified potassium manganate(VII)', neg: 'gives no change with acidified potassium manganate(VII)' } },
  { id: 'iod', name: 'Alkaline aqueous iodine, warmed', short: 'I₂/NaOH', bottle: 'I₂(aq) + NaOH(aq)', reagent: IODINE, warm: true,
    how: 'Aqueous iodine and then aqueous sodium hydroxide are added to the unknown and the tube is warmed in a beaker of hot water.',
    pos: { obs: 'A yellow precipitate forms.', tag: 'yellow precipitate', liquid: [230, 226, 180, 0.2], ppt: [243, 228, 105] },
    neg: { obs: 'No precipitate forms.', tag: 'no precipitate', liquid: [228, 205, 125, 0.28] },
    say: { pos: 'gives a yellow precipitate with alkaline aqueous iodine', neg: 'gives no precipitate with alkaline aqueous iodine' } },
  { id: 'carb', name: 'Aqueous sodium carbonate', short: 'Na₂CO₃', bottle: 'Na₂CO₃(aq)', reagent: CLEAR,
    how: 'Aqueous sodium carbonate is added to the unknown.',
    pos: { obs: 'Effervescence: bubbles of a colourless gas form. The gas gives a white precipitate with limewater.', tag: 'effervescence', liquid: CLEAR, gas: 'carb' },
    neg: { obs: 'No effervescence.', tag: 'no effervescence', liquid: CLEAR },
    say: { pos: 'gives effervescence with aqueous sodium carbonate', neg: 'gives no effervescence with aqueous sodium carbonate' } },
  { id: 'br', name: 'Bromine water', short: 'Br₂(aq)', bottle: 'Br₂(aq)', reagent: BROMINE, need: 'other',
    how: 'Bromine water is added to the unknown a few drops at a time and the tube is shaken.',
    pos: { obs: 'The bromine water is decolourised. The colour changes from orange to colourless.', tag: 'orange to colourless', liquid: CLEAR },
    neg: { obs: 'The bromine water is not decolourised. The orange colour remains.', tag: 'stays orange', liquid: BROMINE },
    say: { pos: 'decolourises bromine water', neg: 'does not decolourise bromine water' } },
  { id: 'na', name: 'Sodium metal on a dry sample', short: 'Na', bottle: 'sodium, stored under oil', reagent: CLEAR, need: 'other', solid: true,
    how: 'A very small piece of sodium is added to a dry sample of the unknown in a dry test-tube.',
    pos: { obs: 'Effervescence: bubbles of a colourless gas form and the sodium gets smaller. The gas pops with a lighted splint.', tag: 'effervescence', liquid: CLEAR, gas: 'na' },
    neg: { obs: 'No effervescence.', tag: 'no effervescence', liquid: CLEAR },
    say: { pos: 'gives effervescence with sodium', neg: 'gives no effervescence with sodium' } },
  { id: 'ag', name: 'Aqueous silver nitrate in ethanol, warmed', short: 'AgNO₃', bottle: 'AgNO₃(aq) in ethanol', reagent: CLEAR, warm: true, need: 'other',
    how: 'The unknown is added to aqueous silver nitrate in ethanol and the tube is warmed in a beaker of hot water for a few minutes.',
    pos: { obs: 'A cream precipitate forms slowly.', tag: 'cream precipitate', liquid: CLEAR, ppt: [238, 228, 190] },
    neg: { obs: 'No precipitate forms.', tag: 'no precipitate', liquid: CLEAR },
    say: { pos: 'gives a cream precipitate with aqueous silver nitrate in ethanol', neg: 'gives no precipitate with aqueous silver nitrate in ethanol' } }
];
var TEST = {}; TESTS.forEach(function (t) { TEST[t.id] = t; });

/* does compound X give the positive result in this test? */
function positive(id, X) {
  var c = X.cls;
  switch (id) {
    case 'dnph': return c === 'ald' || c === 'ket';
    case 'tol': case 'feh': return c === 'ald';
    case 'cr': return c === 'alc12' || c === 'ald';
    case 'mn': return c === 'alkene' || c === 'alc12' || c === 'ald';
    case 'iod': return !!X.me;
    case 'carb': return c === 'acid';
    case 'br': return c === 'alkene';
    case 'na': return c === 'alc12' || c === 'alc3' || c === 'acid';
    case 'ag': return c === 'halo';
  }
  return false;
}
function carbonyl(X) { return X.cls === 'ald' || X.cls === 'ket'; }
/* the tests that can be used on X in this lab */
function usable(X) { return TESTS.filter(function (t) { return !t.need || (t.need === 'carbonyl') === carbonyl(X); }).map(function (t) { return t.id; }); }

/* the tests that prove each functional group, in the order of the flow chart: [test id, what the result shows] */
function proof(X) {
  var no = ['dnph', 'it is not an aldehyde or a ketone'], yes = ['dnph', 'it is a carbonyl compound: an aldehyde or a ketone'], acid = ['carb', 'it is not a carboxylic acid'], oh = ['na', 'it has an –OH group. The gas is hydrogen'];
  switch (X.cls) {
    case 'alkene': return [no, ['br', 'it has a C=C double bond: it is an alkene']];
    case 'acid': return [['carb', 'it is a carboxylic acid. The gas is carbon dioxide']];
    case 'halo': return [no, ['ag', 'it is a bromoalkane. The precipitate is silver bromide']];
    case 'alc3': return [no, acid, oh, ['cr', 'the alcohol is not oxidised: it is a tertiary alcohol']];
    case 'alc12': return [no, acid, oh, ['cr', 'the alcohol is oxidised: it is a primary or a secondary alcohol'], ['iod', X.me ? 'it has a CH₃CH(OH)– group. The precipitate is tri-iodomethane, CHI₃' : 'it has no CH₃CH(OH)– group']];
    case 'ald': return [yes, ['tol', 'it is an aldehyde, which is easily oxidised'], ['iod', X.me ? 'it has a CH₃CO– group. The precipitate is tri-iodomethane, CHI₃' : 'it has no CH₃CO– group']];
    default: return [yes, ['tol', 'it is a ketone, which is not oxidised'], ['iod', X.me ? 'it has a CH₃CO– group. The precipitate is tri-iodomethane, CHI₃' : 'it has no CH₃CO– group']];
  }
}

L.add({
  id: 'chem-organic',
  title: 'Organic functional group tests',
  papers: 'Papers 2 and 4: organic analysis',
  aim: 'Use test-tube reactions to find the functional group in an unknown organic liquid, then identify the compound from a shortlist.',
  theory: 'Each functional group has its own characteristic reactions. 2,4-DNPH gives a precipitate with a carbonyl compound (an aldehyde or a ketone). Tollens’ reagent and Fehling’s solution oxidise an aldehyde but not a ketone. Acidified K<sub>2</sub>Cr<sub>2</sub>O<sub>7</sub> oxidises primary and secondary alcohols and aldehydes (orange to green), but not tertiary alcohols or ketones. Alkaline aqueous iodine gives a yellow precipitate of tri-iodomethane, CHI<sub>3</sub>, with a CH<sub>3</sub>CO– group, or with a CH<sub>3</sub>CH(OH)– group in an alcohol.',
  apparatus: ['test-tubes, a test-tube rack and dropping pipettes', 'a beaker of hot water to use as a water-bath', 'the unknown liquid', '2,4-DNPH reagent, Tollens’ reagent, Fehling’s solution', 'acidified potassium dichromate(VI), acidified potassium manganate(VII)', 'aqueous iodine and aqueous sodium hydroxide', 'aqueous sodium carbonate, bromine water, aqueous silver nitrate in ethanol', 'sodium (small pieces, stored under oil)', 'limewater and wooden splints for the gas tests'],
  method: [
    'Each test uses a fresh sample of the unknown in a clean test-tube. Choose a test and carry it out. The observation is added to the table.',
    'Start with 2,4-DNPH. A yellow-orange precipitate shows a carbonyl compound: an aldehyde or a ketone.',
    'If the unknown is a carbonyl compound, warm it with Tollens’ reagent or Fehling’s solution to find out whether it is an aldehyde or a ketone.',
    'If it is not, use aqueous sodium carbonate, bromine water, sodium (on a dry sample) and aqueous silver nitrate in ethanol to find the functional group.',
    'Use an oxidising agent (acidified potassium dichromate(VI) or acidified potassium manganate(VII)) and alkaline aqueous iodine to find out more about the structure.',
    'Write your inference beside each observation. Then choose the functional group and the compound, and check your answer.',
    'Take a new unknown. Your score is kept.'
  ],
  safety: [
    'Wear eye protection. These liquids are flammable: warm the test-tubes in a beaker of hot water, never over a flame.',
    'Bromine water, 2,4-DNPH and the acidified oxidising agents are harmful or corrosive. Use a few drops only and keep them off your skin.',
    'Sodium reacts violently with water. Use a very small piece, a dry test-tube and a dry sample.',
    'Tollens’ reagent must be freshly made and washed away straight after use. It must never be stored.',
    'Use a clean test-tube and a fresh sample for every test, so that one reagent cannot affect the next test.',
    'Record what you see (a colour change, a precipitate, effervescence), not what you think has been made.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, esc = window.EV.esc;
    var cur = null, view = null, busy = false, seq = 0, marks = 0, outOf = 0;

    var rUn = b.readout('Unknown'), rDone = b.readout('Tests done on it'), rScore = b.readout('Score');
    var cTest = b.control({ id: 'test', label: 'Test to carry out', type: 'select', value: 'dnph', options: TESTS.map(function (t) { return [t.id, t.name]; }), onChange: function () { if (!busy && view && view.k >= 1 && view.id !== cTest()) { view = null; b.animate(false); } } });
    var cGroup = b.control({ id: 'group', label: 'Your answer: functional group', type: 'select', value: '', options: [['', 'choose…']].concat(GROUPS) });
    var cComp = b.control({ id: 'compound', label: 'Your answer: the unknown is', type: 'select', value: '', options: [['', 'choose…']] });

    /* ---------- the drawing ---------- */
    function bottle(g, x, w, liquid, label) {
      var top = 208, base = 296;
      A.rect(g, x + 3, top + 14, w - 6, base - top - 17, liquid);
      g.save(); g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath();
      g.moveTo(x + w / 2 - 8, top - 12); g.lineTo(x + w / 2 - 8, top - 2); g.quadraticCurveTo(x, top, x, top + 12); g.lineTo(x, base - 4); g.quadraticCurveTo(x, base, x + 4, base); g.lineTo(x + w - 4, base); g.quadraticCurveTo(x + w, base, x + w, base - 4); g.lineTo(x + w, top + 12); g.quadraticCurveTo(x + w, top, x + w / 2 + 8, top - 2); g.lineTo(x + w / 2 + 8, top - 12);
      g.stroke(); g.restore();
      A.rect(g, x + w / 2 - 10, top - 20, 20, 9, C.dark, C.rim, 3);
      A.label(g, label, x + w / 2, top - 44, { align: 'center', size: 11 });
    }
    function pptFill(g, x, y, w, h, hgt, color) {
      var r = w / 2; g.save(); g.fillStyle = color; g.beginPath(); g.moveTo(x + 2, y + h - r - hgt); g.lineTo(x + 2, y + h - r); g.arc(x + r, y + h - r, r - 2, Math.PI, 0, true); g.lineTo(x + w - 2, y + h - r - hgt); g.closePath(); g.fill(); g.restore();
    }
    function mirror(g, x, y, w, h, level, alpha, lw) {
      var r = w / 2, top = y + h - (h - 4) * level + 2, in0 = 2 + lw / 2;
      g.save(); g.lineCap = 'butt'; g.strokeStyle = 'rgba(226,231,238,' + alpha.toFixed(3) + ')'; g.lineWidth = lw; g.beginPath(); g.moveTo(x + in0, top); g.lineTo(x + in0, y + h - r); g.arc(x + r, y + h - r, r - in0, Math.PI, 0, true); g.lineTo(x + w - in0, top); g.stroke(); g.restore();
    }
    /* what the tube of a test looks like when the test is a fraction k (0 to 1) of the way through */
    function state(id, out, k) {
      var T = TEST[id], R = T[out], a = Math.min(1, k / 0.3), e = k <= 0.3 ? 0 : Math.min(1, (k - 0.3) / 0.6);
      e = e * e * (3 - 2 * e);
      return { a: a, e: e, level: T.solid ? 0.24 : 0.24 + 0.28 * a, liquid: css(k <= 0.3 ? mix(CLEAR, T.reagent, a) : mix(T.reagent, R.liquid, e)),
        ppt: R.ppt ? css([R.ppt[0], R.ppt[1], R.ppt[2], e]) : null, mirror: R.mirror ? e : 0, gas: R.gas && k > 0.3 ? R.gas : '' };
    }
    b.stageSize(640, 400);
    b.draw(function (g, t) {
      if (!cur) return;
      var X = BANK[cur.u], sel = TEST[view ? view.id : cTest()] || TESTS[0], tx = 228, ty = 70, tw = 44, th = 200, cx = tx + tw / 2;
      var S = view ? state(view.id, view.out, view.k) : { level: 0.24, liquid: css(CLEAR), a: 0, e: 0, mirror: 0, gas: '' };
      var top = ty + th - (th - 4) * S.level, i;
      A.label(g, 'Unknown ' + cur.n, 20, 24, { color: C.ink, bold: true, size: 15 });
      A.label(g, view ? sel.name : 'A fresh sample is ready. Choose a test.', 20, 46, { size: 12 });
      A.line(g, [[20, 297], [620, 297]], C.metal, 2);
      bottle(g, 62, 58, css(CLEAR), 'Unknown ' + cur.n + '\ncolourless liquid');
      if (sel.solid) {
        A.rect(g, 430, 262, 64, 34, 'rgba(240,200,120,.10)', C.glass, 4); A.rect(g, 426, 254, 72, 9, C.dark, C.rim, 3);
        for (i = 0; i < 4; i++) A.rect(g, 438 + i * 13, 282 - (i % 2) * 5, 9, 7, C.metal, null, 2);
        A.label(g, sel.bottle, 462, 238, { align: 'center', size: 11 });
      } else bottle(g, 432, 60, css(sel.reagent), sel.bottle);
      /* the test-tube stands in a rack, or in a beaker of hot water when the test needs warming */
      if (sel.warm) {
        A.beaker(g, 186, 180, 128, 116, { level: 0.8, liquid: 'rgba(255,150,100,.15)' });
        A.leader(g, 'beaker of hot water', 330, 264, 314, 264, { size: 11 });
        for (i = 0; i < 3; i++) A.line(g, [[198 + i * 9, 172], [201 + i * 9, 164], [197 + i * 9, 156], [200 + i * 9, 148]], 'rgba(255,255,255,.22)', 1.2);
      } else {
        A.rect(g, 200, 228, 100, 7, C.wood, null, 2); A.rect(g, 196, 289, 108, 7, C.wood, null, 2); A.rect(g, 202, 235, 5, 54, C.wood); A.rect(g, 293, 235, 5, 54, C.wood);
        if (!view) A.leader(g, 'test-tube rack', 330, 262, 300, 262, { size: 11 });
      }
      A.tube(g, tx, ty, tw, th, { level: S.level, liquid: S.liquid });
      if (S.ppt) pptFill(g, tx, ty, tw, th, 16, S.ppt);
      if (S.mirror > 0) mirror(g, tx, ty, tw, th, S.level, S.mirror * 0.9, 5);
      if (S.gas) A.bubbles(g, tx + 7, top + 2, tw - 14, ty + th - top - 10, 12, t);
      if (view && view.k < 0.3 && !sel.solid) {          /* the reagent is being added from a dropping pipette */
        A.rect(g, cx - 4, 22, 8, 36, 'rgba(200,228,255,.12)', C.glass, 2); A.circle(g, cx, 15, 8, C.dark, C.glass); A.line(g, [[cx, 58], [cx, 66]], C.glass, 2);
        A.drop(g, cx, 74 + ((view.k / 0.3 * 4) % 1) * 70, css([sel.reagent[0], sel.reagent[1], sel.reagent[2], 0.9]));
      }
      if (view && sel.solid) {                            /* the piece of sodium */
        var ny = S.a < 1 ? 40 + (top - 46) * S.a : top - 3 + (S.gas ? Math.sin(t * 9) * 1.5 : 0), sz = view.out === 'pos' ? 1 - 0.6 * S.e : 1;
        A.rect(g, cx - 5 * sz + (S.gas ? Math.sin(t * 5) * 5 : 0), ny - 3.5 * sz, 10 * sz, 7 * sz, '#c4cad2', 'rgba(0,0,0,.3)', 2);
      }
      if (!view) A.leader(g, 'fresh sample of the unknown', 322, 112, cx + 10, ty + th - 22, { size: 11 });
      if (view && view.k >= 1) {
        var R = sel[view.out];
        A.leader(g, R.tag, 322, 112, R.ppt ? cx + 8 : tx + tw - 6, R.ppt ? ty + th - 18 : (top + ty + th) / 2, { color: C.ink, bold: true });
        if (R.gas === 'na') { A.line(g, [[306, 38], [cx + 8, 62]], C.wood, 3); g.save(); g.fillStyle = C.gold; g.beginPath(); g.ellipse(cx + 5, 58, 4, 8, -0.5, 0, 6.2832); g.fill(); g.restore(); A.label(g, 'the gas pops with a lighted splint', 314, 38, { size: 11 }); }
        if (R.gas === 'carb') { A.arrow(g, cx, 62, cx, 34, C.dim); A.label(g, 'gas: white precipitate with limewater', cx + 12, 38, { size: 11 }); }
      } else if (view) A.label(g, view.k < 0.3 ? (sel.solid ? 'adding the sodium' : 'adding the reagent') : (sel.warm ? 'warming' : 'mixing'), 322, 112, { color: C.teal });
      /* one small tube for every test done on this unknown */
      A.label(g, 'Tests done on this unknown', 20, 312, { size: 11 });
      TESTS.forEach(function (T, n) {
        var x = 46 + n * 61, done = !!cur.done[T.id], F, y = 322;
        if (done) {
          F = state(T.id, positive(T.id, X) ? 'pos' : 'neg', 1);
          A.tube(g, x - 8, y, 16, 46, { level: 0.6, liquid: F.liquid, ppt: F.ppt || undefined });
          if (F.mirror) mirror(g, x - 8, y, 16, 46, 0.6, 0.9, 2.5);
          if (F.gas) A.bubbles(g, x - 5, y + 20, 10, 20, 4, 0.3);
        } else { g.save(); g.globalAlpha = 0.28; A.tube(g, x - 8, y, 16, 46, {}); g.restore(); }
        A.label(g, T.short, x, 384, { align: 'center', size: 10, color: done ? C.ink : C.faint });
      });
    });

    /* ---------- which tests are offered ---------- */
    function locked(id) {
      var T = TEST[id], X = BANK[cur.u];
      if (!T.need) return '';
      if (!cur.done.dnph) return 'Do the 2,4-DNPH test first. It shows whether the unknown is a carbonyl compound, and that decides which tests are useful next. ' + (T.need === 'carbonyl' ? 'Tollens’ reagent and Fehling’s solution are used to tell an aldehyde from a ketone.' : 'In this lab, bromine water, sodium and aqueous silver nitrate are used only on an unknown that is not a carbonyl compound.');
      if (T.need === 'carbonyl' && !carbonyl(X)) return '2,4-DNPH gave no precipitate, so the unknown is not an aldehyde or a ketone. Tollens’ reagent and Fehling’s solution are not needed. Try aqueous sodium carbonate, bromine water, sodium or aqueous silver nitrate in ethanol.';
      if (T.need === 'other' && carbonyl(X)) return '2,4-DNPH gave a precipitate, so the unknown is an aldehyde or a ketone. This test is not needed. Use Tollens’ reagent or Fehling’s solution, an oxidising agent and alkaline aqueous iodine.';
      return '';
    }
    var go = b.action('Carry out the test', function () {
      if (busy || !cur || cur.answered) return;
      var id = cTest(), T = TEST[id], why, out, tok;
      if (!T) return;
      if (cur.done[id]) { b.note('You have already done this test on Unknown ' + cur.n + '. Its observation is in the table.', 'gold'); return; }
      why = locked(id); if (why) { b.note(why, 'gold'); return; }
      out = positive(id, BANK[cur.u]) ? 'pos' : 'neg'; tok = ++seq; busy = true; view = { id: id, out: out, k: 0 }; ui(); b.animate(true);
      b.note(T.how);
      b.tween(2400, function (k) { if (tok === seq) view.k = k; }, function () {
        if (tok !== seq) return;
        view.k = 1; busy = false; b.animate(!!T[out].gas);
        b.record({ un: 'Unknown ' + cur.n, n: cur.n, u: cur.u, k: id, test: T.name, obs: T[out].obs, inf: '' });
        b.note('<b>Observation:</b> ' + T[out].obs + ' Write what this shows in the inference column of the table.', 'ok');
      });
    }, { gold: true, id: 'go' });
    var chk = b.action('Check my answer', function () {
      if (busy || !cur || cur.answered) return;
      var gs = cGroup(), cs = cComp(), X = BANK[cur.u], okG, okC, m;
      if (gs === '' || cs === '') { b.note('Choose the functional group and the compound before you check your answer.', 'bad'); return; }
      if (Object.keys(cur.done).length < 2) { b.note('Carry out at least two tests before you decide. An answer with no evidence earns no marks in an examination.', 'bad'); return; }
      okG = gs === X.cls; okC = +cs === cur.u; m = (okG ? 1 : 0) + (okC ? 1 : 0);
      b.record({ un: 'Unknown ' + cur.n, n: cur.n, u: cur.u, k: 'ans', test: 'Your answer', inf: '', m: m, ag: gs, ac: +cs,
        obs: GROUP[gs] + (okG ? ' ✓' : ' ✗') + ', ' + BANK[+cs].name + (okC ? ' ✓' : ' ✗') + '. ' + (okC ? '' : 'It is ' + X.name + '. ') + m + ' / 2 marks.' });
      b.note(m === 2 ? 'Correct: Unknown ' + cur.n + ' is ' + X.name + '. 2 marks. The explanation and the flow chart are beside the table.' : 'Unknown ' + cur.n + ' is ' + X.name + ' (' + GROUP[X.cls] + '). You scored ' + m + ' of 2 marks. Read the explanation and the flow chart beside the table, then take a new unknown.', m === 2 ? 'ok' : 'bad');
    }, { id: 'check' });
    var nxt = b.action('Take a new unknown', function () {
      if (busy || !cur || !cur.answered) return;
      seq++; fresh(cur.n + 1); sync();
      b.note('Unknown ' + cur.n + ' is a colourless liquid. Plan your tests: start with 2,4-DNPH.');
    }, { id: 'next' });

    /* ---------- state, worked out from the table rows ---------- */
    function fresh(n) {
      var used = {}, pool = [], i;
      b.rows().forEach(function (r) { if (BANK[+r.u]) used[+r.u] = 1; });
      if (cur) used[cur.u] = 1;
      for (i = 0; i < BANK.length; i++) if (!used[i]) pool.push(i);
      if (!pool.length) for (i = 0; i < BANK.length; i++) if (!cur || i !== cur.u) pool.push(i);
      cur = { n: n, u: pool[Math.floor(Math.random() * pool.length)], done: {}, answered: false, ans: null };
      view = null; b.animate(false); shortlist();
    }
    function shortlist() {
      var X = BANK[cur.u];
      cComp.el.innerHTML = '<option value="">choose…</option>' + X.list.map(function (nm) { return '<option value="' + idx(nm) + '">' + esc(nm) + '</option>'; }).join('');
      cComp.set(''); cGroup.set('');
    }
    function sync() {
      var rows = b.rows(), maxN = 0, last = null, ans = null;
      marks = 0; outOf = 0;
      rows.forEach(function (r) { var n = +r.n || 0; if (n >= maxN && BANK[+r.u]) { maxN = n; last = r; } if (r.k === 'ans') { marks += +r.m || 0; outOf += 2; } });
      if (!cur || cur.n < maxN) {
        if (last) { cur = { n: maxN, u: +last.u, done: {}, answered: false, ans: null }; view = null; shortlist(); }
        else fresh(1);
      }
      cur.done = {};
      rows.forEach(function (r) { if (+r.n !== cur.n || +r.u !== cur.u) return; if (r.k === 'ans') ans = r; else if (TEST[r.k]) cur.done[r.k] = 1; });
      if (ans) { cur.answered = true; cur.ans = ans; if (BANK[+ans.ac]) cComp.set(+ans.ac); if (GROUP[ans.ag]) cGroup.set(ans.ag); }
      ui(); explain();
    }
    function ui() {
      var nd = Object.keys(cur.done).length, i, o;
      go.disabled = busy || cur.answered; chk.disabled = busy || cur.answered; nxt.disabled = busy || !cur.answered;
      cTest.disable(busy || cur.answered); cGroup.disable(cur.answered); cComp.disable(cur.answered);
      for (i = 0; i < cTest.el.options.length; i++) { o = cTest.el.options[i]; o.textContent = TEST[o.value].name + (cur.done[o.value] ? ' ✓' : ''); }
      rUn.set('Unknown ' + cur.n); rDone.set(String(nd)); rScore.set(outOf ? marks + ' / ' + outOf + ' marks' : '0 marks');
    }

    /* ---------- the explanation and the flow chart, shown after an attempt ---------- */
    function chart(cls) {
      function q(n, t) { return '<div style="border:1px solid var(--rim);border-radius:10px;padding:7px 10px;background:var(--deck2)"><b>' + n + '.</b> ' + t + '</div>'; }
      function res(t, on) { return '<span style="display:inline-block;border-radius:999px;padding:1px 10px;border:1px solid ' + (on ? 'var(--gold)' : 'var(--rim)') + ';color:' + (on ? 'var(--gold)' : 'var(--ivory)') + ';font-weight:700">' + t + '</span>'; }
      function yes(h) { return '<div style="margin-left:12px;padding-left:10px;border-left:2px solid var(--rim);display:grid;gap:6px"><div><b style="color:var(--ok)">Yes →</b> ' + h + '</div></div>'; }
      var no = '<div style="margin-left:12px;color:var(--dim)">No ↓</div>';
      return '<div style="display:grid;gap:6px;font-size:.86rem">' +
        q(1, 'Add 2,4-DNPH. Is there a yellow-orange precipitate?') +
        yes('carbonyl compound. Warm with Tollens’ reagent or Fehling’s solution. Silver mirror, or brick-red precipitate? ' + res('Yes: aldehyde', cls === 'ald') + ' ' + res('No: ketone', cls === 'ket')) + no +
        q(2, 'Add aqueous sodium carbonate. Is there effervescence?') + yes(res('carboxylic acid', cls === 'acid')) + no +
        q(3, 'Shake with bromine water. Does it change from orange to colourless?') + yes(res('alkene', cls === 'alkene')) + no +
        q(4, 'Add sodium to a dry sample. Is there effervescence?') +
        yes('alcohol. Warm with acidified K₂Cr₂O₇. Orange to green? ' + res('Yes: primary or secondary alcohol', cls === 'alc12') + ' ' + res('No: tertiary alcohol', cls === 'alc3')) + no +
        q(5, 'Warm with aqueous silver nitrate in ethanol. Is there a cream precipitate?') + yes(res('bromoalkane', cls === 'halo')) +
        '<div class="muted">For an alcohol or a carbonyl compound, also warm with alkaline aqueous iodine. A yellow precipitate shows a CH₃CH(OH)– group in an alcohol, or a CH₃CO– group in an aldehyde or a ketone.</div></div>';
    }
    function explain() {
      if (!cur.answered) { out.innerHTML = '<p class="small muted" style="margin:0">When you check your answer, your mark, the tests that prove what the unknown is and a flow chart of the logic appear here.</p>'; return; }
      var X = BANK[cur.u], a = cur.ans || {}, m = +a.m || 0, P = proof(X), can = usable(X), missed = 0, h, order;
      h = '<p style="margin:0"><b>Unknown ' + cur.n + ' is ' + X.name + ', ' + X.f + '</b>: ' + GROUP[X.cls] + '. Your mark: <b>' + m + ' / 2</b> (1 for the functional group, 1 for the compound).</p>';
      h += '<div><b>The tests that prove it</b><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:5px;font-size:.88rem">' + P.map(function (p) {
        var id = p[0], out2 = positive(id, X) ? 'pos' : 'neg', did = cur.done[id] || (id === 'tol' && cur.done.feh), txt = TEST[id].say[out2];
        if (id === 'tol') txt += out2 === 'pos' ? ' (or a brick-red precipitate with Fehling’s solution)' : ' (and no change with Fehling’s solution)';
        if (!did) missed++;
        return '<li>The unknown ' + txt + ', so ' + p[1] + '. ' + (did ? '<span style="color:var(--ok)">✓ You did this test.</span>' : '<span style="color:var(--gold)">You did not do this test.</span>') + '</li>';
      }).join('') + '</ul></div>';
      if (missed) h += '<p style="margin:0;font-size:.88rem">You need all of these results to be sure of the answer. Without them, another compound in the shortlist could fit your observations.</p>';
      order = P.map(function (p) { return p[0]; }).concat(can);
      h += '<div><b>Why it is not one of the others</b><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:5px;font-size:.88rem">' + X.list.filter(function (nm) { return nm !== X.name; }).map(function (nm) {
        var Y = BANK[idx(nm)], i, id;
        for (i = 0; i < order.length; i++) { id = order[i]; if (can.indexOf(id) >= 0 && positive(id, Y) !== positive(id, X)) return '<li>' + esc(nm) + ' ' + TEST[id].say[positive(id, Y) ? 'pos' : 'neg'] + '.</li>'; }
        return '';
      }).join('') + '</ul></div>';
      if (X.cls === 'alc12' && X.me) h += '<p style="margin:0;font-size:.88rem">These tests cannot tell ethanol from propan-2-ol. Both are oxidised by acidified K₂Cr₂O₇ and both give a yellow precipitate with alkaline aqueous iodine, so only one of them was in your shortlist. To tell them apart, oxidise the alcohol, distil off the product and test it with Tollens’ reagent: a primary alcohol gives an aldehyde and a secondary alcohol gives a ketone.</p>';
      if (X.cls === 'ket' && X.me) h += '<p style="margin:0;font-size:.88rem">These tests cannot tell propanone from butanone. Both are ketones with a CH₃CO– group, so only one of them was in your shortlist.</p>';
      h += '<div><b>Flow chart of the logic</b></div>' + chart(X.cls);
      out.innerHTML = h;
    }

    b.table({ columns: [
      { id: 'un', head: 'Unknown', text: true }, { id: 'test', head: 'Test', text: true }, { id: 'obs', head: 'Observation', text: true },
      { id: 'inf', head: 'Your inference', edit: true, placeholder: 'what this shows' }
    ], title: 'Observations and inferences', empty: 'No tests yet. Choose a test, carry it out, then write your inference beside the observation.' });
    var out = b.panel('Your mark, the explanation and the flow chart');
    b.onChange = function () { sync(); };
    b.onReset(function () { seq++; busy = false; cur = null; view = null; b.animate(false); b.note(''); });
    sync();

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 222, y: 70, w: 56, h: 210, tip: 'Touch the tube to carry out the test', onTap: function () { tapBtn('go'); } });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Colour changes are judged by eye.', ok: 1, why: 'Orange to green, or a faint precipitate, can be missed.' },
        { t: 'Some tests are slow in the cold.', ok: 1, why: 'A negative result may be recorded too early.' },
        { t: 'One test alone does not identify a functional group.', ok: 1, why: 'Several groups can give the same result.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The compounds are organic.', ok: 0, why: 'That is the subject of the tests, not a limitation.' },
        { t: 'A water bath was used.', ok: 0, why: 'A water bath is the safe way to warm flammable liquids.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Warm the mixture in a water bath and wait a few minutes.', ok: 1, why: 'Slow reactions have time to show a change.' },
        { t: 'Carry out a second, confirming test for the suspected group.', ok: 1, why: 'Two positive tests together are convincing.' },
        { t: 'Run a control with a known compound.', ok: 1, why: 'It shows what a positive result looks like.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Heat the test-tube directly in a flame.', ok: 0, why: 'Organic liquids are flammable.' },
        { t: 'Record only the tests that give a change.', ok: 0, why: 'Negative results are evidence too.' }
      ] }
    ] });
    b.questions([
      { q: 'Compound X gives a yellow-orange precipitate with 2,4-DNPH but no silver mirror with Tollens’ reagent. It gives a yellow precipitate with alkaline aqueous iodine. What can you deduce about X?', a: 'The precipitate with 2,4-DNPH shows a carbonyl compound. No silver mirror shows that it is not an aldehyde, so it is a ketone. The yellow precipitate is tri-iodomethane, CHI₃, which shows a CH₃CO– group. X is a ketone of the type CH₃COR, for example propanone.', marks: 3 },
      { q: 'Describe a test to tell propan-1-ol from 2-methylpropan-2-ol. Give the observation for each alcohol.', a: 'Warm each alcohol with acidified potassium dichromate(VI). With propan-1-ol, a primary alcohol, the colour changes from orange to green because the alcohol is oxidised. With 2-methylpropan-2-ol, a tertiary alcohol, there is no change and the mixture stays orange.', marks: 3 },
      { q: 'Ethanol gives a yellow precipitate with alkaline aqueous iodine. Explain why, and name the two organic products.', a: 'Ethanol has a CH₃CH(OH)– group. The products are tri-iodomethane, CHI₃, which is the yellow precipitate, and the methanoate ion, HCOO⁻ (an ion RCO₂⁻ in which R is H).', marks: 3 },
      { q: 'Phenol also decolourises bromine water. State how the observation is different from that with an alkene, and name the organic product.', a: 'With phenol a white precipitate forms as the bromine water is decolourised. The precipitate is 2,4,6-tribromophenol. An alkene decolourises bromine water but gives no precipitate.', marks: 2 }
    ]);
  }
});
})();
