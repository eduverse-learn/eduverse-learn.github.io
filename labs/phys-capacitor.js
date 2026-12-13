/* EduVerse lab: discharging a capacitor through a resistor. The student charges the capacitor, moves the
   two-way switch and records the p.d. against the lab clock. ln V against t gives the time constant RC.
   Each component has a hidden tolerance (fixed until "Start again"), so the measured RC differs a little from nominal. */
(function () {
"use strict";
var L = window.EVLab, EV = window.EV;
L.add({
  id: 'phys-capacitor',
  title: 'Discharging a capacitor',
  papers: 'A2 practical skills: Paper 5 (Cambridge) · Unit 6 (Edexcel)',
  aim: 'Record how the p.d. across a capacitor falls as it discharges through a resistor, and use a graph of ln V against t to find the time constant RC and the capacitance.',
  theory: 'When a capacitor C discharges through a resistor R, the p.d. across it falls exponentially: V = V₀e<sup>−t/RC</sup>. Taking logs gives ln V = ln V₀ − t/RC, so a graph of ln V against t is a straight line with gradient −1/RC. The time constant τ = RC is the time for V to fall to 1/e (about 37%) of its starting value.',
  apparatus: ['9 V d.c. supply', 'electrolytic capacitors: 470 µF, 1000 µF and 2200 µF (tolerance ±10%)', 'resistors: 10 kΩ, 22 kΩ and 47 kΩ (tolerance ±1%)', 'two-way switch', 'digital voltmeter of very high resistance (10 MΩ)', 'stop clock', 'connecting leads'],
  method: ['Choose the capacitor and the resistor. Work out the nominal time constant RC so that you know roughly how long the discharge will take.', 'Move the two-way switch to A. The capacitor charges to the supply p.d. almost at once. Record this reading at t = 0.', 'Move the switch to B. The capacitor now discharges through the resistor and the lab clock starts.', 'Record the p.d. at regular times until it has fallen to about one tenth of its starting value. Take at least eight readings. You can pause the lab to give yourself time.', 'Plot V against t and ln V against t. The gradient of the ln V graph is −1/RC.', 'Recharge and repeat, then change the resistor or the capacitor and compare the time constants.'],
  safety: ['Connect an electrolytic capacitor the right way round, with its + lead to the positive side of the supply. Its voltage rating must be greater than the supply p.d. A reversed or overloaded capacitor can burst.', 'Use a voltmeter with a very high resistance, so that almost no charge leaks through the voltmeter.', 'Choose R and C so that RC is about 20 s or more. The p.d. then changes slowly enough to read.', 'Read the voltmeter and the clock at the same instant.', 'Stop taking readings when the p.d. is very small: the 0.01 V resolution is then a large percentage of the reading.'],
  setup: function (b) {
    var C = b.col, A = b.art, V0 = 9, RV = 1e7, CAPS = [470, 1000, 2200], RES = [10, 22, 47];
    var seed = newSeed(), Cn = 1000, Rk = 22, pos = 'B', started = false, charging = false, v = 0, vStart = 0, tau = 22, shownV = 0, tickN = -1, lastRec = -1, phase = 0, rate = 0, lastT = 0, gen = 0;
    function newSeed() { return 1 + Math.floor(b.rand(0, 99998)); }
    function h(i) { var x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); }
    /* the true values: capacitor within ±8% of its label, resistor within ±1%, supply within ±1.5%, voltmeter in parallel with R */
    function trueTau() { var Ct = Cn * 1e-6 * (1 + (h(CAPS.indexOf(Cn) + 1) - 0.5) * 0.16), Rt = Rk * 1e3 * (1 + (h(RES.indexOf(Rk) + 11) - 0.5) * 0.02); return Ct * Rt * RV / (Rt + RV); }
    function supply() { return V0 * (1 + (h(30) - 0.5) * 0.03); }
    function sample(x) { return Math.max(0, Math.round((x * (1 + b.noise(0.001)) + b.noise(0.003)) * 100) / 100); }
    function show(x) { shownV = x; rV.set(x.toFixed(2) + ' V'); }
    function setName() { return Cn + ' µF, ' + Rk + ' kΩ'; }
    function minus(s) { return String(s).replace('-', '−'); }
    /* a value to n significant figures, keeping trailing zeros (22.0, 950) */
    function sf(x, n) { if (!isFinite(x) || x === 0) return String(x); var d = n - 1 - Math.floor(Math.log(Math.abs(x)) / Math.LN10 + 1e-9); return d > 0 ? x.toFixed(d) : String(Math.round(x / Math.pow(10, -d)) * Math.pow(10, -d)); }
    b.stageSize(640, 362);
    var cC = b.control({ id: 'cap', label: 'Capacitor C', type: 'select', options: CAPS.map(function (x) { return [x, x + ' µF']; }), value: 1000, onChange: function (x) { Cn = x; advise(); } });
    var cR = b.control({ id: 'res', label: 'Resistor R', type: 'select', options: RES.map(function (x) { return [x, x + ' kΩ']; }), value: 22, onChange: function (x) { Rk = x; advise(); } });
    function advise() { var rc = Cn * Rk / 1000; if (rc < 12) b.note('With these components the time constant is only about ' + sf(rc, 2) + ' s. The p.d. will fall too quickly for you to take enough readings. Choose a larger R or C.', 'gold'); else b.note('Nominal time constant RC = ' + Cn + ' × 10⁻⁶ F × ' + Rk + ' × 10³ Ω = ' + sf(rc, 3) + ' s.'); }
    var T = b.timer({ label: 'Lab clock', speed: 8, max: 900, onTick: function (t) {
      v = vStart * Math.exp(-t / tau); var n = Math.round(t);
      if (n !== tickN) { tickN = n; show(sample(vStart * Math.exp(-n / tau))); }
    }, onEnd: function () { b.note('The clock has stopped at 900 s. Move the switch to A to recharge the capacitor.'); sync(); } });
    var rV = b.readout('Voltmeter'); rV.set('0.00 V');

    function along(g, path, ph, col) {
      var segs = [], len = 0, i, d;
      for (i = 1; i < path.length; i++) { d = Math.sqrt(Math.pow(path[i][0] - path[i - 1][0], 2) + Math.pow(path[i][1] - path[i - 1][1], 2)); segs.push(d); len += d; }
      for (var s = ((ph % 24) + 24) % 24; s < len; s += 24) { var r = s; for (i = 0; i < segs.length - 1 && r > segs[i]; i++) r -= segs[i]; var k = r / segs[i]; A.circle(g, path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k, 2.6, C.blue); }
    }
    /* bench layout: every wire is a list of points, so the moving charge can follow the same path */
    var PA = [262, 226], PB = [338, 226], PIV = [300, 246], CP = [268, 326], CM = [332, 326], RL = [432, 292], RR = [520, 292], SP = [134, 268], SM = [112, 268];
    var W_SUP_A = [SP, [150, 236], [205, 204], [246, 208], PA], W_RET = [CM, [340, 372], [70, 372], [52, 300], [84, 262], SM], W_PIV_C = [PIV, [286, 270], [266, 298], CP];
    var W_B_R = [PB, [382, 232], [410, 270], RL], W_R_C = [RR, [548, 312], [520, 352], [362, 352], CM];
    function rev(p) { return p.slice().reverse(); }
    function join() { var out = [], i; for (i = 0; i < arguments.length; i++) out = out.concat(i ? arguments[i].slice(1) : arguments[i]); return out; }
    var hoverSw = false;
    b.scene({ bench: 167 });
    b.draw(function (g, t) {
      var dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 0, dis = pos === 'B' && started, n, i, q = Math.min(1, v / V0);
      lastT = t;
      if (charging) phase += dt * 260 * rate; else if (dis && T.running()) phase += dt * 150 * (v / V0) * (10 / Rk);
      A.label(g, charging ? 'Switch at A: the capacitor is charging from the supply.' : pos === 'A' ? 'Switch at A: the capacitor is charged to the supply p.d.' : !started ? 'Switch at B: the capacitor is not charged.' : v > 0.02 ? 'Switch at B: the capacitor is discharging through R' + (T.running() ? '.' : ' (paused).') : 'Switch at B: the capacitor has discharged.', 320, 22, { align: 'center', color: C.ink, size: 13 });
      g.save(); g.translate(0, -38);
      /* power supply */
      A.supply(g, 40, 216, 112, 58, { value: '9.0 V', label: 'd.c. supply' });
      A.label(g, '+', SP[0] + 12, SP[1] + 2, { align: 'center', color: C.pink, bold: true }); A.label(g, '−', SM[0] - 12, SM[1] + 2, { align: 'center', color: C.blue, bold: true });
      /* voltmeter, connected across the capacitor */
      A.shadow(g, 176, 362, 70, 6, .35); A.box3(g, 108, 300, 118, 54, { d: 8, color: '#2f3a44' });
      A.rect(g, 116, 307, 102, 26, '#06110f', 'rgba(0,0,0,.6)', 4);
      g.save(); g.font = '600 17px "JetBrains Mono", monospace'; g.fillStyle = '#65f7df'; g.shadowColor = C.teal; g.shadowBlur = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shownV.toFixed(2) + ' V', 167, 320.5); g.restore();
      A.label(g, 'VOLTMETER', 167, 343, { align: 'center', size: 9, color: '#c3ccd3' });
      A.wire(g, [[226, 322], [246, 322], CP], '#c0392b', 2.4); A.wire(g, [[226, 340], [262, 348], [318, 346], CM], '#20252b', 2.4);
      /* circuit wires */
      A.wire(g, W_RET, '#20252b', 4); A.wire(g, W_SUP_A, '#c0392b', 4); A.wire(g, W_B_R, '#c0392b', 4); A.wire(g, W_R_C, '#20252b', 4);
      /* resistor on its board */
      A.board(g, 426, 296, 100, 12, '#27402f'); A.line(g, [RL, [446, 286]], '#c9d2d9', 2); A.line(g, [RR, [506, 286]], '#c9d2d9', 2); A.resistor(g, 476, 284, 60);
      A.post(g, RL[0], RL[1] + 4, '#b9882a'); A.post(g, RR[0], RR[1] + 4, '#b9882a');
      A.label(g, 'resistor R = ' + Rk + ' kΩ', 476, 258, { align: 'center', size: 12, color: C.ink });
      /* capacitor on its board */
      A.board(g, 254, 330, 92, 12, '#27402f'); A.can(g, 300, 268, 34, 58, { charge: q });
      A.line(g, [CP, [290, 326]], '#c9d2d9', 2); A.line(g, [CM, [310, 326]], '#c9d2d9', 2);
      A.post(g, CP[0], CP[1] + 4, '#c0392b'); A.post(g, CM[0], CM[1] + 4, '#20252b');
      A.wire(g, W_PIV_C, '#c0392b', 4);
      A.label(g, 'capacitor', 392, 318, { size: 12, color: C.ink }); A.label(g, 'C = ' + Cn + ' µF', 392, 334, { size: 12, color: C.ink });
      n = Math.round(4 * q);
      for (i = 0; i < n; i++) { A.label(g, '+', 262 - i * 9, 308, { align: 'center', color: C.pink, bold: true, size: 12 }); A.label(g, '−', 338 + i * 9, 308, { align: 'center', color: C.blue, bold: true, size: 12 }); }
      /* two-way switch: a base, three brass posts and a blade the student moves */
      A.shadow(g, 306, 262, 62, 6, .35); A.box3(g, 244, 236, 112, 18, { d: 14, color: '#3a2d22' });
      if (hoverSw) { g.save(); g.shadowColor = C.gold; g.shadowBlur = 14; A.rect(g, 240, 212, 132, 46, 'rgba(240,180,41,.05)', C.gold, 8); g.restore(); }
      A.post(g, PA[0], PA[1] + 6, '#b9882a'); A.post(g, PB[0], PB[1] + 6, '#b9882a'); A.post(g, PIV[0], PIV[1] + 4, '#b9882a');
      var tip = pos === 'A' ? PA : PB;
      A.wire(g, [[PIV[0], PIV[1] - 3], [tip[0], tip[1] - 3]], '#dfe6ea', 5); A.ball(g, tip[0], tip[1] - 6, 6, '#c0392b');
      A.label(g, 'A', PA[0], PA[1] - 20, { align: 'center', color: pos === 'A' ? C.gold : C.dim, bold: true, size: 13 }); A.label(g, 'B', PB[0], PB[1] - 20, { align: 'center', color: pos === 'B' ? C.gold : C.dim, bold: true, size: 13 });
      A.label(g, 'two-way switch', 300, 190, { align: 'center', size: 12, color: hoverSw ? C.gold : C.ink });
      /* moving charge: the dots are electrons */
      if (charging) { along(g, join(rev(W_RET)), phase); along(g, join(rev(W_PIV_C), [PIV, PA], rev(W_SUP_A)), phase); }
      else if (dis && v > 0.02) along(g, join(rev(W_R_C), [RR, RL], rev(W_B_R), [PB, PIV], W_PIV_C), phase);
      if (charging) { A.arrow(g, 168, 190, 214, 190, C.gold, 2); A.label(g, 'current I', 191, 176, { align: 'center', color: C.gold, size: 11 }); }
      else if (dis && v > 0.02) { A.arrow(g, 356, 212, 398, 222, C.gold, 2); A.label(g, 'current I', 392, 204, { align: 'center', color: C.gold, size: 11 }); }
      if (charging || (dis && v > 0.02)) A.label(g, 'blue dots: electrons', 560, 384, { align: 'center', color: C.blue, size: 11 });
      g.restore();
      if (g.canvas) g.canvas.style.cursor = hoverSw ? 'pointer' : 'default';
    });
    /* the student can move the switch blade itself: touch the A side or the B side of the switch */
    b.onPointer(function (x, y, kind) {
      y += 38;
      var inside = x >= 232 && x <= 380 && y >= 196 && y <= 266;
      if (kind === 'move') { if (hoverSw !== inside) { hoverSw = inside; b.redraw(); } return; }
      if (kind !== 'down' || !inside || charging) return;
      if ((x < 300 ? 'A' : 'B') !== pos) swBtn.click();
    });

    var swBtn = b.action('Move the switch to A (charge)', function () {
      if (charging) return;
      if (pos === 'B') {
        var from = v, to = supply(), my = ++gen; T.reset(); pos = 'A'; started = false; charging = true; lastRec = -1; tau = trueTau();
        b.tween(800, function (k) { if (my !== gen) return; rate = 1 - k; v = from + (to - from) * (1 - Math.pow(1 - k, 3)); show(Math.round(v * 100) / 100); }, function () { if (my !== gen) return; charging = false; v = to; show(sample(v)); sync(); b.redraw(); });
        advise();
      } else {
        pos = 'B'; started = true; vStart = v; tau = trueTau(); tickN = 0; show(sample(v)); T.reset(); T.start();
        if (Cn * Rk / 1000 >= 12) b.note('The clock is running. Record the p.d. at regular times.');
      }
      sync();
    }, { gold: true, id: 'switch' });
    var rec = b.action('Record reading', function () {
      if (charging || (pos === 'B' && !started)) return;
      var t = pos === 'A' ? 0 : Math.round(T.t());
      if (shownV <= 0) { b.note('The voltmeter reads 0.00 V. A reading of zero cannot be used, because ln 0 does not exist. Recharge the capacitor.', 'bad'); return; }
      if (t === lastRec) { b.note('You have already recorded the reading at t = ' + t + ' s. ' + (pos === 'A' ? 'Move the switch to B to start the discharge.' : 'Let the clock run on before you record again.'), 'gold'); return; }
      lastRec = t;
      b.record({ set: setName(), t: t, V: shownV, C: Cn, R: Rk, s: seed });
      if (shownV < 0.3) b.note('The p.d. is now very small. The voltmeter reads to 0.01 V, which is a large percentage of this reading, so ln V is not reliable here. Readings taken earlier in the discharge are better.', 'gold');
      else if (pos === 'A') b.note('Reading at t = 0 recorded. Now move the switch to B.', 'ok');
    }, { id: 'record' });
    var pause = b.action('Pause', function () {
      if (pos !== 'B' || !started) return;
      if (T.running()) { T.pause(); b.note('The lab is paused: the clock and the discharge have both stopped. Record the reading, then press Resume.'); } else { T.start(); b.note('The clock is running. Record the p.d. at regular times.'); }
      sync();
    }, { id: 'pause' });
    function sync() {
      var dis = pos === 'B' && started;
      swBtn.textContent = pos === 'A' ? 'Move the switch to B (discharge)' : 'Move the switch to A (charge)';
      swBtn.disabled = charging; rec.disabled = charging || (pos === 'B' && !started); pause.disabled = !dis || T.t() >= 900;
      pause.textContent = dis && !T.running() && T.t() < 900 ? 'Resume' : 'Pause';
      cC.disable(dis || charging); cR.disable(dis || charging);
    }

    b.table({ columns: [
      { id: 'set', head: 'Capacitor, resistor', text: true },
      { id: 't', head: 'Time t / s', dp: 0 }, { id: 'V', head: 'p.d. V / V', dp: 2 },
      { id: 'lnV', head: 'ln (V / V)', dp: 3, calc: function (r) { return r.V > 0 ? Math.log(r.V) : NaN; } }
    ], empty: 'No readings yet. Move the switch to A to charge the capacitor, record the p.d. at t = 0, then move the switch to B and record the p.d. as it falls.' });
    b.graph({ title: 'Graph of V against t', x: 't', y: 'V', xLabel: 'time t / s', yLabel: 'p.d. V / V', fit: 'smooth', series: 'set' });
    b.graph({ title: 'Graph of ln V against t', x: 't', y: 'lnV', xLabel: 'time t / s', yLabel: 'ln (V / V)', fit: 'linear', series: 'set' });
    b.conclusion(function (rows) {
      var names = [], by = {}, out = [];
      rows.forEach(function (r) { if (!isFinite(r.lnV) || !isFinite(r.t)) return; var k = String(r.set); if (!by[k]) { by[k] = { pts: [], ts: {}, C: +r.C, R: +r.R }; names.push(k); } by[k].pts.push({ x: +r.t, y: r.lnV }); by[k].ts[r.t] = 1; });
      names.forEach(function (k) {
        var s = by[k], f = Object.keys(s.ts).length >= 3 ? b.linfit(s.pts) : null;
        if (!f || !(s.C > 0) || !(s.R > 0)) return;
        if (!(f.m < 0)) { out.push('<b>' + EV.esc(k) + '</b>: the gradient is not negative, so these readings do not show a discharge. Delete them and take the readings again.'); return; }
        var tc = -1 / f.m, rc = s.C * s.R / 1000, diff = (tc - rc) / rc * 100, cap = tc / (s.R * 1e3) * 1e6;
        out.push('<b>' + EV.esc(k) + '</b> (' + s.pts.length + ' readings): gradient of ln V against t = <b>' + minus(f.m.toPrecision(3)) + ' s⁻¹</b>, so the time constant RC = −1 ÷ gradient = <b>' + sf(tc, 3) + ' s</b>. ' +
          'The nominal value is ' + s.C + ' × 10⁻⁶ F × ' + s.R + ' × 10³ Ω = ' + sf(rc, 3) + ' s. Your value is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' it, ' + (Math.abs(diff) <= 11 ? 'which is inside the tolerance of the components (capacitor ±10%, resistor ±1%).' : 'which is outside the tolerance of the components. Check your readings.') +
          ' Taking R = ' + s.R + ' kΩ as known, C = RC ÷ R = <b>' + sf(cap, 3) + ' µF</b>. The intercept is ln V₀ = ' + minus(f.c.toFixed(2)) + ', so V₀ = ' + Math.exp(f.c).toFixed(1) + ' V. Time for the p.d. to halve: t½ = RC ln 2 = <b>' + sf(tc * Math.LN2, 3) + ' s</b>. Check this on your graph of V against t.' +
          (s.pts.length < 6 ? ' <span class="muted">Take at least six readings, spread over the discharge, for a reliable line.</span>' : ''));
      });
      if (!out.length) return '<span class="muted">Record the p.d. at three or more different times during one discharge. The best-fit line and your time constant then appear here.</span>';
      return out.join('<br><br>');
    }, { hide: true, when: function (rows) { return !!fitLast(rows); } });
    b.questions([
      { q: 'Explain why a graph of ln V against t is a straight line, and how the time constant is found from it.', a: 'V = V₀e^(−t/RC). Taking natural logs gives ln V = ln V₀ − t/RC. This has the form y = mx + c with y = ln V and x = t, so the graph is a straight line with gradient −1/RC and intercept ln V₀. The time constant RC = −1 ÷ gradient.', marks: 3 },
      { q: 'Why must the voltmeter have a very high resistance?', a: 'The voltmeter is in parallel with the capacitor, so the capacitor also discharges through the voltmeter. The total resistance of the discharge path is then less than R and the p.d. falls faster than expected. If the resistance of the voltmeter is much greater than R, almost all the charge flows through R and the effect is negligible.', marks: 2 },
      { q: 'The readings taken when V is very small lie further from the best-fit line. Suggest why.', a: 'The voltmeter reads to 0.01 V. At 0.10 V this is 10% of the reading, so the percentage uncertainty in V, and the uncertainty in ln V, is large. Near the start (about 9 V) the same 0.01 V is only about 0.1%.', marks: 2 },
      { q: 'A capacitor discharges with a time constant of 22 s. Calculate the time for the p.d. to fall from 9.0 V to 1.0 V.', a: 'V = V₀e^(−t/RC), so t = RC ln(V₀/V) = 22 × ln(9.0 ÷ 1.0) = 22 × 2.20 = 48 s.', marks: 2 }
    ]);

    /* the last set of readings with a usable line: what the student's own working is checked against */
    function fitLast(rows) {
      var names = [], by = {}; rows.forEach(function (r) { if (!isFinite(r.lnV) || !isFinite(r.t)) return; var k = String(r.set); if (!by[k]) { by[k] = { pts: [], ts: {} }; names.push(k); } by[k].pts.push({ x: +r.t, y: r.lnV }); by[k].ts[r.t] = 1; });
      for (var i = names.length - 1; i >= 0; i--) { var q = by[names[i]]; if (Object.keys(q.ts).length >= 3) return b.linfit(q.pts); }
      return null;
    }
    b.work({ intro: 'Use your graph of ln V against t for your latest discharge. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'grad', q: 'Gradient of your ln V against t line (it is negative)', unit: 's⁻¹', dp: 4, tol: 0.05, need: 'Record the p.d. at three or more times during one discharge first.', answer: function (rows) { var f = fitLast(rows); return f ? f.m : null; }, how: 'Gradient = change in ln V ÷ change in t, from two points far apart on the line. ln V falls, so the gradient is negative.' },
      { id: 'tc', q: 'Time constant RC from your gradient', unit: 's', dp: 1, tol: 0.05, need: 'Record the p.d. at three or more times during one discharge first.', answer: function (rows) { var f = fitLast(rows); return f && f.m < 0 ? -1 / f.m : null; }, how: 'ln V = ln V₀ − t/RC, so the gradient is −1/RC and RC = −1 ÷ gradient.' },
      { id: 'unc', q: 'Percentage uncertainty in the last p.d. in your table, taking the uncertainty of the voltmeter as ±0.01 V', unit: '%', dp: 2, tol: 0.06, abs: 0.02, answer: function (rows) { var r = rows[rows.length - 1]; return r && r.V > 0 ? 0.01 / r.V * 100 : null; }, how: 'Percentage uncertainty = (0.01 ÷ V) × 100. It grows as V falls.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'It is hard to read the voltmeter and the clock at the same instant.', ok: 1, why: 'The p.d. keeps changing while you look from one to the other.' },
        { t: 'At small p.d. the 0.01 V resolution is a large percentage of the reading.', ok: 1, why: 'This makes ln V unreliable late in the discharge.' },
        { t: 'The capacitor also discharges slowly through the voltmeter.', ok: 1, why: 'The voltmeter is in parallel, so the true resistance is a little less than R.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The resistor gets too hot.', ok: 0, why: 'The current is under a milliamp, so the heating is negligible.' },
        { t: 'The supply p.d. is too small.', ok: 0, why: 'The time constant does not depend on the starting p.d.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a data logger with a voltage sensor to record V against t.', ok: 1, why: 'It reads p.d. and time together, and far more often.' },
        { t: 'Video the voltmeter and the clock together and read them frame by frame.', ok: 1, why: 'Both readings are then taken at the same instant.' },
        { t: 'Use a larger R or C so the p.d. falls more slowly.', ok: 1, why: 'There is more time to take each reading.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a voltmeter with a lower resistance.', ok: 0, why: 'That would discharge the capacitor faster through the voltmeter.' },
        { t: 'Take readings only when the p.d. is below 0.5 V.', ok: 0, why: 'That is where the percentage uncertainty is largest.' }
      ] }
    ] });

    /* readings restored from the device: keep the same hidden component values so new readings fit the old line */
    var old = b.rows(), lastRow = old[old.length - 1];
    if (lastRow) { if (lastRow.s > 0) seed = lastRow.s; if (CAPS.indexOf(+lastRow.C) >= 0) { Cn = +lastRow.C; cC.set(Cn); } if (RES.indexOf(+lastRow.R) >= 0) { Rk = +lastRow.R; cR.set(Rk); } }
    tau = trueTau(); sync(); advise();
    b.onReset(function () { gen++; seed = newSeed(); pos = 'B'; started = false; charging = false; v = 0; vStart = 0; tickN = -1; lastRec = -1; show(0); tau = trueTau(); sync(); advise(); });
  }
});
})();
