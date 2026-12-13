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
    '.pvPane+.pvPane{border-left:2px solid #f0b429}' +
    '.pvPane h4{margin:0;padding:5px 10px;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;background:#17233a;color:#f0b429}' +
    '.pvPane iframe{flex:1;border:0;width:100%;background:#2a2d33}' +
    '.pvMsg{flex:1;display:grid;place-items:center;padding:20px;text-align:center;opacity:.85}' +
    '#pvRoot[data-mode="paper"] .pvPane.ms,#pvRoot[data-mode="ms"] .pvPane.qp{display:none}' +
    /* Ask Knovo and the calculator stay on top of the viewer, and both can be dragged out of the way here */
    'body.pvOpen:not(.signedOut) #dock{display:flex!important;z-index:10010;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none}body.pvOpen #dock.drag{cursor:grabbing}' +
    'body.pvOpen #calcFab{z-index:10009}body.pvOpen #calcPopup{z-index:10025}body.pvOpen .scrim{z-index:10020}body.pvOpen .sheet{z-index:10030}body.pvOpen .modal{z-index:10040}body.pvOpen .toast{z-index:10050}' +
    '#pvRoot[data-mode="stack"] .pvBody{flex-direction:column}#pvRoot[data-mode="stack"] .pvPane+.pvPane{border-left:0;border-top:2px solid #f0b429}';
  function build() {
    if (root) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'pvRoot'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Paper and mark scheme');
    root.innerHTML = '<div class="pvBar"><b id="pvTitle"></b>' +
      '<button type="button" data-m="side">Side by side</button><button type="button" data-m="stack">Stacked</button><button type="button" data-m="paper">Paper</button><button type="button" data-m="ms">Mark scheme</button>' +
      '<a id="pvA" target="_blank" rel="noopener">Open paper</a><a id="pvB" target="_blank" rel="noopener">Open mark scheme</a><button type="button" id="pvX">Close</button></div>' +
      '<div class="pvBody"><div class="pvPane qp"><h4>Question paper</h4><div style="display:flex;flex:1;min-height:0" id="pvQ"></div></div><div class="pvPane ms"><h4>Mark scheme</h4><div style="display:flex;flex:1;min-height:0" id="pvM"></div></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      var m = e.target.closest('[data-m]'); if (m) setMode(m.dataset.m);
      if (e.target.id === 'pvX') close();
    });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !root || root.hidden) return; if (document.querySelector('.sheet.open,#calcPopup.open,.modal.open,.modal.on')) return; /* Esc closes Knovo or the calculator first */ close(); }, true);
  }
  function setMode(m) {
    root.dataset.mode = m;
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
