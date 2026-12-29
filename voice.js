/* EduVerse — "Hey Knovo" voice control (first version).
   Speak instead of clicking: "Hey Knovo, take me to the Store", "Hey Knovo, open Accounting A Level past papers",
   "Hey Knovo, start Physics mock paper 1", "Hey Knovo, sign me out", "Hey Knovo, what does this mean" (with text selected).

   How it works
   - The browser's own speech recognition (Chrome, Edge, Safari) turns speech into text. Nothing is recorded or sent by EduVerse.
   - Commands are matched on this device by the rules in run() below; only a spoken question goes to Knovo (as a normal message).
   - It is off until the student turns it on (first-time card, or ☰ menu → Profile & settings), and it only runs while signed in.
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
  var P = { asked: 0, on: 0, wake: MOBILE ? 0 : 1, speak: 1, confirm: 1, voice: '', coach: 0, wakes: [], accent: '' };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && typeof sv === 'object') { ['asked', 'on', 'wake', 'speak', 'confirm', 'coach'].forEach(function (k) { if (sv[k] != null) P[k] = sv[k] ? 1 : 0; }); if (typeof sv.accent === 'string' && /^(|en-[A-Z]{2})$/.test(sv.accent)) P.accent = sv.accent; if (Array.isArray(sv.wakes)) P.wakes = sv.wakes.filter(function (x) { return typeof x === 'string' && x.length >= 5 && x.length <= 40; }).slice(0, 8); P.voice = String(sv.voice || ''); } } catch (e) { }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } }

  var wokeAt = 0, coach = { on: false, ok: 0 }, coachDue = false;
  /* the conversation: is Knovo speaking or thinking, which utterance woke it, the last spoken question and answer */
  var speakingNow = false, saySeq = 0, sayT = 0, thinking = false, wokeIdx = -1, wokeDone = 0, quickT = 0, restartT = 0, startedAt = 0, lastQA = null, noRec = {}, noVoiceTold = {}, spokenNext = false, IDLE = 120000, deaf = -1;
  var capture = null; /* the Talk quiz takes every finished sentence while it is open */
  var rec = null, running = false, wantCommand = 0, muted = false, dict = false, clearAsk = 0, pending = null, QA = null, cmdTimer = 0, quietUntil = 0, fails = 0, lastSel = { t: '', at: 0 }, blocked = false;

  /* ---------- look ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#voiceBtn{width:42px;height:42px;border-radius:50%;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);display:grid;place-items:center;cursor:pointer;font-size:17px;flex:none;position:relative}' +
    '#voiceCoach{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10061;width:min(440px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow:auto;padding:18px;border-radius:18px;background:linear-gradient(170deg,#0b1a1c,#05090a);border:1px solid var(--tealline,rgba(47,224,205,.5));box-shadow:0 30px 80px rgba(0,0,0,.8),0 0 0 100vmax rgba(0,0,0,.55);color:var(--ivory,#eceee8)}' +
    '#voiceCoach>b{font-size:1.15rem}#voiceCoach p{margin:8px 0;font-size:.9rem;line-height:1.5;color:var(--dim,#8b939c)}#voiceCoach p.small{font-size:.76rem}#voiceCoach .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
    '.vcHeard{margin-top:10px;min-height:64px;border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:12px;background:var(--deck2,#12171d);padding:10px 12px;font-size:.95rem;line-height:1.45}.vcHeard .h{display:block;font-size:.72rem;color:var(--dim,#8b939c);text-transform:uppercase;letter-spacing:.08em}.vcHeard b{color:var(--teal,#2fe0cd)}.vcHeard.ok{border-color:var(--ok,#3ecf8e)}.vcHeard.warn{border-color:var(--warn,#f0a429)}' +
    '.vcDots{display:flex;gap:8px;margin-top:10px}.vcDots i{font-style:normal;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--rim2,rgba(255,255,255,.14));color:var(--dim,#8b939c);font-weight:800;font-size:.85rem}.vcDots i.on{background:var(--teal,#2fe0cd);border-color:var(--teal,#2fe0cd);color:#04201d}' +
    'body.signedOut #voiceCoach{display:none!important}@media print{#voiceCoach{display:none!important}}' +
    '.voiceMic{width:38px;height:38px;border-radius:50%;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);display:inline-grid;place-items:center;cursor:pointer;font-size:16px;flex:none;padding:0;line-height:1}' +
    '.voiceMic.on{border-color:var(--tealline,rgba(47,224,205,.5));color:var(--teal,#2fe0cd)}.voiceMic.live{border-color:var(--gold,#f0b429);color:#1b1300;background:var(--gold,#f0b429);animation:vPulse 1.2s ease-in-out infinite}' +
    '.voiceMic.float{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));right:calc(64px + env(safe-area-inset-right,0px));z-index:10057;box-shadow:0 8px 24px rgba(0,0,0,.55)}.voiceMic[hidden]{display:none}body.signedOut .voiceMic{display:none!important}' +
    '@media print{.voiceMic{display:none!important}}' +
    '#voiceBtn.on{border-color:var(--tealline);color:var(--teal)}' +
    '#voiceBtn.live{border-color:var(--gold);color:#1b1300;background:var(--gold);animation:vPulse 1.2s ease-in-out infinite}' +
    '@keyframes vPulse{0%,100%{box-shadow:0 0 0 0 rgba(240,180,41,.55)}50%{box-shadow:0 0 0 9px rgba(240,180,41,0)}}' +
    'body.signedOut #voiceBtn,body.signedOut #voiceAsk{display:none!important}' +
    '#voiceBubble{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10060;width:max-content;max-width:min(560px,calc(100vw - 32px));padding:12px 16px;border-radius:16px;background:rgba(5,12,14,.96);border:1px solid var(--tealline);box-shadow:0 18px 40px rgba(0,0,0,.6);color:var(--ivory);font-size:.95rem;line-height:1.45;display:none}' +
    '#voiceBubble.show{display:block}#voiceBubble .h{color:var(--dim);font-size:.8rem;display:block;margin-bottom:2px}#voiceBubble b{color:var(--teal)}' +
    '#voiceBubble ul{margin:6px 0 0;padding-left:18px;font-size:.88rem}#voiceBubble li{margin:2px 0}' +
    '.vAns{display:block;max-height:38vh;overflow:auto}.vAns sup,.vAns sub{font-size:.72em;line-height:0}' +
    '.vAct{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}.vAct button{border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);border-radius:999px;padding:6px 12px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}.vAct button[data-vq="yes"]{background:var(--teal);color:#04201d;border-color:var(--teal)}' +
    /* the first-time card is small, and narrow enough to leave the buttons in the other corner free */
    '#voiceAsk{position:fixed;left:calc(12px + env(safe-area-inset-left,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:10059;width:max-content;max-width:min(270px,calc(100vw - 104px));padding:9px 11px 10px;border-radius:14px;background:linear-gradient(170deg,#081517,#040607);border:1px solid var(--tealline);box-shadow:0 10px 28px rgba(0,0,0,.55);color:var(--ivory)}' +
    '#voiceAsk b{display:block;font-size:.88rem}#voiceAsk p{margin:0 0 7px;font-size:.78rem;color:var(--dim);line-height:1.35}#voiceAsk .row{display:flex;gap:6px;flex-wrap:wrap}#voiceAsk .btn{min-height:36px;padding:6px 12px;font-size:.8rem}' +
    '@media(max-width:720px){#voiceAsk{bottom:calc(76px + env(safe-area-inset-bottom,0px))}#voiceBubble{bottom:calc(140px + env(safe-area-inset-bottom,0px))}#voiceBtn{width:38px;height:38px}}' +
    '#voiceTalk{position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:10058;width:min(330px,calc(100vw - 36px));padding:12px 14px;border-radius:18px;background:linear-gradient(170deg,#081517,#040607);border:1px solid var(--tealline);box-shadow:0 20px 50px rgba(0,0,0,.65);color:var(--ivory);display:none}' +
    '#voiceTalk.show{display:block}#voiceTalk .top{display:flex;align-items:center;gap:8px}#voiceTalk .top b{flex:1;font-size:.95rem}' +
    '#voiceTalk .dot{width:11px;height:11px;border-radius:50%;background:var(--teal);animation:vPulse2 1.3s ease-in-out infinite;flex:none}#voiceTalk.muted .dot{background:var(--bad);animation:none}' +
    '@keyframes vPulse2{0%,100%{box-shadow:0 0 0 0 rgba(47,224,205,.6)}50%{box-shadow:0 0 0 8px rgba(47,224,205,0)}}' +
    '#voiceTalk button{border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);border-radius:999px;padding:6px 11px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}#voiceTalk.muted [data-vt="mute"]{background:var(--teal);color:#04201d;border-color:var(--teal)}' +
    '#voiceTalk .where{margin-top:8px;font-size:.78rem;color:var(--dim)}#voiceTalk .last{margin-top:6px;font-size:.88rem;line-height:1.45;min-height:2.6em}#voiceTalk .last .h{display:block;color:var(--dim);font-size:.78rem}#voiceTalk .last b{color:var(--teal)}' +
    '#voiceTalk .vtState{display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 6px 6px 10px;border-radius:12px;border:1px solid var(--rim2);font-size:.82rem;font-weight:700;color:var(--teal)}#voiceTalk .vtState #vtStateT{flex:1;min-width:0;line-height:1.35}' +
    '#voiceTalk .vtState[data-s=speaking]{color:var(--gold);border-color:var(--goldline,rgba(240,180,41,.4))}#voiceTalk .vtState[data-s=thinking]{color:#c9b8ff;border-color:rgba(170,150,255,.4)}#voiceTalk .vtState[data-s=muted]{color:var(--bad)}' +
    '#voiceTalk [data-vt="stop"]{min-height:36px;flex:none}#voiceTalk [data-vt="mute"],#voiceTalk [data-vt="end"]{min-height:36px;min-width:36px}' +
    '.vtBars{display:inline-flex;align-items:center;gap:3px;height:18px;flex:none}.vtBars i{width:3px;height:6px;border-radius:2px;background:currentColor;animation:vtB 1.1s ease-in-out infinite}.vtBars i:nth-child(2){animation-delay:.15s}.vtBars i:nth-child(3){animation-delay:.3s}.vtBars i:nth-child(4){animation-delay:.45s}' +
    '.vtState[data-s=speaking] .vtBars i{animation-duration:.55s}.vtState[data-s=thinking] .vtBars i{animation-duration:1.8s;height:4px}.vtState[data-s=muted] .vtBars i{animation:none}@keyframes vtB{50%{height:17px}}' +
    '@media(prefers-reduced-motion:reduce){.vtBars i{animation:none;height:10px}}' +
    '#voiceTalk [data-klang-chip]{margin-top:8px}#voiceTalk .vtNote{margin-top:8px;font-size:.8rem;line-height:1.45;color:var(--warn,#f0a429)}#voiceTalk .last{max-height:30vh;overflow:auto}' +
    'body.signedOut #voiceTalk,body.tqOpen #voiceTalk{display:none!important}' +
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
  talk.innerHTML = '<div class="top"><span class="dot"></span><b id="vtTitle">Knovo is listening</b><button type="button" data-vt="mute">🔇 Mute</button><button type="button" data-vt="end" aria-label="End the conversation" title="End">✕</button></div>' +
    '<div class="vtState" id="vtState" data-s="listening"><span class="vtBars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="vtStateT">Listening. Just talk.</span><button type="button" data-vt="stop">⏹ Stop</button></div>' +
    '<div data-klang-chip></div><div class="vtNote" id="vtNote" hidden></div><div class="where" id="vtWhere"></div><div class="last" id="vtLast" dir="auto"></div>';
  document.body.appendChild(talk);
  var STATE_T = { listening: 'Listening. Just talk.', thinking: 'Thinking…', speaking: 'Speaking. Say “stop” to interrupt.', muted: 'Microphone off.' };
  /* listening / thinking / speaking, at a glance */
  function paintState() {
    if (!talk.parentNode) return;
    var st = muted ? 'muted' : speakingNow ? 'speaking' : thinking ? 'thinking' : 'listening';
    var box = document.getElementById('vtState'); if (!box) return;
    if (box.getAttribute('data-s') !== st) { box.setAttribute('data-s', st); document.getElementById('vtStateT').textContent = STATE_T[st]; }
    var title = muted ? 'Knovo is muted' : dict ? '✍ Knovo is typing your notes' : st === 'speaking' ? 'Knovo is speaking' : st === 'thinking' ? 'Knovo is thinking' : 'Knovo is listening';
    var tt = document.getElementById('vtTitle'); if (tt.textContent !== title) tt.textContent = title;
    document.body.setAttribute('data-kvoice', wantCommand ? st : '');
  }
  function paintNote(t) { var n = document.getElementById('vtNote'); if (n) { n.textContent = t || ''; n.hidden = !t; } }
  function paintTalk(msg) {
    talk.classList.toggle('show', !!wantCommand); talk.classList.toggle('muted', muted);
    if (!wantCommand) { paintNote(''); document.body.setAttribute('data-kvoice', ''); }
    talk.querySelector('[data-vt="mute"]').textContent = muted ? '🎙 Unmute' : '🔇 Mute';
    document.getElementById('vtWhere').textContent = '📍 You are on ' + where();
    if (msg != null) document.getElementById('vtLast').innerHTML = msg;
    paintState();
  }
  talk.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vt]'); if (!b) return;
    if (b.dataset.vt === 'end') { hush(); askSeq++; endCommand(); bubble('Knovo has stopped listening. Press <b>🎙</b> at the top of the screen' + (P.wake ? ', or say <b>“Hey Knovo”</b>,' : '') + ' to talk again.', 7000); return; }
    if (b.dataset.vt === 'stop') { /* stops what Knovo is doing; when it is only listening, ends the conversation */
      if (speakingNow) { hush(); paintTalk('<b>Okay,</b> I stopped. I am listening.'); return; }
      if (thinking) { askSeq++; thinking = false; paintTalk('<b>Okay,</b> I stopped. Ask me something else.'); return; }
      endCommand(); bubble('Knovo has stopped listening. Press <b>🎙</b> to talk again.', 5000); return;
    }
    muted = !muted; if (muted) { stop(); hush(); } else { blocked = false; fails = 0; armIdle(); start(); }
    paintBtn(); paintTalk(muted ? 'The microphone is off. Press Unmute to talk again.' : 'I am listening again.');
  });
  function paintBtn() {
    var tip = !SR ? 'Voice control needs Chrome, Edge or Safari' : !P.on ? 'Turn on voice control' : wantCommand ? 'Listening… press to stop' : (P.wake ? 'Say “Hey Knovo”, or press to talk to Knovo' : 'Press and talk to Knovo');
    [btn].concat(Array.prototype.slice.call(document.querySelectorAll('.voiceMic'))).forEach(function (b) {
      b.classList.toggle('on', !!P.on && !(wantCommand && !muted)); b.classList.toggle('live', !!wantCommand && !muted); b.title = tip; b.setAttribute('aria-pressed', !!wantCommand);
    });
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
  /* ---------- the language Knovo is using (knovo-lang.js) ---------- */
  function klang() { try { return EV.klang ? EV.klang() : 'en'; } catch (e) { return 'en'; } }
  function voiceFor(info) {
    var v = []; try { v = synth ? synth.getVoices() : []; } catch (e) { }
    var tg = info.tag.toLowerCase().replace('_', '-');
    function score(x) { var l = String(x.lang || '').toLowerCase().replace('_', '-'); return (l === tg ? 0 : 1) * 10 + (/natural|neural/i.test(x.name) ? 0 : /google/i.test(x.name) ? 1 : 2); }
    for (var i = 0; i < info.voices.length; i++) {
      var p = info.voices[i].toLowerCase().replace('_', '-');
      var hit = v.filter(function (x) { var l = String(x.lang || '').toLowerCase().replace('_', '-'); return l === p || l.indexOf(p + '-') === 0; });
      if (hit.length) return hit.sort(function (a, b) { return score(a) - score(b); })[0];
    }
    return null;
  }
  /* no voice on this device for the language: say so plainly, and the words stay on the screen */
  function noVoice(info) {
    var msg = info.code === 'rur' ? 'No device voice reads Roman Urdu, so I show my answers in writing.' : 'This device has no ' + info.name + ' voice, so I show my answers in writing.';
    var more = info.code === 'rur' ? '' : ' You can add one in your device’s language or speech settings.';
    if (wantCommand) paintNote(msg + more); else if (!noVoiceTold[info.code]) bubble(esc(msg + more), 8000);
    if (!noVoiceTold[info.code]) { noVoiceTold[info.code] = 1; say(msg, false, true); }
  }
  function chunks(t) {
    if (t.length <= 220) return [t];
    var out = [], cur = '';
    (t.match(/[^.!?।。！？؟]+[.!?।。！？؟]*\s*/g) || [t]).forEach(function (x) {
      while (x.length > 220) { var cut = x.lastIndexOf(' ', 220); if (cut < 80) cut = 220; if (cur) { out.push(cur); cur = ''; } out.push(x.slice(0, cut)); x = x.slice(cut); }
      if ((cur + x).length > 220 && cur) { out.push(cur); cur = ''; }
      cur += x;
    });
    if (cur.trim()) out.push(cur);
    return out;
  }
  function spokeDone(seq) {
    if (seq !== saySeq || !speakingNow) return;
    speakingNow = false; clearInterval(sayT); quietUntil = Date.now() + 300; spoke.at = Date.now();
    if (wantCommand) armIdle();
    paintState();
  }
  function hush() { saySeq++; speakingNow = false; clearInterval(sayT); quietUntil = 0; spoke.at = Date.now(); try { synth && synth.cancel(); } catch (e) { } paintState(); }
  /* what: the words; force: even when speaking is off; ask: a question the typist must hear; lang: the words' language */
  function say(t, force, ask, lang) {
    if (dict && !force && !ask) return; /* the typist writes in silence, except when it asks you something */
    if ((!P.speak && !force) || !synth || !t) return;
    var info = lang && lang !== 'en' && EV.klangInfo ? EV.klangInfo(lang) : null, vc;
    if (info) { vc = voiceFor(info); if (!vc) { noVoice(info); return false; } } else vc = pickVoice();
    try {
      synth.cancel();
      var seq = ++saySeq, parts = chunks(String(t)), t0 = Date.now(), began = false;
      quietUntil = Date.now() + Math.min(5000, 500 + t.length * 70);
      var set = {}, said = norm(t); said.split(' ').forEach(function (w) { if (w) set[w] = 1; }); spoke = { set: set, joined: said.replace(/ /g, ''), words: said.split(' ').length, at: Date.now() + Math.max(4000, t.length * 90) }; /* until it has finished speaking */
      speakingNow = true; clearInterval(sayT);
      parts.forEach(function (part, i) {
        var u = new SpeechSynthesisUtterance(part);
        u.lang = info ? info.tag : 'en-GB';
        if (vc) { try { u.voice = vc; u.lang = vc.lang; } catch (e) { } }
        u.rate = info ? 1 : 1.03;
        u.onstart = function () { began = true; };
        if (i === parts.length - 1) u.onend = u.onerror = function () { spokeDone(seq); };
        synth.speak(u);
      });
      /* some browsers never report the end: watch the speaker itself */
      sayT = setInterval(function () {
        var age = Date.now() - t0, busy = false; try { busy = synth.speaking || synth.pending; } catch (e) { }
        if ((!busy && age > (began ? 400 : 700)) || age > 8000 + t.length * 120) { quietUntil = Math.min(quietUntil, Date.now()); spokeDone(seq); }
      }, 250);
      paintState();
      return true;
    } catch (e) { speakingNow = false; }
  }
  /* the question in a reply, said aloud: "Did you mean to delete the last line?" */
  function qSpeech(what) {
    var t = String(what || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[“”]/g, '').replace(/\s+/g, ' ').trim();
    var qs = (t.match(/[^.?!]*\?/g) || []).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 8 && x.length <= 170; });
    return qs.slice(-2).join(' ');
  }
  function done(heard, what, speak, ask, lang) { var h = '<span class="h">Heard: “' + esc(heard) + '”</span>' + what; if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h, pending ? 30000 : (what.length > 220 ? 12000 : 4200));
    var sp = speak || '', isAsk = false; if (ask) { sp = ask; isAsk = true; } else if (!sp) { var q = qSpeech(what); if (q) { sp = q; isAsk = true; } } say(sp, false, isAsk, lang); }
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
    if (r.name === 'study') return 'the Study area' + (r.sec ? ' · ' + ({ recordings: 'Recordings', notes: 'Workspace', experiments: 'Experiments' })[r.sec] : '');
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
  var GREET = '(?:hey|hi|hay|heya|hiya|hey there|hello|hallo|ok|okay|yo|a|eh|ay|aye|he|they|hate|hey hey|oi|hei)';
  var NAMES = '(?:k\\s?n[ou]+\\s?v[oa]h?|know\\s?v[oa]|no\\s?v[oa]h?|new\\s?vo|canov[oa]|can ova|can novo|ka\\s?nov[oa]|kanov[oa]|kenov[oa]|ke novo|conov[oa]|co novo|kunov[oa]|ku novo|kay novo|k novo|connor vo|nuovo|nouveau|nobo|nobu|novo|novos|nova|novas|navo|nevo|nivo|novio|novel|noble|nobel|naval|novak|no vote|now vo|know both|no go|knoll vo|nor vo|knows vo|nov|canopy|kinovo|kin ovo|the novo|a novo)';
  var WAKE = new RegExp('(?:^|\\s)' + GREET + '[\\s,]+' + NAMES + '\\b[\\s,]*');
  /* the name on its own at the start, only in the forms that are not ordinary English words */
  var WAKE_BARE = /^\s*(?:k\s?novo|knovo|kanovo|ka novo|canovo|kenovo|ke novo|conovo|co novo|kunovo|ku novo|kinovo)\b[\s,]*/;
  /* where the wake word is in what was heard: the built-in list, or the ways this student's own voice was heard
     when they did the "Say Hey Knovo" test (kept on this device) */
  function wakeIn(n) {
    var w = WAKE.exec(n); if (w) return { i: w.index, l: w[0].length };
    w = WAKE_BARE.exec(n); if (w) return { i: 0, l: w[0].length };
    for (var k = 0; k < (P.wakes || []).length; k++) { var at = n.indexOf(' ' + P.wakes[k] + ' '); if (at >= 0) return { i: at, l: P.wakes[k].length + 2 }; }
    return nearWake(n);
  }
  /* The same name said another way: after "hey", "hi", "okay" … any word that SOUNDS almost like "novo" counts
     ("hey nuvo", "hi nevo", "okay knowvo", "hey no bow"). The sound must keep its v / b / w, and ordinary words
     that happen to be close are left out. */
  var EAR = /^(hey|hi|hay|heya|hiya|hello|hallo|ok|okay|yo|eh|ay|aye|oi|hei)$/;
  var NOTNAME = /^(now|new|nav|nov|knob|nib|nab|nobody|no|nooo|nono|dove|move|love|wave|nerve|novice|november|anyway|never|navigate|devon|live|give|five|have|of|nova|navy)$/;
  function sound(w) { return w.replace(/^kn/, 'n').replace(/know/, 'no').replace(/[cq]/g, 'k').replace(/ph|f|w|b/g, 'v').replace(/oh|oa|au|aw|oo|ou|u/g, 'o').replace(/h$/, ''); }
  function near1(a, b) { /* at most one letter different, added or missing */
    if (a === b) return true;
    var x = a.length, y = b.length; if (Math.abs(x - y) > 1) return false;
    var i = 0; while (i < x && i < y && a.charAt(i) === b.charAt(i)) i++;
    return x === y ? a.slice(i + 1) === b.slice(i + 1) : x > y ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  function likeName(w) {
    if (!w || NOTNAME.test(w)) return false;
    var k = sound(w); if (k.indexOf('v') < 0 || k.length < 3 || k.length > 8) return false;
    return near1(k, 'novo') || near1(k, 'kanovo');
  }
  function nearWake(n) {
    var glued = /(^| )(?:hey|hi|a)(?:k)?n(?:o|u)v(?:o|a) /.exec(n); if (glued) return { i: glued.index, l: glued[0].length };
    var re = /[^ ]+/g, words = [], m; while ((m = re.exec(n))) words.push({ w: m[0], i: m.index });
    for (var i = 0; i + 1 < words.length; i++) {
      if (!EAR.test(words[i].w)) continue;
      var one = words[i + 1], two = words[i + 2];
      var hit = likeName(one.w) ? one : two && one.w.length <= 3 && two.w.length <= 3 && !/^(of|we|be|if)$/.test(two.w) && likeName(one.w + two.w) ? two : null;
      if (hit) { var end = hit.i + hit.w.length, at = Math.max(0, words[i].i - 1); return { i: at, l: end + 1 - at }; }
    }
    return null;
  }
  /* every guess the recogniser offers is checked, not only its first */
  function heardWake(alts) {
    for (var a = 0; a < alts.length; a++) { var n = ' ' + norm(alts[a]) + ' ', w = wakeIn(n); if (w) return { n: n, w: w, txt: alts[a], rest: n.slice(w.i + w.l).trim() }; }
    return null;
  }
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
  var NSTOP = /^(the|a|an|of|on|in|and|to|for|about|from|my|me|its|is|are|at|this|that|notes?|chapters?|sections?|lessons?|modules?|topics?|units?|open|show|go|take|please|level|o|igcse|edexcel|cambridge|as|a2|writing|typing|making|taking|own|new|some|revision|study|short|detailed|full|all|whole|subject|recording|lecture|first|next|last|previous|same|other|another|more)$/;
  function nTok(x) { return norm(String(x || '').replace(/<[^>]+>/g, ' ')).split(' ').map(function (w) { return w.length > 4 ? w.replace(/(es|s)$/, '') : w; }).filter(function (w) { return w && !NSTOP.test(w); }); }
  function noteJump(t, heard) {
    var words = t.split(' '), kind = '', num = null, dec = null, rel = '', name = '', i, m;
    if (/\b(mock|past papers?|revision book|flash ?cards?|workspace|lab|experiment)\b/.test(t)) return false;
    var KW = 'chapters?|ch|lessons?|modules?|units?|topics?|parts?|sections?|sub ?sections?|sub ?topics?';
    function kindOf(w) { return /^(section|sub ?section|sub ?topic)/.test(w) ? 'section' : 'chapter'; }
    if ((m = new RegExp('\\b(' + KW + ')\\s+(?:number\\s+|no\\s+)?(\\d{1,2})\\s*(?:\\.|point|dot)\\s*(\\d{1,2})\\b', 'i').exec(heard))) { kind = kindOf(m[1].toLowerCase()); dec = m[2] + '.' + m[3]; }
    else if ((m = new RegExp('\\b(next|following|coming|upcoming|previous|prior|preceding|earlier|last) (' + KW + ')\\b').exec(t)) && !/\blast\b/.test(m[1])) { kind = kindOf(m[2]); rel = /next|following|coming|upcoming/.test(m[1]) ? 'next' : 'previous'; }
    else if ((m = new RegExp('^(?:go |move |skip |jump )?(?:on |forward |ahead )?to the (next|previous) one$|^(next|previous) one$').exec(t)) && EV.route && EV.route.name === 'subject' && EV.route.tab === 'notes') { kind = 'chapter'; rel = m[1] || m[2]; }
    else {
      for (i = 0; i < words.length && num == null; i++) if (new RegExp('^(' + KW.replace(/ \?/g, '') + ')$').test(words[i]) && !(/^(units?|topics?|parts?)$/.test(words[i]) && !/^\d|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|number|no)$/.test(words[i + 1] || ''))) {
        var a = numAt(words, i + 1 + (/^(number|no)$/.test(words[i + 1] || '') ? 1 : 0)), b2 = i > 0 ? numAt(words, i - 1) : null;
        if (a) { kind = kindOf(words[i]); num = a[0]; } else if (b2 && !/^(to|too|for|won|ate|tree)$/.test(words[i - 1]) && /^(chapters?|sections?|lessons?|modules?)$/.test(words[i])) { kind = kindOf(words[i]); num = b2[0]; }
      }
      if (num == null) {
        if ((m = /\b(chapter|section|lesson|module|topic|unit|part|sub ?topic|notes?)\s+(?:on|about|called|named|of|for|titled|regarding|covering|that covers|to do with|related to|dealing with|which covers)\s+(.+)$/.exec(t))) { kind = /notes?/.test(m[1]) ? m[1] : kindOf(m[1]); name = m[2]; }
        else if ((m = /^(?:please\s+)?(?:open|go to|go in|go into|go through|take me to|bring me to|show me|show|read|bring up|pull up|jump to|skip to|move to|switch to|load|start|begin|study|revise|review|learn|do|continue|continue with|carry on with|see|view|find|get|give me)\s+(?:the\s+|my\s+)?(.+?)\s+(chapter|section|lesson|module|topic|notes?)(?:\s+(?:of|in|from|for)\s+.+)?$/.exec(t))) { kind = /notes?/.test(m[2]) ? m[2] : kindOf(m[2]); name = m[1]; }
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
  function go(hash) { try { if (pending && pending.typist) pending = null; if (EV.wsIsOpen && EV.wsIsOpen()) { noteRes('ws'); dict = false; EV.closeWorkspace(); } EV.closePair && EV.closePair(); } catch (e) { } if (location.hash === hash) EV.render(); else location.hash = hash; window.scrollTo(0, 0); }
  function selection() { var s = String(window.getSelection ? window.getSelection() : '').trim(); if (s) return s; return Date.now() - lastSel.at < 90000 ? lastSel.t : ''; }
  var TYHELP = '<b>Typist: things you can say</b><ul><li><b>Write:</b> just speak. “Title …”, “heading …”, “bullet …”, “sticky note …”, “new line”, “new page”, “write the date”.</li><li><b>Marks:</b> “comma”, “full stop”, “question mark”, “open bracket … close bracket”, “quote … unquote”, “capital A”, “NATO in capitals”, “x squared”.</li><li><b>Style:</b> “make it bold”, “make it a heading”, “make it red”, “underline it”, “centre it”, “highlight it”, “all caps”, “bold on / off”, “bullets on / off”, “numbered list”.</li><li><b>Any line:</b> “make line 2 bold”, “delete the first line”, “make the line about osmosis red”, “move it up”.</li><li><b>Lists:</b> “bullet points”, then each point; or “three bullet points” and then “in the first one write …”, “second is …”; or all at once: “number one theory, number two advantages”.</li><li><b>Long answers:</b> “long answer” keeps your sentences in one paragraph; “new paragraph”; “line by line” to go back. “Question 1 …”, “answer”, “part a …”.</li><li><b>Fix:</b> “delete that”, “put it back”, “change it to …”, “delete the last word”, “change divide to multiply”, “join that”, “capitalise the word london”.</li><li><b>Take your time:</b> “wait” or “let me think” and I keep waiting; a short pause then “and …” or “because …” carries on the same sentence.</li><li><b>Erase:</b> “erase the bullet points”, “erase the last two lines”, “erase everything except the title”, “erase everything”.</li><li><b>Check:</b> “read it back”, “read my notes”, “how many words”, “page 2”.</li><li><b>Pages and the middle:</b> “previous page”, “go to page 2” (new lines then go at the end of that page), “after theory add advantage”, “write after the heading”, “go to the end”.</li><li><b>Finish:</b> “save as PDF”, “copy my notes”, “rename it to …”, “stop writing”.</li><li><b>Start and come back:</b> “open a new workspace” (I ask for the title first); if the typist closes by mistake, say “Hey Knovo” or “carry on writing” and I pick up where you stopped.</li></ul>';
  var HELP = '<b>Things you can say</b><ul><li><b>Keep talking:</b> say “Hey Knovo” once, then carry on without it. “Goodbye” ends the chat.</li><li><b>Languages:</b> “Speak in Spanish” · “Reply in French” · “Speak English” to go back</li><li>“Take me to the Store” · “Open my dashboard” · “Go to the labs”</li><li>“Quiz me out loud” · “Start a talk quiz”: Knovo asks, you answer by voice</li><li>“Open Accounting A Level past papers” · “Physics notes” · “Chemistry flashcards”</li><li>“Start Physics mock paper 1” · “Open the pendulum experiment”</li><li>“Open the calculator” · “Go back” · “Scroll down” · “Open settings”</li><li>Select some text, then “What does this mean?” · In the Workspace: “Use the box”, mark a part, “What does this mean?”</li><li>Ask a question: “What is diffusion?” · “Why is the sky blue?” (a short spoken answer, no credits)</li><li>“Open chapter 3 of Physics” · “Section 2” · “Next chapter” · “The chapter on kinematics”</li><li><b>Workspace:</b> on a page with a PDF, “Open this in the workspace” (side by side) · “Page 12” · “Next page” · “Contents” · “Find osmosis” · “Paper only” · “Just notes” · “Go back”</li><li>“Take me to the Study area” for your own notes, notes from a recording and your experiments</li><li>“Where am I?” · “Don’t speak” / “Speak again”</li><li><b>Typist:</b> “Open the workspace for Chemistry”, “Start writing”, then “title …”, “heading …”, “bullet …”, “use black”, “use star bullets”, “highlight this in yellow”, “sticky note …”, “make notes on …”, “undo”, “stop writing”</li><li>Any question: “Define acceleration” is answered from your EduVerse notes, flashcards and formula sheets for free; for Knovo’s AI say “yes” when asked, or start with “Ask Knovo …”</li><li>“Sign me out” · “Stop listening”</li></ul>';


  /* ---------- Knovo as the typist (Workspace) ----------
     "Start writing" turns dictation on: every sentence is typed neatly on the Working sheet and Knovo stays silent.
     Lines that are instructions ("title …", "heading …", "use black", "highlight this in yellow", "sticky note …",
     "use star bullets", "undo", "stop writing") are obeyed, not typed. To give any other command while dictating,
     start it with "Hey Knovo". */
  var COL = 'black|blue|red|green|purple|orange|pink', HLW = 'yellow|green|pink|blue|orange|purple';
  /* ---- what is dictated, turned into what should be written ----
     People say the marks and the capitals out loud: "capital A", "NATO in capitals", "London with a capital L",
     "full stop", "open bracket … close bracket", "new line", "spelled c a t", "x squared", "25 percent".
     Words that are also ordinary English or subject words ("capital employed", "the period of a pendulum",
     "the colon absorbs water") are left alone unless the way they are said makes the instruction clear. */
  var LETTER_CUE = /^(write|type|put|letter|letters|option|options|answer|answers|choose|chose|choice|select|circle|tick|grade|grades|vitamin|point|points|label|labelled|labeled|called|named|then|spelled|spelt|section|part|type|group|blood|hepatitis|plan|team|side|angle|line|vertex|triangle|box|cell|column|row|figure|diagram|curve|set|variable|vector|matrix|constant)$/;
  var NOT_A_WORD = /^(is|are|was|and|or|the|a|an|for|in|on|of|to|letters?|only|please|here|now|off|font|text|writing|mode)$/i;
  var SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }, SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', omega: 'ω', rho: 'ρ', phi: 'φ', epsilon: 'ε', tau: 'τ' };
  function capWord(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  function spoken(x) {
    var s = String(x || '').replace(/\s+/g, ' ').trim(); if (!s) return '';
    s = s.replace(/(^|[\s,])(?:u+m+|u+h+|e+r+m+|e+rr+|h+m+|mm+)(?=[\s,.!?]|$)[,]?/gi, '$1').replace(/\s+/g, ' ').trim(); /* "um", "uh", "erm" */
    /* spelled out: "spelled c a t" */
    s = s.replace(/\b(?:(?:spell(?:ed|ing)?|spelt)(?: it| that| this)?(?: out)?(?: as)?|the letters)\s+((?:[A-Za-z][\s.,-]+){1,19}[A-Za-z])(?![A-Za-z])/gi, function (m, L) { return L.replace(/[^A-Za-z]/g, '').toLowerCase(); });
    /* capitals: a run of words, one word, the first letter of a word */
    s = s.replace(/\b(?:all caps|caps lock|capitals|capital letters|block capitals|block letters|upper ?case) on\b[,.]?\s*(.*?)\s*[,.]?\s*\b(?:all caps|caps lock|capitals|capital letters|block capitals|block letters|upper ?case|caps) off\b/gi, function (m, a) { return a.toUpperCase(); });
    s = s.replace(/\b(?:in )?(?:all caps|all capitals|block capitals|block letters|upper ?case)\s+(?:the word\s+)?([A-Za-z0-9][A-Za-z0-9'’-]*)/gi, function (m, w) { return NOT_A_WORD.test(w) ? m : w.toUpperCase(); });
    s = s.replace(/\b([A-Za-z0-9][A-Za-z0-9'’-]*)\s+in (?:all caps|all capitals|block capitals|block letters|capitals|capital letters|upper ?case)\b/gi, function (m, w) { return NOT_A_WORD.test(w) ? m : w.toUpperCase(); });
    s = s.replace(/\bcapitali[sz]e the (?:word|name)\s+([A-Za-z][A-Za-z'’-]*)/gi, function (m, w) { return capWord(w); });
    s = s.replace(/\b([A-Za-z][A-Za-z'’-]+)\s+with (?:a |an )?capital\s+([A-Za-z])\b(?![A-Za-z'’-])/gi, function (m, w, l) { return w.charAt(0).toLowerCase() === l.toLowerCase() ? capWord(w) : m; });
    /* one letter: "capital A", "lowercase x" */
    s = s.replace(/\bupper case(?=\s+(?:letter\s+)?[A-Za-z]\b)/gi, 'uppercase').replace(/\blower case(?=\s+(?:letter\s+)?[A-Za-z]\b)/gi, 'lowercase');
    var tk = s.split(' '), out = [], i;
    for (i = 0; i < tk.length; i++) {
      var w = tk[i], lw = w.toLowerCase(), isCap = /^(capital|uppercase|big)$/.test(lw), isLow = /^(lowercase|small)$/.test(lw), k = i + 1, saidLetter = false;
      if ((isCap || isLow) && /^letter$/i.test(tk[k] || '')) { k++; saidLetter = true; }
      var mm = /^([A-Za-z])([.,;:!?)]*)$/.exec(tk[k] || '');
      if ((isCap || isLow) && mm && !(/^(big|small)$/.test(lw) && !saidLetter)) {
        var L = mm[1].toLowerCase(), prev = (out[out.length - 1] || '').toLowerCase().replace(/[^a-z]/g, ''), nxt = (tk[k + 1] || '').toLowerCase().replace(/[^a-z]/g, '');
        /* "a" and "i" are also words: "the working capital a business needs" keeps its words */
        var sure = saidLetter || (L !== 'a' && L !== 'i') || !prev || !nxt || LETTER_CUE.test(prev) || nxt.length <= 2 || /^(capital|uppercase|lowercase|for|and|then|comma|full|stands|means|equals|plus|minus|times|over|squared|cubed)$/.test(nxt);
        if (sure) { out.push((isCap ? L.toUpperCase() : L) + mm[2]); i = k; continue; }
      }
      out.push(w);
    }
    s = out.join(' ');
    /* marks */
    s = s.replace(/\bquote\b[,]?\s+(.+?)\s*[,]?\s*\b(?:unquote|end quote|close quote|end of quote)\b/gi, '“$1”')
      .replace(/\s*\b(?:open|opening|start|begin) (?:quotes?|quotation marks?|inverted commas|speech marks?)\b\s*/gi, ' “').replace(/\s*\b(?:close|closing|end|close the) (?:quotes?|quotation marks?|inverted commas|speech marks?)\b/gi, '”')
      .replace(/\s*\b(?:open|opening|left|start) (?:brackets?|parenthes[ie]s|paren)\b\s*/gi, ' (').replace(/\s*\b(?:close|closed|closing|right|end) (?:brackets?|parenthes[ie]s|paren)\b/gi, ')')
      .replace(/\s*\b(?:full[ -]?stop)\b\.?/gi, '.').replace(/\s*\bquestion mark\b\??/gi, '?').replace(/\s*\bexclamation (?:mark|point)\b!?/gi, '!')
      .replace(/\s*\bsemi[ -]?colon\b;?/gi, ';').replace(/\s*\b(?:dot dot dot|ellipsis)\b/gi, '…')
      .replace(/(\S+)\s+comma\b,?/gi, function (m, p1) { return /^(a|an|the|use|oxford|serial|decimal|one|each|every|no)$/i.test(p1) ? m : p1 + ','; })
      .replace(/(\S+)\s+colon\b:?(\s+\S+)?/gi, function (m, p1, p2) { return /^(the|a|an|large|small|ascending|descending|sigmoid|transverse|human|your|his|her|their|its|of)$/i.test(p1) || /^\s+(absorbs?|is|was|cancer|contains?|and|has|reabsorbs?|removes?|wall|lining)$/i.test(p2 || '') ? m : p1 + ':' + (p2 || ''); })
      .replace(/(\S+)\s+period\b\.?\s*$/i, function (m, p1) { return /^(time|the|a|one|its|this|that|orbital|incubation|refractory|same|each|per|growth|latent|long|short|first|second|third|last|next|whole|trial|free|study|exam|lunch|class|historical|colonial|mughal|british)$/i.test(p1) ? m : p1 + '.'; })
      .replace(/\s+apostrophe\s+s\b/gi, '’s').replace(/\s*\bapostrophe\b\s*/gi, '’').replace(/\s*\bhyphen\b\s*/gi, '-')
      .replace(/(\S+)\s+dash\s+(\S+)/gi, function (m, p1, p2) { return /^(a|the|to|will|can|must|quick|mad|made|sudden|final)$/i.test(p1) || /^(of|for|to|towards?|across|through|away|off|out)$/i.test(p2) ? m : p1 + ' – ' + p2; })
      .replace(/\s*\b(?:forward slash|slash sign|oblique)\b\s*/gi, '/').replace(/([A-Za-z0-9])\s+slash\s+([A-Za-z0-9])/gi, '$1/$2')
      .replace(/\s*\b(?:ampersand|and sign|and symbol)\b\s*/gi, ' & ').replace(/\s*\b(?:percent(?:age)? (?:sign|symbol))\b/gi, '%').replace(/(\d)\s+(?:percent|per cent)\b/gi, '$1%')
      .replace(/\s*\bat (?:sign|symbol)\b\s*/gi, '@').replace(/\s*\b(?:plus (?:sign|symbol))\b\s*/gi, ' + ').replace(/\s*\b(?:minus (?:sign|symbol))\b\s*/gi, ' − ').replace(/\s*\b(?:equals? (?:sign|symbol)|is equal to)\b\s*/gi, ' = ')
      .replace(/\s*\b(?:times|multiplication|multiply) (?:sign|symbol)\b\s*/gi, ' × ').replace(/\s*\b(?:division|divide|divided by) (?:sign|symbol)\b\s*/gi, ' ÷ ')
      .replace(/(\d)\s+degrees? (?:celsius|centigrade)\b/gi, '$1 °C').replace(/(\d)\s+degrees? fahrenheit\b/gi, '$1 °F').replace(/(\d)\s+degrees?\b(?! of| in)/gi, '$1°').replace(/\s*\bdegrees? (?:sign|symbol)\b/gi, '°')
      .replace(/\s*\b(?:double arrow|reversible arrow|equilibrium (?:arrow|sign|symbol))\b\s*/gi, ' ⇌ ').replace(/\s*\b(?:left arrow)\b\s*/gi, ' ← ').replace(/\s*\b(?:right arrow|arrow sign|arrow symbol)\b\s*/gi, ' → ')
      .replace(/\b(?:the )?(?:greek (?:letter )?)(alpha|beta|gamma|delta|theta|lambda|mu|pi|sigma|omega|rho|phi|epsilon|tau)\b/gi, function (m, g) { return GREEK[g.toLowerCase()]; })
      .replace(/\b(alpha|beta|gamma|delta|theta|lambda|mu|pi|sigma|omega|rho|phi|epsilon|tau) (?:symbol|sign)\b/gi, function (m, g) { return GREEK[g.toLowerCase()]; }).replace(/\b(?:ohms?|omega) (?:symbol|sign)\b/gi, 'Ω')
      .replace(/\b([A-Za-z]|\d+(?:\.\d+)?|seconds?|metres?|meters?|cm|mm|km)\s+squared\b(?!\s+(?:paper|off|up|away))/gi, '$1²').replace(/\b([A-Za-z]|\d+(?:\.\d+)?|metres?|meters?|cm|mm|km|dm)\s+cubed\b/gi, '$1³')
      .replace(/([A-Za-z0-9)])\s+to the power(?: of)?\s+(minus\s+|negative\s+)?(\d)\b/gi, function (m, b, neg, d) { return b + (neg ? '⁻' : '') + SUP[d]; }).replace(/([A-Za-z)])\s+subscript\s+(\d)\b/gi, function (m, b, d) { return b + SUB[d]; })
      .replace(/\s*\b(?:new line|next line|new paragraph|next paragraph|new para|line break)\b[,.]?\s*/gi, '\n');
    /* tidy the spaces round the marks, and start each sentence with a capital */
    s = s.replace(/[ \t]+([,.;:!?)”’%])/g, '$1').replace(/([(“])[ \t]+/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/([.!?]\s+)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
    return s.split('\n').map(function (z) { return z.trim(); }).join('\n').trim();
  }
  /* a dictated sentence can hold more than one line ("… full stop new line …") */
  function capCue(x) { return String(x).replace(/\bcapital ([a-z]) (\1[a-z'’-]+)/gi, function (m0, l, w) { return w.charAt(0).toUpperCase() + w.slice(1); }); }
  function addSpoken(T, kind, text) { var any = false; String(text || '').split('\n').forEach(function (line) { if (line.trim()) any = T.add(kind, capsMode ? line.toUpperCase() : line) || any; }); return any; }
  function TY_HAS_TITLE(T) { return !!(T.hasTitle && T.hasTitle()); }
  /* "Make it dark, bold and black", "make that a heading", "underline it", "centre the title": an instruction about
     a line that is already written, not words to type. It only counts as an instruction when every word after
     "make it" is a style word; "make it clear that profits fell" is still typed as a sentence. */
  var STY_FILL = /^(and|a|an|in|to|into|as|the|its|please|colou?r|colou?red|font|text|ink|more|very|bit|little|too|also|with|style|letters?|size|of|like|look|looks?|be|much|so|just|now|thanks|pen|writing|written|type|typed|aligned?|alignment|side|weight|shade|tone|one|really|slightly|quite|make|it|plus|then|both|format|formatted|appear|stand)$/;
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
      else if (/^(all|block|full|in) (caps|capitals)$/.test(two) || /^(capital|upper|block|big) (letters|case)$/.test(two)) { st.upper = true; got.push('capitals'); i++; }
      else if (/^(title|sentence|proper) case$/.test(two) || /^(initial|first) (caps|capitals)$/.test(two) || /^capital (first|initial)$/.test(two)) { st.tcase = true; got.push('capital first letters'); i++; }
      else if (/^(stand|stands) out$/.test(two)) { st.bold = true; got.push('bold'); i++; }
      else if (/^(line|lines) (under|underneath|below|beneath)$/.test(two)) { st.underline = true; got.push('underlined'); i++; }
      else if (/^(small|lower) (letters|case)$/.test(two)) { st.lower = true; got.push('small letters'); i++; }
      else if (/^(normal|plain|ordinary|regular) (text|line|writing|paragraph|size)$/.test(two)) { st.kind = 'p'; got.push('normal text'); i++; }
      else if (/^(the|in the) (middle|centre|center)$/.test(two)) { st.align = 'center'; got.push('centred'); i++; }
      else if (/^(bold|bolded|bolder|boldface|dark|darker|darken|thick|thicker|thicken|strong|stronger|heavy|heavier|fat|fatter|prominent|emphasi[sz]ed)$/.test(x)) { st.bold = true; if (got.indexOf('bold') < 0) got.push('bold'); }
      else if (/^(italic|italics|italicised|italicized|italicise|italicize|slanted|slant|slanting|tilted|cursive|leaning)$/.test(x)) { st.italic = true; got.push('italic'); }
      else if (/^(underline|underlined|underlining|underscore|underscored)$/.test(x)) { st.underline = true; got.push('underlined'); }
      else if (new RegExp('^(' + COL + ')$').test(x) && !(st.hlNext)) { st.colour = x; got.push(x); }
      else if (/^(yellow)$/.test(x)) { st.hl = 'yellow'; got.push('highlighted yellow'); }
      else if (/^(highlight|highlighted)$/.test(x)) { var c = new RegExp('^(' + HLW + ')$').test(w[i + 1] || '') ? w[++i] : (w[i + 1] === 'in' && new RegExp('^(' + HLW + ')$').test(w[i + 2] || '') ? (i += 2, w[i]) : 'yellow'); st.hl = c; got.push('highlighted ' + c); }
      else if (/^(heading|header|headline|subheading|subtitle|bigger|big|large|larger|enlarge|enlarged|increase|increased|grow|taller)$/.test(x)) { st.kind = 'h'; got.push(/head/.test(x) ? 'a heading' : 'bigger'); }
      else if (/^(title|huge|biggest|largest)$/.test(x)) { st.kind = 'title'; got.push(x === 'title' ? 'the title' : 'the biggest'); }
      else if (/^(normal|plain|smaller|small|tiny|paragraph|ordinary|regular|standard|default|simple|usual|reduce|reduced|shrink|shrunk|decrease|decreased|unformatted)$/.test(x)) { st.kind = 'p'; if (st.bold == null && /normal|plain|ordinary|regular/.test(x)) st.bold = false; got.push('normal text'); }
      else if (/^(bullet|bulleted|point)$/.test(x)) { st.kind = 'li'; got.push('a bullet point'); }
      else if (/^(centre|center|centred|centered|centrali[sz]ed?|central|middle|midway)$/.test(x)) { st.align = 'center'; got.push('centred'); }
      else if (/^(left)$/.test(x)) { st.align = 'left'; got.push('on the left'); }
      else if (/^(right)$/.test(x)) { st.align = 'right'; got.push('on the right'); }
      else if (/^(capitali[sz]ed?|capitali[sz]e)$/.test(x)) { st.tcase = true; got.push('capital first letters'); }
      else if (/^(capitals|uppercase|caps|shouting)$/.test(x)) { st.upper = true; got.push('capitals'); }
      else if (/^(lowercase)$/.test(x)) { st.lower = true; got.push('small letters'); }
      else if (!STY_FILL.test(x)) left.push(x);
    }
    return { st: st, got: got, left: left };
  }
  var ORDW = 'first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\\d+(?:st|nd|rd|th)|second last|second to last|last but one|next to last', NUMW = '\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve', LINEW = 'line|point|sentence|bullet|one|heading|paragraph|bit|part|entry';
  var LINEREF = '(?:line|point|bullet|bullet point|heading) (?:number |no )?(?:' + NUMW + ')|(?:the )?(?:' + ORDW + ') (?:' + LINEW + ')|the (?:' + LINEW + ') (?:about|on|with|that says|saying|which says|containing|mentioning|starting with|that starts with) [a-z0-9 ]+?|the (?:last|previous|past) (?:' + NUMW + ') (?:lines|points|sentences|bullets|ones|things|entries)|the (?:word|words|name|term|phrase) [a-z0-9]+(?: [a-z0-9]+)?';
  var TARGET = '(it|that|this|them|these|those|everything|all of it|all of them|all|the lot|the whole (?:thing|page|lot)|' + LINEREF + '|the (?:last|previous|above|latest) (?:line|word|words|sentence|point|one|bit|paragraph|thing|part|entry)|the (?:one|line|bit) (?:above|before)|the (?:heading|title|line|point|sentence|text|word|words|paragraph|bullet)|(?:this|that) (?:line|word|sentence|point|heading|title|one|bit|part|bullet)|what i (?:just )?(?:said|wrote)|what you (?:just )?(?:wrote|typed)|my last (?:line|sentence|point|words)|the last thing (?:i said|you wrote))';
  var ORDN = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
  /* the words that point at a line -> what the sheet understands */
  function lineRef(str) {
    var m; str = String(str || '');
    if (/^(everything|all|them|these|those|the lot|the whole)/.test(str)) return 'all';
    if ((m = new RegExp('^the (?:last|previous|past) (' + NUMW + ') (?:lines|points|sentences|bullets|ones|things|entries)$').exec(str))) return { last: NW[m[1]] || parseInt(m[1], 10) };
    if ((m = /^the (?:word|words|name|term|phrase) (.+)$/.exec(str))) return { words: m[1] }; /* a whole line is styled: the one with that word */
    function kd(w) { return /point|bullet/.test(w) ? 'li' : /heading/.test(w) ? 'h' : undefined; }
    function ref(nn, w) { var r = { n: nn }, k = kd(w); if (k) r.kind = k; return r; }
    if ((m = new RegExp('\\b(line|point|bullet point|bullet|heading) (?:number |no )?(' + NUMW + ')\\b').exec(str))) return ref(NW[m[2]] || parseInt(m[2], 10), m[1]);
    if ((m = /\b(?:second last|second to last|last but one|next to last) (line|point|sentence|bullet|one|heading|paragraph|bit|part|entry)\b/.exec(str))) return ref(-2, m[1]);
    if ((m = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)) (line|point|sentence|bullet|one|heading|paragraph|bit|part|entry)\b/.exec(str))) return ref(ORDN[m[1]] || parseInt(m[1], 10), m[2]);
    if ((m = /\b(?:line|point|sentence|bullet|one|heading|paragraph|bit|part|entry) (?:about|on|with|that says|saying|which says|containing|mentioning|starting with|that starts with)\s+(.+)$/.exec(str))) return { words: m[1] };
    if (/heading/.test(str) && !/^(this|that)/.test(str)) return 'heading';
    if (/title/.test(str)) return 'title';
    return 'last';
  }
  /* the pages of the notes sheet, moved by voice: "previous page", "go to page 2", "back a page" */
  function sheetPage(str, dictMode) {
    var T = EV.wsTypist, m, what; if (!T || !T.ready() || (EV.wsHasPaper && EV.wsHasPaper())) return '';
    str = String(str || '');
    if ((m = /^(?:please |ok |okay |now )*(?:go |turn |flip |move |jump |take me |bring me |show me |show |open )?(?:back |on |over )?(?:to |onto )?(?:the |a )?(first|last|previous|prior|next|following|earlier|later) page(?: of (?:my |the )?(?:notes|sheet|workspace))?$/.exec(str))) what = /prev|prior|earlier/.test(m[1]) ? 'prev' : /next|following|later/.test(m[1]) ? 'next' : /first/.test(m[1]) ? 'first' : 'last';
    else if (/^(?:please |ok |okay |now )*(?:go |turn |flip |move )?(?:back|backwards?) (?:one |a )?page$|^page (?:back|backwards?)$/.test(str)) what = 'prev';
    else if (/^(?:please |ok |okay |now )*(?:go |turn |flip |move )?(?:forward|forwards|on) (?:one |a )?page$|^page (?:forward|forwards)$/.test(str)) what = 'next';
    else if ((m = new RegExp('^(?:please |ok |okay |now )*(?:go |turn |flip |move |jump |take me |show me |show |open )?(?:to )?(?:the )?page (?:number |no )?(' + NUMW + ')(?: of (?:my |the )?(?:notes|sheet|workspace))?$').exec(str))) what = NW[m[1]] || parseInt(m[1], 10);
    else return '';
    var st = T.stats() || {}, pg;
    if (what === 'next' && st.page >= st.pages) return dictMode ? '' : 'You are on the last page of your notes.';
    if (what === 'prev' && st.page <= 1) return 'You are already on the first page.';
    pg = T.page(what);
    if (!pg || !pg.page) return 'Your notes have ' + ((pg && pg.total) || 1) + ' page' + (pg && pg.total > 1 ? 's' : '') + '.';
    return '<b>Page ' + pg.page + '</b> of ' + pg.total + (pg.mid ? '. <b>New lines will now be added at the end of this page.</b> <span class="h">Say “go to the end” to write at the bottom of your notes again.</span>' : '.');
  }
  /* "bullet point theory", "the heading costs", "line 3", "the last point": which line of the notes is meant */
  function refStructured(x) { return /^(?:(?:the|that|this|my) )*(?:last|previous|latest|final|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)|title|heading|bullet point|bullet|point|line|sentence|paragraph|this|that|it|above)\b/.test(String(x || '')); }
  function placeRef(str) {
    var s = String(str || '').replace(/^(?:(?:the|that|this|my|your) )+/, '').trim(), m; if (!s) return null;
    if (/^(?:last|previous|latest|final|above|one above|line above|it|this|that)(?: (?:line|point|bullet|bullet point|sentence|one|paragraph|thing|entry|word))?$/.test(s)) return 'last';
    if (s === 'title') return 'title';
    if (/^(?:heading|sub ?heading)$/.test(s)) return 'heading';
    if (/^(?:last|previous|past) (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:lines|points|sentences|bullets|ones|things|entries)$/.test(s)) return lineRef('the ' + s);
    if (new RegExp('^(?:' + ORDW + ') ').test(s) || new RegExp('\\b(?:line|point|bullet point|bullet|heading) (?:number |no )?(?:' + NUMW + ')$').test(s) || /^(?:second last|second to last|last but one|next to last) /.test(s)) return lineRef(s);
    if ((m = /^(?:bullet point|bullet|point|list item|item)s? (.+)$/.exec(s))) return { words: m[1], kind: 'li' };
    if ((m = /^(?:heading|sub ?heading) (.+)$/.exec(s))) return { words: m[1], kind: 'h' };
    if ((m = /^(?:line|sentence|paragraph|part|text) (?:about |on |with |that says |saying |which says |containing |mentioning |starting with |that starts with |called |named |reading )?(.+)$/.exec(s))) return { words: m[1] };
    return { words: s };
  }
  var STRAYBAD = /^(to|you|we|i|they|he|she|it|can|could|will|would|should|must|may|might|if|when|how|why|what|do|does|did|is|are|was|were|not|never|always|also|just|the|a|an|my|your|our|their|this|that|these|those|student|students|teacher|teachers|user|users|people|click|press|use|type|write|say)$/;
  function words0(x) { return String(x).split(' ').filter(Boolean).length; }
  function lineName(w, did) { return w === 'all' ? 'everything' : w === 'heading' ? 'the heading' : w === 'title' ? 'the title' : w && w.last ? 'the last ' + w.last + ' lines' : '“' + String(did).slice(0, 40) + '”'; }
  function styleCommand(t) {
    var m, tgt = 'it', rest = '';
    t = t.replace(/^(?:(?:can|could|would) you |please |now |and |then |ok |okay |actually |knovo |also )+/, '').replace(/ (?:please|for me|thanks|thank you)$/, '');
    if ((m = new RegExp('^(?:make|turn|change|set|put|colou?r|write|keep|do|show|have|get|convert|switch|format|style|render|paint|transform|let|give|display|print|type) ' + TARGET + ' (.+)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^' + TARGET + ' (?:(?:should|must|needs to|has to|shall|will|ought to|is supposed to|was supposed to|was meant to) be|should have been|was meant as|was) (.+)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^' + TARGET + ' is (?:a |the |an )?((?:sub ?|main )?(?:heading|title|header)|bullet(?: point)?)$').exec(t))) { tgt = m[1]; rest = m[2]; }
    else if ((m = new RegExp('^(bold|bolden|embolden|darken|thicken|underline|underscore|italici[sz]e|capitali[sz]e|uppercase|centre|center|centrali[sz]e|highlight|unbold|unhighlight|enlarge|shrink)(?: ' + TARGET + ')?$').exec(t))) { tgt = m[2] || 'it'; rest = m[1].replace(/italici[sz]e/, 'italic').replace(/bolden|embolden|darken|thicken/, 'bold').replace(/underscore/, 'underline').replace(/centrali[sz]e/, 'centre').replace(/enlarge/, 'bigger').replace(/shrink/, 'smaller'); }
    else if ((m = new RegExp('^(?:put|give|add|draw) (?:a )?(line|lines|underline) (?:under|underneath|below|beneath) ' + TARGET + '$').exec(t))) { tgt = m[2]; rest = 'underline'; }
    else if ((m = new RegExp('^(all caps|all capitals|caps|capitals|block capitals|block letters|uppercase|upper case|lowercase|lower case|small letters|title case)(?: ' + TARGET + ')?$').exec(t))) { tgt = m[2] || 'it'; rest = m[1]; }
    else if ((m = new RegExp('^' + TARGET + ' (?:in|as) (.+)$').exec(t)) && /^(it|that|this|them|everything|all)$/.test(m[1])) { tgt = m[1]; rest = m[2]; }
    else if ((m = /^(?:in |write (?:it|that) in |do (?:it|that) in |type (?:it|that) in )(bold|italics?|capitals|all caps|block capitals|black|blue|red|green|purple|orange|pink)$/.exec(t))) { rest = m[1]; }
    else return null;
    var p = parseStyle(rest.replace(/^(?:to |into |as |in |a |an |the |look |more )+/, ''));
    if (!p.got.length || p.left.length) return null; /* something in it was not a style word: it is a sentence, not an instruction */
    /* "capitalise the word london" changes that one word (handled further on), not the whole line */
    if (/^the (word|words|name|term|phrase) /.test(tgt) && (p.st.upper || p.st.lower || p.st.tcase) && p.got.length === 1) return null;
    delete p.st.hlNext;
    return { st: p.st, got: p.got, which: lineRef(tgt) };
  }
  /* "Number one theory, number two advantages, number three disadvantages": several points in one breath.
     The recogniser writes "number one" as "#1", "number 1" or "1."; "first …, second …" counts too. Returns
     {intro, items, numbered, listWord} or null. Numbers must run in order, so "6.02 × 10 … 2 moles" is not a list. */
  function listItems(text, inList, loose) {
    var s = ' ' + String(text || '').replace(/\s+/g, ' ').replace(/(^|[^a-z])(?:the )?point (?:number|no\.?|num) (?=\S)/gi, function (m0, a, at, all) { return /bullet\s*$/i.test(all.slice(0, at + a.length)) ? m0 : a + 'point '; }).trim() + ' ', M = '\u001e', exp = 0, count = 0;
    var startNum = 0;
    function mark(nn) { nn = parseInt(nn, 10); if (count === 0 ? (nn === 1 || inList) : nn === exp) { if (count === 0) startNum = nn; exp = nn + 1; count++; return true; } return false; }
    function swap(re, pick) { s = s.replace(re, function (m0) { var a = arguments, nn = pick(a); return nn && mark(nn) ? ' ' + M + ' ' : m0; }); }
    var W = 'one|two|three|four|five|six|seven|eight|nine|ten';
    /* in the order they are spoken, one pass each, numbers checked as they come */
    s = s.replace(new RegExp('(?:#\\s*(\\d{1,2})(?:\\s*(?=is\\b|are\\b))?|\\b(?:point|bullet|number|no)\\s+(?:number\\s+)?(\\d{1,2}|' + W + ')\\b[.:,)]?|(?:^|\\s)(\\d{1,2})[.)](?=\\s))', 'gi'), function (m0, a, b, c) { var nn = a || (b && (NW[b.toLowerCase()] || b)) || c; return mark(nn) ? ' ' + M + ' ' : m0; });
    if (count === 0 && /\b(first|firstly|1st)\b[\s\S]*\b(second|secondly|2nd)\b/i.test(s) && (/\b(first|second|third)(ly)?\s+(point|bullet|one|thing|is|of all|step|reason|advantage|disadvantage|part|line|add|write|put)\b|\b(firstly|secondly)\b|^\s*(?:in |on |for )?(?:the )?first\b/i.test(s))) {
      exp = 0; count = 0; s = s.split(M).join(' ');
      s = s.replace(/\b(?:(?:and in|and for|and on|in|on|for|at|as)\s+)?(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|1st|2nd|3rd|[4-9]th)(?:ly)?(?:\s+(?:bullet\s+point|bullet|point|one|thing|step|line|of all)(?:\s+(?:add|write|put|type|say|says|goes|has))?)?(?:\s+(?:is|are|will be|should be|would be))?\b[,:]?/gi, function (m0, o) { var nn = ORDN[o.toLowerCase()] || parseInt(o, 10); return mark(nn) ? ' ' + M + ' ' : m0; });
    }
    /* no counting marks: "bullet points, first one theory" and then, sentence by sentence, "second is creation" */
    if (count === 0) {
      var r0 = s.trim(), introHit = false, mi = /^(?:please\s+)?(?:(?:use|write|make|do|start|add|put|give me|create|with|in|as|now|the|my|some|these are|here are)\s+)*(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|several)\s+)?(?:bullet ?points?|bullets|bullet(?:ed)? list|numbered (?:list|points))\b[.,:;]?\s*/i.exec(r0);
      if (mi) { introHit = true; r0 = r0.slice(mi[0].length); }
      /* "in the first bullet point add theory", "second is creation", "third one write the drawbacks", "next point costs" */
      var mo = /^(?:and\s+|then\s+|and then\s+|now\s+|ok\s+|okay\s+)*(?:(?:in|on|for|at|as)\s+)?(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d{1,2}(?:st|nd|rd|th)|next|last|final|another|one more)(?:ly)?(?:\s+(bullet point|bullet|point|one|thing|step|item|line))?(?:\s+(is|are|was|will be|would be|being|should be|add|write|put|type|say|says|goes|has|i want|you write|you add))?[\s,:]+(\S.*)$/i.exec(r0);
      function tidyItem(x) { return String(x).replace(/^[\s,:;.–-]*(?:(?:is|are|was|will be|being|the point is|point is|would be|should be|and|then|add|write|put|type|say|says|goes|has|that|it is|its)\s+)*/i, '').replace(/[\s,;]*(?:\b(?:and|then|also|plus|and then|and in|and for|in|on|for|at)\b)?[\s,;.]*$/i, '').trim(); }
      if ((inList || introHit) && mo && (mo[2] || mo[3] || (loose === true ? !/^(another|one more)$/i.test(mo[1]) : (loose > 0 && ORDN[mo[1].toLowerCase()] === loose && mo[4].split(' ').length <= 6)))) { var on = mo[1].toLowerCase(), nn0 = ORDN[on] || (/^\d/.test(on) ? parseInt(on, 10) : /^(last|final)$/.test(on) ? -1 : 0); return { intro: '', items: [tidyItem(mo[4])].filter(Boolean), numbered: /numbered/i.test(mi ? mi[0] : ''), listWord: introHit, one: true, num: nn0 }; }
      if (introHit) return { intro: '', items: r0 ? [tidyItem(r0)].filter(Boolean) : [], numbered: /numbered/i.test(mi[0]), listWord: true };
    }
    var introWord = /\b(bullet ?points?|bullets?|points|list|steps|numbered)\b/i.test(s.split(M)[0]);
    if (count === 0 && (inList || introWord)) { /* plain numbers: "1 theory 2 advantages 3 disadvantages" */
      exp = 0; count = 0; s = s.split(M).join(' ');
      var lead0 = s.replace(/^\s*(?:please\s+)?(?:(?:use|write|make|do|start|add|put|give me|create|with|in|as|now|the|my|some|these are|here are)\s+)*(?:bullet ?points?|bullets|points|bullet(?:ed)? list|numbered (?:list|points)|list|steps)?[\s.,:;]*/i, '');
      if (/^\d{1,2}\s+[A-Za-z]/.test(lead0)) s = s.replace(/(^|\s)(\d{1,2})(?=\s+[A-Za-z])/g, function (m0, sp, d) { return mark(d) ? sp + M + ' ' : m0; });
    }
    if (!count) return null;
    if (count === 1) { var pre = s.slice(0, s.indexOf(M)).replace(/^\s*(?:please\s+)?(?:(?:use|write|make|do|start|add|put|give me|create|with|in|as|now|the|my|some|these are|here are|and|then)\s+)*(?:bullet ?points?|bullets|points?|bullet(?:ed)? list|numbered (?:list|points)|list|steps?)?[\s.,:;]*/i, '').trim(); if (pre) return null; }
    var parts = s.split(M), intro = parts.shift().trim(), items = parts.map(function (x) { return x.replace(/^[\s,:;.–-]*(?:(?:is|are|was|will be|being|the point is|point is|would be|and|then)\s+)*/i, '').replace(/[\s,;]*(?:\b(?:and|then|also|plus|and then)\b)?[\s,;.]*$/i, '').trim(); });
    var listWord = /\b(bullet ?points?|bullets?|points?|list|steps?|numbered|numbers?)\b/i.test(intro);
    if (count < 2 && !(inList || listWord)) return null;
    var numbered = /\bnumber(ed|s|ing)?\b/i.test(intro);
    intro = intro.replace(/^(?:please\s+)?(?:(?:use|write|make|do|start|add|put|give me|create|with|in|as|the|my|here are|these are)\s+)*(?:the |a |some |my )?(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few|several)\s+)?(?:bullet ?points?|bullets?|points?|numbered (?:list|points)|list|numbers?|steps?)(?:\s+(?:for|and|then|like|as follows|which are|are|is|of|here|this|where|in which))*[\s:,.]*$/i, '').trim();
    return { intro: intro, items: items.filter(Boolean), empty: items.filter(Boolean).length === 0, numbered: numbered, listWord: listWord, start: startNum };
  }
  var ERASE = '(?:erase|delete|remove|clear|wipe out|wipe off|wipe|rub out|rub off|rub|scratch out|scratch|scrap|scrub|get rid of|take out|take away|take off|cut out|cut off|cut|cancel|clean up|clean|omit|discard|strike out|strike off|strike|cross out|cross off|trash|bin|eliminate|chuck)';
  /* long answers: the sentences of one paragraph are kept together until "new paragraph" */
  var planSlot = 0, oneLi = false, longMode = false, breakNext = false, lastDict = { n: -1, at: 0 }, uttStart = 0, uttFirst = 0;
  var CONNECT = /^(and|but|because|cause|cos|coz|which|or|whereas|although|though|than|so|whose|plus|whilst|while|unless|until|therefore|hence|thus)$/;
  /* the first word of a command, as recognisers often write it */
  var REPAIR = [
    [/^(?:alarm|a lamb|a larm|re move|we move|remover|room of|remo|rimu|ree move) (this|that|the|it|my|last|those|these|all|everything)\b/, 'remove $1'],
    [/^(?:the lead|dilute|deleat|d lead|did lead|the lit|delight) (this|that|the|it|my|last|those|these|all|everything)\b/, 'delete $1'],
    [/^(?:a race|arrays|a raise|he raise|e race|he race|a rays) (this|that|the|it|my|last|those|these|all|everything)\b/, 'erase $1'],
    [/^(?:and do|on do|undue|un do|and you|undo's|undid)( that| it| this| the last line| the last one)?$/, 'undo$1'],
    [/^(?:bullied|bullit|pullet|billet|boulet|bull it) (point |points )?(?=\S)/, 'bullet $1'],
    [/^(?:hedding|headin|head in|hading) (?=\S)/, 'heading '],
    [/^(?:tittle|tightle|titel) (?=\S)/, 'title '],
    [/^(?:make|turn) (it|that|this) (?:bowled|bolt|bald|ball|bought|bowl|both)\b/, 'make $1 bold'],
    [/^(?:bowled|bolt|bald|bowl) (it|that|this)$/, 'bold $1'],
    [/\b(?:under line|underlying|under lying|underlined) (it|that|this)\b/, 'underline $1'],
    [/^(?:high light|hi light|highlights|high lite|highlighted) (it|that|this)\b/, 'highlight $1'],
    [/^(?:knew|you|nu|neo|near) line$|^newline$|^next lying$|^new lying$/, 'new line'],
    [/^(?:stick it|sticking|stick e|stiky|stickie) note\b/, 'sticky note'],
    [/^stop (?:righting|riding|right in|writing's|rating|writting)$/, 'stop writing'], [/^start (?:righting|riding|right in|rating|writting)$/, 'start writing'],
    [/^(?:put it bag|put it pack|put a back|put it black)$/, 'put it back'],
    [/^(?:move|movie|moved) (it|that|this) (?:app|a|of|up's)$/, 'move $1 up']
  ];
  function leftLine(T) { var l = T.planned ? T.planned() : 0; return l ? ' <span class="h">' + l + ' empty point' + (l === 1 ? '' : 's') + ' left · “remove the empty points” if you are done</span>' : ''; }
  function repair(t) { for (var i = 0; i < REPAIR.length; i++) if (REPAIR[i][0].test(t)) return t.replace(REPAIR[i][0], REPAIR[i][1]); return t; }
  /* does this sentence begin like an instruction? (used to choose between the recogniser's guesses) */
  var CMDLIKE = /^(?:please |now |and |then |ok |okay |hey knovo |knovo )*(delete|erase|remove|undo|redo|rub|scratch|clear|wipe|cancel|cut|make (it|that|this|the|line)|turn (it|that)|change (it|that|the)|bold|underline|highlight|italici[sz]e|capitali[sz]e|centre|center|bullet|bullets|heading|sub ?heading|title|sticky|new (line|page|paragraph)|next (line|page|point|paragraph)|start (writing|typing)|stop (writing|typing)|put it back|move (it|that|the)|read (it|my|that)|save|go back|go to|open|take me|show|page \d|scroll|close|exit|help|long answer|essay|paragraph mode|join|number(ed)?)\b/;
  function cmdLike(x) { return CMDLIKE.test(repair(canon(polish(norm(x))))); }
  /* a whole, plain instruction and nothing else: only these may replace the recogniser's first guess */
  var STRICT = /^(?:please )?(?:(?:delete|erase|remove|undo|rub out|scratch|cancel|cut|clear|underline|highlight|bold|italici[sz]e|centre|center|capitali[sz]e|read|repeat|join|copy) (?:it|that|this|them|(?:the |that |this |my )?(?:last |previous |first |second |third )?(?:line|sentence|point|word|one|heading|title|bullet|paragraph|bit|part|lines|points|sentences))(?: out| back)?|(?:make|turn) (?:it|that|this|the (?:last )?(?:line|heading|title|point)) (?:into |to |a |an |the )?(?:[a-z]+ )?[a-z]+|move (?:it|that|this) (?:up|down)|undo|redo|new line|next line|new paragraph|next paragraph|stop writing|start writing|put it back|bring it back|scratch that|read it back|bullet points?|bullets (?:on|off)|long answer|line by line)$/;
  function strictCmd(x) { return STRICT.test(repair(norm(x))); }
  var dictKind = 'p', capsMode = false; /* what a dictated sentence becomes: a paragraph, or a bullet point after "bullets on" */
  function typist(t, heard, viaWake) {
    var T = EV.wsTypist; if (!T || !T.ready()) return null;
    var m, H = heard.replace(/^[\s,]*(please\s+)?/i, '');
    /* "then make it bold", "after that delete line 2", "under that write …": the linking words are not part of it */
    var lead = /^(?:(?:and then|and also|and now|and|then|now|next up|after that|after this|under that|under it|below that|below it|underneath that|underneath|beneath that|also|ok so|okay so|so now|so|oops|whoops|oh no|oh|ah|sorry|wrong|wait|no no|no|actually|hang on|my bad|my mistake|i mean|kindly|quickly|ok|okay|alright|hey|listen)[\s,]+)+(?=(?:rub|clean|scrub|omit|discard|strike|cross|trash|bin|chuck|cut|cancel|scratch|scrap|join|highlight|colour|color|in (?:the )?[a-z0-9]+ (?:bullet|point|one)|make|turn|change|delete|erase|remove|rub|clear|wipe|undo|put|move|swap|read|write|type|add|bullet|heading|title|underline|highlight|bold|centre|center|capitali[sz]e|start|stop|use|go|leave|skip|new|next|number|sticky|rename|save|copy)\b)/;
    if (longMode && T.sentences && T.sentences() > 1) {
      if (/^(?:no |oh |sorry |oops |wait |please )*(?:undo|undo that|undo it|scratch that|not that|oops|whoops|wrong|mistake|that is wrong|thats wrong|revert|backspace|go back one|cancel that)$/.test(t.replace(/[’']/g, '')) || new RegExp('^(?:no |oh |sorry |oops |wait |please )*' + ERASE + '(?: (?:it|that|this|(?:the |that |this )?(?:last |previous )?(?:sentence|line|bit|part|one|thing)))?(?: please)?$').test(t)) { var cs = T.cutSentence(); if (cs) return ok('<b>Removed the last sentence:</b> “' + esc(String(cs).slice(0, 70)) + '”. Say <b>“put it back”</b> if that was a mistake.'); }
      if ((m = /^(?:no |sorry |actually |oh |wait |please )*(?:(?:change|replace|correct|rewrite|fix|edit) (?:it|that|this|the last (?:line|one|sentence)|that sentence) (?:to|with|as|into)|i meant|i mean|i said|correction|it should say|make it say)[\s:,]+(\S.*)$/.exec(t)) && !/ not /.test(t)) {
        var ns = rest(/^.*?\b(?:(?:to|with|as|into)|meant|mean|said|say|correction)[\s:,]+/i); if (ns && T.cutSentence()) { T.appendLast(ns, 'sentence'); return ok('<b>Last sentence changed to:</b> “' + esc(ns.slice(0, 70)) + '”'); }
      }
    }
    /* one word, or the last few words, taken off the last line */
    if (T.cutWords && (m = new RegExp('^(?:please |no |oh |sorry )*' + ERASE + ' (?:the |that |this |my )?(?:last |previous |final )(?:(' + NUMW + ') )?words?$').exec(t))) { var cw = T.cutWords(m[1] ? (NW[m[1]] || parseInt(m[1], 10) || 1) : 1); return ok(cw ? '<b>Removed “' + esc(cw.gone) + '”:</b> ' + esc(String(cw.x).slice(-70)) + ' <span class="h">“put it back” to undo</span>' : 'There is no word to remove.'); }
    if (T.dropWord && (m = new RegExp('^(?:please |no |oh |sorry )*' + ERASE + ' (?:the |that )?(?:word|words|phrase) (.+)$').exec(t))) { var dw = T.dropWord(m[1]); if (dw) return ok('<b>Removed “' + esc(m[1]) + '”:</b> ' + esc(String(dw).slice(0, 70)) + ' <span class="h">“put it back” to undo</span>'); if (!dict) return ok('I could not find “' + esc(m[1]) + '” in the last lines.'); }
    /* "I said mitosis not meiosis": one word for another */
    if (T.replaceWord && (m = /^(?:no |sorry |actually |oh |wait )*(?:i said|i meant|i mean|it should be|that should be|it is|its) (.+?),? not (.+)$/.exec(t.replace(/[’']/g, ''))) && m[1].split(' ').length <= 5 && m[2].split(' ').length <= 5 && T.hasWords(m[2]) && !T.hasWords(m[1] + ' not ' + m[2])) { var rw0 = T.replaceWord(m[2], spoken(m[1]).replace(/[.]$/, '')); if (rw0) return ok('<b>Changed</b> “' + esc(m[2]) + '” to “' + esc(m[1]) + '”: ' + esc(String(rw0).slice(0, 70))); }
    /* "erase it na", "remove that yaar", "delete this line bro": the friendly word on the end is not part of it */
    if (new RegExp('^(?:' + ERASE + '|undo|redo|make|change|move|bold|underline|highlight|put it back|bring it back|join|read)\\b').test(t)) t = t.replace(/(?: (?:na|naa|yaar|yar|bro|bhai|buddy|man|dude|mate|sir|miss|maam|teacher|pls|plz|thanks|thank you|ok|okay|right|quickly|fast|for me|will you|would you|can you|eh|lah|abeg|jare|innit|though|then|only|itself))+$/, '');
    var tr = repair(t); /* "alarm this line" was "remove this line" */
    if (tr !== t) { var Hr = H; for (var ri = 0; ri < REPAIR.length; ri++) { var rx = new RegExp(REPAIR[ri][0].source, 'i'); if (rx.test(Hr)) { Hr = Hr.replace(rx, REPAIR[ri][1]); break; } } H = norm(Hr) === tr ? Hr : tr; t = tr; }
    /* "delete the last line, last three lines": said twice while changing its mind: the later one counts */
    t = t.replace(new RegExp('^(' + ERASE + '(?: the)?) last (?:line|one|point|sentence|bullet),? (?:the )?(last (?:' + NUMW + ') (?:lines|points|sentences|bullets|ones|things))$'), '$1 $2');
    /* "last client delete the last line": a few stray words, then a clear instruction */
    var tx = new RegExp('^((?:[a-z]+ ){1,3})((?:delete|erase|remove|scratch|rub out) (?:the |that |this )?(?:last |previous |first )?(?:(?:' + NUMW + ') )?(?:lines?|points?|bullets?|bullet points?|sentences?|words?|headings?))(?: please)?$').exec(t);
    if (tx && T.count() && !tx[1].trim().split(' ').some(function (w) { return STRAYBAD.test(w); })) { t = tx[2]; H = t; }
    /* "rub that out", "cross it out", "wipe everything off": the two halves of the verb are put together */
    t = t.replace(/\b(?:rub|wipe|cross|scratch|strike|blot|cut|take|chuck|throw|bin|clean|scrub|knock|leave|miss|drop) (it|that|this|them|everything|all|all of it|all of this|it all|the last (?:line|one|point|sentence)|that (?:line|point|one)|the (?:bullet points|bullets|points|headings|title|heading)) (?:out|off|away)\b/, 'erase $1');
    if (lead.test(t)) { t = t.replace(lead, ''); H = H.replace(/^(?:(?:and then|and also|and now|and|then|now|next up|after that|after this|under that|under it|below that|below it|underneath that|underneath|beneath that|also|ok so|okay so|so now|so|oops|whoops|oh no|oh|ah|sorry|wrong|wait|no no|no|actually|hang on|my bad|my mistake|i mean|kindly|quickly|ok|okay|alright|hey|listen)[\s,.!]+)+/i, ''); }
    if (new RegExp('^' + ERASE + '$').test(t) && !/^(clean|bin|strike|cut|clear|cancel|scratch|scrap|scrub|trash|omit|chuck|eliminate|discard)$/.test(t)) t = 'delete that'; /* just "delete", "remove", "erase" */
    if (/^(?:keep|put|write) (?:it|everything|this|them) (?:all )?(?:in|as) (?:one|a|the same) paragraph$/.test(t)) t = 'long answer';
    t = t.replace(/^(?:convert|change|turn|make)(?: (it|that|this))? (?:in)?to (?:a |the )?(sub ?heading|heading|title|bullet point|bullet|point)$/, function (m0, a, k) { return 'make ' + (a || 'it') + ' a ' + k; }).replace(/^make (it|that|this) (sub ?heading|heading|bullet point|bullet|point)$/, 'make $1 a $2').replace(/^make (it|that|this) title$/, 'make $1 the title');
    t = t.replace(/^(?:convert|change|turn|make) (?:it|that|this|these|them|those) (?:in)?to (?:points|bullets|bullet points)$|^make (?:it|that|this|these|them|those) (?:as |in )?(?:points|bullets|bullet points)$/, 'make it a bullet point');
    if (/^(?:mark|flag|tag|note) (?:it|that|this|the last line|this line|that line) (?:as |as an? )?(?:important|key|imp|vital|main)$|^star (?:it|that|this|this line|that line)$|^(?:this|that|it) is (?:very |really |so )?important$|^(?:very )?important (?:line|point)$/.test(t)) t = 'highlight that';
    if (/^where (?:was i|were we|am i|did i stop|did we stop|have i reached)$/.test(t)) t = 'read it back';
    if (/^(?:same thing again|ditto|same as above|same again please|once more|one more time|repeat|repeat please|write the same|same line again)$/.test(t)) t = 'same again';
    if (/^(?:what is|whats|what was|tell me|say) (?:the |my )?(?:last|previous) (?:line|sentence|point|thing)(?: i said| i wrote| you wrote)?$|^what (?:have|did) i (?:written|write|said|say)(?: last| just now)?$/.test(t.replace(/[’']/g, ''))) t = 'read it back';
    if (/^(?:read|read out|read me|read back) (?:all|all of them|all the notes|the page|the whole page|the full page|from the (?:start|beginning|top)|it from the (?:start|beginning|top)|everything (?:from the (?:start|beginning|top)|i (?:said|wrote)|you wrote))$/.test(t)) t = 'read everything';
    if (/^(?:is|are) (?:it|this|that|they|my notes|the notes|my work|everything) (?:being )?saved$|^(?:did|do|will|have) you (?:save|saved|keep|kept) (?:it|this|that|them|my notes|the notes)$|^where (?:is|are) (?:it|this|they|my notes|the notes) saved$|^(?:will|would) (?:it|this|my notes) be (?:saved|lost|there)(?: later| tomorrow)?$|^(?:do|will) i lose (?:it|this|my notes)$/.test(t)) t = 'save';
    if (new RegExp('^' + ERASE + ' (?:it|that|this|that one|this one|the last one|that bit|that part|that thing|it out|that out|it off|that off)$').test(t)) t = 'delete that';
    function rest(re) { return spoken(H.replace(re, '')); }
    function ok(msg, askText) { done(heard, msg, '', askText); return true; }
    if (/^(start|begin|resume|continue|commence|keep) (writing|typing|dictation|dictating|taking notes|noting|notes|the notes|note taking|transcribing|scribing|listening and (writing|typing))|^(take|write|type|note|jot|copy|transcribe) (notes|dictation|this down|it down|that down|down what i say|what i say|what i am saying|everything i say|my words|as i speak|while i speak)$|typist (mode|on)|be my (typist|scribe|writer|secretary|note taker)|^dictation( on| mode)?$|^(write|type) (what i say|for me)|^(write|type|typing|writing|you write|you type|(i (will )?)?(speak|dictate|talk|say it)( and)? you (write|type))$/.test(t)) { typistOn(heard); return true; }
    if (synth && synth.speaking && /^(stop|stop reading|stop it|stop now|quiet|enough|shush|ok stop|okay stop|thats enough|that is enough)$/.test(t.replace(/[’']/g, ''))) { try { synth.cancel(); } catch (e) { } return ok('<b>Stopped reading.</b>'); }
    if (/^(stop|end|finish|pause|quit|halt|cease|no more) (writing|typing|dictation|dictating|taking notes|noting|notes|the notes|the typist|typist|transcribing)|^(that is all|thats all|that will be all|done writing|done typing|done dictating|finished writing|dictation off|typist off|enough writing|pens? down|pause|done|i am done|im done|we are done|all done|its done|it is done|ok done|okay done|finish|finished|i am finished|im finished|thats it|that is it|ok thats it|completed|complete|stop|stop it|stop now|ok stop|okay stop|stop here|enough|thats enough|that is enough|bas|khatam|the end|end it|end here|over|i have finished|ive finished|nothing more|no more|that is everything|thats everything)$/.test(t)) { noteRes('said'); dict = false; paintTalk(); return ok('<b>Typist off.</b> Your notes are saved on this device. <span class="h">Say “carry on writing” to pick up where you stopped.</span>'); }
    var back = ' Say <b>“put it back”</b> if that was a mistake.', few = words0(t) <= 24;
    /* "erase all which you have written except for the title" (it can come after other words) */
    if (few && ((m = new RegExp('\\b' + ERASE + ' (?:all|everything|every line|every thing|the lot|all of it|all of this|all of that|all this|all that|it all|this all|the rest|all the (?:text|writing|lines|notes)|the whole (?:thing|page|lot))(?: (?:that |which |what )?(?:you|i|we|u)?(?: have| ve| had)? ?(?:written|wrote|typed|said|put|told(?: you)?))?(?: so far| here| down| there| above)? (?:except|but|apart from|other than|besides|leaving|leave|keep|keeping|but not|not)(?: for| only)?(?: the| my)? (title|headings?|first line|top line)').exec(t))
      || (m = new RegExp('\\b(?:only )?keep (?:only |just )?the (title|headings?|first line)(?: only)?(?: and)? ' + ERASE + ' (?:everything else|the rest|all else|all the rest|everything|all)').exec(t))
      || (m = new RegExp('\\b' + ERASE + ' (?:everything else|the rest|all else|all the rest)(?: (?:except|but|apart from)(?: for)? the (title|headings?|first line))?$').exec(t)))) {
      var kp = /heading/.test(t.slice(m.index)) ? 'h' : /line/.test(m[1] || '') ? 'first' : 'title', ce = T.clearExcept(kp);
      return ok(ce ? '<b>Erased ' + ce + ' line' + (ce === 1 ? '' : 's') + '.</b> Kept the ' + (kp === 'h' ? 'title and headings' : kp === 'first' ? 'first line' : 'title') + '.' + back : 'There is nothing to erase apart from the ' + (kp === 'first' ? 'first line' : 'title') + '.');
    }
    /* "erase the bullet points", "delete all the headings", "remove the sticky notes" */
    if ((m = new RegExp('^(?:please |now |and |also |then |ok |okay )*' + ERASE + ' (all |all of |every |each of )?(?:the |those |these |my |that |them )?(bullet ?points?|bullets|points|numbered (?:points|list)|numbers|list|headings|sub ?headings|sticky notes|stickies|notes on the side|side notes)\\b').exec(t)) && !/\b(point|bullet|heading) (about|on|with|that says|saying|number|no)\b/.test(t)) {
      var kn = /heading/.test(m[2]) ? 'h' : /sticky|stickies|side/.test(m[2]) ? 'note' : 'li', sc2 = m[1] || /\ball\b/.test(t) || kn !== 'li' ? 'all' : 'last', rk = T.removeKind(kn, sc2), nm = kn === 'h' ? 'heading' : kn === 'note' ? 'sticky note' : 'bullet point';
      return ok(rk ? '<b>Erased ' + rk + ' ' + nm + (rk === 1 ? '' : 's') + '.</b>' + back : 'There are no ' + nm + 's to erase.');
    }
    if ((m = new RegExp('^(?:please |now |and |also |then )*' + ERASE + ' (?:the |my |those |these )?(?:last|previous|past|final) (' + NUMW + ') (?:lines|points|sentences|bullets|things|ones|entries|bits|rows)\\b').exec(t))) { var rl2 = T.removeLast(NW[m[1]] || parseInt(m[1], 10)); return ok(rl2 ? '<b>Erased the last ' + rl2 + ' line' + (rl2 === 1 ? '' : 's') + '.</b>' + back : 'There is nothing to erase.'); }
    /* "erase all which you have written", "delete everything you wrote" */
    if (few && (new RegExp('^(?:please |now |and |also |then |ok |okay )*' + ERASE + ' (?:all|everything|every line|every thing|all of it|all of this|all of that|all this|all that|it all|this all|the lot|all the (?:text|writing|lines|notes)|the (?:whole |entire )?(?:text|writing)|the whole (?:thing|page|lot))(?: (?:that |which |what )?(?:you|i|we|u)?(?: have| ve| had)? ?(?:written|wrote|typed|said|put|told(?: you)?))?(?: so far| here| down| there| above| on (?:the|this) page)?$').test(t) || new RegExp('^(?:please |now |and |also |then )*' + ERASE + ' (?:everything|all)(?: that| which)? (?:you|i|we|u) (?:have |ve |had )?(?:written|wrote|typed|said|put)').test(t))) {
      var had = T.count(); T.clear(); return ok(had ? '<b>Erased everything.</b>' + back : 'The page is already empty.');
    }
    /* the sticky note */
    if (new RegExp('^(?:please |now |and |also |then )*' + ERASE + ' (?:the |that |this |my |your )?(?:last |latest |recent |previous )?(?:sticky ?note|sticky|post ?it(?: note)?|note)(?: (?:which |that )?(?:you|i|we) (?:have |ve )?(?:just )?(?:added|wrote|written|typed|put|made|stuck))?$').test(t)) { var rn2 = T.remove({ kind: 'note', n: -1 }); return ok(rn2 ? '<b>Sticky note removed.</b>' + back : 'There is no sticky note to remove.'); }
    /* "delete the line which you just wrote", "remove what you just added" (whatever the thing was called) */
    if (new RegExp('^(?:please |now |and |also |then |ok |okay |no )*' + ERASE + ' (?:the |that |this |what |whatever )?(?:[a-z0-9]+ ){0,3}?(?:which |that |what )?(?:you|i|we|u) (?:have |ve |had )?(?:just |recently |last )?(?:added|wrote|written|typed|put|said|made|did|done|inserted|entered)(?: just now| now| last| there| here| before| in the end| at the end| down)?$').test(t)
      || new RegExp('^(?:please |now |and |also |then |ok |okay |no )*' + ERASE + ' (?:the |that |this |my )(?:last |latest |recent |previous |new |newest )?(?:line|sentence|one|bit|part|word|words|entry|text|thing|paragraph|row)(?: (?:you|i) (?:just )?(?:wrote|added|typed|said))?$').test(t)) { var ud = T.undo(); return ok(ud ? '<b>Removed:</b> “' + esc(String(ud).slice(0, 60)) + '”.' + back : 'There is nothing to remove.'); }
    if (new RegExp('^(?:please |now |and |also |then )*' + ERASE + ' (?:the |that |this |my )(?:last |latest |previous )?(?:point|bullet point|bullet)$').test(t)) { var rb = T.remove({ kind: 'li', n: -1 }); return ok(rb ? '<b>Removed:</b> “' + esc(String(rb).slice(0, 60)) + '”.' + back : 'There is no bullet point to remove.'); }
    if (clearAsk && Date.now() - clearAsk < 15000 && (isYes(t, 1) || /^(clear|wipe|erase|delete|remove) (it|them|everything|all)/.test(t))) { clearAsk = 0; T.clear(); return ok('<b>Typed notes cleared.</b>'); }
    if (/^(clear|erase|delete|remove|wipe|rub out|scrap|reset|empty|clean) (all |all of |everything on )?(the |my |this )?(typed |whole |entire )?(notes|everything|page|sheet|it all|all|lot|thing|writing|text)$|^(start over|start again|begin again|start from scratch|from scratch|fresh start|clean slate|wipe it all)$/.test(t)) { var had2 = T.count(); T.clear(); return ok(had2 ? '<b>Erased everything.</b> Say <b>“put it back”</b> if that was a mistake.' : 'The page is already empty.'); }
    if (/^(?:no |oh |sorry |please |knovo |oops |wait )*(undo|undo (that|it|this|the last (one|line))|(delete|remove|erase|rub out|scratch|cancel|take out|get rid of|strike|ignore|forget|wipe|cut|drop|lose|bin|scrap) (that|it|this|the last (line|point|one|sentence|thing|bit|part|word|entry)|(that|this) (line|point|one|sentence|bit)|what i (just )?said|the last thing i said)|take (that|it) (out|off|away|back)|not that|not that one|go back one|go back a step|one step back|step back|revert|revert (that|it)|control z|ctrl z|reverse that|backspace|oops|whoops|wrong|that is wrong|thats wrong|that was wrong|thats not right|that is not right|thats not what i said|mistake|my mistake|no no|no no no|i did not say that|i didnt say that)$/.test(t)) { var u = T.undo(); return ok(u ? '<b>Removed</b> the last line' : 'Nothing to remove.'); }
    /* an instruction about a line that is already written */
    var sc = styleCommand(t);
    if (sc) { var did = T.styleLast(sc.st, sc.which); return ok(did ? '<b>Done:</b> ' + esc(lineName(sc.which, did)) + ' is now ' + esc(sc.got.join(', ')) : typeof sc.which === 'object' ? 'I could not find that line. Say “line 2”, “the first line” or “the line about …”.' : 'There is no line to change yet. Say the words first, then “make it bold”.'); }
    /* ---- more that a typist is asked to do ---- */
    if ((m = new RegExp('^(?:' + ERASE + '|drop) (' + LINEREF + '|the (?:heading|title))$').exec(t))) { var rm = T.remove(lineRef(m[1])); return ok(rm ? '<b>Removed:</b> “' + esc(String(rm).slice(0, 60)) + '”. Say “put it back” if that was wrong.' : 'I could not find that line.'); }
    if (/^(redo|redo that|redo it|put (it|that) back|bring (it|that) back|restore (it|that)|undo the undo|undo that undo|i want (it|that) back|give (it|that) back|return (it|that)|get (it|that) back)$/.test(t)) { var rd = T.redo(); return ok(rd ? '<b>Put back:</b> “' + esc(String(rd).slice(0, 60)) + '”' : 'There is nothing to put back.'); }
    if ((m = new RegExp('^(?:move|shift|push|bring|take|send|slide) ' + TARGET + ' (up|down|higher|lower|upwards?|downwards?|above|below)(?: one| a line| one line| by one| a place| one place)?$').exec(t))) { var mv = T.move(/up|higher|above/.test(m[2]) ? -1 : 1, lineRef(m[1])); return ok(mv ? '<b>Moved</b> “' + esc(String(mv).slice(0, 50)) + '” ' + (/up|higher|above/.test(m[2]) ? 'up' : 'down') : 'It cannot move any further that way.'); }
    if (/^swap (the |those |these )?(last )?two( lines| points)?( round| around| over)?$|^swap (them|those|these)( round| around| over)?$/.test(t)) { var sw = T.move(-1); return ok(sw ? '<b>Swapped</b> the last two lines' : 'There are not two lines to swap.'); }
    if (/^(read (it|that|this) (back|out|aloud|out loud)( to me)?|read|read it|read this|read out|read it for me|read me that|read me the last line|tell me what (you|i) wrote|what have you written|what did you (get|hear)|read (back |out )?(the |my )?(last|previous) (line|sentence|point|one|bit)( back| out)?|read that|what did (you|i) (just )?(write|say|type|put)|say it back|repeat (that|it)|what was the last (line|thing))$/.test(t)) { var rl = T.read('last'); if (!rl) return ok('There is nothing written yet.'); done(heard, '<span class="h">The last line</span>' + esc(rl), ''); say(rl, true); return true; }
    if (/^(read (me )?(everything|it all|all of it|the whole (thing|page|lot)|my notes|the notes|all my notes|these notes|what i (have )?(wrote|written))( back| out| aloud| out loud| to me)*|read (out|back) (my|the|these) notes|read (it|them) all( back| out)?)$/.test(t)) { var ra = T.read('all'); if (!ra) return ok('There is nothing written yet.'); done(heard, '<b>Reading your notes.</b> Say “stop” to end it.', ''); say(ra.slice(0, 1800), true); return true; }
    if (/^how (many|much) (lines|words|pages|points)( are there| have i (written|got|done)| do i have| is that)?$|^how (much|many) have i (written|done)$|^(word|line|page) count$|^count (the |my )?(words|lines|pages)$/.test(t)) { var sx = T.stats(); return ok('<b>' + sx.lines + ' line' + (sx.lines === 1 ? '' : 's') + '</b>, ' + sx.words + ' word' + (sx.words === 1 ? '' : 's') + ', on ' + sx.pages + ' page' + (sx.pages === 1 ? '' : 's') + '. You are on page ' + sx.page + '.'); }
    /* ---- writing in the middle: page moves, "after theory add advantage", "carry on after the heading", "go to the end" ---- */
    if ((m = /^(.+?) (?:and |then |and then )(?:write|add|type|put|insert|continue|carry on|keep writing|start writing|say)(?: there| here| it there| it here| on it)?(?: (.+))?$/.exec(t)) && /\bpage\b/.test(m[1])) { var spc = sheetPage(m[1], dict); if (spc) { if (m[2]) return run((dict ? '' : 'write ') + m[2], viaWake); return ok(spc); } }
    var spm = sheetPage(t, dict); if (spm) return ok(spm);
    if (/^(?:please |ok |okay |now |and |then )*(?:(?:go|come|get|move|jump|scroll|take me|back)(?: back)? (?:to |down to )?(?:the )?(?:end|bottom|very end|very bottom)(?: of (?:the |my )?(?:notes|page|sheet|workspace|document))?|(?:write|type|add|continue|carry on|keep writing|start writing|resume)(?: writing| typing| adding)?(?: again)? (?:at|on|to|in|from) (?:the )?(?:end|bottom)(?: of (?:the |my )?(?:notes|page|sheet|workspace|document))?|(?:stop|end|finish|cancel) (?:inserting|the insert|writing in the middle|the cursor)|back to the (?:end|bottom))$/.test(t)) { T.page('last'); T.cursorEnd(); return ok('<b>Writing at the end of your notes.</b> New lines are added at the bottom again.'); }
    var POSW = '(?:just |right )?(after|below|under|underneath|beneath|following|before|above|on top of|next to|beside)', KINDW = 'bullet point|bullet|point|list item|item|sub ?heading|heading|title|line|sentence|paragraph|sticky note|note|text', ADDW = '(?:make|add|write|put|insert|create|give|type|place|include|enter|draw|keep|set|start|begin)', CONN = '(?:known as|called|named|titled|saying|that says|which says|stating|about|as|reading|with the words|with the word|with)', LEADS = '^(?:please |ok |okay |now |and |then |so )*', PRE2 = '(?: me)?(?: in)?(?: one| another| a| an| the| some)?(?: new| more| next| extra| fresh| separate)?';
    function kindOf(w) { return !w ? '' : /bullet|point|item/.test(w) ? 'li' : /heading/.test(w) ? 'h' : /title/.test(w) ? 'title' : /note/.test(w) ? 'note' : 'p'; }
    function putNear(posw, refStr, kindW, text, structured) {
      var before = /^(before|above|on top of)$/.test(posw), wh = placeRef(refStr), res = wh && text && T.insert(wh, before ? 'before' : 'after', kindOf(kindW), spoken(text));
      if (res) return ok('<b>Added ' + (before ? 'before' : 'after') + ' “' + esc(String(res.after).slice(0, 40)) + '”:</b> ' + esc(res.x));
      if (structured && text) return ok('I could not find “' + esc(refStr) + '” to put it ' + posw + ', so <b>nothing was typed</b>. Say “read my notes” to hear your lines.');
      return null;
    }
    if ((m = new RegExp(LEADS + '(?:' + ADDW + ')' + PRE2 + ' (' + KINDW + ') ' + POSW + ' (.+?) ' + CONN + ' (.+)$').exec(t))) { var rc = putNear(m[2], m[3], m[1], m[4], refStructured(m[3])); if (rc !== null) return rc; }
    if ((m = new RegExp(LEADS + POSW + ' (.+?) (?:then |you |we |i |please |can you |could you |should |can )*' + ADDW + PRE2 + ' (.+)$').exec(t))) {
      var mk2 = new RegExp('^(?:(' + KINDW + ')(?: |$))?(?:' + CONN + ' )?(.+)$').exec(m[3]);
      if (mk2) { var ra = putNear(m[1], m[2], mk2[1] || '', mk2[2], refStructured(m[2])); if (ra !== null) return ra; }
    }
    if ((m = new RegExp(LEADS + ADDW + PRE2 + ' (?:(' + KINDW + ') )?(?:' + CONN + ' )?(.+) ' + POSW + ' (.+)$').exec(t)) && refStructured(m[4])) { var rb = putNear(m[3], m[4], m[1] || '', m[2], true); if (rb !== null) return rb; }
    if ((m = new RegExp(LEADS + '(?:continue|carry on|keep writing|keep typing|start writing|start typing|resume|go|move|write|type|add|put the cursor|set the cursor|cursor|start|begin|insert|stay|come)(?: writing| typing| adding| my notes)?(?: again)? (?:right |just )?(after|below|under|underneath|beneath|following|at the end of) (.+?)(?: please)?$').exec(t))) {
      var cwh = placeRef(m[2]), cst = cwh && T.cursorAfter(cwh);
      if (cst) return ok('<b>Writing after “' + esc(String(cst === true ? m[2] : cst).slice(0, 40)) + '”.</b> New lines go there. <span class="h">Say “go to the end” to write at the bottom again.</span>');
    }
    if (/^(?:scroll|go|move|page|take me|come) (?:down|up|to the (?:top|bottom|end|start|beginning)|back up|to (?:top|bottom))(?: a bit| a little| please| of (?:the |my )?(?:page|notes))?$|^(?:top|bottom) of (?:the |my )?(?:page|notes)$/.test(t)) {
      var pgs = T.page(/\b(top|start|beginning)\b/.test(t) ? 'first' : /\b(bottom|end)\b/.test(t) ? 'last' : /\bup\b/.test(t) ? 'prev' : 'next'); return ok(pgs && pgs.page ? '<b>Page ' + pgs.page + '</b> of ' + pgs.total + ' of your notes' : 'Your notes have no more pages that way.');
    }
    if (/^(?:draw|make|insert|add|create|put|give me) (?:a |an |me a )(?:table|box|diagram|graph|picture|image|chart|drawing|line|straight line|margin|column)(?: here| below| there| for (?:this|that)| around (?:it|that))?$|^box (?:it|that|this)$/.test(t)) return ok('I cannot draw tables, boxes or diagrams by voice yet, so <b>nothing was typed</b>. I can write titles, headings, points and sticky notes, and underline or highlight lines.');
    if (/^(?:increase|decrease|reduce|change|raise|lower) (?:the |my )?(?:font|font size|text size|size|letter size)(?: please)?$|^(?:bigger|smaller|larger|tiny|huge) (?:text|font|writing|letters|size)$|^font size(?: \S+){0,2}$|^(?:bigger|smaller|larger)$|^(?:indent|indent it|indent that|indent this|tab|move (?:it|that|this) (?:right|left|to the (?:right|left)|in)|speak louder|louder|speak up|slower|speak slowly|faster)$/.test(t) && dict) return ok(/loud|slow|fast|speak/.test(t) ? 'While I am your typist I stay silent, so <b>nothing was typed</b>. The volume of my voice follows your device.' : 'I cannot change the letter size or indent by voice yet, so <b>nothing was typed</b>. “Make it a heading” makes a line bigger, and “make it bold” makes it darker.');
    if ((m = /^(?:go to |show |show me |open |turn to |jump to |back to |go back to )?(?:the )?(first|last|previous|prior) page(?: of (?:my |the )?notes)?$/.exec(t))) { var pg1 = T.page(/prev|prior/.test(m[1]) ? 'prev' : m[1]); return ok(pg1 && pg1.page ? '<b>Page ' + pg1.page + '</b> of ' + pg1.total + ' of your notes' : 'There is no page before this one.'); }
    if ((m = new RegExp('^(?:go to |show |show me |open |turn to |jump to |back to |go back to )?page (?:number |no )?(' + NUMW + ')(?: of (?:my |the )?notes)?$').exec(t))) { var pg2 = T.page(NW[m[1]] || parseInt(m[1], 10)); return ok(pg2 && pg2.page ? '<b>Page ' + pg2.page + '</b> of ' + pg2.total + ' of your notes' : 'Your notes have ' + (pg2 ? pg2.total : 1) + ' page' + (pg2 && pg2.total > 1 ? 's' : '') + '.'); }
    if (/^(?:write |add |insert |put |type |put in |add in )?(?:in )?(?:the |todays |today s )?(?:date|todays date|today s date)(?: here| today| at the top)?$/.test(t)) { T.add('p', new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })); return ok('<b>Date</b> written'); }
    if (/^copy (my notes|the notes|these notes|everything|all|it all|all of it|the text|the lot|the whole (thing|page))$/.test(t)) { var ct = T.text(); try { navigator.clipboard.writeText(ct).then(function () { }, function () { }); } catch (e) { } return ok('<b>Copied</b> your notes as text. Paste them anywhere.'); }
    if ((m = /^(?:rename|retitle) (?:it|this|these notes|my notes|the notes|the page|the file|this file|them)(?: to| as)?\s+\S|^(?:save|file|store) (?:it|this|these notes|my notes|them) as\s+\S|^(?:name|call) (?:these|my|the) notes\s+\S/.exec(t))) { var rn = T.rename(rest(/^.*?\b(?:to|as|notes|file|page|it|this|them)\b\s+(?:(?:to|as)\s+)?/i)); return ok(rn ? '<b>These notes are now called</b> “' + esc(rn) + '”' : 'Tell me the new name, for example “rename it to Chemistry week 3”.'); }
    if ((m = /^(italics?|underline|underlining) (on|off)$|^(start|use|write in|turn on|stop|no more|turn off|end) (italics?|underline|underlining)$/.exec(t))) { var isIt = /ital/.test(t), on = /\bon\b|^(start|use|write in|turn on)/.test(t) && !/\boff\b|^(stop|no more|turn off|end)/.test(t); if (isIt) T.italic(on); else T.underline(on); return ok('<b>' + (isIt ? 'Italics' : 'Underline') + ' ' + (on ? 'on' : 'off') + '</b>' + (on ? ' for the next lines' : '')); }
    if (/^(numbered list|numbered points|numbering|numbers)( on| mode)?$|^(start |use |make |write |do )(a |the )?(numbered list|numbering|numbered points|number list)$|^number (the|my|these|them)( points| lines| list)?$/.test(t)) { T.bullet('number'); dictKind = 'li'; return ok('<b>Numbered list on.</b> Each sentence is the next number. Say “numbering off” for normal text.'); }
    if (/^(numbering|numbered list|numbers|numbered points) off$|^(stop|end|no more) (numbering|numbers|the numbered list)$/.test(t)) { dictKind = 'p'; T.bullet('dot'); return ok('<b>Normal text</b> again'); }
    /* "change it to …", "I meant …": new words for the last line */
    if ((m = /^(?:no |sorry |actually |oh |please |wait )*(?:(?:change|replace|correct|rewrite|edit|fix|update|swap|switch|amend|modify|reword) (?:it|that|this|the last (?:line|one|sentence|point)) (?:to|with|as|for|into)|i meant|i mean|i said|it should say|it is supposed to say|make it say|instead (?:write|say|put|type)|correction|or rather|rather)\s+\S/.exec(t)) && !/^(?:rather|or rather) than\b/.test(t)) { var nx = T.replaceLast(rest(/^.*?\b(?:(?:to|with|as|for|into)|meant|mean|said|say|write|put|type|correction|rather)[\s:,]+/i)); return ok(nx ? '<b>Changed to:</b> “' + esc(String(nx).slice(0, 70)) + '”' : 'There is no line to change yet.'); }
    /* how the next lines are written */
    if (/^(?:start |use |turn on |switch on |write in |write with |type in )bold(?: on| text| writing| letters)?$|^bold on$/.test(t)) { T.bold(true); return ok('<b>Bold on</b> for the next lines. Say “bold off” to stop.'); }
    if (/^(?:stop |turn off |switch off |no more |end )bold(?: text| writing)?$|^bold off$|^(?:normal|plain) weight$/.test(t)) { T.bold(false); return ok('<b>Bold off</b>'); }
    if (/^(?:start |use |turn on |switch to |write (?:in|as|with) |type (?:in|as) |do |add |put |i want |give me |make (?:them|these|the next (?:lines|ones|points)) (?:as |into |in )?)?(?:the |some |a few )?(?:bullet ?points?|bullets|a (?:bullet(?:ed)? )?list)(?: on| mode| please| here| now| for this)?$|^(?:start|begin|make) (?:a |the )?list$|^(?:use|start|with|in|as|make|do) (?:a |the )?(?:bullet|points)(?: please| here| now)?$|^(?:write |type |do it |do this |make it |put it |answer |note |now |start )?(?:in |as |with |into )?(?:point ?wise|points wise|point form|points form|bullet form|bulleted form|bulleted|point by point|in points|as points|into points|in bullets|as bullets|points mode|point mode)(?: please| now| only)?$|^(?:write|make|start|give|note|do|take) (?:the |some |down |down the )?points(?: now| please| here)?$|^(?:write|type|do|make|put|note|keep) (?:it|this|these|them|that|everything) (?:in|as|into|with) (?:bullets|bullet points|points|a list|point form|bullet form)$|^(?:list|a list|listing|bullet list|bulleted list)$/.test(t)) { longMode = false; dictKind = 'li'; return ok('<b>Bullet points on.</b> Each sentence is a new point. Say “bullets off” for normal text.'); }
    if (/^(?:stop|end|finish|no more|turn off|switch off|no|without|remove the|cancel|cancel the|close the) (?:the )?(?:bullet ?points?|bullets|list)$|^(?:bullets|bullet points|list) off$|^(?:back to |use |write |go back to |return to |now |switch to )?(?:normal|plain|ordinary|simple|regular) (?:text|writing|lines?|sentences?|paragraphs?|mode|typing)$|^(?:back to |go back to |return to |now )?(?:a |the )?paragraphs?$|^(?:stop|end|finish|no more|no|close) (?:the )?(?:points|pointwise|point wise|point form)$|^points? off$|^(?:back to|go back to|return to|continue|continue with|carry on with|resume) (?:the |my )?(?:essay|answer|paragraph|sentences|normal|writing|text|long answer)$|^(?:write |type )?(?:in |as )?(?:a |the )?(?:sentences|sentence form|paragraph form|paragraph)(?: now| please)?$/.test(t)) { dictKind = 'p'; T.bold(false); if (longMode) breakNext = true; return ok('<b>Normal text</b> again'); }
    if (longMode && /^(?:new|next|another|fresh|start a new|begin a new|start the next|go to (?:the )?next|second|third|fourth|fifth) (?:paragraph|para)$|^(?:paragraph break|change (?:the )?paragraph|next para|new para|paragraph change)$/.test(t)) { breakNext = 'para'; return ok('<b>New paragraph.</b> Carry on.'); }
    if (longMode && /^(?:new|next|another) line$|^(?:line break|enter|press enter|go down a line|down a line)$/.test(t)) { breakNext = true; return ok('<b>New line.</b> Carry on.'); }
    if (longMode && new RegExp('^(?:paragraph|para) (?:number |no )?(?:' + NUMW + ')$|^(?:' + ORDW + ') (?:paragraph|para)$').test(t)) { breakNext = 'para'; return ok('<b>New paragraph.</b> Carry on.'); }
    if ((m = new RegExp('^(?:leave|skip|give|miss|add|put|insert|take) (' + NUMW + ') (?:blank |empty )?(?:lines?|line gaps?|spaces|gaps)$').exec(t))) { var bl = Math.max(1, Math.min(5, NW[m[1]] || parseInt(m[1], 10) || 1)); for (var bi = 0; bi < bl; bi++) T.add('sp'); if (longMode) breakNext = true; return ok('<b>' + bl + ' blank line' + (bl === 1 ? '' : 's') + '</b>'); }
    if (/^(?:start|begin|make|go to|take|give|give me|open|move to|come to|shift to|change to) (?:a |the |on a |to a )?(?:new|next|another|fresh) (?:paragraph|para)$/.test(t)) { T.add('sp'); return ok('<b>Blank line</b>'); }
    if (/^(new|next|another|fresh) (line|paragraph|para)$|^(leave|skip|give|add|insert|put) (a|one|an empty|a blank|me a) (line|gap|space)$|^(blank|empty) line$|^(line break|press enter|enter|new para|go down a line|down a line)$/.test(t)) { T.add('sp'); return ok('<b>Blank line</b>'); }
    if (/^(new|next|another|fresh|blank|clean) page$|^(start|begin|go to|open|add|insert|take|give me|move to|on) (a |the )?(new|next|another|fresh|blank|clean) page$|^page break$|^turn (the |over the )?page$/.test(t)) { var sp0 = T.stats(); if (/^(next page|turn (the |over the )?page)$/.test(t) && sp0 && sp0.page < sp0.pages) { var pn0 = T.page('next'); return ok('<b>Page ' + pn0.page + '</b> of ' + pn0.total + ' of your notes'); } T.add('pb'); return ok('<b>New page</b>'); }
    if (/^(save|save it|save this|save them|save that|save my (work|notes)|save the notes|save everything|keep it|keep this)$/.test(t)) return ok('<b>Saved.</b> Your notes are kept on this device as you go. Say <b>“save as PDF”</b> for a file you can share or print.');
    if (/^(save|download|export|print|make|create|get|give me|send me|convert|turn)( it| this| them| that| my notes| the notes| notes| these notes| everything)?( as| to| into| in)?( a| an)? (pdf|pdf file|file|document|printout|copy)$|^(download|export|print)( it| this| them| my notes| the notes| notes| everything)?$|^(pdf|make a pdf|i want a pdf|pdf please)$/.test(t)) { T.savePdf(); return ok('<b>Saving your notes as a PDF</b>'); }
    /* "… and make it bold", "… and underline it": the words first, then the style */
    if ((m = /^(.+?),? (?:and|then|and then|and also|also) ((?:make|turn|colou?r|put|underline|highlight|bold|embolden|centre|center|italici[sz]e|capitali[sz]e|write|do|keep) (?:it|that|this)\b.*)$/.exec(t)) && !/^(make|turn|colou?r|put|underline|highlight|bold|centre|center)\b/.test(m[1])) {
      var sc3 = styleCommand(canon(polish(m[2])));
      if (sc3 && sc3.which === 'last') { var cut = H.search(/,?\s+(?:and|then|and then|and also|also)\s+(?:make|turn|colou?r|put|underline|highlight|bold|embolden|centre|center|italici[sz]e|capitali[sz]e|write|do|keep)\s+(?:it|that|this)\b/i), first = cut > 0 ? H.slice(0, cut) : m[1], n0 = T.count();
        typist(canon(polish(norm(first))), first, viaWake); if (T.count() > n0) { T.styleLast(sc3.st, 'last'); return ok('<b>Written</b> and made ' + esc(sc3.got.join(', '))); } }
    }
    /* "write photosynthesis in bold", "write the title in red", "put that as a heading" said with the words */
    if ((m = /^(?:write|type|put|add|note down|jot down|write down) (.+?) (?:in|as|with|using) ((?:a |an |the )?(?:bold|italics?|capitals|capital letters|block capitals|block letters|all caps|upper ?case|black|blue|red|green|purple|orange|pink|yellow|heading|sub ?heading|title|bullet ?point|bullet|sticky note|underline|centre|center|the middle)(?: (?:and|in|with|as|a|an|the|bold|italics?|capitals|black|blue|red|green|purple|orange|pink|yellow|underlined?|centred|centered|heading|big|bigger))*)$/.exec(t))) {
      var ps = parseStyle(m[2].replace(/^(?:a |an |the )/, ''));
      if (ps.got.length && !ps.left.length) { var raw2 = rest(/^(?:write down|note down|jot down|write|type|put|add)\s+/i).replace(/\s+(?:in|as|with|using)\s+(?:a |an |the )?(?:bold|italics?|capitals?|capital letters|block|all caps|upper|black|blue|red|green|purple|orange|pink|yellow|heading|sub ?heading|title|bullet|sticky|underline|centre|center|the middle)\b.*$/i, ''); if (addSpoken(T, 'p', raw2)) { T.styleLast(ps.st, 'last'); return ok('<b>Written</b> as ' + esc(ps.got.join(', '))); } }
    }
    /* "make four bullet points theory advantages disadvantages and conclusion" and "write a, b and c as bullet points" */
    if ((m = new RegExp('^(?:make|write|add|create|give me|put|do|i want|i need|type|list)(?: me)? (' + NUMW + ') (?:bullet ?points?|points|bullets|numbered points|things|items|steps)(?: (?:which are|that are|as|called|named|saying|for|of|like|about|and they are|they are|are))?[\\s:,]+(\\S.*)$').exec(t))
      || (m = /^(?:write|put|add|type|make|list|note|turn) (.+) (?:as|in|into|to) (?:(?:a |the |some )?(?:bullet ?points?|bullets|points|numbered list|numbered points|list))$/.exec(t))) {
      var wantN = m.length > 2 && /^\d+$|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/.test(m[1]) ? (NW[m[1]] || parseInt(m[1], 10)) : 0, body = wantN ? m[2] : m[1];
      var rawB = wantN ? rest(new RegExp('^.*?\\b(?:bullet ?points?|points|bullets|numbered points|things|items|steps)\\b(?:\\s+(?:which are|that are|as|called|named|saying|for|of|like|about|and they are|they are|are))?[\\s:,]*', 'i')) : rest(/^(?:write|put|add|type|make|list|note|turn)\s+/i).replace(/\s+(?:as|in|into|to)\s+(?:a |the |some )?(?:bullet ?points?|bullets|points|numbered list|numbered points|list)\s*[.]?$/i, '');
      var bits = rawB.split(/\s*,\s*(?:and\s+)?|\s+and\s+(?:then\s+)?|\s+then\s+|\s*;\s*/).map(function (x) { return x.trim().replace(/[.]+$/, ''); }).filter(Boolean);
      if (wantN && bits.length !== wantN && rawB.split(/\s+/).filter(function (x) { return !/^(and|then)$/i.test(x); }).length === wantN) bits = rawB.split(/\s+/).filter(function (x) { return !/^(and|then)$/i.test(x); }).map(function (x) { return x.replace(/[.,]+$/, ''); });
      if (bits.length > 1 || wantN === 1) { var ad = T.addList(bits, /numbered/.test(t)); return ok('<b>' + ad + ' point' + (ad === 1 ? '' : 's') + '</b> added: ' + esc(bits.join(' · ').slice(0, 90))); }
    }
    /* "change the title to …", "change line 2 to …", "the heading should say …" */
    if ((m = new RegExp('^(?:change|replace|rename|set|edit|correct|rewrite|update|fix) (the (?:title|heading|first line|last line|top line)|' + LINEREF + ') (?:to|as|with|into|so it says|to say)\\s+\\S').exec(t)) || (m = new RegExp('^(the (?:title|heading|first line|last line)|' + LINEREF + ') should (?:say|read)\\s+\\S').exec(t))) {
      var wh = /first line|top line/.test(m[1]) ? 'first' : /last line/.test(m[1]) ? 'last' : lineRef(m[1]), nt = T.replaceAt(wh, rest(/^.*?\b(?:to say|so it says|should say|should read|to|as|with|into)\s+/i));
      return ok(nt ? '<b>Changed to:</b> “' + esc(String(nt).slice(0, 70)) + '”' : 'I could not find that line.');
    }
    /* "add … to the end of it", "write that again" */
    if ((m = /^(?:add|append|put|write|and add|also add) (.+?) (?:to it|to that|on to it|onto it|to the end(?: of (?:it|that|the line|that line|the last line))?|at the end(?: of (?:it|that|the line|that line|the last line))?|after that|after it)$/.exec(t))) { var ap = T.appendLast(spoken(rest(/^(?:and add|also add|add|append|put|write)\s+/i).replace(/\s+(?:to it|to that|on to it|onto it|to the end.*|at the end.*|after that|after it)\s*[.]?$/i, ''))); return ok(ap ? '<b>Added to the line:</b> “' + esc(String(ap).slice(-70)) + '”' : 'There is no line to add to yet.'); }
    if (/^(write|type|say|put|do|add) (that|it|this|the same|the same thing|the last line|that line)( line)? again$|^(repeat|duplicate|copy) (that|it|this|the last line|that line)( line)?( again)?$|^same again$|^again$/.test(t)) { var rp = T.repeatLast(); return ok(rp ? '<b>Written again:</b> “' + esc(String(rp).slice(0, 60)) + '”' : 'There is nothing to repeat yet.'); }
    /* "go to the next line and write …", "leave a line and write …" */
    if ((m = /^(?:go to |go on to |on |in |move to |start )?(?:the |a )?(?:next|new|another) (?:line|paragraph)(?: and| then)?(?: write| type| put| add| say)?[\s:,]+\S/.exec(t))) { addSpoken(T, dictKind, rest(/^.*?\b(?:line|paragraph)\b(?:\s+(?:and|then))?(?:\s+(?:write|type|put|add|say))?[\s:,]*/i)); return ok('<b>Written</b> on a new line'); }
    if ((m = /^(?:leave|skip|give) (?:a|one|an empty|a blank) (?:line|gap|space)(?: and| then)?(?: write| type| put| add| say)?[\s:,]+\S/.exec(t))) { T.add('sp'); addSpoken(T, dictKind, rest(/^.*?\b(?:line|gap|space)\b(?:\s+(?:and|then))?(?:\s+(?:write|type|put|add|say))?[\s:,]*/i)); return ok('<b>Written</b> after a blank line'); }
    /* writing everything in capitals for a while */
    if (/^(?:start |use |turn on |write in |type in |switch to )?(?:all caps|caps|capital letters|capitals|block capitals|block letters|caps lock|upper ?case)(?: on| mode)?$/.test(t) && /\bon\b|mode|^(start|use|turn on|write in|type in|switch to)/.test(t)) { capsMode = true; return ok('<b>Capitals on</b> for the next lines. Say “capitals off” to stop.'); }
    if (/^(?:stop |turn off |no more |end )(?:all caps|caps|capital letters|capitals|block capitals|block letters|caps lock|upper ?case)$|^(?:all caps|caps|capital letters|capitals|block capitals|block letters|caps lock|upper ?case) off$|^(?:normal|small|lower ?case) letters$/.test(t)) { capsMode = false; return ok('<b>Capitals off</b>'); }
    if (dict && /^(?:hold on|wait|wait a (?:second|minute|moment|sec|bit|little)|wait for (?:a|one) (?:second|minute|moment|sec)|one (?:second|moment|sec|minute)|just a (?:second|minute|moment|sec)|give me a (?:second|minute|moment|sec|bit)|give me (?:some |a little )?time|let me think|i am thinking|im thinking|thinking|let me see|let me check|let me remember|let me recall|one sec|hang on|hold up|a moment|a minute|um+|uh+|hmm+|er+|ah+|so+|ok so|okay so)(?: please| knovo)?$/.test(norm(H).replace(/[’']/g, ''))) return ok('<b>Take your time.</b> I am waiting and will carry on when you speak. <span class="h">“Stop writing” if you want me to stop listening.</span>');
    if ((m = /^(?:add|write|put|make|give|insert|take|note)(?: down)? (?:a|one|another|one more|a new|the next|a further|an extra)(?: more| new)? (?:bullet ?point|bullet|point)(?: about| on| that says| that| saying| which says| for| as| called| like| stating)?[\s:,]+(\S.*)$/.exec(t))) {
      var apt = rest(/^\S+(?:\s+down)?\s+(?:a|one|another|one more|a new|the next|a further|an extra)(?:\s+(?:more|new))?\s+(?:bullet ?point|bullet|point)(?:\s+(?:about|on|that says|that|saying|which says|for|as|called|like|stating)\b)?[\s:,]*/i);
      if (apt && T.add('li', apt)) return ok('<b>Point added:</b> ' + esc(apt.slice(0, 80)));
    }
    /* "add theory in the first bullet point", "write costs in the second one" */
    if ((m = new RegExp('^(?:add|write|put|type|keep|fill|fill in|enter|insert) (.+?) (?:in|to|on|into|at|for|as|inside|under) (?:the |my )?(' + ORDW + '|last|next|final) (?:bullet point|bullet|point|one|place|blank)$').exec(t)) && (T.lastKind() === 'li')) {
      var fo = m[2], fnum = ORDN[fo] || (/^\d/.test(fo) ? parseInt(fo, 10) : /last|final/.test(fo) ? -1 : 0), ftxt = rest(/^(?:add|write|put|type|keep|fill in|fill|enter|insert)\s+/i).replace(/\s+(?:in|to|on|into|at|for|as|inside|under)\s+(?:the\s+|my\s+)?\S+(?:\s+(?:last|to last|but one))?\s+(?:bullet point|bullet|point|one|place|blank)\s*[.]?$/i, ''), fh = T.fillPoint(fnum, ftxt);
      if (fh) return ok('<b>Point ' + (fh === 'changed' ? 'changed' : fh === 'filled' ? 'filled in' : 'added') + ':</b> ' + esc(ftxt.slice(0, 80)) + leftLine(T));
    }
    /* a mark said on its own goes on the end of the last line */
    if (dict && /^(?:(?:put |add |and |with )?(?:a |an )?(?:full stop|period|dot|comma|question mark|exclamation mark|exclamation point|colon|semicolon|semi colon)(?: there| here| at the end| please)?)$/.test(t)) {
      var mk = /question/.test(t) ? '?' : /exclam/.test(t) ? '!' : /semi/.test(t) ? ';' : /colon/.test(t) ? ':' : /comma/.test(t) ? ',' : '.', em = T.endMark ? T.endMark(mk) : false; return ok(em ? '<b>Added “' + mk + '”</b> to the last line' : 'There is no line to add it to yet.');
    }
    if (dict && /^(?:next|next one|go on|go ahead|continue|carry on|moving on|move on|onwards|proceed)$/.test(t)) { if (longMode) breakNext = true; return ok('<b>Go on.</b> I am writing.'); }
    /* the student's own name, and the date with it */
    if (/^(?:write |put |add |type |insert )(?:down )?(?:my |the )?(?:full )?name(?: here| there| on top| at the top)?$|^(?:write |put |add |type )(?:down )?(?:my |the )?name and (?:the |todays |today s )?date$/.test(t.replace(/[’']/g, ''))) {
      var myName = ''; try { myName = String((EV.ST.profile && EV.ST.profile.name) || '').trim(); } catch (e) { }
      if (!myName) return ok('I do not have your name yet. Say <b>“write name …”</b> with your name.');
      T.add('p', 'Name: ' + myName); if (/date/.test(t)) T.add('p', 'Date: ' + new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
      return ok('<b>Name written</b>');
    }
    /* "topic respiration", "chapter name is cells": the title, or a heading when the page already has a title */
    if ((m = /^(?:write |add |put |give |keep |set |type )?(?:the |a |todays |today s |our |my )?(?:topic heading|topic title|topic name|chapter heading|chapter title|chapter name|lesson title|lesson name|lesson heading|unit title|unit name|topic|subject name)(?: is| as| will be| name is| called| named)?[\s:,]+(\S.*)$/.exec(t.replace(/[’']/g, ' ').replace(/\s+/g, ' '))) && !/^(is|are|was|were|of|for|in|on|to|and|or|has|have|sentences?|wise|by|that|which|covers?|includes?|we|i|you)\b/.test(m[1]) && (dict || /^(write|add|put|give|keep|set|type)/.test(t)) && m[1].split(' ').length <= 8) {
      var tk = T.hasTitle && T.hasTitle() ? 'h' : 'title'; T.add(tk, rest(/^.*?\b(?:topic heading|topic title|topic name|chapter heading|chapter title|chapter name|lesson title|lesson name|lesson heading|unit title|unit name|topic|subject name)\b(?:\s+(?:is|as|will be|name is|called|named)\b)?[\s:,]*/i)); return ok(tk === 'h' ? '<b>Heading</b> written' : '<b>Title</b> written');
    }
    /* "definition osmosis is …", "example a raisin in water": the label is set off with a colon */
    if (dict && !viaWake && (m = /^(definition|example|formula|equation|n b|nb|key point|tip|hint|aim|method|result|observation|conclusion|apparatus|hypothesis|evaluation|summary|introduction|explanation|reason|solution|proof|working|important|note|diagram|unit|symbol|use|advantage|disadvantage)\s+(\S+)\s+\S/.exec(t)) && !/^(is|are|was|were|of|for|in|on|to|and|or|has|have|had|can|will|would|should|could|may|might|must|that|which|who|shows?|showed|means?|meant|gives?|gave|given|used|uses|use|using|depends?|includes?|involves?|section|number|sheet|paper|question|one|two|\d+|part|above|below|here|there|from|with|by|at|as|but|so|drawn|made|taken|obtained|found|should|does|do|did|say|says|states?|book|books|point|points|down|it down|about|into|than|not|no|only|also|if|when|where|while|because)$/.test(m[2]) && (!/^(important|note|use|unit|symbol)$/.test(m[1]) || /^(this|it|always|never|dont|learn|you|we|remember|read|write|draw|revise|check)$/.test(m[2])) && !/^(note|use)$/.test(m[1])) {
      var lb = m[1] === 'n b' || m[1] === 'nb' ? 'NB' : m[1].charAt(0).toUpperCase() + m[1].slice(1), lt = spoken(H.replace(/^\s*\S+(?:\s+(?:b|point))?[\s:,.–-]+/i, ''));
      if (lt) { addSpoken(T, 'p', lb + ': ' + lt.charAt(0).toUpperCase() + lt.slice(1)); lastDict = { n: T.count(), at: Date.now() }; return ok('<b>' + lb + '</b> written'); }
    }
    if (/^(?:remove|delete|erase|clear|drop|leave|forget|cancel|skip|take away|get rid of) (?:the |those |all the |any )?(?:empty|blank|unused|remaining|rest of the|other|extra|leftover) (?:bullet ?points?|bullets|points|ones|places|lines)$|^(?:leave|forget|skip|drop) the rest$|^(?:that is|thats) (?:all|enough|it) for (?:the )?(?:points|bullets|bullet points|list)$|^no more points$/.test(t.replace(/[’']/g, ''))) { var de = T.dropEmpty ? T.dropEmpty() : 0; return ok(de ? '<b>' + de + ' empty point' + (de === 1 ? '' : 's') + ' removed.</b>' : 'There are no empty points.'); }
    /* "next point" … and then the point itself */
    if (dict && /^(?:and |then |now |ok |okay )*(?:the )?(?:next|new|another|one more|second|third|fourth|fifth) (?:bullet ?point|bullet|point)(?: is| will be)?$/.test(t) && !(T.planned && T.planned())) { oneLi = true; return ok('<b>Next point:</b> say it.'); }
    if (/^(?:put|add|give|draw|mark)(?: it| that| this)?(?: with)? (?:a |the )?(?:tick|tick mark|check mark|checkmark)(?: on (?:it|that|this))?(?: here| there)?$|^tick (?:it|that|this)$|^tick$/.test(t) && dict) { var tk2 = T.endMark ? T.endMark(' ✓') : false; return ok(tk2 ? '<b>Ticked:</b> ' + esc(String(tk2).slice(-60)) : 'There is no line to tick yet.'); }
    /* small talk while writing is answered, not typed */
    if (dict && !viaWake) { var sm = norm(H).replace(/[’']/g, '');
      if (/^(?:can|could|do|did) you hear me(?: now| properly| clearly)?$|^are you (?:there|listening|working|still there|still listening|with me|awake|on)$|^(?:hello|hi|hey)(?: knovo| there)?$|^knovo$|^(?:is|are) (?:it|this|you|the mic|the microphone) (?:working|on|listening)$|^(?:testing|test|mic check|mic test|check|check check|one two three|testing one two three|hello hello)$|^you there$/.test(sm)) return ok('<b>Yes, I can hear you.</b> I am writing what you say. <span class="h">Say “help” for what I can do.</span>');
      if (/^(?:thanks|thank you|thank you so much|thanks a lot|thank you knovo|thanks knovo|ok thanks|okay thanks|ok thank you|great|cool|nice|good|very good|good job|well done|perfect|awesome|excellent|ok|okay|alright|all right|fine|yes|yeah|yep|yup|no|nope|sure|got it|i see|right|ok good|ok fine|ok cool)$/.test(sm)) return ok('<b>I am still writing for you.</b> Carry on when you are ready. <span class="h">To write that word itself, say “write ' + esc(sm) + '”.</span>');
      if (/^(?:how (?:do|can|should|would|could) (?:i|we|you)|how to|tell me how to|show me how to) (?:delete|erase|remove|undo|make|write|add|change|save|stop|start|use|get|do|put|highlight|underline|bold|move|join|fix|correct|edit|read|go|open|close)\b|^what (?:else )?(?:can|could|do|should) (?:you|i|we) (?:do|say|tell you|ask)(?: here| now)?$|^(?:options|what are the (?:commands|options)|show (?:me )?(?:the )?commands|list (?:the )?commands|instructions|how does this work|how do you work|what do you do)$/.test(sm)) { if (wantCommand) paintTalk(TYHELP); else bubble(TYHELP, 20000); return true; }
      if (/^(?:close|exit|leave|shut|quit) (?:the |my |this |these )?(?:notes?|notebook|page|sheet|typist|writing|it|this)$/.test(sm)) { noteRes('ws'); dict = false; longMode = false; EV.closeWorkspace && EV.closeWorkspace(); paintTalk(); done(heard, '<b>Notes closed.</b> They are saved on this device.', ''); return true; }
    }
    /* "first" … "theory": the place is named, the words come in the next breath */
    if (dict && T.planned && T.planned() && (m = new RegExp('^(?:and |then |now |ok |okay )*(?:in |on |for )?(?:the )?(' + ORDW + '|next|last|final)(?: bullet point| bullet| point| one| place)?(?: is| will be| should be| add| write)?$').exec(t))) {
      planSlot = ORDN[m[1]] || (/^\d/.test(m[1]) ? parseInt(m[1], 10) : /last|final/.test(m[1]) ? -1 : 0); return ok('<b>' + (planSlot > 0 ? 'Point ' + planSlot : planSlot < 0 ? 'The last point' : 'The next point') + ':</b> say it.');
    }
    /* "point number one cells are small" */
    if ((m = new RegExp('^(?:the |write |add |put )?(?:bullet )?point (?:number|no|num) (' + NUMW + ')(?: is| will be| should be| says)?[\\s:,]+(\\S.*)$').exec(t)) && !/\bpoint (?:number|no|num) .*\b(?:point )?(?:number|no|num) /.test(t)) {
      var pnn = NW[m[1]] || parseInt(m[1], 10), ptx = rest(/^.*?\bpoints?\s+(?:number|no\.?|num)\s+\S+(?:\s+(?:is|will be|should be|says)\b)?[\s:,.]*/i), ph2 = T.lastKind() === 'li' ? T.fillPoint(pnn, ptx) : (T.add('li', ptx) ? 'added' : false);
      if (ph2) return ok('<b>Point ' + pnn + (ph2 === 'changed' ? ' changed' : ph2 === 'filled' ? ' filled in' : ' added') + ':</b> ' + esc(ptx.slice(0, 80)) + leftLine(T));
    }
    /* ---- a list planned first: "make three bullet points", then "in the first one write theory" ---- */
    if ((m = new RegExp('^(?:(?:make|write|add|create|give me|i want|i need|put|draw|do|take|start|insert|give)(?: me)? )?(' + NUMW + ') (?:empty |blank |new |more )?(bullet ?points?|bullets|points|numbered points|numbered bullets)(?: here| now| please| for me| below| under it| under that)?$').exec(t))) {
      var pc = T.planList(NW[m[1]] || parseInt(m[1], 10), /numbered/.test(m[2])); return ok('<b>' + pc + ' bullet point' + (pc === 1 ? '' : 's') + ' ready.</b> Say <b>“in the first one write …”</b>, “second is …”, and so on.');
    }
    /* ---- long answers: the sentences stay together as a paragraph ---- */
    if (/^(?:start |write |begin |do |i want (?:to write )?|i will write |let me write |we will write |now )?(?:a |an |the |my |in )?(?:long answer|long answers|essay|essay mode|paragraph mode|paragraph writing|long writing|continuous writing|full answer|detailed answer|extended answer|long paragraph|answer in (?:a )?paragraph|paragraph form|running text)(?: mode| on| now| please)?$|^(?:keep|put|write) (?:it|everything|this|them) (?:all )?(?:in|as) (?:one|a|the same) paragraph$|^(?:write|keep writing|type) (?:continuously|in a paragraph|in paragraphs|without breaking(?: the line)?)$|^(?:dont|do not) (?:break|change) (?:the )?lines?$/.test(t.replace(/[’']/g, ''))) {
      longMode = true; breakNext = true; dictKind = 'p'; return ok('<b>Long answer on.</b> I keep your sentences together in one paragraph. Say <b>“new paragraph”</b> for the next one, and “line by line” to go back.');
    }
    if (/^(?:long answer|essay mode|essay|paragraph mode|continuous writing) (?:off|over|done|finished)$|^(?:stop|end|finish) (?:the )?(?:long answer|essay|essay mode|paragraph mode)$|^(?:line by line|one line each|each sentence on (?:a |its own |a new )line|sentence by sentence|notes mode|point by point|separate lines)(?: please| mode| again)?$/.test(t)) {
      longMode = false; breakNext = false; return ok('<b>Line by line</b> again: each sentence gets its own line.');
    }
    /* "join that", "same line": the last two lines become one */
    if (/^(?:join|merge|combine|connect|attach) (?:that|it|them|this|these|those|the last two(?: lines)?|the last two sentences|the two lines|both lines)(?: together| up| to the (?:line|one|sentence) (?:before|above)| with the (?:line|one|sentence) (?:before|above)| to the previous (?:line|one))?$|^(?:same line|on the same line|keep (?:it|that) on the same line|that was (?:one|the same) sentence|it is (?:one|the same) sentence|continue (?:the )?(?:same |last |previous )?(?:line|sentence))$/.test(t)) { var jn = T.joinLast(); return ok(jn ? '<b>Joined:</b> “' + esc(String(jn).slice(-70)) + '”' : 'There are not two lines to join.'); }
    /* ---- questions and their parts, as in an answer sheet ---- */
    if ((m = new RegExp('^(?:write |add |put |start |begin )?(?:the )?(?:question|ques|q)(?: number| no)? (' + NUMW + ')\\b[\\s:,.]*(.*)$').exec(t)) && (dict || /^(write|add|put|start|begin)/.test(t)) && !/^(is|was|were|are|and|or|has|had|will|would|can|could|should|in|on|of|from|to)\b/.test(m[2])) {
      var qn = NW[m[1]] || parseInt(m[1], 10), qt = rest(/^.*?\b(?:question|ques|q)\b(?:\s+(?:number|no))?\s+\S+[\s:,.]*/i); T.add('sp'); if (qt && /^(what|why|how|who|whom|whose|which|where|when|is|are|do|does|did|can|could|will|would|should)\b/i.test(qt) && /[A-Za-z0-9)]$/.test(qt)) qt += '?';
      addSpoken(T, 'p', 'Q' + qn + '.' + (qt ? ' ' + qt.charAt(0).toUpperCase() + qt.slice(1) : '')); T.styleLast({ bold: true, colour: 'black' }, 'last'); breakNext = true; return ok('<b>Question ' + qn + '</b> written');
    }
    if ((m = /^(?:write |add |put |start )?(?:the )?(?:answer|ans)(?: (?:number|no) \S+| \d+)?(?: is| as follows)?$/.exec(t))) { addSpoken(T, 'p', 'Answer:'); T.styleLast({ bold: true, colour: 'black' }, 'last'); breakNext = true; return ok('<b>Answer</b> heading written. Say “long answer” to keep your sentences in one paragraph.'); }
    if ((m = /^(?:write |add |put |start )?part ([a-h])\b[\s:,.]+(\S.*)$/.exec(t)) && dict) { var pt = rest(/^.*?\bpart\s+[a-h]\b[\s:,.]*/i); addSpoken(T, 'p', '(' + m[1] + ') ' + pt.charAt(0).toUpperCase() + pt.slice(1)); lastDict = { n: T.count(), at: Date.now() }; return ok('<b>Part (' + m[1] + ')</b> written'); }
    /* ---- moving down the page, said many ways ---- */
    if (/^(?:come|go|move|shift|jump|get) (?:to |on to |onto |on |down to )?(?:the |a )?(?:next|new|another) line$|^(?:change|switch) (?:the )?line$|^line change$|^(?:come|go|move) down(?: (?:one|a) line)?$|^go down one line$|^(?:one|a) line (?:down|below)$|^down one line$/.test(t)) { if (longMode) { breakNext = true; return ok('<b>New line.</b> Carry on.'); } T.add('sp'); return ok('<b>Blank line</b>'); }
    if (/^(?:give|leave|keep|put|add|make) (?:a |one |some |me a |a little |an )?(?:space|gap|line gap|blank|empty space|line space)(?: here| below| after (?:this|that)| in between)?$|^(?:one|a|single) line (?:gap|space)$|^gap of (?:one|a) line$|^(?:skip|leave|miss) (?:one|a|1) line$|^double space$/.test(t)) { T.add('sp'); return ok('<b>Blank line</b>'); }
    /* several points at once, or the next numbered point of a list being dictated */
    if (dict || /\b(bullet ?points?|bullets|numbered (list|points))\b/.test(t)) {
      var lastK = T.lastKind ? T.lastKind() : '', plannedN = T.planned ? T.planned() : 0, LI = listItems(spoken(H), dictKind === 'li' || lastK === 'li', plannedN > 0 ? true : dictKind === 'li' && T.listLen ? T.listLen() + 1 : 0);
      if (LI && (LI.items.length || LI.listWord)) {
        if (LI.intro) addSpoken(T, 'p', LI.intro);
        if (LI.listWord) dictKind = 'li'; /* said as a list ("bullet points …"): the next sentences are points too */
        if (!LI.items.length) return ok('<b>Bullet points on.</b> Say each point. “Bullets off” for normal text.');
        /* a list that was planned ("three bullet points") is filled in; "second is …" goes to the second place */
        if (LI.one || plannedN) { var how = ''; LI.items.forEach(function (it, k) { how = T.fillPoint(LI.one ? LI.num : (LI.start || 1) + k, it) || how; }); return ok('<b>Point' + (LI.items.length > 1 ? 's' : '') + ' ' + (how === 'changed' ? 'changed' : how === 'filled' ? 'filled in' : 'added') + ':</b> ' + esc(LI.items.join(' · ').slice(0, 90)) + leftLine(T)); }
        var added = T.addList(LI.items, LI.numbered);
        return ok('<b>' + added + ' point' + (added === 1 ? '' : 's') + '</b> added' + (added > 1 ? ': ' + esc(LI.items.join(' · ').slice(0, 90)) : ''));
      }
    }
    /* pen colour */
    if ((m = new RegExp('^(?:use|write in|write with|type in|switch to|change to|change (?:the )?(?:pen|colou?r|ink) to|set (?:the )?(?:pen|colou?r|ink) to|make the (?:pen|ink) |take|pick|pick up|select|choose|go with|i want|give me|get|grab|with|in)(?: the| a)? (' + COL + ')(?: pen| ink| colou?r| one| marker)?(?: now| from now on| for the rest| for this)?$').exec(t)) || (m = new RegExp('^(' + COL + ') (?:pen|ink|colou?r|one|marker)$').exec(t))) { T.pen(m[1]); return ok('<b>' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' pen</b> for the next lines'); }
    if ((m = new RegExp('^(?:make|colou?r|turn) (?:it|that|this|the (?:heading|title|line|point))(?: in| to)? (' + COL + ')$').exec(t))) { T.colourLast(m[1]); return ok('<b>Made it ' + m[1] + '</b>'); }
    /* bullet style */
    if ((m = /^(?:(?:use|switch to|change to|make them|give me|i want|pick|choose|select|go with|with|set (?:the )?bullets? to|change (?:the )?bullets? to|make (?:the )?bullets?)(?: the| a)? )?(star|stars|asterisks?|circle|circles|circular|hollow|rings?|dash|dashes|hyphens?|arrow|arrows|tick|ticks|checks?|check ?marks?|square|squares|box|boxes|number|numbers|numbered|numeric|digits|dot|dots|default|normal|round|standard|filled|solid)(?: bullets?| points?| bullet points?| ones| style| list)?$/.exec(t)) && /^(use|switch|change|make|give|i want|pick|choose|select|go with|with|set)\b|\b(bullets?|points?|ones|style|list)$/.test(t)) { m[1] = /asterisk/.test(m[1]) ? 'star' : /hollow|ring/.test(m[1]) ? 'circle' : /hyphen/.test(m[1]) ? 'dash' : /check/.test(m[1]) ? 'tick' : /box/.test(m[1]) ? 'square' : /numeric|digits/.test(m[1]) ? 'number' : /dots|standard|filled|solid/.test(m[1]) ? 'dot' : m[1]; T.bullet(m[1]); return ok('<b>' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' bullets</b> from now on'); }
    /* highlight */
    if (/^(remove|clear|delete|take off|erase|no|undo|lose) (the |that |this )?(highlight|highlighting|highlighter)/.test(t)) { T.highlight('none'); return ok('<b>Highlight removed</b>'); }
    if ((m = new RegExp('^(?:highlight|shade|emphasi[sz]e) (.*?)(?:\\s*(?:with|in|using)\\s+(' + HLW + '))?$').exec(t))) {
      var what = m[1].replace(/^(this|that|it|the last|last|the|these|those)\s*/, '').replace(/^(point|line|heading|title|sentence|one|bullet)\b\s*/, '').replace(/^(about|on|that says|saying|with)\s+/, '').trim();
      var got = T.highlight(m[2] || 'yellow', what);
      return ok(got ? '<b>Highlighted</b> in ' + (m[2] || 'yellow') + ': “' + esc(String(got).slice(0, 60)) + '”' : 'There is nothing to highlight yet.');
    }
    /* structure */
    if (/^(?:write |add |make |put |set |type |insert |create |give it |give |keep |take |write down |give me )?(?:the |a |as |as the )?(?:main |page |big |top )?(?:title|topic name|title name)(?: of (?:the |this |my )?(?:page|notes|document|chapter|sheet|lesson))?(?: (?:is|as|of|should be|will be|name is|named|called|equals|would be)\b)?[\s:,]+\S/.test(t) && !/^title (deeds?|case|page)\b/.test(t)) { T.add('title', rest(/^.*?\b(?:title name|topic name|title)\b(?:\s+of\s+(?:the\s+|this\s+|my\s+)?(?:page|notes|document|chapter|sheet|lesson))?(?:\s+(?:is|as|of|should be|will be|name is|named|called|equals|would be)\b)?[\s:,]*/i)); return ok('<b>Title</b> written'); }
    if (/^(?:name|call|title) (?:it|this|the (?:page|notes|document|sheet))[\s:,]+\S/.test(t)) { T.add('title', rest(/^.*?\b(?:it|this|page|notes|document|sheet)\b[\s:,]*/i)); return ok('<b>Title</b> written'); }
    if (/^(?:the )?(?:topic|subject) (?:is|of (?:these|the|my) notes is)[\s:,]+\S/.test(t) && !TY_HAS_TITLE(T)) { T.add('title', rest(/^.*?\bis\b[\s:,]*/i)); return ok('<b>Title</b> written'); }
    if (/^(?:write |add |make |put |start |begin |create |insert |type |give me |give |keep |take |write down |set )?(?:the |a |new |next |another |one |one more )?(?:sub ?|side |small |main |big )?(?:heading|header|headline|sub ?title|heading name)(?: (?:is|as|of|called|named|will be|should be|would be|name is)\b)?[\s:,]+\S/.test(t) && !/^heading (towards?|to|for|in|into|north|south|east|west|back|home|out)\b/.test(t)) { T.add('h', rest(/^.*?\b(?:sub ?|side |small |main |big )?(?:heading name|heading|header|headline|sub ?title)\b(?:\s+(?:is|as|of|called|named|will be|should be|would be|name is)\b)?[\s:,]*/i)); return ok('<b>Heading</b> written'); }
    if (/^(?:write |add |make |put |start |begin |create |insert |type )?(?:a |the )?(?:new|next|another) (?:section|chapter|part|topic)(?: (?:is|called|named|on|about)\b)?[\s:,]+\S/.test(t)) { T.add('h', rest(/^.*?\b(?:section|chapter|part|topic)\b(?:\s+(?:is|called|named|on|about)\b)?[\s:,]*/i)); return ok('<b>Heading</b> written'); }
    /* "move the note up a little", "note above a little bit", "put the note beside the points" */
    if ((m = /^(?:(move|shift|put|push|bring|take|place|drag|slide|set|keep|make) )?(?:the |that |this |my )?(?:sticky ?note|sticky|post ?it(?: note)?|note)\b(?: (?:a |the |up |to )*)?.*?\b(up|above|higher|upwards?|top|down|lower|downwards?|below|under|underneath|beside|next to|alongside|left|right)\b(.*)$/.exec(t)) && t.split(' ').length <= 11 && (m[1] || /\b(a little|a bit|little bit|slightly|bit more|a lot|more|up|down|higher|lower)\s*$/.test(t) || /\b(above|below|beside|next to)\b.*\b(points?|bullets?|list|lines?|them|it)\b/.test(t)) && T.lastKindIs && T.lastKindIs('note', 6)) {
      var dir = /beside|next to|alongside/.test(m[2]) ? 'beside' : /under|underneath|below/.test(m[2]) && /\b(points?|bullets?|list|lines?|them|it)\b/.test(m[3]) ? 'below' : /up|above|higher|top/.test(m[2]) ? 'up' : /left/.test(m[2]) ? 'left' : /right/.test(m[2]) ? 'right' : 'down';
      var stp = /\b(a lot|much|far|way)\b/.test(t) ? 3 : /\b(two|2)\b/.test(t) ? 2 : 1, nm2 = T.noteMove(dir, stp);
      return ok(nm2 ? '<b>Sticky note moved</b> ' + ({ beside: 'beside the lines', below: 'back under the lines', up: 'up', down: 'down', left: 'to the left', right: 'to the right' })[dir] + '. Say “move the note up” or “down” again to nudge it.' : 'There is no sticky note to move.');
    }
    if (/^(?:stick |add |put |write |make |leave |create |insert |pin )?(?:a |the |another |me a )?(?:sticky ?note|sticky|post ?it(?: note)?|side ?note|margin note|reminder|note to self)(?: here| saying| that says| says| reading| to)?[\s:,]+\S/.test(t) || /^(?:stick|add|put|leave|pin|make|create|insert) (?:a |the |another )note(?: here| saying| that says| says| reading)?[\s:,]+\S/.test(t)) {
      var nt0 = rest(/^.*?\b(?:sticky ?note|sticky|post ?it(?: note)?|side ?note|margin note|reminder|note to self|note)\b(?:\s+(?:here|there|saying|that says|which says|says|reading|to)\b)*[\s:,]*/i), sideN = false;
      /* "… beside these points", "… next to the list": that is where it goes */
      var pm = /^(?:(beside|next to|alongside|by the side of|at the side of|on the (?:right|side)(?: of)?|to the (?:right|side)(?: of)?|near|by)|(?:above|below|under|underneath|over|on top of|after|before|at the (?:top|bottom|end)(?: of)?|here|there))(?: (?:these|those|the|this|that|my|them|it))?(?: (?:points?|bullets?|bullet points?|lines?|list|heading|title|notes?|page|sentence|paragraph))?[\s,.:]*(?:(?:saying|that says|which says|and write|write|with the words?|with|reading|and say)\b[\s:,]*)?/i.exec(nt0);
      if (pm && pm[0].trim()) { sideN = !!pm[1]; nt0 = nt0.slice(pm[0].length).trim(); }
      nt0 = nt0.replace(/^(?:(?:here|there|saying|that says|which says|says|reading|and write|write|with the words?)\b[\s:,]*)+/i, '').trim();
      if (!nt0.replace(/[.\s]/g, '')) { pending = { note: 1, side: sideN, at: Date.now() }; return ok('<b>A sticky note' + (sideN ? ' beside those lines' : '') + '.</b> What should it say? Say the words now (or “cancel”).', 'What should the sticky note say?'); }
      T.note(spoken(nt0), sideN); return ok('<b>Sticky note</b> added' + (sideN ? ' beside those lines' : ''));
    }

    if (/^(?:add |write |put |make |insert |type |create )?(?:a |the |another |next |new |one more )?(?:bullet ?point|bullet|list item)[\s:,]+\S/.test(t) || /^(?:add |write |put |make )?(?:a )?(?:next|another|new|first|second|third|fourth|fifth|last|final|one more) (?:point|item)(?: (?:is|being)\b)?[\s:,]+\S/.test(t) || /^(?:the |my )(?:next|first|second|third|fourth|fifth|last|final) (?:point|item) (?:is|being)\s+\S/.test(t)) { T.add('li', rest(/^.*?\b(?:bullet ?point|bullet|list item|point|item)\b(?:\s+(?:is|being)\b)?[\s:,]*/i)); return ok('<b>Point</b> added'); }
    if (T.replaceWord) {
      var rw = /^(?:replace|change|swap|switch|correct) (?:the word |the words |the spelling of )?(.+?) (?:with|to|by|into|for) (?:the word |the words )?(.+)$/.exec(t) || /^(?:instead of|in place of|not) (.+?),? (?:write|put|say|type|it should be) (.+)$/.exec(t) || /^(?:it should be|that should be|i said|write|put) (.+?),? (?:not|instead of|in place of|rather than) (.+)$/.exec(t), rwSwap = rw && /^(?:it should be|that should be|i said|write|put) /.test(t) && !/^(?:instead of|in place of|not) /.test(t) && !/^(?:replace|change|swap|switch|correct) /.test(t);
      if (rw && rw[1].split(' ').length <= 5 && rw[2].split(' ').length <= 8) { var rf = rwSwap ? rw[2] : rw[1], rt = rwSwap ? rw[1] : rw[2], done2 = T.replaceWord(rf, spoken(rt).replace(/[.]$/, '')); if (done2) return ok('<b>Changed</b> “' + esc(rf) + '” to “' + esc(rt) + '”: ' + esc(String(done2).slice(0, 70))); }
      var sp1 = /^(?:the )?(?:correct )?spelling of ([a-z]+) is ((?:[a-z] )+[a-z])$/.exec(t) || /^([a-z]+) is (?:spelled|spelt|written)(?: as| like)? ((?:[a-z] )+[a-z])$/.exec(t);
      if (sp1) { var sw = sp1[2].replace(/ /g, ''), done3 = T.replaceWord(sp1[1], sw) || T.replaceWord(sw, sw); if (done3) return ok('<b>Spelling fixed:</b> ' + esc(String(done3).slice(0, 70))); if (!dict) return ok('I could not find “' + esc(sp1[1]) + '” in the last lines.'); }
      /* "underline powerhouse", "bold the word enzyme": the line that has the word */
      var uw = /^(underline|bold|embolden|italici[sz]e) (?:the word |the words |the line (?:with|about|that says|saying) |the (?:line|sentence|point) (?:with|about) )?(.+)$/.exec(t);
      if (uw && !/^(it|that|this|them|the|on|off|everything|all)\b/.test(uw[2]) && uw[2].split(' ').length <= 4 && T.hasWords && T.hasWords(uw[2])) { var us = /under/.test(uw[1]) ? { underline: true } : /ital/.test(uw[1]) ? { italic: true } : { bold: true }, ud = T.styleLast(us, { words: uw[2] }); if (ud) return ok('<b>Done:</b> the line with “' + esc(uw[2]) + '” is now ' + (us.underline ? 'underlined' : us.italic ? 'in italics' : 'bold')); }
    }
    if (/^(?:jot|note|write|type|take|copy|put|pen|scribble) (?:this|it|that) down[\s:,]+\S/.test(t) || /^(?:jot|put|note|add|copy|take|write|type) (?:this|the following|following|as follows|like this)[\s:,]+\S/.test(t)) { addSpoken(T, dictKind, rest(/^\S+\s+(?:this|it|that|the following|following|as follows|like this)(?:\s+down)?[\s:,]*/i)); lastDict = { n: T.count(), at: Date.now() }; return ok('<b>Written</b>'); }
    var WV = dict ? 'write down|write|type|jot down|note down|take down|pen down|scribble' : 'write down|write|type|jot down|jot|note down|note|take down|pen down|scribble|add|put down|put|insert|record|enter|copy down';
    if (new RegExp('^(?:' + WV + ')(?: this| that| the following| the words?)?[\\s:,]+\\S').test(t) && !/\b(notes|a summary|summary|an outline|key points) (on|about|for|of)\b/.test(t)) { addSpoken(T, 'p', rest(new RegExp('^(?:' + WV + ')(?:\\s+(?:this|that|the following|the words?))?[\\s:,]*', 'i'))); return ok('<b>Written</b>'); }
    /* one word of the last line: "capitalise the word london", "all caps nato" */
    if ((m = /^(capitali[sz]e|uppercase|upper case|all caps|make capital|lowercase|lower case|small letters for) (?:the )?(?:word |name |letter )?([a-z0-9][a-z0-9-]*)$/.exec(t)) && !/^(it|that|this|them|everything|all)$/.test(m[2])) { var wc = T.wordCase(m[2], /lower|small/.test(m[1]) ? 'lower' : /capitali|make capital/.test(m[1]) ? 'cap' : 'upper'); if (wc) return ok('<b>Changed</b> to “' + esc(wc) + '”'); if (!dict) return ok('I could not find the word “' + esc(m[2]) + '” in the last lines.'); /* while dictating, a sentence like "capitalise costs" is content */ }
    /* Knovo writes the notes itself */
    if ((m = /^(?:make|write|create|prepare|give me|type|generate|produce|draft|do|get me|i need|compose|build|put together|summari[sz]e)(?: me| us)?(?: some| good| short| brief| quick| detailed| full| the| a| an| few| revision| study| clear| neat)* (?:notes|summary|outline|key points|bullet points|overview) (?:on|about|for|of|regarding|covering) (.{3,})$/.exec(t))) {
      var topic = rest(/^.*?\b(?:notes|summary|outline|key points|bullet points|overview)\s+(?:on|about|for|of|regarding|covering)\s+/i); T.show(); done(heard, '<b>Writing notes</b> on “' + esc(topic) + '”… (uses 1 Knovo credit)', '');
      T.compose(topic).then(function (n) { done(heard, '<b>Done:</b> ' + n + ' lines of notes on “' + esc(topic) + '”. Say “highlight …” or “undo” to change them.', ''); }, function (e) { done(heard, 'Knovo could not write those notes just now' + (EV.knovoErr ? ': ' + esc(EV.knovoErr(e)) : '.'), ''); });
      return true;
    }
    /* dictation: anything else that was not addressed to Knovo is typed */
    if (dict && !viaWake) {
      if (/^(?:please |now |and |also |then |ok |okay |no |oh )*(?:erase|delete|rub out|rub off|undo|backspace)\b/.test(t) || (new RegExp('^(?:please |now |and |also |then )*' + ERASE + '\\b').test(t) && /\b(written|wrote|typed|lines?|points?|bullets?|headings?|title|text|notes|words?|sentences?|everything|above|page|you|i told|i said)\b/.test(t)) || /\b(you|u) (have |ve )?(written|wrote|typed)\b|\bwhich i told\b|\b(that|what) i told you\b/.test(t))
      { var lastTxt = T.read('last');
        if (lastTxt && new RegExp('^(?:please |now |and |also |then |ok |okay |no |oh )*(?:' + ERASE.slice(3, -1) + '|undo|backspace)\\b').test(t)) { pending = { del: 1, at: Date.now() }; return ok('I was not sure what to delete, so <b>nothing was typed</b>. Delete the last line, <b>“' + esc(String(lastTxt).slice(0, 60)) + '”</b>?' + actions('Yes, delete it', 'No, keep it'), 'I was not sure what to delete. Shall I delete the last line? Say yes or no.'); }
        return ok('That sounded like an instruction, but I did not understand it, so <b>nothing was typed</b>. Try “delete that”, “delete line 2”, “erase the bullet points” or “erase everything except the title”. Say “help” for the full list.'); }
      /* a very short sentence that ends by pointing at a line ("alarm this line") is almost never notes */
      var am = /^(?:[a-z]+ ){1,2}(?:this|that|the last|the|last|previous|that last|this last) (?:line|point|sentence|bullet|heading|title|word|one|paragraph|note|thing)$/.exec(t);
      if (am && t.split(' ').length <= 5 && T.count() && !/^(read|see|note|learn|remember|study|revise|copy|draw|label|mark|check|explain|define|describe|state|name|use|answer|this|that|it|here|there|is|we|i|you|he|she|they|what|why|how|in|on|at|for|from|to|a|an|the|my|our|and|but|so|because|which|or)\b/.test(t)) { pending = { amb: 1, text: H, at: Date.now() }; return ok('I heard <b>“' + esc(H.slice(0, 50)) + '”</b>. Did you mean <b>delete the last line</b>? <span class="h">You can also say “bold it”, “underline it”, or “type it” if those were your notes.</span>' + actions('Yes, delete it', 'No, type it'), 'Did you mean delete the last line? Say yes, or say type it.'); }
      if (T.planned && T.planned() && T.lastKind() === 'li') { var fp = T.fillPoint(planSlot, spoken(capCue(H))); planSlot = 0; if (fp) return ok('<b>Point filled in</b>' + (leftLine(T) || ' <span class="h">all the points are filled</span>')); }
      var said = spoken(capCue(H)), now2 = Date.now(), sameDoc = lastDict.n === T.count() && lastDict.n > 0, first = (norm(said).split(' ')[0] || '');
      if (dictKind === 'p' && !breakNext && !T.cursorOn() && said.indexOf('\n') < 0 && (longMode ? T.lastKind() === 'p' : sameDoc)) {
        /* a long answer: the next sentence of the same paragraph */
        if (longMode) { var apd = T.appendLast(said, 'sentence'); if (apd) { lastDict = { n: T.count(), at: now2 }; return ok('<b>Written</b> <span class="h">same paragraph · say “new paragraph” for the next</span>'); } }
        /* the speaker paused in the middle of a sentence and carried on with "and …", "because …", "which …" */
        else if (uttStart && lastDict.at && uttStart - lastDict.at < 3500 && CONNECT.test(first)) { var aps = T.appendLast(said, 'same'); if (aps) { lastDict = { n: T.count(), at: now2 }; return ok('<b>Written</b> <span class="h">carried on the same sentence</span>'); } }
      }
      if (longMode && breakNext === 'para' && T.count()) T.add('sp');
      breakNext = false;
      var kindNow = oneLi ? 'li' : dictKind; oneLi = false;
      addSpoken(T, kindNow, said); lastDict = { n: T.count(), at: Date.now() };
      return ok(kindNow === 'li' ? '<b>Point</b> added' : '<b>Written</b>');
    }
    return null;
  }

  /* Run one command. Returns true when something was done. viaWake: the sentence began with "Hey Knovo". */
  /* ---- one meaning, many ways of saying it ----
     English is spoken very differently from person to person, so commands are matched on meaning, not on one
     fixed sentence. polish() drops the polite and filler words round a command ("could you please … for me"),
     canon() turns common other words into the one the rules know, and the word lists below are shared by all. */
  var PRE = /^(?:(?:do one thing|one more thing|one thing|now what you do is|what you (?:do|have to do) is|what i want is|listen|look|see|ok listen|you have to|you need to|you should|you must|i want you to please|basically|actually|so basically|hey|hi|hello|ok|okay|so|well|now|um+|uh+|er+|erm|ah|oh|right|alright|all right|please|kindly|can you|could you|would you|will you|can u|could u|would u|would you mind|would you kindly|can we|could we|shall we|i want to|i want you to|i would like to|i would like you to|id like to|i d like to|i need to|i need you to|i wanna|i have to|i wish to|i am going to|im going to|i will|ill|we will|let us|lets|let me|you can|go ahead and|try to|time to|why dont you|do me a favou?r and|if you can|if possible|i think i want to|i think you should)\s+)+/;
  var POST = /(?:\s+(?:please|now|right now|for me|thanks|thank you|quickly|fast|if you can|if possible|would you|will you|okay|ok|mate|bro|buddy|sir|kindly|at once|immediately|then|already|again please|real quick))+$/;
  function polish(t) {
    var o = t, x;
    do { x = o;
      o = o.replace(PRE, '').replace(POST, '');
      /* the name itself, unless it is what is being asked for ("Knovo plans", "talk to Knovo") */
      o = o.replace(/^(?:knovo|novo) (?!plans?\b|plus\b|pro\b|free\b|chat\b|page\b|workspace\b|credits?\b|tutor\b|ai\b|is\b|can\b|does\b)/, '');
      if (!/\b(to|ask|with|open|message|the|for|about|at|is|use|using|on|in|my|show|see|what|whats) (knovo|novo)$/.test(o)) o = o.replace(/ (?:knovo|novo)$/, '');
    } while (o !== x && o);
    return o || t;
  }
  function canon(t) {
    return t.replace(/-/g, ' ').replace(/\bprev\b/g, 'previous').replace(/\bpastpapers?\b/g, 'past papers').replace(/\bwanna\b/g, 'want to').replace(/\bgonna\b/g, 'going to').replace(/\bgimme\b/g, 'give me').replace(/\blemme\b/g, 'let me').replace(/\b(pls|plz)\b/g, 'please')
      .replace(/\b(navy|dark blue|light blue|sky blue|royal blue)\b/g, 'blue').replace(/\b(crimson|maroon|scarlet|dark red)\b/g, 'red').replace(/\b(violet|lilac|indigo|lavender)\b/g, 'purple').replace(/\b(lime|dark green|light green|emerald)\b/g, 'green').replace(/\b(magenta|rose|hot pink)\b/g, 'pink').replace(/\b(amber|tangerine)\b/g, 'orange').replace(/\b(jet black|pitch black|charcoal)\b/g, 'black')
      .replace(/\s+/g, ' ').trim();
  }
  var YESW = 'yes|yeah|yea|yep|yup|ya|yah|aye|sure|sure thing|ok|okay|okey|kay|alright|all right|fine|of course|certainly|definitely|absolutely|totally|please|please do|go ahead|go on|go for it|do it|do that|do so|sounds good|sounds great|why not|correct|thats right|that is right|affirmative|confirm|confirmed|indeed|by all means|for sure|lets do it|let us do it|lets go|proceed|continue|carry on|thats fine|that is fine|good|great|cool|perfect|i do|i would|i want that|i want to|agreed|i agree|accept|approve|you bet|haan|ji haan|theek hai';
  var NOW = 'no|nope|nah|naw|nay|no thanks|no thank you|not now|not yet|not really|not today|later|maybe later|another time|cancel|cancel it|cancel that|never mind|nevermind|forget it|forget that|leave it|leave that|skip|skip it|skip that|dont|do not|dont do it|do not do it|stop|negative|no need|no way|pass|i dont want it|i dont want to|i do not want to|i dont|i wont|nothing|not interested|decline|nahi|nahin';
  var TAIL = '(?: (?:knovo|novo|thanks|thank you|then|sir|mate|bro|buddy|please|do it|go ahead))*';
  function isYes(t, loose) { t = String(t).replace(/[’']/g, ''); return new RegExp('^(?:' + YESW + ')(?: (?:' + YESW + '))*' + TAIL + (loose ? '\\b' : '$')).test(t); }
  function isNo(t, loose) { t = String(t).replace(/[’']/g, ''); return new RegExp('^(?:' + NOW + ')(?: (?:' + NOW + '))*' + TAIL + (loose ? '\\b' : '$')).test(t); }
  /* going back, closing, and the words for each place and tab */
  var BACKW = /^(?:(?:go|going|get|head|move|step|navigate|take me|bring me|send me) )?(?:back|backwards?|back (?:one|a) (?:step|page|screen)|back to (?:where i was|the (?:last|previous) (?:page|screen|one)|before))$|^(?:go |take me |bring me )?(?:to )?(?:the )?(?:previous|prior) (?:page|screen|one|place)$|^return$|^go return$|^(?:go|take me) back (?:please|again|there)$|^(?:exit|leave|quit|get out|get me out|let me out|escape|im done here|i am done here)(?: of)?(?: here| this| it| that| this page| the page)?$/;
  var CLOSEW = /^(?:close|shut|dismiss|hide|cancel|remove|get rid of|put away|minimi[sz]e)(?: (?:it|this|that|the (?:window|popup|pop up|panel|box|sheet|menu|page|viewer|paper|pdf|tab)|this (?:window|popup|panel|box|page)|everything|all))?$|^(?:never ?mind|forget it|close down|shut it|x)$/;
  var PAPERW = /past ?papers?|\bpapers?\b|topicals?|question papers?|exam papers?|old papers?|previous (?:year )?papers?|yearly papers?|\bqps?\b/;
  var CARDW = /flash ?cards?|\bcards\b|revision cards?|memory cards?|quiz cards?/;
  var NOTEW = /\bnotes?\b|\bsummary\b|\bsummaries\b|study material|reading material|\btheory\b|\bcontent\b/;
  var PRACW = /practi[cs]e|worksheets?|questions?|exercises?|problems?|drills?|question bank|\blibrary\b/;
  var PLACES = [
    [/\binvite\b|\brefer(ral)?\b/, '#invite', 'Invite friends'],
    [/\b(profile|avatar) (frames?|decorations?|borders?)\b|\bframes?\b|\bdecorations?\b/, '#frames', 'Profile frames'],
    [/^(?!.*mistake boss).*\bboss(es)?( fight| battle| raid)?\b/, '#boss', 'the Monthly boss'],
    [/\bduels?\b|\b1 ?(v|vs|versus) ?1\b|\bone (on|v|versus) one\b/, '#duel', '1v1 duels'],
    [/\barena\b/, '#arena', 'the Arena'],
    [/\buniverse\b|\bmy (worlds|planets)\b/, '#universe', 'the Universe'],
    [/study hall|\bhall\b/, '#hall', 'the Study hall'],
    [/^(?!.*(buy|store|course|paid)).*(\bmy class(es)?\b|\bclass (page|area|room|rooms|messages?)\b|\bclassrooms?\b)/, '#classes', 'your class'],
    [/\bfriends?\b(?! (group|squad))/, '#friends', 'Friends'],
    [/\bexaminer\b|mark (a )?sample answer/, '#examiner', 'You are the examiner'],
    [/formulae?s? (sheets?|page|area)|\bformulas\b|\bformulae\b/, '#formulas', 'Formula sheets'],
    [/revision kits?|recall cards|\bkits?\b/, '#kit', 'Revision kits'],
    [/tests? (and |n )?(work)?sheets?\b|\bmy tests\b|(community|student) tests/, '#community', 'Tests and sheets'],
    [/\bmy week\b|week(ly)? report/, '#week', 'My week'],
    [/weak(est)? (topics?|areas?|spots?|points?)/, '#insights', 'your weak topics'],
    [/\breminders?\b/, '#remind', 'Reminders'],
    [/\bmy recordings?\b|recording notes|notes from (a |my |the )?(recording|lecture|lesson|audio)|record (my|the|this|a) (lesson|lecture|class|teacher|professor|sir|miss)|upload (a |an |my )?(recording|audio|lecture)|lecture notes|audio notes|voice notes|\brecordings?\b|\brecorder\b/, '#study-recordings', 'Recordings in your Study area'],
    [/\bmy (own )?notes\b|(write|make|create|start|type) (my |some |new |own )*notes|new notes|my note ?book|notes i (wrote|made)|own notes/, '#study-notes', 'the Workspace in your Study area'],
    [/\bmy experiments?\b|(create|make|design|build|new) (an |my own |my |a )?(experiment|practical)|own experiments?|experiment (maker|builder|creator)/, '#study-experiments', 'Experiments in your Study area'],
    [/study (area|space|room|zone|corner|section|place)|my (space|area|stuff|things|work)/, '#study', 'the Study area'],
    [/basket|\bcart\b|\bbag\b|trolley|my orders?|what i (am buying|picked|added)/, '#store-basket', 'your basket'],
    [/revision (books?|packs?|guides?)|study notes|paid notes|study books?|guide ?books?/, '#store-notes', 'Revision books'],
    [/knovo plans?|credits?|subscription|subscribe|upgrade|premium|knovo (pro|plus)|go (pro|premium)|top ?up|pricing|prices?|membership|buy (more )?credits/, '#store-knovo', 'Knovo plans'],
    [/classrooms?|\bclasses\b|teachers?|tutors? (list|page)|live class/, '#store-classrooms', 'Classrooms'],
    [/\b(store|shop|market|marketplace|shopping)\b|things to buy|buy (something|stuff)/, '#store', 'the Store'],
    [PAPERW, '#papers', 'Past papers'],
    [/dashboard|my progress|progress|my stats|statistics|\bstats\b|performance|my (streak|xp|level|points|score|scores|results|achievements|badges)|how am i doing|achievements?|badges?/, '#dashboard', 'your dashboard'],
    [/\b(plan|planner|schedule|timetable|calendar|routine)\b|exam dates?|study plan|revision plan|countdown/, '#plan', 'your study plan'],
    [/technique|exam (tips|skills|advice|strategy)|command words|how to answer|answering (questions|technique)/, '#technique', 'Exam technique'],
    [/mistakes?|errors?|wrong answers?|what i got wrong|error (log|book)/, '#mistakes', 'your Mistakes notebook'],
    [/leader ?board|\branks?\b|rankings?|score ?board|top students|\bleague\b|standings|positions?|who is (first|top|winning)/, '#ranks', 'the leaderboard'],
    [/(squad|team|group) chat|chat (with|in) (my |the )?(squad|team|group)|(message|talk to|text) my (squad|team)/, '#squad', 'your squad chat'],
    [/\bsquads?\b|\bteams?\b|study groups?|my (group|friend group|team)/, '#squad', 'your squad'],
    [/\babout\b|about (us|eduverse|this site)|who (made|built|runs) (this|eduverse)|contact/, '#about', 'About EduVerse'],
    [/subjects?|qualifications?|courses?|\bboards?\b|\blevels?\b|all subjects|choose (a |my )?subject|change (my )?subject/, '#qualifications', 'the subjects'],
    [/\bhome\b|home ?page|start page|main page|front page|landing page|first page|main screen|the beginning/, '#home', 'the home page'],
    [/knovo( chat| workspace| page)?$|\bchat\b|\bai\b|\btutor\b|assistant|chat ?bot|\bbot\b|talk to knovo|ask knovo$|message knovo/, '#knovo', 'Knovo']
  ];
  /* A typed message that only asks to be taken somewhere ("open the boss", "take me to my class") is carried out like the
     spoken command; anything else is left for Knovo to answer. */
  function typed(raw) {
    var t = canon(polish(norm(String(raw || ''))));
    var m = /^(?:(?:hey )?(?:knovo|novo) )?(?:please )?(?:(?:can|could|will) you )?(?:please )?(?:take me|lead me|send me|bring me|go|open|show me|show|navigate me|navigate|head|jump|switch|where is|where are|where s)(?: back)?(?: to| into)?(?: (?:the|my|a|an))? (.+?)(?: (?:page|area|section|screen|tab))?(?: please)?$/.exec(t);
    if (!m || !ST.profile) return false;
    var what = m[1], words = what.split(' ').length;
    if (words > 6 || /^(how|why|what|that|if|example|examples|answer|working)\b/.test(what)) return false;
    var known = PLACES.some(function (p) { return p[0].test(t); }) || /\b(labs?|mocks?|experiments?|profile|settings|revision (books?|notes|guide))\b/.test(what) || (words <= 5 && findSubject(t));
    return known ? run(raw) !== false : false;
  }
  function run(raw, viaWake, conv) {
    var heard = String(raw || '').trim(), tq = norm(heard), t = canon(polish(tq));
    if (!t) return false;
    /* a real question ("how does the heart pump blood round the body") must not be mistaken for "open …" just
       because it has a word like experiment or notes in it */
    var longQ = /^(what|whats|why|how|who|whom|whose|when|is|are|was|were|does|do|did|should|would|will|explain|define|describe|compare|discuss|evaluate|difference|differentiate between|tell me (about|why|how|what)|teach me|help me understand|i dont understand|i do not understand)\b/.test(tq.replace(/[’']/g, '')) && tq.split(' ').length >= 3 && !/\b(open|go to|take me|show me|bring up|navigate|start|launch|switch to|my|page \d|chapter \d|section \d|lesson \d|unit \d|topic \d)\b/.test(tq) && !/^(what|which) (page|chapter|section)\b/.test(tq) && !/^(how am i doing|how am i getting on|who is (first|top|winning|leading|ahead))\b/.test(tq);
    if (!ST.profile) { done(heard, 'Sign in first, then voice control works.', 'Please sign in first.'); return false; }
    var m;
    /* "speak in Spanish", "reply in French", "speak English" */
    if (!(dict && !viaWake) && EV.klangRequest) {
      var lr = EV.klangRequest(heard);
      if (lr) {
        if (lr.say && !P.speak) set('speak', 1);
        if (lr.content || (lr.about && wantCommand && lastQA && Date.now() - lastQA.at < 180000)) { EV.setKlang(lr.lang, { say: lr.say }); askAI(heard, heard, true); return true; }
        var sw = EV.klangSwitch(lr); pending = null; thinking = false; askSeq++;
        done(heard, sw.html, ''); say(sw.speak, false, false, sw.speakLang);
        return true;
      }
    }
    var kl = klang(), tb = tq.replace(/[’']/g, '');
    /* "goodbye", "that's all", "stop": the conversation ends, whatever was offered just before */
    if (wantCommand && !dict && (!pending || pending.more) && /^(?:(?:ok|okay) )?(?:thats all|that is all|goodbye|good bye|bye|bye bye|stop|stop now|end conversation)(?: (?:for now|knovo|novo|thanks|thank you))*$/.test(tb)) {
      pending = null; var byeW = /bye|all/.test(tb); done(heard, byeW ? '<b>Goodbye.</b>' : '<b>Okay.</b>', byeW ? 'Goodbye.' : ''); setTimeout(endCommand, 600); return true; }
    if (kl !== 'en' && wantCommand && !dict) {
      if (ENDW[kl] && ENDW[kl].indexOf(tq) >= 0) { done(heard, '<b>Okay.</b>', ''); setTimeout(endCommand, 600); return true; }
      /* in another language only clear English commands are taken as commands; everything else is for Knovo */
      if (conv && (!pending || pending.more) && !ENCMD.test(t)) { askAI(heard, heard, false); return true; }
    }
    if (pending && pending.buy && Date.now() - pending.at < 45000) {
      if (isYes(tq) || /^(add|add it|add that|add this|add (it|that|this) to (my|the) (basket|cart|bag|order)|put (it|that|this) in (my|the) (basket|cart|bag)|buy|buy it|buy that|buy this|i want it|i want that|i will take it|ill take it|take it|get it|get that|purchase|purchase it|order it|i will buy it|ill buy it|basket|into the basket)$/.test(t)) { var bi = pending.buy; pending = null; addToBasket(bi); done(heard, '🛒 <b>Added to your basket:</b> ' + esc(bi.t) + ' · ' + EV.money(bi.usd) + '. Checkout opens at launch; your basket is saved.', 'Added to your basket.'); return true; }
      if (isNo(tq) || /^(dont add it|do not add it|dont buy|too expensive|i will think about it|ill think about it|maybe)$/.test(t.replace(/[’']/g, ''))) { pending = null; done(heard, '<b>Okay.</b> Nothing was added.', ''); return true; }
    }
    if (pending && pending.note && Date.now() - pending.at < 60000) { /* the words for the sticky note that was just asked for */
      var Tn = EV.wsTypist, pn = pending; pending = null;
      if (isNo(tq) || /^(cancel|cancel it|never ?mind|forget it|no note|leave it|stop|nothing)$/.test(t)) { done(heard, '<b>Okay,</b> no sticky note.', ''); return true; }
      if (Tn && Tn.ready()) { Tn.note(spoken(heard), pn.side); done(heard, '<b>Sticky note</b> added' + (pn.side ? ' beside those lines' : ''), ''); return true; }
    }
    if (pending && pending.title) { /* the title of the notes that were just opened */
      var Tt = EV.wsTypist, tn3 = norm(heard.replace(/[’']/g, ''));
      if (Date.now() - pending.at > 120000 || !Tt || !Tt.ready()) pending = null;
      else if (/^(no title|no|nope|skip|skip it|none|nothing|without (a )?title|no need|leave it|later|not now|no thanks|no thank you|dont|i dont want (a |any )?title|untitled|no heading)$/.test(tn3)) { pending = null; done(heard, '<b>No title.</b> Just speak and I will write.', ''); return true; }
      else if (BACKW.test(t) || /^(close|exit|quit|stop|stop writing|cancel|help|done|never ?mind|forget it)\b/.test(tn3) || tn3.split(' ').length > 14 || /^(open|start|create|make) (a |the )?(new|another|fresh)\b/.test(tn3)) pending = null; /* not a title: handled as usual */
      else { pending = null; var tt2 = setTitle(Tt, heard); if (tt2) { done(heard, '<b>Title written:</b> “' + esc(tt2) + '”. Now just speak and I will write. <span class="h">“Change the title to …” if it is not right.</span>', ''); return true; } }
    }
    if (pending && pending.resume) { /* "Shall I carry on typing?" */
      var tn4 = norm(heard.replace(/[’']/g, ''));
      if (Date.now() - pending.at > 45000) pending = null;
      else if (isYes(tn4, 1) || /^(carry on|continue|go on|resume|start|keep going|please do|do it|open it|open them|type|write)\b/.test(tn4)) { pending = null; if (!resumeTypist(heard)) done(heard, 'I could not open those notes again. They are in <b>Study area → Workspace</b>.', ''); return true; }
      else if (isNo(tn4, 1)) { pending = null; done(heard, '<b>Okay.</b> Your notes are saved. Say <b>“carry on writing”</b> if you want them back.', ''); return true; }
      else pending = null;
    }
    if (pending && pending.amb && Date.now() - pending.at < 30000) { /* a short sentence that was probably a misheard instruction */
      var Ta = EV.wsTypist, pa = pending; pending = null;
      if (Ta && Ta.ready()) {
        if (isYes(tq, 1) || /^(delete|remove|erase|rub out|cut)( it| that| the line| this line)?$/.test(t)) { var ua = Ta.undo(); done(heard, ua ? '<b>Removed:</b> “' + esc(String(ua).slice(0, 60)) + '”. Say <b>“put it back”</b> if that was a mistake.' : 'There is nothing to remove.', ''); return true; }
        if (/^(bold|underline|highlight|italic|italics)( it| that)?$/.test(t)) { var st1 = /bold/.test(t) ? { bold: true } : /under/.test(t) ? { underline: true } : /ital/.test(t) ? { italic: true } : { hl: 'yellow' }; Ta.styleLast(st1, 'last'); done(heard, '<b>Done.</b>', ''); return true; }
        if (/^(type it|write it|type that|write that|its a sentence|it is a sentence|a sentence|sentence|write it down|no type it|no write it|keep it)$/.test(t.replace(/[’']/g, ''))) { addSpoken(Ta, dictKind, spoken(pa.text)); done(heard, '<b>Written:</b> “' + esc(pa.text.slice(0, 60)) + '”', ''); return true; }
        if (isNo(tq, 1)) { done(heard, '<b>Okay,</b> nothing changed.', ''); return true; }
      }
    }
    if (pending && pending.del && Date.now() - pending.at < 30000) { /* "Delete the last line?" */
      var Td = EV.wsTypist; pending = null;
      if (isYes(tq, 1) || /^(delete|remove|erase|rub out)( it| that| the last line| the last one)?$/.test(t)) { var u2 = Td && Td.ready() && Td.undo(); done(heard, u2 ? '<b>Removed:</b> “' + esc(String(u2).slice(0, 60)) + '”. Say <b>“put it back”</b> if that was a mistake.' : 'There is nothing to remove.', ''); return true; }
      if (isNo(tq, 1)) { done(heard, '<b>Okay,</b> kept.', ''); return true; }
    }
    if (pending && pending.typist && Date.now() - pending.at < 45000) {
      var tn = norm(heard.replace(/[’']/g, ''));
      if (isNo(tn, 1) || /^(i will|ill|i can|let me) (write|type)|^i (dont|do not) need|^by myself|^myself$/.test(tn)) { pending = null; done(heard, '<b>Okay.</b> Say <b>“start writing”</b> whenever you want me to type.', ''); return true; }
      if (isYes(tn, 1) || /^(start|begin|type|write|typist)\b|\bbe my (typist|scribe|writer|secretary|note taker)\b|\b(type|write) (for me|it|them|it down|it all down|everything)\b|\btake (notes|dictation)\b/.test(tn)) { pending = null; typistOn(heard); return true; }
    }
    var askingTypist = !!(pending && pending.typist && Date.now() - pending.at < 45000);
    if (askingTypist) { /* another sentence is not an answer: the question stays open */ }
    else if (pending && !pending.buy && !pending.typist && Date.now() - pending.at < 30000) {
      if ((isYes(tq) || /^(ask|ask it|ask that|ask knovo|ask novo|ask him|ask her|ask the ai|ask the tutor|send|send it|more|more please|tell me more|ask for more|give me more|more detail|more details|in detail|in more detail|explain more|explain it more|explain further|go deeper|elaborate|expand|expand on that|full answer|the full answer|full working|the full working|full explanation|the whole answer|in chat|open in chat|open it in chat|full answer in chat|show (me )?(the )?(full )?(answer|working|explanation)|keep going)$/.test(t)) && (!pending.more || /ask|more|full|chat|detail|deeper|elaborate|expand|explain|working|answer|whole|keep going/.test(t))) { var pq = pending.q; pending = null; sendAI(pq); done(heard, '<b>Asking Knovo</b> (1 credit)', 'Let me think.'); return true; }
      if (isNo(tq) || /^(thanks|thank you|thanks a lot|thank you very much|ok|okay|got it|i got it|i see|understood|i understand|makes sense|that makes sense|thats enough|that is enough|enough|thats all|that is all|all good|im good|i am good|clear|that is clear|thats clear|nice|great|good|cool)$/.test(norm(heard.replace(/[’']/g, '')))) { pending = null; done(heard, '<b>Okay.</b> Nothing was sent.', ''); return true; }
    } else pending = null;
    /* "quiz me out loud", "start a talk quiz", "viva", "oral test": Knovo asks, you answer by voice */
    if (!dict && /^(?:(?:please )?(?:start|begin|open|do|give me|run|have) (?:a |an |the |my )?)?(?:talk quiz|talking quiz|spoken quiz|voice quiz|oral quiz|oral test|oral exam|viva|viva voce)\b|^quiz me (?:out loud|aloud|by voice|with my voice|orally)\b|^(?:test|ask|question) me (?:out loud|aloud|orally|by voice)\b|^let'?s (?:do|have) (?:a |an )?(?:talk quiz|oral quiz|viva)\b/.test(t)) {
      if (EV.talkQuiz) { EV.talkQuiz.open(); done(heard, '<b>Opening</b> the Talk quiz. Pick a subject and I will ask you questions out loud.', 'Pick a subject and I will ask you questions out loud.'); return true; } }
    if (/^(help|help me|i need help|commands?|command list|list (of )?commands|show (me )?(the )?commands|options|instructions|guide|guide me|tutorial|how (do|does|can) (i|this|it|you) (use|work|talk)( (you|this|it|to you))?|how to use (you|this|voice))$|what can (i|you|we) (say|do|ask)|what do you do|what are (the|your) commands|what (do|should|can) i say/.test(t) || (dict && /^(typist|typing|writing|dictation) (help|commands)$/.test(t))) { var hp = dict || (EV.wsTypist && EV.wsTypist.ready() && EV.wsHasPaper && !EV.wsHasPaper()) ? TYHELP : HELP; if (wantCommand) paintTalk(hp); else bubble(hp, 20000); say(dict ? '' : 'Here are some things you can say.'); return true; }
    if (/^(test|try|check|practi[cs]e|teach|train|learn) (the |my |your |you )?(wake ?word|hey knovo|hey novo|voice|my voice|name|mic|microphone)( test)?$|^(wake ?word|voice|mic|microphone) test$|^(teach|train) (you|knovo) my voice$|^learn my voice$|how (do|should|can) (i|you|we) (say|pronounce) (your name|knovo|the name|it)|how is (knovo|your name|it) (said|pronounced)|what is your name|whats your name/.test(t.replace(/[’']/g, ''))) { openCoach(); return true; }
    if (/(stop|turn off|switch off|disable|deactivate|shut off|kill|end) (listening|voice|the voice|voice control|voice mode|voice commands|the mic|the microphone|your mic|your microphone|yourself)|^stop listening|^(mic|microphone|voice|voice control) off$|^(dont|do not) listen( to me| anymore| any more)?$/.test(t)) { set('on', 0); done(heard, 'Voice control is <b>off</b>. Turn it on again in ☰ → Profile & settings.', 'Voice control is off.'); return true; }
    if (/^(dont|do not|stop|quit|no more) (speak|talk|read|say|reply|answer)(ing)?( to me| back| aloud| out loud| it out| anything)?$|^(be|stay|keep|remain) (quiet|silent|silence)$|^(silent|quiet|text only|no sound) mode$|^no (voice|talking|speaking|sound|audio)$|^(shush|shh+|hush|silence|quiet|shut up|zip it|text only|sound off|voice off|audio off|turn (your |the )?(sound|voice|audio) off|turn off (your |the )?(sound|voice|audio)|mute (your )?(voice|sound))$/.test(norm(heard.replace(/[’']/g, '')))) { set('speak', 0); done(heard, '<b>Okay, I will not speak.</b> I still listen and show what I do here.', ''); return true; }
    if (!(dict && /^(the )?(answer|ans)$/.test(t)) && /^(you can |please |start )?(speak|talk|speaking|talking|reply|answer)( again| to me| now| aloud| out loud| up)?$|^(voice|speaking|sound|audio) (back )?on$|^(turn (your |the )?(sound|voice|audio) on|turn on (your |the )?(sound|voice|audio)|unmute (your )?(voice|sound)|read (it|them|things) (out|aloud|out loud)|say it (aloud|out loud)|speak (to me|up))$/.test(t)) { set('speak', 1); done(heard, '<b>Speaking is on.</b>', 'I am speaking again.'); return true; }
    if (EV.wsIsOpen && EV.wsIsOpen() && !(dict && !viaWake)) { var spm0 = sheetPage(t, false); if (spm0) { done(heard, spm0, ''); return true; } }
    if (EV.wsIsOpen && EV.wsIsOpen() && !(dict && !viaWake) && wsVoice(t, heard)) return true;
    /* "open a new workspace", "new notes called photosynthesis" */
    var nw = /^(?:please |can you |could you |now |ok |okay |and |then )*(?:(?:open|start|create|make|give me|i want|i need|begin|take|get|open up|bring|show me|show|let us start|lets start|let s start|take me to|go to)(?: me)? )?(?:a |an |the |one |my )?(?:new|fresh|another|brand new|clean|new blank|blank new|new empty|blank|empty|next|different|separate) (?:notes )?(?:workspace|work space|workspaces|notes|note ?pad|notebook|notes page|page of notes|document|notes file|sheet of notes|set of notes|blank notes)(?: (?:called|titled|named|with (?:the )?title|about|on|for|title|and call it|and title it) (.+))?$/.exec(t.replace(/[’']/g, ' ').replace(/\s+/g, ' '));
    if (nw && ST.profile && !document.body.classList.contains('inMock')) { var ntitle = nw[1] ? heard.replace(/^.*?\b(?:called|titled|named|with (?:the )?title|about|on|for|title|and call it|and title it)\s+/i, '') : ''; if (newNotes(heard, ntitle)) return true; }
    /* "carry on writing", "back to my notes": the typist again, where it stopped */
    if (!dict && /^(?:please |ok |okay |now |lets |let us |let s )*(?:(?:carry on|continue|resume|keep|go on with|get back to|go back to|back to|return to|restart)(?: with)? (?:writing|typing|the typing|the writing|my notes|the notes|taking notes|the typist|dictation|(?:from )?where (?:we|i|you) (?:stopped|left off|left|were|was))|resume|continue|carry on|(?:open|show|bring back|reopen|go to) (?:my |the )?(?:last|previous|same) notes(?: again)?|(?:typist|typing|writing) (?:back )?on(?: again)?|(?:start|be) (?:my )?typist again|(?:turn|switch) (?:the )?typist (?:back )?on|where (?:was i|were we))(?: please| again)?$/.test(t.replace(/[’']/g, ' ').replace(/\s+/g, ' '))) {
      if (resFresh() && resumeTypist(heard)) return true;
      if (EV.wsTypist && EV.wsTypist.ready() && EV.wsHasPaper && !EV.wsHasPaper()) { typistOn(heard); return true; }
    }
    var notesOnly = /\b(just|only|simply)\b.*\bnotes?\b|\bnotes? only\b|\b(make|making|write|writing|take|taking|type|typing|jot|jotting|do|doing|prepare|preparing|create|creating) (my |some |the |own |a few |new )*notes\b|\bblank\b|\bempty (page|sheet)\b|\btypist\b|\bnote ?pad\b/.test(t);
    if (/\bworkspace\b|\bwork ?space\b|\bworking (area|space)\b|\bwork area\b|\bstudy (desk|workspace)\b|\bside by side\b|\bsplit (screen|view)\b|\bnext to (each other|the tools|my notes)\b|\b(beside|alongside) (the tools|my notes)\b/.test(t) || (notesOnly && /^(i am |im |i m |i will be |i will |let me |i want to |i need to |time to )?(just |only |simply )?(be )?(make|making|write|writing|take|taking|type|typing|jot|jotting|do|doing|prepare|preparing|create|creating) (down )?(my |some |the |own |a few |new )*notes( only| now| here)?$|^(just|only) (my )?notes$|^notes only$|^(open |give me |i need )?(a |my )?(note ?pad|blank page|blank sheet|empty page)$/.test(t))) {
      if (/\b(close|exit|leave|quit|shut|hide|dismiss|end|get out of|out of)\b/.test(t)) { noteRes('ws'); dict = false; EV.closeWorkspace && EV.closeWorkspace(); done(heard, '<b>Workspace closed</b>', ''); return true; }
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
    if (EV.wsIsOpen && EV.wsIsOpen()) { var spm2 = sheetPage(t, dict); if (spm2) { done(heard, spm2, ''); return true; } } /* "previous page" turns the page; only "go back" closes the notes */
    if (EV.wsIsOpen && EV.wsIsOpen() && (BACKW.test(t) || /^(close|shut|exit|quit|leave)( (it|this|the workspace|workspace|the work ?space|this workspace|the notes|my notes))?$/.test(t))) { closeTop(); done(heard, '<b>Workspace closed.</b> You are back on ' + esc(where()), ''); return true; }
    var ty = typist(t, heard, viaWake); if (ty !== null) return ty;
    if (/\b(sign|log) ?(me )?(out|off)\b|\blogout\b|\bsignout\b|\blogoff\b|\bsign off\b|\b(switch|change) (my )?(account|user)\b|\bleave my account\b/.test(t)) { done(heard, '<b>Signing you out…</b>', 'Signing you out.'); setTimeout(function () { EV.closeDrawer && EV.closeDrawer(); EV.closeWorkspace && EV.wsIsOpen && EV.wsIsOpen() && EV.closeWorkspace(); EV.signOut(); }, 500); return true; }
    if (wantCommand && (/^(mute|mute yourself|be quiet|stop talking|go to sleep|sleep|rest|take a break|that is all|thats all|that will be all|that would be all|nothing else|no more|im done|i am done|done|finished|im finished|thank you|thanks|thanks a lot|bye|bye bye|goodbye|good bye|see you|see you later|later|end|end it|end conversation|stop|stop now|dismiss|you can go|go away|leave me|enough)( knovo| novo)?$/.test(t))) {
      var bye2 = /bye|all|see you/.test(tb); done(heard, bye2 ? '<b>Goodbye.</b>' : '<b>Okay.</b>', bye2 ? 'Goodbye.' : ''); setTimeout(endCommand, 600); return true; }
    if (BACKW.test(t)) { if (closeTop()) { done(heard, '<b>Closed.</b> You are back on ' + esc(where()), ''); return true; } history.back(); done(heard, '<b>Going back</b>', ''); return true; }
    if (/\b(scroll|page|move|go|slide|swipe|pan|roll)( the page| it| this)?( a (bit|little)| further| more)? (down|up|downwards?|upwards?|lower|higher)\b|^(down|up|lower|higher|further down|further up|keep going|keep scrolling|more|next bit|read on|carry on down)$|^(scroll|keep scrolling)$/.test(t) && !/\b(top|bottom)\b/.test(t)) { window.scrollBy({ top: (/\b(up|upwards?|higher)\b/.test(t) ? -1 : 1) * innerHeight * .8, behavior: 'smooth' }); done(heard, '<b>Scrolling</b>', ''); return true; }
    if (/\b(top|bottom)( of (the |this )?(page|screen|list))?$|\b(start|beginning|end) of (the |this )?(page|screen|list)$|^(all the way|right|scroll all the way) (up|down)$|^(to the |go to the |scroll to the |jump to the |back to the )(very )?(top|bottom|start|beginning|end)$/.test(t) && /top|bottom|start|beginning|end|all the way|right (up|down)/.test(t) && t.split(' ').length <= 7 && !/\b(writing|typing|notes|dictation|recording|mock|test|exam|lesson|bullets?|bold)\b/.test(t)) { window.scrollTo({ top: /bottom|\bend\b|down/.test(t) ? document.documentElement.scrollHeight : 0, behavior: 'smooth' }); done(heard, '<b>Moved</b>', ''); return true; }
    if (CLOSEW.test(t)) { if (!closeTop()) closeThings(); done(heard, '<b>Closed</b>', ''); return true; }
    if (!longQ && /\bcalculator\b|\bcalc\b|\bcalculating machine\b/.test(t)) { if (/close|hide/.test(t)) window.postMessage({ type: 'ev-calc-close' }, '*'); else if (window.EVTools) window.EVTools.calc(); done(heard, '<b>' + (/close|hide/.test(t) ? 'Closing' : 'Opening') + ' the calculator</b>', ''); return true; }
    if (!longQ && /\b(settings?|my profile|profile|preferences|options|my account|account settings|configuration|control panel)\b/.test(t) && !/store|plan|bullet|note|write|frame|decorat/.test(t)) { if (EV.settings) EV.settings.open(); done(heard, '<b>Opening your profile and settings</b>', 'Here are your settings.'); return true; }
    if (!longQ && /\b(menu|side ?bar|drawer)\b/.test(t) && !/store|plan|bullet|note|write/.test(t)) { EV.openDrawer && EV.openDrawer(); done(heard, '<b>Opening the menu</b>', ''); return true; }

    if (/where am i|which page|what page|where are we|what is this page|what am i (looking at|on)|which (screen|section|place) (is this|am i)|current (page|location|screen)|where is this|tell me where i am/.test(t)) { var w0 = where(); done(heard, 'You are on <b>' + esc(w0) + '</b>', 'You are on ' + w0.replace(/[“”]/g, '') + '.'); return true; }
    if (EV.wsIsOpen && EV.wsIsOpen() && /\b(box|highlighter|highlight tool|normal view)\b/.test(t) && /\b(use|draw|open|give|switch|want|show|start|the|a)\b/.test(t)) { var mk = /normal/.test(t) ? 'view' : /box/.test(t) ? 'box' : 'hl'; EV.wsMark(mk); done(heard, mk === 'view' ? '<b>Back to the normal view</b>' : '<b>' + (mk === 'box' ? 'Box' : 'Highlighter') + ' is ready.</b> Mark the part, then say “what does this mean”.', mk === 'view' ? '' : 'Mark the part you mean.'); return true; }
    /* "what does this mean": the marked part of a paper, or the selected text, goes to Knovo */
    if (/what (does|do|is|are) (this|that|it|these|those)( mean| word mean| say| part mean| bit mean)?$|what (does|do) (this|that|it|these) (word|part|bit|sentence|line|paragraph|question|diagram|term)s? mean|(explain|clarify|describe|interpret|break down|unpack|elaborate on|tell me about|help me with|help me understand|i dont understand|i do not understand|meaning of) (this|that|it|these|the highlighted|the selected|the marked|the boxed|what i (selected|highlighted|marked|boxed))( part| bit| word| sentence| line| question| paragraph)?$|(define|summari[sz]e|simplify|translate|shorten|rephrase|paraphrase) (this|that|it|these)( part| bit| word| sentence| line| paragraph)?( for me)?$/.test(t)) {
      var verb = /summari[sz]e/.test(t) ? 'Summarise this' : /simplify/.test(t) ? 'Explain this in simpler words' : /translate/.test(t) ? 'Explain what this means in simple English' : 'Explain what this means, simply, for my exam';
      if (EV.wsAskMarked && EV.wsAskMarked(verb + '.')) { done(heard, '<b>Asking Knovo</b> about the part you marked', 'Let me look at that.'); return true; }
      var sel = selection();
      if (!sel && EV.wsIsOpen && EV.wsIsOpen()) { EV.wsMark('box'); done(heard, 'Draw a <b>box</b> round the part of the paper you mean, then ask again.', 'Draw a box round the part you mean, then ask me again.'); return false; }
      if (!sel) { done(heard, 'Select (highlight) the words first, then ask again.', 'Highlight the words first, then ask me again.'); return false; }
      askAI(heard, verb + ': “' + sel.slice(0, 1400) + '”', true, 'about what you highlighted'); return true;
    }

    if (/^(check ?out|pay|pay now|pay for it|buy now|buy everything|purchase|purchase now|make (the |a )?payment|proceed to (payment|checkout)|complete (my |the )?(order|purchase)|place (my |the )?order|take my money|finish buying)$/.test(t)) { go('#store-basket'); done(heard, 'EduVerse does not take payments yet. Your basket is saved and <b>checkout opens at launch</b>.', 'Checkout opens at launch. Your basket is saved.'); return true; }
    /* a revision book (paid): open it if the account has it, otherwise the Store first */
    var nj = !longQ && noteJump(t, heard); if (nj) return true;
    if (!longQ && /revision (book|notes|guide)|study (book|guide)|paid notes|cheat ?sheets? book|guide ?book|\btext ?book\b/.test(t)) {
      var bk = findBook(t);
      if (bk) {
        var bp = bookPath(bk);
        if (bp && EV.openWorkspace) { EV.openWorkspace(bp, bk.it.t + ' · revision book'); done(heard, '<b>Opening</b> your ' + esc(bk.it.t) + ' revision book', 'Opening your ' + bk.it.t + ' revision book.'); return true; }
        return offerBuy(heard, bk, '#store-notes', '<b>The ' + esc(bk.it.t) + ' revision book is paid</b> (' + EV.money(bk.usd) + ', ' + esc(bk.pack.short) + '). I have opened it in the Store.', 'That revision book is paid. It costs ' + String(bk.usd) + ' dollars. Shall I add it to your basket?');
      }
      go('#store-notes'); done(heard, '<b>Opening</b> Revision books in the Store', 'Here are the revision books.'); return true;
    }
    t = t.replace(/\b(my|our) (stats|statistics)\b/g, 'my progress');
    var o = findSubject(t);
    /* "open the notes", "past papers", "flashcards" with no subject named: the subject the student is already in */
    if (!o && EV.route && EV.route.o && (PAPERW.test(t) || CARDW.test(t) || NOTEW.test(t) || /\b(practi[cs]e|worksheets?|exercises?|question bank|topics?|syllabus|classroom|mocks?|technique|formulas?|formulae|overview)\b/.test(t))) o = EV.route.o;
    var name = o ? o.s.name + ' ' + String(o.s.code).split(' ')[0] : '';
    /* mocks */
    if (!longQ && /\bmocks?\b|timed (paper|test|exam)|sit (a|an|the|my) (paper|exam|test)|practice (exam|test)|exam (practice|simulation|mode)|(take|start|do|begin|attempt|give) (a|an|the|my) (test|exam|paper)\b|test me\b|examine me/.test(t)) {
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
    if (!longQ && /\b(labs?|laboratory|experiments?|practicals?|simulations?|sims?|virtual lab)\b/.test(t) && !/\bmy (own )?(experiments?|practicals?)\b|\bown experiments?\b|\b(create|make|design|build|new) (an |my own |my |a )?(experiment|practical)\b|experiment (maker|builder|creator)/.test(t)) {
      var lab = findLab(t);
      if (lab) { go('#lab-open-' + lab.id + '-a'); done(heard, '<b>Opening the experiment:</b> ' + esc(lab.t), 'Opening ' + lab.t + '.'); return true; }
      go('#lab'); done(heard, '<b>Opening Labs</b>', 'Opening the labs.'); return true;
    }
    /* a subject page */
    if (o && !longQ) {
      if (PAPERW.test(t) && !papersOpen()) return offerBuy(heard, EV.STORE_PLANS.filter(function (x) { return x.id === 'plan:papers1'; })[0], '#store-knovo', '<b>Past papers are a paid area.</b> The One-Subject Papers plan (' + EV.money(8) + ') opens every paid paper of one subject, for example ' + esc(o.s.name) + '. I have opened the Store.', 'Past papers are a paid area. I have opened the Store. Shall I add the one subject papers plan to your basket?');
      var tab = PAPERW.test(t) ? 'papers' : CARDW.test(t) ? 'cards' : NOTEW.test(t) ? 'notes' : PRACW.test(t) ? 'library' : /\btopics?\b|\bsyllabus\b|topic list|chapter list/.test(t) ? 'topics' : /technique|exam (tips|skills)|command words|how to answer/.test(t) ? 'technique' : /classroom|\bclass\b|\bteacher\b/.test(t) ? 'classroom' : /\btools?\b|formulas?|formulae|formula sheet|equations?/.test(t) ? 'tools' : 'overview';
      go('#' + tab + '-' + o.slug);
      var lbl = { papers: 'past papers', cards: 'flashcards', notes: 'notes', library: 'practice', topics: 'topics', technique: 'exam technique', classroom: 'classroom', tools: 'tools', overview: '' }[tab];
      done(heard, '<b>Opening</b> ' + esc(name) + (lbl ? ' · ' + lbl : ''), 'Opening ' + o.s.name + (lbl ? ' ' + lbl : '') + '.'); return true;
    }
    /* places */
    var nav = /\b(take me|go|going|open|show|bring|navigate|get me|switch|move|jump|head|visit|view|see|look at|check|access|enter|display|load|launch|pull up|find|where is|where are|lead me|send me|i want|i need|give me|let me see)\b|^(what|where|which|how) (is|are|about) (my|the)\b|^how am i doing|^who is (first|top|winning|leading|ahead)/.test(t) || t.split(' ').length <= 3;
    if (nav && !longQ) for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(t)) {
      if (PLACES[i][1] === '#papers' && !papersOpen()) return offerBuy(heard, EV.STORE_PLANS.filter(function (x) { return x.id === 'plan:papers1'; })[0], '#store-knovo', '<b>Past papers are a paid area.</b> The One-Subject Papers plan (' + EV.money(8) + ') opens every paid paper of one subject. I have opened the Store.', 'Past papers are a paid area. I have opened the Store. Shall I add the one subject papers plan to your basket?');
      go(PLACES[i][1]); done(heard, '<b>Opening</b> ' + PLACES[i][2], 'Opening ' + PLACES[i][2] + '.'); return true; }
    /* a question: EduVerse's own flashcards first (free), Knovo's AI only when asked for */
    if ((m = /^(?:ask knovo|ask novo|ask the ai|ask the tutor|ask him|ask her|ask)\s+(.{3,})$/.exec(t)) || longQ || /^(what|whats|why|how|hows|who|whom|whose|when|where|wheres|which|explain|define|describe|state|name|list|outline|discuss|evaluate|compare|contrast|suggest|justify|identify|tell me|teach me|show me how|walk me through|help me (understand|with|solve)|solve|calculate|work out|find|convert|simplify|factori[sz]e|expand|differentiate|integrate|prove|derive|give me|can you|could you|would you|will you|can i|could i|should i|may i|is|are|was|were|does|do|did|has|have|will|would|should|i dont understand|i do not understand|im confused|i am confused|im stuck|i am stuck|i have a question|quick question|question|meaning of|difference between|example of|examples of|what about|how about|how come)\b.{6,}/.test(tq.replace(/[’']/g, ''))) {
      var q = m ? heard.replace(/^.*?\bask(?:\s+(?:knovo|novo|the ai|the tutor|him|her))?\s+/i, '') : heard, s2 = selection();
      var full = q.charAt(0).toUpperCase() + q.slice(1) + (s2 && /\b(this|that|it)\b/.test(t) ? ' (about: “' + s2.slice(0, 1200) + '”)' : '');
      var hit = m || kl !== 'en' || (conv && followUp(tq)) || (s2 && /\b(this|that|it)\b/.test(t)) ? null : localAnswer(q); /* "ask Knovo ..." goes straight to Knovo */
      if (hit) {
        pending = { q: full, at: Date.now(), more: 1 };
        done(heard, '<span class="h">' + (hit.loose ? 'Closest line in' : 'From') + ' your EduVerse ' + esc(hit.src) + (hit.sub ? ' · ' + esc(hit.sub) : '') + (hit.title ? ' · ' + esc(hit.title) : '') + ' · free</span><span class="vAns">' + hit.html + '</span>' + actions('Ask Knovo for more · 1 credit', 'Thanks'), plain(hit.html).replace(/[⁻⁺]/g, '').slice(0, 340));
        return true;
      }
      askAI(heard, full, !!m);
      return true;
    }
    if (pending && pending.typist && Date.now() - pending.at < 45000) { done(heard, 'I did not catch that. <b>✍ Shall I be your typist?</b> Say <b>“yes”</b> or <b>“no”</b>.' + actions('Yes, be my typist', 'Not now'), ''); return false; }
    /* in a conversation, a whole sentence that is not a command is a follow-up for Knovo */
    if (conv && wantCommand && !dict && tq.split(' ').length >= 3) { askAI(heard, heard, false); return true; }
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
    var mine = ++askSeq; pending = null; thinking = true;
    note(heard, '<b>One moment…</b>'); paintState();
    vReady().then(function (v) {
      if (mine !== askSeq) return;
      if (v && (v.unlimited || v.left > 0)) voiceAnswer(heard, full, mine, about); else { thinking = false; paintState(); creditAsk(heard, full, explicit, v, about); }
    });
  }
  /* "and why is that?" only makes sense with what was just asked: it is sent along */
  function followUp(x) { return !!(lastQA && Date.now() - lastQA.at < 180000 && x.split(' ').length <= 10 && /^(and|but|so|also|then|why|how come|what about|how about|what else|another|give me (an|another))\b|\b(it|that|this|they|them|those|these)\b/.test(x)); }
  function creditAsk(heard, full, explicit, v, about) {
    var used = !!(v && !v.unlimited && v.left <= 0), L = LV(), wait = used && v.resetAt > Date.now() && L.fmtWait ? ' (back in ' + L.fmtWait(v.resetAt - Date.now()) + ')' : '';
    if (!P.confirm || (explicit && !used)) { sendAI(full); done(heard, '<b>Asking Knovo</b> ' + (about ? esc(about) + ' ' : '') + '(1 credit)', 'Let me think.'); return; }
    pending = { q: full, at: Date.now() };
    done(heard, (used ? 'Today’s <b>' + v.size + ' free voice answers</b> are used' + wait + '. Ask Knovo in chat? ' : 'Ask Knovo this? ') + 'It uses <b>1 credit</b>' + creditsLeft() + '.' + actions('Ask Knovo', 'No'),
      used ? 'Your free voice answers for today are used. Shall I ask in chat? It uses one credit.' : 'Shall I ask Knovo? It uses one credit.');
  }
  /* an answer as written on the voice panel (EV.sayable in core.js is the same answer as it is spoken) */
  function shown(x) { return EV.readable(String(x || '').replace(/```[\s\S]*?```/g, ' ')).replace(/^\s*[-*•]\s+/gm, '• ').replace(/[*#`]+/g, '').replace(/\s+/g, ' ').trim(); }
  function voiceAnswer(heard, full, mine, about) {
    var L = LV(), w = ''; try { w = where(); } catch (e) { }
    var lvl = ST.profile && ST.profile.level ? ' Their level: ' + (/^o/i.test(String(ST.profile.level)) ? 'O Level / IGCSE' : 'A Level') + '.' : '';
    note(heard, '<b>Knovo is thinking…</b><span class="h">short voice answer · no credit</span>');
    var k = klang(), info = k !== 'en' && EV.klangInfo ? EV.klangInfo(k) : null, q = full;
    if (wantCommand && followUp(norm(full))) q = ('Earlier I asked: "' + lastQA.q.slice(0, 300) + '". You answered: "' + lastQA.a.slice(0, 500) + '". My follow-up: ' + full).slice(0, 1500);
    if (info) q = q.slice(0, 1500) + '\n\n(Please answer in ' + info.name + '.)';
    L.askKnovo({ mode: 'voice', timeout: 45000, system: (info ? 'Answer only in ' + info.name + ', in short sentences, even where other rules ask for English. ' : '') + 'Spoken question from EduVerse voice control.' + lvl + (w ? ' The student is on this EduVerse page right now: ' + w + '.' : ''), contents: [{ role: 'user', parts: [{ text: q }] }] }).then(function (r) {
      if (mine !== askSeq) return;
      thinking = false;
      var txt = shown(r.text), v = r.voice;
      pending = { q: full, at: Date.now(), more: 1 }; lastQA = { q: full, a: txt, at: Date.now() };
      done(heard, '<span class="h">Knovo · ' + (v ? 'free voice answer · ' + (v.unlimited ? 'not counted for you' : v.left + ' of ' + v.size + ' left today') : '1 credit used') + '</span><span class="vAns" dir="auto">' + esc(txt) + '</span>' + actions('Full answer in chat · 1 credit', 'Thanks'), EV.clipSpeech(EV.sayable(r.text), 600, k === 'en' ? 'The rest is on the screen.' : ''), '', k);
      paintState();
    }, function (e) {
      if (mine !== askSeq) return;
      thinking = false; paintState();
      if (e && e.code === 'voicelimit') return creditAsk(heard, full, false, L.voice, about);
      if (e && e.code === 'limit') return done(heard, 'You have <b>no Knovo credits left</b> right now' + (e.msLeft && L.fmtWait ? ' (more in ' + L.fmtWait(e.msLeft) + ')' : '') + '.', 'You have no credits left right now.');
      done(heard, e && (e.code === 'auth' || e.code === 'banned') ? 'Please <b>sign in again</b>, then ask me once more.' : '<b>Knovo could not answer just now.</b> ' + (e && e.code === 'network' ? 'Check your internet connection.' : 'Please try again in a minute.') + ' Nothing was used.', 'Sorry, I could not answer just now.');
    });
  }
  function sendAI(full) { spokenNext = !!(wantCommand && P.speak); if (!(EV.wsAsk && EV.wsAsk(full))) EV.askKnovo(full); else spokenNext = false; }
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
    else if (pending && pending.resume) { var yr = b.dataset.vq === 'yes'; pending = null; if (yr) { if (!resumeTypist('')) (wantCommand ? paintTalk : bubble)('I could not open those notes again. They are in <b>Study area → Workspace</b>.'); } else (wantCommand ? paintTalk : bubble)('<b>Okay.</b> Your notes are saved. Say <b>“carry on writing”</b> if you want them back.'); }
    else if (pending && pending.amb) { var ya = b.dataset.vq === 'yes', Tb = EV.wsTypist, pb = pending; pending = null; if (ya) { var ub = Tb && Tb.ready() && Tb.undo(); (wantCommand ? paintTalk : bubble)(ub ? '<b>Removed:</b> “' + esc(String(ub).slice(0, 60)) + '”. Say <b>“put it back”</b> if that was a mistake.' : 'There is nothing to remove.'); } else { if (Tb && Tb.ready()) addSpoken(Tb, dictKind, spoken(pb.text)); (wantCommand ? paintTalk : bubble)('<b>Written:</b> “' + esc(pb.text.slice(0, 60)) + '”'); } }
    else if (pending && pending.del) { var yd = b.dataset.vq === 'yes', Tw = EV.wsTypist; pending = null; var u3 = yd && Tw && Tw.ready() && Tw.undo(); (wantCommand ? paintTalk : bubble)(yd ? (u3 ? '<b>Removed:</b> “' + esc(String(u3).slice(0, 60)) + '”. Say <b>“put it back”</b> if that was a mistake.' : 'There is nothing to remove.') : '<b>Okay,</b> kept.'); }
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
  /* ---- picking up where the typist stopped ----
     When the typist ends (the End button, 🎙, the workspace closed, "stop writing") the notes and the way they were being
     written are remembered for half an hour. "Hey Knovo", 🎙 or "carry on writing" then goes back to them. */
  var RES = null, RES_KEY = 'ev_typist_resume';
  try { RES = JSON.parse(sessionStorage.getItem(RES_KEY) || 'null'); } catch (e) { RES = null; }
  function resFresh() { return RES && RES.path && RES.who === offerKey() && Date.now() - RES.at < 30 * 60000 ? RES : null; }
  function noteRes(why, path, title) {
    try { var pth = path || (EV.wsPath && EV.wsPath()) || ''; if (!dict || !pth) return;
      RES = { path: pth, title: title || (EV.wsTitle && EV.wsTitle()) || 'My notes', kind: dictKind, long: longMode, caps: capsMode, why: why, who: offerKey(), at: Date.now() };
      sessionStorage.setItem(RES_KEY, JSON.stringify(RES)); } catch (e) { }
  }
  function clearRes() { RES = null; try { sessionStorage.removeItem(RES_KEY); } catch (e) { } }
  function resumeTypist(heard) {
    var r = resFresh(); if (!r) return false;
    var open = !!(EV.wsIsOpen && EV.wsIsOpen()), same = open && EV.wsPath && EV.wsPath() === r.path;
    if (!same) { if (open || !/^notes:/.test(r.path) || !EV.openWorkspace) return false; wsByVoice = 1; try { EV.closePair && EV.closePair(); EV.openWorkspace(r.path, r.title); } catch (e) { } wsByVoice = 0; }
    return typistOn(heard || '');
  }
  /* "Hey Knovo" or 🎙 after the typist was closed. True when the typist is back, or the student was asked. */
  function tryResume() {
    var r = resFresh(); if (!r || dict || !EV.wsTypist || !ST.profile) return false;
    var open = !!(EV.wsIsOpen && EV.wsIsOpen()), same = open && EV.wsPath && EV.wsPath() === r.path, note = /^notes:/.test(r.path);
    if ((open && !same) || (!same && !note) || document.body.classList.contains('inMock') || document.body.classList.contains('pvOpen')) return false;
    if (r.why !== 'said' && (same || Date.now() - r.at < 120000)) return resumeTypist(''); /* closed by mistake: straight back */
    if (r.asked || (r.why === 'said' && !same)) return false;
    r.asked = 1; try { sessionStorage.setItem(RES_KEY, JSON.stringify(r)); } catch (e) { }
    if (!wantCommand) { wantCommand = 1; muted = false; paintBtn(); armIdle(); start(); }
    bub.classList.remove('show'); pending = { resume: 1, at: Date.now() };
    paintTalk('<b>✍ Shall I carry on typing' + (same ? '' : ' in “' + esc(r.title) + '”') + '?</b><span class="h">' + (same ? 'I will pick up where you stopped.' : 'I will open those notes again, where you stopped.') + '</span>' + actions('Yes, carry on', 'No'));
    if (P.on) say('Shall I carry on typing?', false, true);
    return true;
  }
  /* "open a new workspace": a fresh page of notes, and the first thing said is its title */
  function newNotes(heard, title) {
    if (!EV.openWorkspace || !EV.wsTypist) return false;
    var path = 'notes:own:' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    clearRes(); dict = false; wsByVoice = 1; try { EV.closePair && EV.closePair(); EV.openWorkspace(path, 'New notes'); } catch (e) { } wsByVoice = 0;
    var T = EV.wsTypist; if (!T.ready()) return false;
    dictKind = 'p'; longMode = false; capsMode = false; breakNext = false; planSlot = 0; oneLi = false;
    typistOn('');
    var hd = heard ? '<span class="h">Heard: “' + esc(heard) + '”</span>' : '';
    if (title) { var tt = setTitle(T, title); paintTalk(hd + '<b>New notes:</b> “' + esc(tt) + '”. Just speak and I will write. <span class="h">“Stop writing” to end.</span>'); return true; }
    pending = { title: 1, at: Date.now() };
    paintTalk(hd + '<b>New notes are open.</b> ✍ <b>What is the title?</b> Say it now and I will write it at the top. <span class="h">Say “no title” to start writing straight away.</span>');
    if (P.on) say('What is the title?', false, true);
    return true;
  }
  function setTitle(T, said) {
    var x = String(said || '').replace(/^[\s,]*(?:please\s+)?/i, '').replace(/^(?:the |my |its |it s )?(?:title|heading|topic|name)(?: of (?:the |this |my )?(?:page|notes|workspace|chapter))?(?:\s+(?:is|will be|should be|as))?[\s:,]+/i, '').replace(/^(?:call it|name it|title it|it is called|its called|it s called|it is about|its about|it s about|it is|its|it s|write|put)[\s:,]+/i, '').replace(/[.\s]+$/, '');
    x = spoken(x).replace(/[.]+$/, ''); if (!x) return '';
    T.add('title', x); var shown = T.read('last') || x; T.rename(String(shown).replace(/[.]+$/, '')); lastDict = { n: T.count(), at: Date.now() }; return String(shown).replace(/[.]+$/, '');
  }
  function typistOn(heard) {
    var T = EV.wsTypist; if (!T || !T.ready()) { if (heard) done(heard, 'Open the workspace first, then say <b>“start writing”</b>.', ''); return false; }
    if (!P.on) set('on', 1);
    if (EV.wsLayout && EV.wsLayout() === 'focus') EV.wsLayout('side');
    dict = true; T.show(); try { synth && synth.cancel(); } catch (e) { }
    var rr = resFresh(), back = '';
    if (rr && EV.wsPath && EV.wsPath() === rr.path) { /* the same notes as before: the same way of writing, and where it stopped */
      dictKind = rr.kind || 'p'; longMode = !!rr.long; capsMode = !!rr.caps; breakNext = false; try { T.page('last'); } catch (e) { }
      var ll = T.read('last'), pl = T.planned ? T.planned() : 0;
      back = '<b>Typist back on</b> in “' + esc(rr.title) + '”. ' + (ll ? 'You stopped at: <b>“' + esc(String(ll).slice(-90)) + '”</b> ' : 'The page is still empty. ') + (longMode ? 'Long answer is still on. ' : dictKind === 'li' ? 'Bullet points are still on. ' : '') + (pl ? pl + ' empty point' + (pl === 1 ? ' is' : 's are') + ' still waiting. ' : '') + '<span class="h">Just carry on speaking. “Stop writing” to end.</span>';
    }
    clearRes();
    var msg = back || '<b>Typist on.</b> I will write what you say and stay silent. Just speak, with “comma”, “full stop” or “capital A” where you need them. Then: “make it bold”, “make it a heading”, “delete that”, “change it to …”, “read it back”. Say <b>“help”</b> for everything, “stop writing” to end.';
    if (!wantCommand) beginCommand(false); else armIdle();
    bub.classList.remove('show'); paintBtn(); paintTalk((heard ? '<span class="h">Heard: “' + esc(heard) + '”</span>' : '') + msg); syncLangSoon();
    return true;
  }
  function offerKey() { var w = ''; try { w = String((LV().user && LV().user() || {}).email || ''); } catch (e) { } var h = 0; for (var i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) | 0; return 'ev_typist_offer_' + (h >>> 0).toString(36); }
  function offerTypist(heard, lead) {
    pending = { typist: 1, at: Date.now() };
    try { localStorage.setItem(offerKey(), '1'); } catch (e) { }
    var h = (heard ? '<span class="h">Heard: “' + esc(heard) + '”</span>' : '') + (lead ? lead + ' ' : '') + '<b>✍ Shall I be your typist?</b><span class="h">Say what you want written and I type it neatly on the Working sheet: titles, headings, bullet points, colours and highlights.</span>' + actions('Yes, be my typist', 'Not now');
    if (wantCommand) { bub.classList.remove('show'); paintTalk(h); } else bubble(h, 30000);
    if (P.on) say('Shall I be your typist?', false, true);
  }
  /* the workspace closed with its own ✕ while the typist was writing */
  document.addEventListener('ev-ws-close', function (e) { var d = (e && e.detail) || {}; if (dict) { noteRes('ws', d.path, d.title); dict = false; setTimeout(function () { paintTalk(); }, 0); } if (pending && (pending.title || pending.typist)) pending = null; });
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
    if (short && /\bside by side\b|\bsplit( the)? (screen|view)\b|\bsplit it\b|^(show |see |open |i want |give me )?both( together| at once| of them)?$|\b(paper|pdf|book) and (the |my )?(tools|notes|sheet)\b|\bnext to each other\b|\bhalf and half\b|\b(two|2|dual) (panes?|panels?|columns?|windows?|sides?)\b|\bdual (view|screen)\b|\bbring (the |my )?(paper|pdf|book|tools|notes) back\b|\bshow (the |my )?(paper|pdf|book) (again|too|as well)\b/.test(t)) { if (!paper) return tell('There is no paper open here. Go back and say <b>“open this in the workspace”</b> on a page with a PDF.'); EV.wsLayout('side'); return tell('<b>Side by side</b>'); }
    if (short && /\bstack(ed)?\b|\btop and bottom\b|\bone above\b|\babove and below\b|\bon top of each other\b|\bvertical(ly)?\b|\bup and down view\b/.test(t)) { EV.wsLayout('stack'); return tell('<b>Stacked</b>: paper on top, tools below'); }
    if (short && /^(just|only|simply) (the |my )?(notes?|tools?|sheet|working sheet|writing|page)$|\b(notes?|tools?|sheet) only\b|\b(hide|close|remove|put away|get rid of|no) (the |this |that )?(paper|pdf|book|document)\b|^(i am |im |i m )?(just |only )?(making|taking|writing|typing|doing) (my |some |the )?notes$|\b(full|whole|bigger|larger|maximi[sz]e) (the |my )?(notes?|sheet|writing|tools?)( page| area)?\b|\bnotes? full ?screen\b/.test(t)) { EV.wsLayout('tools'); if (/note|sheet|making|writing|typing|taking/.test(t)) EV.wsPane('sheet'); return tell('<b>Notes only.</b> Say “side by side” to bring the paper back.'); }
    if (short && paper && /\b(paper|pdf|book|document|page) only\b|\b(only|just) (the |my )?(paper|pdf|book|document)\b|\b(hide|close|remove|put away|no) (the |my )?(tools?|notes?|sheet|knovo|side panel)\b|\bfull ?(screen|paper|page|width|size|view)\b|\b(bigger|larger|maximi[sz]e|enlarge|expand|widen|zoom) (the |my )?(paper|pdf|book|document|page)\b|\b(reading|focus|read) mode\b|\b(let me|i want to) (just )?read\b/.test(t)) { EV.wsLayout('focus'); return tell('<b>Paper only.</b> Say “side by side” to bring the tools back.'); }
    /* tool tabs */
    if (words.length <= 6 && (m = /^(?:open |show |go to |switch to |use |bring up |show me |give me |i need |i want |get |change to |move to |select |pick |tap |click |press )?(?:the |my |a )?(knovo|chat|tutor|assistant|ai|calculator|calc|scientific calculator|graph|graphs|graphing calculator|grapher|graph plotter|plotter|graphing tool|working sheet|work sheet|worksheet|sheet|writing pad|notepad|note pad|scratch ?pad|rough (?:work|paper|sheet)|blank sheet|my working|mark scheme|marking scheme|ms|answers|answer key|solutions|answer checker|checker|check my answers?|marker)(?: tab| pane| tool| panel| section| page)?(?: please)?$/.exec(t))) {
      var pane = /knovo|chat|tutor|assistant|^ai$/.test(m[1]) ? 'knovo' : /graph|plotter/.test(m[1]) ? 'graph' : /calc/.test(m[1]) ? 'calc' : /sheet|pad|rough|working/.test(m[1]) ? 'sheet' : /checker|check my|marker/.test(m[1]) ? 'chk' : 'ms';
      if (EV.wsPane(pane)) return tell('<b>' + ({ knovo: 'Knovo', calc: 'Calculator', graph: 'Graph', sheet: 'Working sheet', ms: 'Mark scheme', chk: 'Answer checker' })[pane] + '</b> is open in the tools');
      if (pane === 'ms' || pane === 'chk') return tell('This paper has no mark scheme attached here.');
    }
    if (!paper) return false;
    /* pages */
    if (/\b(which|what) page\b|\bpage number$|\bhow many pages\b|\b(current|this) page( number)?$|\bwhere am i( in (this|the) (pdf|paper|book|document))?$|\b(total|number of) pages\b|\bhow (long|big) is (this|the|it)\b|\bpage count\b/.test(t)) return page('now', 'Checking');
    for (i = 0; i < words.length; i++) if (/^(page|pg|pages|sheet|slide)$/.test(words[i]) && !/^(new|next|fresh|blank|clear|another)$/.test(words[i - 1] || '')) {
      var a = numAt(words, i + 1 + (/^(number|no)$/.test(words[i + 1] || '') ? 1 : 0)), b0 = i > 0 && /^\d{1,3}(st|nd|rd|th)$/.test(words[i - 1]) ? [parseInt(words[i - 1], 10)] : null;
      if (a || b0) return page((a || b0)[0], 'Going to page ' + (a || b0)[0]);
    }
    if (/\b(next|following|coming) (page|one|sheet|slide)\b|\bpage (down|forward|ahead|after)\b|\bturn (the |over the |over )?page\b|\bturn over\b|\b(forward|ahead|on) (a|one|1) page\b|\b(one|a|1) page (forward|ahead|on|further)\b|^(next|forward|forwards|onward|onwards|go on|go forward|move on|move forward|continue|carry on|keep reading|read on|page forward|flip|flip the page)$/.test(t)) return page('next', 'Next page');
    if (/\b(previous|prior|earlier|preceding) (page|one|sheet|slide)\b|\bpage (up|back|before|backwards?)\b|\b(back|backwards?) (a|one|1) page\b|\b(one|a|1) page (back|backwards?|before|earlier)\b|\bthe page before\b|\bflip back\b|\bturn back\b|^(previous|backwards?|page back|go backwards?)$/.test(t)) return page('prev', 'Previous page');
    if (/\b(first|1st|opening|front|title) page\b|\b(start|beginning|top|front) of (the |this |my )?(paper|pdf|book|document|notes|file)\b|\bcover( page)?$|\b(back|go|return) to (the )?(start|beginning|front|first page)\b|^(the )?(start|beginning|very beginning|very start)$|\bpage one$/.test(t)) return page('first', 'First page');
    if (/\b(last|final|closing|end) page\b|\b(end|bottom|back|finish) of (the |this |my )?(paper|pdf|book|document|notes|file)\b|\b(go|skip|jump|scroll) to (the )?(very )?end\b|^(the )?(end|very end|back cover)$/.test(t)) return page('last', 'Last page');
    if (short && /\b(table of )?contents?\b( page| area| list| section| table)?|^(the |go to the |open the |show (me )?the )?(index|toc|outline|chapter list|list of (chapters|topics|contents)|menu of (the|this) (book|pdf)|what is in (this|the) (book|pdf|part))$|\bchapters? list\b|\blist of chapters\b/.test(t) && !/^(what|why|how|explain|define)\b.*\b(mean|is a|are)\b/.test(t)) return page('contents', 'Finding the contents');
    if (/^(scroll|move|go|slide|page|roll)( the (paper|pdf|page|book))?( a (bit|little)| further| more)? (down|up|downwards?|upwards?|lower|higher)$|^(down|up|lower|higher|further down|further up|a bit down|a bit up|down a bit|up a bit|keep scrolling|more)$/.test(t)) { var up = /\b(up|upwards?|higher)\b/.test(t); if (EV.wsScroll(up ? -1 : 1)) return tell('<b>Scrolling</b>'); return page(up ? 'prev' : 'next', 'Scrolling'); }
    /* words */
    if ((m = /^(?:please )?(?:find(?: me)?(?: the word| the words| where it says| the part (?:about|on)| anything (?:about|on))?|search for|search|look for|look up|locate|spot|hunt for|ctrl f|where it says|(?:go|jump|skip|scroll|move|take me|bring me|get me) to (?:the )?(?:part|bit|page|section|chapter|topic|question|place|paragraph|heading|line) (?:about|on|with|called|for|named|where it says|that says|that mentions|that talks about)|show me (?:the )?(?:part|bit|page|section|chapter|topic|place) (?:about|on|with|called|for)|show me where (?:it says|it talks about|it mentions)|where (?:is|are|does it (?:say|talk about|mention|discuss|explain|cover)|can i find|do i find)|which page (?:has|is|mentions|talks about|covers))\s+(.{2,80})$/.exec(t))) return find(m[1].replace(/\b(in (this|the) (paper|pdf|book|document|notes)|please)\b/g, '').trim());
    if ((m = /^(?:go to |open |take me to |show me |show |jump to |skip to |move to |turn to |find |read |start |bring up )?(?:the )?((?:chapter|section|question|unit|topic|part|lesson|module|heading|exercise|example) .{1,60})$/.exec(t)) && words.length <= 9) { var q = m[1].replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, function (w) { return NW[w]; }); var dm = /(\d+)\s*(?:\.|point)\s*(\d+)/i.exec(heard); if (dm) q = q.replace(/\d+( point)? \d+/, dm[1] + '.' + dm[2]); return find(/^(chapter|section|question|unit|topic|part|lesson|module|heading|exercise|example) (on|about|called|named|for) /.test(q) ? q.replace(/^\w+ (on|about|called|named|for) /, '') : q); }
    return false;
  }
  /* "Go back" first closes whatever is open on top of the page (the Study workspace, the paper and mark scheme
     viewer, the Knovo sheet, the menu). Only when nothing is open does it go to the previous page. */
  function closeTop() {
    try {
      if (EV.wsIsOpen && EV.wsIsOpen()) { noteRes('ws'); dict = false; if (pending && pending.typist) pending = null; EV.closeWorkspace(); paintTalk(); return true; }
      if (document.body.classList.contains('pvOpen') && EV.closePair) { EV.closePair(); return true; }
      var sh = document.querySelector('#sheet.open'), dr = document.querySelector('#drawer.open'), cp = document.getElementById('calcPopup');
      if (sh && EV.closeSheet) { EV.closeSheet(); return true; }
      if (dr && EV.closeDrawer) { EV.closeDrawer(); return true; }
      if (cp && cp.classList.contains('open')) { closeThings(); return true; }
    } catch (e) { }
    return false;
  }
  function closeThings() {
    try { EV.closeSheet && EV.closeSheet(); EV.closeDrawer && EV.closeDrawer(); EV.closePair && EV.closePair(); window.EVTools && window.EVTools.close(); window.postMessage({ type: 'ev-calc-close' }, '*'); var p = document.getElementById('calcPopup'); if (p && p.classList.contains('open')) { var x = document.getElementById('calcClose'); if (x) x.click(); } } catch (e) { }
  }

  /* ---------- listening ---------- */
  function shouldRun() { return !!(SR && P.on && ST.profile && !blocked && !muted && !EV.micBusy && document.visibilityState === 'visible' && (P.wake || wantCommand || coach.on || capture)); }
  /* waiting for the name, the Talk quiz and the typist listen in the student's English; a conversation in another
     language listens in that language */
  function recLang() {
    var k = klang();
    if (k !== 'en' && wantCommand && !dict && !capture && !coach.on && !noRec[k] && EV.klangInfo) return EV.klangInfo(k).tag;
    return accentLang();
  }
  function restartRec() {
    var old = rec; rec = null; running = false; clearTimeout(restartT); restartT = 0;
    if (old) { old.onend = old.onresult = old.onerror = old.onstart = null; try { (old.abort || old.stop).call(old); } catch (e) { } }
    if (shouldRun()) restartT = setTimeout(function () { restartT = 0; start(); }, 150);
  }
  function syncLang() { if (rec && rec.lang !== recLang()) restartRec(); }
  function talking() { return speakingNow || Date.now() < quietUntil; }
  /* how much of a sentence is Knovo's own words coming back through the microphone */
  function echoOf(x) {
    var n = norm(x), w = n.split(' ').filter(Boolean), j = n.replace(/ /g, '');
    if (!w.length) return { n: 0, hit: 1, whole: true };
    var hit = w.filter(function (y) { return spoke.set && spoke.set[y]; }).length;
    return { n: w.length, hit: hit / w.length, whole: !!(spoke.joined && j.length >= 4 && spoke.joined.indexOf(j) >= 0), words: w };
  }
  var STOPW = /^(?:(?:ok|okay|no|knovo|novo|hey|please)\s+)*(?:stop|stop it|stop talking|stop there|be quiet|quiet|wait|wait a (?:second|sec|minute|moment)|hold on|hang on|enough|thats enough|that is enough|pause|shush|shut up|excuse me)(?:\s+(?:knovo|novo|please|for a (?:second|moment)))*$/;
  var OWNSTOP = { es: ['para', 'basta', 'espera', 'silencio'], fr: ['arrête', 'stop', 'attends'], de: ['stopp', 'halt', 'warte'], it: ['basta', 'fermati', 'aspetta'], pt: ['para', 'pare', 'espera', 'chega'], tr: ['dur', 'bekle'], ar: ['توقف', 'قف', 'انتظر'], ur: ['رکو', 'رک جاؤ', 'بس', 'ٹھہرو'], hi: ['रुको', 'बस', 'रुक जाओ'], zh: ['停', '等一下'], ru: ['стоп', 'подожди'], ja: ['止めて', 'ストップ'], ko: ['그만', '멈춰'], bn: ['থামো', 'থামুন'] };
  var ENDW = { es: ['adiós', 'adios', 'hasta luego', 'eso es todo'], fr: ['au revoir', 'cest tout'], de: ['tschüss', 'auf wiedersehen', 'das ist alles'], it: ['arrivederci', 'ciao', 'è tutto'], pt: ['tchau', 'adeus', 'é tudo'], tr: ['güle güle', 'hoşça kal'], ar: ['مع السلامة', 'وداعا', 'وداعًا'], ur: ['خدا حافظ', 'اللہ حافظ'], hi: ['अलविदा', 'नमस्ते अलविदा'], zh: ['再见', '再見'], ru: ['пока', 'до свидания'], ja: ['さようなら', 'バイバイ'], ko: ['안녕', '잘 가'], bn: ['বিদায়', 'আল্লাহ হাফেজ'], nl: ['tot ziens', 'doei'], id: ['sampai jumpa', 'dadah'], ms: ['selamat tinggal', 'jumpa lagi'], sw: ['kwaheri'], fa: ['خداحافظ'] };
  var ENCMD = /^(open|go to|go back|go home|take me|show me|bring me|start|sign (me )?out|log (me )?out|close|scroll|quiz me|test me|help$|stop|bye|goodbye|good bye|where am i|dont speak|do not speak|speak again|mute|thats all|that is all|thank you|thanks|back$|yes$|no$|more$)/;
  /* The student talks while Knovo is talking. Returns '' (ignore), 'stop' (be quiet and keep listening) or 'take'
     (be quiet and use what was said). Knovo's own words are never taken. */
  function bargeIn(alts, final) {
    var k = klang(), i;
    for (i = 0; i < alts.length; i++) {
      var e = echoOf(alts[i]), own = (e.words || []).filter(function (w) { return !(spoke.set && spoke.set[w]); }).join(' ');
      if (own && (STOPW.test(own) || (OWNSTOP[k] && OWNSTOP[k].indexOf(own) >= 0))) return 'stop';
      if (!(spoke.set && spoke.set.knovo) && wakeIn(' ' + norm(alts[i]) + ' ')) return 'take';
    }
    if (!final || !wantCommand || dict) return '';
    var f = echoOf(alts[0]); if (f.whole) return '';
    return (f.n >= 3 && f.hit < 0.25) || (f.n === 2 && f.hit === 0 && spoke.words <= 5) ? 'take' : '';
  }
  function ackYes() {
    var k = klang(), own = k !== 'en' && EV.klangAck ? EV.klangAck() : '';
    paintTalk('<span class="h">Yes, I am listening.</span>' + (own ? '<b dir="auto">' + esc(own) + '</b><br>' : '') + 'Just talk: no need to say “Hey Knovo” again. Say <b>“goodbye”</b> when you are done.');
    if (own && say(own, false, false, k) !== false) return;
    say('Yes, I’m listening.');
  }
  function onResults(ev) {
    for (var i = ev.resultIndex; i < ev.results.length; i++) {
      var r = ev.results[i], alts = [], a;
      for (a = 0; a < (r.length || 1); a++) { var x = String((r[a] && r[a].transcript) || '').trim(); if (x) alts.push(x); }
      var txt = alts[0] || ''; if (!txt) continue;
      if (coach.on) { if (Date.now() >= quietUntil) coachHeard(r, txt); continue; } /* the "Say Hey Knovo" test takes what is heard */
      if (capture) { if (Date.now() < quietUntil) continue; /* do not listen to our own spoken reply */ if (r.isFinal) { /* only strip Knovo's own words while it is still speaking or has just stopped: an answer that repeats words from the question is a real answer */ if (Date.now() - spoke.at < 1200) txt = unEcho(txt).trim(); if (txt) { try { capture.fn(txt); } catch (e) { } } } else if (capture.partial) { try { capture.partial(txt); } catch (e) { } } continue; }
      if (deaf === i) { if (r.isFinal) deaf = -1; continue; } /* the rest of the "stop" that already worked */
      if (talking()) {
        var b = bargeIn(alts, r.isFinal); if (!b) continue;
        var was = speakingNow; hush();
        if (b === 'stop') { if (!r.isFinal) deaf = i; if (wantCommand) { armIdle(); paintTalk('<b>Okay.</b> I am listening.'); } else bubble('<b>Okay.</b>', 2000); continue; }
        if (!was) quietUntil = 0;
        if (r.isFinal) { alts = alts.map(function (y) { return unEcho(y).trim(); }).filter(Boolean); if (!alts.length) continue; txt = alts[0]; }
      } else if (r.isFinal) {
        /* it was only Knovo's own voice */
        alts = alts.map(function (y) { return unEcho(y).trim(); }).filter(function (y) { if (!y) return false; if (Date.now() - spoke.at > 1500) return true; var e = echoOf(y); return !(e.whole && (e.n >= 2 || /[^\u0000-\u024F]{4}/.test(y)) && !isYes(norm(y)) && !isNo(norm(y))); });
        if (!alts.length) continue;
        txt = alts[0];
      }
      handle(r, i, alts, txt);
    }
  }
  function handle(r, i, alts, txt) {
    var hit = heardWake(alts);
    if (!r.isFinal) {
      if (!uttFirst) uttFirst = Date.now();
      if (wantCommand) { paintTalk('<span class="h">Listening…</span>' + esc(txt)); return; }
      if (!P.wake || !hit) return;
      /* wake at once: if only the name was said, answer without waiting for the browser to finish */
      wokeAt = Date.now(); wokeIdx = i; bubble('<span class="h">Listening…</span>' + esc(hit.txt), 6000);
      clearTimeout(quickT);
      if (!hit.rest) quickT = setTimeout(function () { if (!wantCommand && ST.profile && P.on) { wokeAt = 0; wokeDone = Date.now(); beginCommand(true); } }, 900);
      return;
    }
    clearTimeout(quickT); wokeAt = 0; uttStart = uttFirst || Date.now(); uttFirst = 0;
    var same = wokeIdx === i && Date.now() - wokeDone < 5000; wokeIdx = -1;
    /* a Live Lesson is talking: only speech with the name in it is taken, never the lesson's own narration */
    if (wantCommand && !hit && document.getElementById('knovoLiveModal')) return;
    /* "remove this line" is sometimes written "alarm this line": if the first guess is not an instruction
       but the second or third guess is one with the same ending, that one is taken */
    if (wantCommand && !hit && alts.length > 1 && !cmdLike(txt)) { var tail = norm(txt).split(' ').slice(-2).join(' ');
      for (var a2 = 1; a2 < alts.length; a2++) { var alt = alts[a2]; var wa = norm(alt).split(' '), wt = norm(txt).split(' '); if (alt && strictCmd(alt) && Math.abs(wa.length - wt.length) <= 1 && wt.length <= 6 && (wa[wa.length - 1] === wt[wt.length - 1] || wt.length <= 3)) { txt = alt; break; } } }
    /* in a conversation every sentence is for Knovo: no wake word needed, and it stays open */
    if (wantCommand) {
      armIdle();
      if (hit) { if (hit.rest) run(hit.rest, true, 1); else if (!same) { wokeDone = Date.now(); if (!tryResume()) ackYes(); } }
      else if (norm(txt)) run(txt, false, 1);
      else if (!tryResume()) paintTalk('Yes? Say a command.');
      syncLang();
      return;
    }
    if (!P.wake || !hit) return;
    wokeDone = Date.now();
    if (!hit.rest) { beginCommand(true); return; }
    /* "Hey Knovo, …" in one breath: do it, and stay in the conversation */
    var phr = hit.rest;
    if (!/^(stop|goodbye|bye|turn off|switch off|stop listening)\b/.test(phr)) beginCommand(true, true);
    run(phr, true, 1);
    syncLang();
    /* a timed mock or the Talk quiz that this started has the screen to itself */
    setTimeout(function () { if (wantCommand && !dict && /\b(inMock|tqOpen)\b/.test(document.body.className)) endCommand(); }, 900);
  }
  function build() {
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 5;
    rec.lang = recLang();
    var me = rec;
    rec.onstart = function () { running = true; deaf = -1; wokeIdx = -1; };
    rec.onerror = function (e) {
      var c = e && e.error;
      if (c === 'not-allowed' || c === 'service-not-allowed') { blocked = true; wantCommand = 0; paintBtn(); paintTalk(); bubble('The microphone is blocked for this site. Allow it in your browser (the 🔒 or camera icon in the address bar), then press 🎙 again.', 9000); }
      else if (c === 'audio-capture') { blocked = true; bubble('No microphone was found on this device.', 6000); }
      else if (c === 'language-not-supported' && klang() !== 'en' && me.lang !== accentLang()) {
        noRec[klang()] = 1; var nm = EV.klangInfo(klang()).name;
        (wantCommand ? paintTalk : bubble)('This browser cannot listen in ' + esc(nm) + ', so I listen in English. Knovo still answers in ' + esc(nm) + '.');
      }
      else if (c !== 'no-speech' && c !== 'aborted') { fails++; if (fails === 3) (wantCommand ? paintTalk : bubble)('Your browser is having trouble hearing you. Check the internet connection; I will keep trying.'); }
    };
    rec.onend = function () { running = false;
      /* "Hey Knovo" was heard but the browser stopped before finishing the sentence: still wake up */
      if (wokeAt && Date.now() - wokeAt < 4000 && !wantCommand && P.wake && !coach.on) { clearTimeout(quickT); wokeAt = 0; wokeDone = Date.now(); beginCommand(true); }
      if (Date.now() - startedAt > 6000) fails = 0; /* it had been working: this is not a run of failures */
      if (shouldRun()) { if (rec && rec.lang !== recLang()) rec = null; clearTimeout(restartT); restartT = setTimeout(function () { restartT = 0; start(); }, fails ? Math.min(10000, 600 * Math.pow(2, Math.min(fails, 6) - 1)) : 120); }
      else if (!muted) { wantCommand = 0; paintBtn(); paintTalk(); } };
    rec.onresult = function (ev) { if (ev.results.length) fails = 0; onResults(ev); };
  }
  function start() { if (!shouldRun() || running) return; if (!rec) build(); startedAt = Date.now(); try { rec.start(); } catch (e) { } }
  function stop() { clearTimeout(restartT); restartT = 0; if (rec && running) { try { rec.stop(); } catch (e) { } } }
  /* the browser stops listening by itself from time to time, sometimes without saying so */
  setInterval(function () {
    if (!shouldRun() || running || restartT || Date.now() - startedAt < 3000) return;
    if (rec && Date.now() - startedAt > 30000) restartRec(); else start(); /* (a permission question can keep a start waiting) */
  }, 2500);
  /* A conversation: starts with "Hey Knovo" or the 🎙 button and stays open (panel with Mute) until the student
     ends it or nothing is said for two minutes. */
  function armIdle() { clearTimeout(cmdTimer); cmdTimer = setTimeout(function () { if (dict || speakingNow || thinking) { armIdle(); return; } if (wantCommand && !muted) { endCommand(); bubble('Knovo is resting. ' + (P.wake ? 'Say <b>“Hey Knovo”</b>' : 'Press 🎙') + ' when you need it.', 5000); } }, IDLE); }
  /* quiet: a command follows straight away, so no "Yes" is said first */
  function beginCommand(fromWake, quiet) {
    if (!quiet && tryResume()) return;
    wantCommand = 1; muted = false; paintBtn(); bub.classList.remove('show');
    if (fromWake && !quiet) ackYes();
    else {
      paintTalk('<span class="h">I am listening.</span>Say what you need, or ask a question, for example <b>“what is osmosis”</b>. No need to say “Hey Knovo” again.' + (MOBILE ? '<span class="h">On a phone, stay on this page while you talk.</span>' : ''));
      if (!quiet) say('I’m listening.');
    }
    armIdle(); start(); syncLangSoon();
  }
  /* the language of the listening changes once the sentence being heard is over */
  function syncLangSoon() { setTimeout(function () { if (!uttFirst) syncLang(); }, 60); }
  function endCommand() { noteRes('closed'); wantCommand = 0; muted = false; dict = false; dictKind = 'p'; capsMode = false; longMode = false; breakNext = false; planSlot = 0; oneLi = false; thinking = false; lastQA = null; spokenNext = false; clearTimeout(cmdTimer); if (pending && pending.more) pending = null; paintBtn(); paintTalk(); syncLang(); if (shouldRun()) start(); else stop(); }
  function set(k, v) { P[k] = v ? 1 : 0; if (k === 'on' && v) { P.asked = 1; blocked = false; fails = 0; } if ((k === 'speak' && !v) || (k === 'on' && !v)) hush(); keep(); paintBtn(); if (shouldRun()) start(); else stop(); var a = document.getElementById('voiceAsk'); if (a && (k === 'on')) a.remove(); }

  /* first-time card: only after sign-in, only once. It does not pop up by itself on the Knovo page, which has its
     own 🎙 and "Talk to Knovo"; pressing one of those (pressed) shows it there. */
  function ask(pressed) {
    var a = document.getElementById('voiceAsk');
    if (a && pressed) a.dataset.pressed = '1';
    if (!SR || P.asked || !ST.profile || a || (!pressed && EV.route && EV.route.name === 'knovo')) return;
    var d = document.createElement('div'); d.id = 'voiceAsk'; if (pressed) d.dataset.pressed = '1'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Voice control');
    d.innerHTML = '<p><b>🎙 Use your voice?</b>Say “Hey Knovo” to ask or to open a page.</p><div class="row"><button class="btn gold sm" type="button" data-v="yes">Turn on</button><button class="btn sm" type="button" data-v="no">Not now</button></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'yes') { if (P.wake) { openCoach(); return; } set('on', 1); bubble('Voice control is <b>on</b>. ' + (P.wake ? 'Say <b>“Hey Knovo”</b> and a command, or press 🎙.' : 'Press 🎙 and say a command.') + ' Try: “Hey Knovo, help”.', 9000); if (!P.wake) beginCommand(false); }
      else { P.asked = 1; keep(); d.remove(); EV.toast('No problem. You can turn voice on later in ☰ → Profile & settings.'); }
    });
  }

  /* The name is new to every speech recogniser, so each one writes it differently ("hey novo", "a novel",
     "hey canova"). This card says how the name is pronounced, shows live what the microphone hears, and keeps
     the way THIS student's voice is written down as one more wake word on this device. */
  var BAN = /^(yes|no|okay|ok|hello|hey|hi|thanks|thank you|stop|go back|help|what|sorry|pardon|testing|test|one two three)$/;
  function coachPaint(msg, cls) { var h = document.getElementById('vcHeard'), d = document.getElementById('vcDots'); if (h && msg != null) { h.innerHTML = msg; h.className = 'vcHeard' + (cls ? ' ' + cls : ''); } if (d) d.innerHTML = [1, 2, 3].map(function (k) { return '<i class="' + (coach.ok >= k ? 'on' : '') + '">' + (coach.ok >= k ? '✓' : k) + '</i>'; }).join(''); }
  function coachHeard(r, txt) {
    var said = norm(txt), n = ' ' + said + ' ';
    if (!r.isFinal) { coachPaint('<span class="h">Hearing…</span>“' + esc(txt) + '”'); return; }
    var hit = wakeIn(n), words = said.split(' ').filter(Boolean);
    if (!hit) for (var a = 1; a < r.length && !hit; a++) { var alt = ' ' + norm(r[a].transcript || '') + ' '; if (wakeIn(alt)) hit = wakeIn(alt); }
    if (hit) { coach.ok++; coachPaint('<span class="h">Heard</span>“' + esc(txt) + '” <b>✓ Knovo answers to that.</b>', 'ok'); }
    else if (words.length >= 2 && words.length <= 4 && said.length >= 5 && said.length <= 40 && !BAN.test(said)) {
      /* this is how the browser writes this student's "Hey Knovo": remember it */
      if (P.wakes.indexOf(said) < 0) { P.wakes.unshift(said); P.wakes = P.wakes.slice(0, 8); keep(); }
      coach.ok++; coachPaint('<span class="h">Heard</span>“' + esc(txt) + '” <b>✓ Learned.</b> Knovo will answer when your browser hears it like that.', 'ok');
    } else coachPaint('<span class="h">Heard</span>“' + esc(txt) + '”<br>' + (words.length > 4 ? 'That was a longer sentence. Say only <b>“Hey Knovo”</b>.' : 'Say the two words together: <b>“Hey Knovo”</b>.'), 'warn');
    if (coach.ok >= 3) { coachPaint('<b>All set.</b> From now on say <b>“Hey Knovo”</b> and then what you need, for example “Hey Knovo, open my dashboard”.', 'ok'); setTimeout(function () { closeCoach(true); }, 3200); }
  }
  function closeCoach(done) { coach.on = false; coach.ok = 0; P.coach = 1; keep(); var c = document.getElementById('voiceCoach'); if (c) c.remove(); if (shouldRun()) start(); else stop(); paintBtn(); if (done) bubble('Knovo is ready. Say <b>“Hey Knovo”</b>, or press 🎙.', 5000); }
  function openCoach() {
    if (capture) return; /* the Talk quiz is using the microphone */
    if (!SR || !ST.profile) { if (!SR) EV.toast('Voice control needs Chrome, Edge or Safari.'); return; }
    var old = document.getElementById('voiceCoach'); if (old) old.remove();
    var a = document.getElementById('voiceAsk'); if (a) a.remove();
    if (!P.on) set('on', 1);
    if (wantCommand) endCommand();
    blocked = false; fails = 0; coach.on = true; coach.ok = 0;
    var d = document.createElement('div'); d.id = 'voiceCoach'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'How to say Hey Knovo');
    d.innerHTML = '<b>🎙 Say “Hey Knovo”</b><p>The name is said <b style="color:var(--teal);font-size:inherit">“NO-vo”</b>: the K is quiet, like in “know”. If you say <b style="font-size:inherit">“Ka-NO-vo”</b>, that works too.</p><p>Say <b style="font-size:inherit">“Hey Knovo”</b> out loud now, three times. You will see what the microphone hears, and Knovo learns how your voice sounds.</p>' +
      '<div class="vcHeard" id="vcHeard"><span class="h">Listening…</span>Say “Hey Knovo”.</div><div class="vcDots" id="vcDots"></div>' +
      '<p class="small" style="margin-top:10px">Not heard well? Choose your English: ' + accentHTML('vcAccent') + '</p>' +
      '<div class="row"><button class="btn gold sm" type="button" data-vc="done">Done</button><button class="btn sm" type="button" data-vc="forget"' + (P.wakes.length ? '' : ' hidden') + '>Forget what was learned</button></div>' +
      '<p class="small">Nothing appears when you speak? Allow the microphone (the 🔒 icon in the address bar) and check it is not muted. Voice works in Chrome, Edge and Safari, with an internet connection.</p>';
    document.body.appendChild(d); coachPaint(null);
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-vc]'); if (!b) return; if (b.dataset.vc === 'forget') { P.wakes = []; keep(); b.hidden = true; coachPaint('Forgotten. Knovo answers to the usual ways of saying its name.'); return; } closeCoach(coach.ok > 0); });
    stop(); setTimeout(start, 300); paintBtn();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-voicecoach]'); if (!b) return; e.preventDefault(); try { EV.closeDrawer && EV.closeDrawer(); } catch (x) { } openCoach(); });
  /* Which English the browser listens for. It matters a great deal: the same sentence is heard far better when
     the recogniser expects the speaker's accent. "Auto" uses the device's English, and South Asian English for
     devices set to a South Asian time zone, where most EduVerse students are. */
  var ACCENTS = [['', 'Automatic'], ['en-IN', 'South Asian (Pakistan, India, Bangladesh, Sri Lanka)'], ['en-GB', 'British'], ['en-US', 'American'], ['en-AU', 'Australian'], ['en-ZA', 'South African'], ['en-NG', 'West African'], ['en-KE', 'East African'], ['en-PH', 'Filipino'], ['en-SG', 'Singaporean and Malaysian'], ['en-IE', 'Irish'], ['en-CA', 'Canadian'], ['en-NZ', 'New Zealand']];
  var BYCOUNTRY = { PK: 'en-IN', IN: 'en-IN', BD: 'en-IN', LK: 'en-IN', NP: 'en-IN', GB: 'en-GB', US: 'en-US', AU: 'en-AU', ZA: 'en-ZA', NG: 'en-NG', GH: 'en-NG', KE: 'en-KE', TZ: 'en-KE', UG: 'en-KE', PH: 'en-PH', SG: 'en-SG', MY: 'en-SG', IE: 'en-IE', CA: 'en-CA', NZ: 'en-NZ' };
  function accentLang() {
    if (P.accent) return P.accent;
    if (ST.kcountry && BYCOUNTRY[ST.kcountry]) return BYCOUNTRY[ST.kcountry];
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
    if (/^Asia\/(Karachi|Kolkata|Calcutta|Dhaka|Colombo|Kathmandu|Thimphu|Kabul)$/.test(tz)) return 'en-IN';
    var nl = navigator.language || ''; return /^en-[A-Za-z]{2}$/.test(nl) ? nl : 'en-GB';
  }
  function accentHTML(id) { return '<select class="inp" data-voiceaccent aria-label="Which English Knovo listens for"' + (id ? ' id="' + id + '"' : '') + ' style="max-width:230px;padding:6px 8px;font-size:.82rem">' + ACCENTS.map(function (a) { return '<option value="' + a[0] + '"' + ((P.accent || '') === a[0] ? ' selected' : '') + '>' + esc(a[1]) + (a[0] === '' ? ' (' + esc((ACCENTS.filter(function (x) { return x[0] === accentLang(); })[0] || ['', accentLang()])[1].split(' (')[0]) + ')' : '') + '</option>'; }).join('') + '</select>'; }
  document.addEventListener('change', function (e) { var el = e.target; if (!el || !el.matches || !el.matches('[data-voiceaccent]')) return; P.accent = String(el.value || ''); keep(); try { if (rec) { rec.onend = null; rec.abort && rec.abort(); } } catch (x) { } rec = null; running = false; if (shouldRun()) setTimeout(start, 250); EV.toast('Knovo now listens for ' + (ACCENTS.filter(function (a) { return a[0] === P.accent; })[0] || ['', 'your device’s'])[1].split(' (')[0] + ' English.'); });
  function micClick() {
    if (!SR) { EV.toast('Voice control needs Chrome, Edge or Safari.'); return; }
    if (!ST.profile) return;
    if (!P.on) { P.asked = 0; ask(true); return; }
    if (blocked) { blocked = false; fails = 0; }
    if (wantCommand && speakingNow) { hush(); paintTalk('<b>Okay.</b> I am listening.'); return; } /* a press while Knovo talks interrupts it */
    if (wantCommand) { hush(); askSeq++; endCommand(); bub.classList.remove('show'); return; }
    beginCommand(false);
  }
  btn.addEventListener('click', micClick);
  /* ---- the microphone is always within reach ----
     The Study workspace and the paper viewer cover the top bar, so each gets its own 🎙 in its header. Any other
     screen that covers the top bar gets a small floating one. If the Knovo panel is closed by mistake, one press
     (or "Hey Knovo") brings it back. */
  function micButton(id, cls) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'voiceMic' + (cls ? ' ' + cls : ''); b.innerHTML = '🎙'; b.setAttribute('aria-label', 'Voice control: talk to Knovo'); b.addEventListener('click', function (e) { e.stopPropagation(); micClick(); }); return b; }
  var floatMic = micButton('voiceFloat', 'float'); floatMic.hidden = true; document.body.appendChild(floatMic);
  function placeMics() {
    try {
      var ws = document.getElementById('wsClose'); if (ws && !document.getElementById('wsMic')) ws.parentNode.insertBefore(micButton('wsMic'), ws);
      var pv = document.getElementById('pvX'); if (pv && !document.getElementById('pvMic')) pv.parentNode.insertBefore(micButton('pvMic'), pv);
      /* is the top-bar microphone hidden behind something that has no microphone of its own? */
      var show = false;
      if (SR && ST.profile && !(EV.wsIsOpen && EV.wsIsOpen()) && !document.body.classList.contains('pvOpen')) {
        var r = btn.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > innerHeight) show = true;
        else { var top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); show = !!top && top !== btn && !btn.contains(top) && !top.closest('#drawer,#drawerScrim,.scrim,.sheet,.modal,#bellDrop,#voiceAsk,#voiceBubble,#voiceTalk,#calcPopup,#klDlg,.kside,.ksScrim'); }
      }
      floatMic.hidden = !show;
    } catch (e) { }
    paintBtn();
  }
  setInterval(placeMics, 900); document.addEventListener('ev-ws-open', function () { setTimeout(placeMics, 60); });
  document.addEventListener('selectionchange', function () { var s = String(window.getSelection ? window.getSelection() : '').trim(); if (s.length > 1) lastSel = { t: s, at: Date.now() }; });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible' && speakingNow) hush(); if (shouldRun()) start(); else stop(); });

  /* follow sign-in / sign-out: every page render re-checks */
  function tick() { paintBtn(); if (wantCommand) paintTalk(); if (!ST.profile) { wantCommand = 0; muted = false; paintTalk(); stop(); var a = document.getElementById('voiceAsk'); if (a) a.remove(); return; } 
    /* a new account on this device meets voice control once too: the invitation, or the "Say Hey Knovo" card */
    var em = ''; try { em = String((LV().user && LV().user() || {}).email || ''); } catch (e) { }
    if (em) { var hk = 0; for (var q = 0; q < em.length; q++) hk = (hk * 31 + em.charCodeAt(q)) | 0; var ak = 'ev_voice_seen_' + (hk >>> 0).toString(36), was = 1; try { was = localStorage.getItem(ak); if (!was) localStorage.setItem(ak, '1'); } catch (e) { }
      if (!was && P.asked) { if (!P.on) P.asked = 0; else P.coach = 0; keep(); } }
    var card = document.getElementById('voiceAsk'); if (card && !card.dataset.pressed && EV.route && EV.route.name === 'knovo') card.remove();
    if (!P.asked) setTimeout(ask, 1200);
    /* everyone who uses the wake word is shown, once, how the name is said and can test it */
    if (P.on && P.wake && !P.coach && !coach.on && !coachDue && SR) { coachDue = true; setTimeout(function () { coachDue = false; if (ST.profile && P.on && P.wake && !P.coach && !coach.on && !wantCommand && !document.getElementById('voiceAsk') && !(EV.wsIsOpen && EV.wsIsOpen()) && !document.body.classList.contains('inMock')) openCoach(); }, 2200); }
    if (shouldRun()) start(); }
  var render0 = EV.render;
  EV.render = function () { var r = render0.apply(this, arguments); try { tick(); } catch (e) { } return r; };

  /* Settings rows for Profile and settings (profile.js) */
  function settingsHTML() {
    function row(label, k, hint) { var on = !!P[k]; return '<div class="dRow" style="flex-wrap:nowrap;gap:10px"><span style="flex:1;min-width:0">' + label + (hint ? '<br><span class="small muted">' + hint + '</span>' : '') + '</span><button class="btn sm' + (on ? ' teal' : '') + '" type="button" style="flex:none" data-voice="' + k + '" aria-pressed="' + on + '">' + (on ? '✓ On' : 'Off') + '</button></div>'; }
    if (!SR) return '<div class="dRow"><span>🎙 Voice control<br><span class="small muted">Needs Chrome, Edge or Safari.</span></span><span class="pill">Not available</span></div>';
    var h = row('🎙 Voice control (Hey Knovo)', 'on', 'Speak commands: “take me to the Store”.');
    if (!P.on) return h;
    h += row('👂 Wake word “Hey Knovo”', 'wake', MOBILE ? 'Phones often stop listening by themselves. Tapping 🎙 once and then talking works best.' : 'Listens while EduVerse is open. Say it “NO-vo”. Off: press 🎙 first.') + '<div class="dRow" style="flex-wrap:nowrap;gap:10px"><span style="flex:1;min-width:0">🎓 Test “Hey Knovo”<br><span class="small muted">See what the microphone hears and teach Knovo your voice' + (P.wakes.length ? ' (' + P.wakes.length + ' learned)' : '') + '.</span></span><button class="btn sm teal" type="button" style="flex:none" data-voicecoach>Test it</button></div>' +
      '<div class="dRow" style="flex-direction:column;align-items:stretch;gap:8px"><span style="min-width:0">🌍 Your English<br><span class="small muted">Knovo hears you better when it expects your accent.</span></span>' + accentHTML().replace('max-width:230px', 'max-width:none;width:100%') + '</div>' + row('🔊 Knovo speaks its replies', 'speak', '') + row('💳 Ask before using Knovo credits', 'confirm', 'Answers from your EduVerse notes and flashcards are free. Knovo’s AI is only used after you say yes.') + voiceLeftHTML();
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
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function () { if (EV.settings && !document.querySelector('[data-voicepick]:focus')) EV.settings.repaint(); });
  EV.voice = { typed: typed, _gap: function (ms) { uttStart = lastDict.at ? lastDict.at + ms : 0; }, longAnswer: function () { return longMode; }, coach: openCoach, wakeIn: function (x) { return !!wakeIn(' ' + norm(x) + ' '); }, spoken: spoken, understands: function (x) { var q = norm(x); return { polished: canon(polish(q)), yes: isYes(q), no: isNo(q), style: styleCommand(canon(polish(q))) }; }, refresh: function () { if (shouldRun()) start(); else stop(); paintBtn(); }, localAnswer: localAnswer, dictating: function () { return dict; }, run: run, set: set, toggle: function (k) { set(k, !P[k]); }, settingsHTML: settingsHTML, setVoice: setVoice, test: function () { say('Hi, I am Knovo. Say, Hey Knovo, take me to the Store.', true); }, voices: voices, supported: !!SR, prefs: function () { return P; }, listen: function () { beginCommand(false); } };
  /* For the Talk quiz (talkquiz.js): listen for answers, and speak a line and be told when it has finished. */
  EV.voice.capture = function (fn, partial) { if (coach.on) { coach.on = false; coach.ok = 0; var cc = document.getElementById('voiceCoach'); if (cc) cc.remove(); } if (wantCommand) endCommand(); capture = { fn: fn, partial: partial }; syncLang(); if (shouldRun()) start(); };
  EV.voice.release = function () { capture = null; syncLang(); if (shouldRun()) start(); else stop(); };
  EV.voice.micOK = function () { return !!(SR && !blocked); };
  EV.voice.micOn = function () { if (!P.on) set('on', 1); else if (shouldRun()) start(); };
  EV.voice.sayWait = function (t, cb) {
    say(t, true); var n = 0, iv = setInterval(function () { n++; if (!synth || (!synth.speaking && !synth.pending) || n > 240) { clearInterval(iv); setTimeout(function () { if (cb) cb(); }, 500); } }, 150);
    return function () { clearInterval(iv); };
  };
  EV.voice.hush = hush;
  /* for the Knovo page and knovo-lang.js */
  EV.voice.mic = micClick;
  /* text: an answer as Knovo wrote it (Markdown and maths). max: read no further than this many characters. */
  EV.voice.readAloud = function (text, lang, max) {
    if (!synth) { EV.toast('This browser cannot read aloud.'); return; }
    var t = EV.sayable(text), l = lang || 'en';
    say(max ? EV.clipSpeech(t, max, l === 'en' ? 'The rest is on the screen.' : '') : t, true, false, l);
  };
  EV.voice.takeSpokenReply = function () { var x = spokenNext; spokenNext = false; return x; };
  EV.voice.langChanged = function () { noVoiceTold = {}; hush(); syncLang(); paintBtn(); if (wantCommand) paintTalk(); };
  EV.voice.state = function () { return !wantCommand ? (speakingNow ? 'speaking' : thinking ? 'thinking' : 'off') : muted ? 'muted' : speakingNow ? 'speaking' : thinking ? 'thinking' : 'listening'; };
  EV.voice._idle = function (ms) { IDLE = ms; if (wantCommand) armIdle(); };
  EV.voice._recLang = function () { return rec ? rec.lang : ''; };
  setTimeout(tick, 800);
})();
