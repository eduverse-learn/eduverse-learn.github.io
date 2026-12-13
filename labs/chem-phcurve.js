(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-phcurve',
  title: 'pH titration curves',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Measure pH during four acid–base titrations, determine the equivalence points and choose suitable indicators.',
  theory: 'At equivalence, moles of monoprotic acid and monobasic base are equal. For a weak acid, pH = pKa at half-neutralisation. The pH is calculated from acid and base equilibria with Kw = 1.00 × 10⁻¹⁴ at 298 K.',
  apparatus: ['25.0 cm³ of 0.100 mol dm⁻³ acid', '0.100 mol dm⁻³ titrant in a 50 cm³ burette', 'pH meter and probe', 'beaker and magnetic stirrer', 'methyl orange, bromothymol blue and phenolphthalein indicators'],
  method: [
    'Choose an acid–base pair and an indicator. Start with 25.0 cm³ of acid and no added titrant.',
    'Use the 5, 1 and 0.1 cm³ buttons, the volume slider or drag the burette control to add titrant.',
    'Use small portions near the expected equivalence point. Read the burette and pH meter, then record each row yourself.',
    'Continue beyond 25.0 cm³ to show the excess-titrant region. Repeat for the other acid–base pairs.',
    'Plot pH against titrant volume. Estimate the equivalence volume from the steepest part of each curve.',
    'For ethanoic acid, read the pH at half-neutralisation and hence find pKa. Select an indicator whose range lies on the steep section.'
  ],
  safety: ['Wear eye protection and avoid skin contact with acids and alkalis.', 'Rinse any spills immediately and tell the teacher.', 'Handle the pH probe carefully and rinse it between titrations.', 'Read the burette meniscus at eye level and do not overshoot the desired volume.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var KW = 1e-14, KA = 1.74e-5, KB = 1.78e-5;
    var pair = 'sa-sb', indicator = 'bromothymol', volume = 0, shownVolume = 0, shownPH = 7, hold = false;
    var dragging = false, hover = false, cPair, cIndicator, cVolume, phOut, volumeOut, regionOut;
    var PAIRS = {
      'sa-sb': { name: 'HCl + NaOH', acid: 'strong', base: 'strong' },
      'wa-sb': { name: 'Ethanoic acid + NaOH', acid: 'weak', base: 'strong' },
      'sa-wb': { name: 'HCl + ammonia', acid: 'strong', base: 'weak' },
      'wa-wb': { name: 'Ethanoic acid + ammonia', acid: 'weak', base: 'weak' }
    };

    function pHAt(v, key) {
      var cfg = PAIRS[key || pair], vt = (25 + v) / 1000;
      var acidTotal = 0.0025 / vt, baseTotal = 0.0001 * v / vt;
      var strongAnion = cfg.acid === 'strong' ? acidTotal : 0;
      var strongCation = cfg.base === 'strong' ? baseTotal : 0;
      function charge(h) {
        var anion = cfg.acid === 'weak' ? acidTotal * KA / (KA + h) : 0;
        var cation = cfg.base === 'weak' ? baseTotal * h / (h + KW / KB) : 0;
        return h + strongCation + cation - KW / h - strongAnion - anion;
      }
      var lo = 1e-14, hi = 1, i, mid;
      for (i = 0; i < 70; i++) {
        mid = Math.sqrt(lo * hi);
        if (charge(mid) > 0) hi = mid; else lo = mid;
      }
      return -Math.log10(Math.sqrt(lo * hi));
    }
    function currentPH() { return pHAt(volume); }
    function visiblePH() { return hold ? shownPH : currentPH(); }
    function visibleVolume() { return hold ? shownVolume : volume; }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function indicatorColour(ph) {
      if (indicator === 'methyl') return ph < 3.1 ? '#e95656' : ph > 4.4 ? '#e6c64f' : '#ef8d45';
      if (indicator === 'phenolphthalein') return ph < 8.3 ? 'rgba(180,220,245,.10)' : ph > 10 ? '#ed6aaa' : '#efb4ce';
      return ph < 6 ? '#e5cf4c' : ph > 7.6 ? '#468ed8' : '#55ac82';
    }
    function indicatorName() { return indicator === 'methyl' ? 'Methyl orange' : indicator === 'phenolphthalein' ? 'Phenolphthalein' : 'Bromothymol blue'; }
    function region() {
      if (volume < 24.8) return volume < 12.5 ? 'Before half-neutralisation' : 'Before equivalence';
      if (volume <= 25.2) return 'Equivalence region';
      return 'Excess titrant';
    }
    function updateOut() {
      if (!phOut) return;
      phOut.set(visiblePH().toFixed(2));
      volumeOut.set(visibleVolume().toFixed(1) + ' cm³');
      regionOut.set(region());
    }
    function setVolume(v) {
      volume = clamp(Math.round(v * 10) / 10, 0, 50);
      hold = false; cVolume.set(volume); updateOut();
    }
    function softShadow(g, cx, cy, rx, ry) {
      var s = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = s;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var gr = g.createLinearGradient(0, 370, 0, 470);
      gr.addColorStop(0, '#29333c'); gr.addColorStop(1, '#10161b');
      g.fillStyle = gr; g.beginPath(); g.moveTo(25, 390); g.lineTo(615, 390);
      g.lineTo(640, 420); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 420); g.closePath(); g.fill();
      A.line(g, [[25, 390], [615, 390]], 'rgba(255,255,255,.16)', 1.2);
      var i; for (i = 0; i < 7; i++) A.line(g, [[65 + i * 82, 392], [-30 + i * 112, 470]], 'rgba(255,255,255,.025)', 1);
    }
    function drawBurette(g) {
      A.stand(g, 205, 26, 356, 75, 100);
      A.burette(g, 300, 45, 272, { reading: volume, liquid: 'rgba(190,220,245,.24)', open: dragging });
      A.label(g, '0.100 mol dm⁻³ titrant', 307, 27, { align: 'center', size: 11, color: C.ink });
      var y = 220 + 100 * volume / 50;
      A.line(g, [[314, 301], [356, 301]], C.metal, 4);
      A.rect(g, 350, 204, 20, 132, 'rgba(255,255,255,.035)', hover || dragging ? C.gold : C.rim, 7);
      A.circle(g, 360, y, dragging ? 12 : 10, C.metal, hover || dragging ? C.gold : C.rim);
      A.label(g, 'drag to add', 389, 252, { size: 11, color: hover || dragging ? C.gold : C.dim });
      A.zoom(g, 485, 75, { value: visibleVolume(), minor: 0.05, major: 0.5, unit: 'cm³', title: 'Burette scale', w: 105, h: 174, invert: true, meniscus: true, color: C.teal });
      if (dragging) A.drop(g, 307, 326, C.water);
    }
    function drawBeaker(g) {
      var col = indicatorColour(visiblePH());
      softShadow(g, 310, 426, 110, 12);
      A.beaker(g, 225, 326, 170, 96, { level: 0.62 + volume / 180, liquid: col });
      var y = 326 + 96 - 90 * Math.min(1, 0.62 + volume / 180);
      g.save(); g.globalAlpha = .65; g.fillStyle = col; g.beginPath(); g.ellipse(310, y, 81, 4.5, 0, 0, Math.PI * 2); g.fill(); g.restore();
      A.line(g, [[234, 335], [234, 407]], 'rgba(255,255,255,.32)', 2);
      A.rect(g, 336, 250, 9, 135, '#d7e2e7', C.rim, 4);
      A.rect(g, 333, 369, 15, 25, '#303b43', C.rim, 4);
      A.line(g, [[340, 250], [340, 226], [151, 226], [151, 91]], C.dim, 1.5);
      A.label(g, 'pH probe', 357, 274, { size: 11, color: C.dim });
      A.label(g, indicatorName(), 310, 442, { align: 'center', size: 11, color: C.ink });
      A.meter(g, 28, 35, { label: 'pH METER', value: visiblePH().toFixed(2), unit: 'pH', w: 150 });
      A.label(g, PAIRS[pair].name, 106, 100, { align: 'center', size: 11, color: C.teal });
      A.label(g, '25.0 cm³ acid initially', 106, 121, { align: 'center', size: 11, color: C.dim });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); drawBurette(g); drawBeaker(g); });

    cPair = b.control({ id: 'titration-pair', label: 'Acid–base pair', type: 'select', value: pair, options: [['sa-sb', 'HCl + NaOH'], ['wa-sb', 'Ethanoic acid + NaOH'], ['sa-wb', 'HCl + ammonia'], ['wa-wb', 'Ethanoic acid + ammonia']], onChange: function (v) { pair = v; setVolume(0); b.note('New titration selected. The burette is reset; previous rows remain in the table.'); } });
    cIndicator = b.control({ id: 'indicator', label: 'Indicator', type: 'select', value: indicator, options: [['methyl', 'Methyl orange (3.1–4.4)'], ['bromothymol', 'Bromothymol blue (6.0–7.6)'], ['phenolphthalein', 'Phenolphthalein (8.3–10.0)']], onChange: function (v) { indicator = v; updateOut(); } });
    cVolume = b.control({ id: 'titrant-volume', label: 'Titrant added', type: 'range', min: 0, max: 50, step: 0.1, value: 0, unit: 'cm³', dp: 1, onChange: setVolume });
    phOut = b.readout('pH meter'); volumeOut = b.readout('Volume delivered'); regionOut = b.readout('Titration region');

    function addPortion(v) {
      if (volume + v > 50.001) { b.note('The burette cannot deliver more than 50.0 cm³ in this run.', 'bad'); return; }
      setVolume(volume + v); b.note(v.toFixed(1) + ' cm³ portion added. Record the pH when the reading is steady.');
    }
    b.action('Add 5 cm³', function () { addPortion(5); }, { id: 'add-5' });
    b.action('Add 1 cm³', function () { addPortion(1); }, { id: 'add-1' });
    b.action('Add 0.1 cm³', function () { addPortion(0.1); }, { id: 'add-point-1' });
    b.action('Record pH and volume', function () {
      shownVolume = Math.max(0, volume + b.noise(0.012));
      shownPH = currentPH() + b.noise(0.012);
      hold = true; updateOut();
      var added = b.record({ titration: PAIRS[pair].name, pair: pair, volume: shownVolume, pH: shownPH, indicator: indicatorName() });
      if (added) b.note('pH and burette reading recorded. Add the next portion when ready.', 'ok');
    }, { gold: true, id: 'record' });
    b.action('Reset burette', function () { setVolume(0); b.note('Burette reset for another run with the same acid–base pair.'); }, { id: 'reset-burette' });

    b.onPointer(function (x, y, kind) {
      var cy = 220 + 100 * volume / 50;
      var inside = x >= 335 && x <= 405 && y >= cy - 28 && y <= cy + 28;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; }
      if (!dragging) return;
      setVolume((y - 220));
      if (kind === 'up') { dragging = false; b.note('Burette control and volume slider are synchronised.', 'ok'); }
    });

    b.table({ columns: [
      { id: 'titration', head: 'Titration', text: true },
      { id: 'volume', head: 'Titrant volume / cm³', dp: 1, read: { tol: 0.05, hint: 'Read the burette to the nearest 0.05 cm³; its numbers increase downwards.' } },
      { id: 'pH', head: 'pH', dp: 2 },
      { id: 'indicator', head: 'Indicator', text: true }
    ], title: 'Titration readings', empty: 'No readings yet. Add titrant in portions and record the pH and burette volume yourself.', max: 60 });

    b.graph({ title: 'pH against titrant volume', x: 'volume', y: 'pH', xLabel: 'titrant volume / cm³', yLabel: 'pH', fit: 'smooth', series: 'titration', zeroX: true, zeroY: false });

    b.conclusion(function (rows) {
      var selected = rows.filter(function (r) { return r.pair === pair; }).slice().sort(function (a, z) { return a.volume - z.volume; });
      if (selected.length < 4) return '<span class="muted">Record at least four rows for the selected titration, including volumes on both sides of equivalence.</span>';
      var best = null, i;
      for (i = 0; i < selected.length - 1; i++) {
        var a = selected[i], z = selected[i + 1], dv = z.volume - a.volume;
        if (dv <= 0) continue;
        var slope = Math.abs(z.pH - a.pH) / dv;
        if (!best || slope > best.slope) best = { slope: slope, volume: (a.volume + z.volume) / 2 };
      }
      if (!best || selected[0].volume > 24 || selected[selected.length - 1].volume < 26) return '<span class="muted">Include readings below 24 cm³ and above 26 cm³ so that the equivalence region is bracketed.</span>';
      var eqError = (best.volume - 25) / 25 * 100;
      var html = 'The steepest recorded interval gives an equivalence volume of approximately <b>' + best.volume.toFixed(1) + ' cm³</b>; the accepted value is 25.0 cm³ (' + Math.abs(eqError).toFixed(1) + '% difference).';
      if (pair === 'wa-sb' || pair === 'wa-wb') {
        var half = best.volume / 2, nearest = selected[0];
        selected.forEach(function (r) { if (Math.abs(r.volume - half) < Math.abs(nearest.volume - half)) nearest = r; });
        var pka = nearest.pH, accepted = -Math.log10(KA);
        html += '<br>Your row nearest half-neutralisation (' + nearest.volume.toFixed(1) + ' cm³) has pH = ' + nearest.pH.toFixed(2) + ', so pKa ≈ <b>' + pka.toFixed(2) + '</b> and Ka ≈ ' + Math.pow(10, -pka).toExponential(2) + ' mol dm⁻³.';
        html += ' Accepted pKa = ' + accepted.toFixed(2) + '.';
      }
      if (pair === 'sa-sb') html += '<br>All three listed indicators change within the large strong-acid–strong-base pH jump; bromothymol blue changes closest to pH 7.';
      else if (pair === 'wa-sb') html += '<br><b>Phenolphthalein</b> is the best listed choice: its 8.3–10.0 range lies on the steep alkaline section of this weak-acid–strong-base curve.';
      else if (pair === 'sa-wb') html += '<br><b>Methyl orange</b> is the best listed choice: its 3.1–4.4 range lies on the steep acidic section of this strong-acid–weak-base curve.';
      else html += '<br><b>No listed indicator is reliable</b> for a weak-acid–weak-base titration because there is no sufficiently sharp pH jump at equivalence; use a pH meter.';
      if (best.slope < 0.8 && pair !== 'wa-wb') html += '<br>Use 0.1 cm³ portions around 25 cm³ to locate the steep section more precisely.';
      return html;
    });

    /* the steepest interval of the selected curve, as the conclusion uses */
    function equiv(rows) {
      var sel = rows.filter(function (r) { return r.pair === pair; }).slice().sort(function (p, q) { return p.volume - q.volume; }), best = null, i;
      if (sel.length < 4 || sel[0].volume > 24 || sel[sel.length - 1].volume < 26) return null;
      for (i = 0; i < sel.length - 1; i++) { var dv = sel[i + 1].volume - sel[i].volume; if (dv <= 0) continue; var sl = Math.abs(sel[i + 1].pH - sel[i].pH) / dv; if (!best || sl > best.sl) best = { sl: sl, v: (sel[i].volume + sel[i + 1].volume) / 2 }; }
      return best ? best.v : null;
    }
    b.work({ intro: 'Use your pH curve for the titration selected on the bench. Work it out from your graph first, as you would in the exam.', items: [
      { id: 'eq', q: 'Volume of titrant at the equivalence point (the middle of the steepest part of your curve)', unit: 'cm³', dp: 1, tol: 0.03, abs: 0.6, need: 'Record at least four rows, with volumes below 24 cm³ and above 26 cm³.', answer: function (rows) { return equiv(rows); }, how: 'Find the nearly vertical part of the curve and read the volume half-way up it.' },
      { id: 'moles', q: 'Amount of titrant added at that point (the titrant is 0.100 mol dm⁻³)', unit: '× 10⁻³ mol', dp: 2, tol: 0.03, abs: 0.06, need: 'Record at least four rows, with volumes below 24 cm³ and above 26 cm³.', answer: function (rows) { var v = equiv(rows); return v == null ? null : v * 0.1; }, how: 'n = c × V = 0.100 × (volume in cm³ ÷ 1000). Give it in units of 10⁻³ mol.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'Adding the titrant in large portions misses the steep part of the curve.', ok: 1, why: 'The equivalence point cannot then be located precisely.' },
        { t: 'The pH meter must be calibrated, and its reading drifts.', ok: 1, why: 'Every pH value could be slightly off.' },
        { t: 'The solution may not be fully mixed when the pH is read.', ok: 1, why: 'The probe then reads the pH of only part of the solution.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The pH changes sharply near equivalence.', ok: 0, why: 'That is the feature being investigated.' },
        { t: 'A burette was used.', ok: 0, why: 'A burette is the right instrument for adding the titrant.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Add much smaller portions near the equivalence point.', ok: 1, why: 'The steep part of the curve is then well defined.' },
        { t: 'Calibrate the pH meter with buffer solutions before use.', ok: 1, why: 'The readings are then accurate.' },
        { t: 'Stir after each addition and wait for a steady reading.', ok: 1, why: 'The reading is for the whole solution.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use an indicator in the flask as well.', ok: 0, why: 'It is not needed with a pH meter and would use up some titrant.' },
        { t: 'Take readings only up to pH 7.', ok: 0, why: 'The whole curve is needed, including the part after equivalence.' }
      ] }
    ] });
    b.questions([
      { q: 'Why is pH equal to pKa at half-neutralisation of ethanoic acid by sodium hydroxide?', a: 'Half the acid has been converted into ethanoate ions, so [HA] = [A−]. From Ka = [H+][A−]/[HA], the ratio cancels and [H+] = Ka; therefore pH = pKa.', marks: 3 },
      { q: 'Why must the acid and titrant have the same concentration for the equivalence volume to be 25.0 cm³ here?', a: 'Both react in a 1:1 mole ratio. Equal amounts then require equal volumes: 25.0 cm³ of 0.100 mol dm⁻³ titrant contains the same amount as the acid sample.', marks: 2 },
      { q: 'Why is phenolphthalein suitable for ethanoic acid titrated with sodium hydroxide?', a: 'The equivalence point is alkaline because ethanoate ions hydrolyse. Phenolphthalein changes colour on the steep alkaline section of the curve rather than before equivalence.', marks: 2 },
      { q: 'Why is an indicator unreliable for ethanoic acid titrated with ammonia?', a: 'Both species are weak and the pH changes gradually around equivalence. There is no sharp vertical section to make the indicator’s colour change coincide closely with equivalence.', marks: 2 }
    ]);

    b.onReset(function () {
      pair = 'sa-sb'; indicator = 'bromothymol'; volume = 0; shownVolume = 0; shownPH = 7; hold = false;
      dragging = false; hover = false; cPair.set(pair); cIndicator.set(indicator); cVolume.set(0); b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
