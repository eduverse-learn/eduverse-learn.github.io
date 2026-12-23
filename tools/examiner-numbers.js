/* EduVerse · works out again every calculation used in "You are the examiner" and checks that the number in the data is the
   number the arithmetic gives. "scheme" checks look in the mark scheme; "item" checks look anywhere in the item (they cover the
   arithmetic written inside the sample answers, including the deliberately wrong ones, so a slip is exactly the slip described).
   Run from the site folder:  node tools/examiner-numbers.js      (ends with "0 failed"; exit code 1 otherwise) */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var win = {}; win.window = win;
fs.readdirSync(path.join(ROOT, "data")).filter(function (f) { return /^examiner-.*\.js$/.test(f); }).forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data", f), "utf8"), win, { filename: f }); });
var Q = {}; Object.keys(win.EV_EXAMINER).forEach(function (k) { win.EV_EXAMINER[k].forEach(function (q) { Q[q.id] = q; }); });
var pass = 0, fail = 0;
function scheme(q) { return q.pts.join(" | ") + " | " + (q.n || ""); }
function whole(q) { return q.q + " | " + scheme(q) + " | " + q.s.map(function (s) { return s.a + " | " + s.w.join(" | "); }).join(" | "); }
function sp(n) { /* 7680000 -> "7 680 000", 4550 -> "4550" (the way the data writes numbers) */
  var neg = n < 0, s = String(Math.abs(n)), parts = s.split("."); if (parts[0].length > 4) parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (neg ? "\u2212" : "") + parts.join(".");
}
function r(x, dp) { return Number(x.toFixed(dp)); }
function near(a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }
function check(id, what, ok, extra) { if (ok) pass++; else { fail++; console.log("FAIL  " + id + "  " + what + (extra ? "  -> " + extra : "")); } }
/* the value worked out by code must be written in the mark scheme / somewhere in the item */
function inScheme(id, what, value, text) { var q = Q[id]; if (!q) return check(id, what, false, "no such item"); text = text === undefined ? sp(value) : text; check(id, what + " = " + text + " (scheme)", scheme(q).indexOf(text) >= 0, "worked out " + value + ", not found in the mark scheme"); }
function inItem(id, what, value, text) { var q = Q[id]; if (!q) return check(id, what, false, "no such item"); text = text === undefined ? sp(value) : text; check(id, what + " = " + text + " (item)", whole(q).indexOf(text) >= 0, "worked out " + value + ", not found in the item"); }
function eq(id, what, a, b) { check(id, what, near(a, b), a + " vs " + b); }
/* every awarded mark equals the ticks, for every sample (the same rule the page uses) */
Object.keys(Q).forEach(function (id) { Q[id].s.forEach(function (s, i) { var m = s.g.reduce(function (a, b) { return a + b; }, 0); check(id, "sample " + (i + 1) + " mark is between 0 and " + Q[id].m, m >= 0 && m <= Q[id].m && s.g.length === Q[id].m); }); });

/* ---------------- Physics */
inScheme("ph01", "540 / 200", 540 / 200); inItem("ph01", "200 / 540", r(200 / 540, 2));
inScheme("ph02", "21 - 6", 21 - 6); inScheme("ph02", "(21 - 6) / 5", (21 - 6) / 5, "3 m/s²"); inItem("ph02", "21 / 5", 21 / 5);
inScheme("ph04", "4 + 2", 4 + 2, "6.0 Ω"); inScheme("ph04", "12 / 6", 12 / 6, "2.0 A"); inScheme("ph04", "2 x 4", 2 * 4, "8.0 V");
inItem("ph04", "12 / 4", 12 / 4, "12 ÷ 4 = 3 A"); inItem("ph04", "3 x 4", 3 * 4, "3 × 4 = 12 V"); inItem("ph04", "12 x 6", 12 * 6, "12 × 6 = 72 A");
inScheme("ph06", "18 / 6", 18 / 6, "18 ÷ 6 = 3"); inScheme("ph06", "800 / 2^3", 800 / 8, "100 Bq"); inItem("ph06", "800 / 3", Math.round(800 / 3), "800 ÷ 3 = 267");
eq("ph06", "800 halved three times is 100, not 200", 800 / 2 / 2 / 2, 100);
var t9 = Math.sqrt(2 * 45 / 9.81);
inScheme("ph09", "sqrt(2 x 45 / 9.81)", r(t9, 2), "3.03 s"); inScheme("ph09", "the same to 2 s.f.", r(t9, 1), "3.0 s"); inScheme("ph09", "12 x t", Math.round(12 * t9), "36 m");
inItem("ph09", "t squared", r(2 * 45 / 9.81, 2), "9.17"); inItem("ph09", "12 x 3.03", r(12 * 3.03, 1), "36.4 m"); inItem("ph09", "12 x 9.17", Math.round(12 * 9.17), "110 m");
eq("ph09", "accepted answers 36.3 and 36.4 bracket 12 x t", r(12 * t9, 1) >= 36.3 && r(12 * t9, 1) <= 36.4 ? 1 : 0, 1);
eq("ph11", "stress 30 / 5.0e-7 = 6.0e7", 30 / 5.0e-7, 6.0e7); eq("ph11", "strain 1.2e-3 / 2.0 = 6.0e-4", 1.2e-3 / 2.0, 6.0e-4); eq("ph11", "E = 6.0e7 / 6.0e-4 = 1.0e11", 6.0e7 / 6.0e-4, 1.0e11);
inScheme("ph11", "stress", 6.0e7, "6.0 × 10⁷ Pa"); inScheme("ph11", "strain", 6.0e-4, "6.0 × 10⁻⁴"); inScheme("ph11", "Young modulus", 1e11, "1.0 × 10¹¹ Pa");
eq("ph11", "unit slip: 1.2 / 2.0 = 0.6", 1.2 / 2.0, 0.6); eq("ph11", "unit slip: 6.0e7 / 0.6 = 1.0e8", 6.0e7 / 0.6, 1.0e8); inItem("ph11", "unit slip answer", 1e8, "1.0 × 10⁸ Pa");
eq("ph11", "the slip answer is 1000 times too small", 1e11 / 1e8, 1000);

/* ---------------- Chemistry */
eq("ch01", "Mr CaCO3", 40 + 12 + 3 * 16, 100); eq("ch01", "Mr CaO", 40 + 16, 56);
inScheme("ch01", "25 / 100", 25 / 100); inScheme("ch01", "0.25 x 56", 0.25 * 56, "14 g"); inItem("ch01", "0.25 x 100", 0.25 * 100, "0.25 × 100 = 25 g"); inItem("ch01", "3 x 16", 48, "40 + 12 + 48 = 100");
eq("ch06", "moles HCl", 0.100 * 20.0 / 1000, 0.002); inScheme("ch06", "moles HCl", 0.002, "0.00200"); eq("ch06", "concentration", 0.002 / 0.025, 0.08); inScheme("ch06", "concentration", 0.08, "0.0800 mol/dm³");
eq("ch06", "slip: 0.002 x 0.025", 0.002 * 0.025, 0.00005); inItem("ch06", "slip", 0.00005, "0.00005");
inScheme("ch10", "bonds broken", 4 * 410 + 2 * 496); inScheme("ch10", "bonds made", 2 * 805 + 4 * 460); inScheme("ch10", "enthalpy change", (4 * 410 + 2 * 496) - (2 * 805 + 4 * 460), "\u2212818 kJ/mol");
inItem("ch10", "4 x 410", 4 * 410); inItem("ch10", "2 x 496", 2 * 496); inItem("ch10", "2 x 805", 2 * 805); inItem("ch10", "4 x 460", 4 * 460);
inItem("ch10", "410 + 496", 410 + 496); inItem("ch10", "805 + 460", 805 + 460); inItem("ch10", "906 - 1265", 906 - 1265, "\u2212359");
eq("ch12", "moles of gas, left and right", 1 + 3, 4);

/* ---------------- Biology */
inScheme("bi11", "45 / 15000", 45 / 15000, "0.003 mm"); inScheme("bi11", "x 1000", 45 / 15000 * 1000, "3 µm"); inItem("bi11", "15000 / 45", Math.round(15000 / 45), "333 µm");
/* the cross Tt x Tt */
(function () { var g = ["T", "t"], kids = []; g.forEach(function (a) { g.forEach(function (b) { kids.push([a, b].sort().join("")); }); }); var tall = kids.filter(function (k) { return /T/.test(k); }).length;
  eq("bi05", "tall offspring out of 4", tall, 3); eq("bi05", "dwarf offspring out of 4", kids.length - tall, 1); inScheme("bi05", "offspring", 0, "TT, Tt, Tt, tt"); inScheme("bi05", "ratio", 0, "3 tall to 1 dwarf"); })();

/* ---------------- Mathematics */
eq("ma01", "x = 6 fits 5x - 7 = 2x + 11", 5 * 6 - 7, 2 * 6 + 11); inScheme("ma01", "x", 6, "x = 6"); inItem("ma01", "4 / 3", r(4 / 3, 2));
inScheme("ma02", "68 / 0.85", 68 / 0.85, "$80"); inItem("ma02", "15% of 68", 0.15 * 68, "10.20"); inItem("ma02", "68 + 10.20", r(68 + 10.2, 2), "78.20"); eq("ma02", "68 / 85", 68 / 85, 0.8);
eq("ma03", "3x + 2y = 16 at (4, 2)", 3 * 4 + 2 * 2, 16); eq("ma03", "x - y = 2 at (4, 2)", 4 - 2, 2); inItem("ma03", "14 / 5", 14 / 5, "y = 2.8"); inItem("ma03", "2.8 + 2", 2.8 + 2, "x = 4.8");
inScheme("ma04", "6.5 squared", 6.5 * 6.5); inScheme("ma04", "2.5 squared", 2.5 * 2.5); inScheme("ma04", "difference", 6.5 * 6.5 - 2.5 * 2.5, "= 36"); inScheme("ma04", "square root", Math.sqrt(36), "h = 6 m");
inItem("ma04", "6.5^2 + 2.5^2", 6.5 * 6.5 + 2.5 * 2.5); inItem("ma04", "sqrt 48.5", r(Math.sqrt(48.5), 2));
eq("ma05", "x = 7 is a root", 7 * 7 - 5 * 7 - 14, 0); eq("ma05", "x = -2 is a root", 4 + 10 - 14, 0);
eq("ma06", "5/8 x 4/7 = 20/56", 5 / 8 * 4 / 7, 20 / 56); eq("ma06", "20/56 = 5/14", 20 / 56, 5 / 14); inItem("ma06", "5/8 x 5/8", 0, "25/64"); eq("ma06", "25/64", 5 / 8 * 5 / 8, 25 / 64);
eq("ma07", "gradient", (9 - 3) / (4 - 1), 2); eq("ma07", "line through (1, 3)", 2 * 1 + 1, 3); eq("ma07", "line through (4, 9)", 2 * 4 + 1, 9); eq("ma07", "slip gradient", (4 - 1) / (9 - 3), 0.5); eq("ma07", "slip intercept", 3 - 0.5 * 1, 2.5);
inScheme("ma08", "80/360 x pi x 36", r(80 / 360 * Math.PI * 36, 1), "25.1 cm²"); inItem("ma08", "full display", 80 / 360 * Math.PI * 36, (80 / 360 * Math.PI * 36).toFixed(8)); inItem("ma08", "arc length", r(80 / 360 * 2 * Math.PI * 6, 2), "8.38 cm"); eq("ma08", "8 pi", 80 / 360 * 36, 8);
eq("ma09", "(3e5)(4e-2)", 3e5 * 4e-2, 12000); eq("ma09", "1.2e4", 1.2e4, 12000); inScheme("ma09", "plain value", 12000, "12 000");
eq("ma10", "r from V = pi r^2 h (r = 3, h = 5)", Math.sqrt(Math.PI * 9 * 5 / (Math.PI * 5)), 3);
var goals = [0, 1, 2, 3], freq = [4, 7, 6, 3], tot = 0, nn = 0; goals.forEach(function (g, i) { tot += g * freq[i]; nn += freq[i]; });
eq("ma11", "number of matches", nn, 20); inScheme("ma11", "total goals", tot, "Total 28"); inScheme("ma11", "mean", tot / nn, "1.4"); inItem("ma11", "28 / 4", 28 / 4, "28 ÷ 4 = 7"); inItem("ma11", "(0+1+2+3)/4", 6 / 4, "= 1.5");
inScheme("ma12", "(180 - 40) / 2", (180 - 40) / 2, "70°");

/* ---------------- Additional and Pure Mathematics */
function d(f, x) { var h = 1e-5; return (f(x + h) - f(x - h)) / (2 * h); }
function close(a, b, tol) { return Math.abs(a - b) < (tol || 1e-5); }
check("pm01", "dy/dx of 4x^3 - 6x + 5 at x = 2 is 42", close(d(function (x) { return 4 * x * x * x - 6 * x + 5; }, 2), 42, 1e-4)); inScheme("pm01", "gradient", 12 * 4 - 6, "= 42"); inItem("pm01", "slip 12 x 2 - 6", 12 * 2 - 6, "= 18"); inItem("pm01", "slip 48 - 6 + 5", 47, "= 47");
eq("pm02", "k = 6 gives a zero discriminant", 36 - 4 * 9, 0);
check("pm03", "x = 3/7 fits the equation", close(Math.log2(3 / 7 + 3) - Math.log2(3 / 7), 3)); eq("pm03", "slip 3/8 from (x+3)/x = 9", (3 / 8 + 3) / (3 / 8), 9); inScheme("pm03", "answer", 0, "x = 3/7");
inScheme("pm04", "coefficient", 10 * 8 * 9, "720"); eq("pm04", "5C2", 5 * 4 / 2, 10); inItem("pm04", "slip 10 x 8 x 3", 240, "240"); inItem("pm04", "slip 5 x 8 x 9", 360, "360");
check("pm05", "cos 120 = -0.5", close(Math.cos(120 * Math.PI / 180), -0.5)); check("pm05", "cos 240 = -0.5", close(Math.cos(240 * Math.PI / 180), -0.5)); check("pm05", "cos 60 = +0.5", close(Math.cos(60 * Math.PI / 180), 0.5)); check("pm05", "cos 300 = +0.5", close(Math.cos(300 * Math.PI / 180), 0.5));
check("pm06", "derivative of 2x^3 - 2x^2 + x is 6x^2 - 4x + 1", [0.3, 1.7, -2].every(function (x) { return close(d(function (t) { return 2 * t * t * t - 2 * t * t + t; }, x), 6 * x * x - 4 * x + 1, 1e-4); }));
check("pm07", "derivative of x^2 e^(3x)", [0.2, 0.7, -1].every(function (x) { return close(d(function (t) { return t * t * Math.exp(3 * t); }, x), 2 * x * Math.exp(3 * x) + 3 * x * x * Math.exp(3 * x), 1e-3); }));
check("pm07", "factorised form is the same", [0.2, 0.7, -1].every(function (x) { return close(x * Math.exp(3 * x) * (3 * x + 2), 2 * x * Math.exp(3 * x) + 3 * x * x * Math.exp(3 * x), 1e-9); }));
var S20 = 0; for (var i = 0; i < 20; i++) S20 += 7 + 4 * i; inScheme("pm08", "sum of 20 terms", S20, "900"); inItem("pm08", "slip 10 x 94", 940); inItem("pm08", "20th term", 7 + 19 * 4, "= 83");
(function () { var n = 200000, a = 1, b = 4, h = (b - a) / n, s = 0; for (var k = 0; k < n; k++) { var x = a + (k + 0.5) * h; s += 3 * Math.sqrt(x) * h; } check("pm09", "integral of 3 sqrt(x) from 1 to 4 is 14", close(s, 14, 1e-6)); })();
eq("pm09", "2 x 4^(3/2)", 2 * Math.pow(4, 1.5), 16); eq("pm09", "slip values", 1.5 * Math.pow(4, -0.5), 0.75); inScheme("pm09", "answer", 14, "14");
eq("pm10", "(8, -2) is on the circle", 64 + 4 - 48 - 8 - 12, 0); eq("pm10", "(3, 3) is on the circle", 9 + 9 - 18 + 12 - 12, 0); eq("pm10", "9 + 4 + 12", 9 + 4 + 12, 25);
check("pm11", "identity holds", [0.4, 1.1, 2.5].every(function (t) { return close((1 - Math.cos(t) * Math.cos(t)) / (Math.sin(t) * Math.cos(t)), Math.tan(t), 1e-9); }));
inScheme("pm12", "sum to infinity", 12 / (1 - 9 / 12), "48"); eq("pm12", "slip", 12 / (1 - 12 / 9), -36); eq("pm12", "slip sum", 12 + 9 + 6 + 3, 30);

/* ---------------- Computer Science */
inScheme("cs01", "156 in binary", 0, (156).toString(2).padStart(8, "0")); inScheme("cs01", "156 in hex", 0, (156).toString(16).toUpperCase()); eq("cs01", "128 + 16 + 8 + 4", 128 + 16 + 8 + 4, 156);
function X(a, b, c) { return ((a && b) || !c) ? 1 : 0; }
inScheme("cs05", "(i)", X(1, 0, 1), "(i) X = " + X(1, 0, 1)); inScheme("cs05", "(ii)", X(1, 1, 1), "(ii) X = " + X(1, 1, 1)); inScheme("cs05", "(iii)", X(0, 0, 0), "(iii) X = " + X(0, 0, 0));
inScheme("cs07", "bits", 800 * 600 * 16); inScheme("cs07", "bytes", 800 * 600 * 16 / 8); inScheme("cs07", "KiB", 800 * 600 * 16 / 8 / 1024, "937.5 KiB"); inItem("cs07", "slip / 1000", 960000 / 1000, "960 KiB"); inItem("cs07", "pixels", 800 * 600);
var tc = ((256 - 75) >>> 0).toString(2).padStart(8, "0"); inScheme("cs10", "-75 in two's complement", 0, tc); inScheme("cs10", "+75", 0, (75).toString(2).padStart(8, "0")); inScheme("cs10", "inverted", 0, (255 - 75).toString(2).padStart(8, "0"));
eq("cs10", "10110101 as a signed byte", -128 + 32 + 16 + 4 + 1, -75);

/* ---------------- Economics */
eq("ec02", "% change in quantity", (720 - 800) / 800 * 100, -10); eq("ec02", "% change in price", (2.5 - 2) / 2 * 100, 25); inScheme("ec02", "PED", -10 / 25, "\u22120.4"); eq("ec02", "slip: 0.50 / 2.50", 0.5 / 2.5 * 100, 20); inItem("ec02", "slip PED 10 / 20", 10 / 20, "10 ÷ 20 = 0.5");
inScheme("ec06", "unemployed", 25 - 23.5, "1.5 million"); inScheme("ec06", "rate", 1.5 / 25 * 100, "6%"); inItem("ec06", "slip", r(1.5 / 23.5 * 100, 1), "6.4%"); inItem("ec06", "share employed", 23.5 / 25 * 100, "94%");
eq("ec10", "multiplier", r(1 / (1 - 0.8), 9), 5); inScheme("ec10", "rise in income", 5 * 50, "$250 million"); inItem("ec10", "slip 1 / 0.8", 1 / 0.8, "1.25"); inItem("ec10", "slip 50 / 1.25", 50 / 1.25, "$40 million");

/* ---------------- Business */
inScheme("bu02", "contribution", 8 - 3, "$5"); inScheme("bu02", "break-even", 2000 / (8 - 3), "400 candles"); inItem("bu02", "slip", 2000 * 5, "10 000 candles"); eq("bu02", "40 candles cover", 40 * 5, 200);
inScheme("bu09", "current ratio", 180000 / 90000, "= 2"); inScheme("bu09", "acid test", r(120000 / 90000, 2), "1.33"); inItem("bu09", "slip", r(60000 / 90000, 2), "0.67"); eq("bu09", "180 - 60", 180000 - 60000, 120000);
eq("bu11", "10% rise at PED -0.3", r(10 * 0.3, 9), 3);

/* ---------------- Accounting */
inScheme("ac01", "capital", 85000 - 32000, "$53 000");
inScheme("ac03", "year 1", 0.25 * 20000, "$5000"); inScheme("ac03", "net book value", 20000 - 5000, "$15 000"); inScheme("ac03", "year 2", 0.25 * 15000, "$3750"); inItem("ac03", "value after year 2", 15000 * 0.75, "$11 250");
inScheme("ac05", "bank statement balance", 4200 + 650 - 300, "$4550"); inItem("ac05", "slip", 4200 - 650 + 300, "$3850"); inItem("ac05", "partial", 4200 + 650, "$4850");
inScheme("ac06", "cost of sales", 8000 + 52000 - 10000, "$50 000"); inScheme("ac06", "gross profit", 90000 - 50000, "$40 000"); inItem("ac06", "slip", 8000 + 52000 + 10000, "70 000"); inItem("ac06", "own figure", 90000 - 70000, "$20 000");
inScheme("ac09", "appropriations", 4000 + 2000 + 9000, "$15 000"); inScheme("ac09", "residual", 60000 - 15000, "$45 000"); inScheme("ac09", "Asif", 45000 * 3 / 5, "$27 000"); inScheme("ac09", "Bina", 45000 * 2 / 5, "$18 000");
inItem("ac09", "equal split", 45000 / 2, "$22 500"); inItem("ac09", "slip", 60000 + 15000, "75 000"); inItem("ac09", "slip 2/5 of 75 000", 75000 * 2 / 5, "$30 000"); inItem("ac09", "slip 3/5 of 75 000", 75000 * 3 / 5, "= $45 000");
inScheme("ac11", "price variance", r((4.00 - 3.80) * 520, 2), "$104"); inItem("ac11", "slip", r(0.20 * 500, 2), "$100");

/* ---------------- Pakistan Studies */
inScheme("pk07", "population density", 1800000 / 4500, "400 people per km²"); inItem("pk07", "slip", 4500 / 1800000, "0.0025");

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
