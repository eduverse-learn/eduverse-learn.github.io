/* EduVerse lab: the Young modulus of a metal wire. A long thin wire is clamped at one end and passes over a
   pulley to a hanger. The student measures the diameter with a micrometer, the original length with a tape and
   the position of a marker on a fixed millimetre scale for each load. One wire is used at a time: the metal and
   length are locked once there are readings, and "Start again" fits a new wire. Copper passes its limit of
   proportionality at about 1 kg and snaps near 2 kg. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-young',
  title: 'Young modulus of a wire',
  papers: 'AS practical skills: Paper 3 (Cambridge) · Unit 3 (Edexcel)',
  aim: 'Measure the extension of a long thin wire under different loads, together with its diameter and original length, and find the Young modulus of the metal.',
  theory: 'Stress σ = F/A and strain ε = x/L, where x is the extension and L the original length. Up to the limit of proportionality the stress is proportional to the strain, and the Young modulus E = σ/ε = FL/(Ax). A graph of F against x is then a straight line with gradient EA/L, where A = πd²/4.',
  apparatus: ['long thin wire of copper, steel or brass (about 0.3 mm in diameter and 2 m to 3 m long)', 'G-clamp and two wooden blocks', 'bench pulley', 'hanger with 100 g and 0.5 kg slotted masses', 'marker (a tape flag) on the wire and a fixed millimetre scale', 'micrometer screw gauge', 'tape measure', 'safety goggles', 'tray of sand or a padded box'],
  method: ['Choose the metal and the length of the wire. The hanger alone keeps the wire taut and straight.', 'Measure the diameter d with the micrometer at four or more places along the wire. The lab uses the mean of your readings.', 'Measure the original length L, from the clamp to the marker, with the tape.', 'Record the scale reading of the marker with the hanger alone. Every extension x is measured from this reading.', 'Add a mass and record the new scale reading. Use 100 g masses for copper and 0.5 kg masses for steel or brass. Take readings for at least six loads.', 'Remove the masses and check that the marker goes back to its first reading.', 'In the table m is the mass added, F = mg, σ is the stress and ε is the strain. Plot F against x: the gradient of the straight part is EA/L, so E = gradient × L ÷ A.'],
  safety: ['Wear safety goggles. A stretched wire stores energy and can whip back if it snaps.', 'Put a tray of sand or a padded box under the masses, and keep your feet away from the space below them.', 'Use a long, thin wire so that the extension is large enough to measure.', 'Measure the diameter at several places and in two directions at right angles. Close the micrometer with its ratchet so that the wire is not squashed.', 'Look at the marker from directly above the scale to avoid parallax error.', 'Do not load the wire beyond its limit of proportionality: it will be permanently stretched.'],
  setup: function (b) {
    var C = b.col, A = b.art, G = 9.81, MAXG = 3000, NAMES = ['copper', 'steel', 'brass'];
    /* E and the limit of proportionality (lim) and breaking stress (uts) in Pa; d is the nominal diameter in mm */
    var MATS = {
      copper: { E: 1.2e11, d: 0.27, lim: 1.8e8, uts: 3.3e8, col: '#d08a4a', acc: '1.2' },
      steel: { E: 2.0e11, d: 0.25, lim: 1.2e9, uts: 1.6e9, col: '#aeb8c4', acc: '2.0' },
      brass: { E: 1.0e11, d: 0.32, lim: 4.5e8, uts: 5.5e8, col: '#d9b45a', acc: '1.0' }
    };
    var seed = newSeed(), mat = 'copper', Ln = 2.5, w = null, stack = [], pl = 0, jit = 0, broken = false, moving = false, warned = false, sDisp = 0, dShown = null, place = -1, gen = 0, inStats = false, S = null;
    function newSeed() { return 1 + Math.floor(b.rand(0, 99998)); }
    function h(i) { var x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); }
    function num(v) { return v != null && v !== '' && isFinite(v); }
    function sf(x, n) { if (!isFinite(x) || x === 0) return String(x); var d = n - 1 - Math.floor(Math.log(Math.abs(x)) / Math.LN10 + 1e-9); return d > 0 ? x.toFixed(d) : String(Math.round(x / Math.pow(10, -d)) * Math.pow(10, -d)); }
    /* the true wire: diameter, small differences between the six places measured, length from clamp to marker, marker position */
    function newWire() {
      var k = NAMES.indexOf(mat) * 300 + Math.round(Ln * 10) * 13, dv = [], mean = 0, i;
      for (i = 0; i < 6; i++) { dv.push((h(k + 2 + i) - 0.5) * 0.012); mean += dv[i] / 6; }
      for (i = 0; i < 6; i++) dv[i] -= mean;
      w = { d0: MATS[mat].d + (h(k + 1) - 0.5) * 0.016, dv: dv, L: Ln + (h(k + 9) - 0.5) * 0.008, s0: 110 + h(k + 10) * 50 };
      w.A = Math.PI * Math.pow(w.d0 * 1e-3, 2) / 4;
      stack = []; pl = 0; broken = false; moving = false; warned = false; dShown = null; place = -1; jit = b.noise(0.07); sDisp = w.s0 + jit;
    }
    function loadG() { var t = 0; stack.forEach(function (x) { t += x; }); return t; }
    function setMM() { return pl * w.L * 1000; }
    function target() { return w.s0 + (loadG() / 1000 * G / w.A / MATS[mat].E + pl) * w.L * 1000 + jit; }
    /* what the student has measured so far. Calculated columns call this, so it must not call itself through b.rows(). */
    function stats() {
      if (inStats) return null;
      var rs; inStats = true; try { rs = b.rows(); } finally { inStats = false; }
      var ds = [], Ls = [], z = null, o = { rows: rs.length };
      rs.forEach(function (r) { if (num(r.d)) ds.push(+r.d); if (num(r.L)) Ls.push(+r.L); if (z == null && num(r.s) && num(r.m) && +r.m === 0 && !r.nl) z = +r.s; });
      function mean(a) { var t = 0; a.forEach(function (x) { t += x; }); return a.length ? t / a.length : null; }
      o.n = ds.length; o.d = mean(ds); o.L = mean(Ls); o.z = z;
      o.dHalf = ds.length ? (Math.max.apply(null, ds) - Math.min.apply(null, ds)) / 2 : 0;
      o.A = o.d ? Math.PI * Math.pow(o.d * 1e-3, 2) / 4 : null;
      return o;
    }
    newWire();
    function ids() { return { mat: mat, Ln: Ln, sd: seed }; }
    function row(o) { var r = ids(), k; for (k in o) r[k] = o[k]; return r; }

    b.stageSize(640, 410);
    var cMat = b.control({ id: 'mat', label: 'Metal of the wire', type: 'select', options: [['copper', 'copper'], ['steel', 'steel'], ['brass', 'brass']], value: 'copper', onChange: function (v) { if (MATS[v]) { mat = v; newWire(); sync(); } } });
    var cLen = b.control({ id: 'len', label: 'Length of wire (approximate)', type: 'range', min: 2, max: 3, step: 0.1, value: 2.5, unit: 'm', dp: 1, onChange: function (v) { Ln = v; newWire(); sync(); } });
    var rLoad = b.readout('Mass on the hanger');

    function micrometer(g, px, py) {
      var pw = 294, ph = 196, yc = py + 92, x0 = px + 84, edge, k, v, y;
      A.rect(g, px, py, pw, ph, '#0d1117', 'rgba(181,140,255,.55)', 8);
      A.label(g, 'Micrometer screw gauge' + (dShown != null ? ': place ' + (place + 1) + ' of 6' : ''), px + pw / 2, py + 15, { align: 'center', size: 11, color: C.violet });
      if (dShown == null) { A.label(g, 'Press “Measure the diameter” to close\nthe micrometer on the wire.', px + pw / 2, yc - 6, { align: 'center' }); return; }
      edge = x0 + dShown * 50;
      A.rect(g, px + 14, yc - 10, 12, 20, C.metal); A.circle(g, px + 30.5, yc, 4, MATS[mat].col); A.rect(g, px + 35, yc - 6, 31, 12, C.metal);
      A.label(g, 'wire', px + 30, yc - 20, { align: 'center', size: 10 });
      A.rect(g, px + 66, yc - 26, edge - px - 66, 52, '#1a212b', C.rim);
      for (k = 0; x0 + k * 25 < edge - 1; k++) { if (k % 2) A.line(g, [[x0 + k * 25, yc], [x0 + k * 25, yc + 7]], C.ink, 1); else { A.line(g, [[x0 + k * 25, yc], [x0 + k * 25, yc - 9]], C.ink, 1.2); A.label(g, k / 2, x0 + k * 25, yc - 16, { align: 'center', size: 10, color: C.ink }); } }
      g.save(); g.beginPath(); g.moveTo(edge, yc - 46); g.lineTo(edge + 16, yc - 60); g.lineTo(edge + 134, yc - 60); g.lineTo(edge + 134, yc + 60); g.lineTo(edge + 16, yc + 60); g.lineTo(edge, yc + 46); g.closePath(); g.fillStyle = '#232b36'; g.fill(); g.strokeStyle = C.rim; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; for (k = 0; k < 9; k++) { g.beginPath(); g.moveTo(edge + 62 + k * 8, yc - 59); g.lineTo(edge + 62 + k * 8, yc + 59); g.stroke(); }
      v = (dShown % 0.5) / 0.01; g.font = '10px "JetBrains Mono", monospace'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.strokeStyle = C.ink;
      for (k = Math.floor(v) - 6; k <= Math.ceil(v) + 6; k++) { y = yc - (k - v) * 8; if (Math.abs(y - yc) > 42) continue; g.lineWidth = k % 5 ? 1 : 1.4; g.beginPath(); g.moveTo(edge + 1, y); g.lineTo(edge + (k % 5 ? 9 : 15), y); g.stroke(); if (k % 5 === 0) g.fillText(String(((k % 50) + 50) % 50), edge + 21, y); }
      g.restore();
      A.line(g, [[px + 70, yc], [edge, yc]], C.teal, 1.6);
      A.label(g, 'sleeve / mm', px + 14, yc + 38, { size: 10 }); A.label(g, 'thimble', edge + 75, yc + 70, { align: 'center', size: 10 });
      A.label(g, 'One turn of the thimble = 0.50 mm = 50 divisions', px + pw / 2, py + ph - 14, { align: 'center', size: 10.5 });
    }
    var hov = '';
    b.scene({ bench: false });
    b.draw(function (g) {
      var M = MATS[mat], wy = 104, by = 126, mx = 370 + sDisp / 300 * 140, y = 164, i;
      /* the floor, and a bench with a top face, a front edge and two legs */
      A.rect(g, 0, 388, 640, 22, A.grad(g, 0, 388, 0, 410, [[0, '#2a2420'], [1, '#141110']])); A.line(g, [[0, 388], [640, 388]], 'rgba(235,195,145,.14)', 1.4);
      A.shadow(g, 286, 392, 280, 8, .35);
      A.rect(g, 30, by + 10, 9, 262, A.grad(g, 30, 0, 39, 0, [[0, '#a07c50'], [.4, '#7a5c38'], [1, '#3d2c18']])); A.rect(g, 514, by + 10, 9, 262, A.grad(g, 514, 0, 523, 0, [[0, '#a07c50'], [.4, '#7a5c38'], [1, '#3d2c18']]));
      g.save(); g.fillStyle = A.grad(g, 0, by - 14, 0, by, [[0, '#8f6e46'], [1, '#b98d57']]); g.beginPath(); g.moveTo(22, by); g.lineTo(44, by - 14); g.lineTo(554, by - 14); g.lineTo(532, by); g.closePath(); g.fill(); g.restore();
      A.rect(g, 22, by, 510, 11, A.grad(g, 0, by, 0, by + 11, [[0, '#d9b57c'], [.2, '#a8804d'], [1, '#5f4526']])); A.line(g, [[22, by + .5], [532, by + .5]], 'rgba(255,235,200,.45)', 1);
      A.label(g, 'bench', 60, by + 26, { size: 10 });
      /* G-clamp and wooden blocks */
      A.wire(g, [[49, 90], [49, 80], [24, 80], [24, 146], [49, 146], [49, 136]], '#9aa6b1', 4);
      A.block(g, 34, 90, 30, 12, '#a8804d'); A.block(g, 34, 106, 30, 20, '#a8804d');
      A.leader(g, 'wooden blocks in a G-clamp', 80, 34, 52, 88);
      /* fixed scale, pulley, tray */
      A.ruler(g, 370, wy + 2, 140, { max: 300, major: 50, minor: 10 });
      A.label(g, 'fixed scale / mm', 440, by + 21, { align: 'center', size: 11 });
      A.rect(g, 528, 108, 16, 8, A.metal(g, 0, 108, 0, 116)); A.ball(g, 546, 116, 12, '#6d7a85'); A.circle(g, 546, 116, 8, null, 'rgba(0,0,0,.35)'); A.circle(g, 546, 116, 2.4, '#e3e9ee');
      A.leader(g, 'pulley', 584, 84, 553, 105);
      A.box3(g, 524, 386, 68, 12, { d: 8, color: '#3b4650' }); A.label(g, 'tray', 600, 392, { size: 11 });
      if (broken) {
        A.line(g, [[64, wy], [150, wy + 6], [232, by - 2], [262, by - 1]], M.col, 1.6);
        A.rect(g, 540, 380, 36, 4, C.metal); A.mass(g, 548, 369, 40, 11, ''); A.mass(g, 566, 358, 34, 11, '');
        A.label(g, 'The wire has snapped. The masses fell into the tray.', 300, 160, { align: 'center', color: C.bad });
      } else {
        /* the wire, with a break to show that it is much longer than drawn */
        A.line(g, [[64, wy + 2], [210, wy + 2]], 'rgba(0,0,0,.45)', 2); A.line(g, [[222, wy + 2], [546, wy + 2]], 'rgba(0,0,0,.45)', 2);
        A.line(g, [[64, wy], [210, wy]], M.col, 2); A.line(g, [[222, wy], [546, wy]], M.col, 2); A.line(g, [[64, wy - .8], [210, wy - .8]], 'rgba(255,255,255,.35)', .8); A.line(g, [[222, wy - .8], [546, wy - .8]], 'rgba(255,255,255,.35)', .8);
        A.line(g, [[207, wy + 7], [213, wy - 7]], C.dim, 1.2); A.line(g, [[219, wy + 7], [225, wy - 7]], C.dim, 1.2);
        g.save(); g.strokeStyle = M.col; g.lineWidth = 1.6; g.beginPath(); g.arc(546, 116, 12, -Math.PI / 2, 0); g.stroke(); g.restore();
        A.line(g, [[558, 116], [558, 158]], M.col, 1.6);
        A.label(g, mat + ' wire', 132, wy - 13, { align: 'center', size: 11, color: M.col });
        /* original length */
        A.line(g, [[64, 60], [64, 72]], C.dim, 1); A.line(g, [[mx, 60], [mx, 72]], C.dim, 1);
        A.arrow(g, (64 + mx) / 2, 66, 66, 66, C.dim, 1); A.arrow(g, (64 + mx) / 2, 66, mx - 2, 66, C.dim, 1);
        A.label(g, S && S.L != null ? 'original length L = ' + S.L.toFixed(3) + ' m' : 'original length L (clamp to marker)', (64 + mx) / 2, 53, { align: 'center', size: 11, color: S && S.L != null ? C.ink : C.dim });
        /* marker */
        A.line(g, [[mx, wy - 10], [mx, wy + 4]], C.gold, 2); g.save(); g.fillStyle = C.gold; g.beginPath(); g.moveTo(mx, wy - 10); g.lineTo(mx + 9, wy - 14); g.lineTo(mx, wy - 18); g.closePath(); g.fill(); g.restore();
        A.leader(g, 'marker', mx + 30, 84, mx + 5, wy - 12, { color: C.gold });
        /* hanger and masses */
        if (hov === 'hang') { g.save(); g.shadowColor = C.gold; g.shadowBlur = 14; A.rect(g, 528, 150, 60, Math.max(30, 22 + stack.length * 12), 'rgba(240,180,41,.05)', C.gold, 6); g.restore(); }
        A.mass(g, 558, 158, 36, 4, '');
        for (i = 0; i < stack.length; i++) { if (stack[i] >= 500) { A.mass(g, 558, y, 44, 11, ''); y += 12; } else { A.mass(g, 558, y, 32, 4, ''); y += 5; } }
        /* spare masses on the bench: the student picks one up by touching it */
        if (hov === 'm500' || hov === 'm100') { g.save(); g.shadowColor = C.gold; g.shadowBlur = 14; A.rect(g, hov === 'm500' ? 244 : 300, 106, hov === 'm500' ? 52 : 44, 22, 'rgba(240,180,41,.06)', C.gold, 5); g.restore(); }
        A.mass(g, 270, 115, 44, 11, '0.5 kg'); A.mass(g, 322, 122, 32, 4, ''); A.mass(g, 322, 117, 32, 4, ''); A.mass(g, 322, 112, 32, 4, '');
        A.label(g, 'touch a spare mass to add it', 222, 150, { align: 'center', size: 11, color: C.gold });
        A.label(g, 'hanger\n+ masses', 586, 166, { size: 11 });
        if (dShown != null) { var ix = [100, 160, 250, 310, 180, 340][place]; A.line(g, [[ix - 5, wy - 7], [ix - 5, wy + 9], [ix + 5, wy + 9], [ix + 5, wy - 7]], C.violet, 2.2); A.line(g, [[ix, wy + 10], [ix, 178]], 'rgba(181,140,255,.45)', 1, [3, 4]); }
        A.zoom(g, 56, 196, { value: sDisp, minor: 1, major: 10, unit: 'mm', title: 'Marker on the scale', w: 120, h: 190, divs: 20, color: C.gold });
      }
      micrometer(g, 210, 178);
      if (g.canvas) g.canvas.style.cursor = hov ? 'pointer' : 'default';
    });
    b.onPointer(function (x, y, kind) {
      var h = broken ? '' : x >= 244 && x <= 296 && y >= 100 && y <= 132 ? 'm500' : x >= 300 && x <= 344 && y >= 100 && y <= 132 ? 'm100' : x >= 526 && x <= 592 && y >= 146 && y <= 300 ? 'hang' : '';
      if (kind === 'move') { if (h !== hov) { hov = h; b.redraw(); } return; }
      if (kind !== 'down' || !h) return;
      if (h === 'm500') add(500); else if (h === 'm100') add(100); else if (stack.length) rem.click(); else b.note('The hanger has no masses on it yet. Touch a spare mass on the bench to add one.');
    });

    function snap() { broken = true; stack = []; moving = false; gen++; b.note('The wire has snapped. This is why you wear safety goggles and keep a tray under the masses. Your readings are still in the table. Press “Start again” to fit a new wire.', 'bad'); }
    function applyLoad() {
      var M = MATS[mat], sig = loadG() / 1000 * G / w.A, u = sig / M.lim - 1, from = sDisp, to, my = ++gen;
      if (u > 0) pl = Math.max(pl, 0.012 * Math.pow(u, 1.6));
      if (sig >= M.uts) { snap(); return; }
      jit = b.noise(0.07); to = target(); moving = true;
      b.tween(420, function (k) { if (my !== gen) return; sDisp = from + (to - from) * (1 - Math.pow(1 - k, 2)); }, function () { if (my !== gen) return; sDisp = to; moving = false; b.redraw(); });
      if (setMM() > 0.25 && !warned) { warned = true; b.note('The marker moved much further for this load than for the ones before. The wire has passed its limit of proportionality: it no longer obeys Hooke’s law and it will not return to its original length. Readings from here on are plotted, but they are left out of the best-fit line.', 'gold'); }
    }
    function add(gm) {
      if (broken || moving) return;
      if (S.z == null) { b.note('Record the scale reading with the hanger alone before you add a mass. Every extension is measured from this reading.', 'bad'); return; }
      if (loadG() + gm > MAXG) { b.note('The hanger is full. It holds 3.0 kg.', 'gold'); return; }
      b.note(''); stack.push(gm); applyLoad(); sync();
    }
    b.action('Measure the diameter', function () {
      place = (place + 1) % 6; dShown = w.d0 + w.dv[place] + b.noise(0.0015);
      b.record(row({ d: Math.round(dShown * 100) / 100 }));
      b.note('The micrometer is at place ' + (place + 1) + ' of 6' + (place % 2 ? ', turned through 90°' : '') + '. Take readings at four or more places: the wire is not perfectly uniform.');
    }, { id: 'diam' });
    b.action('Measure the length', function () {
      if (broken) return;
      if (loadG() > 0) { b.note('Measure the original length with only the hanger on the wire, before you add any masses.', 'gold'); return; }
      b.record(row({ L: Math.round((w.L + b.noise(0.001)) * 1000) / 1000 }));
      b.note('Length from the clamp to the marker recorded. The tape measure reads to the nearest millimetre.');
    }, { id: 'length' });
    var add1 = b.action('Add 100 g', function () { add(100); }, { id: 'add100' });
    var add5 = b.action('Add 0.5 kg', function () { add(500); }, { id: 'add500' });
    var rem = b.action('Remove a mass', function () { if (broken || moving || !stack.length) return; stack.pop(); applyLoad(); sync(); }, { id: 'remove' });
    var rec = b.action('Record the scale reading', function () {
      if (broken || moving) return;
      var m = loadG() / 1000, nl = setMM() > 0.25;
      if (S.z == null && nl) { b.note('This wire has been stretched past its limit of proportionality, so it cannot give a new starting reading. Press “Start again” to fit a new wire.', 'bad'); return; }
      if (S.z == null && m > 0) { b.note('There is no reading for the hanger alone. Remove the masses and record that reading first: every extension is measured from it.', 'bad'); return; }
      b.record(row({ m: m, s: Math.round(sDisp * 2) / 2, nl: nl ? 1 : 0, reg: nl ? 'beyond the limit of proportionality' : 'straight-line region', pe: pl }));
      if (nl && m === 0) b.note('The marker has not gone back to its first reading. The wire is permanently stretched.', 'gold');
      else if (!nl && !warned) b.note(m === 0 ? 'Reading with the hanger alone recorded. Now add a mass.' : '');
    }, { gold: true, id: 'record' });
    function sync() {
      S = stats() || S;
      var locked = (S && S.rows > 0) || stack.length > 0 || broken;
      cMat.disable(locked); cLen.disable(locked);
      add1.disabled = add5.disabled = rec.disabled = broken; rem.disabled = broken || !stack.length;
      rLoad.set((loadG() / 1000).toFixed(1) + ' kg');
    }

    b.table({ columns: [
      { id: 'd', head: 'd / mm', dp: 2, read: { tol: 0.01, hint: 'Add the sleeve reading (0 mm here: no 0.5 mm line is uncovered) to the thimble division that lines up with the datum line, × 0.01 mm.' } },
      { id: 'L', head: 'L / m', dp: 3 },
      { id: 'm', head: 'm / kg', dp: 1 },
      { id: 'F', head: 'F / N', dp: 2, calc: function (r) { return num(r.m) ? r.m * G : NaN; } },
      { id: 's', head: 'Scale / mm', dp: 1, read: { tol: 0.5, hint: 'Each small division is 1 mm. Read where the marker line crosses the scale, to the nearest 0.5 mm.' } },
      { id: 'x', head: 'x / mm', dp: 1, calc: function (r) { var o = num(r.s) && num(r.m) ? stats() : null; return o && o.z != null ? r.s - o.z : NaN; } },
      { id: 'st', head: 'σ / MPa', dp: 1, calc: function (r) { var o = num(r.m) ? stats() : null; return o && o.A ? r.m * G / o.A / 1e6 : NaN; } },
      { id: 'e', head: 'ε / 10⁻³', dp: 2, calc: function (r) { var o = num(r.x) ? stats() : null; return o && o.L ? r.x / o.L : NaN; } }
    ], empty: 'No readings yet. Measure the diameter d and the length L, record the scale reading with the hanger alone, then add masses and record the scale reading for each load.' });
    b.graph({ title: 'Graph of stress against strain (all readings)', x: 'e', y: 'st', xLabel: 'strain ε / 10⁻³', yLabel: 'stress σ / MPa', fit: 'none', series: 'reg' });
    b.graph({ title: 'Graph of force against extension (straight-line region)', x: 'x', y: 'F', xLabel: 'extension x / mm', yLabel: 'force F / N', fit: 'linear', filter: function (r) { return !r.nl; } });
    b.conclusion(function (rows, fits) {
      var o = stats(), f = fits && fits[1], need = [], M, name, lin, out, nOut = 0, E, diff, pd, pg = null, pL, sxx = 0, ssr = 0, mxb = 0, f2;
      if (!o) return '';
      rows.forEach(function (r) { if (r.nl && num(r.m)) nOut++; });
      if (!o.n) need.push('the diameter of the wire'); if (o.L == null) need.push('the original length'); if (o.z == null) need.push('the scale reading with the hanger alone');
      if (!f || !(f.m > 0)) need.push(nOut && o.z == null ? 'a new wire (this one is permanently stretched)' : 'scale readings for three or more loads that give different extensions');
      if (need.length) return '<span class="muted">To find the Young modulus you still need: ' + need.join('; ') + '.</span>';
      name = MATS[rows[0].mat] ? rows[0].mat : mat; M = MATS[name];
      lin = rows.filter(function (r) { return !r.nl && isFinite(r.x) && isFinite(r.F); });
      E = f.m * 1e3 * o.L / o.A; diff = (E - M.E) / M.E * 100;
      out = 'Mean diameter d = ' + o.d.toFixed(3) + ' mm (' + o.n + ' reading' + (o.n === 1 ? '' : 's') + '), so A = πd²/4 = ' + (o.A * 1e8).toFixed(2) + ' × 10⁻⁸ m². Original length L = ' + o.L.toFixed(3) + ' m.<br>' +
        'Gradient of F against x = <b>' + sf(f.m, 3) + ' N mm⁻¹</b> = ' + sf(f.m, 3) + ' × 10³ N m⁻¹. The gradient is EA/L, so E = gradient × L ÷ A = ' + sf(f.m, 3) + ' × 10³ × ' + o.L.toFixed(3) + ' ÷ (' + (o.A * 1e8).toFixed(2) + ' × 10⁻⁸) = <b>' + (E / 1e11).toFixed(2) + ' × 10¹¹ Pa</b>. ' +
        'The accepted value for ' + name + ' is about ' + M.acc + ' × 10¹¹ Pa: yours is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' it.';
      f2 = b.linfit(lin.filter(function (r) { return isFinite(r.e) && isFinite(r.st); }).map(function (r) { return { x: r.e, y: r.st }; }));
      if (f2) out += ' The straight part of your stress against strain graph has gradient ' + sf(f2.m, 3) + ' MPa per 10⁻³ of strain = ' + (f2.m / 100).toFixed(2) + ' × 10¹¹ Pa, which is the same quantity.';
      if (nOut) out += ' ' + nOut + ' reading' + (nOut === 1 ? '' : 's') + ' beyond the limit of proportionality ' + (nOut === 1 ? 'was' : 'were') + ' left out of the line.';
      /* percentage uncertainties */
      pd = Math.max(0.01, o.dHalf) / o.d * 100; pL = 0.001 / o.L * 100;
      lin.forEach(function (r) { mxb += r.x / lin.length; });
      lin.forEach(function (r) { sxx += Math.pow(r.x - mxb, 2); ssr += Math.pow(r.F - f.m * r.x - f.c, 2); });
      if (lin.length >= 5 && sxx > 0) pg = Math.sqrt(ssr / (lin.length - 2) / sxx) / f.m * 100;
      out += '<br>Uncertainty: the diameter is known to ±' + Math.max(0.01, o.dHalf).toFixed(2) + ' mm, which is ' + pd.toFixed(1) + '% of ' + o.d.toFixed(3) + ' mm. A depends on d², so this gives ' + (2 * pd).toFixed(1) + '% in A and in E. ' +
        (pg != null ? 'The scatter of your points about the line gives about ' + (pg < 0.1 ? 'less than 0.1' : pg.toFixed(1)) + '% in the gradient. ' : 'Take readings for five or more loads to judge the uncertainty in the gradient. ') +
        'The length (±1 mm) gives only ' + pL.toFixed(2) + '%. ' +
        (pg != null && pg > 2 * pd ? 'Here the gradient is the biggest source of uncertainty, because each scale reading is only good to ±0.5 mm. Use more loads or a longer wire.' : 'The diameter is the biggest source of uncertainty.') +
        (pg != null ? ' Adding the percentages gives ' + (2 * pd + pg + pL).toFixed(0) + '%, so E = (' + (E / 1e11).toFixed(2) + ' ± ' + (E / 1e11 * (2 * pd + pg + pL) / 100).toFixed(2) + ') × 10¹¹ Pa.' : '');
      if (o.n < 3) out += ' <span class="muted">Take at least three or four diameter readings at different places.</span>';
      return out;
    }, { hide: true, when: function (rows) { var o = stats(), f = fitFx(rows); return !!(o && o.n && o.L != null && o.z != null && f && f.m > 0); } });
    /* the straight-line region of F against x: what the student's own working is checked against */
    function fitFx(rows) { var pts = [], kinds = {}; rows.forEach(function (r) { if (!r.nl && isFinite(r.x) && isFinite(r.F)) { pts.push({ x: r.x, y: r.F }); kinds[(+r.x).toFixed(3)] = 1; } }); return Object.keys(kinds).length >= 3 ? b.linfit(pts) : null; }
    b.work({ intro: 'Use your graph of force against extension (straight-line region). Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your F against x line', unit: 'N mm⁻¹', dp: 2, tol: 0.06, need: 'Record the scale reading for three or more loads first.', answer: function (rows) { var f = fitFx(rows); return f && f.m > 0 ? f.m : null; }, how: 'Gradient = change in F ÷ change in x, from two points far apart on the straight part of the line.' },
      { id: 'E', q: 'Young modulus of the wire, from your gradient, your mean diameter and your length', unit: '× 10¹¹ Pa', dp: 2, tol: 0.07, need: 'You need the diameter, the original length and scale readings for three or more loads.', answer: function (rows) { var o = stats(), f = fitFx(rows); return o && o.A && o.L != null && f && f.m > 0 ? f.m * 1e3 * o.L / o.A / 1e11 : null; }, how: 'E = stress ÷ strain = FL ÷ (Ax), so E = gradient × L ÷ A. Change the gradient to N m⁻¹ (× 1000) and use A = πd²/4 in m².' },
      { id: 'unc', q: 'Percentage uncertainty in the cross-sectional area, taking the uncertainty in your mean diameter as ±0.01 mm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Measure the diameter of the wire first.', answer: function () { var o = stats(); return o && o.d ? 0.01 / o.d * 200 : null; }, how: 'A depends on d², so the percentage uncertainty in A is twice that in d: 2 × (0.01 ÷ d) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The extension is small, so reading the marker to ±0.5 mm is a large percentage uncertainty.', ok: 1, why: 'This is why a long wire is used.' },
        { t: 'The diameter is very small, and its percentage uncertainty is doubled in the area.', ok: 1, why: 'The diameter is usually the largest source of uncertainty in E.' },
        { t: 'The wire may not be uniform along its length.', ok: 1, why: 'One diameter reading would not represent the whole wire.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The masses are too heavy to lift.', ok: 0, why: 'This is not a source of uncertainty in the result.' },
        { t: 'The wire is too long.', ok: 0, why: 'A long wire gives a larger extension, which is easier to measure.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Measure the diameter with a micrometer at several places and in two directions, and take the mean.', ok: 1, why: 'It allows for a wire that is not uniform or round.' },
        { t: 'Use a longer, thinner wire to give a larger extension for the same load.', ok: 1, why: 'The percentage uncertainty in the extension falls.' },
        { t: 'Use a vernier scale or a travelling microscope to read the extension.', ok: 1, why: 'It reads to 0.1 mm or better.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Load the wire until it breaks to get more readings.', ok: 0, why: 'Readings beyond the limit of proportionality cannot be used to find E.' },
        { t: 'Use a thicker wire.', ok: 0, why: 'A thicker wire stretches less, so the extension is harder to measure.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why the wire used is long and thin.', a: 'For a given stress the strain is fixed, so a longer wire gives a larger extension, which has a smaller percentage uncertainty when read on the scale. A thin wire has a small cross-sectional area, so a modest load gives a large enough stress to produce a measurable extension.', marks: 2 },
      { q: 'The diameter of a wire is (0.27 ± 0.01) mm. Calculate the percentage uncertainty in its cross-sectional area, and explain why the diameter is measured at several places.', a: 'Percentage uncertainty in d = 0.01 ÷ 0.27 × 100 = 3.7%. A = πd²/4 depends on d², so the percentage uncertainty in A is 2 × 3.7% = 7.4%. The wire may not be uniform or perfectly round, so readings at several places and in directions at right angles are averaged.', marks: 3 },
      { q: 'For a copper wire the graph of F against x curves at large loads, and the marker does not go back to its first reading when the masses are removed. Explain these observations.', a: 'The wire has been loaded beyond its limit of proportionality, so the extension is no longer proportional to the force and the graph curves. It has also passed its elastic limit: the deformation is plastic, so the wire is permanently stretched. Only the straight part of the graph is used to find E.', marks: 3 },
      { q: 'A steel wire of length 2.50 m and diameter 0.25 mm supports a load of 20 N. Calculate its extension. (E for steel = 2.0 × 10¹¹ Pa)', a: 'A = πd²/4 = π × (0.25 × 10⁻³)² ÷ 4 = 4.9 × 10⁻⁸ m². x = FL ÷ (EA) = (20 × 2.50) ÷ (2.0 × 10¹¹ × 4.9 × 10⁻⁸) = 5.1 × 10⁻³ m = 5.1 mm.', marks: 3 }
    ]);

    /* readings restored from the device: fit the same wire again, with any permanent stretch it already had */
    var old = b.rows(), last = old[old.length - 1];
    if (last && MATS[last.mat] && last.Ln >= 2 && last.Ln <= 3 && last.sd > 0) { seed = last.sd; mat = last.mat; Ln = +last.Ln; cMat.set(mat); cLen.set(Ln); }
    newWire();
    old.forEach(function (r) { if (num(r.pe) && +r.pe > pl) pl = +r.pe; });
    if (setMM() > 0.25) warned = true;
    sDisp = target();
    sync();
    b.onChange = function () { sync(); b.redraw(); };
    b.onReset(function () { gen++; seed = newSeed(); newWire(); b.note(''); sync(); });
  }
});
})();
