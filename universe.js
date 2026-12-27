/* EduVerse · universe.js: "Your Universe" (#universe).

   WHAT IT IS
   Every subject the student chooses is a planet around one star. Every topic of that subject owns a region of the
   planet's surface. The regions change with what the student has learned:
     Not started   the planet's own colours, quieter, no lights
     Early days    a few dim lights            (a few results so far)
     Getting there patches of life, dim lights
     Strong        the region is alive: colour, cloud, bright lights on the night side
     Needs work    a red, restless glow        (the weak topics; tapping one starts revision on it)
   A planet with every topic Strong gets a soft aura and earns the "World builder" achievement.
   Extras that follow the student's work: one moon for each Strong topic (up to 8), rings that fill in on the ringed
   giants, an aurora while a study streak is going, a comet when flashcards are due another look, a flare of the star
   when a topic becomes Strong.
   Things to do: drag a planet to spin it, tap a region, launch a probe (3 quick cards on the weakest region), take a
   tour, name the star system, save a picture, catch the comet. All of it works from the keyboard too. None of it
   gives XP.

   WHERE THE NUMBERS COME FROM
   Nothing is scored here. The topics, their mastery, their confidence and their five states are exactly what
   EV.insights.topics(ref) gives (insights.js: flashcards, answers, ticked notes and open mistakes, recent work counts most).
   "How lit a planet is" = the average of its topics' mastery, where a topic not started counts as 0 and an
   "Early days" topic (only a few results) counts for at most half of its mastery.

   IT MUST STAY LIGHT (the first version froze the browser while planets were made)
   - This file does no heavy sums. Surfaces, region maps and the sky are made by the forge in universe-3d.js, in a Web
     Worker (or in slices of a few milliseconds when workers are missing), and kept in IndexedDB.
   - The planets (WORLD) and the 3D engine are KEPT when the student leaves the page, paused: coming back shows the
     system at once and makes nothing again. Only planets that are new are made. A change of mastery repaints the
     small data picture of the planet, never its surface. The engine is let go after 10 minutes away (checked when the
     student moves between pages or tabs, so no timer runs while away).
   - Small pictures on the page (planet buttons, the list) are drawn one at a time in spare moments and remembered.

   FILES
   universe.js      this file: the page, the model, the panel, the planet list, the subject chooser, the windows (revise,
                    probe, comet, name), the 2D version (no WebGL, or WebGL failed) and the small planet pictures.
   universe-3d.js   the forge and the WebGL scene. Fetched only when this page is opened (with
                    vendor/three-r128.min.js, through EV.loadThree, when the device can draw 3D), never on other pages.

   SAVED ON THE DEVICE   EV.ST.universe = { refs:[subject refs, 1 to 10], q:'auto'|'high'|'low', hint:1 once the student has
                         flown to a planet, wb:1 once a planet was fully mastered, name:'the name of the star system' }
   No server, no Knovo credits, no external requests.

   Study tonight goes to the topic that needs the student most and starts 3 quick cards. Friends' skies
   (#universe-sky-<FRIEND CODE>, server-changes/friend-chat.sql) show a friend's planets in their colours; a beam is a
   message about one topic (friend-chat.js).
   Public: EV.universe.open() · .refs() · .model() · .info() (numbers used by the tests) */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views || EV.universe) return;
  var V = EV.views, esc = EV.esc;
  function S() { return EV.ST; }
  var DAY = 864e5, MAXP = 10, RW = 512, AW = 256, AH = 128, PI = Math.PI, TAU = PI * 2, AWAY = 6e5, OLD = 14 * DAY;
  var STATE = { none: "Not started", early: "Early days", red: "Needs work", amber: "Getting there", green: "Strong" };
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
  var NARROW = null;                              /* asked many times a second; reading the window's width can make the browser lay the page out */
  function narrow() { if (NARROW === null) NARROW = window.innerWidth < 900; return NARROW; }
  window.addEventListener("resize", function () { NARROW = null; });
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
    terran: { name: "Living world", type: 0, R: 1.15, rank: 3, clouds: .95, spec: 1, bump: 1.1, air: 1, P: [.05, .80, 1, 0], Q: [1.35, 1, 1, 0],
      v: { A: { pal: pal("051238 0d4470 3a6420 a08656 6d5e4f eef3fa"), atmo: hex("5a9cff"), light: hex("ffc773") },
           B: { pal: pal("041a33 0f5a68 2a6a35 8f844f 63594a eef5f7"), atmo: hex("4db3f2"), light: hex("ffd18a") } } },
    ocean: { name: "Ocean world", type: 0, R: 1.2, rank: 4, clouds: 1.15, spec: 1.15, bump: 1, air: 1.1, P: [.27, .87, .7, -.2], Q: [1.7, 1.2, 1, 0],
      v: { A: { pal: pal("030f40 0a5a85 36702e cdb880 6a6052 f2f6fb"), atmo: hex("4d9eff"), light: hex("ffd08a") },
           B: { pal: pal("03183a 0c6f7a 3d7a2c d9c489 6e6455 f2f7f8"), atmo: hex("52c2f0"), light: hex("ffe0a0") } } },
    exotic: { name: "Exotic world", type: 0, R: 1.1, rank: 5, clouds: .7, spec: .9, bump: 1.1, air: 1.05, P: [.03, .85, 1.1, .05], Q: [1.5, .8, 1, 0],
      v: { A: { pal: pal("00261f 0d7358 6b2a6b bf8c59 4d384d e6f2e6"), atmo: hex("4df2b3"), light: hex("99ffcc") },
           B: { pal: pal("0a0838 332e8c 8c2e4d cc9980 59404d f2e6f2"), atmo: hex("b380ff"), light: hex("ffb3e6") } } },
    desert: { name: "Desert world", type: 4, R: 1.0, rank: 2, clouds: 0, spec: 0, bump: 1.3, air: .55, P: [22, 1, .88, .6], Q: [1, 0, 1, 0],
      v: { A: { pal: pal("38241a 99522a cc944d e6c794 4d261a f2ede6"), atmo: hex("ffa666"), light: hex("99e6ff") },
           B: { pal: pal("2e1a17 8c3a24 bf6b3d d9a67a 401a14 f2e9e4"), atmo: hex("ff8c5a"), light: hex("a6ecff") } } },
    rocky: { name: "Rocky world", type: 3, R: .85, rank: 1, clouds: 0, spec: 0, bump: 1.5, air: .3, P: [1, 1, .5, 1], Q: [1, 0, 1, 0],
      v: { A: { pal: pal("3d3d42 8c8a85 6b5a4d c7c4bd 000000 000000"), atmo: hex("99aacc"), light: hex("8fe3ff") },
           B: { pal: pal("47261c 9e5a3d 73402e d9a68c 000000 000000"), atmo: hex("e6997a"), light: hex("9be8ff") },
           C: { pal: pal("3a2c24 9a7a52 b06a3a d9c09a 000000 000000"), atmo: hex("d9b380"), light: hex("9be8ff") } } },
    ice: { name: "Ice world", type: 2, R: .95, rank: 8, clouds: 0, spec: .7, bump: 1.2, air: .5, P: [1, .6, .72, .3], Q: [2.2, 0, 1, 0],
      v: { A: { pal: pal("e6edf5 a6bfd9 6b4033 5a7a99 000000 fafcff"), atmo: hex("99ccff"), light: hex("66e0ff") },
           B: { pal: pal("def2f0 8cc7c7 2e4d66 4d8c8c 000000 f7ffff"), atmo: hex("80e6e6"), light: hex("80ffe6") },
           C: { pal: pal("ece6f5 b8a6d9 593a66 7a6699 000000 fcfaff"), atmo: hex("c2a6ff"), light: hex("d9b3ff") } } },
    gas: { name: "Gas giant", type: 1, R: 1.9, rank: 6, clouds: 0, spec: 0, bump: 0, air: .8, P: [9, 1, -.32, .17], Q: [1.2, 1, .5, .35],
      v: { A: { pal: pal("d9bf99 9e6b42 e6d9c2 6b4530 c2452e 73665a"), atmo: hex("ffcc99"), light: hex("b3e6ff") },
           B: { pal: pal("2e59bf 173a8c 6b9ee6 d9e6f7 e6f0ff 1a2e66"), atmo: hex("6699ff"), light: hex("b3f0ff") },
           C: { pal: pal("e6b3cc a66b99 f2d9e6 73477a ffe0b3 59405e"), atmo: hex("ffb3e0"), light: hex("ffe6b3") },
           E: { pal: pal("5ac2a6 2e8073 b3e6d0 1f5a59 f2f2c2 1f4d4d"), atmo: hex("73f2cc"), light: hex("ccfff0") } } },
    ringed: { name: "Ringed giant", type: 1, R: 1.6, rank: 7, clouds: 0, spec: 0, bump: 0, air: .8, P: [12, .65, .3, .09], Q: [2.5, 1, .45, .22], ring: 1,
      v: { D: { pal: pal("e6cc8c c29e5a f2e6c2 99733d f2e0b3 7a664d"), atmo: hex("ffd98c"), light: hex("b3e6ff"), ring: pal("d9c8a6 a68c66") },
           C: { pal: pal("bfa6d9 8c66b3 e0d0f2 5a3d80 f2d9ff 473366"), atmo: hex("c299ff"), light: hex("ffe0b3"), ring: pal("cfc0e6 8f7ab3") } } }
  };
  var RULES = [
    [/further math/i, "gas", "B"], [/additional math/i, "ice", "B"], [/statistic/i, "ice", "C"], [/math/i, "ice", "A"],
    [/physics/i, "ringed", "D"], [/chemistry/i, "exotic", "A"], [/marine/i, "ocean", "A"], [/biology/i, "terran", "A"],
    [/environment/i, "terran", "B"], [/food/i, "terran", "B"], [/geograph/i, "terran", "A"], [/travel/i, "ocean", "B"],
    [/global/i, "terran", "B"], [/pakistan/i, "terran", "B"], [/computer/i, "gas", "B"], [/\bict\b|information/i, "ice", "B"],
    [/account/i, "gas", "E"], [/business/i, "desert", "A"], [/econom/i, "gas", "A"], [/commerce/i, "desert", "B"],
    [/history/i, "desert", "B"], [/islamiyat/i, "ocean", "B"], [/sociolog/i, "exotic", "B"], [/law/i, "gas", "C"],
    [/thinking/i, "ice", "C"], [/literature/i, "exotic", "B"], [/first language/i, "ringed", "C"], [/second language/i, "exotic", "B"], [/english/i, "ocean", "A"], [/urdu/i, "terran", "A"],
    [/media/i, "ringed", "C"], [/\bart\b/i, "gas", "C"], [/psycholog/i, "exotic", "B"], [/design/i, "ice", "C"]
  ];
  function kindFor(o, seed) {
    var nm = String(o.s.name || "");
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(nm)) return { kind: RULES[i][1], v: RULES[i][2] };
    var ks = Object.keys(KIND), k = ks[seed % ks.length], vs = Object.keys(KIND[k].v); return { kind: k, v: vs[(seed >>> 8) % vs.length] };
  }

  /* ------------------------------------------------------------ small jobs, a few milliseconds at a time */
  var LQ = [], lqOn = false;
  function later(fn) { LQ.push(fn); if (!lqOn) { lqOn = true; setTimeout(runLater, 0); } }
  function runLater() {
    var t0 = performance.now();
    while (LQ.length && performance.now() - t0 < 2) { var f = LQ.shift(); try { f(); } catch (e) { if (window.console) console.error(e); } }
    var d = performance.now() - t0, st = STEPS.spare || (STEPS.spare = { max: 0, n: 0, sum: 0 }); st.n++; st.sum += d; if (d > st.max) st.max = d;
    if (LQ.length) setTimeout(runLater, 6); else lqOn = false;
  }
  /* bigger pieces of the page (the row of planets, the labels, the list under the map) are written one per picture frame:
     the browser then lays out one piece at a time instead of all of them in one long go */
  var FQ = [], fqOn = false;
  function perFrame(fn) { FQ.push(fn); if (!fqOn) { fqOn = true; requestAnimationFrame(runFrame); } }
  function runFrame() { setTimeout(function () { var f = FQ.shift(); if (f) try { f(); } catch (e) { if (window.console) console.error(e); } if (FQ.length) requestAnimationFrame(runFrame); else fqOn = false; }, 0); }
  function forge() { return window.EVUniverse3D ? window.EVUniverse3D.forge : null; }
  /* how long the page's own steps take (the longest of each kind, in milliseconds): the tests read these, and they cost nothing */
  var STEPS = {}, TIMES = { open: 0, model: 0, ready: 0, at: 0 };
  function timed(name, fn) { return function () { var t0 = performance.now(), r = fn.apply(this, arguments), d = performance.now() - t0, e = STEPS[name] || (STEPS[name] = { max: 0, n: 0, sum: 0 }); e.n++; e.sum += d; e.last = d; if (d > e.max) e.max = d; return r; }; }

  /* ------------------------------------------------------------ the regions of a planet (one per topic)
     The map is made by the forge: ids[v*W+u] = which topic owns that point (same layout as the 3D sphere's texture),
     edge = how close a border is, cen = the middle of each region. */
  function idAt(reg, x, y, z) {
    var v = 1 - Math.acos(clamp(y, -1, 1)) / PI, u = Math.atan2(z, -x) / TAU; if (u < 0) u += 1;
    return reg.ids[Math.min(reg.H - 1, (v * reg.H) | 0) * reg.W + Math.min(reg.W - 1, (u * reg.W) | 0)];
  }

  /* ------------------------------------------------------------ the model: planets and their topics */
  function lifeOf(t) {
    if (!t.count) return 0; var m = clamp((t.mastery || 0) / 100, 0, 1);
    if (t.state === "early") return .16 + .14 * m;
    if (t.state === "red") return .05 + .1 * m;
    if (t.state === "amber") return .32 + .22 * clamp((t.mastery - 40) / 30, 0, 1);      /* patches of life: clearly less than a strong region */
    return .8 + .2 * clamp((t.mastery - 70) / 30, 0, 1);
  }
  function makePlanet(ref) {
    var o = EV.BYREF[ref]; if (!usable(o)) return null;
    var seed = hash32("universe:" + ref), r = rng(seed), k = kindFor(o, seed), K = KIND[k.kind], vr = K.v[k.v] || K.v[Object.keys(K.v)[0]];
    var dh = (r() - .5) * .05, br = .95 + r() * .1, R = K.R * 1.22 * (.92 + r() * .16);
    var p = { ref: ref, o: o, slug: o.slug, name: o.s.name, code: o.s.code || "", icon: o.s.icon || "🪐", level: (o.level && o.level.meta && o.level.meta.short) || (o.level && o.level.title) || "",
      seed: seed, kind: k.kind, kindName: K.name, type: K.type, rank: K.rank, R: R,
      pal: vr.pal.map(function (c) { return shift(c, dh, br); }), atmo: shift(vr.atmo, dh, 1), light: vr.light.slice(),
      clouds: K.clouds, spec: K.spec, bump: K.bump, air: K.air, P: K.P.slice(), Q: K.Q.slice(), sv: [5 + r() * 90, 5 + r() * 90, 5 + r() * 90],
      tilt: (r() - .5) * (K.type === 1 ? .9 : .6), spinS: (K.type === 1 ? .075 : .045) * (.8 + r() * .4), ring: null, T: [], dataVer: 0,
      reg: null, regSig: "", regWant: "", regAsk: "", alb: null, albAsk: false, pics: {}, sig: "", sel: -1, warm: 0, moonN: 0, aurora: 0, counts: { none: 0, early: 0, red: 0, amber: 0, green: 0 }, weak: [], soft: [], lit: 0, started: 0, last: 0, full: false, lifeB: new Uint8Array(1), weakB: new Uint8Array(1) };
    if (K.type === 0) { p.P[0] += (r() - .5) * .06; p.Q[0] *= .9 + r() * .2; }
    if (K.type === 1) { p.P[0] = Math.round(p.P[0] + (r() - .5) * 4); p.P[2] = (r() < .5 ? -1 : 1) * (.2 + r() * .25); p.Q[0] = r() * TAU; p.P[3] *= .8 + r() * .5; }
    if (K.ring) { p.ring = { inner: 1.32 + r() * .1, outer: 2.05 + r() * .2, seed: (seed ^ 0x51ed) >>> 0, pal: vr.ring || [[.85, .8, .7], [.6, .55, .45]] }; p.tilt = (r() < .5 ? -1 : 1) * (.32 + r() * .2); }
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
  function dstr(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  /* the student's streak of days, if it is still going (today or yesterday was a study day) */
  function streakNow() { var s = S().streak; if (!s || !s.count || !s.last) return 0; var now = new Date(); return s.last === dstr(now) || s.last === dstr(new Date(now.getTime() - DAY)) ? s.count : 0; }
  function topicsOf(p) {
    var T = []; try { T = EV.insights.topics(p.ref) || []; } catch (e) { T = []; }
    /* a friend's planet: the same topics, in the friend's colours (a letter for each), with none of my own numbers */
    if (p.sky != null) T = T.map(function (t, i) { var k = SKY_STATE[p.sky.charAt(i)] || "none"; return { id: t.id, name: t.name, sub: t.sub, ref: t.ref, size: t.size, state: k, count: k === "none" ? 0 : 1, mastery: SKY_LOOK[k], conf: 1, last: 0, cardsTotal: t.cardsTotal }; });
    p.T = T; var n = T.length, N = Math.max(1, n), c = { none: 0, early: 0, red: 0, amber: 0, green: 0 }, sum = 0, last = 0;
    p.lifeB = new Uint8Array(N); p.weakB = new Uint8Array(N);
    T.forEach(function (t, i) {
      c[t.state] = (c[t.state] || 0) + 1; sum += !t.count ? 0 : t.state === "early" ? (t.mastery || 0) * Math.min(1, (t.conf || 0) / .3) * .5 : (t.mastery || 0); if (t.last > last) last = t.last;
      p.lifeB[i] = Math.round(255 * lifeOf(t)); p.weakB[i] = t.state === "red" ? 255 : 0;
    });
    p.counts = c; p.lit = p.sky != null ? p.skyLit : n ? Math.round(sum / n) : 0; p.last = last; p.full = n > 0 && c.green === n;
    p.weak = T.filter(function (t) { return t.state === "red"; }).sort(function (a, b) { return a.mastery - b.mastery || b.size - a.size; });
    p.soft = T.filter(function (t) { return t.state === "amber"; }).sort(function (a, b) { return a.mastery - b.mastery || b.size - a.size; });
    p.started = n - c.none;
    /* one moon for each Strong topic (the sky holds 8), an aurora while a streak of days is going and this subject was part of it */
    p.moonN = Math.min(8, c.green); var sk = streakNow(); p.aurora = sk >= 2 && last && Date.now() - last < 2 * DAY ? clamp(.5 + sk * .06, 0, 1) : 0;
    p.regWant = p.seed + "|" + N + "|" + (n ? T.map(function (t) { return Math.round(t.size || 1); }).join(",") : "1");
    if (p.reg && p.reg.n !== N) { p.reg = null; p.regSig = ""; p.sel = -1; }        /* the list of topics changed: the old map does not fit */
    var sig = T.map(function (t) { return t.state + t.mastery; }).join("|") + "#" + p.moonN + "#" + p.aurora;
    if (sig !== p.sig) { p.sig = sig; fillData(p, p.sel == null ? -1 : p.sel); }
    return p;
  }
  /* The 3D planet reads a small data picture (red = how alive, green = weak, blue = border, alpha = the chosen region).
     It is painted by the engine on its own thread from the region map and these few numbers; here only "it changed" is noted. */
  function fillData(p, sel) { p.sel = sel; p.dataVer++; }
  /* ask the forge for a planet's region map (only when the list of topics is new) */
  function askRegion(p) {
    var F = forge(); if (!F || !p.regWant || p.regSig === p.regWant || p.regAsk === p.regWant) return;
    var want = p.regAsk = p.regWant, n = p.T.length;
    F.request("reg", { w: RW, seed: p.seed, n: Math.max(1, n), sizes: n ? p.T.map(function (t) { return Math.round(t.size || 1); }) : [1] }, { pri: 0 }).promise.then(function (out) {
      if (p.regAsk === want) p.regAsk = ""; if (p.regWant !== want) { askRegion(p); return; }
      var cen = []; for (var i = 0; i < out.n; i++) cen.push([out.cen[i * 3], out.cen[i * 3 + 1], out.cen[i * 3 + 2]]);
      p.reg = { n: out.n, W: out.w, H: out.h, ids: out.ids, edge: out.edge, cen: cen, share: Array.prototype.slice.call(out.share) }; p.regSig = want;
      if (p.sel >= out.n) p.sel = -1; fillData(p, p.sel == null ? -1 : p.sel); lookChanged(p);
    }, function () { if (p.regAsk === want) p.regAsk = ""; });
  }
  /* the small flat picture of a planet (only the 2D version asks; the 3D scene hands it over with the surface) */
  function askFlat(p) {
    var F = forge(), U = window.EVUniverse3D; if (!F || p.alb || p.albAsk) return; p.albAsk = true;
    F.request("surf", U.surfSpec(p, 256, true), { pri: 1, key: U.surfKey(p, 256) + "|flat" }).promise.then(function (out) { p.albAsk = false; p.alb = out.alb; lookChanged(p); }, function () { p.albAsk = false; });
  }
  /* a planet's map or surface has arrived: draw its small pictures again, and tell the scene when the map changed */
  function repic(p) { var m = M; if (!m || m.gone) return -1; var i = m.planets.indexOf(p); if (i < 0) return -1; Array.prototype.forEach.call(m.el.querySelectorAll('canvas[data-pl="' + i + '"]'), function (c) { pic(c, p, +c.dataset.rot); }); return i; }
  function lookChanged(p) { var i = repic(p); if (i >= 0 && M.scene) M.scene.refresh(i); }
  function tIndex(p, tid) { for (var i = 0; i < p.T.length; i++) if (p.T[i].id === tid) return i; return -1; }

  /* ------------------------------------------------------------ which subjects */
  function state() { var st = S(); if (!st.universe || typeof st.universe !== "object") st.universe = { refs: null, q: "auto" }; return st.universe; }
  /* subjects that have something to map (flashcards or notes). Worked out once: asking every subject for its cards made the chooser slow to open. */
  var SUBS = null;
  function allSubjects() {
    if (SUBS && SUBS.n === (EV.SUBJ || []).length && SUBS.f === !!EV.flashReady) return SUBS.list;
    var list = (EV.SUBJ || []).filter(function (o) { if (!usable(o)) return false; var f = o.s.flash; return (Array.isArray(f) ? f.length : (EV.cardsFor(o) || []).length) || (EV.notesOf(o) || []).length; });
    SUBS = { n: (EV.SUBJ || []).length, f: !!EV.flashReady, list: list }; return list;
  }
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
  /* one lit ball: px wide canvas, turned by rot (radians), light from the upper left */
  function discJob(cv, p, rot, opt) {
    opt = opt || {}; var n = cv.width, g = cv.getContext("2d", { willReadFrequently: true }), alb = p.alb, reg = p.reg; if (!g || !alb || !reg) return false;
    var img = g.createImageData(n, n), d = img.data, L = p.lifeB, Wk = p.weakB, ring = p.ring, k = ring ? .46 : .94, R = n / 2 * k, c = n / 2;
    var cr = Math.cos(rot || 0), sr = Math.sin(rot || 0), ct = Math.cos(p.tilt * .6), stt = Math.sin(p.tilt * .6), lx = -.52, ly = .5, lz = .69, sel = opt.sel == null ? -1 : opt.sel, at = p.atmo, li = p.light;
    var py = 0;
    /* some rows of the picture: stops when the time is used up (false = more to do) */
    function rows(ms) { var t0 = performance.now(); for (; py < n; py++) { if ((py & 3) === 0 && py && performance.now() - t0 > ms) return false; for (var px = 0; px < n; px++) {
      var x = (px + .5 - c) / R, y = -(py + .5 - c) / R, r2 = x * x + y * y; if (r2 > 1.0) continue;
      var z = Math.sqrt(1 - r2), ox = x * ct + y * stt, oy = -x * stt + y * ct, oz = z;             /* undo the tilt */
      var qx = ox * cr + oz * sr, qz = -ox * sr + oz * cr; ox = qx; oz = qz;                            /* undo the spin */
      var v = 1 - Math.acos(clamp(oy, -1, 1)) / PI, u = Math.atan2(oz, -ox) / TAU; if (u < 0) u += 1;
      var ri = Math.min(reg.H - 1, (v * reg.H) | 0) * reg.W + Math.min(reg.W - 1, (u * reg.W) | 0), fu = u * AW - .5, fv = clamp(v * AH - .5, 0, AH - 1), iu = Math.floor(fu), iv = Math.floor(fv), tu = fu - iu, tv = fv - iv;
      var u0 = ((iu % AW) + AW) % AW, u1 = (u0 + 1) % AW, v1 = Math.min(AH - 1, iv + 1), a00 = (iv * AW + u0) * 4, a10 = (iv * AW + u1) * 4, a01 = (v1 * AW + u0) * 4, a11 = (v1 * AW + u1) * 4, w00 = (1 - tu) * (1 - tv), w10 = tu * (1 - tv), w01 = (1 - tu) * tv, w11 = tu * tv;
      var br = alb[a00] * w00 + alb[a10] * w10 + alb[a01] * w01 + alb[a11] * w11, bg = alb[a00 + 1] * w00 + alb[a10 + 1] * w10 + alb[a01 + 1] * w01 + alb[a11 + 1] * w11, bb = alb[a00 + 2] * w00 + alb[a10 + 2] * w10 + alb[a01 + 2] * w01 + alb[a11 + 2] * w11, grow = (alb[a00 + 3] * w00 + alb[a10 + 3] * w10 + alb[a01 + 3] * w01 + alb[a11 + 3] * w11) / 255;
      var id = reg.ids[ri], life = L[id] / 255, weak = Wk[id] / 255, lum = (.3 * br + .59 * bg + .11 * bb), sr0 = (lum + (br - lum) * .74) * .86, sg0 = (lum + (bg - lum) * .74) * .86, sb0 = (lum + (bb - lum) * .74) * .86;
      var hsh = (Math.imul(ri | 0, 2654435761) ^ (id * 83492791)) >>> 0, rnd = (hsh % 1000) / 1000, al = sstep(grow - .13, grow + .13, life * 1.26 - .13);
      var r = sr0 + (br - sr0) * al, gg = sg0 + (bg - sg0) * al, b = sb0 + (bb - sb0) * al;
      if (weak) { r = r * .55 + 20; gg *= .32; b *= .3; }
      var nl = x * lx + y * ly + z * lz, day = sstep(-.1, .25, nl), dif = Math.max(0, nl) * .95 + .05;
      r *= dif * day; gg *= dif * day; b *= dif * day;
      var night = 1 - sstep(-.15, .2, nl);
      if (al > .5 && rnd > 1 - life * .07) { r += li[0] * 235 * night; gg += li[1] * 235 * night; b += li[2] * 235 * night; }
      if (weak) { var ck = 1 - Math.abs(grow * 6 % 1 - .5) * 2, gl = (.22 + .78 * sstep(.55, .95, ck)) * (.5 + .5 * night); r += 235 * gl; gg += 70 * gl * (ck > .9 ? 2 : 1); b += 14 * gl; }
      var rim = Math.pow(1 - z, 2.6) * sstep(-.3, .4, nl) * p.air * (.65 + .35 * p.lit / 100);
      r += at[0] * 255 * rim * .8; gg += at[1] * 255 * rim * .8; b += at[2] * 255 * rim * .8;
      if (opt.borders) { var e = reg.edge[ri] / 255; if (e > .45) { var bo = (e - .45) * (id === sel || sel < 0 ? .5 : .28) * (.4 + day); r += 150 * bo; gg += 200 * bo; b += 255 * bo; } if (id === sel) { r += 26; gg += 20; b += 2; } }
      var o = (py * n + px) * 4, a = clamp((1 - Math.sqrt(r2)) * R * 1.2, 0, 1);
      d[o] = r > 255 ? 255 : r; d[o + 1] = gg > 255 ? 255 : gg; d[o + 2] = b > 255 ? 255 : b; d[o + 3] = 255 * a;
    } } return true; }
    function end() {
    g.clearRect(0, 0, n, n);
    function arc(front) {
      if (!ring) return; g.save(); g.translate(c, c); g.rotate(-p.tilt * .6); g.scale(1, .28);
      for (var q = 0; q < 5; q++) { var rr = R * (ring.inner + (ring.outer - ring.inner) * (q + .5) / 5), cc = ring.pal[q % 2]; g.beginPath(); g.arc(0, 0, rr, front ? 0 : PI, front ? PI : TAU); g.lineWidth = Math.max(1, R * (ring.outer - ring.inner) / 5 * .82); g.strokeStyle = "rgba(" + Math.round(cc[0] * 255) + "," + Math.round(cc[1] * 255) + "," + Math.round(cc[2] * 255) + "," + (q === 2 ? .25 : .7) + ")"; g.stroke(); }
      g.restore();
    }
    arc(false); var tmp = document.createElement("canvas"); tmp.width = tmp.height = n; tmp.getContext("2d", { willReadFrequently: true }).putImageData(img, 0, 0); g.drawImage(tmp, 0, 0); arc(true);
    }
    return { rows: rows, end: end };
  }
  function disc(cv, p, rot, opt) { var j = discJob(cv, p, rot, opt); if (!j) return false; j.rows(1e9); j.end(); return true; }
  /* A small planet picture on the page. Until the forge has made the planet a soft ball in its colours is shown. A finished
     picture is remembered, so drawing the page again costs nothing; a new one is drawn in a spare moment. */
  function rgb(c, k) { return "rgb(" + Math.round(clamp(c[0] * k, 0, 1) * 255) + "," + Math.round(clamp(c[1] * k, 0, 1) * 255) + "," + Math.round(clamp(c[2] * k, 0, 1) * 255) + ")"; }
  function pic(cv, p, rot) {
    var key = rot + "|" + p.sig + "|" + p.regSig; cv._want = key;
    if (!p.alb || !p.reg) { cv.style.background = "radial-gradient(circle at 36% 32%," + rgb(p.pal[p.type === 3 ? 1 : 2], .75) + "," + rgb(p.pal[1], .5) + " 46%,#05070c 60%,transparent 62%)"; return; }
    if (cv._drawn === key) return;                             /* this canvas shows exactly this already */
    function put(src) { var g = cv.getContext("2d", { willReadFrequently: true }); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0, cv.width, cv.height); cv.style.background = ""; cv._drawn = key; }
    var hit = p.pics[key]; if (hit && hit.done) { put(hit.c); return; }
    if (hit) { hit.wait.push(cv); return; }                    /* being drawn already: this canvas is filled with the others */
    var job = p.pics[key] = { c: null, done: false, wait: [cv] }, ks = Object.keys(p.pics); if (ks.length > 6) delete p.pics[ks[0]];
    var c = document.createElement("canvas"), dj = null; c.width = c.height = 88;
    later(function step() {                                   /* a few rows in each spare moment */
      if (p.pics[key] !== job) return; if (!dj) dj = discJob(c, p, rot); if (!dj) { delete p.pics[key]; return; }
      if (!dj.rows(3)) { later(step); return; } dj.end(); job.c = c; job.done = true;
      job.wait.forEach(function (w) { if (w._want === key && w.isConnected) { cv = w; put(c); } }); job.wait = [];
    });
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
      ".uvPl{position:absolute;left:0;top:0;display:grid;justify-items:center;gap:0;transform:translate3d(-9999px,0,0);pointer-events:auto;cursor:pointer;padding:5px 10px 7px;white-space:nowrap;text-shadow:0 1px 5px #000,0 0 2px #000,0 0 14px rgba(0,0,0,.9);will-change:transform,opacity;min-width:44px}" +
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
      ".uvBtn{min-height:40px;min-width:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(8,11,17,.86);color:#f1f3ed;font-weight:600;font-size:.82rem;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;flex:0 0 auto}" +
      ".uvBtn:hover{border-color:var(--goldline);background:rgba(26,20,4,.86)}.uvBtn.gold{background:var(--gold);color:#1b1300;border-color:var(--gold)}.uvBtn.gold:hover{background:#ffc53d}.uvBtn.ic{padding:0;font-size:1.05rem}" +
      ".uvBtn[hidden]{display:none}.uvWhere{font:700 .7rem var(--display);letter-spacing:.14em;text-transform:uppercase;color:#cfd5dc;text-shadow:0 1px 6px #000;padding:0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}" +
      ".uvSp{flex:1 1 0;min-width:0}" +
      ".uvDock{position:absolute;left:12px;right:calc(var(--uvPW) + 24px);bottom:12px;display:flex;gap:8px;align-items:center;z-index:3}" +
      ".uvDock ul{display:flex;gap:8px;list-style:none;margin:0;padding:4px;overflow-x:auto;scrollbar-width:thin;flex:1 1 auto;min-width:0;overscroll-behavior-x:contain}" +
      ".uvChip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:4px 13px 4px 5px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(8,11,17,.86);color:#f1f3ed;font-size:.8rem;font-weight:600;white-space:nowrap;flex:0 0 auto}" +
      ".uvChip canvas{width:34px;height:34px;display:block}.uvChip .pc{color:#cfd5dc;font-variant-numeric:tabular-nums;font-weight:500}.uvChip .wkd{color:#ffb0a4;font-weight:800}" +
      ".uvChip:hover{border-color:var(--goldline)}.uvChip[aria-pressed=true]{border-color:var(--gold);background:rgba(60,44,6,.86)}" +
      ".uvHint{position:absolute;left:12px;right:calc(var(--uvPW) + 24px);bottom:76px;margin:0;text-align:center;font-size:.76rem;color:#cfd5dc;text-shadow:0 1px 6px #000;pointer-events:none;transition:opacity .6s;z-index:2}.uvHint.uvGone{opacity:0}" +
      ".uvPanel{position:absolute;top:12px;right:12px;bottom:12px;width:var(--uvPW);border-radius:20px;background:linear-gradient(180deg,rgba(12,16,23,.95),rgba(7,9,14,.97));border:1px solid rgba(255,255,255,.15);box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:auto;padding:18px 18px 20px;display:grid;gap:14px;align-content:start;z-index:4;scrollbar-width:thin}" +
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
      ".uvNext{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:14px;padding:12px 14px;display:grid;gap:8px}.uvNext b{color:var(--gold)}.uvNext .uvTonight{min-height:46px;justify-self:stretch;font-size:1rem}.uvNext p{margin:0;font-size:.86rem;line-height:1.45}.uvSkyRow{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:6px 0;border-bottom:1px solid var(--rim)}.uvSkyRow span{color:#a9b0b8;font-size:.82rem}.uvShare{display:flex;gap:12px;align-items:flex-start;padding:12px;border:1px solid var(--rim2);border-radius:14px;cursor:pointer}.uvShare input{width:22px;height:22px;flex:none;accent-color:#f0b429}.uvShare small{display:block;color:#a9b0b8;line-height:1.45;margin-top:3px}" +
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
      ".uvBelow{padding-block:30px 56px;display:grid;gap:34px}.uvBelow>section{content-visibility:auto;contain-intrinsic-size:auto 420px}.uvStage{contain:layout style}.uvBelow h2{font-size:clamp(1.4rem,2.6vw,1.9rem)}" +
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
      /* round two: the map takes the keyboard, a status line while planets are made, a tip under the mouse, the comet, small action rows, the short quiz */
      ".uvHost:focus{outline:none}.uvHost:focus-visible{outline:2px solid var(--gold);outline-offset:-4px;border-radius:20px}" +
      ".uvSr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}" +
      ".uvMake{position:absolute;left:12px;right:calc(var(--uvPW) + 24px);bottom:78px;margin:0;display:flex;justify-content:center;pointer-events:none;z-index:2}.uvMake[hidden]{display:none}" +
      ".uvMake span{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(6,9,14,.8);border:1px solid rgba(255,255,255,.18);color:#e6e9e3;font-size:.78rem;font-weight:600}" +
      ".uvMake span::before{content:'';width:12px;height:12px;border-radius:50%;border:2px solid rgba(255,255,255,.25);border-top-color:var(--gold);animation:uvSpin 1s linear infinite}" +
      ".uvTip{position:absolute;left:0;top:0;z-index:5;pointer-events:none;padding:6px 11px;border-radius:10px;background:rgba(6,9,14,.92);border:1px solid rgba(255,255,255,.26);color:#f1f3ed;font-size:.76rem;font-weight:600;white-space:nowrap;max-width:280px;overflow:hidden;text-overflow:ellipsis}.uvTip[hidden]{display:none}.uvTip small{display:block;font-weight:500;color:#cfd5dc;font-size:.7rem}" +
      ".uvCm{position:absolute;left:0;top:0;transform:translate3d(-9999px,0,0);pointer-events:auto;cursor:pointer;height:32px;display:inline-flex;align-items:center;gap:6px;padding:0 11px;border-radius:999px;background:rgba(6,14,24,.84);border:1px solid rgba(160,220,255,.55);color:#d5eeff;font-size:.72rem;font-weight:700;white-space:nowrap;will-change:transform}.uvCm::after{content:'';position:absolute;inset:-6px}" +
      ".uvMini{display:flex;gap:8px;flex-wrap:wrap}.uvMini .btn{flex:1 1 auto;min-height:42px;padding:6px 12px;white-space:nowrap;font-size:.82rem}.uvMini .btn[aria-pressed=true]{border-color:var(--gold);color:var(--gold)}" +
      ".uvExtra{display:flex;gap:6px;flex-wrap:wrap}.uvExtra .pill{font-size:.7rem;padding:5px 10px;color:#d7dce2;border-color:rgba(255,255,255,.18);white-space:normal;text-align:left}" +
      ".uvComet{border:1px solid rgba(160,220,255,.4);background:rgba(120,190,255,.08);border-radius:14px;padding:12px 14px;display:grid;gap:8px}.uvComet b{color:#bfe6ff}.uvComet .btn{min-height:42px;justify-self:start;white-space:normal;text-align:left;line-height:1.2;padding-block:6px}" +
      ".uvDock ul{scrollbar-color:rgba(240,180,41,.55) transparent;padding-bottom:7px}.uvDock ul::-webkit-scrollbar{height:6px}.uvDock ul::-webkit-scrollbar-track{background:transparent}.uvDock ul::-webkit-scrollbar-thumb{background:rgba(240,180,41,.5);border-radius:99px}.uvDock ul::-webkit-scrollbar-thumb:hover{background:rgba(240,180,41,.85)}" +
      ".uvChip canvas,.uvRow canvas{border-radius:50%}" +
      ".uvQz{width:min(100%,560px);max-height:100%;overflow:auto;background:var(--deck2);border:1px solid var(--rim2);border-radius:20px;padding:18px;display:grid;gap:12px;box-shadow:0 40px 100px rgba(0,0,0,.7)}.uvQz:focus{outline:none}.uvQz h2{font-size:1.3rem;line-height:1.15;overflow-wrap:anywhere}" +
      ".uvQz .hd{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.uvQz .q{margin:0;font-size:1.02rem;line-height:1.45;padding:14px;border-radius:14px;border:1px solid var(--rim2);background:rgba(255,255,255,.03);overflow-wrap:anywhere}" +
      ".uvQz .a{margin:0;padding:14px;border-radius:14px;border:1px solid var(--goldline);background:var(--goldsoft);line-height:1.45;overflow-wrap:anywhere}.uvQz .row{gap:8px}.uvQz .btn{min-height:44px;white-space:normal}" +
      ".uvDots{display:flex;gap:6px}.uvDots i{width:28px;height:6px;border-radius:9px;background:rgba(255,255,255,.14)}.uvDots i.ok{background:var(--ok)}.uvDots i.no{background:var(--bad)}.uvDots i.cur{background:var(--gold)}" +
      ".uvKeys{font-size:.84rem;color:#b3bac2;max-width:80ch;line-height:1.6}.uvKeys kbd{font:600 .78rem var(--body);padding:2px 7px;border-radius:6px;border:1px solid var(--rim2);background:rgba(255,255,255,.05);color:#e6e9e3;white-space:nowrap}" +
      /* phones and small tablets: the panel becomes a bottom sheet */
      "@media(max-width:899px){.uvStage{--uvPW:0px;height:clamp(470px,calc(100vh - 215px),720px)}" +
      "@supports(height:100svh){.uvStage{height:clamp(470px,calc(100svh - 215px),720px)}}" +
      ".uvTop{right:8px;left:8px;top:8px;gap:6px}.uvTop .tx,.uvDock .tx{display:none}.uvTop .uvBtn{padding:0 11px}.uvWhere{display:none}" +
      ".uvDock{left:4px;right:8px;top:54px;bottom:auto;gap:4px}.uvDock .uvMoreB{padding:0;font-size:1.05rem}.uvHint{left:8px;right:8px;top:112px;bottom:auto}.uvPl b{font-size:.64rem}.uvPl span{font-size:.66rem}" +
      ".uvPanel{top:auto;left:8px;right:8px;bottom:8px;width:auto;max-height:var(--uvPeek,200px);overflow:hidden;border-radius:18px;padding:0 14px 14px;gap:12px;transition:max-height .35s cubic-bezier(.2,.8,.2,1)}.uvPanel:has(.uvTonight){--uvPeek:246px}" +
      ".uvPanel.uvOpen{max-height:min(80%,600px);overflow:auto}.uvPanel.uvHalf{max-height:52%;overflow:auto}.uvPanel h2{font-size:1.25rem}.uvRingW{width:64px;height:64px}.uvRingW b{font-size:1.1rem}.uvMk .l{max-width:170px}" +
      ".uvGrip{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:40px;cursor:pointer;color:#cfd5dc;font-size:.76rem;font-weight:600;position:sticky;top:0;background:#0b0f15;z-index:2;border-radius:18px 18px 0 0}" +
      ".uvGrip::before{content:'';width:38px;height:4px;border-radius:9px;background:rgba(255,255,255,.4)}.uvGrip:focus-visible{outline:2px solid var(--gold);outline-offset:-3px;border-radius:12px}" +
      ".uv2Note{bottom:auto;top:112px;max-width:calc(100% - 24px)}.uvMake{left:8px;right:8px;top:112px;bottom:auto}.uvMini .btn{font-size:.78rem;padding:6px 9px}}" +
      "@media(prefers-reduced-motion:reduce){.uvPanel,.uvVeil,.uvHint,.uvPl{transition:none}.uvSpin,.uvMake span::before{animation:none}}";
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ the page */
  var M = null;                                   /* the open page (one at a time) */
  var LOADS = { three: 0, scene: 0 };
  var WORLD = {};                                 /* every planet made since the site was opened, by subject. Kept between pages. */
  var awayAt = 0, shownOnce = false, useN = 0, LASTCOMET = null, skyVer = 0;
  var SKY_STATE = { n: "none", e: "early", r: "red", a: "amber", g: "green" }, SKY_LOOK = { none: 0, early: 40, red: 30, amber: 55, green: 85 };
  var KEYS = "Keys for the star map: the arrow keys turn the view, or the planet you are on. Plus and minus zoom. N goes to the next planet and B to the one before. Home shows the whole system. T starts or stops the tour. P saves a picture. L launches a probe at the planet you are on. C catches the comet. Escape goes back.";
  function on(m, target, type, fn, opts) { target.addEventListener(type, fn, opts); m.off.push(function () { target.removeEventListener(type, fn, opts); }); }
  function q(m, sel) { return m.el.querySelector(sel); }

  function shell(visit) {
    return '<div class="in page uvPage"><div class="pageHead"><span class="eyebrow">EduVerse · <b>' + (visit ? "A friend's sky" : "Your Universe") + '</b></span><h1 id="uvH1">' + (visit ? "A friend's sky" : "Your Universe") + '</h1>' +
      '<p class="sub">' + (visit ? 'These are your friend’s planets. Red regions are where they need help: send them a beam with a tip.' : 'Every subject is a planet and every topic is a region on it. Regions light up as you learn them, and the red ones need you.') + '</p></div></div>' +
      '<section class="uvStage" id="uvStage" aria-label="Your Universe: a map of your subjects in space">' +
      '<div class="uvHost" id="uvHost" tabindex="0" role="application" aria-label="Star map" aria-describedby="uvKeysSr"></div><div class="uvVig" aria-hidden="true"></div><div class="uvLabels" id="uvLabels" aria-hidden="true"></div>' +
      '<p class="uvSr" id="uvKeysSr">' + KEYS + '</p>' +
      '<div class="uvTop"><button type="button" class="uvBtn" id="uvBackB" hidden><span aria-hidden="true">←</span> <span>Back<span class="tx"> to the system</span></span></button>' +
      '<span class="uvWhere" id="uvWhere" role="status" aria-live="polite"></span><span class="uvSp"></span>' +
      '<button type="button" class="uvBtn ic" id="uvZo" aria-label="Zoom out" title="Zoom out">−</button><button type="button" class="uvBtn ic" id="uvZi" aria-label="Zoom in" title="Zoom in">+</button>' +
      '<button type="button" class="uvBtn" id="uvQ" aria-pressed="false" title="Change the picture quality"></button>' +
      '<button type="button" class="uvBtn gold" id="uvPick" aria-haspopup="dialog"><span aria-hidden="true">🪐</span> <span><span class="tx">Choose my </span>subjects</span></button>' +
      '</div>' +
      '<nav class="uvDock" id="uvDock" aria-label="Your planets"><ul id="uvChips"></ul><button type="button" class="uvBtn uvMoreB" data-more aria-label="More below: go to the rest of the page"><span class="tx">More below </span><span aria-hidden="true">↓</span></button></nav>' +
      '<p class="uvHint" id="uvHint" aria-hidden="true"></p>' +
      '<p class="uvMake" id="uvMake" role="status" aria-live="polite" hidden></p><div class="uvTip" id="uvTip" aria-hidden="true" hidden></div>' +
      '<aside class="uvPanel" id="uvPanel" aria-label="Details" tabindex="-1"></aside>' +
      '<div class="uvVeil' + (shownOnce ? ' uvGone' : '') + '" id="uvVeil" role="status" aria-live="polite"><div class="uvSpin" aria-hidden="true"></div><b id="uvVeilT">' + (shownOnce ? '' : 'Opening your universe…') + '</b><span id="uvVeilS">' + (shownOnce ? '' : 'One moment.') + '</span></div>' +
      '</section><div class="in uvBelow" id="uvBelow" tabindex="-1"></div>';
  }

  V.universe = function (el, r) {
    var sky = String((r && r.sky) || "");
    css(); if (M) teardown(M);
    el.innerHTML = shell(!!sky);
    TIMES.at = performance.now(); TIMES.model = TIMES.ready = 0;
    var m = M = { el: el, stage: el.querySelector("#uvStage"), host: el.querySelector("#uvHost"), labels: el.querySelector("#uvLabels"), panel: el.querySelector("#uvPanel"),
      off: [], gone: false, planets: [], early: [], refs: [], ready: false, focus: -1, sel: null, scene: null, mode: "", open: 0, plEls: [], mkEls: [], cmEl: null, hover: -1, timers: [], comet: { n: 0, list: [] }, tour: null, probing: false, want2d: null, extent: 8 };
    EV.cleanup = function () { teardown(m); };
    wire(m); watchSizes(m); awayAt = 0;
    var begin = sky ? function () { visitSky(m, sky); } : function () { start(m); };
    if (!EV.flashReady) { var go = function () { document.removeEventListener("ev-flash", go); setTimeout(function () { if (!m.gone && !m.started) begin(); }, 0); }; document.addEventListener("ev-flash", go); m.off.push(function () { document.removeEventListener("ev-flash", go); }); return; }
    begin();
  };

  /* The page's own parts are drawn at once; the planets' numbers follow (at once when they are already known), the
     picture comes when it is ready. Nothing here waits for a planet to be made. */
  function start(m) {
    m.started = true; m.refs = m.visit ? m.visit.planets.map(function (x) { return x.r; }) : chosenRefs(); var sync = true;
    buildModel(m, function () { if (m.gone || sync) return; paint(m); modelToScene(m); });
    sync = false; paint(m); mount(m);
  }
  function getPlanet(ref) { var p = WORLD[ref]; if (!p || p.o !== EV.BYREF[ref]) { p = makePlanet(ref); if (p) WORLD[ref] = p; } if (p) p.used = ++useN; return p; }
  /* the planets of this page. One that was made before is used again as it is; the topics of a new one are read from
     insights.js one subject at a time, so the page never stops for it */
  function buildModel(m, done) {
    /* a friend's planets are made fresh every time and never kept with mine */
    var ps = m.visit ? m.visit.planets.map(function (x) { var p = makePlanet(x.r); if (p) { if (WORLD[x.r]) p.alb = WORLD[x.r].alb;            /* the same world looks the same: its small picture is reused */
      p.sky = String(x.s); p.skyLit = clamp(Math.round(+x.l || 0), 0, 100); p.dataVer = (skyVer += 1e5); } return p; }).filter(Boolean) : m.refs.map(getPlanet).filter(Boolean), seen = {};
    var rest = Object.keys(WORLD).filter(function (r) { return m.refs.indexOf(r) < 0; }).sort(function (a, b) { return WORLD[b].used - WORLD[a].used; }); if (!m.visit) rest.slice(6).forEach(function (r) { delete WORLD[r]; });
    m.extent = layout(ps);
    ps.forEach(function (p) { seen[p.name] = (seen[p.name] || 0) + 1; });
    ps.forEach(function (p) { p.label = seen[p.name] > 1 ? p.name + " (" + (p.o.lk === "olevel" ? "O Level" : p.o.lk === "alevel" ? "A Level" : p.o.lk === "alevel_edx" ? "IAL" : p.code) + ")" : p.name; });
    m.early = ps;                                   /* the scene may start making these at once: what a planet is made of does not depend on the student's topics */
    var cold = ps.filter(function (p) { return !p.warm; });
    /* A planet that was read before is shown with what was known last time, at once; its topics are then read again in
       spare moments (the student may have studied on another page) and the page is corrected if anything changed. */
    function finish() {
      var again = ps.filter(function (p) { return p.warm === 1; }); ps.forEach(function (p) { p.warm = 1; });
      m.planets = ps; m.ready = true; m.focus = -1; m.sel = null;
      if (!m.visit) { if (LASTCOMET && ps.length && !cold.length) m.comet = LASTCOMET; else cometOf(m); badgeCheck(m); }
      TIMES.model = performance.now() - TIMES.at; done();
      if (again.length) recheck(m, again);
      if (!m.visit) shareSoon(m);
    }
    if (!cold.length) { finish(); return; }
    var i = 0;
    function next() { if (m.gone) return; if (i >= cold.length) { finish(); return; } topicsOf(cold[i]); cold[i].warm = 2; i++; setTimeout(next, 0); }
    /* the subjects' big notes are asked for one subject a turn (asking for all at once was a wait of its own), then read one subject a turn */
    var k = 0, waits = [], nop = function () { };
    function ask() { if (m.gone) return; if (k < cold.length) { try { if (EV.insights && EV.insights.prepare) waits.push(EV.insights.prepare([cold[k].ref]).then(nop, nop)); } catch (e) { } k++; setTimeout(ask, 0); return; } Promise.all(waits).then(function () { setTimeout(next, 0); }); }
    setTimeout(ask, 0);
  }
  /* flashcards due another look: the student knew them (level 2 or more) and has not seen them for two weeks or more */
  function cometOf(m) {
    var st = S(), now = Date.now(), refs = {}, list = [], cards = st.cards || {};
    m.planets.forEach(function (p) { refs[p.ref] = 1; });
    for (var k in cards) { var c = cards[k]; if (!c || (c.lv || 0) < 2 || !c.t || now - c.t < OLD) continue; var h = k.lastIndexOf("#"), ref = k.slice(4, h); if (k.slice(0, 4) === "fc2:" && h > 4 && refs[ref] === 1) list.push({ key: k, ref: ref, i: +k.slice(h + 1), t: c.t }); }
    list.sort(function (a, b) { return a.t - b.t; }); m.comet = LASTCOMET = { n: list.length, list: list.slice(0, 5) }; return m.comet;
  }
  function recheck(m, list) {
    var changed = false;
    list.forEach(function (p) { later(function () { if (m.gone || m.planets.indexOf(p) < 0) return; var sig = p.sig; topicsOf(p); if (p.sig !== sig) { changed = true; var i = m.planets.indexOf(p); if (m.scene) m.scene.refresh(i); } askRegion(p); }); });
    later(function () {
      if (m.gone) return; var n0 = m.comet.n; cometOf(m);
      if (!changed && m.comet.n === n0) return;
      if (m.sel) { var f = m.planets[m.focus]; if (!f || tIndex(f, m.sel) < 0) m.sel = null; }
      badgeCheck(m); paint(m); if (m.scene && m.scene.setComet) m.scene.setComet(m.comet); if (m.scene && m.scene.redraw) m.scene.redraw();
    });
  }
  function askAll(m) { if (!forge() || !m.ready) return; m.planets.forEach(function (p) { askRegion(p); if (m.is2d) askFlat(p); }); }
  /* the planets' numbers are ready: ask for what is missing and show them */
  function modelToScene(m) {
    if (m.gone || !m.ready) return; var F = forge(); if (F) F.resume(); askAll(m);
    if (m.want2d !== null && !m.scene) to2D(m, m.want2d); else if (m.scene && m.scene.setModel) m.scene.setModel(m.planets, m.extent, m.comet);
  }
  function sysName() { if (M && M.visit) return M.visit.name ? M.visit.name + "'s sky" : "A friend's sky"; var n = state().name; return n ? String(n).slice(0, 24) : "Your star system"; }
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
    if (best) return { p: best.p, t: best.t, head: "Fix your weakest region", text: best.t.name + " on " + best.p.label + " is at " + best.t.mastery + "%. A few flashcards will calm it down." };
    m.planets.forEach(function (p) { if (p.soft[0] && (!best || p.soft[0].mastery < best.t.mastery)) best = { p: p, t: p.soft[0] }; });
    if (best) return { p: best.p, t: best.t, head: "Make a region strong", text: best.t.name + " on " + best.p.label + " is getting there (" + best.t.mastery + "%). A little more and it lights up fully." };
    var dark = m.planets.filter(function (p) { return p.T.length && !p.started; })[0];
    if (dark) return { p: dark, t: null, head: "Land on a new world", text: "Nothing is lit on " + dark.label + " yet. Try a few flashcards and watch the first region wake up." };
    var any = m.planets.filter(function (p) { return p.T.length && p.counts.none; }).sort(function (a, b) { return b.lit - a.lit; })[0];
    if (any) return { p: any, t: null, head: "Light up a new region", text: any.label + " still has " + plural(any.counts.none, "quiet region") + ". Pick one and start." };
    var top = m.planets[0]; return top ? { p: top, t: null, head: "Keep your worlds alive", text: "Everything is lit. Revise now and then so nothing fades." } : null;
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
  /* the panel and the top row at once; the row of planets, the labels and the list under the map each in a spare moment of their own */
  function paint(m) {
    paintTop(m); paintPanel(m);
    if (!m.chipQ) { m.chipQ = true; perFrame(function () { m.chipQ = false; if (!m.gone) paintChips(m); }); }
    if (!m.labQ) { m.labQ = true; perFrame(function () { m.labQ = false; if (!m.gone) paintLabels(m); }); }
    belowSoon(m);
  }
  function belowSoon(m) { if (m.belowQ) return; m.belowQ = true; perFrame(function () { m.belowQ = false; if (!m.gone) paintBelow(m); }); }
  function paintTop(m) {
    var p = m.planets[m.focus], b = q(m, "#uvBackB"), w = q(m, "#uvWhere"), u = state(), qb = q(m, "#uvQ"), h = q(m, "#uvHint");
    b.hidden = !p; w.textContent = m.tour && p ? "Tour: stop " + (m.tour.k + 1) + " of " + m.tour.order.length + " · " + p.label : p ? p.label + " · " + p.kindName : (m.planets.length ? sysName() + " · " + plural(m.planets.length, "planet") : sysName());
    var low = m.quality === "low"; qb.innerHTML = '<span aria-hidden="true">' + (low ? "◔" : "◕") + '</span> <span><span class="tx">Quality: </span>' + (m.is2d ? "2D" : low ? "Low" : "High") + '</span>';
    qb.setAttribute("aria-pressed", low ? "false" : "true"); qb.setAttribute("aria-label", m.is2d ? "This device shows the 2D version" : "Picture quality: " + (low ? "Low" : "High") + ". Press to change."); qb.disabled = !!m.is2d;
    h.textContent = m.is2d ? "" : coarse() ? "Drag to look around · pinch to zoom · tap a planet" : "Drag to look around · scroll to zoom · click a planet";
    if (u.hint || !m.planets.length) h.classList.add("uvGone");
  }
  function chipLabel(p) { return p.label + (p.code ? " " + p.code : "") + ", " + p.kindName + ": " + p.lit + " percent lit" + (p.weak.length ? ", " + plural(p.weak.length, "topic") + " " + (p.weak.length === 1 ? "needs" : "need") + " work" : "") + ". Fly to this planet."; }
  function paintChips(m) {
    var ul = q(m, "#uvChips");
    ul.innerHTML = m.planets.map(function (p, i) {
      return '<li><button type="button" class="uvChip" data-i="' + i + '" aria-pressed="' + (m.focus === i) + '" aria-label="' + esc(chipLabel(p)) + '"><canvas width="68" height="68" data-pl="' + i + '" data-rot="' + (.6 + i) + '" aria-hidden="true"></canvas><span>' + esc(p.label) + '</span><span class="pc">' + p.lit + '%</span>' + (p.weak.length ? '<span class="wkd" aria-hidden="true">⚠ ' + p.weak.length + '</span>' : '') + '</button></li>';
    }).join("");
    Array.prototype.forEach.call(ul.querySelectorAll("canvas"), function (c, i) { pic(c, m.planets[i], .6 + i); });
  }
  function paintLabels(m) {
    var h = "", sm = narrow(); m.planets.forEach(function (p, i) { h += '<div class="uvPl" data-i="' + i + '"><b>' + esc(p.label) + '</b><span>' + p.lit + '%' + (sm ? '' : ' lit') + (p.weak.length ? ' · <span class="wk">⚠ ' + p.weak.length + (sm ? '' : ' weak') + '</span>' : '') + '</span></div>'; });
    var f = m.planets[m.focus]; if (f) f.T.forEach(function (t, i) { h += '<div class="uvMk s-' + t.state + (m.sel === t.id ? " uvSel" : "") + '" data-t="' + esc(t.id) + '"><span class="d"></span><span class="l">' + ICON[t.state] + '<i>' + esc(t.name) + '</i></span></div>'; });
    if (m.comet.n && !f) h += '<div class="uvCm" data-comet><span aria-hidden="true">☄</span> ' + m.comet.n + ' due</div>';
    if (m.ro) { m.plEls.forEach(function (e) { m.ro.unobserve(e); }); m.mkEls.forEach(function (e) { if (e.lastChild) m.ro.unobserve(e.lastChild); }); }
    m.labels.innerHTML = h;
    m.plEls = Array.prototype.slice.call(m.labels.querySelectorAll(".uvPl")); m.mkEls = Array.prototype.slice.call(m.labels.querySelectorAll(".uvMk")); m.cmEl = m.labels.querySelector(".uvCm"); if (m.cmEl) { m.cmEl._x = m.cmEl._y = -1e4; m.cmEl._o = -1; }
    /* how wide a label is, near enough, from its words: reading it from the page would make the browser lay the page out */
    m.plEls.forEach(function (e, i) { var p = m.planets[i]; e._w = Math.max(44, Math.max(p.label.length * (sm ? 9.4 : 10.6), ((p.lit + "% lit").length + (p.weak.length ? 9 : 0)) * (sm ? 6 : 7)) + 22); e._x = e._y = -1e4; if (m.ro) m.ro.observe(e); });
    m.mkEls.forEach(function (e, i) { e._w = Math.min(sm ? 170 : 210, f.T[i].name.length * 7 + 48); e._x = e._y = -1e4; e._o = -1; var l = e.lastChild; if (m.ro && l) { l._own = e; m.ro.observe(l); } });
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
    return t.state === "none" ? "This region is quiet because you have not started it. Quiet means no results yet, not weak." :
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
  function probeBtn() { return '<button type="button" class="btn sm teal" data-probe>🛰 Launch a probe</button>'; }
  /* a friend's planet or system: names and colours, and the beam */
  function visitPanel(m) {
    var p = m.planets[m.focus], h = gripHtml(m), nm = esc(m.visit.name);
    if (!m.ready) return h + head("A friend's sky", esc(sysName()), "Counting their topics…", null);
    if (!p) {
      var weak = m.planets.reduce(function (n, x) { return n + x.weak.length; }, 0);
      return h + head("A friend's sky", esc(sysName()), plural(m.planets.length, "planet") + (weak ? " · " + plural(weak, "region") + " need" + (weak === 1 ? "s" : "") + " help" : ""), null) +
        '<p class="small muted">Tap a planet to see where ' + nm + ' could use a tip.</p>' +
        '<ul class="uvTL">' + m.planets.map(function (x, i) { return '<li><button type="button" class="uvT s-' + (x.weak.length ? "red" : x.soft.length ? "amber" : "green") + '" data-vfly="' + i + '"><span class="ic" aria-hidden="true">' + esc(x.icon) + '</span><span class="tn">' + esc(x.label) + '</span><span class="tw">' + (x.weak.length ? plural(x.weak.length, "weak region") : x.lit + "% lit") + '</span><span class="tp" aria-hidden="true">→</span></button></li>'; }).join("") + '</ul>' +
        '<div class="uvActs"><a class="btn gold" href="#universe">← Back to my Universe</a></div>';
    }
    var rank = { red: 0, amber: 1, early: 2, none: 3, green: 4 }, T = p.T.slice().sort(function (a, b) { return rank[a.state] - rank[b.state]; });
    h += head(esc(p.kindName), '<span aria-hidden="true">' + esc(p.icon) + '</span> ' + esc(p.name), p.lit + "% lit · " + nm, p.lit);
    h += '<p class="small muted">Tap a topic to turn the planet to it, then send ' + nm + ' a tip about it.</p><ul class="uvTL">' + T.map(function (t) {
      var open = m.sel === t.id;
      return '<li><button type="button" class="uvT s-' + t.state + '" data-t="' + esc(t.id) + '" aria-expanded="' + open + '"><span class="ic" aria-hidden="true">' + ICON[t.state] + '</span><span class="tn">' + esc(t.name) + '</span><span class="tw">' + STATE[t.state] + '</span><span class="tp" aria-hidden="true"></span></button>' +
        (open ? '<div class="uvTD"><div class="row"><button type="button" class="btn gold sm" data-beam="' + esc(t.id) + '">✨ Send a beam about this</button></div></div>' : "") + '</li>';
    }).join("") + '</ul><div class="uvActs"><button type="button" class="btn ghost" data-back>← Back to their system</button><a class="btn" href="#universe">My Universe</a></div>';
    return h;
  }
  function paintPanel(m) {
    var p = m.planets[m.focus], h = gripHtml(m), pn = m.panel;
    if (m.visit) {
      pn.innerHTML = visitPanel(m); pn.setAttribute("aria-label", sysName()); pn.classList.toggle("uvOpen", m.open === 2 || m.open === true); pn.classList.toggle("uvHalf", m.open === 1); askMeasure(m); return;
    }
    if (m.refs.length && !m.ready) {
      h += head("Star system", esc(sysName()), "Counting your topics for " + plural(m.refs.length, "planet") + "…", null);
    } else if (!m.planets.length) {
      h += head("Star system", "An empty sky, for now", "Choose the subjects you study and each one becomes a planet. Up to 10.", null) +
        '<div class="uvActs"><button type="button" class="btn gold" data-pick>🪐 Choose my subjects</button><button type="button" class="btn" data-skies>👥 Friends\' skies</button></div>';
    } else if (!p) {
      var t = totals(m), nx = nextStep(m), cn = m.comet.n;
      h += head("Star system", esc(sysName()), plural(t.n, "planet") + ' · ' + t.lit + '% lit · ' + t.strong + ' of ' + plural(t.topics, "topic") + ' strong' + (t.weak ? ' · ' + t.weak + (t.weak === 1 ? ' needs work' : ' need work') : ''), t.lit);
      if (nx) h += '<div class="uvNext"><button type="button" class="btn gold uvTonight" data-tonight>🌙 Study tonight</button><p><b>' + esc(nx.head) + '.</b> ' + esc(nx.text) + '</p></div>';
      h += '<div class="uvMini"><button type="button" class="btn sm" data-skies>👥 Friends\' skies</button><button type="button" class="btn sm" data-tour>▶ Take a tour</button><button type="button" class="btn sm" data-photo>📷 Save a picture</button><button type="button" class="btn sm" data-name>✎ Name it</button></div>';
      if (cn) h += '<div class="uvComet"><p style="margin:0"><b>☄ A comet is passing.</b> ' + plural(cn, "flashcard") + ' you knew ' + (cn === 1 ? 'has' : 'have') + ' not been seen for two weeks or more.</p><button type="button" class="btn sm" data-comet>Catch the comet: ' + plural(Math.min(5, cn), "quick card") + '</button></div>';
      h += '<div class="uvKV"><div><span>Brightest planet</span><b>' + (t.best ? esc(t.best.name) + " · " + t.best.lit + "%" : "None yet") + '</b></div>' +
        '<div><span>Needs you most</span><b>' + (t.worst && (t.worst.weak.length || t.worst.lit < 100) ? esc(t.worst.name) + (t.worst.weak.length ? " · " + plural(t.worst.weak.length, "weak topic") : " · " + t.worst.lit + "%") : "Nothing: well done") + '</b></div></div>' +
        '<p class="small muted">Tap a planet to land on it. ' + (m.is2d ? "" : "Drag to look around the system.") + '</p>' +
        '<div class="uvActs"><button type="button" class="btn" data-pick>🪐 Choose my subjects</button></div>';
    } else {
      var T = p.T, c = p.counts, nw = p.weak.length, dark = T.filter(function (x) { return !x.count; }).sort(function (a, b) { return b.size - a.size; })[0], ex = [];
      h += head(esc(p.kindName) + ' · ' + esc(p.level), '<span aria-hidden="true">' + esc(p.icon) + '</span> ' + esc(p.name) + (p.code ? ' <small>' + esc(p.code) + '</small>' : ''), p.lit + '% lit · ' + (T.length ? c.green + ' of ' + plural(T.length, "topic") + ' strong' : 'no topics yet') + (p.full ? ' · fully alive ✨' : ''), p.lit);
      if (m.tour) h += '<div class="uvMini"><button type="button" class="btn sm" data-tour aria-pressed="true">■ Stop the tour</button></div>';
      if (T.length) {
        h += '<div class="uvActs">' + (nw ? '<button type="button" class="btn gold" data-fix>🔥 Fix my weak topics (' + nw + ')</button>' :
            (p.soft.length ? '<button type="button" class="btn gold" data-fix>✨ Strengthen my shaky topics (' + p.soft.length + ')</button>' :
              (dark ? '<button type="button" class="btn gold" data-light="' + esc(dark.id) + '">🌱 Light up a new region</button>' : '<button type="button" class="btn gold" data-fix>✨ Keep this world bright</button>'))) + '</div>' +
          '<p class="small muted" style="margin:-4px 0 0">' + (nw ? "Starts with the weakest: " + esc(p.weak[0].name) + "." : p.soft.length ? "No red regions here. Starts with " + esc(p.soft[0].name) + "." : dark ? "No weak topics here. Next quiet region: " + esc(dark.name) + "." : "Every region is strong. Revise the oldest one.") + ' Last studied: ' + (p.last ? ago(p.last) : "not yet") + '.</p>' +
          '<div class="uvMini">' + probeBtn() + '<button type="button" class="btn sm" data-photo>📷 Save a picture</button></div>' +
          '<p class="small muted" style="margin:-6px 0 0">A probe checks your weakest region with 3 quick cards. ' + (m.is2d ? '' : (coarse() ? 'Drag the planet to spin it.' : 'Drag the planet to spin it, or point at a region to see its topic.')) + '</p>';
        if (p.moonN) ex.push("🌙 " + plural(p.moonN, "moon") + ": one for each strong topic" + (c.green > 8 ? " (the sky holds 8)" : ""));
        if (p.ring) ex.push("🪐 Rings " + Math.round(100 * c.green / T.length) + "% filled: they fill as topics get strong");
        if (p.aurora) ex.push("🌌 Aurora: your " + streakNow() + "-day streak reaches this world");
        if (ex.length) h += '<div class="uvExtra" aria-label="What this world has earned">' + ex.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join("") + '</div>';
        h += '<div class="uvCounts" aria-label="Topics by state">' + ["green", "amber", "red", "early", "none"].filter(function (k) { return c[k]; }).map(function (k) { return '<span class="pill ' + k + '">' + ICON[k] + c[k] + ' ' + STATE[k] + '</span>'; }).join("") + '</div>' +
          '<div><h3 id="uvTH">Topics (' + T.length + ')</h3><ul class="uvTL" aria-labelledby="uvTH" style="margin-top:8px">' + T.map(function (t) { return topicRow(p, t, m.sel === t.id); }).join("") + '</ul></div>';
      } else h += '<p>This subject has no topics to map yet.</p>';
      h += '<div class="uvActs"><a class="btn" href="#overview-' + esc(p.slug) + '">Open ' + esc(p.name) + '</a><button type="button" class="btn ghost" data-back>← Back to the system</button></div>';
    }
    pn.innerHTML = h; pn.setAttribute("aria-label", p ? p.name + " details" : "Your star system");
    pn.classList.toggle("uvOpen", m.open === 2 || m.open === true); pn.classList.toggle("uvHalf", m.open === 1);
    askMeasure(m);
  }
  function paintBelow(m) {
    if (m.visit) { q(m, "#uvBelow").innerHTML = '<section><span class="eyebrow">A friend\'s sky</span><h2>What you can do here</h2><p class="small muted" style="max-width:70ch">The colours show how strong each topic is for ' + esc(m.visit.name) + '. Tap a topic and send a beam: a short tip about it, which arrives in your chat with them. Please be kind.</p><p><a class="btn gold" href="#universe">← Back to my Universe</a></p></section>'; return; }
    var b = q(m, "#uvBelow"), keys = [["none", "Quiet colours, no lights", "You have not started this topic."], ["early", "A few dim lights", "A few results so far. Not judged yet."], ["amber", "Patches of life", "Getting there. Keep going."], ["green", "Alive and bright", "Strong. City lights shine on the night side."], ["red", "A red, restless glow", "Needs work. Start your revision here."]];
    var h = '<section><span class="eyebrow">How to read it</span><h2>What the lights mean</h2><ul class="uvKey">' + keys.map(function (k) {
      return '<li class="k-' + k[0] + '"><i aria-hidden="true"></i><b>' + ICON[k[0]] + STATE[k[0]] + '</b><span>' + k[1] + '. ' + k[2] + '</span></li>';
    }).join("") + '</ul><p class="small muted" style="margin-top:14px;max-width:80ch">The map uses the same scores as the <a href="#insights">Weak topics</a> page: your flashcards, answers, ticked notes and open mistakes, where recent work counts most. How lit a planet is, is the average of its topics: a topic you have not started counts as zero, and one with only a few results counts a little. It all stays on your device and costs no Knovo credits.</p></section>';
    if (m.planets.length) {
      h += '<section><span class="eyebrow">The same map as a list</span><h2>Your planets</h2><ul class="uvRows">' + m.planets.map(function (p, i) {
        var c = p.counts;
        return '<li class="uvRow"><canvas width="88" height="88" data-pl="' + i + '" data-rot="' + (.6 + i) + '" aria-hidden="true"></canvas><div class="nm"><b>' + esc(p.name) + (p.code ? ' <span class="small muted">' + esc(p.code) + '</span>' : '') + '</b><span>' + esc(p.kindName) + ' · ' + esc(p.level) + '</span></div>' +
          '<div class="mid"><div class="bar" role="img" aria-label="' + p.lit + ' percent lit"><i style="width:' + p.lit + '%"></i></div><div class="st">' + p.lit + '% lit · ' + c.green + ' strong · ' + c.red + ' need work · ' + c.none + ' not started</div></div>' +
          '<button type="button" class="btn sm" data-fly="' + i + '" aria-label="Fly to ' + esc(p.label) + '">Fly there</button></li>';
      }).join("") + '</ul></section>';
    }
    h += '<section><span class="eyebrow">More to find</span><h2>What your work adds to the sky</h2><ul class="uvKey">' +
      [["🌙", "Moons", "A planet gets one moon for each Strong topic, up to 8."], ["🪐", "Rings", "The rings of a ringed giant fill in as its topics get strong."], ["🌌", "Auroras", "Lights at the poles while your streak of days is going."], ["☄", "A comet", "It passes when flashcards you knew are due another look."], ["☀", "A flare", "The star flares when a topic becomes Strong."]].map(function (k) {
        return '<li><i aria-hidden="true" style="display:grid;place-items:center;font-style:normal;font-size:1.2rem;background:rgba(255,255,255,.05)">' + k[0] + '</i><b>' + k[1] + '</b><span>' + k[2] + '</span></li>';
      }).join("") + '</ul><p class="uvKeys" style="margin-top:14px">' + (m.is2d ? '' : '<b>With a keyboard:</b> move to the star map with Tab, then <kbd>← ↑ ↓ →</kbd> turn it, <kbd>+</kbd> <kbd>−</kbd> zoom, <kbd>N</kbd> <kbd>B</kbd> next and previous planet, <kbd>Home</kbd> whole system, <kbd>T</kbd> tour, <kbd>P</kbd> picture, <kbd>L</kbd> probe, <kbd>C</kbd> comet, <kbd>Esc</kbd> back. ') + 'None of this gives XP: it only shows what you have learned.</p></section>';
    if (b._h !== h) { b._h = h; b.innerHTML = h; }                /* written again only when something in it changed */
    Array.prototype.forEach.call(b.querySelectorAll(".uvRow canvas"), function (c, i) { pic(c, m.planets[i], .6 + i); });
  }

  /* ---------- labels over the picture (called by the scene every frame) ---------- */
  function setPos(e, x, y) { if (Math.abs(e._x - x) > .25 || Math.abs(e._y - y) > .25) { e._x = x; e._y = y; e.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)"; } }
  /* the same, for a label that is centred on x whatever its real width is */
  function setPosC(e, x, y) { if (Math.abs(e._x - x) > .25 || Math.abs(e._y - y) > .25) { e._x = x; e._y = y; e.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translateX(-50%)"; } }
  function setOp(e, o) { o = Math.round(o * 20) / 20; if (e._o !== o) { e._o = o; e.style.opacity = o; } if (o <= 0 && e._x !== -9999) { e._x = e._y = -9999; e.style.transform = "translate3d(-9999px,0,0)"; } }
  function hitsSun(x0, y0, w, h, sun) { if (!sun || !sun.r) return false; var r = sun.r * 1.15 + 5, cx = clamp(sun.x, x0, x0 + w), cy = clamp(sun.y, y0, y0 + h), dx = sun.x - cx, dy = sun.y - cy; return dx * dx + dy * dy < r * r; }
  function place(m, P, Mk, W, H, sun, cm) {
    if (m.gone || !m.box) return; m.lastP = P; m.lastSun = sun; var i, e, sm = narrow(), showPl = m.focus < 0, rt = W - (sm ? 0 : m.box.pw + 14), bot = H - (sm ? m.box.ph + 12 : 6), top = sm ? 104 : 56, used = [], ord = [], LH = 38;
    for (i = 0; i < m.plEls.length; i++) {
      e = m.plEls[i]; var a = P && P[i];
      if (!a || !a.on || a.behind || !showPl || !e._w || a.x < 6 || a.x > rt - 6 || a.y < top - 20 || a.y + a.r > bot - 24) { setOp(e, 0); continue; }
      ord.push({ e: e, a: a, i: i, pr: (m.hover === i ? 1e4 : 0) + a.r });
    }
    ord.sort(function (x, y) { return y.pr - x.pr; });
    function free(x0, y0, w) { for (var j = 0; j < used.length; j++) { var u = used[j]; if (x0 < u[0] + u[2] + 10 && x0 + w + 10 > u[0] && y0 < u[1] + LH + 6 && y0 + LH + 6 > u[1]) return false; } return !hitsSun(x0, y0, w, LH, sun); }
    ord.forEach(function (o1) {
      /* under the planet; when that would sit on the star or on another label, above it; when that fails too, not at all */
      var e1 = o1.e, a1 = o1.a, x0 = a1.x - e1._w / 2, y0 = a1.y + a1.r + 2;
      if (!free(x0, y0, e1._w)) { y0 = a1.y - a1.r - LH - 2; if (y0 < top - 20 || !free(x0, y0, e1._w)) { setOp(e1, 0); return; } }
      used.push([x0, y0, e1._w]);
      setPosC(e1, a1.x, y0); setOp(e1, a1.fade == null ? 1 : a1.fade); if (e1._hot !== (m.hover === o1.i)) { e1._hot = m.hover === o1.i; e1.classList.toggle("uvHot", e1._hot); }
    });
    if (m.cmEl) { if (cm && showPl && cm.x > 8 && cm.x < rt - 90 && cm.y > top && cm.y < bot - 40 && free(cm.x + 10, cm.y - 16, 84)) { setPos(m.cmEl, cm.x + 10, cm.y - 16); setOp(m.cmEl, 1); } else setOp(m.cmEl, 0); }
    if (!m.mkEls.length) return;
    if (!Mk) { for (i = 0; i < m.mkEls.length; i++) setOp(m.mkEls[i], 0); return; }
    var order = [], rects = [], cap = sm ? 2 : 9, shown = 0, p = m.planets[m.focus];
    for (i = 0; i < m.mkEls.length; i++) { var k = Mk[i], t = p && p.T[i]; if (!k || !t || !m.mkEls[i]._w || k.vis <= .02 || k.y > bot || k.y < top - 10) { setOp(m.mkEls[i], 0); continue; } order.push({ i: i, k: k, pr: (m.sel === t.id ? 10 : 0) + (t.state === "red" ? 3 : 0) + k.vis }); }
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
  /* The sizes of the map and of the panel come from a ResizeObserver: the browser hands them over after it has laid the
     page out, so nothing here ever makes it lay the page out early (that was a large part of the waiting). Without
     ResizeObserver they are read once a frame at most, after the page was changed. */
  function watchSizes(m) {
    if (!("ResizeObserver" in window)) { m.noRO = true; askMeasure(m); return; }
    var ro = new ResizeObserver(function (es) {
      if (m.gone) return; var box = false;
      for (var i = 0; i < es.length; i++) {
        var t = es[i].target; if (t === m.stage || t === m.panel) { box = true; continue; }
        /* a label: its real width (the first guess came from the number of letters) */
        var bb = es[i].borderBoxSize, w = bb && bb[0] ? bb[0].inlineSize : (bb && bb.inlineSize) || es[i].contentRect.width; if (w > 0) (t._own || t)._w = w;
      }
      if (box) measure(m);
    });
    ro.observe(m.stage); ro.observe(m.panel); m.ro = ro; m.off.push(function () { ro.disconnect(); m.ro = null; });
  }
  function askMeasure(m) { if (!m.noRO || m.mq || m.gone) return; m.mq = requestAnimationFrame(function () { m.mq = 0; if (!m.gone) measure(m); }); }
  function measure(m) { var st = m.stage, pn = m.panel; m.box = { W: st.clientWidth, H: st.clientHeight, pw: pn.offsetWidth, ph: pn.offsetHeight }; inset(m); }
  function inset(m) {
    if (!m.scene || !m.box) return; var bx = m.box, r = 0, b = 0, t = 0;
    if (narrow()) { b = Math.min(bx.ph + 8, bx.H * .5); t = 100; } else { r = bx.pw + 12; t = 50; b = 66; }
    m.scene.setInset({ right: r, bottom: b, top: t });
  }
  /* bring a row into view inside the panel only (scrollIntoView would also move the page) */
  function show(m, el) {
    var pn = m.panel; if (!el || !pn.contains(el)) return; var a = el.getBoundingClientRect(), b = pn.getBoundingClientRect(), pad = 10;
    if (a.top < b.top + pad + (narrow() ? 40 : 0)) pn.scrollTop += a.top - b.top - pad - (narrow() ? 40 : 0); else if (a.bottom > b.bottom - pad) pn.scrollTop += Math.min(a.bottom - b.bottom + pad, a.top - b.top - pad - (narrow() ? 40 : 0));
  }
  function focus(m, i, opt) {
    opt = opt || {}; if (m.gone) return; if (i < 0 || !m.planets[i]) i = -1;
    if (m.tour && !opt.tour) tourStop(m);
    var was = m.focus; m.focus = i; m.sel = opt.sel || null; m.open = opt.open ? 1 : 0; tip(m, -1, -1);
    m.planets.forEach(function (p, k) { if (k !== i && p.sel !== -1) { fillData(p, -1); if (m.scene) m.scene.refresh(k); } });
    var p = m.planets[i], want = p && m.sel ? tIndex(p, m.sel) : -1; if (p && p.sel !== want) { fillData(p, want); if (m.scene) m.scene.refresh(i); }
    paintLabels(m); paintPanel(m); paintTop(m);
    Array.prototype.forEach.call(m.el.querySelectorAll(".uvChip"), function (c) { c.setAttribute("aria-pressed", String(+c.dataset.i === i)); });
    if (m.scene) { m.scene.focus(i, !!opt.instant); if (p && m.sel) m.scene.select(tIndex(p, m.sel), true); }
    var u = state(); if (!u.hint) { u.hint = 1; EV.save(); } var h = q(m, "#uvHint"); if (h) h.classList.add("uvGone");
    if (opt.kb) { m.panel.scrollTop = 0; m.panel.focus({ preventScroll: true }); }
    else if (was !== i && i < 0 && opt.back && m.backTo != null) { var chip = m.el.querySelector('.uvChip[data-i="' + m.backTo + '"]'); if (chip) chip.focus({ preventScroll: true }); }
  }
  function selectTopic(m, tid, opt) {
    opt = opt || {}; var p = m.planets[m.focus]; if (!p) return; var ti = tid ? tIndex(p, tid) : -1; if (tid && ti < 0) return;
    if (m.tour) tourStop(m, false, true);
    m.sel = ti < 0 ? null : (m.sel === tid && !opt.keep ? null : tid); ti = m.sel ? ti : -1;
    if (p.sel !== ti) { fillData(p, ti); if (m.scene) m.scene.refresh(m.focus); } if (m.scene) m.scene.select(ti, opt.turn !== false);
    if (m.sel && narrow() && !m.open) m.open = opt.focus ? 2 : 1;      /* a tap on the planet opens the sheet half way, so the planet stays in view */
    paintPanel(m); m.mkEls.forEach(function (e) { e.classList.toggle("uvSel", e.dataset.t === m.sel); });
    if (m.sel) { var row = m.panel.querySelector('.uvT[aria-expanded="true"]'); if (row) { if (opt.focus) row.focus({ preventScroll: true }); show(m, row.parentNode); } }
  }
  /* after any study: read the topics again and repaint what changed. Only the planet's small data picture is redone,
     never its surface. A topic that became Strong makes the star flare. */
  function refresh(m) {
    if (m.gone) return []; var changed = [], strong = false;
    m.planets.forEach(function (p, i) {
      var was = {}, sig = p.sig; p.T.forEach(function (t) { was[t.id] = t.state; });
      topicsOf(p);
      if (i === m.focus && m.sel) { var ti = tIndex(p, m.sel); if (ti < 0) m.sel = null; if (p.sel !== ti) fillData(p, ti); }
      if (p.sig !== sig) { if (m.scene) m.scene.refresh(i); p.T.forEach(function (t) { if (was[t.id] && was[t.id] !== t.state) { changed.push({ p: p, t: t, was: was[t.id] }); if (t.state === "green") strong = true; } }); }
      askRegion(p);
    });
    cometOf(m); if (m.scene && m.scene.setComet) m.scene.setComet(m.comet);
    badgeCheck(m); paint(m); if (m.scene && m.scene.redraw) m.scene.redraw();
    if (strong && m.scene && m.scene.flare) m.scene.flare();
    return changed;
  }

  /* ---------- things to do: the tour, a picture, a name, a probe, the comet ---------- */
  function tourStart(m) {
    if (!m.planets.length || m.tour) return; closeDialogs();
    m.tour = { k: -1, order: m.planets.map(function (p, i) { return i; }), timer: 0 }; EV.toast("The tour has started. Press Escape or touch the map to stop it."); tourNext(m);
  }
  function tourNext(m) {
    var t = m.tour; if (!t || m.gone) return; t.k++;
    if (t.k >= t.order.length) { tourStop(m, true); return; }
    focus(m, t.order[t.k], { tour: true }); t.timer = setTimeout(function () { tourNext(m); }, 7500); m.timers.push(t.timer);
  }
  function tourStop(m, finished, quiet) {
    var t = m.tour; if (!t) return; clearTimeout(t.timer); m.tour = null;
    if (finished) { focus(m, -1, {}); EV.toast("That was your whole system."); } else if (!quiet) { paintPanel(m); paintTop(m); }
  }
  function photo(m) {
    if (!m.scene || !m.scene.photo) { EV.toast("A picture could not be made on this device."); return; }
    var p = m.planets[m.focus], t = totals(m);
    m.scene.photo(p ? p.label : sysName(), (p ? p.lit + "% lit · " + sysName() : plural(t.n, "planet") + " · " + t.lit + "% lit") + " · EduVerse · Your Universe", function (b, W, H) {
      if (m.gone) return; if (!b) { EV.toast("A picture could not be made on this device."); return; }
      var url = URL.createObjectURL(b), a = document.createElement("a"); a.href = url; a.download = "my-universe.png"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 8000); m.lastPhoto = { w: W, h: H, bytes: b.size }; EV.toast("📷 Picture saved as my-universe.png");
    });
  }
  function nameDlg(m, opener) {
    var u = state();
    var d = dialog('<div class="uvQz" role="dialog" aria-modal="true" aria-labelledby="uvNmT" tabindex="-1"><div class="hd"><h2 id="uvNmT">Name your star system</h2><button type="button" class="btn ghost sm" data-x aria-label="Close without saving">✕ Close</button></div>' +
      '<label class="field" for="uvNmI">Name (up to 24 letters)<input id="uvNmI" type="text" maxlength="24" autocomplete="off" spellcheck="false" value="' + esc(u.name || "") + '" placeholder="For example: Orion Study Base"></label>' +
      '<p class="small" id="uvNmS" role="status" aria-live="polite" style="margin:0;min-height:1.4em;color:#ffb0a4"></p>' +
      '<div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-x>Cancel</button>' + (u.name ? '<button type="button" class="btn" data-clear>Use the usual name</button>' : '') + '<button type="button" class="btn gold" data-save>Save the name</button></div></div>', opener);
    var inp = d.box.querySelector("#uvNmI"), st = d.box.querySelector("#uvNmS");
    function done(v) { if (v) u.name = v; else delete u.name; EV.save(); d.close(true); paintPanel(m); paintTop(m); EV.toast(v ? "Your star system is now called " + v + "." : "Back to the usual name."); var b = m.panel.querySelector("[data-name]"); if (b) b.focus({ preventScroll: true }); }
    function save() {
      var v = inp.value.replace(/\s+/g, " ").trim().slice(0, 24); if (!v) { st.textContent = "Type a name first, or press Cancel."; inp.focus(); return; }
      var ok = EV.textOk ? EV.textOk(v) : { ok: true }; if (ok && ok.ok === false) { st.textContent = "Please choose another name. This one has " + (ok.why || "words that are not allowed here") + "."; inp.focus(); inp.select(); return; }
      done(v);
    }
    d.box.addEventListener("click", function (e) { if (e.target.closest("[data-x]")) d.close(); else if (e.target.closest("[data-clear]")) done(""); else if (e.target.closest("[data-save]")) save(); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); save(); } });
    setTimeout(function () { if (inp.isConnected) { inp.focus(); inp.select(); } }, 30);
  }
  /* A short check: a few flashcards, one at a time. Each answer is saved like in the normal deck (EV.reviewCard), which gives no XP. */
  function quiz(m, cards, o, opener, onClose) {
    var i = 0, res = [], shown = false;
    var d = dialog('<div class="uvQz" role="dialog" aria-modal="true" aria-labelledby="uvQzT" tabindex="-1"><div class="hd"><div><span class="eyebrow">' + esc(o.eyebrow) + '</span><h2 id="uvQzT">' + esc(o.title) + '</h2></div><button type="button" class="btn ghost sm" data-x aria-label="Close">✕ Close</button></div><div id="uvQzB" style="display:grid;gap:12px"></div></div>', opener, function (silent) { onClose(res, silent); });
    function draw(move) {
      var b = d.box.querySelector("#uvQzB"), dots = '<div class="uvDots" aria-hidden="true">' + cards.map(function (c, k) { return '<i class="' + (k < res.length ? (res[k] ? "ok" : "no") : k === i ? "cur" : "") + '"></i>'; }).join("") + '</div>';
      if (i >= cards.length) {
        var ok = res.filter(Boolean).length;
        b.innerHTML = dots + '<p class="q" role="status"><b>' + ok + ' of ' + cards.length + ' known.</b> ' + esc(o.end(ok, cards.length)) + '</p><div class="row" style="justify-content:flex-end"><button type="button" class="btn gold" data-x>' + esc(o.done || "Done") + '</button></div>';
      } else {
        var c = cards[i];
        b.innerHTML = dots + '<p class="small muted" style="margin:0">Card ' + (i + 1) + ' of ' + cards.length + (c.sub ? ' · ' + esc(c.sub) : '') + '</p><p class="q" id="uvQzQ">' + esc(c.q) + '</p>' +
          (shown ? '<p class="a" role="status"><b>Answer:</b> ' + esc(c.a) + '</p><div class="row"><button type="button" class="btn ok" data-r="1">✓ I knew it</button><button type="button" class="btn bad" data-r="0">✗ Not yet</button></div>'
            : '<div class="row"><button type="button" class="btn gold" data-show>Show the answer</button></div>');
      }
      if (move !== false) { var f = b.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
    }
    d.box.addEventListener("click", function (e) {
      var b;
      if (e.target.closest("[data-x]")) { d.close(); return; }
      if (e.target.closest("[data-show]")) { shown = true; draw(); return; }
      if ((b = e.target.closest("[data-r]"))) { var ok = b.dataset.r === "1"; try { EV.reviewCard(cards[i].key, ok); } catch (x) { } res.push(ok); i++; shown = false; draw(); }
    });
    draw(false); setTimeout(function () { var f = d.box.querySelector("#uvQzB button"); if (f && f.isConnected) f.focus({ preventScroll: true }); }, 30);
    return d;
  }
  /* the weakest region of a planet that has flashcards, and its three least known cards */
  function probeTarget(p, tid) {
    var A = {}, byKey = null, st = S(); try { A = EV.insights.assigned(p.ref).cards || {}; } catch (e) { }
    var order = tid ? p.T.filter(function (t) { return t.id === tid; }) : p.weak.concat(p.soft, p.T.filter(function (t) { return t.state === "early"; }), p.T.filter(function (t) { return t.state === "none"; }).sort(function (a, b) { return b.size - a.size; }), p.T.filter(function (t) { return t.state === "green"; }).sort(function (a, b) { return (a.last || 0) - (b.last || 0); }));
    for (var i = 0; i < order.length; i++) {
      var keys = A[order[i].id]; if (!keys || !keys.length) continue;
      if (!byKey) { byKey = {}; (EV.cardsFor(p.o) || []).forEach(function (c) { byKey[c.key] = c; }); }
      var got = keys.map(function (k) { return byKey[k]; }).filter(Boolean); if (!got.length) continue;
      got.sort(function (a, b) { var la = (st.cards[a.key] || {}).lv || 0, lb = (st.cards[b.key] || {}).lv || 0; return la - lb || a.d - b.d; });
      return { t: order[i], cards: got.slice(0, 3) };
    }
    return null;
  }
  function launchProbe(m, opener, tid) {
    var p = m.planets[m.focus]; if (!p || m.probing || DLG || m.visit) return;
    var tg = probeTarget(p, tid); if (!tg) { EV.toast("No flashcards on this world yet, so a probe has nothing to check."); return; }
    if (m.tour) tourStop(m, false, true);
    var t = tg.t, before = t.state, beforeM = t.count ? t.mastery : null; m.probing = true;
    selectTopic(m, t.id, { keep: true });                    /* turn the planet so the region faces the student */
    var w = q(m, "#uvWhere"); if (w) w.textContent = "A probe is on its way to " + t.name + ".";
    function landed() {
      if (m.gone) return; m.probing = false; paintTop(m);
      quiz(m, tg.cards, { eyebrow: tid ? "Study tonight · " + p.name : p.name + " · probe report", title: t.name, done: "Back to the planet",
        end: function (ok, n) { return ok === n ? "The probe found this region in good shape." : ok ? "The probe found some gaps. A full revision of this region will close them." : "The probe found this region needs you. Try a full revision next."; } }, opener, function (res, silent) {
        if (m.gone) return; var ch = refresh(m), now = p.T[tIndex(p, t.id)], ti = tIndex(p, t.id);
        if (res.length && ti >= 0 && m.scene && m.scene.pulse) m.scene.pulse(ti);
        var again = m.panel.querySelector("[data-probe]") || m.panel; if (!silent) again.focus({ preventScroll: true });
        if (!res.length || !now) { EV.toast("The probe came back without a report."); return; }
        EV.toast(now.state !== before ? (now.state === "green" ? "✨ Probe report: " + now.name + " is now Strong." : "Probe report: " + now.name + " went from " + STATE[before] + " to " + STATE[now.state] + ".")
          : beforeM !== null && now.mastery !== beforeM ? "Probe report: " + now.name + " moved from " + beforeM + "% to " + now.mastery + "%." : "Probe report: " + now.name + " is still " + STATE[now.state] + ".");
      });
    }
    var go = function () { if (m.gone) return; var ti = tIndex(p, t.id); if (m.scene && m.scene.launch && ti >= 0 && !m.is2d) m.scene.launch(ti, landed); else landed(); };
    m.timers.push(setTimeout(go, reduced() || m.is2d ? 0 : 950));
  }
  /* Study tonight: the topic that needs the student most (the one the card under the button names), else the next one
     that has flashcards. The camera flies there and three quick cards start. */
  function tonight(m) {
    if (!m.ready || m.probing || DLG) return;
    var list = [], nx = nextStep(m);
    if (nx && nx.t) list.push({ p: nx.p, t: nx.t });
    ["red", "amber", "early", "none", "green"].forEach(function (k) { m.planets.forEach(function (p) { p.T.forEach(function (t) { if (t.state === k) list.push({ p: p, t: t }); }); }); });
    for (var i = 0; i < list.length; i++) {
      if (!probeTarget(list[i].p, list[i].t.id)) continue;
      focus(m, m.planets.indexOf(list[i].p), {});
      launchProbe(m, m.host, list[i].t.id); return;
    }
    EV.toast("There are no flashcards for your subjects yet.");
  }

  /* ---------- friends' skies ---------- */
  function srv(name, body) {
    var LV = window.EVLive; if (!LV || !LV.rpc) return Promise.reject(new Error("Sign in to see friends' skies."));
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "Friends' skies are almost ready. Please check back soon." : (e.message || "Something went wrong")); throw x;
    });
  }
  function signedIn() { var LV = window.EVLive; return !!(S().profile && LV && LV.hasSession && LV.hasSession()); }
  /* what I share: each planet's code, a colour letter for each topic and how lit it is */
  function mySky() {
    var refs = chosenRefs();
    var ready = EV.insights && EV.insights.prepare ? EV.insights.prepare(refs).then(null, function () { }) : Promise.resolve();
    return ready.then(function () {
      return { p: refs.map(function (r) { var p = makePlanet(r); if (!p) return null; topicsOf(p); return { r: r, s: p.T.slice(0, 80).map(function (t) { return { none: "n", early: "e", red: "r", amber: "a", green: "g" }[t.state] || "n"; }).join(""), l: p.lit }; }).filter(Boolean) };
    });
  }
  /* while sharing is on, a changed sky is sent again when the Universe is opened */
  function shareSoon(m) {
    if (!state().share || !signedIn()) return;
    m.timers.push(setTimeout(function () {
      if (m.gone) return;
      mySky().then(function (d) { var sig = JSON.stringify(d), u = state(); if (!u.share || u.shareSig === sig || !d.p.length) return; return srv("eduverse_sky_set", { p_data: d }).then(function () { u.shareSig = sig; EV.save(); }); }).catch(function () { });
    }, 2500));
  }
  function skies(m, opener) {
    var d = dialog('<div class="uvQz" role="dialog" aria-modal="true" aria-labelledby="uvSkT" tabindex="-1"><div class="hd"><h2 id="uvSkT">Friends\' skies</h2><button type="button" class="btn ghost sm" data-x aria-label="Close">✕ Close</button></div><div id="uvSkB" class="stack"><p class="small muted">Loading…</p></div></div>', opener);
    var b = d.box.querySelector("#uvSkB");
    d.box.addEventListener("click", function (e) { if (e.target.closest("[data-x]")) d.close(); else if (e.target.closest("a[href]")) d.close(true); });
    if (!signedIn()) { b.innerHTML = '<p>Sign in to see your friends\' skies and share yours.</p><div class="row"><a class="btn gold" href="#signin">Sign in</a></div>'; return; }
    srv("eduverse_sky_list").then(function (r) {
      if (DLG !== d) return;
      var f = (r && r.friends) || [], u = state(); if (u.share !== !!r.mine) { u.share = !!r.mine; u.shareSig = ""; EV.save(); }
      b.innerHTML = '<label class="uvShare"><input type="checkbox" id="uvShareBox"' + (r.mine ? " checked" : "") + '><span><b>Share my sky with my friends</b><small>Friends see your planets, each topic\'s colour and how lit each planet is. Nothing else, and nobody who is not your friend.</small></span></label><p class="small" id="uvSkS" role="status" aria-live="polite" style="margin:0;min-height:1.4em"></p>' +
        (f.length ? f.map(function (x) { return '<div class="uvSkyRow"><b>' + esc(x.name) + '</b>' + (x.shared ? '<a class="btn gold sm" href="#universe-sky-' + esc(x.handle) + '">Visit sky</a>' : '<span>Not sharing yet</span>') + '</div>'; }).join("")
          : '<p class="small muted">You have no friends added yet.</p><div class="row"><a class="btn gold" href="#friends">Add friends</a></div>');
      var box = b.querySelector("#uvShareBox"), st = b.querySelector("#uvSkS");
      box.addEventListener("change", function () {
        var want = box.checked; box.disabled = true; st.textContent = want ? "Sharing…" : "Stopping…";
        (want ? mySky().then(function (data) { if (!data.p.length) throw new Error("Choose your subjects first."); return srv("eduverse_sky_set", { p_data: data }).then(function () { u.shareSig = JSON.stringify(data); }); }) : srv("eduverse_sky_set", { p_data: null }).then(function () { u.shareSig = ""; }))
          .then(function () { u.share = want; EV.save(); box.disabled = false; st.textContent = want ? "Your friends can now visit your sky." : "Your sky is private again."; },
            function (err) { box.disabled = false; box.checked = !want; st.textContent = err.message; });
      });
    }, function (err) { if (DLG === d) b.innerHTML = '<p>' + esc(err.message) + '</p>'; });
  }
  function visitSky(m, handle) {
    m.visit = { handle: handle, name: "", planets: [] };
    var back = '<div class="uvActs"><a class="btn gold" href="#universe">← Back to my Universe</a></div>';
    function stop(text) { if (m.gone) return; shownOnce = true; unveil(m); q(m, "#uvPick").hidden = true; q(m, "#uvQ").hidden = true; m.panel.innerHTML = head("A friend's sky", "Not available", esc(text), null) + back; m.panel.classList.add("uvOpen"); }
    if (!signedIn()) { stop("Sign in to visit a friend's sky."); return; }
    q(m, "#uvPick").hidden = true;
    srv("eduverse_sky_get", { p_handle: handle }).then(function (r) {
      if (m.gone) return;
      m.visit.name = String(r.name || "Friend");
      var list = (r.shared && Array.isArray(r.p) ? r.p : []).filter(function (x) { return x && usable(EV.BYREF[x.r]); }).slice(0, MAXP);
      if (!list.length) { stop(m.visit.name + " is not sharing a sky right now."); return; }
      m.visit.planets = list; var h1 = q(m, "#uvH1") || m.el.querySelector("#uvH1"); if (h1) h1.textContent = m.visit.name + "'s sky";
      start(m);
    }, function (err) { stop(err.message); });
  }
  function catchComet(m, opener) {
    if (DLG || m.probing) return; cometOf(m); var L = m.comet.list;
    if (!L.length) { EV.toast("No comet today: no flashcards are due another look."); paintLabels(m); paintPanel(m); return; }
    if (m.tour) tourStop(m, false, true);
    var cards = L.map(function (x) { var o = EV.BYREF[x.ref], c = o && (EV.cardsFor(o) || [])[x.i]; return c ? { q: c.q, a: c.a, key: c.key, sub: o.s.name } : null; }).filter(Boolean);
    if (!cards.length) return;
    quiz(m, cards, { eyebrow: "Flashcards due another look", title: "Catch the comet", done: "Back to the system",
      end: function (ok, n) { return ok === n ? "All still in your memory. The comet flies on." : "The ones you missed will come round again when you revise."; } }, opener, function (res, silent) {
      if (m.gone) return; refresh(m); var again = m.panel.querySelector("[data-comet]") || m.panel.querySelector("[data-tour]") || m.panel; if (!silent) again.focus({ preventScroll: true });
      if (res.length) EV.toast(m.comet.n ? "☄ " + plural(m.comet.n, "card") + " still due another look." : "☄ Comet caught. Nothing is due another look.");
    });
  }
  /* the small tip that follows the mouse over the planet in focus */
  function tip(m, i, ti, x, y) {
    var el = q(m, "#uvTip"); if (!el) return; var p = m.planets[i], t = p && p.T[ti];
    if (!t || i !== m.focus) { if (!el.hidden) el.hidden = true; return; }
    var key = t.id + t.state + t.mastery; if (el._k !== key) { el._k = key; el.innerHTML = ICON[t.state] + ' ' + esc(t.name) + '<small>' + STATE[t.state] + (t.count && !m.visit ? ' · ' + t.mastery + '%' : '') + ' · click to open</small>'; }
    el.hidden = false; var w = el.offsetWidth, W = m.stage.clientWidth; el.style.transform = "translate3d(" + clamp(x + 16, 4, W - w - 4).toFixed(0) + "px," + Math.max(4, y - 50).toFixed(0) + "px,0)";
  }
  function making(m, a, b) {
    var el = q(m, "#uvMake"); if (!el) return; var on2 = b > 0 && a < b;
    if (on2) { var tx = "Shaping planet " + Math.min(b, a + 1) + " of " + b + "…"; if (el._t !== tx) { el._t = tx; el.innerHTML = "<span>" + tx + "</span>"; } var h = q(m, "#uvHint"); if (h && narrow()) h.classList.add("uvGone"); }
    if (el.hidden === on2) el.hidden = !on2;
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
      if ((b = t.closest("[data-tour]"))) { if (m.tour) { tourStop(m); var tb = m.panel.querySelector("[data-probe]") || m.panel; tb.focus({ preventScroll: true }); } else tourStart(m); return; }
      if (t.closest("[data-photo]")) { photo(m); return; }
      if ((b = t.closest("[data-name]"))) { nameDlg(m, b); return; }
      if ((b = t.closest("[data-probe]"))) { launchProbe(m, b); return; }
      if ((b = t.closest("[data-comet]"))) { catchComet(m, b.tagName === "BUTTON" ? b : m.host); return; }
      if ((b = t.closest(".uvMk"))) { selectTopic(m, b.dataset.t, { turn: false, keep: true }); return; }
      if (t.closest("[data-tonight]")) { tonight(m); return; }
      if ((b = t.closest("[data-skies]"))) { skies(m, b); return; }
      if ((b = t.closest("[data-vfly]"))) { focus(m, +b.dataset.vfly, { open: true, kb: e.detail === 0 }); return; }
      if ((b = t.closest("[data-beam]"))) { var bp = m.planets[m.focus]; if (bp && EV.squadChat) EV.squadChat.open({ tab: "friends", handle: m.visit.handle, beam: { ref: bp.ref, topic: b.dataset.beam } }); return; }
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
      e.preventDefault(); if (m.tour) { tourStop(m); return; } if (m.sel) { selectTopic(m, null); return; } focus(m, -1, { back: true });
    });
    /* the star map itself takes the keyboard (the same things have buttons too) */
    on(m, m.host, "keydown", function (e) {
      if (e.target !== m.host || e.ctrlKey || e.metaKey || e.altKey || m.gone) return; var k = e.key, s = m.scene, n = m.planets.length;
      if (m.visit && /^[lctp]$/i.test(k)) return;                      /* probe, comet, tour and picture are for my own sky */
      function step(d) { if (!n) return; var i = m.focus < 0 ? (d > 0 ? 0 : n - 1) : (m.focus + d + n) % n; m.backTo = null; focus(m, i, {}); }
      if (k === "ArrowLeft") { if (s && s.turn) s.turn(-1, 0); } else if (k === "ArrowRight") { if (s && s.turn) s.turn(1, 0); } else if (k === "ArrowUp") { if (s && s.turn) s.turn(0, 1); } else if (k === "ArrowDown") { if (s && s.turn) s.turn(0, -1); }
      else if (k === "+" || k === "=") { if (s) s.zoom(.8); } else if (k === "-" || k === "_") { if (s) s.zoom(1.25); }
      else if (k === "n" || k === "N" || k === "]" || k === "PageDown") step(1); else if (k === "b" || k === "B" || k === "[" || k === "PageUp") step(-1);
      else if (k === "Home") focus(m, -1, {}); else if (k === "t" || k === "T") { if (m.tour) tourStop(m); else tourStart(m); }
      else if (k === "p" || k === "P") photo(m); else if (k === "l" || k === "L") { if (m.focus >= 0) launchProbe(m, m.host); else EV.toast("Go to a planet first (press N), then launch a probe."); }
      else if (k === "c" || k === "C") catchComet(m, m.host); else return;
      e.preventDefault();
    });
    /* the mouse wheel moves the row of planets sideways */
    on(m, q(m, "#uvChips"), "wheel", function (e) { var ul = e.currentTarget; if (ul.scrollWidth <= ul.clientWidth + 1 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; var x0 = ul.scrollLeft; ul.scrollLeft += e.deltaY; if (ul.scrollLeft !== x0) e.preventDefault(); }, { passive: false });
    on(m, m.panel, "transitionend", function (e) { if (e.target === m.panel) askMeasure(m); });
    var rz = 0; on(m, window, "resize", function () { clearTimeout(rz); rz = setTimeout(function () { if (!m.gone) { askMeasure(m); paintTop(m); } }, 120); });
  }
  function toggleQ(m) {
    if (!m.scene || m.is2d) return; var u = state(), to = m.quality === "low" ? "high" : "low"; u.q = to; EV.save(); m.quality = to;
    m.scene.setQuality(to); paintTop(m); EV.toast(to === "low" ? "Low quality: smoother on slower devices." : "High quality: the full picture.");
  }

  /* ---------- the scene: WebGL, or the 2D version ---------- */
  var sceneP = null;
  function loadScene() {
    if (window.EVUniverse3D) return Promise.resolve();
    if (sceneP) return sceneP;
    sceneP = new Promise(function (ok, no) { var sc = document.createElement("script"); sc.src = "universe-3d.js"; sc.onload = function () { LOADS.scene++; ok(); }; sc.onerror = function () { sceneP = null; no(new Error("scene")); }; document.head.appendChild(sc); });
    return sceneP;
  }
  function hooks(m) {
    return {
      progress: function (a, b) { if (!m.gone) making(m, a, b); },
      ready: function () { if (m.gone) return; shownOnce = true; m.drawn = true; if (!TIMES.ready) TIMES.ready = performance.now() - TIMES.at; unveil(m); inset(m); },
      surface: function (i) { var p = m.planets[i]; if (p && !m.gone) repic(p); },
      pick: function (i) { if (i >= 0 && i !== m.focus) { m.backTo = null; focus(m, i); } },
      pickTopic: function (i, ti) { var p = m.planets[i]; if (p && p.T[ti] && i === m.focus) selectTopic(m, p.T[ti].id, { turn: false, keep: true }); },
      hover: function (i) { m.hover = i; m.stage.classList.toggle("uvOver", i >= 0 || i === -2); },
      hoverTopic: function (i, ti, x, y) { if (!m.gone) tip(m, i, ti, x, y); },
      comet: function () { if (!m.gone) catchComet(m, m.host); },
      drag: function (on2) { m.stage.classList.toggle("uvDrag", !!on2); if (on2) { if (m.tour) tourStop(m); var h = q(m, "#uvHint"); if (h) h.classList.add("uvGone"); } },
      place: function (P, Mk, W, H, sun, cm) { place(m, P, Mk, W, H, sun, cm); },
      quality: function (ql) { if (m.gone) return; m.quality = ql; paintTop(m); },
      fail: function () { if (m.gone || m.is2d) return; var s = m.scene; m.scene = null; try { if (s) s.destroy(); } catch (e) { } try { window.EVUniverse3D.release(); } catch (e) { } to2D(m, m.drawn ? "The 3D picture stopped on this device, so here is the 2D map." : "This device cannot draw 3D, so here is the 2D map. Everything else works the same."); }
    };
  }
  function to2D(m, why) {
    if (!m.ready) { m.want2d = why || ""; m.is2d = true; m.quality = "2d"; paintTop(m); return; }        /* the planets' numbers are still being read: it starts when they are in */
    m.want2d = null; m.is2d = true; var F = forge(); if (F) F.resume(); m.scene = mount2D(m, why); m.quality = "2d"; shownOnce = true; unveil(m); making(m, 0, 0); paintTop(m); paintPanel(m); belowSoon(m); inset(m); askAll(m); if (m.focus >= 0) m.scene.focus(m.focus, true);
  }
  /* Start the picture. universe-3d.js holds the forge (both versions need it) and the 3D engine. The engine runs in its
     own worker where the browser can; three.js is only loaded on this page when it cannot. */
  function mount(m) {
    var u = state(), force2d = !!(window.EV_UNIVERSE_2D || /[?&]uv2d=1/.test(location.search)), can3d = !force2d && !!window.WebGLRenderingContext;
    loadScene().then(function () {
      /* the forge starts when the planets' numbers are in: reading a new subject's topics (insights.js) is the one heavy
         step left on the page, and it is quicker when nothing else is busy. Surfaces already in the store still arrive at once. */
      if (m.gone) return; var F = forge(); if (F) { if (m.ready) F.resume(); else F.pause(); } askAll(m);
      if (!can3d) { to2D(m, force2d ? "" : "This device cannot draw 3D, so here is the 2D map. Everything else works the same."); return; }
      var sc = null, three = function () { var had = typeof window.THREE !== "undefined"; return EV.loadThree ? EV.loadThree().then(function () { if (!had) LOADS.three++; }) : Promise.reject(new Error("three")); };
      try { sc = window.EVUniverse3D.attach({ stage: m.stage, host: m.host, planets: m.ready ? m.planets : (m.early || []), extent: m.extent, comet: m.comet, hooks: hooks(m), quality: u.q || "auto", reduced: reduced(), coarse: coarse(), loadThree: three }); } catch (e) { if (window.console) console.error(e); sc = null; }
      if (!sc) { to2D(m, "This device cannot draw 3D, so here is the 2D map. Everything else works the same."); return; }
      m.scene = sc; m.quality = sc.quality(); paintTop(m); inset(m); askMeasure(m);
    }, function () { if (!m.gone) { shownOnce = true; to2D(m, "The picture could not be loaded. Your planets are listed below, and the picture will be back next time."); } });
  }

  /* the 2D version: the same planets, regions, labels and panel, drawn on plain canvases */
  function mount2D(m, why) {
    var host = m.host, wrap = document.createElement("div"); wrap.className = "uv2"; host.innerHTML = ""; host.appendChild(wrap);
    var bg = document.createElement("canvas"); bg.className = "bg"; bg.setAttribute("aria-hidden", "true"); wrap.appendChild(bg);
    var note = document.createElement("p"); note.className = "uv2Note"; note.textContent = why || ""; wrap.appendChild(note);
    var big = document.createElement("canvas"); big.className = "uv2Big"; big.setAttribute("aria-hidden", "true"); big.hidden = true; wrap.appendChild(big);
    var ins = { right: 0, bottom: 0, top: 0 }, foc = -1, rot = .5, sel = -1, alive = true, raf = 0, btns = [], zoomK = 1, offs = [], turnT = 0;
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
        b.hidden = foc >= 0; b._d = d; var cv = b.firstChild, key = Math.round(d) + "|" + p.sig + "|" + p.regSig;
        if (cv._s !== key) { var px = Math.round(d * Math.min(2, window.devicePixelRatio || 1)); if (cv.width !== px) cv.width = cv.height = px; cv.style.width = cv.style.height = d + "px"; if (p.alb && p.reg) { cv._s = key; cv.style.background = ""; later(function () { if (alive && cv._s === key) disc(cv, p, .6 + i); }); } else { cv._s = ""; cv.style.borderRadius = "50%"; cv.style.background = "radial-gradient(circle at 36% 32%," + rgb(p.pal[p.type === 3 ? 1 : 2], .75) + "," + rgb(p.pal[1], .5) + " 46%,#05070c 60%,transparent 62%)"; } }
        b.style.transform = "translate(" + (x - d / 2).toFixed(1) + "px," + (y - d / 2).toFixed(1) + "px)"; b._x = x; b._y = y;
      });
      big.hidden = foc < 0; if (foc >= 0) drawBig(); labels();
    }
    function bigGeo() { var g = geo(), p = m.planets[foc], d = Math.min(g.w, g.h) * (p && p.ring ? .92 : .7) * zoomK; return { g: g, d: d, R: d / 2 * (p && p.ring ? .46 : .94) }; }
    /* the big planet: a small, quick picture while it is being turned, the sharp one when the hand lets go */
    function drawBig(quick) {
      var p = m.planets[foc]; if (!p) return; var b = bigGeo(), px = Math.round(Math.min(quick ? 190 : 440, b.d * Math.min(1.5, window.devicePixelRatio || 1)));
      if (big.width !== px) big.width = big.height = px; big.style.width = big.style.height = b.d + "px"; big.style.left = (b.g.cx - b.d / 2) + "px"; big.style.top = (b.g.cy - b.d / 2) + "px";
      disc(big, p, rot, { borders: true, sel: sel });
    }
    function labels() {
      var g = geo(), P = btns.map(function (b) { return { x: b._x, y: b._y, r: b._d / 2, on: foc < 0 }; }), Mk = null, p = m.planets[foc];
      if (p && p.reg) {
        var b = bigGeo(), cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(p.tilt * .6), st = Math.sin(p.tilt * .6);
        Mk = p.reg.cen.slice(0, p.T.length).map(function (c) {
          var x = c[0] * cr - c[2] * sr, z = c[0] * sr + c[2] * cr, y = c[1], x2 = x * ct - y * st, y2 = x * st + y * ct;
          return { x: b.g.cx + x2 * b.R, y: b.g.cy - y2 * b.R, cx: b.g.cx, vis: sstep(.1, .3, z) };
        });
      }
      place(m, P, Mk, g.W, g.H, foc < 0 ? { x: g.cx, y: g.cy, r: 2.4 * scale(g) } : null, null);
    }
    var layRq = 0; function soon() { if (!layRq) layRq = requestAnimationFrame(function () { layRq = 0; lay(); }); }
    m.planets.forEach(function (p, i) { var b = document.createElement("div"); b.className = "uv2P"; b.setAttribute("aria-hidden", "true"); b.appendChild(document.createElement("canvas")); b.addEventListener("click", function () { m.backTo = null; focus(m, i); }); wrap.appendChild(b); btns.push(b); });
    /* turning the big planet: drag, or the keyboard arrows on the planet's own button are not needed (the list does it) */
    var drag = null, moved = 0;
    function down(e) { if (foc < 0) return; drag = { x: e.clientX, r: rot }; moved = 0; try { big.setPointerCapture(e.pointerId); } catch (x) { } }
    function move(e) { if (!drag) return; moved = Math.abs(e.clientX - drag.x); rot = drag.r - (e.clientX - drag.x) / (bigGeo().R || 100); if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (alive && foc >= 0) { drawBig(!!drag); labels(); } }); }
    function up(e) {
      if (!drag) return; drag = null; if (moved > 6) { later(function () { if (alive && foc >= 0 && !drag) drawBig(); }); return; } var p = m.planets[foc]; if (!p || !p.reg) return;
      var rc = big.getBoundingClientRect(), b = bigGeo(), x = (e.clientX - rc.left - rc.width / 2) / b.R, y = -(e.clientY - rc.top - rc.height / 2) / b.R, r2 = x * x + y * y; if (r2 > 1) return;
      var z = Math.sqrt(1 - r2), ct = Math.cos(p.tilt * .6), st = Math.sin(p.tilt * .6), ox = x * ct + y * st, oy = -x * st + y * ct, cr = Math.cos(rot), sr = Math.sin(rot), qx = ox * cr + z * sr, qz = -ox * sr + z * cr;
      var id = idAt(p.reg, qx, oy, qz); if (p.T[id]) selectTopic(m, p.T[id].id, { turn: false, keep: true });
    }
    big.addEventListener("pointerdown", down); big.addEventListener("pointermove", move); big.addEventListener("pointerup", up); big.addEventListener("pointercancel", function () { drag = null; });
    var ro = null; if ("ResizeObserver" in window) { ro = new ResizeObserver(function () { lay(); }); ro.observe(wrap); } else { window.addEventListener("resize", lay); offs.push(function () { window.removeEventListener("resize", lay); }); }
    lay();
    return {
      is2d: true, quality: function () { return "2d"; }, setQuality: function () { }, hover: function () { }, redraw: function () { soon(); },
      setInset: function (x) { ins = { right: x.right || 0, bottom: x.bottom || 0, top: x.top || 0 }; lay(); },
      focus: function (i) { foc = i; sel = -1; zoomK = 1; if (i >= 0) rot = .5; lay(); },
      select: function (ti, turn) { sel = ti; var p = m.planets[foc]; if (p && p.reg && ti >= 0 && turn && p.reg.cen[ti]) { var c = p.reg.cen[ti]; rot = -Math.atan2(c[0], c[2]); } if (foc >= 0) { drawBig(); labels(); } },
      refresh: function () { soon(); },
      turn: function (dx) { if (foc < 0) return; rot += dx * .22; drawBig(true); labels(); clearTimeout(turnT); turnT = setTimeout(function () { if (alive && foc >= 0) drawBig(); }, 260); },
      launch: function (ti, cb) { if (cb) cb(); }, pulse: function () { }, flare: function () { }, setComet: function () { },
      /* a still picture of the map as it is now (a canvas) */
      photo: function (t1, t2, cb) {
        var g = geo(), dpr = Math.min(2, window.devicePixelRatio || 1), c = document.createElement("canvas"); c.width = Math.round(g.W * dpr); c.height = Math.round(g.H * dpr); var x = c.getContext("2d"); if (!x || !c.toBlob) { cb(null); return; }
        x.fillStyle = "#03050c"; x.fillRect(0, 0, c.width, c.height); try { x.drawImage(bg, 0, 0, c.width, c.height); } catch (e) { }
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (foc >= 0) { var b = bigGeo(); try { x.drawImage(big, b.g.cx - b.d / 2, b.g.cy - b.d / 2, b.d, b.d); } catch (e) { } }
        else btns.forEach(function (b2) { var cv = b2.firstChild; if (cv._s) try { x.drawImage(cv, b2._x - b2._d / 2, b2._y - b2._d / 2, b2._d, b2._d); } catch (e) { } });
        x.setTransform(1, 0, 0, 1, 0, 0); var W = c.width, H = c.height, fs = Math.max(12, Math.round(W / 48)), gr = x.createLinearGradient(0, H - fs * 5.5, 0, H); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.78)"); x.fillStyle = gr; x.fillRect(0, H - fs * 5.5, W, fs * 5.5);
        x.textBaseline = "alphabetic"; x.fillStyle = "#fff"; x.font = "700 " + Math.round(fs * 1.3) + "px system-ui,-apple-system,Segoe UI,sans-serif"; x.fillText(String(t1 || ""), fs, H - fs * 2.1, W - fs * 2);
        x.fillStyle = "rgba(255,255,255,.8)"; x.font = "500 " + Math.round(fs * .82) + "px system-ui,-apple-system,Segoe UI,sans-serif"; x.fillText(String(t2 || ""), fs, H - fs * .9, W - fs * 2);
        c.toBlob(function (b) { cb(b || null, W, H); }, "image/png");
      },
      zoom: function (f) { zoomK = clamp(zoomK / f, .6, 1.6); lay(); },
      info: function () { return { mode: "2d", focus: foc, frames: 0, running: false }; },
      destroy: function () { alive = false; cancelAnimationFrame(raf); cancelAnimationFrame(layRq); clearTimeout(turnT); if (ro) ro.disconnect(); offs.forEach(function (f) { f(); }); host.innerHTML = ""; }
    };
  }

  /* Leaving the page. The 3D engine and every planet are KEPT, paused: no drawing, no timers, the forge waits where it
     was. Coming back is instant. */
  function teardown(m) {
    if (m.gone) return; m.gone = true; if (m.tour) { clearTimeout(m.tour.timer); m.tour = null; }
    try { if (m.scene) m.scene.destroy(); } catch (e) { if (window.console) console.error(e); }
    m.scene = null; var F = forge(); if (F) F.pause();
    m.off.forEach(function (f) { try { f(); } catch (e) { } }); m.off = []; m.timers.forEach(clearTimeout); m.timers = []; if (m.mq) cancelAnimationFrame(m.mq);
    closeDialogs(); if (M === m) M = null; awayAt = Date.now();
  }
  /* Away for a long time: the engine is let go. This is checked when the student moves between pages or comes back to the
     tab, so nothing has to run in the background to do it. The planets' finished surfaces stay in IndexedDB. */
  function letGo() {
    if (M || !awayAt || Date.now() - awayAt < AWAY) return; awayAt = 0;
    try { if (window.EVUniverse3D) window.EVUniverse3D.release(true); } catch (e) { }
    Object.keys(WORLD).forEach(function (r) { WORLD[r].pics = {}; WORLD[r].regAsk = ""; WORLD[r].albAsk = false; });
  }
  window.addEventListener("hashchange", letGo); document.addEventListener("visibilitychange", letGo);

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
    var cur = (m.refs || []).slice(), groups = [];
    var h = '<div class="uvDlg" role="dialog" aria-modal="true" aria-labelledby="uvChT" tabindex="-1"><header><div><h2 id="uvChT">Choose my subjects</h2><p class="small muted" style="margin-top:4px">Each subject becomes a planet. Pick 1 to ' + MAXP + '.</p></div><button type="button" class="btn ghost sm" data-x aria-label="Close without saving">✕ Close</button></header>' +
      '<div class="srch"><label class="field" for="uvChQ">Search subjects<input id="uvChQ" type="search" placeholder="For example: Physics" autocomplete="off"></label></div><div class="body" id="uvChBody">' +
      '<p class="small muted" id="uvChNone" hidden style="margin-top:16px">No subject matches that search.</p></div><footer><span id="uvChN" role="status" aria-live="polite" class="small"></span><span class="row"><button type="button" class="btn ghost" data-x>Cancel</button><button type="button" class="btn gold" id="uvChSave" disabled>Save my universe</button></span></footer></div>';
    var d = dialog(h, opener), box = d.box, body = box.querySelector("#uvChBody"), none = box.querySelector("#uvChNone"), boxes = [], nEl = box.querySelector("#uvChN"), save = box.querySelector("#uvChSave"), srch = box.querySelector("#uvChQ"), loaded = false;
    function count() {
      var n = boxes.filter(function (b) { return b.checked; }).length;
      boxes.forEach(function (b) { b.disabled = !b.checked && n >= MAXP; });
      nEl.textContent = !loaded ? "Listing the subjects…" : n + " of " + MAXP + " chosen" + (n >= MAXP ? ". That is the most a universe can hold." : n === 0 ? ". Choose at least one." : ".");
      save.disabled = !loaded || n < 1;
    }
    function filter() {
      var s = srch.value.trim().toLowerCase(), any = false;
      Array.prototype.forEach.call(box.querySelectorAll(".uvGrp"), function (g) { var vis = 0; Array.prototype.forEach.call(g.querySelectorAll(".uvOpt"), function (o) { var ok = !s || o.dataset.n.indexOf(s) >= 0; o.hidden = !ok; if (ok) vis++; }); g.hidden = !vis; if (vis) any = true; });
      none.hidden = any || !loaded;
    }
    /* the window opens at once; the list is filled one level at a time in spare moments (there are well over a hundred subjects) */
    count();
    later(function () {
      if (!box.isConnected) return; var all = allSubjects();
      (EV.LEVELS || []).forEach(function (L) { var subs = L.subjects.filter(function (o) { return all.indexOf(o) >= 0; }); if (subs.length) groups.push({ name: (L.meta && L.meta.short) || L.title, subs: subs }); });
      var gi = 0, si = 0, opts = null;
      (function fill() {                                        /* a dozen subjects in each spare moment */
        if (!box.isConnected) return;
        if (gi >= groups.length) { loaded = true; count(); filter(); return; }
        var g = groups[gi];
        if (!opts) { var fs = document.createElement("fieldset"); fs.className = "uvGrp"; fs.innerHTML = '<legend>' + esc(g.name) + '</legend><div class="uvOpts"></div>'; body.insertBefore(fs, none); opts = fs.lastChild; si = 0; }
        var part = g.subs.slice(si, si + 12); si += part.length;
        opts.insertAdjacentHTML("beforeend", part.map(function (o) {
          var k = kindFor(o, hash32("universe:" + o.ref));
          return '<label class="uvOpt" data-n="' + esc((o.s.name + " " + (o.s.code || "") + " " + g.name).toLowerCase()) + '"><input type="checkbox" value="' + esc(o.ref) + '"' + (cur.indexOf(o.ref) >= 0 ? " checked" : "") + '><span><span aria-hidden="true">' + esc(o.s.icon || "") + '</span> ' + esc(o.s.name) + '<small>' + esc(o.s.code || "") + ' · ' + KIND[k.kind].name + '</small></span></label>';
        }).join(""));
        boxes = Array.prototype.slice.call(body.querySelectorAll("input[type=checkbox]"));
        if (si >= g.subs.length) { gi++; opts = null; }
        if (srch.value) filter(); perFrame(fill);
      })();
    });
    box.addEventListener("change", count);
    srch.addEventListener("input", filter);
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-x]")) { d.close(); return; }
      if (e.target.closest("#uvChSave")) {
        var picked = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        if (!loaded || picked.length < 1 || picked.length > MAXP) return;
        /* keep the order the student already had, new ones at the end */
        var out = cur.filter(function (r) { return picked.indexOf(r) >= 0; }); picked.forEach(function (r) { if (out.indexOf(r) < 0) out.push(r); });
        var u = state(); u.refs = out; EV.save(); d.close(true);
        EV.toast("Your universe now has " + plural(out.length, "planet") + ".");
        if (EV.route && EV.route.name === "universe") EV.render();
      }
    });
    setTimeout(function () { if (srch.isConnected && !coarse()) srch.focus(); }, 30);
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
  EV.parse = function () { var h = (location.hash || "").slice(1), x; if (h === "universe") return { name: "universe" }; if ((x = /^universe-sky-([A-Za-z0-9]{8})$/.exec(h))) return { name: "universe", sky: x[1].toUpperCase() }; return parse0.apply(this, arguments); };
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

  /* the styles are added when the site starts, not when the page is first opened: adding a style sheet later makes the
     browser work out the whole site's layout again, which was a wait of its own */
  try { css(); } catch (e) { }
  V.universe = timed("page", V.universe); topicsOf = timed("topics", topicsOf); disc = timed("picture", disc); paintTop = timed("top", paintTop); paintChips = timed("chips", paintChips);
  paintLabels = timed("labels", paintLabels); paintPanel = timed("panel", paintPanel); paintBelow = timed("below", paintBelow); place = timed("place", place); measure = timed("measure", measure); refresh = timed("refresh", refresh); modelToScene = timed("toScene", modelToScene); mount = timed("mount", mount);

  EV.universe = {
    open: function () { EV.go("universe"); },
    refs: function () { return chosenRefs(); },
    model: function () { return M ? M.planets : []; },
    kindOf: function (ref) { var o = EV.BYREF[ref]; if (!usable(o)) return null; var k = kindFor(o, hash32("universe:" + ref)); return { kind: k.kind, name: KIND[k.kind].name }; },
    /* numbers the tests read: is a page open, what is in focus, how the scene is doing, how many things are still held */
    info: function () {
      var s = M && M.scene ? M.scene.info() : null;
      return { open: !!M, ready: !!(M && M.ready), focus: M ? M.focus : -1, sel: M ? M.sel : null, is2d: !!(M && M.is2d), quality: M ? M.quality : "", listeners: M ? M.off.length : 0, scene: s, loads: { three: LOADS.three, scene: LOADS.scene }, dialog: !!DLG,
        canvases: document.querySelectorAll("canvas.uvGL").length, world: Object.keys(WORLD).length, queue: LQ.length + FQ.length, tour: !!(M && M.tour), comet: M ? M.comet.n : 0, name: sysName(), photo: M ? M.lastPhoto || null : null, timers: M ? M.timers.length : 0,
        pics: M ? M.planets.filter(function (p) { return p.alb && p.reg; }).length : 0, spots: M && M.lastP ? M.lastP.map(function (a) { return { x: a.x, y: a.y, r: a.r, on: a.on, behind: !!a.behind }; }) : [], sun: M ? M.lastSun || null : null, times: { model: Math.round(TIMES.model), ready: Math.round(TIMES.ready) },
        steps: (function () { var o = {}; Object.keys(STEPS).forEach(function (k) { var e = STEPS[k]; o[k] = { max: Math.round(e.max * 10) / 10, n: e.n, avg: Math.round(e.sum / Math.max(1, e.n) * 10) / 10 }; }); return o; })(), stats: window.EVUniverse3D ? window.EVUniverse3D.stats() : null };
    },
    /* for the tests: the colours of a small box of the picture (a promise), and a fresh report from the engine (a promise) */
    _probe: function (x, y, w, h) { return M && M.scene && M.scene.probe ? M.scene.probe(x, y, w, h) : Promise.resolve(null); },
    _sync: function () { return M && M.scene && M.scene.sync ? M.scene.sync().then(function () { return EV.universe.info(); }) : Promise.resolve(EV.universe.info()); },
    _focus: function (i, o) { if (M) focus(M, i, o); }, _select: function (tid) { if (M) selectTopic(M, tid, { keep: true }); }, _refresh: function () { return M ? refresh(M) : []; },
    _stepsReset: function () { STEPS = {}; },
    _lose: function () { if (M && M.scene && M.scene.lose) M.scene.lose(); },
    _letGo: function (ms) { if (ms != null) awayAt = Date.now() - ms; letGo(); }, _probeTarget: function () { var p = M && M.planets[M.focus], t = p && probeTarget(p); return t ? { id: t.t.id, name: t.t.name, state: t.t.state, n: t.cards.length } : null; }
  };
})();
