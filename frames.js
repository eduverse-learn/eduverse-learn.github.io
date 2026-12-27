/* EduVerse profile frames.
   A frame is a ring drawn round a student's round picture. Some are won (the monthly boss, a year at a time, and the squad
   crown), some are unlocked by reaching a level (25, 50, 75, 100), and some are decorations sold in the Store (the plain
   ones and the richer premium ones). All the art here is original EduVerse drawing, made as SVG by code.
   The server part is server-changes/awards.sql.

   Anywhere on the site: an element with data-fh="<player code>", data-fu="<account id>" or data-fm="1" (me) gets the frame
   that student is wearing and the profile picture they chose (pics.js), by itself.
   Public: window.EVFrames { info, art, draw, paint, mine, wear, me, setMe, forget }. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !LV) return;
  var ST = EV.ST, V = EV.views || window.V, esc = EV.esc;
  if (!V) return;

  var PRICE = 1, PREMIUM_PRICE = 1.5;
  var LEVELS = [
    ["scholar", "Scholar", 25, "Sapphire and silver, with open books circling you."],
    ["sage", "Sage", 50, "An emerald laurel inside a turning ring of runes."],
    ["legend", "Legend", 75, "Ruby wings that beat, under a golden crown."],
    ["immortal", "Immortal", 100, "Every colour at once: turning rays, a crown and orbiting stars."]
  ];
  var PREMIUM = [
    ["phoenix", "Phoenix", "Wings of fire that beat, with embers rising."],
    ["storm", "Thunderstorm", "Lightning strikes through rolling cloud and rain."],
    ["galaxy", "Galaxy", "Two spiral arms of stars and a ringed planet in orbit."],
    ["ocean", "Deep Ocean", "Rolling waves, rising bubbles and fish swimming round you."],
    ["clockwork", "Clockwork", "Golden gears that turn against each other."],
    ["neon", "Neon Beat", "Neon light that changes colour and a ring of bouncing bars."]
  ];
  var DECOR = [
    ["aurora", "Aurora", "Two ribbons of northern light that turn slowly."],
    ["circuit", "Circuit", "A live circuit board with glowing points."],
    ["comet", "Comet", "A comet that never stops circling you."],
    ["atom", "Atom", "Three electrons on their orbits."],
    ["ember", "Ember", "A ring of flickering flames."],
    ["frost", "Frost", "Sharp ice crystals and falling snow."],
    ["blossom", "Blossom", "A green vine that keeps flowering."],
    ["pixel", "Pixel", "Arcade blocks, blinking in turn."]
  ];
  var METAL = {
    gold: ["#fff3bd", "#f2b824", "#9a6a05", "#5a3c00"],
    silver: ["#ffffff", "#c3ccd6", "#6d7885", "#333c47"],
    bronze: ["#ffd9b8", "#cd7f45", "#7d431c", "#4a250c"]
  };
  var PLACE = { gold: "WINNER", silver: "2ND", bronze: "3RD" };
  var uid = 0;

  function info(id) {
    id = String(id || "");
    var m = /^(gold|silver|bronze)-(20\d\d)$/.exec(id), i;
    if (m) return { id: id, kind: "rank", metal: m[1], year: m[2], name: m[2] + (m[1] === "gold" ? " Winner" : m[1] === "silver" ? " Second Place" : " Third Place"),
      how: "Finish a month of " + m[2] + " " + (m[1] === "gold" ? "first" : m[1] === "silver" ? "second" : "third") + " for boss damage." };
    if (id === "crown") return { id: id, kind: "crown", name: "Squad Crown", how: "Be in the squad that does the most boss damage in a month, with 300 or more of your own. Yours for one month." };
    for (i = 0; i < DECOR.length; i++) if (DECOR[i][0] === id) return { id: id, kind: "decor", name: DECOR[i][1], how: DECOR[i][2], usd: PRICE };
    for (i = 0; i < PREMIUM.length; i++) if (PREMIUM[i][0] === id) return { id: id, kind: "premium", name: PREMIUM[i][1], how: PREMIUM[i][2], usd: PREMIUM_PRICE };
    for (i = 0; i < LEVELS.length; i++) if (LEVELS[i][0] === id) return { id: id, kind: "level", name: LEVELS[i][1], level: LEVELS[i][2], how: LEVELS[i][3] };
    return null;
  }

  /* ------------------------------------------------------------------ the drawings (box 120 x 120, picture radius 38) */
  function P(r, deg) { var a = (deg - 90) * Math.PI / 180; return [+(60 + r * Math.cos(a)).toFixed(1), +(60 + r * Math.sin(a)).toFixed(1)]; }
  function circle(r, stroke, w, extra) { return '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '"' + (extra || "") + "/>"; }
  function arc(r, a, b, stroke, w, extra) {
    var p = P(r, a), q = P(r, b);
    return '<path d="M' + p + " A" + r + " " + r + " 0 " + (b - a > 180 ? 1 : 0) + " 1 " + q + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round"' + (extra || "") + "/>";
  }
  function grad(id, stops) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' + stops.map(function (c, i) { return '<stop offset="' + Math.round(100 * i / (stops.length - 1)) + '%" stop-color="' + c + '"/>'; }).join("") + "</linearGradient>"; }
  function star(x, y, r, fill, extra) {
    var d = "", i, a, rr;
    for (i = 0; i < 10; i++) { a = (i * 36 - 90) * Math.PI / 180; rr = i % 2 ? r * .45 : r; d += (i ? " L" : "M") + (x + rr * Math.cos(a)).toFixed(1) + " " + (y + rr * Math.sin(a)).toFixed(1); }
    return '<path d="' + d + ' Z" fill="' + fill + '"' + (extra || "") + "/>";
  }
  function ribbon(text, c) {
    var w = Math.max(46, text.length * 5.6 + 12), x = 60 - w / 2;
    return '<path d="M' + (x - 7) + " 99 L" + (x + 3) + " 99 L" + (x + 3) + " 112 L" + (x - 7) + " 112 L" + (x - 3) + ' 105.5 Z" fill="' + c[3] + '"/>' +
      '<path d="M' + (x + w + 7) + " 99 L" + (x + w - 3) + " 99 L" + (x + w - 3) + " 112 L" + (x + w + 7) + " 112 L" + (x + w + 3) + ' 105.5 Z" fill="' + c[3] + '"/>' +
      '<rect x="' + x + '" y="96" width="' + w + '" height="14" rx="3" fill="' + c[2] + '" stroke="' + c[0] + '" stroke-width="1"/>' +
      '<text x="60" y="105.8" text-anchor="middle" font-size="8.2" font-weight="800" letter-spacing=".4" fill="#fff" font-family="Bricolage Grotesque,Inter,sans-serif">' + text + "</text>";
  }
  function leaves(c) {                                         /* laurel: leaves climbing both sides */
    var out = "", i, a, p, side;
    for (side = -1; side <= 1; side += 2) for (i = 0; i < 7; i++) {
      a = 180 + side * (32 + i * 17); p = P(47, a);
      out += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="3.1" ry="' + (7.4 - i * .45).toFixed(1) + '" fill="' + (i % 2 ? c[1] : c[0]) + '" stroke="' + c[2] + '" stroke-width=".6" transform="rotate(' + (a + 90 + side * 34) + " " + p + ')"/>';
    }
    return out;
  }
  function crownTop(c, gems) {
    return '<path d="M40 24 L36 5 L49 14 L60 1 L71 14 L84 5 L80 24 Q60 18 40 24 Z" fill="' + c[1] + '" stroke="' + c[2] + '" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<circle cx="36" cy="5" r="2.6" fill="' + c[0] + '"/><circle cx="60" cy="2.4" r="3" fill="' + c[0] + '"/><circle cx="84" cy="5" r="2.6" fill="' + c[0] + '"/>' +
      (gems ? '<circle cx="60" cy="15" r="3.2" fill="#e5484d"/><circle cx="49" cy="18" r="2" fill="#3fb6ff"/><circle cx="71" cy="18" r="2" fill="#3fb6ff"/>' : "");
  }
  /* feathered wings at both sides that beat; c = [light, main, edge] */
  function wings(c, n, reach) {
    var out = "", side, i, x, y, len;
    for (side = -1; side <= 1; side += 2) {
      x = 60 + side * 40;
      out += '<g class="' + (side < 0 ? "efFlapL" : "efFlapR") + '" style="transform-origin:' + x + 'px 64px">';
      for (i = n - 1; i >= 0; i--) {
        y = 34 + i * (50 / n); len = reach - i * 2.6;
        out += '<path d="M' + x + " " + (y + 10) + " q" + (side * len * .55) + " " + (-len * .75) + " " + (side * len) + " " + (-len * .7) + " q" + (-side * len * .1) + " " + (len * .7) + " " + (-side * len * .98) + " " + (len * .92) + ' Z" fill="' + (i % 2 ? c[1] : c[0]) + '" stroke="' + c[2] + '" stroke-width=".8"/>';
      }
      out += "</g>";
    }
    return out;
  }
  /* small dots that float upwards and fade */
  function rising(list, fill) { return list.map(function (b, i) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="' + fill + '" class="efRise" style="animation-delay:' + (-i * .43).toFixed(2) + 's"/>'; }).join(""); }
  function gear(x, y, r, teeth, fill, edge, cls) {
    var d = "", i, a, rr, n = teeth * 4;
    for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; rr = i % 4 < 2 ? r : r * .78; d += (i ? " L" : "M") + (x + rr * Math.cos(a)).toFixed(1) + " " + (y + rr * Math.sin(a)).toFixed(1); }
    return '<g class="' + cls + '" style="transform-origin:' + x + "px " + y + 'px"><path d="' + d + ' Z" fill="' + fill + '" stroke="' + edge + '" stroke-width="1"/><circle cx="' + x + '" cy="' + y + '" r="' + (r * .3).toFixed(1) + '" fill="' + edge + '"/></g>';
  }
  function sparkles(list) { return list.map(function (s, i) { return star(s[0], s[1], s[2], "#fff", ' class="efTw" style="animation-delay:' + (i * .45).toFixed(2) + 's"'); }).join(""); }

  function rankArt(o, g) {
    var c = METAL[o.metal], first = o.metal === "gold", label = o.year + " " + PLACE[o.metal], out = "", i, p, side;
    out += "<defs>" + grad(g, [c[0], c[1], c[2], c[1], c[0]]) + "</defs>";
    if (o.year === "2027") {                                   /* 2027: the laurel and crown */
      out += leaves(c) + circle(42, "url(#" + g + ")", 6) + circle(38.8, c[3], 1) + circle(45.3, c[3], 1);
      out += first ? crownTop(c, true) : star(60, 13, 11, c[1], ' stroke="' + c[2] + '" stroke-width="1.4"') + star(42, 19, 4.5, c[0]) + star(78, 19, 4.5, c[0]);
    } else if (o.year === "2028") {                            /* 2028: wings and a rising star */
      for (side = -1; side <= 1; side += 2) for (i = 0; i < 5; i++) {
        var x = 60 + side * 40, y = 40 + i * 11;
        out += '<path d="M' + x + " " + y + " q" + (side * (20 - i * 2)) + " " + (-14 + i) + " " + (side * (19 - i * 2)) + " " + (-22 + i * 2) + " q" + (side * 1) + " " + 18 + " " + (-side * (17 - i * 2)) + ' 30 Z" fill="' + (i % 2 ? c[1] : c[0]) + '" stroke="' + c[2] + '" stroke-width=".8"/>';
      }
      out += circle(42, "url(#" + g + ")", 6) + circle(46, c[0], 1.2, ' stroke-dasharray="2 5" class="efSpin"');
      for (i = -2; i <= 2; i++) { p = P(54, i * 13); out += '<path d="M' + P(45, i * 13) + " L" + p + '" stroke="' + c[1] + '" stroke-width="' + (i ? 2 : 3) + '" stroke-linecap="round"/>'; }
      out += star(60, 15, first ? 12 : 9, c[0], ' stroke="' + c[2] + '" stroke-width="1.2"');
    } else {                                                   /* any other year: a studded medal ring */
      out += circle(43, "url(#" + g + ")", 7) + circle(39, c[3], 1) + circle(47, c[3], 1);
      for (i = 0; i < 12; i++) { p = P(43, i * 30 + 15); out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.6" fill="' + c[0] + '"/>'; }
      out += first ? crownTop(c, false) : star(60, 14, 9, c[1], ' stroke="' + c[2] + '" stroke-width="1.2"');
    }
    return out + ribbon(label, c) + sparkles(first ? [[22, 26, 4], [99, 38, 3], [16, 74, 3]] : [[24, 28, 3], [98, 70, 2.6]]);
  }

  var DRAW = {
    scholar: function (g) {
      var c = ["#eaf4ff", "#4d8dff", "#1d3f91", "#0f2257"], out = "<defs>" + grad(g, ["#ffffff", "#9cc2ff", "#2f62c9", "#cfe0ff", "#2f62c9"]) + "</defs>", i, p;
      out += circle(43, "url(#" + g + ")", 7) + circle(39, c[3], 1) + circle(47.5, c[1], 1.2) + circle(51, c[0], 1, ' stroke-dasharray="1 7" class="efBack"');
      out += '<g class="efSpin">';
      for (i = 0; i < 3; i++) {
        p = P(53, i * 120 + 30);
        out += '<g transform="translate(' + p + ") rotate(" + (i * 120 + 30) + ')"><path d="M0 -4 Q-4 -7 -9 -5 L-9 5 Q-4 3 0 6 Q4 3 9 5 L9 -5 Q4 -7 0 -4 Z" fill="#fff" stroke="' + c[2] + '" stroke-width="1"/><path d="M0 -4 V6 M-7 -2 h4 M-7 1 h4 M3 -2 h4 M3 1 h4" stroke="' + c[1] + '" stroke-width=".8" fill="none"/></g>';
      }
      return out + "</g>" + star(60, 14, 8, c[0], ' stroke="' + c[2] + '" stroke-width="1.2"') + ribbon("LV 25", c) + sparkles([[18, 34, 3], [102, 80, 3]]);
    },
    sage: function (g) {
      var c = ["#e5ffd9", "#37c978", "#12714a", "#07402a"], out = "<defs>" + grad(g, ["#f0ffd8", "#5be39a", "#13865a", "#c9ffcf", "#13865a"]) + "</defs>", i, a;
      out += circle(50, "#37c978", 10, ' opacity=".18" class="efPulse"') + '<g class="efBack">' + circle(53, c[1], 1, ' opacity=".7"');
      for (i = 0; i < 12; i++) {
        a = i * 30;
        out += '<path transform="rotate(' + a + ' 60 60)" d="' + ["M57 2 L60 10 L63 2 M58 6 h4", "M60 2 v9 M57 4 l6 5", "M57 3 h6 l-6 7 h6", "M60 2 l3 4 -3 5 -3 -5 Z"][i % 4] + '" fill="none" stroke="' + c[0] + '" stroke-width="1.3"/>';
      }
      out += "</g>" + leaves(c) + circle(42, "url(#" + g + ")", 6) + circle(38.8, c[3], 1) + star(60, 16, 9, "#fff3bd", ' stroke="#9a6a05" stroke-width="1.2"');
      return out + ribbon("LV 50", c) + sparkles([[20, 24, 3.2], [101, 32, 2.8], [15, 88, 2.4]]);
    },
    legend: function (g) {
      var c = ["#ffe3c2", "#e8364f", "#8f0f2a", "#520616"], out = "<defs>" + grad(g, ["#fff0b0", "#ff5a63", "#a50f30", "#ffd36b", "#a50f30"]) + "</defs>";
      out += wings(["#ff9a6b", "#e8364f", "#7d0c23"], 6, 30) + circle(49, "#ff5a63", 8, ' opacity=".2" class="efPulse"');
      out += circle(43, "url(#" + g + ")", 7) + circle(39, c[3], 1) + circle(47.5, "#ffd36b", 1.6, ' stroke-dasharray="12 6 2 6" class="efSpin"') + crownTop(["#fff3bd", "#f2b824", "#9a6a05"], true);
      return out + rising([[30, 96, 2], [44, 108, 1.5], [78, 106, 1.8], [92, 94, 1.4], [20, 76, 1.3], [101, 72, 1.6]], "#ffcf6b") + ribbon("LV 75", c) + sparkles([[16, 20, 3.4], [104, 22, 3.4]]);
    },
    immortal: function (g) {
      var c = ["#ffffff", "#c58bff", "#5a2fc2", "#2c1168"], out = "<defs>" + grad(g, ["#ff5d8f", "#ffb13b", "#ffe14a", "#52e07a", "#3fc8ff", "#8b6bff", "#ff5d8f"]) + "</defs>", i, a, p;
      out += '<g class="efHue"><g class="efBack">';
      for (i = 0; i < 16; i++) { a = i * 22.5; out += '<path d="M' + P(44, a - 6) + " L" + P(i % 2 ? 57 : 65, a) + " L" + P(44, a + 6) + ' Z" fill="url(#' + g + ')" opacity=".75"/>'; }
      out += "</g>" + circle(43, "url(#" + g + ")", 8) + "</g>" + circle(38.6, "#fff", 1.2) + circle(48, "#fff", 1, ' stroke-dasharray="3 5" class="efSpin"');
      out += '<g class="efFast">';
      for (i = 0; i < 3; i++) { p = P(55, i * 120); out += star(p[0], p[1], 5.5, "#fff", ' stroke="#ffd34d" stroke-width="1"'); }
      out += "</g>" + crownTop(["#ffffff", "#ffd34d", "#b07a00"], true);
      return out + ribbon("LV 100", c) + sparkles([[13, 30, 4], [107, 36, 3.6], [18, 96, 3], [101, 98, 3.4], [60, -6, 3]]);
    },
    phoenix: function (g) {
      var out = "<defs>" + grad(g, ["#fff3a8", "#ffa02e", "#e0341a", "#ffd34d", "#e0341a"]) + "</defs>";
      out += wings(["#ffd34d", "#ff7a1f", "#b3240c"], 7, 34) + circle(48, "#ff8a1f", 9, ' opacity=".22" class="efPulse"') + circle(42, "url(#" + g + ")", 6.5) + circle(39, "#8a1a05", 1);
      out += '<path class="efFlick" d="M60 19 C50 16 52 5 47 0 C56 2 58 7 60 10 C60 4 64 -2 62 -7 C70 0 72 8 68 12 C72 10 74 6 76 3 C76 12 70 18 60 19 Z" fill="url(#' + g + ')"/><circle cx="60" cy="17" r="4.5" fill="#ffd34d" stroke="#b3240c" stroke-width="1"/><path d="M58.6 16.2 h1.2 M60.4 19 l1.6 3 -3.2 0 Z" stroke="#7a1606" stroke-width="1" fill="#ff8a1f"/>';
      return out + rising([[32, 100, 2.2], [48, 110, 1.6], [62, 113, 2], [76, 108, 1.4], [90, 98, 2], [18, 80, 1.4], [104, 76, 1.5]], "#ffb13b");
    },
    storm: function (g) {
      var out = "<defs>" + grad(g, ["#dbe7ff", "#6f86b8", "#232f55", "#8fa6d8"]) + "</defs>", i, a, p, x;
      out += circle(43, "url(#" + g + ")", 7) + circle(47, "#7fe3ff", 1.6, ' stroke-dasharray="4 9 1 9" class="efFlow"');
      for (i = 0; i < 7; i++) { x = 33 + i * 9; out += '<path d="M' + x + " " + (102 + (i % 3) * 3) + ' l-3 8" stroke="#7fd4ff" stroke-width="1.6" stroke-linecap="round" class="efRain" style="animation-delay:' + (-i * .21).toFixed(2) + 's"/>'; }
      [[-62, 9], [-38, 12], [-12, 10], [14, 13], [40, 10], [64, 8]].forEach(function (b, n) { p = P(46, b[0]); out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + b[1] + '" fill="' + (n % 2 ? "#55648c" : "#414e75") + '" class="efDrift" style="animation-delay:' + (-n * .7) + 's"/>'; });
      [[0, 1], [112, .85], [248, .85], [180, .7]].forEach(function (b, n) {
        out += '<g transform="rotate(' + b[0] + ' 60 60)"><path class="efZap" style="animation-delay:' + (-n * .55).toFixed(2) + 's" d="M62 ' + (22 - 26 * b[1]) + " L53 " + (22 - 8 * b[1]) + " L60 " + (22 - 9 * b[1]) + " L55 " + (22 + 4 * b[1]) + " L70 " + (22 - 15 * b[1]) + " L62 " + (22 - 14 * b[1]) + ' L69 ' + (22 - 26 * b[1]) + ' Z" fill="#fff27a" stroke="#ffb400" stroke-width="1"/></g>';
      });
      return out;
    },
    galaxy: function (g) {
      var out = "<defs>" + grad(g, ["#2a1460", "#7a3bd8", "#ff7ac8", "#2a1460"]) + "</defs>", i, k, a, p;
      out += circle(50, "#8b4fe8", 12, ' opacity=".2" class="efPulse"') + circle(42, "url(#" + g + ")", 7) + '<g class="efSpin">';
      for (k = 0; k < 2; k++) for (i = 0; i < 16; i++) { p = P(43 + i * 1.15, k * 180 + i * 11); out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (3 - i * .15).toFixed(1) + '" fill="' + (i % 3 === 0 ? "#fff" : k ? "#ff9ad5" : "#9fd0ff") + '" opacity="' + (1 - i * .045).toFixed(2) + '"/>'; }
      out += '</g><g class="efOrbit">';
      p = P(54, 60);
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6.5" fill="#ffb35c"/><ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="11" ry="3.2" fill="none" stroke="#ffe3a8" stroke-width="1.8" transform="rotate(-22 ' + p + ')"/></g>';
      return out + sparkles([[14, 24, 3.4], [106, 30, 2.6], [20, 100, 2.8], [102, 96, 3.6], [60, -2, 2.6], [8, 62, 2]]);
    },
    ocean: function (g) {
      var out = "<defs>" + grad(g, ["#bff4ff", "#1fb5d6", "#0a5c93", "#5fe0d0"]) + "</defs>", i, a, d, p;
      out += circle(42, "url(#" + g + ")", 7);
      for (i = 0, d = ""; i <= 72; i++) { p = P(48 + 3.4 * Math.sin(i * Math.PI / 4), i * 5); d += (i ? " L" : "M") + p; }
      out += '<path class="efSpin" d="' + d + ' Z" fill="none" stroke="#5fd8f0" stroke-width="2.6"/>';
      for (i = 0, d = ""; i <= 72; i++) { p = P(52 + 2.6 * Math.cos(i * Math.PI / 4), i * 5); d += (i ? " L" : "M") + p; }
      out += '<path class="efBack" d="' + d + ' Z" fill="none" stroke="#2a8fc4" stroke-width="1.6" opacity=".8"/>';
      [["efSwim", 0, "#ffb13b"], ["efSwim", 180, "#ff6f91"]].forEach(function (f) {
        out += '<g transform="rotate(' + f[1] + ' 60 60)"><g class="' + f[0] + '"><g transform="translate(60 10)"><path d="M8 0 C3 -6 -4 -5 -6 0 C-4 5 3 6 8 0 Z M-5 0 L-12 -5 L-11 5 Z" fill="' + f[2] + '" stroke="#fff" stroke-width=".7"/><circle cx="4" cy="-1" r="1.1" fill="#10202c"/></g></g></g>';
      });
      return out + rising([[22, 92, 3], [14, 72, 2], [30, 106, 2.2], [96, 96, 2.6], [106, 74, 1.8], [86, 108, 1.6]], "#d9fbff");
    },
    clockwork: function (g) {
      var out = "<defs>" + grad(g, ["#fff1b8", "#d9a23a", "#7a4f0e", "#ffd977", "#7a4f0e"]) + "</defs>", i, p;
      out += circle(43, "url(#" + g + ")", 8) + circle(38.6, "#4a2f06", 1.2) + circle(47.6, "#4a2f06", 1);
      for (i = 0; i < 24; i++) out += '<path d="M' + P(40, i * 15) + " L" + P(i % 6 ? 43 : 45.5, i * 15) + '" stroke="#4a2f06" stroke-width="' + (i % 6 ? .8 : 1.6) + '"/>';
      out += gear(20, 24, 17, 9, "url(#" + g + ")", "#5c3c08", "efGear") + gear(40, 9, 9, 7, "#e8b955", "#5c3c08", "efGearB") +
        gear(101, 92, 19, 10, "url(#" + g + ")", "#5c3c08", "efGear") + gear(104, 66, 8, 6, "#c98a2b", "#4a2f06", "efGearB") + gear(20, 94, 11, 8, "#e8b955", "#5c3c08", "efGearB");
      return out + '<g class="efFast"><path d="M60 60 L60 12" stroke="#fff6d0" stroke-width="0"/><circle cx="60" cy="13" r="3.4" fill="#fff6d0"/></g>' + sparkles([[98, 20, 3], [62, 112, 2.4]]);
    },
    neon: function () {
      var out = '<g class="efHue">', i, a, h;
      for (i = 0; i < 36; i++) {
        h = 6 + ((i * 7) % 6) * 1.4;
        out += '<path d="M' + P(47, i * 10) + " L" + P(47 + h, i * 10) + '" stroke="' + (i % 2 ? "#ff3df2" : "#27e8ff") + '" stroke-width="3.2" stroke-linecap="round" class="efBeat" style="animation-delay:' + (-((i * 5) % 9) * .11).toFixed(2) + 's"/>';
      }
      out += circle(42, "#27e8ff", 9, ' opacity=".22"') + circle(42, "#27e8ff", 3) + circle(42, "#fff", 1, ' opacity=".9"') + circle(39, "#ff3df2", 1.6, ' stroke-dasharray="20 8" class="efSpin"');
      return out + "</g>";
    },
    crown: function (g) {
      var c = ["#f6e6ff", "#b46cff", "#6a2bb0", "#3d1470"];
      return "<defs>" + grad(g, [c[0], c[1], c[2], c[1]]) + "</defs>" + circle(42, "url(#" + g + ")", 6) + circle(46.5, c[1], 1, ' stroke-dasharray="3 6" class="efSpin"') +
        crownTop(["#fff3bd", "#f2b824", "#9a6a05"], true) + ribbon("SQUAD", c) + sparkles([[20, 40, 3], [101, 58, 3]]);
    },
    aurora: function (g) {
      return "<defs>" + grad(g, ["#3effc0", "#3fb6ff", "#b46cff"]) + grad(g + "b", ["#ff6fb5", "#b46cff", "#3fb6ff"]) + "</defs>" + circle(43, "url(#" + g + ")", 9, ' opacity=".22"') +
        '<g class="efSpin">' + arc(42, 0, 150, "url(#" + g + ")", 5) + arc(42, 185, 325, "url(#" + g + "b)", 5) + "</g>" +
        '<g class="efBack">' + arc(48, 40, 140, "url(#" + g + "b)", 2.5) + arc(48, 225, 300, "url(#" + g + ")", 2.5) + "</g>" + sparkles([[98, 24, 3], [20, 92, 2.6]]);
    },
    circuit: function () {
      var out = circle(42, "#0d7d6c", 6) + circle(42, "#37f0cf", 1.4, ' stroke-dasharray="10 5 2 5" class="efSpin"'), i, a, p, q, r;
      for (i = 0; i < 8; i++) {
        a = i * 45 + 8; p = P(45, a); q = P(52, a); r = P(56, a + (i % 2 ? 11 : -11));
        out += '<path d="M' + p + " L" + q + " L" + r + '" fill="none" stroke="#19b89c" stroke-width="1.8"/><circle cx="' + r[0] + '" cy="' + r[1] + '" r="2.8" fill="#a8fff0" class="efTw" style="animation-delay:' + (i * .22).toFixed(2) + 's"/>';
      }
      return out;
    },
    comet: function (g) {
      var head = P(46, 90), out = "<defs>" + grad(g, ["#1b3a8f", "#3fb6ff", "#ffffff"]) + "</defs>" + circle(42, "#22306b", 5) + circle(42, "#6f86ff", 1.2);
      out += '<g class="efFast">' + arc(46, -70, 0, "url(#" + g + ")", 2, ' opacity=".45"') + arc(46, -10, 90, "url(#" + g + ")", 5) + '<circle cx="' + head[0] + '" cy="' + head[1] + '" r="6" fill="#fff"/><circle cx="' + head[0] + '" cy="' + head[1] + '" r="9.5" fill="#7fd4ff" opacity=".35"/></g>';
      return out + sparkles([[18, 26, 3], [101, 92, 3.4], [24, 98, 2], [96, 20, 2.2]]);
    },
    atom: function () {
      var out = circle(41, "#2f4858", 4), cols = ["#ffcf4a", "#3fb6ff", "#ff6fb5"], i;
      for (i = 0; i < 3; i++) out += '<g transform="rotate(' + (i * 60 + 15) + ' 60 60)"><path d="M4 60 a56 17 0 1 0 112 0 a56 17 0 1 0 -112 0" fill="none" stroke="' + cols[i] + '" stroke-width="1.6" opacity=".75"/>' +
        '<circle r="4" fill="' + cols[i] + '"><animateMotion dur="' + (2.6 + i * .5) + 's" repeatCount="indefinite" path="M4 60 a56 17 0 1 0 112 0 a56 17 0 1 0 -112 0"/></circle></g>';
      return out;
    },
    ember: function (g) {
      var out = "<defs>" + '<linearGradient id="' + g + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c8230c"/><stop offset=".55" stop-color="#ff8a1f"/><stop offset="1" stop-color="#ffe27a"/></linearGradient></defs>', i, a, len;
      for (i = 0; i < 18; i++) {
        a = i * 20; len = 9 + ((i * 7) % 5) * 2.2;
        out += '<path d="M' + P(41, a - 9) + " Q" + P(43 + len * .7, a - 6) + " " + P(43 + len, a + 6) + " Q" + P(44 + len * .35, a + 6) + " " + P(41, a + 10) + ' Z" fill="url(#' + g + ')" class="efFlick" style="animation-delay:' + (-(i % 6) * .17).toFixed(2) + 's"/>';
      }
      return out + circle(41.5, "#ffb13b", 4) + circle(39.5, "#7a1606", 1.2);
    },
    frost: function (g) {
      var out = "<defs>" + grad(g, ["#ffffff", "#8fe0ff", "#3a86d6", "#d8f6ff"]) + "</defs>", i, a, len;
      for (i = 0; i < 14; i++) {
        a = i * 360 / 14; len = i % 2 ? 9 : 16;
        out += '<path d="M' + P(42, a - 8) + " L" + P(43 + len, a) + " L" + P(42, a + 8) + ' Z" fill="url(#' + g + ')" stroke="#e8fbff" stroke-width=".6"/>';
      }
      out += circle(42, "url(#" + g + ")", 6) + circle(39, "#2b5f94", 1);
      return out + sparkles([[16, 30, 3.4], [103, 34, 2.6], [20, 94, 2.4], [100, 90, 3.2]]);
    },
    blossom: function () {
      var out = circle(43, "#2f8f4e", 3.5) + circle(45, "#58c577", 1.2, ' stroke-dasharray="14 9"'), i, k, a, p, q;
      for (i = 0; i < 10; i++) { a = i * 36 + 18; p = P(47, a); out += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="2.6" ry="6" fill="#3fae60" transform="rotate(' + (a + 60) + " " + p + ')"/>'; }
      [[318, 1.15], [350, .8], [130, 1.25], [162, .85], [236, .9], [52, .75]].forEach(function (f, n) {
        p = P(45, f[0]); out += '<g class="efSway" style="transform-origin:' + p[0] + "px " + p[1] + "px;animation-delay:" + (-n * .5) + 's">';
        for (k = 0; k < 5; k++) { q = k * 72; out += '<ellipse cx="' + p[0] + '" cy="' + (p[1] - 4.6 * f[1]) + '" rx="' + (3.3 * f[1]).toFixed(1) + '" ry="' + (5 * f[1]).toFixed(1) + '" fill="' + (n % 2 ? "#ffd3e6" : "#ff8fc0") + '" transform="rotate(' + q + " " + p + ')"/>'; }
        out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (2.4 * f[1]).toFixed(1) + '" fill="#ffd34d"/></g>';
      });
      return out;
    },
    pixel: function () {
      var cols = ["#ff5d5d", "#ffb13b", "#ffe14a", "#52e07a", "#3fc8ff", "#7b7bff", "#d86bff"], out = "", i, p;
      for (i = 0; i < 28; i++) { p = P(44, i * 360 / 28); out += '<rect x="' + (p[0] - 3.8).toFixed(1) + '" y="' + (p[1] - 3.8).toFixed(1) + '" width="7.6" height="7.6" fill="' + cols[i % 7] + '" class="efBlink" style="animation-delay:' + (-(i % 7) * .2).toFixed(1) + 's"/>'; }
      for (i = 0; i < 4; i++) { p = P(55, i * 90 + 45); out += '<path d="M' + (p[0] - 5) + " " + p[1] + "h10M" + p[0] + " " + (p[1] - 5) + 'v10" stroke="#fff" stroke-width="2.6" class="efTw" style="animation-delay:' + (i * .4) + 's"/>'; }
      return out;
    }
  };

  /* the drawing of one frame as an <svg>; "" when there is no such frame */
  function art(id) {
    var o = info(id); if (!o) return "";
    var g = "efg" + (++uid);
    return '<svg class="efS" data-frame="' + esc(o.id) + '" viewBox="0 0 120 120" aria-hidden="true" focusable="false">' + (o.kind === "rank" ? rankArt(o, g) : DRAW[o.id](g)) + "</svg>";
  }
  /* a round picture with the first letter, wearing a frame, for the Frames page */
  function draw(id, letter, size) {
    var pic = window.EVPics ? window.EVPics.svg(myPic()) : "";
    return '<span class="efHost efBig" style="width:' + size + "px;height:" + size + 'px">' + '<span class="efPic" style="font-size:' + Math.round(size * .42) + 'px">' + esc(letter) + "</span>" + pic + art(id) + "</span>";
  }

  function css() {
    if (document.getElementById("efCss")) return;
    var s = document.createElement("style"); s.id = "efCss";
    s.textContent =
      ".evPic{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;pointer-events:none}.hasPic{position:relative!important}" +
      ".efHost{position:relative!important;overflow:visible!important}.pfAv.efHost{margin:10px 14px 14px 10px}.dAv.efHost{margin:12px 14px 12px 10px}#signBtn .efS{left:-16%;top:-16%;width:132%;height:132%}.efS{position:absolute;left:-28%;top:-28%;width:156%;height:156%;pointer-events:none;overflow:visible;z-index:1}" +
      ".efSpin,.efBack,.efFast{transform-origin:60px 60px;animation:efSpin 9s linear infinite}.efBack{animation-duration:14s;animation-direction:reverse}.efFast{animation-duration:3.6s}" +
      ".efOrbit{transform-origin:60px 60px;animation:efSpin 6s linear infinite}.efGear,.efGearB{animation:efSpin 6s linear infinite}.efGearB{animation-duration:4s;animation-direction:reverse}" +
      ".efFlapL,.efFlapR{animation:efFlapL 1.6s ease-in-out infinite}.efFlapR{animation-name:efFlapR}.efPulse{transform-origin:60px 60px;animation:efPulse 2.4s ease-in-out infinite}" +
      ".efRise{animation:efRise 2.6s linear infinite}.efRain{animation:efRain .9s linear infinite}.efZap{opacity:.55;animation:efZap 2.2s linear infinite}.efFlow{animation:efFlow 1.4s linear infinite}" +
      ".efDrift{animation:efDrift 4s ease-in-out infinite}.efSwim{transform-origin:60px 60px;animation:efSpin 7s linear infinite}.efHue{animation:efHue 7s linear infinite}.efBeat{animation:efBeat .9s ease-in-out infinite}" +
      "@keyframes efFlapL{50%{transform:rotate(13deg)}}@keyframes efFlapR{50%{transform:rotate(-13deg)}}@keyframes efPulse{50%{transform:scale(1.07);opacity:.06}}" +
      "@keyframes efRise{0%{transform:translateY(8px);opacity:0}25%{opacity:1}100%{transform:translateY(-34px);opacity:0}}@keyframes efRain{0%{transform:translateY(-6px);opacity:0}40%{opacity:1}100%{transform:translate(-4px,10px);opacity:0}}" +
      "@keyframes efZap{0%,100%{opacity:.4}4%{opacity:1}9%{opacity:.2}13%{opacity:1}24%{opacity:.4}}@keyframes efFlow{to{stroke-dashoffset:-46}}@keyframes efDrift{50%{transform:translateX(4px)}}@keyframes efHue{to{filter:hue-rotate(360deg)}}@keyframes efBeat{50%{opacity:.35}}" +
      ".efBar{width:100%;max-width:130px;height:6px;border-radius:9px;background:var(--rim2);overflow:hidden}.efBar i{display:block;height:100%;background:var(--gold)}" +
      ".efTw{animation:efTw 1.8s ease-in-out infinite}.efFlick{transform-origin:60px 60px;animation:efFlick 1.1s ease-in-out infinite}.efSway{animation:efSway 3.2s ease-in-out infinite}.efBlink{animation:efBlink 1.4s steps(2) infinite}" +
      "@keyframes efSpin{to{transform:rotate(360deg)}}@keyframes efTw{50%{opacity:.25}}@keyframes efFlick{50%{transform:scale(1.045) rotate(2deg);opacity:.86}}@keyframes efSway{50%{transform:rotate(14deg)}}@keyframes efBlink{50%{opacity:.45}}" +
      "@media (prefers-reduced-motion:reduce){.efS *{animation:none!important}}" +
      ".efPic{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:var(--goldsoft);border:1px solid var(--goldline);color:var(--gold);font-family:var(--display);font-weight:800}" +
      ".efBig{display:inline-block;flex:none}" +
      ".efAv{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;background:var(--goldsoft);color:var(--gold);font-size:.76rem;font-weight:800;margin-right:12px;vertical-align:middle}" +
      ".efGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;margin-top:14px}" +
      ".efCard{display:grid;gap:8px;justify-items:center;align-content:start;text-align:center;padding:30px 12px 14px;border:1px solid var(--rim2);border-radius:18px;background:var(--deck)}" +
      ".efPick{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}.efOpt{display:grid;justify-items:center;gap:16px;width:88px;padding:18px 4px 8px;border:1px solid var(--rim2);border-radius:14px;background:var(--deck);color:inherit;font:inherit;font-size:.72rem;line-height:1.3;cursor:pointer}" +
      ".efOpt.on{border-color:var(--gold);color:var(--gold)}.efOpt .efPic{font-size:19px}.efNote{margin:8px 0 0;font-size:.82rem;color:#a9b0b8}" +
      ".efCard.on{border-color:var(--gold)}.efCard b{font-family:var(--display);margin-top:16px}.efCard p{margin:0;color:#a9b0b8;font-size:.8rem;line-height:1.4}.efCard .btn{min-height:40px}";
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------ the server ------------------------------------------------------------------ */
  var mine = null, mineAt = 0, seen = {}, asking = {}, state = "", timer = 0;
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function who() { return String((ST.profile && (ST.profile.email || ST.profile.name)) || ""); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      if (missing) state = "setup";
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function worn() { var w = ST.myFrame; return w && w.u === who() && info(w.f) ? w.f : ""; }
  function keep(r) {
    mine = { owned: (r && Array.isArray(r.owned) ? r.owned : []).filter(function (x) { return x && info(x.frame); }), worn: (r && r.worn) || "" };
    mineAt = Date.now(); state = "ok";
    if (worn() !== mine.worn) { ST.myFrame = { u: who(), f: mine.worn }; EV.save(); repaint(); }
    return mine;
  }
  function load(force) {
    if (!signedIn() || state === "setup") return Promise.resolve(null);
    if (!force && mine && mine.u === who() && Date.now() - mineAt < 60000) return Promise.resolve(mine);
    var u = who();
    return rpc("eduverse_frames_mine").then(function (r) { if (u !== who()) return null; keep(r).u = u; return mine; });
  }
  function wear(id) { return rpc("eduverse_frame_wear", { p_frame: id || "" }).then(function (r) { seen = {}; keep(r).u = who(); repaint(); return mine; }); }

  /* my own account: the saved name, picture, and when the name may next be changed (profile.sql) */
  function myPic() { var w = ST.myPic; return w && w.u === who() ? w.p : ""; }
  var meAt = 0, meData = null, meU = "";
  function setMe(r) {
    meData = r || null; meU = who(); meAt = Date.now();
    if (r && myPic() !== (r.pic || "")) { ST.myPic = { u: who(), p: r.pic || "" }; EV.save(); seen = {}; repaint(); }
    if (r && r.name && ST.profile && ST.profile.name !== r.name) {          /* changed on another device */
      var p = myPic(); ST.profile.name = r.name; ST.myPic = { u: who(), p: p }; EV.save(); if (EV.paintProfile) EV.paintProfile();
      try { var a = JSON.parse(localStorage.getItem("ev_auth_user") || "{}"); a.full_name = r.name; localStorage.setItem("ev_auth_user", JSON.stringify(a)); } catch (e) { }
    }
    return meData;
  }
  function me(force) {
    if (!signedIn()) return Promise.resolve(null);
    if (!force && meData && meU === who() && Date.now() - meAt < 60000) return Promise.resolve(meData);
    var u = who();
    return LV.rpc("eduverse_me", {}).then(function (r) { return u === who() ? setMe(r) : null; });
  }
  function putPic(el, id) {
    var old = el.querySelector(":scope > .evPic");
    if (old && old.getAttribute("data-pic") === id) return;
    if (old) el.removeChild(old);
    var svg = id && window.EVPics ? window.EVPics.svg(id) : "";
    if (!svg) { el.classList.remove("hasPic"); return; }
    el.classList.add("hasPic");
    var frame = el.querySelector(":scope > .efS");
    if (frame) frame.insertAdjacentHTML("beforebegin", svg); else el.insertAdjacentHTML("beforeend", svg);
  }

  /* put a frame on an element that shows a student's picture */
  function put(el, id) {
    var old = el.querySelector(":scope > .efS");
    if (old && old.getAttribute("data-frame") === id) return;
    if (old) el.removeChild(old);
    if (!id || !info(id)) { el.classList.remove("efHost"); return; }
    el.classList.add("efHost"); el.insertAdjacentHTML("beforeend", art(id));
  }
  /* every marked element on the page; unknown students are asked for together */
  function paint() {
    timer = 0;
    var els = document.querySelectorAll("[data-fh],[data-fu],[data-fm]"), hs = [], ids = [], now = Date.now();
    [].forEach.call(els, function (el) {
      if (el.hasAttribute("data-fm")) { put(el, signedIn() ? worn() : ""); putPic(el, signedIn() ? myPic() : ""); return; }
      var h = el.getAttribute("data-fh"), k = h ? "h:" + h : "u:" + el.getAttribute("data-fu"), c = seen[k];
      if (c && now - c.at < 120000) { put(el, c.f); putPic(el, c.p); return; }
      if (asking[k] || !signedIn() || (h ? hs : ids).length >= 120) return;
      asking[k] = 1; (h ? hs : ids).push(h || el.getAttribute("data-fu"));
    });
    if (!hs.length && !ids.length) return;
    var keys = hs.map(function (h) { return "h:" + h; }).concat(ids.map(function (i) { return "u:" + i; }));
    var none = function () { return {}; }, body = { p_handles: hs, p_ids: ids };
    Promise.all([rpc("eduverse_frames_of", body).catch(none), LV.rpc("eduverse_pics_of", body).catch(none)]).then(function (r) {
      var t = Date.now(); keys.forEach(function (k) { delete asking[k]; seen[k] = { f: (r[0] && r[0][k]) || "", p: (r[1] && r[1][k]) || "", at: t }; }); paint();
    });
  }
  function repaint() { if (!timer) timer = setTimeout(paint, 60); }

  /* ------------------------------------------------------------------ the Frames page (#frames) ------------------------------------------------------------------ */
  function card(o, owned, wornNow) {
    var letter = String((ST.profile && ST.profile.name) || "S").charAt(0).toUpperCase(), foot = "";
    if (owned) foot = '<button type="button" class="btn sm' + (wornNow ? "" : " gold") + '" data-ef="' + (wornNow ? "off" : "wear") + '" data-id="' + esc(o.id) + '">' + (wornNow ? "Wearing \u2713 \u00b7 Take off" : "Wear it") + "</button>" +
      (owned.until ? "<p>Until " + esc(new Date(owned.until).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })) + "</p>" : "");
    else if (o.kind === "level") {
      var xp = EV.shownXP ? EV.shownXP() : 0, need = 60 * Math.pow(o.level - 1, 2);
      foot = xp >= need ? '<span class="pill teal">Level reached</span><p>It moves to \u201cYours\u201d once your XP is saved to your account.</p>'
        : '<span class="pill">Unlocks at level ' + o.level + '</span><div class="efBar" aria-hidden="true"><i style="width:' + Math.floor(100 * xp / need) + '%"></i></div><p>' + xp.toLocaleString("en-US") + " of " + need.toLocaleString("en-US") + " XP</p>";
    }
    else if (o.usd) { var inb = EV.cartHas("frame:" + o.id); foot = '<button type="button" class="btn sm' + (inb ? "" : " gold") + '" data-ef="cart" data-id="' + esc(o.id) + '" aria-pressed="' + inb + '">' + (inb ? "\u2713 In basket \u00b7 Remove" : EV.money(o.usd) + " \u00b7 Add to basket") + "</button>"; }
    else foot = '<span class="pill">Not won yet</span>';
    return '<div class="efCard' + (wornNow ? " on" : "") + '">' + draw(o.id, letter, 84) + "<b>" + esc(o.name) + "</b><p>" + esc(o.how) + "</p>" + foot + "</div>";
  }
  function pageHTML(note) {
    var m = mine && mine.u === who() ? mine : null, have = {}, year = String(Math.max(new Date().getUTCFullYear(), 2027));
    (m ? m.owned : []).forEach(function (x) { have[x.frame] = x; });
    var h = '<div class="in page"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> \u00b7 profile</span><h1>Profile frames</h1><p class="sub">A frame goes round your picture. Other students see it on your profile and in the rankings. Win the rare ones, or pick a decoration.</p></div>';
    if (note) h += '<div class="stNote" role="status">' + esc(note) + "</div>";
    if (state === "setup") h += '<div class="stNote">Frames are almost ready. You can look at the designs now; wearing them starts soon.</div>';
    if (m && m.owned.length) h += '<h2 class="h2" style="margin-top:26px;font-size:1.4rem">Yours</h2><div class="efGrid">' + m.owned.map(function (x) { return card(info(x.frame), x, m.worn === x.frame); }).join("") + "</div>";
    var win = ["gold-" + year, "silver-" + year, "bronze-" + year, "crown"].filter(function (id) { return !have[id]; });
    if (win.length) h += '<h2 class="h2" style="margin-top:30px;font-size:1.4rem">Win these</h2><p class="sub">Every year has its own design. Once won, a year\u2019s frame is yours for ever. <a href="#boss">Open the monthly boss</a></p><div class="efGrid">' + win.map(function (id) { return card(info(id)); }).join("") + "</div>";
    var rest = function (list) { return list.filter(function (d) { return !have[d[0]]; }); }, grid = function (list) { return '<div class="efGrid">' + list.map(function (d) { return card(info(d[0])); }).join("") + "</div>"; };
    var lv = rest(LEVELS), pre = rest(PREMIUM), dec = rest(DECOR), shop = "Nothing is on sale yet: EduVerse takes no payments. Your basket is saved for when checkout opens.";
    if (lv.length) h += '<h2 class="h2" style="margin-top:30px;font-size:1.4rem">Level rewards</h2><p class="sub">Free, and yours for ever. Earn XP to level up: you are level ' + (EV.level ? EV.level(EV.shownXP()) : 1) + ".</p>" + grid(lv);
    if (pre.length) h += '<h2 class="h2" style="margin-top:30px;font-size:1.4rem">Premium animated \u00b7 ' + EV.money(PREMIUM_PRICE) + ' each</h2><p class="sub">' + shop + "</p>" + grid(pre);
    if (dec.length) h += '<h2 class="h2" style="margin-top:30px;font-size:1.4rem">Decorations \u00b7 ' + EV.money(PRICE) + ' each</h2><p class="sub">' + shop + "</p>" + grid(dec);
    return h + "</div>";
  }
  function view(el, note) {
    css(); el.innerHTML = pageHTML(note);
    el.firstChild.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ef]"); if (!b) return;
      var a = b.getAttribute("data-ef"), id = b.getAttribute("data-id"), y = window.scrollY;
      if (a === "cart") {
        var o = info(id); EV.cartToggle({ id: "frame:" + o.id, t: o.name + " frame", d: o.how, usd: o.usd, kind: "Frame" });
        view(el); window.scrollTo(0, y); return;
      }
      b.disabled = true;
      wear(a === "wear" ? id : "").then(function () { if (el.isConnected && EV.route.name === "frames") { view(el); window.scrollTo(0, y); } },
        function (er) { b.disabled = false; EV.toast(er.setup ? "Frames are almost ready. Please try again soon." : er.message); });
    });
    var had = JSON.stringify(mine);
    load(false).then(function () { if (el.isConnected && EV.route.name === "frames" && JSON.stringify(mine) !== had) view(el); },
      function (er) { if (el.isConnected && EV.route.name === "frames" && er.setup) view(el); });
  }

  /* ------------------------------------------------------------------ choose a frame: Profile and settings, my profile window, the Store ------------------------------------------------------------------ */
  function pickHTML() {
    var m = mine && mine.u === who() ? mine : null, letter = String((ST.profile && ST.profile.name) || "S").charAt(0).toUpperCase();
    if (!m) return '<p class="efNote">' + (state === "setup" ? "Frames are almost ready." : "Loading your frames\u2026") + "</p>";
    var opt = function (id, label, pic) { var on = m.worn === id || (!id && !m.worn); return '<button type="button" class="efOpt' + (on ? " on" : "") + '" data-efp="' + esc(id) + '" aria-pressed="' + on + '">' + pic + "<span>" + esc(label) + (on ? " \u2713" : "") + "</span></button>"; };
    if (!m.owned.length) return '<p class="efNote">You have no frames yet. <a href="#frames">See how to get one</a></p>';
    return '<div class="efPick">' + opt("", "No frame", '<span class="efHost efBig" style="width:46px;height:46px"><span class="efPic">' + esc(letter) + "</span></span>") +
      m.owned.map(function (x) { return opt(x.frame, info(x.frame).name, draw(x.frame, letter, 46)); }).join("") + '</div><p class="efNote"><a href="#frames">Get more frames</a></p>';
  }
  function pickers() { [].forEach.call(document.querySelectorAll("[data-efpick]"), function (h) { h.innerHTML = pickHTML(); }); repaint(); }
  function picker(host) {
    if (!host || !signedIn()) return;
    css(); host.setAttribute("data-efpick", "1"); host.innerHTML = pickHTML();
    if (!host.__ef) {
      host.__ef = 1;
      host.addEventListener("click", function (e) {
        var link = e.target.closest("a[href='#frames']");
        if (link) { if (EV.closeDrawer) EV.closeDrawer(); if (EV.profile) EV.profile.close(); return; }
        var b = e.target.closest("[data-efp]"); if (!b || b.disabled) return;
        e.stopPropagation();
        var id = b.getAttribute("data-efp"); b.disabled = true;
        wear(id).then(function () { pickers(); var n = host.querySelector('[data-efp="' + id + '"]'); if (n) n.focus({ preventScroll: true }); EV.toast(id ? "Frame on. It looks great." : "Frame taken off."); },
          function (er) { b.disabled = false; EV.toast(er.setup ? "Frames are almost ready. Please try again soon." : er.message); });
      });
    }
    load(false).then(function () { if (host.isConnected) pickers(); }, function () { if (host.isConnected) pickers(); });
  }

  var parse0 = EV.parse;
  EV.parse = function () { if ((location.hash || "").slice(1) === "frames") return { name: "frames" }; return parse0.apply(this, arguments); };
  V.frames = function (el) { view(el); };
  if (EV.backnav) {
    EV.backnav.parent("frames", function () { return { to: "#dashboard", label: "Dashboard" }; });
    EV.backnav.title("frames", function () { return "Profile frames"; });
  }
  /* my own picture in the top bar */
  var paint0 = EV.paintProfile;
  if (paint0) EV.paintProfile = function () {
    var r = paint0.apply(this, arguments), b = document.getElementById("signBtn");
    if (b) { if (ST.profile) { b.setAttribute("data-fm", "1"); css(); } else { b.removeAttribute("data-fm"); b.classList.remove("efHost"); } repaint(); }
    return r;
  };

  function ids() { return LEVELS.concat(PREMIUM, DECOR).map(function (d) { return d[0]; }); }

  window.EVFrames = { picker: picker, ids: ids, info: info, art: art, draw: draw, paint: repaint, mine: load, wear: wear, me: me, setMe: setMe, pic: myPic, state: function () { return state; }, forget: function () { mine = null; meData = null; seen = {}; state = ""; repaint(); } };

  css();
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].addedNodes.length) { repaint(); return; }
  }).observe(document.body, { childList: true, subtree: true });
  var first = setInterval(function () {                        /* once the student is known, fetch my frame for the top bar */
    if (!EV.ready) return; clearInterval(first);
    if (signedIn()) { load(false).catch(function () { }); me().catch(function () { }); }
    if (EV.paintProfile) EV.paintProfile();
  }, 800);
})();
