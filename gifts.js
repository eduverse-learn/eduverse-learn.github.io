/* EduVerse · gifts.js: the EduVerse ID, gifts for a friend, and "You got a gift!". Needs server-changes/gifts-and-friends.sql.

   EV.myId()        a Promise of this student's own ID: 8 letters and numbers, the same code friends add them with.
                    '' when signed out or while the server step is not in yet.
   Gift to a friend every thing in the basket has a button. The student types the friend's ID, sees the friend's first
                    name, and the basket line is marked "Gift for …". Nothing is charged: checkout is not open.
   You got a gift   when the owner gives something by ID or email, the student is told once, on their next visit (or within a few minutes if the site is open). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || EV.myId) return;
  var $ = EV.$, esc = EV.esc;
  var ID_RE = /^[A-HJ-NP-Z2-9]{8}$/;
  function signedIn() { return !!(EV.ST && EV.ST.profile && LV.hasSession()); }
  function who() { return signedIn() ? String((LV.user() || {}).email || EV.ST.profile.email || "") : ""; }

  var mine = { u: "", p: null };
  EV.myId = function () {
    var u = who(); if (!u) return Promise.resolve("");
    if (mine.u !== u || !mine.p) {
      mine = { u: u, p: LV.rpc("eduverse_my_id", {}).then(function (v) { return ID_RE.test(v || "") ? v : ""; }, function () { mine.p = null; return ""; }) };
    }
    return mine.p;
  };

  /* ------------------------------------------------------------------ "Gift to a friend" ------------------------------------------------------------------ */
  function css() {
    if (document.getElementById("evGiftCss")) return;
    var s = document.createElement("style"); s.id = "evGiftCss";
    s.textContent = "#evGift{position:fixed;inset:0;z-index:11000;display:grid;place-items:center;padding:20px;background:rgba(4,6,9,.78);overflow:auto}" +
      "#evGift form{width:min(400px,100%);box-sizing:border-box;display:grid;gap:12px;padding:22px;border-radius:20px;border:1px solid var(--goldline);background:var(--deck);color:var(--ivory)}" +
      "#evGift h2{margin:0;font-size:1.2rem}#evGift p{margin:0;font-size:.9rem;color:var(--dim);line-height:1.5}#evGift .inp{text-transform:uppercase;letter-spacing:.12em}" +
      "#evGift .msg{min-height:1.4em;color:var(--ivory)}#evGift .msg.bad{color:var(--bad)}#evGift .acts{display:flex;gap:10px;flex-wrap:wrap}#evGift .btn{min-height:46px;flex:1;justify-content:center}";
    document.head.appendChild(s);
  }
  function closeGift() { var el = document.getElementById("evGift"); if (el) el.remove(); window.removeEventListener("hashchange", closeGift); }
  function item(id) { return EV.cart().filter(function (x) { return x.id === id; })[0]; }
  function repaint() { var y = window.scrollY; EV.save(); EV.render(); window.scrollTo(0, y); }

  function askId(cartId) {
    var it = item(cartId); if (!it) return;
    if (!signedIn()) { EV.toast("Sign in to send a gift."); EV.go("signin"); return; }
    css(); closeGift();
    var el = document.createElement("div"); el.id = "evGift"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "evGiftT");
    el.innerHTML = '<form autocomplete="off"><h2 id="evGiftT">🎁 Gift to a friend</h2><p>' + esc(it.t) + '</p><p>Ask your friend for their EduVerse ID. It is on their Profile page.</p>' +
      '<label class="sr" for="evGiftId">Friend’s EduVerse ID</label><input class="inp" id="evGiftId" maxlength="12" placeholder="ABCD2345" autocapitalize="characters" spellcheck="false">' +
      '<p class="msg" id="evGiftMsg" role="status" aria-live="polite"></p><div class="acts"><button class="btn gold" type="submit" id="evGiftGo">Find friend</button><button class="btn" type="button" data-gf="no">Cancel</button></div></form>';
    document.body.appendChild(el);
    var inp = el.querySelector("input"), msg = el.querySelector("#evGiftMsg"), go = el.querySelector("#evGiftGo"), found = null;
    function say(t, bad) { msg.textContent = t; msg.className = "msg" + (bad ? " bad" : ""); }
    inp.addEventListener("input", function () { found = null; go.textContent = "Find friend"; say(""); });
    el.addEventListener("click", function (e) { if (e.target === el || e.target.closest("[data-gf]")) closeGift(); });
    el.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeGift(); } });
    el.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (found) { var x = item(cartId); if (x) x.gift = found; closeGift(); EV.toast("🎁 Marked as a gift for " + found.name); repaint(); return; }
      var v = inp.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      if (!ID_RE.test(v)) { say("An EduVerse ID has 8 letters and numbers. Check it and try again.", true); return; }
      go.disabled = true; say("Looking…");
      LV.rpc("eduverse_profile_card", { p_handle: v }).then(function (c) {
        go.disabled = false;
        if (!c || !c.handle) { say("No student has that ID. Check it and try again.", true); return; }
        if (c.is_me) { say("That is your own ID. Type your friend’s ID.", true); return; }
        found = { id: v, name: String(c.name || "Student").slice(0, 30) };
        say("This is " + found.name + ". Is that your friend?"); go.textContent = "Yes, gift it to " + found.name;
      }, function (er) {
        go.disabled = false;
        say(/not found/i.test(er.message || "") ? "No student has that ID. Check it and try again." : "That could not be checked. Please try again in a moment.", true);
      });
    });
    window.addEventListener("hashchange", closeGift);
    inp.focus();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-giftto],[data-ungift]"); if (!b) return;
    e.preventDefault();
    if (b.hasAttribute("data-giftto")) { askId(b.getAttribute("data-giftto")); return; }
    var x = item(b.getAttribute("data-ungift")); if (x) { delete x.gift; repaint(); }
  });
  /* the basket line under an item: who it is for */
  EV.giftLine = function (x) {
    return x.gift && ID_RE.test(x.gift.id || "")
      ? '<p style="color:var(--gold)">🎁 Gift for ' + esc(x.gift.name) + " · ID " + esc(x.gift.id) + ' <button type="button" class="btn sm ghost" data-ungift="' + esc(x.id) + '">Not a gift</button></p>'
      : '<p><button type="button" class="btn sm" data-giftto="' + esc(x.id) + '">🎁 Gift to a friend</button></p>';
  };

  /* ------------------------------------------------------------------ "You got a gift!" ------------------------------------------------------------------ */
  var G = { u: "", at: 0, waiting: [], t: 0, showing: false };
  function busy() { return !!(EV.mockRunning || document.getElementById("duRoot") || document.getElementById("bsRoot") || document.getElementById("evAsk") || document.getElementById("evGift") || document.hidden); }
  function show() {
    clearTimeout(G.t);
    if (!G.waiting.length || G.showing || who() !== G.u) return;
    if (busy()) { G.t = setTimeout(show, 4000); return; }      /* never over a duel, a boss fight or a mock */
    G.showing = true;
    var list = G.waiting.splice(0, 6);
    EV.ask({ icon: "🎁", title: "You got a gift!", text: "From EduVerse: " + list.join(", ") + ".", ok: "Thank you", no: "" }).then(function () {
      G.showing = false;
      if (LV.loadPlan) try { LV.loadPlan(); } catch (e) { }
      if (window.EVFrames && window.EVFrames.mine) try { window.EVFrames.mine(true); } catch (e) { }
      show();
    });
  }
  function check() {
    var u = who(); if (!u) return;
    if (G.u !== u) G = { u: u, at: 0, waiting: [], t: 0, showing: false };
    if (Date.now() - G.at < 180000) return;       /* at most every 3 minutes, so an open tab hears about it too */
    G.at = Date.now();
    var mineNow = G;
    LV.rpc("eduverse_gifts_take", {}).then(function (r) {
      if (G !== mineNow || !Array.isArray(r) || !r.length) return;
      G.waiting = G.waiting.concat(r.map(function (t) { return String(t).slice(0, 80); })); show();
    }, function () { });      /* the server step is not in yet: nothing to show */
  }
  var later = 0;
  var render0 = EV.render;
  EV.render = function () {
    var out = render0.apply(this, arguments);
    clearTimeout(later); later = setTimeout(check, 1500);
    return out;
  };
  later = setTimeout(check, 2500);
})();
