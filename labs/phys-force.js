/* EduVerse lab: force and rate of change of momentum (A Level; Edexcel IAL core practical 9).
   A glider on an air track is pulled by a falling mass. Light gates give its speed at two points and the time between
   them. Masses are moved from the glider to the hanger so the total mass stays the same while the force changes. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-force',
  title: 'Force and rate of change of momentum',
  papers: { a: 'Practical skills: Cambridge Papers 3 and 5 · Edexcel IAL Unit 6' },
  aim: 'Investigate the relationship between the resultant force on an object and its rate of change of momentum.',
  theory: { a: 'Newton’s second law: the resultant force on an object is equal to its rate of change of momentum, F = Δp ÷ Δt. Here the force is the weight of the hanging masses, F = mg, and it accelerates the whole system (glider plus all the masses) of total mass M. The change of momentum of the system between the gates is Δp = M(v − u). A graph of Δp ÷ Δt against F should be a straight line through the origin with gradient 1.' },
  apparatus: ['air track with a blower', 'glider carrying a 100 mm card and six 10 g slotted masses', 'thread over a low-friction pulley, with a 10 g hanger', 'two light gates and a data logger', 'top-pan balance', 'metre rule'],
  method: ['Level the air track: the glider should stay at rest when it is left alone with the blower on.', 'Find the total mass M of the glider, the thread, the hanger and all the slotted masses. It stays the same throughout.', 'With only the hanger on the thread, hold the glider at the start, then release it. Record the times from the data logger.', 'Move one 10 g mass from the glider to the hanger and repeat. Carry on until all the masses are on the hanger.', 'For each run work out u, v, the change of momentum M(v − u) and the rate of change of momentum.', 'Plot the rate of change of momentum against the force F = mg.'],
  safety: ['Put a soft stop at the end of the track so the glider does not fly off.', 'Keep feet clear of the falling masses.', 'Do not look into the light gate beams at close range.', 'Move masses from the glider to the hanger: do not add new ones, or the total mass changes.', 'Release the glider from rest at the same place each time, without pushing it.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, G = 9.81, MT = 0.500, CARD = 0.100, S = 0.600, D0 = 0.100, FRIC = 0.004;
    var k = 1, pos = 0, moving = false, last = null, lastK = 0, gen = 0;
    function mh() { return k * 0.010; }
    function acc() { return Math.max(0, (mh() * G - FRIC) / MT); }
    var cK = b.control({ id: 'hang', label: '10 g masses on the thread (hanger included)', type: 'range', min: 1, max: 7, step: 1, value: 1, unit: '', dp: 0, onChange: function (v) { setK(v); } });
    function setK(v) { if (moving) { cK.set(k); return; } k = Math.max(1, Math.min(7, Math.round(v))); cK.set(k); back(); b.note('Hanging mass ' + (k * 10) + ' g, so the pulling force is ' + (mh() * G).toFixed(3) + ' N. The total mass is still 0.500 kg.'); }
    function back() { gen++; moving = false; pos = 0; last = null; rec.disabled = true; rel.disabled = false; cK.disable(false); b.redraw(); }
    b.stageSize(640, 360); b.scene({ bench: 180 });
    var X0 = 96, X1 = 470;
    function gx() { return X0 + pos * (X1 - X0); }
    b.draw(function (g) {
      var x = gx(), i, yT = 238, hy = 212 + pos * 96, onG = 7 - k;
      /* data logger */
      A.shadow(g, 110, 150, 86, 7, .35); A.box3(g, 26, 60, 168, 82, { d: 10, color: '#2f3a44' });
      A.rect(g, 34, 68, 152, 66, '#06110f', 'rgba(0,0,0,.6)', 4);
      A.label(g, 'DATA LOGGER', 110, 78, { align: 'center', size: 9, color: '#9fb9b2' });
      [['card passes A', last ? last.tA.toFixed(4) + ' s' : '–'], ['card passes B', last ? last.tB.toFixed(4) + ' s' : '–'], ['A to B', last ? last.t.toFixed(3) + ' s' : '–']].forEach(function (r, j) { A.label(g, r[0], 42, 94 + j * 14, { size: 10.5, color: '#9fb9b2' }); A.label(g, r[1], 178, 94 + j * 14, { size: 10.5, color: '#65f7df', align: 'right' }); });
      /* air track */
      A.shadow(g, 300, 300, 270, 9, .4);
      A.rect(g, 60, 276, 14, 22, A.metal(g, 60, 0, 74, 0)); A.rect(g, 500, 276, 14, 22, A.metal(g, 500, 0, 514, 0));
      g.save(); g.fillStyle = A.grad(g, 0, yT + 22, 0, yT + 40, [[0, '#cfd8de'], [.3, '#8b97a1'], [1, '#3a444d']]); g.beginPath(); g.moveTo(40, yT + 22); g.lineTo(540, yT + 22); g.lineTo(540, yT + 40); g.lineTo(40, yT + 40); g.closePath(); g.fill();
      g.fillStyle = A.grad(g, 0, yT + 6, 0, yT + 22, [[0, '#eef2f5'], [1, '#aab5be']]); g.beginPath(); g.moveTo(40, yT + 22); g.lineTo(58, yT + 8); g.lineTo(558, yT + 8); g.lineTo(540, yT + 22); g.closePath(); g.fill(); g.restore();
      for (i = 0; i < 40; i++) A.circle(g, 60 + i * 12.2, yT + 16, .9, 'rgba(40,50,60,.55)');
      A.label(g, 'air track', 300, yT + 54, { align: 'center', size: 12, color: C.ink });
      /* light gates */
      [[X0 + 0.143 * (X1 - X0) + 30, 'A'], [X0 + 1.0 * (X1 - X0) + 30, 'B']].forEach(function (q) {
        A.rect(g, q[0] - 3, yT - 62, 6, 76, A.metal(g, q[0] - 3, 0, q[0] + 3, 0)); A.rect(g, q[0] - 12, yT - 70, 24, 14, '#20272e', 'rgba(255,255,255,.2)', 3); A.circle(g, q[0], yT - 63, 2.6, '#5ee39a');
        A.line(g, [[q[0], yT - 56], [q[0], yT + 6]], 'rgba(255,90,90,.5)', 1, [3, 3]); A.label(g, 'gate ' + q[1], q[0], yT - 82, { align: 'center', size: 12, color: C.ink });
      });
      /* thread, pulley and the falling masses */
      A.line(g, [[x + 60, yT - 2], [566, yT - 2]], '#d7cbb4', 1.4); A.line(g, [[578, yT + 10], [578, hy]], '#d7cbb4', 1.4);
      A.rect(g, 548, yT + 4, 22, 6, A.metal(g, 0, yT + 4, 0, yT + 10)); A.ball(g, 566, yT + 10, 12, '#6d7a85'); A.circle(g, 566, yT + 10, 2.4, '#e3e9ee');
      A.mass(g, 578, hy, 26, 4, ''); for (i = 0; i < k; i++) A.mass(g, 578, hy + 5 + i * 7, 30, 6, '');
      A.label(g, k * 10 + ' g falling', 578, hy + 20 + k * 7, { size: 11, color: C.gold, align: 'center' });
      /* glider with its card and the masses still on it */
      g.save(); g.fillStyle = A.grad(g, 0, yT - 8, 0, yT + 10, [[0, '#f6d77a'], [.4, '#d09a2a'], [1, '#7a5512']]); g.beginPath(); g.moveTo(x, yT + 10); g.lineTo(x + 8, yT - 6); g.lineTo(x + 56, yT - 6); g.lineTo(x + 64, yT + 10); g.closePath(); g.fill(); g.restore();
      A.rect(g, x + 14, yT - 44, 36, 38, A.grad(g, x + 14, 0, x + 50, 0, [[0, '#2a323a'], [.5, '#11161b'], [1, '#05080a']]), 'rgba(255,255,255,.25)', 2);
      A.label(g, 'card', x + 32, yT - 54, { align: 'center', size: 11 });
      for (i = 0; i < onG; i++) A.rect(g, x + 52, yT - 11 - i * 5, 12, 4.2, A.grad(g, x + 54, 0, x + 66, 0, [[0, '#e6ecef'], [1, '#5c6873']]), null, 1);
      A.label(g, 'glider: ' + onG + ' masses on it', x + 32, yT - 68, { align: 'center', size: 11, color: C.ink });
      A.label(g, 'Total mass M = 0.500 kg.  Card 100 mm.  Gates 0.600 m apart.', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    var rel = b.action('Release the glider', function () {
      if (moving) return; var a = acc(), my = ++gen;
      if (!(a > 0)) { b.note('The glider does not move: the pulling force is too small.', 'bad'); return; }
      var u = Math.sqrt(2 * a * D0), v = Math.sqrt(2 * a * (D0 + S)), tot = Math.sqrt(2 * (D0 + S + 0.06) / a);
      moving = true; rel.disabled = true; rec.disabled = true; cK.disable(true); last = null; lastK = k;
      b.tween(Math.min(2600, Math.max(900, tot * 700)), function (q) { if (my === gen) pos = q * q; }, function () {
        if (my !== gen) return; pos = 1; moving = false;
        last = { tA: CARD / u * (1 + b.noise(0.004)), tB: CARD / v * (1 + b.noise(0.004)), t: (v - u) / a * (1 + b.noise(0.003)) };
        rec.disabled = false; cK.disable(false); b.note('The glider has passed both gates. Record the logger readings, then put the glider back.', 'ok'); b.redraw();
      });
    }, { gold: true, id: 'release' });
    var rec = b.action('Record the logger readings', function () { if (!last) return; b.record({ m: lastK * 10, tA: last.tA, tB: last.tB, t: last.t }); rec.disabled = true; back(); }, { id: 'record' });
    b.action('Put the glider back', function () { back(); b.note(''); }, { id: 'back' });
    rec.disabled = true;
    b.hotspot({ rect: function () { return { x: gx() - 4, y: 190, w: 76, h: 62 }; }, tip: 'Touch to release the glider', onTap: function () { if (!rel.disabled) rel.click(); else if (!moving) back(); } });
    b.hotspot({ rect: function () { return moving ? null : { x: 558, y: 206, w: 44, h: 66 }; }, tip: 'Touch to move a mass onto the hanger', onTap: function () { if (k < 7) setK(k + 1); else b.note('All the masses are already on the hanger.', 'gold'); } });
    function dp(r) { return MT * (CARD / r.tB - CARD / r.tA); }
    b.table({ columns: [
      { id: 'm', head: 'Hanging mass m / g', dp: 0 },
      { id: 'F', head: 'Force F = mg / N', dp: 3, calc: function (r) { return r.m / 1000 * G; } },
      { id: 'tA', head: 'Card passes A / s', dp: 4 }, { id: 'tB', head: 'Card passes B / s', dp: 4 }, { id: 't', head: 'Time A to B, Δt / s', dp: 3 },
      { id: 'u', head: 'u / m s⁻¹', dp: 3, calc: function (r) { return CARD / r.tA; } }, { id: 'v', head: 'v / m s⁻¹', dp: 3, calc: function (r) { return CARD / r.tB; } },
      { id: 'dp', head: 'Δp = M(v − u) / kg m s⁻¹', dp: 4, calc: dp },
      { id: 'rate', head: 'Δp ÷ Δt / N', dp: 3, calc: function (r) { return dp(r) / r.t; } }
    ], empty: 'No readings yet. Release the glider and record the data logger readings.' });
    b.graph({ title: 'Rate of change of momentum against force', x: 'F', y: 'rate', xLabel: 'force F / N', yLabel: 'rate of change of momentum Δp ÷ Δt / N', fit: 'linear' });
    b.conclusion(function () {
      var f = b.fit('F', 'rate');
      if (!f) return '<span class="muted">Record runs for three or more different hanging masses. The gradient of your line then appears here.</span>';
      return 'Gradient of Δp ÷ Δt against F = <b>' + f.m.toFixed(2) + '</b> (no unit), with an intercept of ' + f.c.toFixed(3) + ' N. A gradient of 1 means the rate of change of momentum equals the resultant force: Newton’s second law. Your gradient is ' + Math.abs((f.m - 1) * 100).toFixed(1) + '% ' + (f.m >= 1 ? 'above' : 'below') + ' 1. A small negative intercept is the friction that is left on the track and the pulley: it makes the resultant force a little less than mg.';
    }, { hide: true, when: function () { return !!b.fit('F', 'rate'); } });
    b.work({ intro: 'Use your own table and graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'dp', q: 'Change of momentum of the system between the gates, for the first row of your table (M = 0.500 kg)', unit: 'kg m s⁻¹', dp: 4, tol: 0.04, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r ? dp(r) : null; }, how: 'u = 0.100 ÷ (time to pass A), v = 0.100 ÷ (time to pass B), then Δp = M(v − u).' },
      { id: 'grad', q: 'Gradient of your Δp ÷ Δt against F line', unit: '', dp: 2, tol: 0.05, need: 'Record runs for three or more hanging masses first.', answer: function () { var f = b.fit('F', 'rate'); return f ? f.m : null; }, how: 'Gradient = change in Δp ÷ Δt divided by change in F, from two points far apart on the line. It has no unit.' },
      { id: 'unc', q: 'Percentage uncertainty in the speed u, if the card is 100 ± 1 mm wide and the timing uncertainty is negligible', unit: '%', dp: 1, tol: 0.05, abs: 0.1, answer: function () { return 1; }, how: 'u = card width ÷ time, so the percentage uncertainty in u equals that in the width: (1 ÷ 100) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'There is still some friction at the pulley and air resistance on the glider.', ok: 1, why: 'The resultant force is then less than mg.' },
        { t: 'The track may not be perfectly level.', ok: 1, why: 'A component of the weight of the glider would add to or oppose the pull.' },
        { t: 'The speeds are averages over the width of the card, not the speeds at an instant.', ok: 1, why: 'The glider is accelerating while the card passes each gate.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'The total mass was kept constant.', ok: 0, why: 'That is correct method: only the force should change.' },
        { t: 'Light gates were used.', ok: 0, why: 'Light gates remove reaction time; they are not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Level the track so the glider stays at rest when left alone.', ok: 1, why: 'No component of weight then acts along the track.' },
        { t: 'Repeat each run and take the mean of the times.', ok: 1, why: 'Random variation is averaged out.' },
        { t: 'Use a narrower card.', ok: 1, why: 'The average speed is then closer to the speed at the gate.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Add extra masses to the hanger from a box.', ok: 0, why: 'The total mass would change, so two things change at once.' },
        { t: 'Give the glider a push to start it.', ok: 0, why: 'It must start from rest in the same way every time.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why masses are moved from the glider to the hanger, not added to the hanger from elsewhere.', a: 'The force accelerates the whole system: glider, thread, hanger and all the masses. Moving masses keeps the total mass M constant, so the force is the only variable that changes. Adding masses would change both the force and the mass.', marks: 2 },
      { q: 'State Newton’s second law in terms of momentum, and show that it reduces to F = ma for constant mass.', a: 'The resultant force on an object is proportional to (equal to, in SI units) its rate of change of momentum: F = Δp ÷ Δt. For constant mass Δp = mΔv, so F = mΔv ÷ Δt = ma.', marks: 3 },
      { q: 'A student’s line has a small negative intercept on the Δp ÷ Δt axis. Suggest the cause.', a: 'A constant resistive force, such as friction at the pulley, acts against the pull. The resultant force is mg minus this force, so every point is lower by the same amount and the line is shifted down.', marks: 2 }
    ]);
    b.onReset(function () { k = 1; cK.set(1); back(); b.note(''); });
  }
});
})();
