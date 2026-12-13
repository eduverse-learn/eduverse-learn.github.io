/* EduVerse lab: back titration to find the percentage of calcium carbonate in limestone (A Level).
   The limestone is dissolved in a known excess of hydrochloric acid, the mixture is made up to 250 cm³, and
   25.0 cm³ portions are titrated with sodium hydroxide to find how much acid was left over. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-back',
  title: 'Back titration: purity of limestone',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Find the percentage by mass of calcium carbonate in a sample of limestone by back titration.',
  theory: { a: 'Calcium carbonate is insoluble, so it cannot be titrated directly. It is reacted with a known excess of acid: CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂. The acid left over is found by titration with sodium hydroxide: HCl + NaOH → NaCl + H₂O. Amount of HCl that reacted with the limestone = amount added − amount left over, and the amount of CaCO₃ is half of this.' },
  apparatus: ['powdered limestone', 'balance reading to 0.01 g', '50.0 cm³ of 1.00 mol dm⁻³ hydrochloric acid, measured with a pipette', '250 cm³ volumetric flask', '25.0 cm³ pipette and conical flask', 'burette filled with 0.100 mol dm⁻³ sodium hydroxide', 'phenolphthalein indicator', 'white tile'],
  method: ['Weigh about 2 g of powdered limestone accurately.', 'Add exactly 50.0 cm³ of 1.00 mol dm⁻³ hydrochloric acid. Wait until the fizzing stops.', 'Transfer the mixture and the washings to a 250 cm³ volumetric flask, make up to the mark and mix.', 'Pipette 25.0 cm³ of this solution into a conical flask and add phenolphthalein.', 'Titrate with 0.100 mol dm⁻³ sodium hydroxide until the first permanent pale pink colour.', 'Repeat until two titres agree within 0.10 cm³.'],
  safety: ['Wear eye protection: both the acid and the alkali are irritants.', 'Add the acid slowly: the mixture froths as carbon dioxide is given off.', 'Add the alkali drop by drop near the end-point and swirl the flask.', 'Read the burette at eye level, at the bottom of the meniscus.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, purity = b.rand(80, 92), target = 2.0, mass = null, made = false, fizz = 0, v = 0, trueT = 0, portion = 0, gen = 0, hold = false;
    var cM = b.control({ id: 'mass', label: 'Mass of limestone to weigh out (about)', type: 'range', min: 1.5, max: 2.5, step: 0.25, value: 2, unit: 'g', dp: 2, onChange: function (x) { if (mass != null) { cM.set(target); return; } target = x; } });
    function titreFor() { return (0.0500 - 2 * mass * purity / 100 / 100.09) / 10 / 0.100 * 1000; }
    function newPortion() { v = 0; portion++; trueT = titreFor() + b.noise(0.03); }
    function pink() { return made ? Math.max(0, Math.min(1, (v - trueT) / 0.6 + (v >= trueT ? 0.18 : 0))) : 0; }
    b.stageSize(640, 400); b.scene({ bench: 250 });
    b.draw(function (g, t) {
      var pk = pink(), fx = 292;
      /* balance and limestone */
      A.shadow(g, 76, 350, 62, 6, .35); A.box3(g, 22, 300, 108, 42, { d: 8, color: '#2f3a44' }); A.rect(g, 30, 307, 92, 24, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((mass == null || made ? 0 : mass).toFixed(2) + ' g', 76, 319.5); g.restore();
      A.rect(g, 34, 286, 84, 5, A.metal(g, 0, 286, 0, 291), null, 2);
      if (mass != null && !made) { g.save(); g.fillStyle = '#cfc9b8'; g.beginPath(); g.moveTo(54, 285); g.quadraticCurveTo(76, 266, 98, 285); g.closePath(); g.fill(); g.restore(); }
      A.label(g, 'balance and limestone', 76, 364, { align: 'center', size: 11 });
      /* volumetric flask of the made-up solution */
      A.shadow(g, 186, 350, 44, 5, .35);
      g.save(); g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(178, 222); g.lineTo(178, 286); g.quadraticCurveTo(146, 300, 150, 328); g.quadraticCurveTo(152, 344, 186, 344); g.quadraticCurveTo(220, 344, 222, 328); g.quadraticCurveTo(226, 300, 194, 286); g.lineTo(194, 222); g.stroke();
      if (mass != null) { g.fillStyle = made ? 'rgba(160,205,255,.3)' : 'rgba(200,200,190,.35)'; g.beginPath(); g.moveTo(180, made ? 246 : 300); g.lineTo(180, 288); g.quadraticCurveTo(150, 302, 153, 328); g.quadraticCurveTo(155, 341, 186, 341); g.quadraticCurveTo(217, 341, 219, 328); g.quadraticCurveTo(222, 302, 192, 288); g.lineTo(192, made ? 246 : 300); g.closePath(); g.fill(); }
      g.restore(); A.line(g, [[176, 246], [196, 246]], 'rgba(255,255,255,.6)', 1); A.glint(g, 160, 300, 4, 36);
      if (fizz > 0) A.bubbles(g, 158, 296, 56, 44, 12, t);
      A.label(g, '250 cm³ flask', 186, 364, { align: 'center', size: 11 });
      /* burette on a stand, flask on a white tile */
      A.stand(g, 238, 28, 322, 78, 62);
      A.burette(g, fx - 7, 40, 218, { reading: v, liquid: 'rgba(170,215,255,.35)', open: hold });
      A.rect(g, fx - 54, 342, 108, 6, '#f1f1ec', 'rgba(0,0,0,.3)', 2);
      A.flask(g, fx - 42, 268, 84, 74, { level: made ? 0.34 + Math.min(0.3, v / 80) : 0, liquid: pk > 0 ? 'rgba(235,90,160,' + (0.16 + 0.55 * pk).toFixed(2) + ')' : 'rgba(200,228,255,.22)' });
      if (hold) A.drop(g, fx, 262 + (t * 60 % 8), 'rgba(170,215,255,.8)');
      A.label(g, 'sodium hydroxide, 0.100 mol dm⁻³', fx + 22, 60, { size: 11 }); A.label(g, 'white tile', fx, 364, { align: 'center', size: 11 });
      A.zoom(g, 452, 96, { value: v, minor: 0.1, major: 1, unit: 'cm³', title: 'Burette scale', invert: true, meniscus: true, w: 120, h: 190, divs: 20 });
      A.label(g, mass == null ? 'Weigh the limestone first.' : !made ? 'Add the acid, then make the solution up to 250 cm³.' : pk > 0.5 ? 'Deep pink: you have passed the end-point. Record it as a rough titre.' : pk > 0 ? 'First permanent pale pink: this is the end-point.' : 'Portion ' + portion + ': 25.0 cm³ with phenolphthalein. Colourless so far.', 320, 22, { align: 'center', size: 13, color: pk > 0 && pk <= 0.5 ? C.ok : C.ink });
    });
    function sync() { wBtn.disabled = mass != null; mBtn.disabled = mass == null || made || fizz > 0; [a1, a01, ad, rec].forEach(function (x) { x.disabled = !made; }); cM.disable(mass != null); }
    function add(x) { if (!made) return; if (v + x > 50) { b.note('The burette is empty. Record this portion or start a new one.', 'bad'); return; } v = Math.round((v + x) * 100) / 100; hold = true; var my = ++gen; b.tween(260, function () {}, function () { if (my === gen) { hold = false; b.redraw(); } }); }
    var wBtn = b.action('Weigh the limestone', function () { mass = Math.round((target + b.noise(0.03)) * 100) / 100; sync(); b.note('Mass of limestone = ' + mass.toFixed(2) + ' g.'); }, { id: 'weigh' });
    var mBtn = b.action('Add 50.0 cm³ of acid and make up to 250 cm³', function () { var my = ++gen; fizz = 1; sync(); b.animate(true); b.tween(2400, function () {}, function () { if (my !== gen) return; fizz = 0; made = true; b.animate(false); newPortion(); sync(); b.note('The fizzing has stopped and the solution is made up to 250 cm³. A 25.0 cm³ portion is in the flask with phenolphthalein. Run in the sodium hydroxide.', 'ok'); b.redraw(); }); }, { gold: true, id: 'make' });
    var a1 = b.action('Add 1 cm³', function () { add(1); }, { id: 'add1' });
    var a01 = b.action('Add 0.1 cm³', function () { add(0.1); }, { id: 'add01' });
    var ad = b.action('Add 1 drop', function () { add(0.05); }, { id: 'drop' });
    var rec = b.action('Record the titre and take a new portion', function () { if (!made) return; if (pink() <= 0) { b.note('The solution is still colourless. Carry on adding sodium hydroxide until it just turns pink.', 'bad'); return; } b.record({ m: mass, titre: v, kind: pink() > 0.5 ? 'rough (overshot)' : 'accurate', p: purity }); newPortion(); b.note('Titre recorded. A fresh 25.0 cm³ portion is in the flask and the burette is refilled.', 'ok'); }, { id: 'record' });
    b.action('Start again with a new sample', function () { purity = b.rand(80, 92); gen++; mass = null; made = false; fizz = 0; v = 0; portion = 0; sync(); b.note('A new sample of limestone, with a different purity.'); b.redraw(); }, { id: 'newsample' });
    b.hotspot({ x: 20, y: 280, w: 112, h: 66, tip: 'Touch the balance to weigh the limestone', onTap: function () { if (!wBtn.disabled) wBtn.click(); } });
    b.hotspot({ x: 146, y: 220, w: 82, h: 126, tip: 'Touch the flask to add the acid', onTap: function () { if (!mBtn.disabled) mBtn.click(); else b.note(mass == null ? 'Weigh the limestone first.' : 'The solution is already made up.'); } });
    b.hotspot({ x: 270, y: 38, w: 44, h: 224, tip: 'Touch the burette to add 0.1 cm³', onTap: function () { if (made) add(0.1); else b.note('Make up the solution first.'); } });
    function conc(rows) { var last = rows[rows.length - 1]; if (!last) return null; var ts = rows.filter(function (r) { return r.m === last.m && r.kind === 'accurate'; }).map(function (r) { return +r.titre; }).sort(function (p, q) { return p - q; }), best = null, i; for (i = 0; i < ts.length - 1; i++) if (ts[i + 1] - ts[i] <= 0.101 && (!best || ts[i + 1] - ts[i] < best.d)) best = { d: ts[i + 1] - ts[i], mean: (ts[i] + ts[i + 1]) / 2 }; return best ? { mean: best.mean, m: last.m } : null; }
    function pct(m, titre) { var left = titre * 0.100 / 1000 * 10; return (0.0500 - left) / 2 * 100.1 / m * 100; }
    b.table({ columns: [
      { id: 'm', head: 'Mass of limestone / g', dp: 2 }, { id: 'titre', head: 'Titre / cm³', dp: 2, read: { tol: 0.05, hint: 'Read the bottom of the meniscus to the nearest 0.05 cm³. The numbers on a burette increase downwards.' } }, { id: 'kind', head: 'Titre', text: true },
      { id: 'left', head: 'HCl left in 250 cm³ / 10⁻³ mol', dp: 2, calc: function (r) { return r.titre * 0.100 * 10; } },
      { id: 'pc', head: 'CaCO₃ / %', dp: 1, calc: function (r) { return pct(r.m, r.titre); } }
    ], empty: 'No titres yet. Weigh the limestone, add the acid, make up the solution and titrate 25.0 cm³ portions.' });
    b.conclusion(function (rows) {
      var q = conc(rows);
      if (!q) return '<span class="muted">Record two accurate titres for the same sample that agree within 0.10 cm³. Your percentage of calcium carbonate then appears here.</span>';
      var left = q.mean * 0.100 / 1000 * 10, used = 0.0500 - left, p = pct(q.m, q.mean);
      return 'Mean of your concordant titres = <b>' + q.mean.toFixed(2) + ' cm³</b>. Amount of NaOH = amount of HCl in 25.0 cm³ = ' + (q.mean * 0.1).toFixed(3) + ' × 10⁻³ mol, so HCl left over in 250 cm³ = <b>' + (left * 1000).toFixed(2) + ' × 10⁻³ mol</b>. HCl added = 50.0 × 10⁻³ mol, so HCl that reacted = <b>' + (used * 1000).toFixed(2) + ' × 10⁻³ mol</b>. Amount of CaCO₃ = half of this = ' + (used / 2 * 1000).toFixed(2) + ' × 10⁻³ mol, a mass of ' + (used / 2 * 100.1).toFixed(2) + ' g. Percentage of CaCO₃ = ' + (used / 2 * 100.1).toFixed(2) + ' ÷ ' + q.m.toFixed(2) + ' × 100 = <b>' + p.toFixed(1) + '%</b>.';
    }, { hide: true, when: function (rows) { return !!conc(rows); } });
    b.work({ intro: 'Use the mean of your concordant titres for your latest sample. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'left', q: 'Amount of HCl left over in the whole 250 cm³ of solution', unit: '× 10⁻³ mol', dp: 2, tol: 0.02, abs: 0.1, need: 'Record two accurate titres that agree within 0.10 cm³ first.', answer: function (rows) { var q = conc(rows); return q ? q.mean * 0.1 * 10 : null; }, how: 'Moles of NaOH = 0.100 × titre ÷ 1000 = moles of HCl in 25.0 cm³. Multiply by 10 for the whole 250 cm³.' },
      { id: 'used', q: 'Amount of HCl that reacted with the limestone', unit: '× 10⁻³ mol', dp: 2, tol: 0.02, abs: 0.1, need: 'Record two accurate titres that agree within 0.10 cm³ first.', answer: function (rows) { var q = conc(rows); return q ? 50 - q.mean : null; }, how: 'HCl added = 1.00 × 50.0 ÷ 1000 = 50.0 × 10⁻³ mol. Subtract the amount left over.' },
      { id: 'pc', q: 'Percentage by mass of calcium carbonate in the limestone (Mr of CaCO₃ = 100.1)', unit: '%', dp: 1, tol: 0.02, abs: 0.4, need: 'Record two accurate titres that agree within 0.10 cm³ first.', answer: function (rows) { var q = conc(rows); return q ? pct(q.m, q.mean) : null; }, how: 'CaCO₃ + 2HCl: moles of CaCO₃ = half the moles of HCl that reacted. Mass = moles × 100.1, then divide by the mass of limestone and multiply by 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The limestone may contain other substances that also react with acid.', ok: 1, why: 'The acid used up is then not all due to calcium carbonate.' },
        { t: 'Some solution may be lost when it is transferred to the volumetric flask.', ok: 1, why: 'Less acid is then found, so the purity comes out too high.' },
        { t: 'It is hard to see the first permanent pale pink colour.', ok: 1, why: 'One drop too many makes the titre too large.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'The acid was in excess.', ok: 0, why: 'An excess is what makes a back titration work.' },
        { t: 'Calcium carbonate is insoluble.', ok: 0, why: 'That is why a back titration is used; it is not a limitation of the method.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Rinse the beaker and funnel into the volumetric flask with distilled water.', ok: 1, why: 'All of the solution is transferred.' },
        { t: 'Repeat the titration until two titres agree within 0.10 cm³.', ok: 1, why: 'Concordant titres show the result is reliable.' },
        { t: 'Warm the mixture gently and wait until no more gas is given off.', ok: 1, why: 'All the calcium carbonate has then reacted.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use less acid than is needed to react with the limestone.', ok: 0, why: 'There would be no acid left to titrate, and some limestone would not react.' },
        { t: 'Titrate the limestone directly with the acid.', ok: 0, why: 'The reaction with a solid is too slow to give a sharp end-point.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why a back titration is used to analyse limestone.', a: 'Calcium carbonate is insoluble in water and reacts slowly with acid, so there is no sharp end-point for a direct titration. Adding a known excess of acid makes sure it all reacts, and the acid left over is soluble and can be titrated accurately.', marks: 2 },
      { q: '1.80 g of limestone is added to 50.0 cm³ of 1.00 mol dm⁻³ HCl and made up to 250 cm³. 25.0 cm³ of this needs 17.60 cm³ of 0.100 mol dm⁻³ NaOH. Calculate the percentage of CaCO₃.', a: 'HCl left in 25.0 cm³ = 0.100 × 17.60 ÷ 1000 = 1.76 × 10⁻³ mol, so 1.76 × 10⁻² mol in 250 cm³. HCl reacted = 5.00 × 10⁻² − 1.76 × 10⁻² = 3.24 × 10⁻² mol. CaCO₃ = 1.62 × 10⁻² mol = 1.62 g. Percentage = 1.62 ÷ 1.80 × 100 = 90.1%.', marks: 4 },
      { q: 'State and explain the effect on the calculated purity if some solution is spilt before it is made up to 250 cm³.', a: 'Less acid is present in the flask, so the titre is smaller. The calculation then gives a larger amount of acid reacted, so the percentage of calcium carbonate comes out too high.', marks: 2 }
    ]);
    b.onReset(function () { purity = b.rand(80, 92); gen++; mass = null; made = false; fizz = 0; v = 0; portion = 0; target = 2; cM.set(2); sync(); b.note(''); });
    sync();
  }
});
})();
