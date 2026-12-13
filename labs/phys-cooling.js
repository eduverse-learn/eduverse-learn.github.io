/* EduVerse lab: cooling and insulation. Three beakers of hot water cool side by side. The student sets up each
   beaker (insulation, lid, volume, surface, shape), reads the three thermometers every minute and compares the
   cooling curves. Model: Newton's law of cooling, with a cooling constant worked out from the set-up.
   A Level adds the test for exponential decay: ln(θ − θR) against t, gradient −k. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-cooling',
  title: 'Cooling and insulation',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills, and Paper 5: Planning, Analysis and Evaluation' },
  aim: {
    o: 'Record cooling curves for beakers of hot water, and find how insulation, a lid, the volume of water, the surface and the shape of the beaker change the rate of cooling.',
    a: 'Record cooling curves for beakers of hot water, test whether the temperature difference between the water and the room falls exponentially with time, and find the cooling constant of each beaker.'
  },
  theory: {
    o: 'Hot water transfers thermal energy to the cooler room by conduction, convection, radiation and evaporation. Average rate of cooling = fall in temperature ÷ time taken. The larger the temperature difference between the water and the room, the faster the water cools, so a cooling curve is steepest at the start.',
    a: 'Newton\'s law of cooling: the rate of cooling is proportional to the temperature difference between the water and the room, dθ/dt = −k(θ − θ<sub>R</sub>). This gives θ − θ<sub>R</sub> = (θ<sub>0</sub> − θ<sub>R</sub>)e<sup>−kt</sup>, so ln(θ − θ<sub>R</sub>) = ln(θ<sub>0</sub> − θ<sub>R</sub>) − kt. A graph of ln(θ − θ<sub>R</sub>) against t is a straight line of gradient −k, where k is the cooling constant and θ<sub>R</sub> is room temperature.'
  },
  apparatus: ['three beakers labelled A, B and C (narrow or wide, with a dull black or a shiny outside surface)', 'insulation to wrap round a beaker: bubble wrap, cotton wool and foam (expanded polystyrene)', 'lids with a hole for the thermometer', 'three thermometers, −10 °C to 110 °C, marked every 1 °C', 'kettle of hot water and a 100 cm³ measuring cylinder', 'stop clock', 'heatproof mats'],
  method: {
    o: [
      'Choose a beaker (A, B or C) and set it up: insulation, lid, volume of water, surface and shape. Then set up the other two beakers.',
      'To make it a fair test, change one variable only between the beakers you want to compare. Keep everything else the same.',
      'Read the three thermometers and record the temperatures at 0 min. Then start the clock.',
      'The clock pauses every minute. Read each thermometer to the nearest 0.5 °C and record the temperatures. Carry on for 10 to 15 minutes.',
      'Compare the curves. For each beaker work out the fall in temperature in the same time and the average rate of cooling.',
      'Empty the beakers and do a new run to test another variable, or to repeat a run.'
    ],
    a: [
      'Choose a beaker (A, B or C) and set it up: insulation, lid, volume of water, surface and shape. Then set up the other two beakers.',
      'Change one variable only between the beakers you want to compare. Keep everything else the same.',
      'Read the three thermometers and record the temperatures at 0 min. Then start the clock.',
      'The clock pauses every minute. Read each thermometer to the nearest 0.5 °C and record the temperatures. Carry on for 15 minutes.',
      'Compare the cooling curves, then use the graph of ln(θ − θR) against t. A straight line shows exponential decay. Its gradient is −k.',
      'Empty the beakers and do a new run to test another variable, or to repeat a run.'
    ]
  },
  safety: [
    'Hot water can scald. Stand the beakers on heatproof mats, away from the edge of the bench, and do not carry them when they are full.',
    'Read each thermometer at eye level, in line with the top of the liquid thread, to avoid parallax error.',
    'Keep the bulb of the thermometer in the middle of the water, not touching the glass, and stir gently before each reading.',
    'Keep the beakers out of draughts and do not move them during a run.',
    'Start every beaker at the same temperature and take the readings at the same times.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a', ROOM = 20, TMAX = 900, NM = ['A', 'B', 'C'];
    var UR = AL ? '°C min⁻¹' : '°C/min';
    /* R is the thermal resistance of the insulation in m² K/W */
    var INS = { none: { name: 'no insulation', R: 0 }, bubble: { name: 'bubble wrap', R: 0.12 }, wool: { name: 'cotton wool', R: 0.22 }, foam: { name: 'foam', R: 0.30 } };
    var VARS = ['ins', 'lid', 'vol', 'surf', 'shape'], VNAME = { ins: 'insulation', lid: 'lid', vol: 'volume of water', surf: 'surface', shape: 'shape of the beaker' };
    function blank() { return { ins: 'none', lid: 0, vol: 200, surf: 'black', shape: 'narrow' }; }
    function copy(s) { return { ins: s.ins, lid: s.lid, vol: s.vol, surf: s.surf, shape: s.shape }; }
    var set = [blank(), blank(), blank()], cur = 0, run = null, phase = 'setup', mark = 0, qi = 0, zeroed = false, waiting = false, nRows = 0, start = [], shown = [];

    /* cooling constant in s⁻¹: (energy lost each second for each °C of temperature difference) ÷ (mass × specific heat capacity).
       The open water surface loses most, because of evaporation; a lid cuts that to a small value. */
    function kOf(s) {
      var d = s.shape === 'wide' ? 0.095 : 0.065, top = Math.PI * d * d / 4, depth = s.vol * 1e-6 / top, side = Math.PI * d * depth;
      var hSide = s.ins === 'none' ? 7 + (s.surf === 'black' ? 7.3 : 0.8) : 1 / (1 / 12 + INS[s.ins].R);
      return ((s.lid ? 5 : 60) * top + hSide * side + 5 * top) / (s.vol * 4.2);
    }
    function trueT(i, t) { return ROOM + (run.T0[i] - ROOM) * Math.exp(-run.k[i] * t); }
    function tempOf(i) { return phase === 'run' && run ? trueT(i, Math.min(T.t(), mark)) : shown[i]; }
    function newTemps() { var base = b.rand(80.6, 81.9); start = [0, 1, 2].map(function () { return base + b.noise(0.12); }); shown = start.slice(); }
    newTemps();
    function settle() { shown = [0, 1, 2].map(function (i) { return trueT(i, mark) + b.noise(0.15); }); }
    function desc(s) { return INS[s.ins].name + ', ' + (s.lid ? 'lid on' : 'no lid') + ', ' + s.vol + ' cm³, ' + (s.surf === 'black' ? 'dull black' : 'shiny') + ', ' + s.shape; }
    function diffs(p, q) { return VARS.filter(function (v) { return String(p[v]) !== String(q[v]); }); }
    /* is this set-up a fair test? */
    function fairness(S) {
      var fair = [], same = 0, hidden = false, i, j, d;
      for (i = 0; i < 3; i++) for (j = i + 1; j < 3; j++) {
        d = diffs(S[i], S[j]);
        if (!d.length) same++;
        else if (d.length === 1) { fair.push(NM[i] + ' and ' + NM[j] + ' (' + VNAME[d[0]] + ')'); if (d[0] === 'surf' && S[i].ins !== 'none' && S[j].ins !== 'none') hidden = true; }
      }
      if (same === 3) return { kind: '', text: 'The three beakers are set up the same, so they should cool at the same rate. To test a variable, change it in one beaker and keep everything else the same.' };
      if (!fair.length) return { kind: 'bad', text: 'This is not a fair test: no two beakers differ in one variable only, so you cannot tell which change causes a difference. Change one variable at a time.' };
      return { kind: 'ok', text: 'Fair comparisons in this set-up: ' + fair.join('; ') + '.' + (hidden ? ' Take care: the insulation covers the surface of the beaker, so the surface cannot change the result.' : '') };
    }
    function hint() { if (run) return; var f = fairness(set); b.note(f.text, f.kind); }

    var T = b.timer({ label: 'Lab clock', speed: 20, max: TMAX,
      onTick: function (t) { if (phase === 'run' && mark < TMAX && t >= mark) { T.pause(); pause(); } },
      onEnd: function () { if (phase === 'run') { mark = TMAX; pause(); } }
    });
    function pause() { phase = 'read'; qi = 0; settle(); ui(); b.note('The clock has paused at ' + (mark / 60) + ' min. Read the three thermometers and record the temperatures.'); }

    function put(key, v) { if (run) return; set[cur][key] = v; hint(); }
    function sync() { var s = set[cur]; cIns.set(s.ins); cLid.set(s.lid); cVol.set(s.vol); cSurf.set(s.surf); cShape.set(s.shape); }
    b.control({ id: 'bk', label: 'Beaker to set up', type: 'select', value: 0, options: [[0, 'Beaker A'], [1, 'Beaker B'], [2, 'Beaker C']], onChange: function (v) { cur = v; sync(); } });
    var cIns = b.control({ id: 'ins', label: 'Insulation round the beaker', type: 'select', value: 'none', options: [['none', 'None'], ['bubble', 'Bubble wrap'], ['wool', 'Cotton wool'], ['foam', 'Foam (expanded polystyrene)']], onChange: function (v) { put('ins', v); } });
    var cLid = b.control({ id: 'lid', label: 'Lid', type: 'select', value: 0, options: [[0, 'No lid'], [1, 'Lid on']], onChange: function (v) { put('lid', v); } });
    var cVol = b.control({ id: 'vol', label: 'Volume of water', type: 'select', value: 200, options: [[100, '100 cm³'], [200, '200 cm³']], onChange: function (v) { put('vol', v); } });
    var cSurf = b.control({ id: 'surf', label: 'Outside surface', type: 'select', value: 'black', options: [['black', 'Dull black'], ['shiny', 'Shiny']], onChange: function (v) { put('surf', v); } });
    var cShape = b.control({ id: 'shape', label: 'Shape of the beaker', type: 'select', value: 'narrow', options: [['narrow', 'Narrow (small water surface)'], ['wide', 'Wide (large water surface)']], onChange: function (v) { put('shape', v); } });
    var cInt = b.control({ id: 'int', label: 'Take readings every', type: 'select', value: 60, options: [[60, '1 minute'], [120, '2 minutes']] });

    function newRun() {
      var n = 0;
      b.rows().forEach(function (r) { if (+r.n > n) n = +r.n; });
      run = { n: n + 1, set: set.map(copy), T0: start.slice(), k: set.map(function (s) { return kOf(s) * (1 + b.noise(0.025)); }) };
    }
    function fresh() { T.reset(); run = null; phase = 'setup'; mark = 0; qi = 0; zeroed = false; waiting = false; newTemps(); ui(); }
    function ui() {
      var lock = !!run;
      startBt.disabled = phase !== 'setup';
      recBt.disabled = !((phase === 'setup' && !zeroed) || phase === 'read');
      cIns.disable(lock); cLid.disable(lock); cVol.disable(lock); cSurf.disable(lock); cShape.disable(lock); cInt.disable(phase === 'run' || phase === 'read');
    }
    function manualOn() { var m = document.getElementById('lb-manual'); return !!(m && m.checked); }
    /* record the next thermometer. In "read the scales myself" mode the student types one reading at a time. */
    function recordNext() {
      var s = run.set[qi];
      waiting = true;
      b.record({ bk: NM[qi] + (run.n > 1 ? ' (run ' + run.n + ')' : ''), n: run.n, i: qi, ins: s.ins, lid: s.lid, vol: s.vol, surf: s.surf, shape: s.shape, t: mark / 60, T: Math.round(shown[qi] * 2) / 2 });
      if (waiting && manualOn()) b.note('Read the thermometer in beaker ' + NM[qi] + ': the gold line on its magnified scale is the top of the liquid thread. Type the temperature to the nearest 0.5 °C.', 'gold');
    }

    /* ---------- the drawing ---------- */
    b.stageSize(640, 384);
    function insulation(g, x, y, h, kind) {
      var j, n;
      if (kind === 'foam') { A.rect(g, x, y, 9, h, 'rgba(236,238,232,.82)', null, 2); for (j = 0; j < h - 6; j += 6) A.circle(g, x + 2.5 + (j % 12 ? 4 : 0), y + 4 + j, 0.9, 'rgba(0,0,0,.35)'); }
      else if (kind === 'wool') { n = Math.floor(h / 7); for (j = 0; j <= n; j++) A.circle(g, x + 4.5 + (j % 2 ? 1 : -1), y + 4 + j * (h - 8) / n, 5, 'rgba(255,255,255,.42)'); }
      else { n = Math.floor(h / 9); for (j = 0; j <= n; j++) A.circle(g, x + 4.5, y + 5 + j * (h - 10) / n, 3.9, 'rgba(120,190,255,.16)', 'rgba(170,215,255,.9)'); }
    }
    function beaker(g, i, s, t) {
      var x0 = 6 + i * 212, cx = x0 + 56, bot = 318, wide = s.shape === 'wide', w = wide ? 92 : 60, h = wide ? 78 : 118, x = cx - w / 2, y = bot - h;
      var th = tempOf(i), f = Math.max(0, Math.min(1, (th - ROOM) / 62)), lev = (wide ? 0.55 : 0.8) * s.vol / 200, j, k;
      var picking = !run && cur === i, reading = !!run && qi === i && (phase === 'read' || (phase === 'setup' && !zeroed && waiting));
      if (picking) A.rect(g, x0 - 3, 62, 210, 318, 'rgba(240,180,41,.05)', 'rgba(240,180,41,.4)', 10);
      A.label(g, 'Beaker ' + NM[i], cx, 76, { align: 'center', bold: true, size: 13, color: picking ? C.gold : C.ink });
      A.rect(g, cx - 58, bot + 2, 116, 5, C.dark, null, 2);
      if (s.ins !== 'none') { insulation(g, x - 12, y + 5, h - 5, s.ins); insulation(g, x + w + 3, y + 5, h - 5, s.ins); }
      /* the outside surface: dull black or shiny */
      A.line(g, [[x - 2.5, y + 5], [x - 2.5, bot - 3]], s.surf === 'black' ? '#3d434c' : '#f2f6fa', 3);
      A.line(g, [[x + w + 2.5, y + 5], [x + w + 2.5, bot - 3]], s.surf === 'black' ? '#3d434c' : '#f2f6fa', 3);
      A.beaker(g, x, y, w, h, { level: lev, liquid: 'rgba(' + Math.round(90 + 130 * f) + ',' + Math.round(170 - 60 * f) + ',' + Math.round(255 - 130 * f) + ',.34)' });
      /* steam from an open beaker of hot water */
      if (!s.lid && th > 35) {
        g.save(); g.strokeStyle = 'rgba(255,255,255,' + (0.12 + 0.4 * f).toFixed(2) + ')'; g.lineWidth = 1.3;
        for (j = 0; j < 2; j++) { var sx = cx + (j ? 1 : -1) * w * 0.27; g.beginPath(); for (k = 0; k <= 26; k += 2) { var yy = y - 3 - k, xx = sx + Math.sin(t * 2.2 + j * 2 + k / 4.5) * (1.5 + k / 12); if (k) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke(); }
        g.restore();
      }
      if (s.lid) A.rect(g, x - 6, y - 7, w + 12, 7, C.wood, 'rgba(255,255,255,.25)', 2);
      A.thermometer(g, cx, 88, bot - 92, { t: th, min: -10, max: 110 });
      var top = 94 + (bot - 118) * (1 - (th + 10) / 120), zx = x0 + 116, zy = 122;
      A.line(g, [[cx + 4, top], [zx, zy + 82]], C.faint, 1, [3, 4]);
      A.zoom(g, zx, zy, { value: th, minor: 1, major: 10, divs: 16, unit: '°C', title: 'θ in ' + NM[i], w: 88, h: 164, color: reading ? C.gold : C.teal });
      A.label(g, INS[s.ins].name + (s.lid ? ', lid on' : ', no lid') + '\n' + s.vol + ' cm³ of water, ' + s.shape + ' beaker\n' + (s.surf === 'black' ? 'dull black' : 'shiny') + ' surface', x0 + 102, 340, { align: 'center', size: 11 });
    }
    b.draw(function (g, t) {
      var S = run ? run.set : set, sec = phase === 'run' ? Math.min(T.t(), mark) : mark, mm = Math.floor(sec / 60), ss = Math.floor(sec % 60), i;
      A.meter(g, 10, 8, { label: 'ROOM TEMPERATURE', value: ROOM.toFixed(1), unit: '°C', w: 132 });
      A.meter(g, 254, 8, { label: 'STOP CLOCK / min:s', value: (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss, w: 132 });
      A.label(g, run ? 'Run ' + run.n : 'Setting up', 630, 22, { align: 'right', bold: true, color: C.ink });
      A.label(g, phase === 'run' ? 'clock running' : phase === 'read' ? 'clock paused: take readings' : phase === 'done' ? 'run finished' : run ? 'ready to start the clock' : 'choose the set-up of each beaker', 630, 40, { align: 'right', size: 11 });
      for (i = 0; i < 3; i++) beaker(g, i, S[i], t);
    });

    /* ---------- actions ---------- */
    var startBt = b.action('Start the clock', function () {
      if (phase !== 'setup') return;
      if (!run) newRun();
      var f = fairness(run.set), step = cInt();
      b.note('Run ' + run.n + ' has started. The clock pauses every ' + (step === 60 ? 'minute' : '2 minutes') + '. Read the thermometers and record the temperatures each time. ' + f.text +
        (zeroed ? '' : ' You did not record the temperatures at 0 min, so the fall in temperature will be measured from your first reading.'), zeroed ? f.kind : 'bad');
      waiting = false; qi = 0; mark = step; phase = 'run'; ui(); T.start();
    }, { gold: true, id: 'start' });
    var recBt = b.action('Record the temperatures', function () {
      if (phase === 'setup') { if (zeroed) return; if (!run) newRun(); ui(); recordNext(); }
      else if (phase === 'read') recordNext();
    }, { id: 'record' });
    b.action('Empty the beakers: new run', function () {
      var early = run && (phase === 'run' || phase === 'read') && mark <= 300;
      fresh(); sync();
      if (early) b.note('You stopped that run after less than 5 minutes. The falls in temperature are small, so the error of ±0.5 °C in each reading is a large fraction of them. Run for 10 to 15 minutes. The beakers now hold fresh hot water.', 'bad');
      else b.note('The beakers are refilled with hot water. Set them up for the next run: change one variable only, or repeat a set-up to check your results.');
    }, { id: 'new' });

    /* a reading has just gone into the table (at once, or after the student typed it) */
    b.onChange = function (rs) {
      var more = rs.length > nRows; nRows = rs.length;
      if (!more || !run || !waiting) return;
      waiting = false; qi++;
      if (qi < 3) { recordNext(); return; }
      qi = 0;
      if (phase === 'setup') { zeroed = true; ui(); b.note('The starting temperatures are recorded. Now start the clock.'); return; }
      if (phase !== 'read') return;
      if (mark >= TMAX) { phase = 'done'; ui(); b.note('15 minutes are up and the run is finished. Look at the graph and the conclusion, then empty the beakers to test another variable or to repeat this run.', 'ok'); return; }
      mark = Math.min(TMAX, mark + cInt()); phase = 'run'; ui(); b.note(''); T.start();
    };
    b.onReset(function () { set = [blank(), blank(), blank()]; cur = 0; var e = document.getElementById('lb-bk'); if (e) e.value = '0'; fresh(); sync(); hint(); });

    var cols = [
      { id: 'bk', head: 'Beaker', text: true },
      { id: 't', head: 'Time t / min', dp: 0 },
      { id: 'T', head: 'Temperature θ / °C', dp: 1, read: { tol: 0.5, hint: 'Each small division is 1 °C and the numbers are every 10 °C. The line across the scale is the top of the liquid thread. Read it to the nearest 0.5 °C.' } }
    ];
    if (AL) cols.push({ id: 'ln', head: 'ln((θ − θR) / °C)', dp: 3, calc: function (r) { return Math.log(parseFloat(r.T) - ROOM); } });
    b.table({ columns: cols, empty: 'No readings yet. Set up the three beakers, record the temperatures at 0 min, then start the clock.' });
    nRows = b.rows().length; ui(); hint();

    b.graph({ title: 'Graph of temperature against time', x: 't', y: 'T', xLabel: 'time t / min', yLabel: 'temperature θ / °C', fit: 'smooth', series: 'bk', seriesLabel: 'Beaker ', zeroY: false });
    if (AL) b.graph({ title: 'Graph of ln(θ − θR) against time', x: 't', y: 'ln', xLabel: 'time t / min', yLabel: 'ln((θ − θR) / °C)', fit: 'linear', series: 'bk', seriesLabel: 'Beaker ', zeroY: false });

    /* ---------- working out the result from the student's readings ---------- */
    function at(pts, x) {
      var j, p, q;
      if (x <= pts[0].x) return pts[0].y;
      for (j = 1; j < pts.length; j++) { p = pts[j - 1]; q = pts[j]; if (x <= q.x + 1e-9) return q.x === p.x ? q.y : p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x); }
      return pts[pts.length - 1].y;
    }
    function analyse(rows) {
      var by = {}, runs = [];
      rows.forEach(function (r) {
        var th = parseFloat(r.T), t = parseFloat(r.t), i = parseInt(r.i, 10);
        if (!isFinite(th) || !isFinite(t) || !(i >= 0 && i < 3) || !INS[r.ins]) return;
        var R = by[r.n]; if (!R) { R = by[r.n] = { n: r.n, bk: [] }; runs.push(R); }
        if (!R.bk[i]) R.bk[i] = { i: i, set: { ins: r.ins, lid: +r.lid, vol: +r.vol, surf: r.surf, shape: r.shape }, pts: [] };
        R.bk[i].pts.push({ x: t, y: th });
      });
      return runs.filter(function (R) {
        R.list = R.bk.filter(function (B) { return !!B; });
        R.list.forEach(function (B) { B.pts.sort(function (p, q) { return p.x - q.x; }); });
        R.t0 = Math.max.apply(null, R.list.map(function (B) { return B.pts[0].x; }));
        R.t1 = Math.min.apply(null, R.list.map(function (B) { return B.pts[B.pts.length - 1].x; }));
        if (!(R.t1 > R.t0)) return false;
        R.list.forEach(function (B) { B.a = at(B.pts, R.t0); B.z = at(B.pts, R.t1); B.fall = B.a - B.z; B.rate = B.fall / (R.t1 - R.t0); });
        return true;
      });
    }
    function sup(n) { return String(n).split('').map(function (ch) { return ch === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(+ch); }).join(''); }
    function sci(v) { var e = Math.floor(Math.log10(v)); return (v / Math.pow(10, e)).toFixed(2) + ' × 10' + sup(e); }
    function mins(v) { return parseFloat(v.toFixed(1)) + ' min'; }
    var WHY = {
      ins: 'These materials hold pockets of trapped air. Air is a poor conductor of thermal energy, and trapped air cannot carry energy away by convection.',
      lid: 'The lid stops most of the evaporation from the hot water surface and reduces convection above it. Evaporation transfers a lot of thermal energy, so the lid makes a large difference.',
      vol: 'The larger volume of water stores more thermal energy and has a smaller surface area for each cm³ of water, so its temperature falls more slowly.',
      surf: 'A dull black surface is a better emitter of infrared radiation than a shiny surface, so the dull black beaker transfers thermal energy to the room at a higher rate.',
      shape: 'The wide beaker has a larger area of water surface open to the air, so more water evaporates each second and thermal energy is transferred faster.'
    };
    /* which of two set-ups should cool more slowly, for the variable v */
    function slower(v, p, q) { return v === 'ins' ? INS[p.ins].R > INS[q.ins].R : v === 'lid' ? p.lid > q.lid : v === 'vol' ? p.vol > q.vol : v === 'surf' ? p.surf === 'shiny' : p.shape === 'narrow'; }
    function what(v, s) { return v === 'ins' ? (s.ins === 'none' ? 'the beaker with no insulation' : 'the beaker wrapped in ' + INS[s.ins].name) : v === 'lid' ? (s.lid ? 'the beaker with a lid' : 'the beaker without a lid') : v === 'vol' ? 'the ' + s.vol + ' cm³ of water' : v === 'surf' ? 'the ' + (s.surf === 'black' ? 'dull black' : 'shiny') + ' beaker' : 'the ' + s.shape + ' beaker'; }

    b.conclusion(function (rows) {
      var Rs = analyse(rows), h = '', said = {};
      if (!Rs.length) return '<span class="muted">Record the temperatures at 0 min, start the clock, and record the temperatures each time the clock pauses. The fall in temperature and the average rate of cooling of each beaker then appear here.</span>';
      Rs.forEach(function (R, ri) {
        var dt = R.t1 - R.t0, lines = [], i, j, same = 0, pairs = 0;
        h += (ri ? '<br><br>' : '') + '<b>Run ' + R.n + ', from ' + mins(R.t0) + ' to ' + mins(R.t1) + '.</b><br>';
        R.list.forEach(function (B) {
          h += 'Beaker ' + NM[B.i] + ' (' + desc(B.set) + '): ' + B.a.toFixed(1) + ' °C to ' + B.z.toFixed(1) + ' °C, a fall of <b>' + B.fall.toFixed(1) + ' °C</b>. Average rate of cooling = ' + B.fall.toFixed(1) + ' ÷ ' + parseFloat(dt.toFixed(1)) + ' = <b>' + B.rate.toFixed(2) + ' ' + UR + '</b>.<br>';
        });
        if (dt < 5) h += 'This run is short, so the falls are small compared with the reading error of ±0.5 °C. Carry on for 10 to 15 minutes.<br>';
        for (i = 0; i < R.list.length; i++) for (j = i + 1; j < R.list.length; j++) {
          var P = R.list[i], Q = R.list[j], d = diffs(P.set, Q.set), lo = P.fall <= Q.fall ? P : Q, hi = lo === P ? Q : P, gap = hi.fall - lo.fall, v, s;
          pairs++;
          if (!d.length) { same++; lines.push('Beakers ' + NM[P.i] + ' and ' + NM[Q.i] + ' were set up the same. Their falls differ by ' + gap.toFixed(1) + ' °C, which shows the size of the random error in this experiment.'); continue; }
          if (d.length !== 1) continue;
          v = d[0];
          s = 'Beakers ' + NM[P.i] + ' and ' + NM[Q.i] + ' differ only in the ' + VNAME[v] + '. ';
          if (gap < 0.99) {
            s += 'Their falls in temperature (' + P.fall.toFixed(1) + ' °C and ' + Q.fall.toFixed(1) + ' °C) are the same within the error of the readings, so this run does not show a difference.';
            if (v === 'surf' && P.set.ins !== 'none') s += ' That is expected: the insulation covers the surface of the beaker.';
            else if (v === 'shape' && P.set.lid) s += ' With the lids on there is very little evaporation, so the larger water surface has little effect.';
          } else {
            s += what(v, lo.set).replace(/^t/, 'T') + ' cooled more slowly than ' + what(v, hi.set) + ' (a fall of ' + lo.fall.toFixed(1) + ' °C against ' + hi.fall.toFixed(1) + ' °C)';
            s += v === 'ins' && lo.set.ins !== 'none' ? ', so ' + INS[lo.set.ins].name + ' is the better insulator here.' : '.';
            var ok = slower(v, lo.set, hi.set) && !(v === 'surf' && P.set.ins !== 'none') && !(v === 'shape' && P.set.lid);
            if (ok && !said[v]) { said[v] = 1; s += ' ' + WHY[v]; }
          }
          lines.push(s);
        }
        if (R.list.length > 1) {
          var best = R.list.slice().sort(function (p, q) { return p.fall - q.fall; });
          if (best[best.length - 1].fall - best[0].fall >= 0.99) h += 'Beaker ' + NM[best[0].i] + ' had the smallest fall in temperature, so it lost thermal energy at the lowest rate and was the best insulated. Beaker ' + NM[best[best.length - 1].i] + ' cooled fastest.<br>';
          if (lines.length) h += '<br><b>What the comparison shows.</b> ' + lines.join('<br>');
          if (same < pairs && lines.length === same) h += '<br>No two beakers in this run differ in one variable only, so it is not a fair test: you cannot tell which change caused the difference. In the next run, change one variable only.';
        }
      });
      /* why the curve gets less steep: use the fastest beaker of the latest run */
      var last = Rs[Rs.length - 1], F = last.list.slice().sort(function (p, q) { return q.fall - p.fall; })[0], tm = (last.t0 + last.t1) / 2, f1 = F.a - at(F.pts, tm), f2 = at(F.pts, tm) - F.z;
      h += '<br><br><b>Why the curve gets less steep.</b> ';
      if (F.pts.length >= 3 && f1 > f2 + 0.4) h += 'In beaker ' + NM[F.i] + ' the temperature fell ' + f1.toFixed(1) + ' °C in the first ' + mins((last.t1 - last.t0) / 2) + ' but only ' + f2.toFixed(1) + ' °C in the next ' + mins((last.t1 - last.t0) / 2) + '. ';
      h += 'As the water cools, the temperature difference between the water and the room (' + ROOM + ' °C) gets smaller. The smaller the temperature difference, the lower the rate at which thermal energy is transferred, so the temperature falls more slowly.';
      if (AL) {
        var o = '';
        Rs.forEach(function (R) {
          R.list.forEach(function (B) {
            var kinds = {}, pts = B.pts.filter(function (p) { return p.y > ROOM; }).map(function (p) { kinds[p.x] = 1; return { x: p.x, y: Math.log(p.y - ROOM) }; }), f = Object.keys(kinds).length >= 3 ? b.linfit(pts) : null;
            if (!f || !(f.m < 0)) return;
            o += 'Run ' + R.n + ', beaker ' + NM[B.i] + ': gradient = ' + f.m.toFixed(4) + ' min⁻¹, so k = <b>' + (-f.m).toFixed(4) + ' min⁻¹</b> (' + sci(-f.m / 60) + ' s⁻¹). Time for (θ − θR) to halve = ln 2 ÷ k = ' + (Math.LN2 / -f.m).toFixed(0) + ' min.<br>';
          });
        });
        h += '<br><br><b>Test for exponential decay.</b> ' + (o ? o + 'If the points for a beaker lie on a straight line, (θ − θR) falls exponentially with time, as Newton\'s law of cooling predicts. The beaker with the smallest k is the best insulated. Where the fall in temperature is small, the ±0.5 °C error in each reading gives a large scatter and a less certain value of k.' : 'Record the temperatures at three or more times. The gradient of each ln graph then gives the cooling constant k.');
      }
      return h;
    });

    /* touch the stop clock to start it */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); }
    b.hotspot({ x: 250, y: 6, w: 144, h: 56, tip: 'Touch to start the clock', onTap: function () { tapBtn('start'); } });
    b.work({ intro: 'Use your latest run. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'fall', q: 'Fall in temperature of the first beaker in your latest run', unit: '°C', dp: 1, tol: 0.03, abs: 0.1, need: 'Record the temperatures at the start and again later first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R && R.list && R.list[0] ? R.list[0].fall : null; }, how: 'Fall = first reading − last reading for that beaker.' },
      { id: 'rate', q: 'Average rate of cooling of that beaker', unit: UR, dp: 2, tol: 0.05, abs: 0.02, need: 'Record the temperatures at the start and again later first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R && R.list && R.list[0] ? R.list[0].rate : null; }, how: 'Average rate of cooling = fall in temperature ÷ time taken.' },
      { id: 'unc', q: 'Percentage uncertainty in that fall, taking each thermometer reading as ±0.5 °C', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record the temperatures at the start and again later first.', answer: function (rows) { var R = analyse(rows); R = R[R.length - 1]; return R && R.list && R.list[0] && R.list[0].fall > 0 ? 1 / R.list[0].fall * 100 : null; }, how: 'The fall is the difference of two readings, each ±0.5 °C, so it is uncertain by ±1 °C. Percentage = (1 ÷ fall) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The beakers did not all start at exactly the same temperature.', ok: 1, why: 'A hotter beaker cools faster, so the comparison is not fair.' },
        { t: 'The room temperature or draughts may change during the run.', ok: 1, why: 'The rate of cooling depends on the surroundings.' },
        { t: 'A fall of a few degrees is small compared with the ±0.5 °C reading uncertainty.', ok: 1, why: 'The percentage uncertainty in the fall is large.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Water was used.', ok: 0, why: 'Water is a sensible choice and not a source of uncertainty.' },
        { t: 'Three beakers were used at once.', ok: 0, why: 'Running them together keeps the surroundings the same.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Change one variable at a time and keep the others the same.', ok: 1, why: 'Only then can a difference be put down to that variable.' },
        { t: 'Use temperature sensors and a data logger.', ok: 1, why: 'Readings are more precise and taken at the same instant.' },
        { t: 'Carry on for longer so the falls are larger.', ok: 1, why: 'The percentage uncertainty in each fall is smaller.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Stir one beaker only.', ok: 0, why: 'Stirring changes the rate of cooling, so the test is no longer fair.' },
        { t: 'Use less water in the insulated beaker.', ok: 0, why: 'The volume must be kept the same for a fair comparison.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'The cooling of the water obeys dθ/dt = −k(θ − θR). Explain how a graph is used to test this and to find k.', a: 'The solution is θ − θR = (θ0 − θR)e^(−kt). Taking logs gives ln(θ − θR) = ln(θ0 − θR) − kt. Plot ln(θ − θR) on the y-axis against t on the x-axis. If the relation is correct the points lie on a straight line. The gradient is −k and the intercept is ln(θ0 − θR).', marks: 3 },
      { q: 'A thermometer is read to ±0.5 °C. Room temperature is 20.0 °C. Calculate the percentage uncertainty in (θ − θR) when θ = 25.0 °C, and explain what this means for the readings taken late in a long run.', a: 'θ − θR = 5.0 °C. Both temperatures have an uncertainty of ±0.5 °C, so the difference has an uncertainty of ±1.0 °C, which is 1.0 ÷ 5.0 × 100 = 20%. Near room temperature the percentage uncertainty in (θ − θR) is very large, so the late points on the ln graph are unreliable and scatter widely.', marks: 3 },
      { q: 'A beaker holds 0.20 kg of water (c = 4200 J kg⁻¹ K⁻¹). Its temperature is falling at 1.5 °C per minute. Calculate the rate at which the water is losing thermal energy.', a: 'Rate of loss of energy = mc × (rate of fall of temperature) = 0.20 × 4200 × (1.5 ÷ 60) = 21 W.', marks: 2 },
      { q: 'A student compares two insulating materials. State the variables that must be controlled, and explain why the starting temperatures must be the same.', a: 'Control the volume (mass) of water, the size, shape and surface of the beaker, the lid, the thickness of the insulation, and the room temperature and draughts. The rate of cooling depends on the temperature difference between the water and the room, so a beaker that starts hotter cools faster at first even if its insulation is no worse.', marks: 3 }
    ] : [
      { q: 'A student compares bubble wrap with cotton wool as insulation. State three things that must be kept the same to make it a fair test.', a: 'Any three from: the starting temperature of the water; the volume (mass) of water; the size, shape and surface of the beaker; lid or no lid on both; the thickness of the insulation; the room temperature and draughts; the time for which the cooling is measured.', marks: 3 },
      { q: 'Explain why a cooling curve becomes less steep as time goes on.', a: 'As the water cools, the temperature difference between the water and the room gets smaller. Thermal energy is transferred more slowly when the temperature difference is smaller, so the temperature falls more slowly and the curve becomes less steep. It levels off at room temperature.', marks: 2 },
      { q: 'Explain why putting a lid on a beaker of hot water reduces the rate of cooling so much.', a: 'Without a lid, water evaporates from the hot surface. The most energetic molecules escape, which takes a lot of thermal energy from the water. Warm air also rises from the surface by convection. The lid traps the vapour and the warm air, so much less energy is lost by evaporation and convection.', marks: 3 },
      { q: 'Two beakers are identical except that one has a dull black outside surface and the other is shiny. Both contain the same volume of water at 80 °C. State which cools faster and explain why.', a: 'The dull black beaker cools faster. Dull black surfaces are better emitters of infrared radiation than shiny surfaces, so the black beaker transfers thermal energy to the room by radiation at a higher rate.', marks: 2 }
    ]);
  }
});
})();
