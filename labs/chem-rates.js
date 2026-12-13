/* EduVerse lab: rate of reaction. Marble chips (in excess) react with dilute hydrochloric acid and the carbon dioxide
   is collected in a 100 cm³ gas syringe. Each run is one curve of volume against time. The acid is the limiting
   reagent, so the final volume follows the moles of acid. A Level adds the initial rates method and the order. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-rates',
  title: 'Rate of reaction',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: {
    o: 'Follow the reaction between marble chips and dilute hydrochloric acid by collecting the gas, and find how the concentration of the acid, the temperature and the size of the chips change the rate.',
    a: 'Use the initial rates method to find the order of reaction with respect to hydrochloric acid, and explain the effects of concentration, temperature and surface area using collision theory.'
  },
  theory: {
    o: 'CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + H₂O(l) + CO₂(g). The rate is the volume of gas made each second, so it is the gradient of the volume–time graph: steepest at the start and zero when the reaction is over. The marble is in excess, so the acid decides the final volume: 2 mol of HCl give 1 mol of CO₂, and 1 mol of gas occupies 24 dm³ at r.t.p.',
    a: 'CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + H₂O(l) + CO₂(g). The initial rate is the gradient of the volume–time curve at t = 0. If rate = k[HCl]ⁿ, comparing initial rates at different concentrations gives the order n. Raising the temperature greatly increases the fraction of collisions with energy of at least the activation energy E<sub>a</sub>.'
  },
  apparatus: ['conical flask with a bung and delivery tube', '100 cm³ gas syringe, clamped horizontally', 'marble (calcium carbonate): large chips, small chips and powder', 'dilute hydrochloric acid of different concentrations', '25 cm³ measuring cylinder and a balance', 'water bath and thermometer', 'stop clock'],
  method: [
    'Choose the concentration of the acid, the temperature and the size of the marble chips. Each run uses 20 cm³ of acid and 5 g of marble, which is a large excess.',
    'Check that the syringe reads 0 cm³ and record this reading at 0 s.',
    'Add the marble, fit the bung at once and start the clock.',
    'The clock pauses at each reading time. Read the syringe and record the volume. Carry on until the volume stops changing.',
    'Empty the flask and set up a new run. Change one variable only and keep everything else the same.',
    'Compare the curves. The gradient at the start shows the initial rate. The level part shows the final volume.'
  ],
  safety: [
    'Wear eye protection when you handle acid.',
    'Fit the bung quickly. Any gas made before the bung is in place is lost.',
    'Check that the syringe plunger moves freely and that the joints are gas-tight.',
    'Use the same volume of acid and the same mass of marble in every run, and change one variable at a time.',
    'Choose amounts that give less than 100 cm³ of gas, so the plunger is not pushed out of the syringe.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var UC = AL ? 'mol dm⁻³' : 'mol/dm³', UR = AL ? 'cm³ s⁻¹' : 'cm³/s';
    var VACID = 20, VM = 24000, EA = 50000, RG = 8.314;
    var KS = { large: 0.009, small: 0.02, powder: 0.05 };           /* rate constants at 20 °C in s⁻¹ (first order in acid) */
    var NAME = { large: 'large chips', small: 'small chips', powder: 'powder' }, RANK = { large: 0, small: 1, powder: 2 };
    var run = null, phase = 'setup', mark = 0, shown = 0, zeroed = false, nRows = 0;

    function expected(c) { return c * VACID / 1000 / 2 * VM; }
    function vTrue(t) { return run ? run.vmax * (1 - Math.exp(-run.k * t)) : 0; }
    function condText(c, T, size) { return c.toFixed(2) + ' ' + UC + ', ' + T + ' °C, ' + NAME[size]; }

    var T = b.timer({ label: 'Lab clock', speed: 8, max: 900,
      onTick: function (t) { if (phase === 'run' && t >= mark) { T.pause(); phase = 'read'; settle(); ui(); } },
      onEnd: function () { if (phase === 'run') { mark = 900; settle(); } phase = 'done'; ui(); b.note('The lab clock has reached its limit of 900 s. Empty the flask and set up a new run.', 'gold'); }
    });
    var cConc = b.control({ id: 'conc', label: 'Concentration of acid', type: 'select', value: 0.2, options: [[0.1, '0.10 ' + UC], [0.2, '0.20 ' + UC], [0.3, '0.30 ' + UC], [0.4, '0.40 ' + UC]] });
    var cTemp = b.control({ id: 'temp', label: 'Temperature', type: 'range', min: 20, max: 50, step: 5, value: 20, unit: '°C' });
    var cSize = b.control({ id: 'size', label: 'Marble', type: 'select', value: 'small', options: [['large', 'Large chips'], ['small', 'Small chips'], ['powder', 'Powder']] });
    var cInt = b.control({ id: 'int', label: 'Take a reading every', type: 'select', value: 20, options: [[10, '10 s'], [20, '20 s']] });

    function newRun() {
      var n = 0, c = cConc(), tC = cTemp(), size = cSize();
      b.rows().forEach(function (r) { if (+r.n > n) n = +r.n; });
      run = { n: n + 1, c: c, T: tC, size: size, last: 0, timed: 0,
        label: (n + 1) + ': ' + condText(c, tC, size), cond: tC + ' °C, ' + NAME[size],
        k: KS[size] * Math.exp(EA / RG * (1 / 293.15 - 1 / (tC + 273.15))) * (1 + b.noise(0.04)),
        vmax: Math.min(99, expected(c) * (1 + b.noise(0.008))) };
    }
    /* the reading the syringe shows at the pause: the plunger sticks a little while gas is still coming off */
    function settle() {
      var v = vTrue(mark), left = 1 - v / run.vmax;
      shown = Math.max(run.last, Math.min(100, Math.max(0, Math.round(v + b.noise(0.4) * left))));
    }
    function ui() {
      start.disabled = phase !== 'setup';
      rec.disabled = !((phase === 'setup' && !zeroed) || phase === 'read');
      cConc.disable(!!run); cTemp.disable(!!run); cSize.disable(!!run);
    }

    b.stageSize(640, 400);
    b.draw(function (g, t) {
      var c = run ? run.c : cConc(), tC = run ? run.T : cTemp(), size = run ? run.size : cSize(), inFlask = phase !== 'setup';
      var V = phase === 'run' ? Math.max(run.last, Math.min(100, vTrue(T.t()))) : shown;
      var rate = run && (phase === 'run' || phase === 'read') ? run.k * (run.vmax - vTrue(T.t())) : 0, i;
      /* clamp stand and gas syringe */
      A.stand(g, 456, 34, 352, 84, -30);
      var x0 = 236, y = 84, k = 1.9, hx = x0 + k * V;
      A.label(g, 'gas syringe / cm³', x0 + 95, 48, { align: 'center', size: 11 });
      A.line(g, [[222, y], [x0, y]], C.glass, 5);
      A.rect(g, x0, y - 17, k * 100 + 6, 34, 'rgba(200,228,255,.06)', C.glass, 3);
      for (i = 0; i <= 100; i += 5) {
        A.line(g, [[x0 + k * i, y - 17], [x0 + k * i, y - 17 + (i % 10 ? 5 : 9)]], C.dim, 1);
        if (i % 20 === 0) A.label(g, i, x0 + k * i, y + 27, { align: 'center', size: 10 });
      }
      A.rect(g, hx + 7, y - 4, 190, 8, 'rgba(200,228,255,.3)', C.glass);
      A.rect(g, hx, y - 15, 7, 30, C.metal);
      A.rect(g, hx + 197, y - 16, 5, 32, C.metal, null, 2);
      A.label(g, 'plunger', hx + 202, y - 27, { align: 'right', size: 11 });
      /* water bath, thermometer and flask */
      var hot = tC - 20, bath = 'rgba(' + Math.round(90 + 5 * hot) + ',' + Math.round(170 - 1.5 * hot) + ',' + Math.round(255 - 4 * hot) + ',.24)';
      A.beaker(g, 84, 250, 162, 95, { level: 0.74, liquid: bath });
      A.thermometer(g, 100, 172, 165, { t: tC, min: 0, max: 60 });
      A.label(g, 'thermometer', 100, 160, { align: 'center', size: 11 });
      A.flask(g, 110, 190, 110, 130, { level: 0.3, liquid: 'rgba(170,215,255,.4)' });
      var by = inFlask ? 184 : 166;
      A.line(g, [[165, by + 8], [165, y], [224, y]], C.glass, 3);
      A.rect(g, 147, by, 36, 13, C.wood, null, 3);
      A.leader(g, 'bung', 198, by + 6, 184, by + 6, { size: 11 });
      A.leader(g, 'delivery tube', 186, 132, 167, 132, { size: 11 });
      /* the marble: on a dish before it is added, then at the bottom of the flask */
      function marble(cx, cy, w) {
        var n = size === 'large' ? 4 : size === 'small' ? 10 : 46, r = size === 'large' ? 5.5 : size === 'small' ? 3 : 1.1;
        for (var j = 0; j < n; j++) A.circle(g, cx - w / 2 + (j + 0.5) * w / n, cy - (size === 'large' ? 0 : (j * 7 % 3) * (size === 'small' ? 2.2 : 1.6)), r, '#dcd6c6', size === 'powder' ? null : 'rgba(0,0,0,.35)');
      }
      if (inFlask) {
        marble(165, 312, 84);
        if (rate > 0.004) A.bubbles(g, 124, 294, 82, 20, Math.min(26, Math.ceil(rate * 14) + 1), t);
        A.leader(g, 'marble (in excess)', 262, 338, 209, 314, { size: 11 });
      } else {
        A.line(g, [[20, 226], [30, 236], [62, 236], [72, 226]], C.glass, 2);
        marble(46, 231, 30);
        A.label(g, '5 g of marble\n' + NAME[size], 46, 196, { align: 'center', size: 11 });
      }
      A.leader(g, VACID + ' cm³ of HCl(aq)\n' + c.toFixed(2) + ' ' + UC, 262, 296, 206, 304, { size: 11 });
      A.leader(g, 'water bath', 262, 364, 247, 340, { size: 11 });
      A.meter(g, 20, 14, { label: 'WATER BATH', value: tC, unit: '°C' });
      if (run) A.label(g, 'Run ' + run.n, 128, 37, { color: C.ink, bold: true });
      /* magnified syringe scale */
      A.line(g, [[hx, y + 34], [522, 284]], C.faint, 1, [3, 4]);
      A.zoom(g, 522, 196, { value: V, minor: 1, major: 10, unit: 'cm³', title: 'Syringe scale', w: 100, h: 176 });
      /* the scale runs from 0 to 100 only: cover the divisions the zoom would draw beyond its ends */
      var zp = 160 / 24, z0 = 284 + V * zp + 7, z1 = 284 - (100 - V) * zp - 7;
      if (z0 < 370) A.rect(g, 524, z0, 96, 370 - z0, '#0d1117');
      if (z1 > 198) A.rect(g, 524, 198, 96, z1 - 198, '#0d1117');
    });

    var start = b.action('Add the marble and start the clock', function () {
      if (phase !== 'setup') return;
      if (!run) newRun();
      phase = 'run'; mark = cInt(); ui();
      b.note('Run ' + run.n + ' has started: ' + condText(run.c, run.T, run.size) + '. The clock pauses every ' + cInt() + ' s. Read the syringe and record the volume each time.' + (zeroed ? '' : ' You did not record the reading at 0 s, so remember that this curve starts at 0 cm³.'));
      T.start();
    }, { gold: true, id: 'start' });
    var rec = b.action('Record the volume', function () {
      if (phase === 'setup') { if (zeroed) return; if (!run) newRun(); mark = 0; shown = 0; ui(); }
      else if (phase !== 'read') return;
      var fin = mark > 0 && shown === run.last && vTrue(mark) > run.vmax - 0.5;
      b.record({ run: run.label, n: run.n, c: run.c, T: run.T, size: run.size, cond: run.cond, t: mark, V: shown, fin: fin ? 1 : 0 });
    }, { id: 'record' });
    b.action('Empty the flask: new run', function () {
      if (run && (phase === 'run' || phase === 'read') && vTrue(T.t()) < run.vmax - 0.5) b.note('You stopped Run ' + run.n + ' while gas was still being made, so its final volume is not known. Set up the next run.', 'bad');
      else b.note('The flask is rinsed and refilled with fresh acid and the syringe is back at 0 cm³. Choose the conditions for the next run and change one variable only.');
      fresh();
    }, { id: 'new' });
    function fresh() { T.reset(); run = null; phase = 'setup'; mark = 0; shown = 0; zeroed = false; ui(); }

    /* a reading has just been added to the table (straight away, or after the student typed the scale reading) */
    b.onChange = function (rs) {
      var more = rs.length > nRows; nRows = rs.length;
      if (!more || !run) return;
      var last = rs[rs.length - 1];
      if (phase === 'setup') { zeroed = true; ui(); b.note('Run ' + run.n + ' is set up: ' + condText(run.c, run.T, run.size) + '. Now add the marble and start the clock.'); return; }
      if (phase !== 'read') return;
      run.last = shown; run.timed++;
      if (last && last.fin) {
        phase = 'done'; ui();
        b.note('The volume has stopped changing at ' + shown + ' cm³: all the acid has reacted. Empty the flask and set up the next run, changing one variable only.', 'ok');
        return;
      }
      if (run.timed === 1 && shown > 0.6 * run.vmax) b.note('More than half of the gas was made before your first reading. This reaction is too fast to follow well. Take readings every 10 s, or use larger chips, a lower temperature or more dilute acid.', 'gold');
      mark += cInt(); phase = 'run'; ui(); T.start();
    };
    b.onReset(function () { fresh(); b.note(''); });

    b.table({ columns: [
      { id: 'run', head: 'Run: acid, temperature, marble', text: true },
      { id: 't', head: 'Time t / s', dp: 0 },
      { id: 'V', head: 'Volume of gas V / cm³', dp: 0, read: { tol: 1, hint: 'Each small division on the syringe is 1 cm³. Read the scale at the teal line, to the nearest 1 cm³.' } }
    ], empty: 'No readings yet. Record the syringe reading at 0 s, then add the marble and start the clock.' });
    nRows = b.rows().length; ui();

    /* group the readings by run and work out the initial rate and the final volume of each run */
    function analyse(rows) {
      var by = {}, list = [];
      rows.forEach(function (r) {
        var v = parseFloat(r.V), t = parseFloat(r.t);
        if (!isFinite(v) || !isFinite(t) || !KS[r.size]) return;
        if (!by[r.n]) { by[r.n] = { n: r.n, c: +r.c, T: +r.T, size: r.size, cond: r.cond, pts: [], done: false }; list.push(by[r.n]); }
        by[r.n].pts.push({ t: t, V: v }); if (r.fin) by[r.n].done = true;
      });
      return list.filter(function (R) {
        R.pts.sort(function (p, q) { return p.t - q.t; });
        var timed = R.pts.filter(function (p) { return p.t > 0; }), at20 = timed.filter(function (p) { return p.t === 20; })[0];
        if (!timed.length) return false;
        R.end = R.pts[R.pts.length - 1]; R.exp = expected(R.c);
        /* O Level: the average rate up to the 20 s reading. A Level: the gradient at t = 0 of the curve through
           the origin and the first two readings, which is (4V1 - V2) / (2 dt) when the readings are dt apart. */
        R.first = AL ? timed[0] : at20 || timed[0]; R.second = timed[1]; R.rate = R.first.V / R.first.t; R.tangent = false;
        if (AL && R.second && Math.abs(R.second.t - 2 * R.first.t) < 1e-6 && 4 * R.first.V - R.second.V > 0) { R.tangent = true; R.rate = (4 * R.first.V - R.second.V) / (2 * R.first.t); }
        R.fast = R.first.V > 0.4 * (R.done ? R.end.V : R.exp);
        return true;
      });
    }
    /* the initial rate of a run, given on the row of its first timed reading only (one point for each run on the rate graph) */
    function rateOf(r) { var R = analyse(b.rows()).filter(function (x) { return x.n === r.n; })[0]; return R && R.first.t === parseFloat(r.t) ? R.rate : NaN; }

    b.graph({ title: 'Graph of volume of gas against time', x: 't', y: 'V', xLabel: 'time t / s', yLabel: 'volume of gas V / cm³', fit: 'smooth', series: 'run', seriesLabel: 'Run ' });
    if (AL) b.graph({ title: 'Graph of initial rate against concentration of acid', x: 'c', y: function (r) { return rateOf(r); }, filter: function (r) { return isFinite(rateOf(r)); }, xLabel: '[HCl] / mol dm⁻³', yLabel: 'initial rate / cm³ s⁻¹', fit: 'origin', series: 'cond' });

    b.conclusion(function (rows) {
      var Rs = analyse(rows), h = '', i, j;
      if (!Rs.length) return '<span class="muted">Record the volume at 0 s, start a run and keep recording until the volume stops changing. The initial rate and the final volume of each run then appear here.</span>';
      function tag(R) { return '<strong>Run ' + R.n + '</strong> (' + condText(R.c, R.T, R.size) + ')'; }
      Rs.forEach(function (R) {
        h += tag(R) + ': ' + (R.tangent ? 'readings of ' + R.first.V + ' and ' + R.second.V + ' cm³ at ' + R.first.t + ' and ' + R.second.t + ' s give a gradient at t = 0 of (4 × ' + R.first.V + ' − ' + R.second.V + ') ÷ (2 × ' + R.first.t + ') = <b>' + R.rate.toFixed(2) + ' ' + UR + '</b>. '
          : R.first.V + ' cm³ in the first ' + R.first.t + ' s, so initial rate ≈ ' + R.first.V + ' ÷ ' + R.first.t + ' = <b>' + R.rate.toFixed(2) + ' ' + UR + '</b>. ') +
          (R.fast ? 'More than 40% of the gas had been collected by the first reading, so the true initial rate is higher than this. ' : '') +
          (R.done ? 'Final volume = <b>' + R.end.V + ' cm³</b>.' : 'The volume was still rising at the last reading (' + R.end.V + ' cm³ at ' + R.end.t + ' s), so the final volume is not known.') + '<br>';
      });
      var D = Rs.filter(function (R) { return R.done; })[0];
      if (D) {
        var nH = D.c * VACID / 1000;
        h += '<br><strong>Check on the final volume of Run ' + D.n + '.</strong> Moles of HCl = ' + D.c.toFixed(2) + ' × ' + VACID + ' ÷ 1000 = ' + nH.toFixed(4) + ' mol. Moles of CO₂ = ' + nH.toFixed(4) + ' ÷ 2 = ' + (nH / 2).toFixed(4) + ' mol. Volume at r.t.p. = ' + (nH / 2).toFixed(4) + ' × 24 000 = <b>' + D.exp.toFixed(0) + ' cm³</b>. Your syringe gave ' + D.end.V + ' cm³. ' + (Math.abs(D.end.V - D.exp) <= 2.5 ? 'The two agree within the error of the syringe, so the acid was the limiting reagent and all of it reacted.' : 'Check your last readings for this run: the two should agree to within about 2 cm³.') + '<br>';
      }
      /* fair comparisons: two runs that differ in one variable only */
      var said = {}, lines = [];
      function times(x) { return isFinite(x) && x > 0 ? x.toFixed(1) + ' times' : 'many times'; }
      for (i = 0; i < Rs.length && lines.length < 6; i++) for (j = i + 1; j < Rs.length && lines.length < 6; j++) {
        var P = Rs[i], Q = Rs[j], dc = P.c !== Q.c, dT = P.T !== Q.T, ds = P.size !== Q.size, lo, hi, s;
        if (dc + dT + ds !== 1) continue;
        if (dc) { lo = P.c < Q.c ? P : Q; hi = lo === P ? Q : P; }
        else if (dT) { lo = P.T < Q.T ? P : Q; hi = lo === P ? Q : P; }
        else { lo = RANK[P.size] < RANK[Q.size] ? P : Q; hi = lo === P ? Q : P; }
        s = 'Runs ' + P.n + ' and ' + Q.n + ' differ only in the ' + (dc ? 'concentration of the acid' : dT ? 'temperature' : 'size of the marble pieces') + '. ';
        s += (dc ? 'The ' + hi.c.toFixed(2) + ' ' + UC + ' acid' : dT ? 'The run at ' + hi.T + ' °C' : 'The ' + NAME[hi.size]) + ' gave an initial rate ' + times(hi.rate / lo.rate) + ' that of ' + (dc ? 'the ' + lo.c.toFixed(2) + ' ' + UC + ' acid' : dT ? 'the run at ' + lo.T + ' °C' : 'the ' + NAME[lo.size]) + '.';
        if (lo.done && hi.done) s += dc ? ' The final volume was ' + times(hi.end.V / lo.end.V) + ' as large (' + hi.end.V + ' and ' + lo.end.V + ' cm³), because the final volume is proportional to the moles of acid.' : ' The final volumes (' + lo.end.V + ' and ' + hi.end.V + ' cm³) are the same within the error of the syringe, because both runs used the same amount of acid.';
        var why = dc ? 'c' : dT ? 'T' : 's';
        if (!said[why]) {
          said[why] = 1;
          s += dc ? ' In more concentrated acid there are more acid particles in each cm³, so they collide with the marble more often.'
            : dT ? (AL ? ' At the higher temperature a much larger fraction of the collisions has energy of at least the activation energy. The collisions are also slightly more frequent.' : ' At the higher temperature the particles move faster, so they collide more often and more of the collisions have enough energy to react.')
            : ' Smaller pieces have a larger surface area, so more acid particles collide with the marble each second.';
        }
        lines.push(s);
      }
      if (AL && Rs.some(function (R) { return R.tangent; })) h += 'The gradient at t = 0 is taken from the curve through the origin and the first two readings, (4V₁ − V₂) ÷ 2Δt. A tangent drawn on your graph at t = 0 should agree with it.<br>';
      if (lines.length) h += '<br><strong>What the comparison shows.</strong> ' + lines.join('<br>');
      else h += '<br>' + (Rs.length > 1 ? 'None of your runs differ in one variable only, so they cannot be compared fairly. Do a run that changes one variable and keeps the other two the same.' : 'Now empty the flask and do another run. Change one variable only, then compare the two curves.');
      if (AL) {
        var groups = {}, names = [], o = '';
        Rs.forEach(function (R) { if (!(R.rate > 0)) return; if (!groups[R.cond]) { groups[R.cond] = []; names.push(R.cond); } groups[R.cond].push(R); });
        names.forEach(function (nm) {
          var G = groups[nm], kinds = {}; G.forEach(function (R) { kinds[R.c] = 1; });
          if (Object.keys(kinds).length < 2) return;
          var lf = b.linfit(G.map(function (R) { return { x: Math.log(R.c), y: Math.log(R.rate) }; })), of = b.linfit(G.map(function (R) { return { x: R.c, y: R.rate }; }), true);
          if (!lf || !of) return;
          o += 'At ' + nm + ': a graph of log(initial rate) against log[HCl] has gradient ' + lf.m.toFixed(2) + ', so the order with respect to HCl is ' +
            (Math.abs(lf.m - 1) < 0.25 ? '<b>1</b>. The initial rate is proportional to [HCl], so rate = k[HCl], and the line through the origin has gradient ' + b.sig(of.m, 3) + ' cm³ s⁻¹ per mol dm⁻³.' : 'not clear from these runs. Repeat them, taking readings every 10 s, and check that only the concentration changes.') + '<br>';
        });
        h += '<br><br><strong>Order of reaction.</strong> ' + (o || 'Do runs at two or more concentrations, with the same temperature and the same marble, to find the order with respect to HCl.');
      }
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 20, y: 206, w: 76, h: 44, tip: 'Touch the marble chips to add them', onTap: function () { tapBtn('start'); } });
    b.work({ intro: 'Use your latest run. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'r0', q: 'Average rate of reaction up to the first timed reading of your latest run', unit: 'cm³ s⁻¹', dp: 2, tol: 0.05, abs: 0.02, need: 'Start a run and record the volume of gas first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R ? R.first.V / R.first.t : null; }, how: 'Rate = volume of gas ÷ time taken, using the first reading after t = 0.' },
      { id: 'rAll', q: 'Average rate of reaction over the whole of that run, up to your last reading', unit: 'cm³ s⁻¹', dp: 2, tol: 0.05, abs: 0.02, need: 'Start a run and record the volume of gas first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R && R.end.t > 0 ? R.end.V / R.end.t : null; }, how: 'Average rate = final volume ÷ total time. It is smaller than the rate at the start because the acid is used up.' },
      { id: 'unc', q: 'Percentage uncertainty in the first timed volume of that run, taking the syringe as ±1 cm³', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Start a run and record the volume of gas first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R && R.first.V > 0 ? 1 / R.first.V * 100 : null; }, how: 'Percentage uncertainty = (1 ÷ V) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Some gas escapes before the bung is pushed in.', ok: 1, why: 'The first volumes are too small.' },
        { t: 'The marble chips are not all the same size, so the surface area varies.', ok: 1, why: 'Rate depends on surface area.' },
        { t: 'The reaction warms the mixture slightly.', ok: 1, why: 'Temperature is then not constant.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Carbon dioxide is a gas.', ok: 0, why: 'Collecting the gas is how the rate is followed.' },
        { t: 'The acid is in excess.', ok: 0, why: 'That is intended, so the marble limits the amount of gas.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Hold the marble in a small tube inside the flask and tip it in after the bung is fitted.', ok: 1, why: 'No gas is lost at the start.' },
        { t: 'Use a water bath to keep the temperature constant.', ok: 1, why: 'Temperature no longer changes during the run.' },
        { t: 'Weigh the flask on a balance and record the loss in mass with a data logger.', ok: 1, why: 'Readings are continuous and none are missed.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use larger marble chips to slow it down.', ok: 0, why: 'That changes the surface area, which is one of the variables.' },
        { t: 'Shake the flask at some times and not others.', ok: 0, why: 'Shaking must be the same throughout, or it becomes another variable.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Describe how the initial rate is found from a graph of volume against time, and explain why initial rates are used to compare the runs.', a: 'Draw a tangent to the curve at t = 0 and find its gradient. At t = 0 the concentration of the acid is known exactly, because it is the value that was made up. Later the concentration has fallen by an unknown amount.', marks: 3 },
      { q: 'The initial rate doubles when the concentration of the acid is doubled. Deduce the order with respect to HCl and write the rate equation.', a: 'First order with respect to HCl, because the rate is directly proportional to the concentration. Rate = k[HCl]. The calcium carbonate is a solid, so it does not appear in the rate equation, but its surface area changes the value of k.', marks: 2 },
      { q: 'Use the Boltzmann distribution to explain why a small rise in temperature gives a large increase in rate.', a: 'At the higher temperature the curve is lower and its peak moves to higher energy, so the area under the curve beyond the activation energy is much larger. A much greater fraction of the particles has energy of at least Ea, so more of the collisions are successful. The increase in collision frequency is small by comparison.', marks: 3 },
      { q: 'In a real laboratory the final volume is often slightly below the calculated value. Suggest two reasons.', a: 'Some carbon dioxide escapes before the bung is fitted. Carbon dioxide is slightly soluble in water, so some stays dissolved in the solution. A plunger that sticks or a leaking joint also gives a low reading.', marks: 2 }
    ] : [
      { q: 'Explain why the curve becomes less steep and then levels off.', a: 'The acid is used up as it reacts, so its concentration falls. There are fewer collisions each second between acid particles and the marble, so the rate falls. The curve is level when all the acid has reacted and no more gas is made.', marks: 3 },
      { q: 'The experiment is repeated with the same volume of acid of half the concentration. Describe how the curve changes.', a: 'It is less steep at the start, because the rate is lower. It levels off at half the final volume, because there are half as many moles of acid and the acid is the limiting reagent.', marks: 2 },
      { q: 'Use ideas about particles to explain why the reaction is faster at a higher temperature.', a: 'The particles have more kinetic energy and move faster, so they collide more often. More of the collisions have enough energy (the activation energy) to react, so there are more successful collisions each second.', marks: 3 },
      { q: 'Calculate the volume of carbon dioxide, at r.t.p., made when 20 cm³ of 0.40 mol/dm³ hydrochloric acid reacts with an excess of marble.', a: 'Moles of HCl = 0.40 × 20 ÷ 1000 = 0.0080 mol. Moles of CO₂ = 0.0080 ÷ 2 = 0.0040 mol. Volume = 0.0040 × 24 000 = 96 cm³.', marks: 3 }
    ]);
  }
});
})();
