/* "Make it with Knovo": the creator with a stubbed EV.knovoAsk that sends messy answers. Usage: NODE_PATH=$(npm root -g) node tests/knovo-test.js [port] */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PORT = process.argv[2] || '8801', BASE = 'http://localhost:' + PORT + '/index.html';
const STUB = fs.readFileSync(path.join(__dirname, 'stub-backend.js'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : '  → ' + JSON.stringify(x))); };
const mcqObj = n => ({ title: 'Photosynthesis quiz', subject: 'Biology', description: 'Ten quick questions about photosynthesis.', questions: Array.from({ length: n }, (_, i) => ({ q: 'Question number ' + (i + 1) + ' about photosynthesis?', options: ['A) Oxygen', 'B) Carbon dioxide', 'C) Nitrogen', 'D) Helium'], answer: 'B', explanation: 'Plants take in carbon dioxide.' })) });
(async () => {
const b = await chromium.launch();
for (const [name, vp] of [['desktop', { width: 1100, height: 850 }], ['phone', { width: 390, height: 800 }]]) {
  const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push((e.stack || e.message).split('\n').slice(0, 3).join(' | ').slice(0, 300)));
  await ctx.route('**/*supabase.co/**', r => r.fulfill({ json: null }));
  await ctx.addInitScript(() => { localStorage.setItem('ev_auth_token', 'demo'); localStorage.setItem('ev_auth_refresh', 'demo'); localStorage.setItem('ev_auth_expires', String(Date.now() + 864e5)); localStorage.setItem('ev_auth_user', JSON.stringify({ email: 'a@example.com', full_name: 'Ayesha', user_role: 'student' })); });
  const T = s => name + ': ' + s, txt = async sel => (await p.locator(sel).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  await p.goto(BASE + '#testmake', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.EV && EV.tests && EV.tests._ && EV.tests._make && EV.textOk && EV.SUBJ && EV.SUBJ.length);
  await p.addStyleTag({ content: '#voiceAsk,#voiceBtn,#voiceBubble{display:none!important}' });
  await p.evaluate(() => { EV.ST.profile = { name: 'Ayesha', email: 'a@example.com' }; document.body.classList.remove('signedOut'); }); await p.evaluate(STUB);
  await p.evaluate(() => { __installStub(); window.__K = { calls: [], out: null, err: null }; EV.knovoAsk = function (turns, o) { __K.calls.push([turns, o]); return new Promise(function (res, rej) { setTimeout(function () { if (__K.err) { var e = new Error('x'); e.code = __K.err; e.msLeft = 3600e3; return rej(e); } res({ text: typeof __K.out === 'function' ? __K.out() : __K.out }); }, 30); }); }; EV.render(); });
  await p.waitForTimeout(400);
  const kgo = async () => { await p.click('#tkGo'); await p.waitForTimeout(250); if (/replace what you wrote/.test(await txt('#tkMsg'))) await p.click('#tkGo'); await p.waitForTimeout(500); };
  const ask = async (topic, kind, n) => { await p.fill('#tkTopic', topic); if (kind) await p.selectOption('#tkKind', kind); if (n) await p.selectOption('#tkN', String(n)); await kgo(); };
  ok(/Knovo credits: about 1 message/.test(await txt('#tmK')), T('the credit cost is shown in plain words'));
  ok(await p.evaluate(() => document.getElementById('tmK').open), T('the Knovo box is open for a new test'));
  await p.click('#tkGo'); ok(/what it is about/.test(await txt('#tkMsg')) && await p.evaluate(() => __K.calls.length) === 0, T('topic needed before calling Knovo'));
  await p.fill('#tkTopic', 'call me on 03001234567'); await p.click('#tkGo'); ok(/not allowed/.test(await txt('#tkMsg')) && await p.evaluate(() => __K.calls.length) === 0, T('a bad topic is not even sent to Knovo'), await txt('#tkMsg'));

  /* 1: fenced JSON with chatty text around it */
  await p.evaluate(m => { __K.out = 'Sure! Here is your test:\n```json\n' + JSON.stringify(m, null, 1) + '\n```\nI hope this helps {good luck}!'; }, mcqObj(10));
  await ask('photosynthesis', 'mcq', 10);
  let c = await p.evaluate(() => __K.calls[0]); const prompt = c[0][0].content;
  ok(/ONLY one JSON object/.test(prompt) && /exactly 10 questions/.test(prompt) && /photosynthesis/.test(prompt) && /IGCSE/.test(prompt), T('the prompt is strict and carries topic, count and level'));
  ok(await p.locator('[data-item]').count() === 10 && await p.inputValue('#tmTitle') === 'Photosynthesis quiz', T('fenced JSON with chat around it: form filled with 10 questions and the title'), await p.locator('[data-item]').count());
  ok(await p.inputValue('[data-i="0"][data-o="0"]') === 'Oxygen' && await p.locator('[data-i="0"][data-c="1"]').isChecked() && await p.inputValue('#tmSub') === 'Biology', T('option labels removed, correct letter ticked, subject matched'));
  ok(/Please read every line/.test(await txt('#tkMsg')) && await p.evaluate(() => __S.calls.filter(x => x[0] === 'save').length) === 0, T('it never saves by itself'));
  ok(await p.evaluate(() => document.querySelector('input[name="vis"]:checked').value) === 'private', T('stays private'));
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ev_test_draft_v1')).items.length) === 10, T('the filled form is kept as a draft'));

  /* 2: trailing commas, no fences */
  await p.evaluate(() => { __K.out = '{"title":"Cells","subject":"Biology","questions":[{"q":"What does the nucleus hold?","options":["DNA","Water","Air","Sugar"],"answer":0,"explanation":"DNA.",},{"q":"Where is energy released?","options":["Mitochondria","Wall","Vacuole","Nucleus"],"answer":0,},{"q":"What is a cell wall made of in plants?","options":["Cellulose","Starch","Fat","Salt"],"answer":0,},],}'; });
  await ask('cells', 'mcq', 5);   ok(await p.locator('[data-item]').count() === 3, T('it asked before replacing what was written, then replaced it'), await p.locator('[data-item]').count());
  ok(await p.locator('[data-item]').count() === 3 && await p.locator('[data-i="1"][data-c="0"]').isChecked(), T('trailing commas and numeric answers are repaired'), await p.locator('[data-item]').count());

  /* 3: smart quotes + cut off ending */
  await p.evaluate(() => { __K.out = '{"title":"Atoms","questions":[{"q":"Smallest part of an element?","options":["Atom","Cell","Planet","Wire"],"answer":"A"},{"q":"Charge of a proton?","options":["Positive","Negative","None","Both"],"answer":"A"},{"q":"Charge of an electron?","options":["Negative","Positive","None","Both"],"answer":"A"},{"q":"Where is the nucleus?","options":["Centre","Edge","Outside","Nowhere"],"answer":"A"}'; });
  await kgo();
  ok(await p.locator('[data-item]').count() === 4, T('an answer that was cut off in the middle is repaired'), await p.locator('[data-item]').count());

  /* 4: garbage and errors */
  await p.evaluate(() => { __K.out = 'Sorry, I cannot do that right now.'; });
  await kgo();
  ok(/did not send a test|not readable/.test(await txt('#tkMsg')) && await p.locator('[data-item]').count() === 4, T('no JSON: friendly message, form untouched'), await txt('#tkMsg'));
  await p.evaluate(() => { __K.out = '{"title":"x","questions":[{"q":"Only one?","options":["a","b","c","d"],"answer":"A"}]}'; }); await kgo();
  ok(/only made 1 question|too short/.test(await txt('#tkMsg')), T('too few questions: friendly message'), await txt('#tkMsg'));
  await p.evaluate(() => { __K.out = '{"questions":[{"q":"Two answers?","options":["a","b"],"answer":"A"}]}'; }); await kgo(); ok(/too short|only made|not allowed/.test(await txt('#tkMsg')), T('wrong number of options: item dropped, friendly message'));
  await p.evaluate(() => { __K.err = 'limit'; }); await kgo(); ok(/used your Knovo credits/.test(await txt('#tkMsg')), T('out of credits: EV.knovoErr wording'), await txt('#tkMsg'));
  await p.evaluate(() => { __K.err = 'network'; }); await kgo(); ok(/could not be reached/.test(await txt('#tkMsg')), T('network error wording'));
  await p.evaluate(() => { __K.err = null; });
  ok(await p.locator('#tkGo').isEnabled(), T('button works again after an error'));

  /* 5: unsafe content from Knovo is left out */
  await p.evaluate(() => { var q = []; for (var i = 0; i < 5; i++) q.push({ q: 'Safe question ' + (i + 1) + '?', options: ['Yes', 'No', 'Maybe', 'Never'], answer: 'A' }); q.push({ q: 'You are a stupid idiot, so what is 2+2?', options: ['4', '5', '6', '7'], answer: 'A' }); q.push({ q: 'Visit www.cheats.com now', options: ['4', '5', '6', '7'], answer: 'A' }); __K.out = JSON.stringify({ title: 'Mixed', description: 'Email me at kid@example.com', questions: q }); });
  await kgo(); if (await p.locator('[data-item]').count() < 5) { } 
  ok(await p.locator('[data-item]').count() === 5 && /2 items were left out/.test(await txt('#tkMsg')), T('unsafe questions from Knovo are dropped and the student is told'), await txt('#tkMsg'));
  ok(await p.inputValue('#tmDesc') === '', T('an unsafe description is blanked'));

  /* 6: other types */
  await p.evaluate(() => { __K.out = '```\n{"title":"Chem symbols","cards":[{"front":"Na","back":"Sodium"},{"front":"K","back":"Potassium"},{"front":"Fe","back":"Iron"},{"front":"Au","back":"Gold"},{"front":"Ag","back":"Silver"}]}\n```'; });
  await p.selectOption('#tkKind', 'cards'); await kgo();
  ok(await p.locator('[data-item]').count() === 5 && await p.inputValue('[data-i="0"][data-f="q"]') === 'Na', T('flashcards from Knovo'), await p.locator('[data-item]').count());
  await p.evaluate(() => { __K.out = '{"title":"Respiration","questions":[{"q":"What is respiration?","answer":"The release of energy from glucose.","marks":2,"keyPoints":["energy","glucose"]},{"q":"Where does it happen?","model_answer":"In the mitochondria.","marks":"9","key_points":"mitochondria;cells"}]}'; });
  await p.selectOption('#tkKind', 'written'); await kgo();
  ok(await p.locator('[data-item]').count() === 2 && await p.inputValue('[data-i="0"][data-f="k"]') === 'energy\nglucose' && await p.inputValue('[data-i="1"][data-f="m"]') === '1', T('written test from Knovo: marks 1 to 6 enforced, key points joined'), await p.locator('[data-item]').count());
  await p.evaluate(() => { __K.out = '{"title":"Forces","sections":[{"heading":"Speed","text":["speed = distance / time","units are m/s"]},{"heading":"Mass","text":"mass is measured in kg"}]}'; });
  await p.selectOption('#tkKind', 'sheet'); await kgo();
  ok(await p.locator('[data-item]').count() === 2 && /- speed = distance/.test(await p.inputValue('[data-i="0"][data-f="t"]')), T('sheet from Knovo: list text becomes bullet lines'));
  await p.selectOption('#tmSub', { label: 'Physics' }); await p.selectOption('#tmLvl', 'IGCSE');
  await p.click('#tmSave'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => __S.calls.filter(x => x[0] === 'save').length) === 1 && /Saved/.test(await txt('#tmMain')), T('saving happens only when the student presses Save'));
  /* pure function checks */
  const pf = await p.evaluate(() => { const M = EV.tests._make; const out = []; out.push(M.parseKnovo('text {"a":1,} more').a); out.push(M.parseKnovo('{"a":"x}y","b":[1,2,]}').b.length); out.push(M.parseKnovo('```JSON\n{"a":2}\n```').a); try { M.parseKnovo('nothing'); out.push('no'); } catch (e) { out.push('threw'); } return out; });
  ok(JSON.stringify(pf) === '[1,2,2,"threw"]', T('parseKnovo: trailing commas, braces inside strings, fences, nothing'), pf);
  ok(errs.length === 0, T('no page errors'), errs);
  await ctx.close();
}
console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
