/* EduVerse lab: genetic crosses. The student chooses the parents, completes a Punnett square, breeds a random
   sample of offspring from the gametes, counts each phenotype and compares the observed ratio with the expected one.
   O Level / IGCSE: monohybrid crosses, the test cross and codominance. A Level adds dihybrid crosses, the chi-squared
   test worked step by step, autosomal linkage (sweet pea, recombination 12%) and one example of gene interaction. */
(function () {
"use strict";
var L = window.EVLab, EV = window.EV, esc = EV.esc;

var PUR = '#a66bf0', WHT = '#f1f1ee', RED = '#e8384f', PNK = '#ff9fc2';
/* genes: [dominant, recessive] for each gene. par: genotypes the student may choose. lk: how each phenotype class is drawn.
   r: recombination frequency between two linked genes (0.5, the default, is independent assortment). */
var CROSS = [
  { id: 'pea-h', lv: 'oa', org: 'pea', name: 'Pea plant: height', what: 'pea plants', genes: [['T', 't']], cls: ['tall', 'dwarf'], lk: [{ h: 0.92 }, { h: 0.46 }],
    key: 'T = allele for tall (dominant). t = allele for dwarf (recessive).', par: ['TT', 'Tt', 'tt'], def: [0, 2] },
  { id: 'pea-f', lv: 'oa', org: 'pea', name: 'Pea plant: flower colour', what: 'pea plants', genes: [['P', 'p']], cls: ['purple flowers', 'white flowers'], lk: [{ h: 0.72, f: PUR }, { h: 0.72, f: WHT }],
    key: 'P = allele for purple flowers (dominant). p = allele for white flowers (recessive).', par: ['PP', 'Pp', 'pp'], def: [0, 2] },
  { id: 'maize-c', lv: 'oa', org: 'maize', name: 'Maize cob: colour of grain', what: 'grains', genes: [['P', 'p']], cls: ['purple grains', 'yellow grains'], lk: [{ c: 'p' }, { c: 'y' }],
    key: 'P = allele for purple grain (dominant). p = allele for yellow grain (recessive). Each grain on the cob is one offspring.', par: ['PP', 'Pp', 'pp'], def: [1, 1] },
  { id: 'maize-s', lv: 'oa', org: 'maize', name: 'Maize cob: shape of grain', what: 'grains', genes: [['S', 's']], cls: ['smooth grains', 'wrinkled grains'], lk: [{ c: 'y' }, { c: 'y', w: 1 }],
    key: 'S = allele for smooth grain (dominant). s = allele for wrinkled grain (recessive). Each grain on the cob is one offspring.', par: ['SS', 'Ss', 'ss'], def: [1, 1] },
  { id: 'snap', lv: 'oa', org: 'flower', codom: true, name: 'Snapdragon: flower colour (codominance)', what: 'snapdragon plants', genes: [['R', 'W']], cls: ['red flowers', 'pink flowers', 'white flowers'], lk: [{ f: RED }, { f: PNK }, { f: WHT }],
    key: 'Cᴿ = allele for red flowers. Cᵂ = allele for white flowers. The two alleles are codominant: both contribute to the phenotype of a heterozygous plant, which is pink. In the boxes type R for Cᴿ and W for Cᵂ, for example RW.', par: ['RR', 'RW', 'WW'], def: [0, 2] },
  { id: 'pea-2', lv: 'a', org: 'pea', name: 'Pea plant: height and flower colour (dihybrid)', what: 'pea plants', genes: [['T', 't'], ['P', 'p']], cls: ['tall, purple', 'tall, white', 'dwarf, purple', 'dwarf, white'], lk: [{ h: 0.92, f: PUR }, { h: 0.92, f: WHT }, { h: 0.46, f: PUR }, { h: 0.46, f: WHT }],
    key: 'T = tall, t = dwarf. P = purple flowers, p = white flowers. The two genes are on different chromosomes.', par: ['TTPP', 'TtPp', 'ttpp', 'TTpp', 'ttPP'], def: [0, 2] },
  { id: 'maize-2', lv: 'a', org: 'maize', name: 'Maize cob: colour and shape of grain (dihybrid)', what: 'grains', genes: [['P', 'p'], ['S', 's']], cls: ['purple, smooth', 'purple, wrinkled', 'yellow, smooth', 'yellow, wrinkled'], lk: [{ c: 'p' }, { c: 'p', w: 1 }, { c: 'y' }, { c: 'y', w: 1 }],
    key: 'P = purple grain, p = yellow grain. S = smooth grain, s = wrinkled grain. The two genes are on different chromosomes. Each grain on the cob is one offspring.', par: ['PPSS', 'PpSs', 'ppss', 'PPss', 'ppSS'], def: [1, 1] },
  { id: 'fly-2', lv: 'a', org: 'fly', name: 'Fruit fly: body colour and wing shape (dihybrid)', what: 'flies', genes: [['G', 'g'], ['N', 'n']], cls: ['grey body, normal wings', 'grey body, vestigial wings', 'ebony body, normal wings', 'ebony body, vestigial wings'], lk: [{}, { v: 1 }, { e: 1 }, { e: 1, v: 1 }],
    key: 'G = grey body, g = ebony body. N = normal wings, n = vestigial wings. The two genes are on different chromosomes.', par: ['GGNN', 'GgNn', 'ggnn', 'GGnn', 'ggNN'], def: [0, 2] },
  { id: 'sweet-2', lv: 'a', org: 'flower', r: 0.12, name: 'Sweet pea: flower colour and pollen shape (dihybrid)', what: 'sweet pea plants', genes: [['P', 'p'], ['L', 'l']], cls: ['purple, long pollen', 'purple, round pollen', 'red, long pollen', 'red, round pollen'], lk: [{ f: PUR, p: 'l' }, { f: PUR, p: 'r' }, { f: RED, p: 'l' }, { f: RED, p: 'r' }],
    key: 'P = purple flowers, p = red flowers. L = long pollen grains, l = round pollen grains. The plant PpLl is an F1 plant from the cross PPLL × ppll.', par: ['PPLL', 'PpLl', 'ppll'], def: [0, 2] },
  { id: 'sweet-e', lv: 'a', org: 'flower', name: 'Sweet pea: flower colour controlled by two genes', what: 'sweet pea plants', genes: [['A', 'a'], ['B', 'b']], cls: ['purple flowers', 'white flowers'], lk: [{ f: PUR }, { f: WHT }],
    phen: function (gs) { return gs.charAt(0) === 'A' && gs.charAt(2) === 'B' ? 0 : 1; },
    key: 'Two genes on different chromosomes control one characteristic. A plant makes purple pigment only if it has at least one dominant allele of each gene (A and B). All other plants have white flowers.', par: ['AAbb', 'aaBB', 'AaBb', 'aabb'], def: [0, 1] }
];
var BYID = {}; CROSS.forEach(function (x) { BYID[x.id] = x; });
var CRIT = { 1: 3.84, 2: 5.99, 3: 7.82 };

/* ---------- the genetics ---------- */
function haps(x, gs) { var a = [], c = [], i; for (i = 0; i < x.genes.length; i++) { a.push(gs.charAt(2 * i)); c.push(gs.charAt(2 * i + 1)); } return [a, c]; }
/* one gamete: a cross-over between the two genes happens with probability r */
function gamete(hp, r) { var k = Math.random() < 0.5 ? 0 : 1, o = [], j; for (j = 0; j < hp[0].length; j++) { if (j && Math.random() < r) k = 1 - k; o.push(hp[k][j]); } return o; }
function gameteDist(hp, r) {
  var d = {}; function add(s, p) { d[s] = (d[s] || 0) + p; }
  if (hp[0].length === 1) { add(hp[0][0], 0.5); add(hp[1][0], 0.5); }
  else { add(hp[0][0] + hp[0][1], (1 - r) / 2); add(hp[1][0] + hp[1][1], (1 - r) / 2); add(hp[0][0] + hp[1][1], r / 2); add(hp[1][0] + hp[0][1], r / 2); }
  return d;
}
/* the gametes written along the edge of the Punnett square */
function gameteList(x, gs) { var hp = haps(x, gs); if (x.genes.length === 1) return [hp[0][0], hp[1][0]]; var o = []; [hp[0][0] + hp[0][1], hp[0][0] + hp[1][1], hp[1][0] + hp[0][1], hp[1][0] + hp[1][1]].forEach(function (s) { if (o.indexOf(s) < 0) o.push(s); }); return o; }
function zygote(x, a, c) { var s = '', j; for (j = 0; j < x.genes.length; j++) { var p = a[j] || a.charAt(j), q = c[j] || c.charAt(j); if (x.genes[j].indexOf(p) > x.genes[j].indexOf(q)) { var t = p; p = q; q = t; } s += p + q; } return s; }
function classOf(x, gs) {
  if (x.phen) return x.phen(gs);
  if (x.codom) return gs === 'RR' ? 0 : gs === 'RW' ? 1 : 2;
  var k = 0, j; for (j = 0; j < x.genes.length; j++) k = k * 2 + (gs.charAt(2 * j) === x.genes[j][1] ? 1 : 0);
  return k;
}
function probs(x, i, j, r) {
  var d1 = gameteDist(haps(x, x.par[i]), r), d2 = gameteDist(haps(x, x.par[j]), r), p = x.cls.map(function () { return 0; }), a, c;
  for (a in d1) for (c in d2) p[classOf(x, zygote(x, a, c))] += d1[a] * d2[c];
  return p;
}
function gcd(a, c) { return c ? gcd(c, a % c) : a; }
/* the simplest whole-number ratio expected from the Punnett square (independent assortment) */
function ratio(x, i, j) { var p = probs(x, i, j, 0.5).map(function (v) { return Math.round(v * 16); }), d = p.reduce(gcd, 0) || 1; return p.map(function (v) { return v / d; }); }
function sum(a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); }
function gText(x, s) { return x.codom ? s.split('').map(function (ch) { return 'C' + (ch === 'R' ? 'ᴿ' : 'ᵂ'); }).join('') : s; }
function gHTML(x, s) { return x.codom ? s.split('').map(function (ch) { return 'C<sup>' + ch + '</sup>'; }).join('') : esc(s); }
function describe(x, gs) {
  var hom = true, het = true, j; for (j = 0; j < x.genes.length; j++) { if (gs.charAt(2 * j) === gs.charAt(2 * j + 1)) het = false; else hom = false; }
  return (hom ? 'pure-breeding, ' : het ? (x.genes.length > 1 ? 'heterozygous for both genes, ' : 'heterozygous, ') : '') + x.cls[classOf(x, gs)];
}
function num(v) { return String(parseFloat(v.toFixed(2))); }
function joinAnd(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

/* ---------- drawings of the organisms ---------- */
function drawPea(g, cx, cy, s, o) {
  var base = cy + s * 0.46, top = base - s * o.h, n = o.h > 0.6 ? 3 : 2, r = s * 0.13, i, y;
  g.save(); g.strokeStyle = '#4fbf6b'; g.fillStyle = '#4fbf6b'; g.lineWidth = Math.max(1, s * 0.07);
  g.beginPath(); g.moveTo(cx, base); g.lineTo(cx, top); g.stroke();
  for (i = 0; i < n; i++) { y = base - s * o.h * (i + 0.55) / (n + 0.3); g.beginPath(); g.ellipse(cx - r, y, r, r * 0.5, 0.5, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(cx + r, y, r, r * 0.5, -0.5, 0, 6.2832); g.fill(); }
  if (o.f) { g.fillStyle = o.f; g.beginPath(); g.arc(cx, top, s * 0.15, 0, 6.2832); g.fill(); }
  g.restore();
}
function drawGrain(g, cx, cy, s, o) {
  var w = s * 0.84, h = s * 0.78, r = Math.min(w, h) * 0.36;
  g.save(); g.fillStyle = o.c === 'p' ? (o.w ? '#6f3fb0' : '#a66bf0') : (o.w ? '#c99a22' : '#f7d24c');
  g.beginPath(); if (g.roundRect) g.roundRect(cx - w / 2, cy - h / 2, w, h, r); else g.rect(cx - w / 2, cy - h / 2, w, h); g.fill();
  if (o.w) { g.strokeStyle = 'rgba(0,0,0,.72)'; g.lineWidth = Math.max(0.8, s * 0.08); g.beginPath(); g.moveTo(cx - w * 0.32, cy - h * 0.04); g.lineTo(cx - w * 0.11, cy + h * 0.17); g.lineTo(cx + w * 0.11, cy - h * 0.17); g.lineTo(cx + w * 0.32, cy + h * 0.04); g.stroke(); }
  else { g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(cx - w * 0.16, cy - h * 0.17, w * 0.15, h * 0.1, -0.5, 0, 6.2832); g.fill(); }
  g.restore();
}
function drawFly(g, cx, cy, s, o) {
  var body = o.e ? '#2a2320' : '#c9bf9c', edge = o.e ? '#9aa4b0' : '#6f6850', wl = o.v ? 0.11 : 0.36, ww = o.v ? 0.05 : 0.11, sg;
  g.save(); g.lineWidth = Math.max(0.7, s * 0.035);
  for (sg = -1; sg <= 1; sg += 2) {
    g.save(); g.translate(cx + sg * s * 0.07, cy - s * 0.12); g.rotate(sg * (o.v ? -0.9 : -0.42));
    g.fillStyle = 'rgba(200,228,255,.4)'; g.strokeStyle = 'rgba(230,240,255,.85)'; g.beginPath(); g.ellipse(0, s * wl, s * ww, s * wl, 0, 0, 6.2832); g.fill(); g.stroke(); g.restore();
  }
  g.fillStyle = body; g.strokeStyle = edge;
  g.beginPath(); g.ellipse(cx, cy + s * 0.13, s * 0.12, s * 0.22, 0, 0, 6.2832); g.fill(); g.stroke();
  g.beginPath(); g.arc(cx, cy - s * 0.14, s * 0.12, 0, 6.2832); g.fill(); g.stroke();
  g.beginPath(); g.arc(cx, cy - s * 0.32, s * 0.085, 0, 6.2832); g.fill(); g.stroke();
  g.fillStyle = '#e0453a'; g.beginPath(); g.arc(cx - s * 0.07, cy - s * 0.33, s * 0.035, 0, 6.2832); g.arc(cx + s * 0.07, cy - s * 0.33, s * 0.035, 0, 6.2832); g.fill();
  g.restore();
}
function drawFlower(g, cx, cy, s, o) {
  var fx = o.p ? cx - s * 0.1 : cx, fy = o.p ? cy - s * 0.1 : cy, R = s * (o.p ? 0.15 : 0.19), pr = s * (o.p ? 0.14 : 0.17), i, a;
  g.save(); g.fillStyle = o.f;
  for (i = 0; i < 5; i++) { a = -1.5708 + i * 1.2566; g.beginPath(); g.arc(fx + R * Math.cos(a), fy + R * Math.sin(a), pr, 0, 6.2832); g.fill(); }
  g.fillStyle = '#f0b429'; g.beginPath(); g.arc(fx, fy, pr * 0.5, 0, 6.2832); g.fill();
  if (o.p) { g.fillStyle = '#fbe9a4'; g.strokeStyle = '#8a6a45'; g.lineWidth = Math.max(0.6, s * 0.03); g.beginPath(); if (o.p === 'l') g.ellipse(cx + s * 0.26, cy + s * 0.31, s * 0.2, s * 0.085, 0, 0, 6.2832); else g.arc(cx + s * 0.3, cy + s * 0.3, s * 0.115, 0, 6.2832); g.fill(); g.stroke(); }
  g.restore();
}
function icon(g, x, k, cx, cy, s) { var o = x.lk[k]; if (x.org === 'pea') drawPea(g, cx, cy, s, o); else if (x.org === 'maize') drawGrain(g, cx, cy, s, o); else if (x.org === 'fly') drawFly(g, cx, cy, s, o); else drawFlower(g, cx, cy, s, o); }

/* ---------- the graph of fraction against number of offspring ---------- */
function nice(max) { var e = Math.pow(10, Math.floor(Math.log10(max))), f = max / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
function plot(cv, d, COL) {
  var W = 560, H = 300, g = cv.getContext('2d'), m = { l: 58, r: 16, t: 14, b: 44 }, pw = W - m.l - m.r, ph = H - m.t - m.b, v, i;
  cv.width = W * 2; cv.height = H * 2; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
  var hi = 0; d.cum.forEach(function (p) { hi = Math.max(hi, p.x); }); if (!(hi > 0)) hi = 100;
  var step = nice(hi / 5), xmax = Math.ceil(hi / step - 1e-9) * step;
  function X(a) { return m.l + a / xmax * pw; } function Y(a) { return m.t + ph - a * ph; }
  g.font = '11px Inter, sans-serif'; g.lineWidth = 1;
  for (i = 0; i <= 5; i++) { v = i / 5; g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(m.l, Y(v)); g.lineTo(m.l + pw, Y(v)); g.stroke(); g.fillStyle = COL.dim; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v.toFixed(1), m.l - 8, Y(v)); }
  for (v = 0; v <= xmax + 1e-9; v += step) { g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(X(v), m.t); g.lineTo(X(v), m.t + ph); g.stroke(); g.fillStyle = COL.dim; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(String(Math.round(v)), X(v), m.t + ph + 7); }
  g.strokeStyle = COL.rim; g.strokeRect(m.l, m.t, pw, ph);
  g.fillStyle = COL.ink; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('number of offspring counted', m.l + pw / 2, H - 4);
  g.save(); g.translate(14, m.t + ph / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(d.yLabel, 0, 0); g.restore();
  if (!d.cum.length) { g.fillStyle = COL.dim; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Your points appear here as you record samples.', m.l + pw / 2, m.t + ph / 2); return; }
  g.save(); g.beginPath(); g.rect(m.l, m.t, pw, ph); g.clip();
  g.strokeStyle = COL.pink; g.lineWidth = 1.4; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(m.l, Y(d.exp)); g.lineTo(m.l + pw, Y(d.exp)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = COL.teal; g.lineWidth = 1.6; g.beginPath(); d.cum.forEach(function (p, k) { if (k) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); }); g.stroke();
  d.cum.forEach(function (p) { g.fillStyle = COL.teal; g.beginPath(); g.arc(X(p.x), Y(p.y), 3.2, 0, 6.2832); g.fill(); });
  d.pts.forEach(function (p) { g.strokeStyle = COL.gold; g.lineWidth = 1.8; g.beginPath(); g.arc(X(p.x), Y(p.y), 5, 0, 6.2832); g.stroke(); });
  g.restore();
  var ly = d.exp > 0.5 ? m.t + ph - 54 : m.t + 8, lx = m.l + pw - 206;
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(7,9,12,.8)'; g.fillRect(lx - 6, ly - 4, 208, 52);
  g.strokeStyle = COL.gold; g.lineWidth = 1.8; g.beginPath(); g.arc(lx + 6, ly + 6, 4, 0, 6.2832); g.stroke(); g.fillStyle = COL.ink; g.fillText('each sample on its own', lx + 18, ly + 6);
  g.strokeStyle = COL.teal; g.lineWidth = 1.6; g.beginPath(); g.moveTo(lx, ly + 22); g.lineTo(lx + 12, ly + 22); g.stroke(); g.fillStyle = COL.teal; g.beginPath(); g.arc(lx + 6, ly + 22, 3, 0, 6.2832); g.fill(); g.fillStyle = COL.ink; g.fillText('all samples so far added together', lx + 18, ly + 22);
  g.strokeStyle = COL.pink; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(lx, ly + 38); g.lineTo(lx + 12, ly + 38); g.stroke(); g.setLineDash([]); g.fillStyle = COL.ink; g.fillText('expected: ' + num(d.exp), lx + 18, ly + 38);
}

var IN = 'width:100%;min-width:44px;background:var(--deck2);border:1px solid var(--rim2);border-radius:8px;color:var(--ivory);padding:6px 4px;font:500 .9rem var(--mono);text-align:center';
var TH = 'padding:5px 8px;font:600 .86rem var(--mono);color:var(--gold);text-align:center;border:1px solid var(--rim2);background:var(--deck2)';
var TD = 'padding:5px 6px;text-align:center;border:1px solid var(--rim2);font:500 .86rem var(--mono)';
function grid(top, side, cell, capTop, capSide) {
  var h = '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;max-width:' + (90 + top.length * 96) + 'px;table-layout:fixed"><tr><td style="width:74px"></td><td colspan="' + top.length + '" class="small muted" style="text-align:center;padding-bottom:4px">' + capTop + '</td></tr><tr><td class="small muted" style="text-align:center;padding-right:4px">' + capSide + '</td>' + top.map(function (t) { return '<th style="' + TH + '">' + t + '</th>'; }).join('') + '</tr>';
  side.forEach(function (s, i) { h += '<tr><th style="' + TH + '">' + s + '</th>' + top.map(function (t, j) { return '<td style="' + TD + '">' + cell(i, j) + '</td>'; }).join('') + '</tr>'; });
  return h + '</table></div>';
}
function mark(el, ok) { if (el) el.style.borderColor = ok == null ? '' : ok ? 'var(--ok)' : 'var(--bad)'; }

var WORKED =
  '<details class="lbQ"><summary>Codominance and multiple alleles: ABO blood groups</summary><div style="display:grid;gap:8px;margin-top:8px;font-size:.88rem">' +
  '<p style="margin:0">Codominance is a situation in which both alleles in a heterozygous organism contribute to the phenotype. The gene for ABO blood groups has three alleles: I<sup>A</sup>, I<sup>B</sup> and I<sup>o</sup>. I<sup>A</sup> and I<sup>B</sup> are codominant. I<sup>o</sup> is recessive to both.</p>' +
  '<p style="margin:0">Genotype I<sup>A</sup>I<sup>A</sup> or I<sup>A</sup>I<sup>o</sup>: group A. I<sup>B</sup>I<sup>B</sup> or I<sup>B</sup>I<sup>o</sup>: group B. I<sup>A</sup>I<sup>B</sup>: group AB. I<sup>o</sup>I<sup>o</sup>: group O.</p>' +
  '<p style="margin:0"><b>Example.</b> A mother with blood group A (genotype I<sup>A</sup>I<sup>o</sup>) and a father with blood group B (genotype I<sup>B</sup>I<sup>o</sup>).</p>' +
  grid(['I<sup>B</sup>', 'I<sup>o</sup>'], ['I<sup>A</sup>', 'I<sup>o</sup>'], function (i, j) { return [['I<sup>A</sup>I<sup>B</sup><br>group AB', 'I<sup>A</sup>I<sup>o</sup><br>group A'], ['I<sup>B</sup>I<sup>o</sup><br>group B', 'I<sup>o</sup>I<sup>o</sup><br>group O']][i][j]; }, 'gametes of the father', 'gametes of the mother') +
  '<p style="margin:0">Expected ratio of phenotypes: 1 group AB : 1 group A : 1 group B : 1 group O. The probability that a child has blood group O is 1 in 4 (25%). Two parents with groups A and B can have a child with group O, but only if both are heterozygous.</p></div></details>' +
  '<details class="lbQ"><summary>Sex-linked inheritance: red-green colour blindness</summary><div style="display:grid;gap:8px;margin-top:8px;font-size:.88rem">' +
  '<p style="margin:0">A sex-linked characteristic is a feature in which the gene responsible is located on a sex chromosome. This makes the characteristic more common in one sex than in the other. The gene for red-green colour vision is on the X chromosome. The Y chromosome does not carry this gene.</p>' +
  '<p style="margin:0">X<sup>B</sup> = X chromosome with the allele for normal colour vision (dominant). X<sup>b</sup> = X chromosome with the allele for colour blindness (recessive).</p>' +
  '<p style="margin:0"><b>Example.</b> A mother who is a carrier (X<sup>B</sup>X<sup>b</sup>, normal vision) and a father with normal vision (X<sup>B</sup>Y).</p>' +
  grid(['X<sup>B</sup>', 'Y'], ['X<sup>B</sup>', 'X<sup>b</sup>'], function (i, j) { return [['X<sup>B</sup>X<sup>B</sup><br>girl, normal vision', 'X<sup>B</sup>Y<br>boy, normal vision'], ['X<sup>B</sup>X<sup>b</sup><br>girl, normal vision (carrier)', 'X<sup>b</sup>Y<br>boy, colour-blind']][i][j]; }, 'gametes of the father', 'gametes of the mother') +
  '<p style="margin:0">Expected ratio: 2 girls with normal vision : 1 boy with normal vision : 1 colour-blind boy. The probability that a son is colour-blind is 1 in 2 (50%). A male has only one X chromosome, so one recessive allele is enough to make him colour-blind. A female is colour-blind only if she has the recessive allele on both X chromosomes, so colour blindness is much more common in males.</p></div></details>';

L.add({
  id: 'bio-genetics',
  title: 'Genetic crosses',
  papers: { o: 'Theory papers: genetic diagrams, ratios and probability', a: 'Paper 4: genetic diagrams and the chi-squared test' },
  aim: {
    o: 'Cross plants with known genotypes, count the offspring, and compare the observed ratio of phenotypes with the ratio predicted by a Punnett square.',
    a: 'Carry out monohybrid and dihybrid crosses, and use the chi-squared (χ²) test to decide whether the observed numbers of offspring fit the expected ratio.'
  },
  theory: {
    o: 'Each parent passes on one allele of a gene in each gamete, and gametes fuse at random at fertilisation. A Punnett square shows every possible combination. Two heterozygous parents (Tt × Tt) give an expected ratio of 3 dominant : 1 recessive. A test cross (Tt × tt) gives 1 : 1. These are probabilities, so real counts are close to the ratio but rarely exactly equal to it.',
    a: 'Two genes on different chromosomes assort independently, so AaBb × AaBb gives 9 : 3 : 3 : 1 and the test cross AaBb × aabb gives 1 : 1 : 1 : 1. The χ² test compares observed numbers (O) with expected numbers (E): χ² = Σ (O − E)² ÷ E, with degrees of freedom = number of classes − 1. If χ² is smaller than the critical value at p = 0.05, the difference is not significant and is put down to chance.'
  },
  apparatus: ['pea plants, maize cobs and snapdragon plants of known genotype', 'fruit flies and sweet pea plants (A Level)', 'small paintbrush and paper bags for controlled pollination', 'tray for sorting and counting the offspring', 'calculator', 'table of critical values of χ² (A Level)'],
  method: {
    o: [
      'Choose the organism and the characteristic, then choose the genotype of each parent. Start with two pure-breeding parents, for example TT × tt.',
      'Complete the Punnett square: type the genotype of the offspring in each box. Then type the ratio of phenotypes that you expect.',
      'Cross the parents. Sort the offspring into groups, count each phenotype and record your counts.',
      'Work out the observed ratio: divide each number by the smallest number. Type your ratio in the last column of the table.',
      'Now cross two heterozygous plants (two of the F1 plants, for example Tt × Tt). Then do a test cross: heterozygous × homozygous recessive (Tt × tt).',
      'Repeat one cross with a small sample and with a large sample. The graph shows which is closer to the expected ratio.',
      'Try the snapdragon crosses to see codominance, and read the worked examples on blood groups and colour blindness.'
    ],
    a: [
      'Choose a dihybrid cross and the genotype of each parent. Start with two pure-breeding parents, for example TTPP × ttpp, to make the F1.',
      'Complete the Punnett square, then type the ratio of phenotypes that you expect if the two genes assort independently.',
      'Cross the parents. Sort the offspring into groups, count each phenotype and record your counts.',
      'Cross two F1 individuals (TtPp × TtPp) and count at least 100 offspring. Then do the test cross TtPp × ttpp.',
      'Test each set of counts with χ²: work out the expected numbers, (O − E)² ÷ E for each class, χ² and the degrees of freedom. Compare χ² with the critical value at p = 0.05 and write the conclusion.',
      'Repeat for the two sweet pea crosses. Decide whether each fits the ratio from its Punnett square, and explain any result that does not.'
    ]
  },
  safety: {
    o: [
      'Count a large sample. Chance has a big effect on the ratio in a small sample.',
      'Sort the offspring into groups before you count them, and count each group twice.',
      'Write the dominant allele as a capital letter and write it first: Tt, not tT.',
      'In a real cross, stop the plants pollinating themselves: remove the anthers before they are ripe, transfer the pollen with a paintbrush and cover the flower with a bag.'
    ],
    a: [
      'Use a sample large enough to give an expected number of at least 5 in every class. The χ² test is not reliable below this.',
      'Use the actual numbers counted in the χ² test, never percentages or ratios.',
      'Keep the two alleles of one gene together and write the dominant allele first: TtPp, not TPtp.',
      'In a real cross, fruit flies are anaesthetised for counting, and the parent flies are removed before the offspring emerge so that they are not counted.',
      'Plants must be stopped from self-pollinating: remove the anthers before they are ripe and cover the flowers with bags.'
    ]
  },
  setup: function (b) {
    var C = b.col, A = b.art, AL = b.level === 'a';
    var list = CROSS.filter(function (x) { return AL || x.lv.indexOf('o') >= 0; });
    var cur = list[0], P = cur.def.slice(), pun = {}, kids = null, truth = null, lay = null, shown = 0, sortK = 0, sorted = false, counted = false, tries = 0, sampleN = 0, cob = null;
    var chi = {}, chiSel = null, chiSeen = 0, lastAn = { samples: [], by: {}, order: [], bad: [] };
    var X0 = 10, X1 = 630, Y0 = 126, Y1 = 424;

    function key() { return cur.id + '|' + P[0] + '|' + P[1]; }
    function parOpts(x) { return x.par.map(function (gs, i) { return [i, gText(x, gs) + ': ' + describe(x, gs)]; }); }
    function sizeOpts(x) { return x.org === 'maize' ? [[200, 'a small cob (about 200 grains)'], [300, 'a medium cob (about 300 grains)'], [400, 'a large cob (about 400 grains)']] : [[20, '20'], [50, '50'], [100, '100'], [200, '200'], [400, '400']]; }
    function setOpts(ctl, opts, v) { ctl.el.innerHTML = opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join(''); ctl.set(v); }
    function crossText(x, i, j) { return gText(x, x.par[i]) + ' × ' + gText(x, x.par[j]); }
    function crossHTML(x, i, j) { return gHTML(x, x.par[i]) + ' × ' + gHTML(x, x.par[j]); }
    function ready() { var s = pun[key()]; return !!(s && s.grid && s.ratio); }
    function kind() {
      var a = cur.par[P[0]], c = cur.par[P[1]], n = cur.genes.length, j, homA = true, homC = true, hetA = true, hetC = true, recA = true, recC = true;
      for (j = 0; j < n; j++) {
        if (a.charAt(2 * j) === a.charAt(2 * j + 1)) hetA = false; else homA = false;
        if (c.charAt(2 * j) === c.charAt(2 * j + 1)) hetC = false; else homC = false;
        if (a.charAt(2 * j) !== cur.genes[j][1]) recA = false; if (c.charAt(2 * j) !== cur.genes[j][1]) recC = false;
      }
      if (homA && homC && a !== c) return 'This is a cross between two different pure-breeding parents. Their offspring are the F1 generation.';
      if (hetA && hetC) return 'Both parents are heterozygous, as in a cross between two F1 individuals. Their offspring are the F2 generation.';
      if (!cur.codom && !cur.phen && ((hetA && recC) || (hetC && recA))) return 'This is a test cross: a heterozygous parent crossed with a homozygous recessive parent.';
      if (a === c) return 'Both parents are pure-breeding and have the same genotype.';
      return '';
    }

    /* ----- controls ----- */
    var cCross = b.control({ id: 'cross', label: 'Organism and characteristic', type: 'select', value: cur.id, options: list.map(function (x) { return [x.id, x.name]; }), onChange: function (v) { cur = BYID[v] || list[0]; P = cur.def.slice(); setOpts(cP1, parOpts(cur), P[0]); setOpts(cP2, parOpts(cur), P[1]); setOpts(cN, sizeOpts(cur), cur.org === 'maize' ? 300 : 100); newCross(); } });
    var cP1 = b.control({ id: 'p1', label: 'Parent 1', type: 'select', value: P[0], options: parOpts(cur), onChange: function (v) { P[0] = +v; newCross(); } });
    var cP2 = b.control({ id: 'p2', label: 'Parent 2', type: 'select', value: P[1], options: parOpts(cur), onChange: function (v) { P[1] = +v; newCross(); } });
    var cN = b.control({ id: 'n', label: 'Offspring to collect', type: 'select', value: 100, options: sizeOpts(cur) });
    var cAuto = b.control({ id: 'auto', label: 'Count the offspring for me', type: 'toggle', value: false, onChange: function () { if (kids && !counted) renderCount(); } });

    function newCross() {
      kids = null; truth = null; sorted = false; sortK = 0; counted = false; tries = 0;
      renderPun(); renderCount(); ui();
      var k = kind();
      b.note((k ? k + ' ' : '') + (ready() ? 'Your Punnett square for this cross is complete. Cross the parents to collect the offspring.' : 'Complete the Punnett square below before you cross the parents.'));
      renderGraph(); b.redraw();
    }
    function ui() { breedBtn.disabled = !ready(); sortBtn.disabled = !kids || sorted; breedBtn.textContent = kids ? 'Cross the parents again (new sample)' : 'Cross the parents'; }

    /* ----- the stage ----- */
    b.stageSize(640, 430);
    b.draw(function (g) {
      [0, 1].forEach(function (i) {
        var gs = cur.par[P[i]], k = classOf(cur, gs), tx = i ? 414 : 226, al = i ? 'left' : 'right';
        icon(g, cur, k, i ? 372 : 268, 56, 62);
        A.label(g, 'Parent ' + (i + 1), tx, 32, { align: al, size: 11 });
        A.label(g, gText(cur, gs), tx, 53, { align: al, size: 17, bold: true, color: C.ink });
        A.label(g, cur.cls[k], tx, 75, { align: al, size: 12, color: C.gold });
      });
      A.label(g, '×', 320, 56, { align: 'center', size: 22, color: C.ink });
      A.line(g, [[16, 104], [624, 104]], C.rim, 1);
      if (!kids) {
        A.label(g, ready() ? 'Cross the parents to collect the offspring.' : 'Complete the Punnett square first.', 320, 250, { align: 'center', size: 13 });
        A.label(g, cur.org === 'maize' ? 'Each grain on the cob will be one offspring.' : 'The offspring will appear here.', 320, 272, { align: 'center', size: 11, color: C.faint });
        return;
      }
      var k = sortK * sortK * (3 - 2 * sortK), n = Math.floor(shown * kids.length + 1e-6), i, a, q;
      A.label(g, 'Offspring: sample ' + sampleN + (sorted ? ', sorted into groups. Each full row has ' + (lay.B.groups.some(function (G) { return G.per === 20; }) ? '10 or 20' : '10') + '.' : cur.org === 'maize' ? ' (one cob)' : ''), 16, 116, { size: 11 });
      if (cob && k < 1) {
        g.save(); g.globalAlpha = 1 - k;
        A.rect(g, cob.x - 8, cob.y - 7, cob.w + 16, cob.h + 14, '#5a4a26', '#8a6a45', cob.h / 2);
        g.strokeStyle = '#6fae5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(cob.x - 4, cob.y + cob.h / 2); g.quadraticCurveTo(cob.x - 26, cob.y + cob.h / 2 - 34, cob.x - 14, cob.y - 16); g.moveTo(cob.x - 4, cob.y + cob.h / 2); g.quadraticCurveTo(cob.x - 28, cob.y + cob.h / 2 + 34, cob.x - 14, cob.y + cob.h + 16); g.stroke();
        g.restore();
        if (k === 0) A.label(g, 'maize cob', cob.x + cob.w / 2, cob.y + cob.h + 22, { align: 'center', size: 11 });
      }
      for (i = 0; i < n; i++) { a = lay.A.pts[i]; q = lay.B.pts[i]; icon(g, cur, kids[i], a.x + (q.x - a.x) * k, a.y + (q.y - a.y) * k, lay.A.s + (lay.B.s - lay.A.s) * k); }
      if (sorted && sortK >= 1) lay.B.groups.forEach(function (G) { A.label(g, cur.cls[G.k].replace(', ', ',\n'), G.x + G.w / 2, Y0 + (cur.cls[G.k].indexOf(', ') < 0 ? 14 : 6), { align: 'center', size: 11, color: C.gold }); });
    });

    function layGrid() {
      var n = kids.length, W = X1 - X0, H = Y1 - Y0 - 6, pts = [], i;
      if (cur.org === 'maize') {
        var tp = [4, 2, 1, 0, 0, 0, 0, 0, 0, 1, 2, 4], M = cob.M, s = Math.min(20, 560 / M), rh = s * 0.94, y0 = Y0 + 14, r, c;
        cob.w = M * s; cob.h = 12 * rh; cob.x = 330 - cob.w / 2; cob.y = y0;
        for (r = 0; r < 12; r++) for (c = 0; c < M - tp[r]; c++) pts.push({ x: cob.x + (tp[r] / 2 + c + 0.5) * s, y: y0 + (r + 0.5) * rh });
        return { s: s, pts: pts };
      }
      var cols = Math.ceil(Math.sqrt(n * W / H)), rows = Math.ceil(n / cols), sz = Math.min(46, W / cols, H / rows), x0 = 320 - cols * sz / 2;
      for (i = 0; i < n; i++) pts.push({ x: x0 + (i % cols + 0.5) * sz, y: Y0 + 6 + (Math.floor(i / cols) + 0.5) * sz });
      return { s: sz, pts: pts };
    }
    function laySorted() {
      var ks = [], per = [], units = 0, rowsMax = 0, pts = [], groups = [];
      truth.forEach(function (c, k) { if (c > 0) ks.push(k); });
      ks.forEach(function (k) { var p = truth[k] > 150 ? 20 : 10; per.push(p); units += p + (p === 20 ? 1.5 : 0.5); rowsMax = Math.max(rowsMax, Math.ceil(truth[k] / p)); });
      units += (ks.length - 1) * 1.8;
      var s = Math.min(26, (X1 - X0) / units, (Y1 - Y0 - 36) / (rowsMax + Math.floor((rowsMax - 1) / 5) * 0.5)), x = 320 - units * s / 2;
      ks.forEach(function (k, j) { var w = (per[j] + (per[j] === 20 ? 1.5 : 0.5)) * s; groups.push({ k: k, x: x, w: w, per: per[j], n: 0 }); x += w + 1.8 * s; });
      kids.forEach(function (k, i) { var G = groups[ks.indexOf(k)], q = G.n++, col = q % G.per, row = Math.floor(q / G.per); pts[i] = { x: G.x + (col + 0.5 + Math.floor(col / 5) * 0.5) * s, y: Y0 + 36 + (row + 0.5 + Math.floor(row / 5) * 0.5) * s }; });
      return { s: s, pts: pts, groups: groups };
    }

    var breedBtn = b.action('Cross the parents', function () {
      if (!ready()) { b.note('Complete the Punnett square and the expected ratio first. A prediction made after seeing the results is not a prediction.', 'bad'); return; }
      var n = cN(), h1 = haps(cur, cur.par[P[0]]), h2 = haps(cur, cur.par[P[1]]), r = cur.r || 0.5, i, mx = 0;
      cob = null;
      if (cur.org === 'maize') { cob = { M: Math.round((n + 14) / 12) + Math.round(b.rand(-1.49, 1.49)) }; n = 12 * cob.M - 14; }
      kids = []; truth = cur.cls.map(function () { return 0; });
      for (i = 0; i < n; i++) { var k = classOf(cur, zygote(cur, gamete(h1, r), gamete(h2, r))); kids.push(k); truth[k]++; }
      b.rows().forEach(function (rw) { if (+rw.n > mx) mx = +rw.n; });
      sampleN = mx + 1; sorted = false; sortK = 0; counted = false; tries = 0;
      lay = { A: layGrid() }; lay.B = laySorted();
      shown = 0; b.tween(700, function (q) { shown = q; }, function () { shown = 1; });
      renderCount(); ui();
      b.note('Sample ' + sampleN + ': ' + (cob ? 'the cob has ripened. Each grain is one offspring.' : n + ' offspring have been collected.') + ' Count each phenotype and record your counts. Sorting them into groups first makes counting quicker and more accurate.');
    }, { gold: true, id: 'breed' });
    var sortBtn = b.action('Sort the offspring into groups', function () {
      if (!kids || sorted) return;
      sorted = true; ui(); b.tween(900, function (q) { sortK = q; }, function () { sortK = 1; });
    }, { id: 'sort' });

    /* ----- counting ----- */
    var cntBox = b.panel('Count the offspring', 'left'), punBox = b.panel('Punnett square', 'left');
    function tol(n) { return n <= 60 ? 0 : Math.round(n * 0.015); }
    function renderCount() {
      cntBox.parentNode.hidden = !kids; if (!kids) { cntBox.innerHTML = ''; return; }
      var auto = cAuto();
      cntBox.innerHTML = '<p class="small muted" style="margin:0">Count the ' + esc(cur.what) + ' with each phenotype and type the numbers. Type 0 if there are none.</p>' +
        '<div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(132px,1fr))">' + cur.cls.map(function (nm, k) { return '<label class="lbCtl" style="text-transform:none;letter-spacing:0;font-size:.8rem"><span>' + esc(nm) + '</span><input class="lbIn" type="number" min="0" step="1" inputmode="numeric" id="lb-cnt-' + k + '"' + (auto ? ' value="' + truth[k] + '"' : '') + (counted ? ' disabled' : '') + '></label>'; }).join('') + '</div>' +
        '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-cntrec"' + (counted ? ' disabled' : '') + '>Record the counts</button></div><div class="lbNote" id="lb-cntmsg" hidden></div>';
      cntBox.querySelector('#lb-cntrec').addEventListener('click', recordCounts);
    }
    function cntMsg(html, kind) { var m = cntBox.querySelector('#lb-cntmsg'); if (!m) return; m.hidden = !html; m.className = 'lbNote' + (kind ? ' ' + kind : ''); m.innerHTML = html; }
    function recordCounts() {
      if (!kids || counted) return;
      var n = kids.length, t = tol(n), vals = [], bad = [], e = ratio(cur, P[0], P[1]), total = 0, k;
      cur.cls.forEach(function (nm, k) { var el = cntBox.querySelector('#lb-cnt-' + k), v = el.value === '' ? NaN : parseFloat(el.value), ok = isFinite(v) && v >= 0 && v % 1 === 0 && Math.abs(v - truth[k]) <= t; vals.push(v); mark(el, ok); if (!ok) bad.push(k); });
      if (bad.length && tries < 1) {
        tries++; vals.forEach(function (v) { total += isFinite(v) ? v : 0; });
        cntMsg('Not quite: check ' + joinAnd(bad.map(function (k) { return '<b>' + esc(cur.cls[k]) + '</b>'; })) + '. Your numbers add up to ' + total + ', but there are ' + n + ' ' + esc(cur.what) + ' in this sample. ' + (sorted ? 'Count the full rows first, then add the part row.' : 'Sort the offspring into groups, then count the full rows of ten.'), 'bad');
        return;
      }
      var fin = vals.map(function (v, k) { return bad.indexOf(k) >= 0 ? truth[k] : v; }), mn = Infinity, tot = 0, label = 'Sample ' + sampleN + ': ' + crossText(cur, P[0], P[1]);
      fin.forEach(function (v, k) { if (e[k] > 0 || v > 0) { tot += v; if (v > 0 && v < mn) mn = v; } });
      counted = true;
      for (k = 0; k < cur.cls.length; k++) if (e[k] > 0 || fin[k] > 0) { var row = { cross: label, ph: cur.cls[k], O: fin[k], n: sampleN, key: key(), k: k, tot: tot, mn: isFinite(mn) ? mn : 0, r: '' }; if (bad.indexOf(k) >= 0) row._flag = { O: 1 }; b.record(row); }
      renderCount();
      if (bad.length) { b.toast('Recorded with the true numbers: ' + bad.map(function (k) { return cur.cls[k] + ' = ' + truth[k]; }).join(', ')); cntMsg('Your count was still not right, so the true numbers have been recorded and marked ⚠ in the table.', 'bad'); }
      else cntMsg('Sample ' + sampleN + ' is in the table.', 'ok');
      var many = e.filter(function (v) { return v > 0; }).length > 1;
      if (many && tot < 50) b.note('Sample ' + sampleN + ' is recorded, but ' + tot + ' offspring is a small sample. Chance has a big effect on a small sample, so the ratio may be far from the expected one. Cross the same parents again and collect more.', 'gold');
      else b.note('Sample ' + sampleN + ' is recorded. ' + (many ? (AL ? 'Now test your counts with χ² in the panel beside the table.' : 'Now work out the observed ratio: divide each number by the smallest number and type your answers in the table.') : 'All the offspring have the same phenotype. Next, cross two of these offspring with each other.') + ' To add another sample, cross the same parents again.', 'ok');
    }

    /* ----- the Punnett square ----- */
    function normal(v) {
      v = String(v == null ? '' : v).replace(/\s+/g, ''); if (cur.codom) v = v.replace(/c/gi, '').toUpperCase();
      var n = cur.genes.length, out = [], p, j;
      if (v.length !== 2 * n) return '';
      for (p = 0; p < n; p++) { var a = v.charAt(2 * p), c = v.charAt(2 * p + 1); for (j = 0; j < n; j++) if (cur.genes[j].indexOf(a) >= 0 && cur.genes[j].indexOf(c) >= 0 && out[j] == null) { out[j] = cur.genes[j].indexOf(a) <= cur.genes[j].indexOf(c) ? a + c : c + a; break; } if (j === n) return ''; }
      return out.join('');
    }
    function ratioText(e, bold) { var ks = []; e.forEach(function (v, k) { if (v > 0) ks.push(k); }); return ks.length === 1 ? 'all ' + esc(cur.cls[ks[0]]) : ks.map(function (k) { return (bold ? '<b>' + e[k] + '</b> ' : e[k] + ' ') + esc(cur.cls[k]); }).join(' : '); }
    function renderPun(msg, kd) {
      var st = pun[key()] || (pun[key()] = { grid: false, ratio: false, t1: 0, t2: 0 }), g1 = gameteList(cur, cur.par[P[0]]), g2 = gameteList(cur, cur.par[P[1]]), e = ratio(cur, P[0], P[1]);
      var h = '<p class="small muted" style="margin:0">' + esc(cur.key) + '</p><p style="margin:0;font-size:.9rem">Parent 1: <b class="lbMono">' + gHTML(cur, cur.par[P[0]]) + '</b> (' + esc(cur.cls[classOf(cur, cur.par[P[0]])]) + ') × Parent 2: <b class="lbMono">' + gHTML(cur, cur.par[P[1]]) + '</b> (' + esc(cur.cls[classOf(cur, cur.par[P[1]])]) + ')</p>';
      if (cur.genes.length > 1) h += '<p class="small muted" style="margin:0">Each gamete carries one allele of each gene. The square assumes that the two genes assort independently.</p>';
      h += grid(g2.map(function (s) { return gHTML(cur, s); }), g1.map(function (s) { return gHTML(cur, s); }), function (i, j) {
        var ans = zygote(cur, g1[i], g2[j]);
        return st.grid ? '<span style="color:var(--ok)">' + gHTML(cur, ans) + '</span>' : '<input style="' + IN + '" id="lb-pun-' + i + '-' + j + '" data-ans="' + ans + '" maxlength="8" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Genotype of offspring, row ' + (i + 1) + ', column ' + (j + 1) + '">';
      }, 'gametes of parent 2', 'gametes of parent 1');
      if (!st.grid) h += '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-puncheck">Check the Punnett square</button>' + (st.t1 >= 2 ? '<button type="button" class="btn sm" id="lb-punshow">Show me the answers</button>' : '') + '</div>';
      else if (!st.ratio) {
        h += '<p style="margin:0;font-size:.9rem"><b>Expected ratio of phenotypes.</b> Count the boxes that give each phenotype. Type 0 for a phenotype that does not appear.</p><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end">' + cur.cls.map(function (nm, k) { return '<label style="display:grid;gap:4px;font-size:.76rem;color:var(--dim)">' + esc(nm) + '<input style="' + IN + ';width:84px" type="number" min="0" step="any" id="lb-rat-' + k + '"></label>'; }).join('<span style="padding-bottom:7px">:</span>') + '</div>' +
          '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-ratcheck">Check the ratio</button>' + (st.t2 >= 2 ? '<button type="button" class="btn sm" id="lb-ratshow">Show me the ratio</button>' : '') + '</div>';
      } else h += '<p style="margin:0;font-size:.9rem">Expected ratio of phenotypes: ' + ratioText(e, true) + '.</p>';
      h += '<div class="lbNote' + (kd ? ' ' + kd : '') + '" id="lb-punmsg"' + (msg ? '' : ' hidden') + '>' + (msg || '') + '</div>';
      punBox.innerHTML = h;
      var q = function (s) { return punBox.querySelector(s); };
      if (q('#lb-puncheck')) q('#lb-puncheck').addEventListener('click', function () {
        var wrong = 0, split = false, eg = zygote(cur, g1[0], g2[0]), vals = [];
        [].forEach.call(punBox.querySelectorAll('input[data-ans]'), function (el) { var ok = normal(el.value) === el.dataset.ans; mark(el, ok); vals.push(el.value); if (!ok) { wrong++; if (el.value.replace(/\s+/g, '').length === el.dataset.ans.length && cur.genes.length > 1) split = true; } });
        if (!wrong) { st.grid = true; renderPun('Correct. Now work out the expected ratio of phenotypes from your square.', 'ok'); return; }
        st.t1++;
        renderPun(wrong + (wrong === 1 ? ' box is' : ' boxes are') + ' not right (outlined in red). Each offspring gets one allele of each gene from each parent, so join the gamete at the side to the gamete at the top. ' + (cur.codom ? 'Type R for C<sup>R</sup> and W for C<sup>W</sup>, for example RW.' : split ? 'Keep the two alleles of one gene together and write the dominant allele first, for example ' + esc(eg) + '.' : 'Capital and small letters are different alleles: write the dominant allele first, for example ' + esc(eg) + '.'), 'bad');
        [].forEach.call(punBox.querySelectorAll('input[data-ans]'), function (el, i) { el.value = vals[i]; mark(el, normal(el.value) === el.dataset.ans); });
      });
      if (q('#lb-punshow')) q('#lb-punshow').addEventListener('click', function () { st.grid = true; renderPun('The answers are shown. Study how each box joins one gamete from each parent, then work out the expected ratio.', 'gold'); });
      if (q('#lb-ratcheck')) q('#lb-ratcheck').addEventListener('click', function () {
        var v = cur.cls.map(function (nm, k) { var t = q('#lb-rat-' + k).value; return t === '' ? 0 : parseFloat(t); }), c = 0, ok = true, k;
        for (k = 0; k < e.length; k++) if (e[k] > 0) { c = v[k] / e[k]; break; }
        if (!(c > 0)) ok = false; else for (k = 0; k < e.length; k++) if (!isFinite(v[k]) || Math.abs(v[k] - c * e[k]) > 0.02 * c * Math.max.apply(null, e)) ok = false;
        if (ok) { st.ratio = true; renderPun('Correct: the expected ratio is ' + ratioText(e) + '. Now cross the parents and see how close the real numbers are.', 'ok'); ui(); b.note('Your prediction is made. Cross the parents to collect the offspring.', 'ok'); b.redraw(); return; }
        st.t2++; renderPun('That is not the ratio shown by your square. Work out the phenotype of each box, then count how many boxes give each phenotype' + (cur.phen ? '. Remember that a plant has purple flowers only if it has at least one A and at least one B.' : cur.codom ? '. A heterozygous plant has its own phenotype here.' : '. A box with at least one dominant allele shows the dominant phenotype.'), 'bad');
        cur.cls.forEach(function (nm, k) { var el = q('#lb-rat-' + k); if (el && v[k]) el.value = v[k]; });
      });
      if (q('#lb-ratshow')) q('#lb-ratshow').addEventListener('click', function () { st.ratio = true; renderPun('The expected ratio is ' + ratioText(e) + '.', 'gold'); ui(); b.redraw(); });
    }

    /* ----- results ----- */
    b.table({ title: 'Results table', columns: [
      { id: 'cross', head: 'Sample and cross', text: true },
      { id: 'ph', head: 'Phenotype of offspring', text: true },
      { id: 'O', head: AL ? 'Observed number O' : 'Number of offspring', dp: 0 },
      AL ? { id: 'rc', head: 'Observed ratio (O ÷ smallest O)', dp: 2, calc: function (r) { return r.mn > 0 ? r.O / r.mn : NaN; } }
         : { id: 'r', head: 'Observed ratio (number ÷ smallest number)', edit: true, placeholder: 'your answer' }
    ], empty: 'No counts yet. Complete the Punnett square, cross the parents, then count the offspring and record your counts.' });
    b.rows().forEach(function (r) { if (r.key && BYID[String(r.key).split('|')[0]]) pun[r.key] = { grid: true, ratio: true, t1: 0, t2: 0 }; });

    function analyse(rows) {
      var sm = {}, samples = [], by = {}, order = [], bad = [];
      rows.forEach(function (r) {
        var p = String(r.key || '').split('|'), x = BYID[p[0]], O = parseFloat(r.O);
        if (!x || !x.par[p[1]] || !x.par[p[2]] || !isFinite(O) || !(r.k >= 0 && r.k < x.cls.length)) return;
        var id = r.n + '#' + r.key;
        if (!sm[id]) samples.push(sm[id] = { n: +r.n, key: r.key, x: x, p: [+p[1], +p[2]], O: [], typed: [] });
        sm[id].O[r.k] = O; sm[id].typed[r.k] = r.r;
      });
      samples = samples.filter(function (S) {
        S.e = ratio(S.x, S.p[0], S.p[1]); S.ks = []; S.e.forEach(function (v, k) { if (v > 0) S.ks.push(k); });
        if (!S.ks.every(function (k) { return S.O[k] != null; })) { bad.push(S.n); return false; }
        S.tot = sum(S.ks.map(function (k) { return S.O[k]; })); S.E = S.ks.map(function (k) { return S.tot * S.e[k] / sum(S.e); });
        S.chi = sum(S.ks.map(function (k, i) { return Math.pow(S.O[k] - S.E[i], 2) / S.E[i]; }));
        if (!by[S.key]) { by[S.key] = { key: S.key, x: S.x, p: S.p, e: S.e, ks: S.ks, samples: [] }; order.push(S.key); }
        by[S.key].samples.push(S); return S.tot > 0;
      });
      order.forEach(function (k) { var K = by[k]; K.O = K.x.cls.map(function (nm, c) { return sum(K.samples.map(function (S) { return S.O[c]; })); }); K.tot = sum(K.ks.map(function (c) { return K.O[c]; })); K.chi = sum(K.ks.map(function (c) { var E = K.tot * K.e[c] / sum(K.e); return Math.pow(K.O[c] - E, 2) / E; })); });
      return { samples: samples, by: by, order: order, bad: bad };
    }
    function obsRatio(O, ks) { var mn = Infinity; ks.forEach(function (k) { if (O[k] > 0 && O[k] < mn) mn = O[k]; }); return ks.map(function (k) { return (O[k] / mn).toFixed(2); }).join(' : '); }
    function countsText(x, O, ks) { return joinAnd(ks.map(function (k) { return '<b>' + O[k] + '</b> ' + esc(x.cls[k]); })); }

    /* ----- chi-squared, step by step (A Level) ----- */
    var chiBox = AL ? b.panel('Chi-squared (χ²) test', 'right') : null;
    var CONC = [['', 'Choose your conclusion'], ['a', 'χ² is less than the critical value. The difference is not significant: it is due to chance. Accept the null hypothesis.'], ['w1', 'χ² is less than the critical value. The difference is significant. Reject the null hypothesis.'], ['r', 'χ² is greater than the critical value. The difference is significant: it is not due to chance alone. Reject the null hypothesis.'], ['w2', 'χ² is greater than the critical value. The difference is due to chance. Accept the null hypothesis.']];
    function renderChi(msg, kd) {
      if (!AL) return;
      var Ss = lastAn.samples.filter(function (S) { return S.ks.length > 1; });
      if (!Ss.length) { chiBox.innerHTML = '<p class="small muted" style="margin:0">Record the counts for a cross that gives two or more phenotypes. Then test your counts here, one step at a time.</p>'; return; }
      var newest = Ss[Ss.length - 1].n;
      if (newest > chiSeen) { chiSeen = newest; chiSel = newest; }
      var S = Ss.filter(function (s) { return s.n === chiSel; })[0]; if (!S) { S = Ss[Ss.length - 1]; chiSel = S.n; }
      var st = chi[S.n] || (chi[S.n] = { E: {}, T: {}, chi: '', df: '', crit: '', conc: '', fail: 0, at: -1, marks: {} }), x = S.x, rt = S.ks.map(function (k) { return S.e[k]; }).join(' : ');
      function inp(id, val, w) { return '<input type="number" step="any" id="lb-' + id + '" value="' + esc(val == null ? '' : val) + '"' + (st.done ? ' disabled' : '') + (w ? ' style="width:' + w + 'px"' : '') + '>'; }
      var h = '<label class="lbCtl"><span>Sample to test</span><select id="lb-chisel">' + Ss.map(function (s) { return '<option value="' + s.n + '"' + (s.n === S.n ? ' selected' : '') + '>Sample ' + s.n + ': ' + esc(crossText(s.x, s.p[0], s.p[1])) + ' (' + s.tot + ' offspring)</option>'; }).join('') + '</select></label>' +
        '<p style="margin:0;font-size:.88rem"><b>Null hypothesis:</b> there is no significant difference between the observed numbers and the numbers expected from a ' + rt + ' ratio.</p>' +
        '<p class="small muted" style="margin:0"><b>Steps 1 and 2.</b> Work out the expected number E for each class, then (O − E)² ÷ E. Give your answers to 2 decimal places.</p>' +
        '<div class="lbScroll" style="max-height:none"><table class="lbTable"><tr><th>Phenotype</th><th>Observed O</th><th>Expected ratio</th><th>Expected number E</th><th>(O − E)² ÷ E</th></tr>' +
        S.ks.map(function (k) { return '<tr><td class="t">' + esc(x.cls[k]) + '</td><td>' + S.O[k] + '</td><td>' + S.e[k] + '</td><td>' + inp('chiE-' + k, st.E[k]) + '</td><td>' + inp('chiT-' + k, st.T[k]) + '</td></tr>'; }).join('') +
        '<tr><td class="t"><b>Total</b></td><td>' + S.tot + '</td><td>' + sum(S.e) + '</td><td></td><td></td></tr></table></div>' +
        '<div style="display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:end" class="lbPend" >' +
        '<label><b>Step 3.</b> χ² = Σ (O − E)² ÷ E' + inp('chi2', st.chi) + '</label><label><b>Step 4.</b> Degrees of freedom' + inp('chidf', st.df) + '</label><label><b>Step 5.</b> Critical value at p = 0.05' + inp('chicrit', st.crit) + '</label></div>' +
        '<div class="lbScroll" style="max-height:none"><table class="lbTable"><tr><th rowspan="2">Degrees of freedom</th><th colspan="3">Critical values of χ² at probability p</th></tr><tr><th>p = 0.10</th><th>p = 0.05</th><th>p = 0.01</th></tr><tr><td>1</td><td>2.71</td><td>3.84</td><td>6.64</td></tr><tr><td>2</td><td>4.61</td><td>5.99</td><td>9.21</td></tr><tr><td>3</td><td>6.25</td><td>7.82</td><td>11.34</td></tr></table></div>' +
        '<label class="lbCtl" style="text-transform:none;letter-spacing:0;font-size:.8rem"><span><b>Step 6.</b> Conclusion</span><select id="lb-chiconc"' + (st.done ? ' disabled' : '') + ' style="white-space:normal">' + CONC.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === st.conc ? ' selected' : '') + '>' + esc(c[1]) + '</option>'; }).join('') + '</select></label>' +
        (st.done ? '' : '<div class="lbActions"><button type="button" class="btn sm gold" id="lb-chicheck">Check my working</button>' + (st.fail >= 2 ? '<button type="button" class="btn sm" id="lb-chishow">Show me this step</button>' : '') + '</div>') +
        '<div class="lbNote' + (kd ? ' ' + kd : '') + '" id="lb-chimsg"' + (msg ? '' : ' hidden') + '>' + (msg || '') + '</div>';
      chiBox.innerHTML = h;
      var q = function (s) { return chiBox.querySelector(s); };
      for (var id in st.marks) mark(q('#lb-' + id), st.marks[id]);
      q('#lb-chisel').addEventListener('change', function () { chiSel = +this.value; var d = chi[chiSel]; renderChi(d && d.done ? d.text : '', d && d.done ? (d.rej ? 'gold' : 'ok') : ''); });
      function read() { S.ks.forEach(function (k) { st.E[k] = q('#lb-chiE-' + k).value; st.T[k] = q('#lb-chiT-' + k).value; }); st.chi = q('#lb-chi2').value; st.df = q('#lb-chidf').value; st.crit = q('#lb-chicrit').value; st.conc = q('#lb-chiconc').value; }
      chiBox.addEventListener('input', function () { if (!st.done && q('#lb-chi2')) read(); });
      if (st.done) return;
      var df = S.ks.length - 1, crit = CRIT[df], T = S.ks.map(function (k, i) { return Math.pow(S.O[k] - S.E[i], 2) / S.E[i]; }), rej = S.chi > crit;
      function step() {
        var m = {}, ok = true, f = parseFloat, i, k, v;
        /* step 1: expected numbers */
        S.ks.forEach(function (k, i) { var good = Math.abs(f(st.E[k]) - S.E[i]) <= 0.051; m['chiE-' + k] = good; if (!good) ok = false; });
        if (!ok) return { at: 0, m: m, msg: '<b>Step 1.</b> Expected number = total number of offspring × that class’s share of the ratio. The ratio ' + rt + ' has ' + sum(S.e) + ' parts, so the first class is ' + S.tot + ' × ' + S.e[S.ks[0]] + ' ÷ ' + sum(S.e) + '. The expected numbers must add up to ' + S.tot + '. They do not have to be whole numbers.' };
        /* step 2: (O − E)² ÷ E */
        S.ks.forEach(function (k, i) { var mine = f(st.E[k]), alt = Math.pow(S.O[k] - mine, 2) / mine, v = f(st.T[k]), good = Math.abs(v - T[i]) <= Math.max(0.06, 0.02 * T[i]) || Math.abs(v - alt) <= Math.max(0.011, 0.01 * alt); m['chiT-' + k] = good; if (!good) ok = false; });
        if (!ok) return { at: 1, m: m, msg: '<b>Step 2.</b> For each class, subtract E from O, square the answer, then divide by E. Squaring removes any minus sign, so every value is positive.' };
        /* step 3: chi-squared */
        v = f(st.chi); var mineSum = sum(S.ks.map(function (k) { return f(st.T[k]); }));
        m.chi2 = Math.abs(v - S.chi) <= Math.max(0.1, 0.02 * S.chi) || Math.abs(v - mineSum) <= 0.011;
        if (!m.chi2) return { at: 2, m: m, msg: '<b>Step 3.</b> χ² is the sum (Σ) of the values in the last column. Add them up.' };
        m.chidf = f(st.df) === df;
        if (!m.chidf) return { at: 3, m: m, msg: '<b>Step 4.</b> Degrees of freedom = number of classes − 1' + (f(st.df) === S.ks.length ? ', not the number of classes' : '') + '. Count the phenotype classes in your table.' };
        m.chicrit = Math.abs(f(st.crit) - crit) < 0.006;
        if (!m.chicrit) return { at: 4, m: m, msg: '<b>Step 5.</b> Read the critical value from the table: use the row for ' + df + ' degree' + (df === 1 ? '' : 's') + ' of freedom and the column for p = 0.05.' };
        m.chiconc = st.conc === (rej ? 'r' : 'a');
        if (!m.chiconc) return { at: 5, m: m, msg: '<b>Step 6.</b> Compare your χ² (' + S.chi.toFixed(2) + ') with the critical value (' + crit.toFixed(2) + '). A χ² larger than the critical value means that a difference this big would happen by chance less than 5 times in 100, so it is significant and the null hypothesis is rejected. A smaller χ² means the difference can be put down to chance.' };
        return { at: 6, m: m };
      }
      function finish(shownAll) {
        var low = S.E.some(function (E) { return E < 5; }), nm = 'χ² = ' + S.chi.toFixed(2);
        st.done = true; st.rej = rej; st.marks = {};
        st.text = (rej ? nm + ' is greater than the critical value ' + crit.toFixed(2) + ' (' + df + ' degree' + (df === 1 ? '' : 's') + ' of freedom, p = 0.05). The probability that a difference this large is due to chance is less than 0.05, so the difference between the observed and expected numbers is significant. The null hypothesis is rejected: the results do not fit a ' + rt + ' ratio.'
          : nm + ' is less than the critical value ' + crit.toFixed(2) + ' (' + df + ' degree' + (df === 1 ? '' : 's') + ' of freedom, p = 0.05). The probability that the difference is due to chance is greater than 0.05, so the difference between the observed and expected numbers is not significant. The null hypothesis is accepted: the results fit a ' + rt + ' ratio.') +
          (low ? ' <b>Caution:</b> an expected number is below 5, so the test is not reliable for this sample. Collect a bigger sample.' : '') + (shownAll ? '' : ' Your working is correct.');
        S.ks.forEach(function (k, i) { st.E[k] = S.E[i].toFixed(2); st.T[k] = T[i].toFixed(2); }); st.chi = S.chi.toFixed(2); st.df = df; st.crit = crit.toFixed(2); st.conc = rej ? 'r' : 'a';
        renderChi(st.text, rej ? 'gold' : 'ok'); renderConcl();
      }
      q('#lb-chicheck').addEventListener('click', function () {
        read(); var r = step(); st.marks = r.m;
        if (r.at === 6) { finish(false); return; }
        st.fail = r.at === st.at ? st.fail + 1 : 1; st.at = r.at;
        renderChi(r.msg, 'bad');
      });
      if (q('#lb-chishow')) q('#lb-chishow').addEventListener('click', function () {
        read(); var at = st.at;
        if (at === 0) S.ks.forEach(function (k, i) { st.E[k] = S.E[i].toFixed(2); });
        else if (at === 1) S.ks.forEach(function (k, i) { st.E[k] = S.E[i].toFixed(2); st.T[k] = T[i].toFixed(2); });
        else if (at === 2) st.chi = S.chi.toFixed(2); else if (at === 3) st.df = df; else if (at === 4) st.crit = crit.toFixed(2); else if (at === 5) st.conc = rej ? 'r' : 'a';
        st.fail = 0; st.marks = {};
        renderChi('The answer to step ' + (at + 1) + ' is filled in. Check how it was worked out, then carry on with the next step.', 'gold');
      });
    }

    /* ----- graph and conclusion ----- */
    var grBox = b.panel('Graph: does a bigger sample come closer to the expected ratio?', 'right');
    grBox.innerHTML = '<p class="small muted" style="margin:0" id="lb-grcap"></p><canvas class="lbGraph" id="lb-ratiograph" aria-label="Graph of the fraction of offspring with one phenotype against the number of offspring counted"></canvas>';
    function renderGraph() {
      var K = lastAn.by[key()] || lastAn.by[lastAn.order[lastAn.order.length - 1]], cap = grBox.querySelector('#lb-grcap'), cv = grBox.querySelector('canvas');
      if (!K) { cap.textContent = 'Record two or more samples of the same cross, with different numbers of offspring.'; plot(cv, { pts: [], cum: [], exp: 0, yLabel: 'fraction of offspring' }, C); return; }
      var k = K.ks[0], run = 0, tot = 0, pts = [], cum = [], pr = K.e[k] / sum(K.e);
      K.samples.forEach(function (S) { run += S.O[k]; tot += S.tot; pts.push({ x: S.tot, y: S.O[k] / S.tot }); cum.push({ x: tot, y: run / tot }); });
      cap.innerHTML = 'Cross <b class="lbMono">' + crossHTML(K.x, K.p[0], K.p[1]) + '</b>: the fraction of the offspring that are <b>' + esc(K.x.cls[k]) + '</b>. The dashed line is the fraction expected from the Punnett square.';
      plot(cv, { pts: pts, cum: cum, exp: pr, yLabel: 'fraction that are ' + K.x.cls[k] }, C);
    }
    var coBox = b.panel('Conclusion', 'right');
    function renderConcl() {
      var an = lastAn, h = '';
      if (!an.order.length) { coBox.innerHTML = '<p class="lbResult"><span class="muted">Record the counts for a cross. The observed ratio and the expected ratio are then compared here.</span></p>'; return; }
      an.order.forEach(function (ky) {
        var K = an.by[ky], x = K.x, ns = K.samples.length, se = sum(K.e), pend = [], wrong = [], right = 0, crit = CRIT[K.ks.length - 1];
        h += (h ? '<br><br>' : '') + '<b>' + crossHTML(x, K.p[0], K.p[1]) + '</b> (' + esc(x.name.split(':')[0].toLowerCase()) + '). ';
        if (K.ks.length === 1) {
          var gl = []; gameteList(x, x.par[K.p[0]]).forEach(function (a) { gameteList(x, x.par[K.p[1]]).forEach(function (c) { var z = gHTML(x, zygote(x, a, c)); if (gl.indexOf(z) < 0) gl.push(z); }); });
          h += 'All ' + K.tot + ' offspring are ' + esc(x.cls[K.ks[0]]) + ', as the Punnett square predicts. ' + (gl.length === 1 ? 'Every one has the genotype <b>' + gl[0] + '</b>' + (x.codom || x.par[K.p[0]] === x.par[K.p[1]] ? '.' : ', so the offspring are all heterozygous' + (x.phen ? '. Each parent supplies the dominant allele that the other parent lacks, so the offspring can make the purple pigment.' : ' and show the dominant phenotype.')) : 'Their genotypes are ' + joinAnd(gl) + '.');
          return;
        }
        h += 'You counted ' + countsText(x, K.O, K.ks) + ' (' + K.tot + ' offspring in ' + ns + ' sample' + (ns === 1 ? '' : 's') + '). ';
        if (!AL) {
          K.samples.forEach(function (S) {
            var mn = Infinity, any = false, all = true, ok = true; S.ks.forEach(function (k) { if (S.O[k] > 0 && S.O[k] < mn) mn = S.O[k]; });
            S.ks.forEach(function (k) { var t = String(S.typed[k] == null ? '' : S.typed[k]).trim(); if (t === '') { all = false; return; } any = true; if (!(Math.abs(parseFloat(t) - S.O[k] / mn) <= 0.051)) ok = false; });
            if (!all) pend.push('Sample ' + S.n + ': work out the observed ratio. Divide each number by the smallest number (' + mn + ') and type your answers in the last column of the table.');
            else if (!ok) wrong.push('Sample ' + S.n + ': check your ratio. ' + S.ks.map(function (k) { return S.O[k] + ' ÷ ' + mn + ' = ' + (S.O[k] / mn).toFixed(2); }).join(', ') + ', so the observed ratio is ' + obsRatio(S.O, S.ks) + '.');
            else right++;
          });
          if (pend.length) { h += '<br>' + pend.join('<br>') + '<br>The ratio expected from your Punnett square is ' + K.ks.map(function (k) { return K.e[k]; }).join(' : ') + '.'; return; }
          if (wrong.length) h += '<br>' + wrong.join('<br>') + '<br>'; else h += 'Your ratio' + (right === 1 ? ' is' : 's are') + ' correct. ';
        }
        h += (ns > 1 ? 'With all the samples added together, the' : 'The') + ' observed ratio of ' + K.ks.map(function (k) { return esc(x.cls[k]); }).join(' : ') + ' is <b>' + obsRatio(K.O, K.ks) + '</b>. The expected ratio is <b>' + K.ks.map(function (k) { return K.e[k]; }).join(' : ') + '</b>, which would be ' + K.ks.map(function (k) { return num(K.tot * K.e[k] / se); }).join(' : ') + ' in ' + K.tot + ' offspring. ';
        var far = K.chi > crit;
        if (!AL) {
          h += far ? 'This is some way from the expected ratio. ' + (K.tot < 60 ? 'The sample is small, so chance has had a large effect. Collect more offspring.' : 'A difference this large is unusual. Check your counts and collect another sample.')
            : 'This is close to the expected ratio but not exactly equal to it. The Punnett square gives probabilities: which gametes fuse at fertilisation is a matter of chance, so real numbers differ a little from the expected numbers.';
          if (x.codom && K.ks.length === 3) h += ' The heterozygous plants are pink because the two alleles are codominant: neither allele is dominant, so three phenotypes appear.';
        } else {
          var done = K.samples.filter(function (S) { return chi[S.n] && chi[S.n].done; });
          if (!done.length) h += 'Use the χ² test above to decide whether the difference between the observed and expected numbers is significant.';
          done.forEach(function (S) { h += '<br>Sample ' + S.n + ' (' + S.tot + ' offspring): χ² = <b>' + S.chi.toFixed(2) + '</b> with ' + (S.ks.length - 1) + ' d.f.; critical value ' + crit.toFixed(2) + ' at p = 0.05. ' + (chi[S.n].rej ? 'The difference is <b>significant</b>, so the null hypothesis is rejected.' : 'The difference is <b>not significant</b>, so the null hypothesis is accepted: these numbers fit the ' + K.ks.map(function (k) { return K.e[k]; }).join(' : ') + ' ratio.'); });
          if (done.length) {
            var anyRej = done.some(function (S) { return chi[S.n].rej; });
            if (x.r && anyRej) h += '<br><b>Explanation.</b> There are far more offspring with the parental combinations (' + esc(x.cls[0]) + '; ' + esc(x.cls[3]) + ') and far fewer with the new combinations (' + esc(x.cls[1]) + '; ' + esc(x.cls[2]) + ') than independent assortment predicts. This is the pattern given by <b>autosomal linkage</b>: the two genes are on the same chromosome, so the alleles P and L, and p and l, are usually inherited together. The few recombinant offspring come from crossing over between the two gene loci in prophase I of meiosis.';
            else if (x.r) h += '<br>These two genes are in fact linked, but this sample is too small for the test to show it. Collect at least 200 offspring from PpLl × PpLl and test again.';
            else if (anyRej) h += '<br>These genes do assort independently. A χ² above the critical value still happens by chance in about 1 test in 20 when the null hypothesis is true. Collect another sample and test it again.';
            else if (x.phen) h += '<br><b>Explanation.</b> Two genes that assort independently give 16 combinations in the usual 9 : 3 : 3 : 1 proportions, but here they control one characteristic. Only plants with at least one A and at least one B make the purple pigment (9 of 16). The other three groups (3 + 3 + 1 = 7 of 16) are all white. This is an example of gene interaction.';
            else if (K.ks.length === 4) h += '<br>The results agree with independent assortment: the two genes are on different chromosomes, so the alleles of one gene are inherited independently of the alleles of the other.';
          }
        }
        if (ns > 1) {
          var k0 = K.ks[0], pr = K.e[k0] / se, lo = K.samples[0], hi = K.samples[0];
          K.samples.forEach(function (S) { if (S.tot < lo.tot) lo = S; if (S.tot > hi.tot) hi = S; });
          if (hi.tot > lo.tot) { var dl = Math.abs(lo.O[k0] / lo.tot - pr), dh = Math.abs(hi.O[k0] / hi.tot - pr);
            h += '<br><b>Sample size.</b> Expected fraction that are ' + esc(x.cls[k0]) + ': ' + num(pr) + '. Your smallest sample (' + lo.tot + ') gave ' + (lo.O[k0] / lo.tot).toFixed(2) + ' and your biggest (' + hi.tot + ') gave ' + (hi.O[k0] / hi.tot).toFixed(2) + '. ' + (dh <= dl ? 'The bigger sample is closer to the expected value, because chance differences even out when more offspring are counted.' : 'This time the smaller sample happened to be closer. That can occur by chance, but on average a bigger sample is closer to the expected value.'); }
        }
      });
      if (an.bad.length) h += '<br><br><span class="muted">Sample ' + an.bad.join(', ') + ' has a row missing, so it is left out.</span>';
      coBox.innerHTML = '<p class="lbResult">' + h + '</p>';
    }

    var wkBox = b.panel('Worked examples', 'right'); wkBox.innerHTML = WORKED;
    b.conclusion(function (rows) { lastAn = analyse(rows); renderGraph(); renderChi(); renderConcl(); return ''; });

    /* parts of the apparatus the student can touch: each one does the same as a button below the bench */
    function tapBtn(id) { var el = document.getElementById('lb-' + id); if (el && !el.disabled) el.click(); else b.note('That step is not ready yet. The buttons below the bench show what to do next.'); }
    b.hotspot({ x: 180, y: 18, w: 290, h: 74, tip: 'Touch to cross the parents', onTap: function () { tapBtn('breed'); } });
    b.evaluate({ parts: [
      { head: 'Tick the limitations an examiner would accept', options: [
        { t: 'The numbers of offspring are small.', ok: 1, why: 'Chance has a large effect on the ratio.' },
        { t: 'Fertilisation is random, so the ratio is never exact.', ok: 1, why: 'Observed numbers differ from expected ones.' },
        { t: 'Some phenotypes may be hard to tell apart or may not survive to be counted.', ok: 1, why: 'The counts are then biased.' },
        { t: 'Human error.', ok: 0, why: 'Too vague: say which reading was hard to take and why.' },
        { t: 'A Punnett square was used.', ok: 0, why: 'It is the correct way to predict the ratio.' },
        { t: 'The alleles are dominant and recessive.', ok: 0, why: 'That is the pattern being investigated.' }
      ] },
      { head: 'Tick the improvements an examiner would accept', options: [
        { t: 'Count a larger number of offspring.', ok: 1, why: 'The ratio moves closer to the one expected.' },
        { t: 'Use the chi-squared test to compare observed and expected numbers.', ok: 1, why: 'It shows whether a difference is likely to be due to chance.' },
        { t: 'Repeat the cross and pool the results.', ok: 1, why: 'A bigger sample is more reliable.' },
        { t: 'Be more careful.', ok: 0, why: 'Too vague: name a method or a piece of apparatus.' },
        { t: 'Stop counting once the ratio looks right.', ok: 0, why: 'That biases the result.' },
        { t: 'Leave out the offspring that do not fit.', ok: 0, why: 'All offspring must be counted.' }
      ] }
    ] });
    b.questions(AL ? [
      { q: 'Explain why the numbers of offspring counted in a cross are rarely exactly equal to the expected numbers.', a: 'The expected ratio gives probabilities only. Which gametes fuse at fertilisation is random, so the actual numbers vary by chance. The effect of chance is greater in a small sample. Some offspring may also fail to survive or be miscounted.', marks: 2 },
      { q: 'Explain why a test cross uses an individual that is homozygous recessive.', a: 'The homozygous recessive parent can only pass on recessive alleles, which do not hide any allele from the other parent. The phenotypes of the offspring therefore show directly which alleles were in the gametes of the parent being tested. If any offspring show the recessive phenotype, the tested parent is heterozygous.', marks: 3 },
      { q: 'A dihybrid cross gives four classes of offspring. The calculated value of χ² is 9.60. State the number of degrees of freedom and the conclusion at p = 0.05.', a: 'Degrees of freedom = 4 − 1 = 3. The critical value at p = 0.05 is 7.82. χ² (9.60) is greater than 7.82, so the probability that the difference is due to chance is less than 0.05. The difference between the observed and expected numbers is significant, and the null hypothesis is rejected.', marks: 3 },
      { q: 'What does p = 0.05 mean in the χ² test?', a: 'It is the probability level used to decide significance. If the null hypothesis is true, a difference between observed and expected numbers as large as the critical value would occur by chance only 5 times in 100 (1 in 20). A larger χ² is therefore taken as a significant difference, not one due to chance.', marks: 2 },
      { q: 'In a cross between two double heterozygotes, the offspring are mostly of the two parental phenotypes, with very few recombinants. Explain this result.', a: 'The two genes are linked: their loci are on the same chromosome (autosomal linkage), so they do not assort independently and the alleles on one chromosome are inherited together. The few recombinant offspring are produced when crossing over between the two loci, during prophase I of meiosis, exchanges alleles between the chromatids of homologous chromosomes.', marks: 4 }
    ] : [
      { q: 'Define the terms allele, genotype and phenotype.', a: 'An allele is an alternative form of a gene. The genotype is the genetic make-up of an organism in terms of the alleles present. The phenotype is the observable features of an organism.', marks: 3 },
      { q: 'Explain what is meant by homozygous, heterozygous, dominant and recessive.', a: 'Homozygous: having two identical alleles of a particular gene. Heterozygous: having two different alleles of a particular gene. A dominant allele is expressed if it is present in the genotype. A recessive allele is only expressed when there is no dominant allele of the gene present in the genotype.', marks: 4 },
      { q: 'Two heterozygous tall pea plants were crossed. The offspring were 152 tall and 48 dwarf. Explain why this is not exactly a 3 : 1 ratio.', a: 'A 3 : 1 ratio would be 150 tall and 50 dwarf. The ratio is only a probability. Fertilisation is random: which gametes fuse is a matter of chance, so the numbers counted are close to the expected numbers but not exactly equal. A larger sample usually gives a ratio closer to 3 : 1.', marks: 2 },
      { q: 'A tall pea plant could have the genotype TT or Tt. Describe how a test cross is used to find out which.', a: 'Cross the tall plant with a dwarf plant, which is homozygous recessive (tt), and grow many offspring. If all the offspring are tall, the plant is TT. If about half are tall and half are dwarf (1 : 1), the plant is Tt, because the dwarf offspring must have received a t allele from each parent.', marks: 3 }
    ]);

    b.onReset(function () { pun = {}; chi = {}; chiSel = null; chiSeen = 0; kids = null; truth = null; sorted = false; sortK = 0; counted = false; tries = 0; renderPun(); renderCount(); ui(); b.note('Complete the Punnett square below before you cross the parents.'); });
    renderPun(); renderCount(); ui();
    b.note((kind() ? kind() + ' ' : '') + (ready() ? 'Your Punnett square for this cross is complete. Cross the parents to collect the offspring.' : 'Complete the Punnett square below before you cross the parents.'));
  }
});
})();
