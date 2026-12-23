/* EduVerse · talkquiz.js: the Talk quiz (an oral exam with Knovo).
   Knovo asks a flashcard question out loud, the student answers by voice (or types), and the answer is checked
   against the card's model answer with EV.judge() (grade.js). It costs no Knovo credits. The level goes up after
   two good answers in a row and down after a miss, from Fresh Spawn to Final Boss. Results feed the flashcards.
   Open it with EV.talkQuiz.open(), the "Talk quiz" button on the dashboard, or by saying "quiz me out loud". */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.judge) return;
  var ST = EV.ST, esc = EV.esc, V = EV.voice;
  var TIERS = ["", "Fresh Spawn", "Aura Farmer", "Main Character", "Final Boss"];
  var root = null, Q = null, tm = null, stopSay = null;

  var CSS = 'body.tqOpen #voiceFloat,body.tqOpen #voiceAsk{display:none!important}#tqRoot{position:fixed;inset:0;z-index:9990;background:#080c13;color:#eef1f6;display:flex;flex-direction:column;font-family:inherit}#tqRoot[hidden]{display:none}' +
    '.tqBar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.12);background:#0e1522}.tqBar b{flex:1;font-size:1rem}.tqBar button{font:inherit;font-size:.84rem;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;cursor:pointer}' +
    '.tqMain{flex:1;overflow:auto;padding:18px 16px 28px;display:flex;flex-direction:column;align-items:center}.tqIn{width:100%;max-width:760px}' +
    '.tqH{font-size:1.5rem;margin:6px 0 4px}.tqSub{opacity:.75;margin:0 0 14px;font-size:.92rem;line-height:1.5}' +
    '.tqGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:9px;margin-top:10px}.tqPick{display:flex;gap:9px;align-items:center;text-align:left;font:inherit;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:#101826;color:inherit;cursor:pointer}.tqPick:hover,.tqPick:focus-visible{border-color:#2de2c8}.tqPick small{display:block;opacity:.65;font-size:.74rem}' +
    '.tqOpt{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 4px}.tqOpt button{font:inherit;font-size:.84rem;padding:6px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer}.tqOpt button.on{background:#2de2c8;color:#06201c;border-color:#2de2c8;font-weight:700}' +
    '.tqHud{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.tqHud span{font-size:.78rem;padding:4px 11px;border-radius:999px;background:#131d2e;border:1px solid rgba(255,255,255,.12)}.tqHud b{color:#f0b429}' +
    '.tqCard{background:#101826;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:20px 18px}.tqTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:#f0b429;margin:0 0 8px}.tqQ{font-size:1.35rem;line-height:1.45;margin:0}' +
    '.tqMic{margin-top:16px;display:flex;gap:12px;align-items:center;min-height:56px}.tqOrb{flex:0 0 46px;height:46px;border-radius:50%;background:#1b2a3f;display:grid;place-items:center;font-size:1.3rem;border:2px solid #2a3b55}.tqOrb.on{background:#0f3d38;border-color:#2de2c8;box-shadow:0 0 0 6px rgba(45,226,200,.15);animation:tqp 1.4s infinite}.tqOrb.talk{border-color:#f0b429;animation:tqp 1s infinite}@keyframes tqp{50%{transform:scale(1.07)}}' +
    '.tqSay{flex:1;font-size:.98rem;line-height:1.45;min-height:1.4em}.tqSay i{opacity:.6}' +
    '.tqType{display:flex;gap:8px;margin-top:12px}.tqType input{flex:1;font:inherit;padding:11px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0b111b;color:inherit;min-width:0}.tqType button{font:inherit;padding:10px 16px;border-radius:10px;border:0;background:#2de2c8;color:#06201c;font-weight:700;cursor:pointer}' +
    '.tqAct{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.tqAct button{font:inherit;font-size:.84rem;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;cursor:pointer}' +
    '.tqRes{margin-top:14px;border-radius:12px;padding:12px 14px;font-size:.96rem;line-height:1.5;border:1px solid}.tqRes.good{background:#0d2a22;border-color:#1f7a5e}.tqRes.part{background:#2a2410;border-color:#8a6d12}.tqRes.miss{background:#2c1317;border-color:#8c2f3b}.tqRes b{display:block;margin-bottom:3px}' +
    '.tqSum li{margin:6px 0;line-height:1.45}.tqBig{font-size:2.4rem;font-weight:800;margin:4px 0}.tqMiss{margin-top:10px;display:grid;gap:8px}.tqMiss div{background:#101826;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px 12px;font-size:.88rem;line-height:1.45}';

  function build() {
    if (root) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'tqRoot'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Talk quiz');
    root.innerHTML = '<div class="tqBar"><b>🎙 Talk quiz</b><button type="button" id="tqMute" aria-pressed="false">🔊 Voice on</button><button type="button" id="tqX">Close</button></div><div class="tqMain"><div class="tqIn" id="tqIn"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#tqX')) { close(); return; }
      if (t.closest('#tqMute')) { Q = Q || {}; setQuiet(!Q.quiet); return; }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root && !root.hidden && !document.querySelector('.sheet.open,#calcPopup.open,.modal.open,.modal.on')) close(); }, true);
  }
  function setQuiet(on) {
    Q.quiet = !!on; var b = root.querySelector('#tqMute'); if (b) { b.textContent = on ? '🔇 Voice off' : '🔊 Voice on'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (on && V && V.hush) V.hush();
  }
  function level(o) { return (o && o.s && o.s.name) ? o.s.name + ' ' + (o.s.code || '') : 'Quiz'; }
  function decks() {
    var all = (EV.SUBJ || []).filter(function (o) { return EV.cardsFor(o).length >= 8; });
    var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean);
    var first = rec.filter(function (o, i, a) { return a.indexOf(o) === i && all.indexOf(o) >= 0; });
    return first.concat(all.filter(function (o) { return first.indexOf(o) < 0; }));
  }

  /* ------------------------------ screens ------------------------------ */
  function pick(hintRef) {
    stopAll(); Q = { stage: 'pick', n: (Q && Q.n) || 8, quiet: !!(Q && Q.quiet) };
    var list = decks(), mic = V && V.micOK && V.micOK();
    var h = '<h2 class="tqH">Talk quiz</h2><p class="tqSub">Knovo asks a question out loud. You answer out loud. Get two right in a row and the questions get harder; miss one and they get easier. ' +
      (mic ? 'Your browser will ask to use the microphone.' : 'This browser cannot listen, so you will type your answers instead. Knovo still reads the questions.') + ' It costs no Knovo credits.</p>' +
      '<div class="tqOpt" role="group" aria-label="How many questions"><span>Questions:</span>' + [5, 8, 12].map(function (n) { return '<button type="button" data-n="' + n + '" class="' + (Q.n === n ? 'on' : '') + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="tqGrid">' + list.map(function (o) { return '<button class="tqPick" type="button" data-ref="' + esc(o.ref) + '"><span style="font-size:1.4rem">' + (o.s.icon || '📘') + '</span><span><b>' + esc(o.s.name) + '</b><small>' + esc(o.s.code || '') + '</small></span></button>'; }).join('') + '</div>';
    if (!list.length) h += '<p class="tqSub">No flashcard decks are loaded yet.</p>';
    $in().innerHTML = h;
    $in().onclick = function (e) {
      var n = e.target.closest('[data-n]'); if (n) { Q.n = +n.dataset.n; [].forEach.call($in().querySelectorAll('[data-n]'), function (b) { b.classList.toggle('on', b === n); }); return; }
      var p = e.target.closest('[data-ref]'); if (p) start(EV.BYREF[p.dataset.ref]);
    };
    if (hintRef && EV.BYREF[hintRef]) { var b = $in().querySelector('[data-ref="' + hintRef + '"]'); if (b) b.focus(); }
  }
  function $in() { return root.querySelector('#tqIn'); }

  function start(o) {
    if (!o) return;
    var cards = EV.cardsFor(o); if (cards.length < 4) return;
    var keep = Q ? { n: Q.n, quiet: Q.quiet } : { n: 8 };
    Q = { stage: 'ask', o: o, cards: cards, n: keep.n || 8, quiet: !!keep.quiet, i: 0, tier: 1, run: 0, used: {}, res: [], buf: '', busy: false };
    if (V && V.micOK && V.micOK()) V.micOn();
    if (V && V.capture) V.capture(heard, partial);
    EV.talkQuizOpen = true;
    next();
  }
  function pickCard() {
    var tryT = [Q.tier, Q.tier - 1, Q.tier + 1, Q.tier - 2, Q.tier + 2, 1, 2, 3, 4], t, i, pool;
    for (i = 0; i < tryT.length; i++) {
      t = tryT[i]; if (t < 1 || t > 4) continue;
      pool = Q.cards.filter(function (c) { return c.d === t && !Q.used[c.key]; });
      if (pool.length) {
        var fresh = pool.filter(function (c) { return !EV.cardKnown(c.key); });
        /* fresh.js: a card from an earlier Talk quiz does not come back until every card of this level has been asked */
        if (EV.fresh && EV.fresh.pick) {
          try {
            var num = function (c) { return Q.cards.indexOf(c); };
            var got = EV.fresh.pick(Q.o, 1, { tiers: [t], spread: false, avoid: Q.cards.filter(function (c) { return Q.used[c.key]; }).map(num), prefer: fresh.map(num) });
            var card = Q.cards[got[0]]; if (card && card.d === t && !Q.used[card.key]) return card;
          } catch (e) { }
        }
        pool = fresh.length ? fresh : pool; return pool[Math.floor(Math.random() * pool.length)];
      }
    }
    return null;
  }
  function next() {
    clearTimeout(tm); Q.buf = ''; Q.busy = false;
    if (Q.i >= Q.n) { summary(); return; }
    var c = pickCard(); if (!c) { summary(); return; }
    Q.used[c.key] = 1; Q.card = c; Q.stage = 'ask'; Q.hinted = false; Q.revealed = false; Q.stuck = 0;
    var typed = !(V && V.micOK && V.micOK());
    $in().innerHTML = '<div class="tqHud"><span>Question <b>' + (Q.i + 1) + '</b> of ' + Q.n + '</span><span>Level <b>' + TIERS[c.d] + '</b></span><span>Score <b id="tqScore">' + score() + '</b></span></div>' +
      '<div class="tqCard"><p class="tqTp">' + esc(level(Q.o)) + (c.tp ? ' · ' + esc(c.tp) : '') + '</p><p class="tqQ" id="tqQ">' + esc(c.q) + '</p>' +
      '<div class="tqMic"><div class="tqOrb" id="tqOrb" aria-hidden="true">🎙</div><div class="tqSay" id="tqSay" aria-live="polite"></div></div>' +
      '<form class="tqType" id="tqForm" autocomplete="off"><input id="tqTxt" placeholder="' + (typed ? 'Type your answer' : 'Or type your answer here') + '" aria-label="Your answer"><button type="submit">Answer</button></form>' +
      '<div class="tqAct"><button type="button" data-a="repeat">↻ Repeat</button><button type="button" data-a="hint">💡 Hint</button><button type="button" data-a="skip">Skip</button><button type="button" data-a="show">Show answer</button><button type="button" data-a="stop">Finish</button></div></div><div id="tqOut"></div>';
    $in().onclick = function (e) { var a = e.target.closest('[data-a]'); if (a) action(a.dataset.a); };
    $in().querySelector('#tqForm').onsubmit = function (e) { e.preventDefault(); var i = $in().querySelector('#tqTxt'); var v = i.value.trim(); if (v) { Q.buf = v; i.value = ''; judge(); } };
    ask(true);
  }
  function score() { var s = 0; Q.res.forEach(function (r) { s += r.v === 'good' ? 1 : r.v === 'part' ? 0.5 : 0; }); return s % 1 ? s.toFixed(1) : String(s); }
  function status(html, mode) { var s = $in().querySelector('#tqSay'), o = $in().querySelector('#tqOrb'); if (s) s.innerHTML = html || ''; if (o) { o.classList.toggle('on', mode === 'listen'); o.classList.toggle('talk', mode === 'talk'); } }

  /* say something, then run cb; with the voice off or unavailable it just waits a moment */
  function speak(text, cb) {
    stopSay && stopSay(); stopSay = null;
    if (Q && Q.quiet || !V || !V.sayWait || !('speechSynthesis' in window)) { setTimeout(function () { cb && cb(); }, 350); return; }
    var dead = false; stopSay = V.sayWait(text, function () { if (!dead) { dead = true; cb && cb(); } });
  }
  function ask(first) {
    var c = Q.card; Q.stage = 'listen'; Q.heardOk = false;
    status('<i>Asking…</i>', 'talk');
    speak((first ? 'Question ' + (Q.i + 1) + '. ' : '') + c.q, function () {
      if (!Q || Q.card !== c || Q.stage !== 'listen') return;
      status(V && V.micOK && V.micOK() ? '<i>Listening… say your answer.</i>' : '<i>Type your answer below.</i>', V && V.micOK && V.micOK() ? 'listen' : '');
      clearTimeout(tm); tm = setTimeout(nudge, 22000);
      var i = $in().querySelector('#tqTxt'); if (i && !(V && V.micOK && V.micOK())) i.focus();
    });
  }
  function nudge() {
    if (!Q || Q.stage !== 'listen' || Q.buf) return;
    Q.stuck++;
    if (Q.stuck === 1) { status('<i>Still listening. Say your answer, or say “skip”, “hint” or “repeat”.</i>', 'listen'); speak('Say your answer, or say skip.', function () { tm = setTimeout(nudge, 20000); }); }
    else { tm = setTimeout(nudge, 30000); }
  }

  /* what the microphone hears */
  function partial(t) { if (Q && Q.stage === 'listen') status('<b>' + esc(t) + '</b>', 'listen'); }
  function heard(t) {
    if (!Q || Q.stage !== 'listen') return;
    var n = String(t).toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(skip|pass|next|next question|move on)$/.test(n)) return action('skip');
    if (/^(repeat|say (it )?again|repeat (that|the question)|again|come again|pardon)$/.test(n)) return action('repeat');
    if (/^(hint|give me a hint|a hint|help)$/.test(n)) return action('hint');
    if (/^(show (me )?(the )?answer|what is the answer|what'?s the answer|tell me the answer)$/.test(n) || /^(i (do not|dont|don't) know|no idea|i have no idea|i'?m not sure|not sure|dunno)\b/.test(n)) return action('show');
    if (/^(stop|finish|end|quit|exit|that'?s enough|i'?m done|stop the quiz|end the quiz|finish the quiz)$/.test(n)) return action('stop');
    Q.buf = (Q.buf ? Q.buf + ' ' : '') + t; status('<b>' + esc(Q.buf) + '</b>', 'listen');
    clearTimeout(tm); tm = setTimeout(judge, 1700); /* a pause means the answer is finished */
  }

  function action(a) {
    if (!Q || !Q.card) return;
    clearTimeout(tm);
    if (a === 'repeat') { if (Q.stage === 'listen') ask(false); return; }
    if (a === 'hint') {
      if (Q.stage !== 'listen') return;
      var ks = EV.judge('', Q.card.a).missing, w = ks[0] || '', h = w ? 'Hint: one key word starts with “' + w.charAt(0).toUpperCase() + '” and has ' + w.length + ' letters.' : 'Hint: think about the definition.';
      Q.hinted = true; status('<b>' + esc(h) + '</b>', 'listen'); speak(h, function () { status('<i>Listening…</i>', 'listen'); tm = setTimeout(nudge, 22000); }); return;
    }
    if (a === 'stop') { summary(); return; }
    if (a === 'skip') return finish('miss', 'Skipped.', true);
    if (a === 'show') return finish('miss', '', true);
  }
  function judge() {
    if (!Q || Q.stage !== 'listen' || !Q.buf) return;
    var r = EV.judge(Q.buf, Q.card.a); finish(r.verdict, '', false, r);
  }

  function finish(v, lead, gaveUp, r) {
    if (!Q || Q.busy) return; Q.busy = true; Q.stage = 'result'; clearTimeout(tm);
    var c = Q.card, ans = EV.shortAnswer(c.a), say, cls = v, head, extra = '';
    if (v === 'good') { head = ['Correct!', 'Spot on.', 'Yes, that is right.', 'Well done.'][Q.i % 4]; say = head; if (r && r.missing.length && r.ratio < 0.9) { extra = 'Also worth saying: ' + r.missing.slice(0, 3).join(', ') + '.'; say += ' ' + extra; } }
    else if (v === 'part') { head = 'Nearly.'; extra = (r && r.missing.length ? 'You did not mention: ' + r.missing.slice(0, 3).join(', ') + '. ' : '') + 'The answer is: ' + ans; say = head + ' ' + extra; }
    else { head = gaveUp && lead ? lead : 'Not this time.'; extra = 'The answer is: ' + ans; say = head + ' ' + extra; }
    Q.res.push({ c: c, v: v, said: Q.buf || '' });
    try { EV.reviewCard(c.key, v === 'good'); } catch (e) { }
    if (v === 'good') { Q.run++; if (Q.run >= 2 && Q.tier < 4) { Q.tier++; Q.run = 0; } } else if (v === 'miss') { Q.run = 0; if (Q.tier > 1) Q.tier--; } else Q.run = 0;
    var sc = $in().querySelector('#tqScore'); if (sc) sc.textContent = score();
    status('', '');
    $in().querySelector('#tqOut').innerHTML = '<div class="tqRes ' + cls + '"><b>' + esc(head) + '</b>' + esc(extra) + (v !== 'good' ? '<br><span style="opacity:.75">Full answer: ' + esc(c.a) + '</span>' : '') + '</div>';
    var act = $in().querySelector('.tqAct'); if (act) act.innerHTML = '<button type="button" data-a="go">' + (Q.i + 1 >= Q.n ? 'See my score' : 'Next question') + '</button><button type="button" data-a="stop">Finish</button>';
    $in().onclick = function (e) { var a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'go') { stopSay && stopSay(); next(); } else if (a.dataset.a === 'stop') summary(); };
    Q.i++; var idx = Q.i;
    speak(say, function () { if (Q && Q.stage === 'result' && Q.i === idx) { next(); } });
  }

  function summary() {
    if (!Q) return; clearTimeout(tm); stopSay && stopSay(); stopSay = null; if (V && V.release) V.release(); EV.talkQuizOpen = false;
    var res = Q.res, n = res.length, sc = score(), best = 1; res.forEach(function (r) { best = Math.max(best, r.c.d); });
    Q.stage = 'sum';
    ST.tq = ST.tq || { sessions: 0, best: 0 }; if (n) { ST.tq.sessions++; ST.tq.d = EV.today(); ST.tq.last = { ref: Q.o.ref, score: Number(sc), of: n }; } EV.save && EV.save();
    var missed = res.filter(function (r) { return r.v !== 'good'; });
    var line = !n ? 'No questions answered this time.' : 'You got ' + sc + ' out of ' + n + '. The hardest level you reached was ' + TIERS[best] + '.';
    $in().innerHTML = '<div class="tqSum"><h2 class="tqH">Quiz finished</h2><div class="tqBig">' + sc + ' / ' + n + '</div><p class="tqSub">' + esc(line) + '</p>' +
      (missed.length ? '<b>Cards to look at again</b><div class="tqMiss">' + missed.map(function (r) { return '<div><b>' + esc(r.c.q) + '</b><br>' + esc(r.c.a) + '</div>'; }).join('') + '</div>' : n ? '<p>🎉 No misses. Try a harder subject or a longer quiz.</p>' : '') +
      '<div class="tqAct" style="margin-top:16px"><button type="button" data-a="again">Play again</button><button type="button" data-a="other">Pick another subject</button>' + (missed.length ? '<button type="button" data-a="explain">✦ Ask Knovo to explain my misses</button>' : '') + '<button type="button" data-a="close">Close</button></div></div>';
    $in().onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'again') start(Q.o); else if (a === 'other') pick(); else if (a === 'close') close();
      else if (a === 'explain') { var list = missed.slice(0, 5).map(function (r, i) { return (i + 1) + '. ' + r.c.q + ' (model answer: ' + r.c.a + ')'; }).join('\n'); close(); if (EV.askKnovo) EV.askKnovo('I missed these in my ' + level(Q.o) + ' talk quiz. Explain each one simply and test me:\n' + list); }
    };
    if (n) speak(line, null);
    if (EV.coach && EV.coach.refresh) EV.coach.refresh();
  }

  function stopAll() { clearTimeout(tm); stopSay && stopSay(); stopSay = null; if (V && V.hush) V.hush(); if (V && V.release) V.release(); EV.talkQuizOpen = false; }
  function open(hintRef) {
    build(); root.hidden = false; document.body.style.overflow = 'hidden'; document.body.classList.add('tqOpen');
    var ref = hintRef || (EV.route && EV.route.o && EV.route.o.ref) || '';
    pick(ref);
  }
  function close() { if (!root) return; stopAll(); root.hidden = true; document.body.style.overflow = ''; document.body.classList.remove('tqOpen'); Q = null; }
  EV.talkQuiz = { open: open, close: close, state: function () { return Q; } };
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-talkquiz]'); if (t) { e.preventDefault(); open(t.dataset.talkquiz || ''); } });
})();
