/* EduVerse lab: the Hill reaction (A Level). Isolated chloroplasts in the light reduce the blue dye DCPIP, which
   stands in for NADP. The student follows the fall in absorbance with a colorimeter at different light intensities,
   with dark and boiled controls. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-hill',
  title: 'The Hill reaction with DCPIP',
  papers: { a: 'Paper 5: Planning, Analysis and Evaluation · Paper 3 skills' },
  aim: 'Investigate how light intensity affects the rate of the light-dependent stage of photosynthesis, using the reduction of DCPIP by isolated chloroplasts.',
  theory: { a: 'In the light-dependent stage, electrons from the photolysis of water pass along the electron transport chain and reduce NADP. DCPIP is a blue dye that accepts these electrons in place of NADP and becomes colourless when it is reduced. The faster the light-dependent stage, the faster the blue colour fades, so the rate is the fall in absorbance per minute. Light intensity is proportional to 1 ÷ d², where d is the distance from the lamp. No reduction happens in the dark, or with boiled chloroplasts, whose proteins are denatured.' },
  apparatus: ['fresh spinach leaves, ground in ice-cold isolation medium and filtered', 'chloroplast suspension kept on ice', 'DCPIP solution', 'colorimeter with a red filter, and cuvettes', 'bench lamp and metre rule', 'aluminium foil', 'stop clock'],
  method: ['Keep the chloroplast suspension on ice and in dim light until it is used.', 'Zero the colorimeter with a cuvette of chloroplast suspension without DCPIP.', 'Add DCPIP to the chloroplast suspension in a cuvette, mix, and take the absorbance at once.', 'Place the cuvette at the chosen distance from the lamp and start the clock.', 'Record the absorbance every 30 s for up to 5 minutes.', 'Repeat at other distances, then with a tube wrapped in foil and with boiled chloroplasts as controls.'],
  safety: ['The lamp gets hot: do not touch the bulb.', 'DCPIP stains skin and clothes.', 'Keep everything cold: isolated chloroplasts lose activity quickly when warm.', 'Work quickly and in dim light before each run starts.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, d = 20, treat = 'light', run = 0, going = false, rate = 0, Aabs = 0.85, shown = 0.85, lastRec = -1;
    var cD = b.control({ id: 'dist', label: 'Distance of the lamp from the cuvette', type: 'range', min: 10, max: 50, step: 10, value: 20, unit: 'cm', dp: 0, onChange: function (v) { if (going) { cD.set(d); return; } d = v; } });
    var cT = b.control({ id: 'treat', label: 'Tube', type: 'select', value: 'light', options: [['light', 'Chloroplasts + DCPIP in the light'], ['dark', 'Control: tube wrapped in foil'], ['boiled', 'Control: boiled chloroplasts']], onChange: function (v) { if (going) { cT.set(treat); return; } treat = v; } });
    function intensity() { return 1000 / (d * d); }
    var T = b.timer({ label: 'Stop clock', speed: 15, max: 300, onTick: function (t) { Aabs = Math.max(0.05, 0.85 - rate * t / 60); shown = Math.round((Aabs + b.noise(0.004)) * 1000) / 1000; }, onEnd: function () { going = false; sync(); b.note('Five minutes are up. Record the last absorbance, then set up the next tube.', 'ok'); } });
    b.stageSize(640, 380); b.scene({ bench: 230 });
    b.draw(function (g) {
      var f = (Aabs - 0.05) / 0.8, lx = 62 + d * 4.73, col = 'rgba(' + Math.round(60 + 70 * (1 - f)) + ',' + Math.round(150 + 40 * (1 - f)) + ',' + Math.round(110 + 110 * f) + ',.7)';
      /* metre rule and lamp */
      A.ruler(g, 60, 318, 260, { max: 55, major: 10, minor: 1 }); A.label(g, 'distance from the cuvette / cm', 190, 350, { align: 'center', size: 10.5 });
      A.shadow(g, lx, 318, 30, 5, .35); A.rect(g, lx - 3, 250, 6, 66, A.metal(g, lx - 3, 0, lx + 3, 0)); A.rect(g, lx - 20, 312, 40, 6, '#3a444d', null, 2);
      if (treat !== 'dark' || true) { var gl = g.createRadialGradient(lx, 244, 4, lx, 244, 150); gl.addColorStop(0, 'rgba(255,230,140,' + (going || run ? .32 : .16) + ')'); gl.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = gl; g.fillRect(lx - 150, 94, 300, 300); }
      A.ball(g, lx, 244, 15, '#ffe08a'); A.label(g, 'lamp', lx, 216, { align: 'center', size: 11 });
      g.save(); g.fillStyle = 'rgba(255,230,140,.10)'; g.beginPath(); g.moveTo(lx - 14, 238); g.lineTo(64, 250); g.lineTo(64, 300); g.lineTo(lx - 14, 252); g.closePath(); g.fill(); g.restore();
      /* cuvette on the bench */
      A.shadow(g, 54, 318, 22, 4, .35); A.rect(g, 40, 246, 24, 68, 'rgba(200,228,255,.10)', C.glass, 2); A.rect(g, 42, 262, 20, 50, treat === 'boiled' ? 'rgba(70,110,200,.75)' : col, null, 2); A.glint(g, 42, 250, 3, 60);
      if (treat === 'dark') A.rect(g, 37, 244, 30, 72, A.grad(g, 37, 0, 67, 0, [[0, '#e9edf0'], [.4, '#9aa6b1'], [1, '#56626c']]), 'rgba(255,255,255,.3)', 3);
      A.label(g, treat === 'dark' ? 'cuvette wrapped in foil' : treat === 'boiled' ? 'boiled chloroplasts + DCPIP' : 'chloroplasts + DCPIP', 30, 232, { size: 11, color: C.ink });
      /* colorimeter */
      A.shadow(g, 520, 336, 86, 7, .38); A.box3(g, 444, 250, 152, 78, { d: 10, color: '#2f3a44' }); A.rect(g, 456, 262, 98, 30, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 19px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(run ? shown.toFixed(3) : '0.850', 505, 277.5); g.restore();
      A.label(g, 'ABSORBANCE', 505, 304, { align: 'center', size: 9, color: '#c3ccd3' }); A.circle(g, 466, 316, 4, '#ff6b6b'); A.label(g, 'red filter', 476, 316, { size: 10, color: '#c3ccd3' });
      A.rect(g, 564, 262, 22, 52, '#0a0e12', 'rgba(255,255,255,.2)', 3);
      /* what the dye is doing */
      A.rect(g, 396, 70, 226, 96, 'rgba(8,12,16,.72)', C.rim, 10);
      A.label(g, 'DCPIP accepts electrons', 509, 88, { align: 'center', size: 11.5, color: C.ink });
      A.circle(g, 438, 126, 16, 'rgba(60,110,230,.85)', 'rgba(255,255,255,.3)'); A.label(g, 'blue', 438, 152, { align: 'center', size: 10 }); A.arrow(g, 462, 126, 552, 126, C.gold, 2); A.label(g, '+ 2e⁻ + 2H⁺', 507, 112, { align: 'center', size: 10.5, color: C.gold });
      A.circle(g, 580, 126, 16, 'rgba(210,230,240,.25)', 'rgba(255,255,255,.3)'); A.label(g, 'colourless', 580, 152, { align: 'center', size: 10 });
      A.label(g, run ? 'Run ' + run + ': lamp at ' + d + ' cm, light intensity 1000 ÷ d² = ' + intensity().toFixed(2) + ' units' : 'Choose the distance and the tube, then start a run.', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { go.disabled = going; rec.disabled = !run || lastRec === Math.round(T.t()); cD.disable(going); cT.disable(going); }
    var go = b.action('Add DCPIP and start the clock', function () { run++; going = true; lastRec = -1; var I = intensity(); rate = treat === 'light' ? 0.30 * I / (I + 3) * (1 + b.noise(0.02)) : 0.004; Aabs = 0.85; shown = 0.85; T.reset(); T.start(); sync(); b.note('The clock is running. Record the absorbance now and every 30 s.'); }, { gold: true, id: 'go' });
    var rec = b.action('Record the absorbance', function () { if (!run) return; var t = Math.round(T.t()); if (t === lastRec) { b.note('You have already recorded this time. Let the clock run on.', 'gold'); return; } lastRec = t; b.record({ run: 'Run ' + run + ': ' + (treat === 'light' ? d + ' cm' : treat === 'dark' ? 'dark, ' + d + ' cm' : 'boiled, ' + d + ' cm'), n: run, tr: treat, d: d, I: intensity(), t: t, A: shown }); }, { id: 'record' });
    b.hotspot({ x: 442, y: 236, w: 156, h: 96, tip: 'Touch the colorimeter to record the absorbance', onTap: function () { if (run) rec.click(); else b.note('Start a run first.'); } });
    b.hotspot({ x: 34, y: 240, w: 36, h: 80, tip: 'Touch the cuvette to add DCPIP and start', onTap: function () { if (!go.disabled) go.click(); } });
    function fitRun(n) { return b.fit('t', 'A', { filter: function (r) { return r.n === n && r.A > 0.07; } }); }
    function perMin(n) { var f = fitRun(n); return f ? -f.m * 60 : NaN; }
    function firstOf(r) { var first = null; b.rows().forEach(function (q) { if (q.n === r.n && (first == null || q.t < first)) first = q.t; }); return first === r.t; }
    function lastRun(rows) { var n = 0; rows.forEach(function (r) { if (r.n > n) n = r.n; }); return n; }
    b.table({ columns: [
      { id: 'run', head: 'Run', text: true }, { id: 'I', head: 'Light intensity, 1000/d² / a.u.', dp: 2 }, { id: 't', head: 'Time t / s', dp: 0 }, { id: 'A', head: 'Absorbance', dp: 3 }
    ], empty: 'No readings yet. Start a run and record the absorbance every 30 s.' });
    b.graph({ title: 'Absorbance against time', x: 't', y: 'A', xLabel: 'time t / s', yLabel: 'absorbance', fit: 'linear', series: 'n', seriesLabel: 'Run ', zeroY: false, filter: function (r) { return r.A > 0.07; } });
    b.graph({ title: 'Rate of reduction of DCPIP against light intensity (tubes in the light)', x: 'I', y: function (r) { return firstOf(r) ? perMin(r.n) : NaN; }, filter: function (r) { return r.tr === 'light'; }, xLabel: 'light intensity (1000/d²) / arbitrary units', yLabel: 'fall in absorbance per minute', fit: 'smooth' });
    b.conclusion(function (rows) {
      var n = lastRun(rows), f = n ? fitRun(n) : null, r = rows.filter(function (q) { return q.n === n; })[0];
      if (!f) return '<span class="muted">Record the absorbance at three or more times in one run. The rate for that run then appears here.</span>';
      var pm = -f.m * 60;
      return EV.esc(r.run) + ': gradient of absorbance against time = ' + f.m.toFixed(5) + ' s⁻¹, so the rate of reduction of DCPIP is <b>' + pm.toFixed(3) + ' absorbance units per minute</b>. ' + (r.tr === 'light' ? 'Run other distances: the rate rises with light intensity, but less steeply at high intensity, where another factor becomes limiting.' : r.tr === 'dark' ? 'In the dark there is almost no change, which shows that light is needed.' : 'With boiled chloroplasts there is almost no change: the proteins of the electron transport chain are denatured, which shows the reduction depends on working chloroplasts.');
    }, { hide: true, when: function (rows) { var n = lastRun(rows); return !!(n && fitRun(n)); } });
    b.work({ intro: 'Use your absorbance against time graph for your latest run. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'I', q: 'Light intensity for your latest run, as 1000 ÷ d² with d in centimetres', unit: 'a.u.', dp: 2, tol: 0.03, need: 'Record a reading first.', answer: function (rows) { var r = rows[rows.length - 1]; return r ? 1000 / (r.d * r.d) : null; }, how: 'Light intensity is proportional to 1 ÷ d² (inverse-square law).' },
      { id: 'rate', q: 'Rate of reduction of DCPIP in that run, as the fall in absorbance per minute', unit: 'per min', dp: 3, tol: 0.08, abs: 0.004, need: 'Record three or more absorbances in one run first.', answer: function (rows) { var f = fitRun(lastRun(rows)); return f ? -f.m * 60 : null; }, how: 'Find the gradient of absorbance against time in s⁻¹, change its sign and multiply by 60.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The lamp also warms the cuvette.', ok: 1, why: 'Temperature then changes as well as light intensity.' },
        { t: 'Isolated chloroplasts lose activity with time.', ok: 1, why: 'Later runs are slower than they should be.' },
        { t: 'Other light in the room reaches the cuvette.', ok: 1, why: 'The intensity is not only from the lamp.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'DCPIP is blue.', ok: 0, why: 'Its colour change is what lets the reaction be followed.' },
        { t: 'A boiled control was included.', ok: 0, why: 'Controls are essential, not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Put a glass tank of water between the lamp and the cuvette, or use an LED lamp.', ok: 1, why: 'It absorbs the heat from the lamp.' },
        { t: 'Keep the chloroplast suspension on ice and use it within a short time.', ok: 1, why: 'Its activity stays the same for every run.' },
        { t: 'Work in a darkened room and repeat each distance.', ok: 1, why: 'Stray light is removed and random error is averaged out.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Warm the chloroplasts to 60 °C to speed the reaction up.', ok: 0, why: 'The proteins would be denatured.' },
        { t: 'Use a blue filter in the colorimeter.', ok: 0, why: 'A blue solution absorbs red light most, so a red filter is used.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why DCPIP loses its colour when chloroplasts are illuminated.', a: 'Light energy excites electrons in the chlorophyll of the photosystems, and photolysis of water replaces them. The electrons pass along the electron transport chain. DCPIP accepts these electrons in place of NADP and is reduced; reduced DCPIP is colourless.', marks: 3 },
      { q: 'State the purpose of the tube wrapped in foil and of the tube with boiled chloroplasts.', a: 'They are controls. The foil tube shows that light is needed: without light the DCPIP is not reduced. The boiled tube shows that working chloroplast proteins are needed, and that light alone does not decolourise DCPIP.', marks: 2 },
      { q: 'Explain why the chloroplasts are isolated in an ice-cold, buffered, isotonic medium.', a: 'Ice-cold: to slow the enzymes that would break down the chloroplasts once the cells are broken. Buffered: to keep the pH constant so that proteins are not denatured. Isotonic: so that there is no net movement of water by osmosis, which would burst or shrink the chloroplasts.', marks: 3 }
    ]);
    b.onReset(function () { T.reset(); run = 0; going = false; Aabs = 0.85; shown = 0.85; lastRec = -1; d = 20; cD.set(20); treat = 'light'; cT.set('light'); sync(); b.note(''); });
    sync();
  }
});
})();
