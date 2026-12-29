/* EduVerse — Answer checker for mock papers.
   Opens as the "Check answers" tab in the workspace of any paper that has a mark scheme.
   - Multiple choice: marked exactly against the answer key read from the mark scheme PDF. No AI judgement.
   - Written answers: typed text, photos or a PDF of the student's work. The AI may only award marks that are in the
     paper's own mark scheme, and must quote the student's words for every mark. Quotes are checked against the typed text.
     Anything uncertain is left for the student to confirm. Scores are a guide, not an official mark. */
(function () {
  'use strict';
  var EV = window.EV = window.EV || {}, L = window.EVLive;
  var CSS = '.ck label.mute{display:block;margin-top:10px}.ck select{width:100%;box-sizing:border-box;font:inherit;color:inherit;background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.35);border-radius:8px;padding:9px;margin:6px 0}.ck select option{color:#14202e;background:#fff}.ck{padding:12px;font-size:.9rem;line-height:1.45;color:inherit}.ck h4{margin:0 0 6px;font-size:1rem}.ck .mute{opacity:.72;font-size:.82rem}' +
    '.ck textarea,.ck input[type=text]{width:100%;box-sizing:border-box;font:inherit;color:inherit;background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.35);border-radius:8px;padding:8px;margin:6px 0}.ck textarea{min-height:120px;resize:vertical}' +
    '.ck .r{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}.ck button,.ck label.b{font:inherit;font-size:.84rem;font-weight:600;padding:7px 12px;border-radius:8px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;cursor:pointer}' +
    '.ck .go{background:#f0b429;border-color:#f0b429;color:#16120a}.ck .tab.on{background:#12263f;color:#fff;border-color:#12263f}' +
    '.ck .mq{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}.ck .mq div{display:flex;align-items:center;gap:4px;border:1px solid rgba(127,127,127,.3);border-radius:8px;padding:4px 6px}.ck .mq b{min-width:22px}' +
    '.ck .mq button{padding:3px 8px;min-width:30px}.ck .mq button.on{background:#12263f;color:#fff;border-color:#12263f}.ck .mq .ok button.on{background:#17803d;border-color:#17803d}.ck .mq .no button.on{background:#b4281f;border-color:#b4281f}' +
    '.ck .sc{display:flex;align-items:baseline;gap:8px;margin:10px 0 4px}.ck .sc b{font-size:2rem;line-height:1}.ck .bar{height:8px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden;margin-bottom:10px}.ck .bar i{display:block;height:100%;background:#17803d}' +
    '.ck .qb{border:1px solid rgba(127,127,127,.35);border-radius:10px;padding:10px;margin:10px 0}.ck .qb>b{display:flex;justify-content:space-between;gap:8px}' +
    '.ck .mp{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;border:1px solid rgba(127,127,127,.3);border-radius:8px;padding:8px;margin-top:6px;cursor:pointer}' +
    '.ck .mp .i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:.8rem;background:rgba(127,127,127,.35)}' +
    '.ck .mp.ok{background:rgba(23,128,61,.16);border-color:#17803d}.ck .mp.ok .i{background:#17803d;color:#fff}.ck .mp.no{background:rgba(180,40,31,.14);border-color:#b4281f}.ck .mp.no .i{background:#b4281f;color:#fff}.ck .mp.un{background:rgba(240,180,41,.18);border-color:#f0b429}.ck .mp.un .i{background:#f0b429;color:#16120a}' +
    '.ck mark{background:rgba(240,180,41,.35);color:inherit;border-radius:3px;padding:0 2px}.ck .msg{padding:8px 10px;border-left:3px solid #f0b429;background:rgba(240,180,41,.12);border-radius:4px;margin:8px 0}.ck .err{border-color:#b4281f;background:rgba(180,40,31,.12)}' +
    '.ck .th{display:flex;gap:6px;flex-wrap:wrap}.ck .th span{font-size:.75rem;border:1px solid rgba(127,127,127,.35);border-radius:6px;padding:2px 6px}';
  var cssOn = false;
  function css() { if (cssOn) return; cssOn = true; var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---- reading the paper and mark scheme PDFs (cached) ---- */
  var cache = {};
  function pdfText(path) {
    if (!path) return Promise.resolve('');
    if (cache[path]) return cache[path];
    cache[path] = fetch(EV.pdfView ? EV.pdfView(path) : path).then(function (r) { if (!r.ok) throw new Error('fetch'); return r.blob(); })
      .then(function (b) { return L.pdfOpen(b); })
      .then(function (doc) { var l = []; for (var i = 1; i <= doc.pages; i++) l.push(i); return doc.read(l, null, 0); })
      .then(function (r) { return r.text; })
      .catch(function (e) { delete cache[path]; throw e; });
    return cache[path];
  }

  /* ---- multiple choice key: "Answer key and explanations: 1 C why… 2 D why…" read in order, so numbers inside an explanation cannot confuse it ---- */
  function parseKey(t) {
    /* The answer key is "1 C why… 2 A why… 3 D why…" in order. Try every place a "1 A-D" could start and keep the longest in-order run,
       so a stray "Paper 1 A scientific calculator…" on the cover cannot be mistaken for question 1. */
    var best = [], re1 = /(?:^|\s)1\s+([A-D])(?=\s)/g, m1;
    while ((m1 = re1.exec(t))) {
      var run = [{ n: 1, a: m1[1], at: m1.index, end: re1.lastIndex }], pos = re1.lastIndex;
      for (var n = 2; n <= 100; n++) {
        var re = new RegExp('(?:^|\\s)' + n + '\\s+([A-D])(?=\\s)', 'g'); re.lastIndex = pos;
        var m = re.exec(t); if (!m || m.index - pos > 600) break;
        run.push({ n: n, a: m[1], at: m.index, end: re.lastIndex }); pos = re.lastIndex;
      }
      if (run.length >= best.length) best = run;
    }
    if (best.length < 10) return null;
    best.forEach(function (k, i) { k.why = t.slice(k.end, i + 1 < best.length ? best[i + 1].at : t.length).replace(/\s+/g, ' ').replace(/(Original EduVerse|EDUVERSE MOCK).*$/i, '').trim(); if (k.why.length > 400) k.why = k.why.slice(0, 400) + '…'; });
    return best;
  }

  /* ---- JSON from the AI ---- */
  function parseJSON(txt) {
    var s = String(txt || '').replace(/^```(?:json)?/i, '').replace(/```\s*$/, '').trim(), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) return null; try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function quoteFound(typed, q) {   /* at least 70% of the quoted words appear, in order, in the typed answer */
    var t = ' ' + norm(typed) + ' ', w = norm(q).split(' ').filter(Boolean); if (!w.length) return false;
    var hit = 0, from = 0; w.forEach(function (x) { var i = t.indexOf(' ' + x, from); if (i >= 0) { hit++; from = i + 1; } });
    return hit / w.length >= 0.7;
  }

  var SYSTEM = 'You are an exam marker for EduVerse mock papers. You are given the paper\'s OWN mark scheme, the question paper, and a student\'s answer (typed text and/or photos of handwriting).\n' +
    'RULES (follow all):\n1. Award marks ONLY for mark points that appear in the supplied mark scheme. Never use outside knowledge to add marks. Never exceed the marks for a row.\n' +
    '2. For every mark you award, copy the student\'s exact words that earn it into "evidence". If you cannot quote words the student actually wrote, award 0 for that point.\n' +
    '3. Respect the guidance column: "any two", "do not credit", "accept", ecf, M/A/B marks and level descriptors.\n' +
    '4. If handwriting or the photo is unclear, set status "unsure", award 0 and say what you could not read. Never guess.\n' +
    '5. Mark only the question(s) the student answered (or the one named). Do not mark unanswered questions. If the student gave no answer at all, reply exactly {"questions":[],"noAnswer":true} and nothing else. Never copy the example format below as a real result.\n' +
    '6. For level-marked answers give the level whose descriptor matches and quote the descriptor wording in "note". Be strict and consistent, as a real examiner.\n' +
    '7. "missing" tells the student, in the mark scheme\'s words, what they would need to add to gain each lost mark.\n' +
    'Reply with ONLY this JSON, no other text:\n{"questions":[{"q":"<question number from the paper>","max":<marks for this question>,"points":[{"point":"<this mark point, in short words, taken from the scheme>","marks":<number>,"got":<number>,"status":"awarded|missed|unsure","evidence":"<exact student words, or empty>","missing":"<what to add, or empty>","note":""}],"feedback":"<one or two sentences>"}],"unreadable":false}';

  function readFiles(files, pages, prog) {
    var images = [], texts = [], chain = Promise.resolve(), bad = 0;
    files.forEach(function (f) {
      chain = chain.then(function () {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
          return L.pdfOpen(f).then(function (d) { var list = L.pageList(pages || ('1-' + Math.min(d.pages, 4)), d.pages) || [1];
            return d.read(list.slice(0, 6), function (a, b) { prog('Reading PDF page ' + a + ' of ' + b + '…'); }, 6 - images.length).then(function (r) { if (r.text) texts.push(r.text); r.images.forEach(function (im) { images.push(im); }); }); });
        }
        prog('Preparing photo…');
        return L.imageForAI(f).then(function (im) { images.push(im); });
      }).catch(function () { bad++; });
    });
    return chain.then(function () { return { images: images.slice(0, L.MAX_AI_IMAGES || 6), text: texts.join('\n'), bad: bad }; });
  }

  function mount(host, ctx) {
    css(); host.innerHTML = '<div class="ck"><p class="mute">Loading the mark scheme…</p></div>';
    var root = host.firstChild, KEY = 'ev_chk_v1', msT = '', qpT = '', key = null, mode = 'w', files = [];
    function progress(t) { var p = root.querySelector('#ckP'); if (p) p.textContent = t; }

    Promise.all([pdfText(ctx.ms), pdfText(ctx.path).catch(function () { return ''; })]).then(function (r) {
      msT = r[0]; qpT = r[1]; key = parseKey(msT); findLabels(); mode = key ? 'm' : 'w'; draw();
    }, function () { root.innerHTML = '<div class="msg err">The mark scheme could not be loaded, so answers cannot be checked here. Check your connection and reopen this tab.</div>'; });

    function head() {
      return '<h4>Check my answers</h4><div class="mute">Marked against this paper\'s own mark scheme.' + (key ? '' : ' Written answers are marked by AI, strictly from the scheme, and you confirm anything uncertain.') + '</div>' +
        (key ? '<div class="r"><button class="tab' + (mode === 'm' ? ' on' : '') + '" data-m="m">Multiple choice</button><button class="tab' + (mode === 'w' ? ' on' : '') + '" data-m="w">Written answers</button></div>' : '');
    }
    root.addEventListener('click', function (e) { var t = e.target.closest('[data-m]'); if (t && t.dataset.m !== mode) { mode = t.dataset.m; draw(); } });
    function draw() { return mode === 'm' ? drawMcq() : drawWritten(); }

    /* ---------- multiple choice ---------- */
    function drawMcq() {
      var picks = {}; var done = false;
      root.innerHTML = head() + '<div class="r"><input type="text" id="ckQuick" placeholder="Quick entry, for example: 1C 2D 3A 4B…" aria-label="Quick entry of answers"><button id="ckFill">Fill</button></div>' +
        '<div class="mq" id="ckGrid">' + key.map(function (k) { return '<div data-n="' + k.n + '"><b>' + k.n + '</b>' + 'ABCD'.split('').map(function (c) { return '<button type="button" data-a="' + c + '">' + c + '</button>'; }).join('') + '</div>'; }).join('') + '</div>' +
        '<div class="r"><button class="go" id="ckGo">Mark my answers</button><button id="ckReset">Reset</button></div><div id="ckP" class="mute"></div><div id="ckOut"></div>';
      function paint() { root.querySelectorAll('#ckGrid div').forEach(function (d) { var n = d.dataset.n; d.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', picks[n] === b.dataset.a); });
        if (done) { var ok = picks[n] === key[n - 1].a; d.className = picks[n] ? (ok ? 'ok' : 'no') : 'no'; } else d.className = ''; }); }
      root.querySelector('#ckGrid').onclick = function (e) { var b = e.target.closest('button'), d = e.target.closest('[data-n]'); if (!b || !d) return; picks[d.dataset.n] = b.dataset.a; done = false; paint(); };
      root.querySelector('#ckFill').onclick = function () { var re = /(\d{1,2})\s*[:.\-]?\s*([A-Da-d])/g, s = root.querySelector('#ckQuick').value, m; while ((m = re.exec(s))) if (key[m[1] - 1]) picks[m[1]] = m[2].toUpperCase(); done = false; paint(); };
      root.querySelector('#ckReset').onclick = function () { picks = {}; done = false; paint(); root.querySelector('#ckOut').innerHTML = ''; };
      root.querySelector('#ckGo').onclick = function () {
        done = true; paint(); var got = 0, wrong = [], blank = [];
        countCheck();
        key.forEach(function (k) { if (!picks[k.n]) blank.push(k); else if (picks[k.n] === k.a) got++; else wrong.push(k); });
        root.querySelector('#ckOut').innerHTML = scoreHtml(got, key.length) + (blank.length ? '<div class="msg">Not answered: ' + blank.map(function (k) { return k.n; }).join(', ') + '.</div>' : '') +
          wrong.map(function (k) { return '<div class="qb"><b><span>Question ' + k.n + '</span><span>0 / 1</span></b><div>You chose <b>' + picks[k.n] + '</b>. The answer is <b>' + k.a + '</b>.</div><div class="mute">' + esc(k.why) + '</div></div>'; }).join('');
      };
    }

    /* ---------- written ---------- */
    /* the question numbers in the mark scheme table, in order, for the "Which question?" list */
    var LB = [];
    function findLabels() {
      var h = msT.search(/Question\s+Answer\s+Marks/i), re = /(?:^|\s)(\d{1,2}\([a-h]\)(?:\([ivx]{1,4}\))?)(?=\s)/g, m, seen = {}; LB = [];
      re.lastIndex = h >= 0 ? h : 0;
      while ((m = re.exec(msT))) if (!seen[m[1]]) { seen[m[1]] = 1; LB.push({ l: m[1], at: m.index }); }
    }
    function segment(label) {
      var i = -1; LB.forEach(function (x, k) { if (x.l === label) i = k; });
      if (i < 0) return null;
      var start = LB[i].at, end = i + 1 < LB.length ? LB[i + 1].at : start + 5000;
      return { ms: msT.slice(0, 1200) + '\n[…]\n' + msT.slice(start, Math.min(end, start + 5000)), n: label.match(/^\d+/)[0] };
    }
    function qpExtract(n) {
      var m = new RegExp('(?:^|\\s)' + n + '\\s+(?=[A-Z(])').exec(qpT); return m ? qpT.slice(m.index, m.index + 2500) : '';
    }
    function drawWritten() {
      var qpick = LB.length > 1 ? '<select id="ckQ" aria-label="Which question"><option value="">Not sure: mark everything I wrote</option>' + LB.map(function (x) { return '<option>' + esc(x.l) + '</option>'; }).join('') + '</select>' : '<input type="text" id="ckQ" autocomplete="off" placeholder="e.g. 2(a), or leave empty">';
      root.innerHTML = head() +
        '<div class="msg"><b>3 quick steps:</b> pick the question, type or photograph your answer, press Check.</div>' +
        '<label class="mute" for="ckQ"><b>1 · Which question?</b> Picking one is faster and more accurate.</label>' + qpick +
        '<label class="mute" for="ckA"><b>2 · Your answer.</b> Type it, or take a photo / add a PDF of your written work.</label><textarea id="ckA" placeholder="Type your answer here…"></textarea>' +
        '<div class="r"><label class="b">📷 Take photo<input type="file" id="ckCam" accept="image/*" capture="environment" hidden></label><label class="b">🖼 Add photos or PDF<input type="file" id="ckFl" accept="image/*,application/pdf" multiple hidden></label><input type="text" id="ckPg" placeholder="PDF pages, e.g. 1-3" style="max-width:150px" hidden aria-label="PDF pages"></div>' +
        '<div class="th" id="ckTh"></div><label class="mute"><b>3 · Check</b></label><div class="r"><button class="go" id="ckGo">Check my answer</button><span class="mute" id="ckCost">Costs about 1 Knovo credit.</span></div><div id="ckP" class="mute"></div><div id="ckOut"></div>'; 
      var urls = [];
      function more(fl) { [].forEach.call(fl, function (f) { files.push(f); }); thumbs(); }
      function thumbs() {
        urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = [];
        var t = root.querySelector('#ckTh');
        t.innerHTML = files.map(function (f, i) { var isPdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name), u = ''; if (!isPdf) { u = URL.createObjectURL(f); urls.push(u); }
          return '<span style="display:flex;align-items:center;gap:6px">' + (isPdf ? '📄 ' + esc(f.name) : '<img src="' + u + '" alt="" style="height:44px;border-radius:4px"> photo ' + (i + 1)) + ' <a href="#" data-x="' + i + '" aria-label="Remove">✕</a></span>'; }).join('');
        var pdf = files.some(function (f) { return /pdf/i.test(f.type) || /\.pdf$/i.test(f.name); }); root.querySelector('#ckPg').hidden = !pdf;
        var ph = files.filter(function (f) { return !/pdf/i.test(f.type) && !/\.pdf$/i.test(f.name); }).length, pg = pdf ? 3 : 0, extra = L.attachCost ? L.attachCost(ph, pg) : ph;
        root.querySelector('#ckCost').textContent = 'Costs about ' + (1 + extra) + ' Knovo credit' + (1 + extra > 1 ? 's' : '') + (files.length ? ' (1 for the check, the rest for your photos / PDF).' : '. Typed answers are the cheapest.');
      }
      root.querySelector('#ckTh').onclick = function (e) { var a = e.target.closest('[data-x]'); if (a) { e.preventDefault(); files.splice(+a.dataset.x, 1); thumbs(); } };
      root.querySelector('#ckCam').onchange = function () { more(this.files); this.value = ''; };
      root.querySelector('#ckFl').onchange = function () { more(this.files); this.value = ''; };
      root.querySelector('#ckA').onkeydown = function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); };
      root.querySelector('#ckGo').onclick = run;
      thumbs();
    }
    function countCheck() { if (EV.ST) { EV.ST.checks = (EV.ST.checks || 0) + 1; if (EV.save) EV.save(); if (EV.checkBadges) EV.checkBadges(); } }
    function scoreHtml(got, max) { return '<div class="sc"><b>' + got + '</b><span>/ ' + max + ' marks</span></div><div class="bar"><i style="width:' + (max ? Math.round(got / max * 100) : 0) + '%"></i></div>'; }
    function errText(e) {
      var c = e && e.code; if (c === 'auth') return 'Sign in to use the answer checker (it uses your Knovo credits).';
      if (c === 'limit') return 'You have used all your Knovo credits for now. They refill in ' + (L.fmtWait ? L.fmtWait(e.msLeft || 0) : 'a while') + '.';
      if (c === 'consent') return L.CONSENT_TEXT;
      if (c === 'dayused') return e.detail;
      if (c === 'banned') return 'This account cannot use Knovo.'; if (c === 'timeout') return 'That took too long. Try fewer pages or a clearer photo.';
      if (c === 'network') return 'No connection to the checker. Try again.'; return 'The checker could not finish. Try again in a moment.';
    }

    function run() {
      var typed = root.querySelector('#ckA').value.trim(), q = root.querySelector('#ckQ').value.trim(), out = root.querySelector('#ckOut'), btn = root.querySelector('#ckGo');
      if (!typed && !files.length) { out.innerHTML = '<div class="msg err">Type an answer or add a photo or PDF first.</div>'; return; }
      btn.disabled = true; out.innerHTML = ''; progress('Reading your work…');
      readFiles(files, root.querySelector('#ckPg').value, progress).then(function (rf) {
        var student = [typed, rf.text].filter(Boolean).join('\n\n'); progress('Marking against the mark scheme…');
        var seg = q ? segment(q) : null, msPart = seg ? seg.ms : msT.slice(0, 12000), qpPart = seg ? qpExtract(seg.n) : qpT.slice(0, 8000);
        var prompt = 'MARK SCHEME (the only source of marks)' + (seg ? ', general rules then only the rows for question ' + q : '') + ':\n' + msPart + '\n\nQUESTION PAPER' + (seg ? ' (extract near question ' + seg.n + ', may include neighbouring questions)' : '') + ':\n' + qpPart + '\n\nQUESTION TO MARK: ' + (q || 'every question the student answered') + '\n\nSTUDENT ANSWER (typed or read from the file):\n' + (student || '(see the attached photos)') + (rf.images.length ? '\n\nThe attached images are photos or pages of the student\'s handwritten answer.' : '');
        return L.askKnovo({ system: SYSTEM, contents: [{ role: 'user', parts: [{ text: prompt }] }], images: rf.images, timeout: 120000 }).then(function (r) { return { r: r, student: student, photos: rf.images.length > 0 && !student }; });
      }).then(function (x) {
        var j = parseJSON(x.r.text); if (j && (j.noAnswer || !(j.questions || []).length) && j.questions && !j.questions.length) throw { code: 'noans' };
        if (!j || !j.questions || !j.questions.length) throw { code: 'format' };
        if (JSON.stringify(j).indexOf('mark point from the scheme in short words') >= 0 || JSON.stringify(j).indexOf('<this mark point') >= 0 || /no student answer/i.test(JSON.stringify(j))) throw { code: 'noans' };
        show(j, x.student, x.photos, q); progress('');
      }).catch(function (e) { progress(''); out.innerHTML = '<div class="msg err">' + esc(e && e.code === 'noans' ? 'The checker could not find an answer to mark. Type your answer in the big answer box (not the question box), or add a clear photo, then press Check again.' : e && e.code === 'format' ? 'The checker gave an answer in the wrong format. Press Check again.' : errText(e)) + '</div>'; })
        .then(function () { btn.disabled = false; });
    }

    function show(j, student, fromPhoto, q) {
      countCheck();
      var Q = (j.questions || []).map(function (qq) {
        var pts = (qq.points || []).map(function (p) {
          var m = Math.max(0, +p.marks || 0), g = Math.min(m, Math.max(0, +p.got || 0)), st = p.status || (g ? 'awarded' : 'missed'), ev = String(p.evidence || '');
          if (g > 0 && !fromPhoto && student && !quoteFound(student, ev)) { g = 0; st = 'unsure'; p.note = 'No matching words of yours were found for this point. Tick it yourself if you think you wrote it.'; }
          if (g > 0 && !ev) { g = 0; st = 'unsure'; }
          return { point: String(p.point || ''), marks: m, got: g, status: st, ev: ev, missing: String(p.missing || ''), note: String(p.note || ''), photo: fromPhoto };
        });
        var max = +qq.max || pts.reduce(function (s, p) { return s + p.marks; }, 0);
        return { q: String(qq.q || ''), max: max, pts: pts, fb: String(qq.feedback || '') };
      });
      var out = root.querySelector('#ckOut');
      function render() {
        var tot = 0, mx = 0;
        var h = Q.map(function (qq, qi) {
          var g = Math.min(qq.max, qq.pts.reduce(function (s, p) { return s + p.got; }, 0)); tot += g; mx += qq.max;
          return '<div class="qb"><b><span>Question ' + esc(qq.q) + '</span><span>' + g + ' / ' + qq.max + '</span></b>' + qq.pts.map(function (p, pi) {
            var c = p.got ? 'ok' : p.status === 'unsure' ? 'un' : 'no';
            return '<div class="mp ' + c + '" data-q="' + qi + '" data-p="' + pi + '" role="button" tabindex="0" aria-label="Toggle this mark"><span class="i">' + (p.got ? '✓' : p.status === 'unsure' ? '?' : '✗') + '</span><div>' + esc(p.point) +
              (p.ev ? '<div class="mute">Your words: <mark>' + esc(p.ev) + '</mark>' + (p.photo ? ' (read from your photo, check it is right)' : '') + '</div>' : '') +
              (!p.got && p.missing ? '<div class="mute">To gain this: ' + esc(p.missing) + '</div>' : '') + (p.note ? '<div class="mute">' + esc(p.note) + '</div>' : '') + '</div><b>' + p.got + ' / ' + p.marks + '</b></div>';
          }).join('') + (qq.fb ? '<div class="mute" style="margin-top:6px">' + esc(qq.fb) + '</div>' : '') +
            (window.EV && EV.canSpeak ? '<div class="r"><button type="button" class="hear" data-hear="' + qi + '">🔊 Hear the examiner explain</button></div>' : '') + '</div>';
        }).join('');
        out.innerHTML = scoreHtml(tot, mx) + h + '<div class="mute">Tap any mark point to change it if you disagree. The total updates. This is a guide, not an official mark. ' + (j.unreadable ? '<b>Some of your writing was not readable. Retake the photo in better light.</b>' : '') + '</div>';
        out._tot = [tot, mx]; var sel = root.querySelector('#ckQ'); if (sel && sel.tagName === 'SELECT' && sel.selectedIndex < sel.options.length - 1) out.insertAdjacentHTML('beforeend', '<div class="r"><button class="go" id="ckNext">Next question: ' + esc(sel.options[sel.selectedIndex + 1].text) + ' →</button></div>'); var nx = out.querySelector('#ckNext'); if (nx) nx.onclick = function () { sel.selectedIndex++; root.querySelector('#ckA').value = ''; files.length = 0; var th = root.querySelector('#ckTh'); th.innerHTML = ''; out.innerHTML = ''; root.querySelector('#ckA').focus(); host.scrollTop = 0; };
      }
      render();
      function examinerScript(qi) {
        var qq = Q[qi], g = Math.min(qq.max, qq.pts.reduce(function (s, p) { return s + p.got; }, 0)), s = 'Question ' + qq.q + '. You scored ' + g + ' out of ' + qq.max + '. ';
        var won = qq.pts.filter(function (p) { return p.got; }), lost = qq.pts.filter(function (p) { return !p.got && p.status !== 'unsure'; });
        if (won.length) s += 'Marks you earned: ' + won.map(function (p) { return p.point; }).join('. ') + '. ';
        lost.slice(0, 4).forEach(function (p) { s += 'You missed: ' + p.point + '. ' + (p.missing ? 'To gain this mark, ' + p.missing + '. ' : ''); });
        if (qq.fb) s += qq.fb;
        return s;
      }
      out.onclick = function (e) { var hb = e.target.closest('[data-hear]'); if (hb) { EV.speak(examinerScript(+hb.dataset.hear), hb); return; } var d = e.target.closest('.mp'); if (!d) return; var p = Q[d.dataset.q].pts[d.dataset.p]; p.got = p.got ? 0 : p.marks; p.status = p.got ? 'awarded' : 'missed'; p.note = p.got ? 'Confirmed by you.' : ''; render(); };
    }
  }
  EV.checker = { mount: mount, parseKey: parseKey };
})();
