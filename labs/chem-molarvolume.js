/* EduVerse lab: molar volume of a gas. A weighed piece of magnesium ribbon reacts with excess dilute hydrochloric acid
   and the hydrogen is collected in a 100 cm³ gas syringe (or an inverted measuring cylinder over water).
   Volume against mass is a straight line through the origin; gradient × Ar(Mg) is the molar volume.
   The student can lose gas (bung fitted late), forget to clean the ribbon, or read before the gas has cooled.
   A Level adds pV = nRT, percentage uncertainties and the relative atomic mass of an unknown metal. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-molarvolume',
  title: 'Molar volume of a gas',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills, and Paper 5: Planning, Analysis and Evaluation' },
  aim: {
    o: 'React weighed pieces of magnesium ribbon with an excess of dilute hydrochloric acid, measure the volume of hydrogen made, and use a graph to find the volume of one mole of gas at room temperature and pressure.',
    a: 'Find the molar volume of a gas from the volume of hydrogen given by weighed pieces of magnesium, compare it with the ideal gas equation, estimate the percentage uncertainty, and use the same method to find the relative atomic mass of an unknown metal.'
  },
  theory: {
    o: 'Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g). One mole of magnesium (24 g) gives one mole of hydrogen. So the volume of hydrogen is proportional to the mass of magnesium, and a graph of volume against mass is a straight line through the origin. Molar volume = volume of hydrogen ÷ moles of magnesium. At room temperature and pressure (r.t.p.) one mole of any gas occupies 24 dm³.',
    a: 'Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g), so n(H₂) = n(Mg) = m ÷ 24.3. A graph of V against m is a straight line through the origin with gradient V<sub>m</sub> ÷ 24.3. For an ideal gas pV = nRT, so the molar volume is RT/p: 24.0 dm³ mol⁻¹ at room conditions and 22.4 dm³ mol⁻¹ at 273 K and 101 kPa.'
  },
  apparatus: {
    o: ['conical flask with a bung and delivery tube', '100 cm³ gas syringe in a clamp (or a trough of water and a 100 cm³ measuring cylinder)', 'magnesium ribbon, scissors and emery paper', 'balance reading to 0.001 g', 'dilute hydrochloric acid, 1.0 mol/dm³, and a 25 cm³ measuring cylinder', 'small tube or a length of thread to hold the ribbon above the acid', 'thermometer'],
    a: ['conical flask with a bung and delivery tube', '100 cm³ gas syringe in a clamp (or a trough of water and a 100 cm³ measuring cylinder)', 'magnesium ribbon, a strip of the unknown metal X, scissors and emery paper', 'balance reading to 0.001 g', 'hydrochloric acid, 1.0 mol dm⁻³, and a 25 cm³ measuring cylinder', 'small tube or a length of thread to hold the metal above the acid', 'thermometer and barometer']
  },
  method: {
    o: [
      'Note the room temperature. The flask holds 25 cm³ of dilute hydrochloric acid, which is a large excess.',
      'Choose a length of magnesium ribbon and cut it. Clean it with emery paper until it is shiny, then weigh it.',
      'Choose how the ribbon is added. It must not touch the acid until the bung is in place, or hydrogen escapes.',
      'Start the reaction. Wait until the reading stops changing and the gas has cooled back to room temperature.',
      'Read the volume of hydrogen to the nearest 1 cm³ and record it.',
      'Repeat with at least five different lengths of ribbon. Keep the room temperature the same.',
      'Plot volume of hydrogen against mass of magnesium. Molar volume = gradient × 24.'
    ],
    a: [
      'Note the room temperature and the pressure. The flask holds 25 cm³ of 1.0 mol dm⁻³ hydrochloric acid, which is a large excess.',
      'Choose a length of magnesium ribbon and cut it. Clean it with emery paper until it is shiny, then weigh it.',
      'Choose how the metal is added. It must not touch the acid until the bung is in place, or hydrogen escapes.',
      'Start the reaction. Wait until the reading stops changing and the gas has cooled back to room temperature.',
      'Read the volume of hydrogen to the nearest 1 cm³ and record it.',
      'Repeat with at least five different lengths. Keep the room temperature the same.',
      'Plot V against m. Molar volume = gradient × 24.3. Compare it with RT/p and convert it to 273 K.',
      'Then repeat with strips of the unknown metal X, which forms X²⁺ ions, and use the gradient to find its relative atomic mass.'
    ]
  },
  safety: [
    'Wear eye protection. Dilute hydrochloric acid is an irritant.',
    'Hydrogen is flammable. Keep flames away from the apparatus.',
    'Clean the ribbon first. The grey coating is magnesium oxide, which reacts with the acid but gives no hydrogen.',
    'The bung must be in place before the metal touches the acid, and every joint must be gas-tight.',
    'Use less than 0.10 g of magnesium, so the hydrogen does not push the plunger out of the 100 cm³ syringe.',
    'The reaction is exothermic. Let the gas cool to room temperature before you take the reading.'
  ],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var RG = 8.314, P = 101000, AR = AL ? 24.3 : 24;
    var UV = AL ? 'dm³ mol⁻¹' : 'dm³/mol', UG = AL ? 'cm³ g⁻¹' : 'cm³/g';
    var METAL = {
      mg: { sym: 'Mg', name: 'magnesium ribbon', ar: 24.305, perCm: 0.0100, tau: 45, bright: '#e6eaef', dull: '#868e98' },
      x: { sym: 'X', name: 'strip of metal X', ar: 65.38, perCm: 0.0260, tau: 80, bright: '#b9c5d2', dull: '#737c87' }
    };
    var piece = null, run = null, phase = 'idle', shown = 0, nRows = 0, after = null;

    function vm(Tc) { return RG * (Tc + 273.15) / P * 1e6; }                      /* cm³ occupied by one mole at Tc and 101 kPa */
    function prog(tr, tau) { var x = Math.max(0, Math.min(1, tr / tau)); return 1 - Math.pow(1 - x, 1.6); }
    function warmth(tr) { return tr <= run.tau ? prog(tr, run.tau) : Math.exp(-(tr - run.tau) / 22); }
    /* the reading on the syringe or cylinder at lab-clock time t */
    function gasAt(t) {
      if (!run || t < run.tBung) return 0;
      var tr = t - run.tAcid; if (tr <= 0) return 0;
      var made = prog(tr, run.tau), kept = Math.max(0, made - run.lost);
      return Math.max(0, run.vf * kept + (kept > 0 ? run.extra * warmth(tr) : 0) - run.fric * made);
    }
    function grp(n) { return String(parseFloat(n.toPrecision(3))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
    function pct(a, ref) { var d = (a - ref) / ref * 100; return Math.abs(d).toFixed(1) + '% ' + (d >= 0 ? 'above' : 'below'); }

    var T = b.timer({ label: 'Lab clock', speed: 6, onTick: function (t) {
      if (!run) return;
      var tr = t - run.tAcid;
      shown = gasAt(t);
      if (phase === 'pre' && tr >= 0) {
        phase = 'react'; ui();
        if (run.how === 'drop') b.note('The metal is reacting, but the bung is not in yet. Hydrogen is escaping into the room.', 'bad');
        else b.note((run.how === 'tube' ? 'The flask is tipped and the small tube falls over.' : 'The thread is released.') + ' The metal is now in the acid and every bubble of hydrogen is collected. Wait until the reading stops changing.');
      }
      if (run.how === 'drop' && !run.sealed && t >= run.tBung) {
        run.sealed = true;
        b.note('The bung went in ' + (run.tBung - run.tAcid).toFixed(0) + ' s after the metal met the acid. The hydrogen made in that time was lost, so the final volume will be too low.', 'bad');
      }
      if (phase === 'react' && tr >= run.tau) {
        phase = 'cool';
        b.note('All the metal has reacted. The reaction is exothermic, so the gas is warm and takes up a little more space. Wait for it to cool to room temperature: the reading falls slightly.', 'gold');
      }
      if (phase === 'cool' && run.extra * warmth(tr) < 0.12) {
        phase = 'done'; T.pause(); ui();
        b.note('The reading is steady. Read the volume and record it.', 'ok');
      }
    } });

    var cMetal = AL ? b.control({ id: 'metal', label: 'Metal', type: 'select', value: 'mg', options: [['mg', 'Magnesium ribbon'], ['x', 'Unknown metal X (strip of foil)']] }) : null;
    var cLen = b.control({ id: 'len', label: 'Length to cut', type: 'range', min: 2, max: 9, step: 0.5, value: 5, unit: 'cm', dp: 1 });
    var cHow = b.control({ id: 'how', label: 'How the metal is added', type: 'select', value: 'tube', options: [['tube', 'In a small tube in the flask: fit the bung, then tip the flask'], ['thread', 'On a thread held by the bung: fit the bung, then release it'], ['drop', 'Drop it into the acid, then fit the bung']] });
    var cCol = b.control({ id: 'collect', label: 'Collect the gas in', type: 'select', value: 'syringe', options: [['syringe', '100 cm³ gas syringe'], ['cyl', 'Inverted 100 cm³ measuring cylinder over water']] });
    var cTemp = b.control({ id: 'temp', label: 'Room temperature', type: 'range', min: 15, max: 30, step: 1, value: 20, unit: '°C' });

    function ui() {
      clean.disabled = !piece || piece.clean || !!run;
      weigh.disabled = !piece || !!run;
      start.disabled = !piece || !!run;
      rec.disabled = !run || phase === 'pre' || !!run.recorded;
      cHow.disable(!!run); cCol.disable(!!run); cTemp.disable(!!run);
    }

    b.stageSize(640, 400);
    b.draw(function (g, t) {
      var Tc = run ? run.T : cTemp(), mode = run ? run.collect : cCol(), how = run ? run.how : cHow(), tl = T.t(), cur = run || piece;
      var M = METAL[cur ? cur.metal : (cMetal ? cMetal() : 'mg')], colM = cur && cur.clean ? M.bright : M.dull;
      var fitted = !!run && tl >= run.tBung, by = fitted ? 204 : 184, tr = run ? tl - run.tAcid : -1, made = tr > 0 ? prog(tr, run.tau) : 0, V = run ? shown : 0, i, ty;
      var fizz = run && tr > 0 && made < 1;
      A.meter(g, 10, 10, { label: 'ROOM TEMPERATURE', value: Tc, unit: '°C', w: 122 });
      if (AL) A.meter(g, 138, 10, { label: 'PRESSURE', value: 101, unit: 'kPa', w: 92 });

      if (mode === 'syringe') {
        var x0 = 250, y = 96, k = 1.8, hx = x0 + k * V;
        A.stand(g, 444, 80, 290, y, -14);
        A.label(g, 'gas syringe / cm³', x0, 62, { size: 11 });
        A.line(g, [[196, by + 8], [196, y], [x0, y]], C.glass, 3);
        A.rect(g, x0, y - 17, k * 100 + 6, 34, 'rgba(200,228,255,.06)', C.glass, 3);
        for (i = 0; i <= 100; i += 5) {
          A.line(g, [[x0 + k * i, y - 17], [x0 + k * i, y - 17 + (i % 10 ? 5 : 9)]], C.dim, 1);
          if (i % 20 === 0) A.label(g, i, x0 + k * i, y + 27, { align: 'center', size: 10 });
        }
        A.rect(g, hx + 7, y - 4, 176, 8, 'rgba(200,228,255,.3)', C.glass);
        A.rect(g, hx, y - 15, 7, 30, C.metal);
        A.rect(g, hx + 183, y - 16, 5, 32, C.metal, null, 2);
        A.label(g, 'plunger', hx + 188, y - 28, { align: 'right', size: 11 });
        A.line(g, [[hx, y + 34], [532, 292]], C.faint, 1, [3, 4]);
        A.zoom(g, 532, 204, { value: V, minor: 1, major: 10, unit: 'cm³', title: 'Syringe scale', w: 100, h: 176 });
      } else {
        var cx = 366, cw = 36, yT = 70, yM = 334, yV = 74 + 2.1 * V;
        A.stand(g, 492, 44, 320, 137, -(492 - cx - cw));
        A.beaker(g, 300, 262, 170, 96, { level: 0.72 });
        A.rect(g, cx + 2, yV, cw - 4, yM - yV, C.water);
        A.line(g, [[cx, yM], [cx, yT], [cx + cw, yT], [cx + cw, yM]], C.glass, 2);
        A.line(g, [[cx - 9, yT - 2], [cx + cw + 9, yT - 2]], C.glass, 3);
        for (i = 0; i <= 100; i += 5) {
          ty = 74 + 2.1 * i;
          A.line(g, [[cx + cw, ty], [cx + cw - (i % 10 ? 5 : 9), ty]], C.dim, 1);
          if (i % 20 === 0) A.label(g, i, cx + cw + 6, ty, { size: 10 });
        }
        A.line(g, [[196, by + 8], [196, 150], [326, 150], [326, 346], [384, 346], [384, 324]], C.glass, 3);
        if (fizz && fitted) A.bubbles(g, cx + 8, yV, cw - 16, 322 - yV, 5, t);
        A.label(g, 'inverted measuring cylinder / cm³', cx + cw / 2, 52, { align: 'center', size: 11 });
        A.label(g, 'trough of water', 385, 370, { align: 'center', size: 11 });
        A.line(g, [[cx + cw, yV], [532, 292]], C.faint, 1, [3, 4]);
        A.zoom(g, 532, 204, { value: V, minor: 1, major: 10, unit: 'cm³', title: 'Cylinder scale', w: 100, h: 176, invert: true, meniscus: true });
      }

      /* flask, bung and what holds the metal above the acid */
      A.flask(g, 136, 210, 120, 140, { level: 0.3, liquid: 'rgba(170,215,255,.4)' });
      if (how === 'thread') {
        A.line(g, [[190, by + 13], [190, by + 86]], C.dim, 1);
        if (run && tr <= 0) A.line(g, [[190, by + 86], [186, by + 90], [194, by + 94], [186, by + 98], [194, by + 102]], colM, 3);
      }
      if (how === 'tube') {
        var down = run && tr > 0;
        g.save(); g.translate(205, 345); g.rotate(down ? -1.3 : 0.2);
        A.tube(g, -4.5, -36, 9, 36, {});
        if (run && tr <= 0) A.line(g, [[0, -29], [0, -7]], colM, 3);
        g.restore();
      }
      if (how === 'drop' && run && tr <= 0) { ty = 196 + 130 * Math.min(1, tl / run.tAcid); A.line(g, [[190, ty], [190, ty + 14]], colM, 3); }
      if (fizz) {
        A.line(g, [[172, 343], [174 + run.len * 6 * (1 - made), 343]], colM, 3);
        A.bubbles(g, 166, 324, 64, 20, 12, t);
        A.leader(g, M.sym, 262, 312, 236, 340, { size: 11 });
      }
      if (run && !fitted && tr > 0) { A.bubbles(g, 184, 150, 26, 56, 7, t); A.label(g, 'hydrogen escaping', 216, 172, { color: C.bad, size: 11 }); }
      A.rect(g, 176, by, 40, 13, C.wood, null, 3);
      A.leader(g, 'bung' + (fitted ? '' : ' (not fitted)'), 150, by + 6, 176, by + 6, { size: 11 });
      A.leader(g, 'delivery tube', 172, 160, 195, 160, { size: 11 });
      A.leader(g, '25 cm³ of dilute\nhydrochloric acid\n(in excess)', 122, 256, 162, 334, { size: 11 });
      if (how === 'tube') A.leader(g, 'small tube', 262, 250, down ? 196 : 212, down ? 336 : 314, { size: 11 });
      if (how === 'thread') A.leader(g, 'thread', 262, 250, 191, by + 50, { size: 11 });

      /* balance and the piece of metal */
      A.rect(g, 14, 338, 92, 5, C.metal, null, 2);
      var onPan = piece && !run && piece.reading != null;
      A.meter(g, 10, 346, { label: 'BALANCE', value: onPan ? piece.reading.toFixed(3) : '0.000', unit: 'g', w: 100 });
      if (piece && !run) {
        var half = piece.len * 4.6;
        if (!onPan) A.rect(g, 14, 325, 92, 4, 'rgba(255,255,255,.22)', null, 2);
        A.line(g, [[60 - half, onPan ? 334 : 321], [60 + half, onPan ? 334 : 321]], colM, 3.5);
        A.label(g, piece.len.toFixed(1) + ' cm, ' + (piece.clean ? 'cleaned' : 'not cleaned'), 12, 306, { size: 11, color: piece.clean ? C.ink : C.dim });
      } else if (run) A.label(g, 'this piece: ' + run.m.toFixed(3) + ' g', 12, 326, { size: 11 });

      var cap = !piece ? 'Cut a piece of ' + (M.sym === 'X' ? 'metal X.' : 'magnesium ribbon.')
        : !run ? (piece.reading == null ? (piece.clean ? 'Weigh the piece.' : 'Clean the piece, then weigh it.') : 'Ready. Start the reaction.')
        : phase === 'pre' ? (how === 'drop' ? 'The metal is dropped in. The bung is still off.' : how === 'tube' ? 'Metal in the small tube. Bung fitted.' : 'Metal on the thread. Bung fitted.')
        : phase === 'react' ? (fitted ? 'Reacting: the hydrogen is being collected.' : 'Reacting, but the bung is off: gas is being lost.')
        : phase === 'cool' ? 'Reaction over. The gas is cooling to room temperature.' : 'The reading is steady.';
      A.label(g, cap, 124, 388, { color: run && !fitted && tr > 0 ? C.bad : C.ink, size: 12 });
    });

    b.action('Cut a new piece', function () {
      var k = cMetal ? cMetal() : 'mg', M = METAL[k], len = cLen(), had = !!run, stopped = run && (phase === 'pre' || phase === 'react');
      T.reset(); run = null; phase = 'idle'; shown = 0;
      piece = { metal: k, len: len, mass: (len + b.noise(0.04)) * M.perCm * (1 + b.noise(0.012)), oxide: b.rand(0.025, 0.04), clean: false, reading: null };
      ui();
      b.note((stopped ? 'You stopped the last run before the reaction had finished. ' : '') + 'A ' + len.toFixed(1) + ' cm piece of ' + (k === 'x' ? 'metal X' : 'magnesium ribbon') + ' is cut.' + (had ? ' The flask is rinsed and refilled with fresh acid, and the ' + (cCol() === 'cyl' ? 'measuring cylinder is full of water again.' : 'syringe is back at 0 cm³.') : '') + ' Clean it with emery paper, then weigh it.');
    }, { gold: true, id: 'cut' });
    var clean = b.action('Clean it with emery paper', function () {
      if (!piece || piece.clean || run) return;
      piece.clean = true; piece.mass *= 1 - piece.oxide;
      if (piece.reading != null) { piece.reading = null; b.note('You weighed the piece before you cleaned it. Rubbing off the oxide layer changes the mass, so weigh it again.', 'bad'); }
      else b.note('The dull grey oxide layer is rubbed off and the metal is shiny. Now weigh it.');
      ui();
    }, { id: 'clean' });
    var weigh = b.action('Weigh it', function () {
      if (!piece || run) return;
      piece.reading = Math.max(0.001, Math.round((piece.mass + b.noise(0.0002)) * 1000) / 1000);
      b.note('The balance reads ' + piece.reading.toFixed(3) + ' g. Choose how the metal is added, then start the reaction.');
    }, { id: 'weigh' });
    var start = b.action('Start the reaction', function () {
      if (!piece || run) return;
      if (piece.reading == null) { b.note('Weigh the piece first. Without its mass you cannot plot the point.', 'bad'); return; }
      var M = METAL[piece.metal], how = cHow(), Tc = cTemp(), col = cCol();
      var metal = piece.clean ? piece.mass : piece.mass * (1 - piece.oxide), vf = metal / M.ar * vm(Tc) * (1 + b.noise(0.004));
      run = { metal: piece.metal, len: piece.len, clean: piece.clean, m: piece.reading, how: how, collect: col, T: Tc, tau: M.tau * (1 + b.noise(0.05)), vf: vf,
        extra: 0.02 * vf * (1 + b.noise(0.15)), fric: col === 'syringe' ? Math.abs(b.noise(0.35)) : Math.abs(b.noise(0.15)),
        tAcid: how === 'drop' ? 2 : 6, tBung: how === 'drop' ? 2 + b.rand(2, 4.5) : 0, lost: 0, sealed: how !== 'drop', recorded: false };
      if (how === 'drop') run.lost = prog(run.tBung - run.tAcid, run.tau);
      phase = 'pre'; shown = 0; T.reset(); T.start(); ui();
      b.note(how === 'drop' ? 'The metal is dropped straight into the acid. The bung goes in afterwards.' : 'The bung is fitted with the metal held above the acid. No gas can escape when the reaction starts.');
    }, { id: 'start' });
    var rec = b.action('Record the volume', function () {
      if (!run || phase === 'pre') return;
      var tr = T.t() - run.tAcid, early = phase === 'react', warm = phase === 'cool' && run.extra * warmth(tr) > 0.5, M = METAL[run.metal];
      after = { early: early, warm: warm, fin: phase === 'done', lost: run.how === 'drop', dirty: !run.clean, m: run.m };
      b.record({ sym: M.sym, metal: run.metal, m: run.m, T: run.T, V: Math.round(shown), room: (AL ? M.sym + ' at ' : '') + run.T + ' °C',
        lost: run.how === 'drop' ? 1 : 0, dirty: run.clean ? 0 : 1, early: early ? 1 : 0, warm: warm ? 1 : 0 });
    }, { id: 'record' });

    /* a reading has just been added to the table (straight away, or after the student typed the scale reading) */
    b.onChange = function (rs) {
      var more = rs.length > nRows; nRows = rs.length;
      if (!more || !after) return;
      var a = after, last = rs[rs.length - 1], kinds = {}; after = null;
      rs.forEach(function (r) { kinds[r.metal + parseFloat(r.m).toFixed(3)] = 1; });
      if (a.early) { b.note('The metal was still reacting when you took this reading, so the volume is too low. Wait until the reading stops changing, record it again and delete this row.', 'bad'); return; }
      if (a.warm) { b.note('The gas was still warm when you took this reading, so the volume is slightly too high. Wait until the reading is steady, record it again and delete this row.', 'gold'); return; }
      if (a.fin && run) { run.recorded = true; ui(); }
      var msg = 'Recorded: ' + a.m.toFixed(3) + ' g gave ' + parseFloat(last.V).toFixed(0) + ' cm³ of hydrogen.';
      if (a.lost) b.note(msg + ' Hydrogen escaped before the bung was fitted, so this volume is too low. Use the small tube or the thread, so the reaction starts after the bung is in.', 'bad');
      else if (a.dirty) b.note(msg + ' This piece was not cleaned. Part of its mass was oxide, which gives no hydrogen, so the point may lie below the line.', 'gold');
      else b.note(msg + (Object.keys(kinds).length < 5 ? ' Cut a piece of a different length for the next point. Aim for at least five different masses.' : ' You have enough points for a good line. Repeat any point that lies off the line.'), 'ok');
    };
    b.onReset(function () { piece = null; run = null; phase = 'idle'; shown = 0; after = null; ui(); b.note(''); });

    var cols = [];
    if (AL) cols.push({ id: 'sym', head: 'Metal', text: true });
    cols.push(
      { id: 'm', head: 'Mass of ' + (AL ? 'metal' : 'magnesium') + ' m / g', dp: 3 },
      { id: 'T', head: 'Room temperature / °C', dp: 0 },
      { id: 'V', head: 'Volume of hydrogen V / cm³', dp: 0, read: { tol: 1, hint: 'Each small division is 1 cm³. Read the scale at the teal line, to the nearest 1 cm³. In the measuring cylinder, read the bottom of the meniscus.' } },
      { id: 'n', head: 'Moles of Mg n / mol', dp: 5, calc: function (r) { return r.metal === 'x' ? NaN : parseFloat(r.m) / AR; } },
      { id: 'Vm', head: 'V ÷ n / ' + UV, dp: 1, calc: function (r) { return r.metal === 'x' ? NaN : parseFloat(r.V) / 1000 / (parseFloat(r.m) / AR); } }
    );
    b.table({ columns: cols, empty: 'No readings yet. Cut a piece of ribbon, clean it, weigh it and start the reaction. Record the volume when the reading is steady.' });
    nRows = b.rows().length; ui();

    b.graph({ title: 'Graph of volume of hydrogen against mass of ' + (AL ? 'metal' : 'magnesium'), x: 'm', y: 'V', xLabel: 'mass of ' + (AL ? 'metal' : 'magnesium') + ' m / g', yLabel: 'volume of hydrogen V / cm³', fit: 'origin', series: 'room', seriesLabel: AL ? '' : 'Room at ' });

    /* group the readings by metal and room temperature and fit a line through the origin to each group */
    function analyse(rows) {
      var by = {}, list = [];
      rows.forEach(function (r) {
        var m = parseFloat(r.m), V = parseFloat(r.V), Tc = parseFloat(r.T), k = (r.metal === 'x' ? 'x' : 'mg') + '|' + Tc;
        if (!(m > 0) || !isFinite(V) || !isFinite(Tc)) return;
        if (!by[k]) { by[k] = { metal: r.metal === 'x' ? 'x' : 'mg', T: Tc, pts: [], lost: 0, dirty: 0, early: 0, warm: 0 }; list.push(by[k]); }
        by[k].pts.push({ x: m, y: V }); if (r.lost) by[k].lost++; if (r.dirty) by[k].dirty++; if (r.early) by[k].early++; if (r.warm) by[k].warm++;
      });
      list.forEach(function (G) { var kinds = {}; G.pts.forEach(function (p) { kinds[p.x.toFixed(3)] = 1; }); G.fit = Object.keys(kinds).length >= 2 ? b.linfit(G.pts, true) : null; });
      list.sort(function (p, q) { return q.pts.length - p.pts.length; });
      return list;
    }
    function faults(G) {
      var s = [];
      if (G.lost) s.push(G.lost + ' taken after gas had escaped before the bung was fitted');
      if (G.dirty) s.push(G.dirty + ' with a piece that was not cleaned');
      if (G.early) s.push(G.early + ' taken before the reaction had finished');
      if (!s.length && !G.warm) return '';
      var h = s.length ? ' This set includes ' + s.join(', and ') + '. These points lie below the line and make the result too low. Delete them and repeat them.' : '';
      if (G.warm) h += ' ' + G.warm + ' reading' + (G.warm === 1 ? ' was' : 's were') + ' taken while the gas was still warm, which makes the volume slightly too high.';
      return h;
    }

    b.conclusion(function (rows) {
      var Gs = analyse(rows), mg = Gs.filter(function (G) { return G.metal === 'mg' && G.fit; }), xs = Gs.filter(function (G) { return G.metal === 'x' && G.fit; }), h = '';
      if (!mg.length && !xs.length) return '<span class="muted">Record the volume of hydrogen for two or more different masses at the same room temperature. The best-fit line through the origin and your molar volume then appear here. Five or more masses give a reliable line.</span>';
      if (mg.length) h += '<b>Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g)</b>, so 1 mol of magnesium gives 1 mol of hydrogen.<br>';
      mg.forEach(function (G, i) {
        var v = G.fit.m * AR / 1000, K = G.T + 273, ideal = vm(G.T) / 1000;
        if (i) { h += '<br>At ' + G.T + ' °C (' + G.pts.length + ' readings): gradient = ' + grp(G.fit.m) + ' ' + UG + ', so molar volume = <b>' + v.toFixed(1) + ' ' + UV + '</b>.' + faults(G); return; }
        h += '<br>Room at ' + G.T + ' °C (' + G.pts.length + ' readings): gradient of the line through the origin = <b>' + grp(G.fit.m) + ' ' + UG + '</b>. So 1 g of magnesium gives ' + grp(G.fit.m) + ' cm³ of hydrogen, and 1 mol of magnesium (' + AR + ' g) gives ' + grp(G.fit.m) + ' × ' + AR + ' = ' + grp(G.fit.m * AR) + ' cm³. ';
        h += 'Your molar volume of hydrogen = <b>' + v.toFixed(1) + ' ' + UV + '</b>. That is ' + pct(v, 24) + ' the accepted ' + (AL ? '24.0 dm³ mol⁻¹ at room conditions.' : '24 dm³/mol at r.t.p.');
        if (!AL && Math.abs(G.T - 20) >= 4) h += ' Your room was at ' + G.T + ' °C. A gas ' + (G.T > 20 ? 'expands when it is warmer' : 'contracts when it is cooler') + ', so at this temperature one mole of gas occupies about ' + ideal.toFixed(1) + ' dm³.';
        h += faults(G);
        if (AL) {
          var lo = null, hi = null;
          G.pts.forEach(function (p) { if (!(p.y > 0)) return; if (!lo || p.x < lo.x) lo = p; if (!hi || p.x > hi.x) hi = p; });
          h += '<br><br><b>Ideal gas check.</b> From pV = nRT, the volume of 1 mol at ' + K + ' K and 101 kPa is RT/p = 8.31 × ' + K + ' ÷ 101 000 = ' + (ideal / 1000).toFixed(4) + ' m³ = ' + ideal.toFixed(1) + ' dm³ mol⁻¹. Your value is ' + pct(v, ideal) + ' this.';
          h += '<br><b>Standard conditions.</b> At constant pressure V is proportional to T, so at 273 K and 101 kPa your molar volume becomes ' + v.toFixed(1) + ' × 273 ÷ ' + K + ' = <b>' + (v * 273 / K).toFixed(1) + ' dm³ mol⁻¹</b> (accepted value 22.4 dm³ mol⁻¹).';
          if (lo && hi) {
            var u = function (p) { var a = 0.001 / p.x * 100, c = 1 / p.y * 100; return p.x.toFixed(3) + ' g and ' + p.y.toFixed(0) + ' cm³: ' + a.toFixed(1) + '% + ' + c.toFixed(1) + '% = ' + (a + c).toFixed(1) + '%'; };
            h += '<br><b>Uncertainty.</b> Take ±0.001 g for each mass and ±1 cm³ for each volume (±0.5 cm³ at the start and at the end). ' + (lo === hi ? 'For ' + u(lo) + '.' : 'Smallest piece, ' + u(lo) + '. Largest piece, ' + u(hi) + '. Larger pieces give a smaller percentage uncertainty, as long as the gas still fits in the syringe.');
          }
        }
      });
      xs.forEach(function (G, i) {
        var K = G.T + 273, ideal = vm(G.T), n1 = G.fit.m / ideal, ar = 1 / n1;
        h += (h ? '<br><br>' : '') + (i ? '' : '<b>Unknown metal X.</b> X(s) + 2HCl(aq) → XCl₂(aq) + H₂(g), so 1 mol of X gives 1 mol of hydrogen. ');
        h += 'At ' + G.T + ' °C (' + G.pts.length + ' readings): gradient = <b>' + grp(G.fit.m) + ' cm³ g⁻¹</b>. From pV = nRT, 1 mol of gas occupies ' + grp(ideal) + ' cm³ at ' + K + ' K and 101 kPa, so 1 g of X gives ' + grp(G.fit.m) + ' ÷ ' + grp(ideal) + ' = ' + n1.toFixed(4) + ' mol of H₂. So 1 g of X is ' + n1.toFixed(4) + ' mol, and A<sub>r</sub> = 1 ÷ ' + n1.toFixed(4) + ' = <b>' + ar.toFixed(1) + '</b>.';
        if (ar > 62.5 && ar < 68.5) h += ' The closest metal that forms 2+ ions is zinc (A<sub>r</sub> = 65.4).';
        h += faults(G);
      });
      if (AL && mg.length && !xs.length) h += '<br><br>Next, choose the unknown metal X and take readings for several lengths to find its relative atomic mass.';
      return h;
    });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 146, y: 210, w: 104, h: 136, tip: 'Touch the flask to start the reaction', onTap: function () { tapBtn('start'); } });
    b.hotspot({ x: 10, y: 340, w: 100, h: 52, tip: 'Touch the balance to weigh', onTap: function () { tapBtn('weigh'); } });
    b.work({ intro: 'Use your magnesium readings. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your volume of hydrogen against mass of magnesium line', unit: 'cm³ g⁻¹', dp: 0, tol: 0.05, need: 'Record the volume for two or more masses of magnesium first.', answer: function (rows) { var G = analyse(rows).filter(function (x) { return x.metal === 'mg' && x.fit; })[0]; return G ? G.fit.m : null; }, how: 'The line passes through the origin: gradient = V ÷ m, from a point far along the line.' },
      { id: 'Vm', q: 'Molar volume of hydrogen at room conditions, from your gradient (Ar of Mg = 24.3)', unit: 'dm³ mol⁻¹', dp: 1, tol: 0.05, need: 'Record the volume for two or more masses of magnesium first.', answer: function (rows) { var G = analyse(rows).filter(function (x) { return x.metal === 'mg' && x.fit; })[0]; return G ? G.fit.m * 24.3 / 1000 : null; }, how: 'One mole of Mg gives one mole of H₂. Volume per mole = gradient × 24.3 g mol⁻¹, then divide by 1000 to change cm³ to dm³.' },
      { id: 'unc', q: 'Percentage uncertainty in the first mass in your table, taking the balance as ±0.001 g', unit: '%', dp: 1, tol: 0.06, abs: 0.1, need: 'Record a reading first.', answer: function (rows) { var r = rows[0]; return r && parseFloat(r.m) > 0 ? 0.001 / parseFloat(r.m) * 100 : null; }, how: 'Percentage uncertainty = (0.001 ÷ m) × 100. Small masses have a large percentage uncertainty.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Some hydrogen escapes before the bung is fitted.', ok: 1, why: 'The volume collected is too small.' },
        { t: 'The magnesium has an oxide layer.', ok: 1, why: 'Part of the mass is not magnesium, so less hydrogen forms.' },
        { t: 'The gas is warm when it is first collected.', ok: 1, why: 'A warm gas occupies a larger volume.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Hydrogen is less dense than air.', ok: 0, why: 'This has no effect on the volume collected.' },
        { t: 'The acid is in excess.', ok: 0, why: 'That is intended, so that all the magnesium reacts.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Clean the magnesium with emery paper before weighing it.', ok: 1, why: 'The mass weighed is then all magnesium.' },
        { t: 'Hold the magnesium in a small tube and tip it into the acid after the bung is in.', ok: 1, why: 'No gas is lost at the start.' },
        { t: 'Wait for the gas to cool to room temperature before reading the volume.', ok: 1, why: 'The volume is then measured at room conditions.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a larger piece than the syringe can hold.', ok: 0, why: 'Gas would be lost once the syringe is full.' },
        { t: 'Read the volume before the fizzing stops.', ok: 0, why: 'The reaction must be complete.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why the hydrochloric acid must be in excess, and why the ribbon is cleaned with emery paper before it is weighed.', a: 'With the acid in excess, all the magnesium reacts, so the moles of hydrogen equal the moles of magnesium weighed out. The ribbon is coated with magnesium oxide. The oxide adds to the mass but reacts with the acid to give water, not hydrogen, so the volume of gas would be too small for the mass recorded.', marks: 3 },
      { q: '0.075 g of magnesium reacts completely with excess acid. Use pV = nRT to calculate the volume of hydrogen, in cm³, at 298 K and 101 kPa. (Aᵣ: Mg = 24.3; R = 8.31 J K⁻¹ mol⁻¹)', a: 'n(Mg) = 0.075 ÷ 24.3 = 3.09 × 10⁻³ mol, and n(H₂) is the same. V = nRT ÷ p = 3.09 × 10⁻³ × 8.31 × 298 ÷ 101 000 = 7.57 × 10⁻⁵ m³ = 75.7 cm³.', marks: 3 },
      { q: '0.150 g of a Group 2 metal M reacts with excess acid and gives 90.0 cm³ of hydrogen at room conditions. Find the relative atomic mass of M and identify it. (Molar gas volume = 24.0 dm³ mol⁻¹)', a: 'n(H₂) = 90.0 ÷ 24 000 = 3.75 × 10⁻³ mol. M + 2HCl → MCl₂ + H₂, so n(M) = 3.75 × 10⁻³ mol. Aᵣ = 0.150 ÷ 3.75 × 10⁻³ = 40.0. M is calcium.', marks: 3 },
      { q: 'State three sources of error in this experiment. For each one, say whether it makes the molar volume too high or too low.', a: 'Gas escaping before the bung is fitted, or through a leaking joint: too low. Friction in the syringe, so the plunger sticks: too low. Reading the volume while the gas is still warm from the exothermic reaction: too high. An oxide layer left on the ribbon: too low.', marks: 3 }
    ] : [
      { q: 'Why must the hydrochloric acid be in excess?', a: 'So that all the magnesium reacts. Then the amount of hydrogen depends only on the mass of magnesium that was weighed, and moles of hydrogen = moles of magnesium.', marks: 2 },
      { q: 'Why is the magnesium ribbon cleaned with emery paper before it is weighed?', a: 'The ribbon is covered with a layer of magnesium oxide. The oxide adds to the mass but it reacts with the acid without giving hydrogen. If it is left on, the volume of gas is too small for the mass recorded.', marks: 2 },
      { q: 'A student gets a molar volume of 21 dm³/mol. Suggest two errors in the method that give a low result.', a: 'Any two: some hydrogen escaped before the bung was fitted; a joint leaked; the syringe plunger stuck; the ribbon was not cleaned; the reading was taken before the reaction had finished.', marks: 2 },
      { q: 'Calculate the volume of hydrogen, at r.t.p., made when 0.048 g of magnesium reacts with excess hydrochloric acid. (Aᵣ: Mg = 24. One mole of gas occupies 24 dm³ at r.t.p.)', a: 'Moles of Mg = 0.048 ÷ 24 = 0.0020 mol. Mg + 2HCl → MgCl₂ + H₂, so moles of H₂ = 0.0020 mol. Volume = 0.0020 × 24 = 0.048 dm³ = 48 cm³.', marks: 3 }
    ]);
  }
});
})();
