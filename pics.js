/* EduVerse · pics.js: the profile pictures a student can choose. All original EduVerse drawings, made as SVG by code.
   There are no uploads: a student picks one of these and it is saved on the account (server-changes/profile.sql).
   frames.js puts the picture on every element that shows a student. Public: window.EVPics { list, name, svg }. */
(function () {
  "use strict";
  var C = function (x, y, r, f, e) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (e || "") + "/>"; };
  var E = function (x, y, rx, ry, f, e) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + f + '"' + (e || "") + "/>"; };
  var P = function (d, f, e) { return '<path d="' + d + '" fill="' + (f || "none") + '"' + (e || "") + "/>"; };
  var L = function (d, s, w) { return '<path d="' + d + '" fill="none" stroke="' + s + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"/>'; };
  var eyes = function (x1, x2, y, r) { return C(x1, y, r || 3.2, "#1b1d22") + C(x2, y, r || 3.2, "#1b1d22") + C(x1 + 1, y - 1, 1.1, "#fff") + C(x2 + 1, y - 1, 1.1, "#fff"); };

  var ART = {
    owl: ["Owl", "#2b3a67", P("M14 20l8 2 10-3 10 3 8-2-3 12v12c0 8-7 13-15 13s-15-5-15-13V32z", "#a9713f") +
      E(32, 46, 9, 10, "#e8c99a") + C(23.5, 30, 9, "#fff7e6") + C(40.5, 30, 9, "#fff7e6") + eyes(24, 40, 30, 4) + P("M29 37h6l-3 6z", "#f2b824") +
      L("M28 47l2 2 2-2 2 2 2-2", "#a9713f", 1.4) + L("M28 52l2 2 2-2 2 2 2-2", "#a9713f", 1.4)],
    fox: ["Fox", "#1f4f5c", P("M11 14l14 9h14l14-9-3 21c-1 11-9 19-18 19S15 46 14 35z", "#e8742c") + P("M15 19l8 6-7 5zM49 19l-8 6 7 5z", "#4a1f0c") +
      P("M15 36c6 0 11 2 17 9 6-7 11-9 17-9-2 11-9 18-17 18s-15-7-17-18z", "#fff3e4") + eyes(24, 40, 34) + E(32, 46, 3.6, 2.8, "#1b1d22")],
    cat: ["Cat", "#5b2a63", P("M14 15l11 8h14l11-8 1 24c0 10-8 16-19 16s-19-6-19-16z", "#8d929c") + P("M17 20l6 5-6 4zM47 20l-6 5 6 4z", "#f7a9b8") +
      E(32, 45, 10, 7, "#eef0f3") + eyes(24, 40, 35, 3.6) + P("M29.5 41h5l-2.5 3z", "#e5637f") + L("M32 44v3M32 47c-2 2-4 1-5-1M32 47c2 2 4 1 5-1", "#4a4f58", 1.3) +
      L("M10 40l11 2M10 47l11-1M54 40l-11 2M54 47l-11-1", "#dfe2e8", 1.1)],
    panda: ["Panda", "#2f6b45", C(17, 19, 7.5, "#17181c") + C(47, 19, 7.5, "#17181c") + C(32, 35, 20, "#f6f6f2") +
      E(23.5, 33, 6, 7.5, "#17181c", ' transform="rotate(35 23.5 33)"') + E(40.5, 33, 6, 7.5, "#17181c", ' transform="rotate(-35 40.5 33)"') +
      C(24, 32.5, 2.6, "#fff") + C(40, 32.5, 2.6, "#fff") + C(24.5, 33, 1.5, "#17181c") + C(39.5, 33, 1.5, "#17181c") + E(32, 42, 4, 3, "#17181c") + L("M32 45c-1 3-4 3-5 1M32 45c1 3 4 3 5 1", "#17181c", 1.4)],
    penguin: ["Penguin", "#3c7fb0", E(32, 38, 20, 22, "#1d2433") + P("M32 23c-4-5-15-3-14 8 0 3-2 6-2 11 0 9 7 14 16 14s16-5 16-14c0-5-2-8-2-11 1-11-10-13-14-8z", "#fff") +
      eyes(25, 39, 31) + P("M27 37h10l-5 7z", "#f29b1d") + C(21, 40, 3, "#f7b6b6", ' opacity=".7"') + C(43, 40, 3, "#f7b6b6", ' opacity=".7"')],
    frog: ["Frog", "#6a4a12", C(19, 23, 9, "#54b948") + C(45, 23, 9, "#54b948") + E(32, 40, 22, 17, "#54b948") + C(19, 22, 6, "#fff") + C(45, 22, 6, "#fff") + eyes(19, 45, 22, 3.2) +
      E(32, 47, 13, 8, "#c9ee9a") + L("M18 39c5 8 23 8 28 0", "#1f5d1b", 2) + C(27, 34, 1.2, "#1f5d1b") + C(37, 34, 1.2, "#1f5d1b")],
    lion: ["Lion", "#27425f", [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(function (a) {
      return C((32 + 19 * Math.cos(a * Math.PI / 180)).toFixed(1), (34 + 19 * Math.sin(a * Math.PI / 180)).toFixed(1), 8, "#b4581c"); }).join("") +
      C(32, 34, 20, "#c96a24") + C(20, 22, 5, "#f3b04a") + C(44, 22, 5, "#f3b04a") + C(32, 35, 15.5, "#f3b04a") + eyes(26, 38, 32, 2.8) + E(32, 42, 8, 6, "#ffe6bd") +
      P("M28.5 39h7l-3.5 4z", "#5a2a10") + L("M32 43c-1 3-3 3-4 2M32 43c1 3 3 3 4 2", "#5a2a10", 1.3)],
    whale: ["Whale", "#0d3b4f", L("M36 17c-3-8-10-6-9-1M36 17c3-8 10-6 9-1M36 17v8", "#9ee8ff", 2.2) + P("M8 38c0-10 10-16 22-16 14 0 22 9 22 19 3-1 5-4 8-9 1 8-2 14-9 16-4 6-12 9-21 9C17 57 8 49 8 38z", "#3fa7e0") +
      P("M10 44c5 8 13 10 22 10 8 0 14-2 18-6-12 1-28 1-40-4z", "#d5f3ff") + eyes(19, 20, 36, 2.6) + L("M13 43c3 2 7 2 10 0", "#0d3b4f", 1.6)],
    rocket: ["Rocket", "#22163f", C(12, 16, 1.3, "#fff") + C(52, 24, 1.6, "#fff") + C(15, 45, 1, "#fff") + C(50, 50, 1.2, "#fff") + '<g transform="rotate(35 32 32)">' +
      P("M32 8c8 7 11 16 9 30H23c-2-14 1-23 9-30z", "#eef1f6") + P("M32 8c4 3.5 6.5 7.5 8 12H24c1.500-4.500 4-8.500 8-12z", "#e8495a") + C(32, 27, 5.5, "#3fb6ff", ' stroke="#2b4a70" stroke-width="2"') +
      P("M23 30l-8 13 9-3zM41 30l8 13-9-3z", "#e8495a") + P("M26 38h12l-2 5h-8z", "#8b93a3") + P("M27 43c0 6 3 9 5 14 2-5 5-8 5-14z", "#ffb13b") + P("M30 43c0 3 1 5 2 8 1-3 2-5 2-8z", "#ffe27a") + "</g>"],
    planet: ["Planet", "#101a33", C(13, 20, 1.2, "#fff") + C(50, 14, 1.5, "#fff") + C(54, 46, 1, "#fff") + C(11, 48, 1.4, "#fff") +
      L("M9 38c-3 7 8 9 23 5s27-13 24-18", "#f2b824", 3) + C(32, 32, 16, "#8b6bff") + P("M17 27c9 4 21 4 30-1l1 6c-9 5-23 5-32 1z", "#b79bff") + P("M19 40c7 3 16 3 24-1-3 6-7 9-12 9s-10-3-12-8z", "#6a49d8") +
      L("M56 25c2 6-9 15-24 19S6 45 9 38", "#ffd45e", 3)],
    atom: ["Atom", "#12332c", [0, 60, 120].map(function (a) { return '<ellipse cx="32" cy="32" rx="24" ry="9" fill="none" stroke="#5be3c0" stroke-width="2" transform="rotate(' + a + ' 32 32)"/>'; }).join("") +
      C(32, 32, 7, "#ffcf4a") + C(29.5, 29.5, 2, "#fff3bd") + C(56, 32, 3.2, "#fff") + C(20, 11.2, 3.2, "#ff6fb5") + C(20, 52.8, 3.2, "#3fb6ff")],
    book: ["Book", "#6b2233", P("M32 19c-6-5-15-5-23-2v31c8-3 17-3 23 2 6-5 15-5 23-2V17c-8-3-17-3-23 2z", "#f7f1df") + L("M32 19v31", "#b98a3c", 2.2) +
      L("M15 25c4-1 8-1 12 1M15 32c4-1 8-1 12 1M15 39c4-1 8-1 12 1M37 26c4-2 8-2 12-1M37 33c4-2 8-2 12-1M37 40c4-2 8-2 12-1", "#8a8170", 1.5) +
      P("M32 5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L32 18.400l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z", "#f2b824")]
  };
  var IDS = Object.keys(ART);

  window.EVPics = {
    list: IDS,
    name: function (id) { return ART[id] ? ART[id][0] : ""; },
    /* "" when there is no such picture; cls lets the caller place it */
    svg: function (id, cls) {
      var a = Object.prototype.hasOwnProperty.call(ART, id) ? ART[id] : null; if (!a) return "";
      return '<svg class="' + (cls || "evPic") + '" data-pic="' + id + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + C(32, 32, 32, a[1]) + a[2] + "</svg>";
    }
  };
})();
