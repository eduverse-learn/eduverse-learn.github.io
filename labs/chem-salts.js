/* EduVerse lab: identifying an unknown salt by qualitative analysis.
   Every observation is worded as in the Cambridge "Notes for use in qualitative analysis"
   (IGCSE 0620 / O Level 5070 at level 'o', the 9701 Qualitative analysis notes at level 'a').
   The unknown is remembered in the saved rows (_k, _n), so the lab carries on after it is re-opened. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-salts',
  title: 'Identifying an unknown salt',
  papers: { o: 'Practical Test and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Carry out the tests for cations and anions on an unknown salt X, record what you see, and use your observations to name the salt.', a: 'Use the reactions in the qualitative analysis notes to identify the cation and the anion in an unknown salt X, and explain each observation with an ionic equation.' },
  theory: { o: 'A precipitate (ppt.) is an insoluble solid that forms when two solutions are mixed. Most metal hydroxides are insoluble, so aqueous sodium hydroxide and aqueous ammonia give a precipitate with the cation, for example Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s). The colour of the precipitate, and whether it dissolves in excess, show which cation is present. Each anion has its own test.', a: 'Aqueous sodium hydroxide and aqueous ammonia precipitate insoluble metal hydroxides, for example Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s). Amphoteric hydroxides dissolve in excess sodium hydroxide, and some hydroxides dissolve in excess ammonia by forming a complex ion. Halide ions are identified by the colour of the silver halide and its solubility in aqueous ammonia.' },
  apparatus: { o: ['solution of the unknown salt X', 'test-tubes and a rack', 'dropping pipettes', 'aqueous sodium hydroxide and aqueous ammonia', 'dilute nitric acid', 'aqueous silver nitrate and aqueous barium nitrate', 'limewater and a delivery tube', 'aluminium foil', 'red litmus paper', 'Bunsen burner and a clean nichrome wire'], a: ['solution of the unknown salt X', 'test-tubes and a rack', 'dropping pipettes', 'aqueous sodium hydroxide and aqueous ammonia', 'dilute nitric acid', 'aqueous silver nitrate and aqueous barium nitrate', 'limewater and a delivery tube', 'aluminium foil', 'red litmus paper', 'Bunsen burner', 'filter funnel and filter paper'] },
  method: ['Look at the solution of X and note its colour.', 'Choose a test. Every test starts with a fresh sample of X in a clean test-tube.', 'Carry out each step of the test with the gold button and watch the test-tube.', 'When the test is finished, the observation is added to the table. Type your inference beside it.', 'Do enough tests to be sure of both ions. Then choose the cation and the anion and check your answer.', 'Press "New unknown" for another salt. Your score is kept.'],
  safety: ['Wear eye protection. Aqueous sodium hydroxide and aqueous ammonia are corrosive or irritant.', 'Add each reagent a few drops at a time, then to excess. A precipitate that dissolves in excess is missed if the reagent is added all at once.', 'Use a fresh sample of X for every test.', 'Warm gently and point the test-tube away from people: hot sodium hydroxide can spit.', 'Record what you see (colour, ppt., effervescence), not what you think it is. Write "colourless", not "clear".', 'Silver nitrate stains skin and barium nitrate is harmful: wash your hands after the practical.'],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a', LV = AL ? 'a' : 'o';
    var CLEAR = [186, 212, 236, 0.2], WHITE = [236, 238, 240], LBLUE = [120, 190, 245], GREEN = [88, 140, 96], RBROWN = [150, 66, 34], GGREEN = [112, 142, 124], OFFW = [226, 214, 190],
      CREAM = [240, 226, 176], YELLOW = [242, 216, 80], DBLUE = [36, 58, 190, 0.8], DGREEN = [22, 96, 62, 0.8], BROWN = [122, 74, 36], MILK = [236, 238, 240, 0.9], RED = [226, 70, 86], BLUE = [70, 120, 240], FLAME = [89, 168, 255];
    function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? (c[3] == null ? 1 : c[3]) : a).toFixed(3) + ')'; }
    function mix(p, q, k) { return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, (p[3] == null ? 1 : p[3]) + ((q[3] == null ? 1 : q[3]) - (p[3] == null ? 1 : p[3])) * k]; }
    function paler(c, f) { return [c[0], c[1], c[2], Math.max(CLEAR[3], c[3] * f)]; }

    /* cations: p = ppt. colour, x = 'sol' (dissolves in excess) or 'ins', xs = colour of the solution in excess, air = turns brown in air (1 slowly, 2 quickly) */
    var NOPPT = { o: 'no ppt.', a: 'no ppt.' };
    var CATS = {
      Al: { n: 'aluminium', f: 'Al³⁺', sol: CLEAR, look: 'colourless', eq: 'Al³⁺(aq) + 3OH⁻(aq) → Al(OH)₃(s)',
        naoh: { p: WHITE, x: 'sol', o: 'white ppt., soluble in excess, giving a colourless solution', a: 'white ppt. soluble in excess' },
        nh3: { p: WHITE, x: 'ins', o: 'white ppt., insoluble in excess', a: 'white ppt. insoluble in excess' },
        use: ['naoh', 'nh3'], why: { o: 'Zinc ions give the same result with sodium hydroxide, but the zinc ppt. also dissolves in excess aqueous ammonia.', a: 'Aluminium hydroxide is amphoteric, so it dissolves in excess sodium hydroxide: Al(OH)₃(s) + OH⁻(aq) → [Al(OH)₄]⁻(aq). Zinc hydroxide does the same, but it also dissolves in excess aqueous ammonia.' } },
      NH4: { n: 'ammonium', f: 'NH₄⁺', sol: CLEAR, look: 'colourless', eq: 'NH₄⁺(aq) + OH⁻(aq) → NH₃(g) + H₂O(l)', naoh: NOPPT, nh3: NOPPT,
        use: ['warm'], why: { o: 'Ammonia is an alkaline gas, so it turns damp red litmus paper blue. Only ammonium ions give ammonia when warmed with sodium hydroxide alone.', a: 'Ammonia is an alkaline gas, so it turns damp red litmus paper blue. Only ammonium ions give ammonia when warmed with sodium hydroxide alone.' } },
      Ca: { n: 'calcium', f: 'Ca²⁺', sol: CLEAR, look: 'colourless', eq: 'Ca²⁺(aq) + 2OH⁻(aq) → Ca(OH)₂(s)', flame: ['orange-red', [255, 104, 44]],
        naoh: { p: WHITE, x: 'ins', o: 'white ppt., insoluble in excess', a: 'white ppt. insoluble in excess' },
        nh3: AL ? NOPPT : { p: WHITE, faint: true, x: 'ins', o: 'no ppt. or very slight white ppt.' },
        use: AL ? ['naoh', 'nh3'] : ['naoh', 'nh3', 'flame'], why: { o: 'The white ppt. does not dissolve in excess sodium hydroxide, so it is not aluminium or zinc. Aqueous ammonia gives little or no ppt.', a: 'Aqueous ammonia does not contain enough hydroxide ions to precipitate calcium hydroxide. Magnesium ions give a white ppt. with both reagents.' } },
      Cu: { n: 'copper(II)', f: 'Cu²⁺', sol: [56, 146, 240, 0.6], look: 'blue', eq: 'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s)', flame: ['blue-green', [70, 226, 176]],
        naoh: { p: LBLUE, x: 'ins', o: 'light blue ppt., insoluble in excess', a: 'pale blue ppt. insoluble in excess' },
        nh3: { p: LBLUE, x: 'sol', xs: DBLUE, o: 'light blue ppt., soluble in excess, giving a dark blue solution', a: 'blue ppt. soluble in excess giving dark blue solution' },
        use: AL ? ['naoh', 'nh3'] : ['naoh', 'nh3', 'flame'], why: { o: 'The light blue ppt. is copper(II) hydroxide. No other cation in the notes gives a dark blue solution with excess aqueous ammonia.', a: 'In excess ammonia the ppt. dissolves by ligand exchange to give the dark blue complex ion [Cu(NH₃)₄(H₂O)₂]²⁺(aq).' } },
      Fe2: { n: 'iron(II)', f: 'Fe²⁺', sol: [150, 208, 150, 0.42], look: 'pale green', eq: 'Fe²⁺(aq) + 2OH⁻(aq) → Fe(OH)₂(s)',
        naoh: { p: GREEN, x: 'ins', air: 1, o: 'green ppt., insoluble in excess, ppt. turns brown near surface on standing', a: 'green ppt. turning brown on contact with air, insoluble in excess' },
        nh3: { p: GREEN, x: 'ins', air: 1, o: 'green ppt., insoluble in excess, ppt. turns brown near surface on standing', a: 'green ppt. turning brown on contact with air, insoluble in excess' },
        use: ['naoh', 'nh3'], why: { o: 'The green ppt. is iron(II) hydroxide. It turns brown at the surface because oxygen in the air oxidises it to iron(III) hydroxide.', a: 'The green ppt. is iron(II) hydroxide. Oxygen in the air oxidises it to red-brown iron(III) hydroxide at the surface.' } },
      Fe3: { n: 'iron(III)', f: 'Fe³⁺', sol: [222, 168, 48, 0.6], look: 'yellow', eq: 'Fe³⁺(aq) + 3OH⁻(aq) → Fe(OH)₃(s)',
        naoh: { p: RBROWN, x: 'ins', o: 'red-brown ppt., insoluble in excess', a: 'red-brown ppt. insoluble in excess' },
        nh3: { p: RBROWN, x: 'ins', o: 'red-brown ppt., insoluble in excess', a: 'red-brown ppt. insoluble in excess' },
        use: ['naoh', 'nh3'], why: { o: 'The red-brown ppt. is iron(III) hydroxide. No other cation in the notes gives a red-brown ppt.', a: 'The red-brown ppt. is iron(III) hydroxide. No other cation in the notes gives a red-brown ppt. straight away.' } },
      Zn: { n: 'zinc', f: 'Zn²⁺', sol: CLEAR, look: 'colourless', eq: 'Zn²⁺(aq) + 2OH⁻(aq) → Zn(OH)₂(s)',
        naoh: { p: WHITE, x: 'sol', o: 'white ppt., soluble in excess, giving a colourless solution', a: 'white ppt. soluble in excess' },
        nh3: { p: WHITE, x: 'sol', o: 'white ppt., soluble in excess, giving a colourless solution', a: 'white ppt. soluble in excess' },
        use: ['naoh', 'nh3'], why: { o: 'Aluminium ions give the same result with sodium hydroxide, but the aluminium ppt. does not dissolve in excess aqueous ammonia.', a: 'Zinc hydroxide is amphoteric, so it dissolves in excess sodium hydroxide as [Zn(OH)₄]²⁻(aq). It also dissolves in excess ammonia as the complex ion [Zn(NH₃)₄]²⁺(aq), which aluminium hydroxide does not.' } },
      Li: { n: 'lithium', f: 'Li⁺', sol: CLEAR, look: 'colourless', flame: ['red', [255, 60, 70]], naoh: NOPPT, nh3: NOPPT, use: ['flame', 'naoh'], why: { o: 'No ppt. with sodium hydroxide rules out the cations that form insoluble hydroxides. The red flame shows lithium.' } },
      Na: { n: 'sodium', f: 'Na⁺', sol: CLEAR, look: 'colourless', flame: ['yellow', [255, 206, 40]], naoh: NOPPT, nh3: NOPPT, use: ['flame', 'naoh'], why: { o: 'No ppt. with sodium hydroxide rules out the cations that form insoluble hydroxides. The yellow flame shows sodium.' } },
      K: { n: 'potassium', f: 'K⁺', sol: CLEAR, look: 'colourless', flame: ['lilac', [196, 150, 255]], naoh: NOPPT, nh3: NOPPT, use: ['flame', 'naoh'], why: { o: 'No ppt. with sodium hydroxide rules out the cations that form insoluble hydroxides. The lilac flame shows potassium.' } },
      Mg: { n: 'magnesium', f: 'Mg²⁺', sol: CLEAR, look: 'colourless', eq: 'Mg²⁺(aq) + 2OH⁻(aq) → Mg(OH)₂(s)',
        naoh: { p: WHITE, x: 'ins', a: 'white ppt. insoluble in excess' }, nh3: { p: WHITE, x: 'ins', a: 'white ppt. insoluble in excess' },
        use: ['naoh', 'nh3'], why: { a: 'Magnesium hydroxide is basic, not amphoteric, so it does not dissolve in excess sodium hydroxide (aluminium and zinc hydroxides do). Calcium ions give no ppt. with aqueous ammonia.' } },
      Mn: { n: 'manganese(II)', f: 'Mn²⁺', sol: [244, 196, 206, 0.24], look: 'very pale pink', eq: 'Mn²⁺(aq) + 2OH⁻(aq) → Mn(OH)₂(s)',
        naoh: { p: OFFW, x: 'ins', air: 2, a: 'off-white ppt. rapidly turning brown on contact with air, insoluble in excess' }, nh3: { p: OFFW, x: 'ins', air: 2, a: 'off-white ppt. rapidly turning brown on contact with air, insoluble in excess' },
        use: ['naoh', 'nh3'], why: { a: 'The off-white ppt. is manganese(II) hydroxide. Oxygen in the air quickly oxidises it to a brown manganese compound with a higher oxidation state.' } },
      Cr: { n: 'chromium(III)', f: 'Cr³⁺', sol: [44, 132, 92, 0.62], look: 'green', eq: 'Cr³⁺(aq) + 3OH⁻(aq) → Cr(OH)₃(s)',
        naoh: { p: GGREEN, x: 'sol', xs: DGREEN, a: 'grey-green ppt. soluble in excess giving dark green solution' }, nh3: { p: GGREEN, x: 'ins', a: 'grey-green ppt. insoluble in excess' },
        use: ['naoh', 'nh3'], why: { a: 'Chromium(III) hydroxide is amphoteric: it dissolves in excess sodium hydroxide to give a dark green solution. The green ppt. from iron(II) ions does not dissolve and turns brown in air.' } }
    };
    var ANS = {
      CO3: { n: 'carbonate', f: 'CO₃²⁻', use: 'acid', eq: 'CO₃²⁻(aq) + 2H⁺(aq) → CO₂(g) + H₂O(l)', why: 'Carbonates react with dilute acids to give carbon dioxide.' },
      Cl: { n: 'chloride', f: 'Cl⁻', use: 'ag', p: WHITE, pn: 'white', eq: 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)', nh3: [0, 'soluble in aqueous ammonia'], why: 'The white ppt. is silver chloride.' },
      Br: { n: 'bromide', f: 'Br⁻', use: 'ag', p: CREAM, pn: 'cream', eq: 'Ag⁺(aq) + Br⁻(aq) → AgBr(s)', nh3: [0.45, 'partially soluble in aqueous ammonia'], why: 'The cream ppt. is silver bromide.' },
      I: { n: 'iodide', f: 'I⁻', use: 'ag', p: YELLOW, pn: AL ? 'pale yellow' : 'yellow', eq: 'Ag⁺(aq) + I⁻(aq) → AgI(s)', nh3: [0.9, 'insoluble in aqueous ammonia'], why: 'The ' + (AL ? 'pale yellow' : 'yellow') + ' ppt. is silver iodide.' },
      NO3: { n: 'nitrate', f: 'NO₃⁻', use: 'al', why: 'Aluminium in warm sodium hydroxide reduces nitrate ions to ammonia. The result counts only because X gives no ammonia with sodium hydroxide alone.' },
      SO4: { n: 'sulfate', f: 'SO₄²⁻', use: 'ba', eq: 'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)', why: 'The white ppt. is barium sulfate, which does not dissolve in dilute acid.' }
    };
    /* the bank of unknown salts: key, cation, anion, name, formula, levels */
    var BANK = [
      ['CuSO4', 'Cu', 'SO4', 'copper(II) sulfate', 'CuSO₄', 'oa'], ['CuCl2', 'Cu', 'Cl', 'copper(II) chloride', 'CuCl₂', 'oa'], ['FeSO4', 'Fe2', 'SO4', 'iron(II) sulfate', 'FeSO₄', 'oa'],
      ['FeCl3', 'Fe3', 'Cl', 'iron(III) chloride', 'FeCl₃', 'oa'], ['FeNO3', 'Fe3', 'NO3', 'iron(III) nitrate', 'Fe(NO₃)₃', 'a'], ['ZnNO3', 'Zn', 'NO3', 'zinc nitrate', 'Zn(NO₃)₂', 'oa'],
      ['ZnSO4', 'Zn', 'SO4', 'zinc sulfate', 'ZnSO₄', 'oa'], ['AlSO4', 'Al', 'SO4', 'aluminium sulfate', 'Al₂(SO₄)₃', 'oa'], ['AlNO3', 'Al', 'NO3', 'aluminium nitrate', 'Al(NO₃)₃', 'oa'],
      ['CaCl2', 'Ca', 'Cl', 'calcium chloride', 'CaCl₂', 'oa'], ['CaNO3', 'Ca', 'NO3', 'calcium nitrate', 'Ca(NO₃)₂', 'oa'], ['NH4CO3', 'NH4', 'CO3', 'ammonium carbonate', '(NH₄)₂CO₃', 'oa'],
      ['NH4Cl', 'NH4', 'Cl', 'ammonium chloride', 'NH₄Cl', 'oa'], ['Na2CO3', 'Na', 'CO3', 'sodium carbonate', 'Na₂CO₃', 'o'], ['NaBr', 'Na', 'Br', 'sodium bromide', 'NaBr', 'o'],
      ['KI', 'K', 'I', 'potassium iodide', 'KI', 'o'], ['KNO3', 'K', 'NO3', 'potassium nitrate', 'KNO₃', 'o'], ['LiCl', 'Li', 'Cl', 'lithium chloride', 'LiCl', 'o'],
      ['NH4I', 'NH4', 'I', 'ammonium iodide', 'NH₄I', 'a'], ['MgSO4', 'Mg', 'SO4', 'magnesium sulfate', 'MgSO₄', 'a'], ['MgBr2', 'Mg', 'Br', 'magnesium bromide', 'MgBr₂', 'a'],
      ['MnSO4', 'Mn', 'SO4', 'manganese(II) sulfate', 'MnSO₄', 'a'], ['MnCl2', 'Mn', 'Cl', 'manganese(II) chloride', 'MnCl₂', 'a'], ['CrCl3', 'Cr', 'Cl', 'chromium(III) chloride', 'CrCl₃', 'a']
    ].filter(function (s) { return s[5].indexOf(LV) >= 0; }).map(function (s) { return { k: s[0], c: s[1], a: s[2], n: s[3], f: s[4] }; });
    var CAT_LIST = AL ? ['Al', 'NH4', 'Ca', 'Cr', 'Cu', 'Fe2', 'Fe3', 'Mg', 'Mn', 'Zn'] : ['Al', 'NH4', 'Ca', 'Cu', 'Fe2', 'Fe3', 'Li', 'K', 'Na', 'Zn'];
    var AN_LIST = ['Br', 'CO3', 'Cl', 'I', 'NO3', 'SO4'];
    var NAOH = 'aqueous sodium hydroxide', NH3 = 'aqueous ammonia', HNO3 = 'dilute nitric acid', LIT = 'damp red litmus paper';
    var TESTS = [
      ['naoh', 'Add aqueous sodium hydroxide: a few drops, then excess', 'Aqueous sodium hydroxide: a few drops, then excess'],
      ['nh3', 'Add aqueous ammonia: a few drops, then excess', 'Aqueous ammonia: a few drops, then excess'],
      ['warm', 'Warm with aqueous sodium hydroxide; test the gas with damp red litmus paper', 'Warmed with aqueous sodium hydroxide; gas tested with damp red litmus paper'],
      ['ag', 'Add dilute nitric acid, then aqueous silver nitrate', 'Dilute nitric acid, then aqueous silver nitrate'],
      ['ba', 'Add dilute nitric acid, then aqueous barium nitrate', 'Dilute nitric acid, then aqueous barium nitrate'],
      ['acid', 'Add dilute acid; test any gas with limewater', 'Dilute nitric acid; any gas passed into limewater'],
      ['al', 'Add aqueous sodium hydroxide and aluminium foil; warm carefully', 'Aqueous sodium hydroxide and aluminium foil, warmed; gas tested with damp red litmus paper']
    ];
    if (!AL) TESTS.push(['flame', 'Flame test', 'Flame test']);
    var TNAME = {}; TESTS.forEach(function (t) { TNAME[t[0]] = t[2]; });

    /* ---------- what each test does to salt s: the steps the student carries out and the observation ---------- */
    function hyd(c, r, excess) {
      var d = c[r];
      if (!d.p) return { liq: paler(c.sol, excess ? 0.5 : 0.85) };
      if (!excess) return { pptC: d.p, pptA: d.faint ? 0.13 : 0.72, liq: paler(c.sol, 0.6), brown: d.air === 2 ? 0.9 : 0 };
      if (d.x === 'sol') return { pptA: 0, liq: d.xs || CLEAR, brown: 0 };
      return { pptC: d.p, pptA: d.faint ? 0.13 : 1, liq: CLEAR, brown: d.air ? (d.air === 2 ? 1 : 0.8) : 0 };
    }
    function ext(o, more) { for (var k in more) o[k] = more[k]; return o; }
    function plan(key, s) {
      var c = CATS[s.c], an = ANS[s.a], fizz = s.a === 'CO3', st = [], obs = '', ammonia;
      if (key === 'naoh' || key === 'nh3') {
        var rg = key === 'naoh' ? NAOH : NH3;
        st.push({ btn: 'Add a few drops of ' + rg, drop: rg, to: ext(hyd(c, key, false), { lvl: 0.27 }) });
        st.push({ btn: 'Add excess ' + rg, drop: rg, ms: c[key].air === 1 ? 3600 : 2200, to: ext(hyd(c, key, true), { lvl: 0.62 }) });
        obs = c[key][LV];
      } else if (key === 'warm') {
        ammonia = s.c === 'NH4';
        st.push({ btn: 'Add ' + NAOH, drop: NAOH, to: ext(hyd(c, 'naoh', false), { lvl: 0.4 }) });
        st.push({ btn: 'Warm gently; hold ' + LIT + ' at the mouth', heat: true, lit: true, ms: 2800, to: { lit: ammonia ? 1 : 0 } });
        obs = ammonia ? 'ammonia produced on warming: ' + LIT + ' turns blue' : LIT + ' stays red: no ammonia produced';
      } else if (key === 'ag' || key === 'ba') {
        var hit = key === 'ag' ? !!an.p : s.a === 'SO4', rg2 = key === 'ag' ? 'aqueous silver nitrate' : 'aqueous barium nitrate';
        st.push({ btn: 'Add ' + HNO3, drop: HNO3, bub: fizz ? 1 : 0, to: { lvl: 0.34, liq: paler(c.sol, 0.85) } });
        st.push({ btn: 'Add ' + rg2, drop: rg2, to: ext({ lvl: 0.46, liq: paler(c.sol, 0.7) }, hit ? { pptC: key === 'ag' ? an.p : WHITE, pptA: 0.9 } : {}) });
        if (hit && key === 'ag' && AL) st.push({ btn: 'Filter and wash the ppt., then add aqueous ammonia to it', drop: NH3, wash: true, ms: 2600, to: { lvl: 0.5, pptA: an.nh3[0], liq: CLEAR } });
        obs = hit ? (key === 'ag' ? an.pn + ' ppt.' + (AL ? ', ' + an.nh3[1] : '') : 'white ppt.' + (AL ? ' (it does not dissolve in the dilute acid)' : '')) : (fizz ? 'effervescence when the acid is added; no ppt. with ' + rg2.replace('aqueous ', '') : 'no ppt.');
      } else if (key === 'acid') {
        st.push({ btn: 'Add ' + HNO3, drop: HNO3, bub: fizz ? 1 : 0, keep: true, to: { lvl: 0.36, liq: paler(c.sol, 0.85) } });
        st.push({ btn: 'Pass any gas into limewater', lime: true, bub: fizz ? 1 : 0, keep: true, ms: 2800, to: { lime: fizz ? 1 : 0 } });
        obs = fizz ? (AL ? 'effervescence; the gas gives a white ppt. with limewater (carbon dioxide produced)' : 'effervescence; the gas turns limewater milky (carbon dioxide produced)') : 'no effervescence; limewater does not change';
      } else if (key === 'al') {
        ammonia = s.a === 'NO3' || s.c === 'NH4';
        st.push({ btn: 'Add ' + NAOH + ' and a piece of aluminium foil', drop: NAOH, foil: true, to: ext(hyd(c, 'naoh', true), { lvl: 0.5 }) });
        st.push({ btn: 'Warm carefully; hold ' + LIT + ' at the mouth', heat: true, lit: true, bub: 0.7, keep: true, ms: 3000, to: { lit: ammonia ? 1 : 0 } });
        obs = ammonia ? 'effervescence; the gas turns ' + LIT + ' blue (ammonia produced)' : 'effervescence from the aluminium; ' + LIT + ' stays red (no ammonia produced)';
      } else {
        st.push({ btn: 'Hold a sample of X on a clean wire in the blue flame', flameTest: true, ms: 1800, to: { flame: c.flame ? c.flame[1] : FLAME } });
        obs = c.flame ? c.flame[0] + ' flame' : 'no characteristic flame colour';
      }
      return { key: key, steps: st, obs: obs };
    }

    /* ---------- state ---------- */
    var salt = BANK[0], num = 1, done = false, cur = null, step = 0, busy = false, V = null, verdictHTML = '';
    function fresh(flame) { return { flameTest: !!flame, lvl: 0.22, liq: salt ? CATS[salt.c].sol.slice() : CLEAR, pptC: WHITE, pptA: 0, brown: 0, bub: 0, lit: 0, lime: 0, flame: FLAME, heat: false, litOn: false, limeOn: false, foil: false, drop: '', dropping: false, wash: false }; }
    function X() { return 'X' + num; }
    function used() { var u = {}; b.rows().forEach(function (r) { if (r._k) u[r._k] = 1; }); return u; }
    function pickSalt() { var u = used(), pool = BANK.filter(function (s) { return !u[s.k] && s !== salt; }); if (!pool.length) pool = BANK.filter(function (s) { return s !== salt; }); return pool[Math.floor(Math.random() * pool.length)]; }
    function testsDone() { var d = {}; b.rows().forEach(function (r) { if (r._n === num && r._t) d[r._t] = 1; }); return d; }

    /* ---------- stage ---------- */
    V = fresh(false);
    b.stageSize(640, 400);
    var TX = 286, TY = 96, TW = 52, TH = 212;
    function tubePath(g, x, y, w, h, inset) { var r = w / 2; g.beginPath(); g.moveTo(x + inset, y); g.lineTo(x + inset, y + h - r); g.arc(x + r, y + h - r, r - inset, Math.PI, 0, true); g.lineTo(x + w - inset, y); }
    function drawTube(g, x, y, w, h, v, t) {
      var top = y + h - (h - 8) * v.lvl, i;
      g.save(); tubePath(g, x, y, w, h, 2); g.closePath(); g.clip();
      g.fillStyle = rgba(v.liq); g.fillRect(x, top, w, y + h - top);
      if (v.pptA > 0.01) {
        g.fillStyle = rgba(v.pptC, 0.9 * Math.min(1, v.pptA)); g.fillRect(x, top + 1, w, y + h - top);
        g.fillStyle = rgba(mix(v.pptC, [255, 255, 255], 0.35), 0.5 * Math.min(1, v.pptA));
        for (i = 0; i < 46; i++) { var sx = x + 4 + ((i * 53) % 97) / 97 * (w - 8), sy = top + 4 + ((i * 31) % 89) / 89 * (y + h - top - 8); g.beginPath(); g.arc(sx, sy, 1 + (i % 3) * 0.6, 0, 6.2832); g.fill(); }
        if (v.brown > 0.01) { var gr = g.createLinearGradient(0, top, 0, top + 34); gr.addColorStop(0, rgba(BROWN, 0.95 * v.brown * Math.min(1, v.pptA))); gr.addColorStop(1, rgba(BROWN, 0)); g.fillStyle = gr; g.fillRect(x, top, w, 34); }
      }
      if (v.foil) { g.translate(x + w / 2, y + h - 30); g.rotate(-0.35); g.fillStyle = '#c9d2dc'; g.fillRect(-13, -3, 26, 6); }
      g.restore();
      if (v.bub > 0) A.bubbles(g, x + 7, top + 2, w - 14, y + h - top - 12, Math.round(16 * v.bub), t);
      g.save(); g.strokeStyle = C.glass; g.lineWidth = 2; tubePath(g, x, y, w, h, 0); g.stroke(); g.restore();
      return top;
    }
    function drawFlame(g, x, y, col, t) {
      var f = 1 + 0.05 * Math.sin(t * 11), h = 118 * f;
      g.save(); g.fillStyle = rgba(col, 0.8); g.beginPath(); g.moveTo(x - 17, y); g.quadraticCurveTo(x - 24, y - h * 0.5, x, y - h); g.quadraticCurveTo(x + 24, y - h * 0.5, x + 17, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(190,230,255,.85)'; g.beginPath(); g.moveTo(x - 7, y); g.quadraticCurveTo(x, y - 46 * f, x + 7, y); g.closePath(); g.fill(); g.restore();
    }
    b.draw(function (g, t) {
      var c = CATS[salt.c], mid = TX + TW / 2;
      A.label(g, 'Unknown salt ' + X(), 20, 24, { color: C.ink, bold: true, size: 14 });
      A.label(g, done ? 'identified: press "New unknown"' : 'a fresh sample for each test', 20, 44, { size: 11 });
      A.flask(g, 44, 226, 96, 118, { level: 0.62, liquid: rgba(c.sol) });
      A.rect(g, 77, 214, 30, 14, C.wood, null, 3);
      A.label(g, 'solution of ' + X(), 92, 360, { align: 'center', color: C.ink });
      A.label(g, c.look + ' solution', 92, 377, { align: 'center', size: 11 });
      if (V.flameTest) {
        A.bunsen(g, 320, 392, { on: false }); drawFlame(g, 320, 346, V.flame, t);
        A.line(g, [[470, 250], [338, 288]], C.metal, 1.6); A.circle(g, 334, 289, 4, null, C.metal); A.rect(g, 468, 243, 60, 10, C.wood, null, 4);
        A.leader(g, 'Bunsen burner, blue flame', 410, 372, 328, 372);
        A.label(g, 'clean nichrome wire', 470, 222, { size: 11 }); A.label(g, 'dipped in ' + X(), 470, 236, { size: 11 });
        return;
      }
      /* clamp, tube and contents */
      A.stand(g, 214, 60, 336, TY + 34, 72); A.rect(g, TX - 6, TY + 27, TW + 12, 14, null, C.metal, 3);
      var top = drawTube(g, TX, TY, TW, TH, V, t);
      A.leader(g, V.wash ? 'washed ppt.' : V.lvl > 0.23 ? 'mixture' : 'sample of ' + X(), TX + TW + 26, TY + TH - 74, TX + TW - 8, TY + TH - 74, { size: 11 });
      if (V.foil) A.leader(g, 'aluminium foil', TX + TW + 26, TY + TH - 26, mid + 10, TY + TH - 30, { size: 11 });
      if (V.heat) { A.bunsen(g, mid, 392, { on: true, size: 1.8 + 0.08 * Math.sin(t * 12) }); A.label(g, 'gentle heat', mid + 30, 370, { size: 11 }); }
      if (V.drop) {
        var py = 26; A.rect(g, mid - 4, py, 8, 44, 'rgba(200,228,255,.22)', C.glass, 2); A.circle(g, mid, py - 6, 9, C.pink);
        A.line(g, [[mid - 3, py + 44], [mid, py + 56], [mid + 3, py + 44]], C.glass, 1.6);
        if (V.dropping) A.drop(g, mid, py + 62 + ((t * 1.9) % 1) * Math.max(10, top - py - 70), 'rgba(200,228,255,.75)');
        A.leader(g, V.drop, mid + 62, py + 18, mid + 6, py + 18, { size: 11, color: C.gold });
      }
      if (V.litOn) {
        A.line(g, [[mid + 60, TY - 44], [mid + 4, TY - 16]], C.metal, 1.6);
        A.rect(g, mid - 6, TY - 30, 12, 30, rgba(mix(RED, BLUE, V.lit)), 'rgba(255,255,255,.35)', 2);
        A.label(g, LIT, mid + 66, TY - 46, { size: 11, color: C.gold });
        A.label(g, V.lit > 0.9 ? 'now blue' : V.lit < 0.1 ? 'red' : 'changing colour', mid + 66, TY - 31, { size: 11 });
      }
      if (V.limeOn) {
        var lx = 468, ly = 150, lw = 40, lh = 150;
        A.rect(g, TX + 4, TY - 8, TW - 8, 16, C.wood, null, 3);
        A.line(g, [[mid, TY + 30], [mid, TY - 40], [lx + lw / 2, TY - 40], [lx + lw / 2, ly + lh - 34]], C.glass, 3);
        A.tube(g, lx, ly, lw, lh, { level: 0.55, liquid: rgba(mix(CLEAR, MILK, V.lime)) });
        if (V.bub > 0) A.bubbles(g, lx + 8, ly + lh * 0.5, lw - 16, lh * 0.36, 6, t);
        A.label(g, 'limewater', lx + lw / 2, ly + lh + 14, { align: 'center', size: 11, color: C.gold });
        A.label(g, V.lime > 0.9 ? 'now milky' : V.lime < 0.1 ? 'colourless' : 'turning milky', lx + lw / 2, ly + lh + 29, { align: 'center', size: 11 });
        A.label(g, 'delivery tube', lx - 20, TY - 54, { align: 'center', size: 11 });
      }
    });

    /* ---------- controls: choose a test, carry out its steps ---------- */
    var cTest = b.control({ id: 'test', label: 'Test to carry out on a fresh sample', type: 'select', options: TESTS.map(function (t) { return [t[0], t[1]]; }), value: 'naoh', onChange: function () { if (cur && step > 0 && step < cur.steps.length && !done) b.note('The last test was not finished, so nothing was recorded. Carry out every step of a test.', 'gold'); else b.note(''); startTest(); } });
    function startTest() { cur = plan(cTest(), salt); step = 0; V = fresh(cur.key === 'flame'); showBtn(); }
    function showBtn() { go.disabled = done || busy; go.textContent = done ? 'This salt has been identified' : !cur ? '' : step >= cur.steps.length ? 'Repeat this test with a fresh sample' : cur.steps[step].btn.replace(/\bX\b/, X()); }
    var go = b.action('', function () {
      if (busy || done) return;
      if (step >= cur.steps.length) { startTest(); b.note(''); return; }
      var s = cur.steps[step], from = { lvl: V.lvl, liq: V.liq, pptA: V.pptA, brown: V.brown, lit: V.lit, lime: V.lime, flame: V.flame }, to = s.to;
      busy = true; b.note('');
      V.drop = s.drop || ''; V.dropping = !!s.drop; V.bub = s.bub || 0;
      if (s.heat) V.heat = true; if (s.lit) V.litOn = true; if (s.lime) V.limeOn = true; if (s.foil) V.foil = true;
      if (s.wash) { V.wash = true; from.lvl = V.lvl = 0.14; from.liq = V.liq = CLEAR; }
      if (to.pptC && V.pptA < 0.01) V.pptC = to.pptC;
      showBtn();
      b.tween(s.ms || 2000, function (k) {
        var e = k * k * (3 - 2 * k), late = Math.max(0, (k - 0.45) / 0.55);
        if (to.lvl != null) V.lvl = from.lvl + (to.lvl - from.lvl) * Math.min(1, k * 1.5);
        if (to.liq) V.liq = mix(from.liq, to.liq, e);
        if (to.pptA != null) V.pptA = from.pptA + (to.pptA - from.pptA) * e;
        if (to.brown != null) V.brown = from.brown + (to.brown - from.brown) * (to.brown >= 1 || from.brown > 0.5 ? e : late * late);
        if (to.lit != null) V.lit = from.lit + (to.lit - from.lit) * late;
        if (to.lime != null) V.lime = from.lime + (to.lime - from.lime) * late;
        if (to.flame) V.flame = mix(from.flame, to.flame, Math.min(1, k * 2.2));
      }, function () {
        busy = false; V.dropping = false; if (!s.keep) V.bub = 0; step++;
        if (step >= cur.steps.length) finish();
        showBtn(); b.redraw();
      });
    }, { gold: true, id: 'step' });
    function finish() {
      b.record({ u: X(), test: TNAME[cur.key], obs: cur.obs, inf: '', _t: cur.key, _k: salt.k, _n: num });
      var sc = document.querySelector('.lbScroll'); if (sc) sc.scrollTop = sc.scrollHeight;
      if (cur.key === 'al' && /blue/.test(cur.obs)) b.note('Ammonia in this test shows nitrate ions only if ' + X() + ' gives no ammonia when it is warmed with sodium hydroxide alone. Do that test as well before you decide.', 'gold');
      else b.note('Observation recorded in the table. Type your inference beside it: which ion does it show, or rule out?', 'ok');
    }

    /* ---------- naming the salt ---------- */
    function opts(list, src) { return '<option value="">choose…</option>' + list.map(function (k) { return '<option value="' + k + '">' + src[k].n + ', ' + src[k].f + '</option>'; }).join(''); }
    var pn = b.panel('Name the salt', 'left');
    pn.innerHTML = '<div class="lbControls"><label class="lbCtl"><span>Cation in the salt</span><select id="lb-cation">' + opts(CAT_LIST, CATS) + '</select></label><label class="lbCtl"><span>Anion in the salt</span><select id="lb-anion">' + opts(AN_LIST, ANS) + '</select></label></div>' +
      '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-check">Check my answer</button><button type="button" class="btn sm" id="lb-new">New unknown</button></div><div class="lbNote" id="lb-verdict" hidden></div>';
    var selC = pn.querySelector('#lb-cation'), selA = pn.querySelector('#lb-anion'), verdictEl = pn.querySelector('#lb-verdict'), checkBtn = pn.querySelector('#lb-check');
    function evidence(s, keys, didIt) {
      return '<ul style="margin:4px 0 4px 18px;padding:0">' + keys.map(function (k) { return '<li>' + TNAME[k] + ': <b>' + plan(k, s).obs + '</b>' + (didIt[k] ? '' : ' <i>(you did not carry out this test)</i>') + '</li>'; }).join('') + '</ul>';
    }
    function explain(s, n, gc, ga) {
      var c = CATS[s.c], an = ANS[s.a], did = {};
      b.rows().forEach(function (r) { if (r._n === n && r._t) did[r._t] = 1; });
      function mark(ok, guess, src) { return ok ? ' <span style="color:' + C.ok + '">✓ correct</span>' : ' <span style="color:' + C.bad + '">✗ you chose ' + (src[guess] ? src[guess].n : 'nothing') + '</span>'; }
      return '<b>X' + n + ' is ' + s.n + ', ' + s.f + '.</b><br>Cation: <b>' + c.n + ', ' + c.f + '</b>' + mark(gc === s.c, gc, CATS) + evidence(s, c.use, did) + c.why[LV] + (c.eq ? ' Equation: ' + c.eq + '.' : '') +
        '<br><br>Anion: <b>' + an.n + ', ' + an.f + '</b>' + mark(ga === s.a, ga, ANS) + evidence(s, [an.use], did) + an.why + (an.eq ? ' Equation: ' + an.eq + '.' : '') +
        (AL && an.p ? ' Silver chloride dissolves in aqueous ammonia, silver bromide is partially soluble and silver iodide is insoluble.' : '');
    }
    function showVerdict() { verdictEl.hidden = !verdictHTML; verdictEl.innerHTML = verdictHTML; checkBtn.disabled = done; }
    checkBtn.addEventListener('click', function () {
      if (done) return;
      if (!selC.value || !selA.value) { b.note('Choose both the cation and the anion before you check.', 'gold'); return; }
      var did = testsDone(), n = Object.keys(did).length;
      if (!n) { b.note('You have not carried out any tests on ' + X() + '. An identification must be based on observations.', 'bad'); return; }
      var okC = selC.value === salt.c, okA = selA.value === salt.a, marks = (okC ? 1 : 0) + (okA ? 1 : 0);
      done = true;
      b.record({ u: X(), test: 'Identification', obs: 'You named ' + X() + ' as ' + CATS[selC.value].n + ' ' + ANS[selA.value].n + ': ' + (marks === 2 ? 'correct.' : (okC ? 'cation correct, anion wrong. ' : okA ? 'cation wrong, anion correct. ' : 'both ions wrong. ') + X() + ' is ' + salt.n + '.'), inf: '', _v: marks, _k: salt.k, _n: num, _c: selC.value, _a: selA.value });
      var sc = document.querySelector('.lbScroll'); if (sc) sc.scrollTop = sc.scrollHeight;
      verdictHTML = explain(salt, num, selC.value, selA.value); showVerdict(); showBtn();
      var missing = CATS[salt.c].use.concat([ANS[salt.a].use]).filter(function (k) { return !did[k] && k !== 'flame'; }).length;
      b.note(marks === 2 ? (missing ? 'Both ions correct. In an exam you also need the observations that prove them: see the tests you missed under "Name the salt".' : 'Both ions correct, and you carried out the tests that prove them.') : 'Not fully correct: ' + marks + ' out of 2. Read the explanation under "Name the salt", then try a new unknown.', marks === 2 ? 'ok' : 'bad');
      b.redraw();
    });
    function newUnknown(first) {
      if (!first) num++;
      salt = pickSalt(); done = false; verdictHTML = ''; selC.value = ''; selA.value = ''; showVerdict(); startTest();
    }
    pn.querySelector('#lb-new').addEventListener('click', function () {
      var skipped = !done && Object.keys(testsDone()).length;
      newUnknown(false);
      b.note(skipped ? 'New unknown ' + X() + '. The last salt was not named, so it does not count towards your score.' : 'New unknown ' + X() + '. Start with its appearance, then choose a test.', skipped ? 'gold' : '');
      b.redraw();
    });

    /* ---------- table, score, questions ---------- */
    b.table({ title: 'Tests, observations and inferences', columns: [
      { id: 'u', head: 'Salt' }, { id: 'test', head: 'Test', text: true }, { id: 'obs', head: 'Observation', text: true }, { id: 'inf', head: 'Inference', edit: true, placeholder: 'which ion?' }
    ], empty: 'No tests yet. Choose a test, carry out its steps and the observation appears here.' });
    b.conclusion(function (rows) {
      var got = 0, n = 0; rows.forEach(function (r) { if (r._v != null) { got += r._v; n++; } });
      if (!n) return '<span class="muted">When you have named a salt, your score appears here. Each salt is worth 2: one for the cation and one for the anion.</span>';
      return 'Score: <b>' + got + ' out of ' + (2 * n) + '</b> ions named correctly, from ' + n + ' unknown salt' + (n === 1 ? '' : 's') + '.';
    });
    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 282, y: 92, w: 62, h: 236, tip: 'Touch the tube for the next step', onTap: function () { tapBtn('step'); } });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'A faint precipitate is hard to see in a dilute solution.', ok: 1, why: 'A positive result could be missed.' },
        { t: 'Colours are judged by eye.', ok: 1, why: 'Pale colours, such as pale blue and white, are easy to confuse.' },
        { t: 'Contaminated test-tubes or droppers can give a false positive.', ok: 1, why: 'An ion from an earlier test is detected.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The salt is soluble.', ok: 0, why: 'It has to dissolve for these tests to work.' },
        { t: 'Two reagents were used.', ok: 0, why: 'Using both sodium hydroxide and ammonia is what separates similar ions.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use clean test-tubes and a fresh dropper for each reagent.', ok: 1, why: 'There is no carry-over between tests.' },
        { t: 'Add the reagent drop by drop, then in excess, and record both observations.', ok: 1, why: 'Many ions are only told apart by what happens in excess.' },
        { t: 'Compare with a known sample tested in the same way.', ok: 1, why: 'A reference makes the colours easier to judge.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Add a large volume of reagent straight away.', ok: 0, why: 'The first observation, before excess, would be missed.' },
        { t: 'Taste the solution to confirm.', ok: 0, why: 'Never taste anything in a laboratory.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'A solution gives a pale blue precipitate with aqueous ammonia, which dissolves in excess to give a dark blue solution. Write an ionic equation for the formation of the precipitate and explain the change in excess.', a: 'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s). In excess ammonia, ammonia molecules replace water and hydroxide ligands (ligand exchange) to form the soluble dark blue complex ion [Cu(NH₃)₄(H₂O)₂]²⁺(aq).', marks: 3 },
      { q: 'Explain why the precipitates from Al³⁺ and Zn²⁺ dissolve in excess aqueous sodium hydroxide but the precipitate from Mg²⁺ does not.', a: 'Aluminium hydroxide and zinc hydroxide are amphoteric: they react with excess OH⁻ to form soluble [Al(OH)₄]⁻ and [Zn(OH)₄]²⁻. Magnesium hydroxide is basic only, so it does not react with more alkali.', marks: 2 },
      { q: 'The colours of silver chloride, silver bromide and silver iodide are easy to confuse. How does aqueous ammonia confirm which halide is present?', a: 'Add aqueous ammonia to the precipitate. Silver chloride dissolves, silver bromide is only partially soluble and silver iodide is insoluble.', marks: 3 },
      { q: 'A student warms an ammonium salt with aqueous sodium hydroxide and aluminium foil, and the gas turns damp red litmus paper blue. Why does this not show that nitrate ions are present?', a: 'Ammonium ions give ammonia when warmed with sodium hydroxide alone: NH₄⁺ + OH⁻ → NH₃ + H₂O. The ammonia may not come from reduction of nitrate. First warm with sodium hydroxide alone until no more ammonia is given off, then add the aluminium foil. (Nitrite ions also give ammonia in this test.)', marks: 2 }
    ] : [
      { q: 'A solution gives a white precipitate with aqueous sodium hydroxide, and the precipitate dissolves in excess. Which two cations could be present, and how would you tell them apart?', a: 'Aluminium ions or zinc ions. Add aqueous ammonia to a fresh sample, a few drops and then in excess. Both give a white ppt., but the zinc ppt. dissolves in excess to give a colourless solution and the aluminium ppt. does not.', marks: 3 },
      { q: 'Why is dilute nitric acid added before the aqueous silver nitrate in the test for a halide?', a: 'The acid removes ions such as carbonate, which would also give a precipitate with silver nitrate. Hydrochloric acid cannot be used because it would add chloride ions.', marks: 2 },
      { q: 'The green precipitate from an iron(II) salt turns brown near the surface on standing. Explain why.', a: 'The green ppt. is iron(II) hydroxide. Oxygen from the air oxidises it to iron(III) hydroxide, which is red-brown. This happens where the ppt. meets the air.', marks: 2 },
      { q: 'A student writes "the solution went clear" when a precipitate dissolved. Why does this not score the mark?', a: '"Clear" only means see-through; it does not give the colour. Aqueous copper(II) sulfate is clear and blue. The observation should be "the ppt. dissolves, giving a colourless solution".', marks: 1 }
    ]);

    /* ---------- start: carry on with the saved unknown, or make a new one ---------- */
    (function restore() {
      var rs = b.rows(), last = rs[rs.length - 1], s = null;
      if (last && last._k) BANK.forEach(function (x) { if (x.k === last._k) s = x; });
      if (!s) { salt = null; newUnknown(true); return; }
      salt = s; num = last._n || 1;
      if (last._v != null) { done = true; verdictHTML = explain(salt, num, last._c, last._a); selC.value = last._c || ''; selA.value = last._a || ''; }
      showVerdict(); startTest();
    })();
    b.onReset(function () { busy = false; num = 1; salt = null; newUnknown(true); b.note(''); });
    b.redraw();
  }
});
})();
