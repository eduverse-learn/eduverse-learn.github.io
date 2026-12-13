#!/usr/bin/env node
/* Merge topic files into one file per whole paper.
   node merge.js <content-folder> <out-folder>
   Files named CODE-P<paper>-T<nn>.json with the same CODE and paper become one file CODE-P<paper>.json whose
   sections are the topics in order. Question ids repeat across topics, so the file is marked "merged". */
'use strict';
const fs = require('fs'), path = require('path');
const [inDir, outDir] = process.argv.slice(2);
if (!inDir || !outDir) { console.log('usage: merge.js <content-folder> <out-folder>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const groups = {};
fs.readdirSync(inDir).filter(f => f.endsWith('.json')).sort().forEach(f => {
  const d = JSON.parse(fs.readFileSync(path.join(inDir, f), 'utf8'));
  const k = d.code + '-P' + String(d.paper).replace(/[^0-9A-Za-z]+/g, '');
  (groups[k] = groups[k] || []).push(d);
});
Object.keys(groups).sort().forEach(k => {
  const L = groups[k], first = L[0], multi = L.length > 1;
  const d = Object.assign({}, first, { merged: true, tid: 'P' + String(first.paper).replace(/[^0-9A-Za-z]+/g, ''), topic: 'Complete paper', sections: [] });
  d.syl = multi ? 'the whole syllabus for this paper: ' + L.map(x => x.topic).join('; ') : first.syl;
  L.forEach((x, i) => x.sections.forEach(s => {
    const label = multi ? `Topic ${i + 1} · ${x.topic}` : x.topic;
    d.sections.push(Object.assign({}, s, { title: `${label} — ${s.title}`, questions: s.questions.map(q => Object.assign({}, q, { theme: [multi ? x.topic : null, q.theme].filter(Boolean).join(' · ') })) }));
  }));
  fs.writeFileSync(path.join(outDir, k + '.json'), JSON.stringify(d, null, 1));
  console.log(k, L.length + ' file(s) ->', d.sections.reduce((n, s) => n + s.questions.length, 0) + ' questions');
});
