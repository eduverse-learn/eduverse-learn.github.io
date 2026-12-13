/* EduVerse lab: osmosis in potato tissue. The student cuts, blots and weighs potato cylinders, leaves them in
   sucrose solutions, reweighs them and finds the concentration at which there is no change in mass.
   A Level: the student makes the solutions by dilution, and converts the result to a water potential in kPa. */
(function () {
"use strict";
var L = window.EVLab;
/* approximate solute potential of sucrose solutions at 20 °C: [concentration / mol dm⁻³, solute potential / kPa] */
var PSI = [[0, 0], [0.05, -130], [0.1, -260], [0.15, -410], [0.2, -540], [0.25, -680], [0.3, -860], [0.35, -970], [0.4, -1120], [0.45, -1280], [0.5, -1450],
  [0.55, -1620], [0.6, -1800], [0.65, -1980], [0.7, -2180], [0.75, -2370], [0.8, -2580], [0.85, -2790], [0.9, -3020], [0.95, -3250], [1, -3510]];
function psiOf(c) { for (var i = 1; i < PSI.length; i++) if (c <= PSI[i][0]) return PSI[i - 1][1] + (PSI[i][1] - PSI[i - 1][1]) * (c - PSI[i - 1][0]) / (PSI[i][0] - PSI[i - 1][0]); return PSI[PSI.length - 1][1]; }
L.add({
  id: 'bio-osmosis',
  title: 'Osmosis in potato tissue',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Find how the concentration of a sucrose solution affects the mass of potato cylinders, and find the concentration at which the potato neither gains nor loses mass.', a: 'Use the change in mass of potato cylinders in a range of sucrose solutions to find the water potential of potato tissue.' },
  theory: { o: 'Osmosis is the net movement of water molecules from a region of higher water potential (a dilute solution) to a region of lower water potential (a concentrated solution), through a partially permeable membrane. Percentage change in mass = (final mass − initial mass) ÷ initial mass × 100.', a: 'Water moves by osmosis down a water potential gradient, from a higher (less negative) to a lower (more negative) water potential. For a plant cell, ψ = ψ<sub>s</sub> + ψ<sub>p</sub>. A solution in an open tube has ψ<sub>p</sub> = 0, so its water potential equals its solute potential. Where the tissue shows no change in mass, ψ of the tissue equals ψ of the solution.' },
  apparatus: { o: ['large potato', 'cork borer, scalpel, ruler and white tile', 'six boiling tubes with sucrose solutions of 0.0, 0.2, 0.4, 0.6, 0.8 and 1.0 mol/dm³', 'electronic balance reading to 0.01 g', 'paper towels', 'stop clock'], a: ['large potato', 'cork borer, scalpel, ruler and white tile', '1.0 mol dm⁻³ sucrose solution and distilled water', 'six boiling tubes and two 10 cm³ syringes', 'electronic balance reading to 0.01 g', 'paper towels', 'stop clock'] },
  method: { o: ['Cut a cylinder of potato with the cork borer and trim it to length. Every cylinder must be the same length.', 'Blot the cylinder on a paper towel, put it on the balance and record its initial mass.', 'Put the cylinder in tube A. Do the same for each of the other solutions. For repeats, a tube can hold up to three cylinders.', 'Start the clock and leave the cylinders for at least 30 minutes.', 'Take each cylinder out, blot it dry, weigh it and record its final mass.', 'Plot the percentage change in mass against the concentration and read off the concentration where the line crosses the x-axis.'], a: ['Make 20 cm³ of each sucrose solution in a labelled boiling tube by diluting the 1.0 mol dm⁻³ stock with distilled water. Use a range from 0.0 to 1.0 mol dm⁻³.', 'Cut a cylinder of potato with the cork borer and trim it to length. Every cylinder must be the same length.', 'Blot the cylinder, weigh it and record its initial mass, then put it in a tube. A tube can hold up to three cylinders.', 'Start the clock and leave the cylinders for at least 30 minutes.', 'Take each cylinder out, blot it dry, weigh it and record its final mass.', 'Plot the mean percentage change in mass against the concentration and draw the best-fit line. Read off the concentration that gives no change and use the conversion table to find the water potential of the tissue.'] },
  safety: ['Cut down onto the tile and away from your hand. Cork borers and scalpels are sharp.', 'Blot every cylinder in the same way before each weighing, and do not squeeze it.', 'Cut all the cylinders from the same potato, with no skin left on, and to the same length.', 'Leave every cylinder in its solution for the same time, at the same temperature.'],
  setup: function (b, ctx) {
    var C = b.col, A = b.art, adv = b.level === 'a', U = adv ? 'mol dm⁻³' : 'mol/dm³', LET = 'ABCDEF';
    var C0 = 0.29, TAU = 11, PX = 30, FLESH = '#e6d69c';
    var tubes = [], cur = null, sel = 0, pos = 0, blotK = 0, firstLen = null, busy = false;
    function freshTubes() { tubes = []; for (var i = 0; i < 6; i++) tubes.push(adv ? { vol: 0, c: 0, lab: null, cyl: [] } : { vol: 20, c: i * 0.2, lab: i * 0.2, cyl: [] }); }
    freshTubes();
    /* percentage change in mass at equilibrium, and after a given time in the solution */
    function pctEq(c) { var d = c - C0; return -40 * d / (1 + (d > 0 ? 0.6 : 0.8) * Math.abs(d)); }
    function pctNow(t, cy) { var k = 1 - Math.exp(-Math.max(0, clock.t() - cy.tIn) / 60 / TAU); return (pctEq(t.c) + cy.bio) * k; }
    function clockText() { var s = clock ? clock.t() : 0, m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
    function labText(t) { return t.lab == null ? '' : t.lab.toFixed(adv ? 2 : 1); }

    b.stageSize(640, 400);
    var cTube = b.control({ id: 'tube', label: 'Boiling tube', type: 'select', options: [0, 1, 2, 3, 4, 5].map(function (i) { return [i, 'Tube ' + LET[i]]; }), value: 0, onChange: function (v) { sel = v; sync(); } });
    var cLen = b.control({ id: 'len', label: 'Length to cut each cylinder', type: 'range', min: 3, max: 6, step: 0.5, value: 5, unit: 'cm', dp: 1 });
    var cSrc, cVs, cVw, cLab;
    if (adv) {
      cSrc = b.control({ id: 'src', label: 'Take sucrose solution from', type: 'select', options: [['stock', '1.0 mol dm⁻³ stock']].concat([0, 1, 2, 3, 4, 5].map(function (i) { return [i, 'Tube ' + LET[i]]; })), value: 'stock' });
      cVs = b.control({ id: 'vs', label: 'Volume of sucrose solution', type: 'range', min: 0, max: 20, step: 1, value: 10, unit: 'cm³' });
      cVw = b.control({ id: 'vw', label: 'Volume of distilled water', type: 'range', min: 0, max: 20, step: 1, value: 10, unit: 'cm³' });
      cLab = b.control({ id: 'lab', label: 'Label you write on the tube', type: 'range', min: 0, max: 1, step: 0.05, value: 0.5, unit: 'mol dm⁻³', dp: 2 });
    }

    function cylinder(g, x, y, len, th, bend, col) {
      g.save(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y + 2 * bend, x + len, y); g.lineTo(x + len, y + th); g.quadraticCurveTo(x + len / 2, y + th + 2 * bend, x, y + th); g.closePath();
      g.fillStyle = col || FLESH; g.fill(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.stroke(); g.restore();
    }
    b.draw(function (g) {
      var i, t, x, ox = adv ? 0 : 66;
      /* rack of boiling tubes */
      A.label(g, adv ? 'Boiling tubes: make 20 cm³ of solution in each' : 'Boiling tubes, each with 20 cm³ of sucrose solution', 26 + ox, 12, { size: 11 });
      A.rect(g, 22 + ox, 150, 366, 6, C.wood); A.rect(g, 22 + ox, 176, 366, 6, C.wood);
      for (i = 0; i < 6; i++) {
        t = tubes[i]; x = 40 + ox + i * 60;
        A.tube(g, x, 44, 32, 130, { level: t.vol / 30, liquid: C.water });
        t.cyl.forEach(function (cy, k) { var p = pctNow(t, cy), h = cy.len * 14 * (1 + p * 0.004); A.rect(g, x + 4 + k * 8.5, 168 - h, 6.5, h, FLESH, 'rgba(255,255,255,.35)', 2); });
        A.label(g, LET[i], x + 16, 32, { align: 'center', color: i === sel ? C.gold : C.dim, bold: i === sel, size: 13 });
        if (i === sel) { g.fillStyle = C.gold; g.beginPath(); g.moveTo(x + 16, 26); g.lineTo(x + 11, 18); g.lineTo(x + 21, 18); g.closePath(); g.fill(); }
        A.label(g, t.vol > 0 ? labText(t) : 'empty', x + 16, 196, { align: 'center', color: t.vol > 0 ? C.ink : C.faint, size: 12 });
      }
      A.label(g, 'concentration of sucrose / ' + U, 205 + ox, 214, { align: 'center', size: 11 });
      /* stock solutions (A Level) and the clock */
      if (adv) {
        A.flask(g, 404, 74, 50, 76, { level: 0.8, liquid: 'rgba(240,220,150,.22)' }); A.label(g, '1.0 mol dm⁻³\nsucrose', 429, 164, { align: 'center', size: 10 });
        A.beaker(g, 470, 96, 44, 54, { level: 0.75 }); A.label(g, 'distilled\nwater', 492, 164, { align: 'center', size: 10 });
      }
      A.meter(g, 528, 10, { label: 'LAB CLOCK / min:s', value: clockText(), w: 104, color: clock && clock.running() ? C.ok : C.teal });
      /* potato and cork borer */
      g.save(); g.fillStyle = '#9a7648'; g.beginPath(); g.ellipse(50, 316, 34, 24, -0.2, 0, 6.2832); g.fill(); g.restore();
      A.circle(g, 40, 310, 5, FLESH); A.circle(g, 58, 322, 5, FLESH);
      A.rect(g, 66, 262, 5, 44, C.metal); A.rect(g, 56, 258, 25, 5, C.metal, null, 2);
      A.label(g, 'potato', 50, 352, { align: 'center', size: 11 }); A.label(g, 'cork borer', 50, 248, { align: 'center', size: 11 });
      /* white tile with a ruler, and the paper towel */
      A.rect(g, 100, 252, 276, 118, 'rgba(255,255,255,.07)', C.rim, 6);
      A.label(g, 'white tile', 104, 382, { size: 11 });
      A.ruler(g, 112, 326, 8 * PX, { max: 8, major: 1, minor: 0.1 });
      A.label(g, 'ruler / cm', 112 + 4 * PX, 358, { align: 'center', size: 11 });
      A.rect(g, 296, 226, 80, 20, 'rgba(236,238,232,.22)', C.rim, 3); A.label(g, 'paper towel', 336, 236, { align: 'center', size: 11 });
      /* electronic balance */
      A.rect(g, 414, 304, 214, 7, C.metal, null, 3); A.rect(g, 440, 311, 162, 60, C.dark, C.rim, 8);
      A.meter(g, 470, 318, { label: 'BALANCE', value: cur && pos === 1 && cur.reading != null ? cur.reading.toFixed(2) : '0.00', unit: 'g', w: 102 });
      A.label(g, 'electronic balance', 521, 384, { align: 'center', size: 11 });
      /* the cylinder being handled */
      if (cur) {
        var f = cur.phase === 'post' ? 1 + cur.pct * 0.004 : 1, len = cur.len * PX * f, th = 24 * f, bend = cur.phase === 'post' && cur.pct < -3 ? Math.min(7, -cur.pct * 0.35) : 0;
        var cx = 112 + (424 - 112) * pos, cy = 326 - th - 4 + (304 - 323) * pos;
        if (cur.phase === 'post' && pos === 0) { g.save(); g.setLineDash([3, 3]); g.strokeStyle = C.faint; g.strokeRect(112, 326 - 28, cur.len * PX, 24); g.restore(); }
        cylinder(g, cx, cy - (bend ? bend : 0), len, th, bend, cur.phase === 'post' && cur.pct < -3 ? '#cdbc85' : FLESH);
        if (cur.wet > 0.02) for (i = 0; i < 6; i++) A.drop(g, cx + len * (0.1 + i * 0.16), cy + (i % 2 ? th - 2 : 3), 'rgba(120,190,255,.85)');
        if (blotK > 0) A.rect(g, cx - 6, cy - 8 - 60 * (1 - blotK), len + 12, th + 16, 'rgba(236,238,232,.5)', C.rim, 4);
        if (pos === 0) A.label(g, cur.phase === 'post' ? (cur.pct > 3 ? 'firm and stiff (turgid)' : cur.pct < -3 ? 'soft and bends easily (flaccid)' : 'little change') + (cur.wet > 0.02 ? ', wet' : '') : cur.wet > 0.02 ? 'freshly cut, surface is wet' : 'blotted dry', 238, 266, { align: 'center', size: 12, color: C.ink });
        if (cur.phase === 'post' && pos === 0) A.label(g, 'dashed outline: its size when it was cut', 238, 282, { align: 'center', size: 10 });
      }
    });

    function note(h, k) { b.note(h, k); }
    /* a tween started inside another tween's done callback is dropped by the kit, so the follow-on step runs on the next tick */
    function move(to, done) { var from = pos; if (from === to) { if (done) done(); return; } b.tween(320, function (k) { pos = from + (to - from) * k; }, function () { pos = to; sync(); if (done) setTimeout(done, 0); }); }
    function weighNow() { cur.reading = Math.max(0, Math.round((cur.m + cur.wet + b.noise(0.003)) * 100) / 100); }

    var btnFill, btnEmpty;
    if (adv) {
      btnFill = b.action('Add to the tube', function () {
        var t = tubes[sel], vs = cVs(), vw = cVw(), src = cSrc(), cs = 1, s;
        if (vs + vw <= 0) { note('Choose a volume of sucrose solution or water to add.', 'bad'); return; }
        if (t.cyl.length) { note('Tube ' + LET[sel] + ' already holds a potato cylinder. Do not change the solution now.', 'bad'); return; }
        if (t.vol + vs + vw > 30) { note('That would overfill the boiling tube. About 20 cm³ is enough to cover the cylinders.', 'bad'); return; }
        if (src !== 'stock' && vs > 0) {
          s = tubes[src];
          if (src === sel) { note('You cannot take solution from the tube you are filling. Choose the stock or another tube.', 'bad'); return; }
          if (s.cyl.length) { note('Tube ' + LET[src] + ' has potato in it. Take solution only from a tube with no potato.', 'bad'); return; }
          if (s.vol < vs) { note('Tube ' + LET[src] + ' holds only ' + s.vol + ' cm³. It does not contain enough solution.', 'bad'); return; }
          cs = s.c; s.vol -= vs;
        }
        t.c = (t.c * t.vol + cs * vs) / (t.vol + vs + vw); t.vol += vs + vw; t.lab = cLab();
        if (Math.abs(t.c - t.lab) > 0.004) note('Check this dilution. Tube ' + LET[sel] + ' is labelled ' + t.lab.toFixed(2) + ' mol dm⁻³, but the volumes you mixed do not give that concentration. Use C₁V₁ = C₂V₂. Empty the tube and make it again, or carry on and see where its point falls on your graph.', 'bad');
        else if (Math.abs(t.vol - 20) > 0.5) note('The concentration is correct, but tube ' + LET[sel] + ' holds ' + t.vol + ' cm³. Use the same volume in every tube (20 cm³): the volume of solution is a control variable.', 'gold');
        else note('Tube ' + LET[sel] + ' holds 20 cm³ of ' + t.lab.toFixed(2) + ' mol dm⁻³ sucrose solution.', 'ok');
        if (sel < 5 && Math.abs(t.vol - 20) <= 0.5 && tubes[sel + 1].vol === 0) { sel++; cTube.set(sel); }
        sync();
      }, { id: 'fill' });
      btnEmpty = b.action('Empty the tube', function () { var t = tubes[sel]; if (t.cyl.length) { note('Take the potato out of tube ' + LET[sel] + ' first.', 'bad'); return; } t.vol = 0; t.c = 0; t.lab = null; note('Tube ' + LET[sel] + ' has been rinsed and is empty.'); sync(); }, { id: 'empty' });
    }
    var btnCut = b.action('Cut a cylinder', function () {
      var len = cLen();
      if (firstLen == null) firstLen = len;
      cur = { phase: 'pre', len: len, m: Math.PI * 0.25 * len * 1.09 * (1 + b.noise(0.012)), wet: b.rand(0.04, 0.08), bio: b.noise(0.7), reading: null, m0: null };
      pos = 0;
      if (len !== firstLen) note('This cylinder is ' + len.toFixed(1) + ' cm long, but your first one was ' + firstLen.toFixed(1) + ' cm. Cut every cylinder to the same length: the surface area is a control variable.', 'bad');
      else note('A ' + len.toFixed(1) + ' cm cylinder is on the tile. Its cut surface is wet. Blot it, then weigh it.');
      sync();
    }, { gold: true, id: 'cut' });
    var btnBlot = b.action('Blot it dry', function () {
      busy = true; sync();
      move(0, function () { blotK = 0.01; b.tween(450, function (k) { blotK = k < 0.5 ? k * 2 : (1 - k) * 2; }, function () { blotK = 0; busy = false; if (!cur) return; cur.wet = 0; cur.reading = null; note('The cylinder is blotted dry. Weigh it now, before it dries out.'); sync(); b.redraw(); }); });
    }, { id: 'blot' });
    var btnWeigh = b.action('Put it on the balance', function () {
      weighNow();
      move(1, function () {
        if (cur.wet > 0.02) note('This cylinder has not been blotted. The reading of ' + cur.reading.toFixed(2) + ' g includes the liquid on its surface, so it is too high. Blot it and weigh it again.', 'bad');
        else note('The balance reads ' + cur.reading.toFixed(2) + ' g. Record the ' + (cur.phase === 'pre' ? 'initial' : 'final') + ' mass.');
      });
    }, { id: 'weigh' });
    var btnRec = b.action('Record the mass', function () {
      if (cur.phase === 'pre') { cur.m0 = cur.reading; note('Initial mass ' + cur.m0.toFixed(2) + ' g noted for this cylinder. Now put it in tube ' + LET[sel] + '.', 'ok'); sync(); return; }
      var p = cur.pct, wet = cur.wet > 0.02;
      b.record({ c: cur.c, m0: cur.m0, m1: cur.reading });
      note((wet ? 'Recorded, but this cylinder was weighed wet, so its final mass is too high. Delete the row if you want to repeat it. ' : '') + (p > 3 ? 'This cylinder gained mass. It feels firm and stiff: its cells are turgid.' : p < -3 ? 'This cylinder lost mass. It feels soft and bends easily: its cells are flaccid.' : 'This cylinder changed very little in mass.'), wet ? 'bad' : 'ok');
      cur = null; pos = 0; sync();
    }, { id: 'rec' });
    var btnPut = b.action('Put it in the tube', function () {
      var t = tubes[sel];
      if (t.vol < 10) { note('Tube ' + LET[sel] + (t.vol > 0 ? ' does not hold enough solution to cover the cylinder.' : ' is empty. Make the solution first.'), 'bad'); return; }
      if (t.cyl.length >= 3) { note('Tube ' + LET[sel] + ' already holds three cylinders. Choose another tube.', 'bad'); return; }
      if (!clock.running() && !tubes.some(function (x) { return x.cyl.length; })) clock.reset();
      t.cyl.push({ len: cur.len, m: cur.m, m0: cur.m0, bio: cur.bio, tIn: clock.t() });
      cur = null; pos = 0;
      var next = -1, i; for (i = 1; i <= 6; i++) if (tubes[(sel + i) % 6].cyl.length < t.cyl.length && tubes[(sel + i) % 6].vol >= 10) { next = (sel + i) % 6; break; }
      note('The cylinder is in tube ' + LET[sel] + (clock.t() > 0 ? ', ' + clockText() + ' after the clock started. Remember that it has had less time than the others.' : '.') + (next >= 0 ? ' Cut the next cylinder for tube ' + LET[next] + '.' : ' Every tube has its potato: start the clock.'), clock.t() > 0 ? 'gold' : 'ok');
      if (next >= 0) { sel = next; cTube.set(sel); }
      sync();
    }, { id: 'put' });
    var btnTake = b.action('Take a cylinder out', function () {
      var t = tubes[sel], mins = 0, cy = t.cyl.pop(), p;
      mins = (clock.t() - cy.tIn) / 60; p = pctNow(t, cy);
      cur = { phase: 'post', len: cy.len, m: cy.m * (1 + p / 100), m0: cy.m0, pct: p, c: t.lab, wet: b.rand(0.1, 0.17), reading: null };
      pos = 0;
      if (mins < 29.5) note('This cylinder was in the solution for only ' + Math.round(mins) + ' minutes. Osmosis is slow: leave the cylinders for at least 30 minutes, or the changes in mass will be too small to measure well.', 'bad');
      else note('The cylinder from tube ' + LET[sel] + ' is on the tile after ' + Math.round(mins) + ' minutes. It is covered in solution: blot it dry before you weigh it.');
      sync();
    }, { id: 'take' });
    var btnClock = b.action('Start the clock', function () {
      if (clock.running()) { clock.pause(); sync(); return; }
      if (!tubes.some(function (t) { return t.cyl.length; })) { note('Put the potato cylinders in the tubes before you start the clock.', 'bad'); return; }
      clock.start(); note('The clock is running, 120 times faster than real time. Leave the cylinders for at least 30 minutes.'); sync();
    }, { id: 'clock' });
    var clock = b.timer({ label: 'Lab clock', speed: 120, max: 5400, onEnd: function () { note('90 minutes have passed. Take the cylinders out and weigh them.', 'gold'); sync(); } });

    /* enable the buttons that make sense now and highlight the usual next step */
    function sync() {
      var t = tubes[sel], any = tubes.some(function (x) { return x.cyl.length; }), onBal = !!cur && pos === 1, wet = !!cur && cur.wet > 0.02, moving = busy || (pos > 0 && pos < 1), next = null;
      [0, 1, 2, 3, 4, 5].forEach(function (i) { var x = tubes[i]; cTube.el.options[i].textContent = 'Tube ' + LET[i] + ': ' + (x.vol > 0 ? labText(x) + ' ' + U + (i === 0 && !adv ? ' (distilled water)' : '') : 'empty') + (x.cyl.length ? ' · ' + x.cyl.length + ' cylinder' + (x.cyl.length > 1 ? 's' : '') : ''); });
      btnCut.disabled = !!cur; btnBlot.disabled = !cur || moving || !wet; btnWeigh.disabled = !cur || onBal || moving;
      btnRec.disabled = !onBal || moving || cur.reading == null || (cur.phase === 'pre' && cur.m0 === cur.reading);
      btnPut.disabled = !cur || cur.phase !== 'pre' || cur.m0 == null || moving;
      btnTake.disabled = !!cur || !t.cyl.length;
      btnClock.textContent = clock.running() ? 'Pause the clock' : 'Start the clock';
      if (cur) next = wet ? btnBlot : !onBal ? (cur.phase === 'pre' && cur.m0 != null ? btnPut : btnWeigh) : (cur.phase === 'pre' && cur.m0 != null ? btnPut : btnRec);
      else if (adv && t.vol === 0 && !any) next = btnFill;
      else if (clock.t() === 0 && !clock.running()) next = t.cyl.length && any && tubes.every(function (x) { return x.cyl.length || x.vol < 10; }) ? btnClock : btnCut;
      else if (!clock.running() && clock.t() < 1800 && any) next = btnClock;
      else if (clock.t() >= 1800 && t.cyl.length) next = btnTake;
      [btnCut, btnBlot, btnWeigh, btnRec, btnPut, btnTake, btnClock, btnFill].forEach(function (x) { if (x) x.classList.toggle('gold', x === next); });
    }

    /* the kit keeps table headings on one line; these headings are long, so let them wrap while this lab is open */
    if (ctx && ctx.frame && ctx.frame.main) { var st = document.createElement('style'); st.textContent = '#lbMain .lbTable th{white-space:normal;min-width:74px}'; ctx.frame.main.appendChild(st); }
    b.table({ columns: [
      { id: 'c', head: 'Concentration of sucrose /\u00a0' + U.replace(' ', '\u00a0'), dp: adv ? 2 : 1 }, { id: 'm0', head: 'Initial mass /\u00a0g', dp: 2 }, { id: 'm1', head: 'Final mass /\u00a0g', dp: 2 },
      { id: 'dm', head: 'Change in mass /\u00a0g', dp: 2, calc: function (r) { return r.m1 - r.m0; } },
      { id: 'pct', head: 'Percentage change in mass /\u00a0%', dp: 1, calc: function (r) { return (r.m1 - r.m0) / r.m0 * 100; } }
    ], empty: 'No results yet. A row is added each time you record the final mass of a cylinder.' });
    /* mean percentage change at each concentration, in order of concentration */
    function means(rows) {
      var by = {}, out = [];
      rows.forEach(function (r) { var c = parseFloat(r.c); if (!isFinite(c) || !isFinite(r.pct)) return; var k = c.toFixed(3); if (!by[k]) { by[k] = { c: c, s: 0, n: 0 }; out.push(by[k]); } by[k].s += r.pct; by[k].n++; });
      out.forEach(function (o) { o.y = o.s / o.n; });
      return out.sort(function (p, q) { return p.c - q.c; });
    }
    if (adv) b.graph({ title: 'Graph of mean percentage change in mass against concentration', x: 'c', y: function (r) { var k = parseFloat(r.c), m = means(b.rows()).filter(function (o) { return Math.abs(o.c - k) < 1e-6; })[0]; return m ? m.y : NaN; }, xLabel: 'concentration of sucrose / mol dm⁻³', yLabel: 'mean percentage change in mass / %', fit: 'linear' });
    else b.graph({ title: 'Graph of percentage change in mass against concentration', x: 'c', y: 'pct', xLabel: 'concentration of sucrose / mol/dm³', yLabel: 'percentage change in mass / %', fit: 'linear' });
    b.conclusion(function (rows, fit) {
      var ms = means(rows), x0 = null, h, wait = '<span class="muted">Record results for at least three different concentrations, some where the potato gains mass and some where it loses mass. Your conclusion then appears here.</span>';
      if (ms.length < 3) return wait;
      if (fit && fit.m < 0) x0 = -fit.c / fit.m;
      if (x0 == null || !(x0 > 0 && x0 < 1)) return 'Your best-fit line does not cross the x-axis between 0.0 and 1.0 ' + U + ', so the point of no change in mass cannot be read off. The potato should gain mass in the most dilute solutions and lose mass in the most concentrated ones. Check that every cylinder was blotted before each weighing and left for at least 30 minutes' + (adv ? ', and that each dilution matches its label.' : '.');
      if (adv) {
        var psi = '−' + Math.abs(Math.round(psiOf(x0) / 10) * 10);
        h = 'Your best-fit line crosses the x-axis at <b>' + x0.toFixed(2) + ' mol dm⁻³</b>. Here there is no net movement of water, so the water potential of the tissue equals that of the solution. From the conversion table this solution has a solute potential of about ' + psi + ' kPa and, as ψ<sub>p</sub> = 0 for the solution, water potential of the potato tissue ≈ <b>' + psi + ' kPa</b>. ' +
          'In solutions with a higher (less negative) water potential the cells took in water by osmosis and became turgid. In solutions with a lower water potential the cells lost water: ψ<sub>p</sub> falls to zero at incipient plasmolysis, when the protoplasts are just about to pull away from the cell walls, and beyond that the cells are plasmolysed and the tissue is flaccid. ' +
          'Each change in mass comes from two balance readings of ±0.01 g, so it is uncertain by ±0.02 g.';
      } else {
        h = 'Your best-fit line crosses the x-axis at <b>' + x0.toFixed(2) + ' mol/dm³</b>. At this concentration the potato does not change in mass: the water potential of the potato tissue is equal to the water potential of the solution, so there is no net movement of water by osmosis. ' +
          'In more dilute solutions (higher water potential) water entered the potato cells by osmosis. The cylinders gained mass and became firm: the cells were turgid. In more concentrated solutions (lower water potential) water left the cells. The cylinders lost mass and became soft: the cells were flaccid.';
      }
      h += ' ' + (x0 >= 0.22 && x0 <= 0.38 ? 'This agrees with the usual range for potato, about 0.25 to 0.35 ' + U + '.' : 'The usual value for potato is about 0.25 to 0.35 ' + U + '. A value outside this range suggests an error such as a cylinder weighed wet, too short a time in the solutions' + (adv ? ', or a wrong dilution.' : ', or too few concentrations.'));
      if (ms.length < 5) h += ' Use all six concentrations to place the line more reliably.';
      return h;
    });
    if (adv) {
      var half = Math.ceil((PSI.length - 1) / 2), tb = '<div class="lbScroll" style="max-height:none"><table class="lbTable"><tr><th>Concentration /&nbsp;mol&nbsp;dm⁻³</th><th>Solute potential /&nbsp;kPa</th><th>Concentration /&nbsp;mol&nbsp;dm⁻³</th><th>Solute potential /&nbsp;kPa</th></tr>';
      for (var i = 1; i <= half; i++) tb += '<tr><td>' + PSI[i][0].toFixed(2) + '</td><td>−' + (-PSI[i][1]) + '</td><td>' + (PSI[i + half] ? PSI[i + half][0].toFixed(2) : '') + '</td><td>' + (PSI[i + half] ? '−' + (-PSI[i + half][1]) : '') + '</td></tr>';
      b.panel('Conversion table: solute potential of sucrose solutions').innerHTML = tb + '</table></div><p class="small muted" style="margin:0">Approximate values at 20 °C. A solution in an open container has a pressure potential of zero, so its water potential equals its solute potential.</p>';
    }
    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 14, y: 280, w: 76, h: 70, tip: 'Touch the potato to cut a cylinder', onTap: function () { tapBtn('cut'); } });
    b.hotspot({ x: 440, y: 330, w: 160, h: 60, tip: 'Touch the balance to weigh', onTap: function () { tapBtn('weigh'); } });
    b.hotspot({ x: 526, y: 14, w: 106, h: 44, tip: 'Touch to start the clock', onTap: function () { tapBtn('clock'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'pct', q: 'Percentage change in mass for the first row of your table (with its sign)', unit: '%', dp: 1, tol: 0.05, abs: 0.2, need: 'Record the initial and final mass of a cylinder first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.pct) ? r.pct : null; }, how: 'Percentage change = (final mass − initial mass) ÷ initial mass × 100. It is negative if the tissue lost mass.' },
      { id: 'iso', q: 'Concentration at which there would be no change in mass, from the best-fit line through your points', unit: '', dp: 2, tol: 0.1, abs: 0.03, need: 'Record cylinders at three or more concentrations first.', answer: function () { var f = b.fit('c', 'pct'); return f && f.m < 0 ? -f.c / f.m : null; }, how: 'Read where your line crosses the concentration axis (percentage change = 0). There the water potential of the solution equals that of the tissue.' },
      { id: 'unc', q: 'Percentage uncertainty in the first initial mass, taking the balance as ±0.01 g', unit: '%', dp: 2, tol: 0.06, abs: 0.02, need: 'Record a cylinder first.', answer: function (rows) { var r = rows[0]; return r && r.m0 > 0 ? 0.01 / r.m0 * 100 : null; }, how: 'Percentage uncertainty = (0.01 ÷ mass) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The cylinders may not be blotted dry in the same way each time.', ok: 1, why: 'Surface solution adds to the final mass.' },
        { t: 'The cylinders came from different parts of the potato, or from different potatoes.', ok: 1, why: 'Their water potential may not be the same.' },
        { t: 'Some cylinders may not have reached equilibrium.', ok: 1, why: 'The change in mass would then be too small.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Percentage change in mass was used.', ok: 0, why: 'It is the correct way to compare cylinders of different starting mass.' },
        { t: 'Sucrose solution was used.', ok: 0, why: 'Sucrose is used because it does not cross the cell membrane easily.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Blot every cylinder in the same way for the same time before weighing.', ok: 1, why: 'The final masses are then comparable.' },
        { t: 'Use several cylinders at each concentration and take the mean.', ok: 1, why: 'Variation between cylinders is averaged out.' },
        { t: 'Use more concentrations close to where the line crosses the axis.', ok: 1, why: 'The point of no change is found more precisely.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Leave the cylinders in the solution for only two minutes.', ok: 0, why: 'There would not be time for osmosis to reach equilibrium.' },
        { t: 'Use cylinders of different lengths.', ok: 0, why: 'Surface area must be kept the same for a fair test.' }
      ] }
    ] });
    b.questions(adv ? [
      { q: 'Explain why there is no change in mass at the concentration where the line crosses the x-axis.', a: 'The water potential of the solution equals the water potential of the potato tissue. There is no water potential gradient, so there is no net movement of water by osmosis. Water molecules still cross the cell surface membranes, but at the same rate in both directions.', marks: 2 },
      { q: 'State what is meant by incipient plasmolysis, and give the value of the pressure potential at this point.', a: 'It is the point at which the protoplast has lost just enough water to stop pushing against the cell wall and is about to pull away from it. The pressure potential is zero, so the water potential of the cell equals its solute potential (ψ = ψs).', marks: 3 },
      { q: 'Describe how to make 20 cm³ of 0.40 mol dm⁻³ sucrose solution from the 1.0 mol dm⁻³ stock.', a: 'C₁V₁ = C₂V₂, so volume of stock = 0.40 × 20 ÷ 1.0 = 8 cm³. Measure 8 cm³ of the stock and 12 cm³ of distilled water with syringes or graduated pipettes into the tube and mix.', marks: 2 },
      { q: 'The balance reads to ±0.01 g. A cylinder changed from 4.28 g to 4.13 g. Calculate the percentage uncertainty in the change in mass, and suggest how to reduce it.', a: 'Change in mass = 0.15 g. Two readings are used, so the uncertainty is ±0.02 g. Percentage uncertainty = 0.02 ÷ 0.15 × 100 = 13%. Use larger cylinders, or several cylinders weighed together, so that the change in mass is larger.', marks: 3 }
    ] : [
      { q: 'Why is the percentage change in mass calculated, and not just the change in mass?', a: 'The cylinders did not all have the same initial mass. A percentage change allows a fair comparison between cylinders of different starting mass.', marks: 2 },
      { q: 'Why is each cylinder blotted before it is weighed?', a: 'To remove the liquid on its surface. This liquid would be included in the reading and make the mass too high. Blotting each cylinder in the same way keeps the test fair.', marks: 2 },
      { q: 'Explain, in terms of water potential, why the cylinder in distilled water gained mass.', a: 'Distilled water has a higher water potential than the contents of the potato cells. Water moved into the cells by osmosis, through their partially permeable cell membranes, down the water potential gradient. The extra water increased the mass.', marks: 3 },
      { q: 'Suggest two ways to get a more reliable value for the concentration at which there is no change in mass.', a: 'Use three or more cylinders in each solution and calculate a mean. Use more concentrations close to the crossing point, for example every 0.05 mol/dm³ between 0.2 and 0.4 mol/dm³.', marks: 2 }
    ]);
    b.onReset(function () { freshTubes(); cur = null; pos = 0; blotK = 0; busy = false; sel = 0; firstLen = null; cTube.set(0); b.note(''); sync(); });
    sync();
  }
});
})();
