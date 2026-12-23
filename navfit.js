/* EduVerse top menu that always fits or scrolls.
   The row of links in the top bar (Dashboard … Store, Ranks) is wider than the space left on most laptop screens once a
   student is signed in, so the last links were cut off and a mouse could not reach them (the row only scrolled by touch).
   This file: 1) makes the row tighter, in two steps, only when it does not fit; 2) if it still does not fit, shows small
   ‹ › buttons and soft faded edges; 3) lets the mouse wheel, a trackpad and a drag move the row sideways; 4) keeps the
   link of the open page in view. Nothing here changes which links exist.
   The links are now the eight categories (navmenu.js adds their drop-downs). While the student is using the row (the
   mouse is on it, the keyboard focus is in it, or a drop-down is open) the row is never moved by itself. */
(function () {
  "use strict";
  var nav = document.getElementById("nav"), bar = document.querySelector(".topbar .in");
  if (!nav || !bar) return;

  var st = document.createElement("style");
  st.textContent =
    ".nvArr{flex:0 0 auto;width:32px;height:40px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:700 1.05rem/1 var(--body);cursor:pointer;display:grid;place-items:center;padding:0;margin:0 -6px}" +
    ".nvArr[hidden]{display:none}.nvArr:disabled{opacity:.28;cursor:default}.nvArr:hover:not(:disabled){border-color:var(--goldline);color:var(--gold)}" +
    "#nav{scroll-behavior:auto;overscroll-behavior-x:contain}#nav.nvDrag{cursor:grabbing;user-select:none}#nav.nvDrag a{pointer-events:none}" +
    "#nav.nvL{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 26px);mask-image:linear-gradient(90deg,transparent 0,#000 26px)}" +
    "#nav.nvR{-webkit-mask-image:linear-gradient(270deg,transparent 0,#000 26px);mask-image:linear-gradient(270deg,transparent 0,#000 26px)}" +
    "#nav.nvL.nvR{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 26px,#000 calc(100% - 26px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 26px,#000 calc(100% - 26px),transparent 100%)}" +
    "@media(min-width:821px){.topbar .in.nvT1{gap:8px}.topbar .in.nvT1 .nav a{padding:7px 8px;font-size:.8rem}" +
    ".topbar .in.nvT2 .nav{gap:0}.topbar .in.nvT2 .nav a{padding:7px 6px;font-size:.78rem}.topbar .in.nvT2 .brand span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}" +
    "@media(max-width:820px){.nvArr{display:none!important}}";
  document.head.appendChild(st);

  function mk(cls, label, ch) {
    var b = document.createElement("button"); b.type = "button"; b.className = "nvArr " + cls; b.hidden = true;
    b.setAttribute("aria-label", label); b.tabIndex = -1; b.textContent = ch; return b;
  }
  var L = mk("nvPrev", "Show earlier menu links", "‹"), R = mk("nvNext", "Show more menu links", "›");
  nav.parentNode.insertBefore(L, nav); nav.parentNode.insertBefore(R, nav.nextSibling);

  function shown() { return getComputedStyle(nav).display !== "none"; }
  function over() { return nav.scrollWidth > nav.clientWidth + 2; }
  function edges() {
    var o = shown() && over(), x = nav.scrollLeft, max = nav.scrollWidth - nav.clientWidth;
    nav.classList.toggle("nvL", o && x > 2); nav.classList.toggle("nvR", o && x < max - 2);
    L.disabled = !(x > 2); R.disabled = !(x < max - 2);
  }
  /* tighten only as far as needed; the arrows come last */
  function fit() {
    if (!shown()) { L.hidden = R.hidden = true; return; }
    L.hidden = R.hidden = true; bar.classList.remove("nvT1", "nvT2");
    if (over()) bar.classList.add("nvT1");
    if (over()) bar.classList.add("nvT2");
    if (over()) { L.hidden = R.hidden = false; }
    edges(); shownFor = nav.querySelector("a.on"); reveal(false);
  }
  /* keep the open page's link inside the visible part of the row */
  function reveal(smooth) {
    if (!shown() || !over()) return;
    var a = nav.querySelector("a.on"); if (!a) return;
    var nb = nav.getBoundingClientRect(), ab = a.getBoundingClientRect(), pad = 34, dx = 0;
    if (ab.left < nb.left + pad) dx = ab.left - nb.left - pad; else if (ab.right > nb.right - pad) dx = ab.right - nb.right + pad;
    if (dx) { if (smooth && nav.scrollBy) nav.scrollBy({ left: dx, behavior: "smooth" }); else nav.scrollLeft += dx; }
    edges();
  }
  /* The row is brought to the open category when that category CHANGES (or the space changes), not every time
     something else in the top bar updates: a student who scrolled the row to look further along keeps their place. */
  var shownFor = null;
  function revealNew(smooth) { var a = nav.querySelector("a.on"); if (a === shownFor) { edges(); return; } if (busy()) return; shownFor = a; reveal(smooth); }
  /* the student is using the row right now: do not pull it back to the open page under their hand */
  function busy() { try { return nav.matches(":hover") || nav.contains(document.activeElement) || !!document.querySelector(".nmPanel.show"); } catch (e) { return false; } }
  function step(dir) { var d = Math.max(140, Math.round(nav.clientWidth * 0.6)) * dir; if (nav.scrollBy) nav.scrollBy({ left: d, behavior: "smooth" }); else nav.scrollLeft += d; }
  L.addEventListener("click", function () { step(-1); }); R.addEventListener("click", function () { step(1); });
  nav.addEventListener("scroll", edges, { passive: true });

  /* a mouse wheel turns the row sideways (only when it does not fit, so the page still scrolls otherwise) */
  nav.addEventListener("wheel", function (e) {
    if (!over() || e.ctrlKey) return;
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!d) return;
    if (e.deltaMode === 1) d *= 32;
    var max = nav.scrollWidth - nav.clientWidth, x = nav.scrollLeft;
    if ((d < 0 && x <= 0) || (d > 0 && x >= max - 1)) return;      /* at the end: let the page scroll */
    nav.scrollLeft = x + d; e.preventDefault();
  }, { passive: false });

  /* drag with the mouse; a real drag does not count as a click on a link */
  var drag = null;
  nav.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.button !== 0 || !over()) return; drag = { x: e.clientX, s: nav.scrollLeft, moved: false }; });
  window.addEventListener("pointermove", function (e) {
    if (!drag) return; var dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true; nav.classList.add("nvDrag"); nav.scrollLeft = drag.s - dx;
  });
  function endDrag() { if (!drag) return; var m = drag.moved; drag = null; if (m) setTimeout(function () { nav.classList.remove("nvDrag"); }, 0); }
  window.addEventListener("pointerup", endDrag); window.addEventListener("pointercancel", endDrag);
  nav.addEventListener("click", function (e) { if (nav.classList.contains("nvDrag")) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* measure again whenever the space can change: the window, the chips on the right, the fonts, the page */
  var t = 0, sig = "";
  function soon() { clearTimeout(t); t = setTimeout(function () {
    var r = bar.querySelector(".tbR"), s = bar.clientWidth + "|" + (r ? r.offsetWidth : 0) + "|" + nav.children.length + "|" + (shown() ? 1 : 0);
    if (s !== sig) { sig = s; fit(); } else { edges(); revealNew(true); }
  }, 60); }
  window.addEventListener("resize", soon); window.addEventListener("hashchange", function () { setTimeout(soon, 30); });
  window.addEventListener("load", function () { sig = ""; soon(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sig = ""; soon(); });
  var right = bar.querySelector(".tbR");
  if (right && window.MutationObserver) new MutationObserver(soon).observe(right, { childList: true, subtree: true, attributes: true, characterData: true });
  if (window.MutationObserver) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].target !== nav) { setTimeout(function () { if (!drag) revealNew(true); }, 0); return; } }).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
  fit(); soon();
  window.EVNavFit = { fit: function () { sig = ""; fit(); }, over: over };
})();
