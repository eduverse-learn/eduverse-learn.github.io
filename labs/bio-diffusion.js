(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-diffusion',
  title: 'Diffusion and surface area',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure decolourisation of agar cubes to investigate surface area to volume ratio, acid concentration and the percentage of cube volume reached by diffusion.',
  theory: 'Acid diffuses inwards from every face at the same penetration rate. Fick’s law states that diffusion rate is proportional to surface area × concentration gradient ÷ diffusion distance; larger cubes have a smaller surface area to volume ratio.',
  apparatus: ['pink agar cubes containing alkali and indicator, with sides 0.5, 1.0, 2.0 and 3.0 cm', 'dilute hydrochloric acid', 'beakers and forceps', 'ruler with millimetre divisions', 'diffusion clock'],
  method: [
    'Choose Cube size and select a side length. Read the cube size using the magnified scale.',
    'Drag the cube into the acid or use the immersion toggle. Timing starts when the cube is immersed.',
    'Watch the colourless region move inwards. Record the elapsed time when the centre just loses its pink colour.',
    'Repeat for all four side lengths and calculate surface area, volume and SA:V ratio.',
    'Choose Acid concentration with a 1.0 cm cube. Repeat at at least four concentrations.',
    'For any row, calculate the percentage of cube volume reached using the remaining pink inner cube.'
  ],
  safety: ['Wear eye protection and avoid skin contact with the acid.', 'Use forceps rather than fingers to handle agar cubes.', 'Start with cubes of equal composition and temperature.', 'Use the same acid volume and immerse each cube completely.', 'Measure side length accurately and judge complete decolourisation using the centre.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var BASE_RATE = 3.5;
    var investigation = 'cubes', side = 1, concentration = 1, elapsed = 0;
    var immersed = false, position = 0, displayPosition = 0, readingSide = 1;
    var motion = 0, dragging = false, hover = false;
    var cInvestigation, cSide, cConcentration, cImmersed, clock, timeOut, depthOut, percentOut, recordBtn;

    function minutes() { return elapsed / 60; }
    function rate() { return BASE_RATE * concentration; }
    function depth() { return Math.min(side * 5, rate() * minutes()); }
    function percent() { var remaining = Math.max(0, side * 10 - 2 * depth()); return 100 * (1 - Math.pow(remaining / (side * 10), 3)); }
    function complete() { return depth() >= side * 5 - 1e-9; }
    function updateOut() {
      if (!timeOut) return;
      timeOut.set(minutes().toFixed(2) + ' min');
      depthOut.set(depth().toFixed(2) + ' mm');
      percentOut.set(percent().toFixed(1) + '% reached');
      recordBtn.disabled = elapsed <= 0;
    }
    function hide(get, yes) { if (get && get.el && get.el.parentNode) get.el.parentNode.hidden = yes; }
    function resetRun() {
      clock.reset(); elapsed = 0; immersed = false; position = 0; displayPosition = 0; cImmersed.set(false);
      readingSide = side + b.noise(0.008); b.animate(false); updateOut();
    }
    function setSide(v) {
      side = v; cSide.set(side); resetRun();
    }
    function setImmersed(v, animated) {
      immersed = !!v; cImmersed.set(immersed); position = immersed ? 1 : 0;
      var from = displayPosition, id = ++motion;
      if (animated === false) displayPosition = position;
      else b.tween(300, function (k) { if (id === motion) displayPosition = from + (position - from) * k; });
      if (immersed && !complete()) clock.start(); else clock.pause();
      b.animate(immersed && !complete());
      b.note(immersed ? 'Cube immersed. The diffusion clock is running.' : 'Cube removed and the clock paused. Reimmerse to continue.');
      updateOut();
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
    function drawCube(g, cx, cy, sizePx) {
      var d = depth() / (side * 10) * sizePx;
      var half = sizePx / 2, inner = Math.max(0, sizePx - 2 * d);
      if (hover || dragging) A.rect(g, cx - half - 9, cy - half - 9, sizePx + 18, sizePx + 27, null, C.gold, 6);
      g.fillStyle = 'rgba(225,235,220,.80)'; g.fillRect(cx - half, cy - half, sizePx, sizePx);
      if (inner > 0) {
        var pink = g.createLinearGradient(cx - inner / 2, cy - inner / 2, cx + inner / 2, cy + inner / 2);
        pink.addColorStop(0, '#ffb1d5'); pink.addColorStop(1, '#d95598');
        g.fillStyle = pink; g.fillRect(cx - inner / 2, cy - inner / 2, inner, inner);
      }
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(cx - half, cy - half); g.lineTo(cx - half + 13, cy - half - 11);
      g.lineTo(cx + half + 13, cy - half - 11); g.lineTo(cx + half, cy - half); g.closePath(); g.fill();
      g.fillStyle = 'rgba(120,80,100,.20)'; g.beginPath(); g.moveTo(cx + half, cy - half); g.lineTo(cx + half + 13, cy - half - 11);
      g.lineTo(cx + half + 13, cy + half - 11); g.lineTo(cx + half, cy + half); g.closePath(); g.fill();
      A.rect(g, cx - half, cy - half, sizePx, sizePx, null, 'rgba(255,255,255,.45)', 1);
      A.label(g, side.toFixed(1) + ' cm agar cube', cx, cy + half + 25, { align: 'center', size: 11, color: C.ink });
    }
    function drawApparatus(g) {
      softShadow(g, 408, 386, 145, 13); softShadow(g, 113, 371, 70, 10);
      A.beaker(g, 270, 135, 280, 240, { level: .77, liquid: 'rgba(180,220,205,.16)' });
      g.fillStyle = 'rgba(190,230,215,.20)'; g.beginPath(); g.ellipse(410, 194, 133, 5, 0, 0, Math.PI * 2); g.fill();
      A.line(g, [[280, 146], [280, 357]], 'rgba(255,255,255,.32)', 2);
      A.label(g, 'dilute hydrochloric acid', 410, 117, { align: 'center', size: 11, color: C.ink });
      A.label(g, concentration.toFixed(2) + ' mol dm⁻³', 410, 398, { align: 'center', size: 11, color: C.teal });
      A.label(g, 'cube rack', 110, 320, { align: 'center', size: 11, color: C.dim });
      var sizePx = 25 + side * 31;
      var cx = 110 + 300 * displayPosition, cy = 269 - 33 * displayPosition;
      drawCube(g, cx, cy, sizePx);
      A.label(g, immersed ? 'Acid reaches every face' : 'Drag cube into the acid', 210, 439, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.dim });
      A.ruler(g, 31, 151, 130, { max: 3, major: .5, minor: .1 });
      A.zoom(g, 34, 46, { value: readingSide, minor: .05, major: .5, unit: 'cm', title: 'Cube side', w: 100, h: 90, color: C.gold });
      A.label(g, complete() ? 'Centre decolourised' : 'Pink centre remains', 503, 50, { align: 'center', size: 11, color: complete() ? C.ok : C.pink });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); drawApparatus(g); });
    cInvestigation = b.control({ id: 'diffusion-investigation', label: 'Investigation', type: 'select', value: 'cubes', options: [['cubes', 'Cube size at 1.00 mol dm⁻³'], ['concentration', 'Acid concentration with 1.0 cm cube']], onChange: function (v) {
      investigation = v; if (investigation === 'concentration') side = 1;
      hide(cSide, investigation !== 'cubes'); cSide.set(side); resetRun();
    } });
    cSide = b.control({ id: 'cube-side', label: 'Cube side length', type: 'select', value: 1, options: [[0.5, '0.5 cm'], [1, '1.0 cm'], [2, '2.0 cm'], [3, '3.0 cm']], onChange: setSide });
    cConcentration = b.control({ id: 'acid-concentration', label: 'Acid concentration', type: 'range', min: .25, max: 1.5, step: .25, value: 1, unit: 'mol dm⁻³', dp: 2, onChange: function (v) { concentration = v; resetRun(); } });
    cImmersed = b.control({ id: 'cube-immersed', label: 'Cube immersed in acid', type: 'toggle', value: false, onChange: function (v) { setImmersed(v, true); } });
    clock = b.timer({ label: 'Diffusion clock', speed: 20, max: 3600, onTick: function (t) {
      elapsed = t;
      if (complete()) { clock.pause(); b.animate(false); b.note('The centre has just decolourised. Record the time now.', 'ok'); }
      updateOut();
    }, onEnd: function () { immersed = false; cImmersed.set(false); b.animate(false); b.note('Maximum clock time reached. Record this observation.', 'gold'); } });
    timeOut = b.readout('Elapsed time'); depthOut = b.readout('Penetration depth'); percentOut = b.readout('Cube volume reached');
    recordBtn = b.action('Record this observation', function () {
      if (elapsed <= 0) { b.note('Immerse the cube and allow time to pass first.', 'bad'); return; }
      var measuredTime = minutes() * (1 + b.noise(0.008));
      var added = b.record({ investigation: investigation === 'cubes' ? 'Cube size' : 'Concentration', side: readingSide, concentration: concentration, time: measuredTime, complete: complete() ? 'complete' : 'partial' });
      if (added) b.note(complete() ? 'Complete decolourisation time recorded.' : 'Partial observation recorded; its percentage reached is calculated in the table.', 'ok');
    }, { gold: true, id: 'record' });
    recordBtn.disabled = true;
    b.action('Fresh cube', function () { resetRun(); b.note('Fresh cube ready. Previous table rows are unchanged.'); }, { id: 'fresh-cube' });

    b.onPointer(function (x, y, kind) {
      var sizePx = 25 + side * 31, cx = 110 + 300 * displayPosition, cy = 269 - 33 * displayPosition;
      var inside = x >= cx - sizePx / 2 - 18 && x <= cx + sizePx / 2 + 25 && y >= cy - sizePx / 2 - 25 && y <= cy + sizePx / 2 + 30;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; motion++; }
      if (!dragging) return;
      displayPosition = Math.max(0, Math.min(1, (x - 110) / 300));
      if (kind === 'up') { dragging = false; setImmersed(displayPosition >= .55, true); }
    });

    b.table({ columns: [
      { id: 'investigation', head: 'Investigation', text: true },
      { id: 'side', head: 'Side / cm', dp: 2, read: { tol: .05, hint: 'Read the cube side to the nearest 0.05 cm using the magnified scale.' } },
      { id: 'concentration', head: 'Acid concentration / mol dm⁻³', dp: 2 },
      { id: 'time', head: 'Time / min', dp: 2 },
      { id: 'complete', head: 'Observation', text: true },
      { id: 'area', head: 'Surface area / cm²', dp: 2, calc: function (r) { return 6 * r.side * r.side; } },
      { id: 'volume', head: 'Volume / cm³', dp: 3, calc: function (r) { return r.side * r.side * r.side; } },
      { id: 'ratio', head: 'SA:V / cm⁻¹', dp: 2, calc: function (r) { return 6 / r.side; } },
      { id: 'reached', head: 'Volume reached / %', dp: 1, calc: function (r) {
        var d = Math.min(r.side * 5, BASE_RATE * r.concentration * r.time), rem = Math.max(0, r.side * 10 - 2 * d);
        return 100 * (1 - Math.pow(rem / (r.side * 10), 3));
      } }
    ], title: 'Diffusion results', empty: 'No observations yet. Immerse a cube, time the colour change and record it yourself.', max: 20 });
    b.graph({ title: 'Decolourisation time against SA:V ratio', x: 'ratio', y: 'time', xLabel: 'surface area to volume ratio / cm⁻¹', yLabel: 'time / min', fit: 'smooth', zeroX: false, zeroY: false, filter: function (r) { return r.investigation === 'Cube size' && r.complete === 'complete'; } });
    b.graph({ title: 'Decolourisation time against acid concentration', x: 'concentration', y: 'time', xLabel: 'acid concentration / mol dm⁻³', yLabel: 'time / min', fit: 'smooth', zeroX: false, zeroY: false, filter: function (r) { return r.investigation === 'Concentration' && r.complete === 'complete'; } });

    b.conclusion(function (rows) {
      var cubes = rows.filter(function (r) { return r.investigation === 'Cube size' && r.complete === 'complete'; });
      if (cubes.length < 4) return '<span class="muted">Record complete decolourisation for all four cube sizes. The penetration-rate comparison appears here.</span>';
      var rates = cubes.map(function (r) { return r.side * 5 / r.time; });
      var mean = rates.reduce(function (s, v) { return s + v; }, 0) / rates.length;
      var low = Math.min.apply(null, rates), high = Math.max.apply(null, rates);
      var html = 'Penetration rate = half side ÷ time. Your four rates have mean <b>' + mean.toFixed(3) + ' mm min⁻¹</b>, compared with the accepted model value of 3.500 mm min⁻¹ (' + Math.abs((mean - BASE_RATE) / BASE_RATE * 100).toFixed(1) + '% difference).';
      html += '<br>The rates range from ' + low.toFixed(3) + ' to ' + high.toFixed(3) + ' mm min⁻¹. Similar values show that acid penetrates at approximately the same rate regardless of cube size.';
      var latest = rows[rows.length - 1];
      if (latest) html += '<br>In your latest row, <b>' + latest.reached.toFixed(1) + '%</b> of the cube volume was reached in ' + latest.time.toFixed(2) + ' min. The remaining pink volume is calculated as (side − 2 × penetration depth)³.';
      var conditions = rows.filter(function (r) { return r.investigation === 'Concentration' && r.complete === 'complete'; });
      if (conditions.length >= 3) html += '<br>For the 1.0 cm cube, increasing acid concentration shortens the time because it increases the concentration gradient and therefore the diffusion rate.';
      return html;
    });

    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'ratio', q: 'Surface area to volume ratio of the cube in the first row of your table', unit: 'cm⁻¹', dp: 2, tol: 0.04, need: 'Record a cube first.', answer: function (rows) { var r = rows[0]; return r && r.side > 0 ? 6 / r.side : null; }, how: 'Surface area = 6 × side², volume = side³, so the ratio is 6 ÷ side.' },
      { id: 'vol', q: 'Volume of that cube', unit: 'cm³', dp: 3, tol: 0.05, need: 'Record a cube first.', answer: function (rows) { var r = rows[0]; return r && r.side > 0 ? r.side * r.side * r.side : null; }, how: 'Volume = side × side × side.' },
      { id: 'unc', q: 'Percentage uncertainty in the side of that cube, taking the measurement as ±0.05 cm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a cube first.', answer: function (rows) { var r = rows[0]; return r && r.side > 0 ? 0.05 / r.side * 100 : null; }, how: 'Percentage uncertainty = (0.05 ÷ side) × 100. It is three times as large in the volume.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'It is hard to judge when the last trace of colour has gone.', ok: 1, why: 'The end-point is subjective.' },
        { t: 'The cubes are not cut to exactly the right size or shape.', ok: 1, why: 'The surface area to volume ratio is not the calculated one.' },
        { t: 'The acid is not stirred, so its concentration near the cube falls.', ok: 1, why: 'Diffusion slows down for a reason other than size.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Agar was used.', ok: 0, why: 'Agar is used as a model for cytoplasm.' },
        { t: 'An indicator was used.', ok: 0, why: 'The indicator is what lets the diffusion be seen.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Cut the cubes with a ruler and a sharp blade, and measure each one.', ok: 1, why: 'The dimensions are known more precisely.' },
        { t: 'Stir the acid gently and at the same rate each time.', ok: 1, why: 'The concentration at the surface stays constant.' },
        { t: 'Repeat each size and take the mean time.', ok: 1, why: 'Random error in judging the end-point is averaged out.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a different acid concentration for each cube.', ok: 0, why: 'Only the size should change in that investigation.' },
        { t: 'Stop the clock when the cube first touches the acid.', ok: 0, why: 'The time needed is until the colour has gone.' }
      ] }
    ] });
    b.questions([
      { q: 'Why does a smaller agar cube decolourise completely in less time even though the penetration rate is the same?', a: 'Its centre is closer to every surface and it has a larger surface area to volume ratio. Less volume must be reached per unit of surface area.', marks: 2 },
      { q: 'State Fick’s law in words for diffusion through a barrier.', a: 'The diffusion rate is directly proportional to surface area and concentration gradient, and inversely proportional to diffusion distance or barrier thickness.', marks: 2 },
      { q: 'How would you calculate the percentage of cube volume reached when the colourless depth is d?', a: 'The pink inner cube has side L − 2d. Percentage reached = [1 − ((L − 2d)/L)³] × 100, using consistent units and not allowing the inner side to become negative.', marks: 3 },
      { q: 'Why does increasing acid concentration decrease the decolourisation time?', a: 'It increases the concentration gradient between the acid and the cube. The diffusion rate increases, so the acid reaches the centre sooner.', marks: 2 }
    ]);

    b.onReset(function () {
      motion++; investigation = 'cubes'; side = 1; concentration = 1; elapsed = 0; immersed = false; position = 0; displayPosition = 0;
      readingSide = 1; dragging = false; hover = false;
      cInvestigation.set('cubes'); cSide.set(1); cConcentration.set(1); cImmersed.set(false); clock.reset();
      hide(cSide, false); b.animate(false); b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
