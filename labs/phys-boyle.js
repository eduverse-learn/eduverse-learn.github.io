(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-boyle',
  title: "Boyle's law",
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Investigate Boyle’s law for a fixed mass of trapped air and find the amount of air from a graph of pressure against reciprocal volume.',
  theory: 'For a fixed mass of gas at constant temperature, pV = constant. For an ideal gas, pV = nRT, so a graph of p against 1/V has gradient nRT; here the settled temperature is 298 K.',
  apparatus: [
    'sealed vertical tube containing air trapped above oil',
    'volume scale, readable to 0.5 cm³',
    'Bourdon pressure gauge, readable in kPa',
    'foot pump and flexible pressure hose',
    'magnified views of the pressure and volume scales'
  ],
  method: [
    'Use the pump-setting slider, or drag the foot-pump pedal on the stage, to choose a pressure after settling.',
    'Wait for the settling clock to reach 8 s. Compression initially warms the air, so the pressure is slightly high until thermal equilibrium is restored.',
    'Read the Bourdon gauge and the oil surface on the volume scale. Use the magnified views and select “I will read the scales myself” to enter both readings manually.',
    'Press “Record pressure and volume”. Repeat at this setting if you want to check repeatability.',
    'Take readings at at least six different pump settings, covering the range from 100 to 350 kPa.',
    'Calculate 1/V and pV. Plot p against V and then p against 1/V, drawing a straight line through the origin for the second graph.'
  ],
  safety: [
    'Wear eye protection when using apparatus under pressure and inspect the tube and hose before starting.',
    'Do not exceed the 350 kPa limit or attempt to dismantle a pressurised tube.',
    'Keep the tube securely clamped and release the pressure slowly after the experiment.',
    'Wait for the air to return to room temperature before each reading; otherwise Boyle’s law does not apply at a constant temperature.',
    'Read the oil surface at eye level to reduce parallax error.'
  ],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var K = 4000, TEMP = 298, R = 8.314, HEAT = 0.045;
    var SETTLE_TIME = 8, MIN_P = 100, MAX_P = 350;
    var target = MIN_P, settleElapsed = SETTLE_TIME;
    var pumpPos = 0, displayV = K / MIN_P;
    var shownP = MIN_P, shownV = K / MIN_P, holdReading = false;
    var dragging = false, pedalHover = false;
    var pumpMotion = 0, volumeMotion = 0;
    var cPressure, clock, pressureOut, volumeOut, temperatureOut, rec;

    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function currentPressure() { return target * (1 + HEAT * Math.exp(-settleElapsed / 1.35)); }
    function currentTemperature() { return TEMP + TEMP * HEAT * Math.exp(-settleElapsed / 1.35); }
    function visiblePressure() { return holdReading ? shownP : currentPressure(); }
    function visibleVolume() { return holdReading ? shownV : displayV; }

    function updateReadouts() {
      if (!pressureOut) return;
      pressureOut.set(visiblePressure().toFixed(1) + ' kPa');
      volumeOut.set(visibleVolume().toFixed(1) + ' cm³');
      temperatureOut.set((currentTemperature() > 200 ? currentTemperature() - 273 : currentTemperature()).toFixed(1) + ' °C' + (settleElapsed >= SETTLE_TIME ? ' · settled' : ' · settling'));
    }

    function movePump(animated) {
      var destination = (target - MIN_P) / (MAX_P - MIN_P);
      var from = pumpPos, id = ++pumpMotion;
      if (!animated) {
        pumpPos = destination;
        return;
      }
      b.tween(180, function (k) {
        if (id !== pumpMotion) return;
        pumpPos = from + (destination - from) * k;
      });
    }

    function moveVolume() {
      var from = displayV, destination = K / target, id = ++volumeMotion;
      b.tween(260, function (k) {
        if (id !== volumeMotion) return;
        displayV = from + (destination - from) * k;
      });
    }

    function setTarget(value, direct) {
      var v = clamp(Math.round(value / 5) * 5, MIN_P, MAX_P);
      var changed = v !== target;
      target = v;
      cPressure.set(v);
      movePump(!direct);
      if (!changed) {
        updateReadouts();
        return;
      }
      holdReading = false;
      moveVolume();
      settleElapsed = 0;
      clock.reset();
      clock.start();
      b.animate(true);
      b.note('Pump set to ' + v + ' kPa after settling. Wait for the clock to reach 8 s before reading the warm gas.', 'gold');
      updateReadouts();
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
      var surface = g.createLinearGradient(0, 350, 0, 470);
      surface.addColorStop(0, '#29333d');
      surface.addColorStop(0.5, '#192129');
      surface.addColorStop(1, '#10161c');
      g.fillStyle = surface;
      g.beginPath();
      g.moveTo(28, 366);
      g.lineTo(612, 366);
      g.lineTo(640, 402);
      g.lineTo(640, 470);
      g.lineTo(0, 470);
      g.lineTo(0, 402);
      g.closePath();
      g.fill();
      A.line(g, [[28, 366], [612, 366]], 'rgba(255,255,255,.17)', 1.2);
      var i;
      for (i = 0; i < 7; i++) {
        A.line(g, [[70 + i * 82, 368], [-28 + i * 112, 470]], 'rgba(255,255,255,.026)', 1);
      }
      A.line(g, [[0, 423], [640, 423]], 'rgba(255,255,255,.035)', 1);
    }

    function drawHoses(g) {
      var main = [[350, 390], [316, 390], [316, 366], [223, 366], [223, 348]];
      var gauge = [[316, 366], [316, 236], [385, 236], [385, 190]];
      A.line(g, main, '#080c10', 8);
      A.line(g, gauge, '#080c10', 8);
      A.line(g, main, '#66737e', 3.4);
      A.line(g, gauge, '#66737e', 3.4);
      A.line(g, [[351, 388], [317, 388], [317, 367], [224, 367]], 'rgba(255,255,255,.15)', 1);
      A.leader(g, 'flexible pressure hose', 272, 255, 316, 255, { size: 11, color: C.dim });
    }

    function drawTube(g) {
      var x = 145, y = 56, w = 78, bottom = 350;
      var surfaceY = bottom - displayV * 6;
      var cx = x + w / 2;
      softShadow(g, cx, 365, 74, 12);
      A.stand(g, 123, 68, 296, 112, 42);

      var air = g.createLinearGradient(0, y, 0, surfaceY);
      air.addColorStop(0, 'rgba(170,215,240,.055)');
      air.addColorStop(1, 'rgba(110,175,210,.14)');
      A.rect(g, x + 3, y + 3, w - 6, Math.max(0, surfaceY - y - 3), air, null, 13);

      var oil = g.createLinearGradient(x, 0, x + w, 0);
      oil.addColorStop(0, 'rgba(119,72,20,.78)');
      oil.addColorStop(0.3, 'rgba(224,163,62,.78)');
      oil.addColorStop(0.58, 'rgba(184,117,34,.72)');
      oil.addColorStop(1, 'rgba(91,54,18,.82)');
      g.fillStyle = oil;
      g.beginPath();
      g.moveTo(x + 3, surfaceY);
      g.lineTo(x + 3, bottom - 16);
      g.quadraticCurveTo(x + 3, bottom - 3, x + 16, bottom - 3);
      g.lineTo(x + w - 16, bottom - 3);
      g.quadraticCurveTo(x + w - 3, bottom - 3, x + w - 3, bottom - 16);
      g.lineTo(x + w - 3, surfaceY);
      g.closePath();
      g.fill();

      var sheen = g.createLinearGradient(0, surfaceY - 4, 0, surfaceY + 5);
      sheen.addColorStop(0, 'rgba(255,224,146,.86)');
      sheen.addColorStop(1, 'rgba(157,91,22,.48)');
      g.fillStyle = sheen;
      g.strokeStyle = 'rgba(255,223,150,.72)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(cx, surfaceY, w / 2 - 3, 4.2, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      A.line(g, [[x + 10, surfaceY - 1], [x + w - 18, surfaceY - 1]], 'rgba(255,255,255,.42)', 1);

      var glass = g.createLinearGradient(x, 0, x + w, 0);
      glass.addColorStop(0, 'rgba(170,215,240,.16)');
      glass.addColorStop(0.18, 'rgba(245,252,255,.26)');
      glass.addColorStop(0.38, 'rgba(200,230,250,.035)');
      glass.addColorStop(0.82, 'rgba(180,220,245,.07)');
      glass.addColorStop(1, 'rgba(190,225,250,.19)');
      A.rect(g, x, y, w, bottom - y, glass, C.glass, 18);
      A.line(g, [[x + 10, y + 22], [x + 10, bottom - 28]], 'rgba(255,255,255,.43)', 2.2);
      A.line(g, [[x + 17, y + 14], [x + 17, bottom - 48]], 'rgba(255,255,255,.15)', 1);

      var cap = g.createLinearGradient(0, y - 9, 0, y + 5);
      cap.addColorStop(0, '#e0e6eb');
      cap.addColorStop(0.42, '#8996a1');
      cap.addColorStop(1, '#46515b');
      A.rect(g, x - 5, y - 9, w + 10, 13, cap, C.rim, 4);
      A.label(g, 'sealed tube of trapped air', cx, 27, { align: 'center', size: 11, bold: true, color: C.ink });
      A.leader(g, 'oil', 91, 316, x + 4, Math.min(bottom - 12, surfaceY + 25), { size: 11, color: C.gold });

      var v, ty, major;
      for (v = 0; v <= 45; v += 1) {
        ty = bottom - v * 6;
        major = v % 5 === 0;
        A.line(g, [[x + w + 4, ty], [x + w + (major ? 17 : 10), ty]], major ? C.ink : C.dim, major ? 1.2 : 0.8);
        if (major) A.label(g, String(v), x + w + 23, ty, { size: 9, color: C.dim });
      }
      A.label(g, 'V / cm³', x + w + 29, 57, { align: 'center', size: 11, color: C.ink });
      A.zoom(g, 18, 100, {
        value: visibleVolume(), minor: 0.5, major: 5, unit: 'cm³',
        title: 'Volume scale', w: 92, h: 170, meniscus: true, color: C.gold
      });
    }

    function drawGauge(g) {
      var cx = 385, cy = 128, r = 62;
      var value = clamp(visiblePressure(), 0, 400);
      var metal = g.createRadialGradient(cx - 19, cy - 24, 4, cx, cy, r + 8);
      metal.addColorStop(0, '#f1f5f7');
      metal.addColorStop(0.38, '#a8b3bd');
      metal.addColorStop(0.72, '#56626d');
      metal.addColorStop(1, '#252e36');
      A.circle(g, cx, cy, r + 7, metal, 'rgba(255,255,255,.28)');
      var face = g.createRadialGradient(cx - 17, cy - 20, 3, cx, cy, r);
      face.addColorStop(0, '#fbfcf8');
      face.addColorStop(0.72, '#dce2df');
      face.addColorStop(1, '#aeb8b7');
      A.circle(g, cx, cy, r - 2, face, '#4d585e');

      var p, angle, major, inner;
      for (p = 0; p <= 400; p += 20) {
        angle = (135 + 270 * p / 400) * Math.PI / 180;
        major = p % 100 === 0;
        inner = r - (major ? 15 : 10);
        A.line(g, [
          [cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner],
          [cx + Math.cos(angle) * (r - 5), cy + Math.sin(angle) * (r - 5)]
        ], '#253039', major ? 1.8 : 1);
        if (major) {
          A.label(g, String(p), cx + Math.cos(angle) * 35, cy + Math.sin(angle) * 35, {
            align: 'center', size: 9, color: '#263139'
          });
        }
      }
      A.label(g, 'kPa', cx, cy + 26, { align: 'center', size: 10, color: '#354047', bold: true });
      angle = (135 + 270 * value / 400) * Math.PI / 180;
      A.line(g, [[cx - Math.cos(angle) * 8, cy - Math.sin(angle) * 8], [cx + Math.cos(angle) * 43, cy + Math.sin(angle) * 43]], '#ba3b37', 2.6);
      A.circle(g, cx, cy, 5.5, '#3d474e', '#e2e7e8');
      A.circle(g, cx - 1.5, cy - 1.5, 1.6, 'rgba(255,255,255,.65)');
      A.line(g, [[cx - 35, cy - 43], [cx - 12, cy - 54]], 'rgba(255,255,255,.48)', 2);
      A.label(g, 'Bourdon pressure gauge', cx, 43, { align: 'center', size: 11, bold: true, color: C.ink });

      var support = g.createLinearGradient(cx - 5, 0, cx + 5, 0);
      support.addColorStop(0, '#4d5963');
      support.addColorStop(0.45, '#c4cdd4');
      support.addColorStop(1, '#46515a');
      A.rect(g, cx - 5, 190, 10, 158, support, C.rim, 2);
      A.rect(g, cx - 39, 346, 78, 10, support, C.rim, 3);
      A.zoom(g, 510, 72, {
        value: value, minor: 5, major: 25, unit: 'kPa',
        title: 'Gauge scale', w: 104, h: 168, color: C.teal
      });
    }

    function drawPump(g) {
      var x = 350, w = 140, baseY = 410;
      var plateY = 316 + 54 * pumpPos;
      var i, y;
      softShadow(g, 420, 418, 91, 12);
      if (pedalHover || dragging) A.rect(g, x - 7, plateY - 11, w + 14, 32, null, C.gold, 7);

      var bellows = g.createLinearGradient(x, 0, x + w, 0);
      bellows.addColorStop(0, '#141b22');
      bellows.addColorStop(0.45, '#46535f');
      bellows.addColorStop(0.7, '#252f38');
      bellows.addColorStop(1, '#11171d');
      A.rect(g, x + 19, plateY + 12, w - 38, Math.max(4, baseY - plateY - 22), bellows, C.rim, 3);
      for (i = 1; i <= 4; i++) {
        y = plateY + 12 + (baseY - plateY - 22) * i / 5;
        A.line(g, [[x + 21, y], [x + w - 21, y]], 'rgba(255,255,255,.17)', 1.2);
        A.line(g, [[x + 24, y + 3], [x + w - 24, y + 3]], 'rgba(0,0,0,.34)', 1.2);
      }

      var pedal = g.createLinearGradient(0, plateY - 5, 0, plateY + 16);
      pedal.addColorStop(0, '#eef2f4');
      pedal.addColorStop(0.3, '#aeb8c1');
      pedal.addColorStop(0.64, '#65717b');
      pedal.addColorStop(1, '#333e47');
      A.rect(g, x, plateY, w, 16, pedal, pedalHover || dragging ? C.gold : C.rim, 5);
      A.rect(g, x + 8, plateY - 5, w - 16, 8, '#20282f', 'rgba(255,255,255,.16)', 3);
      for (i = 0; i < 8; i++) A.line(g, [[x + 18 + i * 15, plateY - 3], [x + 25 + i * 15, plateY - 3]], 'rgba(255,255,255,.15)', 1);
      A.rect(g, x - 8, baseY - 10, w + 16, 16, pedal, C.rim, 5);
      A.label(g, 'foot pump', 420, 438, { align: 'center', size: 11, bold: true, color: C.ink });
      A.label(g, dragging ? 'release to set the pump' : 'drag the pedal vertically', 420, 291, {
        align: 'center', size: 11, color: pedalHover || dragging ? C.gold : C.dim
      });
      A.arrow(g, 505, 318, 505, 369, C.faint, 1.2);
    }

    b.stageSize(640, 470);
    b.draw(function (g) {
      drawBench(g);
      drawHoses(g);
      drawTube(g);
      drawGauge(g);
      drawPump(g);
      A.label(g,
        settleElapsed >= SETTLE_TIME ? 'Thermal equilibrium restored' : 'Warm air is cooling: pressure is falling',
        24, 450,
        { size: 11, color: settleElapsed >= SETTLE_TIME ? C.ok : C.gold }
      );
    });

    cPressure = b.control({
      id: 'pump-pressure',
      label: 'Pump setting (pressure after settling)',
      type: 'range', min: MIN_P, max: MAX_P, step: 5, value: MIN_P, unit: 'kPa', dp: 0,
      onChange: function (v) { setTarget(v, false); }
    });

    clock = b.timer({
      label: 'Settling clock', speed: 1, max: SETTLE_TIME,
      onTick: function (t) {
        settleElapsed = t;
        updateReadouts();
      },
      onEnd: function () {
        settleElapsed = SETTLE_TIME;
        b.animate(false);
        b.note('The air has returned to 25.0 °C. Read both scales now, then record the readings.', 'ok');
        updateReadouts();
      }
    });

    pressureOut = b.readout('Pressure gauge');
    volumeOut = b.readout('Trapped-air volume');
    temperatureOut = b.readout('Air temperature');

    b.action('Release pressure', function () {
      setTarget(MIN_P, false);
    }, { id: 'release' });

    rec = b.action('Record pressure and volume', function () {
      shownP = Math.max(0, currentPressure() * (1 + b.noise(0.004)));
      shownV = Math.max(1, K / target + b.noise(0.12));
      holdReading = true;
      updateReadouts();
      var warm = settleElapsed < SETTLE_TIME - 0.01;
      var added = b.record({ p: shownP, V: shownV, warm: warm ? 1 : 0 });
      if (!added) return;
      if (warm) {
        b.note('Recorded before thermal settling. This pressure is slightly high, so this row will tend to give a larger pV.', 'bad');
      } else {
        b.note('Settled readings recorded. Change the pump setting and wait again before the next row.', 'ok');
      }
    }, { gold: true, id: 'record' });

    function setFromPedal(y) {
      var fraction = clamp((y - 316) / 54, 0, 1);
      pumpPos = fraction;
      setTarget(MIN_P + fraction * (MAX_P - MIN_P), true);
    }

    function insidePedal(x, y) {
      var plateY = 316 + 54 * pumpPos;
      return x >= 333 && x <= 510 && y >= plateY - 30 && y <= plateY + 38;
    }

    b.onPointer(function (x, y, kind) {
      if (kind === 'move') {
        var hover = insidePedal(x, y);
        if (hover !== pedalHover) {
          pedalHover = hover;
          b.redraw();
        }
        return;
      }
      if (kind === 'down') {
        if (!insidePedal(x, y)) return;
        dragging = true;
        pedalHover = true;
        pumpMotion++;
        setFromPedal(y);
        return;
      }
      if (kind === 'drag' && dragging) {
        setFromPedal(y);
        return;
      }
      if (kind === 'up' && dragging) {
        dragging = false;
        setFromPedal(y);
        b.note('Pedal and pump-setting slider are both at ' + target + ' kPa. Wait for thermal settling before recording.', 'gold');
      }
    });

    b.table({
      columns: [
        { id: 'p', head: 'Pressure p / kPa', dp: 1, read: { tol: 3, hint: 'Use the magnified gauge scale and read the pointer to the nearest 5 kPa.' } },
        { id: 'V', head: 'Volume V / cm³', dp: 1, read: { tol: 0.5, hint: 'Read the oil surface to the nearest 0.5 cm³; the numbers increase upwards.' } },
        { id: 'invV', head: '1/V / cm⁻³', dp: 4, calc: function (r) { return 1 / r.V; } },
        { id: 'pV', head: 'pV / kPa cm³', dp: 1, calc: function (r) { return r.p * r.V; } }
      ],
      title: 'Trapped-air results',
      empty: 'No readings yet. Choose a pump setting, wait for thermal settling, read both scales and record a row.',
      max: 16
    });

    b.graph({
      title: 'Pressure against volume',
      x: 'V', y: 'p', xLabel: 'volume V / cm³', yLabel: 'pressure p / kPa',
      fit: 'smooth', zeroX: false, zeroY: false
    });
    b.graph({
      title: 'Pressure against reciprocal volume',
      x: 'invV', y: 'p', xLabel: 'reciprocal volume 1/V / cm⁻³', yLabel: 'pressure p / kPa',
      fit: 'origin', zeroX: true, zeroY: true
    });

    b.conclusion(function (rows, fits) {
      if (rows.length < 5) {
        return '<span class="muted">Take at least five settled readings at different pressures. Your mean pV, spread and amount of air will appear here.</span>';
      }
      var values = rows.map(function (r) { return r.pV; }).filter(function (v) { return isFinite(v) && v > 0; });
      var fit = fits && fits[1];
      if (values.length < 5 || !fit || !(fit.m > 0)) {
        return '<span class="muted">Use at least five valid rows at different volumes so that the origin graph has a best-fit line.</span>';
      }
      var sum = 0, low = Infinity, high = -Infinity, warm = 0, i;
      for (i = 0; i < values.length; i++) {
        sum += values[i];
        low = Math.min(low, values[i]);
        high = Math.max(high, values[i]);
      }
      rows.forEach(function (r) { if (r.warm) warm++; });
      var mean = sum / values.length;
      var halfRange = (high - low) / 2;
      var spread = halfRange / mean * 100;
      var n = fit.m * 0.001 / (R * TEMP);
      var acceptedN = K * 0.001 / (R * TEMP);
      var meanDifference = (mean - K) / K * 100;
      var nDifference = (n - acceptedN) / acceptedN * 100;
      var html = 'Mean pV = <b>' + mean.toFixed(1) + ' kPa cm³</b>; accepted value = ' + K.toFixed(0) + ' kPa cm³. ';
      html += 'Your mean is ' + Math.abs(meanDifference).toFixed(1) + '% ' + (meanDifference >= 0 ? 'above' : 'below') + ' the accepted value.';
      html += '<br>Half the range of pV is ±' + halfRange.toFixed(1) + ' kPa cm³, or <b>' + spread.toFixed(1) + '%</b> of the mean. This describes the spread of your readings.';
      html += '<br>Gradient of p against 1/V = <b>' + fit.m.toFixed(0) + ' kPa cm³</b>. Since gradient = nRT, n = gradient × 10⁻³ ÷ (8.314 × 298) = <b>' + n.toExponential(3) + ' mol</b>.';
      html += ' The accepted amount is ' + acceptedN.toExponential(3) + ' mol; your result differs by <b>' + Math.abs(nDifference).toFixed(1) + '%</b>.';
      if (warm) html += '<br><span class="bad">' + warm + ' row' + (warm === 1 ? ' was' : 's were') + ' recorded before settling. Warm air has a higher pressure at the same volume, which increases pV and the calculated n.</span>';
      return html;
    });

    b.work({ intro: 'Use your graph of p against 1/V. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your p against 1/V line', unit: 'kPa cm³', dp: 0, tol: 0.05, need: 'Record readings at two or more pressures first.', answer: function () { var f = b.fit('invV', 'p', { origin: true }); return f && f.m > 0 ? f.m : null; }, how: 'The line passes through the origin: gradient = p ÷ (1/V) = pV, from a point far along the line.' },
      { id: 'pV', q: 'Mean value of pV from your table', unit: 'kPa cm³', dp: 0, tol: 0.03, need: 'Record a reading first.', answer: function (rows) { var s = 0, n = 0; rows.forEach(function (r) { if (isFinite(r.pV)) { s += r.pV; n++; } }); return n ? s / n : null; }, how: 'Add the values in the pV column and divide by the number of readings.' },
      { id: 'unc', q: 'Percentage uncertainty in the smallest volume in your table, taking the uncertainty in V as ±0.5 cm³', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a reading first.', answer: function (rows) { var lo = null; rows.forEach(function (r) { if (r.V > 0 && (lo == null || r.V < lo)) lo = +r.V; }); return lo ? 0.5 / lo * 100 : null; }, how: 'Percentage uncertainty = (0.5 ÷ V) × 100. It is largest for the smallest volume.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Compressing the air warms it, so the temperature is not constant.', ok: 1, why: 'Boyle’s law only holds at constant temperature.' },
        { t: 'The pressure gauge is read to the nearest 5 kPa.', ok: 1, why: 'This is a large percentage of the smaller pressures.' },
        { t: 'Air in the tube to the gauge is not included in the volume read.', ok: 1, why: 'The true volume of gas is a little larger than the scale shows.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Air is a mixture of gases.', ok: 0, why: 'A mixture of gases still obeys Boyle’s law.' },
        { t: 'Oil is used to trap the air.', ok: 0, why: 'The oil lets the volume be read and keeps the air dry.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Wait after each change for the air to return to room temperature.', ok: 1, why: 'The temperature is then the same for every reading.' },
        { t: 'Change the pressure slowly.', ok: 1, why: 'The air has time to exchange energy with the surroundings.' },
        { t: 'Use a pressure sensor and data logger.', ok: 1, why: 'The pressure is read more precisely.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Take the readings as quickly as possible.', ok: 0, why: 'The air has no time to return to room temperature.' },
        { t: 'Heat the tube to make the changes larger.', ok: 0, why: 'The temperature must be kept constant.' }
      ] }
    ] });
    b.questions([
      {
        q: 'Why must the apparatus be left for a short time after the air is compressed?',
        a: 'Compression raises the temperature of the air. At constant volume the pressure falls as the air loses heat to the surroundings and returns to room temperature; readings must be taken at this steady temperature.',
        marks: 2
      },
      {
        q: 'Show how the gradient of a graph of p against 1/V can be used to find the amount of gas in moles.',
        a: 'For an ideal gas, p = nRT(1/V), so the gradient is nRT. Therefore n = gradient/(RT). With p in kPa and V in cm³, multiply the gradient by 10⁻³ to convert kPa cm³ to J before dividing by RT.',
        marks: 3
      },
      {
        q: 'The origin is used when fitting the second graph. What assumption justifies this, and what would a non-zero intercept suggest?',
        a: 'For a fixed mass of ideal gas at constant temperature, p is directly proportional to 1/V, so p = 0 when 1/V = 0. A systematic non-zero intercept could indicate a zero error, an additional unmeasured volume, or another systematic fault.',
        marks: 3
      },
      {
        q: 'Why is a straight-line graph of p against 1/V usually more useful than the curve of p against V?',
        a: 'A straight line through the origin tests direct proportionality clearly and its gradient gives nRT. Random errors are easier to see from deviations from a straight line than from deviations from a curve.',
        marks: 2
      }
    ]);

    b.onReset(function () {
      target = MIN_P;
      settleElapsed = SETTLE_TIME;
      dragging = false;
      pedalHover = false;
      holdReading = false;
      pumpMotion++;
      volumeMotion++;
      pumpPos = 0;
      displayV = K / MIN_P;
      shownP = MIN_P;
      shownV = K / MIN_P;
      clock.reset();
      cPressure.set(MIN_P);
      rec.disabled = false;
      b.animate(false);
      b.note('');
      updateReadouts();
      b.redraw();
    });

    updateReadouts();
  }
});
})();
