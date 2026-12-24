/* EduVerse - boss-art.js: the twelve monthly bosses, drawn in code on a <canvas> (no pictures, no sound, no network).
   Loaded by boss.js only when a boss has to be shown. Everything is a pure function of the time, so a still picture
   (reduced motion, the small Arena card) is the same drawing at one fixed moment.

   window.EVBossArt
     KEYS                      the twelve bosses, January first (the same words as eduverse_boss__cfg() in boss.sql)
     draw(ctx, key, W, H, t, st)   one frame. W, H in canvas pixels. t in seconds.
                               st = { phase: 1|2|3, hit: 0..1, atk: 0..1, dead: 0..1, still: bool }
     mount(canvas, key, opts)  keeps a canvas drawn and animated. opts = { phase, dead (true = already beaten), still, small, cap (most canvas pixels for one CSS pixel) }
                               returns { set({phase, dead}), hit(strength), attack(), defeat(), stop(), frames() }
                               The loop stops by itself when the canvas leaves the page, and pauses while the tab is hidden.
   Each boss has three looks: phase 1 (calm), 2 (angry, from 66% health) and 3 (furious, from 33%), a flinch when it is
   hit, a lunge when it strikes back, and a beaten pose (grey, tilted, with dizzy eyes and little stars: nothing gory). */
(function () {
  "use strict";
  if (window.EVBossArt) return;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  function rnd(i, s) { var x = sin(i * 127.1 + (s || 0) * 311.7) * 43758.5453; return x - Math.floor(x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  var RED = [255, 70, 60], WHITE = [255, 255, 255], BLACK = [6, 7, 10], GOLD = [240, 180, 41];

  /* ---------------------------------------------------------------- small drawing tools ---------------------------------------------------------------- */
  function poly(g, pts, close) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); if (close !== false) g.closePath(); }
  function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, max(0.01, rx), max(0.01, ry), rot || 0, 0, TAU); }
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, max(0.01, r), 0, TAU); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* a soft light, added to what is under it. Each colour is painted once into a small picture and that picture is
     stretched where a light is wanted: many times cheaper than working out a gradient for every pixel of every frame. */
  var SPR = {}, SPRN = 0;
  function sprite(k, stops) {
    var id = k + (stops ? "a" : ""), c = SPR[id]; if (c) return c;
    if (SPRN > 220) { SPR = {}; SPRN = 0; }
    c = document.createElement("canvas"); c.width = c.height = 64; var x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (stops) { gr.addColorStop(0, "rgba(" + k + ",1)"); gr.addColorStop(0.5, "rgba(" + k + ",.22)"); gr.addColorStop(1, "rgba(" + k + ",0)"); }
    else { gr.addColorStop(0, "rgba(" + k + ",1)"); gr.addColorStop(1, "rgba(" + k + ",0)"); }
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); SPR[id] = c; SPRN++; return c;
  }
  function quant(c, S) { var k = S.C(c, 1, true).split(","); return (k[0] & 248) + "," + (k[1] & 248) + "," + (k[2] & 248); }
  function glow(g, S, x, y, r, c, a) {
    if (r <= 0 || a <= 0) return;
    var o = g.globalCompositeOperation, ga = g.globalAlpha; g.globalCompositeOperation = "lighter"; g.globalAlpha = ga * min(1, a);
    g.drawImage(sprite(quant(c, S)), x - r, y - r, r * 2, r * 2); g.globalAlpha = ga; g.globalCompositeOperation = o;
  }
  function vgrad(g, S, y0, y1, c0, c1, a) { var gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, S.C(c0, a)); gr.addColorStop(1, S.C(c1, a)); return gr; }
  /* a closed wobbly shape */
  function blob(g, cx, cy, rx, ry, n, amp, t, seed) {
    var p = [], i, a, r; for (i = 0; i < n; i++) { a = i / n * TAU; r = 1 + amp * sin(t * 1.3 + i * 2.1 + (seed || 0)) + amp * 0.6 * sin(t * 0.7 + i * 3.7); p.push(cx + cos(a) * rx * r, cy + sin(a) * ry * r); }
    g.beginPath(); var x0 = (p[0] + p[2 * n - 2]) / 2, y0 = (p[1] + p[2 * n - 1]) / 2; g.moveTo(x0, y0);
    for (i = 0; i < n; i++) { var j = (i + 1) % n; g.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2); }
    g.closePath();
  }
  /* an eye. o = { c: colour, look: [x, y], slant: -1 | 1 (which way the angry brow leans), slit: bool, dark: sclera colour, brow: colour } */
  function eye(g, S, x, y, r, o) {
    o = o || {}; var c = o.c || [255, 220, 120];
    if (S.dead > 0.45) {                              /* beaten: dizzy spirals */
      g.strokeStyle = S.C(o.dead || c, 0.95); g.lineWidth = max(1.4, r * 0.24); g.lineCap = "round"; g.beginPath();
      for (var i = 0; i <= 26; i++) { var a = i / 26 * PI * 4.2 + (S.still ? 0 : S.t * 2.4), q = r * 1.05 * i / 26; if (i) g.lineTo(x + cos(a) * q, y + sin(a) * q); else g.moveTo(x, y); }
      g.stroke(); return;
    }
    var open = 1 - S.blink * 0.92, rage = S.rage, lk = o.look || [sin(S.t * 0.6) * 0.35, cos(S.t * 0.45) * 0.2];
    if (o.glow !== false) glow(g, S, x, y, r * (2.6 + rage), rage > 0.9 ? mixc(c, RED, 0.6) : c, 0.35 + rage * 0.2);
    g.save(); g.translate(x, y); g.scale(1, max(0.08, open));
    circ(g, 0, 0, r); g.fillStyle = S.C(o.dark || BLACK, 1); g.fill();
    var ic = rage > 0.9 ? mixc(c, RED, 0.75) : rage > 0.4 ? mixc(c, RED, 0.3) : c;
    circ(g, lk[0] * r * 0.3, lk[1] * r * 0.3, r * 0.78); g.fillStyle = S.C(ic, 1); g.fill();
    g.fillStyle = S.C(BLACK, 1);
    if (o.slit) { ell(g, lk[0] * r * 0.4, lk[1] * r * 0.4, r * 0.16, r * 0.66); g.fill(); } else { circ(g, lk[0] * r * 0.45, lk[1] * r * 0.45, r * 0.36); g.fill(); }
    circ(g, lk[0] * r * 0.3 - r * 0.3, lk[1] * r * 0.3 - r * 0.32, r * 0.17); g.fillStyle = "rgba(255,255,255,.85)"; g.fill();
    g.restore();
    if (o.slant && (rage > 0 || o.brow)) {            /* the angry brow comes down as the boss gets angrier */
      var k = 0.25 + rage * 0.5, s = o.slant; g.strokeStyle = S.C(o.brow || BLACK, 1); g.lineWidth = max(2, r * 0.5); g.lineCap = "round";
      g.beginPath(); g.moveTo(x - s * r * 1.25, y - r * (1.15 + k * 0.5)); g.lineTo(x + s * r * 1.1, y - r * (1.15 - k * 1.1)); g.stroke();
    }
  }
  /* a tapering, waving arm: a chain of circles from (x, y) */
  function tentacle(g, S, x, y, ang, len, w0, t, ph, c0, c1, amp, dots) {
    var n = 14, i, px = x, py = y, a = ang, seg = len / n;
    for (i = 0; i < n; i++) {
      var k = i / (n - 1), r = lerp(w0, w0 * 0.16, k);
      a = ang + sin(t * 1.6 + ph + i * 0.42) * amp * (0.25 + k) + (S.dead ? S.dead * 0.5 * (cos(ang) > 0 ? 1 : -1) * k : 0);
      px += cos(a) * seg; py += sin(a) * seg;
      circ(g, px, py, r); g.fillStyle = S.C(mixc(c0, c1, k), 1); g.fill();
      if (dots && i % 2 === 1 && i < n - 2) { circ(g, px - sin(a) * r * 0.35, py + cos(a) * r * 0.35, r * 0.3); g.fillStyle = S.C(dots, 0.85); g.fill(); }
    }
    return [px, py, a];
  }
  function txt(g, S, s, x, y, px, c, a, rot, font) {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.font = (font || "800") + " " + px + "px system-ui,Segoe UI,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = S.C(c, a == null ? 1 : a); g.fillText(s, 0, 0); g.restore();
  }
  function crack(g, S, x, y, len, ang, seed, c, w) {
    g.strokeStyle = S.C(c, 0.95); g.lineWidth = w || 2; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y);
    var n = 5, i, a = ang, px = x, py = y; for (i = 0; i < n; i++) { a = ang + (rnd(i, seed) - 0.5) * 1.5; px += cos(a) * len / n; py += sin(a) * len / n; g.lineTo(px, py); if (i === 2) { g.moveTo(px, py); g.lineTo(px + cos(a + 1) * len * 0.22, py + sin(a + 1) * len * 0.22); g.moveTo(px, py); } }
    g.stroke();
  }
  function star(g, x, y, r, rot) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = rot + i * PI / 5, q = i % 2 ? r * 0.45 : r; if (i) g.lineTo(x + cos(a) * q, y + sin(a) * q); else g.moveTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); }
  /* things that drift: i = which one, returns [x, y, life 0..1]. dir -1 = up, 1 = down */
  function drift(i, t, vw, vh, speed, dir, seed) {
    var life = ((rnd(i, seed) + t * speed * (0.6 + rnd(i, seed + 1) * 0.8)) % 1 + 1) % 1;
    var x = (rnd(i, seed + 2) - 0.5) * vw + sin(t * 0.7 + i) * 8, y = (dir > 0 ? life - 0.5 : 0.5 - life) * vh;
    return [x, y, life];
  }

  /* ---------------------------------------------------------------- the twelve bosses ---------------------------------------------------------------- */
  var B = {};

  /* 1 - January - Glacius, the Blank Page: an ice golem */
  B.glacius = {
    aura: [90, 170, 255], head: [0, -98],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 34; i++) { var p = drift(i, t, vw, vh, 0.05 + S.rage * 0.06, 1, 3); circ(g, p[0] + S.rage * 30 * sin(t + i), p[1], 1 + rnd(i, 9) * 1.8); g.fillStyle = S.C([220, 240, 255], 0.25 + rnd(i, 4) * 0.45); g.fill(); }
    },
    draw: function (g, t, S) {
      var ICE = [150, 215, 255], DEEP = [36, 86, 160], LITE = [232, 248, 255], ph = S.ph, gap = ph === 3 ? 7 + sin(t * 3) * 1.5 : 0, i;
      /* floating fists */
      for (i = -1; i <= 1; i += 2) {
        var fx = i * (104 + sin(t * 1.4 + i) * 5), fy = 22 + sin(t * 1.8 + i * 2) * 9, fs = ph >= 2 ? 1.2 : 1;
        g.save(); g.translate(fx, fy); g.rotate(i * 0.25 + sin(t * 1.2 + i) * 0.12); g.scale(fs, fs);
        poly(g, [-18, -8, -6, -24, 12, -20, 22, -2, 14, 20, -8, 22, -22, 8]); g.fillStyle = vgrad(g, S, -24, 22, ICE, DEEP, 1); g.fill();
        poly(g, [-6, -24, 12, -20, 2, -4]); g.fillStyle = S.C(LITE, 0.55); g.fill();
        poly(g, [-18, -8, 2, -4, -8, 22, -22, 8]); g.fillStyle = S.C(DEEP, 0.35); g.fill(); g.restore();
      }
      /* shoulder spikes */
      for (i = -1; i <= 1; i += 2) { poly(g, [i * 44, -40, i * 92, -78 - ph * 4, i * 70, -22]); g.fillStyle = vgrad(g, S, -80, -20, LITE, ICE, 1); g.fill(); poly(g, [i * 58, -20, i * 108, -34, i * 74, 2]); g.fillStyle = vgrad(g, S, -34, 2, ICE, DEEP, 1); g.fill(); }
      /* the body: one big crystal, in two halves from phase 3 */
      for (i = -1; i <= 1; i += 2) {
        g.save(); g.translate(i * gap, i * gap * 0.3);
        poly(g, [0, -52, i * 62, -30, i * 76, 34, i * 40, 104, 0, 118]); g.fillStyle = vgrad(g, S, -52, 118, ICE, DEEP, 1); g.fill();
        poly(g, [0, -52, i * 62, -30, i * 30, 6, 0, 0]); g.fillStyle = S.C(LITE, i < 0 ? 0.5 : 0.22); g.fill();
        poly(g, [i * 76, 34, i * 40, 104, 0, 118, 0, 60, i * 30, 6]); g.fillStyle = S.C(DEEP, i > 0 ? 0.45 : 0.15); g.fill();
        g.strokeStyle = S.C(LITE, 0.5); g.lineWidth = 1.2; poly(g, [0, 0, i * 30, 6, i * 76, 34], false); g.stroke(); poly(g, [i * 30, 6, 0, 60], false); g.stroke();
        g.restore();
      }
      if (gap) glow(g, S, 0, 30, 60, [180, 240, 255], 0.5);
      if (ph >= 2) { crack(g, S, -8, -40, 70, 1.2, 1, LITE, 2.2); crack(g, S, 30, -6, 60, 2.0, 2, LITE, 2); glow(g, S, 0, 10, 50, [150, 220, 255], 0.22); }
      if (ph >= 3) { crack(g, S, -40, 20, 66, 0.7, 3, [255, 200, 220], 2.2); crack(g, S, 20, 50, 50, 1.9, 4, LITE, 2); }
      /* the head: a floating diamond with an icicle crown */
      var hy = -86 + sin(t * 1.5) * 4; g.save(); g.translate(0, hy);
      for (i = -2; i <= 2; i++) { poly(g, [i * 13 - 6, -20, i * 15, -46 - (2 - abs(i)) * 9 - ph * 3, i * 13 + 6, -20]); g.fillStyle = vgrad(g, S, -56, -20, LITE, ICE, 1); g.fill(); }
      poly(g, [0, -30, 40, -6, 26, 26, 0, 38, -26, 26, -40, -6]); g.fillStyle = vgrad(g, S, -30, 38, ICE, DEEP, 1); g.fill();
      poly(g, [0, -30, 40, -6, 0, 2, -40, -6]); g.fillStyle = S.C(LITE, 0.42); g.fill();
      eye(g, S, -15, 6, 7.5, { c: [120, 230, 255], slant: -1, brow: DEEP }); eye(g, S, 15, 6, 7.5, { c: [120, 230, 255], slant: 1, brow: DEEP });
      g.strokeStyle = S.C(DEEP, 0.9); g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(-9, 24); g.lineTo(-3, 21 + ph); g.lineTo(3, 24); g.lineTo(9, 21 + ph); g.stroke();
      g.restore();
      /* shards that circle it */
      for (i = 0; i < (ph === 3 ? 7 : 4); i++) { var a = t * (0.5 + ph * 0.25) + i * TAU / (ph === 3 ? 7 : 4), sx = cos(a) * 128, sy = 10 + sin(a) * 34; if (sin(a) > -0.2) { g.save(); g.translate(sx, sy); g.rotate(a * 2); poly(g, [0, -9, 5, 0, 0, 9, -5, 0]); g.fillStyle = S.C(LITE, 0.85); g.fill(); g.restore(); } }
    }
  };

  /* 2 - February - The Mole Monster: a giant mole with goggles, a helmet lamp and a bubbling flask */
  B.mole = {
    aura: [255, 170, 70], head: [0, -92],
    back: function (g, t, S, vw, vh) {
      var L = ["mol", "6.02", "\u00d710\u00b2\u00b3", "n=m/M", "mol", "dm\u00b3"], i;
      for (i = 0; i < 9; i++) { var p = drift(i, t, vw, vh, 0.035, -1, 5); txt(g, S, L[i % L.length], p[0], p[1], 11 + rnd(i, 2) * 7, [255, 200, 120], 0.16 + 0.2 * sin(p[2] * PI), (rnd(i, 6) - 0.5) * 0.5); }
    },
    draw: function (g, t, S) {
      var FUR = [128, 88, 62], DARK = [72, 46, 34], BEL = [214, 172, 128], NOSE = [255, 140, 165], HAT = [250, 196, 50], ph = S.ph, i, a;
      /* the heap of earth it comes out of */
      ell(g, 0, 112, 128, 26); g.fillStyle = S.C([58, 40, 30], 1); g.fill();
      for (i = 0; i < 7; i++) { circ(g, -108 + i * 36, 108 + rnd(i, 1) * 10, 12 + rnd(i, 2) * 9); g.fillStyle = S.C(i % 2 ? [74, 52, 38] : [50, 34, 26], 1); g.fill(); }
      /* bristling fur, then the body */
      var br = 6 + ph * 3 + (ph === 3 ? sin(t * 9) * 2 : 0);
      g.fillStyle = S.C(DARK, 1); g.beginPath();
      for (i = 0; i < 40; i++) { a = PI + i / 39 * PI; var a2 = a + PI / 39 * 0.5, r0 = 1, r1 = 1 + br / 90; if (i === 0) g.moveTo(cos(a) * 90, 30 + sin(a) * 118); g.lineTo(cos(a) * 90 * r0, 30 + sin(a) * 118 * r0); g.lineTo(cos(a2) * 90 * r1, 30 + sin(a2) * 118 * r1); }
      g.lineTo(90, 110); g.lineTo(-90, 110); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(0, 30, 90, 118, 0, PI, TAU); g.lineTo(90, 110); g.lineTo(-90, 110); g.closePath(); g.fillStyle = vgrad(g, S, -90, 110, FUR, DARK, 1); g.fill();
      ell(g, 0, 66, 52, 50); g.fillStyle = S.C(BEL, 0.9); g.fill();
      /* arms with long digging claws */
      for (i = -1; i <= 1; i += 2) {
        var ax = i * 96, ay = 26 + sin(t * 2 + i) * 6, ar = i * (0.5 + sin(t * 2.2 + i * 2) * 0.22) - (S.atk * i * 0.5);
        g.save(); g.translate(ax, ay); g.rotate(ar);
        ell(g, 0, 0, 30, 22); g.fillStyle = S.C(FUR, 1); g.fill(); ell(g, i * 4, 2, 20, 14); g.fillStyle = S.C(NOSE, 0.85); g.fill();
        for (var c = -1.5; c <= 1.5; c++) { poly(g, [i * 16 + 0, c * 9 - 4, i * (50 + ph * 5), c * 13 - 2, i * 16, c * 9 + 4]); g.fillStyle = S.C([246, 240, 226], 1); g.fill(); }
        g.restore();
      }
      /* the flask it carries (left paw): bubbling */
      g.save(); g.translate(-96, 26 + sin(t * 2 - 1) * 6 - 34); g.rotate(-0.25 + sin(t * 2) * 0.1);
      poly(g, [-5, -22, 5, -22, 5, -8, 18, 16, -18, 16, -5, -8]); g.fillStyle = S.C([200, 240, 255], 0.28); g.fill(); g.strokeStyle = S.C([220, 245, 255], 0.9); g.lineWidth = 2; g.stroke();
      var LQ = ph === 3 ? [255, 80, 70] : ph === 2 ? [255, 160, 60] : [90, 240, 160];
      poly(g, [-9, 0, 9, 0, 16, 14, -16, 14]); g.fillStyle = S.C(LQ, 0.92); g.fill(); glow(g, S, 0, 8, 26, LQ, 0.45);
      for (i = 0; i < 4; i++) { var bl = (t * (0.6 + ph * 0.3) + i * 0.27) % 1; circ(g, (rnd(i, 3) - 0.5) * 8, -2 - bl * 36, 2 + rnd(i, 4) * 2.2); g.fillStyle = S.C(LQ, 0.8 * (1 - bl)); g.fill(); }
      g.restore();
      /* the face */
      g.save(); g.translate(0, -34 + sin(t * 1.7) * 2);
      for (i = -1; i <= 1; i += 2) { circ(g, i * 58, -44, 15); g.fillStyle = S.C(DARK, 1); g.fill(); circ(g, i * 58, -44, 8); g.fillStyle = S.C(NOSE, 0.7); g.fill(); }
      /* helmet with a lamp */
      g.beginPath(); g.ellipse(0, -44, 62, 44, 0, PI, TAU); g.closePath(); g.fillStyle = vgrad(g, S, -88, -44, [255, 226, 110], HAT, 1); g.fill();
      rr(g, -70, -48, 140, 10, 5); g.fillStyle = S.C([200, 150, 30], 1); g.fill();
      var lampOn = ph === 2 ? (sin(t * 17) > -0.3) : true, LAMP = ph === 3 ? [255, 90, 70] : [255, 244, 190];
      circ(g, 0, -68, 12); g.fillStyle = S.C([90, 70, 20], 1); g.fill(); circ(g, 0, -68, 8); g.fillStyle = S.C(LAMP, lampOn ? 1 : 0.3); g.fill();
      if (lampOn && !S.dead) { glow(g, S, 0, -68, 46 + sin(t * 5) * 4, LAMP, 0.55); g.save(); g.globalCompositeOperation = "lighter"; poly(g, [-6, -68, 6, -68, 70, -190, -70, -190]); var lg = g.createLinearGradient(0, -68, 0, -190); lg.addColorStop(0, "rgba(" + S.C(LAMP, 1, true) + ",.22)"); lg.addColorStop(1, "rgba(" + S.C(LAMP, 1, true) + ",0)"); g.fillStyle = lg; g.fill(); g.restore(); }
      /* goggles */
      rr(g, -64, -34, 128, 9, 4); g.fillStyle = S.C([60, 40, 30], 1); g.fill();
      for (i = -1; i <= 1; i += 2) {
        var broken = ph === 3 && i === 1;
        circ(g, i * 28, -24, 24); g.fillStyle = S.C([70, 50, 36], 1); g.fill(); circ(g, i * 28, -24, 19); g.fillStyle = S.C(broken ? [30, 20, 16] : [130, 220, 250], broken ? 1 : 0.9); g.fill();
        eye(g, S, i * 28, -23, broken ? 12 : 10, { c: [255, 210, 90], slant: i, glow: broken, brow: DARK });
        if (!broken) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.arc(i * 28, -24, 14, -2.4, -1.5); g.stroke(); }
        if (ph >= 2 && !broken) crack(g, S, i * 28 - 8, -36, 26, 1.1, 6 + i, [255, 255, 255], 1.4);
        if (broken) { g.strokeStyle = S.C([200, 240, 255], 0.9); g.lineWidth = 2; poly(g, [i * 28 - 19, -24, i * 28 - 10, -34, i * 28 - 4, -28, i * 28 + 4, -40], false); g.stroke(); }
      }
      /* snout, nose, teeth, whiskers */
      ell(g, 0, 14, 30, 22); g.fillStyle = S.C(BEL, 1); g.fill();
      ell(g, 0, 4, 13, 9); g.fillStyle = S.C(NOSE, 1); g.fill(); circ(g, -4, 1, 3); g.fillStyle = "rgba(255,255,255,.6)"; g.fill();
      var mo = 4 + ph * 2 + S.atk * 8; ell(g, 0, 24, 13, mo); g.fillStyle = S.C([50, 20, 24], 1); g.fill();
      rr(g, -9, 18, 8, 11 + ph, 2); g.fillStyle = "#fffdf2"; g.fill(); rr(g, 1, 18, 8, 11 + ph, 2); g.fill();
      g.strokeStyle = S.C([250, 240, 220], 0.7); g.lineWidth = 1.3; for (i = -1; i <= 1; i += 2) for (var w = -1; w <= 1; w++) { g.beginPath(); g.moveTo(i * 20, 12 + w * 4); g.lineTo(i * 52, 8 + w * 11 + sin(t * 3 + w) * 2); g.stroke(); }
      g.restore();
      if (ph === 3) for (i = 0; i < 5; i++) { var sl = (t * 0.5 + i * 0.2) % 1; circ(g, (i - 2) * 36 + sin(t + i) * 6, -110 - sl * 50, 7 + sl * 10); g.fillStyle = S.C([230, 230, 230], 0.22 * (1 - sl)); g.fill(); }
    }
  };

  /* 3 - March - Lord Entropy: a storm of disorder around one great eye */
  B.entropy = {
    aura: [190, 90, 255], head: [0, -78],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 46; i++) {
        var a = rnd(i, 1) * TAU + t * (0.12 + rnd(i, 2) * 0.3) * (i % 2 ? 1 : -1), r = 96 + rnd(i, 3) * 120 + sin(t * (0.6 + S.rage) + i) * (10 + S.rage * 26);
        circ(g, cos(a) * r * 1.15, sin(a) * r * 0.7 + 10, 1 + rnd(i, 4) * 2.2); g.fillStyle = S.C(i % 3 ? [200, 130, 255] : [90, 225, 255], 0.3 + rnd(i, 5) * 0.5); g.fill();
      }
    },
    draw: function (g, t, S) {
      var VIO = [170, 100, 255], MAG = [255, 80, 200], CY = [90, 225, 255], ph = S.ph, i, j, jit = ph === 3 && !S.still ? 1 : 0;
      /* a crown of broken shards that turns slowly */
      for (i = 0; i < 12; i++) {
        var a = i / 12 * TAU + t * 0.25, r0 = 84 + (ph >= 2 ? rnd(i, 8) * 16 * (ph - 1) : 0) + sin(t * 2 + i) * 3, L = 20 + rnd(i, 9) * 22;
        g.save(); g.translate(cos(a) * r0, 6 + sin(a) * r0 * 0.92); g.rotate(a + PI / 2 + (ph === 3 ? sin(t * 3 + i) * 0.5 : 0));
        poly(g, [-7, 0, 0, -L, 7, 0, 0, 7]); g.fillStyle = S.C(i % 2 ? VIO : MAG, 0.9); g.fill(); poly(g, [0, -L, 7, 0, 0, 7]); g.fillStyle = S.C(BLACK, 0.3); g.fill(); g.restore();
      }
      /* three rings: whole, then dashed, then in pieces */
      g.lineCap = "round";
      for (i = 0; i < 3; i++) {
        var rot = t * (0.5 + i * 0.22) * (i % 2 ? -1 : 1) + i * 1.1, rx = 104 - i * 12, ry = 34 + i * 16 + sin(t * 1.2 + i) * 6;
        g.save(); g.translate(0, 6); g.rotate(rot * 0.35 + i * 1.05 + jit * sin(t * 13 + i) * 0.05);
        g.strokeStyle = S.C([CY, VIO, MAG][i], 0.9); g.lineWidth = 3.4 - i * 0.5;
        if (ph === 1) { ell(g, 0, 0, rx, ry); g.stroke(); }
        else { var n = ph === 2 ? 9 : 6; for (j = 0; j < n; j++) { var a0 = j / n * TAU + rot, len = ph === 2 ? 0.5 : 0.28 + rnd(j, i) * 0.35, off = ph === 3 ? (rnd(j, i + 5) - 0.5) * 26 : 0; g.beginPath(); g.ellipse(0, off, rx + off * 0.4, ry, 0, a0, a0 + len); g.stroke(); } }
        g.restore();
      }
      /* the eye */
      var ex = jit * sin(t * 31) * 2, ey = 6 + jit * cos(t * 27) * 2;
      glow(g, S, ex, ey, 110, ph === 3 ? [255, 90, 80] : MAG, 0.4);
      circ(g, ex, ey, 54); var gr = g.createRadialGradient(ex - 16, ey - 18, 4, ex, ey, 54); gr.addColorStop(0, S.C([70, 40, 120], 1)); gr.addColorStop(1, S.C([10, 4, 26], 1)); g.fillStyle = gr; g.fill();
      g.strokeStyle = S.C(VIO, 0.9); g.lineWidth = 3; g.stroke();
      if (S.dead > 0.45) eye(g, S, ex, ey, 30, { c: MAG });
      else {
        var open = 1 - S.blink * 0.9, IR = ph === 3 ? [255, 110, 60] : ph === 2 ? [255, 90, 160] : MAG, lx = sin(t * 0.7) * 8, ly = cos(t * 0.5) * 4;
        g.save(); g.translate(ex, ey); g.scale(1, max(0.08, open * (1 - ph * 0.06)));
        poly(g, [-44, 0, -20, -24, 20, -24, 44, 0, 20, 24, -20, 24]); g.fillStyle = S.C([240, 230, 255], 1); g.fill();
        circ(g, lx, ly, 22); g.fillStyle = S.C(IR, 1); g.fill();
        for (i = 0; i < 12; i++) { g.strokeStyle = S.C(BLACK, 0.35); g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx + cos(i / 12 * TAU) * 9, ly + sin(i / 12 * TAU) * 9); g.lineTo(lx + cos(i / 12 * TAU) * 21, ly + sin(i / 12 * TAU) * 21); g.stroke(); }
        ell(g, lx, ly, 5 + ph, 17); g.fillStyle = S.C(BLACK, 1); g.fill(); circ(g, lx - 8, ly - 9, 4.5); g.fillStyle = "rgba(255,255,255,.85)"; g.fill();
        g.restore();
        g.strokeStyle = S.C([10, 4, 26], 1); g.lineWidth = 7; g.beginPath(); g.moveTo(-46, ey - 14 - S.rage * 2); g.quadraticCurveTo(0, ey - 34 + S.rage * 22, 46, ey - 14 - S.rage * 2); g.stroke();
      }
      /* lightning from phase 2 */
      if (ph >= 2 && !S.dead) for (i = 0; i < (ph === 3 ? 5 : 3); i++) {
        var seed = Math.floor(t * 7) + i * 13, a1 = rnd(seed, 1) * TAU; if (rnd(seed, 2) < 0.55 || S.still) { g.strokeStyle = S.C(i % 2 ? CY : [255, 255, 255], 0.9); g.lineWidth = 2; g.beginPath(); var px = cos(a1) * 54, py = 6 + sin(a1) * 54; g.moveTo(px, py); for (j = 1; j <= 4; j++) { px += cos(a1 + (rnd(seed, j + 3) - 0.5) * 1.6) * 16; py += sin(a1 + (rnd(seed, j + 3) - 0.5) * 1.6) * 16; g.lineTo(px, py); } g.stroke(); }
      }
    }
  };

  /* 4 - April - The Paper Hydra: three heads folded from exam papers (it loses one in each phase) */
  B.hydra = {
    aura: [255, 230, 150], head: [0, -88],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 10 + S.ph * 4; i++) { var p = drift(i, t, vw, vh, 0.04 + S.rage * 0.05, 1, 7); g.save(); g.translate(p[0] + sin(t + i) * 20, p[1]); g.rotate(t * (0.6 + rnd(i, 1)) + i); g.fillStyle = S.C([240, 236, 220], 0.5); g.fillRect(-7, -9, 14, 18); g.fillStyle = S.C([60, 70, 110], 0.5); g.fillRect(-4, -5, 8, 1.5); g.fillRect(-4, -1, 8, 1.5); g.fillRect(-4, 3, 5, 1.5); g.restore(); }
    },
    draw: function (g, t, S) {
      var PAP = [242, 238, 222], SH = [186, 178, 150], INK = [60, 70, 115], ph = S.ph, i, k;
      /* the heap of papers it rises from */
      for (i = 0; i < 9; i++) { g.save(); g.translate(-84 + i * 21, 96 + rnd(i, 1) * 14); g.rotate((rnd(i, 2) - 0.5) * 0.9); g.fillStyle = S.C(i % 2 ? PAP : SH, 1); g.fillRect(-26, -17, 52, 34); g.fillStyle = S.C(INK, 0.45); for (k = 0; k < 4; k++) g.fillRect(-20, -11 + k * 6, 26 + rnd(i, k) * 14, 1.6); g.restore(); }
      function neck(side, live) {
        /* a folded-paper neck along a swaying curve; returns the place and angle of its end */
        var bx = side * 44, by = 86, n = live ? 9 : 4, sw = sin(t * 1.3 + side * 1.9) * (10 + ph * 3), pts = [], j;
        for (j = 0; j <= n; j++) { var q = j / 9, x = bx + side * 46 * sin(q * 1.5) + sw * q * q + (side === 0 ? sin(q * 3 + t) * 6 : 0), y = by - q * (side === 0 ? 150 : 128); pts.push([x, y]); }
        for (j = 0; j < n; j++) {
          var a = pts[j], b = pts[j + 1], w0 = 22 - j * 1.1, w1 = 22 - (j + 1) * 1.1, z = j % 2 ? 1 : -1;
          poly(g, [a[0] - w0, a[1], a[0] + w0, a[1], b[0] + w1 + z * 4, b[1], b[0] - w1 + z * 4, b[1]]); g.fillStyle = S.C(j % 2 ? PAP : SH, 1); g.fill();
          g.strokeStyle = S.C(INK, 0.35); g.lineWidth = 1.2; g.beginPath(); g.moveTo(a[0] - w0 * 0.6, (a[1] + b[1]) / 2); g.lineTo(a[0] + w0 * 0.6, (a[1] + b[1]) / 2); g.stroke();
        }
        var e = pts[n], d = pts[n - 1]; return [e[0], e[1], Math.atan2(e[1] - d[1], e[0] - d[0])];
      }
      function head(p, side, big) {
        var s = big ? 1.2 : 1, jaw = 0.18 + 0.14 * sin(t * 2.4 + side) + S.atk * 0.5 + (ph - 1) * 0.06;
        g.save(); g.translate(p[0], p[1] - 4); g.rotate(side * 0.42 + sin(t * 1.3 + side * 1.9) * 0.12); g.scale(s, s);
        /* lower jaw */
        g.save(); g.rotate(jaw); poly(g, [-20, 6, 26, 4, 46, 16, -14, 22]); g.fillStyle = S.C(SH, 1); g.fill(); for (var q = 0; q < 4; q++) { poly(g, [2 + q * 10, 6, 7 + q * 10, -3, 12 + q * 10, 6]); g.fillStyle = "#fffdf2"; g.fill(); } g.restore();
        /* skull: a folded kite */
        poly(g, [-26, 6, -30, -18, -6, -34, 30, -22, 58, 0, 28, 8]); g.fillStyle = S.C(PAP, 1); g.fill();
        poly(g, [-6, -34, 30, -22, 58, 0, 16, -8]); g.fillStyle = S.C(SH, 0.75); g.fill();
        poly(g, [-30, -18, -52, -40, -18, -30]); g.fillStyle = S.C(PAP, 1); g.fill(); poly(g, [-14, -32, -22, -58, 2, -34]); g.fillStyle = S.C(SH, 1); g.fill();   /* paper horns */
        g.strokeStyle = S.C(INK, 0.5); g.lineWidth = 1.4; for (q = 0; q < 3; q++) { g.beginPath(); g.moveTo(-22, -8 + q * 5); g.lineTo(-6 + q * 2, -8 + q * 5); g.stroke(); }
        for (q = 0; q < 3; q++) { poly(g, [22 + q * 9, 7, 26 + q * 9, 15, 30 + q * 9, 7]); g.fillStyle = "#fffdf2"; g.fill(); }
        eye(g, S, 10, -12, 7, { c: [255, 80, 70], slant: 1, brow: INK });
        g.strokeStyle = S.C([225, 50, 50], 0.9); g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(-20, -24); g.lineTo(-12, -16); g.moveTo(-12, -24); g.lineTo(-20, -16); g.stroke();   /* a red cross, like a marked paper */
        g.restore();
      }
      function stub(p) { g.save(); g.translate(p[0], p[1]); poly(g, [-20, 4, -14, -8, -8, 2, -2, -10, 6, 2, 12, -8, 20, 4]); g.fillStyle = S.C(SH, 1); g.fill(); g.restore(); }
      var L = neck(-1, ph < 3), R = neck(1, ph < 2), C = neck(0, true);
      if (ph >= 2) { stub(R); g.save(); g.translate(104, 100); g.rotate(0.6); blob(g, 0, 0, 20, 18, 9, 0.12, 0, 3); g.fillStyle = S.C(SH, 1); g.fill(); g.strokeStyle = S.C(INK, 0.4); g.lineWidth = 1.2; g.stroke(); g.restore(); } else head(R, 1, false);
      if (ph >= 3) { stub(L); g.save(); g.translate(-108, 104); blob(g, 0, 0, 19, 17, 9, 0.12, 0, 5); g.fillStyle = S.C(PAP, 1); g.fill(); g.strokeStyle = S.C(INK, 0.4); g.lineWidth = 1.2; g.stroke(); g.restore(); }
      else { g.save(); g.scale(-1, 1); head([-L[0], L[1]], 1, false); g.restore(); }
      head(C, 0.2, ph === 3);
      if (ph === 3) glow(g, S, C[0] + 12, C[1] - 18, 60, [255, 80, 60], 0.3);
    }
  };

  /* 5 - May - Chronos, the Clock Eater: an alarm clock that eats time */
  B.chronos = {
    aura: [255, 190, 80], head: [0, -100],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 12; i++) { var p = drift(i, t, vw, vh, 0.03, -1, 2); txt(g, S, String((i % 12) + 1), p[0], p[1], 12 + rnd(i, 3) * 10, [255, 210, 130], 0.12 + 0.2 * sin(p[2] * PI), sin(t + i) * 0.4); }
    },
    draw: function (g, t, S) {
      var BR = [214, 164, 72], DB = [112, 76, 30], FACE = [246, 236, 206], INK = [52, 36, 20], ph = S.ph, i, a, sp = 1 + (ph - 1) * 1.6;
      function gear(x, y, r, n, rot, c) { g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); for (var q = 0; q < n * 2; q++) { var aa = q / (n * 2) * TAU, rr2 = q % 2 ? r : r * 0.78; g.lineTo(cos(aa - 0.06) * rr2, sin(aa - 0.06) * rr2); g.lineTo(cos(aa + 0.06 + PI / n * 0.6) * rr2, sin(aa + 0.06 + PI / n * 0.6) * rr2); } g.closePath(); g.fillStyle = S.C(c, 1); g.fill(); circ(g, 0, 0, r * 0.3); g.fillStyle = S.C(INK, 0.8); g.fill(); g.restore(); }
      /* gears behind, legs, pendulum */
      gear(-92, 20 + (ph === 3 ? 12 : 0), 32, 9, t * 0.9 * sp, DB); gear(96, 0, 26, 8, -t * 1.2 * sp, DB); gear(-112, -30, 16, 7, -t * 1.6 * sp, BR);
      for (i = -1; i <= 1; i += 2) { g.strokeStyle = S.C(DB, 1); g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(i * 42, 80); g.lineTo(i * 62, 116); g.stroke(); ell(g, i * 66, 118, 16, 7); g.fillStyle = S.C(BR, 1); g.fill(); }
      var pa = sin(t * 2.2 * sp) * 0.5; g.save(); g.translate(0, 86); g.rotate(pa); g.strokeStyle = S.C(BR, 1); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke(); circ(g, 0, 36, 10); g.fillStyle = S.C(BR, 1); g.fill(); circ(g, -3, 33, 3); g.fillStyle = "rgba(255,255,255,.5)"; g.fill(); g.restore();
      /* bells and hammer */
      var shake = (ph >= 2 && !S.still ? sin(t * 40) * (ph - 1) * 2.2 : 0);
      for (i = -1; i <= 1; i += 2) { g.save(); g.translate(i * 50 + shake, -84); g.rotate(i * 0.5); g.beginPath(); g.ellipse(0, 0, 30, 24, 0, PI, TAU); g.closePath(); g.fillStyle = vgrad(g, S, -24, 0, [255, 224, 130], BR, 1); g.fill(); g.fillStyle = S.C(DB, 1); g.fillRect(-4, 0, 8, 14); g.restore(); }
      g.save(); g.translate(0, -92); g.rotate(sin(t * (ph >= 2 ? 30 : 3)) * (ph >= 2 ? 0.5 : 0.12)); g.fillStyle = S.C(DB, 1); g.fillRect(-2.5, -6, 5, 24); circ(g, 0, -10, 9); g.fillStyle = S.C(BR, 1); g.fill(); g.restore();
      if (ph === 3) for (i = -1; i <= 1; i += 2) { g.strokeStyle = S.C([200, 200, 210], 0.95); g.lineWidth = 2.6; g.beginPath(); for (var q = 0; q <= 30; q++) { var sx = i * (70 + q * 1.5) + sin(q * 1.1) * 9, sy = -52 - q * 1.6 + cos(q * 1.1) * 7 + sin(t * 6 + q * 0.3) * 2; if (q) g.lineTo(sx, sy); else g.moveTo(sx, sy); } g.stroke(); }
      /* the clock */
      circ(g, 0, 6, 88); g.fillStyle = vgrad(g, S, -82, 94, [250, 206, 110], DB, 1); g.fill();
      circ(g, 0, 6, 74); g.fillStyle = S.C(FACE, 1); g.fill(); var rg = g.createRadialGradient(0, 6, 30, 0, 6, 74); rg.addColorStop(0, "rgba(0,0,0,0)"); rg.addColorStop(1, S.C(DB, 0.35)); g.fillStyle = rg; g.fill();
      for (i = 0; i < 12; i++) { a = i / 12 * TAU - PI / 2; var off = ph === 3 && (i === 4 || i === 7 || i === 9) ? 1 : 0; g.save(); g.translate(cos(a) * 64, 6 + sin(a) * 64 + off * (10 + sin(t * 3 + i) * 3)); g.rotate(a + PI / 2 + off * 0.7); g.fillStyle = S.C(INK, 0.85); g.fillRect(-1.6, -5, 3.2, i % 3 ? 7 : 12); g.restore(); }
      /* hands (they race when it is angry) */
      var hm = t * 0.9 * sp * sp, hh = hm / 6;
      g.strokeStyle = S.C(INK, 1); g.lineCap = "round"; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -14); g.lineTo(sin(hh) * 30, -14 - cos(hh) * 30); g.stroke();
      g.lineWidth = 3.2; g.beginPath(); g.moveTo(0, -14); g.lineTo(sin(hm) * 46, -14 - cos(hm) * 46); g.stroke(); circ(g, 0, -14, 5); g.fillStyle = S.C([200, 60, 50], 1); g.fill();
      /* eyes at ten and two */
      eye(g, S, -30, -22, 12, { c: [255, 190, 60], slant: -1, brow: INK }); eye(g, S, 30, -22, 12, { c: [255, 190, 60], slant: 1, brow: INK });
      /* the mouth that eats the hours */
      var mo = 10 + 8 * abs(sin(t * 2.2)) + ph * 3 + S.atk * 14;
      g.beginPath(); g.moveTo(-44, 30); g.quadraticCurveTo(0, 30 - 8, 44, 30); g.quadraticCurveTo(0, 30 + mo * 2.6, -44, 30); g.closePath(); g.fillStyle = S.C([44, 16, 14], 1); g.fill();
      if (ph === 3) glow(g, S, 0, 40, 40, [255, 90, 50], 0.45);
      g.fillStyle = "#fffdf2"; for (i = 0; i < 6; i++) { var tx = -34 + i * 13.5; poly(g, [tx - 5, 28 - (1 - abs(i - 2.5) / 3) * 3, tx + 5, 28 - (1 - abs(i - 2.5) / 3) * 3, tx, 40]); g.fill(); }
      if (ph >= 2) { crack(g, S, 20, -50, 60, 1.9, 4, [255, 255, 255], 1.6); crack(g, S, -50, 0, 40, 0.3, 5, [255, 255, 255], 1.4); }
      g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 6; g.beginPath(); g.arc(0, 6, 62, -2.6, -1.9); g.stroke();
    }
  };

  /* 6 - June - The Careless Kraken: an ink squid that scatters wrong answers */
  B.kraken = {
    aura: [70, 120, 255], head: [0, -108],
    back: function (g, t, S, vw, vh) {
      var i; for (i = 0; i < 18; i++) { var p = drift(i, t, vw, vh, 0.06, -1, 4); circ(g, p[0], p[1], 2 + rnd(i, 1) * 4); g.strokeStyle = S.C([150, 200, 255], 0.3 * sin(p[2] * PI)); g.lineWidth = 1.2; g.stroke(); }
      if (S.ph >= 2) for (i = 0; i < 6; i++) { blob(g, (i - 2.5) * 62, 70 + sin(t * 0.5 + i) * 12, 58, 40, 8, 0.14, t, i); g.fillStyle = S.C([8, 10, 40], 0.3 + S.rage * 0.2); g.fill(); }
    },
    draw: function (g, t, S) {
      var INK = [44, 66, 150], LT = [96, 140, 236], BEL = [160, 196, 255], DK = [16, 22, 66], SUC = [214, 170, 244], ph = S.ph, i, amp = 0.3 + ph * 0.14;
      /* the back tentacles */
      var A = [-2.5, -1.9, -1.2, -0.6, 0.6, 1.2, 1.9, 2.5];
      for (i = 0; i < 8; i++) { tentacle(g, S, A[i] * 15, 30, PI / 2 + A[i] * 0.5, 128 + (i % 2) * 22, 17, t, i * 1.3, INK, DK, amp, i % 2 ? SUC : null); }
      /* two front arms holding papers with careless sums */
      var SUMS = [["2+2=5", "7x8=54"], ["x\u00b2=2x", "1/2=0.2"]];
      for (i = -1; i <= 1; i += 2) {
        var e = tentacle(g, S, i * 44, 14, i > 0 ? -0.35 : PI + 0.35, 80, 14, t, i * 2 + 9, LT, INK, amp * 0.8, SUC);
        g.save(); g.translate(e[0] + i * 6, e[1] - 12); g.rotate(i * 0.2 + sin(t * 1.6 + i) * 0.2); g.fillStyle = S.C([244, 240, 226], 1); g.fillRect(-21, -15, 42, 30);
        txt(g, S, SUMS[i < 0 ? 0 : 1][0], 0, -5, 9.5, [40, 50, 90], 1); txt(g, S, SUMS[i < 0 ? 0 : 1][1], 0, 6, 9.5, [40, 50, 90], 1);
        g.strokeStyle = S.C([226, 50, 50], 0.95); g.lineWidth = 2.2; g.lineCap = "round"; g.beginPath(); g.moveTo(-15, -11); g.lineTo(15, 11); g.moveTo(15, -11); g.lineTo(-15, 11); g.stroke(); g.restore();
      }
      /* the head */
      var by = -34 + sin(t * 1.5) * 4;
      g.beginPath(); g.moveTo(-58, by + 52); g.bezierCurveTo(-84, by - 10, -56, by - 96, 0, by - 100); g.bezierCurveTo(56, by - 96, 84, by - 10, 58, by + 52); g.quadraticCurveTo(0, by + 76, -58, by + 52); g.closePath();
      var gr = g.createRadialGradient(-20, by - 50, 8, 0, by - 20, 100); gr.addColorStop(0, S.C(LT, 1)); gr.addColorStop(0.6, S.C(INK, 1)); gr.addColorStop(1, S.C(DK, 1)); g.fillStyle = gr; g.fill();
      for (i = 0; i < 9; i++) { circ(g, (rnd(i, 1) - 0.5) * 80, by - 88 + rnd(i, 2) * 50, 3 + rnd(i, 3) * 6); g.fillStyle = S.C(BEL, 0.22); g.fill(); }
      for (i = -1; i <= 1; i += 2) { poly(g, [i * 52, by - 54, i * 92, by - 76 + sin(t * 2 + i) * 5, i * 62, by - 18]); g.fillStyle = S.C(INK, 1); g.fill(); }   /* fins */
      for (i = -1; i <= 1; i += 2) {
        ell(g, i * 28, by + 14, 20, 22); g.fillStyle = S.C([246, 226, 120], 1); g.fill();
        if (S.dead > 0.45) eye(g, S, i * 28, by + 14, 14, { c: [40, 30, 60] });
        else { var op = 1 - S.blink * 0.9; g.save(); g.translate(i * 28, by + 14); g.scale(1, max(0.1, op)); circ(g, sin(t * 0.6) * 4, 0, 15); g.fillStyle = S.C(ph === 3 ? [255, 90, 70] : [255, 170, 60], 1); g.fill(); rr(g, -11 + sin(t * 0.6) * 4, -4.5 - ph * 0.5, 22, 9 + ph, 4); g.fillStyle = S.C(BLACK, 1); g.fill(); circ(g, -6, -8, 3.5); g.fillStyle = "rgba(255,255,255,.8)"; g.fill(); g.restore();
          g.strokeStyle = S.C(DK, 1); g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(i * 50, by - 14 - S.rage * 2); g.lineTo(i * 8, by - 6 + S.rage * 12); g.stroke(); }
        if (ph === 3) glow(g, S, i * 28, by + 14, 44, [255, 80, 60], 0.35);
      }
      ell(g, 0, by + 48, 9 + S.atk * 6, 5 + ph * 2 + S.atk * 8); g.fillStyle = S.C(DK, 1); g.fill();
      if (ph === 3) for (i = 0; i < 6; i++) { var sl = (t * 0.7 + i * 0.17) % 1, sa = rnd(i, 4) * TAU; circ(g, cos(sa) * sl * 120, by + 40 + sin(sa) * sl * 70, 8 * (1 - sl) + 2); g.fillStyle = S.C([6, 8, 30], 0.7 * (1 - sl)); g.fill(); }
    }
  };

  /* 7 - July - Sir Forget-a-Lot: a ghost knight who makes facts fade */
  B.ghost = {
    aura: [90, 240, 210], head: [0, -112],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 11; i++) { var p = drift(i, t, vw, vh, 0.04, -1, 6); txt(g, S, "?", p[0], p[1], 14 + rnd(i, 1) * 16, [150, 250, 230], 0.28 * sin(p[2] * PI), sin(t * 0.8 + i) * 0.5); }
    },
    draw: function (g, t, S) {
      var GH = [160, 246, 226], DP = [30, 116, 116], ST = [176, 190, 206], DS = [72, 88, 104], PL = [255, 92, 124], ph = S.ph, i, x;
      var flick = ph >= 2 && !S.still ? 0.82 + 0.18 * sin(t * 23) * sin(t * 7) : 1, al = (ph === 3 ? 0.74 : 0.9) * flick;
      /* the ghost body with a waving tail */
      g.beginPath(); g.moveTo(-70, -30); g.bezierCurveTo(-74, -96, 74, -96, 70, -30);
      var n = ph === 3 ? 9 : 6, wv = 12 + ph * 3; g.lineTo(74, 86);
      for (i = 0; i <= n; i++) { x = 74 - i / n * 148; var y = 100 + (i % 2 ? -wv : wv) * (0.7 + 0.3 * sin(t * 3 + i)) + (i === Math.floor(n / 2) ? 22 : 0); g.quadraticCurveTo(x + 148 / n / 2, y, x, 92 + sin(t * 2.4 + i) * 4); }
      g.closePath();
      var gr = g.createLinearGradient(0, -90, 0, 126); gr.addColorStop(0, S.C(GH, al)); gr.addColorStop(0.55, S.C(mixc(GH, DP, 0.45), al * 0.82)); gr.addColorStop(1, S.C(DP, 0.06)); g.fillStyle = gr; g.fill();
      glow(g, S, 0, 10, 120, [90, 240, 210], 0.16);
      if (ph === 3) for (i = 0; i < 4; i++) { ell(g, [-34, 30, -12, 40][i], [30, 48, 70, 4][i], 9 + i * 2, 13 + i, 0.4); g.fillStyle = "rgba(3,4,5,.55)"; g.fill(); }   /* fading away */
      /* shoulder plates and a chest plate */
      for (i = -1; i <= 1; i += 2) { g.beginPath(); g.ellipse(i * 60, -34, 30, 22, i * 0.3, PI, TAU); g.closePath(); g.fillStyle = vgrad(g, S, -56, -34, ST, DS, 1); g.fill(); }
      poly(g, [-34, -22, 34, -22, 26, 30, 0, 44, -26, 30]); g.fillStyle = vgrad(g, S, -22, 44, ST, DS, 0.92); g.fill();
      txt(g, S, "?", 0, 8, 34, DS, 0.9);
      /* gauntlets: a shield on one side, a broken sword on the other */
      var lx = -108 + sin(t * 1.5) * 6, ly = 16 + cos(t * 1.9) * 9;
      poly(g, [lx - 24, ly - 30, lx + 24, ly - 30, lx + 24, ly + 6, lx, ly + 34, lx - 24, ly + 6]); g.fillStyle = vgrad(g, S, ly - 30, ly + 34, ST, DS, 1); g.fill();
      poly(g, [lx - 16, ly - 22, lx + 16, ly - 22, lx + 16, ly + 3, lx, ly + 23, lx - 16, ly + 3]); g.fillStyle = S.C(DP, 0.8); g.fill(); txt(g, S, "?", lx, ly - 3, 22, GH, 0.95);
      var rx = 106 + sin(t * 1.5 + 2) * 6, ry = 18 + cos(t * 1.9 + 1) * 9, sw = -0.5 + sin(t * 1.3) * 0.25 - S.atk * 1.0;
      g.save(); g.translate(rx, ry); g.rotate(sw);
      poly(g, [-5, -8, -5, -70, 2, -58, 5, -76, 5, -8]); g.fillStyle = vgrad(g, S, -76, -8, [236, 244, 250], ST, 1); g.fill(); if (ph === 3) glow(g, S, 0, -44, 38, [120, 250, 230], 0.5);
      g.fillStyle = S.C(DS, 1); g.fillRect(-16, -10, 32, 6); g.fillRect(-4, -4, 8, 18); circ(g, 0, 4, 13); g.fillStyle = S.C(ST, 1); g.fill(); g.restore();
      /* the helmet */
      var hy = -70 + sin(t * 1.6) * 3; g.save(); g.translate(0, hy); g.rotate(ph === 3 ? 0.08 : 0);
      g.save(); g.translate(0, -42); g.rotate(ph >= 2 ? 0.9 : 0.15 + sin(t * 2) * 0.12); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(10, -40, 54, -44, 62, -10 + sin(t * 3) * 5); g.bezierCurveTo(40, -22, 20, -14, 6, 4); g.closePath(); g.fillStyle = S.C(PL, 1); g.fill(); g.restore();
      g.beginPath(); g.moveTo(-40, 28); g.lineTo(-42, -10); g.bezierCurveTo(-42, -56, 42, -56, 42, -10); g.lineTo(40, 28); g.lineTo(14, 40); g.lineTo(0, 30); g.lineTo(-14, 40); g.closePath(); g.fillStyle = vgrad(g, S, -46, 40, ST, DS, 1); g.fill();
      g.fillStyle = S.C(BLACK, 0.96); rr(g, -31, -14, 62, 17, 5); g.fill(); g.fillRect(-5, -14, 10, 44);                 /* the T-shaped opening */
      g.strokeStyle = S.C([226, 234, 242], 0.7); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -16); g.stroke();
      eye(g, S, -15, -5.5, 6, { c: ph === 3 ? [255, 120, 60] : [120, 255, 230] }); eye(g, S, 15, -5.5, 6, { c: ph === 3 ? [255, 120, 60] : [120, 255, 230] });
      if (ph >= 2) crack(g, S, 18, -40, 44, 1.5, 3, BLACK, 2.2);
      if (ph === 3) { poly(g, [-42, -8, -24, -20, -30, 2, -44, 12]); g.fillStyle = S.C(BLACK, 0.9); g.fill(); for (i = -1; i <= 1; i += 2) { var fl = (t * 2 + i) % 1; circ(g, i * 15, -12 - fl * 16, 5 * (1 - fl)); g.fillStyle = S.C([255, 150, 60], 0.8 * (1 - fl)); g.fill(); } }
      g.restore();
    }
  };

  /* 8 - August - The Distraction Dragon: every scale a notification */
  B.dragon = {
    aura: [80, 230, 150], head: [12, -112],
    back: function (g, t, S, vw, vh) {
      var IC = ["...", "!", "+1", "@", "#", ":)"], i;
      for (i = 0; i < 9; i++) {
        var a = t * (0.3 + S.rage * 0.3) + i * TAU / 9, x = cos(a) * (vw * 0.42), y = -20 + sin(a * 1.3 + i) * (vh * 0.34), c = [[255, 90, 110], [90, 170, 255], [120, 230, 140]][i % 3];
        g.save(); g.translate(x, y); g.rotate(sin(t + i) * 0.2); rr(g, -15, -11, 30, 20, 7); g.fillStyle = S.C(c, 0.55); g.fill(); poly(g, [-8, 8, -11, 15, -2, 9]); g.fill(); txt(g, S, IC[i % IC.length], 0, -1, 11, WHITE, 0.9); g.restore();
      }
      for (i = 0; i < 16; i++) { var p = drift(i, t, vw, vh, 0.07, -1, 8); circ(g, p[0], p[1], 1.2 + rnd(i, 2) * 2); g.fillStyle = S.C([255, 170, 60], 0.55 * sin(p[2] * PI)); g.fill(); }
    },
    draw: function (g, t, S) {
      var SC = [44, 176, 124], DK = [14, 84, 72], BEL = [236, 214, 124], HORN = [244, 234, 206], WING = [124, 64, 186], WD = [60, 26, 104], FIRE = [255, 150, 40], ph = S.ph, i, k;
      /* wings */
      var flap = sin(t * 1.8) * 0.12;
      for (i = -1; i <= 1; i += 2) {
        g.save(); g.translate(i * 34, -18); g.scale(i, 1); g.rotate(-0.1 + flap);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(60, -76); g.lineTo(128, -84); g.quadraticCurveTo(112, -46, 122, -20); g.quadraticCurveTo(96, -26, 92, 6); g.quadraticCurveTo(66, -8, 54, 26); g.quadraticCurveTo(30, 10, 0, 30); g.closePath();
        g.fillStyle = vgrad(g, S, -84, 30, WING, WD, 0.96); g.fill();
        g.strokeStyle = S.C(DK, 1); g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, -76); g.lineTo(128, -84); g.moveTo(60, -76); g.lineTo(122, -20); g.moveTo(60, -76); g.lineTo(92, 6); g.moveTo(60, -76); g.lineTo(54, 26); g.stroke();
        poly(g, [60, -76, 56, -96, 68, -80]); g.fillStyle = S.C(HORN, 1); g.fill();
        if (ph >= 2) { g.globalCompositeOperation = "destination-out"; ell(g, 92, -44, 9, 13, 0.4); g.fill(); ell(g, 70, -8, 7, 10, -0.3); g.fill(); if (ph === 3) { poly(g, [108, -60, 128, -84, 122, -20, 110, -30]); g.fill(); ell(g, 40, 6, 8, 8); g.fill(); } g.globalCompositeOperation = "source-over"; }
        g.restore();
      }
      /* tail */
      g.strokeStyle = S.C(DK, 1); g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.moveTo(-40, 90); g.bezierCurveTo(-110, 110, -130, 60, -112, 30 + sin(t * 2) * 8); g.stroke();
      g.save(); g.translate(-112, 30 + sin(t * 2) * 8); g.rotate(-0.6 + sin(t * 2) * 0.2); poly(g, [0, -22, 14, 0, 0, 10, -14, 0]); g.fillStyle = S.C(SC, 1); g.fill(); g.restore();
      /* the body and its belly plates */
      g.beginPath(); g.moveTo(-58, 114); g.bezierCurveTo(-76, 40, -52, -20, -6, -26); g.bezierCurveTo(46, -22, 74, 40, 58, 114); g.closePath(); g.fillStyle = vgrad(g, S, -26, 114, SC, DK, 1); g.fill();
      for (k = 0; k < 6; k++) { rr(g, -30 + k * 1.5, 8 + k * 17, 60 - k * 3, 14, 7); g.fillStyle = S.C(ph === 3 ? mixc(BEL, FIRE, 0.5 + 0.3 * sin(t * 5 + k)) : BEL, 0.95); g.fill(); }
      if (ph === 3) glow(g, S, 0, 50, 70, FIRE, 0.45);
      for (i = -1; i <= 1; i += 2) { ell(g, i * 52, 110, 22, 10); g.fillStyle = S.C(SC, 1); g.fill(); for (k = -1; k <= 1; k++) { poly(g, [i * 52 + k * 11 - 4, 112, i * 52 + k * 11, 124, i * 52 + k * 11 + 4, 112]); g.fillStyle = S.C(HORN, 1); g.fill(); } }
      /* the neck and head */
      var hx = 12 + sin(t * 1.2) * 7, hy = -86 + cos(t * 1.5) * 4 + S.atk * 22;
      g.strokeStyle = S.C(SC, 1); g.lineWidth = 34; g.beginPath(); g.moveTo(-2, -10); g.bezierCurveTo(-26, -46, 0, -70, hx, hy + 6); g.stroke();
      g.strokeStyle = S.C(BEL, 0.9); g.lineWidth = 12; g.beginPath(); g.moveTo(4, -6); g.bezierCurveTo(-16, -44, 8, -66, hx + 6, hy + 12); g.stroke();
      for (k = 0; k < 5; k++) { var q = k / 5, sxp = lerp(-22, hx - 20, q) - sin(q * PI) * 18, syp = lerp(-22, hy - 6, q); poly(g, [sxp, syp + 8, sxp - 12, syp - 4, sxp + 4, syp - 6]); g.fillStyle = S.C(DK, 1); g.fill(); }
      g.save(); g.translate(hx, hy); g.rotate(0.1 + sin(t * 1.2) * 0.06);
      var jaw = 0.12 + 0.1 * abs(sin(t * 1.7)) + S.atk * 0.55 + (ph - 1) * 0.08;
      for (i = -1; i <= 1; i += 2) { g.save(); g.translate(i * 20, -18); g.rotate(i * 0.5); poly(g, [-7, 0, 0, -44, 7, 0]); g.fillStyle = vgrad(g, S, -44, 0, HORN, [170, 150, 120], 1); g.fill(); g.restore(); }
      for (i = -1; i <= 1; i += 2) { poly(g, [i * 34, -8, i * 62, -22, i * 40, 10]); g.fillStyle = S.C(WING, 1); g.fill(); }      /* frills */
      g.save(); g.translate(0, 14); g.rotate(jaw * 0.6); poly(g, [-24, 0, 24, 0, 16, 40, 0, 48, -16, 40]); g.fillStyle = S.C(DK, 1); g.fill(); poly(g, [-18, 2, 18, 2, 12, 34, -12, 34]); g.fillStyle = S.C([120, 30, 40], 1); g.fill();
      if (S.atk > 0.05 || ph === 3) glow(g, S, 0, 26, 30 + S.atk * 26, FIRE, 0.55 + S.atk * 0.3);
      for (k = -1; k <= 1; k += 2) { poly(g, [k * 14 - 3, 2, k * 14, 13, k * 14 + 3, 2]); g.fillStyle = "#fffdf2"; g.fill(); } g.restore();
      poly(g, [-34, -8, -22, -30, 22, -30, 34, -8, 22, 30, 12, 46, -12, 46, -22, 30]); g.fillStyle = vgrad(g, S, -30, 46, SC, DK, 1); g.fill();
      poly(g, [-10, -30, 10, -30, 6, 30, -6, 30]); g.fillStyle = S.C(WHITE, 0.1); g.fill();
      for (i = -1; i <= 1; i += 2) { ell(g, i * 7, 38, 3, 4); g.fillStyle = S.C(BLACK, 0.9); g.fill(); var sm = (t * 0.6 + (i > 0 ? 0.5 : 0)) % 1; circ(g, i * 9, 38 + 4 - sm * 26 * -1, 3 + sm * 6); g.fillStyle = S.C([220, 220, 220], 0.22 * (1 - sm)); g.fill(); }
      for (i = -1; i <= 1; i += 2) { poly(g, [i * 6, 22, i * 14, 14, i * 12, 26]); g.fillStyle = "#fffdf2"; g.fill(); }
      eye(g, S, -17, -6, 8.5, { c: [255, 220, 70], slit: true, slant: -1, brow: DK }); eye(g, S, 17, -6, 8.5, { c: [255, 220, 70], slit: true, slant: 1, brow: DK });
      g.restore();
      if (ph >= 2) for (i = 0; i < 6; i++) { var fl = (t * 0.9 + i * 0.17) % 1; circ(g, (rnd(i, 5) - 0.5) * 150, 110 - fl * 120, 5 * (1 - fl) + 1); g.fillStyle = S.C(i % 2 ? FIRE : [255, 220, 90], 0.75 * (1 - fl)); g.fill(); }
    }
  };

  /* 9 - September - Queen Quadratica: a queen whose gown is a parabola */
  B.quadratica = {
    aura: [255, 110, 190], head: [0, -116],
    back: function (g, t, S, vw, vh) {
      var i, SY = ["x\u00b2", "\u00b1", "\u221a", "\u03c0", "b\u00b2\u22124ac", "\u2211", "=0", "x"];
      g.strokeStyle = S.C([255, 160, 210], 0.13); g.lineWidth = 1; for (i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(i * 30, -vh / 2); g.lineTo(i * 30, vh / 2); g.stroke(); }
      for (i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(-vw / 2, i * 30); g.lineTo(vw / 2, i * 30); g.stroke(); }
      g.strokeStyle = S.C([255, 200, 230], 0.3); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-vw / 2, 96); g.lineTo(vw / 2, 96); g.moveTo(0, -vh / 2); g.lineTo(0, vh / 2); g.stroke();
      for (i = 0; i < 10; i++) { var p = drift(i, t, vw, vh, 0.03, -1, 9); txt(g, S, SY[i % SY.length], p[0], p[1], 12 + rnd(i, 1) * 9, [255, 190, 225], 0.3 * sin(p[2] * PI), sin(t * 0.6 + i) * 0.3, "700 italic"); }
    },
    draw: function (g, t, S) {
      var ROSE = [255, 110, 170], GD = [255, 206, 92], VI = [140, 90, 230], DK = [42, 20, 66], SKIN = [250, 226, 236], ph = S.ph, i, k;
      /* shapes that orbit her */
      for (i = 0; i < 5; i++) { var a = t * (0.5 + ph * 0.3) + i * TAU / 5, ox = cos(a) * 128, oy = -10 + sin(a) * 40, n = 3 + (i % 4); if (sin(a) < 0.1) { g.save(); g.translate(ox, oy); g.rotate(t * 1.4 + i); g.strokeStyle = S.C(i % 2 ? GD : [130, 230, 255], 0.9); g.lineWidth = 2.2; g.beginPath(); for (k = 0; k <= n; k++) { var b = k / n * TAU; if (k) g.lineTo(cos(b) * 11, sin(b) * 11); else g.moveTo(11, 0); } g.stroke(); g.restore(); } }
      /* the gown: y = a x\u00b2, opening downwards. In phase 3 it breaks into triangles. */
      function gownPath() { g.beginPath(); g.moveTo(0, -34); for (var q = 1; q <= 20; q++) { var x = q / 20 * 96; g.lineTo(x, -34 + (x * x) / 62 + (q === 20 ? 0 : 0)); } g.lineTo(96, 116); for (q = 6; q >= -6; q--) g.lineTo(q * 16, 116 + (abs(q) % 2 ? 0 : 9)); g.lineTo(-96, 116); for (q = 20; q >= 1; q--) { x = -q / 20 * 96; g.lineTo(x, -34 + (x * x) / 62); } g.closePath(); }
      g.save(); gownPath(); g.fillStyle = vgrad(g, S, -34, 124, VI, DK, 1); g.fill(); g.clip();
      g.strokeStyle = S.C([200, 170, 255], 0.28); g.lineWidth = 1; for (i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(i * 16, -40); g.lineTo(i * 22, 130); g.stroke(); } for (i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-110, -20 + i * 18); g.quadraticCurveTo(0, -30 + i * 20, 110, -20 + i * 18); g.stroke(); }
      if (ph === 3) { g.lineJoin = "round"; for (i = 0; i < 7; i++) { var x0 = -78 + i * 26, x1 = x0 + (rnd(i, 3) - 0.5) * 30, y1 = 20 + rnd(i, 2) * 50; g.beginPath(); g.moveTo(x0, 130); g.lineTo(x0 + (x1 - x0) * 0.5 + 8, (130 + y1) / 2); g.lineTo(x1, y1); g.strokeStyle = "rgba(3,4,5,.95)"; g.lineWidth = 5; g.stroke(); g.strokeStyle = S.C([255, 120, 150], 0.8); g.lineWidth = 1.2; g.stroke(); } }
      g.restore();
      g.strokeStyle = S.C(GD, 1); g.lineWidth = 3.5; g.lineJoin = "round"; g.beginPath(); for (i = -20; i <= 20; i++) { var xx = i / 20 * 96, yy = -34 + xx * xx / 62; if (i === -20) g.moveTo(xx, yy); else g.lineTo(xx, yy); } g.stroke();
      if (ph >= 2) for (i = -1; i <= 1; i += 2) { glow(g, S, i * 96, 114, 26, RED, 0.7); circ(g, i * 96, 114, 5); g.fillStyle = S.C([255, 90, 80], 1); g.fill(); txt(g, S, i < 0 ? "\u03b1" : "\u03b2", i * 96, 132, 12, [255, 170, 160], 0.95, 0, "700 italic"); }
      /* arms: a pair of compasses in one hand, a set square in the other */
      g.strokeStyle = S.C(SKIN, 1); g.lineWidth = 7; g.lineCap = "round";
      var ay = -6 + sin(t * 1.4) * 5; g.beginPath(); g.moveTo(-16, -26); g.quadraticCurveTo(-52, -10, -84, ay - 30); g.stroke(); g.beginPath(); g.moveTo(16, -26); g.quadraticCurveTo(54, -8, 88, ay - 20); g.stroke();
      g.save(); g.translate(-86, ay - 34); g.rotate(sin(t * 1.4) * 0.12 - S.atk * 0.7); g.strokeStyle = S.C(GD, 1); g.lineWidth = 4; var sp = 0.28 + 0.12 * sin(t * 2) + ph * 0.05; g.beginPath(); g.moveTo(0, -66); g.lineTo(-sin(sp) * 76, -66 + cos(sp) * 76); g.moveTo(0, -66); g.lineTo(sin(sp) * 76, -66 + cos(sp) * 76); g.stroke(); circ(g, 0, -66, 7); g.fillStyle = S.C(GD, 1); g.fill(); glow(g, S, 0, -66, 24, GD, 0.5); g.restore();
      g.save(); g.translate(92, ay - 24); g.rotate(0.3 + sin(t * 1.4 + 1) * 0.12); poly(g, [0, -46, 0, 8, 40, 8]); g.fillStyle = S.C([130, 230, 255], 0.35); g.fill(); g.strokeStyle = S.C([130, 230, 255], 1); g.lineWidth = 3; g.stroke(); g.restore();
      /* neck, head, hair, crown */
      var hy = -70 + sin(t * 1.6) * 2.5; g.fillStyle = S.C(SKIN, 1); g.fillRect(-6, -50, 12, 20);
      rr(g, -22, -40, 44, 12, 6); g.fillStyle = S.C(GD, 1); g.fill(); circ(g, 0, -34, 5); g.fillStyle = S.C(ROSE, 1); g.fill();
      g.save(); g.translate(0, hy);
      for (i = -1; i <= 1; i += 2) { poly(g, [i * 10, -24, i * 52, -8, i * 40, 34, i * 16, 14]); g.fillStyle = S.C(ROSE, 1); g.fill(); poly(g, [i * 52, -8, i * 40, 34, i * 34, 6]); g.fillStyle = S.C(DK, 0.35); g.fill(); }
      poly(g, [0, -32, 26, -4, 0, 34, -26, -4]); g.fillStyle = S.C(SKIN, 1); g.fill(); poly(g, [0, -32, 26, -4, 0, 34]); g.fillStyle = S.C(ROSE, 0.16); g.fill();
      for (i = -1; i <= 1; i += 2) {
        if (S.dead > 0.45) eye(g, S, i * 11, -3, 6, { c: DK });
        else { var op = 1 - S.blink * 0.9; g.save(); g.translate(i * 11, -3); g.scale(1, max(0.1, op)); poly(g, [-i * 8, -1, i * 9, -6 - ph, i * 7, 4]); g.fillStyle = S.C(ph === 3 ? [255, 60, 60] : DK, 1); g.fill(); g.restore(); if (ph === 3) glow(g, S, i * 11, -3, 16, RED, 0.6); }
      }
      g.strokeStyle = S.C([200, 60, 110], 1); g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(-6, 16); g.quadraticCurveTo(0, 16 - ph * 1.6 + 3, 6, 16); g.stroke();
      var ch = 22 + ph * 9; for (i = -2; i <= 2; i++) { poly(g, [i * 11 - 7, -26 + abs(i) * 4, i * 13, -26 - ch + abs(i) * 9, i * 11 + 7, -26 + abs(i) * 4]); g.fillStyle = vgrad(g, S, -26 - ch, -22, [255, 240, 170], GD, 1); g.fill(); }
      rr(g, -30, -30 + 2, 60, 9, 4); g.fillStyle = S.C(GD, 1); g.fill(); for (i = -1; i <= 1; i++) { circ(g, i * 18, -23.5, 3.4); g.fillStyle = S.C(i ? [130, 230, 255] : ROSE, 1); g.fill(); }
      glow(g, S, 0, -26 - ch + 6, 22, GD, 0.5);
      g.restore();
    }
  };

  /* 10 - October - The Syntax Spider: a machine spider with a screen for a face */
  B.spider = {
    aura: [70, 255, 140], head: [0, -70],
    back: function (g, t, S, vw, vh) {
      var CH = ["{", "}", ";", "0", "1", "//", "()", "=>", "if", "[]"], i;
      for (i = 0; i < 26; i++) { var p = drift(i, t, vw, vh, 0.08 + rnd(i, 3) * 0.06, 1, 2); txt(g, S, CH[(i + Math.floor(t * 2 + i)) % CH.length], Math.round(p[0] / 22) * 22, p[1], 12, S.ph === 3 && i % 4 === 0 ? [255, 90, 90] : [80, 255, 140], 0.1 + 0.3 * (1 - p[2]), 0, "700"); }
      g.strokeStyle = S.C([200, 255, 220], 0.5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -vh / 2); g.lineTo(0, -40); g.stroke();
    },
    draw: function (g, t, S) {
      var SH = [44, 54, 66], ST = [116, 132, 148], GR = [80, 255, 140], DG = [10, 70, 40], ph = S.ph, i, k, SCR = ph >= 2 ? (ph === 3 ? [255, 80, 80] : (sin(t * 9) > 0.3 ? [255, 190, 70] : GR)) : GR;
      /* eight jointed legs (six from phase 3) */
      for (i = 0; i < 8; i++) {
        var side = i < 4 ? -1 : 1, j = i % 4; if (ph === 3 && (i === 2 || i === 5)) { g.save(); g.translate(side * (34 + j * 5), 0); poly(g, [-5, -4, 5, -6, 8, 4, -2, 8]); g.fillStyle = S.C(ST, 1); g.fill(); if (!S.still && sin(t * 20 + i) > 0.2) { g.strokeStyle = "rgba(255,240,140,.95)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(side * 6, 0); g.lineTo(side * 16, -8 + rnd(Math.floor(t * 12), i) * 16); g.lineTo(side * 22, 2); g.stroke(); } g.restore(); continue; }
        var cyc = t * (2.2 + ph * 0.5) + j * 1.6 + (side > 0 ? PI : 0), lift = max(0, sin(cyc)) * 12, reach = cos(cyc) * 9;
        var hx = side * (30 + j * 6), hy2 = -6 + j * 7, fx = side * (118 - abs(j - 1.5) * 16 + reach * 0.6) + (S.dead ? side * 14 : 0), fy = 34 + j * 26 - lift - (j === 0 ? 50 : 0) + (S.dead ? 12 : 0);
        var kx = (hx + fx) / 2 + side * 14, ky = min(hy2, fy) - 44 + j * 6 - lift * 0.5 + (S.dead ? 40 : 0);
        g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = S.C(SH, 1); g.lineWidth = 9; g.beginPath(); g.moveTo(hx, hy2); g.lineTo(kx, ky); g.stroke(); g.strokeStyle = S.C(ST, 1); g.lineWidth = 6; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        circ(g, kx, ky, 6.5); g.fillStyle = S.C(ST, 1); g.fill(); circ(g, kx, ky, 2.6); g.fillStyle = S.C(SCR, 1); g.fill();
        poly(g, [fx - 4, fy - 4, fx + 4, fy - 4, fx + side * 2, fy + 12]); g.fillStyle = S.C(SCR, 1); g.fill(); glow(g, S, fx, fy + 4, 10, SCR, 0.5);
      }
      /* abdomen with a { } mark */
      var by = -40 + sin(t * 1.8) * 3;
      poly(g, [-40, by - 50, 40, by - 50, 66, by - 14, 50, by + 34, -50, by + 34, -66, by - 14]); g.fillStyle = vgrad(g, S, by - 50, by + 34, ST, SH, 1); g.fill();
      poly(g, [-40, by - 50, 40, by - 50, 30, by - 30, -30, by - 30]); g.fillStyle = S.C(WHITE, 0.12); g.fill();
      txt(g, S, "{ }", 0, by - 8, 34, SCR, 0.95, 0, "800"); glow(g, S, 0, by - 8, 44, SCR, 0.3);
      for (i = -1; i <= 1; i += 2) for (k = 0; k < 3; k++) { circ(g, i * 52, by - 14 + k * 12, 2.4); g.fillStyle = S.C(SCR, 0.4 + 0.6 * (sin(t * 6 + k + i) > 0 ? 1 : 0)); g.fill(); }
      /* the head: a screen */
      var hy = 30 + sin(t * 1.8 + 1) * 3 + S.atk * 14;
      for (i = -1; i <= 1; i += 2) { g.save(); g.translate(i * 20, hy + 34); g.rotate(i * (0.3 + 0.3 * abs(sin(t * 5))) + i * S.atk * 0.4); poly(g, [-5, 0, 5, 0, i * -4, 26]); g.fillStyle = S.C(ST, 1); g.fill(); g.restore(); }
      rr(g, -46, hy - 30, 92, 64, 14); g.fillStyle = vgrad(g, S, hy - 30, hy + 34, ST, SH, 1); g.fill();
      rr(g, -38, hy - 23, 76, 48, 8); g.fillStyle = S.C(ph === 3 ? [40, 6, 8] : [4, 26, 14], 1); g.fill();
      if (S.dead > 0.45) { eye(g, S, -17, hy - 2, 9, { c: GR }); eye(g, S, 17, hy - 2, 9, { c: GR }); }
      else {
        var bl = S.blink > 0.5; glow(g, S, 0, hy, 46, SCR, 0.28);
        txt(g, S, bl ? "-" : ">", -17, hy - 4, 26, SCR, 1, 0, "800"); txt(g, S, bl ? "-" : "<", 17, hy - 4, 26, SCR, 1, 0, "800");
        txt(g, S, ph === 3 ? "ERROR" : ph === 2 ? "bug?" : (Math.floor(t * 2) % 2 ? "_" : " "), 0, hy + 15, ph === 1 ? 14 : 10, SCR, 0.95, 0, "800");
        if (ph >= 2 && !S.still) { g.fillStyle = S.C(SCR, 0.35); for (k = 0; k < 3; k++) { var gy = hy - 23 + ((t * 40 + k * 17) % 48); g.fillRect(-38 + rnd(Math.floor(t * 9), k) * 20, gy, 30 + rnd(k, Math.floor(t * 9)) * 30, 2); } }
      }
      if (ph === 3) crack(g, S, 10, hy - 22, 46, 1.8, 7, [255, 220, 220], 1.6);
      g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(-30, hy - 16); g.lineTo(-10, hy - 16); g.stroke();
    }
  };

  /* 11 - November - Magmar, the Mock Volcano: the pressure builds */
  B.magmar = {
    aura: [255, 120, 40], head: [0, -78],
    back: function (g, t, S, vw, vh) {
      var i; for (i = 0; i < 7; i++) { var sl = (t * 0.12 + i / 7) % 1; circ(g, sin(i * 2.3 + t * 0.4) * (20 + sl * 60), -70 - sl * (vh * 0.42), 16 + sl * 34); g.fillStyle = S.C([120, 104, 100], 0.2 * (1 - sl)); g.fill(); }
      for (i = 0; i < 22; i++) { var p = drift(i, t, vw, vh, 0.07 + S.rage * 0.08, -1, 5); circ(g, p[0], p[1], 1.2 + rnd(i, 2) * 2.2); g.fillStyle = S.C(i % 3 ? [255, 150, 50] : [255, 226, 110], 0.7 * sin(p[2] * PI)); g.fill(); }
    },
    draw: function (g, t, S) {
      var RK = [124, 96, 84], DR = [52, 38, 40], LV = [255, 120, 30], HOT = [255, 226, 100], ph = S.ph, i, k, pulse = 0.6 + 0.4 * sin(t * (2 + ph));
      /* phase 3: it erupts */
      if (ph === 3 && !S.dead) for (i = 0; i < 16; i++) { var fl = (t * 0.8 + i / 16) % 1, vx = (rnd(i, 1) - 0.5) * 220, x = vx * fl, y = -70 - 170 * fl + 190 * fl * fl; circ(g, x, y, 6 * (1 - fl) + 2); g.fillStyle = S.C(i % 2 ? LV : HOT, 0.95 * (1 - fl * 0.6)); g.fill(); glow(g, S, x, y, 14, LV, 0.4 * (1 - fl)); }
      /* arms: chains of boulders with fists */
      for (i = -1; i <= 1; i += 2) {
        var sw = sin(t * 1.5 + i) * 8, px = i * 62, py = -18;
        for (k = 0; k < 3; k++) { px += i * (15 - k * 2); py += 15 + sw * 0.4 - (k === 2 ? 22 + S.atk * 30 : 0); blob(g, px, py + sin(t * 2 + k + i) * 3, 17 - k * 1.5, 15 - k, 7, 0.08, 0, k + i * 3); g.fillStyle = vgrad(g, S, py - 16, py + 16, RK, DR, 1); g.fill(); }
        blob(g, px + i * 12, py - 6 + sin(t * 2 + i) * 4, 25, 23, 8, 0.07, 0, i * 5 + 2); g.fillStyle = vgrad(g, S, py - 20, py + 30, RK, DR, 1); g.fill();
        g.strokeStyle = S.C(LV, 0.5 + 0.4 * pulse); g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(px + i * 4, py - 16); g.lineTo(px + i * 16, py - 4); g.lineTo(px + i * 10, py + 8); g.stroke(); glow(g, S, px + i * 12, py - 4, 22, LV, 0.3 * pulse);
      }
      /* the cone */
      var P = [-112, 118, -92, 70, -78, 44, -62, 2, -46, -44, -30, -66, -14, -58, 0, -64, 16, -56, 32, -66, 48, -42, 60, 0, 80, 46, 94, 74, 112, 118];
      poly(g, P); g.fillStyle = vgrad(g, S, -66, 118, RK, DR, 1); g.fill(); g.strokeStyle = S.C([170, 130, 110], 0.55); g.lineWidth = 2; g.lineJoin = "round"; g.stroke();
      poly(g, [-46, -44, -30, -66, -14, -58, -24, 20, -62, 2]); g.fillStyle = S.C(WHITE, 0.07); g.fill(); poly(g, [48, -42, 60, 0, 80, 46, 94, 74, 112, 118, 40, 118, 30, 20]); g.fillStyle = S.C(BLACK, 0.25); g.fill();
      /* the crater and the lava that runs down */
      ell(g, 1, -60, 34, 9); g.fillStyle = S.C(HOT, 1); g.fill(); glow(g, S, 0, -62, 60 + ph * 12, LV, 0.5 + 0.2 * pulse);
      var D = [[-22, -56, -40, 30, 6], [10, -56, 22, 54, 7], [26, -58, 60, 16, 4], [-8, -56, -10, -8, 5]];
      for (i = 0; i < (ph >= 2 ? 4 : 2); i++) { var d = D[i], len = 0.55 + 0.45 * (ph >= 2 ? 1 : 0.6) + 0.06 * sin(t * 1.3 + i); g.strokeStyle = S.C(LV, 1); g.lineWidth = d[4]; g.lineCap = "round"; g.beginPath(); g.moveTo(d[0], d[1]); g.quadraticCurveTo(d[0] + (d[2] - d[0]) * 0.2, d[1] + (d[3] - d[1]) * 0.5, lerp(d[0], d[2], len), lerp(d[1], d[3], len)); g.stroke(); g.strokeStyle = S.C(HOT, 0.9); g.lineWidth = d[4] * 0.4; g.stroke(); var dp = (t * 0.5 + i * 0.3) % 1; circ(g, lerp(d[0], d[2], len * dp), lerp(d[1], d[3], len * dp) + 2, d[4] * 0.7); g.fillStyle = S.C(HOT, 1); g.fill(); }
      /* glowing cracks */
      if (ph >= 2) { crack(g, S, -70, 60, 54, -0.6, 2, LV, 2.6); crack(g, S, 60, 80, 46, -2.2, 3, LV, 2.4); }
      if (ph >= 3) { crack(g, S, -30, 96, 50, -1.2, 4, HOT, 2.6); crack(g, S, 30, 40, 40, 0.9, 5, LV, 2.2); crack(g, S, -84, 100, 40, -0.2, 6, LV, 2); }
      /* the face */
      for (i = -1; i <= 1; i += 2) {
        if (S.dead > 0.45) { eye(g, S, i * 26, 6, 11, { c: [180, 170, 160] }); continue; }
        glow(g, S, i * 26, 6, 34, LV, 0.5 + 0.2 * pulse);
        poly(g, [i * 10, 14 - ph * 2, i * 44, -8 - ph * 3, i * 42, 12, i * 22, 20]); g.fillStyle = S.C(DR, 1); g.fill();
        poly(g, [i * 14, 13 - ph * 2, i * 40, -3 - ph * 3, i * 39, 10, i * 23, 16]); g.fillStyle = S.C(mixc(LV, HOT, pulse), 1); g.fill();
        if (S.blink > 0.5) { poly(g, [i * 10, 14 - ph * 2, i * 44, -8 - ph * 3, i * 42, 12, i * 22, 20]); g.fillStyle = S.C(DR, 1); g.fill(); }
      }
      var mw = 34 + ph * 5, mo = 8 + ph * 5 + S.atk * 14; g.beginPath(); g.moveTo(-mw, 48); for (i = 0; i <= 8; i++) g.lineTo(-mw + i * mw / 4, 48 + (i % 2 ? -6 : 0)); for (i = 8; i >= 0; i--) g.lineTo(-mw + i * mw / 4, 48 + mo + (i % 2 ? 6 : 12)); g.closePath();
      g.fillStyle = S.C(mixc(LV, HOT, pulse * 0.7), S.dead ? 0.3 : 1); g.fill(); if (!S.dead) glow(g, S, 0, 56, 50, LV, 0.4 + 0.2 * pulse);
      /* rocks at its feet */
      for (i = 0; i < 6; i++) { blob(g, -100 + i * 40, 118 + rnd(i, 3) * 6, 16 + rnd(i, 1) * 8, 10 + rnd(i, 2) * 5, 7, 0.08, 0, i); g.fillStyle = S.C(i % 2 ? DR : [56, 44, 42], 1); g.fill(); }
    }
  };

  /* 12 - December - The Final Examiner: the last test of the year */
  B.examiner = {
    aura: [130, 110, 255], head: [0, -124],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 26; i++) { var a = rnd(i, 1) * TAU, r = rnd(i, 2), x = (rnd(i, 3) - 0.5) * vw, y = (rnd(i, 4) - 0.5) * vh, tw = 0.5 + 0.5 * sin(t * (1 + r * 2) + a); star(g, x, y, 1.5 + r * 2.5, t * 0.3 + a); g.fillStyle = S.C(i % 4 ? [200, 190, 255] : [255, 220, 150], 0.15 + 0.4 * tw); g.fill(); }
    },
    draw: function (g, t, S) {
      var RB = [56, 46, 118], RL = [122, 106, 214], DK = [18, 14, 44], EYE = [255, 222, 120], PEN = [240, 60, 76], PAP = [244, 240, 226], GD = [240, 190, 70], ph = S.ph, i, k;
      var MARKS = ["X", "D", "?", "X", "E", "U", "X"], n = ph === 1 ? 5 : 7, orb = t * (0.55 + ph * 0.3);
      function paper(i, front) {
        var a = orb + i * TAU / n, s = sin(a); if ((s > 0) !== front) return;
        var x = cos(a) * 126, y = 18 + s * 30 + sin(t * 2 + i) * 4, sc = 0.82 + s * 0.22;
        g.save(); g.translate(x, y); g.rotate(sin(a * 2 + i) * 0.35); g.scale(sc, sc);
        if (ph === 3) glow(g, S, 0, 0, 30, PEN, 0.4);
        g.fillStyle = S.C(PAP, front ? 1 : 0.7); g.fillRect(-15, -20, 30, 40); g.fillStyle = S.C([70, 76, 120], 0.55); for (k = 0; k < 5; k++) g.fillRect(-11, -14 + k * 6, 14 + rnd(i, k) * 8, 1.6);
        txt(g, S, MARKS[i % MARKS.length], 6, 8, 18, PEN, 1, -0.2, "900"); g.restore();
      }
      /* a great clock ring turns behind it: the exam is always running */
      g.save(); g.translate(0, -44); g.strokeStyle = S.C(GD, 0.5); g.lineWidth = 2; circ(g, 0, 0, 104); g.stroke(); g.strokeStyle = S.C(GD, 0.22); g.lineWidth = 1.2; circ(g, 0, 0, 92); g.stroke();
      for (i = 0; i < 24; i++) { var ta = i / 24 * TAU + t * 0.08 * ph; g.strokeStyle = S.C(GD, i % 2 ? 0.35 : 0.75); g.lineWidth = i % 6 ? 1.6 : 3; g.beginPath(); g.moveTo(cos(ta) * (i % 6 ? 96 : 90), sin(ta) * (i % 6 ? 96 : 90)); g.lineTo(cos(ta) * 104, sin(ta) * 104); g.stroke(); }
      var ha = t * (0.5 + ph * 0.5) - PI / 2; g.strokeStyle = S.C(ph === 3 ? PEN : GD, 0.6); g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(ha) * 98, sin(ha) * 98); g.stroke(); glow(g, S, cos(ha) * 98, sin(ha) * 98, 14, ph === 3 ? PEN : GD, 0.6); g.restore();
      for (i = 0; i < n; i++) paper(i, false);
      /* the robe */
      var sway = sin(t * 1.3) * 4, hem = ph === 3 ? 22 : 12;
      g.beginPath(); g.moveTo(0, -128); g.bezierCurveTo(46, -120, 50, -70, 54, -52); g.bezierCurveTo(84, -40, 92, 20, 100 + sway, 112);
      for (i = 0; i <= 10; i++) { var x = 100 - i * 20 + sway * (1 - i / 10 * 2), y = 112 + (i % 2 ? hem + sin(t * 3 + i) * 4 + (ph === 3 && i % 4 === 1 ? 14 : 0) : 0); g.lineTo(x, y); }
      g.bezierCurveTo(-92, 20, -84, -40, -54, -52); g.bezierCurveTo(-50, -70, -46, -120, 0, -128); g.closePath();
      g.fillStyle = vgrad(g, S, -128, 130, RL, DK, 1); g.fill();
      g.strokeStyle = S.C(DK, 0.55); g.lineWidth = 2; for (i = -2; i <= 2; i++) { if (!i) continue; g.beginPath(); g.moveTo(i * 14, -36); g.quadraticCurveTo(i * 26, 40, i * 34 + sway, 116); g.stroke(); }
      poly(g, [-10, -40, 10, -40, 16, 118, -16, 118]); g.fillStyle = S.C(RB, 0.9); g.fill();
      g.strokeStyle = S.C(GD, 0.9); g.lineWidth = 2; poly(g, [-10, -40, -16, 118], false); g.stroke(); poly(g, [10, -40, 16, 118], false); g.stroke();
      if (ph === 3) { g.fillStyle = "rgba(3,4,5,.9)"; poly(g, [-70, 60, -52, 84, -78, 96]); g.fill(); poly(g, [56, 30, 74, 62, 50, 66]); g.fill(); poly(g, [30, 86, 44, 112, 22, 110]); g.fill(); }
      /* a medal with a grade on it */
      circ(g, 0, -26, 13); g.fillStyle = S.C(GD, 1); g.fill(); circ(g, 0, -26, 9.5); g.fillStyle = S.C(RB, 1); g.fill(); txt(g, S, "A*", 0, -25.5, 10, GD, 1, 0, "900");
      /* sleeves */
      for (i = -1; i <= 1; i += 2) {
        var ay = -8 + sin(t * 1.5 + i) * 6 - (i > 0 ? S.atk * 30 : 0);
        g.beginPath(); g.moveTo(i * 44, -50); g.quadraticCurveTo(i * 96, -46, i * 104, ay - 6); g.lineTo(i * 112, ay + 26); g.quadraticCurveTo(i * 84, ay + 30, i * 76, ay + 16); g.quadraticCurveTo(i * 60, 0, i * 48, 10); g.closePath(); g.fillStyle = vgrad(g, S, -50, ay + 30, RL, RB, 1); g.fill();
        ell(g, i * 108, ay + 10, 7, 16, i * 0.2); g.fillStyle = S.C(DK, 1); g.fill();
      }
      /* the red pen: as tall as a staff */
      var px = 114, py = -8 + sin(t * 1.5 + 1) * 6 - S.atk * 30;
      g.save(); g.translate(px, py + 8); g.rotate(0.14 + sin(t * 1.2) * 0.06 - S.atk * 0.5);
      rr(g, -6, -96, 12, 150, 5); g.fillStyle = vgrad(g, S, -96, 54, [255, 110, 120], [150, 20, 40], 1); g.fill(); g.fillStyle = S.C(GD, 1); g.fillRect(-6, -70, 12, 6); g.fillRect(-6, 34, 12, 5);
      rr(g, 5, -92, 4, 40, 2); g.fillStyle = S.C(GD, 1); g.fill();
      poly(g, [-6, 54, 6, 54, 0, 82]); g.fillStyle = S.C([230, 226, 214], 1); g.fill(); poly(g, [-2.4, 70, 2.4, 70, 0, 82]); g.fillStyle = S.C(PEN, 1); g.fill();
      glow(g, S, 0, 80, 16 + ph * 9 + sin(t * 6) * 3, PEN, 0.55 + ph * 0.1);
      if (ph >= 2 && !S.dead) for (k = 0; k < 5; k++) { var dr = (t * 1.2 + k * 0.2) % 1; circ(g, sin(k * 2 + t) * 4, 84 + dr * 34, 3 * (1 - dr) + 0.6); g.fillStyle = S.C(PEN, 0.9 * (1 - dr)); g.fill(); }
      g.restore();
      /* the hood and the dark inside it */
      var hy = -84 + sin(t * 1.6) * 2.5; g.save(); g.translate(0, hy);
      var fl = ph >= 2 ? 6 + sin(t * 4) * 2 * (ph - 1) : 0;
      g.beginPath(); g.moveTo(0, -48 - fl); g.bezierCurveTo(50 + fl, -44, 58 + fl, 10, 44, 40); g.lineTo(-44, 40); g.bezierCurveTo(-58 - fl, 10, -50 - fl, -44, 0, -48 - fl); g.closePath(); g.fillStyle = vgrad(g, S, -50, 40, RL, RB, 1); g.fill();
      g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(34, -30, 40, 8, 30, 36); g.lineTo(-30, 36); g.bezierCurveTo(-40, 8, -34, -30, 0, -32); g.closePath(); g.fillStyle = S.C([4, 4, 12], 1); g.fill();
      eye(g, S, -14, 1, 8.5, { c: EYE, slant: -1, brow: [4, 4, 12] }); eye(g, S, 14, 1, 8.5, { c: EYE, slant: 1, brow: [4, 4, 12] });
      /* half-moon spectacles */
      g.strokeStyle = S.C(GD, 0.95); g.lineWidth = 1.8; g.lineCap = "round"; for (i = -1; i <= 1; i += 2) { g.beginPath(); g.arc(i * 14, 5, 12, 0.1, PI - 0.1); g.stroke(); g.beginPath(); g.moveTo(i * 14 - 12, 6); g.lineTo(i * 14 + 12, 6); g.stroke(); } g.beginPath(); g.moveTo(-2, 6); g.lineTo(2, 6); g.stroke();
      if (ph === 3 && !S.dead) { g.strokeStyle = S.C(PEN, 0.8); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-9, 24); g.lineTo(-4, 20); g.lineTo(0, 24); g.lineTo(4, 20); g.lineTo(9, 24); g.stroke(); }
      g.restore();
      for (i = 0; i < n; i++) paper(i, true);
    }
  };

  var KEYS = ["glacius", "mole", "entropy", "hydra", "chronos", "kraken", "ghost", "dragon", "quadratica", "spider", "magmar", "examiner"];

  /* ---------------------------------------------------------------- one frame ---------------------------------------------------------------- */
  function draw(ctx, key, W, H, t, st) {
    var b = B[key] || B.examiner; st = st || {};
    var ph = st.phase === 3 ? 3 : st.phase === 2 ? 2 : 1, dead = clamp(st.dead || 0, 0, 1), hit = clamp(st.hit || 0, 0, 1), atk = clamp(st.atk || 0, 0, 1), still = !!st.still;
    if (still) t = 1.3;
    var deadK = ease(clamp((dead - 0.25) / 0.6, 0, 1));
    var S = { t: t, ph: ph, rage: (ph - 1) / 2, dead: deadK, hit: hit, atk: atk, still: still, blink: 0,
      C: function (c, a, raw) {
        var r = c[0], gg = c[1], bb = c[2];
        if (deadK > 0) { var y = (0.3 * r + 0.59 * gg + 0.11 * bb) * 0.8 + 14, k = deadK * 0.8; r += (y - r) * k; gg += (y + 2 - gg) * k; bb += (y + 12 - bb) * k; }
        r = Math.round(clamp(r, 0, 255)); gg = Math.round(clamp(gg, 0, 255)); bb = Math.round(clamp(bb, 0, 255));
        return raw ? r + "," + gg + "," + bb : "rgba(" + r + "," + gg + "," + bb + "," + (a == null ? 1 : a) + ")";
      } };
    var bt = (t + 0.7) % 4.6; S.blink = still || dead ? 0 : bt < 0.16 ? sin(bt / 0.16 * PI) : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    var s = min(W / 300, H / 300), vw = W / s, vh = H / s;      /* the boss lives in a 300 x 300 box in the middle */
    ctx.setTransform(s, 0, 0, s, W / 2, H / 2);
    /* the light behind it */
    var ac = ph === 3 ? mixc(b.aura, RED, 0.55) : ph === 2 ? mixc(b.aura, RED, 0.25) : b.aura, pulse = still ? 0.5 : 0.5 + 0.5 * sin(t * (1 + ph * 0.6));
    var ar = max(vw, vh) * 0.62; ctx.globalAlpha = min(1, 0.3 + 0.08 * pulse + atk * 0.2); ctx.drawImage(sprite(quant(ac, S), true), -ar, -ar, ar * 2, ar * 2); ctx.globalAlpha = 1;
    if (b.back) { ctx.save(); b.back(ctx, t, S, vw, vh); ctx.restore(); }
    /* its shadow on the ground */
    ctx.beginPath(); ctx.ellipse(0, 132, 104 - deadK * 10, 11, 0, 0, TAU); ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fill();
    /* the boss itself: breathing, flinching when hit, lunging when it strikes, falling over when beaten */
    var sc = (min(vw, vh) >= 300 ? 0.94 : 0.94) * (1 + atk * 0.13 - hit * 0.035), bob = still ? 0 : sin(t * 1.1) * 3 * (1 - deadK);
    var shx = still ? 0 : (hit * 9 * sin(t * 71) + (dead > 0 && dead < 0.3 ? sin(t * 90) * 7 * (dead / 0.3) : 0)), shy = still ? 0 : hit * 5 * cos(t * 53);
    ctx.save(); ctx.translate(shx, 8 + bob + shy + atk * 10 + deadK * 16); ctx.rotate(deadK * 0.26 - hit * 0.03); ctx.scale(sc, sc * (1 - hit * 0.05)); ctx.globalAlpha = 1 - deadK * 0.12;
    b.draw(ctx, t, S);
    ctx.restore(); ctx.globalAlpha = 1;
    /* the flash of a hit: one soft white light over the boss (much cheaper than drawing it twice) */
    if (hit > 0.02 && !still) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = hit * 0.55; ctx.drawImage(sprite("248,240,224"), -140, -140, 280, 280); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    /* a burst where the hit lands */
    if (hit > 0.02 && !still) {
      var hx = (st.hx == null ? 0 : st.hx) * 60, hy = (st.hy == null ? 0 : st.hy) * 50 - 10, k = 1 - hit; ctx.save(); ctx.translate(hx, hy); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,246,200," + hit + ")"; ctx.lineWidth = 3.5; ctx.lineCap = "round"; for (var i = 0; i < 9; i++) { var a = i / 9 * TAU + 0.3; ctx.beginPath(); ctx.moveTo(cos(a) * (10 + k * 40), sin(a) * (10 + k * 40)); ctx.lineTo(cos(a) * (26 + k * 76), sin(a) * (26 + k * 76)); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 14 + k * 64, 0, TAU); ctx.strokeStyle = "rgba(255,255,255," + hit * 0.7 + ")"; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }
    /* the boss strikes back: three claw marks sweep across */
    if (atk > 0.02 && !still) {
      var q = 1 - atk; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      for (var j = -1; j <= 1; j++) { ctx.strokeStyle = "rgba(255,90,70," + atk * 0.9 + ")"; ctx.lineWidth = 7 - abs(j) * 2; ctx.beginPath(); var x0 = -vw * 0.32 + j * 26, y0 = -vh * 0.3 + j * 8; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + vw * 0.2 * q + 40, y0 + vh * 0.2, x0 + vw * 0.55 * min(1, q * 2.2), y0 + vh * 0.6 * min(1, q * 2.2)); ctx.stroke(); }
      ctx.restore();
    }
    /* beaten: little stars go round its head, and gold sparks fly */
    if (deadK > 0.2) {
      var hd = b.head || [0, -100], cx = hd[0] * 0.9 + 22 * deadK, cy = hd[1] * 0.86 + 30 * deadK;
      for (var m = 0; m < 5; m++) { var a2 = (still ? 0.6 : t * 2.2) + m * TAU / 5, sx = cx + cos(a2) * 44, sy = cy + sin(a2) * 11; star(ctx, sx, sy, 6 + (sin(a2) > 0 ? 1.5 : 0), a2); ctx.fillStyle = "rgba(255,214,90," + (0.5 + 0.5 * deadK) * (sin(a2) > 0 ? 1 : 0.55) + ")"; ctx.fill(); }
    }
    if (dead > 0 && dead < 1 && !still) {
      for (var n2 = 0; n2 < 26; n2++) { var a3 = rnd(n2, 1) * TAU, sp = 60 + rnd(n2, 2) * 200, d = dead, px = cos(a3) * sp * d, py = sin(a3) * sp * d * 0.8 + 120 * d * d - 10; star(ctx, px, py, 3 + rnd(n2, 3) * 4, a3 + t * 3); ctx.fillStyle = "rgba(" + (n2 % 3 ? "255,206,80" : "255,255,255") + "," + (1 - d) + ")"; ctx.fill(); }
      if (dead < 0.25) { ctx.fillStyle = "rgba(255,255,255," + (0.5 * (1 - dead / 0.25)) + ")"; ctx.fillRect(-vw / 2, -vh / 2, vw, vh); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------------------------------------------------------------- a canvas that keeps itself drawn ---------------------------------------------------------------- */
  var LIVE = [];          /* every running loop, so the tests (and boss.js) can see that nothing is left running */
  function mount(canvas, key, opts) {
    opts = opts || {};
    var ctx = canvas.getContext("2d"), st = { phase: opts.phase || 1, hit: 0, atk: 0, dead: opts.dead ? 1 : 0, still: !!opts.still, hx: 0, hy: 0 };
    var raf = 0, alive = true, last = 0, t0 = 0, frames = 0, falling = false, W = 0, H = 0, ema = 0.0167, calm = 0, cap = opts.cap || (opts.small ? 1.5 : 2);
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = min(window.devicePixelRatio || 1, cap), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (w && h && (w !== W || h !== H)) { W = canvas.width = w; H = canvas.height = h; return true; } return false;
    }
    function paint(now) { if (!W) size(); if (!W) return; draw(ctx, key, W, H, (now - t0) / 1000, st); frames++; }
    function stop() { alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; var i = LIVE.indexOf(api); if (i >= 0) LIVE.splice(i, 1); }
    function loop(now) {
      raf = 0; if (!alive) return;
      if (!canvas.isConnected) { stop(); return; }                    /* the page moved on: stop by itself */
      var raw = last ? (now - last) / 1000 : 0.016, dt = min(0.1, raw); last = now;
      if (!document.hidden) {
        st.hit = max(0, st.hit - dt * 3.2); st.atk = max(0, st.atk - dt * 1.9);
        if (falling) { st.dead = min(1, st.dead + dt / 2.4); if (st.dead >= 1) falling = false; }
        /* a slow phone: draw fewer pixels rather than fewer frames. When the frames take longer than about 26 ms on
           average the canvas gets a quarter less sharp, down to three quarters of a CSS pixel; it never goes back up. */
        if (raw < 0.25) { ema = ema * 0.88 + raw * 0.12; calm++; if (ema > 0.026 && calm > 14 && cap > 0.75) { cap = max(0.75, cap - 0.25); ema = 0.0167; calm = 0; W = 0; } }
        size(); paint(now);
      }
      raf = requestAnimationFrame(loop);
    }
    function once() { size(); paint(performance.now()); }
    var api = {
      set: function (o) { if (!o) return; if (o.phase) st.phase = o.phase; if (o.dead != null) { st.dead = o.dead ? 1 : 0; falling = false; } if (st.still) once(); },
      hit: function (k, x, y) { st.hit = clamp(k == null ? 1 : k, 0.3, 1); st.hx = x == null ? (Math.random() - 0.5) * 1.4 : x; st.hy = y == null ? (Math.random() - 0.5) * 1.4 : y; if (st.still) once(); },
      attack: function () { st.atk = 1; if (st.still) once(); },
      defeat: function () { if (st.still) { st.dead = 1; once(); } else if (st.dead < 1) falling = true; },
      stop: stop, frames: function () { return frames; }, sharp: function () { return cap; }, redraw: once, state: st, key: key
    };
    if (st.still) { once(); if ("ResizeObserver" in window) { var ro = new ResizeObserver(function () { if (!canvas.isConnected) { ro.disconnect(); return; } if (size()) paint(performance.now()); }); ro.observe(canvas); } }
    else { LIVE.push(api); raf = requestAnimationFrame(loop); }
    return api;
  }

  window.EVBossArt = { KEYS: KEYS, draw: draw, mount: mount, live: function () { return LIVE.length; } };
})();
