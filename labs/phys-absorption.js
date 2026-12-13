/* EduVerse lab: absorption of gamma radiation by lead (A Level; Edexcel IAL core practical 15).
   The student measures the background, puts lead sheets between a sealed gamma source and a GM tube, counts for 30 s
   at each thickness and plots ln C against thickness. Counts are random, as real counts are. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-absorption',
  title: 'Absorption of gamma radiation by lead',
  papers: { a: 'Practical skills: Cambridge Papers 3 and 5 · Edexcel IAL Unit 6' },
  aim: 'Find how the count rate from a gamma source falls as the thickness of lead between the source and the detector increases, and find the half-thickness of lead.',
  theory: { a: 'Gamma radiation is absorbed exponentially: C = C₀e^(−μx), where C is the corrected count rate, x is the thickness of absorber and μ is the linear absorption coefficient. Taking logs gives ln C = ln C₀ − μx, so a graph of ln C against x is a straight line of gradient −μ. The half-thickness, which halves the count rate, is x½ = ln 2 ÷ μ.' },
  apparatus: ['sealed cobalt-60 gamma source in a lead-lined holder', 'long tongs', 'lead sheets, each 3 mm thick', 'Geiger–Müller tube', 'counter with a timer', 'metre rule to keep the source and tube a fixed distance apart'],
  method: ['With the source shut in its box, count for 120 s to find the background count rate.', 'Place the source in its holder, a fixed distance from the GM tube. Do not move either of them again.', 'With no lead in the way, count for 30 s and record the count.', 'Add lead sheets one at a time. Count for 30 s at each thickness and record the count.', 'Subtract the background count rate from each count rate to get the corrected count rate C.', 'Plot ln C against thickness x. The gradient is −μ and the half-thickness is ln 2 ÷ μ.'],
  safety: ['Handle the source only with long tongs and never point it at anyone.', 'Keep the source in its lead-lined box whenever it is not in use.', 'Keep as far from the source as you can, and keep the time it is out of its box short.', 'Wash your hands after handling lead sheets.', 'Keep the distance from the source to the tube the same throughout: the count rate also depends on distance.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, MU = 0.062, SHEET = 3, GATE = 30, BGT = 120;
    var R0 = b.rand(38, 46), BG = b.rand(0.36, 0.5), n = 0, bg = null, target = 0, shown = 0, last = null, busy = '';
    function counts(mean) { return Math.max(0, Math.round(mean + Math.sqrt(mean) * b.noise(1))); }
    function trueRate() { return R0 * Math.exp(-MU * SHEET * n); }
    var cN = b.control({ id: 'sheets', label: 'Lead sheets between the source and the tube', type: 'range', min: 0, max: 10, step: 1, value: 0, unit: 'sheets', dp: 0, onChange: function (v) { setN(v); } });
    function setN(v) { if (busy) { cN.set(n); return; } v = Math.max(0, Math.min(10, Math.round(v))); n = v; cN.set(v); last = null; shown = 0; rec.disabled = true; rX.set((n * SHEET) + ' mm'); b.note(''); b.redraw(); }
    var rX = b.readout('Thickness of lead'); rX.set('0 mm');
    var T = b.timer({ label: 'Counter clock', speed: 15, max: GATE, onTick: function (t) { shown = Math.round(target * t / GATE); }, onEnd: function () { shown = target; last = target; busy = ''; rec.disabled = false; sync(); b.note('Count finished: ' + target + ' counts in 30 s. Record it, then add another sheet.', 'ok'); } });
    var TB = b.timer({ label: 'Background clock', speed: 20, max: BGT, onTick: function (t) { shown = Math.round(target * t / BGT); }, onEnd: function () { shown = target; bg = target / BGT; busy = ''; sync(); b.note('Background: ' + target + ' counts in 120 s, which is ' + bg.toFixed(2) + ' counts per second. It is subtracted from every count rate.', 'ok'); } });
    b.stageSize(640, 360); b.scene({ bench: 196 });
    b.draw(function (g, t) {
      var x0 = 196, i, att = Math.exp(-MU * SHEET * n), boxed = busy === 'bg' || bg == null;
      /* source in its lead-lined holder */
      A.shadow(g, 104, 300, 62, 7, .4); A.box3(g, 56, 222, 86, 70, { d: 12, color: '#4a525a' });
      A.rect(g, 70, 236, 58, 42, '#f0b429', 'rgba(0,0,0,.5)', 4);
      g.save(); g.translate(99, 257); g.fillStyle = '#1a1a1a'; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 15, i * 2.094 - .52, i * 2.094 + .52); g.closePath(); g.fill(); } g.fillStyle = '#f0b429'; g.beginPath(); g.arc(0, 0, 5, 0, 6.2832); g.fill(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(0, 0, 3, 0, 6.2832); g.fill(); g.restore();
      A.label(g, boxed ? 'source shut in its box' : 'cobalt-60 source', 99, 206, { align: 'center', size: 12, color: boxed ? C.dim : C.ink });
      if (!boxed) { A.rect(g, 142, 250, 14, 12, A.metal(g, 0, 250, 0, 262)); A.ball(g, 158, 256, 5, '#c9d2d9'); }
      /* gamma rays, fainter after the lead */
      if (!boxed) for (i = -2; i <= 2; i++) {
        A.line(g, [[164, 256], [x0, 256 + i * 5]], 'rgba(240,180,41,.55)', 1.2, [5, 5]);
        A.line(g, [[x0 + n * 9 + 4, 256 + i * 5], [372, 256 + i * 6.5]], 'rgba(240,180,41,' + (0.08 + 0.47 * att).toFixed(2) + ')', 1.2, [5, 5]);
      }
      /* lead sheets standing between the source and the tube */
      for (i = 0; i < n; i++) { A.rect(g, x0 + i * 9, 214, 8, 82, A.grad(g, x0 + i * 9, 0, x0 + i * 9 + 8, 0, [[0, '#8f99a3'], [.35, '#5d6770'], [1, '#2b3238']]), 'rgba(255,255,255,.18)', 1); }
      if (n) { A.shadow(g, x0 + n * 4.5 + 6, 300, 14 + n * 5, 5, .35); A.label(g, n * SHEET + ' mm of lead', x0 + n * 4.5, 200, { align: 'center', size: 12, color: C.ink }); }
      else A.label(g, 'no lead', x0 + 20, 200, { align: 'center', size: 12 });
      /* spare sheets lying on the bench */
      A.shadow(g, 250, 346, 54, 5, .3);
      for (i = 0; i < Math.min(5, 10 - n); i++) A.rect(g, 206, 336 - i * 5, 86, 4.4, A.grad(g, 0, 336 - i * 5, 0, 340 - i * 5, [[0, '#9aa4ad'], [1, '#4a535b']]), 'rgba(255,255,255,.2)', 1);
      A.label(g, 'spare lead sheets', 250, 352, { align: 'center', size: 11 });
      /* GM tube on a stand, and its lead to the counter */
      A.shadow(g, 420, 300, 60, 6, .35);
      A.rect(g, 414, 262, 8, 34, A.metal(g, 414, 0, 422, 0)); A.rect(g, 396, 294, 44, 6, '#3a444d', null, 2);
      A.rect(g, 372, 240, 92, 32, A.grad(g, 0, 240, 0, 272, [[0, '#e3e9ee'], [.3, '#9aa6b1'], [.8, '#56626c'], [1, '#2a323a']]), 'rgba(255,255,255,.2)', 8);
      g.save(); g.fillStyle = 'rgba(40,46,52,.9)'; g.beginPath(); g.ellipse(374, 256, 5, 15, 0, 0, 6.2832); g.fill(); g.restore();
      A.label(g, 'GM tube', 418, 226, { align: 'center', size: 12, color: C.ink });
      A.wire(g, [[464, 256], [486, 262], [498, 240], [506, 226]], '#20252b', 3, true);
      /* counter */
      A.shadow(g, 548, 244, 76, 7, .38); A.box3(g, 476, 164, 140, 70, { d: 10, color: '#2f3a44' });
      A.rect(g, 486, 174, 120, 30, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 20px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(shown), 546, 190); g.restore();
      A.label(g, busy ? 'COUNTING' : 'COUNTER', 546, 218, { align: 'center', size: 10, color: busy ? C.gold : '#c3ccd3' });
      A.circle(g, 598, 218, 4, busy && Math.floor(t * 6) % 2 ? '#ff6b6b' : '#3a2a2a');
      A.label(g, bg == null ? 'Measure the background first, with the source shut in its box.' : 'Background: ' + bg.toFixed(2) + ' counts per second', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { bgBtn.disabled = !!busy; go.disabled = !!busy || bg == null; cN.disable(!!busy); }
    var bgBtn = b.action('Measure the background (120 s)', function () { if (busy) return; busy = 'bg'; last = null; rec.disabled = true; target = counts(BG * BGT); shown = 0; TB.reset(); TB.start(); sync(); b.note('The source is shut in its box. Counting the background for 120 s.'); }, { id: 'bg' });
    var go = b.action('Start a 30 s count', function () { if (busy || bg == null) return; busy = 'count'; last = null; rec.disabled = true; target = counts((trueRate() + BG) * GATE); shown = 0; T.reset(); T.start(); sync(); b.note('Counting for 30 s. Keep the source and the tube where they are.'); }, { gold: true, id: 'count' });
    var rec = b.action('Record this count', function () { if (last == null) return; b.record({ x: n * SHEET, count: last, bg: bg }); last = null; rec.disabled = true; }, { id: 'record' });
    rec.disabled = true; sync();
    b.hotspot({ x: 200, y: 304, w: 100, h: 42, tip: 'Touch to add a lead sheet', onTap: function () { if (n < 10) setN(n + 1); } });
    b.hotspot({ rect: function () { return n ? { x: 192, y: 210, w: n * 9 + 8, h: 90 } : null; }, tip: 'Touch to take a sheet away', onTap: function () { setN(n - 1); } });
    b.hotspot({ x: 476, y: 160, w: 144, h: 76, tip: 'Touch to start a 30 s count', onTap: function () { if (!go.disabled) go.click(); else if (bg == null && !busy) b.note('Measure the background first.', 'bad'); } });
    b.table({ columns: [
      { id: 'x', head: 'Thickness of lead x / mm', dp: 0 }, { id: 'count', head: 'Count in 30 s', dp: 0 },
      { id: 'R', head: 'Count rate / s⁻¹', dp: 2, calc: function (r) { return r.count / GATE; } },
      { id: 'C', head: 'Corrected count rate C / s⁻¹', dp: 2, calc: function (r) { return r.count / GATE - (parseFloat(r.bg) || 0); } },
      { id: 'lnC', head: 'ln (C / s⁻¹)', dp: 3, calc: function (r) { var c = r.count / GATE - (parseFloat(r.bg) || 0); return c > 0 ? Math.log(c) : NaN; } }
    ], empty: 'No counts yet. Measure the background, count with no lead, then add lead sheets one at a time.' });
    b.graph({ title: 'Corrected count rate against thickness of lead', x: 'x', y: 'C', xLabel: 'thickness of lead x / mm', yLabel: 'corrected count rate C / s⁻¹', fit: 'smooth' });
    b.graph({ title: 'Graph of ln C against thickness of lead', x: 'x', y: 'lnC', xLabel: 'thickness of lead x / mm', yLabel: 'ln (C / s⁻¹)', fit: 'linear', zeroY: false });
    b.conclusion(function () {
      var f = b.fit('x', 'lnC');
      if (!f || !(f.m < 0)) return '<span class="muted">Record counts at three or more thicknesses of lead. The absorption coefficient and the half-thickness from your own line then appear here.</span>';
      var mu = -f.m, half = Math.LN2 / mu;
      return 'Gradient of ln C against x = <b>−' + mu.toFixed(3) + ' mm⁻¹</b>, so the linear absorption coefficient μ = <b>' + mu.toFixed(3) + ' mm⁻¹</b>. Half-thickness = ln 2 ÷ μ = <b>' + half.toFixed(1) + ' mm</b> of lead. For cobalt-60 gamma radiation in lead the accepted values are about 0.06 mm⁻¹ and about 11 mm. Counts are random, so your points scatter about the line: the scatter is largest where the count is smallest.';
    }, { hide: true, when: function () { var f = b.fit('x', 'lnC'); return !!(f && f.m < 0); } });
    b.work({ intro: 'Use your graph of ln C against thickness. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'mu', q: 'Linear absorption coefficient μ of lead (the size of the gradient of your line)', unit: 'mm⁻¹', dp: 3, tol: 0.06, need: 'Record counts at three or more thicknesses first.', answer: function () { var f = b.fit('x', 'lnC'); return f && f.m < 0 ? -f.m : null; }, how: 'ln C = ln C₀ − μx, so the gradient of ln C against x is −μ.' },
      { id: 'half', q: 'Half-thickness of lead for this radiation', unit: 'mm', dp: 1, tol: 0.06, need: 'Record counts at three or more thicknesses first.', answer: function () { var f = b.fit('x', 'lnC'); return f && f.m < 0 ? Math.LN2 / -f.m : null; }, how: 'The count rate halves when μx = ln 2, so x½ = ln 2 ÷ μ.' },
      { id: 'unc', q: 'Percentage uncertainty in the first count in your table, taking the uncertainty in a count N as √N', unit: '%', dp: 1, tol: 0.06, abs: 0.1, need: 'Record a count first.', answer: function (rows) { var r = rows[0]; return r && r.count > 0 ? 100 / Math.sqrt(r.count) : null; }, how: 'Percentage uncertainty = (√N ÷ N) × 100 = 100 ÷ √N. Larger counts have a smaller percentage uncertainty.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Radioactive decay is random, so repeated counts differ.', ok: 1, why: 'The uncertainty in a count N is about √N.' },
        { t: 'With thick lead the count is close to the background, so the corrected rate is very uncertain.', ok: 1, why: 'A small difference between two similar numbers has a large percentage uncertainty.' },
        { t: 'Radiation scattered by the bench and the lead can still reach the tube.', ok: 1, why: 'The count is then higher than absorption alone would give.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was affected and how.' },
        { t: 'The half-life of cobalt-60 is too short.', ok: 0, why: 'It is over five years, so the activity does not change during the experiment.' },
        { t: 'Lead is a dense metal.', ok: 0, why: 'That is why it is a good absorber; it is not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Count for longer at each thickness.', ok: 1, why: 'A larger count has a smaller percentage uncertainty.' },
        { t: 'Repeat each count and take the mean.', ok: 1, why: 'Random variation is averaged out.' },
        { t: 'Measure the background for a long time, and keep the source-to-tube distance fixed.', ok: 1, why: 'The correction is well known and distance is not a second variable.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Hold the source by hand to keep it steady.', ok: 0, why: 'A source is only ever handled with long tongs.' },
        { t: 'Move the source closer each time lead is added.', ok: 0, why: 'The distance must stay the same, or two things change at once.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the background count rate must be subtracted from every reading.', a: 'The GM tube also detects radiation from the surroundings: rocks, building materials, cosmic rays. This is counted whether or not the source is present, so it must be subtracted to find the count rate due to the source alone.', marks: 2 },
      { q: 'A thickness of 22 mm of lead reduces the corrected count rate from 40 s⁻¹ to 10 s⁻¹. Calculate the half-thickness and the absorption coefficient.', a: 'The count rate has fallen to one quarter, which is two half-thicknesses, so x½ = 22 ÷ 2 = 11 mm. μ = ln 2 ÷ x½ = 0.693 ÷ 11 = 0.063 mm⁻¹.', marks: 3 },
      { q: 'Why is the distance between the source and the GM tube kept constant?', a: 'The count rate also falls with distance (inverse-square law). If the distance changed as well as the thickness of lead, the effect of the lead alone could not be found: it is a control variable.', marks: 2 }
    ]);
    b.onReset(function () { R0 = b.rand(38, 46); BG = b.rand(0.36, 0.5); n = 0; cN.set(0); bg = null; busy = ''; last = null; shown = 0; rec.disabled = true; rX.set('0 mm'); sync(); b.note(''); });
  }
});
})();
