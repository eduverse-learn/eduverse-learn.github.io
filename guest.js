/* EduVerse · guest mode: look around without an account.
   A guest can browse the subjects, read the SHORT notes and print / save them, read exam technique, and see the classrooms
   and their teachers. Everything else asks for a free account. This is a gate on the page only (the site is static): it
   decides what the site shows and does, it is not a lock on the files themselves.
   core.js asks EV.guestRoute(route) before its members-only check; views.js asks EV.isGuest() to show short notes only. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.ST) return;
  var ST = EV.ST, esc = EV.esc, KEY = "ev_guest";
  var on = false;
  try { on = sessionStorage.getItem(KEY) === "1"; } catch (e) { }

  EV.isGuest = function () { return on && !ST.profile; };
  EV.guestStart = function () { on = true; try { sessionStorage.setItem(KEY, "1"); } catch (e) { } EV.go("qualifications"); };

  var TABS = { overview: 1, notes: 1, technique: 1, classroom: 1 };
  function allowed(r) {
    if (r.name === "qualifications" || r.name === "level" || r.name === "about") return true;
    if (r.name === "subject") return !!TABS[r.tab];
    if (r.name === "store") return !r.sec || r.sec === "classrooms" || r.sec === "notes";
    return false;
  }
  EV.guestRoute = function (r) {
    if (!EV.isGuest()) return r;
    if (r.name === "home") r = { name: "qualifications" };
    if (allowed(r)) r.guest = true;
    return r;
  };

  var css = document.createElement("style");
  css.textContent =
    "#guestBar{display:none}body.guest #guestBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:1180px;margin:10px auto 0;padding:10px 14px;border:1px solid var(--goldline);border-radius:16px;background:var(--deck2)}" +
    "#guestBar .gbT{flex:1 1 220px;font-size:.9rem;color:var(--dim)}#guestBar .gbT b{color:var(--ivory)}#guestBar .btn{min-height:40px}" +
    "body.guest .calc-fab,body.guest #calcFab,body.guest #calc-widget,body.guest .teachWa,body.guest #voiceBtn,body.guest #voiceAsk,body.guest #eduChip{display:none!important}" +
    "#guestAsk{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:18px;background:rgba(3,5,10,.72)}" +
    "#guestAsk .gaBox{width:min(420px,100%);border:1px solid var(--goldline);border-radius:18px;background:var(--deck);padding:22px;display:grid;gap:12px;text-align:center}" +
    "#guestAsk h2{margin:0;font-size:1.35rem}#guestAsk p{margin:0;color:var(--dim)}#guestAsk .btn{min-height:44px;justify-content:center}" +
    "#guestLook{margin-top:4px}@media(max-width:560px){body.guest #guestBar{margin:8px 10px 0}#guestBar .btn{flex:1 1 40%;justify-content:center}}";
  document.head.appendChild(css);

  var bar = document.createElement("nav");
  bar.id = "guestBar"; bar.setAttribute("aria-label", "Guest");
  bar.innerHTML = '<span class="gbT"><b>You are looking around as a guest.</b> Create a free account to use everything.</span>' +
    '<a class="btn sm" href="#qualifications">📚 Subjects</a><a class="btn sm" href="#store-classrooms">🎓 Classrooms</a>' +
    '<button type="button" class="btn sm gold" data-guest="up">Create free account</button><button type="button" class="btn sm" data-guest="in">Sign in</button>';
  var view = document.getElementById("view"); if (view && view.parentNode) view.parentNode.insertBefore(bar, view);

  function toSignin(tab) { close(); EV.signTab = tab; EV.go("signin"); }
  var box = null, back = null;
  function close() { if (!box) return; box.remove(); box = null; document.removeEventListener("keydown", keys, true); if (back && back.isConnected) back.focus(); }
  function keys(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab" || !box) return;
    var f = box.querySelectorAll("button"), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  EV.guestAsk = function () {
    if (box) return;
    back = document.activeElement;
    box = document.createElement("div"); box.id = "guestAsk";
    box.innerHTML = '<div class="gaBox" role="dialog" aria-modal="true" aria-labelledby="gaH"><h2 id="gaH">You need a free account for this</h2>' +
      '<p>Guests can read and print the short notes and see the classrooms. Sign up to practise, use Knovo, open lessons and keep your progress.</p>' +
      '<button type="button" class="btn gold" data-guest="up">Create free account</button><button type="button" class="btn" data-guest="in">Sign in</button>' +
      '<button type="button" class="btn ghost" data-guest="stay">Keep looking around</button></div>';
    document.body.appendChild(box);
    document.addEventListener("keydown", keys, true);
    box.querySelector("button").focus();
  };

  /* what a guest may press. Links between pages are always fine: the pages themselves are gated. */
  var MAY = "#guestBar *,#guestAsk *,summary,[data-nmode=short],[data-part],[data-chap],[data-lv],#printNotes,[data-pprint],[data-pjump],[data-cdet],.x,[data-close],#infoX,.evBackBtn,#peekFlip";
  var FILE = /\.(pdf|zip|docx?|pptx?|xlsx?|mp4|mp3|webm)(\?|#|$)/i;
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : e.target.parentNode;
    var g = t.closest("[data-guest]");
    if (g) { e.preventDefault(); e.stopPropagation(); if (g.dataset.guest === "stay") close(); else toSignin(g.dataset.guest); return; }
    if (box && t === box) { close(); return; }
    if (!EV.isGuest() || (EV.route && EV.route.name === "signin")) return;
    var el = t.closest("a[href],button,input,select,textarea,label,[role=button]");
    if (!el || el.matches(MAY) || el.closest("#guestBar,#guestAsk,dialog,[role=dialog]") && el.matches(".x,[data-close],.btn.ghost")) return;
    if (el.tagName === "A") {
      var h = el.getAttribute("href") || "";
      if (!el.hasAttribute("download") && !FILE.test(h)) return;
    }
    e.preventDefault(); e.stopPropagation(); EV.guestAsk();
  }, true);
  document.addEventListener("submit", function (e) {
    if (!EV.isGuest() || (EV.route && EV.route.name === "signin")) return;
    e.preventDefault(); e.stopPropagation(); EV.guestAsk();
  }, true);

  /* the body class follows every page change */
  var render0 = EV.render;
  EV.render = function () {
    var out = render0.apply(this, arguments);
    document.body.classList.toggle("guest", EV.isGuest() && EV.route.name !== "signin");
    close();
    return out;
  };

  /* the sign-in page: the way in for a guest */
  var signin0 = EV.views.signin;
  EV.views.signin = function (el, r) {
    signin0(el, r);
    if (ST.profile) return;
    var intro = el.querySelector(".signIntro"); if (!intro || el.querySelector("#guestLook")) return;
    var h = intro.querySelector(".signH1");
    if (h && on && r && r.gated) h.textContent = "Create a free account to do this.";
    (h || intro.firstChild).insertAdjacentHTML("afterend", '<div id="guestLook" class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn" style="min-height:44px">👀 ' +
      (on ? "Keep looking around as a guest" : "Look around as a guest") + '</button><span class="small muted">' + esc("No account needed to read short notes and see classrooms.") + "</span></div>");
    el.querySelector("#guestLook button").addEventListener("click", EV.guestStart);
  };
})();
