/* EduVerse · navmenu.js: the map of the site, the top menu with drop-downs, the phone tab bar and the row of sub-pages.

   THE MAP (EV.nav.MAP) is the one list every menu is drawn from: eight categories in a fixed order, Store last, each with
   its numbered sub-pages. An entry is shown only when its page exists (EV.views[route] is a function), so a part that is
   not built yet never leaves a dead link, and it appears by itself as soon as its file is loaded.

   1. TOP MENU (computers, 821px and wider). The links in <nav id="nav"> are the categories. A category with two or more
      pages opens a panel under it: on hover (after a short wait), on a click or tap when it is closed, and with Enter,
      Space or the down arrow. The category is still a real link to its first page: a click while its panel is open goes
      there. Escape closes and gives the focus back, the arrow keys move, a click outside closes, the panel is kept inside
      the screen. The open page marks its CATEGORY in the row.
   2. PHONE TAB BAR (under 821px): Dashboard · Study · Knovo · Universe · Arena · Squads · More. A category with no page
      yet is replaced by Mock, Labs or Ranks (in that order). More opens the ☰ menu (menu.js draws it from the same map).
   3. EV.subnav: the numbered row of sub-pages at the top of every page that belongs to a category with sub-pages. It sits
      between the top bar and the page (outside #view, so a page that redraws itself can never remove or double it) and
      is hidden in full-screen modes and on pages that are not in the map.

   For other parts:  EV.nav.cats()  EV.nav.where(route)  EV.nav.refresh()  EV.subnav.refresh()  EV.subnav.state()
   A badge on a menu entry: EV.nav.badge("friends", function () { return 2; })  (0 or "" shows nothing). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !EV.views || EV.nav) return;
  var ST = EV.ST, esc = EV.esc;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function teacher() { try { return !!(LV && ((LV.user() || {}).role === "teacher" || (LV.isEducator && LV.isEducator()) || (LV.isOwner && LV.isOwner()))); } catch (e) { return false; } }

  /* ------------------------------------------------------------------ the map ------------------------------------------------------------------ */
  var MAP = [
    { id: "dashboard", t: "Dashboard", ic: "📊", subs: [
      { r: "dashboard", t: "Overview", d: "Your streak, XP and progress in one look" },
      { r: "plan", t: "Plan", d: "Today’s tasks and your exam countdown" },
      { r: "mistakes", t: "Mistakes", d: "Retry what went wrong until it is right" },
      { r: "technique", t: "Technique", d: "How marks are earned in the exam" },
      { r: "examiner", t: "You are the examiner", d: "Mark a sample answer like a real examiner" },
      { r: "mock", t: "Mocks", d: "Sit a timed paper, then mark it" },
      { r: "insights", t: "Weak topics", d: "See which topics need more work" },
      { r: "week", t: "My week", d: "A report of your week to share" }] },
    { id: "study", t: "Study", ic: "📒", subs: [
      { r: "study", t: "Study area", d: "Your recordings, notes and experiments" },
      { r: "formulas", t: "Formula sheets", d: "Every formula by subject, with search" },
      { r: "kit", t: "Revision kits", d: "Recall cards and mini mocks for each book" },
      { r: "community", t: "Tests & sheets", d: "Made by students. Make your own too" },
      { r: "lab", t: "Labs", d: "Do the practical on screen first" }] },
    { id: "knovo", t: "Knovo", ic: "✦", k: 1, subs: [
      { r: "knovo", t: "Knovo", d: "Your tutor: ask, get marked, scan a question" }] },
    { id: "universe", t: "Universe", ic: "🪐", subs: [
      { r: "universe", t: "Universe", d: "Your subjects as worlds you can explore" }] },
    { id: "arena", t: "Arena", ic: "🏟️", subs: [
      { r: "arena", t: "Arena", d: "Everything you can play, in one place" },
      { r: "duel", t: "1v1 duels", d: "Race another student on the same questions" },
      { r: "boss", t: "Monthly boss", d: "Everyone fights one boss each month" }] },
    { id: "squads", t: "Squads", ic: "👥", subs: [
      { r: "squad", t: "My squad", d: "Study with up to 15 friends" },
      { r: "hall", t: "Study hall", d: "Study quietly together with a timer" },
      { r: "friends", t: "Friends", d: "Add friends and challenge them" },
      { r: "classes", t: "My class", t2: "My classes", d: "Messages and work from your teacher", d2: "Your classes and their scores" },
      { r: "invite", t: "Invite friends", d: "You both get bonus Knovo credits" }] },
    { id: "ranks", t: "Ranks", ic: "🏆", subs: [
      { r: "ranks", t: "Ranks", d: "The leaderboards and where you stand" }] },
    { id: "store", t: "Store", ic: "🛍️", subs: [
      { r: "store", t: "Store", d: "Plans, papers, classrooms and notes" }] }
  ];
  /* pages that are not in the map themselves but belong to one of its pages (for marking the category) */
  var NEAR = {
    remind: ["dashboard", "plan"], kitbook: ["study", "kit"], kitmock: ["study", "kit"], tplay: ["study", "community"], tmake: ["study", "community"],
    testreview: ["study", "community"], subject: ["study", ""], topic: ["study", ""], duelq: ["arena", "duel"], duelgo: ["arena", "duel"],
    duelrev: ["arena", "duel"], friendlink: ["squads", "friends"], join: ["squads", "invite"], papers: ["store", "store"], paperSubj: ["store", "store"]
  };
  /* the phone tab bar: these categories, and what stands in for one that has no page yet */
  var TABS = ["dashboard", "study", "knovo", "universe", "arena", "squads"];
  var SPARE = [{ r: "mock", t: "Mock", ic: "⏱" }, { r: "lab", t: "Labs", ic: "🧪" }, { r: "ranks", t: "Ranks", ic: "🏆" }];

  function has(r) { return typeof EV.views[r] === "function"; }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  /* the categories that can be shown now, each with the pages that exist */
  function cats() {
    var tch = teacher(), out = [];
    MAP.forEach(function (c) {
      var subs = c.subs.filter(function (s) { return has(s.r); }).map(function (s, i) {
        return { r: s.r, href: "#" + s.r, no: two(i + 1), t: tch && s.t2 ? s.t2 : s.t, d: tch && s.d2 ? s.d2 : s.d };
      });
      if (subs.length) out.push({ id: c.id, t: c.t, ic: c.ic, k: !!c.k, subs: subs, href: subs[0].href, drop: subs.length > 1 });
    });
    return out;
  }
  function cat(id) { return cats().filter(function (c) { return c.id === id; })[0] || null; }
  /* where a page is in the map: { cat, sub, exact }. exact = it is one of the numbered pages itself (not a page under one). */
  function where(r) {
    r = r || EV.route || {}; var name = r.name || "", hit = null;
    if (name === "study" && r.sec === "create") return { cat: "study", sub: "community", exact: true };   /* "My tests & sheets" is a part of Tests & sheets */
    MAP.forEach(function (c) { c.subs.forEach(function (s) { if (!hit && s.r === name) hit = { cat: c.id, sub: s.r, exact: !(name === "lab" && r.arg) }; }); });
    if (hit) return hit;
    var n = NEAR[name]; return n ? { cat: n[0], sub: n[1], exact: false } : { cat: "", sub: "", exact: false };
  }
  function signedIn() { return !!ST.profile; }

  /* small numbers on entries (friend requests). Other parts can add their own. */
  var BADGE = {};
  function badgeOf(r) { var f = BADGE[r], v = ""; if (f) { try { v = f(); } catch (e) { v = ""; } } return v ? String(v) : ""; }
  BADGE.friends = function () { var f = EV.friends && EV.friends.inbox ? EV.friends.inbox() : null, n = f ? Number(f.requests) || 0 : 0; return n > 9 ? "9+" : n || ""; };
  function badgeHTML(r, word) { var b = badgeOf(r); return b ? '<i class="nmBadge" data-badge="' + esc(r) + '">' + esc(b) + '<span class="sr"> ' + esc(word || "new") + "</span></i>" : ""; }
  var BWORD = { friends: "new friend requests", squad: "new squad messages" };

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    /* the row */
    ".nav a{display:inline-flex;align-items:center;gap:6px;min-height:40px;flex:0 0 auto}.nav a:focus-visible{outline-offset:-2px;border-radius:999px}" +
    ".nav a[aria-expanded=true]{color:var(--ivory);background:var(--deck2)}.nav a.k[aria-expanded=true]{color:var(--teal);background:var(--tealsoft)}" +
    ".nmCaret{width:7px;height:7px;flex:none;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.75;transition:transform .2s}" +
    ".nav a[aria-expanded=true] .nmCaret{transform:translateY(1px) rotate(225deg)}" +
    ".nmBadge{flex:none;font-style:normal;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--gold);color:#1a1300;font:800 .66rem/18px var(--body);text-align:center}" +
    ".snTabs .nmBadge{position:relative}" +   /* keeps the hidden screen-reader word inside the badge, so the row of sub-pages cannot push the page sideways */
    /* the panels */
    "#nmPanels{position:absolute;left:0;right:0;top:100%;height:0;pointer-events:none}" +
    ".nmPanel{position:absolute;top:8px;left:0;width:min(372px,calc(100vw - 16px));max-height:calc(100vh - 86px);overflow-y:auto;pointer-events:auto;padding:16px 10px 10px;border-radius:20px;border:1px solid var(--rim2);background:linear-gradient(170deg,#0e131a,#07090c);box-shadow:0 34px 70px rgba(0,0,0,.72),0 0 0 1px rgba(0,0,0,.4);opacity:0;transform:translateY(-6px);transition:opacity .18s ease,transform .22s cubic-bezier(.2,.8,.2,1)}" +
    ".nmPanel.wide{width:min(716px,calc(100vw - 16px))}.nmPanel.show{opacity:1;transform:none}.nmPanel::before{content:\"\";position:absolute;left:0;right:0;top:-10px;height:10px}" +
    ".nmEy{display:flex;align-items:center;gap:12px;margin:0 10px 10px;font:800 .66rem/1 var(--body);letter-spacing:.26em;text-transform:uppercase;color:var(--gold)}.nmEy::after{content:\"\";flex:1;height:1px;background:linear-gradient(90deg,var(--goldline),transparent)}" +
    ".nmRows{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr)}.nmPanel.wide .nmRows{grid-auto-flow:column;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:8px}" +
    ".nmRows li{border-top:1px solid var(--rim)}.nmRows li.first{border-top:0}" +
    ".nmRow{display:grid;grid-template-columns:2.1em minmax(0,1fr) auto;align-items:center;gap:10px;min-height:56px;padding:8px 12px;border-radius:12px;text-decoration:none;color:var(--ivory);position:relative}" +
    ".nmRow .no{font:700 .74rem var(--mono);color:#9aa2ab;letter-spacing:.04em}.nmRow b{display:block;font-weight:650;font-size:.93rem;line-height:1.25}.nmRow small{display:block;font-size:.76rem;color:#a2a9b1;line-height:1.35;margin-top:1px}" +
    ".nmRow .ar{color:#9aa2ab;font-size:.95rem;transition:transform .2s,color .2s}.nmRow:hover,.nmRow:focus-visible{background:rgba(255,255,255,.05)}.nmRow:hover .ar,.nmRow:focus-visible .ar{transform:translateX(4px);color:var(--gold)}.nmRow:hover .no,.nmRow:focus-visible .no{color:var(--gold)}" +
    ".nmRow:focus-visible{outline:2px solid var(--gold);outline-offset:-2px;border-radius:12px}" +
    ".nmRow.on{background:var(--goldsoft)}.nmRow.on .no,.nmRow.on b{color:var(--gold)}.nmRow.on::before{content:\"\";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:3px;background:var(--gold)}" +
    ".nmHere{font:800 .6rem/1 var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--gold);border:1px solid var(--goldline);border-radius:999px;padding:5px 8px;white-space:nowrap}" +
    /* the row of sub-pages */
    ".snBar{border-bottom:1px solid var(--rim);background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,0))}" +
    ".snIn{max-width:1180px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:flex;align-items:stretch;gap:6px;min-width:0}" +
    ".snCat{flex:none;display:flex;align-items:center;gap:12px;padding-right:8px;font:800 .64rem/1 var(--body);letter-spacing:.24em;text-transform:uppercase;color:var(--gold)}.snCat::after{content:\"\";width:1px;height:18px;background:var(--rim2)}" +
    ".snTabs{flex:1;min-width:0;display:flex;gap:2px;margin:0;padding:0;list-style:none;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;overscroll-behavior-x:contain;scroll-behavior:auto;-webkit-overflow-scrolling:touch}.snTabs::-webkit-scrollbar{display:none}" +
    ".snTabs.snL{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 28px);mask-image:linear-gradient(90deg,transparent 0,#000 28px)}" +
    ".snTabs.snR{-webkit-mask-image:linear-gradient(270deg,transparent 0,#000 28px);mask-image:linear-gradient(270deg,transparent 0,#000 28px)}" +
    ".snTabs.snL.snR{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 28px,#000 calc(100% - 28px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 28px,#000 calc(100% - 28px),transparent 100%)}" +
    ".snTabs li{flex:none;display:flex}" +
    ".snTab{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 13px;white-space:nowrap;text-decoration:none;color:#a9b0b8;font-weight:600;font-size:.86rem;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .2s,border-color .2s}" +
    ".snTab .no{font:700 .68rem var(--mono);color:#8b939c;letter-spacing:.04em}.snTab:hover{color:var(--ivory)}.snTab:focus-visible{outline:2px solid var(--gold);outline-offset:-3px;border-radius:10px}" +
    ".snTab.on{color:var(--ivory);border-bottom-color:var(--gold);font-weight:700}.snTab.on .no{color:var(--gold)}" +
    "@media(max-width:700px){.snCat{display:none}.snTab{padding:0 11px}}.snBar.snTight .snCat{display:none}" +
    "@media print{.snBar,#nmPanels{display:none!important}}" +
    /* phones and tablets: the bottom tab bar now starts under 821px, and holds seven tabs */
    ".tabbar button{font:inherit;border:0;background:transparent;cursor:pointer}" +
    "@media(max-width:820px){" +
      ".topbar .in{flex-wrap:nowrap;height:auto;padding-block:8px}.nav,.nvArr,#nmPanels{display:none!important}" +
      ".tabbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:65;background:rgba(4,5,8,.96);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-top:1px solid var(--rim);padding:6px max(4px,env(safe-area-inset-right,0px)) calc(6px + env(safe-area-inset-bottom,0px)) max(4px,env(safe-area-inset-left,0px));gap:0}" +
      ".tabbar a,.tabbar button{flex:1 1 0;min-width:0;min-height:48px;display:grid;justify-items:center;align-content:center;gap:1px;padding:4px 1px;border-radius:12px;text-decoration:none;color:#a2a9b1;font-size:.64rem;font-weight:600;line-height:1.25;letter-spacing:-.01em;white-space:nowrap;position:relative}" +
      ".tabbar a .i,.tabbar button .i{font-size:1.2rem;line-height:1.1}.tabbar a.on,.tabbar button[aria-expanded=true]{color:var(--gold);background:var(--deck2)}.tabbar a.k.on{color:var(--teal)}" +
      ".tabbar a:focus-visible,.tabbar button:focus-visible{outline:2px solid var(--gold);outline-offset:-2px;border-radius:12px}" +
      ".tabbar .nmBadge{position:absolute;top:2px;left:calc(50% + 6px)}" +
      "body{padding-bottom:calc(66px + env(safe-area-inset-bottom,0px))}body.signedOut .tabbar,body.inMock .tabbar{display:none}body.signedOut,body.inMock{padding-bottom:0}" +
      ".dock{display:none}.bellDrop{top:calc(62px + env(safe-area-inset-top,0px))}.toast{bottom:calc(84px + env(safe-area-inset-bottom,0px))}" +
      /* on the Knovo page the calculator button used to drop onto the last tab (now More, the way to every page): it sits under the top bar there instead */
      "html body.inKnovo #calcFab{bottom:auto;top:calc(72px + env(safe-area-inset-top,0px))}" +
    "}" +
    /* the tab bar used to start at 720px: the floating things that other files lift above it there are lifted from 721 to 820px too */
    "@media(max-width:820px) and (min-width:721px){body #voiceAsk,body #voiceTalk{bottom:calc(76px + env(safe-area-inset-bottom,0px))}body #voiceBubble{bottom:calc(140px + env(safe-area-inset-bottom,0px))}" +
      "body #frCard{bottom:calc(84px + env(safe-area-inset-bottom,0px))}body .hlChip{bottom:calc(82px + env(safe-area-inset-bottom,0px))}body .imFoot{bottom:calc(72px + env(safe-area-inset-bottom,0px))}body .tmSticky{bottom:calc(68px + env(safe-area-inset-bottom,0px))}}" +
    "@media(max-width:400px){.tabbar a,.tabbar button{font-size:.58rem;letter-spacing:-.02em}.tabbar a .i,.tabbar button .i{font-size:1.1rem}}" +
    "@media(prefers-reduced-motion:reduce){.nmPanel,.nmCaret,.nmRow .ar,.snTab{transition:none}}";
  function css() { if (document.getElementById("nmCss")) return; var s = document.createElement("style"); s.id = "nmCss"; s.textContent = CSS; document.head.appendChild(s); }
  css();

  /* ------------------------------------------------------------------ the top row and its panels ------------------------------------------------------------------ */
  var nav = document.getElementById("nav"), bar = $(".topbar"), tabbar = document.getElementById("tabbar"), view = document.getElementById("view");
  var panels = null, SIG = "", OPEN = "", openT = 0, closeT = 0;
  function trig(id) { return nav ? $('a[data-cat="' + id + '"]', nav) : null; }
  function panel(id) { return document.getElementById("nmPanel-" + id); }
  function rowsOf(p) { return $$("a.nmRow", p); }
  function wide() { return !window.matchMedia || window.matchMedia("(min-width:821px)").matches; }

  function build() {
    var list = cats(), sig = JSON.stringify(list) + "|" + (signedIn() ? 1 : 0);
    if (sig === SIG) return false;
    SIG = sig; closeNow(false);
    if (nav) {
      $$("a:not([data-cat])", nav).forEach(function (a) { a.hidden = true; });      /* the row holds the categories only */
      $$("a[data-cat]", nav).forEach(function (a) {
        var c = list.filter(function (x) { return x.id === a.getAttribute("data-cat"); })[0], car = $(".nmCaret", a);
        a.hidden = !c; if (!c) return;
        a.setAttribute("href", c.href);
        if (c.drop) {
          a.setAttribute("aria-expanded", "false"); a.setAttribute("aria-controls", "nmPanel-" + c.id);
          if (!car) { car = document.createElement("span"); car.className = "nmCaret"; car.setAttribute("aria-hidden", "true"); var cn = $(".cartN", a); a.insertBefore(car, cn || null); }
        } else { a.removeAttribute("aria-expanded"); a.removeAttribute("aria-controls"); if (car) car.remove(); }
      });
    }
    if (bar) {
      if (!panels) { panels = document.createElement("div"); panels.id = "nmPanels"; bar.appendChild(panels); wirePanels(); }
      panels.innerHTML = list.filter(function (c) { return c.drop; }).map(function (c) {
        var two = c.subs.length > 5, half = Math.ceil(c.subs.length / 2);
        return '<div class="nmPanel' + (two ? " wide" : "") + '" id="nmPanel-' + c.id + '" data-cat="' + c.id + '" role="group" aria-labelledby="nmEy-' + c.id + '" hidden>' +
          '<p class="nmEy" id="nmEy-' + c.id + '">' + esc(c.t) + "</p>" +
          '<ul class="nmRows" role="list"' + (two ? ' style="grid-template-rows:repeat(' + half + ',auto)"' : "") + ">" + c.subs.map(function (s, i) {
            return '<li' + (i === 0 || (two && i === half) ? ' class="first"' : "") + '><a class="nmRow" href="' + s.href + '" data-go="' + s.r + '"><span class="no" aria-hidden="true">' + s.no + '</span><span class="tx"><b>' + esc(s.t) + "</b><small>" + esc(s.d) + '</small></span><span class="ar" aria-hidden="true">→</span></a></li>';
          }).join("") + "</ul></div>";
      }).join("");
    }
    tabs(list);
    if (nav) nav.setAttribute("data-ready", "1");
    if (tabbar) tabbar.setAttribute("data-ready", "1");
    try { if (window.EVNavFit) window.EVNavFit.fit(); } catch (e) { }
    return true;
  }

  /* the phone tab bar */
  function tabs(list) {
    if (!tabbar) return;
    var used = {}, spare = SPARE.slice(), h = "";
    TABS.forEach(function (id) {
      var c = list.filter(function (x) { return x.id === id; })[0];
      if (c) { c.subs.forEach(function (s) { used[s.r] = 1; }); h += '<a href="' + c.href + '" data-n="' + c.subs[0].r + '" data-cat="' + c.id + '"' + (c.k ? ' class="k"' : "") + '><span class="i" aria-hidden="true">' + c.ic + "</span>" + esc(c.t) + "</a>"; return; }
      h += "\u0000";                                                         /* a place to fill from the spare list */
    });
    h = h.replace(/\u0000/g, function () {
      var s; while ((s = spare.shift())) { if (has(s.r)) break; }
      return s ? '<a href="#' + s.r + '" data-n="' + s.r + '" data-spare="' + s.r + '"><span class="i" aria-hidden="true">' + s.ic + "</span>" + esc(s.t) + "</a>" : "";
    });
    h += '<button type="button" id="tabMore" aria-controls="drawer" aria-expanded="false"><span class="i" aria-hidden="true">☰</span>More</button>';
    if (tabbar.__h !== h) { tabbar.__h = h; tabbar.innerHTML = h; }
  }
  if (tabbar) tabbar.addEventListener("click", function (e) {
    if (!e.target.closest("#tabMore")) return;
    var d = document.getElementById("drawer");
    if (d && d.classList.contains("open")) { if (EV.closeDrawer) EV.closeDrawer(); } else if (EV.openDrawer) EV.openDrawer();
  });

  /* mark the open page: its category in the row and in the tab bar, its own row in the panels */
  function mark() {
    var w = signedIn() ? where() : { cat: "", sub: "" }, name = (EV.route || {}).name || "";
    if (nav) $$("a[data-cat]", nav).forEach(function (a) {
      var on = a.getAttribute("data-cat") === w.cat && !!w.cat;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", a.getAttribute("href") === "#" + w.sub && w.exact ? "page" : "true"); else a.removeAttribute("aria-current");
    });
    if (tabbar) {
      var exact = $$("a[data-spare]", tabbar).filter(function (a) { return a.getAttribute("data-spare") === name; })[0];
      $$("a", tabbar).forEach(function (a) {
        var on = exact ? a === exact : (!!w.cat && a.getAttribute("data-cat") === w.cat);
        a.classList.toggle("on", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    }
    if (panels) $$("a.nmRow", panels).forEach(function (a) { here(a, w.exact && a.getAttribute("data-go") === w.sub); });
    paintBadges();
  }
  /* the row of the open page says so in words too (colour is never the only sign) */
  function here(a, on) {
    a.classList.toggle("on", on);
    var ar = $(".ar", a), tag = $(".nmHere", a);
    if (on) { a.setAttribute("aria-current", "page"); if (!tag) { tag = document.createElement("span"); tag.className = "nmHere"; tag.textContent = "You are here"; a.appendChild(tag); } if (ar) ar.hidden = true; }
    else { a.removeAttribute("aria-current"); if (tag) tag.remove(); if (ar) ar.hidden = false; }
  }
  function paintBadges() {
    var squads = 0;
    Object.keys(BADGE).forEach(function (r) {
      var b = badgeOf(r);
      $$('[data-go="' + r + '"]').forEach(function (a) {
        var old = $(".nmBadge", a);
        if (!b) { if (old) old.remove(); return; }
        if (old && old.firstChild && old.firstChild.nodeValue === b) return;
        if (old) old.remove();
        var holder = document.createElement("span"); holder.innerHTML = badgeHTML(r, BWORD[r]);
        var at = $(".ar", a) || $(".nmHere", a); a.insertBefore(holder.firstChild, at || null);
      });
      if (b && where({ name: r }).cat === "squads") squads += parseInt(b, 10) || 1;
    });
    /* a request waiting inside Squads shows on the category and on its tab too */
    [trig("squads"), tabbar ? $('a[data-cat="squads"]', tabbar) : null].forEach(function (a) {
      if (!a) return; var old = $(".nmBadge", a), txt = squads > 9 ? "9+" : String(squads || "");
      if (!txt) { if (old) old.remove(); return; }
      if (old && old.firstChild && old.firstChild.nodeValue === txt) return;
      if (old) old.remove();
      var i = document.createElement("i"); i.className = "nmBadge"; i.innerHTML = esc(txt) + '<span class="sr"> new in Squads</span>';
      a.insertBefore(i, $(".nmCaret", a) || null);
    });
  }

  /* ---- opening and closing ---- */
  function place(id) {
    var a = trig(id), p = panel(id); if (!a || !p || !bar) return;
    var ab = a.getBoundingClientRect(), bb = bar.getBoundingClientRect(), vw = document.documentElement.clientWidth, w = p.offsetWidth;
    var x = Math.max(8, Math.min(vw - w - 8, ab.left - 12));
    p.style.left = Math.round(x - bb.left) + "px";
  }
  function openPanel(id, focus) {
    clearTimeout(openT); clearTimeout(closeT);
    var a = trig(id), p = panel(id); if (!a || !p || a.hidden || !wide()) return;
    if (OPEN && OPEN !== id) closeNow(false);
    if (EV.closeBell) { try { EV.closeBell(); } catch (e) { } }
    OPEN = id; p.hidden = false; place(id); a.setAttribute("aria-expanded", "true");
    void p.offsetWidth; p.classList.add("show");
    if (focus) { var rs = rowsOf(p), t = focus === "last" ? rs[rs.length - 1] : rs[0]; if (t) try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
  }
  function closeNow(giveBack) {
    clearTimeout(openT); clearTimeout(closeT);
    if (!OPEN) return;
    var id = OPEN, a = trig(id), p = panel(id); OPEN = "";
    if (p) { var had = p.contains(document.activeElement); p.classList.remove("show"); p.hidden = true; if (a && (giveBack || had)) try { a.focus({ preventScroll: true }); } catch (e) { } }
    if (a && a.hasAttribute("aria-expanded")) a.setAttribute("aria-expanded", "false");
  }
  function later(fn, ms) { return setTimeout(fn, ms); }
  var HOVER_IN = 110, HOVER_SWAP = 60, HOVER_OUT = 260;

  if (nav) {
    /* hover with a mouse: a short wait before it opens, a longer one before it closes */
    nav.addEventListener("pointerover", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var a = e.target.closest && e.target.closest("a[data-cat]"); if (!a || !nav.contains(a)) return;
      var id = a.getAttribute("data-cat"); clearTimeout(closeT); clearTimeout(openT);
      if (!a.hasAttribute("aria-expanded")) { if (OPEN) closeT = later(function () { closeNow(false); }, HOVER_SWAP); return; }
      if (OPEN === id) return;
      openT = later(function () { openPanel(id, false); }, OPEN ? HOVER_SWAP : HOVER_IN);
    });
    nav.addEventListener("pointerout", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var to = e.relatedTarget; if (to && to.closest && (to.closest("#nav a[data-cat]") || to.closest(".nmPanel"))) return;
      clearTimeout(openT); if (OPEN) { clearTimeout(closeT); closeT = later(function () { closeNow(false); }, HOVER_OUT); }
    });
    /* a click or tap: opens a closed panel; when the panel is already open the link goes to the first page */
    nav.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[data-cat]"); if (!a) return;
      if (!a.hasAttribute("aria-expanded") || !wide()) { closeNow(false); return; }
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var id = a.getAttribute("data-cat");
      if (OPEN === id) { closeNow(false); return; }                             /* a normal link from here on */
      e.preventDefault(); openPanel(id, e.detail === 0 ? "first" : false);       /* detail 0 = Enter on the link */
    });
    nav.addEventListener("keydown", function (e) {
      var a = e.target.closest && e.target.closest("a[data-cat]"); if (!a) return;
      var id = a.getAttribute("data-cat"), drop = a.hasAttribute("aria-expanded"), k = e.key;
      if (drop && (k === " " || k === "Spacebar" || k === "ArrowDown")) { e.preventDefault(); openPanel(id, "first"); return; }
      if (drop && k === "ArrowUp") { e.preventDefault(); openPanel(id, "last"); return; }
      if (k === "ArrowRight" || k === "ArrowLeft" || k === "Home" || k === "End") {
        var all = $$("a[data-cat]", nav).filter(function (x) { return !x.hidden; }), i = all.indexOf(a), n = all.length;
        var to = k === "Home" ? 0 : k === "End" ? n - 1 : (i + (k === "ArrowRight" ? 1 : n - 1)) % n;
        e.preventDefault(); closeNow(false); if (all[to]) all[to].focus();
      }
    });
    nav.addEventListener("scroll", function () { if (OPEN) closeNow(false); }, { passive: true });
  }
  function wirePanels() {
    panels.addEventListener("pointerover", function (e) { if (e.pointerType && e.pointerType !== "mouse") return; if (e.target.closest(".nmPanel")) clearTimeout(closeT); });
    panels.addEventListener("pointerout", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var to = e.relatedTarget; if (to && to.closest && (to.closest(".nmPanel") || (OPEN && to.closest("#nav a[data-cat]") === trig(OPEN)))) return;
      clearTimeout(closeT); closeT = later(function () { closeNow(false); }, HOVER_OUT);
    });
    panels.addEventListener("click", function (e) {
      var a = e.target.closest("a.nmRow"); if (!a) return;
      var same = (location.hash || "") === a.getAttribute("href");
      setTimeout(function () { closeNow(false); if (same && EV.render) { EV.render(); window.scrollTo(0, 0); } }, 0);
    });
    panels.addEventListener("keydown", function (e) {
      var p = e.target.closest(".nmPanel"); if (!p) return;
      var rs = rowsOf(p), i = rs.indexOf(document.activeElement), n = rs.length, k = e.key, to = -1;
      if (k === "Escape") { e.preventDefault(); e.stopPropagation(); closeNow(true); return; }
      if (k === "Tab") { var a = trig(p.getAttribute("data-cat")); closeNow(false); if (a) a.focus(); return; }   /* the Tab then carries on from the category */
      if (k === "ArrowDown") to = (i + 1) % n; else if (k === "ArrowUp") to = (i + n - 1) % n; else if (k === "Home") to = 0; else if (k === "End") to = n - 1;
      else if ((k === "ArrowRight" || k === "ArrowLeft") && p.classList.contains("wide")) { var half = Math.ceil(n / 2), j = k === "ArrowRight" ? i + half : i - half; if (j >= 0 && j < n) to = j; else return; }
      if (to < 0) return; e.preventDefault(); if (rs[to]) rs[to].focus();
    });
  }
  document.addEventListener("pointerdown", function (e) {
    if (!OPEN) return; var t = e.target;
    if (t.closest && (t.closest(".nmPanel") || t.closest("#nav a[data-cat]"))) return;
    closeNow(false);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && OPEN) { var a = trig(OPEN), had = a && (document.activeElement === a); closeNow(had); } });
  document.addEventListener("focusin", function (e) {
    if (!OPEN) return; var t = e.target;
    if (t.closest && (t.closest(".nmPanel") || t.closest("#nav a[data-cat]") === trig(OPEN))) return;
    closeNow(false);
  });
  window.addEventListener("resize", function () { if (OPEN) { if (wide()) place(OPEN); else closeNow(false); } });
  window.addEventListener("blur", function () { clearTimeout(openT); });

  /* ------------------------------------------------------------------ EV.subnav: the row of sub-pages ------------------------------------------------------------------ */
  var sn = null, snSig = "", snState = { shown: false, cat: "", sub: "" };
  function fullScreen() {
    var b = document.body, r = EV.route || {};
    if (EV.mockRunning || b.classList.contains("inMock") || b.classList.contains("duOpen")) return true;
    if (document.getElementById("duRoot") || document.getElementById("bsRoot") || document.getElementById("chRoot") || document.getElementById("evTour") || document.getElementById("knovoLiveModal")) return true;   /* a duel, a boss fight, a squad challenge, the tour, a Live Lesson */
    var tq = document.getElementById("tqRoot"); if (tq && !tq.hidden) return true;
    if (r.name === "kitmock" || r.name === "tplay" || r.name === "duelq" || r.name === "duelgo") return true;
    return false;
  }
  function wanted() {
    if (!signedIn() || !view) return null;
    var r = EV.route || {}; if (!r.name || r.gated) return null;
    var w = where(r); if (!w.cat || !w.exact) return null;
    var c = cat(w.cat); if (!c || !c.drop) return null;
    if (!c.subs.some(function (s) { return s.r === w.sub; })) return null;
    if (fullScreen()) return null;
    if (!view.querySelector(".pageHead")) return null;                      /* a page in a running or full-screen state has no page head */
    return { c: c, sub: w.sub };
  }
  function snEdges() {
    var t = sn && $(".snTabs", sn); if (!t) return;
    var over = t.scrollWidth > t.clientWidth + 2, x = t.scrollLeft, max = t.scrollWidth - t.clientWidth;
    t.classList.toggle("snL", over && x > 2); t.classList.toggle("snR", over && x < max - 2);
  }
  /* when the tabs do not all fit, the category name in front of them gives up its place first */
  function snFit() {
    var t = sn && $(".snTabs", sn); if (!t || sn.hidden) return;
    sn.classList.remove("snTight");
    if (t.scrollWidth > t.clientWidth + 2) sn.classList.add("snTight");
    snEdges();
  }
  function snReveal(smooth) {
    var t = sn && $(".snTabs", sn), a = t && $(".snTab.on", t); if (!t || !a) return;
    if (t.scrollWidth <= t.clientWidth + 2) { snEdges(); return; }
    var tb = t.getBoundingClientRect(), ab = a.getBoundingClientRect(), pad = 40, dx = 0;
    if (ab.left < tb.left + pad) dx = ab.left - tb.left - pad; else if (ab.right > tb.right - pad) dx = ab.right - tb.right + pad;
    if (dx) { if (smooth && t.scrollBy && !EV.reduce) t.scrollBy({ left: dx, behavior: "smooth" }); else t.scrollLeft += dx; }
    snEdges();
  }
  function snMake() {
    sn = document.createElement("nav"); sn.id = "evSubnav"; sn.className = "snBar"; sn.hidden = true;
    view.parentNode.insertBefore(sn, view);
    /* the mouse wheel moves the row sideways when it does not fit (the page still scrolls at either end) */
    sn.addEventListener("wheel", function (e) {
      var t = $(".snTabs", sn); if (!t || e.ctrlKey || t.scrollWidth <= t.clientWidth + 2) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!d) return; if (e.deltaMode === 1) d *= 32;
      var max = t.scrollWidth - t.clientWidth, x = t.scrollLeft;
      if ((d < 0 && x <= 0) || (d > 0 && x >= max - 1)) return;
      t.scrollLeft = x + d; e.preventDefault();
    }, { passive: false });
    sn.addEventListener("scroll", snEdges, true);
    sn.addEventListener("click", function (e) {
      var a = e.target.closest("a.snTab"); if (!a) return;
      if ((location.hash || "") === a.getAttribute("href") && EV.render) { e.preventDefault(); EV.render(); window.scrollTo(0, 0); }
    });
    sn.addEventListener("keydown", function (e) {
      var a = e.target.closest && e.target.closest("a.snTab"); if (!a) return;
      var all = $$("a.snTab", sn), i = all.indexOf(a), n = all.length, k = e.key, to = -1;
      if (k === "ArrowRight") to = (i + 1) % n; else if (k === "ArrowLeft") to = (i + n - 1) % n; else if (k === "Home") to = 0; else if (k === "End") to = n - 1;
      if (to < 0) return; e.preventDefault(); all[to].focus();
    });
  }
  function snPaint() {
    if (!view || !view.parentNode) return;
    var w = wanted();
    if (!w) { if (sn && !sn.hidden) sn.hidden = true; snState = { shown: false, cat: "", sub: "" }; return; }
    if (!sn || !sn.isConnected) snMake();
    var sig = JSON.stringify(w.c.subs) + "|" + w.c.id, fresh = sig !== snSig;
    if (fresh) {
      snSig = sig; sn.setAttribute("aria-label", w.c.t + " pages");
      sn.innerHTML = '<div class="snIn"><span class="snCat" aria-hidden="true">' + esc(w.c.t) + '</span><ul class="snTabs" role="list">' + w.c.subs.map(function (s) {
        return '<li><a class="snTab" href="' + s.href + '" data-go="' + s.r + '"><span class="no" aria-hidden="true">' + s.no + "</span><span>" + esc(s.t) + "</span></a></li>";
      }).join("") + "</ul></div>";
    }
    var moved = fresh || snState.sub !== w.sub || !snState.shown;
    $$("a.snTab", sn).forEach(function (a) { var on = a.getAttribute("data-go") === w.sub; if (a.classList.contains("on") !== on) a.classList.toggle("on", on); if (on) { if (a.getAttribute("aria-current") !== "page") a.setAttribute("aria-current", "page"); } else if (a.hasAttribute("aria-current")) a.removeAttribute("aria-current"); });
    if (sn.hidden) sn.hidden = false;
    var was = snState.shown && !fresh; snState = { shown: true, cat: w.c.id, sub: w.sub };
    if (moved) { if (fresh || !was) snFit(); snReveal(was); paintBadges(); }
  }
  var snT = 0;
  function snSoon() { if (snT) return; snT = setTimeout(function () { snT = 0; try { snPaint(); } catch (e) { } }, 0); }
  EV.subnav = {
    refresh: function () { try { snPaint(); } catch (e) { } },
    el: function () { return sn; },
    state: function () { return { shown: snState.shown, cat: snState.cat, sub: snState.sub }; },
    family: function (r) { var w = where(r), c = w.cat && w.exact ? cat(w.cat) : null; return c && c.drop ? c : null; }
  };
  /* the page changes without a new address (a mock starts, a duel opens, a page finishes loading): look again */
  if (window.MutationObserver) {
    if (view) new MutationObserver(snSoon).observe(view, { childList: true, subtree: true });
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t === sn || (sn && sn.contains(t))) continue; snSoon(); return; } })
      .observe(document.body, { childList: true, attributes: true, attributeFilter: ["class", "hidden"], subtree: false });
    /* the talk quiz is shown and hidden with the hidden attribute on an element that stays in the page */
    var tqWatch = function () { var tq = document.getElementById("tqRoot"); if (tq && !tq.__snWatch) { tq.__snWatch = 1; new MutationObserver(snSoon).observe(tq, { attributes: true, attributeFilter: ["hidden"] }); } };
    new MutationObserver(tqWatch).observe(document.body, { childList: true }); tqWatch();
  }
  window.addEventListener("resize", function () { snFit(); snReveal(false); });

  /* ------------------------------------------------------------------ keeping everything in step ------------------------------------------------------------------ */
  function sync() { try { build(); mark(); snPaint(); } catch (e) { if (window.console) console.error(e); } }
  var render0 = EV.render;
  EV.render = function () {
    var out = render0.apply(this, arguments);
    closeNow(false); sync();
    return out;
  };
  document.addEventListener("ev-friends", function () { try { paintBadges(); } catch (e) { } });

  EV.nav = {
    MAP: MAP, cats: cats, cat: cat, where: where, has: has,
    refresh: function () { SIG = ""; snSig = ""; sync(); if (EV.paintDrawer) { try { EV.paintDrawer(); } catch (e) { } } },
    open: function (id) { openPanel(id, false); }, close: function () { closeNow(false); }, isOpen: function () { return OPEN; },
    badge: function (route, fn) { BADGE[route] = fn; try { paintBadges(); } catch (e) { } }, badgeHTML: function (r) { return badgeHTML(r, BWORD[r]); },
    spare: function () { return SPARE.slice(); }
  };
  /* if the first page was drawn before this file loaded */
  if (EV.route && EV.route.name) sync();
})();
