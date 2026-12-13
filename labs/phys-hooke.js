/* EduVerse lab: stretching a spring. The student loads a spring with 100 g masses, reads a pointer on a rule and
   finds the spring constant from the straight part of the graph. Loading past the elastic limit stretches the
   spring for good, which shows when the masses are removed. A Level adds the energy stored and the uncertainty in k.
   The graph is drawn in this file (not with b.graph) because the best-fit line must use the straight part only. */
(function () {
"use strict";
var L = window.EVLab;
L.add({
  id: 'phys-hooke',
  title: 'Stretching a spring',
  papers: { o: 'Practical and Alternative to Practical papers', a: 'Paper 3: Advanced Practical Skills' },
  aim: { o: 'Find how the extension of a spring depends on the load, find the spring constant, and find the limit of proportionality.', a: 'Plot a force–extension graph for a spring, find the spring constant and its uncertainty, locate the limit of proportionality, and find the elastic potential energy stored.' },
  theory: { o: 'Extension = stretched length − original length. Up to the limit of proportionality the extension is directly proportional to the load: F = kx, where k is the spring constant. Beyond this limit the graph is no longer a straight line.', a: 'Hooke’s law: F = kx up to the limit of proportionality, so the straight part of a force–extension graph has gradient k. The area under the graph is the work done in stretching the spring. On the straight part this is the elastic potential energy E = ½Fx = ½kx². Beyond the elastic limit the spring is permanently deformed.' },
  apparatus: ['spring, hung from a clamp and stand', 'half-metre rule clamped vertically beside the spring, zero at the top', 'pointer fixed to the bottom of the spring', '100 g mass hanger and seven 100 g slotted masses', 'spare springs'],
  method: {
    o: ['Choose a spring. With no load on it, read the position of the pointer on the rule and record it.', 'Add a 100 g mass (the first one is the mass hanger). Wait until it stops moving, then record the pointer reading.', 'Add one mass at a time up to 800 g, recording the reading each time.', 'The table works out the load from F = mg. This lab uses g = 9.8 N/kg, so each 100 g mass adds 0.98 N. Some papers tell you to use 10 N/kg: always use the value the paper gives.', 'The table also works out the extension: pointer reading − pointer reading with no load.', 'Remove the masses one at a time and record the readings again. See whether the pointer returns to where it started.', 'On the graph of extension against load, choose the largest load that is still on the straight part. The best-fit line is drawn through the readings up to that load only.', 'Spring constant k = load ÷ extension = 1 ÷ gradient of the straight part. The limit of proportionality is where the graph stops being straight.'],
    a: ['Choose a spring. Record the pointer reading with no load.', 'Add 100 g masses one at a time (the first is the mass hanger) up to 800 g. Wait for each to stop moving, then record the pointer reading.', 'The table works out the force F = mg, with g = 9.81 N kg⁻¹, and the extension x = pointer reading − reading with no load.', 'Remove the masses one at a time, recording the readings, to see whether the deformation was elastic.', 'On the graph of F against x, choose the largest load that is still on the straight part. The best-fit line uses the readings up to that load only.', 'The gradient of the straight part is the spring constant k. Give it in N m⁻¹.', 'Find the elastic potential energy from the area under the graph, and the percentage uncertainty in k from the uncertainty in the extension.']
  },
  safety: ['Read the pointer at eye level, with your line of sight at right angles to the rule, to avoid parallax error.', 'Wait until the masses stop moving before each reading.', 'Always record the reading with no load: every extension is measured from it.', 'Wear eye protection in case the spring breaks or flies off the clamp.', 'Clamp the stand to the bench so it cannot topple, and keep your feet away from the space under the masses.'],
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a', GS = AL ? 9.81 : 9.8, GT = 9.81, U = AL ? ' N m⁻¹' : ' N/m';
    /* k in N/m, fp = limit of proportionality in N (the elastic limit is 0.4 N higher), a = extra stretch beyond fp in cm per N² */
    var SPR = { A: { k: 25, fp: 6.0, a: 1.2, coils: 14 }, B: { k: 32, fp: 5.0, a: 1.0, coils: 12 }, C: { k: 40, fp: 6.0, a: 1.0, coils: 10 } };
    var cur = 'A', n = 0, fmax = 0, lastOp = '', run = 1, p0 = 9, masses = [], shown = 9, target = 9, settled = true, tok = 0, upto = 800;
    function sq(v) { return v * v; }
    function r1(v) { return Math.round(v * 10) / 10; }
    function force(k) { var s = 0, i; for (i = 0; i < k; i++) s += masses[i]; return s * GT / 1000; }
    /* extension in cm at load F when the largest load so far was Fm: straight line, then a curve, then a permanent stretch */
    function ext(F, Fm) { var S = SPR[cur], fe = S.fp + 0.4, m = Math.max(F, Fm); return F / S.k * 100 + (F > S.fp ? S.a * sq(Math.min(F, fe) - S.fp) : 0) + (m > fe ? S.a * (sq(m - S.fp) - sq(fe - S.fp)) : 0); }
    function stretched() { return ext(0, fmax); }
    function settle(bounce) {
      var from = shown, to = p0 + ext(force(n), fmax) + b.noise(0.03), my = ++tok;
      target = to; rMass.set(n * 100 + ' g');
      if (!bounce) { shown = to; settled = true; return; }
      settled = false;
      b.tween(1000, function (k) { if (my === tok) shown = to + (from - to) * Math.exp(-6 * k) * Math.cos(15 * k); }, function () { if (my === tok) { shown = to; settled = true; b.redraw(); } });
    }
    function fresh() { var i; n = 0; fmax = 0; lastOp = ''; run++; p0 = b.rand(8, 10.5); masses = []; for (i = 0; i < 8; i++) masses.push(100 * (1 + b.noise(0.003))); settle(false); }
    function zeroRow() { var z = null; b.rows().forEach(function (r) { if (r.run === run && r.zero) z = r; }); return z; }

    b.stageSize(540, 470);
    var rMass = b.readout('Mass on the spring');
    var cSpring = b.control({ id: 'spring', label: 'Spring', type: 'select', options: [['A', 'Spring A'], ['B', 'Spring B'], ['C', 'Spring C']], value: 'A', onChange: function (v) { cur = v; fresh(); b.note('Spring ' + cur + ' is on the clamp. Record the pointer reading with no load first.'); render(); } });
    b.draw(function (g) {
      var S = SPR[cur], sx = 186, RX = 236, RY = 36, PX = 7.2, yp = RY + shown * PX, i;
      A.line(g, [[10, 464], [530, 464]], C.faint, 1);
      A.stand(g, 44, 18, 446, 40, 152);
      A.rect(g, sx - 8, 36, 16, 8, C.dark, C.metal, 2);
      A.label(g, 'clamp', sx, 22, { align: 'center', size: 11 });
      A.label(g, 'stand', 54, 250, { size: 11 });
      A.ruler(g, RX, RY, 360, { vertical: true, max: 50, major: 10, minor: 1 });
      A.label(g, 'half-metre rule / cm', RX + 26, RY + 362, { size: 11 });
      A.spring(g, sx, 44, yp, S.coils, 11);
      A.leader(g, 'spring ' + cur, sx - 54, (44 + yp) / 2, sx - 14, (44 + yp) / 2);
      if (n > 0) {
        A.line(g, [[sx, yp], [sx, yp + 70]], C.metal, 2.2);
        A.rect(g, sx - 23, yp + 70, 46, 6, C.metal, 'rgba(255,255,255,.35)', 2);
        for (i = 0; i < n - 1; i++) A.rect(g, sx - 20, yp + 63 - 7 * i, 40, 6, C.metal, 'rgba(255,255,255,.35)', 2);
        A.leader(g, n === 1 ? '100 g hanger' : '100 g hanger\n+ ' + (n - 1) + ' × 100 g', sx - 54, yp + 56, sx - 26, yp + 56);
      } else {
        A.line(g, [[sx, yp], [sx, yp + 7]], C.metal, 2.2);
        A.leader(g, 'no load', sx - 54, yp + 16, sx - 3, yp + 6);
      }
      A.line(g, [[sx, yp], [RX + 3, yp]], C.teal, 1.8);
      A.label(g, 'pointer', RX + 26, yp + (yp > 225 ? 10 : -10), { color: C.teal, size: 11 });
      A.line(g, [[RX + 22, yp], [366, 225]], C.faint, 1, [3, 4]);
      A.zoom(g, 366, 110, { value: shown, minor: 0.1, major: 1, unit: 'cm', title: 'Pointer on the rule', invert: true, w: 160, h: 230 });
      A.label(g, 'smallest division: 1 mm', 446, 354, { align: 'center', size: 11 });
      A.label(g, 'Mass on the spring: ' + n * 100 + ' g', 446, 376, { align: 'center', color: C.ink });
    });

    b.action('Add a 100 g mass', function () {
      if (n >= 8) { b.note('800 g is the largest load in this experiment. Now remove the masses one at a time and record the readings as you unload.', 'gold'); return; }
      var was = stretched() > 0.05; n++; lastOp = 'add';
      var re = was && force(n) < fmax - 1e-6; fmax = Math.max(fmax, force(n)); settle(true);
      if (re) b.note('This spring is permanently stretched. Readings taken while you load it again will not lie on your first line. Fit a new spring to repeat the experiment.', 'bad');
      else if (n === 8) b.note('That is the largest load. Record the reading, then remove the masses one at a time and record the readings as you unload.', 'gold');
      else b.note('');
    }, { gold: true, id: 'add' });
    b.action('Remove a 100 g mass', function () {
      if (n <= 0) return; n--; lastOp = 'remove'; settle(true);
      if (n === 0 && stretched() > 0.3) b.note('With no load, the pointer is now lower than where it started. The spring was stretched past its elastic limit and is permanently longer. Record this reading, then fit a new spring before you repeat.', 'gold');
      else b.note('');
    }, { id: 'remove' });
    b.action('Record the reading', function () {
      if (!settled) { b.note('Wait until the masses stop moving before you read the pointer.', 'bad'); return; }
      var p = r1(target), dmg = stretched() > 0.05, z = zeroRow();
      if (!z && n === 0 && !dmg) { b.record({ spring: cur, run: run, m: 0, dir: 'loading', p: p, p0: p, zero: 1 }); b.note(''); return; }
      if (!z) { b.note(dmg ? 'This spring is already permanently stretched, so its starting reading is lost. Fit a new spring and record the pointer reading with no load first.' : 'Record the pointer reading with no load first: every extension is measured from it. Remove the masses, record that reading, then load the spring again.', 'bad'); return; }
      b.record({ spring: cur, run: run, m: n * 100, dir: lastOp === 'remove' ? 'unloading' : dmg && force(n) < fmax - 1e-6 ? 'reloading' : 'loading', p: p, p0: z.p });
    }, { id: 'record' });
    b.action('Fit a new spring', function () { fresh(); b.note('A new spring ' + cur + ' is on the clamp. Record the pointer reading with no load first.'); }, { id: 'newspring' });

    b.table({ columns: [
      { id: 'spring', head: 'Spring' }, { id: 'm', head: 'Mass / g', dp: 0 }, { id: 'dir', head: 'Stage' },
      { id: 'p', head: 'Pointer reading / cm', dp: 1, read: { tol: 0.1, hint: 'Each small division is 1 mm (0.1 cm) and the numbers increase downwards. Read where the pointer line crosses the scale.' } },
      { id: 'F', head: (AL ? 'Force' : 'Load') + ' F / N', dp: 2, calc: function (r) { return r.m / 1000 * GS; } },
      { id: 'x', head: 'Extension x / cm', dp: 1, calc: function (r) { return r.zero ? 0 : r.p - r.p0; } }
    ], empty: 'No readings yet. Record the pointer reading with no load, then add the masses one at a time.' });

    /* ---- the graph and the result (drawn here so the line can use the straight part only) ---- */
    var box = b.panel(AL ? 'Graph of force against extension' : 'Graph of extension against load'), opts = '', q;
    for (q = 200; q <= 800; q += 100) opts += '<option value="' + q + '"' + (q === 800 ? ' selected' : '') + '>' + q + ' g (' + (q / 1000 * GS).toFixed(2) + ' N)</option>';
    box.innerHTML = '<label class="lbCtl"><span>Draw the best-fit line through the loading readings from 0 g up to</span><select id="lb-upto">' + opts + '</select></label><canvas class="lbGraph" aria-label="Graph for the spring"></canvas><div style="display:grid;gap:8px"></div>';
    var sel = box.querySelector('select'), cv = box.querySelector('canvas'), out = box.lastChild;
    sel.addEventListener('change', function () { upto = parseInt(sel.value, 10); render(); });
    function P(r) { return AL ? { x: r.x, y: r.F } : { x: r.F, y: r.x }; }
    function axis(hi) { if (!(hi > 0)) hi = 1; var e = Math.pow(10, Math.floor(Math.log(hi / 5) / Math.LN10 + 1e-9)), f = hi / 5 / e, st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; return { hi: Math.ceil(hi / st - 1e-9) * st, st: st, dp: st < 0.1 ? 2 : st < 1 ? 1 : 0 }; }
    function plot(means, up, dn, fit) {
      var W = 560, H = 300, g = cv.getContext('2d'), mg = { l: 58, r: 16, t: 14, b: 44 }, pw = W - mg.l - mg.r, ph = H - mg.t - mg.b, v, i, a, c, mx;
      cv.width = W * 2; cv.height = H * 2; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
      var all = up.concat(dn).map(P), ax = axis(Math.max.apply(null, [0].concat(all.map(function (p) { return p.x; })))), ay = axis(Math.max.apply(null, [0].concat(all.map(function (p) { return p.y; }))));
      function X(x) { return mg.l + x / ax.hi * pw; } function Y(y) { return mg.t + ph - y / ay.hi * ph; }
      g.font = '11px Inter, sans-serif'; g.lineWidth = 1;
      for (i = 0, v = 0; v <= ay.hi + 1e-9 && i < 40; v += ay.st, i++) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(mg.l, Y(v)); g.lineTo(mg.l + pw, Y(v)); g.stroke(); g.fillStyle = C.dim; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v.toFixed(ay.dp), mg.l - 8, Y(v)); }
      for (i = 0, v = 0; v <= ax.hi + 1e-9 && i < 40; v += ax.st, i++) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(X(v), mg.t); g.lineTo(X(v), mg.t + ph); g.stroke(); g.fillStyle = C.dim; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(v.toFixed(ax.dp), X(v), mg.t + ph + 7); }
      g.strokeStyle = C.rim; g.strokeRect(mg.l, mg.t, pw, ph);
      g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(AL ? 'extension x / cm' : 'load F / N', mg.l + pw / 2, H - 4);
      g.save(); g.translate(14, mg.t + ph / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(AL ? 'force F / N' : 'extension x / cm', 0, 0); g.restore();
      if (!all.length) { g.fillStyle = C.dim; g.textBaseline = 'middle'; g.fillText('Your points appear here as you take readings.', mg.l + pw / 2, mg.t + ph / 2); return; }
      g.save(); g.beginPath(); g.rect(mg.l, mg.t, pw, ph); g.clip();
      var mp = means.map(P), top = -1;
      means.forEach(function (p, k) { if (p.m <= upto) top = k; });
      if (AL && mp.length > 1) { g.fillStyle = 'rgba(47,224,205,.10)'; g.beginPath(); g.moveTo(X(mp[0].x), Y(0)); mp.forEach(function (p) { g.lineTo(X(p.x), Y(p.y)); }); g.lineTo(X(mp[mp.length - 1].x), Y(0)); g.closePath(); g.fill(); }
      if (fit) {
        mx = mp[top].x; g.strokeStyle = C.teal; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(X(0), Y(fit.c)); g.lineTo(X(mx), Y(fit.m * mx + fit.c)); g.stroke();
        g.save(); g.setLineDash([5, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(X(mx), Y(fit.m * mx + fit.c)); g.lineTo(X(ax.hi), Y(fit.m * ax.hi + fit.c)); g.stroke(); g.restore();
        if (top < mp.length - 1) {
          /* a smooth curve that leaves the line at its own gradient and passes through the later points */
          var sl = [fit.m], d; for (i = top + 1; i < mp.length; i++) { d = (mp[i].y - mp[i - 1].y) / ((mp[i].x - mp[i - 1].x) || 1e-9); if (i > top + 1) sl[sl.length - 1] = (sl[sl.length - 1] + d) / 2; sl.push(d); }
          sl[0] = fit.m;
          g.beginPath(); g.moveTo(X(mp[top].x), Y(mp[top].y));
          for (i = top + 1; i < mp.length; i++) { a = mp[i - 1]; c = mp[i]; v = (c.x - a.x) / 3; g.bezierCurveTo(X(a.x + v), Y(a.y + sl[i - top - 1] * v), X(c.x - v), Y(c.y - sl[i - top] * v), X(c.x), Y(c.y)); }
          g.stroke();
        }
      }
      if (dn.length) {
        var path = dn.slice().sort(function (r, s) { return s.m - r.m; }).map(P); if (mp.length) path.unshift(mp[mp.length - 1]);
        g.save(); g.strokeStyle = C.violet; g.lineWidth = 1.2; g.setLineDash([4, 4]); g.beginPath(); path.forEach(function (p, k) { if (k) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); }); g.stroke(); g.restore();
      }
      up.map(P).forEach(function (p) { g.fillStyle = C.gold; g.beginPath(); g.arc(X(p.x), Y(p.y), 4, 0, 6.2832); g.fill(); });
      dn.map(P).forEach(function (p) { g.fillStyle = C.violet; g.beginPath(); g.arc(X(p.x), Y(p.y), 3.5, 0, 6.2832); g.fill(); });
      g.restore();
      var key = [['Spring ' + cur + ': loading', C.gold]]; if (dn.length) key.push(['unloading', C.violet]); if (fit) key.push(['best-fit line, straight part', C.teal]);
      key.forEach(function (kk, k) { g.fillStyle = kk[1]; g.fillRect(mg.l + 8, mg.t + 8 + 16 * k, 10, 10); g.fillStyle = C.ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(kk[0], mg.l + 23, mg.t + 13 + 16 * k); });
    }
    function para(h, kind) { return '<p class="lbResult"' + (kind ? ' style="color:var(--' + kind + ')"' : '') + '>' + h + '</p>'; }
    function render(rs) {
      var S = SPR[cur], by = {}, means = [], h = '';
      rs = (rs || b.rows()).filter(function (r) { return r.spring === cur && isFinite(r.x) && isFinite(r.F); });
      var up = rs.filter(function (r) { return r.dir === 'loading'; }), dn = rs.filter(function (r) { return r.dir !== 'loading'; });
      up.forEach(function (r) { (by[r.m] = by[r.m] || []).push(r.x); });
      Object.keys(by).map(Number).sort(function (a, c) { return a - c; }).forEach(function (m) { var s = 0; by[m].forEach(function (v) { s += v; }); means.push({ m: m, F: m / 1000 * GS, x: s / by[m].length }); });
      var inM = means.filter(function (p) { return p.m <= upto; }), inc = up.filter(function (r) { return r.m <= upto; });
      var fit = inM.length >= 3 ? b.linfit(inc.map(P)) : null, fx = fit ? b.linfit(inc.map(function (r) { return { x: r.F, y: r.x }; })) : null;
      if (!fx || !(fit.m > 0)) fit = null;
      plot(means, up, dn, fit);
      if (!fit) { out.innerHTML = para('<span class="muted">Record the reading with no load and at least two more loads for spring ' + cur + '. The best-fit line and your spring constant then appear here.</span>'); return; }
      var top = inM[inM.length - 1], next = means.filter(function (p) { return p.m > upto; })[0], last = means[means.length - 1];
      var k = AL ? fit.m * 100 : 100 / fit.m, diff = (k - S.k) / S.k * 100, wrong = top.F > S.fp + 0.05;
      h = AL ? 'Gradient of the straight part = <b>' + fit.m.toFixed(3) + ' N cm⁻¹</b>, so the spring constant k = <b>' + k.toFixed(1) + ' N m⁻¹</b>.'
        : 'Gradient of the straight part = <b>' + fit.m.toFixed(2) + ' cm/N</b>. Spring constant k = load ÷ extension = 1 ÷ gradient = <b>' + (1 / fit.m).toFixed(3) + ' N/cm</b>, which is <b>' + k.toFixed(1) + ' N/m</b>.';
      if (wrong) {
        out.innerHTML = para(h) + para('Your line includes readings beyond the limit of proportionality. Look at the top of the graph: the points curve away from a straight line, so this gradient does not give the spring constant. Choose a smaller top load so the line passes through the straight part only.', 'bad');
        return;
      }
      h += ' The maker’s value for spring ' + cur + ' is ' + S.k + U + ': yours ' + (Math.abs(diff) < 0.05 ? 'agrees with it.' : 'is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' it.');
      h = para(h);
      if (!next) h += para(last.m >= 800 ? 'All your loading readings are on the line.' : 'All your readings so far lie on the straight line, so the extension is proportional to the load and the spring obeys Hooke’s law up to ' + top.F.toFixed(2) + ' N. Add more masses to find where the graph stops being straight.');
      else {
        var dev = next.x - (fx.m * next.F + fx.c);
        if (dev > 0.3) h += para('Up to ' + top.F.toFixed(2) + ' N the points lie on the straight line. At ' + next.F.toFixed(2) + ' N the extension is ' + dev.toFixed(1) + ' cm more than the line predicts. The <b>limit of proportionality</b> is between <b>' + top.F.toFixed(2) + ' N</b> and <b>' + next.F.toFixed(2) + ' N</b>.');
        else h += para('The reading at ' + next.F.toFixed(2) + ' N still lies on your line. Include it: a line through more points gives a better gradient.', 'gold');
      }
      var back = dn.filter(function (r) { return r.m === 0; }).pop();
      if (back) h += para(back.x > 0.3 ? 'After unloading, the pointer stayed <b>' + back.x.toFixed(1) + ' cm</b> below its first position. The spring was stretched beyond its elastic limit and is permanently deformed.' : 'After unloading, the pointer returned to its first position (within ' + Math.max(0.1, Math.abs(back.x)).toFixed(1) + ' cm), so the stretching was elastic.');
      if (AL && top.x > 0) {
        var e = 0.5 * top.F * top.x / 100, w = 0, i, pu = 0.2 / top.x * 100;
        var t = 'Elastic potential energy at the top of the straight part (F = ' + top.F.toFixed(2) + ' N, x = ' + (top.x / 100).toFixed(3) + ' m): E = ½Fx = <b>' + e.toFixed(2) + ' J</b>, the area of the triangle under the line.';
        if (next && means[0].m === 0) { for (i = 1; i < means.length; i++) w += 0.5 * (means[i].F + means[i - 1].F) * (means[i].x - means[i - 1].x) / 100; t += ' Work done in stretching the spring to x = ' + (last.x / 100).toFixed(3) + ' m = area under the whole loading curve (shaded, by the trapezium rule) = <b>' + w.toFixed(2) + ' J</b>.'; }
        h += para(t) + para('Each pointer reading is uncertain by ±0.1 cm, so each extension (the difference of two readings) is uncertain by ±0.2 cm. Taking the masses as exact, the percentage uncertainty in k ≈ 0.2 ÷ ' + top.x.toFixed(1) + ' × 100 = <b>' + pu.toFixed(1) + '%</b>, so k = <b>' + k.toFixed(1) + ' ± ' + Math.max(0.1, k * pu / 100).toFixed(1) + ' N m⁻¹</b>.');
      }
      out.innerHTML = h;
    }
    /* the kit calls this after every change to the table; it keeps the graph in step and shows no text of its own */
    b.conclusion(function (rows) { render(rows); return ''; });

    /* touch the spring to hang another mass on it */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); }
    b.hotspot({ rect: function () { return { x: 158, y: 36 + shown * 7.2 - 6, w: 56, h: 88 }; }, tip: 'Touch to add a 100 g mass', onTap: function () { tapBtn('add'); } });
    b.work({ intro: 'Use the straight part of your graph for the spring on the clamp. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
      { id: 'k', q: 'Spring constant k, from the gradient of the straight part', unit: 'N m⁻¹', dp: 1, tol: 0.05, need: 'Record the reading with no load and at least two more loads first.', answer: function (rows) { var f = b.fit('x', 'F', { filter: function (r) { return r.spring === cur && r.dir === 'loading' && r.m <= upto; } }); return f && f.m > 0 ? f.m * 100 : null; }, how: 'k = F ÷ x = gradient of F against x. The extension is in cm, so multiply the gradient in N cm⁻¹ by 100.' },
      { id: 'E', q: 'Elastic potential energy stored at the largest load on your straight part', unit: 'J', dp: 3, tol: 0.08, abs: 0.003, need: 'Record the reading with no load and at least two more loads first.', answer: function (rows) { var top = null; rows.forEach(function (r) { if (r.spring === cur && r.dir === 'loading' && r.m <= upto && r.x > 0 && (!top || r.m > top.m)) top = r; }); return top ? 0.5 * top.F * top.x / 100 : null; }, how: 'E = ½Fx, the area under the straight line. Change x to metres first.' },
      { id: 'unc', q: 'Percentage uncertainty in that largest extension, taking each extension as uncertain by ±0.2 cm', unit: '%', dp: 1, tol: 0.06, abs: 0.2, need: 'Record the reading with no load and at least two more loads first.', answer: function (rows) { var top = null; rows.forEach(function (r) { if (r.spring === cur && r.dir === 'loading' && r.m <= upto && r.x > 0 && (!top || r.m > top.m)) top = r; }); return top ? 0.2 / top.x * 100 : null; }, how: 'Percentage uncertainty = (0.2 ÷ x) × 100. Each extension is the difference of two readings, each ±0.1 cm.' }
    ] });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The pointer is read against a rule some distance away, so there is parallax error.', ok: 1, why: 'The reading changes with the position of your eye.' },
        { t: 'Small extensions have a large percentage uncertainty.', ok: 1, why: '±0.2 cm is a big fraction of a 2 cm extension.' },
        { t: 'It is hard to tell exactly where the graph stops being straight.', ok: 1, why: 'The limit of proportionality lies between two readings.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'The spring is made of steel.', ok: 0, why: 'This is not a source of uncertainty.' },
        { t: 'The masses are all 100 g.', ok: 0, why: 'Equal steps make the readings easy to compare.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Fix a horizontal pointer to the spring and read it at eye level, with a mirror behind the scale.', ok: 1, why: 'It removes parallax error.' },
        { t: 'Add smaller masses near the limit of proportionality.', ok: 1, why: 'More points show where the line starts to curve.' },
        { t: 'Measure the extension with a vernier scale or a travelling microscope.', ok: 1, why: 'It reads to 0.1 mm or better.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Use a stiffer spring.', ok: 0, why: 'A stiffer spring stretches less, so the extension is harder to measure.' },
        { t: 'Read the pointer while the masses are still bouncing.', ok: 0, why: 'The reading must be taken when the masses are at rest.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Distinguish between the limit of proportionality and the elastic limit.', a: 'The limit of proportionality is the point beyond which force is no longer proportional to extension (the graph stops being straight). The elastic limit is the point beyond which the spring does not return to its original length when the load is removed. The elastic limit is at, or just beyond, the limit of proportionality.', marks: 2 },
      { q: 'Explain why E = ½Fx cannot be used for the work done once the spring is beyond the limit of proportionality, and say what to do instead.', a: '½Fx is the area of a triangle, which is only correct when F is proportional to x. Beyond the limit the graph curves, so the work done is found from the area under the curve, by counting squares or by splitting the area into trapezia.', marks: 2 },
      { q: 'Why is k found from the gradient of the graph and not from one pair of readings?', a: 'The gradient uses all the readings on the straight part, so random errors are averaged out. It also removes a systematic error in the zero reading, which would shift every extension by the same amount. A single small extension has a large percentage uncertainty (±0.2 cm in a few cm).', marks: 3 },
      { q: 'A spring is loaded beyond its elastic limit and then unloaded. What does the area between the loading and unloading curves represent?', a: 'The work done on the spring that is not recovered. It is the energy used to deform the spring permanently, and it ends up as thermal energy in the spring.', marks: 2 }
    ] : [
      { q: 'What is meant by the limit of proportionality?', a: 'The point beyond which the extension is no longer directly proportional to the load. On the graph it is the point where the straight line through the origin begins to curve.', marks: 2 },
      { q: 'A spring has a spring constant of 0.25 N/cm. What load gives an extension of 12 cm, if the limit of proportionality is not passed?', a: 'F = kx = 0.25 × 12 = 3.0 N.', marks: 2 },
      { q: 'Describe how the extension is found from the readings on the rule.', a: 'Read the pointer with no load, then read it again with the load on. Extension = reading with the load − reading with no load. It is the increase in length, not the total length of the spring.', marks: 2 },
      { q: 'A student works out the spring constant from a reading taken beyond the limit of proportionality. Explain why this is wrong.', a: 'Beyond the limit the extension is not proportional to the load, so load ÷ extension is no longer constant. The extension is larger than Hooke’s law predicts, so the value of k would be too small. Only the straight part of the graph should be used.', marks: 2 }
    ]);

    b.onReset(function () { cur = 'A'; cSpring.set('A'); upto = 800; sel.value = '800'; run = 0; fresh(); b.note('Record the pointer reading with no load before you add any masses.'); });
    b.rows().forEach(function (r) { if (r.run >= run) run = r.run; });
    fresh(); render(); b.note('Record the pointer reading with no load before you add any masses.');
  }
});
})();
