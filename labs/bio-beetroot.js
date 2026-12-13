/* EduVerse lab: membrane permeability in beetroot. Rinsed discs stand in water at a chosen temperature (or in ethanol
   solutions) for a fixed time, then the pigment that has leaked out is measured with a colorimeter. Three tubes are
   run at each condition. One table row holds the three absorbances of a condition, so a new reading is merged into
   the row of its condition (see sync and rebuild). */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-beetroot',
  title: 'Membrane permeability in beetroot',
  papers: 'Paper 3: Advanced Practical Skills, and Edexcel IAL core practical',
  aim: 'Investigate the effect of temperature, and of ethanol concentration, on the permeability of beetroot cell membranes by measuring the red pigment that leaks out of the cells with a colorimeter.',
  theory: 'The red pigment of beetroot (betalain) is dissolved in the cell vacuole. To leave the cell it must cross the tonoplast and the cell surface membrane, which are normally impermeable to it. Damage to the phospholipid bilayer or to the membrane proteins lets the pigment diffuse out, so the absorbance of the surrounding solution is a measure of membrane permeability.',
  apparatus: ['fresh beetroot, cork borer, scalpel, white tile and ruler', 'distilled water and beakers for rinsing', 'boiling tubes, each with 10 cm³ of distilled water or of ethanol solution', 'thermostatically controlled water baths and a thermometer', 'stop clock', 'colorimeter with coloured filters, and cuvettes', 'forceps to remove the discs'],
  method: [
    'Cut cylinders of beetroot with a cork borer and slice them into discs 2 mm thick, so that every disc has the same size.',
    'Rinse the discs in distilled water, changing the water until it stays clear.',
    'Choose the green filter and zero the colorimeter with a cuvette of distilled water (the blank).',
    'Set the temperature of the water bath. Put the same number of discs into each of three tubes of 10 cm³ of distilled water and start the clock.',
    'When the time is up, remove the discs and shake each tube gently to mix the solution.',
    'Put each solution in the colorimeter in turn and record its absorbance.',
    'Repeat at 5 or more temperatures from 20 °C to 80 °C. Plot the mean absorbance against temperature.',
    'Second investigation: keep the tubes at 20 °C and change the ethanol concentration from 0% to 100%.'
  ],
  safety: [
    'Use the same number of discs of the same size, the same volume of liquid and the same time in every tube.',
    'Rinse the discs until the water stays clear, or pigment from the cut cells is added to every reading.',
    'Zero the colorimeter with the blank before the readings, and again if you change the filter.',
    'Cut away from your fingers with the scalpel and cork borer, on a white tile.',
    'Ethanol is flammable: keep it away from flames. Take care with water baths above 60 °C. Beetroot stains skin and clothes.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, SLOTS = ['A1', 'A2', 'A3'], RED = [196, 22, 92], CLEAR = [214, 232, 250];
    var RES = [1, 0.5, 0.2, 0.06, 0];                      /* pigment left on the cut surfaces after 0, 1, 2, 3, 4 rinses */
    var FILT = { green: { f: 1, name: 'green', col: '#39d67a' }, blue: { f: 0.42, name: 'blue', col: '#4f8dff' }, red: { f: 0.06, name: 'red', col: '#ff5b5b' } };
    var cut = false, rinses = 0, zeroed = false, off = b.rand(0.06, 0.15), slot = 'none', shown = null, run = null, busy = false, cutK = -1, zeroK = -1;

    /* fraction of the pigment released in 15 minutes */
    function lg(x, mid, w) { return 1 / (1 + Math.exp(-(x - mid) / w)); }
    function leak(T, E) { var pT = lg(T, 60, 4.2), pE = Math.max(0, (lg(E, 50, 11) - lg(0, 50, 11)) / (1 - lg(0, 50, 11))); return pT + (1 - pT) * pE; }
    /* absorbance with the green filter for n discs in 10 cm³ after a number of minutes */
    function absorb(T, E, n, mins) { var k = Math.max(0, mins) / 15; return ((0.055 + 0.0009 * (T - 20)) * Math.sqrt(k) + 1.19 * (1 - Math.pow(1 - leak(T, E), k))) * n / 5; }
    function mixc(a, c, k) { return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; }
    function tint(a) { var k = Math.pow(Math.min(1, Math.max(0, a) / 1.35), 0.75); return 'rgba(' + mixc(CLEAR, RED, k).map(Math.round).join(',') + ',' + (0.3 + 0.62 * k).toFixed(2) + ')'; }
    function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
    function vals(r) { return SLOTS.map(function (s) { return parseFloat(r[s]); }).filter(function (v) { return isFinite(v); }); }
    function mean(r) { var v = vals(r); return v.length ? v.reduce(function (a, c) { return a + c; }, 0) / v.length : NaN; }
    function sdev(r) { var v = vals(r), m = mean(r); return v.length > 1 ? Math.sqrt(v.reduce(function (a, c) { return a + (c - m) * (c - m); }, 0) / (v.length - 1)) : NaN; }
    function rawOf(r) { var o = { T: +r.T, E: +r.E, cond: r.cond, key: r.key }; SLOTS.forEach(function (s) { var v = parseFloat(r[s]); if (isFinite(v)) o[s] = v; }); if (r.w) o.w = JSON.parse(JSON.stringify(r.w)); return o; }
    function condNow() { return cN() + ' discs, ' + cTime() + ' min, ' + FILT[cFilt()].name; }
    function keyOf(T, E, cond) { return 'T' + T + 'E' + E + '|' + cond; }
    function where(T, E) { return E > 0 ? E + '% ethanol at 20 °C' : T + ' °C'; }

    var cInv = b.control({ id: 'inv', label: 'Investigation', type: 'select', value: 'T', options: [['T', 'Effect of temperature'], ['E', 'Effect of ethanol concentration']], onChange: function (v) {
      if (v === 'E') { cT.set(20); b.note('Ethanol investigation: every tube stays at 20 °C and holds 10 cm³ of ethanol solution. Change the ethanol concentration only.'); }
      else { cE.set(0); b.note('Temperature investigation: every tube holds 10 cm³ of distilled water. Change the temperature of the water bath only.'); }
      ui();
    } });
    var cT = b.control({ id: 'temp', label: 'Temperature of the water bath', type: 'range', min: 20, max: 80, step: 5, value: 20, unit: '°C' });
    var cE = b.control({ id: 'eth', label: 'Ethanol concentration', type: 'range', min: 0, max: 100, step: 10, value: 0, unit: '%' });
    var cN = b.control({ id: 'discs', label: 'Discs in each tube', type: 'select', value: 5, options: [[3, '3 discs'], [5, '5 discs'], [7, '7 discs']] });
    var cTime = b.control({ id: 'time', label: 'Time in the bath', type: 'select', value: 15, options: [[15, '15 minutes'], [30, '30 minutes']] });
    var cFilt = b.control({ id: 'filter', label: 'Colorimeter filter', type: 'select', value: 'green', options: [['green', 'Green'], ['blue', 'Blue'], ['red', 'Red']], onChange: function (v) {
      zeroed = false; off = b.rand(0.06, 0.15); if (slot === 'blank') { slot = 'none'; shown = null; } else if (typeof slot === 'number') measure();
      b.note('You changed the filter to ' + FILT[v].name + '. Zero the colorimeter again with the blank before you take a reading.', 'gold');
    } });
    var T = b.timer({ label: 'Lab clock', speed: 120, max: 1800, onTick: function (t) {
      if (run && run.phase === 'bath' && t >= run.mins * 60) { T.pause(); run.phase = 'timeup'; ui(); b.note('<b>Time is up: ' + run.mins + ' minutes.</b> Remove the discs from all three tubes and shake the tubes.', 'gold'); }
    } });

    /* the reading the colorimeter shows for the tube in it */
    function measure() {
      var a = run.tubes[slot] * FILT[cFilt()].f + (zeroed ? 0 : off) + b.noise(0.004);
      shown = Math.min(1.99, Math.max(0, Math.round(a * 100) / 100));
    }

    b.stageSize(640, 430);
    b.draw(function (g) {
      var i, j, inv = run ? (run.E > 0 || cInv() === 'E' ? 'E' : 'T') : cInv(), tC = run ? run.T : cT(), eC = run ? run.E : cE(), nD = run ? run.n : cN();
      /* 1. preparing the discs */
      A.label(g, '1  Cut and rinse the discs', 16, 18, { color: C.ink, bold: true });
      g.save(); g.fillStyle = '#6d1233'; g.beginPath(); g.ellipse(54, 80, 36, 32, 0, 0, 6.2832); g.fill(); g.strokeStyle = '#3f0a1f'; g.lineWidth = 2; g.stroke(); g.restore();
      A.line(g, [[54, 48], [50, 36], [58, 28]], '#4c8a4a', 3);
      if (cut) { A.circle(g, 44, 76, 5, '#2a0714'); A.circle(g, 62, 88, 5, '#2a0714'); A.circle(g, 64, 68, 5, '#2a0714'); }
      A.label(g, 'beetroot', 50, 124, { align: 'center', size: 11 });
      var bx = cutK >= 0 ? 44 : 112, by = cutK >= 0 ? 30 + 26 * Math.sin(cutK * Math.PI) : 52;
      A.rect(g, bx - 4, by, 8, 46, 'rgba(154,164,176,.35)', C.metal, 2); A.rect(g, bx - 10, by - 5, 20, 6, C.metal, null, 2);
      A.label(g, 'cork borer', 112, 124, { align: 'center', size: 11 });
      if (cut) {
        A.rect(g, 152, 62, 74, 42, '#eef0ea', null, 3);
        for (i = 0; i < 8; i++) A.rect(g, 158 + (i % 4) * 16, 68 + Math.floor(i / 4) * 16, 12, 5, '#8a1840', '#4a0c22', 2);
        A.label(g, 'discs, 2 mm thick', 189, 124, { align: 'center', size: 11 });
        var ra = RES[Math.min(4, rinses)];
        A.beaker(g, 262, 52, 70, 58, { level: 0.72, liquid: rinses ? 'rgba(' + mixc(CLEAR, RED, Math.pow(ra, 0.7)).map(Math.round).join(',') + ',' + (0.28 + 0.5 * ra).toFixed(2) + ')' : C.water });
        for (i = 0; i < 6; i++) A.rect(g, 270 + i * 9, 100 - (i % 2) * 5, 8, 4, '#8a1840', null, 2);
        A.label(g, rinses ? 'rinse ' + rinses + ': water ' + (ra > 0.4 ? 'red' : ra > 0.1 ? 'pink' : ra > 0 ? 'pale pink' : 'clear') : 'not rinsed yet', 297, 124, { align: 'center', size: 11, color: rinses ? C.ink : C.dim });
      }
      /* 2. water bath with three tubes */
      A.label(g, '2  Water bath', 16, 156, { color: C.ink, bold: true });
      A.meter(g, 16, 170, { label: 'WATER BATH', value: tC, unit: '°C' });
      var hot = tC - 20, bath = 'rgba(' + Math.round(90 + 2.4 * hot) + ',' + Math.round(170 - 0.9 * hot) + ',' + Math.round(255 - 2.4 * hot) + ',.22)';
      A.beaker(g, 40, 250, 310, 160, { level: 0.8, liquid: bath });
      A.thermometer(g, 326, 196, 200, { t: tC, min: 0, max: 100 });
      A.label(g, 'thermometer', 326, 186, { align: 'center', size: 11 });
      var live = run ? (run.phase === 'bath' || run.phase === 'timeup' ? absorb(run.T, run.E, run.n, T.t() / 60) : 0) : 0;
      for (i = 0; i < 3; i++) {
        var tx = 126 + i * 62, away = run && typeof slot === 'number' && slot === i, gone = run && run.phase === 'ready' && i < run.idx && !away;
        if (away || gone) { A.line(g, [[tx, 226], [tx, 380], [tx + 26, 380], [tx + 26, 226]], C.faint, 1, [3, 4]); A.label(g, away ? 'in the\ncolorimeter' : 'done', tx + 13, 300, { align: 'center', size: 10 }); continue; }
        var a = !run ? 0 : run.phase === 'ready' ? run.tubes[i] : live * (1 + (i - 1) * 0.04);
        A.tube(g, tx, 226, 26, 154, { level: 0.62, liquid: tint(a) });
        if (run && (run.phase === 'bath' || run.phase === 'timeup')) for (j = 0; j < nD; j++) A.rect(g, tx + 5, 360 - j * 6, 16, 4, '#8a1840', '#4a0c22', 2);
        A.label(g, 'tube ' + (i + 1), tx + 13, 215, { align: 'center', color: C.ink, size: 11 });
      }
      A.label(g, '10 cm³ of ' + (inv === 'E' ? eC + '% ethanol' : 'distilled water') + ' in each tube' + (run && (run.phase === 'bath' || run.phase === 'timeup') ? ', ' + nD + ' discs' : ''), 195, 422, { align: 'center', size: 11 });
      if (run && (run.phase === 'bath' || run.phase === 'timeup')) A.label(g, 'time in the bath: ' + Math.floor(T.t() / 60) + ' min', 214, 190, { align: 'center', color: C.gold, bold: true });
      /* 3. colorimeter */
      A.label(g, '3  Colorimeter', 392, 18, { color: C.ink, bold: true });
      A.rect(g, 392, 34, 232, 130, '#161b22', C.rim, 10);
      var disp = slot === 'none' ? '– – –' : slot === 'blank' ? (zeroK >= 0 && zeroK < 0.5 ? f2(off) : '0.00') : f2(shown);
      A.meter(g, 406, 48, { label: 'ABSORBANCE', value: disp, w: 118 });
      A.circle(g, 416, 124, 6, FILT[cFilt()].col); A.label(g, FILT[cFilt()].name + ' filter', 428, 124, { size: 11, color: C.ink });
      A.label(g, zeroK >= 0 ? 'zeroing…' : '', 416, 146, { size: 11, color: C.teal });
      A.rect(g, 548, 46, 52, 84, '#07090c', C.rim, 4);
      if (slot !== 'none') { A.rect(g, 560, 56, 28, 64, slot === 'blank' ? 'rgba(214,232,250,.3)' : tint(run.tubes[slot]), C.glass, 2); A.label(g, slot === 'blank' ? 'blank' : 'tube ' + (slot + 1), 574, 144, { align: 'center', size: 11, color: C.ink }); }
      else A.label(g, 'empty', 574, 144, { align: 'center', size: 11 });
      A.label(g, 'cuvette', 574, 40, { align: 'center', size: 10, base: 'bottom' });
      /* how the colorimeter works */
      var ly = 230, fc = FILT[cFilt()].col;
      A.label(g, 'Inside the colorimeter', 392, 192, { size: 11 });
      A.circle(g, 410, ly, 10, 'rgba(240,180,41,.4)', C.gold);
      A.arrow(g, 424, ly, 452, ly, C.ink, 2);
      A.rect(g, 456, ly - 18, 8, 36, fc, null, 2);
      A.arrow(g, 468, ly, 506, ly, fc, 2);
      A.rect(g, 510, ly - 18, 26, 36, slot === 'none' ? 'rgba(255,255,255,.04)' : slot === 'blank' ? 'rgba(214,232,250,.3)' : tint(run.tubes[slot]), C.glass, 2);
      var through = slot === 'none' || slot === 'blank' ? 1 : Math.pow(10, -run.tubes[slot] * FILT[cFilt()].f);
      g.save(); g.globalAlpha = 0.25 + 0.75 * through; A.arrow(g, 540, ly, 578, ly, fc, 0.6 + 1.6 * through); g.restore();
      A.rect(g, 582, ly - 14, 12, 28, C.metal, null, 2);
      A.label(g, 'lamp', 410, ly + 32, { align: 'center', size: 10 }); A.label(g, 'filter', 460, ly + 32, { align: 'center', size: 10 }); A.label(g, 'solution', 523, ly + 32, { align: 'center', size: 10 }); A.label(g, 'light sensor', 624, ly + 32, { align: 'right', size: 10 });
      /* the blank */
      A.rect(g, 400, 300, 24, 52, 'rgba(214,232,250,.3)', C.glass, 2);
      A.label(g, 'blank: a cuvette of\ndistilled water', 434, 318, { size: 11 });
      A.label(g, 'Absorbance has no unit. A deeper red\nsolution absorbs more green light.', 392, 386, { size: 11 });
    });

    var bCut = b.action('Cut discs with the cork borer', function () {
      if (run) return;
      cut = true; rinses = 0; cutK = 0; b.tween(700, function (k) { cutK = k; }, function () { cutK = -1; });
      ui(); b.note('The discs are cut. Cutting breaks open the cells at the surfaces, so red pigment is on the discs. Rinse them until the water stays clear.');
    }, { id: 'cut' });
    var bRinse = b.action('Rinse the discs in fresh distilled water', function () {
      if (!cut) { b.note('Cut the discs first.'); return; }
      rinses++;
      var r = RES[Math.min(4, rinses)];
      b.note(r > 0 ? 'Rinse ' + rinses + ': the water has turned ' + (r > 0.4 ? 'red' : r > 0.1 ? 'pink' : 'pale pink') + '. Pigment from the cut cells is still coming off. Rinse again with fresh water.' : 'Rinse ' + rinses + ': the water stays clear. The discs are ready to use.', r > 0 ? '' : 'ok');
    }, { id: 'rinse' });
    var bZero = b.action('Zero the colorimeter with the blank', function () {
      if (run && typeof slot === 'number') { b.note('Record or finish the tube that is in the colorimeter first.'); return; }
      slot = 'blank'; zeroed = true; shown = 0; zeroK = 0; b.tween(900, function (k) { zeroK = k; }, function () { zeroK = -1; });
      b.note('The blank is in the colorimeter and the reading is set to 0.00. Distilled water now counts as zero absorbance with the ' + FILT[cFilt()].name + ' filter.', 'ok');
    }, { id: 'zero' });
    var bStart = b.action('Put the discs in the tubes and start the clock', function () {
      if (run) return;
      if (!cut) { b.note('There are no discs yet. Cut them with the cork borer and rinse them first.', 'bad'); return; }
      var inv = cInv(), tC = inv === 'E' ? 20 : cT(), eC = inv === 'E' ? cE() : 0, cond = condNow(), key = keyOf(tC, eC, cond);
      var row = b.rows().filter(function (r) { return r.key === key; })[0];
      if (row && vals(row).length >= 3) { b.note('You already have three readings for ' + where(tC, eC) + ' with ' + cond + '. Choose another value, or delete that row in the table (✕) to repeat it.'); return; }
      run = { T: tC, E: eC, n: cN(), mins: cTime(), cond: cond, key: key, phase: 'bath', idx: 0, tubes: [], res: RES[Math.min(4, rinses)], early: false };
      if (slot !== 'blank') { slot = 'none'; shown = null; }
      T.reset(); T.start(); ui();
      b.note('Three tubes at ' + where(tC, eC) + ', each with ' + run.n + ' discs in 10 cm³ of ' + (eC > 0 ? eC + '% ethanol' : 'distilled water') + '. The lab clock runs fast: wait for ' + run.mins + ' minutes (' + run.mins * 60 + ' s).');
    }, { gold: true, id: 'start' });
    var bOut = b.action('Remove the discs and shake the tubes', function () {
      if (!run || (run.phase !== 'bath' && run.phase !== 'timeup')) return;
      var mins = run.phase === 'timeup' ? run.mins : T.t() / 60, base = absorb(run.T, run.E, run.n, mins), i;
      run.early = run.phase === 'bath'; T.pause();
      for (i = 0; i < 3; i++) run.tubes.push(Math.max(0.01, base * (1 + b.noise(0.06)) + b.noise(0.006) + run.res * b.rand(0.1, 0.32) * run.n / 5));
      run.phase = 'ready'; run.idx = 0; ui();
      b.note(run.early ? '<b>You removed the discs after ' + Math.floor(mins) + ' minutes, not ' + run.mins + '.</b> Time in the bath is a control variable, so these tubes cannot be compared fairly with the others. You can still measure them.' : 'The discs are out and the solutions are mixed. Put each tube in the colorimeter in turn and record its absorbance.', run.early ? 'bad' : '');
    }, { id: 'remove' });
    var bMeas = b.action('Put tube 1 in the colorimeter', function () {
      if (!run || run.phase !== 'ready') return;
      slot = run.idx; measure(); ui();
      var msg = [];
      if (!zeroed) msg.push('<b>The colorimeter has not been zeroed with the blank' + (cFilt() !== 'green' ? ' since you changed the filter' : '') + '.</b> Every reading is offset by the same unknown amount. Take the tube out by zeroing with the blank, then measure it again.');
      if (cFilt() === 'red') msg.push('<b>Red filter.</b> A red solution lets red light through, so the absorbance is very small and hardly changes. Use the green filter: the red pigment absorbs green light strongly.');
      else if (cFilt() === 'blue') msg.push('<b>Blue filter.</b> The red pigment absorbs blue light less than green light, so the readings are smaller and less sensitive. The green filter gives the largest readings.');
      if (run.res > 0) msg.push('<b>The discs were not rinsed until the water stayed clear.</b> Pigment from cells cut open by the cork borer is in the solution, so the reading is too high and the three tubes differ more.');
      b.note(msg.length ? msg.join('<br>') : 'Tube ' + (slot + 1) + ' reads ' + f2(shown) + '. Record the absorbance.', msg.length ? 'bad' : '');
    }, { id: 'measure' });
    var bRec = b.action('Record the absorbance', function () {
      if (!run || run.phase !== 'ready' || typeof slot !== 'number') { b.note('Put a tube in the colorimeter first.'); return; }
      var row = b.rows().filter(function (r) { return r.key === run.key; })[0], to = null, o = { T: run.T, E: run.E, cond: run.cond, key: run.key }, w = {};
      SLOTS.forEach(function (s) { if (!to && !(row && isFinite(parseFloat(row[s])))) to = s; });
      if (to) {
        o[to] = shown;
        if (!zeroed) w.z = 1; if (run.res > 0) w.r = 1; if (run.early) w.t = 1;
        if (w.z || w.r || w.t) o.w = w;
        b.record(o);
      }
      var where1 = where(run.T, run.E), n = (row ? vals(row).length : 0) + (to ? 1 : 0);
      run.idx++; slot = 'none'; shown = null;
      if (run.idx >= 3 || n >= 3) { run = null; T.reset(); ui(); b.note('<b>' + where1 + ': ' + Math.min(3, n) + ' readings recorded.</b> The tubes are emptied. Choose the next value and change one variable only.', 'ok'); }
      else { ui(); b.note('Recorded. Now put tube ' + (run.idx + 1) + ' in the colorimeter.'); }
    }, { id: 'record' });

    function ui() {
      var st = run ? run.phase : 'idle', eth = cInv() === 'E';
      bCut.disabled = !!run; bRinse.disabled = !!run || !cut;
      bStart.disabled = !!run; bOut.disabled = !(st === 'bath' || st === 'timeup');
      bMeas.disabled = st !== 'ready' || typeof slot === 'number'; bRec.disabled = !(st === 'ready' && typeof slot === 'number');
      bMeas.textContent = 'Put tube ' + (run && st === 'ready' ? Math.min(3, run.idx + 1) : 1) + ' in the colorimeter';
      cInv.disable(!!run); cT.disable(!!run || eth); cE.disable(!!run || !eth); cN.disable(!!run); cTime.disable(!!run);
    }

    /* The kit adds rows but cannot change one, so when a reading belongs to a row that exists the table is cleared and written again. */
    function rebuild(list) { busy = true; try { b.clear(); list.forEach(function (r) { b.record(r); }); } finally { busy = false; } }
    function sync() {
      if (busy) return;
      var by = {}, list = [], dirty = false;
      b.rows().forEach(function (r) {
        if (!r.key || !isFinite(+r.T) || !isFinite(+r.E)) { dirty = true; return; }
        var o = by[r.key], x = rawOf(r), k;
        if (!o) { by[r.key] = x; list.push(x); return; }
        dirty = true;
        SLOTS.forEach(function (s) { if (x[s] == null) return; var to = o[s] == null ? s : SLOTS.filter(function (z) { return o[z] == null; })[0]; if (to) o[to] = x[s]; });
        if (x.w) { o.w = o.w || {}; for (k in x.w) o.w[k] = 1; }
      });
      if (dirty) rebuild(list);
    }
    b.onChange = sync;
    b.onReset(function () { cut = false; rinses = 0; zeroed = false; off = b.rand(0.06, 0.15); slot = 'none'; shown = null; run = null; cInv.set('T'); cT.set(20); cE.set(0); cN.set(5); cTime.set(15); cFilt.set('green'); ui(); b.note('Start by cutting the discs with the cork borer, then rinse them until the water stays clear.'); });

    b.table({ columns: [
      { id: 'T', head: 'Temperature / °C', dp: 0 },
      { id: 'E', head: 'Ethanol / %', dp: 0 },
      { id: 'cond', head: 'Discs, time, filter', text: true },
      { id: 'A1', head: 'Absorbance, tube 1', dp: 2 }, { id: 'A2', head: 'Absorbance, tube 2', dp: 2 }, { id: 'A3', head: 'Absorbance, tube 3', dp: 2 },
      { id: 'mean', head: 'Mean absorbance', dp: 2, calc: mean },
      { id: 'sd', head: 'Standard deviation', dp: 3, calc: sdev }
    ], empty: 'No readings yet. Cut and rinse the discs, zero the colorimeter, then run three tubes at the first temperature.' });

    b.graph({ title: 'Graph of mean absorbance against temperature', x: 'T', y: 'mean', filter: function (r) { return +r.E === 0; }, xLabel: 'temperature / °C', yLabel: 'mean absorbance / arbitrary units', fit: 'smooth', series: 'cond', zeroX: false });
    b.graph({ title: 'Graph of mean absorbance against ethanol concentration', x: 'E', y: 'mean', filter: function (r) { return +r.T === 20; }, xLabel: 'ethanol concentration / %', yLabel: 'mean absorbance / arbitrary units', fit: 'smooth', series: 'cond' });

    /* the largest set of rows that share the same discs, time and filter */
    function best(rows, xk) {
      var by = {}, top = null, k;
      rows.forEach(function (r) { if (!isFinite(r.mean)) return; (by[r.cond] = by[r.cond] || []).push({ x: +r[xk], y: r.mean, sd: r.sd, n: vals(r).length }); });
      for (k in by) if (!top || by[k].length > top.pts.length) top = { cond: k, pts: by[k] };
      if (top) top.pts.sort(function (p, q) { return p.x - q.x; });
      return { set: top, mixed: Object.keys(by).length > 1 };
    }
    /* value of x at which the curve first reaches the level y, by straight-line interpolation */
    function cross(pts, y) { for (var i = 1; i < pts.length; i++) if (pts[i - 1].y < y && pts[i].y >= y) return pts[i - 1].x + (y - pts[i - 1].y) / (pts[i].y - pts[i - 1].y) * (pts[i].x - pts[i - 1].x); return NaN; }
    function steepest(pts) { var bst = null; for (var i = 1; i < pts.length; i++) { var s = (pts[i].y - pts[i - 1].y) / (pts[i].x - pts[i - 1].x); if (!bst || s > bst.s) bst = { s: s, a: pts[i - 1], b: pts[i] }; } return bst; }

    b.conclusion(function (rows) {
      if (!rows.length) return '<span class="muted">Your conclusion is worked out here from your own readings. Take readings at 5 or more temperatures from 20 °C to 80 °C.</span>';
      var h = '', tR = best(rows.filter(function (r) { return +r.E === 0; }), 'T'), eR = best(rows.filter(function (r) { return +r.T === 20; }), 'E'), P, lo, hi, st, half, flat, i;
      /* temperature */
      P = tR.set ? tR.set.pts : [];
      h += '<b>Effect of temperature.</b> ';
      if (P.length < 4) h += 'You have ' + P.length + ' temperature' + (P.length === 1 ? '' : 's') + ' so far' + (tR.set ? ' (' + EV.esc(tR.set.cond) + ' filter)' : '') + '. Take readings at 5 or more temperatures, including some above 50 °C, to see the shape of the curve.';
      else {
        lo = P[0]; hi = P.slice().sort(function (p, q) { return q.y - p.y; })[0]; st = steepest(P); half = cross(P, (lo.y + hi.y) / 2);
        flat = P.filter(function (p) { return p.y <= lo.y + 0.12 * (hi.y - lo.y); }); flat = flat[flat.length - 1];
        if (hi.y < lo.y + 0.15) h += 'The mean absorbance stays between ' + f2(Math.min.apply(null, P.map(function (p) { return p.y; }))) + ' and ' + f2(hi.y) + ' from ' + lo.x + ' °C to ' + P[P.length - 1].x + ' °C, so there is no clear change in this range. Extend the range to higher temperatures.';
        else {
          h += 'The mean absorbance is low at ' + lo.x + ' °C (' + f2(lo.y) + ')' + (flat && flat.x > lo.x ? ' and changes little up to ' + flat.x + ' °C (' + f2(flat.y) + ')' : '') + '. It rises most steeply between ' + st.a.x + ' °C and ' + st.b.x + ' °C (' + f2(st.a.y) + ' to ' + f2(st.b.y) + ') and its highest value is <b>' + f2(hi.y) + '</b> at ' + hi.x + ' °C.';
          if (isFinite(half)) h += ' It reaches half of its highest value at about <b>' + half.toFixed(0) + ' °C</b>. In most beetroot experiments the steep rise comes between about 50 °C and 70 °C.';
          var top2 = P.filter(function (p) { return p.x > hi.x - 11 && p.x !== hi.x && p.y > hi.y - 0.12 * (hi.y - lo.y); });
          if (top2.length && hi.x >= 65) h += ' The curve levels off at the highest temperatures, because nearly all the pigment has already leaked out.';
          h += '<br><br><b>Explanation.</b> The pigment is in the vacuole, so it must cross the tonoplast and then the cell surface membrane. At low temperatures both membranes are intact and very little pigment crosses them. As the temperature rises the phospholipids gain kinetic energy and move more, so the bilayer becomes more fluid and leakier. Above about 50 °C the membrane proteins denature and no longer fit tightly in the bilayer, which leaves gaps. The membranes become freely permeable and the pigment diffuses out of the cells down its concentration gradient.';
        }
      }
      /* ethanol */
      P = eR.set ? eR.set.pts.filter(function () { return true; }) : [];
      if (P.filter(function (p) { return p.x > 0; }).length) {
        h += '<br><br><b>Effect of ethanol.</b> ';
        if (P.length < 4) h += 'You have ' + P.length + ' ethanol concentration' + (P.length === 1 ? '' : 's') + ' so far, counting 0% (distilled water at 20 °C). Take readings at 5 or more concentrations.';
        else {
          lo = P[0]; hi = P.slice().sort(function (p, q) { return q.y - p.y; })[0]; st = steepest(P);
          h += 'At 20 °C the mean absorbance rises from ' + f2(lo.y) + ' in ' + lo.x + '% ethanol to <b>' + f2(hi.y) + '</b> in ' + hi.x + '% ethanol, with the steepest rise between ' + st.a.x + '% and ' + st.b.x + '%. Ethanol is a lipid solvent: it dissolves the phospholipids of the bilayer, and it also denatures membrane proteins. The more concentrated the ethanol, the more the tonoplast and cell surface membrane are disrupted and the more pigment leaks out.';
        }
      }
      /* quality of the data */
      var few = 0, nz = 0, nr = 0, nt = 0, big = null, filt = 0;
      rows.forEach(function (r) {
        var v = vals(r); if (!v.length) return;
        if (v.length < 3) few++; if (r.w && r.w.z) nz++; if (r.w && r.w.r) nr++; if (r.w && r.w.t) nt++;
        if (!/green$/.test(r.cond)) filt++;
        if (isFinite(r.sd) && r.mean > 0 && (!big || r.sd > big.sd)) big = r;
      });
      if (big) h += '<br><br><b>Spread of the repeats.</b> The largest standard deviation is ' + big.sd.toFixed(3) + ' (at ' + where(+big.T, +big.E) + ', mean ' + f2(big.mean) + '). On a graph, error bars of ± 1 standard deviation show this spread. If the error bars of two points overlap, the difference between those means may not be real.';
      var warn = [];
      if (nr) warn.push(nr + ' row' + (nr === 1 ? ' uses' : 's use') + ' discs that were not rinsed until the water stayed clear. Those readings are too high and more variable, because pigment from the cut cells was added.');
      if (nz) warn.push(nz + ' row' + (nz === 1 ? ' has' : 's have') + ' readings taken before the colorimeter was zeroed. They are all too high by the same amount: a systematic error.');
      if (nt) warn.push(nt + ' row' + (nt === 1 ? ' has' : 's have') + ' tubes that were taken out of the bath early.');
      if (filt) warn.push(filt + ' row' + (filt === 1 ? ' was' : 's were') + ' measured without the green filter, so the absorbances are smaller.');
      if (tR.mixed || eR.mixed) warn.push('Your rows do not all use the same number of discs, time and filter. Only rows with the same conditions can be compared, so each set is drawn as a separate line.');
      if (few) warn.push(few + ' row' + (few === 1 ? ' has' : 's have') + ' fewer than three readings.');
      for (i = 0; i < warn.length; i++) h += (i ? '<br>' : '<br><br><b>Check your method.</b> ') + warn[i];
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 16, y: 44, w: 104, h: 74, tip: 'Touch the beetroot to cut discs', onTap: function () { tapBtn('cut'); } });
    b.hotspot({ x: 44, y: 230, w: 330, h: 186, tip: 'Touch to put the discs in and start', onTap: function () { tapBtn('start'); } });
    b.hotspot({ x: 402, y: 44, w: 130, h: 76, tip: 'Touch to measure a tube', onTap: function () { tapBtn('measure'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'mean', q: 'Mean absorbance for the first row of your table', unit: '', dp: 2, tol: 0.03, abs: 0.01, need: 'Record a set of three absorbances first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.mean) ? r.mean : null; }, how: 'Add the three absorbances and divide by three.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The discs are not all the same size or from the same part of the beetroot.', ok: 1, why: 'The amount of pigment available differs.' },
        { t: 'Pigment from cells cut open on the surface leaks out whatever the treatment.', ok: 1, why: 'It adds to every reading unless the discs are rinsed.' },
        { t: 'The temperature of the tube is not exactly that of the water bath.', ok: 1, why: 'The membranes are not at the temperature recorded.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'A colorimeter was used.', ok: 0, why: 'It measures the colour objectively, which is an advantage.' },
        { t: 'Beetroot was used.', ok: 0, why: 'Its red pigment makes the leakage easy to measure.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Cut the discs with a cork borer and a ruler, and rinse them well before use.', ok: 1, why: 'They are the same size and surface pigment is removed.' },
        { t: 'Leave the tubes in the water bath before adding the discs.', ok: 1, why: 'The water is at the right temperature from the start.' },
        { t: 'Use three tubes at each temperature and calculate the mean and standard deviation.', ok: 1, why: 'The spread shows how reliable each mean is.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Shake some tubes and not others.', ok: 0, why: 'Shaking releases more pigment, so it must be the same.' },
        { t: 'Use a different volume of water in each tube.', ok: 0, why: 'The volume must be kept the same.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the discs are rinsed until the water stays clear before they are used.', a: 'Cutting with the cork borer and scalpel breaks open the cells at the cut surfaces, so their pigment is released. Rinsing removes this pigment. If it were left, it would add to the absorbance of every tube by a different amount, so the readings would be too high and would not show only the pigment that leaked through the membranes.', marks: 2 },
      { q: 'Explain why every tube must have the same number of discs of the same size.', a: 'The amount of pigment that leaks out depends on the number of cells and on the surface area of the tissue in contact with the water. Discs of the same diameter and thickness, and the same number of them, give the same surface area and volume of tissue, so temperature is the only variable that changes. The volume of water and the time must also be the same.', marks: 2 },
      { q: 'Explain why a green filter is used for a red solution, and why a colorimeter is better than judging the colour by eye.', a: 'A red solution looks red because it transmits red light and absorbs green and blue-green light. With a green filter the light reaching the solution is the light the pigment absorbs most strongly, so the absorbance changes most as the pigment concentration changes. With a red filter nearly all the light passes through whatever the concentration. A colorimeter gives a quantitative (numerical) reading, so it is objective, can detect small differences, and allows means and graphs. Judging by eye is subjective and only qualitative.', marks: 4 },
      { q: 'At 60 °C three tubes gave absorbances of 0.66, 0.71 and 0.94. Identify the anomalous result, suggest a cause and calculate the mean that should be plotted.', a: '0.94 is anomalous because it is far from the other two, which agree closely. Possible causes: a damaged or thicker disc, an extra disc, discs not rinsed well, or the tube left in the bath for longer. Leave the anomaly out (and repeat that tube if possible). Mean = (0.66 + 0.71) ÷ 2 = 0.685, which is 0.69 to 2 decimal places.', marks: 3 },
      { q: 'What does the standard deviation of the three readings show, and how are error bars used to compare two temperatures?', a: 'The standard deviation measures the spread of the readings about their mean: a small value means the repeats agree closely, so the mean is more reliable. Error bars of ± 1 standard deviation (some courses use ± 2) are drawn above and below each mean. If the bars for two temperatures do not overlap, the difference between the means is likely to be real. If they overlap, the difference may be due to chance.', marks: 3 }
    ]);

    ui(); sync();
    b.note('Start by cutting the discs with the cork borer, then rinse them until the water stays clear.');
  }
});
})();
