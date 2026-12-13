/* EduVerse lab: radioactive decay and half-life.
   Mode 1: a tray of dice is thrown again and again with real randomness. Dice that show the chosen face have
   "decayed" and are removed, and the number left is plotted against the number of throws.
   Mode 2: a GM tube and counter with a protactinium-234m generator (half-life about 70 s), corrected for background.
   A Level adds ln N against t, the decay constant and t½ = ln 2 ÷ λ.
   The two modes need different tables. The bench keeps the column list and the graph settings it is given, so this
   file swaps their contents when the mode changes and keeps the readings of the other mode aside. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-halflife',
  title: 'Radioactive decay with dice',
  papers: { o: 'Theory papers and Alternative to Practical', a: 'Paper 4: A Level Structured Questions' },
  aim: {
    o: 'Model radioactive decay with a tray of dice and find the half-life from the decay curve. Then find the half-life of a real source, protactinium-234m, with a Geiger–Müller tube and counter.',
    a: 'Show that decay is random but follows an exponential law, first with dice and then with protactinium-234m, and find the decay constant λ and the half-life from a graph of ln N against t.'
  },
  theory: {
    o: 'Radioactive decay is random: every unstable nucleus has the same chance of decaying in each second, and nothing we do changes that chance. So the number of undecayed nuclei, and the count rate, always fall to half in the same time. This time is the <b>half-life</b>. After n half-lives the fraction left is (½)<sup>n</sup>.',
    a: 'Each nucleus has a constant probability λ of decaying per unit time, so the activity is A = λN and N = N₀e<sup>−λt</sup>. Taking logs, ln N = ln N₀ − λt: a graph of ln N against t is a straight line of gradient −λ. The half-life is t<sub>½</sub> = ln 2 ÷ λ = 0.693 ÷ λ. The count rate C is proportional to N, so it follows the same law.'
  },
  apparatus: ['tray and 200 dice', 'Geiger–Müller (GM) tube and counter', 'protactinium-234m generator (a sealed plastic bottle) in a tray', 'clamp stand', 'stop clock'],
  method: {
    o: [
      'Dice model: choose the number of dice and the face that counts as "decayed". Record the number of dice at 0 throws.',
      'Throw the dice. The dice that show the chosen face have decayed. Remove them and record the number left.',
      'Keep throwing until only a few dice are left. Read the half-life, in throws, from the graph of number remaining against number of throws.',
      'Collect all the dice and do a second run. Compare the two curves.',
      'Real source: choose "GM tube and protactinium source". With the source in its store, measure the background count for 60 s.',
      'Shake the bottle, stand it in front of the GM tube and start the clock. The counter counts for 10 s and the clock pauses. Record each count.',
      'Carry on for about 5 minutes. The background count rate is subtracted from each reading. Find the half-life from the graph of corrected count rate against time.'
    ],
    a: [
      'Dice model: choose the number of dice and the face that counts as "decayed". Record the number of dice at 0 throws.',
      'Throw the dice. The dice that show the chosen face have decayed. Remove them and record the number left.',
      'Keep throwing until only a few dice are left. Read the half-life from the decay curve, then find λ from the gradient of ln N against the number of throws.',
      'Collect all the dice and do a second run. Compare the two curves and the two values of λ.',
      'Real source: choose "GM tube and protactinium source". With the source in its store, measure the background count for 60 s.',
      'Shake the bottle, stand it in front of the GM tube and start the clock. The counter counts for 10 s and the clock pauses. Record each count.',
      'Carry on for about 5 minutes. Plot ln C against t, where C is the corrected count rate. Find λ from the gradient and the half-life from ln 2 ÷ λ.'
    ]
  },
  safety: [
    'The protactinium generator is a sealed source. Never open the bottle. Keep it in its tray in case it leaks and handle it for as short a time as possible.',
    'Keep the source in its store, far from the GM tube, while you measure the background count.',
    'Subtract the background count rate from every reading.',
    'Remove every decayed die before the next throw. A nucleus that has decayed cannot decay again.',
    'Use a large number of dice. Random scatter is a smaller fraction of a large number.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var UR = AL ? 's⁻¹' : 'counts per s';
    var HALF = 70, LAM = Math.LN2 / HALF, BGT = 60, GATE = 10, TEND = 360, NMIN = 8, CMIN = 1;
    var TR = { x: 14, y: 40, w: 426, h: 344 };
    var mode = 'dice', busy = false, nRows = 0, stash = {}, SKEY = 'ev_lab_modes_v1', skey = 'phys-halflife:' + b.level;
    var run = null;                                                   /* the dice run in the tray */
    var gm = { phase: 'idle', bgTrue: b.rand(0.32, 0.48), bg: null, bgN: 0, counts: 0, mark: 0, shake: 0, run: null };

    /* ---------- small helpers ---------- */
    function pois(m) { if (!(m > 0)) return 0; var lim = Math.exp(-m), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > lim); return k - 1; }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
    function isDec(face, f) { return f === 3 ? face <= 2 : face === 6; }
    function faceName(f) { return f === 3 ? 'a 1 or a 2' : 'a six'; }
    function safeFace(f) { return f === 3 ? 3 + Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 5); }
    function theory(f) { return Math.LN2 / Math.log(f / (f - 1)); }
    function nextRn() { var n = 0; b.rows().forEach(function (r) { if (+r.rn > n) n = +r.rn; }); return n + 1; }
    function muted(s) { return '<span class="muted">' + s + '</span>'; }
    function pct(v, ref) { var d = (v - ref) / ref * 100; return Math.abs(d) < 0.5 ? 'the same to the nearest 1%' : Math.abs(d).toFixed(0) + '% ' + (d > 0 ? 'above' : 'below'); }
    /* where a curve drawn through the points crosses a level (the mean of the first and last crossing, if it wobbles) */
    function cross(pts, lv) {
      var xs = [], i, p, q;
      for (i = 1; i < pts.length; i++) { p = pts[i - 1]; q = pts[i]; if ((p.y - lv) * (q.y - lv) <= 0 && p.y !== q.y) xs.push(p.x + (p.y - lv) / (p.y - q.y) * (q.x - p.x)); }
      return xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : NaN;
    }
    /* best-fit exponential through count-rate points, weighted by the counting statistics */
    function wfit(pts) {
      var sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
      pts.forEach(function (p) { if (!(p.y > 0.3)) return; var w = p.y * p.y * 100 / Math.max(1, p.c), ly = Math.log(p.y); n++; sw += w; sx += w * p.x; sy += w * ly; sxx += w * p.x * p.x; sxy += w * p.x * ly; });
      var d = sw * sxx - sx * sx, m; if (n < 4 || !(d > 0)) return null;
      m = (sw * sxy - sx * sy) / d; return m < 0 ? { lam: -m } : null;
    }

    /* ---------- controls ---------- */
    var cMode = b.control({ id: 'mode', label: 'Experiment', type: 'select', value: 'dice', options: [['dice', 'Dice model of decay'], ['gm', 'GM tube and protactinium source']], onChange: function (v) { setMode(v); } });
    var cN = b.control({ id: 'dice', label: 'Number of dice', type: 'select', value: 100, options: [[100, '100 dice'], [200, '200 dice']], onChange: retray });
    var cF = b.control({ id: 'rule', label: 'A die decays when it shows', type: 'select', value: 6, options: [[6, 'a six (1 chance in 6)'], [3, 'a 1 or a 2 (1 chance in 3)']], onChange: retray });
    var cE = b.control({ id: 'every', label: 'Start a 10 s count every', type: 'select', value: 20, options: [[10, '10 s (one count after another)'], [20, '20 s'], [30, '30 s']] });
    var reads = null;
    function retray() { if (run && run.phase === 'start' && !run.zero) mkRun(run.rn, cN(), cF(), 0, cN()); }

    /* ---------- the dice ---------- */
    function grid(n0) { return n0 > 100 ? { cols: 20, rows: 10, s: 16 } : { cols: 10, rows: 10, s: 24 }; }
    function scatter(neat) {
      var G = grid(run.n0), cw = (TR.w - 16) / G.cols, ch = (TR.h - 16) / G.rows, ids = [], i;
      for (i = 0; i < G.cols * G.rows; i++) ids.push(i);
      if (!neat) shuffle(ids);
      run.dice.forEach(function (d, k) {
        var c = ids[k];
        d.x = TR.x + 8 + (c % G.cols + 0.5) * cw + (neat ? 0 : b.rand(-1, 1) * (cw - G.s - 2) / 2);
        d.y = TR.y + 8 + (Math.floor(c / G.cols) + 0.5) * ch + (neat ? 0 : b.rand(-1, 1) * (ch - G.s - 2) / 2);
        d.rot = neat ? 0 : b.rand(-0.35, 0.35);
      });
    }
    /* k is the number of throws already made and left the number of dice still in the tray (both are not 0 when a run is restored) */
    function mkRun(rn, n0, f, k, left) {
      run = { rn: rn, n0: n0, f: f, k: k, phase: k ? (left ? 'ready' : 'empty') : 'start', zero: k > 0, dice: [], last: 0, shake: 0, fade: 0, told: false, label: 'Run ' + rn + ': ' + n0 + ' dice, ' + (f === 3 ? '1 or 2' : 'six') };
      for (var i = 0; i < left; i++) run.dice.push({ face: safeFace(f), dec: false, out: false });
      scatter(k === 0);
    }
    function addDice(n, N) { b.record({ mode: 'dice', run: run.label, rn: run.rn, n0: run.n0, f: run.f, n: n, N: N }); }
    function throwDice() {
      if (mode !== 'dice' || (run.phase !== 'start' && run.phase !== 'ready')) return;
      var R = run, before; R.dice = R.dice.filter(function (d) { return !d.out; }); before = R.dice.length;
      R.phase = 'shaking'; ui(); b.note('');
      b.tween(650, function (k) { R.shake = 1 - k; }, function () {
        var n = 0; R.shake = 0; R.k++;
        R.dice.forEach(function (d) { d.face = 1 + Math.floor(Math.random() * 6); d.dec = isDec(d.face, R.f); if (d.dec) n++; });
        R.last = n; R.phase = 'thrown';
        if (run !== R) return;
        scatter(false);
        if (mode !== 'dice') return;
        ui();
        b.note('Throw ' + R.k + ': ' + (n ? n + ' of the ' + before + ' dice show ' + faceName(R.f) + ', so ' + (n === 1 ? 'it has' : 'they have') + ' decayed. Remove ' + (n === 1 ? 'it' : 'them') + ' and record the number left.' : 'none of the ' + before + ' dice shows ' + faceName(R.f) + '. This can happen, because decay is random. Record the number left: it has not changed.') +
          (R.zero ? '' : ' You did not record the number at 0 throws, so remember that this curve starts at ' + R.n0 + ' dice.'), R.zero ? '' : 'gold');
      });
    }
    function recDice() {
      var R = run, left = 0;
      if (R.phase === 'start') {
        if (R.zero) return;
        R.zero = true; addDice(0, R.n0);
        b.note('Recorded: ' + R.n0 + ' dice at 0 throws. Now throw the dice.');
      } else if (R.phase === 'thrown') {
        R.dice.forEach(function (d) { if (d.dec) d.out = true; else left++; });
        R.phase = left ? 'ready' : 'empty'; R.fade = 1;
        b.tween(450, function (k) { R.fade = 1 - k; }, function () { R.dice = R.dice.filter(function (d) { return !d.out; }); R.fade = 0; });
        addDice(R.k, left);
        if (!left) b.note('All the dice have decayed, so this run is over. Collect the dice and do another run to compare the curves.', 'ok');
        else if (left <= R.n0 / 4 && !R.told) { R.told = true; b.note('Fewer than a quarter of the dice are left, so two half-lives can be read from your curve. Throw a few more times, or collect the dice and do a second run to compare.', 'ok'); }
        else b.note('Throw ' + R.k + ' recorded: ' + left + ' dice left. Throw again.');
      }
      ui();
    }
    function newDice() {
      var rn = run.rn, used = b.rows().some(function (r) { return +r.rn === rn; });
      if (!used && run.phase === 'start') { b.note('This run has not started yet. Record the number at 0 throws, then throw the dice.'); return; }
      mkRun(nextRn(), cN(), cF(), 0, cN()); ui();
      b.note('All the dice are back in the tray for Run ' + run.rn + '. You can change the number of dice or the face that decays. Record the number at 0 throws, then throw.');
    }
    /* carry on from the readings already in the table (after re-opening the lab) */
    function restoreDice() {
      var last = null;
      b.rows().forEach(function (r) { if (r.mode === 'dice' && isFinite(+r.N) && (!last || +r.rn > +last.rn || (+r.rn === +last.rn && +r.n >= +last.n))) last = r; });
      if (!last) { mkRun(1, cN(), cF(), 0, cN()); return false; }
      cN.set(+last.n0 > 100 ? 200 : 100); cF.set(+last.f === 3 ? 3 : 6);
      mkRun(+last.rn, cN(), cF(), +last.n, Math.max(0, Math.min(cN(), Math.round(+last.N))));
      return true;
    }

    /* ---------- the GM tube and counter ---------- */
    var T = b.timer({ label: 'Lab clock', speed: 5, onTick: function (t, dt) {
      if (mode !== 'gm') return;
      var a = t - dt, lo, hi;
      if (gm.phase === 'bg') {
        hi = Math.min(t, BGT); if (hi > a) gm.counts += pois(gm.bgTrue * (hi - a));
        if (t >= BGT) {
          T.pause(); gm.bg = gm.counts / BGT; gm.bgN = gm.counts; gm.phase = 'idle'; ui();
          b.note('Background: ' + gm.bgN + ' counts in ' + BGT + ' s, so the background count rate is ' + gm.bgN + ' ÷ ' + BGT + ' = ' + gm.bg.toFixed(2) + ' ' + UR + '. It will be subtracted from every reading. Now shake the bottle and start the clock.', 'ok');
        }
        return;
      }
      if (gm.phase === 'gap' && t >= gm.mark) { gm.phase = 'count'; gm.counts = 0; }
      if (gm.phase === 'count') {
        lo = Math.max(a, gm.mark); hi = Math.min(t, gm.mark + GATE);
        if (hi > lo) gm.counts += pois((gm.run.A0 * Math.exp(-LAM * (lo + hi) / 2) + gm.bgTrue) * (hi - lo));
        if (t >= gm.mark + GATE) { T.pause(); gm.phase = 'read'; ui(); }
      }
    } });
    function stopGM() { T.pause(); T.reset(); gm.phase = 'idle'; gm.run = null; gm.counts = 0; gm.mark = 0; }
    function measureBg() {
      if (gm.phase !== 'idle') return;
      T.reset(); gm.counts = 0; gm.phase = 'bg'; ui();
      b.note('Counting the background radiation for ' + BGT + ' s. The source is in its store, far from the GM tube.');
      T.start();
    }
    function startGM() {
      if (gm.phase !== 'idle') return;
      var rn = nextRn(), ok = gm.bg != null, R;
      R = gm.run = { rn: rn, A0: b.rand(40, 50), bg: ok ? gm.bg : 0, bgOK: ok, every: cE(), told: false, label: 'Run ' + rn + (ok ? ': background ' + gm.bg.toFixed(2) + ' ' + UR : ': background not measured') };
      T.reset(); gm.counts = 0; gm.mark = 0; gm.shake = 0; gm.phase = 'shake'; ui();
      if (ok) b.note('Run ' + rn + ' has started. The counter counts for 10 s, then the clock pauses. Record each count. The background count rate of ' + gm.bg.toFixed(2) + ' ' + UR + ' is subtracted in the corrected column.');
      else b.note('You did not measure the background count first, so the readings of this run cannot be corrected. Every count rate will be a little too high and the half-life will come out too long. Put the source away and measure the background.', 'bad');
      b.tween(900, function (k) { gm.shake = k; }, function () { if (gm.run !== R || gm.phase !== 'shake') return; gm.phase = 'count'; ui(); T.start(); });
    }
    function recGM() {
      if (gm.phase !== 'read') return;
      var R = gm.run, c = gm.counts / GATE - R.bg;
      b.record({ mode: 'gm', run: R.label, rn: R.rn, t: gm.mark, count: gm.counts, bg: R.bg, bgOK: R.bgOK ? 1 : 0 });
      if (gm.mark + R.every > TEND) {
        gm.phase = 'done';
        b.note('This run has lasted ' + (gm.mark + GATE) + ' s, which is more than five half-lives. Put the source away. Then repeat the run to see how much the readings change.', 'ok');
      } else {
        gm.mark += R.every;
        if (R.every === GATE) { gm.phase = 'count'; gm.counts = 0; } else gm.phase = 'gap';
        if (c < 2.5 && !R.told && R.bgOK) { R.told = true; b.note('The corrected count rate is now only a few counts per second, close to the background. You have enough readings to find the half-life. Carry on, or put the source away and repeat the run.', 'ok'); }
        T.start();
      }
      ui();
    }
    function newGM() {
      if (gm.phase === 'count' || gm.phase === 'read' || gm.phase === 'gap' || gm.phase === 'done') {
        stopGM(); ui();
        b.note('The source is back in its store. ' + (gm.bg == null ? 'Measure the background count before the next run.' : 'Shake the bottle and start the clock for the next run. The curve will not be exactly the same.'));
      }
    }

    /* ---------- the stage ---------- */
    function die(g, x, y, s, face, rot, hot, alpha) {
      var q = s * 0.27, r = Math.max(1.2, s * 0.095), P = [], i;
      if (face % 2) P.push([0, 0]);
      if (face > 1) P.push([-1, -1], [1, 1]);
      if (face > 3) P.push([1, -1], [-1, 1]);
      if (face === 6) P.push([-1, 0], [1, 0]);
      g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha == null ? 1 : alpha;
      A.rect(g, -s / 2, -s / 2, s, s, hot ? C.bad : '#e9e6dc', hot ? '#ffffff' : 'rgba(0,0,0,.45)', s * 0.18);
      g.fillStyle = '#0b0e12';
      for (i = 0; i < P.length; i++) { g.beginPath(); g.arc(P[i][0] * q, P[i][1] * q, r, 0, 6.2832); g.fill(); }
      g.restore();
    }
    function drawDice(g) {
      var R = run, G = grid(R.n0), inTray = 0;
      A.rect(g, TR.x - 6, TR.y - 6, TR.w + 12, TR.h + 12, 'rgba(138,106,69,.4)', C.wood, 10);
      A.rect(g, TR.x, TR.y, TR.w, TR.h, '#10161d', 'rgba(255,255,255,.08)', 6);
      A.label(g, R.phase === 'start' ? 'tray of dice (not thrown yet)' : 'tray of dice', TR.x - 4, 20, { size: 11 });
      R.dice.forEach(function (d) {
        if (d.out) { die(g, d.x + (1 - R.fade) * 26, d.y, G.s, d.face, d.rot, true, R.fade); return; }
        inTray++;
        if (R.shake > 0) die(g, d.x + b.rand(-7, 7) * R.shake, d.y + b.rand(-7, 7) * R.shake, G.s, 1 + Math.floor(Math.random() * 6), b.rand(-0.7, 0.7), false);
        else die(g, d.x, d.y, G.s, d.face, d.rot, R.phase === 'thrown' && d.dec);
      });
      if (R.phase === 'empty') A.label(g, 'All the dice have decayed.', TR.x + TR.w / 2, TR.y + TR.h / 2, { align: 'center' });
      A.label(g, 'Run ' + R.rn, 456, 24, { color: C.ink, bold: true, size: 14 });
      A.meter(g, 456, 44, { label: 'THROWS SO FAR', value: R.k, w: 170 });
      A.meter(g, 456, 98, { label: 'DICE IN THE TRAY', value: inTray, w: 170 });
      A.meter(g, 456, 152, { label: 'DECAYED ON THIS THROW', value: R.phase === 'thrown' ? R.last : '–', w: 170, color: C.bad });
      A.meter(g, 456, 206, { label: 'REMOVED SO FAR', value: R.n0 - inTray, w: 170, color: C.dim });
      A.label(g, 'A die has decayed\nwhen it shows:', 456, 280, { size: 11 });
      if (R.f === 3) { die(g, 572, 286, 24, 1, 0, true); die(g, 606, 286, 24, 2, 0, true); A.label(g, 'or', 589, 286, { align: 'center', size: 10 }); }
      else die(g, 580, 286, 24, 6, 0, true);
      A.label(g, 'Chance on each throw: 1 in ' + R.f, 456, 322, { size: 11 });
      A.label(g, 'Decayed dice are shown\nin red, then removed.', 456, 348, { size: 11 });
    }
    function bottle(g, x, y, w, h, mixed, glow) {
      var top = y + 34, mid = y + 34 + (h - 38) / 2;
      if (mixed) A.rect(g, x + 2, top, w - 4, h - 36, 'rgba(190,220,120,.36)');
      else { A.rect(g, x + 2, top, w - 4, mid - top, 'rgba(94,227,154,' + (0.12 + 0.5 * glow).toFixed(3) + ')'); A.rect(g, x + 2, mid, w - 4, y + h - 2 - mid, 'rgba(235,215,90,.36)'); }
      g.save(); g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath();
      g.moveTo(x + w / 2 - 9, y + 10); g.lineTo(x + w / 2 - 9, y + 18); g.quadraticCurveTo(x, y + 20, x, y + 32); g.lineTo(x, y + h - 5); g.quadraticCurveTo(x, y + h, x + 5, y + h);
      g.lineTo(x + w - 5, y + h); g.quadraticCurveTo(x + w, y + h, x + w, y + h - 5); g.lineTo(x + w, y + 32); g.quadraticCurveTo(x + w, y + 20, x + w / 2 + 9, y + 18); g.lineTo(x + w / 2 + 9, y + 10); g.stroke(); g.restore();
      A.rect(g, x + w / 2 - 12, y, 24, 11, C.metal, null, 3);
    }
    function drawGM(g, t) {
      var ph = gm.phase, R = gm.run, out = ph !== 'idle' && ph !== 'bg', tt = T.t(), act = R && out && ph !== 'shake' ? Math.exp(-LAM * tt) : 0, st, col = C.dim, i;
      A.rect(g, 16, 356, 608, 8, C.wood, null, 2);
      /* counter */
      A.rect(g, 24, 34, 176, 106, '#0d1117', C.rim, 10);
      A.label(g, 'COUNTER', 112, 50, { align: 'center', size: 10 });
      g.save(); g.font = '600 34px "JetBrains Mono", monospace'; g.fillStyle = ph === 'gap' || ph === 'done' ? C.dim : C.teal; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(gm.counts), 112, 86); g.restore();
      if (ph === 'bg') st = 'counting the background';
      else if (ph === 'shake') st = 'shaking the bottle';
      else if (ph === 'count') st = 'counting: ' + gm.mark + ' s to ' + (gm.mark + GATE) + ' s';
      else if (ph === 'read') { st = 'stopped: record this count'; col = C.gold; }
      else if (ph === 'gap') st = 'next count starts at ' + gm.mark + ' s';
      else if (ph === 'done') st = 'run finished';
      else st = gm.bg == null ? 'ready' : 'background: ' + gm.bgN + ' counts in ' + BGT + ' s';
      A.label(g, st, 112, 122, { align: 'center', size: 11, color: col });
      A.meter(g, 24, 152, { label: 'BACKGROUND COUNT RATE', value: gm.bg == null ? 'not measured' : gm.bg.toFixed(2), unit: gm.bg == null ? '' : (AL ? 's⁻¹' : 'per s'), w: 176, color: gm.bg == null ? C.dim : C.teal });
      /* stand, GM tube and lead to the counter */
      A.stand(g, 262, 120, 236, 262, 46);
      g.save(); g.strokeStyle = C.faint; g.lineWidth = 2; g.beginPath(); g.moveTo(302, 256); g.bezierCurveTo(286, 190, 250, 96, 200, 88); g.stroke(); g.restore();
      A.rect(g, 300, 250, 104, 24, C.metal, 'rgba(255,255,255,.3)', 4);
      A.rect(g, 404, 252, 4, 20, 'rgba(200,228,255,.75)');
      A.label(g, 'GM tube', 350, 262, { align: 'center', size: 11, color: '#0b0e12', bold: true });
      A.leader(g, 'thin window', 398, 222, 406, 250, { size: 11 });
      A.label(g, 'clamp stand', 262, 108, { align: 'center', size: 11 });
      /* tray, store and the generator */
      A.line(g, [[410, 338], [416, 354], [504, 354], [510, 338]], C.metal, 2);
      A.label(g, 'tray', 460, 372, { align: 'center', size: 11 });
      A.rect(g, 548, 250, 76, 106, '#151b23', C.metal, 4);
      A.label(g, 'store, far from\nthe GM tube', 586, 222, { align: 'center', size: 11 });
      if (!out) {
        bottle(g, 566, 266, 40, 84, true, 0);
        A.label(g, 'no source\nnear the tube', 460, 290, { align: 'center', size: 11, color: C.faint });
      } else if (ph === 'shake') {
        g.save(); g.translate(460 + 60 * (1 - gm.shake), 250 - 70 * Math.sin(Math.PI * gm.shake)); g.rotate(0.5 * Math.sin(gm.shake * 22));
        bottle(g, -30, -72, 60, 144, true, 0); g.restore();
      } else {
        bottle(g, 430, 206, 60, 144, false, act);
        g.save(); g.fillStyle = C.teal;
        for (i = 0; i < Math.round(act * 7) && T.running(); i++) { var k = (t * 1.6 + i * 0.37) % 1; g.beginPath(); g.arc(429 - 20 * k, 246 + (i * 11) % 30, 1.5, 0, 6.2832); g.fill(); }
        g.restore();
        A.label(g, 'β', 419, 232, { align: 'center', size: 11, color: C.teal });
        A.leader(g, 'upper layer with\nprotactinium-234m', 506, 250, 489, 262, { size: 11 });
        A.leader(g, 'lower layer:\nuranium solution', 506, 306, 489, 316, { size: 11 });
        A.label(g, 'protactinium generator\n(sealed bottle)', 460, 176, { align: 'center', size: 11 });
      }
      if (R) A.label(g, 'Run ' + R.rn, 616, 24, { align: 'right', color: C.ink, bold: true, size: 14 });
    }
    b.stageSize(640, 400);
    mkRun(1, 100, 6, 0, 100);
    b.draw(function (g, t) { if (mode === 'dice') drawDice(g); else drawGM(g, t); });

    /* ---------- buttons ---------- */
    var bThrow = b.action('Throw the dice', throwDice, { gold: true, id: 'throw' });
    var bBg = b.action('Measure the background count (60 s)', measureBg, { id: 'bg' });
    var bStart = b.action('Shake the bottle and start the clock', startGM, { gold: true, id: 'start' });
    var bRec = b.action('Record', function () { if (mode === 'dice') recDice(); else recGM(); }, { id: 'record' });
    var bNew = b.action('New run', function () { if (mode === 'dice') newDice(); else newGM(); }, { id: 'new' });
    reads = cMode.el.closest ? cMode.el.closest('.lbBox').querySelector('.lbReads') : null;
    function ui() {
      var d = mode === 'dice', fresh, ph = gm.phase;
      cN.el.parentNode.hidden = !d; cF.el.parentNode.hidden = !d; cE.el.parentNode.hidden = d; if (reads) reads.hidden = d;
      bThrow.hidden = !d; bBg.hidden = d; bStart.hidden = d;
      if (d) {
        fresh = run.phase === 'start' && !run.zero; cN.disable(!fresh); cF.disable(!fresh);
        bThrow.disabled = !(run.phase === 'start' || run.phase === 'ready');
        bRec.disabled = !(fresh || run.phase === 'thrown');
        bRec.textContent = run.phase === 'start' ? 'Record the number at 0 throws' : 'Remove the decayed dice and record';
        bNew.textContent = 'Collect all the dice: new run'; bNew.disabled = run.phase === 'shaking';
      } else {
        cE.disable(ph !== 'idle'); bBg.disabled = ph !== 'idle'; bStart.disabled = ph !== 'idle'; bRec.disabled = ph !== 'read';
        bBg.textContent = gm.bg == null ? 'Measure the background count (60 s)' : 'Measure the background again (60 s)';
        bRec.textContent = 'Record the count'; bNew.textContent = 'Put the source away: new run'; bNew.disabled = ph === 'idle' || ph === 'bg' || ph === 'shake';
      }
    }

    /* ---------- table and graphs: one set for each mode ---------- */
    var DICE = [
      { id: 'run', head: 'Run', text: true }, { id: 'n', head: 'Number of throws n', dp: 0 }, { id: 'N', head: 'Number of dice remaining N', dp: 0 }
    ], GMC = [
      { id: 'run', head: 'Run', text: true }, { id: 't', head: 'Time at start of count t / s', dp: 0 }, { id: 'count', head: 'Count in 10 s', dp: 0 },
      { id: 'R', head: 'Count rate / ' + UR, dp: 1, calc: function (r) { return r.count / GATE; } },
      { id: 'C', head: 'Corrected count rate C / ' + UR, dp: 2, calc: function (r) { return r.count / GATE - (parseFloat(r.bg) || 0); } }
    ];
    if (AL) {
      DICE.push({ id: 'lnN', head: 'ln N', dp: 2, calc: function (r) { return r.N > 0 ? Math.log(r.N) : NaN; } });
      GMC.push({ id: 'lnC', head: 'ln (C / s⁻¹)', dp: 2, calc: function (r) { return r.C > 0 ? Math.log(r.C) : NaN; } });
    }
    var EMPTY = { dice: 'No readings yet. Record the number of dice at 0 throws, then throw the dice.', gm: 'No readings yet. Measure the background count, then shake the bottle and start the clock.' };
    var G1 = {
      dice: { title: 'Graph of number of dice remaining against number of throws', x: 'n', y: 'N', xLabel: 'number of throws n', yLabel: 'number of dice remaining N', fit: 'smooth', series: 'run' },
      gm: { title: 'Graph of corrected count rate against time', x: 't', y: 'C', xLabel: 'time t / s', yLabel: 'corrected count rate C / ' + UR, fit: 'smooth', series: 'run' }
    }, G2 = {
      dice: { title: 'Graph of ln N against number of throws', x: 'n', y: 'lnN', xLabel: 'number of throws n', yLabel: 'ln N', fit: 'linear', series: 'run', zeroY: false, filter: function (r) { return r.N >= NMIN; } },
      gm: { title: 'Graph of ln C against time', x: 't', y: 'lnC', xLabel: 'time t / s', yLabel: 'ln (C / s⁻¹)', fit: 'linear', series: 'run', zeroY: false, filter: function (r) { return r.C > CMIN; } }
    };
    var cols = DICE.slice(), tOpts = { columns: cols, empty: EMPTY.dice }, graphs = [];
    function addGraph(set) {
      var o = {}, k, cv; for (k in set.dice) o[k] = set.dice[k];
      b.graph(o); cv = document.querySelectorAll('.lbGraph'); graphs.push({ o: o, set: set, cv: cv[cv.length - 1] });
    }
    /* show the table and graphs of mode m, holding the given rows */
    function show(m, rows) {
      mode = m; cols.length = 0; Array.prototype.push.apply(cols, m === 'dice' ? DICE : GMC); tOpts.empty = EMPTY[m];
      graphs.forEach(function (G) {
        var n = G.set[m], k, h; for (k in n) G.o[k] = n[k];
        if (G.cv) { G.cv.setAttribute('aria-label', n.title); h = G.cv.parentNode.querySelector('h3 span'); if (h) h.textContent = n.title; }
      });
      busy = true; b.clear(); rows.forEach(function (r) { b.record(r); }); busy = false; nRows = rows.length;
    }
    function saveStash() { try { var s = JSON.parse(localStorage.getItem(SKEY) || '{}'); s[skey] = stash; localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {} }
    function setMode(m) {
      if (m === mode) return;
      var cur = b.rows(), back;
      if (cur.length) stash[mode] = cur; else delete stash[mode];
      if (mode === 'gm') stopGM();
      back = stash[m] || []; delete stash[m];
      show(m, back); saveStash();
      if (m === 'dice') { if (!run || run.phase === 'shaking') restoreDice(); b.note(back.length ? 'Your dice readings are back in the table.' : ''); }
      else b.note('Start with the source in its store. Measure the background count, then shake the bottle and start the clock.' + (back.length ? ' Your earlier readings are in the table.' : ''));
      ui();
    }

    b.table(tOpts);
    addGraph(G1); if (AL) addGraph(G2);
    try { stash = JSON.parse(localStorage.getItem(SKEY) || '{}')[skey] || {}; } catch (e) { stash = {}; }
    (function () {
      var have = b.rows();
      if (have.length && have[0].mode === 'gm') {
        delete stash.gm; cMode.set('gm'); show('gm', have);
        b.note('Your earlier readings are in the table. Measure the background count again before a new run.');
      } else {
        delete stash.dice; nRows = have.length;
        if (restoreDice()) b.note('Your earlier readings are in the table. Run ' + run.rn + (run.dice.length ? ' carries on after throw ' + run.k + ' with ' + run.dice.length + ' dice in the tray.' : ' has finished: collect the dice for a new run.'));
      }
    })();
    ui();

    b.onChange = function (rs) {
      if (busy) return;
      if (!rs.length && nRows) {
        if (mode === 'dice') mkRun(1, cN(), cF(), 0, cN()); else stopGM();
        ui(); b.note('The table is empty. Start a new run.');
      }
      nRows = rs.length;
    };
    b.onReset(function () {
      stash = {}; saveStash(); nRows = 0;
      stopGM(); gm.bg = null; gm.bgN = 0; gm.bgTrue = b.rand(0.32, 0.48);
      mkRun(1, cN(), cF(), 0, cN()); ui(); b.note('');
    });

    /* ---------- analysis ---------- */
    function runsOf(rows) {
      var by = {}, list = [], dice = mode === 'dice';
      rows.forEach(function (r) {
        if (r.mode !== mode) return;
        var x = parseFloat(dice ? r.n : r.t), y = parseFloat(dice ? r.N : r.C), R = by[r.rn];
        if (!isFinite(x) || !isFinite(y)) return;
        if (!R) { R = by[r.rn] = { rn: +r.rn, n0: +r.n0, f: +r.f === 3 ? 3 : 6, bg: parseFloat(r.bg) || 0, bgOK: !!+r.bgOK, pts: [] }; list.push(R); }
        R.pts.push({ x: x, y: y, c: +r.count });
      });
      list.forEach(function (R) { R.pts.sort(function (p, q) { return p.x - q.x; }); });
      return list;
    }
    function lnFit(pts, min) {
      var p = pts.filter(function (q) { return q.y >= min && q.y > 0; }).map(function (q) { return { x: q.x, y: Math.log(q.y) }; }), kinds = {};
      p.forEach(function (q) { kinds[q.x] = 1; });
      return Object.keys(kinds).length >= 3 ? b.linfit(p) : null;
    }
    function compare(Rs, unit, dp) {
      var done = Rs.filter(function (R) { return R.hl > 0; }), sum = 0;
      if (done.length < 2) return done.length === 1 && Rs.length === 1 ? '<br><br>Now do a second run. It will not give exactly the same curve, because decay is random.' : '';
      done.forEach(function (R) { sum += R.hl; });
      return '<br><br><b>Comparing runs.</b> Your runs gave half-lives of ' + done.map(function (R) { return R.hl.toFixed(dp); }).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' ' + unit + '. The curves are not identical because decay is random: the chance of decay is fixed, but which ' + (mode === 'dice' ? 'dice' : 'nuclei') + ' decay, and when, cannot be predicted.' +
        (mode === 'gm' || done.every(function (R) { return R.f === done[0].f; }) ? ' The mean of your runs, <b>' + (sum / done.length).toFixed(dp) + ' ' + unit + '</b>, is more reliable than any single run.' : '');
    }
    function diceResult(rows) {
      var Rs = runsOf(rows), h = [], seen = {}, th = [], ln = [];
      if (!Rs.length) return muted('Record the number of dice at 0 throws, then throw the dice and record the number left after each throw. The half-life read from your curve appears here.');
      Rs.forEach(function (R) {
        var pts = R.pts.slice(), half = R.n0 / 2, qu = R.n0 / 4, t1, t2, s, F;
        if (!pts.length || pts[0].x > 0) pts.unshift({ x: 0, y: R.n0 });
        t1 = cross(pts, half); t2 = cross(pts, qu);
        s = '<b>Run ' + R.rn + '</b> (' + R.n0 + ' dice, a die decays on ' + faceName(R.f) + '): ';
        if (!isFinite(t1)) s += 'more than half of the dice are still in the tray. Keep throwing.';
        else if (!isFinite(t2)) s += 'the number falls from ' + R.n0 + ' to ' + half + ' in <b>' + t1.toFixed(1) + ' throws</b>. Keep throwing until fewer than ' + qu + ' dice are left, so that a second half-life can be read from the curve.';
        else {
          R.hl = t2 / 2;
          s += 'the number falls from ' + R.n0 + ' to ' + half + ' in <b>' + t1.toFixed(1) + ' throws</b>, and from ' + half + ' to ' + qu + ' in a further <b>' + (t2 - t1).toFixed(1) + ' throws</b>. Mean half-life = <b>' + R.hl.toFixed(1) + ' throws</b>, which is ' + pct(R.hl, theory(R.f)) + ' the expected ' + theory(R.f).toFixed(1) + ' throws.';
        }
        h.push(s);
        if (!seen[R.f]) {
          seen[R.f] = 1;
          th.push(R.f === 3
            ? (AL ? 'For a 1 or a 2, N = N₀(2/3)ⁿ, so the half-life is ln 2 ÷ ln(3/2) = 1.71 throws.' : 'For a 1 or a 2, two dice in every three survive each throw, so after n throws the fraction left is (2/3)ⁿ. This equals ½ when n = ln 2 ÷ ln(3/2) = 1.7, so the expected half-life is 1.7 throws.')
            : (AL ? 'For a six, N = N₀(5/6)ⁿ, so the half-life is ln 2 ÷ ln(6/5) = 3.80 throws.' : 'For a six, five dice in every six survive each throw, so after n throws the fraction left is (5/6)ⁿ. This equals ½ when n = ln 2 ÷ ln(6/5) = 3.8, so the expected half-life is 3.8 throws.'));
        }
        if (AL) {
          F = lnFit(R.pts, NMIN);
          if (F && F.m < 0) ln.push('Run ' + R.rn + ': gradient of ln N against n = ' + F.m.toFixed(3) + ', so λ = <b>' + (-F.m).toFixed(3) + ' per throw</b> and half-life = ln 2 ÷ λ = <b>' + (Math.LN2 / -F.m).toFixed(2) + ' throws</b> (expected λ = ln(' + (R.f === 3 ? '3/2' : '6/5') + ') = ' + Math.log(R.f / (R.f - 1)).toFixed(3) + ' per throw).');
        }
      });
      var out = h.join('<br>');
      if (Rs.some(function (R) { return R.hl > 0; })) out += '<br><br><b>What the curve shows.</b> The two half-lives of a run should be about equal, because the half-life does not depend on how many dice are left. They are not exactly equal because of random scatter, which matters more as the number of dice gets small. ' + th.join(' ');
      out += compare(Rs, 'throws', 1);
      if (AL) out += '<br><br><b>Decay constant.</b> ' + (ln.length ? ln.join('<br>') + '<br>Points with fewer than ' + NMIN + ' dice are left off the ln N graph, because the random scatter is then too large a fraction of N. The chance that a die decays in one throw (1/6 = 0.167 for a six) is a little less than λ. The two are equal only when the chance of decay in each time interval is very small; one throw removes a large fraction of the dice.' : 'Record at least three throws with ' + NMIN + ' or more dice left. The gradient of ln N against n then gives λ.');
      return out;
    }
    function gmResult(rows) {
      var Rs = runsOf(rows), h = [], ln = [];
      if (!Rs.length) return muted('Measure the background count, then start a run and record the count each time the clock pauses. The half-life from your curve appears here.');
      Rs.forEach(function (R) {
        var p = R.pts, s = '<b>Run ' + R.rn + '</b> (' + (R.bgOK ? 'background of ' + R.bg.toFixed(2) + ' ' + UR + ' subtracted' : 'not corrected for background') + '): ', c0, t1, t2, F, G;
        if (p.length < 4) { h.push(s + 'record at least four counts to see the shape of the curve.'); return; }
        c0 = p[0].y; t1 = cross(p, c0 / 2) - p[0].x; t2 = cross(p, c0 / 4) - p[0].x; F = wfit(p);
        s += 'your first corrected count rate is ' + c0.toFixed(1) + ' ' + UR + '. ';
        if (!isFinite(t1)) s += 'It has not yet fallen to half of this. Keep recording.';
        else if (!isFinite(t2)) s += 'On your curve it falls to half of this (' + (c0 / 2).toFixed(1) + ') after about <b>' + t1.toFixed(0) + ' s</b>. Keep recording until it has fallen to a quarter (' + (c0 / 4).toFixed(1) + ').';
        else {
          R.hl = t2 / 2;
          s += 'On your curve it falls to half of this (' + (c0 / 2).toFixed(1) + ') after about ' + t1.toFixed(0) + ' s and to a quarter (' + (c0 / 4).toFixed(1) + ') after about ' + t2.toFixed(0) + ' s. So it halved in <b>' + t1.toFixed(0) + ' s</b> and halved again in <b>' + (t2 - t1).toFixed(0) + ' s</b>: mean ' + R.hl.toFixed(0) + ' s.';
          if (F) { R.hl = Math.LN2 / F.lam; s += ' The points scatter because decay is random, so a smooth best-fit curve through all of them gives a better value: it halves every <b>' + R.hl.toFixed(0) + ' s</b>.'; }
          s += ' The accepted half-life of protactinium-234m is about ' + HALF + ' s. Your value is ' + pct(R.hl, HALF) + ' this.';
        }
        if (!R.bgOK) s += ' <b>The background was not subtracted in this run.</b> Every count rate is a little too high, the curve does not fall towards zero and the half-life found is too long.';
        h.push(s);
        if (AL) {
          G = lnFit(p, CMIN + 1e-9);
          if (G && G.m < 0) ln.push('Run ' + R.rn + ': gradient of ln C against t = −' + b.sig(-G.m, 3) + ' s⁻¹, so λ = <b>' + (-G.m * 1000).toFixed(2) + ' × 10⁻³ s⁻¹</b> and t½ = ln 2 ÷ λ = <b>' + (Math.LN2 / -G.m).toFixed(0) + ' s</b>.');
        }
      });
      var out = h.join('<br>') + compare(Rs, 's', 0);
      if (AL) out += '<br><br><b>Decay constant.</b> ' + (ln.length ? ln.join('<br>') + '<br>For a half-life of ' + HALF + ' s, λ = ln 2 ÷ ' + HALF + ' = ' + (LAM * 1000).toFixed(2) + ' × 10⁻³ s⁻¹. Points with C below ' + CMIN + ' s⁻¹ are left off the ln C graph: there the random scatter and the background are as large as the reading. A count of N has a random uncertainty of about √N, so the late points scatter most on the ln graph.' : 'Record at least three counts. The gradient of ln C against t then gives −λ.');
      return out;
    }
    b.conclusion(function (rows) { return mode === 'dice' ? diceResult(rows) : gmResult(rows); });

    /* touch the tray to throw the dice */
    b.hotspot({ rect: function () { return mode === 'dice' ? { x: 12, y: 38, w: 424, h: 348 } : null; }, tip: 'Touch the tray to throw the dice', onTap: function () { if (!bThrow.disabled) bThrow.click(); } });
    b.work({ intro: 'Use your latest run and its graph of ln N (or ln C) against the number of throws (or the time). Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'lam', q: 'Decay constant λ: the size of the gradient of your ln graph (per throw for the dice, per second for the GM tube)', unit: '', dp: 3, tol: 0.08, need: 'Record four or more points in one run first.', answer: function (rows) { var last = rows[rows.length - 1]; if (!last) return null; var gmRun = last.mode === 'gm', f = b.fit(gmRun ? 't' : 'n', gmRun ? 'lnC' : 'lnN', { filter: function (r) { return r.mode === last.mode && r.rn === last.rn; } }); return f && f.m < 0 ? -f.m : null; }, how: 'N = N₀e^(−λt), so ln N = ln N₀ − λt. The gradient of the ln graph is −λ.' },
      { id: 'half', q: 'Half-life from your decay constant (in throws for the dice, in seconds for the GM tube)', unit: '', dp: 1, tol: 0.08, need: 'Record four or more points in one run first.', answer: function (rows) { var last = rows[rows.length - 1]; if (!last) return null; var gmRun = last.mode === 'gm', f = b.fit(gmRun ? 't' : 'n', gmRun ? 'lnC' : 'lnN', { filter: function (r) { return r.mode === last.mode && r.rn === last.rn; } }); return f && f.m < 0 ? Math.LN2 / -f.m : null; }, how: 't½ = ln 2 ÷ λ = 0.693 ÷ λ.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Radioactive decay is random, so the points scatter about the curve.', ok: 1, why: 'Small numbers show the largest percentage scatter.' },
        { t: 'The background count is a large fraction of the count late in the run.', ok: 1, why: 'The corrected count rate then has a large percentage uncertainty.' },
        { t: 'With few dice or counts left, the last points are unreliable.', ok: 1, why: 'Random fluctuations are a large fraction of a small number.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The dice are not really radioactive.', ok: 0, why: 'The model is used because each die decays by chance, like a nucleus.' },
        { t: 'The GM tube does not detect every decay.', ok: 0, why: 'The count rate is still proportional to the activity.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use more dice, or a source with a higher count rate.', ok: 1, why: 'Random fluctuations are a smaller percentage of a large number.' },
        { t: 'Measure the background for a long time and subtract it.', ok: 1, why: 'The correction is then well known.' },
        { t: 'Repeat the run and take the mean of the results.', ok: 1, why: 'Random scatter is averaged out.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Shake the dice harder.', ok: 0, why: 'How hard they are shaken does not change the chance of decay.' },
        { t: 'Count for a shorter time each time.', ok: 0, why: 'Smaller counts have a larger percentage uncertainty.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'State what is meant by the decay constant λ, and explain why a graph of ln N against t is a straight line.', a: 'λ is the probability per unit time that a nucleus decays. N = N₀e^(−λt). Taking natural logs gives ln N = ln N₀ − λt, which has the form y = c + mx. So the graph is a straight line with gradient −λ and intercept ln N₀.', marks: 3 },
      { q: 'Radioactive decay is random and spontaneous. Explain each term and state the evidence for randomness in this experiment.', a: 'Random: it is impossible to predict which nucleus will decay next or when a particular nucleus will decay; each nucleus has the same probability of decay per unit time. Spontaneous: the decay is not affected by external factors such as temperature, pressure or chemical combination. Evidence: the counts in equal time intervals fluctuate about the smooth curve, and a repeat run does not give the same readings.', marks: 4 },
      { q: 'A student forgets to subtract the background count rate. Describe and explain the effect on the graph of ln (count rate) against t and on the half-life found from it.', a: 'The background adds the same amount to every reading. This matters little at the start but is a large fraction of the small readings at the end. The graph is no longer straight: it becomes less steep at large t. A best-fit line has a smaller gradient, so λ is too small and the half-life is too large.', marks: 3 },
      { q: 'In the dice model a die decays if it shows a six. Show that the half-life is about 3.8 throws, and give two ways in which the model differs from the decay of real nuclei.', a: 'After n throws the fraction left is (5/6)ⁿ. Setting (5/6)ⁿ = ½ gives n = ln 2 ÷ ln(6/5) = 3.8 throws. Differences: dice can decay only at each throw, but nuclei can decay at any instant; a real sample holds a very large number of nuclei, so its curve is smooth, but with 100 dice the random scatter is a large fraction of N, especially when few dice are left.', marks: 4 }
    ] : [
      { q: 'Radioactive decay is described as random and spontaneous. Explain what each word means.', a: 'Random: it is impossible to predict which nucleus will decay next, or when a particular nucleus will decay. Each nucleus has the same chance of decaying in a given time. Spontaneous: the decay is not caused or changed by anything outside the nucleus, such as temperature, pressure or chemical reactions.', marks: 3 },
      { q: 'Why is the background count rate subtracted from each reading?', a: 'The GM tube also detects background radiation, which comes from rocks, radon gas in the air, cosmic rays and other sources. It adds about the same count rate to every reading. Subtracting it leaves the count rate due to the source alone. If it is not subtracted, the count rate never falls to zero and the half-life found is too long.', marks: 2 },
      { q: 'Explain why throwing dice is a good model of radioactive decay, and give one way in which the model is different from real decay.', a: 'Each die has the same fixed chance of decaying on every throw, whatever has happened before, and nobody can predict which dice will decay. So the number left falls to half in equal numbers of throws, like a half-life. Differences: dice decay only at each throw, but nuclei can decay at any moment; a real sample has a huge number of nuclei, so its decay curve is much smoother than the curve for 100 dice.', marks: 3 },
      { q: 'A source has a corrected count rate of 480 counts per minute. Its half-life is 70 s. Calculate the corrected count rate after 210 s.', a: '210 s is 3 half-lives. The count rate halves three times: 480 → 240 → 120 → 60 counts per minute.', marks: 2 }
    ]);
  }
});
})();
