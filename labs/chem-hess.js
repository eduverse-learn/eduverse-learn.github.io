/* EduVerse lab: Hess's law (A Level). The enthalpy change of hydration of anhydrous copper(II) sulfate cannot be
   measured directly, so the student measures the enthalpy change of solution of the anhydrous and the hydrated
   salt and combines them. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-hess',
  title: 'Hess’s law: enthalpy of hydration',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Use Hess’s law to find the enthalpy change of hydration of anhydrous copper(II) sulfate, which cannot be measured directly.',
  theory: { a: 'CuSO₄(s) + 5H₂O(l) → CuSO₄·5H₂O(s) cannot be carried out in a controlled way, so ΔH is found indirectly. Dissolve each solid separately in water. ΔH₁: CuSO₄(s) + aq → CuSO₄(aq). ΔH₂: CuSO₄·5H₂O(s) + aq → CuSO₄(aq). By Hess’s law the enthalpy change is independent of the route, so ΔH(hydration) = ΔH₁ − ΔH₂. For each solution, q = mcΔT and ΔH = −q ÷ n.' },
  apparatus: ['anhydrous copper(II) sulfate (white powder)', 'hydrated copper(II) sulfate (blue crystals)', 'balance reading to 0.01 g', 'polystyrene cup with a lid, in a beaker', '50 cm³ measuring cylinder', 'thermometer reading to 0.1 °C'],
  method: ['Measure 50 cm³ of water into the polystyrene cup. Record its temperature.', 'Weigh about 0.025 mol of anhydrous copper(II) sulfate (about 4.0 g).', 'Add the solid to the water, stir, and record the highest temperature reached.', 'Rinse the cup and repeat with about 0.025 mol of hydrated copper(II) sulfate (about 6.2 g). Record the lowest temperature reached.', 'For each, work out q = mcΔT, then ΔH = −q ÷ n in kJ mol⁻¹.', 'Find ΔH(hydration) = ΔH₁ − ΔH₂.'],
  safety: ['Copper(II) sulfate is harmful and an irritant: wear eye protection and wash your hands.', 'Keep the lid on the anhydrous copper(II) sulfate: it absorbs water from the air.', 'Stir gently with the thermometer so that it does not pierce the cup.', 'Use the same volume of water each time.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, SALT = { anh: { name: 'anhydrous CuSO₄', M: 159.6, dH: -66.5, target: 3.99, col: '#f1f1ec' }, hyd: { name: 'hydrated CuSO₄·5H₂O', M: 249.7, dH: 11.7, target: 6.24, col: '#2f7fd6' } };
    var key = 'anh', room = b.rand(20, 22), mass = null, T1 = null, T = room, T2 = null, added = false, moving = false, gen = 0;
    var cSalt = b.control({ id: 'salt', label: 'Solid to dissolve', type: 'select', value: 'anh', options: [['anh', 'Anhydrous copper(II) sulfate'], ['hyd', 'Hydrated copper(II) sulfate']], onChange: function (v) { key = SALT[v] ? v : 'anh'; fresh(); } });
    function fresh() { gen++; mass = null; T1 = null; T2 = null; added = false; moving = false; T = room + b.noise(0.05); sync(); b.note('Fresh water in a clean cup. Weigh the solid, record the starting temperature, then add the solid.'); b.redraw(); }
    b.stageSize(640, 380); b.scene({ bench: 250 });
    b.draw(function (g, t) {
      var S = SALT[key], cx = 300, sol = added ? 'rgba(70,150,235,' + (key === 'anh' ? .42 : .5) + ')' : C.water;
      /* reagent jars */
      [['anh', 60], ['hyd', 130]].forEach(function (q) { var x = q[1], on = q[0] === key; A.shadow(g, x + 6, 330, 30, 5, .35); A.rect(g, x - 22, 262, 44, 62, 'rgba(200,228,255,.10)', on ? C.gold : C.glass, 6); A.rect(g, x - 20, 288, 40, 34, SALT[q[0]].col, null, 4); A.rect(g, x - 14, 252, 28, 12, '#2a313b', 'rgba(255,255,255,.2)', 3); A.glint(g, x - 18, 266, 4, 54); A.label(g, q[0] === 'anh' ? 'anhydrous' : 'hydrated', x, 342, { align: 'center', size: 11, color: on ? C.gold : C.dim }); });
      /* balance with a weighing boat */
      A.shadow(g, 536, 338, 70, 6, .35); A.box3(g, 476, 286, 120, 44, { d: 8, color: '#2f3a44' }); A.rect(g, 486, 294, 100, 24, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((mass == null || added ? 0 : mass).toFixed(2) + ' g', 536, 306.5); g.restore();
      A.rect(g, 492, 270, 96, 5, A.metal(g, 0, 270, 0, 275), null, 2);
      if (mass != null && !added) { g.save(); g.fillStyle = S.col; g.beginPath(); g.moveTo(516, 269); g.quadraticCurveTo(540, 250, 564, 269); g.closePath(); g.fill(); g.restore(); }
      A.label(g, 'balance', 536, 352, { align: 'center', size: 11 });
      /* polystyrene cup in a beaker, with lid and thermometer */
      A.beaker(g, cx - 62, 214, 124, 118, {});
      g.save(); g.fillStyle = '#eef1f2'; g.beginPath(); g.moveTo(cx - 48, 196); g.lineTo(cx + 48, 196); g.lineTo(cx + 38, 326); g.lineTo(cx - 38, 326); g.closePath(); g.fill(); g.fillStyle = A.grad(g, cx - 48, 0, cx + 48, 0, [[0, 'rgba(0,0,0,.18)'], [.3, 'rgba(255,255,255,.2)'], [1, 'rgba(0,0,0,.32)']]); g.fill();
      g.fillStyle = sol; g.beginPath(); g.moveTo(cx - 41, 250); g.lineTo(cx + 41, 250); g.lineTo(cx + 36, 322); g.lineTo(cx - 36, 322); g.closePath(); g.fill(); g.restore();
      if (moving) A.bubbles(g, cx - 34, 254, 68, 64, 10, t);
      A.rect(g, cx - 56, 188, 112, 9, '#dfe3e5', 'rgba(0,0,0,.3)', 3);
      A.thermometer(g, cx + 12, 96, 224, { t: T, min: 0, max: 50 });
      A.leader(g, 'thermometer', cx - 40, 120, cx + 9, 124, { size: 11 }); A.leader(g, 'polystyrene cup and lid', cx - 86, 204, cx - 50, 204, { size: 11 }); A.leader(g, '50 cm³ of water', cx + 88, 300, cx + 36, 300, { size: 11 });
      A.zoom(g, 404, 78, { value: T, minor: 0.1, major: 1, unit: '°C', title: 'Thermometer', w: 104, h: 150, divs: 20, color: C.bad });
      A.label(g, S.name + ': about ' + S.target.toFixed(2) + ' g is 0.025 mol', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { wBtn.disabled = mass != null || moving; sBtn.disabled = mass == null || T1 != null || moving; aBtn.disabled = T1 == null || added || moving; rBtn.disabled = !added || moving; cSalt.disable(mass != null && T2 == null && added); }
    var wBtn = b.action('Weigh the solid', function () { mass = Math.round((SALT[key].target + b.noise(0.04)) * 100) / 100; sync(); b.note('Mass of ' + SALT[key].name + ' = ' + mass.toFixed(2) + ' g. Now record the temperature of the water.'); }, { id: 'weigh' });
    var sBtn = b.action('Record the starting temperature', function () { T1 = Math.round(T * 10) / 10; sync(); b.note('Starting temperature recorded: ' + T1.toFixed(1) + ' °C. Add the solid and stir.', 'ok'); }, { id: 'start' });
    var aBtn = b.action('Add the solid and stir', function () {
      var S = SALT[key], n = mass / S.M, dT = -S.dH * 1000 * n / (50 * 4.18) * 0.95 + b.noise(0.05), from = T, my = ++gen; added = true; moving = true; sync();
      b.tween(2600, function (k) { if (my === gen) T = from + dT * (1 - Math.pow(1 - k, 2)); }, function () { if (my !== gen) return; T = from + dT; moving = false; sync(); b.note(dT > 0 ? 'The temperature has stopped rising. Record the highest temperature.' : 'The temperature has stopped falling. Record the lowest temperature.', 'ok'); b.redraw(); });
    }, { gold: true, id: 'add' });
    var rBtn = b.action('Record the final temperature', function () { T2 = Math.round(T * 10) / 10; b.record({ salt: SALT[key].name, k: key, m: mass, T1: T1, T2: T2 }); fresh(); b.note('Recorded. The cup has been rinsed and refilled. Now try the other solid, or repeat.', 'ok'); }, { id: 'record' });
    b.hotspot({ x: 36, y: 250, w: 48, h: 80, tip: 'Touch to choose the anhydrous salt', onTap: function () { if (!cSalt.el.disabled) { cSalt.set('anh'); key = 'anh'; fresh(); } } });
    b.hotspot({ x: 106, y: 250, w: 48, h: 80, tip: 'Touch to choose the hydrated salt', onTap: function () { if (!cSalt.el.disabled) { cSalt.set('hyd'); key = 'hyd'; fresh(); } } });
    b.hotspot({ x: 474, y: 262, w: 124, h: 72, tip: 'Touch the balance to weigh the solid', onTap: function () { if (!wBtn.disabled) wBtn.click(); } });
    b.hotspot({ x: 236, y: 186, w: 128, h: 148, tip: 'Touch the cup for the next step', onTap: function () { if (!sBtn.disabled) sBtn.click(); else if (!aBtn.disabled) aBtn.click(); else if (!rBtn.disabled) rBtn.click(); else b.note('Weigh the solid first.'); } });
    function dH(r) { var S = SALT[r.k]; if (!S) return NaN; var dT = r.T2 - r.T1; return -(50 * 4.18 * dT) / (r.m / S.M) / 1000; }
    b.table({ columns: [
      { id: 'salt', head: 'Solid', text: true }, { id: 'm', head: 'Mass / g', dp: 2 }, { id: 'T1', head: 'Start temp. / °C', dp: 1 }, { id: 'T2', head: 'Final temp. / °C', dp: 1 },
      { id: 'dT', head: 'ΔT / °C', dp: 1, calc: function (r) { return r.T2 - r.T1; } },
      { id: 'q', head: 'q = mcΔT / J', dp: 0, calc: function (r) { return 50 * 4.18 * Math.abs(r.T2 - r.T1); } },
      { id: 'n', head: 'Amount n / mol', dp: 4, calc: function (r) { return SALT[r.k] ? r.m / SALT[r.k].M : NaN; } },
      { id: 'dH', head: 'ΔH / kJ mol⁻¹', dp: 1, calc: dH }
    ], empty: 'No readings yet. Weigh the solid, record the starting temperature, add the solid and record the final temperature.' });
    function meanOf(rows, k) { var s = 0, n = 0; rows.forEach(function (r) { if (r.k === k && isFinite(r.dH)) { s += r.dH; n++; } }); return n ? s / n : null; }
    b.conclusion(function (rows) {
      var h1 = meanOf(rows, 'anh'), h2 = meanOf(rows, 'hyd');
      if (h1 == null || h2 == null) return '<span class="muted">Record a run with the anhydrous salt and a run with the hydrated salt. The enthalpy change of hydration then appears here.</span>';
      var hh = h1 - h2;
      return 'ΔH₁ (anhydrous salt dissolving) = <b>' + h1.toFixed(1) + ' kJ mol⁻¹</b>. ΔH₂ (hydrated salt dissolving) = <b>' + (h2 >= 0 ? '+' : '') + h2.toFixed(1) + ' kJ mol⁻¹</b>. By Hess’s law, ΔH(hydration) = ΔH₁ − ΔH₂ = <b>' + hh.toFixed(1) + ' kJ mol⁻¹</b>. The accepted value is about −78 kJ mol⁻¹: yours is ' + Math.abs((hh + 78) / 78 * 100).toFixed(0) + '% ' + (hh > -78 ? 'less exothermic' : 'more exothermic') + '. A value that is less exothermic is expected, because some energy is lost to the surroundings.';
    }, { hide: true, when: function (rows) { return meanOf(rows, 'anh') != null && meanOf(rows, 'hyd') != null; } });
    b.work({ intro: 'Use your own table. Work each one out on paper first, as you would in the exam. Take c = 4.18 J g⁻¹ K⁻¹ and 50 g of solution.', items: [
      { id: 'h1', q: 'ΔH₁ for your first run with the anhydrous salt, with its sign (Mr = 159.6)', unit: 'kJ mol⁻¹', dp: 1, tol: 0.05, need: 'Record a run with the anhydrous salt first.', answer: function (rows) { var r = rows.filter(function (q) { return q.k === 'anh'; })[0]; return r ? r.dH : null; }, how: 'q = mcΔT = 50 × 4.18 × ΔT. n = mass ÷ 159.6. ΔH = −q ÷ n, in kJ mol⁻¹. The temperature rose, so ΔH is negative.' },
      { id: 'h2', q: 'ΔH₂ for your first run with the hydrated salt, with its sign (Mr = 249.7)', unit: 'kJ mol⁻¹', dp: 1, tol: 0.08, abs: 0.4, need: 'Record a run with the hydrated salt first.', answer: function (rows) { var r = rows.filter(function (q) { return q.k === 'hyd'; })[0]; return r ? r.dH : null; }, how: 'The temperature fell, so the change is endothermic and ΔH₂ is positive.' },
      { id: 'hh', q: 'Enthalpy change of hydration, using the means of your values', unit: 'kJ mol⁻¹', dp: 1, tol: 0.05, need: 'Record a run with each salt first.', answer: function (rows) { var a = meanOf(rows, 'anh'), c = meanOf(rows, 'hyd'); return a != null && c != null ? a - c : null; }, how: 'Draw the Hess cycle: both solids dissolve to the same solution, so ΔH(hydration) = ΔH₁ − ΔH₂.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Energy is exchanged with the surroundings.', ok: 1, why: 'Both temperature changes are smaller than they should be.' },
        { t: 'The temperature change for the hydrated salt is only about 1 °C.', ok: 1, why: 'A 0.1 °C thermometer gives a large percentage uncertainty in it.' },
        { t: 'Anhydrous copper(II) sulfate absorbs water from the air before it is used.', ok: 1, why: 'Part of it is already hydrated, so less energy is released.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'The reaction cannot be done directly.', ok: 0, why: 'That is the reason for using Hess’s law, not a limitation of this method.' },
        { t: 'The same volume of water was used each time.', ok: 0, why: 'That is correct method.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Record the temperature every 30 s and extrapolate back to the time of mixing.', ok: 1, why: 'It corrects for energy exchanged while the solid dissolves.' },
        { t: 'Use a larger mass of the hydrated salt in the same volume of water.', ok: 1, why: 'The temperature change is larger, so its percentage uncertainty is smaller.' },
        { t: 'Keep the anhydrous salt in a desiccator and weigh it quickly.', ok: 1, why: 'It stays anhydrous.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a glass beaker without a lid so the solid is easier to add.', ok: 0, why: 'More energy would be exchanged with the surroundings.' },
        { t: 'Use a different volume of water for each solid.', ok: 0, why: 'The final solutions must be the same for the cycle to work.' }
      ] }
    ] });
    b.questions([
      { q: 'State Hess’s law and explain why it is needed here.', a: 'The enthalpy change of a reaction is independent of the route taken, provided the initial and final conditions are the same. The hydration of anhydrous copper(II) sulfate cannot be measured directly, because adding the right amount of water evenly to a solid is not possible and the temperature change of a solid is hard to measure. Dissolving both solids gives two enthalpy changes that can be measured.', marks: 3 },
      { q: 'A student gets ΔH₁ = −62.0 kJ mol⁻¹ and ΔH₂ = +10.5 kJ mol⁻¹. Calculate the enthalpy change of hydration.', a: 'ΔH(hydration) = ΔH₁ − ΔH₂ = −62.0 − (+10.5) = −72.5 kJ mol⁻¹.', marks: 2 },
      { q: 'Explain why the value obtained is usually less exothermic than the data-book value.', a: 'Energy is lost to the surroundings, the cup and the thermometer during the exothermic dissolving, so the temperature rise and ΔH₁ are too small in size. The anhydrous salt may also have absorbed some water already.', marks: 2 }
    ]);
    b.onReset(function () { room = b.rand(20, 22); key = 'anh'; cSalt.set('anh'); fresh(); });
    fresh();
  }
});
})();
