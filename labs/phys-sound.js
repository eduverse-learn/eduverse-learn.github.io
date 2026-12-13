/* EduVerse lab: the speed of sound in air.
   O Level / IGCSE: (A) clap in time with the echo from a wall and time the claps with a stopwatch the student operates;
   (B) two microphones a measured distance apart and a timer reading to 0.1 ms.
   A Level: a resonance tube and tuning forks. The first and second resonance lengths give λ = 2(L₂ − L₁), so the end correction cancels. */
(function () {
"use strict";
var L = window.EVLab;
function vAir(th) { return 331 + 0.6 * th; }                 /* speed of sound in air in m/s at θ °C */
function mean(a) { var s = 0; a.forEach(function (v) { s += v; }); return a.length ? s / a.length : NaN; }
function temps(rows) { var o = {}; rows.forEach(function (r) { if (isFinite(parseFloat(r.th))) o[parseFloat(r.th)] = 1; }); return Object.keys(o).map(parseFloat); }

L.add({
  id: 'phys-sound',
  title: 'Speed of sound',
  papers: { o: 'Theory and Alternative to Practical papers', a: 'Papers 2 and 3: stationary waves in air' },
  aim: {
    o: 'Find the speed of sound in air by timing echoes from a wall, and by timing a sound between two microphones.',
    a: 'Use a resonance tube and tuning forks of known frequency to find the wavelength of sound in air, and from it the speed of sound and the end correction of the tube.'
  },
  theory: {
    o: 'Sound reflects from a large hard wall as an echo. The sound travels to the wall and back, a distance 2d, so speed = distance ÷ time = 2d ÷ t. In air the speed of sound is about 330 to 350 m/s and it rises with temperature: v ≈ 331 + 0.6θ, where θ is the temperature in °C.',
    a: 'The air column is closed by the water (a displacement node) and open at the top (an antinode, a small distance e above the rim). It resonates when L<sub>1</sub> + e = λ/4 and when L<sub>2</sub> + e = 3λ/4. Subtracting gives L<sub>2</sub> − L<sub>1</sub> = λ/2, so λ = 2(L<sub>2</sub> − L<sub>1</sub>) and the end correction e cancels. Then v = fλ, and a graph of λ against 1/f is a straight line of gradient v.'
  },
  apparatus: {
    o: ['two wooden blocks to clap together', 'trundle wheel or long tape measure', 'stopwatch', 'large flat wall, such as the side of a building', 'thermometer', 'for method B: two microphones, an electronic timer reading to 0.1 ms, a hammer and metal plate, metre rules'],
    a: ['glass resonance tube with a millimetre scale, open at both ends', 'tall cylinder of water', 'clamp stand', 'set of tuning forks: 256, 288, 320, 384, 480 and 512 Hz', 'rubber bung to strike the forks on', 'sound level meter', 'two rubber bands to mark the tube', 'thermometer']
  },
  method: {
    o: [
      'Choose the method. Method A uses an echo from a wall. Method B uses two microphones and a timer.',
      'Method A: set the distance d from the wall. It is measured with a trundle wheel.',
      'Start the clapping. The rhythm is adjusted until each clap is made at the same moment as the echo of the clap before. The time between two claps is then the time for the sound to travel to the wall and back.',
      'Start the stopwatch on a clap and count that clap as 0. Stop the stopwatch on clap 20. Record the reading.',
      'Repeat for at least four different distances.',
      'Method B: set the distance between the microphones, strike the plate and record the timer reading. Repeat for at least four distances.',
      'Plot the distance travelled by the sound against the time taken. The gradient of the line is the speed of sound.'
    ],
    a: [
      'Choose a tuning fork. In a real laboratory you strike it on a rubber bung and hold it just above the open end of the tube.',
      'Start with the tube low in the water, so the air column is short. Raise the tube slowly (drag it, or use the slider) until the sound is loudest. Use the 1 mm buttons to find the exact position.',
      'Mark this first resonance. The length of the air column here is L₁.',
      'Raise the tube further until the sound is loudest again and mark the second resonance, L₂.',
      'Read the scale at each mark, to the nearest millimetre, and record L₁ and L₂.',
      'Repeat for the other tuning forks. Keep the room temperature the same.',
      'Work out λ = 2(L₂ − L₁) and v = fλ. Plot λ against 1/f. The gradient is the speed of sound.'
    ]
  },
  safety: {
    o: [
      'Work outdoors in an open space, well away from roads and traffic.',
      'Stand at least 50 m from the wall. Closer than this, the echo returns too soon to keep the claps in time.',
      'Time at least 20 clap intervals so that your reaction time is a small fraction of the reading.',
      'Count "0" on the clap as you start the stopwatch, not "1".',
      'Choose a day with no wind, and repeat each timing.',
      'In method B, put the sound source and the two microphones in one straight line.'
    ],
    a: [
      'Strike the fork on a rubber bung, never on the bench. A hard surface damages the fork.',
      'Do not let the vibrating fork touch the glass tube. The glass can chip or crack.',
      'Approach each loud position from below and from above, and take the middle of the loud region.',
      'Read the scale with your eye level with the water surface to avoid parallax error.',
      'Mop up any spilled water at once.'
    ]
  },
  setup: function (b) { if (b.level === 'a') tube(b); else echo(b); }
});

/* ================= O Level / IGCSE: echoes and microphones ================= */
function echo(b) {
  var C = b.col, A = b.art, WALL = 584, GY = 300, PXM = 3.3;
  var mode = 'A', dist = 100, sep = 1.5, th = 20, clapping = false, tc0 = 0, tau = 1, lastIdx = -1, lastT = 0, msRead = null, pulse = -1, ac = null, swBox = null;
  b.stageSize(640, 380);

  var cMode = b.control({ id: 'method', label: 'Method', type: 'select', value: 'A', options: [['A', 'A: clap in time with the echo'], ['B', 'B: two microphones and a timer']], onChange: function (v) { mode = v; stopAll(); layout(); } });
  var cDist = b.control({ id: 'dist', label: 'Distance from the wall d', type: 'range', min: 50, max: 150, step: 10, value: 100, unit: 'm', onChange: function (v) { dist = v; stopAll(); } });
  var cSep = b.control({ id: 'sep', label: 'Distance between the microphones d', type: 'range', min: 0.5, max: 3, step: 0.1, value: 1.5, unit: 'm', dp: 2, onChange: function (v) { sep = v; stopAll(); } });
  b.control({ id: 'temp', label: 'Air temperature', type: 'range', min: 0, max: 30, step: 1, value: 20, unit: '°C', onChange: function (v) { th = v; stopAll(); } });
  var cN = b.control({ id: 'n', label: 'Clap intervals to time', type: 'select', options: [[10, '10'], [20, '20'], [40, '40']], value: 20 });
  var cHelp = b.control({ id: 'helper', label: 'Count the claps for me', type: 'toggle', value: false });
  var cSnd = b.control({ id: 'sound', label: 'Play the clap sound', type: 'toggle', value: false });

  function click() {
    try {
      if (!ac) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); }
      var o = ac.createOscillator(), gn = ac.createGain(), t = ac.currentTime;
      o.type = 'square'; o.frequency.value = 1500; gn.gain.setValueAtTime(0.12, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      o.connect(gn); gn.connect(ac.destination); o.start(t); o.stop(t + 0.06);
    } catch (e) {}
  }
  function arcs(g, cx, cy, r, dir, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = 2;
    for (var i = 0; i < 3; i++) { var rr = r - i * 7; if (rr < 5) break; var half = Math.min(0.75, 44 / rr); g.globalAlpha = 1 - i * 0.3; g.beginPath(); g.arc(cx, cy, rr, dir - half, dir + half); g.stroke(); }
    g.restore();
  }

  function drawEcho(g, t) {
    var px = WALL - dist * PXM, hx = px + 20, hy = 250, m, x, i;
    var k = clapping ? (t - tc0) / tau : -1, idx = Math.floor(k), ph = k - idx, live = clapping && k >= 0, flash = live && ph * tau < 0.09;
    if (live && idx !== lastIdx) { lastIdx = idx; if (cSnd()) click(); }
    A.line(g, [[10, GY], [630, GY]], C.faint, 1.4);
    /* the wall */
    A.rect(g, WALL, 96, 32, GY - 96, '#3a2f2a', C.wood);
    for (i = 112; i < GY; i += 16) A.line(g, [[WALL, i], [WALL + 32, i]], 'rgba(255,255,255,.12)', 1);
    A.label(g, 'large wall', WALL + 16, 82, { align: 'center', size: 11 });
    /* the measured distance, marked every 10 m */
    A.line(g, [[px, GY + 6], [WALL, GY + 6]], C.dim, 1);
    for (m = 0; m <= dist; m += 10) { x = WALL - m * PXM; A.line(g, [[x, GY + 6], [x, GY + (m % 50 ? 11 : 15)]], C.dim, 1); if (m % 50 === 0) A.label(g, m, x, GY + 24, { align: 'center', size: 10 }); }
    A.arrow(g, (px + WALL) / 2, GY + 44, WALL, GY + 44); A.arrow(g, (px + WALL) / 2, GY + 44, px, GY + 44);
    A.label(g, 'd = ' + dist + ' m, measured with the trundle wheel', Math.max(170, (px + WALL) / 2), GY + 62, { align: 'center', color: C.ink, size: 11 });
    /* trundle wheel */
    A.circle(g, px - 26, GY - 10, 9, null, C.metal); A.line(g, [[px - 26, GY - 10], [px - 38, GY - 46]], C.metal, 2);
    /* the student */
    A.circle(g, px, 236, 8, null, C.ink);
    A.line(g, [[px, 244], [px, 276]], C.ink, 1.6); A.line(g, [[px - 8, GY], [px, 276], [px + 8, GY]], C.ink, 1.6);
    if (flash) { A.line(g, [[px, 252], [hx, hy]], C.ink, 1.6); A.line(g, [[hx, hy - 7], [hx, hy + 7]], C.wood, 4); for (i = 0; i < 5; i++) { var a = -1.2 + i * 0.6; A.line(g, [[hx + 9 * Math.cos(a), hy + 9 * Math.sin(a)], [hx + 15 * Math.cos(a), hy + 15 * Math.sin(a)]], C.gold, 1.4); } }
    else { A.line(g, [[px, 252], [hx - 2, hy - 9]], C.ink, 1.6); A.line(g, [[px, 252], [hx - 2, hy + 9]], C.ink, 1.6); A.line(g, [[hx - 5, hy - 12], [hx + 3, hy - 6]], C.wood, 4); A.line(g, [[hx - 5, hy + 12], [hx + 3, hy + 6]], C.wood, 4); }
    A.label(g, 'student with two\nwooden blocks', px, 198, { align: 'center', size: 11 });
    /* the sound pulse: out to the wall, then back as the echo */
    if (live) {
      var Lp = WALL - hx, s = 2 * Lp * ph;
      if (s <= Lp) { arcs(g, hx, hy, s, 0, C.teal); if (s > 30) A.label(g, 'sound of the clap', hx + s, 180, { align: 'right', color: C.teal, size: 11 }); }
      else { arcs(g, 2 * WALL - hx, hy, s, Math.PI, C.gold); A.label(g, 'echo', 2 * WALL - hx - s + 4, 180, { color: C.gold, size: 11 }); }
    }
    if (live && cHelp() && sw.running()) A.label(g, 'Clap intervals since you started timing: ' + Math.max(0, idx - Math.round((t - sw.t() - tc0) / tau)), 624, 24, { align: 'right', color: C.ink });
    else A.label(g, clapping ? 'Each clap is made as the echo of the last one returns' : 'Method A: not clapping yet', 624, 24, { align: 'right' });
  }

  function drawMics(g) {
    var BY = 300, sx = 74, my = 236, m1 = 170, m2 = 170 + sep * 130, X = pulse >= 0 ? sx + (m2 + 40 - sx) * pulse : -1, shown;
    A.line(g, [[10, BY], [630, BY]], C.wood, 3);
    A.ruler(g, m1, BY + 6, 390, { max: 300, major: 50, minor: 10 });
    A.label(g, 'metre rules / cm', m1 + 195, BY + 40, { align: 'center', size: 11 });
    /* hammer and metal plate */
    A.rect(g, sx - 2, 258, 4, 42, C.dark); A.rect(g, sx - 4, 214, 8, 44, C.metal);
    A.line(g, [[30, 190], [sx - 12, 226]], C.wood, 3); A.rect(g, sx - 18, 222, 13, 11, C.metal, null, 2);
    A.label(g, 'hammer and\nmetal plate', sx - 10, 160, { align: 'center', size: 11 });
    /* microphones */
    [[m1, 'mic 1'], [m2, 'mic 2']].forEach(function (p) {
      A.rect(g, p[0] - 10, BY - 4, 20, 4, C.metal); A.line(g, [[p[0], BY - 4], [p[0], my + 8]], C.metal, 2);
      A.circle(g, p[0], my, 8, C.dark, C.ink); A.line(g, [[p[0] - 4, my - 3], [p[0] - 4, my + 3]], C.dim, 1); A.line(g, [[p[0], my - 4], [p[0], my + 4]], C.dim, 1);
      A.label(g, p[1], p[0] + 8, my + 26, { size: 11 });
    });
    A.arrow(g, (m1 + m2) / 2, my + 44, m2, my + 44); A.arrow(g, (m1 + m2) / 2, my + 44, m1, my + 44);
    A.label(g, 'd = ' + sep.toFixed(2) + ' m', (m1 + m2) / 2, my + 34, { align: 'center', color: C.ink, size: 11 });
    /* the timer and its leads */
    var on = X >= m1 && X < m2;
    A.line(g, [[m1, my - 8], [m1, 53], [300, 53]], on || (X >= m1 && pulse >= 0) ? C.teal : C.ink);
    A.line(g, m2 > 430 ? [[m2, my - 8], [m2, 53], [430, 53]] : [[m2, my - 8], [m2, 100], [365, 100], [365, 76]], X >= m2 && pulse >= 0 ? C.teal : C.ink);
    shown = pulse < 0 ? (msRead == null ? 0 : msRead) : X < m1 ? 0 : X < m2 ? (X - m1) / (m2 - m1) * msRead : msRead;
    if (shown == null || !isFinite(shown)) shown = 0;
    A.meter(g, 300, 30, { label: 'TIMER', value: shown.toFixed(1), unit: 'ms', w: 130 });
    A.label(g, 'start', 292, 42, { align: 'right', size: 11 }); A.label(g, 'stop', m2 > 430 ? 438 : 372, m2 > 430 ? 42 : 88, { size: 11 });
    if (pulse >= 0) { arcs(g, sx + 4, my, X - sx - 4, 0, C.teal); A.label(g, 'shown in slow motion', 624, 24, { align: 'right' }); }
    else A.label(g, 'Method B: mic 1 starts the timer, mic 2 stops it', 624, 14, { align: 'right' });
  }

  b.draw(function (g, t) {
    A.meter(g, 14, 14, { label: 'AIR TEMPERATURE', value: th, unit: '°C', w: 128 });
    if (mode === 'A') drawEcho(g, t); else drawMics(g);
  });

  var go = b.action('Start clapping', function (bt) {
    if (mode === 'A') {
      if (clapping) { stopAll(); return; }
      clapping = true; tau = 2 * dist / vAir(th) * (1 + b.noise(0.003)); tc0 = performance.now() / 1000 + 0.35; lastIdx = -1; bt.textContent = 'Stop clapping'; b.animate(true);
      if (dist < 70) b.note('At ' + dist + ' m the echo returns in about 0.3 s, so the claps are very close together and hard to keep in time. A longer distance makes the timing easier.', 'gold');
      else b.note('Each clap is made at the moment the echo of the last clap returns, so the time between two claps is the time for the sound to travel 2d. Start the stopwatch on a clap and count that clap as 0.');
      return;
    }
    if (pulse >= 0) return;
    msRead = Math.max(0.1, Math.round((sep / vAir(th) * 1000 + b.noise(0.04)) * 10) / 10); pulse = 0; bt.disabled = true; rec.disabled = true; b.note('');
    b.tween(1300, function (k) { pulse = k; }, function () { pulse = -1; bt.disabled = false; rec.disabled = false; b.redraw(); });
  }, { gold: true, id: 'go' });
  var rec = b.action('Record this reading', function (bt) {
    if (mode === 'A') { if (!(lastT > 0)) return; b.record({ m: 'A: echo', k: 'A', dist: dist, N: cN(), T: lastT, th: th }); lastT = 0; sw.reset(); }
    else { if (msRead == null) return; b.record({ m: 'B: microphones', k: 'B', dist: sep, ms: msRead, th: th }); msRead = null; }
    bt.disabled = true; b.note('');
  }, { id: 'record' });
  rec.disabled = true;
  var sw = b.stopwatch({ hint: 'Start on a clap and count that clap as 0. Stop on the last clap of your count (clap 20 if you are timing 20 intervals).', onStop: function (T) {
    if (mode !== 'A' || !clapping) { rec.disabled = true; b.note('Start the clapping first, then time the claps.', 'bad'); return; }
    lastT = T; rec.disabled = !(T > 0);
    var N = cN(), est = T / tau;
    if (Math.abs(T - N * tau) > Math.max(0.6 * tau, 0.3)) b.note('Your time of ' + T.toFixed(2) + ' s is about ' + Math.round(est) + ' clap intervals, not ' + N + '. Count "0" on the clap as you start the stopwatch and stop on clap ' + N + '. Reset the stopwatch and time again.', 'bad');
    else b.note('Timed ' + N + ' clap intervals. Record this reading, then repeat it or change the distance.', 'ok');
  } });
  (function () { var e = document.getElementById('lb-sw'); swBox = e && e.closest ? e.closest('.lbBox') : null; })();

  function show(c, on) { c.el.parentNode.style.display = on ? '' : 'none'; }
  function layout() { var a = mode === 'A'; show(cDist, a); show(cN, a); show(cHelp, a); show(cSnd, a); show(cSep, !a); if (swBox) swBox.style.display = a ? '' : 'none'; }
  function stopAll() { clapping = false; b.animate(false); sw.reset(); lastT = 0; msRead = null; pulse = -1; rec.disabled = true; go.disabled = false; go.textContent = mode === 'A' ? 'Start clapping' : 'Strike the plate'; b.note(''); b.redraw(); }
  layout();
  b.onReset(function () { stopAll(); });

  function sDist(r) { return r.k === 'B' ? +r.dist : 2 * r.dist; }
  function tTime(r) { return r.k === 'B' ? r.ms / 1000 : r.T / r.N; }
  b.table({ columns: [
    { id: 'm', head: 'Method', text: true },
    { id: 'd', head: 'Measured distance d / m', text: true, calc: function (r) { return r.k === 'B' ? (+r.dist).toFixed(2) : (+r.dist).toFixed(0); } },
    { id: 'N', head: 'Clap intervals', dp: 0 },
    { id: 'T', head: 'Stopwatch time / s', dp: 2 },
    { id: 'ms', head: 'Timer reading / ms', dp: 1 },
    { id: 's', head: 'Distance sound travels s / m', text: true, calc: function (r) { return r.k === 'B' ? (+r.dist).toFixed(2) : (2 * r.dist).toFixed(0); } },
    { id: 't', head: 'Time taken t / s', text: true, calc: function (r) { return r.k === 'B' ? (r.ms / 1000).toFixed(4) : (r.T / r.N).toFixed(3); } },
    { id: 'v', head: 'Speed v = s ÷ t / m/s', dp: 0, calc: function (r) { return sDist(r) / tTime(r); } }
  ], empty: 'No readings yet. Method A: start the clapping, time 20 clap intervals with the stopwatch, then record the reading.' });
  b.graph({ title: 'Method A: distance travelled by the sound against time', x: tTime, y: sDist, filter: function (r) { return r.k === 'A'; }, xLabel: 'time between claps t / s', yLabel: 'distance travelled 2d / m', fit: 'origin' });
  b.graph({ title: 'Method B: distance between the microphones against time', x: tTime, y: sDist, filter: function (r) { return r.k === 'B'; }, xLabel: 'timer reading t / s', yLabel: 'distance d / m', fit: 'origin' });
  b.conclusion(function (rows, fits) {
    if (!rows.length) return '<span class="muted">Take readings at two or more distances. The best-fit line through the origin and your value for the speed of sound then appear here.</span>';
    var tl = temps(rows), h = [], acc = tl.length === 1 ? vAir(tl[0]) : NaN;
    [['A', 'Method A (echo)', fits[0]], ['B', 'Method B (microphones)', fits[1]]].forEach(function (p) {
      var rs = rows.filter(function (r) { return r.k === p[0] && isFinite(r.v); }), v, s;
      if (!rs.length) return;
      if (p[2]) { v = p[2].m; s = '<b>' + p[1] + '.</b> Gradient of the line = distance ÷ time = <b>' + v.toFixed(0) + ' m/s</b>. This is your value for the speed of sound.'; }
      else { v = mean(rs.map(function (r) { return r.v; })); s = '<b>' + p[1] + '.</b> Your ' + (rs.length === 1 ? 'reading gives' : rs.length + ' readings give a mean of') + ' <b>' + v.toFixed(0) + ' m/s</b>. Take readings at two or more different distances to draw the line and find the speed from its gradient.'; }
      if (isFinite(acc)) { var diff = (v - acc) / acc * 100; s += ' That is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' the accepted value of about ' + acc.toFixed(0) + ' m/s in air at ' + tl[0] + ' °C.'; }
      h.push(s);
    });
    if (tl.length > 1) h.push('Your readings were taken at different air temperatures (' + tl.sort(function (p, q) { return p - q; }).join(', ') + ' °C). The speed of sound changes with temperature, so keep the temperature the same for one graph.');
    if (fits[0] && fits[1]) h.push('In method A your reaction time is part of every reading. In method B the timer is started and stopped by the microphones, so there is no reaction time error and a short distance is enough.');
    return h.join('<br><br>');
  });
  b.questions([
    { q: 'Explain why the student times 20 clap intervals instead of the time for one echo to return.', a: 'The time for one echo is less than a second, about the same size as a person\'s reaction time, so one timing would have a very large percentage error. Over 20 intervals the same reaction time error is a much smaller fraction of the reading. Dividing by 20 then gives an accurate time for one journey to the wall and back.', marks: 2 },
    { q: 'A student stands 80 m from a wall and claps in time with the echoes. 20 clap intervals take 9.6 s. Calculate the speed of sound.', a: 'Time for one interval = 9.6 ÷ 20 = 0.48 s. In this time the sound travels to the wall and back: 2 × 80 = 160 m. Speed = distance ÷ time = 160 ÷ 0.48 = 333 m/s, which is 330 m/s to 2 significant figures.', marks: 3 },
    { q: 'Explain why the method with two microphones and a timer gives a more accurate result, even though the distance is only a few metres.', a: 'The timer is started and stopped electronically by the microphones, so there is no human reaction time. It measures to 0.1 ms, which is precise enough for the few milliseconds that sound takes to travel a few metres.', marks: 2 },
    { q: 'Suggest why the student should stand at least 50 m from the wall, and state one other precaution.', a: 'Closer to the wall the echo returns too quickly. It cannot be told apart from the clap itself and the claps would have to be too fast to keep in time. Other precautions: measure the distance with a trundle wheel or long tape, work on a day with no wind, repeat the timing and take an average.', marks: 2 }
  ]);
}

/* ================= A Level: resonance tube ================= */
function tube(b) {
  var C = b.col, A = b.art, E = 1.2, S = 2.1, YW = 285, TX = 118, TW = 24, TLEN = 115, LMIN = 8, LMAX = 110;
  var f = 512, th = 20, Lc = 10, mark = [null, null], db = 48, n0 = 0, drag = null, MC = [C.gold, C.pink];
  function lam() { return vAir(th) / f * 100; }                                    /* wavelength in cm */
  function resp(x) { var c = Math.cos(2 * Math.PI / lam() * (x + E)), d = 0.055 + 0.0004 * x; return 1 / Math.sqrt(c * c + d * d); }
  function level() { db = 48 + 20 * Math.log(resp(Lc)) / Math.LN10 + b.noise(0.12); rd.set(db.toFixed(1) + ' dB'); }
  function nearest(x) { var best = { n: 0, diff: 1e9 }; for (var n = 1; n <= 4; n++) { var d = Math.abs(x - ((2 * n - 1) * lam() / 4 - E)); if (d < best.diff) best = { n: n, diff: d }; } return best; }
  function unmark() { mark = [null, null]; rec.disabled = true; }
  function setL(v) { v = Math.max(LMIN, Math.min(LMAX, Math.round(v * 10) / 10)); if (v === Lc) return; Lc = v; cL.set(v); level(); }

  b.stageSize(640, 540);
  var rd = b.readout('Sound level');
  b.control({ id: 'fork', label: 'Tuning fork', type: 'select', value: 512, options: [256, 288, 320, 384, 480, 512].map(function (v) { return [v, v + ' Hz']; }), onChange: function (v) { f = v; unmark(); level(); b.note(''); } });
  b.control({ id: 'temp', label: 'Room temperature', type: 'range', min: 10, max: 30, step: 1, value: 20, unit: '°C', onChange: function (v) { th = v; unmark(); level(); b.note(''); } });
  var cL = b.control({ id: 'len', label: 'Raise or lower the tube', type: 'range', min: LMIN, max: LMAX, step: 0.1, value: 10, onChange: function (v) { Lc = v; level(); } });
  cL.el.parentNode.firstChild.textContent = 'Raise or lower the tube (or drag it)';   /* the slider must not show the length: the student reads the scale */

  b.draw(function (g) {
    var yT = YW - Lc * S, yB = yT + TLEN * S, cx = TX + TW / 2, r = resp(Lc), k = 2 * Math.PI / lam(), y, c, i;
    A.stand(g, 52, 24, 506, yT + 5, 66);
    /* cylinder of water */
    A.rect(g, 98, YW, 64, 524 - YW - 2, C.water);
    A.line(g, [[96, 277], [96, 524], [164, 524], [164, 277]], C.glass, 2); A.line(g, [[86, 526], [174, 526]], C.glass, 3);
    A.line(g, [[98, YW], [162, YW]], 'rgba(160,210,255,.8)', 1);
    /* the tube, its scale and the air column */
    A.rect(g, TX + 1, yT, TW - 2, YW - yT, 'rgba(255,255,255,.05)');
    A.line(g, [[TX, yT], [TX, yB]], C.glass, 2); A.line(g, [[TX + TW, yT], [TX + TW, yB]], C.glass, 2);
    for (c = 0; c <= 110; c += 10) { y = yT + c * S; A.line(g, [[TX, y], [TX + (c % 50 ? 6 : 9), y]], C.dim, 1); if (c % 20 === 0) A.label(g, c, TX - 4, y, { align: 'right', size: 9 }); }
    /* the stationary wave: displacement amplitude of the air, zero at the water surface */
    var amp = 9 * Math.pow(r * 0.058, 0.7);
    g.save(); g.strokeStyle = C.teal; g.lineWidth = 1.3; g.globalAlpha = 0.9;
    [-1, 1].forEach(function (sg) { g.beginPath(); for (y = yT; y <= YW; y += 2) { var xx = cx + sg * Math.min(TW / 2 - 2, amp * Math.abs(Math.sin(k * (YW - y) / S))); if (y === yT) g.moveTo(xx, y); else g.lineTo(xx, y); } g.lineTo(cx, YW); g.stroke(); });
    g.restore();
    /* rubber bands marking the resonance positions */
    for (i = 0; i < 2; i++) if (mark[i] != null) { y = yT + mark[i] * S; A.rect(g, TX - 3, y - 2, TW + 6, 4, MC[i], null, 2); }
    /* tuning fork held over the open end */
    A.line(g, [[cx - 9, yT - 9], [cx + 52, yT - 9], [cx + 52, yT - 21], [cx - 9, yT - 21]], C.metal, 3); A.line(g, [[cx + 52, yT - 15], [cx + 84, yT - 15]], C.metal, 4);
    A.line(g, [[cx - 9, yT - 5], [cx + 20, yT - 5]], 'rgba(154,164,176,.35)', 1); A.line(g, [[cx - 9, yT - 25], [cx + 20, yT - 25]], 'rgba(154,164,176,.35)', 1);
    A.label(g, 'tuning fork ' + f + ' Hz', cx + 90, yT - 15, { size: 11 });
    /* microphone of the sound level meter */
    A.circle(g, TX + TW + 12, yT + 11, 4, C.dark, C.ink); A.label(g, 'microphone', TX + TW + 20, yT + 11, { size: 11 });
    /* the length L of the air column */
    A.line(g, [[TX + TW + 2, yT], [252, yT]], C.faint, 1, [3, 4]); A.line(g, [[166, YW], [252, YW]], C.faint, 1, [3, 4]);
    if (YW - yT > 26) { A.arrow(g, 244, (yT + YW) / 2, 244, yT + 1); A.arrow(g, 244, (yT + YW) / 2, 244, YW - 1); } else A.line(g, [[244, yT], [244, YW]], C.dim);
    A.label(g, 'air column,\nlength L', 251, (yT + YW) / 2 - 7, { size: 11, color: C.ink });
    A.label(g, 'water', 170, 470, { size: 11 }); A.label(g, 'clamp', 62, yT - 8, { size: 11 });
    A.leader(g, 'resonance tube\nwith a mm scale', 180, 322, TX + TW, Math.min(322, yB - 5), { size: 11 });
    /* meters */
    A.meter(g, 338, 14, { label: 'SOUND LEVEL', value: db.toFixed(1), unit: 'dB', w: 136 });
    A.meter(g, 486, 14, { label: 'ROOM TEMPERATURE', value: th, unit: '°C', w: 140 });
    A.rect(g, 338, 70, 288, 10, '#0d1117', C.rim, 5); A.rect(g, 339, 71, 286 * Math.max(0.02, Math.min(1, (db - 46) / 28)), 8, C.teal, null, 4);
    A.label(g, 'loudness', 338, 92, { size: 11 });
    A.line(g, [[338, 124], [362, 124]], C.teal, 1.6); A.label(g, 'stationary wave in the air column', 370, 124, { size: 11 });
    A.rect(g, 340, 143, 20, 4, MC[0], null, 2); A.label(g, 'rubber band: first resonance', 370, 145, { size: 11 });
    A.rect(g, 340, 164, 20, 4, MC[1], null, 2); A.label(g, 'rubber band: second resonance', 370, 166, { size: 11 });
    A.label(g, 'The scale starts at 0 at the open end,\nso the reading at the water surface is L.', 338, 196, { size: 11 });
    /* magnified scales: at the water surface now, and at each rubber band */
    A.line(g, [[252, YW], [336, 410]], C.faint, 1, [3, 4]);
    A.zoom(g, 336, 300, { value: Lc, minor: 0.1, major: 1, unit: 'cm', title: 'At the water', invert: true, w: 96, h: 220 });
    for (i = 0; i < 2; i++) {
      if (mark[i] != null) A.zoom(g, 438 + i * 102, 300, { value: mark[i], minor: 0.1, major: 1, unit: 'cm', title: 'Mark ' + (i + 1), invert: true, color: MC[i], w: 96, h: 220 });
      else { A.rect(g, 438 + i * 102, 300, 96, 220, '#0d1117', C.rim, 8); A.label(g, 'Mark ' + (i + 1) + ' / cm', 486 + i * 102, 291, { align: 'center', size: 11 }); A.label(g, 'not marked\nyet', 486 + i * 102, 404, { align: 'center', size: 11 }); }
    }
  });
  b.onPointer(function (x, y, kind) {
    if (kind === 'down') drag = x < 330 ? { y: y, L: Lc } : null;
    else if (kind === 'drag' && drag) setL(drag.L + (drag.y - y) / S);
    else if (kind === 'up') drag = null;
  });

  b.action('Raise 1 mm', function () { setL(Lc + 0.1); }, { id: 'up' });
  b.action('Lower 1 mm', function () { setL(Lc - 0.1); }, { id: 'down' });
  function doMark(i) {
    var q = nearest(Lc), want = i + 1, names = ['', 'first', 'second', 'third', 'fourth'];
    if (q.diff > 1.5) { b.note('The sound is not at its loudest here. Move the tube slowly through the loud position and mark it where the sound level meter reads highest.', 'bad'); return; }
    if (q.n !== want) { b.note('This is the ' + names[q.n] + ' resonance, not the ' + names[want] + '. ' + (want === 1 ? 'The first resonance is the shortest air column that gives a loud sound. Start with the tube low in the water and raise it slowly.' : 'The second resonance is the next loud position as you raise the tube from the first one.'), 'bad'); return; }
    if (i === 1 && mark[0] == null) { b.note('Mark the first resonance before the second.', 'bad'); return; }
    mark[i] = Lc; rec.disabled = !(mark[0] != null && mark[1] != null);
    var tip = q.diff > 0.4 ? ' The loud region is several millimetres wide. For a better value, approach it from below and from above and mark the middle.' : '';
    if (i === 0) b.note('First resonance marked with a rubber band. Now raise the tube until the sound is loudest again and mark the second resonance.' + tip, tip ? 'gold' : 'ok');
    else b.note('Both positions are marked. Read the scale at each mark and record L₁ and L₂.' + tip, tip ? 'gold' : 'ok');
  }
  b.action('Mark first resonance (L₁)', function () { doMark(0); }, { gold: true, id: 'mark1' });
  b.action('Mark second resonance (L₂)', function () { doMark(1); }, { gold: true, id: 'mark2' });
  var rec = b.action('Record L₁ and L₂', function () { if (mark[0] == null || mark[1] == null) return; b.record({ f: f, th: th, L1: mark[0], L2: mark[1] }); }, { id: 'record' });
  rec.disabled = true;

  var HINT = 'Each small division is 1 mm (0.1 cm) and the numbers increase down the tube. Read the scale at the coloured line.';
  b.table({ columns: [
    { id: 'f', head: 'Frequency f / Hz', dp: 0 },
    { id: 'L1', head: 'First resonance L₁ / cm', dp: 1, read: { tol: 0.1, hint: HINT } },
    { id: 'L2', head: 'Second resonance L₂ / cm', dp: 1, read: { tol: 0.1, hint: HINT } },
    { id: 'dL', head: '(L₂ − L₁) / cm', dp: 1, calc: function (r) { return r.L2 - r.L1; } },
    { id: 'lam', head: 'λ = 2(L₂ − L₁) / m', dp: 3, calc: function (r) { return 2 * (r.L2 - r.L1) / 100; } },
    { id: 'inv', head: '1/f / s', dp: 5, calc: function (r) { return 1 / r.f; } },
    { id: 'v', head: 'v = fλ / m s⁻¹', dp: 0, calc: function (r) { return r.f * 2 * (r.L2 - r.L1) / 100; } },
    { id: 'e', head: 'End correction e / cm', dp: 1, calc: function (r) { return (r.L2 - 3 * r.L1) / 2; } }
  ], empty: 'No readings yet. Find and mark the first and second resonance positions for one tuning fork, then record L₁ and L₂.' });
  n0 = b.rows().length;
  b.onChange = function (rs) {
    if (rs.length > n0) { unmark(); b.note('Recorded. Now change the tuning fork and find its two resonance lengths. Use at least five forks.', 'ok'); b.redraw(); }
    n0 = rs.length;
  };
  b.onReset(function () { unmark(); n0 = 0; b.note(''); level(); });
  level();

  b.graph({ title: 'Graph of wavelength against 1/f', x: 'inv', y: 'lam', xLabel: '1/f / s', yLabel: 'wavelength λ / m', fit: 'linear' });
  b.conclusion(function (rows, fit) {
    var ok = rows.filter(function (r) { return isFinite(r.v) && r.dL > 0; });
    if (!ok.length) return '<span class="muted">Record L₁ and L₂ for three or more tuning forks. The best-fit line, the speed of sound and the end correction then appear here.</span>';
    var tl = temps(ok), acc = tl.length === 1 ? vAir(tl[0]) : NaN, v, h;
    if (fit) { v = fit.m; h = 'Gradient of the best-fit line of λ against 1/f = <b>' + v.toFixed(0) + ' m s⁻¹</b>. Since λ = v × (1/f), the gradient is the speed of sound.'; }
    else { v = mean(ok.map(function (r) { return r.v; })); h = 'From v = fλ, your ' + (ok.length === 1 ? 'reading gives' : ok.length + ' readings give a mean of') + ' <b>' + v.toFixed(0) + ' m s⁻¹</b>. Record three or more different forks to get the best-fit line. Its gradient is the speed of sound.'; }
    if (isFinite(acc)) { var diff = (v - acc) / acc * 100; h += ' That is ' + Math.abs(diff).toFixed(1) + '% ' + (diff >= 0 ? 'above' : 'below') + ' the accepted value of about ' + acc.toFixed(0) + ' m s⁻¹ in air at ' + tl[0] + ' °C (v ≈ 331 + 0.6θ).'; }
    else h += ' Your readings were taken at different room temperatures (' + tl.sort(function (p, q) { return p - q; }).join(', ') + ' °C). The speed of sound depends on temperature, so keep it the same for every fork.';
    var e = mean(ok.map(function (r) { return r.e; })), ds = ok.map(function (r) { return r.dL; }), lo = Math.min.apply(null, ds), hi = Math.max.apply(null, ds);
    h += '<br><br><b>End correction.</b> e = (L₂ − 3L₁) ÷ 2. Your mean value is <b>' + e.toFixed(1) + ' cm</b>. For a tube of internal diameter 4.0 cm, about 0.3 × diameter = 1.2 cm is expected. e is a small difference between much larger readings, so its percentage uncertainty is large.';
    h += '<br><br><b>Uncertainty.</b> Each resonance position can be judged to about ±0.2 cm, so (L₂ − L₁) is uncertain by ±0.4 cm. ' + (ok.length > 1 && hi > lo ? 'That is ' + (40 / lo).toFixed(1) + '% of your smallest difference (' + lo.toFixed(1) + ' cm) and ' + (40 / hi).toFixed(1) + '% of your largest (' + hi.toFixed(1) + ' cm).' : 'That is ' + (40 / lo).toFixed(1) + '% of your difference of ' + lo.toFixed(1) + ' cm.') + ' The frequency of a tuning fork is known very precisely, so λ and v have the same percentage uncertainty as (L₂ − L₁).';
    return h;
  });
  b.work({ intro: 'Use your graph of wavelength against 1/f. Work each one out on paper from your own table and graph first, as you would in the exam.', items: [
    { id: 'v', q: 'Speed of sound in air, from the gradient of your λ against 1/f line', unit: 'm s⁻¹', dp: 0, tol: 0.04, need: 'Record L₁ and L₂ for three or more tuning forks first.', answer: function () { var f = b.fit('inv', 'lam'); return f && f.m > 0 ? f.m : null; }, how: 'v = fλ, so λ = v × (1/f). The gradient of λ against 1/f is v.' },
    { id: 'lam', q: 'Wavelength for the first row of your table', unit: 'm', dp: 3, tol: 0.03, need: 'Record L₁ and L₂ first.', answer: function (rows) { var r = rows[0]; return r && r.L2 > r.L1 ? 2 * (r.L2 - r.L1) / 100 : null; }, how: 'The two resonances are half a wavelength apart: λ = 2(L₂ − L₁). Change it to metres.' },
    { id: 'unc', q: 'Percentage uncertainty in (L₂ − L₁) for that row, taking each length as ±0.1 cm', unit: '%', dp: 2, tol: 0.06, abs: 0.05, need: 'Record L₁ and L₂ first.', answer: function (rows) { var r = rows[0]; return r && r.L2 > r.L1 ? 0.2 / (r.L2 - r.L1) * 100 : null; }, how: 'The difference of two readings, each ±0.1 cm, is uncertain by ±0.2 cm. Percentage = (0.2 ÷ (L₂ − L₁)) × 100.' }
  ] });
  b.evaluate({ parts: [
    { head: 'Tick the limitations an examiner would accept', options: [
      { t: 'It is hard to judge the exact position where the sound is loudest.', ok: 1, why: 'The resonance is spread over a few millimetres.' },
      { t: 'The antinode is a little above the open end of the tube.', ok: 1, why: 'One length alone would give the wrong wavelength; the difference removes this end correction.' },
      { t: 'The speed of sound depends on the temperature of the air.', ok: 1, why: 'The result only applies at the room temperature of the day.' },
      { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
      { t: 'The tuning fork gives a single frequency.', ok: 0, why: 'A single known frequency is what is needed.' },
      { t: 'Water is used to change the length.', ok: 0, why: 'Water makes the length easy to change and reflects the sound well.' }
    ] },
    { head: 'Tick the improvements an examiner would accept', options: [
      { t: 'Find each resonance several times, approaching it from above and below, and take the mean.', ok: 1, why: 'It averages out the uncertainty in judging the loudest point.' },
      { t: 'Use a microphone and an oscilloscope to find the position of maximum amplitude.', ok: 1, why: 'It does not depend on judging loudness by ear.' },
      { t: 'Use the difference L₂ − L₁ and several frequencies, and plot a graph.', ok: 1, why: 'The end correction cancels and random errors are averaged.' },
      { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
      { t: 'Use only the first resonance.', ok: 0, why: 'The end correction would then not cancel.' },
      { t: 'Strike the tuning fork harder.', ok: 0, why: 'Loudness does not change the frequency or the resonance length.' }
    ] }
  ] });
  b.questions([
    { q: 'Explain how a stationary wave is formed in the air column.', a: 'The sound wave from the fork travels down the tube and is reflected at the water surface. The reflected wave and the incident wave have the same frequency and speed and travel in opposite directions, so they superpose. This gives a stationary wave with a displacement node at the water surface and an antinode near the open end. The sound is loud when the length of the column fits this pattern.', marks: 3 },
    { q: 'Explain why the wavelength is found from λ = 2(L₂ − L₁) and not from λ = 4L₁.', a: 'The antinode is not exactly at the rim of the tube but a small distance e above it (the end correction). So L₁ + e = λ/4 and L₂ + e = 3λ/4. Using 4L₁ ignores e and gives a wavelength that is too small. Subtracting the two equations removes e: L₂ − L₁ = λ/2.', marks: 2 },
    { q: 'With a 384 Hz fork, resonance is found at L₁ = 21.0 cm and L₂ = 65.8 cm. Calculate the speed of sound and the end correction.', a: 'L₂ − L₁ = 44.8 cm, so λ = 2 × 44.8 = 89.6 cm = 0.896 m. v = fλ = 384 × 0.896 = 344 m s⁻¹. End correction e = (L₂ − 3L₁) ÷ 2 = (65.8 − 63.0) ÷ 2 = 1.4 cm.', marks: 3 },
    { q: 'Each length in the last question is uncertain by ±0.2 cm. Find the percentage uncertainty in the speed of sound, and suggest how the experiment gives a more reliable value.', a: 'Uncertainty in (L₂ − L₁) = 0.2 + 0.2 = ±0.4 cm, which is 0.4 ÷ 44.8 × 100 = 0.9%. The frequency is taken as exact, so the uncertainty in v is also 0.9%, about ±3 m s⁻¹. Using several forks and taking v from the gradient of λ against 1/f averages out the random errors. A lower frequency also gives a larger (L₂ − L₁) and so a smaller percentage uncertainty.', marks: 3 }
  ]);
}
})();
