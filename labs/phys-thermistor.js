(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-thermistor',
  title: 'Thermistor, LDR and potential divider',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Calibrate an NTC thermistor, investigate an LDR and use a sensor in a potential divider to switch a device.',
  theory: 'For an NTC thermistor, R = R25 exp[B(1/T − 1/298)], so ln R against 1/T has gradient B. In a potential divider with sensor resistance Rs and fixed resistance Rf, the p.d. across either component is proportional to its resistance.',
  apparatus: ['NTC thermistor, ohmmeter, thermometer and water bath', 'hot plate and lab clock', 'light-dependent resistor, lamp and lux meter', '6 V d.c. supply, fixed resistors and output device', 'connecting leads'],
  method: [
    'Choose Thermistor. Drag the hot-plate knob or use its slider to choose a target temperature, then switch on the hot plate.',
    'Pause at a steady temperature, read the thermometer and ohmmeter, and record the row. Repeat at at least six temperatures from 0 to 90 °C.',
    'Choose LDR. Drag the lamp or use the light-level slider. Record the light intensity and resistance at at least five light levels.',
    'Choose Potential divider. Select the sensor, output component, fixed resistor, threshold and device. Record the output and switching state.',
    'Plot resistance against temperature and light intensity. Plot ln R against 1/T for the thermistor and use its gradient to find B.'
  ],
  safety: ['Take care with hot water and the hot plate; allow both to cool before handling.', 'Keep water away from electrical connections and dry your hands.', 'Do not look directly into a bright lamp for a prolonged period.', 'Wait for a steady thermometer reading before recording resistance.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var BETA = 3700, R25 = 10000, elapsed = 0;
    var part = 'thermistor', temp = 20, target = 60, light = 35;
    var sensor = 'thermistor', output = 'sensor', fixed = 10000, threshold = 3, device = 'heater';
    var heating = false, dragging = false, hover = false;
    var cPart, cTarget, cHeat, cLight, cSensor, cOutput, cFixed, cThreshold, cDevice;
    var clock, heatBtn, resistanceOut, conditionOut, dividerOut;

    function resistanceThermistor(tc) { return R25 * Math.exp(BETA * (1 / (tc + 273.15) - 1 / 298)); }
    function lux() { return 0.5 + 5000 * Math.pow(light / 100, 2); }
    function resistanceLdr(lx) { return 400 + 1000000 / (1 + lx / 1.5); }
    function sensorResistance() { return sensor === 'thermistor' ? resistanceThermistor(temp) : resistanceLdr(lux()); }
    function outputVoltage() {
      var rs = sensorResistance();
      return output === 'sensor' ? 6 * rs / (rs + fixed) : 6 * fixed / (rs + fixed);
    }
    function switchedOn() { return outputVoltage() >= threshold; }
    function hide(get, yes) { if (get && get.el && get.el.parentNode) get.el.parentNode.hidden = yes; }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    function updateReadouts() {
      if (!resistanceOut) return;
      if (part === 'divider') {
        resistanceOut.set(Math.round(sensorResistance()) + ' Ω');
        conditionOut.set(outputVoltage().toFixed(2) + ' V output');
        dividerOut.set(device + ' ' + (switchedOn() ? 'ON' : 'OFF'));
      } else if (part === 'thermistor') {
        resistanceOut.set(Math.round(resistanceThermistor(temp)) + ' Ω');
        conditionOut.set(temp.toFixed(1) + ' °C');
        dividerOut.set('ln R = ' + Math.log(resistanceThermistor(temp)).toFixed(3));
      } else {
        resistanceOut.set(Math.round(resistanceLdr(lux())) + ' Ω');
        conditionOut.set(lux().toFixed(0) + ' lx');
        dividerOut.set(light.toFixed(0) + '% light');
      }
    }

    function updateVisibility() {
      var dividerSensor = part === 'divider' ? sensor : part;
      hide(cTarget, dividerSensor !== 'thermistor');
      hide(cHeat, dividerSensor !== 'thermistor');
      hide(cLight, dividerSensor !== 'ldr');
      hide(cSensor, part !== 'divider');
      hide(cOutput, part !== 'divider');
      hide(cFixed, part !== 'divider');
      hide(cThreshold, part !== 'divider');
      hide(cDevice, part !== 'divider');
      if (heatBtn) heatBtn.hidden = dividerSensor !== 'thermistor';
      updateReadouts();
    }

    function setTarget(v, direct) {
      target = clamp(Math.round(v), 0, 90);
      cTarget.set(target);
      if (!direct && target > temp && heating) clock.start();
      updateReadouts();
    }
    function setLight(v) {
      light = clamp(Math.round(v), 0, 100);
      cLight.set(light);
      updateReadouts();
    }
    function setThreshold(v) {
      threshold = clamp(Math.round(v * 10) / 10, 0.5, 5.5);
      cThreshold.set(threshold);
      updateReadouts();
    }

    function softShadow(g, cx, cy, rx, ry) {
      var shade = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      shade.addColorStop(0, 'rgba(0,0,0,.42)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = shade;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var grad = g.createLinearGradient(0, 315, 0, 450);
      grad.addColorStop(0, '#27313a'); grad.addColorStop(1, '#10161c');
      g.fillStyle = grad; g.beginPath(); g.moveTo(25, 320); g.lineTo(615, 320);
      g.lineTo(640, 355); g.lineTo(640, 450); g.lineTo(0, 450); g.lineTo(0, 355); g.closePath(); g.fill();
      A.line(g, [[25, 320], [615, 320]], 'rgba(255,255,255,.16)', 1.2);
      var i; for (i = 0; i < 7; i++) A.line(g, [[60 + i * 85, 322], [-30 + i * 115, 450]], 'rgba(255,255,255,.025)', 1);
    }
    function metalGradient(g, y0, y1) {
      var m = g.createLinearGradient(0, y0, 0, y1);
      m.addColorStop(0, '#e4eaee'); m.addColorStop(0.4, '#96a3ae'); m.addColorStop(1, '#3c4852');
      return m;
    }

    function drawThermistor(g, t) {
      softShadow(g, 270, 374, 150, 14);
      var plate = metalGradient(g, 335, 377);
      A.rect(g, 150, 337, 240, 38, plate, heating ? C.gold : C.rim, 8);
      A.rect(g, 169, 326, 202, 15, '#202830', C.rim, 5);
      if (heating) {
        g.save(); g.shadowColor = C.gold; g.shadowBlur = 10 + 4 * Math.sin(t * 4);
        A.line(g, [[190, 334], [350, 334]], C.gold, 3); g.restore();
      }
      A.label(g, 'hot plate', 270, 392, { align: 'center', size: 11, bold: true, color: C.ink });
      var knobX = 185 + 170 * target / 90;
      A.line(g, [[185, 358], [355, 358]], '#303a43', 7);
      A.circle(g, knobX, 358, hover || dragging ? 12 : 10, metalGradient(g, 345, 370), hover || dragging ? C.gold : C.rim);
      A.label(g, 'drag knob: ' + target + ' °C', 270, 414, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.dim });

      A.beaker(g, 177, 156, 186, 169, { level: 0.72, liquid: 'rgba(90,170,255,.27)' });
      var waterY = 207;
      g.fillStyle = 'rgba(160,210,255,.38)'; g.beginPath(); g.ellipse(270, waterY, 88, 5, 0, 0, Math.PI * 2); g.fill();
      A.line(g, [[184, 164], [184, 309]], 'rgba(255,255,255,.32)', 2);
      A.label(g, 'water bath', 270, 144, { align: 'center', size: 11, color: C.ink });
      A.thermometer(g, 319, 93, 190, { min: 0, max: 100, t: temp });
      A.label(g, 'thermometer', 337, 103, { size: 11, color: C.dim });
      A.line(g, [[228, 127], [228, 254]], C.metal, 3);
      A.circle(g, 228, 258, 9, '#303942', C.gold);
      A.line(g, [[228, 127], [228, 110], [432, 110], [432, 82]], C.dim, 1.5);
      A.label(g, 'NTC thermistor', 207, 281, { align: 'center', size: 11, color: C.gold });
      A.meter(g, 430, 38, { label: 'OHMMETER', value: Math.round(resistanceThermistor(temp)), unit: 'Ω', w: 160 });
      A.label(g, 'Temperature: ' + temp.toFixed(1) + ' °C', 477, 103, { align: 'center', size: 11, color: C.teal });
    }

    function drawLdr(g) {
      var lampX = 400 - 270 * light / 100;
      softShadow(g, 478, 353, 75, 11); softShadow(g, lampX, 353, 62, 10);
      A.rect(g, 448, 253, 65, 74, '#1d252d', C.rim, 6);
      A.circle(g, 480, 287, 17, '#27353a', C.gold);
      var i; for (i = 0; i < 5; i++) A.line(g, [[468 + i * 6, 276], [468 + i * 6, 298]], C.gold, 1.4);
      A.label(g, 'LDR', 480, 345, { align: 'center', size: 11, bold: true, color: C.ink });
      A.line(g, [[480, 253], [480, 113], [510, 113]], C.dim, 1.5);
      A.meter(g, 420, 38, { label: 'OHMMETER', value: Math.round(resistanceLdr(lux())), unit: 'Ω', w: 170 });
      A.meter(g, 222, 38, { label: 'LUX METER', value: lux().toFixed(0), unit: 'lx', w: 150 });

      g.save(); g.shadowColor = C.gold; g.shadowBlur = 8 + 20 * light / 100;
      A.lamp(g, lampX, 272, light > 0); g.restore();
      A.rect(g, lampX - 12, 285, 24, 55, metalGradient(g, 285, 340), C.rim, 3);
      A.rect(g, lampX - 35, 338, 70, 9, metalGradient(g, 338, 347), C.rim, 3);
      A.label(g, 'lamp · drag horizontally', lampX, 371, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.dim });
      if (light > 0) {
        for (i = -1; i <= 1; i++) A.line(g, [[lampX + 15, 270 + i * 8], [450, 278 + i * 12]], 'rgba(240,180,41,' + (0.1 + light / 180) + ')', 1.4);
      }
      A.label(g, light + '% light', lampX, 239, { align: 'center', size: 11, color: C.gold });
    }

    function drawDivider(g) {
      var rs = sensorResistance(), vout = outputVoltage(), on = switchedOn();
      A.label(g, '6 V potential divider', 320, 35, { align: 'center', bold: true, color: C.ink });
      A.cell(g, 100, 182, 2);
      A.line(g, [[100, 145], [100, 90], [254, 90]], C.teal, 1.8);
      A.line(g, [[100, 219], [100, 290], [520, 290], [520, 90]], C.teal, 1.8);
      A.resistor(g, 285, 90, 62, false);
      A.label(g, 'fixed ' + (fixed / 1000) + ' kΩ', 285, 65, { align: 'center', size: 11, color: C.ink });
      A.line(g, [[316, 90], [374, 90]], C.teal, 1.8);
      A.circle(g, 405, 90, 29, '#1a232b', C.gold);
      if (sensor === 'thermistor') {
        A.line(g, [[386, 107], [424, 73]], C.gold, 3);
        A.line(g, [[382, 76], [428, 105]], C.gold, 1.2);
      } else {
        var i; for (i = 0; i < 5; i++) A.line(g, [[390 + i * 7, 75], [390 + i * 7, 105]], C.gold, 1.4);
        A.arrow(g, 374, 66, 392, 80, C.gold, 1); A.arrow(g, 389, 60, 405, 75, C.gold, 1);
      }
      A.label(g, sensor === 'thermistor' ? 'NTC thermistor' : 'LDR', 405, 132, { align: 'center', size: 11, color: C.gold });
      A.line(g, [[434, 90], [520, 90]], C.teal, 1.8);
      A.label(g, 'Rs = ' + Math.round(rs) + ' Ω', 405, 153, { align: 'center', size: 11, color: C.dim });
      A.meter(g, 245, 173, { label: 'OUTPUT p.d.', value: vout.toFixed(2), unit: 'V', w: 150 });
      A.line(g, [[350, 90], [350, 173]], C.dim, 1.2); A.line(g, [[350, 219], [350, 290]], C.dim, 1.2);
      A.lamp(g, 502, 200, on && device === 'lamp');
      if (device === 'heater') {
        A.rect(g, 472, 174, 60, 52, on ? 'rgba(240,180,41,.18)' : '#151c22', on ? C.gold : C.rim, 6);
        A.spring(g, 502, 180, 220, 5, 15);
      }
      A.label(g, device + ' ' + (on ? 'ON' : 'OFF'), 502, 245, { align: 'center', size: 11, color: on ? C.ok : C.dim, bold: true });
      A.label(g, 'Output across ' + (output === 'sensor' ? 'sensor' : 'fixed resistor'), 320, 322, { align: 'center', size: 11, color: C.ink });
      var x = 150 + 340 * (threshold - 0.5) / 5;
      A.line(g, [[150, 365], [490, 365]], '#37424c', 9);
      A.circle(g, x, 365, dragging ? 13 : 11, metalGradient(g, 351, 378), hover || dragging ? C.gold : C.rim);
      A.label(g, 'Switching threshold: ' + threshold.toFixed(1) + ' V · drag', 320, 397, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.dim });
    }

    b.stageSize(640, 450);
    b.draw(function (g, t) {
      bench(g);
      if (part === 'thermistor') drawThermistor(g, t);
      else if (part === 'ldr') drawLdr(g);
      else drawDivider(g);
    });

    cPart = b.control({ id: 'investigation', label: 'Investigation', type: 'select', value: 'thermistor', options: [['thermistor', 'Thermistor calibration'], ['ldr', 'LDR and light'], ['divider', 'Potential divider switching']], onChange: function (v) { part = v; updateVisibility(); b.note(part === 'thermistor' ? 'Set a target temperature and switch on the hot plate.' : part === 'ldr' ? 'Move the lamp to change the light intensity.' : 'Build the divider and observe the switching state.'); } });
    cTarget = b.control({ id: 'target-temperature', label: 'Target water temperature', type: 'range', min: 0, max: 90, step: 1, value: 60, unit: '°C', onChange: function (v) { setTarget(v, false); } });
    cHeat = b.control({ id: 'hotplate', label: 'Hot plate switched on', type: 'toggle', value: false, onChange: function (v) { heating = v; if (heating) clock.start(); else clock.pause(); b.animate(heating); updateReadouts(); } });
    cLight = b.control({ id: 'light-level', label: 'Lamp light level', type: 'range', min: 0, max: 100, step: 1, value: 35, unit: '%', onChange: setLight });
    cSensor = b.control({ id: 'divider-sensor', label: 'Sensor', type: 'select', value: 'thermistor', options: [['thermistor', 'NTC thermistor'], ['ldr', 'LDR']], onChange: function (v) { sensor = v; updateVisibility(); } });
    cOutput = b.control({ id: 'divider-output', label: 'Output taken across', type: 'select', value: 'sensor', options: [['sensor', 'Sensor'], ['fixed', 'Fixed resistor']], onChange: function (v) { output = v; updateReadouts(); } });
    cFixed = b.control({ id: 'fixed-resistor', label: 'Fixed resistor', type: 'select', value: 10000, options: [[1000, '1 kΩ'], [5000, '5 kΩ'], [10000, '10 kΩ'], [50000, '50 kΩ'], [100000, '100 kΩ']], onChange: function (v) { fixed = v; updateReadouts(); } });
    cThreshold = b.control({ id: 'switch-threshold', label: 'Switching threshold', type: 'range', min: 0.5, max: 5.5, step: 0.1, value: 3, unit: 'V', dp: 1, onChange: setThreshold });
    cDevice = b.control({ id: 'output-device', label: 'Output device', type: 'select', value: 'heater', options: [['heater', 'Heater'], ['lamp', 'Lamp']], onChange: function (v) { device = v; updateReadouts(); } });

    clock = b.timer({ label: 'Heating clock', speed: 5, max: 300, onTick: function (t, dt) {
      elapsed = t;
      if (heating && (part === 'thermistor' || part === 'divider')) temp += (target - temp) * Math.min(1, dt * 0.08);
      updateReadouts();
    }, onEnd: function () { heating = false; cHeat.set(false); b.animate(false); b.note('The heating clock has stopped. Record the final readings or choose a lower target before continuing.', 'gold'); } });
    resistanceOut = b.readout('Sensor resistance');
    conditionOut = b.readout('Condition / output');
    dividerOut = b.readout('Analysis / device');

    heatBtn = b.action('Pause hot plate', function (bt) {
      heating = !heating;
      cHeat.set(heating);
      if (heating) clock.start(); else clock.pause();
      bt.textContent = heating ? 'Pause hot plate' : 'Resume hot plate';
      b.animate(heating);
      updateReadouts();
    }, { id: 'heat-pause' });

    b.action('Record the readings', function () {
      var row;
      if (part === 'thermistor') {
        var measuredT = temp + b.noise(0.18);
        row = { part: 'Thermistor', tc: measuredT, R: resistanceThermistor(measuredT) * (1 + b.noise(0.006)) };
      } else if (part === 'ldr') {
        var measuredLux = Math.max(0.1, lux() * (1 + b.noise(0.008)));
        row = { part: 'LDR', lux: measuredLux, R: resistanceLdr(measuredLux) * (1 + b.noise(0.008)) };
      } else {
        var vout = outputVoltage() * (1 + b.noise(0.004));
        row = { part: 'Divider', sensor: sensor === 'thermistor' ? 'NTC' : 'LDR', R: sensorResistance(), Rf: fixed, Vout: vout, threshold: threshold, state: device + ' ' + (vout >= threshold ? 'ON' : 'OFF') };
      }
      if (b.record(row)) b.note('Reading recorded by you. Change the condition for the next row.', 'ok');
    }, { gold: true, id: 'record' });

    function pointerPosition(x, y, kind) {
      var inside = false;
      if (part === 'thermistor') inside = x >= 160 && x <= 380 && y >= 337 && y <= 382;
      else if (part === 'ldr') {
        var lampX = 400 - 270 * light / 100;
        inside = x >= lampX - 48 && x <= lampX + 48 && y >= 225 && y <= 354;
      } else inside = x >= 125 && x <= 515 && y >= 340 && y <= 390;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; }
      if (!dragging) return;
      if (part === 'thermistor') setTarget((x - 185) / 170 * 90, true);
      else if (part === 'ldr') setLight((400 - x) / 270 * 100);
      else setThreshold(0.5 + (x - 150) / 340 * 5);
      if (kind === 'up') { dragging = false; b.note('Stage control and slider are synchronised.', 'ok'); }
    }
    b.onPointer(pointerPosition);

    b.table({ columns: [
      { id: 'part', head: 'Investigation', text: true },
      { id: 'tc', head: 'Temperature / °C', dp: 1 },
      { id: 'lux', head: 'Light intensity / lx', dp: 0 },
      { id: 'R', head: 'Sensor resistance R / Ω', dp: 0 },
      { id: 'Rf', head: 'Fixed resistance / Ω', dp: 0 },
      { id: 'Vout', head: 'Output p.d. / V', dp: 2 },
      { id: 'threshold', head: 'Threshold / V', dp: 1 },
      { id: 'state', head: 'Device state', text: true },
      { id: 'sensor', head: 'Divider sensor', text: true },
      { id: 'invT', head: '1/T / K⁻¹', dp: 6, calc: function (r) { return r.part === 'Thermistor' ? 1 / (r.tc + 273.15) : NaN; } },
      { id: 'lnR', head: 'ln(R/Ω)', dp: 3, calc: function (r) { return r.R > 0 ? Math.log(r.R) : NaN; } }
    ], title: 'Sensor readings', empty: 'No readings yet. Choose an investigation, adjust the apparatus and record each reading yourself.', max: 30 });

    b.graph({ title: 'Thermistor resistance against temperature', x: 'tc', y: 'R', xLabel: 'temperature / °C', yLabel: 'resistance R / Ω', fit: 'smooth', zeroX: false, zeroY: false, filter: function (r) { return r.part === 'Thermistor'; } });
    b.graph({ title: 'LDR resistance against light intensity', x: 'lux', y: 'R', xLabel: 'light intensity / lx', yLabel: 'resistance R / Ω', fit: 'smooth', zeroX: false, zeroY: false, filter: function (r) { return r.part === 'LDR'; } });
    b.graph({ title: 'Thermistor calibration: ln R against 1/T', x: 'invT', y: 'lnR', xLabel: 'reciprocal absolute temperature 1/T / K⁻¹', yLabel: 'ln(R/Ω)', fit: 'linear', zeroX: false, zeroY: false, filter: function (r) { return r.part === 'Thermistor'; } });

    b.conclusion(function (rows, fits) {
      var tr = rows.filter(function (r) { return r.part === 'Thermistor' && isFinite(r.invT) && isFinite(r.lnR); });
      var fit = fits && fits[2];
      if (tr.length < 5 || !fit || !(fit.m > 0)) return '<span class="muted">Record at least five thermistor rows at different temperatures. The calibration appears here.</span>';
      var beta = fit.m, r25 = Math.exp(fit.c + beta / 298);
      var db = (beta - BETA) / BETA * 100, dr = (r25 - R25) / R25 * 100;
      var html = 'Gradient = B = <b>' + beta.toFixed(0) + ' K</b>, compared with the accepted value of ' + BETA + ' K (' + Math.abs(db).toFixed(1) + '% ' + (db >= 0 ? 'above' : 'below') + ').';
      html += '<br>From the intercept, R25 = exp(c + B/298) = <b>' + (r25 / 1000).toFixed(2) + ' kΩ</b>, compared with 10.00 kΩ (' + Math.abs(dr).toFixed(1) + '% difference).';
      html += '<br>Your calibration is <b>T = ' + beta.toFixed(0) + ' ÷ [ln(R/Ω) − (' + fit.c.toFixed(3) + ')] K</b>. Subtract 273.15 for °C.';
      var dividers = rows.filter(function (r) { return r.part === 'Divider'; });
      if (dividers.length) {
        var d = dividers[dividers.length - 1];
        html += '<br>Last divider: output = ' + d.Vout.toFixed(2) + ' V, threshold = ' + d.threshold.toFixed(1) + ' V, so the ' + d.state + '.';
      }
      return html;
    });

    b.work({ intro: 'Use your thermistor calibration readings. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'B', q: 'Gradient of your ln R against 1/T line', unit: 'K', dp: 0, tol: 0.06, need: 'Record the thermistor at three or more temperatures first.', answer: function () { var f = b.fit('invT', 'lnR', { filter: function (r) { return r.part === 'Thermistor'; } }); return f ? f.m : null; }, how: 'Gradient = change in ln R ÷ change in 1/T, from two points far apart on the line. T must be in kelvin.' },
      { id: 'TK', q: 'Thermodynamic temperature of your first thermistor reading', unit: 'K', dp: 1, tol: 0.003, abs: 0.2, need: 'Record a thermistor reading first.', answer: function (rows) { var r = rows.filter(function (q) { return q.part === 'Thermistor'; })[0]; return r ? r.tc + 273.15 : null; }, how: 'T / K = θ / °C + 273.15.' },
      { id: 'unc', q: 'Percentage uncertainty in the highest Celsius temperature you recorded, taking the thermometer as ±0.5 °C', unit: '%', dp: 2, tol: 0.06, abs: 0.05, need: 'Record a thermistor reading first.', answer: function (rows) { var top = 0; rows.forEach(function (r) { if (r.part === 'Thermistor' && r.tc > top) top = r.tc; }); return top > 0 ? 0.5 / top * 100 : null; }, how: 'Percentage uncertainty = (0.5 ÷ θ) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The thermistor and the thermometer may not be at the same temperature.', ok: 1, why: 'The water is not all at one temperature unless it is stirred.' },
        { t: 'The temperature keeps changing while the readings are taken.', ok: 1, why: 'The two readings are not taken at the same instant.' },
        { t: 'The current heats the thermistor slightly.', ok: 1, why: 'Its temperature is then a little above that of the water.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The thermistor is a semiconductor.', ok: 0, why: 'This is why its resistance falls with temperature; it is not a limitation.' },
        { t: 'The water bath was heated from below.', ok: 0, why: 'Heating from below is normal practice.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Stir the water and keep the thermistor next to the thermometer bulb.', ok: 1, why: 'Both are then at the same temperature.' },
        { t: 'Remove the heat and wait for a steady reading before recording.', ok: 1, why: 'The temperature is not changing while you read.' },
        { t: 'Use a small current, or a digital multimeter on its resistance range.', ok: 1, why: 'The self-heating of the thermistor is negligible.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Take readings only while the water is boiling.', ok: 0, why: 'A range of temperatures is needed for a calibration curve.' },
        { t: 'Use a larger current to get bigger readings.', ok: 0, why: 'A larger current heats the thermistor and changes its resistance.' }
      ] }
    ] });
    b.questions([
      { q: 'Derive the gradient and intercept of the thermistor graph of ln R against 1/T.', a: 'Taking natural logarithms of R = R25 exp[B(1/T − 1/298)] gives ln R = B(1/T) + ln R25 − B/298. The gradient is B and the intercept is ln R25 − B/298.', marks: 3 },
      { q: 'Why must temperature be in kelvin when finding B?', a: 'The thermistor equation contains reciprocal absolute temperature. Using Celsius would give an incorrect gradient and units; convert using T/K = θ/°C + 273.15.', marks: 2 },
      { q: 'A heater must switch on when a thermistor cools and its resistance rises. Across which component should the output be taken?', a: 'Take the output across the thermistor. Its share of the supply p.d. increases as its resistance rises, so the output can exceed the switching threshold when the temperature falls.', marks: 2 },
      { q: 'Why should the fixed resistor be comparable with the sensor resistance near the switching point?', a: 'The output then changes substantially for a given change in sensor resistance. A fixed resistance much larger or much smaller makes the output less sensitive near the required set point.', marks: 2 }
    ]);

    b.onReset(function () {
      part = 'thermistor'; temp = 20; target = 60; light = 35; elapsed = 0;
      sensor = 'thermistor'; output = 'sensor'; fixed = 10000; threshold = 3; device = 'heater';
      heating = false; dragging = false; hover = false;
      cPart.set('thermistor'); cTarget.set(60); cHeat.set(false); cLight.set(35);
      cSensor.set('thermistor'); cOutput.set('sensor'); cFixed.set(10000); cThreshold.set(3); cDevice.set('heater');
      clock.reset(); heatBtn.textContent = 'Pause hot plate'; b.animate(false); b.note(''); updateVisibility(); b.redraw();
    });
    updateVisibility();
  }
});
})();
