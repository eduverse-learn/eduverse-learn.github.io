/* EduVerse lab: mitosis in a root tip squash (A Level).
   Part 1: the student prepares the slide by choosing the steps in order. Mistakes give the slide a real student would get.
   Part 2: a field of view of procedurally drawn cells. The student labels every cell, the lab marks each label,
   and the counts from several fields of view give the mitotic index and the time spent in each stage. */
(function () {
"use strict";
var EV = window.EV, esc = EV.esc, L = window.EVLab;

var ORDER = ['I', 'P', 'M', 'A', 'T'];
var NAME = { I: 'interphase', P: 'prophase', M: 'metaphase', A: 'anaphase', T: 'telophase' };
var CAP = { I: 'Interphase', P: 'Prophase', M: 'Metaphase', A: 'Anaphase', T: 'Telophase' };
/* how to recognise each stage, and what a cell in that stage shows (without naming it) */
var FEAT = {
  I: 'In interphase the nucleus is whole: it has a clear edge (the nuclear envelope) and a nucleolus, and no separate chromosomes can be seen.',
  P: 'In prophase the chromosomes have condensed into separate threads, bunched in the middle of the cell. The nucleolus disappears and, by the end, so does the nuclear envelope.',
  M: 'In metaphase the chromosomes are lined up in one row across the equator (the middle) of the cell, attached to the spindle.',
  A: 'In anaphase the chromatids have separated and are being pulled to opposite poles. Each one is V-shaped because its centromere leads the way.',
  T: 'In telophase there are two tight groups of chromosomes, one at each pole, and a new cell wall (the cell plate) is forming across the middle.'
};
var HERE = {
  I: 'This cell has one complete nucleus with a clear edge and a nucleolus.',
  P: 'In this cell separate thread-like chromosomes can be seen, but they are not lined up and have not moved apart.',
  M: 'In this cell the chromosomes lie in a single line across the middle.',
  A: 'In this cell two sets of V-shaped chromatids are moving apart towards opposite ends.',
  T: 'In this cell there are two dense groups at opposite ends, with a line starting to form between them.'
};
/* share of the dividing cells found in each stage of mitosis */
var SPLIT = { P: 0.52, M: 0.17, A: 0.11, T: 0.20 };
var REGION = { tip: 'Near the tip', back: 'About 3 mm back', far: '20 mm back' };
/* colours of the stained cells. bg0 to bg2: the bright field from the centre to the edge */
var STAIN = {
  orcein: { name: 'acetic orcein', bottle: '#7a1f3d', bg0: '#fffaf5', bg1: '#f6e9df', bg2: '#d9c6b8', cyto: 'rgba(233,170,176,.36)', wall: 'rgba(132,56,80,.62)', nuc: 'rgba(178,60,98,.6)', grain: 'rgba(110,24,62,.5)', env: 'rgba(110,24,62,.8)', chr: '#5c0e31', nol: 'rgba(255,228,226,.95)', nolRim: 'rgba(110,24,62,.5)', spin: 'rgba(132,56,80,.34)', vac: 'rgba(255,252,248,.75)' },
  tb: { name: 'toluidine blue', bottle: '#2a2f9a', bg0: '#fafcff', bg1: '#e6ecf6', bg2: '#c3cbdb', cyto: 'rgba(150,178,234,.36)', wall: 'rgba(52,66,150,.62)', nuc: 'rgba(94,90,196,.6)', grain: 'rgba(34,26,110,.5)', env: 'rgba(34,26,110,.8)', chr: '#211964', nol: '#1a1350', nolRim: '', spin: 'rgba(52,66,150,.34)', vac: 'rgba(250,252,255,.75)' },
  none: { name: 'no stain', bottle: '#888', bg0: '#fcfcf8', bg1: '#ecece4', bg2: '#cfcfc4', cyto: 'rgba(190,196,180,.10)', wall: 'rgba(104,110,98,.5)', nuc: 'rgba(150,156,140,.08)', grain: 'rgba(120,126,110,.05)', env: 'rgba(120,126,110,.16)', chr: 'rgba(120,126,110,.07)', nol: 'rgba(120,126,110,.1)', nolRim: '', spin: 'rgba(120,126,110,.05)', vac: 'rgba(255,255,255,.4)' }
};
/* a small repeatable random number generator, so a cell is drawn the same way every time */
function rng(seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- drawing one cell. The cell is drawn in its own frame: the spindle runs up and down ---------- */
function cellBody(g, w, h, r) {
  var x = w / 2, y = h / 2, k = Math.min(8, w / 4, h / 4), j = function () { return (r() - 0.5) * 2.2; }, j0 = j();
  g.beginPath(); g.moveTo(-x + k, -y + j0);
  g.lineTo(x - k, -y + j()); g.quadraticCurveTo(x, -y, x + j(), -y + k);
  g.lineTo(x + j(), y - k); g.quadraticCurveTo(x, y, x - k, y + j());
  g.lineTo(-x + k, y + j()); g.quadraticCurveTo(-x, y, -x + j(), y - k);
  g.lineTo(-x + j(), -y + k); g.quadraticCurveTo(-x, -y, -x + k, -y + j0); g.closePath();
}
function arm(g, x, y, ang, len, bend) { var ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len; g.moveTo(x, y); g.quadraticCurveTo((x + ex) / 2 - Math.sin(ang) * bend, (y + ey) / 2 + Math.cos(ang) * bend, ex, ey); }
function drawCell(g, c, pal, pale) {
  var r = rng(c.seed), w = c.w, h = c.h, m = Math.min(w, h), sc = Math.min(1.25, m / 48), k = (pale ? 0.26 : 1) * Math.min(1, c.tone || 1), i, n, s, x, y, a, len;
  g.save(); g.translate(c.x, c.y); g.rotate(c.a);
  cellBody(g, w, h, r); g.globalAlpha = pale ? 0.5 : 1; g.fillStyle = pal.cyto; g.fill(); g.globalAlpha = 1; g.strokeStyle = pal.wall; g.lineWidth = 1.2; g.stroke();
  g.globalAlpha = k;
  g.fillStyle = pal.grain; for (i = 0; i < 9; i++) { g.globalAlpha = k * 0.22; g.beginPath(); g.arc((r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.8, 0.7 + r(), 0, 6.2832); g.fill(); }
  g.globalAlpha = k; g.shadowColor = pal.chr; g.shadowBlur = pale || pal === STAIN.none ? 0 : 2.5;
  if (c.s === 'I') {
    var rn = Math.min(m * (0.27 + r() * 0.04), 15.5), nx = (r() - 0.5) * w * 0.12, ny = (r() - 0.5) * h * 0.14;
    if (c.zone === 'far') {           /* a mature cell: one large vacuole, the nucleus pushed against the wall */
      g.fillStyle = pal.vac; g.beginPath(); g.ellipse(0, 0, w * 0.34, h * 0.4, 0, 0, 6.2832); g.fill();
      rn = 11; nx = (r() < 0.5 ? -1 : 1) * (w / 2 - rn - 3); ny = (r() - 0.5) * h * 0.5;
    } else if (c.zone === 'back') {   /* an elongating cell: small vacuoles are appearing */
      g.fillStyle = pal.vac; for (i = 0; i < 3; i++) { g.beginPath(); g.ellipse((r() - 0.5) * w * 0.5, (i - 1) * h * 0.33 + (r() - 0.5) * 6, w * (0.13 + r() * 0.08), h * (0.07 + r() * 0.04), r() * 3, 0, 6.2832); g.fill(); }
      rn = Math.min(rn, 14);
    }
    g.beginPath(); g.ellipse(nx, ny, rn, rn * (0.9 + r() * 0.16), r() * 3, 0, 6.2832); g.fillStyle = pal.nuc; g.fill(); g.strokeStyle = pal.env; g.lineWidth = 1; g.stroke();
    g.fillStyle = pal.grain; for (i = 0; i < 18; i++) { a = r() * 6.2832; s = rn * 0.82 * Math.sqrt(r()); g.beginPath(); g.arc(nx + Math.cos(a) * s, ny + Math.sin(a) * s, 0.7 + r() * 1.3, 0, 6.2832); g.fill(); }
    n = r() < 0.35 ? 2 : 1;
    for (i = 0; i < n; i++) { a = r() * 6.2832; s = rn * (n === 2 ? 0.45 : 0.28 * r()); g.beginPath(); g.arc(nx + Math.cos(a + i * 3.1416) * s, ny + Math.sin(a + i * 3.1416) * s, rn * (n === 2 ? 0.18 : 0.23), 0, 6.2832); g.fillStyle = pal.nol; g.fill(); if (pal.nolRim) { g.strokeStyle = pal.nolRim; g.lineWidth = 0.7; g.stroke(); } }
  } else if (c.s === 'P') {
    var late = c.late, rp = m * 0.3;
    if (!late) {                       /* early prophase: the envelope is still there, the nucleolus is shrinking */
      g.globalAlpha = k * 0.32; g.beginPath(); g.arc(0, 0, rp, 0, 6.2832); g.fillStyle = pal.nuc; g.fill(); g.globalAlpha = k * 0.55; g.strokeStyle = pal.env; g.lineWidth = 0.9; g.stroke(); g.globalAlpha = k;
    }
    g.strokeStyle = pal.chr; g.lineWidth = (late ? 2.5 : 1.6) * sc; g.beginPath();
    for (i = 0; i < 16; i++) { a = r() * 6.2832; s = rp * (late ? 1.02 : 0.78) * Math.sqrt(r()); len = rp * (late ? 0.56 : 0.82); x = Math.cos(a) * s; y = Math.sin(a) * s; a = r() * 3.1416; arm(g, x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2, a, len, (r() - 0.5) * len * 0.9); }
    g.stroke();
  } else if (c.s === 'M') {
    var half = w * 0.3;
    g.strokeStyle = pal.spin; g.lineWidth = 0.7; g.beginPath();
    for (i = 0; i < 9; i++) { x = -half + 2 * half * i / 8; g.moveTo(0, -h * 0.41); g.quadraticCurveTo(x * 0.95, -h * 0.16, x, 0); g.moveTo(0, h * 0.41); g.quadraticCurveTo(x * 0.95, h * 0.16, x, 0); }
    g.stroke();
    g.strokeStyle = pal.chr; g.lineWidth = 2.5 * sc; g.beginPath();
    for (i = 0; i < 16; i++) { x = -half + 2 * half * (i + r() * 0.7) / 16; y = (r() - 0.5) * 2.6; arm(g, x, y, -1.5708 + (r() - 0.5) * 1.5, (4.5 + r() * 4) * sc, (r() - 0.5) * 3); arm(g, x, y, 1.5708 + (r() - 0.5) * 1.5, (4.5 + r() * 4) * sc, (r() - 0.5) * 3); }
    g.stroke();
  } else if (c.s === 'A') {
    var d = h * (0.15 + c.prog * 0.14), hf = w * 0.27;
    g.strokeStyle = pal.spin; g.lineWidth = 0.7; g.beginPath();
    for (i = 0; i < 8; i++) { x = -hf + 2 * hf * i / 7; g.moveTo(0, -h * 0.43); g.lineTo(x, -d); g.moveTo(0, h * 0.43); g.lineTo(x, d); g.moveTo(x, -d + 5); g.lineTo(x, d - 5); }
    g.stroke();
    g.strokeStyle = pal.chr; g.lineWidth = 2.3 * sc; g.beginPath();
    for (s = -1; s <= 1; s += 2) for (i = 0; i < 16; i++) {
      x = -hf + 2 * hf * (i + r() * 0.7) / 16; y = s * (d + r() * 2.5 - 2.6 * Math.pow(x / hf, 2));
      len = Math.min((6 + r() * 4) * sc, d + 1.5);
      arm(g, x, y, -s * 1.5708 - (0.22 + r() * 0.4), len, (r() - 0.5) * 2); arm(g, x, y, -s * 1.5708 + (0.22 + r() * 0.4), len, (r() - 0.5) * 2);
    }
    g.stroke();
  } else {
    var dt = h * 0.29, f = 0.38 + c.prog * 0.62;
    g.strokeStyle = pal.spin; g.lineWidth = 0.7; g.beginPath();
    for (i = 0; i < 11; i++) { x = (i - 5) * w * 0.05 * (0.6 + f); g.moveTo(x, -h * 0.1); g.lineTo(x, h * 0.1); }
    g.stroke();
    for (s = -1; s <= 1; s += 2) {
      g.fillStyle = pal.chr; g.globalAlpha = k * 0.9; g.beginPath(); g.ellipse(0, s * dt, w * 0.25, h * 0.08, 0, 0, 6.2832); g.fill(); g.globalAlpha = k;
      g.strokeStyle = pal.chr; g.lineWidth = 2.1 * sc; g.beginPath();
      for (i = 0; i < 10; i++) { x = -w * 0.23 + w * 0.46 * (i + r()) / 10; arm(g, x, s * (dt - h * 0.05), -s * 1.5708 + (r() - 0.5) * 0.9, (2.5 + r() * 3.5) * sc, 0); arm(g, x, s * (dt + h * 0.05), s * 1.5708 + (r() - 0.5) * 0.9, (1 + r() * 2) * sc, 0); }
      g.stroke();
    }
    g.globalAlpha = 1; g.shadowBlur = 0; g.strokeStyle = pal.wall; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-w / 2 * f, (r() - 0.5)); g.lineTo(w / 2 * f, (r() - 0.5)); g.stroke();
  }
  g.restore();
}

L.add({
  id: 'bio-mitosis',
  title: 'Mitosis in a root tip',
  papers: { a: 'Cambridge Paper 3 and Edexcel IAL Unit 3: practical skills' },
  aim: 'Prepare a root tip squash, identify the stages of mitosis in its cells, and use counts of the cells in each stage to find the mitotic index and to estimate how long each stage lasts.',
  theory: 'Cells divide by mitosis in the meristem, just behind the root cap. <b>Mitotic index = number of cells in mitosis ÷ total number of cells × 100%.</b> The cells do not divide in step with one another, so the proportion of cells seen in a stage equals the proportion of the cell cycle spent in it: time in a stage = (cells in that stage ÷ total cells) × length of the cell cycle.',
  apparatus: ['garlic clove (or onion) with roots grown in water', 'scalpel, forceps and a white tile', '1 mol dm⁻³ hydrochloric acid in a water bath at 60 °C', 'acetic orcein or toluidine blue stain', 'microscope slide, coverslip and filter paper', 'light microscope'],
  method: [
    'Choose where to cut the root, the stain and how you will squash. Then carry out the five steps of the preparation in the order you think is right.',
    'Put the slide under the microscope. If the cells cannot be seen clearly, read the message, make a new slide and correct the method.',
    'Click a cell that is completely inside the field of view and choose its stage. The lab marks each label. Label every cell, then record the field of view.',
    'Move the slide and repeat for at least three fields of view near the tip (100 cells or more).',
    'Count some fields of view further back from the tip and compare the mitotic index.',
    'Use your totals to work out the mitotic index and the time spent in each stage of a 24 hour cell cycle.'
  ],
  safety: ['Wear eye protection. Hydrochloric acid is an irritant; acetic orcein is corrosive and stains skin and clothes.', 'Cut on a tile with the scalpel blade moving away from your fingers.', 'Press on the coverslip through several layers of filter paper so that it does not crack. Press straight down and do not let it slide.', 'Count only cells that are completely inside the field of view, and count every one of them.', 'Count several fields of view: the more cells counted, the more reliable the mitotic index.'],
  setup: function (b) {
    var C = b.col, A = b.art, tall = (window.innerWidth || 1000) < 700;
    var SW = tall ? 440 : 640, SH = tall ? 562 : 440, CX = tall ? 220 : 214, CY = tall ? 216 : 220, R = tall ? 210 : 208;
    var phase = 'prep', steps = [], slide = null, field = null, prev = null, slideK = 1, sel = -1, recorded = false, fieldNo = 0, miNear = 0, piece = null, viewed = false;
    var OKC = '#17964f', BADC = '#d23a3a', SELC = '#b07a00';

    /* ---------------- controls ---------------- */
    var cCut = b.control({ id: 'cut', label: 'Where to cut the root', type: 'select', value: 'tip', options: [['tip', 'The last 5 mm, at the tip'], ['far', 'A 5 mm piece from 20 mm behind the tip']] });
    var cStain = b.control({ id: 'stain', label: 'Stain', type: 'select', value: 'orcein', options: [['orcein', 'Acetic orcein'], ['tb', 'Toluidine blue']] });
    var cSquash = b.control({ id: 'squash', label: 'How to squash', type: 'select', value: 'firm', options: [['gentle', 'Rest the coverslip on top, no pressure'], ['slide', 'Press down and slide the coverslip sideways'], ['firm', 'Press firmly straight down through filter paper']] });
    var cRegion = b.control({ id: 'region', label: 'Part of the slide in view', type: 'select', value: 'tip', options: [['tip', 'Near the tip (just behind the root cap)'], ['back', 'Further back (about 3 mm from the tip)']], onChange: function () { newField(false); } });
    var stageBox = cCut.el.closest('.lbBox'), cv = stageBox.querySelector('canvas'), reads = stageBox.querySelector('.lbReads');
    var rdLab = b.readout('Cells labelled'), rdRight = b.readout('Right first time');
    function show(el, on) { el.style.display = on ? '' : 'none'; }
    function has(s) { return steps.indexOf(s) >= 0; }

    /* ---------------- part 1: preparing the slide ---------------- */
    var SPOT = { start: [78, 262], cut: [128, 311], acid: [205, 286], rinse: [330, 303], stain: [452, 303], squash: [572, 303] };
    var STEPNOTE = {
      cut: function () { return cCut() === 'tip' ? 'You cut off the last 5 mm of a root and put it on the tile.' : 'You cut a 5 mm piece from 20 mm behind the tip and put it on the tile.'; },
      acid: function () { return 'The piece of root sits in 1 mol dm⁻³ hydrochloric acid at 60 °C for 5 minutes.'; },
      rinse: function () { return 'The piece of root is rinsed in cold water for a few minutes and blotted dry.'; },
      stain: function () { return 'The piece of root is put on a slide, covered with a drop of ' + STAIN[cStain()].name + ' and left for 2 minutes.'; },
      squash: function () { var m = cSquash(); return m === 'firm' ? 'A coverslip is lowered on. You fold filter paper over it and press firmly straight down with your thumb.' : m === 'slide' ? 'A coverslip is lowered on. You press down and the coverslip slides sideways.' : 'A coverslip is rested on top of the root tip. You do not press on it.'; }
    };
    function doStep(s) {
      if (phase !== 'prep') return;
      if (has(s)) { b.note('You have already done that step on this root tip. Choose the next step, or start the slide again.', 'gold'); return; }
      if (s !== 'cut' && !has('cut')) { b.note('There is no piece of root to work with yet. Cut the root first.', 'bad'); return; }
      if (has('squash')) { b.note('The root tip is already under the coverslip. Put the slide under the microscope, or start the slide again to change the method.', 'gold'); return; }
      var from = piece ? [piece.x, piece.y] : SPOT.start, to = SPOT[s];
      steps.push(s);
      if (s === 'stain') piece.stained = cStain(); else if (piece && piece.stained && (s === 'acid' || s === 'rinse')) piece.faded = true;
      if (!piece) piece = { x: from[0], y: from[1], stained: '', faded: false };
      piece.squash = s === 'squash' ? cSquash() : ''; piece.cut = cCut();
      b.tween(650, function (k) { k = k * k * (3 - 2 * k); piece.x = from[0] + (to[0] - from[0]) * k; piece.y = from[1] + (to[1] - from[1]) * k - Math.sin(k * 3.1416) * 34; });
      b.note('Step ' + steps.length + ': ' + STEPNOTE[s](), '');
      lockPrep();
    }
    function lockPrep() { cCut.disable(has('cut')); cStain.disable(has('stain')); cSquash.disable(has('squash')); }
    function clearPrep() { steps = []; piece = null; lockPrep(); }
    var prepBtns = [
      b.action('Add the stain', function () { doStep('stain'); }, { id: 'do-stain' }),
      b.action('Cut the root', function () { doStep('cut'); }, { id: 'do-cut' }),
      b.action('Rinse in cold water', function () { doStep('rinse'); }, { id: 'do-rinse' }),
      b.action('Squash under a coverslip', function () { doStep('squash'); }, { id: 'do-squash' }),
      b.action('Warm in acid at 60 °C', function () { doStep('acid'); }, { id: 'do-acid' }),
      b.action('Start the slide again', function () { clearPrep(); b.note('A fresh root is ready. Choose your first step.', ''); }, { id: 'restart' }),
      b.action('Put the slide under the microscope', function () { view(); }, { gold: true, id: 'view' })
    ];
    function view() {
      if (!has('cut')) { b.note('There is nothing to look at yet. Cut a piece of root and prepare it first.', 'bad'); return; }
      if (!has('squash')) { b.note('The piece of root is not on a slide under a coverslip yet. Finish the preparation first.', 'bad'); return; }
      var iA = steps.indexOf('acid'), iR = steps.indexOf('rinse'), iS = steps.indexOf('stain'), msgs = [], fault = '', m = cSquash();
      slide = { cut: cCut(), stain: iS < 0 ? 'none' : cStain(), pale: false, fault: '', bad: false };
      if (iA < 0) { fault = 'clump'; msgs.push('<b>The cells are still stuck together in a thick clump.</b> You did not warm the root tip in hydrochloric acid. The acid breaks down the middle lamella that holds the cell walls together, so that the cells can be spread out.'); }
      if (m === 'slide') { fault = fault || 'smear'; msgs.push('<b>The cells are rolled up, torn and smeared.</b> The coverslip slid sideways when you pressed. Press straight down so the cells spread without being damaged.'); }
      if (m === 'gentle') { fault = fault || 'layers'; msgs.push('<b>The cells lie on top of one another in several layers.</b> You did not press on the coverslip. Firm pressure spreads the cells into a single layer so that light passes through each cell.'); }
      if (iS < 0) msgs.push('<b>The chromosomes cannot be seen.</b> You did not stain the root tip. Unstained cells are almost transparent: the stain binds to the DNA in the chromosomes and makes them show up.');
      else if (iA >= 0 && iS < iA) { slide.pale = true; msgs.push('<b>The chromosomes are too pale to identify.</b> You stained before the acid step, and the warm acid washed most of the stain out again. Stain after the acid and the rinse.'); }
      else if (iA >= 0 && (iR < iA || iR > iS)) { slide.pale = true; msgs.push('<b>The chromosomes are too pale to identify.</b> The acid was not rinsed off before the stain was added, so the stain did not bind well. Rinse the root tip in water between the acid and the stain.'); }
      slide.fault = fault; slide.bad = !!msgs.length;
      viewed = true; fieldNo = maxField(); cRegion.set('tip');
      setPhase('scope'); newField(false);
      if (slide.bad) b.note(msgs.join('<br>') + '<br>You cannot count the stages on this slide. Make a new slide.', 'bad');
      else if (slide.cut === 'far') b.note('The slide is clear, but look at the cells: they are long, with large vacuoles, and <b>none of them is dividing</b>. This piece came from too far behind the tip. Mitosis only happens in the meristem, within about 2 mm of the tip. You can count a field of view to record this, then make a new slide from the tip.', 'gold');
      else b.note('A good slide: a single layer of separate, stained cells. Click a cell that is completely inside the field of view and choose its stage. (Keyboard: I, P, M, A or T.)', 'ok');
    }
    function drawPrep(g) {
      var pal = STAIN[cStain()], benchY = 320, done = function (s) { return steps.indexOf(s) + 1; }, i;
      A.label(g, 'Preparing a root tip squash', 20, 24, { color: C.ink, bold: true, size: 14 });
      A.label(g, steps.length ? 'Your order so far: ' + steps.map(function (s) { return { cut: 'cut', acid: 'acid', rinse: 'rinse', stain: 'stain', squash: 'squash' }[s]; }).join(' → ') : 'Choose the steps in the order you would do them.', 20, 46, { size: 12 });
      g.save(); g.translate(0, -44);
      A.rect(g, 14, benchY, 612, 6, C.wood);
      /* 1 garlic clove with roots in water */
      A.beaker(g, 44, 216, 68, 104, { level: 0.74 });
      g.save(); g.strokeStyle = '#efe9da'; g.lineWidth = 2;
      for (i = 0; i < 5; i++) { var rx = 60 + i * 9, cutThis = i === 2 && has('cut'), len = cutThis ? (cCut() === 'tip' ? 68 : 38) : 78 - Math.abs(i - 2) * 7; g.beginPath(); g.moveTo(rx, 210); g.quadraticCurveTo(rx + (i - 2) * 3 + 3, 210 + len / 2, rx + (i - 2) * 2, 210 + len); g.stroke(); }
      g.fillStyle = '#ece3c8'; g.strokeStyle = '#b9a97f'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(78, 150); g.bezierCurveTo(118, 176, 112, 214, 78, 214); g.bezierCurveTo(44, 214, 38, 176, 78, 150); g.fill(); g.stroke(); g.restore();
      A.label(g, 'garlic clove', 78, 138, { align: 'center', size: 11 });
      if (!has('cut')) { var cy = cCut() === 'tip' ? 278 : 248; A.line(g, [[70, cy], [92, cy]], C.gold, 1.4, [3, 3]); A.leader(g, 'cut here', 124, cy - 22, 93, cy, { color: C.gold, size: 11 }); }
      A.rect(g, 106, 314, 46, 6, '#e9edf0', null, 2); A.label(g, 'tile', 129, 332, { align: 'center', size: 10 });
      /* 2 acid in a water bath */
      A.beaker(g, 166, 232, 92, 88, { level: 0.72, liquid: 'rgba(255,150,100,.16)' });
      A.tube(g, 196, 204, 18, 98, { level: 0.5, liquid: 'rgba(214,232,130,.34)' });
      A.thermometer(g, 238, 198, 110, { t: 60, min: 0, max: 100 });
      A.label(g, 'water bath at 60 °C', 212, 190, { align: 'center', size: 11 }); A.leader(g, 'HCl', 176, 216, 198, 262, { size: 11 });
      /* 3 rinse */
      g.save(); g.fillStyle = C.water; g.beginPath(); g.moveTo(300, 302); g.quadraticCurveTo(330, 328, 360, 302); g.closePath(); g.fill(); g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(294, 296); g.quadraticCurveTo(330, 336, 366, 296); g.stroke(); g.restore();
      A.label(g, 'cold water', 330, 280, { align: 'center', size: 11 });
      /* 4 stain */
      A.rect(g, 420, 310, 70, 6, 'rgba(200,228,255,.35)', C.glass, 1);
      A.rect(g, 494, 262, 26, 58, pal.bottle, 'rgba(255,255,255,.3)', 4); A.rect(g, 501, 250, 12, 13, C.dark, 'rgba(255,255,255,.3)', 2);
      A.label(g, pal.name, 520, 240, { align: 'right', size: 11 });
      if (has('stain')) { g.save(); g.globalAlpha = 0.7; A.drop(g, 452, 304, pal.bottle); g.restore(); }
      /* 5 squash */
      A.rect(g, 538, 310, 70, 6, 'rgba(200,228,255,.35)', C.glass, 1);
      if (has('squash')) {
        var m = cSquash(); A.rect(g, 554, 304, 38, 3, 'rgba(255,255,255,.55)');
        if (m !== 'gentle') { A.rect(g, 546, 296, 54, 6, '#f1efe6', null, 2); A.arrow(g, 573, 236, 573, 292, C.gold, 2); if (m === 'slide') A.arrow(g, 580, 286, 612, 286, C.bad, 2); }
        A.label(g, m === 'firm' ? 'filter paper, press down' : m === 'slide' ? 'coverslip slides' : 'coverslip, no pressure', 560, 224, { align: 'center', size: 11, color: m === 'firm' ? C.dim : C.bad });
      } else A.label(g, 'slide and coverslip', 573, 286, { align: 'center', size: 11 });
      /* the piece of root */
      if (piece) {
        var col = piece.stained ? STAIN[piece.stained].bottle : '#f2ecd9', sq = has('squash') && piece.squash !== 'gentle';
        g.save(); g.globalAlpha = piece.stained && piece.faded ? 0.45 : 1; g.fillStyle = col; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath();
        if (sq) g.ellipse(piece.x, piece.y + 2, 13, 2, 0, 0, 6.2832); else { g.moveTo(piece.x - 9, piece.y - 2.5); g.lineTo(piece.x + 5, piece.y - 2.5); g.quadraticCurveTo(piece.x + 11, piece.y, piece.x + 5, piece.y + 2.5); g.lineTo(piece.x - 9, piece.y + 2.5); g.closePath(); }
        g.fill(); g.globalAlpha = 1; g.stroke(); g.restore();
      }
      /* the order chosen */
      ['cut', 'acid', 'rinse', 'stain', 'squash'].forEach(function (s, k) {
        var x = [78, 212, 330, 462, 573][k], n = done(s);
        A.circle(g, x, 356, 12, n ? C.gold : null, n ? null : C.faint);
        A.label(g, n ? String(n) : '?', x, 357, { align: 'center', bold: true, size: 12, color: n ? '#0b0e12' : C.faint });
        A.label(g, ['Cut the root', 'Warm in acid', 'Rinse', 'Stain', 'Squash'][k], x, 384, { align: 'center', size: 11, color: n ? C.ink : C.dim });
      });
      A.label(g, viewed ? 'Change the method, then prepare the next slide.' : 'The numbers show the order you chose. The microscope shows whether it worked.', 320, 416, { align: 'center', size: 11 });
      g.restore();
    }

    /* ---------------- part 2: the field of view ---------------- */
    function maxField() { var n = 0; b.rows().forEach(function (r) { if (r.n > n) n = r.n; }); return n; }
    function zoneOf() { return slide.cut === 'far' ? 'far' : cRegion(); }
    function makeField(zone) {
      var r = rng(Math.floor(Math.random() * 2147483647)), cells = [], sp = zone === 'tip' ? { cw: 50, h0: 41, h1: 55, mi: miNear } : zone === 'back' ? { cw: 56, h0: 62, h1: 90, mi: miNear * 0.3 } : { cw: 70, h0: 120, h1: 180, mi: 0 };
      var tilt = (r() - 0.5) * 0.9, ct = Math.cos(tilt), st = Math.sin(tilt), x, y, w, h, s, u, v;
      for (x = -R - sp.cw * 1.5; x < R + sp.cw; x += w + (r() < 0.3 ? r() * 6 : 0)) {
        w = sp.cw * (0.9 + r() * 0.2);
        for (y = -R - sp.h1 - r() * sp.h1; y < R + sp.h1; y += h) {
          u = r(); s = 'I';
          if (u < sp.mi * 1.7) { v = r(); s = v < SPLIT.P ? 'P' : v < SPLIT.P + SPLIT.M ? 'M' : v < 1 - SPLIT.T ? 'A' : 'T'; }
          h = (sp.h0 + r() * (sp.h1 - sp.h0)) * (s === 'I' ? 1 : zone !== 'tip' ? 1.05 : s === 'T' ? 1.34 : s === 'A' ? 1.24 : 1.14);
          var lx = x + w / 2 + (r() - 0.5) * 3, ly = y + h / 2;
          var c = { x: lx * ct - ly * st, y: lx * st + ly * ct, w: w - 3.5, h: h - 3.5, a: tilt + (r() - 0.5) * 0.16, s: s, tone: 0.8 + r() * 0.3, zone: zone, seed: Math.floor(r() * 2147483647), late: r() < 0.55, prog: r(), lab: '', tries: 0, first: null, told: false };
          var ca = Math.cos(c.a), sa = Math.sin(c.a), far = 0;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { var px = c.x + q[0] * c.w / 2 * ca - q[1] * c.h / 2 * sa, py = c.y + q[0] * c.w / 2 * sa + q[1] * c.h / 2 * ca; far = Math.max(far, Math.sqrt(px * px + py * py)); });
          c.inside = far < R - 3;
          if (Math.sqrt(c.x * c.x + c.y * c.y) < R + Math.max(c.w, c.h)) cells.push(c);
        }
      }
      /* the number of dividing cells in view follows the mitotic index of this part of the root, with a little chance variation */
      var ins = cells.filter(function (q) { return q.inside; }), div = ins.filter(function (q) { return q.s !== 'I'; }), want = Math.max(0, ins.length * sp.mi + b.noise(zone === 'tip' ? 1 : 0.4)), k = Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0);
      while (div.length > k) div.splice(Math.floor(Math.random() * div.length), 1)[0].s = 'I';
      for (var guard = 0; div.length < k && guard < 200; guard++) { var q = ins[Math.floor(Math.random() * ins.length)]; if (q.s === 'I') { v = Math.random(); q.s = v < SPLIT.P ? 'P' : v < SPLIT.P + SPLIT.M ? 'M' : v < 1 - SPLIT.T ? 'A' : 'T'; div.push(q); } }
      cells.forEach(function (q) { if (!q.inside && q.s !== 'I' && Math.random() > 1 / 1.7) q.s = 'I'; });
      return { zone: zone, cells: cells, n: ins.length, map: zone === 'tip' ? 0.13 + Math.random() * 0.1 : zone === 'back' ? 0.56 + Math.random() * 0.16 : 0.5 };
    }
    function newField(slideIt) {
      if (!slide) return;
      hidePop(); sel = -1; recorded = false;
      var old = field, f = makeField(zoneOf()), tries = 0;
      while ((f.n < (f.zone === 'tip' ? 26 : 5)) && tries++ < 20) f = makeField(zoneOf());
      field = f; fieldNo = maxField() + 1;
      if (slideIt && old) { prev = old; slideK = 0; b.tween(520, function (k) { slideK = k * k * (3 - 2 * k); }, function () { prev = null; slideK = 1; }); } else { prev = null; slideK = 1; }
      counts(); b.redraw();
    }
    function counts() {
      var n = 0, lab = 0, right = 0, wrong = 0;
      if (field && slide && !slide.bad) field.cells.forEach(function (c) { if (!c.inside) return; n++; if (c.lab) { lab++; if (c.first) right++; if (c.lab !== c.s) wrong++; } });
      rdLab.set(n ? lab + ' of ' + n : '–'); rdRight.set(lab ? right + ' of ' + lab : '–');
      return { n: n, lab: lab, right: right, wrong: wrong };
    }
    function cellAt(x, y) {
      var best = -1, bd = 1e9;
      field.cells.forEach(function (c, i) { var dx = x - CX - c.x, dy = y - CY - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca; if (Math.abs(lx) <= c.w / 2 + 1 && Math.abs(ly) <= c.h / 2 + 1) { var d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } });
      return best;
    }
    function label(s) {
      if (sel < 0 || !field || recorded) return;
      var c = field.cells[sel]; hidePop();
      c.lab = s; c.tries++;
      if (c.first === null) c.first = s === c.s;
      if (s === c.s) b.note('Correct: ' + NAME[s] + '.', 'ok');
      else if (!c.told) { c.told = true; b.note('<b>Not ' + NAME[s] + '.</b> ' + FEAT[s] + ' ' + HERE[c.s] + ' Click the cell and try again.', 'bad'); }
      else b.note('<b>This cell is in ' + NAME[c.s] + '.</b> ' + FEAT[c.s] + ' Click the cell and correct your label.', 'bad');
      sel = -1; counts(); b.redraw();
    }
    /* the stage picker: a small box of buttons placed beside the cell that was clicked */
    var pop = document.createElement('div');
    pop.style.cssText = 'position:absolute;z-index:6;display:none;gap:4px;padding:7px;border-radius:12px;background:#12161c;border:1px solid rgba(255,255,255,.28);box-shadow:0 10px 28px rgba(0,0,0,.6);width:128px';
    pop.setAttribute('role', 'group'); pop.setAttribute('aria-label', 'Stage of the selected cell');
    pop.innerHTML = '<span style="font-size:.7rem;color:#8b939c;font-weight:700;letter-spacing:.04em">THIS CELL IS IN</span>' + ORDER.map(function (s) { return '<button type="button" class="btn sm" data-s="' + s + '" style="justify-content:flex-start;width:100%">' + CAP[s] + '</button>'; }).join('');
    stageBox.style.position = 'relative'; stageBox.appendChild(pop);
    pop.addEventListener('click', function (e) { var t = e.target.closest('[data-s]'); if (t) label(t.getAttribute('data-s')); });
    function hidePop() { pop.style.display = 'none'; }
    function showPop(c) {
      var k = cv.clientWidth / SW, pw = 128, half = Math.max(c.w, c.h) / 2 * k;
      pop.style.display = 'grid';
      Array.prototype.forEach.call(pop.querySelectorAll('[data-s]'), function (bt) { bt.className = 'btn sm' + (bt.getAttribute('data-s') === c.lab ? ' gold' : ''); });
      var ph = pop.offsetHeight || 190, px = cv.offsetLeft + (CX + c.x) * k, py = cv.offsetTop + (CY + c.y) * k;
      var left = px + half + 8; if (left + pw > cv.offsetLeft + cv.clientWidth - 2) left = px - half - 8 - pw;
      left = Math.max(cv.offsetLeft + 2, Math.min(left, cv.offsetLeft + cv.clientWidth - pw - 2));
      pop.style.left = left + 'px'; pop.style.top = Math.max(cv.offsetTop + 2, Math.min(py - ph / 2, cv.offsetTop + cv.clientHeight - ph - 2)) + 'px';
    }
    function onKey(e) {
      if (!pop.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (sel < 0 || pop.style.display === 'none' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
      var s = String(e.key || '').toUpperCase(); if (s === 'ESCAPE') { sel = -1; hidePop(); b.redraw(); return; }
      if (ORDER.indexOf(s) >= 0) { e.preventDefault(); label(s); }
    }
    document.addEventListener('keydown', onKey);
    b.onPointer(function (x, y, kind) {
      if (kind !== 'down' || phase !== 'scope' || !field || !slide || prev) return;
      if (slide.bad) { b.note('The cells on this slide cannot be identified. Make a new slide and correct the method.', 'bad'); return; }
      if (recorded) { b.note('This field of view is recorded. Move the slide to count a new one.', 'gold'); return; }
      var i = cellAt(x, y);
      if (i < 0) { sel = -1; hidePop(); return; }
      if (!field.cells[i].inside) { sel = -1; hidePop(); b.note('That cell is cut off by the edge of the field of view. Count only cells that are completely inside it.', 'gold'); return; }
      sel = i; showPop(field.cells[i]);
    });

    function paintCells(g, f, dx) {
      var pal = STAIN[slide.stain], lay = slide.fault === 'clump' ? [[0, 0, 0], [17, -11, 0.5], [-13, 15, -0.4], [6, 21, 1.1]] : slide.fault === 'layers' ? [[0, 0, 0], [19, 13, 0.6]] : [[0, 0, 0]];
      lay.forEach(function (o, li) {
        g.save(); g.translate(dx + o[0], o[1]); g.rotate(o[2]);
        if (slide.fault === 'smear') g.transform(1.5, 0, 1.25, 0.8, 0, 0);
        if (li) g.globalAlpha = 0.8;
        f.cells.forEach(function (c) { g.save(); if (li) g.globalAlpha = 0.8; drawCell(g, c, pal, slide.pale); g.restore(); });
        g.restore();
      });
      if (slide.fault === 'clump' || slide.fault === 'layers') { g.save(); g.globalAlpha = slide.fault === 'clump' ? 0.3 : 0.12; g.fillStyle = slide.stain === 'none' ? '#77786c' : pal.chr; g.beginPath(); g.ellipse(dx + 10, -6, R * 0.86, R * 0.74, 0.4, 0, 6.2832); g.fill(); g.restore(); }
    }
    function drawScope(g) {
      var pal = STAIN[slide.stain], gr = g.createRadialGradient(CX, CY, R * 0.25, CX, CY, R);
      gr.addColorStop(0, pal.bg0); gr.addColorStop(0.8, pal.bg1); gr.addColorStop(1, pal.bg2);
      A.circle(g, CX, CY, R + 7, '#000');
      g.save(); g.beginPath(); g.arc(CX, CY, R, 0, 6.2832); g.clip();
      g.fillStyle = gr; g.fillRect(CX - R, CY - R, 2 * R, 2 * R);
      g.translate(CX, CY);
      if (prev) { paintCells(g, prev, -slideK * 2.3 * R); paintCells(g, field, (1 - slideK) * 2.3 * R); } else paintCells(g, field, 0);
      g.restore();
      g.save(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(CX, CY, R - 1, 0, 6.2832); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.beginPath(); g.arc(CX, CY, R + 7, 0, 6.2832); g.stroke(); g.restore();
      /* the student's labels */
      if (!prev && !slide.bad) field.cells.forEach(function (c, i) {
        if (!c.inside || (!c.lab && i !== sel)) return;
        var ok = c.lab === c.s, ca = Math.cos(c.a), sa = Math.sin(c.a), col = i === sel ? SELC : ok ? OKC : BADC;
        g.save(); g.translate(CX + c.x, CY + c.y); g.rotate(c.a);
        if (i === sel || !ok) { g.strokeStyle = col; g.lineWidth = 2.6; if (i === sel) g.setLineDash([5, 4]); g.strokeRect(-c.w / 2 - 1, -c.h / 2 - 1, c.w + 2, c.h + 2); }
        g.restore();
        if (c.lab) { var bx = CX + c.x + (-c.w / 2 + 8) * ca - (-c.h / 2 + 8) * sa, by = CY + c.y + (-c.w / 2 + 8) * sa + (-c.h / 2 + 8) * ca; A.circle(g, bx, by, 7.5, ok ? OKC : BADC, 'rgba(255,255,255,.85)'); A.label(g, c.lab, bx, by + 0.5, { align: 'center', bold: true, size: 9.5, color: '#fff' }); }
      });
      drawPanel(g);
    }
    function drawPanel(g) {
      var x0 = tall ? 16 : 440, y0 = tall ? 448 : 28, tx = tall ? 232 : 440, ty = tall ? 448 : 196, z = field.zone, ml = tall ? 196 : 184, my = y0 + 44;
      A.label(g, 'Root tip squash  ×400', x0, y0, { color: C.ink, bold: true, size: 13 });
      A.label(g, 'Stain: ' + STAIN[slide.stain].name, x0, y0 + 18, { size: 11 });
      /* a map of the piece of root, showing which part is in view */
      g.save(); g.fillStyle = 'rgba(236,227,200,.22)'; g.strokeStyle = C.dim; g.lineWidth = 1.2; g.beginPath();
      g.moveTo(x0 + ml, my - 13); g.lineTo(x0 + 34, my - 13); g.quadraticCurveTo(x0, my - 11, x0, my); g.quadraticCurveTo(x0, my + 11, x0 + 34, my + 13); g.lineTo(x0 + ml, my + 13); g.fill(); g.stroke();
      if (z !== 'far') { g.fillStyle = 'rgba(236,227,200,.4)'; g.beginPath(); g.moveTo(x0 + 16, my - 13.5); g.quadraticCurveTo(x0 - 3, my - 12, x0 - 3, my); g.quadraticCurveTo(x0 - 3, my + 12, x0 + 16, my + 13.5); g.quadraticCurveTo(x0 + 9, my, x0 + 16, my - 13.5); g.fill(); g.stroke(); }
      g.restore();
      A.circle(g, x0 + ml * field.map, my, 7, null, C.gold); A.circle(g, x0 + ml * field.map, my, 2, C.gold);
      if (z === 'far') A.label(g, 'piece cut 20 mm behind the tip', x0, my + 28, { size: 10.5 });
      else { A.label(g, 'tip: cells dividing', x0, my + 28, { size: 10.5, color: z === 'tip' ? C.gold : C.dim }); A.label(g, 'cells elongating', x0 + ml, my + 28, { size: 10.5, align: 'right', color: z === 'back' ? C.gold : C.dim }); }
      A.label(g, 'gold ring: the part in view', x0, my + 46, { size: 10.5, color: C.gold });
      if (slide.bad) { A.label(g, 'This slide cannot be used.\nMake a new slide.', tx, ty + 6, { color: C.bad, bold: true, size: 12.5 }); return; }
      var k = counts();
      A.label(g, 'Field of view ' + fieldNo + (recorded ? ' (recorded)' : ''), tx, ty, { color: C.ink, bold: true, size: 12.5 });
      A.label(g, k.lab + ' of ' + k.n + ' cells labelled', tx, ty + 20, { size: 11.5, color: k.lab === k.n ? C.ok : C.dim });
      A.circle(g, tx + 7, ty + 44, 7, OKC); A.label(g, 'label correct', tx + 20, ty + 44, { size: 11 });
      A.circle(g, tx + 7, ty + 64, 7, BADC); A.label(g, 'look again', tx + 20, ty + 64, { size: 11 });
      A.label(g, 'Count only cells that are\ncompletely inside the circle.', tx, ty + 90, { size: 11 });
    }

    /* ---------------- buttons for the microscope ---------------- */
    var restBt = b.action('The rest are in interphase', function () {
      if (!field || recorded || slide.bad) return;
      var n = 0, miss = 0; hidePop(); sel = -1;
      field.cells.forEach(function (c) { if (c.inside && !c.lab) { c.lab = 'I'; c.tries++; c.first = c.s === 'I'; n++; if (c.s !== 'I') miss++; } });
      if (!n) b.note('Every cell in this field of view already has a label.', 'gold');
      else if (miss) b.note('<b>' + miss + ' of the cells you counted as interphase ' + (miss === 1 ? 'is' : 'are') + ' dividing.</b> ' + (miss === 1 ? 'It is' : 'They are') + ' outlined in red. Click ' + (miss === 1 ? 'it' : 'each one') + ' and label it again. ' + FEAT.I, 'bad');
      else b.note('Correct: all ' + n + ' of those cells are in interphase.', 'ok');
      counts();
    }, { id: 'rest' });
    var recBt = b.action('Record this field of view', function () {
      if (!field || slide.bad) return;
      if (recorded) { b.note('This field of view is already in the table. Move the slide to count a new one.', 'gold'); return; }
      var k = counts(), row = { I: 0, P: 0, M: 0, A: 0, T: 0 };
      if (k.lab < k.n) { b.note('Label every cell first: ' + (k.n - k.lab) + ' of the ' + k.n + ' cells inside the field of view ' + (k.n - k.lab === 1 ? 'has' : 'have') + ' no label yet.', 'bad'); return; }
      if (k.wrong) { b.note(k.wrong + ' label' + (k.wrong === 1 ? ' is' : 's are') + ' still wrong (outlined in red). Correct ' + (k.wrong === 1 ? 'it' : 'them') + ' before you record the counts.', 'bad'); return; }
      field.cells.forEach(function (c) { if (c.inside) row[c.lab]++; });
      row.n = fieldNo; row.reg = REGION[field.zone]; row.rk = field.zone; row.ok = k.right; row.tm = (field.zone === 'tip' ? miNear : field.zone === 'back' ? miNear * 0.3 : 0) * 100;
      if (b.record(row)) { recorded = true; hidePop(); sel = -1; b.note('Field of view ' + row.n + ' recorded: ' + k.n + ' cells, ' + (k.n - row.I) + ' in mitosis. You were right first time on ' + k.right + ' of ' + k.n + '. Move the slide to count another field of view.', 'ok'); }
    }, { gold: true, id: 'record' });
    var moveBt = b.action('Move the slide', function () { if (prev) return; newField(true); b.note('A new field of view. Label every cell that is completely inside it.', ''); }, { id: 'move' });
    var remakeBt = b.action('Make a new slide', function () { clearPrep(); setPhase('prep'); b.note(b.rows().length ? 'Your counts are still in the table. Prepare the next slide.' : 'A fresh root is ready. Choose the steps in the order you think is right.', ''); }, { id: 'remake' });
    function setPhase(p) {
      phase = p; hidePop(); sel = -1;
      var scope = p === 'scope', good = scope && slide && !slide.bad;
      prepBtns.forEach(function (e) { show(e, !scope); });
      [cCut, cStain, cSquash].forEach(function (c) { show(c.el.parentNode, !scope); });
      show(cRegion.el.parentNode, good && slide.cut === 'tip'); show(restBt, good); show(recBt, good); show(moveBt, good); show(remakeBt, scope); show(reads, good);
      b.stageSize(scope ? SW : 640, scope ? SH : 396); b.redraw();
    }

    b.stageSize(640, 396);
    b.draw(function (g) { if (phase === 'scope' && slide && field) drawScope(g); else drawPrep(g); });

    /* ---------------- results ---------------- */
    function cnt(id, head) { return { id: id, head: head, dp: 0 }; }
    b.table({ title: 'Number of cells in each stage', columns: [
      cnt('n', 'Field of view'), { id: 'reg', head: 'Part of the root', text: true }, cnt('I', 'Interphase'), cnt('P', 'Prophase'), cnt('M', 'Metaphase'), cnt('A', 'Anaphase'), cnt('T', 'Telophase'),
      { id: 'tot', head: 'Total cells', dp: 0, calc: function (r) { return r.I + r.P + r.M + r.A + r.T; } },
      { id: 'mit', head: 'Cells in mitosis', dp: 0, calc: function (r) { return r.P + r.M + r.A + r.T; } },
      { id: 'mi', head: 'Mitotic index / %', dp: 1, calc: function (r) { var t = r.I + r.P + r.M + r.A + r.T; return t ? (r.P + r.M + r.A + r.T) / t * 100 : NaN; } }
    ], empty: 'No counts yet. Prepare a slide, label every cell in the field of view, then record it.' });
    var out = b.panel('Totals, mitotic index and time in each stage');
    function sum(rows) { var s = { I: 0, P: 0, M: 0, A: 0, T: 0, tot: 0, mit: 0, tm: 0, n: rows.length }; rows.forEach(function (r) { ORDER.forEach(function (k) { s[k] += (+r[k] || 0); }); s.tm += (+r.tm || 0) * (+r.tot || 0); }); s.tot = s.I + s.P + s.M + s.A + s.T; s.mit = s.tot - s.I; s.mi = s.tot ? s.mit / s.tot * 100 : NaN; s.tm = s.tot ? s.tm / s.tot : NaN; return s; }
    function hm(hours) { return hours >= 2 ? hours.toFixed(1) + ' h' : Math.round(hours * 60) + ' min'; }
    function analyse(rows) {
      var by = { tip: [], back: [], far: [] }, h = '';
      rows.forEach(function (r) { (by[r.rk] || by.tip).push(r); });
      var t = sum(by.tip), k = sum(by.back), f = sum(by.far);
      if (!rows.length) { out.innerHTML = '<p class="lbResult"><span class="muted">Your totals for each stage appear here when you record a field of view. Count at least three fields of view near the tip.</span></p>'; return; }
      if (t.tot) {
        h += '<div class="lbScroll"><table class="lbTable"><tr><th>Stage (near the tip)</th><th>Cells counted</th><th>% of cells</th><th>Time in a 24 h cycle</th></tr>' +
          ORDER.map(function (s) { return '<tr><td>' + CAP[s] + '</td><td>' + t[s] + '</td><td>' + (t[s] / t.tot * 100).toFixed(1) + '</td><td>' + hm(t[s] / t.tot * 24) + '</td></tr>'; }).join('') +
          '<tr><td><b>Total</b></td><td><b>' + t.tot + '</b></td><td>100.0</td><td>24.0 h</td></tr></table></div>';
        h += '<p class="lbResult">Mitotic index near the tip = cells in mitosis ÷ total cells × 100 = ' + t.mit + ' ÷ ' + t.tot + ' × 100 = <b>' + t.mi.toFixed(1) + '%</b> (from ' + t.n + ' field' + (t.n === 1 ? '' : 's') + ' of view). A count of every cell in this part of the root tip gives ' + t.tm.toFixed(1) + '%.' +
          (t.n < 3 || t.tot < 100 ? ' <span class="muted">You have counted only ' + t.tot + ' cells. Count at least three fields of view (100 cells or more): a small sample gives an unreliable index.</span>' : ' Your value is ' + Math.abs(t.mi - t.tm).toFixed(1) + ' percentage points ' + (t.mi >= t.tm ? 'above' : 'below') + ' it. The difference is a sampling error: you counted ' + t.tot + ' cells out of many thousands, so counting more fields of view brings the two closer.') + '</p>';
        h += '<p class="lbResult">Time in a stage = (cells in that stage ÷ total cells) × 24 h. From your counts, mitosis takes about <b>' + hm(t.mit / t.tot * 24) + '</b> of the 24 hours and interphase about <b>' + hm(t.I / t.tot * 24) + '</b>. ' + (t.mit ? 'The stage with the most cells is the one that lasts longest.' : 'You have not found a dividing cell yet, so the times for the stages of mitosis are still 0.') + ' This method assumes that the cells are not dividing in step with one another.</p>';
      } else h += '<p class="lbResult"><span class="muted">Count fields of view near the tip of a root tip squash to find the mitotic index of the meristem.</span></p>';
      if (k.tot) h += '<p class="lbResult">About 3 mm back from the tip: ' + k.mit + ' ÷ ' + k.tot + ' × 100 = <b>' + k.mi.toFixed(1) + '%</b> (' + k.n + ' field' + (k.n === 1 ? '' : 's') + ' of view; a full count there gives ' + k.tm.toFixed(1) + '%).' + (t.tot ? (k.mi < t.mi ? ' The mitotic index is lower further from the tip. These cells have left the meristem: they have stopped dividing and are getting longer and starting to differentiate.' : ' Your two values are too close to show the difference, because few cells fit in a field of view here. Count more fields of view in both places.') : '') + '</p>';
      else if (t.n >= 3) h += '<p class="lbResult"><span class="muted">Next, choose "Further back" under the microscope and count some fields of view there to compare.</span></p>';
      if (f.tot) h += '<p class="lbResult">Piece cut 20 mm behind the tip: ' + f.mit + ' ÷ ' + f.tot + ' × 100 = <b>' + f.mi.toFixed(1) + '%</b>. No cells divide here. The cells are mature: long, with a large vacuole, and already differentiated.</p>';
      out.innerHTML = h;
    }
    b.conclusion(function (rows) { analyse(rows); return ''; });
    b.work({ intro: 'Use the first row of your table. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'mi', q: 'Mitotic index for the first row of your table', unit: '%', dp: 1, tol: 0.04, abs: 0.2, need: 'Record the cell counts for a field of view first.', answer: function (rows) { var r = rows[0]; return r && isFinite(r.mi) ? r.mi : null; }, how: 'Mitotic index = number of cells in mitosis ÷ total number of cells × 100. Interphase is not part of mitosis.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'It is hard to decide which stage some cells are in.', ok: 1, why: 'Late prophase and early metaphase look alike.' },
        { t: 'One field of view may not represent the whole root tip.', ok: 1, why: 'Dividing cells are concentrated near the tip.' },
        { t: 'Cells overlap in a thick squash.', ok: 1, why: 'Some cells are hidden or counted twice.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'A stain was used.', ok: 0, why: 'The stain is needed to see the chromosomes.' },
        { t: 'A root tip was used.', ok: 0, why: 'Root tips are used because they contain dividing cells.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Count several fields of view and add them together.', ok: 1, why: 'A larger sample gives a more reliable index.' },
        { t: 'Squash the tip gently to a single layer of cells.', ok: 1, why: 'Every cell can be seen and counted once.' },
        { t: 'Always count from the same region of the root.', ok: 1, why: 'The index depends on the distance from the tip.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Count only the cells that are easy to identify.', ok: 0, why: 'Leaving cells out biases the index.' },
        { t: 'Use the low-power objective for the count.', ok: 0, why: 'The stages cannot be told apart at low power.' }
      ] }
    ] });
    b.questions([
      { q: 'Why is the tip of a root used for this practical?', a: 'The tip contains the meristem, a region just behind the root cap where cells divide by mitosis for growth. Many cells there are in mitosis at any one time. Cells further back have stopped dividing.', marks: 2 },
      { q: 'Why is the root tip warmed in hydrochloric acid before it is stained?', a: 'The acid breaks down the middle lamella (the pectin that sticks neighbouring cell walls together). The tissue becomes soft and the cells separate, so that they can be squashed into a single layer.', marks: 2 },
      { q: 'Why is the root tip squashed, and why must the coverslip not slide sideways?', a: 'Squashing spreads the cells into a layer one cell thick, so light can pass through and the chromosomes in each cell can be seen without cells overlapping. Sliding the coverslip rolls the cells over one another and breaks the cells and the chromosomes.', marks: 3 },
      { q: 'What does the stain bind to, and why is a stain needed?', a: 'Acetic orcein and toluidine blue bind to DNA, so they colour the chromosomes (chromatin). Without a stain the cell contents are almost transparent and the chromosomes cannot be seen.', marks: 2 },
      { q: 'Describe how you would recognise each stage of mitosis in a stained cell.', a: 'Prophase: chromosomes have condensed and are visible as separate threads; the nucleolus and then the nuclear envelope disappear. Metaphase: chromosomes lined up on the equator of the cell. Anaphase: chromatids pulled apart to opposite poles, V-shaped with the centromere leading. Telophase: two groups of chromosomes at the poles, nuclear envelopes re-forming and a cell plate forming between them.', marks: 4 },
      { q: 'In a count of 200 cells, 12 were in prophase. The cell cycle takes 24 hours. Estimate how long prophase lasts and state the assumption you made.', a: 'Time = 12 ÷ 200 × 24 = 1.44 hours, about 86 minutes. This assumes the proportion of cells in a stage is the same as the proportion of time spent in it, which is true if the cells divide at random times and all have a 24 hour cycle.', marks: 3 },
      { q: 'Explain why the mitotic index falls as you move further from the root tip.', a: 'Cells are produced in the meristem and are left behind as the tip grows on. Further back they have stopped dividing: they first elongate and then differentiate into specialised cells, so fewer cells, and finally none, are in mitosis.', marks: 2 }
    ]);

    function freshPlant() { var rs = b.rows(), near = rs.filter(function (r) { return r.rk === 'tip' && r.tm > 0; })[0], back = rs.filter(function (r) { return r.rk === 'back' && r.tm > 0; })[0]; miNear = near ? near.tm / 100 : back ? back.tm / 30 : b.rand(0.105, 0.14); }
    b.onReset(function () { slide = null; field = null; prev = null; viewed = false; clearPrep(); miNear = b.rand(0.105, 0.14); setPhase('prep'); b.note('A fresh root is ready. Choose the steps in the order you think is right.', ''); });
    freshPlant(); setPhase('prep');
    if (b.rows().length) b.note('Your earlier counts are still in the table. Prepare a slide to carry on counting.', '');
  }
});
})();
