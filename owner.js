/* EduVerse · owner.js: the owner's command area (#owner): bosses, gifts, streaks and the panel's settings. It opens
   as a small floating panel on any page (button bottom-left) and as a full page.
   It shows NO personal details and no lists of people: students, teachers, purchases, bans and the team live in the
   private owner site only. The only account detail here is an email the owner types to send a gift or a streak.
   An optional PIN locks both on this device. The PIN only keeps out someone using the owner's signed-in device; the
   server checks are the real lock. PIN and the link to the private owner site are kept on the device only.
   Who sees it: only the one account whose email matches OWNER below (stored as a SHA-256 fingerprint, not as the
   address). Seeing the page gives no power by itself. Every action is a server function that checks the account
   again, and the older owner functions also ask for the owner password (or authenticator code), typed here and sent
   straight to the server, never saved. All server text is escaped before it is shown.
   Uses EV.boss.test / EV.boss.finisher (boss.js) and EVLive (live.js). */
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
    ".ownB h3{margin:0;font-size:1.05rem;overflow-wrap:anywhere}.ownB .row{gap:8px;flex-wrap:wrap}.ownB .btn,.ownTabs .btn{min-height:40px}.ownMsg{min-height:1.5em;margin:8px 0}" +
    ".ownTabs{display:flex;gap:8px;flex-wrap:wrap}.ownForm{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin:0 0 14px;padding:14px;border:1px solid var(--rim);border-radius:14px}" +
    ".ownF{display:grid;gap:4px;font-size:.84rem;color:var(--dim);flex:1 1 200px}.ownF input,.ownF select{min-height:44px;width:100%;box-sizing:border-box;padding:8px 12px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck);color:var(--ivory);font:500 16px var(--body)}" +
    ".ownForm .btn,.ownAsk .btn{min-height:44px}.ownChk{display:flex;gap:8px;align-items:center;min-height:44px;font-size:.88rem}" +
    ".ownAsk{display:grid;gap:8px;padding:10px;border:1px solid var(--goldline);border-radius:12px}.ownAsk p{margin:0}" +
    "#ownFab{position:fixed;left:calc(16px + env(safe-area-inset-left,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:69;display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 16px 6px 8px;border-radius:999px;border:1px solid var(--goldline);background:var(--deck);color:var(--ivory);font:700 .86rem var(--body);cursor:pointer;box-shadow:0 18px 40px -12px #000}" +
    "#ownFab[hidden]{display:none}#ownFab span{width:34px;height:34px;border-radius:50%;background:var(--gold);display:grid;place-items:center;font-size:17px}" +
    "#ownPanel{display:none;position:fixed;left:calc(16px + env(safe-area-inset-left,0px));bottom:calc(80px + env(safe-area-inset-bottom,0px));z-index:9000;width:min(420px,calc(100vw - 32px));max-height:min(640px,calc(100vh - 110px));flex-direction:column;border:1px solid var(--goldline);border-radius:18px;background:var(--void);box-shadow:0 40px 90px -20px #000;overflow:hidden}" +
    "#ownPanel.on{display:flex}#ownPanel header{display:flex;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--rim2);background:var(--deck)}#ownPanel header>b{flex:1}#ownPanel header .btn{min-height:40px;padding:0 12px;font-size:.8rem}" +
    "#ownPanelBody{overflow:auto;padding:12px;overscroll-behavior:contain}#ownPanelBody .ownTabs{margin-bottom:6px}#ownPanelBody .ownTabs .btn{padding:0 12px;font-size:.8rem}" +
    "body.bsOpen #ownFab,body.bsOpen #ownPanel,body.inMock #ownFab,body.inMock #ownPanel{display:none}" +
    "@media(max-width:820px){#ownFab{bottom:calc(84px + env(safe-area-inset-bottom,0px));padding:6px 8px}#ownFab b{display:none}#ownPanel{left:8px;width:calc(100vw - 16px);bottom:calc(144px + env(safe-area-inset-bottom,0px));max-height:calc(100vh - 160px)}}";
  document.head.appendChild(css);

  /* the way in: a button above the Monthly boss page, for the owner only */
  var bar = document.createElement("div"); bar.id = "ownBar"; bar.hidden = true;
  bar.innerHTML = '<a class="btn gold sm" href="#owner">\uD83D\uDEE0 Command area (only you)</a>';
  var view = document.getElementById("view"); if (view && view.parentNode) view.parentNode.insertBefore(bar, view);
  function paintBar() { check().then(function (ok) { bar.hidden = !(ok && EV.route && EV.route.name === "boss"); }); }
  var render0 = EV.render;
  EV.render = function () { var out = render0.apply(this, arguments); bar.hidden = true; paintBar(); paintFab(); return out; };

  var now = "", msg = "", busy = false, ask = "", root = null, seq = 0;
  var TABS = [["bosses", "Bosses"], ["gifts", "Gifts"], ["streaks", "Streaks"], ["chat", "Chat reports"], ["settings", "Settings"]];
  var S = { tab: "bosses", lock: "", confirm: null };

  var SPEC = null;
  /* the argument names the server really uses, when it lets us read its list of functions */
  function spec() {
    if (!SPEC) SPEC = LV.getSession().then(function (se) {
      if (!se) return null;
      return fetch(LV.SUPA_URL + "/rest/v1/", { headers: { apikey: LV.SUPA_KEY, Authorization: "Bearer " + se.access_token, Accept: "application/openapi+json" } }).then(function (r) { return r.ok ? r.json() : null; });
    }).catch(function () { return null; });
    return SPEC;
  }
  /* want: [[value, pattern of the real name, name to use when the list cannot be read], ...] */
  function named(fn, want) {
    return spec().then(function (j) {
      var keys = [];
      try { var ps = j.paths["/rpc/" + fn].post.parameters; ps.forEach(function (p) { if (p.schema && p.schema.properties) keys = Object.keys(p.schema.properties); }); } catch (e) { keys = []; }
      var out = {};
      want.forEach(function (w) { var k = keys.filter(function (x) { return w[1].test(x) && !(x in out); })[0] || w[2]; out[k] = w[0]; });
      return rpc(fn, out);
    });
  }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      if (e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "")) {
        var x = new Error(name === "eduverse_console_set_boss" ? "This needs the owner SQL first: paste owner-console.sql into Supabase." : "The server has no action called " + name + " with these details."); x.setup = true; throw x;
      }
      throw e;
    });
  }
  function why(e) { return e && e.setup && !/needs the owner SQL|no action called/.test(e.message || "") ? "The server does not have this action yet." : (e && e.message) || "That did not work. Please try again."; }

  function notFound(el) { el.innerHTML = '<div class="in page"><div class="empty" style="margin-top:30px"><b>Page not found</b><span>This page does not exist.</span><a class="btn gold sm" href="#home">Back to home</a></div></div>'; }
  function inPanel() { return !!panelBody && root === panelBody; }
  function live() { return !!root && root.isConnected && (inPanel() ? panel.classList.contains("on") : !!EV.route && EV.route.name === "owner"); }
  function btn(what, label, cls, extra) { return '<button type="button" class="btn sm ' + (cls || "") + '" data-own="' + what + '"' + (extra || "") + ">" + label + "</button>"; }

  /* ---- the PIN (this device only) ---- */
  var PINKEY = "ev_own_pin", SITEKEY = "ev_own_oldsite", UNLOCK_MS = 5 * 60000, unlockedUntil = 0;
  function pinData() { try { return JSON.parse(localStorage.getItem(PINKEY) || "null"); } catch (e) { return null; } }
  function pinSet() { var d = pinData(); return !!(d && d.hash); }
  function pinOK() { return !pinSet() || Date.now() < unlockedUntil; }
  function touch() { if (pinSet() && Date.now() < unlockedUntil) unlockedUntil = Date.now() + UNLOCK_MS; }
  function sha(t) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }); }
  function setPin(pin) {
    var salt = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return x.toString(16); }).join("");
    return sha(salt + pin).then(function (h) { localStorage.setItem(PINKEY, JSON.stringify({ salt: salt, hash: h, tries: 0, until: 0 })); unlockedUntil = Date.now() + UNLOCK_MS; });
  }
  function tryPin(pin) {
    var d = pinData(); if (!d) return Promise.resolve(true);
    var wait = Math.ceil((Number(d.until || 0) - Date.now()) / 1000);
    if (wait > 0) return Promise.reject(new Error("Too many tries. Wait " + wait + " seconds."));
    return sha(d.salt + pin).then(function (h) {
      if (h === d.hash) { d.tries = 0; d.until = 0; localStorage.setItem(PINKEY, JSON.stringify(d)); unlockedUntil = Date.now() + UNLOCK_MS; return true; }
      d.tries = Number(d.tries || 0) + 1; if (d.tries >= 5) d.until = Date.now() + Math.min(3600, 60 * Math.pow(2, d.tries - 5)) * 1000;
      localStorage.setItem(PINKEY, JSON.stringify(d)); return false;
    });
  }
  function pinHTML() {
    return '<form class="ownForm" data-form="pin">' + field("ownPin", "Enter your PIN", 'type="password" inputmode="numeric" autocomplete="off" maxlength="8" required') + '<button class="btn gold" type="submit">Unlock</button></form>' +
      '<p class="ownMsg small" id="ownMsg" role="status" aria-live="polite">' + esc(msg) + "</p>" + btn("forgot", "Forgot the PIN? Sign out and remove it", "ghost");
  }
  function oldSite() { var u = localStorage.getItem(SITEKEY) || ""; return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; }
  function settingsHTML() {
    var has = pinSet(), site = oldSite();
    return '<form class="ownForm" data-form="setpin">' + field("ownNew", has ? "New PIN (4 to 8 numbers)" : "Choose a PIN (4 to 8 numbers)", 'type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4,8}" maxlength="8" required') +
      field("ownNew2", "Type it again", 'type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4,8}" maxlength="8" required') + '<button class="btn gold" type="submit">' + (has ? "Change PIN" : "Set PIN") + "</button>" + (has ? btn("nopin", "Remove PIN", "ghost") : "") + "</form>" + formAsk() +
      '<p class="small muted">The PIN is asked for on this device after 5 minutes without use. Set it on each phone or computer you use.</p>' +
      '<form class="ownForm" data-form="site">' + field("ownSite", "Link to your old owner site", 'type="url" autocomplete="off" placeholder="https://\u2026" value="' + esc(site) + '"') + '<button class="btn" type="submit">Save link</button>' +
      (site ? '<a class="btn gold" href="' + esc(site) + '" target="_blank" rel="noopener noreferrer">Open old site</a>' : "") + "</form>" +
      '<p class="small muted">The link is kept on this device only. It is never published with the website.</p>';
  }

  function field(id, label, extra) { return '<label class="ownF" for="' + id + '">' + label + '<input id="' + id + '" ' + (extra || "") + "></label>"; }
  function formAsk() { return S.confirm ? '<div class="ownAsk"><p class="small">' + esc(S.confirm.text) + '</p><div class="row">' + btn("yes", "Yes, do it", "gold") + btn("no", "No", "ghost") + "</div></div>" : ""; }

  /* ---- one body for each tab ---- */
  function bossCard(key, i) {
    var b = EV.boss.info(key), cur = key === now;
    return '<section class="ownB' + (cur ? " now" : "") + '" aria-label="' + esc(b.name) + '"><span class="small muted">' + MONTHS[i] + (cur ? ' \u00b7 <b style="color:var(--gold)">on the site now</b>' : "") + "</span><h3>" + esc(b.name) + "</h3>" +
      '<div class="row">' + btn("fight", "\u2694\uFE0F Test fight", "gold", ' data-k="' + key + '"') + btn("last", "Nearly beaten", "", ' data-k="' + key + '"') + btn("fin", "Finisher", "", ' data-k="' + key + '"') + "</div>" +
      (cur ? "" : '<div class="row">' + (ask === key
        ? '<span class="small">Every student will see this boss this month.</span>' + btn("set", "Yes, change it", "gold", ' data-k="' + key + '"') + btn("no", "No", "ghost")
        : btn("ask", "Make it this month\u2019s boss", "ghost", ' data-k="' + key + '"')) + "</div>") + "</section>";
  }
  function lockHTML() {
    var k = S.lock;
    if (k === "checking") return '<p class="muted" role="status">Checking with the server\u2026</p>';
    if (k === "locked") return '<form class="ownForm" data-form="unlock">' + field("ownPw", "Owner password", 'type="password" autocomplete="off" required') + '<button class="btn gold" type="submit">Open</button></form><p class="small muted">The same extra password as your old owner area. It is sent to your server and not saved.</p>';
    if (k === "unset") return '<form class="ownForm" data-form="create">' + field("ownPw", "Make an owner password (12 letters or more)", 'type="password" autocomplete="new-password" minlength="12" required') + '<button class="btn gold" type="submit">Save it</button></form>';
    if (k === "code") return '<form class="ownForm" data-form="code">' + field("ownCode", "6-digit code from your authenticator app", 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required') + '<button class="btn gold" type="submit">Open</button></form>';
    if (k === "wait") return '<p class="muted">The owner has not set the owner password yet.</p>';
    if (k === "setup") return '<p class="muted">Your database does not have the owner tools installed, so this part cannot be used from here.</p>';
    return "";
  }
  /* every gift box takes the student's email or their EduVerse ID */
  var WHO = "Email or EduVerse ID", WHOA = 'type="text" required autocomplete="off" autocapitalize="off" spellcheck="false"';
  var ID_RE = /^[A-HJ-NP-Z2-9]{8}$/i;
  function giftNote(mail, title) { return function (r) { rpc("eduverse_gift_note", { p_email: mail, p_title: title }).catch(function () { }); return r; }; }
  /* give a paid frame after someone has paid for it, or take one away */
  function frameForm() {
    var F = window.EVFrames; if (!F) return "";
    var year = Math.max(new Date().getUTCFullYear(), 2027);
    var ids = F.ids().concat(["gold-" + year, "silver-" + year, "bronze-" + year]);
    return '<form class="ownForm" data-form="frame">' + field("ownMail2", WHO, WHOA) +
      '<label class="ownF" for="ownFrame">Profile frame<select id="ownFrame">' + ids.map(function (i) { return '<option value="' + i + '">' + F.info(i).name + "</option>"; }).join("") + "</select></label>" +
      '<label class="ownF" for="ownFrameDo">Do<select id="ownFrameDo"><option value="give">Give it</option><option value="take">Take it away</option></select></label><button class="btn gold" type="submit">Frame</button></form>';
  }
  function body() {
    if (S.tab === "bosses") return '<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><button type="button" class="btn gold" data-own="refill">\u2694\uFE0F Give me new attacks</button><span class="small muted">Fills your own attacks for today again. Real attacks still count their damage.</span></div>' +
      '<p class="small muted">Test fights record nothing and use none of your daily attacks. \u201cNearly beaten\u201d starts the boss with a tenth of its health, so one or two right answers show how it falls.</p><div class="ownGrid">' + EV.boss.KEYS.map(bossCard).join("") + "</div>";
    if (S.tab === "settings") return settingsHTML();
    if (S.tab === "chat") return chatHTML();
    if (S.lock !== "open") return lockHTML();
    if (S.tab === "gifts") return '<form class="ownForm" data-form="gift">' + field("ownMail", WHO, WHOA) +
        '<label class="ownF" for="ownPlan">Give<select id="ownPlan"><option value="monthly">Monthly plan</option><option value="season">Exam Season Pass</option><option value="annual">Annual plan</option><option value="pro">Pro (papers)</option><option value="topup">300 top-up credits</option></select></label>' +
        field("ownDays", "Days (0 = usual length)", 'type="number" min="0" max="3650" value="0"') + '<button class="btn gold" type="submit">Give it</button></form>' + frameForm() + formAsk() +
        '<p class="small muted">To see who has what, or to take it away, use your private site.</p>';
    return '<form class="ownForm" data-form="streak">' + field("ownMail", WHO, WHOA) + field("ownDays", "Streak days", 'type="number" min="1" max="100000" value="7"') + '<button class="btn gold" type="submit">Give this streak</button></form>' +
        '<form class="ownForm" data-form="unstreak">' + field("ownMail2", WHO, WHOA) + '<label class="ownChk"><input type="checkbox" id="ownBest"> Also reset their best streak</label><button class="btn" type="submit">Remove streak</button></form>' + formAsk() +
        '<p class="small muted">The student\u2019s streak changes the next time they open the site.</p>';
  }
  function paint() {
    if (!live()) return;
    var a = document.activeElement, id = a && root.contains(a) ? a.id : "", at = id && a.selectionStart != null ? a.selectionStart : null;
    var keep = {}; [].forEach.call(root.querySelectorAll("input[id],select[id]"), function (n) { if (n.type !== "password" && n.id !== "ownCode") keep[n.id] = n.type === "checkbox" ? n.checked : n.value; });
    var head = inPanel() ? "" : '<div class="pageHead"><span class="eyebrow"><b>Only you</b> \u00b7 Command area</span><h1>' + esc(TABS.filter(function (t) { return t[0] === S.tab; })[0][1]) + "</h1></div>";
    var wrap = inPanel() ? '<div class="ownIn">' : '<div class="in page">';
    if (!pinOK()) { root.innerHTML = wrap + head + pinHTML() + "</div>"; var pn = root.querySelector("#ownPin"); if (pn) try { pn.focus({ preventScroll: true }); } catch (e) { } return; }
    root.innerHTML = wrap + head +
      '<div class="ownTabs" role="group" aria-label="Command area">' + TABS.map(function (t) { return '<button type="button" class="btn sm' + (t[0] === S.tab ? " gold" : " ghost") + '" aria-pressed="' + (t[0] === S.tab) + '" data-own="tab" data-k="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<p class="ownMsg small" id="ownMsg" role="status" aria-live="polite">' + esc(msg) + "</p>" + body() + "</div>";
    Object.keys(keep).forEach(function (k) { var n = root.querySelector("#" + k); if (!n) return; if (n.type === "checkbox") n.checked = keep[k]; else n.value = keep[k]; });
    if (id) { var f = root.querySelector("#" + id); if (f) { try { f.focus({ preventScroll: true }); if (at != null && f.setSelectionRange) f.setSelectionRange(at, at); } catch (e) { } } }
  }

  /* ---- opening a tab: gifts and streaks first pass the server's owner password ---- */
  function gate() {
    var q = ++seq; S.lock = "checking"; paint();
    if (!pinOK()) return;
    LV.entryState().then(function (st) { if (q !== seq) return; S.lock = st; paint(); }, function (e) { if (q !== seq) return; S.lock = ""; msg = why(e); paint(); });
  }
  function openTab(k) {
    S.tab = k; S.confirm = null; ask = ""; msg = ""; seq++;
    if (k === "chat") { S.chat = null; paint(); if (pinOK()) chatLoad(); return; }
    if (!pinOK() || k === "bosses" || k === "settings") return paint();
    gate();
  }

  /* ---- squad chat: what students reported (squad-chat.sql) ---- */
  function chatLoad() {
    var q = ++seq;
    rpc("eduverse_console_chat_reports", {}).then(function (r) { if (q !== seq || S.tab !== "chat") return; S.chat = r || { reports: [], blocked: [] }; paint(); },
      function (e) { if (q !== seq || S.tab !== "chat") return; S.chat = { reports: [], blocked: [] }; msg = e && e.setup ? "Paste squad-chat.sql into Supabase first, then open this tab again." : why(e); paint(); });
  }
  function chatHTML() {
    var c = S.chat; if (!c) return '<p class="muted">Loading\u2026</p>';
    var list = (c.reports || []).map(function (m) {
      var id = Number(m.id);
      return '<div class="card stack" style="gap:8px"><div class="small muted"><b style="color:var(--ivory)">' + esc(m.name) + "</b> in " + esc(m.squad) + " \u00b7 " + esc(new Date(m.at).toLocaleString()) + " \u00b7 " + Number(m.count) + (Number(m.count) === 1 ? " report" : " reports") + (m.hidden ? " \u00b7 hidden" : "") + "</div>" +
        '<p style="margin:0;overflow-wrap:anywhere">' + esc(m.text) + '</p><div class="row" style="gap:8px;flex-wrap:wrap">' + btn("chat", "Remove message", "", ' data-k="remove" data-id="' + id + '"') + btn("chat", "Remove and block this student", "", ' data-k="block" data-id="' + id + '"') + btn("chat", "It is fine, keep it", "ghost", ' data-k="keep" data-id="' + id + '"') + "</div></div>";
    }).join("");
    var blocked = (c.blocked || []).map(function (b) { return '<div class="row" style="gap:10px;align-items:center;justify-content:space-between"><span>' + esc(b.name) + ' <span class="small muted">blocked ' + esc(new Date(b.at).toLocaleDateString()) + "</span></span>" + btn("chat", "Unblock", "ghost", ' data-k="unblock" data-id="' + Number(b.id) + '"') + "</div>"; }).join("");
    return '<div class="stack" style="gap:12px">' + formAsk() + (list || '<p class="muted">No reports to look at.</p>') + (blocked ? "<h3>Blocked from chat</h3>" + blocked : "") + "</div>";
  }

  /* ---- doing something ---- */
  function run(promise, done) {
    if (busy) return; busy = true; msg = "Working\u2026"; S.confirm = null; paint();
    promise().then(function (r) {
      busy = false;
      msg = r === false ? "The server said no. Check the details and try again." : done;
      paint();
    }, function (e) { busy = false; msg = why(e); if (/password|code|locked|not allowed|denied/i.test(e.message || "")) { var m = msg; openTab(S.tab); msg = m; } paint(); });
  }
  function confirm(text, go) { S.confirm = { text: text, go: go }; msg = ""; paint(); var y = root.querySelector('[data-own="yes"]'); if (y) y.focus(); }

  /* the authenticator step, with Supabase's own two-step sign-in calls */
  function authCall(path, body) {
    return LV.getSession().then(function (se) {
      return fetch(LV.SUPA_URL + "/auth/v1/" + path, { method: body ? "POST" : "GET", headers: { apikey: LV.SUPA_KEY, Authorization: "Bearer " + se.access_token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.msg || d.error_description || d.message || "That code was not accepted."); return d; }); });
    });
  }
  function codeStep(code) {
    return authCall("user").then(function (u) {
      var f = (u.factors || []).filter(function (x) { return x.status === "verified" && x.factor_type === "totp"; })[0];
      if (!f) throw new Error("This account has no authenticator. Use your old owner area once, or ask for help.");
      return authCall("factors/" + encodeURIComponent(f.id) + "/challenge", {}).then(function (c) { return authCall("factors/" + encodeURIComponent(f.id) + "/verify", { challenge_id: c.id, code: code }); });
    }).then(function (d) { LV.useSession(d); SPEC = null; });
  }

  function submit(kind) {
    function v(id) { var n = root.querySelector("#" + id); return n ? String(n.value || "").trim() : ""; }
    if (kind === "pin") {
      if (busy) return; busy = true;
      return tryPin(v("ownPin")).then(function (ok) { busy = false; if (ok) { msg = ""; openTab(S.tab); } else { msg = "That PIN is not right."; paint(); } }, function (e) { busy = false; msg = e.message; paint(); });
    }
    if (!pinOK()) return paint();
    touch();
    if (kind === "setpin") {
      var a = v("ownNew"); if (!/^[0-9]{4,8}$/.test(a)) { msg = "Use 4 to 8 numbers."; return paint(); }
      if (a !== v("ownNew2")) { msg = "The two PINs are not the same."; return paint(); }
      return setPin(a).then(function () { msg = "Your PIN is set on this device."; root.querySelectorAll("#ownNew,#ownNew2").forEach(function (n) { n.value = ""; }); paint(); });
    }
    if (kind === "site") {
      var u = v("ownSite");
      if (u && !/^https:\/\/[^\s"'<>]+$/i.test(u)) { msg = "The link must start with https://"; return paint(); }
      if (u) localStorage.setItem(SITEKEY, u); else localStorage.removeItem(SITEKEY);
      msg = u ? "Link saved on this device." : "Link removed."; return paint();
    }
    if (kind === "unlock" || kind === "create" || kind === "code") {
      var pw = kind === "code" ? v("ownCode") : (root.querySelector("#ownPw") || {}).value || "";
      if (!pw || busy) return; busy = true; msg = "Checking\u2026"; paint();
      var p = kind === "unlock" ? LV.entryUnlock(pw).then(function (ok) { if (!ok) throw new Error("That password is not right."); }) : kind === "create" ? LV.entrySet(pw) : codeStep(pw);
      p.then(function () { busy = false; msg = ""; gate(); }, function (e) { busy = false; msg = why(e); paint(); });
      return;
    }
    var typed = v(kind === "unstreak" || kind === "frame" ? "ownMail2" : "ownMail"); if (!typed) return;
    if (ID_RE.test(typed)) {       /* an ID: find the student first, so their name is read back before anything is given */
      if (busy) return; busy = true; msg = "Looking up that ID\u2026"; paint();
      return rpc("eduverse_id_lookup", { p_id: typed }).then(function (st) { busy = false; msg = ""; act(kind, v, st.email, st.name + " (ID " + st.id + ")"); },
        function (e) { busy = false; msg = e && e.setup ? "IDs switch on after gifts-and-friends.sql is run in Supabase." : why(e); paint(); });
    }
    if (typed.indexOf("@") < 0) { msg = "Type an email, or an 8-character EduVerse ID."; return paint(); }
    act(kind, v, typed, typed);
  }
  function act(kind, v, mail, shown) {
    if (kind === "frame") {
      var fr = v("ownFrame"), give = v("ownFrameDo") === "give", name = window.EVFrames.info(fr).name;
      return confirm((give ? "Give the " + name + " frame to " : "Take the " + name + " frame from ") + shown + "?", function () { run(function () { var p = rpc("eduverse_console_frame", { p_email: mail, p_frame: fr, p_give: give }); return give ? p.then(giftNote(mail, "the " + name + " frame")) : p; }, give ? "Done. " + shown + " has the frame." : "Done. The frame is removed."); });
    }
    if (kind === "gift") {
      var plan = v("ownPlan"), days = Math.max(0, parseInt(v("ownDays"), 10) || 0), what = root.querySelector("#ownPlan").selectedOptions[0].textContent;
      return confirm("Give " + what + " to " + shown + "?", function () { run(function () { return (plan === "topup" ? LV.adminGiftTopup(mail) : plan === "pro" ? LV.adminGiftPro(mail, days) : LV.adminGiftPlan(mail, plan, days)).then(giftNote(mail, { monthly: "Knovo Plus Monthly", season: "the Exam Season Pass", annual: "Knovo Plus Annual", pro: "EduVerse Pro", topup: "300 Knovo credits" }[plan])); }, "Done. " + shown + " has " + what + "."); });
    }
    if (kind === "streak") {
      var n = Math.min(100000, Math.max(1, parseInt(v("ownDays"), 10) || 1));
      return confirm("Give " + shown + " a streak of " + n + " days?", function () { run(function () { return named("eduverse_owner_set_streak", [[mail, /mail/, "p_email"], [n, /day|streak|n$/, "p_days"]]); }, "Done. The streak is set."); });
    }
    if (kind === "unstreak") {
      var best = !!(root.querySelector("#ownBest") || {}).checked;
      return confirm("Remove the streak of " + shown + (best ? ", and their best streak?" : "?"), function () { run(function () { return named("eduverse_owner_reset_streak", [[mail, /mail/, "p_email"], [best, /best/, "p_best"]]); }, "Done. The streak is removed."); });
    }
  }

  function click(e) {
    var t = e.target.closest("[data-own]"); if (!t || !EV.isConsoleOwner() || !live()) return;
    var k = t.getAttribute("data-k"), what = t.getAttribute("data-own");
    if (what === "forgot") { localStorage.removeItem(PINKEY); closePanel(); EV.signOut(); EV.go("signin"); return; }
    if (!pinOK()) return paint();
    touch();
    if (what === "tab") return openTab(k);
    if (what === "chat") {
      var go = function () { run(function () { return rpc("eduverse_console_chat_act", { p_id: Number(t.getAttribute("data-id")), p_action: k }).then(chatLoad); }, "Done."); };
      if (k === "block") return confirm("Remove the message and stop this student from writing in any chat (squad or friends)?", go);
      return go();
    }
    if (what === "nopin") return confirm("Remove the PIN from this device?", function () { localStorage.removeItem(PINKEY); msg = "The PIN is removed."; paint(); });
    if (what === "fight" || what === "last" || what === "fin") { closePanel(); return what === "fin" ? EV.boss.finisher(k) : EV.boss.test(k, what === "last" ? 0.1 : 1); }
    if (what === "ask") { ask = k; msg = ""; paint(); var y = root.querySelector('[data-own="set"]'); if (y) y.focus(); return; }
    if (what === "no") { ask = ""; S.confirm = null; return paint(); }
    if (what === "set") return run(function () { return rpc("eduverse_console_set_boss", { p_key: k }).then(function () { now = k; ask = ""; if (EV.boss.refresh) EV.boss.refresh(true); }); }, "Done. " + EV.boss.info(k).name + " is now this month\u2019s boss for everyone. Health and damage are unchanged.");
    if (what === "refill") return run(function () { return rpc("eduverse_console_new_attacks", {}).then(function () { if (EV.boss.refresh) EV.boss.refresh(true); }); }, "Done. You have all of today\u2019s attacks again.");
    if (what === "yes" && S.confirm) return S.confirm.go();
  }

  EV.views.owner = function (el) {
    el.innerHTML = '<div class="in page"><p class="muted" role="status">Loading\u2026</p></div>';
    root = el;
    check().then(function (ok) {
      if (!EV.route || EV.route.name !== "owner") return;
      if (!ok || !EV.boss) return notFound(el);
      openTab(S.tab);
      rpc("eduverse_boss_state").then(function (s) { if (s && s.boss) { now = s.boss.key; if (S.tab === "bosses") paint(); } }, function () { });
    });
    wire(el);
  };
  function wire(el) {
    if (el.getAttribute("data-own-on")) return;
    el.setAttribute("data-own-on", "1");
    el.addEventListener("click", click);
    el.addEventListener("submit", function (e) { var f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); if (EV.isConsoleOwner() && live()) submit(f.getAttribute("data-form")); });
  }

  /* ---- the floating button and panel, like the calculator's ---- */
  var fab = null, panel = null, panelBody = null;
  function buildPanel() {
    if (fab) return;
    fab = document.createElement("button"); fab.type = "button"; fab.id = "ownFab"; fab.hidden = true; fab.setAttribute("aria-label", "Owner panel"); fab.setAttribute("aria-expanded", "false");
    fab.innerHTML = '<span aria-hidden="true">\uD83D\uDEE0</span><b>Owner</b>';
    panel = document.createElement("section"); panel.id = "ownPanel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Owner panel"); panel.tabIndex = -1;
    panel.innerHTML = '<header><b>Owner panel</b><button type="button" class="btn sm" data-panel="full">\u2922 Full screen</button><button type="button" class="btn sm ghost" data-panel="lock">\uD83D\uDD12 Lock</button><button type="button" class="btn sm ghost" data-panel="close" aria-label="Close the owner panel">\u2715</button></header><div id="ownPanelBody"></div>';
    document.body.appendChild(fab); document.body.appendChild(panel); panelBody = panel.querySelector("#ownPanelBody"); wire(panelBody);
    fab.addEventListener("click", function () { if (panel.classList.contains("on")) closePanel(true); else openPanel(); });
    panel.querySelector("header").addEventListener("click", function (e) {
      var t = e.target.closest("[data-panel]"); if (!t) return;
      var what = t.getAttribute("data-panel");
      if (what === "close") return closePanel(true);
      if (what === "lock") { if (!pinSet()) { openTab("settings"); msg = "Set a PIN first."; return paint(); } unlockedUntil = 0; return closePanel(true); }
      closePanel(); if (EV.route && EV.route.name === "owner") return; EV.go("owner");
    });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePanel(true); } });
  }
  function openPanel() {
    if (!EV.isConsoleOwner()) return;
    root = panelBody; panel.classList.add("on"); fab.setAttribute("aria-expanded", "true");
    openTab(S.tab);
    if (pinOK()) try { panel.focus({ preventScroll: true }); } catch (e) { }
    rpc("eduverse_boss_state").then(function (s) { if (s && s.boss) { now = s.boss.key; if (inPanel() && live() && S.tab === "bosses") paint(); } }, function () { });
  }
  function closePanel(focusBack) {
    if (!panel || !panel.classList.contains("on")) return;
    panel.classList.remove("on"); fab.setAttribute("aria-expanded", "false"); panelBody.innerHTML = ""; S.confirm = null; ask = ""; seq++; if (root === panelBody) root = null;
    if (focusBack && !fab.hidden) fab.focus();
  }
  function paintFab() {
    check().then(function (ok) {
      if (ok) buildPanel();
      if (!fab) return;
      var page = EV.route ? EV.route.name : "";
      fab.hidden = !ok || page === "owner" || page === "signin";
      if (fab.hidden) closePanel();
    });
  }
  /* after 5 quiet minutes the PIN screen comes back */
  setInterval(function () { if (pinSet() && !pinOK() && root && live() && !root.querySelector("#ownPin")) { seq++; S.confirm = null; msg = ""; paint(); } }, 15000);
})();
