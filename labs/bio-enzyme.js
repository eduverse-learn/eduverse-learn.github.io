/* EduVerse lab: enzyme activity. Amylase and starch followed with iodine on a spotting tile, at a temperature
   or a pH the student chooses. A Level adds Q10 and a second enzyme: catalase and hydrogen peroxide with a gas syringe
   (initial rate from the tangent, effect of substrate concentration, Vmax and Km). */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-enzyme',
  title: 'Enzyme activity',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Find how temperature and pH affect the rate at which amylase breaks down starch, and find the optimum temperature and the optimum pH.', a: 'Investigate the effect of temperature and pH on the rate of the reaction catalysed by amylase, and the effect of substrate concentration on the initial rate of the reaction catalysed by catalase.' },
  theory: { o: 'Amylase is an enzyme that breaks down starch to maltose. Iodine solution turns blue-black when starch is present and stays orange-brown when the starch has all gone. A faster reaction takes less time, so rate = 1000 ÷ time.', a: 'The rate depends on how often substrate molecules collide with active sites and form enzyme–substrate complexes. For amylase, rate = 1000 ÷ t, where t is the time for the starch to disappear. The temperature coefficient Q<sub>10</sub> = rate at (T + 10) °C ÷ rate at T °C. Catalase breaks down hydrogen peroxide: 2H<sub>2</sub>O<sub>2</sub> → 2H<sub>2</sub>O + O<sub>2</sub>.' },
  apparatus: { o: ['starch suspension and amylase solution', 'buffer solutions, pH 3 to pH 10', 'water bath with a thermostat, and a thermometer', 'boiling tubes and syringes', 'white spotting tile, iodine solution and a dropping pipette', 'stop clock'], a: ['starch suspension and amylase solution', 'buffer solutions, pH 3 to pH 10', 'water bath with a thermostat, and a thermometer', 'white spotting tile, iodine solution and a dropping pipette', 'catalase solution and hydrogen peroxide solutions, 0.2 to 1.6 mol dm⁻³', 'conical flask with bung and delivery tube, and a 100 cm³ gas syringe', 'stop clock'] },
  method: { o: ['Choose what to investigate: temperature or pH. Keep the other one the same in every run.', 'Set the thermostat, or choose the buffer. Leave the tube of starch and buffer and the tube of amylase in the water bath until the thermometer reading is steady.', 'Mix the amylase with the starch and start the clock.', 'Every 30 s, take a drop of the mixture and add it to a new well of iodine solution on the tile.', 'Blue-black shows that starch is still present. The first sample that leaves the iodine orange-brown shows that the starch has gone: record that time. If starch is still present after 10 minutes, record “not complete”.', 'Use at least six temperatures (or pH values), repeat each one, and plot rate against temperature (or pH).'], a: ['Amylase: choose temperature or pH as the independent variable. Leave the tubes in the water bath until the thermometer reading is steady.', 'Mix the amylase with the starch and start the clock. Every 30 s, add a drop of the mixture to a new well of iodine solution.', 'Record the time of the first sample that leaves the iodine orange-brown. If starch is still present after 10 minutes, record “not complete”.', 'Use at least six values with repeats. Plot rate against temperature (or pH) and work out Q₁₀ below the optimum.', 'Catalase: choose a concentration of hydrogen peroxide, add it to the catalase solution and read the gas syringe every 10 s.', 'The initial rate is the gradient of the tangent to the curve at time 0. Find it for at least five concentrations and plot initial rate against concentration.'] },
  safety: { o: ['Wear eye protection. Iodine solution stains skin and clothes.', 'Take care with water above 60 °C: it can scald.', 'Use a new well of iodine for every sample and rinse the pipette between runs.', 'Keep the tubes in the water bath during the whole run so that the temperature stays the same.'], a: ['Wear eye protection. Hydrogen peroxide is an irritant and iodine solution stains: wipe up spills at once.', 'Take care with water above 60 °C: it can scald.', 'Use a new well of iodine for every sample and rinse the pipette between runs.', 'Check that the bung and the gas syringe are airtight, and that the plunger moves freely.'] },
  setup: function (b, ctx) {
    var C = b.col, A = b.art, adv = b.level === 'a', main = ctx && ctx.frame && ctx.frame.main;
    var ROOM = 20, LIMIT = 600, VMAX = 1.2, KM = 0.4, CATMAX = 90;
    var mode = 'T', setT = ROOM, bathT = ROOM, tubeT = ROOM, pH = 7, conc = 0.8, state = 'ready', run = null, lastDraw = 0, heating = false, nextAuto = 0, dropK = 0;
    /* relative rate constant of the amylase: doubles every 10 °C, falls steeply as the enzyme denatures, and has a pH optimum close to 7 */
    function kAmy(T, ph) { return Math.pow(2, (T - 37) / 10) / (1 + Math.exp((T - 44) / 3)) * Math.exp(-Math.pow((ph - 6.9) / 1.8, 2)) / 73; }
    function mixCol(p, q, k) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(p[i] + (q[i] - p[i]) * k); }).join(',') + ')'; }
    var BLUE = [20, 22, 46], BROWN = [104, 52, 38], IOD = [206, 130, 42];
    function wellCol(r) { return r <= 0 ? mixCol(IOD, IOD, 0) : r >= 0.3 ? mixCol(BLUE, BLUE, 0) : mixCol(BROWN, BLUE, r / 0.3); }
    function note(h, k) { b.note(h, k); }
    function warm() { if (bathT !== setT || tubeT !== setT) { heating = true; b.animate(true); } }
    function thermal(t) {
      var dt = lastDraw ? Math.min(0.1, t - lastDraw) : 0; lastDraw = t;
      if (dt > 0) { bathT += (setT - bathT) * (1 - Math.exp(-dt / 0.7)); tubeT += (bathT - tubeT) * (1 - Math.exp(-dt / 1.6)); }
      if (Math.abs(bathT - setT) < 0.05) bathT = setT;
      if (bathT === setT && Math.abs(tubeT - setT) < 0.2) tubeT = setT;
      if (heating && bathT === setT && tubeT === setT) { heating = false; b.animate(false); if (state === 'ready' && mode !== 'cat') note('The thermometer is steady at ' + setT + ' °C. The solutions are at the temperature of the water bath: you can mix them now.', 'ok'); sync(); }
    }

    b.stageSize(640, 400);
    var cMode = b.control({ id: 'mode', label: 'Investigation', type: 'select', value: 'T', options: [['T', 'Amylase: effect of temperature'], ['pH', 'Amylase: effect of pH']].concat(adv ? [['cat', 'Catalase: effect of substrate concentration']] : []), onChange: function (v) { mode = v; if (mode === 'pH') { setT = 35; cTemp.set(35); } if (mode === 'T') { pH = 7; cPH.set(7); } newRun(); showMode(); } });
    var cTemp = b.control({ id: 'temp', label: 'Thermostat of the water bath', type: 'range', min: 10, max: 80, step: 5, value: ROOM, unit: '°C', onChange: function (v) { setT = v; if (state !== 'ready') newRun(); else { note(''); warm(); } } });
    var cPH = b.control({ id: 'ph', label: 'Buffer solution', type: 'select', value: 7, options: [3, 4, 5, 6, 7, 8, 9, 10].map(function (p) { return [p, 'pH ' + p]; }), onChange: function (v) { pH = v; if (state !== 'ready') newRun(); } });
    var cConc = adv ? b.control({ id: 'conc', label: 'Concentration of hydrogen peroxide', type: 'range', min: 0.2, max: 1.6, step: 0.2, value: 0.8, unit: 'mol dm⁻³', dp: 1, onChange: function (v) { conc = v; if (state !== 'ready') newRun(); } }) : null;
    var cBoil = b.control({ id: 'boiled', label: 'Control: use boiled and cooled amylase', type: 'toggle', value: false, onChange: function () { if (state !== 'ready') newRun(); } });
    var cAuto = b.control({ id: 'auto', label: 'Take a sample for me every 30 s', type: 'toggle', value: false });
    var cAutoC = adv ? b.control({ id: 'autoc', label: 'Read the gas syringe for me every 10 s', type: 'toggle', value: false }) : null;

    /* ---------- the drawing ---------- */
    function drawAmylase(g) {
      var mixed = !!run, r = run ? Math.max(0, 1 - run.p) : 1, i, k = Math.max(0, Math.min(1, (bathT - 10) / 70));
      A.meter(g, 20, 10, { label: 'THERMOSTAT', value: setT.toFixed(0), unit: '°C', w: 100 });
      A.meter(g, 128, 10, { label: 'BUFFER', value: 'pH ' + pH, w: 84 });
      A.meter(g, 220, 10, { label: 'LAB CLOCK / s', value: Math.floor(clockA.t()), w: 92, color: clockA.running() ? C.ok : C.teal });
      /* water bath */
      A.rect(g, 24, 206, 172, 142, 'rgba(' + Math.round(90 + 150 * k) + ',' + Math.round(170 - 60 * k) + ',' + Math.round(255 - 150 * k) + ',.26)');
      A.line(g, [[22, 190], [22, 350], [198, 350], [198, 190]], C.glass, 2.4);
      A.rect(g, 150, 336, 40, 8, bathT < setT - 0.05 ? C.bad : C.dark, C.rim, 2); A.label(g, 'heater', 170, 326, { align: 'center', size: 10 });
      if (setT < ROOM) for (i = 0; i < 4; i++) A.rect(g, 30 + i * 43 + (i % 2) * 6, 200 + (i % 2) * 3, 13, 13, 'rgba(235,245,255,.55)', 'rgba(255,255,255,.6)', 2);
      if (setT < ROOM) A.label(g, 'ice', 186, 198, { align: 'right', size: 10 });
      A.label(g, 'water bath', 110, 362, { align: 'center', size: 11 });
      /* the two tubes and the thermometer */
      A.tube(g, 58, 132, 34, 196, { level: mixed ? 0.5 : 0.36, liquid: 'rgba(238,236,222,' + (mixed ? 0.14 + 0.4 * r : 0.55).toFixed(2) + ')' });
      A.tube(g, 124, 132, 34, 196, { level: mixed ? 0 : 0.16, liquid: 'rgba(236,214,150,.45)' });
      A.thermometer(g, 75, 78, 240, { min: 0, max: 100, t: tubeT });
      A.label(g, mixed ? 'starch, buffer\nand amylase' : 'starch\nand buffer', 75, 376, { align: 'center', size: 10, color: C.ink });
      A.label(g, mixed ? 'empty' : (cBoil() ? 'boiled\namylase' : 'amylase'), 141, 376, { align: 'center', size: 10, color: C.ink });
      A.leader(g, 'thermometer', 104, 90, 79, 96, { size: 10 });
      A.zoom(g, 214, 112, { value: tubeT, minor: 1, major: 10, unit: '°C', title: 'Thermometer', h: 170 });
      if (heating) A.label(g, tubeT < setT ? 'warming up' : 'cooling down', 262, 296, { align: 'center', size: 11, color: C.gold });
      /* spotting tile */
      A.label(g, 'White spotting tile: a drop of iodine solution in each well', 326, 72, { size: 11 });
      A.rect(g, 326, 84, 300, 262, 'rgba(232,234,226,.92)', C.rim, 10);
      for (i = 0; i < 24; i++) {
        var cx = 354 + (i % 6) * 49, cy = 118 + Math.floor(i / 6) * 61, w = run && run.wells[i];
        A.circle(g, cx, cy, 16, 'rgba(0,0,0,.08)', 'rgba(0,0,0,.28)');
        if (w) { A.circle(g, cx, cy, 11.5, wellCol(w.r)); A.label(g, w.t + ' s', cx, cy + 26, { align: 'center', size: 10, color: '#10141a', bold: true }); }
        else A.circle(g, cx, cy, 7, 'rgba(206,130,42,.85)');
        if (w && dropK > 0 && i === run.wells.length - 1) { A.rect(g, cx - 2.5, cy - 46 - 10 * dropK, 5, 26, 'rgba(120,130,140,.9)', '#10141a', 2); A.drop(g, cx, cy - 12 - 6 * dropK, wellCol(1)); }
      }
      A.circle(g, 334, 366, 6, wellCol(1), C.rim); A.label(g, 'blue-black: starch present', 346, 366, { size: 11 });
      A.circle(g, 498, 366, 6, wellCol(0), C.rim); A.label(g, 'orange-brown: no starch', 510, 366, { size: 11 });
    }
    function drawCatalase(g, t) {
      var V = run ? run.V : 0, px = 254 + 3 * V, added = !!run;
      A.meter(g, 20, 10, { label: 'H₂O₂ / mol dm⁻³', value: conc.toFixed(1), w: 118 });
      A.meter(g, 146, 10, { label: 'LAB CLOCK / s', value: Math.floor(clockC.t()), w: 92, color: clockC.running() ? C.ok : C.teal });
      A.label(g, 'room temperature, 25 °C', 250, 33, { size: 11 });
      /* conical flask, bung, delivery tube and the small syringe of hydrogen peroxide */
      A.flask(g, 60, 204, 110, 150, { level: added ? 0.5 : 0.34, liquid: 'rgba(226,206,150,.4)' });
      if (state === 'running' && run && run.x < 0.995) A.bubbles(g, 72, 300, 86, 50, 9, t);
      A.rect(g, 97, 196, 36, 14, C.wood, null, 3);
      A.line(g, [[108, 214], [108, 148], [240, 148]], C.glass, 3);
      A.rect(g, 120, 130, 10, 66, 'rgba(255,255,255,.05)', C.glass, 2);
      if (!added) A.rect(g, 122, 150, 6, 44, C.water);
      A.rect(g, 123, (added ? 186 : 104), 4, 46, C.metal); A.rect(g, 118, (added ? 182 : 100), 14, 4, C.metal);
      A.leader(g, 'syringe of hydrogen peroxide', 146, 116, 131, 138, { size: 10 });
      A.label(g, added ? 'catalase and\nhydrogen peroxide' : 'catalase solution', 115, 370, { align: 'center', size: 11, color: C.ink });
      A.label(g, 'delivery tube', 176, 138, { align: 'center', size: 10 });
      /* gas syringe: 3 units of length for each cm³ */
      A.rect(g, 240, 143, 14, 10, 'rgba(255,255,255,.05)', C.glass);
      A.rect(g, 254, 130, px - 254, 36, 'rgba(200,228,255,.10)');
      A.rect(g, 254, 130, 312, 36, null, C.glass, 4);
      A.rect(g, px, 132, 8, 32, C.metal, null, 2); A.rect(g, px + 8, 143, 64, 10, 'rgba(154,164,176,.7)'); A.rect(g, px + 72, 134, 6, 28, C.metal, null, 2);
      for (var v = 0; v <= 100; v += 10) { A.line(g, [[254 + 3 * v, 166], [254 + 3 * v, 173]], C.dim, 1); if (v % 20 === 0) A.label(g, String(v), 254 + 3 * v, 182, { align: 'center', size: 10 }); }
      A.label(g, 'gas syringe / cm³', 404, 198, { align: 'center', size: 11 });
      A.label(g, 'oxygen', 262, 120, { size: 10 });
      A.zoom(g, 420, 234, { value: V, minor: 1, major: 10, unit: 'cm³', title: 'Gas syringe scale', h: 150 });
      A.label(g, 'Read the scale at the\nfront edge of the plunger.', 526, 300, { size: 10 });
    }

    /* ---------- running an experiment ---------- */
    function newRun() {
      run = null; state = 'ready'; clockA.reset(); if (clockC) clockC.reset();
      tubeT = ROOM; note(mode === 'cat' ? '' : tubeT === setT && bathT === setT ? '' : 'Fresh tubes of starch and amylase are in the water bath. Wait until the thermometer reading is steady before you mix them.');
      warm(); sync(); if (adv) drawCat();
    }
    function sample() {
      if (!run || (state !== 'running' && state !== 'limit')) return;
      var t = Math.round(clockA.t()), r = Math.max(0, 1 - run.p), last = run.wells[run.wells.length - 1];
      if (last && last.t === t) return;
      if (run.wells.length >= 24) { note('Every well on the tile has been used. One sample every 30 s is enough for 10 minutes. Set up a new run.', 'bad'); return; }
      run.wells.push({ t: t, r: r });
      dropK = 1; b.tween(260, function (k) { dropK = 1 - k; }, function () { dropK = 0; });
      if (r <= 0) { run.endT = t; clockA.pause(); state = 'done'; note('The sample taken at ' + t + ' s left the iodine orange-brown, so no starch is left. Record the result.', 'ok'); }
      else if (state === 'limit') note('10 minutes have passed and the iodine still turns blue-black: starch is still present. Record the result as “not complete”.', 'gold');
      else if (r < 0.3) note('This sample turned the iodine brown-black, not full blue-black. Most of the starch has gone: keep sampling.');
      sync();
    }
    function reading() {
      if (!run || state !== 'running') return;
      var t = Math.round(clockC.t()), last = run.pts[run.pts.length - 1], v;
      if (last && last[0] === t) return;
      v = Math.min(100, Math.max(last ? last[1] : 0, Math.round((run.V + b.noise(0.25)) * 2) / 2));
      run.pts.push([t, v]);
      if (run.V >= 99.5) note('The gas syringe is full. Record the initial rate from the readings you have.', 'gold');
      sync(); drawCat();
    }
    var btnGo = b.action('Mix and start the clock', function () {
      if (state !== 'ready') { var was = state; newRun(); if (was === 'running') note('The run was stopped and the tubes were replaced with fresh ones.'); return; }
      if (mode === 'cat') {
        run = { c: conc, fac: 1 + Math.max(-0.07, Math.min(0.07, b.noise(0.03))), x: 0, V: 0, pts: [[0, 0]] };
        state = 'running'; nextAuto = 10; clockC.reset(); clockC.start();
        note('The hydrogen peroxide has been added and the clock is running, 5 times faster than real time. Read the gas syringe every 10 s.');
      } else {
        run = { mode: mode, T: Math.round(tubeT * 2) / 2, pH: pH, ctl: cBoil() ? 1 : 0, fac: 1 + Math.max(-0.14, Math.min(0.14, b.noise(0.06))), p: 0, wells: [], endT: null };
        state = 'running'; nextAuto = 30; clockA.reset(); clockA.start();
        if (Math.abs(tubeT - setT) > 1) note('You mixed the solutions before they reached the temperature of the water bath: the thermometer read ' + run.T.toFixed(1) + ' °C and the bath is set to ' + setT + ' °C. The temperature will change during the reaction. Stop this run and repeat it.', 'bad');
        else note('The amylase and starch are mixed and the clock is running, 15 times faster than real time. Take a sample every 30 s.');
      }
      sync(); if (adv) drawCat();
    }, { gold: true, id: 'go' });
    var btnSample = b.action('Take a sample', function () { if (mode === 'cat') reading(); else sample(); }, { id: 'sample' });
    var btnRec = b.action('Record the result', function () {
      if (mode === 'cat') {
        var v0 = tangent(run.pts);
        if (v0 == null) { note('Take at least three readings in the first 30 s, so that the tangent at time 0 can be drawn.', 'bad'); return; }
        clockC.pause(); cat.runs.push({ c: run.c, v0: v0, pts: run.pts.slice(0, 30) }); cat.shown = cat.runs.length - 1; saveCat(); state = 'recorded';
        note('Initial rate = gradient of the tangent at time 0 = ' + v0.toFixed(2) + ' cm³ s⁻¹. The tangent is drawn on the graph. Set up a new run at another concentration.', 'ok');
        sync(); drawCat(); return;
      }
      if (state === 'limit') {
        var last = run.wells[run.wells.length - 1];
        if (!last || last.t < LIMIT - 5) { note('Test a final sample at 10 minutes to check whether any starch is left.', 'bad'); return; }
      }
      if (b.record({ T: run.T, pH: run.pH, t: state === 'done' ? run.endT : 'not complete' + (run.ctl ? ' (boiled amylase control)' : ''), mode: run.mode, ctl: run.ctl }) === false) return;
      note(state === 'done' ? 'Recorded: the starch had gone after ' + run.endT + ' s. Set up a new run. Repeat each ' + (mode === 'T' ? 'temperature' : 'pH') + ' to check your result.' : 'Recorded as “not complete”. The rate is taken as 0.', 'ok');
      state = 'recorded'; sync();
    }, { id: 'rec' });
    var clockA = b.timer({ label: adv ? 'Amylase clock' : 'Lab clock', speed: 15, max: LIMIT,
      onTick: function (t, dt) { if (!run || run.wells == null) return; if (state === 'running') run.p += kAmy(tubeT, run.pH) * run.fac * dt * (run.ctl ? 0 : 1); if (cAuto() && t >= nextAuto - 1e-6) { nextAuto += 30; sample(); } },
      onEnd: function () { if (state !== 'running') return; state = 'limit'; note('10 minutes have passed. Test one more sample now to check whether any starch is left.', 'gold'); sync(); } });
    var clockC = adv ? b.timer({ label: 'Catalase clock', speed: 5, max: CATMAX,
      onTick: function (t, dt) { if (!run || run.pts == null || state !== 'running') return; var S = run.c * (1 - run.x); run.x = Math.min(1, run.x + dt * VMAX * run.fac * S / (KM + S) / (60 * run.c)); run.V = Math.min(100, 60 * run.c * run.x); if (cAutoC() && t >= nextAuto - 1e-6) { nextAuto += 10; reading(); } },
      onEnd: function () { if (state !== 'running') return; if (cAutoC()) reading(); state = 'limit'; note('90 s have passed. Record the initial rate for this run.', 'gold'); sync(); } }) : null;

    b.draw(function (g, t) { thermal(t); if (mode === 'cat') drawCatalase(g, t); else drawAmylase(g); });
    function show(get, on) { if (get) get.el.parentNode.style.display = on ? '' : 'none'; }
    function showMode() {
      var c = mode === 'cat', reads = main ? main.querySelectorAll('.lbRead') : [];
      show(cTemp, !c); show(cPH, !c); show(cBoil, !c); show(cAuto, !c); show(cConc, c); show(cAutoC, c);
      if (adv && reads.length > 1) { reads[0].style.display = c ? 'none' : ''; reads[1].style.display = c ? '' : 'none'; }
      kitBoxes.forEach(function (x) { x.style.display = c ? 'none' : ''; }); catBoxes.forEach(function (x) { x.style.display = c ? '' : 'none'; });
      sync();
    }
    function sync() {
      var c = mode === 'cat', busy = state === 'running';
      cMode.disable(busy); cTemp.disable(busy || mode === 'pH'); cPH.disable(busy || mode === 'T'); cBoil.disable(busy); if (cConc) cConc.disable(busy);
      btnGo.textContent = state === 'ready' ? (c ? 'Add the hydrogen peroxide and start the clock' : 'Mix and start the clock') : busy ? 'Stop this run' : 'Set up a new run';
      btnSample.textContent = c ? 'Read the gas syringe' : 'Take a sample';
      btnRec.textContent = c ? 'Record the initial rate' : 'Record the result';
      btnSample.disabled = c ? !busy : !(busy || state === 'limit');
      btnRec.disabled = c ? !(run && run.pts && run.pts.length >= 4 && (busy || state === 'limit')) : !(state === 'done' || state === 'limit');
      btnGo.classList.toggle('gold', state === 'ready' || state === 'recorded'); btnRec.classList.toggle('gold', !btnRec.disabled && (state === 'done' || state === 'limit'));
    }

    /* ---------- amylase: table, graphs and conclusion ---------- */
    b.table({ columns: [
      { id: 'T', head: 'Temperature / °C', dp: 1, read: { tol: 0.5, hint: 'Each small division on the thermometer is 1 °C. Read the level to the nearest half division.' } },
      { id: 'pH', head: 'pH', dp: 0 },
      { id: 't', head: 'Time for starch to disappear / s', text: true },
      { id: 'rate', head: 'Rate, 1000 ÷ t / s⁻¹', dp: 1, calc: function (r) { var t = typeof r.t === 'number' ? r.t : parseFloat(r.t); return isFinite(t) && t > 0 ? 1000 / t : (r.t ? 0 : NaN); } }
    ], empty: 'No results yet. Mix the amylase and starch, take samples until the iodine stays orange-brown, then record the result.' });
    /* mean rate for each temperature (or pH) tested, in order */
    function groups(rows, m) {
      var by = {}, out = [];
      rows.forEach(function (r) { var x = parseFloat(m === 'T' ? r.T : r.pH); if (r.mode !== m || r.ctl || !isFinite(x) || !isFinite(r.rate)) return; var k = x.toFixed(1); if (!by[k]) { by[k] = { x: x, s: 0, n: 0 }; out.push(by[k]); } by[k].s += r.rate; by[k].n++; });
      out.forEach(function (o) { o.y = o.s / o.n; });
      return out.sort(function (p, q) { return p.x - q.x; });
    }
    function meanOf(m) { return function (r) { var x = parseFloat(m === 'T' ? r.T : r.pH), o = groups(b.rows(), m).filter(function (q) { return Math.abs(q.x - x) < 0.05; })[0]; return o ? o.y : NaN; }; }
    b.graph({ title: 'Graph of rate against temperature', x: 'T', y: meanOf('T'), xLabel: 'temperature / °C', yLabel: 'mean rate, 1000 ÷ t / s⁻¹', fit: 'smooth', zeroX: false, filter: function (r) { return r.mode === 'T' && !r.ctl; } });
    b.graph({ title: 'Graph of rate against pH', x: 'pH', y: meanOf('pH'), xLabel: 'pH', yLabel: 'mean rate, 1000 ÷ t / s⁻¹', fit: 'smooth', zeroX: false, filter: function (r) { return r.mode === 'pH' && !r.ctl; } });
    function optimum(gs) {
      var max = 0, best = []; gs.forEach(function (o) { if (o.y > max) max = o.y; });
      if (!(max > 0)) return null;
      best = gs.filter(function (o) { return o.y >= max * 0.995; });
      return { lo: best[0].x, hi: best[best.length - 1].x, mid: (best[0].x + best[best.length - 1].x) / 2, edge: best[0].x === gs[0].x || best[best.length - 1].x === gs[gs.length - 1].x };
    }
    b.conclusion(function (rows) {
      var gT = groups(rows, 'T'), gP = groups(rows, 'pH'), h = '', o, dead, q = [], i, j;
      if (gT.length >= 3) {
        o = optimum(gT);
        if (!o) h += '<b>Temperature.</b> None of your runs was complete, so no rate could be worked out. Test temperatures between 20 °C and 50 °C. ';
        else {
          h += '<b>Temperature.</b> Your highest rate was ' + (o.lo === o.hi ? 'at <b>' + o.lo.toFixed(0) + ' °C</b>' : 'the same from <b>' + o.lo.toFixed(0) + ' °C to ' + o.hi.toFixed(0) + ' °C</b>') + ', so your results put the optimum temperature of this amylase close to ' + o.mid.toFixed(0) + ' °C. ';
          if (o.edge) h += 'This is at the end of the range you tested, so the true optimum may lie outside it: test more temperatures on both sides. ';
          else h += (o.mid >= 33 && o.mid <= 43 ? 'This agrees with the expected optimum of about 37 to 40 °C. ' : 'The expected optimum is about 37 to 40 °C: test more temperatures between 30 °C and 45 °C and repeat your runs. ');
          h += adv ? 'Below the optimum, a higher temperature gives the enzyme and substrate molecules more kinetic energy. They collide more often, so more enzyme–substrate complexes form each second. Above the optimum, the hydrogen bonds and ionic bonds that hold the tertiary structure break. The active site changes shape and is no longer complementary to the substrate: the enzyme is denatured. '
            : 'Below the optimum, a higher temperature gives the molecules more kinetic energy, so the starch molecules collide with the active sites of the amylase more often and the reaction is faster. Above the optimum, the shape of the active site changes and the starch no longer fits: the enzyme is denatured. ';
          dead = gT.filter(function (p) { return p.y === 0 && p.x > o.hi; });
          if (dead.length) h += 'At ' + dead[0].x.toFixed(0) + ' °C' + (dead.length > 1 ? ' and above' : '') + ' the starch was not digested within 10 minutes. ';
          if (adv) {
            for (i = 0; i < gT.length; i++) for (j = i + 1; j < gT.length; j++) if (Math.abs(gT[j].x - gT[i].x - 10) < 0.6 && gT[i].y > 0 && gT[j].y > 0 && gT[j].x <= o.lo + 0.6) q.push('Q₁₀ from ' + gT[i].x.toFixed(0) + ' °C to ' + gT[j].x.toFixed(0) + ' °C = ' + gT[j].y.toFixed(1) + ' ÷ ' + gT[i].y.toFixed(1) + ' = <b>' + (gT[j].y / gT[i].y).toFixed(1) + '</b>');
            h += q.length ? q.slice(0, 3).join('; ') + '. A Q₁₀ of about 2 means that the rate doubles for each 10 °C rise below the optimum. ' : 'To find Q₁₀, test two temperatures 10 °C apart below the optimum. ';
          }
        }
      }
      if (gP.length >= 3) {
        o = optimum(gP);
        if (h) h += '<br><br>';
        if (!o) h += '<b>pH.</b> None of your runs was complete, so no rate could be worked out. Test pH values between 5 and 9.';
        else {
          h += '<b>pH.</b> Your highest rate was ' + (o.lo === o.hi ? 'at <b>pH ' + o.lo.toFixed(0) + '</b>' : 'the same from <b>pH ' + o.lo.toFixed(0) + ' to pH ' + o.hi.toFixed(0) + '</b>') + ', so your results put the optimum pH of this amylase close to ' + (o.lo === o.hi ? o.mid.toFixed(0) : o.mid.toFixed(1)) + '. ';
          if (o.edge) h += 'This is at the end of the range you tested: test more pH values on both sides. ';
          else h += (o.mid >= 6.4 && o.mid <= 7.6 ? 'This agrees with the expected optimum of about pH 7. ' : 'The expected optimum is about pH 7: repeat the runs between pH 6 and pH 8. ');
          h += adv ? 'Away from the optimum, the changed concentration of hydrogen ions alters the charges on the R groups of amino acids at the active site and disrupts ionic and hydrogen bonds. The substrate binds less well, and at extreme pH the enzyme is denatured.'
            : 'At a pH above or below the optimum the shape of the active site changes, so the starch fits less well and the reaction is slower. At a pH far from the optimum the enzyme is denatured.';
        }
      }
      return h || '<span class="muted">Record results for at least three temperatures (or three pH values). The optimum from your own data then appears here.</span>';
    });
    var kitBoxes = [], catBoxes = [];
    if (main) { var tb = main.querySelector('.lbTable'); if (tb && tb.closest) kitBoxes.push(tb.closest('.lbBox')); [].forEach.call(main.querySelectorAll('canvas.lbGraph'), function (cv) { kitBoxes.push(cv.parentNode); }); }
    if (main) { var st = document.createElement('style'); st.textContent = '#lbMain .lbTable th{white-space:normal;min-width:70px}'; main.appendChild(st); }

    /* ---------- catalase (A Level): own tables and graphs, built in panels ---------- */
    var cat = { runs: [], shown: -1 }, pRun = null, pRate = null, CKEY = 'ev_lab_bio_enzyme_cat';
    function saveCat() { try { localStorage.setItem(CKEY, JSON.stringify(cat.runs.slice(-40))); } catch (e) {} }
    /* gradient at time 0 of the best curve V = a t + b t² through the readings of the first 30 s */
    function tangent(pts) {
      var p = pts.filter(function (q) { return q[0] > 0 && q[0] <= 31; }), s11 = 0, s12 = 0, s22 = 0, y1 = 0, y2 = 0, d;
      if (p.length < 3) return null;
      p.forEach(function (q) { var t = q[0], v = q[1]; s11 += t * t; s12 += t * t * t; s22 += t * t * t * t; y1 += t * v; y2 += t * t * v; });
      d = s11 * s22 - s12 * s12; if (Math.abs(d) < 1e-9) return null;
      return Math.max(0, (y1 * s22 - y2 * s12) / d);
    }
    function catMeans() {
      var by = {}, out = [];
      cat.runs.forEach(function (r) { var k = r.c.toFixed(2); if (!by[k]) { by[k] = { c: r.c, s: 0, n: 0 }; out.push(by[k]); } by[k].s += r.v0; by[k].n++; });
      out.forEach(function (o) { o.v = o.s / o.n; });
      return out.sort(function (p, q) { return p.c - q.c; });
    }
    /* least-squares fit of v = Vmax c ÷ (Km + c) */
    function fitMM(ms) {
      var best = null, km, a, bb, f, sse;
      for (km = 0.02; km <= 4; km += 0.01) {
        a = 0; bb = 0; sse = 0;
        ms.forEach(function (o) { f = o.c / (km + o.c); a += o.v * f; bb += f * f; });
        ms.forEach(function (o) { f = o.c / (km + o.c); sse += Math.pow(o.v - a / bb * f, 2); });
        if (!best || sse < best.sse) best = { sse: sse, km: km, vmax: a / bb };
      }
      return best;
    }
    function drawCat() {
      if (!pRun) return;
      var pts = run && run.pts ? run.pts : (cat.runs[cat.shown] ? cat.runs[cat.shown].pts : []), series = [], seen = {}, i, r, shown = cat.runs[cat.shown], ms = catMeans(), h, fit, top;
      h = '<div class="lbScroll" style="max-height:230px"><table class="lbTable"><tr><th>Time /&nbsp;s</th><th>Volume of oxygen /&nbsp;cm³</th></tr>';
      pts.forEach(function (p) { h += '<tr><td>' + p[0] + '</td><td>' + p[1].toFixed(1) + '</td></tr>'; });
      if (!pts.length) h += '<tr><td colspan="2" class="muted" style="white-space:normal">No readings yet. Add the hydrogen peroxide, then read the gas syringe every 10 s.</td></tr>';
      pRun.querySelector('[data-t]').innerHTML = h + '</table></div>';
      for (i = cat.runs.length - 1; i >= 0 && series.length < 5; i--) { r = cat.runs[i]; if (seen[r.c.toFixed(2)]) continue; seen[r.c.toFixed(2)] = 1; series.unshift({ name: r.c.toFixed(1) + ' mol dm⁻³', pts: r.pts.map(function (p) { return { x: p[0], y: p[1] }; }) }); }
      series.sort(function (p, q) { return parseFloat(p.name) - parseFloat(q.name); });
      if (run && run.pts) series.push({ name: 'this run, ' + run.c.toFixed(1) + ' mol dm⁻³', pts: run.pts.map(function (p) { return { x: p[0], y: p[1] }; }) });
      else if (shown && shown.v0 > 0) { top = Math.max.apply(null, cat.runs.map(function (q) { return q.pts[q.pts.length - 1][1]; })); series.push({ name: 'tangent at time 0, ' + shown.c.toFixed(1) + ' mol dm⁻³', pts: [{ x: 0, y: 0 }, { x: Math.min(CATMAX, top / shown.v0), y: Math.min(CATMAX, top / shown.v0) * shown.v0 }] }); }
      if (!series.length) series = [{ name: '', pts: [] }];
      L.plot(pRun.querySelector('canvas'), series, { xLabel: 'time / s', yLabel: 'volume of oxygen / cm³', fit: 'smooth' });
      h = '<div class="lbScroll" style="max-height:230px"><table class="lbTable"><tr><th>Concentration of hydrogen peroxide /&nbsp;mol&nbsp;dm⁻³</th><th>Initial rate /&nbsp;cm³&nbsp;s⁻¹</th><th></th></tr>';
      cat.runs.forEach(function (q, k) { h += '<tr><td>' + q.c.toFixed(1) + '</td><td>' + q.v0.toFixed(2) + '</td><td><button type="button" class="x" data-del="' + k + '" aria-label="Delete this row" title="Delete this row">✕</button></td></tr>'; });
      if (!cat.runs.length) h += '<tr><td colspan="3" class="muted" style="white-space:normal">No initial rates yet. A row is added each time you record the initial rate of a run.</td></tr>';
      pRate.querySelector('[data-t]').innerHTML = h + '</table></div>';
      L.plot(pRate.querySelector('canvas'), [{ name: '', pts: ms.map(function (o) { return { x: o.c, y: o.v }; }) }], { xLabel: 'concentration of hydrogen peroxide / mol dm⁻³', yLabel: 'mean initial rate / cm³ s⁻¹', fit: 'smooth' });
      if (ms.length < 4) h = '<span class="muted">Record the initial rate for at least four concentrations of hydrogen peroxide. Your conclusion then appears here.</span>';
      else {
        fit = fitMM(ms);
        h = 'The initial rate rises as the concentration of hydrogen peroxide rises, but by less and less. At low concentrations many active sites are empty, so the substrate concentration limits the rate: more substrate means more enzyme–substrate complexes each second. At high concentrations nearly all the active sites are occupied at any moment (the enzyme is saturated), so the rate approaches its maximum, V<sub>max</sub>, and the enzyme concentration limits the rate. ';
        if (fit && fit.km > 0.05 && fit.km < 3 && ms[ms.length - 1].c >= fit.km) h += 'The curve that fits your results best levels off at V<sub>max</sub> ≈ <b>' + b.sig(fit.vmax, 2) + ' cm³ s⁻¹</b>. K<sub>m</sub> is the substrate concentration that gives half of V<sub>max</sub>: K<sub>m</sub> ≈ <b>' + b.sig(fit.km, 2) + ' mol dm⁻³</b>. A low K<sub>m</sub> shows that an enzyme has a high affinity for its substrate.';
        else h += 'Your results do not yet level off clearly, so V<sub>max</sub> and K<sub>m</sub> cannot be estimated. K<sub>m</sub> is the substrate concentration that gives half of V<sub>max</sub>. Test higher and lower concentrations.';
      }
      pRate.querySelector('[data-c]').innerHTML = h;
    }
    if (adv) {
      try { var sv = JSON.parse(localStorage.getItem(CKEY) || '[]'); if (Array.isArray(sv)) cat.runs = sv.filter(function (r) { return r && isFinite(r.c) && isFinite(r.v0) && Array.isArray(r.pts) && r.pts.length; }); } catch (e) {}
      cat.shown = cat.runs.length - 1;
      pRun = b.panel('Catalase: volume of oxygen against time');
      pRun.innerHTML = '<div data-t></div><canvas class="lbGraph" aria-label="Graph of volume of oxygen against time"></canvas>';
      pRate = b.panel('Catalase: initial rate against concentration');
      pRate.innerHTML = '<div data-t></div><canvas class="lbGraph" aria-label="Graph of initial rate against concentration of hydrogen peroxide"></canvas><p class="lbResult" data-c></p><div class="lbActions"><button type="button" class="btn sm" data-clear>Clear the catalase results</button></div>';
      pRate.addEventListener('click', function (e) {
        var x = e.target.closest ? e.target.closest('[data-del]') : null;
        if (x) { cat.runs.splice(parseInt(x.getAttribute('data-del'), 10), 1); cat.shown = cat.runs.length - 1; saveCat(); drawCat(); }
        else if (e.target.hasAttribute && e.target.hasAttribute('data-clear')) { cat.runs = []; cat.shown = -1; saveCat(); drawCat(); }
      });
      catBoxes = [pRun.parentNode, pRate.parentNode];
      drawCat();
    }

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 40, y: 90, w: 150, h: 260, tip: 'Touch to mix and start the clock', onTap: function () { tapBtn('go'); } });
    b.hotspot({ x: 326, y: 84, w: 300, h: 262, tip: 'Touch the tile to take a sample', onTap: function () { tapBtn('sample'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'rate', q: 'Rate of reaction (1000 ÷ t) for the first timed row of your table', unit: 's⁻¹', dp: 1, tol: 0.04, abs: 0.1, need: 'Record a run in which the starch disappeared first.', answer: function (rows) { var r = rows.filter(function (q) { return parseFloat(q.t) > 0; })[0]; return r ? 1000 / parseFloat(r.t) : null; }, how: 'Rate is proportional to 1 ÷ time for the starch to disappear. Here it is given as 1000 ÷ t.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The end-point is judged from a colour, and samples are taken only at intervals.', ok: 1, why: 'The true time lies somewhere between two samples.' },
        { t: 'The temperature of the mixture may differ from that of the water bath.', ok: 1, why: 'The enzyme is not working at the temperature recorded.' },
        { t: 'The amylase solution may not be the same activity each time.', ok: 1, why: 'Enzyme solutions lose activity as they stand.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Iodine solution was used.', ok: 0, why: 'Iodine is the standard test for starch.' },
        { t: 'A water bath was used.', ok: 0, why: 'A water bath is the right way to control temperature.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Take samples at shorter intervals.', ok: 1, why: 'The time for the starch to disappear is found more precisely.' },
        { t: 'Leave the enzyme and the starch in the water bath separately before mixing.', ok: 1, why: 'Both are at the right temperature when the reaction starts.' },
        { t: 'Use a colorimeter to measure the colour.', ok: 1, why: 'The end-point no longer depends on judgement.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use boiling water for every temperature.', ok: 0, why: 'The enzyme would be denatured.' },
        { t: 'Mix the enzyme and starch before warming them.', ok: 0, why: 'The reaction would start at the wrong temperature.' }
      ] }
    ] });
    b.questions(adv ? [
      { q: 'Explain why the starch and amylase solutions are left separately in the water bath before they are mixed.', a: 'So that both solutions reach the temperature being tested before the reaction starts (they equilibrate). If they were mixed at once, the reaction would begin at a different temperature and the temperature would change during the run, so the time would not be valid for that temperature.', marks: 2 },
      { q: 'A control is set up with amylase that has been boiled and cooled. Explain why.', a: 'Boiling denatures the enzyme. If the starch does not disappear in the control, this shows that the breakdown of starch in the other tubes is caused by the active enzyme and not by the temperature, the buffer or any other substance in the mixture.', marks: 2 },
      { q: 'The end point is judged by eye, once every 30 s. Describe how a colorimeter could be used to improve the precision of the end point.', a: 'Add each sample to a fixed volume of iodine solution and measure its absorbance in a colorimeter that has been set to zero with a blank. Plot absorbance against time. The end point is the time at which the absorbance falls to the value for iodine solution with no starch, which can be read from the curve between samples. The reading is a number, so it does not depend on judging a colour.', marks: 3 },
      { q: 'In the catalase experiment, explain why the initial rate is used, and state what is meant by Vmax and Km.', a: 'The substrate concentration is known only at the start. As the reaction goes on the hydrogen peroxide is used up, so the rate falls. Vmax is the maximum rate, reached when all the active sites are occupied (the enzyme is saturated with substrate). Km is the substrate concentration at which the rate is half of Vmax. A low Km shows a high affinity of the enzyme for its substrate.', marks: 4 }
    ] : [
      { q: 'Why are the starch and amylase solutions left in the water bath before they are mixed?', a: 'So that both solutions reach the temperature being tested before the reaction starts. If they were mixed at once, the reaction would begin at the wrong temperature and the temperature would change during the run.', marks: 2 },
      { q: 'Explain why the starch was not broken down at 80 °C.', a: 'At this temperature the enzyme is denatured. The shape of its active site has changed, so the starch molecules no longer fit into it and cannot be broken down.', marks: 2 },
      { q: 'A control is set up with amylase that has been boiled and cooled. Why?', a: 'Boiling denatures the amylase. If the starch stays in the control, this shows that it is the working enzyme that breaks down the starch in the other tubes, and not the temperature or anything else in the mixture.', marks: 2 },
      { q: 'The end point is judged by eye, once every 30 s. Suggest two ways to make the time more precise.', a: 'Take samples more often, for example every 10 s, when the colour starts to change. Use a colorimeter to measure how dark each sample is, so the end point does not depend on judging a colour by eye.', marks: 2 }
    ]);
    b.onReset(function () { cat.runs = []; cat.shown = -1; if (adv) saveCat(); bathT = setT; newRun(); note(''); });
    showMode();
  }
});
})();
