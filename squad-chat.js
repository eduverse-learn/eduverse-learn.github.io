/* EduVerse · squad-chat.js: the chat of a study squad (the "Squad chat" section of #squad). Needs server-changes/squad-chat.sql.
   Members only, text only. Every safety rule (words, contact details, speed, reports, blocks) is enforced by the server;
   this file only shows what it says. New messages are asked for every few seconds while the chat is on the screen.
   The box is made once per squad and moved back into the page when the squad page is drawn again, so a half-typed
   message is never lost. The "Squads" menu entry shows how many messages are unread.
   Public: window.EV.squadChat { mount(box, squadName), forget }. */
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var esc = EV.esc, MAX = 300, FAST = 4000, SLOW = 15000;
var C = null;                                   /* the open chat: {squad, who, node, msgs, more, owner, muted, blocked, timer, quiet, state} */

function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
  });
}
function who() { var p = EV.ST && EV.ST.profile; return String((p && (p.email || p.name)) || ""); }
function when(iso) {
  var d = new Date(iso), same = d.toDateString() === new Date().toDateString();
  try { return same ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }); } catch (e) { return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); }
}
var GONE = { self: "Message deleted", owner: "Removed by the squad owner", admin: "Removed by EduVerse", reports: "Hidden after reports" };

function css() {
  if (document.getElementById("scCss")) return;
  var s = document.createElement("style"); s.id = "scCss";
  s.textContent =
    ".scBox{display:grid;gap:10px}.scRules{margin:0;font-size:.82rem;color:#b9c0c8;line-height:1.5}" +
    ".scList{height:min(52vh,440px);min-height:240px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding:14px 10px;border-radius:14px;border:1px solid var(--rim2);background:rgba(3,4,5,.4)}" +
    ".scList>:first-child{margin-top:auto}.scNone{margin:auto;color:#a9b0b8;text-align:center;font-size:.9rem}.scOlder{align-self:center}" +
    ".scMsg{display:flex;gap:12px;align-items:flex-end;max-width:88%}.scMsg.me{align-self:flex-end;flex-direction:row-reverse}" +
    ".scAv{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--goldsoft);color:var(--gold);font-weight:800;font-size:.8rem;margin:0 4px 6px}" +
    ".scBub{min-width:0;padding:8px 12px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2)}.scMsg.me .scBub{background:var(--goldsoft);border-color:var(--goldline)}" +
    ".scTop{display:flex;gap:8px;align-items:center;font-size:.74rem;color:#a9b0b8}.scTop b{color:var(--ivory);font-size:.8rem}.scTop time{white-space:nowrap}" +
    ".scText{margin:2px 0 0;overflow-wrap:anywhere;line-height:1.45;white-space:pre-wrap}.scText.gone{font-style:italic;color:#a9b0b8}" +
    ".scDots{margin-left:auto;min-width:32px;min-height:28px;border:0;border-radius:8px;background:none;color:#a9b0b8;cursor:pointer;font-size:1rem}.scDots:hover,.scDots[aria-expanded=true]{background:var(--rim)}" +
    ".scActs{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.scActs .btn{min-height:36px}" +
    ".scForm{display:flex;gap:8px}.scForm input{flex:1;min-width:0}.scForm .btn{min-height:46px}@media(max-width:820px){.scForm{padding-right:46px}}" +          /* clear of the floating calculator */
    ".scFoot{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;font-size:.8rem;color:#a9b0b8;min-height:1.4em}.scFoot .bad{color:var(--bad)}" +
    "@media(max-width:520px){.scMsg{max-width:96%}}";
  document.head.appendChild(s);
}

/* ------------------------------------------------------------------ drawing ------------------------------------------------------------------ */
function avatar(m) {
  var F = window.EVFrames, art = F && m.frame && F.info(m.frame) ? F.art(m.frame) : "";
  return '<span class="scAv' + (art ? " efHost" : "") + '" aria-hidden="true">' + esc(String(m.name || "S").charAt(0).toUpperCase()) + art + "</span>";
}
function msgHTML(m) {
  var open = C.open === m.id, text, acts = "", can = !m.gone && !m.reported;
  text = m.gone ? '<p class="scText gone">' + (GONE[m.gone] || "Message removed") + "</p>" : m.reported ? '<p class="scText gone">You reported this message</p>' : '<p class="scText">' + esc(m.text) + "</p>";
  if (open) {
    if (can && (m.mine || C.owner)) acts += '<button type="button" class="btn sm" data-sc="delete">Delete</button>';
    if (!m.mine) {
      if (can) acts += '<button type="button" class="btn sm" data-sc="report">Report</button>';
      acts += '<button type="button" class="btn sm" data-sc="mute">Mute ' + esc(m.name) + "</button>";
    }
    acts = '<div class="scActs">' + acts + "</div>";
  }
  var menu = (m.mine && !can) ? "" : '<button type="button" class="scDots" data-sc="menu" aria-label="Options for this message" aria-expanded="' + open + '">⋯</button>';
  return '<div class="scMsg' + (m.mine ? " me" : "") + '" data-id="' + Number(m.id) + '">' + (m.mine ? "" : avatar(m)) + '<div class="scBub"><div class="scTop"><b>' + (m.mine ? "You" : esc(m.name)) + (m.owner ? " 👑" : "") + "</b><time>" + esc(when(m.at)) + "</time>" + menu + "</div>" + text + acts + "</div></div>";
}
function $(s) { return C.node.querySelector(s); }
function atEnd() { var l = $(".scList"); return l.scrollHeight - l.scrollTop - l.clientHeight < 60; }
/* stick: keep the newest message in view (only when the student was already there, or has just sent one) */
function paint(stick) {
  var l = $(".scList"), down = stick || atEnd(), was = l.scrollTop, h = "";
  if (C.state === "setup") h = '<p class="scNone">Squad chat is almost ready. Please check back soon.</p>';
  else if (C.state === "load") h = '<p class="scNone">Loading…</p>';
  else if (C.state === "error" && !C.msgs.length) h = '<p class="scNone">Could not load the chat.<br><button type="button" class="btn sm" data-sc="retry">Try again</button></p>';
  else if (!C.msgs.length) h = '<p class="scNone">No messages yet. Say hello to your squad 👋</p>';
  else h = (C.more ? '<button type="button" class="btn sm scOlder" data-sc="older">Show older</button>' : "") + C.msgs.map(msgHTML).join("");
  l.innerHTML = h;
  l.scrollTop = down ? l.scrollHeight : was;
  var form = $(".scForm"), off = C.blocked || C.state === "setup";
  form.querySelector("input").disabled = off; form.querySelector("button").disabled = off || C.sending;
  $("#scMuted").innerHTML = C.blocked ? '<span class="bad">EduVerse turned chat off for your account.</span>' : C.muted ? "You muted " + C.muted + (C.muted === 1 ? " person" : " people") + ' · <button type="button" class="lnk" data-sc="unmute">Unmute all</button>' : "";
}
function say(text, bad) { var m = C && $("#scSay"); if (m) { m.textContent = text || ""; m.className = bad ? "bad" : ""; } }

/* ------------------------------------------------------------------ the server ------------------------------------------------------------------ */
function seen() {
  if (!C.node.isConnected || document.hidden) return false;
  var r = C.node.getBoundingClientRect(); return r.bottom > 80 && r.top < window.innerHeight - 80;
}
function merge(list) {
  var have = {}; C.msgs.forEach(function (m, i) { have[m.id] = i; });
  list.forEach(function (m) { if (have[m.id] == null) C.msgs.push(m); else C.msgs[have[m.id]] = m; });
  C.msgs.sort(function (a, b) { return a.id - b.id; });
}
function load(first) {
  var c = C; if (!c) return Promise.resolve();
  var last = c.msgs.length ? c.msgs[c.msgs.length - 1].id : 0;
  return rpc("eduverse_squad_chat", { p_after: first ? 0 : last, p_before: 0, p_seen: seen() }).then(function (r) {
    if (C !== c) return;
    if (!r) { c.state = "error"; c.msgs = []; paint(); return; }
    var changed = first || c.state !== "ok" || r.messages.length > 0 || r.owner !== c.owner || r.muted !== c.muted || r.blocked !== c.blocked;
    if (first) { c.msgs = []; c.more = !!r.more; }
    if (seen()) setUnread(0);
    merge(r.messages);
    (r.gone || []).forEach(function (g) { c.msgs.forEach(function (m) { if (m.id === g.id && m.gone !== g.by) { m.gone = g.by; m.text = null; changed = true; } }); });
    c.state = "ok"; c.owner = !!r.owner; c.muted = Number(r.muted) || 0; c.blocked = !!r.blocked;
    c.quiet = r.messages.length ? 0 : c.quiet + 1;
    if (changed) paint(first);
  }, function (e) {
    if (C !== c) return;
    if (e.setup) { c.state = "setup"; paint(); } else if (c.state === "load") { c.state = "error"; paint(); }
    c.quiet = 99;
  });
}
function tick() {
  var c = C; if (!c) return;
  clearTimeout(c.timer);
  if (!c.node.isConnected) { if (!EV.route || EV.route.name !== "squad") { C = null; return; } }
  var next = function () { if (C === c) { clearTimeout(c.timer); c.timer = setTimeout(tick, c.quiet > 14 || !seen() ? SLOW : FAST); } };
  if (c.state === "setup" || document.hidden || !c.node.isConnected) { next(); return; }
  load(false).then(next, next);
}
function send(form) {
  var c = C, inp = form.querySelector("input"), text = inp.value.replace(/\s+/g, " ").trim();
  if (!text || c.sending || c.blocked) return;
  c.sending = true; say(""); form.querySelector("button").disabled = true;
  rpc("eduverse_squad_chat_send", { p_body: text }).then(function (m) {
    c.sending = false; if (C !== c) return;
    if (inp.value.replace(/\s+/g, " ").trim() === text) inp.value = "";
    merge([m]); c.state = "ok"; c.quiet = 0; paint(true); inp.focus();
    clearTimeout(c.timer); c.timer = setTimeout(tick, FAST);
  }, function (e) { c.sending = false; if (C !== c) return; paint(); say(e.setup ? "Chat is almost ready." : e.message, true); });
}
function act(btn) {
  var c = C, a = btn.getAttribute("data-sc"), row = btn.closest(".scMsg"), id = row ? Number(row.getAttribute("data-id")) : 0;
  var m = c.msgs.filter(function (x) { return x.id === id; })[0];
  function fail(e) { btn.disabled = false; say(e.message, true); }
  if (a === "menu") { c.open = c.open === id ? 0 : id; paint(); var d = $('.scMsg[data-id="' + id + '"] .scDots'); if (d) d.focus(); return; }
  if (a === "retry") { c.state = "load"; paint(); load(true); return; }
  if (a === "older") {
    btn.disabled = true;
    rpc("eduverse_squad_chat", { p_after: 0, p_before: c.msgs[0].id, p_seen: false }).then(function (r) {
      if (C !== c || !r) return; var l = $(".scList"), h = l.scrollHeight, y = l.scrollTop;
      merge(r.messages); c.more = !!r.more; paint(); l.scrollTop = y + l.scrollHeight - h;
    }, fail);
    return;
  }
  if (a === "unmute") { btn.disabled = true; rpc("eduverse_squad_chat_unmute").then(function () { if (C === c) load(true); }, fail); return; }
  if (!m) return;
  if (a === "delete") { btn.disabled = true; rpc("eduverse_squad_chat_delete", { p_id: id }).then(function () { if (C !== c) return; m.gone = m.mine ? "self" : "owner"; m.text = null; c.open = 0; paint(); }, fail); return; }
  if (a === "report") { btn.disabled = true; rpc("eduverse_squad_chat_report", { p_id: id }).then(function () { if (C !== c) return; m.reported = true; m.text = null; c.open = 0; paint(); say("Thank you. EduVerse will look at it. If you feel unsafe, tell an adult you trust."); }, fail); return; }
  if (a === "mute") { btn.disabled = true; rpc("eduverse_squad_chat_mute", { p_id: id }).then(function () { if (C !== c) return; c.open = 0; say("Muted. You no longer see their messages."); load(true); }, fail); }
}
function make(squad) {
  css();
  var node = document.createElement("div"); node.className = "card scBox"; node.id = "scBox";
  node.innerHTML = '<p class="scRules">Be kind and keep it about studying. Never share your phone number, social media or where you live. Use ⋯ to report or mute anything that makes you uncomfortable.</p>' +
    '<div class="scList" role="log" aria-label="Squad messages" aria-live="polite" tabindex="0"></div>' +
    '<form class="scForm" autocomplete="off"><label class="sr" for="scInp">Message to your squad</label><input class="inp" id="scInp" maxlength="' + MAX + '" placeholder="Write a message…" enterkeyhint="send"><button class="btn gold" type="submit" id="scSend">Send</button></form>' +
    '<div class="scFoot"><span id="scSay" role="status"></span><span id="scMuted"></span></div>';
  var list = node.querySelector(".scList");       /* its place is lost when the box is moved, so it is remembered */
  list.addEventListener("scroll", function () { if (C && list.isConnected) { C.end = list.scrollHeight - list.scrollTop - list.clientHeight < 60; C.top = list.scrollTop; } });
  /* scrolled into view: ask straight away, so the messages count as read without waiting for the next turn */
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { if (C && C.node === node && C.state === "ok" && e[e.length - 1].isIntersecting) tick(); }, { threshold: .25 }).observe(node);
  node.addEventListener("submit", function (e) { e.preventDefault(); send(e.target); });
  node.addEventListener("click", function (e) { var b = e.target.closest("[data-sc]"); if (b && C && !b.disabled) act(b); });
  return { squad: squad, who: who(), node: node, msgs: [], more: false, owner: false, muted: 0, blocked: false, timer: 0, quiet: 0, state: "load", open: 0, sending: false };
}
function mount(box, squad) {
  if (!box || !LV.hasSession()) return;
  if (!C || C.squad !== squad || C.who !== who()) {
    forget(); C = make(squad); box.appendChild(C.node); paint(); load(true).then(function () { if (C) tick(); }); return;
  }
  /* the same chat, put back into the redrawn page: keep the place in the list */
  var l = $(".scList");
  box.appendChild(C.node); l.scrollTop = C.end === false ? C.top : l.scrollHeight;
  tick();
}
function forget() { if (C) { clearTimeout(C.timer); C = null; } }

/* ------------------------------------------------------------------ the number of unread messages on "Squads" in the menu ------------------------------------------------------------------ */
var UN = { n: 0, who: "", off: false };
function setUnread(n) {
  UN.who = who();
  if (UN.n === n) return; UN.n = n; badge();
}
function badge() {                              /* registering again makes the menu draw the number again */
  if (EV.nav && EV.nav.badge) EV.nav.badge("squad", function () { return LV.hasSession() && UN.who === who() && UN.n ? (UN.n > 98 ? "99+" : UN.n) : ""; });
}
function unread() {
  if (UN.off || document.hidden || !LV.hasSession()) return;
  var u = who();
  rpc("eduverse_squad_chat_unread").then(function (n) { if (u === who()) setUnread(Number(n) || 0); }, function (e) { if (e.setup) UN.off = true; });
}
setTimeout(function () { badge(); unread(); }, 1500);
setInterval(unread, 60000);

document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (C && C.node.isConnected) tick(); else unread(); });
window.addEventListener("hashchange", function () { setTimeout(function () { if (C && (!EV.route || EV.route.name !== "squad")) forget(); }, 0); });

EV.squadChat = { mount: mount, forget: forget };
})();
