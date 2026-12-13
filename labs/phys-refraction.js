/* EduVerse lab: refraction through a rectangular block, seen from above on a sheet of paper.
   The student sets the angle of incidence, reads the angle of refraction on a protractor and finds n from
   the gradient of sin i against sin r. A Level adds a semicircular block for the critical angle. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-refraction',
  title: 'Refraction in a glass block',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Practical skills papers: refractive index and critical angle' },
  aim: { o: 'Trace a ray of light through a rectangular block, measure the angles of incidence and refraction, and find the refractive index of the material.', a: 'Find the refractive index of a material from a graph of sin i against sin r, then find it again from the critical angle using a semicircular block.' },
  theory: { o: 'Light slows down when it enters glass, so the ray bends towards the normal. The refractive index is n = sin i ÷ sin r, so a graph of sin i against sin r is a straight line through the origin with gradient n. The ray leaves a parallel-sided block parallel to the ray that went in.', a: 'n₁ sin θ₁ = n₂ sin θ₂. For light entering the block from air, sin i = n sin r, so a graph of sin i against sin r is a straight line through the origin with gradient n. For light leaving the block, the angle of refraction reaches 90° at the critical angle c, where sin c = 1/n. For larger angles there is total internal reflection.' },
  apparatus: { o: ['rectangular glass block, Perspex block or thin-walled tank of water', 'ray box with a single slit, or four optical pins and a cork mat', 'sheet of plain paper', 'protractor', 'sharp pencil and ruler'], a: ['rectangular and semicircular blocks of glass and Perspex, and thin-walled containers of water', 'ray box with a single slit', 'sheet of plain paper', 'protractor', 'sharp pencil and ruler'] },
  method: { o: ['Put the block on the paper and draw round it. Mark the point of incidence and draw the normal there: the dashed line at 90° to the face.', 'Choose the material. Set the angle of incidence i with the slider, or drag the ray box round.', 'The ray is refracted into the block and comes out parallel to the incident ray, shifted sideways by the distance d. With optical pins, P₃ and P₄ are placed so that they line up with the images of P₁ and P₂ seen through the block.', 'Read the angle of refraction r where the refracted ray crosses the protractor. The magnified scale on the right shows the same reading.', 'Record i and r. Repeat for at least five angles of incidence between 10° and 80°. To repeat a reading, trace the ray again.', 'Plot sin i against sin r. The gradient of the straight line is the refractive index n.'], a: ['Put the rectangular block on the paper and draw round it. Mark the point of incidence and draw the normal there.', 'Set the angle of incidence i with the slider, or drag the ray box round. Read the angle of refraction r where the refracted ray crosses the protractor (the magnified scale shows the same reading).', 'Record i and r for at least six angles of incidence between 10° and 80°. To repeat a reading, trace the ray again.', 'Plot sin i against sin r. The gradient of the straight line through the origin is n.', 'Change to the semicircular block. The ray enters through the curved face along a radius, so it is not bent there. It meets the centre of the flat face at the angle of incidence i.', 'Increase i. Record some readings, then change i in steps of 0.5° to find the largest angle that still gives a refracted ray and the smallest angle that gives total internal reflection. The critical angle c lies between them, and n = 1/sin c.'] },
  safety: ['Mark each ray with two small pencil crosses as far apart as possible, then join them with a ruler. Use a thin ray and a sharp pencil.', 'Check that the block has not moved off its outline before you mark a ray.', 'Use a wide range of angles. At small angles an error of 1° is a large fraction of r.', 'A ray box lamp gets hot: do not touch it, and switch it off when it is not needed. The room is darkened, so keep bags and stools out of the way.', 'Handle glass blocks with care and do not use a block with chipped edges.'],
  setup: function (b) {
    var C = b.col, A = b.art, lvA = b.level === 'a', RAD = Math.PI / 180, RAY = '#ffd866';
    var MATS = {
      glass: { n: 1.50, name: 'glass', block: 'glass block', semi: 'semicircular\nglass block', tint: 'rgba(200,228,255,.13)' },
      perspex: { n: 1.49, name: 'Perspex', block: 'Perspex block', semi: 'semicircular\nPerspex block', tint: 'rgba(170,255,235,.11)' },
      water: { n: 1.33, name: 'water', block: 'water in a\nthin-walled tank', semi: 'water in a thin-walled\nsemicircular dish', tint: C.water }
    };
    var mat = 'glass', shape = 'rect', src = 'box', iDeg = 30, st = { r: 0, read: 0, tir: false, R: 0 }, grab = false, dec = null, inc = null;
    b.stageSize(640, 450);

    /* fraction of the light reflected at a boundary (unpolarised light), used for the brightness of the rays */
    function fresnel(n1, n2, ti) { var s = n1 / n2 * Math.sin(ti); if (s >= 1) return 1; var tt = Math.asin(s), c1 = Math.cos(ti), c2 = Math.cos(tt), rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), rp = (n1 * c2 - n2 * c1) / (n1 * c2 + n2 * c1); return (rs * rs + rp * rp) / 2; }
    /* one tracing of the ray: the angle of refraction carries a small random error from marking the ray */
    function trace() {
      var n = MATS[mat].n, sd = src === 'pins' ? 0.6 : 0.4, s;
      if (shape === 'semi') {
        s = n * Math.sin(iDeg * RAD);
        st = { tir: s >= 1, R: fresnel(n, 1, iDeg * RAD), r: s >= 1 ? 90 : iDeg === 0 ? 0 : Math.min(89.5, Math.max(0, Math.asin(s) / RAD + b.noise(sd))) };
      } else st = { tir: false, R: 0, r: iDeg === 0 ? 0 : Math.max(0, Math.asin(Math.sin(iDeg * RAD) / n) / RAD + b.noise(sd)) };
      st.read = Math.round(st.r * 2) / 2;
      advise();
    }
    function advise() {
      var h = '', k = 'gold';
      if (shape === 'semi') {
        if (st.tir) h = 'There is no refracted ray. All the light is reflected inside the block. This is total internal reflection, so i is greater than the critical angle.';
        else if (st.r >= 75) h = 'The refracted ray is close to the flat face and is getting fainter, while the reflected ray is getting brighter. Change i in steps of 0.5° to find the critical angle.';
      } else if (iDeg === 0) h = 'At i = 0° the ray travels along the normal and is not bent. This reading cannot be used to find n.';
      else if (iDeg <= 10) h = 'At small angles an error of 1° is a large fraction of r. Use a wide range of angles, up to 70° or 80°.';
      b.note(h, h ? k : '');
    }
    function setAngle(v) { iDeg = v; trace(); }
    function setShape(v) {
      shape = v === 'semi' ? 'semi' : 'rect'; cI.el.step = shape === 'semi' ? 0.5 : 5;
      if (shape === 'rect') iDeg = Math.round(iDeg / 5) * 5;
      cI.set(iDeg); if (dec) dec.disabled = inc.disabled = shape !== 'semi';
      trace();
    }
    function nudge(dv) { var v = Math.max(0, Math.min(80, Math.round((iDeg + dv) * 2) / 2)); cI.set(v); setAngle(v); }

    var cMat = b.control({ id: 'mat', label: 'Material', type: 'select', options: [['glass', 'Glass'], ['perspex', 'Perspex'], ['water', 'Water (thin-walled tank)']], value: 'glass', onChange: function (v) { mat = MATS[v] ? v : 'glass'; trace(); } });
    var cMode = lvA
      ? b.control({ id: 'shape', label: 'Shape of block', type: 'select', options: [['rect', 'Rectangular block'], ['semi', 'Semicircular block (critical angle)']], value: 'rect', onChange: setShape })
      : b.control({ id: 'src', label: 'How the ray is traced', type: 'select', options: [['box', 'Ray box'], ['pins', 'Optical pins']], value: 'box', onChange: function (v) { src = v === 'pins' ? 'pins' : 'box'; trace(); } });
    var cI = b.control({ id: 'i', label: 'Angle of incidence', type: 'range', min: 0, max: 80, step: 5, value: 30, unit: '°', dp: lvA ? 1 : 0, onChange: setAngle });
    cI.el.parentNode.querySelector('output').style.whiteSpace = 'nowrap';

    /* ---------- drawing ---------- */
    function ray(g, a, c, al) {
      var dx = c[0] - a[0], dy = c[1] - a[1], d = Math.sqrt(dx * dx + dy * dy) || 1, mx = a[0] + dx * 0.56, my = a[1] + dy * 0.56, pencil = src === 'pins' && shape === 'rect', col = pencil ? C.ink : RAY, w = pencil ? 1.2 : 1.8;
      g.save();
      if (!pencil) { g.globalAlpha = 0.16 * al; A.line(g, [a, c], col, 7); }
      g.globalAlpha = al; A.line(g, [a, c], col, w);
      if (d > 40) A.arrow(g, mx - dx / d * 5, my - dy / d * 5, mx + dx / d * 5, my + dy / d * 5, col, w);
      g.restore();
    }
    function rayBox(g, cx, cy, ang) { g.save(); g.translate(cx, cy); g.rotate(ang); A.rect(g, -18, -12, 36, 24, '#1a2028', C.rim, 4); A.circle(g, -5, 0, 5, 'rgba(255,216,102,.9)'); A.rect(g, 15, -5, 3, 10, RAY); g.restore(); }
    function pin(g, x, y, text, ox, oy) { A.circle(g, x, y, 3.5, C.gold, '#fff'); A.label(g, text, x + ox, y + oy, { align: 'center', color: C.gold, size: 11 }); }
    function angleArc(g, P, rad, a0, a1, text, tx, ty) { g.save(); g.strokeStyle = C.teal; g.lineWidth = 1.2; g.beginPath(); g.arc(P[0], P[1], rad, a0, a1); g.stroke(); g.restore(); A.label(g, text, tx, ty, { align: 'center', color: C.teal, bold: true, size: 13 }); }
    /* a protractor centred on the point of incidence with 0° on the normal. full: a whole circle, otherwise the half below the face */
    function protractor(g, cx, cy, R, full) {
      var half, d, sx, sy, len;
      g.save(); g.beginPath();
      if (full) g.arc(cx, cy, R, 0, 6.2832); else { g.arc(cx, cy, R, 0, Math.PI); g.closePath(); }
      g.fillStyle = 'rgba(47,224,205,.05)'; g.fill(); g.strokeStyle = 'rgba(47,224,205,.55)'; g.lineWidth = 1; g.stroke();
      g.strokeStyle = C.ink; g.fillStyle = C.ink; g.font = '8px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (half = 0; half < (full ? 2 : 1); half++) for (d = -90; d <= 90; d++) {
        if (half && Math.abs(d) === 90) continue;
        sx = Math.sin(d * RAD); sy = Math.cos(d * RAD) * (half ? -1 : 1); len = d % 10 === 0 ? 10 : d % 5 === 0 ? 7 : 4;
        g.lineWidth = d % 10 === 0 ? 1.1 : 0.7; g.globalAlpha = d % 5 === 0 ? 0.95 : 0.6;
        g.beginPath(); g.moveTo(cx + sx * R, cy + sy * R); g.lineTo(cx + sx * (R - len), cy + sy * (R - len)); g.stroke();
        if (d % 10 === 0) { g.globalAlpha = 0.9; g.fillText(String(Math.abs(d)), cx + sx * (R - 17), cy + sy * (R - 17) + (!full && Math.abs(d) === 90 ? 6 : 0)); }
      }
      g.restore();
    }
    function scale(g) {
      if (st.tir) { A.label(g, 'No refracted ray:\ntotal internal\nreflection', 580, 140, { align: 'center', color: C.gold, size: 12 }); return; }
      A.zoom(g, 530, 56, { value: st.r, minor: 1, major: 10, unit: '°', title: 'Protractor scale', color: RAY, w: 100, h: 200 });
      A.label(g, 'refracted ray\ncrosses here', 580, 270, { align: 'center', size: 11 });
    }
    function drawRect(g) {
      var P = [230, 170], T = 140, m = MATS[mat], i = iDeg * RAD, r = st.r * RAD, si = Math.sin(i), ci = Math.cos(i), pins = src === 'pins';
      var Q = [P[0] + T * Math.tan(r), P[1] + T], B = [P[0] - 120 * si, P[1] - 120 * ci], E = [Q[0] + 110 * si, Q[1] + 110 * ci];
      A.rect(g, 96, P[1], 404, T, m.tint, C.glass, 3);
      A.label(g, m.block, 493, P[1] + 15, { align: 'right', size: 11 });
      A.label(g, 'air', 493, P[1] - 12, { align: 'right', size: 11 });
      protractor(g, P[0], P[1], 118, false);
      A.line(g, [[P[0], P[1] - 100], [P[0], P[1] + 124]], C.teal, 1, [5, 4]);
      A.label(g, 'normal', P[0] + 6, P[1] - 92, { color: C.teal, size: 11 });
      A.line(g, [[Q[0], Q[1] - 22], [Q[0], Q[1] + 44]], C.teal, 1, [5, 4]);
      if (iDeg >= 10) {
        /* the path the ray would take with no block, and the sideways shift d of the emergent ray */
        var len = Math.min((505 - P[0]) / si, (436 - P[1]) / ci), dd = T * Math.sin(i - r) / Math.cos(r), sN = dd * Math.tan(i) + 12;
        if (P[1] + len * ci < 222) len = (395 - P[0]) / si;
        A.line(g, [P, [P[0] + len * si, P[1] + len * ci]], C.dim, 1, [2, 5]);
        if (iDeg >= 15 && sN <= 96) {
          var s0 = Math.max(46, sN), E1 = [Q[0] + s0 * si, Q[1] + s0 * ci], F1 = [E1[0] + dd * ci, E1[1] - dd * si];
          A.line(g, [E1, F1], C.violet, 1.4);
          A.label(g, 'd', (E1[0] + F1[0]) / 2 + 9 * si, (E1[1] + F1[1]) / 2 + 9 * ci, { align: 'center', color: C.violet, bold: true, size: 12 });
        }
      }
      ray(g, B, P, 1); ray(g, P, Q, 0.9); ray(g, Q, E, 0.85);
      if (pins) {
        pin(g, P[0] - 112 * si, P[1] - 112 * ci, 'P₁', 13 * ci, -13 * si); pin(g, P[0] - 64 * si, P[1] - 64 * ci, 'P₂', 13 * ci, -13 * si);
        pin(g, Q[0] + 40 * si, Q[1] + 40 * ci, 'P₃', -13 * ci, 13 * si); pin(g, Q[0] + 94 * si, Q[1] + 94 * ci, 'P₄', -13 * ci, 13 * si);
        g.save(); g.translate(Q[0] + 120 * si, Q[1] + 120 * ci); g.rotate(Math.atan2(ci, si)); g.strokeStyle = C.ink; g.lineWidth = 1.3; g.beginPath(); g.ellipse(0, 0, 5, 9, 0, 0, 6.2832); g.stroke(); A.circle(g, -2, 0, 2.6, C.ink); g.restore();
        A.label(g, 'eye', Q[0] + 120 * si + 24 * ci, Q[1] + 120 * ci - 22 * si, { align: 'center', size: 11 });
      } else {
        rayBox(g, P[0] - 138 * si, P[1] - 138 * ci, Math.atan2(ci, si));
        A.label(g, 'ray box', P[0] - 138 * si + 24 * ci, P[1] - 138 * ci - 24 * si, { size: 11 });
        if (iDeg <= 70) A.label(g, 'incident ray', P[0] - 92 * si - 12 * ci, P[1] - 92 * ci + 12 * si, { align: 'right', size: 11 });
        else A.label(g, 'incident ray', P[0] - 72 * si + 17 * ci, P[1] - 72 * ci - 17 * si, { align: 'center', size: 11 });
        A.label(g, 'emergent ray', Q[0] + 121 * si, Q[1] + 121 * ci, { align: si > 0.35 ? 'left' : 'center', size: 11 });
      }
      A.label(g, 'refracted ray', Q[0] - 14, Q[1] - 9, { align: 'right', size: 11 });
      if (iDeg >= 5) angleArc(g, P, 30, -Math.PI / 2 - i, -Math.PI / 2, 'i', P[0] - 43 * Math.sin(i / 2), P[1] - 43 * Math.cos(i / 2));
      if (st.r >= 3) angleArc(g, P, 44, Math.PI / 2 - r, Math.PI / 2, 'r', P[0] + 57 * Math.sin(r / 2), P[1] + 57 * Math.cos(r / 2));
      scale(g);
    }
    function drawSemi(g) {
      var P = [250, 215], Rb = 96, m = MATS[mat], i = iDeg * RAD, r = st.r * RAD, si = Math.sin(i), ci = Math.cos(i), sr = Math.sin(r), cr = Math.cos(r);
      protractor(g, P[0], P[1], 130, true);
      g.save(); g.beginPath(); g.arc(P[0], P[1], Rb, 0, Math.PI); g.closePath(); g.fillStyle = m.tint; g.fill(); g.strokeStyle = C.glass; g.lineWidth = 1.6; g.stroke(); g.restore();
      A.line(g, [[P[0], P[1] - 150], [P[0], P[1] + 150]], C.teal, 1, [5, 4]);
      A.label(g, 'normal', P[0] - 6, P[1] - 146, { align: 'right', color: C.teal, size: 11 });
      A.label(g, 'flat face', P[0] - 138, P[1] - 9, { align: 'right', size: 11 });
      A.label(g, 'air', P[0] - 138, P[1] - 60, { align: 'right', size: 11 });
      A.leader(g, m.semi, 392, 404, P[0] + Rb * 0.5, P[1] + Rb * 0.866, { size: 11 });
      ray(g, [P[0] - 165 * si, P[1] + 165 * ci], P, 1);
      ray(g, P, [P[0] + 160 * si, P[1] + 160 * ci], 0.1 + 0.9 * st.R);
      if (!st.tir) ray(g, P, [P[0] + 160 * sr, P[1] - 160 * cr], 0.12 + 0.88 * (1 - st.R));
      rayBox(g, P[0] - 183 * si, P[1] + 183 * ci, Math.atan2(-ci, si));
      A.label(g, 'ray box', P[0] - 183 * si + 24 * ci, P[1] + 183 * ci + 24 * si, { size: 11 });
      if (iDeg >= 12) A.label(g, 'reflected ray', P[0] + 172 * si, P[1] + 172 * ci, { align: si > 0.35 ? 'left' : 'center', size: 11 });
      if (!st.tir) A.label(g, 'refracted ray', P[0] + 172 * sr, P[1] - 172 * cr, { align: sr > 0.35 ? 'left' : 'center', size: 11 });
      if (iDeg >= 5) angleArc(g, P, 30, Math.PI / 2, Math.PI / 2 + i, 'i', P[0] - 43 * Math.sin(i / 2), P[1] + 43 * Math.cos(i / 2));
      if (!st.tir && st.r >= 5) angleArc(g, P, 40, -Math.PI / 2, -Math.PI / 2 + r, 'r', P[0] + 53 * Math.sin(r / 2), P[1] - 53 * Math.cos(r / 2));
      scale(g);
    }
    trace();
    b.draw(function (g) {
      A.rect(g, 8, 8, 506, 434, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.1)', 6);
      A.label(g, 'plain paper', 16, 432, { size: 10, color: C.faint });
      if (shape === 'semi') drawSemi(g); else drawRect(g);
    });
    /* drag the ray box (or the incident ray) round the point of incidence */
    b.onPointer(function (x, y, kind) {
      var semi = shape === 'semi', px = semi ? 250 : 230, py = semi ? 215 : 170, dx = px - x, dy = semi ? y - py : py - y, a = Math.atan2(dx, dy) / RAD, d = Math.sqrt(dx * dx + dy * dy), step = semi ? 0.5 : 5;
      if (kind === 'up') { grab = false; return; }
      if (kind === 'down') grab = d > 40 && d < 225 && Math.abs(a - iDeg) < 16;
      if (!grab || kind === 'move') return;
      a = Math.max(0, Math.min(80, Math.round(a / step) * step));
      if (a !== iDeg) { cI.set(a); setAngle(a); }
    });

    b.action(lvA ? 'Record this reading' : 'Record i and r', function () {
      var m = MATS[mat];
      if (shape === 'semi') b.record({ mat: m.name, shape: 'semi', blk: m.name + ', semicircular', i: iDeg, r: st.tir ? null : st.read, obs: st.tir ? 'total internal reflection' : iDeg === 0 ? 'not bent' : 'bent away from the normal' });
      else b.record({ mat: m.name, shape: 'rect', blk: m.name + ', rectangular', i: iDeg, r: st.read, obs: iDeg === 0 ? 'not bent' : 'bent towards the normal' });
    }, { gold: true, id: 'record' });
    b.action('Trace the ray again', function () { trace(); }, { id: 'retrace' });
    if (lvA) {
      dec = b.action('i − 0.5°', function () { nudge(-0.5); }, { id: 'dec' });
      inc = b.action('i + 0.5°', function () { nudge(0.5); }, { id: 'inc' });
      dec.disabled = inc.disabled = true;
    }
    b.onReset(function () { mat = 'glass'; cMat.set('glass'); src = 'box'; shape = 'rect'; cMode.set(lvA ? 'rect' : 'box'); iDeg = 30; setShape('rect'); });

    /* ---------- results ---------- */
    function sinOf(v) { return v == null || v === '' || !isFinite(v) ? NaN : Math.sin(v * RAD); }
    var rCol = { id: 'r', head: lvA ? 'r / °' : 'Angle of refraction r / °', dp: 1, read: { tol: 1, hint: 'Read the scale where the refracted ray crosses it. Each small division is 1°.' } };
    var sCols = [{ id: 'si', head: 'sin i', dp: 3, calc: function (r) { return sinOf(r.i); } }, { id: 'sr', head: 'sin r', dp: 3, calc: function (r) { return sinOf(r.r); } }];
    b.table({ columns: lvA
      ? [{ id: 'blk', head: 'Block', text: true }, { id: 'i', head: 'i / °', dp: 1 }, rCol].concat(sCols, [{ id: 'obs', head: 'Observation', text: true }])
      : [{ id: 'mat', head: 'Material' }, { id: 'i', head: 'Angle of incidence i / °', dp: 0 }, rCol].concat(sCols),
      empty: 'No readings yet. Set the angle of incidence, read the angle of refraction on the protractor, then record the reading.' });
    b.graph({ title: lvA ? 'Graph of sin i against sin r (rectangular block)' : 'Graph of sin i against sin r', x: 'sr', y: 'si', xLabel: 'sin r', yLabel: 'sin i', fit: 'origin', series: 'mat', filter: function (r) { return r.shape !== 'semi'; } });
    if (lvA) b.graph({ title: 'Graph of sin r against sin i (semicircular block, light leaving the block)', x: 'si', y: 'sr', xLabel: 'sin i (in the block)', yLabel: 'sin r (in air)', fit: 'origin', series: 'mat', filter: function (r) { return r.shape === 'semi'; } });
    b.conclusion(function (rows) {
      var out = [];
      function compare(n, acc) { var d = (n - acc) / acc * 100; return 'The accepted value is ' + acc.toFixed(2) + ', so your value is ' + (Math.abs(d) < 0.05 ? 'in agreement with it.' : Math.abs(d).toFixed(1) + '% ' + (d > 0 ? 'above' : 'below') + ' it.'); }
      ['glass', 'perspex', 'water'].forEach(function (key) {
        var m = MATS[key], pts = [], seen = {}, nI = 0, ks = [], out2 = [], seen2 = {}, nS = 0, lo = -1, hi = 999, t = '', f, n, c;
        rows.forEach(function (r) {
          if (r.mat !== m.name) return;
          if (r.shape === 'semi') { if (r.r == null || r.r === '') hi = Math.min(hi, r.i); else { lo = Math.max(lo, r.i); if (r.i > 0 && r.sr > 0) { out2.push({ x: r.si, y: r.sr }); if (!seen2[r.i]) { seen2[r.i] = 1; nS++; } } } return; }
          if (!(r.i > 0) || !(r.sr > 0)) return;
          pts.push({ x: r.sr, y: r.si }); if (r.i >= 30) ks.push(r.si / r.sr); if (!seen[r.i]) { seen[r.i] = 1; nI++; }
        });
        if (nI >= 3) {
          f = b.linfit(pts, true); n = f.m;
          t += 'Gradient of the line of sin i against sin r = <b>' + n.toFixed(2) + '</b>, so the refractive index n = <b>' + n.toFixed(2) + '</b>. ' + compare(n, m.n);
          if (lvA && ks.length >= 3) t += ' For the readings at i = 30° and above, the separate values of sin i ÷ sin r run from ' + Math.min.apply(null, ks).toFixed(2) + ' to ' + Math.max.apply(null, ks).toFixed(2) + ', so the uncertainty in n is about ± ' + ((Math.max.apply(null, ks) - Math.min.apply(null, ks)) / 2).toFixed(2) + '.';
          if (nI < 5) t += ' Take readings at five or more angles for a reliable line.';
        } else if (pts.length) t += 'Record readings at three or more angles of incidence (not 0°) to find n from the gradient.';
        if (lvA && nS >= 3) t += (t ? ' ' : '') + 'Semicircular block: the light is leaving the block, so sin r = n sin i. Gradient of the line of sin r against sin i = <b>' + b.linfit(out2, true).m.toFixed(2) + '</b>, which is the refractive index n.';
        if (lvA && lo >= 0 && hi < 999 && hi > lo) {
          c = (lo + hi) / 2; n = 1 / Math.sin(c * RAD);
          t += (t ? ' ' : '') + 'Critical angle: a refracted ray was still seen at i = ' + lo.toFixed(1) + '° and total internal reflection began at i = ' + hi.toFixed(1) + '°, so the critical angle c = <b>' + c.toFixed(2) + '° ± ' + ((hi - lo) / 2).toFixed(2) + '°</b>. n = 1 ÷ sin c = <b>' + n.toFixed(2) + '</b> ± ' + ((1 / Math.sin(lo * RAD) - 1 / Math.sin(hi * RAD)) / 2).toFixed(2) + '. ' + compare(n, m.n);
          if (hi - lo > 1) t += ' Narrow the gap: change i in steps of 0.5° between these two angles.';
        } else if (lvA && lo > 0) t += (t ? ' ' : '') + 'Semicircular block: keep increasing i until the refracted ray disappears, and record that reading, to find the critical angle.';
        else if (lvA && hi < 999) t += (t ? ' ' : '') + 'Semicircular block: decrease i until a refracted ray appears, and record that reading, to find the critical angle.';
        if (t) out.push('<strong>' + m.name.charAt(0).toUpperCase() + m.name.slice(1) + '.</strong> ' + t);
      });
      return out.length ? out.join('<br><br>') : '<span class="muted">Record readings at three or more angles of incidence. The best-fit line and your value of the refractive index then appear here.</span>';
    });
    b.work({ intro: 'Use your sin i against sin r graph for the rectangular block of the material you used last. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'n', q: 'Refractive index n of the material, from the gradient of sin i against sin r', unit: '', dp: 2, tol: 0.04, need: 'Record two or more angles for the rectangular block first.', answer: function (rows) { var last = rows.filter(function (r) { return r.shape !== 'semi'; }).pop(); if (!last) return null; var f = b.fit('sr', 'si', { origin: true, filter: function (r) { return r.shape !== 'semi' && r.mat === last.mat; } }); return f && f.m > 0 ? f.m : null; }, how: 'n = sin i ÷ sin r, so n is the gradient of the line through the origin.' },
      { id: 'c', q: 'Critical angle of the material, calculated from your n', unit: '°', dp: 1, tol: 0.04, need: 'Record two or more angles for the rectangular block first.', answer: function (rows) { var last = rows.filter(function (r) { return r.shape !== 'semi'; }).pop(); if (!last) return null; var f = b.fit('sr', 'si', { origin: true, filter: function (r) { return r.shape !== 'semi' && r.mat === last.mat; } }); return f && f.m > 1 ? Math.asin(1 / f.m) * 180 / Math.PI : null; }, how: 'sin c = 1 ÷ n, so c = sin⁻¹(1 ÷ n).' },
      { id: 'unc', q: 'Percentage uncertainty in the largest angle of refraction in your table, taking the protractor as ±1°', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record a reading first.', answer: function (rows) { var top = 0; rows.forEach(function (r) { if (r.r > top) top = +r.r; }); return top > 0 ? 1 / top * 100 : null; }, how: 'Percentage uncertainty = (1 ÷ r) × 100. It is smaller for large angles, which is why they are used.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The ray has a width, so it is hard to mark its centre.', ok: 1, why: 'The angle read depends on which edge of the ray is used.' },
        { t: 'The protractor only reads to the nearest degree.', ok: 1, why: '±1° is a large percentage of a small angle.' },
        { t: 'It is hard to draw the normal exactly at 90° to the block.', ok: 1, why: 'Every angle is measured from the normal.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The block is transparent.', ok: 0, why: 'It has to be transparent for the experiment to work.' },
        { t: 'Light travels in straight lines.', ok: 0, why: 'This is why rays can be traced; it is not a limitation.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Use a narrower beam, for example from a laser or a single slit.', ok: 1, why: 'The centre of the ray is easier to mark.' },
        { t: 'Use large angles of incidence.', ok: 1, why: 'The percentage uncertainty in each angle is smaller.' },
        { t: 'Mark the ray with points far apart and join them with a ruler.', ok: 1, why: 'The direction of the ray is drawn more accurately.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a thinner block.', ok: 0, why: 'The refracted ray inside the block would be shorter and harder to measure.' },
        { t: 'Measure the angles from the surface of the block.', ok: 0, why: 'Angles of incidence and refraction are measured from the normal.' }
      ] }
    ] });
    b.questions(lvA ? [
      { q: 'Explain why the ray is not bent when it enters the semicircular block through the curved face.', a: 'The ray is aimed at the centre of the flat face, so it travels along a radius. A radius meets the curved surface at 90°, so the angle of incidence there is 0° and the ray does not change direction (it only slows down).', marks: 2 },
      { q: 'State the two conditions needed for total internal reflection.', a: 'The light must be travelling in the material with the higher refractive index towards a material with a lower refractive index (for example from glass towards air), and the angle of incidence must be greater than the critical angle.', marks: 2 },
      { q: 'The protractor can be read to ± 1°. Compare the percentage uncertainty in r when r is 13° and when r is 39°, and say what this means for the experiment.', a: 'At 13° the percentage uncertainty is 1/13 × 100 = 8%. At 39° it is 1/39 × 100 = 3%. Readings at small angles are much less reliable, so use large angles of incidence and take n from the gradient of the graph, which gives most weight to the points far from the origin.', marks: 3 },
      { q: 'The refractive index of a glass is 1.50. Calculate the speed of light in the glass and the critical angle for a glass–air boundary. (c = 3.00 × 10⁸ m s⁻¹)', a: 'v = c/n = 3.00 × 10⁸ ÷ 1.50 = 2.00 × 10⁸ m s⁻¹. sin c = 1/n = 1 ÷ 1.50 = 0.667, so the critical angle is 41.8°.', marks: 3 }
    ] : [
      { q: 'Why does the ray leave the block parallel to the ray that entered it?', a: 'The two faces of the block are parallel. The ray bends towards the normal as it enters the glass and bends away from the normal by the same amount as it leaves, so the angle at which it emerges equals the angle of incidence. The emergent ray is parallel to the incident ray but shifted sideways.', marks: 2 },
      { q: 'A ray meets a glass block at an angle of incidence of 40°. The refractive index of the glass is 1.50. Calculate the angle of refraction.', a: 'sin r = sin i ÷ n = sin 40° ÷ 1.50 = 0.643 ÷ 1.50 = 0.429, so r = 25°.', marks: 2 },
      { q: 'State two things you would do to trace the rays accurately.', a: 'Any two: use a thin ray (or thin pins placed upright and at least 5 cm apart); mark the ray with small crosses far apart and join them with a ruler and a sharp pencil; do not let the block move off its outline; place the centre of the protractor exactly on the point of incidence with its zero line along the normal.', marks: 2 },
      { q: 'Why is it better to find n from the gradient of a graph than from one pair of angles?', a: 'The line of best fit uses all the readings, so random errors in the single readings are averaged out. A point that does not fit (an anomalous reading) is also easy to see and can be checked.', marks: 2 }
    ]);
  }
});
})();
