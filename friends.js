/* EduVerse · friends.js: friends, player profiles and the challenge inbox.
   Needs server-changes/duels-ranked.sql (run after duels.sql). Until it has been run the page says "almost ready".

   A student has a friend code (a public 8-character handle made by the server; never an email or an account id) and can
   have up to 10 friends. Only first names, levels and duel records are ever shown.

   Pages
     #friends            my friend code and link, add a friend by code, requests for me, requests I sent, my friends
     #friend-<HANDLE>    a friend link: opens that player's profile with "Add friend" (signed-out visitors sign in first)
   Pieces other files may use (always check they exist first)
     EV.profile.open(handle)       the profile window: name, level, duel rating and position, record, top subjects,
                                   and the right button for the friendship (Add friend, Accept, Remove, Challenge)
     EV.profile.miniHTML(mini)     a small chip (name, rating, games) that opens the profile when tapped.
                                   mini = { handle, name, elo, games, status? }. Works anywhere: one click handler for the
                                   page. With a status the chip carries a small presence mark (and says it to screen readers).
     EV.profile.presenceHTML(p, o) the presence mark and word of a player: "Online", "In a duel", "Away" or "Offline".
                                   p = { status, last_seen_min? }; o.friend adds "last seen 3 h ago"; o.big = large.
                                   "" when the server sent no status (an older database step).
     EV.profile.dotHTML(status)    only the mark (for tight places); EV.profile.statusWord(status) only the word
     EV.friends.open()             go to #friends
     EV.friends.list()             my friends as an array of { handle, name, elo, games, last_seen_min, since } from the
                                   last answer of the server (empty until it has answered). The array also has .then(),
                                   so EV.friends.list().then(fn) gives a fresh list (asked at most every 30 seconds)
     EV.friends.challenge(handle)  choose a subject and send that friend a duel challenge
     EV.friends.inbox()            { requests, challenges } from the last check (for a badge on a shortcut)
     EV.friends.busy()             true while a challenge card must not be shown (duel, mock, Talk quiz, tour...)
   The inbox is checked about once a minute while the site is open, signed in and on screen. A challenge shows one small
   card ("Bilal challenged you: Join"); never more than one, and never during a duel, a mock, a Talk quiz or the tour.
   That same check is what keeps a student "Online" for others, and while the Friends page is open it also reads the
   friends' statuses again (no faster loop).

   Online status (the server works it out; see duels-ranked.sql): duel = in a duel right now, online = the site was open
   in the last 2 minutes, away = in the last 15, offline = longer ago or switched off. Everyone gets only that one word.
   Only friends also get the minutes ("last seen 3 h ago"). A student can switch their own status off on their own
   profile ("Show when I am online"); they then look Offline to everyone. The mark is never colour alone: each status
   has its own shape and the word (or a screen-reader label) is always there. */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || EV.friends) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var MAXF = 10, POLL = 60000, COUNTS = [5, 7, 10];

  function $(s, r) { return (r || document).querySelector(s); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
  function linkOf(handle) { return siteUrl() + "#friend-" + handle; }
  function cleanHandle(v) { return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function num(x) { return Number(x || 0).toLocaleString("en-US"); }
  function nameOf(m) { return String((m && m.name) || "Student"); }
  function copyText(txt, okMsg) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { EV.toast(okMsg); }, function () { EV.toast(txt); }); return; } } catch (e) { }
    EV.toast(txt);
  }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function decks() { return (EV.SUBJ || []).filter(function (o) { return EV.cardsFor(o).length >= 12; }); }
  function subjName(o) { return o ? (o.s.name + " " + (o.s.code || "")).trim() : "A subject"; }
  function seenText(min) {
    if (min === null || min === undefined || !(Number(min) >= 0)) return "";
    min = Math.floor(Number(min));
    if (min < 2) return "Active now";
    if (min < 60) return "Active " + min + " min ago";
    if (min < 1440) { var h = Math.floor(min / 60); return "Active " + h + " hour" + (h === 1 ? "" : "s") + " ago"; }
    var d = Math.floor(min / 1440); return "Active " + d + " day" + (d === 1 ? "" : "s") + " ago";
  }
  /* ---- online status ---- */
  var PRES = { duel: "In a duel", online: "Online", away: "Away", offline: "Offline" };
  function statusOf(m) { var st = m && String(m.status || ""); return PRES.hasOwnProperty(st) ? st : ""; }
  function statusWord(st) { return PRES.hasOwnProperty(st) ? PRES[st] : ""; }
  function agoText(min) {
    if (min === null || min === undefined || !(Number(min) >= 0)) return "";
    min = Math.floor(Number(min));
    if (min < 1) return "just now";
    if (min < 60) return min + " min ago";
    if (min < 1440) return Math.floor(min / 60) + " h ago";
    var d = Math.floor(min / 1440); return d + " day" + (d === 1 ? "" : "s") + " ago";
  }
  /* the mark alone: a filled dot (online), crossed swords (in a duel), a half dot (away), an empty ring (offline) */
  function dotHTML(status) {
    var st = statusOf({ status: status }); if (!st) return "";
    return '<i class="pfSt pfSt-' + st + '" aria-hidden="true">' + (st === "duel" ? "⚔️" : "") + "</i>";
  }
  /* the mark and the word. o.friend: friends also see how long ago ("Offline · last seen 3 h ago"). o.big: the large form. */
  function presenceHTML(m, o) {
    var st = statusOf(m); if (!st) return ""; o = o || {};
    var ago = o.friend && (st === "away" || st === "offline") ? agoText(m.last_seen_min) : "";
    return '<span class="pfPres pfPres-' + st + (o.big ? " pfPresBig" : "") + '" data-status="' + st + '">' + dotHTML(st) + '<span class="pfPresW">' + PRES[st] + "</span>" +
      (ago ? '<span class="pfPresX"> · last seen ' + esc(ago) + "</span>" : "") + "</span>";
  }
  var ORDER = { duel: 0, online: 1, away: 2, offline: 3 };
  /* friends in the order: in a duel, online, away, offline (the server's order, by name, inside each group) */
  function byStatus(list) {
    return list.map(function (m, i) { return { m: m, i: i, o: ORDER.hasOwnProperty(statusOf(m)) ? ORDER[statusOf(m)] : 4 }; })
      .sort(function (a, b) { return a.o - b.o || a.i - b.i; }).map(function (x) { return x.m; });
  }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function joinedText(j) { var m = /^(\d{4})-(\d{2})$/.exec(String(j || "")); return m && MONTHS[+m[2] - 1] ? MONTHS[+m[2] - 1] + " " + m[1] : ""; }
  function miniLine(m) { var g = Number(m.games) || 0; return g ? "Rating " + num(m.elo || 1000) + " · " + g + " game" + (g === 1 ? "" : "s") : "Rating " + num(m.elo || 1000) + " · new player"; }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".frPage .btn,.pfBox .btn{white-space:normal;text-align:center;line-height:1.25}.frPage .btn.sm,.pfBox .btn.sm{min-height:40px}.frPage .field input,.pfBox .field select{min-height:44px}" +
    ".frMsg{font-size:.88rem;min-height:1.3em;margin:0;line-height:1.5}.frMsg.frBad{color:var(--bad)}.frMsg.frOk{color:var(--ok)}" +
    ".frNote{font-size:.84rem;color:var(--dim);line-height:1.55;margin:0}" +
    ".frRow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 12px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--rim);min-height:60px}" +
    ".frRow .frWho{display:grid;gap:2px;min-width:0;justify-items:start}.frRow .frWho small{color:var(--dim);font-size:.78rem;padding-left:4px}.frActs{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}" +
    "@media(max-width:620px){.frRow{grid-template-columns:minmax(0,1fr)}.frActs{justify-content:flex-start}}" +
    ".frCap{padding:10px 14px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft);font-size:.9rem;line-height:1.5;margin:0}" +
    /* the small profile chip */
    ".pfChip{display:inline-flex;align-items:center;gap:9px;min-height:40px;max-width:100%;padding:4px 12px 4px 5px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:inherit;text-align:left;cursor:pointer;vertical-align:middle}" +
    ".pfChip:hover{border-color:var(--goldline)}.pfChip:focus-visible,.pfBox .pfX:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    ".pfChip .pfDot{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--goldsoft);border:1px solid var(--goldline);color:var(--gold);font-weight:800;font-size:.84rem}" +
    ".pfChip .pfTx{display:grid;min-width:0;line-height:1.2}.pfChip b{font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pfChip small{font-size:.74rem;color:#a9b0b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "span.pfChip{cursor:default}" +
    /* online status: the mark, the word, the large form in the profile window, the switch */
    ".pfSt{flex:none;position:relative;display:inline-block;box-sizing:border-box;width:10px;height:10px;border-radius:50%;font-style:normal;vertical-align:middle}" +
    ".pfSt-online{background:var(--ok)}.pfSt-away{border:2px solid var(--warn);background:linear-gradient(90deg,var(--warn) 50%,transparent 50%)}.pfSt-offline{border:2px solid #8b939c;background:transparent}" +
    ".pfSt-duel{width:auto;height:auto;border-radius:0;font-size:.78rem;line-height:1}" +
    ".pfPres{display:inline-flex;align-items:center;gap:7px;font-size:.8rem;line-height:1.3;color:#a9b0b8;min-width:0}.pfPresW{font-weight:700}.pfPres-online .pfPresW{color:var(--ok)}.pfPres-duel .pfPresW{color:var(--gold)}.pfPres-away .pfPresW{color:var(--warn)}.pfPres-offline .pfPresW{color:#b9c0c8}" +
    ".pfPresX{margin-left:-3px}.pfPresBig{font-size:.95rem;gap:9px;margin-top:6px}.pfPresBig .pfSt{width:13px;height:13px}.pfPresBig .pfSt-duel{width:auto;height:auto;font-size:1rem}" +
    ".pfPres .pfSt-online::after{content:\"\";position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--ok);opacity:0;animation:pfPulse 2.6s ease-out infinite}" +
    "@keyframes pfPulse{0%{transform:scale(.55);opacity:.85}70%{transform:scale(1.25);opacity:0}100%{transform:scale(1.25);opacity:0}}@media(prefers-reduced-motion:reduce){.pfPres .pfSt-online::after{animation:none;display:none}}" +
    ".frRow .frWho small.frPres{padding-left:6px}.frMine{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}" +
    ".pfShowBox{display:grid;gap:8px;padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2)}" +
    ".pfSw{position:relative;display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer;font-weight:600;font-size:.95rem}.pfSw input{position:absolute;opacity:0;width:1px;height:1px}" +
    ".pfSwT{flex:none;position:relative;width:46px;height:26px;border-radius:999px;background:var(--deck3);border:1px solid var(--rim2)}.pfSwT::after{content:\"\";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#b9c0c8;transition:transform .15s}" +
    ".pfSw input:checked+.pfSwT{background:var(--oksoft);border-color:var(--ok)}.pfSw input:checked+.pfSwT::after{transform:translateX(20px);background:var(--ok)}.pfSw input:focus-visible+.pfSwT{outline:2px solid var(--gold);outline-offset:2px}" +
    "@media(prefers-reduced-motion:reduce){.pfSwT::after{transition:none}}" +
    /* the profile window */
    "body.pfOpen{overflow:hidden}body.pfOpen #voiceAsk,body.pfOpen #voiceFloat,body.pfOpen #voiceBubble{display:none!important}#pfRoot{position:fixed;inset:0;z-index:9996;background:rgba(2,4,7,.78);display:grid;place-items:center;padding:14px;overflow:auto}" +
    ".pfBox{position:relative;width:min(520px,100%);max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);overflow:auto;background:var(--deck);border:1px solid var(--rim2);border-radius:20px;padding:22px 20px 20px;display:grid;gap:14px;color:var(--ivory)}.pfBox:focus{outline:none}" +
    ".pfBox .pfX{position:absolute;top:10px;right:10px;width:40px;height:40px;border-radius:50%;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font-size:1rem;cursor:pointer}" +
    ".pfTop{display:flex;gap:14px;align-items:center;padding-right:44px;min-width:0}.pfAv{flex:none;width:62px;height:62px;border-radius:50%;display:grid;place-items:center;font-family:var(--display);font-weight:800;font-size:1.7rem;background:var(--goldsoft);border:1px solid var(--goldline);color:var(--gold)}" +
    ".pfTop h2{font-size:1.7rem;line-height:1.1;overflow-wrap:anywhere}.pfTop p{margin:4px 0 0;color:#a9b0b8;font-size:.86rem;line-height:1.45}" +
    ".pfStats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.pfStat{padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);display:grid;gap:2px;min-width:0}" +
    ".pfStat>span{font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#a9b0b8;font-weight:700}.pfStat b{font-family:var(--display);font-size:1.5rem;line-height:1.1}.pfStat small{color:#a9b0b8;font-size:.78rem}.pfStat.pfGold{border-color:var(--goldline);background:var(--goldsoft)}.pfStat.pfGold b{color:var(--gold)}" +
    ".pfSub{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;border:1px solid var(--rim);font-size:.88rem}.pfSub span:last-child{color:#a9b0b8;white-space:nowrap}" +
    ".pfBox h3{font-size:1rem}.pfActs{display:flex;gap:10px;flex-wrap:wrap}" +
    /* badges */
    "#menuBtn{position:relative}.frDot{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--gold);color:#1a1300;font-size:.66rem;font-weight:800;font-style:normal;display:grid;place-items:center;line-height:1;pointer-events:none}" +
    ".frBadge{margin-left:auto;flex:none;font-style:normal;font-size:.68rem;font-weight:800;padding:2px 8px;border-radius:999px;background:var(--gold);color:#1a1300}" +
    /* the challenge card */
    "#frCard{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:9980;width:min(440px,calc(100% - 24px));background:var(--deck2);border:1px solid var(--goldline);border-radius:16px;padding:14px;display:grid;gap:10px;box-shadow:0 18px 50px rgba(0,0,0,.6);color:var(--ivory)}" +
    "#frCard p{margin:0;font-size:.94rem;line-height:1.45;overflow-wrap:anywhere}#frCard .row{gap:8px}#frCard .btn{min-height:40px}@media(max-width:720px){#frCard{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}";
  function css() { if (document.getElementById("frStyle")) return; var st = document.createElement("style"); st.id = "frStyle"; st.textContent = CSS; document.head.appendChild(st); }
  css();

  /* ------------------------------------------------------------------ my friends (one cached answer) ------------------------------------------------------------------ */
  var F = { data: undefined, err: "", at: 0, wait: null };
  function fetchFriends(force) {
    if (!signedIn()) return Promise.reject(new Error("Sign in to see your friends."));
    if (F.wait) return F.wait;
    if (!force && F.data && Date.now() - F.at < 30000) return Promise.resolve(F.data);
    F.wait = rpc("eduverse_friends").then(function (d) {
      F.wait = null; d = d || {};
      F.data = { me: d.me || null, max: Number(d.max) || MAXF, friends: Array.isArray(d.friends) ? d.friends : [], incoming: Array.isArray(d.incoming) ? d.incoming : [], outgoing: Array.isArray(d.outgoing) ? d.outgoing : [] };
      F.err = ""; F.at = Date.now(); INBOX.off = false;
      if (INBOX.requests !== F.data.incoming.length) { INBOX.requests = F.data.incoming.length; badges(); }
      return F.data;
    }, function (e) { F.wait = null; F.err = e.setup ? "setup" : (e.message || "Could not load your friends."); F.at = Date.now(); throw e; });
    return F.wait;
  }
  function list() {
    var a = F.data ? F.data.friends.slice() : [];
    a.then = function (ok, bad) { return fetchFriends(false).then(function (d) { return d.friends.slice(); }).then(ok, bad); };
    return a;
  }

  /* ------------------------------------------------------------------ #friends ------------------------------------------------------------------ */
  var PAGE = { el: null, msg: "", bad: false, busy: false };
  function onPage() { return !!(PAGE.el && PAGE.el.isConnected && EV.route && EV.route.name === "friends"); }
  function rowHTML(m, sub, acts, pres) {
    return '<div class="frRow" data-h="' + esc(m.handle) + '"><div class="frWho">' + miniHTML(m) + (pres ? '<small class="frPres">' + pres + "</small>" : sub ? "<small>" + esc(sub) + "</small>" : "") + '</div><div class="frActs">' + acts + "</div></div>";
  }
  /* what decides how the page looks, without the minutes: when only the minutes moved, the rows are patched in place */
  function shape(d) {
    function k(m) { return [m.handle, m.name, m.elo, m.games, statusOf(m)].join(":"); }
    return JSON.stringify([d.me && d.me.handle, d.max, byStatus(d.friends).map(k), d.incoming.map(k), d.outgoing.map(k)]);
  }
  function paint() {
    if (!onPage()) return;
    var el = PAGE.el, d = F.data;
    var h = '<div class="in page frPage"><div class="pageHead"><span class="eyebrow"><b>Play together</b></span><h1>Friends</h1><p class="sub">Add up to ' + MAXF + ' friends with their EduVerse ID. See their level and duel rating, and challenge them to a duel.</p></div>';
    if (!LV.hasSession()) { el.innerHTML = h + '<div class="empty"><b>Sign in to add friends</b><span>Friends use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>'; return; }
    if (F.err === "setup") { el.innerHTML = h + '<div class="empty" id="frSetup"><b>Friends are almost ready</b><span>The friends database step has not been finished yet. Please check back soon.</span><a class="btn gold sm" href="#squad">Study squads</a></div></div>'; return; }
    if (F.err && !d) { el.innerHTML = h + '<div class="empty"><b>Could not load your friends</b><span>' + esc(F.err) + '</span><button class="btn gold sm" type="button" id="frRetry">Try again</button></div></div>'; return; }
    if (!d) { el.innerHTML = h + '<div class="empty"><b>Loading your friends…</b></div></div>'; return; }
    var me = d.me || {}, max = d.max || MAXF, full = d.friends.length >= max, code = String(me.handle || "");
    h += '<div class="grid g2"><div class="card stack"><h3>My EduVerse ID</h3><p class="frNote">This is also your friend code. Give it or your link to a friend. They will see only your first name, your level and your duel record.</p>' +
      (code ? '<div class="sqCode" id="frCode" style="overflow-wrap:anywhere">' + esc(code) + '</div><div class="row"><button class="btn teal" type="button" id="frCopyCode">Copy ID</button><button class="btn" type="button" id="frCopyLink">Copy my link</button><button class="btn" type="button" id="frShare">Share</button></div>'
        : '<p class="frNote">Your code is being made. Reload the page in a moment.</p>') +
      '<div class="frMine"><button class="btn sm" type="button" id="frMyProfile">👤 My profile and online status</button></div></div>' +
      '<div class="card stack"><h3>Add a friend by code</h3>' +
      (full ? '<p class="frCap" id="frCap">You have ' + d.friends.length + " of " + max + " friends. That is the most you can have. Remove a friend to add a new one.</p>"
        : '<p class="frNote">Ask your friend for their 8-character EduVerse ID and type it here.</p>') +
      '<div class="sqForm"><label class="field" for="frAdd">Friend’s EduVerse ID<input id="frAdd" maxlength="12" placeholder="ABCD2345" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"' + (full ? " disabled" : "") + '></label><button class="btn gold" type="button" id="frSend"' + (full ? " disabled" : "") + ">Send request</button></div>" +
      '<p class="frMsg' + (PAGE.msg ? (PAGE.bad ? " frBad" : " frOk") : "") + '" id="frMsg" role="status" aria-live="polite">' + esc(PAGE.msg) + "</p></div></div>";
    if (d.incoming.length) h += '<div class="card stack" style="margin-top:14px" id="frIn"><div class="hd"><h3>Requests for you</h3><span class="pill gold">' + d.incoming.length + " new</span></div>" +
      (full ? '<p class="frNote">You are at ' + max + " friends, so you cannot accept more right now.</p>" : "") +
      d.incoming.map(function (m) { var nm = esc(nameOf(m)); return rowHTML(m, "Wants to be your friend", '<button class="btn gold sm" type="button" data-act="accept"' + (full ? " disabled" : "") + ' aria-label="Accept ' + nm + '">Accept</button><button class="btn ghost sm" type="button" data-act="decline" aria-label="Decline ' + nm + '">Decline</button>'); }).join("") + "</div>";
    if (d.outgoing.length) h += '<div class="card stack" style="margin-top:14px" id="frOut"><h3>Requests you sent</h3>' +
      d.outgoing.map(function (m) { return rowHTML(m, "Waiting for an answer", '<button class="btn ghost sm" type="button" data-act="cancel" aria-label="Cancel the request to ' + esc(nameOf(m)) + '">Cancel</button>'); }).join("") + "</div>";
    h += '<div class="card stack" style="margin-top:14px" id="frList"><div class="hd"><h3>My friends</h3><span class="pill' + (full ? " gold" : "") + '" id="frCount">' + d.friends.length + " of " + max + " friends</span></div>";
    if (!d.friends.length) h += '<p class="frNote">No friends yet. Send your code to a friend, or type theirs above.</p>';
    else h += byStatus(d.friends).map(function (m) {
      var nm = esc(nameOf(m));
      return rowHTML(m, seenText(m.last_seen_min), '<button class="btn teal sm" type="button" data-act="message" aria-label="Message ' + nm + '">💬 Message</button><button class="btn gold sm" type="button" data-act="challenge" aria-label="Challenge ' + nm + ' to a duel">⚔️ Challenge</button><button class="btn sm" type="button" data-act="profile" aria-label="Open the profile of ' + nm + '">Profile</button><button class="btn ghost sm" type="button" data-act="remove" aria-label="Remove ' + nm + ' from my friends">Remove</button>', presenceHTML(m, { friend: true }));
    }).join("");
    h += '</div><div class="row" style="margin-top:14px"><a class="btn sm" href="#ranks">🏆 Duel leaderboard</a>' + (EV.duel ? '<a class="btn sm" href="#duel">⚔️ 1v1 duel</a>' : "") + '</div>' +
      '<p class="frNote" style="margin-top:12px">Friends are for studying together. Never share your password or personal details with anyone.</p></div>';
    var act = document.activeElement, inside = !!(act && el.contains(act)), id = inside ? act.id : "", inp = $("#frAdd", el), val = inp ? inp.value : "";
    el.innerHTML = h; PAGE.shape = shape(d);
    inp = $("#frAdd", el); if (inp && val) inp.value = val;
    /* the keyboard stays where the student was: the same control, else the first button of the same card */
    var to = id ? document.getElementById(id) : null;
    if ((!to || to.disabled) && inside && PAGE.card) to = $("#" + PAGE.card + " button:not([disabled])", el) || $("#frAdd:not([disabled])", el) || $("#frCopyCode", el);
    if (to && !to.disabled) { try { to.focus({ preventScroll: true }); } catch (e) { } }
  }
  function say(t, bad) { PAGE.msg = t || ""; PAGE.bad = !!bad; var m = $("#frMsg", PAGE.el || document); if (m) { m.textContent = PAGE.msg; m.className = "frMsg" + (PAGE.msg ? (bad ? " frBad" : " frOk") : ""); } else if (t) EV.toast(t); }
  function loadPage(force) {
    fetchFriends(force).then(paint, paint);
  }
  /* once a minute, with the inbox check: read the friends' statuses again. If nothing but the minutes moved, only the
     small status lines are changed, so a button the student is about to tap does not move. */
  function refreshStatuses() {
    if (!onPage() || PAGE.busy || !F.data) return;
    fetchFriends(true).then(function (d) {
      if (!onPage() || PAGE.busy) return;
      if (shape(d) !== PAGE.shape) { paint(); return; }
      d.friends.forEach(function (m) {
        var row = PAGE.el.querySelector('#frList .frRow[data-h="' + cleanHandle(m.handle) + '"] .frPres'), h = presenceHTML(m, { friend: true });
        if (row && h && row.innerHTML !== h) row.innerHTML = h;
      });
    }, function () { });
  }
  function errText(e) { return e && e.setup ? "Friends are almost ready. The database step has not been finished yet." : ((e && e.message) || "Something went wrong"); }
  /* one server action at a time (a second tap sends nothing); then the list is read again */
  function act(start, okMsg) {
    if (PAGE.busy) return Promise.resolve(null); PAGE.busy = true;
    return start().then(function (r) {
      PAGE.busy = false; var m = typeof okMsg === "function" ? okMsg(r) : okMsg; if (m) say(m, false);
      return fetchFriends(true).then(function () { paint(); return r; }, function () { paint(); return r; });
    }, function (e) { PAGE.busy = false; say(errText(e), true); return null; });
  }
  function sendRequest(raw) {
    var code = cleanHandle(raw), me = F.data && F.data.me;
    if (code.length !== 8) { say("An EduVerse ID has 8 letters and numbers. Check it and try again.", true); return; }
    if (me && code === me.handle) { say("That is your own code. Type your friend's code.", true); return; }
    act(function () { return rpc("eduverse_friend_request", { p_handle: code }); }, function (r) {
      var inp = $("#frAdd", PAGE.el); if (inp) inp.value = "";
      PAGE.card = "";
      return r && r.state === "friend" ? "🤝 You are now friends!" : "Request sent. Your friend will see it on their Friends page.";
    });
  }
  function onClick(e) {
    var t = e.target; if (!onPage()) return;
    if (t.closest("#frRetry")) { F.err = ""; paint(); loadPage(true); return; }
    var d = F.data, me = d && d.me;
    if (t.closest("#frCopyCode") && me) { copyText(me.handle, "ID copied. Send it to your friend."); return; }
    if (t.closest("#frCopyLink") && me) { copyText(linkOf(me.handle), "Link copied. Send it to your friend."); return; }
    if (t.closest("#frShare") && me) {
      var url = linkOf(me.handle), txt = "Add me as a friend on EduVerse. My EduVerse ID is " + me.handle + ".";
      if (navigator.share) navigator.share({ title: "EduVerse friends", text: txt, url: url }).catch(function () { });
      else copyText(txt + " " + url, "Invite copied. Paste it to your friend.");
      return;
    }
    if (t.closest("#frSend")) { sendRequest($("#frAdd", PAGE.el).value); return; }
    if (t.closest("#frMyProfile")) { openProfile(""); return; }
    var b = t.closest("[data-act]"), row = b && b.closest("[data-h]"); if (!b || !row || b.disabled) return;
    var hd = row.getAttribute("data-h"), a = b.getAttribute("data-act"), box = b.closest(".card"); PAGE.card = box && box.id ? box.id : "";
    if (a === "profile") { openProfile(hd); return; }
    if (a === "message") { message(hd); return; }
    if (a === "challenge") { challenge(hd); return; }
    if (a === "accept") { act(function () { return rpc("eduverse_friend_respond", { p_handle: hd, p_accept: true }); }, "🤝 You are now friends!"); return; }
    if (a === "decline") { act(function () { return rpc("eduverse_friend_respond", { p_handle: hd, p_accept: false }); }, "Request declined."); return; }
    if (a === "cancel") { act(function () { return rpc("eduverse_friend_remove", { p_handle: hd }); }, "Request cancelled."); return; }
    if (a === "remove") {
      if (!b.dataset.sure) { b.dataset.sure = "1"; var was = b.textContent; b.textContent = "Tap again to remove"; setTimeout(function () { if (b.isConnected) { b.textContent = was; delete b.dataset.sure; } }, 4000); return; }
      act(function () { return rpc("eduverse_friend_remove", { p_handle: hd }); }, "Removed from your friends.");
    }
  }
  V.friends = function (el) {
    css();
    if (PAGE.el !== el) { PAGE.el = el; }
    if (!el.__frWired) { el.__frWired = 1; el.addEventListener("click", onClick); el.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && e.target.id === "frAdd" && onPage()) { e.preventDefault(); sendRequest(e.target.value); } }); }
    PAGE.msg = ""; paint();
    if (LV.hasSession()) loadPage(Date.now() - F.at > 1500);     /* opening the page asks the server again (a redraw just after does not) */
  };
  /* a friend link: the Friends page with that player's profile on top */
  V.friendlink = function (el, r) {
    var h = cleanHandle(r && r.handle);
    try { history.replaceState(history.state, "", "#friends"); } catch (e) { }
    if (r) { r.name = "friends"; delete r.handle; }
    V.friends(el, r);
    if (h && LV.hasSession()) setTimeout(function () { openProfile(h); }, 0);
  };

  /* ------------------------------------------------------------------ profile chip ------------------------------------------------------------------ */
  function miniHTML(m) {
    css(); m = m || {};
    var nm = nameOf(m), h = cleanHandle(m.handle), st = statusOf(m);
    var inner = '<span class="pfDot" aria-hidden="true">' + esc(nm.charAt(0).toUpperCase()) + '</span><span class="pfTx"><b>' + esc(nm) + "</b><small>" + esc(miniLine(m)) + "</small></span>" +
      (st ? dotHTML(st) + '<span class="sr"> · ' + PRES[st] + "</span>" : "");
    return h ? '<button type="button" class="pfChip" data-profile="' + esc(h) + '" title="Open profile"' + (st ? ' data-status="' + st + '"' : "") + ">" + inner + "</button>" : '<span class="pfChip"' + (st ? ' data-status="' + st + '"' : "") + ">" + inner + "</span>";
  }
  document.addEventListener("click", function (e) {
    var c = e.target && e.target.closest && e.target.closest("[data-profile]"); if (!c) return;
    e.preventDefault(); openProfile(c.getAttribute("data-profile"));
  });

  /* ------------------------------------------------------------------ profile window ------------------------------------------------------------------ */
  var PF = null, LADDER = { total: null, at: 0 };
  function ladderTotal() {
    if (LADDER.total !== null && Date.now() - LADDER.at < 120000) return Promise.resolve(LADDER.total);
    return rpc("eduverse_duel_top", { p_scope: "general", p_limit: 1 }).then(function (r) { LADDER.total = r && r.total >= 0 ? Number(r.total) : null; LADDER.at = Date.now(); return LADDER.total; }, function () { return null; });
  }
  function openProfile(handle, mode) {
    handle = cleanHandle(handle);                 /* no handle = my own profile */
    css(); closeProfile(true);
    if (!signedIn()) { EV.toast("Sign in to see profiles."); return; }
    var root = document.createElement("div"); root.id = "pfRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Player profile");
    root.innerHTML = '<div class="pfBox" tabindex="-1"><button class="pfX" type="button" id="pfX" aria-label="Close profile">✕</button><div id="pfBody"></div><p class="frMsg" id="pfMsg" role="status" aria-live="polite"></p></div>';
    PF = { root: root, handle: handle, card: null, err: "", mode: mode === "challenge" ? "challenge" : "card", busy: false, back: document.activeElement, total: LADDER.total, ref: "", n: 7, note: "", bad: false };
    document.body.appendChild(root); document.body.classList.add("pfOpen");
    root.addEventListener("click", pfClick);
    root.addEventListener("change", pfChange);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); closeProfile(); return; }
      if (e.key !== "Tab") return;
      var f = [].slice.call(root.querySelectorAll("button,select,a[href],input")).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === a || !root.contains(document.activeElement) || document.activeElement === $(".pfBox", root))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    pfPaint();
    try { $(".pfBox", root).focus({ preventScroll: true }); } catch (e) { }
    pfLoad();
  }
  function pfLoad() {
    var p = PF; if (!p) return;
    rpc("eduverse_profile_card", { p_handle: p.handle || null }).then(function (c) {
      if (PF !== p) return;
      if (!c || !c.handle) { p.err = "That player was not found."; pfPaint(); return; }
      p.card = c; p.err = ""; pfPaint();
      if (c.rank) ladderTotal().then(function (t) { if (PF === p && t !== p.total) { p.total = t; pfPaint(); } });
    }, function (e) { if (PF !== p) return; p.err = e.setup ? "setup" : (e.message || "Could not load this profile."); pfPaint(); });
  }
  function closeProfile(quiet) {
    var p = PF; if (!p) return; PF = null;
    if (p.root.parentNode) p.root.parentNode.removeChild(p.root);
    document.body.classList.remove("pfOpen");
    if (!quiet && p.back && p.back.isConnected) { try { p.back.focus({ preventScroll: true }); } catch (e) { } }
  }
  function stat(label, big, small, gold) { return '<div class="pfStat' + (gold ? " pfGold" : "") + '"><span>' + label + "</span><b>" + big + "</b><small>" + (small || "&nbsp;") + "</small></div>"; }
  function pfActsHTML(c) {
    var nm = esc(nameOf(c)), st = c.is_me ? "me" : (c.friend || "none");
    if (st === "me") return '<span class="pill gold">This is you</span><button class="btn sm" type="button" data-pf="copy">Copy my friend link</button><a class="btn sm gold" href="#frames" data-pf="go">All frames</a><a class="btn sm" href="#friends" data-pf="go">My friends</a>';
    if (st === "friend") return '<span class="pill ok" id="pfState">Friends ✓</span><button class="btn teal" type="button" data-pf="message">💬 Message</button><button class="btn gold" type="button" data-pf="challenge">⚔️ Challenge to a duel</button><button class="btn ghost sm" type="button" data-pf="remove">Remove friend</button>';
    if (st === "sent") return '<button class="btn" type="button" id="pfState" disabled>Request sent</button><button class="btn ghost sm" type="button" data-pf="cancel">Cancel request</button>';
    if (st === "received") return '<span class="pill gold" id="pfState">' + nm + ' wants to be your friend</span><button class="btn gold" type="button" data-pf="accept">Accept</button><button class="btn ghost sm" type="button" data-pf="decline">Decline</button>';
    return '<button class="btn gold" type="button" data-pf="add" id="pfState">🤝 Add friend</button>';
  }
  /* the large status line under the name. My own profile says what other students see. */
  function pfPresHTML(c) {
    if (!statusOf(c)) return "";
    if (c.is_me && c.show_status === false) return '<div id="pfPres" data-status="hidden"><span class="pfPres pfPresBig pfPres-offline">' + dotHTML("offline") + '<span class="pfPresW">Status hidden</span><span class="pfPresX"> · others see you as Offline</span></span></div>';
    return '<div id="pfPres" data-status="' + statusOf(c) + '">' + presenceHTML(c, { big: true, friend: c.friend === "friend" }) + "</div>";
  }
  /* my own switch, with one plain sentence about who sees what */
  function pfShowHTML(c) {
    if (!c.is_me || typeof c.show_status !== "boolean") return "";
    return '<div class="pfShowBox" id="pfShowBox"><label class="pfSw" for="pfShow"><input type="checkbox" role="switch" id="pfShow" aria-describedby="pfShowNote"' + (c.show_status ? " checked" : "") + '><span class="pfSwT" aria-hidden="true"></span><span>Show when I am online</span></label>' +
      '<p class="frNote" id="pfShowNote">' + (c.show_status ? "Other students see Online, In a duel, Away or Offline next to your name. Only your friends see how long ago you were last here."
        : "Your status is hidden. Everyone, your friends too, sees you as Offline. You can still see other students' status.") + "</p></div>";
  }
  function pfChange(e) {
    var p = PF, t = e.target; if (!p || !t || t.id !== "pfShow" || !p.card) return;
    var want = !!t.checked;
    if (p.busy) { t.checked = !want; return; }
    p.busy = true; pfSay("");
    rpc("eduverse_presence_set", { p_show: want }).then(function (r) {
      p.busy = false; if (PF !== p || !p.card) return;
      p.card.show_status = r && typeof r.show_status === "boolean" ? r.show_status : want;
      p.card.status = r && statusWord(r.status) ? r.status : (p.card.show_status ? "online" : "offline");
      pfPaint(); pfSay(p.card.show_status ? "Your status is showing again." : "Your status is hidden now. Everyone sees you as Offline.", false);
      var again = $("#pfShow", p.root); if (again) try { again.focus({ preventScroll: true }); } catch (x) { }
    }, function (er) {
      p.busy = false; if (PF !== p) return;
      t.checked = !want; pfSay(er && er.setup ? "This switch is almost ready. The database step has not been finished yet." : errText(er), true);
    });
  }
  function pfPaint() {
    var p = PF; if (!p) return; var body = $("#pfBody", p.root), msg = $("#pfMsg", p.root), c = p.card, h;
    if (p.err === "setup") h = '<div class="pfTop"><div><h2 id="pfName">Profiles are almost ready</h2><p>The database step has not been finished yet. Please check back soon.</p></div></div>';
    else if (p.err) h = '<div class="pfTop"><div><h2 id="pfName">Profile</h2><p>' + esc(p.err) + '</p></div></div><div class="pfActs"><button class="btn sm" type="button" data-pf="retry">Try again</button></div>';
    else if (!c) h = '<div class="pfTop"><div><h2 id="pfName">Profile</h2><p>Loading…</p></div></div>';
    else if (p.mode === "challenge") {
      var list = decks(); if (!p.ref && list.length) { var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(function (o) { return o && list.indexOf(o) >= 0; })[0]; p.ref = (rec || list[0]).ref; }
      h = '<div class="pfTop"><div class="pfAv" aria-hidden="true">⚔️</div><div><h2 id="pfName">Challenge ' + esc(nameOf(c)) + '</h2><p>Pick a subject. You both get the same questions at the same time.</p></div></div>' +
        (list.length ? '<label class="field" for="pfRef">Subject<select id="pfRef">' + list.map(function (o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === p.ref ? " selected" : "") + ">" + esc(subjName(o)) + "</option>"; }).join("") + "</select></label>" +
          '<label class="field" for="pfN">Questions<select id="pfN">' + COUNTS.map(function (n) { return '<option value="' + n + '"' + (n === p.n ? " selected" : "") + ">" + n + " questions</option>"; }).join("") + "</select></label>" +
          '<div class="pfActs"><button class="btn gold" type="button" data-pf="send">Send the challenge</button><button class="btn ghost" type="button" data-pf="back">Back</button></div>'
          : '<p class="frNote">The flashcards are still loading. Try again in a moment.</p><div class="pfActs"><button class="btn ghost" type="button" data-pf="back">Back</button></div>') +
        '<p class="frNote">' + esc(nameOf(c)) + " gets an invitation that waits for 10 minutes. A duel with a friend is a friendly game: it never changes your rating.</p>";
    } else {
      var lp = EV.levelProgress(Number(c.xp) || 0), g = Number(c.games) || 0, j = joinedText(c.joined);
      var pos = c.rank ? "#" + num(c.rank) + (p.total ? " of " + num(p.total) : "") : (g ? "Not on the ladder yet" : "No ranked duels yet");
      h = '<div class="pfTop"><div class="pfAv" aria-hidden="true"' + (c.is_me ? ' data-fm="1"' : ' data-fh="' + esc(c.handle) + '"') + ">" + esc(nameOf(c).charAt(0).toUpperCase()) + '</div><div><h2 id="pfName">' + esc(nameOf(c)) + '</h2><p>Level ' + lp.l + " · " + num(c.xp) + " XP" + (j ? " · Member since " + esc(j) : "") + "</p>" + pfPresHTML(c) + "</div></div>" +
        '<div class="pfStats">' + stat("Duel rating", num(c.elo || 1000), '<span id="pfPos">' + pos + "</span>", true) +
        stat("Ranked duels", num(g), '<span id="pfWLD">' + num(c.wins) + " won · " + num(c.losses) + " lost · " + num(c.draws) + " drawn</span>") +
        stat("Win streak", num(c.streak), Number(c.streak) === 1 ? "win in a row" : "wins in a row") +
        stat("Best rating", num(c.peak || c.elo || 1000), "the highest so far") + "</div>";
      var tops = (Array.isArray(c.top_subjects) ? c.top_subjects : []).slice(0, 3);
      h += "<h3>Top subjects</h3>" + (tops.length ? '<div class="stack" id="pfTops" style="gap:6px">' + tops.map(function (s) { var gg = Number(s.games) || 0; return '<div class="pfSub"><span>' + esc(subjName(EV.BYREF[s.ref]) === "A subject" ? String(s.ref || "A subject") : subjName(EV.BYREF[s.ref])) + "</span><span>Rating " + num(s.elo) + " · " + gg + " game" + (gg === 1 ? "" : "s") + "</span></div>"; }).join("") + "</div>"
        : '<p class="frNote" id="pfTops">No ranked subject duels yet.</p>');
      h += (c.is_me && window.EVFrames ? '<h3>Your frame</h3><div id="pfFrames"></div>' : "") + pfShowHTML(c) + '<div class="pfActs" id="pfActs">' + pfActsHTML(c) + "</div>";
    }
    body.innerHTML = h;
    var fp = $("#pfFrames", p.root); if (fp) window.EVFrames.picker(fp);
    if (msg) { msg.textContent = p.note || ""; msg.className = "frMsg" + (p.note ? (p.bad ? " frBad" : " frOk") : ""); }
  }
  function pfSay(t, bad) { if (!PF) { if (t) EV.toast(t); return; } PF.note = t || ""; PF.bad = !!bad; var m = $("#pfMsg", PF.root); if (m) { m.textContent = PF.note; m.className = "frMsg" + (PF.note ? (bad ? " frBad" : " frOk") : ""); } }
  /* a friendship action from the profile: the card is read again afterwards, and the Friends page too if it is open */
  function pfDo(p, start, okMsg) {
    if (p.busy) return; p.busy = true; pfSay("");
    start().then(function (r) {
      p.busy = false; F.at = 0;
      if (onPage()) loadPage(true); else fetchFriends(true).catch(function () { });
      if (PF !== p) return;
      pfSay(typeof okMsg === "function" ? okMsg(r) : okMsg, false);
      rpc("eduverse_profile_card", { p_handle: p.handle || null }).then(function (c) { if (PF === p && c && c.handle) { p.card = c; pfPaint(); var s = $("#pfActs button:not([disabled])", p.root) || $(".pfBox", p.root); if (s) try { s.focus({ preventScroll: true }); } catch (e) { } } }, function () { });
    }, function (e) { p.busy = false; if (PF === p) pfSay(errText(e), true); });
  }
  function pfClick(e) {
    var p = PF, t = e.target; if (!p) return;
    if (t === p.root || t.closest("#pfX")) { closeProfile(); return; }
    var b = t.closest("[data-pf]"); if (!b || b.disabled) return;
    var a = b.getAttribute("data-pf"), c = p.card, hd = c ? c.handle : p.handle;
    if (a === "retry") { p.err = ""; pfPaint(); pfLoad(); return; }
    if (a === "go") { closeProfile(true); return; }
    if (a === "message") { closeProfile(true); message(hd); return; }
    if (a === "copy" && c) { copyText(linkOf(c.handle), "Link copied. Send it to your friend."); return; }
    if (a === "add") { pfDo(p, function () { return rpc("eduverse_friend_request", { p_handle: hd }); }, function (r) { return r && r.state === "friend" ? "🤝 You are now friends!" : "Request sent."; }); return; }
    if (a === "accept") { pfDo(p, function () { return rpc("eduverse_friend_respond", { p_handle: hd, p_accept: true }); }, "🤝 You are now friends!"); return; }
    if (a === "decline") { pfDo(p, function () { return rpc("eduverse_friend_respond", { p_handle: hd, p_accept: false }); }, "Request declined."); return; }
    if (a === "cancel") { pfDo(p, function () { return rpc("eduverse_friend_remove", { p_handle: hd }); }, "Request cancelled."); return; }
    if (a === "remove") {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; setTimeout(function () { if (b.isConnected) { b.textContent = "Remove friend"; delete b.dataset.sure; } }, 4000); return; }
      pfDo(p, function () { return rpc("eduverse_friend_remove", { p_handle: hd }); }, "Removed from your friends."); return;
    }
    if (a === "challenge") {
      if (!canDuel()) { noDuel(); return; }
      p.mode = "challenge"; p.note = ""; pfPaint(); var s = $("#pfRef", p.root); if (s) try { s.focus(); } catch (x) { } return;
    }
    if (a === "back") { p.mode = "card"; p.note = ""; pfPaint(); return; }
    if (a === "send") { sendChallenge(p); return; }
  }
  function sendChallenge(p) {
    if (p.busy || !p.card) return;
    var rs = $("#pfRef", p.root), ns = $("#pfN", p.root), ref = rs ? rs.value : p.ref, n = ns ? +ns.value : p.n, o = EV.BYREF[ref], nm = nameOf(p.card);
    if (!o) { pfSay("Pick a subject first.", true); return; }
    p.ref = ref; p.n = n;
    if (!canDuel()) { noDuel(); return; }
    p.busy = true; pfSay("Making the duel…");
    var made;
    try { made = Promise.resolve(EV.duel.friendDuel(ref, n)); } catch (x) { made = Promise.reject(x); }
    made.then(function (code) {
      code = String(code || "").toUpperCase();
      if (!/^[A-Z0-9]{4,12}$/.test(code)) throw new Error("The duel could not be made. Please try again.");
      return rpc("eduverse_friend_challenge", { p_handle: p.card.handle, p_code: code }).then(function () {
        p.busy = false; if (PF === p) closeProfile(true);
        EV.toast("⚔️ Challenge sent to " + nm + ". Wait for them in the lobby."); EV.go("duel-" + code);
      }, function (e) {
        /* the duel exists, only the invitation failed: the lobby link still works */
        p.busy = false; if (PF !== p) { EV.toast(errText(e)); return; }
        pfSay(errText(e) + " Your duel is ready all the same: open it and send " + nm + " the link.", true);
        var acts = $(".pfActs", p.root); if (acts && !$("#pfLobby", acts)) acts.insertAdjacentHTML("afterbegin", '<a class="btn teal" id="pfLobby" href="#duel-' + esc(code) + '" data-pf="go">Open the duel lobby</a>');
      });
    }).catch(function (e) { p.busy = false; if (PF === p) pfSay(e && e.setup ? "Duels are almost ready. The database step has not been finished yet." : ((e && e.message) || "The duel could not be made. Please try again."), true); });
  }
  function message(handle) { if (EV.squadChat) EV.squadChat.open({ tab: "friends", handle: handle }); }
  function canDuel() { return !!(EV.duel && typeof EV.duel.friendDuel === "function"); }
  function noDuel() { closeProfile(true); EV.toast("Make a duel and send the link to your friend."); EV.go("duel"); }
  function challenge(handle) { if (!canDuel()) { noDuel(); return; } openProfile(handle, "challenge"); }

  /* ------------------------------------------------------------------ inbox: requests badge and the challenge card ------------------------------------------------------------------ */
  var INBOX = { requests: 0, challenges: [], at: 0, off: false, busy: false, card: null, timer: 0, watch: 0 };
  function dismissed() { try { var a = JSON.parse(sessionStorage.getItem("ev_fr_seen") || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function dismiss(code) { var a = dismissed(); if (a.indexOf(code) < 0) a.push(code); try { sessionStorage.setItem("ev_fr_seen", JSON.stringify(a.slice(-40))); } catch (e) { } }
  /* true while a challenge card must stay away: a duel, a mock, a Talk quiz, a squad challenge, a test, a Live Lesson or the tour */
  function busy() {
    var r = EV.route || {}, b = document.body;
    if (!signedIn()) return true;
    if (document.getElementById("duRoot") || b.classList.contains("duOpen") || /^duel./.test(String(r.name || ""))) return true;
    try { if (EV.duel && typeof EV.duel.busy === "function" && EV.duel.busy()) return true; } catch (e) { }
    if (EV.mockRunning || b.classList.contains("inMock") || r.name === "kitmock" || r.name === "tplay") return true;
    var tq = document.getElementById("tqRoot"); if (EV.talkQuizOpen || (tq && !tq.hidden)) return true;
    if (document.getElementById("chRoot") || document.getElementById("knovoLiveModal")) return true;
    try { if (EV.tour && EV.tour.state && EV.tour.state().open) return true; } catch (e) { }
    return false;
  }
  function hideCard() { var c = document.getElementById("frCard"); if (c) c.remove(); INBOX.card = null; }
  function nextChallenge() {
    var gone = dismissed(), now = Date.now();
    return INBOX.challenges.filter(function (c) { return c && c.code && gone.indexOf(c.code) < 0 && !(c.at && now - new Date(c.at).getTime() > 10 * 60000); })[0] || null;
  }
  /* show, keep or take away the one challenge card */
  function card() {
    var cur = INBOX.card, stop = busy();
    if (cur) {
      var still = INBOX.challenges.some(function (c) { return c.code === cur.code; }) && nextChallenge() && dismissed().indexOf(cur.code) < 0 && !(cur.at && Date.now() - new Date(cur.at).getTime() > 10 * 60000);
      if (stop || !still) { hideCard(); cur = null; }
    }
    var want = !cur && !stop ? nextChallenge() : null;
    if (want) {
      css();
      var el = document.createElement("div"); el.id = "frCard"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Duel challenge");
      el.innerHTML = '<p role="status" aria-live="polite">⚔️ <b>' + esc(nameOf(want)) + "</b> challenged you to a duel" + (want.title ? ": <b>" + esc(want.title) + "</b>" : "") + '.</p><div class="row"><a class="btn gold" id="frJoin" href="#duel-' + esc(want.code) + '">Join</a><button class="btn ghost" type="button" id="frLater">Not now</button></div>';
      el.addEventListener("click", function (e) {
        if (e.target.closest("#frJoin")) { dismiss(want.code); hideCard(); return; }       /* the link opens the duel */
        if (e.target.closest("#frLater")) { dismiss(want.code); hideCard(); card(); }
      });
      var old = document.getElementById("frCard"); if (old) old.remove();
      document.body.appendChild(el); INBOX.card = want;
    }
    clearInterval(INBOX.watch); INBOX.watch = 0;
    if (INBOX.card || nextChallenge()) INBOX.watch = setInterval(card, 2000);   /* a duel or a mock may start or end while a challenge waits */
  }
  function badges() {
    var n = INBOX.requests, btn = document.getElementById("menuBtn"), dot = document.getElementById("frMenuDot");
    if (btn) {
      if (n > 0 && signedIn()) { if (!dot) { dot = document.createElement("i"); dot.id = "frMenuDot"; dot.className = "frDot"; dot.setAttribute("aria-hidden", "true"); btn.appendChild(dot); } dot.textContent = n > 9 ? "9+" : String(n); }
      else if (dot) dot.remove();
    }
    var a = document.querySelector('#drawer .dGrid a[href="#friends"]');
    if (a) {
      var bd = a.querySelector(".frBadge");
      if (n > 0) { if (!bd) { bd = document.createElement("i"); bd.className = "frBadge"; a.appendChild(bd); } bd.innerHTML = (n > 9 ? "9+" : n) + '<span class="sr"> new friend request' + (n === 1 ? "" : "s") + "</span>"; }
      else if (bd) bd.remove();
    }
    try { document.dispatchEvent(new CustomEvent("ev-friends", { detail: inbox() })); } catch (e) { }
  }
  function inbox() { return { requests: INBOX.requests, challenges: INBOX.challenges.length }; }
  function poll() {
    if (INBOX.busy || INBOX.off || document.hidden || !signedIn()) return Promise.resolve(inbox());
    INBOX.busy = true;
    return rpc("eduverse_friend_inbox").then(function (r) {
      INBOX.busy = false; INBOX.at = Date.now(); r = r || {};
      var was = INBOX.requests; INBOX.requests = Math.max(0, Number(r.requests) || 0); INBOX.challenges = Array.isArray(r.challenges) ? r.challenges : [];
      badges(); card();
      if (INBOX.requests !== was && onPage() && !PAGE.busy) loadPage(true);     /* a new request arrived while the Friends page is open */
      else if (onPage() && !PAGE.busy && F.data && Date.now() - F.at > 20000) refreshStatuses();   /* the same once-a-minute rhythm reads the statuses again */
      return inbox();
    }, function (e) { INBOX.busy = false; INBOX.at = Date.now(); if (e.setup) INBOX.off = true; return inbox(); });   /* not set up yet: stop asking until the page is loaded again */
  }
  function tick() { if (!document.hidden && signedIn() && Date.now() - INBOX.at >= POLL - 2000) poll(); }
  INBOX.timer = setInterval(tick, 15000);
  setTimeout(tick, 2500);
  document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (Date.now() - INBOX.at > 30000) poll(); else card(); });
  window.addEventListener("hashchange", function () { setTimeout(function () { if (!signedIn()) { INBOX.requests = 0; INBOX.challenges = []; INBOX.at = 0; F.data = undefined; F.at = 0; hideCard(); badges(); return; } card(); if (!INBOX.at) tick(); }, 0); });
  var drawer0 = EV.renderDrawer;
  if (typeof drawer0 === "function") EV.renderDrawer = function () { var out = drawer0.apply(this, arguments); try { badges(); } catch (e) { } return out; };

  /* ------------------------------------------------------------------ routes, back button ------------------------------------------------------------------ */
  var parse0 = EV.parse;
  EV.parse = function () {
    var h = (location.hash || "").slice(1), m;
    if (h === "friends") return { name: "friends" };
    if ((m = /^friend-([A-Za-z0-9]{1,16})$/.exec(h))) return { name: "friendlink", handle: m[1].toUpperCase() };
    return parse0.apply(this, arguments);
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments), n = EV.route && EV.route.name; if (n === "friends" || n === "friendlink") c.label = "Friends"; return c; };
  if (EV.backnav) {
    var up = function () { return { to: "#dashboard", label: "Dashboard" }; };
    EV.backnav.parent("friends", up); EV.backnav.parent("friendlink", up);
    EV.backnav.title("friends", function () { return "Friends"; }); EV.backnav.title("friendlink", function () { return "Friends"; });
    EV.backnav.key("friendlink", function () { return "friends"; });
    EV.backnav.overlay({ id: "profile", isOpen: function () { return !!PF; }, close: function () { closeProfile(); } });
  }

  EV.profile = { open: function (handle) { openProfile(handle); }, close: function () { closeProfile(); }, miniHTML: miniHTML, presenceHTML: presenceHTML, dotHTML: dotHTML, statusWord: statusWord, state: function () { return PF; } };
  EV.friends = {
    open: function () { EV.go("friends"); }, list: list, challenge: challenge, inbox: inbox, busy: busy,
    refresh: function () { return fetchFriends(true); }, check: function () { INBOX.at = 0; INBOX.off = false; return poll(); }, MAX: MAXF
  };
})();
