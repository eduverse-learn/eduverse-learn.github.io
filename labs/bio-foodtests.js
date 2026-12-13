/* EduVerse lab: food tests. The student puts a food sample in a test-tube, adds the reagent, heats where the test needs it,
   and records the observation. A quick check then asks which nutrients each food contains.
   A Level adds the non-reducing sugar test (acid hydrolysis) and the semi-quantitative Benedict's test. */
(function () {
"use strict";
var L = window.EVLab, EV = window.EV;

/* colours as [r, g, b, alpha] so that they can be blended while a colour change develops */
var BEN = [[45, 125, 235, 0.88], [70, 170, 95, 0.9], [222, 200, 60, 0.92], [228, 140, 45, 0.94], [176, 66, 40, 0.96]];
var BEN_NAME = ['blue', 'green', 'yellow', 'orange', 'brick-red'];
var IOD_NEG = [196, 128, 40, 0.82], IOD_POS = [20, 20, 50, 0.97], BIU_NEG = [95, 165, 240, 0.8], LILAC = [178, 142, 224, 0.88], PURPLE = [136, 78, 200, 0.92];
var CLEAR = [210, 230, 250, 0.2], CLOUDY = [244, 244, 240, 0.94], DBLUE = [40, 70, 200, 0.9], OIL = [236, 196, 60, 0.8];
function mix(a, c, k) { k = Math.max(0, Math.min(1, k)); return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k, a[3] + (c[3] - a[3]) * k]; }
function css(c) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + c[3].toFixed(3) + ')'; }
function benCol(p) { p = Math.max(0, Math.min(4, p)); var i = Math.min(3, Math.floor(p)); return mix(BEN[i], BEN[i + 1], p - i); }

/* rs: final Benedict's colour (0 blue, 1 green, 2 yellow, 3 orange, 4 brick-red); prot: 1 pale purple, 2 purple;
   nrs: Benedict's colour after acid hydrolysis; tint: how much the food's own colour shows through the reagent */
var FOODS = [
  { id: 'glucose', lv: 'oa', name: 'Glucose solution', col: [205, 228, 255, 0.25], rs: 4 },
  { id: 'starch', lv: 'oa', name: 'Starch suspension', col: [232, 232, 224, 0.5], tint: 0.12, starch: 1 },
  { id: 'egg', lv: 'oa', name: 'Egg white', col: [238, 232, 196, 0.4], tint: 0.08, prot: 2 },
  { id: 'oil', lv: 'oa', name: 'Cooking oil', col: OIL, oil: 1, fat: 1 },
  { id: 'milk', lv: 'oa', name: 'Milk', col: [246, 246, 240, 0.95], tint: 0.4, rs: 3, prot: 2, fat: 1 },
  { id: 'bread', lv: 'oa', name: 'Bread, crushed in water', col: [214, 190, 150, 0.6], tint: 0.2, starch: 1, rs: 1, prot: 1 },
  { id: 'apple', lv: 'oa', name: 'Apple juice', col: [226, 178, 78, 0.55], tint: 0.15, rs: 4 },
  { id: 'orange', lv: 'o', name: 'Orange juice', col: [245, 160, 40, 0.85], tint: 0.25, rs: 3, vitc: 1 },
  { id: 'sucrose', lv: 'oa', name: 'Table sugar (sucrose) solution', col: [205, 228, 255, 0.25], nrs: 4 },
  { id: 'water', lv: 'oa', name: 'Distilled water (control)', col: [205, 228, 255, 0.22] },
  { id: 's05', lv: 'a', name: 'Glucose standard, 0.5%', col: [205, 228, 255, 0.25], conc: 0.5 },
  { id: 's10', lv: 'a', name: 'Glucose standard, 1.0%', col: [205, 228, 255, 0.25], conc: 1 },
  { id: 's20', lv: 'a', name: 'Glucose standard, 2.0%', col: [205, 228, 255, 0.25], conc: 2 },
  { id: 's40', lv: 'a', name: 'Glucose standard, 4.0%', col: [205, 228, 255, 0.25], conc: 4 },
  { id: 'x', lv: 'a', name: 'Glucose solution X (unknown)', col: [205, 228, 255, 0.25], conc: 1.5, unknown: 1 },
  { id: 'y', lv: 'a', name: 'Glucose solution Y (unknown)', col: [205, 228, 255, 0.25], conc: 0.7, unknown: 1 }
];
FOODS.forEach(function (f) { if (f.conc) f.rs = Math.log(f.conc) / Math.LN2 + 2; });
var TESTS = [
  { id: 'iodine', lv: 'oa', name: 'Iodine test (starch)', short: 'Iodine', nut: 'starch', btn: 'Add iodine solution' },
  { id: 'benedict', lv: 'oa', name: 'Benedict’s test (reducing sugar)', short: 'Benedict’s', nut: 'rs', btn: 'Add Benedict’s solution' },
  { id: 'biuret', lv: 'oa', name: 'Biuret test (protein)', short: 'Biuret', nut: 'prot', btn: 'Add biuret solution' },
  { id: 'emulsion', lv: 'oa', name: { o: 'Ethanol emulsion test (fat)', a: 'Emulsion test (lipid)' }, short: 'Emulsion', nut: 'fat', btn: 'Add ethanol and shake' },
  { id: 'dcpip', lv: 'o', name: 'DCPIP test (vitamin C)', short: 'DCPIP', nut: 'vitc', btn: 'Add DCPIP solution' },
  { id: 'nonred', lv: 'a', name: 'Non-reducing sugar test', short: 'Non-reducing sugar', nut: 'nrs', btn: 'Add Benedict’s solution' },
  { id: 'timed', lv: 'a', name: 'Benedict’s test, timed (semi-quantitative)', short: 'Benedict’s, timed', nut: 'rs', btn: 'Add Benedict’s solution' }
];
var NUTS = { o: [['starch', 'starch'], ['rs', 'reducing sugar'], ['prot', 'protein'], ['fat', 'fat'], ['vitc', 'vitamin C']], a: [['starch', 'starch'], ['rs', 'reducing sugar'], ['nrs', 'non-reducing sugar'], ['prot', 'protein'], ['fat', 'lipid']] };

L.add({
  id: 'bio-foodtests',
  title: 'Food tests',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Use chemical tests to find out which foods contain starch, reducing sugar, protein, fat and vitamin C.', a: 'Test for starch, reducing sugars, non-reducing sugars, proteins and lipids, and use a semi-quantitative Benedict’s test to estimate the concentration of a glucose solution.' },
  theory: { o: 'Each nutrient gives a colour change with its own reagent. Iodine solution turns from orange-brown to <b>blue-black</b> with starch. Benedict’s solution, when heated, changes from blue to <b>green, yellow, orange or brick-red</b> with a reducing sugar. Biuret solution turns from blue to <b>purple</b> with protein. Ethanol followed by water gives a <b>cloudy white emulsion</b> with fat. Blue DCPIP is <b>decolourised</b> by vitamin C.', a: 'Reducing sugars reduce the blue copper(II) ions in Benedict’s solution to a brick-red precipitate of copper(I) oxide. The more reducing sugar there is, the sooner the colour starts to change and the further it goes (green, yellow, orange, brick-red), so the test can be made <b>semi-quantitative</b>. A non-reducing sugar such as sucrose reacts only after its glycosidic bond has been <b>hydrolysed</b> by boiling with dilute acid.' },
  apparatus: { o: ['test-tubes and rack', 'dropping pipettes', 'electric hot water bath at 80 °C', 'iodine solution, Benedict’s solution, biuret solution, ethanol, DCPIP solution', 'food samples and distilled water', 'eye protection'], a: ['test-tubes and rack', 'dropping pipettes and syringes', 'boiling water bath (electric)', 'stop-clock', 'iodine solution, Benedict’s solution, biuret solution, ethanol', 'dilute hydrochloric acid and sodium hydrogencarbonate', 'glucose standards (0.5%, 1.0%, 2.0%, 4.0%) and two glucose solutions of unknown concentration', 'eye protection'] },
  method: { o: [
    'Choose a food sample and a test, then put 2 cm³ of the sample into a clean test-tube.',
    'Starch: add a few drops of iodine solution.',
    'Reducing sugar: add 2 cm³ of Benedict’s solution, then heat the tube in the hot water bath for at least 2 minutes.',
    'Protein: add 2 cm³ of biuret solution.',
    'Fat: add 2 cm³ of ethanol and shake, then pour the ethanol into a test-tube of water.',
    'Vitamin C: add 1 cm³ of DCPIP solution.',
    'Record the observation each time and type your conclusion in the table. Test distilled water with every reagent as a control.',
    'Use the quick check to state which nutrients each food contains.'
  ], a: [
    'Choose a sample and a test, then put 2 cm³ of the sample into a clean test-tube.',
    'Carry out the iodine, Benedict’s, biuret and emulsion tests. For Benedict’s, add 2 cm³ of the solution (an excess) and heat in the boiling water bath for at least 2 minutes.',
    'Non-reducing sugar: first show that the ordinary Benedict’s test is negative. Then, with a fresh sample, add dilute hydrochloric acid, heat in the water bath for 2 minutes, neutralise with sodium hydrogencarbonate, add Benedict’s solution and heat again.',
    'Semi-quantitative test: choose the timed Benedict’s test. For each glucose standard, add Benedict’s solution, put the tube in the water bath and note the time of the first colour change. Leave it for 2 minutes and record the final colour.',
    'Repeat with solutions X and Y, and use your graph and the colour standards to estimate their concentrations.',
    'Type your conclusion for every row, then use the quick check.'
  ] },
  safety: [
    'Wear eye protection. Biuret solution contains an alkali and iodine solution stains.',
    'Ethanol is flammable. Keep it away from naked flames: heat with an electric water bath, not a Bunsen burner.',
    'The water bath is hot. Use a test-tube holder to move the tubes.',
    'Use a clean test-tube and a clean pipette for every test, so that one sample does not contaminate another.',
    'Use the same volumes each time so that the results can be compared.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, lv = b.level, isA = lv === 'a', esc = EV.esc;
    var foods = FOODS.filter(function (f) { return f.lv.indexOf(lv) >= 0; }), tests = TESTS.filter(function (t) { return t.lv.indexOf(lv) >= 0; });
    var tb = null, busy = false, active = '', ticks = {}, marked = false, T;
    function food(id) { return FOODS.filter(function (f) { return f.id === id; })[0]; }
    function test(id) { return TESTS.filter(function (t) { return t.id === id; })[0]; }
    function isBen(t) { return t === 'benedict' || t === 'timed' || t === 'nonred'; }
    b.stageSize(640, 400);

    var cFood = b.control({ id: 'food', label: 'Sample', type: 'select', options: foods.map(function (f) { return [f.id, f.name]; }), value: foods[0].id, onChange: discard });
    var cTest = b.control({ id: 'test', label: 'Test', type: 'select', options: tests.map(function (t) { return [t.id, typeof t.name === 'string' ? t.name : t.name[lv]]; }), value: 'iodine', onChange: discard });

    /* ---------- what is in the tube ---------- */
    function prog() { if (!tb || !tb.L || tb.heatT <= tb.t1) return 0; var x = Math.min(1, (tb.heatT - tb.t1) / 30); return tb.L * (1 - (1 - x) * (1 - x)); }
    function tinted(c) { var f = tb.food; return f.tint ? mix(c, [f.col[0], f.col[1], f.col[2], Math.max(c[3], f.col[3])], f.tint) : c; }
    function look() {
      var f = tb.food, t = tb.test, c = f.col, m = tb.mixK, o = { level: tb.vol / 10, ppt: null, oil: 0 };
      if (tb.reagent) {
        if (t === 'iodine') { c = mix(f.col, IOD_NEG, m * 2.5); if (f.starch) c = mix(c, IOD_POS, (m - 0.3) / 0.7); c = tinted(c); if (f.oil) c = mix(OIL, IOD_NEG, 0.35); }
        else if (isBen(t)) { var p = prog(); c = tinted(p > 0 ? benCol(p) : mix(f.col, BEN[0], m * 2)); if (p > 3.3) o.ppt = 'rgba(140,48,28,.98)'; if (f.oil) o.oil = 2; }
        else if (t === 'biuret') { c = mix(f.col, BIU_NEG, m * 2.5); if (f.prot) c = mix(c, f.prot > 1 ? PURPLE : LILAC, (m - 0.3) / 0.7); c = tinted(c); if (f.oil) o.oil = 2; }
        else if (t === 'emulsion') c = tb.wat ? (f.fat ? mix(CLEAR, CLOUDY, m) : CLEAR) : (f.oil ? [236, 214, 120, 0.4] : mix(f.col, CLEAR, 0.5));
        else if (t === 'dcpip') { c = f.vitc ? mix(f.col, DBLUE, m < 0.3 ? m / 0.3 : 1 - (m - 0.3) / 0.7) : tinted(mix(f.col, DBLUE, m * 2)); if (f.oil) o.oil = 2; }
      } else if (f.oil && (tb.acid || tb.neutral)) o.oil = 2;
      o.liquid = css(c); return o;
    }
    function drawTube(g, x, y, t) {
      if (!tb || tb.vol <= 0) { A.tube(g, x, y, 40, 200, {}); return; }
      var o = look(), top = y + 200 - 196 * Math.min(1, o.level);
      if (o.oil && tb.vol > o.oil) { A.tube(g, x, y, 40, 200, { level: o.level, liquid: css(OIL) }); A.tube(g, x, y, 40, 200, { level: (tb.vol - o.oil) / 10, liquid: o.liquid }); }
      else A.tube(g, x, y, 40, 200, { level: o.level, liquid: o.liquid, ppt: o.ppt });
      if (tb.fizz > 0) A.bubbles(g, x + 6, top, 28, y + 190 - top, 9, t * 3);
    }
    function bottle(g, x, y, col, label, on) {
      A.rect(g, x + 9, y, 10, 10, null, on ? C.gold : C.glass, 2); A.rect(g, x, y + 10, 28, 36, null, on ? C.gold : C.glass, 4); A.rect(g, x + 3, y + 24, 22, 19, col, null, 3);
      A.label(g, label, x + 14, y + 57, { align: 'center', size: 9.5, color: on ? C.gold : C.dim });
    }
    var REAGS = [['iodine', 'iodine', css(IOD_NEG)], ['benedict', 'Benedict’s', css(BEN[0])], ['biuret', 'biuret', css(BIU_NEG)], ['ethanol', 'ethanol', css(CLEAR)]]
      .concat(isA ? [['hcl', 'dilute HCl', css(CLEAR)], ['nahco3', 'NaHCO₃', 'rgba(240,240,240,.75)']] : [['dcpip', 'DCPIP', css(DBLUE)]]).concat([['water', 'water', css(CLEAR)]]);
    function standards() { var by = {}; b.rows().forEach(function (r) { if (r.tid === 'timed' && r.ok && r.conc > 0 && !(food(r.sid) || {}).unknown) by[r.conc] = r.p; }); return Object.keys(by).map(Number).sort(function (p, q) { return p - q; }).map(function (c) { return { c: c, p: by[c] }; }); }
    b.draw(function (g, t) {
      var k = tb ? tb.pos : 0, x = 255 + 223 * k + (tb && tb.shake ? 4 * Math.sin(tb.shake * 50) : 0), y = 130 - 6 * k - 40 * Math.sin(Math.PI * k), i;
      A.label(g, 'Reagents', 22, 12, { size: 11 });
      REAGS.forEach(function (r, n) { bottle(g, 22 + n * 50, 24, r[2], r[1], active === r[0]); });
      A.line(g, [[10, 346], [630, 346]], C.rim, 1);
      /* water bath */
      A.rect(g, 400, 334, 200, 12, C.dark, C.rim, 3);
      A.beaker(g, 420, 194, 160, 140, { level: 0.8 });
      if (isA) A.bubbles(g, 426, 236, 148, 92, 8, t);
      A.thermometer(g, 562, 132, 196, { t: isA ? 100 : 80, min: 0, max: 110 });
      A.label(g, isA ? 'boiling water bath, 100 °C' : 'hot water bath, 80 °C', 500, 362, { align: 'center', size: 11 });
      A.label(g, 'electric heater, no flame', 500, 378, { align: 'center', size: 10, color: C.faint });
      A.leader(g, 'thermometer', 596, 120, 564, 140, { size: 10, align: 'right' });
      /* rack and tube */
      A.rect(g, 228, 196, 5, 142, C.wood); A.rect(g, 317, 196, 5, 142, C.wood); A.rect(g, 216, 336, 118, 8, C.wood, null, 2);
      drawTube(g, x, y, t);
      A.rect(g, 222, 196, 106, 6, C.wood, null, 2);
      if (tb && tb.dropK >= 0) {
        A.rect(g, x + 16, 86, 8, 30, 'rgba(255,255,255,.06)', C.glass, 3); A.circle(g, x + 20, 80, 8, C.dark, C.glass);
        var top = y + 200 - 196 * Math.min(1, tb.vol / 10);
        for (i = 0; i < 3; i++) { var ph = tb.dropK * 3 - i; if (ph > 0 && ph < 1) A.drop(g, x + 20, 124 + ph * Math.max(0, top - 130), tb.dropCol); }
      }
      A.label(g, tb && tb.vol > 0 ? tb.food.name : 'clean, empty test-tube', 275, 362, { align: 'center', size: 11, color: C.ink });
      if (tb && tb.vol > 0) A.label(g, tb.added.length ? '+ ' + tb.added.join(' + ') : 'nothing added yet', 275, 378, { align: 'center', size: 10 });
      A.label(g, 'test-tube rack', 212, 268, { align: 'right', size: 10 });
      if (isA) {
        var st = standards();
        A.label(g, 'Colour standards', 22, 232, { size: 11 });
        if (!st.length) A.label(g, 'Your timed glucose\nstandards appear here.', 22, 256, { size: 10, color: C.faint });
        st.forEach(function (s, n) { A.tube(g, 26 + n * 40, 250, 18, 66, { level: 0.75, liquid: css(benCol(s.p)), ppt: s.p > 3.3 ? 'rgba(140,48,28,.98)' : null }); A.label(g, s.c.toFixed(1) + '%', 35 + n * 40, 328, { align: 'center', size: 10 }); });
      }
    });

    /* ---------- the steps ---------- */
    /* the kit drops a tween that is started from inside another tween's callback, so the callback runs on the next tick */
    function tw(ms, step, done) { var me = tb; busy = true; sync(); b.tween(ms, function (k) { if (tb === me) step(k); }, function () { setTimeout(function () { if (tb !== me) return; busy = false; if (done) done(); sync(); b.redraw(); }, 0); }); }
    function drip(id, label, dv, col, after) { var v0 = tb.vol; active = id; tb.dropCol = col; b.note(''); tw(1100, function (k) { tb.dropK = k; tb.vol = v0 + dv * k; }, function () { tb.dropK = -1; active = ''; tb.added.push(label); after(); }); }
    function discard() { if (tb && tb.inBath) T.pause(); tb = null; busy = false; active = ''; T.reset(); b.note(''); sync(); }
    function sync() {
      var t = cTest(), has = !!(tb && tb.sample), inB = !!(tb && tb.inBath), done = !!(tb && tb.done), off = busy || !has || done;
      bReag.textContent = test(t).btn;
      bAcid.style.display = bNeut.style.display = t === 'nonred' ? '' : 'none'; bWater.style.display = t === 'emulsion' ? '' : 'none';
      bHeat.style.display = isBen(t) ? '' : 'none'; bFirst.style.display = t === 'timed' ? '' : 'none';
      bHeat.textContent = inB ? 'Take the tube out of the water bath' : 'Put the tube in the water bath';
      bSample.disabled = busy; bReag.disabled = off || tb.reagent || inB;
      bAcid.disabled = off || tb.acid || tb.neutral || tb.reagent || inB; bNeut.disabled = off || tb.neutral || tb.reagent || inB;
      bWater.disabled = off || !tb.reagent || tb.wat; bHeat.disabled = off; bFirst.disabled = off || !inB || !tb.reagent || tb.first != null; bRec.disabled = off;
    }
    var bSample = b.action('Put the sample in a clean test-tube', function () {
      if (busy) return;
      if (tb && tb.inBath) T.pause();
      T.reset();
      tb = { food: food(cFood()), test: cTest(), vol: 0, added: [], sample: false, reagent: false, wat: false, acid: false, neutral: false, boiled: 0, heatT: 0, inBath: false, pos: 0, mixK: 0, dropK: -1, dropCol: '', fizz: 0, shake: 0, first: null, L: 0, t1: 0, t2: 0, done: false };
      b.note('');
      tw(700, function (k) { tb.vol = 2 * k; }, function () { tb.sample = true; b.note('The clean test-tube now holds 2 cm³ of the sample: ' + tb.food.name + '. Now carry out the test.'); });
    }, { gold: true, id: 'sample' });
    var bAcid = b.action('Add dilute hydrochloric acid', function () {
      if (busy || !tb) return;
      drip('hcl', 'dilute HCl', 1, css(CLEAR), function () { tb.acid = true; T.reset(); b.note('1 cm³ of dilute hydrochloric acid added. Heat the tube in the boiling water bath for 2 minutes to hydrolyse any non-reducing sugar.'); });
    }, { id: 'acid' });
    var bNeut = b.action('Add sodium hydrogencarbonate', function () {
      if (busy || !tb) return;
      drip('nahco3', 'NaHCO₃', 0.5, 'rgba(240,240,240,.9)', function () {
        tb.neutral = true;
        if (tb.acid) { tw(1800, function (k) { tb.fizz = 1 - k; }, function () { tb.fizz = 0; }); b.note('The mixture fizzes as the sodium hydrogencarbonate neutralises the acid. When the fizzing stops, the acid has been neutralised. Now add Benedict’s solution.'); }
        else b.note('Sodium hydrogencarbonate added. There is no fizzing, because there is no acid in the tube.');
      });
    }, { id: 'neutral' });
    function kinetics() {
      var Lf = tb.food.rs || 0;
      if (tb.test === 'nonred') { Lf = Math.max(Lf, (tb.food.nrs || 0) * (tb.acid ? Math.min(1, tb.boiled / 90) : 0)); if (tb.acid && !tb.neutral) Lf = 0; }
      tb.L = Lf < 0.5 ? 0 : Lf; tb.heatT = 0;
      if (tb.L) { tb.t1 = (50 / Math.pow(Math.pow(2, tb.L - 2), 0.6) + 8) * (1 + b.noise(0.03)); tb.t2 = tb.t1 + 30; }
    }
    var bReag = b.action('Add iodine solution', function () {
      if (busy || !tb) return;
      var t = tb.test;
      if (t === 'iodine') drip('iodine', 'iodine solution', 0.3, css(IOD_NEG), function () { tb.reagent = true; tw(2200, function (k) { tb.mixK = k; }); });
      else if (isBen(t)) drip('benedict', 'Benedict’s solution', 2, css(BEN[0]), function () {
        tb.reagent = true; kinetics(); T.reset();
        tw(800, function (k) { tb.mixK = k; }, function () { b.note(t === 'timed' ? '2 cm³ of Benedict’s solution added. Put the tube in the water bath and watch it closely. Press “The colour has started to change” as soon as you see the blue colour change.' : '2 cm³ of Benedict’s solution added. The mixture is blue.'); });
      });
      else if (t === 'biuret') drip('biuret', 'biuret solution', 2, css(BIU_NEG), function () { tb.reagent = true; tw(2400, function (k) { tb.mixK = k; }); });
      else if (t === 'emulsion') drip('ethanol', 'ethanol', 2, css(CLEAR), function () { tb.reagent = true; tw(900, function (k) { tb.shake = k; }, function () { tb.shake = 0; b.note('The sample has been shaken with 2 cm³ of ethanol. Any fat dissolves in the ethanol. Now pour the ethanol into water.'); }); });
      else if (t === 'dcpip') drip('dcpip', 'DCPIP solution', 1, css(DBLUE), function () { tb.reagent = true; tw(2600, function (k) { tb.mixK = k; }); });
    }, { id: 'reagent' });
    var bWater = b.action('Pour the ethanol into water', function () {
      if (busy || !tb) return;
      active = 'water'; tb.wat = true; tb.added = ['the ethanol, poured into 2 cm³ of water']; tb.mixK = 0;
      tw(1600, function (k) { tb.mixK = k; }, function () { active = ''; });
    }, { id: 'water' });
    var bHeat = b.action('Put the tube in the water bath', function () {
      if (busy || !tb) return;
      if (!tb.inBath) tw(600, function (k) { tb.pos = k; }, function () { tb.inBath = true; T.start(); });
      else {
        T.pause(); tb.inBath = false;
        tw(600, function (k) { tb.pos = 1 - k; }, function () {
          if (tb.reagent && isBen(tb.test)) b.note(tb.heatT < 115 && (!tb.L || tb.heatT < tb.t2) ? 'You heated the tube for only ' + Math.round(tb.heatT) + ' s. Heat it for at least 2 minutes so that any colour change is complete.' : 'The tube has been heated for ' + Math.round(tb.heatT) + ' s. Record what you see.', tb.heatT < 115 && (!tb.L || tb.heatT < tb.t2) ? 'gold' : '');
          else if (tb.acid && !tb.neutral) b.note(tb.boiled < 90 ? 'The tube was heated with the acid for only ' + Math.round(tb.boiled) + ' s. Hydrolysis may not be complete: heat for 2 minutes.' : 'The sample has been heated with acid for ' + Math.round(tb.boiled) + ' s. Now neutralise the acid with sodium hydrogencarbonate.', tb.boiled < 90 ? 'gold' : '');
        });
      }
    }, { id: 'heat' });
    var bFirst = b.action('The colour has started to change: note the time', function () {
      if (busy || !tb || !tb.inBath) return;
      if (prog() < 0.12) { b.note('There is no colour change yet. The mixture is still blue. Keep watching.'); return; }
      tb.first = T.t(); b.note('First colour change noted at ' + Math.round(tb.first) + ' s. Leave the tube in the water bath until 2 minutes have passed, then take it out and record the final colour.', 'ok');
      sync();
    }, { id: 'first' });
    function observe() {
      var f = tb.food, t = tb.test, o = { ok: 1, note: 'Observation recorded. Now type your conclusion for this row in the table.', kind: 'ok', p: 0 };
      if (!tb.reagent) { b.note(t === 'emulsion' ? 'Add the ethanol first.' : 'Add the ' + (isBen(t) ? 'Benedict’s solution' : t === 'dcpip' ? 'DCPIP solution' : t + ' solution') + ' before you record an observation.', 'gold'); return null; }
      if (t === 'iodine') o.text = f.starch ? 'Iodine solution turns from orange-brown to blue-black' : 'Iodine solution remains orange-brown';
      else if (t === 'biuret') o.text = f.prot > 1 ? 'Biuret solution turns from blue to purple' : f.prot ? 'Biuret solution turns from blue to pale purple (lilac)' : 'Biuret solution remains blue';
      else if (t === 'dcpip') o.text = f.vitc ? 'The blue DCPIP solution is decolourised (turns colourless)' : 'The DCPIP solution is not decolourised: it remains blue';
      else if (t === 'emulsion') {
        if (!tb.wat) { b.note('The test is not finished. Pour the ethanol into water, then look for a cloudy white emulsion.', 'gold'); return null; }
        o.text = f.fat ? 'A cloudy white emulsion forms' : 'The liquid remains clear: no emulsion forms';
      } else {
        var p = prog(), n = p < 0.5 ? 0 : Math.min(4, Math.round(p)), full = tb.L ? tb.heatT >= tb.t2 : tb.heatT >= 115, secs = Math.round(tb.heatT);
        o.p = p; o.text = n ? 'Benedict’s solution turns from blue to ' + BEN_NAME[n] + (n === 4 ? '; a brick-red precipitate forms' : '') : 'Benedict’s solution remains blue';
        if (!secs) { o.text += ' (not heated)'; o.ok = 0; o.kind = 'bad'; o.note = 'Benedict’s solution reacts with a reducing sugar only when it is heated. Without heat it stays blue whatever the sample contains, so this result cannot be used. Repeat the test and heat the tube.'; }
        else if (!full && !n) { o.text += ' (heated for only ' + secs + ' s)'; o.ok = 0; o.kind = 'gold'; o.note = 'The tube was heated for only ' + secs + ' s, so a slow colour change could have been missed. This result cannot be used. Repeat the test and heat for at least 2 minutes.'; }
        else if (!full) { o.kind = 'gold'; o.note = 'Recorded, but the colour was still changing when you took the tube out. Heat for at least 2 minutes to see the final colour.'; }
        if (t === 'nonred') {
          if (!tb.acid) { o.text = 'Not heated with acid: ' + o.text; o.ok = 0; o.kind = 'bad'; o.note = 'You did not heat the sample with acid, so this is only the ordinary Benedict’s test. A non-reducing sugar must be hydrolysed with acid first. Repeat the test.'; }
          else if (!tb.neutral) { o.text = 'Acid not neutralised: Benedict’s solution remains blue'; o.ok = 0; o.kind = 'bad'; o.note = 'The acid was not neutralised. Benedict’s solution only works in alkaline conditions, so it stays blue. Repeat the test and add sodium hydrogencarbonate before the Benedict’s solution.'; }
          else if (tb.boiled < 90) { o.text = 'Heated with acid for only ' + Math.round(tb.boiled) + ' s: ' + o.text; o.ok = 0; o.kind = 'gold'; o.note = 'The sample was heated with acid for only ' + Math.round(tb.boiled) + ' s, so hydrolysis may not be complete. This result cannot be used. Repeat and heat with the acid for 2 minutes.'; }
          else if (o.ok) o.text = 'After heating with acid and neutralising: ' + o.text;
        }
        if (t === 'timed' && o.ok && tb.L && tb.first == null) { o.kind = 'gold'; o.note = 'Recorded, but you did not note the time of the first colour change, so this row has no time.'; }
      }
      return o;
    }
    var bRec = b.action('Record the observation', function () {
      if (busy || !tb) return;
      if (tb.inBath) { b.note('Take the tube out of the water bath first, so that you can see the colour clearly.', 'gold'); return; }
      var o = observe(); if (!o) return;
      var row = { sample: tb.food.name, test: test(tb.test).short, obs: o.text, concl: '', sid: tb.food.id, tid: tb.test, ok: o.ok, p: o.p };
      if (isA) { row.time = tb.test === 'timed' && tb.first != null ? Math.round(tb.first) : null; if (tb.test === 'timed' && tb.food.conc) row.conc = tb.food.conc; }
      if (b.record(row) === false) return;
      tb.done = true; b.note(o.note, o.kind); sync();
    }, { id: 'record' });
    T = b.timer({ label: 'Time in the water bath', speed: 10, onTick: function (t) { if (!tb || !tb.inBath) return; if (tb.reagent) tb.heatT = t; else if (tb.acid && !tb.neutral) tb.boiled = t; } });
    b.onReset(function () { ticks = {}; marked = false; discard(); });

    /* ---------- results ---------- */
    var cols = [{ id: 'sample', head: 'Sample', text: true }, { id: 'test', head: 'Test', text: true }, { id: 'obs', head: 'Observation', text: true }];
    if (isA) cols.push({ id: 'time', head: 'Time to first change / s', dp: 0 });
    cols.push({ id: 'concl', head: 'Conclusion', edit: true, placeholder: 'e.g. starch present' });
    b.table({ columns: cols, empty: 'No results yet. Put a sample in a test-tube, carry out a test and record the observation.' });
    if (isA) b.graph({ title: 'Time to first colour change against glucose concentration', x: function (r) { return r.tid === 'timed' && r.ok && !(food(r.sid) || {}).unknown ? parseFloat(r.conc) : NaN; }, y: 'time', xLabel: 'concentration of glucose / %', yLabel: 'time to first colour change / s', fit: 'smooth' });
    function estimate(pts, t) {
      var i, a, c;
      for (i = 0; i < pts.length - 1; i++) { a = pts[i]; c = pts[i + 1]; if ((t <= a.t && t >= c.t) || (t >= a.t && t <= c.t)) { if (a.t === c.t) return { lo: a, hi: c, c: (a.c + c.c) / 2 }; return { lo: a, hi: c, c: Math.exp(Math.log(a.c) + (Math.log(t) - Math.log(a.t)) / (Math.log(c.t) - Math.log(a.t)) * (Math.log(c.c) - Math.log(a.c))) }; } }
      return t > pts[0].t ? { below: pts[0] } : { above: pts[pts.length - 1] };
    }
    b.conclusion(function (rows) {
      if (!rows.length) return '<span class="muted">Record your observations. ' + (isA ? 'Your estimates for solutions X and Y appear here once you have timed three or more glucose standards.' : 'Then type a conclusion for each row and use the quick check.') + '</span>';
      var n = {}, h; rows.forEach(function (r) { n[r.sid] = 1; });
      h = 'You have recorded ' + rows.length + (rows.length === 1 ? ' test' : ' tests') + ' on ' + Object.keys(n).length + (Object.keys(n).length === 1 ? ' sample' : ' samples') + '. Type a conclusion for each row, for example “starch present” or “no reducing sugar”.';
      if (!n.water) h += ' Test distilled water with each reagent too. It is the control: it shows what a negative result looks like.';
      if (!isA) return h;
      var by = {}, pts, out = [];
      rows.forEach(function (r) { var f = food(r.sid); if (r.tid === 'timed' && r.ok && f && !f.unknown && r.conc > 0 && r.time > 0) (by[r.conc] = by[r.conc] || []).push(parseFloat(r.time)); });
      pts = Object.keys(by).map(Number).sort(function (p, q) { return p - q; }).map(function (c) { return { c: c, t: by[c].reduce(function (s, v) { return s + v; }, 0) / by[c].length }; });
      h += '<br><br><strong>Semi-quantitative Benedict’s test</strong><br>';
      if (pts.length < 3) return h + '<span class="muted">Time the first colour change for at least three glucose standards (you have ' + pts.length + '), then time solutions X and Y.</span>';
      ['x', 'y'].forEach(function (id) {
        var f = food(id), ts = rows.filter(function (r) { return r.sid === id && r.tid === 'timed' && r.ok && r.time > 0; }).map(function (r) { return parseFloat(r.time); });
        if (!ts.length) return;
        var t = ts.reduce(function (s, v) { return s + v; }, 0) / ts.length, e = estimate(pts, t), name = 'Solution ' + id.toUpperCase();
        if (e.below) out.push(name + ': first colour change at ' + t.toFixed(0) + ' s, slower than your ' + e.below.c.toFixed(1) + '% standard (' + e.below.t.toFixed(0) + ' s). Its concentration is <b>less than ' + e.below.c.toFixed(1) + '%</b>. Time a more dilute standard to narrow this down. It was made up as ' + f.conc.toFixed(1) + '%.');
        else if (e.above) out.push(name + ': first colour change at ' + t.toFixed(0) + ' s, faster than your ' + e.above.c.toFixed(1) + '% standard (' + e.above.t.toFixed(0) + ' s). Its concentration is <b>more than ' + e.above.c.toFixed(1) + '%</b>. Time a more concentrated standard to narrow this down. It was made up as ' + f.conc.toFixed(1) + '%.');
        else out.push(name + ': first colour change at ' + t.toFixed(0) + ' s. This lies between your ' + e.lo.c.toFixed(1) + '% standard (' + e.lo.t.toFixed(0) + ' s) and your ' + e.hi.c.toFixed(1) + '% standard (' + e.hi.t.toFixed(0) + ' s), so reading across on your curve gives about <b>' + e.c.toFixed(1) + '% glucose</b>. The solution was made up as ' + f.conc.toFixed(1) + '%, so your estimate is ' + (Math.abs(e.c - f.conc) < 0.05 ? 'correct to 1 decimal place' : Math.abs(e.c - f.conc).toFixed(1) + '% ' + (e.c > f.conc ? 'too high' : 'too low')) + '.');
      });
      return h + (out.length ? out.join('<br>') + '<br><span class="muted">The estimate is only approximate: judging the first colour change by eye is subjective. Compare the final colour of each solution with your colour standards as a second check.</span>' : 'Your calibration curve is ready. Now time solution X or solution Y in the same way and its concentration is estimated here.');
    });

    /* ---------- quick check: which nutrients does each food contain? ---------- */
    var chk = b.panel('Quick check: which nutrients does each food contain?');
    function results() {
      var m = {};
      b.rows().forEach(function (r) { var f = food(r.sid), t = test(r.tid); if (!r.ok || !f || !t || f.conc) return; m[f.id] = m[f.id] || {}; m[f.id][t.nut] = r; });
      return m;
    }
    function usable(m, id, nut) { return !!m[id][nut] && (nut !== 'nrs' || (!!m[id].rs && m[id].rs.p < 0.5)); }
    function renderCheck() {
      var m = results(), list = foods.filter(function (f) { return m[f.id]; }), nuts = NUTS[lv], h, right = 0, total = 0, wrong = [];
      if (!list.length) { chk.innerHTML = '<p class="small muted" style="margin:0">Record at least one valid test on a food. Then tick the nutrients your results show it contains, and the lab marks your answers.</p>'; return; }
      h = '<p class="small muted" style="margin:0">Tick each nutrient that your results show is present. Leave the box empty if the test was negative. Only tests you have recorded can be answered.</p>';
      list.forEach(function (f) {
        h += '<div style="display:grid;gap:6px;padding-top:10px;border-top:1px solid var(--rim)"><b style="font-size:.9rem">' + esc(f.name) + '</b><div class="lbActions" style="gap:6px 14px">';
        nuts.forEach(function (nu) {
          var key = f.id + '|' + nu[0], can = usable(m, f.id, nu[0]), truth = (f[nu[0]] || 0) > 0, mark = '';
          if (can && marked) { total++; if (!!ticks[key] === truth) { right++; mark = ' <span style="color:var(--ok)">✓</span>'; } else { mark = ' <span style="color:var(--bad)">✗</span>'; wrong.push({ f: f, nu: nu, truth: truth, r: m[f.id][nu[0]] }); } }
          h += '<label class="lbCheck"' + (can ? '' : ' style="opacity:.4" title="' + (nu[0] === 'nrs' && m[f.id].nrs ? 'This can only be decided when the ordinary Benedict’s test on the sample is negative' : 'Not tested yet') + '"') + '><input type="checkbox" data-k="' + esc(key) + '"' + (can && ticks[key] ? ' checked' : '') + (can ? '' : ' disabled') + '> ' + nu[1] + mark + '</label>';
        });
        h += '</div></div>';
      });
      h += '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-mark">Mark my answers</button></div>';
      if (marked) {
        h += '<div class="lbNote ' + (wrong.length ? 'gold' : 'ok') + '"><b>' + right + ' out of ' + total + ' correct.</b>' + wrong.map(function (w) {
          return '<br>' + esc(w.f.name) + ', ' + w.nu[1] + ': ' + (w.nu[0] === 'nrs' ? 'Benedict’s solution stayed blue before hydrolysis. ' : '') + 'Your observation was “' + esc(w.r.obs) + '”, so ' + w.nu[1] + ' is ' + (w.truth ? 'present' : 'not present') + '.';
        }).join('') + (wrong.length ? '' : ' Every conclusion matches your observations.') + '</div>';
      }
      if (isA) h += '<p class="small muted" style="margin:0">A non-reducing sugar can be identified only when the ordinary Benedict’s test on the sample is negative and the test after acid hydrolysis is positive.</p>';
      chk.innerHTML = h;
    }
    chk.addEventListener('change', function (e) { var k = e.target && e.target.getAttribute('data-k'); if (!k) return; ticks[k] = e.target.checked; if (marked) { marked = false; renderCheck(); } });
    chk.addEventListener('click', function (e) { if (e.target && e.target.id === 'lb-mark') { marked = true; renderCheck(); } });
    b.onChange = function () { marked = false; renderCheck(); };
    renderCheck();

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 246, y: 140, w: 58, h: 208, tip: 'Touch to put the sample in the tube', onTap: function () { tapBtn('sample'); } });
    b.hotspot({ x: 420, y: 210, w: 170, h: 150, tip: 'Touch to put the tube in the water bath', onTap: function () { tapBtn('heat'); } });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Colours are judged by eye.', ok: 1, why: 'Green, yellow and orange in the Benedict’s test are easy to confuse.' },
        { t: 'The tests only show that a substance is present, or roughly how much.', ok: 1, why: 'They are qualitative or semi-quantitative.' },
        { t: 'A coloured food can hide the colour change.', ok: 1, why: 'The result is hard to see.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Benedict’s solution is blue.', ok: 0, why: 'Its colour is what changes in a positive test.' },
        { t: 'A water bath was used.', ok: 0, why: 'A water bath is the safe way to heat the tubes.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Compare with colour standards made from solutions of known concentration.', ok: 1, why: 'The amount can then be estimated.' },
        { t: 'Use a colorimeter on the filtered solution.', ok: 1, why: 'The colour is measured objectively.' },
        { t: 'Use the same volumes and the same heating time for every sample.', ok: 1, why: 'The results can be compared fairly.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Heat each tube for a different time.', ok: 0, why: 'Heating time must be the same for a fair comparison.' },
        { t: 'Use more Benedict’s solution for the samples that stay blue.', ok: 0, why: 'The volume must be the same for every sample.' }
      ] }
    ] });
    b.questions(isA ? [
      { q: 'Explain why sucrose gives a positive Benedict’s test only after it has been boiled with dilute hydrochloric acid.', a: 'Sucrose is a non-reducing sugar, so it cannot reduce the copper(II) ions in Benedict’s solution. Boiling with acid hydrolyses the glycosidic bond, giving glucose and fructose. Both are reducing sugars, so after neutralising they reduce Benedict’s solution and a brick-red precipitate of copper(I) oxide forms.', marks: 3 },
      { q: 'Why is sodium hydrogencarbonate added before the Benedict’s solution in the non-reducing sugar test?', a: 'To neutralise the hydrochloric acid. Benedict’s solution works only in alkaline conditions, so it would stay blue if the mixture were still acidic.', marks: 2 },
      { q: 'In the semi-quantitative Benedict’s test, state three variables that must be kept the same for every solution tested.', a: 'Any three from: the volume of the sample; the volume and concentration of Benedict’s solution, which must be in excess; the temperature of the water bath; the time of heating before the colours are compared.', marks: 3 },
      { q: 'Timing the first colour change gives only an estimate of the glucose concentration. Explain why, and suggest one improvement.', a: 'Deciding when the colour first changes is a subjective judgement, so the times vary between people and between repeats. The unknown is also found by reading between standards on the curve. Improvements: use a colorimeter to measure the colour of the solution after filtering off the precipitate, use more standards with concentrations closer together, and repeat each timing and take a mean.', marks: 3 }
    ] : [
      { q: 'Describe how to test a food for reducing sugar and state the result of a positive test.', a: 'Add Benedict’s solution to the food in a test-tube and heat the tube in a hot water bath for a few minutes. If a reducing sugar is present the colour changes from blue to green, yellow, orange or brick-red. If the solution stays blue, there is no reducing sugar.', marks: 3 },
      { q: 'Distilled water is tested with every reagent. Explain why.', a: 'It is a control. Water contains none of the nutrients, so it shows the colour of a negative result. A colour change with a food must then be caused by a nutrient in the food and not by the reagent alone.', marks: 2 },
      { q: 'Table sugar (sucrose) tastes sweet, but its solution stays blue in the Benedict’s test. Explain why.', a: 'Benedict’s solution only changes colour with reducing sugars, such as glucose. Sucrose is not a reducing sugar, so the test is negative even though a sugar is present.', marks: 2 },
      { q: 'State two safety precautions for these food tests and give a reason for each.', a: 'Wear eye protection, because the reagents can damage the eyes (biuret solution contains an alkali). Heat the tubes in a water bath and keep ethanol away from naked flames, because ethanol is flammable. Also take care with the hot water bath, which can scald.', marks: 4 }
    ]);
    sync();
  }
});
})();
