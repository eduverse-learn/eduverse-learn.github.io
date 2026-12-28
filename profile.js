/* EduVerse · profile.js: "Profile and settings" (#profile), one easy page: you (picture, name, frame), then settings,
   then Knovo, then your account. The picture and the name are saved on the account (server-changes/profile.sql);
   the server allows one name change in 7 days. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive, V = EV && (EV.views || window.V);
  if (!EV || !LV || !V) return;
  var ST = EV.ST, esc = EV.esc;
  var S = { me: null, state: "", busy: false, note: "", bad: false, ask: "" };

  function css() {
    if (document.getElementById("pfsCss")) return;
    var s = document.createElement("style"); s.id = "pfsCss";
    s.textContent =
      ".pfs{max-width:720px}.pfs .card{display:grid;gap:16px;margin-top:18px}.pfs h2{margin:0;font-family:var(--display);font-size:1.25rem}.pfs h3{margin:0 0 8px;font-size:.95rem}" +
      ".pfsHead{display:flex;align-items:center;gap:22px;flex-wrap:wrap}.pfsHead .avatar{width:88px;height:88px;font-size:2.1rem;margin:16px 22px 16px 16px}.pfsHead b{display:block;font-family:var(--display);font-size:1.4rem}.pfsHead small{display:block;color:#a9b0b8;overflow-wrap:anywhere}" +
      ".pfsPics{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:10px}" +
      ".pfsPic{display:grid;place-items:center;padding:6px;border:2px solid transparent;border-radius:16px;background:var(--deck2);color:var(--ivory);cursor:pointer;min-height:64px}.pfsPic svg{width:48px;height:48px;border-radius:50%}.pfsPic.on{border-color:var(--gold)}.pfsPic:hover{border-color:var(--goldline)}" +
      ".pfsPic span{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--goldsoft);color:var(--gold);font-weight:800;font-size:1.3rem}" +
      ".pfsName{display:flex;gap:8px;flex-wrap:wrap}.pfsName .inp{flex:1;min-width:180px}.pfsHint{margin:6px 0 0;font-size:.82rem;color:#a9b0b8}" +
      ".pfsMsg{margin:0;font-size:.88rem;min-height:1.3em}.pfsMsg.bad{color:var(--bad)}" +
      ".pfs .dRow{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}" +
      ".pfsBtns{display:flex;gap:10px;flex-wrap:wrap}";
    document.head.appendChild(s);
  }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function letter() { return String((ST.profile && ST.profile.name) || "G").charAt(0).toUpperCase(); }
  function day(iso) { return new Date(iso).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }); }
  function mine() { return (window.EVFrames && window.EVFrames.pic()) || ""; }

  function youHTML() {
    if (!signedIn()) return '<div class="card"><h2>You</h2><p class="sub" style="margin:0">Sign in to choose your picture, name and frame.</p><div class="pfsBtns"><a class="btn gold" href="#signin">✦ Sign in / Join free</a></div></div>';
    var lock = S.me && S.me.name_next_at, setup = S.state === "setup", pics = "", cur = mine(), P = window.EVPics;
    if (P) pics = '<button type="button" class="pfsPic' + (cur ? "" : " on") + '" data-pf="pic" data-id="" aria-pressed="' + !cur + '" aria-label="Just my first letter" title="Just my first letter"><span>' + esc(letter()) + "</span></button>" +
      P.list.map(function (id) { return '<button type="button" class="pfsPic' + (cur === id ? " on" : "") + '" data-pf="pic" data-id="' + id + '" aria-pressed="' + (cur === id) + '" aria-label="' + esc(P.name(id)) + '" title="' + esc(P.name(id)) + '">' + P.svg(id, "pfsArt") + "</button>"; }).join("");
    return '<div class="card"><div class="pfsHead"><div class="avatar" data-fm="1">' + esc(letter()) + '</div><div class="grow"><b>' + esc(ST.profile.name) + "</b><small>" + esc(ST.profile.email || "") + '</small><small style="color:var(--gold)">⭐ Level ' + EV.level(EV.shownXP()) + " · " + EV.shownXP() + " XP</small></div></div>" +
      '<p class="pfsMsg' + (S.bad ? " bad" : "") + '" role="status">' + esc(S.note) + "</p>" +
      (setup ? '<p class="pfsHint">Profile pictures and name changes are almost ready.</p>' : "") +
      "<div><h3>Your picture</h3>" + '<div class="pfsPics">' + pics + '</div><p class="pfsHint">Saved to your account. It stays the same on every device until you pick another.</p></div>' +
      '<div><h3>Your EduVerse ID</h3><div class="pfsName" style="align-items:center"><b id="pfsId" class="code" style="font-size:1.35rem;letter-spacing:.14em">' + esc(S.id || "…") + '</b>' +
      '<button class="btn sm" type="button" data-pf="copyid"' + (S.id ? "" : " disabled") + '>Copy</button></div><p class="pfsHint">This ID is only yours. Friends add you with it, and it is what someone needs to send you a gift.</p></div>' +
      '<div><h3>Your name</h3><form class="pfsName" data-pfname autocomplete="off"><label class="sr" for="pfsNameInp">Display name</label><input class="inp" id="pfsNameInp" maxlength="30" value="' + esc(S.ask || ST.profile.name) + '"' + (lock || setup ? " disabled" : "") + ">" +
      '<button class="btn gold" type="submit"' + (lock || setup || S.busy ? " disabled" : "") + ">" + (S.ask ? "Yes, change it" : "Save name") + "</button>" + (S.ask ? '<button class="btn" type="button" data-pf="keep">Cancel</button>' : "") + "</form>" +
      '<p class="pfsHint">' + (lock ? "You changed your name recently. You can change it again on " + esc(day(lock)) + "." : S.ask ? "Change your name to “" + esc(S.ask) + "”? You cannot change it again for 7 days." : "Other students see this name. You can change it once every 7 days.") + "</p></div>" +
      '<div><h3>Your frame</h3><div id="pfsFrames"></div></div></div>';
  }
  function toggle(attr, on, label) { return '<div class="dRow"><span>' + label + '</span><button class="btn sm' + (on ? " gold" : "") + '" type="button" ' + attr + ' aria-pressed="' + on + '">' + (on ? "✓ On" : "Off") + "</button></div>"; }
  function restHTML() {
    var p = ST.profile, h = "";
    h += '<div class="card"><h2>⚙️ Settings</h2><div class="dRow"><span>🔠 Text size</span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-fs="-1" aria-label="Smaller text">A−</button><button class="btn sm" type="button" data-fs="0" aria-label="Default text size">A</button><button class="btn sm" type="button" data-fs="1" aria-label="Larger text">A+</button></span></div>' +
      toggle("data-lb", !!LV.lbOptIn(), "🏆 Show me on the leaderboard") + toggle("data-notify", !!ST.futureNotify, "🔔 Tell me about new features") + "</div>";
    h += '<div class="card" id="pfsKnovo"><h2>✦ Knovo</h2>' + (p && EV.voice ? "<div>" + EV.voice.settingsHTML() + "</div>" : "") +
      '<div class="pfsBtns"><a class="btn teal" href="#knovo">Open Knovo</a><button class="btn" type="button" data-lesson="">✨ Start a Live Lesson</button><button class="btn ghost" type="button" data-plans>See Knovo plans</button></div></div>';
    h += '<div class="card"><h2>Account</h2><div class="pfsBtns">' +
      (p && (LV.user() || {}).role === "teacher" && !LV.isEducator() ? '<a class="btn" href="#educator">🎓 Educator verification</a>' : "") +
      (p && LV.isEducator() ? '<a class="btn" href="#educator">🎓 Verified Educator area</a>' : "") +
      (p && (LV.partnerSubjects().length || LV.isOwner()) ? '<a class="btn" href="#partner">🤝 Partner area</a>' : "") +
      '<a class="btn" href="https://www.instagram.com/eduverse.27" target="_blank" rel="noopener">📸 Instagram · @eduverse.27</a>' +
      (p ? '<button class="btn" type="button" data-pf="out">🚪 Log out</button>' : "") + "</div></div>";
    return h;
  }
  function paint(el) {
    var root = el.querySelector(".pfs"); if (!root) return;
    var old = root.querySelector("#pfsNameInp"), typed = old && !S.ask && ST.profile && old.value !== old.defaultValue ? old.value : null;   /* half-typed: keep it */
    var y = window.scrollY, f = document.activeElement, key = f && root.contains(f) ? (f.id ? "#" + f.id : f.getAttribute("data-pf") === "pic" ? '[data-pf="pic"][data-id="' + f.getAttribute("data-id") + '"]' : "") : "";
    root.querySelector("#pfsBody").innerHTML = youHTML() + restHTML();
    var inp = root.querySelector("#pfsNameInp"); if (inp && typed !== null && !inp.disabled) inp.value = typed;
    var host = root.querySelector("#pfsFrames"); if (host && window.EVFrames) window.EVFrames.picker(host);
    if (window.EVFrames) window.EVFrames.paint();
    if (key) { var n = root.querySelector(key); if (n && !n.disabled) n.focus({ preventScroll: true }); }
    window.scrollTo(0, y);
  }
  function here() { return EV.route && EV.route.name === "profile"; }
  function again() { if (here()) paint(document.getElementById("main") || document.body); }
  function say(text, bad) { S.note = text || ""; S.bad = !!bad; }
  function missing(e) { return e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || ""); }
  function call(name, body, done) {
    if (S.busy) return;
    S.busy = true;
    LV.rpc(name, body).then(function (r) { S.busy = false; S.me = window.EVFrames ? window.EVFrames.setMe(r) : r; S.state = ""; done(r); again(); },
      function (e) { S.busy = false; if (missing(e)) { S.state = "setup"; say(""); } else say(e.message || "Something went wrong. Please try again.", true); again(); });
  }
  function load() {
    if (signedIn() && EV.myId) EV.myId().then(function (v) { S.id = v; again(); });
    if (!signedIn() || !window.EVFrames) return;
    window.EVFrames.me(true).then(function (r) { S.me = r; S.state = ""; again(); }, function (e) { if (missing(e)) { S.state = "setup"; again(); } });
  }
  function click(e) {
    var b = e.target.closest("button"); if (!b) return;
    var a = b.getAttribute("data-pf");
    if (a === "pic") { var id = b.getAttribute("data-id"); say("Saving…"); call("eduverse_picture_set", { p_pic: id }, function () { say(id ? "Picture saved." : "Picture removed."); }); return; }
    if (a === "keep") { S.ask = ""; say(""); again(); return; }
    if (a === "copyid") {
      var done = function () { EV.toast("ID copied."); }, no = function () { EV.toast("Your ID is " + S.id); };
      try { navigator.clipboard.writeText(S.id).then(done, no); } catch (x) { no(); }
      return;
    }
    if (a === "out") { EV.signOut(); return; }
    if (b.hasAttribute("data-fs")) { EV.fontStep(+b.getAttribute("data-fs")); return; }
    if (b.hasAttribute("data-notify")) { EV.toggleNotify(); again(); return; }
    if (b.hasAttribute("data-lb")) { var on = !LV.lbOptIn(); LV.setLbOptIn(on); again(); EV.toast(on ? "You now appear on the XP leaderboard" : "You are hidden from the XP leaderboard. Your XP still counts for you."); return; }
    if (b.hasAttribute("data-voice") && EV.voice) { EV.voice.toggle(b.getAttribute("data-voice")); again(); return; }
    if (b.hasAttribute("data-voicetest") && EV.voice) EV.voice.test();
  }
  function submit(e) {
    var form = e.target.closest("[data-pfname]"); if (!form) return;
    e.preventDefault();
    var v = form.querySelector("input").value.replace(/\s+/g, " ").trim();
    if (v === ST.profile.name) { S.ask = ""; say("That is already your name."); again(); return; }
    if (v.length < 2) { say("A name has 2 to 30 characters.", true); again(); return; }
    if (S.ask !== v) { S.ask = v; say(""); again(); return; }           /* a second press, because it locks for 7 days */
    say("Saving…"); call("eduverse_name_set", { p_name: v }, function () { S.ask = ""; say("Name saved."); });
  }
  function view(el) {
    css(); say(""); S.ask = ""; S.busy = false; S.id = "";
    el.innerHTML = '<div class="in page pfs"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · your account</span><h1>Profile and settings</h1></div><div id="pfsBody"></div></div>';
    var root = el.firstChild;
    root.addEventListener("click", click); root.addEventListener("submit", submit);
    root.addEventListener("change", function (e) { var v = e.target.closest("[data-voicepick]"); if (v && EV.voice) EV.voice.setVoice(v.value); });
    paint(el); load();
  }

  var parse0 = EV.parse;
  EV.parse = function () { if ((location.hash || "").slice(1) === "profile") return { name: "profile" }; return parse0.apply(this, arguments); };
  V.profile = view;
  if (EV.backnav) {
    EV.backnav.parent("profile", function () { return { to: "#dashboard", label: "Dashboard" }; });
    EV.backnav.title("profile", function () { return "Profile and settings"; });
  }
  EV.settings = { open: function () { if (here()) window.scrollTo(0, 0); else EV.go("profile"); }, repaint: again };
})();
