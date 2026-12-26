/* EduVerse profile frames.
   A frame is a ring drawn round a student's round picture. Some are won (the monthly boss, a year at a time, and the squad
   crown), some are decorations sold in the Store. All the art here is original EduVerse drawing, made as SVG by code.
   The server part is server-changes/awards.sql.

   Anywhere on the site: an element with data-fh="<player code>", data-fu="<account id>" or data-fm="1" (me) gets the frame
   that student is wearing, by itself. Public: window.EVFrames { info, art, draw, paint, mine, wear, forget }. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !LV) return;
  var ST = EV.ST, V = EV.views || window.V, esc = EV.esc;
  if (!V) return;

  var PRICE = 1;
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
    return '<span class="efHost efBig" style="width:' + size + "px;height:" + size + 'px">' + '<span class="efPic" style="font-size:' + Math.round(size * .42) + 'px">' + esc(letter) + "</span>" + art(id) + "</span>";
  }

  function css() {
    if (document.getElementById("efCss")) return;
    var s = document.createElement("style"); s.id = "efCss";
    s.textContent =
      ".efHost{position:relative!important;overflow:visible!important}.pfAv.efHost{margin:10px 14px 14px 10px}.efS{position:absolute;left:-28%;top:-28%;width:156%;height:156%;pointer-events:none;overflow:visible;z-index:1}" +
      ".efSpin,.efBack,.efFast{transform-origin:60px 60px;animation:efSpin 9s linear infinite}.efBack{animation-duration:14s;animation-direction:reverse}.efFast{animation-duration:3.6s}" +
      ".efTw{animation:efTw 1.8s ease-in-out infinite}.efFlick{transform-origin:60px 60px;animation:efFlick 1.1s ease-in-out infinite}.efSway{animation:efSway 3.2s ease-in-out infinite}.efBlink{animation:efBlink 1.4s steps(2) infinite}" +
      "@keyframes efSpin{to{transform:rotate(360deg)}}@keyframes efTw{50%{opacity:.25}}@keyframes efFlick{50%{transform:scale(1.045) rotate(2deg);opacity:.86}}@keyframes efSway{50%{transform:rotate(14deg)}}@keyframes efBlink{50%{opacity:.45}}" +
      "@media (prefers-reduced-motion:reduce){.efS *{animation:none!important}}" +
      ".efPic{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:var(--goldsoft);border:1px solid var(--goldline);color:var(--gold);font-family:var(--display);font-weight:800}" +
      ".efBig{display:inline-block;flex:none}" +
      ".efAv{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;background:var(--goldsoft);color:var(--gold);font-size:.76rem;font-weight:800;margin-right:12px;vertical-align:middle}" +
      ".efGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;margin-top:14px}" +
      ".efCard{display:grid;gap:8px;justify-items:center;align-content:start;text-align:center;padding:30px 12px 14px;border:1px solid var(--rim2);border-radius:18px;background:var(--deck)}" +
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
      if (el.hasAttribute("data-fm")) { put(el, signedIn() ? worn() : ""); return; }
      var h = el.getAttribute("data-fh"), k = h ? "h:" + h : "u:" + el.getAttribute("data-fu"), c = seen[k];
      if (c && now - c.at < 120000) { put(el, c.f); return; }
      if (asking[k] || !signedIn() || state === "setup" || (h ? hs : ids).length >= 120) return;
      asking[k] = 1; (h ? hs : ids).push(h || el.getAttribute("data-fu"));
    });
    if (!hs.length && !ids.length) return;
    var keys = hs.map(function (h) { return "h:" + h; }).concat(ids.map(function (i) { return "u:" + i; }));
    rpc("eduverse_frames_of", { p_handles: hs, p_ids: ids }).then(function (r) {
      var t = Date.now(); keys.forEach(function (k) { delete asking[k]; seen[k] = { f: (r && r[k]) || "", at: t }; }); paint();
    }, function () { var t = Date.now(); keys.forEach(function (k) { delete asking[k]; seen[k] = { f: "", at: t }; }); });
  }
  function repaint() { if (!timer) timer = setTimeout(paint, 60); }

  /* ------------------------------------------------------------------ the Frames page (#frames) ------------------------------------------------------------------ */
  function card(o, owned, wornNow) {
    var letter = String((ST.profile && ST.profile.name) || "S").charAt(0).toUpperCase(), foot = "";
    if (owned) foot = '<button type="button" class="btn sm' + (wornNow ? "" : " gold") + '" data-ef="' + (wornNow ? "off" : "wear") + '" data-id="' + esc(o.id) + '">' + (wornNow ? "Wearing \u2713 \u00b7 Take off" : "Wear it") + "</button>" +
      (owned.until ? "<p>Until " + esc(new Date(owned.until).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })) + "</p>" : "");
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
    var dec = DECOR.filter(function (d) { return !have[d[0]]; });
    if (dec.length) h += '<h2 class="h2" style="margin-top:30px;font-size:1.4rem">Decorations \u00b7 ' + EV.money(PRICE) + ' each</h2><p class="sub">Nothing is on sale yet: EduVerse takes no payments. Your basket is saved for when checkout opens.</p><div class="efGrid">' + dec.map(function (d) { return card(info(d[0])); }).join("") + "</div>";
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

  window.EVFrames = { info: info, art: art, draw: draw, paint: repaint, mine: load, wear: wear, state: function () { return state; }, forget: function () { mine = null; seen = {}; state = ""; repaint(); } };

  css();
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].addedNodes.length) { repaint(); return; }
  }).observe(document.body, { childList: true, subtree: true });
  var first = setInterval(function () {                        /* once the student is known, fetch my frame for the top bar */
    if (!EV.ready) return; clearInterval(first);
    if (signedIn()) load(false).catch(function () { });
    if (EV.paintProfile) EV.paintProfile();
  }, 800);
})();
