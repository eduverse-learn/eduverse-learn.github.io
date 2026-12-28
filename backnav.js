/* EduVerse · backnav.js: one consistent "← Back" control on every inner page, and "Back closes it" for every overlay.

   PAGES
   A quiet "← Back" link is placed at the top-left of every inner page. It is not drawn on Home, Dashboard, the
   sign-in pages, the Labs pages that already have their own breadcrumb trail, or a timed mock that is running.
   On a page that has the row of sub-pages above it (a page of the Dashboard, Study, Arena or Squads category) it is
   only drawn when the student came from a page outside that category: the row already takes them around inside it.
   Where does it go?
     1. To the page the student came from, if that was another EduVerse page. A small history of the pages visited
        is kept in sessionStorage (max 30, no loops: arriving at a page we already came from drops the pages above it,
        and switching tabs inside one page (subject tabs, store sections, study sections, topics) does not add a step).
     2. Otherwise (a page opened by a link, a reload in a new tab) to the page's logical PARENT.
     3. A few pages always go to their parent first (a subject tab goes to that subject's overview, a topic goes to
        its topics list, a store section goes to the Store), because the tab is a part of the page above it.
   The link is a normal <a href="#..."> so the keyboard, middle click and the browser's own button all keep working.

   OVERLAYS
   The Talk quiz, squad challenge, paper + mark scheme viewer, Study workspace, Live Lesson, Knovo side sheet,
   calculator, menu, plans and the small info pop-up are watched. While one is open the browser gets one extra history
   step, so the phone's system Back button CLOSES the overlay instead of leaving the page. Closing it any other way
   (its own Close button, Esc, the voice command "go back") removes that step again. The Esc key closes the Live Lesson,
   squad challenge and Study workspace (the others already close on Esc by themselves).

   FOR OTHER BUILDERS (routes that are added later)
     EV.backnav.parent('community', function (r) { return { to: '#study', label: 'Study area' }; });
         r is EV.route. Return { to:'#hash', label:'Study area' } or { ..., force:true } (always go to the parent, even when the student
         came from somewhere else) or null for "no Back button on this page". A route that registers nothing gets "Dashboard".
     EV.backnav.title('community', function (r) { return 'Community'; });
         The name used in other pages' "Back to ..." label when the student came from this page.
     EV.backnav.key('test', function (r) { return 'test:' + r.id; });
         Pages with the same key count as ONE page for the history (default: the route name).
     EV.backnav.hide('classes');                       no Back button on that route
     EV.backnav.overlay({ id:'myOverlay', isOpen:function(){...}, close:function(){...}, esc:true });
         Makes the system Back button close an overlay of your own. esc:true also closes it on Esc.
   Everything is built from EV.route and EV.views, so a route that is not registered still gets a safe Back button. */
(function () {
  'use strict';
  var EV = window.EV; if (!EV || EV.backnav) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------- style ---------------- */
  var CSS = '.evBack{display:flex;align-items:center;margin:0 0 14px;min-height:40px}' +
    '.in:not(.page) > .evBack{margin:10px 0 0}.sHead .in > .evBack{margin:0}' +
    '.evBackBtn{display:inline-flex;align-items:center;gap:8px;min-height:40px;max-width:100%;padding:0 16px 0 13px;border:1px solid var(--rim2);border-radius:999px;background:transparent;color:var(--dim);font-size:.86rem;font-weight:600;line-height:1.2;text-decoration:none;cursor:pointer;transition:color .2s,border-color .2s,background .2s}' +
    '.evBackBtn:hover{color:var(--ivory);border-color:var(--goldline);background:var(--goldsoft)}' +
    '.evBackBtn:focus-visible{outline:2px solid var(--gold);outline-offset:3px;border-radius:999px}' +
    '.evBackBtn .evBackTxt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.crumb[hidden]{display:none!important}' +
    '@media(max-width:600px){.evBackBtn .evBackTo{display:none}}' +
    /* the Knovo page is exactly one screen tall: leave room for the bar */
    '@media(min-width:1101px){.in > .evBack + .kw{height:calc(100vh - 62px - 60px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));min-height:560px;padding-top:6px}}' +
    /* every overlay close button is easy to tap on a phone */
    '#tqX,#chX,#pvX,#klClose,#wsClose,#sheetX,#calcClose{min-height:40px;min-width:40px}';
  function injectCss() { if (document.getElementById('evBackCss')) return; var s = document.createElement('style'); s.id = 'evBackCss'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------------- registries ---------------- */
  var PARENT = {}, TITLE = {}, KEY = {}, HIDE = { home: 1, qualifications: 1, dashboard: 1, signin: 1, newpassword: 1, admin: 1 };
  var DASH = function () { return { to: '#dashboard', label: 'Dashboard' }; };
  function lvShort(L) { return (L && L.meta && L.meta.short) || (L && L.title) || 'the level page'; }
  function subjOf(r) { return r && r.o; }

  PARENT.subjects = function () { return { to: '#home', label: 'Home' }; };
  PARENT.level = function () { return { to: '#qualifications', label: 'Choose qualification' }; };
  PARENT.subject = function (r) {
    var o = subjOf(r); if (!o) return { to: '#subjects', label: 'All subjects' };
    if (r.tab && r.tab !== 'overview') return { to: '#overview-' + o.slug, label: o.s.name + ' overview', force: true };
    return { to: '#level-' + o.level.slug, label: lvShort(o.level) };
  };
  PARENT.topic = function (r) {
    var T = EV.DBTOPIC && EV.DBTOPIC[r.id], o = T && EV.BYREF[T.ref];
    return o ? { to: '#topics-' + o.slug, label: o.s.name + ' topics', force: true } : { to: '#subjects', label: 'All subjects' };
  };
  PARENT.papers = function () { return { to: '#store', label: 'Store' }; };
  PARENT.paperSubj = function () { return { to: '#papers', label: 'Past papers' }; };
  PARENT.store = function (r) { return r.sec ? { to: '#store', label: 'Store', force: true } : DASH(); };
  PARENT.about = function () { return { to: '#home', label: 'Home' }; };
  PARENT.squad = DASH; PARENT.study = DASH; PARENT.mistakes = DASH; PARENT.plan = DASH; PARENT.mock = DASH; PARENT.ranks = DASH;
  PARENT.knovo = DASH; PARENT.lab = DASH; PARENT.technique = DASH; PARENT.partner = DASH; PARENT.educator = DASH;

  TITLE.home = function () { return 'Home'; };
  TITLE.qualifications = TITLE.home;
  TITLE.dashboard = function () { return 'Dashboard'; };
  TITLE.subjects = function () { return 'All subjects'; };
  TITLE.level = function (r) { var L = (EV.LEVELS || []).filter(function (x) { return x.slug === r.lk; })[0]; return L ? lvShort(L) : ''; };
  TITLE.subject = function (r) { var o = subjOf(r); return o ? o.s.name : ''; };
  TITLE.topic = function () { return 'Topics'; };
  TITLE.technique = function () { return 'Exam technique'; };
  TITLE.mistakes = function () { return 'Mistakes'; };
  TITLE.plan = function () { return 'Plan'; };
  TITLE.mock = function () { return 'Mock exams'; };
  TITLE.papers = function () { return 'Past papers'; };
  TITLE.paperSubj = function () { return 'Past papers'; };
  TITLE.store = function () { return 'Store'; };
  TITLE.ranks = function () { return 'Study ranks'; };
  TITLE.knovo = function () { return 'Knovo'; };
  TITLE.about = function () { return 'About'; };
  TITLE.partner = function () { return 'Partner area'; };
  TITLE.educator = function () { return 'Educator page'; };
  TITLE.study = function () { return 'Study area'; };
  TITLE.squad = function () { return 'Study squads'; };
  TITLE.lab = function () { return 'Labs'; };

  /* tabs inside one page are the same page for the history */
  KEY.subject = function (r) { return 'subject:' + (r.o ? r.o.slug : ''); };
  KEY.level = function (r) { return 'level:' + r.lk; };
  KEY.paperSubj = function (r) { return 'paperSubj:' + (r.o ? r.o.slug : ''); };
  KEY.topic = function () { return 'topic'; };
  KEY.lab = function (r) { return 'lab:' + (r.arg || ''); };

  function safe(fn, r, d) { try { var v = fn(r); return v == null ? d : v; } catch (e) { return d; } }
  function keyOf(r) { var f = KEY[r.name]; return String((f && safe(f, r, r.name)) || r.name); }
  function titleOf(r) { var f = TITLE[r.name]; return f ? String(safe(f, r, '') || '') : ''; }
  function parentOf(r) { var f = PARENT[r.name]; if (f === false) return null; return (f ? safe(f, r, DASH()) : DASH()); }

  /* ---------------- the visited pages ---------------- */
  var KEYSS = 'ev_nav_v1', MAXN = 30, stack = [];
  try { var raw = sessionStorage.getItem(KEYSS); if (raw) { var a = JSON.parse(raw); if (Array.isArray(a)) stack = a.filter(function (x) { return x && typeof x.k === 'string' && /^#[\w-]*$/.test(x.h || ''); }).slice(-MAXN); } } catch (e) { }
  function persist() { try { sessionStorage.setItem(KEYSS, JSON.stringify(stack)); } catch (e) { } }

  function track(r) {
    if (r.name === 'signin') { stack = []; persist(); return; }
    if (r.name === 'newpassword') return;
    var h = location.hash || '#home', p = EV.parse && EV.parse();
    if (p && p.name !== r.name) return; /* a redirect is under way: the real page will be drawn next */
    var k = keyOf(r), l = titleOf(r), top = stack[stack.length - 1];
    if (r.name === 'home' || r.name === 'dashboard') { stack = [{ k: k, h: h, l: l }]; persist(); return; }
    if (top && top.k === k) { top.h = h; top.l = l; }
    else if (stack.length >= 2 && stack[stack.length - 2].k === k) { stack.pop(); var t = stack[stack.length - 1]; t.h = h; t.l = l; }
    else { stack.push({ k: k, h: h, l: l }); if (stack.length > MAXN) stack.shift(); }
    persist();
  }

  function wanted(r) {
    if (!r || !r.name || HIDE[r.name] || !EV.views || !EV.views[r.name]) return null;
    if (!(EV.ST && EV.ST.profile)) return null;
    if (EV.mockRunning) return null;
    if (r.name === 'lab' && r.arg) return null; /* the lab pages draw their own breadcrumb with a Back button */
    if (r.name === 'mock') { var m = EV.mockState && EV.mockState(); if (m && m.stage && m.stage !== 'subject') return null; }
    var P = parentOf(r); if (P === null) return null;
    var k = keyOf(r), prev = stack[stack.length - 2];
    if (P && P.force) return P;
    /* A page with the row of sub-pages above it (navmenu.js: Dashboard, Study, Arena, Squads) already shows where it
       belongs and how to move around. Back is only drawn there when the student came from a page OUTSIDE that category. */
    var N = EV.nav, fam = N && N.where && EV.subnav && EV.subnav.family ? EV.subnav.family(r) : null;
    if (fam) {
      var from = prev && prev.h && prev.k !== k && stack[stack.length - 1] && stack[stack.length - 1].k === k ? prev : null;
      if (!from) return null;
      var fromCat = N.where({ name: String(from.k).split(':')[0] }).cat;
      if (fromCat === fam.id) return null;
      return { to: from.h, label: from.l };
    }
    if (prev && prev.h && prev.k !== k && stack[stack.length - 1] && stack[stack.length - 1].k === k) return { to: prev.h, label: prev.l };
    return P || DASH();
  }

  /* ---------------- drawing the bar ---------------- */
  function host(v) { return $('.sHead > .in', v) || (v.firstElementChild && v.firstElementChild.classList.contains('in') ? v.firstElementChild : $('.in', v)); }
  function paint() {
    var v = $('#view'); if (!v) return;
    var r = EV.route || {}, t = wanted(r), old = $('.evBack', v);
    document.body.classList.toggle('evHasBar', !!t);
    if (!t) {
      if (old) old.remove();
      /* under the row of sub-pages a page's own small "← Back to my dashboard" link is not needed either */
      try { if (EV.subnav && EV.subnav.family && EV.subnav.family(r) && EV.ST && EV.ST.profile) { var h0 = host(v); if (h0) [].forEach.call(h0.children, function (c) { if (c.tagName === 'A' && c.classList.contains('crumb')) c.hidden = true; }); } } catch (e) { }
      return;
    }
    var to = String(t.to || '#dashboard'), label = String(t.label || ''), sig = to + '|' + label, h = host(v);
    if (!h) { if (old) old.remove(); return; }
    if (old && old.parentNode === h && h.firstElementChild === old && old.getAttribute('data-sig') === sig) return;
    if (old) old.remove();
    var short = label.length > 30 ? label.slice(0, 29) + '…' : label;
    var bar = document.createElement('div'); bar.className = 'evBack'; bar.setAttribute('data-sig', sig);
    bar.innerHTML = '<a class="evBackBtn" href="' + esc(to) + '" aria-label="' + (label ? 'Back to ' + esc(label) : 'Back') + '"><span aria-hidden="true">←</span><span class="evBackTxt">Back' + (short ? '<span class="evBackTo"> to ' + esc(short) + '</span>' : '') + '</span></a>';
    bar.firstChild.addEventListener('click', function () { if ((location.hash || '#home') === to) EV.render(); });
    h.insertBefore(bar, h.firstChild);
    /* the page's own small "← something" link at the top is now this button: do not show two */
    [].forEach.call(h.children, function (c) { if (c.tagName === 'A' && c.classList.contains('crumb')) c.hidden = true; });
    [].forEach.call(v.querySelectorAll('.sHead .in > a.crumb'), function (c) { c.hidden = true; });
  }

  /* a page that draws itself later (squads, labs) replaces what was in #view: put the bar back */
  var paintT = 0;
  function later() { if (paintT) return; paintT = setTimeout(function () { paintT = 0; try { paint(); } catch (e) { } }, 30); }
  function watchView() {
    var v = $('#view'); if (!v || v.__evBackWatch) return; v.__evBackWatch = 1;
    new MutationObserver(function () { var r = EV.route || {}; if (!$('.evBack', v) || (wanted(r) === null && $('.evBack', v))) later(); }).observe(v, { childList: true, subtree: true });
  }

  var render0 = EV.render;
  EV.render = function () {
    var out = render0.apply(this, arguments);
    try { injectCss(); var r = EV.route || {}; track(r); paint(); watchView(); } catch (e) { }
    return out;
  };

  /* ---------------- overlays: the system Back button closes them ---------------- */
  var OV = [];
  function ov(def) { if (!def || !def.id) return; OV = OV.filter(function (o) { return o.id !== def.id; }); OV.push(def); }
  function visible(sel) { var n = $(sel); return !!n && !n.hidden; }
  function clickIf(sel) { var n = $(sel); if (n) n.click(); }
  ov({ id: 'ws', esc: true, isOpen: function () { return !!(EV.wsIsOpen && EV.wsIsOpen()); }, close: function () { EV.closeWorkspace && EV.closeWorkspace(); } });
  ov({ id: 'pair', isOpen: function () { return document.body.classList.contains('pvOpen'); }, close: function () { EV.closePair && EV.closePair(); } });
  ov({ id: 'tq', isOpen: function () { return visible('#tqRoot'); }, close: function () { if (EV.talkQuiz) EV.talkQuiz.close(); else clickIf('#tqX'); } });
  ov({ id: 'ch', esc: true, isOpen: function () { return !!$('#chRoot'); }, close: function () { clickIf('#chX'); } });
  ov({ id: 'live', esc: true, isOpen: function () { return !!$('#knovoLiveModal'); },
    close: function () {
      if (!(typeof window.knovoLiveActive === 'function' && window.knovoLiveActive())) { clickIf('#klClose'); return; }
      EV.ask({ icon: '🎓', title: 'End this Live Lesson?', text: 'The board and the conversation of this lesson will close.', ok: 'End the lesson', no: 'Keep learning' }).then(function (yes) { if (yes) clickIf('#klClose'); });
    } });
  ov({ id: 'sheet', isOpen: function () { return !!$('#sheet.open'); }, close: function () { EV.closeSheet && EV.closeSheet(); } });
  ov({ id: 'calc', isOpen: function () { return !!$('#calcPopup.open'); }, close: function () { clickIf('#calcClose'); } });
  ov({ id: 'drawer', isOpen: function () { return !!$('#drawer.open'); }, close: function () { EV.closeDrawer && EV.closeDrawer(); } });
  ov({ id: 'plans', isOpen: function () { return visible('#plans'); }, close: function () { var p = $('#plans'); if (p) p.hidden = true; } });
  ov({ id: 'info', isOpen: function () { return visible('#infoPop'); }, close: function () { EV.closeInfo && EV.closeInfo(); } });
  ov({ id: 'ask', isOpen: function () { return !!$('#evAsk'); }, close: function () { EV.ask.close(); } });

  var order = [], pushed = 0, silent = 0, syncT = 0;
  function isOpen(o) { try { return !!o.isOpen(); } catch (e) { return false; } }
  function openList() {
    var now = OV.filter(isOpen).map(function (o) { return o.id; });
    order = order.filter(function (id) { return now.indexOf(id) >= 0; });
    now.forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); });
    return order;
  }
  function sync() {
    syncT = 0; if (silent > 0) return;
    var n = openList().length;
    try {
      if (n > pushed) { while (pushed < n) { history.pushState({ evOv: 1 }, '', location.href); pushed++; } }
      else if (n < pushed) {
        var drop = pushed - n; pushed = n;
        if (history.state && history.state.evOv) { silent++; history.go(-drop); } /* take our own steps back off the history */
      }
    } catch (e) { pushed = n; }
  }
  function schedule() { if (syncT) return; syncT = setTimeout(sync, 0); }
  function closeTop() {
    var id = order[order.length - 1], o = OV.filter(function (x) { return x.id === id; })[0];
    if (o) { try { o.close(); } catch (e) { } }
  }
  window.addEventListener('popstate', function (e) {
    if (silent > 0) { silent--; schedule(); return; }
    if (pushed > 0) { pushed--; openList(); closeTop(); schedule(); return; }
    /* we came back onto a step that an overlay left behind after the page changed: skip it */
    if (e.state && e.state.evOv) { silent++; try { history.back(); } catch (x) { silent--; } }
  });
  window.addEventListener('hashchange', function () { if (pushed > 0) pushed = 0; }); /* the page changed under an open overlay: those steps are behind us now */

  /* Esc: the overlays that did not close on Esc by themselves. Never while typing, and never when the sheet,
     calculator, plans or info pop-up (which close themselves) are on top. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if ($('#sheet.open') || $('#calcPopup.open') || visible('#plans') || visible('#infoPop') || $('#drawer.open') || document.body.classList.contains('pvOpen') || visible('#tqRoot')) return;
    var t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    openList();
    var id = order[order.length - 1], o = OV.filter(function (x) { return x.id === id; })[0];
    if (!o || !o.esc) return;
    if (typing) { try { t.blur(); } catch (x) { } return; }
    try { o.close(); } catch (x) { }
  });

  function watchOverlays() {
    var mo = new MutationObserver(schedule);
    mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'hidden'], subtree: true, childList: false });
    new MutationObserver(schedule).observe(document.body, { childList: true });
    schedule();
  }
  if (document.body) watchOverlays(); else document.addEventListener('DOMContentLoaded', watchOverlays);

  /* ---------------- public API ---------------- */
  EV.backnav = {
    parent: function (name, fn) { PARENT[name] = fn; delete HIDE[name]; },
    title: function (name, fn) { TITLE[name] = fn; },
    key: function (name, fn) { KEY[name] = fn; },
    hide: function (name) { HIDE[name] = 1; },
    overlay: ov,
    stack: function () { return stack.slice(); },
    target: function () { return wanted(EV.route || {}); },
    repaint: paint
  };
  /* if the first page was already drawn before this file loaded, draw its bar now */
  try { if (EV.route && EV.route.name && $('#view') && $('#view').firstChild) { injectCss(); track(EV.route); paint(); watchView(); } } catch (e) { }
})();
