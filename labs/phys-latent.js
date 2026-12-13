(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-latent',
  title: 'Specific latent heat of fusion of ice',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Use an immersion heater and a control experiment to find the specific latent heat of fusion of ice.',
  theory: {
    o: 'The energy needed to melt ice is E = mL, where L is the specific latent heat of fusion. The control shows how much ice is melted by the surroundings, so the extra mass melted by the heater is used.',
    a: 'For the extra mass Δm melted by the heater, E = VIt = LΔm. A graph of Δm against E has gradient 1/L; the control corrects for heat transferred from the surroundings.'
  },
  apparatus: [
    'two identical funnels containing crushed melting ice',
    'two identical beakers on electronic balances',
    'immersion heater and 12 V d.c. supply',
    'joulemeter at O Level, or ammeter and voltmeter at A Level',
    'connecting leads and a timer'
  ],
  method: [
    'Put equal amounts of crushed melting ice into the two funnels. Place a beaker under each funnel and tare both balances.',
    'Switch on the heater. At O Level, note the joulemeter reading; at A Level, check the ammeter and voltmeter readings.',
    'Start the clock. Keep the heater switched on throughout the experiment.',
    'Pause at each whole minute and read both balances at the same time. Record all the readings.',
    'Take at least five readings, continuing for up to 10 minutes.',
    'Calculate the extra mass melted and plot it against the energy supplied. Draw a straight line through the origin.'
  ],
  safety: [
    'Keep water away from the electrical connections and switch off before adjusting the circuit.',
    'Use only the low-voltage supply and dry your hands before handling it.',
    'Take care with the immersion heater: it may remain hot after use.',
    'Read both balances at the same time and keep the two funnels in the same surroundings.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art;
    var LATENT = 334, VOLTAGE = 12, CURRENT = 0.75;
    var POWER = VOLTAGE * CURRENT, ROOM_MELT = 0.012;
    var elapsed = 0, energyTrue = 0, heatedTrue = 0, controlTrue = 0;
    var shownH = 0, shownC = 0, shownE = 0, shownV = 0, shownI = 0;
    var displayH = 0, displayC = 0;
    var started = false, lastRecord = -1, lastSample = -100;
    var powerPos = 0, switchMotion = 0, liquidMotion = 0;
    var draggingPower = false, powerHover = false;

    function tweenLiquids() {
      var fromH = displayH, fromC = displayC, id = ++liquidMotion;
      b.tween(220, function (k) {
        if (id !== liquidMotion) return;
        displayH = fromH + (shownH - fromH) * k;
        displayC = fromC + (shownC - fromC) * k;
      });
    }

    function sample() {
      shownH = elapsed > 0 ? Math.max(0, heatedTrue + b.noise(0.025)) : 0;
      shownC = elapsed > 0 ? Math.max(0, controlTrue + b.noise(0.025)) : 0;
      if (cHeat()) {
        shownV = VOLTAGE * (1 + b.noise(0.003));
        shownI = CURRENT * (1 + b.noise(0.004));
        shownE = energyTrue > 0 ? energyTrue * (1 + b.noise(0.004)) : 0;
      } else {
        shownV = 0;
        shownI = 0;
        shownE = 0;
      }
      lastSample = elapsed;
      tweenLiquids();
    }

    function tweenSwitch(target) {
      var from = powerPos, id = ++switchMotion;
      b.tween(180, function (k) {
        if (id !== switchMotion) return;
        powerPos = from + (target - from) * k;
      });
    }

    function reflectSupply(animated) {
      var on = cHeat();
      if (animated) tweenSwitch(on ? 1 : 0);
      else {
        switchMotion++;
        powerPos = on ? 1 : 0;
      }
      b.animate(on);
    }

    var cHeat = b.control({
      id: 'heater',
      label: 'Heater supply on',
      type: 'toggle',
      value: false,
      onChange: function () {
        sample();
        reflectSupply(true);
        if (!started) b.note(cHeat() ? 'The heater is on. Start the clock when you are ready.' : 'Switch on the heater before starting the clock.');
      }
    });

    b.stageSize(640, 450);

    function supplyBox() {
      return { x: b.level === 'a' ? 302 : 240, y: 36, w: 120, h: 46 };
    }

    function softShadow(g, cx, cy, rx, ry) {
      var shade = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      shade.addColorStop(0, 'rgba(0,0,0,.42)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.translate(cx, cy);
      g.scale(1, ry / rx);
      g.fillStyle = shade;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawBench(g) {
      var surface = g.createLinearGradient(0, 312, 0, 450);
      surface.addColorStop(0, '#26303a');
      surface.addColorStop(0.55, '#171e25');
      surface.addColorStop(1, '#10151b');
      g.fillStyle = surface;
      g.beginPath();
      g.moveTo(30, 316);
      g.lineTo(610, 316);
      g.lineTo(640, 365);
      g.lineTo(640, 450);
      g.lineTo(0, 450);
      g.lineTo(0, 365);
      g.closePath();
      g.fill();
      A.line(g, [[30, 316], [610, 316]], 'rgba(255,255,255,.16)', 1.2);
      var i;
      for (i = 0; i < 7; i++) {
        A.line(g, [[70 + i * 83, 318], [-35 + i * 113, 450]], 'rgba(255,255,255,.025)', 1);
      }
      A.line(g, [[0, 386], [640, 386]], 'rgba(255,255,255,.035)', 1);
    }

    function funnel(g, cx, heated, t) {
      var glass = g.createLinearGradient(cx - 72, 0, cx + 72, 0);
      glass.addColorStop(0, 'rgba(170,215,240,.10)');
      glass.addColorStop(0.28, 'rgba(235,250,255,.24)');
      glass.addColorStop(0.55, 'rgba(180,220,240,.07)');
      glass.addColorStop(1, 'rgba(170,215,240,.18)');
      g.fillStyle = glass;
      g.beginPath();
      g.moveTo(cx - 72, 126);
      g.lineTo(cx + 72, 126);
      g.lineTo(cx + 19, 207);
      g.lineTo(cx + 8, 217);
      g.lineTo(cx + 8, 245);
      g.lineTo(cx - 8, 245);
      g.lineTo(cx - 8, 217);
      g.lineTo(cx - 19, 207);
      g.closePath();
      g.fill();

      var ice = g.createLinearGradient(0, 133, 0, 216);
      ice.addColorStop(0, 'rgba(242,252,255,.88)');
      ice.addColorStop(0.6, 'rgba(205,232,244,.72)');
      ice.addColorStop(1, 'rgba(150,195,220,.52)');
      g.fillStyle = ice;
      g.beginPath();
      g.moveTo(cx - 67, 133);
      g.lineTo(cx + 67, 133);
      g.lineTo(cx + 17, 205);
      g.lineTo(cx + 7, 216);
      g.lineTo(cx - 7, 216);
      g.lineTo(cx - 17, 205);
      g.closePath();
      g.fill();

      A.line(g, [[cx - 72, 126], [cx + 72, 126], [cx + 19, 207], [cx + 8, 217], [cx + 8, 245]], C.glass, 2);
      A.line(g, [[cx - 72, 126], [cx - 19, 207], [cx - 8, 217], [cx - 8, 245]], C.glass, 2);
      A.line(g, [[cx - 61, 134], [cx - 23, 195]], 'rgba(255,255,255,.45)', 2.2);
      A.line(g, [[cx + 57, 139], [cx + 25, 190]], 'rgba(255,255,255,.18)', 1.2);
      A.label(g, 'crushed melting ice', cx, 116, { align: 'center', size: 11, color: C.ink });

      var i, ix, iy;
      for (i = 0; i < 9; i++) {
        ix = cx - 49 + (i * 23) % 100;
        iy = 143 + (i * 17) % 43;
        A.line(g, [[ix - 5, iy + 3], [ix, iy - 3], [ix + 5, iy + 3]], 'rgba(255,255,255,.65)', 1);
      }

      if (heated) {
        A.spring(g, cx, 143, 207, 6, 13);
        if (cHeat()) {
          g.save();
          g.shadowColor = C.gold;
          g.shadowBlur = 11 + 5 * Math.sin(t * 4);
          A.spring(g, cx, 143, 207, 6, 13);
          g.restore();
          A.circle(g, cx, 202, 3.5, 'rgba(240,180,41,.55)');
        }
        A.leader(g, 'immersion heater', 239, 174, cx + 10, 174, { size: 11, color: C.gold });
      }

      if (clock && clock.running()) A.drop(g, cx, 250 + ((t * 2) % 1) * 10, C.water);
    }

    function liquidSurface(g, cx, mass) {
      var level = Math.min(0.82, mass / 35);
      if (level <= 0.005) return;
      var y = 340 - 69 * level;
      var water = g.createLinearGradient(0, y - 4, 0, y + 5);
      water.addColorStop(0, 'rgba(190,225,255,.72)');
      water.addColorStop(1, 'rgba(70,145,225,.32)');
      g.fillStyle = water;
      g.strokeStyle = 'rgba(205,235,255,.72)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(cx, y, 48, 4.5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      A.line(g, [[cx - 40, y - 1], [cx + 24, y - 1]], 'rgba(255,255,255,.34)', 1);
    }

    function drawSupply(g) {
      var s = supplyBox();
      if (powerHover || draggingPower) {
        A.rect(g, s.x - 5, s.y - 5, s.w + 10, s.h + 10, null, C.gold, 10);
      }
      A.block(g, s.x, s.y, s.w, s.h, C.dark);
      var sheen = g.createLinearGradient(0, s.y, 0, s.y + s.h);
      sheen.addColorStop(0, 'rgba(255,255,255,.14)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,.025)');
      sheen.addColorStop(1, 'rgba(0,0,0,.18)');
      A.rect(g, s.x + 1, s.y + 1, s.w - 2, s.h - 2, sheen, null, 4);
      A.circle(g, s.x + 13, s.y + 12, 3.5, cHeat() ? C.gold : C.dark, C.rim);
      A.line(g, [[s.x + 20, 61], [s.x + 100, 61]], powerHover || draggingPower ? C.gold : C.metal, 4);
      var knobX = s.x + 20 + 80 * powerPos;
      var knob = g.createRadialGradient(knobX - 3, 55, 1, knobX, 60, 12);
      knob.addColorStop(0, '#f4f7fa');
      knob.addColorStop(0.45, cHeat() ? C.gold : '#b8c1ca');
      knob.addColorStop(1, '#4b5560');
      A.circle(g, knobX, 61, draggingPower ? 11 : 9.5, knob, powerHover ? C.gold : C.rim);
    }

    b.draw(function (g, t) {
      drawBench(g);
      A.label(g, 'Heater experiment', 145, 12, { align: 'center', bold: true, color: C.ink });
      A.label(g, 'Control: heater off', 455, 16, { align: 'center', bold: true, color: C.ink });

      if (b.level === 'a') {
        A.meter(g, 28, 36, { label: 'VOLTMETER', value: cHeat() ? shownV.toFixed(2) : '0.00', unit: 'V', w: 112 });
        A.meter(g, 154, 36, { label: 'AMMETER', value: cHeat() ? shownI.toFixed(2) : '0.00', unit: 'A', w: 112 });
      } else {
        A.meter(g, 28, 36, { label: 'JOULEMETER', value: shownE.toFixed(0), unit: 'J', w: 160 });
      }
      drawSupply(g);

      A.label(g, '12 V d.c. supply: ' + (cHeat() ? 'on' : 'off'), b.level === 'a' ? 362 : 300, 27, { align: 'center', size: 11, color: cHeat() ? C.gold : C.dim });
      A.label(g, 'Same room temperature\nfor both funnels', 525, 43, { align: 'center', size: 11 });
      A.line(g, [[b.level === 'a' ? 342 : 280, 82], [b.level === 'a' ? 342 : 280, 101], [145, 101], [145, 143]], cHeat() ? C.gold : C.dim, 1.5);
      A.line(g, [[b.level === 'a' ? 382 : 320, 82], [b.level === 'a' ? 382 : 320, 106], [164, 106], [164, 151]], cHeat() ? C.gold : C.dim, 1.5);

      softShadow(g, 145, 350, 88, 12);
      softShadow(g, 455, 350, 88, 12);
      softShadow(g, 145, 417, 82, 10);
      softShadow(g, 455, 417, 82, 10);

      funnel(g, 145, true, t);
      funnel(g, 455, false, t);
      A.leader(g, 'no heater', 520, 226, 465, 226, { size: 11, color: C.dim });

      A.beaker(g, 90, 265, 110, 75, { level: Math.min(0.82, displayH / 35), liquid: C.water });
      A.beaker(g, 400, 265, 110, 75, { level: Math.min(0.82, displayC / 35), liquid: C.water });
      liquidSurface(g, 145, displayH);
      liquidSurface(g, 455, displayC);
      A.line(g, [[96, 272], [96, 328]], 'rgba(255,255,255,.30)', 2);
      A.line(g, [[406, 272], [406, 328]], 'rgba(255,255,255,.30)', 2);
      A.label(g, 'water from heated ice', 145, 256, { align: 'center', size: 11 });
      A.label(g, 'water from control', 455, 256, { align: 'center', size: 11 });

      var pan = g.createLinearGradient(0, 348, 0, 355);
      pan.addColorStop(0, '#d5dde4');
      pan.addColorStop(0.45, '#8e9aa6');
      pan.addColorStop(1, '#4c5863');
      A.rect(g, 82, 348, 126, 7, pan, C.rim, 2);
      A.rect(g, 392, 348, 126, 7, pan, C.rim, 2);
      A.meter(g, 80, 365, { label: 'HEATED BEAKER', value: displayH.toFixed(2), unit: 'g', w: 130 });
      A.meter(g, 390, 365, { label: 'CONTROL BEAKER', value: displayC.toFixed(2), unit: 'g', w: 130 });
      A.line(g, [[88, 369], [202, 369]], 'rgba(255,255,255,.12)', 1);
      A.line(g, [[398, 369], [512, 369]], 'rgba(255,255,255,.12)', 1);
      A.label(g, 'tared electronic balance', 145, 429, { align: 'center', size: 11 });
      A.label(g, 'tared electronic balance', 455, 429, { align: 'center', size: 11 });
    });

    var clock = b.timer({
      label: 'Lab clock',
      speed: 20,
      max: 600,
      onTick: function (t) {
        elapsed = t;
        energyTrue = POWER * elapsed;
        controlTrue = ROOM_MELT * elapsed;
        heatedTrue = energyTrue / LATENT + controlTrue;
        if (elapsed - lastSample >= 10) sample();
        rec.disabled = !(elapsed >= 60 && (lastRecord < 0 || elapsed - lastRecord >= 55));
      },
      onEnd: function () {
        sample();
        go.textContent = 'Clock finished';
        go.disabled = true;
        rec.disabled = lastRecord >= 545;
        b.note('Ten minutes reached. Record the final readings if you have not already done so.', 'gold');
      }
    });

    var go = b.action('Start the clock', function (bt) {
      if (clock.running()) {
        clock.pause();
        bt.textContent = 'Restart the clock';
        b.note('Clock paused. Read both balances now, then record the readings.');
        return;
      }
      if (elapsed >= 600) return;
      if (!started) {
        if (!cHeat()) {
          b.note('Switch on the heater before starting the clock. The control heater remains off.', 'bad');
          return;
        }
        started = true;
        cHeat.disable(true);
      }
      clock.start();
      bt.textContent = 'Pause the clock';
      b.note('Pause at each whole minute, read both balances at the same time, then record the readings.');
    }, { gold: true, id: 'clock' });

    var rec = b.action('Record the readings', function () {
      var row;
      if (elapsed < 60) {
        b.note('Wait until at least one minute has passed before taking the first reading.', 'bad');
        return;
      }
      if (lastRecord >= 0 && elapsed - lastRecord < 55) {
        b.note('A reading has already been recorded at this time. Continue to the next minute.', 'bad');
        return;
      }
      sample();
      if (b.level === 'a') {
        row = { t: elapsed, V: shownV, I: shownI, mH: shownH, mC: shownC };
      } else {
        row = { t: elapsed, E: shownE, mH: shownH, mC: shownC };
      }
      if (b.record(row)) {
        lastRecord = elapsed;
        rec.disabled = true;
        if (Math.abs(elapsed % 60) > 1 && Math.abs(60 - elapsed % 60) > 1) {
          b.note('Recorded. For the best set of results, pause and record at whole-minute marks.', 'gold');
        } else {
          b.note('Reading recorded at ' + (elapsed / 60).toFixed(1) + ' minutes.', 'ok');
        }
      }
    }, { id: 'record' });
    rec.disabled = true;

    function setPowerFromX(x) {
      var s = supplyBox();
      powerPos = Math.max(0, Math.min(1, (x - s.x - 20) / 80));
      var on = powerPos >= 0.5;
      if (on !== cHeat()) {
        cHeat.set(on);
        sample();
        b.animate(on);
      }
    }

    b.onPointer(function (x, y, kind) {
      var s = supplyBox();
      var inside = x >= s.x - 10 && x <= s.x + s.w + 10 && y >= s.y - 12 && y <= s.y + s.h + 18;
      if (kind === 'move') {
        var hover = inside && !started;
        if (hover !== powerHover) {
          powerHover = hover;
          b.redraw();
        }
        return;
      }
      if (kind === 'down') {
        if (!inside) return;
        if (started) {
          b.note('The supply is locked on while the clock is running. Use Start again before changing it.', 'gold');
          return;
        }
        switchMotion++;
        draggingPower = true;
        powerHover = true;
        setPowerFromX(x);
        b.note('Drag the illuminated supply switch left for off or right for on.');
        return;
      }
      if (kind === 'drag' && draggingPower) {
        setPowerFromX(x);
        return;
      }
      if (kind === 'up' && draggingPower) {
        draggingPower = false;
        tweenSwitch(cHeat() ? 1 : 0);
        b.note(cHeat() ? 'Supply switched on. The immersion heater is glowing; start the clock when ready.' : 'Supply switched off. The control remains unchanged.', cHeat() ? 'ok' : 'gold');
      }
    });

    var columns = [{ id: 't', head: 'Time t / s', dp: 0 }];
    if (b.level === 'a') {
      columns.push({ id: 'V', head: 'p.d. V / V', dp: 2 });
      columns.push({ id: 'I', head: 'Current I / A', dp: 3 });
    } else {
      columns.push({ id: 'E', head: 'Energy supplied E / J', dp: 0 });
    }
    columns.push({ id: 'mH', head: 'Mass with heater / g', dp: 2 });
    columns.push({ id: 'mC', head: 'Mass of control / g', dp: 2 });
    if (b.level === 'a') {
      columns.push({ id: 'E', head: 'Energy E = VIt / J', dp: 0, calc: function (r) { return r.V * r.I * r.t; } });
    }
    columns.push({ id: 'extra', head: 'Extra mass melted Δm / g', dp: 2, calc: function (r) { return r.mH - r.mC; } });
    if (b.level === 'a') {
      columns.push({ id: 'Li', head: 'Individual L / J g⁻¹', dp: 0, calc: function (r) { return r.E / (r.mH - r.mC); } });
    }

    b.table({
      columns: columns,
      title: 'Melting ice results',
      empty: 'No readings yet. Switch on the heater, start the clock and record both balances at each whole minute.',
      max: 10
    });

    b.graph({
      title: 'Extra mass melted against energy supplied',
      x: 'E',
      y: 'extra',
      xLabel: 'energy supplied E / J',
      yLabel: 'extra mass melted Δm / g',
      fit: 'origin',
      zeroX: true,
      zeroY: true
    });

    b.conclusion(function (rows, fit) {
      if (rows.length < 5 || !fit || !(fit.m > 0)) {
        return '<span class="muted">Take at least five readings at different times. The best-fit line through the origin and your value of L then appear here.</span>';
      }
      var latent = 1 / fit.m;
      var difference = (latent - LATENT) / LATENT * 100;
      var rawPoints = rows.map(function (r) { return { x: r.E, y: r.mH }; });
      var rawFit = b.linfit(rawPoints, true);
      var rawLatent = rawFit && rawFit.m > 0 ? 1 / rawFit.m : NaN;
      var html = 'Gradient = <b>' + fit.m.toExponential(3) + ' g J⁻¹</b>, so L = 1 ÷ gradient = <b>' + latent.toFixed(0) + ' J g⁻¹</b>';
      if (b.level === 'a') html += ' = <b>' + (latent / 100).toFixed(2) + ' × 10⁵ J kg⁻¹</b>';
      html += '. This is ' + Math.abs(difference).toFixed(1) + '% ' + (difference >= 0 ? 'above' : 'below') + ' the accepted value of 334 J g⁻¹ (3.34 × 10⁵ J kg⁻¹).';
      if (isFinite(rawLatent)) {
        html += '<br>Using the heated-beaker mass without subtracting the control gives <b>' + rawLatent.toFixed(0) + ' J g⁻¹</b>. This is too low because the measured mass also includes ice melted by the surroundings.';
      }
      if (b.level === 'a') {
        var values = rows.filter(function (r) { return r.E > 0 && r.extra > 0; }).map(function (r) { return r.E / r.extra; });
        if (values.length >= 2) {
          var low = Math.min.apply(null, values), high = Math.max.apply(null, values);
          var halfRange = (high - low) / 2;
          html += '<br>Half the range of the individual L values is ±' + halfRange.toFixed(0) + ' J g⁻¹, about ' + (halfRange / latent * 100).toFixed(1) + '%. This is a rough estimate of the scatter, not a replacement for a worst-fit-line uncertainty.';
        }
      }
      return html;
    });

    b.work({ intro: 'Use your graph of extra mass melted against energy supplied. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'L', q: 'Specific latent heat of fusion of ice, from the gradient of your line', unit: 'J g⁻¹', dp: 0, tol: 0.05, need: 'Record readings at two or more times first.', answer: function () { var f = b.fit('E', 'extra', { origin: true }); return f && f.m > 0 ? 1 / f.m : null; }, how: 'E = LΔm, so Δm = E ÷ L. The gradient of Δm against E is 1 ÷ L, so L = 1 ÷ gradient.' },
      { id: 'E', q: 'Energy supplied by the heater for the last row of your table', unit: 'J', dp: 0, tol: 0.03, need: 'Record a reading first.', answer: function (rows) { var r = rows[rows.length - 1]; return r && isFinite(r.E) ? +r.E : null; }, how: 'E = VIt.' },
      { id: 'unc', q: 'Percentage uncertainty in the extra mass melted in that row, taking each balance reading as ±0.01 g', unit: '%', dp: 2, tol: 0.06, abs: 0.02, need: 'Record a reading first.', answer: function (rows) { var r = rows[rows.length - 1]; return r && r.extra > 0 ? 0.02 / r.extra * 100 : null; }, how: 'The extra mass is the difference of two readings, each ±0.01 g, so it is uncertain by ±0.02 g. Percentage = (0.02 ÷ Δm) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Ice is also melted by energy from the room.', ok: 1, why: 'The control funnel is there to allow for this.' },
        { t: 'Some energy from the heater warms the melted water and not the ice.', ok: 1, why: 'Less ice melts than the energy supplied would suggest.' },
        { t: 'The ice may not start at exactly 0 °C.', ok: 1, why: 'Energy is then needed to warm it before it melts.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Ice floats on water.', ok: 0, why: 'This has no effect on the result.' },
        { t: 'The balance reads to 0.01 g.', ok: 0, why: 'That precision is good and not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a control funnel with no heater and subtract its melted mass.', ok: 1, why: 'It allows for ice melted by the room.' },
        { t: 'Use crushed ice that has started to melt, so it is at 0 °C.', ok: 1, why: 'No energy is needed to warm the ice.' },
        { t: 'Insulate the funnel and make sure the heater is fully covered by ice.', ok: 1, why: 'More of the energy supplied melts ice.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a higher room temperature.', ok: 0, why: 'More ice would be melted by the room, making the correction larger.' },
        { t: 'Collect the water for a shorter time.', ok: 0, why: 'A smaller mass has a larger percentage uncertainty.' }
      ] }
    ] });
    b.questions(b.level === 'a' ? [
      {
        q: 'Derive the relationship between the gradient of the Δm against E graph and the specific latent heat.',
        a: 'E = LΔm, so Δm = (1/L)E. The gradient is therefore 1/L, with units g J⁻¹, and L = 1/gradient.',
        marks: 2
      },
      {
        q: 'Heat from the heater is lost to the funnel without melting ice. State and explain the effect on the calculated value of L.',
        a: 'Less extra ice is melted for the same electrical energy, so the gradient is too small. Since L = 1/gradient, the calculated L is too large. The control does not correct for this additional heat loss.',
        marks: 3
      },
      {
        q: 'How would you estimate the percentage uncertainty in L from the graph?',
        a: 'Draw the worst acceptable straight line through the origin and the scatter of the points. Find its gradient, calculate the percentage difference between the best and worst gradients, and use this as the percentage uncertainty in L.',
        marks: 3
      },
      {
        q: 'Why is a series of readings at increasing times better than one reading after a long time?',
        a: 'The series reduces the effect of random balance errors through fitting a line, shows whether the relationship remains linear, and allows anomalous readings to be identified.',
        marks: 2
      }
    ] : [
      {
        q: 'Why is a second funnel without a heater needed?',
        a: 'It shows how much ice is melted by heat from the surroundings. Subtracting its collected mass leaves the extra mass melted by the heater.',
        marks: 2
      },
      {
        q: 'What does the gradient of the extra-mass against energy graph represent?',
        a: 'The gradient is extra mass divided by energy, which equals 1/L. Therefore L = 1/gradient.',
        marks: 2
      },
      {
        q: 'Why is the calculated specific latent heat too small if the control mass is not subtracted?',
        a: 'The heated beaker contains water melted by the surroundings as well as by the heater. Dividing the electrical energy by this larger mass gives a value that is too small.',
        marks: 2
      },
      {
        q: 'State two precautions that improve the accuracy of this experiment.',
        a: 'Read both balances at the same time; tare the balances with the empty beakers; use identical funnels in the same surroundings; use crushed ice already at its melting point; take readings at regular times.',
        marks: 2
      }
    ]);

    b.onReset(function () {
      elapsed = 0;
      energyTrue = 0;
      heatedTrue = 0;
      controlTrue = 0;
      started = false;
      lastRecord = -1;
      lastSample = -100;
      draggingPower = false;
      powerHover = false;
      liquidMotion++;
      displayH = 0;
      displayC = 0;
      cHeat.set(false);
      cHeat.disable(false);
      reflectSupply(false);
      go.textContent = 'Start the clock';
      go.disabled = false;
      rec.disabled = true;
      sample();
      b.note('');
      b.redraw();
    });

    sample();
    reflectSupply(false);
  }
});
})();
