/* EduVerse lab: quantitative Benedict's test (A Level). Standard glucose solutions made by dilution are heated
   with excess Benedict's solution; the blue colour left over is measured with a colorimeter to draw a calibration
   line, which is then used to find the glucose concentration of unknown samples. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-benedict',
  title: 'Glucose concentration with Benedict’s and a colorimeter',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Make a calibration curve with glucose solutions of known concentration, and use it to find the concentration of glucose in unknown samples.',
  theory: { a: 'Reducing sugars reduce the blue copper(II) ions in Benedict’s solution to a brick-red precipitate of copper(I) oxide. With excess Benedict’s, the more glucose there is, the more copper(II) is used up and the less blue the filtered solution is. A colorimeter with a red filter measures the absorbance of the blue solution left. A graph of absorbance against glucose concentration is a calibration curve: the absorbance of an unknown is read across to find its concentration.' },
  apparatus: ['glucose solution, 2.0%, and distilled water for making dilutions', 'Benedict’s solution', 'boiling tubes and a water bath at 90 °C', 'filter funnel and paper, or a centrifuge', 'colorimeter with a red filter, and cuvettes', 'unknown samples X and Y', 'stop clock'],
  method: ['Make standard glucose solutions of 0, 0.25, 0.5, 1.0, 1.5 and 2.0% by diluting the 2.0% solution with distilled water.', 'Put 2 cm³ of a standard in a boiling tube and add 5 cm³ of Benedict’s solution (an excess).', 'Heat in the water bath for exactly 5 minutes.', 'Filter to remove the precipitate. Zero the colorimeter with water, then measure the absorbance of the filtrate.', 'Repeat for every standard and plot absorbance against concentration.', 'Treat each unknown in exactly the same way and read its concentration from your line.'],
  safety: ['Wear eye protection: Benedict’s solution is an irritant.', 'The water bath is hot: use a test-tube holder.', 'Use the same volumes and the same heating time for every tube.', 'Wipe the cuvette before putting it in the colorimeter.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, SOL = { s0: { n: 'Standard 0%', c: 0 }, s1: { n: 'Standard 0.25%', c: 0.25 }, s2: { n: 'Standard 0.5%', c: 0.5 }, s3: { n: 'Standard 1.0%', c: 1 }, s4: { n: 'Standard 1.5%', c: 1.5 }, s5: { n: 'Standard 2.0%', c: 2 }, X: { n: 'Unknown X', u: 1.3 }, Y: { n: 'Unknown Y', u: 0.6 } };
    var key = 's0', phase = 'ready', prog = 0, shown = null, gen = 0, tilt = { X: b.noise(0.04), Y: b.noise(0.03) };
    var cS = b.control({ id: 'sol', label: 'Solution to test', type: 'select', value: 's0', options: Object.keys(SOL).map(function (k) { return [k, SOL[k].n]; }), onChange: function (v) { if (phase === 'heating') { cS.set(key); return; } key = v; phase = 'ready'; prog = 0; shown = null; sync(); } });
    function conc() { var s = SOL[key]; return s.u != null ? s.u + tilt[key] : s.c; }
    function absorb() { return Math.max(0.04, 0.92 - 0.40 * conc()); }
    function colour(f) { var c = conc() * f, stops = [[0, [40, 110, 230]], [0.4, [40, 160, 120]], [0.9, [200, 190, 50]], [1.4, [225, 130, 40]], [2, [170, 60, 30]]], i; for (i = 1; i < stops.length; i++) if (c <= stops[i][0]) { var a = stops[i - 1], z = stops[i], k = (c - a[0]) / (z[0] - a[0]); return 'rgba(' + Math.round(a[1][0] + (z[1][0] - a[1][0]) * k) + ',' + Math.round(a[1][1] + (z[1][1] - a[1][1]) * k) + ',' + Math.round(a[1][2] + (z[1][2] - a[1][2]) * k) + ',.78)'; } return 'rgba(170,60,30,.8)'; }
    b.stageSize(640, 370); b.scene({ bench: 222 });
    b.draw(function (g, t) {
      var i, f = phase === 'ready' ? 0 : phase === 'heating' ? prog : 1, blue = 'rgba(40,110,230,' + (0.15 + 0.6 * absorb() / 0.92).toFixed(2) + ')';
      /* rack of standards and unknowns */
      A.rect(g, 22, 300, 250, 8, '#8a6a45', 'rgba(255,255,255,.2)', 2); A.rect(g, 22, 262, 250, 5, '#8a6a45', null, 2);
      Object.keys(SOL).forEach(function (k, j) { var x = 34 + j * 29, on = k === key; A.tube(g, x, 236, 18, 70, { level: 0.45, liquid: SOL[k].u != null ? 'rgba(235,225,150,.4)' : 'rgba(200,228,255,.3)' }); A.label(g, SOL[k].u != null ? k : String(SOL[k].c), x + 9, 320, { align: 'center', size: 10, color: on ? C.gold : C.dim }); if (on) A.line(g, [[x + 9, 228], [x + 9, 218]], C.gold, 2); });
      A.label(g, 'glucose standards / %', 122, 336, { align: 'center', size: 10.5 }); A.label(g, 'unknowns', 232, 336, { align: 'center', size: 10.5 });
      /* water bath with the boiling tube */
      A.beaker(g, 296, 244, 100, 84, { level: 0.7, liquid: 'rgba(90,170,255,.3)' }); if (phase === 'heating') A.bubbles(g, 304, 270, 84, 54, 12, t);
      A.tube(g, 334, 200, 24, 116, { level: 0.5, liquid: colour(f), ppt: f > 0.3 && conc() > 0.1 ? 'rgba(170,70,40,' + (0.3 + 0.5 * f).toFixed(2) + ')' : null });
      A.thermometer(g, 384, 190, 120, { t: 90, min: 0, max: 110 });
      A.label(g, 'water bath, 90 °C', 346, 344, { align: 'center', size: 11 });
      /* colorimeter */
      A.shadow(g, 520, 336, 90, 7, .38); A.box3(g, 440, 250, 160, 78, { d: 10, color: '#2f3a44' }); A.rect(g, 452, 262, 94, 30, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 18px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shown == null ? '– – –' : shown.toFixed(2), 499, 277.5); g.restore();
      A.label(g, 'ABSORBANCE', 499, 304, { align: 'center', size: 9, color: '#c3ccd3' }); A.circle(g, 462, 316, 4, '#ff6b6b'); A.label(g, 'red filter', 472, 316, { size: 10, color: '#c3ccd3' });
      A.rect(g, 558, 258, 30, 58, '#0a0e12', 'rgba(255,255,255,.2)', 4); A.rect(g, 563, 244, 20, 56, 'rgba(200,228,255,.10)', C.glass, 2); if (shown != null) A.rect(g, 565, 258, 16, 40, blue, null, 2);
      A.label(g, phase === 'ready' ? SOL[key].n + ': 2 cm³ with 5 cm³ of Benedict’s solution, ready to heat' : phase === 'heating' ? 'Heating for 5 minutes…' : shown == null ? 'Heated. Filter off the precipitate and measure the blue filtrate.' : 'Absorbance of the filtrate: ' + shown.toFixed(2) + '. Record it.', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { hBtn.disabled = phase !== 'ready'; mBtn.disabled = phase !== 'heated' || shown != null; rBtn.disabled = shown == null; cS.disable(phase === 'heating'); }
    var hBtn = b.action('Heat with Benedict’s solution for 5 minutes', function () { var my = ++gen; phase = 'heating'; prog = 0; sync(); b.animate(true); b.tween(2600, function (k) { if (my === gen) prog = k; }, function () { if (my !== gen) return; phase = 'heated'; b.animate(false); sync(); b.note('Five minutes are up. Filter the mixture and measure the absorbance of the filtrate.', 'ok'); b.redraw(); }); }, { gold: true, id: 'heat' });
    var mBtn = b.action('Filter and measure the absorbance', function () { shown = Math.round((absorb() + b.noise(0.008)) * 100) / 100; sync(); }, { id: 'measure' });
    var rBtn = b.action('Record the absorbance', function () { var s = SOL[key]; b.record({ sol: s.n, k: key, c: s.u != null ? null : s.c, A: shown }); phase = 'ready'; prog = 0; shown = null; sync(); b.note('Recorded. Choose the next solution.', 'ok'); }, { id: 'record' });
    b.hotspot({ x: 294, y: 196, w: 106, h: 136, tip: 'Touch the water bath to heat the tube', onTap: function () { if (!hBtn.disabled) hBtn.click(); else b.note('This tube has already been heated. Measure it, or choose another solution.'); } });
    b.hotspot({ x: 438, y: 236, w: 164, h: 96, tip: 'Touch the colorimeter for the next step', onTap: function () { if (!mBtn.disabled) mBtn.click(); else if (!rBtn.disabled) rBtn.click(); else b.note('Heat the tube first.'); } });
    /* the calibration line through the standards. It reads the rows as recorded, because a calculated column uses it. */
    function cal() { var pts = [], kinds = {}; b.raw().forEach(function (r) { if (r.c == null || r.c === '') return; var x = parseFloat(r.c), y = parseFloat(r.A); if (isFinite(x) && isFinite(y)) { pts.push({ x: x, y: y }); kinds[x.toFixed(3)] = 1; } }); return Object.keys(kinds).length >= 3 ? b.linfit(pts) : null; }
    b.table({ columns: [
      { id: 'sol', head: 'Solution', text: true }, { id: 'c', head: 'Glucose / %', dp: 2 }, { id: 'A', head: 'Absorbance', dp: 2 },
      { id: 'est', head: 'Glucose from your line / %', dp: 2, calc: function (r) { if (r.c != null && r.c !== '') return NaN; var f = cal(); return f && f.m < 0 ? (r.A - f.c) / f.m : NaN; } }
    ], empty: 'No readings yet. Heat each standard with Benedict’s solution, filter it and record its absorbance.' });
    b.graph({ title: 'Calibration curve: absorbance against glucose concentration', x: 'c', y: 'A', xLabel: 'glucose concentration / %', yLabel: 'absorbance of the filtrate', fit: 'linear', filter: function (r) { return r.c != null && r.c !== ''; } });
    b.conclusion(function (rows) {
      var f = cal(), un = rows.filter(function (r) { return r.c == null || r.c === ''; });
      if (!f || !(f.m < 0)) return '<span class="muted">Record the absorbance of three or more standards to draw the calibration line. Then test the unknowns.</span>';
      var h = 'Your calibration line has gradient <b>' + f.m.toFixed(3) + ' per %</b> and meets the absorbance axis at ' + f.c.toFixed(2) + '. Absorbance falls as glucose rises, because more of the blue copper(II) ions are used up.';
      un.forEach(function (r) { h += '<br>' + EV.esc(r.sol) + ': absorbance ' + (+r.A).toFixed(2) + ' reads across to a glucose concentration of <b>' + ((r.A - f.c) / f.m).toFixed(2) + '%</b>.'; });
      if (!un.length) h += '<br><span class="muted">Now test unknown X and unknown Y in exactly the same way.</span>';
      return h;
    }, { hide: true, when: function () { var f = cal(); return !!(f && f.m < 0); } });
    b.work({ intro: 'Use your calibration graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your calibration line (it is negative)', unit: 'per %', dp: 3, tol: 0.06, need: 'Record three or more standards first.', answer: function () { var f = cal(); return f && f.m < 0 ? f.m : null; }, how: 'Gradient = change in absorbance ÷ change in concentration, from two points far apart on the line.' },
      { id: 'x', q: 'Glucose concentration of the first unknown you tested, read from your line', unit: '%', dp: 2, tol: 0.06, abs: 0.05, need: 'Record three or more standards and an unknown first.', answer: function (rows) { var f = cal(), r = rows.filter(function (q) { return q.c == null || q.c === ''; })[0]; return f && f.m < 0 && r ? (r.A - f.c) / f.m : null; }, how: 'Find the absorbance of the unknown on the y-axis, read across to the line and down to the concentration.' },
      { id: 'dil', q: 'Volume of 2.0% glucose needed to make 10 cm³ of a 0.5% standard', unit: 'cm³', dp: 1, tol: 0.02, abs: 0.05, answer: function () { return 2.5; }, how: 'C₁V₁ = C₂V₂: 2.0 × V = 0.5 × 10, so V = 2.5 cm³, made up to 10 cm³ with 7.5 cm³ of water.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Benedict’s solution reacts with all reducing sugars, not only glucose.', ok: 1, why: 'A sample containing fructose or maltose would give too high a glucose value.' },
        { t: 'Fine particles of precipitate left in the filtrate scatter light.', ok: 1, why: 'The absorbance is then too high.' },
        { t: 'The unknown is coloured or cloudy before the test.', ok: 1, why: 'Its own colour adds to the absorbance.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'Benedict’s solution was in excess.', ok: 0, why: 'An excess is needed so that the amount of glucose limits the reaction.' },
        { t: 'A colorimeter was used.', ok: 0, why: 'It makes the test quantitative, which is an advantage.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Centrifuge the tubes and measure the clear liquid above the precipitate.', ok: 1, why: 'No particles are left to scatter light.' },
        { t: 'Use more standards, close to the concentration of the unknown.', ok: 1, why: 'The calibration line is better defined where it matters.' },
        { t: 'Repeat each standard and unknown and use the mean absorbance.', ok: 1, why: 'Random error is averaged out.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Heat the unknowns for longer than the standards.', ok: 0, why: 'The time must be the same for every tube.' },
        { t: 'Judge the colour by eye.', ok: 0, why: 'That would only be semi-quantitative.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the absorbance of the filtrate falls as the glucose concentration increases.', a: 'Glucose reduces blue copper(II) ions to insoluble red copper(I) oxide, which is filtered off. The more glucose there is, the more copper(II) ions are removed, so the filtrate is a paler blue and absorbs less red light.', marks: 3 },
      { q: 'Describe how to make 10 cm³ of a 0.25% glucose solution from a 2.0% solution.', a: 'Use C₁V₁ = C₂V₂: 2.0 × V = 0.25 × 10, so V = 1.25 cm³. Measure 1.25 cm³ of the 2.0% solution with a graduated pipette and add 8.75 cm³ of distilled water. Mix.', marks: 2 },
      { q: 'An unknown gives an absorbance lower than that of the most concentrated standard. What should be done?', a: 'Its concentration is outside the range of the calibration curve, so it cannot be read reliably. Dilute the unknown by a known factor, repeat the test, read its concentration from the line and multiply by the dilution factor.', marks: 2 }
    ]);
    b.onReset(function () { gen++; key = 's0'; cS.set('s0'); phase = 'ready'; prog = 0; shown = null; tilt = { X: b.noise(0.04), Y: b.noise(0.03) }; sync(); b.note(''); });
    sync();
  }
});
})();
