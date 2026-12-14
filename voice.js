/* EduVerse — "Hey Knovo" voice control (first version).
   Speak instead of clicking: "Hey Knovo, take me to the Store", "Hey Knovo, open Accounting A Level past papers",
   "Hey Knovo, start Physics mock paper 1", "Hey Knovo, sign me out", "Hey Knovo, what does this mean" (with text selected).

   How it works
   - The browser's own speech recognition (Chrome, Edge, Safari) turns speech into text. Nothing is recorded or sent by EduVerse.
   - Commands are matched on this device by the rules in run() below; only a spoken question goes to Knovo (as a normal message).
   - It is off until the student turns it on (first-time card, or ☰ menu → Settings), and it only runs while signed in.
   - Two ways to talk: the 🎙 button in the top bar (one command), or the wake word "Hey Knovo" (listens while the tab is open).
   Public: EV.voice.run(text) runs a command as if it had been spoken (also used by the tests). */
(function () {
  'use strict';
  var EV = window.EV; if (!EV) return;
  var $ = EV.$, esc = EV.esc, ST = EV.ST;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var synth = ('speechSynthesis' in window) ? window.speechSynthesis : null;
  var KEY = 'ev_voice_v1';
  var MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  var P = { asked: 0, on: 0, wake: MOBILE ? 0 : 1, speak: 1, confirm: 1, voice: '' };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && typeof sv === 'object') { ['asked', 'on', 'wake', 'speak', 'confirm'].forEach(function (k) { if (sv[k] != null) P[k] = sv[k] ? 1 : 0; }); P.voice = String(sv.voice || ''); } } catch (e) { }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } }

  var rec = null, running = false, wantCommand = 0, muted = false, dict = false, clearAsk = 0, pending = null, QA = null, cmdTimer = 0, quietUntil = 0, fails = 0, lastSel = { t: '', at: 0 }, blocked = false;

  /* ---------- look ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#voiceBtn{width:42px;height:42px;border-radius:50%;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);display:grid;place-items:center;cursor:pointer;font-size:17px;flex:none;position:relative}' +
    '#voiceBtn.on{border-color:var(--tealline);color:var(--teal)}' +
    '#voiceBtn.live{border-color:var(--gold);color:#1b1300;background:var(--gold);animation:vPulse 1.2s ease-in-out infinite}' +
    '@keyframes vPulse{0%,100%{box-shadow:0 0 0 0 rgba(240,180,41,.55)}50%{box-shadow:0 0 0 9px rgba(240,180,41,0)}}' +
    'body.signedOut #voiceBtn,body.signedOut #voiceAsk{display:none!important}' +
    '#voiceBubble{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10060;width:max-content;max-width:min(560px,calc(100vw - 32px));padding:12px 16px;border-radius:16px;background:rgba(5,12,14,.96);border:1px solid var(--tealline);box-shadow:0 18px 40px rgba(0,0,0,.6);color:var(--ivory);font-size:.95rem;line-height:1.45;display:none}' +
    '#voiceBubble.show{display:block}#voiceBubble .h{color:var(--dim);font-size:.8rem;display:block;margin-bottom:2px}#voiceBubble b{color:var(--teal)}' +
    '#voiceBubble ul{margin:6px 0 0;padding-left:18px;font-size:.88rem}#voiceBubble li{margin:2px 0}' +
    '.vAns{display:block;max-height:38vh;overflow:auto}.vAns sup,.vAns sub{font-size:.72em;line-height:0}' +
    '.vAct{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}.vAct button{border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);border-radius:999px;padding:6px 12px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}.vAct button[data-vq="yes"]{background:var(--teal);color:#04201d;border-color:var(--teal)}' +
    '#voiceAsk{position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:88;width:min(360px,calc(100vw - 36px));padding:16px;border-radius:18px;background:linear-gradient(170deg,#081517,#040607);border:1px solid var(--tealline);box-shadow:0 20px 50px rgba(0,0,0,.65);color:var(--ivory)}' +
    '#voiceAsk b{font-size:1.02rem}#voiceAsk p{margin:6px 0 12px;font-size:.88rem;color:var(--dim);line-height:1.5}#voiceAsk .row{display:flex;gap:8px;flex-wrap:wrap}' +
    '@media(max-width:720px){#voiceAsk{bottom:calc(76px + env(safe-area-inset-bottom,0px))}#voiceBubble{bottom:calc(140px + env(safe-area-inset-bottom,0px))}#voiceBtn{width:38px;height:38px}}' +
    '#voiceTalk{position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:10058;width:min(330px,calc(100vw - 36px));padding:12px 14px;border-radius:18px;background:linear-gradient(170deg,#081517,#040607);border:1px solid var(--tealline);box-shadow:0 20px 50px rgba(0,0,0,.65);color:var(--ivory);display:none}' +
    '#voiceTalk.show{display:block}#voiceTalk .top{display:flex;align-items:center;gap:8px}#voiceTalk .top b{flex:1;font-size:.95rem}' +
    '#voiceTalk .dot{width:11px;height:11px;border-radius:50%;background:var(--teal);animation:vPulse2 1.3s ease-in-out infinite;flex:none}#voiceTalk.muted .dot{background:var(--bad);animation:none}' +
    '@keyframes vPulse2{0%,100%{box-shadow:0 0 0 0 rgba(47,224,205,.6)}50%{box-shadow:0 0 0 8px rgba(47,224,205,0)}}' +
    '#voiceTalk button{border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);border-radius:999px;padding:6px 11px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}#voiceTalk.muted [data-vt="mute"]{background:var(--teal);color:#04201d;border-color:var(--teal)}' +
    '#voiceTalk .where{margin-top:8px;font-size:.78rem;color:var(--dim)}#voiceTalk .last{margin-top:6px;font-size:.88rem;line-height:1.45;min-height:2.6em}#voiceTalk .last .h{display:block;color:var(--dim);font-size:.78rem}#voiceTalk .last b{color:var(--teal)}' +
    'body.signedOut #voiceTalk{display:none!important}' +
    '@media(max-width:720px){#voiceTalk{bottom:calc(76px + env(safe-area-inset-bottom,0px))}}' +
    '@media print{#voiceBtn,#voiceBubble,#voiceAsk,#voiceTalk{display:none!important}}';
  document.head.appendChild(css);

  var btn = document.createElement('button');
  btn.id = 'voiceBtn'; btn.type = 'button'; btn.innerHTML = '🎙'; btn.setAttribute('aria-label', 'Voice control');
  var bell = document.getElementById('bellBtn');
  if (bell && bell.parentNode) bell.parentNode.insertBefore(btn, bell); else document.body.appendChild(btn);
  var bub = document.createElement('div'); bub.id = 'voiceBubble'; bub.setAttribute('role', 'status'); bub.setAttribute('aria-live', 'polite'); document.body.appendChild(bub);
  var bubT = 0;
  function bubble(html, ms) { bub.innerHTML = html; bub.classList.add('show'); clearTimeout(bubT); if (ms !== 0) bubT = setTimeout(function () { bub.classList.remove('show'); }, ms || 4200); }
  /* "Knovo is with you": the small panel that stays while Knovo keeps listening, with a mute button */
  var talk = document.createElement('div'); talk.id = 'voiceTalk'; talk.setAttribute('role', 'status'); talk.setAttribute('aria-live', 'polite');
  talk.innerHTML = '<div class="top"><span class="dot"></span><b id="vtTitle">Knovo is listening</b><button type="button" data-vt="mute">🔇 Mute</button><button type="button" data-vt="end" aria-label="End the conversation" title="End">✕</button></div><div class="where" id="vtWhere"></div><div class="last" id="vtLast"></div>';
  document.body.appendChild(talk);
  function paintTalk(msg) {
    talk.classList.toggle('show', !!wantCommand); talk.classList.toggle('muted', muted);
    document.getElementById('vtTitle').textContent = muted ? 'Knovo is muted' : dict ? '✍ Knovo is typing your notes' : 'Knovo is listening';
    talk.querySelector('[data-vt="mute"]').textContent = muted ? '🎙 Unmute' : '🔇 Mute';
    document.getElementById('vtWhere').textContent = '📍 You are on ' + where();
    if (msg != null) document.getElementById('vtLast').innerHTML = msg;
  }
  talk.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vt]'); if (!b) return;
    if (b.dataset.vt === 'end') { endCommand(); return; }
    muted = !muted; if (muted) { stop(); try { synth && synth.cancel(); } catch (x) { } } else { blocked = false; fails = 0; armIdle(); start(); }
    paintBtn(); paintTalk(muted ? 'The microphone is off. Press Unmute to talk again.' : 'I am listening again.');
  });
  function paintBtn() {
    btn.classList.toggle('on', !!P.on && !(wantCommand && !muted)); btn.classList.toggle('live', !!wantCommand && !muted);
    btn.title = !SR ? 'Voice control needs Chrome, Edge or Safari' : !P.on ? 'Turn on voice control' : wantCommand ? 'Listening… say a command' : (P.wake ? 'Say “Hey Knovo”, or press to speak a command' : 'Press and say a command');
    btn.setAttribute('aria-pressed', !!wantCommand);
  }
  /* Knovo's voice. Only the voices built into the student's own browser or device are used (they are licensed to
     that browser), never a recording or an imitation of a real person or a film character. The default is the most
     natural English voice the device has; the student can pick another in Settings. */
  var RANK = [/natural|neural/i, /google uk english female/i, /google us english/i, /google uk english male/i, /^google/i, /samantha|ava|serena|karen|moira|tessa/i, /daniel|alex|oliver|arthur/i, /microsoft (sonia|libby|aria|jenny|zira)/i, /microsoft/i];
  function voices() {
    var v = []; try { v = synth ? synth.getVoices().filter(function (x) { return /^en([-_]|$)/i.test(x.lang || ''); }) : []; } catch (e) { }
    function score(x) { for (var i = 0; i < RANK.length; i++) if (RANK[i].test(x.name)) return i; return RANK.length + (x.localService ? 1 : 0); }
    return v.slice().sort(function (a, b) { return score(a) - score(b) || (/GB/i.test(b.lang) - /GB/i.test(a.lang)) || a.name.localeCompare(b.name); });
  }
  function pickVoice() { var v = voices(); if (!v.length) return null; if (P.voice) { for (var i = 0; i < v.length; i++) if (v[i].name === P.voice) return v[i]; } return v[0]; }
  /* The microphone also hears Knovo's own voice. The browser often joins that to the student's answer in one
     sentence ("shall I be your typist yes"), which then matched nothing and wiped the question. So what Knovo
     just said is remembered, and those words are taken out of what is heard for a few seconds afterwards. */
  var spoke = { set: null, at: 0 };
  function unEcho(txt) {
    if (!spoke.set || Date.now() - spoke.at > 9000) return txt;
    var words = String(txt).split(/\s+/).filter(Boolean), keep = [], hit = 0;
    words.forEach(function (w) { var k = norm(w); if (k && spoke.set[k]) hit++; else keep.push(w); });
    if (words.length < 3 || hit / words.length < 0.6) return txt; /* mostly the student's own words: leave them alone */
    return keep.join(' ');
  }
  function say(t, force) {
    if (dict && !force) return; /* the typist writes in silence */
    if ((!P.speak && !force) || !synth || !t) return;
    try { synth.cancel(); var u = new SpeechSynthesisUtterance(t), vc = pickVoice(); u.lang = 'en-GB'; if (vc) { try { u.voice = vc; u.lang = vc.lang; } catch (e) { } } u.rate = 1.03; quietUntil = Date.now() + Math.min(5000, 500 + t.length * 70);
      var set = {}; norm(t).split(' ').forEach(function (w) { if (w) set[w] = 1; }); spoke = { set: set, at: Date.now() + 4000 };
      u.onend = u.onerror = function () { quietUntil = Date.now() + 300; spoke.at = Date.now(); }; synth.speak(u); setTimeout(function () { try { if (!synth.speaking && !synth.pending) quietUntil = Math.min(quietUntil, Date.now()); } catch (e) { } }, 450); } catch (e) { }
  }
  function done(heard, what, speak) { var h = '<span class="h">Heard: “' + esc(heard) + '”</span>' + what; if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h, pending ? 30000 : (what.length > 220 ? 12000 : 4200)); say(speak || ''); }
  /* where the student is right now, in words: for Knovo, for the panel and for "where am I?" */
  var TABN = { overview: 'overview', notes: 'notes', library: 'practice', topics: 'topics', cards: 'flashcards', technique: 'exam technique', tools: 'study tools', classroom: 'classroom' };
  function where() {
    var r = EV.route || { name: 'home' }, o = r.o, sub = o ? o.s.name + ' ' + o.s.code : '', h = (location.hash || '').slice(1), m, x;
    try {
      if (EV.wsIsOpen && EV.wsIsOpen()) return 'the Study workspace' + (EV.wsTitle && EV.wsTitle() ? ', with “' + EV.wsTitle() + '” open' : '');
      if (r.name === 'mock') { x = EV.imock && EV.imock.state && EV.imock.state(); if (x && x.stage === 'run') return 'a timed mock (' + x.title + '), question ' + (x.i + 1) + ' of ' + x.data.qs.length; if (x && x.stage === 'mark') return 'the marking page of a mock (' + x.title + ')'; x = EV.mockState && EV.mockState(); return x && x.ref && EV.BYREF[x.ref] ? 'Mocks · ' + EV.BYREF[x.ref].s.name + ' ' + EV.BYREF[x.ref].s.code : 'the Mocks page'; }
      if (r.name === 'subject') return sub + ' · ' + (TABN[r.tab] || r.tab);
      if (r.name === 'paperSubj') return 'Past papers · ' + sub;
      if (r.name === 'lab') { if ((m = /^lab-open-(.+)-[oa]$/.exec(h))) { x = ((window.EVLab && EVLab.CAT) || []).filter(function (L) { return L.id === m[1]; })[0]; return 'the experiment “' + (x ? x.t : m[1]) + '” in Labs'; } return 'Labs'; }
      if (r.name === 'store') return 'the Store' + (r.sec ? ' · ' + ({ knovo: 'Knovo plans', classrooms: 'Classrooms', basket: 'your basket', labs: 'Labs plans', notes: 'Revision books' })[r.sec] : '');
      if (r.name === 'topic' && EV.DBTOPIC[r.id]) return 'the topic “' + EV.DBTOPIC[r.id].t.name + '”';
      if (r.name === 'level') { x = (EV.LEVELS || []).filter(function (L) { return L.slug === r.lk; })[0]; return x ? x.title : 'the subjects list'; }
    } catch (e) { }
    if (r.name === 'study') return 'the Study area' + (r.sec ? ' · ' + ({ recordings: 'Recordings', notes: 'Notes', experiments: 'Experiments' })[r.sec] : '');
    return ({ dashboard: 'your dashboard', plan: 'your study plan', technique: 'Exam technique', mistakes: 'your Mistakes notebook', knovo: 'the Knovo chat', papers: 'Past papers', ranks: 'the leaderboard', squad: 'your study squad', about: 'About EduVerse', qualifications: 'the list of qualifications', subjects: 'the subjects list', educator: 'the educator page', partner: 'the partner area', signin: 'the sign-in page' })[r.name] || 'the home page';
  }
  EV.where = where;
  /* Knovo is told the page too (typed chat as well as voice), so "this page" and "here" make sense to it */
  var ctx0 = EV.ctx;
  EV.ctx = function () { var c = ctx0.apply(this, arguments), w = where(); try { if (c.label === 'Home' && EV.route && EV.route.name !== 'home') c.label = w.charAt(0).toUpperCase() + w.slice(1); c.extra = (c.extra ? c.extra + ' ' : '') + 'The student is on this EduVerse page right now: ' + w + '.'; } catch (e) { } return c; };

  /* ---------- understanding ---------- */
  var NUM = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };
  function norm(t) {
    t = (' ' + String(t || '').toLowerCase() + ' ').replace(/[“”"’'`]/g, '').replace(/[.,!?;:()]/g, ' ').replace(/&/g, ' and ');
    t = t.replace(/\b(paper|unit|component|mock|number)\s+(one|two|three|four|five|six|to|too|for)\b/g, function (m, a, b) { return a + ' ' + NUM[b]; });
    t = t.replace(/\b(first|second|third|fourth|fifth|sixth)\s+(paper|mock)\b/g, function (m, a, b) { return b + ' ' + NUM[a]; });
    t = t.replace(/\bp\s?([1-6])\b/g, 'paper $1').replace(/\ba\s?levels?\b|\balevels?\b/g, 'a level').replace(/\bo\s?levels?\b|\bolevels?\b/g, 'o level').replace(/\bas levels?\b/g, 'a level').replace(/\bi\s?g\s?c\s?s\s?e\b/g, 'igcse');
    return t.replace(/\s+/g, ' ').trim();
  }
  /* The recogniser has never heard the word "Knovo", so it writes something close to it. */
  var WAKE = /(?:^|\s)(?:hey|hi|hay|ok|okay|hello|yo|a|hey there)[\s,]+(?:k\s?n[ou]+\s?v[oa]h?|know\s?v[oa]|no\s?v[oa]h?|new\s?vo|canova|can ova|kanov[oa]|kenov[oa]|conov[oa]|nuovo|nobo|novo|nova|novel|noble|naval|knoll vo|nor vo|knows vo)\b[\s,]*/;
  var SUBJ = [
    [/further (maths?|mathematics)/, /^Further Math/], [/add(itional)? (maths?|mathematics)|\badd math/, /^Additional/], [/\b(maths?|mathematics)\b/, /^Mathematics/],
    [/computer science|computing|\bcomputers?\b/, /^Computer Science/], [/\bict\b|\bi c t\b/, /^ICT/], [/information technology/, /^Information Tech/],
    [/english literature|\bliterature\b/, /^Literature/], [/english as a second|second language/, /Second Language/], [/first language/, /First Language/], [/\benglish\b/, /^English/],
    [/pak(istan)? stud/, /^Pakistan/], [/islamiy?at|islamic stud/, /^Islamiyat/], [/environmental/, /^Environmental/], [/global perspective/, /^Global/], [/travel/, /^Travel/],
    [/design (and )?technology/, /^Design/], [/food/, /^Food/], [/thinking skills/, /^Thinking/], [/marine/, /^Marine/], [/media/, /^Media/], [/\blaw\b/, /^Law/],
    [/psychology/, /^Psychology/], [/sociology/, /^Sociology/], [/history/, /^History/], [/geography/, /^Geography/], [/commerce/, /^Commerce/], [/statistics|\bstats\b/, /^Statistics/],
    [/account(ing|s|ancy)?\b/, /^Accounting/], [/business/, /^Business/], [/economics|\becon?\b/, /^Economics/], [/biology|\bbio\b/, /^Biology/], [/chemistry|\bchem\b/, /^Chemistry/],
    [/physics/, /^Physics/], [/\burdu\b/, /^Urdu/], [/\bart\b/, /^Art/]
  ];
  function findSubject(t) {
    var all = (EV.SUBJ || []).filter(function (o) { return !o.soon; }), code = /\b(\d{4})\b/.exec(t), c = [];
    if (code) c = all.filter(function (o) { return String(o.s.code).indexOf(code[1]) >= 0; });
    if (!c.length) for (var i = 0; i < SUBJ.length; i++) if (SUBJ[i][0].test(t)) { c = all.filter(function (o) { return SUBJ[i][1].test(o.s.name); }); if (c.length) break; }
    if (!c.length) return (/\b(this|current) (subject|one)\b/.test(t) && EV.route && EV.route.o) || null;
    var want = /edexcel|pearson|\bial\b/.test(t) ? 'alevel_edx' : /a level|\ba2\b/.test(t) ? 'alevel' : /o level|igcse|gcse/.test(t) ? 'olevel' : '';
    if (!want && EV.route && EV.route.o) want = EV.route.o.lk;
    if (!want && ST.profile) want = /^a/i.test(String(ST.profile.level || '')) ? 'alevel' : /^o/i.test(String(ST.profile.level || '')) ? 'olevel' : '';
    var hit = c.filter(function (o) { return o.lk === want; });
    return (hit.length ? hit : c)[0];
  }
  /* "Open chapter 3 of Physics", "section 2", "chapter 1.2", "next chapter", "the chapter on kinematics":
     opens that part of the subject's notes. The subject is the one named, or the one the student is on. */
  var NW = { zero: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, tree: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
  function numAt(words, i) { /* a number starting at words[i]: digits, "seven", "twenty one"; returns [value, wordsUsed] */
    var w = words[i]; if (w == null) return null;
    if (/^\d{1,3}(st|nd|rd|th)?$/.test(w)) return [parseInt(w, 10), 1];
    if (NW[w] == null) return null;
    if (NW[w] >= 20 && NW[words[i + 1]] != null && NW[words[i + 1]] < 10 && !/^(to|too|for|won|ate|tree)$/.test(words[i + 1])) return [NW[w] + NW[words[i + 1]], 2];
    if (/^(to|too|for|won|ate|tree)$/.test(w) && words[i + 1] != null && !/^(of|in|from|please)$/.test(words[i + 1])) return null; /* "chapter for physics" is not chapter 4 */
    return [NW[w], 1];
  }
  var NSTOP = /^(the|a|an|of|on|in|and|to|for|about|from|my|me|its|is|are|at|this|that|notes?|chapters?|sections?|open|show|go|take|please|level|o|igcse|edexcel|cambridge|as|a2)$/;
  function nTok(x) { return norm(String(x || '').replace(/<[^>]+>/g, ' ')).split(' ').map(function (w) { return w.length > 4 ? w.replace(/(es|s)$/, '') : w; }).filter(function (w) { return w && !NSTOP.test(w); }); }
  function noteJump(t, heard) {
    var words = t.split(' '), kind = '', num = null, dec = null, rel = '', name = '', i, m;
    if (/\b(mock|past papers?|revision book|flash ?cards?|workspace|lab|experiment)\b/.test(t)) return false;
    if ((m = /\b(chapter|section)\s+(?:number\s+|no\s+)?(\d{1,2})\s*(?:\.|point)\s*(\d{1,2})\b/i.exec(heard))) { kind = m[1].toLowerCase(); dec = m[2] + '.' + m[3]; }
    else if ((m = /\b(next|previous|last|first) (chapter|section)\b/.exec(t)) && /next|previous/.test(m[1])) { kind = m[2]; rel = m[1]; }
    else {
      for (i = 0; i < words.length && num == null; i++) if (/^(chapters?|sections?)$/.test(words[i])) {
        var a = numAt(words, i + 1 + (/^(number|no)$/.test(words[i + 1] || '') ? 1 : 0)), b2 = i > 0 ? numAt(words, i - 1) : null;
        if (a) { kind = words[i].replace(/s$/, ''); num = a[0]; } else if (b2 && !/^(to|too|for|won|ate|tree)$/.test(words[i - 1])) { kind = words[i].replace(/s$/, ''); num = b2[0]; }
      }
      if (num == null) {
        if ((m = /\b(chapter|section|notes?)\s+(?:on|about|called|named|of|for|titled)\s+(.+)$/.exec(t))) { kind = m[1]; name = m[2]; }
        else if ((m = /^(?:please\s+)?(?:open|go to|go in|go into|take me to|show me|show|read|bring up)\s+(?:the\s+|my\s+)?(.+?)\s+(chapter|section|notes?)(?:\s+(?:of|in|from|for)\s+.+)?$/.exec(t))) { kind = m[2]; name = m[1]; }
        else return false;
      }
    }
    var o = findSubject(t) || (EV.route && EV.route.o) || null, pool = o ? [o] : null;
    if (name) { /* the words that name the subject or level are not part of the chapter's name */
      var skip = {}; if (o) nTok(o.s.name + ' ' + o.s.code).forEach(function (w) { skip[w] = 1; });
      var want = nTok(name).filter(function (w) { return !skip[w] && !/^(physic|chemistry|biology|math|maths|mathematic|business|economic|accounting|english|urdu|computer|science|history|geography)$/.test(w) || !o; });
      if (!want.length) return false; /* "notes for physics": the subject page, not a chapter */
      name = want;
      if (!o) { /* no subject said: look through the subjects this student likes or opened lately */
        pool = (ST.favs || []).concat(ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(function (x, k, a) { return x && !x.soon && a.indexOf(x) === k; }).slice(0, 8);
        if (!pool.length) { done(heard, 'Which subject? Say, for example, <b>“the chapter on ' + esc(name.join(' ')) + ' in Biology”</b>.', 'Which subject?'); return true; }
      }
    } else if (!o) { done(heard, 'Which subject? Say, for example, <b>“' + esc(kind || 'chapter') + ' ' + esc(dec || String(num || 'two')) + ' of Physics”</b>.', 'Which subject?'); return true; }
    note(heard, '<b>Finding it…</b>', 15000);
    var mine = ++jumpSeq;
    Promise.all(pool.map(function (x) { return EV.bigPending && EV.bigPending(x) ? EV.loadBig(x) : Promise.resolve(); })).then(function () {
      if (mine !== jumpSeq) return;
      var hit = null;
      pool.forEach(function (x) { var h = findNote(x, kind, num, dec, rel, name); if (h && (!hit || h.score > hit.score)) hit = h; });
      if (!hit) {
        var on = o ? ' in ' + esc(o.s.name) + ' ' + esc(String(o.s.code).split(' ')[0]) + ' notes' : '';
        var count = o ? (o.papersN ? o.papersN.length + ' chapters' : EV.notesOf(o).length + ' sections') : '';
        done(heard, name ? 'I could not find a chapter about <b>“' + esc(name.join(' ')) + '”</b>' + on + '.' : 'There is no <b>' + esc(kind) + ' ' + esc(dec || String(num || rel)) + '</b>' + on + (count ? ' (it has ' + count + ')' : '') + '.', 'I could not find that ' + (kind === 'section' ? 'section' : 'chapter') + '.');
        return;
      }
      var go2 = function () {
        EV.openNote = hit.i; go('#notes-' + hit.o.slug);
        setTimeout(function () { var d = document.querySelector('details.note[data-n="' + hit.i + '"]'); if (d) { d.open = true; window.scrollTo({ top: Math.max(0, d.getBoundingClientRect().top + window.scrollY - 96), behavior: 'smooth' }); } }, 450);
        done(heard, '<b>Opening</b> ' + esc(hit.label) + '<span class="h">' + esc(hit.o.s.name) + ' ' + esc(String(hit.o.s.code).split(' ')[0]) + ' notes</span>', 'Opening ' + hit.label.replace(/[·:]/g, ',') + '.');
      };
      go2();
    });
    return true;
  }
  var jumpSeq = 0;
  function findNote(o, kind, num, dec, rel, name) {
    var notes = EV.notesOf(o) || [], P = o.papersN || null, i, k;
    if (!notes.length) return null;
    function title(j) { return EV.strip(notes[j].t); }
    function firstOf(gi) { for (var j = 0; j < notes.length; j++) if (notes[j].gi === gi) return j; return -1; }
    function chapHit(gi, score) { var j = firstOf(gi); return j < 0 ? null : { o: o, i: j, label: P[gi].n, score: score || 1 }; }
    function secHit(j, score) { return { o: o, i: j, label: title(j), score: score || 1 }; }
    var cur = EV.notesSel && EV.notesSel[o.ref] && P ? EV.notesSel[o.ref].c : null;
    if (rel) {
      if (kind === 'chapter' || !P) { if (!P) return null; if (cur == null) cur = 0; k = cur + (rel === 'next' ? 1 : -1); return P[k] ? chapHit(k) : null; }
      var open = document.querySelector('details.note[data-n][open]'), at = open ? +open.dataset.n : firstOf(cur == null ? 0 : cur); k = at + (rel === 'next' ? 1 : -1); return notes[k] ? secHit(k) : null;
    }
    if (dec) { /* "chapter 1.2": the chapter or section whose own number is 1.2 */
      var re = new RegExp('^\\s*(?:[A-Za-z]{1,3}\\d?\\.)?' + dec.replace('.', '\\.') + '(?!\\d)');
      if (P) for (i = 0; i < P.length; i++) if (re.test(P[i].n)) return chapHit(i);
      for (i = 0; i < notes.length; i++) if (re.test(title(i))) return secHit(i);
      return null;
    }
    if (num != null) {
      if (kind === 'section' && P && cur != null && EV.route && EV.route.o === o && EV.route.tab === 'notes') { /* on the notes page: the numbered badge, else the Nth section of this chapter */
        if (notes[num - 1] && notes[num - 1].gi === cur) return secHit(num - 1);
        var inCh = []; for (i = 0; i < notes.length; i++) if (notes[i].gi === cur) inCh.push(i);
        if (inCh[num - 1] != null) return secHit(inCh[num - 1]);
      }
      var reN = new RegExp('^\\s*' + num + '(?:\\.\\d+)*[.:)]?\\s');
      if (P) {
        for (i = 0; i < P.length; i++) if (reN.test(P[i].n + ' ') && !/^\s*\d+\.\d/.test(P[i].n)) return chapHit(i);       /* "3 Dynamics" */
        for (i = 0; i < notes.length; i++) if (new RegExp('^\\s*' + num + '\\.\\d').test(title(i))) return chapHit(notes[i].gi); /* its sections are 3.1, 3.2 … */
        return P[num - 1] ? chapHit(num - 1) : null;
      }
      for (i = 0; i < notes.length; i++) if (reN.test(title(i) + ' ')) return secHit(i);
      return notes[num - 1] ? secHit(num - 1) : null;
    }
    if (name && name.length) {
      var best = null;
      var score = function (txt) { var tk = nTok(txt), got = 0; name.forEach(function (w) { if (tk.indexOf(w) >= 0 || tk.some(function (x) { return x.length > 5 && w.length > 5 && (x.indexOf(w) === 0 || w.indexOf(x) === 0); })) got++; }); return got === name.length ? 10 + got * 2 - Math.min(6, tk.length) * 0.3 : 0; };
      if (P) for (i = 0; i < P.length; i++) { k = score(P[i].n); if (k && (!best || k + 3 > best.score)) { var c1 = chapHit(i, k + 3); if (c1 && (!best || c1.score > best.score)) best = c1; } }
      for (i = 0; i < notes.length; i++) { k = score(title(i)); if (k && (!best || k > best.score)) best = secHit(i, k); }
      return best;
    }
    return null;
  }
  function findLab(t) {
    var CAT = (window.EVLab && EVLab.CAT) || [], best = null, bs = 0;
    CAT.forEach(function (L) {
      if (L.soon) return; var s = 0;
      (L.kw || []).forEach(function (k) { if (t.indexOf(String(k).toLowerCase()) >= 0) s += 3; });
      String(L.t || '').toLowerCase().split(/[^a-z0-9]+/).forEach(function (w) { if (w.length > 3 && new RegExp('\\b' + w + '\\b').test(t)) s += 2; });
      if (s > bs) { bs = s; best = L; }
    });
    return bs >= 3 ? best : null;
  }
  function go(hash) { try { if (pending && pending.typist) pending = null; if (EV.wsIsOpen && EV.wsIsOpen()) { dict = false; EV.closeWorkspace(); } EV.closePair && EV.closePair(); } catch (e) { } if (location.hash === hash) EV.render(); else location.hash = hash; window.scrollTo(0, 0); }
  function selection() { var s = String(window.getSelection ? window.getSelection() : '').trim(); if (s) return s; return Date.now() - lastSel.at < 90000 ? lastSel.t : ''; }
  var HELP = '<b>Things you can say</b><ul><li>“Take me to the Store” · “Open my dashboard” · “Go to the labs”</li><li>“Open Accounting A Level past papers” · “Physics notes” · “Chemistry flashcards”</li><li>“Start Physics mock paper 1” · “Open the pendulum experiment”</li><li>“Open the calculator” · “Go back” · “Scroll down” · “Open settings”</li><li>Select some text, then “What does this mean?” · In the Workspace: “Use the box”, mark a part, “What does this mean?”</li><li>Ask a question: “What is diffusion?” · “Why is the sky blue?” (a short spoken answer, no credits)</li><li>“Open chapter 3 of Physics” · “Section 2” · “Next chapter” · “The chapter on kinematics”</li><li><b>Workspace:</b> on a page with a PDF, “Open this in the workspace” (side by side) · “Page 12” · “Next page” · “Contents” · “Find osmosis” · “Paper only” · “Just notes” · “Go back”</li><li>“Take me to the Study area” for your own notes, notes from a recording and your experiments</li><li>“Where am I?” · “Don’t speak” / “Speak again”</li><li><b>Typist:</b> “Open the workspace for Chemistry”, “Start writing”, then “title …”, “heading …”, “bullet …”, “use black”, “use star bullets”, “highlight this in yellow”, “sticky note …”, “make notes on …”, “undo”, “stop writing”</li><li>Any question: “Define acceleration” is answered from your EduVerse notes, flashcards and formula sheets for free; for Knovo’s AI say “yes” when asked, or start with “Ask Knovo …”</li><li>“Sign me out” · “Stop listening”</li></ul>';


  /* ---------- Knovo as the typist (Workspace) ----------
     "Start writing" turns dictation on: every sentence is typed neatly on the Working sheet and Knovo stays silent.
     Lines that are instructions ("title …", "heading …", "use black", "highlight this in yellow", "sticky note …",
     "use star bullets", "undo", "stop writing") are obeyed, not typed. To give any other command while dictating,
     start it with "Hey Knovo". */
  var COL = 'black|blue|red|green|purple|orange|pink', HLW = 'yellow|green|pink|blue|orange|purple';
  function spoken(x) { return String(x || '').replace(/\s+(comma)\b/gi, ',').replace(/\s+(full stop|period)\b/gi, '.').replace(/\s+question mark\b/gi, '?').replace(/\s+exclamation mark\b/gi, '!').replace(/\s+(colon)\b/gi, ':').replace(/\s+semi ?colon\b/gi, ';').trim(); }
  /* "Make it dark, bold and black", "make that a heading", "underline it", "centre the title": an instruction about
     a line that is already written, not words to type. It only counts as an instruction when every word after
     "make it" is a style word; "make it clear that profits fell" is still typed as a sentence. */
  var STY_FILL = /^(and|a|an|in|to|into|as|the|its|please|colou?r|colou?red|font|text|ink|more|very|bit|little|too|also|with|style|letters?|size|of|like|look|be|bit|much|so|just|now|thanks|pen|writing|written|type|typed)$/;
  function parseStyle(rest) {
    var w = rest.split(' ').filter(Boolean), st = {}, got = [], left = [], i, x, two;
    for (i = 0; i < w.length; i++) {
      x = w[i]; two = x + ' ' + (w[i + 1] || '');
      if (/^(not|no|un|remove|without) (bold|dark|thick)$/.test(two) || /^(unbold|lighter|thin|thinner)$/.test(x)) { st.bold = false; got.push('not bold'); if (!/^(unbold|lighter|thin|thinner)$/.test(x)) i++; }
      else if (/^(not|no|remove|without) (underline|underlined)$/.test(two)) { st.underline = false; got.push('no underline'); i++; }
      else if (/^(not|no|remove|without) (italic|italics)$/.test(two)) { st.italic = false; got.push('not italic'); i++; }
      else if (/^(no|remove|without) (highlight|highlighting)$/.test(two) || x === 'unhighlight') { st.hl = 'none'; got.push('no highlight'); if (x !== 'unhighlight') i++; }
      else if (/^(sub ?heading|sub heading)$/.test(two) || /^(sub) (heading|title)$/.test(two)) { st.kind = 'h'; got.push('a heading'); i++; }
      else if (/^(main|big|page) (title|heading)$/.test(two)) { st.kind = 'title'; got.push('the title'); i++; }
      else if (/^(bullet|bulleted) (point|points|line)$/.test(two)) { st.kind = 'li'; got.push('a bullet point'); i++; }
      else if (/^(sticky|post) (note|it)$/.test(two)) { st.kind = 'note'; got.push('a sticky note'); i++; }
      else if (/^(all|block) (caps|capitals)$/.test(two) || /^(capital|upper) (letters|case)$/.test(two)) { st.upper = true; got.push('capitals'); i++; }
      else if (/^(small|lower) (letters|case)$/.test(two)) { st.lower = true; got.push('small letters'); i++; }
      else if (/^(normal|plain|ordinary|regular) (text|line|writing|paragraph|size)$/.test(two)) { st.kind = 'p'; got.push('normal text'); i++; }
      else if (/^(the|in the) (middle|centre|center)$/.test(two)) { st.align = 'center'; got.push('centred'); i++; }
      else if (/^(bold|bolder|dark|darker|thick|thicker|strong|stronger|heavy)$/.test(x)) { st.bold = true; if (got.indexOf('bold') < 0) got.push('bold'); }
      else if (/^(italic|italics|italicised|italicized|slanted)$/.test(x)) { st.italic = true; got.push('italic'); }
      else if (/^(underline|underlined|underlining)$/.test(x)) { st.underline = true; got.push('underlined'); }
      else if (new RegExp('^(' + COL + ')$').test(x) && !(st.hlNext)) { st.colour = x; got.push(x); }
      else if (/^(yellow)$/.test(x)) { st.hl = 'yellow'; got.push('highlighted yellow'); }
      else if (/^(highlight|highlighted)$/.test(x)) { var c = new RegExp('^(' + HLW + ')$').test(w[i + 1] || '') ? w[++i] : (w[i + 1] === 'in' && new RegExp('^(' + HLW + ')$').test(w[i + 2] || '') ? (i += 2, w[i]) : 'yellow'); st.hl = c; got.push('highlighted ' + c); }
      else if (/^(heading|header|headline|bigger|big|large|larger)$/.test(x)) { st.kind = 'h'; got.push(/head/.test(x) ? 'a heading' : 'bigger'); }
      else if (/^(title|huge|biggest|largest)$/.test(x)) { st.kind = 'title'; got.push(x === 'title' ? 'the title' : 'the biggest'); }
      else if (/^(normal|plain|smaller|small|paragraph|ordinary|regular)$/.test(x)) { st.kind = 'p'; if (st.bold == null && /normal|plain|ordinary|regular/.test(x)) st.bold = false; got.push('normal text'); }
      else if (/^(bullet|bulleted|point)$/.test(x)) { st.kind = 'li'; got.push('a bullet point'); }
      else if (/^(centre|center|centred|centered|middle)$/.test(x)) { st.align = 'center'; got.push('centred'); }
      else if (/^(left)$/.test(x)) { st.align = 'left'; got.push('on the left'); }
      else if (/^(right)$/.test(x)) { st.align = 'right'; got.push('on the right'); }
      else if (/^(capitals|uppercase|caps|capitalised|capitalized)$/.test(x)) { st.upper = true; got.push('capitals'); }
      else if (/^(lowercase)$/.test(x)) { st.lower = true; got.push('small letters'); }
      else if (!STY_FILL.test(x)) left.push(x);
    }
    return { st: st, got: got, left: left };
  }
  var TARGET = '(it|that|this|them|these|everything|all of it|all|the (?:last|previous) (?:line|word|sentence|point|one|bit|paragraph|thing)|the (?:heading|title|line|point|sentence|text|word|paragraph)|(?:this|that) (?:line|word|sentence|point|heading|title|one))';
  function styleCommand(t) {
    var m, tgt = 'it', rest = '';
    t = t.replace(/^(?:(?:can|could|would) you |please |now |and |then |ok |okay |actually |knovo |also )+/, '').replace(/ (?:please|for me|thanks|thank you)$/, '');
    if ((m = new RegExp('^(?:make|turn|change|set|put|colou?r|write|keep|do|show|have|get) ' + TARGET + ' (.+)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^' + TARGET + ' (?:should|must|needs to|has to|shall|will) be (.+)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^' + TARGET + ' is (?:a |the |an )?((?:sub ?|main )?(?:heading|title|header)|bullet(?: point)?)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^(bold|underline|italici[sz]e|capitali[sz]e|centre|center|highlight|unbold|unhighlight)(?: ' + TARGET + ')?$').exec(t))) { tgt = m[2] || 'it'; rest = m[1].replace(/italici[sz]e/, 'italic').replace(/capitali[sz]e/, 'capitals'); }
    else if ((m = /^(?:in |write (?:it|that) in |do (?:it|that) in )(bold|italics?|capitals|black|blue|red|green|purple|orange|pink)$/.exec(t))) { rest = m[1]; }
    else return null;
    var p = parseStyle(rest.replace(/^(?:to |into |as |in |a |an |the |look |more )+/, ''));
    if (!p.got.length || p.left.length) return null; /* something in it was not a style word: it is a sentence, not an instruction */
    delete p.st.hlNext;
    return { st: p.st, got: p.got, which: /heading/.test(tgt) && !/^(this|that)/.test(tgt) ? 'heading' : /title/.test(tgt) ? 'title' : /^(everything|all|them|these)/.test(tgt) ? 'all' : 'last' };
  }
  var dictKind = 'p'; /* what a dictated sentence becomes: a paragraph, or a bullet point after "bullets on" */
  function typist(t, heard, viaWake) {
    var T = EV.wsTypist; if (!T || !T.ready()) return null;
    var m, H = heard.replace(/^[\s,]*(please\s+)?/i, '');
    function rest(re) { return spoken(H.replace(re, '')); }
    function ok(msg) { done(heard, msg, ''); return true; }
    if (/^(start|begin|resume) (writing|typing|dictation|taking notes|notes|the notes)|^(take|write) (notes|dictation|down what i say)$|typist mode|be my typist|^dictation( on)?$|^write what i say/.test(t)) { dict = true; T.show(); try { synth && synth.cancel(); } catch (e) { } paintTalk(); return ok('<b>Typist on.</b> I will write what you say and stay silent. Say “heading …”, “bullet …” or just the sentence. Then: “make it bold”, “make it a heading”, “make it black”, “underline it”, “highlight it”, “delete that”, “change it to …”, “bullets on”. “Stop writing” ends it.'); }
    if (/^(stop|end|finish|pause) (writing|typing|dictation|taking notes|notes|the notes)|^(that is all|thats all|done writing|dictation off)$/.test(t)) { dict = false; paintTalk(); return ok('<b>Typist off.</b> Your notes are saved on this device.'); }
    if (clearAsk && Date.now() - clearAsk < 15000 && /^(yes|yes clear|confirm|clear it|do it)\b/.test(t)) { clearAsk = 0; T.clear(); return ok('<b>Typed notes cleared.</b>'); }
    if (/^(clear|erase|delete|remove) (all )?(the |my )?(typed )?(notes|everything|page|sheet)$/.test(t)) { clearAsk = Date.now(); return ok('Clear all the typed notes? Say <b>“yes, clear”</b> to confirm.'); }
    if (/^(?:no |oh |sorry |please |knovo )*(undo|undo (that|it|this)|(delete|remove|erase|rub out|scratch|cancel|take out|get rid of) (that|it|this|the last (line|point|one|sentence|thing|bit)|(that|this) (line|point|one|sentence))|take (that|it) (out|off|away)|not that|go back one)$/.test(t)) { var u = T.undo(); return ok(u ? '<b>Removed</b> the last line' : 'Nothing to remove.'); }
    /* "change it to …", "I meant …": new words for the last line */
    if ((m = /^(?:no |sorry |actually |oh |please )*(?:(?:change|replace|correct|rewrite) (?:it|that|this|the last (?:line|one|sentence|point)) (?:to|with|as)|i meant|i said|it should say|make it say)\s+\S/.exec(t))) { var nx = T.replaceLast(rest(/^.*?\b(?:(?:to|with|as)|meant|said|say)\s+/i)); return ok(nx ? '<b>Changed to:</b> “' + esc(String(nx).slice(0, 70)) + '”' : 'There is no line to change yet.'); }
    /* an instruction about a line that is already written */
    var sc = styleCommand(t);
    if (sc) { var did = T.styleLast(sc.st, sc.which); return ok(did ? '<b>Done:</b> ' + esc(sc.which === 'all' ? 'everything' : sc.which === 'heading' ? 'the heading' : sc.which === 'title' ? 'the title' : '“' + String(did).slice(0, 40) + '”') + ' is now ' + esc(sc.got.join(', ')) : 'There is no line to change yet. Say the words first, then “make it bold”.'); }
    /* how the next lines are written */
    if (/^(?:start |use |turn on |switch on |write in |write with |type in )bold(?: on| text| writing| letters)?$|^bold on$/.test(t)) { T.bold(true); return ok('<b>Bold on</b> for the next lines. Say “bold off” to stop.'); }
    if (/^(?:stop |turn off |switch off |no more |end )bold(?: text| writing)?$|^bold off$|^(?:normal|plain) (?:weight|writing)$/.test(t)) { T.bold(false); return ok('<b>Bold off</b>'); }
    if (/^(?:start |use |turn on |switch to |write (?:in|as|with) |type (?:in|as) |make (?:them|these|the next (?:lines|ones|points)) (?:as |into |in )?)?(?:bullet ?points?|bullets|a (?:bullet(?:ed)? )?list)(?: on| mode| please)?$|^(?:start|begin) (?:a |the )?list$/.test(t)) { dictKind = 'li'; return ok('<b>Bullet points on.</b> Each sentence is a new point. Say “bullets off” for normal text.'); }
    if (/^(?:stop|end|finish|no more|turn off|switch off) (?:the )?(?:bullet ?points?|bullets|list)$|^(?:bullets|bullet points|list) off$|^(?:back to |use |write )?(?:normal|plain|ordinary) (?:text|writing|lines?|sentences?|paragraphs?)$|^(?:back to )?paragraphs?$/.test(t)) { dictKind = 'p'; return ok('<b>Normal text</b> again'); }
    if (/^(new|next) (line|paragraph)$|^leave a (line|gap)$|^blank line$/.test(t)) { T.add('sp'); return ok('<b>Blank line</b>'); }
    if (/^(new|next) page$/.test(t)) { T.add('pb'); return ok('<b>New page</b>'); }
    if (/^(save|download|export)( it| this| my notes| the notes| notes)?( as)?( a)? pdf$|^(save|download) (my |the )?notes$/.test(t)) { T.savePdf(); return ok('<b>Saving your notes as a PDF</b>'); }
    /* pen colour */
    if ((m = new RegExp('^(?:use|write in|switch to|change to|take)(?: the| a)? (' + COL + ')(?: pen| ink| colou?r)?$').exec(t)) || (m = new RegExp('^(' + COL + ') (?:pen|ink)$').exec(t))) { T.pen(m[1]); return ok('<b>' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' pen</b> for the next lines'); }
    if ((m = new RegExp('^(?:make|colou?r|turn) (?:it|that|this|the (?:heading|title|line|point))(?: in| to)? (' + COL + ')$').exec(t))) { T.colourLast(m[1]); return ok('<b>Made it ' + m[1] + '</b>'); }
    /* bullet style */
    if ((m = /^(?:use|switch to|change to|make them|give me)(?: the| a)? (star|stars|circle|circles|circular|dash|dashes|arrow|arrows|tick|ticks|square|squares|number|numbers|numbered|dot|default|normal|round)(?: bullets?| points?| bullet points?)?$/.exec(t))) { T.bullet(m[1]); return ok('<b>' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' bullets</b> from now on'); }
    /* highlight */
    if (/^remove (the )?highlight/.test(t)) { T.highlight('none'); return ok('<b>Highlight removed</b>'); }
    if ((m = new RegExp('^highlight (.*?)(?:\\s*(?:with|in|using)\\s+(' + HLW + '))?$').exec(t))) {
      var what = m[1].replace(/^(this|that|it|the last|last|the|these|those)\s*/, '').replace(/^(point|line|heading|title|sentence|one|bullet)\b\s*/, '').replace(/^(about|on|that says|saying|with)\s+/, '').trim();
      var got = T.highlight(m[2] || 'yellow', what);
      return ok(got ? '<b>Highlighted</b> in ' + (m[2] || 'yellow') + ': “' + esc(String(got).slice(0, 60)) + '”' : 'There is nothing to highlight yet.');
    }
    /* structure */
    if (/^(?:write |add |make |put )?(?:the |a )?(?:main )?title(?: is| as| of)?[\s:,]+\S/.test(t)) { T.add('title', rest(/^.*?\btitle\b(?:\s+(?:is|as|of))?[\s:,]*/i)); return ok('<b>Title</b> written'); }
    if (/^(?:write |add |make |put )?(?:the |a |new |next )?(?:sub ?)?(?:heading|section|chapter)(?: is| as| called)?[\s:,]+\S/.test(t)) { T.add('h', rest(/^.*?\b(?:sub ?)?(?:heading|section|chapter)\b(?:\s+(?:is|as|called))?[\s:,]*/i)); return ok('<b>Heading</b> written'); }
    if (/^(?:stick |add |put |write |make )?(?:a |the )?(?:sticky ?)?note(?: here| saying| that says| says)?[\s:,]+\S/.test(t) && /sticky|stick|^note\b|post ?it/.test(t)) { T.add('note', rest(/^.*?\bnote\b(?:\s+(?:here|saying|that says|says))?[\s:,]*/i)); return ok('<b>Sticky note</b> added'); }
    if (/^(?:add |write |put |make )?(?:a |the |another |next |new )?(?:bullet ?point|bullet|point)[\s:,]+\S/.test(t)) { T.add('li', rest(/^.*?\b(?:bullet ?point|bullet|point)\b[\s:,]*/i)); return ok('<b>Point</b> added'); }
    if (/^(?:please )?(?:write|type|note down|jot down|add)(?: down)?[\s:,]+\S/.test(t) && !/\bnotes (on|about|for)\b/.test(t)) { T.add('p', rest(/^(?:write|type|note down|jot down|add)(?:\s+down)?[\s:,]*/i)); return ok('<b>Written</b>'); }
    /* Knovo writes the notes itself */
    if ((m = /^(?:make|write|create|prepare|give me|type)(?: me)?(?: some| good| short| the)* notes (?:on|about|for) (.{3,})$/.exec(t))) {
      var topic = rest(/^.*?\bnotes\s+(?:on|about|for)\s+/i); T.show(); done(heard, '<b>Writing notes</b> on “' + esc(topic) + '”… (uses 1 Knovo credit)', '');
      T.compose(topic).then(function (n) { done(heard, '<b>Done:</b> ' + n + ' lines of notes on “' + esc(topic) + '”. Say “highlight …” or “undo” to change them.', ''); }, function (e) { done(heard, 'Knovo could not write those notes just now' + (EV.knovoErr ? ': ' + esc(EV.knovoErr(e)) : '.'), ''); });
      return true;
    }
    /* dictation: anything else that was not addressed to Knovo is typed */
    if (dict && !viaWake) { T.add(dictKind, spoken(H)); return ok(dictKind === 'li' ? '<b>Point</b> added' : '<b>Written</b>'); }
    return null;
  }

  /* Run one command. Returns true when something was done. viaWake: the sentence began with "Hey Knovo". */
  function run(raw, viaWake) {
    var heard = String(raw || '').trim(), t = norm(heard);
    if (!t) return false;
    if (!ST.profile) { done(heard, 'Sign in first, then voice control works.', 'Please sign in first.'); return false; }
    var m;
    if (pending && pending.buy && Date.now() - pending.at < 45000) {
      if (/^(yes|yeah|yep|yes please|ok|okay|sure|add|add it|add that|add it to (my|the) basket|put it in (my|the) basket|buy|buy it|i want it|i will take it|do it)$/.test(t)) { var bi = pending.buy; pending = null; addToBasket(bi); done(heard, '🛒 <b>Added to your basket:</b> ' + esc(bi.t) + ' · ' + EV.money(bi.usd) + '. Checkout opens at launch; your basket is saved.', 'Added to your basket.'); return true; }
      if (/^(no|nope|no thanks|not now|cancel|leave it|never mind|nevermind)$/.test(t)) { pending = null; done(heard, '<b>Okay.</b> Nothing was added.', ''); return true; }
    }
    if (pending && pending.typist && Date.now() - pending.at < 45000) {
      var tn = norm(heard.replace(/[’']/g, ''));
      if (/^(no|nope|nah|not now|not yet|later|maybe later|cancel|never mind|nevermind|dont|do not|i will (write|type))\b/.test(tn)) { pending = null; done(heard, '<b>Okay.</b> Say <b>“start writing”</b> whenever you want me to type.', ''); return true; }
      if (/^(yes|yeah|yep|yup|ya|yah|sure|ok|okay|alright|all right|fine|of course|please|go ahead|go on|do it|start|begin|type|write)\b|\bbe my typist\b|\btype (for me|it|them)\b/.test(tn)) { pending = null; typistOn(heard); return true; }
    }
    var askingTypist = !!(pending && pending.typist && Date.now() - pending.at < 45000);
    if (askingTypist) { /* another sentence is not an answer: the question stays open */ }
    else if (pending && !pending.buy && !pending.typist && Date.now() - pending.at < 30000) {
      if (/^(yes|yeah|yep|yes please|ask|ask it|ask knovo|ask novo|go ahead|send|send it|ok|okay|do it|sure|please do|more|tell me more|ask for more|full answer|the full answer|full working|the full working|in chat|open in chat|full answer in chat)$/.test(t) && (!pending.more || /ask|more|full|chat/.test(t))) { var pq = pending.q; pending = null; sendAI(pq); done(heard, '<b>Asking Knovo</b> (1 credit)', 'Let me think.'); return true; }
      if (/^(no|nope|no thanks|cancel|dont|do not|never mind|nevermind|leave it|thanks|thank you|ok|okay|got it)$/.test(norm(heard.replace(/[’']/g, '')))) { pending = null; done(heard, '<b>Okay.</b> Nothing was sent.', ''); return true; }
    } else pending = null;
    if (/^(help|commands)$|what can (i|you) (say|do|ask)|what do you do/.test(t)) { bubble(HELP, 14000); say('Here are some things you can say.'); return true; }
    if (/(stop|turn off|switch off|disable) (listening|voice|the voice|voice control)|^stop listening/.test(t)) { set('on', 0); done(heard, 'Voice control is <b>off</b>. Turn it on again in ☰ → Settings.', 'Voice control is off.'); return true; }
    if (/^(dont|do not|stop) (speak|talk)(ing)?( to me| back)?$|^(be|stay|keep) (quiet|silent)$|^(silent|quiet) mode$|^no (voice|talking|speaking)$/.test(norm(heard.replace(/[’']/g, '')))) { set('speak', 0); done(heard, '<b>Okay, I will not speak.</b> I still listen and show what I do here.', ''); return true; }
    if (/^(you can |please )?(speak|talk)( again| to me| now)?$|^(voice|speaking) (back )?on$/.test(t)) { set('speak', 1); done(heard, '<b>Speaking is on.</b>', 'I am speaking again.'); return true; }
    if (EV.wsIsOpen && EV.wsIsOpen() && !(dict && !viaWake) && wsVoice(t, heard)) return true;
    var notesOnly = /\b(just|only)\b.*\bnotes?\b|\bnotes? only\b|\b(make|making|write|writing|take|taking|type|typing) (my |some |the |own )?notes\b|\bblank\b|\btypist\b/.test(t);
    if (/\bworkspace\b|\bwork space\b|\bside by side\b/.test(t) || (notesOnly && /^(i am |im |i m |i will be |let me |i want to )?(just |only )?(be )?(make|making|write|writing|take|taking|type|typing) (my |some |the |own )?notes( only)?$|^(just|only) (my )?notes$|^notes only$/.test(t))) {
      if (/\b(close|exit|leave|quit)\b/.test(t)) { dict = false; EV.closeWorkspace && EV.closeWorkspace(); done(heard, '<b>Workspace closed</b>', ''); return true; }
      var named = findSubject(t), here = (EV.route && EV.route.o) || null, wsOpen = !!(EV.wsIsOpen && EV.wsIsOpen());
      /* "open this in the workspace": the PDF on the page goes in side by side, with the tools next to it */
      if (!notesOnly && !wsOpen && EV.openWorkspace && (!named || named === here)) {
        var doc = pickDoc(t);
        if (doc) {
          wsByVoice = 1; EV.openWorkspace(doc.dataset.ws, doc.dataset.wst, doc.dataset.wsms || ''); wsByVoice = 0;
          done(heard, '<b>Opening</b> ' + esc(doc.dataset.wst) + ' <b>side by side</b><span class="h">Say “page 5”, “contents”, “find …”, “paper only”, “just notes” or “go back”.</span>', 'Opening it side by side.'); return true;
        }
      }
      var so = named || here || null, wt = so ? so.s.name + ' ' + String(so.s.code).split(' ')[0] + ' · my notes' : 'My notes';
      wsByVoice = 1;
      if (EV.openWorkspace && !(wsOpen && !named)) EV.openWorkspace('notes:' + (so ? so.ref : 'general'), wt);
      wsByVoice = 0;
      offerTypist(heard, (notesOnly || named || wsOpen ? '<b>Workspace open</b>' : '<b>There is no PDF on this page to open</b>, so here is a blank notes workspace') + (so ? ' for ' + esc(so.s.name) : '') + '.'); return true;
    }
    if (EV.wsIsOpen && EV.wsIsOpen() && /^(go back|back|take me back|exit|leave|get me out|close|close it|close this)$/.test(t)) { closeTop(); done(heard, '<b>Workspace closed.</b> You are back on ' + esc(where()), ''); return true; }
    var ty = typist(t, heard, viaWake); if (ty !== null) return ty;
    if (/\b(sign|log) ?(me )?out\b|\blogout\b|\bsignout\b/.test(t)) { done(heard, '<b>Signing you out…</b>', 'Signing you out.'); setTimeout(function () { EV.closeDrawer && EV.closeDrawer(); EV.closeWorkspace && EV.wsIsOpen && EV.wsIsOpen() && EV.closeWorkspace(); EV.signOut(); }, 500); return true; }
    if (/^(mute|be quiet|stop talking|go to sleep|sleep|that is all|thats all|thank you|thanks|bye|goodbye|end)( knovo| novo)?$/.test(t) && wantCommand) { done(heard, '<b>Okay.</b>', ''); setTimeout(endCommand, 600); return true; }
    if (/^(go )?back$|go back|take me back|previous page|^(exit|leave|get out|get me out)( of)?( here| this| it)?$/.test(t)) { if (closeTop()) { done(heard, '<b>Closed.</b> You are back on ' + esc(where()), ''); return true; } history.back(); done(heard, '<b>Going back</b>', ''); return true; }
    if (/scroll (down|up)|page (down|up)/.test(t)) { window.scrollBy({ top: (/(down)/.test(t) ? 1 : -1) * innerHeight * .8, behavior: 'smooth' }); done(heard, '<b>Scrolling</b>', ''); return true; }
    if (/(go to |scroll to )?(the )?(top|bottom)( of (the )?page)?$/.test(t) && /top|bottom/.test(t) && t.split(' ').length <= 6) { window.scrollTo({ top: /bottom/.test(t) ? document.documentElement.scrollHeight : 0, behavior: 'smooth' }); done(heard, '<b>Moved</b>', ''); return true; }
    if (/^(close|cancel|close it|close this|close that|never mind|nevermind)$/.test(t)) { if (!closeTop()) closeThings(); done(heard, '<b>Closed</b>', ''); return true; }
    if (/calculator/.test(t)) { var f = document.getElementById('calcFab'); if (/close|hide/.test(t)) window.postMessage({ type: 'ev-calc-close' }, '*'); else if (f) f.click(); done(heard, '<b>' + (/close|hide/.test(t) ? 'Closing' : 'Opening') + ' the calculator</b>', ''); return true; }
    if (/\b(settings?|menu|my profile|preferences)\b/.test(t) && !/store|plan/.test(t)) { EV.openDrawer && EV.openDrawer(); setTimeout(function () { var h = Array.prototype.filter.call(document.querySelectorAll('#drawer h4'), function (x) { return /Settings/.test(x.textContent); })[0]; if (h) h.scrollIntoView({ block: 'center' }); }, 350); done(heard, '<b>Opening settings</b> in the menu', 'Here are your settings.'); return true; }

    if (/where am i|which page|what page|where are we/.test(t)) { var w0 = where(); done(heard, 'You are on <b>' + esc(w0) + '</b>', 'You are on ' + w0.replace(/[“”]/g, '') + '.'); return true; }
    if (EV.wsIsOpen && EV.wsIsOpen() && /\b(box|highlighter|highlight tool|normal view)\b/.test(t) && /\b(use|draw|open|give|switch|want|show|start|the|a)\b/.test(t)) { var mk = /normal/.test(t) ? 'view' : /box/.test(t) ? 'box' : 'hl'; EV.wsMark(mk); done(heard, mk === 'view' ? '<b>Back to the normal view</b>' : '<b>' + (mk === 'box' ? 'Box' : 'Highlighter') + ' is ready.</b> Mark the part, then say “what does this mean”.', mk === 'view' ? '' : 'Mark the part you mean.'); return true; }
    /* "what does this mean": the marked part of a paper, or the selected text, goes to Knovo */
    if (/what (does|do|is) (this|that|it|these)( mean| word mean)?|explain (this|that|it|the highlighted|the selected|what i (selected|highlighted))|(define|summari[sz]e|simplify|translate) (this|that|it)/.test(t)) {
      var verb = /summari[sz]e/.test(t) ? 'Summarise this' : /simplify/.test(t) ? 'Explain this in simpler words' : /translate/.test(t) ? 'Explain what this means in simple English' : 'Explain what this means, simply, for my exam';
      if (EV.wsAskMarked && EV.wsAskMarked(verb + '.')) { done(heard, '<b>Asking Knovo</b> about the part you marked', 'Let me look at that.'); return true; }
      var sel = selection();
      if (!sel && EV.wsIsOpen && EV.wsIsOpen()) { EV.wsMark('box'); done(heard, 'Draw a <b>box</b> round the part of the paper you mean, then ask again.', 'Draw a box round the part you mean, then ask me again.'); return false; }
      if (!sel) { done(heard, 'Select (highlight) the words first, then ask again.', 'Highlight the words first, then ask me again.'); return false; }
      askAI(heard, verb + ': “' + sel.slice(0, 1400) + '”', true, 'about what you highlighted'); return true;
    }

    if (/^(check ?out|pay|pay now|buy now|i want to pay|take my money)$/.test(t)) { go('#store-basket'); done(heard, 'EduVerse does not take payments yet. Your basket is saved and <b>checkout opens at launch</b>.', 'Checkout opens at launch. Your basket is saved.'); return true; }
    /* a revision book (paid): open it if the account has it, otherwise the Store first */
    var nj = noteJump(t, heard); if (nj) return true;
    if (/revision (book|notes)|study book|paid notes|cheat ?sheets? book/.test(t)) {
      var bk = findBook(t);
      if (bk) {
        var bp = bookPath(bk);
        if (bp && EV.openWorkspace) { EV.openWorkspace(bp, bk.it.t + ' · revision book'); done(heard, '<b>Opening</b> your ' + esc(bk.it.t) + ' revision book', 'Opening your ' + bk.it.t + ' revision book.'); return true; }
        return offerBuy(heard, bk, '#store-notes', '<b>The ' + esc(bk.it.t) + ' revision book is paid</b> (' + EV.money(bk.usd) + ', ' + esc(bk.pack.short) + '). I have opened it in the Store.', 'That revision book is paid. It costs ' + String(bk.usd) + ' dollars. Shall I add it to your basket?');
      }
      go('#store-notes'); done(heard, '<b>Opening</b> Revision books in the Store', 'Here are the revision books.'); return true;
    }
    var o = findSubject(t);
    /* "open the notes", "past papers", "flashcards" with no subject named: the subject the student is already in */
    if (!o && EV.route && EV.route.o && /\b(notes?|flash ?cards?|cards|past papers?|papers|practi[cs]e|worksheets?|topics?|classroom|mocks?|technique)\b/.test(t)) o = EV.route.o;
    var name = o ? o.s.name + ' ' + String(o.s.code).split(' ')[0] : '';
    /* mocks */
    if (/\bmocks?\b|timed paper|sit a paper/.test(t)) {
      var pn = (/(?:paper|unit|component) (\d)/.exec(t) || [])[1], mn = (/mock (?:number )?(\d)/.exec(t) || [])[1] || '1';
      if (o && pn && EV.imock) {
        var L = EV.imock.list(o).filter(function (x) { return new RegExp('(Paper|Unit|Component)\\s*' + pn + '\\b').test(x.p) || new RegExp('Paper-' + pn + '-').test(x.f); });
        var pick = L.filter(function (x) { return new RegExp('Mock\\s*' + mn + '\\b', 'i').test(x.k || '') || new RegExp('Mock-' + mn + '$').test(x.f); })[0] || L[0];
        if (pick) { EV.imock.open(o.ref, pick.f, 'real'); done(heard, '<b>Starting</b> ' + esc(name) + ' · ' + esc(pick.p) + ' · Mock ' + esc(mn), 'Starting ' + o.s.name + ' paper ' + pn + '. Good luck.'); return true; }
      }
      if (o && EV.openMock) { EV.openMock(o.ref); done(heard, '<b>Opening mocks</b> for ' + esc(name), 'Here are the ' + o.s.name + ' mocks.'); return true; }
      go('#mock'); done(heard, '<b>Opening Mocks</b>', 'Opening mocks.'); return true;
    }
    /* labs */
    if (/\b(labs?|experiments?|practicals?|simulations?)\b/.test(t)) {
      var lab = findLab(t);
      if (lab) { go('#lab-open-' + lab.id + '-a'); done(heard, '<b>Opening the experiment:</b> ' + esc(lab.t), 'Opening ' + lab.t + '.'); return true; }
      go('#lab'); done(heard, '<b>Opening Labs</b>', 'Opening the labs.'); return true;
    }
    /* a subject page */
    if (o) {
      if (/past papers?|\bpapers?\b|topicals?/.test(t) && !papersOpen()) return offerBuy(heard, EV.STORE_PLANS.filter(function (x) { return x.id === 'plan:papers1'; })[0], '#store-knovo', '<b>Past papers are a paid area.</b> The One-Subject Papers plan (' + EV.money(8) + ') opens every paid paper of one subject, for example ' + esc(o.s.name) + '. I have opened the Store.', 'Past papers are a paid area. I have opened the Store. Shall I add the one subject papers plan to your basket?');
      var tab = /past papers?|\bpapers?\b|topicals?/.test(t) ? 'papers' : /flash ?cards?|\bcards\b/.test(t) ? 'cards' : /\bnotes?\b/.test(t) ? 'notes' : /practi[cs]e|worksheets?|questions?|library/.test(t) ? 'library' : /\btopics?\b/.test(t) ? 'topics' : /technique/.test(t) ? 'technique' : /classroom/.test(t) ? 'classroom' : /\btools?\b/.test(t) ? 'tools' : 'overview';
      go('#' + tab + '-' + o.slug);
      var lbl = { papers: 'past papers', cards: 'flashcards', notes: 'notes', library: 'practice', topics: 'topics', technique: 'exam technique', classroom: 'classroom', tools: 'tools', overview: '' }[tab];
      done(heard, '<b>Opening</b> ' + esc(name) + (lbl ? ' · ' + lbl : ''), 'Opening ' + o.s.name + (lbl ? ' ' + lbl : '') + '.'); return true;
    }
    /* places */
    var PLACES = [
      [/\bmy recordings?\b|recording notes|notes from (a |my )?recording|record (my|the|this|a) (lesson|lecture|class|teacher|professor)|upload (a |my )?recording/, '#study-recordings', 'Recordings in your Study area'],
      [/\bmy (own )?notes\b|write (my |some |new )?notes|new notes/, '#study-notes', 'Notes in your Study area'], [/\bmy experiments?\b|create (an |my own |my )?experiment|make (an |my own )?experiment/, '#study-experiments', 'Experiments in your Study area'],
      [/study (area|space|room)/, '#study', 'the Study area'],
      [/basket|\bcart\b/, '#store-basket', 'your basket'], [/revision (books?|packs?)|study notes|paid notes/, '#store-notes', 'Revision books'], [/knovo plans?|credits/, '#store-knovo', 'Knovo plans'],
      [/classrooms?/, '#store-classrooms', 'Classrooms'], [/\b(store|shop)\b/, '#store', 'the Store'], [/past papers?|\bpapers\b|topicals?/, '#papers', 'Past papers'],
      [/dashboard|my progress/, '#dashboard', 'your dashboard'], [/\b(plan|planner|schedule|timetable)\b/, '#plan', 'your study plan'], [/technique/, '#technique', 'Exam technique'],
      [/mistakes?/, '#mistakes', 'your Mistakes notebook'], [/leader ?board|\branks?\b|rankings?/, '#ranks', 'the leaderboard'], [/\bsquads?\b/, '#squad', 'your squad'],
      [/\babout\b/, '#about', 'About EduVerse'], [/subjects?|qualifications?/, '#qualifications', 'the subjects'], [/\bhome\b|start page|main page/, '#home', 'the home page'],
      [/knovo( chat| workspace| page)?$|\bchat\b|\bai\b/, '#knovo', 'Knovo']
    ];
    var nav = /\b(take me|go|open|show|bring|navigate|get me|switch|move|jump)\b/.test(t) || t.split(' ').length <= 4;
    if (nav) for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(t)) {
      if (PLACES[i][1] === '#papers' && !papersOpen()) return offerBuy(heard, EV.STORE_PLANS.filter(function (x) { return x.id === 'plan:papers1'; })[0], '#store-knovo', '<b>Past papers are a paid area.</b> The One-Subject Papers plan (' + EV.money(8) + ') opens every paid paper of one subject. I have opened the Store.', 'Past papers are a paid area. I have opened the Store. Shall I add the one subject papers plan to your basket?');
      go(PLACES[i][1]); done(heard, '<b>Opening</b> ' + PLACES[i][2], 'Opening ' + PLACES[i][2] + '.'); return true; }
    /* a question: EduVerse's own flashcards first (free), Knovo's AI only when asked for */
    if ((m = /^(?:ask knovo|ask novo|ask)\s+(.{3,})$/.exec(t)) || /^(what|whats|why|how|who|when|where|which|explain|define|describe|state|tell me|solve|calculate|give me|can you|could you|is|are|does|do)\b.{6,}/.test(t)) {
      var q = m ? heard.replace(/^\s*ask\s+\S+\s*/i, '') : heard, s2 = selection();
      var full = q.charAt(0).toUpperCase() + q.slice(1) + (s2 && /\b(this|that|it)\b/.test(t) ? ' (about: “' + s2.slice(0, 1200) + '”)' : '');
      var hit = m || (s2 && /\b(this|that|it)\b/.test(t)) ? null : localAnswer(q); /* "ask Knovo ..." goes straight to Knovo */
      if (hit) {
        pending = { q: full, at: Date.now(), more: 1 };
        done(heard, '<span class="h">' + (hit.loose ? 'Closest line in' : 'From') + ' your EduVerse ' + esc(hit.src) + (hit.sub ? ' · ' + esc(hit.sub) : '') + (hit.title ? ' · ' + esc(hit.title) : '') + ' · free</span><span class="vAns">' + hit.html + '</span>' + actions('Ask Knovo for more · 1 credit', 'Thanks'), plain(hit.html).replace(/[⁻⁺]/g, '').slice(0, 340));
        return true;
      }
      askAI(heard, full, !!m);
      return true;
    }
    if (pending && pending.typist && Date.now() - pending.at < 45000) { done(heard, 'I did not catch that. <b>✍ Shall I be your typist?</b> Say <b>“yes”</b> or <b>“no”</b>.' + actions('Yes, be my typist', 'Not now'), ''); return false; }
    done(heard, wantCommand ? 'No command in that. Say <b>“help”</b> to see what works.' : 'I did not find a command for that. Say <b>“Hey Knovo, help”</b> to see what works.', ''); return false;
  }
  /* Paid areas. Asking for something the account does not have opens the Store at the right place and offers the
     basket; it is never opened. (EduVerse takes no payments yet, so "paying" means the basket, ready for launch.) */
  function LV() { return window.EVLive || {}; }
  function papersOpen() { var L = LV(); return !!(L.isPro && (L.isPro() || (L.hasPaperAccess && L.hasPaperAccess()))); }
  function offerBuy(heard, item, hash, text, speak) {
    go(hash); pending = { buy: item, at: Date.now() };
    setTimeout(function () { var b = document.querySelector('[data-cart="' + item.id + '"]'); if (b) { var d = b.closest('details'); if (d) d.open = true; b.scrollIntoView({ block: 'center' }); } }, 500);
    done(heard, '🔒 ' + text + (EV.cartHas && EV.cartHas(item.id) ? ' It is already in your basket.' : actions('Add it to my basket', 'Not now')), speak);
    return true;
  }
  function addToBasket(item) { if (EV.cartHas && !EV.cartHas(item.id)) EV.cartToggle(item); if (EV.route && EV.route.name === 'store') EV.render(); }
  function findBook(t) {
    var all = EV.revisionBooks ? EV.revisionBooks() : [], c = [], i;
    for (i = 0; i < SUBJ.length && !c.length; i++) if (SUBJ[i][0].test(t)) c = all.filter(function (b) { return SUBJ[i][1].test(b.it.t) || SUBJ[i][0].test(norm(b.it.t)); });
    if (!c.length) return null;
    var want = /o level|igcse|gcse/.test(t) ? 'olevel' : /a level|edexcel|pearson|\bial\b|\ba2\b/.test(t) ? 'alevel' : (EV.route && EV.route.o ? (EV.route.o.lk === 'olevel' ? 'olevel' : 'alevel') : (ST.profile && /^o/i.test(String(ST.profile.level || '')) ? 'olevel' : 'alevel'));
    var hit = c.filter(function (b) { return b.pack.key === want; });
    return (hit.length ? hit : c).sort(function (a, b) { return a.it.t.length - b.it.t.length; })[0];
  }
  function bookPath(b) { var L = LV(), P2 = window.EV_STUDY_PACKS || [], f = b.it.f, cand = ['paid/' + b.pack.folder + '/' + f]; (b.pack.also || []).forEach(function (x) { cand.push('paid/' + x + '/' + f); }); P2.forEach(function (p) { if (p !== b.pack && p.items.some(function (x) { return x.f === f; })) cand.push('paid/' + p.folder + '/' + f); }); for (var i = 0; i < cand.length; i++) if (L.canOpenPaid && L.canOpenPaid(cand[i])) return cand[i]; return ''; }
  /* Knovo's AI for a spoken question. Short voice answers have their own daily allowance on the server (15 a day
     free, 200 a day on a paid plan) and use no credits: the answer is a sentence or two, shown here and read
     aloud. When today's allowance is used up, or the server has no allowance yet, the question is an ordinary
     1-credit chat message, and Knovo asks first unless the student switched that off in Settings. */
  var askSeq = 0, vLoad = null, vLoadAt = 0, vLoadFor = '', vState = '';
  /* What the server says about today's short voice answers. After the first load EVLive.voice is the single truth
     (null = no allowance on this server); it is asked again after 5 minutes, on a new day, or for another account. */
  function vReady() {
    var L = LV(), who = '';
    try { who = String((L.user && L.user() || {}).email || ''); } catch (e) { }
    if (!L.loadVoice || !L.askKnovo) return Promise.resolve(null);
    var v = L.voice, stale = v && !v.unlimited && v.resetAt && v.resetAt <= Date.now();
    if (vLoadFor === who && vState === 'loading') return vLoad;
    if (vLoadFor === who && vState === 'done' && !stale && Date.now() - vLoadAt < 5 * 60000) return Promise.resolve(v || null);
    vLoadAt = Date.now(); vLoadFor = who; vState = 'loading';
    vLoad = L.loadVoice().then(function () { vState = 'done'; return L.voice || null; }, function () { vState = 'done'; return null; });
    return vLoad;
  }
  function note(heard, what, ms) { var h = '<span class="h">Heard: “' + esc(heard) + '”</span>' + what; if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h, ms || 45000); }
  function askAI(heard, full, explicit, about) {
    var mine = ++askSeq; pending = null;
    note(heard, '<b>One moment…</b>');
    vReady().then(function (v) {
      if (mine !== askSeq) return;
      if (v && (v.unlimited || v.left > 0)) voiceAnswer(heard, full, mine, about); else creditAsk(heard, full, explicit, v, about);
    });
  }
  function creditAsk(heard, full, explicit, v, about) {
    var used = !!(v && !v.unlimited && v.left <= 0), L = LV(), wait = used && v.resetAt > Date.now() && L.fmtWait ? ' (back in ' + L.fmtWait(v.resetAt - Date.now()) + ')' : '';
    if (!P.confirm || (explicit && !used)) { sendAI(full); done(heard, '<b>Asking Knovo</b> ' + (about ? esc(about) + ' ' : '') + '(1 credit)', 'Let me think.'); return; }
    pending = { q: full, at: Date.now() };
    done(heard, (used ? 'Today’s <b>' + v.size + ' free voice answers</b> are used' + wait + '. Ask Knovo in chat? ' : 'Ask Knovo this? ') + 'It uses <b>1 credit</b>' + creditsLeft() + '.' + actions('Ask Knovo', 'No'),
      used ? 'Your free voice answers for today are used. Shall I ask in chat? It uses one credit.' : 'Shall I ask Knovo? It uses one credit.');
  }
  function speakable(x) { return String(x || '').replace(/```[\s\S]*?```/g, ' ').replace(/\$\$?|\\\(|\\\)|\\\[|\\\]/g, '').replace(/[*#`]+/g, '').replace(/\s+/g, ' ').trim(); }
  function voiceAnswer(heard, full, mine, about) {
    var L = LV(), w = ''; try { w = where(); } catch (e) { }
    var lvl = ST.profile && ST.profile.level ? ' Their level: ' + (/^o/i.test(String(ST.profile.level)) ? 'O Level / IGCSE' : 'A Level') + '.' : '';
    note(heard, '<b>Knovo is thinking…</b><span class="h">short voice answer · no credit</span>');
    L.askKnovo({ mode: 'voice', timeout: 45000, system: 'Spoken question from EduVerse voice control.' + lvl + (w ? ' The student is on this EduVerse page right now: ' + w + '.' : ''), contents: [{ role: 'user', parts: [{ text: full }] }] }).then(function (r) {
      if (mine !== askSeq) return;
      var txt = speakable(r.text), v = r.voice;
      pending = { q: full, at: Date.now(), more: 1 };
      done(heard, '<span class="h">Knovo · ' + (v ? 'free voice answer · ' + (v.unlimited ? 'not counted for you' : v.left + ' of ' + v.size + ' left today') : '1 credit used') + '</span><span class="vAns">' + esc(txt) + '</span>' + actions('Full answer in chat · 1 credit', 'Thanks'), txt.slice(0, 600));
    }, function (e) {
      if (mine !== askSeq) return;
      if (e && e.code === 'voicelimit') return creditAsk(heard, full, false, L.voice, about);
      if (e && e.code === 'limit') return done(heard, 'You have <b>no Knovo credits left</b> right now' + (e.msLeft && L.fmtWait ? ' (more in ' + L.fmtWait(e.msLeft) + ')' : '') + '.', 'You have no credits left right now.');
      done(heard, e && (e.code === 'auth' || e.code === 'banned') ? 'Please <b>sign in again</b>, then ask me once more.' : '<b>Knovo could not answer just now.</b> ' + (e && e.code === 'network' ? 'Check your internet connection.' : 'Please try again in a minute.') + ' Nothing was used.', 'Sorry, I could not answer just now.');
    });
  }
  function sendAI(full) { if (!(EV.wsAsk && EV.wsAsk(full))) EV.askKnovo(full); }
  function actions(yes, no) { return '<span class="vAct"><button type="button" data-vq="yes">' + esc(yes) + '</button><button type="button" data-vq="no">' + esc(no) + '</button></span>'; }
  function creditsLeft() {
    var L = window.EVLive, u = L && L.lastUsage && L.lastUsage.credits;
    if (u) return ' (you have ' + ((Number(u.left) || 0) + (Number(u.topupLeft) || 0)) + ' left)';
    try { if (L && L.loadCredits && !creditsLeft.asked) { creditsLeft.asked = 1; L.loadCredits(); } } catch (e) { }
    return '';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vq]'); if (!b) return;
    if (b.dataset.vq === 'yes' && pending && pending.buy) { var bi = pending.buy; pending = null; addToBasket(bi); (wantCommand ? paintTalk : bubble)('🛒 <b>Added to your basket:</b> ' + esc(bi.t) + ' · ' + EV.money(bi.usd) + '. Checkout opens at launch.'); }
    else if (pending && pending.typist) { var yes = b.dataset.vq === 'yes'; pending = null; if (yes) typistOn(''); else { if (wantCommand) paintTalk('<b>Okay.</b> Say <b>“start writing”</b> whenever you want me to type.'); else bubble('<b>Okay.</b> The typing row above the sheet is always there, and “Hey Knovo, start writing” turns the typist on.', 5000); } }
    else if (b.dataset.vq === 'yes' && pending) { var pq = pending.q; pending = null; sendAI(pq); (wantCommand ? paintTalk : bubble)('<b>Asking Knovo</b> (1 credit)'); }
    else { pending = null; if (wantCommand) paintTalk('<b>Okay.</b>'); else bub.classList.remove('show'); }
  });
  /* The flashcards already on the site (thousands of short question-and-answer cards) answer many spoken questions
     at once, for no credit: "Define acceleration", "What is diffusion?". The card must cover every key word of the
     question; otherwise the student is offered Knovo's AI instead. */
  var STOP = /^(the|a|an|of|is|are|was|in|on|to|and|or|for|what|whats|define|definition|explain|describe|state|give|me|tell|about|does|do|mean|meaning|meant|by|how|why|which|it|its|this|that|with|as|at|be|can|could|you|i|please|one|two|example|examples|between|difference|term|word|called|name|each|us|we|there|any|some|from|into|when|where|who|has|have|will|would|should|my|your|knovo|novo|hey|hi)$/;
  function stem(w) { return w.length > 4 ? w.replace(/ies$/, 'y').replace(/sses$/, 'ss').replace(/([^su])s$/, '$1') : w; } /* plurals only: "marketing" must not become "market" */
  function toks(x) { var seen = {}, out = []; String(x || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).forEach(function (w) { if (w.length < 2 || STOP.test(w)) return; w = stem(w); if (!seen[w]) { seen[w] = 1; out.push(w); } }); return out; }
  function plain(h) { var d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<span class="frc"><i>([\s\S]*?)<\/i><i>([\s\S]*?)<\/i><\/span>/g, '($1)/($2)').replace(/<br\s*\/?>/g, ' '); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  /* Everything EduVerse already holds in the page is searched, not only flashcards:
       flashcards · the short notes and the expanded notes of every subject · the paper-by-paper notes ·
       formula sheets · worked examples · command words · the questions and answers about EduVerse itself.
     E: entries with a short "key" (a flashcard question, a bold term in the notes, a formula name) that the question must match.
     T: every other note line, searched by its full text as a second choice. */
  function buildQA() {
    var E = [], T = [], df = {}, CMD = [];
    function sub(ref) { var o = EV.BYREF && EV.BYREF[ref]; return o ? o.s.name + ' ' + String(o.s.code).split(' ')[0] : ''; }
    function add(list, ref, key, html, title, src, w) { var tk = toks(key); if (!tk.length) return; var set = {}; tk.forEach(function (x) { set[x] = 1; if (list === E) df[x] = (df[x] || 0) + 1; }); list.push({ ref: ref, set: set, n: tk.length, html: html, title: title || '', src: src, w: w || 0 }); }
    function notes(ref, secs, src, w) {
      (secs || []).forEach(function (sec) {
        var b = String((sec && sec.b) || ''), items = b.indexOf('<li') >= 0 ? (b.match(/<li[^>]*>[\s\S]*?<\/li>/g) || []) : b.split(/;\s+/);
        items.forEach(function (it) {
          it = it.replace(/^<li[^>]*>|<\/li>$/g, '').trim(); if (!it) return;
          var m = /^<b>([^<]{2,80}?)\s*:?\s*<\/b>\s*:?\s*([\s\S]{8,})$/.exec(it), tx;
          if (m) { add(E, ref, m[1], '<b>' + m[1].replace(/:\s*$/, '') + ':</b> ' + m[2], sec.t, src, w == null ? 0.04 : w); return; }
          tx = plain(it); if (tx.length > 25 && tx.length < 460) add(T, ref, tx, it, sec.t, src, 0);
        });
      });
    }
    var F = window.EV_FLASH || {};
    Object.keys(F).forEach(function (ref) { (F[ref] || []).forEach(function (c) { if (c && c.q && c.a) add(E, ref, c.q, '<b>' + esc(c.q) + '</b><br>' + esc(c.a), c.tp, 'flashcards', 0.1); }); });
    (EV.SUBJ || []).forEach(function (o) {
      if (o.soon) return;
      notes(o.ref, o.s.notes, 'notes', -0.5); /* short outlines: a last resort after flashcards and the fuller notes */
      (o.s.solved || []).forEach(function (x) { if (x && x.t && x.q) add(E, o.ref, x.t, '<b>' + esc(x.q) + '</b><br>' + (x.steps || []).map(esc).join(' ') + (x.a ? ' <b>' + esc(x.a) + '</b>' : ''), 'Worked example', 'worked examples', 0); });
    });
    var D = window.EV_HUB_DEEP || {}; Object.keys(D).forEach(function (ref) { notes(ref, D[ref], 'notes'); });
    var PN = window.EV_PAPER_NOTES || {}; Object.keys(PN).forEach(function (ref) { (PN[ref] || []).forEach(function (pp) { notes(ref, pp && pp.s, 'notes'); }); });
    var FM = window.EV_FORMULAS || {}; Object.keys(FM).forEach(function (ref) { (FM[ref] || []).forEach(function (g) { (g.r || []).forEach(function (r) { if (r && r[0] && r[1]) add(E, ref, r[0], '<b>' + esc(r[0]) + ':</b> ' + r[1], g.h, 'formula sheet', 0.06); }); }); });
    var X = window.EV_EXTRA || {};
    (X.faq || []).forEach(function (f) { if (f && f.q && f.a) add(E, '', f.q, '<b>' + esc(f.q) + '</b><br>' + esc(f.a), 'About EduVerse', 'help pages', 0.02); });
    (X.commands || []).forEach(function (c) { if (c && c[0]) CMD.push(c); });
    QA = { E: E, T: T, df: df, N: E.length || 1, CMD: CMD, sub: sub };
  }
  function localAnswer(question) {
    if (!QA) buildQA();
    var q = String(question || ''), nq = norm(q), m;
    /* an exam command word: "what does evaluate mean?" */
    if ((m = /\b(state|give|calculate|find|define|show|describe|explain|suggest|compare|evaluate|discuss|outline|analy[sz]e|assess|justify|identify|sketch|determine|predict|deduce)\b/.exec(nq.replace(/^(what does|what is meant by|what do they mean by|meaning of|how do i answer|how to answer)\s+/, '')))
      && /^(what does|what is meant by|what do they mean by|meaning of|how do i answer|how to answer)\b/.test(nq) && /\b(mean|meant|meaning|answer|command|exam|question)\b/.test(nq) && nq.split(' ').length <= 9) {
      var cw = QA.CMD.filter(function (c) { return new RegExp('\\b' + m[1].replace(/[sz]e$/, '[sz]e'), 'i').test(c[0]); })[0];
      if (cw) return { html: '<b>' + esc(cw[0]) + ':</b> ' + esc(cw[1]) + (cw[2] ? ' <i>' + esc(cw[2]) + '</i>' : ''), title: 'Command words', sub: '', src: 'exam technique' };
    }
    /* questions about a particular paper, marks, dates or numbers differ from subject to subject: not answered from notes */
    if (/\d|\b(papers?|marks?|questions?|exams?|syllabus|grade|boundar|timetable|unit|component|today|tomorrow)\b/i.test(q) && !/eduverse|knovo|credit|free|account/i.test(q)) return null;
    var qt = toks(q); if (!qt.length || qt.length > 7) return null;
    function idf(w) { return Math.log(1 + QA.N / (1 + (QA.df[w] || 0))); }
    var cur = EV.route && EV.route.o ? EV.route.o.ref : '', lv = cur ? cur.split('/')[0] : (ST.profile && /^a/i.test(String(ST.profile.level || '')) ? 'alevel' : ST.profile && /^o/i.test(String(ST.profile.level || '')) ? 'olevel' : '');
    function near(ref) { return ref && ref === cur ? 0.25 : ref && ref.split('/')[0] === lv ? 0.08 : 0; }
    var best = null;
    QA.E.forEach(function (k) {
      var got = 0, hit = 0; qt.forEach(function (w) { if (k.set[w]) { got += idf(w); hit++; } });
      if (hit < qt.length) return;                          /* every key word of the question must be in the entry's key */
      if (qt.length === 1 && k.src !== 'flashcards' && (QA.df[qt[0]] || 0) > 20) return; /* one everyday word ("time", "energy") is not a question a note can answer */
      var csum = 0; Object.keys(k.set).forEach(function (w) { csum += idf(w); });
      var prec = got / (csum || 1), sc = prec + near(k.ref) + k.w;   /* and the key must not be about much else */
      if (!best || sc > best.sc) best = { sc: sc, prec: prec, k: k };
    });
    if (best && best.prec >= (qt.length === 1 ? (best.k.src === 'flashcards' ? 0.45 : 0.6) : best.k.ref === cur ? 0.42 : 0.5)) return { html: best.k.html, title: best.k.title, sub: QA.sub(best.k.ref), src: best.k.src };
    /* second choice: a line of the notes that contains every key word, from the student's own subject or level */
    if (qt.length < 2) return null;
    var b2 = null;
    QA.T.forEach(function (k) {
      if (!(k.ref === cur || (!cur && k.ref.split('/')[0] === lv))) return;
      for (var i = 0; i < qt.length; i++) if (!k.set[qt[i]]) return;
      var sc = qt.length / k.n + near(k.ref);
      if (!b2 || sc > b2.sc) b2 = { sc: sc, k: k };
    });
    if (b2 && qt.length / b2.k.n >= 0.16) return { html: b2.k.html, title: b2.k.title, sub: QA.sub(b2.k.ref), src: b2.k.src, loose: 1 };
    return null;
  }
  /* "Shall I be your typist?" Knovo offers it the first time an account opens the Study workspace, and each time
     a notes workspace is opened by voice. Yes (spoken or pressed) turns the typist on: what is said is typed. */
  var wsByVoice = 0;
  function typistOn(heard) {
    var T = EV.wsTypist; if (!T || !T.ready()) { if (heard) done(heard, 'Open the workspace first, then say <b>“start writing”</b>.', ''); return false; }
    if (!P.on) set('on', 1);
    if (EV.wsLayout && EV.wsLayout() === 'focus') EV.wsLayout('side');
    dict = true; T.show(); try { synth && synth.cancel(); } catch (e) { }
    var msg = '<b>Typist on.</b> I will write what you say and stay silent. Say “heading …”, “bullet …” or just the sentence. Then: “make it bold”, “make it a heading”, “make it black”, “underline it”, “highlight it”, “delete that”, “change it to …”, “bullets on”. “Stop writing” ends it.';
    if (!wantCommand) beginCommand(false); else armIdle();
    bub.classList.remove('show'); paintBtn(); paintTalk((heard ? '<span class="h">Heard: “' + esc(heard) + '”</span>' : '') + msg);
    return true;
  }
  function offerKey() { var w = ''; try { w = String((LV().user && LV().user() || {}).email || ''); } catch (e) { } var h = 0; for (var i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) | 0; return 'ev_typist_offer_' + (h >>> 0).toString(36); }
  function offerTypist(heard, lead) {
    pending = { typist: 1, at: Date.now() };
    try { localStorage.setItem(offerKey(), '1'); } catch (e) { }
    var h = (heard ? '<span class="h">Heard: “' + esc(heard) + '”</span>' : '') + (lead ? lead + ' ' : '') + '<b>✍ Shall I be your typist?</b><span class="h">Say what you want written and I type it neatly on the Working sheet: titles, headings, bullet points, colours and highlights.</span>' + actions('Yes, be my typist', 'Not now');
    if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h, 30000);
    if (P.on) say('Shall I be your typist?');
  }
  document.addEventListener('ev-ws-open', function () {
    var byVoice = wsByVoice; wsByVoice = 0; /* the event arrives while openWorkspace is still running */
    if (!SR || !ST.profile || dict || byVoice) return;
    var seen = 1; try { seen = localStorage.getItem(offerKey()); } catch (e) { }
    if (!seen) setTimeout(function () { if (EV.wsIsOpen && EV.wsIsOpen() && !dict) offerTypist('', ''); }, 900);
  });
  /* ---- the Study workspace by voice ----
     "Open this in the workspace" puts the PDF on the page next to the tools. Once it is open: "page 12", "next page",
     "contents", "find osmosis", "side by side", "paper only", "just notes", "calculator", "working sheet". */
  function pickDoc(t) {
    var c = Array.prototype.filter.call(document.querySelectorAll('#view button[data-ws][data-wst], #view a[data-ws][data-wst]'), function (b) { return b.dataset.wstab !== 'chk' && b.offsetParent !== null; });
    if (!c.length) return null;
    var hint = nTok(t.replace(/\b(workspace|work space|side by side|side|open|put|show|view|read|see|go|goto|in|into|inside|the|this|it|that|these|here|pdf|papers?|books?|please|with|tools|knovo|and|me|take|bring|up|study|want|i|to|can|you|lets|let|us)\b/g, ' '));
    var ctx = [], r = EV.route || {}, o = r.o;
    try { if (r.name === 'subject' && r.tab === 'notes' && o && o.papersN && EV.notesSel && EV.notesSel[o.ref] && o.papersN[EV.notesSel[o.ref].c]) ctx = nTok(o.papersN[EV.notesSel[o.ref].c].g + ' ' + o.papersN[EV.notesSel[o.ref].c].n); } catch (e) { }
    var best = null, bs = -1;
    c.forEach(function (b, k) {
      var row = b.closest('.pdf') || b, tk = nTok(b.dataset.wst + ' ' + row.textContent), sc = 0, rc = b.getBoundingClientRect();
      hint.forEach(function (w) { if (tk.indexOf(w) >= 0) sc += 3; }); ctx.forEach(function (w) { if (tk.indexOf(w) >= 0) sc += 1; });
      if (rc.top >= 0 && rc.bottom <= innerHeight) sc += 0.5; sc -= k * 0.001;
      if (sc > bs) { bs = sc; best = b; }
    });
    return best;
  }
  function wsVoice(t, heard) {
    var words = t.split(' '), short = words.length <= 7, m, i, paper = EV.wsHasPaper && EV.wsHasPaper();
    function tell(msg, sp) { done(heard, msg, sp || ''); return true; }
    function page(what, verb) {
      note(heard, '<b>' + (verb || 'Finding the page') + '…</b>', 20000);
      EV.wsPage(what).then(function (r) {
        if (r.page) return done(heard, '<b>Page ' + r.page + '</b> of ' + r.total, what === 'now' ? 'Page ' + r.page + ' of ' + r.total + '.' : '');
        done(heard, r.why === 'nocontents' ? 'I could not find a contents page in this PDF. Try <b>“find …”</b> with a topic name.' : 'This PDF has <b>' + r.total + ' pages</b>' + (r.asked ? ', so there is no page ' + r.asked : '') + '.', r.why === 'nocontents' ? 'I could not find a contents page.' : 'It only has ' + r.total + ' pages.');
      }, function () { done(heard, 'The pages are not ready yet. Try again in a moment.', ''); });
      return true;
    }
    function find(q) {
      note(heard, '<b>Looking for</b> “' + esc(q) + '”…', 30000);
      EV.wsFind(q).then(function (r) {
        if (r.page) return done(heard, '<b>Page ' + r.page + '</b> of ' + r.total + ' mentions “' + esc(q) + '”' + (r.count > 1 ? '<span class="h">' + r.count + ' pages mention it. Say “find ' + esc(q) + '” again for the next one.</span>' : ''), '');
        done(heard, 'I could not find <b>“' + esc(q) + '”</b> in this PDF.', 'I could not find that in this document.');
      }, function () { done(heard, 'The pages are not ready yet. Try again in a moment.', ''); });
      return true;
    }
    /* layout */
    if (short && /\bside by side\b|\bsplit (screen|view)\b|^(show |see )?both( together)?$|\bpaper and (the )?(tools|notes|sheet)\b/.test(t)) { if (!paper) return tell('There is no paper open here. Go back and say <b>“open this in the workspace”</b> on a page with a PDF.'); EV.wsLayout('side'); return tell('<b>Side by side</b>'); }
    if (short && /\bstack(ed)?\b|\btop and bottom\b|\bone above\b/.test(t)) { EV.wsLayout('stack'); return tell('<b>Stacked</b>: paper on top, tools below'); }
    if (short && /^(just|only) (the |my )?(notes?|tools?|sheet|working sheet)$|\b(notes?|tools?) only\b|\bhide (the )?(paper|pdf|book|document)\b|^(i am |im |i m )?(just |only )?(making|taking|writing|typing) (my |some |the )?notes$/.test(t)) { EV.wsLayout('tools'); if (/note|sheet|making|writing|typing|taking/.test(t)) EV.wsPane('sheet'); return tell('<b>Notes only.</b> Say “side by side” to bring the paper back.'); }
    if (short && paper && /\b(paper|pdf|book|document|page) only\b|\bonly (the )?(paper|pdf|book|document)\b|\bhide (the )?(tools?|notes?|sheet|knovo)\b|\bfull ?(screen|paper|page|width)\b|\b(bigger|larger|maximi[sz]e) (the )?(paper|pdf|book)\b/.test(t)) { EV.wsLayout('focus'); return tell('<b>Paper only.</b> Say “side by side” to bring the tools back.'); }
    /* tool tabs */
    if (words.length <= 6 && (m = /^(?:open |show |go to |switch to |use |bring up |show me )?(?:the |my )?(knovo|chat|calculator|calc|graph|graphing calculator|grapher|working sheet|work sheet|worksheet|sheet|mark scheme|marking scheme|answers|answer checker|checker)(?: tab| pane| tool)?(?: please)?$/.exec(t))) {
      var pane = /knovo|chat/.test(m[1]) ? 'knovo' : /graph/.test(m[1]) ? 'graph' : /calc/.test(m[1]) ? 'calc' : /sheet/.test(m[1]) ? 'sheet' : /checker/.test(m[1]) ? 'chk' : 'ms';
      if (EV.wsPane(pane)) return tell('<b>' + ({ knovo: 'Knovo', calc: 'Calculator', graph: 'Graph', sheet: 'Working sheet', ms: 'Mark scheme', chk: 'Answer checker' })[pane] + '</b> is open in the tools');
      if (pane === 'ms' || pane === 'chk') return tell('This paper has no mark scheme attached here.');
    }
    if (!paper) return false;
    /* pages */
    if (/\b(which|what) page\b|\bpage number$|\bhow many pages\b/.test(t)) return page('now', 'Checking');
    for (i = 0; i < words.length; i++) if (/^(page|pg)$/.test(words[i])) {
      var a = numAt(words, i + 1 + (/^(number|no)$/.test(words[i + 1] || '') ? 1 : 0)), b0 = i > 0 && /^\d{1,3}(st|nd|rd|th)$/.test(words[i - 1]) ? [parseInt(words[i - 1], 10)] : null;
      if (a || b0) return page((a || b0)[0], 'Going to page ' + (a || b0)[0]);
    }
    if (/\bnext page\b|\bpage down\b|\bturn (the |over the )?page\b|\bforward (a|one) page\b|^next$/.test(t)) return page('next', 'Next page');
    if (/\bprevious page\b|\bpage (up|back|before)\b|\bback (a|one) page\b|\bgo back (a|one) page\b|^previous$/.test(t)) return page('prev', 'Previous page');
    if (/\bfirst page\b|\b(start|beginning|top) of (the |this )?(paper|pdf|book|document|notes)\b|\bcover page\b/.test(t)) return page('first', 'First page');
    if (/\blast page\b|\bend of (the |this )?(paper|pdf|book|document|notes)\b/.test(t)) return page('last', 'Last page');
    if (short && /\b(table of )?contents?\b( page| area| list| section)?|^(the )?index$/.test(t) && !/^(what|why|how|explain|define)\b/.test(t)) return page('contents', 'Finding the contents');
    if (/^scroll (down|up)$|^(down|up)$/.test(t)) { if (EV.wsScroll(/down/.test(t) ? 1 : -1)) return tell('<b>Scrolling</b>'); return page(/down/.test(t) ? 'next' : 'prev', 'Scrolling'); }
    /* words */
    if ((m = /^(?:please )?(?:find|search for|search|look for|look up|go to (?:the )?(?:part|bit|page|section|chapter|topic|question) (?:about|on|with|called|for|where it says)|take me to (?:the )?(?:part|bit|page|section|chapter|topic|question) (?:about|on|with|called|for)|where (?:is|are|does it (?:say|talk about|mention)))\s+(.{2,80})$/.exec(t))) return find(m[1].replace(/\b(in (this|the) (paper|pdf|book|document|notes)|please)\b/g, '').trim());
    if ((m = /^(?:go to |open |take me to |show me |show )?(?:the )?((?:chapter|section|question|unit|topic) .{1,60})$/.exec(t)) && words.length <= 9) { var q = m[1].replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, function (w) { return NW[w]; }); var dm = /(\d+)\s*(?:\.|point)\s*(\d+)/i.exec(heard); if (dm) q = q.replace(/\d+( point)? \d+/, dm[1] + '.' + dm[2]); return find(/^(chapter|section|question|unit|topic) (on|about) /.test(q) ? q.replace(/^\w+ (on|about) /, '') : q); }
    return false;
  }
  /* "Go back" first closes whatever is open on top of the page (the Study workspace, the paper and mark scheme
     viewer, the Knovo sheet, the menu). Only when nothing is open does it go to the previous page. */
  function closeTop() {
    try {
      if (EV.wsIsOpen && EV.wsIsOpen()) { dict = false; if (pending && pending.typist) pending = null; EV.closeWorkspace(); paintTalk(); return true; }
      if (document.body.classList.contains('pvOpen') && EV.closePair) { EV.closePair(); return true; }
      var sh = document.querySelector('#sheet.open'), dr = document.querySelector('#drawer.open'), cp = document.getElementById('calcPopup');
      if (sh && EV.closeSheet) { EV.closeSheet(); return true; }
      if (dr && EV.closeDrawer) { EV.closeDrawer(); return true; }
      if (cp && cp.classList.contains('open')) { closeThings(); return true; }
    } catch (e) { }
    return false;
  }
  function closeThings() {
    try { EV.closeSheet && EV.closeSheet(); EV.closeDrawer && EV.closeDrawer(); EV.closePair && EV.closePair(); window.postMessage({ type: 'ev-calc-close' }, '*'); var p = document.getElementById('calcPopup'); if (p && p.classList.contains('open')) { var x = document.getElementById('calcClose'); if (x) x.click(); } } catch (e) { }
  }

  /* ---------- listening ---------- */
  function shouldRun() { return !!(SR && P.on && ST.profile && !blocked && !muted && !EV.micBusy && document.visibilityState === 'visible' && (P.wake || wantCommand)); }
  function build() {
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
    rec.lang = /^en/i.test(navigator.language || '') ? navigator.language : 'en-GB';
    rec.onstart = function () { running = true; fails = 0; };
    rec.onerror = function (e) {
      var c = e && e.error;
      if (c === 'not-allowed' || c === 'service-not-allowed') { blocked = true; wantCommand = 0; paintBtn(); paintTalk(); bubble('The microphone is blocked for this site. Allow it in your browser (the 🔒 or camera icon in the address bar), then press 🎙 again.', 9000); }
      else if (c === 'audio-capture') { blocked = true; bubble('No microphone was found on this device.', 6000); }
      else if (c !== 'no-speech' && c !== 'aborted') fails++;
    };
    rec.onend = function () { running = false; if (shouldRun() && fails < 6) setTimeout(start, fails ? 1200 : 250); else if (!muted) { wantCommand = 0; paintBtn(); paintTalk(); } };
    rec.onresult = function (ev) {
      if (Date.now() < quietUntil) return; /* do not listen to our own spoken reply */
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i], txt = String(r[0].transcript || '').trim(); if (!txt) continue;
        if (r.isFinal) { txt = unEcho(txt).trim(); if (!txt) continue; } /* it was only Knovo's own voice */
        var n = ' ' + norm(txt) + ' ', w = WAKE.exec(n);
        if (!r.isFinal) { if (wantCommand) paintTalk('<span class="h">Listening…</span>' + esc(txt)); else if (w) bubble('<span class="h">Listening…</span>' + esc(txt), 6000); continue; }
        /* in a conversation every sentence is for Knovo: no wake word needed, and it stays open */
        if (wantCommand) { var cmd = w ? n.slice(w.index + w[0].length) : txt; armIdle(); if (norm(cmd)) run(w ? cmd : txt, !!w); else paintTalk('Yes? Say a command.'); continue; }
        if (!P.wake || !w) continue;
        var rest = n.slice(w.index + w[0].length).trim();
        if (rest) run(rest, true); else beginCommand(true);
      }
    };
  }
  function start() { if (!shouldRun() || running) return; if (!rec) build(); try { rec.start(); } catch (e) { } }
  function stop() { if (rec && running) { try { rec.stop(); } catch (e) { } } }
  /* A conversation: starts with "Hey Knovo" or the 🎙 button and stays open (panel with Mute) until the student
     ends it or nothing is said for two minutes. */
  var IDLE = 120000;
  function armIdle() { clearTimeout(cmdTimer); cmdTimer = setTimeout(function () { if (dict) { armIdle(); return; } if (wantCommand && !muted) { endCommand(); bubble('Knovo is resting. ' + (P.wake ? 'Say <b>“Hey Knovo”</b>' : 'Press 🎙') + ' when you need it.', 5000); } }, IDLE); }
  function beginCommand(fromWake) {
    wantCommand = 1; muted = false; paintBtn(); bub.classList.remove('show');
    paintTalk('<span class="h">' + (fromWake ? 'Yes?' : 'I am listening.') + '</span>Say what you need, for example <b>“take me to the Store”</b>. No need to say “Hey Knovo” again.');
    if (fromWake) say('Yes?');
    armIdle(); start();
  }
  function endCommand() { wantCommand = 0; muted = false; dict = false; dictKind = 'p'; clearTimeout(cmdTimer); paintBtn(); paintTalk(); if (shouldRun()) start(); else stop(); }
  function set(k, v) { P[k] = v ? 1 : 0; if (k === 'on' && v) { P.asked = 1; blocked = false; fails = 0; } keep(); paintBtn(); if (shouldRun()) start(); else stop(); var a = document.getElementById('voiceAsk'); if (a && (k === 'on')) a.remove(); }

  /* first-time card: only after sign-in, only once */
  function ask() {
    if (!SR || P.asked || !ST.profile || document.getElementById('voiceAsk')) return;
    var d = document.createElement('div'); d.id = 'voiceAsk'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Voice control');
    d.innerHTML = '<b>🎙 Want to use your voice?</b><p>Say <b style="color:var(--teal);font-size:inherit">“Hey Knovo, take me to the Store”</b> or “Hey Knovo, open Physics notes” and EduVerse goes there, no typing or clicking. Knovo can also be your typist and write your notes as you speak. Your browser asks for the microphone. You can switch it off any time in ☰ → Settings.</p><div class="row"><button class="btn gold sm" type="button" data-v="yes">Turn on voice</button><button class="btn sm" type="button" data-v="no">Not now</button></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'yes') { set('on', 1); bubble('Voice control is <b>on</b>. ' + (P.wake ? 'Say <b>“Hey Knovo”</b> and a command, or press 🎙.' : 'Press 🎙 and say a command.') + ' Try: “Hey Knovo, help”.', 9000); if (!P.wake) beginCommand(false); }
      else { P.asked = 1; keep(); d.remove(); EV.toast('No problem. You can turn voice on later in ☰ → Settings.'); }
    });
  }

  btn.addEventListener('click', function () {
    if (!SR) { EV.toast('Voice control needs Chrome, Edge or Safari.'); return; }
    if (!ST.profile) return;
    if (!P.on) { P.asked = 0; ask(); return; }
    if (blocked) { blocked = false; fails = 0; }
    if (wantCommand) { endCommand(); bub.classList.remove('show'); return; }
    beginCommand(false);
  });
  document.addEventListener('selectionchange', function () { var s = String(window.getSelection ? window.getSelection() : '').trim(); if (s.length > 1) lastSel = { t: s, at: Date.now() }; });
  document.addEventListener('visibilitychange', function () { if (shouldRun()) start(); else stop(); });

  /* follow sign-in / sign-out: every page render re-checks */
  function tick() { paintBtn(); if (wantCommand) paintTalk(); if (!ST.profile) { wantCommand = 0; muted = false; paintTalk(); stop(); var a = document.getElementById('voiceAsk'); if (a) a.remove(); return; } if (!P.asked) setTimeout(ask, 1200); if (shouldRun()) start(); }
  var render0 = EV.render;
  EV.render = function () { var r = render0.apply(this, arguments); try { tick(); } catch (e) { } return r; };

  /* Settings rows for the ☰ menu */
  function settingsHTML() {
    function row(label, k, hint) { var on = !!P[k]; return '<div class="dRow" style="flex-wrap:nowrap;gap:10px"><span style="flex:1;min-width:0">' + label + (hint ? '<br><span class="small muted">' + hint + '</span>' : '') + '</span><button class="btn sm' + (on ? ' teal' : '') + '" type="button" style="flex:none" data-voice="' + k + '" aria-pressed="' + on + '">' + (on ? '✓ On' : 'Off') + '</button></div>'; }
    if (!SR) return '<div class="dRow"><span>🎙 Voice control<br><span class="small muted">Needs Chrome, Edge or Safari.</span></span><span class="pill">Not available</span></div>';
    var h = row('🎙 Voice control (Hey Knovo)', 'on', 'Speak commands: “take me to the Store”.');
    if (!P.on) return h;
    h += row('👂 Wake word “Hey Knovo”', 'wake', 'Listens while EduVerse is open. Off: press 🎙 first.') + row('🔊 Knovo speaks its replies', 'speak', '') + row('💳 Ask before using Knovo credits', 'confirm', 'Answers from your EduVerse notes and flashcards are free. Knovo’s AI is only used after you say yes.') + voiceLeftHTML();
    var v = voices(), cur = pickVoice();
    if (P.speak && synth) h += '<div class="dRow" style="align-items:flex-start"><span>🗣 Knovo’s voice<br><span class="small muted">Voices built into your device.</span></span><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:62%">' +
      (v.length ? '<select class="inp" data-voicepick aria-label="Knovo’s voice" style="max-width:190px;padding:6px 8px;font-size:.82rem"><option value="">Best available' + (v[0] ? ' (' + esc(v[0].name.replace(/^(Microsoft|Google)\s+/, '').slice(0, 22)) + ')' : '') + '</option>' + v.map(function (x) { return '<option value="' + esc(x.name) + '"' + (P.voice === x.name ? ' selected' : '') + '>' + esc(x.name.slice(0, 34)) + '</option>'; }).join('') + '</select><button class="btn sm" type="button" data-voicetest>▶ Test</button>' : '<span class="pill">This device has no voices</span>') + '</span></div>';
    return h;
  }
  function voiceLeftHTML() {
    var v = LV().voice; if (!v) { try { vReady().then(function (x) { var d = document.querySelector('[data-voiceleft]'); if (x && LV().voice && d) d.outerHTML = voiceLeftHTML(); }); } catch (e) { } return '<div data-voiceleft hidden></div>'; }
    return '<div class="dRow" data-voiceleft><span>💬 Short voice answers<br><span class="small muted">Spoken questions get a short answer from Knovo with no credits.</span></span><span class="pill">' + (v.unlimited ? 'Not counted' : v.left + ' of ' + v.size + ' left today') + '</span></div>';
  }
  function setVoice(name) { P.voice = String(name || ''); keep(); say('Hi, I am Knovo. This is how I sound.', true); }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function () { var d = document.getElementById('drawer'); if (d && d.classList.contains('open') && EV.renderDrawer && !d.querySelector('[data-voicepick]:focus')) EV.renderDrawer(); });
  EV.voice = { refresh: function () { if (shouldRun()) start(); else stop(); paintBtn(); }, localAnswer: localAnswer, dictating: function () { return dict; }, run: run, set: set, toggle: function (k) { set(k, !P[k]); }, settingsHTML: settingsHTML, setVoice: setVoice, test: function () { say('Hi, I am Knovo. Say, Hey Knovo, take me to the Store.', true); }, voices: voices, supported: !!SR, prefs: function () { return P; }, listen: function () { beginCommand(false); } };
  setTimeout(tick, 800);
})();
