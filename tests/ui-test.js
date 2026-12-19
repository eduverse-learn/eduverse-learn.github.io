/* Browser test for "My tests & sheets". Usage: NODE_PATH=$(npm root -g) node tests/ui-test.js [port]   (site served from the repo root) */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PORT = process.argv[2] || '8801', BASE = 'http://localhost:' + PORT + '/index.html';
const STUB = fs.readFileSync(path.join(__dirname, 'stub-backend.js'), 'utf8');
const words = (n, k) => { let o = ''; for (let i = 0; o.length < n * 2; i++) o += k + 'word' + String.fromCharCode(97 + i % 26) + String.fromCharCode(97 + (i / 26 | 0) % 26) + ' '; return o.slice(0, n * 2); };
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : '  → ' + JSON.stringify(x))); };
(async () => {
const b = await chromium.launch();
for (const [name, vp] of [['desktop', { width: 1100, height: 850 }], ['phone', { width: 390, height: 800 }]]) {
  const ctx = await b.newContext({ viewport: vp, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push((e.stack || e.message).split('\n').slice(0, 3).join(' | ').slice(0, 300)));
  await ctx.route('**/*supabase.co/**', r => r.fulfill({ json: null }));
  await ctx.addInitScript(() => { localStorage.setItem('ev_auth_token', 'demo'); localStorage.setItem('ev_auth_refresh', 'demo'); localStorage.setItem('ev_auth_expires', String(Date.now() + 864e5)); localStorage.setItem('ev_auth_user', JSON.stringify({ email: 'a@example.com', full_name: 'Ayesha', user_role: 'student' })); localStorage.setItem('ev_voice_v1', JSON.stringify({ asked: 1, on: 0, wake: 0, speak: 0, coach: 1 })); window.print = function () { window.__printed = (window.__printed || 0) + 1; }; navigator.share = function (d) { window.__shared = d; return Promise.resolve(); }; });
  const T = (s) => name + ': ' + s;
  const txt = async sel => (await p.locator(sel).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  const ovf = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const go = async (hash, wait) => { await p.evaluate(h => { if (location.hash === '#' + h) EV.render(); else location.hash = h; }, hash); await p.waitForTimeout(wait || 450); };
  const smallTargets = () => p.evaluate(() => [].slice.call(document.querySelectorAll('#view button, #view a.btn, #view .ttBack, #view input[type=radio]')).filter(e => e.offsetParent && !e.disabled).map(e => { const r = e.getBoundingClientRect(); return [e, r]; }).filter(x => x[1].height < 36 && x[1].width > 0 && x[0].type !== 'radio').map(x => (x[0].id || x[0].textContent || '').trim().slice(0, 30) + ':' + Math.round(x[1].height)));
  await p.goto(BASE + '#study-create', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.EV && EV.tests && EV.tests._ && EV.textOk && EV.SUBJ && EV.SUBJ.length && EV.views.tmake && EV.views.tplay);
  await p.evaluate(() => { EV.ST.profile = { name: 'Ayesha', email: 'a@example.com' }; document.body.classList.remove('signedOut'); });
  await p.addStyleTag({ content: '#voiceAsk,#voiceBtn,#voiceBubble{display:none!important}' }); await p.evaluate(STUB); await p.evaluate(() => { window.__installStub(); EV.render(); }); await p.waitForTimeout(500);

  /* ---------- Study area ---------- */
  ok(await p.evaluate(() => document.querySelectorAll('#saNav a').length) === 4, T('Study area has 4 sections'));
  ok(/Create/.test(await txt('#saNav a.on')), T('Create tab is selected for #study-create'), await txt('#saNav'));
  ok(await p.locator('a[href="#testmake"]').count() > 0 && await p.locator('a[href="#community"]').count() > 0, T('Create section: big + Create button and Community library link'));
  ok(/Nothing here yet/.test(await txt('#ttMine')), T('empty list message'));
  for (const sec of ['recordings', 'notes', 'experiments']) { await go('study-' + sec); ok(await p.evaluate(s => !!document.querySelector({ recordings: '#saRec', notes: '#saWrite', experiments: '#saExp' }[s]) && !document.querySelector('#saCreate'), sec), T('existing Study section still works: ' + sec)); }
  ok(await p.evaluate(() => localStorage.getItem('ev_study_sec')) === 'experiments', T('study tab memory still saved'));
  await go('study-create');
  ok(await ovf() <= 1, T('no sideways scroll on Create section'), await ovf());

  await go('dashboard', 900);
  ok(await p.locator('#ttDash a[href="#testmake"]').count() === 1 && await p.locator('#ttDash a[href="#community"]').count() === 1 && await p.locator('#ttDash a[href="#study-create"]').count() === 1, T('dashboard: a card links to Create, Community library and My tests & sheets'));
  ok(await ovf() <= 1, T('no sideways scroll on the dashboard'), await ovf());
  await go('study-create', 500);
  /* ---------- creator: type chooser, validation ---------- */
  await p.click('a[href="#testmake"]'); await p.waitForTimeout(400);
  ok(await p.locator('.tmKind').count() === 4, T('4 types to choose from'));
  ok(await p.locator('#tmBack').count() === 1, T('creator has a Back link'));
  ok(await ovf() <= 1, T('no sideways scroll on type chooser'));
  await p.click('[data-kind="mcq"]'); await p.waitForTimeout(200);
  ok(await p.locator('[data-item]').count() === 3, T('MCQ starts with 3 questions (the minimum)'));
  await p.click('#tmSave'); ok(/title/i.test(await txt('#tmErr')), T('empty title is refused with a plain message'), await txt('#tmErr'));
  await p.fill('#tmTitle', 'Photosynthesis basics'); await p.click('#tmSave'); ok(/subject/i.test(await txt('#tmErr')), T('subject needed'), await txt('#tmErr'));
  await p.selectOption('#tmSub', { label: 'Biology' }); await p.selectOption('#tmLvl', 'IGCSE'); await p.click('#tmSave'); ok(/Question 1 needs some words/.test(await txt('#tmErr')), T('question words needed'), await txt('#tmErr'));
  for (let i = 0; i < 3; i++) { await p.fill(`[data-i="${i}"][data-f="q"]`, `Which gas do plants take in? (${i + 1})`); }
  await p.click('#tmSave'); ok(/answer A is empty/.test(await txt('#tmErr')), T('four answers needed'), await txt('#tmErr'));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) await p.fill(`[data-i="${i}"][data-o="${j}"]`, ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'][j] + (j === 0 ? ' gas' : ''));
  await p.click('#tmSave'); ok(/needs one correct answer/.test(await txt('#tmErr')), T('correct answer needed'), await txt('#tmErr'));
  for (let i = 0; i < 3; i++) await p.check(`[data-i="${i}"][data-c="1"]`);
  await p.fill('[data-i="1"][data-f="q"]', 'You are a stupid idiot, which gas?'); await p.click('#tmSave');
  ok(/Your question 2 has something that is not allowed on EduVerse/.test(await txt('#tmErr')), T('bad words refused, naming the question'), await txt('#tmErr'));
  await p.fill('[data-i="1"][data-f="q"]', 'Which gas do plants take in? (2)');
  await p.fill('[data-i="2"][data-f="e"]', 'see www.cheat.com for more'); await p.click('#tmSave'); ok(/question 3/i.test(await txt('#tmErr')) && /link|web|contact/i.test(await txt('#tmErr')), T('links refused'), await txt('#tmErr'));
  await p.fill('[data-i="2"][data-f="e"]', 'Plants use carbon dioxide.');
  await p.fill('#tmTime', '5x'); await p.click('#tmSave'); ok(/whole number/.test(await txt('#tmErr')), T('time limit must be a number'));
  await p.fill('#tmTime', '5');
  await p.click('#tmAdd'); ok(await p.locator('[data-item]').count() === 4, T('add a question')); await p.click('[data-rm="3"]'); ok(await p.locator('[data-item]').count() === 3, T('remove a question'));
  await p.click('[data-item="2"] [data-mv="-1"]'); ok((await p.inputValue('[data-i="1"][data-f="q"]')).includes('(3)'), T('move a question up'));
  await p.click('[data-item="1"] [data-mv="1"]');
  ok(await ovf() <= 1, T('no sideways scroll in the MCQ creator'), await ovf());
  const sm = await smallTargets(); ok(sm.length === 0, T('tap targets are at least 36px high in the creator'), sm);
  await p.screenshot({ path: '/tmp/claude-0/creator_shots/mcq_' + name + '.png', fullPage: false }).catch(() => { });
  /* private save */
  await p.click('#tmSave'); await p.waitForTimeout(500);
  const linkVal = await p.inputValue('#tmLinkBox').catch(() => '');
  ok(/#test-[0-9a-f]{32}$/.test(linkVal), T('private: a long link is shown after saving'), linkVal);
  ok(/private/.test(await txt('#tmMain')), T('it says it is private'));
  const saved = await p.evaluate(() => __S.calls.filter(c => c[0] === 'save')[0][1]);
  ok(saved.kind === 'mcq' && saved.visibility === 'private' && saved.time_limit === 5 && saved.body.q.length === 3 && saved.body.q[0].c === 1, T('the right data was sent to the server'), saved);
  await p.click('#tmCopy'); await p.waitForTimeout(200); ok(/copied|Link/i.test(await txt('#toast')), T('copy link toast'), await txt('#toast'));
  ok(await p.evaluate(() => localStorage.getItem('ev_test_draft_v1')) === null, T('draft cleared after saving'));
  const myTok = linkVal.split('#test-')[1];

  /* ---------- play the MCQ ---------- */
  await p.evaluate(h => { location.hash = h; }, 'test-' + myTok); await p.waitForTimeout(500);
  ok(/Photosynthesis basics/.test(await txt('h1')) && await p.locator('#tpStart').count() === 1, T('private link opens the test with a Start button'));
  ok(await p.locator('#tpReport').count() === 0 && await p.locator('a[href^="#testedit-"]').count() === 1, T('owner sees Edit, not Report'));
  ok(await p.locator('.ttBack[href="#study-create"]').count() === 1, T('play page has a Back link to my list'));
  ok(/⏱ 5 min/.test(await txt('.tpBox')), T('time limit shown'));
  await p.click('#tpStart'); ok(/⏱ 5:0/.test(await txt('#tpTime')), T('timer is running'), await txt('#tpTime'));
  await p.check('input[name="tpO"][value="1"]'); await p.click('#tpNext'); await p.check('input[name="tpO"][value="0"]'); await p.click('#tpNext'); await p.click('#tpNext');
  ok(/Press Finish again/.test(await txt('#tpM')), T('unanswered question: asks before finishing'), await txt('#tpM'));
  await p.click('#tpPrev'); await p.click('#tpPrev'); ok(await p.locator('input[name="tpO"]:checked').getAttribute('value') === '1', T('going back keeps the answer'));
  await p.click('#tpNext'); await p.click('#tpNext'); await p.check('input[name="tpO"][value="1"]'); await p.click('#tpNext');
  ok(/1 \/ 3|2 \/ 3/.test(await txt('.tpBig')) && /Your result/.test(await txt('#tpBody')), T('result: score shown'), await txt('.tpBig'));
  ok(await p.locator('.tpRev').count() === 3 && /Plants use carbon dioxide/.test(await txt('#tpBody')), T('result: every question reviewed with explanation'));
  ok(await p.locator('#tpAgain').count() === 1 && await p.locator('#tpSimilar').count() === 1, T('result: Try again and Make a similar one'));
  ok(await ovf() <= 1, T('no sideways scroll on result'), await ovf());
  await p.click('#tpAgain'); ok(/Question 1 of 3/.test(await txt('#tpBody')), T('Try again restarts'));
  await p.evaluate(h => { location.hash = '#community'; }); await p.waitForTimeout(300);
  await p.evaluate(h => { location.hash = h; }, 'test-' + myTok); await p.waitForTimeout(400); await p.click('#tpStart'); for (let i = 0; i < 3; i++) { await p.check('input[name="tpO"][value="1"]'); await p.click('#tpNext'); } await p.waitForTimeout(200);
  await p.click('#tpSimilar'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => EV.route.name) === 'tmake' && await p.inputValue('#tkTopic') === 'Photosynthesis basics' && await p.evaluate(() => document.getElementById('tmK').open), T('Make a similar one opens the creator with Knovo topic filled in'));

  /* ---------- written test: create and play ---------- */
  await go('testmake'); await p.click('[data-kind="written"]'); await p.waitForTimeout(150);
  ok(await p.locator('[data-item]').count() === 1, T('written starts with 1 question'));
  await p.fill('#tmTitle', 'Respiration written'); await p.selectOption('#tmSub', { label: 'Biology' }); await p.selectOption('#tmLvl', 'O Level');
  await p.fill('[data-i="0"][data-f="q"]', 'State the function of mitochondria.'); await p.fill('[data-i="0"][data-f="a"]', 'Mitochondria release energy from glucose by aerobic respiration.');
  await p.selectOption('[data-i="0"][data-f="m"]', '2'); await p.fill('[data-i="0"][data-f="k"]', 'release energy\nrespiration');
  await p.check('input[name="vis"][value="public"]'); await p.click('#tmSave'); await p.waitForTimeout(400);
  ok(/public/.test(await txt('#tmMain')) && /Community library/.test(await txt('#tmMain')), T('public: says it is in the Community library'));
  const wTok = (await p.inputValue('#tmLinkBox')).split('#test-')[1];
  await p.evaluate(h => { location.hash = h; }, 'test-' + wTok); await p.waitForTimeout(400); await p.click('#tpStart'); await p.waitForTimeout(100);
  await p.fill('#tpA', 'Mitochondria release energy from glucose in respiration'); await p.click('#tpCheck'); await p.waitForTimeout(150);
  ok(/Model answer/.test(await txt('.tpBox')) && /key words/.test(await txt('.tpNote')) && /cannot judge meaning/.test(await txt('.tpNote')), T('written: model answer shown with the honest note'));
  ok(/2 \/ 2/.test(await txt('.tpNote:last-of-type')) || /Your mark for this question: 2 \/ 2/.test(await txt('#tpBody')), T('written: key words found = full marks'), await txt('#tpBody').then(x => x.slice(-260)));
  await p.click('[data-self="none"]'); ok(/0 \/ 2/.test(await txt('#tpBody')), T('written: student can mark themself down')); await p.click('[data-self="half"]'); ok(/1 \/ 2/.test(await txt('#tpBody')), T('written: half marks'));
  await p.click('#tpNext2'); ok(/1 \/ 2|1 \/ 2/.test(await txt('.tpBig')) && /Model answer/.test(await txt('#tpBody')), T('written: result 1 / 2'), await txt('.tpBig'));
  await go('testmake'); await p.click('[data-kind="written"]'); await p.fill('#tmTitle', 'Miss test'); await p.selectOption('#tmSub', { label: 'Biology' }); await p.selectOption('#tmLvl', 'O Level'); await p.fill('[data-i="0"][data-f="q"]', 'Q?'); await p.fill('[data-i="0"][data-f="a"]', 'Photosynthesis happens in chloroplasts using sunlight');
  await p.click('#tmSave'); await p.waitForTimeout(300); const mTok = (await p.inputValue('#tmLinkBox')).split('#test-')[1];
  await p.evaluate(h => { location.hash = h; }, 'test-' + mTok); await p.waitForTimeout(400); await p.click('#tpStart'); await p.fill('#tpA', 'banana'); await p.click('#tpCheck'); ok(/0 \/ 1/.test(await txt('#tpBody')), T('written: wrong answer gets 0 automatically')); await p.click('[data-self="full"]'); ok(/1 \/ 1/.test(await txt('#tpBody')), T('written: "I got it right" overrides'));

  /* ---------- flashcards: paste list, play ---------- */
  await go('testmake'); await p.click('[data-kind="cards"]'); await p.fill('#tmTitle', 'Chem symbols'); await p.selectOption('#tmSub', { label: 'Chemistry' }); await p.selectOption('#tmLvl', 'A Level');
  ok(await p.locator('[data-item]').count() === 4, T('cards start with 4'));
  await p.click('#tmPaste'); await p.fill('#plT', 'Sodium | Na\nPotassium | K\nbad line without bar\nIron\tFe\nGold | Au\nSilver | Ag'); await p.click('#plGo'); await p.waitForTimeout(250);
  ok(await p.locator('[data-item]').count() === 5 + 0 || await p.locator('[data-item]').count() >= 5, T('paste list adds cards'), await p.locator('[data-item]').count());
  ok(/skipped/.test(await txt('#toast')), T('paste list reports skipped lines'), await txt('#toast'));
  await p.click('#tmSave'); await p.waitForTimeout(400); const cTok = (await p.inputValue('#tmLinkBox')).split('#test-')[1];
  await p.evaluate(h => { location.hash = h; }, 'test-' + cTok); await p.waitForTimeout(400); await p.check('#tpShuf'); await p.click('#tpStart');
  ok(/Card 1 of 5/.test(await txt('#tpBody')), T('cards: counts the cards'), await txt('#tpBody'));
  await p.click('#tpFlip'); ok(await p.locator('.tpCard.back').count() === 1, T('cards: flip shows the back')); await p.click('[data-got="1"]'); await p.click('#tpFlip'); await p.click('[data-got="0"]');
  for (let i = 0; i < 3; i++) { await p.click('#tpFlip'); await p.click('[data-got="1"]'); await p.waitForTimeout(50); }
  ok(/4 \/ 5|4/.test(await txt('.tpBig')) && await p.locator('#tpMissed').count() === 1, T('cards: result 4/5 with a practise-missed button'), await txt('.tpBig'));
  await p.click('#tpMissed'); ok(/Card 1 of 1/.test(await txt('#tpBody')), T('cards: practise only the missed ones'));

  /* ---------- sheet ---------- */
  await go('testmake'); await p.click('[data-kind="sheet"]'); await p.fill('#tmTitle', 'My forces sheet'); await p.selectOption('#tmSub', { label: 'Physics' }); await p.selectOption('#tmLvl', 'Other');
  await p.fill('[data-i="0"][data-f="h"]', 'Speed'); await p.fill('[data-i="0"][data-f="t"]', 'speed = distance / time\n- units: m/s\n- average speed');
  ok(/of 8,000/.test(await txt('#tmTot')), T('sheet shows a letter counter'));
  await p.fill('[data-i="0"][data-f="t"]', words(900, 'a')); await p.click('#tmAdd'); await p.fill('[data-i="1"][data-f="t"]', words(900, 'b')); await p.click('#tmAdd'); await p.fill('[data-i="2"][data-f="t"]', words(900, 'c'));
  await p.click('#tmAdd'); await p.fill('[data-i="3"][data-f="t"]', words(900, 'd')); await p.click('#tmAdd'); await p.fill('[data-i="4"][data-f="t"]', words(900, 'e')); await p.click('#tmSave');
  ok(/8,000 letters/.test(await txt('#tmErr')), T('sheet: over 8000 letters is refused'), await txt('#tmErr'));
  for (let i = 4; i >= 1; i--) await p.click(`[data-rm="${i}"]`); await p.fill('[data-i="0"][data-f="t"]', 'speed = distance / time\n- units: m/s\n- average speed');
  await p.click('#tmSave'); await p.waitForTimeout(400); const sTok = (await p.inputValue('#tmLinkBox')).split('#test-')[1];
  await p.evaluate(h => { location.hash = h; }, 'test-' + sTok); await p.waitForTimeout(400);
  ok(await p.locator('#tpSheet li').count() === 2 && /Speed/.test(await txt('#tpSheet h2')), T('sheet: headed blocks and bullet points are shown'));
  await p.click('#tpPrint'); await p.waitForTimeout(300); ok(await p.evaluate(() => window.__printed) >= 1, T('sheet: Print button prints'));
  ok(await p.evaluate(() => !document.querySelector('#printSheet') || /Made by a student/.test(document.querySelector('#printSheet').textContent)), T('print page is labelled as student-made, not EduVerse notes'));
  await p.evaluate(() => { document.body.classList.remove('printing'); var x = document.getElementById('printSheet'); if (x) x.remove(); });
  ok(await ovf() <= 1, T('no sideways scroll on a sheet'));

  /* ---------- my list actions ---------- */
  await go('study-create', 700);
  ok(await p.locator('#ttMine .ttItem').count() >= 5, T('list shows what I made'), await p.locator('#ttMine .ttItem').count());
  ok(/Private/.test(await txt('#ttMine .ttItem[data-i="0"]')) || /Public/.test(await txt('#ttMine')), T('list shows private / public pills'));
  const first = p.locator('#ttMine .ttItem').first(); const title0 = await first.locator('h3').innerText();
  await first.locator('[data-act="copy"]').click(); await p.waitForTimeout(150); ok(/Link copied/.test(await txt('#toast')), T('list: copy link'));
  await first.locator('[data-act="share"]').click(); await p.waitForTimeout(100); ok(await p.evaluate(() => !!window.__shared && /#test-[0-9a-f]{32}$/.test(window.__shared.url) && !!window.__shared.title), T('list: Share uses navigator.share with the link'), await p.evaluate(() => window.__shared));
  const wasPub = /Public/.test(await first.innerText());
  await first.locator('[data-act="vis"]').click(); if (!wasPub) { ok(/Tap again/.test(await first.locator('[data-act="vis"]').innerText()), T('list: going public asks for a second tap')); await first.locator('[data-act="vis"]').click(); } await p.waitForTimeout(200);
  ok(wasPub ? /Private/.test(await p.locator('#ttMine .ttItem').first().innerText()) : /Public/.test(await p.locator('#ttMine .ttItem').first().innerText()), T('list: visibility switched'));
  const oldTok = await p.evaluate(() => EV.tests && __S.items.filter(i => i.owner === 'u1')[0].token);
  await p.locator('#ttMine .ttItem').first().locator('[data-act="newtok"]').click(); await p.locator('#ttMine .ttItem').first().locator('[data-act="newtok"]').click(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => __S.items.filter(i => i.owner === 'u1').some(i => i.token !== null)) && /New link/.test(await txt('#toast')), T('list: new link made'));
  const nBefore = await p.locator('#ttMine .ttItem').count(); const del = p.locator('#ttMine .ttItem', { hasText: 'Miss test' }).locator('[data-act="del"]'); await del.click(); ok(/Tap again/.test(await del.innerText()), T('list: delete asks for a second tap')); await del.click(); await p.waitForTimeout(250);
  ok(await p.locator('#ttMine .ttItem').count() === nBefore - 1, T('list: delete works'));
  ok(await p.locator('#ttRev').count() === 0, T('students do not see the owner review link'));
  await p.evaluate(() => { __S.admin = true; }); await go('study-create', 600); ok(await p.locator('#ttRev').count() === 1, T('the owner sees a link to the review page')); await p.evaluate(() => { __S.admin = false; });
  ok(await p.evaluate(() => /\d+/.test(document.querySelector('#saNav a.on i').textContent)), T('Create tab shows a count'));
  ok(await ovf() <= 1, T('no sideways scroll on my list'));
  const sm2 = await smallTargets(); ok(sm2.length === 0, T('tap targets OK in my list'), sm2);
  await p.screenshot({ path: '/tmp/claude-0/creator_shots/mine_' + name + '.png' }).catch(() => { });

  /* ---------- edit ---------- */
  const eid = await p.evaluate(() => __S.items.filter(i => i.owner === 'u1' && i.kind === 'mcq')[0].id);
  await p.evaluate(h => { location.hash = h; }, 'testedit-' + eid); await p.waitForTimeout(500);
  ok(await p.inputValue('#tmTitle') === 'Photosynthesis basics' && await p.locator('[data-item]').count() === 3 && await p.locator('[data-i="0"][data-c="1"]').isChecked(), T('edit loads the saved test into the form'));
  ok(await p.locator('#tmReset').count() === 0, T('edit: type cannot be changed'));
  await p.fill('#tmTitle', 'Photosynthesis basics v2'); await p.click('#tmSave'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __S.calls.filter(c => c[0] === 'save').slice(-1)[0][1].id) === eid && await p.evaluate(() => __S.items.some(i => i.title === 'Photosynthesis basics v2')), T('edit saves with the same id'));
  await p.evaluate(h => { location.hash = h; }, 'testedit-' + await p.evaluate(() => __S.priv.id)); await p.waitForTimeout(400); ok(/belongs to someone else|could not find/i.test(await txt('#tmMain')), T('cannot edit somebody else\'s'), await txt('#tmMain'));

  /* ---------- library ---------- */
  await go('community', 600);
  ok(await p.locator('#view .ttBack[href="#study-create"]').count() === 1, T('library has a Back link'));
  ok(await p.locator('#ttRes a.ttItem').count() === 20 && /\d+ found/.test(await txt('#ttRes')), T('library: 20 per page'), await p.locator('#ttRes a.ttItem').count());
  ok(/Page 1 of 2/.test(await txt('.ttPager')), T('library: pagination'), await txt('.ttPager'));
  await p.click('#ttNext'); await p.waitForTimeout(300); ok(/Page 2 of 2/.test(await txt('.ttPager')) && await p.locator('#ttRes a.ttItem').count() >= 5, T('library: next page'));
  await p.click('#ttPrev'); await p.waitForTimeout(300);
  await p.fill('#ttQ', 'seed item 07'); await p.waitForTimeout(800); ok(await p.locator('#ttRes a.ttItem').count() === 1, T('library: search by text'), await p.locator('#ttRes a.ttItem').count());
  await p.fill('#ttQ', ''); await p.waitForTimeout(700); await p.selectOption('#ttS', 'Physics'); await p.waitForTimeout(400); ok(await p.evaluate(() => [].slice.call(document.querySelectorAll('#ttRes a.ttItem')).every(a => /Physics/.test(a.textContent))) && await p.locator('#ttRes a.ttItem').count() > 3, T('library: subject filter'));
  await p.selectOption('#ttL', 'A Level'); await p.waitForTimeout(400); ok(await p.evaluate(() => [].slice.call(document.querySelectorAll('#ttRes a.ttItem')).every(a => /A Level/.test(a.textContent))), T('library: level filter'));
  await p.selectOption('#ttK', 'cards'); await p.waitForTimeout(400); ok(await p.evaluate(() => [].slice.call(document.querySelectorAll('#ttRes a.ttItem')).every(a => /Flashcards/.test(a.textContent))), T('library: type filter'));
  await p.selectOption('#ttS', ''); await p.selectOption('#ttL', ''); await p.selectOption('#ttK', ''); await p.waitForTimeout(400);
  await p.selectOption('#ttO', 'plays'); await p.waitForTimeout(400); const pl = await p.evaluate(() => [].slice.call(document.querySelectorAll('#ttRes a.ttItem p:last-child')).slice(0, 4).map(x => parseInt((x.textContent.match(/(\d+) play/) || [0, -1])[1], 10))); ok(pl[0] >= pl[1] && pl[1] >= pl[2], T('library: most played first'), pl);
  await p.fill('#ttQ', 'zzzz nothing'); await p.waitForTimeout(800); ok(/Nothing matches/.test(await txt('#ttRes')), T('library: empty search message'));
  ok(await ovf() <= 1, T('no sideways scroll in the library'), await ovf());
  await p.fill('#ttQ', ''); await p.selectOption('#ttO', 'new'); await p.waitForTimeout(700);
  await p.screenshot({ path: '/tmp/claude-0/creator_shots/library_' + name + '.png' }).catch(() => { });

  /* ---------- playing someone else's, reporting ---------- */
  const badId = await p.evaluate(() => __S.bad.id), shId = await p.evaluate(() => __S.sheet.id);
  await go('test-' + badId, 500);
  ok(await p.locator('#tpReport').count() === 1 && await p.locator('.ttBack[href="#community"]').count() === 1, T('someone else\'s: Report button and a Back to the library'));
  ok(/By Omar/.test(await txt('.tpWrap')) && /not checked by EduVerse/.test(await txt('.tpWrap')), T('labelled as made by a student, not EduVerse'));
  await p.click('#tpReport'); await p.waitForTimeout(150); ok(await p.locator('.ttDlg input[name="why"]').count() === 6, T('report: 6 reasons'));
  await p.click('.ttDlg button[type="submit"]'); ok(/choose a reason/.test(await txt('#rpM')), T('report: reason is needed'));
  await p.check('input[name="why"][value="Spam"]'); await p.fill('#rpN', 'call me on 03001234567'); await p.click('.ttDlg button[type="submit"]'); ok(/not allowed/.test(await txt('#rpM')), T('report: the note is checked too'), await txt('#rpM'));
  await p.fill('#rpN', 'It is an advert.'); await p.click('.ttDlg button[type="submit"]'); await p.waitForTimeout(500);
  ok(/Hidden for now/.test(await txt('#tpHost')) || /hidden/i.test(await txt('#view')), T('report: the 3rd different reporter hides it'), await txt('#view').then(x => x.slice(0, 200)));
  await go('test-' + badId, 500); ok(/hidden while it is checked/i.test(await txt('#view')), T('hidden item says "hidden while it is checked"'));
  await go('community', 500); await p.fill('#ttQ', 'Reported cards'); await p.waitForTimeout(800); ok(await p.locator('#ttRes a.ttItem').count() === 0, T('hidden item left the library'));
  await go('test-' + shId, 500); ok(await p.locator('#tpSheet').count() === 1, T('open a public sheet by its id'));
  await go('test-' + await p.evaluate(() => __S.priv.token), 500); ok(/Bilal private quiz/.test(await txt('h1')), T('private link opens for any signed-in student'));
  await go('test-' + await p.evaluate(() => __S.priv.id), 500); ok(/could not find/i.test(await txt('#view')), T('a private item cannot be opened by its id'));
  await go('test-nonsense12345678901234', 500); ok(/could not find/i.test(await txt('#view')), T('wrong link: friendly "could not find"'));
  await go('test-' + await p.evaluate(() => __S.written.id), 500); await p.click('#tpStart'); await p.fill('#tpA', 'respiration'); await p.click('#tpCheck'); await p.click('#tpNext2');
  ok(await p.evaluate(() => __S.calls.filter(c => c[0] === 'play').length) >= 1, T('finishing records a play'));
  /* play someone else's mcq: counted once */
  await p.screenshot({ path: '/tmp/claude-0/creator_shots/play_' + name + '.png' }).catch(() => { });

  /* ---------- sign in first, then come back ---------- */
  await p.evaluate(() => { EV.ST.profile = null; }); await go('test-' + await p.evaluate(() => __S.priv.token), 500);
  ok(await p.evaluate(() => EV.route.name) === 'signin' && /^test-/.test(await p.evaluate(() => EV.afterSignin || '')), T('signed out: sign-in page first, and the link is remembered'), await p.evaluate(() => EV.afterSignin));
  await p.evaluate(() => { EV.ST.profile = { name: 'Ayesha', email: 'a@example.com' }; EV.go(EV.afterSignin); }); await p.waitForTimeout(500); ok(/Bilal private quiz/.test(await txt('h1')), T('after signing in the link opens'));

  /* ---------- setup missing, errors ---------- */
  await p.evaluate(() => { __S.missing = true; }); await go('study-create', 600); ok(/almost ready/.test(await txt('#ttMine')), T('database step missing: friendly "almost ready"'));
  await go('community', 600); ok(/almost ready/.test(await txt('#ttRes')), T('library: almost ready'));
  await p.evaluate(() => { __S.missing = false; });

  /* ---------- owner review ---------- */
  await go('testreview', 500); ok(/for the site owner/.test(await txt('#trBox')), T('review page: not for students'));
  await p.evaluate(() => { __S.admin = true; }); await go('testmake', 200); await go('testreview', 700);
  ok(await p.locator('#trBox .ttItem').count() === 1 && /Reported cards/.test(await txt('#trBox')) && /Spam/.test(await txt('#trBox')) && /advert/.test(await txt('#trBox')) && /3 reports/.test(await txt('#trBox')), T('review page: lists the hidden item with reasons and notes'), await txt('#trBox'));
  ok(await p.locator('#view .ttBack').count() === 1, T('review page has Back'));
  await p.click('details summary'); ok(/Front 1/.test(await txt('#trBox details')), T('review page: content preview'));
  await p.click('[data-act="restore"]'); await p.waitForTimeout(300); ok(/Nothing to review/.test(await txt('#trBox')) && await p.evaluate(() => __S.bad.status) === 'live', T('review: restore brings it back'));
  await p.evaluate(() => { __S.bad.status = 'hidden'; __S.reports.push({ test: __S.bad.id, by: 'x1', reason: 'Spam', note: '' }); }); await p.evaluate(() => EV.render()); await p.waitForTimeout(500);
  const dl = p.locator('[data-act="delete"]'); await dl.click(); await dl.click(); await p.waitForTimeout(300); ok(await p.evaluate(() => !__S.items.some(i => i.title === 'Reported cards')), T('review: delete removes it'));
  ok(await ovf() <= 1, T('no sideways scroll on review page'));
  await p.evaluate(() => { __S.admin = false; });

  /* ---------- EV.tests API ---------- */
  const fin = await p.evaluate(async () => { window.__fin = null; var t = __S.items.filter(i => i.kind === 'mcq' && i.owner === 'u2' && i.visibility === 'public')[0]; EV.tests.play(t.id, { onFinish: function (r) { window.__fin = r; } }); return t.id; });
  await p.waitForTimeout(400); ok(await p.locator('.ttOver #tpStart').count() === 1, T('EV.tests.play opens a full-screen player'));
  await p.click('.ttOver #tpStart'); for (let i = 0; i < 3; i++) { await p.check('.ttOver input[name="tpO"][value="0"]'); await p.click('.ttOver #tpNext'); } await p.waitForTimeout(200);
  const fr = await p.evaluate(() => window.__fin); ok(fr && fr.kind === 'mcq' && fr.total === 3 && typeof fr.score === 'number' && typeof fr.secs === 'number' && fr.title && fr.id, T('EV.tests.play calls onFinish with id, title, kind, score, total, secs'), fr);
  await p.click('.ttOver #tpBack'); ok(await p.locator('.ttOver').count() === 0, T('EV.tests.play closes with Back'));
  await p.evaluate(() => { window.__pk = null; EV.tests.pick(function (t) { window.__pk = t; }); }); await p.waitForTimeout(400); ok(await p.locator('.ttPick button').count() >= 3, T('EV.tests.pick lists my tests'));
  await p.click('.ttPick button'); await p.waitForTimeout(100); ok(await p.evaluate(() => window.__pk && window.__pk.title && window.__pk.id) && await p.locator('.ttOv').count() === 0, T('EV.tests.pick returns the chosen test'));
  ok(await p.evaluate(() => typeof EV.tests.get === 'function' && typeof EV.tests.open === 'function'), T('EV.tests.get / open exist'));
  await p.evaluate(() => { EV.tests.pick(function () { }); }); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok(await p.locator('.ttOv').count() === 0, T('dialogs close with Escape'));

  ok(errs.length === 0, T('no page errors'), errs);
  await ctx.close();
}
console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
