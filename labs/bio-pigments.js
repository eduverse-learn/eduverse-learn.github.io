(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-pigments',
  title: 'Chromatography of leaf pigments',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Prepare a concentrated leaf extract, separate its pigments by paper chromatography and identify the bands from their Rf values.',
  theory: 'Rf = distance travelled by pigment ÷ distance travelled by solvent front. In this solvent and paper the approximate Rf values are carotene 0.95, xanthophylls 0.70, chlorophyll a 0.625 and chlorophyll b 0.475; exact values depend on the solvent and paper.',
  apparatus: ['fresh leaves, sand, propanone, mortar and pestle', 'filter funnel and filter paper', 'chromatography paper, pencil and capillary tube', 'covered chromatography tube and solvent', 'millimetre ruler'],
  method: [
    'Grind the leaves with sand and propanone, then filter the extract.',
    'Draw a pencil origin line. Apply three small spots, drying between applications, to make a small concentrated spot.',
    'Set the solvent level below the pencil origin. Drag the paper into the covered tube or use the immersion toggle.',
    'Allow the solvent to rise, then mark the solvent front before it reaches the top of the paper.',
    'Choose each band in turn. Drag the measuring marker or use the distance slider, read the millimetre scale and record the distance.',
    'Identify each band from its measured Rf. Record the solvent front first so every ratio uses the same run.'
  ],
  safety: ['Propanone and chromatography solvents are flammable: keep away from flames and use ventilation.', 'Avoid skin contact and inhalation of solvent vapour; keep the tube covered.', 'Handle glassware and capillary tubes carefully.', 'Use pencil rather than ink for the origin because ink pigments would separate with the extract.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var PIGMENTS = {
      carotene: { name: 'Carotene', rf: .95, colour: '#e7a83c' },
      xanthophyll: { name: 'Xanthophylls', rf: .70, colour: '#e4d95a' },
      chla: { name: 'Chlorophyll a', rf: .625, colour: '#3d9a83' },
      chlb: { name: 'Chlorophyll b', rf: .475, colour: '#8cad52' }
    };
    var prep = 0, spots = 0, solvent = 1.5, immersed = false, paperPos = 0, elapsed = 0;
    var marked = false, frontMarked = 0, selected = 'front', distance = 0, run = 1;
    var motion = 0, dragging = false, hover = false;
    var cSolvent, cPaper, cBand, cDistance, clock, frontOut, timeOut, distanceOut, recordBtn;

    function front() { return Math.min(120, elapsed * .2); }
    function originY() { return 360; }
    function distanceY(d) { return originY() - d * 2; }
    function updateOut() {
      if (!frontOut) return;
      frontOut.set((marked ? frontMarked : front()).toFixed(0) + ' mm');
      timeOut.set((elapsed / 60).toFixed(1) + ' min');
      distanceOut.set(distance.toFixed(0) + ' mm');
      recordBtn.disabled = !marked;
    }
    function setDistance(v) { distance = Math.max(0, Math.min(150, Math.round(v))); cDistance.set(distance); updateOut(); }
    function resetChromatogram() {
      clock.reset(); elapsed = 0; immersed = false; paperPos = 0; marked = false; frontMarked = 0; distance = 0;
      cPaper.set(false); cDistance.set(0); b.animate(false); updateOut();
    }
    function setPaper(v, animated) {
      if (prep < 4) { cPaper.set(false); b.note('Prepare the extract, origin and concentrated spot first.', 'bad'); return; }
      immersed = !!v; cPaper.set(immersed);
      var from = paperPos, to = immersed ? 1 : 0, id = ++motion;
      if (animated === false) paperPos = to;
      else b.tween(300, function (k) { if (id === motion) paperPos = from + (to - from) * k; });
      if (immersed) {
        if (solvent >= 3) { clock.pause(); b.note('The solvent is above the origin. Pigment is dissolving into the solvent reservoir, so this run is invalid.', 'bad'); }
        else { clock.start(); b.note('Chromatography started. Keep the tube covered and watch the solvent front.'); }
      } else { clock.pause(); b.note('Paper removed and the clock paused.'); }
      b.animate(immersed && solvent < 3 && !marked); updateOut();
    }
    function softShadow(g, cx, cy, rx, ry) {
      var s = g.createRadialGradient(cx, cy, 2, cx, cy, rx); s.addColorStop(0, 'rgba(0,0,0,.4)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = s; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var gr = g.createLinearGradient(0, 390, 0, 470); gr.addColorStop(0, '#29333c'); gr.addColorStop(1, '#10161b');
      g.fillStyle = gr; g.beginPath(); g.moveTo(25, 405); g.lineTo(615, 405); g.lineTo(640, 430); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 430); g.closePath(); g.fill();
      A.line(g, [[25, 405], [615, 405]], 'rgba(255,255,255,.16)', 1.2);
    }
    function drawPreparation(g) {
      softShadow(g, 280, 403, 170, 12);
      A.flask(g, 173, 202, 180, 174, { level: prep >= 2 ? .35 : 0, liquid: 'rgba(55,130,65,.5)' });
      A.label(g, prep >= 2 ? 'filtered leaf extract' : 'mortar and extract', 263, 400, { align: 'center', size: 11, color: C.ink });
      A.circle(g, 263, 275, 66, '#6b7470', C.rim);
      if (prep === 0) {
        var i; for (i = 0; i < 7; i++) A.circle(g, 231 + (i * 23) % 70, 253 + (i * 17) % 42, 12, '#3e8653');
        A.line(g, [[314, 169], [276, 258]], C.wood, 15);
        A.label(g, 'leaves + sand + propanone', 263, 153, { align: 'center', size: 11, color: C.ink });
      } else if (prep === 1) {
        A.label(g, 'Filter to remove leaf debris', 263, 153, { align: 'center', size: 11, color: C.teal });
      }
      A.rect(g, 429, 128, 81, 250, '#e8e4cf', C.rim, 2);
      A.line(g, [[438, 330], [501, 330]], '#555b59', 1.3);
      A.label(g, 'pencil origin', 520, 330, { size: 11, color: C.dim });
      if (prep >= 3) {
        A.circle(g, 470, 323, 3 + spots * 1.4, '#2f6c3e');
        A.label(g, spots + ' concentrated spot' + (spots === 1 ? '' : 's'), 470, 397, { align: 'center', size: 11, color: C.ink });
      } else A.label(g, 'chromatography paper', 470, 397, { align: 'center', size: 11, color: C.ink });
    }
    function drawChromatography(g) {
      var cx = 170 + 210 * paperPos, frontNow = marked ? frontMarked : front();
      softShadow(g, 380, 414, 100, 12);
      A.tube(g, 325, 50, 110, 350, { level: .18 + solvent * .055, liquid: 'rgba(190,220,190,.20)' });
      A.rect(g, 321, 40, 118, 17, '#4a555e', C.rim, 5);
      A.label(g, 'covered tube', 380, 28, { align: 'center', size: 11, color: C.ink });
      A.label(g, 'solvent below origin', 457, 363, { size: 11, color: solvent >= 3 ? C.bad : C.teal });
      var paperX = cx - 38, paperY = 66;
      g.fillStyle = '#e9e5d1'; g.fillRect(paperX, paperY, 76, 306);
      A.rect(g, paperX, paperY, 76, 306, null, 'rgba(255,255,255,.35)', 1);
      A.line(g, [[paperX + 5, originY()], [paperX + 71, originY()]], '#5a5d58', 1.2);
      A.circle(g, cx, originY() - 7, 5, '#2f6c3e');
      if (solvent >= 3 && immersed) {
        A.label(g, 'Pigment washed into solvent', cx, 418, { align: 'center', size: 11, color: C.bad });
      } else if (immersed) {
        Object.keys(PIGMENTS).forEach(function (key) {
          var p = PIGMENTS[key], y = distanceY(frontNow * p.rf);
          if (y < originY() - 2) {
            g.fillStyle = p.colour; g.fillRect(paperX + 9, y - 5, 58, 10);
            A.line(g, [[paperX + 10, y - 4], [paperX + 62, y - 4]], 'rgba(255,255,255,.32)', 1);
          }
        });
        A.line(g, [[paperX + 3, distanceY(frontNow)], [paperX + 73, distanceY(frontNow)]], C.teal, 1.4);
      }
      A.label(g, 'paper · drag', cx, 48, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.dim });
      A.label(g, 'origin', paperX - 13, originY(), { align: 'right', size: 10, color: C.dim });
      if (marked) {
        var my = distanceY(distance);
        A.line(g, [[paperX - 14, my], [paperX + 85, my]], C.gold, 2);
        A.arrow(g, paperX + 86, my, paperX + 100, my, C.gold, 1.2);
        A.label(g, 'measuring marker', 564, 46, { align: 'center', size: 11, color: C.gold });
        A.zoom(g, 508, 76, { value: distance, minor: 1, major: 10, divs: 12, unit: 'mm', title: 'Distance', w: 106, h: 152, color: C.gold });
      }
      A.label(g, 'Solvent front: ' + frontNow.toFixed(0) + ' mm', 380, 441, { align: 'center', size: 11, color: C.teal });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); if (prep < 4) drawPreparation(g); else drawChromatography(g); });
    cSolvent = b.control({ id: 'solvent-level', label: 'Solvent level', type: 'range', min: .5, max: 4, step: .5, value: 1.5, unit: 'cm', dp: 1, onChange: function (v) { solvent = v; resetChromatogram(); } });
    cPaper = b.control({ id: 'paper-immersed', label: 'Paper in covered tube', type: 'toggle', value: false, onChange: function (v) { setPaper(v, true); } });
    cBand = b.control({ id: 'pigment-band', label: 'Band to measure or identify', type: 'select', value: 'front', options: [['front', 'Solvent front'], ['carotene', 'Carotene'], ['xanthophyll', 'Xanthophylls'], ['chla', 'Chlorophyll a'], ['chlb', 'Chlorophyll b']], onChange: function (v) { selected = v; setDistance(0); } });
    cDistance = b.control({ id: 'band-distance', label: 'Distance from pencil origin', type: 'range', min: 0, max: 150, step: 1, value: 0, unit: 'mm', dp: 0, onChange: setDistance });
    clock = b.timer({ label: 'Chromatography clock', speed: 20, max: 600, onTick: function (t) { elapsed = t; updateOut(); }, onEnd: function () { b.animate(false); b.note('The solvent front is near the top. Mark it now.', 'gold'); } });
    frontOut = b.readout('Solvent front'); timeOut = b.readout('Running time'); distanceOut = b.readout('Measured distance');
    b.action('Grind with sand + propanone', function () { if (prep !== 0) return; prep = 1; b.note('Extract prepared. Filter it to remove leaf debris.', 'ok'); }, { id: 'grind' });
    b.action('Filter extract', function () { if (prep !== 1) { b.note('Grind the leaves first.', 'bad'); return; } prep = 2; b.note('Extract filtered. Draw a pencil origin line.', 'ok'); }, { id: 'filter' });
    b.action('Draw pencil origin', function () { if (prep !== 2) { b.note('Filter the extract first.', 'bad'); return; } prep = 3; b.note('Origin drawn. Apply three small spots, drying between each.', 'ok'); }, { id: 'origin' });
    b.action('Apply and dry one spot', function () {
      if (prep !== 3) { b.note('Draw the pencil origin first.', 'bad'); return; }
      spots++; if (spots >= 3) { prep = 4; b.note('Small concentrated spot ready. Set solvent below the origin and immerse the paper.', 'ok'); }
      else b.note('Spot dried. Apply another small spot to concentrate the pigment.'); updateOut();
    }, { id: 'spot' });
    b.action('Mark solvent front', function () {
      if (!immersed || solvent >= 3 || front() < 20) { b.note('Run a valid chromatogram until the solvent has travelled at least 20 mm.', 'bad'); return; }
      marked = true; frontMarked = front(); clock.pause(); b.animate(false); setDistance(frontMarked);
      b.note('Solvent front marked. Measure it first, then measure and identify each pigment band.', 'ok'); updateOut();
    }, { gold: true, id: 'mark-front' });
    recordBtn = b.action('Record this distance', function () {
      if (!marked) { b.note('Mark the solvent front before measuring bands.', 'bad'); return; }
      var expected = selected === 'front' ? frontMarked : frontMarked * PIGMENTS[selected].rf;
      if (Math.abs(distance - expected) > 3) { b.note('Align the measuring marker with the selected band before recording.', 'bad'); return; }
      var measured = Math.max(0, distance + b.noise(.22));
      var added = b.record({ run: run, band: selected === 'front' ? 'Solvent front' : PIGMENTS[selected].name, key: selected, distance: measured, front: frontMarked });
      if (added) b.note('Distance recorded. Rf is calculated from this run’s solvent front.', 'ok');
    }, { gold: true, id: 'record' });
    recordBtn.disabled = true;
    b.action('New chromatogram', function () { run++; resetChromatogram(); b.note('New paper ready with the same concentrated extract.'); }, { id: 'new-run' });

    b.onPointer(function (x, y, kind) {
      if (prep < 4) return;
      if (marked) {
        var insideMark = x >= 250 && x <= 500 && y >= 90 && y <= 380;
        if (kind === 'move') { hover = insideMark; return; }
        if (kind === 'down') { if (!insideMark) return; dragging = true; hover = true; }
        if (!dragging) return;
        setDistance((originY() - y) / 2);
        if (kind === 'up') { dragging = false; b.note('Measuring marker and distance slider are synchronised.'); }
        return;
      }
      var cx = 170 + 210 * paperPos;
      var inside = x >= cx - 58 && x <= cx + 58 && y >= 45 && y <= 385;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; motion++; }
      if (!dragging) return;
      paperPos = Math.max(0, Math.min(1, (x - 170) / 210));
      if (kind === 'up') { dragging = false; setPaper(paperPos >= .5, true); }
    });

    b.table({ columns: [
      { id: 'run', head: 'Run', dp: 0 }, { id: 'band', head: 'Band', text: true },
      { id: 'distance', head: 'Band distance / mm', dp: 0, read: { tol: 1, hint: 'Read from the pencil origin to the centre of the band, to the nearest 1 mm.' } },
      { id: 'front', head: 'Solvent front / mm', dp: 0 },
      { id: 'rf', head: 'Rf', dp: 3, calc: function (r) { return r.front > 0 ? r.distance / r.front : NaN; } }
    ], title: 'Chromatography measurements', empty: 'No distances yet. Run the chromatogram, mark the solvent front and measure every band yourself.', max: 20 });

    b.conclusion(function (rows) {
      var mine = rows.filter(function (r) { return r.run === run; });
      if (mine.length < 5) return '<span class="muted">For this run, record the solvent front and all four pigment bands. Their Rf values and identifications appear here.</span>';
      var html = 'Rf = band distance ÷ solvent front. Exact values vary with the solvent and paper.<br>';
      Object.keys(PIGMENTS).forEach(function (key) {
        var matches = mine.filter(function (r) { return r.key === key; });
        if (!matches.length) { html += '<br>' + PIGMENTS[key].name + ': not measured.'; return; }
        var r = matches[matches.length - 1], expected = PIGMENTS[key].rf;
        html += '<br><b>' + PIGMENTS[key].name + '</b>: Rf = ' + r.distance.toFixed(0) + ' ÷ ' + r.front.toFixed(0) + ' = <b>' + r.rf.toFixed(3) + '</b>; expected about ' + expected.toFixed(3) + ' (' + Math.abs((r.rf - expected) / expected * 100).toFixed(1) + '% difference).';
      });
      return html;
    });

    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'rf', q: 'Rf value for the first row of your table', unit: '', dp: 2, tol: 0.04, abs: 0.01, need: 'Record a band first.', answer: function (rows) { var r = rows[0]; return r && r.front > 0 ? r.distance / r.front : null; }, how: 'Rf = distance moved by the pigment ÷ distance moved by the solvent front, both measured from the origin line.' },
      { id: 'unc', q: 'Percentage uncertainty in the distance moved by that band, taking the ruler as ±1 mm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a band first.', answer: function (rows) { var r = rows[0]; return r && r.distance > 0 ? 1 / r.distance * 100 : null; }, how: 'Percentage uncertainty = (1 ÷ distance) × 100. It is largest for bands that have moved least.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The bands are spread out, so the centre of each is hard to judge.', ok: 1, why: 'The distance measured is uncertain.' },
        { t: 'The solvent front keeps moving and evaporates after the paper is removed.', ok: 1, why: 'It must be marked straight away.' },
        { t: 'Too much or too little pigment was loaded.', ok: 1, why: 'Bands smear together or are too faint to see.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Pencil was used for the origin line.', ok: 0, why: 'Pencil is used because it does not dissolve in the solvent.' },
        { t: 'The pigments are different colours.', ok: 0, why: 'That is what lets them be told apart.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Mark the solvent front in pencil as soon as the paper is taken out.', ok: 1, why: 'Its position cannot then be lost.' },
        { t: 'Build up a small, concentrated spot, letting it dry between applications.', ok: 1, why: 'The bands are narrow and well separated.' },
        { t: 'Repeat the run and take the mean Rf for each pigment.', ok: 1, why: 'Random error in measuring is averaged out.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Draw the origin line in ink.', ok: 0, why: 'Ink would dissolve and run up the paper.' },
        { t: 'Let the solvent reach the very top of the paper.', ok: 0, why: 'The solvent front could then not be measured.' }
      ] }
    ] });
    b.questions([
      { q: 'Why is the origin line drawn in pencil rather than ink?', a: 'Graphite pencil marks do not dissolve and chromatograph with the sample. Ink contains pigments that would move and produce interfering bands.', marks: 2 },
      { q: 'Why must the solvent level be below the origin spot?', a: 'If solvent covers the spot, the extract dissolves directly into the reservoir instead of being carried up the paper, so separate bands do not form correctly.', marks: 2 },
      { q: 'Why is the chromatography tube kept covered?', a: 'The cover reduces solvent evaporation and maintains a vapour-saturated atmosphere, giving more consistent movement and Rf values. It also reduces inhalation of solvent vapour.', marks: 2 },
      { q: 'Why are several small spots applied and dried at the same origin?', a: 'This concentrates the pigment without making the spot large. A small concentrated spot gives narrow, distinct bands and less overlap.', marks: 2 }
    ]);

    b.onReset(function () {
      motion++; prep = 0; spots = 0; solvent = 1.5; immersed = false; paperPos = 0; elapsed = 0; marked = false; frontMarked = 0;
      selected = 'front'; distance = 0; run = 1; dragging = false; hover = false;
      cSolvent.set(1.5); cPaper.set(false); cBand.set('front'); cDistance.set(0); clock.reset(); b.animate(false); b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
