(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-cells',
  title: 'Electrochemical cells',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Construct electrochemical cells, predict and measure their e.m.f., and investigate how copper(II) ion concentration affects electrode potential.',
  theory: 'E°cell = E°right − E°left when the more positive half-cell is written on the right. At 298 K, the Cu²⁺/Cu electrode potential changes by (0.0592/2)log[Cu²⁺] V. A salt bridge completes the circuit while the high-resistance voltmeter limits current.',
  apparatus: ['metal and platinum electrodes with 1.0 mol dm⁻³ salt solutions', 'Cu²⁺ solutions of variable concentration', 'salt bridge containing inert electrolyte', 'high-resistance voltmeter and connecting leads', 'standard hydrogen electrode: H2 at 1 atm, H+ at 1.0 mol dm⁻³ and 298 K'],
  method: [
    'Choose two different half-cells. Before measuring, type the predicted positive electrode and e.m.f. magnitude into the prediction panel and check them.',
    'Drag the salt bridge into place or use the salt-bridge control. Observe that the voltmeter reads zero without it.',
    'Record the measured e.m.f. Repeat with the bridge removed and compare.',
    'For a cell containing Cu²⁺/Cu, vary log[Cu²⁺] from −3 to 0 and record the e.m.f. at each concentration.',
    'Plot measured e.m.f. against log[Cu²⁺]. Compare the gradient with 0.0296 V per log unit for a copper cathode.',
    'Select Standard hydrogen electrode to inspect its labelled conditions. Use the conclusion to write the cell diagram and overall equation.'
  ],
  safety: ['Wear eye protection and avoid contact with salt solutions, especially silver and lead salts.', 'Wash hands after handling electrodes and solutions.', 'Use a high-resistance voltmeter and do not short-circuit the cell.', 'The hydrogen electrode is a labelled reference diagram, not a student ignition experiment; hydrogen is flammable.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var HALVES = {
      zn: { name: 'Zn²⁺/Zn', metal: 'Zn', ion: 'Zn²⁺', reduced: 'Zn', oxidised: 'Zn²⁺', E: -0.76, n: 2 },
      fe: { name: 'Fe²⁺/Fe', metal: 'Fe', ion: 'Fe²⁺', reduced: 'Fe', oxidised: 'Fe²⁺', E: -0.44, n: 2 },
      ni: { name: 'Ni²⁺/Ni', metal: 'Ni', ion: 'Ni²⁺', reduced: 'Ni', oxidised: 'Ni²⁺', E: -0.25, n: 2 },
      pb: { name: 'Pb²⁺/Pb', metal: 'Pb', ion: 'Pb²⁺', reduced: 'Pb', oxidised: 'Pb²⁺', E: -0.13, n: 2 },
      cu: { name: 'Cu²⁺/Cu', metal: 'Cu', ion: 'Cu²⁺', reduced: 'Cu', oxidised: 'Cu²⁺', E: 0.34, n: 2 },
      ag: { name: 'Ag⁺/Ag', metal: 'Ag', ion: 'Ag⁺', reduced: 'Ag', oxidised: 'Ag⁺', E: 0.80, n: 1 },
      fe3: { name: 'Fe³⁺/Fe²⁺ on Pt', metal: 'Pt', ion: 'Fe³⁺/Fe²⁺', reduced: 'Fe²⁺', oxidised: 'Fe³⁺', E: 0.77, n: 1, platinum: true }
    };
    var left = 'zn', right = 'cu', bridge = false, bridgePos = 0, logCu = 0, view = 'cell';
    var shownEMF = 0, predictionOK = false, predictedE = null, motion = 0, dragging = false, hover = false;
    var cLeft, cRight, cBridge, cLogCu, cView, emfOut, cathodeOut, conditionOut, recordBtn, predictBtn, predictInput, predictSide;

    function potential(key) { return HALVES[key].E + (key === 'cu' ? 0.02958 * logCu : 0); }
    function ideal() { return potential(right) - potential(left); }
    function cathodeKey() { return potential(right) >= potential(left) ? right : left; }
    function cathodeSide() { return potential(right) >= potential(left) ? 'right' : 'left'; }
    function cellName() { return HALVES[left].name + ' | ' + HALVES[right].name; }
    function updateOut() {
      if (!emfOut) return;
      emfOut.set((bridge ? shownEMF : 0).toFixed(3) + ' V');
      cathodeOut.set(left === right ? 'Choose different half-cells' : HALVES[cathodeKey()].metal + ' (' + cathodeSide() + ')');
      conditionOut.set(bridge ? 'Circuit complete' : 'No salt bridge');
      recordBtn.disabled = !predictionOK || left === right;
    }
    function invalidatePrediction() {
      predictionOK = false; predictedE = null; shownEMF = 0;
      if (predictBtn) { predictBtn.disabled = false; predictBtn.textContent = 'Check prediction'; }
      updateOut();
    }
    function setBridge(v, animated) {
      bridge = !!v; cBridge.set(bridge);
      var from = bridgePos, to = bridge ? 1 : 0, id = ++motion;
      if (animated === false) bridgePos = to;
      else b.tween(260, function (k) { if (id === motion) bridgePos = from + (to - from) * k; });
      if (bridge) shownEMF = ideal() * 0.988 + b.noise(0.003);
      else shownEMF = 0;
      updateOut();
    }
    function hide(get, yes) { if (get && get.el && get.el.parentNode) get.el.parentNode.hidden = yes; }
    function updateVisibility() {
      hide(cLeft, view !== 'cell'); hide(cRight, view !== 'cell'); hide(cBridge, view !== 'cell'); hide(cLogCu, view !== 'cell' || (left !== 'cu' && right !== 'cu'));
      if (recordBtn) recordBtn.hidden = view !== 'cell';
    }
    function softShadow(g, cx, cy, rx, ry) {
      var s = g.createRadialGradient(cx, cy, 2, cx, cy, rx); s.addColorStop(0, 'rgba(0,0,0,.4)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = s; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var gr = g.createLinearGradient(0, 350, 0, 470); gr.addColorStop(0, '#29333c'); gr.addColorStop(1, '#10161b');
      g.fillStyle = gr; g.beginPath(); g.moveTo(25, 370); g.lineTo(615, 370); g.lineTo(640, 405); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 405); g.closePath(); g.fill();
      A.line(g, [[25, 370], [615, 370]], 'rgba(255,255,255,.16)', 1.2);
    }
    function drawHalfCell(g, key, x, side) {
      var h = HALVES[key], isCu = key === 'cu';
      softShadow(g, x + 70, 379, 88, 11);
      A.beaker(g, x, 235, 140, 130, { level: .68, liquid: isCu ? 'rgba(60,145,220,.34)' : 'rgba(120,190,210,.19)' });
      g.fillStyle = isCu ? 'rgba(80,165,230,.35)' : 'rgba(150,210,225,.22)'; g.beginPath(); g.ellipse(x + 70, 277, 66, 4, 0, 0, Math.PI * 2); g.fill();
      var metal = g.createLinearGradient(x + 50, 0, x + 85, 0); metal.addColorStop(0, '#59656e'); metal.addColorStop(.35, '#e0e6e9'); metal.addColorStop(1, '#55616a');
      A.rect(g, x + 53, 171, 32, 158, metal, C.rim, 3);
      A.label(g, h.metal + ' electrode', x + 69, 157, { align: 'center', size: 11, color: C.ink });
      A.label(g, h.ion + (isCu ? '\nlog conc. = ' + logCu : '\n1.0 mol dm⁻³'), x + 70, 391, { align: 'center', size: 11, color: isCu ? C.blue : C.dim });
      A.label(g, side + ' half-cell', x + 70, 220, { align: 'center', size: 11, color: C.gold });
      A.line(g, [[x + 69, 171], [x + 69, 113], [320, 113]], C.dim, 1.5);
    }
    function drawBridge(g) {
      var bx = 320 + 190 * (1 - bridgePos), by = 170 - 55 * (1 - bridgePos);
      if (hover || dragging) A.rect(g, bx - 122, by - 30, 244, 118, null, C.gold, 12);
      A.line(g, [[bx - 110, by + 104], [bx - 110, by + 28], [bx - 90, by], [bx + 90, by], [bx + 110, by + 28], [bx + 110, by + 104]], '#202a32', 18);
      A.line(g, [[bx - 110, by + 104], [bx - 110, by + 28], [bx - 90, by], [bx + 90, by], [bx + 110, by + 28], [bx + 110, by + 104]], 'rgba(200,235,245,.52)', 12);
      A.line(g, [[bx - 106, by + 96], [bx - 106, by + 30], [bx - 87, by + 5], [bx + 87, by + 5]], 'rgba(255,255,255,.32)', 2);
      A.label(g, 'salt bridge · drag', bx, by - 43, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.ink });
    }
    function drawCell(g) {
      drawHalfCell(g, left, 75, 'left'); drawHalfCell(g, right, 425, 'right');
      A.meter(g, 250, 35, { label: 'HIGH-RESISTANCE VOLTMETER', value: bridge ? shownEMF.toFixed(3) : '0.000', unit: 'V', w: 150 });
      A.line(g, [[144, 113], [250, 113]], C.dim, 1.5); A.line(g, [[400, 113], [494, 113]], C.dim, 1.5);
      if (bridge) {
        var fromLeft = potential(right) > potential(left);
        A.arrow(g, fromLeft ? 170 : 470, 100, fromLeft ? 235 : 435, 100, C.gold, 1.4);
        A.label(g, 'electron flow', 320, 98, { align: 'center', size: 10, color: C.gold });
      }
      drawBridge(g);
      if (!bridge) A.label(g, 'Open circuit: ions cannot complete the circuit', 320, 442, { align: 'center', size: 11, color: C.bad });
    }
    function drawSHE(g) {
      softShadow(g, 320, 384, 130, 13);
      A.beaker(g, 210, 220, 220, 150, { level: .66, liquid: 'rgba(110,190,220,.22)' });
      A.rect(g, 284, 124, 28, 196, '#3e4a53', C.rim, 3);
      A.rect(g, 274, 270, 48, 63, '#20282e', C.metal, 2);
      A.label(g, 'platinum electrode coated with platinum black', 320, 105, { align: 'center', size: 11, color: C.ink });
      A.line(g, [[182, 168], [274, 168], [274, 281]], C.glass, 10);
      A.label(g, 'H2 gas at 1 atm', 160, 150, { align: 'center', size: 11, color: C.teal });
      var i; for (i = 0; i < 7; i++) A.bubbles(g, 270, 260, 55, 72, 7, i * .13);
      A.label(g, '[H+] = 1.0 mol dm⁻³', 320, 400, { align: 'center', size: 12, color: C.ink });
      A.label(g, 'Temperature = 298 K', 320, 423, { align: 'center', size: 11, color: C.ink });
      A.label(g, 'Standard hydrogen electrode: E° = 0.00 V by definition', 320, 45, { align: 'center', size: 12, bold: true, color: C.gold });
      A.label(g, 'H+ + e⁻ ⇌ ½H2', 320, 72, { align: 'center', size: 12, color: C.teal });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); if (view === 'cell') drawCell(g); else drawSHE(g); });

    var options = Object.keys(HALVES).map(function (k) { return [k, HALVES[k].name + '  ' + (HALVES[k].E >= 0 ? '+' : '') + HALVES[k].E.toFixed(2) + ' V']; });
    cView = b.control({ id: 'cell-view', label: 'View', type: 'select', value: 'cell', options: [['cell', 'Build an electrochemical cell'], ['she', 'Standard hydrogen electrode']], onChange: function (v) { view = v; updateVisibility(); } });
    cLeft = b.control({ id: 'left-half', label: 'Left half-cell', type: 'select', value: left, options: options, onChange: function (v) { left = v; invalidatePrediction(); updateVisibility(); } });
    cRight = b.control({ id: 'right-half', label: 'Right half-cell', type: 'select', value: right, options: options, onChange: function (v) { right = v; invalidatePrediction(); updateVisibility(); } });
    cLogCu = b.control({ id: 'log-copper', label: 'log[Cu²⁺] (concentration in mol dm⁻³)', type: 'range', min: -3, max: 0, step: 1, value: 0, dp: 0, onChange: function (v) { logCu = v; invalidatePrediction(); } });
    cBridge = b.control({ id: 'salt-bridge', label: 'Salt bridge in place', type: 'toggle', value: false, onChange: function (v) { setBridge(v, true); } });
    emfOut = b.readout('Voltmeter'); cathodeOut = b.readout('Positive electrode'); conditionOut = b.readout('Circuit');

    var panel = b.panel('Predict before measuring', 'left');
    panel.innerHTML = '<label class="lbCtl"><span>Predicted positive electrode</span><select><option value="left">Left electrode</option><option value="right" selected>Right electrode</option></select></label><label class="lbCtl"><span>Predicted e.m.f. magnitude / V</span><input type="number" min="0" step="0.01" placeholder="type your prediction"></label><button class="btn sm" type="button">Check prediction</button>';
    predictSide = panel.querySelector('select'); predictInput = panel.querySelector('input'); predictBtn = panel.querySelector('button');
    predictBtn.addEventListener('click', function () {
      var value = parseFloat(predictInput.value), expected = Math.abs(ideal());
      if (left === right) { b.note('Choose two different half-cells.', 'bad'); return; }
      if (!isFinite(value)) { b.note('Type your predicted e.m.f. before checking.', 'bad'); return; }
      if (predictSide.value !== cathodeSide() || Math.abs(value - expected) > 0.03) {
        predictionOK = false; predictedE = null; updateOut();
        b.note('Not quite. Use E°cell = E°(more positive half-cell) − E°(less positive half-cell), allowing for Cu²⁺ dilution.', 'bad'); return;
      }
      predictionOK = true; predictedE = value; predictBtn.textContent = 'Prediction correct'; predictBtn.disabled = true; updateOut();
      b.note('Prediction correct. Now place the salt bridge and record the measured e.m.f.', 'ok');
    });

    recordBtn = b.action('Record cell e.m.f.', function () {
      if (!predictionOK) { b.note('Check a correct prediction before measuring.', 'bad'); return; }
      var measured = bridge ? ideal() * 0.988 + b.noise(0.003) : 0;
      shownEMF = measured; updateOut();
      var added = b.record({ cell: cellName(), left: HALVES[left].name, right: HALVES[right].name, leftKey: left, rightKey: right, bridge: bridge ? 'in place' : 'absent', predicted: predictedE, emf: measured, logCu: logCu, hasCu: left === 'cu' || right === 'cu' ? 1 : 0 });
      if (added) b.note(bridge ? 'Measured e.m.f. recorded with your prediction.' : 'Zero recorded: without a salt bridge the circuit is incomplete.', bridge ? 'ok' : 'bad');
    }, { gold: true, id: 'record' });
    recordBtn.disabled = true;

    b.onPointer(function (x, y, kind) {
      if (view !== 'cell') return;
      var bx = 320 + 190 * (1 - bridgePos), by = 170 - 55 * (1 - bridgePos);
      var inside = x >= bx - 128 && x <= bx + 128 && y >= by - 55 && y <= by + 120;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; motion++; }
      if (!dragging) return;
      bridgePos = Math.max(0, Math.min(1, 1 - (x - 320) / 190));
      if (kind === 'up') { dragging = false; setBridge(bridgePos >= .5, true); b.note('Salt bridge ' + (bridge ? 'in place' : 'removed') + '; the toggle is synchronised.', bridge ? 'ok' : 'gold'); }
    });

    b.table({ columns: [
      { id: 'cell', head: 'Cell', text: true }, { id: 'bridge', head: 'Salt bridge', text: true },
      { id: 'predicted', head: 'Predicted e.m.f. / V', dp: 2 }, { id: 'emf', head: 'Measured e.m.f. / V', dp: 3 },
      { id: 'logCu', head: 'log[Cu²⁺]', dp: 0 }
    ], title: 'Cell measurements', empty: 'No cells measured yet. Make a prediction, place the salt bridge and record the e.m.f.', max: 30 });
    b.graph({ title: 'Cell e.m.f. against copper(II) ion concentration', x: 'logCu', y: 'emf', xLabel: 'log([Cu²⁺] / mol dm⁻³)', yLabel: 'measured e.m.f. / V', fit: 'linear', series: 'cell', zeroX: false, zeroY: false, filter: function (r) { return r.hasCu && r.bridge === 'in place'; } });

    function coefficient(v) { return v === 1 ? '' : String(v); }
    function notation(key, reduction) {
      var h = HALVES[key];
      if (h.platinum) return reduction ? 'Fe³⁺(aq), Fe²⁺(aq) | Pt(s)' : 'Pt(s) | Fe²⁺(aq), Fe³⁺(aq)';
      return reduction ? h.ion + '(aq) | ' + h.metal + '(s)' : h.metal + '(s) | ' + h.ion + '(aq)';
    }
    b.conclusion(function (rows) {
      var mine = rows.filter(function (r) { return r.leftKey === left && r.rightKey === right; });
      if (!mine.length) return '<span class="muted">Record this cell to see its conventional diagram, overall equation and feasibility.</span>';
      var latest = mine[mine.length - 1], e0 = ideal(), cath = cathodeKey(), an = cath === left ? right : left;
      var hc = HALVES[cath], ha = HALVES[an], electrons = hc.n === ha.n ? hc.n : hc.n * ha.n;
      var multC = electrons / hc.n, multA = electrons / ha.n;
      var equation = coefficient(multC) + hc.ion.split('/')[0] + ' + ' + coefficient(multA) + ha.reduced + ' → ' + coefficient(multC) + hc.reduced + ' + ' + coefficient(multA) + ha.oxidised;
      var html = 'The positive electrode is <b>' + hc.metal + '</b>. E°cell = ' + potential(cath).toFixed(2) + ' − (' + potential(an).toFixed(2) + ') = <b>' + Math.abs(e0).toFixed(2) + ' V</b>.';
      html += '<br>Measured signed e.m.f. in your latest row = <b>' + latest.emf.toFixed(3) + ' V</b>' + (latest.bridge === 'absent' ? ' because the salt bridge was absent.' : '.');
      html += '<br>Conventional cell diagram: <b>' + notation(an, false) + ' || ' + notation(cath, true) + '</b>.';
      html += '<br>Overall equation: <b>' + equation + '</b>. E°cell is positive, so this reaction is feasible under standard conditions.';
      var dilution = mine.filter(function (r) { return r.hasCu && r.bridge === 'in place'; });
      if (dilution.length >= 3) {
        var fit = b.linfit(dilution.map(function (r) { return { x: r.logCu, y: r.emf }; }), false);
        if (fit) {
          var expectedSlope = right === 'cu' ? 0.02958 : -0.02958;
          html += '<br>Your e.m.f. against log[Cu²⁺] gradient is <b>' + fit.m.toFixed(4) + ' V per log unit</b>; expected approximately ' + expectedSlope.toFixed(4) + ' V per log unit for this signed cell arrangement.';
        }
      }
      return html;
    });

    b.work({ intro: 'Use your own readings. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'diff', q: 'Difference between the measured and the predicted e.m.f. for the first row of your table (measured − predicted)', unit: 'V', dp: 3, tol: 0.1, abs: 0.004, need: 'Record a cell e.m.f. first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.emf) && isFinite(r.predicted) ? r.emf - r.predicted : null; }, how: 'Subtract the predicted value (from standard electrode potentials) from your measured value.' },
      { id: 'grad', q: 'Gradient of your e.m.f. against log[Cu²⁺] line for the cell you used last', unit: 'V', dp: 3, tol: 0.15, abs: 0.004, need: 'Record that cell at three or more copper(II) concentrations first.', answer: function (rows) { var last = rows[rows.length - 1]; if (!last) return null; var f = b.fit('logCu', 'emf', { filter: function (r) { return r.cell === last.cell; } }); return f ? f.m : null; }, how: 'Gradient = change in e.m.f. ÷ change in log[Cu²⁺]. The Nernst equation predicts about 0.03 V for a two-electron change.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The solutions are not exactly 1.00 mol dm⁻³ and the temperature is not exactly 298 K.', ok: 1, why: 'The conditions are not standard.' },
        { t: 'The voltmeter takes a small current.', ok: 1, why: 'The cell e.m.f. is then slightly below its true value.' },
        { t: 'The metal surfaces may be coated with oxide.', ok: 1, why: 'The electrode potential is not that of the clean metal.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'A salt bridge was used.', ok: 0, why: 'The salt bridge is needed to complete the circuit.' },
        { t: 'The two metals are different.', ok: 0, why: 'Different metals are what give the cell its e.m.f.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a high-resistance voltmeter.', ok: 1, why: 'Almost no current flows, so the full e.m.f. is measured.' },
        { t: 'Clean the electrodes with emery paper before use.', ok: 1, why: 'The surfaces are then the pure metals.' },
        { t: 'Use a fresh salt bridge for each cell and standard solutions.', ok: 1, why: 'There is no contamination and conditions are closer to standard.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Leave the cell connected to a lamp between readings.', ok: 0, why: 'The cell would run down and its e.m.f. would fall.' },
        { t: 'Use the same strip of filter paper for every cell.', ok: 0, why: 'Ions carried over would contaminate the next cell.' }
      ] }
    ] });
    b.questions([
      { q: 'Why does the voltmeter read zero when the salt bridge is removed?', a: 'The external wire alone does not complete the electrochemical circuit. Without ion migration through a salt bridge, charge builds up and continuous current cannot flow.', marks: 2 },
      { q: 'Why is a high-resistance voltmeter used?', a: 'It draws negligible current, so the cell is not significantly polarised and the measured p.d. is close to the equilibrium e.m.f.', marks: 2 },
      { q: 'How does diluting Cu²⁺ affect the Cu²⁺/Cu electrode potential?', a: 'For Cu²⁺ + 2e⁻ ⇌ Cu, E = E° + (0.0592/2)log[Cu²⁺] at 298 K. Dilution lowers log[Cu²⁺] and therefore makes the electrode potential less positive by about 0.0296 V per factor of ten.', marks: 3 },
      { q: 'State the three standard conditions needed for a standard hydrogen electrode.', a: 'Hydrogen gas at 1 atm, hydrogen-ion concentration 1.0 mol dm⁻³, and temperature 298 K, using a platinum electrode coated with platinum black.', marks: 3 }
    ]);

    b.onReset(function () {
      motion++; left = 'zn'; right = 'cu'; bridge = false; bridgePos = 0; logCu = 0; view = 'cell'; shownEMF = 0;
      predictionOK = false; predictedE = null; dragging = false; hover = false;
      cView.set('cell'); cLeft.set('zn'); cRight.set('cu'); cLogCu.set(0); cBridge.set(false);
      predictInput.value = ''; predictSide.value = 'right'; predictBtn.disabled = false; predictBtn.textContent = 'Check prediction';
      b.note(''); updateVisibility(); updateOut(); b.redraw();
    });
    updateVisibility(); updateOut();
  }
});
})();
