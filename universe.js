/* EduVerse · universe.js: "Your Universe" (#universe).

   WHAT IT IS
   Every subject the student chooses is a planet around one star. Every topic of that subject owns a region of the
   planet's surface. The regions change with what the student has learned:
     Not started   dark, bare rock
     Early days    a few dim lights            (a few results so far)
     Getting there patches of life, dim lights
     Strong        the region is alive: colour, cloud, bright lights on the night side
     Needs work    a red, restless glow        (the weak topics; tapping one starts revision on it)
   A planet with every topic Strong gets a soft aura and earns the "World builder" achievement.

   WHERE THE NUMBERS COME FROM
   Nothing is scored here. The topics, their mastery, their confidence and their five states are exactly what
   EV.insights.topics(ref) gives (insights.js: flashcards, answers, ticked notes and open mistakes, recent work counts most).
   "How lit a planet is" = the average of its topics' mastery, where a topic not started counts as 0 and an
   "Early days" topic (only a few results) counts for at most half of its mastery.

   FILES
   universe.js      this file: the page, the model, the panel, the planet list, the subject chooser, the revise window,
                    the 2D version (no WebGL, or WebGL failed) and the small planet pictures. No 3D code.
   universe-3d.js   the WebGL scene. Fetched only when this page is opened (with vendor/three-r128.min.js, through
                    EV.loadThree), never on other pages.

   SAVED ON THE DEVICE   EV.ST.universe = { refs:[subject refs, 1 to 10], q:'auto'|'high'|'low', wb:1 once a planet was fully mastered }
   No server, no Knovo credits, no external requests.

   Public: EV.universe.open() · .refs() · .model() · .info() (numbers used by the tests) */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views || EV.universe) return;
  var V = EV.views, esc = EV.esc;
  function S() { return EV.ST; }
  var DAY = 864e5, MAXP = 10, RW = 512, RH = 256, AW = 256, AH = 128, PI = Math.PI, TAU = PI * 2;
  var STATE = { none: "Not started", early: "Early days", red: "Needs work", amber: "Getting there", green: "Strong" };
  var LOOK = { none: "dark, bare rock", early: "a few dim lights", red: "a red, restless glow", amber: "patches of life", green: "alive and bright" };
  /* the same small shapes the Weak topics page uses, so colour is never the only signal */
  var SHAPE = {
    none: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2.4"/>',
    early: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/>',
    red: '<path d="M8 1.8 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6.2v4M8 11.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    amber: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/>',
    green: '<circle cx="8" cy="8" r="6.2" fill="currentColor"/><path d="M5 8.2l2.2 2.2L11 6" fill="none" stroke="#04140c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  var ICON = {}; Object.keys(SHAPE).forEach(function (k) { ICON[k] = '<svg class="uvIc" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' + SHAPE[k] + '</svg>'; });

  /* ------------------------------------------------------------ small tools */
  function hash32(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function plural(n, w, w2) { return n + " " + (n === 1 ? w : (w2 || w + "s")); }
  function ago(t) { if (!t) return ""; var d = Math.floor((Date.now() - t) / DAY); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 60 ? d + " days ago" : Math.round(d / 30) + " months ago"; }
  function usable(o) { return !!(o && o.s && !o.soon && !/^(ielts|sat|act)\//.test(o.ref)); }
  function coarse() { return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches); }
  function narrow() { return window.innerWidth < 900; }
  function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function hex(h) { return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; }
  function pal(s) { return s.split(" ").map(hex); }
  /* a small hue and brightness change, so two planets of one family never look the same */
  function shift(c, dh, br) {
    var r = c[0], g = c[1], b = c[2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d > 1e-5) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    h = (h + dh + 1) % 1; l = clamp(l * br, 0, 1);
    function f(p, q, t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    if (!s) return [l, l, l];
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)];
  }

  /* ------------------------------------------------------------ the families of planets
     type = which surface the 3D scene builds (0 land and sea · 1 gas bands · 2 ice · 3 craters · 4 desert).
     pal  = six colours whose meaning depends on the type (see universe-3d.js). P and Q are numbers for that surface. */
  var KIND = {
    terran: { name: "Living world", type: 0, R: 1.15, rank: 3, clouds: .95, spec: 1, bump: 1.1, air: 1, P: [.05, .80, 1, 0], Q: [1.35, 1, 1, 0], moons: [1, 1],
      v: { A: { pal: pal("051238 0d4470 3a6420 a08656 6d5e4f eef3fa"), atmo: hex("5a9cff"), light: hex("ffc773") },
           B: { pal: pal("041a33 0f5a68 2a6a35 8f844f 63594a eef5f7"), atmo: hex("4db3f2"), light: hex("ffd18a") } } },
    ocean: { name: "Ocean world", type: 0, R: 1.2, rank: 4, clouds: 1.15, spec: 1.15, bump: 1, air: 1.1, P: [.27, .87, .7, -.2], Q: [1.7, 1.2, 1, 0], moons: [0, 1],
      v: { A: { pal: pal("030f40 0a5a85 36702e cdb880 6a6052 f2f6fb"), atmo: hex("4d9eff"), light: hex("ffd08a") },
           B: { pal: pal("03183a 0c6f7a 3d7a2c d9c489 6e6455 f2f7f8"), atmo: hex("52c2f0"), light: hex("ffe0a0") } } },
    exotic: { name: "Exotic world", type: 0, R: 1.1, rank: 5, clouds: .7, spec: .9, bump: 1.1, air: 1.05, P: [.03, .85, 1.1, .05], Q: [1.5, .8, 1, 0], moons: [0, 2],
      v: { A: { pal: pal("00261f 0d7358 6b2a6b bf8c59 4d384d e6f2e6"), atmo: hex("4df2b3"), light: hex("99ffcc") },
           B: { pal: pal("0a0838 332e8c 8c2e4d cc9980 59404d f2e6f2"), atmo: hex("b380ff"), light: hex("ffb3e6") } } },
    desert: { name: "Desert world", type: 4, R: 1.0, rank: 2, clouds: 0, spec: 0, bump: 1.3, air: .55, P: [22, 1, .88, .6], Q: [1, 0, 1, 0], moons: [0, 2],
      v: { A: { pal: pal("38241a 99522a cc944d e6c794 4d261a f2ede6"), atmo: hex("ffa666"), light: hex("99e6ff") },
           B: { pal: pal("2e1a17 8c3a24 bf6b3d d9a67a 401a14 f2e9e4"), atmo: hex("ff8c5a"), light: hex("a6ecff") } } },
    rocky: { name: "Rocky world", type: 3, R: .85, rank: 1, clouds: 0, spec: 0, bump: 1.5, air: .3, P: [1, 1, .5, 1], Q: [1, 0, 1, 0], moons: [0, 1],
      v: { A: { pal: pal("3d3d42 8c8a85 6b5a4d c7c4bd 000000 000000"), atmo: hex("99aacc"), light: hex("8fe3ff") },
           B: { pal: pal("47261c 9e5a3d 73402e d9a68c 000000 000000"), atmo: hex("e6997a"), light: hex("9be8ff") },
           C: { pal: pal("3a2c24 9a7a52 b06a3a d9c09a 000000 000000"), atmo: hex("d9b380"), light: hex("9be8ff") } } },
    ice: { name: "Ice world", type: 2, R: .95, rank: 8, clouds: 0, spec: .7, bump: 1.2, air: .5, P: [1, .6, .72, .3], Q: [2.2, 0, 1, 0], moons: [0, 1],
      v: { A: { pal: pal("e6edf5 a6bfd9 6b4033 5a7a99 000000 fafcff"), atmo: hex("99ccff"), light: hex("66e0ff") },
           B: { pal: pal("def2f0 8cc7c7 2e4d66 4d8c8c 000000 f7ffff"), atmo: hex("80e6e6"), light: hex("80ffe6") },
           C: { pal: pal("ece6f5 b8a6d9 593a66 7a6699 000000 fcfaff"), atmo: hex("c2a6ff"), light: hex("d9b3ff") } } },
    gas: { name: "Gas giant", type: 1, R: 1.9, rank: 6, clouds: 0, spec: 0, bump: 0, air: .8, P: [9, 1, -.32, .17], Q: [1.2, 1, .5, .35], moons: [1, 2],
      v: { A: { pal: pal("d9bf99 9e6b42 e6d9c2 6b4530 c2452e 73665a"), atmo: hex("ffcc99"), light: hex("b3e6ff") },
           B: { pal: pal("2e59bf 173a8c 6b9ee6 d9e6f7 e6f0ff 1a2e66"), atmo: hex("6699ff"), light: hex("b3f0ff") },
           C: { pal: pal("e6b3cc a66b99 f2d9e6 73477a ffe0b3 59405e"), atmo: hex("ffb3e0"), light: hex("ffe6b3") },
           E: { pal: pal("5ac2a6 2e8073 b3e6d0 1f5a59 f2f2c2 1f4d4d"), atmo: hex("73f2cc"), light: hex("ccfff0") } } },
    ringed: { name: "Ringed giant", type: 1, R: 1.6, rank: 7, clouds: 0, spec: 0, bump: 0, air: .8, P: [12, .65, .3, .09], Q: [2.5, 1, .45, .22], moons: [1, 2], ring: 1,
      v: { D: { pal: pal("e6cc8c c29e5a f2e6c2 99733d f2e0b3 7a664d"), atmo: hex("ffd98c"), light: hex("b3e6ff"), ring: pal("d9c8a6 a68c66") },
           C: { pal: pal("bfa6d9 8c66b3 e0d0f2 5a3d80 f2d9ff 473366"), atmo: hex("c299ff"), light: hex("ffe0b3"), ring: pal("cfc0e6 8f7ab3") } } }
  };
  var RULES = [
    [/further math/i, "gas", "B"], [/additional math/i, "ice", "B"], [/statistic/i, "ice", "C"], [/math/i, "ice", "A"],
    [/physics/i, "ringed", "D"], [/chemistry/i, "exotic", "A"], [/marine/i, "ocean", "A"], [/biology/i, "terran", "A"],
    [/environment/i, "terran", "B"], [/food/i, "terran", "B"], [/geograph/i, "terran", "A"], [/travel/i, "ocean", "B"],
    [/global/i, "terran", "B"], [/pakistan/i, "terran", "B"], [/computer/i, "gas", "B"], [/\bict\b|information/i, "ice", "B"],
    [/account/i, "rocky", "C"], [/business/i, "desert", "A"], [/econom/i, "gas", "A"], [/commerce/i, "desert", "B"],
    [/history/i, "rocky", "B"], [/islamiyat/i, "desert", "A"], [/sociolog/i, "exotic", "B"], [/law/i, "rocky", "A"],
    [/thinking/i, "ice", "C"], [/literature/i, "exotic", "B"], [/english/i, "ocean", "A"], [/urdu/i, "terran", "A"],
    [/media/i, "ringed", "C"], [/\bart\b/i, "gas", "C"], [/psycholog/i, "exotic", "B"], [/design/i, "rocky", "C"]
  ];
  function kindFor(o, seed) {
    var nm = String(o.s.name || "");
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(nm)) return { kind: RULES[i][1], v: RULES[i][2] };
    var ks = Object.keys(KIND), k = ks[seed % ks.length], vs = Object.keys(KIND[k].v); return { kind: k, v: vs[(seed >>> 8) % vs.length] };
  }

  /* ------------------------------------------------------------ noise on the device (for the region shapes and the 2D pictures) */
  var NT = (function () {
    var r = rng(90210), t = new Float32Array(768), p = new Uint8Array(512), a = [], i;
    for (i = 0; i < 768; i++) t[i] = r() * 2 - 1;
    for (i = 0; i < 256; i++) a.push(i);
    for (i = 255; i > 0; i--) { var j = (r() * (i + 1)) | 0, x = a[i]; a[i] = a[j]; a[j] = x; }
    for (i = 0; i < 512; i++) p[i] = a[i & 255];
    return { t: t, p: p };
  })();
  var NO = [0, 0, 0];
  /* value noise with three results at once (about -1 to 1), written into NO */
  function vn3(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, p = NT.p, t = NT.t;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    xi &= 255; yi &= 255; zi &= 255;
    var a = p[xi] + yi, b = p[xi + 1] + yi, aa = p[a] + zi, ab = p[a + 1] + zi, ba = p[b] + zi, bb = p[b + 1] + zi;
    var c000 = p[aa] * 3, c100 = p[ba] * 3, c010 = p[ab] * 3, c110 = p[bb] * 3, c001 = p[aa + 1] * 3, c101 = p[ba + 1] * 3, c011 = p[ab + 1] * 3, c111 = p[bb + 1] * 3;
    for (var k = 0; k < 3; k++) {
      var x00 = t[c000 + k] + (t[c100 + k] - t[c000 + k]) * fx, x10 = t[c010 + k] + (t[c110 + k] - t[c010 + k]) * fx;
      var x01 = t[c001 + k] + (t[c101 + k] - t[c001 + k]) * fx, x11 = t[c011 + k] + (t[c111 + k] - t[c011 + k]) * fx;
      var y0 = x00 + (x10 - x00) * fy, y1 = x01 + (x11 - x01) * fy; NO[k] = y0 + (y1 - y0) * fz;
    }
  }
  function fb(x, y, z) { vn3(x, y, z); var a = NO[0]; vn3(x * 2.1 + 5.3, y * 2.1 + 1.7, z * 2.1 + 9.1); a += NO[0] * .5; vn3(x * 4.3 + 2.2, y * 4.3 + 7.9, z * 4.3 + 3.3); return (a + NO[0] * .25) / 1.75; }

  /* ------------------------------------------------------------ the regions of a planet (one per topic)
     The sphere is split around N well-spread points; the borders are bent with noise so they look like coastlines, not cells.
     ids[v*RW+u] = which topic owns that point (same layout as the 3D sphere's texture), edge = how close a border is. */
  var REG = {};
  function regions(seed, N, sizes) {
    var sig = seed + "|" + N + "|" + sizes.map(function (x) { return Math.round(x); }).join(","), hit = REG[sig]; if (hit) return hit;
    var r = rng(seed ^ 0x9e3779b9), W = RW, H = RH, ids = new Uint8Array(W * H), edge = new Uint8Array(W * H), i, j, k;
    var ax = r() * TAU, ay = Math.acos(2 * r() - 1), az = r() * TAU, ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az);
    var sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N), wt = new Float32Array(N), mx = 1;
    sizes.forEach(function (s) { if (s > mx) mx = s; });
    var ga = PI * (3 - Math.sqrt(5));
    for (i = 0; i < N; i++) {
      var y = 1 - (2 * (i + .5)) / N, rad = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i + (r() - .5) * .5, x = Math.cos(th) * rad, z = Math.sin(th) * rad;
      y += (r() - .5) * .5 / Math.sqrt(N);
      var x1 = x * ca - y * sa, y1 = x * sa + y * ca; x = x1; y = y1;          /* turn about z */
      var y2 = y * cb - z * sb, z2 = y * sb + z * cb; y = y2; z = z2;          /* turn about x */
      var x3 = x * cc + z * sc, z3 = -x * sc + z * cc; x = x3; z = z3;         /* turn about y */
      var l = Math.sqrt(x * x + y * y + z * z) || 1; sx[i] = x / l; sy[i] = y / l; sz[i] = z / l;
      wt[i] = 1 / (.82 + .36 * Math.sqrt((sizes[i] || 1) / mx));               /* a bigger topic gets a slightly bigger region */
    }
    var ox = r() * 40, oy = r() * 40, oz = r() * 40, cxs = new Float64Array(N), cys = new Float64Array(N), czs = new Float64Array(N), area = new Float64Array(N);
    for (j = 0; j < H; j++) {
      var theta = (1 - (j + .5) / H) * PI, st = Math.sin(theta), ct = Math.cos(theta);
      for (i = 0; i < W; i++) {
        var ph = (i + .5) / W * TAU, px = -Math.cos(ph) * st, py = ct, pz = Math.sin(ph) * st;
        vn3(px * 1.9 + ox, py * 1.9 + oy, pz * 1.9 + oz); var wx = px + NO[0] * .26, wy = py + NO[1] * .26, wz = pz + NO[2] * .26;
        vn3(px * 5.3 + oy, py * 5.3 + oz, pz * 5.3 + ox); wx += NO[0] * .09; wy += NO[1] * .09; wz += NO[2] * .09;
        var wl = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz); wx *= wl; wy *= wl; wz *= wl;
        var d1 = 9, d2 = 9, b1 = 0;
        for (k = 0; k < N; k++) { var d = (1 - (wx * sx[k] + wy * sy[k] + wz * sz[k])) * wt[k]; if (d < d1) { d2 = d1; d1 = d; b1 = k; } else if (d < d2) d2 = d; }
        var o = j * W + i; ids[o] = b1;
        edge[o] = N > 1 ? Math.round(255 * (1 - clamp((Math.sqrt(d2) - Math.sqrt(d1)) / .035, 0, 1))) : 0;
        cxs[b1] += px * st; cys[b1] += py * st; czs[b1] += pz * st; area[b1] += st;
      }
    }
    var cen = [], tot = 0; for (k = 0; k < N; k++) tot += area[k];
    for (k = 0; k < N; k++) { var cl = Math.sqrt(cxs[k] * cxs[k] + cys[k] * cys[k] + czs[k] * czs[k]); cen.push(cl > 1e-6 ? [cxs[k] / cl, cys[k] / cl, czs[k] / cl] : [sx[k], sy[k], sz[k]]); }
    var keys = Object.keys(REG); if (keys.length > 24) delete REG[keys[0]];
    return (REG[sig] = { n: N, W: W, H: H, ids: ids, edge: edge, cen: cen, share: Array.prototype.map.call(area, function (a) { return tot ? a / tot : 0; }) });
  }
  function idAt(reg, x, y, z) {
    var v = 1 - Math.acos(clamp(y, -1, 1)) / PI, u = Math.atan2(z, -x) / TAU; if (u < 0) u += 1;
    return reg.ids[Math.min(reg.H - 1, (v * reg.H) | 0) * reg.W + Math.min(reg.W - 1, (u * reg.W) | 0)];
  }

  /* ------------------------------------------------------------ the model: planets and their topics */
  function lifeOf(t) {
    if (!t.count) return 0; var m = clamp((t.mastery || 0) / 100, 0, 1);
    if (t.state === "early") return .16 + .14 * m;
    if (t.state === "red") return .05 + .1 * m;
    if (t.state === "amber") return .36 + .28 * clamp((t.mastery - 40) / 30, 0, 1);
    return .8 + .2 * clamp((t.mastery - 70) / 30, 0, 1);
  }
  function makePlanet(ref) {
    var o = EV.BYREF[ref]; if (!usable(o)) return null;
    var seed = hash32("universe:" + ref), r = rng(seed), k = kindFor(o, seed), K = KIND[k.kind], vr = K.v[k.v] || K.v[Object.keys(K.v)[0]];
    var dh = (r() - .5) * .05, br = .95 + r() * .1, R = K.R * (.92 + r() * .16);
    var p = { ref: ref, o: o, slug: o.slug, name: o.s.name, code: o.s.code || "", icon: o.s.icon || "🪐", level: (o.level && o.level.meta && o.level.meta.short) || (o.level && o.level.title) || "",
      seed: seed, kind: k.kind, kindName: K.name, type: K.type, rank: K.rank, R: R,
      pal: vr.pal.map(function (c) { return shift(c, dh, br); }), atmo: shift(vr.atmo, dh, 1), light: vr.light.slice(),
      clouds: K.clouds, spec: K.spec, bump: K.bump, air: K.air, P: K.P.slice(), Q: K.Q.slice(), sv: [5 + r() * 90, 5 + r() * 90, 5 + r() * 90],
      tilt: (r() - .5) * (K.type === 1 ? .9 : .6), spinS: (K.type === 1 ? .075 : .045) * (.8 + r() * .4), ring: null, moons: [], T: [], data: new Uint8Array(RW * RH * 4), dataVer: 0 };
    if (K.type === 0) { p.P[0] += (r() - .5) * .06; p.Q[0] *= .9 + r() * .2; }
    if (K.type === 1) { p.P[0] = Math.round(p.P[0] + (r() - .5) * 4); p.P[2] = (r() < .5 ? -1 : 1) * (.2 + r() * .25); p.Q[0] = r() * TAU; p.P[3] *= .8 + r() * .5; }
    if (K.ring) { p.ring = { inner: 1.32 + r() * .1, outer: 2.05 + r() * .2, seed: (seed ^ 0x51ed) >>> 0, pal: vr.ring || [[.85, .8, .7], [.6, .55, .45]] }; p.tilt = (r() < .5 ? -1 : 1) * (.32 + r() * .2); }
    var nm = K.moons[0] + Math.floor(r() * (K.moons[1] - K.moons[0] + 1)), base = p.ring ? p.ring.outer * 1.16 : 1.65;
    for (var i = 0; i < nm; i++) p.moons.push({ r: R * (.085 + r() * .07) * (K.type === 1 ? .7 : 1), dist: R * (base + i * .42 + r() * .12), speed: (.22 + r() * .12) / (1 + i * .5), phase: r() * TAU, incl: (r() - .5) * .5, seed: (seed + 31 * (i + 1)) >>> 0 });
    return p;
  }
  /* Inner rocky worlds, living worlds in the middle, giants and ice outside, like a real system.
     The orbits are packed close so the planets are big on the screen. That is safe because every planet goes round the
     star in the same time (each one only speeds up and slows down a little, like on an oval orbit), and neighbours start
     137 degrees apart, so two planets never meet. */
  function layout(ps) {
    ps.sort(function (a, b) { return a.rank - b.rank || (a.seed % 1000) - (b.seed % 1000); });
    var rr = 0;
    ps.forEach(function (p, i) {
      var prev = ps[i - 1]; rr = i ? rr + 1.15 * Math.max(prev.R, p.R) + .4 + (prev.ring || p.ring ? .35 : 0) : 3.9 + p.R; p.orbit = rr; p.idx = i;
      var r = rng(p.seed ^ 0x77aa); p.omega = .02; p.phase = (i * 2.399963 + .6) % TAU; p.wob = .06 + r() * .1; p.wobF = .011 + r() * .012; p.wobP = r() * TAU;
      p.incl = (r() - .5) * .07; p.node = r() * TAU;
    });
    var last = ps[ps.length - 1]; return last ? last.orbit + last.R * (last.ring ? last.ring.outer : 1.2) : 8;
  }
  function topicsOf(p) {
    var T = []; try { T = EV.insights.topics(p.ref) || []; } catch (e) { T = []; }
    p.T = T; var n = T.length, c = { none: 0, early: 0, red: 0, amber: 0, green: 0 }, sum = 0, last = 0;
    p.reg = regions(p.seed, Math.max(1, n), n ? T.map(function (t) { return t.size || 1; }) : [1]);
    p.lifeB = new Uint8Array(Math.max(1, n)); p.weakB = new Uint8Array(Math.max(1, n));
    T.forEach(function (t, i) {
      c[t.state] = (c[t.state] || 0) + 1; sum += !t.count ? 0 : t.state === "early" ? (t.mastery || 0) * Math.min(1, (t.conf || 0) / .3) * .5 : (t.mastery || 0); if (t.last > last) last = t.last;
      p.lifeB[i] = Math.round(255 * lifeOf(t)); p.weakB[i] = t.state === "red" ? 255 : 0;
    });
    p.counts = c; p.lit = n ? Math.round(sum / n) : 0; p.last = last; p.full = n > 0 && c.green === n;
    p.weak = T.filter(function (t) { return t.state === "red"; }).sort(function (a, b) { return a.mastery - b.mastery || b.size - a.size; });
    p.soft = T.filter(function (t) { return t.state === "amber"; }).sort(function (a, b) { return a.mastery - b.mastery || b.size - a.size; });
    p.started = n - c.none; fillData(p, p.sel == null ? -1 : p.sel);
    return p;
  }
  /* the picture the 3D planet reads: red = how alive, green = weak, blue = border, alpha = the chosen region */
  function fillData(p, sel) {
    var d = p.data, ids = p.reg.ids, ed = p.reg.edge, n = ids.length, L = p.lifeB, Wk = p.weakB;
    for (var k = 0, o = 0; k < n; k++, o += 4) { var id = ids[k]; d[o] = L[id]; d[o + 1] = Wk[id]; d[o + 2] = ed[k]; d[o + 3] = id === sel ? 255 : 0; }
    p.sel = sel; p.dataVer++;
  }
  function tIndex(p, tid) { for (var i = 0; i < p.T.length; i++) if (p.T[i].id === tid) return i; return -1; }

  /* ------------------------------------------------------------ which subjects */
  function state() { var st = S(); if (!st.universe || typeof st.universe !== "object") st.universe = { refs: null, q: "auto" }; return st.universe; }
  function allSubjects() { return (EV.SUBJ || []).filter(function (o) { return usable(o) && ((EV.cardsFor(o) || []).length || (EV.notesOf(o) || []).length); }); }
  function chosenRefs() {
    var u = state(), st = S();
    if (!Array.isArray(u.refs)) {
      var out = [], add = function (r) { if (out.length < 6 && out.indexOf(r) < 0 && usable(EV.BYREF[r])) out.push(r); };
      (st.favs || []).forEach(add); try { (EV.insights.used(8) || []).forEach(add); } catch (e) { } (st.recent || []).forEach(add);
      if (!out.length) return [];              /* nothing to go on: the page asks (nothing is saved yet) */
      u.refs = out; EV.save();
    }
    u.refs = u.refs.filter(function (r, i, a) { return usable(EV.BYREF[r]) && a.indexOf(r) === i; }).slice(0, MAXP);
    return u.refs.slice();
  }

  /* ------------------------------------------------------------ pictures drawn without WebGL (planet buttons, the 2D version) */
  function albedo(p) {
    if (p.alb) return p.alb;
    var a = new Uint8Array(AW * AH * 4), c = p.pal, s = p.sv, t = p.type, sea = p.P[0], i, j;
    for (j = 0; j < AH; j++) {
      var th = (1 - (j + .5) / AH) * PI, st = Math.sin(th), y = Math.cos(th);
      for (i = 0; i < AW; i++) {
        var ph = (i + .5) / AW * TAU, x = -Math.cos(ph) * st, z = Math.sin(ph) * st, col, n, m;
        if (t === 1) {
          vn3(x * 1.5 + s[0], y * 3 + s[1], z * 1.5 + s[2]); var v = y + NO[0] * .05; vn3(v * p.P[0] * .55, 1.7, s[0]); n = NO[0]; m = NO[1];
          col = mix3(c[0], c[1], sstep(-.3, .3, n)); col = mix3(col, c[2], sstep(.05, .5, m) * .7); col = mix3(col, c[5], sstep(.62, .98, Math.abs(y)) * .5);
        } else if (t === 0) {
          n = fb(x * p.Q[0] + s[0], y * p.Q[0] + s[1], z * p.Q[0] + s[2]) * 1.15; m = fb(x * 2.2 + s[1], y * 2.2 + s[2], z * 2.2 + s[0]);
          if (n < sea) col = mix3(c[0], c[1], sstep(sea - .45, sea, n)); else { col = mix3(c[2], c[3], sstep(-.05, .4, m)); col = mix3(col, c[4], sstep(.25, .6, n - sea)); }
          col = mix3(col, c[5], sstep(p.P[1], p.P[1] + .08, Math.abs(y) + m * .08));
        } else if (t === 2) {
          n = fb(x * 2.5 + s[0], y * 2.5 + s[1], z * 2.5 + s[2]); vn3(x * 3 + s[2], y * 3 + s[0], z * 3 + s[1]);
          col = mix3(c[0], c[1], sstep(-.3, .3, n)); col = mix3(col, c[2], (1 - sstep(0, .07, Math.abs(NO[0]))) * .7);
        } else if (t === 3) {
          n = fb(x * 1.7 + s[0], y * 1.7 + s[1], z * 1.7 + s[2]); m = fb(x * 6 + s[1], y * 6 + s[2], z * 6 + s[0]);
          col = mix3(c[1], c[0], sstep(-.05, .25, n)); col = mix3(col, c[2], sstep(.1, .5, m) * .5);
        } else {
          n = fb(x * 2 + s[0], y * 2 + s[1], z * 2 + s[2]); m = fb(x * 4 + s[1], y * 4 + s[2], z * 4 + s[0]);
          col = mix3(c[1], c[2], sstep(-.3, .3, n)); col = mix3(col, c[3], sstep(.1, .45, m) * .7); col = mix3(col, c[5], sstep(p.P[2], p.P[2] + .08, Math.abs(y)));
        }
        var o = (j * AW + i) * 4; a[o] = col[0] * 255; a[o + 1] = col[1] * 255; a[o + 2] = col[2] * 255; a[o + 3] = clamp(fb(x * 2.6 + s[2] + 9, y * 2.6 + s[0] + 9, z * 2.6 + s[1] + 9) * .75 + .5, 0, 1) * 255;
      }
    }
    return (p.alb = a);
  }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* one lit ball: px wide canvas, turned by rot (radians), light from the upper left */
  function disc(cv, p, rot, opt) {
    opt = opt || {}; var n = cv.width, g = cv.getContext("2d"); if (!g) return;
    var img = g.createImageData(n, n), d = img.data, alb = albedo(p), reg = p.reg, L = p.lifeB, Wk = p.weakB, ring = p.ring, k = ring ? .46 : .94, R = n / 2 * k, c = n / 2;
    var cr = Math.cos(rot || 0), sr = Math.sin(rot || 0), ct = Math.cos(p.tilt * .6), stt = Math.sin(p.tilt * .6), lx = -.52, ly = .5, lz = .69, sel = opt.sel == null ? -1 : opt.sel, at = p.atmo, li = p.light;
    for (var py = 0; py < n; py++) for (var px = 0; px < n; px++) {
      var x = (px + .5 - c) / R, y = -(py + .5 - c) / R, r2 = x * x + y * y; if (r2 > 1.0) continue;
      var z = Math.sqrt(1 - r2), ox = x * ct + y * stt, oy = -x * stt + y * ct, oz = z;             /* undo the tilt */
      var qx = ox * cr + oz * sr, qz = -ox * sr + oz * cr; ox = qx; oz = qz;                            /* undo the spin */
      var v = 1 - Math.acos(clamp(oy, -1, 1)) / PI, u = Math.atan2(oz, -ox) / TAU; if (u < 0) u += 1;
      var ri = Math.min(reg.H - 1, (v * reg.H) | 0) * reg.W + Math.min(reg.W - 1, (u * reg.W) | 0), fu = u * AW - .5, fv = clamp(v * AH - .5, 0, AH - 1), iu = Math.floor(fu), iv = Math.floor(fv), tu = fu - iu, tv = fv - iv;
      var u0 = ((iu % AW) + AW) % AW, u1 = (u0 + 1) % AW, v1 = Math.min(AH - 1, iv + 1), a00 = (iv * AW + u0) * 4, a10 = (iv * AW + u1) * 4, a01 = (v1 * AW + u0) * 4, a11 = (v1 * AW + u1) * 4, w00 = (1 - tu) * (1 - tv), w10 = tu * (1 - tv), w01 = (1 - tu) * tv, w11 = tu * tv;
      var br = alb[a00] * w00 + alb[a10] * w10 + alb[a01] * w01 + alb[a11] * w11, bg = alb[a00 + 1] * w00 + alb[a10 + 1] * w10 + alb[a01 + 1] * w01 + alb[a11 + 1] * w11, bb = alb[a00 + 2] * w00 + alb[a10 + 2] * w10 + alb[a01 + 2] * w01 + alb[a11 + 2] * w11, grow = (alb[a00 + 3] * w00 + alb[a10 + 3] * w10 + alb[a01 + 3] * w01 + alb[a11 + 3] * w11) / 255;
      var id = reg.ids[ri], life = L[id] / 255, weak = Wk[id] / 255, lum = (.3 * br + .59 * bg + .11 * bb), gy = 44 + lum * .6;
      var hsh = (Math.imul(ri | 0, 2654435761) ^ (id * 83492791)) >>> 0, rnd = (hsh % 1000) / 1000, al = sstep(grow - .13, grow + .13, life * 1.26 - .13);
      var r = gy * 1.02 + (br - gy * 1.02) * al, gg = gy + (bg - gy) * al, b = gy * .97 + (bb - gy * .97) * al;
      if (weak) { r = r * .55 + 20; gg *= .32; b *= .3; }
      var nl = x * lx + y * ly + z * lz, day = sstep(-.1, .25, nl), dif = Math.max(0, nl) * .95 + .05;
      r *= dif * day; gg *= dif * day; b *= dif * day;
      var night = 1 - sstep(-.15, .2, nl);
      if (al > .5 && rnd > 1 - life * .07) { r += li[0] * 235 * night; gg += li[1] * 235 * night; b += li[2] * 235 * night; }
      if (weak) { var ck = 1 - Math.abs(grow * 6 % 1 - .5) * 2, gl = (.22 + .78 * sstep(.55, .95, ck)) * (.5 + .5 * night); r += 235 * gl; gg += 70 * gl * (ck > .9 ? 2 : 1); b += 14 * gl; }
      var rim = Math.pow(1 - z, 2.6) * sstep(-.3, .4, nl) * p.air * (.25 + .75 * p.lit / 100);
      r += at[0] * 255 * rim * .8; gg += at[1] * 255 * rim * .8; b += at[2] * 255 * rim * .8;
      if (opt.borders) { var e = reg.edge[ri] / 255; if (e > .45) { var bo = (e - .45) * (id === sel || sel < 0 ? .5 : .28) * (.4 + day); r += 150 * bo; gg += 200 * bo; b += 255 * bo; } if (id === sel) { r += 26; gg += 20; b += 2; } }
      var o = (py * n + px) * 4, a = clamp((1 - Math.sqrt(r2)) * R * 1.2, 0, 1);
      d[o] = r > 255 ? 255 : r; d[o + 1] = gg > 255 ? 255 : gg; d[o + 2] = b > 255 ? 255 : b; d[o + 3] = 255 * a;
    }
    g.clearRect(0, 0, n, n);
    function arc(front) {
      if (!ring) return; g.save(); g.translate(c, c); g.rotate(-p.tilt * .6); g.scale(1, .28);
      for (var q = 0; q < 5; q++) { var rr = R * (ring.inner + (ring.outer - ring.inner) * (q + .5) / 5), cc = ring.pal[q % 2]; g.beginPath(); g.arc(0, 0, rr, front ? 0 : PI, front ? PI : TAU); g.lineWidth = Math.max(1, R * (ring.outer - ring.inner) / 5 * .82); g.strokeStyle = "rgba(" + Math.round(cc[0] * 255) + "," + Math.round(cc[1] * 255) + "," + Math.round(cc[2] * 255) + "," + (q === 2 ? .25 : .7) + ")"; g.stroke(); }
      g.restore();
    }
    arc(false); var tmp = document.createElement("canvas"); tmp.width = tmp.height = n; tmp.getContext("2d").putImageData(img, 0, 0); g.drawImage(tmp, 0, 0); arc(true);
  }

  /* ------------------------------------------------------------ style */
  function css() {
    if (document.getElementById("uvCss")) return;
    var s = document.createElement("style"); s.id = "uvCss";
    s.textContent =
      ".uvPage{padding-bottom:16px}.uvPage .pageHead{padding-bottom:4px}.uvPage .pageHead h1{font-size:clamp(2rem,4.4vw,3.2rem)}.uvPage .sub{max-width:68ch;color:#b9c0c8}" +
      ".uvStage{--uvPW:384px;position:relative;scroll-margin-top:74px;height:clamp(520px,calc(100vh - 150px),940px);overflow:hidden;background:#010207;border:1px solid var(--rim2);border-radius:22px;isolation:isolate}" +
      "@supports(height:100svh){.uvStage{height:clamp(520px,calc(100svh - 150px),940px)}}" +
      "@media(min-width:1500px){.uvStage{--uvPW:420px}}" +
      ".uvHost{position:absolute;inset:0}.uvHost canvas.uvGL{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}" +
      ".uvStage.uvDrag .uvHost canvas.uvGL{cursor:grabbing}.uvStage.uvOver .uvHost canvas.uvGL{cursor:pointer}" +
      ".uvVig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(125% 95% at 46% 46%,transparent 52%,rgba(0,0,0,.62) 100%)}" +
      ".uvLabels{position:absolute;inset:0;pointer-events:none;overflow:hidden}" +
      ".uvPl{position:absolute;left:0;top:0;display:grid;justify-items:center;gap:0;transform:translate3d(-9999px,0,0);pointer-events:auto;cursor:pointer;padding:5px 10px 7px;white-space:nowrap;text-shadow:0 1px 5px #000,0 0 2px #000,0 0 14px rgba(0,0,0,.9);will-change:transform;min-width:44px}" +
      ".uvPl b{font:700 .72rem/1.3 var(--display);letter-spacing:.11em;text-transform:uppercase;color:#f4f6f0}.uvPl span{font-size:.7rem;line-height:1.3;color:#cfd5dc;font-variant-numeric:tabular-nums}" +
      ".uvPl .wk{color:#ffb0a4;font-weight:700}.uvPl.uvHot b{color:var(--gold)}" +
      ".uvMk{position:absolute;left:0;top:0;transform:translate3d(-9999px,0,0);pointer-events:none;will-change:transform,opacity}" +
      ".uvMk .d{position:absolute;left:-6px;top:-6px;width:12px;height:12px;border-radius:50%;border:2px solid #fff;background:rgba(0,0,0,.55);box-shadow:0 0 0 3px rgba(0,0,0,.35);pointer-events:auto;cursor:pointer}" +
      ".uvMk .d::after{content:'';position:absolute;inset:-14px}" +
      ".uvMk .l{position:absolute;top:-16px;left:13px;height:32px;display:inline-flex;align-items:center;gap:6px;padding:0 11px;border-radius:999px;background:rgba(6,9,14,.82);border:1px solid rgba(255,255,255,.24);color:#f1f3ed;font-size:.74rem;font-weight:600;white-space:nowrap;pointer-events:auto;cursor:pointer;max-width:210px}" +
      ".uvMk .l i{font-style:normal;overflow:hidden;text-overflow:ellipsis}.uvMk .l::after{content:'';position:absolute;inset:-4px 0}" +
      ".uvMk.uvLeft .l{left:auto;right:13px}.uvMk.uvMini .l{display:none}" +
      ".uvMk.s-red .d{border-color:#ff8a7a;background:#8f1a10;box-shadow:0 0 0 3px rgba(255,80,60,.28),0 0 14px rgba(255,70,40,.8)}.uvMk.s-red .l{border-color:rgba(255,120,105,.7);color:#ffc4bc}" +
      ".uvMk.s-green .d{border-color:#7df0b0;background:#0d5a31}.uvMk.s-green .l{color:#bff5d6}.uvMk.s-amber .d{border-color:#ffc04d;background:#5a3d05}.uvMk.s-amber .l{color:#ffdc9a}" +
      ".uvMk.s-none .d,.uvMk.s-early .d{border-color:#aab2bb}.uvMk.s-none .l,.uvMk.s-early .l{color:#cfd5dc}" +
      ".uvMk.uvSel .l{background:var(--gold);color:#1b1300;border-color:var(--gold)}.uvMk.uvSel .d{border-color:var(--gold);background:var(--gold)}" +
      ".uvTop{position:absolute;top:12px;left:12px;right:calc(var(--uvPW) + 24px);display:flex;gap:8px;align-items:center;flex-wrap:nowrap;pointer-events:none;z-index:3}.uvTop>*{pointer-events:auto}" +
      ".uvBtn{min-height:40px;min-width:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(6,9,14,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#f1f3ed;font-weight:600;font-size:.82rem;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;flex:0 0 auto}" +
      ".uvBtn:hover{border-color:var(--goldline);background:rgba(26,20,4,.86)}.uvBtn.gold{background:var(--gold);color:#1b1300;border-color:var(--gold)}.uvBtn.gold:hover{background:#ffc53d}.uvBtn.ic{padding:0;font-size:1.05rem}" +
      ".uvBtn[hidden]{display:none}.uvWhere{font:700 .7rem var(--display);letter-spacing:.14em;text-transform:uppercase;color:#cfd5dc;text-shadow:0 1px 6px #000;padding:0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}" +
      ".uvSp{flex:1 1 0;min-width:0}" +
      ".uvDock{position:absolute;left:12px;right:calc(var(--uvPW) + 24px);bottom:12px;display:flex;gap:8px;align-items:center;z-index:3}" +
      ".uvDock ul{display:flex;gap:8px;list-style:none;margin:0;padding:4px;overflow-x:auto;scrollbar-width:thin;flex:1 1 auto;min-width:0;overscroll-behavior-x:contain}" +
      ".uvChip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:4px 13px 4px 5px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(6,9,14,.74);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#f1f3ed;font-size:.8rem;font-weight:600;white-space:nowrap;flex:0 0 auto}" +
      ".uvChip canvas{width:34px;height:34px;display:block}.uvChip .pc{color:#cfd5dc;font-variant-numeric:tabular-nums;font-weight:500}.uvChip .wkd{color:#ffb0a4;font-weight:800}" +
      ".uvChip:hover{border-color:var(--goldline)}.uvChip[aria-pressed=true]{border-color:var(--gold);background:rgba(60,44,6,.86)}" +
      ".uvHint{position:absolute;left:12px;right:calc(var(--uvPW) + 24px);bottom:76px;margin:0;text-align:center;font-size:.76rem;color:#cfd5dc;text-shadow:0 1px 6px #000;pointer-events:none;transition:opacity .6s;z-index:2}.uvHint.uvGone{opacity:0}" +
      ".uvPanel{position:absolute;top:12px;right:12px;bottom:12px;width:var(--uvPW);border-radius:20px;background:linear-gradient(180deg,rgba(11,15,21,.86),rgba(6,8,12,.92));-webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2);border:1px solid rgba(255,255,255,.15);box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:auto;padding:18px 18px 20px;display:grid;gap:14px;align-content:start;z-index:4;scrollbar-width:thin}" +
      ".uvPanel:focus{outline:none}.uvPanel h2{font-size:1.55rem;line-height:1.08;overflow-wrap:anywhere}.uvPanel h2 small{font:500 .8rem var(--body);color:#b9c0c8;letter-spacing:0;white-space:nowrap}.uvPanel h3{font-size:.74rem;letter-spacing:.14em;text-transform:uppercase;color:#b9c0c8;font-family:var(--body);font-weight:700}" +
      ".uvPanel .eyebrow{color:#b9c0c8}.uvPanel p{color:#d7dce2}.uvPanel .muted{color:#b3bac2}" +
      ".uvGrip{display:none}" +
      ".uvHd{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}.uvSub{font-size:.84rem;color:#cfd5dc;margin-top:5px;line-height:1.4}" +
      ".uvRingW{position:relative;width:78px;height:78px;flex:0 0 auto}.uvRing{width:100%;height:100%;display:block}.uvRingW b{position:absolute;inset:0;display:grid;place-items:center;font:800 1.35rem var(--display);font-variant-numeric:tabular-nums;letter-spacing:-.02em}.uvRingW b small{font-size:.7rem;font-weight:700;color:#b9c0c8;margin-left:1px}.uvRingW b{grid-auto-flow:column;justify-content:center;align-items:baseline;align-content:center}.uvCounts{display:flex;gap:6px;flex-wrap:wrap}.uvCounts .pill{font-size:.7rem;padding:5px 10px;color:#d7dce2;border-color:rgba(255,255,255,.18)}" +
      ".uvCounts .pill.red{color:#ffb0a4;border-color:rgba(255,120,105,.5)}.uvCounts .pill.green{color:#9cf0c2;border-color:rgba(94,227,154,.45)}.uvCounts .pill.amber{color:#ffd38a;border-color:rgba(245,165,36,.5)}" +
      ".uvActs{display:grid;gap:8px}.uvActs .btn{white-space:normal;text-align:center;line-height:1.25;min-height:46px;padding-block:8px}" +
      ".uvTL{list-style:none;margin:0;padding:0;display:grid;gap:6px}" +
      ".uvT{all:unset;box-sizing:border-box;display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:10px;row-gap:1px;align-items:center;width:100%;min-height:50px;padding:8px 12px;border-radius:13px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.025);color:#f1f3ed;cursor:pointer}" +
      ".uvT:hover{border-color:rgba(255,255,255,.4)}.uvT:focus-visible{outline:2px solid var(--gold);outline-offset:2px}.uvT[aria-expanded=true]{border-color:var(--gold);background:rgba(240,180,41,.1)}" +
      ".uvT .ic{grid-row:1 / span 2;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:rgba(255,255,255,.07)}.uvT .tn{font-weight:650;font-size:.9rem;line-height:1.25;overflow-wrap:anywhere}.uvT .tw{grid-column:2;font-size:.74rem;color:#b9c0c8}" +
      ".uvT .tp{grid-row:1 / span 2;grid-column:3;font-family:var(--display);font-weight:800;font-size:1.05rem;font-variant-numeric:tabular-nums}" +
      ".uvT.s-red .ic,.uvT.s-red .tp,.uvT.s-red .tw{color:#ff9d8f}.uvT.s-red{border-color:rgba(255,120,105,.5);background:rgba(255,80,60,.09)}.uvT.s-amber .ic,.uvT.s-amber .tp{color:#ffc04d}.uvT.s-green .ic,.uvT.s-green .tp{color:#7df0b0}.uvT.s-none .tp,.uvT.s-none .ic,.uvT.s-early .ic{color:#b9c0c8}" +
      ".uvTD{padding:10px 4px 6px;display:grid;gap:10px}.uvTD p{font-size:.84rem;line-height:1.5;margin:0}.uvTD .row .btn{min-height:42px;white-space:normal;text-align:center;line-height:1.2;padding-block:6px}" +
      ".uvNext{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:14px;padding:12px 14px;display:grid;gap:8px}.uvNext b{color:var(--gold)}.uvNext .btn{min-height:42px;justify-self:start;white-space:normal;text-align:left;line-height:1.2;padding-block:6px}" +
      ".uvKV{display:grid;gap:8px}.uvKV div{display:flex;justify-content:space-between;gap:12px;align-items:baseline;font-size:.88rem;border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:8px}.uvKV span{color:#b9c0c8}.uvKV b{text-align:right;overflow-wrap:anywhere}" +
      ".uvVeil{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:14px;background:radial-gradient(80% 60% at 50% 45%,#0a1020,#010207 70%);color:#e6e9e3;z-index:6;transition:opacity .9s ease;text-align:center;padding:20px}" +
      ".uvVeil.uvGone{opacity:0;pointer-events:none}.uvVeil b{font:800 1.3rem var(--display)}.uvVeil span{font-size:.86rem;color:#b9c0c8}" +
      ".uvSpin{width:54px;height:54px;border-radius:50%;border:2px solid rgba(255,255,255,.14);border-top-color:var(--gold);animation:uvSpin 1.1s linear infinite;position:relative}.uvSpin::after{content:'';position:absolute;inset:18px;border-radius:50%;background:radial-gradient(circle,#fff3c4,#f0b429 60%,transparent 72%)}" +
      "@keyframes uvSpin{to{transform:rotate(360deg)}}" +
      ".uvEmpty{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100% - 32px));text-align:center;display:grid;gap:12px;justify-items:center;padding:26px 22px;border-radius:20px;background:rgba(6,9,14,.8);border:1px solid rgba(255,255,255,.16);z-index:5}.uvEmpty b{font:800 1.4rem var(--display)}.uvEmpty span{color:#cfd5dc;font-size:.9rem}" +
      /* the 2D version */
      ".uv2{position:absolute;inset:0;overflow:hidden;background:radial-gradient(60% 50% at 30% 40%,#0b1226,#010207 75%)}.uv2 canvas.bg{position:absolute;inset:0;width:100%;height:100%}" +
      ".uv2P{position:absolute;left:0;top:0;border:0;background:none;padding:0;cursor:pointer;border-radius:50%}.uv2P canvas{display:block}.uv2P:focus-visible{outline:2px solid var(--gold);outline-offset:4px}" +
      ".uv2Big{position:absolute;touch-action:none;cursor:grab}.uv2Note{position:absolute;left:12px;bottom:76px;font-size:.74rem;color:#b9c0c8;max-width:min(60%,420px);text-shadow:0 1px 4px #000;margin:0}" +
      /* under the stage */
      ".uvBelow{padding-block:30px 56px;display:grid;gap:34px}.uvBelow h2{font-size:clamp(1.4rem,2.6vw,1.9rem)}" +
      ".uvKey{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px;list-style:none;margin:14px 0 0;padding:0}" +
      ".uvKey li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;align-items:center;padding:14px;border-radius:16px;border:1px solid var(--rim);background:var(--deck)}.uvKey i{grid-row:1 / span 2;width:38px;height:38px;border-radius:50%;display:block;border:1px solid rgba(255,255,255,.14)}" +
      ".uvKey b{font-size:.92rem;display:inline-flex;gap:6px;align-items:center}.uvKey span{font-size:.8rem;color:#b3bac2;grid-column:2}" +
      ".uvKey .k-none i{background:radial-gradient(circle at 35% 30%,#6a6a6a,#1c1c1e 70%)}.uvKey .k-early i{background:radial-gradient(circle at 60% 60%,#ffd28a 0 4%,transparent 6%),radial-gradient(circle at 35% 30%,#6a6f74,#1c1e22 70%)}" +
      ".uvKey .k-amber i{background:radial-gradient(circle at 62% 58%,#ffd28a 0 4%,transparent 6%),radial-gradient(circle at 40% 66%,#ffd28a 0 3%,transparent 5%),radial-gradient(circle at 35% 30%,#5d8a55,#1d2a26 72%)}" +
      ".uvKey .k-green i{background:radial-gradient(circle at 35% 30%,#7fd0ff,#2a8a4a 45%,#0a2440 80%);box-shadow:0 0 18px rgba(120,200,255,.45)}.uvKey .k-red i{background:radial-gradient(circle at 40% 40%,#ffb347,#d7301a 40%,#3a0a06 80%);box-shadow:0 0 18px rgba(255,80,50,.6)}" +
      ".uvRows{display:grid;gap:8px;list-style:none;margin:14px 0 0;padding:0}.uvRow{display:grid;grid-template-columns:auto minmax(0,1.3fr) minmax(0,1fr) auto;gap:14px;align-items:center;padding:10px 14px;border-radius:16px;border:1px solid var(--rim);background:var(--deck)}" +
      ".uvRow canvas{width:44px;height:44px;display:block}.uvRow .nm b{display:block;overflow-wrap:anywhere}.uvRow .nm span{font-size:.78rem;color:#b3bac2}.uvRow .bar{height:8px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}.uvRow .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--teal),var(--gold))}" +
      ".uvRow .st{font-size:.78rem;color:#b3bac2;margin-top:5px}.uvRow .btn{min-height:40px}" +
      "@media(max-width:640px){.uvRow{grid-template-columns:auto minmax(0,1fr) auto}.uvRow .mid{grid-column:1 / -1;grid-row:2}}" +
      /* windows: subject chooser, revise */
      ".uvBack{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.74);display:grid;place-items:center;padding:14px;padding-top:calc(14px + env(safe-area-inset-top,0px));padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))}" +
      ".uvDlg{width:min(100%,660px);max-height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;background:var(--deck2);border:1px solid var(--rim2);border-radius:20px;overflow:hidden;box-shadow:0 40px 100px rgba(0,0,0,.7)}.uvDlg:focus{outline:none}" +
      ".uvDlg header,.uvDlg footer{padding:16px 18px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}.uvDlg header{border-bottom:1px solid var(--rim)}.uvDlg footer{border-top:1px solid var(--rim);background:var(--deck)}" +
      ".uvDlg h2{font-size:1.4rem}.uvDlg .srch{padding:12px 18px 0}.uvDlg .srch input{min-height:46px}.uvDlg .body{overflow:auto;padding:6px 18px 16px}" +
      ".uvDlg .btn{min-height:44px}.uvGrp{border:0;margin:14px 0 0;padding:0;min-width:0}.uvGrp legend{font:700 .72rem var(--body);letter-spacing:.14em;text-transform:uppercase;color:#b9c0c8;padding:0 0 8px}" +
      ".uvOpts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:8px}" +
      ".uvOpt{display:flex;gap:10px;align-items:center;min-height:48px;padding:8px 12px;border-radius:13px;border:1px solid var(--rim2);cursor:pointer;font-size:.88rem;line-height:1.25}.uvOpt:hover{border-color:var(--ivory)}" +
      ".uvOpt input{width:20px;height:20px;accent-color:var(--gold);flex:0 0 auto;margin:0}.uvOpt:has(input:checked){border-color:var(--gold);background:var(--goldsoft)}.uvOpt:has(input:disabled){opacity:.5;cursor:not-allowed}.uvOpt:has(input:focus-visible){outline:2px solid var(--gold);outline-offset:2px}" +
      ".uvOpt small{display:block;color:#b3bac2;font-size:.74rem}.uvOpt[hidden],.uvGrp[hidden]{display:none}" +
      ".uvRev{width:min(100%,700px);max-height:100%;overflow:auto;background:var(--deck2);border:1px solid var(--rim2);border-radius:20px;padding:18px;display:grid;gap:12px;box-shadow:0 40px 100px rgba(0,0,0,.7)}.uvRev:focus{outline:none}.uvRev h2{font-size:1.35rem;line-height:1.15;overflow-wrap:anywhere}" +
      ".uvRev .hd .btn,.uvRev .ft .btn{min-height:44px}.uvRev .ft{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;border-top:1px solid var(--rim);padding-top:12px}.uvRev .deckCtl .btn{min-height:44px}" +
      ".uvIc{flex:0 0 auto;vertical-align:-2px}" +
      /* phones and small tablets: the panel becomes a bottom sheet */
      "@media(max-width:899px){.uvStage{--uvPW:0px;height:clamp(470px,calc(100vh - 215px),720px)}" +
      "@supports(height:100svh){.uvStage{height:clamp(470px,calc(100svh - 215px),720px)}}" +
      ".uvTop{right:8px;left:8px;top:8px;gap:6px}.uvTop .tx,.uvDock .tx{display:none}.uvTop .uvBtn{padding:0 11px}.uvWhere{display:none}" +
      ".uvDock{left:4px;right:8px;top:54px;bottom:auto;gap:4px}.uvDock .uvMoreB{padding:0;font-size:1.05rem}.uvHint{left:8px;right:8px;top:112px;bottom:auto}.uvPl b{font-size:.64rem}.uvPl span{font-size:.66rem}" +
      ".uvPanel{top:auto;left:8px;right:8px;bottom:8px;width:auto;max-height:var(--uvPeek,200px);overflow:hidden;border-radius:18px;padding:0 14px 14px;gap:12px;transition:max-height .35s cubic-bezier(.2,.8,.2,1)}" +
      ".uvPanel.uvOpen{max-height:min(80%,600px);overflow:auto}.uvPanel.uvHalf{max-height:52%;overflow:auto}.uvPanel h2{font-size:1.25rem}.uvRingW{width:64px;height:64px}.uvRingW b{font-size:1.1rem}.uvMk .l{max-width:170px}" +
      ".uvGrip{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:40px;cursor:pointer;color:#cfd5dc;font-size:.76rem;font-weight:600;position:sticky;top:0;background:#0b0f15;z-index:2;border-radius:18px 18px 0 0}" +
      ".uvGrip::before{content:'';width:38px;height:4px;border-radius:9px;background:rgba(255,255,255,.4)}.uvGrip:focus-visible{outline:2px solid var(--gold);outline-offset:-3px;border-radius:12px}" +
      ".uv2Note{bottom:auto;top:112px;max-width:calc(100% - 24px)}}" +
      "@media(prefers-reduced-motion:reduce){.uvPanel,.uvVeil,.uvHint,.uvPl{transition:none}.uvSpin{animation:none}}";
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ the page */
  var M = null;                                   /* the open page (one at a time) */
  var LOADS = { three: 0, scene: 0 };
  function on(m, target, type, fn, opts) { target.addEventListener(type, fn, opts); m.off.push(function () { target.removeEventListener(type, fn, opts); }); }
  function q(m, sel) { return m.el.querySelector(sel); }

  function shell() {
    return '<div class="in page uvPage"><div class="pageHead"><span class="eyebrow">EduVerse · <b>Your Universe</b></span><h1>Your Universe</h1>' +
      '<p class="sub">Every subject is a planet and every topic is a region on it. Regions light up as you learn them, and the red ones need you.</p></div></div>' +
      '<section class="uvStage" id="uvStage" aria-label="Your Universe: a map of your subjects in space">' +
      '<div class="uvHost" id="uvHost"></div><div class="uvVig" aria-hidden="true"></div><div class="uvLabels" id="uvLabels" aria-hidden="true"></div>' +
      '<div class="uvTop"><button type="button" class="uvBtn" id="uvBackB" hidden><span aria-hidden="true">←</span> <span>Back<span class="tx"> to the system</span></span></button>' +
      '<span class="uvWhere" id="uvWhere" role="status" aria-live="polite"></span><span class="uvSp"></span>' +
      '<button type="button" class="uvBtn ic" id="uvZo" aria-label="Zoom out" title="Zoom out">−</button><button type="button" class="uvBtn ic" id="uvZi" aria-label="Zoom in" title="Zoom in">+</button>' +
      '<button type="button" class="uvBtn" id="uvQ" aria-pressed="false" title="Change the picture quality"></button>' +
      '<button type="button" class="uvBtn gold" id="uvPick" aria-haspopup="dialog"><span aria-hidden="true">🪐</span> <span><span class="tx">Choose my </span>subjects</span></button>' +
      '</div>' +
      '<nav class="uvDock" id="uvDock" aria-label="Your planets"><ul id="uvChips"></ul><button type="button" class="uvBtn uvMoreB" data-more aria-label="More below: go to the rest of the page"><span class="tx">More below </span><span aria-hidden="true">↓</span></button></nav>' +
      '<p class="uvHint" id="uvHint" aria-hidden="true"></p>' +
      '<aside class="uvPanel" id="uvPanel" aria-label="Details" tabindex="-1"></aside>' +
      '<div class="uvVeil" id="uvVeil" role="status" aria-live="polite"><div class="uvSpin" aria-hidden="true"></div><b id="uvVeilT">Opening your universe…</b><span id="uvVeilS">One moment.</span></div>' +
      '</section><div class="in uvBelow" id="uvBelow" tabindex="-1"></div>';
  }

  V.universe = function (el) {
    css(); if (M) teardown(M);
    el.innerHTML = shell();
    var m = M = { el: el, stage: el.querySelector("#uvStage"), host: el.querySelector("#uvHost"), labels: el.querySelector("#uvLabels"), panel: el.querySelector("#uvPanel"),
      off: [], gone: false, planets: [], focus: -1, sel: null, scene: null, mode: "", open: 0, plEls: [], mkEls: [], hover: -1, timers: [] };
    EV.cleanup = function () { teardown(m); };
    wire(m);
    if (!EV.flashReady) { var go = function () { document.removeEventListener("ev-flash", go); setTimeout(function () { if (!m.gone && !m.started) start(m); }, 0); }; document.addEventListener("ev-flash", go); m.off.push(function () { document.removeEventListener("ev-flash", go); }); return; }
    start(m);
  };

  function start(m) {
    m.started = true; var refs = chosenRefs(); m.refs = refs;
    veil(m, refs.length ? "Building your worlds…" : "Opening your universe…", refs.length ? "Shaping " + plural(refs.length, "planet") + " from your subjects." : "One moment.");
    var p = refs.length && EV.insights && EV.insights.prepare ? EV.insights.prepare(refs) : Promise.resolve();
    p.then(function () { }, function () { }).then(function () { if (m.gone) return; build(m); paint(m); mount(m); });
  }
  function build(m) {
    var ps = m.refs.map(makePlanet).filter(Boolean), seen = {}; m.extent = layout(ps);
    ps.forEach(function (p) { seen[p.name] = (seen[p.name] || 0) + 1; });
    ps.forEach(function (p) { p.label = seen[p.name] > 1 ? p.name + " (" + (p.o.lk === "olevel" ? "O Level" : p.o.lk === "alevel" ? "A Level" : p.o.lk === "alevel_edx" ? "IAL" : p.code) + ")" : p.name; }); ps.forEach(function (p) { topicsOf(p); }); m.planets = ps; m.focus = -1; m.sel = null; badgeCheck(m);
  }
  function badgeCheck(m) { var u = state(); if (!u.wb && m.planets.some(function (p) { return p.full; })) { u.wb = 1; EV.save(); if (EV.checkBadges) try { EV.checkBadges(); } catch (e) { } } }
  function totals(m) {
    var ps = m.planets, n = 0, lit = 0, weak = 0, strong = 0, topics = 0;
    ps.forEach(function (p) { n++; lit += p.lit; weak += p.weak.length; strong += p.counts.green; topics += p.T.length; });
    var st = ps.filter(function (p) { return p.started > 0; }), best = st.slice().sort(function (a, b) { return b.lit - a.lit; })[0] || null;
    var worst = ps.slice().sort(function (a, b) { return b.weak.length - a.weak.length || a.lit - b.lit; })[0] || null;
    return { n: n, lit: n ? Math.round(lit / n) : 0, weak: weak, strong: strong, topics: topics, best: best, worst: worst };
  }
  /* what to do next: the weakest red topic anywhere, else a shaky one, else a planet nothing is lit on, else keep the best alive */
  function nextStep(m) {
    var best = null;
    m.planets.forEach(function (p) { if (p.weak[0] && (!best || p.weak[0].mastery < best.t.mastery)) best = { p: p, t: p.weak[0] }; });
    if (best) return { p: best.p, t: best.t, head: "Fix your weakest region", text: best.t.name + " on " + best.p.label + " is at " + best.t.mastery + "%. A few flashcards will calm it down.", btn: "Go to " + best.t.name };
    m.planets.forEach(function (p) { if (p.soft[0] && (!best || p.soft[0].mastery < best.t.mastery)) best = { p: p, t: p.soft[0] }; });
    if (best) return { p: best.p, t: best.t, head: "Make a region strong", text: best.t.name + " on " + best.p.label + " is getting there (" + best.t.mastery + "%). A little more and it lights up fully.", btn: "Go to " + best.t.name };
    var dark = m.planets.filter(function (p) { return p.T.length && !p.started; })[0];
    if (dark) return { p: dark, t: null, head: "Land on a new world", text: "Nothing is lit on " + dark.label + " yet. Try a few flashcards and watch the first region wake up.", btn: "Fly to " + dark.label };
    var any = m.planets.filter(function (p) { return p.T.length && p.counts.none; }).sort(function (a, b) { return b.lit - a.lit; })[0];
    if (any) return { p: any, t: null, head: "Light up a new region", text: any.label + " still has " + plural(any.counts.none, "dark region") + ". Pick one and start.", btn: "Fly to " + any.label };
    var top = m.planets[0]; return top ? { p: top, t: null, head: "Keep your worlds alive", text: "Everything is lit. Revise now and then so nothing fades.", btn: "Fly to " + top.label } : null;
  }

  /* ---------- drawing the HTML parts ---------- */
  function veil(m, t, s) { var v = q(m, "#uvVeil"); if (!v) return; v.classList.remove("uvGone"); q(m, "#uvVeilT").textContent = t; q(m, "#uvVeilS").textContent = s || ""; }
  function unveil(m) { var v = q(m, "#uvVeil"); if (v) v.classList.add("uvGone"); }
  function ring(pct) {
    var c = 2 * PI * 30, off = c * (1 - clamp(pct, 0, 100) / 100);
    return '<div class="uvRingW" aria-hidden="true"><svg class="uvRing" viewBox="0 0 74 74" focusable="false"><circle cx="37" cy="37" r="30" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="6"/><circle cx="37" cy="37" r="30" fill="none" stroke="url(#uvG)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 37 37)"/><defs><linearGradient id="uvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fe0cd"/><stop offset="1" stop-color="#f0b429"/></linearGradient></defs></svg><b>' + pct + '<small>%</small></b></div>';
  }
  function head(eyebrow, title, sub, pct) {
    return '<div class="uvHd"><div><span class="eyebrow">' + eyebrow + '</span><h2 id="uvPT">' + title + '</h2><p class="uvSub">' + sub + '</p></div>' + (pct == null ? '' : ring(pct)) + '</div>';
  }
  function paint(m) { paintChips(m); paintLabels(m); paintPanel(m); paintBelow(m); paintTop(m); }
  function paintTop(m) {
    var p = m.planets[m.focus], b = q(m, "#uvBackB"), w = q(m, "#uvWhere"), u = state(), qb = q(m, "#uvQ"), h = q(m, "#uvHint");
    b.hidden = !p; w.textContent = p ? p.label + " · " + p.kindName : (m.planets.length ? "Your star system · " + plural(m.planets.length, "planet") : "Your star system");
    var low = m.quality === "low"; qb.innerHTML = '<span aria-hidden="true">' + (low ? "◔" : "◕") + '</span> <span><span class="tx">Quality: </span>' + (m.is2d ? "2D" : low ? "Low" : "High") + '</span>';
    qb.setAttribute("aria-pressed", low ? "false" : "true"); qb.setAttribute("aria-label", m.is2d ? "This device shows the 2D version" : "Picture quality: " + (low ? "Low" : "High") + ". Press to change."); qb.disabled = !!m.is2d;
    h.textContent = m.is2d ? "" : coarse() ? "Drag to look around · pinch to zoom · tap a planet" : "Drag to look around · scroll to zoom · click a planet";
    if (u.hint || !m.planets.length) h.classList.add("uvGone");
  }
  function chipLabel(p) { return p.label + (p.code ? " " + p.code : "") + ", " + p.kindName + ": " + p.lit + " percent lit" + (p.weak.length ? ", " + plural(p.weak.length, "topic") + " " + (p.weak.length === 1 ? "needs" : "need") + " work" : "") + ". Fly to this planet."; }
  function paintChips(m) {
    var ul = q(m, "#uvChips");
    ul.innerHTML = m.planets.map(function (p, i) {
      return '<li><button type="button" class="uvChip" data-i="' + i + '" aria-pressed="' + (m.focus === i) + '" aria-label="' + esc(chipLabel(p)) + '"><canvas width="68" height="68" aria-hidden="true"></canvas><span>' + esc(p.label) + '</span><span class="pc">' + p.lit + '%</span>' + (p.weak.length ? '<span class="wkd" aria-hidden="true">⚠ ' + p.weak.length + '</span>' : '') + '</button></li>';
    }).join("");
    Array.prototype.forEach.call(ul.querySelectorAll("canvas"), function (c, i) { disc(c, m.planets[i], .6 + i); });
  }
  function paintLabels(m) {
    var h = "", sm = narrow(); m.planets.forEach(function (p, i) { h += '<div class="uvPl" data-i="' + i + '"><b>' + esc(p.label) + '</b><span>' + p.lit + '%' + (sm ? '' : ' lit') + (p.weak.length ? ' · <span class="wk">⚠ ' + p.weak.length + (sm ? '' : ' weak') + '</span>' : '') + '</span></div>'; });
    var f = m.planets[m.focus]; if (f) f.T.forEach(function (t, i) { h += '<div class="uvMk s-' + t.state + (m.sel === t.id ? " uvSel" : "") + '" data-t="' + esc(t.id) + '"><span class="d"></span><span class="l">' + ICON[t.state] + '<i>' + esc(t.name) + '</i></span></div>'; });
    m.labels.innerHTML = h;
    m.plEls = Array.prototype.slice.call(m.labels.querySelectorAll(".uvPl")); m.mkEls = Array.prototype.slice.call(m.labels.querySelectorAll(".uvMk"));
    m.plEls.forEach(function (e) { e._w = e.offsetWidth; e._x = e._y = -1e4; }); m.mkEls.forEach(function (e) { var l = e.querySelector(".l"); e._w = l ? l.offsetWidth : 0; e._x = e._y = -1e4; e._o = -1; });
  }
  function evidence(t) {
    var a = [];
    a.push(t.cardsTotal ? t.cardsKnown + " of " + plural(t.cardsTotal, "flashcard") + " known" : "no flashcards matched");
    if (t.qTotal) a.push(t.qRight + " of " + plural(t.qTotal, "question") + " right");
    if (t.sections) a.push(t.ticked + " of " + plural(t.sections, "note section") + " ticked");
    if (t.mistakes) a.push(plural(t.mistakes, "open mistake"));
    return a.join(" · ");
  }
  function topicWords(t) {
    return t.state === "none" ? "This region is dark because you have not started it. Dark means no data, not weak." :
      t.state === "early" ? "A few results so far (about " + t.mastery + "%). Do a little more and this region gets its real colour." :
      t.state === "red" ? "Mastery " + t.mastery + "%. This region is glowing red: it is the place where practice will help you most." :
      t.state === "amber" ? "Mastery " + t.mastery + "%. Life is spreading here. Keep going and it will light up fully." :
      "Mastery " + t.mastery + "%. This region is alive. Come back now and then so it stays bright.";
  }
  function topicRow(p, t, open) {
    var pc = t.count ? (t.state === "early" ? "~" : "") + t.mastery + "%" : "—";
    var h = '<li><button type="button" class="uvT s-' + t.state + '" data-t="' + esc(t.id) + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="' + esc(t.name + ": " + STATE[t.state] + (t.count ? ", " + t.mastery + " percent" : "") + ". " + (open ? "Hide" : "Show") + " details.") + '">' +
      '<span class="ic" aria-hidden="true">' + ICON[t.state] + '</span><span class="tn">' + esc(t.name) + '</span><span class="tw">' + STATE[t.state] + '</span><span class="tp" aria-hidden="true">' + pc + '</span></button>';
    if (open) {
      var cards = t.cardsTotal > 0;
      h += '<div class="uvTD" id="uvTD"><p>' + esc(topicWords(t)) + '</p><p class="muted">' + esc(evidence(t)) + (t.last ? ". Last practised " + ago(t.last) + "." : ".") + '</p>' +
        '<div class="row"><button type="button" class="btn gold sm" data-rev="' + esc(t.id) + '">' + (cards ? "🃏 Revise this topic" : "📖 Read the notes for this topic") + '</button>' +
        '<button type="button" class="btn sm" data-why="' + esc(t.id) + '">Why this score?</button><button type="button" class="btn teal sm" data-ask="' + esc(t.id) + '">✦ Ask Knovo</button></div></div>';
    }
    return h + '</li>';
  }
  function gripHtml(m) { return '<button type="button" class="uvGrip" id="uvGrip" aria-expanded="' + (m.open ? "true" : "false") + '" aria-controls="uvPanel">' + (m.open ? "Show less" : "Show more") + '</button>'; }
  function paintPanel(m) {
    var p = m.planets[m.focus], h = gripHtml(m), pn = m.panel;
    if (!m.planets.length) {
      h += head("Your star system", "An empty sky, for now", "Choose the subjects you study and each one becomes a planet. Up to 10.", null) +
        '<div class="uvActs"><button type="button" class="btn gold" data-pick>🪐 Choose my subjects</button></div>';
    } else if (!p) {
      var t = totals(m), nx = nextStep(m);
      h += head("Your star system", plural(t.n, "planet"), t.lit + '% lit · ' + t.strong + ' of ' + plural(t.topics, "topic") + ' strong' + (t.weak ? ' · ' + t.weak + ' need work' : ''), t.lit);
      if (nx) h += '<div class="uvNext"><h3 style="color:var(--gold)">What to do next</h3><p><b>' + esc(nx.head) + '.</b> ' + esc(nx.text) + '</p><button type="button" class="btn gold sm" data-next>' + esc(nx.btn) + ' <span aria-hidden="true">→</span></button></div>';
      h += '<div class="uvKV"><div><span>Brightest planet</span><b>' + (t.best ? esc(t.best.name) + " · " + t.best.lit + "%" : "None yet") + '</b></div>' +
        '<div><span>Needs you most</span><b>' + (t.worst && (t.worst.weak.length || t.worst.lit < 100) ? esc(t.worst.name) + (t.worst.weak.length ? " · " + plural(t.worst.weak.length, "weak topic") : " · " + t.worst.lit + "%") : "Nothing: well done") + '</b></div></div>' +
        '<p class="small muted">Tap a planet to land on it. ' + (m.is2d ? "" : "Drag to look around the system.") + '</p>' +
        '<div class="uvActs"><button type="button" class="btn" data-pick>🪐 Choose my subjects</button></div>';
    } else {
      var T = p.T, c = p.counts, nw = p.weak.length, dark = T.filter(function (x) { return !x.count; }).sort(function (a, b) { return b.size - a.size; })[0];
      h += head(esc(p.kindName) + ' · ' + esc(p.level), '<span aria-hidden="true">' + esc(p.icon) + '</span> ' + esc(p.name) + (p.code ? ' <small>' + esc(p.code) + '</small>' : ''), p.lit + '% lit · ' + (T.length ? c.green + ' of ' + plural(T.length, "topic") + ' strong' : 'no topics yet') + (p.full ? ' · fully alive ✨' : ''), p.lit);
      if (T.length) {
        h += '<div class="uvActs">' + (nw ? '<button type="button" class="btn gold" data-fix>🔥 Fix my weak topics (' + nw + ')</button>' :
            (p.soft.length ? '<button type="button" class="btn gold" data-fix>✨ Strengthen my shaky topics (' + p.soft.length + ')</button>' :
              (dark ? '<button type="button" class="btn gold" data-light="' + esc(dark.id) + '">🌱 Light up a new region</button>' : '<button type="button" class="btn gold" data-fix>✨ Keep this world bright</button>'))) + '</div>' +
          '<p class="small muted" style="margin:-4px 0 0">' + (nw ? "Starts with the weakest: " + esc(p.weak[0].name) + "." : p.soft.length ? "No red regions here. Starts with " + esc(p.soft[0].name) + "." : dark ? "No weak topics here. Next dark region: " + esc(dark.name) + "." : "Every region is strong. Revise the oldest one.") + ' Last studied: ' + (p.last ? ago(p.last) : "not yet") + '.</p>' +
          '<div class="uvCounts" aria-label="Topics by state">' + ["green", "amber", "red", "early", "none"].filter(function (k) { return c[k]; }).map(function (k) { return '<span class="pill ' + k + '">' + ICON[k] + c[k] + ' ' + STATE[k] + '</span>'; }).join("") + '</div>' +
          '<div><h3 id="uvTH">Topics (' + T.length + ')</h3><ul class="uvTL" aria-labelledby="uvTH" style="margin-top:8px">' + T.map(function (t) { return topicRow(p, t, m.sel === t.id); }).join("") + '</ul></div>';
      } else h += '<p>This subject has no topics to map yet.</p>';
      h += '<div class="uvActs"><a class="btn" href="#overview-' + esc(p.slug) + '">Open ' + esc(p.name) + '</a><button type="button" class="btn ghost" data-back>← Back to the system</button></div>';
    }
    pn.innerHTML = h; pn.setAttribute("aria-label", p ? p.name + " details" : "Your star system");
    pn.classList.toggle("uvOpen", m.open === 2 || m.open === true); pn.classList.toggle("uvHalf", m.open === 1);
    inset(m);
  }
  function paintBelow(m) {
    var b = q(m, "#uvBelow"), keys = [["none", "Dark, bare rock", "You have not started this topic."], ["early", "A few dim lights", "A few results so far. Not judged yet."], ["amber", "Patches of life", "Getting there. Keep going."], ["green", "Alive and bright", "Strong. City lights shine on the night side."], ["red", "A red, restless glow", "Needs work. Start your revision here."]];
    var h = '<section><span class="eyebrow">How to read it</span><h2>What the lights mean</h2><ul class="uvKey">' + keys.map(function (k) {
      return '<li class="k-' + k[0] + '"><i aria-hidden="true"></i><b>' + ICON[k[0]] + STATE[k[0]] + '</b><span>' + k[1] + '. ' + k[2] + '</span></li>';
    }).join("") + '</ul><p class="small muted" style="margin-top:14px;max-width:80ch">The map uses the same scores as the <a href="#insights">Weak topics</a> page: your flashcards, answers, ticked notes and open mistakes, where recent work counts most. How lit a planet is, is the average of its topics: a topic you have not started counts as zero, and one with only a few results counts a little. It all stays on your device and costs no Knovo credits.</p></section>';
    if (m.planets.length) {
      h += '<section><span class="eyebrow">The same map as a list</span><h2>Your planets</h2><ul class="uvRows">' + m.planets.map(function (p, i) {
        var c = p.counts;
        return '<li class="uvRow"><canvas width="88" height="88" aria-hidden="true"></canvas><div class="nm"><b>' + esc(p.name) + (p.code ? ' <span class="small muted">' + esc(p.code) + '</span>' : '') + '</b><span>' + esc(p.kindName) + ' · ' + esc(p.level) + '</span></div>' +
          '<div class="mid"><div class="bar" role="img" aria-label="' + p.lit + ' percent lit"><i style="width:' + p.lit + '%"></i></div><div class="st">' + p.lit + '% lit · ' + c.green + ' strong · ' + c.red + ' need work · ' + c.none + ' not started</div></div>' +
          '<button type="button" class="btn sm" data-fly="' + i + '" aria-label="Fly to ' + esc(p.label) + '">Fly there</button></li>';
      }).join("") + '</ul></section>';
    }
    b.innerHTML = h;
    Array.prototype.forEach.call(b.querySelectorAll(".uvRow canvas"), function (c, i) { disc(c, m.planets[i], .6 + i); });
  }

  /* ---------- labels over the picture (called by the scene every frame) ---------- */
  function setPos(e, x, y) { if (Math.abs(e._x - x) > .25 || Math.abs(e._y - y) > .25) { e._x = x; e._y = y; e.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)"; } }
  function setOp(e, o) { o = Math.round(o * 20) / 20; if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.visibility = o > 0 ? "" : "hidden"; } }
  function place(m, P, Mk, W, H) {
    if (m.gone) return; var i, e, sm = narrow(), showPl = m.focus < 0, rt = W - (sm ? 0 : m.panel.offsetWidth + 14), bot = H - (sm ? m.panel.offsetHeight + 12 : 6), top = sm ? 104 : 56, used = [], ord = [];
    for (i = 0; i < m.plEls.length; i++) {
      e = m.plEls[i]; var a = P && P[i];
      if (!a || !a.on || !showPl || a.x < 6 || a.x > rt - 6 || a.y < top - 20 || a.y + a.r > bot - 24) { setOp(e, 0); continue; }
      ord.push({ e: e, a: a, i: i, pr: (m.hover === i ? 1e4 : 0) + a.r });
    }
    ord.sort(function (x, y) { return y.pr - x.pr; });
    ord.forEach(function (o1) {
      var e1 = o1.e, a1 = o1.a, x0 = a1.x - e1._w / 2, y0 = a1.y + a1.r + 2, hit = false;
      for (var j = 0; j < used.length; j++) { var u = used[j]; if (x0 < u[0] + u[2] && x0 + e1._w > u[0] && y0 < u[1] + 38 && y0 + 38 > u[1]) { hit = true; break; } }
      if (hit) { setOp(e1, 0); return; } used.push([x0, y0, e1._w]);
      setPos(e1, x0, y0); setOp(e1, a1.fade == null ? 1 : a1.fade); if (e1._hot !== (m.hover === o1.i)) { e1._hot = m.hover === o1.i; e1.classList.toggle("uvHot", e1._hot); }
    });
    if (!m.mkEls.length) return;
    if (!Mk) { for (i = 0; i < m.mkEls.length; i++) setOp(m.mkEls[i], 0); return; }
    var order = [], rects = [], cap = sm ? 2 : 9, shown = 0, p = m.planets[m.focus];
    for (i = 0; i < m.mkEls.length; i++) { var k = Mk[i], t = p && p.T[i]; if (!k || !t || k.vis <= .02 || k.y > bot || k.y < top - 10) { setOp(m.mkEls[i], 0); continue; } order.push({ i: i, k: k, pr: (m.sel === t.id ? 10 : 0) + (t.state === "red" ? 3 : 0) + k.vis }); }
    order.sort(function (a2, b2) { return b2.pr - a2.pr; });
    function fits(x0, y0, w) {
      if (x0 < 4 || x0 + w > rt - 4 || y0 < top || y0 + 36 > bot) return false;
      for (var j = 0; j < rects.length; j++) { var r = rects[j]; if (x0 < r[0] + r[2] && x0 + w > r[0] && y0 < r[1] + 38 && y0 + 38 > r[1]) return false; }
      return true;
    }
    order.forEach(function (o2) {
      var e2 = m.mkEls[o2.i], k = o2.k, left = k.x < k.cx, w = e2._w + 14, y0 = k.y - 18, mini = shown >= cap || k.vis < .5, xl = k.x - 13 - w, xr = k.x + 13;
      if (!mini) { if (fits(left ? xl : xr, y0, w)) { } else if (fits(left ? xr : xl, y0, w)) left = !left; else mini = true; }
      if (!mini) { rects.push([left ? xl : xr, y0, w]); shown++; }
      if (e2._mini !== mini) { e2._mini = mini; e2.classList.toggle("uvMini", mini); } if (e2._L !== left) { e2._L = left; e2.classList.toggle("uvLeft", left); }
      setPos(e2, k.x, k.y); setOp(e2, k.vis);
    });
  }

  /* ---------- moving around ---------- */
  function inset(m) {
    if (!m.scene) return; var st = m.stage, W = st.clientWidth, H = st.clientHeight, pn = m.panel, r = 0, b = 0, t = 0;
    if (narrow()) { b = Math.min(pn.offsetHeight + 8, H * .5); t = 100; } else { r = pn.offsetWidth + 12; t = 50; b = 66; }
    m.scene.setInset({ right: r, bottom: b, top: t });
  }
  /* bring a row into view inside the panel only (scrollIntoView would also move the page) */
  function show(m, el) {
    var pn = m.panel; if (!el || !pn.contains(el)) return; var a = el.getBoundingClientRect(), b = pn.getBoundingClientRect(), pad = 10;
    if (a.top < b.top + pad + (narrow() ? 40 : 0)) pn.scrollTop += a.top - b.top - pad - (narrow() ? 40 : 0); else if (a.bottom > b.bottom - pad) pn.scrollTop += Math.min(a.bottom - b.bottom + pad, a.top - b.top - pad - (narrow() ? 40 : 0));
  }
  function focus(m, i, opt) {
    opt = opt || {}; if (m.gone) return; if (i < 0 || !m.planets[i]) i = -1;
    var was = m.focus; m.focus = i; m.sel = opt.sel || null; m.open = opt.open ? 1 : 0;
    m.planets.forEach(function (p, k) { if (k !== i && p.sel !== -1) { fillData(p, -1); if (m.scene) m.scene.refresh(k); } });
    var p = m.planets[i]; if (p) { fillData(p, m.sel ? tIndex(p, m.sel) : -1); if (m.scene) m.scene.refresh(i); }
    paintLabels(m); paintPanel(m); paintTop(m);
    Array.prototype.forEach.call(m.el.querySelectorAll(".uvChip"), function (c) { c.setAttribute("aria-pressed", String(+c.dataset.i === i)); });
    if (m.scene) { m.scene.focus(i, !!opt.instant); if (p && m.sel) m.scene.select(tIndex(p, m.sel), true); }
    var u = state(); if (!u.hint) { u.hint = 1; EV.save(); } var h = q(m, "#uvHint"); if (h) h.classList.add("uvGone");
    if (opt.kb) { m.panel.scrollTop = 0; m.panel.focus({ preventScroll: true }); }
    else if (was !== i && i < 0 && opt.back && m.backTo != null) { var chip = m.el.querySelector('.uvChip[data-i="' + m.backTo + '"]'); if (chip) chip.focus({ preventScroll: true }); }
  }
  function selectTopic(m, tid, opt) {
    opt = opt || {}; var p = m.planets[m.focus]; if (!p) return; var ti = tid ? tIndex(p, tid) : -1; if (tid && ti < 0) return;
    m.sel = ti < 0 ? null : (m.sel === tid && !opt.keep ? null : tid); ti = m.sel ? ti : -1;
    fillData(p, ti); if (m.scene) { m.scene.refresh(m.focus); m.scene.select(ti, opt.turn !== false); }
    if (m.sel && narrow() && !m.open) m.open = opt.focus ? 2 : 1;      /* a tap on the planet opens the sheet half way, so the planet stays in view */
    paintPanel(m); m.mkEls.forEach(function (e) { e.classList.toggle("uvSel", e.dataset.t === m.sel); });
    if (m.sel) { var row = m.panel.querySelector('.uvT[aria-expanded="true"]'); if (row) { if (opt.focus) row.focus({ preventScroll: true }); show(m, row.parentNode); } }
  }
  /* after any study: read the topics again and repaint what changed */
  function refresh(m) {
    if (m.gone) return []; var changed = [];
    m.planets.forEach(function (p, i) {
      var before = p.T.map(function (t) { return t.state + t.mastery; }).join("|"), was = {}; p.T.forEach(function (t) { was[t.id] = t.state; });
      var sel = (i === m.focus && m.sel) ? m.sel : null; p.sel = -1; topicsOf(p); if (sel) fillData(p, tIndex(p, sel));
      if (p.T.map(function (t) { return t.state + t.mastery; }).join("|") !== before) { if (m.scene) m.scene.refresh(i); p.T.forEach(function (t) { if (was[t.id] && was[t.id] !== t.state) changed.push({ p: p, t: t, was: was[t.id] }); }); }
    });
    badgeCheck(m); paintChips(m); paintLabels(m); paintPanel(m); paintBelow(m); paintTop(m); if (m.scene && m.scene.redraw) m.scene.redraw();
    return changed;
  }

  /* ---------- events ---------- */
  function wire(m) {
    on(m, m.stage, "click", function (e) {
      var t = e.target, b;
      if ((b = t.closest("[data-more]"))) { var bl = q(m, "#uvBelow"); bl.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); bl.focus({ preventScroll: true }); return; }
      if ((b = t.closest(".uvChip"))) { m.backTo = e.detail === 0 ? +b.dataset.i : null; focus(m, +b.dataset.i === m.focus ? -1 : +b.dataset.i, { kb: e.detail === 0 }); return; }
      if (t.closest("#uvBackB") || t.closest("[data-back]")) { focus(m, -1, { back: true }); return; }
      if (t.closest("#uvPick") || t.closest("[data-pick]")) { chooser(m, t.closest("button")); return; }
      if (t.closest("#uvQ")) { toggleQ(m); return; }
      if (t.closest("#uvZi")) { if (m.scene) m.scene.zoom(.8); return; }
      if (t.closest("#uvZo")) { if (m.scene) m.scene.zoom(1.25); return; }
      if ((b = t.closest("#uvGrip"))) { m.open = m.open ? 0 : 2; m.panel.classList.toggle("uvOpen", m.open === 2); m.panel.classList.remove("uvHalf"); b.setAttribute("aria-expanded", String(!!m.open)); b.textContent = m.open ? "Show less" : "Show more"; if (!m.open) m.panel.scrollTop = 0; return; }
      if ((b = t.closest(".uvPl"))) { focus(m, +b.dataset.i); return; }
      if ((b = t.closest(".uvMk"))) { selectTopic(m, b.dataset.t, { turn: false, keep: true }); return; }
      if (t.closest("[data-next]")) { var nx = nextStep(m); if (nx) focus(m, m.planets.indexOf(nx.p), { sel: nx.t ? nx.t.id : null, open: true, kb: e.detail === 0 }); return; }
      if ((b = t.closest("[data-rev]"))) { var p = m.planets[m.focus], tt = p && p.T[tIndex(p, b.dataset.rev)]; if (tt) revise(m, p, [tt], 0, b); return; }
      if ((b = t.closest("[data-light]"))) { var p2 = m.planets[m.focus], t2 = p2 && p2.T[tIndex(p2, b.dataset.light)]; if (t2) { selectTopic(m, t2.id, { keep: true }); revise(m, p2, [t2], 0, b); } return; }
      if ((b = t.closest("[data-fix]"))) { var p3 = m.planets[m.focus]; if (!p3) return; var qu = p3.weak.length ? p3.weak.concat(p3.soft) : p3.soft.length ? p3.soft : p3.T.filter(function (x) { return x.count; }).sort(function (a, c) { return (a.last || 0) - (c.last || 0); }); if (qu.length) { selectTopic(m, qu[0].id, { keep: true }); revise(m, p3, qu, 0, b); } return; }
      if ((b = t.closest("[data-why]"))) { var p4 = m.planets[m.focus]; if (p4 && EV.insights) EV.insights.open(p4.ref, b.dataset.why); return; }
      if ((b = t.closest("[data-ask]"))) { var p5 = m.planets[m.focus], t5 = p5 && p5.T[tIndex(p5, b.dataset.ask)]; if (t5 && EV.askKnovo) EV.askKnovo('Please teach me the topic "' + t5.name + '" for ' + p5.name + ' ' + p5.code + '.' + (t5.count ? ' EduVerse shows I am at ' + t5.mastery + '% here.' : '') + ' Start with the key ideas, then give me two short practice questions.'); return; }
      if ((b = t.closest(".uvT"))) { selectTopic(m, b.dataset.t, { focus: true }); return; }
    });
    on(m, q(m, "#uvBelow"), "click", function (e) { var b = e.target.closest("[data-fly]"); if (!b) return; m.backTo = null; m.stage.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" }); focus(m, +b.dataset.fly, { kb: e.detail === 0 }); });
    /* a planet button that has the keyboard focus is shown in the picture too */
    on(m, m.stage, "focusin", function (e) { var c = e.target.closest && e.target.closest(".uvChip"); m.hover = c ? +c.dataset.i : -1; if (m.scene && m.scene.hover) m.scene.hover(m.hover); });
    on(m, m.stage, "focusout", function () { m.hover = -1; if (m.scene && m.scene.hover) m.scene.hover(-1); });
    on(m, document, "keydown", function (e) {
      if (e.key !== "Escape" || m.gone || m.focus < 0 || document.querySelector(".uvBack,.insBack,.sheet.open,.modal:not([hidden])")) return;
      var a = document.activeElement; if (a && a !== document.body && !m.stage.contains(a) && !q(m, "#uvBelow").contains(a)) return;
      e.preventDefault(); if (m.sel) { selectTopic(m, null); return; } focus(m, -1, { back: true });
    });
    on(m, m.panel, "transitionend", function (e) { if (e.target === m.panel) inset(m); });
    var rz = 0; on(m, window, "resize", function () { clearTimeout(rz); rz = setTimeout(function () { if (!m.gone) { inset(m); paintTop(m); } }, 120); });
  }
  function toggleQ(m) {
    if (!m.scene || m.is2d) return; var u = state(), to = m.quality === "low" ? "high" : "low"; u.q = to; EV.save(); m.quality = to;
    m.scene.setQuality(to); paintTop(m); EV.toast(to === "low" ? "Low quality: smoother on slower devices." : "High quality: the full picture.");
  }

  /* ---------- the scene: WebGL, or the 2D version ---------- */
  var glOk = null;
  function hasGL() {
    if (glOk !== null) return glOk;
    try { var c = document.createElement("canvas"), g = c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl"); glOk = !!g; if (g) { var x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } } catch (e) { glOk = false; }
    return glOk;
  }
  var sceneP = null;
  function loadScene() {
    if (window.EVUniverse3D) return Promise.resolve();
    if (sceneP) return sceneP;
    sceneP = new Promise(function (ok, no) { var sc = document.createElement("script"); sc.src = "universe-3d.js"; sc.onload = function () { LOADS.scene++; ok(); }; sc.onerror = function () { sceneP = null; no(new Error("scene")); }; document.head.appendChild(sc); });
    return sceneP;
  }
  function hooks(m) {
    return {
      progress: function (a, b) { if (!m.gone) veil(m, "Building your worlds…", a < b ? "Shaping planet " + Math.min(b, a + 1) + " of " + b + "." : "Almost there."); },
      ready: function () { if (m.gone) return; unveil(m); inset(m); },
      pick: function (i) { if (i >= 0 && i !== m.focus) { m.backTo = null; focus(m, i); } },
      pickTopic: function (i, ti) { var p = m.planets[i]; if (p && p.T[ti] && i === m.focus) selectTopic(m, p.T[ti].id, { turn: false, keep: true }); },
      hover: function (i) { m.hover = i; m.stage.classList.toggle("uvOver", i >= 0); },
      drag: function (on2) { m.stage.classList.toggle("uvDrag", !!on2); if (on2) { var h = q(m, "#uvHint"); if (h) h.classList.add("uvGone"); } },
      place: function (P, Mk, W, H) { place(m, P, Mk, W, H); },
      quality: function (ql) { if (m.gone) return; m.quality = ql; paintTop(m); },
      fail: function () { if (m.gone || m.is2d) return; var s = m.scene; m.scene = null; try { if (s) s.destroy(); } catch (e) { } to2D(m, "The 3D picture stopped on this device, so here is the 2D map."); }
    };
  }
  function to2D(m, why) { m.is2d = true; m.scene = mount2D(m, why); m.quality = "2d"; unveil(m); paintTop(m); paintPanel(m); inset(m); if (m.focus >= 0) m.scene.focus(m.focus, true); }
  function mount(m) {
    var u = state(), force2d = !!(window.EV_UNIVERSE_2D || /[?&]uv2d=1/.test(location.search));
    if (force2d || !hasGL() || !EV.loadThree) { to2D(m, force2d ? "" : "This device cannot draw 3D, so here is the 2D map. Everything else works the same."); return; }
    var had = typeof window.THREE !== "undefined";
    EV.loadThree().then(function () { if (!had) LOADS.three++; return loadScene(); }).then(function () {
      if (m.gone) return;
      var sc = null; try { sc = window.EVUniverse3D.create({ stage: m.stage, host: m.host, planets: m.planets, extent: m.extent, hooks: hooks(m), quality: u.q || "auto", reduced: reduced(), coarse: coarse(), idAt: idAt }); } catch (e) { if (window.console) console.error(e); sc = null; }
      if (!sc) { to2D(m, "This device could not start the 3D picture, so here is the 2D map."); return; }
      m.scene = sc; m.quality = sc.quality(); paintTop(m); inset(m);
    }, function () { if (!m.gone) to2D(m, "The 3D part could not be loaded, so here is the 2D map."); });
  }

  /* the 2D version: the same planets, regions, labels and panel, drawn on plain canvases */
  function mount2D(m, why) {
    var host = m.host, wrap = document.createElement("div"); wrap.className = "uv2"; host.innerHTML = ""; host.appendChild(wrap);
    var bg = document.createElement("canvas"); bg.className = "bg"; bg.setAttribute("aria-hidden", "true"); wrap.appendChild(bg);
    var note = document.createElement("p"); note.className = "uv2Note"; note.textContent = why || ""; wrap.appendChild(note);
    var big = document.createElement("canvas"); big.className = "uv2Big"; big.setAttribute("aria-hidden", "true"); big.hidden = true; wrap.appendChild(big);
    var ins = { right: 0, bottom: 0, top: 0 }, foc = -1, rot = .5, sel = -1, alive = true, raf = 0, btns = [], zoomK = 1, offs = [];
    function geo() { var W = wrap.clientWidth, H = wrap.clientHeight, w = W - ins.right, h = H - ins.bottom - ins.top; return { W: W, H: H, cx: w / 2, cy: ins.top + h / 2, w: w, h: h }; }
    function drawBg() {
      var g = geo(), dpr = Math.min(2, window.devicePixelRatio || 1); if (!g.W || !g.H) return; bg.width = g.W * dpr; bg.height = g.H * dpr; var c = bg.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, g.W, g.H);
      var r = rng(4242), i; for (i = 0; i < 520; i++) { var a = r(), s = a > .97 ? 1.6 : a > .8 ? 1 : .6; c.fillStyle = "rgba(" + (200 + r() * 55 | 0) + "," + (210 + r() * 45 | 0) + ",255," + (.25 + r() * .7).toFixed(2) + ")"; c.beginPath(); c.arc(r() * g.W, r() * g.H, s, 0, TAU); c.fill(); }
      if (foc >= 0) return;
      var k = scale(g), sq = .46; m.planets.forEach(function (p) { c.beginPath(); c.ellipse(g.cx, g.cy, p.orbit * k, p.orbit * k * sq, 0, 0, TAU); c.strokeStyle = "rgba(150,180,255,.22)"; c.lineWidth = 1; c.stroke(); });
      var sr = 2.4 * k, gr = c.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, sr * 5.5); gr.addColorStop(0, "rgba(255,250,235,1)"); gr.addColorStop(.16, "rgba(255,225,150,.95)"); gr.addColorStop(.3, "rgba(255,170,70,.4)"); gr.addColorStop(1, "rgba(255,140,40,0)"); c.fillStyle = gr; c.beginPath(); c.arc(g.cx, g.cy, sr * 5.5, 0, TAU); c.fill();
    }
    function scale(g) { return Math.min(g.w / 2 / (m.extent + 1), g.h / 2 / ((m.extent + 1) * .46)) * .96 * zoomK; }
    function lay() {
      if (!alive) return; var g = geo(), k = scale(g); drawBg();
      btns.forEach(function (b, i) {
        var p = m.planets[i], x = g.cx + Math.cos(p.phase) * p.orbit * k, y = g.cy + Math.sin(p.phase) * p.orbit * k * .46, d = Math.max(narrow() ? 30 : 36, p.R * k * 2 * (p.ring ? 2.1 : 1) * 1.5);
        b.hidden = foc >= 0; b._d = d; var cv = b.firstChild; if (cv._s !== Math.round(d)) { cv._s = Math.round(d); cv.width = cv.height = Math.round(d * Math.min(2, window.devicePixelRatio || 1)); cv.style.width = cv.style.height = d + "px"; disc(cv, p, .6 + i); }
        b.style.transform = "translate(" + (x - d / 2).toFixed(1) + "px," + (y - d / 2).toFixed(1) + "px)"; b._x = x; b._y = y;
      });
      big.hidden = foc < 0; if (foc >= 0) drawBig(); labels();
    }
    function bigGeo() { var g = geo(), p = m.planets[foc], d = Math.min(g.w, g.h) * (p && p.ring ? .92 : .7) * zoomK; return { g: g, d: d, R: d / 2 * (p && p.ring ? .46 : .94) }; }
    function drawBig() {
      var p = m.planets[foc]; if (!p) return; var b = bigGeo(), px = Math.round(Math.min(520, b.d * Math.min(1.5, window.devicePixelRatio || 1)));
      if (big.width !== px) big.width = big.height = px; big.style.width = big.style.height = b.d + "px"; big.style.left = (b.g.cx - b.d / 2) + "px"; big.style.top = (b.g.cy - b.d / 2) + "px";
      disc(big, p, rot, { borders: true, sel: sel });
    }
    function labels() {
      var g = geo(), P = btns.map(function (b) { return { x: b._x, y: b._y, r: b._d / 2, on: foc < 0 }; }), Mk = null, p = m.planets[foc];
      if (p) {
        var b = bigGeo(), cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(p.tilt * .6), st = Math.sin(p.tilt * .6);
        Mk = p.reg.cen.slice(0, p.T.length).map(function (c) {
          var x = c[0] * cr - c[2] * sr, z = c[0] * sr + c[2] * cr, y = c[1], x2 = x * ct - y * st, y2 = x * st + y * ct;
          return { x: b.g.cx + x2 * b.R, y: b.g.cy - y2 * b.R, cx: b.g.cx, vis: sstep(.1, .3, z) };
        });
      }
      place(m, P, Mk, g.W, g.H);
    }
    m.planets.forEach(function (p, i) { var b = document.createElement("div"); b.className = "uv2P"; b.setAttribute("aria-hidden", "true"); b.appendChild(document.createElement("canvas")); b.addEventListener("click", function () { m.backTo = null; focus(m, i); }); wrap.appendChild(b); btns.push(b); });
    /* turning the big planet: drag, or the keyboard arrows on the planet's own button are not needed (the list does it) */
    var drag = null, moved = 0;
    function down(e) { if (foc < 0) return; drag = { x: e.clientX, r: rot }; moved = 0; try { big.setPointerCapture(e.pointerId); } catch (x) { } }
    function move(e) { if (!drag) return; moved = Math.abs(e.clientX - drag.x); rot = drag.r - (e.clientX - drag.x) / (bigGeo().R || 100); if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (alive && foc >= 0) { drawBig(); labels(); } }); }
    function up(e) {
      if (!drag) return; drag = null; if (moved > 6) return; var p = m.planets[foc]; if (!p) return;
      var rc = big.getBoundingClientRect(), b = bigGeo(), x = (e.clientX - rc.left - rc.width / 2) / b.R, y = -(e.clientY - rc.top - rc.height / 2) / b.R, r2 = x * x + y * y; if (r2 > 1) return;
      var z = Math.sqrt(1 - r2), ct = Math.cos(p.tilt * .6), st = Math.sin(p.tilt * .6), ox = x * ct + y * st, oy = -x * st + y * ct, cr = Math.cos(rot), sr = Math.sin(rot), qx = ox * cr + z * sr, qz = -ox * sr + z * cr;
      var id = idAt(p.reg, qx, oy, qz); if (p.T[id]) selectTopic(m, p.T[id].id, { turn: false, keep: true });
    }
    big.addEventListener("pointerdown", down); big.addEventListener("pointermove", move); big.addEventListener("pointerup", up); big.addEventListener("pointercancel", function () { drag = null; });
    var ro = null; if ("ResizeObserver" in window) { ro = new ResizeObserver(function () { lay(); }); ro.observe(wrap); } else { window.addEventListener("resize", lay); offs.push(function () { window.removeEventListener("resize", lay); }); }
    lay();
    return {
      is2d: true, quality: function () { return "2d"; }, setQuality: function () { }, hover: function () { }, redraw: function () { btns.forEach(function (b, i) { b.firstChild._s = 0; }); lay(); },
      setInset: function (x) { ins = { right: x.right || 0, bottom: x.bottom || 0, top: x.top || 0 }; lay(); },
      focus: function (i) { foc = i; sel = -1; zoomK = 1; if (i >= 0) rot = .5; lay(); },
      select: function (ti, turn) { sel = ti; var p = m.planets[foc]; if (p && ti >= 0 && turn) { var c = p.reg.cen[ti]; rot = Math.atan2(c[0], c[2]) * -1 + 0; rot = -Math.atan2(c[0], c[2]); } if (foc >= 0) { drawBig(); labels(); } },
      refresh: function (i) { if (btns[i]) btns[i].firstChild._s = 0; lay(); },
      zoom: function (f) { zoomK = clamp(zoomK / f, .6, 1.6); lay(); },
      info: function () { return { mode: "2d", focus: foc, frames: 0, running: false }; },
      destroy: function () { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); offs.forEach(function (f) { f(); }); host.innerHTML = ""; }
    };
  }

  function teardown(m) {
    if (m.gone) return; m.gone = true;
    try { if (m.scene) m.scene.destroy(); } catch (e) { if (window.console) console.error(e); }
    m.scene = null; m.off.forEach(function (f) { try { f(); } catch (e) { } }); m.off = []; m.timers.forEach(clearTimeout);
    closeDialogs(); if (M === m) M = null;
  }

  /* ------------------------------------------------------------ windows (subject chooser, revise) */
  var DLG = null;
  function closeDialogs() { if (DLG) DLG.close(true); }
  function dialog(html, opener, onClose) {
    closeDialogs();
    var back = document.createElement("div"); back.className = "uvBack"; back.innerHTML = html; document.body.appendChild(back);
    var box = back.firstElementChild, d = { back: back, box: box };
    function key(e) {
      if (!back.isConnected) { document.removeEventListener("keydown", key, true); return; }
      if (document.querySelector(".sheet.open")) return;                      /* Knovo's side sheet is on top */
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); d.close(); return; }
      if (e.key === "Tab") { var f = Array.prototype.filter.call(box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),[tabindex="0"]'), function (x) { return x.offsetParent !== null; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    d.close = function (silent) { if (DLG !== d) return; DLG = null; document.removeEventListener("keydown", key, true); back.remove(); if (onClose) try { onClose(!!silent); } catch (e) { if (window.console) console.error(e); } if (!silent && opener && opener.isConnected) opener.focus({ preventScroll: true }); };
    document.addEventListener("keydown", key, true);
    back.addEventListener("mousedown", function (e) { if (e.target === back) d.close(); });
    DLG = d; box.focus({ preventScroll: true }); return d;
  }

  function chooser(m, opener) {
    var cur = (m.refs || []).slice(), all = allSubjects(), groups = [];
    (EV.LEVELS || []).forEach(function (L) { var subs = L.subjects.filter(function (o) { return all.indexOf(o) >= 0; }); if (subs.length) groups.push({ name: (L.meta && L.meta.short) || L.title, subs: subs }); });
    var h = '<div class="uvDlg" role="dialog" aria-modal="true" aria-labelledby="uvChT" tabindex="-1"><header><div><h2 id="uvChT">Choose my subjects</h2><p class="small muted" style="margin-top:4px">Each subject becomes a planet. Pick 1 to ' + MAXP + '.</p></div><button type="button" class="btn ghost sm" data-x aria-label="Close without saving">✕ Close</button></header>' +
      '<div class="srch"><label class="field" for="uvChQ">Search subjects<input id="uvChQ" type="search" placeholder="For example: Physics" autocomplete="off"></label></div><div class="body" id="uvChBody">';
    groups.forEach(function (g, gi) {
      h += '<fieldset class="uvGrp"><legend>' + esc(g.name) + '</legend><div class="uvOpts">' + g.subs.map(function (o) {
        var k = kindFor(o, hash32("universe:" + o.ref));
        return '<label class="uvOpt" data-n="' + esc((o.s.name + " " + (o.s.code || "") + " " + g.name).toLowerCase()) + '"><input type="checkbox" value="' + esc(o.ref) + '"' + (cur.indexOf(o.ref) >= 0 ? " checked" : "") + '><span><span aria-hidden="true">' + esc(o.s.icon || "") + '</span> ' + esc(o.s.name) + '<small>' + esc(o.s.code || "") + ' · ' + KIND[k.kind].name + '</small></span></label>';
      }).join("") + '</div></fieldset>';
    });
    h += '<p class="small muted" id="uvChNone" hidden style="margin-top:16px">No subject matches that search.</p></div><footer><span id="uvChN" role="status" aria-live="polite" class="small"></span><span class="row"><button type="button" class="btn ghost" data-x>Cancel</button><button type="button" class="btn gold" id="uvChSave">Save my universe</button></span></footer></div>';
    var d = dialog(h, opener), box = d.box, boxes = Array.prototype.slice.call(box.querySelectorAll('input[type=checkbox]')), nEl = box.querySelector("#uvChN"), save = box.querySelector("#uvChSave");
    function count() {
      var n = boxes.filter(function (b) { return b.checked; }).length;
      boxes.forEach(function (b) { b.disabled = !b.checked && n >= MAXP; });
      nEl.textContent = n + " of " + MAXP + " chosen" + (n >= MAXP ? ". That is the most a universe can hold." : n === 0 ? ". Choose at least one." : ".");
      save.disabled = n < 1;
    }
    box.addEventListener("change", count); count();
    box.querySelector("#uvChQ").addEventListener("input", function () {
      var s = this.value.trim().toLowerCase(), any = false;
      Array.prototype.forEach.call(box.querySelectorAll(".uvGrp"), function (g) { var vis = 0; Array.prototype.forEach.call(g.querySelectorAll(".uvOpt"), function (o) { var ok = !s || o.dataset.n.indexOf(s) >= 0; o.hidden = !ok; if (ok) vis++; }); g.hidden = !vis; if (vis) any = true; });
      box.querySelector("#uvChNone").hidden = any;
    });
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-x]")) { d.close(); return; }
      if (e.target.closest("#uvChSave")) {
        var picked = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        if (picked.length < 1 || picked.length > MAXP) return;
        /* keep the order the student already had, new ones at the end */
        var out = cur.filter(function (r) { return picked.indexOf(r) >= 0; }); picked.forEach(function (r) { if (out.indexOf(r) < 0) out.push(r); });
        var u = state(); u.refs = out; EV.save(); d.close(true);
        EV.toast("Your universe now has " + plural(out.length, "planet") + ".");
        if (EV.route && EV.route.name === "universe") EV.render();
      }
    });
    setTimeout(function () { var i = box.querySelector("#uvChQ"); if (i && !coarse()) i.focus(); }, 30);
  }

  /* Revise one topic: that topic's own flashcards (the ones the Weak topics page counts for it), least known first.
     queue = the topics to work through ("Fix my weak topics" passes several). */
  function revise(m, p, queue, qi, opener) {
    var t = queue[qi]; if (!t) return;
    var keys = {}, got = []; try { ((EV.insights.assigned(p.ref).cards || {})[t.id] || []).forEach(function (k) { keys[k] = 1; }); } catch (e) { }
    (EV.cardsFor(p.o) || []).forEach(function (c) { if (keys[c.key]) got.push(c); });
    if (!got.length) {
      if (qi + 1 < queue.length) { revise(m, p, queue, qi + 1, opener); return; }
      EV.toast("No flashcards for this topic yet. Opening the notes."); EV.go("notes-" + p.slug); return;
    }
    var st = S(); got.sort(function (a, b) { var la = (st.cards[a.key] || {}).lv || 0, lb = (st.cards[b.key] || {}).lv || 0; return la - lb || a.d - b.d; });
    var more = queue.slice(qi + 1).length, before = t.state, beforeM = t.count ? t.mastery : null;
    var h = '<div class="uvRev" role="dialog" aria-modal="true" aria-labelledby="uvRvT" tabindex="-1"><div class="hd"><div><span class="eyebrow">' + esc(p.name) + ' · revise a region</span><h2 id="uvRvT">' + esc(t.name) + '</h2></div>' +
      '<button type="button" class="btn ghost sm" data-x aria-label="Close and go back to the planet">✕ Close</button></div>' +
      '<p class="small muted" id="uvRvS" role="status" aria-live="polite" style="margin:0"></p><div id="uvRvDeck"></div>' +
      '<div class="ft"><span class="small muted">' + plural(got.length, "flashcard") + ' in this topic. Flip a card, then choose Got it or Again.</span><span class="row">' +
      (more ? '<button type="button" class="btn" data-nextq>Next topic (' + more + ' left) <span aria-hidden="true">→</span></button>' : '') + '<button type="button" class="btn gold" data-x>Done</button></span></div></div>';
    var chained = false;
    var d = dialog(h, opener, function (silent) {
      if (m.gone || chained) return;
      var ch = refresh(m), mine = ch.filter(function (x) { return x.p === p && x.t.id === t.id; })[0];
      /* the panel was drawn again, so put the keyboard focus on the same control as before */
      var again = m.panel.querySelector("[data-rev]") || m.panel.querySelector("[data-fix]") || m.panel.querySelector('.uvT[aria-expanded="true"]') || m.panel; if (!silent) again.focus({ preventScroll: true });
      if (mine) EV.toast(mine.t.state === "green" ? "✨ " + mine.t.name + " is now Strong. Look at it shine." : mine.t.state === "red" ? mine.t.name + " still needs work. Try it again soon." : mine.t.name + ": " + STATE[mine.t.state] + ".");
    });
    function status() {
      var now = null; try { now = (EV.insights.topics(p.ref) || []).filter(function (x) { return x.id === t.id; })[0]; } catch (e) { }
      var s = d.box.querySelector("#uvRvS"); if (!s || !now) return;
      s.innerHTML = ICON[now.state] + " " + STATE[now.state] + (now.count ? " · mastery " + now.mastery + "%" : "") + (beforeM !== null && now.count && now.mastery !== beforeM ? " (was " + beforeM + "%)" : before !== now.state ? " (was " + STATE[before] + ")" : "");
    }
    status();
    EV.deck(d.box.querySelector("#uvRvDeck"), got, "🪐 " + t.name, function () { status(); });
    d.box.addEventListener("click", function (e) {
      if (e.target.closest("[data-x]")) { d.close(); return; }
      if (e.target.closest("[data-nextq]")) { chained = true; d.close(true); refresh(m); var nt = queue[qi + 1]; if (nt) selectTopic(m, nt.id, { keep: true }); revise(m, p, queue, qi + 1, opener); }
    });
  }

  /* ------------------------------------------------------------ route, back button, achievement */
  var parse0 = EV.parse;
  EV.parse = function () { var h = (location.hash || "").slice(1); if (h === "universe") return { name: "universe" }; return parse0.apply(this, arguments); };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments); if (EV.route && EV.route.name === "universe" && c) c.label = "Your Universe"; return c; };
  if (EV.backnav) {
    try {
      EV.backnav.parent("universe", function () { return { to: "#dashboard", label: "Dashboard" }; }); EV.backnav.title("universe", function () { return "Your Universe"; });
      EV.backnav.overlay({ id: "uvDialog", isOpen: function () { return !!DLG; }, close: function () { if (DLG) DLG.close(); } });
    } catch (e) { }
  }
  /* one extra achievement. It sits with the flashcard set (s:2) so the achievement wheel's first set is not made harder. */
  var badges0 = EV.badges;
  if (typeof badges0 === "function") EV.badges = function (raw) {
    var b = badges0.apply(this, arguments), st = S(), ok = !!(st.universe && st.universe.wb), t = "World builder";
    if (!ok && !raw && (st.badgeSeen || []).indexOf(t) >= 0) ok = true;
    b.push({ ok: ok, ic: "🪐", t: t, d: "Make every topic of one subject Strong in Your Universe", s: 2 });
    return b;
  };

  EV.universe = {
    open: function () { EV.go("universe"); },
    refs: function () { return chosenRefs(); },
    model: function () { return M ? M.planets : []; },
    kindOf: function (ref) { var o = EV.BYREF[ref]; if (!usable(o)) return null; var k = kindFor(o, hash32("universe:" + ref)); return { kind: k.kind, name: KIND[k.kind].name }; },
    /* numbers the tests read: is a page open, what is in focus, how the scene is doing, how many things are still held */
    info: function () {
      var s = M && M.scene ? M.scene.info() : null;
      return { open: !!M, focus: M ? M.focus : -1, sel: M ? M.sel : null, is2d: !!(M && M.is2d), quality: M ? M.quality : "", listeners: M ? M.off.length : 0, scene: s, loads: { three: LOADS.three, scene: LOADS.scene }, dialog: !!DLG,
        canvases: document.querySelectorAll("canvas.uvGL").length };
    },
    _probe: function (x, y, w, h) { return M && M.scene && M.scene.probe ? M.scene.probe(x, y, w, h) : null; },
    _focus: function (i, o) { if (M) focus(M, i, o); }, _select: function (tid) { if (M) selectTopic(M, tid, { keep: true }); }, _refresh: function () { return M ? refresh(M) : []; }
  };
})();
