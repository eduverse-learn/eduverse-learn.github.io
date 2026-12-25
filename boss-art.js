/* EduVerse - boss-art.js: the twelve monthly bosses, drawn in code on a <canvas> (no pictures, no sound, no network).
   Loaded by boss.js only when a boss has to be shown. Everything is a pure function of the time, so a still picture
   (reduced motion, the small Arena card) is the same drawing at one fixed moment.

   window.EVBossArt
     KEYS                      the twelve bosses, January first (the same words as eduverse_boss__cfg() in boss.sql)
     draw(ctx, key, W, H, t, st)   one frame. W, H in canvas pixels. t in seconds. (back(...) and front(...) draw its two layers.)
                               st = { phase: 1|2|3, hit: 0..1, atk: 0..1, dead: 0..1, enter: 0..1, surge: 0..1, party: 0..1, still: bool, small: bool }
     mount(canvas, key, opts)  keeps a canvas drawn and animated. opts = { phase, dead (true = already beaten), still, small,
                               intro (true = the boss makes its entrance), cap (most canvas pixels for one CSS pixel) }
                               returns { set({phase, dead}), hit(strength, x, y, combo), attack(), surge(), defeat(), party(on), stop(), frames() }
                               The loop stops by itself when the canvas leaves the page, and pauses while the tab is hidden.
   Each boss has three looks: phase 1 (calm), 2 (angry, from 66% health) and 3 (furious, from 33%), a place it lives in
   (drawn behind it on the big pictures), an entrance, a flinch when it is hit, a lunge when it strikes back, a wave of
   red light when it changes phase, and a beaten pose (grey, tilted, with dizzy eyes and little stars: nothing gory)
   with rays of gold behind it and paper streamers. */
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
      var k = 0.25 + rage * 0.5, s = -o.slant; g.strokeStyle = S.C(o.brow || BLACK, 1); g.lineWidth = max(2, r * 0.5); g.lineCap = "round";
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

  /* a flashcard: a coloured edge and a face */
  function card2(g, S, x, y, w, h, rot, face, edge) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); rr(g, -w / 2, -h / 2, w, h, 4); g.fillStyle = S.C(edge, 1); g.fill(); rr(g, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 2); g.fillStyle = S.C(face, 1); g.fill(); g.restore(); }
  /* a sharpened pencil from one point to another */
  function pencil2(g, S, x0, y0, x1, y1, w, body) {
    var a = Math.atan2(y1 - y0, x1 - x0), l = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)); g.save(); g.translate(x0, y0); g.rotate(a);
    g.fillStyle = S.C([255, 130, 150], 1); g.fillRect(-4, -w / 2, 5, w); g.fillStyle = S.C(body || [255, 204, 70], 1); g.fillRect(1, -w / 2, l * 0.74, w);
    poly(g, [l * 0.74, -w / 2, l, 0, l * 0.74, w / 2]); g.fillStyle = S.C([240, 208, 164], 1); g.fill(); poly(g, [l * 0.9, -w * 0.2, l, 0, l * 0.9, w * 0.2]); g.fillStyle = S.C([35, 35, 46], 1); g.fill(); g.restore();
  }

  /* ---------------------------------------------------------------- the twelve bosses ---------------------------------------------------------------- */
  var B = {};

  /* 1 - January - The Blank-Out: a golem stacked from blank flashcards, with an empty exam page for a face (the server
     calls this month "glacius") */
  B.glacius = {
    aura: [90, 170, 255], head: [0, -108],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 34; i++) { var p = drift(i, t, vw, vh, 0.05 + S.rage * 0.06, 1, 3); circ(g, p[0] + S.rage * 30 * sin(t + i), p[1], 1 + rnd(i, 9) * 1.8); g.fillStyle = S.C([220, 240, 255], 0.25 + rnd(i, 4) * 0.45); g.fill(); }
    },
    draw: function (g, t, S) {
      var ICE = [150, 215, 255], EDGE = [46, 116, 188], DEEP = [28, 66, 130], CARD = [200, 226, 250], LITE = [240, 250, 255], ph = S.ph, i, s;
      for (s = -1; s <= 1; s += 2) {
        for (i = 0; i < 5; i++) card2(g, S, s * (30 + i), 118 - i * 13, 40, 13, s * (i % 2 ? 0.05 : -0.04), i % 2 ? CARD : ICE, i % 2 ? EDGE : DEEP);
        for (i = 0; i < 4; i++) { var a = s * (0.2 + i * 0.36); card2(g, S, s * 56 + sin(a) * 30, -28 - cos(a) * 30, 28, 52, a, i % 2 ? CARD : ICE, i % 2 ? EDGE : DEEP); }
      }
      for (i = 0; i < 3; i++) card2(g, S, 0, 50 - i * 11, 70 - i * 3, 13, (i - 1) * 0.04, CARD, i % 2 ? EDGE : DEEP);
      card2(g, S, -6, -8, 90, 84, -0.12, ICE, DEEP); card2(g, S, 5, -6, 90, 84, 0.07, ICE, EDGE); card2(g, S, 0, -5, 88, 82, 0, CARD, EDGE);
      if (S.still || (t * 1.6) % 1 < 0.55) { g.fillStyle = S.C(DEEP, 1); g.fillRect(-20, -28, 3.5, 22); }
      if (ph >= 2) { crack(g, S, -30, -30, 62, 1.0, 1, LITE, 2); glow(g, S, 0, -5, 52, [150, 220, 255], 0.2); }
      if (ph >= 3) { crack(g, S, 34, -34, 66, 2.1, 3, [255, 200, 220], 2.2); }
      for (s = -1; s <= 1; s += 2) {
        var fy = 30 + sin(t * 1.8 + s) * 6 - S.atk * 24, fx = s * (92 + S.atk * 8);
        for (i = 0; i < 2; i++) card2(g, S, s * (62 + i * 12), 2 + i * 14, 24, 18, s * 0.5, CARD, EDGE);
        for (i = 0; i < 4; i++) card2(g, S, fx + s * i * 3 - s * 6, fy + 8 - i * 3, 36, 44, s * (0.1 - i * 0.05), i === 3 ? CARD : ICE, i % 2 ? EDGE : DEEP);
        poly(g, [fx + s * 18, fy - 6, fx + s * 40, fy - 12, fx + s * 20, fy + 8]); g.fillStyle = S.C(LITE, 0.85); g.fill();
      }
      g.save(); g.translate(104, 24 + sin(t * 1.8 + 1) * 6 - S.atk * 24); g.rotate(0.28); rr(g, -5, -62, 10, 92, 4); g.fillStyle = S.C([38, 52, 140], 1); g.fill(); rr(g, -6, -74, 12, 22, 3); g.fillStyle = S.C(LITE, 1); g.fill(); poly(g, [-5, 30, 0, 44, 5, 30]); g.fillStyle = S.C(GOLD, 1); g.fill(); g.restore();
      var hy = -86 + sin(t * 1.5) * 3; g.save(); g.translate(0, hy);
      for (i = -3; i <= 3; i++) { poly(g, [i * 11 - 6, -24, i * 14, -44 - (3 - abs(i)) * 6 - ph * 3, i * 11 + 6, -24]); g.fillStyle = vgrad(g, S, -60, -24, LITE, ICE, 1); g.fill(); }
      rr(g, -34, -32, 68, 72, 6); g.fillStyle = S.C(EDGE, 1); g.fill();
      poly(g, [-28, -26, 16, -26, 28, -14, 28, 34, -28, 34]); g.fillStyle = S.C([246, 250, 255], 1); g.fill();          /* the blank page it has for a face */
      poly(g, [16, -26, 28, -14, 16, -14]); g.fillStyle = S.C(ICE, 0.8); g.fill();
      g.fillStyle = S.C(ICE, 0.45); for (i = 0; i < 3; i++) g.fillRect(-21, 19 + i * 5, 42, 1.4);
      eye(g, S, -13, -2, 7, { c: [120, 230, 255], slant: -1, brow: DEEP }); eye(g, S, 13, -2, 7, { c: [120, 230, 255], slant: 1, brow: DEEP });
      g.strokeStyle = S.C(DEEP, 0.9); g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(-9, 12); g.lineTo(9, 12 + S.atk * 5); g.stroke();
      g.restore();
      for (i = 0; i < (ph === 3 ? 8 : 4); i++) { var an = t * (0.5 + ph * 0.25) + i * TAU / (ph === 3 ? 8 : 4), sx = cos(an) * 130, sy = 6 + sin(an) * 40; if (sin(an) > -0.2) card2(g, S, sx, sy, 13, 18, an * 2, LITE, ICE); }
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
      g.save(); g.translate(0, 82); g.rotate(-0.03); g.fillStyle = S.C([255, 210, 74], 1); g.fillRect(-72, -8, 144, 15); g.fillStyle = S.C([42, 26, 8], 1); for (i = -13; i <= 13; i++) g.fillRect(i * 5.3, -8, 1.2, i % 5 ? 5 : 9); g.restore();          /* a ruler for a belt */
      /* formula sheets stuck to its back */
      for (i = -1; i <= 1; i += 2) { [["n=m/M", 92, -34, 0.45], ["F=ma", 96, 62, 0.2]].forEach(function (q) { g.save(); g.translate(i * q[1], q[2]); g.rotate(i * q[3]); g.fillStyle = S.C([251, 246, 230], 1); g.fillRect(-19, -23, 38, 46); g.fillStyle = S.C([184, 212, 234], 0.8); for (var l = -15; l < 20; l += 8) g.fillRect(-19, l, 38, 1); txt(g, S, q[0], 0, 0, 10, [28, 36, 84], 1); g.restore(); }); }
      /* arms with long digging claws */
      for (i = -1; i <= 1; i += 2) {
        var ax = i * 96, ay = 26 + sin(t * 2 + i) * 6, ar = i * (0.5 + sin(t * 2.2 + i * 2) * 0.22) - (S.atk * i * 0.5);
        g.save(); g.translate(ax, ay); g.rotate(ar);
        ell(g, 0, 0, 30, 22); g.fillStyle = S.C(FUR, 1); g.fill(); ell(g, i * 4, 2, 20, 14); g.fillStyle = S.C(NOSE, 0.85); g.fill();
        for (var c = -1.5; c <= 1.5; c++) pencil2(g, S, i * 14, c * 9, i * (54 + ph * 5), c * 14 - 2, 7, c < -1 ? [255, 106, 90] : c > 1 ? [74, 176, 255] : null);          /* pencils for claws */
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

  /* 3 - March - The Scatterstorm: a storm bird of loose notes, with highlighters for flight feathers (the server still
     calls this month "entropy") */
  B.entropy = {
    aura: [90, 180, 255], head: [0, -96],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 8 + S.ph * 3; i++) {
        var p = drift(i, t, vw + 80, vh, 0.06 + S.rage * 0.05 + rnd(i, 3) * 0.05, 1, 13);
        g.save(); g.translate(p[0] - (p[2] - 0.5) * 150, p[1]); g.rotate(t * (1 + rnd(i, 1) * 1.6) + i);
        g.fillStyle = S.C([232, 238, 250], 0.34); g.fillRect(-6, -8, 12, 16); g.fillStyle = S.C([90, 110, 160], 0.4); g.fillRect(-4, -5, 8, 1.4); g.fillRect(-4, -1.5, 8, 1.4); g.fillRect(-4, 2, 5, 1.4); g.restore();
      }
    },
    draw: function (g, t, S) {
      var ph = S.ph, i, k, s, BL = [74, 88, 160], DB = [28, 34, 80], PAPER = [223, 230, 255], HL = [[255, 240, 74], [255, 92, 168], [92, 255, 138], [74, 216, 255], [255, 164, 58]];
      var flap = sin(t * (2 + ph * 0.6)) * (0.12 + S.atk * 0.2) * (1 - S.dead);
      /* the whirlwind under it */
      for (k = 0; k < 6; k++) { var y = 62 + k * 12, rx = 62 - k * 10 + sin(t * 3 + k) * 3; g.strokeStyle = S.C(k % 2 ? PAPER : [120, 170, 240], 0.5); g.lineWidth = 2.4; g.beginPath(); g.ellipse(sin(t * 1.5 + k) * 6, y, rx, rx * 0.18 + 2, 0, t * 3 + k, t * 3 + k + 4.4); g.stroke(); }
      for (s = -1; s <= 1; s += 2) {
        g.save(); g.translate(s * 26, -26); g.scale(s, 1); g.rotate(-flap);
        for (i = 0; i < 10; i++) { var a = -0.95 + i * 0.23, len = 112 - i * 5; g.save(); g.translate(i < 5 ? 50 - i * 6 : 24 - (i - 5) * 4, -22 + i * 4.6); g.rotate(a); g.fillStyle = S.C(i % 2 ? PAPER : [246, 248, 255], 1); g.fillRect(0, -6.5, len * 0.74, 13); g.fillStyle = S.C([90, 110, 170], 0.7); g.fillRect(8, -2, len * 0.5, 1.3); g.fillRect(8, 2, len * 0.36, 1.3); g.restore(); }
        for (i = 0; i < 5; i++) { g.save(); g.translate(48 + i * 4, -28 + i * 3); g.rotate(-1.28 + i * 0.27); g.fillStyle = S.C(HL[i], 1); g.fillRect(0, -4.5, 58, 9); g.fillStyle = S.C(DB, 1); g.fillRect(40, -5, 12, 10); poly(g, [58, -3, 68, -1, 68, 1, 58, 3]); g.fillStyle = S.C(HL[i], 1); g.fill(); glow(g, S, 64, 0, 13, HL[i], 0.6); g.restore(); }
        g.strokeStyle = S.C(BL, 1); g.lineWidth = 13; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(24, -28, 58, -30); g.stroke();
        g.restore();
      }
      /* a tail of highlighters, the body, the notebook it grips */
      for (i = -2; i <= 2; i++) { g.save(); g.translate(0, 34); g.rotate(PI / 2 + i * 0.32); g.fillStyle = S.C(HL[i + 2], 1); g.fillRect(12, -4.5, 46, 9); g.fillStyle = S.C(DB, 1); g.fillRect(12, -5, 14, 10); g.restore(); }
      ell(g, 0, -2, 40, 56); g.fillStyle = vgrad(g, S, -58, 54, BL, DB, 1); g.fill(); ell(g, 0, 10, 25, 38); g.fillStyle = S.C(PAPER, 0.92); g.fill();
      for (i = 0; i < 4; i++) { g.strokeStyle = S.C(BL, 0.6); g.lineWidth = 1.6; g.beginPath(); g.arc(0, -16 + i * 14, 20, 0.5, PI - 0.5); g.stroke(); }
      rr(g, -38, 66, 76, 24, 4); g.fillStyle = S.C([216, 58, 90], 1); g.fill(); g.fillStyle = S.C([255, 244, 220], 1); g.fillRect(-34, 66, 68, 5);
      for (i = -5; i <= 5; i++) { g.strokeStyle = S.C([216, 220, 232], 1); g.lineWidth = 1.6; g.beginPath(); g.arc(i * 6, 66, 2.6, PI, TAU); g.stroke(); }
      for (s = -1; s <= 1; s += 2) { g.strokeStyle = S.C(GOLD, 1); g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(s * 16, 50); g.lineTo(s * 22, 68); g.moveTo(s * 22, 68); g.lineTo(s * 14, 80); g.moveTo(s * 22, 68); g.lineTo(s * 23, 82); g.moveTo(s * 22, 68); g.lineTo(s * 32, 79); g.stroke(); }
      /* the head: sticky notes for a crest, the nib of a pen for a beak */
      var hy = -72 + sin(t * 1.6) * 3 + S.atk * 8; g.save(); g.translate(0, hy);
      for (i = -3; i <= 3; i++) { g.save(); g.rotate(i * 0.3); g.fillStyle = S.C(HL[(i + 3) % 5], 1); g.fillRect(-7, -50 + abs(i) * 2 - ph * 2, 14, 24); g.restore(); }
      circ(g, 0, 0, 34); g.fillStyle = vgrad(g, S, -34, 34, [96, 110, 184], [42, 50, 114], 1); g.fill();
      var EC = ph === 3 ? [255, 96, 72] : ph === 2 ? [255, 200, 90] : [255, 240, 150];
      eye(g, S, -15, -5, 10, { c: EC, slant: -1, brow: DB, dark: [14, 16, 36] }); eye(g, S, 15, -5, 10, { c: EC, slant: 1, brow: DB, dark: [14, 16, 36] });
      poly(g, [-13, 6, 13, 6, 0, 36 + S.atk * 4]); g.fillStyle = vgrad(g, S, 6, 36, [255, 220, 110], [200, 140, 30], 1); g.fill();
      g.strokeStyle = S.C([90, 60, 10], 1); g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 34); g.stroke(); circ(g, 0, 13, 2.4); g.fillStyle = S.C([60, 40, 6], 1); g.fill();
      g.restore();
      /* lightning from phase 2 */
      if (ph >= 2 && !S.dead) for (i = 0; i < (ph === 3 ? 3 : 2); i++) {
        var seed = Math.floor(t * 6) + i * 17; if (!(rnd(seed, 1) < 0.42 || (S.still && i === 0))) continue;
        var bx = (rnd(seed, 2) - 0.5) * 220, tx = bx + (rnd(seed, 3) - 0.5) * 60; g.strokeStyle = S.C(i % 2 ? [190, 230, 255] : [255, 244, 170], 0.95); g.lineWidth = 2.4; g.beginPath(); g.moveTo(bx, -10);
        for (k = 1; k <= 5; k++) g.lineTo(lerp(bx, tx, k / 5) + (k < 5 ? (rnd(seed, k + 4) - 0.5) * 30 : 0), lerp(-10, 124, k / 5)); g.stroke(); glow(g, S, tx, 124, 24, [255, 244, 170], 0.6);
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

  /* 5 - May - Ticktock, the Clock Eater: a clockwork beast built out of a mock timer (the server still calls this month
     "chronos") */
  B.chronos = {
    aura: [255, 190, 80], head: [0, -100],
    back: function (g, t, S, vw, vh) {
      for (var i = 0; i < 12; i++) { var p = drift(i, t, vw, vh, 0.03, -1, 2); txt(g, S, String((i % 12) + 1), p[0], p[1], 12 + rnd(i, 3) * 10, [255, 210, 130], 0.12 + 0.2 * sin(p[2] * PI), sin(t + i) * 0.4); }
    },
    draw: function (g, t, S) {
      var BR = [214, 164, 72], DB = [112, 76, 30], FACE = [246, 236, 206], INK = [52, 36, 20], STEEL = [226, 232, 244], ph = S.ph, i, a, s, sp = 1 + (ph - 1) * 1.6;
      function gear(x, y, r, n, rot, c) { g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); for (var q = 0; q < n * 2; q++) { var aa = q / (n * 2) * TAU, r2 = q % 2 ? r : r * 0.78; g.lineTo(cos(aa - 0.06) * r2, sin(aa - 0.06) * r2); g.lineTo(cos(aa + 0.06 + PI / n * 0.6) * r2, sin(aa + 0.06 + PI / n * 0.6) * r2); } g.closePath(); g.fillStyle = S.C(c, 1); g.fill(); circ(g, 0, 0, r * 0.3); g.fillStyle = S.C(INK, 0.8); g.fill(); g.restore(); }
      var pa = sin(t * 2.2 * sp) * 0.7 * (1 - S.dead); g.save(); g.translate(0, 56); g.rotate(pa); g.strokeStyle = S.C(BR, 1); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 52); g.stroke(); circ(g, 0, 58, 14); g.fillStyle = S.C(BR, 1); g.fill(); g.restore();
      for (s = -1; s <= 1; s += 2) {
        g.strokeStyle = S.C(DB, 1); g.lineWidth = 17; g.lineCap = "round"; g.beginPath(); g.moveTo(s * 26, 60); g.lineTo(s * 46, 88); g.lineTo(s * 40, 114); g.stroke(); rr(g, s * 44 - 22, 110, 44, 20, 8); g.fillStyle = S.C(BR, 1); g.fill();
        gear(s * 68, -4, 30, 10, -s * t * 0.8 * sp, BR);
        var sw = sin(t * 1.3 + s) * 0.06 + S.atk * 0.55; g.save(); g.translate(s * 72, 0); g.rotate(-s * sw);
        g.strokeStyle = S.C(BR, 1); g.lineWidth = 13; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 28, 34); g.lineTo(s * 30, 68); g.stroke(); circ(g, s * 28, 34, 10); g.fillStyle = S.C([250, 206, 110], 1); g.fill();
        for (i = -1; i <= 1; i++) { g.save(); g.translate(s * 30 + i * 11, 74); g.rotate(i * 0.35); poly(g, [-3, -4, 3, -4, 2, 16, 8, 18, 0, 34, -8, 18, -2, 16]); g.fillStyle = S.C(STEEL, 1); g.fill(); g.restore(); }
        g.restore();
      }
      /* the body is the timer */
      rr(g, -62, -18, 124, 82, 18); g.fillStyle = vgrad(g, S, -18, 64, [250, 206, 110], DB, 1); g.fill();
      rr(g, -50, -3, 100, 52, 8); g.fillStyle = S.C([24, 6, 4], 1); g.fill();
      var left = S.dead > 0.45 ? 0 : S.still ? 47 : Math.max(0, 59 - Math.floor(t * sp) % 60);
      txt(g, S, "MOCK \u00b7 TIME LEFT", 0, 7, 8.5, [255, 176, 96], 1); glow(g, S, 0, 28, 46, [255, 60, 30], 0.3); txt(g, S, "00:" + (left < 10 ? "0" : "") + left, 0, 30, 30, [255, 82, 56], 1, 0, "900");
      /* the head: a clock face with teeth and bells for ears */
      var hy = -68 + sin(t * 1.6) * 3 + S.atk * 8, shake = ph >= 2 && !S.still ? sin(t * 40) * (ph - 1) * 1.4 : 0;
      g.save(); g.translate(0, hy);
      for (s = -1; s <= 1; s += 2) { g.save(); g.translate(s * 38 + shake, -36); g.rotate(s * 0.62); g.beginPath(); g.ellipse(0, 0, 20, 17, 0, PI, TAU); g.closePath(); g.fillStyle = S.C([255, 224, 130], 1); g.fill(); g.restore(); }
      g.save(); g.translate(0, -44); g.rotate(sin(t * (ph >= 2 ? 30 : 3)) * (ph >= 2 ? 0.6 : 0.12)); g.fillStyle = S.C(DB, 1); g.fillRect(-2, -8, 4, 14); circ(g, 0, -11, 6); g.fillStyle = S.C(BR, 1); g.fill(); g.restore();
      circ(g, 0, 0, 46); g.fillStyle = vgrad(g, S, -46, 46, [250, 206, 110], DB, 1); g.fill(); circ(g, 0, 0, 39); g.fillStyle = S.C(FACE, 1); g.fill();
      for (i = 0; i < 12; i++) { a = i / 12 * TAU; g.save(); g.translate(sin(a) * 34, -cos(a) * 34); g.rotate(a); g.fillStyle = S.C(INK, 0.85); g.fillRect(-1.2, -3, 2.4, i % 3 ? 5 : 8); g.restore(); }
      var hm = t * 0.9 * sp * sp; g.strokeStyle = S.C([138, 16, 16], 1); g.lineCap = "round"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(sin(hm) * 26, -cos(hm) * 26); g.stroke(); g.strokeStyle = S.C(INK, 1); g.lineWidth = 3.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(sin(hm / 6) * 17, -cos(hm / 6) * 17); g.stroke();
      eye(g, S, -15, -9, 8, { c: [255, 190, 60], slant: -1, brow: INK }); eye(g, S, 15, -9, 8, { c: [255, 190, 60], slant: 1, brow: INK });
      var mo = 5 + 4 * abs(sin(t * 2.2)) + ph * 2 + S.atk * 9;
      g.beginPath(); g.moveTo(-28, 11); g.quadraticCurveTo(0, 7, 28, 11); g.quadraticCurveTo(0, 11 + mo * 2.6, -28, 11); g.closePath(); g.fillStyle = S.C([44, 16, 14], 1); g.fill();
      g.fillStyle = "#fffdf2"; for (i = 0; i < 6; i++) { var tx = -22 + i * 8.8; poly(g, [tx - 3.4, 10, tx + 3.4, 10, tx, 18]); g.fill(); }
      if (ph >= 2) crack(g, S, 12, -34, 36, 1.9, 4, [255, 255, 255], 1.4);
      g.restore();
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
      /* the head is the mistakes notebook */
      var by = -52 + sin(t * 1.5) * 4 + S.atk * 6;
      g.save(); g.translate(0, by); g.rotate(sin(t * 0.7) * 0.04);
      rr(g, -52, -58, 108, 116, 8); g.fillStyle = S.C([138, 20, 48], 1); g.fill();
      g.fillStyle = S.C([244, 232, 204], 1); g.fillRect(48, -52, 12, 104);
      rr(g, -58, -62, 108, 116, 8); g.fillStyle = vgrad(g, S, -62, 54, [208, 48, 78], [112, 14, 42], 1); g.fill();
      for (i = 0; i < 8; i++) { g.strokeStyle = S.C([216, 220, 236], 1); g.lineWidth = 3.4; g.beginPath(); g.ellipse(-58, -46 + i * 13, 8, 4, 0, 0, TAU); g.stroke(); }
      [[255, 210, 60], [64, 216, 160], [74, 168, 255], [255, 122, 192]].forEach(function (c, k) { g.fillStyle = S.C(c, 1); g.fillRect(50, -46 + k * 20, 16, 12); });
      rr(g, -38, -50, 72, 34, 3); g.fillStyle = S.C([253, 247, 228], 1); g.fill(); txt(g, S, "MY MISTAKES", -2, -40, 9.5, [122, 16, 40], 1, 0, "900"); txt(g, S, "\u2717 \u2717 \u2717", -2, -25, 11, [227, 36, 60], 1, 0, "900");
      for (i = -1; i <= 1; i += 2) {
        var ex = -4 + i * 24;
        ell(g, ex, 16, 17, 18); g.fillStyle = S.C([10, 12, 36], 1); g.fill();
        if (S.dead > 0.45) eye(g, S, ex, 16, 12, { c: [246, 226, 120] });
        else { var op = 1 - S.blink * 0.9; g.save(); g.translate(ex, 16); g.scale(1, max(0.1, op)); circ(g, sin(t * 0.6) * 3, 0, 13); g.fillStyle = S.C(ph === 3 ? [255, 90, 70] : [255, 208, 74], 1); g.fill(); rr(g, -9 + sin(t * 0.6) * 3, -3.5, 18, 7 + ph, 3); g.fillStyle = S.C(BLACK, 1); g.fill(); g.restore();
          g.strokeStyle = S.C(DK, 1); g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(ex + i * 20, -8 - S.rage * 2); g.lineTo(ex - i * 14, 0 + S.rage * 9); g.stroke(); }
        if (ph === 3) glow(g, S, ex, 16, 36, [255, 80, 60], 0.35);
      }
      poly(g, [-14, 40, 6, 40, -4, 54 + S.atk * 8]); g.fillStyle = S.C(DK, 1); g.fill();
      g.restore();
      if (ph === 3) for (i = 0; i < 6; i++) { var sl = (t * 0.7 + i * 0.17) % 1, sa = rnd(i, 4) * TAU; circ(g, cos(sa) * sl * 120, by + 50 + sin(sa) * sl * 70, 8 * (1 - sl) + 2); g.fillStyle = S.C([6, 8, 30], 0.7 * (1 - sl)); g.fill(); }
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
      card2(g, S, 0, 6, 74, 54, -0.03, [232, 244, 244], DS); txt(g, S, "Q: _ _ _ ?", 0, -9, 8, [30, 70, 80], 0.8); txt(g, S, "?", 0, 10, 27, [18, 122, 112], 1); txt(g, S, "A: _ _ _", 0, 26, 8, [30, 70, 80], 0.45);
      for (i = -2; i <= 2; i++) card2(g, S, i * 15, 48 + abs(i) * 2, 15, 24, i * 0.14, i % 2 ? [212, 226, 238] : ST, DS);
      for (i = -1; i <= 1; i += 2) for (x = 0; x < 3; x++) card2(g, S, i * (52 + x * 9), -34 + x * 11, 34, 22, i * (0.15 + x * 0.3), x % 2 ? [212, 226, 238] : ST, DS);
      /* gauntlets: a shield on one side, a broken sword on the other */
      var lx = -108 + sin(t * 1.5) * 6, ly = 16 + cos(t * 1.9) * 9;
      poly(g, [lx - 24, ly - 30, lx + 24, ly - 30, lx + 24, ly + 6, lx, ly + 34, lx - 24, ly + 6]); g.fillStyle = vgrad(g, S, ly - 30, ly + 34, ST, DS, 1); g.fill();
      poly(g, [lx - 16, ly - 22, lx + 16, ly - 22, lx + 16, ly + 3, lx, ly + 23, lx - 16, ly + 3]); g.fillStyle = S.C(DP, 0.8); g.fill(); txt(g, S, "?", lx, ly - 3, 22, GH, 0.95);
      var rx = 106 + sin(t * 1.5 + 2) * 6, ry = 18 + cos(t * 1.9 + 1) * 9, sw = -0.5 + sin(t * 1.3) * 0.25 - S.atk * 1.0;
      g.save(); g.translate(rx, ry); g.rotate(sw);
      g.fillStyle = S.C([58, 114, 216], 1); g.fillRect(-13, -46, 26, 38); poly(g, [-13, -48, 13, -48, 13, -74, 6, -86, -13, -72]); g.fillStyle = S.C([255, 138, 164], 1); g.fill(); g.fillStyle = S.C([255, 244, 220], 1); g.fillRect(-15, -49, 30, 4); txt(g, S, "ERASE", 0, -28, 7.5, WHITE, 1); if (ph === 3) glow(g, S, 0, -60, 38, [255, 150, 180], 0.5);          /* a great eraser for a sword */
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
        for (k = 0; k < 4; k++) { g.save(); g.translate([48, 76, 100, 70][k], [-48, -62, -66, -22][k]); g.rotate(0.2 + k * 0.2); rr(g, -7, -11, 14, 22, 3); g.fillStyle = S.C([12, 14, 30], 1); g.fill(); g.fillStyle = S.C([[255, 90, 120], [74, 168, 255], [98, 232, 140], [255, 196, 58]][k], 1); g.fillRect(-4.5, -7.5, 9, 15); g.restore(); }          /* phone screens in its wings */
        g.restore();
      }
      /* tail */
      g.strokeStyle = S.C(DK, 1); g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.moveTo(-40, 90); g.bezierCurveTo(-110, 110, -130, 60, -112, 30 + sin(t * 2) * 8); g.stroke();
      g.save(); g.translate(-112, 30 + sin(t * 2) * 8); g.rotate(-0.6 + sin(t * 2) * 0.2); rr(g, -10, -16, 20, 20, 5); g.fillStyle = S.C([232, 236, 248], 1); g.fill(); g.fillStyle = S.C(GOLD, 1); g.fillRect(-7, -26, 4, 11); g.fillRect(3, -26, 4, 11); g.restore();          /* its tail ends in a charger plug */
      /* the body and its belly plates */
      g.beginPath(); g.moveTo(-58, 114); g.bezierCurveTo(-76, 40, -52, -20, -6, -26); g.bezierCurveTo(46, -22, 74, 40, 58, 114); g.closePath(); g.fillStyle = vgrad(g, S, -26, 114, SC, DK, 1); g.fill();
      for (k = 0; k < 6; k++) { rr(g, -30 + k * 1.5, 8 + k * 17, 60 - k * 3, 14, 7); g.fillStyle = S.C(ph === 3 ? mixc(BEL, FIRE, 0.5 + 0.3 * sin(t * 5 + k)) : BEL, 0.95); g.fill(); }
      if (ph === 3) glow(g, S, 0, 50, 70, FIRE, 0.45);
      for (i = -1; i <= 1; i += 2) { ell(g, i * 52, 110, 22, 10); g.fillStyle = S.C(SC, 1); g.fill(); for (k = -1; k <= 1; k++) { poly(g, [i * 52 + k * 11 - 4, 112, i * 52 + k * 11, 124, i * 52 + k * 11 + 4, 112]); g.fillStyle = S.C(HORN, 1); g.fill(); } }
      /* the focus timer it has stolen */
      rr(g, -34, 46, 68, 36, 6); g.fillStyle = S.C([20, 26, 48], 1); g.fill(); rr(g, -30, 50, 60, 28, 3); g.fillStyle = S.C([6, 35, 28], 1); g.fill(); txt(g, S, "FOCUS", 0, 56, 7, [122, 255, 200], 1); txt(g, S, "25:00", 0, 69, 15, [200, 255, 232], 1, 0, "900");
      for (i = -1; i <= 1; i += 2) { ell(g, i * 36, 66, 10, 13); g.fillStyle = S.C(SC, 1); g.fill(); }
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
      [["(a+b)\u00b2", -34, 58, -0.08], ["x\u00b2=4", 30, 62, 0.07], ["y=mx+c", -56, 96, -0.06], ["\u03c0r\u00b2", 2, 100, 0.04], ["sin\u00b2\u03b8", 58, 94, 0.08]].forEach(function (q) { g.save(); g.translate(q[1], q[2]); g.rotate(q[3]); g.fillStyle = S.C([251, 246, 230], 1); g.fillRect(-20, -13, 40, 26); g.fillStyle = S.C([184, 212, 234], 0.9); g.fillRect(-20, -4, 40, 1); g.fillRect(-20, 5, 40, 1); txt(g, S, q[0], 0, 0, 9, [28, 36, 84], 1); g.restore(); });          /* formula sheets sewn to the gown */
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
      var ch = 22 + ph * 9; for (i = -2; i <= 2; i++) pencil2(g, S, i * 10, -22 + abs(i) * 3, i * 15, -24 - ch + abs(i) * 9, 7, i % 2 ? ROSE : GD);          /* a crown of pencils */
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
        g.fillStyle = S.C(SCR, 1); g.fillRect(fx - 5, fy - 6, 10, 7); poly(g, [fx - 6, fy + 1, fx + 6, fy + 1, fx + 4, fy + 9, fx + side * 2, fy + 19, fx - 4, fy + 9]); g.fillStyle = S.C(GOLD, 1); g.fill(); g.strokeStyle = S.C([58, 38, 0], 1); g.lineWidth = 1; g.beginPath(); g.moveTo(fx + side, fy + 8); g.lineTo(fx + side * 2, fy + 18); g.stroke(); glow(g, S, fx, fy + 4, 10, SCR, 0.4);          /* the nib of a pen for a foot */
      }
      /* abdomen with a { } mark */
      var by = -40 + sin(t * 1.8) * 3;
      poly(g, [-40, by - 50, 40, by - 50, 66, by - 14, 50, by + 34, -50, by + 34, -66, by - 14]); g.fillStyle = vgrad(g, S, by - 50, by + 34, ST, SH, 1); g.fill();
      for (k = 0; k < 2; k++) for (i = -3; i <= 3; i++) { var kx = i * 12 + k * 4, ky = by - 48 + k * 12; rr(g, kx - 5, ky - 5, 10, 10, 2); g.fillStyle = S.C((i + k * 3) % 4 === 0 ? SCR : [28, 36, 54], 1); g.fill(); g.fillStyle = S.C([216, 240, 228], 0.8); g.fillRect(kx - 2.5, ky - 3, 5, 3); }          /* a keyboard on its back */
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

  /* 11 - November - The Cramosaurus: a beast of stacked textbooks, on fire with everything left for later (the server
     calls this month "magmar") */
  B.magmar = {
    aura: [255, 120, 40], head: [16, -100],
    back: function (g, t, S, vw, vh) {
      var i; for (i = 0; i < 7; i++) { var sl = (t * 0.12 + i / 7) % 1; circ(g, sin(i * 2.3 + t * 0.4) * (20 + sl * 60), -70 - sl * (vh * 0.42), 16 + sl * 34); g.fillStyle = S.C([120, 104, 100], 0.2 * (1 - sl)); g.fill(); }
      for (i = 0; i < 22; i++) { var p = drift(i, t, vw, vh, 0.07 + S.rage * 0.08, -1, 5); circ(g, p[0], p[1], 1.2 + rnd(i, 2) * 2.2); g.fillStyle = S.C(i % 3 ? [255, 150, 50] : [255, 226, 110], 0.7 * sin(p[2] * PI)); g.fill(); }
    },
    draw: function (g, t, S) {
      var COL = [[200, 52, 78], [42, 106, 200], [31, 154, 106], [138, 58, 192], [216, 134, 42]], LV = [255, 120, 30], HOT = [255, 226, 100], ph = S.ph, i, k, s, pulse = 0.6 + 0.4 * sin(t * (2 + ph));
      function book(x, y, w, h, rot, c) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); rr(g, -w / 2, -h / 2, w, h, 3); g.fillStyle = S.C(c, 1); g.fill(); g.fillStyle = S.C([244, 230, 196], 1); g.fillRect(-w / 2 + 9, -h / 2 + 3.5, w - 11, h - 7); g.fillStyle = S.C(GOLD, 1); g.fillRect(-w / 2 + 4, -h / 2, 3, h); g.restore(); }
      for (i = 0; i < 8; i++) { var u = i / 7; book(-52 - u * 86, 100 - sin(u * PI) * 6 - u * u * 56 + sin(t * 1.6 + u * 3) * 4 * u, 46 - u * 30, 17 - u * 9, -u * 0.7, COL[i % 5]); }
      for (s = -1; s <= 1; s += 2) { for (i = 0; i < 3; i++) book(s * (34 + i), 96 + i * 11, 40, 12, s * 0.05, COL[(i + (s > 0 ? 3 : 1)) % 5]); book(s * 40, 126, 52, 12, 0, COL[s > 0 ? 0 : 3]); for (k = -1; k <= 1; k++) { poly(g, [s * 40 + k * 13 - 5, 130, s * 40 + k * 13, 142, s * 40 + k * 13 + 5, 130]); g.fillStyle = S.C([255, 240, 208], 1); g.fill(); } }
      /* open books standing along its back */
      for (i = 0; i < 4; i++) { g.save(); g.translate(-46 - i * 5, -18 + i * 27); g.rotate(-0.55 - i * 0.12); g.fillStyle = S.C([255, 240, 204], 1); poly(g, [0, 0, -30 - ph * 3, -15, -26, 11]); g.fill(); poly(g, [0, 0, -12, -32 - ph * 3, 11, -22]); g.fill(); g.restore(); }
      for (i = 0; i < 5; i++) { var w = [70, 94, 104, 92, 78][i]; g.fillStyle = S.C(mixc(LV, HOT, pulse), 1); g.fillRect(-w * 0.34, 78 - i * 19 - 12, w * 0.68, 6); book((i % 2 ? 5 : -5), 78 - i * 19, w, 17, (i % 2 ? 0.035 : -0.03), COL[i]); }
      glow(g, S, 0, 40, 80, LV, 0.25 * pulse + (ph - 1) * 0.1);
      for (i = 0; i < 2; i++) book(4 + i * 7, -20 - i * 16, 56 - i * 4, 14, -0.3, COL[i + 1]);
      for (s = -1; s <= 1; s += 2) { book(s * 58, 8 - S.atk * 16, 36, 11, s * 0.7, COL[s > 0 ? 4 : 2]); for (k = -1; k <= 1; k++) { poly(g, [s * 72 + k * 6 - 3, 18 - S.atk * 16, s * 72 + k * 6, 28 - S.atk * 16, s * 72 + k * 6 + 3, 18 - S.atk * 16]); g.fillStyle = S.C([255, 240, 208], 1); g.fill(); } }
      rr(g, 76, 0 - S.atk * 16, 20, 24, 3); g.fillStyle = S.C([242, 242, 248], 1); g.fill(); g.strokeStyle = S.C([242, 242, 248], 1); g.lineWidth = 3; g.beginPath(); g.arc(98, 12 - S.atk * 16, 7, -1.4, 1.4); g.stroke();
      /* the head opens and snaps like a book */
      var open = 6 + abs(sin(t * (1.4 + ph * 0.5))) * 8 + ph * 3 + S.atk * 18, hy = -74 + sin(t * 1.5) * 4;
      g.save(); g.translate(10, hy);
      rr(g, -30, 2, 96, open + 6, 4); g.fillStyle = S.C(mixc(LV, HOT, pulse), 1); g.fill(); glow(g, S, 26, 10, 46, LV, 0.5);
      book(20, open + 14, 100, 17, 0.06, COL[0]); book(16, -12, 106, 30, -0.03, COL[0]); book(0, -36, 70, 18, -0.07, COL[1]);
      g.fillStyle = "#fffbe8"; for (i = 0; i < 8; i++) { var x = -22 + i * 12; poly(g, [x - 4, 2, x + 4, 2, x, 13]); g.fill(); poly(g, [x - 4, open + 6, x + 4, open + 6, x, open - 4]); g.fill(); }
      for (s = 0; s < 2; s++) { poly(g, [-18 + s * 40, -42, -30 + s * 66, -68 - ph * 3, -4 + s * 40, -44]); g.fillStyle = S.C(HOT, 1); g.fill(); }
      eye(g, S, -6, -15, 9, { c: [255, 220, 90], slit: true, slant: -1, brow: [40, 10, 14] }); eye(g, S, 30, -15, 9, { c: [255, 220, 90], slit: true, slant: 1, brow: [40, 10, 14] });
      circ(g, 60, -14, 2.6); g.fillStyle = S.C(BLACK, 1); g.fill();
      g.restore();
      if (ph >= 2) for (i = 0; i < 9; i++) { var fl = (t * 0.8 + i / 9) % 1; circ(g, (rnd(i, 1) - 0.5) * 120 * (0.3 + fl), 40 - 150 * fl, (5 + ph) * (1 - fl) + 1); g.fillStyle = S.C(i % 2 ? LV : HOT, 0.85 * (1 - fl)); g.fill(); }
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

  /* ---------------------------------------------------------------- the place each boss lives in ---------------------------------------------------------------- */
  /* Drawn behind the boss, only on the big pictures (the page and the fight), and only a few times a second: see mount().
     (g, t, S, vw, vh): the middle of the picture is (0, 0), the ground is near y = 132, and the picture can be much
     wider than it is tall, so everything here is spread over the whole width vw. */
  var SC = {};
  function gearPath(g, x, y, r, n, rot) { g.beginPath(); for (var q = 0; q < n * 2; q++) { var a = rot + q / (n * 2) * TAU, r2 = q % 2 ? r : r * 0.84; g.lineTo(x + cos(a - 0.05) * r2, y + sin(a - 0.05) * r2); g.lineTo(x + cos(a + 0.05 + PI / n * 0.6) * r2, y + sin(a + 0.05 + PI / n * 0.6) * r2); } g.closePath(); }
  function ridge(g, L, R, base, step, lo, hi, seed) { g.beginPath(); g.moveTo(L, base); for (var i = 0, x = L; x < R + step; x += step, i++) { g.lineTo(x + step * 0.5, base - lo - rnd(i, seed) * (hi - lo)); g.lineTo(x + step, base - rnd(i, seed + 1) * lo * 0.6); } g.lineTo(R + step, base + 80); g.lineTo(L, base + 80); g.closePath(); }

  /* an ice cave under the northern lights */
  SC.glacius = function (g, t, S, vw, vh) {
    var i, x, y, L = -vw / 2, top = -vh / 2, AUR = [[80, 255, 190], [90, 190, 255], [170, 120, 255]];
    g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (i = 0; i < 3; i++) { g.strokeStyle = S.C(AUR[i], 0.1 + S.rage * 0.04); g.lineWidth = 30 - i * 6; g.beginPath(); for (x = L - 20; x <= -L + 60; x += 60) { y = top + 44 + i * 24 + sin(x * 0.011 + t * (0.4 + i * 0.13) + i * 2) * 18; if (x === L - 20) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    g.globalCompositeOperation = "source-over";
    ridge(g, L, -L, 138, 70, 44, 120, 21); g.fillStyle = S.C([26, 56, 104], 0.6); g.fill();
    ridge(g, L, -L, 142, 46, 14, 52, 25); g.fillStyle = S.C([60, 110, 170], 0.38); g.fill();
    g.fillStyle = S.C([150, 210, 255], 0.2); for (i = 0, x = L + 12; x < -L; x += 36, i++) { var len = 16 + rnd(i, 31) * 46; poly(g, [x - 7, top, x + 7, top, x, top + len]); g.fill(); }
  };
  /* a tunnel under the ground, with a lantern */
  SC.mole = function (g, t, S, vw, vh) {
    var i, x, L = -vw / 2, top = -vh / 2, EARTH = [[50, 32, 22], [62, 40, 26], [44, 28, 20], [70, 46, 30]];
    for (i = 0; i < 4; i++) { var y0 = top + i * vh / 4; g.beginPath(); g.moveTo(L, y0); for (x = L; x <= -L + 90; x += 90) g.lineTo(x, y0 + sin(x * 0.02 + i * 1.7) * 9); g.lineTo(-L + 90, y0 + vh / 4 + 12); g.lineTo(L, y0 + vh / 4 + 12); g.closePath(); g.fillStyle = S.C(EARTH[i], 0.5); g.fill(); }
    for (i = 0; i < 22; i++) { ell(g, L + rnd(i, 51) * vw, top + rnd(i, 52) * vh, 4 + rnd(i, 53) * 8, 3 + rnd(i, 54) * 5, rnd(i, 55) * 3); g.fillStyle = S.C([96, 70, 50], 0.3); g.fill(); }
    ell(g, 0, 44, 176, 156); g.fillStyle = S.C([12, 8, 6], 0.72); g.fill();
    g.strokeStyle = S.C([124, 84, 46], 0.75); g.lineWidth = 13; g.lineCap = "butt"; g.lineJoin = "miter"; g.beginPath(); g.moveTo(-160, 142); g.lineTo(-146, -92); g.lineTo(146, -92); g.lineTo(160, 142); g.stroke();
    g.strokeStyle = S.C([70, 46, 26], 0.8); g.lineWidth = 2; g.beginPath(); for (i = -1; i <= 1; i += 2) { g.moveTo(i * 157, 110); g.lineTo(i * 149, -50); g.moveTo(-90 * i, -95); g.lineTo(-20 * i, -93); } g.stroke();
    var a = S.still ? 0.1 : sin(t * 1.3) * 0.16; g.save(); g.translate(112, -84); g.rotate(a); g.strokeStyle = S.C([170, 150, 120], 0.9); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke(); rr(g, -8, 30, 16, 20, 3); g.fillStyle = S.C([255, 204, 96], 0.95); g.fill(); g.fillStyle = S.C([90, 60, 30], 1); g.fillRect(-9, 28, 18, 4); g.fillRect(-9, 48, 18, 4); glow(g, S, 0, 40, 62, [255, 190, 90], 0.36 + 0.07 * sin(t * 7)); g.restore();
  };
  /* a storm sky: rolling clouds, slanting rain, lightning far away */
  SC.entropy = function (g, t, S, vw, vh) {
    var i, L = -vw / 2, top = -vh / 2, n = Math.ceil(vw / 96) + 2, span = n * 96;
    ridge(g, L, -L, 140, 110, 20, 60, 71); g.fillStyle = S.C([22, 30, 56], 0.7); g.fill();
    var fl = S.still ? 0 : max(0, sin(t * 1.7) * sin(t * 4.3) - 0.7) * 3 * (0.5 + S.rage);
    if (fl > 0.02) glow(g, S, sin(Math.floor(t * 1.7) * 2.3) * vw * 0.3, top + 30, 260, [170, 210, 255], min(0.5, fl));
    for (i = 0; i < n * 2; i++) { var row = i % 2, x = L - 60 + (((i >> 1) * 96 + row * 48 + t * (7 + row * 6)) % span); circ(g, x, top + 14 + row * 26 + sin(t * 0.6 + i) * 3, 50 + rnd(i, 3) * 22); g.fillStyle = S.C(row ? [46, 56, 88] : [28, 34, 60], 0.78); g.fill(); }
    g.strokeStyle = S.C([150, 200, 255], 0.26); g.lineWidth = 1.3; g.lineCap = "round"; g.beginPath();
    for (i = 0; i < 36; i++) { var p = drift(i, t, vw + 80, vh, 0.5 + rnd(i, 7) * 0.4 + S.rage * 0.3, 1, 11); g.moveTo(p[0], p[1]); g.lineTo(p[0] - 7, p[1] + 20); } g.stroke();
  };
  /* a library: shelves of past papers on both sides */
  SC.hydra = function (g, t, S, vw, vh) {
    var L = -vw / 2, top = -vh / 2, i, j, k, w = 96, cols = Math.ceil(vw / w) + 1, COL = [[128, 62, 52], [62, 94, 128], [128, 106, 52], [72, 116, 84], [104, 72, 116]];
    for (i = 0; i < cols; i++) {
      var x = L + i * w - 12, mid = abs(x + w / 2);
      g.fillStyle = S.C([30, 22, 16], 0.85); g.fillRect(x, top, w - 12, vh);
      for (j = 0; j < 6; j++) { var y = top + 10 + j * 54; if (y > 150) break; g.fillStyle = S.C([70, 50, 32], 0.9); g.fillRect(x, y + 42, w - 12, 5);
        if (mid < 60) continue;                                    /* the shelves right behind the boss stay dark */
        for (k = 0; k < 6; k++) { var hgt = 24 + rnd(i * 7 + j, k) * 15; g.fillStyle = S.C(COL[(i + j * 2 + k) % 5], 0.42); g.fillRect(x + 5 + k * 13, y + 42 - hgt, 11, hgt); } }
    }
    ell(g, 0, 30, 210, 190); g.fillStyle = "rgba(5,7,10,.5)"; g.fill();
  };
  /* inside a clock tower: a great dial and turning wheels */
  SC.chronos = function (g, t, S, vw, vh) {
    var i, a, L = -vw / 2, top = -vh / 2, sp = S.ph, GD = [214, 164, 72];
    g.strokeStyle = S.C(GD, 0.22); g.lineWidth = 3; circ(g, 0, -4, 182); g.stroke(); g.lineWidth = 1.2; circ(g, 0, -4, 158); g.stroke();
    g.lineWidth = 2; g.beginPath(); for (i = 0; i < 60; i++) { a = i / 60 * TAU + t * 0.025 * sp; var r0 = i % 5 ? 172 : 162; g.moveTo(cos(a) * r0, -4 + sin(a) * r0); g.lineTo(cos(a) * 182, -4 + sin(a) * 182); } g.stroke();
    var RN = ["XII", "III", "VI", "IX"]; for (i = 0; i < 4; i++) { a = i / 4 * TAU - PI / 2 + t * 0.025 * sp; txt(g, S, RN[i], cos(a) * 140, -4 + sin(a) * 140, 20, GD, 0.24, a + PI / 2, "800"); }
    g.lineWidth = 9; g.lineJoin = "round";
    g.strokeStyle = S.C([150, 104, 44], 0.2); gearPath(g, L + 50, 104, 84, 12, t * 0.25 * sp); g.stroke(); gearPath(g, -L - 44, top + 50, 96, 14, -t * 0.2 * sp); g.stroke();
    g.strokeStyle = S.C([150, 104, 44], 0.14); gearPath(g, -L - 110, 118, 56, 9, t * 0.4 * sp); g.stroke(); gearPath(g, L + 130, top + 30, 48, 8, -t * 0.45 * sp); g.stroke();
  };
  /* the deep sea: light from above, weeds, far fish */
  SC.kraken = function (g, t, S, vw, vh) {
    var i, x, k, L = -vw / 2, top = -vh / 2;
    g.globalCompositeOperation = "lighter";
    for (i = 0; i < 5; i++) { x = L + (i + 0.5) * vw / 5 + sin(t * 0.3 + i * 1.9) * 30; var w = 24 + rnd(i, 5) * 30; poly(g, [x - w * 0.4, top, x + w * 0.4, top, x + w * 1.7 + 70, 150, x - w * 1.7 + 70, 150]); g.fillStyle = S.C([60, 130, 220], 0.075); g.fill(); }
    g.globalCompositeOperation = "source-over";
    for (i = 0; i < 4; i++) { var fx = ((rnd(i, 81) * vw + t * (10 + i * 4) * (i % 2 ? 1 : -1)) % vw + vw) % vw + L, fy = top + 40 + rnd(i, 82) * 120, d = i % 2 ? 1 : -1; ell(g, fx, fy, 11, 4.5); g.fillStyle = S.C([70, 110, 190], 0.3); g.fill(); poly(g, [fx - d * 9, fy, fx - d * 17, fy - 5, fx - d * 17, fy + 5]); g.fill(); }
    g.beginPath(); g.moveTo(L, 150); for (x = L, i = 0; x <= -L + 60; x += 60, i++) g.lineTo(x, 128 + sin(x * 0.03) * 7 + rnd(i, 4) * 7); g.lineTo(-L + 60, vh / 2 + 4); g.lineTo(L, vh / 2 + 4); g.closePath(); g.fillStyle = S.C([10, 20, 52], 0.85); g.fill();
    g.lineCap = "round"; g.lineWidth = 4.5;
    for (i = 0, x = L + 20; x < -L; x += 44 + rnd(i, 6) * 30, i++) { if (abs(x) < 96) continue; var hgt = 34 + rnd(i, 8) * 50; g.strokeStyle = S.C(i % 2 ? [30, 120, 110] : [24, 90, 120], 0.5); g.beginPath(); g.moveTo(x, 140); for (k = 1; k <= 4; k++) g.lineTo(x + sin(t * 1.2 + i + k * 0.9) * 7 * k / 2, 140 - hgt * k / 4); g.stroke(); }
  };
  /* a castle hall at night: tall windows and a low mist */
  SC.ghost = function (g, t, S, vw, vh) {
    var i, x, L = -vw / 2, top = -vh / 2, n = Math.ceil(vw / 300) + 1;
    g.fillStyle = S.C([12, 22, 26], 0.6); g.fillRect(L, top, vw, vh);
    for (i = -n; i <= n; i++) {
      x = i * 150; if (abs(x) > vw / 2 + 60) continue;
      g.beginPath(); g.moveTo(x - 34, 70); g.lineTo(x - 34, -56); g.quadraticCurveTo(x - 34, -112, x, -134); g.quadraticCurveTo(x + 34, -112, x + 34, -56); g.lineTo(x + 34, 70); g.closePath();
      g.fillStyle = S.C(i ? [50, 110, 130] : [70, 150, 160], i ? 0.2 : 0.26); g.fill(); g.strokeStyle = S.C([20, 40, 46], 0.9); g.lineWidth = 5; g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(x, -132); g.lineTo(x, 70); g.moveTo(x - 34, -40); g.lineTo(x + 34, -40); g.moveTo(x - 34, 16); g.lineTo(x + 34, 16); g.stroke();
      g.fillStyle = S.C([16, 30, 34], 0.85); g.fillRect(x + 62, top, 26, vh / 2 + 140);
    }
    circ(g, -156, -72, 15); g.fillStyle = S.C([220, 250, 240], 0.55); g.fill(); glow(g, S, -156, -72, 60, [150, 240, 220], 0.3);          /* the moon, through one of the windows */
    for (i = 0; i < 4; i++) { x = ((i * vw / 3 + t * (9 + i * 3)) % (vw + 400)) + L - 200; ell(g, x, 124 + i * 7, 220, 18 + i * 3); g.fillStyle = S.C([150, 240, 220], 0.07); g.fill(); }
  };
  /* a cave, and its hoard: a heap of glowing screens */
  SC.dragon = function (g, t, S, vw, vh) {
    var i, x, L = -vw / 2, top = -vh / 2, SCR = [[90, 170, 255], [255, 110, 130], [120, 230, 150], [255, 210, 110]];
    g.fillStyle = S.C([12, 30, 26], 0.75); for (i = 0, x = L; x < -L; x += 58, i++) { var len = 30 + rnd(i, 91) * 70; poly(g, [x - 6, top, x + 64, top, x + 26 + rnd(i, 92) * 12, top + len]); g.fill(); }
    ridge(g, L, -L, 142, 84, 16, 54, 93); g.fillStyle = S.C([10, 26, 22], 0.85); g.fill();
    for (i = 0; i < 18; i++) {
      x = (rnd(i, 95) - 0.5) * vw; if (abs(x) < 112) x += x < 0 ? -112 : 112; var y = 126 + rnd(i, 96) * 14, w = 15 + rnd(i, 97) * 7, on = S.still ? 0.7 : 0.45 + 0.4 * max(0, sin(t * (1 + rnd(i, 98) * 2) + i * 2)), c = SCR[i % 4];
      g.save(); g.translate(x, y); g.rotate((rnd(i, 99) - 0.5) * 1.2); rr(g, -w / 2, -w * 0.85, w, w * 1.7, 3); g.fillStyle = S.C([16, 20, 24], 0.95); g.fill(); g.fillStyle = S.C(c, on); g.fillRect(-w / 2 + 2, -w * 0.85 + 3, w - 4, w * 1.7 - 7); g.restore();
      if (i % 3 === 0) glow(g, S, x, y, 26, c, 0.3 * on);
    }
  };
  /* a hall of graphs: curves that draw themselves, and two long banners */
  SC.quadratica = function (g, t, S, vw, vh) {
    var i, x, L = -vw / 2, top = -vh / 2, CV = [[255, 150, 210], [130, 230, 255], [255, 206, 92]];
    for (i = -1; i <= 1; i += 2) { x = i * min(vw * 0.36, 300); g.fillStyle = S.C([120, 50, 110], 0.3); g.fillRect(x - 26, top, 52, vh * 0.62); poly(g, [x - 26, top + vh * 0.62, x, top + vh * 0.62 + 26, x + 26, top + vh * 0.62]); g.fill(); g.fillStyle = S.C([255, 206, 92], 0.4); g.fillRect(x - 26, top, 4, vh * 0.62); g.fillRect(x + 22, top, 4, vh * 0.62); txt(g, S, "x\u00b2", x, top + vh * 0.3, 22, [255, 226, 150], 0.5, 0, "700 italic"); }
    g.lineCap = "round"; g.lineJoin = "round";
    for (i = 0; i < 3; i++) {
      var a = (0.0035 + i * 0.0025) * (i % 2 ? -1 : 1), h0 = sin(t * 0.22 + i * 2.1) * vw * 0.26, k0 = i % 2 ? -110 : 96, prog = S.still ? 1 : (t * 0.2 + i / 3) % 1.25, X1 = L + vw * min(1, prog), px = 0, py = 0;
      g.strokeStyle = S.C(CV[i], 0.3); g.lineWidth = 2.2; g.beginPath();
      for (x = L; x <= X1; x += 18) { px = x; py = a * (x - h0) * (x - h0) + k0; if (x === L) g.moveTo(px, py); else g.lineTo(px, py); } g.stroke();
      if (prog < 1) glow(g, S, px, py, 12, CV[i], 0.7);
    }
  };
  /* a great web hung from the roof */
  SC.spider = function (g, t, S, vw, vh) {
    var cy = -vh / 2 - 12, R = Math.sqrt(vw * vw / 4 + vh * vh) * 1.02, i, j, N = 12, a, a2, r;
    g.strokeStyle = S.C([150, 255, 200], 0.14); g.lineWidth = 1.2; g.beginPath();
    for (i = 0; i <= N; i++) { a = PI * (0.03 + i / N * 0.94); g.moveTo(0, cy); g.lineTo(cos(a) * R, cy + sin(a) * R); }
    for (j = 1; j <= 8; j++) { r = j * R / 9 * (1 + (S.still ? 0 : 0.012 * sin(t * 1.3 + j))); for (i = 0; i < N; i++) { a = PI * (0.03 + i / N * 0.94); a2 = PI * (0.03 + (i + 1) / N * 0.94); var am = (a + a2) / 2; g.moveTo(cos(a) * r, cy + sin(a) * r); g.quadraticCurveTo(cos(am) * r * 0.9, cy + sin(am) * r * 0.9, cos(a2) * r, cy + sin(a2) * r); } }
    g.stroke();
    for (i = 0; i < 7; i++) { a = PI * (0.03 + ((i * 5) % (N + 1)) / N * 0.94); r = (((t * 0.07 * (1 + S.rage) + rnd(i, 101)) % 1) + 1) % 1 * R; glow(g, S, cos(a) * r, cy + sin(a) * r, 9, S.ph === 3 ? [255, 110, 110] : [120, 255, 170], 0.7); }
  };
  /* a land of fire: far volcanoes, a red sky, a river of lava */
  SC.magmar = function (g, t, S, vw, vh) {
    var i, x, L = -vw / 2, top = -vh / 2, gr = g.createLinearGradient(0, 10, 0, 150);
    gr.addColorStop(0, S.C([255, 80, 20], 0)); gr.addColorStop(1, S.C([255, 90, 24], 0.24 + S.rage * 0.1)); g.fillStyle = gr; g.fillRect(L, 10, vw, 140);
    for (i = -1; i <= 1; i += 2) { x = i * min(vw * 0.36, 330); poly(g, [x - 120, 142, x - 30, 40, x - 12, 48, x + 8, 38, x + 26, 46, x + 130, 142]); g.fillStyle = S.C([40, 24, 26], 0.88); g.fill(); glow(g, S, x, 40, 34, [255, 120, 40], 0.4 + 0.15 * sin(t * 2 + i)); }
    ridge(g, L, -L, 144, 64, 8, 30, 111); g.fillStyle = S.C([30, 20, 22], 0.9); g.fill();
    g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = S.C([255, 110, 30], 0.6); g.lineWidth = 9; g.beginPath(); for (x = L - 10, i = 0; x <= -L + 50; x += 50, i++) { var y = 146 + sin(x * 0.02 + t * 0.6) * 4; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); g.strokeStyle = S.C([255, 226, 110], 0.6); g.lineWidth = 3; g.stroke();
  };
  /* the exam hall at night: tall windows, hanging lamps, rows of empty desks */
  SC.examiner = function (g, t, S, vw, vh) {
    var i, x, row, L = -vw / 2, top = -vh / 2, n = Math.ceil(vw / 280) + 1;
    for (i = -n; i <= n; i++) { x = i * 140 + 70; if (abs(x) > vw / 2 + 60) continue; g.fillStyle = S.C([70, 64, 150], 0.2); g.fillRect(x - 30, top + 16, 60, vh * 0.52); g.strokeStyle = S.C([24, 20, 56], 0.9); g.lineWidth = 3; g.beginPath(); g.rect(x - 30, top + 16, 60, vh * 0.52); g.moveTo(x, top + 16); g.lineTo(x, top + 16 + vh * 0.52); g.moveTo(x - 30, top + 16 + vh * 0.26); g.lineTo(x + 30, top + 16 + vh * 0.26); g.stroke(); }
    g.globalCompositeOperation = "lighter";
    for (i = -1; i <= 1; i += 2) { x = i * min(vw * 0.3, 260) + (S.still ? 0 : sin(t * 0.9 + i) * 5); poly(g, [x - 8, top + 30, x + 8, top + 30, x + 92, 150, x - 92, 150]); g.fillStyle = S.C([255, 220, 150], 0.055); g.fill(); }
    g.globalCompositeOperation = "source-over";
    for (i = -1; i <= 1; i += 2) { x = i * min(vw * 0.3, 260) + (S.still ? 0 : sin(t * 0.9 + i) * 5); g.strokeStyle = S.C([120, 110, 170], 0.7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - i * 2, top); g.lineTo(x, top + 22); g.stroke(); poly(g, [x - 16, top + 32, x - 8, top + 20, x + 8, top + 20, x + 16, top + 32]); g.fillStyle = S.C([60, 54, 120], 1); g.fill(); ell(g, x, top + 33, 12, 4); g.fillStyle = S.C([255, 230, 170], 0.9); g.fill(); }
    for (row = 0; row < 3; row++) {
      var sc = 0.62 + row * 0.2, y = 104 + row * 17, gap = 86 * sc;
      for (x = L + (row % 2 ? gap / 2 : 8); x < -L; x += gap) { if (abs(x) < 96 + row * 10) continue; g.fillStyle = S.C([38, 32, 84], 0.5 + row * 0.14); g.fillRect(x - 20 * sc, y, 40 * sc, 5 * sc); g.fillRect(x - 17 * sc, y + 5 * sc, 3 * sc, 15 * sc); g.fillRect(x + 14 * sc, y + 5 * sc, 3 * sc, 15 * sc); g.fillStyle = S.C([226, 222, 240], 0.3 + row * 0.1); g.fillRect(x - 7 * sc, y - 2 * sc, 14 * sc, 2 * sc); }
    }
  };

  var KEYS = ["glacius", "mole", "entropy", "hydra", "chronos", "kraken", "ghost", "dragon", "quadratica", "spider", "magmar", "examiner"];

  /* ---------------------------------------------------------------- one frame ---------------------------------------------------------------- */
  /* A frame is two layers. The BACK layer is the light behind the boss, the place it lives in and the things that drift
     through it. The FRONT layer is the boss itself and everything that happens to it (its entrance, a hit, its strike,
     a change of phase, its fall, the party afterwards). mount() draws the back layer only a few times a second into a
     picture of its own, which is what keeps a busy scene smooth on a slow phone. */
  var CONF = ["255,206,80", "110,226,206", "255,130,170", "255,255,255", "150,170,255"];
  function prep(key, W, H, t, st) {
    var b = B[key] || B.examiner; st = st || {};
    var ph = st.phase === 3 ? 3 : st.phase === 2 ? 2 : 1, dead = clamp(st.dead || 0, 0, 1), still = !!st.still;
    if (still) t = 1.3;
    var deadK = ease(clamp((dead - 0.25) / 0.6, 0, 1));
    var S = { t: t, ph: ph, rage: (ph - 1) / 2, dead: deadK, hit: clamp(st.hit || 0, 0, 1), atk: clamp(st.atk || 0, 0, 1), still: still, blink: 0,
      enter: still ? 0 : clamp(st.enter || 0, 0, 1), surge: still ? 0 : clamp(st.surge || 0, 0, 1), small: !!st.small,
      C: function (c, a, raw) {
        var r = c[0], gg = c[1], bb = c[2];
        if (deadK > 0) { var y = (0.3 * r + 0.59 * gg + 0.11 * bb) * 0.8 + 14, k = deadK * 0.8; r += (y - r) * k; gg += (y + 2 - gg) * k; bb += (y + 12 - bb) * k; }
        r = Math.round(clamp(r, 0, 255)); gg = Math.round(clamp(gg, 0, 255)); bb = Math.round(clamp(bb, 0, 255));
        return raw ? r + "," + gg + "," + bb : "rgba(" + r + "," + gg + "," + bb + "," + (a == null ? 1 : a) + ")";
      } };
    var bt = (t + 0.7) % 4.6; S.blink = still || dead ? 0 : bt < 0.16 ? sin(bt / 0.16 * PI) : 0;
    var s = min(W / 300, H / 300);                                  /* the boss lives in a 300 x 300 box in the middle */
    return { b: b, S: S, t: t, s: s, vw: W / s, vh: H / s, ph: ph, dead: dead, deadK: deadK, still: still };
  }
  function drawBack(ctx, key, W, H, t0, st) {
    var P = prep(key, W, H, t0, st), b = P.b, S = P.S, t = P.t, s = P.s, vw = P.vw, vh = P.vh, ph = P.ph, still = P.still, deadK = P.deadK, i;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, W / 2, H / 2);
    /* the place it lives in (not on the small pictures) */
    if (!S.small && SC[key]) { ctx.save(); SC[key](ctx, t, S, vw, vh); ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    /* the light behind it: stronger while it arrives, strikes or changes phase */
    var ac = ph === 3 ? mixc(b.aura, RED, 0.55) : ph === 2 ? mixc(b.aura, RED, 0.25) : b.aura, pulse = still ? 0.5 : 0.5 + 0.5 * sin(t * (1 + ph * 0.6));
    var ar = max(vw, vh) * 0.62; ctx.globalAlpha = min(1, 0.3 + 0.08 * pulse + S.atk * 0.2 + S.enter * 0.3 + S.surge * 0.3); ctx.drawImage(sprite(quant(ac, S), true), -ar, -ar, ar * 2, ar * 2);
    /* a pool of light on the ground under it */
    if (!S.small) { ctx.globalAlpha = 0.5 + 0.1 * pulse; ctx.drawImage(sprite(quant(ac, S)), -170, 132 - 26, 340, 52); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    /* beaten: slow rays of gold turn behind it */
    if (deadK > 0.3 && !S.small) {
      ctx.save(); ctx.translate(0, -10); ctx.rotate(still ? 0.2 : t * 0.12); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,206,90," + 0.085 * deadK + ")"; var rr2 = max(vw, vh);
      for (i = 0; i < 9; i++) { var a = i / 9 * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cos(a - 0.11) * rr2, sin(a - 0.11) * rr2); ctx.lineTo(cos(a + 0.11) * rr2, sin(a + 0.11) * rr2); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    if (b.back) { ctx.save(); b.back(ctx, t, S, vw, vh); ctx.restore(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function drawFront(ctx, key, W, H, t0, st) {
    st = st || {};
    var P = prep(key, W, H, t0, st), b = P.b, S = P.S, t = P.t, s = P.s, vw = P.vw, vh = P.vh, still = P.still, dead = P.dead, deadK = P.deadK, hit = S.hit, atk = S.atk, en = S.enter, su = S.surge, i, a, k;
    var hx0 = st.hx == null ? 0 : st.hx, hy0 = st.hy == null ? 0 : st.hy, e3 = en * en * en;
    ctx.setTransform(s, 0, 0, s, W / 2, H / 2);
    /* its shadow on the ground */
    ctx.beginPath(); ctx.ellipse(0, 132, (104 - deadK * 10) * (1 - en * 0.5), 11 * (1 - en * 0.5), 0, 0, TAU); ctx.fillStyle = "rgba(0,0,0," + 0.5 * (1 - e3) + ")"; ctx.fill();
    /* the boss itself: it rises out of the dark when it arrives, breathes, flinches away from a hit, lunges when it
       strikes, swells when it gets angrier, and falls over when it is beaten */
    var arrive = en > 0 ? 1 + 0.14 * sin((1 - en) * PI) : 1, swell = su > 0 ? 1 + 0.09 * sin((1 - su) * PI * 3) * su : 1;
    var sc = 0.98 * (1 + atk * 0.18 - hit * 0.04) * arrive * swell, bob = still ? 0 : sin(t * 1.1) * 3 * (1 - deadK), breathe = still ? 0 : sin(t * 1.9) * 0.012 * (1 - deadK);
    var shx = still ? 0 : (hit * 9 * sin(t * 71) - hx0 * hit * 12 + (dead > 0 && dead < 0.3 ? sin(t * 90) * 7 * (dead / 0.3) : 0)), shy = still ? 0 : hit * 5 * cos(t * 53);
    ctx.save(); ctx.translate(shx, 8 + bob + shy + atk * 12 + deadK * 16 + e3 * 170); ctx.rotate(deadK * 0.26 - hit * 0.04 * (hx0 < 0 ? -1 : 1)); ctx.scale(sc * (1 - breathe), sc * (1 + breathe) * (1 - hit * 0.06)); ctx.globalAlpha = (1 - deadK * 0.12) * (1 - e3);
    b.draw(ctx, t, S);
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    if (still) { deadStars(); ctx.setTransform(1, 0, 0, 1, 0, 0); return; }
    /* it lands: a ring runs out over the ground */
    if (en > 0.02 && en < 0.8) {
      k = 1 - en / 0.8; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = 5 * (1 - k) + 1; ctx.strokeStyle = "rgba(" + S.C(b.aura, 1, true) + "," + 0.8 * (1 - k) + ")";
      ctx.beginPath(); ctx.ellipse(0, 132, 40 + k * 230, 7 + k * 34, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 132, 20 + k * 150, 4 + k * 22, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    /* a hit: a flash of light over the boss, the stroke that made it, a burst where it lands, sparks that fly off */
    if (hit > 0.02) {
      var cb = st.combo | 0, HC = cb >= 4 ? "255,150,210" : cb >= 2 ? "255,196,96" : "255,246,200", hx = hx0 * 60, hy = hy0 * 50 - 10; k = 1 - hit;
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = hit * 0.6; ctx.drawImage(sprite("248,240,224"), -150, -150, 300, 300); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(hx, hy); ctx.lineCap = "round";
      var sa = -0.85 + hx0 * 0.5, sl = 70 + k * 150; ctx.strokeStyle = "rgba(255,255,255," + hit + ")"; ctx.lineWidth = 1.5 + hit * 8; ctx.beginPath(); ctx.moveTo(-cos(sa) * sl, -sin(sa) * sl); ctx.quadraticCurveTo(16, -12, cos(sa) * sl, sin(sa) * sl); ctx.stroke();
      var nr = 10 + min(cb, 4) * 2; ctx.strokeStyle = "rgba(" + HC + "," + hit + ")"; ctx.lineWidth = 3.6; ctx.beginPath();
      for (i = 0; i < nr; i++) { a = i / nr * TAU + 0.3; var r0 = 12 + k * 42, r1 = (i % 2 ? 30 : 46) + k * (i % 2 ? 70 : 104); ctx.moveTo(cos(a) * r0, sin(a) * r0); ctx.lineTo(cos(a) * r1, sin(a) * r1); } ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 14 + k * 70, 0, TAU); ctx.strokeStyle = "rgba(255,255,255," + hit * 0.75 + ")"; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = "rgba(" + HC + "," + min(1, hit * 1.6) + ")";
      for (i = 0; i < 11; i++) { a = rnd(i, st.hs || 1) * TAU; var d = (34 + rnd(i, 2) * 96) * k, px = cos(a) * d, py = sin(a) * d * 0.8 + 80 * k * k; star(ctx, px, py, 2.5 + (1 - k) * 4.5, a + t * 6); ctx.fill(); }
      ctx.restore(); ctx.globalCompositeOperation = "source-over";
    }
    /* the boss strikes back: three claw marks sweep across, and red lines rush past */
    if (atk > 0.02) {
      var q = 1 - atk; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      for (var j = -1; j <= 1; j++) {                               /* three marks side by side, drawn from the top left to the bottom right */
        var go = min(1, q * 2.4), x0 = -128 + j * 44, y0 = -122 - j * 20, x2 = x0 + 236 * go, y2 = y0 + 228 * go, x1 = x0 + 150 * go, y1 = y0 + 60 * go;
        ctx.strokeStyle = "rgba(255,80,64," + atk * 0.9 + ")"; ctx.lineWidth = 10 - abs(j) * 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,236,226," + atk * 0.75 + ")"; ctx.lineWidth = 2.8 - abs(j) * 0.7; ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,70,60," + atk * 0.5 + ")"; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i < 12; i++) { a = i / 12 * TAU + 0.2; var ra = max(vw, vh) * (0.3 + q * 0.14), rb = ra + 30 + rnd(i, 5) * 50; ctx.moveTo(cos(a) * ra, sin(a) * ra * 0.7); ctx.lineTo(cos(a) * rb, sin(a) * rb * 0.7); } ctx.stroke();
      ctx.restore();
    }
    /* it gets angrier: rings of red light run out from it */
    if (su > 0.02) {
      k = 1 - su; var R = max(vw, vh) * 0.62; ctx.save(); ctx.globalCompositeOperation = "lighter";
      if (su > 0.82) { ctx.fillStyle = "rgba(255,220,200," + (su - 0.82) * 2.6 + ")"; ctx.fillRect(-vw / 2, -vh / 2, vw, vh); }
      for (i = 0; i < 2; i++) { var kk = clamp(k * 1.25 - i * 0.22, 0, 1); if (kk <= 0 || kk >= 1) continue; ctx.strokeStyle = "rgba(255,96,70," + (1 - kk) * 0.85 + ")"; ctx.lineWidth = 2 + (1 - kk) * 8; ctx.beginPath(); ctx.ellipse(0, 6, kk * R, kk * R * 0.78, 0, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = "rgba(255,150,110," + su * 0.6 + ")"; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath();
      for (i = 0; i < 16; i++) { a = i / 16 * TAU + 0.1; var rs = 120 + k * 80, re = rs + 26 + su * 70; ctx.moveTo(cos(a) * rs, 6 + sin(a) * rs * 0.8); ctx.lineTo(cos(a) * re, 6 + sin(a) * re * 0.8); } ctx.stroke();
      ctx.restore();
    }
    deadStars();
    /* beaten: gold sparks fly */
    if (dead > 0 && dead < 1) {
      for (var n2 = 0; n2 < 26; n2++) { var a3 = rnd(n2, 1) * TAU, sp = 60 + rnd(n2, 2) * 200, dd = dead, px2 = cos(a3) * sp * dd, py2 = sin(a3) * sp * dd * 0.8 + 120 * dd * dd - 10; star(ctx, px2, py2, 3 + rnd(n2, 3) * 4, a3 + t * 3); ctx.fillStyle = "rgba(" + (n2 % 3 ? "255,206,80" : "255,255,255") + "," + (1 - dd) + ")"; ctx.fill(); }
      if (dead < 0.25) { ctx.fillStyle = "rgba(255,255,255," + (0.5 * (1 - dead / 0.25)) + ")"; ctx.fillRect(-vw / 2, -vh / 2, vw, vh); }
    }
    /* the party: paper streamers come down */
    var pk = clamp(st.party || 0, 0, 1);
    if (pk > 0.01) {
      for (i = 0; i < 44; i++) { var life = (rnd(i, 61) + (1 - pk) * (2.2 + rnd(i, 62) * 2)) % 1, cx2 = (rnd(i, 63) - 0.5) * vw + sin(t * 2 + i) * 14, cy2 = -vh / 2 - 12 + life * (vh + 24);
        ctx.save(); ctx.translate(cx2, cy2); ctx.rotate(t * (2 + rnd(i, 64) * 3) + i); ctx.fillStyle = "rgba(" + CONF[i % 5] + "," + min(1, pk * 5) + ")"; ctx.fillRect(-4.5, -2.5, 9, 1.5 + 4 * abs(cos(t * 3 + i))); ctx.restore(); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    /* beaten: little stars go round its head */
    function deadStars() {
      if (deadK <= 0.2) return;
      var hd = b.head || [0, -100], cx = hd[0] * 0.9 + 22 * deadK, cy = hd[1] * 0.86 + 30 * deadK;
      for (var m = 0; m < 5; m++) { var a2 = (still ? 0.6 : t * 2.2) + m * TAU / 5, sx = cx + cos(a2) * 44, sy = cy + sin(a2) * 11; star(ctx, sx, sy, 6 + (sin(a2) > 0 ? 1.5 : 0), a2); ctx.fillStyle = "rgba(255,214,90," + (0.5 + 0.5 * deadK) * (sin(a2) > 0 ? 1 : 0.55) + ")"; ctx.fill(); }
    }
  }
  function draw(ctx, key, W, H, t, st) { drawBack(ctx, key, W, H, t, st); drawFront(ctx, key, W, H, t, st); }

  /* ---------------------------------------------------------------- a canvas that keeps itself drawn ---------------------------------------------------------------- */
  var LIVE = [], BACK_EVERY = 3;          /* every running loop, so the tests (and boss.js) can see that nothing is left running */
  function mount(canvas, key, opts) {
    opts = opts || {};
    var ctx = canvas.getContext("2d"), st = { phase: opts.phase || 1, hit: 0, atk: 0, dead: opts.dead ? 1 : 0, still: !!opts.still, small: !!opts.small, hx: 0, hy: 0, hs: 1, combo: 0, surge: 0, party: 0,
      enter: opts.intro && !opts.still && !opts.dead ? 1 : 0 };
    var raf = 0, alive = true, last = 0, t0 = 0, frames = 0, falling = false, W = 0, H = 0, ema = 0.0167, calm = 0, cap = opts.cap || (opts.small ? 1.5 : 2), bg = null, bgx = null, bgAt = -99;
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = min(window.devicePixelRatio || 1, cap), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (w && h && (w !== W || h !== H)) { W = canvas.width = w; H = canvas.height = h; bgAt = -99; return true; } return false;
    }
    function paint(now) {
      if (!W) size(); if (!W) return;
      var tt = (now - t0) / 1000;
      if (st.still) { draw(ctx, key, W, H, tt, st); frames++; return; }
      /* the back layer is kept in a picture of its own and drawn again only every third frame */
      if (!bg) { bg = document.createElement("canvas"); bgx = bg.getContext("2d"); }
      if (bg.width !== W || bg.height !== H) { bg.width = W; bg.height = H; bgAt = -99; }
      if (frames - bgAt >= BACK_EVERY) { drawBack(bgx, key, W, H, tt, st); bgAt = frames; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.drawImage(bg, 0, 0);
      drawFront(ctx, key, W, H, tt, st); frames++;
    }
    function stop() { alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; bg = bgx = null; var i = LIVE.indexOf(api); if (i >= 0) LIVE.splice(i, 1); }
    function loop(now) {
      raf = 0; if (!alive) return;
      if (!canvas.isConnected) { stop(); return; }                    /* the page moved on: stop by itself */
      var raw = last ? (now - last) / 1000 : 0.016, dt = min(0.1, raw); last = now;
      if (!document.hidden) {
        st.hit = max(0, st.hit - dt * 2.8); st.atk = max(0, st.atk - dt * 1.9); st.enter = max(0, st.enter - dt / 1.15); st.surge = max(0, st.surge - dt / 1.05); st.party = max(0, st.party - dt / 7);
        if (falling) { st.dead = min(1, st.dead + dt / 2.4); if (st.dead >= 1) falling = false; }
        /* a slow phone: draw fewer pixels rather than fewer frames. When the frames take longer than about 26 ms on
           average the canvas gets a quarter less sharp, down to three quarters of a CSS pixel; it never goes back up. */
        if (raw < 0.25) { ema = ema * 0.88 + raw * 0.12; calm++; if (ema > 0.026 && calm > 14 && cap > 0.75) { cap = max(0.75, cap - 0.25); ema = 0.0167; calm = 0; W = 0; } }
        size(); paint(now);
      }
      raf = requestAnimationFrame(loop);
    }
    function once() { size(); bgAt = -99; paint(performance.now()); }
    var api = {
      set: function (o) { if (!o) return; if (o.phase) st.phase = o.phase; if (o.dead != null) { st.dead = o.dead ? 1 : 0; falling = false; } bgAt = -99; if (st.still) once(); },
      /* a hit lands. k = how hard (0.3 to 1), x and y = where (-1 to 1, left out = somewhere on the boss), combo = right answers in a row */
      hit: function (k, x, y, combo) { st.hit = clamp(k == null ? 1 : k, 0.3, 1); st.hx = x == null ? (Math.random() - 0.5) * 1.4 : x; st.hy = y == null ? (Math.random() - 0.5) * 1.4 : y; st.hs = 1 + Math.floor(Math.random() * 90); st.combo = combo | 0; if (st.still) once(); },
      attack: function () { st.atk = 1; if (st.still) once(); },
      /* the boss changes phase: a wave of red light */
      surge: function () { if (!st.still) st.surge = 1; },
      /* streamers for about seven seconds (party(false) stops them) */
      party: function (on) { st.party = on === false || st.still ? 0 : 1; },
      defeat: function () { if (st.still) { st.dead = 1; once(); } else if (st.dead < 1) falling = true; },
      stop: stop, frames: function () { return frames; }, sharp: function () { return cap; }, redraw: once, state: st, key: key
    };
    if (st.still) { once(); if ("ResizeObserver" in window) { var ro = new ResizeObserver(function () { if (!canvas.isConnected) { ro.disconnect(); return; } if (size()) paint(performance.now()); }); ro.observe(canvas); } }
    else { LIVE.push(api); raf = requestAnimationFrame(loop); }
    return api;
  }

  window.EVBossArt = { KEYS: KEYS, draw: draw, back: drawBack, front: drawFront, mount: mount, live: function () { return LIVE.length; } };
})();
