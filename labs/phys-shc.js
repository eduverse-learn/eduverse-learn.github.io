/* EduVerse lab: specific heat capacity of a metal block by electrical heating.
   The model has three parts: the heater (small heat capacity, hotter than the block), the block (loses energy to the
   room at a rate set by the lagging) and a thermometer that lags a little behind the block. Together they give the
   real shape of the curve: a slow start, a straight rise, a further rise after switch-off, then cooling. */
(function () {
"use strict";
var L = window.EVLab, esc = window.EV.esc;
/* c in J/(kg °C); rho in kg/m³ sets the size of a 1.00 kg block and so its surface area */
var METALS = {
  al: { name: 'aluminium', c: 900, rho: 2700, col: '#b7c0ca' },
  cu: { name: 'copper', c: 385, rho: 8960, col: '#c8834f' },
  fe: { name: 'iron', c: 450, rho: 7870, col: '#7f8995', about: 1 },
  br: { name: 'brass', c: 380, rho: 8500, col: '#c9a84c', about: 1 }
};
L.add({
  id: 'phys-shc',
  title: 'Specific heat capacity of a metal block',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 4 theory and Paper 5 planning and analysis' },
  aim: { o: 'Find the specific heat capacity of a metal by heating a 1.00 kg block with an electrical heater, and see how lagging changes the result.', a: 'Find the specific heat capacity of a metal from the gradient of a temperature–time graph for an electrically heated block, and estimate the correction for heat loss.' },
  theory: { o: 'The energy supplied by the heater is E = VIt. If all of this energy heats the block, E = mcΔθ, so <b>c = VIt ÷ (m × Δθ)</b>. Any energy that escapes to the surroundings makes Δθ smaller and the value of c too high.', a: 'While no energy is lost, the electrical power heats the block at a steady rate: VI = mc × (Δθ/Δt). So <b>c = VI ÷ (m × gradient)</b>, where the gradient is that of the straight part of the temperature–time graph. Energy lost to the surroundings reduces the gradient and makes c too large.' },
  apparatus: ['1.00 kg metal block with two holes (aluminium, copper, iron or brass)', '12 V immersion heater', '12 V d.c. power supply and switch', 'ammeter in series with the heater, voltmeter in parallel with it', 'thermometer, −10 °C to 110 °C in 1 °C divisions', 'stop clock', 'lagging (insulation) and a heatproof mat'],
  method: { o: ['Choose the metal. Leave the lagging on for your first run.', 'Record the temperature of the block at t = 0, before you switch on.', 'Switch on the heater. The stop clock starts and stops at each minute so that you can take your readings.', 'Every 60 s record the temperature, the p.d. and the current. Read the thermometer to the nearest 0.5 °C.', 'At 600 s (10 minutes) record the readings, then switch off the heater. Keep recording every 60 s for another 4 or 5 minutes and find the highest temperature reached.', 'Use E = VIt and c = E ÷ (m × Δθ) to find the specific heat capacity.', 'Set up a new run with a cool block and the lagging off. Compare the two values of c.'], a: ['Choose the metal. Leave the lagging on for your first run.', 'Record the temperature of the block at t = 0, before you switch on.', 'Switch on the heater. The stop clock starts and stops at each minute so that you can take your readings.', 'Every 60 s record the temperature, the p.d. and the current. Read the thermometer to the nearest 0.5 °C.', 'At 600 s record the readings, then switch off the heater. Keep recording every 60 s for at least 5 more minutes, so that you have the highest temperature and the rate of cooling after it.', 'Plot temperature against time. Find the gradient of the straight part and use c = VI ÷ (m × gradient).', 'Repeat with a cool block and no lagging. Use the cooling part of the curve to estimate the correction for heat loss.'] },
  safety: ['The heater and the block get hot. Do not touch them, and let the block cool before you move it.', 'Never switch on an immersion heater outside the block: it overheats.', 'A few drops of oil in each hole give good thermal contact between the heater, the thermometer and the block.', 'Read the thermometer at eye level, to the nearest half division (0.5 °C).', 'Lagging and a heatproof mat reduce the energy transferred to the surroundings.', 'After switch-off the temperature still rises for a short time. Use the highest reading.'],
  setup: function (b) {
    var C = b.col, A = b.art, lvA = b.level === 'a', UNIT = lvA ? 'J kg⁻¹ K⁻¹' : 'J/(kg °C)';
    var M = 1, CH = 6, GH = 0.45, TAU = 10, SPEED = 12, TMAX = 1800, HEAT = 600;
    var st = { metal: 'al', lag: true, run: 1, on: false, started: false, ended: false, waiting: false, tm: 0, ton: 0, Tr: 21, Tb: 21, Th: 21, Tt: 21, emf: 12.3, Rh: 3.2, V: 0, I: 0, lastS: 0 }, nRows = 0, T = null;
    function fresh() {
      st.on = st.started = st.ended = st.waiting = false; st.tm = st.ton = st.lastS = 0;
      st.Tr = b.rand(19.5, 23.5); st.Tb = st.Th = st.Tt = st.Tr; st.emf = b.rand(12.15, 12.45); st.Rh = b.rand(3.1, 3.3); st.V = st.I = 0;
    }
    fresh();
    /* rate of energy loss per °C above room temperature, in W/°C: it scales with the surface area of the block */
    function lossK() { return (st.lag ? 0.025 : 0.32) * Math.pow(2700 / METALS[st.metal].rho, 2 / 3); }
    function elec() { var R = st.Rh * (1 + 0.00015 * (st.Th - st.Tr)), I = st.emf / (R + 0.08); return { I: I, V: I * R }; }
    function sample() { if (st.on) { var e = elec(); st.V = e.V * (1 + b.noise(0.002)); st.I = e.I * (1 + b.noise(0.003)); } else { st.V = st.I = 0; } st.lastS = st.tm; }
    function advance(dt) {
      var m = METALS[st.metal], k = lossK();
      while (dt > 1e-9) {
        var h = Math.min(0.5, dt), e = st.on ? elec() : null, P = e ? e.V * e.I : 0, q = GH * (st.Th - st.Tb);
        st.Th += (P - q) / CH * h;
        st.Tb += (q - k * (st.Tb - st.Tr)) / (M * m.c) * h;
        st.Tt += (st.Tb - st.Tt) / TAU * h;
        if (st.on) st.ton += h;
        st.tm += h; dt -= h;
      }
    }
    function label() { return st.run + ': ' + METALS[st.metal].name + (st.lag ? ', lagged' : ', no lagging'); }
    function runRows() { return b.rows().filter(function (r) { return r.rn === st.run; }); }
    function isOn(r) { return Number(r.V) * Number(r.I) > 0; }

    b.stageSize(640, 400); b.scene({ bench: 186 });
    var cMetal = b.control({ id: 'metal', label: 'Metal block (1.00 kg)', type: 'select', options: [['al', 'Aluminium'], ['cu', 'Copper'], ['fe', 'Iron'], ['br', 'Brass']], value: 'al', onChange: function (v) { rearrange(function () { st.metal = METALS[v] ? v : 'al'; }); } });
    var cLag = b.control({ id: 'lag', label: 'Lagging (insulation) round the block', type: 'toggle', value: true, onChange: function (v) { rearrange(function () { st.lag = !!v; }); } });
    /* changing the block or the lagging before switch-on starts a new run if this one already has a reading */
    function rearrange(change) { if (st.started) return; var used = runRows().length > 0; change(); if (used) st.run++; fresh(); b.note(used ? 'The apparatus has changed, so this is a new run. Record the starting temperature again.' : '', 'gold'); sync(); }

    b.draw(function (g) {
      var m = METALS[st.metal], s = Math.pow(2700 / m.rho, 1 / 3), bw = Math.round(150 * s), bh = Math.round(130 * s);
      var cx = 392, base = 346, bx = cx - bw / 2, by = base - bh, hx = Math.round(cx - bw * 0.22), tx = Math.round(cx + bw * 0.22);
      var capY = by - 46, y2 = capY + 8, vy = (90 + y2) / 2, ex = st.Tb - st.Tr, w = st.on ? C.teal : C.ink, pad = st.lag ? 14 : 0;
      /* mat, lagging, block */
      A.rect(g, cx - 112, base, 224, 8, C.dark, C.rim, 2); A.label(g, 'heatproof mat', cx, base + 21, { align: 'center', size: 11 });
      if (st.lag) { g.save(); g.setLineDash([5, 4]); A.rect(g, bx - 14, by - 14, bw + 28, bh + 14, 'rgba(240,200,120,.2)', C.wood, 5); g.restore(); A.leader(g, 'lagging', bx - 40, by + bh - 10, bx - 9, by + bh - 18, { size: 11 }); }
      A.block(g, bx, by, bw, bh, m.col);
      if (ex > 0.5) A.rect(g, bx, by, bw, bh, 'rgba(255,90,50,' + Math.min(0.4, ex / 160).toFixed(3) + ')', null, 3);
      A.rect(g, hx - 7, by, 14, bh * 0.76, 'rgba(7,9,12,.78)'); A.rect(g, tx - 6, by, 12, bh * 0.72, 'rgba(7,9,12,.78)');
      A.label(g, m.name + ' 1.00 kg', cx, by + bh * 0.89, { align: 'center', color: '#0b0e12', bold: true, size: 11 });
      /* energy escaping from the block */
      var W = lossK() * ex;
      if (W > 0.25) {
        var len = 8 + Math.min(26, W * 3), xl = bx - pad - 5, xr = bx + bw + pad + 5, red = 'rgba(255,107,107,.85)';
        [0.3, 0.7].forEach(function (f) { var y = by + bh * f; A.arrow(g, xl, y, xl - len, y, red); A.arrow(g, xr, y, xr + len, y, red); });
        A.label(g, 'energy lost', xl - len - 5, by + bh * 0.5, { align: 'right', color: C.bad, size: 11 });
      }
      /* heater: it glows as it warms up */
      var hot = Math.max(0, Math.min(1, (st.Th - st.Tr) / 100)), hc = 'rgb(' + Math.round(154 + 101 * hot) + ',' + Math.round(164 - 57 * hot) + ',' + Math.round(176 - 116 * hot) + ')';
      A.rect(g, hx - 4, capY + 14, 8, by + bh * 0.7 - capY - 14, hc, 'rgba(255,255,255,.3)', 3);
      A.rect(g, hx - 10, capY, 20, 16, C.dark, C.ink, 3);
      A.leader(g, 'immersion heater', hx - 26, capY + 26, hx - 5, capY + 28, { size: 11 });
      /* thermometer in the second hole */
      A.thermometer(g, tx, 62, by + bh * 0.6 + 8 - 62, { t: st.Tt, min: -10, max: 110 });
      A.label(g, 'thermometer', tx + 9, 68, { size: 11 });
      /* circuit laid out on the bench: supply, switch and ammeter in series with the heater; voltmeter across the heater */
      var sp = A.supply(g, 22, 150, 106, 54, { value: st.on ? '12.0 V' : 'off', label: '12 V d.c. supply', on: st.on }), SL = [152, 134], SR = [204, 134];
      A.wire(g, [[hx - 10, y2], [300, capY + 34], [170, 222], [108, 214], sp.minus], '#20252b', 3.4);
      A.wire(g, [sp.plus, [132, 178], [146, 152], SL], '#c0392b', 3.4); A.wire(g, [SR, [222, 130], [238, 124]], '#c0392b', 3.4);
      A.wire(g, [[332, 124], [346, 132], [hx - 2, capY - 10], [hx, capY + 2]], '#c0392b', 3.4);
      A.shadow(g, 180, 152, 46, 5, .35); A.box3(g, 140, 136, 76, 12, { d: 9, color: '#3a2d22' });
      A.post(g, SL[0], SL[1] + 4, '#b9882a'); A.post(g, SR[0], SR[1] + 4, '#b9882a');
      A.wire(g, [[SL[0], SL[1] - 3], st.on ? [SR[0], SR[1] - 3] : [SR[0] - 8, SR[1] - 26]], '#dfe6ea', 5); A.ball(g, st.on ? SR[0] - 12 : SR[0] - 14, st.on ? SR[1] - 8 : SR[1] - 28, 5.5, '#c0392b');
      A.label(g, 'switch (' + (st.on ? 'closed' : 'open') + ')', 178, 94, { align: 'center', size: 11, color: C.ink });
      A.meter(g, 236, 100, { label: 'AMMETER', value: st.I.toFixed(2), unit: 'A' });
      A.wire(g, [[280, 240], [300, 222], [hx - 6, capY + 6]], '#c0392b', 2); A.wire(g, [[280, 256], [304, 244], [hx - 12, y2 + 4]], '#20252b', 2);
      A.meter(g, 176, 226, { label: 'VOLTMETER', value: st.V.toFixed(2), unit: 'V', w: 104 });
      /* stop clock and run label */
      A.meter(g, 30, 262, { label: 'STOP CLOCK', value: st.tm.toFixed(0), unit: 's', color: C.gold });
      A.label(g, st.ended ? 'heater off: it was on for ' + st.ton.toFixed(0) + ' s' : st.on ? 'heater on' : 'heater not switched on yet', 30, 326, { size: 11, color: st.on ? C.teal : C.dim });
      A.label(g, 'Run ' + label(), 628, 22, { align: 'right', color: C.ink });
      /* magnified thermometer scale */
      A.line(g, [[tx + 4, 104], [534, 150]], C.faint, 1, [3, 4]);
      A.zoom(g, 534, 66, { value: st.Tt, minor: 1, major: 10, unit: '°C', title: 'Thermometer', w: 100, h: 230, divs: 12, color: C.bad });
      A.rect(g, 534 + 76, 181, 6, 113, 'rgba(255,107,107,.75)');
      A.label(g, 'Read the top of\nthe red thread', 584, 312, { align: 'center', size: 11 });
    });

    T = b.timer({ label: 'Stop clock', speed: SPEED, max: TMAX, onTick: function (t) {
      if (t <= st.tm) return;
      var mark = (Math.floor(st.tm / 60 + 1e-6) + 1) * 60;
      if (t >= mark - 0.45) {
        advance(mark - st.tm); st.tm = mark; if (st.on) st.ton = Math.round(st.ton); T.pause(); st.waiting = true; sample();
        var n = runRows().filter(function (r) { return r.t > 0 && !isOn(r); }).length;
        if (st.on && mark >= HEAT) b.note('t = ' + mark + ' s. You have heated the block for ' + (mark / 60) + ' minutes. Record this reading, then switch off the heater.', 'gold');
        else if (st.ended && n >= 5) b.note('t = ' + mark + ' s. You have enough readings after switch-off. Record this one if you wish, then look at your graph and the result below it.', 'ok');
        else b.note('t = ' + mark + ' s. The stop clock has stopped so that you can read the thermometer and the meters. Record the readings to carry on.', 'gold');
        sync();
      } else { advance(t - st.tm); if (st.tm - st.lastS > 7) sample(); }
      if (st.on && st.Tb > 100) { switchOff(); b.note('The block has passed 100 °C, so the heater has been switched off for safety. Heat for about 10 minutes only.', 'bad'); }
    }, onEnd: function () { if (st.on) switchOff(); st.waiting = false; b.note('The stop clock has reached 30 minutes. Set up a new run with a cool block.', 'gold'); sync(); } });

    function switchOff() { st.on = false; st.ended = true; st.ton = Math.round(st.ton); sample(); sync(); }
    var heatBtn = b.action('Switch on the heater', function () {
      if (st.ended) return;
      if (st.on) {
        switchOff(); b.note('Heater switched off after ' + st.ton.toFixed(0) + ' s. Keep recording every 60 s and watch what the temperature does next.', 'gold');
        if (!T.running() && runRows().some(function (r) { return r.t === Math.round(st.tm); })) { st.waiting = false; T.start(); sync(); }
        return;
      }
      if (!runRows().some(function (r) { return r.t === 0; })) { b.note('Record the temperature of the block at t = 0 before you switch on. Without the starting temperature you cannot find the temperature rise.', 'bad'); return; }
      st.on = true; st.started = true; st.waiting = false; sample(); T.start(); sync();
      b.note('The heater is on. The stop clock runs ' + SPEED + ' times faster than real time and stops at each minute for your readings.', 'ok');
    }, { gold: true, id: 'heater' });
    var recBtn = b.action('Record the readings', function () {
      if (T.running()) { advance(Math.max(0, T.t() - st.tm)); T.pause(); st.waiting = true; sample(); }
      var t = Math.round(st.tm), man = document.getElementById('lb-manual');
      if (runRows().some(function (r) { return r.t === t; })) { b.note('You have already recorded the readings at t = ' + t + ' s for this run.' + (st.started ? ' Press “Continue timing”.' : ' Now switch on the heater.'), 'gold'); sync(); return; }
      b.record({ run: label(), rn: st.run, mk: st.metal, lag: st.lag ? 1 : 0, t: t, th: Math.round((st.Tt + (man && man.checked ? 0 : b.noise(0.1))) * 2) / 2, V: Math.round(st.V * 100) / 100, I: Math.round(st.I * 100) / 100, ton: Math.round(st.ton) });
      sync();
    }, { id: 'record' });
    var goBtn = b.action('Continue timing', function () { st.waiting = false; b.note(''); T.start(); sync(); }, { id: 'go' });
    b.action('New run with a cool block', function () {
      if (runRows().length) st.run++;
      T.reset(); fresh(); sync();
      b.note('A cool block is ready. Choose the metal and the lagging, then record the starting temperature.', 'ok');
    }, { id: 'newrun' });
    function sync() {
      heatBtn.textContent = st.on ? 'Switch off the heater' : 'Switch on the heater'; heatBtn.disabled = st.ended;
      goBtn.disabled = !(st.started && !T.running() && st.tm < TMAX);
      recBtn.disabled = st.tm >= TMAX && !st.waiting;
      cMetal.disable(st.started); cLag.disable(st.started);
    }
    /* when a reading goes into the table, the stop clock carries on */
    b.onChange = function (rows) {
      if (rows.length > nRows && st.started && st.waiting && st.tm < TMAX) {
        if (st.on && st.tm >= HEAT) b.note('Reading recorded. Now switch off the heater: the stop clock then carries on. To heat for longer, press “Continue timing”.', 'gold');
        else { st.waiting = false; b.note(''); T.start(); }
      }
      nRows = rows.length; sync(); b.redraw();
    };

    b.table({ columns: [
      { id: 'run', head: 'Run', text: true },
      { id: 't', head: 'Time t / s', dp: 0 },
      { id: 'th', head: 'Temp. θ / °C', dp: 1, read: { tol: 0.5, hint: 'Each small division is 1 °C and the numbers go up in tens. Read the top of the red thread to the nearest 0.5 °C.' } },
      { id: 'V', head: 'p.d. V / V', dp: 2 },
      { id: 'I', head: 'Current I / A', dp: 2 },
      { id: 'E', head: 'Energy VIt / J', dp: 0, calc: function (r) { return isOn(r) ? r.V * r.I * r.t : Number(r.t) === 0 ? 0 : NaN; } }
    ], max: 150, empty: 'No readings yet. Record the starting temperature at t = 0, then switch on the heater and record every 60 s.' });
    /* rows restored from an earlier visit belong to finished runs: start a new one */
    b.rows().forEach(function (r) { if (r.rn >= st.run) st.run = r.rn + 1; });
    nRows = b.rows().length;

    b.graph({ title: 'Graph of temperature against time', x: 't', y: 'th', xLabel: 'time t / s', yLabel: 'temperature θ / °C', fit: 'none', series: 'run', seriesLabel: 'Run ', zeroY: false });
    if (lvA) b.graph({ title: 'Straight part of the heating curve (heater on, from 120 s)', x: 't', y: 'th', xLabel: 'time t / s', yLabel: 'temperature θ / °C', fit: 'linear', series: 'run', seriesLabel: 'Run ', zeroY: false, filter: function (r) { return isOn(r) && r.t >= 120; } });

    function mean(a, k) { var s = 0; a.forEach(function (r) { s += Number(r[k]); }); return s / a.length; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function analyse(rows) {
      var by = {}, order = [];
      rows.forEach(function (r) { if (r.rn == null) return; if (!by[r.rn]) { by[r.rn] = []; order.push(r.rn); } by[r.rn].push(r); });
      return order.map(function (k) {
        var rs = by[k].slice().sort(function (p, q) { return p.t - q.t; }), o = { rn: k, name: 'Run ' + rs[0].run, m: METALS[rs[0].mk] || METALS.al, lag: !!rs[0].lag };
        var start = rs.filter(function (r) { return Number(r.t) === 0; })[0], on = rs.filter(isOn), later = rs.filter(function (r) { return r.t > 0; }), off = later.filter(function (r) { return !isOn(r); });
        if (!start || !on.length) return o;
        var pk = later[0]; later.forEach(function (r) { if (Number(r.th) > Number(pk.th)) pk = r; });
        o.V = r2(mean(on, 'V')); o.I = r2(mean(on, 'I')); o.th0 = Number(start.th); o.thMax = Number(pk.th);
        o.heating = !off.length; o.tH = off.length ? Number(off[0].ton) : Number(on[on.length - 1].t); o.nOff = off.length; o.peakLast = pk === later[later.length - 1];
        o.rise = o.thMax - o.th0; o.E = o.V * o.I * o.tH;
        if (o.rise > 0 && o.tH > 0) o.c = o.E / (M * o.rise);
        var kinds = {}, pts = on.filter(function (r) { return r.t >= 120; }).map(function (r) { kinds[r.t] = 1; return { x: Number(r.t), y: Number(r.th) }; });
        if (Object.keys(kinds).length >= 3) { var f = b.linfit(pts); if (f && f.m > 0) { o.grad = f.m; o.cg = o.V * o.I / (M * f.m); o.g0 = pts[0].x; o.g1 = pts[pts.length - 1].x; } }
        var cool = later.filter(function (r) { return r.t >= pk.t; });
        if (!o.heating && !isOn(cool[cool.length - 1]) && cool.length >= 3 && o.c) { var fc = b.linfit(cool.map(function (r) { return { x: Number(r.t), y: Number(r.th) }; })); if (fc) { o.rate = Math.max(0, -fc.m); o.riseC = o.rise + 0.5 * o.rate * o.tH; o.cc = o.E / (M * o.riseC); } }
        return o;
      });
    }
    function versus(c, m) { var d = (c - m.c) / m.c * 100; return Math.abs(d) < 0.05 ? 'the same as the accepted value' : Math.abs(d).toFixed(1) + '% ' + (d > 0 ? 'above' : 'below') + ' the accepted value'; }
    b.conclusion(function (rows) {
      var runs = analyse(rows).filter(function (o) { return o.c; });
      if (!runs.length) return '<span class="muted">Record the starting temperature, switch on the heater and record every 60 s. Your value of the specific heat capacity appears here as soon as there is a temperature rise.</span>';
      var o = runs[runs.length - 1], m = o.m, acc = (m.about ? 'about ' : '') + m.c + ' ' + UNIT, E = Math.round(o.E);
      var h = '<strong>' + esc(o.name) + '.</strong> ' + (o.heating ? 'So far the heater has been on for t = ' : 'The heater was on for t = ') + o.tH + ' s. Mean p.d. V = ' + o.V.toFixed(2) + ' V and mean current I = ' + o.I.toFixed(2) + ' A, so the energy supplied is E = VIt = ' + o.V.toFixed(2) + ' × ' + o.I.toFixed(2) + ' × ' + o.tH + ' = <b>' + E + ' J</b>.<br>' +
        'Temperature rise Δθ = ' + (o.heating ? 'latest' : 'highest') + ' reading − starting reading = ' + o.thMax.toFixed(1) + ' − ' + o.th0.toFixed(1) + ' = <b>' + o.rise.toFixed(1) + ' °C</b>.<br>' +
        'c = E ÷ (m × Δθ) = ' + E + ' ÷ (1.00 × ' + o.rise.toFixed(1) + ') = <b>' + b.sig(o.c, 3) + ' ' + UNIT + '</b>. The accepted value for ' + m.name + ' is ' + acc + ': your value is ' + versus(o.c, m) + '.';
      if (o.heating) h += '<br>Switch off after about 600 s and keep recording. The temperature goes on rising for a short time, and the highest reading is the one to use.';
      else if (o.peakLast && o.nOff < 3) h += '<br>The temperature may still be rising. Take more readings after switch-off until it starts to fall.';
      else if (o.rise < 10) h += '<br>The temperature rise is small, so the ±0.5 °C uncertainty in each reading is a large fraction of it. Heat for longer.';
      else if (!o.lag) h += '<br>Without lagging, energy was transferred from the hot block to the surroundings all the time. The temperature rise is smaller than it should be for the energy supplied, so this value of c is too high.';
      else if (o.c > m.c) h += '<br>A value a little above the accepted one is expected: some energy still escapes through the lagging, and some heats the heater and the thermometer instead of the block.';
      if (lvA) {
        if (o.cg) h += '<br><strong>Gradient method.</strong> Gradient of the straight part (' + o.g0 + ' s to ' + o.g1 + ' s) = ' + o.grad.toFixed(4) + ' °C s⁻¹, which is the same as ' + o.grad.toFixed(4) + ' K s⁻¹. c = VI ÷ (m × gradient) = ' + o.V.toFixed(2) + ' × ' + o.I.toFixed(2) + ' ÷ (1.00 × ' + o.grad.toFixed(4) + ') = <b>' + b.sig(o.cg, 3) + ' ' + UNIT + '</b>, ' + versus(o.cg, m) + '.';
        else h += '<br><strong>Gradient method.</strong> Record at least three readings between 120 s and switch-off to get the gradient of the straight part.';
        if (o.cc && o.rate > 0.0004) h += '<br><strong>Correction for heat loss.</strong> After the highest reading the temperature fell at about ' + o.rate.toFixed(4) + ' °C s⁻¹. During heating the block was, on average, about half as far above room temperature, so it lost energy at about half this rate. Add ½ × ' + o.rate.toFixed(4) + ' × ' + o.tH + ' = ' + (0.5 * o.rate * o.tH).toFixed(1) + ' °C to the rise: corrected Δθ = ' + o.riseC.toFixed(1) + ' °C and c = <b>' + b.sig(o.cc, 3) + ' ' + UNIT + '</b>, ' + versus(o.cc, m) + '.';
        else if (o.cc) h += '<br><strong>Correction for heat loss.</strong> The temperature hardly fell after the highest reading, so the rate of loss is too small to measure with this thermometer. The correction is negligible.';
        else if (!o.heating) h += '<br><strong>Correction for heat loss.</strong> Record at least two more readings after the highest temperature to find the rate of cooling.';
      }
      var others = runs.slice(0, -1);
      if (others.length) h += '<br><strong>Your other runs:</strong> ' + others.map(function (p) { return esc(p.name) + ': c = ' + b.sig(p.c, 3) + ' ' + UNIT + ', ' + versus(p.c, p.m).replace(' the accepted value', ''); }).join('; ') + '.';
      var pair = others.filter(function (p) { return p.m === m && p.lag !== o.lag; })[0];
      if (pair) { var lg = o.lag ? o : pair, nl = o.lag ? pair : o; h += ' For ' + m.name + ': ' + b.sig(lg.c, 3) + ' ' + UNIT + ' with lagging and ' + b.sig(nl.c, 3) + ' ' + UNIT + ' without. ' + (nl.c > lg.c ? 'The lagging reduced the energy lost, so that value is closer to the accepted one.' : 'Check your readings: the run without lagging should give the higher value.'); }
      return h;
    });

    /* touch the switch to turn the heater on or off */
    b.hotspot({ x: 138, y: 100, w: 84, h: 50, tip: 'Touch the switch', onTap: function () { if (!heatBtn.disabled) heatBtn.click(); } });
    b.work({ intro: 'Use your latest run. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'E', q: 'Energy supplied by the heater in your latest run', unit: 'J', dp: 0, tol: 0.03, need: 'Switch on the heater and record readings first.', answer: function (rows) { var runs = analyse(rows).filter(function (o) { return o.c; }); return runs.length ? runs[runs.length - 1].E : null; }, how: 'E = VIt, using the mean p.d., the mean current and the time the heater was on.' },
      { id: 'c', q: 'Specific heat capacity of the metal (the block has a mass of 1.00 kg)', unit: UNIT, dp: 0, tol: 0.05, need: 'Switch on the heater and record readings first.', answer: function (rows) { var runs = analyse(rows).filter(function (o) { return o.c; }); return runs.length ? runs[runs.length - 1].c : null; }, how: 'c = E ÷ (m × Δθ), where Δθ is the highest reading minus the starting reading.' },
      { id: 'unc', q: 'Percentage uncertainty in your temperature rise, taking each thermometer reading as ±0.5 °C', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Switch on the heater and record readings first.', answer: function (rows) { var runs = analyse(rows).filter(function (o) { return o.c; }); return runs.length && runs[runs.length - 1].rise > 0 ? 1 / runs[runs.length - 1].rise * 100 : null; }, how: 'The rise is the difference of two readings, each ±0.5 °C, so it is uncertain by ±1 °C. Percentage = (1 ÷ Δθ) × 100.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Some energy is transferred to the surroundings and not to the block.', ok: 1, why: 'The measured temperature rise is too small, so c comes out too high.' },
        { t: 'The thermometer reads the temperature at one place, not the whole block.', ok: 1, why: 'The block is not all at the same temperature while it is heated.' },
        { t: 'Some energy heats the heater and the thermometer themselves.', ok: 1, why: 'Not all the energy supplied goes into the block.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The block is made of metal.', ok: 0, why: 'Metals conduct well, which helps the block reach an even temperature.' },
        { t: 'The ammeter is connected in series with the heater.', ok: 0, why: 'That is the correct way to connect an ammeter.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Lag the block with insulation, including the top and the base.', ok: 1, why: 'Less energy escapes to the surroundings.' },
        { t: 'Put a few drops of oil in the thermometer hole.', ok: 1, why: 'It gives good thermal contact with the block.' },
        { t: 'Keep recording after switch-off and use the highest temperature reached.', ok: 1, why: 'Energy is still spreading through the block.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Heat for a shorter time.', ok: 0, why: 'A small temperature rise has a larger percentage uncertainty.' },
        { t: 'Use a block with a smaller specific heat capacity.', ok: 0, why: 'That changes the quantity being measured.' }
      ] }
    ] });
    b.questions(lvA ? [
      { q: 'Explain why using the gradient of the straight part of the temperature–time graph is better than using one temperature rise.', a: 'The gradient uses many readings, so random errors in single readings are averaged by the best-fit line. It leaves out the curved start, where the heater and the block are still warming up. A constant (systematic) error in the thermometer, or in the starting reading, does not change the gradient.', marks: 3 },
      { q: 'For a block with no lagging the graph becomes less steep as the temperature rises. Explain why.', a: 'The rate of energy loss to the surroundings increases as the temperature difference between the block and the room increases. The net power heating the block, VI − rate of loss, therefore falls, and the rate of rise of temperature = net power ÷ (mc) falls with it.', marks: 2 },
      { q: 'Describe how readings taken after switch-off can be used to correct the temperature rise for heat loss.', a: 'Keep recording after switch-off and find the rate of fall of temperature just after the highest reading. This is the rate of fall due to heat loss at the highest temperature. During heating the mean excess temperature was about half the final value, so the mean rate was about half as large. Add ½ × rate of fall × heating time to the measured rise.', marks: 3 },
      { q: 'Each thermometer reading has an uncertainty of ±0.5 °C and the temperature rise is 30.0 °C. Find the percentage uncertainty in the rise and suggest how to reduce it.', a: 'The rise is the difference of two readings, so the absolute uncertainties add: ±1.0 °C. Percentage uncertainty = 1.0 ÷ 30.0 × 100 = 3.3%. Reduce it with a larger temperature rise (heat for longer or use more power) or a thermometer or temperature sensor with a smaller division, for example 0.1 °C. A larger rise also means more heat loss, so the block must be well lagged.', marks: 3 }
    ] : [
      { q: 'Why is the block wrapped in lagging?', a: 'Lagging is an insulator. It reduces the energy transferred from the hot block to the surroundings, so nearly all the energy supplied by the heater goes into raising the temperature of the block. The result is closer to the true value.', marks: 2 },
      { q: 'A student’s value for c is higher than the accepted value. Explain why.', a: 'Some of the energy supplied is transferred to the surroundings, and some heats the heater and the thermometer. The temperature rise of the block is therefore smaller than it should be for the energy supplied. Since c = E ÷ (m × Δθ), a smaller Δθ gives a larger value of c.', marks: 3 },
      { q: 'Why does the temperature keep rising for a short time after the heater is switched off?', a: 'The heater is hotter than the block, and the metal near the heater is hotter than the metal near the thermometer. Energy is still being conducted through the block to the thermometer, and this takes time. The highest temperature reached should be used.', marks: 2 },
      { q: 'A 48 W heater is switched on for 5.0 minutes in a 1.0 kg block. The temperature rises by 16 °C. Calculate the specific heat capacity of the metal.', a: 'E = Pt = 48 × 300 = 14 400 J. c = E ÷ (m × Δθ) = 14 400 ÷ (1.0 × 16) = 900 J/(kg °C).', marks: 3 }
    ]);
    b.onReset(function () { st.run = 1; fresh(); nRows = 0; b.note(''); sync(); });
    sync();
  }
});
})();
