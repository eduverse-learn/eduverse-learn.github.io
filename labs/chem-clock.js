/* EduVerse lab: iodine clock and order of reaction (A Level). Hydrogen peroxide oxidises iodide ions in acid.
   A small fixed amount of thiosulfate removes the iodine until it runs out, then starch turns the solution
   blue-black. The student makes up each mixture from stock solutions (total 50 cm³), adds the hydrogen peroxide
   last and stops a real-time clock at the colour change. The model is rate = k[H₂O₂][I⁻], zero order in H⁺. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-clock',
  title: 'Iodine clock and order of reaction',
  papers: 'Paper 3: Advanced Practical Skills, and Paper 5: Planning, Analysis and Evaluation',
  aim: 'Use an iodine clock reaction to find the order of reaction with respect to iodide ions, hydrogen peroxide and hydrogen ions, and write the rate equation.',
  theory: 'H₂O₂(aq) + 2I⁻(aq) + 2H⁺(aq) → I₂(aq) + 2H₂O(l). A small, fixed amount of thiosulfate removes the iodine as fast as it forms: I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻. When the thiosulfate runs out, iodine stays in the solution and turns the starch blue-black. The same amount of iodine is made in each clock time t, so the initial rate is proportional to 1/t.',
  apparatus: ['conical flask on a white tile, with a white card behind it', 'potassium iodide solution, 0.100 mol dm⁻³', 'hydrogen peroxide solution, 0.100 mol dm⁻³', 'dilute sulfuric acid, 0.25 mol dm⁻³ (so [H⁺] = 0.50 mol dm⁻³)', 'sodium thiosulfate solution, 0.0050 mol dm⁻³, with starch solution added', 'distilled water', 'a 25 cm³ measuring cylinder for each solution (burettes give more accurate volumes)', 'stop clock'],
  method: [
    'Set the volumes of potassium iodide, hydrogen peroxide, acid and water. With the 5 cm³ of thiosulfate and starch, the total must be 50 cm³ in every run.',
    'Mix everything except the hydrogen peroxide in the flask.',
    'Add the hydrogen peroxide and start the clock at the same moment.',
    'Stop the clock at the moment the solution turns blue-black, then record the run.',
    'Change the volume of potassium iodide only, and change the water to keep the total at 50 cm³. Time at least four different volumes.',
    'Go back to the first mixture. Change the volume of hydrogen peroxide only, and then the volume of acid only, in the same way.',
    'For each reactant, plot 1000/t against its concentration in the mixture and decide the order.'
  ],
  safety: [
    'Wear eye protection. Hydrogen peroxide and dilute sulfuric acid are irritants.',
    'Add the hydrogen peroxide last and start the clock as it goes in: the reaction starts at once.',
    'Swirl once to mix, then leave the flask on the white tile so that the colour change is easy to see.',
    'Use the same volume of thiosulfate in every run and keep the total volume at 50 cm³.',
    'Keep the temperature the same for every run, because the rate constant changes with temperature.',
    'Wash out the flask between runs. Solution left behind changes the concentrations in the next run.'
  ],
  setup: function (b, ctx) {
    var C = b.col, A = b.art;
    var SK = 0.1, SH = 0.1, SA = 0.5, ST = 0.005, VT = 5, VTOT = 50, K = 0.02;   /* stock concentrations in mol dm⁻³; k in dm³ mol⁻¹ s⁻¹ */
    var I2 = 0.5 * ST * VT / VTOT;                                               /* iodine made when the colour appears, mol dm⁻³ */
    var phase = 'setup', run = null, t0 = 0, elapsed = 0, nRows = 0;
    var host = ctx && ctx.frame && ctx.frame.main;
    var VARS = [
      { v: 'vK', c: 'cI', name: '[I⁻]', sp: 'I⁻', what: 'potassium iodide', o: ['vH', 'vA'] },
      { v: 'vH', c: 'cH', name: '[H₂O₂]', sp: 'H₂O₂', what: 'hydrogen peroxide', o: ['vK', 'vA'] },
      { v: 'vA', c: 'cA', name: '[H⁺]', sp: 'H⁺', what: 'acid', o: ['vK', 'vH'] }
    ];

    function now() { return performance.now() / 1000; }
    function total(r) { return +r.vK + +r.vH + +r.vA + +r.vW + VT; }
    /* [I⁻] stays constant (the thiosulfate re-forms it) and [H₂O₂] falls exponentially, so the time to make the fixed
       amount of iodine is t = −ln(1 − Δ/[H₂O₂]) ÷ (k[I⁻]), which is very close to Δ ÷ (k[H₂O₂][I⁻]). */
    function clockTime(r) { var tot = total(r), cI = SK * r.vK / tot, cH = SH * r.vH / tot, d = 0.5 * ST * VT / tot; return -Math.log(1 - d / cH) / (K * cI); }
    function sup(n) { return String(n).replace(/[-0-9]/g, function (ch) { return ch === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(+ch); }); }
    function sci(v) { var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e); if (m.toFixed(2) === '10.00') { m = 1; e++; } return m.toFixed(2) + ' × 10' + sup(e); }

    var cK = b.control({ id: 'vk', label: 'Potassium iodide', type: 'range', min: 5, max: 25, step: 5, value: 10, unit: 'cm³' });
    var cH = b.control({ id: 'vh', label: 'Hydrogen peroxide', type: 'range', min: 5, max: 25, step: 5, value: 10, unit: 'cm³' });
    var cA = b.control({ id: 'va', label: 'Sulfuric acid', type: 'range', min: 5, max: 20, step: 5, value: 10, unit: 'cm³' });
    var cW = b.control({ id: 'vw', label: 'Water', type: 'range', min: 0, max: 25, step: 5, value: 15, unit: 'cm³' });
    var rd = b.readout('Stop clock'); rd.set('0.0 s');
    function chosen() { return { vK: cK(), vH: cH(), vA: cA(), vW: cW() }; }

    b.stageSize(640, 380);
    b.draw(function (g) {
      var m = run || chosen(), tot = total(m), mixed = phase !== 'setup', live = phase === 'run' || phase === 'stopped';
      var el = live ? now() - t0 : 0, q = live ? Math.max(0, Math.min(1, (el - run.tc) / 0.25)) : 0;
      if (phase === 'run') { elapsed = el; rd.set(el.toFixed(1) + ' s'); if (el > run.tc + 60) stop(true); }
      if (phase === 'stopped' && q >= 1) b.animate(false);

      A.label(g, 'Stock solutions / mol dm⁻³:   KI 0.100    H₂O₂ 0.100    H₂SO₄ 0.25    Na₂S₂O₃ 0.0050', 16, 20, { size: 11 });
      A.label(g, 'Total volume: ' + VT + ' + ' + m.vK + ' + ' + m.vA + ' + ' + m.vW + ' + ' + m.vH + ' = ' + tot + ' cm³' + (tot === VTOT ? '' : '. It should be ' + VTOT + ' cm³.'), 16, 44, { color: tot === VTOT ? C.ok : C.bad });

      /* the measured solutions */
      A.line(g, [[8, 324], [340, 324]], C.faint, 1);
      A.cylinder(g, 26, 190, 28, 130, { max: 25, step: 5, value: mixed ? 0 : VT, liquid: 'rgba(150,225,205,.36)' });
      A.cylinder(g, 86, 190, 28, 130, { max: 25, step: 5, value: mixed ? 0 : m.vK });
      A.cylinder(g, 146, 190, 28, 130, { max: 25, step: 5, value: mixed ? 0 : m.vA, liquid: 'rgba(255,170,150,.36)' });
      A.cylinder(g, 206, 190, 28, 130, { max: 25, step: 5, value: mixed ? 0 : m.vW });
      A.cylinder(g, 286, 190, 28, 130, { max: 25, step: 5, value: live ? 0 : m.vH, liquid: 'rgba(190,170,255,.4)' });
      A.label(g, 'thiosulfate\n+ starch\n' + VT + ' cm³', 40, 340, { align: 'center', size: 11 });
      A.label(g, 'KI\n' + m.vK + ' cm³', 100, 340, { align: 'center', size: 11 });
      A.label(g, 'acid\n' + m.vA + ' cm³', 160, 340, { align: 'center', size: 11 });
      A.label(g, 'water\n' + m.vW + ' cm³', 220, 340, { align: 'center', size: 11 });
      A.label(g, 'H₂O₂\n' + m.vH + ' cm³', 300, 340, { align: 'center', size: 11 });
      if (!live) A.label(g, 'add last', 300, 176, { align: 'center', size: 11, color: C.gold });

      /* the flask on a white tile, with a white card behind it */
      A.rect(g, 380, 82, 228, 240, '#e4e7ea', null, 6);
      A.rect(g, 370, 320, 248, 7, '#f6f6f3', '#9aa4b0', 2);
      var x = 418, y = 118, w = 152, h = 202, nw = w * 0.28, nx = x + (w - nw) / 2, nh = h * 0.38, V = !mixed ? 0 : live ? tot : tot - m.vH;
      function mix(a, c) { return Math.round(a + (c - a) * q); }
      A.flask(g, x, y, w, h, { level: V > 0 ? 0.08 + V / 100 * 0.45 : 0, liquid: 'rgba(' + mix(150, 16) + ',' + mix(195, 20) + ',' + mix(235, 52) + ',' + (0.3 + 0.67 * q).toFixed(3) + ')' });
      A.line(g, [[nx, y], [nx, y + nh], [x, y + h - 4], [x + 3, y + h], [x + w - 3, y + h], [x + w, y + h - 4], [nx + nw, y + nh], [nx + nw, y]], '#5b6672', 2);
      A.label(g, 'conical flask', 494, 100, { align: 'center', size: 11, color: '#39424d' });
      A.label(g, 'white tile under the flask, white card behind', 494, 342, { align: 'center', size: 11 });
      if (phase === 'run') A.label(g, 'Stop the clock when the solution turns blue-black', 494, 360, { align: 'center', size: 11, color: C.gold });
    });

    function mixUp() {
      var m = chosen(), tot = total(m);
      run = { vK: m.vK, vH: m.vH, vA: m.vA, vW: m.vW, ok: false, t: 0 }; run.tc = clockTime(run) * (1 + b.noise(0.02));
      phase = 'mixed';
      if (tot !== VTOT) b.note('The total volume will be ' + tot + ' cm³, not ' + VTOT + ' cm³. The thiosulfate will be ' + (tot > VTOT ? 'more dilute' : 'more concentrated') + ' than in a 50 cm³ run, so a different amount of iodine has to form before the colour appears, and 1/t cannot be compared fairly. Wash out the flask and change the volume of water.', 'bad');
      else b.note('The flask holds the potassium iodide, acid, water, thiosulfate and starch. Add the hydrogen peroxide last: the reaction starts as soon as it goes in.');
      ui();
    }
    function start() {
      phase = 'run'; t0 = now(); elapsed = 0; b.animate(true); ui();
      b.note('The clock is running. Stop it at the moment the solution turns blue-black.');
    }
    function stop(auto) {
      if (phase !== 'run') return;
      elapsed = now() - t0; phase = 'stopped'; run.t = Math.round(elapsed * 10) / 10; rd.set(run.t.toFixed(1) + ' s');
      var late = elapsed - run.tc;
      if (auto) { run.ok = false; b.note('The solution turned blue-black a minute ago and the clock was still running. This run is wasted. Wash out the flask and repeat it.', 'bad'); }
      else if (late < 0) { run.ok = false; b.note('You stopped the clock at ' + run.t.toFixed(1) + ' s, before the solution turned blue-black. This run is wasted. Wash out the flask and repeat it.', 'bad'); }
      else if (late > 2.5) { run.ok = true; b.note('The solution turned blue-black about ' + late.toFixed(0) + ' s before you stopped the clock, so ' + run.t.toFixed(1) + ' s is too long. It is better to wash out the flask and repeat this run than to record it.', 'bad'); }
      else { run.ok = true; b.note('Clock stopped at ' + run.t.toFixed(1) + ' s. Record the run.', 'ok'); }
      ui();
    }
    function fresh() { phase = 'setup'; run = null; elapsed = 0; rd.set('0.0 s'); b.animate(false); ui(); }
    function ui() {
      var locked = phase !== 'setup';
      go.textContent = phase === 'mixed' ? 'Add the H₂O₂ and start the clock' : phase === 'run' ? 'Stop the clock: blue-black' : 'Mix all except the H₂O₂';
      go.disabled = phase === 'stopped';
      rec.disabled = !(phase === 'stopped' && run && run.ok);
      wash.disabled = phase === 'setup';
      cK.disable(locked); cH.disable(locked); cA.disable(locked); cW.disable(locked);
    }

    var go = b.action('Mix all except the H₂O₂', function () { if (phase === 'setup') mixUp(); else if (phase === 'mixed') start(); else if (phase === 'run') stop(); }, { gold: true, id: 'go' });
    var rec = b.action('Record this run', function () {
      if (phase !== 'stopped' || !run || !run.ok) return;
      b.record({ mix: run.vK + ' + ' + run.vH + ' + ' + run.vA + ' + ' + run.vW, vK: run.vK, vH: run.vH, vA: run.vA, vW: run.vW, t: run.t });
    }, { id: 'record' });
    var wash = b.action('Wash out the flask', function () { fresh(); b.note('The flask is clean and dry. Set up the next mixture.'); }, { id: 'wash' });

    /* the table headings are long, so let them wrap instead of making the table scroll sideways */
    function wrapHeads() { if (!host) return; var th = host.querySelectorAll('.lbTable th'), i; for (i = 0; i < th.length; i++) { th[i].style.whiteSpace = 'normal'; th[i].style.minWidth = '64px'; } }
    b.onChange = function (rs) {
      var more = rs.length > nRows, last = rs[rs.length - 1]; nRows = rs.length; wrapHeads();
      if (!more || phase !== 'stopped') return;
      fresh();
      if (total(last) !== VTOT) b.note('Recorded, but the total volume of this run was not 50 cm³, so it is left off the graphs. The flask has been washed out.', 'gold');
      else b.note('Recorded. The flask has been washed out. Change one volume only, and change the water to keep the total at 50 cm³. Repeat a run to check its time.', 'ok');
    };
    b.onReset(function () { fresh(); b.note(''); });

    b.table({ columns: [
      { id: 'mix', head: 'Volumes of KI + H₂O₂ + acid + water / cm³', text: true },
      { id: 'cI', head: '[I⁻] / mol dm⁻³', dp: 4, calc: function (r) { return SK * r.vK / total(r); } },
      { id: 'cH', head: '[H₂O₂] / mol dm⁻³', dp: 4, calc: function (r) { return SH * r.vH / total(r); } },
      { id: 'cA', head: '[H⁺] / mol dm⁻³', dp: 3, calc: function (r) { return SA * r.vA / total(r); } },
      { id: 't', head: 'Clock time t / s', dp: 1 },
      { id: 'rate', head: '1000/t / s⁻¹', dp: 1, calc: function (r) { return 1000 / r.t; } }
    ], empty: 'No results yet. Mix the solutions, add the hydrogen peroxide last, and stop the clock when the solution turns blue-black.' });
    nRows = b.rows().length; wrapHeads(); ui();

    function fair(r) { return total(r) === VTOT && +r.t > 0; }
    function others(r, X) { return r[X.o[0]] + '|' + r[X.o[1]]; }
    /* the runs to compare for one reactant: the set in which the other two volumes are constant and this one takes the most values */
    function refKey(rows, X) {
      var by = {}, list = [], best = null;
      rows.forEach(function (r) { if (!fair(r)) return; var k = others(r, X), G = by[k]; if (!G) { G = by[k] = { k: k, kinds: {}, n: 0 }; list.push(G); } if (!G.kinds[r[X.v]]) { G.kinds[r[X.v]] = 1; G.n++; } });
      list.forEach(function (G) { if (!best || G.n > best.n) best = G; });
      return best ? best.k : null;
    }
    function inRef(X) { return function (r) { return fair(r) && others(r, X) === refKey(b.rows(), X); }; }
    function study(rows, X) {
      var key = refKey(rows, X), by = {}, gs = [];
      rows.forEach(function (r) { if (!fair(r) || others(r, X) !== key) return; var G = by[r[X.v]]; if (!G) { G = by[r[X.v]] = { c: +r[X.c], t: 0, n: 0 }; gs.push(G); } G.t += +r.t; G.n++; });
      if (gs.length < 2) return null;
      gs.forEach(function (G) { G.t /= G.n; }); gs.sort(function (p, q) { return p.c - q.c; });
      var lo = gs[0], hi = gs[gs.length - 1], cr = hi.c / lo.c, rr = lo.t / hi.t, lf = gs.length >= 3 ? b.linfit(gs.map(function (G) { return { x: Math.log(G.c), y: Math.log(1 / G.t) }; })) : null;
      var n = lf ? lf.m : Math.log(rr) / Math.log(cr), ord = Math.round(n);
      return { lo: lo, hi: hi, cr: cr, rr: rr, n: n, log: !!lf, ord: Math.abs(n - ord) <= 0.25 && ord >= 0 && ord <= 2 ? ord : null };
    }

    b.graph({ title: 'Graph of 1000/t against [I⁻] ([H₂O₂] and [H⁺] constant)', x: 'cI', y: 'rate', filter: inRef(VARS[0]), xLabel: '[I⁻] / mol dm⁻³', yLabel: '1000/t / s⁻¹', fit: 'origin' });
    b.graph({ title: 'Graph of 1000/t against [H₂O₂] ([I⁻] and [H⁺] constant)', x: 'cH', y: 'rate', filter: inRef(VARS[1]), xLabel: '[H₂O₂] / mol dm⁻³', yLabel: '1000/t / s⁻¹', fit: 'origin' });
    b.graph({ title: 'Graph of 1000/t against [H⁺] ([I⁻] and [H₂O₂] constant)', x: 'cA', y: 'rate', filter: inRef(VARS[2]), xLabel: '[H⁺] / mol dm⁻³', yLabel: '1000/t / s⁻¹', fit: 'linear' });

    b.conclusion(function (rows) {
      if (!rows.length) return '<span class="muted">Time the clock for different mixtures. The order with respect to each reactant, the rate equation and the rate constant then appear here.</span>';
      var S = VARS.map(function (X) { return study(rows, X); }), ORD = ['zero', 'first', 'second'], dp = [4, 4, 3];
      var unfair = rows.filter(function (r) { return !fair(r); }).length;
      var h = '<b>How to find an order.</b> Change one concentration and keep the others the same. If doubling the concentration doubles the rate (halves the time), the order is 1. If the rate does not change, the order is 0. If the rate becomes four times as large, the order is 2.';
      VARS.forEach(function (X, i) {
        var s = S[i];
        h += '<br><br><b>' + X.sp + '.</b> ';
        if (!s) { h += 'Time two or more runs that differ only in the volume of ' + X.what + ', with water added to keep the total at 50 cm³.'; return; }
        h += 'With the other two concentrations constant, ' + X.name + ' went from ' + s.lo.c.toFixed(dp[i]) + ' to ' + s.hi.c.toFixed(dp[i]) + ' mol dm⁻³ (' + s.cr.toFixed(1) + ' times). The clock time went from ' + s.lo.t.toFixed(1) + ' s to ' + s.hi.t.toFixed(1) + ' s, so the rate, 1/t, became ' + s.rr.toFixed(2) + ' times as large.';
        if (s.log) h += ' A graph of log(1/t) against log' + X.name + ' has gradient ' + s.n.toFixed(2) + '.';
        h += s.ord === 1 ? ' The rate is proportional to ' + X.name + ', so the reaction is <b>first order</b> with respect to ' + X.sp + '.'
          : s.ord === 0 ? ' Within experimental error the rate did not change, so the reaction is <b>zero order</b> with respect to ' + X.sp + '.'
          : s.ord === 2 ? ' The rate is proportional to ' + X.name + '², so the reaction is <b>second order</b> with respect to ' + X.sp + '.'
          : ' The order is not clear from these runs. Repeat them and stop the clock at the moment the colour appears.';
      });
      if (S[0] && S[1] && S[2] && S[0].ord != null && S[1].ord != null && S[2].ord != null) {
        var terms = '', overall = 0;
        [1, 0, 2].forEach(function (i) { var o = S[i].ord; overall += o; if (o) terms += VARS[i].name + (o === 2 ? '²' : ''); });
        var units = ['mol dm⁻³ s⁻¹', 's⁻¹', 'dm³ mol⁻¹ s⁻¹', 'dm⁶ mol⁻² s⁻¹', 'dm⁹ mol⁻³ s⁻¹', 'dm¹² mol⁻⁴ s⁻¹', 'dm¹⁵ mol⁻⁵ s⁻¹'][overall];
        h += '<br><br><b>Rate equation.</b> rate = k' + terms + '. The overall order is ' + overall + '. Units of k = ' + (overall === 0 ? 'the units of rate' : '(mol dm⁻³ s⁻¹) ÷ (mol dm⁻³)' + (overall > 1 ? sup(overall) : '')) + ' = <b>' + units + '</b>.';
        if (S[0].ord === 1 && S[1].ord === 1 && S[2].ord === 0) {
          var fr = rows.filter(fair), ks = fr.map(function (r) { return I2 / r.t / (r.cH * r.cI); }), mean = ks.reduce(function (a, v) { return a + v; }, 0) / ks.length, r0 = fr[0];
          h += '<br><br><b>Rate constant.</b> The colour appears when the iodine made equals half the thiosulfate in the mixture: ½ × ' + sci(ST * VT / VTOT) + ' = ' + sci(I2) + ' mol dm⁻³. So rate = ' + sci(I2) + ' ÷ t. For your run with [H₂O₂] = ' + r0.cH.toFixed(4) + ' and [I⁻] = ' + r0.cI.toFixed(4) + ' mol dm⁻³, t = ' + (+r0.t).toFixed(1) + ' s, so rate = ' + sci(I2 / r0.t) + ' mol dm⁻³ s⁻¹ and k = rate ÷ ([H₂O₂][I⁻]) = ' + ks[0].toFixed(4) + ' dm³ mol⁻¹ s⁻¹. The mean of your ' + ks.length + ' runs is <b>k = ' + mean.toFixed(4) + ' dm³ mol⁻¹ s⁻¹</b> at room temperature.';
        }
      }
      if (unfair) h += '<br><br>' + unfair + (unfair === 1 ? ' run was' : ' runs were') + ' left out because the total volume was not 50 cm³.';
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 384, y: 86, w: 220, h: 254, tip: 'Touch the flask for the next step', onTap: function () { tapBtn('go'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'rate', q: 'Rate (1000 ÷ t) for the first row of your table', unit: 's⁻¹', dp: 1, tol: 0.03, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.t > 0 ? 1000 / r.t : null; }, how: 'The same small amount of iodine is formed before the blue colour appears each time, so rate is proportional to 1 ÷ t.' },
      { id: 'cI', q: 'Concentration of iodide ions in the mixture for that row', unit: 'mol dm⁻³', dp: 4, tol: 0.04, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.cI) ? r.cI : null; }, how: 'Concentration in the mixture = stock concentration × volume used ÷ total volume.' },
      { id: 'unc', q: 'Percentage uncertainty in the clock time of that row, taking the uncertainty as ±0.5 s', unit: '%', dp: 1, tol: 0.06, abs: 0.1, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.t > 0 ? 0.5 / r.t * 100 : null; }, how: 'Percentage uncertainty = (0.5 ÷ t) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The rate measured is an average over the clock time, not the true initial rate.', ok: 1, why: 'The concentrations fall slightly while the clock runs.' },
        { t: 'The temperature of the room may change between runs.', ok: 1, why: 'Rate depends strongly on temperature.' },
        { t: 'Small volumes measured with a measuring cylinder have a large percentage uncertainty.', ok: 1, why: 'The concentrations are then not exactly as calculated.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The starch turns blue-black.', ok: 0, why: 'The sharp colour change is what makes the clock work.' },
        { t: 'The total volume was kept constant.', ok: 0, why: 'That is correct method: it makes concentration proportional to volume.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use burettes or pipettes to measure the volumes.', ok: 1, why: 'The concentrations are known more precisely.' },
        { t: 'Stand the solutions in a water bath at a fixed temperature.', ok: 1, why: 'Temperature is then constant for every run.' },
        { t: 'Change one concentration at a time and repeat each mixture.', ok: 1, why: 'The order for each reactant can be found reliably.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Add the starch only after the colour appears.', ok: 0, why: 'There would then be no sharp colour change to time.' },
        { t: 'Change two concentrations at once to save time.', ok: 0, why: 'The effect of each one could not be separated.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the amount of sodium thiosulfate is small, and the same in every run.', a: 'The same amount of thiosulfate means that the same amount of iodine has been made each time the blue-black colour appears, so the rate is proportional to 1/t. The amount is small so that only a small fraction of the hydrogen peroxide has reacted by then. The concentrations have hardly changed, so the average rate over the clock time is close to the initial rate.', marks: 3 },
      { q: 'Why is water added so that the total volume is 50 cm³ in every run?', a: 'The concentration of each reactant in the mixture is then proportional to the volume of its solution used, and only one concentration changes at a time. The concentration of thiosulfate is also the same in every run, so the same amount of iodine is needed to give the colour.', marks: 2 },
      { q: 'Describe how the order with respect to a reactant is found from a graph of rate against its concentration.', a: 'A horizontal line shows zero order: the rate does not depend on the concentration. A straight line through the origin shows first order: the rate is directly proportional to the concentration. A curve that gets steeper shows second order; a graph of rate against concentration² is then a straight line through the origin.', marks: 3 },
      { q: 'The reaction is zero order with respect to H⁺. What does this suggest about the mechanism?', a: 'H⁺ ions do not take part in the rate-determining (slow) step, or in any step before it. They react in a fast step after the slow step. The rate equation, rate = k[H₂O₂][I⁻], suggests that the slow step involves one H₂O₂ molecule and one I⁻ ion.', marks: 2 },
      { q: 'In one run [H₂O₂] = [I⁻] = 0.0200 mol dm⁻³ and the initial rate is 8.0 × 10⁻⁶ mol dm⁻³ s⁻¹. The rate equation is rate = k[H₂O₂][I⁻]. Calculate k and give its units.', a: 'k = rate ÷ ([H₂O₂][I⁻]) = 8.0 × 10⁻⁶ ÷ (0.0200 × 0.0200) = 0.020 dm³ mol⁻¹ s⁻¹.', marks: 2 }
    ]);
  }
});
})();
