/* EduVerse · squad-chat.js: the chat of a study squad: the "Squad chat" section of #squad, and the Messages window that
   the Tools button (tools/tools-button.js) opens on any page, with a Squad tab and a Friends tab (friend-chat.js).
   Needs server-changes/squad-chat.sql.
   Members only, text only, with replies and reactions. Every safety rule (words, contact details, speed, reports, blocks) is enforced by the server;
   this file only shows what it says. New messages are asked for every few seconds while the chat is on the screen.
   One box is made and moved between the squad page and the Messages window, so a half-typed message is never lost.
   The "Squads" menu entry shows how many squad messages are unread; the Tools button adds the friend messages.
   Public: window.EV.squadChat { mount(box, squadName), open({tab, handle, beam}), close, tools, forget }. */
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var esc = EV.esc, MAX = 300, FAST = 4000, SLOW = 15000;
var C = null;                                   /* the open chat: {squad, who, node, msgs, more, owner, muted, blocked, timer, quiet, state} */
var W = null;                                   /* the Messages window, while it is open: {el, back, tab, seq} */
var REACT = ["👍", "❤️", "😂", "🔥", "🎉", "🤔"];

function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
  });
}
function who() { var p = EV.ST && EV.ST.profile; return String((p && (p.email || p.name)) || ""); }
function day(iso) {
  var d = new Date(iso), now = new Date(), y = new Date(now.getTime() - 86400000);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" });
}
function clock(iso) { var d = new Date(iso); try { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); } }
var GONE = { self: "Message deleted", owner: "Removed by the squad owner", admin: "Removed by EduVerse", reports: "Hidden after reports" };

function css() {
  if (document.getElementById("scCss")) return;
  var s = document.createElement("style"); s.id = "scCss";
  s.textContent =
    ".scBox{display:grid;gap:10px}.scRules{margin:0;font-size:.82rem;color:#b9c0c8;line-height:1.5}.scRules summary{cursor:pointer;color:#a9b0b8}" +
    ".scWrap{position:relative;min-height:0}" +
    ".scList{height:min(52vh,460px);min-height:240px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:3px;padding:14px 10px;border-radius:14px;border:1px solid var(--rim2);background:rgba(3,4,5,.4)}" +
    ".scList>:first-child{margin-top:auto}.scNone{margin:auto;color:#a9b0b8;text-align:center;font-size:.9rem}.scOlder{align-self:center}" +
    ".scDay{align-self:center;margin:12px 0 6px;padding:2px 12px;border-radius:999px;background:var(--rim);color:#b9c0c8;font-size:.72rem;font-weight:700}" +
    ".scMsg{display:flex;gap:10px;align-items:flex-end;max-width:86%;margin-top:9px}.scMsg.same{margin-top:0}.scMsg.me{align-self:flex-end;flex-direction:row-reverse}" +
    ".scAv{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--goldsoft);color:var(--gold);font-weight:800;font-size:.8rem;margin:0 4px 2px}.scMsg.same .scAv{visibility:hidden}" +
    ".scCol{min-width:0;display:flex;flex-direction:column;align-items:flex-start}.scMsg.me .scCol{align-items:flex-end}" +
    ".scName{margin:0 8px 2px;font-size:.74rem;font-weight:800;color:#c7cdd4}" +
    ".scBub{position:relative;max-width:100%;padding:8px 12px;border-radius:18px;background:var(--deck2);border:1px solid var(--rim);cursor:pointer;text-align:left}.scMsg.me .scBub{background:var(--goldsoft);border-color:var(--goldline)}" +
    ".scText{margin:0;overflow-wrap:anywhere;line-height:1.45;white-space:pre-wrap}.scText.gone{font-style:italic;color:#a9b0b8}" +
    ".scQuote{display:block;margin:0 0 6px;padding:4px 10px;border-left:3px solid var(--gold);border-radius:6px;background:rgba(255,255,255,.06);font-size:.8rem;color:#c7cdd4;overflow-wrap:anywhere}.scQuote b{display:block;color:var(--gold)}" +
    ".scMeta{display:flex;gap:6px;align-items:center;margin:2px 6px 0;font-size:.7rem;color:#98a0a9}" +
    ".scDots{min-width:30px;min-height:24px;border:0;border-radius:8px;background:none;color:#98a0a9;cursor:pointer;font-size:.95rem;line-height:1}.scDots:hover,.scDots[aria-expanded=true]{background:var(--rim)}" +
    ".scReacts{display:flex;gap:4px;flex-wrap:wrap;margin-top:2px}.scChip{min-height:26px;padding:1px 9px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck);color:inherit;font-size:.8rem;cursor:pointer}.scChip.on{border-color:var(--gold);background:var(--goldsoft)}" +
    ".scActs{display:grid;gap:6px;margin-top:6px}.scActs>div{display:flex;gap:6px;flex-wrap:wrap}.scActs .btn{min-height:36px}.scEmo{width:38px;height:38px;border-radius:50%;border:1px solid var(--rim2);background:var(--deck);font-size:1.1rem;cursor:pointer}.scEmo.on{border-color:var(--gold);background:var(--goldsoft)}" +
    ".scNew{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);box-shadow:0 8px 20px rgba(0,0,0,.5)}.scNew[hidden],.scReplying[hidden]{display:none}" +
    ".scReplying{display:flex;gap:10px;align-items:center;padding:6px 10px;border-left:3px solid var(--gold);border-radius:8px;background:var(--deck2);font-size:.82rem}.scReplying span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".scForm{display:flex;gap:8px}.scForm input{flex:1;min-width:0;border-radius:999px;padding-left:18px}.scForm .btn{min-height:46px;border-radius:999px}@media(max-width:820px){.scBox:not(.inWin) .scForm{padding-right:54px}}" +          /* clear of the Tools button */
    ".scFoot{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;font-size:.8rem;color:#a9b0b8;min-height:1.4em}.scFoot .bad{color:var(--bad)}" +
    "@media(max-width:520px){.scMsg{max-width:94%}}" +
    /* the Messages window: a panel above the corner on a computer, the whole screen on a phone */
    ".scWin{position:fixed;z-index:10060;right:20px;bottom:20px;width:400px;height:min(640px,calc(100dvh - 40px));display:flex;flex-direction:column;border:1px solid var(--rim2);border-radius:20px;background:#0b0f16;box-shadow:0 30px 80px rgba(0,0,0,.75);overflow:hidden}" +
    ".scWinHead{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--rim2);background:#111724}.scWinHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--display)}.scWinHead .btn{min-height:40px}" +
    ".scWinBody{flex:1;min-height:0;display:flex;flex-direction:column;padding:10px}.scWinBody>.scBox{flex:1;min-height:0;display:flex;flex-direction:column;margin:0;padding:0;border:0;background:none;box-shadow:none}.scWinBody .scWrap{flex:1;display:flex;flex-direction:column}.scWinBody .scList{flex:1;height:auto;min-height:0}" +
    ".scTabs{display:flex;gap:6px;padding:8px 10px 0}.scTabs button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;min-height:42px;border:1px solid var(--rim2);border-radius:12px;background:none;color:#b9c0c8;font:700 .9rem var(--body);cursor:pointer}.scTabs button[aria-selected=true]{background:var(--goldsoft);border-color:var(--gold);color:var(--gold)}" +
    ".scTabs i{min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#e5484d;color:#fff;font:800 .7rem/20px system-ui;font-style:normal}.scTabs i[hidden]{display:none}" +
    ".scWinMsg{margin:auto;display:grid;gap:12px;justify-items:center;text-align:center;color:#b9c0c8;padding:20px}" +
    "@media(max-width:560px){.scWin{inset:0;width:auto;height:100dvh;border:0;border-radius:0}.scWinBody{padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}}";
  document.head.appendChild(s);
}

/* ------------------------------------------------------------------ drawing ------------------------------------------------------------------ */
function avatar(m) {
  var F = window.EVFrames, P = window.EVPics, pic = P && m.pic ? P.svg(m.pic) : "", art = F && m.frame && F.info(m.frame) ? F.art(m.frame) : "";
  return '<span class="scAv' + (art ? " efHost" : pic ? " hasPic" : "") + '" aria-hidden="true">' + esc(String(m.name || "S").charAt(0).toUpperCase()) + pic + art + "</span>";
}
function reactsHTML(m) {
  var r = C.reacts[m.id];
  if (!r || m.gone || m.reported) return "";
  return '<div class="scReacts">' + r.list.map(function (x) { var on = r.mine === x[0]; return '<button type="button" class="scChip' + (on ? " on" : "") + '" data-sc="react" data-e="' + esc(x[0]) + '" aria-pressed="' + on + '" aria-label="' + esc(x[0]) + " " + Number(x[1]) + (on ? ", yours" : "") + '">' + esc(x[0]) + " " + Number(x[1]) + "</button>"; }).join("") + "</div>";
}
function msgHTML(m, i) {
  var open = C.open === m.id, text, acts = "", quote = "", can = !m.gone && !m.reported, before = C.msgs[i - 1], head = "";
  var newDay = !before || day(before.at) !== day(m.at), same = !newDay && before.mine === m.mine && before.name === m.name && new Date(m.at) - new Date(before.at) < 300000;
  if (newDay) head = '<div class="scDay">' + esc(day(m.at)) + "</div>";
  if (can && m.reply) quote = '<span class="scQuote"><b>' + esc(m.reply.name) + "</b>" + (m.reply.text ? esc(m.reply.text) : "Message removed") + "</span>";
  text = m.gone ? '<p class="scText gone">' + (GONE[m.gone] || "Message removed") + "</p>" : m.reported ? '<p class="scText gone">You reported this message</p>' : '<p class="scText">' + esc(m.text) + "</p>";
  if (open) {
    var mine = C.reacts[m.id] && C.reacts[m.id].mine;
    if (can) acts += "<div>" + REACT.map(function (e) { return '<button type="button" class="scEmo' + (mine === e ? " on" : "") + '" data-sc="react" data-e="' + e + '" aria-label="React ' + e + '">' + e + "</button>"; }).join("") + "</div>";
    var b = "";
    if (can) b += '<button type="button" class="btn sm" data-sc="reply">Reply</button>';
    if (can && (m.mine || C.owner)) b += '<button type="button" class="btn sm" data-sc="delete">Delete</button>';
    if (!m.mine) {
      if (can) b += '<button type="button" class="btn sm" data-sc="report">Report</button>';
      b += '<button type="button" class="btn sm" data-sc="mute">Mute ' + esc(m.name) + "</button>";
    }
    acts = '<div class="scActs">' + acts + "<div>" + b + "</div></div>";
  }
  var menu = (m.mine && !can) ? "" : '<button type="button" class="scDots" data-sc="menu" aria-label="Reply, react and more" aria-expanded="' + open + '">⋯</button>';
  return head + '<div class="scMsg' + (m.mine ? " me" : "") + (same ? " same" : "") + '" data-id="' + Number(m.id) + '">' + (m.mine ? "" : avatar(m)) + '<div class="scCol">' +
    (m.mine || same ? "" : '<span class="scName">' + esc(m.name) + (m.owner ? " 👑" : "") + "</span>") +
    '<div class="scBub"' + (can ? ' data-sc="menu"' : "") + ">" + quote + text + "</div>" + reactsHTML(m) +
    '<div class="scMeta"><time>' + esc(clock(m.at)) + "</time>" + menu + "</div>" + acts + "</div></div>";
}
function $(s) { return C.node.querySelector(s); }
function atEnd() { var l = $(".scList"); return l.scrollHeight - l.scrollTop - l.clientHeight < 60; }
/* stick: keep the newest message in view (only when the student was already there, or has just sent one) */
function paint(stick) {
  var l = $(".scList"), down = stick || atEnd(), was = l.scrollTop, h = "", box = $(".scReplying");
  if (C.state === "setup") h = '<p class="scNone">Squad chat is almost ready. Please check back soon.</p>';
  else if (C.state === "load") h = '<p class="scNone">Loading…</p>';
  else if (C.state === "out") h = '<p class="scNone">You are not in this squad any more.</p>';
  else if (C.state === "error" && !C.msgs.length) h = '<p class="scNone">Could not load the chat.<br><button type="button" class="btn sm" data-sc="retry">Try again</button></p>';
  else if (!C.msgs.length) h = '<p class="scNone">No messages yet. Say hello to your squad 👋</p>';
  else h = (C.more ? '<button type="button" class="btn sm scOlder" data-sc="older">Show older</button>' : "") + C.msgs.map(msgHTML).join("");
  l.innerHTML = h;
  l.scrollTop = down ? l.scrollHeight : was;
  if (down) $(".scNew").hidden = true;
  if (window.EVFrames) window.EVFrames.paint();
  box.hidden = !C.reply;
  if (C.reply) box.querySelector("span").textContent = "Replying to " + C.reply.name + ": " + C.reply.text;
  var form = $(".scForm"), off = C.blocked || C.state === "setup" || C.state === "out";
  form.querySelector("input").disabled = off; form.querySelector("button").disabled = off || C.sending;
  $("#scMuted").innerHTML = C.blocked ? '<span class="bad">EduVerse turned chat off for your account.</span>' : C.muted ? "You muted " + C.muted + (C.muted === 1 ? " person" : " people") + ' · <button type="button" class="lnk" data-sc="unmute">Unmute all</button>' : "";
}
function say(text, bad) { var m = C && $("#scSay"); if (m) { m.textContent = text || ""; m.className = bad ? "bad" : ""; } }

/* ------------------------------------------------------------------ the server ------------------------------------------------------------------ */
function seen() {
  if (!C.node.isConnected || document.hidden) return false;
  if (W && !W.el.contains(C.node)) return false;              /* the window is over the page */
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
    if (!r) { if (c.state !== "out") { c.state = "out"; c.msgs = []; c.reply = null; c.reacts = {}; setUnread(0); paint(); } c.quiet = 99; return; }
    var reacts = JSON.stringify(r.reactions || {}), down = atEnd();
    var changed = first || c.state !== "ok" || r.messages.length > 0 || r.owner !== c.owner || r.muted !== c.muted || r.blocked !== c.blocked || reacts !== JSON.stringify(c.reacts);
    c.reacts = r.reactions || {};
    if (r.squad) { c.squad = r.squad; if (W && W.el.contains(c.node)) W.el.querySelector(".scWinHead b").textContent = r.squad; }
    if (first) { c.msgs = []; c.more = !!r.more; }
    if (seen()) setUnread(0);
    /* a message that reached the server although its answer was lost: it is here now, so it is not sent again */
    var box = $(".scForm input"), typed = box.value.replace(/\s+/g, " ").trim(), had = {};
    c.msgs.forEach(function (m) { had[m.id] = 1; });
    if (!first && typed && r.messages.some(function (m) { return m.mine && !had[m.id] && m.text === typed; })) { box.value = ""; say(""); }
    merge(r.messages);
    (r.gone || []).forEach(function (g) { c.msgs.forEach(function (m) { if (m.id === g.id && m.gone !== g.by) { m.gone = g.by; m.text = null; changed = true; } }); });
    c.state = "ok"; c.owner = !!r.owner; c.muted = Number(r.muted) || 0; c.blocked = !!r.blocked;
    c.quiet = r.messages.length ? 0 : c.quiet + 1;
    if (changed) paint(first);
    if (!first && !down && r.messages.some(function (m) { return !m.mine; })) $(".scNew").hidden = false;
  }, function (e) {
    if (C !== c) return;
    if (e.setup) { c.state = "setup"; paint(); } else if (c.state === "load") { c.state = "error"; paint(); }
    c.quiet = 99;
  });
}
function tick() {
  var c = C; if (!c) return;
  clearTimeout(c.timer);
  if (!c.node.isConnected && !(EV.route && EV.route.name === "squad")) return;   /* put away: mount or open starts it again */
  var next = function () { if (C === c) { clearTimeout(c.timer); c.timer = setTimeout(tick, c.quiet > 14 || !seen() ? SLOW : FAST); } };
  if (c.state === "setup" || document.hidden || !c.node.isConnected) { next(); return; }
  load(false).then(next, next);
}
function send(form) {
  var c = C, inp = form.querySelector("input"), text = inp.value.replace(/\s+/g, " ").trim();
  if (!text || c.sending || c.blocked) return;
  c.sending = true; say(""); form.querySelector("button").disabled = true;
  var body = { p_body: text }; if (c.reply) body.p_reply = c.reply.id;
  rpc("eduverse_squad_chat_send", body).then(function (m) {
    c.sending = false; if (C !== c) return;
    c.reply = null;
    if (inp.value.replace(/\s+/g, " ").trim() === text) inp.value = "";
    merge([m]); c.state = "ok"; c.quiet = 0; paint(true); inp.focus();
    clearTimeout(c.timer); c.timer = setTimeout(tick, FAST);
  }, function (e) { c.sending = false; if (C !== c) return; paint(); say(e.setup ? "Chat is almost ready." : e.message, true); });
}
function act(btn) {
  var c = C, a = btn.getAttribute("data-sc"), row = btn.closest(".scMsg"), id = row ? Number(row.getAttribute("data-id")) : 0;
  var m = c.msgs.filter(function (x) { return x.id === id; })[0];
  function fail(e) { btn.disabled = false; say(e.message, true); }
  if (a === "menu") { c.open = c.open === id ? 0 : id; paint(); var d = $('.scMsg[data-id="' + id + '"] .scDots'); if (d) d.focus({ preventScroll: true });
    var acts = $('.scMsg[data-id="' + id + '"] .scActs'); if (acts) acts.scrollIntoView({ block: "nearest" }); return; }
  if (a === "down") { var list = $(".scList"); list.scrollTop = list.scrollHeight; btn.hidden = true; return; }
  if (a === "noreply") { c.reply = null; paint(); $("#scInp").focus(); return; }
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
  if (a === "reply") { c.reply = { id: m.id, name: m.mine ? "yourself" : m.name, text: String(m.text || "").slice(0, 80) }; c.open = 0; paint(); $("#scInp").focus(); return; }
  if (a === "react") {
    var e = btn.getAttribute("data-e"), had = c.reacts[id] && c.reacts[id].mine; btn.disabled = true;
    rpc("eduverse_squad_chat_react", { p_id: id, p_emoji: had === e ? "" : e }).then(function () { if (C !== c) return; c.open = 0; load(false); }, fail);
    return;
  }
  if (a === "delete") { btn.disabled = true; rpc("eduverse_squad_chat_delete", { p_id: id }).then(function () { if (C !== c) return; m.gone = m.mine ? "self" : "owner"; m.text = null; c.open = 0; paint(); }, fail); return; }
  if (a === "report") { btn.disabled = true; rpc("eduverse_squad_chat_report", { p_id: id }).then(function () { if (C !== c) return; m.reported = true; m.text = null; c.open = 0; paint(); say("Thank you. EduVerse will look at it. If you feel unsafe, tell an adult you trust."); }, fail); return; }
  if (a === "mute") { btn.disabled = true; rpc("eduverse_squad_chat_mute", { p_id: id }).then(function () { if (C !== c) return; c.open = 0; say("Muted. You no longer see their messages."); load(true); }, fail); }
}
function make(squad) {
  css();
  var node = document.createElement("div"); node.className = "card scBox"; node.id = "scBox";
  node.innerHTML = '<details class="scRules"><summary>🛡 Stay safe: chat rules</summary>Be kind and keep it about studying. Never share your phone number, social media or where you live. Tap a message to reply, react, report or mute.</details>' +
    '<div class="scWrap"><div class="scList" role="log" aria-label="Squad messages" aria-live="polite" tabindex="0"></div><button type="button" class="btn sm gold scNew" data-sc="down" hidden>New messages ↓</button></div>' +
    '<div class="scReplying" hidden><span></span><button type="button" class="scDots" data-sc="noreply" aria-label="Cancel the reply">✕</button></div>' +
    '<form class="scForm" autocomplete="off"><label class="sr" for="scInp">Message to your squad</label><input class="inp" id="scInp" maxlength="' + MAX + '" placeholder="Write a message…" enterkeyhint="send"><button class="btn gold" type="submit" id="scSend">Send</button></form>' +
    '<div class="scFoot"><span id="scSay" role="status"></span><span id="scMuted"></span></div>';
  var list = node.querySelector(".scList");       /* its place is lost when the box is moved, so it is remembered */
  list.addEventListener("scroll", function () { if (C && list.isConnected) { C.end = list.scrollHeight - list.scrollTop - list.clientHeight < 60; C.top = list.scrollTop; if (C.end) node.querySelector(".scNew").hidden = true; } });
  /* scrolled into view: ask straight away, so the messages count as read without waiting for the next turn */
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { if (C && C.node === node && C.state === "ok" && e[e.length - 1].isIntersecting) tick(); }, { threshold: .25 }).observe(node);
  node.addEventListener("submit", function (e) { e.preventDefault(); send(e.target); });
  node.addEventListener("click", function (e) { var b = e.target.closest("[data-sc]"); if (b && C && !b.disabled) act(b); });
  return { squad: squad, who: who(), node: node, msgs: [], more: false, owner: false, muted: 0, blocked: false, timer: 0, quiet: 0, state: "load", open: 0, sending: false, reacts: {}, reply: null };
}
/* put the one chat box into a place on the screen, keeping the place in the list */
function place(box) {
  C.node.classList.toggle("inWin", !!(W && W.el.contains(box)));
  C.node.classList.toggle("card", !C.node.classList.contains("inWin"));
  box.appendChild(C.node);
  var l = $(".scList"); l.scrollTop = C.end === false ? C.top : l.scrollHeight;
}
function start(box, squad) {
  forget(); C = make(squad); place(box); paint(); load(true).then(function () { if (C) tick(); });
}
/* the squad page */
function mount(box, squad) {
  if (!box || !LV.hasSession()) return;
  if (W && W.tab === "friends") W.back = box;          /* the window is busy with friends: the chat goes to the page */
  else if (W) { W.back = box; if (C && (C.squad === squad || !C.squad) && C.who === who()) return; close(); }
  if (!C || C.who !== who() || C.state === "out" || (C.squad && C.squad !== squad)) { start(box, squad); return; }
  C.squad = squad; place(box); tick();
}
/* the Messages window */
function off() { return document.body.classList.contains("inMock") || !!(EV.duel && EV.duel.busy && EV.duel.busy()); }
function open(opt) {
  opt = opt || {};
  if (W) { if (opt.tab) tab(opt.tab, opt); return; }
  css();
  var el = document.createElement("div"); el.className = "scWin"; el.id = "scWin"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Messages");
  el.innerHTML = '<div class="scWinHead"><span aria-hidden="true">💬</span><b>Messages</b><button type="button" class="btn sm" data-scw="close" aria-label="Close messages">✕</button></div>' +
    '<div class="scTabs" role="tablist" aria-label="Who to message"><button type="button" role="tab" data-scw="squad">Squad<i hidden></i></button><button type="button" role="tab" data-scw="friends">Friends<i hidden></i></button></div><div class="scWinBody"></div>';
  document.body.appendChild(el);
  W = { el: el, back: C && C.node.isConnected ? C.node.parentNode : null, from: document.activeElement, tab: "", seq: 0 };
  el.addEventListener("click", function (e) { var b = e.target.closest("[data-scw]"); if (!b) return; var k = b.getAttribute("data-scw"); if (k === "close") close(); else tab(k); });
  el.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close(); } });
  el.querySelector('[data-scw="close"]').focus();
  if (off()) { el.querySelector(".scTabs").hidden = true; note("Messages are off during a mock exam or a duel. They open again when you finish."); return; }
  if (!LV.hasSession()) { el.querySelector(".scTabs").hidden = true; note("Sign in to message your squad and friends.", '<a class="btn gold" href="#signin">Sign in / Join free</a>'); return; }
  /* the tab asked for, else friends when only friends have written */
  tab(opt.tab || (!UN.n && EV.friendChat && EV.friendChat.count() ? "friends" : "squad"), opt);
  badge(); if (EV.friendChat) EV.friendChat.check();
}
function note(text, link) {
  var body = W.el.querySelector(".scWinBody"); body.innerHTML = '<div class="scWinMsg"><p>' + text + "</p>" + (link || "") + "</div>";
  var a = body.querySelector("a"); if (a) a.addEventListener("click", close);
}
/* the squad chat goes back to the squad page (or waits off the screen) when the window stops showing it */
function putBack() {
  if (!C || !W.el.contains(C.node)) return;
  var back = W.back || document.getElementById("sqChatBox");
  if (back && back.isConnected) { place(back); tick(); } else C.node.remove();
}
function tab(k, opt) {
  opt = opt || {};
  if (!W || off() || !LV.hasSession() || (k === W.tab && !opt.handle)) return;
  var el = W.el, body = el.querySelector(".scWinBody"), seq = ++W.seq;
  W.tab = k; putBack(); if (EV.friendChat) EV.friendChat.unmount(); body.innerHTML = "";
  Array.prototype.forEach.call(el.querySelectorAll('[role="tab"]'), function (b) { b.setAttribute("aria-selected", String(b.getAttribute("data-scw") === k)); });
  el.querySelector(".scWinHead b").textContent = "Messages";
  if (k === "friends") { if (EV.friendChat) EV.friendChat.mount(body, opt.handle, opt.beam); else note("Friend messages could not be loaded. Reload the page."); return; }
  if (C && (C.who !== who() || C.state === "out")) forget();
  if (C && C.state === "ok") { el.querySelector(".scWinHead b").textContent = C.squad || "Messages"; place(body); load(true).then(function () { if (C && W) tick(); }); return; }
  note("Loading…");
  function here() { return W && W.el === el && W.seq === seq; }
  rpc("eduverse_squad_chat", { p_after: 0, p_before: 0, p_seen: false }).then(function (r) {
    if (!here()) return;
    if (!r) { note("Join or make a squad to start messaging it.", '<a class="btn gold" href="#squad">Find a squad</a>'); return; }
    body.innerHTML = ""; el.querySelector(".scWinHead b").textContent = r.squad || "Messages"; start(body, r.squad || "");
    setTimeout(function () { if (here() && window.innerWidth > 560) { var i = body.querySelector("#scInp"); if (i) i.focus(); } }, 50);
  }, function (e) { if (here()) note(e.setup ? "Squad messages are almost ready. Please check back soon." : "Could not load your messages. Please try again."); });
}
function close() {
  if (!W) return;
  var w = W, back = w.back || document.getElementById("sqChatBox"); W = null;
  var inside = C && w.el.contains(C.node), focus = w.el.contains(document.activeElement);
  if (inside && back && back.isConnected) { place(back); tick(); }
  if (EV.friendChat) EV.friendChat.unmount();
  w.el.remove();
  if (focus) { var t = document.getElementById("toolsFab") || w.from; if (t && t.focus) t.focus({ preventScroll: true }); }
}
function forget() { if (C) { clearTimeout(C.timer); if (C.node.parentNode) C.node.parentNode.removeChild(C.node); C = null; } }

/* ------------------------------------------------------------------ the number of unread messages on "Squads" in the menu ------------------------------------------------------------------ */
var UN = { n: 0, who: "", off: false };
function setUnread(n) {
  UN.who = who();
  if (UN.n === n) return; UN.n = n; badge();
}
function count() { return LV.hasSession() && UN.who === who() && UN.n ? (UN.n > 98 ? "99+" : UN.n) : ""; }
function badge() {                              /* registering again makes the menu draw the number again */
  if (EV.nav && EV.nav.badge) EV.nav.badge("squad", count);
  tools();
}
function tools() {
  var f = EV.friendChat ? EV.friendChat.count() : 0, n = (Number(count() ? UN.n : 0) || 0) + f;
  if (window.EVTools) window.EVTools.count(n ? (n > 98 ? "99+" : n) : "");
  if (!W) return;
  [["squad", count()], ["friends", f]].forEach(function (x) { var i = W.el.querySelector('[data-scw="' + x[0] + '"] i'); if (i) { i.hidden = !x[1]; i.textContent = x[1] || ""; } });
}
function unread() {
  if (UN.off || document.hidden || !LV.hasSession()) return;
  var u = who();
  rpc("eduverse_squad_chat_unread").then(function (n) { if (u === who()) setUnread(Number(n) || 0); }, function (e) { if (e.setup) UN.off = true; });
}
setTimeout(function () { badge(); unread(); }, 1500);
setInterval(unread, 60000);

document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (C && C.node.isConnected) tick(); else unread(); });
/* a mock or a duel started: the window closes; leaving the squad page stops the asking until the chat is shown again */
window.addEventListener("hashchange", function () { setTimeout(function () { if (W && off()) close(); if (C && !C.node.isConnected && (!EV.route || EV.route.name !== "squad")) clearTimeout(C.timer); }, 0); });

EV.squadChat = { mount: mount, open: open, close: close, tools: tools, forget: forget };
})();
