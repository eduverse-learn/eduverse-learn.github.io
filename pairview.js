/* EduVerse — mock paper and its mark scheme, side by side.
   Any list row that has a data-pair="paper.pdf|markscheme.pdf" button opens this viewer.
   Wide screens: paper on the left, mark scheme on the right. Phones and narrow windows: one at a time with a switch. */
(function () {
  'use strict';
  var root = null, S = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function url(p) { return (window.EV && EV.pdfView) ? EV.pdfView(p) : p; }
  var urls = [], tok = 0, DF = null;
  function isPaid(p) { return /^paid\//.test(String(p || '')); }
  /* A paid paper opens through the signed-in loader; the temporary link is kept until the viewer closes. */
  function resolve(p) {
    if (!isPaid(p)) return Promise.resolve(url(p));
    if (!window.EVLive || !EVLive.paidBlob) return Promise.reject({ code: 'network' });
    return EVLive.paidBlob(p).then(function (b) { var u = URL.createObjectURL(b); urls.push(u); return u; });
  }
  function why(e) {
    var c = e && e.code;
    return c === 'auth' ? 'Please sign in again to open this paper.' : c === 'refused' ? 'This paper is not available for your account.' : c === 'network' ? 'Could not connect. Check your internet and try again.' : 'This paper could not be opened.';
  }
  var CSS = '#pvRoot{position:fixed;inset:0;z-index:9999;background:#0b0f16;display:flex;flex-direction:column;color:#f3efe3;font-family:inherit}' +
    '#pvRoot[hidden]{display:none}' +
    '.pvBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.12);background:#101827}' +
    '.pvBar b{flex:1;min-width:140px;font-size:.95rem;line-height:1.2}' +
    '.pvBar button,.pvBar a{font:inherit;font-size:.82rem;padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;cursor:pointer;text-decoration:none}' +
    '.pvBar button.on{background:#f0b429;color:#10151f;border-color:#f0b429;font-weight:700}' +
    '.pvBody{flex:1;display:flex;min-height:0}' +
    '.pvPane{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}' +
    '.pvBody>.qp{flex:0 0 var(--pvq,50%);min-width:0}.pvBody>.ms{flex:1 1 0}' +
    '.pvDiv{flex:0 0 14px;position:relative;background:#17233a;cursor:col-resize;touch-action:none;border-left:2px solid #f0b429;border-right:2px solid #f0b429;-webkit-user-select:none;user-select:none}' +
    '.pvDiv::after{content:"";position:absolute;left:50%;top:50%;width:4px;height:46px;margin:-23px 0 0 -2px;border-radius:3px;background:#8b939c;opacity:.8}' +
    '.pvDiv:hover::after,.pvDiv:focus-visible::after,.pvDiv.drag::after{background:#f0b429;opacity:1}.pvDiv:focus-visible{outline:2px solid #f0b429;outline-offset:-2px}' +
    '.pvBody.drag iframe{pointer-events:none}.pvBody.drag{cursor:col-resize}' +
    '#pvRoot[data-mode="paper"] .pvDiv,#pvRoot[data-mode="ms"] .pvDiv{display:none}' +
    '#pvRoot[data-mode="paper"] .pvBody>.qp,#pvRoot[data-mode="ms"] .pvBody>.ms{flex:1 1 auto}' +
    '.pvPane h4{margin:0;padding:5px 10px;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;background:#17233a;color:#f0b429}' +
    '.pvPane iframe{flex:1;border:0;width:100%;background:#2a2d33}' +
    '.pvMsg{flex:1;display:grid;place-items:center;padding:20px;text-align:center;opacity:.85}' +
    '#pvRoot[data-mode="paper"] .pvPane.ms,#pvRoot[data-mode="ms"] .pvPane.qp{display:none}' +
    /* Ask Knovo and the Tools button stay on top of the viewer; Ask Knovo can be dragged out of the way here */
    'body.pvOpen:not(.signedOut) #dock{display:flex!important;z-index:10010;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none}body.pvOpen #dock.drag{cursor:grabbing}' +
    'body.pvOpen #toolsFab{z-index:10009}body.pvOpen #calcPopup{z-index:10025}body.pvOpen .scrim{z-index:10020}body.pvOpen .sheet{z-index:10030}body.pvOpen .modal{z-index:10040}body.pvOpen .toast{z-index:10050}' +
    '#pvRoot[data-mode="stack"] .pvBody{flex-direction:column}#pvRoot[data-mode="stack"] .pvDiv{cursor:row-resize;border-left:0;border-right:0;border-top:2px solid #f0b429;border-bottom:2px solid #f0b429}#pvRoot[data-mode="stack"] .pvDiv::after{width:46px;height:4px;margin:-2px 0 0 -23px}#pvRoot[data-mode="stack"] .pvBody.drag{cursor:row-resize}';
  function build() {
    if (root) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'pvRoot'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Paper and mark scheme');
    root.innerHTML = '<div class="pvBar"><b id="pvTitle"></b>' +
      '<button type="button" data-m="side">Side by side</button><button type="button" data-m="stack">Stacked</button><button type="button" data-m="paper">Paper</button><button type="button" data-m="ms">Mark scheme</button>' +
      '<a id="pvA" target="_blank" rel="noopener">Open paper</a><a id="pvB" target="_blank" rel="noopener">Open mark scheme</a><button type="button" id="pvX">Close</button></div>' +
      '<div class="pvBody"><div class="pvPane qp"><h4>Question paper</h4><div style="display:flex;flex:1;min-height:0" id="pvQ"></div></div><div class="pvDiv" id="pvDiv" role="separator" aria-orientation="vertical" aria-label="Drag to make the question paper or the mark scheme bigger or smaller" title="Drag to resize. Double-click to make them equal." tabindex="0"></div><div class="pvPane ms"><h4>Mark scheme</h4><div style="display:flex;flex:1;min-height:0" id="pvM"></div></div></div>';
    document.body.appendChild(root);
    var body = root.querySelector('.pvBody'), dv = root.querySelector('#pvDiv'), pct = 50;
    try { var sv = parseFloat(localStorage.getItem('ev_pv_split')); if (sv >= 15 && sv <= 85) pct = sv; } catch (e) {}
    function setPct(v, save) { pct = Math.max(15, Math.min(85, v)); root.style.setProperty('--pvq', pct + '%'); dv.setAttribute('aria-valuenow', Math.round(pct)); if (save) try { localStorage.setItem('ev_pv_split', String(Math.round(pct * 10) / 10)); } catch (e) {} }
    function vert() { return root.dataset.mode === 'stack'; }
    setPct(pct);
    dv.addEventListener('pointerdown', function (e) { if (e.button) return; dv.setPointerCapture(e.pointerId); dv._d = 1; dv.classList.add('drag'); body.classList.add('drag'); e.preventDefault(); });
    dv.addEventListener('pointermove', function (e) { if (!dv._d) return; var r = body.getBoundingClientRect(); setPct(((vert() ? e.clientY - r.top : e.clientX - r.left) / (vert() ? r.height : r.width)) * 100); });
    function endDrag() { if (!dv._d) return; dv._d = 0; dv.classList.remove('drag'); body.classList.remove('drag'); setPct(pct, true); }
    dv.addEventListener('pointerup', endDrag); dv.addEventListener('pointercancel', endDrag); dv.addEventListener('lostpointercapture', endDrag);
    dv.addEventListener('dblclick', function () { setPct(50, true); });
    dv.addEventListener('keydown', function (e) { var k = e.key, d = 0; if (k === 'ArrowLeft' || k === 'ArrowUp') d = -4; else if (k === 'ArrowRight' || k === 'ArrowDown') d = 4; else if (k === 'Home') { setPct(15, true); e.preventDefault(); return; } else if (k === 'End') { setPct(85, true); e.preventDefault(); return; } else if (k === 'Enter' || k === ' ') { setPct(50, true); e.preventDefault(); return; } else return; setPct(pct + d, true); e.preventDefault(); });
    root.addEventListener('click', function (e) {
      var m = e.target.closest('[data-m]'); if (m) setMode(m.dataset.m);
      if (e.target.id === 'pvX') close();
    });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !root || root.hidden) return; if (document.querySelector('.sheet.open,#calcPopup.open,.modal.open,.modal.on')) return; /* Esc closes Knovo or the calculator first */ close(); }, true);
  }
  function setMode(m) {
    root.dataset.mode = m;
    var dv2 = root.querySelector('#pvDiv'); if (dv2) dv2.setAttribute('aria-orientation', m === 'stack' ? 'horizontal' : 'vertical');
    [].forEach.call(root.querySelectorAll('.pvBar [data-m]'), function (b) { b.classList.toggle('on', b.dataset.m === m); });
  }
  function frame(host, src, title) { host.innerHTML = '<iframe title="' + esc(title) + '" src="' + esc(src) + '#view=FitH&navpanes=0" style="flex:1;border:0;width:100%;background:#2a2d33"></iframe>'; }
  function pane(host, path, label, a, mine) {
    host.innerHTML = '<div class="pvMsg">Opening…</div>';
    a.removeAttribute('href');
    resolve(path).then(function (u) {
      if (mine !== tok) return;
      a.href = u; frame(host, u, label);
    }, function (e) { if (mine === tok) host.innerHTML = '<div class="pvMsg">' + esc(why(e)) + '</div>'; });
  }
  function open(paper, ms, title) {
    build(); S = { paper: paper, ms: ms }; tok++;
    var mine = tok;
    root.querySelector('#pvTitle').textContent = title || 'Mock paper';
    var a = root.querySelector('#pvA'), b = root.querySelector('#pvB');
    pane(root.querySelector('#pvQ'), paper, 'Question paper', a, mine);
    pane(root.querySelector('#pvM'), ms, 'Mark scheme', b, mine);
    var narrow = window.matchMedia('(max-width:900px)').matches;
    setMode(narrow ? 'paper' : 'side');
    root.hidden = false; document.body.style.overflow = 'hidden';
    document.body.classList.add('pvOpen');
    var dock = document.getElementById('dock');
    if (dock && window.EVFloaty) { if (!DF) DF = EVFloaty(dock, 'ev_dockpv_pos', { when: function () { return document.body.classList.contains('pvOpen'); } }); DF.reset(); }
  }
  function close() { if (!root) return; document.body.classList.remove('pvOpen'); if (DF) DF.clear(); tok++; urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; root.hidden = true; document.body.style.overflow = ''; root.querySelector('#pvQ').innerHTML = ''; root.querySelector('#pvM').innerHTML = ''; }
  window.addEventListener('resize', function () { if (DF && document.body.classList.contains('pvOpen')) DF.reset(); });
  window.EV = window.EV || {}; EV.openPair = open; EV.closePair = close;
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-pair]'); if (!t) return; e.preventDefault();
    var p = t.dataset.pair.split('|'); open(p[0], p[1], t.dataset.pt);
  });
})();
