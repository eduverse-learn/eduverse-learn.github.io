/* EduVerse lab: vitamin C with DCPIP. The student runs a liquid from a burette into 1.0 cm³ of blue DCPIP until the
   blue colour has just gone, first with a vitamin C standard and then with fruit juices. One table row for each
   liquid holds its three volumes, so a new reading is merged into the row of its liquid (see sync and rebuild).
   A Level adds a dilution series of the standard and a calibration graph of volume against 1/concentration. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-dcpip',
  title: 'Vitamin C with DCPIP',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills, and Edexcel IAL core practical' },
  aim: {
    o: 'Use DCPIP to compare the vitamin C content of fruit juices with a vitamin C solution of known concentration, and find the effect of boiling a juice.',
    a: 'Find the concentration of vitamin C in fruit juices by titration against DCPIP, using a dilution series of a standard solution to draw a calibration graph, and find the effect of boiling a juice.'
  },
  theory: {
    o: 'DCPIP is a blue dye. Vitamin C (ascorbic acid) is a reducing agent: it reduces DCPIP to a colourless substance. The more vitamin C a liquid contains, the smaller the volume needed to decolourise a fixed volume of DCPIP. Concentration of vitamin C in a juice = (volume of standard ÷ volume of juice) × concentration of the standard.',
    a: 'Ascorbic acid reduces blue DCPIP to a colourless form. A fixed volume of DCPIP is decolourised by a fixed mass m of vitamin C, so the volume needed is V = m ÷ c. A graph of V against 1/c for known concentrations is a straight line through the origin with gradient m, and the concentration of an unknown is c = m ÷ V.'
  },
  apparatus: {
    o: ['DCPIP solution, 0.1%', 'vitamin C (ascorbic acid) solution, 1.0 mg/cm³ (0.1%)', 'fresh orange, lemon, carton orange and apple juice, blackcurrant squash and boiled orange juice', 'burette with 0.1 cm³ divisions, and a stand', '1 cm³ syringe to measure the DCPIP', 'boiling tubes and a white tile'],
    a: ['DCPIP solution, 0.1%', 'vitamin C (ascorbic acid) solution, 1.0 mg cm⁻³ (0.1%), and dilutions of it: 0.8, 0.6, 0.4 and 0.2 mg cm⁻³', 'fresh orange, lemon, carton orange and apple juice, blackcurrant squash and boiled orange juice', 'burette with 0.1 cm³ divisions, and a stand', '1 cm³ syringe to measure the DCPIP', 'boiling tubes and a white tile']
  },
  method: {
    o: [
      'Start with the vitamin C standard in the burette. The burette is filled to the 0.00 cm³ mark each time, so its reading is the volume you have added.',
      'The boiling tube holds 1.0 cm³ of blue DCPIP solution, in front of a white tile.',
      'Run the liquid into the tube and shake gently after each addition. Add one drop at a time when the blue colour is nearly gone.',
      'Stop at the first drop that removes the blue colour. With acidic juices the DCPIP may turn purple or pink before its colour goes: the end point is when the mixture is colourless, or only the colour of the juice.',
      'Read the burette and record the volume. Set up a fresh tube and repeat until you have three volumes for the liquid.',
      'Do the same with each juice. Vitamin C in the juice = (volume of standard ÷ volume of juice) × 1.0 mg/cm³.'
    ],
    a: [
      'Start with the 1.0 mg cm⁻³ vitamin C standard in the burette. The burette is filled to the 0.00 cm³ mark each time, so its reading is the volume you have added.',
      'The boiling tube holds 1.0 cm³ of blue DCPIP solution, in front of a white tile.',
      'Run the liquid into the tube and shake gently after each addition. Add one drop at a time when the blue colour is nearly gone.',
      'Stop at the first drop that removes the blue colour. With acidic juices the DCPIP may turn purple or pink before its colour goes: the end point is when the mixture is colourless, or only the colour of the juice.',
      'Read the burette and record the volume. Set up a fresh tube and repeat until you have three volumes for the liquid.',
      'Repeat with the diluted standards (0.8, 0.6, 0.4 and 0.2 mg cm⁻³). The mean volume is plotted against 1/concentration to give a calibration graph.',
      'Titrate each juice in the same way and use the gradient of the calibration graph to find its concentration of vitamin C.'
    ]
  },
  safety: [
    'Shake the tube gently. Hard shaking mixes in air, and oxygen turns the reduced DCPIP blue again, so too much juice is needed.',
    'Use the same volume and the same concentration of DCPIP in every tube.',
    'Add single drops near the end point. Extra drops after the end point change nothing you can see, but they make the volume too large.',
    'Rinse the burette with the next liquid before you fill it.',
    'DCPIP stains skin and clothes. Wear eye protection, and never taste food or drink in a laboratory.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a', U = AL ? 'mg cm⁻³' : 'mg/cm³';
    var DROP = 0.05, MASS = 1.0;                       /* 1.0 mg of vitamin C decolourises 1.0 cm³ of this DCPIP */
    var BLUE = [40, 82, 214], PINK = [226, 72, 150], TILE = [243, 244, 239], SLOTS = ['V1', 'V2', 'V3'];
    /* c is the true vitamin C content in mg per cm³; rgb and tint give the colour of the liquid; acid sets how pink the DCPIP turns */
    var S = [{ k: 'std', name: 'Vitamin C standard, 1.0 ' + U, short: 'vitamin C standard\n1.0 ' + U, c: 1, std: 1, rgb: [255, 255, 255], tint: 0, acid: 0.12 }];
    if (AL) [0.8, 0.6, 0.4, 0.2].forEach(function (c) { S.push({ k: 'std' + c * 10, name: 'Vitamin C standard, ' + c.toFixed(1) + ' ' + U, short: 'vitamin C standard\n' + c.toFixed(1) + ' ' + U, c: c, std: 1, rgb: [255, 255, 255], tint: 0, acid: 0.1 }); });
    S = S.concat([
      { k: 'orange', name: 'Fresh orange juice', short: 'fresh orange juice', c: 0.50, rgb: [245, 150, 30], tint: 0.62, acid: 0.5 },
      { k: 'lemon', name: 'Fresh lemon juice', short: 'fresh lemon juice', c: 0.46, rgb: [236, 222, 120], tint: 0.42, acid: 0.9 },
      { k: 'carton', name: 'Carton orange juice', short: 'carton orange juice', c: 0.36, rgb: [240, 165, 45], tint: 0.55, acid: 0.5 },
      { k: 'apple', name: 'Apple juice', short: 'apple juice', c: 0.08, rgb: [212, 163, 68], tint: 0.42, acid: 0.45 },
      { k: 'black', name: 'Blackcurrant squash', short: 'blackcurrant squash', c: 1.5, rgb: [120, 25, 75], tint: 0.9, acid: 0.55 },
      { k: 'boiled', name: 'Boiled orange juice', short: 'boiled orange juice', c: 0.20, rgb: [232, 140, 30], tint: 0.62, acid: 0.5 }
    ]);
    var BY = {}; S.forEach(function (s) { BY[s.k] = s; });
    var cur = S[0], n = 0, nHard = 0, endG = 20, endH = 23, done = false, want = false, stdV = NaN, total = 0, busy = false, last = null, ak = -1, akind = '', ahard = false, barsEl = null;

    function lc(name) { return EV.esc(String(name).toLowerCase().replace('vitamin c', 'vitamin C')); }
    function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
    function mix(a, c, k) { return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; }
    function css(c, al) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (al == null ? 1 : al) + ')'; }
    /* drop number at which the last of the DCPIP is reduced. Hard shaking mixes in oxygen, which re-oxidises DCPIP, so more is needed. */
    function endNow() { return n ? Math.round(endG + (endH - endG) * nHard / n) : endG; }
    function dye() { return Math.max(0, 1 - n / endNow()); }
    /* colour of the liquid in the tube, seen against the white tile. withDye false gives the comparison tube (juice and water only). */
    function colour(withDye) {
      var v = n * DROP, f = dye(), col = mix(TILE, cur.rgb, cur.tint * v / (v + 0.6));
      if (withDye && f > 0) col = mix(col, mix(BLUE, PINK, cur.acid * Math.min(1, 1.3 * (1 - f))), Math.max(0.2, 0.92 * Math.pow(f, 0.8)));
      return col;
    }
    function fresh() {
      n = 0; nHard = 0; done = false; want = false;
      endG = Math.max(3, Math.round(MASS / cur.c * (1 + b.noise(0.025)) / DROP));
      endH = Math.round(endG * b.rand(1.1, 1.2)) + 1;
    }
    function vals(r) { return SLOTS.map(function (s) { return parseFloat(r[s]); }).filter(function (v) { return isFinite(v); }); }
    function mean(r) { var v = vals(r); return v.length ? v.reduce(function (a, c) { return a + c; }, 0) / v.length : NaN; }
    function same(a, c) { return a === c || (a !== a && c !== c); }
    function rawOf(r) { var o = { sample: r.sample, k: r.k }; SLOTS.forEach(function (s) { var v = parseFloat(r[s]); if (isFinite(v)) o[s] = v; }); if (r.q) o.q = JSON.parse(JSON.stringify(r.q)); if (r._flag) o._flag = JSON.parse(JSON.stringify(r._flag)); return o; }
    function pendingOpen() { var p = document.querySelector('.lbPend'); return !!p && !p.hidden; }

    var cSample = b.control({ id: 'sample', label: 'Liquid in the burette', type: 'select', value: 'std', options: S.map(function (s) { return [s.k, s.name]; }), onChange: function (k) {
      cur = BY[k] || S[0]; fresh(); ui();
      b.note('The burette has been rinsed and filled with ' + lc(cur.name) + ' to the 0.00 cm³ mark. A fresh tube holds 1.0 cm³ of DCPIP.' + (cur.k === 'black' ? ' This squash is strongly coloured, so the end point is hard to see. The comparison tube helps.' : ''));
    } });
    var cMix = b.control({ id: 'mix', label: 'After each addition', type: 'select', value: 'gentle', options: [['gentle', 'Shake the tube gently'], ['hard', 'Shake the tube hard']] });
    var cCmp = b.control({ id: 'cmp', label: 'Show a comparison tube: the same liquid with water, no DCPIP', type: 'toggle', value: false });

    b.stageSize(640, 400);
    b.draw(function (g) {
      var v = n * DROP, col = colour(true), k = ak, sx = 0, tubeX = 292, tubeY = 278, tubeH = 104, lv = 0.15 + 0.8 * Math.min(1, v / 14), surf = tubeY + tubeH - (tubeH - 4) * lv;
      var liquid = cur.tint ? css(cur.rgb, 0.8) : C.water;
      if (k >= 0 && k > 0.45) sx = Math.sin((k - 0.45) * 22) * (ahard ? 6 : 2) * (1 - k);
      /* the sample and the DCPIP on the bench */
      A.label(g, 'In the burette:', 20, 24, { size: 11 });
      A.label(g, cur.short, 20, 42, { color: C.ink, bold: true, size: 12 });
      A.beaker(g, 26, 84, 74, 80, { level: 0.66, liquid: liquid, label: 'sample' });
      A.flask(g, 124, 84, 62, 80, { level: 0.5, liquid: css(BLUE, 0.9), label: 'DCPIP, 0.1%' });
      /* magnified view of the colour */
      A.line(g, [[tubeX, tubeY + tubeH - 12], [104, 286]], C.faint, 1, [3, 4]);
      A.circle(g, 70, 300, 36, css(col), C.rim);
      A.label(g, 'mixture, magnified', 70, 250, { align: 'center', size: 11 });
      if (cCmp()) {
        A.circle(g, 158, 300, 36, css(colour(false)), C.rim);
        A.label(g, 'no DCPIP', 158, 250, { align: 'center', size: 11 });
        A.label(g, 'comparison tube', 158, 348, { align: 'center', size: 11 });
      }
      /* stand, burette, white tile and boiling tube */
      A.stand(g, 236, 16, 374, 110, 66);
      A.rect(g, 268, 266, 92, 118, css(TILE), null, 4);
      A.burette(g, 300, 20, 250, { reading: v, liquid: liquid, open: k >= 0 && k < 0.5 });
      if (k >= 0 && k < 0.5) { if (akind === 'run') A.line(g, [[307, 271], [307, surf]], liquid, 2); else A.drop(g, 307, 276 + (surf - 280) * k * 2, cur.tint ? css(cur.rgb) : 'rgba(150,200,255,.9)'); }
      A.tube(g, tubeX + sx, tubeY, 30, tubeH, { level: lv, liquid: css(col) });
      g.save(); g.strokeStyle = '#7c8794'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tubeX + sx, tubeY); g.lineTo(tubeX + sx, tubeY + tubeH - 15); g.arc(tubeX + sx + 15, tubeY + tubeH - 15, 15, Math.PI, 0, true); g.lineTo(tubeX + sx + 30, tubeY); g.stroke(); g.restore();
      if (ahard && k > 0.45) A.bubbles(g, tubeX + sx + 4, surf, 22, tubeY + tubeH - surf - 4, 7, k * 3);
      A.leader(g, 'burette', 372, 70, 315, 70, { size: 11 });
      A.leader(g, 'tap', 372, 257, 322, 257, { size: 11 });
      A.leader(g, 'white tile', 372, 292, 360, 292, { size: 11 });
      A.leader(g, 'boiling tube with\n1.0 cm³ of DCPIP', 372, 340, 323, 352, { size: 11 });
      /* magnified burette scale. Nothing is printed above the 0.00 mark, so that part of the magnified scale is covered. */
      var zx = 500, zy = 92, zw = 112, zh = 204, zc = zy + zh / 2, px = (zh - 16) / 2.4, z0 = zc - v * px, my = 28 + 220 * v / 50;
      A.line(g, [[315, my], [zx, zc]], C.faint, 1, [3, 4]);
      A.zoom(g, zx, zy, { value: v, minor: 0.1, major: 1, unit: 'cm³', title: 'Burette scale', invert: true, meniscus: true, w: zw, h: zh });
      if (z0 - 6 > zy + 2) {
        A.rect(g, zx + 2, zy + 2, zw - 4, z0 - 6 - zy - 2, '#0d1117');
        g.save(); g.strokeStyle = C.teal; g.lineWidth = 1.6; g.beginPath(); g.moveTo(zx + 4, zc - 5); g.quadraticCurveTo(zx + zw / 2, zc + 5, zx + zw - 4, zc - 5); g.stroke(); g.restore();
      }
      A.label(g, 'Read the bottom of\nthe meniscus', zx + zw / 2, zy + zh + 14, { align: 'center', size: 11 });
    });

    function add(drops) {
      if (done) { b.note('This tube is finished. Set up a fresh tube for the next titration.'); return; }
      if (want && pendingOpen()) { b.note('Type your burette reading in the results box first, or cancel it.'); return; }
      want = false;
      if ((n + drops) * DROP > 14.5) { b.note('The boiling tube is nearly full. Set up a fresh tube.', 'bad'); return; }
      ahard = cMix() === 'hard'; n += drops; if (ahard) nHard += drops;
      akind = drops > 1 ? 'run' : 'drop'; ak = 0;
      b.tween(drops > 1 ? 620 : 420, function (q) { ak = q; }, function () { ak = -1; });
      b.note('');
    }
    var bAdd1 = b.action('Add 1.0 cm³', function () { add(20); }, { id: 'add1' });
    var bAdd2 = b.action('Add 0.2 cm³', function () { add(4); }, { id: 'add02' });
    var bDrop = b.action('Add 1 drop', function () { add(1); }, { gold: true, id: 'drop' });
    var bRec = b.action('Record the burette reading', function () {
      if (done) { b.note('This tube is finished. Set up a fresh tube for the next titration.'); return; }
      if (!n) { b.note('Nothing has been added yet. Run the liquid from the burette into the DCPIP first.'); return; }
      var row = b.rows().filter(function (r) { return r.k === cur.k; })[0], slot = null, e = endNow(), over = n - e, v = Math.round(n * 5) / 100, o = { sample: cur.name, k: cur.k };
      SLOTS.forEach(function (s) { if (!slot && !(row && isFinite(parseFloat(row[s])))) slot = s; });
      if (!slot) { b.note('You already have three volumes for ' + cur.short.split('\n')[0] + '. Choose another liquid, or delete its row in the table (✕) to do it again.'); return; }
      if (over < 0) { b.note('<b>Not at the end point yet.</b> The mixture still shows the ' + (cur.acid > 0.4 ? 'blue, purple or pink colour of DCPIP' : 'blue colour of DCPIP') + ', so some DCPIP has not been reduced. Keep adding one drop at a time, shaking gently.', 'bad'); return; }
      if (over >= 2) {
        done = true; ui();
        b.note('<b>You went past the end point.</b> The blue colour had gone at ' + f2(e * DROP) + ' cm³ (drop ' + e + '), but you went on to ' + f2(v) + ' cm³. Extra drops change nothing you can see, so the lab is telling you. This titration is spoilt and is not recorded. Use it as a rough value: in a fresh tube, run in about ' + f2(Math.max(0, Math.floor((e * DROP - 0.3) * 5) / 5)) + ' cm³, then add one drop at a time.', 'bad');
        return;
      }
      o[slot] = v;
      if (nHard) { o.q = {}; o.q[slot] = 'h'; } else if (over === 1) { o.q = {}; o.q[slot] = 'l'; }
      want = true; last = { k: cur.k, slot: slot };
      b.record(o);
      if (nHard) b.note('<b>Recorded, but this volume is too high.</b> You shook the tube hard. That mixes in air, and oxygen re-oxidises the reduced DCPIP, turning it blue again, so more liquid is needed. Delete this reading and repeat it, shaking gently.', 'bad');
      else if (over === 1) b.note('<b>Recorded, one drop late.</b> The blue colour had already gone with the drop before your last one. Stop at the first drop that removes the colour.', 'gold');
      else b.note('<b>Good end point.</b> The blue colour went with your last drop. Set up a fresh tube for the next titration.', 'ok');
    }, { id: 'record' });
    b.action('Fresh tube and refill', function () { fresh(); ui(); b.note('A fresh tube holds 1.0 cm³ of DCPIP and the burette is refilled to 0.00 cm³.'); }, { id: 'new' });
    b.action('Delete my last reading', function () {
      var rs = b.rows().map(rawOf), i, j, hit = null;
      if (last) rs.forEach(function (r) { if (r.k === last.k && r[last.slot] != null) hit = [r, last.slot]; });
      for (i = rs.length - 1; i >= 0 && !hit; i--) for (j = 2; j >= 0 && !hit; j--) if (rs[i][SLOTS[j]] != null) hit = [rs[i], SLOTS[j]];
      if (!hit) { b.note('There is no reading to delete.'); return; }
      var name = hit[0].sample, was = hit[0][hit[1]];
      delete hit[0][hit[1]]; if (hit[0].q) delete hit[0].q[hit[1]]; if (hit[0]._flag) delete hit[0]._flag[hit[1]];
      rebuild(rs.filter(function (r) { return vals(r).length; })); last = null; sync();
      b.note('Deleted the last reading for ' + EV.esc(name) + ' (' + f2(was) + ' cm³). Set up a fresh tube and repeat it.');
    }, { id: 'undo' });
    function ui() { bAdd1.disabled = bAdd2.disabled = bDrop.disabled = bRec.disabled = done; }

    /* The kit adds rows but cannot change one, so the table is cleared and written again with the merged rows.
       The "I will read the scales myself" box is switched off for a moment so that the rewrite does not ask for the readings again. */
    function rebuild(list) {
      var cb = document.getElementById('lb-manual'), was = !!cb && cb.checked;
      busy = true;
      try {
        if (was) { cb.checked = false; cb.dispatchEvent(new Event('change')); }
        b.clear(); list.forEach(function (r) { b.record(r); });
      } finally {
        if (was) { cb.checked = true; cb.dispatchEvent(new Event('change')); }
        busy = false;
      }
    }
    /* keep one row for each liquid, and keep the volume of the standard up to date for the calculated column */
    function sync() {
      if (busy) return;
      var by = {}, list = [], dirty = false, t = 0, sv;
      b.rows().forEach(function (r) {
        if (!BY[r.k]) { dirty = true; return; }
        var o = by[r.k], x = rawOf(r);
        if (!o) { by[r.k] = x; list.push(x); return; }
        dirty = true;
        SLOTS.forEach(function (s) {
          if (x[s] == null) return;
          var to = o[s] == null ? s : SLOTS.filter(function (z) { return o[z] == null; })[0];
          if (!to) return;
          o[to] = x[s];
          if (x.q && x.q[s]) { o.q = o.q || {}; o.q[to] = x.q[s]; }
          if (x._flag && x._flag[s]) { o._flag = o._flag || {}; o._flag[to] = 1; }
        });
      });
      sv = by.std ? mean(by.std) : NaN;
      if (!same(sv, stdV)) { stdV = sv; dirty = true; }
      if (dirty) rebuild(list);
      var rs = b.rows(); rs.forEach(function (r) { t += vals(r).length; });
      if (t > total && want) { done = true; want = false; ui(); }
      total = t; bars(rs);
    }
    b.onChange = sync;
    b.onReset(function () { cur = S[0]; cSample.set('std'); cMix.set('gentle'); fresh(); last = null; total = 0; ui(); b.note('Start with the vitamin C standard. Add it to the DCPIP until the blue colour has just gone, then record the burette reading.'); });

    var READ = { tol: 0.05, hint: 'The numbers on a burette increase downwards and each small division is 0.1 cm³. Read the bottom of the meniscus to the nearest 0.05 cm³.' };
    b.table({ title: 'Volume V needed to decolourise 1.0 cm³ of DCPIP', columns: [
      { id: 'sample', head: 'Liquid', text: true },
      { id: 'V1', head: 'V₁ / cm³', dp: 2, read: READ },
      { id: 'V2', head: 'V₂ / cm³', dp: 2, read: READ },
      { id: 'V3', head: 'V₃ / cm³', dp: 2, read: READ },
      { id: 'mean', head: 'Mean V / cm³', dp: 2, calc: mean },
      { id: 'conc', head: 'Vitamin C / ' + (AL ? 'mg cm⁻³' : 'mg per cm³'), dp: 2, calc: function (r) { var s = BY[r.k]; return s && s.std ? s.c : stdV / mean(r) * 1.0; } }
    ], empty: 'No readings yet. Add the vitamin C standard to the DCPIP until the blue colour has just gone, then record the burette reading.' });

    if (AL) b.graph({ title: 'Calibration graph: volume needed against 1/concentration', x: function (r) { var s = BY[r.k]; return s && s.std ? 1 / s.c : NaN; }, y: 'mean', xLabel: '1 / concentration of vitamin C / cm³ mg⁻¹', yLabel: 'mean volume needed / cm³', fit: 'origin' });

    b.conclusion(function (rows, fit) {
      var std = rows.filter(function (r) { return r.k === 'std' && isFinite(r.mean); })[0], juices = rows.filter(function (r) { return BY[r.k] && !BY[r.k].std && isFinite(r.mean); }), h = '', i;
      if (!rows.length) return '<span class="muted">Your results are worked out here. Titrate the vitamin C standard three times, then each juice three times.</span>';
      if (!std) return '<span class="muted">Titrate the 1.0 ' + U + ' vitamin C standard. Its volume is needed to work out the vitamin C in every juice.</span>';
      h += 'Mean volume of the 1.0 ' + U + ' standard = <b>' + f2(std.mean) + ' cm³</b>' + (vals(std).length < 3 ? ' (from ' + vals(std).length + ' of 3 readings so far)' : '') + '. This volume contains ' + f2(std.mean) + ' mg of vitamin C, the mass that decolourises 1.0 cm³ of this DCPIP.<br>';
      if (!juices.length) return h + '<br><span class="muted">Now titrate the juices. A juice with more vitamin C needs a smaller volume.</span>';
      juices = juices.slice().sort(function (p, q) { return q.conc - p.conc; });
      var first = juices[0];
      h += '<br><b>Example:</b> ' + lc(first.sample) + ' needed a mean of ' + f2(first.mean) + ' cm³, so vitamin C = (' + f2(std.mean) + ' ÷ ' + f2(first.mean) + ') × 1.0 = <b>' + f2(first.conc) + ' ' + U + '</b>.<br>';
      if (juices.length > 1) h += '<br><b>Order of vitamin C content, highest first:</b> ' + juices.map(function (r) { return lc(r.sample) + ' (' + f2(r.conc) + ')'; }).join(' &gt; ') + ' ' + U + '. The juice with the most vitamin C needed the smallest volume.<br>';
      var or = juices.filter(function (r) { return r.k === 'orange'; })[0], bo = juices.filter(function (r) { return r.k === 'boiled'; })[0];
      if (or) h += '<br><b>Check:</b> fresh orange juice usually contains about 0.5 ' + U + ' of vitamin C (50 mg in 100 cm³). Your value is ' + f2(or.conc) + ' ' + U + '.';
      if (or && bo) h += '<br><br><b>Effect of boiling:</b> the vitamin C fell from ' + f2(or.conc) + ' to ' + f2(bo.conc) + ' ' + U + ', a loss of ' + Math.round((1 - bo.conc / or.conc) * 100) + '%. Vitamin C is destroyed by heating: it is oxidised quickly at high temperatures, so boiled juice needs a much larger volume to decolourise the DCPIP.';
      else if (bo || or) h += '<br>Titrate both the fresh and the boiled orange juice to see the effect of boiling.';
      if (AL) {
        h += '<br><br><b>From the calibration graph.</b> ';
        if (fit) {
          h += 'Gradient = <b>' + fit.m.toFixed(2) + ' mg</b>. This is the mass of vitamin C that decolourises 1.0 cm³ of DCPIP, found from ' + fit.n + ' standard solutions. Concentration = gradient ÷ mean volume: ' + juices.map(function (r) { return lc(r.sample) + ' <b>' + f2(fit.m / r.mean) + '</b>'; }).join(', ') + ' mg cm⁻³. A value from the line uses all the standards, so it is more reliable than a value from one standard.';
        } else h += 'Titrate two or more of the diluted standards as well. The line through the origin then gives the concentrations from all the standards together.';
        var small = juices.slice().sort(function (p, q) { return p.mean - q.mean; })[0];
        h += '<br><br><b>Uncertainty.</b> Each volume comes from two burette readings (0.00 cm³ and the final reading), each ± 0.05 cm³, so each volume is ± 0.10 cm³. For ' + lc(small.sample) + ' (' + f2(small.mean) + ' cm³) that is ' + (0.1 / small.mean * 100).toFixed(0) + '%. Small volumes have the largest percentage uncertainty.';
      }
      /* quality of the readings */
      var few = [], wide = [], hard = 0, late = 0;
      rows.forEach(function (r) {
        var v = vals(r); if (!v.length) return;
        if (v.length < 3) few.push(lc(r.sample));
        if (v.length > 1 && Math.max.apply(null, v) - Math.min.apply(null, v) > Math.max(0.1001, 0.1 * r.mean)) wide.push(lc(r.sample));
        for (i in (r.q || {})) { if (r.q[i] === 'h') hard++; else if (r.q[i] === 'l') late++; }
      });
      if (hard) h += '<br><br>' + hard + ' of your readings ' + (hard === 1 ? 'was' : 'were') + ' taken after shaking the tube hard, so ' + (hard === 1 ? 'it is' : 'they are') + ' too high. Delete and repeat ' + (hard === 1 ? 'it' : 'them') + '.';
      if (late) h += '<br><br>' + late + ' of your readings ' + (late === 1 ? 'was' : 'were') + ' one drop past the end point.';
      if (wide.length) h += '<br><br>The three volumes do not agree well for: ' + wide.join(', ') + '. Repeat any reading that is far from the other two and leave it out of the mean.';
      if (few.length) h += '<br><br>Fewer than three readings so far for: ' + few.join(', ') + '.';
      return h;
    });

    /* bar chart of the results: the juices are separate categories, so a bar chart is the right graph */
    barsEl = b.panel('Bar chart of vitamin C content', 'right');
    function bars(rows) {
      if (!barsEl) return;
      var js = rows.filter(function (r) { return BY[r.k] && !BY[r.k].std && isFinite(r.conc) && r.conc > 0; }), max = 0, h = '';
      if (!js.length) { barsEl.innerHTML = '<p class="small muted" style="margin:0">A bar appears here for each juice once you have titrated the standard and the juice.</p>'; return; }
      js.forEach(function (r) { if (r.conc > max) max = r.conc; });
      js.forEach(function (r) {
        var s = BY[r.k];
        h += '<div style="display:grid;grid-template-columns:minmax(0,9.5em) minmax(0,1fr) 3.2em;gap:8px;align-items:center;font-size:.82rem"><span>' + EV.esc(r.sample) + '</span><span style="display:block;height:16px;border-left:1px solid ' + C.rim + '"><span style="display:block;height:100%;border-radius:0 4px 4px 0;background:' + css(s.rgb) + ';width:' + Math.max(1, r.conc / max * 100).toFixed(1) + '%"></span></span><b style="font-family:var(--mono);font-weight:600;text-align:right">' + f2(r.conc) + '</b></div>';
      });
      barsEl.innerHTML = h + '<p class="small muted" style="margin:0">Concentration of vitamin C / ' + U + '</p>';
    }

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 286, y: 30, w: 46, h: 250, tip: 'Touch the burette to add 0.2 cm³', onTap: function () { tapBtn('add02'); } });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'mean', q: 'Mean volume for the first row of your table', unit: 'cm³', dp: 2, tol: 0.02, abs: 0.03, need: 'Record a set of volumes first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.mean) ? r.mean : null; }, how: 'Add the repeat volumes and divide by how many there are.' },
      { id: 'unc', q: 'Percentage uncertainty in that mean volume, taking each volume as ±0.10 cm³', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a set of volumes first.', answer: function (rows) { var r = rows[0]; return r && r.mean > 0 ? 0.1 / r.mean * 100 : null; }, how: 'Percentage uncertainty = (0.10 ÷ mean volume) × 100. Small volumes have a large percentage uncertainty.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The end-point is a colour change judged by eye.', ok: 1, why: 'Coloured juices make the change harder to see.' },
        { t: 'Vitamin C is oxidised by the air, so the juice changes as it stands.', ok: 1, why: 'Later titrations give a lower vitamin C content.' },
        { t: 'Shaking the tube too hard lets oxygen turn the DCPIP blue again.', ok: 1, why: 'More juice is then needed.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'DCPIP is blue.', ok: 0, why: 'Its colour is what shows the end-point.' },
        { t: 'A standard vitamin C solution was used.', ok: 0, why: 'The standard is needed to work out the concentration.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use fresh juice and carry out the titrations straight away.', ok: 1, why: 'Less vitamin C is lost to oxidation.' },
        { t: 'Add the juice drop by drop near the end-point with gentle mixing.', ok: 1, why: 'The end-point is found more precisely.' },
        { t: 'Dilute strongly coloured juices, or compare with a colour standard.', ok: 1, why: 'The colour change is easier to judge.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Boil the juice first to sterilise it.', ok: 0, why: 'Heating destroys vitamin C.' },
        { t: 'Use a different volume of DCPIP for each juice.', ok: 0, why: 'The volume of DCPIP must be kept the same.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why the tube is shaken gently, not vigorously, after each addition.', a: 'Vigorous shaking mixes air into the liquid. Oxygen re-oxidises the reduced, colourless DCPIP back to its blue form (and can oxidise the vitamin C), so more juice is needed and the volume recorded is too high. Gentle shaking mixes the liquids with as little air as possible.', marks: 2 },
      { q: 'The end point is hard to judge with blackcurrant squash. Explain why, and suggest two improvements.', a: 'The squash is strongly coloured, so its colour hides the loss of the blue colour of DCPIP. Acid in the squash also turns DCPIP pink, which is close to the colour of the squash. Improvements: dilute the squash by a known factor and multiply the answer by that factor; compare the tube with a control tube of squash and water without DCPIP; use a colorimeter to detect the end point.', marks: 4 },
      { q: 'A juice needs only 0.65 cm³ to decolourise the DCPIP. Calculate the percentage uncertainty in this volume if it is ± 0.10 cm³, and describe how to reduce it.', a: 'Percentage uncertainty = 0.10 ÷ 0.65 × 100 = 15%. Make the volume larger: dilute the juice by a known factor (for example 1 in 5), or use a larger volume or a higher concentration of DCPIP. The absolute uncertainty stays the same, so the percentage uncertainty falls. Repeat until the volumes agree and calculate a mean.', marks: 3 },
      { q: 'Describe how a calibration graph is made from the standard solution and used to find the vitamin C concentration of an unknown juice.', a: 'Dilute the 1.0 mg cm⁻³ standard with distilled water to make a series of known concentrations. Find the mean volume of each that decolourises 1.0 cm³ of DCPIP, keeping the volume and concentration of DCPIP the same. Plot volume against 1/concentration and draw the best-fit straight line through the origin. Find the volume of juice needed, read 1/concentration from the line (or use c = gradient ÷ volume) and work out the concentration.', marks: 4 }
    ] : [
      { q: 'Why should the tube be shaken gently and not hard?', a: 'Hard shaking mixes air into the liquid. Oxygen from the air turns the colourless DCPIP blue again, so more juice has to be added and the volume is too high.', marks: 2 },
      { q: 'Why is the same volume of the same DCPIP solution used in every tube?', a: 'So that it is a fair test. The same amount of DCPIP needs the same mass of vitamin C to decolourise it, so the volume of juice added depends only on the concentration of vitamin C in the juice.', marks: 2 },
      { q: '1.0 cm³ of a 1.0 mg/cm³ vitamin C solution decolourises 1.0 cm³ of DCPIP. 2.5 cm³ of a juice is needed to decolourise the same volume of DCPIP. Calculate the concentration of vitamin C in the juice.', a: 'Concentration = (volume of standard ÷ volume of juice) × concentration of standard = (1.0 ÷ 2.5) × 1.0 = 0.40 mg/cm³.', marks: 2 },
      { q: 'A student finds it hard to see the end point with blackcurrant squash. Explain why, and suggest one improvement.', a: 'The squash has a strong colour of its own, which hides the change from blue to colourless. Dilute the squash with a known volume of water (and allow for the dilution in the calculation), or compare the tube with one that contains squash and water but no DCPIP.', marks: 2 },
      { q: 'State three variables that must be kept the same when different juices are compared.', a: 'The volume of DCPIP; the concentration of DCPIP; how the tube is shaken; the temperature of the liquids; the same end point (the blue colour just gone) each time.', marks: 3 }
    ]);

    fresh(); ui(); sync();
    b.note('Start with the vitamin C standard. Add it to the DCPIP until the blue colour has just gone, then record the burette reading.');
  }
});
})();
