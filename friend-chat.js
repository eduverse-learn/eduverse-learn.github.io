/* EduVerse · friend-chat.js: messages between friends, the "Friends" tab of the Messages window (squad-chat.js makes
   the window). Needs server-changes/friend-chat.sql.
   Only two students who are friends can message each other; the server enforces that, the word check, the speed limit,
   reports and blocks. A "beam" is a message about one topic of a friend's planet (sent from their sky in the Universe).
   Public: window.EV.friendChat { mount(box, handle, beam), unmount(), count(), check() }. */
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc || EV.friendChat) return;
var esc = EV.esc, FAST = 4000, SLOW = 15000;
var V = null;                                   /* what is on the screen: {node, who, handle, name, msgs, more, beam, ...} */
var UN = { n: 0, who: "", off: false };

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

/* the subject and topic a beam is about, in words. The server only holds their codes; the names come from the site. */
function about(ref, tid) {
  var o = EV.BYREF && EV.BYREF[ref]; if (!o) return "A topic";
  var t = null; try { t = (EV.insights.topics(ref) || []).filter(function (x) { return x.id === tid; })[0]; } catch (e) { }
  return o.s.name + (t ? " · " + t.name : "");
}
function prepare(msgs) {
  var refs = msgs.filter(function (m) { return m.ref; }).map(function (m) { return m.ref; });
  return refs.length && EV.insights && EV.insights.prepare ? EV.insights.prepare(refs).then(null, function () { }) : Promise.resolve();
}

function css() {
  if (document.getElementById("fcCss")) return;
  var s = document.createElement("style"); s.id = "fcCss";
  s.textContent =
    ".fcBox{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px}" +
    ".fcList{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px}" +
    ".fcRow{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;min-height:62px;padding:8px 12px;border:1px solid var(--rim);border-radius:14px;background:var(--deck2);color:inherit;font:inherit;text-align:left;cursor:pointer}.fcRow:hover,.fcRow:focus-visible{border-color:var(--gold);outline:none}" +
    ".fcRow .scAv{margin:0;width:38px;height:38px}.fcRow b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fcRow small{display:block;color:#a9b0b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".fcN{min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#e5484d;color:#fff;font:800 .72rem/22px system-ui;text-align:center}" +
    ".fcHead{display:flex;align-items:center;gap:10px}.fcHead b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fcHead .btn{min-height:40px}" +
    ".fcBeam{display:grid;gap:6px;margin:0 0 6px;padding:6px 10px;border-left:3px solid var(--teal,#2fe0cd);border-radius:6px;background:rgba(47,224,205,.1);font-size:.8rem}.fcBeam .btn{min-height:34px;justify-self:start}" +
    ".fcSafe{margin:0;font-size:.78rem;color:#a9b0b8;line-height:1.45}";
  document.head.appendChild(s);
}

function $(s) { return V.node.querySelector(s); }
function say(t, bad) { var m = V && $("#fcSay"); if (m) { m.textContent = t || ""; m.className = bad ? "bad" : ""; } }
function note(html) { V.node.innerHTML = '<div class="scWinMsg">' + html + "</div>"; }
function alive(v) { return V === v && v.node.isConnected; }
function failNote(e) {
  note(e.setup ? "<p>Friend messages are almost ready. Please check back soon.</p>" : "<p>" + esc(e.message) + '</p><button type="button" class="btn sm" data-fc="list">Try again</button>');
}

/* ------------------------------------------------------------------ the list of friends ------------------------------------------------------------------ */
function list() {
  var v = V; clearTimeout(v.timer); v.handle = ""; v.msgs = []; v.beam = null;
  if (!v.node.querySelector(".fcList")) note("<p>Loading…</p>");
  rpc("eduverse_dm_threads").then(function (r) {
    if (!alive(v) || v.handle) return;
    var f = (r && r.friends) || [], total = 0;
    f.forEach(function (x) { total += Number(x.unread) || 0; });
    setUnread(total);
    if (!f.length) { note('<p>You can message your friends here. Add a friend first.</p><a class="btn gold" href="#friends" data-fc="leave">Add friends</a>'); return; }
    prepare(f.map(function (x) { return x.last || {}; })).then(function () {
      if (!alive(v) || v.handle) return;
      var at = v.node.querySelector(".fcList"), was = at ? at.scrollTop : 0;
      v.node.innerHTML = '<div class="fcList">' + f.map(function (x) {
        var m = x.last, line = "Say hello 👋";
        if (m) line = (m.mine ? "You: " : "") + (m.gone ? "Message deleted" : m.reported ? "You reported this message" : (m.ref ? "✨ " : "") + m.text);
        return '<button type="button" class="fcRow" data-fc="chat" data-h="' + esc(x.handle) + '"><span class="scAv" aria-hidden="true">' + esc(String(x.name || "S").charAt(0).toUpperCase()) + "</span><span style=\"min-width:0\"><b>" + esc(x.name) + "</b><small>" + esc(line) + "</small></span>" +
          (x.unread ? '<span class="fcN">' + Number(x.unread) + '<span class="sr"> unread</span></span>' : "<span></span>") + "</button>";
      }).join("") + '</div><p class="fcSafe">🛡 Only friends you added can message you. Never share your number, social media or where you live.</p>';
      v.node.querySelector(".fcList").scrollTop = was;
      v.timer = setTimeout(function () { if (alive(v) && !v.handle) list(); }, SLOW);
    });
  }, function (e) { if (alive(v) && !v.handle) failNote(e); });
}

/* ------------------------------------------------------------------ one conversation ------------------------------------------------------------------ */
function msgHTML(m, i) {
  var before = V.msgs[i - 1], head = "", text, acts = "", beam = "", can = !m.gone && !m.reported, open = V.open === m.id;
  if (!before || day(before.at) !== day(m.at)) head = '<div class="scDay">' + esc(day(m.at)) + "</div>";
  if (can && m.ref) beam = '<span class="fcBeam"><span>✨ <b>Beam</b> · ' + esc(about(m.ref, m.topic)) + "</span>" + (m.mine ? "" : '<button type="button" class="btn sm" data-fc="study">Study this topic</button>') + "</span>";
  text = m.gone ? '<p class="scText gone">' + (m.gone === "admin" ? "Removed by EduVerse" : "Message deleted") + "</p>" : m.reported ? '<p class="scText gone">You reported this message</p>' : '<p class="scText">' + esc(m.text) + "</p>";
  if (open && can) acts = '<div class="scActs"><div>' + (m.mine ? '<button type="button" class="btn sm" data-fc="delete">Delete</button>' : '<button type="button" class="btn sm" data-fc="report">Report</button>') + "</div></div>";
  return head + '<div class="scMsg' + (m.mine ? " me" : "") + '" data-id="' + Number(m.id) + '"><div class="scCol"><div class="scBub">' + beam + text + "</div>" +
    '<div class="scMeta"><time>' + esc(clock(m.at)) + "</time>" + (m.mine && m.seen && i === V.msgs.length - 1 ? "<span>Seen</span>" : "") + (can ? '<button type="button" class="scDots" data-fc="menu" aria-label="' + (m.mine ? "Delete" : "Report") + '" aria-expanded="' + open + '">⋯</button>' : "") + "</div>" + acts + "</div></div>";
}
function atEnd() { var l = $(".scList"); return l.scrollHeight - l.scrollTop - l.clientHeight < 60; }
function paint(stick) {
  var l = $(".scList"), down = stick || atEnd(), was = l.scrollTop;
  l.innerHTML = V.msgs.length ? (V.more ? '<button type="button" class="btn sm scOlder" data-fc="older">Show older</button>' : "") + V.msgs.map(msgHTML).join("") : '<p class="scNone">No messages yet. Say hello 👋</p>';
  l.scrollTop = down ? l.scrollHeight : was;
  var b = $(".scReplying"); b.hidden = !V.beam;
  if (V.beam) b.querySelector("span").textContent = "✨ Beam about " + about(V.beam.ref, V.beam.topic);
  var off = V.blocked; $("#fcInp").disabled = off; $("#fcSend").disabled = off || V.sending;
  if (off) say("EduVerse turned chat off for your account.", true);
}
function merge(msgs) {
  var have = {}; V.msgs.forEach(function (m, i) { have[m.id] = i; });
  msgs.forEach(function (m) { if (have[m.id] == null) V.msgs.push(m); else V.msgs[have[m.id]] = m; });
  V.msgs.sort(function (a, b) { return a.id - b.id; });
}
function load(first) {
  var v = V, h = v.handle; if (!h) return Promise.resolve();
  /* the newest message, when it is mine and not read yet, is asked for again, so "Seen" can appear */
  var tail = v.msgs[v.msgs.length - 1], last = tail ? tail.id - (tail.mine && !tail.seen && !tail.gone ? 1 : 0) : 0;
  return rpc("eduverse_dm", { p_handle: h, p_after: first ? 0 : last, p_before: 0, p_seen: !document.hidden }).then(function (r) {
    if (!alive(v) || v.handle !== h) return;
    return prepare(r.messages).then(function () {
      if (!alive(v) || v.handle !== h) return;
      var had = {}; v.msgs.forEach(function (m) { had[m.id] = m.seen; });
      var fresh = r.messages.filter(function (m) { return had[m.id] === undefined; });
      var changed = first || fresh.length > 0 || r.blocked !== v.blocked || r.messages.some(function (m) { return had[m.id] !== m.seen; });
      if (first) { v.msgs = []; v.more = !!r.more; }
      merge(r.messages);
      /* a message that reached the server although its answer was lost: it is here now, so it is not sent again */
      var box = $("#fcInp"), typed = box.value.replace(/\s+/g, " ").trim();
      if (!first && typed && fresh.some(function (m) { return m.mine && m.text === typed; })) { box.value = ""; say(""); }
      (r.gone || []).forEach(function (g) { v.msgs.forEach(function (m) { if (m.id === g.id && m.gone !== g.by) { m.gone = g.by; m.text = m.ref = null; changed = true; } }); });
      v.name = r.name; $(".fcHead b").textContent = r.name; v.blocked = !!r.blocked;
      v.quiet = fresh.length ? 0 : v.quiet + 1;
      if (changed) paint(first);
      if (!document.hidden && fresh.some(function (m) { return !m.mine; })) check();
    });
  }, function (e) {
    if (!alive(v) || v.handle !== h) return;
    if (e.setup || first) { failNote(e); v.handle = ""; } else v.quiet = 99;
  });
}
function tick() {
  var v = V; if (!v) return;
  clearTimeout(v.timer);
  if (!v.node.isConnected || !v.handle) return;
  var next = function () { if (V === v && v.handle) { clearTimeout(v.timer); v.timer = setTimeout(tick, v.quiet > 14 ? SLOW : FAST); } };
  if (document.hidden) { next(); return; }
  load(false).then(next, next);
}
function chat(handle, beam) {
  var v = V; clearTimeout(v.timer);
  v.handle = handle; v.msgs = []; v.more = false; v.beam = beam || null; v.open = 0; v.quiet = 0; v.blocked = false; v.sending = false;
  v.node.innerHTML = '<div class="fcHead"><button type="button" class="btn sm ghost" data-fc="list">← All</button><b></b></div>' +
    '<div class="scWrap" style="flex:1;display:flex;flex-direction:column"><div class="scList" role="log" aria-label="Messages with your friend" aria-live="polite" tabindex="0" style="flex:1;height:auto;min-height:0"><p class="scNone">Loading…</p></div></div>' +
    '<div class="scReplying" hidden><span></span><button type="button" class="scDots" data-fc="nobeam" aria-label="Send without the beam">✕</button></div>' +
    '<form class="scForm" autocomplete="off"><label class="sr" for="fcInp">Message to your friend</label><input class="inp" id="fcInp" maxlength="300" placeholder="Write a message…" enterkeyhint="send"><button class="btn gold" type="submit" id="fcSend">Send</button></form>' +
    '<div class="scFoot"><span id="fcSay" role="status"></span></div>';
  load(true).then(function () {
    if (V !== v || v.handle !== handle) return;
    tick(); if (v.beam || window.innerWidth > 560) { var i = v.node.querySelector("#fcInp"); if (i) i.focus(); }
  });
}
function send() {
  var v = V, inp = $("#fcInp"), text = inp.value.replace(/\s+/g, " ").trim(), h = v.handle;
  if (!text || v.sending || v.blocked) return;
  v.sending = true; say(""); $("#fcSend").disabled = true;
  var body = { p_handle: h, p_body: text }; if (v.beam) { body.p_ref = v.beam.ref; body.p_topic = v.beam.topic; }
  rpc("eduverse_dm_send", body).then(function (m) {
    v.sending = false; if (!alive(v) || v.handle !== h) return;
    v.beam = null;
    if (inp.value.replace(/\s+/g, " ").trim() === text) inp.value = "";
    merge([m]); v.quiet = 0; paint(true); inp.focus();
    clearTimeout(v.timer); v.timer = setTimeout(tick, FAST);
  }, function (e) { v.sending = false; if (!alive(v) || v.handle !== h) return; paint(); say(e.setup ? "Friend messages are almost ready." : e.message, true); });
}
function act(btn) {
  var v = V, a = btn.getAttribute("data-fc"), row = btn.closest(".scMsg"), id = row ? Number(row.getAttribute("data-id")) : 0;
  var m = v.msgs.filter(function (x) { return x.id === id; })[0];
  function fail(e) { btn.disabled = false; say(e.message, true); }
  if (a === "list") { list(); return; }
  if (a === "leave") { if (EV.squadChat) EV.squadChat.close(); return; }
  if (a === "chat") { chat(btn.getAttribute("data-h"), v.later && v.later.handle === btn.getAttribute("data-h") ? v.later.beam : null); return; }
  if (a === "nobeam") { v.beam = null; paint(); $("#fcInp").focus(); return; }
  if (a === "older") {
    btn.disabled = true;
    rpc("eduverse_dm", { p_handle: v.handle, p_after: 0, p_before: v.msgs[0].id, p_seen: false }).then(function (r) {
      if (!alive(v)) return; return prepare(r.messages).then(function () { var l = $(".scList"), h = l.scrollHeight, y = l.scrollTop; merge(r.messages); v.more = !!r.more; paint(); l.scrollTop = y + l.scrollHeight - h; });
    }, fail);
    return;
  }
  if (!m) return;
  if (a === "menu") { v.open = v.open === id ? 0 : id; paint(); var d = $('.scMsg[data-id="' + id + '"] .scDots'); if (d) d.focus({ preventScroll: true }); return; }
  if (a === "delete") { btn.disabled = true; rpc("eduverse_dm_delete", { p_id: id }).then(function () { if (!alive(v)) return; m.gone = "self"; m.text = m.ref = null; v.open = 0; paint(); }, fail); return; }
  if (a === "report") { btn.disabled = true; rpc("eduverse_dm_report", { p_id: id }).then(function () { if (!alive(v)) return; m.reported = true; m.text = m.ref = null; v.open = 0; paint(); say("Thank you. EduVerse will look at it. To stop their messages, remove them on the Friends page."); }, fail); return; }
  if (a === "study") { if (EV.squadChat) EV.squadChat.close(); if (EV.insights) EV.insights.open(m.ref, m.topic); }
}

/* put the Friends tab into the Messages window. handle: open that conversation; beam: {ref, topic} to send with it */
function mount(box, handle, beam) {
  css(); unmount();
  var node = document.createElement("div"); node.className = "fcBox"; node.id = "fcBox";
  V = { node: node, who: who(), handle: "", msgs: [], timer: 0, later: handle && beam ? { handle: handle, beam: beam } : null };
  node.addEventListener("submit", function (e) { e.preventDefault(); send(); });
  node.addEventListener("click", function (e) { var b = e.target.closest("[data-fc]"); if (b && V && !b.disabled) act(b); });
  box.appendChild(node);
  if (handle) chat(handle, beam); else list();
}
function unmount() { if (V) { clearTimeout(V.timer); if (V.node.parentNode) V.node.parentNode.removeChild(V.node); V = null; } }

/* ------------------------------------------------------------------ the number of unread friend messages ------------------------------------------------------------------ */
function setUnread(n) { UN.who = who(); if (UN.n === n) return; UN.n = n; if (EV.squadChat) EV.squadChat.tools(); }
function count() { return LV.hasSession() && UN.who === who() ? UN.n : 0; }
function check() {
  if (UN.off || document.hidden || !LV.hasSession()) return;
  var u = who();
  rpc("eduverse_dm_unread").then(function (n) { if (u === who()) setUnread(Number(n) || 0); }, function (e) { if (e.setup) UN.off = true; });
}
setTimeout(check, 2000);
setInterval(check, 60000);
document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (V && V.handle && V.node.isConnected) tick(); else check(); });

EV.friendChat = { mount: mount, unmount: unmount, count: count, check: check };
})();
