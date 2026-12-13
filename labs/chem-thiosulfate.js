/* EduVerse lab: the disappearing cross. Sodium thiosulfate solution and dilute hydrochloric acid make a fine
   precipitate of sulfur, which slowly hides a black cross under the flask. The student makes up each mixture
   (total volume 50 cm³), adds the acid, and stops a real-time clock when they judge that the cross has gone,
   so the end point is subjective, as in a real lab. Investigation 1 changes the concentration; investigation 2
   changes the temperature. A Level adds the order with respect to thiosulfate and the activation energy. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-thiosulfate',
  title: 'The disappearing cross',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: {
    o: 'Find how the concentration of sodium thiosulfate solution, and then the temperature, change the rate of its reaction with dilute hydrochloric acid.',
    a: 'Find the order of reaction with respect to thiosulfate ions in the reaction with dilute acid, and use times measured at different temperatures to estimate the activation energy.'
  },
  theory: {
    o: 'Na₂S₂O₃(aq) + 2HCl(aq) → 2NaCl(aq) + S(s) + SO₂(g) + H₂O(l). The sulfur is a fine solid that makes the solution cloudy. The cross disappears when a fixed amount of sulfur has formed, so the rate is proportional to 1 ÷ time: a shorter time means a faster reaction.',
    a: 'S₂O₃²⁻(aq) + 2H⁺(aq) → S(s) + SO₂(g) + H₂O(l). The cross disappears when a fixed amount of sulfur has formed, so the initial rate is proportional to 1/t. If rate ∝ [S₂O₃²⁻]ⁿ, the shape of the graph of 1/t against concentration gives the order n. The Arrhenius equation k = Ae<sup>−E<sub>a</sub>/RT</sup> gives ln(1/t) = constant − E<sub>a</sub>/RT.'
  },
  apparatus: {
    o: ['conical flask standing on paper marked with a black cross', 'sodium thiosulfate solution, 40 g/dm³', 'dilute hydrochloric acid', 'distilled water', 'two 50 cm³ measuring cylinders and a 10 cm³ measuring cylinder', 'thermometer', 'water bath', 'stop clock'],
    a: ['conical flask standing on paper marked with a black cross', 'sodium thiosulfate solution, 0.25 mol dm⁻³', 'dilute hydrochloric acid', 'distilled water', 'two 50 cm³ measuring cylinders and a 10 cm³ measuring cylinder', 'thermometer', 'water bath', 'stop clock']
  },
  method: {
    o: [
      'Choose investigation 1. Set the volumes of thiosulfate solution and water. Keep the total volume at 50 cm³ in every run.',
      'Pour the mixture into the flask, which stands on the cross. Read the thermometer.',
      'Add 5 cm³ of dilute hydrochloric acid and start the clock at the same moment.',
      'Look down through the flask at the cross. Stop the clock when the cross has just disappeared, then record the run.',
      'Repeat with four more mixtures, for example 40 + 10, 30 + 20, 20 + 30 and 10 + 40 cm³ of thiosulfate and water. Repeat any time that looks wrong.',
      'Choose investigation 2. Every run now uses 20 cm³ of thiosulfate and 30 cm³ of water. Warm the mixture in the water bath and time it at five temperatures from 20 °C to 50 °C.',
      'Plot 1000/t against concentration, and 1000/t against temperature. 1000/t is proportional to the rate and gives numbers that are easy to plot.'
    ],
    a: [
      'Choose investigation 1. Set the volumes of thiosulfate solution and water. Keep the total volume at 50 cm³ in every run.',
      'Pour the mixture into the flask, which stands on the cross. Read the thermometer to the nearest 0.5 °C.',
      'Add 5 cm³ of dilute hydrochloric acid and start the clock at the same moment.',
      'Look down through the flask at the cross. Stop the clock when the cross has just disappeared, then record the run.',
      'Repeat with at least four more mixtures, and repeat each mixture to check the time.',
      'Choose investigation 2. Every run now uses 20 cm³ of thiosulfate and 30 cm³ of water. Warm the mixture in the water bath and time it at five temperatures from 20 °C to 50 °C.',
      'Plot 1000/t against concentration to find the order. Plot ln(1000/t) against 1/T, with T in kelvin, to find the activation energy.'
    ]
  },
  safety: [
    'Wear eye protection.',
    'The reaction makes sulfur dioxide, a toxic gas that irritates the lungs. Work in a well-ventilated room and pour the mixture away as soon as the timing is finished.',
    'Do not heat the mixture above about 50 °C: more sulfur dioxide escapes and the time is too short to measure well.',
    'Use the same cross and let the same person judge the end point in every run.',
    'Look straight down through the flask, and keep the total volume the same so the depth of liquid does not change.',
    'Wash out the flask between runs. Sulfur left in the flask makes the next time too short.'
  ],
  setup: function (b, ctx) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var STOCK = AL ? 0.25 : 40, UC = AL ? 'mol dm⁻³' : 'g/dm³', CDP = AL ? 3 : 1, UR = AL ? 's⁻¹' : '1/s';
    var VTOT = 50, VACID = 5, FIXT = 20, FIXW = 30, T20 = 24, EA = 50000, RG = 8.31;   /* 24 s for the undiluted solution at 20 °C */
    var room = 20 + b.rand(-0.3, 0.5), phase = 'setup', run = null, t0 = 0, elapsed = 0, Tshow = room, warming = false, nRows = 0;
    var host = ctx && ctx.frame && ctx.frame.main;

    function now() { return performance.now() / 1000; }
    function conc(Vt, Vw) { return STOCK * Vt / (Vt + Vw); }
    function cText(v) { return v.toFixed(AL ? 3 : (v % 1 ? 1 : 0)) + ' ' + UC; }
    /* The cross is hidden by a fixed amount of sulfur in the column of liquid above it, so the time depends on the
       moles of thiosulfate in the flask. With the total volume fixed this is time ∝ 1/concentration. */
    function endTime(Vt, Tc) { return T20 * VTOT / Vt / Math.exp(EA / RG * (1 / 293 - 1 / (Tc + 273))); }
    /* how clearly the cross shows: 1 at the start, about 0.02 (just gone) when t = the end time */
    function vis(k) { return Math.exp(-3.9 * k * k); }

    var cInv = b.control({ id: 'inv', label: 'Investigation', type: 'select', value: 'A', options: [['A', '1: concentration'], ['B', '2: temperature']], onChange: function (v) {
      if (v === 'B') { cVt.set(FIXT); cVw.set(FIXW); b.note('Investigation 2: every run uses 20 cm³ of thiosulfate and 30 cm³ of water. Change only the temperature of the water bath.'); }
      else { cT.set(20); b.note('Investigation 1: every run is at room temperature. Change the volumes of thiosulfate and water, and keep the total at 50 cm³.'); }
      ui();
    } });
    var cVt = b.control({ id: 'vt', label: 'Volume of thiosulfate', type: 'range', min: 10, max: 50, step: 5, value: 50, unit: 'cm³' });
    var cVw = b.control({ id: 'vw', label: 'Volume of water', type: 'range', min: 0, max: 40, step: 5, value: 0, unit: 'cm³' });
    var cT = b.control({ id: 'temp', label: 'Water bath temperature', type: 'range', min: 20, max: 60, step: 5, value: 20, unit: '°C' });
    var rd = b.readout('Stop clock'); rd.set('0.0 s');

    function liquid(q) { function m(a, c) { return Math.round(a + (c - a) * q); } return 'rgba(' + m(170, 240) + ',' + m(215, 231) + ',' + m(255, 180) + ',' + (0.3 + 0.65 * q).toFixed(3) + ')'; }

    b.stageSize(640, 380);
    b.draw(function (g) {
      var Vt = run ? run.Vt : cVt(), Vw = run ? run.Vw : cVw(), bath = run ? run.bath : (cInv() === 'B' ? cT() : 20), tot = Vt + Vw;
      var inFlask = phase !== 'setup', live = phase === 'run' || phase === 'stopped';
      if (phase === 'run') { elapsed = now() - t0; rd.set(elapsed.toFixed(1) + ' s'); if (elapsed > run.tEnd * 3 + 30) stop(true); }
      var k = live ? (now() - t0) / run.tEnd : 0, q = live ? 1 - vis(k) : 0;
      if (phase === 'stopped' && k > 1.6) b.animate(false);

      A.meter(g, 14, 12, { label: 'WATER BATH', value: bath > 20 ? bath + ' °C' : 'not used', w: 112, color: bath > 50 ? C.bad : C.teal });
      A.label(g, 'Total volume before the acid: ' + tot + ' cm³', 140, 28, { color: tot === VTOT ? C.ok : C.bad });
      if (tot !== VTOT) A.label(g, 'It should be ' + VTOT + ' cm³ in every run', 140, 45, { color: C.bad, size: 11 });

      /* side view: the measuring cylinders, the flask on the cross and the thermometer */
      A.line(g, [[8, 327], [310, 327]], C.faint, 1);
      A.cylinder(g, 22, 183, 28, 140, { max: 50, step: 5, value: inFlask ? 0 : Vt, liquid: 'rgba(150,225,205,.34)' });
      A.cylinder(g, 74, 183, 28, 140, { max: 50, step: 5, value: inFlask ? 0 : Vw });
      A.cylinder(g, 128, 253, 18, 70, { max: 10, step: 1, value: live ? 0 : VACID, liquid: 'rgba(255,170,150,.36)' });
      A.label(g, 'thiosulfate\n' + Vt + ' cm³', 36, 342, { align: 'center', size: 11 });
      A.label(g, 'water\n' + Vw + ' cm³', 88, 342, { align: 'center', size: 11 });
      A.label(g, 'HCl(aq)\n' + VACID + ' cm³', 137, 342, { align: 'center', size: 11 });
      A.rect(g, 158, 320, 156, 5, '#f1efe6'); A.rect(g, 226, 319.5, 20, 2.5, '#111');
      A.flask(g, 170, 150, 132, 170, { level: inFlask ? 0.1 + (tot + (live ? VACID : 0)) / 100 * 0.42 : 0, liquid: liquid(q) });
      A.thermometer(g, 236, 96, 212, { t: Tshow, min: -10, max: 110 });
      A.leader(g, 'conical flask', 150, 130, 200, 252, { size: 11 });
      A.leader(g, 'thermometer', 262, 104, 240, 110, { size: 11 });
      A.label(g, 'paper with a black cross', 236, 342, { align: 'center', size: 11 });
      if (warming) A.label(g, 'warming in the water bath…', 236, 362, { align: 'center', size: 11, color: C.gold });

      /* magnified thermometer scale */
      var top = 96 + 6 + 186 * (1 - (Tshow + 10) / 120);
      A.line(g, [[240, top], [322, 234]], C.faint, 1, [3, 4]);
      A.zoom(g, 322, 150, { value: Tshow, minor: 1, major: 10, unit: '°C', title: 'Thermometer' });

      /* top view: the cross seen through the liquid */
      var cx = 528, cy = 222;
      A.label(g, 'Looking down through the flask', cx, 110, { align: 'center', color: C.ink, bold: true });
      A.rect(g, cx - 92, cy - 92, 184, 184, '#f4f2ea', null, 4);
      g.save(); g.strokeStyle = '#0b0b0b'; g.lineWidth = 9; g.lineCap = 'butt'; g.beginPath(); g.moveTo(cx - 40, cy - 40); g.lineTo(cx + 40, cy + 40); g.moveTo(cx + 40, cy - 40); g.lineTo(cx - 40, cy + 40); g.stroke(); g.restore();
      if (inFlask) { A.circle(g, cx, cy, 78, 'rgba(170,215,255,.1)'); if (q > 0) A.circle(g, cx, cy, 78, 'rgba(240,231,180,' + q.toFixed(4) + ')'); }
      A.circle(g, cx, cy, 80, null, 'rgba(90,110,130,.9)'); A.circle(g, cx, cy, 24, null, 'rgba(90,110,130,.6)');
      A.label(g, phase === 'setup' ? 'The flask is empty' : phase === 'ready' ? 'Clear solution: the cross is easy to see' : phase === 'run' ? 'Stop the clock when the cross\nhas just disappeared' : '', cx, 332, { align: 'center', size: 11, color: phase === 'run' ? C.gold : C.dim });
    });

    function pour() {
      var Vt = cVt(), Vw = cVw(), bath = cInv() === 'B' ? cT() : 20, tot = Vt + Vw;
      var Tc = bath > 20 ? bath + Math.max(-0.9, Math.min(0.9, b.noise(0.4))) : room + b.noise(0.1), me;
      run = me = { inv: cInv(), Vt: Vt, Vw: Vw, bath: bath, T: Tc, tEnd: endTime(Vt, Tc) * (1 + b.noise(0.025)), ok: false, t: 0 };
      phase = 'ready';
      if (bath > 20) { warming = true; b.tween(1500, function (k) { if (run === me) Tshow = room + (Tc - room) * k; }, function () { if (run !== me) return; warming = false; Tshow = Tc; ui(); }); }
      else Tshow = Tc;
      if (tot !== VTOT) b.note('The total volume is ' + tot + ' cm³, not ' + VTOT + ' cm³. The liquid is ' + (tot < VTOT ? 'shallower' : 'deeper') + ' than in a 50 cm³ run, so a different amount of sulfur is needed to hide the cross. This run is not a fair test. Wash out the flask and make the volumes add up to 50 cm³.', 'bad');
      else if (bath > 50) b.note('Above about 50 °C more sulfur dioxide escapes and the reaction is over in a few seconds, so the timing error is large. In a school laboratory, do not heat this mixture above 50 °C.', 'gold');
      else b.note('The flask holds ' + Vt + ' cm³ of thiosulfate solution and ' + Vw + ' cm³ of water' + (bath > 20 ? ', warmed in the water bath' : '') + '. Read the thermometer, then add the acid.');
      ui();
    }
    function start() {
      phase = 'run'; t0 = now(); elapsed = 0; b.animate(true); ui();
      b.note('The acid is in and the clock is running. Look down at the cross and stop the clock when it has just disappeared.');
    }
    function stop(auto) {
      if (phase !== 'run') return;
      elapsed = now() - t0; phase = 'stopped'; run.t = Math.round(elapsed * 10) / 10; rd.set(run.t.toFixed(1) + ' s');
      var k = elapsed / run.tEnd;
      if (auto) { run.ok = false; b.note('The cross disappeared a long time ago and the clock was still running. This run is wasted. Wash out the flask and repeat it.', 'bad'); }
      else if (k < 0.7) { run.ok = false; b.note('You stopped the clock at ' + run.t.toFixed(1) + ' s, while the cross could still be seen clearly. This run is wasted. Wash out the flask and repeat it.', 'bad'); }
      else if (k > 1.35) { run.ok = true; b.note('The cross had disappeared some time before you stopped the clock, so ' + run.t.toFixed(1) + ' s is too long. It is better to wash out the flask and repeat this run than to record it.', 'bad'); }
      else { run.ok = true; b.note('Clock stopped at ' + run.t.toFixed(1) + ' s. Record the run.', 'ok'); }
      ui();
    }
    function fresh() { phase = 'setup'; run = null; elapsed = 0; warming = false; Tshow = room; rd.set('0.0 s'); b.animate(false); ui(); }
    function ui() {
      var locked = phase !== 'setup', B = cInv() === 'B';
      go.textContent = phase === 'ready' ? 'Add the acid and start the clock' : phase === 'run' ? 'Stop the clock: the cross has gone' : 'Pour the mixture into the flask';
      go.disabled = phase === 'stopped' || warming;
      rec.disabled = !(phase === 'stopped' && run && run.ok);
      wash.disabled = phase === 'setup';
      cInv.disable(locked); cVt.disable(locked || B); cVw.disable(locked || B); cT.disable(locked || !B);
    }

    var go = b.action('Pour the mixture into the flask', function () { if (phase === 'setup') pour(); else if (phase === 'ready') { if (!warming) start(); } else if (phase === 'run') stop(); }, { gold: true, id: 'go' });
    var rec = b.action('Record this run', function () {
      if (phase !== 'stopped' || !run || !run.ok) return;
      b.record({ inv: run.inv, Vt: run.Vt, Vw: run.Vw, bath: run.bath, T: Math.round(run.T * 2) / 2, t: run.t });
    }, { id: 'record' });
    var wash = b.action('Wash out the flask', function () { fresh(); b.note('The flask is clean and dry. Set up the next mixture.'); }, { id: 'wash' });

    /* the table headings are long, so let them wrap instead of making the table scroll sideways */
    function wrapHeads() { if (!host) return; var th = host.querySelectorAll('.lbTable th'), i; for (i = 0; i < th.length; i++) { th[i].style.whiteSpace = 'normal'; th[i].style.minWidth = '64px'; } }
    b.onChange = function (rs) {
      var more = rs.length > nRows, last = rs[rs.length - 1]; nRows = rs.length; wrapHeads();
      if (!more || phase !== 'stopped') return;
      fresh();
      if (last.inv === 'A' && +last.Vt + +last.Vw !== VTOT) b.note('Recorded, but this run did not have a total volume of 50 cm³, so it is left off the graph. The flask has been washed out.', 'gold');
      else b.note('Recorded. The flask has been washed out. ' + (last.inv === 'B' ? 'Repeat this temperature to check the time, or change the temperature of the water bath.' : 'Repeat this mixture to check the time, or change the volumes and keep the total at 50 cm³.'), 'ok');
    };
    b.onReset(function () { fresh(); b.note(''); });

    b.table({ columns: [
      { id: 'Vt', head: 'Volume of thiosulfate / cm³', dp: 0 },
      { id: 'Vw', head: 'Volume of water / cm³', dp: 0 },
      { id: 'c', head: 'Concentration of thiosulfate / ' + UC, dp: CDP, calc: function (r) { return conc(+r.Vt, +r.Vw); } },
      { id: 'T', head: 'Temperature / °C', dp: 1, read: { tol: 0.5, hint: 'Each small division on the thermometer is 1 °C. Read the scale at the teal line, to the nearest 0.5 °C.' } },
      { id: 't', head: 'Time t / s', dp: 1 },
      { id: 'rate', head: (AL ? '1000/t / ' : 'Rate: 1000 ÷ t / ') + UR, dp: 1, calc: function (r) { return 1000 / r.t; } }
    ], empty: 'No results yet. Pour the mixture into the flask, add the acid, and stop the clock when the cross has just disappeared.' });
    nRows = b.rows().length; wrapHeads(); ui();

    function fairA(r) { return r.inv === 'A' && +r.Vt + +r.Vw === VTOT && +r.t > 0; }
    function isB(r) { return r.inv === 'B' && +r.t > 0; }
    function kelvin(r) { return parseFloat(r.T) + 273; }
    /* mean time for each setting of one variable */
    function groupBy(rows, key) {
      var by = {}, out = [];
      rows.forEach(function (r) { var G = by[r[key]]; if (!G) { G = by[r[key]] = { k: +r[key], t: 0, T: 0, n: 0 }; out.push(G); } G.t += +r.t; G.T += parseFloat(r.T); G.n++; });
      out.forEach(function (G) { G.t /= G.n; G.T /= G.n; });
      return out.sort(function (p, q) { return p.k - q.k; });
    }

    b.graph({ title: 'Graph of 1000/t against concentration (room temperature)', x: 'c', y: 'rate', filter: fairA, xLabel: 'concentration of thiosulfate / ' + UC, yLabel: '1000/t / ' + UR, fit: 'origin' });
    b.graph({ title: 'Graph of 1000/t against temperature (20 cm³ thiosulfate + 30 cm³ water)', x: 'T', y: 'rate', filter: isB, xLabel: 'temperature / °C', yLabel: '1000/t / ' + UR, fit: 'smooth', zeroX: false });
    if (AL) b.graph({ title: 'Graph of ln(1000/t) against 1/T', x: function (r) { return 1000 / kelvin(r); }, y: function (r) { return Math.log(1000 / r.t); }, filter: isB, xLabel: '1/T / 10⁻³ K⁻¹', yLabel: 'ln(1000/t)', fit: 'linear', zeroX: false, zeroY: false });

    b.conclusion(function (rows, fits) {
      if (!rows.length) return '<span class="muted">Time the reaction for different mixtures. What your results show about concentration and temperature then appears here.</span>';
      var gA = groupBy(rows.filter(fairA), 'Vt'), gB = groupBy(rows.filter(isB), 'bath'), h = '', lo, hi;
      var unfair = rows.filter(function (r) { return r.inv === 'A' && +r.Vt + +r.Vw !== VTOT; }).length;
      h += '<b>Concentration.</b> ';
      if (gA.length < 2) h += 'Time two or more different mixtures at room temperature, each with a total volume of 50 cm³, to see how the rate depends on the concentration.';
      else {
        lo = gA[0]; hi = gA[gA.length - 1];
        var cr = hi.k / lo.k, rr = lo.t / hi.t;
        h += 'At ' + cText(conc(lo.k, VTOT - lo.k)) + ' the ' + (lo.n > 1 ? 'mean ' : '') + 'time was ' + lo.t.toFixed(1) + ' s and at ' + cText(conc(hi.k, VTOT - hi.k)) + ' it was ' + hi.t.toFixed(1) + ' s. The concentration is ' + cr.toFixed(1) + ' times larger and the rate (1000/t) is ' + rr.toFixed(1) + ' times larger. ';
        if (Math.abs(rr / cr - 1) < 0.15) {
          h += 'So the rate is directly proportional to the concentration of thiosulfate, and the graph of 1000/t against concentration is a straight line through the origin.';
          h += AL ? ' More thiosulfate ions in each cm³ means more frequent collisions with H⁺ ions, so more successful collisions each second.' : ' With more thiosulfate particles in each cm³, the thiosulfate and acid particles collide more often, so there are more successful collisions each second.';
          if (AL && gA.length >= 3) {
            var lf = b.linfit(gA.map(function (G) { return { x: Math.log(G.k), y: Math.log(1 / G.t) }; }));
            if (lf) h += ' A graph of log(1/t) against log(concentration) for your results has gradient ' + lf.m.toFixed(2) + (Math.abs(lf.m - 1) < 0.2 ? ', so the reaction is <b>first order</b> with respect to S₂O₃²⁻.' : '. A first-order reaction gives a gradient of 1, so repeat the runs that lie off the line.');
          } else if (AL) h += ' A straight line through the origin means the reaction is first order with respect to S₂O₃²⁻. Use more concentrations to confirm it.';
        } else h += 'For a straight line through the origin these two numbers would be the same. Repeat the runs that lie off the line, and judge the cross in the same way each time.';
        if (gA.length < 5) h += ' Use five different concentrations to be sure of the line.';
      }
      if (unfair) h += ' ' + unfair + (unfair === 1 ? ' run was' : ' runs were') + ' left off the graph because the total volume was not 50 cm³.';
      h += '<br><br><b>Temperature.</b> ';
      if (gB.length < 2) h += 'Choose investigation 2 and time the same mixture at two or more temperatures to see how the rate depends on the temperature.';
      else {
        lo = gB[0]; hi = gB[gB.length - 1];
        var dT = hi.T - lo.T, ratio = lo.t / hi.t;
        h += 'At ' + lo.T.toFixed(1) + ' °C the ' + (lo.n > 1 ? 'mean ' : '') + 'time was ' + lo.t.toFixed(1) + ' s and at ' + hi.T.toFixed(1) + ' °C it was ' + hi.t.toFixed(1) + ' s. A rise of ' + dT.toFixed(1) + ' °C made the reaction ' + ratio.toFixed(1) + ' times faster' + (dT >= 8 && ratio > 1 ? ', which is about ' + Math.pow(ratio, 10 / dT).toFixed(1) + ' times faster for each 10 °C' : '') + '. The graph is a curve that gets steeper as the temperature rises.';
        h += AL ? ' A small rise in temperature greatly increases the fraction of particles with energy of at least the activation energy E<sub>a</sub>, as the Boltzmann distribution shows, so many more collisions are successful. The collisions are also slightly more frequent.' : ' At a higher temperature the particles have more energy and move faster. They collide more often, and many more of the collisions have enough energy (the activation energy) to react.';
        if (AL) {
          var f = fits[2];
          if (f && f.m < 0) h += '<br><br><b>Activation energy.</b> The graph of ln(1000/t) against 1/T is a straight line with gradient −' + (-f.m).toFixed(2) + ' × 10³ K. Gradient = −E<sub>a</sub>/R, so E<sub>a</sub> = ' + (-f.m).toFixed(2) + ' × 10³ × 8.31 = ' + String(Math.round(-f.m * RG * 10) * 100).replace(/(\d)(\d{3})$/, '$1 $2') + ' J mol⁻¹ = <b>' + (-f.m * RG).toFixed(0) + ' kJ mol⁻¹</b>. Values of about 50 kJ mol⁻¹ are typical for this experiment.';
          else h += '<br><br><b>Activation energy.</b> Time the reaction at three or more temperatures to get the best-fit line of ln(1000/t) against 1/T. Its gradient is −E<sub>a</sub>/R.';
        }
      }
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 118, y: 240, w: 40, h: 112, tip: 'Touch the acid to pour and start', onTap: function () { tapBtn('go'); } });
    b.work({ intro: 'Use your room-temperature runs. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'rate', q: 'Rate (1000 ÷ t) for the first row of your table', unit: UR, dp: 1, tol: 0.03, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.t > 0 ? 1000 / r.t : null; }, how: 'The same amount of sulfur hides the cross each time, so rate is proportional to 1 ÷ t. Here it is given as 1000 ÷ t.' },
      { id: 'grad', q: 'Gradient of your 1000/t against concentration line', unit: '', dp: 0, tol: 0.07, need: 'Record runs at two or more concentrations at room temperature first.', answer: function () { var f = b.fit('c', 'rate', { origin: true, filter: fairA }); return f && f.m > 0 ? f.m : null; }, how: 'The line passes through the origin: gradient = (1000/t) ÷ concentration, from a point far along the line.' },
      { id: 'unc', q: 'Percentage uncertainty in the first time in your table, taking the uncertainty in judging when the cross disappears as ±1 s', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.t > 0 ? 1 / r.t * 100 : null; }, how: 'Percentage uncertainty = (1 ÷ t) × 100. It is largest for the fastest runs.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Judging the moment the cross disappears is subjective.', ok: 1, why: 'Different people stop the clock at different moments.' },
        { t: 'The temperature falls during a warm run.', ok: 1, why: 'The rate then changes while it is being measured.' },
        { t: 'Short times have a large percentage uncertainty.', ok: 1, why: '±1 s matters most for the fastest runs.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Sulfur is yellow.', ok: 0, why: 'The colour is not a source of uncertainty.' },
        { t: 'The total volume was kept at 50 cm³.', ok: 0, why: 'Keeping the depth the same is correct method.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a light sensor and data logger to detect a fixed level of cloudiness.', ok: 1, why: 'The end-point no longer depends on the eye.' },
        { t: 'Use the same person, the same cross and the same flask every time.', ok: 1, why: 'The judgement is then consistent.' },
        { t: 'Record the temperature at the start and the end and use the mean.', ok: 1, why: 'It allows for cooling during the run.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a deeper layer of solution for the dilute runs.', ok: 0, why: 'The depth must be the same or the cross is hidden sooner.' },
        { t: 'Stir some runs and not others.', ok: 0, why: 'Stirring must be the same every time.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why water is added so that the total volume is 50 cm³ in every run.', a: 'The depth of liquid above the cross is then the same, so the same amount of sulfur hides the cross each time and 1/t is a fair measure of the rate. The concentration of H⁺ is also the same in every run, and the concentration of thiosulfate is proportional to the volume of thiosulfate solution used.', marks: 2 },
      { q: 'A graph of 1/t against the concentration of thiosulfate is a straight line through the origin. What does this show about the order of reaction? How would the graph differ for a second-order reaction?', a: 'The rate is directly proportional to the concentration, so the reaction is first order with respect to thiosulfate. For second order the rate is proportional to the concentration squared, so the graph would be a curve that gets steeper. A graph of 1/t against concentration² would then be a straight line through the origin.', marks: 3 },
      { q: 'Describe how the activation energy is found from the times measured at different temperatures.', a: 'Convert each temperature to kelvin. Plot ln(1/t) against 1/T. The Arrhenius equation gives a straight line with gradient −Ea/R, so Ea = −gradient × R, where R = 8.31 J K⁻¹ mol⁻¹. This gives Ea in J mol⁻¹: divide by 1000 for kJ mol⁻¹.', marks: 3 },
      { q: 'The end point is judged by eye. State how this is kept fair, why it is still a weakness, and how it can be improved.', a: 'Use the same cross and the same person for every run, looking straight down through the same depth of liquid. It is still a weakness because the cross fades gradually, so there is no sharp end point and the time depends on judgement. Improvement: shine a lamp through the mixture on to a light sensor (or use a colorimeter) connected to a data logger, and take the time for the light reaching the sensor to fall to a fixed value.', marks: 3 },
      { q: 'Sulfur dioxide is given off in this reaction. Explain why the mixture should not be heated above about 50 °C, for safety and for accuracy.', a: 'Safety: sulfur dioxide is toxic and irritates the lungs. It is less soluble in hot water, so more of it escapes into the room. Work in a well-ventilated room. Accuracy: the time is only a few seconds, so the reaction time of the person is a large percentage of it. The mixture also cools while it is being timed, so its mean temperature is lower than the value recorded.', marks: 3 }
    ] : [
      { q: 'Why is water added so that the total volume is 50 cm³ in every run?', a: 'So that the depth of liquid above the cross is the same each time, and the same amount of sulfur is needed to hide the cross. The concentration of the acid is then the same in every run, so the concentration of the thiosulfate is the only thing that changes. This makes it a fair test.', marks: 2 },
      { q: 'Why should the same cross be used, and the same person judge when it disappears, in every run?', a: 'A thicker or darker cross needs more sulfur to hide it, so it gives a longer time. Different people decide that the cross has gone at different moments. Keeping both the same means the times can be compared fairly.', marks: 2 },
      { q: 'Name the harmful gas made in this reaction and state two safety precautions.', a: 'Sulfur dioxide. It is toxic and irritates the eyes and lungs, and it can bring on an asthma attack. Work in a well-ventilated room. Do not heat the mixture above about 50 °C. Pour the mixture away as soon as the timing is finished.', marks: 3 },
      { q: 'Judging when the cross disappears is a source of error. Explain why, and suggest an improvement.', a: 'The cross fades slowly, so there is no sharp end point and the person may stop the clock too early or too late. Improvement: shine a lamp through the mixture on to a light sensor connected to a data logger, and stop timing when the light reaching the sensor falls to a fixed value. This is the same for every run and does not depend on a person’s judgement.', marks: 3 }
    ]);
  }
});
})();
