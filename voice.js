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
  var P = { asked: 0, on: 0, wake: MOBILE ? 0 : 1, speak: 1, voice: '' };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && typeof sv === 'object') { ['asked', 'on', 'wake', 'speak'].forEach(function (k) { if (sv[k] != null) P[k] = sv[k] ? 1 : 0; }); P.voice = String(sv.voice || ''); } } catch (e) { }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } }

  var rec = null, running = false, wantCommand = 0, muted = false, dict = false, clearAsk = 0, cmdTimer = 0, quietUntil = 0, fails = 0, lastSel = { t: '', at: 0 }, blocked = false;

  /* ---------- look ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#voiceBtn{width:42px;height:42px;border-radius:50%;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);display:grid;place-items:center;cursor:pointer;font-size:17px;flex:none;position:relative}' +
    '#voiceBtn.on{border-color:var(--tealline);color:var(--teal)}' +
    '#voiceBtn.live{border-color:var(--gold);color:#1b1300;background:var(--gold);animation:vPulse 1.2s ease-in-out infinite}' +
    '@keyframes vPulse{0%,100%{box-shadow:0 0 0 0 rgba(240,180,41,.55)}50%{box-shadow:0 0 0 9px rgba(240,180,41,0)}}' +
    'body.signedOut #voiceBtn,body.signedOut #voiceAsk{display:none!important}' +
    '#voiceBubble{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10060;max-width:min(560px,calc(100vw - 32px));padding:12px 16px;border-radius:16px;background:rgba(5,12,14,.96);border:1px solid var(--tealline);box-shadow:0 18px 40px rgba(0,0,0,.6);color:var(--ivory);font-size:.95rem;line-height:1.45;display:none}' +
    '#voiceBubble.show{display:block}#voiceBubble .h{color:var(--dim);font-size:.8rem;display:block;margin-bottom:2px}#voiceBubble b{color:var(--teal)}' +
    '#voiceBubble ul{margin:6px 0 0;padding-left:18px;font-size:.88rem}#voiceBubble li{margin:2px 0}' +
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
  function say(t, force) {
    if (dict && !force) return; /* the typist writes in silence */
    if ((!P.speak && !force) || !synth || !t) return;
    try { synth.cancel(); var u = new SpeechSynthesisUtterance(t), vc = pickVoice(); if (vc) { u.voice = vc; u.lang = vc.lang; } else u.lang = 'en-GB'; u.rate = 1.03; quietUntil = Date.now() + Math.min(5000, 500 + t.length * 70); u.onend = u.onerror = function () { quietUntil = Date.now() + 300; }; synth.speak(u); setTimeout(function () { try { if (!synth.speaking && !synth.pending) quietUntil = Math.min(quietUntil, Date.now()); } catch (e) { } }, 450); } catch (e) { }
  }
  function done(heard, what, speak) { var h = '<span class="h">Heard: “' + esc(heard) + '”</span>' + what; if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h); say(speak || ''); }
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
  function go(hash) { try { if (EV.wsIsOpen && EV.wsIsOpen()) { dict = false; EV.closeWorkspace(); } EV.closePair && EV.closePair(); } catch (e) { } if (location.hash === hash) EV.render(); else location.hash = hash; window.scrollTo(0, 0); }
  function selection() { var s = String(window.getSelection ? window.getSelection() : '').trim(); if (s) return s; return Date.now() - lastSel.at < 90000 ? lastSel.t : ''; }
  var HELP = '<b>Things you can say</b><ul><li>“Take me to the Store” · “Open my dashboard” · “Go to the labs”</li><li>“Open Accounting A Level past papers” · “Physics notes” · “Chemistry flashcards”</li><li>“Start Physics mock paper 1” · “Open the pendulum experiment”</li><li>“Open the calculator” · “Go back” · “Scroll down” · “Open settings”</li><li>Select some text, then “What does this mean?” · In the Workspace: “Use the box”, mark a part, “What does this mean?”</li><li>“Where am I?” · “Don’t speak” / “Speak again”</li><li><b>Typist:</b> “Open the workspace for Chemistry”, “Start writing”, then “title …”, “heading …”, “bullet …”, “use black”, “use star bullets”, “highlight this in yellow”, “sticky note …”, “make notes on …”, “undo”, “stop writing”</li><li>“Ask Knovo …” or any question: “Why is the sky blue?”</li><li>“Sign me out” · “Stop listening”</li></ul>';


  /* ---------- Knovo as the typist (Workspace) ----------
     "Start writing" turns dictation on: every sentence is typed neatly on the Working sheet and Knovo stays silent.
     Lines that are instructions ("title …", "heading …", "use black", "highlight this in yellow", "sticky note …",
     "use star bullets", "undo", "stop writing") are obeyed, not typed. To give any other command while dictating,
     start it with "Hey Knovo". */
  var COL = 'black|blue|red|green|purple|orange|pink', HLW = 'yellow|green|pink|blue|orange|purple';
  function spoken(x) { return String(x || '').replace(/\s+(comma)\b/gi, ',').replace(/\s+(full stop|period)\b/gi, '.').replace(/\s+question mark\b/gi, '?').replace(/\s+exclamation mark\b/gi, '!').replace(/\s+(colon)\b/gi, ':').replace(/\s+semi ?colon\b/gi, ';').trim(); }
  function typist(t, heard, viaWake) {
    var T = EV.wsTypist; if (!T || !T.ready()) return null;
    var m, H = heard.replace(/^[\s,]*(please\s+)?/i, '');
    function rest(re) { return spoken(H.replace(re, '')); }
    function ok(msg) { done(heard, msg, ''); return true; }
    if (/^(start|begin|resume) (writing|typing|dictation|taking notes|notes|the notes)|^(take|write) (notes|dictation|down what i say)$|typist mode|be my typist|^dictation( on)?$|^write what i say/.test(t)) { dict = true; T.show(); try { synth && synth.cancel(); } catch (e) { } paintTalk(); return ok('<b>Typist on.</b> I will write what you say and stay silent. Say “title …”, “heading …”, “bullet …”, “use black”, “highlight this”, “sticky note …”, “undo” or “stop writing”.'); }
    if (/^(stop|end|finish|pause) (writing|typing|dictation|taking notes|notes|the notes)|^(that is all|thats all|done writing|dictation off)$/.test(t)) { dict = false; paintTalk(); return ok('<b>Typist off.</b> Your notes are saved on this device.'); }
    if (clearAsk && Date.now() - clearAsk < 15000 && /^(yes|yes clear|confirm|clear it|do it)\b/.test(t)) { clearAsk = 0; T.clear(); return ok('<b>Typed notes cleared.</b>'); }
    if (/^(clear|erase|delete|remove) (all )?(the |my )?(typed )?(notes|everything|page|sheet)$/.test(t)) { clearAsk = Date.now(); return ok('Clear all the typed notes? Say <b>“yes, clear”</b> to confirm.'); }
    if (/^(undo|delete that|remove that|scratch that|delete (the )?last (line|point|one)|remove (the )?last (line|point|one))$/.test(t)) { var u = T.undo(); return ok(u ? '<b>Removed</b> the last line' : 'Nothing to remove.'); }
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
    if (dict && !viaWake) { T.add('p', spoken(H)); return ok('<b>Written</b>'); }
    return null;
  }

  /* Run one command. Returns true when something was done. viaWake: the sentence began with "Hey Knovo". */
  function run(raw, viaWake) {
    var heard = String(raw || '').trim(), t = norm(heard);
    if (!t) return false;
    if (!ST.profile) { done(heard, 'Sign in first, then voice control works.', 'Please sign in first.'); return false; }
    var m;
    if (/^(help|commands)$|what can (i|you) (say|do|ask)|what do you do/.test(t)) { bubble(HELP, 14000); say('Here are some things you can say.'); return true; }
    if (/(stop|turn off|switch off|disable) (listening|voice|the voice|voice control)|^stop listening/.test(t)) { set('on', 0); done(heard, 'Voice control is <b>off</b>. Turn it on again in ☰ → Settings.', 'Voice control is off.'); return true; }
    if (/^(dont|do not|stop) (speak|talk)(ing)?( to me| back)?$|^(be|stay|keep) (quiet|silent)$|^(silent|quiet) mode$|^no (voice|talking|speaking)$/.test(norm(heard.replace(/[’']/g, '')))) { set('speak', 0); done(heard, '<b>Okay, I will not speak.</b> I still listen and show what I do here.', ''); return true; }
    if (/^(you can |please )?(speak|talk)( again| to me| now)?$|^(voice|speaking) (back )?on$/.test(t)) { set('speak', 1); done(heard, '<b>Speaking is on.</b>', 'I am speaking again.'); return true; }
    if (/\bworkspace\b|\bwork space\b/.test(t)) {
      if (/\b(close|exit|leave|quit)\b/.test(t)) { dict = false; EV.closeWorkspace && EV.closeWorkspace(); done(heard, '<b>Workspace closed</b>', ''); return true; }
      var so = findSubject(t) || (EV.route && EV.route.o) || null, wt = so ? so.s.name + ' ' + String(so.s.code).split(' ')[0] + ' · my notes' : 'My notes';
      if (EV.openWorkspace && !(EV.wsIsOpen && EV.wsIsOpen() && !findSubject(t))) EV.openWorkspace('notes:' + (so ? so.ref : 'general'), wt);
      done(heard, '<b>Opening the workspace</b>' + (so ? ' for ' + esc(so.s.name) : '') + '. Say <b>“start writing”</b> and I will type your notes.', 'Workspace open. Say start writing when you are ready.'); return true;
    }
    var ty = typist(t, heard, viaWake); if (ty !== null) return ty;
    if (/\b(sign|log) ?(me )?out\b|\blogout\b|\bsignout\b/.test(t)) { done(heard, '<b>Signing you out…</b>', 'Signing you out.'); setTimeout(function () { EV.closeDrawer && EV.closeDrawer(); EV.closeWorkspace && EV.wsIsOpen && EV.wsIsOpen() && EV.closeWorkspace(); EV.signOut(); }, 500); return true; }
    if (/^(mute|be quiet|stop talking|go to sleep|sleep|that is all|thats all|thank you|thanks|bye|goodbye|end)( knovo| novo)?$/.test(t) && wantCommand) { done(heard, '<b>Okay.</b>', ''); setTimeout(endCommand, 600); return true; }
    if (/^(go )?back$|go back|previous page/.test(t)) { history.back(); done(heard, '<b>Going back</b>', ''); return true; }
    if (/scroll (down|up)|page (down|up)/.test(t)) { window.scrollBy({ top: (/(down)/.test(t) ? 1 : -1) * innerHeight * .8, behavior: 'smooth' }); done(heard, '<b>Scrolling</b>', ''); return true; }
    if (/(go to |scroll to )?(the )?(top|bottom)( of (the )?page)?$/.test(t) && /top|bottom/.test(t) && t.split(' ').length <= 6) { window.scrollTo({ top: /bottom/.test(t) ? document.documentElement.scrollHeight : 0, behavior: 'smooth' }); done(heard, '<b>Moved</b>', ''); return true; }
    if (/^(close|cancel|close it|close this|close that|never mind|nevermind)$/.test(t)) { closeThings(); done(heard, '<b>Closed</b>', ''); return true; }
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
      if (!(EV.wsAsk && EV.wsAsk(verb + ': “' + sel.slice(0, 1500) + '”'))) EV.askKnovo(verb + ': “' + sel.slice(0, 1500) + '”');
      done(heard, '<b>Asking Knovo</b> about what you highlighted', 'Let me explain that.'); return true;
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
      var tab = /past papers?|\bpapers?\b|topicals?/.test(t) ? 'papers' : /flash ?cards?|\bcards\b/.test(t) ? 'cards' : /\bnotes?\b/.test(t) ? 'notes' : /practi[cs]e|worksheets?|questions?|library/.test(t) ? 'library' : /\btopics?\b/.test(t) ? 'topics' : /technique/.test(t) ? 'technique' : /classroom/.test(t) ? 'classroom' : /\btools?\b/.test(t) ? 'tools' : 'overview';
      go('#' + tab + '-' + o.slug);
      var lbl = { papers: 'past papers', cards: 'flashcards', notes: 'notes', library: 'practice', topics: 'topics', technique: 'exam technique', classroom: 'classroom', tools: 'tools', overview: '' }[tab];
      done(heard, '<b>Opening</b> ' + esc(name) + (lbl ? ' · ' + lbl : ''), 'Opening ' + o.s.name + (lbl ? ' ' + lbl : '') + '.'); return true;
    }
    /* places */
    var PLACES = [
      [/basket|\bcart\b/, '#store-basket', 'your basket'], [/revision (books?|packs?)|study notes|paid notes/, '#store-notes', 'Revision books'], [/knovo plans?|credits/, '#store-knovo', 'Knovo plans'],
      [/classrooms?/, '#store-classrooms', 'Classrooms'], [/\b(store|shop)\b/, '#store', 'the Store'], [/past papers?|\bpapers\b|topicals?/, '#papers', 'Past papers'],
      [/dashboard|my progress/, '#dashboard', 'your dashboard'], [/\b(plan|planner|schedule|timetable)\b/, '#plan', 'your study plan'], [/technique/, '#technique', 'Exam technique'],
      [/mistakes?/, '#mistakes', 'your Mistakes notebook'], [/leader ?board|\branks?\b|rankings?/, '#ranks', 'the leaderboard'], [/\bsquads?\b/, '#squad', 'your squad'],
      [/\babout\b/, '#about', 'About EduVerse'], [/subjects?|qualifications?/, '#qualifications', 'the subjects'], [/\bhome\b|start page|main page/, '#home', 'the home page'],
      [/knovo( chat| workspace| page)?$|\bchat\b|\bai\b/, '#knovo', 'Knovo']
    ];
    var nav = /\b(take me|go|open|show|bring|navigate|get me|switch|move|jump)\b/.test(t) || t.split(' ').length <= 4;
    if (nav) for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(t)) { go(PLACES[i][1]); done(heard, '<b>Opening</b> ' + PLACES[i][2], 'Opening ' + PLACES[i][2] + '.'); return true; }
    /* a question for Knovo */
    if ((m = /^(?:ask knovo|ask novo|ask)\s+(.{3,})$/.exec(t)) || /^(what|why|how|who|when|where|which|explain|define|describe|tell me|solve|calculate|give me|can you|could you|is|are|does|do)\b.{6,}/.test(t)) {
      var q = m ? heard.replace(/^\s*ask\s+\S+\s*/i, '') : heard, s2 = selection();
      var full = q.charAt(0).toUpperCase() + q.slice(1) + (s2 && /\b(this|that|it)\b/.test(t) ? ' (about: “' + s2.slice(0, 1200) + '”)' : '');
      if (!(EV.wsAsk && EV.wsAsk(full))) EV.askKnovo(full);
      done(heard, '<b>Asking Knovo</b> (uses 1 credit, like a typed message)', 'Let me think.'); return true;
    }
    done(heard, wantCommand ? 'No command in that. Say <b>“help”</b> to see what works.' : 'I did not find a command for that. Say <b>“Hey Knovo, help”</b> to see what works.', ''); return false;
  }
  function closeThings() {
    try { EV.closeSheet && EV.closeSheet(); EV.closeDrawer && EV.closeDrawer(); EV.closePair && EV.closePair(); window.postMessage({ type: 'ev-calc-close' }, '*'); var p = document.getElementById('calcPopup'); if (p && p.classList.contains('open')) { var x = document.getElementById('calcClose'); if (x) x.click(); } } catch (e) { }
  }

  /* ---------- listening ---------- */
  function shouldRun() { return !!(SR && P.on && ST.profile && !blocked && !muted && document.visibilityState === 'visible' && (P.wake || wantCommand)); }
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
  function endCommand() { wantCommand = 0; muted = false; dict = false; clearTimeout(cmdTimer); paintBtn(); paintTalk(); if (shouldRun()) start(); else stop(); }
  function set(k, v) { P[k] = v ? 1 : 0; if (k === 'on' && v) { P.asked = 1; blocked = false; fails = 0; } keep(); paintBtn(); if (shouldRun()) start(); else stop(); var a = document.getElementById('voiceAsk'); if (a && (k === 'on')) a.remove(); }

  /* first-time card: only after sign-in, only once */
  function ask() {
    if (!SR || P.asked || !ST.profile || document.getElementById('voiceAsk')) return;
    var d = document.createElement('div'); d.id = 'voiceAsk'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Voice control');
    d.innerHTML = '<b>🎙 Want to use your voice?</b><p>Say <b style="color:var(--teal);font-size:inherit">“Hey Knovo, take me to the Store”</b> or “Hey Knovo, open Physics notes” and EduVerse goes there, no typing or clicking. Your browser asks for the microphone. You can switch it off any time in ☰ → Settings.</p><div class="row"><button class="btn gold sm" type="button" data-v="yes">Turn on voice</button><button class="btn sm" type="button" data-v="no">Not now</button></div>';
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
    h += row('👂 Wake word “Hey Knovo”', 'wake', 'Listens while EduVerse is open. Off: press 🎙 first.') + row('🔊 Knovo speaks its replies', 'speak', '');
    var v = voices(), cur = pickVoice();
    if (P.speak && synth) h += '<div class="dRow" style="align-items:flex-start"><span>🗣 Knovo’s voice<br><span class="small muted">Voices built into your device.</span></span><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:62%">' +
      (v.length ? '<select class="inp" data-voicepick aria-label="Knovo’s voice" style="max-width:190px;padding:6px 8px;font-size:.82rem"><option value="">Best available' + (v[0] ? ' (' + esc(v[0].name.replace(/^(Microsoft|Google)\s+/, '').slice(0, 22)) + ')' : '') + '</option>' + v.map(function (x) { return '<option value="' + esc(x.name) + '"' + (P.voice === x.name ? ' selected' : '') + '>' + esc(x.name.slice(0, 34)) + '</option>'; }).join('') + '</select><button class="btn sm" type="button" data-voicetest>▶ Test</button>' : '<span class="pill">This device has no voices</span>') + '</span></div>';
    return h;
  }
  function setVoice(name) { P.voice = String(name || ''); keep(); say('Hi, I am Knovo. This is how I sound.', true); }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function () { var d = document.getElementById('drawer'); if (d && d.classList.contains('open') && EV.renderDrawer && !d.querySelector('[data-voicepick]:focus')) EV.renderDrawer(); });
  EV.voice = { dictating: function () { return dict; }, run: run, set: set, toggle: function (k) { set(k, !P[k]); }, settingsHTML: settingsHTML, setVoice: setVoice, test: function () { say('Hi, I am Knovo. Say, Hey Knovo, take me to the Store.', true); }, voices: voices, supported: !!SR, prefs: function () { return P; }, listen: function () { beginCommand(false); } };
  setTimeout(tick, 800);
})();
