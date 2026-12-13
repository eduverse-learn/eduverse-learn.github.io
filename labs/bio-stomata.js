(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'bio-stomata',
  title: 'Counting stomata',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Prepare a leaf-surface impression, count stomata and epidermal cells in repeated fields of view, and calculate stomatal density and stomatal index.',
  theory: 'Stomatal density = mean stomata per field ÷ field area, with area = πr². Stomatal index = 100S/(S + E), where S is the number of stomata and E the number of epidermal cells in the same field.',
  apparatus: ['dicot, grass or water-lily leaf', 'clear nail varnish, clear tape, slide and coverslip', 'forceps and mounted needle', 'light microscope and stage micrometer', 'field-of-view calibration scale'],
  method: [
    'Choose the leaf, surface and magnification. Paint clear nail varnish on the chosen surface and allow it to dry.',
    'Peel the dry film with clear tape, then mount it on a slide under a coverslip.',
    'Calibrate the field radius using the magnified scale. Radius = 80 ÷ magnification in this simulation.',
    'Count both stomata and epidermal cells, type your counts and record the field. The lab checks the counts.',
    'Move the slide by dragging it or use the field slider. Count at least five different fields of view.',
    'Calculate the field area, mean stomatal density and stomatal index. Repeat for another surface or leaf.'
  ],
  safety: ['Handle slides and coverslips carefully because broken glass can cut.', 'Use forceps for leaf peels and avoid contact between nail varnish and skin.', 'Do not look directly at the microscope illuminator.', 'Count whole stomata consistently at the field boundary and use several fields to reduce sampling error.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var LEAVES = {
      dicot: { name: 'Dicot', upper: 20, lower: 160 },
      grass: { name: 'Grass', upper: 80, lower: 80 },
      lily: { name: 'Water lily', upper: 100, lower: 0 }
    };
    var leaf = 'dicot', surface = 'lower', magnification = 400, field = 1, prep = 0;
    var dragging = false, hover = false, cLeaf, cSurface, cMag, cField, fieldOut, areaOut, prepOut, recordBtn, sInput, eInput;

    function radius() { return 80 / magnification; }
    function area() { return Math.PI * radius() * radius(); }
    function density() { return LEAVES[leaf][surface]; }
    function hash(text) { var h = 2166136261, i; for (i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = (h * 16777619) >>> 0; } return h; }
    function rng(seed) { var a = seed >>> 0; return function () { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
    function fieldData() {
      var random = rng(hash(leaf + ':' + surface + ':' + magnification + ':' + field));
      var expectedS = density() * area(), expectedE = 450 * area();
      var s = Math.max(0, Math.round(expectedS + (random() - .5) * Math.sqrt(expectedS + 1) * .7));
      var e = Math.max(1, Math.round(expectedE + (random() - .5) * Math.sqrt(expectedE + 1) * .25));
      var cells = [], stomata = [], i, angle, rr, size;
      for (i = 0; i < e; i++) {
        angle = i * 2.399963 + random() * .18; rr = Math.sqrt((i + .5) / e) * 151;
        size = Math.max(6, 19 - e / 35);
        cells.push({ x: 320 + Math.cos(angle) * rr, y: 215 + Math.sin(angle) * rr, a: angle, w: size * 1.5, h: size });
      }
      for (i = 0; i < s; i++) {
        angle = random() * Math.PI * 2; rr = Math.sqrt(random()) * 147;
        stomata.push({ x: 320 + Math.cos(angle) * rr, y: 215 + Math.sin(angle) * rr, a: random() * Math.PI });
      }
      return { s: s, e: e, cells: cells, stomata: stomata };
    }
    function updateOut() {
      if (!fieldOut) return;
      fieldOut.set(field + ' of 20');
      areaOut.set(area().toFixed(4) + ' mm²');
      prepOut.set(['Choose leaf and paint varnish', 'Varnish dry: peel with tape', 'Peel ready: mount on slide', 'Microscope ready'][prep]);
      recordBtn.disabled = prep !== 3;
    }
    function setField(v) { field = Math.max(1, Math.min(20, Math.round(v))); cField.set(field); updateOut(); }
    function softShadow(g, cx, cy, rx, ry) {
      var s = g.createRadialGradient(cx, cy, 2, cx, cy, rx); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = s; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var gr = g.createLinearGradient(0, 385, 0, 470); gr.addColorStop(0, '#29333c'); gr.addColorStop(1, '#10161b');
      g.fillStyle = gr; g.beginPath(); g.moveTo(25, 397); g.lineTo(615, 397); g.lineTo(640, 425); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 425); g.closePath(); g.fill();
      A.line(g, [[25, 397], [615, 397]], 'rgba(255,255,255,.16)', 1.2);
    }
    function drawPreparation(g) {
      softShadow(g, 320, 396, 190, 12);
      A.rect(g, 192, 260, 256, 91, '#17251d', C.rim, 9);
      g.fillStyle = leaf === 'lily' ? '#4a9b6b' : leaf === 'grass' ? '#72a85c' : '#397b50';
      g.beginPath(); g.ellipse(320, 292, 109, 42, -.12, 0, Math.PI * 2); g.fill();
      A.line(g, [[218, 307], [421, 275]], 'rgba(220,245,210,.45)', 2);
      A.label(g, LEAVES[leaf].name + ' · ' + surface + ' surface', 320, 365, { align: 'center', size: 12, color: C.ink });
      if (prep === 0) {
        A.rect(g, 457, 174, 51, 118, '#735f8f', C.rim, 7); A.rect(g, 470, 145, 25, 38, '#b8a4cf', C.rim, 4);
        A.label(g, 'clear nail varnish', 482, 316, { align: 'center', size: 11, color: C.violet });
      } else {
        g.fillStyle = 'rgba(235,245,245,.24)'; g.beginPath(); g.ellipse(320, 288, 94, 33, -.12, 0, Math.PI * 2); g.fill();
        if (prep === 1) {
          A.rect(g, 355, 135, 120, 52, 'rgba(240,240,220,.28)', C.glass, 3);
          A.line(g, [[390, 187], [370, 250]], C.glass, 12);
          A.label(g, 'peel with clear tape', 415, 119, { align: 'center', size: 11, color: C.ink });
        } else {
          A.rect(g, 185, 120, 270, 77, 'rgba(215,240,250,.15)', C.glass, 4);
          A.rect(g, 265, 132, 110, 45, 'rgba(240,250,250,.18)', C.glass, 3);
          A.label(g, 'peel mounted under coverslip', 320, 96, { align: 'center', size: 11, color: C.ink });
          A.label(g, 'Move to the microscope when mounted', 320, 216, { align: 'center', size: 11, color: C.teal });
        }
      }
    }
    function drawField(g) {
      var data = fieldData(), i, cell, st;
      softShadow(g, 320, 405, 192, 12);
      A.circle(g, 320, 215, 177, '#0b1512', C.metal);
      g.save(); g.beginPath(); g.arc(320, 215, 169, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#9cb77d'; g.fillRect(145, 40, 350, 350);
      for (i = 0; i < data.cells.length; i++) {
        cell = data.cells[i]; g.save(); g.translate(cell.x, cell.y); g.rotate(cell.a);
        g.fillStyle = i % 3 ? 'rgba(196,214,145,.48)' : 'rgba(164,196,132,.48)'; g.strokeStyle = 'rgba(66,100,61,.64)'; g.lineWidth = 1.1;
        g.beginPath(); g.ellipse(0, 0, cell.w, cell.h, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
      }
      for (i = 0; i < data.stomata.length; i++) {
        st = data.stomata[i]; g.save(); g.translate(st.x, st.y); g.rotate(st.a);
        g.fillStyle = '#d2e7a8'; g.strokeStyle = '#2c573a'; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(-4, 0, 4, 8, -.22, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(4, 0, 4, 8, .22, 0, Math.PI * 2); g.fill(); g.stroke();
        A.line(g, [[0, -6], [0, 6]], '#183b2a', 1.6); g.restore();
      }
      g.restore();
      A.circle(g, 320, 215, 169, null, 'rgba(255,255,255,.35)');
      A.label(g, 'Field ' + field + ' · drag to move slide', 320, 411, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.ink });
      A.label(g, data.s + ' stomata are present', 320, 435, { align: 'center', size: 11, color: C.teal });
      A.label(g, 'Count them yourself; do not estimate from the area', 320, 454, { align: 'center', size: 10, color: C.dim });
      A.zoom(g, 521, 125, { value: radius(), minor: .01, major: .1, unit: 'mm', title: 'Field radius', w: 102, h: 160, color: C.gold });
      A.label(g, LEAVES[leaf].name + ' · ' + surface, 92, 70, { align: 'center', size: 11, color: C.ink });
      A.label(g, magnification + '× magnification', 92, 93, { align: 'center', size: 11, color: C.teal });
      A.label(g, 'Calibrated field', 92, 119, { align: 'center', size: 11, color: C.dim });
    }

    b.stageSize(640, 470);
    b.draw(function (g) { bench(g); if (prep < 3) drawPreparation(g); else drawField(g); });
    cLeaf = b.control({ id: 'leaf-type', label: 'Leaf species', type: 'select', value: leaf, options: [['dicot', 'Dicot'], ['grass', 'Grass'], ['lily', 'Water lily']], onChange: function (v) { leaf = v; prep = 0; updateOut(); } });
    cSurface = b.control({ id: 'leaf-surface', label: 'Leaf surface', type: 'select', value: surface, options: [['lower', 'Lower epidermis'], ['upper', 'Upper epidermis']], onChange: function (v) { surface = v; prep = 0; updateOut(); } });
    cMag = b.control({ id: 'magnification', label: 'Microscope magnification', type: 'select', value: 400, options: [[200, '200×'], [400, '400×']], onChange: function (v) { magnification = v; updateOut(); } });
    cField = b.control({ id: 'field-number', label: 'Field of view', type: 'range', min: 1, max: 20, step: 1, value: 1, dp: 0, onChange: setField });
    fieldOut = b.readout('Field'); areaOut = b.readout('Field area'); prepOut = b.readout('Preparation');
    b.action('Paint and dry varnish', function () { if (prep !== 0) { b.note('The varnish is already applied. Continue with the next preparation step.'); return; } prep = 1; b.note('The varnish is dry. Peel the film with clear tape.', 'ok'); updateOut(); }, { id: 'paint' });
    b.action('Peel with clear tape', function () { if (prep !== 1) { b.note('Paint and dry the varnish first.', 'bad'); return; } prep = 2; b.note('Surface impression peeled. Mount it on a slide.', 'ok'); updateOut(); }, { id: 'peel' });
    b.action('Mount on slide', function () { if (prep !== 2) { b.note('Peel the dry varnish film first.', 'bad'); return; } prep = 3; b.note('Microscope ready. Count stomata and epidermal cells in this field.', 'ok'); updateOut(); }, { gold: true, id: 'mount' });
    b.action('Next field', function () { if (prep !== 3) { b.note('Complete the slide preparation first.', 'bad'); return; } setField(field % 20 + 1); }, { id: 'next-field' });

    var panel = b.panel('Your cell counts', 'left');
    panel.innerHTML = '<label class="lbCtl"><span>Stomata S in this field</span><input id="stomata-s" type="number" min="0" step="1"></label><label class="lbCtl"><span>Epidermal cells E in this field</span><input id="stomata-e" type="number" min="1" step="1"></label>';
    sInput = panel.querySelector('#stomata-s'); eInput = panel.querySelector('#stomata-e');
    recordBtn = b.action('Check counts and record field', function () {
      if (prep !== 3) { b.note('Prepare and mount the leaf impression first.', 'bad'); return; }
      var data = fieldData(), s = parseInt(sInput.value, 10), e = parseInt(eInput.value, 10);
      if (s !== data.s || e !== data.e) { b.note('Count again. Include each whole guard-cell pair once and count epidermal cells separately; use a consistent boundary rule.', 'bad'); return; }
      var added = b.record({ leaf: LEAVES[leaf].name, leafKey: leaf, surface: surface, magnification: magnification, field: field, S: s, E: e, radius: radius() });
      if (added) { b.note('Counts correct. Move to another field and repeat.', 'ok'); sInput.value = ''; eInput.value = ''; }
    }, { gold: true, id: 'record' });
    recordBtn.disabled = true;

    b.onPointer(function (x, y, kind) {
      if (prep !== 3) return;
      var inside = x >= 140 && x <= 500 && y >= 35 && y <= 400;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside) return; dragging = true; hover = true; }
      if (!dragging) return;
      setField(1 + (x - 140) / 360 * 19);
      if (kind === 'up') { dragging = false; b.note('Slide moved to field ' + field + '; the field slider is synchronised.'); }
    });

    b.table({ columns: [
      { id: 'leaf', head: 'Leaf', text: true }, { id: 'surface', head: 'Surface', text: true },
      { id: 'field', head: 'Field', dp: 0 }, { id: 'magnification', head: 'Magnification / ×', dp: 0 },
      { id: 'S', head: 'Stomata S', dp: 0 }, { id: 'E', head: 'Epidermal cells E', dp: 0 },
      { id: 'radius', head: 'Field radius / mm', dp: 2, read: { tol: .02, hint: 'Read the calibrated field radius to the nearest 0.01 mm.' } },
      { id: 'area', head: 'Field area / mm²', dp: 4, calc: function (r) { return Math.PI * r.radius * r.radius; } },
      { id: 'density', head: 'Stomatal density / mm⁻²', dp: 1, calc: function (r) { return r.S / (Math.PI * r.radius * r.radius); } },
      { id: 'index', head: 'Stomatal index / %', dp: 1, calc: function (r) { return 100 * r.S / (r.S + r.E); } }
    ], title: 'Field counts', empty: 'No fields counted yet. Prepare the slide, type your counts and record at least five fields.', max: 30 });

    b.conclusion(function (rows) {
      var mine = rows.filter(function (r) { return r.leafKey === leaf && r.surface === surface && r.magnification === magnification; });
      if (mine.length < 5) return '<span class="muted">Count at least five fields for this leaf, surface and magnification. Your density and stomatal index appear here.</span>';
      var meanS = 0, meanI = 0;
      mine.forEach(function (r) { meanS += r.S; meanI += r.index; });
      meanS /= mine.length; meanI /= mine.length;
      var meanDensity = meanS / area(), expected = density(), difference = (meanDensity - expected) / (expected || 1) * 100;
      var html = 'Mean stomata per field = <b>' + meanS.toFixed(1) + '</b>. Field area = π(' + radius().toFixed(2) + ' mm)² = ' + area().toFixed(4) + ' mm².';
      html += '<br>Stomatal density = mean ÷ area = <b>' + meanDensity.toFixed(1) + ' stomata mm⁻²</b>. Expected density for this leaf and surface: ' + expected + ' mm⁻²';
      if (expected) html += ' (' + Math.abs(difference).toFixed(1) + '% difference).'; else html += '.';
      html += '<br>Mean stomatal index = <b>' + meanI.toFixed(1) + '%</b>, calculated from 100S/(S + E). Unlike density, stomatal index is less affected by changes in cell size.';
      return html;
    });

    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'dens', q: 'Stomatal density for the first row of your table', unit: 'mm⁻²', dp: 1, tol: 0.05, need: 'Record a field of view first.', answer: function (rows) { var r = rows[0]; return r && r.radius > 0 ? r.S / (Math.PI * r.radius * r.radius) : null; }, how: 'Density = number of stomata ÷ area of the field of view, and the area is πr².' },
      { id: 'index', q: 'Stomatal index for that row', unit: '%', dp: 1, tol: 0.04, abs: 0.2, need: 'Record a field of view first.', answer: function (rows) { var r = rows[0]; return r && r.S + r.E > 0 ? 100 * r.S / (r.S + r.E) : null; }, how: 'Stomatal index = stomata ÷ (stomata + epidermal cells) × 100.' },
      { id: 'unc', q: 'Percentage uncertainty in the area of the field of view, taking the radius as ±0.01 mm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a field of view first.', answer: function (rows) { var r = rows[0]; return r && r.radius > 0 ? 0.01 / r.radius * 200 : null; }, how: 'The area depends on r², so its percentage uncertainty is twice that of the radius.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'One field of view may not represent the whole leaf.', ok: 1, why: 'Stomata are not spread evenly.' },
        { t: 'Stomata on the edge of the field are hard to count consistently.', ok: 1, why: 'They may be counted in some fields and not in others.' },
        { t: 'The impression or peel may be stretched or incomplete.', ok: 1, why: 'The area viewed is then not the true leaf area.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'Nail varnish was used.', ok: 0, why: 'It is a standard way to take an impression of the surface.' },
        { t: 'The lower surface has more stomata.', ok: 0, why: 'That is a result, not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Count several fields from different parts of the leaf and take the mean.', ok: 1, why: 'The sample represents the leaf better.' },
        { t: 'Use a rule for stomata on the edge, such as counting only those on two sides.', ok: 1, why: 'The counting is then consistent.' },
        { t: 'Calibrate the field of view with a stage micrometer.', ok: 1, why: 'The area is known accurately.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Count at the lowest magnification only.', ok: 0, why: 'Individual stomata are hard to see.' },
        { t: 'Use a different leaf for each surface.', ok: 0, why: 'The comparison should be made on the same leaf.' }
      ] }
    ] });
    b.questions([
      { q: 'How is the field-of-view radius calibrated at a particular magnification?', a: 'Use a stage micrometer to measure the field diameter in millimetres, then divide by two. Repeat the calibration after changing magnification because field area depends on radius squared.', marks: 3 },
      { q: 'Why are at least five fields counted rather than relying on one field?', a: 'Stomata are not perfectly uniform. Repeated random fields reduce sampling error and allow a more reliable mean density and stomatal index.', marks: 2 },
      { q: 'Why can stomatal index be more useful than stomatal density when comparing leaves?', a: 'Stomatal index compares stomata with total epidermal cells, so it is less affected by cell expansion and differences in cell size. Density changes directly when cell size or field area changes.', marks: 2 },
      { q: 'Describe two xerophyte adaptations involving stomata.', a: 'Xerophytes may have fewer stomata and stomata sunken into pits. Both reduce water loss; pits trap still, humid air and reduce the diffusion gradient to dry outside air.', marks: 2 }
    ]);

    b.onReset(function () {
      leaf = 'dicot'; surface = 'lower'; magnification = 400; field = 1; prep = 0; dragging = false; hover = false;
      cLeaf.set(leaf); cSurface.set(surface); cMag.set(magnification); cField.set(1); sInput.value = ''; eInput.value = '';
      b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
