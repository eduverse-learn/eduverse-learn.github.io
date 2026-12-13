/* EduVerse lab: respiration measured with a simple respirometer. Two boiling tubes stand in a water bath: one holds
   living organisms above soda lime, the other is a control. Each has a capillary tube with a drop of coloured liquid
   against a millimetre scale. The student equilibrates the tubes, closes the taps and reads both drops every minute.
   A Level adds the respiratory quotient (a run without soda lime) and Q10.
   The kit's art.zoom is a vertical scale, so this file draws its own horizontal magnifier for the capillary scales. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-respirometer',
  title: 'Respiration with a respirometer',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 5: Planning, Analysis and Evaluation' },
  aim: {
    o: 'Measure the rate at which germinating seeds or small animals take up oxygen, and find how the temperature changes the rate of respiration.',
    a: 'Measure the rate of oxygen uptake of respiring organisms with a respirometer, find the effect of temperature (Q₁₀), and find the respiratory quotient (RQ) by repeating a run without soda lime.'
  },
  theory: {
    o: 'Aerobic respiration uses oxygen and gives out carbon dioxide: glucose + oxygen → carbon dioxide + water. Soda lime absorbs the carbon dioxide, so the volume of gas in the tube falls by the volume of oxygen used and the drop of liquid moves towards the tube. Rate of oxygen uptake = distance moved by the drop ÷ time.',
    a: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O. With soda lime in the tube the carbon dioxide is absorbed, so the drop moves a distance d that measures the oxygen taken up: volume = πr²d for a capillary of radius r. Without soda lime the drop shows oxygen taken in minus carbon dioxide given out, so RQ = volume of CO₂ given out ÷ volume of O₂ taken in can be found. Q<sub>10</sub> = rate at (T + 10) °C ÷ rate at T °C.'
  },
  apparatus: [
    'two boiling tubes, each with a bung, a capillary tube (bore radius 0.5 mm) and a three-way tap with a syringe',
    'coloured liquid for the drops, and a millimetre scale behind each capillary tube',
    'living organisms: germinating seeds, woodlice or blowfly larvae, weighed on a balance',
    'control: boiled (dead) seeds or glass beads of the same volume',
    'soda lime below a wire gauze in each tube (potassium hydroxide solution can be used instead)',
    'water bath with a thermometer',
    'stop clock'
  ],
  method: {
    o: [
      'Choose the organisms and the temperature of the water bath. The living tube and the control tube are set up in the same way, apart from the living organisms.',
      'Raise the water bath around the tubes. Leave the taps open for at least 5 minutes so the tubes reach the temperature of the water.',
      'Close the taps. The clock restarts at 0. Record the position of both drops at 0 min. Read the end of each drop that is nearer the tube, to the nearest 1 mm.',
      'The clock pauses every minute. Record both positions each time, for at least 5 minutes.',
      'Open the taps to end the run. Use the syringes to push the drops back to the start of the scales.',
      'Change the set-up and repeat at four or more other temperatures.',
      'Corrected distance = distance moved by the living drop − distance moved by the control drop. Plot it against time. The gradient of the line is the rate.'
    ],
    a: [
      'Choose the organisms and the temperature of the water bath. The living tube and the control tube are set up in the same way, apart from the living organisms.',
      'Raise the water bath around the tubes. Leave the taps open for at least 5 minutes so the tubes reach the temperature of the water.',
      'Close the taps. The clock restarts at 0. Record the position of both drops at 0 min. Read the end of each drop that is nearer the tube, to the nearest 1 mm.',
      'The clock pauses every minute. Record both positions each time, for at least 5 minutes.',
      'Open the taps to end the run. Use the syringes to push the drops back to the start of the scales.',
      'Change the set-up and repeat at four or more other temperatures. Use temperatures 10 °C apart to find Q₁₀.',
      'For the RQ, repeat one run at the same temperature with glass beads in place of the soda lime.',
      'Plot the corrected distance against time. Use the gradient and the radius of the capillary to find the rate of oxygen uptake in mm³ min⁻¹.'
    ]
  },
  safety: [
    'Soda lime is corrosive. Wear eye protection and gloves, and do not touch it. The gauze keeps the organisms away from it.',
    'Treat animals humanely: handle them gently, do not keep them above about 30 °C, keep each run short and return them to where they were found.',
    'Push the bungs in firmly. A leak lets air in and the drop moves too little.',
    'Do not hold the tubes in your hand during a run. The warmth makes the air expand and moves the drops.',
    'Read the same end of the drop each time, with your eye level with the scale.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var ROOM = 20, TAU = 40, AREA = Math.PI * 0.5 * 0.5, KT = 120, Q = 2.2, RUNMAX = 600;
    var UD = AL ? 'mm min⁻¹' : 'mm/min', UV = AL ? 'mm³ min⁻¹' : 'mm³/min', UG = AL ? 'mm³ g⁻¹ min⁻¹' : 'mm³ per gram per minute';
    /* m: mass used / g. r20: oxygen uptake at 20 °C / mm³ per gram per minute. rq: respiratory quotient. */
    var ORG = {
      peas: { name: 'germinating peas', lines: 'germinating\npeas', ctrl: 'boiled peas', m: 2.5, r20: 0.6, rq: 1.0, animal: false },
      sunflower: { name: 'germinating sunflower seeds', lines: 'germinating\nsunflower\nseeds', ctrl: 'boiled seeds', m: 2.0, r20: 0.85, rq: 0.72, animal: false },
      woodlice: { name: 'woodlice', lines: 'woodlice', ctrl: 'glass beads', m: 0.8, r20: 2.4, rq: 0.85, animal: true },
      larvae: { name: 'blowfly larvae', lines: 'blowfly\nlarvae', ctrl: 'glass beads', m: 0.5, r20: 5.0, rq: 0.8, animal: true }
    };
    var phase = 'setup', run = null, Tt = ROOM, lower = 1, posL = 9, posC = 11, mark = 0, inBath = 0, syr = 0, nRows = 0, lastOrg = '';

    /* oxygen taken up by the living organisms / mm³ per minute, at the temperature of the tube contents */
    function uptake(key, tC) { var o = ORG[key]; return o.m * o.r20 * Math.pow(Q, (tC - 20) / 10) / (1 + Math.exp((tC - 40) / 2)); }
    function jit(arr, m) { var i = Math.min(arr.length - 2, Math.floor(m)), f = m - i; return arr[i] + (arr[i + 1] - arr[i]) * f; }
    function warm(d) { Tt += (cTemp() - Tt) * (1 - Math.exp(-d / TAU)); inBath += d; }
    function step(d) {
      if (d <= 0) return;
      warm(d);
      run.gas += uptake(run.org, Tt) * run.vary / AREA * (run.ab ? 1 : 1 - ORG[run.org].rq) * d / 60;
      run.el += d;
      var m = run.el / 60, air = KT * (Tt - run.Tc), drift = run.drift * m;
      posL = run.l0 + run.gas - air + drift + jit(run.jl, m);
      posC = run.c0 - air * 1.03 + drift + jit(run.jc, m);
    }
    function offScale() { return posL > 99.5 || posL < 0.5 || posC > 99.5 || posC < 0.5; }

    var T = b.timer({ label: 'Lab clock', speed: 20, max: 1800, onTick: function (t, dt) {
      if (phase === 'equil') { warm(dt); return; }
      if (phase !== 'run') return;
      step(dt - Math.max(0, t - mark));
      if (offScale()) {
        T.pause(); phase = 'end'; ui();
        b.note(posL > 99.5 && !run.early ? 'The drop in the living tube has reached the end of its scale, so Run ' + run.n + ' has ended. Open the taps and use the syringes to push the drops back before the next run.'
          : 'A drop has been pushed off its scale, so Run ' + run.n + ' has ended. The air in the tubes was still changing temperature when you closed the taps, so its volume changed. Open the taps and leave them open for at least 5 minutes.', 'bad');
        return;
      }
      if (t >= mark) { T.pause(); phase = 'read'; ui(); }
    } });
    var rMass = b.readout('Mass of living organisms');

    var orgOpts = [['peas', 'Germinating peas'], ['woodlice', 'Woodlice'], ['larvae', 'Blowfly larvae']];
    if (AL) orgOpts.splice(1, 0, ['sunflower', 'Germinating sunflower seeds (oil-rich)']);
    var cOrg = b.control({ id: 'org', label: 'Living organisms', type: 'select', value: 'peas', options: orgOpts, onChange: showMass });
    var cTemp = b.control({ id: 'temp', label: 'Temperature of the water bath', type: 'range', min: 10, max: 40, step: 5, value: 20, unit: '°C' });
    var cAb = AL ? b.control({ id: 'absorb', label: 'Below the gauze in both tubes', type: 'select', value: 'soda', options: [['soda', 'Soda lime (absorbs carbon dioxide)'], ['none', 'Glass beads (nothing absorbs carbon dioxide)']] }) : null;
    function soda() { return cAb ? cAb() === 'soda' : true; }
    function showMass() { var o = ORG[cOrg()]; rMass.set(o.m.toFixed(2) + ' g'); }
    showMass();

    /* ---------- the drawing ---------- */
    var X0 = 40, PX = 2.8, YL = 66, YC = 150, XC = 411, XL = 513, TOP = 222, TH = 176, GZ = 346;
    function granules(g, cx, beads) {
      for (var j = 0; j < 4; j++) for (var i = 0; i < 5; i++) {
        var x = cx - 17 + i * 8.5 + (j % 2) * 3 - 1.5, y = 356 + j * 10, dx = x - cx, dy = y - 375;
        if (Math.abs(dx) > 18 || (dy > 0 && dx * dx + dy * dy > 324)) continue;
        if (beads) A.circle(g, x, y, 3.6, 'rgba(200,228,255,.14)', C.glass); else A.circle(g, x, y, 3.4, '#e6e2d6', 'rgba(0,0,0,.35)');
      }
    }
    function creatures(g, cx, kind, alive, t) {
      var P = [[-13, -8], [0, -8], [13, -8], [-7, -21], [7, -21]], move = alive && ORG[kind].animal;
      P.forEach(function (p, i) {
        var x = cx + p[0] + (move ? Math.sin(t * 2.2 + i * 1.9) * 1.6 : 0), y = GZ + p[1] + (move ? Math.cos(t * 1.7 + i * 2.3) * 0.8 : 0);
        g.save();
        if (kind === 'beads') A.circle(g, x, y, 6, 'rgba(200,228,255,.14)', C.glass);
        else if (kind === 'peas') {
          A.circle(g, x, y, 6, alive ? '#b9c765' : '#8b8560', 'rgba(0,0,0,.4)');
          if (alive) { g.strokeStyle = '#f3f1e4'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 4, y - 4); g.quadraticCurveTo(x + 9, y - 7, x + 8, y - 11); g.stroke(); }
        } else if (kind === 'sunflower') {
          g.fillStyle = alive ? '#cfc8ad' : '#8f8a78'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 6.5, 4, (i % 2 ? 0.5 : -0.4), 0, 6.2832); g.fill(); g.stroke();
          if (alive) { g.strokeStyle = '#f3f1e4'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 5, y - 2); g.quadraticCurveTo(x + 10, y - 4, x + 9, y - 9); g.stroke(); }
        } else if (kind === 'woodlice') {
          g.fillStyle = '#8b95a3'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 6.5, 4, 0, 0, 6.2832); g.fill(); g.stroke();
          for (var s = -3; s <= 3; s += 3) { g.beginPath(); g.moveTo(x + s, y - 3.4); g.lineTo(x + s, y + 3.4); g.stroke(); }
        } else {
          g.fillStyle = '#ece3c4'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 7.5, 3, (i % 2 ? 0.35 : -0.3) + (move ? Math.sin(t * 3 + i) * 0.25 : 0), 0, 6.2832); g.fill(); g.stroke();
        }
        g.restore();
      });
    }
    function tube(g, cx, capY, living, kind, ab, t) {
      var x = cx - 23;
      /* air inside the tube hides the water behind it */
      g.save(); g.fillStyle = '#0b0f14'; g.beginPath(); g.moveTo(x, TOP); g.lineTo(x, TOP + TH - 23); g.arc(cx, TOP + TH - 23, 23, Math.PI, 0, true); g.lineTo(x + 46, TOP); g.closePath(); g.fill(); g.restore();
      granules(g, cx, !ab);
      A.line(g, [[x + 2, GZ], [x + 44, GZ]], C.metal, 2, [3, 2]);
      creatures(g, cx, living ? kind : (ORG[kind].animal ? 'beads' : kind), living, t);
      A.tube(g, x, TOP, 46, TH);
      A.rect(g, x - 2, TOP - 11, 50, 15, C.wood, null, 3);
      /* capillary tube: up from the bung, then along the scale to the open end */
      A.line(g, [[cx, TOP - 2], [cx, capY], [X0 - 10, capY]], C.glass, 4.5);
      A.ruler(g, X0, capY + 8, 100 * PX, { max: 100, major: 10, minor: 1 });
      A.label(g, 'scale for the ' + (living ? 'living' : 'control') + ' tube / mm', X0 + 50 * PX, capY + 38, { align: 'center', size: 11 });
      var p = living ? posL : posC, dx = X0 + Math.max(-3, Math.min(103, p)) * PX;
      A.line(g, [[dx - 4 * PX, capY], [dx, capY]], C.bad, 3.4);
      /* three-way tap with its syringe */
      var tx = cx - 43, open = phase === 'setup' || phase === 'equil', bt = capY - 44, pist = bt + 8 + 14 * syr;
      A.line(g, [[tx, capY - 6], [tx, capY - 12]], C.glass, 3);
      A.rect(g, tx - 6, bt, 12, 32, 'rgba(200,228,255,.08)', C.glass, 2);
      A.line(g, [[tx, pist], [tx, pist - 22]], C.metal, 2.4); A.line(g, [[tx - 6, pist - 22], [tx + 6, pist - 22]], C.metal, 3); A.rect(g, tx - 5, pist, 10, 4, C.metal);
      A.circle(g, tx, capY, 6.5, '#07090c', open ? C.gold : C.ink);
      A.line(g, open ? [[tx, capY - 5], [tx, capY + 5]] : [[tx - 5, capY], [tx + 5, capY]], open ? C.gold : C.ink, 2.2);
    }
    /* a magnified view of a horizontal scale: the teal line marks the end of the drop that is read */
    function hzoom(g, x, y, value, title) {
      var w = 250, h = 76, span = 24, px = (w - 10) / span, cx = x + w / 2, k, tx, big, mid;
      A.rect(g, x, y, w, h, '#0d1117', C.rim, 8);
      g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip();
      A.rect(g, x, y + 9, w, 16, 'rgba(200,228,255,.07)');
      A.line(g, [[x, y + 9], [x + w, y + 9]], C.glass, 1.6); A.line(g, [[x, y + 25], [x + w, y + 25]], C.glass, 1.6);
      A.rect(g, cx - 4 * px, y + 11, 4 * px, 12, C.bad, null, 5);
      g.font = '10px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = C.ink; g.strokeStyle = C.ink;
      for (k = Math.max(0, Math.ceil(value - span / 2)); k <= Math.min(100, Math.floor(value + span / 2)); k++) {
        tx = cx + (k - value) * px; big = k % 10 === 0; mid = k % 5 === 0;
        g.lineWidth = big ? 1.4 : 1; g.beginPath(); g.moveTo(tx, y + 32); g.lineTo(tx, y + 32 + (big ? 20 : mid ? 14 : 9)); g.stroke();
        if (big) g.fillText(String(k), tx, y + 58);
      }
      A.line(g, [[cx, y + 4], [cx, y + 54]], C.teal, 1.6);
      g.restore();
      A.label(g, title, x + w / 2, y - 9, { align: 'center', size: 11 });
    }
    b.stageSize(640, 440);
    b.draw(function (g, t) {
      var key = run ? run.org : cOrg(), o = ORG[key], tC = cTemp(), ab = run ? run.ab : soda(), by = lower * 132, hot = tC - 20;
      var bath = 'rgba(' + Math.round(90 + 5 * hot) + ',' + Math.round(170 - 1.5 * hot) + ',' + Math.round(255 - 4 * hot) + ',.24)';
      /* status line */
      var s = phase === 'setup' ? 'Water bath lowered. Taps open.' : phase === 'equil' ? 'Taps open. In the water bath for ' + (inBath / 60).toFixed(1) + ' min.'
        : phase === 'end' ? 'Run ' + run.n + ' has ended. Open the taps.' : 'Run ' + run.n + '. Taps closed for ' + (run.el / 60).toFixed(phase === 'read' ? 0 : 1) + ' min.';
      A.label(g, s, X0, 18, { color: C.ink, bold: true });
      /* water bath and thermometer (they move down together on a lab jack) */
      A.beaker(g, 366, 236 + by, 190, 190, { level: 0.82, liquid: bath });
      A.thermometer(g, 462, 214 + by, 200, { t: tC, min: 0, max: 50 });
      if (!lower) A.label(g, 'thermometer', 462, 203, { align: 'center', size: 11 });
      A.leader(g, 'water bath', 352, Math.min(428, 412 + by), 370, Math.min(428, 412 + by), { size: 11 });
      A.meter(g, 540, 6, { label: 'WATER BATH', value: tC, unit: '°C', w: 92 });
      /* the two tubes */
      tube(g, XC, YC, false, key, ab, t);
      tube(g, XL, YL, true, key, ab, t);
      /* labels */
      A.label(g, 'open ends', X0 - 16, 40, { size: 10 });
      A.label(g, 'drop', X0 + Math.max(4, Math.min(96, posL)) * PX - 6, YL - 12, { align: 'center', size: 11, color: C.bad });
      A.label(g, 'capillary tube', 392, YL - 13, { align: 'center', size: 11 });
      A.label(g, 'three-way tap', XL - 43, YL + 18, { align: 'center', size: 11 });
      A.leader(g, 'syringe', XC - 62, YC - 28, XC - 50, YC - 28, { size: 11 });
      A.leader(g, 'bung', 352, TOP - 4, XC - 26, TOP - 4, { size: 11 });
      A.leader(g, 'control: ' + o.ctrl, 352, GZ - 26, XC - 16, GZ - 12, { size: 11 });
      A.leader(g, 'gauze', 352, GZ, XC - 24, GZ, { size: 11 });
      A.leader(g, ab ? 'soda lime' : 'glass beads', 352, GZ + 26, XC - 14, GZ + 22, { size: 11 });
      A.leader(g, 'living:\n' + o.lines, 566, GZ - 40, XL + 14, GZ - 14, { size: 11, color: C.ink });
      /* magnified scales */
      hzoom(g, 24, 228, posL, 'Living tube: drop position / mm');
      hzoom(g, 24, 348, posC, 'Control tube: drop position / mm');
    });

    /* ---------- what the student does ---------- */
    function ui() {
      var set = phase === 'setup', eq = phase === 'equil';
      raise.disabled = !set; tap.disabled = set; syrBtn.disabled = !eq; rec.disabled = phase !== 'read'; chg.disabled = !eq;
      tap.textContent = set || eq ? 'Close the taps and start the clock' : 'Open the taps to end the run';
      cOrg.disable(!set); cTemp.disable(!set); if (cAb) cAb.disable(!set);
    }
    var raise = b.action('Raise the water bath around the tubes', function () {
      if (phase !== 'setup') return;
      var key = cOrg();
      if (ORG[key].animal && cTemp() > 30) { b.note('Do not put animals in a water bath above about 30 °C: it would harm them. Choose 30 °C or below, or use germinating seeds for the higher temperatures.', 'bad'); return; }
      if (key !== lastOrg) { Tt = ROOM; lastOrg = key; posL = b.rand(6, 12); posC = b.rand(6, 12); }
      inBath = 0; phase = 'equil'; ui();
      b.tween(700, function (k) { lower = 1 - k; });
      b.note('The tubes are in the water bath at ' + cTemp() + ' °C with the taps open. Wait at least 5 minutes on the lab clock, then close the taps.');
      T.reset(); T.start();
    }, { gold: true, id: 'raise' });
    var tap = b.action('Close the taps and start the clock', function () {
      if (phase === 'equil') {
        var n = 0, key = cOrg(), o = ORG[key], ab = soda(), i, jl = [0], jc = [0];
        b.rows().forEach(function (r) { if (+r.n > n) n = +r.n; });
        for (i = 0; i < 12; i++) { jl.push(b.noise(0.2)); jc.push(b.noise(0.15)); }
        var cond = (key === 'sunflower' ? 'sunflower seeds' : key === 'larvae' ? 'larvae' : key) + ', ' + cTemp() + ' °C' + (ab ? '' : ', no soda lime');
        run = { n: n + 1, org: key, T: cTemp(), ab: ab, cond: cond, label: (n + 1) + ': ' + cond, Tc: Tt, l0: posL, c0: posC, gas: 0, el: 0,
          drift: b.noise(0.1), vary: 1 + b.noise(0.025), jl: jl, jc: jc, a0: null, k0: null, early: Math.abs(cTemp() - Tt) > 0.03, warned: false };
        T.reset(); mark = 0; phase = 'read'; ui();
        if (run.early) b.note('You closed the taps after only ' + (inBath / 60).toFixed(1) + ' min in the water bath. The tubes may not have reached the temperature of the water yet. Record the positions at 0 min and watch the control drop.', 'gold');
        else if (posL > 40) b.note('Run ' + run.n + ': the drop in the living tube starts at ' + Math.round(posL) + ' mm, so there is not much scale left. It is better to open the taps and push the drops back with the syringes first.', 'gold');
        else b.note('Run ' + run.n + ' (' + cond + '): the taps are closed and the clock is at 0. Record the position of both drops now.');
        return;
      }
      if (phase === 'setup') return;
      var few = run && run.el < 180;
      run = null; phase = 'equil'; ui(); T.reset(); T.start();
      b.note((few ? 'You ended the run with fewer than four readings, which is too few for a reliable line. ' : '') + 'The taps are open. Use the syringes to push the drops back, then close the taps for a repeat run, or change the set-up.', few ? 'gold' : '');
    }, { id: 'tap' });
    var syrBtn = b.action('Push the drops back with the syringes', function () {
      if (phase !== 'equil') return;
      var a = posL, c = posC, a1 = b.rand(6, 12), c1 = b.rand(6, 12);
      b.tween(600, function (k) { posL = a + (a1 - a) * k; posC = c + (c1 - c) * k; syr = Math.sin(Math.PI * k); });
    }, { id: 'syringe' });
    var rec = b.action('Record the drop positions', function () {
      if (phase !== 'read' || !run) return;
      b.record({ run: run.label, n: run.n, org: run.org, T: run.T, ab: run.ab ? 1 : 0, cond: run.cond, on: ORG[run.org].name, m: ORG[run.org].m, t: mark / 60, a: Math.round(posL), c: Math.round(posC), a0: run.a0, k0: run.k0 });
    }, { id: 'record' });
    var chg = b.action('Change the set-up', function () {
      if (phase !== 'equil') return;
      T.reset(); phase = 'setup'; ui();
      b.tween(600, function (k) { lower = k; });
      b.note('The water bath is lowered. Choose the new conditions and change one variable only, then raise the water bath again.');
    }, { id: 'change' });

    /* a reading has just been added to the table (straight away, or after the student typed the scale readings) */
    b.onChange = function (rs) {
      var more = rs.length > nRows; nRows = rs.length;
      if (!more || !run || phase !== 'read') return;
      var last = rs[rs.length - 1];
      if (mark === 0) { run.a0 = parseFloat(last.a); run.k0 = parseFloat(last.c); }
      var moved = parseFloat(last.c) - run.k0;
      if (mark >= RUNMAX) { phase = 'end'; ui(); b.note('You have readings for 10 minutes, which is enough for Run ' + run.n + '. Open the taps to end the run.', 'ok'); return; }
      if (Math.abs(moved) >= 3 && !run.warned) {
        run.warned = true;
        b.note('The control drop has moved ' + Math.abs(moved).toFixed(0) + ' mm ' + (moved < 0 ? 'away from' : 'towards') + ' its tube. Nothing is respiring in that tube, so the air in the tubes is still ' + (moved < 0 ? 'warming up and expanding' : 'cooling and contracting') + '. Subtracting the control allows for this, but next time leave the taps open for longer.', 'gold');
      } else if (mark === 300 && !run.warned) b.note('Six readings are enough for a straight line. Carry on to 10 minutes for a better line, or open the taps to end the run.', 'ok');
      else if (mark === 0) b.note('Run ' + run.n + ' is under way. The clock pauses every minute: record both positions each time.');
      mark += 60; phase = 'run'; ui(); T.start();
    };
    b.onReset(function () { run = null; phase = 'setup'; Tt = ROOM; lower = 1; inBath = 0; syr = 0; lastOrg = ''; posL = 9; posC = 11; mark = 0; ui(); b.note(''); });

    b.table({ columns: [
      { id: 'run', head: 'Run', text: true },
      { id: 't', head: 'Time / min', dp: 0 },
      { id: 'a', head: 'Drop position, living / mm', dp: 0, read: { tol: 1, hint: 'Each small division is 1 mm. Read the scale at the teal line, which marks the end of the drop nearer the tube.' } },
      { id: 'c', head: 'Drop position, control / mm', dp: 0, read: { tol: 1, hint: 'Each small division is 1 mm. Read the scale at the teal line, which marks the end of the drop nearer the tube.' } },
      { id: 'd', head: 'Corrected distance moved / mm', dp: 0, calc: function (r) {
        if (+r.t === 0) return 0;
        if (r.a0 == null || r.k0 == null) return NaN;
        return (parseFloat(r.a) - r.a0) - (parseFloat(r.c) - r.k0);
      } }
    ], empty: 'No readings yet. Raise the water bath, wait, close the taps and record the position of both drops every minute.' });
    nRows = b.rows().length; ui();
    /* let the long column headings wrap, so the whole table fits without scrolling sideways */
    var tEl = document.querySelectorAll('.lbTable'); tEl = tEl[tEl.length - 1];
    if (tEl) { tEl.classList.add('lbWrapHead'); var st = document.createElement('style'); st.textContent = '.lbTable.lbWrapHead th{white-space:normal;min-width:62px}'; tEl.parentNode.appendChild(st); }

    /* group the readings by condition; the gradient of corrected distance against time is the rate */
    function analyse(rows) {
      var by = {}, list = [];
      rows.forEach(function (r) {
        var t = parseFloat(r.t), d = parseFloat(r.d);
        if (!ORG[r.org] || !isFinite(t) || !isFinite(d)) return;
        var G = by[r.cond];
        if (!G) { G = by[r.cond] = { cond: r.cond, org: r.org, T: +r.T, ab: +r.ab, m: +r.m, pts: [], key: Infinity, far: 0 }; list.push(G); }
        G.pts.push({ x: t, y: d }); G.key = Math.min(G.key, r.n * 100 + t); G.far = Math.max(G.far, Math.abs(d));
      });
      list.forEach(function (G) {
        var kinds = {}; G.pts.forEach(function (p) { kinds[p.x] = 1; });
        var f = Object.keys(kinds).length >= 3 ? b.linfit(G.pts) : null;
        G.rate = f ? f.m : null; G.vol = f ? f.m * AREA : null;
      });
      return list;
    }
    function group(r) { return analyse(b.rows()).filter(function (G) { return G.cond === r.cond; })[0]; }

    b.graph({ title: 'Graph of corrected distance moved against time', x: 't', y: 'd', xLabel: 'time / min', yLabel: 'corrected distance moved / mm', fit: 'linear', series: 'cond' });
    b.graph({ title: 'Graph of rate of oxygen uptake against temperature', x: 'T', xLabel: 'temperature / °C', yLabel: 'rate of oxygen uptake / ' + UV, fit: 'smooth', zeroX: false,
      series: 'on',
      y: function (r) { var G = group(r); return G && G.vol != null ? G.vol : NaN; },
      filter: function (r) { var G = group(r); return !!G && G.ab === 1 && G.vol != null && r.n * 100 + parseFloat(r.t) === G.key; } });

    b.conclusion(function (rows) {
      var Gs = analyse(rows).filter(function (G) { return G.rate != null; }), h = '';
      if (!Gs.length) return '<span class="muted">Record the drop positions at 0, 1 and 2 minutes or more in one run. The rate of oxygen uptake then appears here.</span>';
      function f2(v) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(2); }
      h += '<b>Rate of oxygen uptake.</b> The gradient of each line is the rate at which the drop moved. The capillary has a radius of 0.5 mm, so each 1 mm of movement is π × 0.5² × 1 = 0.785 mm³ of gas.<br>';
      Gs.forEach(function (G) {
        var o = ORG[G.org];
        if (G.ab) h += '<b>' + G.cond + '</b>: gradient = ' + f2(G.rate) + ' ' + UD + ', so oxygen uptake = ' + f2(G.rate) + ' × 0.785 = <b>' + f2(G.vol) + ' ' + UV + '</b>. For ' + o.m.toFixed(1) + ' g of ' + o.name + ' that is ' + f2(G.vol) + ' ÷ ' + o.m.toFixed(1) + ' = <b>' + f2(G.vol / G.m) + ' ' + UG + '</b>.<br>';
        else h += '<b>' + G.cond + '</b>: gradient = ' + f2(G.rate) + ' ' + UD + '. With no soda lime this is the net change in gas volume: oxygen taken in minus carbon dioxide given out.<br>';
      });
      /* effect of temperature, for each kind of organism with soda lime */
      var said = false;
      Object.keys(ORG).forEach(function (key) {
        var S = Gs.filter(function (G) { return G.org === key && G.ab; }).sort(function (p, q) { return p.T - q.T; }), o = ORG[key];
        if (S.length < 2) return;
        var best = S[0], rising = true, i;
        for (i = 1; i < S.length; i++) { if (S[i].vol > best.vol) best = S[i]; if (S[i].vol <= S[i - 1].vol) rising = false; }
        h += '<br><b>Effect of temperature on ' + o.name + '.</b> ' + S.map(function (G) { return f2(G.vol) + ' ' + UV + ' at ' + G.T + ' °C'; }).join(', ') + '. ';
        if (rising) h += 'The rate rose as the temperature rose from ' + S[0].T + ' °C to ' + S[S.length - 1].T + ' °C. The molecules have more kinetic energy, so the enzymes of respiration and their substrates collide more often. ' +
          (o.animal ? 'Do not test animals above about 30 °C.' : S[S.length - 1].T < 40 ? 'Test temperatures up to 40 °C to find where the rate stops rising.' : '') +
          (S.length < 4 ? ' Use five or more temperatures to see the full pattern.' : '');
        else if (best !== S[S.length - 1] && best !== S[0]) h += 'The rate rose with temperature up to about ' + best.T + ' °C and was lower at ' + S[S.length - 1].T + ' °C. Below the optimum, a higher temperature gives more frequent collisions between the enzymes of respiration and their substrates. Above it the enzymes begin to denature, so the rate falls.';
        else h += 'The highest rate was at ' + best.T + ' °C. The pattern is not clear from these runs, so repeat them and add more temperatures.';
        if (AL) {
          var q = [];
          S.forEach(function (lo) { S.forEach(function (hi) { if (hi.T === lo.T + 10 && lo.vol > 0) q.push('Q₁₀ from ' + lo.T + ' °C to ' + hi.T + ' °C = ' + f2(hi.vol) + ' ÷ ' + f2(lo.vol) + ' = <b>' + (hi.vol / lo.vol).toFixed(1) + '</b>'); }); });
          if (q.length) h += '<br>' + q.join('; ') + '. A value of about 2 is typical of an enzyme-controlled process below its optimum temperature. A value near 1 or below shows that enzymes are being denatured.';
          else h += '<br>Do two runs that are 10 °C apart to find Q₁₀.';
        }
        said = true;
      });
      if (!said) h += '<br>Now change the set-up and repeat at other temperatures, keeping the organisms the same, to see the effect of temperature.';
      if (AL) {
        var rq = '', far = 0;
        Gs.forEach(function (W) {
          if (!W.ab || !(W.rate > 0)) return;
          var N = Gs.filter(function (G) { return !G.ab && G.org === W.org && G.T === W.T; })[0];
          if (!N) return;
          var co2 = W.rate - N.rate, v = co2 / W.rate;
          rq += '<br><b>RQ of ' + ORG[W.org].name + ' at ' + W.T + ' °C.</b> With soda lime the drop moved ' + f2(W.rate) + ' mm min⁻¹ (oxygen taken in). Without it the drop moved ' + f2(N.rate) + ' mm min⁻¹ (oxygen in − carbon dioxide out). So carbon dioxide given out = ' + f2(W.rate) + ' − ' + (N.rate < 0 ? '(' + f2(N.rate) + ')' : f2(N.rate)) + ' = ' + f2(co2) + ' mm min⁻¹, and RQ = ' + f2(co2) + ' ÷ ' + f2(W.rate) + ' = <b>' + v.toFixed(2) + '</b>. ' +
            (v > 1.08 ? 'A value above 1 suggests some anaerobic respiration, or an error. Repeat both runs.' : v >= 0.92 ? 'This is close to 1.0, the value for carbohydrate.' : v >= 0.78 ? 'This lies between 0.7 (lipid) and 1.0 (carbohydrate), which suggests a mixture of respiratory substrates.' : v >= 0.62 ? 'This is close to 0.7, the value for lipid.' : 'This is lower than any single substrate gives. Repeat both runs.');
        });
        h += rq || '<br><br><b>Respiratory quotient.</b> Repeat one run at the same temperature with glass beads in place of the soda lime. The two gradients then give the RQ.';
        Gs.forEach(function (G) { if (G.ab && G.far > far) far = G.far; });
        if (far > 0) h += '<br><br><b>Uncertainty.</b> Each position is read to the nearest millimetre (±0.5 mm), so the distance moved by one drop is uncertain by ±1 mm. For your longest run (' + far.toFixed(0) + ' mm) that is about ' + (100 / far).toFixed(1) + '%. Slow runs move only a few millimetres, so time them for longer.';
      }
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 446, y: 44, w: 48, h: 44, tip: 'Touch to close the taps and start', onTap: function () { tapBtn('tap'); } });
    b.hotspot({ x: 344, y: 100, w: 46, h: 66, tip: 'Touch to push the drops back', onTap: function () { tapBtn('syringe'); } });
    b.hotspot({ x: 360, y: 400, w: 230, h: 36, tip: 'Touch to raise the water bath', onTap: function () { tapBtn('raise'); } });
    b.work({ intro: 'Use the condition you tested last. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your corrected distance against time line for the condition you tested last', unit: 'mm min⁻¹', dp: 2, tol: 0.06, abs: 0.05, need: 'Record three or more times for one run first.', answer: function (rows) { var last = rows[rows.length - 1]; if (!last) return null; var f = b.fit('t', 'd', { filter: function (r) { return r.cond === last.cond; } }); return f ? f.m : null; }, how: 'Gradient = change in corrected distance ÷ change in time, from two points far apart on the line.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'A change in temperature or air pressure moves the drop as well.', ok: 1, why: 'This is why a control tube is used.' },
        { t: 'The apparatus may leak.', ok: 1, why: 'Air leaking in or out moves the drop.' },
        { t: 'The organisms may be more or less active at different times.', ok: 1, why: 'Their rate of respiration is not constant.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Soda lime was used.', ok: 0, why: 'It absorbs the carbon dioxide so that only oxygen uptake moves the drop.' },
        { t: 'A control tube was used.', ok: 0, why: 'The control is essential, not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a control tube with glass beads of the same volume and subtract its movement.', ok: 1, why: 'Changes due to temperature and pressure are allowed for.' },
        { t: 'Keep both tubes in a water bath and wait before starting.', ok: 1, why: 'The temperature is constant and equal in both.' },
        { t: 'Use the same mass of organisms and repeat each temperature.', ok: 1, why: 'Rates can be compared fairly.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Leave out the soda lime.', ok: 0, why: 'Carbon dioxide released would replace the oxygen used and the drop would not move.' },
        { t: 'Hold the tube in your hand while reading.', ok: 0, why: 'The warmth of the hand expands the air and moves the drop.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'With soda lime, the drop in a respirometer moves 57 mm in 10 minutes. Without soda lime it moves 1 mm in 10 minutes, in the same direction. The capillary has a radius of 0.5 mm. Calculate the rate of oxygen uptake and the RQ.', a: 'Volume of oxygen = πr²d = π × 0.5² × 57 = 44.8 mm³, so the rate = 44.8 ÷ 10 = 4.5 mm³ min⁻¹. Without soda lime the 1 mm is oxygen in minus carbon dioxide out, so carbon dioxide out is equivalent to 57 − 1 = 56 mm. RQ = 56 ÷ 57 = 0.98, which is close to 1.0, so the substrate is carbohydrate.', marks: 4 },
      { q: 'Explain the purpose of the soda lime, the control tube, the water bath and leaving the taps open at the start.', a: 'Soda lime absorbs the carbon dioxide given out, so the change in gas volume is due to oxygen uptake alone. The control tube has no living organisms but the same volume of material: any movement of its drop is caused by changes in temperature or pressure and is subtracted. The water bath keeps the temperature constant, because temperature changes both the rate of respiration and the volume of the gas. The taps are left open while the tubes reach the temperature of the water, so the air can expand or contract freely and the pressure inside starts equal to atmospheric pressure.', marks: 4 },
      { q: 'A student finds Q₁₀ = 2.1 between 20 °C and 30 °C but only 1.1 between 30 °C and 40 °C. Explain these values.', a: 'Respiration is controlled by enzymes. Between 20 °C and 30 °C the molecules gain kinetic energy, so more enzyme–substrate complexes form each second and the rate about doubles. Towards 40 °C the bonds holding the tertiary structure of the enzymes begin to break, the active sites change shape and some enzymes are denatured. This offsets the faster collisions, so the rate rises little or falls.', marks: 3 },
      { q: 'State the hazard of soda lime and two ways of treating small animals ethically in this investigation.', a: 'Soda lime is corrosive: wear eye protection and gloves and handle it with a spatula. Keep the animals on a gauze so they cannot touch the soda lime. Handle them gently, do not use temperatures that would harm them, keep them in the sealed tube for a short time only (the oxygen is being used up) and return them to their habitat afterwards.', marks: 3 },
      { q: 'Outline how a redox indicator such as DCPIP or methylene blue can be used to compare rates of respiration in yeast at different temperatures.', a: 'Dehydrogenase enzymes remove hydrogen from the substrate during respiration. The indicator accepts this hydrogen and is reduced, so it changes from blue to colourless. Mix a yeast suspension with glucose and the indicator in a water bath, and time how long the blue colour takes to disappear. A shorter time means a faster rate (rate = 1 ÷ time). Keep the volumes and concentrations the same, let the tubes reach the temperature first, and do not shake the tube, because oxygen turns the indicator blue again.', marks: 4 }
    ] : [
      { q: 'Explain why the drop moves towards the tube that contains the living organisms. In your answer, state what the soda lime does.', a: 'The organisms take in oxygen for aerobic respiration and give out carbon dioxide. The soda lime absorbs the carbon dioxide, so the volume of gas in the tube falls. The pressure of the air outside is now greater, so it pushes the drop towards the tube. The distance moved shows the volume of oxygen used.', marks: 3 },
      { q: 'What is the purpose of the control tube with boiled seeds or glass beads?', a: 'It is the same as the living tube in every way, with the same volume of material, but nothing in it is respiring. Any movement of its drop is caused by a change in temperature or air pressure, so it is subtracted from the movement in the living tube. It also shows that the oxygen is taken up by living organisms.', marks: 3 },
      { q: 'Explain why the tubes are kept in a water bath, and why the taps are left open for the first few minutes.', a: 'The water bath keeps the temperature constant. Temperature changes the rate of respiration, and a change in temperature also makes the air in the tube expand or contract, which would move the drop. The taps are left open while the tubes warm up or cool down to the temperature of the water, so the expanding or contracting air can move in or out without moving the drop.', marks: 3 },
      { q: 'State one safety precaution needed with soda lime and two ways of treating the animals humanely.', a: 'Soda lime is corrosive, so wear eye protection and gloves and do not touch it. The gauze keeps the animals away from the soda lime. Handle them gently, do not make them too hot (keep to 30 °C or below), keep them in the sealed tube for a short time only and return them to where they were found.', marks: 3 }
    ]);
  }
});
})();
