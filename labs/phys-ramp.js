/* EduVerse lab: acceleration of a trolley down a ramp. Two light gates and a data logger time a 5.0 cm card on the
   trolley, so the table can work out the speed at each gate and the acceleration. The trolley runs in real time with
   a = g sin θ − μg cos θ. O Level adds a stopwatch method (average speed over a marked distance); its readings share
   the results table, and only the columns of the chosen timing method are shown. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-ramp',
  title: 'Acceleration down a ramp',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: {
    o: 'Measure the acceleration of a trolley running down a ramp, using two light gates, and find how the acceleration depends on the height of the ramp.',
    a: 'Measure the acceleration of a trolley on a ramp at different angles, using two light gates, and use a graph of acceleration against sin θ to find g and the effect of friction.'
  },
  theory: {
    o: 'Speed = distance ÷ time. The card on the trolley is 5.0 cm wide, so the speed of the trolley at a light gate is 5.0 cm ÷ the time the card takes to pass the gate. Acceleration = change in speed ÷ time taken, so a = (v − u) ÷ t.',
    a: 'The component of the weight along the ramp is mg sin θ, so a = g sin θ − F/m, where F is the frictional force. A graph of a against sin θ is a straight line of gradient g with intercept −F/m. Each light gate gives a speed from the card width, and a = (v − u)/t.'
  },
  apparatus: {
    o: ['ramp 1.500 m long, raised at one end by a clamp stand', 'trolley carrying a card 5.0 cm wide', 'two light gates connected to a data logger', 'half-metre rule', 'stopwatch (for the stopwatch method)', 'soft end stop'],
    a: ['ramp 1.500 m long, raised at one end by a clamp stand', 'trolley carrying a card 5.0 cm wide', 'two light gates connected to a data logger', 'half-metre rule', 'soft end stop']
  },
  method: {
    o: [
      'Set the height h of the raised end of the ramp.',
      'The trolley is held with the front of its card on the start line. Release it. Do not push it.',
      'The data logger shows the time the card takes to pass each light gate, and the time the trolley takes to travel from gate A to gate B. Record the readings.',
      'Take three runs at each height. Use at least five different heights.',
      'The table works out the speed at each gate (card width ÷ time) and the acceleration (change in speed ÷ time from A to B). Plot acceleration against height.',
      'Stopwatch method: change the timing method to "Stopwatch". The trolley is released on GO, at the end of a 3-2-1 countdown. Start the stopwatch on GO and stop it as the front of the trolley reaches the finish line, 1.20 m down the ramp. Average speed = distance ÷ time.'
    ],
    a: [
      'Set the height h of the raised end. The ramp is 1.500 m long, so sin θ = h ÷ 1.500 m.',
      'The trolley is held with the front of its card on the start line. Release it. Do not push it.',
      'The data logger shows the time the card takes to pass each light gate, and the time the trolley takes to travel from gate A to gate B. Record the readings.',
      'Take three runs at each height. Use at least six different heights.',
      'The table works out u = card width ÷ time at A, v = card width ÷ time at B, and a = (v − u) ÷ t.',
      'Plot a against sin θ. Find g from the gradient and the effect of friction from the intercept.'
    ]
  },
  safety: {
    o: [
      'Put a soft end stop at the bottom of the ramp so the trolley cannot run off the bench.',
      'Release the trolley without pushing it, from the same start line every time, so that each run is a fair repeat.',
      'Fix the card upright and measure its width carefully. Both speeds depend on it.',
      'Check that the card cuts both light beams and does not touch the gates.',
      'With a stopwatch, your reaction time is the largest error. Repeat each timing and take the mean.'
    ],
    a: [
      'Put a soft end stop at the bottom of the ramp so the trolley cannot run off the bench.',
      'Release the trolley without pushing it, from the same start line every time, so that each run is a fair repeat.',
      'Fix the card upright and measure its width carefully. An error in the width changes u, v and a by the same percentage.',
      'Check that the card cuts both light beams and does not touch the gates.',
      'Each speed is the average speed while the card passes the gate. The data logger times from the middle of the first pass to the middle of the second, so the two speeds and the time between them match.'
    ]
  },
  setup: function (b, ctx) {
    var C = b.col, A = b.art, AL = b.level === 'a', host = (ctx && ctx.frame && ctx.frame.main) || document;
    var G = 9.81, LEN = 1.5, MU = 0.012, W = 0.05, XA = 0.4, XB = 1.2, XEND = 1.33, TOP = 0.15, S = 345;
    var US = AL ? 'm s⁻¹' : 'm/s', UA = AL ? 'm s⁻²' : 'm/s²';
    var h = 18, mode = 'g', state = 'ready', run = null, runId = 0, count = 0, timed = 0, sw = null, swBox = null, tbl = null, gBox = [];

    function r4(v) { return Math.round(v * 1e4) / 1e4; }
    function uid() { return Date.now().toString(36) + Math.round(Math.random() * 1e6).toString(36); }
    function muted(s) { return '<span class="muted">' + s + '</span>'; }
    function signed(v, dp) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(dp); }
    function nAt(hh, m) { return b.rows().filter(function (r) { return (r.m || 'g') === m && +r.h === hh; }).length; }

    var cH = b.control({ id: 'h', label: 'Height of the raised end, h', type: 'range', min: 6, max: 45, step: 3, value: 18, unit: 'cm', onChange: function (v) {
      var prev = h, n = nAt(prev, mode); h = v;
      if (state !== 'ready') putBack();
      if (prev !== v && n > 0 && n < 3) b.note('You took only ' + n + (n === 1 ? ' run' : ' runs') + ' at h = ' + prev + ' cm. Take three runs at each height, so that you can spot an anomalous result and work out a mean.', 'gold');
    } });
    var cMode = AL ? null : b.control({ id: 'mode', label: 'Timing method', type: 'select', value: 'g', options: [['g', 'Light gates and data logger'], ['s', 'Stopwatch']], onChange: function (v) { mode = v === 's' ? 's' : 'g'; putBack(); b.note(''); apply(); } });

    /* one run: the motion is worked out at the moment of release, then played back in real time */
    function start(lead) {
      var sn = h / 100 / LEN, mu = MU * (1 + b.noise(0.06)), a = G * (sn - mu * Math.sqrt(1 - sn * sn)) * (1 + b.noise(0.003)), x0 = b.noise(0.0015), id = ++runId, total;
      function tl(x) { return Math.sqrt(2 * (x - x0) / a); }
      run = { a: a, x0: x0, t: 0, end: tl(XEND), a2: tl(XA + W), b2: tl(XB + W), fin: tl(XB) };
      run.tA = r4(tl(XA + W) - tl(XA) + b.noise(0.00004));
      run.tB = r4(tl(XB + W) - tl(XB) + b.noise(0.00004));
      run.tAB = r4((tl(XB) + tl(XB + W)) / 2 - (tl(XA) + tl(XA + W)) / 2 + b.noise(0.0001));
      total = lead + run.end; state = lead ? 'count' : 'running'; count = 3; ui();
      b.tween(total * 1000, function (k) {
        if (id !== runId) return;
        var t = k * total - lead;
        if (t < 0) { count = Math.max(1, Math.ceil(-t / 0.6)); return; }
        if (state === 'count') { state = 'running'; ui(); }
        run.t = t;
      }, function () { if (id !== runId) return; run.t = run.end; state = 'done'; ui(); });
    }
    function putBack() { runId++; run = null; state = 'ready'; count = 0; timed = 0; if (sw) sw.reset(); ui(); }

    b.stageSize(640, 400);
    b.draw(function (g) {
      var sn = h / 100 / LEN, th = Math.asin(sn), cs = Math.cos(th), bx = 598, by = 334, gy = by + 7, tx = bx - LEN * S * cs, ty = by - LEN * S * sn, i, y, p;
      var x = run ? Math.min(XEND, Math.max(0, run.x0 + 0.5 * run.a * run.t * run.t)) : 0, front = (TOP + x) * S, uA = (TOP + XA) * S, uB = (TOP + XB) * S;
      function P(d, up) { return [tx + d * S * cs + up * sn, ty + d * S * sn - up * cs]; }
      function blocked(u) { return front >= u && front - W * S <= u; }
      A.rect(g, 0, gy, 640, 5, C.wood);
      /* half-metre rule standing on the bench, and the height h */
      A.rect(g, 4, gy - 0.5 * S, 20, 0.5 * S, 'rgba(240,200,120,.16)', C.wood);
      for (i = 0; i <= 50; i++) { y = gy - i * S / 100; A.line(g, [[4, y], [4 + (i % 10 === 0 ? 8 : i % 5 === 0 ? 6 : 3), y]], C.ink, 1); if (i && i % 10 === 0) A.label(g, i, 18, y, { align: 'center', size: 8, color: C.ink }); }
      A.label(g, 'rule / cm', 2, gy - 0.5 * S - 11, { size: 11 });
      A.line(g, [[24, ty + 7], [tx + 2, ty + 7]], C.teal, 1, [4, 4]);
      A.arrow(g, 31, gy, 31, ty + 8, C.teal, 1); A.arrow(g, 31, ty + 8, 31, gy, C.teal, 1);
      A.label(g, 'h', 31, ty - 3, { align: 'center', color: C.teal, bold: true });
      A.stand(g, 72, 138, gy - 138, ty + 13, tx - 72 + 16);
      A.label(g, 'clamp stand', 72, 127, { align: 'center', size: 11 });
      if (AL && th > 0.13) { g.save(); g.strokeStyle = C.dim; g.lineWidth = 1; g.beginPath(); g.arc(bx, gy, 96, Math.PI, Math.PI + th); g.stroke(); g.restore(); A.label(g, 'θ', bx - 108, gy - 108 * Math.sin(th / 2) - 1, { align: 'center', color: C.ink }); }
      /* everything that sits on the ramp is drawn in ramp coordinates: x along the ramp, y at right angles to it */
      g.save(); g.translate(tx, ty); g.rotate(th);
      A.rect(g, 0, 0, LEN * S, 7, C.wood, 'rgba(255,255,255,.25)');
      A.line(g, [[TOP * S, -3], [TOP * S, 9]], C.teal, 2);
      A.label(g, 'start line', TOP * S, 16, { align: 'center', size: 10, color: C.teal });
      if (mode === 'g') [uA, uB].forEach(function (u) { A.rect(g, u - 1.5, -58, 3, 58, C.faint); A.rect(g, u - 6, -36, 12, 12, '#0d1117', C.metal, 2); });
      else A.line(g, [[uB, -48], [uB, 9]], C.teal, 2, [5, 4]);
      A.rect(g, LEN * S - 7, -18, 7, 18, C.dark, C.metal);
      A.rect(g, front - 48, -17, 48, 10, C.metal, 'rgba(255,255,255,.3)', 2);
      A.circle(g, front - 38, -5, 5, C.dark, C.ink); A.circle(g, front - 10, -5, 5, C.dark, C.ink);
      A.rect(g, front - W * S, -40, W * S, 23, C.gold);
      if (mode === 'g') [uA, uB].forEach(function (u) { A.circle(g, u, -61, 3, blocked(u) ? C.bad : C.ok); });
      g.restore();
      /* labels */
      if (state === 'ready') { p = P(TOP - W / 2, 40); A.leader(g, 'trolley and card', p[0] + 10, p[1] - 42, p[0], p[1] - 2, { size: 11 }); }
      p = P(LEN, 30); A.label(g, 'end stop', p[0] - 2, p[1], { align: 'center', size: 11 });
      if (mode === 'g') {
        p = P(TOP + XA, 64); A.line(g, [p, [430, 98]], C.faint, 1); A.label(g, 'light gate A', p[0] - 6, p[1] - 6, { align: 'right', size: 11 });
        p = P(TOP + XB, 64); A.line(g, [p, [600, 98]], C.faint, 1); A.label(g, 'light gate B', p[0] - 6, p[1] - 6, { align: 'right', size: 11 });
        var live = run && state !== 'ready', vals = [live && run.t >= run.a2 ? run.tA.toFixed(4) + ' s' : '–', live && run.t >= run.b2 ? run.tB.toFixed(4) + ' s' : '–', live && run.t >= run.b2 ? run.tAB.toFixed(4) + ' s' : '–'];
        A.rect(g, 392, 10, 238, 88, '#0d1117', C.rim, 8);
        A.label(g, 'DATA LOGGER', 511, 23, { align: 'center', size: 10 });
        ['Card passes gate A', 'Card passes gate B', 'From gate A to gate B'].forEach(function (s, k) {
          A.label(g, s, 404, 43 + k * 18, { size: 11 });
          g.save(); g.font = '600 14px "JetBrains Mono", monospace'; g.fillStyle = C.teal; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(vals[k], 620, 43 + k * 18); g.restore();
        });
      } else {
        p = P(TOP + XB, 58); A.label(g, 'finish line', p[0], p[1], { align: 'center', size: 11, color: C.teal });
        if (state === 'count') A.label(g, count, 511, 54, { align: 'center', size: 48, bold: true, color: C.gold });
        else if (state === 'running' && run.t < 0.7) A.label(g, 'GO', 511, 54, { align: 'center', size: 48, bold: true, color: C.ok });
        else A.label(g, 'The trolley is released on GO,\nat the end of a 3-2-1 countdown.', 511, 44, { align: 'center', size: 11 });
      }
      A.label(g, mode === 'g' ? 'Start line to gate A: 0.400 m.   Gate A to gate B: 0.800 m.   Card: 5.0 cm wide.' : 'Start line to finish line: 1.20 m.', 320, 364, { align: 'center', size: 11.5, color: C.ink });
      A.label(g, 'Ramp: 1.500 m long.' + (AL ? '   sin θ = h ÷ 1.500 m = ' + sn.toFixed(3) : ''), 320, 383, { align: 'center', size: 11.5 });
    });

    var rel = b.action('Release the trolley', function () {
      if (state !== 'ready') { putBack(); return; }
      b.note(''); start(mode === 's' ? 1.8 : 0);
    }, { gold: true, id: 'release' });
    var rec = b.action('Record the logger readings', function () {
      var n, err;
      if (mode === 'g') {
        if (state !== 'done' || !run) return;
        b.record({ k: uid(), m: 'g', h: h, tA: run.tA, tB: run.tB, t: run.tAB });
        n = nAt(h, 'g'); putBack();
        if (n === 3) b.note('You now have three runs at h = ' + h + ' cm. Check that the three accelerations agree, then change the height.', 'ok');
        else b.note('Run ' + n + (n < 3 ? ' of 3' : '') + ' at h = ' + h + ' cm is recorded. The trolley is back on the start line.');
      } else {
        if (!run || !(timed > 0)) return;
        err = timed - run.fin;
        b.record({ k: uid(), m: 's', h: h, d: XB, ts: Math.round(timed * 100) / 100 });
        n = nAt(h, 's'); putBack();
        if (Math.abs(err) > 0.4) b.note('That time is more than 0.4 s away from the time the trolley really took. Start the stopwatch on GO and stop it as the front of the trolley reaches the finish line. Delete that row and repeat the run.', 'bad');
        else if (n === 3) b.note('You now have three runs at h = ' + h + ' cm. Compare the three times: the spread shows the size of your reaction time error. Then change the height.', 'ok');
        else b.note('Run ' + n + (n < 3 ? ' of 3' : '') + ' at h = ' + h + ' cm is recorded. The trolley is back on the start line.');
      }
    }, { id: 'record' });
    if (!AL) {
      sw = b.stopwatch({ hint: 'Start on GO, as the trolley is released. Stop as the front of the trolley reaches the finish line.', onStop: function (t) {
        if (run && (state === 'running' || state === 'done')) timed = t;
        else { timed = 0; b.note('Start the countdown first. The stopwatch times the trolley from GO to the finish line.', 'gold'); }
        ui();
      } });
      swBox = host.querySelector('#lb-sw'); swBox = swBox && swBox.closest ? swBox.closest('.lbBox') : null;
    }
    function ui() {
      var moving = state === 'count' || state === 'running';
      rel.textContent = state === 'ready' ? (mode === 's' ? 'Start the 3-2-1 countdown' : 'Release the trolley') : state === 'done' ? 'Put the trolley back' : 'Catch the trolley';
      rec.textContent = mode === 's' ? 'Record the stopwatch time' : 'Record the logger readings';
      rec.disabled = mode === 's' ? !(run && timed > 0) : state !== 'done';
      cH.disable(moving); if (cMode) cMode.disable(moving);
    }

    /* results: one row for each run. At O Level the two timing methods share the table. */
    var cols = [{ id: 'h', head: 'Height h / cm', dp: 1 }];
    if (AL) cols.push({ id: 'sin', head: 'sin θ', dp: 3, calc: function (r) { return r.h / 100 / LEN; } });
    cols.push(
      { id: 'tA', head: 'Card passes A / s', dp: 4 }, { id: 'tB', head: 'Card passes B / s', dp: 4 }, { id: 't', head: 'Time from A to B, t / s', dp: 4 },
      { id: 'u', head: 'Speed at A, u / ' + US, dp: 3, calc: function (r) { return r.tA > 0 ? W / r.tA : NaN; } },
      { id: 'v', head: 'Speed at B, v / ' + US, dp: 3, calc: function (r) { return r.tB > 0 ? W / r.tB : NaN; } },
      { id: 'a', head: 'Acceleration a / ' + UA, dp: 2, calc: function (r) { return r.tA > 0 && r.tB > 0 && r.t > 0 ? (W / r.tB - W / r.tA) / r.t : NaN; } }
    );
    if (!AL) cols.push({ id: 'd', head: 'Distance d / m', dp: 2 }, { id: 'ts', head: 'Time t / s', dp: 2 }, { id: 'vs', head: 'Average speed / m/s', dp: 2, calc: function (r) { return r.ts > 0 ? r.d / r.ts : NaN; } });
    b.table({ columns: cols, empty: 'No readings yet. Release the trolley, then record the readings.' });
    tbl = host.querySelector('.lbTable');

    /* the readings at each height, for the means */
    function groups(rows, m, key) {
      var by = {}, list = [];
      rows.forEach(function (r) {
        var v = parseFloat(r[key]);
        if ((r.m || 'g') !== m || !isFinite(v) || !(v > 0)) return;
        if (!by[r.h]) { by[r.h] = { h: +r.h, k: r.k, v: [] }; list.push(by[r.h]); }
        by[r.h].v.push(v);
      });
      list.forEach(function (q) { q.n = q.v.length; q.lo = Math.min.apply(null, q.v); q.hi = Math.max.apply(null, q.v); q.mean = q.v.reduce(function (s, v) { return s + v; }, 0) / q.n; });
      return list.sort(function (p, q) { return p.h - q.h; });
    }
    function swAt(r) { return groups(b.rows(), 's', 'ts').filter(function (q) { return q.h === +r.h; })[0]; }

    if (!AL) b.graph({ title: 'Stopwatch: graph of average speed against height', x: 'h', y: function (r) { var q = swAt(r); return q ? XB / q.mean : NaN; }, filter: function (r) { var q = swAt(r); return r.m === 's' && !!q && q.k === r.k; }, xLabel: 'height h / cm', yLabel: 'average speed / m/s (from the mean time)', fit: 'smooth' });
    if (AL) b.graph({ title: 'Graph of acceleration against sin θ', x: 'sin', y: 'a', xLabel: 'sin θ', yLabel: 'acceleration a / m s⁻²', fit: 'linear' });
    else b.graph({ title: 'Graph of acceleration against height', x: 'h', y: 'a', xLabel: 'height h / cm', yLabel: 'acceleration a / m/s²', fit: 'linear' });
    if (!AL) { var cv = host.querySelectorAll('canvas.lbGraph'); gBox = [cv[0] && cv[0].parentNode, cv[1] && cv[1].parentNode]; }

    function gatesHTML(rows, fit) {
      var Q = groups(rows, 'g', 'a'), s, x0, R;
      if (!Q.length) return muted('Release the trolley and record the data logger readings. Take three runs at each height, for at least ' + (AL ? 'six' : 'five') + ' heights. Your result then appears here.');
      s = 'Mean acceleration a / ' + UA + ': ' + Q.map(function (q) { return '<b>' + q.mean.toFixed(2) + '</b> at ' + q.h + ' cm'; }).join(', ') + '.<br>';
      if (!fit) return s + muted('Record runs at three or more different heights to get the best-fit line.');
      if (!AL) {
        s += 'Gradient of the best-fit line = <b>' + b.sig(fit.m, 3) + ' m/s² per cm</b>. The points lie close to a straight line, so the acceleration rises by about the same amount for each extra centimetre of height. ';
        x0 = -fit.c / fit.m;
        s += fit.c < 0 && x0 > 0.3 ? 'The line does not pass through the origin. It meets the height axis at about <b>' + x0.toFixed(1) + ' cm</b>. Friction acts against the motion, so the ramp must be raised by about this much before the trolley speeds up at all.' : 'The line passes close to the origin.';
        return s;
      }
      var diff = (fit.m - G) / G * 100;
      s += 'Gradient of the best-fit line = <b>' + fit.m.toFixed(2) + ' m s⁻²</b>. Since a = g sin θ − F/m, the gradient is g, so g = <b>' + fit.m.toFixed(2) + ' m s⁻²</b>. That is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' the accepted 9.81 m s⁻².<br>';
      s += 'Intercept = <b>' + signed(fit.c, 3) + ' m s⁻²</b>. ' + (fit.c < 0 ? 'It is negative because of friction: the frictional force takes about ' + Math.abs(fit.c).toFixed(2) + ' m s⁻² off the acceleration at every angle, so F/m ≈ ' + Math.abs(fit.c).toFixed(2) + ' N kg⁻¹.' : 'A negative intercept is expected, because friction lowers every value of a. Take more runs, with three repeats at each height.') + '<br>';
      R = Q.filter(function (q) { return q.n > 1; }).sort(function (p, q) { return q.n - p.n || q.h - p.h; })[0];
      s += R ? 'Uncertainty in a: at h = ' + R.h + ' cm your ' + R.n + ' runs gave a from ' + R.lo.toFixed(3) + ' to ' + R.hi.toFixed(3) + ' m s⁻². Mean a = ' + R.mean.toFixed(3) + ' m s⁻², with absolute uncertainty = half the range = ± ' + ((R.hi - R.lo) / 2).toFixed(3) + ' m s⁻², which is ' + ((R.hi - R.lo) / 2 / R.mean * 100).toFixed(1) + '%.' : 'Repeat each height three times. The spread of the repeats gives the uncertainty in a.';
      return s;
    }
    function swHTML(rows) {
      var Q = groups(rows, 's', 'ts'), s, lo, hi, R;
      if (!Q.length) return muted('Time the trolley over the 1.20 m from the start line to the finish line. Take three runs at each height, for at least five heights. Your result then appears here.');
      s = 'Average speed = distance ÷ mean time. ' + Q.map(function (q) { return 'At ' + q.h + ' cm: 1.20 ÷ ' + q.mean.toFixed(2) + ' = <b>' + (XB / q.mean).toFixed(2) + ' m/s</b>'; }).join('. ') + '.<br>';
      lo = Q[0]; hi = Q[Q.length - 1];
      if (Q.length < 3) s += muted('Take readings at three or more heights to see the pattern.');
      else if (hi.mean < lo.mean) s += 'The average speed rises from ' + (XB / lo.mean).toFixed(2) + ' m/s at ' + lo.h + ' cm to ' + (XB / hi.mean).toFixed(2) + ' m/s at ' + hi.h + ' cm: a higher ramp gives a faster trolley. The graph should be a curve that gets less steep, so the speed is not proportional to the height.';
      else s += 'A higher ramp should give a shorter time and a greater average speed. Your readings do not show this, so check your timing and repeat the runs.';
      R = Q.filter(function (q) { return q.n > 1; }).sort(function (p, q) { return (q.hi - q.lo) - (p.hi - p.lo); })[0];
      if (R) s += '<br>Your repeat times at ' + R.h + ' cm differ by ' + (R.hi - R.lo).toFixed(2) + ' s. This spread comes mostly from your reaction time. Light gates need no reaction time, which is why they give better results.';
      return s;
    }
    b.conclusion(function (rows, fits) {
      var fit = Array.isArray(fits) ? fits[fits.length - 1] : fits;
      if (AL) return gatesHTML(rows, fit);
      return '<span data-ramp="g"' + (mode === 'g' ? '' : ' style="display:none"') + '>' + gatesHTML(rows, fit) + '</span><span data-ramp="s"' + (mode === 's' ? '' : ' style="display:none"') + '>' + swHTML(rows) + '</span>';
    });

    /* O Level: show only the columns, rows, graph and result that belong to the chosen timing method */
    function apply() {
      if (AL) return;
      var hide = mode === 'g' ? [7, 8, 9] : [1, 2, 3, 4, 5, 6], rs = b.rows(), shown = 0, i, j, trs, cells, on, old, tr, parts;
      if (swBox) swBox.hidden = mode !== 's';
      if (gBox[0]) gBox[0].hidden = mode !== 's';
      if (gBox[1]) for (i = 0; i < gBox[1].children.length; i++) if (!/lbResult/.test(gBox[1].children[i].className)) gBox[1].children[i].style.display = mode === 'g' ? '' : 'none';
      parts = host.querySelectorAll('[data-ramp]');
      for (i = 0; i < parts.length; i++) parts[i].style.display = parts[i].getAttribute('data-ramp') === mode ? '' : 'none';
      if (!tbl) return;
      old = tbl.querySelector('.rampHint'); if (old) old.parentNode.removeChild(old);
      trs = tbl.rows;
      for (i = 0; i < trs.length; i++) {
        cells = trs[i].cells; if (cells.length < 10) continue;
        for (j = 1; j < 10; j++) cells[j].style.display = hide.indexOf(j) >= 0 ? 'none' : '';
        if (i > 0 && rs[i - 1]) { on = (rs[i - 1].m || 'g') === mode; trs[i].style.display = on ? '' : 'none'; if (on) shown++; }
      }
      if (rs.length && !shown) { tr = tbl.insertRow(-1); tr.className = 'rampHint'; tr.innerHTML = '<td colspan="' + (mode === 'g' ? 8 : 5) + '" class="muted" style="white-space:normal">No readings with this timing method yet. Your ' + (mode === 'g' ? 'stopwatch' : 'light gate') + ' readings are kept: change the timing method to see them.</td>'; }
    }
    if (!AL) b.onChange = apply;

    /* touch the trolley to let it go */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); }
    b.hotspot({ x: 84, y: 222, w: 76, h: 62, tip: 'Touch to release the trolley', onTap: function () { tapBtn('release'); } });
    b.work({ intro: 'Use your graph of acceleration against sin θ. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your a against sin θ line', unit: 'm s⁻²', dp: 2, tol: 0.05, need: 'Record runs at three or more different heights first.', answer: function () { var f = b.fit('sin', 'a'); return f && f.m > 0 ? f.m : null; }, how: 'Gradient = change in a ÷ change in sin θ, from two points far apart on the line. In theory a = g sin θ − (friction term), so the gradient is close to g.' },
      { id: 'a1', q: 'Acceleration for the first row of your table, from u, v and t', unit: 'm s⁻²', dp: 2, tol: 0.04, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.a) ? r.a : null; }, how: 'a = (v − u) ÷ t, where u and v are the speeds at gates A and B and t is the time between them.' },
      { id: 'unc', q: 'Percentage uncertainty in the height of your first row, taking the uncertainty in h as ±0.1 cm', unit: '%', dp: 1, tol: 0.06, abs: 0.1, need: 'Record a run first.', answer: function (rows) { var r = rows[0]; return r && r.h > 0 ? 0.1 / r.h * 100 : null; }, how: 'Percentage uncertainty = (0.1 ÷ h) × 100. It is largest for the smallest height.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Friction acts on the trolley, so the acceleration is less than g sin θ.', ok: 1, why: 'It gives the line an intercept.' },
        { t: 'The trolley may not run straight down the ramp.', ok: 1, why: 'The card then crosses the gates at an angle.' },
        { t: 'At small heights the percentage uncertainty in h is large.', ok: 1, why: '±0.1 cm is a big fraction of 6 cm.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The light gates are too accurate.', ok: 0, why: 'Accurate timing is not a limitation.' },
        { t: 'The ramp is made of wood.', ok: 0, why: 'The material is not itself a source of uncertainty.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Repeat each height and take the mean acceleration.', ok: 1, why: 'It reduces the effect of random error.' },
        { t: 'Use an air track, or tilt the ramp to compensate for friction.', ok: 1, why: 'Friction is removed or allowed for.' },
        { t: 'Use a wider range of heights.', ok: 1, why: 'The line is better defined.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Push the trolley to start it.', ok: 0, why: 'The release must be from rest in the same way every time.' },
        { t: 'Use a stopwatch in place of the light gates.', ok: 0, why: 'Reaction time would be a large fraction of these short times.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why light gates are used to time the card, and not a stopwatch.', a: 'The card takes only about 0.02 s to 0.10 s to pass a gate. Human reaction time is about 0.2 s, so the uncertainty in a hand timing would be larger than the time itself. A light gate starts and stops the timer electronically as the card cuts the beam, so there is no reaction time error, and the data logger reads to 0.0001 s.', marks: 2 },
      { q: 'The graph of a against sin θ is a straight line with a negative intercept. Explain what this shows about friction.', a: 'The resultant force down the ramp is mg sin θ − F, so a = g sin θ − F/m. If the frictional force F is about the same at every angle, it lowers every value of a by the same amount, F/m. This gives the intercept −F/m but leaves the gradient equal to g. The trolley only accelerates when g sin θ is greater than F/m.', marks: 3 },
      { q: 'Why are three runs taken at each height, and how is the uncertainty in a found from them?', a: 'Repeats show the size of the random error and reveal an anomalous run. The mean of the repeats is the best value of a. Half the range of the repeats is taken as the absolute uncertainty in a.', marks: 2 },
      { q: 'The card width is 5.0 ± 0.1 cm and the card takes 0.0235 ± 0.0001 s to pass gate B. Calculate the percentage uncertainty in the speed at gate B and comment on it.', a: 'Percentage uncertainty in the width = 0.1 ÷ 5.0 × 100 = 2.0%. In the time = 0.0001 ÷ 0.0235 × 100 = 0.4%. Speed = width ÷ time, so the percentage uncertainties add: 2.4%. The card width matters most. It is the same in every run, so it is a systematic error: it changes u, v, a and the gradient by the same percentage.', marks: 3 }
    ] : [
      { q: 'Explain why light gates give a better value for the speed of the trolley than a stopwatch.', a: 'The card passes a gate in a few hundredths of a second. A person’s reaction time is about 0.2 s, which is far too long to time this. The light gate starts and stops the timer automatically as the card cuts the light beam, so there is no reaction time error, and the data logger reads to 0.0001 s.', marks: 2 },
      { q: 'Why is the trolley released three times at each height?', a: 'No two runs are exactly the same, because of small random errors. Repeats show whether the readings agree, so an anomalous result can be left out. The mean of the repeats is closer to the true value than a single reading.', marks: 2 },
      { q: 'How does friction affect the results of this experiment?', a: 'Friction acts up the ramp, against the motion, so the resultant force on the trolley is smaller and the acceleration is smaller than it would be without friction. The line on the graph does not pass through the origin: the ramp has to be raised a little before the trolley accelerates at all.', marks: 2 },
      { q: 'A card 5.0 cm wide takes 0.040 s to pass gate A and 0.025 s to pass gate B. The trolley takes 0.60 s to travel from gate A to gate B. Calculate its acceleration.', a: 'Speed at A = 0.050 ÷ 0.040 = 1.25 m/s. Speed at B = 0.050 ÷ 0.025 = 2.0 m/s. Acceleration = change in speed ÷ time = (2.0 − 1.25) ÷ 0.60 = 1.25 m/s².', marks: 3 }
    ]);
    b.onReset(function () { putBack(); b.note(''); });
    ui(); apply();
  }
});
})();
