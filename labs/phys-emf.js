/* EduVerse lab: e.m.f. and internal resistance of a cell (A Level).
   The student sets a variable resistor, closes the switch, records the terminal p.d. and the current, and opens
   the switch again. V = E − Ir, so the V–I line gives E (intercept) and r (−gradient).
   A cell left on load polarises and runs down, so readings drift if the switch stays closed. */
(function () {
"use strict";
var L = window.EVLab;
/* E in V and r in Ω: each cell is given its own values inside these ranges. Rmax is the full resistance of the variable resistor used with it. */
var CELLS = {
  fresh: { name: 'new 1.5 V cell', E: [1.53, 1.60], r: [0.45, 0.60], Rmax: 15, rl: '0 to 15 Ω' },
  used: { name: 'used 1.5 V cell', E: [1.36, 1.45], r: [1.8, 2.3], Rmax: 15, rl: '0 to 15 Ω' },
  lemon: { name: 'lemon cell', E: [0.88, 0.98], r: [1600, 2200], Rmax: 10000, rl: '0 to 10 kΩ', mA: true }
};
L.add({
  id: 'phys-emf',
  title: 'E.m.f. and internal resistance of a cell',
  papers: 'Paper 3: Advanced Practical Skills',
  aim: 'Measure the terminal p.d. of a cell for different currents, and use a graph of V against I to find the e.m.f. and the internal resistance of the cell.',
  theory: 'The e.m.f. E of a cell is shared between the external circuit and the internal resistance r of the cell: E = V + Ir. So <b>V = E − Ir</b>. A graph of terminal p.d. V against current I is a straight line with intercept E on the V-axis and gradient −r. The p.d. Ir across the internal resistance is called the lost volts.',
  apparatus: ['cell: a new 1.5 V cell, a used 1.5 V cell or a lemon cell (copper and zinc strips in a lemon)', 'switch', 'digital ammeter', 'variable resistor (rheostat)', 'digital voltmeter of very high resistance, connected across the terminals of the cell', 'connecting leads'],
  method: ['Choose the cell. It is connected in series with the switch, the ammeter and the variable resistor. The voltmeter is across the terminals of the cell.', 'With the switch open, record the voltmeter reading. The current is zero.', 'Set the variable resistor to its largest resistance. Close the switch, record V and I straight away, then open the switch.', 'Reduce the resistance, close the switch, record V and I, and open the switch again.', 'Take at least six pairs of readings, spread over as wide a range of current as you can.', 'Plot V against I and draw the best-fit straight line. The intercept on the V-axis is E and the gradient is −r.', 'Repeat with another cell and compare the internal resistances.'],
  safety: ['Open the switch between readings. A cell that supplies current for a long time runs down: its e.m.f. falls and its internal resistance rises.', 'Do not set the variable resistor to zero with a 1.5 V cell. This short-circuits the cell and it gets hot.', 'Take the two readings as soon as the switch is closed.', 'Use a voltmeter of very high resistance so that it takes a negligible current from the cell.', 'Spread the readings over a wide range of current. Points bunched together give an unreliable gradient.'],
  setup: function (b) {
    var C = b.col, A = b.art, par = {}, ck = 'fresh', pos = 100, closed = false, held = 0, lastT = 0, lastS = 0, warn = '', shown = { V: 0, I: 0 };
    function make(k) { par[k] = { E: b.rand(CELLS[k].E[0], CELLS[k].E[1]), r: b.rand(CELLS[k].r[0], CELLS[k].r[1]), pol: 0, dep: 0 }; }
    Object.keys(CELLS).forEach(make);
    /* pol is the temporary fall in e.m.f. while the cell is on load (it recovers); dep is the permanent run-down */
    function truth() {
      var c = CELLS[ck], p = par[ck], E = p.E * (1 - p.dep) - p.pol, r = p.r * (1 + 2 * p.dep), R = c.Rmax * pos / 100 + (c.mA ? 0 : 0.03);
      if (!closed) return { V: E, I: 0, f: 0 };
      var I = E / (r + R); return { V: E - I * r, I: I, f: I * p.r / p.E };
    }
    function sample() {
      var c = CELLS[ck], tr = truth(), I = closed ? tr.I * (1 + b.noise(0.003)) : 0;
      shown.V = Math.max(0, Math.round((tr.V + b.noise(0.0015)) * 1000) / 1000);
      shown.I = c.mA ? Math.round(I * 1e6) / 1e6 : Math.round(I * 1000) / 1000;
      lastS = performance.now() / 1000;
    }
    function setWarn(w) {
      if (w === warn) return; warn = w;
      if (w === 'short') b.note('The variable resistor is at zero, so the cell is almost short-circuited. A large current flows, the cell gets hot and runs down quickly. Open the switch and put some resistance in the circuit.', 'bad');
      else if (w === 'long') b.note('The switch has been closed for a while. The cell is running down, so the voltmeter reading is drifting lower. Open the switch between readings.', 'bad');
    }
    function step(t) {
      var dt = lastT ? Math.min(0.25, Math.max(0, t - lastT)) : 0, p = par[ck]; lastT = t;
      if (closed) {
        var f = truth().f;
        p.pol += (0.15 * p.E * f - p.pol) / 25 * dt; p.dep = Math.min(0.3, p.dep + 0.0004 * f * dt); held += dt;
        if (pos === 0 && !CELLS[ck].mA) setWarn('short'); else if (held > 8) setWarn('long');
      } else {
        p.pol *= Math.exp(-dt / 12);
        if (p.pol < 0.0004) { p.pol = 0; lastT = 0; b.animate(false); }
      }
      if (t - lastS > 0.5) sample();
    }
    sample();

    b.stageSize(640, 360);
    b.control({ id: 'cell', label: 'Cell', type: 'select', options: [['fresh', 'New 1.5 V cell'], ['used', 'Used 1.5 V cell'], ['lemon', 'Lemon cell (copper and zinc in a lemon)']], value: 'fresh', onChange: function (v) {
      par[ck].pol = 0; ck = CELLS[v] ? v : 'fresh'; openSw(); sample();
      b.note(CELLS[ck].mA ? 'A lemon cell gives a very small current, so the ammeter is now on its mA range and the variable resistor is a 10 kΩ one. The table converts the current to amperes: 0.250 mA = 0.000250 A.' : '', 'gold');
    } });
    var cRes = b.control({ id: 'res', label: 'Variable resistor: resistance in the circuit', type: 'range', min: 0, max: 100, step: 1, value: 100, unit: '% of maximum', onChange: function (v) { pos = v; sample(); } });

    /* bench layout. Each wire is a list of points so the moving charge can follow it. */
    var CP = [176, 222], CM = [66, 222], SL = [104, 300], SR = [170, 300], AL = [250, 316], AR = [368, 316], RT = [436, 292], RH = [600, 240];
    var W1 = [CP, [196, 196], [240, 160], [470, 160], [580, 196], RH], W2 = [RT, [412, 316], AR], W3 = [AL, [214, 316], [186, 302], SR], W4 = [SL, [62, 300], [40, 258], CM];
    var phase = 0, pT = 0, hov = '', dragR = false;
    function sliderX() { return 444 + pos * 1.44; }
    function dots(g, path, ph) {
      var segs = [], len = 0, i, d, q, r, k;
      for (i = 1; i < path.length; i++) { d = Math.sqrt(Math.pow(path[i][0] - path[i - 1][0], 2) + Math.pow(path[i][1] - path[i - 1][1], 2)); segs.push(d); len += d; }
      for (q = ((ph % 26) + 26) % 26; q < len; q += 26) { r = q; for (i = 0; i < segs.length - 1 && r > segs[i]; i++) r -= segs[i]; k = r / segs[i]; A.circle(g, path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k, 2.4, '#ffe08a'); }
    }
    function screen(g, x, y, w, text) { A.rect(g, x, y, w, 26, '#06110f', 'rgba(0,0,0,.6)', 4); g.save(); g.font = '600 16px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, y + 13.5); g.restore(); }
    b.scene({ bench: 150 });
    b.draw(function (g, t) {
      step(t);
      var c = CELLS[ck], dt = pT ? Math.min(0.1, Math.max(0, t - pT)) : 0, sx = sliderX(), i; pT = t;
      if (closed) phase += dt * Math.min(240, 30 + 900 * (c.mA ? shown.I * 2000 : shown.I));
      /* inside the cell: the idea the whole experiment rests on */
      A.rect(g, 414, 14, 212, 104, 'rgba(8,12,16,.72)', C.rim, 10);
      A.label(g, 'Inside the cell', 428, 30, { size: 11, color: C.ink });
      g.save(); g.setLineDash([4, 4]); A.rect(g, 446, 46, 148, 44, null, C.dim, 6); g.restore();
      A.line(g, [[430, 68], [474, 68]], C.ink); A.line(g, [[474, 56], [474, 80]], C.ink, 1.6); A.line(g, [[481, 62], [481, 74]], C.ink, 3.2); A.line(g, [[481, 68], [520, 68]], C.ink);
      A.rect(g, 520, 61, 44, 14, '#0b0f14', C.ink); A.line(g, [[564, 68], [610, 68]], C.ink);
      A.label(g, 'E', 478, 100, { align: 'center', color: C.gold, bold: true }); A.label(g, 'r', 542, 100, { align: 'center', color: C.gold, bold: true });
      A.label(g, 'V = E − Ir', 612, 30, { align: 'right', size: 12, color: C.teal, bold: true });
      /* circuit wires, drawn first so the apparatus sits on top of them */
      A.wire(g, W1, '#c0392b', 4); A.wire(g, W4, '#20252b', 4); A.wire(g, W2, '#c0392b', 4); A.wire(g, W3, '#c0392b', 4);
      /* voltmeter across the terminals of the cell */
      A.wire(g, [[268, 232], [240, 252], [100, 250], CM], '#20252b', 2.4, true); A.wire(g, [[330, 232], [300, 246], [200, 240], CP], '#c0392b', 2.4, true);
      A.shadow(g, 300, 238, 72, 6, .35); A.box3(g, 236, 176, 124, 54, { d: 9, color: '#2f3a44' }); screen(g, 245, 184, 106, shown.V.toFixed(3) + ' V'); A.label(g, 'VOLTMETER', 298, 220, { align: 'center', size: 9, color: '#c3ccd3' });
      /* the cell in its holder */
      A.board(g, 54, 224, 134, 12, '#2b333b');
      if (c.mA) {
        A.shadow(g, 126, 226, 46, 6, .4);
        var lg = g.createRadialGradient(108, 190, 4, 120, 200, 44); lg.addColorStop(0, '#fff3a0'); lg.addColorStop(.5, '#e3cf4a'); lg.addColorStop(1, '#8a7a1c');
        g.save(); g.fillStyle = lg; g.beginPath(); g.ellipse(120, 200, 42, 26, 0, 0, 6.2832); g.fill(); g.restore();
        A.rect(g, 100, 150, 8, 48, A.grad(g, 100, 0, 108, 0, [[0, '#e9a877'], [1, '#8d4f25']])); A.rect(g, 132, 150, 8, 48, A.grad(g, 132, 0, 140, 0, [[0, '#e3e9ee'], [1, '#5c6873']]));
        A.label(g, 'Cu', 104, 141, { align: 'center', size: 11, color: C.ink }); A.label(g, 'Zn', 136, 141, { align: 'center', size: 11, color: C.ink });
        A.wire(g, [[104, 152], [150, 176], CP], '#c0392b', 2.2, true); A.wire(g, [[136, 152], [84, 180], CM], '#20252b', 2.2, true);
      } else {
        A.shadow(g, 126, 226, 56, 5, .4);
        g.save(); g.fillStyle = A.grad(g, 0, 186, 0, 218, ck === 'used' ? [[0, '#b9a467'], [.3, '#8a7742'], [1, '#3d3418']] : [[0, '#f6d77a'], [.3, '#e0a52a'], [.8, '#9a6a12'], [1, '#5a3d0a']]);
        g.beginPath(); if (g.roundRect) g.roundRect(76, 186, 90, 32, 6); else g.rect(76, 186, 90, 32); g.fill();
        g.fillStyle = A.grad(g, 0, 186, 0, 218, [[0, '#59636c'], [.3, '#2c343b'], [1, '#12161a']]); g.fillRect(76, 186, 16, 32);
        g.fillStyle = A.grad(g, 0, 196, 0, 208, [[0, '#f0f3f5'], [1, '#77828b']]); g.fillRect(166, 196, 6, 12); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(80, 189, 82, 1.6); g.restore();
        A.label(g, '1.5 V', 128, 203, { align: 'center', color: '#0b0e12', bold: true, size: 12 });
        A.line(g, [[172, 202], CP], '#c9d2d9', 2); A.line(g, [[76, 202], CM], '#c9d2d9', 2);
      }
      A.post(g, CP[0], CP[1] + 4, '#c0392b'); A.post(g, CM[0], CM[1] + 4, '#20252b');
      A.label(g, '+', CP[0] + 13, CP[1] - 4, { align: 'center', color: C.pink, bold: true }); A.label(g, '−', CM[0] - 13, CM[1] - 4, { align: 'center', color: C.blue, bold: true });
      A.label(g, c.name, 120, 252, { align: 'center', size: 12, color: C.ink });
      /* switch: touch it to open or close it */
      A.shadow(g, 142, 322, 50, 5, .35); A.box3(g, 92, 302, 92, 12, { d: 10, color: '#3a2d22' });
      if (hov === 'sw') { g.save(); g.shadowColor = C.gold; g.shadowBlur = 14; A.rect(g, 86, 268, 106, 52, 'rgba(240,180,41,.05)', C.gold, 8); g.restore(); }
      A.post(g, SL[0], SL[1] + 4, '#b9882a'); A.post(g, SR[0], SR[1] + 4, '#b9882a');
      A.wire(g, [[SL[0], SL[1] - 3], closed ? [SR[0], SR[1] - 3] : [SR[0] - 8, SR[1] - 28]], '#dfe6ea', 5); A.ball(g, closed ? SR[0] - 12 : SR[0] - 14, closed ? SR[1] - 8 : SR[1] - 30, 5.5, '#c0392b');
      A.label(g, 'switch (' + (closed ? 'closed' : 'open') + ')', 138, 340, { align: 'center', size: 12, color: hov === 'sw' ? C.gold : C.ink });
      /* ammeter */
      A.shadow(g, 314, 346, 72, 6, .35); A.box3(g, 250, 286, 118, 54, { d: 9, color: '#2f3a44' }); screen(g, 258, 294, 102, c.mA ? (shown.I * 1000).toFixed(3) + ' mA' : shown.I.toFixed(3) + ' A'); A.label(g, 'AMMETER', 309, 330, { align: 'center', size: 9, color: '#c3ccd3' });
      /* variable resistor: a coil on a ceramic tube with a sliding contact the student drags */
      A.shadow(g, 524, 300, 96, 7, .38);
      A.rect(g, 430, 252, 12, 44, A.grad(g, 430, 0, 442, 0, [[0, '#4a555f'], [.4, '#20272e'], [1, '#12161a']]), null, 2); A.rect(g, 592, 232, 12, 64, A.grad(g, 592, 0, 604, 0, [[0, '#4a555f'], [.4, '#20272e'], [1, '#12161a']]), null, 2); A.rect(g, 430, 232, 12, 24, A.grad(g, 430, 0, 442, 0, [[0, '#4a555f'], [.4, '#20272e'], [1, '#12161a']]), null, 2);
      A.rect(g, 442, 262, 150, 26, A.grad(g, 0, 262, 0, 288, [[0, '#e8dcc6'], [.35, '#b9a987'], [1, '#5d5136']]), null, 4);
      for (i = 0; i < 50; i++) A.line(g, [[445 + i * 2.95, 263], [445 + i * 2.95, 287]], i * 2.95 < pos * 1.44 ? 'rgba(190,120,60,.95)' : 'rgba(120,96,70,.55)', 1.5);
      A.rect(g, 438, 238, 160, 5, A.grad(g, 0, 238, 0, 243, [[0, '#eef2f4'], [1, '#6b7781']]), null, 2);
      if (hov === 'rh' || dragR) { g.save(); g.shadowColor = C.gold; g.shadowBlur = 16; A.rect(g, sx - 15, 224, 30, 44, 'rgba(240,180,41,.08)', C.gold, 6); g.restore(); }
      A.rect(g, sx - 9, 230 - (dragR ? 3 : 0), 18, 34, A.grad(g, sx - 9, 0, sx + 9, 0, [[0, '#2d353d'], [.3, '#6e7a85'], [1, '#161b20']]), 'rgba(255,255,255,.25)', 4); A.rect(g, sx - 3, 262, 6, 6, '#c9d2d9');
      A.ball(g, sx, 226 - (dragR ? 3 : 0), 6, C.gold);
      A.post(g, RT[0], RT[1] + 4, '#b9882a');
      A.label(g, 'variable resistor, ' + c.rl, 518, 318, { align: 'center', size: 12, color: hov === 'rh' || dragR ? C.gold : C.ink });
      A.label(g, pos + '% in the circuit: drag the slider', 518, 334, { align: 'center', size: 11 });
      /* moving charge and the direction of the current */
      if (closed && shown.I > 0) { dots(g, W1, phase); dots(g, [RH, [sx, 240]], phase); dots(g, W2, phase); dots(g, W3, phase); dots(g, W4, phase); A.arrow(g, 300, 146, 350, 146, C.gold, 2); A.label(g, 'current I', 356, 146, { color: C.gold, size: 11 }); }
      if (g.canvas) g.canvas.style.cursor = dragR ? 'grabbing' : hov ? 'pointer' : 'default';
    });
    function setPos(v) { v = Math.max(0, Math.min(100, Math.round(v))); if (v === pos) return; pos = v; cRes.set(v); sample(); }
    b.onPointer(function (x, y, kind) {
      var onSw = x >= 84 && x <= 194 && y >= 262 && y <= 326, onRh = x >= 428 && x <= 608 && y >= 216 && y <= 296;
      if (kind === 'move') { var h = onSw ? 'sw' : onRh ? 'rh' : ''; if (h !== hov) { hov = h; b.redraw(); } return; }
      if (kind === 'down') { if (onSw) { swBtn.click(); return; } if (onRh) { dragR = true; setPos((x - 444) / 1.44); } return; }
      if (kind === 'drag' && dragR) { setPos((x - 444) / 1.44); return; }
      if (kind === 'up' && dragR) { dragR = false; b.note('Variable resistor set to ' + pos + '% of its resistance. Close the switch, record V and I, then open it again.'); }
    });

    var swBtn = b.action('Close the switch', function () {
      if (closed) { openSw(); sample(); return; }
      closed = true; held = 0; swBtn.textContent = 'Open the switch'; sample(); b.note(''); warn = ''; b.animate(true);
    }, { gold: true, id: 'switch' });
    function openSw() { closed = false; held = 0; swBtn.textContent = 'Close the switch'; warn = ''; b.note(''); if (par[ck].pol > 0) b.animate(true); }
    b.action('Record V and I', function () {
      var c = CELLS[ck], p = par[ck];
      b.record({ cell: c.name, k: ck, V: shown.V, I: c.mA ? shown.I.toFixed(6) : shown.I.toFixed(3), e0: p.E, r0: p.r });
      if (!closed) b.note('Open-circuit reading recorded. No current flows, so there are no lost volts and the voltmeter reads the e.m.f. Now close the switch to take readings on load.', 'ok');
      else if (!warn) b.note('Reading recorded. Open the switch, change the variable resistor, then close the switch for the next reading.', 'ok');
    }, { id: 'record' });

    b.table({ columns: [
      { id: 'cell', head: 'Cell', text: true },
      { id: 'V', head: 'Terminal p.d. V / V', dp: 3 },
      { id: 'I', head: 'Current I / A', text: true }
    ], max: 120, empty: 'No readings yet. Record the voltmeter reading with the switch open, then close the switch and record V and I.' });
    /* readings restored from an earlier visit keep the cell they were taken with */
    b.rows().forEach(function (r) { if (par[r.k] && r.e0 > 0 && r.r0 > 0) { par[r.k].E = r.e0; par[r.k].r = r.r0; } });
    sample();

    b.graph({ title: 'Graph of terminal p.d. against current', x: function (r) { return parseFloat(r.I); }, y: 'V', xLabel: 'current I / A', yLabel: 'terminal p.d. V / V', fit: 'linear', series: 'cell', filter: function (r) { return r.k !== 'lemon'; } });
    b.graph({ title: 'Lemon cell: terminal p.d. against current', x: function (r) { return parseFloat(r.I) * 1000; }, y: 'V', xLabel: 'current I / mA', yLabel: 'terminal p.d. V / V', fit: 'linear', filter: function (r) { return r.k === 'lemon'; } });

    function neg(v) { return b.sig(v, 3).replace('-', '−'); }
    function power(P) { return P < 0.01 ? b.sig(P * 1000, 2) + ' mW' : b.sig(P, 2) + ' W'; }
    b.conclusion(function (rows) {
      var out = [];
      Object.keys(CELLS).forEach(function (k) {
        var c = CELLS[k], p = par[k], kinds = {}, pts = [], name = c.name.charAt(0).toUpperCase() + c.name.slice(1);
        rows.forEach(function (r) { var x = parseFloat(r.I), y = parseFloat(r.V); if (r.k === k && isFinite(x) && isFinite(y)) { pts.push({ x: x, y: y }); kinds[x.toFixed(6)] = 1; } });
        if (!pts.length) return;
        if (Object.keys(kinds).length < 3) { out.push('<strong>' + name + '.</strong> <span class="muted">Record readings at three or more different currents to get a best-fit line.</span>'); return; }
        var f = b.linfit(pts);
        if (!f || !(f.m < 0) || !(f.c > 0)) { out.push('<strong>' + name + '.</strong> <span class="muted">Your points do not give a line that slopes downwards. Take more readings over a wider range of current.</span>'); return; }
        var E = f.c, r = -f.m, xs = pts.map(function (q) { return q.x; }), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
        var h = '<strong>' + name + '.</strong> The best-fit line meets the V-axis at ' + f.c.toFixed(3) + ' V, so E = <b>' + E.toFixed(2) + ' V</b>. ' +
          (c.mA ? 'Gradient = ' + neg(f.m / 1000) + ' V mA⁻¹ = ' + neg(f.m) + ' V A⁻¹, so r = −gradient = <b>' + b.sig(r, 2) + ' Ω</b> (' + b.sig(r / 1000, 2) + ' kΩ).' : 'Gradient = ' + neg(f.m) + ' V A⁻¹, so r = −gradient = <b>' + b.sig(r, 2) + ' Ω</b>.') +
          ' From your values, the largest power this cell can deliver to a load is E² ÷ 4r = ' + power(E * E / (4 * r)) + ', when the load resistance equals r.';
        if (hi > 0 && (hi - lo) / hi < 0.5) h += ' Your currents cover a small range. Spread the readings more widely for a more reliable gradient.';
        h += ' <span class="muted">For comparison, this cell was set up with E = ' + p.E.toFixed(2) + ' V and r = ' + b.sig(p.r, 2) + ' Ω.' + (p.dep > 0.02 ? ' It has run down since then, so its e.m.f. is now lower and its internal resistance higher.' : '') + '</span>';
        out.push(h);
      });
      if (!out.length) return '<span class="muted">Record V and I for at least three different settings of the variable resistor. The e.m.f. and the internal resistance from your own line appear here.</span>';
      return out.join('<br>');
    }, { hide: true, when: function (rows) { return !!fitCell(rows); } });

    b.questions([
      { q: 'Explain what is meant by lost volts, and why the voltmeter reading falls as the current increases.', a: 'The cell has internal resistance r. When there is a current I, energy is transferred to thermal energy inside the cell, and the p.d. across the internal resistance is Ir: the lost volts. The terminal p.d. is V = E − Ir. E and r are constant, so as I increases the lost volts increase and V decreases.', marks: 3 },
      { q: 'Why is the switch opened between readings?', a: 'A cell that supplies current for a long time runs down and warms up: its e.m.f. falls and its internal resistance increases. E and r would then change during the experiment and the points would not lie on one straight line.', marks: 2 },
      { q: 'A cell of e.m.f. 1.5 V and internal resistance 0.50 Ω is connected to a variable resistor R. State the value of R for which the power in R is a maximum, and calculate this power.', a: 'Maximum power is transferred when R = r = 0.50 Ω. Then I = E ÷ (R + r) = 1.5 ÷ 1.0 = 1.5 A, and P = I²R = 1.5² × 0.50 = 1.1 W. (This equals E² ÷ 4r. Half of the power is then dissipated inside the cell.)', marks: 3 },
      { q: 'The best-fit line has gradient −0.52 V A⁻¹ and the worst acceptable line has gradient −0.56 V A⁻¹. Describe how the worst acceptable line is drawn, and give r with its absolute and percentage uncertainty.', a: 'The worst acceptable line is the steepest or the shallowest straight line that still passes through all the error bars. r = 0.52 Ω. Absolute uncertainty = 0.56 − 0.52 = 0.04 Ω, so r = 0.52 ± 0.04 Ω. Percentage uncertainty = 0.04 ÷ 0.52 × 100 = 8%. The uncertainty in E is found in the same way from the two intercepts.', marks: 4 }
    ]);
    /* the line for the cell used in the latest reading: what the student's own working is checked against */
    function fitCell(rows) {
      if (!rows.length) return null; var k = rows[rows.length - 1].k, pts = [], kinds = {};
      rows.forEach(function (r) { var x = parseFloat(r.I), y = parseFloat(r.V); if (r.k === k && isFinite(x) && isFinite(y)) { pts.push({ x: x, y: y }); kinds[x.toFixed(6)] = 1; } });
      var f = Object.keys(kinds).length >= 3 ? b.linfit(pts) : null; return f && f.m < 0 && f.c > 0 ? { f: f, pts: pts, k: k } : null;
    }
    b.work({ intro: 'Use the V against I graph for the cell you tested last. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'E', q: 'E.m.f. E of the cell, from the intercept on the V-axis', unit: 'V', dp: 2, tol: 0.03, need: 'Record V and I at three or more different currents for one cell first.', answer: function (rows) { var q = fitCell(rows); return q ? q.f.c : null; }, how: 'V = E − Ir. When I = 0, V = E, so E is where your best-fit line meets the V-axis.' },
      { id: 'r', q: 'Internal resistance r of the cell, from the gradient', unit: 'Ω', dp: 2, tol: 0.08, need: 'Record V and I at three or more different currents for one cell first.', answer: function (rows) { var q = fitCell(rows); return q ? -q.f.m : null; }, how: 'The gradient of V against I is −r, so r = −gradient. Use two points far apart on the line, with the current in amperes.' },
      { id: 'lost', q: 'Lost volts at the largest current you recorded for this cell (use your own E)', unit: 'V', dp: 3, tol: 0.1, abs: 0.01, need: 'Record V and I at three or more different currents for one cell first.', answer: function (rows) { var q = fitCell(rows), top = null; if (!q) return null; rows.forEach(function (r) { var x = parseFloat(r.I); if (r.k === q.k && (!top || x > parseFloat(top.I))) top = r; }); return top ? q.f.c - parseFloat(top.V) : null; }, how: 'Lost volts = E − V = Ir, the p.d. across the internal resistance.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The cell runs down while the switch is closed, so E and r change during the experiment.', ok: 1, why: 'The points then do not lie on one straight line.' },
        { t: 'The currents cover a small range, so the gradient is uncertain.', ok: 1, why: 'Points bunched together fix the line poorly.' },
        { t: 'There is contact resistance at the connections and the slider.', ok: 1, why: 'It changes from reading to reading and adds scatter.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was affected and how.' },
        { t: 'The voltmeter has a very high resistance.', ok: 0, why: 'That is what you want: it takes almost no current from the cell.' },
        { t: 'The connecting wires are too long.', ok: 0, why: 'Their resistance is part of the external circuit and does not change E or r.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Close the switch only while taking each reading.', ok: 1, why: 'The cell has no time to run down or warm up.' },
        { t: 'Take more readings over a wider range of current.', ok: 1, why: 'A longer line gives a more reliable gradient and intercept.' },
        { t: 'Clean the contacts and use a new cell of the same type for repeats.', ok: 1, why: 'It reduces contact resistance and keeps E and r constant.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Leave the switch closed so the readings settle.', ok: 0, why: 'The cell runs down and the readings drift lower.' },
        { t: 'Set the variable resistor to zero for the largest current.', ok: 0, why: 'That short-circuits the cell: it heats up and runs down quickly.' }
      ] }
    ] });
    b.onReset(function () { Object.keys(CELLS).forEach(make); closed = false; held = 0; warn = ''; dragR = false; swBtn.textContent = 'Close the switch'; b.animate(false); lastT = 0; b.note(''); sample(); });
  }
});
})();
