/* EduVerse lab: electrolysis of copper(II) sulfate with copper electrodes, to find the Faraday constant (A Level).
   The student weighs the cathode, passes a known current for a known time, washes, dries and weighs it again. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-faraday',
  title: 'Electrolysis and the Faraday constant',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Find how the mass of copper deposited in electrolysis depends on the charge passed, and use the results to find the Faraday constant.',
  theory: { a: 'At the cathode Cu²⁺(aq) + 2e⁻ → Cu(s). The charge passed is Q = It. One mole of copper needs two moles of electrons, a charge of 2F, so the mass deposited is m = MQ ÷ 2F, where M = 63.5 g mol⁻¹. A graph of m against Q is a straight line through the origin with gradient M ÷ 2F, so F = M ÷ (2 × gradient).' },
  apparatus: ['two clean copper electrodes', 'copper(II) sulfate solution, 0.5 mol dm⁻³, in a beaker', 'd.c. supply, ammeter and variable resistor', 'stop clock', 'balance reading to 0.001 g', 'distilled water and propanone for washing and drying'],
  method: ['Clean the copper cathode with emery paper, wash it, dry it and weigh it.', 'Connect it to the negative terminal of the supply and put both electrodes in the solution.', 'Switch on, adjust the current to the chosen value and start the clock. Keep the current constant.', 'After the chosen time, switch off. Remove the cathode, wash it gently with distilled water and then propanone, let it dry and weigh it again.', 'Repeat for different currents or times.', 'Plot the mass of copper deposited against the charge passed.'],
  safety: ['Copper(II) sulfate is harmful: wear eye protection.', 'Propanone is highly flammable: keep it away from flames.', 'Wash the cathode gently so that the deposit does not flake off.', 'Keep the current steady with the variable resistor.', 'Do not let the electrodes touch.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, F = 96485, M = 63.55, cur = 0.5, mins = 10, m0 = null, m1 = null, on = false, done = false, dep = 0, prog = 0, base = b.rand(11.2, 12.6), gen = 0;
    var cI = b.control({ id: 'current', label: 'Current', type: 'range', min: 0.2, max: 1, step: 0.1, value: 0.5, unit: 'A', dp: 1, onChange: function (v) { if (on || done) { cI.set(cur); return; } cur = v; } });
    var cT = b.control({ id: 'time', label: 'Time the current flows', type: 'select', value: 10, options: [[5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [20, '20 minutes'], [30, '30 minutes']], onChange: function (v) { if (on || done) { cT.set(mins); return; } mins = v; } });
    function fresh() { gen++; base = base + dep; dep = 0; m0 = null; m1 = null; on = false; done = false; prog = 0; sync(); b.redraw(); }
    b.stageSize(640, 380); b.scene({ bench: 214 });
    function screen(g, x, y, w, text) { A.rect(g, x, y, w, 24, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 15px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 7; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 12.5); g.restore(); }
    b.draw(function (g, t) {
      var sp, i, grow = (done ? 1 : prog) * Math.min(1, cur * mins / 12);
      sp = A.supply(g, 28, 226, 108, 56, { value: on ? '6.0 V' : 'off', label: 'd.c. supply', on: on });
      /* ammeter */
      A.shadow(g, 212, 250, 60, 6, .35); A.box3(g, 160, 196, 104, 46, { d: 8, color: '#2f3a44' }); screen(g, 168, 203, 88, (on ? cur * (1 + 0.004 * Math.sin(t * 3)) : 0).toFixed(2) + ' A'); A.label(g, 'AMMETER', 212, 234, { align: 'center', size: 9, color: '#c3ccd3' });
      A.wire(g, [sp.plus, [146, 262], [152, 226], [160, 222]], '#c0392b', 3.4); A.wire(g, [[264, 222], [300, 196], [336, 190], [348, 204]], '#c0392b', 3.4);
      A.wire(g, [sp.minus, [96, 318], [250, 348], [440, 330], [452, 230], [436, 204]], '#20252b', 3.4);
      /* beaker with two copper electrodes */
      A.beaker(g, 322, 222, 140, 118, { level: 0.82, liquid: 'rgba(50,130,235,.42)' });
      A.rect(g, 342, 196, 14, 124, A.grad(g, 342, 0, 356, 0, [[0, '#e9a877'], [.4, '#c8763f'], [1, '#7a431c']]), 'rgba(255,255,255,.2)', 2);
      A.rect(g, 428, 196, 14, 124, A.grad(g, 428, 0, 442, 0, [[0, '#e9a877'], [.4, '#c8763f'], [1, '#7a431c']]), 'rgba(255,255,255,.2)', 2);
      if (grow > 0) A.rect(g, 425 - 3 * grow, 250, 20 + 6 * grow, 70, 'rgba(214,120,70,' + (0.35 + 0.5 * grow).toFixed(2) + ')', null, 3);
      if (on) for (i = 0; i < 6; i++) { var ph = (t * 0.35 + i / 6) % 1; A.circle(g, 360 + ph * 64, 262 + (i % 3) * 18, 2.2, 'rgba(120,190,255,.9)'); }
      A.label(g, 'anode (+)', 349, 184, { align: 'center', size: 11 }); A.label(g, 'cathode (−)', 440, 184, { align: 'center', size: 11, color: C.gold });
      A.label(g, 'copper(II) sulfate solution', 392, 356, { align: 'center', size: 11 });
      if (on) A.label(g, 'Cu²⁺ ions move to the cathode', 392, 164, { align: 'center', size: 11, color: C.blue });
      /* balance */
      A.shadow(g, 556, 318, 66, 6, .35); A.box3(g, 500, 266, 112, 44, { d: 8, color: '#2f3a44' }); screen(g, 508, 274, 96, (m1 != null ? m1 : m0 != null && !on && !done ? m0 : 0).toFixed(3) + ' g'); A.rect(g, 512, 252, 88, 5, A.metal(g, 0, 252, 0, 257), null, 2);
      A.label(g, 'balance', 556, 332, { align: 'center', size: 11 });
      /* stop clock */
      A.shadow(g, 556, 206, 50, 5, .3); A.box3(g, 512, 160, 88, 40, { d: 7, color: '#2f3a44' }); screen(g, 519, 167, 74, (on ? Math.floor(prog * mins) : done ? mins : 0) + ' min');
      A.label(g, m0 == null ? 'Weigh the clean, dry cathode first.' : on ? 'Current flowing: copper is being deposited on the cathode.' : done && m1 == null ? 'Switched off. Wash, dry and weigh the cathode.' : m1 != null ? 'Record the result.' : 'Set the current and the time, then switch on.', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { wBtn.disabled = m0 != null; goBtn.disabled = m0 == null || on || done; dBtn.disabled = !done || m1 != null; rBtn.disabled = m1 == null; cI.disable(on || done); cT.disable(on || done); }
    var wBtn = b.action('Weigh the clean cathode', function () { m0 = Math.round((base + b.noise(0.0006)) * 1000) / 1000; sync(); b.note('Mass of the cathode before = ' + m0.toFixed(3) + ' g.'); }, { id: 'weigh' });
    var goBtn = b.action('Switch on for the chosen time', function () {
      var my = ++gen; on = true; prog = 0; dep = M / (2 * F) * cur * mins * 60 * (0.985 + b.noise(0.006)) + b.noise(0.0008); sync(); b.animate(true);
      b.tween(3200, function (k) { if (my === gen) prog = k; }, function () { if (my !== gen) return; on = false; done = true; prog = 1; b.animate(false); sync(); b.note(mins + ' minutes at ' + cur.toFixed(1) + ' A. The supply is off. Wash and dry the cathode, then weigh it.', 'ok'); b.redraw(); });
    }, { gold: true, id: 'run' });
    var dBtn = b.action('Wash, dry and weigh the cathode', function () { m1 = Math.round((base + dep + b.noise(0.0006)) * 1000) / 1000; sync(); b.note('Mass of the cathode after = ' + m1.toFixed(3) + ' g.'); }, { id: 'dry' });
    var rBtn = b.action('Record the result', function () { b.record({ I: cur, tmin: mins, m0: m0, m1: m1 }); fresh(); b.note('Recorded. Change the current or the time and run again.', 'ok'); }, { id: 'record' });
    b.hotspot({ x: 498, y: 246, w: 116, h: 70, tip: 'Touch the balance to weigh the cathode', onTap: function () { if (!wBtn.disabled) wBtn.click(); else if (!dBtn.disabled) dBtn.click(); else b.note('The cathode is in the solution. Switch on, or record the result.'); } });
    b.hotspot({ x: 26, y: 210, w: 112, h: 76, tip: 'Touch the supply to switch on', onTap: function () { if (!goBtn.disabled) goBtn.click(); else b.note(m0 == null ? 'Weigh the cathode first.' : 'The run is already under way or finished.'); } });
    b.table({ columns: [
      { id: 'I', head: 'Current I / A', dp: 2 }, { id: 't', head: 'Time t / s', dp: 0, calc: function (r) { return r.tmin * 60; } },
      { id: 'Q', head: 'Charge Q = It / C', dp: 0, calc: function (r) { return r.I * r.tmin * 60; } },
      { id: 'm0', head: 'Mass before / g', dp: 3 }, { id: 'm1', head: 'Mass after / g', dp: 3 },
      { id: 'dm', head: 'Mass of copper m / g', dp: 3, calc: function (r) { return r.m1 - r.m0; } }
    ], empty: 'No results yet. Weigh the cathode, switch on, then wash, dry and weigh it again.' });
    b.graph({ title: 'Mass of copper deposited against charge passed', x: 'Q', y: 'dm', xLabel: 'charge Q / C', yLabel: 'mass of copper m / g', fit: 'origin' });
    b.conclusion(function () {
      var f = b.fit('Q', 'dm', { origin: true });
      if (!f || !(f.m > 0)) return '<span class="muted">Record runs with two or more different charges. The Faraday constant from your own line then appears here.</span>';
      var Fv = 63.5 / (2 * f.m);
      return 'Gradient of m against Q = <b>' + (f.m * 1e4).toFixed(2) + ' × 10⁻⁴ g C⁻¹</b>. The gradient is M ÷ 2F, so F = 63.5 ÷ (2 × gradient) = <b>' + (Fv / 1e4).toFixed(2) + ' × 10⁴ C mol⁻¹</b>. The accepted value is 9.65 × 10⁴ C mol⁻¹: yours is ' + Math.abs((Fv - 96500) / 96500 * 100).toFixed(1) + '% ' + (Fv > 96500 ? 'above' : 'below') + ' it. A value a little too high is expected, because some copper is lost when the cathode is washed.';
    }, { hide: true, when: function () { var f = b.fit('Q', 'dm', { origin: true }); return !!(f && f.m > 0); } });
    b.work({ intro: 'Use your own table and graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'Q', q: 'Charge passed in the first row of your table', unit: 'C', dp: 0, tol: 0.02, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r ? r.I * r.tmin * 60 : null; }, how: 'Q = It, with the time in seconds.' },
      { id: 'grad', q: 'Gradient of your mass against charge line', unit: '× 10⁻⁴ g C⁻¹', dp: 2, tol: 0.05, need: 'Record runs with two or more different charges first.', answer: function () { var f = b.fit('Q', 'dm', { origin: true }); return f && f.m > 0 ? f.m * 1e4 : null; }, how: 'The line passes through the origin: gradient = m ÷ Q, from a point far along the line.' },
      { id: 'F', q: 'Faraday constant from your gradient (Ar of Cu = 63.5)', unit: '× 10⁴ C mol⁻¹', dp: 2, tol: 0.05, need: 'Record runs with two or more different charges first.', answer: function () { var f = b.fit('Q', 'dm', { origin: true }); return f && f.m > 0 ? 63.5 / (2 * f.m) / 1e4 : null; }, how: 'One mole of copper needs 2F of charge, so gradient = M ÷ 2F and F = M ÷ (2 × gradient).' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Some copper flakes off the cathode when it is washed and dried.', ok: 1, why: 'The mass gained is too small, so F comes out too high.' },
        { t: 'The current drifts during the run.', ok: 1, why: 'The charge is then not exactly I × t.' },
        { t: 'The mass of copper deposited is small.', ok: 1, why: 'The balance uncertainty is a large percentage of it.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'Copper electrodes were used.', ok: 0, why: 'Copper electrodes keep the concentration of the solution constant.' },
        { t: 'The solution is blue.', ok: 0, why: 'The colour is not a source of uncertainty.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a longer time or a larger current to deposit more copper.', ok: 1, why: 'The percentage uncertainty in the mass is smaller.' },
        { t: 'Adjust a variable resistor to keep the current constant, or record it at intervals.', ok: 1, why: 'The charge is known more accurately.' },
        { t: 'Rinse the cathode gently with propanone and let it dry in air, without wiping.', ok: 1, why: 'Less of the deposit is lost.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a very large current to save time.', ok: 0, why: 'The copper then forms a loose, powdery deposit that falls off.' },
        { t: 'Weigh the cathode while it is still wet.', ok: 0, why: 'The water adds to the mass.' }
      ] }
    ] });
    b.questions([
      { q: 'Write the half-equations for the reactions at the two copper electrodes.', a: 'Cathode: Cu²⁺(aq) + 2e⁻ → Cu(s). Anode: Cu(s) → Cu²⁺(aq) + 2e⁻. The anode loses the same mass of copper as the cathode gains, so the concentration of the solution stays the same.', marks: 2 },
      { q: 'A current of 0.50 A flows for 20 minutes. Calculate the mass of copper deposited. (F = 96 500 C mol⁻¹, Ar of Cu = 63.5)', a: 'Q = It = 0.50 × 20 × 60 = 600 C. Moles of electrons = 600 ÷ 96 500 = 6.22 × 10⁻³ mol. Moles of Cu = 3.11 × 10⁻³ mol. Mass = 3.11 × 10⁻³ × 63.5 = 0.197 g.', marks: 3 },
      { q: 'Explain how the Avogadro constant can be found from the Faraday constant.', a: 'F is the charge on one mole of electrons, so F = Le, where e is the charge on one electron (1.60 × 10⁻¹⁹ C). L = F ÷ e = 96 500 ÷ 1.60 × 10⁻¹⁹ = 6.03 × 10²³ mol⁻¹.', marks: 2 }
    ]);
    b.onReset(function () { base = b.rand(11.2, 12.6); dep = 0; cur = 0.5; cI.set(0.5); mins = 10; cT.set(10); fresh(); b.note(''); });
    sync();
  }
});
})();
