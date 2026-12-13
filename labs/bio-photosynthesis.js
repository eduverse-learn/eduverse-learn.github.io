/* EduVerse lab: rate of photosynthesis in pondweed. The student moves the lamp, waits for the plant to adjust,
   then counts the bubbles from the cut stem for one minute (O Level) or collects the gas in a photosynthometer
   and measures the length of the gas bubble (A Level). Hydrogencarbonate concentration and temperature can be
   changed to show limiting factors. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-photosynthesis',
  title: 'Rate of photosynthesis',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Practical papers: planning, analysis and evaluation' },
  aim: {
    o: 'Investigate how light intensity affects the rate of photosynthesis in pondweed by counting the bubbles of gas it gives off, and find where light stops being the limiting factor.',
    a: 'Investigate how light intensity affects the rate of photosynthesis in pondweed by measuring the volume of gas collected in a photosynthometer, and identify the limiting factors.'
  },
  theory: {
    o: 'carbon dioxide + water → glucose + oxygen, using light energy absorbed by chlorophyll. The oxygen leaves the cut stem as bubbles, so the number of bubbles per minute measures the rate. Light intensity is proportional to 1/d², where d is the distance from the lamp to the plant. The table uses 1000/d² as the light intensity in arbitrary units (a.u.).',
    a: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂. Light intensity is proportional to 1/d² (the table uses 1000/d², in arbitrary units). The rate is set by the factor in shortest supply, the limiting factor: at low light intensity the rate rises with light intensity; the curve levels off when carbon dioxide concentration or temperature limits the rate. Volume of gas = πr²l for a bubble of length l in a capillary of radius r = 0.50 mm.'
  },
  apparatus: {
    o: ['freshly cut shoot of pondweed (Elodea or Cabomba)', 'boiling tube of sodium hydrogencarbonate solution', 'bench lamp and metre rule', 'heat shield: a flat glass tank of water', 'thermometer', 'stopclock'],
    a: ['freshly cut shoot of pondweed (Elodea or Cabomba)', 'boiling tube of sodium hydrogencarbonate solution', 'photosynthometer: capillary tube with a flared end, a mm scale and a syringe', 'bench lamp and metre rule', 'heat shield: a flat glass tank of water', 'thermometer', 'stopclock']
  },
  method: {
    o: ['The shoot is upside down in the solution, with its cut end pointing up. The heat shield stands between the lamp and the tube. The room is darkened so the lamp is the only light.',
      'Set the distance d from the lamp to the plant.',
      'Wait about 2 minutes for the plant to adjust to the new light intensity. A count taken at once is unreliable.',
      'Start a 1 minute count. Press "Count a bubble" (or tap the picture) each time a bubble leaves the cut stem.',
      'Take three counts at each distance, then record them in the table.',
      'Repeat for at least six distances from 50 cm to 5 cm. Include three or more distances below 15 cm.',
      'Change the hydrogencarbonate concentration or the temperature and repeat, to see the effect of another limiting factor.'],
    a: ['The cut end of the shoot is under the flared end of the capillary tube. The heat shield stands between the lamp and the tube. The room is darkened so the lamp is the only light.',
      'Set the distance d from the lamp to the plant.',
      'Wait about 2 minutes for the plant to adjust to the new light intensity.',
      'Collect the gas for 5 minutes. The syringe then draws the gas along the capillary tube to the scale.',
      'Read the length l of the gas bubble to the nearest mm. Take three readings at each distance, then record them in the table.',
      'Repeat for at least six distances from 50 cm to 5 cm. Include three or more distances below 15 cm.',
      'Change the hydrogencarbonate concentration or the temperature and repeat, to identify the limiting factor where the curve is level.']
  },
  safety: ['Keep the heat shield in place and check the thermometer: the temperature must stay the same for every reading.',
    'Give the plant time to adjust each time you change the light, the temperature or the solution.',
    'Use the same piece of pondweed for the whole experiment.',
    'Keep water away from the lamp and its lead. The lamp gets hot: do not touch the bulb.'],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var X0 = 124, PX = 9.6, KL = 6, PBASE = 54, KC = 0.4, VB = 0.15, BORE = Math.PI * 0.5 * 0.5, RUN = AL ? 300 : 60, GREEN = '#58c26b', GREEN2 = '#2f8f4c';
    var d = 30, lampOn = true, conc = 0.5, Tset = 20, shield = true;
    var Tb = 20, heat = 0, rate = 0, phase = 0.4, runF = 1, bub = [], nowT = 0, lastT = 0, warned = false;
    var mode = 'idle', clockT = 0, user = 0, truth = 0, gas = 0, waitLeft = 0, autoRun = false, unsettled = false, results = [], done = false, slide = 1, nRows = 0;

    /* ----- the model: bubbles per minute once the plant has adjusted ----- */
    function tfac(T) { return Math.pow(1.8, (T - 20) / 10) / (1 + Math.exp((T - 37) / 2.5)); }
    function target() {
      if (!lampOn) return 0;
      var byLight = KL * 1000 / (d * d), byOther = PBASE * conc / (conc + KC) * tfac(Tb + heat);
      return 1 / Math.pow(Math.pow(1 / byLight, 3) + Math.pow(1 / byOther, 3), 1 / 3);
    }
    function heatMsg() { return heat > 2 ? ' The water is now ' + heat.toFixed(0) + ' °C warmer than the temperature you set, because the lamp is heating it. Results taken like this are not a fair test. Put the heat shield back and let the water cool.' : ''; }
    function settled() { var tg = target(); return Math.abs(rate - tg) <= Math.max(0.6, 0.06 * tg); }
    function emit() {
      var s = Math.exp(b.noise(0.35));
      if (mode === 'count') truth++;
      if (mode === 'collect') gas += VB * s;
      if (mode !== 'wait' && bub.length < 50) bub.push({ t0: nowT, r: Math.pow(s, 1 / 3), w: b.rand(-1, 1) });
    }
    function advance(dt) {
      if (!(dt > 0)) return;
      Tb += (Tset - Tb) * (1 - Math.exp(-dt / 20));
      heat += ((!shield && lampOn ? Math.min(14, 70 / d) : 0) - heat) * (1 - Math.exp(-dt / 45));
      rate += (target() - rate) * (1 - Math.exp(-dt / (lampOn ? 30 : 8)));
      if (!lampOn && rate < 0.3) { rate = 0; phase = Math.min(phase, 0.5); }
      phase += rate * runF * dt / 60;
      while (phase >= 1) { phase += b.noise(0.08) - 1; emit(); }
    }
    function step(dt) {
      var sp = mode === 'wait' ? 80 : mode === 'collect' ? 20 : mode === 'count' && autoRun ? 4 : 1, lab = dt * sp;
      if (mode === 'count' || mode === 'collect') {
        if (clockT + lab >= RUN) { advance(RUN - clockT); clockT = RUN; finish(); } else { advance(lab); clockT += lab; }
      } else if (mode === 'wait') {
        advance(Math.min(lab, waitLeft)); waitLeft -= lab;
        if (waitLeft <= 0) { mode = 'idle'; b.note('Two minutes have passed' + (heatMsg() ? '.' + heatMsg() : ' and the plant has adjusted. Take your ' + (AL ? 'reading' : 'count') + ' now.'), heatMsg() ? 'bad' : 'ok'); sync(); }
      } else advance(lab);
      if (heat > 2 && !warned) { warned = true; b.note('The lamp is heating the water: the thermometer has risen above the temperature you set. Temperature is no longer controlled. Put the heat shield back.', 'bad'); }
      if (heat < 0.5) warned = false;
      if (slide < 1) slide = Math.min(1, slide + dt / 0.7);
    }

    /* ----- controls ----- */
    function changed() {
      var lost = results.length && !done, was = mode;
      if (mode === 'count' || mode === 'collect') mode = 'idle';
      results = []; done = false;
      b.note((was === 'count' || was === 'collect' ? 'You changed the conditions during a ' + (AL ? 'collection' : 'count') + ', so it was stopped. ' : lost ? 'You changed the conditions, so the unrecorded ' + (AL ? 'readings' : 'counts') + ' at the old setting were cleared. ' : '') + 'The plant needs about 2 minutes to adjust to the new conditions. Wait before you ' + (AL ? 'collect the gas.' : 'count.'), 'gold');
      sync();
    }
    var cD = b.control({ id: 'd', label: 'Distance from lamp to plant, d', type: 'range', min: 5, max: 50, step: 1, value: 30, unit: 'cm', onChange: function (v) { d = v; changed(); } });
    var cT = b.control({ id: 'temp', label: 'Temperature of the water', type: 'range', min: 10, max: 40, step: 1, value: 20, unit: '°C', onChange: function (v) { Tset = v; changed(); } });
    var cC = b.control({ id: 'conc', label: 'Sodium hydrogencarbonate concentration', type: 'select', options: [[0.1, '0.1%'], [0.25, '0.25%'], [0.5, '0.5%'], [1, '1.0%']], value: 0.5, onChange: function (v) { conc = v; changed(); } });
    var cLamp = b.control({ id: 'lamp', label: 'Lamp switched on', type: 'toggle', value: true, onChange: function (v) { lampOn = v; changed(); } });
    var cS = b.control({ id: 'shield', label: 'Heat shield in place', type: 'toggle', value: true, onChange: function (v) { shield = v; if (!v) b.note('Without the heat shield the lamp warms the water as well as lighting the plant. Watch the thermometer.', 'bad'); else b.note(''); } });
    var cAuto = AL ? null : b.control({ id: 'auto', label: 'Count the bubbles for me', type: 'toggle', value: false, onChange: function () { if (mode === 'count') { mode = 'idle'; b.note('The count was stopped. Start it again.', 'gold'); sync(); } } });
    var rdClock = b.readout(AL ? 'Stopclock (×20 speed)' : 'Stopclock'), rdCount = AL ? null : b.readout('Bubbles counted'), rdRuns = b.readout(AL ? 'Bubble lengths here / mm' : 'Counts at this distance');

    /* ----- the apparatus ----- */
    function glass(g, pts) { A.line(g, pts, C.glass, 5); A.line(g, pts, '#0b1016', 2.6); A.line(g, pts, C.water, 2.6); }
    b.stageSize(640, 400);
    b.draw(function (g, t) {
      var dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 0, i, a; lastT = t; nowT = t;
      step(dt);
      bub = bub.filter(function (q) { return t - q.t0 < 1.4; });
      var lx = X0 + d * PX, Tw = Tb + heat, I = 1000 / (d * d), sx = X0 - 6;
      /* bench, metre rule, light */
      A.line(g, [[16, 334], [628, 334]], C.faint, 1.4);
      A.ruler(g, X0, 338, 50 * PX, { max: 50, major: 5, minor: 1 });
      A.label(g, 'metre rule / cm (0 is at the plant)', X0 + 25 * PX, 372, { align: 'center', size: 11 });
      if (lampOn) { g.save(); g.fillStyle = 'rgba(240,180,41,' + (0.05 + 0.13 * Math.min(1, I / 12)).toFixed(3) + ')'; g.beginPath(); g.moveTo(lx - 8, 262); g.lineTo(X0 + 19, 200); g.lineTo(X0 + 19, 328); g.closePath(); g.fill(); g.restore(); }
      /* boiling tube, solution, shoot, thermometer */
      A.tube(g, X0 - 18, 168, 36, 164, { level: 0.92 });
      A.line(g, [[sx, 322], [sx, 216]], GREEN2, 3);
      for (i = 0; i < 10; i++) { a = 226 + i * 10; A.line(g, [[sx - 7, a - 4], [sx, a], [sx + 7, a - 4]], GREEN, 2); }
      A.thermometer(g, X0 + 10, 118, 190, { t: Tw, min: 0, max: 50 });
      A.leader(g, 'thermometer\n' + Tw.toFixed(1) + ' °C', 96, 146, X0 + 7, 146, { size: 11, color: Math.abs(Tw - Tset) > 2 ? C.bad : C.dim });
      A.leader(g, 'cut stem', 96, 216, sx - 8, 216, { size: 11 }); A.circle(g, sx, 214, 7, null, C.faint);
      A.leader(g, 'pondweed', 96, 258, sx - 8, 258, { size: 11 });
      A.label(g, conc + '% sodium\nhydrogencarbonate\nsolution', 8, 292, { size: 10 }); A.line(g, [[96, 305], [X0 - 14, 305]], C.faint, 1);
      /* heat shield */
      if (shield) { A.beaker(g, X0 + 24, 196, 14, 136, { level: 0.94 }); A.leader(g, 'heat shield (tank of water)', X0 + 52, 180, X0 + 31, 196, { size: 11 }); }
      /* lamp */
      A.rect(g, lx + 7, 254, 15, 16, C.metal, null, 2); A.rect(g, lx + 12, 270, 4, 60, C.metal); A.rect(g, lx + 1, 328, 28, 6, C.metal, null, 2);
      if (lampOn) A.circle(g, lx, 262, 17, 'rgba(240,180,41,.16)');
      A.circle(g, lx, 262, 9, lampOn ? C.gold : '#11161d', lampOn ? null : C.dim);
      A.line(g, [[lx, 273], [lx, 338]], C.teal, 1, [3, 4]);
      A.label(g, lampOn ? 'lamp, d = ' + d + ' cm' : 'lamp (switched off)', lx > 470 ? lx + 22 : lx - 8, 236, { align: lx > 470 ? 'right' : 'left', size: 11, color: lampOn ? C.gold : C.dim });
      /* bubbles in the tube */
      g.save(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1;
      bub.forEach(function (q) { var k = (t - q.t0) / 1.4, top = AL ? 204 : 184; g.beginPath(); g.arc(sx + q.w * (AL ? 0.6 : 1.5), 214 - k * (214 - top), 1.3, 0, 6.2832); g.stroke(); });
      g.restore();
      if (AL) drawMeter(g, sx); else drawCloseUp(g, t);
      if (mode === 'wait') A.label(g, 'Two minutes pass…', 240, 158, { align: 'center', color: C.gold, size: 13, bold: true });
      /* digital displays */
      rdClock.set(clockT.toFixed(AL ? 0 : 1) + ' s' + (mode === 'count' && autoRun ? ' (×4)' : ''));
      if (rdCount) rdCount.set(mode === 'count' ? String(autoRun ? truth : user) : '–');
      rdRuns.set([0, 1, 2].map(function (k) { return results[k] == null ? '–' : String(Math.round(results[k])); }).join(', '));
    });
    /* O Level: a close-up of the cut stem, large enough to count the bubbles */
    function drawCloseUp(g, t) {
      var x = 236, y = 14, w = 390, h = 200, cx = x + 150, i;
      A.rect(g, x, y, w, h, 'rgba(90,170,255,.10)', C.rim, 10);
      g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip();
      for (i = 0; i < 2; i++) { g.fillStyle = GREEN; g.beginPath(); g.ellipse(cx - 36, y + h - 20 - i * 30, 32, 7, 0.35, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(cx + 36, y + h - 20 - i * 30, 32, 7, -0.35, 0, 6.2832); g.fill(); }
      A.rect(g, cx - 7, y + 132, 14, h, GREEN2); A.rect(g, cx - 7, y + 130, 14, 3, '#9fe0ab');
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.fillStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.2;
      bub.forEach(function (q) { var k = (t - q.t0) / 1.4, by = y + 126 - k * 128; g.beginPath(); g.arc(cx + q.w * 3 + Math.sin(k * 9 + q.w * 5) * 3, by, 2.2 + 2.6 * q.r, 0, 6.2832); g.fill(); g.stroke(); });
      g.restore();
      A.label(g, 'close-up of the cut stem', x + 10, y + 14, { size: 11 });
      A.leader(g, 'cut end of the stem:\nbubbles of gas leave here', cx + 60, y + 112, cx + 9, y + 130, { size: 11 }); A.leader(g, 'leaf', cx + 96, y + 170, cx + 62, y + 176, { size: 11 });
      if (mode === 'count') A.label(g, autoRun ? 'the lab is counting' : 'count each bubble as it leaves', x + w - 10, y + 14, { align: 'right', size: 11, color: C.gold });
    }
    /* A Level: the photosynthometer and a magnified view of the scale for each of the three readings */
    function drawMeter(g, sx) {
      var cur = results.length ? results[results.length - 1] : 0, i, len, zx;
      glass(g, [[sx, 204], [sx, 100], [362, 100]]);
      A.line(g, [[sx - 7, 213], [sx - 2, 203]], C.glass, 2); A.line(g, [[sx + 7, 213], [sx + 2, 203]], C.glass, 2);
      A.ruler(g, 150, 106, 200, { max: 100, major: 20, minor: 2 });
      A.label(g, 'capillary tube on a scale / mm', 250, 137, { align: 'center', size: 11 });
      A.rect(g, 362, 92, 26, 16, 'rgba(200,228,255,.08)', C.glass, 2); A.line(g, [[374, 100], [400, 100]], C.metal, 2.4); A.line(g, [[400, 93], [400, 107]], C.metal, 2.4); A.line(g, [[374, 94], [374, 106]], C.metal, 3);
      A.label(g, 'syringe', 380, 80, { align: 'center', size: 11 });
      if (mode === 'collect') { len = Math.min(70, gas / BORE * 2); A.line(g, [[sx, 102], [sx, 102 + len]], 'rgba(255,255,255,.85)', 2.6); A.label(g, 'gas collecting', sx + 8, 150, { size: 11, color: C.gold }); }
      else if (results.length && cur > 0) { len = cur * 2; i = 150 * slide + sx * (1 - slide); A.line(g, [[i, 100], [i + len, 100]], 'rgba(255,255,255,.9)', 2.6); if (slide >= 1) A.leader(g, 'gas bubble, length l', 160 + len, 64, 150 + len, 98, { size: 11, color: C.teal }); }
      for (i = 0; i < 3; i++) {
        zx = 414 + i * 75;
        if (results[i] != null) A.zoom(g, zx, 40, { w: 70, h: 150, value: results[i], minor: 1, major: 10, divs: 22, unit: 'mm', title: 'Run ' + (i + 1) });
        else { A.rect(g, zx, 40, 70, 150, '#0d1117', C.rim, 8); A.label(g, 'Run ' + (i + 1) + ' / mm', zx + 35, 31, { align: 'center', size: 11 }); A.label(g, 'no reading\nyet', zx + 35, 108, { align: 'center', size: 11, color: C.faint }); }
      }
      A.label(g, 'Magnified scale at the end of each gas bubble.\nEach bubble starts at 0 mm.', 524, 204, { align: 'center', size: 10 });
    }

    /* ----- taking readings ----- */
    function sync() {
      var idle = mode === 'idle', busy = mode === 'count' || mode === 'collect';
      start.textContent = busy ? (AL ? 'Stop this collection' : 'Stop this count') : (AL ? 'Collect gas for 5 minutes' : 'Start a 1 minute count');
      start.disabled = mode === 'wait' || (idle && results.length >= 3 && !done);
      wait.disabled = !idle; rec.disabled = !idle || !results.length || done; drop.disabled = rec.disabled;
      if (tick) tick.disabled = !(mode === 'count' && !autoRun);
    }
    function finish() {
      var was = mode, n = results.length + 1, v; mode = 'idle';
      if (was === 'collect') { v = gas / BORE * (1 + b.noise(0.02)); results.push(v); slide = 0; }
      else {
        if (!autoRun && user === 0 && truth > 2) { b.note('You did not count any bubbles. Press "Count a bubble" (or tap the picture) each time a bubble leaves the cut stem, or tick "Count the bubbles for me".', 'bad'); sync(); return; }
        v = autoRun ? truth : user; results.push(v);
      }
      if (unsettled) b.note('You started this ' + (AL ? 'collection' : 'count') + ' before the plant had adjusted to the new conditions, so the result is unreliable. Discard it, wait 2 minutes and repeat it.', 'bad');
      else if (was === 'count' && !autoRun && Math.abs(user - truth) > Math.max(2, 0.1 * truth)) b.note('You counted ' + user + ', but ' + truth + ' bubbles left the stem. Bubbles are easy to miss when they come quickly. Discard this count and repeat it, or let the lab count.', 'gold');
      else if (heatMsg()) b.note('Stored.' + heatMsg(), 'bad');
      else if (n < 3) b.note((AL ? 'Reading ' : 'Count ') + n + ' of 3 is stored' + (AL ? '' : ': ' + v + ' bubbles in 1 minute') + '. Repeat at the same distance.', 'ok');
      else b.note('You have three ' + (AL ? 'readings' : 'counts') + ' at this distance. Record them in the table, then move the lamp.', 'ok');
      sync();
    }
    var wait = b.action('Wait 2 minutes', function () { if (mode !== 'idle') return; mode = 'wait'; waitLeft = 120; b.note(''); sync(); }, { id: 'wait' });
    var start = b.action('Start', function () {
      if (mode === 'count' || mode === 'collect') { mode = 'idle'; clockT = 0; b.note('Stopped. Nothing was stored.', 'gold'); sync(); return; }
      if (mode !== 'idle') return;
      if (done) { results = []; done = false; }
      if (results.length >= 3) return;
      unsettled = !settled(); autoRun = AL || cAuto(); runF = 1 + b.noise(0.045); clockT = 0; user = 0; truth = 0; gas = 0;
      mode = AL ? 'collect' : 'count';
      b.note(AL ? 'Collecting gas for 5 minutes (the clock runs fast).' : autoRun ? 'The lab is counting the bubbles for 1 minute (the clock runs fast).' : 'Counting for 1 minute. Press "Count a bubble" or tap the picture each time a bubble leaves the stem.');
      sync();
    }, { gold: true, id: 'start' });
    var tick = AL ? null : b.action('Count a bubble (+1)', function () { if (mode === 'count' && !autoRun) user++; }, { id: 'tick' });
    var rec = b.action(AL ? 'Record the readings' : 'Record the counts', function () {
      if (!results.length || done || mode !== 'idle') return;
      var k = AL ? 'l' : 'n', T = Math.round(Tb + heat), row = { d: lampOn ? d : null, off: lampOn ? 0 : 1, c: conc, T: T, cond: conc + '%, ' + T + ' °C' };
      results.forEach(function (v, i) { row[k + (i + 1)] = Math.round(v); });
      b.record(row);
    }, { id: 'record' });
    var drop = b.action('Discard the last ' + (AL ? 'reading' : 'count'), function () { if (results.length && !done && mode === 'idle') { results.pop(); b.note('The last ' + (AL ? 'reading' : 'count') + ' was discarded.'); sync(); } }, { id: 'discard' });
    if (!AL) b.onPointer(function (x, y, kind) { if (kind === 'down' && mode === 'count' && !autoRun) user++; });

    /* ----- results ----- */
    function mean(r, k) { var s = 0, n = 0, i, v; for (i = 1; i <= 3; i++) { v = parseFloat(r[k + i]); if (isFinite(v)) { s += v; n++; } } return n ? s / n : NaN; }
    var cols = [{ id: 'd', head: 'd / cm', dp: 0 }, { id: 'I', head: '1000/d² / a.u.', dp: 2, calc: function (r) { return r.off ? 0 : 1000 / (r.d * r.d); } }];
    if (AL) cols.push({ id: 'l1', head: 'l₁ / mm', dp: 0, read: { tol: 1, hint: 'Read the scale at the line in the Run 1 view, to the nearest mm.' } }, { id: 'l2', head: 'l₂ / mm', dp: 0, read: { tol: 1, hint: 'Read the scale at the line in the Run 2 view, to the nearest mm.' } }, { id: 'l3', head: 'l₃ / mm', dp: 0, read: { tol: 1, hint: 'Read the scale at the line in the Run 3 view, to the nearest mm.' } },
      { id: 'ml', head: 'Mean l / mm', dp: 1, calc: function (r) { return mean(r, 'l'); } }, { id: 'rate', head: 'Rate / mm³ min⁻¹', dp: 2, calc: function (r) { return mean(r, 'l') * BORE / 5; } });
    else cols.push({ id: 'n1', head: 'Count 1', dp: 0 }, { id: 'n2', head: 'Count 2', dp: 0 }, { id: 'n3', head: 'Count 3', dp: 0 }, { id: 'rate', head: 'Mean rate / per min', dp: 1, calc: function (r) { return mean(r, 'n'); } });
    cols.push({ id: 'cond', head: 'NaHCO₃, temp.' });
    b.table({ columns: cols, empty: AL ? 'No readings yet. Set the lamp, wait for the plant to adjust, collect the gas three times, then record the readings.' : 'No readings yet. Set the lamp, wait for the plant to adjust, take three 1 minute counts, then record them.' });
    nRows = b.rows().length;
    b.onChange = function (rows) {
      if (rows.length > nRows && results.length && mode === 'idle') {
        done = true;
        b.note(results.length < 3 ? 'Recorded, but from only ' + results.length + ' ' + (AL ? 'reading' : 'count') + (results.length === 1 ? '' : 's') + '. Three repeats let you spot an anomalous result and give a more reliable mean.' : 'Recorded. Now change the distance and wait for the plant to adjust.', results.length < 3 ? 'gold' : 'ok');
      }
      nRows = rows.length; sync();
    };
    var unit = AL ? 'mm³ min⁻¹' : 'bubbles per minute';
    b.graph({ title: 'Graph of rate of photosynthesis against light intensity', x: 'I', y: 'rate', xLabel: 'light intensity (1000/d²) / arbitrary units', yLabel: AL ? 'rate of gas production / mm³ min⁻¹' : 'mean rate / bubbles per minute', fit: 'smooth', series: 'cond', seriesLabel: 'NaHCO₃ ' });

    /* the conclusion works out, from the student's own points, where the curve rises and where it is level */
    function analyse(rows) {
      var by = {}, names = [];
      rows.forEach(function (r) { if (!isFinite(r.I) || !isFinite(r.rate)) return; if (!by[r.cond]) { by[r.cond] = { name: r.cond, c: parseFloat(r.c), T: parseFloat(r.T), pts: [] }; names.push(r.cond); } by[r.cond].pts.push({ I: r.I, d: r.d, y: r.rate }); });
      return names.map(function (n) {
        var s = by[n], p = s.pts.sort(function (u, v) { return u.I - v.I; }), top = 0, k, sum = 0, seen = [];
        p.forEach(function (q) { top = Math.max(top, q.y); if (seen.indexOf(q.I) < 0) seen.push(q.I); });
        for (k = p.length; k > 0 && p[k - 1].y >= 0.87 * top; k--) sum += p[k - 1].y;
        s.kinds = seen.length; s.top = top; s.first = k; s.level = top > 0 && p.length - k >= 2 && p[p.length - 1].I >= 1.5 * p[k].I; s.plateau = s.level ? sum / (p.length - k) : NaN;
        return s;
      });
    }
    function dTxt(q) { return q.d ? q.d + ' cm' : 'lamp off'; }
    b.conclusion(function (rows) {
      var S = analyse(rows), big = S.filter(function (s) { return s.kinds >= 4; }), h = '', dp = AL ? 1 : 0;
      if (!big.length) return '<span class="muted">Record results at four or more distances with the same solution and temperature. The lab then finds, from your own results, where light is the limiting factor and where it is not.</span>';
      big.forEach(function (s) {
        var p = s.pts, lo = p[0], hi = p[p.length - 1], f = p[s.first], below = p[s.first - 1];
        h += (h ? '<br><br>' : '') + '<strong>With ' + s.c + '% hydrogencarbonate at ' + s.T + ' °C.</strong> ';
        if (s.level && s.first > 0) h += 'From ' + lo.I.toFixed(2) + ' to about ' + below.I.toFixed(2) + ' a.u. (' + dTxt(lo) + ' to ' + dTxt(below) + ') the rate rose as the light intensity rose, so <strong>light was the limiting factor</strong>. From about ' + f.I.toFixed(1) + ' a.u. upwards (lamp at ' + dTxt(f) + ' or closer) the rate stayed close to <b>' + s.plateau.toFixed(dp) + ' ' + unit + '</b> although the light intensity rose to ' + hi.I.toFixed(1) + ' a.u. There <strong>light was not the limiting factor</strong>: ' + (AL ? 'another factor, carbon dioxide concentration or temperature, limited the rate.' : 'something else, such as the carbon dioxide concentration or the temperature, was limiting the rate.');
        else if (!(s.top > 0)) h += 'No gas was given off in any of these runs.';
        else if (s.level) h += 'All your results are close to ' + s.plateau.toFixed(dp) + ' ' + unit + ', so light was not the limiting factor at any of these distances. Move the lamp further away to find where the rate starts to fall.';
        else h += 'The rate was still rising at your highest light intensity (' + hi.I.toFixed(1) + ' a.u., ' + dTxt(hi) + '), so light was the limiting factor over the whole range you tested. Take readings at more distances between 5 cm and 12 cm to find where the curve levels off.';
      });
      var lev = S.filter(function (s) { return s.level; }), i, j, u, v, said = false;
      for (i = 0; i < lev.length; i++) for (j = i + 1; j < lev.length; j++) {
        u = lev[i]; v = lev[j]; if (u.plateau > v.plateau) { u = lev[j]; v = lev[i]; }
        if (v.plateau < 1.1 * u.plateau) continue;
        if (u.T === v.T && v.c > u.c) { said = true; h += '<br><br>Raising the hydrogencarbonate concentration from ' + u.c + '% to ' + v.c + '% at ' + u.T + ' °C raised the level part of the curve from ' + u.plateau.toFixed(dp) + ' to ' + v.plateau.toFixed(dp) + ' ' + unit + '. So <strong>carbon dioxide concentration was a limiting factor</strong> where the curve was level.'; }
        else if (u.c === v.c && u.T !== v.T) { said = true; h += '<br><br>Changing the temperature from ' + u.T + ' °C to ' + v.T + ' °C with ' + u.c + '% hydrogencarbonate raised the level part of the curve from ' + u.plateau.toFixed(dp) + ' to ' + v.plateau.toFixed(dp) + ' ' + unit + '. So <strong>temperature was a limiting factor</strong> where the curve was level.'; }
      }
      if (AL) {
        var pc = [];
        rows.forEach(function (r) { var v = [r.l1, r.l2, r.l3].map(parseFloat); if (v.every(isFinite) && r.ml > 0) pc.push((Math.max.apply(null, v) - Math.min.apply(null, v)) / 2 / r.ml * 100); });
        if (pc.length) h += '<br><br>Uncertainty: half the range of your three readings ÷ the mean is between <b>' + Math.min.apply(null, pc).toFixed(0) + '%</b> and <b>' + Math.max.apply(null, pc).toFixed(0) + '%</b> of the mean. Differences smaller than this between points on the level part of the curve are not significant. The percentage is largest at low light intensity, where the gas bubble is only a few mm long.';
      }
      if (!said && lev.length) h += '<br><br>To find out which factor limits the rate where the curve is level, repeat the experiment with a different hydrogencarbonate concentration or a different temperature and compare the two curves.';
      return h;
    });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'I', q: 'Light intensity (1000 ÷ d²) for the first row of your table', unit: 'a.u.', dp: 2, tol: 0.04, need: 'Record a reading with the lamp on first.', answer: function (rows) { var r = rows.filter(function (q) { return !q.off && q.d > 0; })[0]; return r ? 1000 / (r.d * r.d) : null; }, how: 'Light intensity is proportional to 1 ÷ d² (inverse-square law), with d in centimetres here.' },
      { id: 'rate', q: 'Rate of photosynthesis for that row', unit: '', dp: 2, tol: 0.05, abs: 0.05, need: 'Record a reading with the lamp on first.', answer: function (rows) { var r = rows.filter(function (q) { return !q.off && q.d > 0; })[0]; return r && isFinite(r.rate) ? r.rate : null; }, how: 'Use the mean of your repeat readings for that distance, and divide by the time as the column heading shows.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The lamp also warms the water.', ok: 1, why: 'Temperature changes as well as light intensity.' },
        { t: 'Other light in the room reaches the plant.', ok: 1, why: 'The light intensity is not only from the lamp.' },
        { t: 'The carbon dioxide in the water is used up during the experiment.', ok: 1, why: 'It can become the limiting factor.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'An aquatic plant was used.', ok: 0, why: 'Its oxygen can be seen and collected, which is why it is chosen.' },
        { t: 'The lamp was moved to change the light intensity.', ok: 0, why: 'That is the intended independent variable.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Put a glass tank of water between the lamp and the plant, or use an LED lamp.', ok: 1, why: 'It absorbs heat so the temperature stays constant.' },
        { t: 'Work in a darkened room.', ok: 1, why: 'The lamp is then the only source of light.' },
        { t: 'Add sodium hydrogencarbonate and let the plant adjust for a few minutes before each reading.', ok: 1, why: 'Carbon dioxide is not limiting and the rate is steady.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Count for a shorter time at each distance.', ok: 0, why: 'Small counts have a large percentage uncertainty.' },
        { t: 'Use a different piece of plant for each distance.', ok: 0, why: 'The plant must be the same for a fair test.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why measuring the volume of gas gives a more accurate rate than counting bubbles.', a: 'Bubbles are not all the same size, so the same number of bubbles can hold different volumes of gas. Fast bubbles are also easy to miscount. Drawing the gas into a capillary tube of known radius gives the volume (πr²l), which does not depend on bubble size.', marks: 2 },
      { q: 'Explain the shape of your graph in terms of limiting factors.', a: 'At low light intensity the rate rises as light intensity rises: light is the limiting factor, because the light-dependent stage cannot supply ATP and reduced NADP fast enough. At high light intensity the curve levels off. More light gives no increase, so another factor is limiting: carbon dioxide concentration or temperature, which limit the light-independent stage (the Calvin cycle).', marks: 4 },
      { q: 'State the purpose of the heat shield and of the sodium hydrogencarbonate.', a: 'The heat shield (a tank of water) absorbs heat from the lamp so that the temperature of the plant stays constant when the lamp is moved. Temperature affects enzyme activity, so it must be controlled. The hydrogencarbonate supplies carbon dioxide in solution, so carbon dioxide is not in short supply and its concentration stays the same in every reading.', marks: 3 },
      { q: 'A student expects a small, steady stream of oxygen bubbles when the lamp is switched off, because "the plant is still alive". Explain why this is wrong.', a: 'With no light there is no light-dependent stage, so no oxygen is produced. The plant only respires, and respiration uses oxygen: it does not release it. No oxygen bubbles are given off in the dark. At a very low light intensity (the compensation point) the oxygen made by photosynthesis only just equals the oxygen used in respiration, so there is still no net release.', marks: 3 }
    ] : [
      { q: 'What is the purpose of the heat shield (the tank of water) between the lamp and the plant?', a: 'It absorbs the heat from the lamp but lets the light through. This keeps the temperature of the plant the same when the lamp is moved, so that only the light intensity changes. Temperature also affects the rate of photosynthesis.', marks: 2 },
      { q: 'Why is sodium hydrogencarbonate added to the water?', a: 'It supplies carbon dioxide, which the plant needs for photosynthesis. Using the same concentration every time means the plant always has the same supply of carbon dioxide, so carbon dioxide does not run short during the experiment.', marks: 2 },
      { q: 'State three variables that must be kept the same in this experiment.', a: 'Any three from: the temperature of the water; the concentration of hydrogencarbonate (carbon dioxide); the same piece of pondweed (same species, size and number of leaves); the same lamp (power and colour of light); no other light in the room; the same time for each count; the same time for the plant to adjust.', marks: 3 },
      { q: 'A student writes: "With the lamp off the plant still gives off a few bubbles of oxygen a minute." Explain why this is wrong.', a: 'Photosynthesis needs light, so in the dark no oxygen is made. The plant only respires in the dark, and respiration uses oxygen: it does not release it. So no oxygen bubbles are given off and the rate is zero.', marks: 2 }
    ]);
    b.onReset(function () {
      d = 30; lampOn = true; conc = 0.5; Tset = 20; shield = true; cD.set(30); cT.set(20); cC.set(0.5); cLamp.set(true); cS.set(true); if (cAuto) cAuto.set(false);
      Tb = 20; heat = 0; rate = target(); bub = []; mode = 'idle'; clockT = 0; user = 0; truth = 0; gas = 0; results = []; done = false; warned = false; b.note(''); sync();
    });
    rate = target(); sync(); b.animate(true);
  }
});
})();
