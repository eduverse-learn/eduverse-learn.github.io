(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-freefall',
  title: 'Acceleration of free fall',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure the time for a steel ball to fall through known heights and determine g from a graph of 2h against t².',
  theory: 'For a ball released from rest, h = ½gt², so 2h = gt² and the graph gradient is g. A small release delay in the electromagnet produces a small non-zero intercept.',
  apparatus: ['steel ball and electromagnet', 'vertical metre rule with millimetre divisions', 'electronic timer and release switch', 'trapdoor that stops the timer', 'retort stand and connecting leads'],
  method: [
    'Drag the electromagnet or use the height slider to set h between 0.20 and 1.50 m. Read the height using the magnified millimetre scale.',
    'Press “Release the ball”. The timer starts on release and stops when the ball reaches the trapdoor.',
    'Repeat the fall three times at the same height without changing the apparatus.',
    'Press “Record three times” and enter the height yourself if manual scale reading is selected.',
    'Repeat for at least five different heights. Calculate the mean t and mean t² for each row.',
    'Plot 2h against mean t². Determine g from the gradient and examine the intercept.'
  ],
  safety: ['Keep feet and hands clear of the falling ball and trapdoor.', 'Secure the retort stand so that it cannot topple.', 'Switch off the electromagnet only using the release control.', 'Measure h from the bottom of the ball to the trapdoor and read the rule at eye level.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var G = 9.81, DELAY = 0.004;
    var height = 1, readingH = 1, repeats = [], lastTime = 0;
    var falling = false, landed = false, fallK = 0, motion = 0;
    var dragging = false, hover = false;
    var cHeight, releaseBtn, recordBtn, timeOut, repeatOut, heightOut;

    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function releaseY() { return 390 - 220 * height; }
    function updateOut() {
      if (!timeOut) return;
      timeOut.set(lastTime ? lastTime.toFixed(3) + ' s' : '—');
      repeatOut.set(repeats.length + ' of 3 stored');
      heightOut.set(readingH.toFixed(3) + ' m');
    }
    function setHeight(v) {
      if (falling) return;
      if (repeats.length) {
        cHeight.set(height);
        b.note('Record or clear the three stored times before changing height.', 'bad');
        return;
      }
      height = clamp(Math.round(v * 100) / 100, 0.2, 1.5);
      readingH = height + b.noise(0.00035);
      cHeight.set(height);
      landed = false; fallK = 0; lastTime = 0;
      updateOut();
    }
    function softShadow(g, cx, cy, rx, ry) {
      var shade = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      shade.addColorStop(0, 'rgba(0,0,0,.4)'); shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = shade;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var grad = g.createLinearGradient(0, 375, 0, 470);
      grad.addColorStop(0, '#28323b'); grad.addColorStop(1, '#10161b');
      g.fillStyle = grad; g.beginPath(); g.moveTo(25, 390); g.lineTo(615, 390);
      g.lineTo(640, 420); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 420); g.closePath(); g.fill();
      A.line(g, [[25, 390], [615, 390]], 'rgba(255,255,255,.16)', 1.2);
      var i; for (i = 0; i < 7; i++) A.line(g, [[60 + i * 84, 392], [-30 + i * 114, 470]], 'rgba(255,255,255,.026)', 1);
    }
    function drawRuler(g) {
      var x = 225, bottom = 390, px = 220 / 1.5;
      var wood = g.createLinearGradient(x, 0, x + 28, 0);
      wood.addColorStop(0, 'rgba(240,200,120,.12)'); wood.addColorStop(.5, 'rgba(240,200,120,.25)'); wood.addColorStop(1, 'rgba(240,200,120,.1)');
      A.rect(g, x, 60, 28, 330, wood, C.wood, 2);
      var i, h, y, major;
      for (i = 0; i <= 150; i++) {
        h = i / 100; y = bottom - h * px; major = i % 10 === 0;
        A.line(g, [[x, y], [x + (major ? 13 : i % 5 === 0 ? 9 : 5), y]], major ? C.ink : C.dim, major ? 1.1 : .65);
        if (major) A.label(g, h.toFixed(1), x + 19, y, { size: 8, color: C.dim });
      }
      A.label(g, 'height h / m', x + 10, 45, { align: 'center', size: 11, color: C.ink });
      A.zoom(g, 430, 115, { value: readingH, minor: 0.001, major: 0.01, unit: 'm', title: 'Millimetre scale', w: 104, h: 174, color: C.gold });
    }
    function drawApparatus(g) {
      var by = releaseY(), my = by - 26;
      var ballY = falling || landed ? by + (390 - by) * fallK : by;
      softShadow(g, 337, 408, 105, 12);
      A.stand(g, 145, 45, 350, Math.max(52, my), 165);
      A.rect(g, 110, 391, 75, 12, '#606c76', C.rim, 3);
      A.label(g, 'retort stand', 145, 424, { align: 'center', size: 11, color: C.dim });

      var metal = g.createLinearGradient(0, my - 15, 0, my + 20);
      metal.addColorStop(0, '#e1e7eb'); metal.addColorStop(.4, '#8d9aa5'); metal.addColorStop(1, '#3e4a54');
      if (hover || dragging) A.rect(g, 286, my - 22, 104, 66, null, C.gold, 8);
      A.rect(g, 302, my - 14, 72, 28, metal, C.rim, 6);
      var i; for (i = 0; i < 7; i++) A.line(g, [[309 + i * 9, my - 12], [309 + i * 9, my + 12]], '#49545e', 2);
      A.rect(g, 317, my + 13, 42, 8, '#454f58', C.rim, 3);
      A.line(g, [[338, my - 14], [338, 30], [460, 30]], C.dim, 1.5);
      A.label(g, 'electromagnet · drag vertically', 338, Math.max(18, my - 26), { align: 'center', size: 11, color: hover || dragging ? C.gold : C.ink });

      var ball = g.createRadialGradient(ballY * 0 + 332, ballY - 5, 2, 338, ballY, 13);
      ball.addColorStop(0, '#f5f7f8'); ball.addColorStop(.35, '#aab4bc'); ball.addColorStop(1, '#2e3942');
      g.save(); if (falling) { g.shadowColor = 'rgba(255,255,255,.35)'; g.shadowBlur = 7; }
      A.circle(g, 338, ballY, 11, ball, '#242d34'); g.restore();
      if (!falling && !landed) A.label(g, 'steel ball', 365, ballY, { size: 11, color: C.dim });

      A.rect(g, 273, 389, 130, 13, '#3d4851', C.rim, 3);
      if (landed) {
        A.line(g, [[275, 390], [303, 408]], C.metal, 6); A.line(g, [[401, 390], [373, 408]], C.metal, 6);
      } else {
        A.line(g, [[277, 390], [338, 390]], C.metal, 6); A.line(g, [[338, 390], [399, 390]], C.metal, 6);
      }
      A.label(g, 'trapdoor stops timer', 338, 432, { align: 'center', size: 11, color: C.ink });
      A.line(g, [[402, 398], [472, 398], [472, 92]], C.dim, 1.4);
      A.meter(g, 450, 30, { label: 'FALL TIMER', value: lastTime ? lastTime.toFixed(3) : '0.000', unit: 's', w: 140 });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); drawRuler(g); drawApparatus(g); });

    cHeight = b.control({ id: 'fall-height', label: 'Fall height h', type: 'range', min: 0.2, max: 1.5, step: 0.01, value: 1, unit: 'm', dp: 2, onChange: setHeight });
    timeOut = b.readout('Last measured time'); repeatOut = b.readout('Repeat times'); heightOut = b.readout('Height reading');

    releaseBtn = b.action('Release the ball', function () {
      if (falling) return;
      if (repeats.length >= 3) { b.note('Three times are stored. Record this row before releasing again.', 'gold'); return; }
      falling = true; landed = false; fallK = 0; releaseBtn.disabled = true; recordBtn.disabled = true; cHeight.disable(true);
      var measured = Math.sqrt(2 * height / G) + DELAY + b.noise(0.0014);
      var id = ++motion;
      b.note('Ball released. The electronic timer is running.');
      b.tween(measured * 1000, function (k) {
        if (id !== motion) return;
        fallK = k * k;
      }, function () {
        if (id !== motion) return;
        falling = false; landed = true; fallK = 1; lastTime = measured;
        repeats.push(measured);
        releaseBtn.disabled = repeats.length >= 3;
        releaseBtn.textContent = 'Release the ball (' + repeats.length + '/3)';
        recordBtn.disabled = repeats.length !== 3;
        cHeight.disable(false);
        updateOut();
        b.note(repeats.length === 3 ? 'Three repeats stored. Record this height now.' : 'Time stored. Release again at the same height.', repeats.length === 3 ? 'ok' : 'gold');
      });
    }, { gold: true, id: 'release' });

    recordBtn = b.action('Record three times', function () {
      if (repeats.length !== 3) { b.note('Release the ball three times at this height first.', 'bad'); return; }
      var added = b.record({ h: readingH, t1: repeats[0], t2: repeats[1], t3: repeats[2] });
      if (!added) return;
      repeats = []; landed = false; fallK = 0; lastTime = 0;
      releaseBtn.disabled = false; releaseBtn.textContent = 'Release the ball'; recordBtn.disabled = true;
      updateOut();
      b.note('Row recorded. Set a new height and take three more repeats.', 'ok');
    }, { id: 'record' });
    recordBtn.disabled = true;

    b.onPointer(function (x, y, kind) {
      var my = releaseY() - 26;
      var inside = x >= 278 && x <= 402 && y >= my - 30 && y <= my + 55;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside || falling || repeats.length) return; dragging = true; hover = true; }
      if (!dragging) return;
      setHeight((390 - clamp(y, 60, 346)) / 220);
      if (kind === 'up') { dragging = false; b.note('Electromagnet and height slider are synchronised.', 'ok'); }
    });

    b.table({ columns: [
      { id: 'h', head: 'Height h / m', dp: 3, read: { tol: 0.001, hint: 'Read from the bottom of the ball to the trapdoor, to the nearest 0.001 m.' } },
      { id: 't1', head: 'Time t1 / s', dp: 3 },
      { id: 't2', head: 'Time t2 / s', dp: 3 },
      { id: 't3', head: 'Time t3 / s', dp: 3 },
      { id: 'meanT', head: 'Mean t / s', dp: 3, calc: function (r) { return (r.t1 + r.t2 + r.t3) / 3; } },
      { id: 'tSquared', head: 'Mean t² / s²', dp: 4, calc: function (r) { var m = (r.t1 + r.t2 + r.t3) / 3; return m * m; } },
      { id: 'twoH', head: '2h / m', dp: 3, calc: function (r) { return 2 * r.h; } }
    ], title: 'Free-fall results', empty: 'No rows yet. Set a height, release the ball three times and record the repeat readings.', max: 12 });

    b.graph({ title: 'Twice the fall height against mean time squared', x: 'tSquared', y: 'twoH', xLabel: 'mean time squared t² / s²', yLabel: 'twice height 2h / m', fit: 'linear', zeroX: true, zeroY: true });

    b.conclusion(function (rows, fit) {
      if (rows.length < 3 || !fit || !(fit.m > 0)) return '<span class="muted">Record at least three heights, each with three repeats. The value of g and its uncertainty appear here.</span>';
      var g = fit.m, difference = (g - G) / G * 100;
      var sxx = 0, sse = 0, meanX = 0, i;
      for (i = 0; i < rows.length; i++) meanX += rows[i].tSquared;
      meanX /= rows.length;
      for (i = 0; i < rows.length; i++) {
        sxx += Math.pow(rows[i].tSquared - meanX, 2);
        sse += Math.pow(rows[i].twoH - (fit.m * rows[i].tSquared + fit.c), 2);
      }
      var se = rows.length > 2 && sxx > 0 ? Math.sqrt(sse / (rows.length - 2) / sxx) : NaN;
      var html = 'Gradient = <b>' + g.toFixed(2) + ' m s⁻²</b>, so g = ' + g.toFixed(2) + ' m s⁻². This is ' + Math.abs(difference).toFixed(1) + '% ' + (difference >= 0 ? 'above' : 'below') + ' the accepted value of 9.81 m s⁻².';
      if (isFinite(se)) html += '<br>The standard error of the gradient is ' + se.toFixed(2) + ' m s⁻², giving a percentage uncertainty of approximately <b>' + (se / g * 100).toFixed(1) + '%</b>.';
      html += '<br>The intercept is <b>' + fit.c.toFixed(3) + ' m</b>, not exactly zero. A release delay of a few milliseconds changes t² and helps to produce this intercept; it does not mean that the ball started with a downwards velocity.';
      return html;
    });

    b.work({ intro: 'Use your graph of 2h against t². Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'g', q: 'Acceleration of free fall g, from the gradient of your line', unit: 'm s⁻²', dp: 2, tol: 0.04, need: 'Record three or more heights first.', answer: function () { var f = b.fit('tSquared', 'twoH'); return f && f.m > 0 ? f.m : null; }, how: 'h = ½gt², so 2h = gt². The gradient of 2h against t² is g.' },
      { id: 'diff', q: 'Percentage difference between your g and the accepted 9.81 m s⁻²', unit: '%', dp: 1, tol: 0.1, abs: 0.3, need: 'Record three or more heights first.', answer: function () { var f = b.fit('tSquared', 'twoH'); return f && f.m > 0 ? Math.abs(f.m - 9.81) / 9.81 * 100 : null; }, how: 'Percentage difference = (your value − 9.81) ÷ 9.81 × 100. Give the size without the sign.' },
      { id: 'unc', q: 'Percentage uncertainty in the mean time of your first row, using half the range of the three times', unit: '%', dp: 2, tol: 0.1, abs: 0.05, need: 'Record a set of three times first.', answer: function (rows) { var r = rows[0]; if (!r) return null; var a = [r.t1, r.t2, r.t3], m = (r.t1 + r.t2 + r.t3) / 3; return (Math.max.apply(null, a) - Math.min.apply(null, a)) / 2 / m * 100; }, how: 'Absolute uncertainty = (largest − smallest) ÷ 2. Percentage uncertainty = that ÷ mean × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The electromagnet takes a few milliseconds to release the ball.', ok: 1, why: 'The timer starts before the ball starts to fall, so t is too large.' },
        { t: 'It is hard to measure the height to the bottom of the ball.', ok: 1, why: 'A small error in h matters most for the short drops.' },
        { t: 'Air resistance acts on the ball.', ok: 1, why: 'The acceleration is then slightly less than g.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The ball is made of steel.', ok: 0, why: 'A dense ball is the right choice: air resistance matters less.' },
        { t: 'The timer reads to 0.001 s.', ok: 0, why: 'That precision is good enough and is not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use the smallest current that will just hold the ball.', ok: 1, why: 'The magnet then releases the ball with less delay.' },
        { t: 'Use larger heights.', ok: 1, why: 'The percentage uncertainty in both h and t is smaller.' },
        { t: 'Use a small, dense ball.', ok: 1, why: 'Air resistance is negligible compared with its weight.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a stopwatch.', ok: 0, why: 'Reaction time would be far bigger than the fall time.' },
        { t: 'Drop the ball from the same height every time.', ok: 0, why: 'A range of heights is needed to plot a graph.' }
      ] }
    ] });
    b.questions([
      { q: 'Why are three times measured at every height?', a: 'Repeats reveal anomalies and reduce the effect of random timing errors when the mean is used. They do not correct a systematic release delay.', marks: 2 },
      { q: 'Why is 2h plotted against t² rather than h against t?', a: 'Since h = ½gt², rearranging gives 2h = gt². The graph should be linear and its gradient is directly equal to g in m s⁻².', marks: 2 },
      { q: 'What is the effect of a consistent delay before the ball is released?', a: 'The recorded time is too long at every height. This systematic error shifts the points and produces a non-zero intercept, so the simple gradient may be biased.', marks: 3 },
      { q: 'Why should height be measured to the bottom of the ball rather than its centre?', a: 'The timer stops when the bottom of the ball first reaches the trapdoor. The measured distance must be the distance travelled by that same point on the ball.', marks: 1 }
    ]);

    b.onReset(function () {
      motion++; height = 1; readingH = 1; repeats = []; lastTime = 0;
      falling = false; landed = false; fallK = 0; dragging = false; hover = false;
      cHeight.set(1); cHeight.disable(false);
      releaseBtn.disabled = false; releaseBtn.textContent = 'Release the ball'; recordBtn.disabled = true;
      b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
