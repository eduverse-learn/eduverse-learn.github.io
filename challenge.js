/* EduVerse · challenge.js: squad challenges (the "Squad challenges" section of the Squads page). Needs server-changes/squad-challenges.sql (after squads.sql).
   A squad member starts a challenge: a subject and 5 to 12 flashcards. Everyone in the squad answers the same questions
   (typed) within a time window and the squad sees a friendly leaderboard. Answers are checked with EV.judge() (grade.js).
   Scores are worked out in the browser, so this is a game between friends; it never gives XP. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.judge) return;
  var ST = EV.ST, esc = EV.esc, $ = EV.$;
  var CH = { cur: undefined, err: '', busy: false, timer: 0, again: 0, n: 8, hours: 24, ref: '' };
  var TIERS = ["", "Fresh Spawn", "Aura Farmer", "Main Character", "Final Boss"];

  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === 'PGRST202' || /could not find|schema cache/i.test(e.message || '');
      var x = new Error(missing ? 'setup' : (e.message || 'Something went wrong')); x.setup = missing; throw x;
    });
  }
  function secsLeft(iso) { return Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 1000)); }
  function left(iso) { var s = secsLeft(iso); if (s <= 0) return 'finished'; var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h >= 1 ? h + ' h ' + m + ' min left' : Math.max(1, m) + ' min left'; }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function decks() { return (EV.SUBJ || []).filter(function (o) { return EV.cardsFor(o).length >= 12; }); }
  function rank(n) { return n === 0 ? '🥇' : n === 1 ? '🥈' : n === 2 ? '🥉' : (n + 1); }

  /* choose the questions: a spread from easy to hard, as indexes into the subject's deck */
  function choose(o, n) {
    var cs = EV.cardsFor(o), by = { 1: [], 2: [], 3: [], 4: [] };
    /* fresh.js: cards this student has not been asked yet come first, and none comes back before all the others */
    if (EV.fresh && EV.fresh.pick) { try { var fp = EV.fresh.pick(o, n); if (fp.length === Math.min(n, cs.length)) return { picks: fp, deck: cs.length }; } catch (e) { } }
    cs.forEach(function (c, i) { (by[c.d] || by[1]).push(i); });
    var want = { 1: Math.round(n * 0.25), 2: Math.round(n * 0.3), 3: Math.round(n * 0.3), 4: 0 }; want[4] = Math.max(0, n - want[1] - want[2] - want[3]);
    var pick = [];
    [1, 2, 3, 4].forEach(function (d) { var a = by[d].slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } pick = pick.concat(a.slice(0, want[d])); });
    if (pick.length < n) { var rest = cs.map(function (c, i) { return i; }).filter(function (i) { return pick.indexOf(i) < 0; }); while (pick.length < n && rest.length) pick.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]); }
    return { picks: pick, deck: cs.length };
  }

  /* A finished score stays on the device until the server has it, so a lost connection does not lose the student's one go.
     Resolves '' when it is on the leaderboard; rejects with the reason (final: true when trying again cannot help). */
  function handIn() {
    var w = ST.chWaiting; if (!w || w.u !== (LV.user() || {}).email) return Promise.resolve('');
    function clear() { if (ST.chWaiting && ST.chWaiting.id === w.id) { delete ST.chWaiting; if (EV.save) EV.save(); } }
    return LV.rpc('eduverse_challenge_submit', { p_id: w.id, p_score: w.score, p_total: w.total, p_secs: w.secs }).then(function () { clear(); return ''; }, function (e) {
      if (/already took/i.test(e.message || '')) { clear(); return ''; }        /* it arrived; only the answer was lost */
      var missing = e.status === 404 || e.code === 'PGRST202' || /could not find|schema cache/i.test(e.message || '');
      var x = new Error(missing ? 'Squad challenges are not ready yet.' : e.message); x.final = !missing && e.status === 400; if (x.final) clear(); throw x;
    });
  }

  /* ----------------------------- the squad page card ----------------------------- */
  function mount(box) {
    if (!box) return;
    box.innerHTML = '<div class="card stack"><h3>⚔️ Squad challenge</h3><p class="small muted">Loading…</p></div>';
    load(box);
  }
  function stop() { clearInterval(CH.timer); clearTimeout(CH.again); CH.timer = 0; CH.again = 0; }
  /* nothing keeps running once the student has left the Squads page */
  window.addEventListener('hashchange', function () { setTimeout(function () { if (!EV.route || EV.route.name !== 'squad') stop(); }, 0); });
  function load(box) {
    stop();
    rpc('eduverse_challenge_current').then(function (r) { CH.cur = r || null; CH.err = ''; paint(box); }, function (e) { CH.cur = null; CH.err = e.setup ? 'setup' : (e.message || 'Could not load the challenge.'); paint(box); });
  }
  function paint(box) {
    if (!box.isConnected) return;
    var c = CH.cur, h = '<div class="card stack"><div class="hd"><h3>⚔️ Squad challenge</h3>' + (c && c.active ? '<span class="pill gold" id="chLeft">' + esc(left(c.ends_at)) + '</span>' : '') + '</div>';
    if (CH.err === 'setup') { box.innerHTML = h + '<p class="small muted">Squad challenges are almost ready. The squad challenges database step has not been finished yet.</p></div>'; return; }
    if (CH.err) { box.innerHTML = h + '<p class="small" style="color:var(--bad)">' + esc(CH.err) + '</p><button class="btn sm" type="button" id="chRetry">Try again</button></div>'; wire(box); return; }
    if (c) {
      var me = (c.scores || []).filter(function (s) { return s.is_me; })[0], taken = !!me || (ST.chTaken && ST.chTaken[c.id]);
      var waiting = c.active && !me && ST.chWaiting && ST.chWaiting.id === c.id && ST.chWaiting.u === (LV.user() || {}).email ? ST.chWaiting : null;
      h += '<p style="margin:0"><b>' + esc(c.title) + '</b> <span class="small muted">· ' + (c.picks || []).length + ' questions · ' + (c.scores || []).length + ' of ' + c.members + ' have answered</span></p>';
      if (c.scores && c.scores.length) h += '<div class="chBoard">' + c.scores.map(function (s, i) { return '<div class="sqMem' + (s.is_me ? ' me' : '') + '"><span class="sqRank">' + rank(i) + '</span><div><b>' + esc(s.name) + (s.is_me ? ' (you)' : '') + '</b><div class="small muted">' + mmss(s.secs) + '</div></div><b>' + s.score + ' / ' + s.total + '</b></div>'; }).join('') + '</div>';
      else h += '<p class="small muted" style="margin:0">Nobody has answered yet. Be the first.</p>';
      if (c.active && !taken) h += '<div class="row"><button class="btn gold" type="button" id="chTake">Take the challenge</button></div><p class="small muted" style="margin:0">Type your answers. Knovo checks the key words, so write the important facts. You get one go.</p>';
      else if (waiting) h += '<p class="small" id="chWaitMsg" style="margin:0">Your score of ' + Number(waiting.score) + ' / ' + Number(waiting.total) + ' has not reached your squad yet.</p><div class="row"><button class="btn gold" type="button" id="chSend">Hand it in</button></div>';
      else if (c.active) h += '<p class="small muted" style="margin:0">You have answered. This leaderboard updates as your friends finish.</p>';
      else h += '<p class="small muted" style="margin:0">This challenge has finished.' + (c.scores && c.scores[0] ? ' 🏆 <b>' + esc(c.scores[0].name) + '</b> won with ' + c.scores[0].score + ' / ' + c.scores[0].total + '.' : '') + '</p>';
      if (!c.active) h += newForm();
    } else h += '<p class="small muted" style="margin:0">Pick a subject and send your squad the same flashcard questions. Everyone answers, and the squad sees who scored best.</p>' + newForm();
    box.innerHTML = h + '<div class="small" id="chMsg"></div></div>'; wire(box);
    stop();
    if (c && c.active) CH.timer = setInterval(function () { if (!box.isConnected || (EV.route && EV.route.name !== 'squad')) { stop(); return; } var el = $('#chLeft', box); if (el) el.textContent = left(c.ends_at); }, 30000);
    if (c && c.active) CH.again = setTimeout(function () { CH.again = 0; if (box.isConnected && !document.getElementById('chRoot')) rpc('eduverse_challenge_current').then(function (r) { if (r && CH.cur && r.id === CH.cur.id && JSON.stringify(r.scores) !== JSON.stringify(CH.cur.scores)) { CH.cur = r; paint(box); } }, function () { }); }, 25000);
  }
  function newForm() {
    var list = decks(); if (!CH.ref && list.length) { var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean).filter(function (o) { return list.indexOf(o) >= 0; })[0]; CH.ref = (rec || list[0]).ref; }
    return '<div class="chForm" style="display:grid;gap:9px;margin-top:6px"><label class="field" for="chRef">Subject<select id="chRef">' + list.map(function (o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === CH.ref ? ' selected' : '') + '>' + esc(o.s.name + ' ' + (o.s.code || '')) + '</option>'; }).join('') + '</select></label>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap"><label class="field" for="chN" style="margin:0">Questions<select id="chN">' + [5, 8, 12].map(function (n) { return '<option value="' + n + '"' + (n === CH.n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" for="chH" style="margin:0">Time to answer<select id="chH">' + [[1, '1 hour'], [24, '1 day'], [72, '3 days']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === CH.hours ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><button class="btn teal" type="button" id="chStart">Start a challenge</button></div></div>';
  }
  function wire(box) {
    box.onclick = function (e) {
      var t = e.target;
      if (t.closest('#chRetry')) { mount(box); return; }
      if (t.closest('#chTake')) { play(box); return; }
      if (t.closest('#chSend')) {
        var btn = t.closest('#chSend'); btn.disabled = true;
        handIn().then(function () { EV.toast('Your score is on the squad leaderboard.'); load(box); }, function (er) { EV.toast(er.message); if (er.final) load(box); else btn.disabled = false; });
        return;
      }
      if (t.closest('#chStart')) {
        if (CH.busy) return; var o = EV.BYREF[$('#chRef', box).value]; if (!o) return;
        CH.n = +$('#chN', box).value; CH.hours = +$('#chH', box).value; CH.ref = o.ref;
        var ch = choose(o, CH.n); CH.busy = true;
        rpc('eduverse_challenge_create', { p_ref: o.ref, p_picks: ch.picks, p_deck: ch.deck, p_title: o.s.name + ' ' + (o.s.code || ''), p_hours: CH.hours }).then(function () { CH.busy = false; EV.toast('⚔️ Challenge started. Tell your squad!'); load(box); }, function (er) { CH.busy = false; var m = $('#chMsg', box); if (m) { m.textContent = er.setup ? 'Squad challenges are not ready yet.' : er.message; m.style.color = 'var(--bad)'; } });
      }
    };
    box.onchange = function (e) { var r = e.target.closest('#chRef'); if (r) CH.ref = r.value; };
  }

  /* ----------------------------- taking the challenge ----------------------------- */
  var CSS = 'body.chOpen #voiceAsk,body.chOpen #voiceFloat{display:none!important}#chRoot{position:fixed;inset:0;z-index:9990;background:#080c13;color:#eef1f6;display:flex;flex-direction:column;font-family:inherit}.chBar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.12);background:#0e1522}.chBar b{flex:1}.chBar button{font:inherit;font-size:.84rem;min-height:40px;padding:7px 15px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;cursor:pointer}' +
    '.chMain{flex:1;overflow:auto;padding:18px 16px 28px;display:flex;justify-content:center}.chIn{width:100%;max-width:720px}.chCard{background:#101826;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:18px}.chQ{font-size:1.3rem;line-height:1.45;margin:6px 0 12px}.chTp{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:#f0b429;margin:0}' +
    '.chIn textarea{width:100%;box-sizing:border-box;min-height:110px;font:inherit;padding:11px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0b111b;color:inherit;resize:vertical}.chIn .go{margin-top:10px;font:inherit;min-height:44px;padding:10px 18px;border-radius:10px;border:0;background:#2de2c8;color:#06201c;font-weight:700;cursor:pointer}' +
    '.chHud{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.chHud span{font-size:.78rem;padding:4px 11px;border-radius:999px;background:#131d2e;border:1px solid rgba(255,255,255,.12)}.chHud b{color:#f0b429}.chBig{font-size:2.4rem;font-weight:800;margin:4px 0}' +
    '.chRev{display:grid;gap:8px;margin-top:12px}.chRev div{background:#101826;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px 12px;font-size:.88rem;line-height:1.45}.chRev .g{border-color:#1f7a5e}.chRev .p{border-color:#8a6d12}.chRev .m{border-color:#8c2f3b}';
  var P = null;
  function play(box) {
    var c = CH.cur; if (!c || !c.active) return;
    var o = EV.BYREF[c.ref]; if (!o) { EV.toast('That subject is not on this device.'); return; }
    var cs = EV.cardsFor(o), qs = (c.picks || []).map(function (i) { return cs[i]; }).filter(Boolean);
    if (qs.length < (c.picks || []).length || !qs.length) { EV.toast('This challenge needs a newer version of EduVerse. Reload the page and try again.'); return; }
    if (!document.getElementById('chStyle')) { var st = document.createElement('style'); st.id = 'chStyle'; st.textContent = CSS; document.head.appendChild(st); }
    var root = document.getElementById('chRoot'); if (root) root.remove();
    root = document.createElement('div'); root.id = 'chRoot'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Squad challenge');
    root.innerHTML = '<div class="chBar"><b>⚔️ ' + esc(c.title) + '</b><span class="small" id="chClock">0:00</span><button type="button" id="chX">Leave</button></div><div class="chMain"><div class="chIn" id="chIn"></div></div>';
    document.body.appendChild(root); document.body.style.overflow = 'hidden'; document.body.classList.add('chOpen');
    P = { c: c, qs: qs, i: 0, res: [], t0: Date.now(), box: box };
    var clock = setInterval(function () { var k = document.getElementById('chClock'); if (k) k.textContent = mmss((Date.now() - P.t0) / 1000); else clearInterval(clock); }, 1000);
    function leave() { clearInterval(clock); var r = document.getElementById('chRoot'); if (r) r.remove(); document.body.style.overflow = ''; document.body.classList.remove('chOpen'); P = null; if (box.isConnected) load(box); }
    root.querySelector('#chX').onclick = function () {
      if (!P || P.done) { leave(); return; }
      var mine = P;
      EV.ask({ icon: '🏁', title: 'Leave the challenge?', text: 'You only get one go, so your score will not count.', ok: 'Leave anyway', no: 'Keep going' }).then(function (yes) { if (yes && P === mine) leave(); });
    };
    ask(); P.leave = leave;
    function ask() {
      var q = P.qs[P.i];
      if (EV.fresh && EV.fresh.seen) { try { EV.fresh.seen(o, c.picks[P.i]); } catch (e) { } }   /* this card now counts as shown on this device */
      document.getElementById('chIn').innerHTML = '<div class="chHud"><span>Question <b>' + (P.i + 1) + '</b> of ' + P.qs.length + '</span><span>Level <b>' + TIERS[q.d] + '</b></span></div><div class="chCard"><p class="chTp">' + esc(q.tp || c.title) + '</p><p class="chQ">' + esc(q.q) + '</p><label class="sr" for="chA" style="position:absolute;left:-9999px">Your answer</label><textarea id="chA" placeholder="Type your answer. Include the key facts." autocomplete="off"></textarea><button class="go" type="button" id="chGo">' + (P.i + 1 >= P.qs.length ? 'Finish' : 'Next') + '</button></div>';
      var a = document.getElementById('chA'); a.focus();
      document.getElementById('chGo').onclick = function () { var v = a.value.trim(), r = EV.judge(v, q.a); P.res.push({ q: q, said: v, v: r.verdict, miss: r.missing }); P.i++; if (P.i >= P.qs.length) done(); else ask(); };
    }
    function done() {
      P.done = true; clearInterval(clock);
      var sc = 0; P.res.forEach(function (r) { sc += r.v === 'good' ? 1 : r.v === 'part' ? 0.5 : 0; });
      var secs = Math.round((Date.now() - P.t0) / 1000), total = P.qs.length;
      document.getElementById('chIn').innerHTML = '<div class="chCard"><h2 style="margin:0">Your score</h2><div class="chBig">' + sc + ' / ' + total + '</div><p class="small muted" id="chSub">Time ' + mmss(secs) + '. Handing it in…</p><div class="chRev">' + P.res.map(function (r) { return '<div class="' + (r.v === 'good' ? 'g' : r.v === 'part' ? 'p' : 'm') + '"><b>' + esc(r.q.q) + '</b><br><span style="opacity:.8">You: ' + esc(r.said || '(no answer)') + '</span><br>Answer: ' + esc(r.q.a) + '</div>'; }).join('') + '</div><button class="go" type="button" id="chDone" disabled>Back to my squad</button></div>';
      ST.chTaken = ST.chTaken || {}; ST.chTaken[c.id] = 1; ST.chWaiting = { u: (LV.user() || {}).email, id: c.id, score: sc, total: total, secs: secs }; if (EV.save) EV.save();
      function note(text) { var s = document.getElementById('chSub'); if (s) s.textContent = 'Time ' + mmss(secs) + '. ' + text; }
      handIn().then(function () { note('Your score is on the squad leaderboard.'); }, function (er) { note(er.final ? er.message : er.message + ' Your score is kept: hand it in from your squad page.'); })
        .then(function () { var d = document.getElementById('chDone'); if (d) { d.disabled = false; d.onclick = leave; } });
    }
  }
  EV.challenge = { mount: mount, choose: choose, state: function () { return CH; } };
})();
