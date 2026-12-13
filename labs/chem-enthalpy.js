/* EduVerse lab: enthalpy change of a reaction measured in a polystyrene cup. The student records the temperature
   every 30 s before and after mixing. The model includes the heat capacity of the cup and heat exchange with the
   room, so the measured change is a little smaller than the ideal one. A Level adds the extrapolation correction. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-enthalpy',
  title: 'Enthalpy change of a reaction',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: {
    o: 'Measure the temperature change when a reaction takes place in a polystyrene cup, and use it to calculate the enthalpy change of the reaction in kJ/mol.',
    a: 'Measure the temperature change of a reaction in a polystyrene cup, correct it for heat loss by extrapolation, and compare the enthalpy change with the data-book value.'
  },
  theory: {
    o: 'The energy transferred to the solution is q = m × c × ΔT, where c = 4.2 J/(g °C). Dividing q by the number of moles that reacted gives the enthalpy change ΔH. ΔH is negative when the temperature rises (exothermic) and positive when it falls (endothermic).',
    a: 'q = mcΔT with c = 4.18 J g⁻¹ K⁻¹, and ΔH = −mcΔT ÷ n, where ΔT = final − initial temperature. Heat is exchanged with the surroundings while the temperature is changing, so the line through the later readings is extrapolated back to the time of mixing to find the corrected ΔT.'
  },
  apparatus: {
    o: ['polystyrene cup with a lid, standing in a beaker', 'thermometer, read to 0.5 °C', 'stirrer', '25 cm³ and 50 cm³ measuring cylinders', 'stop clock and balance', 'solutions of HCl, NaOH and CuSO₄ (all 1.0 mol/dm³), zinc powder, ammonium nitrate'],
    a: ['polystyrene cup with a lid, standing in a beaker', 'thermometer graduated in 0.1 °C', 'stirrer', '25 cm³ pipette or measuring cylinders', 'stop clock and balance', 'solutions of HCl, NaOH and CuSO₄ (all 1.0 mol dm⁻³), zinc powder, ammonium nitrate']
  },
  method: [
    'Choose the reaction. The first liquid is already in the cup.',
    'Switch on the stirring. Record the temperature at 0 s. The clock then runs and pauses every 30 s for the next reading.',
    'Record the temperature every 30 s for 2 or 3 minutes, to show that the starting temperature is steady.',
    'At the next pause do not take a reading. Add the second reagent instead and note the time.',
    'Keep stirring and record the temperature every 30 s until it has clearly passed its highest (or lowest) value, then for a few minutes more.',
    'Use the graph to find the temperature change, then calculate q and the enthalpy change per mole.'
  ],
  safety: [
    'Wear eye protection. Sodium hydroxide solution of this concentration is corrosive and copper(II) sulfate is harmful.',
    'Ammonium nitrate is an oxidising agent. Keep it away from flames and from anything that burns.',
    'Stand the cup in a beaker so that it cannot tip over.',
    'Keep the lid on and stir all the time, so that the whole solution is at the temperature shown by the thermometer.',
    'Read the thermometer at eye level, with the bulb fully in the liquid.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var UC = AL ? 'mol dm⁻³' : 'mol/dm³', UH = AL ? 'kJ mol⁻¹' : 'kJ/mol', UJ = AL ? 'J mol⁻¹' : 'J/mol', SHC = AL ? 4.18 : 4.2, RES = AL ? 0.1 : 0.5;
    var CCUP = 8, LOSS = 0.0006, STEP = 30;      /* heat capacity of cup and thermometer in J/K; cooling constant in s⁻¹ */
    var RX = {
      neut: { short: 'HCl + NaOH', n: 0.025, m: 50, dH: -57.1, tau: 4, extra: 0, v0: 25, v1: 50, btn: 'Add the sodium hydroxide', what: 'The sodium hydroxide solution',
        inCup: '25 cm³ of HCl(aq), 1.0 ' + UC, mass: '25 cm³ + 25 cm³ of solution, taking 1 cm³ as 1 g',
        moles: 'Moles of HCl = 1.0 × 25 ÷ 1000 = 0.025 mol. The NaOH is the same amount, so 0.025 mol of water is formed.' },
      zinc: { short: 'Zn + CuSO₄', n: 0.025, m: 25, dH: -217, tau: 30, extra: 0.8, v0: 25, v1: 25, btn: 'Add the zinc powder', what: 'The zinc powder',
        inCup: '25 cm³ of CuSO₄(aq), 1.0 ' + UC, mass: '25 cm³ of solution, taking 1 cm³ as 1 g',
        moles: 'Moles of CuSO₄ = 1.0 × 25 ÷ 1000 = 0.025 mol. The zinc is in excess, so the copper(II) sulfate is the limiting reagent.' },
      amm: { short: 'NH₄NO₃ in water', n: 0.05, m: 50, dH: 25.7, tau: 12, extra: 7, v0: 50, v1: 50, btn: 'Add the ammonium nitrate', what: 'The ammonium nitrate',
        inCup: '50 cm³ of water', mass: '50 cm³ of water',
        moles: 'Moles of NH₄NO₃ = 4.00 ÷ 80 = 0.050 mol (M<sub>r</sub> = 80).' }
    };
    var run = null, phase = 'read', mark = 0, sim = 0, shown = 20, pour = 0, nRows = 0;

    var T = b.timer({ label: 'Lab clock', speed: 10, max: 900,
      onTick: function (t) { advance(Math.min(t, mark)); if (phase === 'run' && t >= mark) { T.pause(); phase = 'read'; settle(); ui(); } },
      onEnd: function () { phase = 'done'; ui(); b.note('The lab clock has reached its limit of 900 s. Rinse the cup to start a new experiment.', 'gold'); }
    });
    var cRx = b.control({ id: 'rx', label: 'Reaction', type: 'select', value: 'neut', options: [['neut', 'Neutralisation: HCl + NaOH'], ['zinc', 'Displacement: Zn + CuSO₄'], ['amm', 'Dissolving NH₄NO₃ in water']], onChange: function () { if (!run.n) fresh(); } });
    var cStir = b.control({ id: 'stir', label: 'Stir the mixture all the time', type: 'toggle', value: false });

    /* move the model on to lab time `to`: the reaction goes to completion with time constant tau, and the
       cup exchanges heat with the room (Newton's law of cooling) */
    function advance(to) {
      while (sim < to - 1e-9) {
        var d = Math.min(0.25, to - sim);
        if (run.tm != null && sim >= run.tm - 1e-9) { var dx = (1 - run.x) * (1 - Math.exp(-d / (run.rx.tau * (cStir() ? 1 : 3)))); run.x += dx; run.th += run.Q / run.C * dx; }
        run.th *= Math.exp(-LOSS * d); sim += d;
      }
    }
    function settle() {
      var v = run.T0 + run.th + b.noise(AL ? 0.03 : 0.06) + (run.tm != null && !cStir() ? b.noise(0.3) : 0);
      shown = parseFloat((Math.round(v / RES) * RES).toFixed(1));
    }
    function fresh() {
      var key = cRx(), rx = RX[key];
      T.reset();
      run = { n: 0, key: key, rx: rx, T0: 19.5 + Math.round(b.rand(0, 30)) / 10, th: 0, x: 0, tm: null, pre: 0, post: 0, cool: 0,
        Q: -rx.dH * 1000 * rx.n * (1 + b.noise(0.01)), C: rx.m * 4.18 + CCUP + rx.extra };
      phase = 'read'; mark = 0; sim = 0; pour = 0; settle(); ui();
    }
    function ui() {
      if (!rec) return;
      rec.disabled = phase !== 'read'; add.disabled = phase !== 'read' || run.tm != null; add.textContent = run.rx.btn; cRx.disable(!!run.n);
    }
    var rec = null, add = null;
    fresh();

    b.stageSize(640, 400);
    b.draw(function (g, t) {
      var rx = run.rx, key = run.key, temp = phase === 'read' ? shown : run.T0 + run.th, added = run.tm != null, x = run.x, i;
      var vol = rx.v0 + (rx.v1 - rx.v0) * pour, ly = 358 - vol * 2.2, off = cStir() && phase === 'run' ? 5 * Math.sin(t * 9) : 0;
      A.label(g, run.n ? 'Run ' + run.n + ': ' + rx.short : rx.short, 20, 24, { color: C.ink, bold: true });
      if (added) A.label(g, 'second reagent added at ' + run.tm + ' s', 20, 42, { size: 11 });
      /* the second reagent, waiting on the left */
      if (key === 'neut') {
        A.cylinder(g, 92, 226, 30, 126, { max: 50, value: 25 * (1 - pour), step: 5 });
        A.label(g, added ? 'measuring cylinder\n(empty)' : '25 cm³ of NaOH(aq)\n1.0 ' + UC, 107, 372, { align: 'center', size: 11 });
      } else {
        A.line(g, [[76, 338], [86, 352], [128, 352], [138, 338]], C.glass, 2);
        if (!added) for (i = 0; i < 26; i++) A.circle(g, 90 + (i * 11 % 36), 349 - (i % 3) * 2.4, key === 'zinc' ? 1.3 : 2, key === 'zinc' ? '#aab2bd' : '#f2f2ee');
        A.label(g, added ? 'weighing boat\n(empty)' : key === 'zinc' ? 'zinc powder\n2 g (an excess)' : 'ammonium nitrate\n4.00 g', 107, 372, { align: 'center', size: 11 });
      }
      /* beaker, polystyrene cup and its contents */
      A.beaker(g, 205, 212, 130, 152);
      function edge(yy) { return 20 * (yy - 190) / 168; }
      g.save();
      g.beginPath(); g.moveTo(212, 190); g.lineTo(232, 358); g.lineTo(308, 358); g.lineTo(328, 190); g.closePath();
      g.fillStyle = 'rgba(236,238,232,.13)'; g.fill();
      g.fillStyle = key === 'zinc' ? 'rgba(60,140,255,' + (0.55 - 0.42 * x).toFixed(3) + ')' : 'rgba(120,190,255,.42)';
      g.beginPath(); g.moveTo(212 + edge(ly), ly); g.lineTo(232, 358); g.lineTo(308, 358); g.lineTo(328 - edge(ly), ly); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath(); g.moveTo(212, 190); g.lineTo(232, 358); g.lineTo(308, 358); g.lineTo(328, 190); g.stroke();
      g.restore();
      if (added && key === 'zinc') for (i = 0; i < 30; i++) A.circle(g, 239 + (i * 13 % 62), 354 - (i % 3) * 2.2, 1.5, i / 30 < x * 0.8 ? '#b8683a' : '#aab2bd');
      if (added && key === 'amm') for (i = 0; i < Math.round(16 * (1 - x)); i++) A.circle(g, 241 + (i * 17 % 58), 354 - (i % 2) * 3, 2, '#f2f2ee');
      /* stirrer, thermometer and lid */
      A.line(g, [[296, 132 + off], [296, 342 + off]], C.glass, 2); A.line(g, [[286, 342 + off], [306, 342 + off]], C.glass, 2.4); A.circle(g, 296, 127 + off, 5, null, C.glass);
      A.thermometer(g, 262, 44, 306, { t: temp, min: -130, max: 110 });
      A.rect(g, 203, 181, 134, 10, '#d9dcd4', 'rgba(0,0,0,.4)', 3);
      A.leader(g, 'thermometer', 352, 84, 266, 84, { size: 11 });
      A.leader(g, 'stirrer' + (cStir() ? '' : ' (not in use)'), 352, 140, 299, 140, { size: 11 });
      A.leader(g, 'lid', 352, 186, 338, 186, { size: 11 });
      A.leader(g, 'polystyrene cup', 352, 236, 326, 236, { size: 11 });
      A.leader(g, 'beaker for support', 352, 330, 336, 330, { size: 11 });
      A.leader(g, added ? 'reaction mixture' : rx.inCup.split(', ')[0], 352, 300, 310, 322, { size: 11 });
      if (!added && rx.inCup.indexOf(', ') > 0) A.label(g, rx.inCup.split(', ')[1], 356, 314, { size: 11 });
      /* magnified thermometer scale */
      var top = 50 + 280 * (1 - (temp + 130) / 240);
      A.line(g, [[266, top], [514, 190]], C.faint, 1, [3, 4]);
      A.zoom(g, 514, 90, { value: temp, minor: AL ? 0.1 : 1, major: AL ? 1 : 10, unit: '°C', title: 'Thermometer', w: 108, h: 200, color: C.bad });
    });

    rec = b.action('Record the temperature', function () {
      if (phase !== 'read') return;
      if (!run.n) { var n = 0; b.rows().forEach(function (r) { if (+r.n > n) n = +r.n; }); run.n = n + 1; ui(); }
      var before = run.tm == null;
      b.record({ run: run.n + ': ' + run.rx.short, n: run.n, rx: run.key, t: mark, T: shown, st: before ? 'before adding' : 'after adding',
        ph: before ? 'before adding' : run.x > 0.99 ? 'after the reaction' : 'rise', tm: run.tm });
    }, { gold: true, id: 'record' });
    add = b.action(run.rx.btn, function () {
      if (phase !== 'read' || run.tm != null) return;
      if (!run.pre) { b.note('Record the temperature of the liquid in the cup before you add anything. Without a starting temperature you cannot find ΔT.', 'bad'); return; }
      run.tm = mark;
      var msg = run.rx.what + ' was added at t = ' + mark + ' s. Record the temperature every 30 s.', kind = '';
      if (run.pre < 3) { msg += ' You took only ' + run.pre + ' reading' + (run.pre === 1 ? '' : 's') + ' before adding. Three or more readings show that the starting temperature was steady.'; kind = 'gold'; }
      if (!cStir()) { msg += ' You are not stirring. The reagents mix slowly and the thermometer does not show the temperature of the whole solution. Switch on the stirring.'; kind = 'bad'; }
      b.note(msg, kind);
      var me = run; b.tween(700, function (k) { if (run === me) pour = k; });
      mark += STEP; phase = 'run'; ui(); T.start();
    }, { id: 'add' });
    b.action('Rinse the cup: new experiment', function () {
      if (run.tm != null && !run.cool) b.note('You stopped Run ' + run.n + ' before the temperature had clearly passed its ' + (run.rx.dH < 0 ? 'highest' : 'lowest') + ' value, so its ΔT is not reliable. A clean, dry cup is ready for the next experiment.', 'bad');
      else b.note('A clean, dry cup with fresh liquid is ready. Choose the reaction and record the temperature at 0 s.');
      fresh();
    }, { id: 'new' });
    ui();

    /* a reading has just been added to the table (straight away, or after the student typed the scale reading) */
    b.onChange = function (rs) {
      var more = rs.length > nRows; nRows = rs.length;
      if (!more || phase !== 'read' || !run.n) return;
      var last = rs[rs.length - 1], ext = run.rx.dH < 0 ? 'highest' : 'lowest';
      if (last.st === 'before adding') { run.pre++; if (run.pre === 3) b.note('The starting temperature is steady. At the next pause, add the second reagent instead of taking a reading.', 'ok'); else if (run.pre < 3) b.note(''); }
      else {
        run.post++;
        if (last.ph === 'after the reaction') {
          run.cool++;
          if (run.cool === 1) b.note(AL ? 'The reaction is over and the temperature is now drifting slowly back towards room temperature. Take at least four readings on this part, so that the line can be extrapolated back to the time of mixing.' : 'The temperature has passed its ' + ext + ' value. Take two or three more readings to be sure, then use the ' + ext + ' temperature in your calculation.', 'ok');
          else if (run.cool === (AL ? 4 : 3)) b.note('You have enough readings for this run. Work through the conclusion under the graph, then rinse the cup and repeat or try another reaction.', 'ok');
        }
      }
      mark += STEP; phase = 'run'; ui(); T.start();
    };
    b.onReset(function () { fresh(); b.note(''); });

    b.table({ columns: [
      { id: 'run', head: 'Run', text: true },
      { id: 't', head: 'Time t / s', dp: 0 },
      { id: 'T', head: 'Temperature T / °C', dp: 1, read: { tol: RES, hint: AL ? 'Each small division is 0.1 °C. Read the scale at the red line, to the nearest 0.1 °C.' : 'Each small division is 1 °C. Read the scale at the red line, to the nearest half division (0.5 °C).' } },
      { id: 'st', head: 'Stage', text: true }
    ], empty: 'No readings yet. Switch on the stirring and record the temperature at 0 s.' });
    nRows = b.rows().length;

    /* group the readings by run */
    function analyse(rows) {
      var by = {}, list = [];
      rows.forEach(function (r) {
        var v = parseFloat(r.T), t = parseFloat(r.t);
        if (!isFinite(v) || !isFinite(t) || !RX[r.rx]) return;
        if (!by[r.n]) { by[r.n] = { n: r.n, rx: RX[r.rx], pre: [], post: [], cool: [], tm: null }; list.push(by[r.n]); }
        var R = by[r.n], p = { x: t, y: v };
        if (r.st === 'before adding') R.pre.push(p); else { R.post.push(p); if (r.ph === 'after the reaction') R.cool.push(p); if (r.tm != null) R.tm = +r.tm; }
      });
      list.forEach(function (R) {
        if (!R.pre.length || !R.post.length) return;
        var exo = R.rx.dH < 0, ys = R.post.map(function (p) { return p.y; });
        R.T1 = R.pre[R.pre.length - 1].y; R.T2 = exo ? Math.max.apply(null, ys) : Math.min.apply(null, ys);
        R.dT = parseFloat((R.T2 - R.T1).toFixed(1)); R.q = Math.round(R.rx.m * SHC * Math.abs(R.dT)); R.dH = -(R.dT > 0 ? 1 : -1) * R.q / R.rx.n / 1000; R.ok = R.dT !== 0;
        if (R.tm != null && R.cool.length >= 3) {
          var lc = b.linfit(R.cool), lp = R.pre.length >= 3 ? b.linfit(R.pre) : null, sum = 0;
          R.pre.forEach(function (p) { sum += p.y; });
          if (lc) {
            R.Ta = parseFloat((lc.m * R.tm + lc.c).toFixed(1)); R.Tb = parseFloat((lp ? lp.m * R.tm + lp.c : sum / R.pre.length).toFixed(1));
            R.dTc = parseFloat((R.Ta - R.Tb).toFixed(1)); R.qc = Math.round(R.rx.m * SHC * Math.abs(R.dTc)); R.dHc = -(R.dTc > 0 ? 1 : -1) * R.qc / R.rx.n / 1000;
          }
        }
      });
      return list;
    }
    function latest() { var n = 0; b.rows().forEach(function (r) { if (+r.n > n) n = +r.n; }); return n; }

    b.graph({ title: 'Graph of temperature against time', x: 't', y: 'T', xLabel: 'time t / s', yLabel: 'temperature T / °C', fit: 'smooth', series: 'run', seriesLabel: 'Run ', zeroY: false });
    if (AL) b.graph({ title: 'Extrapolation graph for your latest run', x: 't', y: 'T', xLabel: 'time t / s', yLabel: 'temperature T / °C', fit: 'linear', series: 'ph', zeroY: false, filter: function (r) { return +r.n === latest() && r.ph !== 'rise'; } });

    b.conclusion(function (rows) {
      var Rs = analyse(rows), R = Rs[Rs.length - 1], h = '';
      function sg(v) { return (v > 0 ? '+' : '−') + (Math.abs(v) >= 100 ? Math.abs(v).toFixed(0) : Math.abs(v).toFixed(1)); }
      function big(v) { var s = String(Math.round(v)); return s.length > 4 ? s.replace(/\B(?=(\d{3})+$)/g, ' ') : s; }
      if (!R) return '<span class="muted">Record the temperature for a few minutes, add the second reagent, then keep recording. Your calculation of the enthalpy change appears here.</span>';
      Rs.slice(0, -1).forEach(function (P) { if (P.ok) h += '<strong>Run ' + P.n + ': ' + P.rx.short + '.</strong> ΔT = ' + sg(P.dT) + ' °C, so ΔH = <b>' + sg(P.dH) + ' ' + UH + '</b>' + (AL && P.dHc != null ? ' (<b>' + sg(P.dHc) + ' ' + UH + '</b> after the correction for heat loss)' : '') + '.<br>'; });
      h += '<strong>Run ' + R.n + ': ' + R.rx.short + '.</strong> ';
      if (!R.pre.length) return h + 'There is no reading before the second reagent was added, so ΔT cannot be found. Start this run again.';
      if (!R.post.length) return h + 'Temperature before adding = ' + R.pre[R.pre.length - 1].y.toFixed(1) + ' °C so far. Add the second reagent at a pause, then keep recording every 30 s.';
      if (!R.ok) return h + 'The temperature has not changed yet. Keep stirring and recording.';
      var exo = R.dT > 0, rx = R.rx, word = exo ? 'Highest' : 'Lowest', pct = Math.abs(Math.abs(R.dH) - Math.abs(rx.dH)) / Math.abs(rx.dH) * 100;
      h += 'Temperature before adding = ' + R.T1.toFixed(1) + ' °C. ' + word + ' temperature after adding = ' + R.T2.toFixed(1) + ' °C. ΔT = ' + R.T2.toFixed(1) + ' − ' + R.T1.toFixed(1) + ' = <b>' + sg(R.dT) + ' °C</b>.' +
        (R.cool.length ? '' : ' The temperature may not have reached its ' + word.toLowerCase() + ' value yet, so keep recording.') + '<br>';
      h += 'Energy ' + (exo ? 'given to' : 'taken from') + ' the solution: q = m × c × ΔT = ' + rx.m + ' × ' + SHC + ' × ' + Math.abs(R.dT).toFixed(1) + ' = <b>' + big(R.q) + ' J</b> (m = ' + rx.m + ' g: ' + rx.mass + ').<br>';
      h += rx.moles + '<br>';
      h += 'ΔH = ' + (exo ? '−' : '+') + 'q ÷ moles = ' + (exo ? '−' : '+') + big(R.q) + ' ÷ ' + rx.n.toFixed(3) + ' = ' + (exo ? '−' : '+') + big(R.q / rx.n) + ' ' + UJ + ' = <b>' + sg(R.dH) + ' ' + UH + '</b>. The temperature ' + (exo ? 'rose, so the reaction is exothermic and ΔH is negative.' : 'fell, so the change is endothermic and ΔH is positive.') + '<br>';
      h += 'The data-book value is ' + sg(rx.dH) + ' ' + UH + '. Your value is ' + pct.toFixed(0) + '% ' + (Math.abs(R.dH) < Math.abs(rx.dH) ? 'smaller in size, mainly because ' + (exo ? 'some heat escaped to the surroundings and some warmed the cup and the thermometer' : 'the cold solution took in heat from the surroundings, the cup and the thermometer') + '.' : 'larger in size.');
      if (!AL) h += ' A reading error of 0.5 °C changes the answer by about ' + (0.5 / Math.abs(R.dT) * 100).toFixed(0) + '%.';
      else {
        h += '<br><br><strong>Correction for heat loss.</strong> ';
        if (R.dHc == null) h += 'Take at least three readings after the reaction is over (the lab tells you when). The line through them is then extrapolated back to the time of mixing.';
        else {
          var pc = Math.abs(Math.abs(R.dHc) - Math.abs(rx.dH)) / Math.abs(rx.dH) * 100, unc = 0.2 / Math.abs(R.dTc) * 100;
          h += 'On the extrapolation graph both lines are drawn across the whole graph. The line through the readings after the reaction, extrapolated back to the time of mixing (t = ' + R.tm + ' s), gives ' + R.Ta.toFixed(1) + ' °C. The line through the readings before adding gives ' + R.Tb.toFixed(1) + ' °C at that time. Corrected ΔT = <b>' + sg(R.dTc) + ' °C</b>, so q = ' + rx.m + ' × 4.18 × ' + Math.abs(R.dTc).toFixed(1) + ' = ' + big(R.qc) + ' J and ΔH = <b>' + sg(R.dHc) + ' ' + UH + '</b>.<br>';
          var mine = sg(R.dHc).slice(1), book = sg(rx.dH).slice(1);
          h += 'Percentage error = (' + (Math.abs(R.dHc) < Math.abs(rx.dH) ? book + ' − ' + mine : mine + ' − ' + book) + ') ÷ ' + book + ' × 100 = <b>' + pc.toFixed(1) + '%</b>. The thermometer reads to ±0.1 °C, so ΔT has an uncertainty of ±0.2 °C, which is ' + unc.toFixed(1) + '%. ';
          h += pc > unc ? 'The error is larger than the uncertainty of the thermometer, so there are systematic errors as well: the heat capacity of the cup' + (rx.extra ? ', the thermometer and the solid' : ' and the thermometer') + ' is ignored, and the solution is assumed to have the specific heat capacity and density of water.' : 'The error is within the uncertainty of the thermometer.';
        }
      }
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 84, y: 226, w: 50, h: 120, tip: 'Touch to add this to the cup', onTap: function () { tapBtn('add'); } });
    b.work({ intro: 'Use your latest run. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'dT', q: 'Size of the temperature change in your latest run', unit: '°C', dp: 1, tol: 0.03, abs: 0.15, need: 'Record the temperature before and after adding first.', answer: function (rows) { var R = analyse(rows).filter(function (x) { return x.ok; }).pop(); return R ? Math.abs(R.dT) : null; }, how: 'ΔT = highest (or lowest) temperature reached − temperature just before adding.' },
      { id: 'q', q: 'Energy transferred to or from the solution, q = mcΔT (c = 4.18 J g⁻¹ K⁻¹)', unit: 'J', dp: 0, tol: 0.04, need: 'Record the temperature before and after adding first.', answer: function (rows) { var R = analyse(rows).filter(function (x) { return x.ok; }).pop(); return R ? R.q : null; }, how: 'q = mcΔT, where m is the mass of solution in grams (1 cm³ of solution is taken as 1 g).' },
      { id: 'dH', q: 'Enthalpy change of the reaction, with its sign', unit: 'kJ mol⁻¹', dp: 1, tol: 0.05, need: 'Record the temperature before and after adding first.', answer: function (rows) { var R = analyse(rows).filter(function (x) { return x.ok; }).pop(); return R ? R.dH : null; }, how: 'ΔH = −q ÷ n, in kJ per mole of the limiting reagent. It is negative if the temperature rose (exothermic).' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Energy is transferred to or from the surroundings.', ok: 1, why: 'The temperature change measured is smaller than the true one.' },
        { t: 'The cup and the thermometer also absorb some energy.', ok: 1, why: 'Their heat capacity is ignored in q = mcΔT.' },
        { t: 'The solution is assumed to have the density and specific heat capacity of water.', ok: 1, why: 'This is only an approximation.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Polystyrene is a poor conductor.', ok: 0, why: 'That is why it is used: it reduces heat loss.' },
        { t: 'The reaction is exothermic.', ok: 0, why: 'This is a property of the reaction, not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Record the temperature every 30 s and extrapolate the cooling line back to the time of mixing.', ok: 1, why: 'It corrects for energy lost while the reaction is happening.' },
        { t: 'Use a lid and a second cup or a beaker round the polystyrene cup.', ok: 1, why: 'Less energy is exchanged with the surroundings.' },
        { t: 'Use a thermometer reading to 0.1 °C, or a temperature probe.', ok: 1, why: 'The percentage uncertainty in ΔT is smaller.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a glass beaker so the thermometer is easier to see.', ok: 0, why: 'Glass conducts and absorbs more energy than polystyrene.' },
        { t: 'Use smaller volumes of solution.', ok: 0, why: 'The temperature change is the same but heat loss matters more.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why the line through the later readings is extrapolated back to the time of mixing.', a: 'The reaction and the mixing take time, and heat is lost to the surroundings while the temperature is rising, so the highest temperature recorded is lower than the temperature that would be reached if the reaction were instantaneous. Extrapolating the cooling line back to the time of mixing estimates that temperature, so it corrects ΔT for the heat lost.', marks: 3 },
      { q: 'State two assumptions made when q = mcΔT is used in this experiment.', a: 'Any two from: the solution has the same specific heat capacity as water (4.18 J g⁻¹ K⁻¹); its density is 1.00 g cm⁻³, so 50 cm³ has a mass of 50 g; the heat capacity of the cup and thermometer is negligible; no heat is exchanged with the surroundings.', marks: 2 },
      { q: 'A thermometer reads to ±0.1 °C. Calculate the percentage uncertainty in a temperature rise of 6.5 °C, and suggest one way to reduce it.', a: 'Two readings are used, so the uncertainty is ±0.2 °C. Percentage uncertainty = 0.2 ÷ 6.5 × 100 = 3.1%. Use more concentrated solutions to give a larger temperature rise, or a thermometer with a finer scale. Using larger volumes of the same solutions does not help, because ΔT stays the same.', marks: 3 },
      { q: 'In the displacement reaction, explain why the zinc is used in excess and as a powder.', a: 'An excess makes sure that all the copper(II) ions react, so the number of moles that reacted is known from the volume and concentration of the copper(II) sulfate. Powder has a large surface area, so the reaction is fast and there is less time for heat to be lost.', marks: 2 }
    ] : [
      { q: 'Why is a polystyrene cup with a lid used, and not a glass beaker?', a: 'Polystyrene is a good thermal insulator (a poor conductor) and the lid reduces heat loss by convection and evaporation. Less heat is exchanged with the surroundings, so the temperature change is closer to the true value.', marks: 2 },
      { q: 'Why is the mixture stirred all the time?', a: 'Stirring mixes the reagents so that they react quickly and completely, and it makes the temperature the same throughout the solution, so the thermometer shows the temperature of the whole solution.', marks: 2 },
      { q: '50 g of solution rises in temperature by 6.5 °C when 0.025 mol of water is formed in a neutralisation. Calculate the enthalpy change in kJ/mol. (c = 4.2 J/(g °C))', a: 'q = m × c × ΔT = 50 × 4.2 × 6.5 = 1365 J. Energy per mole = 1365 ÷ 0.025 = 54 600 J/mol = 54.6 kJ/mol. The temperature rose, so the reaction is exothermic: ΔH = −54.6 kJ/mol.', marks: 3 },
      { q: 'When ammonium nitrate dissolves in water the temperature falls. What does this show about the energy change?', a: 'The change is endothermic. Energy is taken in from the surroundings (here the water), so the temperature of the solution falls and ΔH is positive.', marks: 2 }
    ]);
  }
});
})();
