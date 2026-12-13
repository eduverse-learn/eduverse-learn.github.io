/* EduVerse lab: transpiration measured with a bubble potometer. The student sets the conditions around a leafy shoot
   (moving air, temperature, light, humidity), resets the air bubble with the reservoir tap, times its movement along
   the capillary scale and reads the scale at the start and the end. A Level adds the volume of water taken up and
   the rate per unit leaf area. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-potometer',
  title: 'Transpiration with a potometer',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: {
    o: 'Use a potometer to measure the rate of water uptake by a leafy shoot, and find how moving air, temperature, humidity and light change the rate of transpiration.',
    a: 'Use a potometer to measure the rate of water uptake by a leafy shoot under different conditions, calculate the volume of water taken up per minute and per unit leaf area, and explain the results using water potential gradients.'
  },
  theory: {
    o: 'Transpiration is the loss of water vapour from the leaves, mostly through the stomata. The water lost is replaced by water drawn up the xylem, so the shoot takes up water from the potometer and the air bubble moves along the capillary tube. Rate = distance moved by the bubble ÷ time.',
    a: 'Water vapour diffuses out of the leaf through open stomata, down a water potential gradient. This draws water up the xylem as a continuous column (cohesion–tension), so the air bubble moves along the capillary tube. Rate of movement = distance ÷ time. Volume of water taken up = πr² × distance, where r is the radius of the capillary bore. Dividing by the leaf area gives the rate per unit area.'
  },
  apparatus: {
    o: ['bubble potometer: capillary tube on a mm scale, with a reservoir and tap', 'freshly cut leafy shoot', 'rubber bung and petroleum jelly', 'beaker of water', 'stopclock', 'fan, bench lamp and a clear plastic bag', 'thermometer'],
    a: ['bubble potometer: capillary tube (bore radius 0.50 mm) on a mm scale, with a reservoir and tap', 'freshly cut leafy shoot', 'rubber bung and petroleum jelly', 'beaker of water', 'stopclock', 'fan, bench lamp and a clear plastic bag', 'thermometer', 'squared paper to find the total leaf area']
  },
  method: {
    o: ['The shoot was cut under water and pushed into the bung under water. The joints are sealed with petroleum jelly and the leaves are dry.',
      'Start with the control: still air (fan off), 20 °C, room light and no bag.',
      'Wait 5 minutes for the shoot to adjust to the conditions.',
      'Open the reservoir tap to push the air bubble back to the start of the scale.',
      'Start the lab clock. When it stops, read the scale at the front of the bubble (the end nearer the shoot) at the start and at the end. Record the run.',
      'Repeat until you have three runs for these conditions.',
      'Change one condition at a time: fan setting, temperature, light or the plastic bag. Wait, reset the bubble and take three runs for each.'],
    a: ['The shoot was cut under water and pushed into the bung under water. The joints are sealed with petroleum jelly and the leaves are dry.',
      'Start with the control: still air (fan off), 20 °C, room light and no bag.',
      'Wait 5 minutes for the shoot to adjust to the conditions.',
      'Open the reservoir tap to push the air bubble back to the start of the scale.',
      'Start the lab clock. When it stops, read the scale at the front of the bubble (the end nearer the shoot) at the start and at the end. Record the run.',
      'Repeat until you have three runs for these conditions.',
      'Change one condition at a time. For a graph, use several fan settings or several temperatures with everything else as in the control.',
      'Use volume = πr² × distance to find the water uptake in mm³ min⁻¹, then divide by the leaf area.']
  },
  safety: ['Change only one condition at a time and compare every result with the control.',
    'Read the same end of the bubble each time, with your eye level with the scale.',
    'Keep the leaves dry: water on the leaves slows transpiration.',
    'If the bubble moves only a few mm, time a longer run so the distance can be read more accurately.',
    'Take care with the scalpel when cutting the shoot. Keep water away from the fan and the lamp.'],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var X0 = 130, S = 3.5, YC = 300, XR = 500, XS = 566, BASE = 5, WIND = [1, 1.55, 1.95, 2.2, 2.35], LIGHT = { dark: 0.12, room: 1, bright: 1.5 }, R = 0.5, BORE = Math.PI * R * R, LEAF = 86, GREEN = '#58c26b', GREEN2 = '#2f8f4c';
    var fan = 0, T = 20, light = 'room', bag = false;
    var pos = 16, rate = 0, runF = 1, running = false, startPos = null, endPos = null, runT = 0, unsettled = false, recorded = false, busy = false, tapOpen = false, level = 0.85, nRows = 0;

    /* ----- the model: speed of the bubble in mm per minute once the shoot has adjusted ----- */
    function target() { return BASE * LIGHT[light] * (bag ? 0.15 : WIND[fan]) * Math.exp(0.055 * (T - 20)); }
    function settled() { var tg = target(); return Math.abs(rate - tg) <= Math.max(0.1, 0.05 * tg); }
    function advance(dt) { if (!(dt > 0)) return; rate += (target() - rate) * (1 - Math.exp(-dt / 45)); pos = Math.min(103, pos + rate * runF * dt / 60); }
    function condText() { return (bag ? 'plastic bag (humid air)' : fan ? 'fan setting ' + fan : 'still air') + ', ' + T + ' °C, ' + (light === 'dark' ? 'darkness' : light === 'bright' ? 'bright light' : 'room light'); }

    /* ----- controls ----- */
    function changed() {
      var lost = running || (endPos != null && !recorded);
      if (running) { clock.pause(); running = false; }
      startPos = null; endPos = null; recorded = false; clock.reset();
      b.note((lost ? 'You changed the conditions, so the run that was not recorded was cleared. ' : '') + (bag && fan ? 'The bag keeps the moving air away from the leaves, so the fan has no effect while the bag is on. ' : '') + 'Wait 5 minutes for the shoot to adjust, then reset the bubble before you time a run.', 'gold');
      sync();
    }
    var cFan = b.control({ id: 'fan', label: 'Fan speed setting (0 = off)', type: 'range', min: 0, max: 4, step: 1, value: 0, onChange: function (v) { fan = v; changed(); } });
    var cT = b.control({ id: 'temp', label: 'Air temperature', type: 'range', min: 15, max: 35, step: 1, value: 20, unit: '°C', onChange: function (v) { T = v; changed(); } });
    var cL = b.control({ id: 'light', label: 'Light', type: 'select', options: [['room', 'Room light'], ['dark', 'Darkness'], ['bright', 'Bright lamp']], value: 'room', onChange: function (v) { light = v; changed(); } });
    var cRun = b.control({ id: 'run', label: 'Stop the clock after', type: 'select', options: [[2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes']], value: 5 });
    var cBag = b.control({ id: 'bag', label: 'Clear plastic bag over the shoot', type: 'toggle', value: false, onChange: function (v) { bag = v; changed(); } });
    var clock = b.timer({ label: 'Lab clock', speed: 20, max: 600, onTick: function (t, dt) { if (!running) return; advance(dt); if (pos >= 87) stop(true); else if (t >= cRun() * 60 - 1e-6) stop(false); }, onEnd: function () { if (running) stop(false); } });

    /* ----- the apparatus ----- */
    function glass(g, pts, w) { A.line(g, pts, '#07090c', w + 2.4); A.line(g, pts, C.glass, w + 2.4); A.line(g, pts, '#0b1016', w); A.line(g, pts, C.water, w); }
    function leaf(g, y, side, len, a, col) { g.save(); g.fillStyle = col; g.beginPath(); g.ellipse(XS + side * Math.cos(a) * len / 2, y - Math.sin(a) * len / 2, len / 2, 6.5, -side * a, 0, 6.2832); g.fill(); g.restore(); }
    b.stageSize(640, 400);
    b.draw(function (g, t) {
      var xb = X0 + Math.min(pos, 103) * S, moving = running, i, wind = fan && !bag, lc = light === 'dark' ? '#27563a' : GREEN, sway = wind && moving ? Math.sin(t * 9) * 0.03 * fan : 0;
      A.line(g, [[16, 386], [624, 386]], C.faint, 1.4);
      /* fan */
      A.line(g, [[410, 142], [410, 386]], C.metal, 3); A.rect(g, 392, 381, 36, 5, C.metal, null, 2);
      A.circle(g, 410, 118, 25, 'rgba(255,255,255,.03)', C.metal);
      for (i = 0; i < 3; i++) { g.save(); g.translate(410, 118); g.rotate((fan && moving ? t * (3 + 2 * fan) : 0.4) + i * 2.094); g.fillStyle = fan ? C.teal : C.faint; g.beginPath(); g.ellipse(11, 0, 11, 4.5, 0, 0, 6.2832); g.fill(); g.restore(); }
      A.circle(g, 410, 118, 3, C.metal);
      A.label(g, fan ? 'fan: setting ' + fan : 'fan: off', 410, 82, { align: 'center', size: 11, color: fan ? C.teal : C.dim });
      if (fan) for (i = 0; i < fan; i++) A.arrow(g, 442, 100 + i * 12, 498, 100 + i * 12, 'rgba(47,224,205,.55)', 1);
      /* lamp */
      if (light === 'bright') { g.save(); g.fillStyle = 'rgba(240,180,41,.09)'; g.beginPath(); g.moveTo(480, 40); g.lineTo(XS + 50, 60); g.lineTo(XS - 44, 214); g.closePath(); g.fill(); g.restore(); A.circle(g, 478, 40, 15, 'rgba(240,180,41,.16)'); }
      A.circle(g, 478, 40, 8, light === 'bright' ? C.gold : '#11161d', light === 'bright' ? null : C.dim); A.rect(g, 462, 33, 9, 14, C.metal, null, 2); A.line(g, [[458, 40], [446, 40], [446, 58]], C.metal, 3);
      A.label(g, light === 'bright' ? 'lamp (on)' : 'lamp (off)', 474, 18, { align: 'center', size: 11, color: light === 'bright' ? C.gold : C.dim });
      /* beaker, capillary tube, scale, bubble */
      A.beaker(g, 40, 328, 60, 56, { level: 0.78 }); A.label(g, 'beaker\nof water', 108, 352, { size: 11 });
      glass(g, [[70, 374], [70, YC], [XS, YC]], 3.2); glass(g, [[XS, YC], [XS, 242]], 9); glass(g, [[XR, YC], [XR, 250]], 3.2);
      A.line(g, [[xb - 14, YC], [xb, YC]], 'rgba(238,246,255,.92)', 3.2); A.line(g, [[xb, YC - 6], [xb, YC + 6]], C.teal, 1.4);
      A.leader(g, 'air bubble', xb - 26, YC - 28, xb - 8, YC - 5, { size: 11, color: C.teal });
      A.rect(g, X0, YC + 6, 100 * S, 20, '#07090c'); A.ruler(g, X0, YC + 6, 100 * S, { max: 100, major: 10, minor: 1 });
      A.label(g, 'scale / mm', X0 + 50 * S, YC + 40, { align: 'center', size: 11 });
      A.label(g, 'capillary tube' + (AL ? ' (radius of bore r = 0.50 mm)' : ''), 150, YC - 62, { size: 11 }); A.line(g, [[170, YC - 54], [170, YC - 4]], C.faint, 1);
      if (moving) A.arrow(g, 236, YC - 14, 290, YC - 14, C.faint, 1);
      /* reservoir and tap */
      A.beaker(g, XR - 17, 196, 34, 54, { level: level });
      A.circle(g, XR, 270, 5.5, C.metal); A.line(g, tapOpen ? [[XR, 259], [XR, 281]] : [[XR - 11, 270], [XR + 11, 270]], tapOpen ? C.gold : C.metal, 3);
      A.leader(g, 'reservoir', 470, 232, XR - 17, 232, { size: 11 }); A.leader(g, 'tap', XR + 24, 270, XR + 12, 270, { size: 11, color: tapOpen ? C.gold : C.dim });
      /* shoot, bung, bag */
      A.line(g, [[XS, 264], [XS, 62]], GREEN2, 3);
      for (i = 0; i < 5; i++) { leaf(g, 202 - i * 29, 1, 44, 0.45 + sway, lc); leaf(g, 202 - i * 29, -1, 44, 0.45 - sway, lc); }
      leaf(g, 64, 1, 30, 1.45, lc);
      A.rect(g, XS - 12, 229, 24, 13, '#8a5a44', 'rgba(255,255,255,.25)', 3);
      A.leader(g, 'airtight\nbung', 594, 250, XS + 12, 237, { size: 11 });
      A.leader(g, 'leafy shoot', 500, 172, XS - 30, 172, { size: 11 });
      if (AL) A.label(g, 'total leaf area = ' + LEAF + ' cm²', 306, 132, { align: 'center', size: 11 });
      if (bag) { g.save(); g.beginPath(); g.moveTo(XS - 6, 227); g.quadraticCurveTo(XS - 60, 215, XS - 58, 170); g.lineTo(XS - 58, 58); g.quadraticCurveTo(XS - 58, 34, XS - 30, 34); g.lineTo(XS + 30, 34); g.quadraticCurveTo(XS + 58, 34, XS + 58, 58); g.lineTo(XS + 58, 170); g.quadraticCurveTo(XS + 60, 215, XS + 6, 227); g.closePath(); g.fillStyle = 'rgba(200,228,255,.09)'; g.fill(); g.strokeStyle = C.glass; g.lineWidth = 1.4; g.stroke(); g.restore(); A.label(g, 'clear plastic bag', XS + 8, 22, { align: 'center', size: 11 }); }
      if (light === 'dark') A.label(g, 'in darkness', XS + 8, bag ? 8 : 22, { align: 'center', size: 11, color: C.violet });
      /* magnified scales and the air thermometer */
      A.zoom(g, 20, 44, { w: 96, h: 150, value: startPos == null ? pos : startPos, minor: 1, major: 10, divs: 24, unit: 'mm', title: 'At start' });
      A.zoom(g, 132, 44, { w: 96, h: 150, value: pos, minor: 1, major: 10, divs: 24, unit: 'mm', title: endPos == null ? 'Now' : 'At end' });
      A.label(g, 'Magnified scale at the front of the bubble', 124, 208, { align: 'center', size: 10 });
      A.meter(g, 250, 30, { label: 'AIR TEMPERATURE', value: T, unit: '°C', w: 112 });
      A.label(g, (bag ? 'humid air in the bag' : fan ? 'moving air' : 'still air') + '\n' + (light === 'dark' ? 'darkness' : light === 'bright' ? 'bright light' : 'room light'), 306, 92, { align: 'center', size: 11 });
      if (pos >= 100) A.label(g, 'The bubble is past the end of the scale', X0 + 50 * S, YC + 56, { align: 'center', size: 11, color: C.bad });
    });

    /* ----- taking readings ----- */
    function sync() {
      go.textContent = running ? 'Stop the clock' : 'Start the clock';
      go.disabled = busy || (!running && endPos != null && !recorded);
      tap.disabled = busy || running; wait.disabled = busy || running;
      rec.disabled = busy || running || endPos == null || recorded;
    }
    function stop(atEnd) {
      clock.pause(); running = false; endPos = pos; runT = clock.t();
      var moved = Math.round(endPos) - Math.round(startPos);
      if (runT < 30) { endPos = null; startPos = null; b.note('That run was too short to measure. Reset the bubble and time for at least 1 minute.', 'bad'); }
      else if (unsettled) b.note('You started timing before the shoot had adjusted to the new conditions, so this run is unreliable. Wait 5 minutes, reset the bubble and time it again.', 'bad');
      else if (atEnd) b.note('The bubble reached the end of the scale after ' + (runT / 60).toFixed(2) + ' minutes, so the clock was stopped. Read the scale and record the run: the rate still equals distance ÷ time.', 'gold');
      else if (moved < 5) b.note('The bubble moved only about ' + moved + ' mm. A reading to the nearest mm is a large fraction of that. Record it, then try a longer time for these conditions.', 'gold');
      else b.note('The clock has stopped. Read the scale at the start and at the end, then record the run.', 'ok');
      sync();
    }
    var wait = b.action('Wait 5 minutes', function () {
      if (busy || running) return; var done = 0; busy = true; sync();
      b.tween(1200, function (k) { advance((k - done) * 300); done = k; }, function () { busy = false; b.note(pos > 45 ? 'Five minutes have passed and the shoot has adjusted. The bubble has moved along the tube: open the reservoir tap to reset it.' : 'Five minutes have passed and the shoot has adjusted. Reset the bubble with the reservoir tap, then start the clock.', 'ok'); sync(); });
    }, { id: 'wait' });
    var tap = b.action('Open the tap to reset the bubble', function () {
      if (busy || running) return; var from = pos, to = b.rand(13, 20), lost = endPos != null && !recorded; busy = true; tapOpen = true; startPos = null; endPos = null; recorded = false; clock.reset(); sync();
      level = level > 0.3 ? level - 0.03 : 0.85;
      b.tween(900, function (k) { pos = from + (to - from) * k; }, function () { busy = false; tapOpen = false; b.note((lost ? 'The run that was not recorded was cleared. ' : '') + 'Water from the reservoir pushed the bubble back to the start of the scale. The tap is closed again.'); sync(); });
    }, { id: 'tap' });
    var go = b.action('Start the clock', function () {
      if (busy) return;
      if (running) { stop(false); return; }
      if (pos > 45) { b.note('The bubble is at ' + Math.round(pos) + ' mm, too far along the scale to time a run. Open the reservoir tap to reset it first.', 'bad'); return; }
      unsettled = !settled(); runF = 1 + b.noise(0.035); startPos = pos; endPos = null; recorded = false; running = true;
      clock.reset(); clock.start(); b.note('The clock is running (20 times faster than real time). Watch the bubble move towards the shoot.'); sync();
    }, { gold: true, id: 'go' });
    var rec = b.action('Record this run', function () {
      if (running || endPos == null || recorded) return;
      b.record({ cond: condText(), s: Math.round(startPos), e: Math.round(endPos), t: runT / 60, fan: fan, T: T, light: light, bag: bag ? 1 : 0, uid: Date.now() + Math.random() });
    }, { id: 'record' });

    /* ----- results ----- */
    function rateOf(r) { return (r.e - r.s) / r.t; }
    var cols = [{ id: 'cond', head: 'Conditions', text: true },
      { id: 's', head: 'Start / mm', dp: 0, read: { tol: 1, hint: 'Read the "At start" view at the line, to the nearest mm.' } },
      { id: 'e', head: 'End / mm', dp: 0, read: { tol: 1, hint: 'Read the "At end" view at the line, to the nearest mm.' } },
      { id: 'dist', head: 'Distance / mm', dp: 0, calc: function (r) { return r.e - r.s; } },
      { id: 't', head: 'Time / min', dp: 2 },
      { id: 'rate', head: AL ? 'Rate / mm min⁻¹' : 'Rate / mm per min', dp: 1, calc: rateOf }];
    if (AL) cols.push({ id: 'vol', head: 'Water uptake / mm³ min⁻¹', dp: 2, calc: function (r) { return BORE * rateOf(r); } }, { id: 'per', head: 'Uptake per cm² / mm³ min⁻¹ cm⁻²', dp: 3, calc: function (r) { return BORE * rateOf(r) / LEAF; } });
    b.table({ columns: cols, empty: 'No runs yet. Wait for the shoot to adjust, reset the bubble with the tap, start the clock, then record the run.' });
    nRows = b.rows().length;
    b.onChange = function (rows) {
      if (rows.length > nRows && endPos != null && !running) {
        recorded = true;
        var same = rows.filter(function (r) { return key(r) === key({ fan: fan, T: T, light: light, bag: bag ? 1 : 0 }); }).length;
        b.note('Recorded: run ' + same + ' for these conditions. ' + (same < 3 ? 'Reset the bubble and repeat until you have three runs.' : 'You have three or more runs. Change one condition, wait for the shoot to adjust and repeat.'), 'ok');
      }
      nRows = rows.length; sync();
    };
    /* runs taken in the same conditions are grouped and averaged for the graphs and the conclusion */
    function key(r) { return [r.fan, r.T, r.light, r.bag ? 1 : 0].join('|'); }
    function groups(rows) {
      var by = {}, list = [];
      rows.forEach(function (r) { var v = rateOf(r), k = key(r); if (!isFinite(v)) return; if (!by[k]) { by[k] = { k: k, first: r.uid, name: r.cond, fan: +r.fan, T: +r.T, light: r.light, bag: +r.bag ? 1 : 0, sum: 0, dist: 0, n: 0 }; list.push(by[k]); } by[k].sum += v; by[k].dist += r.e - r.s; by[k].n++; });
      list.forEach(function (G) { G.mean = G.sum / G.n; });
      return list;
    }
    function groupOf(r) { var k = key(r), G = groups(b.rows()).filter(function (x) { return x.k === k; })[0]; return G || null; }
    function firstOf(r) { var G = groupOf(r); return !!G && G.first === r.uid; }
    function meanOf(r) { var G = groupOf(r); return G ? G.mean : NaN; }
    var yL = 'mean rate of bubble movement / ' + (AL ? 'mm min⁻¹' : 'mm per min');
    b.graph({ title: 'Graph of rate against fan speed setting', x: function (r) { return +r.fan; }, y: meanOf, xLabel: 'fan speed setting (0 = still air)', yLabel: yL, fit: 'smooth', filter: function (r) { return !+r.bag && +r.T === 20 && r.light === 'room' && firstOf(r); } });
    b.graph({ title: 'Graph of rate against air temperature', x: function (r) { return +r.T; }, y: meanOf, xLabel: 'air temperature / °C', yLabel: yL, fit: 'smooth', zeroX: false, filter: function (r) { return !+r.bag && +r.fan === 0 && r.light === 'room' && firstOf(r); } });
    b.conclusion(function (rows) {
      var G = groups(rows), u = AL ? 'mm min⁻¹' : 'mm per min', ctrl = G.filter(function (x) { return !x.bag && x.fan === 0 && x.T === 20 && x.light === 'room'; })[0], h, notes = [], few = false;
      if (!G.length) return '<span class="muted">Record three runs for the control (still air, 20 °C, room light), then three runs for each other condition. Your mean rates are compared here.</span>';
      h = '<strong>Mean rates from your runs</strong>';
      G.forEach(function (x) {
        if (x.n < 3) few = true;
        h += '<br>' + EV.esc(x.name) + ': <b>' + x.mean.toFixed(1) + ' ' + u + '</b>' + (AL ? ' = ' + (BORE * x.mean).toFixed(2) + ' mm³ min⁻¹ = ' + (BORE * x.mean / LEAF).toFixed(3) + ' mm³ min⁻¹ cm⁻²' : '') + ' (' + x.n + ' run' + (x.n === 1 ? '' : 's') + ')' + (x === ctrl ? ', the control' : ctrl ? ', ' + (x.mean / ctrl.mean).toFixed(x.mean / ctrl.mean < 0.95 ? 2 : 1) + ' × the control' : '');
      });
      if (!ctrl) return h + '<br><br>You have no runs for the control (still air, 20 °C, room light, no bag). Record them so that every other condition can be compared with it.';
      function one(name, test, up, down) { var m = G.filter(function (x) { return x !== ctrl && test(x); }); if (!m.length) return; var best = m.reduce(function (p, q) { return Math.abs(Math.log(q.mean / ctrl.mean)) > Math.abs(Math.log(p.mean / ctrl.mean)) ? q : p; }), ratio = best.mean / ctrl.mean; notes.push('<strong>' + name + '</strong> ' + (ratio > 1.08 ? up : ratio < 0.92 ? down : 'made little difference to the rate in your results. Repeat the runs to check.').replace('#', ratio >= 1 ? ratio.toFixed(1) + ' times' : Math.round(ratio * 100) + '% of')); }
      var g = AL ? 'water potential gradient' : 'water vapour concentration gradient';
      one('Moving air', function (x) { return !x.bag && x.fan > 0 && x.T === 20 && x.light === 'room'; }, 'raised the rate to # the control. The fan blows away the water vapour around the leaves, so the ' + g + ' between the leaf and the air stays steep.', 'lowered the rate to # the control, which is not expected. Check these runs.');
      one('Humid air in the plastic bag', function (x) { return x.bag && x.fan === 0 && x.T === 20 && x.light === 'room'; }, 'raised the rate to # the control, which is not expected. Check these runs.', 'cut the rate to # the control. Water vapour collects around the leaves, so the ' + g + ' is much smaller.');
      one('Darkness', function (x) { return !x.bag && x.fan === 0 && x.T === 20 && x.light === 'dark'; }, 'raised the rate to # the control, which is not expected. Check these runs.', 'cut the rate to # the control. The stomata close in the dark, so very little water vapour can diffuse out. A small loss continues through the cuticle.');
      one('Bright light', function (x) { return !x.bag && x.fan === 0 && x.T === 20 && x.light === 'bright'; }, 'raised the rate to # the control. The stomata open wider in bright light, so water vapour diffuses out faster.', 'lowered the rate to # the control, which is not expected. Check these runs.');
      one('Warmer air', function (x) { return !x.bag && x.fan === 0 && x.T > 20 && x.light === 'room'; }, 'raised the rate to # the control. Water evaporates faster inside the leaf and the molecules have more kinetic energy, so they diffuse out faster.', 'lowered the rate to # the control, which is not expected. Check these runs.');
      one('Cooler air', function (x) { return !x.bag && x.fan === 0 && x.T < 20 && x.light === 'room'; }, 'raised the rate to # the control, which is not expected. Check these runs.', 'lowered the rate to # the control. Water evaporates more slowly inside the leaf and diffuses out more slowly.');
      if (notes.length) h += '<br><br>' + notes.join('<br>');
      else h += '<br><br>Now change one condition at a time (fan, plastic bag, darkness, bright light or temperature) and compare each mean rate with the control.';
      if (AL) {
        var far = G.reduce(function (p, q) { return q.dist / q.n > p.dist / p.n ? q : p; }), near = G.reduce(function (p, q) { return q.dist / q.n < p.dist / p.n ? q : p; });
        if (near.dist > 0) h += '<br><br>Uncertainty: each distance comes from two scale readings (±0.5 mm each), so it is uncertain by ±1 mm. That is <b>' + (100 * far.n / far.dist).toFixed(0) + '%</b> of your largest mean distance (' + (far.dist / far.n).toFixed(0) + ' mm) ' + (far === near ? '.' : 'but <b>' + (100 * near.n / near.dist).toFixed(0) + '%</b> of your smallest (' + (near.dist / near.n).toFixed(0) + ' mm), so the slowest rates are the least certain.');
      }
      if (few) h += '<br><br>Some conditions have fewer than three runs. Three runs let you spot an anomalous result and give a more reliable mean.';
      return h;
    });
    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 474, y: 250, w: 56, h: 40, tip: 'Touch the tap to reset the bubble', onTap: function () { tapBtn('tap'); } });
    b.hotspot({ x: 520, y: 40, w: 100, h: 190, tip: 'Touch the shoot to start timing', onTap: function () { tapBtn('go'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'dist', q: 'Distance moved by the bubble in the first row of your table', unit: 'mm', dp: 0, tol: 0.03, abs: 1, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r ? r.e - r.s : null; }, how: 'Distance = end reading − start reading.' },
      { id: 'rate', q: 'Rate of movement of the bubble for that row', unit: 'mm min⁻¹', dp: 1, tol: 0.05, abs: 0.2, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r ? rateOf(r) : null; }, how: 'Rate = distance moved ÷ time taken.' },
      { id: 'unc', q: 'Percentage uncertainty in that distance, taking each scale reading as ±1 mm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.e - r.s > 0 ? 2 / (r.e - r.s) * 100 : null; }, how: 'The distance is the difference of two readings, each ±1 mm, so it is uncertain by ±2 mm. Percentage = (2 ÷ distance) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'A potometer measures water uptake, not water loss.', ok: 1, why: 'A little of the water taken up is used by the plant.' },
        { t: 'Air leaks or air in the xylem stop the bubble moving properly.', ok: 1, why: 'The shoot must be cut and fitted under water.' },
        { t: 'The shoot is not the same after it is cut, and conditions in the room change.', ok: 1, why: 'Its stomata may close during the experiment.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The capillary tube is narrow.', ok: 0, why: 'A narrow tube makes the bubble move further, which is easier to measure.' },
        { t: 'A leafy shoot was used.', ok: 0, why: 'Leaves are where most transpiration happens.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Cut the shoot under water and seal the joints with petroleum jelly.', ok: 1, why: 'No air enters the xylem or the apparatus.' },
        { t: 'Let the shoot adjust to each new condition before taking readings.', ok: 1, why: 'The rate has become steady.' },
        { t: 'Repeat each condition and take the mean, and measure the leaf area.', ok: 1, why: 'Results can be compared fairly between shoots.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a wider capillary tube.', ok: 0, why: 'The bubble would move a shorter distance, with a larger percentage uncertainty.' },
        { t: 'Take the reading as soon as the fan is switched on.', ok: 0, why: 'The shoot needs time to adjust.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'A potometer measures the rate of water uptake. Explain why this is not exactly the rate of transpiration, and why it is still a good estimate.', a: 'Not all the water taken up is lost as vapour: a little is used in photosynthesis and some stays in the cells to keep them turgid. The volume of water in the shoot may also change during the experiment. It is a good estimate because almost all of the water taken up (well over 90%) is lost by transpiration.', marks: 3 },
      { q: 'Explain why the shoot is cut and fitted under water, and why every joint is sealed with petroleum jelly.', a: 'Cutting in air would let air into the xylem vessels. An air bubble (air lock) breaks the continuous column of water, which is held together by cohesion and pulled up under tension, so water uptake would slow or stop. The joints must be airtight so that the shoot can only draw water from the capillary tube. If air leaks in, or water leaks out, the movement of the bubble no longer measures the water taken up.', marks: 4 },
      { q: 'Use water potential to explain the effect on transpiration of (a) wind, (b) high humidity, (c) a higher temperature and (d) darkness.', a: '(a) Wind removes the layer of humid air next to the leaf, so the water potential of the air stays low and the gradient from leaf to air stays steep: the rate rises. (b) Humid air has a higher water potential, so the gradient between the air spaces in the leaf and the air outside is smaller: the rate falls. (c) A higher temperature increases evaporation from the mesophyll cell walls and the kinetic energy of the water molecules, and warm air can hold more water vapour, so the gradient is steeper and diffusion is faster: the rate rises. (d) In darkness the stomata close, so the diffusion pathway is almost shut. The gradient is still there but very little water vapour can leave: the rate falls to the small loss through the cuticle.', marks: 5 },
      { q: 'In darkness the bubble moved 3 mm in 5 minutes. Each scale reading is taken to the nearest mm. Estimate the percentage uncertainty in the distance and suggest one improvement.', a: 'Each reading has an uncertainty of ±0.5 mm. The distance comes from two readings, so its uncertainty is ±1 mm. Percentage uncertainty = 1 ÷ 3 × 100 = 33%. Improve it by timing for much longer so the bubble moves further, or by using a capillary tube with a narrower bore so the bubble moves further for the same volume of water.', marks: 3 }
    ] : [
      { q: 'The potometer measures the water taken up by the shoot. Why is this not exactly the same as the water lost by transpiration?', a: 'Some of the water taken up is not lost: a little is used in photosynthesis and some stays in the cells to keep them firm (turgid). Almost all of the water is lost by transpiration, so water uptake is still a good estimate of the transpiration rate.', marks: 2 },
      { q: 'Why is the shoot cut and fitted into the potometer under water?', a: 'To stop air getting into the xylem vessels. An air bubble in the xylem would block the vessels and break the column of water, so the shoot could not take up water properly.', marks: 2 },
      { q: 'Why must the joints of the potometer be airtight?', a: 'So that the shoot can only take water from the capillary tube. If air leaks in (or water leaks out) at a joint, the bubble does not move by the true amount of water taken up, so the results are wrong. Petroleum jelly is used to seal the joints.', marks: 2 },
      { q: 'Explain why the bubble moved faster with the fan on and much more slowly with the plastic bag over the shoot.', a: 'Water vapour diffuses out of the leaf through the stomata, from a high concentration inside the leaf to a lower concentration in the air. The fan blows the water vapour away from the leaf surface, so the concentration gradient stays steep and diffusion is faster. Inside the bag the air becomes humid (full of water vapour), so the concentration gradient is small and diffusion is slow.', marks: 4 }
    ]);
    b.onReset(function () {
      fan = 0; T = 20; light = 'room'; bag = false; cFan.set(0); cT.set(20); cL.set('room'); cBag.set(false); cRun.set(5);
      pos = 16; rate = target(); running = false; busy = false; tapOpen = false; startPos = null; endPos = null; recorded = false; level = 0.85; b.note(''); sync();
    });
    rate = target(); sync();
  }
});
})();
