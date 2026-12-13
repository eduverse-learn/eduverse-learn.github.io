#!/usr/bin/env node
/* EduVerse practice-paper builder (code only; the question files and the finished PDFs are PAID content and
   must never be committed to this public repository: they live in the private papers store).

   node render.js validate file.json [more.json ...]      check the structure, marks and mark schemes
   node render.js build    file.json [more.json ...] --out <folder>   write one PDF per file

   One JSON file = one paper x one topic. The PDF has the question paper first and the mark scheme below it
   (starting on its own page), then a score sheet. Everything is original practice: it is never presented as
   a real Cambridge paper. See SCHEMA.md for the file format. */
'use strict';
let EXAMBODY = 'Cambridge';
let CUSTOM_LEVELS = false;
const fs = require('fs'), path = require('path');

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* a run of three or more underscores is an answer blank, not italic markers */
const fmt = s => esc(s).replace(/_{3,}/g, '\u0001').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<i>$1</i>').replace(/\u0001/g, '<span class="blank"></span>').replace(/ {2,}/g, m => '&nbsp;'.repeat(m.length)).replace(/\n/g, '<br>');
let SHOW_AO = true;
const EVAL_WORDS = /^(evaluate|assess|justify|advise|recommend|discuss|to what extent)/i;

/* ---------- levels (our own wording, modelled on the style of a levels-of-response mark scheme) ---------- */
function bands(total, n) {
  const T = {
    3: { 6: [[1, 2], [3, 4], [5, 6]], 8: [[1, 3], [4, 6], [7, 8]], 10: [[1, 3], [4, 7], [8, 10]], 12: [[1, 4], [5, 8], [9, 12]] },
    4: { 8: [[1, 2], [3, 4], [5, 6], [7, 8]], 10: [[1, 2], [3, 5], [6, 8], [9, 10]], 12: [[1, 3], [4, 6], [7, 9], [10, 12]], 16: [[1, 4], [5, 8], [9, 12], [13, 16]], 20: [[1, 5], [6, 10], [11, 15], [16, 20]] }
  };
  if (T[n] && T[n][total]) return T[n][total];
  const out = []; let lo = 1;
  for (let i = 1; i <= n; i++) { const hi = i === n ? total : Math.round(total * i / n); out.push([lo, hi]); lo = hi + 1; }
  return out;
}
const L3 = [
  'Knowledge of subject terms, ideas or facts, mostly general. Statements are listed or asserted with little development and little or no link to the situation given.',
  'Knowledge is applied to the situation, data or example given. Some reasons are developed, but the chain of reasoning may be incomplete or stop at an effect.',
  'Well-developed analysis in context: a clear chain of reasoning (“because… this leads to… so…”) that answers the question set and uses evidence from the stimulus where there is one.'
];
const L4 = [
  'Knowledge of subject terms, ideas or facts, mostly general. Points are stated rather than explained and are not linked to the situation given.',
  'Knowledge is applied to the situation, data or example given and some analysis begins, but it is partial, repetitive or one-sided.',
  'Developed analysis in context, with clear chains of reasoning or explanation. Evaluation is limited: a comment or an unsupported conclusion.',
  'Balanced, developed analysis in context followed by a justified judgement. The judgement is supported by evidence, weighs the arguments (for example by size, likelihood, time scale or importance) and answers the exact question set.'
];
function levelTable(total, evaluate, custom) {
  const n = evaluate ? 4 : 3, b = bands(total, n), D = evaluate ? L4 : L3, ao = evaluate ? ['AO1', 'AO1 + AO2', 'AO2 + AO3', 'AO3 + AO4'] : ['AO1', 'AO1 + AO2', 'AO2 + AO3'];
  let h = '<table class="lv"><thead><tr><th>Level</th><th>Marks</th><th>What the answer shows</th></tr></thead><tbody>';
  for (let i = n - 1; i >= 0; i--) h += `<tr><td>Level ${i + 1}${SHOW_AO ? `<br><span class="ao">${ao[i]}</span>` : ''}</td><td>${b[i][0] === b[i][1] ? b[i][0] : b[i][0] + '–' + b[i][1]}</td><td>${custom ? 'Use the subject-specific level descriptors in the Guidance above.' : esc(D[i])}</td></tr>`;
  return h + '</tbody></table>';
}

/* ---------- validation ---------- */
function validate(doc, file) {
  const errs = [], warns = [];
  const E = m => errs.push(m), W = m => warns.push(m);
  ['code', 'subject', 'paper', 'tid', 'topic'].forEach(k => { if (doc[k] == null || doc[k] === '') E('missing ' + k); });
  if (!Array.isArray(doc.sections) || !doc.sections.length) { E('no sections'); return { errs, warns, total: 0 }; }
  let total = 0; const ids = new Set();
  doc.sections.forEach((s, si) => {
    if (!s.title) E('section ' + si + ' has no title');
    if (!Array.isArray(s.questions) || !s.questions.length) E('section ' + si + ' has no questions');
    (s.questions || []).forEach(q => {
      const where = 'Q ' + q.id;
      if (!q.id) E('a question has no id'); else if (ids.has(q.id) && !doc.merged) E('duplicate id ' + q.id); else ids.add(q.id);
      if (!q.syl) W(where + ': no syllabus reference (syl)');
      if (!Array.isArray(q.parts) || !q.parts.length) { E(where + ': no parts'); return; }
      if (q.stimulus) {
        const st = q.stimulus;
        if (!(st.text && st.text.length) && !st.table && !st.svg) E(where + ': empty stimulus');
        if (st.table && (!Array.isArray(st.table.head) || !Array.isArray(st.table.rows))) E(where + ': bad stimulus table');
        if (st.table) st.table.rows.forEach((r, i) => { if (r.length !== st.table.head.length) E(where + ': stimulus table row ' + (i + 1) + ' has ' + r.length + ' cells, header has ' + st.table.head.length); });
      }
      q.parts.forEach(p => {
        const w = where + ' ' + (p.l || '');
        if (!p.q) E(w + ': no question text');
        if (!(p.marks > 0) || p.marks !== Math.floor(p.marks)) { E(w + ': marks must be a positive whole number'); return; }
        total += p.marks;
        const ms = p.ms;
        if (!ms) { E(w + ': no mark scheme'); return; }
        const kinds = ['points', 'ind', 'calc'].filter(k => ms[k]);
        if (!kinds.length) E(w + ': mark scheme needs points, ind or calc');
        if (ms.points) {
          if (!Array.isArray(ms.points) || ms.points.some(x => typeof x !== 'string' || !x)) E(w + ': points must be non-empty strings');
          else if (ms.points.length < p.marks && !ms.max) W(w + ': ' + ms.points.length + ' points for ' + p.marks + ' marks');
        }
        if (ms.calc) {
          if (!Array.isArray(ms.calc.working) || !ms.calc.working.length || !ms.calc.answer) E(w + ': calc needs working[] and answer');
        }
        if (ms.ind) {
          const n = ['k', 'app', 'an', 'ev'].map(k => (ms.ind[k] || []).length);
          if (n[0] + n[1] + n[2] + n[3] < 3) E(w + ': ind needs at least 3 indicative points in total');
          if (p.evaluate && !n[3]) E(w + ': an evaluative part needs ind.ev');
          if (p.marks < 6) W(w + ': ind (levels) on only ' + p.marks + ' marks: use points');
        }
        if (p.marks >= 6 && !ms.model) E(w + ': parts of 6+ marks need a model answer (ms.model)');
        if (p.marks >= 6 && !ms.ind && !ms.calc) W(w + ': 6+ marks without indicative content');
        if (p.marks >= 6 && !ms.ind && ms.calc && !ms.points) { /* a pure calculation worth many marks is allowed */ }
      });
    });
  });
  if (total < 20) W('only ' + total + ' marks in the whole file');
  return { errs, warns, total };
}

/* ---------- html ---------- */
/* the command word is printed once: some questions already begin with it */
function stem(p) {
  const c = p.cmd && !/^choose$/i.test(p.cmd) ? String(p.cmd) : '';
  let q = String(p.q || '');
  if (c && q.slice(0, c.length).toLowerCase() === c.toLowerCase() && !/^\w/.test(q.slice(c.length))) q = q.slice(c.length).replace(/^\s+/, '');
  return (c ? `<span class="cmd">${esc(c)}</span> ` : '') + fmt(q);
}
function stimulusHTML(st) {
  if (!st) return '';
  let h = '<div class="stim">';
  if (st.title) h += `<div class="stimT">${fmt(st.title)}</div>`;
  (st.text || []).forEach(t => h += `<p>${fmt(t)}</p>`);
  if (st.table) {
    h += '<table class="dt"><thead><tr>' + st.table.head.map(c => `<th>${fmt(c)}</th>`).join('') + '</tr></thead><tbody>' +
      st.table.rows.map(r => '<tr>' + r.map(c => `<td>${fmt(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
    if (st.table.caption) h += `<div class="cap">${fmt(st.table.caption)}</div>`;
  }
  if (st.svg) h += `<div class="fig">${st.svg}</div>`;
  if (st.after) (Array.isArray(st.after) ? st.after : [st.after]).forEach(t => h += `<p>${fmt(t)}</p>`);
  return h + '</div>';
}
function msHTML(p) {
  const ms = p.ms; let h = '';
  const ev = !!p.evaluate;
  if (ms.calc) {
    h += '<div class="ms"><b>Working</b><ol class="w">' + ms.calc.working.map(w => `<li>${fmt(w)}</li>`).join('') + `</ol><div class="ans">Answer: ${fmt(ms.calc.answer)}</div></div>`;
  }
  if (ms.points) {
    h += '<div class="ms"><b>Marking points</b>' + (p.marks <= 6 ? ` <span class="small">(1 mark each, up to ${p.marks}${ms.max ? '; ' + esc(ms.max) : ''})</span>` : '') + '<ul>' + ms.points.map(x => `<li>${fmt(x)}</li>`).join('') + '</ul></div>';
  }
  if (ms.ind) {
    h += '<div class="ms"><b>Indicative content</b> <span class="small">(not a checklist: reward any valid, well-developed point)</span>';
    const sec = SHOW_AO ? [['k', 'Knowledge (AO1)'], ['app', 'Application (AO2)'], ['an', 'Analysis (AO3)'], ['ev', 'Evaluation (AO4)']] : [['k', 'Knowledge'], ['app', 'Application'], ['an', 'Analysis'], ['ev', 'Evaluation']];
    sec.forEach(([k, lab]) => { if ((ms.ind[k] || []).length) h += `<div class="ik">${lab}</div><ul>` + ms.ind[k].map(x => `<li>${fmt(x)}</li>`).join('') + '</ul>'; });
    h += '</div>';
    h += '<div class="ms"><b>Levels</b>' + levelTable(p.marks, ev, CUSTOM_LEVELS) + '</div>';
  }
  if (ms.note) h += `<div class="ms note"><b>Guidance</b> ${fmt(ms.note)}</div>`;
  if (ms.model) h += `<div class="ms model"><b>Model answer</b><p>${fmt(ms.model)}</p></div>`;
  if (ms.tip) h += `<div class="ms tip"><b>Examiner tip</b> ${fmt(ms.tip)}</div>`;
  return h;
}
const CSS = `
@page{size:A4}
*{box-sizing:border-box}
body{font:10.4pt/1.5 "Helvetica Neue",Arial,sans-serif;color:#15181d;margin:0}
h1{font-size:23pt;line-height:1.15;margin:0 0 4px;color:#0e1b33}
h2{font-size:15pt;margin:0 0 8px;color:#0e1b33;border-bottom:2px solid #c99a2e;padding-bottom:4px;break-after:avoid}
h3{font-size:11.6pt;margin:16px 0 6px;color:#0e1b33;break-after:avoid}
p{margin:0 0 7px}
.top{background:#0e1b33;color:#fff;padding:18px 20px;border-radius:8px;margin-bottom:14px}
.top h1{color:#fff}.top .eb{color:#e6bf62;letter-spacing:.12em;font-size:8.6pt;text-transform:uppercase;font-weight:700}
.top .sub{color:#c9d3e6;margin:6px 0 0}
.meta{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:10px;font-size:9.4pt;color:#dbe3f2}
.meta b{color:#fff}
.box{border:1px solid #d6dbe4;border-radius:6px;padding:9px 12px;margin:10px 0;background:#f7f8fb;font-size:9.6pt}
.box ul{margin:4px 0 0 18px;padding:0}
.q{margin:0 0 14px;break-inside:avoid-page}
.q.big{break-inside:auto}
.qh{display:flex;gap:8px;align-items:baseline;margin-bottom:4px}
.qn{font-weight:800;color:#0e1b33;min-width:30px}
.theme{font-size:8.4pt;color:#6a7385;text-transform:uppercase;letter-spacing:.06em}
.part{display:flex;gap:8px;margin:5px 0 5px 0;align-items:flex-start;break-inside:avoid}
.part .l{min-width:26px;font-weight:700}
.part .t{flex:1}
.part .m{white-space:nowrap;font-weight:700;color:#0e1b33}
.cmd{font-weight:700}
.blank{display:inline-block;min-width:26mm;height:1em;border-bottom:1px solid #111;vertical-align:baseline}
.stim{border-left:4px solid #c99a2e;background:#fbf8ef;padding:9px 13px;margin:6px 0 8px;font-size:9.8pt}
.stimT{font-weight:800;margin-bottom:4px}
.dt{border-collapse:collapse;margin:6px 0;font-size:9.4pt;width:auto;max-width:100%}
.dt th,.dt td{border:1px solid #b9c0cd;padding:3px 9px;text-align:left}
.dt th{background:#e9edf5}
.cap{font-size:8.6pt;color:#566074;margin-top:-2px}
.fig{margin:8px 0;text-align:center}.fig svg{max-width:100%;height:auto}
.ruled{border-bottom:1px dotted #aeb5c3;height:19px}
.pb{break-before:page}
.msq{margin:0 0 14px;break-inside:auto}
.msq>.qh{background:#eef1f7;padding:5px 9px;border-radius:5px;break-after:avoid}
.mp{margin:6px 0 10px 8px;padding-left:10px;border-left:3px solid #d6dbe4}
.mph{font-weight:800;color:#0e1b33;margin-bottom:2px}
.ms{margin:4px 0;font-size:9.7pt}
.ms ul,.ms ol{margin:3px 0 3px 18px;padding:0}
.ms li{margin:1px 0}
.ik{font-size:8.6pt;font-weight:800;color:#8a6a14;margin-top:5px;text-transform:uppercase;letter-spacing:.05em}
.small{font-size:8.6pt;color:#566074;font-weight:400}
.ans{font-weight:800;background:#e8f4ec;border:1px solid #a9d3b6;border-radius:4px;padding:3px 9px;display:inline-block;margin-top:2px}
.model{background:#f1f5fb;border-radius:5px;padding:6px 10px}
.model p{margin:3px 0 0}
.tip{color:#6a4a00}
.note{color:#33415c}
table.lv{border-collapse:collapse;font-size:8.8pt;margin:4px 0;width:100%}
table.lv th,table.lv td{border:1px solid #c6ccd8;padding:3px 7px;vertical-align:top;text-align:left}
table.lv th{background:#e9edf5}
table.lv td:nth-child(2){white-space:nowrap;font-weight:700}table.lv td:first-child{white-space:nowrap}
.ao{font-size:7.6pt;color:#6a7385}
table.score{border-collapse:collapse;font-size:9.6pt;width:100%}
table.score th,table.score td{border:1px solid #c6ccd8;padding:4px 8px;text-align:left}
table.score th{background:#e9edf5}
.sec{margin-top:6px}
.foot{font-size:8.4pt;color:#6a7385;margin-top:14px}
`;
function fileLabel(doc) { return `${doc.subject} ${doc.code} · Paper ${doc.paper} · ${doc.tid} ${doc.topic}`; }
function html(doc, total) {
  SHOW_AO = doc.showAO != null ? !!doc.showAO : /^business$/i.test(doc.subject);
  const ratio = doc.minsPerMark || ({ 1: 1.875, 2: 1.5, 3: 1.75, 4: 1.875 }[doc.paper] || 1.6), mins = Math.max(5, Math.round(total * ratio / 5) * 5);
  const paperName = doc.paperName || ({ 1: 'Business Concepts 1', 2: 'Business Concepts 2', 3: 'Business Decision-Making', 4: 'Business Strategy' }[doc.paper] || '');
  CUSTOM_LEVELS = !!doc.customLevels;
  EXAMBODY = /edexcel|pearson/i.test(doc.board||'') ? 'Pearson Edexcel' : 'Cambridge';
  const board = doc.board || 'Cambridge International AS & A Level', sylYears = doc.sylYears || '2026–2028', lvl = doc.levelLabel || (doc.level + ' Level');
  let h = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(fileLabel(doc))}</title><style>${CSS}</style></head><body>`;
  h += `<div class="top"><div class="eb">EduVerse · Original practice paper · ${esc(lvl)} ${doc.merged ? 'complete paper' : 'topical'}</div><h1>${esc(doc.subject)} ${esc(doc.code)} · Paper ${esc(doc.paper)}<br>${esc(doc.topic)}</h1><p class="sub">${esc(paperName)} style questions on ${doc.merged ? '' : 'syllabus topic '}${esc(doc.merged ? String(doc.syl || '').replace(/^([A-Z])([a-z])/, (m, a, b) => a.toLowerCase() + b) : (doc.syl || ''))}. Question paper first, mark scheme below.</p><div class="meta"><span><b>Total</b> ${total} marks</span>${doc.merged && mins > 240 ? '<span><b>Work through</b> topic by topic, over several sessions</span>' : `<span><b>Suggested time</b> ${mins} minutes</span>`}<span><b>Questions</b> ${doc.sections.reduce((n, s) => n + s.questions.length, 0)}</span></div></div>`;
  h += `<div class="box"><b>How to use this paper</b><ul><li>Answer on your own paper under timed conditions. Do not turn to the mark scheme until you have finished.</li><li>These are <b>original EduVerse practice questions</b> written to the ${esc(board)} ${esc(doc.subject)} ${esc(doc.code)} syllabus (${esc(sylYears)}). They are not real ${esc(EXAMBODY)} papers, and the mark schemes follow the style of ${esc(EXAMBODY)} marking rather than copying it.</li><li>Marks are shown in brackets. For levelled answers mark by level first, then choose the mark inside the level.</li></ul></div>`;
  h += '<h2 id="qp">Part A · Question paper</h2>';
  doc.sections.forEach((s, si) => {
    h += `<h3>${esc(s.title)}</h3>`;
    if (s.note) h += `<p class="small">${fmt(s.note)}</p>`;
    s.questions.forEach(q => {
      const big = q.stimulus && ((q.stimulus.text || []).join(' ').length > 900);
      h += `<div class="q${big ? ' big' : ''}"><div class="qh"><span class="qn">${esc(q.id)}</span>${q.theme ? `<span class="theme">${esc(q.theme)}</span>` : ''}</div>${stimulusHTML(q.stimulus)}`;
      q.parts.forEach(p => {
        h += `<div class="part"><span class="l">${esc(p.l || '')}</span><span class="t">${stem(p)}</span><span class="m">[${p.marks}]</span></div>`;
      });
      h += '</div>';
    });
  });
  h += '<div class="pb"></div><h2 id="ms">Part B · Mark scheme</h2><p class="small">Mark the questions in the same order. Where a question is levelled, the indicative content shows the kind of points that earn credit. It is never a checklist: accept any correct, relevant, developed point.</p>';
  doc.sections.forEach(s => {
    h += `<h3>${esc(s.title)} · mark scheme</h3>`;
    s.questions.forEach(q => {
      const qt = q.parts.reduce((n, p) => n + p.marks, 0);
      h += `<div class="msq"><div class="qh"><span class="qn">${esc(q.id)}</span><span>${q.theme ? esc(q.theme) + ' · ' : ''}syllabus ${esc(q.syl || '')} · ${qt} marks</span></div>`;
      q.parts.forEach(p => {
        h += `<div class="mp"><div class="mph">${esc(q.id)} ${esc(p.l || '')} · ${/^choose$/i.test(p.cmd || '') ? '' : esc(p.cmd || '') + ' '}[${p.marks}]</div>${msHTML(p)}</div>`;
      });
      h += '</div>';
    });
  });
  h += '<div class="pb"></div><h2 id="score">Score sheet</h2><p class="small">Write your mark for each question, then add them up. Redo any question where you lost more than a third of the marks, a week later.</p><table class="score"><thead><tr><th>Question</th><th>Theme</th><th>Out of</th><th>Your mark</th></tr></thead><tbody>';
  doc.sections.forEach(s => s.questions.forEach(q => { h += `<tr><td>${esc(q.id)}</td><td>${esc(q.theme || '')}</td><td>${q.parts.reduce((n, p) => n + p.marks, 0)}</td><td></td></tr>`; }));
  h += `<tr><th colspan="2">Total</th><th>${total}</th><th></th></tr></tbody></table><p class="foot">Original EduVerse practice material. Not affiliated with or endorsed by ${EXAMBODY==='Pearson Edexcel'?'Pearson Education / Pearson Edexcel':'Cambridge University Press &amp; Assessment'}. Have a subject teacher check it against the current syllabus before relying on it.</p></body></html>`;
  return h;
}

/* ---------- main ---------- */
async function main() {
  const a = process.argv.slice(2), cmd = a.shift();
  let out = null; const files = [];
  for (let i = 0; i < a.length; i++) { if (a[i] === '--out') out = a[++i]; else files.push(a[i]); }
  if (!cmd || !files.length) { console.log('usage: render.js validate|build files... [--out dir]'); process.exit(2); }
  let bad = 0; const docs = [];
  for (const f of files) {
    let doc; try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log('✗ ' + f + ': not valid JSON: ' + e.message); bad++; continue; }
    const r = validate(doc, f);
    console.log((r.errs.length ? '✗ ' : '✓ ') + path.basename(f) + ' · ' + r.total + ' marks · ' + r.errs.length + ' errors · ' + r.warns.length + ' warnings');
    r.errs.forEach(e => console.log('   ERROR ' + e)); r.warns.slice(0, 40).forEach(e => console.log('   warn  ' + e));
    if (r.errs.length) bad++; else docs.push([f, doc, r.total]);
  }
  if (cmd === 'build') {
    if (!out) { console.log('--out is required'); process.exit(2); }
    fs.mkdirSync(out, { recursive: true });
    const { chromium } = require('playwright');
    const b = await chromium.launch();
    for (const [f, doc, total] of docs) {
      const pg = await b.newPage();
      await pg.setContent(html(doc, total), { waitUntil: 'load' });
      const name = path.basename(f, '.json') + '.pdf';
      await pg.pdf({
        path: path.join(out, name), format: 'A4', printBackground: true, outline: true, tagged: true, displayHeaderFooter: true,
        margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' },
        headerTemplate: '<span></span>',
        footerTemplate: `<div style="font:7.5pt Arial;color:#6a7385;width:100%;padding:0 16mm;display:flex;justify-content:space-between"><span>EduVerse · ${esc(fileLabel(doc))} · original practice, not a ${esc(EXAMBODY)} paper</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`
      });
      await pg.close(); console.log('  built ' + name);
    }
    await b.close();
  }
  process.exit(bad ? 1 : 0);
}
main();
