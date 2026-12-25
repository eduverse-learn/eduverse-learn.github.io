/* EduVerse · owner.js: the owner's command area (#owner). For now: testing the monthly bosses.
   Who sees it: only the one account whose email matches OWNER below (stored as a SHA-256 fingerprint, not as the
   address). Seeing the page gives no power by itself: a practice fight records nothing, and the only change to the
   live site (which boss is this month's) is checked again by the server (server-changes/owner-console.sql).
   Uses EV.boss.test / EV.boss.finisher (boss.js). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !window.crypto || !crypto.subtle) return;
  var esc = EV.esc, OWNER = "82cc84853419cc9460e14d6bac016f87240bb8d7ec5ac9134c3d1623827c6c72";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var known = { email: null, ok: false };

  function email() { return EV.ST.profile && LV.hasSession() ? String((LV.user() || {}).email || "").trim().toLowerCase() : ""; }
  function check() {
    var e = email();
    if (!e) return Promise.resolve(false);
    if (known.email === e) return Promise.resolve(known.ok);
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(e)).then(function (b) {
      var hex = Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      known = { email: e, ok: hex === OWNER }; return known.ok;
    });
  }
  EV.isConsoleOwner = function () { return known.email === email() && known.ok; };

  var css = document.createElement("style");
  css.textContent =
    "#ownBar{max-width:1180px;margin:10px auto 0;padding:0 16px}#ownBar a{min-height:44px}" +
    ".ownGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}" +
    ".ownB{display:grid;gap:8px;align-content:start;padding:14px;border:1px solid var(--rim);border-radius:14px;background:var(--deck2)}.ownB.now{border-color:var(--gold)}" +
    ".ownB h3{margin:0;font-size:1.05rem}.ownB .row{gap:8px;flex-wrap:wrap}.ownB .btn{min-height:40px}.ownMsg{min-height:1.5em;margin:0}";
  document.head.appendChild(css);

  /* the way in: a button above the Monthly boss page, for the owner only */
  var bar = document.createElement("div"); bar.id = "ownBar"; bar.hidden = true;
  bar.innerHTML = '<a class="btn gold sm" href="#owner">\uD83D\uDEE0 Command area (only you)</a>';
  var view = document.getElementById("view"); if (view && view.parentNode) view.parentNode.insertBefore(bar, view);
  function paintBar() { check().then(function (ok) { bar.hidden = !(ok && EV.route && EV.route.name === "boss"); }); }
  var render0 = EV.render;
  EV.render = function () { var out = render0.apply(this, arguments); bar.hidden = true; paintBar(); return out; };

  var now = "", msg = "", busy = false, ask = "";
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      if (e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "")) throw new Error("This needs the owner SQL first: paste owner-console.sql into Supabase.");
      throw e;
    });
  }
  function notFound(el) { el.innerHTML = '<div class="in page"><div class="empty" style="margin-top:30px"><b>Page not found</b><span>This page does not exist.</span><a class="btn gold sm" href="#home">Back to home</a></div></div>'; }
  function card(key, i) {
    var b = EV.boss.info(key), cur = key === now;
    return '<section class="ownB' + (cur ? " now" : "") + '" aria-label="' + esc(b.name) + '"><span class="small muted">' + MONTHS[i] + (cur ? ' \u00b7 <b style="color:var(--gold)">on the site now</b>' : "") + "</span><h3>" + esc(b.name) + "</h3>" +
      '<div class="row"><button type="button" class="btn sm gold" data-own="fight" data-k="' + key + '">\u2694\uFE0F Test fight</button>' +
      '<button type="button" class="btn sm" data-own="last" data-k="' + key + '">Nearly beaten</button>' +
      '<button type="button" class="btn sm" data-own="fin" data-k="' + key + '">Finisher</button></div>' +
      (cur ? "" : '<div class="row">' + (ask === key
        ? '<span class="small">Every student will see this boss this month.</span><button type="button" class="btn sm gold" data-own="set" data-k="' + key + '">Yes, change it</button><button type="button" class="btn sm ghost" data-own="no">No</button>'
        : '<button type="button" class="btn sm ghost" data-own="ask" data-k="' + key + '">Make it this month\u2019s boss</button>') + "</div>") + "</section>";
  }
  function paint(el) {
    if (!el.isConnected || !EV.route || EV.route.name !== "owner") return;
    el.innerHTML = '<div class="in page"><div class="pageHead"><span class="eyebrow"><b>Only you</b> \u00b7 Command area</span><h1>Bosses</h1><p class="sub">Test fights record nothing and use none of your daily attacks. \u201cNearly beaten\u201d starts the boss with a tenth of its health, so one or two right answers show how it falls.</p></div>' +
      '<p class="ownMsg small" id="ownMsg" role="status" aria-live="polite">' + esc(msg) + "</p>" +
      '<div class="ownGrid">' + EV.boss.KEYS.map(card).join("") + "</div></div>";
  }
  EV.views.owner = function (el) {
    el.innerHTML = '<div class="in page"><p class="muted" role="status">Loading\u2026</p></div>';
    check().then(function (ok) {
      if (!EV.route || EV.route.name !== "owner") return;
      if (!ok || !EV.boss) return notFound(el);
      msg = ""; ask = ""; paint(el);
      rpc("eduverse_boss_state").then(function (s) { if (s && s.boss) { now = s.boss.key; paint(el); } }, function () { });
    });
    if (el.getAttribute("data-own-on")) return;
    el.setAttribute("data-own-on", "1");
    el.addEventListener("click", function (e) {
      var t = e.target.closest("[data-own]"); if (!t || !EV.isConsoleOwner() || !EV.route || EV.route.name !== "owner") return;
      var k = t.getAttribute("data-k"), what = t.getAttribute("data-own");
      if (what === "fight") return EV.boss.test(k, 1);
      if (what === "last") return EV.boss.test(k, 0.1);
      if (what === "fin") return EV.boss.finisher(k);
      if (what === "ask") { ask = k; msg = ""; paint(el); var y = el.querySelector('[data-own="set"]'); if (y) y.focus(); return; }
      if (what === "no") { ask = ""; return paint(el); }
      if (what === "set" && !busy) {
        busy = true; msg = "Changing\u2026"; paint(el);
        rpc("eduverse_console_set_boss", { p_key: k }).then(function () {
          busy = false; ask = ""; now = k; msg = "Done. " + EV.boss.info(k).name + " is now this month\u2019s boss for everyone. Health and damage are unchanged.";
          paint(el); if (EV.boss.refresh) EV.boss.refresh(true);
        }, function (x) { busy = false; ask = ""; msg = x.message || "That did not work. Please try again."; paint(el); });
      }
    });
  };
})();
