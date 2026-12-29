/* EduVerse — interactive timed mocks.
   Every mock paper in mocks/<subject>/ that tools/mock-extract/extract.py could read has a .json next to its PDFs:
   the real questions, parts, marks, figures and mark scheme of that paper. This file runs them:
   a countdown, one question per screen, multiple choice marked automatically, written parts marked by the
   student against the paper's own mark scheme. Progress is saved on this device, so a refresh does not lose a paper.
   views2.js (Mock page) calls EV.imock.section / wire / view. */
(function () {
  'use strict';
  var EV = window.EV; if (!EV) return;
  var $ = EV.$, $$ = EV.$$, esc = EV.esc, ST = EV.ST;
  var IDX = window.EV_IMOCKS || {};
  var LS = 'ev_imock_run_v1';
  var R = null;           /* the running paper */
  var timer = null;

  var CSS = '' +
    '.imList{display:grid;gap:14px;margin-top:14px}' +
    '.imPaper{border:1px solid var(--rim);border-radius:18px;background:var(--deck);padding:16px 18px}' +
    '.imPaper h3{margin:0 0 4px;font-size:1.02rem}' +
    '.imPaper .meta{color:var(--dim);font-size:.84rem;margin-bottom:10px}' +
    '.imRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--rim)}' +
    '.imRow .grow{flex:1;min-width:180px}' +
    '.imResume{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:16px;padding:14px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px}' +
    '.imWrap{display:grid;gap:16px;grid-template-columns:minmax(0,1fr)}.imWrap>*{min-width:0}.imRev{min-width:0}.imRev .imBody,.imCtx .imBody{min-width:0}' +
    '@media(min-width:1040px){.imWrap.split{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}.imWrap.split .imCtx{position:sticky;top:132px;max-height:calc(100vh - 150px);overflow:auto}}' +
    '.imCtx{border:1px solid var(--rim);border-radius:16px;background:var(--deck);padding:4px 16px 12px}' +
    '.imCtx>summary{cursor:pointer;font-weight:700;padding:10px 0;color:var(--gold);font-size:.88rem;letter-spacing:.02em}' +
    '.imQ{border:1px solid var(--rim);border-radius:18px;background:var(--deck);padding:18px}' +
    '.imBody{font-size:1.02rem;line-height:1.6;color:var(--ivory);overflow-wrap:anywhere}' +
    '.imBody p{margin:0 0 10px}.imBody pre{margin:0 0 10px;padding:10px 12px;border-radius:10px;background:#0a0d11;border:1px solid var(--rim);font:500 .86rem/1.5 var(--mono);white-space:pre-wrap;overflow-x:auto}' +
    '.imLab{color:var(--gold);margin-right:6px}' +
    '.imBody sup,.imBody sub{font-size:.72em;line-height:0}' +
    '.imTblW{overflow-x:auto;margin:0 0 12px}.imTbl{border-collapse:collapse;font-size:.92rem;background:#fff;color:#111;border-radius:6px}' +
    '.imTbl td,.imTbl th{border:1px solid #9aa0aa;padding:6px 9px;vertical-align:top;text-align:left}.imTbl th{background:#0b2f4e;color:#fff;font-weight:700}.imTbl pre{background:none;border:0;padding:0;margin:0;color:inherit}' +
    '.imTbl.fill td:empty{height:30px;min-width:64px}' +
    '.imFig{display:block;max-width:100%;height:auto;background:#fff;border-radius:8px;margin:0 0 12px;padding:6px}' +
    '.imOpts{display:grid;gap:9px;margin-top:6px}' +
    '.imOpt{display:flex;gap:12px;align-items:flex-start;text-align:left;width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:inherit;font-size:1rem;line-height:1.5;cursor:pointer}' +
    '.imOpt b.k{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--deck3);border:1px solid var(--rim2);font-size:.9rem}' +
    '.imOpt:hover{border-color:var(--goldline)}.imOpt.on{border-color:var(--gold);background:var(--goldsoft)}.imOpt.on b.k{background:var(--gold);color:#1b1300;border-color:var(--gold)}' +
    '.imOpts.letters{grid-template-columns:repeat(4,minmax(0,1fr))}.imOpts.letters .imOpt{justify-content:center}' +
    '.imAns{display:grid;gap:6px;margin:4px 0 16px}.imAns>span{font-size:.8rem;color:var(--dim);font-weight:600}' +
    '.imAns textarea{width:100%;min-height:64px;resize:vertical;border-radius:12px;border:1px solid var(--rim2);background:#080b0f;color:var(--ivory);padding:10px 12px;font:inherit;font-size:.98rem;line-height:1.5}' +
    '.imAns textarea:focus{outline:2px solid var(--goldline);outline-offset:1px}' +
    '.imHint{font-size:.8rem;color:var(--dim)}' +
    '.imNav{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}' +
    '.imNote{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:14px;padding:10px 14px;font-size:.9rem;margin-bottom:14px}' +
    '.imMine{white-space:pre-wrap;padding:10px 12px;border-radius:10px;background:var(--deck2);font-size:.94rem;margin:0 0 8px}' +
    '.imMs{border-left:3px solid var(--ok);background:var(--oksoft);border-radius:0 10px 10px 0;padding:9px 12px;margin:0 0 8px;font-size:.94rem;line-height:1.55}' +
    '.imMs .mk{color:var(--ok);font-weight:700;white-space:nowrap}.imMs .g{display:block;margin-top:6px;color:var(--dim);font-size:.86rem}' +
    '.imMark{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 18px}' +
    '.imMark input[type=number]{width:84px;min-height:38px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);padding:0 10px;font:inherit;font-weight:700}' +
    '.imMcq{display:inline-flex;gap:10px;align-items:baseline;flex-wrap:wrap}.imMcq .ok{color:var(--ok);font-weight:800}.imMcq .no{color:var(--bad);font-weight:800}' +
    '.imRev{border:1px solid var(--rim);border-radius:14px;background:var(--deck);padding:2px 14px}.imRev>summary{cursor:pointer;padding:10px 0;list-style-position:inside}.imRev[open]{padding-bottom:12px}' +
    '.imFoot{position:sticky;bottom:10px;z-index:15;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 16px;border-radius:16px;background:rgba(11,14,18,.95);border:1px solid var(--goldline);margin-top:18px}' +
    '@media(min-width:721px){.imFoot{padding-right:184px}}' +
    '@media(max-width:720px){.imFoot{bottom:calc(72px + env(safe-area-inset-bottom,0px));padding-right:70px}.imQ{padding:14px}.imOpts.letters{grid-template-columns:repeat(2,minmax(0,1fr))}' +
    '.imNavRow{flex-wrap:nowrap!important;overflow-x:auto;padding-bottom:6px;scrollbar-width:thin}.imNavRow button{flex:none}}';
  function css() { if (document.getElementById('imCss')) return; var s = document.createElement('style'); s.id = 'imCss'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- catalogue ---------- */
  function key(o) { return String(o.ref).split('/').pop(); }
  function list(o) { return IDX[key(o)] || []; }
  function count(o) { return list(o).length; }
  function total() { var n = 0; Object.keys(IDX).forEach(function (k) { n += IDX[k].length; }); return n; }
  function mockNo(m) { var x = /Mock\s*(\d+)/i.exec(m.k || m.f); return x ? 'Mock ' + x[1] : (m.k || 'Mock'); }
  function kindText(m) { return m.kind === 'mcq' ? 'multiple choice · marked automatically' : m.kind === 'mixed' ? 'multiple choice marked automatically · written parts marked with the mark scheme' : 'written answers · marked with the mark scheme'; }
  function best(id) { var b = null; (ST.mocks || []).forEach(function (x) { if (x.mid === id && (b === null || x.pct > b.pct)) b = x; }); return b; }
  function readSaved() { try { var s = JSON.parse(localStorage.getItem(LS) || 'null'); return s && s.f && s.key ? s : null; } catch (e) { return null; } }
  function save() { if (!R) return; try { localStorage.setItem(LS, JSON.stringify({ key: R.key, f: R.f, ref: R.ref, ans: R.ans, flags: R.flags, i: R.i, startAt: R.startAt, endAt: R.endAt, mins: R.mins, stage: R.stage, marks: R.marks, title: R.title })); } catch (e) { } }
  function clearSaved() { try { localStorage.removeItem(LS); } catch (e) { } }

  function resumeHTML() {
    var s = readSaved(); if (!s) return '';
    return '<div class="imResume" id="imResume"><span class="grow" style="flex:1;min-width:200px"><b>Unfinished mock</b><br><span class="small muted">' + esc(s.title || s.f) + (s.stage === 'mark' ? ' · waiting to be marked' : '') + '</span></span><button class="btn gold sm" type="button" data-imresume>Continue</button><button class="btn sm" type="button" data-imdiscard>Discard</button></div>';
  }

  function section(o) {
    var L = list(o); if (!L.length) return '';
    css();
    var groups = [], by = {};
    L.forEach(function (m) { if (!by[m.p]) { by[m.p] = []; groups.push(m.p); } by[m.p].push(m); });
    var h = '<section class="sect" style="padding-top:8px"><h2 class="h2" style="font-size:1.4rem;margin:0">Interactive timed mocks</h2>' +
      '<p class="sub">Sit a full mock paper on screen against the clock. These are the same papers as the PDFs below. Multiple choice is marked for you; written answers you mark yourself against the paper\'s own mark scheme.</p>' +
      resumeHTML() +
      '<label class="field" for="imLen" style="max-width:280px;margin-top:12px">Timer<select id="imLen"><option value="real">Real paper duration</option><option value="extra">Extra time (25% more)</option><option value="none">No timer (practice)</option></select></label>' +
      '<div class="imList">' + groups.map(function (p) {
        var first = by[p][0];
        return '<div class="imPaper"><h3>' + esc(p) + '</h3><div class="meta">' + esc(first.t) + ' · ' + first.m + ' marks</div>' + by[p].map(function (m) {
          var b = best(m.f);
          return '<div class="imRow"><span class="grow"><b>' + esc(mockNo(m)) + '</b> <span class="small muted">· ' + m.n + ' question' + (m.n === 1 ? '' : 's') + ' · ' + esc(kindText(m)) + '</span>' + (b ? '<br><span class="pill ok" style="margin-top:6px">Best: ' + b.score + '/' + b.total + ' · ' + b.pct + '%</span>' : '') + '</span><button class="btn gold" type="button" data-imstart="' + esc(m.f) + '">Start mock →</button></div>';
        }).join('') + '</div>';
      }).join('') + '</div></section>';
    return h;
  }

  function wire(el, o) {
    /* #view is reused for every render, so listeners go on the freshly built child, never on #view itself */
    var host = el.firstElementChild || el;
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-imstart]');
      if (b) { fresh(function () { start(o, b.dataset.imstart, ($('#imLen', el) || {}).value || 'real', b); }); return; }
      if (e.target.closest('[data-imresume]')) { resume(e.target.closest('[data-imresume]')); return; }
      if (e.target.closest('[data-imdiscard]')) { clearSaved(); var r = $('#imResume', el); if (r) r.remove(); EV.toast('Unfinished mock discarded'); }
    });
  }

  /* ---------- loading ---------- */
  function load(k, f) {
    return fetch((EV.SITE || '') + 'mocks/' + encodeURIComponent(k) + '/' + encodeURIComponent(f) + '.json').then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  function begin(o, k, f, data, st) {
    css();
    R = { key: k, f: f, ref: o ? o.ref : st.ref, data: data, i: 0, ans: {}, flags: {}, marks: {}, ctxOpen: {}, stage: 'run', startAt: Date.now(), endAt: null, mins: data.mins, title: '' };
    var sub = o ? o.s.name + ' ' + o.s.code : data.subject;
    R.title = sub + ' · ' + data.paper + ' · ' + (/Mock\s*\d+/i.exec(data.mock || '') || ['Mock'])[0];
    R.sub = sub;
    if (st) { ['i', 'ans', 'flags', 'marks', 'startAt', 'endAt', 'mins', 'stage'].forEach(function (x) { if (st[x] != null) R[x] = st[x]; }); }
    EV.mockRunning = R.stage === 'run';
    EV.mockState({ stage: R.stage === 'mark' ? 'imark' : 'irun', ref: R.ref });
    save();
    if (location.hash !== '#mock') location.hash = '#mock'; else EV.render();
    window.scrollTo(0, 0);
  }
  function start(o, f, len, btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    load(key(o), f).then(function (data) {
      begin(o, key(o), f, data, null);
      R.mins = len === 'extra' ? Math.round(data.mins * 1.25) : data.mins;
      R.endAt = len === 'none' ? null : R.startAt + R.mins * 60000;
      R.untimed = len === 'none';
      save(); EV.render();
    }, function () { if (btn) { btn.disabled = false; btn.textContent = 'Start mock →'; } EV.toast('Could not open this mock. Check your connection and try again.'); });
  }
  function resume(btn) {
    var s = readSaved(); if (!s) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    load(s.key, s.f).then(function (data) {
      var o = EV.BYREF[s.ref] || null;
      begin(o, s.key, s.f, data, s);
      R.untimed = !R.endAt;
      if (R.stage === 'run' && R.endAt && Date.now() >= R.endAt) { EV.toast('Time ran out while you were away. Your paper was submitted.'); submit(); }
    }, function () { if (btn) { btn.disabled = false; btn.textContent = 'Continue'; } EV.toast('Could not open this mock. Check your connection and try again.'); });
  }

  /* ---------- rendering the paper's blocks ---------- */
  function strip(h) { var d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<br\s*\/?>/gi, ' '); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function tableHTML(b) {
    return (b.fill && R && R.stage === 'run' ? '<div class="imHint" style="margin-bottom:4px">The paper gives this table to complete. Type your entries in the answer box (or fill it in on paper).</div>' : '') + '<div class="imTblW"><table class="imTbl' + (b.fill ? ' fill' : '') + '">' + b.rows.map(function (r) { return '<tr>' + r.map(function (c) { var t = c.th ? 'th' : 'td'; return '<' + t + (c.cs > 1 ? ' colspan="' + c.cs + '"' : '') + '>' + (c.h || '') + '</' + t + '>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }
  function figHTML(b) {
    return '<img class="imFig" loading="lazy" alt="Figure from the question paper" src="' + (EV.SITE || '') + 'mocks/' + esc(R.key) + '/' + esc(b.src) + '" style="width:' + Math.round(Math.min(1, b.w || 1) * 760) + 'px">';
  }
  /* blocks -> html. ansFn(b) renders an answer box (or its marked version); options are collected for the caller. */
  function blocks(bs, ansFn) {
    var h = '', lab = '', opts = [];
    function ind(lv, hang) { var n = Math.max(0, (lv || 0) - (hang ? 1 : 0)); return n ? ' style="margin-left:' + (n * 22) + 'px"' : ''; }
    function flushLab(lv) { if (lab) { h += '<p' + ind(lv, true) + '><b class="imLab">' + esc(lab) + '</b></p>'; lab = ''; } }
    (bs || []).forEach(function (b) {
      if (b.t === 'lab') { lab += b.l; return; }
      if (b.t === 'opt') { opts.push(b); return; }
      if (b.t === 'p') { h += '<p' + ind(b.lv, !!lab) + '>' + (lab ? '<b class="imLab">' + esc(lab) + '</b>' : '') + b.h + '</p>'; lab = ''; return; }
      flushLab(b.lv);
      if (b.t === 'pre') h += '<pre' + ind(b.lv) + '>' + b.h + '</pre>';
      else if (b.t === 'tbl') h += '<div' + ind(b.lv) + '>' + tableHTML(b) + '</div>';
      else if (b.t === 'img') h += '<div' + ind(b.lv) + '>' + figHTML(b) + '</div>';
      else if (b.t === 'ans' && ansFn) h += '<div' + ind(b.lv) + '>' + ansFn(b) + '</div>';
    });
    flushLab(0);
    return { h: h, opts: opts };
  }
  function partName(q, b) { var s = b.id.slice(String(q.n).length).replace(/'+$/, ''); return s || 'Answer'; }
  function isMcq(q) { return !!q.key; }
  function leaves(q) { return q.b.filter(function (b) { return b.t === 'ans'; }); }
  function answered(q) { if (isMcq(q)) return !!R.ans['q' + q.n]; return leaves(q).some(function (b) { return (R.ans[b.id] || '').trim(); }); }
  function rowsFor(m) { return m <= 1 ? 2 : m <= 3 ? 3 : m <= 5 ? 5 : m <= 8 ? 8 : m <= 12 ? 11 : 16; }
  function fmt(s) { s = Math.max(0, s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(x).padStart(2, '0'); }
  function ctxHead(c) { var f = (c || [])[0] || {}, t = f.h ? strip(f.h) : ''; return t && t.length <= 70 ? t : ''; }
  function isRef(c) { return /^(data|formula|constants|periodic table|useful|mathematical formula|list of formula|relationships|information for candidates)/i.test(ctxHead(c)); }
  function ctxLong(c) { var n = 0; (c || []).forEach(function (b) { n += b.h ? b.h.length : 300; }); return n > 700; }
  function ctxHTML(q) {
    var d = R.data; if (q.c == null || !d.ctx[q.c] || !d.ctx[q.c].length) return '';
    var plain = d.ctx[q.c].every(function (b) { return b.t === 'p'; }) && d.ctx[q.c].map(function (b) { return strip(b.h); }).join(' ').length < 220;
    if (plain) return '<div class="imHint" style="font-size:.9rem;margin:0 2px">' + d.ctx[q.c].map(function (b) { return b.h; }).join(' · ') + '</div>';
    var head = ctxHead(d.ctx[q.c]);
    /* a data or formula sheet is reference material: closed until asked for. A passage or case study starts open. */
    var open = R.ctxOpen[q.c] != null ? R.ctxOpen[q.c] : !isRef(d.ctx[q.c]);
    return '<details class="imCtx"' + (open ? ' open' : '') + ' data-ctx="' + q.c + '"><summary>' + esc(head || 'Text and information for this question') + '</summary><div class="imBody">' + blocks(d.ctx[q.c]).h + '</div></details>';
  }

  /* ---------- the paper ---------- */
  function run(el) {
    var d = R.data, q = d.qs[R.i], n = d.qs.length;
    var body = blocks(q.b, function (b) {
      return '<label class="imAns"><span>' + esc(partName(q, b)) + ' · ' + b.m + ' mark' + (b.m === 1 ? '' : 's') + (b.alt ? ' · one of the alternatives' : '') + '</span><textarea data-a="' + esc(b.id) + '" rows="' + rowsFor(b.m) + '" placeholder="Write your answer' + (b.m > 2 ? ' and working' : '') + ' here" spellcheck="true">' + esc(R.ans[b.id] || '') + '</textarea>' + (b.u ? '<span class="imHint">Answer line on the paper: ' + b.u + '</span>' : '') + '</label>';
    });
    var optH = '';
    if (isMcq(q)) {
      var cur = R.ans['q' + q.n] || '';
      if (body.opts.length === 4) optH = '<div class="imOpts" role="radiogroup" aria-label="Answer options">' + body.opts.map(function (o) { return '<button type="button" class="imOpt' + (cur === o.l ? ' on' : '') + '" role="radio" aria-checked="' + (cur === o.l) + '" data-o="' + o.l + '"><b class="k">' + o.l + '</b><span>' + o.h + '</span></button>'; }).join('') + '</div>';
      else optH = '<div class="imOpts letters" role="radiogroup" aria-label="Answer options">' + ['A', 'B', 'C', 'D'].map(function (l) { return '<button type="button" class="imOpt' + (cur === l ? ' on' : '') + '" role="radio" aria-checked="' + (cur === l) + '" data-o="' + l + '"><b class="k">' + l + '</b></button>'; }).join('') + '</div>';
    }
    var ctx = ctxHTML(q), split = ctx && ctxLong(d.ctx[q.c]) && (R.ctxOpen[q.c] != null ? R.ctxOpen[q.c] : !isRef(d.ctx[q.c]));
    var optional = d.sum > d.total;
    var h = '<div class="in page"><div class="mockBar"><span class="clock" id="imClock">--:--</span><span class="grow small" style="flex:1;min-width:160px"><b>' + esc(R.sub) + '</b> · ' + esc(d.paper) + ' · question ' + (R.i + 1) + ' of ' + n + '</span><button class="btn sm" type="button" id="imInfo">Instructions</button><button class="btn sm gold" type="button" id="imSub">Submit paper</button></div>' +
      '<div class="qnav imNavRow" style="margin-bottom:16px">' + d.qs.map(function (x, j) { return '<button type="button" data-j="' + j + '" class="' + (j === R.i ? 'cur ' : '') + (answered(x) ? 'ans ' : '') + (R.flags[j] ? 'fl' : '') + '" aria-label="Question ' + esc(x.n) + (answered(x) ? ', answered' : '') + '">' + esc(x.n) + '</button>'; }).join('') + '</div>' +
      (optional && R.i === 0 ? '<div class="imNote">This paper has a choice of questions. Read the instructions and answer only what they ask for: your score is out of ' + d.total + '.</div>' : '') +
      '<div class="imWrap' + (split ? ' split' : '') + '">' + ctx +
      '<div><div class="imQ"><div class="qh" style="margin-bottom:10px"><span class="pill gold">Question ' + esc(q.n) + '</span><span class="pill">' + q.m + ' mark' + (q.m === 1 ? '' : 's') + '</span></div><div class="imBody">' + body.h + '</div>' + optH + '</div>' +
      '<div class="imNav"><button class="btn sm" type="button" id="imPrev"' + (R.i ? '' : ' disabled') + '>← Previous</button><button class="btn sm ' + (R.flags[R.i] ? 'bad' : '') + '" type="button" id="imFlag">' + (R.flags[R.i] ? '⚑ Flagged' : '⚐ Flag for review') + '</button><button class="btn sm gold" type="button" id="imNext">' + (R.i < n - 1 ? 'Next →' : 'Finish & submit') + '</button></div>' +
      '<p class="small muted" style="margin-top:14px">Your answers are saved on this device as you go. Mark schemes stay hidden until you submit. Knovo is switched off during a mock; the calculator stays available.</p></div></div></div>';
    el.innerHTML = h; var root = el.firstElementChild;
    var curBtn = $('.imNavRow .cur', el); if (curBtn && curBtn.parentNode.scrollWidth > curBtn.parentNode.clientWidth) curBtn.parentNode.scrollLeft = Math.max(0, curBtn.offsetLeft - curBtn.parentNode.clientWidth / 2);
    function keep() { $$('textarea[data-a]', el).forEach(function (t) { R.ans[t.dataset.a] = t.value; }); save(); }
    function go(j) { keep(); R.i = Math.max(0, Math.min(n - 1, j)); save(); EV.render(); window.scrollTo(0, 0); }
    var kt = 0;
    root.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('textarea[data-a]')) { R.ans[e.target.dataset.a] = e.target.value; clearTimeout(kt); kt = setTimeout(save, 500); var nb = $('.qnav button.cur', el); if (nb) nb.classList.toggle('ans', answered(q)); } });
    root.addEventListener('click', function (e) {
      var o = e.target.closest('[data-o]');
      if (o) { var k = 'q' + q.n; R.ans[k] = R.ans[k] === o.dataset.o ? '' : o.dataset.o; save(); $$('.imOpt', el).forEach(function (x) { var on = x.dataset.o === R.ans[k]; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); var nb = $('.qnav button.cur', el); if (nb) nb.classList.toggle('ans', !!R.ans[k]); return; }
      var j = e.target.closest('.qnav [data-j]'); if (j) { go(+j.dataset.j); return; }
    });
    var cx = $('.imCtx', el); if (cx) cx.addEventListener('toggle', function () { R.ctxOpen[cx.dataset.ctx] = cx.open; var w = cx.closest('.imWrap'); if (w) w.classList.toggle('split', cx.open && ctxLong(d.ctx[q.c])); });
    $('#imPrev', el).addEventListener('click', function () { go(R.i - 1); });
    $('#imNext', el).addEventListener('click', function () { if (R.i < n - 1) go(R.i + 1); else { keep(); confirmSubmit(el); } });
    $('#imFlag', el).addEventListener('click', function () { keep(); R.flags[R.i] = !R.flags[R.i]; save(); EV.render(); });
    $('#imSub', el).addEventListener('click', function () { keep(); confirmSubmit(el); });
    $('#imInfo', el).addEventListener('click', function () { keep(); info(el); });
    function tick() {
      var c = $('#imClock'); if (!c) return;
      if (!R.endAt) { c.textContent = fmt(Math.round((Date.now() - R.startAt) / 1000)); c.title = 'Time used (no timer)'; return; }
      var s = Math.round((R.endAt - Date.now()) / 1000); c.textContent = fmt(s); c.classList.toggle('low', s < 300);
      if (s <= 0) { keep(); EV.toast('Time! Your paper was submitted.'); submit(); }
    }
    clearInterval(timer); tick(); timer = setInterval(tick, 1000);
    EV.cleanup = function () { clearInterval(timer); if (R && R.stage === 'run') { $$('textarea[data-a]', el).forEach(function (t) { R.ans[t.dataset.a] = t.value; }); save(); } };
  }
  function info(el) {
    var d = R.data, front = d.ctx[0] && d.qs[0] && d.qs[0].c === 0 ? '' : '';
    var h = '<div class="in page"><div class="imQ"><div class="qh"><span class="pill gold">Instructions</span><span class="pill">' + esc(d.time) + ' · ' + d.total + ' marks</span></div><div class="imBody" style="margin-top:12px"><p><b>' + esc(R.title) + '</b></p>' +
      (d.ins.length ? '<p><b>Instructions</b></p><ul>' + d.ins.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') +
      (d.inf.length ? '<p><b>Information</b></p><ul>' + d.inf.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') +
      (d.calc ? '<p><b>Calculator:</b> ' + esc(d.calc) + '</p>' : '') + (d.need ? '<p><b>You will need:</b> ' + esc(d.need) + '</p>' : '') +
      (d.ctx[0] && d.ctx[0].length && d.qs[0] && d.qs[0].c === 0 ? '<hr style="border:0;border-top:1px solid var(--rim);margin:16px 0"><p><b>Front pages of the paper</b></p>' + blocks(d.ctx[0]).h : '') +
      front + '</div></div><div class="imNav"><button class="btn gold" type="button" id="imBack">← Back to the paper</button></div></div>';
    clearInterval(timer); el.innerHTML = h; window.scrollTo(0, 0);
    $('#imBack', el).addEventListener('click', function () { EV.render(); });
  }
  function confirmSubmit(el) {
    var d = R.data, un = d.qs.filter(function (q) { return !answered(q); }), fl = d.qs.filter(function (q, j) { return R.flags[j]; });
    var left = R.endAt ? Math.max(0, Math.round((R.endAt - Date.now()) / 1000)) : null;
    clearInterval(timer);
    el.innerHTML = '<div class="in page"><div class="imQ" style="text-align:center;padding:34px 20px"><h2 class="h2" style="font-size:1.5rem;margin:0 0 8px">Submit this paper?</h2>' +
      '<p class="muted" style="max-width:56ch;margin:0 auto 14px">You have answered <b>' + (d.qs.length - un.length) + ' of ' + d.qs.length + '</b> questions.' + (left != null ? ' Time left: <b>' + fmt(left) + '</b>.' : '') + '</p>' +
      (un.length ? '<p class="small" style="max-width:60ch;margin:0 auto 10px">Not answered: ' + un.map(function (q) { return '<b>' + esc(q.n) + '</b>'; }).join(', ') + (d.sum > d.total ? ' <span class="muted">(this paper has a choice of questions, so some are meant to be left out)</span>' : '') + '</p>' : '') +
      (fl.length ? '<p class="small" style="max-width:60ch;margin:0 auto 10px">Flagged for review: ' + fl.map(function (q) { return '<b>' + esc(q.n) + '</b>'; }).join(', ') + '</p>' : '') +
      '<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" type="button" id="imKeep">← Keep working</button><button class="btn gold" type="button" id="imGo">Submit and mark</button></div></div></div>';
    window.scrollTo(0, 0);
    $('#imKeep', el).addEventListener('click', function () { EV.render(); });
    $('#imGo', el).addEventListener('click', submit);
  }
  function submit() {
    if (!R || R.stage !== 'run') return;
    clearInterval(timer);
    R.stage = 'mark'; R.usedMin = (Date.now() - R.startAt) / 60000; R.doneAt = Date.now();
    EV.mockRunning = false;
    /* written parts left blank score 0 without asking */
    R.data.qs.forEach(function (q) { leaves(q).forEach(function (b) { if (!(R.ans[b.id] || '').trim()) R.marks[b.id] = 0; }); });
    save();
    EV.mockState({ stage: 'imark', ref: R.ref });
    EV.render(); window.scrollTo(0, 0);
  }

  /* ---------- marking ---------- */
  function mcqScore() { var s = 0; R.data.qs.forEach(function (q) { if (isMcq(q) && R.ans['q' + q.n] === q.key) s++; }); return s; }
  function writtenScore() { var s = 0; R.data.qs.forEach(function (q) { leaves(q).forEach(function (b) { s += R.marks[b.id] || 0; }); }); return s; }
  function toMark() { var n = 0; R.data.qs.forEach(function (q) { leaves(q).forEach(function (b) { if (R.marks[b.id] == null) n++; }); }); return n; }
  function markPicker(b) {
    var cur = R.marks[b.id];
    if (b.m <= 12) return '<div class="markOpts" data-leaf="' + esc(b.id) + '">' + Array.from({ length: b.m + 1 }, function (_, k) { return '<button type="button" data-m="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>';
    return '<input type="number" inputmode="numeric" min="0" max="' + b.m + '" step="1" data-leafn="' + esc(b.id) + '" value="' + (cur == null ? '' : cur) + '" aria-label="Marks out of ' + b.m + '"><span class="small muted">out of ' + b.m + '</span><div class="markOpts" data-leaf="' + esc(b.id) + '"><button type="button" data-m="0">0</button><button type="button" data-m="' + Math.round(b.m / 2) + '">Half</button><button type="button" data-m="' + b.m + '">Full</button></div>';
  }
  function mark(el) {
    var d = R.data, hasW = d.qs.some(function (q) { return leaves(q).length; }), hasM = d.qs.some(isMcq);
    var h = '<div class="in page"><div class="pageHead"><span class="eyebrow">' + esc(R.title) + '</span><h1>' + (hasW ? 'Mark your paper' : 'Your answers') + '</h1><p class="sub">' +
      (hasM ? 'Multiple choice is marked for you' + (hasW ? '. ' : ': open any question to see why the answer is right.') : '') +
      (hasW ? 'For each written part, compare your answer with the mark scheme and award the marks honestly. Parts you left blank are already set to 0.' : '') + '</p></div>' +
      (d.sum > d.total ? '<div class="imNote">This paper has a choice of questions, so the marks printed add up to more than ' + d.total + '. Mark only the questions you answered: your score is out of ' + d.total + '.</div>' : '') +
      (d.x && d.x.length ? '<details class="imRev" id="imGuide" style="margin-bottom:14px"><summary><b>General marking guidance and level descriptors</b></summary><div class="imBody">' + blocks(d.x.map(function (b) { return b.t === 'p' ? { t: 'p', h: b.h, lv: 0 } : { t: 'tbl', rows: b.rows, lv: 0 }; })).h + '</div></details>' : '') +
      '<div class="stack" style="gap:12px">';
    d.qs.forEach(function (q) {
      var ctx = q.c != null && d.ctx[q.c] && d.ctx[q.c].length && !isRef(d.ctx[q.c]) && ctxLong(d.ctx[q.c]) ? '<details class="imCtx" style="margin-bottom:10px"><summary>' + esc(ctxHead(d.ctx[q.c]) || 'Text and information for this question') + '</summary><div class="imBody">' + blocks(d.ctx[q.c]).h + '</div></details>' : '';
      if (isMcq(q)) {
        var mine = R.ans['q' + q.n] || '', ok = mine === q.key, body = blocks(q.b);
        h += '<details class="imRev"><summary><span class="imMcq"><b>Question ' + esc(q.n) + '</b>' + (ok ? '<span class="ok">✓ ' + esc(mine) + '</span>' : '<span class="no">✗ ' + (mine ? 'you chose ' + esc(mine) : 'not answered') + '</span><span>correct answer <b>' + esc(q.key) + '</b></span>') + '</span></summary>' + ctx +
          '<div class="imBody">' + body.h + (body.opts.length ? '<ul style="list-style:none;padding:0;margin:0 0 10px">' + body.opts.map(function (o) { return '<li style="padding:3px 0' + (o.l === q.key ? ';color:var(--ok);font-weight:700' : o.l === mine ? ';color:var(--bad)' : '') + '"><b>' + o.l + '</b> ' + o.h + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
          (q.why ? '<div class="imMs"><b>Why ' + esc(q.key) + ':</b> ' + q.why + '</div>' : '') + '</details>';
        return;
      }
      var lv = leaves(q), tried = lv.some(function (b) { return (R.ans[b.id] || '').trim(); });
      var body2 = blocks(q.b, function (b) {
        var mine2 = (R.ans[b.id] || '').trim();
        return '<div class="small muted" style="margin-bottom:4px"><b>' + esc(partName(q, b)) + '</b> · ' + b.m + ' mark' + (b.m === 1 ? '' : 's') + '</div>' +
          '<div class="imMine">' + (mine2 ? esc(mine2) : '<span class="muted">No answer written</span>') + '</div>' +
          '<div class="imMs"><b>Mark scheme:</b> ' + (b.a || 'This part is marked with the level descriptors in the general marking guidance at the top of this page.') + (b.g ? '<span class="g">' + b.g + '</span>' : '') + '</div>' +
          '<div class="imMark"><span class="small muted">Marks awarded:</span>' + markPicker(b) + '</div>';
      });
      h += '<details class="imRev"' + (tried ? ' open' : '') + '><summary><b>Question ' + esc(q.n) + '</b> <span class="small muted">· ' + q.m + ' marks' + (tried ? '' : ' · not attempted') + '</span></summary>' + ctx + '<div class="imBody">' + body2.h + (q.more ? '<div class="imMs"><b>More from the mark scheme:</b> ' + q.more + '</div>' : '') + '</div></details>';
    });
    h += '</div><div class="imFoot"><span class="grow" style="flex:1;min-width:180px" id="imTally"></span><button class="btn gold" type="button" id="imFin">See my result →</button></div></div>';
    el.innerHTML = h; var root = el.firstElementChild;
    function tally() {
      var n = toMark(), sc = Math.min(d.total, mcqScore() + writtenScore());
      $('#imTally', el).innerHTML = '<b>' + sc + ' / ' + d.total + '</b> so far' + (hasM ? ' · multiple choice ' + mcqScore() + ' / ' + d.qs.filter(isMcq).length : '') + (n ? ' · <span style="color:var(--warn)">' + n + ' answer' + (n > 1 ? 's' : '') + ' still to mark</span>' : ' · all marked');
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('.markOpts [data-m]'); if (!b) return;
      var g = b.closest('.markOpts'), id = g.dataset.leaf; R.marks[id] = +b.dataset.m; save();
      $$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); });
      var inp = el.querySelector('input[data-leafn="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (inp) inp.value = R.marks[id];
      tally();
    });
    root.addEventListener('input', function (e) {
      var t = e.target; if (!t.matches || !t.matches('input[data-leafn]')) return;
      var v = parseInt(t.value, 10), mx = +t.max;
      if (isNaN(v)) { delete R.marks[t.dataset.leafn]; } else { v = Math.max(0, Math.min(mx, v)); R.marks[t.dataset.leafn] = v; if (String(v) !== t.value) t.value = v; }
      save(); tally();
    });
    tally();
    $('#imFin', el).addEventListener('click', function () {
      var n = toMark();
      if (n) { EV.toast(n + ' answer' + (n > 1 ? 's' : '') + ' still to mark'); var first = null; d.qs.some(function (q) { return leaves(q).some(function (b) { if (R.marks[b.id] == null) { first = b.id; return true; } }); }); var g = first && el.querySelector('[data-leaf="' + (window.CSS && CSS.escape ? CSS.escape(first) : first) + '"]'); if (g) { var det = g.closest('details'); if (det) det.open = true; g.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
      finish();
    });
    EV.cleanup = function () { save(); };
  }
  function finish() {
    var d = R.data, o = EV.BYREF[R.ref];
    var score = Math.min(d.total, mcqScore() + writtenScore()), total = d.total, pct = total ? Math.round(100 * score / total) : 0;
    var now = Date.now(), label = d.paper + ' · ' + (/Mock\s*\d+/i.exec(d.mock || '') || ['Mock'])[0];
    /* attempts and the Mistakes notebook: one entry per question that was tried and scored under half */
    var added = 0;
    d.qs.forEach(function (q) {
      var id = 'im:' + R.f + '#' + q.n, okq, tried, ansText;
      if (isMcq(q)) {
        tried = !!R.ans['q' + q.n]; okq = R.ans['q' + q.n] === q.key;
        var b = blocks(q.b);
        var qt = strip(b.h) + (b.opts.length ? ' ' + b.opts.map(function (x) { return x.l + ') ' + strip(x.h); }).join('  ') : '');
        ansText = q.key + (q.why ? ': ' + strip(q.why) : '');
        if (!tried && d.kind !== 'mcq') return;
        record(id, okq, qt, ansText);
      } else {
        var lv = leaves(q); tried = lv.some(function (x) { return (R.ans[x.id] || '').trim(); });
        if (!tried) return;
        var got = 0, max = 0; lv.forEach(function (x) { if ((R.ans[x.id] || '').trim() || !x.alt) { got += R.marks[x.id] || 0; max += x.m; } });
        okq = max ? got >= max / 2 : true;
        record(id, okq, strip(blocks(q.b).h).slice(0, 700), lv.map(function (x) { return (lv.length > 1 ? partName(q, x) + ' ' : '') + strip(x.a || ''); }).join('  ').slice(0, 900));
      }
    });
    function record(id, okq, qt, at) {
      ST.attempts.push({ id: id, ref: R.ref, ok: !!okq, t: now });
      var ex = ST.mistakes.find(function (m) { return m.id === id; });
      if (!okq) { if (ex) { ex.resolved = false; ex.misses = (ex.misses || 1) + 1; ex.t = now; } else { ST.mistakes.unshift({ id: id, ref: R.ref, q: qt.slice(0, 900), a: at, steps: [], src: 'Mock exam · ' + label, t: now, resolved: false, misses: 1 }); added++; } }
      else if (ex && !ex.resolved) { ex.resolved = true; ex.rt = now; }
    }
    if (ST.attempts.length > 2000) ST.attempts = ST.attempts.slice(-2000);
    var res = { score: score, total: total, pct: pct, grade: EV.grade(pct) };
    ST.mocks.push({ ref: R.ref, mid: R.f, subject: R.sub, paper: label, score: score, total: total, pct: pct, grade: res.grade, date: new Date().toLocaleDateString(), ts: now });
    var used = R.usedMin != null ? R.usedMin : (now - R.startAt) / 60000, wk = Math.floor((now / 864e5 + 3) / 7), need = Math.min(d.mins, R.mins || d.mins) / 2;
    res.xp = (used >= need && pct >= 40) ? EV.earn('mock', 'exam:' + R.ref + ':' + R.f + ':w' + wk, false) : 0;
    res.xpWhy = res.xp ? '' : (used < need ? 'Mock XP needs at least half the paper time.' : pct < 40 ? 'Mock XP needs a score of 40% or more.' : 'Mock XP for this paper was already earned this week.');
    EV.save(); clearSaved();
    var ref = R.ref; R = null;
    EV.mockState({ stage: 'result', ref: ref, paper: { p: label }, result: res });
    EV.render(); window.scrollTo(0, 0);
  }

  function view(el, st) {
    if (!R) { EV.mockState(null); EV.render(); return; }
    css();
    if (st === 'imark') return mark(el);
    return run(el);
  }

  /* open a mock from anywhere: EV.imock.open('alevel/ph9702','ph9702-Paper-1-Mock-1') */
  function open(ref, f, len) { var o = EV.BYREF[ref]; if (!o) return false; if (!list(o).some(function (m) { return m.f === f; })) return false; start(o, f, len || 'real', null); return true; }
  function has(path) { var m = /^mocks\/([^/]+)\/(.+)-Question-Paper\.pdf$/.exec(String(path || '')); return !!(m && (IDX[m[1]] || []).some(function (x) { return x.f === m[2]; })) && m[2]; }
  /* "Sit timed on screen" on any mock paper row */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-imopen]'); if (!b) return; e.preventDefault();
    var f = has(b.dataset.imopen), k = (/^mocks\/([^/]+)\//.exec(b.dataset.imopen) || [])[1];
    var o = k && EV.SUBJ.filter(function (x) { return key(x) === k; })[0];
    if (!f || !o) { EV.toast('This paper is only available as a PDF.'); return; }
    if (!ST.profile) { location.hash = '#mock'; return; }
    fresh(function () { start(o, f, 'real', b); });
  });
  /* a new mock throws away an unfinished one, so that is asked first */
  function fresh(go) {
    var saved = readSaved(); if (!saved) { go(); return; }
    EV.ask({ icon: '📝', title: 'Start a new mock?', text: 'You have an unfinished mock (' + (saved.title || saved.f) + '). Starting a new one throws it away.', ok: 'Start the new one', no: 'Keep my old one' }).then(function (yes) { if (yes) go(); });
  }
  EV.imock = { open: open, has: has, state: function () { return R; }, section: section, wire: wire, view: view, list: list, count: count, total: total, resumeHTML: resumeHTML, resume: resume, discard: clearSaved, saved: readSaved };
})();
