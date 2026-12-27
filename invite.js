/* EduVerse · invite.js: "Invite a friend". Needs server-changes/invites.sql.

   Every signed-in student has one personal link: <site>#join-<CODE>. A friend who is NEW to EduVerse opens it,
   makes a free account, and when they study for a day both students get bonus Knovo credits. The server decides
   everything (who may join, when a study day is reached, the reward size, the limit of rewarded friends); this file
   only shows it.

   - #invite          the "Invite friends" page (link, Copy, Share, a ready-made message, how it works, friends, totals)
   - #join-<CODE>     opened signed OUT: the code is remembered on this device for 30 days (localStorage
                      "ev_invite_join") and the normal sign-in / create-account page shows "<First name> invited you".
                      After the first sign-in the code is sent to the server once.
                      opened signed IN: the code is sent at once and the result is shown on the #invite page.
   - once after sign-in the site asks eduverse_invite_tick, so a reward that is due is given and shown as a toast.

   Privacy: an inviter sees a friend's first name and status only; a friend sees the inviter's first name only.
   Nothing here is sent anywhere except the EduVerse server.

   For other files:  EV.invite.open()     go to the Invite friends page
                     EV.invite.link()     this student's link ("" until the server has answered once on this device)
                     EV.invite.pending()  how many invited friends have joined but not earned the reward yet
                     EV.invite.stats()    the last numbers seen: { joined, rewarded, waiting, reward, cap } or null
                     EV.invite.load()     asks the server again; resolves the same object as the page uses */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !LV || !LV.rpc || !EV.views) return;
  var $ = EV.$, esc = EV.esc, V = EV.views, ST = EV.ST;
  var KEY = "ev_invite_join", KEEP = 30 * 864e5, CODE = /^[A-HJ-NP-Z2-9]{8}$/;

  /* ------------------------------------------------------------------ small helpers ------------------------------------------------------------------ */
  function n(x) { return Number(x || 0).toLocaleString("en-US"); }
  function call(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; x.status = e.status; throw x;
    });
  }
  /* the one question a visitor without an account may ask: "who invited me?" (first name and reward size only) */
  function ask(name, body) {
    return fetch(LV.SUPA_URL + "/rest/v1/rpc/" + name, { method: "POST", headers: { apikey: LV.SUPA_KEY, Authorization: "Bearer " + LV.SUPA_KEY, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.ok ? r.json().catch(function () { return null; }) : null; }).catch(function () { return null; });
  }
  function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
  function linkFor(code) { return code ? siteUrl() + "#join-" + code : ""; }
  /* a first name is shown only if it is letters and passes the site's own text check; otherwise "A friend" */
  function safeName(x) {
    var s = String(x == null ? "" : x).replace(/[^A-Za-z\u00C0-\u024F\u0600-\u06FF]/g, "").slice(0, 20);
    if (s.length < 2) return "";
    try { if (EV.textOk) { var r = EV.textOk(s); if (r && r.ok === false) return ""; } } catch (e) { }
    return s;
  }
  function who(x) { return safeName(x) || "A friend"; }
  function me() { return ((LV.user() || {}).email || "").toLowerCase(); }
  function day(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); }

  /* ------------------------------------------------------------------ the remembered invite code ------------------------------------------------------------------ */
  function joinGet() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!j) return null;
      if (!CODE.test(j.code || "") || !(Date.now() - Number(j.at) < KEEP)) { localStorage.removeItem(KEY); return null; }
      return j;
    } catch (e) { return null; }
  }
  function joinSet(j) { try { localStorage.setItem(KEY, JSON.stringify(j)); } catch (e) { } }
  function joinDrop() { try { localStorage.removeItem(KEY); } catch (e) { } }
  var BADLINK = false;   /* this visit started from an invite link that is not valid */
  function hashCode() { var m = /^#join-([A-Za-z0-9]{1,16})$/.exec(location.hash || ""); return m ? m[1].toUpperCase() : null; }
  function capture() {
    var c = hashCode(); if (c === null) return;
    if (!CODE.test(c)) { if (!LV.hasSession()) BADLINK = true; return; }
    var j = joinGet();
    if (!j || j.code !== c) { joinSet({ code: c, at: Date.now() }); BADLINK = false; if (!LV.hasSession()) EV.signTab = "up"; }
  }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".ivPage .btn{min-height:44px}.ivPage .field input,.ivPage .field textarea{min-height:44px}" +
    ".ivPage .field textarea{min-height:118px;resize:vertical;line-height:1.5;font-size:.86rem}" +
    ".ivPage .field input[readonly],.ivPage .field textarea[readonly]{color:var(--ivory);background:var(--deck2)}" +
    ".ivLinkIn{font-family:var(--mono,monospace)!important;font-size:.82rem!important}" +
    ".ivGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}" +
    ".ivSteps{list-style:none;margin:0;padding:0;display:grid;gap:12px}" +
    ".ivSteps li{display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;align-items:start}" +
    ".ivSteps .ivN{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:var(--gold);border:1px solid var(--goldline);background:var(--goldsoft)}" +
    ".ivSteps b{display:block;color:var(--ivory)}.ivSteps span.t{color:var(--dim);font-size:.86rem}" +
    ".ivReward{display:flex;gap:12px;align-items:center;padding:12px 14px;border:1px solid var(--tealline);border-radius:14px;background:var(--tealsoft)}" +
    ".ivReward .big{font-family:var(--display);font-size:1.9rem;font-weight:800;color:var(--teal);line-height:1}" +
    ".ivNums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}" +
    ".ivNum{border:1px solid var(--rim);border-radius:14px;padding:12px;display:grid;gap:2px;background:var(--deck2)}" +
    ".ivNum b{font-family:var(--display);font-size:1.5rem;color:var(--ivory);line-height:1.1}.ivNum span{font-size:.74rem;color:var(--dim)}" +
    ".ivFriend{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--rim)}" +
    ".ivFriend .avatar{width:40px;height:40px}.ivFriend b{color:var(--ivory)}.ivFriend small{display:block;color:var(--dim);font-size:.76rem}" +
    ".ivNote{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:14px;padding:13px 15px;margin:0 0 14px;color:var(--ivory)}" +
    ".ivNote.ok{border-color:rgba(94,227,154,.35);background:var(--oksoft)}.ivNote.warn{border-color:var(--rim2);background:var(--deck2)}" +
    ".ivNote b{display:block}.ivNote p{margin:4px 0 0;color:var(--dim);font-size:.88rem}" +
    ".ivBanner{border:1px solid var(--goldline);background:var(--goldsoft);border-radius:16px;padding:14px 16px;margin:0 0 18px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center;color:var(--ivory)}" +
    ".ivBanner .gift{font-size:1.7rem;line-height:1}.ivBanner b{display:block;font-family:var(--display);font-size:1.12rem}.ivBanner p{margin:3px 0 0;color:var(--dim);font-size:.88rem}" +
    ".ivClaim{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}.ivClaim .field{flex:1;min-width:min(220px,100%)}.ivClaim input{text-transform:uppercase;font-family:var(--mono,monospace)}" +
    "@media(max-width:820px){.ivGrid{grid-template-columns:minmax(0,1fr)}}" +
    "@media(max-width:480px){.ivNums{gap:6px}.ivNum{padding:10px 8px}.ivNum b{font-size:1.25rem}.ivFriend{grid-template-columns:36px minmax(0,1fr)}.ivFriend .pill{grid-column:2;justify-self:start}.ivFriend .avatar{width:36px;height:36px}.ivPage .row .btn{flex:1 1 auto}}";
  function css() { if (document.getElementById("ivStyle")) return; var st = document.createElement("style"); st.id = "ivStyle"; st.textContent = CSS; document.head.appendChild(st); }

  /* ------------------------------------------------------------------ what the server last said ------------------------------------------------------------------ */
  var S = { data: undefined, err: "", at: 0, user: "", busy: false, loading: null };
  var NOTE = null;        /* the result of opening an invite link, shown once at the top of the Invite friends page */
  var NEWS = [], NEWS_SHOWN = false;   /* rewards that arrived while the site was open; kept until the page has shown them */
  function cacheOf() { var c = ST.invite; return c && c.email === me() && me() ? c : null; }
  function remember(d) {
    if (!d || !d.code || !me()) return;
    var waiting = (d.friends || []).filter(function (f) { return f.status === "joined"; }).length;
    ST.invite = { email: me(), code: d.code, joined: Number(d.joined) || 0, rewarded: Number(d.rewarded) || 0, waiting: waiting, reward: Number(d.reward) || 0, cap: Number(d.cap) || 0, at: Date.now() };
    EV.save();
  }
  function fetchHome() {
    if (S.loading) return S.loading;
    var user = me();
    S.loading = call("eduverse_invite_home").then(function (d) {
      S.loading = null; if (user !== me()) return null;
      if (!d || !d.code) throw new Error("The invite page did not load. Please try again.");
      S.data = d; S.err = ""; S.at = Date.now(); S.user = user; remember(d); cheer(d.fresh); return d;
    }, function (e) { S.loading = null; if (user === me()) { S.data = null; S.err = e.setup ? "setup" : (e.message || "Could not load your invites."); S.at = Date.now(); S.user = user; } throw e; });
    return S.loading;
  }

  /* ------------------------------------------------------------------ a reward landed ------------------------------------------------------------------ */
  function cheer(fresh) {
    if (!Array.isArray(fresh) || !fresh.length) return;
    var total = 0, friends = 0, mine = null;
    fresh.forEach(function (f) { var c = Number(f.credits) || 0; if (c <= 0) return; total += c; if (f.side === "friend") mine = f; else friends++; NEWS.push({ side: f.side, credits: c, name: who(f.name) }); });
    if (!total) return;
    var msg = "🎁 +" + n(total) + " bonus Knovo credits! ";
    if (mine && !friends) msg += "You studied for a day, so you and " + who(mine.name) + " both got them.";
    else if (!mine && friends === 1) msg += who(fresh.filter(function (f) { return f.side !== "friend"; })[0].name) + " studied for a day.";
    else if (!mine) msg += friends + " friends studied for a day.";
    else msg += "Your invites are paying off.";
    setTimeout(function () { EV.toast(msg); }, 600);
    /* the balance on the Knovo page and in the menu */
    try { if (LV.loadCredits) { var q = LV.loadCredits(); if (q && q.catch) q.catch(function () { }); } } catch (e) { }
    if (EV.route && EV.route.name === "invite") { var el = $("#view"); if (el && S.data) setTimeout(function () { paint(el); }, 0); }
  }

  /* ------------------------------------------------------------------ sending a code to the server (once) ------------------------------------------------------------------ */
  var CLAIMS = {};
  function claim(code) {
    var k = me() + ":" + code;
    if (!CLAIMS[k]) CLAIMS[k] = call("eduverse_invite_claim", { p_code: code }).then(function (r) {
      var j = joinGet(); if (r && r.status && j && j.code === code) joinDrop();   /* a clear answer: the link has been used up */
      if (r && r.status === "claimed") { S.at = 0; }
      return r || {};
    }, function (e) { delete CLAIMS[k]; throw e; });
    return CLAIMS[k];
  }
  function noteFor(r) {
    var nm = who(r && r.inviter), rw = r && Number(r.reward) > 0 ? n(r.reward) + " " : "";
    switch (r && r.status) {
      case "claimed": return { kind: "ok", t: "🎉 You joined with " + esc(nm) + "’s invite!", d: "Get 3 answers right in one day and you both get " + rw + "bonus Knovo credits." };
      case "already": return { kind: "warn", t: "You have already joined with " + esc(nm) + "’s invite.", d: "Each student can use one invite. You can invite your own friends with the link below." };
      case "old": return { kind: "warn", t: "Invites are for new students.", d: "Your account is more than " + n(r.new_days || 14) + " days old, so this invite cannot be added to it. You can invite your own friends with the link below." };
      case "self": return { kind: "warn", t: "That is your own invite link.", d: "Send it to a friend who is new to EduVerse." };
      case "loop": return { kind: "warn", t: "You invited " + esc(nm) + ", so you cannot also use their link.", d: "You both still get your bonus when they study for a day." };
      case "inactive": return { kind: "warn", t: "That invite link is not active any more.", d: "You can still invite your own friends with the link below." };
      case "wrong": return { kind: "warn", t: "That invite code did not work.", d: "Ask your friend to send their link again, then open it or type the code here." };
    }
    return { kind: "warn", t: "That invite could not be checked.", d: "Please try again in a little while." };
  }

  /* ------------------------------------------------------------------ once after sign-in ------------------------------------------------------------------ */
  var SESSION = { user: "" }, SETUP = false;
  function tickDue(user) {
    try { var t = JSON.parse(sessionStorage.getItem("ev_invite_tick") || "null"); if (t && t.u === user && Date.now() - t.at < 10 * 60000) return false; } catch (e) { }
    return true;
  }
  function tickDone(user) { try { sessionStorage.setItem("ev_invite_tick", JSON.stringify({ u: user, at: Date.now() })); } catch (e) { } }
  function sessionStart() {
    if (!ST.profile || !LV.hasSession()) { SESSION.user = ""; return; }
    var user = me(); if (!user || SESSION.user === user) return;
    SESSION.user = user; SETUP = false;
    setTimeout(function () {
      if (me() !== user) return;
      var j = joinGet(), first = Promise.resolve(), claimed = false;
      /* a remembered invite link is used on the first sign-in (the #join page does it itself when it is open) */
      if (j && !(EV.route && EV.route.name === "join")) first = claim(j.code).then(function (r) {
        if (r.status === "claimed") { claimed = true; NOTE = noteFor(r); EV.toast("🎁 You joined with " + who(r.inviter) + "’s invite. Study for a day and you both get bonus Knovo credits."); if (EV.route && EV.route.name === "invite") EV.render(); }
      }, function (e) { if (e.setup) SETUP = true; });
      first.then(function () {
        if (SETUP || me() !== user || claimed || !tickDue(user)) return;
        tickDone(user);
        return call("eduverse_invite_tick").then(function (r) { if (r) cheer(r.fresh); }, function (e) { if (e.setup) SETUP = true; });
      });
    }, 1500);
  }

  /* ------------------------------------------------------------------ the sign-in page: "Ayesha invited you" ------------------------------------------------------------------ */
  var PEEK = {}, TRIES = {};   /* the question is asked once; if there was no answer, once more when the page is drawn again */
  function bannerHTML(j) {
    if (!j) return '<span class="gift" aria-hidden="true">🎁</span><div><b>That invite link did not work.</b><p>Ask your friend to send it again. You can still create a free account below.</p></div>';
    var nm = safeName(j.name), rw = Number(j.reward) > 0 ? "<b style=\"display:inline;font:inherit;font-weight:700;color:var(--ivory)\">" + n(j.reward) + " bonus Knovo credits</b>" : "bonus Knovo credits";
    return '<span class="gift" aria-hidden="true">🎁</span><div><b>' + (nm ? esc(nm) + " invited you to EduVerse" : "A friend invited you to EduVerse") + '</b>' +
      "<p>Create your free account below. Then get 3 answers right in one day and you both get " + rw + ".</p></div>";
  }
  function banner(el) {
    var old = el.querySelector("#ivBanner"); if (old) old.remove();
    if (ST.profile) return;
    var j = joinGet(); if (!j && !BADLINK) return;
    var host = el.querySelector(".in.page") || el; css();
    var box = document.createElement("div"); box.id = "ivBanner"; box.className = "ivBanner"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
    box.innerHTML = bannerHTML(j); host.insertBefore(box, host.firstChild);
    if (!j || j.peeked || PEEK[j.code] || (TRIES[j.code] || 0) >= 2) return;
    TRIES[j.code] = (TRIES[j.code] || 0) + 1;
    PEEK[j.code] = ask("eduverse_invite_peek", { p_code: j.code }).then(function (r) {
      var now = joinGet(); if (!now || now.code !== j.code) return;
      if (r && r.ok === true) { now.name = safeName(r.name); now.reward = Number(r.reward) || 0; now.peeked = 1; joinSet(now); }
      else if (r && r.ok === false && !r.busy) { joinDrop(); BADLINK = true; now = null; }   /* no such code */
      else { delete PEEK[j.code]; return; }                                                    /* no answer: keep the friendly general line */
      var b = document.getElementById("ivBanner"); if (b && !ST.profile) b.innerHTML = bannerHTML(now);
    });
  }
  var signin0 = V.signin;
  if (signin0) V.signin = function (el) {
    var out = signin0.apply(this, arguments);
    try { banner(el); } catch (e) { if (window.console) console.error(e); }
    return out;
  };

  /* ------------------------------------------------------------------ #join-<CODE> while signed in ------------------------------------------------------------------ */
  function toInvite() {
    if (!EV.route || EV.route.name !== "join") return;
    try { history.replaceState(null, "", location.pathname + location.search + "#invite"); } catch (e) { location.hash = "invite"; return; }
    EV.render();
  }
  V.join = function (el, r) {
    css();
    el.innerHTML = '<div class="in page ivPage"><div class="empty" role="status" aria-live="polite"><b>Checking your invite…</b><span>One moment.</span></div></div>';
    var code = (r && r.code) || "";
    if (!CODE.test(code)) { NOTE = noteFor({ status: "wrong" }); setTimeout(toInvite, 0); return; }
    claim(code).then(function (res) { NOTE = noteFor(res); toInvite(); },
      function (e) { NOTE = e.setup ? null : { kind: "warn", t: "That invite could not be added.", d: esc(e.message || "Please try again in a little while.") }; toInvite(); });
  };

  /* ------------------------------------------------------------------ #invite ------------------------------------------------------------------ */
  function head(d) {
    var rw = d && Number(d.reward) > 0 ? "<b>" + n(d.reward) + " bonus Knovo credits</b>" : "bonus Knovo credits";
    return '<div class="in page ivPage"><div class="pageHead"><span class="eyebrow"><b>Study together</b></span><h1>Invite friends</h1>' +
      '<p class="sub">Send your link to a friend who is new to EduVerse. When they join and study for a day, you both get ' + rw + ".</p></div>";
  }
  function noteHTML() {
    var h = "";
    if (NOTE) h += '<div class="ivNote ' + NOTE.kind + '" id="ivNote" role="status"><b>' + NOTE.t + "</b><p>" + NOTE.d + "</p></div>";
    if (NEWS.length) {
      NEWS_SHOWN = true;
      var tot = 0; NEWS.forEach(function (x) { tot += x.credits; });
      h += '<div class="ivNote ok" id="ivNews" role="status"><b>🎁 +' + n(tot) + " bonus Knovo credits just arrived</b><p>" +
        NEWS.map(function (x) { return x.side === "friend" ? "You studied for a day after joining with " + esc(x.name) + "’s invite." : esc(x.name) + " studied for a day."; }).join(" ") +
        " They are in your extra credits for Knovo.</p></div>";
    }
    return h;
  }
  function message(d) {
    return "Join me on EduVerse! It is a free study site for O Level, IGCSE and A Level, with notes, flashcards, quizzes and Knovo, a study tutor. " +
      "Make your free account with my link, study for a day, and we both get " + (Number(d.reward) > 0 ? n(d.reward) + " " : "") + "bonus Knovo credits: " + linkFor(d.code);
  }
  /* the page draws itself again when the server answers: keep the site's Back button where it is (no flicker) */
  function put(el, html) {
    var bar = el.querySelector(".evBack"); el.innerHTML = html;
    var root = el.firstElementChild; if (bar && root) root.insertBefore(bar, root.firstChild);
  }
  var PILL = { joined: ['', 'Joined'], studied: ['teal', 'Studied'], rewarded: ['ok', 'Reward given'] };
  function paint(el) {
    if (!el || !el.isConnected || !EV.route || EV.route.name !== "invite") return;
    css();
    var d = S.data;
    if (!LV.hasSession()) { put(el, head() + '<div class="empty"><b>Sign in to invite friends</b><span>Your invite link belongs to your account.</span><a class="btn gold" href="#signin">Sign in</a></div></div>'); return; }
    if (S.err === "setup") { put(el, head() + '<div class="empty" id="ivSetup"><b>Invites are almost ready</b><span>The invite database step has not been finished yet. Please check back soon.' + (joinGet() ? " Your friend’s invite is saved on this device and will be added then." : "") + "</span></div></div>"); return; }
    if (S.err) { put(el, head() + noteHTML() + '<div class="empty" id="ivErr"><b>Could not load your invites</b><span>' + esc(S.err) + '</span><button class="btn gold" type="button" id="ivRetry">Try again</button></div></div>'); wire(el); return; }
    if (!d) { put(el, head() + '<div class="empty" role="status"><b>Loading your invite link…</b></div></div>'); return; }

    var link = linkFor(d.code), cap = Number(d.cap) || 0, got = Number(d.rewarded) || 0, left = Math.max(0, cap - got), rw = n(d.reward);
    var h = head(d) + noteHTML();
    h += '<div class="ivGrid">' +
      '<div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">🎁 Your invite link</h3><span class="pill gold">Code ' + esc(d.code) + "</span></div>" +
      '<label class="field" for="ivLink">Your personal link<input id="ivLink" class="ivLinkIn" readonly value="' + esc(link) + '"></label>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn gold" type="button" id="ivCopy">Copy link</button>' +
      (navigator.share ? '<button class="btn teal" type="button" id="ivShare">Share</button>' : "") + "</div>" +
      '<label class="field" for="ivMsg">A message you can send<textarea id="ivMsg" readonly rows="5">' + esc(message(d)) + "</textarea></label>" +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="ivCopyMsg">Copy message</button></div>' +
      '<p class="small" id="ivSay" role="status" aria-live="polite" style="margin:0;min-height:1.2em;color:var(--teal)"></p></div>';
    h += '<div class="card stack"><h3 style="font-size:1.3rem">How it works</h3><ol class="ivSteps">' +
      '<li><span class="ivN" aria-hidden="true">1</span><div><b>Send your link</b><span class="t">To a friend who is new to EduVerse. Use Copy or Share.</span></div></li>' +
      '<li><span class="ivN" aria-hidden="true">2</span><div><b>They make a free account</b><span class="t">Opening your link first is enough. It works for accounts up to ' + n(d.new_days) + " days old.</span></div></li>" +
      '<li><span class="ivN" aria-hidden="true">3</span><div><b>They study for a day</b><span class="t">3 correct answers in one day (' + n(d.xp) + " XP). Then you both get the bonus.</span></div></li></ol>" +
      '<div class="ivReward"><span class="big">+' + rw + '</span><div><b>bonus Knovo credits each</b><div class="small muted">For you and for your friend, for up to ' + n(cap) + " friends.</div></div></div>" +
      '<p class="small muted" style="margin:0">Bonus credits go to your <b>extra credits</b>. Knovo uses your daily credits first and these after, and they last <b>one month</b>. ' +
      "Your friend’s answers are counted by EduVerse from their XP, so they need “Show me on the leaderboard” switched on in Profile and settings. You only ever see a friend’s first name.</p></div></div>";

    h += '<section class="sect" style="padding-top:18px"><div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">👋 Your friends</h3><span class="pill' + (got ? " gold" : "") + '">' + n(got) + " of " + n(cap) + " rewards</span></div>" +
      '<div class="ivNums"><div class="ivNum"><b id="ivJoined">' + n(d.joined) + '</b><span>friends joined</span></div><div class="ivNum"><b id="ivRewarded">' + n(got) + '</b><span>rewards earned</span></div><div class="ivNum"><b id="ivCredits">' + n(d.credits) + "</b><span>bonus credits so far</span></div></div>";
    if (cap && left === 0) h += '<p class="small" id="ivCap" style="margin:0;color:var(--gold)">You have earned the reward for ' + n(cap) + " friends, which is the most one student can get. Friends can still join with your link and earn their own bonus, but you will not earn more credits.</p>";
    else if (cap && left <= 3) h += '<p class="small" id="ivCap" style="margin:0;color:var(--gold)">You can earn the reward for ' + n(left) + " more friend" + (left === 1 ? "" : "s") + " (the limit is " + n(cap) + "). After that friends can still join and earn their own bonus.</p>";
    var fr = d.friends || [];
    if (!fr.length) h += '<p class="small muted" style="margin:0" id="ivNone">Nobody has joined with your link yet. Send it to a friend to get started.</p>';
    else h += '<div id="ivList">' + fr.map(function (f) {
      var p = PILL[f.status] || PILL.joined, nm = who(f.name);
      var sub = "Joined " + esc(day(f.joined_at)) + (f.status === "joined" ? " · waiting for 3 correct answers in one day" : f.status === "studied" ? " · studied after you reached the limit of " + n(cap) + " rewards" : " · +" + n(f.credits) + " credits for you");
      return '<div class="ivFriend"><div class="avatar" aria-hidden="true">' + esc(nm.charAt(0).toUpperCase()) + "</div><div><b>" + esc(nm) + "</b><small>" + sub + '</small></div><span class="pill ' + p[0] + '">' + p[1] + "</span></div>";
    }).join("") + (Number(d.joined) > fr.length ? '<p class="small muted" style="margin:8px 0 0">Showing your newest ' + fr.length + " friends.</p>" : "") + "</div>";
    h += "</div></section>";

    if (d.me) {
      var inv = who(d.me.inviter), done = d.me.status === "rewarded";
      h += '<section class="sect" style="padding-top:18px"><div class="card stack" id="ivMe"><div class="hd"><h3 style="font-size:1.3rem">🤝 You joined with ' + esc(inv) + '’s invite</h3><span class="pill ' + (done ? "ok" : "") + '">' + (done ? "Reward given" : "Joined") + "</span></div>" +
        (done ? '<p style="margin:0">You studied for a day, so you and ' + esc(inv) + " both got <b>+" + n(d.me.credits) + " bonus Knovo credits</b>. Well done!</p>"
          : '<p style="margin:0">Get <b>3 answers right in one day</b> (' + n(d.xp) + " XP) and you and " + esc(inv) + " both get <b>" + rw + " bonus Knovo credits</b>.</p>" +
          (LV.lbOptIn && !LV.lbOptIn() ? '<p class="small" id="ivLb" style="margin:0;color:var(--gold)">Your XP is not reaching EduVerse right now, because “Show me on the leaderboard” is off. Switch it on in Profile and settings so your study day can be counted.</p>' : "") +
          '<div class="row"><a class="btn gold" href="#home">Go and study</a></div>') + "</div></section>";
    } else if (d.can_claim) {
      h += '<section class="sect" style="padding-top:18px"><div class="card stack" id="ivClaimCard"><h3 style="font-size:1.3rem">Did a friend invite you?</h3><p class="small muted" style="margin:0">Type their invite code, or paste their link. You can do this once, while your account is new.</p>' +
        '<form class="ivClaim" id="ivClaimForm" novalidate><label class="field" for="ivCode">Friend’s invite code<input id="ivCode" maxlength="120" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8 letters and numbers"></label><button class="btn teal" type="submit" id="ivAdd">Add code</button></form>' +
        '<p class="small" id="ivClaimSay" role="status" aria-live="polite" style="margin:0;min-height:1.2em"></p></div></section>';
    }
    put(el, h + "</div>"); wire(el);
  }
  function copy(text, box) {
    function fallback() {
      try { if (box) { box.focus(); box.select(); if (document.execCommand && document.execCommand("copy")) return true; } } catch (e) { }
      return false;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
  }
  function wire(el) {
    var root = el.firstChild; if (!root || root.ivWired) return; root.ivWired = true;
    function say(t, bad) { var m = $("#ivSay", el); if (m) { m.textContent = t; m.style.color = bad ? "var(--gold)" : "var(--teal)"; } EV.toast(t); }
    root.addEventListener("click", function (e) {
      var t = e.target, d = S.data;
      if (t.closest("#ivRetry")) { S.err = ""; S.data = undefined; S.at = 0; open(el); return; }
      if (!d) return;
      if (t.closest("#ivCopy")) { copy(linkFor(d.code), $("#ivLink", el)).then(function (ok) { say(ok ? "Link copied. Paste it to your friend." : "Could not copy. Press and hold the link to copy it.", !ok); }); return; }
      if (t.closest("#ivCopyMsg")) { copy(message(d), $("#ivMsg", el)).then(function (ok) { say(ok ? "Message copied. Paste it to your friend." : "Could not copy. Press and hold the message to copy it.", !ok); }); return; }
      if (t.closest("#ivShare") && navigator.share) {
        var txt = message(d).replace(": " + linkFor(d.code), ".");
        navigator.share({ title: "Join me on EduVerse", text: txt, url: linkFor(d.code) }).then(function () { say("Shared. Thank you for inviting a friend!"); }, function (er) {
          if (er && er.name === "AbortError") return;
          copy(message(d), $("#ivMsg", el)).then(function (ok) { say(ok ? "Sharing is not available here, so the message was copied instead." : "Sharing is not available here. Use Copy link instead.", !ok); });
        });
        return;
      }
    });
    root.addEventListener("focusin", function (e) { var t = e.target; if (t && (t.id === "ivLink" || t.id === "ivMsg")) { try { t.select(); } catch (x) { } } });
    root.addEventListener("submit", function (e) {
      var f = e.target.closest("#ivClaimForm"); if (!f) return; e.preventDefault();
      var inp = $("#ivCode", el), out = $("#ivClaimSay", el), btn = $("#ivAdd", el), raw = inp.value || "", m = /join-([A-Za-z0-9]{8})(?![A-Za-z0-9])/i.exec(raw);
      var code = (m ? m[1] : raw.replace(/[^A-Za-z0-9]/g, "")).toUpperCase();
      function tell(t, bad) { out.textContent = t; out.style.color = bad ? "var(--gold)" : "var(--teal)"; }
      if (code.length !== 8) { tell("An invite code has 8 letters and numbers. Check it and try again.", true); inp.focus(); return; }
      if (!CODE.test(code)) { tell("That invite code did not work. Codes never use 0, O, 1 or I. Check it and try again.", true); inp.focus(); return; }
      if (S.busy) return; S.busy = true; btn.disabled = true; tell("Checking…");
      claim(code).then(function (r) {
        S.busy = false; delete CLAIMS[me() + ":" + code];
        if (r.status === "wrong") { btn.disabled = false; tell("No student has that invite code. Check it with your friend and try again.", true); inp.focus(); return; }
        NOTE = noteFor(r); S.at = 0; S.data = undefined; open(el);
      }, function (er) { S.busy = false; btn.disabled = false; tell(er.setup ? "Invites are not ready yet. Please try again soon." : (er.message || "Could not add the code. Please try again."), true); });
    });
  }
  function open(el) {
    var user = me();
    if (S.user !== user) { S.data = undefined; S.err = ""; S.at = 0; S.user = user; }
    if (!LV.hasSession()) { paint(el); return; }
    /* arriving at the page asks the server again; being drawn again by another part of the site does not */
    var arriving = PREV !== "invite";
    if (S.at && (S.data || S.err) && (!arriving || Date.now() - S.at < 2000 || S.err === "setup")) { paint(el); return; }
    if (!S.data) { S.err = ""; }
    paint(el);
    fetchHome().then(function () { paint(el); }, function () { paint(el); });
  }
  V.invite = function (el) { open(el); };

  /* ------------------------------------------------------------------ routes, back button, menu label ------------------------------------------------------------------ */
  var parse0 = EV.parse;
  EV.parse = function () {
    var h = (location.hash || "").slice(1), m;
    if (h === "invite") return { name: "invite" };
    if ((m = /^join-([A-Za-z0-9]{1,16})$/.exec(h))) return { name: "join", code: m[1].toUpperCase() };
    return parse0.apply(this, arguments);
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments), nm = EV.route && EV.route.name; if (nm === "invite" || nm === "join") c.label = "Invite friends"; return c; };
  if (EV.backnav && EV.backnav.parent) {
    var up = function () { return { to: "#dashboard", label: "Dashboard" }; };
    EV.backnav.parent("invite", up); EV.backnav.parent("join", up);
    if (EV.backnav.title) { EV.backnav.title("invite", function () { return "Invite friends"; }); EV.backnav.title("join", function () { return "Invite friends"; }); }
    if (EV.backnav.key) EV.backnav.key("join", function () { return "invite"; });   /* the link and the page are one step for Back */
  }
  var render0 = EV.render, PREV = "";
  EV.render = function () {
    try { capture(); } catch (e) { }
    var out = render0.apply(this, arguments);
    try {
      var nm = EV.route && EV.route.name; PREV = nm;
      if (nm !== "invite" && nm !== "join") { NOTE = null; if (NEWS_SHOWN || nm === "signin") { NEWS = []; NEWS_SHOWN = false; } }
      sessionStart();
    } catch (e) { if (window.console) console.error(e); }
    return out;
  };
  try { capture(); } catch (e) { }

  EV.invite = {
    open: function () { EV.go("invite"); },
    link: function () { var c = (S.data && S.user === me() && S.data.code) || (cacheOf() || {}).code || ""; if (!c && LV.hasSession() && !SETUP && !S.err) fetchHome().catch(function () { }); return linkFor(c); },
    pending: function () { var c = cacheOf(); return c ? Number(c.waiting) || 0 : 0; },
    stats: function () { var c = cacheOf(); return c ? { joined: c.joined, rewarded: c.rewarded, waiting: c.waiting, reward: c.reward, cap: c.cap } : null; },
    load: function () { S.at = 0; return fetchHome(); },
    joinCode: function () { var j = joinGet(); return j ? j.code : ""; }
  };
})();
