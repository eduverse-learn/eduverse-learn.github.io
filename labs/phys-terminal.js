/* EduVerse lab: terminal velocity and viscosity (falling-ball method). Steel ball bearings fall through glycerol in real
   time and the student times them between rubber bands with a real stopwatch. Stokes' law gives
   v = 2r²g(ρs − ρl)/(9η), so the gradient of v against r² gives the viscosity η. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-terminal',
  title: 'Terminal velocity in a liquid',
  papers: { a: 'Edexcel IAL Unit 3 core practical: viscosity by the falling-ball method · Cambridge Papers 2 and 3' },
  aim: 'Measure the terminal velocity of steel balls of different radius falling through glycerol, and use a graph of v against r² to find the viscosity of glycerol.',
  theory: 'A small sphere of radius r moving at speed v through a liquid of viscosity η has a viscous drag F = 6πηrv (Stokes\' law). At terminal velocity the forces balance: weight = upthrust + drag. This gives v = 2r²g(ρ<sub>s</sub> − ρ<sub>l</sub>) ÷ (9η), so a graph of v against r² is a straight line through the origin with gradient 2g(ρ<sub>s</sub> − ρ<sub>l</sub>) ÷ (9η).',
  apparatus: ['tall, wide glass cylinder filled with glycerol (density 1260 kg m⁻³)', 'steel ball bearings of radius 1.0 mm to 4.0 mm (density of steel 7800 kg m⁻³)', 'micrometer screw gauge to measure the diameter of each ball', 'three rubber bands round the cylinder: A, B and C', 'metre rule', 'stopwatch', 'thermometer, and a water bath to bring the glycerol to the chosen temperature', 'magnet to lift the balls out afterwards'],
  method: [
    'Choose the temperature of the glycerol and keep it the same for the whole experiment.',
    'Set band A a few centimetres below the surface, then set the distance between the bands. Bands A, B and C are equally spaced.',
    'Choose a ball. The micrometer shows its diameter. The radius is half of this.',
    'Drop the ball. Start the stopwatch as it passes the upper band of the section you are timing and stop it as it passes the lower band. Keep the time.',
    'Drop two more balls of the same size so that you have three times, then record them in the table.',
    'Check that the speed is constant: with one size of ball, time A to B and then B to C. Equal times for equal distances show that the ball is at terminal velocity.',
    'Repeat for at least five different radii, timing from A to C. Plot v against r².'
  ],
  safety: [
    'Wipe up any spilt glycerol at once. It makes the bench and the floor slippery.',
    'Release each ball from rest at the centre of the cylinder, just above the surface. Do not throw it in.',
    'Use clean, dry balls so that no air bubbles cling to them.',
    'View each band at eye level to avoid parallax error.',
    'Keep the temperature constant: the viscosity of glycerol changes a great deal with temperature.',
    'Time the small, slow balls over a shorter distance if you wish, but time the large, fast balls from A to C.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, G = 9.81, RS = 7800, RL = 1260, ETA = { 15: 2.3, 20: 1.41, 25: 0.94 };
    var SURF = 58, PX = 5.4, BOT = 58, CX = 292, RADII = [1, 1.5, 2, 2.5, 3, 3.5, 4];
    var ball = null, nBall = 0, pile = 0, kept = [], canKeep = false, wasRun = false, startInfo = null, sw = null;

    function vTerm(r, T) { return 2 * r * r * 1e-6 * G * (RS - RL) / (9 * ETA[T]); }                 /* m s⁻¹, r in mm */
    /* depth in cm, t seconds after release from rest at the surface */
    function pos(bl, t) { t = Math.max(0, t); return 100 * bl.vt * (t - bl.tau * (1 - Math.exp(-t / bl.tau))); }
    function section() { var a = cA(), d = cD(), k = cSec(); return k === 'AB' ? { top: a, bot: a + d, n1: 'A', n2: 'B' } : k === 'BC' ? { top: a + d, bot: a + 2 * d, n1: 'B', n2: 'C' } : { top: a, bot: a + 2 * d, n1: 'A', n2: 'C' }; }
    function changed() { if (ball && !ball.landed) pile++; ball = null; startInfo = null; canKeep = false; b.animate(false); if (sw) sw.reset(); if (kept.length) { kept = []; b.note('The times you had kept were cleared because the set-up changed. All three times in a row must be taken with the same ball size, bands and temperature.'); } else b.note(''); ui(); }

    b.stageSize(640, 420);
    var rdKept = b.readout('Times kept for this ball size (3 needed)');
    var cR = b.control({ id: 'r', label: 'Radius of the ball', type: 'select', value: 2, options: RADII.map(function (r) { return [r, r.toFixed(1) + ' mm']; }), onChange: changed });
    var cT = b.control({ id: 'temp', label: 'Temperature of the glycerol', type: 'select', value: 20, options: [[15, '15 °C'], [20, '20 °C'], [25, '25 °C']], onChange: changed });
    var cSec = b.control({ id: 'sec', label: 'Time the ball between', type: 'select', value: 'AC', options: [['AC', 'bands A and C'], ['AB', 'bands A and B'], ['BC', 'bands B and C']], onChange: changed });
    var cA = b.control({ id: 'a', label: 'Depth of band A below the surface', type: 'range', min: 1, max: 10, step: 1, value: 6, unit: 'cm', onChange: changed });
    var cD = b.control({ id: 'd', label: 'Distance between bands (A to B = B to C)', type: 'range', min: 10, max: 22, step: 1, value: 20, unit: 'cm', onChange: changed });

    b.draw(function (g, t) {
      var a = cA(), d = cD(), sec = section(), r = cR(), Tc = cT(), i, depth = null, f = 1, falling = false;
      if (ball) {
        if (!ball.landed) { depth = pos(ball, t - ball.t0); f = 1 - Math.exp(-Math.max(0, t - ball.t0) / ball.tau); falling = true; if (depth >= BOT - 0.4) { ball.landed = true; pile++; falling = false; b.animate(false); } }
        if (ball.landed) { depth = null; f = 1; }
      }
      var run = !!(sw && sw.running());
      if (run && !wasRun) startInfo = falling ? { id: ball.id, depth: depth } : null;
      wasRun = run;
      function Y(dep) { return SURF + dep * PX; }
      function rp(rr) { return 2.2 + 1.5 * rr; }

      /* cylinder, glycerol and rule */
      var x0 = CX - 30, x1 = CX + 30, yb = Y(BOT);
      A.rect(g, x0 + 1, SURF, 58, yb - SURF, 'rgba(160,200,255,.15)');
      A.line(g, [[x0, SURF], [x1, SURF]], 'rgba(200,228,255,.5)', 1);
      A.line(g, [[x0, 28], [x0, yb], [x1, yb], [x1, 28]], C.glass, 2);
      A.line(g, [[x0 - 12, yb + 3], [x1 + 12, yb + 3]], C.glass, 3);
      A.ruler(g, x1 + 14, SURF, 60 * PX, { vertical: true, max: 60, major: 10, minor: 1 });
      A.label(g, 'metre rule / cm\n(zero at the surface)', x1 + 24, Y(60) + 12, { align: 'center', size: 11 });
      A.leader(g, 'wide glass cylinder', 196, 40, x0, 40, { size: 11 });
      A.leader(g, 'glycerol', 196, 404, x0 + 8, Y(BOT) - 8, { size: 11 });
      /* rubber bands and the timed section */
      [['A', a], ['B', a + d], ['C', a + 2 * d]].forEach(function (p) {
        var on = p[0] === sec.n1 || p[0] === sec.n2;
        A.rect(g, x0 - 3, Y(p[1]) - 1.5, 66, 3, on ? C.gold : 'rgba(240,180,41,.45)', null, 1.5);
        A.label(g, 'band ' + p[0], x0 - 9, Y(p[1]), { align: 'right', color: on ? C.gold : C.dim, size: 11, bold: on });
      });
      var bx = 204, y1 = Y(sec.top), y2 = Y(sec.bot);
      A.line(g, [[bx - 5, y1], [bx + 5, y1]], C.teal, 1.4); A.line(g, [[bx - 5, y2], [bx + 5, y2]], C.teal, 1.4); A.line(g, [[bx, y1], [bx, y2]], C.teal, 1.4);
      A.label(g, 'timed distance\ns = ' + (sec.bot - sec.top) + ' cm', bx - 9, (y1 + y2) / 2 - 7, { align: 'right', color: C.teal, size: 11 });
      /* balls: the pile at the bottom, the falling ball, and the next ball held above the surface */
      for (i = 0; i < Math.min(pile, 9); i++) A.circle(g, x0 + 9 + i * 5.2, yb - 4 - (i % 2) * 2, 3, C.metal, 'rgba(0,0,0,.4)');
      if (falling) A.circle(g, CX, Y(depth), rp(ball.r), '#c9d1db', 'rgba(255,255,255,.6)');
      else { A.circle(g, CX, SURF - 14, rp(r), '#c9d1db', 'rgba(255,255,255,.6)'); A.leader(g, 'next ball', 196, 20, CX - rp(r) - 2, SURF - 16, { size: 11 }); }
      /* the tray of ball bearings */
      A.label(g, 'steel ball bearings', 12, 326, { size: 11 });
      A.line(g, [[8, 358], [16, 366], [152, 366], [160, 358]], C.glass, 1.6);
      RADII.forEach(function (rr, k) {
        var cx = 24 + k * 20;
        A.circle(g, cx, 364 - rp(rr), rp(rr), rr === r ? '#c9d1db' : C.metal, rr === r ? C.gold : 'rgba(0,0,0,.4)');
        if (rr === r) A.label(g, 'r = ' + rr.toFixed(1) + ' mm', Math.max(36, Math.min(132, cx)), 380, { align: 'center', color: C.gold, size: 11 });
      });
      /* meters */
      A.meter(g, 398, 14, { label: 'BALL DIAMETER', value: (2 * r).toFixed(2), unit: 'mm', w: 108 });
      A.meter(g, 516, 14, { label: 'THERMOMETER', value: Tc.toFixed(1), unit: '°C', w: 108 });
      A.label(g, 'micrometer', 452, 72, { align: 'center', size: 10 }); A.label(g, 'in the glycerol', 570, 72, { align: 'center', size: 10 });
      /* forces on the ball: weight down, upthrust and viscous drag up. The drag grows with the speed. */
      var fx = 512, fy = 232, LW = 96, up = LW * RL / RS, dr = LW * (1 - RL / RS) * f;
      A.label(g, 'Forces on the falling ball', fx, 104, { align: 'center', color: C.ink, size: 12, bold: true });
      A.circle(g, fx, fy, 13, '#c9d1db', 'rgba(255,255,255,.6)');
      A.arrow(g, fx, fy + 13, fx, fy + 13 + LW, C.gold, 2); A.label(g, 'weight W', fx + 9, fy + LW - 2, { color: C.gold, size: 11 });
      A.arrow(g, fx - 8, fy - 12, fx - 8, fy - 12 - up, C.blue, 2); A.label(g, 'upthrust U', fx - 17, fy - 20, { align: 'right', color: C.blue, size: 11 });
      if (dr > 3) A.arrow(g, fx + 8, fy - 12, fx + 8, fy - 12 - dr, C.pink, 2);
      A.label(g, 'viscous drag F', fx + 17, fy - 52, { color: C.pink, size: 11 });
      if (falling && f < 0.98) A.label(g, 'Speeding up: W is greater than U + F', fx, 364, { align: 'center', color: C.gold, size: 11 });
      else A.label(g, 'At terminal velocity: U + F = W\nresultant force = 0', fx, 364, { align: 'center', color: C.ok, size: 11 });
    });

    function ui() {
      keep.disabled = !canKeep || kept.length >= 3; rec.disabled = kept.length < 3; clr.disabled = !kept.length;
      rdKept.set([0, 1, 2].map(function (i) { return kept[i] == null ? '–' : kept[i].toFixed(2) + ' s'; }).join('   '));
    }
    b.action('Drop the ball', function () {
      var r = cR(), T = cT(), sec = section();
      if (ball && !ball.landed) pile++;
      ball = { id: ++nBall, r: r, T: T, vt: vTerm(r, T) * (1 + b.noise(0.008)), tau: 2 * r * r * 1e-6 * RS / (9 * ETA[T]), t0: performance.now() / 1000, landed: false };
      startInfo = null; canKeep = false; sw.reset(); ui(); b.animate(true);
      if (cA() < 3 && sec.n1 === 'A') b.note('Band A is only ' + cA() + ' cm below the surface. The ball speeds up when it first enters the liquid, so timing must not start until it has reached terminal velocity. Move band A a few centimetres lower to be safe.', 'gold');
      else b.note('');
    }, { gold: true, id: 'drop' });
    var keep = b.action('Keep this time', function () {
      if (!canKeep || kept.length >= 3 || !(sw.t() > 0)) return;
      kept.push(sw.t()); canKeep = false; sw.reset();
      if (kept.length < 3) b.note(kept.length + ' of 3 times kept. Drop another ball of the same size and time it again.');
      else {
        var mx = Math.max.apply(null, kept), mn = Math.min.apply(null, kept), mean = (kept[0] + kept[1] + kept[2]) / 3;
        if (mx - mn > Math.max(0.3, 0.06 * mean)) b.note('Your three times differ by ' + (mx - mn).toFixed(2) + ' s. A time that is far from the other two is anomalous and should not go into the mean. Clear the times and repeat, or record them if you are satisfied.', 'gold');
        else b.note('Three times kept and they agree well. Record them in the table.', 'ok');
      }
      ui();
    }, { id: 'keep' });
    var rec = b.action('Record the three times', function () {
      if (kept.length < 3) return;
      var sec = section();
      b.record({ r: cR(), sec: sec.n1 + ' to ' + sec.n2, s: sec.bot - sec.top, t1: kept[0], t2: kept[1], t3: kept[2], T: cT() });
      kept = []; b.note(''); ui();
    }, { id: 'record' });
    var clr = b.action('Clear the kept times', function () { kept = []; b.note(''); ui(); }, { id: 'cleartimes' });

    sw = b.stopwatch({ hint: 'Start as the ball passes the upper band of the timed section. Stop as it passes the lower band. Then keep the time.', onStop: function (tm) {
      canKeep = false;
      var sec = section();
      if (!ball || !startInfo || startInfo.id !== ball.id) { b.note('Drop a ball first. Start the stopwatch as the ball passes band ' + sec.n1 + ' and stop it as the ball passes band ' + sec.n2 + '.'); ui(); return; }
      if (ball.landed) { b.note('The ball had already reached the bottom when you stopped the stopwatch. Drop another ball and time it again.', 'bad'); ui(); return; }
      var v = ball.vt * 100, dStop = pos(ball, performance.now() / 1000 - ball.t0), e1 = startInfo.depth - sec.top, e2 = dStop - sec.bot, tol = Math.max(0.4 * v, 0.6), bad = [];
      if (Math.abs(e1) > tol) bad.push('started the stopwatch when the ball was ' + Math.abs(e1).toFixed(1) + ' cm ' + (e1 < 0 ? 'above' : 'below') + ' band ' + sec.n1);
      if (Math.abs(e2) > tol) bad.push('stopped it when the ball was ' + Math.abs(e2).toFixed(1) + ' cm ' + (e2 < 0 ? 'above' : 'below') + ' band ' + sec.n2);
      canKeep = tm > 0;
      if (bad.length) b.note('You ' + bad.join(' and ') + '. This time is not reliable: drop another ball and time it again, with your eye level with each band.', 'bad');
      else if (tm < 2) b.note('This ball takes only ' + tm.toFixed(1) + ' s to cross the timed distance. Your reaction time (about 0.1 to 0.2 s) is a large percentage of that. Time the fast balls from A to C, or move the bands further apart.', 'gold');
      else b.note('');
      ui();
    } });
    b.onReset(function () { ball = null; pile = 0; kept = []; canKeep = false; startInfo = null; b.animate(false); b.note(''); ui(); });

    b.table({ columns: [
      { id: 'r', head: 'Radius r / mm', dp: 1 },
      { id: 'r2', head: 'r² / mm²', dp: 2, calc: function (q) { return q.r * q.r; } },
      { id: 'sec', head: 'Bands', text: true },
      { id: 's', head: 'Distance s / cm', dp: 1 },
      { id: 't1', head: 't₁ / s', dp: 2 }, { id: 't2', head: 't₂ / s', dp: 2 }, { id: 't3', head: 't₃ / s', dp: 2 },
      { id: 'tm', head: 'Mean time t / s', dp: 2, calc: function (q) { return (q.t1 + q.t2 + q.t3) / 3; } },
      { id: 'v', head: 'Terminal velocity v / cm s⁻¹', dp: 2, calc: function (q) { return q.s / ((q.t1 + q.t2 + q.t3) / 3); } },
      { id: 'T', head: 'Temperature / °C', dp: 0 }
    ], empty: 'No readings yet. Drop a ball, time it between the bands, and keep three times for each ball size.' });
    ui();
    b.graph({ title: 'Graph of terminal velocity against r²', x: 'r2', y: 'v', xLabel: 'r² / mm²', yLabel: 'terminal velocity v / cm s⁻¹', fit: 'origin', series: 'T', seriesLabel: 'temperature / °C: ' });

    b.conclusion(function (rows) {
      var by = {}, temps = [], h = '', etas = [];
      rows.forEach(function (q) { if (!isFinite(q.v) || !isFinite(q.r2) || !ETA[q.T]) return; if (!by[q.T]) { by[q.T] = []; temps.push(q.T); } by[q.T].push(q); });
      temps.sort(function (p, q) { return p - q; });
      temps.forEach(function (T) {
        var kinds = {}, fit; by[T].forEach(function (q) { kinds[q.r] = 1; });
        if (Object.keys(kinds).length < 2) return;
        fit = b.linfit(by[T].map(function (q) { return { x: q.r2, y: q.v }; }), true);
        if (!fit || !(fit.m > 0)) return;
        var eta = 2 * G * (RS - RL) / (9 * fit.m * 1e4), diff = (eta - ETA[T]) / ETA[T] * 100;
        etas.push({ T: T, eta: eta });
        h += (h ? '<br><br>' : '') + '<b>At ' + T + ' °C.</b> Gradient of v against r² = ' + fit.m.toFixed(3) + ' cm s⁻¹ mm⁻² = <b>' + fit.m.toFixed(3) + ' × 10⁴ m⁻¹ s⁻¹</b>. η = 2g(ρ<sub>s</sub> − ρ<sub>l</sub>) ÷ (9 × gradient) = 2 × 9.81 × (7800 − 1260) ÷ (9 × ' + fit.m.toFixed(3) + ' × 10⁴) = <b>' + eta.toFixed(2) + ' Pa s</b>. The accepted viscosity of glycerol at ' + T + ' °C is about ' + ETA[T] + ' Pa s: your value is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' it.';
      });
      if (!h) return '<span class="muted">Record the times for two or more ball sizes at one temperature. The line through the origin and your value of the viscosity then appear here.</span>';
      h += '<br><br>The points lie on a straight line through the origin, so the terminal velocity is proportional to r², as Stokes\' law predicts.';
      if (etas.length > 1) h += ' Your results at ' + etas[0].T + ' °C and ' + etas[etas.length - 1].T + ' °C show how strongly the viscosity depends on temperature: it falls from ' + etas[0].eta.toFixed(2) + ' Pa s to ' + etas[etas.length - 1].eta.toFixed(2) + ' Pa s. This is why the temperature must be measured and kept constant.';
      else h += ' <span class="muted">The viscosity of glycerol falls steeply as it warms up, so always quote the temperature with the result. Repeat at another temperature to see this.</span>';
      /* constant speed: the same ball timed over A to B and over B to C */
      var chk = null;
      rows.forEach(function (p) { rows.forEach(function (q) { if (!chk && p.sec === 'A to B' && q.sec === 'B to C' && p.r === q.r && p.T === q.T && p.s === q.s && isFinite(p.tm) && isFinite(q.tm)) chk = [p, q]; }); });
      if (chk) {
        var dt = Math.abs(chk[0].tm - chk[1].tm), same = dt <= Math.max(0.25, 0.04 * chk[0].tm);
        h += '<br><br><b>Check on constant speed</b> (r = ' + (+chk[0].r).toFixed(1) + ' mm): the mean time was ' + chk[0].tm.toFixed(2) + ' s from A to B and ' + chk[1].tm.toFixed(2) + ' s from B to C, each a distance of ' + chk[0].s + ' cm. ' + (same ? 'Equal times for equal distances: the ball was falling at a constant (terminal) velocity before it reached band A.' : 'These times should be equal. Repeat the timings, with your eye level with each band.');
      } else h += '<br><br><span class="muted">To check that the speed is constant, time one ball size from A to B and then from B to C.</span>';
      return h;
    });

    /* the line through the origin for the temperature used in the latest reading */
    function lastFit(rows) { if (!rows.length) return null; var T = rows[rows.length - 1].T, kinds = {}, pts = []; rows.forEach(function (q) { if (q.T === T && isFinite(q.v) && isFinite(q.r2)) { pts.push({ x: q.r2, y: q.v }); kinds[q.r] = 1; } }); var f = Object.keys(kinds).length >= 2 ? b.linfit(pts, true) : null; return f && f.m > 0 ? f : null; }
    /* touch the ball at the top of the cylinder to drop it */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); }
    b.hotspot({ x: 268, y: 22, w: 48, h: 44, tip: 'Touch to drop the ball', onTap: function () { tapBtn('drop'); } });
    b.work({ intro: 'Use your graph of terminal velocity against r² for the temperature you used last. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your v against r² line', unit: 'cm s⁻¹ mm⁻²', dp: 3, tol: 0.05, need: 'Record the times for two or more ball sizes at one temperature first.', answer: function (rows) { var f = lastFit(rows); return f ? f.m : null; }, how: 'The line passes through the origin: gradient = v ÷ r², from a point far along the line.' },
      { id: 'eta', q: 'Viscosity of the glycerol from your gradient (steel 7800 kg m⁻³, glycerol 1260 kg m⁻³)', unit: 'Pa s', dp: 2, tol: 0.06, need: 'Record the times for two or more ball sizes at one temperature first.', answer: function (rows) { var f = lastFit(rows); return f ? 2 * G * (RS - RL) / (9 * f.m * 1e4) : null; }, how: 'v = 2r²g(ρs − ρl) ÷ 9η, so η = 2g(ρs − ρl) ÷ (9 × gradient). Change the gradient to m⁻¹ s⁻¹ first (× 10⁴).' },
      { id: 'unc', q: 'Percentage uncertainty in the mean time of your first row, using half the range of the three times', unit: '%', dp: 1, tol: 0.1, abs: 0.1, need: 'Record a set of three times first.', answer: function (rows) { var r = rows[0]; if (!r) return null; var a = [r.t1, r.t2, r.t3], m = (r.t1 + r.t2 + r.t3) / 3; return (Math.max.apply(null, a) - Math.min.apply(null, a)) / 2 / m * 100; }, how: 'Absolute uncertainty = (largest − smallest) ÷ 2. Percentage uncertainty = that ÷ mean × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Reaction time when timing the ball between the bands.', ok: 1, why: 'It is large for the big balls, which fall quickly.' },
        { t: 'The ball may not have reached terminal velocity at band A.', ok: 1, why: 'It would still be accelerating through the timed distance.' },
        { t: 'The viscosity of glycerol changes a lot with temperature.', ok: 1, why: 'A small rise in temperature lowers η noticeably.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Glycerol is a clear liquid.', ok: 0, why: 'Being able to see the ball is an advantage.' },
        { t: 'The balls are spheres.', ok: 0, why: 'Stokes’ law needs spheres, so this is correct.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Check the speed is the same between A and B as between B and C.', ok: 1, why: 'It shows terminal velocity has been reached.' },
        { t: 'Use light gates, or video the fall against a scale.', ok: 1, why: 'It removes reaction time.' },
        { t: 'Use a wide cylinder and keep the liquid at a constant temperature.', ok: 1, why: 'The walls then have little effect and η stays constant.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a shorter distance between the bands.', ok: 0, why: 'A shorter time has a larger percentage uncertainty.' },
        { t: 'Drop the ball from high above the surface.', ok: 0, why: 'It would enter faster than terminal velocity and still be slowing down.' }
      ] }
    ] });
    b.questions([
      { q: 'State the forces acting on the ball as it falls at terminal velocity, and how they are related.', a: 'The weight of the ball acts downwards. The upthrust (equal to the weight of liquid displaced) and the viscous drag both act upwards. At terminal velocity the resultant force is zero, so weight = upthrust + drag, and the ball has no acceleration.', marks: 3 },
      { q: 'Why must the upper band be well below the surface of the liquid?', a: 'When the ball is released it accelerates. As its speed increases the drag increases, until upthrust + drag equals the weight. Timing must only start after this, when the ball has reached terminal velocity. If the band is too close to the surface the ball is still speeding up, so the measured average speed is less than the terminal velocity.', marks: 2 },
      { q: 'Why is a wide cylinder used, with the ball dropped down the centre?', a: 'Liquid has to flow past the ball as it falls. Close to the wall this flow is restricted, which increases the drag, so the ball falls more slowly than Stokes\' law predicts and the calculated viscosity is too large. In a wide cylinder, with the ball on the axis, this wall effect is small.', marks: 2 },
      { q: 'Why must the temperature of the liquid be kept constant?', a: 'The viscosity of a liquid decreases a great deal as its temperature rises: for glycerol it falls from about 1.41 Pa s at 20 °C to about 0.94 Pa s at 25 °C. If the temperature changed during the experiment, the balls would not all fall through a liquid of the same viscosity, the points would not lie on one straight line and the gradient would not give a single value of η.', marks: 2 },
      { q: 'Stokes\' law is only valid for small spheres moving slowly. Explain why.', a: 'F = 6πηrv applies only when the liquid flows around the sphere in smooth layers (laminar flow). A large or fast sphere makes the flow behind it turbulent, with eddies. The drag is then greater than 6πηrv and is no longer proportional to the speed, so the equation for the terminal velocity does not hold.', marks: 2 }
    ]);
  }
});
})();
