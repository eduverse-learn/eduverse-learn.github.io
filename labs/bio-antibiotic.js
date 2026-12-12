/* EduVerse lab: antibiotics and zones of inhibition (A Level). The student spreads bacteria on an agar plate, adds
   discs soaked in different amounts of an antibiotic, incubates the plate and measures the clear zones. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-antibiotic',
  title: 'Antibiotics and zones of inhibition',
  papers: { a: 'Paper 3: Advanced Practical Skills · Paper 5: Planning, Analysis and Evaluation' },
  aim: 'Investigate how the amount of an antibiotic on a paper disc affects the growth of bacteria, by measuring zones of inhibition.',
  theory: { a: 'An antibiotic diffuses out of the disc into the agar, so its concentration falls with distance. Bacteria cannot grow where the concentration is above the minimum inhibitory concentration, which leaves a clear zone of inhibition round the disc. A larger zone means the bacteria are more sensitive, or more antibiotic was used. The diameter of the zone rises in a straight line with the logarithm of the amount of antibiotic. A disc soaked in sterile water is the control.' },
  apparatus: ['sterile nutrient agar plate', 'broth culture of a safe bacterium, for example Bacillus subtilis', 'sterile spreader and pipette', 'paper discs with 0, 1, 2.5, 5 and 10 µg of antibiotic', 'sterile forceps', 'Bunsen burner, disinfectant and adhesive tape', 'incubator at 25 °C', 'ruler with a millimetre scale'],
  method: ['Wipe the bench with disinfectant and work close to a Bunsen flame.', 'Spread the bacteria evenly over the agar with a sterile spreader to make a lawn.', 'With sterile forceps, place the five discs on the agar, well apart.', 'Tape the lid at two points, turn the plate upside down and incubate at 25 °C for 24 hours.', 'Without opening the plate, measure the diameter of each clear zone twice, at right angles, and take the mean.', 'Plot the mean diameter against lg(mass of antibiotic).'],
  safety: ['Use aseptic technique throughout, and never open the plate after incubation.', 'Incubate at 25 °C, not 37 °C, so that human pathogens are less likely to grow.', 'Tape the lid at two points only, so that oxygen can still enter.', 'Wash your hands and disinfect the bench afterwards. Used plates are autoclaved before disposal.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art, AB = { pen: { n: 'Penicillin', k: 1 }, str: { n: 'Streptomycin', k: 0.8 }, tet: { n: 'Tetracycline', k: 1.25 } }, CONC = [0, 1, 2.5, 5, 10];
    var ab = 'pen', phase = 'empty', grow = 0, sel = -1, gen = 0, jit = CONC.map(function () { return b.noise(0.3); }), CX = 210, CY = 205, PX = 3.2;
    var cA = b.control({ id: 'ab', label: 'Antibiotic on the discs', type: 'select', value: 'pen', options: [['pen', 'Penicillin'], ['str', 'Streptomycin'], ['tet', 'Tetracycline']], onChange: function (v) { if (phase !== 'empty') { cA.set(ab); return; } ab = v; } });
    function pos(i) { var a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [CX + 82 * Math.cos(a), CY + 82 * Math.sin(a)]; }
    function zone(i) { return CONC[i] ? 6 + AB[ab].k * (7 + 8 * Math.log(CONC[i]) / Math.LN10) + jit[i] : 0; }
    b.stageSize(640, 410); b.scene({ bench: false });
    b.draw(function (g) {
      var i, q, z;
      A.shadow(g, CX + 8, CY + 150, 150, 14, .4);
      A.circle(g, CX, CY, 152, 'rgba(200,228,255,.08)', C.glass); A.circle(g, CX, CY, 144, phase === 'empty' ? '#d9c98f' : '#cdbb7e', 'rgba(255,255,255,.25)');
      if (phase !== 'empty') { g.save(); g.beginPath(); g.arc(CX, CY, 143, 0, 6.2832); g.clip(); g.fillStyle = 'rgba(245,240,215,' + (0.25 + 0.5 * (phase === 'grown' ? 1 : grow)).toFixed(2) + ')'; g.fillRect(CX - 150, CY - 150, 300, 300);
        if (phase === 'grown' || grow > 0) for (i = 0; i < 5; i++) { z = zone(i) * (phase === 'grown' ? 1 : grow); if (z > 0) { q = pos(i); var gr = g.createRadialGradient(q[0], q[1], Math.max(0, z * PX / 2 - 3), q[0], q[1], z * PX / 2 + 2); gr.addColorStop(0, '#cdbb7e'); gr.addColorStop(1, 'rgba(205,187,126,0)'); g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], z * PX / 2 + 2, 0, 6.2832); g.fill(); } }
        g.restore(); }
      if (phase === 'discs' || phase === 'growing' || phase === 'grown') for (i = 0; i < 5; i++) { q = pos(i); A.circle(g, q[0] + 1, q[1] + 1.5, 6 * PX / 2, 'rgba(0,0,0,.25)'); A.circle(g, q[0], q[1], 6 * PX / 2, '#f6f6f2', i === sel ? C.gold : 'rgba(0,0,0,.3)'); A.label(g, CONC[i] ? String(CONC[i]) : 'C', q[0], q[1] + 1, { align: 'center', size: 9, color: '#11161b', bold: true }); }
      if (sel >= 0 && phase === 'grown') { q = pos(sel); z = zone(sel) * PX / 2; A.line(g, [[q[0] - z - 8, q[1]], [q[0] + z + 8, q[1]]], C.gold, 1.4, [4, 3]); A.line(g, [[q[0], q[1] - z - 8], [q[0], q[1] + z + 8]], C.teal, 1.4, [4, 3]); }
      A.glint(g, CX - 128, CY - 60, 6, 110);
      A.label(g, 'agar plate, 90 mm across. Numbers on the discs: micrograms of antibiotic. C = control (sterile water).', 320, 392, { align: 'center', size: 11 });
      /* side panel */
      A.rect(g, 398, 60, 224, 150, 'rgba(8,12,16,.72)', C.rim, 10); A.label(g, AB[ab].n, 510, 78, { align: 'center', size: 13, color: C.ink, bold: true });
      ['1  Spread the bacteria over the agar', '2  Place the five discs', '3  Incubate at 25 °C for 24 h', '4  Touch a disc, then measure its zone'].forEach(function (t, k) { var done = ['lawn', 'discs', 'grown', 'x'].indexOf(phase) > k - 1 || (k === 0 && phase !== 'empty') || (k === 1 && /discs|growing|grown/.test(phase)) || (k === 2 && phase === 'grown'); A.label(g, t, 410, 104 + k * 22, { size: 11, color: done ? C.ok : C.dim }); });
      if (sel >= 0 && phase === 'grown') A.label(g, 'Selected: ' + (CONC[sel] ? CONC[sel] + ' µg disc' : 'control disc'), 510, 196, { align: 'center', size: 12, color: C.gold });
      /* a millimetre ruler to show the scale */
      A.ruler(g, 414, 250, 192, { max: 60, major: 10, minor: 1 }); A.label(g, 'ruler / mm (same scale as the plate)', 510, 284, { align: 'center', size: 10.5 });
      A.label(g, phase === 'empty' ? 'A sterile agar plate. Work near the flame.' : phase === 'lawn' ? 'The bacteria are spread evenly. Now add the discs.' : phase === 'discs' ? 'Discs in place. Tape the lid and incubate.' : phase === 'growing' ? 'Incubating at 25 °C…' : 'After 24 hours: clear zones round the discs. Touch a disc to choose it.', 320, 24, { align: 'center', size: 13, color: C.ink });
    });
    function sync() { s1.disabled = phase !== 'empty'; s2.disabled = phase !== 'lawn'; s3.disabled = phase !== 'discs'; mBtn.disabled = phase !== 'grown' || sel < 0; cA.disable(phase !== 'empty'); }
    var s1 = b.action('Spread the bacteria', function () { phase = 'lawn'; sync(); }, { gold: true, id: 'spread' });
    var s2 = b.action('Place the discs', function () { phase = 'discs'; sync(); }, { id: 'discs' });
    var s3 = b.action('Incubate for 24 hours', function () { var my = ++gen; phase = 'growing'; grow = 0; sync(); b.tween(2600, function (k) { if (my === gen) grow = k; }, function () { if (my !== gen) return; phase = 'grown'; sync(); b.note('Touch a disc on the plate to choose it, then measure its zone of inhibition.', 'ok'); b.redraw(); }); }, { id: 'incubate' });
    var mBtn = b.action('Measure the zone of the chosen disc', function () { if (sel < 0 || phase !== 'grown') return; var z = zone(sel), rd = function () { return z ? Math.round((z + b.noise(0.35)) * 2) / 2 : 0; }; b.record({ ab: AB[ab].n, k: ab, conc: CONC[sel], d1: rd(), d2: rd() }); b.note(CONC[sel] ? 'Two diameters at right angles recorded for the ' + CONC[sel] + ' µg disc.' : 'The control has no clear zone: the paper and the water do not stop the bacteria growing.', 'ok'); }, { id: 'measure' });
    b.action('New plate', function () { gen++; phase = 'empty'; grow = 0; sel = -1; jit = CONC.map(function () { return b.noise(0.3); }); sync(); b.note(''); b.redraw(); }, { id: 'new' });
    b.onPointer(function (x, y, kind) {
      if (kind !== 'down') return; var i, q, hit = -1, inDish = Math.pow(x - CX, 2) + Math.pow(y - CY, 2) < 152 * 152;
      if (!inDish) return;
      if (phase === 'empty') { s1.click(); return; } if (phase === 'lawn') { s2.click(); return; } if (phase === 'discs') { s3.click(); return; }
      if (phase !== 'grown') return;
      for (i = 0; i < 5; i++) { q = pos(i); if (Math.pow(x - q[0], 2) + Math.pow(y - q[1], 2) < 34 * 34) hit = i; }
      if (hit >= 0) { if (hit === sel) mBtn.click(); else { sel = hit; sync(); b.note('Disc chosen. Touch it again, or press the button, to measure its zone.'); } }
    });
    function meanD(r) { return (r.d1 + r.d2) / 2; }
    function lg(r) { return r.conc > 0 ? Math.log(r.conc) / Math.LN10 : NaN; }
    b.table({ columns: [
      { id: 'ab', head: 'Antibiotic', text: true }, { id: 'conc', head: 'Mass on disc / µg', dp: 1 }, { id: 'lg', head: 'lg(mass / µg)', dp: 2, calc: lg },
      { id: 'd1', head: 'Diameter 1 / mm', dp: 1 }, { id: 'd2', head: 'Diameter 2 / mm', dp: 1 }, { id: 'mean', head: 'Mean diameter / mm', dp: 1, calc: meanD },
      { id: 'area', head: 'Area of zone / mm²', dp: 0, calc: function (r) { return Math.PI * Math.pow(meanD(r) / 2, 2); } }
    ], empty: 'No measurements yet. Prepare and incubate the plate, then touch each disc and measure its zone.' });
    b.graph({ title: 'Mean diameter of the zone against lg(mass of antibiotic)', x: lg, y: meanD, xLabel: 'lg(mass of antibiotic / µg)', yLabel: 'mean diameter of zone / mm', fit: 'linear', series: 'ab', zeroY: false, filter: function (r) { return r.conc > 0; } });
    function fitLast() { var rows = b.rows(), last = rows[rows.length - 1]; return last ? b.fit(lg, meanD, { filter: function (r) { return r.k === last.k && r.conc > 0; } }) : null; }
    b.conclusion(function (rows) {
      var f = fitLast(), ctl = rows.filter(function (r) { return r.conc === 0; })[0];
      if (!f) return '<span class="muted">Measure the zones for three or more discs of one antibiotic. Your line then appears here.</span>';
      return 'The mean diameter rises by <b>' + f.m.toFixed(1) + ' mm</b> for every tenfold increase in the mass of antibiotic: the points lie on a straight line against lg(mass). More antibiotic diffuses further before its concentration falls below the level that stops growth.' + (ctl ? ' The control disc gave no zone, so the paper and the water were not responsible.' : ' <span class="muted">Measure the control disc too: it shows that the paper and the water alone do not stop growth.</span>');
    }, { hide: true, when: function () { return !!fitLast(); } });
    b.work({ intro: 'Use your own table and graph. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'mean', q: 'Mean diameter of the zone for the first antibiotic disc in your table (not the control)', unit: 'mm', dp: 1, tol: 0.02, abs: 0.15, need: 'Measure a disc first.', answer: function (rows) { var r = rows.filter(function (q) { return q.conc > 0; })[0]; return r ? meanD(r) : null; }, how: 'Mean = (diameter 1 + diameter 2) ÷ 2.' },
      { id: 'area', q: 'Area of that zone of inhibition', unit: 'mm²', dp: 0, tol: 0.04, need: 'Measure a disc first.', answer: function (rows) { var r = rows.filter(function (q) { return q.conc > 0; })[0]; return r ? Math.PI * Math.pow(meanD(r) / 2, 2) : null; }, how: 'Area = πr², where r is half the mean diameter.' },
      { id: 'grad', q: 'Gradient of your line of mean diameter against lg(mass), for the antibiotic you measured last', unit: 'mm', dp: 1, tol: 0.08, abs: 0.4, need: 'Measure three or more discs of one antibiotic first.', answer: function () { var f = fitLast(); return f ? f.m : null; }, how: 'Gradient = change in diameter ÷ change in lg(mass), from two points far apart on the line.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The edge of a zone is not sharp, so its diameter is hard to judge.', ok: 1, why: 'Growth thins out gradually at the edge.' },
        { t: 'The zones are not perfect circles.', ok: 1, why: 'One diameter would not represent the zone.' },
        { t: 'The lawn of bacteria may not be even, and the agar may vary in depth.', ok: 1, why: 'Both change how far the antibiotic spreads and how well the bacteria grow.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which measurement was affected and how.' },
        { t: 'A control disc was used.', ok: 0, why: 'The control is essential, not a limitation.' },
        { t: 'The plate was incubated upside down.', ok: 0, why: 'That is correct practice: it stops condensation dripping on the agar.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Measure each zone twice at right angles and take the mean.', ok: 1, why: 'It allows for zones that are not circular.' },
        { t: 'Repeat with several plates and calculate the mean for each mass.', ok: 1, why: 'Variation between plates is averaged out.' },
        { t: 'Use the same volume of agar in each plate and spread a measured volume of culture.', ok: 1, why: 'Depth of agar and density of bacteria are then controlled.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Open the plate to measure the zones more easily.', ok: 0, why: 'An incubated plate must never be opened.' },
        { t: 'Incubate at 37 °C to speed up growth.', ok: 0, why: 'Human pathogens grow best at 37 °C, so school plates are incubated at 25 °C.' }
      ] }
    ] });
    b.questions([
      { q: 'Explain why a clear zone forms around an antibiotic disc.', a: 'The antibiotic diffuses from the disc into the agar, forming a concentration gradient. Near the disc the concentration is high enough to kill the bacteria or stop them dividing, so no colonies grow and the agar stays clear. Further out the concentration is too low and the bacteria grow normally.', marks: 3 },
      { q: 'State three aseptic techniques used when setting up the plate, and the reason for each.', a: 'Any three of: wipe the bench with disinfectant, to kill microorganisms on the surface; work near a Bunsen flame, so that the rising air carries airborne microorganisms away; flame the neck of the culture bottle and use sterile equipment, so that no other organisms are added; lift the lid of the plate only a little and for a short time, to stop microorganisms falling in.', marks: 3 },
      { q: 'One antibiotic gives no zone at all with a certain bacterium. Suggest why.', a: 'The bacterium is resistant to that antibiotic. For example, it may make an enzyme that breaks the antibiotic down, or the antibiotic may have no target in that kind of cell.', marks: 2 }
    ]);
    b.onReset(function () { gen++; phase = 'empty'; grow = 0; sel = -1; ab = 'pen'; cA.set('pen'); sync(); b.note(''); });
    sync();
  }
});
})();
