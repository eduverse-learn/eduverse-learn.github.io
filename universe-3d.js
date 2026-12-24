/* EduVerse · universe-3d.js: the picture side of "Your Universe" (#universe).
   Fetched only when that page is opened (universe.js does it). It needs nothing from the web: every surface is made
   here, in code. The 3D scene also needs vendor/three-r128.min.js; the planet maker ("forge") does not.

   WHY IT IS BUILT THIS WAY (the first version froze the whole browser while planets were made, and made them again on
   every visit: every surface was worked out by heavy shaders on the graphics card, and the page waited for each strip)
   1. THE FORGE. A planet's surface (colour, relief, clouds), the far sky and each planet's region map are worked out as
      plain numbers in a Web Worker, in small bands. The page only receives finished arrays. Without workers the same
      code runs on the page in slices of a few milliseconds. Finished surfaces are kept in the browser's IndexedDB
      (nothing personal: they depend only on the subject), so a later visit does not make them again.
   2. THE ENGINE HAS ITS OWN THREAD. Where the browser can (OffscreenCanvas), the whole 3D scene runs in a second worker:
      compiling shaders, sending textures and drawing can then never make the page wait. The page sends it the
      student's pointer and receives where the labels go. Where the browser cannot, the same engine runs on the page.
   3. THE ENGINE IS KEPT. The renderer, the scene and every texture stay in memory when the student leaves the page.
      They are PAUSED (no draw loop, no timers, the forge waits where it was). Coming back shows the system at once. Only
      planets that are new are made. Everything is freed when the graphics context is lost, or when universe.js asks.
   4. SMALL STEPS. A texture reaches the graphics card in bands (about half a megabyte a frame), new kinds of objects
      appear one per frame (so shaders compile one at a time), shapes and shader programs are shared by all planets.
   5. LIGHT WHEN STILL. Nothing moving and nobody touching: about 20 pictures a second (15 on Low). Tab hidden or map
      off screen: nothing at all. Automatic quality starts light (Low, 60% size) and steps up only after measured smooth
      frames; it steps down again if frames get slow. A computer without a graphics card stays at the small size.

   HOW A PLANET IS DRAWN
     S  colour (rgb) and, in alpha, water shine (below .5) or night lights (above .5)     from the forge
     M  slope of the ground (r,g), cracks (b: lava on weak regions), growth noise (a)     from the forge
     C  clouds (worlds with weather only)                                                 from the forge
     D  one small picture from universe.js: red = how alive the region is, green = weak, blue = border, alpha = chosen.
        A change of mastery only changes D; the surface is never made again.
   Extras that follow the student's work: moons (one per Strong topic), rings that fill in, auroras (study streak),
   a comet (flashcards due another look), a star flare (a topic became Strong), a probe that lands on a region.

   window.EVUniverse3D = { forge, attach(options), release(all), stats(), surfKey, surfSpec } */
(function () {
  "use strict";
  if (window.EVUniverse3D) return;

  /* ============================================================ THE FORGE
     This one function is the whole planet maker. It is run inside a Web Worker (its text is turned into a Blob), or on
     the page itself in small slices when workers are not available. So it must not use anything from outside itself.
     host = { send(message, transferList), defer(fn), slice: milliseconds of work before giving the thread back } */
  function forgeCode(host) {
    "use strict";
    var PI = Math.PI, TAU = PI * 2, VER = "g3", DBN = "eduverse-universe", KEEP = 14;
    var now = (typeof performance !== "undefined" && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function ss(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

    /* ---- noise: gradient noise on a 256 lattice (the same family the old graphics-card version used) ---- */
    var PERM = new Uint8Array(512), GR = new Float32Array(768), HS = new Float32Array(768);
    (function () {
      var r = rng(0x9e3779b1), t = [], i;
      for (i = 0; i < 256; i++) t.push(i);
      for (i = 255; i > 0; i--) { var j = (r() * (i + 1)) | 0, x = t[i]; t[i] = t[j]; t[j] = x; }
      for (i = 0; i < 512; i++) PERM[i] = t[i & 255];
      for (i = 0; i < 768; i++) { GR[i] = r() * 2 - 1; HS[i] = r(); }
    })();
    function gn(x, y, z) {
      var xf = Math.floor(x), yf = Math.floor(y), zf = Math.floor(z), fx = x - xf, fy = y - yf, fz = z - zf;
      var u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
      var xi = xf & 255, yi = yf & 255, zi = zf & 255, A = PERM[xi] + yi, B = PERM[xi + 1] + yi, AA = PERM[A] + zi, AB = PERM[A + 1] + zi, BA = PERM[B] + zi, BB = PERM[B + 1] + zi;
      var gx = fx - 1, gy = fy - 1, gz = fz - 1, g;
      g = PERM[AA] * 3; var a = GR[g] * fx + GR[g + 1] * fy + GR[g + 2] * fz;
      g = PERM[BA] * 3; var b = GR[g] * gx + GR[g + 1] * fy + GR[g + 2] * fz;
      g = PERM[AB] * 3; var c = GR[g] * fx + GR[g + 1] * gy + GR[g + 2] * fz;
      g = PERM[BB] * 3; var d = GR[g] * gx + GR[g + 1] * gy + GR[g + 2] * fz;
      g = PERM[AA + 1] * 3; var e = GR[g] * fx + GR[g + 1] * fy + GR[g + 2] * gz;
      g = PERM[BA + 1] * 3; var f = GR[g] * gx + GR[g + 1] * fy + GR[g + 2] * gz;
      g = PERM[AB + 1] * 3; var h = GR[g] * fx + GR[g + 1] * gy + GR[g + 2] * gz;
      g = PERM[BB + 1] * 3; var k = GR[g] * gx + GR[g + 1] * gy + GR[g + 2] * gz;
      var x0 = a + (b - a) * u, x1 = c + (d - c) * u, x2 = e + (f - e) * u, x3 = h + (k - h) * u, y0 = x0 + (x1 - x0) * v, y1 = x2 + (x3 - x2) * v;
      return (y0 + (y1 - y0) * w) * 1.6;
    }
    function fbm(x, y, z) { var a = .5, s = 0; for (var i = 0; i < 6; i++) { s += a * gn(x, y, z); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 3.1; a *= .5; } return s; }
    function fbm3(x, y, z) { var a = .5, s = 0; for (var i = 0; i < 3; i++) { s += a * gn(x, y, z); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 3.1; a *= .5; } return s; }
    function rid(x, y, z) { var a = .5, s = 0, w = 1; for (var i = 0; i < 5; i++) { var n = 1 - Math.abs(gn(x, y, z)); n *= n; s += a * n * w; w = n * 1.4; if (w > 1) w = 1; x = x * 2.07 + 4.1; y = y * 2.07 + 2.3; z = z * 2.07 + 7.9; a *= .5; } return s; }
    function rid3(x, y, z) { var a = .5, s = 0, w = 1; for (var i = 0; i < 3; i++) { var n = 1 - Math.abs(gn(x, y, z)); n *= n; s += a * n * w; w = n * 1.4; if (w > 1) w = 1; x = x * 2.07 + 4.1; y = y * 2.07 + 2.3; z = z * 2.07 + 7.9; a *= .5; } return s; }
    function cellK(x, y, z) { return PERM[PERM[PERM[Math.floor(x) & 255] + (Math.floor(y) & 255)] + (Math.floor(z) & 255)] * 3; }

    /* ---- one surface point. The numbers of the job live here while it runs; the answers come back in o* ---- */
    var sx = 0, sy = 0, sz = 0, P0 = 0, P1 = 0, P2 = 0, P3 = 0, Q0 = 0, Q1 = 0, Q2 = 0, Q3 = 0, pal = new Float32Array(18), spots = [];
    var cr = 0, cg = 0, cb = 0, oSpec = 0, oLi = 0, oH = 0;
    function setc(i, k) { i *= 3; cr = pal[i] * k; cg = pal[i + 1] * k; cb = pal[i + 2] * k; }
    function mixp(i, t) { i *= 3; cr += (pal[i] - cr) * t; cg += (pal[i + 1] - cg) * t; cb += (pal[i + 2] - cb) * t; }
    function mulc(k) { cr *= k; cg *= k; cb *= k; }
    function crackN(x, y, z) { var r = rid(x * 4.6 + sx + 120, y * 4.6 + sy + 120, z * 4.6 + sz + 120); return clamp(r * r * 1.9, 0, 1); }
    function growN(x, y, z) { return clamp(fbm3(x * 3.3 + sx + 160, y * 3.3 + sy + 160, z * 3.3 + sz + 160) * 1.25 + .5, 0, 1); }

    /* type 0, land and sea: P = sea level, ice-cap latitude, mountains, dryness · Q = size of continents, cloud, cities */
    function surf0(x, y, z) {
      var q = Q0, px = x * q + sx, py = y * q + sy, pz = z * q + sz;
      var w1 = fbm3(px * 1.1 + 11.3, py * 1.1, pz * 1.1), w2 = fbm3(px * 1.1, py * 1.1 + 23.7, pz * 1.1), w3 = fbm3(px * 1.1, py * 1.1, pz * 1.1 + 37.1);
      px += w1 * .9; py += w2 * .9; pz += w3 * .9;
      var el = fbm(px, py, pz) * 1.15 + gn(px * .42 + 5, py * .42 + 5, pz * .42 + 5) * .3 - P0, land = ss(0, .012, el), lat = Math.abs(y), m = 0;
      var n1 = gn(x * 3.1 + sz, y * 3.1 + sx, z * 3.1 + sy), elp = el > 0 ? el : 0;
      if (el > 0) m = ss(.3, .9, rid(x * q * 2.3 + sx + 50, y * q * 2.3 + sy + 50, z * q * 2.3 + sz + 50)) * ss(0, .2, el) * P2;
      oH = el > 0 ? ss(0, .02, el) * (.04 + el * .25 + m * .55 + fbm3(x * 26 + sx, y * 26 + sy, z * 26 + sz) * .035) : 0;
      var ice = ss(P1, P1 + .07, lat + n1 * .05 + fbm3(x * 9 + sx, y * 9 + sy, z * 9 + sz) * .05), snow = 0, arid = 0, lr = 0, lg = 0, lb = 0;
      if (land > 0) {
        var moist = clamp(fbm(x * 2.4 + sx + 90, y * 2.4 + sy + 90, z * 2.4 + sz + 90) * 1.1 + .5, 0, 1), temp = 1 - lat * 1.05 - elp * .35 - m * .45 + n1 * .1;
        arid = clamp(P3 + (1 - moist) * 1.15 - .5 + (1 - ss(0, .22, Math.abs(lat - .3))) * .3, 0, 1);
        var t = ss(.3, .8, moist); cr = pal[6] * (1.3 + (.5 - 1.3) * t); cg = pal[7] * (1.3 + (.72 - 1.3) * t); cb = pal[8] * (1.3 + (.5 - 1.3) * t);
        mixp(3, ss(.4, .8, arid)); mixp(4, ss(.2, .7, m + elp * .35));
        mulc(.84 + .32 * (fbm3(x * 20 + sx, y * 20 + sy, z * 20 + sz) + .5 * gn(x * 55 + sx, y * 55 + sy, z * 55 + sz)));
        t = ss(0, .022, el); cr = pal[9] * 1.15 + (cr - pal[9] * 1.15) * t; cg = pal[10] * 1.15 + (cg - pal[10] * 1.15) * t; cb = pal[11] * 1.15 + (cb - pal[11] * 1.15) * t;
        snow = ss(.17, .03, temp); mixp(5, snow); lr = cr; lg = cg; lb = cb;
      }
      if (land < 1) {
        setc(0, 1); mixp(1, ss(-.55, -.02, el)); var t2 = ss(-.07, 0, el) * .6;
        cr += (pal[3] * 1.4 + .02 - cr) * t2; cg += (pal[4] * 1.4 + .07 - cg) * t2; cb += (pal[5] * 1.4 + .06 - cb) * t2;
        mulc(.9 + .2 * fbm3(x * 7 + sx, y * 7 + sy, z * 7 + sz));
        cr += (lr - cr) * land; cg += (lg - cg) * land; cb += (lb - cb) * land;
      }
      var ik = .93 + .07 * n1; cr += (pal[15] * ik - cr) * ice; cg += (pal[16] * ik - cg) * ice; cb += (pal[17] * ik - cb) * ice;
      oSpec = (1 - land) * (1 - ice) + ice * .2; oLi = 0;
      if (land > 0 && Q2 > 0) {
        var pop = clamp(fbm3(x * 4.2 + sx + 70, y * 4.2 + sy + 70, z * 4.2 + sz + 70) * 1.6 + .45 + ss(.08, 0, el) * .5, 0, 1) * land * (1 - snow) * (1 - ice) * (1 - ss(.2, .6, m)) * (1 - .7 * ss(.5, .9, arid));
        if (pop > .004) { var web = rid3(x * 30 + sx, y * 30 + sy, z * 30 + sz); web *= web; web *= web; var dots = HS[cellK(x * 230 + sx, y * 230 + sy, z * 230 + sz)] >= .84 ? 1 : 0; oLi = clamp(pop * (web * .9 + dots * .85 + ss(.15, .5, gn(x * 64 + sx, y * 64 + sy, z * 64 + sz))) * Q2, 0, 1); }
      }
    }
    function cloud0(x, y, z) {
      var px = x * 2.5 + sx + 200, py = y * 3.75 + sy + 200, pz = z * 2.5 + sz + 200, lat = Math.abs(y);
      var w1 = fbm3(px + 1, py, pz), w2 = fbm3(px, py + 7, pz), w3 = fbm3(px, py, pz + 13), c = fbm(px * 1.1 + w1 * 1.9, py * 1.1 + w2 * 1.9, pz * 1.1 + w3 * 1.9);
      var cover = .05 + .17 * ss(.25, .6, lat) * (1 - ss(.78, .96, lat)) + .09 * (1 - ss(0, .14, lat)), v = ss(.04 - cover, .44 - cover, c);
      if (v <= 0) return 0; return clamp(v * (.62 + .7 * clamp(fbm3(px * 5.3, py * 5.3, pz * 5.3) + .5, 0, 1)) * Q1, 0, 1);
    }

    /* type 1, gas bands: P = number of bands, turbulence, storm latitude, storm size · Q = storm longitude, storm on, dark poles, streaks */
    function bandV(x, y, z) { return Math.asin(clamp(y, -1, 1)) / (PI * .5) + fbm(x * 2.2 + sx, y * 7.7 + sy, z * 2.2 + sz) * P1 * .085 + fbm3(x * 5 + sy, y * 30 + sz, z * 5 + sx) * P1 * .022; }
    function gasCol(x, y, z, vv) {
      var v = Math.asin(clamp(y, -1, 1)) / (PI * .5), b = vv * P0, k1 = gn(b * .9, 1.7, sx), k2 = gn(b * 2.1 + 4, 7.3, sy), k3 = gn(b * 4.7 + 9, 3.1, sz);
      setc(0, 1); mixp(1, ss(-.32, .32, k1)); mixp(2, ss(.05, .5, k2) * .75); mixp(3, ss(.15, .55, k3) * .6);
      mulc(1 + fbm(x * 5.1 + sx, vv * 40.8 + sy, z * 5.1 + sz) * Q3);
      var edge = 1 - ss(0, .3, Math.abs(k1)); if (edge > .01) mixp(2, clamp(fbm(x * 13 + vv * 9, y * 13 + vv * 9, z * 13 + vv * 9) * edge * 1.4, 0, 1) * .4);
      mixp(5, ss(.6, .98, Math.abs(v)) * Q2);
    }
    function surf1(x, y, z) {
      var st = spots[0], qx = (x * st.ex + y * st.ey + z * st.ez) / 1.75 / P3, qy = (x * st.nx + y * st.ny + z * st.nz) / P3, r = Math.sqrt(qx * qx + qy * qy) + ((x * st.cx + y * st.cy + z * st.cz) <= 0 ? 9 : 0), vv = bandV(x, y, z);
      if (Q1 > .5 && r < 2.6) {
        var a = 2.4 * Math.exp(-r * r * .8), c = Math.cos(a), s = Math.sin(a), kd = (st.cx * x + st.cy * y + st.cz * z) * (1 - c);
        var dx = x * c + (st.cy * z - st.cz * y) * s + st.cx * kd, dy = y * c + (st.cz * x - st.cx * z) * s + st.cy * kd, dz = z * c + (st.cx * y - st.cy * x) * s + st.cz * kd;
        gasCol(dx, dy, dz, bandV(dx, dy, dz)); var sp = fbm3(qx * 3.5 + sx, qy * 3.5 + sy, r * 2 + sz), t = ss(1.05, .25, r) * .9, k = .85 + .3 * sp;
        cr += (pal[12] * k - cr) * t; cg += (pal[13] * k - cg) * t; cb += (pal[14] * k - cb) * t; mulc(1 - .22 * ss(.8, 1.05, r) * ss(1.4, 1.05, r));
      } else gasCol(x, y, z, vv);
      for (var i = 1; i < 4; i++) {
        var o = spots[i]; if (x * o.cx + y * o.cy + z * o.cz <= 0) continue; var ax = (x * o.ex + y * o.ey + z * o.ez) / 1.6, ay = x * o.nx + y * o.ny + z * o.nz, r2 = Math.sqrt(ax * ax + ay * ay) / o.size;
        if (r2 < 1) { var t3 = ss(1, .4, r2) * .7; cr += (pal[6] * 1.08 - cr) * t3; cg += (pal[7] * 1.08 - cg) * t3; cb += (pal[8] * 1.08 - cb) * t3; }
      }
      oSpec = 0; oH = 0;
      var cities = (HS[cellK(x * 150 + sx, y * 150 + sy, z * 150 + sz)] >= .9 ? 1 : 0) * ss(-.1, .3, gn(vv * P0 * 2.1 + 4, 7.3, sy)), storm = ss(.35, .7, gn(x * 22 + sx, y * 22 + sy, z * 22 + sz));
      if (storm > 0) storm *= ss(.2, .6, fbm3(x * 3 + sx, vv * 9 + sy, z * 3 + sz));
      oLi = clamp(cities * .9 + storm * .55, 0, 1);
      var ck = rid(x * 2.6 + sx + 120, vv * 15 + sy + 120, z * 2.6 + sz + 120); return clamp(ck * ck * 1.9, 0, 1);
    }
    function spotAt(la, lo, size) { var cx = -Math.cos(lo) * Math.cos(la), cy = Math.sin(la), cz = Math.sin(lo) * Math.cos(la), ex = cz, ez = -cx, l = Math.sqrt(ex * ex + ez * ez) || 1; ex /= l; ez /= l; return { cx: cx, cy: cy, cz: cz, ex: ex, ey: 0, ez: ez, nx: cy * ez, ny: cz * ex - cx * ez, nz: -cy * ex, size: size }; }

    /* type 2, ice: P = cracks, broken ground, frost-cap latitude · Q0 = size of the crack pattern */
    function lines2(x, y, z) {
      var px = x * Q0 + sx, py = y * Q0 + sy, pz = z * Q0 + sz, w1 = fbm3(px * .7 + 3, py * .7, pz * .7), w2 = fbm3(px * .7, py * .7 + 13, pz * .7), w3 = fbm3(px * .7, py * .7, pz * .7 + 29);
      px += w1 * 1.3; py += w2 * 1.3; pz += w3 * 1.3;
      var a = 1 - ss(0, .03, Math.abs(gn(px, py, pz))), b = 1 - ss(0, .024, Math.abs(gn(px * 2.3 + 7, py * 2.3 + 7, pz * 2.3 + 7))), c = 1 - ss(0, .03, Math.abs(gn(px * 5.1 + 17, py * 5.1 + 17, pz * 5.1 + 17)));
      var reg = ss(-.12, .3, fbm3(x * 1.3 + sx + 33, y * 1.3 + sy + 33, z * 1.3 + sz + 33)), reg2 = ss(0, .3, fbm3(x * 2.1 + sx + 77, y * 2.1 + sy + 77, z * 2.1 + sz + 77));
      return clamp((a + b * .6 * reg2 + c * .25 * reg2) * (.25 + .75 * reg) * P0, 0, 1);
    }
    function surf2(x, y, z) {
      var l = lines2(x, y, z), n = fbm(x * 2.5 + sx, y * 2.5 + sy, z * 2.5 + sz), f5 = fbm(x * 5 + sx, y * 5 + sy, z * 5 + sz), ch = ss(.1, .45, fbm(x * 5 + sx + 40, y * 5 + sy + 40, z * 5 + sz + 40)) * P1;
      oH = -l * .14 + f5 * .06 * P1 + fbm3(x * 22 + sx, y * 22 + sy, z * 22 + sz) * .025;
      setc(0, 1); mixp(1, ss(-.25, .35, n)); mixp(3, ch * .5); mulc(.92 + .16 * fbm3(x * 24 + sx, y * 24 + sy, z * 24 + sz)); mixp(2, l * .85); mixp(5, ss(P2, P2 + .18, Math.abs(y) + n * .1)); oSpec = 0;
      var pop = clamp(fbm3(x * 3.6 + sx + 70, y * 3.6 + sy + 70, z * 3.6 + sz + 70) * 1.6 + .5, 0, 1), dots = HS[cellK(x * 220 + sx, y * 220 + sy, z * 220 + sz)] >= .86 ? 1 : 0;
      oLi = clamp(l * pop * 1.1 + dots * pop * pop * .8 * ss(0, .4, l + pop - .6), 0, 1);
    }

    /* type 3, craters: P = craters, dark plains, rust, roughness */
    function crat(px, py, pz, sd) {
      var ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz), fx = px - ix, fy = py - iy, fz = pz - iz, h = 0;
      for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var c = -1; c <= 1; c++) {
        var k = PERM[PERM[PERM[(ix + a + sd) & 255] + ((iy + b) & 255)] + ((iz + c) & 255)] * 3; if (HS[k + 2] < .42) continue;
        var rx = HS[k], rad = .15 + .3 * rx * rx, dx = a + rx * .7 + .15 - fx, dy = b + HS[k + 1] * .7 + .15 - fy, dz = c + HS[k + 2] * .7 + .15 - fz, t = Math.sqrt(dx * dx + dy * dy + dz * dz) / rad;
        if (t < 1.7) { var e = (t - 1) * 4.5; h += rad * ((t < 1 ? (t * t - 1) * .55 : 0) + Math.exp(-e * e) * .34); }
      }
      return h;
    }
    function surf3(x, y, z) {
      var c3 = crat(x * 3.3 + sx, y * 3.3 + sy, z * 3.3 + sz, 1) + crat(x * 7.7 + sx, y * 7.7 + sy, z * 7.7 + sz, 7) * .62 + crat(x * 18 + sx, y * 18 + sy, z * 18 + sz, 13) * .38;
      oH = fbm(x * 3 + sx, y * 3 + sy, z * 3 + sz) * .22 * P3 + c3 * P0 * 1.25 + fbm3(x * 34 + sx, y * 34 + sy, z * 34 + sz) * .02;
      var n = fbm(x * 1.6 + sx, y * 1.6 + sy, z * 1.6 + sz), c = c3 * P0, maria = ss(-.02, .22, n) * P1;
      setc(1, 1); mixp(0, maria); mixp(2, ss(.05, .45, fbm(x * 3.7 + sx + 21, y * 3.7 + sy + 21, z * 3.7 + sz + 21)) * P2);
      mulc(.86 + .3 * fbm3(x * 16 + sx, y * 16 + sy, z * 16 + sz)); mulc(1 + clamp(c * 2.2, -.38, .3)); mixp(3, ss(.05, .13, c) * .45); oSpec = 0;
      var pop = clamp(fbm3(x * 4 + sx + 70, y * 4 + sy + 70, z * 4 + sz + 70) * 1.7 + .35, 0, 1) * (.35 + .65 * maria), dots = HS[cellK(x * 210 + sx, y * 210 + sy, z * 210 + sz)] >= .83 ? 1 : 0, web = rid3(x * 26 + sx, y * 26 + sy, z * 26 + sz); web *= web; web *= web;
      oLi = clamp(pop * (dots * .9 + ss(.25, .55, gn(x * 58 + sx, y * 58 + sy, z * 58 + sz)) * .8 + web * .7), 0, 1);
    }

    /* type 4, desert: P = dune size, canyons, frost-cap latitude, dark rock */
    function surf4(x, y, z) {
      var px = x * P0 + sx, py = y * P0 + sy, pz = z * P0 + sz, w = fbm3(px * .25, py * .25, pz * .25) * 2.5; px += w; py += w; pz += w;
      var du = 1 - Math.abs(Math.sin(px + py * 2.3 + fbm3(px * .5, py * .5, pz * .5) * 4)); du *= du;
      var cx = x * 2.1 + sx + 80, cy = y * 2.1 + sy + 80, cz = z * 2.1 + sz + 80, v1 = fbm3(cx + 1, cy, cz), v2 = fbm3(cx, cy + 9, cz), v3 = fbm3(cx, cy, cz + 17); cx += v1 * .9; cy += v2 * .9; cz += v3 * .9;
      var a = 1 - ss(0, .04, Math.abs(gn(cx, cy, cz))), b = 1 - ss(0, .026, Math.abs(gn(cx * 2.6 + 5, cy * 2.6 + 5, cz * 2.6 + 5))), reg = ss(-.15, .25, fbm3(x * 1.4 + sx + 44, y * 1.4 + sy + 44, z * 1.4 + sz + 44)), ca = clamp(a + b * .5 * reg, 0, 1) * (.35 + .65 * reg) * P1;
      var base = fbm(x * 2.4 + sx, y * 2.4 + sy, z * 2.4 + sz);
      oH = base * .3 + ss(.05, .2, base) * .12 + rid(x * 5 + sx, y * 5 + sy, z * 5 + sz) * .16 * ss(-.1, .3, base) + du * .022 - ca * .24 + fbm3(x * 30 + sx, y * 30 + sy, z * 30 + sz) * .02;
      var n = fbm(x * 2 + sx, y * 2 + sy, z * 2 + sz), n2 = fbm(x * 4.3 + sx + 30, y * 4.3 + sy + 30, z * 4.3 + sz + 30);
      setc(1, 1); mixp(2, ss(-.3, .3, n)); mixp(3, ss(.05, .45, n2) * .75); mixp(0, ss(.2, .5, fbm(x * 1.5 + sx + 60, y * 1.5 + sy + 60, z * 1.5 + sz + 60)) * P3);
      mulc(.88 + .24 * fbm3(x * 22 + sx, y * 22 + sy, z * 22 + sz)); mulc(.93 + .14 * du); mixp(4, ca * .7); mixp(5, ss(P2, P2 + .07, Math.abs(y) + n * .06)); oSpec = 0;
      var pop = clamp(fbm3(x * 3.8 + sx + 70, y * 3.8 + sy + 70, z * 3.8 + sz + 70) * 1.6 + .4, 0, 1), dots = HS[cellK(x * 220 + sx, y * 220 + sy, z * 220 + sz)] >= .85 ? 1 : 0;
      oLi = clamp(ca * pop * 1.2 + pop * pop * (dots * .8 + ss(.2, .5, gn(x * 60 + sx, y * 60 + sy, z * 60 + sz)) * .7), 0, 1);
    }

    /* the far sky: the soft band of a galaxy with dust lanes, faint colour, and one bright nebula far away */
    function sky(x, y, z) {
      var n = fbm(x * 3.2 + sx, y * 3.2 + sy, z * 3.2 + sz) * .5 + .5, n2 = fbm(x * 8 + sx + 4, y * 8 + sy + 4, z * 8 + sz + 4) * .5 + .5, wob = fbm3(x * 1.7 + sx, y * 1.7 + sy, z * 1.7 + sz) * .12, b = y + wob;
      var band = Math.exp(-(b / .2) * (b / .2)), wide = Math.exp(-(b / .5) * (b / .5)), dust = ss(.3, .75, rid(x * 3.6 + sx + 9, y * 3.6 + sy + 9, z * 3.6 + sz + 9)) * Math.exp(-(b / .13) * (b / .13));
      var ca = Math.acos(clamp((x * .9 + z * .45) / 1.00623, -1, 1)) / .75, core = Math.exp(-ca * ca), lum = (band * (.3 + .9 * n) * (.4 + .7 * n2) + wide * .1 * n) * (.35 + core * 1.5) * (1 - dust * .82), k = core * .9;
      cr = (.34 + (1 - .34) * k) * lum * .8; cg = (.44 + (.82 - .44) * k) * lum * .8; cb = (.8 + (.58 - .8) * k) * lum * .8;
      var nb = ss(.2, .7, fbm(x * 1.5 + sx + 30, y * 1.5 + sy + 30, z * 1.5 + sz + 30)), nc = ss(.25, .75, fbm(x * 1.9 + sx + 55, y * 1.9 + sy + 55, z * 1.9 + sz + 55));
      cr += .5 * nb * n2 * .07 + .04 * nc * n * .08; cg += .1 * nb * n2 * .07 + .26 * nc * n * .08; cb += .36 * nb * n2 * .07 + .36 * nc * n * .08;
      /* the nebula: a glowing cloud with dark filaments, away from the galaxy's band */
      var na = Math.acos(clamp(x * -.48 + y * .62 + z * -.62, -1, 1)), g = Math.exp(-(na / .34) * (na / .34));
      if (g > .004) {
        var f1 = rid(x * 2.7 + sx + 70, y * 2.7 + sy + 70, z * 2.7 + sz + 70), f2 = fbm(x * 5 + sx + 81, y * 5 + sy + 81, z * 5 + sz + 81) * .5 + .5, body = g * ss(.22, .8, f1 * .8 + f2 * .45) * (1 - .6 * ss(.55, .8, fbm(x * 9 + sx + 13, y * 9 + sy + 13, z * 9 + sz + 13) * .5 + .5));
        var hot = ss(.5, 1, g * f1 * 1.5);
        cr += body * (.34 + .3 * hot); cg += body * (.09 + .2 * hot); cb += body * (.3 + .1 * hot) + g * f2 * .035; cg += g * (1 - f1) * .03;
      }
      cr += .010; cg += .012; cb += .022;
    }

    /* ---- jobs ---- */
    function newSurf(sp) {
      var w = sp.w, h = w >> 1, j = { w: w, h: h, row: 0, phase: 0, S: new Uint8Array(w * h * 4), M: new Uint8Array(w * h * 4), C: sp.type === 0 && sp.clouds > 0 ? new Uint8Array(w * h) : null, Hf: new Float32Array(w * h), sp: sp };
      return j;
    }
    var loaded = null;
    function load(sp) {
      if (loaded === sp) return; loaded = sp;
      sx = sp.sv[0]; sy = sp.sv[1]; sz = sp.sv[2]; var P = sp.P || [0, 0, 0, 0], Q = sp.Q || [0, 0, 0, 0]; P0 = P[0]; P1 = P[1]; P2 = P[2]; P3 = P[3]; Q0 = Q[0]; Q1 = Q[1]; Q2 = Q[2]; Q3 = Q[3];
      for (var i = 0; i < 6; i++) { var c = (sp.pal || [])[i] || [0, 0, 0]; pal[i * 3] = c[0]; pal[i * 3 + 1] = c[1]; pal[i * 3 + 2] = c[2]; }
      if (sp.type === 1) { var r = rng((Math.round(sx * 977) ^ Math.round(sy * 131)) >>> 0); spots = [spotAt(P2 * PI * .5, Q0, 1)]; for (var k = 0; k < 3; k++) { var a = r(), b = r(), c2 = r(); spots.push(spotAt((a - .5) * 1.5, b * 6.283, .03 + .03 * c2)); } }
    }
    function dith(v, i) { v = v * 255 + (((i * 2654435761) >>> 24) / 255 - .5) * .9; return v < 0 ? 0 : v > 255 ? 255 : v; }
    function surfRow(j) {
      var sp = j.sp, w = j.w, h = j.h, y0 = j.row, S = j.S, M = j.M, C = j.C, Hf = j.Hf, t = sp.type, i, o;
      if (j.phase === 0) {
        load(sp); var th = (1 - (y0 + .5) / h) * PI, st = Math.sin(th), y = Math.cos(th);
        for (i = 0; i < w; i++) {
          var ph = (i + .5) / w * TAU, x = -Math.cos(ph) * st, z = Math.sin(ph) * st, ck;
          if (t === 0) surf0(x, y, z); else if (t === 1) ck = surf1(x, y, z); else if (t === 2) surf2(x, y, z); else if (t === 3) surf3(x, y, z); else surf4(x, y, z);
          if (t !== 1) ck = crackN(x, y, z);
          o = y0 * w + i; Hf[o] = oH; o *= 4;
          S[o] = dith(clamp(cr, 0, 1), o); S[o + 1] = dith(clamp(cg, 0, 1), o + 1); S[o + 2] = dith(clamp(cb, 0, 1), o + 2); S[o + 3] = clamp(.5 + (oLi - oSpec) * .5, 0, 1) * 255;
          M[o + 2] = ck * 255; M[o + 3] = growN(x, y, z) * 255;
          if (C) C[y0 * w + i] = cloud0(x, y, z) * 255;
        }
        if (++j.row >= h) { j.row = 0; j.phase = 1; }
        return false;
      }
      if (j.phase === 1) {              /* slopes from the heights next door (east and north), the same on every size of picture */
        for (var n = 0; n < 16 && j.row < h; n++, j.row++) {
          var r0 = j.row, sn = Math.sin((1 - (r0 + .5) / h) * PI), kx = Math.max(1, Math.min(w >> 3, Math.round(.5 / Math.max(sn, 1e-3)))), up = Math.min(h - 1, r0 + 1), dn = Math.max(0, r0 - 1);
          var ex = .11 / (2 * kx * TAU * Math.max(sn, 1e-3) / w), ey = .11 / ((up - dn) * PI / h);
          for (i = 0; i < w; i++) { o = (r0 * w + i) * 4; M[o] = clamp((Hf[r0 * w + (i + kx) % w] - Hf[r0 * w + (i - kx + w) % w]) * ex + .5, 0, 1) * 255; M[o + 1] = clamp((Hf[up * w + i] - Hf[dn * w + i]) * ey + .5, 0, 1) * 255; }
        }
        if (j.row >= h) j.phase = 2; return false;
      }
      /* a small copy for the flat pictures on the page: colour, and the growth noise in alpha */
      var aw = 256, ah = 128, f = w / aw, A = new Uint8Array(aw * ah * 4);
      for (var ay = 0; ay < ah; ay++) for (var ax = 0; ax < aw; ax++) { var so = (Math.min(h - 1, Math.floor((ay + .5) * f)) * w + Math.min(w - 1, Math.floor((ax + .5) * f))) * 4, ao = (ay * aw + ax) * 4; A[ao] = S[so]; A[ao + 1] = S[so + 1]; A[ao + 2] = S[so + 2]; A[ao + 3] = M[so + 3]; }
      j.out = sp.flat ? { alb: A } : { S: S, M: M, C: C, alb: A, w: w, h: h }; j.Hf = null; return true;
    }
    function skyRow(j) {
      var sp = j.sp, w = sp.w, h = w >> 1, D = j.S || (j.S = new Uint8Array(w * h * 4)), y0 = j.row, th = (1 - (y0 + .5) / h) * PI, st = Math.sin(th), y = Math.cos(th); load(sp);
      for (var i = 0; i < w; i++) { var ph = (i + .5) / w * TAU; sky(-Math.cos(ph) * st, y, Math.sin(ph) * st); var o = (y0 * w + i) * 4; D[o] = dith(clamp(cr, 0, 1), o); D[o + 1] = dith(clamp(cg, 0, 1), o + 1); D[o + 2] = dith(clamp(cb, 0, 1), o + 2); D[o + 3] = 255; }
      if (++j.row >= h) { j.out = { S: D, w: w, h: h }; return true; } return false;
    }
    /* The regions of a planet, one for each topic. The sphere is split around N well-spread points; the borders are bent
       with noise so they look like coastlines. ids = which topic owns a point, edge = how near a border is. */
    function regRow(j) {
      var sp = j.sp, W = sp.w, H = W >> 1, N = sp.n, i, k;
      if (!j.ids) {
        var r = rng((sp.seed ^ 0x9e3779b9) >>> 0), ax = r() * TAU, ay = Math.acos(2 * r() - 1), az = r() * TAU, ca = Math.cos(ax), sa = Math.sin(ax), cb2 = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az), mx = 1, ga = PI * (3 - Math.sqrt(5));
        j.ids = new Uint8Array(W * H); j.edge = new Uint8Array(W * H); j.px = new Float32Array(N); j.py = new Float32Array(N); j.pz = new Float32Array(N); j.wt = new Float32Array(N); j.acc = new Float64Array(N * 4);
        for (i = 0; i < N; i++) if ((sp.sizes[i] || 1) > mx) mx = sp.sizes[i];
        for (i = 0; i < N; i++) {
          var y = 1 - (2 * (i + .5)) / N, rad = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i + (r() - .5) * .5, x = Math.cos(th) * rad, z = Math.sin(th) * rad; y += (r() - .5) * .5 / Math.sqrt(N);
          var x1 = x * ca - y * sa, y1 = x * sa + y * ca; x = x1; y = y1; var y2 = y * cb2 - z * sb, z2 = y * sb + z * cb2; y = y2; z = z2; var x3 = x * cc + z * sc, z3 = -x * sc + z * cc; x = x3; z = z3;
          var l = Math.sqrt(x * x + y * y + z * z) || 1; j.px[i] = x / l; j.py[i] = y / l; j.pz[i] = z / l; j.wt[i] = 1 / (.82 + .36 * Math.sqrt((sp.sizes[i] || 1) / mx));
        }
        j.o = [r() * 40, r() * 40, r() * 40];
      }
      var row = j.row, theta = (1 - (row + .5) / H) * PI, st = Math.sin(theta), ct = Math.cos(theta), ox = j.o[0], oy = j.o[1], oz = j.o[2], sxs = j.px, sys = j.py, szs = j.pz, wt = j.wt, acc = j.acc;
      for (i = 0; i < W; i++) {
        var ph = (i + .5) / W * TAU, qx = -Math.cos(ph) * st, qy = ct, qz = Math.sin(ph) * st;
        var wx = qx + gn(qx * 1.9 + ox, qy * 1.9 + oy, qz * 1.9 + oz) * .24 + gn(qx * 5.3 + oy, qy * 5.3 + oz, qz * 5.3 + ox) * .085;
        var wy = qy + gn(qx * 1.9 + oy + 31, qy * 1.9 + oz + 31, qz * 1.9 + ox + 31) * .24 + gn(qx * 5.3 + oz + 17, qy * 5.3 + ox + 17, qz * 5.3 + oy + 17) * .085;
        var wz = qz + gn(qx * 1.9 + oz + 59, qy * 1.9 + ox + 59, qz * 1.9 + oy + 59) * .24 + gn(qx * 5.3 + ox + 43, qy * 5.3 + oy + 43, qz * 5.3 + oz + 43) * .085;
        var wl = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz); wx *= wl; wy *= wl; wz *= wl;
        var d1 = 9, d2 = 9, b1 = 0;
        for (k = 0; k < N; k++) { var d = (1 - (wx * sxs[k] + wy * sys[k] + wz * szs[k])) * wt[k]; if (d < d1) { d2 = d1; d1 = d; b1 = k; } else if (d < d2) d2 = d; }
        var o = row * W + i; j.ids[o] = b1; j.edge[o] = N > 1 ? Math.round(255 * (1 - clamp((Math.sqrt(d2) - Math.sqrt(d1)) / .035, 0, 1))) : 0;
        acc[b1 * 4] += qx * st; acc[b1 * 4 + 1] += qy * st; acc[b1 * 4 + 2] += qz * st; acc[b1 * 4 + 3] += st;
      }
      if (++j.row < H) return false;
      var cen = new Float32Array(N * 3), share = new Float32Array(N), tot = 0; for (k = 0; k < N; k++) tot += acc[k * 4 + 3];
      for (k = 0; k < N; k++) { var cl = Math.sqrt(acc[k * 4] * acc[k * 4] + acc[k * 4 + 1] * acc[k * 4 + 1] + acc[k * 4 + 2] * acc[k * 4 + 2]); if (cl > 1e-6) { cen[k * 3] = acc[k * 4] / cl; cen[k * 3 + 1] = acc[k * 4 + 1] / cl; cen[k * 3 + 2] = acc[k * 4 + 2] / cl; } else { cen[k * 3] = sxs[k]; cen[k * 3 + 1] = sys[k]; cen[k * 3 + 2] = szs[k]; } share[k] = tot ? acc[k * 4 + 3] / tot : 0; }
      j.out = { ids: j.ids, edge: j.edge, cen: cen, share: share, w: W, h: H, n: N }; return true;
    }
    /* a small grain picture that repeats without a seam (fine detail close to a planet, and the star's rays) */
    function grainRow(j) {
      var n = j.sp.w, a = new Float32Array(n * n), b = new Float32Array(n * n), c = new Float32Array(n * n), r = rng(777), i, x, y;
      for (i = 0; i < n * n; i++) a[i] = r();
      function blur(src, dst, rad) { for (y = 0; y < n; y++) for (x = 0; x < n; x++) { var s = 0, cnt = 0; for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) { s += src[((y + dy + n) % n) * n + ((x + dx + n) % n)]; cnt++; } dst[y * n + x] = s / cnt; } }
      blur(a, b, 1); blur(b, c, 3); var d = new Uint8Array(n * n), mn = 9, mx = -9, v;
      for (i = 0; i < n * n; i++) { v = b[i] * .6 + c[i] * 1.4; if (v < mn) mn = v; if (v > mx) mx = v; a[i] = v; }
      for (i = 0; i < n * n; i++) d[i] = (a[i] - mn) / (mx - mn) * 255;
      j.out = { S: d, w: n, h: n }; return true;
    }
    var STEP = { surf: surfRow, sky: skyRow, reg: regRow, grain: grainRow };

    /* ---- the keeper: finished surfaces stay in IndexedDB (two stores: the arrays, and when each was last used) ---- */
    var dbP = null;
    function db() {
      if (dbP) return dbP;
      dbP = new Promise(function (ok) {
        try {
          if (typeof indexedDB === "undefined" || !indexedDB) { ok(null); return; }
          var rq = indexedDB.open(DBN, 1);
          rq.onupgradeneeded = function () { try { rq.result.createObjectStore("tex"); rq.result.createObjectStore("seen"); } catch (e) { } };
          rq.onsuccess = function () { var d = rq.result; d.onversionchange = function () { try { d.close(); } catch (e) { } dbP = null; }; ok(d); };
          rq.onerror = function (e) { try { e.preventDefault(); } catch (x) { } ok(null); }; rq.onblocked = function () { ok(null); };
        } catch (e) { ok(null); }
      });
      return dbP;
    }
    function cacheGet(key) {
      return db().then(function (d) {
        if (!d) return null;
        return new Promise(function (ok) {
          try {
            var tx = d.transaction(["tex", "seen"], "readwrite"), rq = tx.objectStore("tex").get(key), val = null;
            rq.onsuccess = function () { val = rq.result || null; if (val) try { tx.objectStore("seen").put(Date.now(), key); } catch (e) { } };
            tx.oncomplete = function () { ok(val); }; tx.onerror = tx.onabort = function (e) { try { e.preventDefault(); } catch (x) { } ok(val); };
          } catch (e) { ok(null); }
        });
      });
    }
    function cachePut(key, val) {
      return db().then(function (d) {
        if (!d) return;
        return new Promise(function (ok) {
          try {
            var tx = d.transaction(["tex", "seen"], "readwrite"), seen = tx.objectStore("seen"), tex = tx.objectStore("tex");
            tex.put(val, key); seen.put(Date.now(), key); ok();             /* put() has taken its copy, so the arrays can be handed on at once */
            var all = []; seen.openCursor().onsuccess = function (e) {
              var c = e.target.result; if (c) { all.push([c.key, c.value]); c.continue(); return; }
              all.sort(function (a, b) { return b[1] - a[1]; });
              all.forEach(function (a, i) { if (i >= KEEP || String(a[0]).indexOf(VER + "|") !== 0) { tex.delete(a[0]); seen.delete(a[0]); } });
            };
            tx.oncomplete = function () { ok(); }; tx.onerror = tx.onabort = function (e) { try { e.preventDefault(); } catch (x) { } ok(); };
          } catch (e) { ok(); }
        });
      });
    }

    /* ---- the queue: always the most urgent job, a little at a time, so "stop" and "wait" are obeyed between bands ---- */
    var jobs = [], paused = false, armed = false, direct = null;       /* direct = a port straight to the engine's worker (big arrays then never pass through the page) */
    function bufs(out) { var t = []; for (var k in out) if (out[k] && out[k].buffer) t.push(out[k].buffer); return t; }
    function finish(j, out, cached) {
      var i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); if (j.dead) return;
      var send = function () {
        if (j.rid && direct && out.S) {                        /* the surface goes straight to the engine; the page only hears that it is done (and gets the small flat picture) */
          var big = { S: out.S, M: out.M, C: out.C, w: out.w, h: out.h };
          try { direct.postMessage({ t: "forged", id: j.rid, ok: true, out: big }, bufs(big)); out = { alb: out.alb, direct: true }; } catch (e) { }
        }
        host.send({ op: "done", id: j.id, kind: j.kind, out: out, cached: !!cached, ms: Math.round(j.ms) }, bufs(out));
      };
      if (j.key && !cached) cachePut(VER + "|" + j.key, out).then(send, send); else send();   /* put() copies the arrays, so they can still be handed over afterwards */
    }
    function next() { var b = null; for (var i = 0; i < jobs.length; i++) { var j = jobs[i]; if (!j.look && (!b || j.pri < b.pri)) b = j; } return b; }
    function arm() { if (armed || paused) return; armed = true; host.defer(tick); }
    function tick() {
      armed = false; if (paused) return; var j = next(); if (!j) return;
      var t0 = now(), done = false;
      try { do { done = STEP[j.kind](j.st); } while (!done && now() - t0 < host.slice); } catch (e) { var i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); host.send({ op: "fail", id: j.id, err: String(e && e.message || e) }, []); arm(); return; }
      j.ms += now() - t0; if (done) finish(j, j.st.out, false);
      if (jobs.length) arm();
    }
    function recv(m) {
      var i;
      if (m.op === "job") {
        var j = { id: m.id, kind: m.kind, pri: m.pri || 0, key: m.key || "", rid: m.rid || 0, ms: 0, look: false, dead: false, st: m.kind === "surf" ? newSurf(m.spec) : { sp: m.spec, row: 0 } };
        if (!STEP[j.kind]) { host.send({ op: "fail", id: j.id, err: "kind" }, []); return; }
        jobs.push(j);
        if (j.key) { j.look = true; cacheGet(VER + "|" + j.key).then(function (hit) { j.look = false; if (hit && !j.dead) finish(j, hit, true); else arm(); }, function () { j.look = false; arm(); }); } else arm();
      } else if (m.op === "cancel") { for (i = 0; i < jobs.length; i++) if (jobs[i].id === m.id) { jobs[i].dead = true; if (!jobs[i].look) jobs.splice(i, 1); break; } }
      else if (m.op === "pri") { for (i = 0; i < jobs.length; i++) if (jobs[i].id === m.id) jobs[i].pri = m.pri; }
      else if (m.op === "port") direct = m.port || null;
      else if (m.op === "pause") paused = true;
      else if (m.op === "resume") { paused = false; arm(); }
      else if (m.op === "forget") { db().then(function (d) { if (!d) return; try { var tx = d.transaction(["tex", "seen"], "readwrite"); tx.objectStore("tex").clear(); tx.objectStore("seen").clear(); } catch (e) { } }); }
    }
    return { recv: recv };
  }

  /* ---- the page's side of the forge ---- */
  var FORGE = (function () {
    var w = null, local = null, mode = "", seq = 0, live = {}, paused = false;
    var st = { made: 0, restored: 0, detail: 0, regions: 0, other: 0, failed: 0, ms: 0, last: 0 };
    function onMsg(m) {
      var j = live[m.id]; if (!j) return; delete live[m.id];
      if (m.op !== "done") { st.failed++; j.no(new Error(m.err || "forge")); return; }
      if (m.kind === "surf") { if (m.cached) st.restored++; else if (j.detail) st.detail++; else st.made++; } else if (m.kind === "reg") st.regions++; else st.other++;
      st.ms += m.ms || 0; st.last = m.ms || 0; j.ok(m.out);
    }
    function toLocal() {
      if (mode === "local") return; if (w) { try { w.terminate(); } catch (e) { } w = null; }
      mode = "local";
      local = forgeCode({ slice: 7, send: function (m) { setTimeout(function () { onMsg(m); }, 0); }, defer: function (f) { setTimeout(f, 7); } });
      Object.keys(live).forEach(function (id) { local.recv(live[id].msg); }); if (paused) local.recv({ op: "pause" });
    }
    function boot() {
      if (mode) return;
      if (window.EV_UNIVERSE_NOWORKER || typeof Worker === "undefined" || typeof Blob === "undefined" || !window.URL || !URL.createObjectURL) { toLocal(); return; }
      try {
        var src = "var N=null,CH=new MessageChannel();CH.port1.onmessage=function(){var f=N;N=null;if(f)f();};var F=(" + forgeCode.toString() + ")({slice:22,send:function(m,t){self.postMessage(m,t||[]);},defer:function(f){N=f;CH.port2.postMessage(0);}});self.onmessage=function(e){F.recv(e.data);};";
        var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
        w = new Worker(url); mode = "worker";
        w.onmessage = function (e) { onMsg(e.data); };
        w.onerror = function (e) { try { e.preventDefault(); } catch (x) { } toLocal(); };
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 4000);
      } catch (e) { w = null; mode = ""; toLocal(); }
    }
    function post(m) { if (mode === "worker") { try { w.postMessage(m); } catch (e) { toLocal(); } } else if (local) local.recv(m); }
    /* ask for something to be made. kind: surf | sky | reg | grain. Answers with a promise of plain arrays. */
    function request(kind, spec, opt) {
      opt = opt || {}; boot(); var id = ++seq, h = { id: id, done: false };
      var msg = { op: "job", id: id, kind: kind, spec: spec, pri: opt.pri || 0, key: opt.key || "", rid: mode === "worker" ? (opt.rid || 0) : 0 };
      h.promise = new Promise(function (ok, no) { live[id] = { ok: function (o) { h.done = true; ok(o); }, no: function (e) { h.done = true; no(e); }, msg: msg, detail: !!opt.detail }; });
      h.cancel = function () { if (h.done || !live[id]) return; delete live[id]; h.done = true; post({ op: "cancel", id: id }); };
      h.pri = function (p) { if (!h.done) { msg.pri = p; post({ op: "pri", id: id, pri: p }); } };
      post(msg); return h;
    }
    return {
      request: request,
      pause: function () { if (paused) return; paused = true; if (mode) post({ op: "pause" }); },
      resume: function () { if (!paused) return; paused = false; if (mode) post({ op: "resume" }); },
      stats: function () { return { mode: mode, paused: paused, pending: Object.keys(live).length, made: st.made, restored: st.restored, detail: st.detail, regions: st.regions, other: st.other, failed: st.failed, ms: st.ms, last: st.last }; },
      forget: function () { boot(); post({ op: "forget" }); },
      /* a port to the engine's worker: surfaces asked for with a "rid" are sent there directly */
      link: function (port) { boot(); if (mode === "worker") { try { w.postMessage({ op: "port", port: port }, [port]); } catch (e) { } } },
      stop: function () { Object.keys(live).forEach(function (id) { var j = live[id]; delete live[id]; try { j.no(new Error("stopped")); } catch (e) { } }); if (w) { try { w.terminate(); } catch (e) { } } w = null; local = null; mode = ""; paused = false; },
      _code: forgeCode
    };
  })();
  function surfKey(p, w) { function f(a) { return (a || []).map(function (x) { return Array.isArray(x) ? f(x) : Math.round(x * 1e4) / 1e4; }).join(","); } return "s|" + w + "|" + p.type + "|" + (p.clouds > 0 ? 1 : 0) + "|" + f(p.sv) + "|" + f(p.pal) + "|" + f(p.P) + "|" + f(p.Q); }
  function surfSpec(p, w, flat) { return { type: p.type, w: w, sv: p.sv, pal: p.pal, P: p.P, Q: p.Q, clouds: p.clouds || 0, flat: !!flat }; }

  /* ============================================================ THE ENGINE
     Like the forge, this one function is the whole 3D scene and uses nothing from outside itself, because it is run
     inside a worker when the browser can draw there (its text is turned into a Blob). It talks in messages only.
     env = { THREE, canvas, flags, post(message, transfer), raf, caf, probeCanvas(), canvas2d(w, h), toBlob(canvas, cb) }
     Returns { recv(message) }, or nothing when WebGL cannot start. */
  function engineCode(env) {
    "use strict";
    var PI = Math.PI, TAU = PI * 2, SUN_R = 2.2;
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function wrapPi(a) { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; }

    /* ---- shader text ---- */
    var NOISE = [
      "vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}",
      "float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);",
      " float a=dot(h33(i)*2.-1.,f),b=dot(h33(i+vec3(1.,0.,0.))*2.-1.,f-vec3(1.,0.,0.)),c=dot(h33(i+vec3(0.,1.,0.))*2.-1.,f-vec3(0.,1.,0.)),d=dot(h33(i+vec3(1.,1.,0.))*2.-1.,f-vec3(1.,1.,0.));",
      " float e=dot(h33(i+vec3(0.,0.,1.))*2.-1.,f-vec3(0.,0.,1.)),g=dot(h33(i+vec3(1.,0.,1.))*2.-1.,f-vec3(1.,0.,1.)),h=dot(h33(i+vec3(0.,1.,1.))*2.-1.,f-vec3(0.,1.,1.)),k=dot(h33(i+vec3(1.,1.,1.))*2.-1.,f-vec3(1.));",
      " return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z)*1.6;}",
      "float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*gn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}"
    ].join("\n");

    var PLANET_V = "varying vec2 vUv;varying vec3 vNw;varying vec3 vPw;varying vec3 vNo;void main(){vUv=uv;vNo=normalize(position);vNw=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
    /* one program for every planet: clouds, ring shadow, fine grain, aurora and the probe's ripple are switched by numbers */
    var PLANET_F = [
      "uniform sampler2D tS,tM,tD,tC,tN,tRing;uniform vec3 uSun,uCenter,uAxis,uAtmo,uLight,uRingN,uPulseAt;",
      "uniform float uTime,uR,uFocus,uCloudRot,uCloud,uSpec,uGloss,uBump,uAir,uGas,uDetail,uNight,uFill,uBorn,uPulse,uAurora;uniform vec4 uRing;",
      "varying vec2 vUv;varying vec3 vNw;varying vec3 vPw;varying vec3 vNo;",
      "void main(){vec3 N=normalize(vNw),V=normalize(cameraPosition-vPw),L=uSun;",
      " vec4 S=texture2D(tS,vUv),M=texture2D(tM,vUv),D=texture2D(tD,vUv);",
      " vec3 T=normalize(cross(uAxis,N)+vec3(1e-5,0.,0.)),B=cross(N,T);vec2 g=(M.rg-.5)*2.;",
      " float life=D.r,weak=D.g,det=M.a;",
      " float aw=mix(.13,.3,uGas);float alive=smoothstep(det-aw,det+aw,life*(1.+2.*aw)-aw)*uBorn;",
      " vec3 w3=abs(vNo);w3=w3*w3*w3*w3;w3/=(w3.x+w3.y+w3.z);float dn=texture2D(tN,vNo.yz*7.).r*w3.x+texture2D(tN,vNo.zx*7.).r*w3.y+texture2D(tN,vNo.xy*7.).r*w3.z;",
      " vec3 Nn=normalize(N-uBump*(.6+.4*alive)*(g.x*T+g.y*B));",
      " vec3 alb=S.rgb;float lum=dot(alb,vec3(.3,.59,.11));",
      " vec3 asleep=mix(vec3(lum),alb,.74)*(.82+.14*det);",   /* not studied yet: the planet's own colours, quieter */
      " alb=mix(asleep,alb*1.06,alive);alb*=1.+(dn-.5)*uDetail;",
      " alb=mix(alb,alb*vec3(.5,.26,.22)+vec3(.035,.008,.004),weak*.85);",
      " float nl=dot(Nn,L),nlg=dot(N,L);float day=smoothstep(-.1,.22,nlg);",
      " float dif=clamp(nl,0.,1.);dif=mix(dif,smoothstep(-.15,.95,nlg),.22*uAir+.06)*day;",
      " float sh=1.;float dnr=dot(L,uRingN);",
      " if(uRing.z>.5&&abs(dnr)>1e-4){float tt=dot(uCenter-vPw,uRingN)/dnr;if(tt>0.){float rr=length(vPw+L*tt-uCenter)/uR;float rt=(rr-uRing.x)/(uRing.y-uRing.x);if(rt>0.&&rt<1.){sh=1.-texture2D(tRing,vec2(rt,.5)).a*.82*mix(.2,1.,smoothstep(uRing.w+.03,uRing.w-.03,rt));}}}",
      " vec3 sunC=vec3(1.,.955,.88);",
      " vec3 col=alb*sunC*dif*sh*1.2;",
      " col*=mix(vec3(1.,.62,.38),vec3(1.),smoothstep(-.02,.34,nlg)*uAir*alive+(1.-uAir*alive));",
      " float sm=max(clamp((.5-S.a)*2.,0.,1.),uGloss)*(.45+.55*alive),lm=clamp((S.a-.5)*2.,0.,1.);",
      " vec3 Hh=normalize(L+V);float nh=max(dot(Nn,Hh),0.);col+=sunC*(pow(nh,420.)*1.05+pow(nh,60.)*.16+pow(nh,10.)*.045)*sm*uSpec*day*sh;",
      " vec2 cuv=vec2(vUv.x+uCloudRot,vUv.y);float cl=uCloud*mix(.6,1.,smoothstep(.1,.7,life))*uBorn;",
      " float c=texture2D(tC,cuv).r*cl;float cs=texture2D(tC,cuv+vec2(dot(L,T),dot(L,B))*.011).r*cl;col*=1.-cs*.42*day;",
      " vec3 cc=vec3(1.,.99,.97)*(clamp(nlg*1.1+.08,0.,1.)*.96*day)*mix(vec3(1.,.6,.4),vec3(1.),smoothstep(-.05,.3,nlg));col=mix(col,cc*sh,c*.93);",
      " float night=smoothstep(.14,-.2,nlg);",
      " col+=alb*vec3(.62,.72,1.)*uFill*(1.-day)*(.55+.45*max(dot(N,V),0.));",
      " col+=mix(uAtmo,vec3(.6,.72,1.),.35)*pow(1.-max(dot(N,V),0.),2.6)*(1.-day)*.42;",   /* a rim of light on the dark side, so a planet in front of the star is never a black hole */
      " float tw=.8+.2*sin(uTime*2.3+det*37.+vUv.x*211.)*sin(uTime*1.1+vUv.y*157.);",
      " col+=uLight*lm*alive*(.3+.7*life)*night*uNight*tw*(1.-c*.75);",
      " col+=uLight*uGas*alive*life*night*.035;",
      " float cr=M.b;float pulse=.62+.38*sin(uTime*1.7+det*11.+vUv.x*29.+vUv.y*17.);",
      " float lv=weak*smoothstep(.42,.95,cr+(dn-.5)*.1)*pulse;",
      " col+=mix(vec3(.9,.07,.015),vec3(1.,.72,.2),smoothstep(.7,1.,cr*pulse))*lv*(.5+.9*night)*1.35;",
      " col+=vec3(.42,.035,.012)*weak*(.5+.5*night)*(.16+.09*sin(uTime*1.25+det*6.));",
      /* aurora: two ovals round the poles, curtains that drift, strongest on the night side */
      " float al=abs(vNo.y);float ov=exp(-pow((al-.9)/.032,2.));float cu=texture2D(tN,vec2(vUv.x*5.+uTime*.013,uTime*.021+al)).r;float cu2=texture2D(tN,vec2(vUv.x*13.-uTime*.02,.3+uTime*.016)).r;",
      " col+=mix(vec3(.12,1.,.5),vec3(.55,.3,1.),smoothstep(.5,.8,cu2))*ov*smoothstep(.38,.7,cu)*(.35+.65*cu2)*uAurora*(.2+.9*night)*1.25;",
      " float fr=pow(1.-max(dot(N,V),0.),3.4);float air=uAir*(.7+.3*life);",
      " col=mix(col,uAtmo*(.3+.95*smoothstep(-.2,.5,nlg)),fr*.7*air*smoothstep(-.4,.2,nlg));",
      " col+=vec3(.9,.16,.06)*weak*fr*.55*(.7+.3*pulse);",
      " float bd=D.b;col+=vec3(.5,.78,1.)*bd*bd*uFocus*.2*(.3+day);col+=vec3(1.,.74,.2)*D.a*uFocus*(.05+.6*bd*bd);",
      /* the probe: a ring of light that spreads from where it landed */
      " float pa=acos(clamp(dot(vNo,uPulseAt),-1.,1.));float pw=1.-uPulse;col+=vec3(.45,.95,1.)*(smoothstep(.07,0.,abs(pa-pw*1.5))*.9+smoothstep(.3,0.,pa)*uPulse*.6)*uPulse*step(.001,uPulse);",
      " gl_FragColor=vec4(col,1.);}"
    ].join("\n");

    /* the air: a thin bright line at the edge of the planet, a soft glow outside it, and the aurora standing above the poles */
    var ATMO_F = [
      "uniform vec3 uSun,uCenter,uAtmo,uAxis;uniform float uR,uRa,uAir,uTime,uAurora;uniform sampler2D tD;varying vec3 vPw;varying vec2 vUv;",
      "void main(){vec3 d=normalize(vPw-cameraPosition);vec3 oc=uCenter-cameraPosition;float tc=dot(oc,d);vec3 pc=cameraPosition+d*tc;float b=length(pc-uCenter);",
      " float x=clamp((b-uR)/(uRa-uR),0.,1.);float i=pow(1.-x,2.6)+exp(-x*16.)*.55;vec3 n=normalize(pc-uCenter);float nl=dot(n,uSun);",
      " float s=smoothstep(-.32,.42,nl);float fwd=pow(max(dot(d,uSun),0.),5.);vec4 D=texture2D(tD,vUv);",
      " vec3 col=uAtmo*s*(1.+fwd*2.2)*uAir*(.7+.3*D.r);col=mix(col,col*vec3(1.,.5,.35),smoothstep(.3,-.2,nl)*.7);",
      " col+=vec3(1.,.2,.07)*D.g*(.5+.2*sin(uTime*1.4))*.9;",
      " float la=abs(dot(n,uAxis));col+=mix(vec3(.1,1.,.5),vec3(.5,.3,1.),x)*smoothstep(.8,.96,la)*uAurora*(.55+.45*sin(uTime*1.1+la*30.+x*6.))*(1.-.6*s)*.85;",
      " gl_FragColor=vec4(col,min(i,1.));}"
    ].join("\n");

    /* every ring uses one flat shape (radius 1 to 2); the planet's own sizes come in as numbers */
    var RING_V = "uniform vec2 uRR;varying vec3 vPw;varying float vT;void main(){float t=length(position.xz)-1.;vT=t;vec3 p=vec3(position.x,0.,position.z)/max(length(position.xz),1e-4)*mix(uRR.x,uRR.y,t);vec4 w=modelMatrix*vec4(p,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
    var RING_F = [
      "uniform sampler2D tRing;uniform vec3 uSun,uCenter,uRingN;uniform float uR,uLife,uFillK;varying vec3 vPw;varying float vT;",
      "void main(){float t=vT;vec4 rg=texture2D(tRing,vec2(t,.5));float a=rg.a*smoothstep(0.,.025,t)*smoothstep(1.,.975,t);",
      " float full=smoothstep(uFillK+.03,uFillK-.03,t);a*=mix(.5,1.,full);",
      " vec3 oc=vPw-uCenter;float b=dot(oc,uSun);float sh=1.;if(b<0.){sh=smoothstep(uR*.97,uR*1.05,length(oc-uSun*b));}",
      " vec3 V=normalize(cameraPosition-vPw);float side=dot(V,uRingN)*dot(uSun,uRingN);float lit=mix(.42+.5*(1.-rg.a),1.,step(0.,side));float fwd=pow(max(dot(-V,uSun),0.),4.)*.5;",
      " vec3 base=mix(vec3(dot(rg.rgb,vec3(.33)))*.8,rg.rgb,(.7+.3*uLife)*mix(.6,1.,full));vec3 col=base*(lit+fwd)*(.6+.55*abs(dot(uSun,uRingN)));col*=mix(.05,1.,sh);",
      " gl_FragColor=vec4(col,a*(.75+.25*uLife));}"
    ].join("\n");

    /* moons: one program and one material for all of them; the star is at the centre of the scene, so the light needs no numbers */
    var MOON_F = "uniform sampler2D tN;varying vec2 vUv;varying vec3 vNw;varying vec3 vPw;void main(){vec3 N=normalize(vNw),L=normalize(-vPw);float nl=dot(N,L);float d=smoothstep(-.06,.5,nl);float n=texture2D(tN,vUv*vec2(2.,1.)).r;float m=texture2D(tN,vUv*vec2(5.,2.5)+.37).r;vec3 a=vec3(.66,.64,.6)*(.5+.75*n)*(.8+.4*m);gl_FragColor=vec4(a*(d*1.1+.035),1.);}";

    var STAR_V = "varying vec3 vNo;varying vec3 vNw;varying vec3 vPw;void main(){vNo=normalize(position);vNw=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
    var STAR_F = [
      "uniform float uTime,uFlare;varying vec3 vNo;varying vec3 vNw;varying vec3 vPw;", NOISE,
      "void main(){vec3 p=vNo*3.6;float n=fbm3(p+vec3(0.,uTime*.045,0.));float g=fbm3(p*3.2+vec3(n*1.6)+vec3(uTime*.03,0.,uTime*.02))*1.1;",
      " float cell=1.-abs(gn(p*9.+vec3(uTime*.12)));float spots=smoothstep(.2,.55,gn(p*.75+vec3(7.,uTime*.008,0.)));",
      " float mu=max(dot(normalize(vNw),normalize(cameraPosition-vPw)),0.);",
      " float t=.55+.75*g+.3*n+cell*.12-spots*.42+uFlare*.35;",
      " vec3 col=mix(vec3(.96,.4,.08),vec3(1.,.76,.32),smoothstep(.1,.6,t));col=mix(col,vec3(1.,.97,.86),smoothstep(.55,1.05,t));",
      " col*=.62+.62*pow(mu,.55);col+=vec3(1.,.55,.16)*pow(1.-mu,2.5)*.55;",
      " gl_FragColor=vec4(col*(1.22+uFlare*.4),1.);}"
    ].join("\n");
    var CORONA_V = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
    var CORONA_F = [
      "uniform float uTime,uRs,uFlare;uniform sampler2D tRay;varying vec2 vUv;",
      "void main(){vec2 p=vUv*2.-1.;float r=length(p);float a=atan(p.y,p.x)/6.2831853+.5;float x=max(r-uRs*.92,0.)/(1.-uRs);",
      " float r1=texture2D(tRay,vec2(a*2.,uTime*.007)).r,r2=texture2D(tRay,vec2(a*5.+.31,.37+uTime*.012)).r,r3=texture2D(tRay,vec2(a*11.+.7,.71-uTime*.018)).r;",
      " float rays=clamp((r1*.5+r2*.32+r3*.18-.3)*2.4,0.,1.);",
      " float glow=exp(-x*9.)*1.25+exp(-x*3.4)*.32+exp(-x*1.3)*.07;float streak=exp(-x*3.6)*rays*.75+exp(-x*1.5)*rays*rays*.13;",
      " float fl=uFlare*(exp(-x*2.2)*.9+exp(-pow((x-(1.-uFlare)*.9)/.07,2.))*.5+rays*exp(-x*1.4)*.8);",
      " float fade=smoothstep(1.,.5,r);float I=(glow+streak+fl)*fade;",
      " vec3 col=mix(vec3(1.,.94,.8),vec3(1.,.56,.2),smoothstep(0.,.42,x));col=mix(col,vec3(1.,.4,.14),smoothstep(.3,1.,x));",
      " gl_FragColor=vec4(col*I,I);}"
    ].join("\n");

    var POINT_V = "attribute float aSize;attribute vec3 aCol;attribute float aPh;uniform float uPx,uTime,uTw;varying vec3 vCol;varying float vS;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float tw=1.+uTw*.3*sin(uTime*(.7+aPh*2.2)+aPh*40.);gl_PointSize=max(1.,aSize*uPx*(.92+.08*tw));vCol=aCol*tw;vS=aSize;}";
    var POINT_F = "varying vec3 vCol;varying float vS;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=exp(-r*(vS<2.2?2.2:4.5));if(vS>4.6){a=exp(-r*60.)*1.6+(exp(-abs(p.x)*34.)*exp(-abs(p.y)*3.4)+exp(-abs(p.y)*34.)*exp(-abs(p.x)*3.4))*.42+exp(-r*7.)*.12;}gl_FragColor=vec4(vCol*a,a);}";
    var ORBIT_V = "attribute float aT;varying float vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
    var ORBIT_F = "uniform float uHead,uBase,uTrail;uniform vec3 uCol;varying float vT;void main(){float k=fract(uHead-vT);float a=uBase+uTrail*pow(1.-k,5.);gl_FragColor=vec4(uCol,a);}";

    /* ------------------------------------------------------------ small pictures made on the page (tiny, a millisecond) */
    function glowTex(THREE, stops) {            /* a soft round glow; stops = [distance from the middle, strength] */
      var n = 64, d = new Uint8Array(n * n * 4);
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var r = Math.min(1, Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2)), v = 0;
        for (var k = 1; k < stops.length; k++) if (r <= stops[k][0]) { var t = (r - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]); v = stops[k - 1][1] + (stops[k][1] - stops[k - 1][1]) * t; break; }
        var o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = v * 255;
      }
      var tx = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
    }
    function ringData(ring) {
      var W = 256, d = new Uint8Array(W * 4), r = rng(ring.seed), A = ring.pal[0], B = ring.pal[1];
      var gaps = [.34 + r() * .08, .62 + r() * .06, .8 + r() * .08], gw = [.012 + r() * .012, .03 + r() * .02, .008 + r() * .008], f1 = 16 + r() * 14, f2 = 44 + r() * 30, f3 = 96 + r() * 40, p1 = r() * 9, p2 = r() * 9, p3 = r() * 9;
      for (var i = 0; i < W; i++) {
        var t = i / (W - 1), den = .62 + .2 * Math.sin(t * f1 + p1) + .14 * Math.sin(t * f2 + p2) + .1 * Math.sin(t * f3 + p3);
        den *= .35 + .75 * Math.sin(Math.min(1, t * 1.15) * PI * .5 + .25) * (t < .22 ? .35 + t * 3 : 1);
        for (var k = 0; k < 3; k++) { var q = Math.abs(t - gaps[k]) / gw[k]; if (q < 1) den *= .06 + .94 * q * q; }
        den = clamp(den, 0, 1); var m = .5 + .5 * Math.sin(t * 31 + p2), bright = .8 + .3 * Math.sin(t * f2 * .7 + p3), o = i * 4;
        d[o] = clamp((A[0] + (B[0] - A[0]) * m) * bright, 0, 1) * 255; d[o + 1] = clamp((A[1] + (B[1] - A[1]) * m) * bright, 0, 1) * 255; d[o + 2] = clamp((A[2] + (B[2] - A[2]) * m) * bright, 0, 1) * 255; d[o + 3] = den * 255;
      }
      return d;
    }

    /* ============================================================ the scene */
    var THREE = env.THREE; if (!THREE) return null;
    var coarse = !!env.flags.coarse, lowMem = !!env.flags.lowMem, dpr = env.flags.dpr || 1, canvas = env.canvas, renderer = null, gl = null, soft = false;
    /* A computer that draws WebGL without a graphics card (a software renderer) gets no edge smoothing and a small
       picture. That has to be known before the real context is made, so a tiny one is asked first. */
    try { var pc = env.probeCanvas(), pg = pc && (pc.getContext("webgl2") || pc.getContext("webgl")); if (pg) { var dbg = pg.getExtension("WEBGL_debug_renderer_info"); soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(pg.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : pg.RENDERER) || "")); var lc = pg.getExtension("WEBGL_lose_context"); if (lc) lc.loseContext(); } } catch (e) { }
    if (env.flags.notSoft) soft = false;                      /* for the tests: let the automatic quality run on a software renderer too */
    /* the context is asked for here, so that a device without WebGL is found out quietly (three.js would write an error) */
    var attrs = { alpha: false, depth: true, stencil: false, antialias: !soft && !(coarse && dpr >= 2), premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" };
    try { gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs); } catch (e) { gl = null; }
    if (!gl) return null;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, context: gl, antialias: attrs.antialias, alpha: false, stencil: false, powerPreference: "default" }); } catch (e) { return null; }
    var maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    renderer.setClearColor(0x010207, 1);
    var BASE = lowMem ? 256 : 512, HI = lowMem ? 0 : 1024, SKYW = lowMem || coarse ? 512 : 1024;
    function emit(n, a, b, c, d, e, f) { env.post({ t: "ev", n: n, a: [a, b, c, d, e, f] }); }

    /* what is bound to the page right now (nothing while the student is on another page) */
    var bound = false, everBound = false, lost = false, dead = false, ready = false, model = [], extent = 12, reduced = false, comet = null;
    var raf = 0, frames = 0, drawn = 0, texs = [], scale = 1, level = "low", auto = true, steps = [.6, .8, 1, 1], stepI = 0, stepMax = 3;
    var tune = { n: 0, sum: 0, slow: 0, skip: 12, ceil: 9, neutral: 0, done: false, until: 0, ups: 0, downs: 0, log: [] };
    var worst = { upload: 0, frame: 0 }, uploadsDone = 0, lastDraw = 0, activeUntil = 0, visible = true, hidden = false, infoUntil = 0, infoAt = 0;
    function keep(t) { texs.push(t); return t; }
    function unkeep(t) { if (!t) return; var i = texs.indexOf(t); if (i >= 0) texs.splice(i, 1); t.dispose(); }
    function Q() { var hi = level === "high"; return { pr: hi ? Math.min(dpr, coarse ? 1.5 : 2) : Math.min(dpr, 1), stars: soft ? 3500 : hi ? 14000 : 6000, detail: hi ? .22 : .1, idle: hi ? 50 : 66 }; }
    var q = Q();
    function flat(r, g, b, a) { var t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return keep(t); }

    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .08, 6000), uTime = { value: 0 }, uFlare = { value: 0 }, T = 0, sim = 0;

    /* ---- the forge is on the page's side; this asks for a thing and waits for the arrays ---- */
    var fseq = 0, fwait = {};
    function forgeAsk(kind, spec, opt) {
      var id = ++fseq, h = { id: id, done: false };
      h.promise = new Promise(function (ok, no) { fwait[id] = { ok: function (o) { h.done = true; ok(o); }, no: function () { h.done = true; no(new Error("forge")); } }; });
      h.cancel = function () { if (h.done) return; h.done = true; delete fwait[id]; env.post({ t: "forgeCancel", id: id }); };
      h.pri = function (p) { if (!h.done) env.post({ t: "forgePri", id: id, pri: p }); };
      env.post({ t: "forge", id: id, kind: kind, spec: spec, opt: opt || {} }); return h;
    }

    /* ---- textures go to the graphics card a band at a time ---- */
    var upQ = [], UP_BYTES = 524288;
    function glFmt(f) { return f === THREE.LuminanceFormat ? gl.LUMINANCE : gl.RGBA; }
    function makeTex(data, w, h, fmt, o2) {
      o2 = o2 || {}; var t = new THREE.DataTexture(null, w, h, fmt); t.wrapS = o2.wrapS || THREE.RepeatWrapping; t.wrapT = o2.wrapT || THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter;
      t.minFilter = o2.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = o2.aniso || 1; t.unpackAlignment = 1; t.flipY = false; keep(t);
      return { tex: t, data: data, w: w, h: h, fmt: fmt, y: 0, mips: o2.mips !== false, inited: false, done: null, dead: false };
    }
    function upload(u, done) { u.done = done; upQ.push(u); kick(); return u; }
    function uploadStep() {
      var u = upQ[0]; if (!u) return; var t0 = performance.now();
      if (u.dead) { upQ.shift(); return; }
      if (!u.inited) { u.tex.needsUpdate = true; renderer.initTexture(u.tex); u.inited = true; }
      var bpp = u.fmt === THREE.LuminanceFormat ? 1 : 4, rows = Math.max(1, Math.min(u.h - u.y, Math.floor(UP_BYTES / (u.w * bpp)))), wt = renderer.properties.get(u.tex).__webglTexture;
      if (wt) {
        renderer.state.bindTexture(gl.TEXTURE_2D, wt); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, u.y, u.w, rows, glFmt(u.fmt), gl.UNSIGNED_BYTE, u.data.subarray(u.y * u.w * bpp, (u.y + rows) * u.w * bpp));
        u.y += rows; if (u.y >= u.h && u.mips) gl.generateMipmap(gl.TEXTURE_2D);
      } else u.y = u.h;
      if (u.y >= u.h) { upQ.shift(); u.data = null; uploadsDone++; if (u.done) try { u.done(u.tex); } catch (e) { if (typeof console !== "undefined") console.error(e); } }
      var ms = performance.now() - t0; if (ms > worst.upload) worst.upload = ms;
    }

    /* ---- shared small things ---- */
    var tGrey = flat(120, 120, 120, 128), tMid = flat(128, 128, 0, 128), tZero = flat(0, 0, 0, 255), tNone = flat(0, 0, 0, 0), tHalf = flat(128, 128, 128, 255);
    var uGrain = { value: tHalf }, uRay = { value: tHalf };
    var tGlow = keep(glowTex(THREE, [[0, 1], [.25, .42], [.6, .1], [1, 0]]));
    var GEO = { lo: new THREE.SphereGeometry(1, 40, 24), hi: new THREE.SphereGeometry(1, 96, 60), moon: new THREE.SphereGeometry(1, 16, 10), ring: (function () { var g = new THREE.RingGeometry(1, 2, 128, 1); g.rotateX(-PI / 2); return g; })(),
      orbit: (function () { var SEG = 256, lp = new Float32Array(SEG * 3), lt = new Float32Array(SEG); for (var k = 0; k < SEG; k++) { var a = k / SEG * TAU; lp[k * 3] = Math.cos(a); lp[k * 3 + 2] = Math.sin(a); lt[k] = k / SEG; } var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(lp, 3)); g.setAttribute("aT", new THREE.BufferAttribute(lt, 1)); return g; })() };
    var moonMat = new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: MOON_F, uniforms: { tN: uGrain } });

    /* new kinds of objects are shown one per frame, so the graphics card compiles one shader program at a time */
    var stageQ = [], seenKinds = {};
    function show(obj, kind) { obj.visible = false; stageQ.push({ obj: obj, kind: kind }); kick(); }
    function stageStep() {
      var fresh = 0, i = 0;
      while (i < stageQ.length) { var s = stageQ[i]; if (!seenKinds[s.kind]) { if (fresh) { i++; continue; } fresh = 1; seenKinds[s.kind] = 1; } s.obj.visible = true; stageQ.splice(i, 1); }
    }

    /* ---- far sky, stars ---- */
    var skyQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(.95, .4, .5));
    var skyMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: tHalf, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }), skyFade = 0, skyOn = false;
    var skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), skyMat); skyMesh.renderOrder = -100; skyMesh.frustumCulled = false; skyMesh.quaternion.copy(skyQ); scene.add(skyMesh);
    var starMat = new THREE.ShaderMaterial({ vertexShader: POINT_V, fragmentShader: POINT_F, uniforms: { uPx: { value: 1 }, uTime: uTime, uTw: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    var stars = (function () {
      var N = soft ? 3500 : 14000, r = rng(20270101), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N), v = new THREE.Vector3();
      var tints = [[.72, .8, 1], [.86, .9, 1], [1, 1, 1], [1, .96, .86], [1, .86, .66], [1, .7, .5]];
      for (var i = 0; i < N; i++) {
        var u = r() * 2 - 1, a = r() * TAU, inBand = r() < .5; if (inBand) u = (r() + r() + r() - 1.5) * (r() < .5 ? .12 : .3);
        var s = Math.sqrt(Math.max(0, 1 - u * u)); v.set(Math.cos(a) * s, u, Math.sin(a) * s); if (inBand) v.applyQuaternion(skyQ);
        var dist = 420 + r() * 900; pos[i * 3] = v.x * dist; pos[i * 3 + 1] = v.y * dist; pos[i * 3 + 2] = v.z * dist;
        var m = Math.pow(r(), 9), big = i < 34, sz = big ? 6 + r() * 6 : 1.05 + Math.pow(r(), 2.4) * 1.1 + m * 2.6, br = big ? .85 : .36 + .64 * Math.pow(r(), 1.5) + m * .3, t = tints[Math.min(5, Math.floor(Math.pow(r(), 1.25) * 6))];
        col[i * 3] = t[0] * br; col[i * 3 + 1] = t[1] * br; col[i * 3 + 2] = t[2] * br; size[i] = sz; ph[i] = r();
      }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3)); g.setAttribute("aSize", new THREE.BufferAttribute(size, 1)); g.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      var p = new THREE.Points(g, starMat); p.frustumCulled = false; p.renderOrder = -50; scene.add(p); return p;
    })();

    /* ---- the star ---- */
    var sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 40, 24), new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { uTime: uTime, uFlare: uFlare } })); scene.add(sun);
    /* the glow is drawn on flat sheets that face the camera's position, so a planet on the near side of the star is in front of the glow */
    var corona = new THREE.Mesh(new THREE.PlaneGeometry(SUN_R * 11, SUN_R * 11), new THREE.ShaderMaterial({ vertexShader: CORONA_V, fragmentShader: CORONA_F, uniforms: { uTime: uTime, uRs: { value: 2 / 11 }, tRay: uRay, uFlare: uFlare }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    corona.renderOrder = 5; scene.add(corona); show(corona, "corona");
    var halo = new THREE.Mesh(new THREE.PlaneGeometry(SUN_R * 30, SUN_R * 30), new THREE.MeshBasicMaterial({ map: tGlow, color: 0xff9a4a, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending })); halo.renderOrder = 4; scene.add(halo); show(halo, "halo");

    /* ---- things the forge makes once for the engine: the sky and the grain ---- */
    var skyJob = null, grainJobs = [];
    function askShared() {
      if (!skyOn && !skyJob) {
        skyJob = forgeAsk("sky", { w: SKYW, sv: [17.3, 4.1, 9.7] }, { pri: 6, key: "sky|" + SKYW, direct: true });
        skyJob.promise.then(function (out) { skyJob = null; if (dead) return; upload(makeTex(out.S, out.w, out.h, THREE.RGBAFormat, { mips: false }), function (tx) { skyMat.map = tx; skyMat.needsUpdate = true; skyOn = true; kick(); }); }, function () { skyJob = null; });
      }
      if (!grainJobs.length && uGrain.value === tHalf) [[128, uGrain, true], [64, uRay, false]].forEach(function (a) {
        var j = forgeAsk("grain", { w: a[0] }, { pri: 5 }); grainJobs.push(j);
        j.promise.then(function (out) { if (dead) return; upload(makeTex(out.S, out.w, out.h, THREE.LuminanceFormat, { mips: a[2], wrapT: THREE.RepeatWrapping }), function (tx) { a[1].value = tx; kick(); }); }, function () { });
      });
    }

    /* ---- planets. P.p = what the planet is (never changes), P.s = how the student is doing on it, P.reg and P.data = its regions ---- */
    var recs = {}, planets = [], hiOrder = [], dataLeft = 2;
    function v3(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
    function planetMat(p) {
      return new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: PLANET_F,
        uniforms: { tS: { value: tGrey }, tM: { value: tMid }, tD: { value: tNone }, tC: { value: tZero }, tN: uGrain, tRing: { value: tZero },
          uSun: { value: new THREE.Vector3(1, 0, 0) }, uCenter: { value: new THREE.Vector3() }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uAtmo: { value: v3(p.atmo) }, uLight: { value: v3(p.light) }, uRingN: { value: new THREE.Vector3(0, 1, 0) }, uPulseAt: { value: new THREE.Vector3(0, 1, 0) },
          uTime: uTime, uR: { value: p.R }, uFocus: { value: 0 }, uCloudRot: { value: 0 }, uCloud: { value: 0 }, uSpec: { value: p.spec || 0 }, uGloss: { value: p.type === 2 ? .55 : 0 },
          uBump: { value: p.bump || 0 }, uAir: { value: p.air || 0 }, uGas: { value: p.type === 1 ? 1 : 0 }, uDetail: { value: 0 }, uNight: { value: p.type === 1 ? 1.15 : 1.7 }, uFill: { value: .34 }, uBorn: { value: 0 }, uPulse: { value: 0 }, uAurora: { value: 0 }, uRing: { value: new THREE.Vector4(0, 0, 0, 1) } } });
    }
    function useSet(P, set) { var u = P.mat.uniforms; u.tS.value = set.S; u.tM.value = set.M; u.tC.value = set.C || tZero; u.uCloud.value = set.C ? (P.p.clouds || 0) : 0; kick(); }
    function freeSet(set) { if (!set) return; if (set.job) set.job.cancel(); (set.ups || []).forEach(function (u) { u.dead = true; }); unkeep(set.S); unkeep(set.M); unkeep(set.C); set.S = set.M = set.C = null; set.dead = true; }
    /* ask the forge for a planet's surface and hand it to the graphics card. detail = the sharper copy for a planet in focus */
    function buildSet(P, size, detail, cb) {
      var p = P.p, set = { size: size, S: null, M: null, C: null, ups: [], dead: false, ready: false };
      set.job = forgeAsk("surf", { type: p.type, w: size, sv: p.sv, pal: p.pal, P: p.P, Q: p.Q, clouds: p.clouds || 0, flat: false }, { pri: detail ? 4 : 2, key: detail ? "" : "b" + size + "|" + p.skey, detail: detail, tag: P.key, direct: true });
      set.job.promise.then(function (out) {
        if (set.dead || dead) return; set.job = null; var left = 0;
        function one(key, data, fmt) { if (!data) return; left++; set.ups.push(upload(makeTex(data, out.w, out.h, fmt, { aniso: maxAniso }), function (tx) { set[key] = tx; if (--left === 0) { set.ready = true; set.ups = []; cb(set); } })); }
        one("S", out.S, THREE.RGBAFormat); one("M", out.M, THREE.RGBAFormat); one("C", out.C, THREE.LuminanceFormat);
      }, function () { set.job = null; if (!set.dead) set.failed = true; });
      return set;
    }
    function makePlanet(p, key) {
      var P = { key: key, p: p, s: {}, reg: null, data: null, ver: -1, i: 0, orbit: new THREE.Group(), pivot: new THREE.Group(), tilt: new THREE.Group(), pos: new THREE.Vector3(), base: null, hi: null, built: false, born: 0, spinV: 1, spinTo: null, hand: 0, handV: 0, handAt: 0, ang: p.phase, moons: [], focusK: 0, isHi: false, dataArr: null, dataTex: null, dataVer: -2, pulse: 0 };
      scene.add(P.orbit); P.orbit.add(P.pivot); P.pivot.add(P.tilt);
      P.mat = planetMat(p); var u = P.mat.uniforms;
      P.mesh = new THREE.Mesh(GEO.lo, P.mat); P.mesh.scale.setScalar(p.R); P.mesh.rotation.y = (p.seed % 628) / 100; P.tilt.add(P.mesh); show(P.mesh, "planet");
      var ra = p.type === 1 ? 1.05 : 1.1;
      P.atmo = new THREE.Mesh(GEO.lo, new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: ATMO_F, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { uSun: u.uSun, uCenter: u.uCenter, uAtmo: u.uAtmo, uAxis: u.uAxis, uR: { value: p.R * .995 }, uRa: { value: p.R * ra }, uAir: { value: p.air * 1.4 }, uTime: uTime, uAurora: u.uAurora, tD: u.tD } }));
      P.atmo.scale.setScalar(ra); P.atmo.renderOrder = 1; P.mesh.add(P.atmo); show(P.atmo, "atmo");
      if (p.ring) {
        P.ringTex = keep(new THREE.DataTexture(ringData(p.ring), 256, 1, THREE.RGBAFormat)); P.ringTex.magFilter = P.ringTex.minFilter = THREE.LinearFilter; P.ringTex.needsUpdate = true; u.tRing.value = P.ringTex; u.uRing.value.set(p.ring.inner, p.ring.outer, 1, 1);
        P.ring = new THREE.Mesh(GEO.ring, new THREE.ShaderMaterial({ vertexShader: RING_V, fragmentShader: RING_F, transparent: true, side: THREE.DoubleSide, depthWrite: false,
          uniforms: { tRing: { value: P.ringTex }, uSun: u.uSun, uCenter: u.uCenter, uRingN: u.uRingN, uR: { value: p.R }, uLife: { value: 0 }, uFillK: { value: 1 }, uRR: { value: new THREE.Vector2(p.R * p.ring.inner, p.R * p.ring.outer) } } }));
        P.ring.renderOrder = 2; P.ring.frustumCulled = false; P.tilt.add(P.ring); show(P.ring, "ring");
      }
      P.line = new THREE.LineLoop(GEO.orbit, new THREE.ShaderMaterial({ vertexShader: ORBIT_V, fragmentShader: ORBIT_F, transparent: true, depthWrite: false, uniforms: { uHead: { value: 0 }, uBase: { value: .12 }, uTrail: { value: .5 }, uCol: { value: new THREE.Vector3(.55, .68, 1) } } }));
      P.line.frustumCulled = false; P.orbit.add(P.line); show(P.line, "orbit");
      P.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: new THREE.Color(p.atmo[0] * .6 + .4, p.atmo[1] * .6 + .35, p.atmo[2] * .5 + .2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      P.aura.scale.set(p.R * 5.2, p.R * 5.2, 1); P.aura.renderOrder = 0; P.aura.visible = false; P.pivot.add(P.aura);
      P.base = buildSet(P, BASE, false, function (set) { if (P.base !== set) { freeSet(set); return; } if (!P.hi || !P.hi.ready) useSet(P, set); P.built = true; kick(1600); progress(); });
      return P;
    }
    function freePlanet(P) {
      freeSet(P.base); freeSet(P.hi); P.base = P.hi = null; var k = hiOrder.indexOf(P); if (k >= 0) hiOrder.splice(k, 1);
      scene.remove(P.orbit); P.mat.dispose(); P.atmo.material.dispose(); P.line.material.dispose(); P.aura.material.dispose(); if (P.ring) { P.ring.material.dispose(); unkeep(P.ringTex); } unkeep(P.dataTex);
      stageQ = stageQ.filter(function (s) { return s.obj !== P.mesh && s.obj !== P.atmo && s.obj !== P.line && s.obj !== P.ring; });
    }
    /* the planet's data picture (regions and their state): sent again only when a state or the choice changed, two planets a frame at most */
    function syncData(P) {
      if (!P.reg || !P.data) return;
      if (P.dataArr !== P.data) {
        if (!P.dataTex || P.dataTex.image.width !== P.reg.W || P.dataTex.image.height !== P.reg.H) { unkeep(P.dataTex); P.dataTex = keep(new THREE.DataTexture(P.data, P.reg.W, P.reg.H, THREE.RGBAFormat)); P.dataTex.magFilter = P.dataTex.minFilter = THREE.LinearFilter; P.dataTex.wrapS = THREE.RepeatWrapping; P.dataTex.wrapT = THREE.ClampToEdgeWrapping; P.mat.uniforms.tD.value = P.dataTex; }
        else P.dataTex.image.data = P.data;
        P.dataArr = P.data; P.dataVer = -2;
      }
      if (P.dataVer !== P.ver) { if (dataLeft <= 0) { kick(120); return; } dataLeft--; P.dataVer = P.ver; P.dataTex.needsUpdate = true; kick(); }
    }
    /* things that follow the planet's mastery as a whole: air, rings, aura, moons, aurora, the colour of its orbit */
    function applyState(P) {
      var p = P.p, s = P.s, lit = clamp((s.lit || 0) / 100, 0, 1), n = s.n || 0, started = n ? (s.started || 0) / n : 0, strong = n ? (s.green || 0) / n : 0, weak = s.weak > 0;
      P.atmo.material.uniforms.uAir.value = p.air * (0.6 + 0.6 * Math.max(lit, started * .5)) * 1.4;
      if (P.ring) { P.ring.material.uniforms.uLife.value = Math.max(lit, started * .4); P.fillTo = .12 + .88 * strong; }
      P.auraTo = s.full ? .34 : 0; P.aurTo = s.aurora || 0; P.line.material.uniforms.uCol.value.set(weak ? .95 : .55, weak ? .5 : .68, weak ? .42 : 1);
      var want = Math.min(8, s.moonN || 0), r, base = p.ring ? p.ring.outer * 1.16 : 1.65;
      while (P.moons.length > want) { var old = P.moons.pop(); P.tilt.remove(old.piv); stageQ = stageQ.filter(function (x) { return x.obj !== old.mesh; }); }
      while (P.moons.length < want) {
        var k = P.moons.length; r = rng((p.seed + 31 * (k + 1)) >>> 0);
        var mn = { r: p.R * (.05 + r() * .045) * (p.type === 1 ? .75 : 1), dist: p.R * (base + k * .3 + r() * .1), speed: (.24 + r() * .14) / (1 + k * .32), phase: r() * TAU, incl: (r() - .5) * .6 };
        var piv = new THREE.Group(); piv.rotation.set(mn.incl, mn.phase, 0); var mesh = new THREE.Mesh(GEO.moon, moonMat); mesh.scale.setScalar(mn.r); mesh.position.set(mn.dist, 0, 0); mesh.rotation.y = mn.phase * 3; piv.add(mesh); P.tilt.add(piv); show(mesh, "moon");
        P.moons.push({ piv: piv, mesh: mesh, mn: mn });
      }
      kick();
    }
    /* one planet's news from the page: how the student is doing, and (when they changed) its region map and data picture */
    var LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    function plan(m) {
      var P = recs[m.key]; if (!P) return;
      if (m.state) P.s = m.state;
      if (m.reg) { P.reg = m.reg; P.data = null; }
      if (m.life && P.reg) {
        /* the data picture: red = how alive the region is, green = weak, blue = border, alpha = the chosen region */
        var rg = P.reg, n = rg.ids.length, ids = rg.ids, ed = rg.edge, L = m.life, Wk = m.weak, sel = m.sel, k, o, id, d = P.data;
        if (!d || d.length !== n * 4) d = P.data = new Uint8Array(n * 4);
        if (LITTLE && d.byteOffset % 4 === 0) {              /* one write for each point instead of four */
          var d32 = new Uint32Array(d.buffer, d.byteOffset, n), pk = new Uint32Array(Math.max(1, L.length)); for (k = 0; k < pk.length; k++) pk[k] = (L[k] | (Wk[k] << 8) | (k === sel ? 0xff000000 : 0)) >>> 0;
          for (k = 0; k < n; k++) d32[k] = pk[ids[k]] | (ed[k] << 16);
        } else for (k = 0, o = 0; k < n; k++, o += 4) { id = ids[k]; d[o] = L[id]; d[o + 1] = Wk[id]; d[o + 2] = ed[k]; d[o + 3] = id === sel ? 255 : 0; }
        P.ver = m.ver;
      }
      applyState(P);
    }
    function syncPlanets() {
      var keepK = {};
      planets = model.map(function (p, i) {
        var P = recs[p.key]; keepK[p.key] = 1;
        if (!P) P = recs[p.key] = makePlanet(p, p.key); P.p = p; P.i = i;
        P.orbit.rotation.set(Math.sin(p.node) * p.incl, 0, Math.cos(p.node) * p.incl); P.tilt.rotation.set(p.tilt * Math.cos(p.node * 3), 0, p.tilt * Math.sin(p.node * 3)); P.line.scale.setScalar(p.orbit);
        return P;
      });
      Object.keys(recs).forEach(function (k) { if (!keepK[k]) { freePlanet(recs[k]); delete recs[k]; } });
      progress();
    }
    function builtN() { var n = 0; planets.forEach(function (P) { if (P.built) n++; }); return n; }
    function progress() { emit("progress", builtN(), planets.length); }

    /* ---- the comet (flashcards due another look): a bright head and a tail of fading points, on a long tilted path ---- */
    var cometG = new THREE.Group(), cometHead = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: 0xcfeaff, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending })), cometPos = new THREE.Vector3(), cometOn = false, cometT = .08;
    var cometTail = (function () {
      var N = 46, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N);
      for (var i = 0; i < N; i++) { var k = 1 - i / N; col[i * 3] = .55 * k * k; col[i * 3 + 1] = .8 * k * k; col[i * 3 + 2] = 1 * k * k; size[i] = 1.2 + 3.4 * k; ph[i] = i / N; }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3)); g.setAttribute("aSize", new THREE.BufferAttribute(size, 1)); g.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      var p = new THREE.Points(g, starMat); p.frustumCulled = false; return p;
    })();
    cometHead.renderOrder = 6; cometTail.renderOrder = 6; cometG.add(cometHead); cometG.add(cometTail); cometG.visible = false; scene.add(cometG);
    function cometAt(t, out) { var a = extent * 1.05 + 3, b = extent * .55 + 2.5, e = t * TAU, x = Math.cos(e) * a + a * .3, z = Math.sin(e) * b, y = Math.sin(e + .7) * extent * .16 + 1.4; return out.set(x * .93 - z * .36, y, x * .36 + z * .93); }
    function updateComet(dt) {
      var want = !!(comet && comet.n > 0); if (want !== cometOn) { cometOn = want; cometG.visible = want; } if (!want) return;
      if (!reduced) cometT = (cometT + dt * .011) % 1; cometAt(cometT, cometPos); cometHead.position.copy(cometPos); var s = 1.1 + extent * .035; cometHead.scale.set(s, s, 1);
      /* the tail points away from the star */
      var arr = cometTail.geometry.attributes.position.array, dx = cometPos.x, dy = cometPos.y, dz = cometPos.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, len = 2.4 + extent * .16; dx /= l; dy /= l; dz /= l;
      for (var i = 0; i < 46; i++) { var k = i / 46, w = k * k * .5; arr[i * 3] = cometPos.x + dx * len * k + Math.sin(i * 12.9898) * w; arr[i * 3 + 1] = cometPos.y + dy * len * k + Math.sin(i * 78.233) * w; arr[i * 3 + 2] = cometPos.z + dz * len * k + Math.sin(i * 37.719) * w; }
      cometTail.geometry.attributes.position.needsUpdate = true;
    }

    /* ---- the probe: a point of light that flies to a region and lands ---- */
    var probeS = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: 0x9ff4ff, transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })), probe = null;
    probeS.visible = false; probeS.renderOrder = 9; scene.add(probeS);
    function landAt(P, c) { if (reduced) return; P.mat.uniforms.uPulseAt.value.set(c[0], c[1], c[2]); P.pulse = 1; kick(3200); }      /* the spreading ring is motion: not shown with reduced motion */
    function updateProbe(dt) {
      if (!probe) return; var P = probe.P; if (planets.indexOf(P) < 0) { probeS.visible = false; emit("landed", probe.token); probe = null; return; }
      probe.t = Math.min(1, probe.t + dt / probe.dur); var e = ease(probe.t), c = probe.c;
      wv.set(c[0], c[1], c[2]).multiplyScalar(1.02); P.mesh.localToWorld(wv);
      /* from just in front of the camera, down and to the side, on a curve to the region */
      pv.set(.55, -.42, -1.6).applyQuaternion(camera.quaternion).multiplyScalar(cam.dist * .22).add(camera.position);
      probeS.position.lerpVectors(pv, wv, e); probeS.position.y += Math.sin(PI * e) * P.p.R * .5;
      var s = P.p.R * (.3 - .22 * e) * (1 + .15 * Math.sin(T * 30)); probeS.scale.set(s, s, 1); probeS.visible = true; kick(200);
      if (probe.t >= 1) { probeS.visible = false; var tk = probe.token; landAt(P, c); probe = null; emit("landed", tk); }
    }

    /* ---- camera ---- */
    var W = 1, H = 1, inset = { right: 0, bottom: 0, top: 0 }, ofs = { x: 0, y: 0 }, tanV = Math.tan(18 * PI / 180);
    var cam = { yaw: .55, pitch: .4, dist: 80, tgt: new THREE.Vector3() }, goalDist = 80, vel = { yaw: 0, pitch: 0 }, foc = -1, selT = -1, fly = null, idleAt = 0, userSys = false, userFoc = false, zIn = null, zOut = null;
    function avail() { return { w: Math.max(120, W - inset.right), h: Math.max(120, H - inset.bottom - inset.top) }; }
    function small() { return W < 640; }
    function sysPitch() { return small() ? .5 : .4; }
    /* computers and tablets see the whole system; a phone starts closer (the planets would be dots) and can pinch out to see it all */
    function sysFit() { var a = avail(), Rm = extent + .8, p = sysPitch(), dh = Rm * H / (tanV * a.w * .95), dv = Rm * (Math.sin(p) + .14) * H / (tanV * a.h * .92); return Math.max(dh, dv); }
    function sysDist() { return sysFit() * (small() ? (model.length > 4 ? .72 : 1) : .86); }
    function sysMax() { return sysFit() * 1.1; }
    function reff(P) { return P.p.R * (P.p.ring ? P.p.ring.outer * .66 : 1); }
    function focusDist(P) { var a = avail(), px = .6 * Math.min(a.w, a.h) / 2; return reff(P) * (H / 2) / (tanV * px); }
    function limits() { var P = planets[foc]; return P ? [P.p.R * 2.0, reff(P) * 11] : [SUN_R * 5, sysMax()]; }
    function clampDist(d) { var l = limits(); return clamp(d, l[0], l[1]); }
    function clampPitch(p) { return foc >= 0 ? clamp(p, -1.25, 1.25) : clamp(p, .06, 1.45); }
    function startFly(to, yaw, pitch, dist, dur) {
      if (!dur) { cam.yaw = yaw; cam.pitch = pitch; cam.dist = goalDist = dist; fly = null; if (to >= 0) cam.tgt.copy(planets[to].pos); else cam.tgt.set(0, 0, 0); vel.yaw = vel.pitch = 0; kick(); return; }
      fly = { t: 0, dur: dur, to: to, from: cam.tgt.clone(), y0: cam.yaw, y1: cam.yaw + wrapPi(yaw - cam.yaw), p0: cam.pitch, p1: pitch, d0: cam.dist, d1: dist, user: false }; goalDist = dist; vel.yaw = vel.pitch = 0; kick();
    }
    var wq = new THREE.Quaternion(), wv = new THREE.Vector3(), pv = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
    function touchHi(P) {      /* the sharper surface of a planet in focus; the last two stay, older ones are let go */
      if (!HI) return; var k = hiOrder.indexOf(P); if (k >= 0) hiOrder.splice(k, 1); hiOrder.push(P);
      if (!P.hi) P.hi = buildSet(P, HI, true, function (s) { if (P.hi !== s) { freeSet(s); return; } useSet(P, s); });
      while (hiOrder.length > 2) { var old = hiOrder.shift(); if (old.hi) { var h = old.hi; old.hi = null; if (old.base && old.base.ready) useSet(old, old.base); freeSet(h); } }
    }
    function focus(i, instant) {
      var prev = planets[foc]; foc = planets[i] ? i : -1; selT = -1; userFoc = false; var P = planets[foc]; if (P) P.lastAng = null;
      if (prev && prev !== P) { prev.spinTo = null; prev.hand = 0; }
      var dur;
      if (P) {
        updateWorld(); var sx2 = -P.pos.x, sz2 = -P.pos.z, a = Math.atan2(sx2, sz2) + .95, pt = .2;            /* stand to one side of the sunlit face */
        if (P.p.ring) { /* look at the rings from their sunlit side */
          P.tilt.getWorldQuaternion(wq); wv.set(0, 1, 0).applyQuaternion(wq); var sl = Math.sqrt(sx2 * sx2 + sz2 * sz2) || 1, sd = (sx2 * wv.x + sz2 * wv.z) / sl;
          pt = .34; var up = Math.cos(pt) * (Math.sin(a) * wv.x + Math.cos(a) * wv.z) + Math.sin(pt) * wv.y, dn = Math.cos(pt) * (Math.sin(a) * wv.x + Math.cos(a) * wv.z) - Math.sin(pt) * wv.y;
          if (Math.abs(sd) > .04 && up * sd < 0 && dn * sd > 0) pt = -pt;
        }
        dur = (instant || reduced) ? 0 : 1.9; startFly(foc, a, pt, focusDist(P), dur); touchHi(P);
        if (P.base && P.base.job) P.base.job.pri(1);
      } else { dur = (instant || reduced) ? 0 : 1.7; startFly(-1, cam.yaw, sysPitch(), sysDist(), dur); userSys = false; }
      idleAt = performance.now() + 2500; kick(2600);
    }
    function select(ti, turn) {
      var P = planets[foc]; selT = ti; if (!P) return; kick();
      if (ti < 0 || !P.reg || !P.reg.cen[ti]) { P.spinTo = null; return; }
      if (turn === false) { P.spinTo = { hold: true }; return; }
      /* turn the planet (not the camera) so the region faces the student, and keep it there */
      updateWorld(); var c = P.reg.cen[ti];
      P.tilt.getWorldQuaternion(tmpQ); tmpQ.invert(); tmpV.copy(camera.position).sub(P.pos).normalize().applyQuaternion(tmpQ);
      var want = Math.atan2(tmpV.x, tmpV.z) - Math.atan2(c[0], c[2]), cur = P.mesh.rotation.y, to = cur + wrapPi(want - cur);
      P.spinTo = { from: cur, to: to, t: 0, dur: reduced ? 0 : .9 }; P.handV = 0; if (reduced) { P.mesh.rotation.y = to; P.spinTo = { hold: true }; }
      var lat = Math.asin(clamp(c[1], -1, 1)); if (!reduced) fly = { t: 0, dur: .9, to: foc, from: cam.tgt.clone(), y0: cam.yaw, y1: cam.yaw, p0: cam.pitch, p1: clamp(lat * .75, -.8, .8), d0: cam.dist, d1: cam.dist, user: false }; else cam.pitch = clamp(lat * .75, -.8, .8);
    }

    /* ---- size, pause ---- */
    function resize() {
      if (W < 2 || H < 2) return;
      renderer.setPixelRatio(Math.max(.4, q.pr * scale)); renderer.setSize(W, H, false); camera.aspect = W / H; starMat.uniforms.uPx.value = renderer.getPixelRatio() * (coarse ? .85 : 1) * (W > 1500 ? 1.15 : 1) * (scale < 1 ? 1.25 : 1);
      if (!fly && foc < 0 && !userSys) { cam.dist = goalDist = sysDist(); cam.pitch = sysPitch(); }
      goalDist = clampDist(goalDist); kick();
    }
    function wake() { if (bound && !lost && !raf && !hidden && visible) { lastDraw = 0; raf = env.raf(frame); } }
    function sleep() { if (raf) env.caf(raf); raf = 0; }
    /* keep drawing at full speed for a while (milliseconds). Without it the loop falls back to the slow, resting rate. */
    function kick(ms) { var t = performance.now() + (reduced ? 60 : (ms || 900)); if (t > activeUntil) activeUntil = t; if (!raf) wake(); }      /* with reduced motion nothing eases, so a few frames are enough */

    /* ---- pointer, wheel, pick: the page sends what the student's hand does (positions inside the picture) ---- */
    var pts = {}, np = 0, drag = null, pinch = null, ray = new THREE.Vector3(), ro3 = new THREE.Vector3(), hoverI = -1, kbHover = -1, hoverT = -1;
    function setRay(x, y) { ray.set(x / W * 2 - 1, -(y / H) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize(); ro3.copy(camera.position); }
    function hit(c, R) { var ox = c.x - ro3.x, oy = c.y - ro3.y, oz = c.z - ro3.z, tc = ox * ray.x + oy * ray.y + oz * ray.z; if (tc < 0) return -1; var d2 = ox * ox + oy * oy + oz * oz - tc * tc; if (d2 > R * R) return -1; return tc - Math.sqrt(R * R - d2); }
    function pickAt(x, y, minPx) {
      setRay(x, y); var best = -1, bt = 1e9;
      planets.forEach(function (P, i) { var d = P.pos.distanceTo(camera.position), R = Math.max(reff(P) * (i === foc ? 1 : 1.12), i === foc ? 0 : d * tanV * minPx / (H / 2)); var t = hit(P.pos, R); if (t >= 0 && t < bt) { bt = t; best = i; } });
      return best;
    }
    function cometHit(x, y, minPx) { if (!cometOn || foc >= 0) return false; setRay(x, y); var d = cometPos.distanceTo(camera.position); return hit(cometPos, Math.max(1.2, d * tanV * minPx / (H / 2))) >= 0; }
    /* which region of the planet in focus is under this point of the picture (-1 = none) */
    function regionAt(x, y) {
      var P = planets[foc]; if (!P || !P.reg) return -1; setRay(x, y); var t = hit(P.pos, P.p.R); if (t < 0) return -1;
      tmpV2.copy(ray).multiplyScalar(t).add(ro3); P.mesh.worldToLocal(tmpV2).normalize(); var rg = P.reg;
      var v = 1 - Math.acos(clamp(tmpV2.y, -1, 1)) / PI, u = Math.atan2(tmpV2.z, -tmpV2.x) / TAU; if (u < 0) u += 1;
      return rg.ids[Math.min(rg.H - 1, (v * rg.H) | 0) * rg.W + Math.min(rg.W - 1, (u * rg.W) | 0)];
    }
    function tap(x, y, type) {
      if (cometHit(x, y, type === "mouse" ? 14 : 26) && pickAt(x, y, 4) < 0) { emit("comet"); return; }
      var i = pickAt(x, y, type === "mouse" ? 12 : 24); if (i < 0) return;
      if (i !== foc) { emit("pick", i); return; }
      var id = regionAt(x, y); if (id >= 0) emit("pickTopic", i, id);
    }
    function pdist() { var k = Object.keys(pts); if (k.length < 2) return 1; var a = pts[k[0]], b = pts[k[1]]; return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)); }
    function noTip() { if (hoverT !== -1) { hoverT = -1; emit("hoverTopic", -1, -1, 0, 0); } }
    function input(m) {
      if (!bound) return; var p, k;
      if (m.k === "down") {
        pts[m.id] = { x: m.x, y: m.y }; np = Object.keys(pts).length;
        if (np === 1) {
          /* a drag that starts on the planet in focus turns the planet itself; anywhere else it moves the camera */
          var onP = false; if (foc >= 0 && planets[foc]) { setRay(m.x, m.y); onP = hit(planets[foc].pos, planets[foc].p.R) >= 0; }
          drag = { x: m.x, y: m.y, t: performance.now(), moved: 0, type: m.pt, spin: onP }; vel.yaw = vel.pitch = 0; if (onP) { planets[foc].handV = 0; planets[foc].hand = 1; }
        } else if (np === 2) { pinch = { d: pdist(), d0: goalDist }; drag = null; }
        noTip(); kick();
      } else if (m.k === "move") {
        p = pts[m.id];
        if (!p) {                                            /* the mouse moving with no button down: what is under it */
          if (m.pt !== "mouse") return; var h = ready ? pickAt(m.x, m.y, 10) : -1, overC = h < 0 && cometHit(m.x, m.y, 14), ht = -1;
          if (h === foc && foc >= 0) ht = regionAt(m.x, m.y);
          if (ht !== hoverT || ht >= 0) { hoverT = ht; emit("hoverTopic", foc, ht, m.x, m.y); }
          if (h === foc) h = -1; if (overC) h = -2;
          if (h !== hoverI) { hoverI = h; emit("hover", h); kick(200); }
          return;
        }
        var dx = m.x - p.x, dy = m.y - p.y; p.x = m.x; p.y = m.y;
        if (pinch && np >= 2) { goalDist = clampDist(pinch.d0 * pinch.d / pdist()); if (fly) fly.d1 = goalDist; if (foc < 0) userSys = true; else userFoc = true; }
        else if (drag) {
          drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved < 4) return;
          k = (foc >= 0 ? 2.6 : 2.2) / Math.max(320, Math.min(W, H));
          if (drag.spin && planets[foc]) { var P = planets[foc], ks = 1.15 / Math.max(40, P.p.R / (P.pos.distanceTo(camera.position) || 1) * (H / 2) / tanV); P.mesh.rotation.y += dx * ks; P.handV = dx * ks; P.hand = 1; if (P.spinTo && !P.spinTo.hold) P.spinTo = { hold: true }; cam.pitch = clampPitch(cam.pitch + dy * k * .7); if (fly) fly.user = true; }
          else { cam.yaw -= dx * k * 1.25; cam.pitch = clampPitch(cam.pitch + dy * k); vel.yaw = -dx * k * 1.25; vel.pitch = dy * k; if (fly) fly.user = true; if (foc < 0) userSys = true; }
        }
        kick();
      } else if (m.k === "up" || m.k === "cancel") {
        p = pts[m.id]; if (!p) return; delete pts[m.id]; np = Object.keys(pts).length;
        if (drag && m.k === "up" && drag.moved < 8 && performance.now() - drag.t < 600) { vel.yaw = vel.pitch = 0; if (planets[foc]) planets[foc].handV = 0; tap(p.x, p.y, drag.type); }
        if (np < 2) pinch = null; if (np === 0) { if (drag && drag.spin && planets[foc]) planets[foc].handAt = performance.now(); drag = null; } else if (np === 1) { k = Object.keys(pts)[0]; drag = { x: pts[k].x, y: pts[k].y, t: 0, moved: 99, type: "touch", spin: false }; }
        idleAt = performance.now() + 4000; kick(1500);
      } else if (m.k === "leave") { if (hoverI !== -1) { hoverI = -1; emit("hover", -1); } noTip(); }
      else if (m.k === "wheel") { var f = Math.exp(clamp(m.dy, -260, 260) * .0016), nd = clampDist(goalDist * f); goalDist = nd; if (fly) fly.d1 = nd; if (foc < 0) userSys = true; else userFoc = true; idleAt = performance.now() + 4000; kick(); }
    }
    function gone() { if (lost) return; lost = true; sleep(); emit("fail"); }
    if (canvas.addEventListener) canvas.addEventListener("webglcontextlost", function (e) { if (e && e.preventDefault) e.preventDefault(); gone(); });

    /* ---- per frame ---- */
    var Pl = [], Mk = [], sunInfo = { x: 0, y: 0, r: 0 }, msAvg = 16, cpuAvg = 2, lastWasDraw = false;
    function updateWorld() {
      planets.forEach(function (P) { var p = P.p; P.ang = p.phase + sim * p.omega + (p.wob || 0) * Math.sin(sim * (p.wobF || 0) + (p.wobP || 0)); P.pivot.position.set(Math.cos(P.ang) * p.orbit, 0, Math.sin(P.ang) * p.orbit); });
      scene.updateMatrixWorld(true);
      planets.forEach(function (P) { P.pivot.getWorldPosition(P.pos); });
    }
    function update(dt) {
      var now = performance.now(), i; dataLeft = 2;
      planets.forEach(function (P) {
        var p = P.p, held = !!P.spinTo || P.hand > 0, target = held ? 0 : 1; P.spinV += (target - P.spinV) * Math.min(1, dt * 3);
        if (P.spinTo && !P.spinTo.hold) { var s = P.spinTo; s.t = Math.min(1, s.t + dt / Math.max(.001, s.dur)); P.mesh.rotation.y = s.from + (s.to - s.from) * ease(s.t); if (s.t >= 1) P.spinTo = { hold: true }; kick(120); }
        else {
          /* a turn by hand keeps going for a moment, then the planet's own slow spin comes back */
          if (P.hand > 0 && !(drag && drag.spin && planets[foc] === P)) { if (Math.abs(P.handV) > 2e-4 && !reduced) { P.mesh.rotation.y += P.handV; P.handV *= Math.pow(.02, dt); kick(120); } else { P.handV = 0; if (now - (P.handAt || 0) > 2500) P.hand = 0; } }
          if (!reduced) P.mesh.rotation.y += dt * p.spinS * P.spinV;
        }
        if (!reduced) P.moons.forEach(function (m) { m.piv.rotation.y += dt * m.mn.speed; m.mesh.rotation.y += dt * .1; });
        syncData(P);
      });
      updateWorld();
      /* while a planet is in focus the camera goes round the star with it, so the sunlight stays where it was */
      if (foc >= 0 && !reduced) { var F0 = planets[foc]; if (F0.lastAng != null && F0.lastFoc === foc) cam.yaw -= F0.ang - F0.lastAng; F0.lastAng = F0.ang; F0.lastFoc = foc; }
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur); var e = ease(fly.t), to = fly.to >= 0 && planets[fly.to] ? planets[fly.to].pos : wv.set(0, 0, 0);
        cam.tgt.lerpVectors(fly.from, to, e);
        if (!fly.user) { cam.yaw = fly.y0 + (fly.y1 - fly.y0) * e; cam.pitch = fly.p0 + (fly.p1 - fly.p0) * e; }
        cam.dist = Math.exp(Math.log(fly.d0) + (Math.log(fly.d1) - Math.log(fly.d0)) * e) * (1 + .1 * Math.sin(PI * e) * (fly.to >= 0 && fly.d0 > fly.d1 * 2 ? 1 : 0));
        if (fly.t >= 1) { goalDist = fly.d1; fly = null; idleAt = now + 2500; } kick(200);
      } else {
        if (foc >= 0 && planets[foc]) cam.tgt.copy(planets[foc].pos); else cam.tgt.multiplyScalar(Math.max(0, 1 - dt * 4));
        if (!drag && !pinch) {
          if (reduced) vel.yaw = vel.pitch = 0;
          if (Math.abs(vel.yaw) > 1e-4 || Math.abs(vel.pitch) > 1e-4) { cam.yaw += vel.yaw; cam.pitch = clampPitch(cam.pitch + vel.pitch); var dk = Math.pow(.0025, dt); vel.yaw *= dk; vel.pitch *= dk; kick(120); }
          else if (!reduced && now > idleAt) cam.yaw += dt * (foc >= 0 ? .012 : .028);
        }
        var dd = goalDist - cam.dist; if (Math.abs(dd) > 1e-4 * cam.dist) { cam.dist += dd * (reduced ? 1 : Math.min(1, dt * 7)); kick(120); }
      }
      /* the picture's centre moves aside for the panel */
      var ox = inset.right / 2, oy = (inset.bottom - inset.top) / 2, kx = Math.min(1, dt * 6); ofs.x += (ox - ofs.x) * (reduced ? 1 : kx); ofs.y += (oy - ofs.y) * (reduced ? 1 : kx);
      if (Math.abs(ox - ofs.x) > .3 || Math.abs(oy - ofs.y) > .3) kick(120);
      camera.setViewOffset(W, H, ofs.x, ofs.y, W, H);
      var cp = Math.cos(cam.pitch); camera.position.set(cam.tgt.x + cam.dist * cp * Math.sin(cam.yaw), cam.tgt.y + cam.dist * Math.sin(cam.pitch), cam.tgt.z + cam.dist * cp * Math.cos(cam.yaw)); camera.lookAt(cam.tgt); camera.updateMatrixWorld(true);
      skyMesh.position.copy(camera.position); corona.lookAt(camera.position); halo.lookAt(camera.position);
      if (skyOn && skyFade < 1) { skyFade = Math.min(1, skyFade + (reduced ? 1 : dt * .9)); skyMat.color.setScalar(skyFade); kick(120); }
      if (uFlare.value > 0) { uFlare.value = Math.max(0, uFlare.value - dt * .5); halo.material.opacity = .13 + uFlare.value * .22; kick(120); }
      for (i = 0; i < planets.length; i++) {
        var P = planets[i], p = P.p, u = P.mat.uniforms, f = i === foc ? 1 : 0, k6 = Math.min(1, dt * 6);
        u.uSun.value.copy(P.pos).multiplyScalar(-1).normalize(); u.uCenter.value.copy(P.pos);
        P.tilt.getWorldQuaternion(wq); u.uAxis.value.set(0, 1, 0).applyQuaternion(wq); u.uRingN.value.copy(u.uAxis.value);
        if (!reduced) u.uCloudRot.value = (T * .0016 * (1 + (p.seed % 7) * .1)) % 1;
        P.focusK += (f - P.focusK) * (reduced ? 1 : Math.min(1, dt * 3)); if (Math.abs(f - P.focusK) > .01) kick(120); u.uFocus.value = P.focusK;
        var hi = f === 1 || P.focusK > .04; if (hi !== P.isHi) { P.isHi = hi; P.mesh.geometry = hi ? GEO.hi : GEO.lo; P.atmo.geometry = hi ? GEO.hi : GEO.lo; } u.uFill.value = .34 * (1 - P.focusK) + .03;
        u.uDetail.value = (p.type === 1 ? .35 : 1) * q.detail * (uGrain.value === tHalf ? 0 : 1);
        if (P.built && P.born < 1) { P.born = Math.min(1, P.born + (reduced ? 1 : dt * .8)); u.uBorn.value = P.born * P.born * (3 - 2 * P.born); kick(120); }
        if (P.pulse > 0) { P.pulse = Math.max(0, P.pulse - dt * (reduced ? 1.2 : .42)); u.uPulse.value = P.pulse; kick(120); }
        var a0 = u.uAurora.value, a1 = P.aurTo || 0; if (Math.abs(a1 - a0) > .003) { u.uAurora.value = a0 + (a1 - a0) * (reduced ? 1 : Math.min(1, dt * 2.6)); kick(120); }
        if (P.ring) { var fk = P.ring.material.uniforms.uFillK, ft = P.fillTo == null ? 1 : P.fillTo; if (Math.abs(ft - fk.value) > .002) { fk.value += (ft - fk.value) * (reduced ? 1 : Math.min(1, dt * 1.2)); kick(120); } u.uRing.value.w = fk.value; }
        P.line.material.uniforms.uHead.value = ((P.ang / TAU) % 1 + 1) % 1;
        var hot = (i === hoverI || i === kbHover || i === foc) ? 1 : 0, lb = P.line.material.uniforms.uBase, lbT = foc >= 0 ? (f ? .2 : .05) : hot ? .34 : .13; if (Math.abs(lbT - lb.value) > .004) { lb.value += (lbT - lb.value) * k6; kick(120); }
        P.line.material.uniforms.uTrail.value = foc >= 0 ? (f ? .35 : .12) : .5;
        var ao = P.aura.material.opacity, at = (P.auraTo || 0) * (reduced ? 1 : .86 + .14 * Math.sin(T * .9 + i)); P.aura.material.opacity = ao + (at - ao) * Math.min(1, dt * 2); P.aura.visible = P.aura.material.opacity > .004;
      }
      updateComet(dt); updateProbe(dt);
      /* tell the page whether the wheel can still zoom (at the end of the zoom the page scrolls instead) */
      var lm = limits(), ci = goalDist > lm[0] * 1.002, co = goalDist < lm[1] * .998; if (ci !== zIn || co !== zOut) { zIn = ci; zOut = co; emit("zoom", ci, co); }
    }
    function labels() {
      var i, k = (H / 2) / tanV, cd0 = camera.position.length(), P2 = [], out = null;
      pv.set(0, 0, 0).project(camera); sunInfo.x = (pv.x * .5 + .5) * W; sunInfo.y = (-pv.y * .5 + .5) * H; sunInfo.r = pv.z < 1 && pv.z > -1 ? SUN_R / (cd0 || 1) * k : 0;
      for (i = 0; i < planets.length; i++) {
        var P = planets[i]; pv.copy(P.pos).project(camera); var d = P.pos.distanceTo(camera.position), a = {};
        a.x = (pv.x * .5 + .5) * W; a.y = (-pv.y * .5 + .5) * H; a.r = P.p.R / d * k * (P.p.ring ? 1.25 : 1.05); a.on = pv.z < 1 && pv.z > -1; a.fade = clamp((a.r - 2.2) / 3, 0, 1);
        a.behind = d > cd0 && Math.hypot(a.x - sunInfo.x, a.y - sunInfo.y) < sunInfo.r * 1.02 + a.r * .5;      /* hidden by the star */
        P2.push(a);
      }
      var F = planets[foc];
      if (F && F.reg && F.s.n && (!fly || fly.t > .55)) {
        var cen = F.reg.cen, n = F.s.n, cd = F.pos.distanceTo(camera.position), hz = F.p.R / cd, fade = fly ? clamp((fly.t - .55) / .35, 0, 1) : 1; out = []; pv.copy(F.pos).project(camera); var cx = (pv.x * .5 + .5) * W;
        for (i = 0; i < n; i++) {
          var c = cen[i], m = {}; out.push(m); if (!c) { m.vis = 0; m.x = m.y = 0; m.cx = cx; continue; } wv.set(c[0] * 1.01, c[1] * 1.01, c[2] * 1.01); F.mesh.localToWorld(wv);
          var nx = wv.x - F.pos.x, ny = wv.y - F.pos.y, nz = wv.z - F.pos.z, nl = Math.sqrt(nx * nx + ny * ny + nz * nz), vx = camera.position.x - F.pos.x, vy = camera.position.y - F.pos.y, vz = camera.position.z - F.pos.z;
          var facing = (nx * vx + ny * vy + nz * vz) / (nl * cd); pv.copy(wv).project(camera);
          m.x = (pv.x * .5 + .5) * W; m.y = (-pv.y * .5 + .5) * H; m.cx = cx; m.vis = clamp((facing - hz - .06) / .2, 0, 1) * fade;
        }
      }
      var cm = null; if (cometOn && foc < 0) { pv.copy(cometPos).project(camera); if (pv.z < 1 && pv.z > -1) cm = { x: (pv.x * .5 + .5) * W, y: (-pv.y * .5 + .5) * H }; }
      emit("place", P2, out, W, H, { x: sunInfo.x, y: sunInfo.y, r: sunInfo.r }, cm);
    }
    /* Automatic quality. It starts light and steps up only after a run of smooth frames; slow frames step it down and
       mark that step as the limit. Chosen by hand: High is left alone, Low may still drop its size when it must. */
    function applyStep(byAuto) {
      var was = level; scale = soft ? (auto ? .5 : stepI >= 3 ? 1 : .6) : steps[stepI]; level = stepI >= 3 ? "high" : "low"; q = Q(); stars.geometry.setDrawRange(0, Math.min(q.stars, stars.geometry.attributes.position.count)); resize(); tune.n = tune.sum = tune.slow = 0; tune.skip = 14;
      if (was !== level) emit("quality", level, !!byAuto);
    }
    function tuneFrame(dtms, clean) {
      if (tune.done || soft || reduced) return; if (tune.skip > 0) { tune.skip--; return; } if (!clean || dtms > 250) return;
      tune.n++; tune.sum += dtms; if (dtms > 34) tune.slow++; if (tune.n < 40) return;
      var avg = tune.sum / tune.n, slow = tune.slow; tune.n = tune.sum = tune.slow = 0; if (tune.log.length < 24) tune.log.push([stepI, Math.round(avg * 10) / 10, slow, drawn]);
      if (avg > 30 || slow > 16) { tune.ceil = Math.max(0, stepI - 1); tune.downs++; if (stepI > 0) { stepI--; applyStep(true); } }
      else if (avg < 21 && slow <= 4) { if (stepI < stepMax && stepI < tune.ceil) { stepI++; tune.ups++; applyStep(true); } }
      else if (++tune.neutral >= 2) tune.ceil = Math.min(tune.ceil, stepI);
      if (stepI >= stepMax || stepI >= tune.ceil) tune.done = true;
    }
    function frame(now) {
      raf = 0; if (!bound || lost) return; if (hidden || !visible) return;         /* nothing at all while hidden or off screen; wake() starts it again */
      if (gl.isContextLost()) { gone(); return; }
      raf = env.raf(frame); frames++;
      var f0 = performance.now(), busy = upQ.length > 0 || stageQ.length > 0, tuning = !tune.done && !soft && !reduced && now < tune.until;
      var active = busy || !!fly || np > 0 || !!probe || now < activeUntil || tuning || !ready;
      if (!active) { if (reduced) { lastWasDraw = false; return; } if (now - lastDraw < q.idle - 4) { lastWasDraw = false; return; } }
      var dtms = lastDraw ? now - lastDraw : 16, dt = Math.min(.1, Math.max(0, dtms / 1000)); lastDraw = now;
      if (busy) { stageStep(); uploadStep(); }
      if (!reduced) { T += dt; sim += dt; uTime.value = T; }
      if (lastWasDraw) { msAvg += (dtms - msAvg) * .08; tuneFrame(dtms, !busy && active); } lastWasDraw = true;
      var c0 = performance.now(); update(dt); renderer.setRenderTarget(null); renderer.render(scene, camera); drawn++; labels(); var c1 = performance.now(); cpuAvg += (c1 - c0 - cpuAvg) * .05;
      if (c1 - f0 > worst.frame) worst.frame = c1 - f0;
      if (!ready) { ready = true; emit("ready"); }
      if (f0 < infoUntil && f0 - infoAt > 180) sendInfo(0);
    }
    function intro() {
      var d = sysDist(), p = sysPitch(); userSys = false;
      if (reduced) { startFly(-1, .55, p, d, 0); return; }
      cam.yaw = -.25; cam.pitch = p + .32; cam.dist = d * 1.9; cam.tgt.set(0, 0, 0); goalDist = d; fly = { t: 0, dur: 3.2, to: -1, from: new THREE.Vector3(), y0: cam.yaw, y1: .55, p0: cam.pitch, p1: p, d0: cam.dist, d1: d, user: false }; idleAt = performance.now() + 5000;
    }
    function setQuality(lv) {
      if (lv !== "high" && lv !== "low") return; auto = false;
      if (lv === "high") { stepI = stepMax = 3; tune.done = true; } else { stepMax = 2; stepI = Math.min(stepI, 2); if (stepI < 1) stepI = 1; tune.done = false; tune.ceil = 9; tune.neutral = 0; tune.until = performance.now() + 9000; }
      level = ""; applyStep(false); kick();
    }
    function setModel(ps, ext, c) {
      model = ps || []; extent = ext || 12; comet = c || null; if (foc >= model.length) { foc = -1; selT = -1; } syncPlanets();
      if (foc < 0 && !userSys) { goalDist = sysDist(); if (fly && fly.to < 0) fly.d1 = goalDist; } goalDist = clampDist(goalDist); kick(1500);
    }

    /* ---- shown on the page / not shown (kept) ---- */
    function bind(b) {
      var first = !everBound; everBound = true;
      model = b.model || []; extent = b.extent || 12; reduced = !!b.reduced; comet = b.comet || null; bound = true; dpr = b.dpr || 1; W = b.w || 1; H = b.h || 1; hidden = !!b.hidden; visible = true;
      starMat.uniforms.uTw.value = reduced ? 0 : 1;
      foc = -1; selT = -1; fly = null; probe = null; probeS.visible = false; drag = null; pinch = null; pts = {}; np = 0; hoverI = kbHover = -1; hoverT = -1; userSys = false; vel.yaw = vel.pitch = 0; inset = { right: 0, bottom: 0, top: 0 }; zIn = zOut = null;
      if (first) {
        var want = b.quality; auto = want !== "high" && want !== "low";
        if (want === "high") { stepI = stepMax = 3; tune.done = true; } else if (want === "low") { stepI = 1; stepMax = 2; } else { stepI = 0; stepMax = 3; }
        level = ""; applyStep(false);
      } else emit("quality", level, false);
      planets.forEach(function (P) { P.spinTo = null; P.hand = 0; P.focusK = 0; });
      askShared(); syncPlanets(); resize(); updateWorld();
      if (first) intro(); else { cam.tgt.set(0, 0, 0); cam.dist = goalDist = sysDist(); cam.pitch = sysPitch(); idleAt = performance.now() + 1500; }
      if (!tune.done) tune.until = performance.now() + 9000;
      activeUntil = 0; lastDraw = 0; lastWasDraw = false; ready = false; kick(1200);
    }
    function unbind() { if (!bound) return; bound = false; sleep(); pts = {}; np = 0; drag = null; pinch = null; if (probe) { emit("landed", probe.token); probe = null; } probeS.visible = false; ready = false; }
    function dispose() {
      unbind(); dead = true; if (skyJob) skyJob.cancel(); grainJobs.forEach(function (j) { j.cancel(); });
      Object.keys(recs).forEach(function (k) { freePlanet(recs[k]); }); recs = {}; planets = []; upQ = []; stageQ = [];
      scene.traverse(function (ob) { if (ob.geometry) ob.geometry.dispose(); if (ob.material) ob.material.dispose(); });
      Object.keys(GEO).forEach(function (k) { GEO[k].dispose(); }); moonMat.dispose(); texs.slice().forEach(function (t) { t.dispose(); }); texs = [];
      try { renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss(); } catch (e) { }
    }
    function sendInfo(token) {
      var mem = renderer.info.memory; infoAt = performance.now();
      emit("info", token, { mode: "3d", ready: ready, bound: bound, built: planets.length > 0 && builtN() === planets.length, builtN: builtN(), frames: frames, drawn: drawn, running: !!raf, hidden: hidden, visible: visible, ms: Math.round(msAvg * 10) / 10, cpu: Math.round(cpuAvg * 100) / 100, fps: Math.round(1000 / Math.max(1, msAvg)), scale: Math.round(scale * 100) / 100, level: level, auto: auto, soft: soft, step: stepI, tuned: tune.done, ups: tune.ups, downs: tune.downs, tuneLog: tune.log,
        pr: renderer.getPixelRatio(), focus: foc, sel: selT, flying: !!fly, uploads: upQ.length, staged: stageQ.length, uploaded: uploadsDone, textures: mem.textures, geometries: mem.geometries, programs: (renderer.info.programs || []).length, kept: texs.length, worst: { upload: Math.round(worst.upload * 10) / 10, frame: Math.round(worst.frame * 10) / 10 },
        cam: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, x: camera.position.x, y: camera.position.y, z: camera.position.z }, tex: BASE, focusTex: HI, stars: q.stars, size: [W, H], sky: skyOn, comet: cometOn, sun: { x: sunInfo.x, y: sunInfo.y, r: sunInfo.r }, flare: uFlare.value, probe: !!probe, idle: q.idle,
        planets: planets.map(function (P) { return { x: P.pos.x, y: P.pos.y, z: P.pos.z, built: P.built, hi: !!(P.hi && P.hi.ready), spin: P.mesh.rotation.y, moons: P.moons.length, aurora: P.mat.uniforms.uAurora.value, fill: P.ring ? P.ring.material.uniforms.uFillK.value : null, pulse: P.pulse, born: P.born, data: !!P.dataTex }; }) });
    }
    /* things the page may ask for by name */
    var CMD = {
      hover: function (i) { kbHover = i; kick(300); }, redraw: function () { kick(); }, quality: setQuality, focus: focus, select: select,
      inset: function (x) { inset = { right: x.right || 0, bottom: x.bottom || 0, top: x.top || 0 }; if (foc < 0 && !userSys) { goalDist = sysDist(); if (fly && fly.to < 0) fly.d1 = goalDist; } else if (foc >= 0 && planets[foc] && !userFoc) { goalDist = focusDist(planets[foc]); if (fly && fly.to === foc) fly.d1 = goalDist; } goalDist = clampDist(goalDist); kick(); },
      comet: function (c) { comet = c || null; kick(); },
      zoom: function (f) { goalDist = clampDist(goalDist * f); if (fly) fly.d1 = goalDist; if (foc < 0) userSys = true; else userFoc = true; idleAt = performance.now() + 4000; kick(); },
      /* keyboard: turn the view (or the planet in focus) by small steps */
      turn: function (dx, dy) { var P = planets[foc]; if (P) { P.mesh.rotation.y += dx * .22; P.hand = 1; P.handV = 0; P.handAt = performance.now(); if (P.spinTo && !P.spinTo.hold) P.spinTo = { hold: true }; cam.pitch = clampPitch(cam.pitch + dy * .12); } else { cam.yaw += dx * .16; cam.pitch = clampPitch(cam.pitch + dy * .1); userSys = true; } if (fly) fly.user = true; idleAt = performance.now() + 6000; kick(); },
      flare: function () { if (reduced) return; uFlare.value = 1; kick(2400); },
      /* fly a probe to a region of the planet in focus; "landed" is sent back when it is down */
      launch: function (ti, token) { var P = planets[foc], c = P && P.reg && P.reg.cen[ti]; if (!bound || !P || !c) { emit("landed", token); return; } if (reduced) { landAt(P, c); emit("landed", token); return; } probe = { P: P, c: c, t: 0, dur: 1.5, token: token }; kick(1800); },
      pulse: function (ti) { var P = planets[foc], c = P && P.reg && P.reg.cen[ti]; if (P && c) landAt(P, c); },
      /* a still picture of what is on the screen now, with two lines of words at the bottom */
      photo: function (token, t1, t2) {
        if (!bound || lost) { emit("photo", token, null); return; }
        try {
          update(0); renderer.setRenderTarget(null); renderer.render(scene, camera);
          var w = canvas.width, h = canvas.height, c = env.canvas2d(w, h), g = c.getContext("2d"), fs = Math.max(12, Math.round(w / 48));
          g.drawImage(canvas, 0, 0);
          var gr = g.createLinearGradient(0, h - fs * 5.5, 0, h); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.78)"); g.fillStyle = gr; g.fillRect(0, h - fs * 5.5, w, fs * 5.5);
          g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.font = "700 " + Math.round(fs * 1.3) + "px system-ui,-apple-system,Segoe UI,sans-serif"; g.fillText(String(t1 || ""), fs, h - fs * 2.1, w - fs * 2);
          g.fillStyle = "rgba(255,255,255,.8)"; g.font = "500 " + Math.round(fs * .82) + "px system-ui,-apple-system,Segoe UI,sans-serif"; g.fillText(String(t2 || ""), fs, h - fs * .9, w - fs * 2);
          env.toBlob(c, function (blob) { emit("photo", token, blob || null, w, h); });
        } catch (e) { emit("photo", token, null); }
      },
      /* for the tests: draw one frame and read back the colours of a small box (CSS pixels from the picture's top left) */
      probe: function (token, x, y, w, h) {
        if (!ready || !bound || lost) { emit("probe", token, null); return; } update(0); renderer.setRenderTarget(null); renderer.render(scene, camera);
        var pr = renderer.getPixelRatio(), bw = Math.max(1, Math.round(w * pr)), bh = Math.max(1, Math.round(h * pr)), buf = new Uint8Array(bw * bh * 4), r = 0, g = 0, b = 0, mx = 0, n = bw * bh;
        gl.readPixels(Math.round(x * pr), Math.round((H - y - h) * pr), bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (var i = 0; i < n; i++) { var R = buf[i * 4], G = buf[i * 4 + 1], B = buf[i * 4 + 2]; r += R; g += G; b += B; var l = .3 * R + .59 * G + .11 * B; if (l > mx) mx = l; }
        emit("probe", token, { r: r / n, g: g / n, b: b / n, max: mx, n: n });
      },
      info: function (token) { infoUntil = performance.now() + 3000; sendInfo(token || 0); },
      /* for the tests: the graphics card drops the picture */
      lose: function () { try { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch (e) { } }
    };
    function recv(m) {
      var t = m.t;
      if (t === "in") input(m);
      else if (t === "cmd") { var f = CMD[m.n]; if (f) f.apply(null, m.a || []); }
      else if (t === "plan") plan(m);
      else if (t === "forged") { var w = fwait[m.id]; if (w) { delete fwait[m.id]; if (m.ok) w.ok(m.out); else w.no(); } }
      else if (t === "size") { if (m.w === W && m.h === H && (m.dpr || 1) === dpr) return; dpr = m.dpr || 1; W = m.w; H = m.h; q = Q(); resize(); }
      else if (t === "vis") { visible = !!m.visible; hidden = !!m.hidden; if (hidden || !visible) sleep(); else wake(); }
      else if (t === "model") setModel(m.model, m.extent, m.comet);
      else if (t === "bind") bind(m);
      else if (t === "unbind") unbind();
      else if (t === "dispose") dispose();
    }
    return { recv: recv, soft: soft };
  }

  /* ============================================================ THE PAGE'S SIDE OF THE ENGINE
     One engine is kept while the site is open. Where the browser can, it lives in its own worker and draws on an
     OffscreenCanvas, so nothing the graphics card does can ever make the page wait. Otherwise the same code runs on the
     page (then three.js is loaded here, and new shader programs and textures are still fed in one small step a frame). */
  var ENG = null, COUNT = { engines: 0, attaches: 0, freed: 0, fallbacks: 0 };
  function specOf(p) { return { key: p.ref + "|" + p.seed + "|" + p.kind, skey: surfKey(p, 0), R: p.R, type: p.type, pal: p.pal, atmo: p.atmo, light: p.light, clouds: p.clouds, spec: p.spec, bump: p.bump, air: p.air, P: p.P, Q: p.Q, sv: p.sv, tilt: p.tilt, spinS: p.spinS, ring: p.ring, seed: p.seed, orbit: p.orbit, phase: p.phase, omega: p.omega, wob: p.wob, wobF: p.wobF, wobP: p.wobP, incl: p.incl, node: p.node }; }
  function stateOf(p) { return { lit: p.lit, n: p.T.length, started: p.started, green: p.counts.green, weak: p.weak.length, full: !!p.full, moonN: p.moonN, aurora: p.aurora }; }

  function makeProxy(o) {
    var canvas = null, worker = null, eng = null, mode = "", booted = false, dead = false, lostFlag = false, linked = false;
    var hooks = {}, model = [], extent = 12, comet = null, stage = null, host = null, bound = false, sent = {}, byKey = {}, jobs = {}, cbs = {}, cbN = 0;
    var mirror = { ready: false, level: "low", canIn: true, canOut: true }, snap = null, infoAsk = 0, io = null, ro = null, offs = [], held = 0, lastHover = 0, hoverMsg = null, hoverTimer = 0, wheelAt = 0, wheelPage = false, visible = true, quality = "auto", reduced = false;
    var flags = { coarse: !!o.coarse, lowMem: !!(navigator.deviceMemory && navigator.deviceMemory <= 2), dpr: window.devicePixelRatio || 1, notSoft: !!window.EV_UNIVERSE_NOTSOFT };
    COUNT.engines++;

    function send(m, tr) { if (dead) return; if (mode === "worker") { try { worker.postMessage(m, tr || []); } catch (e) { if (typeof console !== "undefined") console.error(e); } } else if (eng) eng.recv(m); }
    function cmd(n) { send({ t: "cmd", n: n, a: Array.prototype.slice.call(arguments, 1) }); }
    /* what the engine tells the page */
    function onMsg(m) {
      if (dead) return;
      if (m.t === "ev") {
        var n = m.n, a = m.a;
        if (n === "place") { if (bound && hooks.place) hooks.place(a[0], a[1], a[2], a[3], a[4], a[5]); }
        else if (n === "info") { snap = a[1]; var w = cbs[a[0]]; if (w) { delete cbs[a[0]]; w(snap); } }
        else if (n === "ready") { mirror.ready = true; if (bound && hooks.ready) hooks.ready(); }
        else if (n === "quality") { mirror.level = a[0]; if (bound && hooks.quality) hooks.quality(a[0], a[1]); }
        else if (n === "zoom") { mirror.canIn = a[0]; mirror.canOut = a[1]; }
        else if (n === "landed" || n === "probe") { var f = cbs[a[0]]; if (f) { delete cbs[a[0]]; f(a[1]); } }
        else if (n === "photo") { var g = cbs[a[0]]; if (g) { delete cbs[a[0]]; g(a[1], a[2], a[3]); } }
        else if (n === "fail") { lostFlag = true; var h = hooks; if (bound && h.fail) h.fail(); else release(); }
        else if (bound && hooks[n]) hooks[n](a[0], a[1], a[2], a[3]);
      }
      else if (m.t === "forge") {
        /* the engine wants something made: the forge makes it (or finds it), the arrays are handed straight on */
        var opt = m.opt || {}, id = m.id, h2 = FORGE.request(m.kind, m.spec, { pri: opt.pri, key: opt.key, detail: opt.detail, rid: linked && opt.direct ? id : 0 }); jobs[id] = h2;
        h2.promise.then(function (out) {
          delete jobs[id]; if (dead) return;
          if (out.alb) { var p = byKey[opt.tag]; if (p && !opt.detail) { p.alb = out.alb; if (bound && hooks.surface) hooks.surface(model.indexOf(p)); } }
          if (out.direct) return;                             /* the forge handed the arrays to the engine's worker itself */
          if (out.alb) out = { S: out.S, M: out.M, C: out.C, w: out.w, h: out.h };
          var tr = []; if (mode === "worker") for (var k in out) if (out[k] && out[k].buffer) tr.push(out[k].buffer);
          send({ t: "forged", id: id, ok: true, out: out }, tr);
        }, function () { delete jobs[id]; send({ t: "forged", id: id, ok: false }); });
      }
      else if (m.t === "forgeCancel") { if (jobs[m.id]) { jobs[m.id].cancel(); delete jobs[m.id]; } }
      else if (m.t === "forgePri") { if (jobs[m.id]) jobs[m.id].pri(m.pri); }
      else if (m.t === "boot") { if (m.ok) booted = true; else toMain(); }
    }

    /* ---- where the engine runs ---- */
    function newCanvas() {
      var c = document.createElement("canvas"); c.className = "uvGL"; c.setAttribute("aria-hidden", "true");
      c.addEventListener("pointerdown", function (e) {
        if (!bound) return; if (e.button !== undefined && e.button > 0) return; try { c.setPointerCapture(e.pointerId); } catch (x) { }
        var r = c.getBoundingClientRect(); held++; send({ t: "in", k: "down", id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, pt: e.pointerType }); if (hooks.drag) hooks.drag(true);
      });
      c.addEventListener("pointermove", function (e) {
        if (!bound) return;
        var r = c.getBoundingClientRect(), msg = { t: "in", k: "move", id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, pt: e.pointerType };
        if (!held) {                                          /* the mouse just passing over: about 14 times a second is enough, and the last place always counts */
          if (e.pointerType !== "mouse") return; var now = performance.now();
          if (now - lastHover < 70) { hoverMsg = msg; if (!hoverTimer) hoverTimer = setTimeout(function () { hoverTimer = 0; lastHover = performance.now(); if (bound && hoverMsg && !held) send(hoverMsg); hoverMsg = null; }, 72 - (now - lastHover)); return; }
          lastHover = now; hoverMsg = null;
        }
        send(msg);
      });
      function up(e) { if (!held) return; held = Math.max(0, held - 1); try { c.releasePointerCapture(e.pointerId); } catch (x) { } var r = c.getBoundingClientRect(); send({ t: "in", k: e.type === "pointerup" ? "up" : "cancel", id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }); if (!held && bound && hooks.drag) hooks.drag(false); }
      c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
      c.addEventListener("pointerleave", function (e) { if (bound && e.pointerType === "mouse") send({ t: "in", k: "leave" }); });
      c.addEventListener("wheel", function (e) {
        if (!bound || wheelPage) return;                                          /* the student is scrolling the page, not zooming */
        var dy = e.deltaY * (e.deltaMode === 1 ? 18 : 1); if (dy > 0 ? !mirror.canOut : !mirror.canIn) return;     /* at the end of the zoom: let the page scroll */
        e.preventDefault(); send({ t: "in", k: "wheel", dy: dy });
      }, { passive: false });
      return c;
    }
    function startMain() {
      var env = { THREE: window.THREE, canvas: canvas, flags: flags, worker: false, post: function (m) { onMsg(m); }, raf: function (f) { return requestAnimationFrame(f); }, caf: function (i) { cancelAnimationFrame(i); },
        probeCanvas: function () { return document.createElement("canvas"); }, canvas2d: function (w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }, toBlob: function (c, cb) { c.toBlob(cb, "image/png"); } };
      try { eng = engineCode(env); } catch (e) { if (typeof console !== "undefined") console.error(e); eng = null; }
      if (!eng) return false; mode = "main"; booted = true; return true;
    }
    /* the worker could not draw (an older browser): the same engine on the page, with a fresh canvas */
    function toMain() {
      if (dead || mode === "main") return; COUNT.fallbacks++;
      if (worker) { try { worker.terminate(); } catch (e) { } worker = null; } mode = ""; linked = false;
      var old = canvas; canvas = newCanvas(); if (old && old.parentNode) old.parentNode.replaceChild(canvas, old);
      var go = function () { if (dead) return; if (!window.THREE || !startMain()) { fail(); return; } sent = {}; if (bound) bindNow(); };
      if (window.THREE) go(); else if (o.loadThree) o.loadThree().then(go, fail); else fail();
    }
    function fail() { if (dead) return; lostFlag = true; var h = hooks; if (bound && h.fail) h.fail(); else release(); }
    function startWorker() {
      try {
        var three = new URL(o.three || "vendor/three-r128.min.js", document.baseURI).href, off = canvas.transferControlToOffscreen();
        var src = "var E=null,EC=" + engineCode.toString() + ";self.onmessage=function(e){var m=e.data;if(m.t==='init'){if(m.port)m.port.onmessage=function(v){if(E)E.recv(v.data);};try{if(!self.requestAnimationFrame)throw 0;importScripts(m.three);E=EC({THREE:self.THREE,canvas:m.canvas,flags:m.flags,worker:true,post:function(x,t){self.postMessage(x,t||[]);},raf:function(f){return self.requestAnimationFrame(f);},caf:function(i){self.cancelAnimationFrame(i);},probeCanvas:function(){return new OffscreenCanvas(1,1);},canvas2d:function(w,h){return new OffscreenCanvas(w,h);},toBlob:function(c,cb){c.convertToBlob({type:'image/png'}).then(cb,function(){cb(null);});}});}catch(x){E=null;}self.postMessage({t:'boot',ok:!!E});}else if(E)E.recv(m);};";
        var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
        worker = new Worker(url); mode = "worker";
        worker.onmessage = function (e) { onMsg(e.data); };
        worker.onerror = function (e) { try { e.preventDefault(); } catch (x) { } if (!booted) toMain(); else fail(); };
        /* a line straight from the forge's worker to this one, so a planet's big arrays never pass through the page */
        var ch = null; try { if (typeof MessageChannel !== "undefined" && FORGE.stats().mode !== "local" && !window.EV_UNIVERSE_NOWORKER) ch = new MessageChannel(); } catch (e) { ch = null; }
        if (ch) { worker.postMessage({ t: "init", canvas: off, flags: flags, three: three, port: ch.port2 }, [off, ch.port2]); FORGE.link(ch.port1); linked = FORGE.stats().mode === "worker"; }
        else worker.postMessage({ t: "init", canvas: off, flags: flags, three: three }, [off]);
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 5000);
        return true;
      } catch (e) { if (worker) { try { worker.terminate(); } catch (x) { } } worker = null; mode = ""; return false; }
    }
    canvas = newCanvas();
    var canWorker = !window.EV_UNIVERSE_MAINGL && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && !!canvas.transferControlToOffscreen;
    if (!(canWorker && startWorker())) {
      canvas = newCanvas();                                  /* a canvas that was handed to a worker cannot be used here */
      if (window.THREE) { if (!startMain()) return null; }
      else if (o.loadThree) { COUNT.fallbacks++; o.loadThree().then(function () { if (dead) return; if (!startMain()) { fail(); return; } if (bound) bindNow(); }, fail); }
      else return null;
    }

    /* ---- one planet's news for the engine: its state always, its map and data picture only when they changed ---- */
    function pushPlan(p) {
      var key = p.ref + "|" + p.seed + "|" + p.kind, s = sent[key] || (sent[key] = { reg: "", ver: -1 }), m = { t: "plan", key: key, state: stateOf(p) };
      if (p.reg) {
        if (s.reg !== p.regSig) { s.reg = p.regSig; m.reg = { W: p.reg.W, H: p.reg.H, ids: p.reg.ids, edge: p.reg.edge, cen: p.reg.cen }; s.ver = -1; }
        if (s.ver !== p.dataVer) { s.ver = p.dataVer; m.life = p.lifeB; m.weak = p.weakB; m.sel = p.sel == null ? -1 : p.sel; m.ver = p.dataVer; }
      }
      send(m);
    }
    function specs() { byKey = {}; var keep = {}; var out = model.map(function (p) { var s = specOf(p); byKey[s.key] = p; keep[s.key] = 1; return s; }); Object.keys(sent).forEach(function (k) { if (!keep[k]) delete sent[k]; }); return out; }
    function size() { var w = stage.clientWidth, h = stage.clientHeight; if (w && h) send({ t: "size", w: w, h: h, dpr: window.devicePixelRatio || 1 }); }
    function onVis() { send({ t: "vis", visible: visible, hidden: document.hidden }); }
    function wheelWatch(e) { var now = performance.now(); if (now - wheelAt > 350) wheelPage = e.target !== canvas; wheelAt = now; }
    function bindNow() {
      mirror.ready = false; held = 0;
      send({ t: "bind", quality: quality, reduced: reduced, w: stage.clientWidth || 1, h: stage.clientHeight || 1, dpr: window.devicePixelRatio || 1, hidden: document.hidden, model: specs(), extent: extent, comet: comet });
      model.forEach(pushPlan);
    }
    function bind(b) {
      COUNT.attaches++; unbind();
      stage = b.stage; host = b.host; hooks = b.hooks || {}; model = b.planets || []; extent = b.extent || 12; comet = b.comet || null; quality = b.quality; reduced = !!b.reduced; bound = true; visible = true;
      host.innerHTML = ""; host.appendChild(canvas);
      if ("IntersectionObserver" in window) { io = new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; onVis(); }); io.observe(stage); }
      if ("ResizeObserver" in window) { ro = new ResizeObserver(size); ro.observe(stage); } else { window.addEventListener("resize", size); offs.push(function () { window.removeEventListener("resize", size); }); }
      document.addEventListener("visibilitychange", onVis); offs.push(function () { document.removeEventListener("visibilitychange", onVis); });
      window.addEventListener("wheel", wheelWatch, { passive: true, capture: true }); offs.push(function () { window.removeEventListener("wheel", wheelWatch, { passive: true, capture: true }); });
      if (booted || mode === "worker") bindNow();
    }
    /* leaving the page: everything is kept, nothing runs */
    function unbind() {
      if (!bound) return; bound = false; send({ t: "unbind" });
      offs.forEach(function (f) { try { f(); } catch (e) { } }); offs = []; if (io) io.disconnect(); if (ro) ro.disconnect(); io = ro = null;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      Object.keys(cbs).forEach(function (k) { var f = cbs[k]; delete cbs[k]; try { f(null); } catch (e) { } });
      hooks = {}; stage = host = null; held = 0; mirror.ready = false; if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; } hoverMsg = null;
    }
    function dispose() {
      if (dead) return; unbind(); send({ t: "dispose" }); dead = true; Object.keys(jobs).forEach(function (k) { jobs[k].cancel(); }); jobs = {};
      if (worker) { try { worker.terminate(); } catch (e) { } worker = null; } eng = null; if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas); COUNT.freed++;
    }
    function token(fn) { var t = ++cbN; cbs[t] = fn; return t; }

    /* what the page may do with the scene while it is shown */
    var view = {
      quality: function () { return mirror.level; }, setQuality: function (lv) { quality = lv; cmd("quality", lv); },
      hover: function (i) { cmd("hover", i); }, redraw: function () { cmd("redraw"); }, setInset: function (x) { cmd("inset", x); },
      focus: function (i, instant) { cmd("focus", i, !!instant); }, select: function (ti, turn) { cmd("select", ti, turn); },
      refresh: function (i) { var p = model[i]; if (p) pushPlan(p); },
      setComet: function (c) { comet = c || null; cmd("comet", comet); },
      /* the planets' numbers have arrived, or the list changed: the engine makes what is new and keeps the rest */
      setModel: function (ps, ext, c) { model = ps || []; extent = ext || 12; comet = c || null; send({ t: "model", model: specs(), extent: extent, comet: comet }); model.forEach(pushPlan); },
      zoom: function (f) { cmd("zoom", f); }, turn: function (dx, dy) { cmd("turn", dx, dy); }, flare: function () { cmd("flare"); },
      launch: function (ti, cb) { cmd("launch", ti, token(function () { if (cb) cb(); })); }, pulse: function (ti) { cmd("pulse", ti); },
      /* a still picture: cb(blob or null, width, height) */
      photo: function (t1, t2, cb) { cmd("photo", token(cb), t1, t2); },
      /* numbers for the tests. info() is the last report the engine sent (it keeps sending while it is asked); sync() waits for a fresh one */
      info: function () {
        var now = performance.now(); if (now - infoAsk > 150) { infoAsk = now; cmd("info", 0); }
        var s = snap || { mode: "3d", ready: false, built: false, planets: [], uploads: 0, staged: 0, cam: {}, worst: {} }, fs = FORGE.stats(), out = {}; for (var k in s) out[k] = s[k];
        out.thread = mode; out.ready = mirror.ready && !!snap && s.ready; out.forge = fs; out.pending = fs.pending + (s.uploads || 0) + (s.staged || 0); return out;
      },
      sync: function () { return new Promise(function (ok) { cmd("info", token(function () { ok(view.info()); })); }); },
      probe: function (x, y, w, h) { return new Promise(function (ok) { cmd("probe", token(ok), x, y, w, h); }); },
      lose: function () { cmd("lose"); },
      destroy: function () { unbind(); }
    };
    return { view: view, bind: bind, unbind: unbind, dispose: dispose, isLost: function () { return lostFlag; }, isDead: function () { return dead; }, isBound: function () { return bound; }, mode: function () { return mode; } };
  }

  function release(all) { var e = ENG; ENG = null; if (e) try { e.dispose(); } catch (x) { if (window.console) console.error(x); } if (all) FORGE.stop(); }
  /* show the scene in this page. Returns what the page may call, or null when no picture can be started at all. */
  function attach(o) {
    if (ENG && (ENG.isLost() || ENG.isDead())) release();
    if (!ENG) { try { ENG = makeProxy(o); } catch (e) { if (window.console) console.error(e); ENG = null; } if (!ENG) return null; }
    try { ENG.bind(o); } catch (e) { if (window.console) console.error(e); release(); return null; }
    return ENG.view;
  }
  window.EVUniverse3D = {
    forge: FORGE, attach: attach, release: release, surfKey: surfKey, surfSpec: surfSpec,
    /* for the tests: a fresh report from the engine, also while the student is on another page (a promise; null when there is no engine) */
    ask: function () { return ENG ? ENG.view.sync() : Promise.resolve(null); },
    stats: function () { return { engine: !!ENG, bound: !!(ENG && ENG.isBound()), thread: ENG ? ENG.mode() : "", engines: COUNT.engines, attaches: COUNT.attaches, freed: COUNT.freed, fallbacks: COUNT.fallbacks, forge: FORGE.stats() }; }
  };
})();
