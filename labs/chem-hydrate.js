(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'chem-hydrate',
  title: 'Water of crystallisation',
  papers: { a: 'Paper 3: Advanced Practical Skills' },
  aim: 'Heat a hydrated salt to constant mass and calculate the number of moles of water of crystallisation per mole of anhydrous salt.',
  theory: 'The mass lost is water. Use n(H2O) = mass/18.02 and n(anhydrous salt) = mass/Mr; x is the ratio of these amounts. Repeated heating and weighing to constant mass shows that dehydration is complete.',
  apparatus: ['hydrated salt, crucible and lid', '3 d.p. electronic balance', 'Bunsen burner, tripod, gauze and heat-resistant mat', 'pipe-clay triangle and tongs', 'desiccator'],
  method: [
    'Select a salt shown as X·xH2O. Weigh the empty crucible and lid and record the mass.',
    'Add about 3 g of hydrate, then weigh and record the crucible, lid and hydrate.',
    'Place the crucible on the burner by dragging it or using the position control. Heat for one minute of lab time.',
    'Move the crucible to the desiccator, cool it, then weigh and record the mass.',
    'Repeat heating, cooling and weighing until two consecutive masses agree within 0.002 g.',
    'Use the first and final masses to calculate the mass of water, mass of anhydrous salt and x.'
  ],
  safety: ['Wear eye protection and use tongs to move hot apparatus.', 'Never place a hot crucible directly on the balance.', 'Cool in a desiccator to prevent the anhydrous salt absorbing moisture.', 'Avoid excessive heating, especially of copper(II) sulfate, which can decompose.', 'The anhydrous formula mass is supplied; do not assume a value of x before calculating it.'],
  setup: function (b) {
    b.level = 'a';
    var C = b.col, A = b.art;
    var SALTS = {
      cu: { name: 'CuSO4·xH2O', formula: 'CuSO4', M: 159.6, x: 5, colour: '#4b9bd3' },
      mg: { name: 'MgSO4·xH2O', formula: 'MgSO4', M: 120.4, x: 7, colour: '#e5e8e5' },
      ba: { name: 'BaCl2·xH2O', formula: 'BaCl2', M: 208.2, x: 2, colour: '#eef0e9' },
      na: { name: 'Na2CO3·xH2O', formula: 'Na2CO3', M: 106.0, x: 10, colour: '#f0f0e8' }
    };
    var EMPTY = 24.317, SAMPLE = 3.000, WATER_M = 18.02;
    var saltKey = 'cu', salt = SALTS.cu;
    var stage = 'new', totalHeat = 0, position = 0, displayPosition = 0;
    var shownMass = 0, motion = 0, heating = false, dragging = false, hover = false;
    var cSalt, cPosition, clock, massOut, stateOut, heatOut;

    function trueMass() {
      var waterFraction = Math.max(0, 1 - totalHeat / 240);
      var waterMass = SAMPLE * (18.02 * salt.x) / (salt.M + 18.02 * salt.x) * waterFraction;
      var mass = EMPTY + SAMPLE - SAMPLE * (18.02 * salt.x) / (salt.M + 18.02 * salt.x) + waterMass;
      if (saltKey === 'cu' && totalHeat > 300) mass -= (totalHeat - 300) * 0.00045;
      return mass;
    }
    function currentMass() {
      if (stage === 'new') return EMPTY;
      if (stage === 'empty') return EMPTY;
      if (stage === 'added' || stage === 'initial') return EMPTY + SAMPLE;
      return trueMass();
    }
    function updateOut() {
      if (!massOut) return;
      massOut.set(shownMass ? shownMass.toFixed(3) + ' g' : currentMass().toFixed(3) + ' g');
      stateOut.set(stage === 'new' ? 'Not weighed' : stage === 'empty' ? 'Empty mass recorded' : stage === 'added' ? 'Hydrate added' : stage === 'initial' ? 'Ready to heat' : heating ? 'Heating' : stage === 'heated' ? 'Hot: cool now' : stage === 'cooled' ? 'Cool: weigh now' : 'Heating cycles complete');
      heatOut.set((totalHeat / 60).toFixed(0) + ' min heated');
    }
    function record(stageName) {
      shownMass = currentMass() + b.noise(0.00045);
      var added = b.record({ stage: stageName, salt: saltKey, formula: salt.name, mass: shownMass, heat: totalHeat / 60 });
      if (added) {
        stage = stageName === 'Empty crucible + lid' ? 'empty' : stageName === 'Crucible + hydrate' ? 'initial' : 'weighed';
        updateOut();
        b.note('Balance reading recorded: ' + shownMass.toFixed(3) + ' g.', 'ok');
      }
    }
    function setPosition(v, animated) {
      position = v === 'desiccator' || v === 1 ? 1 : 0;
      cPosition.set(position ? 'desiccator' : 'burner');
      var from = displayPosition, id = ++motion;
      if (animated === false) { displayPosition = position; return; }
      b.tween(280, function (k) { if (id === motion) displayPosition = from + (position - from) * k; });
    }
    function softShadow(g, cx, cy, rx, ry) {
      var s = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.fillStyle = s;
      g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    function bench(g) {
      var gr = g.createLinearGradient(0, 350, 0, 470);
      gr.addColorStop(0, '#28323b'); gr.addColorStop(1, '#11171d');
      g.fillStyle = gr; g.beginPath(); g.moveTo(25, 363); g.lineTo(615, 363);
      g.lineTo(640, 399); g.lineTo(640, 470); g.lineTo(0, 470); g.lineTo(0, 399); g.closePath(); g.fill();
      A.line(g, [[25, 363], [615, 363]], 'rgba(255,255,255,.16)', 1.2);
    }
    function metal(g, y0, y1) {
      var m = g.createLinearGradient(0, y0, 0, y1);
      m.addColorStop(0, '#e0e6e9'); m.addColorStop(.4, '#96a3ad'); m.addColorStop(1, '#3c4750');
      return m;
    }
    function drawBurner(g, t) {
      softShadow(g, 250, 385, 100, 13);
      A.bunsen(g, 250, 378, { on: heating, size: 1.1 });
      A.line(g, [[190, 330], [205, 245]], C.metal, 4); A.line(g, [[310, 330], [295, 245]], C.metal, 4);
      A.line(g, [[205, 245], [295, 245]], C.metal, 4);
      A.rect(g, 185, 329, 130, 8, metal(g, 329, 337), C.rim, 3);
      A.label(g, 'tripod and gauze', 250, 351, { align: 'center', size: 11, color: C.dim });
      A.label(g, heating ? 'Bunsen burner: heating' : 'Bunsen burner', 250, 409, { align: 'center', size: 11, color: heating ? C.gold : C.ink });
      if (heating) {
        g.save(); g.shadowColor = C.blue; g.shadowBlur = 9 + 3 * Math.sin(t * 5);
        A.circle(g, 250, 329, 3, 'rgba(89,168,255,.5)'); g.restore();
      }
    }
    function drawDesiccator(g) {
      softShadow(g, 490, 361, 93, 11);
      var glass = g.createLinearGradient(410, 0, 570, 0);
      glass.addColorStop(0, 'rgba(180,220,250,.12)'); glass.addColorStop(.4, 'rgba(245,252,255,.22)'); glass.addColorStop(1, 'rgba(170,215,245,.13)');
      g.fillStyle = glass; g.beginPath(); g.moveTo(421, 247); g.quadraticCurveTo(425, 190, 490, 181);
      g.quadraticCurveTo(555, 190, 559, 247); g.lineTo(559, 325); g.lineTo(421, 325); g.closePath(); g.fill();
      A.line(g, [[421, 247], [559, 247]], C.glass, 2); A.rect(g, 416, 322, 148, 14, glass, C.glass, 5);
      A.line(g, [[490, 181], [490, 169]], C.glass, 3); A.circle(g, 490, 165, 7, C.metal, C.rim);
      A.rect(g, 432, 307, 116, 10, 'rgba(230,190,110,.28)', C.rim, 2);
      A.label(g, 'desiccator', 490, 356, { align: 'center', size: 11, bold: true, color: C.ink });
      A.label(g, 'dry air', 490, 287, { align: 'center', size: 11, color: C.dim });
    }
    function drawCrucible(g) {
      var cx = 250 + 240 * displayPosition, cy = 218 + 36 * displayPosition;
      if (hover || dragging) A.circle(g, cx, cy + 17, 48, null, C.gold);
      var body = g.createLinearGradient(cx - 38, 0, cx + 38, 0);
      body.addColorStop(0, '#777f81'); body.addColorStop(.3, '#e0e2dc'); body.addColorStop(.65, '#b8bcb6'); body.addColorStop(1, '#656d70');
      g.fillStyle = body; g.beginPath(); g.moveTo(cx - 35, cy); g.lineTo(cx - 27, cy + 56);
      g.quadraticCurveTo(cx, cy + 68, cx + 27, cy + 56); g.lineTo(cx + 35, cy); g.closePath(); g.fill();
      A.line(g, [[cx - 35, cy], [cx + 35, cy]], '#e8ebe7', 3);
      g.fillStyle = '#20272b'; g.beginPath(); g.ellipse(cx, cy + 4, 30, 6, 0, 0, Math.PI * 2); g.fill();
      if (stage !== 'new' && stage !== 'empty') {
        var col = saltKey === 'cu' && totalHeat > 300 ? '#30302c' : saltKey === 'cu' && totalHeat >= 240 ? '#eeeeDF' : salt.colour;
        g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy + 7, 26, 5, 0, 0, Math.PI * 2); g.fill();
      }
      A.label(g, 'crucible + lid · drag', cx, cy - 19, { align: 'center', size: 11, color: hover || dragging ? C.gold : C.ink });
    }

    b.stageSize(640, 470);
    b.draw(function (g, t) {
      bench(g); drawBurner(g, t); drawDesiccator(g); drawCrucible(g);
      A.meter(g, 28, 28, { label: '3 d.p. BALANCE', value: currentMass().toFixed(3), unit: 'g', w: 176 });
      A.label(g, salt.name, 320, 34, { align: 'center', size: 13, bold: true, color: C.ink });
      A.label(g, 'Anhydrous Mr = ' + salt.M.toFixed(1), 320, 57, { align: 'center', size: 11, color: C.dim });
      A.label(g, 'Move between burner and desiccator', 407, 447, { align: 'center', size: 11, color: C.dim });
    });

    cSalt = b.control({ id: 'hydrate-salt', label: 'Hydrated salt', type: 'select', value: 'cu', options: [['cu', 'CuSO4·xH2O (Mr CuSO4 = 159.6)'], ['mg', 'MgSO4·xH2O (Mr MgSO4 = 120.4)'], ['ba', 'BaCl2·xH2O (Mr BaCl2 = 208.2)'], ['na', 'Na2CO3·xH2O (Mr Na2CO3 = 106.0)']], onChange: function (v) {
      if (stage !== 'new') { cSalt.set(saltKey); b.note('Start again before changing the salt.', 'bad'); return; }
      saltKey = v; salt = SALTS[v]; shownMass = 0; updateOut();
    } });
    cPosition = b.control({ id: 'crucible-position', label: 'Crucible position', type: 'select', value: 'burner', options: [['burner', 'Above Bunsen burner'], ['desiccator', 'Inside desiccator']], onChange: setPosition });
    clock = b.timer({ label: 'Heating clock', speed: 10, max: 60, onTick: function () { updateOut(); }, onEnd: function () {
      heating = false; totalHeat += 60; stage = 'heated'; b.animate(false);
      if (saltKey === 'cu' && totalHeat > 300) b.note('Excessive heating is decomposing copper(II) sulfate. Further mass loss is not just water, so x will be too high.', 'bad');
      else b.note('Heating complete. Move the hot crucible to the desiccator before cooling and weighing.', 'gold');
      updateOut();
    } });
    massOut = b.readout('Current balance reading'); stateOut = b.readout('Experiment stage'); heatOut = b.readout('Total heating');

    b.action('Weigh empty crucible + lid', function () {
      if (stage !== 'new') { b.note('The empty mass has already been taken. Start again to repeat the whole experiment.', 'bad'); return; }
      record('Empty crucible + lid');
    }, { id: 'weigh-empty' });
    b.action('Add hydrate', function () {
      if (stage !== 'empty') { b.note('Weigh the empty crucible and lid first.', 'bad'); return; }
      stage = 'added'; shownMass = 0; updateOut(); b.note('About 3 g of hydrate added. Now weigh before heating.');
    }, { id: 'add-hydrate' });
    b.action('Weigh before heating', function () {
      if (stage !== 'added') { b.note('Add the hydrate after recording the empty mass.', 'bad'); return; }
      record('Crucible + hydrate');
    }, { id: 'weigh-initial' });
    b.action('Heat for 1 min', function () {
      if (stage !== 'initial' && stage !== 'weighed') { b.note('Record the initial mass, or finish cooling and weighing the previous cycle.', 'bad'); return; }
      if (position !== 0) { b.note('Move the crucible above the Bunsen burner first.', 'bad'); return; }
      heating = true; stage = 'heating'; clock.reset(); clock.start(); b.animate(true);
      b.note('Heating for one minute of lab time. Keep the crucible above the flame.'); updateOut();
    }, { gold: true, id: 'heat' });
    b.action('Cool in desiccator', function () {
      if (stage !== 'heated') { b.note('Heat the sample first.', 'bad'); return; }
      if (position !== 1) { b.note('Move the crucible into the desiccator first.', 'bad'); return; }
      stage = 'cooled'; b.note('The crucible is cool and dry. Weigh it now.', 'ok'); updateOut();
    }, { id: 'cool' });
    b.action('Weigh after heating', function () {
      if (stage !== 'cooled') { b.note('Heat and then cool the crucible in the desiccator before this weighing.', 'bad'); return; }
      record('After heating');
      if (stage === 'weighed') b.note('Mass recorded. Repeat heating if constant mass has not yet been reached.', 'gold');
    }, { id: 'weigh-cycle' });

    b.onPointer(function (x, y, kind) {
      var cx = 250 + 240 * displayPosition, cy = 218 + 36 * displayPosition;
      var inside = x >= cx - 52 && x <= cx + 52 && y >= cy - 30 && y <= cy + 77;
      if (kind === 'move') { hover = inside; return; }
      if (kind === 'down') { if (!inside || heating) return; dragging = true; hover = true; motion++; }
      if (!dragging) return;
      displayPosition = Math.max(0, Math.min(1, (x - 250) / 240));
      if (kind === 'up') {
        dragging = false;
        setPosition(displayPosition >= .5 ? 1 : 0, true);
        b.note('Crucible moved to ' + (position ? 'the desiccator' : 'the burner') + '; the position control is synchronised.', 'ok');
      }
    });

    b.table({ columns: [
      { id: 'stage', head: 'Weighing', text: true },
      { id: 'formula', head: 'Salt', text: true },
      { id: 'mass', head: 'Total mass / g', dp: 3 },
      { id: 'heat', head: 'Total heating / min', dp: 0 }
    ], title: 'Mass readings', empty: 'No masses yet. Weigh the empty crucible and lid first.', max: 20 });

    b.conclusion(function (rows) {
      var emptyRows = rows.filter(function (r) { return r.stage === 'Empty crucible + lid'; });
      var initialRows = rows.filter(function (r) { return r.stage === 'Crucible + hydrate'; });
      var cycles = rows.filter(function (r) { return r.stage === 'After heating'; });
      if (!emptyRows.length || !initialRows.length || cycles.length < 2) return '<span class="muted">Record the empty mass, initial mass and at least two masses after heating. The calculation appears here.</span>';
      var empty = emptyRows[0].mass, initial = initialRows[0].mass;
      var last = cycles[cycles.length - 1], previous = cycles[cycles.length - 2];
      var finalMass = last.mass, constant = Math.abs(last.mass - previous.mass) <= 0.002;
      var key = last.salt || saltKey, s = SALTS[key] || salt;
      var water = initial - finalMass, anhydrous = finalMass - empty;
      if (!(water > 0) || !(anhydrous > 0)) return '<span class="bad">Check the rows: the final mass must lie between the empty mass and the initial mass.</span>';
      var nWater = water / WATER_M, nSalt = anhydrous / s.M, x = nWater / nSalt;
      var difference = (x - s.x) / s.x * 100;
      var uncertainty = Math.sqrt(Math.pow(0.002 / water, 2) + Math.pow(0.002 / anhydrous, 2)) * 100;
      var html = 'Mass of water = ' + initial.toFixed(3) + ' − ' + finalMass.toFixed(3) + ' = <b>' + water.toFixed(3) + ' g</b>.';
      html += '<br>Mass of anhydrous ' + s.formula + ' = ' + finalMass.toFixed(3) + ' − ' + empty.toFixed(3) + ' = <b>' + anhydrous.toFixed(3) + ' g</b>.';
      html += '<br>n(H2O) = ' + nWater.toFixed(4) + ' mol; n(' + s.formula + ') = ' + nSalt.toFixed(4) + ' mol.';
      html += '<br>x = n(H2O) ÷ n(' + s.formula + ') = <b>' + x.toFixed(2) + '</b>, giving <b>' + s.formula + '·' + Math.round(x) + 'H2O</b>. Accepted formula: ' + s.formula + '·' + s.x + 'H2O (' + Math.abs(difference).toFixed(1) + '% difference before rounding).';
      html += '<br>Approximate percentage uncertainty in x from ±0.001 g per balance reading: <b>' + uncertainty.toFixed(1) + '%</b>.';
      if (!constant) html += '<br><span class="bad">The last two masses differ by ' + Math.abs(last.mass - previous.mass).toFixed(3) + ' g. Heat again: two consecutive masses must agree within 0.002 g.</span>';
      else if (last.heat < 4) html += '<br><span class="bad">The masses agree, but heating was incomplete. Stopping early leaves water in the sample and makes x too low.</span>';
      if (key === 'cu' && last.heat > 5) html += '<br><span class="bad">The sample was overheated. Copper(II) sulfate decomposed, so the extra mass loss makes x too high.</span>';
      return html;
    }, { hide: true, when: function (rows) { return !!hyd(rows); } });

    /* the student's own masses: water driven off, anhydrous salt left and the value of x */
    function hyd(rows) {
      var e = rows.filter(function (r) { return r.stage === 'Empty crucible + lid'; })[0], i = rows.filter(function (r) { return r.stage === 'Crucible + hydrate'; })[0], c = rows.filter(function (r) { return r.stage === 'After heating'; });
      if (!e || !i || c.length < 2) return null;
      var last = c[c.length - 1], q = SALTS[last.salt || saltKey] || salt, water = i.mass - last.mass, anh = last.mass - e.mass;
      return water > 0 && anh > 0 ? { water: water, anh: anh, x: (water / WATER_M) / (anh / q.M), M: q.M } : null;
    }
    b.work({ intro: 'Use your own masses. Work each one out on paper first, as you would in the exam.', items: [
      { id: 'water', q: 'Mass of water driven off (first mass with the hydrate minus your last mass after heating)', unit: 'g', dp: 3, tol: 0.02, abs: 0.003, need: 'Record the empty mass, the mass with the hydrate and two masses after heating first.', answer: function (rows) { var h = hyd(rows); return h ? h.water : null; }, how: 'Mass of water = mass of crucible + hydrate − mass of crucible + anhydrous salt.' },
      { id: 'anh', q: 'Mass of anhydrous salt left in the crucible', unit: 'g', dp: 3, tol: 0.02, abs: 0.003, need: 'Record the empty mass, the mass with the hydrate and two masses after heating first.', answer: function (rows) { var h = hyd(rows); return h ? h.anh : null; }, how: 'Mass of anhydrous salt = last mass after heating − mass of the empty crucible and lid.' },
      { id: 'x', q: 'Value of x, before rounding to a whole number (Mr of water = 18.0; the Mr of the anhydrous salt is shown on the bench)', unit: '', dp: 2, tol: 0.04, need: 'Record the empty mass, the mass with the hydrate and two masses after heating first.', answer: function (rows) { var h = hyd(rows); return h ? h.x : null; }, how: 'x = moles of water ÷ moles of anhydrous salt, where moles = mass ÷ Mr.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The salt may not have lost all its water.', ok: 1, why: 'The mass after heating is then too high.' },
        { t: 'Strong heating may decompose the anhydrous salt.', ok: 1, why: 'The loss in mass is then more than the water.' },
        { t: 'The hot crucible is weighed, or the salt absorbs water from the air as it cools.', ok: 1, why: 'The balance reading is affected.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The crucible has a lid.', ok: 0, why: 'The lid stops solid spitting out and is weighed each time.' },
        { t: 'Water is a product.', ok: 0, why: 'That is the purpose of the experiment.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Heat to constant mass: heat, cool and weigh again until two masses agree.', ok: 1, why: 'It shows that all the water has gone.' },
        { t: 'Cool the crucible in a desiccator before weighing.', ok: 1, why: 'The salt cannot take water back from the air.' },
        { t: 'Use a larger mass of the hydrated salt.', ok: 1, why: 'The percentage uncertainty in each mass is smaller.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Heat as strongly as possible for as long as possible.', ok: 0, why: 'The anhydrous salt may decompose.' },
        { t: 'Weigh the crucible while it is still hot.', ok: 0, why: 'Convection currents make the balance reading wrong.' }
      ] }
    ] });
    b.questions([
      { q: 'Why is heating repeated until two consecutive masses agree?', a: 'Constant mass shows that no more water is being lost. If heating stops earlier, some water remains and the calculated value of x is too low.', marks: 2 },
      { q: 'Why is the crucible cooled in a desiccator rather than in the laboratory air?', a: 'The desiccator keeps the sample dry while it cools. Anhydrous salts can absorb water vapour from air, which would increase the final mass and make x too low.', marks: 2 },
      { q: 'Show how the mass loss is converted into x.', a: 'Mass loss equals the mass of water. Divide it by 18.02 to find moles of water. Divide the final anhydrous mass by its Mr to find moles of salt, then divide moles of water by moles of salt.', marks: 3 },
      { q: 'Why does strongly overheating copper(II) sulfate give an unreliable, usually high value of x?', a: 'The solid decomposes, so mass is lost in addition to water of crystallisation. The calculated water mass is too large while the assumed anhydrous salt mass is too small, making the mole ratio too high.', marks: 2 }
    ]);

    b.onReset(function () {
      motion++; saltKey = 'cu'; salt = SALTS.cu; stage = 'new'; totalHeat = 0; position = 0; displayPosition = 0;
      shownMass = 0; heating = false; dragging = false; hover = false;
      cSalt.set('cu'); cPosition.set('burner'); clock.reset(); b.animate(false); b.note(''); updateOut(); b.redraw();
    });
    updateOut();
  }
});
})();
