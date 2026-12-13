/* EduVerse lab: oscillating mass on a spring. The student reads the rest position on the rule (static, Hooke's law)
   and times the oscillations with a real stopwatch (dynamic). The spring has mass, so one third of it moves with
   the load: T² = (4π²/k)(m + mₛ/3), which gives the T² against m graph a small intercept. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-shm',
  title: 'Oscillating mass on a spring',
  papers: { a: 'Cambridge Papers 3 and 5 · Edexcel IAL Unit 6 practical skills' },
  aim: 'Time the oscillations of a mass on a spring, use a graph of T² against m to find the spring constant k, and compare it with the value from a static (Hooke\'s law) measurement on the same spring.',
  theory: 'A mass m on a spring of spring constant k moves with simple harmonic motion of period T = 2π√(m/k). The spring moves too, so it adds a small effective mass m<sub>e</sub> (about one third of the mass of the spring): T² = (4π²/k)(m + m<sub>e</sub>). A graph of T² against m is a straight line of gradient 4π²/k that cuts the m axis at −m<sub>e</sub>. At rest, each extra kilogram stretches the spring by a further g/k.',
  apparatus: ['steel spring (mass 30 g, found with a balance)', 'clamp stand, boss and clamp, with a G-clamp to hold the stand to the bench', '100 g mass hanger and 50 g slotted masses', 'half-metre rule clamped vertically, and a pointer fixed to the bottom of the spring', 'fiducial marker (a pin in a cork) level with the pointer at the equilibrium position', 'stopwatch', 'light card disc to act as a damper'],
  method: [
    'Choose the mass m on the spring. This is the total mass of the hanger and the slotted masses.',
    'With the mass at rest, the pointer shows the equilibrium position on the rule. The magnified scale shows this rest reading x, which is recorded with your timing.',
    'Pull the mass down a small distance and release it. It oscillates up and down about the fiducial marker.',
    'Start the stopwatch as the pointer passes the fiducial marker. Count N oscillations (10 or 20) and stop the stopwatch as the pointer passes the marker, in the same direction, at the end of the last one.',
    'Record the reading. Repeat for at least six masses, and repeat a timing if it looks wrong.',
    'Plot T² against m to find k, and plot the pointer reading against m to find k by the static method.',
    'Fit the card damper and repeat one mass. Compare the traces and the period with and without the damper.'
  ],
  safety: [
    'Clamp the stand to the bench so that it cannot topple, and keep your feet clear in case a mass falls.',
    'Wear eye protection: a stretched spring can fly off the clamp.',
    'Keep the amplitude small. The spring must stay stretched at the top of each oscillation.',
    'Time at least 10 oscillations, and count "0" as you start the stopwatch, not "1".',
    'Read the rule and judge the fiducial marker at eye level to avoid parallax error.',
    'Do not load the spring beyond 600 g, so that it stays within its limit of proportionality.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, G = 9.81, K = 25.4, MS = 0.030, X0 = 11.6, PX = 6.4, RY = 30, SX = 150, WIN = 4;
    var mass = 300, phase = 'rest', t0 = 0, amp0 = 2, pullNow = 0, pullId = 0, xEq = 0, wasRun = false, startU = null, sw = null;

    function mEff() { return mass / 1000 + MS / 3; }
    function w0() { return Math.sqrt(K / mEff()); }
    function gam() { return (cCard() ? 0.035 : 0.004) / (2 * mEff()); }       /* light air damping, or the card damper */
    function period() { var w = w0(), d = gam(); return 2 * Math.PI / Math.sqrt(w * w - d * d); }
    function ext() { return 100 * mass / 1000 * G / K; }                       /* static extension caused by the load, in cm */
    function newEq() { xEq = X0 + ext() + b.noise(0.03); }
    /* released from rest at the lowest point. u, v and a are the displacement (downwards positive), velocity and
       acceleration, each divided by its value for undamped motion of the same starting amplitude */
    function motion(dt) {
      var w = w0(), d = gam(), wd = Math.sqrt(w * w - d * d), e = Math.exp(-d * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
      var u = e * (c + d / wd * s), v = -e * (w / wd) * s;
      return { u: u, v: v, a: -u - 2 * d / w * v, env: e };
    }

    b.stageSize(640, 400);
    var cMass = b.control({ id: 'mass', label: 'Mass on the spring, m', type: 'range', min: 100, max: 600, step: 50, value: 300, unit: 'g', onChange: function (v) { mass = v; newEq(); hold(); b.note(''); } });
    var cPull = b.control({ id: 'pull', label: 'Pull the mass down by', type: 'range', min: 1, max: 5, step: 0.5, value: 2, unit: 'cm', dp: 1, onChange: function () { if (phase !== 'rest') hold(); } });
    var cN = b.control({ id: 'n', label: 'Oscillations to time', type: 'select', options: [[10, '10'], [20, '20']], value: 20 });
    var cCard = b.control({ id: 'card', label: 'Fit the card damper', type: 'toggle', value: false, onChange: function () { hold(); b.note(''); } });
    var cHelp = b.control({ id: 'helper', label: 'Count the oscillations for me', type: 'toggle', value: false });
    newEq();

    b.draw(function (g, t) {
      var osc = phase === 'osc', dt = osc ? Math.max(0, t - t0) : 0, mo = osc ? motion(dt) : null;
      var d = osc ? amp0 * mo.u : pullNow, yEq = RY + xEq * PX, yp = RY + (xEq + d) * PX, i;
      /* did the student start the stopwatch near the middle of the oscillation or near one end? */
      var run = !!(sw && sw.running());
      if (run && !wasRun) startU = osc ? Math.abs(mo.u) / mo.env : null;
      wasRun = run;

      /* stand, spring and rule */
      A.stand(g, 40, 22, 356, 36, SX - 30);
      A.rect(g, SX - 8, 33, 16, 6, C.dark);
      A.ruler(g, 198, RY, 50 * PX, { vertical: true, max: 50, major: 5, minor: 1 });
      A.label(g, 'rule / cm', 208, RY + 50 * PX + 12, { align: 'center', size: 11 });
      A.spring(g, SX, 39, yp, 14, 9);
      A.label(g, 'steel spring', SX - 18, 74, { align: 'right', size: 11 });
      /* fiducial marker at the equilibrium position */
      A.line(g, [[124, yEq], [198, yEq]], C.teal, 1, [4, 4]);
      g.fillStyle = C.teal; g.beginPath(); g.moveTo(124, yEq); g.lineTo(112, yEq - 6); g.lineTo(112, yEq + 6); g.closePath(); g.fill();
      A.label(g, 'fiducial\nmarker', 107, yEq - 7, { align: 'right', color: C.teal, size: 11 });
      /* pointer, hanger and slotted masses */
      A.line(g, [[SX, yp], [196, yp]], C.gold, 2);
      A.label(g, 'pointer', 178, yp - 9, { align: 'center', color: C.gold, size: 10 });
      A.line(g, [[SX, yp], [SX, yp + 58]], C.metal, 2.4);
      A.rect(g, SX - 20, yp + 58, 40, 4, C.metal, null, 1);
      var add = mass - 100, top = yp + 58;
      for (i = 0; i < Math.floor(add / 100); i++) { top -= 9; A.rect(g, SX - 20, top, 40, 8, C.metal, 'rgba(0,0,0,.45)', 2); }
      if (add % 100) { top -= 5; A.rect(g, SX - 20, top, 40, 4, C.metal, 'rgba(0,0,0,.45)', 1); }
      if (cCard()) { A.rect(g, SX - 44, yp + 63, 88, 3, C.pink, null, 1); A.label(g, 'card', SX - 48, yp + 65, { align: 'right', color: C.pink, size: 10 }); }
      /* magnified view of the rule at the pointer */
      A.line(g, [[220, yp], [262, 148]], C.faint, 1, [3, 4]);
      A.zoom(g, 262, 64, { value: xEq + d, minor: 0.1, major: 1, unit: 'cm', title: 'Pointer reading', invert: true, color: C.gold });
      A.label(g, 'Each small division\nis 0.1 cm', 310, 246, { align: 'center', size: 10 });

      /* live traces of displacement, velocity and acceleration */
      var tx = 396, tw = 228, th = 84, tops = [34, 132, 230], names = ['displacement x', 'velocity v', 'acceleration a'], cols = [C.gold, C.teal, C.violet], k, px;
      A.label(g, 'Live traces (upwards is positive)', tx, 20, { size: 11 });
      for (k = 0; k < 3; k++) {
        A.rect(g, tx, tops[k], tw, th, '#0d1117', C.rim, 6);
        A.line(g, [[tx + 4, tops[k] + th / 2 + 4], [tx + tw - 4, tops[k] + th / 2 + 4]], C.faint, 1, [2, 4]);
        A.label(g, names[k], tx + 8, tops[k] + 11, { color: cols[k], size: 11 });
      }
      A.label(g, osc ? 'time →  (the last ' + WIN + ' s; each trace has its own scale)' : 'The traces start when you release the mass.', tx + tw / 2, 328, { align: 'center', size: 10 });
      if (osc) {
        var ts = Math.max(0, dt - WIN), pts = [[], [], []];
        for (px = 0; px <= tw - 12; px += 1) {
          var tt = ts + px / (tw - 12) * WIN; if (tt > dt) break;
          var q = motion(tt), vals = [-q.u, -q.v, -q.a];
          for (k = 0; k < 3; k++) pts[k].push([tx + 6 + px, tops[k] + th / 2 + 4 - 30 * Math.max(-1.1, Math.min(1.1, vals[k]))]);
        }
        for (k = 0; k < 3; k++) if (pts[k].length > 1) A.line(g, pts[k], cols[k], 1.6);
      }
      /* status line */
      A.label(g, 'm = ' + mass + ' g (hanger and slotted masses)', 12, 388, { size: 11 });
      if (cHelp() && osc && run) A.label(g, 'Oscillations since you started timing: ' + Math.floor(sw.t() / period() + 0.02), 624, 356, { align: 'right', color: C.ink });
      else A.label(g, osc ? 'oscillating' + (cCard() ? ' with the card damper' : '') : phase === 'pull' ? 'pulled down' : 'at rest at the equilibrium position', 624, 356, { align: 'right', size: 11 });
    });

    var rel = b.action('Pull down and release', function () {
      if (phase !== 'rest') { hold(); return; }
      var a = cPull();
      if (a >= ext()) { b.note('With ' + mass + ' g the spring is stretched by only ' + ext().toFixed(1) + ' cm at rest. Pulled down ' + a.toFixed(1) + ' cm and released, it would go slack at the top of each oscillation and the motion would not be simple harmonic. Use a smaller amplitude.', 'bad'); return; }
      b.note(''); sw.reset(); rec.disabled = true;
      var id = ++pullId; phase = 'pull'; amp0 = a; rel.textContent = 'Stop the mass';
      b.tween(350, function (k) { if (id === pullId) pullNow = a * k * (2 - k); }, function () { if (id !== pullId) return; phase = 'osc'; pullNow = 0; t0 = performance.now() / 1000; b.animate(true); });
    }, { gold: true, id: 'release' });
    var rec = b.action('Record this reading', function () {
      if (phase !== 'osc' || !(sw.t() > 0)) return;
      b.record({ m: mass, x: Math.round(xEq * 10) / 10, N: cN(), t: sw.t(), card: cCard() ? 'yes' : 'no' });
      hold();
    }, { id: 'record' });
    rec.disabled = true;
    sw = b.stopwatch({ hint: 'Start as the pointer passes the fiducial marker. Stop as it passes the marker again, in the same direction, at the end of your last oscillation.', onStop: function (tm) {
      var ok = phase === 'osc' && tm > 0; rec.disabled = !ok;
      if (!ok) { b.note('Release the mass first, then time its oscillations.'); return; }
      var N = cN(), est = tm / period(), near = Math.round(est), left = amp0 * Math.exp(-gam() * (performance.now() / 1000 - t0));
      if (near !== N && near > 0 && Math.abs(est - near) < 0.3) b.note('Check your count. This time is close to ' + near + ' oscillations, not ' + N + '. Count "0" as you start the stopwatch and "1" at the end of the first complete oscillation. Time it again if you are not sure.', 'gold');
      else if (startU != null && startU > 0.8) b.note('You started the stopwatch near the top or bottom of the oscillation, where the mass is almost at rest and the instant is hard to judge. Start and stop as the pointer passes the fiducial marker, where the mass moves fastest.', 'gold');
      else if (left < 0.3) b.note('The oscillations had almost died away by the end of this timing (amplitude about ' + left.toFixed(1) + ' cm), so the last ones were hard to judge. With heavy damping, time fewer oscillations or start with a slightly larger amplitude.', 'gold');
      else b.note('');
    } });
    function hold() { pullId++; phase = 'rest'; pullNow = 0; startU = null; b.animate(false); rel.textContent = 'Pull down and release'; if (sw) sw.reset(); rec.disabled = true; b.redraw(); }
    b.onReset(function () { newEq(); hold(); b.note(''); });

    b.table({ columns: [
      { id: 'm', head: 'Mass m / g', dp: 0 },
      { id: 'x', head: 'Rest reading x / cm', dp: 1, read: { tol: 0.1, hint: 'The mass is now at rest. Each small division on the magnified scale is 0.1 cm. Read the scale at the gold line, to the nearest 0.1 cm.' } },
      { id: 'N', head: 'Number N', dp: 0 },
      { id: 't', head: 'Time t / s', dp: 2 },
      { id: 'T', head: 'Period T / s', dp: 3, calc: function (r) { return r.t / r.N; } },
      { id: 'T2', head: 'T² / s²', dp: 3, calc: function (r) { return Math.pow(r.t / r.N, 2); } },
      { id: 'card', head: 'Damper', text: true }
    ], empty: 'No readings yet. Release the mass, time your oscillations, then record the reading.' });
    b.graph({ title: 'Static graph: pointer reading against mass', x: function (r) { return r.m / 1000; }, y: 'x', xLabel: 'mass m / kg', yLabel: 'pointer reading x / cm', fit: 'linear' });
    b.graph({ title: 'Graph of T² against mass', x: function (r) { return r.m / 1000; }, y: 'T2', xLabel: 'mass m / kg', yLabel: 'T² / s²', fit: 'linear' });

    b.conclusion(function (rows, fits) {
      var fs = fits[0], fd = fits[1], h, ks = 0;
      if (!fd) return '<span class="muted">Record readings for three or more different masses. The best-fit lines and your two values of the spring constant k then appear here.</span>';
      var k = 4 * Math.PI * Math.PI / fd.m, me = fd.c / fd.m * 1000;
      h = '<b>From the oscillations.</b> Gradient of T² against m = <b>' + fd.m.toFixed(3) + ' s² kg⁻¹</b>, so k = 4π² ÷ gradient = <b>' + k.toFixed(1) + ' N m⁻¹</b>. ';
      /* scatter of the points about the line gives the uncertainty in the gradient */
      var pts = rows.filter(function (r) { return isFinite(r.T2) && isFinite(r.m); }).map(function (r) { return { x: r.m / 1000, y: r.T2 }; }), n = pts.length;
      if (n >= 4) {
        var mx = 0, sxx = 0, sr = 0; pts.forEach(function (p) { mx += p.x / n; });
        pts.forEach(function (p) { sxx += (p.x - mx) * (p.x - mx); sr += Math.pow(p.y - fd.m * p.x - fd.c, 2); });
        var pc = sxx > 0 ? Math.sqrt(sr / (n - 2) / sxx) / fd.m * 100 : 0;
        if (pc > 0) h += 'The scatter of your points about the line gives an uncertainty of about ±' + (pc < 0.1 ? '0.1' : pc.toFixed(1)) + '% in the gradient, and so in k. ';
      }
      if (fd.c > 0) h += 'The line cuts the T² axis at ' + fd.c.toFixed(3) + ' s², so it cuts the m axis at −' + me.toFixed(0) + ' g. The effective mass of the spring is about <b>' + me.toFixed(0) + ' g</b>. Theory predicts one third of the mass of the spring: 30 g ÷ 3 = 10 g. This intercept is small, so its percentage uncertainty is large.' + (me > 22 ? ' Yours is well above 10 g: look for a point that lies off the line (a miscounted oscillation is the usual cause) and time it again.' : '');
      else h += 'Your line does not cut the T² axis above the origin. Theory predicts a small positive intercept, because about one third of the mass of the spring (10 g) oscillates with the load. Timing errors are hiding it: time 20 oscillations and use a wider range of masses.';
      if (fs && fs.m > 0) {
        ks = G / (fs.m / 100); var diff = (k - ks) / ks * 100;
        h += '<br><br><b>From the static readings.</b> The pointer reading rises by ' + fs.m.toFixed(1) + ' cm for each kilogram added (' + (fs.m / 100).toFixed(3) + ' m kg⁻¹). Since mg = k × extension, k = g ÷ gradient = 9.81 ÷ ' + (fs.m / 100).toFixed(3) + ' = <b>' + ks.toFixed(1) + ' N m⁻¹</b>. ';
        h += 'The value from the oscillations is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' this. ' + (Math.abs(diff) <= 3 ? 'The two methods agree within the uncertainty of the experiment.' : 'This is a larger difference than the uncertainties explain. Look for a point that lies off the T² line: a miscounted oscillation is the usual cause. Delete that row and time it again.');
      }
      /* the same mass timed with and without the card damper */
      var by = {}, pair = null;
      rows.forEach(function (r) { if (!isFinite(r.T) || (r.card !== 'yes' && r.card !== 'no')) return; var o = by[r.m] = by[r.m] || { yes: [], no: [] }; o[r.card].push(r.T); });
      Object.keys(by).forEach(function (m) { if (!pair && by[m].yes.length && by[m].no.length) pair = { m: m, o: by[m] }; });
      function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
      if (pair) h += '<br><br><b>Damping.</b> For ' + pair.m + ' g the period was ' + mean(pair.o.no).toFixed(3) + ' s without the card and ' + mean(pair.o.yes).toFixed(3) + ' s with it. The damper makes the amplitude die away much faster, but it hardly changes the period.';
      else h += '<br><br><span class="muted">To see the effect of damping, time the same mass once with the card damper and once without it.</span>';
      return h;
    });

    /* touch the mass to pull it down and let go */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); }
    b.hotspot({ x: 118, y: 150, w: 66, h: 130, tip: 'Touch to pull down and release', onTap: function () { tapBtn('release'); } });
    b.work({ intro: 'Use your graph of T² against mass. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your T² against m line', unit: 's² kg⁻¹', dp: 3, tol: 0.05, need: 'Record timings for three or more different masses first.', answer: function () { var f = b.fit(function (r) { return r.m / 1000; }, 'T2'); return f && f.m > 0 ? f.m : null; }, how: 'Gradient = change in T² ÷ change in m, with m in kilograms, from two points far apart on the line.' },
      { id: 'k', q: 'Spring constant k from your gradient', unit: 'N m⁻¹', dp: 1, tol: 0.05, need: 'Record timings for three or more different masses first.', answer: function () { var f = b.fit(function (r) { return r.m / 1000; }, 'T2'); return f && f.m > 0 ? 4 * Math.PI * Math.PI / f.m : null; }, how: 'T² = (4π²/k)m, so the gradient is 4π²/k and k = 4π² ÷ gradient.' },
      { id: 'unc', q: 'Percentage uncertainty in the first time in your table, taking the uncertainty in a timing as ±0.2 s', unit: '%', dp: 1, tol: 0.06, abs: 0.1, need: 'Time the oscillations first.', answer: function (rows) { var r = rows.filter(function (q) { return q.t > 0; })[0]; return r ? 0.2 / r.t * 100 : null; }, how: 'Percentage uncertainty = (0.2 ÷ t) × 100. The uncertainty comes from reaction time.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Reaction time when starting and stopping the stopwatch.', ok: 1, why: 'It is the main source of uncertainty in the time.' },
        { t: 'It is hard to judge the exact end of an oscillation.', ok: 1, why: 'The mass moves slowly near the top and bottom.' },
        { t: 'The mass may swing from side to side as well as up and down.', ok: 1, why: 'The motion is then not a simple vertical oscillation.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The spring has mass.', ok: 0, why: 'This gives a small intercept but is allowed for in the theory.' },
        { t: 'The stopwatch reads to 0.01 s.', ok: 0, why: 'That precision is tiny compared with reaction time.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Time more oscillations for each mass.', ok: 1, why: 'The same reaction-time uncertainty becomes a smaller percentage.' },
        { t: 'Use a fiducial marker at the rest position and time as the mass passes it.', ok: 1, why: 'The mass moves fastest there, so the moment is clear.' },
        { t: 'Use a motion sensor and data logger to record the oscillations.', ok: 1, why: 'It removes reaction time.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Pull the mass down further.', ok: 0, why: 'A large amplitude can make the spring go slack or swing sideways.' },
        { t: 'Use the card damper for every timing.', ok: 0, why: 'Damping makes the oscillations die away sooner and harder to time.' }
      ] }
    ] });
    b.questions([
      { q: 'Why is the time for 20 oscillations measured, and not the time for one?', a: 'The uncertainty in each timing is mostly the reaction time of the person, about 0.1 to 0.2 s, and it is the same whatever is timed. For one oscillation of about 0.7 s that is a very large percentage. Dividing the time for 20 oscillations by 20 makes the uncertainty in T twenty times smaller, so the percentage uncertainty in T is much smaller.', marks: 2 },
      { q: 'Why should the counting start and stop as the mass passes the equilibrium position, and not at the top or bottom of the oscillation?', a: 'At the equilibrium position the mass is moving fastest, so the instant it passes the fiducial marker is sharp and easy to judge. At the top and bottom it is momentarily at rest, so the exact instant is uncertain. The equilibrium position also stays in the same place as the amplitude dies away, but the top and bottom positions move.', marks: 2 },
      { q: 'Explain why the amplitude of the oscillations should be small.', a: 'The spring must obey Hooke\'s law throughout the motion, so that the restoring force is proportional to the displacement and the motion is simple harmonic. With a large amplitude the spring may go slack at the top, or be stretched past its limit of proportionality at the bottom. A large amplitude also makes the masses swing sideways or jump on the hanger.', marks: 2 },
      { q: 'How would you find the percentage uncertainty in k from your graph of T² against m?', a: 'k = 4π² ÷ gradient, and 4π² has no uncertainty, so the percentage uncertainty in k equals the percentage uncertainty in the gradient. Plot error bars for T² (the percentage uncertainty in T² is twice that in T). Draw the worst acceptable straight line through the error bars and find its gradient. Percentage uncertainty = (best gradient − worst gradient) ÷ best gradient × 100%.', marks: 3 }
    ]);
  }
});
})();
