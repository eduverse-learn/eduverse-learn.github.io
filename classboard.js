/* EduVerse · classboard.js: the class board. Needs server-changes/class-messages.sql (run after classes.sql).
   The TEACHER of a class writes messages to the class; students read them. Students do not write text to the class
   (a school site for teens): they take part with "Got it", a private star, "hide for me" and a vote in the teacher's poll.
   Teacher: send (with an optional poll), edit, delete for everyone, pin (a few on top for everyone), close a poll.
   Everyone: star and hide for me (private), filters (All / Starred / Polls / Hidden), "Show older" (30 at a time).
   Polls are anonymous: the teacher sees totals and how many have not voted, never who chose what.

   Sending is built so that a message is never posted twice and never lost:
     * every send carries its own key; the server gives the same message back for the same key (a double tap, a slow
       network and "Try again" can never make a second message);
     * the message shows at once as "Sending…", then is confirmed, or is marked "Not sent" with Try again / Edit / Discard;
     * what the teacher is writing, and anything not sent yet, is kept on the device (this browser only) until it is sent.

   The site has no live connection: the board asks the server when it opens, when the tab comes back, and about every
   45 seconds while it is on screen (a very small "anything new?" call for students).

   For other files:  EV.classBoard.mount(slot, { id, onState })   draws the board of one class into `slot`. The board keeps its
                                                 own element per class, so calling mount again after the page around it was
                                                 redrawn loses nothing (text being typed, open edit boxes, the scroll of the list)
                     EV.classBoard.hold(id)      call just before redrawing the page around a mounted board: the next mount()
                                                 gives the keyboard focus back to where it was
                     EV.classBoard.info(id)      → Promise of { role, class } (who am I in this class)
                     EV.classBoard.unread(id)    → my unread count in one class (0 when not known)
                     EV.classBoard.total()       → my unread count in all classes
                     EV.classBoard.refresh()     → ask the server for the unread counts again
   The event "ev-classboard" is sent on document whenever an unread count changes. */
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc || EV.classBoard) return;
var esc = EV.esc;
var TUNE = { poll: 45000, read: 1500, send: 20000, unread: 300000 };
var STORE = "ev_cls_board_v1", UID = 0;

/* ------------------------------------------------------------------ server calls */
function timeout(p, ms) {
  return new Promise(function (res, rej) {
    var t = setTimeout(function () { var e = new Error("timeout"); e.timeout = true; rej(e); }, ms);
    p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
  });
}
function rpc(name, body, ms) {
  var p = LV.rpc(name, body || {});
  if (ms) p = timeout(p, ms);
  return p.catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    /* "refused": the server read the request and said no in plain words (a rule, a limit, the word check) */
    var refused = !missing && !e.timeout && (e.code === "P0001" || e.status === 400);
    var msg = missing ? "setup" : e.timeout ? "That took too long." : refused ? (e.message || "That was not allowed.") :
      e.status === 401 ? "Your sign-in has run out. Please sign in again." : "Could not reach EduVerse. Check your connection.";
    var x = new Error(msg); x.setup = missing; x.refused = refused; x.timeout = !!e.timeout; x.status = e.status; throw x;
  });
}
function email() { return (LV.user() || {}).email || ""; }

/* ------------------------------------------------------------------ small helpers */
function num(n) { n = Number(n) || 0; try { return n.toLocaleString("en-GB"); } catch (e) { return String(n); } }
function plural(n, one, many) { return num(n) + " " + (Number(n) === 1 ? one : many); }
function fullTime(iso) {
  var d = new Date(iso); if (isNaN(d)) return "";
  try { return d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d.toString().slice(0, 21); }
}
function ago(iso) {
  var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000; if (isNaN(s)) return "";
  if (s < 50) return "just now";
  if (s < 3300) return Math.max(1, Math.round(s / 60)) + " min ago";
  if (s < 79200) return Math.max(1, Math.round(s / 3600)) + " h ago";
  if (s < 172800) return "yesterday";
  try { return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d.toString().slice(4, 21); }
}
function until(iso) {
  var s = (new Date(iso).getTime() - Date.now()) / 1000; if (isNaN(s)) return "";
  if (s <= 0) return "now";
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min";
  if (s < 172800) return Math.round(s / 3600) + " h";
  return Math.round(s / 86400) + " days";
}
function newKey() {
  try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { }
  var s = "", i; for (i = 0; i < 32; i++) s += "0123456789abcdef"[Math.floor(Math.random() * 16)];
  return s.slice(0, 8) + "-" + s.slice(8, 12) + "-" + s.slice(12, 16) + "-" + s.slice(16, 20) + "-" + s.slice(20);
}
/* the same tidy-up the server does, so the counter and the draft match what will be stored */
function clean(t) {
  return String(t == null ? "" : t).replace(/\r\n?/g, "\n").replace(/[\u0001-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, " ")
    .replace(/ +\n/g, "\n").replace(/\n +\n/g, "\n\n").replace(/\n{3,}/g, "\n\n").replace(/^[ \n]+|[ \n]+$/g, "");
}
function oneLine(t) { return String(t == null ? "" : t).replace(/[\u0000-\u001F\u007F]/g, " ").trim(); }
function badText(str, what) {
  if (!str || !EV.textOk) return "";
  var r; try { r = EV.textOk(str); } catch (e) { return ""; }
  return r && r.ok === false ? "Your " + what + " has something that is not allowed on EduVerse" + (r.why ? " (" + r.why + ")" : "") + ". Please change it." : "";
}
function inView(el) {
  if (!el || !el.isConnected || document.hidden) return false;
  var r = el.getBoundingClientRect(), h = window.innerHeight || document.documentElement.clientHeight;
  return r.height > 0 && r.bottom > 0 && r.top < h;
}

/* ------------------------------------------------------------------ styles (one block, added once) */
(function () {
  if (document.getElementById("cbCss")) return;
  var s = document.createElement("style"); s.id = "cbCss";
  s.textContent =
    ".cb{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0}" +
    ".cb .btn{min-height:40px}.cb .btn.sm{min-height:40px;padding:0 14px}" +
    ".cbHead{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}.cbHead h3{font-size:1.2rem;margin:0}" +
    ".cbSync{color:var(--dim);font-size:.78rem}" +
    ".cbNote{margin:0;color:var(--dim);font-size:.84rem}" +
    ".cbBanner{margin:0;padding:10px 14px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft);color:var(--ivory);font-size:.86rem}" +
    ".cbForm{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:16px;border:1px solid var(--rim);border-radius:16px;background:var(--deck)}" +
    ".cbForm textarea,.cbEdit textarea{min-height:92px;font-size:16px;line-height:1.5;resize:vertical}" +
    ".cbForm input[type=text],.cbForm select{font-size:16px;min-height:44px}" +
    ".cbFoot{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}" +
    ".cbCount{font:600 .76rem var(--mono,monospace);color:var(--dim)}.cbCount.over{color:var(--bad)}" +
    ".cbSay{font-size:.84rem;min-height:1.2em;color:var(--dim)}.cbSay.bad{color:var(--bad)}.cbSay.good{color:var(--ok)}" +
    ".cbPollEd{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;border:1px solid var(--tealline);border-radius:14px;padding:12px 14px 14px;margin:0;min-width:0}" +
    ".cbPollEd legend{padding:0 6px;color:var(--teal);font-weight:700;font-size:.84rem}" +
    ".cbOptRow{display:flex;gap:8px;align-items:flex-end}.cbOptRow .field{flex:1;min-width:0}" +
    ".cbX{min-width:44px;min-height:44px;border-radius:12px;border:1px solid var(--rim2);background:transparent;color:var(--dim);cursor:pointer;font-size:1rem}" +
    ".cbCheck{display:flex;gap:10px;align-items:center;min-height:44px;font-size:.88rem;cursor:pointer}.cbCheck input{width:20px;height:20px;accent-color:var(--teal);flex:none}" +
    ".cbFilters{display:flex;gap:8px;flex-wrap:wrap}" +
    ".cbFilters button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--dim);font:600 .82rem var(--body);cursor:pointer}" +
    ".cbFilters button[aria-pressed=true]{color:var(--gold);border-color:var(--goldline);background:var(--goldsoft)}" +
    ".cbStatus{font-size:.86rem;color:var(--dim);display:flex;gap:10px;align-items:center;flex-wrap:wrap;min-height:1.3em}.cbStatus:empty{display:none}" +
    ".cbList{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}" +
    ".cbSec{margin:4px 0 0;font-size:.74rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}" +
    ".cbDiv{display:flex;align-items:center;gap:10px;font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}" +
    ".cbDiv:before,.cbDiv:after{content:'';flex:1;height:1px;background:var(--rim2)}.cbDiv.new{color:var(--gold)}.cbDiv.new:before,.cbDiv.new:after{background:var(--goldline)}" +
    ".cbMsg{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:16px;border:1px solid var(--rim);border-radius:16px;background:var(--deck);min-width:0}" +
    ".cbMsg.pin{border-color:var(--goldline);background:linear-gradient(180deg,var(--goldsoft),transparent 70px),var(--deck)}" +
    ".cbMsg.isNew{box-shadow:inset 3px 0 0 var(--gold)}" +
    ".cbMsg.wait{border-style:dashed;opacity:.92}.cbMsg.fail{border-color:rgba(255,107,107,.45)}" +
    ".cbMeta{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.8rem;color:var(--dim)}.cbMeta b{color:var(--ivory);font-size:.9rem}" +
    ".cbBody{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-size:.95rem;line-height:1.6;color:var(--ivory)}" +
    ".cbBody.clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:8;overflow:hidden}" +
    ".cbLink{justify-self:start;min-height:40px;padding:0 4px;border:0;background:transparent;color:var(--teal);font:600 .84rem var(--body);cursor:pointer;text-decoration:underline;text-underline-offset:3px}" +
    ".cbStats{margin:0;font-size:.8rem;color:var(--dim)}.cbStats b{color:var(--ivory)}" +
    ".cbActs{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
    ".cbActs .btn[aria-pressed=true]{color:var(--gold);border-color:var(--goldline);background:var(--goldsoft)}" +
    ".cbActs .btn.got[aria-pressed=true]{color:var(--ok);border-color:rgba(94,227,154,.4);background:var(--oksoft)}" +
    ".cbAsk{display:grid;gap:10px;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,107,107,.4);background:var(--badsoft)}.cbAsk p{margin:0;font-size:.88rem}" +
    ".cbAsk.calm{border-color:var(--rim2);background:var(--deck2)}" +
    ".cbEdit{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}" +
    ".cbPoll{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:14px;border-radius:14px;border:1px solid var(--tealline);background:var(--tealsoft);min-width:0}" +
    ".cbPQ{margin:0;font-weight:700;overflow-wrap:anywhere}" +
    ".cbPF{border:0;padding:0;margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0}" +
    ".cbOpt{display:flex;gap:12px;align-items:center;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck);cursor:pointer;overflow-wrap:anywhere}" +
    ".cbOpt input{width:20px;height:20px;accent-color:var(--teal);flex:none}.cbOpt:has(input:checked){border-color:var(--tealline)}" +
    ".cbOpt:focus-within{outline:2px solid var(--gold);outline-offset:2px}" +
    ".cbBars{list-style:none;margin:0;padding:0;display:grid;gap:10px}" +
    ".cbBarTop{display:flex;justify-content:space-between;gap:12px;font-size:.88rem}.cbBarTop>span:first-child{overflow-wrap:anywhere;min-width:0}.cbBarTop>span:last-child{white-space:nowrap;color:var(--dim);font-variant-numeric:tabular-nums}" +
    ".cbBar{height:10px;border-radius:999px;background:var(--deck);border:1px solid var(--rim);overflow:hidden;margin-top:4px}.cbBar i{display:block;height:100%;background:var(--teal);border-radius:999px;min-width:0}" +
    ".cbBars li.mine .cbBarTop>span:first-child{font-weight:700}.cbBars li.mine .cbBar i{background:var(--gold)}" +
    ".cbPNote{margin:0;font-size:.8rem;color:var(--dim)}" +
    ".cbMore{display:flex;justify-content:center}" +
    ".cbBox{text-align:center;padding:36px 20px;border:1px dashed var(--rim2);border-radius:16px;display:grid;gap:8px;justify-items:center;color:var(--dim)}.cbBox b{color:var(--ivory);font-size:1.05rem}" +
    /* The number on "My class" in the row of sub-pages (drawn by navmenu.js) carries a hidden word for screen readers that is
       placed with position:absolute. Inside that sideways-scrolling row it is not held by the row, so on a phone it made the
       whole page scroll sideways as soon as the number showed. Holding it inside the number fixes that. */
    ".snTabs .nmBadge{position:relative}" +
    ".cbUn{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 7px;border-radius:999px;background:var(--gold);color:#1b1300;font:700 .72rem var(--body)}" +
    "@media(max-width:560px){.cbForm,.cbMsg{padding:14px}.cbFoot .btn{flex:1}.cbActs .btn{flex:1 1 auto}}" +
    "@media(prefers-reduced-motion:no-preference){.cbBar i{transition:width .4s ease}}";
  document.head.appendChild(s);
})();

/* ------------------------------------------------------------------ what is kept on this device: drafts and unsent messages */
function readStore() {
  try { var o = JSON.parse(localStorage.getItem(STORE) || "null"); if (o && o.email === email() && o.c && typeof o.c === "object") return o; } catch (e) { }
  return { email: email(), c: {} };
}
function saveStore(b) {
  try {
    var o = readStore(), d = b.draft, has = d.text || d.poll;
    var unsent = b.pending.map(function (p) { return { key: p.key, body: p.body, poll: p.poll, at: p.at }; }).slice(0, 10);
    if (has || unsent.length) o.c[b.id] = { t: d.text, p: d.poll, u: unsent }; else delete o.c[b.id];
    if (Object.keys(o.c).length) localStorage.setItem(STORE, JSON.stringify(o)); else localStorage.removeItem(STORE);
  } catch (e) { }
}
function emptyPoll() { return { q: "", opts: ["", ""], multi: false, close: "" }; }
function restoreStore(b) {
  var c = readStore().c[b.id]; if (!c) return;
  b.draft.text = typeof c.t === "string" ? c.t.slice(0, 5000) : "";
  if (c.p && typeof c.p === "object" && Array.isArray(c.p.opts)) b.draft.poll = { q: String(c.p.q || ""), opts: c.p.opts.map(String).slice(0, 6), multi: !!c.p.multi, close: String(c.p.close || "") };
  (Array.isArray(c.u) ? c.u : []).forEach(function (u) {
    var pl = u && u.poll && typeof u.poll.q === "string" && Array.isArray(u.poll.options) && u.poll.options.every(function (x) { return typeof x === "string"; }) ? u.poll : null;
    if (u && typeof u.key === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(u.key) && typeof u.body === "string" && (u.body || pl)) b.pending.push({ key: u.key, body: u.body, poll: pl, at: u.at || Date.now(), state: "failed", err: "This message was not sent yet." });
  });
}

/* ------------------------------------------------------------------ boards (one per class, kept while the page lives) */
var BOARDS = {}, OWNER = email();
/* another account on the same page (sign out, sign in): forget everything the last one saw, and ask for the new one's counts */
function sameUser() {
  var e = email(); if (e === OWNER) return;
  OWNER = e;
  Object.keys(BOARDS).forEach(function (id) { stop(BOARDS[id]); if (BOARDS[id].root.parentNode) BOARDS[id].root.remove(); });
  BOARDS = {}; UN.map = {}; UN.at = 0; UN.setup = false; UN.busy = null; fire();
  if (e) setTimeout(unreadFetch, 0);
}
function board(id) {
  if (BOARDS[id]) return BOARDS[id];
  var root = document.createElement("section"); root.className = "cb"; root.setAttribute("aria-label", "Class board");
  var b = BOARDS[id] = { id: id, uid: "cb" + (++UID), root: root, data: null, role: "", filter: "all", loaded: false, at: 0, rev: -1, err: "", setup: false, setupAt: 0,
    loading: null, mut: 0, sending: 0, olderBusy: false, ticks: 0, timer: null, readTimer: null, frame: "", news: {}, seenAt: 0, note: null, say: null, opts: {},
    ui: { more: {}, edit: {}, sel: {}, revote: {}, open: {}, ask: null, busy: {} }, pending: [], draft: { text: "", poll: null } };
  restoreStore(b); wire(b);
  return b;
}
function stop(b) { if (b.timer) { clearInterval(b.timer); b.timer = null; } clearTimeout(b.readTimer); b.readTimer = null; }
function start(b) { if (!b.timer && b.root.isConnected) b.timer = setInterval(function () { tick(b); }, TUNE.poll); }
function tell(b) {
  if (!b.opts || !b.opts.onState) return;
  try { b.opts.onState({ setup: b.setup, loaded: b.loaded, role: b.role, unread: b.data ? b.data.unread : 0, archived: !!(b.data && b.data["class"].archived), students: b.data ? Number(b.data["class"].students) : null }); } catch (e) { }
}

function mount(slot, opts) {
  if (!slot || !opts || !opts.id) return null;
  sameUser();
  var b = board(opts.id); b.opts = opts;
  if (Date.now() - b.seenAt > 60000) b.news = {};   /* "New" marks belong to one visit */
  b.seenAt = Date.now();
  if (b.root.parentNode !== slot) { slot.textContent = ""; slot.appendChild(b.root); }
  /* the page around the board was drawn again while someone was typing in it: give the keyboard back */
  var hf = b.held; b.held = null;
  if (hf && hf.el && b.root.contains(hf.el) && document.activeElement !== hf.el) { try { hf.el.focus({ preventScroll: true }); if (hf.s != null && hf.el.setSelectionRange) hf.el.setSelectionRange(hf.s, hf.e); } catch (e) { } }
  paint(b);
  if (b.setup && Date.now() - b.setupAt < 60000) { tell(b); return b; }
  if (!b.loaded || Date.now() - b.at > 5000) load(b, b.loaded);
  start(b);
  return b;
}
function tick(b, force) {
  if (!b.root.isConnected) { stop(b); return; }
  b.seenAt = Date.now();
  if (document.hidden || b.setup || !b.loaded || b.loading) return;
  b.ticks++;
  if (b.role === "teacher" || force) { load(b, true); return; }   /* the teacher watches the numbers come in */
  rpc("eduverse_class_board_check", { p_class: b.id }).then(function (r) {
    if (!r || !b.root.isConnected) return;
    var openPoll = all(b).some(function (m) { return m.poll && !m.poll.closed && m.poll.counts; });
    var archChanged = typeof r.archived === "boolean" && b.data && r.archived !== !!b.data["class"].archived;
    if (r.rev !== b.rev || r.unread > 0 || archChanged || (openPoll && b.ticks % 2 === 0)) load(b, true);
    else { setUnread(b.id, r.unread); times(b); }
  }, function (e) { if (e.refused) load(b, true); });   /* removed from the class, or the class is gone: show it */
}
document.addEventListener("visibilitychange", function () {
  if (document.hidden) return;
  Object.keys(BOARDS).forEach(function (id) { var b = BOARDS[id]; if (b.root.isConnected && b.loaded && Date.now() - b.at > 10000) tick(b, true); });
  if (Date.now() - UN.at > 60000) unreadFetch();
});

/* ------------------------------------------------------------------ loading */
function all(b) { return b.data ? b.data.pinned.concat(b.data.messages) : []; }
function find(b, id) { return all(b).filter(function (m) { return m.id === id; })[0] || null; }
function put(b, m) {
  b.mut++;
  if (!b.data || !m || !m.id) return;
  ["pinned", "messages"].forEach(function (k) { b.data[k] = b.data[k].map(function (x) { return x.id === m.id ? m : x; }); });
}
function drop(b, id) { b.mut++; if (!b.data) return; ["pinned", "messages"].forEach(function (k) { b.data[k] = b.data[k].filter(function (x) { return x.id !== id; }); }); }
function page(b) { return (b.data && b.data.limits && Number(b.data.limits.page)) || 30; }

/* quiet = keep what is on screen while asking (a refresh); otherwise show "Loading…" */
function load(b, quiet, fresh) {
  if (b.loading) return b.loading;
  var want = b.data && quiet && !fresh ? b.data.messages.length : 0, filter = b.filter, got = null, mut0 = b.mut;
  if (!quiet) { b.err = ""; if (!b.loaded) paint(b); else status(b, "Loading…"); }
  function more(before) {
    return rpc("eduverse_class_board", before ? { p_class: b.id, p_filter: filter, p_before: before, p_limit: 60 } : { p_class: b.id, p_filter: filter, p_limit: want > page(b) ? 60 : null }).then(function (d) {
      if (!d || !Array.isArray(d.messages) || !d["class"] || !d.role) { var odd = new Error("Something went wrong. Please try again."); throw odd; }
      if (!got) got = d; else { got.messages = got.messages.concat(d.messages); got.more = d.more; }
      /* the teacher changed something and more than one page is open: read the further pages again too */
      if (d.more && got.messages.length < want && got.messages.length < 600 && d.messages.length) return more(d.messages[d.messages.length - 1].seq);
      return got;
    });
  }
  b.loading = more(null).then(function (d) {
    b.loading = null;
    /* the view was changed, or a message was changed, while this answer was on its way: it is out of date, ask again */
    if (filter !== b.filter) return load(b, quiet, true);
    if (mut0 !== b.mut) return load(b, quiet);
    var first = !b.loaded, okId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    d.messages = d.messages.filter(function (m) { return m && okId.test(m.id); });
    d.pinned = (Array.isArray(d.pinned) ? d.pinned : []).filter(function (m) { return m && okId.test(m.id); });
    b.setup = false; b.err = ""; b.loaded = true; b.at = Date.now(); b.role = d.role; b.rev = d.rev; b.data = d;
    all(b).forEach(function (m) { if (m.is_new) b.news[m.id] = 1; });
    /* something "not sent yet" that did arrive after all (the answer was lost on the way): the board has it, forget the copy */
    var keys = {}; all(b).forEach(function (m) { if (m.key) keys[m.key] = 1; });
    var n0 = b.pending.length; b.pending = b.pending.filter(function (p) { return p.state === "sending" || !keys[p.key]; });
    if (n0 !== b.pending.length) saveStore(b);
    setUnread(b.id, d.role === "student" ? d.unread : 0);
    paint(b); if (!quiet && !first) status(b, "");
    start(b);   /* (again, after "Try again" brought a closed board back) */
    tell(b); planRead(b);
    return d;
  }, function (e) {
    b.loading = null;
    if (e.setup) { b.setup = true; b.setupAt = Date.now(); stop(b); UN.setup = true; }
    else if (!b.loaded || e.refused) { b.err = e.message; if (e.refused) { b.loaded = false; b.data = null; stop(b); setUnread(b.id, 0); } }
    else if (!quiet) status(b, e.message, true);
    paint(b); tell(b);
    throw e;
  });
  b.loading.catch(function () { });
  return b.loading;
}
function older(b) {
  if (b.olderBusy || !b.data || !b.data.more || !b.data.messages.length) return;
  var filter = b.filter, last = b.data.messages[b.data.messages.length - 1];
  b.olderBusy = true; paintMore(b);
  rpc("eduverse_class_board", { p_class: b.id, p_filter: filter, p_before: last.seq }).then(function (d) {
    b.olderBusy = false; if (filter !== b.filter || !b.data) return;
    var have = {}; b.data.messages.forEach(function (m) { have[m.id] = 1; });
    var add = (d.messages || []).filter(function (m) { return !have[m.id]; });
    b.data.messages = b.data.messages.concat(add); b.data.more = !!d.more;
    paintList(b); status(b, add.length ? plural(add.length, "older message", "older messages") + " added below." : "There are no older messages.");
    var firstNew = add[0] && b.root.querySelector('.cbMsg[data-id="' + add[0].id + '"]'); if (firstNew) { firstNew.setAttribute("tabindex", "-1"); firstNew.focus({ preventScroll: true }); }
  }, function (e) { b.olderBusy = false; paintMore(b); status(b, e.setup ? "The class board is almost ready." : e.message, true); });
}
/* "seen": the newest messages were on screen for a moment */
function planRead(b) {
  clearTimeout(b.readTimer);
  if (!b.data || b.role !== "student" || !(b.data.unread > 0) || b.filter !== "all") return;
  b.readTimer = setTimeout(function () {
    if (!b.data || !inView(el(b, "list"))) { if (b.root.isConnected) planRead(b); return; }
    var top = b.data.top;
    rpc("eduverse_class_board_read", { p_class: b.id, p_seq: top }).then(function (r) {
      if (!b.data || !r) return;
      b.data.unread = Number(r.unread) || 0; b.data.last_read = Math.max(b.data.last_read || 0, top);
      setUnread(b.id, b.data.unread); tell(b);
    }, function () { });
  }, TUNE.read);
}

/* ------------------------------------------------------------------ unread counts (class cards and the menu) */
var UN = { map: {}, at: 0, setup: false, busy: null };
function fire() {
  try { document.dispatchEvent(new CustomEvent("ev-classboard")); } catch (e) { }
  navBadge();
}
function setUnread(id, n) { n = Math.max(0, Number(n) || 0); if ((UN.map[id] || 0) === n) return; UN.map[id] = n; fire(); }
function total() { var t = 0; Object.keys(UN.map).forEach(function (k) { t += UN.map[k] || 0; }); return t; }
function unreadFetch() {
  sameUser();
  if (!LV.hasSession() || UN.setup) return Promise.resolve(UN.map);
  if (UN.busy) return UN.busy;
  var who = OWNER;
  UN.busy = rpc("eduverse_class_unread").then(function (r) {
    if (who !== OWNER) return UN.map;                     /* the account changed while this was on its way */
    UN.busy = null; UN.at = Date.now();
    var m = {}; (Array.isArray(r) ? r : []).forEach(function (x) { if (x && x.id) m[x.id] = Math.max(0, Number(x.unread) || 0); });
    var same = JSON.stringify(m) === JSON.stringify(UN.map); UN.map = m; if (!same) fire();
    return m;
  }, function (e) { if (who !== OWNER) return UN.map; UN.busy = null; UN.at = Date.now(); if (e.setup) UN.setup = true; return UN.map; });
  return UN.busy;
}
function navBadge() {
  if (!EV.nav || !EV.nav.badge) return;
  /* registering again makes the menu draw the number again */
  EV.nav.badge("classes", function () { if (!LV.hasSession()) return ""; sameUser(); var n = total(); return n > 99 ? "99+" : n || ""; });
}
setTimeout(function () { navBadge(); if (LV.hasSession()) unreadFetch(); }, 1200);
setInterval(function () { if (!document.hidden && LV.hasSession() && Date.now() - UN.at > TUNE.unread - 1000) unreadFetch(); }, TUNE.unread);

/* ------------------------------------------------------------------ drawing: the frame */
function paint(b) {
  var r = b.root;
  if (b.setup) { frame(b, "setup", '<div class="cbBox" role="status"><b>The class board is almost ready</b><span>Messages from your teacher will show here soon. Please check back later.</span></div>'); return; }
  if (!b.loaded && b.err) { frame(b, "err", '<div class="cbBox" role="alert"><b>Could not open the class board</b><span>' + esc(b.err) + '</span><button class="btn gold sm" type="button" data-cb="retry">Try again</button></div>'); return; }
  if (!b.loaded) { frame(b, "load", '<div class="cbBox" role="status"><b>Loading the class board…</b></div>'); return; }
  var d = b.data, teacher = b.role === "teacher", arch = !!d["class"].archived, key = "ok|" + b.role + "|" + arch;
  if (b.frame !== key) {
    frame(b, key,
      '<div class="cbHead"><h3 id="' + b.uid + 'H">📣 Class board</h3><div class="row"><span class="cbSync" data-el="sync"></span><button class="btn ghost sm" type="button" data-cb="refresh">↻ Refresh</button></div></div>' +
      (arch ? '<p class="cbBanner">📦 This class is archived, so its board is read only.' + (teacher ? " Restore the class to write to it again." : "") + "</p>" : "") +
      (teacher ? "" : '<p class="cbNote">Only your teacher writes here. You can tap <b>Got it</b>, star a message for later and vote in polls.</p>') +
      (teacher && !arch ? '<div data-el="compose"></div>' : "") +
      '<div class="cbFilters" role="group" aria-label="Which messages to show" data-el="filters"></div>' +
      '<div class="cbStatus" role="status" aria-live="polite" data-el="status" tabindex="-1"></div>' +
      '<div class="cbList" data-el="list"></div><div class="cbMore" data-el="more"></div>');
    r.setAttribute("aria-labelledby", b.uid + "H"); r.removeAttribute("aria-label");
    if (teacher && !arch) paintCompose(b);
  }
  paintFilters(b); paintList(b); sync(b);
}
function frame(b, key, html) {
  if (b.frame === key && key !== "err") return;
  if (b.frame.indexOf("ok|") === 0) readDraft(b);
  b.frame = key; b.root.innerHTML = html;
  if (key.indexOf("ok|") !== 0) { b.root.setAttribute("aria-label", "Class board"); b.root.removeAttribute("aria-labelledby"); }
}
function el(b, name) { return b.root.querySelector('[data-el="' + name + '"]'); }
function sync(b) { var s = el(b, "sync"); if (s) s.textContent = b.at ? "Updated " + ago(new Date(b.at).toISOString()) : ""; }
function times(b) {
  [].forEach.call(b.root.querySelectorAll("time[datetime]"), function (t) { var a = ago(t.getAttribute("datetime")); if (t.textContent !== a) t.textContent = a; });
  sync(b);
}
function status(b, text, bad, undo) {
  var s = el(b, "status"); if (!s) { if (text) EV.toast(text); return; }
  s.innerHTML = text ? "<span" + (bad ? ' style="color:var(--bad)"' : "") + ">" + esc(text) + "</span>" + (undo ? ' <button class="btn sm" type="button" data-cb="undo">Undo</button>' : "") : "";
  b.undo = undo || null;
}
function paintFilters(b) {
  var f = el(b, "filters"); if (!f) return; var d = b.data;
  var items = [["all", "All"], ["starred", "★ Starred" + (d.starred_n ? " (" + num(d.starred_n) + ")" : "")], ["polls", "📊 Polls"], ["hidden", "Hidden" + (d.hidden_n ? " (" + num(d.hidden_n) + ")" : "")]];
  var html = items.map(function (x) { return '<button type="button" data-cb="filter" data-f="' + x[0] + '" data-fk="filter:' + x[0] + '" aria-pressed="' + (b.filter === x[0]) + '">' + x[1] + "</button>"; }).join("");
  if (f.innerHTML !== html) { var fk = focusKey(b); f.innerHTML = html; refocus(b, fk); }
}

/* ------------------------------------------------------------------ drawing: the teacher's writing box */
function lim(b, k, d) { return (b.data && b.data.limits && Number(b.data.limits[k])) || d; }
function readDraft(b) {
  var c = el(b, "compose"); if (!c) return;
  var t = c.querySelector('[data-in="text"]'); if (t) b.draft.text = t.value;
  var p = b.draft.poll; if (!p) return;
  var q = c.querySelector('[data-in="q"]'); if (q) p.q = q.value;
  [].forEach.call(c.querySelectorAll('[data-in="opt"]'), function (i) { p.opts[Number(i.dataset.i)] = i.value; });
  var m = c.querySelector('[data-in="multi"]'); if (m) p.multi = m.checked;
  var cl = c.querySelector('[data-in="close"]'); if (cl) p.close = cl.value;
}
function paintCompose(b, focusSel) {
  var c = el(b, "compose"); if (!c) return;
  var d = b.draft, p = d.poll, u = b.uid, max = lim(b, "body_max", 1000), optMax = lim(b, "poll_opts_max", 6), optMin = lim(b, "poll_opts_min", 2);
  var h = '<form class="cbForm" novalidate data-form="compose">' +
    '<label class="field" for="' + u + 'T">Message to the class<textarea id="' + u + 'T" data-in="text" rows="3" autocomplete="off" aria-describedby="' + u + 'C ' + u + 'S" placeholder="For example: Bring your lab coat on Thursday.">' + esc(d.text) + "</textarea></label>";
  if (p) {
    h += '<fieldset class="cbPollEd"><legend>📊 Poll</legend>' +
      '<label class="field" for="' + u + 'Q">Question<input type="text" id="' + u + 'Q" data-in="q" maxlength="' + lim(b, "poll_q_max", 200) + '" autocomplete="off" value="' + esc(p.q) + '" placeholder="For example: Which day suits you for revision?"></label>' +
      p.opts.map(function (o, i) {
        return '<div class="cbOptRow"><label class="field" for="' + u + "O" + i + '">Choice ' + (i + 1) + '<input type="text" id="' + u + "O" + i + '" data-in="opt" data-i="' + i + '" maxlength="' + lim(b, "poll_opt_max", 80) + '" autocomplete="off" value="' + esc(o) + '"></label>' +
          (p.opts.length > optMin ? '<button class="cbX" type="button" data-cb="opt-del" data-i="' + i + '" aria-label="Remove choice ' + (i + 1) + '">✕</button>' : "") + "</div>";
      }).join("") +
      '<div class="row">' + (p.opts.length < optMax ? '<button class="btn sm" type="button" data-cb="opt-add">＋ Add a choice</button>' : '<span class="small muted">A poll can have up to ' + optMax + " choices.</span>") + "</div>" +
      '<label class="cbCheck" for="' + u + 'M"><input type="checkbox" id="' + u + 'M" data-in="multi"' + (p.multi ? " checked" : "") + "> Students can choose more than one</label>" +
      '<label class="field" for="' + u + 'Cl">The poll closes<select id="' + u + 'Cl" data-in="close">' +
      [["", "When I close it"], ["60", "In 1 hour"], ["1440", "In 1 day"], ["4320", "In 3 days"], ["10080", "In 1 week"]].map(function (o) { return '<option value="' + o[0] + '"' + (p.close === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
      '<p class="cbPNote">Votes are anonymous. You see the totals and how many students have not voted yet, not who chose what.</p>' +
      '<div class="row"><button class="btn ghost sm" type="button" data-cb="poll-off">Remove the poll</button></div></fieldset>';
  }
  h += '<div class="cbFoot"><span class="cbCount" id="' + u + 'C" data-el="count"></span><div class="row">' +
    (p ? "" : '<button class="btn sm" type="button" data-cb="poll-on">📊 Add a poll</button>') +
    '<button class="btn gold" type="submit" data-cb="send" data-el="send">Send to class</button></div></div>' +
    '<div class="cbSay" id="' + u + 'S" role="status" aria-live="polite" data-el="say"></div></form>';
  c.innerHTML = h;
  count(b); sendState(b);
  if (b.say) { say(b, b.say[0], b.say[1]); }
  if (focusSel) { var f = c.querySelector(focusSel); if (f) f.focus(); }
}
function count(b) {
  var c = el(b, "count"), t = b.root.querySelector('[data-in="text"]'); if (!c || !t) return;
  var n = clean(t.value).length, max = lim(b, "body_max", 1000);
  c.textContent = num(n) + " / " + num(max); c.classList.toggle("over", n > max);
}
function sendState(b) { var s = el(b, "send"); if (s) { s.disabled = b.sending > 0; s.textContent = b.sending > 0 ? "Sending…" : "Send to class"; } }
function say(b, text, kind) {
  b.say = text ? [text, kind] : null;
  var s = el(b, "say"); if (!s) { if (text) EV.toast(text); return; }
  s.textContent = text || ""; s.className = "cbSay" + (kind ? " " + kind : "");
}
function pollFromDraft(b) {
  var p = b.draft.poll; if (!p) return { poll: null };
  var q = oneLine(p.q), opts = p.opts.map(oneLine).filter(Boolean), low = opts.map(function (o) { return o.toLowerCase(); });
  if (!q) return { err: "Write the question for your poll.", focus: '[data-in="q"]' };
  if (opts.length < lim(b, "poll_opts_min", 2)) return { err: "A poll needs at least " + lim(b, "poll_opts_min", 2) + " choices.", focus: '[data-in="opt"]' };
  if (low.some(function (o, i) { return low.indexOf(o) !== i; })) return { err: "Two choices of your poll are the same. Please change one.", focus: '[data-in="opt"]' };
  var bad = badText(q, "poll question") || opts.map(function (o) { return badText(o, "poll choice"); }).filter(Boolean)[0];
  if (bad) return { err: bad, focus: '[data-in="q"]' };
  var out = { q: q, options: opts, multi: !!p.multi };
  if (p.close) out.closes_at = new Date(Date.now() + Number(p.close) * 60000).toISOString();
  return { poll: out };
}

/* ------------------------------------------------------------------ sending */
function send(b) {
  if (b.sending > 0) return;                       /* one at a time: a second tap does nothing */
  readDraft(b);
  var text = clean(b.draft.text), max = lim(b, "body_max", 1000), pr = pollFromDraft(b);
  if (pr.err) { say(b, pr.err, "bad"); focusIn(b, pr.focus); return; }
  if (!text && !pr.poll) { say(b, "Write a message first.", "bad"); focusIn(b, '[data-in="text"]'); return; }
  if (text.length > max) { say(b, "Your message is too long. It can have up to " + num(max) + " characters (it has " + num(text.length) + ").", "bad"); focusIn(b, '[data-in="text"]'); return; }
  var bad = badText(text, "message"); if (bad) { say(b, bad, "bad"); focusIn(b, '[data-in="text"]'); return; }
  var p = { key: newKey(), body: text, poll: pr.poll, draftPoll: b.draft.poll, at: Date.now(), state: "sending", err: "" };
  b.pending.unshift(p); b.draft = { text: "", poll: null };
  if (b.filter !== "all") { b.filter = "all"; load(b, true, true); }
  saveStore(b); say(b, "", ""); paintCompose(b, '[data-in="text"]'); deliver(b, p);
}
function deliver(b, p) {
  p.state = "sending"; p.err = ""; b.sending++; sendState(b); paintList(b);
  rpc("eduverse_class_board_send", p.poll ? { p_class: b.id, p_body: p.body, p_key: p.key, p_poll: p.poll } : { p_class: b.id, p_body: p.body, p_key: p.key }, TUNE.send).then(function (r) {
    b.sending--; b.pending = b.pending.filter(function (x) { return x !== p; });
    if (r && r.message && b.data) {
      if (!find(b, r.message.id) && b.filter === "all") { b.mut++; b.data.messages.unshift(r.message); if (!r.again) b.data.total = (b.data.total || 0) + 1; }
      else put(b, r.message);
      if (r.message.seq > (b.data.top || 0)) b.data.top = r.message.seq;
    }
    saveStore(b); sendState(b); paintList(b);
    say(b, r && r.gone ? "That message was deleted already, so it was not sent again." : "✓ Sent to the class.", r && r.gone ? "" : "good");
  }, function (e) {
    b.sending--;
    if (e.setup) { b.pending = b.pending.filter(function (x) { return x !== p; }); giveBack(b, p); b.setup = true; b.setupAt = Date.now(); saveStore(b); paint(b); tell(b); return; }
    if (e.refused) {
      /* the server said no in words (a rule or a limit): the text goes back into the box so it can be changed */
      b.pending = b.pending.filter(function (x) { return x !== p; });
      if (giveBack(b, p)) { saveStore(b); sendState(b); paintCompose(b, '[data-in="text"]'); paintList(b); say(b, e.message, "bad"); return; }
      b.pending.unshift(p); p.state = "failed"; p.err = e.message; p.refused = true;
    } else { p.state = "failed"; p.err = e.timeout ? "Not sent: that took too long. Your message is safe here." : "Not sent: " + e.message + " Your message is safe here."; }
    saveStore(b); sendState(b); paintList(b);
    say(b, "A message was not sent. You can try again below.", "bad");
  });
}
/* put an unsent message back into the writing box (only when the box is empty, so nothing is overwritten) */
function giveBack(b, p) {
  readDraft(b);
  if (clean(b.draft.text) || b.draft.poll) return false;
  b.draft.text = p.body;
  b.draft.poll = p.draftPoll || (p.poll ? { q: p.poll.q, opts: p.poll.options.slice(), multi: !!p.poll.multi, close: "" } : null);
  return true;
}
function focusIn(b, sel) { var n = sel && b.root.querySelector(sel); if (n) n.focus(); }

/* ------------------------------------------------------------------ drawing: the list */
function focusKey(b) { var a = document.activeElement; return a && b.root.contains(a) ? { k: a.getAttribute("data-fk"), s: a.selectionStart, e: a.selectionEnd, tag: a.tagName } : null; }
function refocus(b, fk) {
  if (!fk || !fk.k) return;
  var n = b.root.querySelector('[data-fk="' + fk.k + '"]');
  if (!n) { var m = b.root.querySelector('.cbMsg[data-id="' + fk.k.split(":")[1] + '"] [data-fk]'); n = m || el(b, "status"); }
  if (n && n !== document.activeElement) { try { n.focus({ preventScroll: true }); if (fk.tag === "TEXTAREA" && n.setSelectionRange && fk.s != null) n.setSelectionRange(fk.s, fk.e); } catch (e) { } }
}
function pendingHTML(b, p) {
  var failed = p.state === "failed", k = esc(p.key);
  return '<article class="cbMsg ' + (failed ? "fail" : "wait") + '" data-key="' + k + '" aria-label="' + (failed ? "Message not sent" : "Message being sent") + '">' +
    '<div class="cbMeta"><b>You</b>' + (failed ? '<span class="pill bad">Not sent</span>' : '<span class="pill">Sending…</span>') + "</div>" +
    (p.body ? '<div class="cbBody">' + esc(p.body) + "</div>" : "") +
    (p.poll ? '<div class="cbPoll"><p class="cbPQ">📊 ' + esc(p.poll.q) + '</p><p class="cbPNote">' + p.poll.options.map(esc).join(" · ") + "</p></div>" : "") +
    (failed ? '<p class="cbStats" role="alert" style="color:var(--bad)">' + esc(p.err || "Not sent.") + "</p>" +
      '<div class="cbActs">' + (p.refused ? "" : '<button class="btn gold sm" type="button" data-cb="resend" data-key="' + k + '" data-fk="resend:' + k + '">Try again</button>') +
      '<button class="btn sm" type="button" data-cb="unsent-edit" data-key="' + k + '" data-fk="uedit:' + k + '">Edit</button>' +
      '<button class="btn ghost sm" type="button" data-cb="unsent-drop" data-key="' + k + '" data-fk="udrop:' + k + '">Discard</button></div>' : "") +
    "</article>";
}
function pollHTML(b, m) {
  var p = m.poll, id = m.id, teacher = b.role === "teacher", arch = !!b.data["class"].archived, counts = p.counts, voted = (p.mine || []).length > 0;
  var canVote = !teacher && !p.closed && !arch, form = canVote && (!voted || b.ui.revote[id]);
  var h = '<div class="cbPoll" role="group" aria-labelledby="' + b.uid + "PQ" + id + '"><p class="cbPQ" id="' + b.uid + "PQ" + id + '">📊 ' + esc(p.q) + "</p>";
  if (form) {
    var sel = b.ui.sel[id] || p.mine || [];
    h += '<fieldset class="cbPF"><legend class="sr">' + (p.multi ? "Choose one or more answers" : "Choose one answer") + "</legend>" +
      p.options.map(function (o, i) {
        return '<label class="cbOpt"><input type="' + (p.multi ? "checkbox" : "radio") + '" name="' + b.uid + "P" + id + '" value="' + i + '" data-in="choice" data-id="' + id + '" data-fk="choice:' + id + ":" + i + '"' + (sel.indexOf(i) >= 0 ? " checked" : "") + "><span>" + esc(o) + "</span></label>";
      }).join("") + "</fieldset>" +
      '<div class="cbActs"><button class="btn teal sm" type="button" data-cb="vote" data-id="' + id + '" data-fk="vote:' + id + '"' + (b.ui.busy["vote" + id] ? " disabled" : "") + ">" + (voted ? "Save my vote" : "Vote") + "</button>" +
      (voted ? '<button class="btn ghost sm" type="button" data-cb="revote-off" data-id="' + id + '" data-fk="revoteoff:' + id + '">Cancel</button>' : "") + "</div>" +
      '<p class="cbPNote">' + (p.multi ? "You can choose more than one. " : "") + (voted ? "" : "You will see the results after you vote. ") + "Votes are anonymous: your teacher sees totals only." +
      (p.closes_at ? " Closes in " + esc(until(p.closes_at)) + "." : "") + "</p>";
  } else if (counts) {
    var base = Math.max(1, Number(p.voters) || 0);
    h += '<ul class="cbBars">' + p.options.map(function (o, i) {
      var n = Number(counts[i]) || 0, pc = Math.round(100 * n / base), mine = (p.mine || []).indexOf(i) >= 0;
      return "<li" + (mine ? ' class="mine"' : "") + '><div class="cbBarTop"><span>' + esc(o) + (mine ? ' <span class="pill gold">✓ Your vote</span>' : "") + "</span><span>" + plural(n, "vote", "votes") + " · " + pc + '%</span></div><div class="cbBar" aria-hidden="true"><i style="width:' + pc + '%"></i></div></li>';
    }).join("") + "</ul>";
    var line = teacher ? num(p.voters) + " of " + plural(p.members, "student has", "students have") + " voted" + (p.closed ? "" : " · " + (p.waiting ? num(p.waiting) + " " + (p.waiting === 1 ? "has" : "have") + " not voted yet" : "everyone has voted"))
      : plural(p.voters, "student has", "students have") + " voted";
    h += '<p class="cbPNote">' + line + " · " + (p.closed ? "<b>Poll closed</b>" : p.closes_at ? "Closes in " + esc(until(p.closes_at)) : "Open") + (p.multi ? " · More than one choice allowed" : "") + (teacher ? " · Anonymous" : "") + "</p>";
    var acts = "";
    if (canVote && voted) acts += '<button class="btn sm" type="button" data-cb="revote" data-id="' + id + '" data-fk="revote:' + id + '">Change my vote</button>';
    if (teacher && !p.closed && !arch) acts += '<button class="btn sm" type="button" data-cb="ask" data-what="close" data-id="' + id + '" data-fk="askclose:' + id + '">Close the poll</button>';
    if (acts) h += '<div class="cbActs">' + acts + "</div>";
  } else {
    h += '<p class="cbPNote">' + p.options.map(esc).join(" · ") + "</p>";
  }
  return h + "</div>";
}
function msgHTML(b, m) {
  var id = m.id, teacher = b.role === "teacher", arch = !!b.data["class"].archived, ui = b.ui, edit = ui.edit[id], isNew = !!(m.is_new || b.news[id]);
  var who = teacher ? "You" : esc(b.data["class"].teacher || "Your teacher");
  var long = m.body.length > 480 || m.body.split("\n").length > 8, open = !!ui.open[id];
  var h = '<article class="cbMsg' + (m.pinned ? " pin" : "") + (isNew ? " isNew" : "") + '" data-id="' + id + '" aria-labelledby="' + b.uid + "W" + id + '">' +
    '<div class="cbMeta"><b id="' + b.uid + "W" + id + '">📣 ' + who + '</b><time datetime="' + esc(m.at) + '" title="' + esc(fullTime(m.at)) + '">' + esc(ago(m.at)) + "</time>" +
    (isNew ? '<span class="pill gold">New</span>' : "") + (m.pinned ? '<span class="pill gold">📌 Pinned</span>' : "") + (m.edited_at ? '<span class="pill" title="Edited ' + esc(fullTime(m.edited_at)) + '">edited</span>' : "") +
    (m.hidden ? '<span class="pill">Hidden for you</span>' : "") + "</div>";
  if (edit) {
    var max = lim(b, "body_max", 1000), n = clean(edit.text).length;
    h += '<div class="cbEdit"><label class="field" for="' + b.uid + "E" + id + '">Change your message<textarea id="' + b.uid + "E" + id + '" data-in="edit" data-id="' + id + '" data-fk="edit:' + id + '" rows="4">' + esc(edit.text) + "</textarea></label>" +
      '<div class="cbFoot"><span class="cbCount' + (n > max ? " over" : "") + '" data-el="ecount">' + num(n) + " / " + num(max) + '</span><div class="row"><button class="btn ghost sm" type="button" data-cb="edit-off" data-id="' + id + '" data-fk="editoff:' + id + '">Cancel</button>' +
      '<button class="btn gold sm" type="button" data-cb="edit-save" data-id="' + id + '" data-fk="editsave:' + id + '"' + (ui.busy["edit" + id] ? " disabled" : "") + ">Save changes</button></div></div>" +
      '<div class="cbSay' + (edit.err ? " bad" : "") + '" role="status" aria-live="polite">' + esc(edit.err || (m.poll ? "The poll itself cannot be changed. To change it, delete this message and send a new one." : "Everyone will see that this message was edited.")) + "</div></div>";
  } else if (m.body) {
    h += '<div class="cbBody' + (long && !open ? " clamp" : "") + '" id="' + b.uid + "B" + id + '">' + esc(m.body) + "</div>" +
      (long ? '<button class="cbLink" type="button" data-cb="open" data-id="' + id + '" data-fk="open:' + id + '" aria-expanded="' + open + '" aria-controls="' + b.uid + "B" + id + '">' + (open ? "Show less" : "Show more") + "</button>" : "");
  }
  if (m.poll) h += pollHTML(b, m);
  if (teacher && m.stats) h += '<p class="cbStats">👀 Seen by <b>' + num(m.stats.seen) + "</b> of " + num(m.stats.members) + " · ✓ <b>" + num(m.stats.got) + "</b> got it</p>";
  if (!edit) {
    var acts = "";
    if (!teacher && !arch) acts += '<button class="btn sm got" type="button" data-cb="got" data-id="' + id + '" data-fk="got:' + id + '" aria-pressed="' + !!m.got + '">' + (m.got ? "✓ Got it" : "Got it") + "</button>";
    acts += '<button class="btn sm" type="button" data-cb="star" data-id="' + id + '" data-fk="star:' + id + '" aria-pressed="' + !!m.starred + '">' + (m.starred ? "★ Starred" : "☆ Star") + "</button>";
    if (teacher) {
      if (!arch) acts += '<button class="btn sm" type="button" data-cb="pin" data-id="' + id + '" data-fk="pin:' + id + '"' + (ui.busy["pin" + id] ? " disabled" : "") + ">" + (m.pinned ? "Take pin off" : "📌 Pin") + "</button>" +
        '<button class="btn sm" type="button" data-cb="edit" data-id="' + id + '" data-fk="editbtn:' + id + '">✏️ Edit</button>';
      acts += '<button class="btn ghost sm" type="button" data-cb="more" data-id="' + id + '" data-fk="more:' + id + '" aria-expanded="' + !!ui.more[id] + '">More</button>';
      if (ui.more[id]) acts += '<button class="btn ghost sm" type="button" data-cb="hide" data-id="' + id + '" data-fk="hide:' + id + '">' + (m.hidden ? "Show again" : "Hide for me") + "</button>" +
        '<button class="btn bad sm" type="button" data-cb="ask" data-what="delete" data-id="' + id + '" data-fk="askdelete:' + id + '">🗑 Delete for everyone</button>';
    } else acts += '<button class="btn ghost sm" type="button" data-cb="hide" data-id="' + id + '" data-fk="hide:' + id + '">' + (m.hidden ? "Show again" : "Hide for me") + "</button>";
    h += '<div class="cbActs">' + acts + "</div>";
  }
  if (ui.ask && ui.ask.id === id) {
    h += ui.ask.what === "delete"
      ? '<div class="cbAsk" role="group" aria-label="Delete this message?"><p><b>Delete this message for everyone?</b> It disappears for the whole class' + (m.poll ? ", with its poll and votes" : "") + '. This cannot be undone.</p><div class="cbActs"><button class="btn bad sm" type="button" data-cb="delete" data-id="' + id + '" data-fk="delete:' + id + '"' + (ui.busy["delete" + id] ? " disabled" : "") + '>Yes, delete for everyone</button><button class="btn sm" type="button" data-cb="ask-off" data-id="' + id + '" data-fk="askoff:' + id + '">No, keep it</button></div></div>'
      : '<div class="cbAsk calm" role="group" aria-label="Close this poll?"><p><b>Close this poll now?</b> Nobody can vote or change a vote after that. Everyone will see the results.</p><div class="cbActs"><button class="btn gold sm" type="button" data-cb="close" data-id="' + id + '" data-fk="close:' + id + '"' + (ui.busy["close" + id] ? " disabled" : "") + '>Yes, close it</button><button class="btn sm" type="button" data-cb="ask-off" data-id="' + id + '" data-fk="askoff:' + id + '">No, keep it open</button></div></div>';
  }
  return h + "</article>";
}
function emptyHTML(b) {
  var t = b.role === "teacher";
  if (b.filter === "starred") return '<div class="cbBox"><b>No starred messages</b><span>Tap ☆ Star on a message to keep it here. Only you see your stars.</span></div>';
  if (b.filter === "hidden") return '<div class="cbBox"><b>Nothing is hidden</b><span>A message you hide for yourself waits here. You can bring it back at any time.</span></div>';
  if (b.filter === "polls") return '<div class="cbBox"><b>No polls yet</b><span>' + (t ? "Tap “Add a poll” when you write a message." : "When your teacher asks the class a question, you can vote here.") + "</span></div>";
  return '<div class="cbBox"><b>No messages yet</b><span>' + (t ? (b.data["class"].archived ? "Nothing was written on this board." : "Write the first message above. Everyone in the class will see it here.") : "When your teacher writes to the class, you will see it here.") + "</span></div>";
}
function paintList(b) {
  var list = el(b, "list"); if (!list || !b.data) return;
  var d = b.data, h = "", fk = focusKey(b), pend = b.filter === "all" ? b.pending : [];
  h += pend.map(function (p) { return pendingHTML(b, p); }).join("");
  if (d.pinned.length) h += '<h4 class="cbSec">📌 Pinned</h4>' + d.pinned.map(function (m) { return msgHTML(b, m); }).join("") + (d.messages.length ? '<h4 class="cbSec">Messages</h4>' : "");
  var wasNew = false, anyNew = b.filter === "all" && d.messages.some(function (m) { return m.is_new || b.news[m.id]; });
  d.messages.forEach(function (m, i) {
    var isNew = !!(m.is_new || b.news[m.id]);
    if (anyNew && i === 0 && isNew) h += '<div class="cbDiv new" role="separator">New</div>';
    if (anyNew && wasNew && !isNew) h += '<div class="cbDiv" role="separator">Earlier</div>';
    wasNew = isNew; h += msgHTML(b, m);
  });
  if (!pend.length && !d.pinned.length && !d.messages.length) h = emptyHTML(b);
  if (list.__h !== h) { list.innerHTML = h; list.__h = h; refocus(b, fk); }
  paintMore(b);
}
function paintMore(b) {
  var m = el(b, "more"); if (!m || !b.data) return;
  var h = b.data.more ? '<button class="btn sm" type="button" data-cb="older"' + (b.olderBusy ? " disabled" : "") + ">" + (b.olderBusy ? "Loading…" : "Show older messages") + "</button>" : "";
  if (m.innerHTML !== h) { var had = m.contains(document.activeElement); m.innerHTML = h; if (had && m.firstChild) m.firstChild.focus({ preventScroll: true }); }
}

/* ------------------------------------------------------------------ actions on a message */
function fail(b, e) { status(b, e.setup ? "The class board is almost ready." : e.message, true); }
function mark(b, id, what) {
  var m = find(b, id); if (!m || b.ui.busy["mark" + id]) return;
  var body = { p_message: id }, before = { starred: m.starred, hidden: m.hidden, got: m.got };
  if (what === "star") { m.starred = !m.starred; body.p_star = m.starred; }
  if (what === "got") { m.got = !m.got; body.p_got = m.got; }
  if (what === "hide") { m.hidden = !m.hidden; body.p_hide = m.hidden; }
  b.ui.busy["mark" + id] = 1; paintList(b);
  rpc("eduverse_class_board_mark", body).then(function (r) {
    delete b.ui.busy["mark" + id];
    if (!b.data) return;
    if (r && r.id) put(b, r);
    var now = find(b, id) || m, d = b.data;
    if (what === "star" && !now.hidden) d.starred_n = Math.max(0, (d.starred_n || 0) + (now.starred ? 1 : -1));
    if (what === "hide") {
      d.hidden_n = Math.max(0, (d.hidden_n || 0) + (now.hidden ? 1 : -1));
      if (now.starred) d.starred_n = Math.max(0, (d.starred_n || 0) + (now.hidden ? -1 : 1));
      if (now.hidden !== (b.filter === "hidden")) drop(b, id);                 /* it no longer belongs in this view */
      delete b.ui.more[id];
      status(b, now.hidden ? "Hidden for you. It is under “Hidden” if you want it back." : "The message is back on your board.", false, { id: id, hide: !now.hidden });
      if (!now.hidden && b.filter === "hidden") load(b, true);
    } else if (what === "got") status(b, now.got ? "Thanks. Your teacher can see how many students got it." : "");
    paintFilters(b); paintList(b);
  }, function (e) {
    delete b.ui.busy["mark" + id]; m.starred = before.starred; m.hidden = before.hidden; m.got = before.got;
    paintList(b); fail(b, e); if (e.refused && /not found/i.test(e.message)) load(b, true);
  });
}
function undo(b) {
  var u = b.undo; if (!u) return; status(b, "");
  rpc("eduverse_class_board_mark", { p_message: u.id, p_hide: u.hide }).then(function () { load(b, true); status(b, u.hide ? "Hidden again." : "The message is back on your board."); }, function (e) { fail(b, e); });
}
function vote(b, id) {
  var m = find(b, id); if (!m || !m.poll || b.ui.busy["vote" + id]) return;
  var ch = [].map.call(b.root.querySelectorAll('input[data-in="choice"][data-id="' + id + '"]:checked'), function (i) { return Number(i.value); });
  if (!ch.length) { status(b, m.poll.multi ? "Choose at least one answer first." : "Choose an answer first.", true); return; }
  b.ui.busy["vote" + id] = 1; paintList(b);
  rpc("eduverse_class_poll_vote", { p_message: id, p_choices: ch }).then(function (r) {
    delete b.ui.busy["vote" + id]; delete b.ui.revote[id]; delete b.ui.sel[id];
    if (r && r.id) put(b, r);
    paintList(b); status(b, "✓ Your vote is in. You can change it until the poll closes."); focusIn(b, '[data-fk="revote:' + id + '"]');
  }, function (e) { delete b.ui.busy["vote" + id]; paintList(b); fail(b, e); if (e.refused) load(b, true); });
}
function teacherDo(b, id, kind, fn, body, okText) {
  if (b.ui.busy[kind + id]) return; b.ui.busy[kind + id] = 1; paintList(b);
  rpc(fn, body).then(function (r) {
    delete b.ui.busy[kind + id];
    if (kind === "delete") { drop(b, id); if (b.data) b.data.total = Math.max(0, (b.data.total || 1) - 1); b.ui.ask = null; paintList(b); status(b, okText); var s = el(b, "status"); if (s) { try { s.focus({ preventScroll: true }); } catch (e) { } } return; }
    if (kind === "close") b.ui.ask = null;
    if (r && r.id) put(b, r);
    if (kind === "pin") { status(b, r && r.pinned ? "📌 Pinned to the top for everyone." : "The pin is off."); load(b, true); return; }
    paintList(b); status(b, okText);
  }, function (e) { delete b.ui.busy[kind + id]; paintList(b); fail(b, e); if (e.refused && /not found/i.test(e.message)) load(b, true); });
}
function saveEdit(b, id) {
  var m = find(b, id), ed = b.ui.edit[id]; if (!m || !ed || b.ui.busy["edit" + id]) return;
  var text = clean(ed.text), max = lim(b, "body_max", 1000), err = "";
  if (!text && !m.poll) err = "Write a message first.";
  else if (text.length > max) err = "Your message is too long. It can have up to " + num(max) + " characters.";
  else err = badText(text, "message");
  if (err) { ed.err = err; paintList(b); return; }
  if (text === m.body) { delete b.ui.edit[id]; paintList(b); focusIn(b, '[data-fk="editbtn:' + id + '"]'); return; }
  b.ui.busy["edit" + id] = 1; ed.err = ""; paintList(b);
  rpc("eduverse_class_board_edit", { p_message: id, p_body: text }).then(function (r) {
    delete b.ui.busy["edit" + id]; delete b.ui.edit[id];
    if (r && r.id) put(b, r);
    paintList(b); status(b, "✓ Message changed."); focusIn(b, '[data-fk="editbtn:' + id + '"]');
  }, function (e) { delete b.ui.busy["edit" + id]; ed.err = e.setup ? "The class board is almost ready." : e.message; paintList(b); if (e.refused && /not found/i.test(e.message)) load(b, true); });
}

/* ------------------------------------------------------------------ clicks and keys */
function wire(b) {
  var r = b.root;
  r.addEventListener("submit", function (e) { e.preventDefault(); if (e.target.getAttribute("data-form") === "compose") send(b); });
  r.addEventListener("click", function (e) {
    var t = e.target.closest("[data-cb]"); if (!t || !r.contains(t)) return;
    var a = t.getAttribute("data-cb"), id = t.getAttribute("data-id"), p, i;
    if (a === "send") return;                                   /* the form's submit does it (also for the Enter key on a button) */
    if (a === "retry") { b.err = ""; load(b, false); return; }
    if (a === "refresh") { status(b, "Checking for new messages…"); load(b, true).then(function () { status(b, "Up to date."); }, function () { }); return; }
    if (a === "filter") { var f = t.getAttribute("data-f"); if (f !== b.filter) { b.filter = f; b.ui.ask = null; paintFilters(b); status(b, ""); load(b, true, true).then(function () { planRead(b); }, function () { }); } return; }
    if (a === "older") { older(b); return; }
    if (a === "undo") { undo(b); return; }
    if (a === "poll-on") { readDraft(b); b.draft.poll = emptyPoll(); saveStore(b); paintCompose(b, '[data-in="q"]'); return; }
    if (a === "poll-off") { readDraft(b); b.draft.poll = null; saveStore(b); paintCompose(b, '[data-cb="poll-on"]'); return; }
    if (a === "opt-add") { readDraft(b); if (b.draft.poll.opts.length < lim(b, "poll_opts_max", 6)) b.draft.poll.opts.push(""); saveStore(b); paintCompose(b, '[data-in="opt"][data-i="' + (b.draft.poll.opts.length - 1) + '"]'); return; }
    if (a === "opt-del") { readDraft(b); i = Number(t.getAttribute("data-i")); b.draft.poll.opts.splice(i, 1); saveStore(b); paintCompose(b, '[data-in="opt"][data-i="' + Math.min(i, b.draft.poll.opts.length - 1) + '"]'); return; }
    if (a === "resend" || a === "unsent-edit" || a === "unsent-drop") {
      p = b.pending.filter(function (x) { return x.key === t.getAttribute("data-key"); })[0]; if (!p) return;
      if (a === "resend") { if (b.sending > 0) return; deliver(b, p); return; }
      if (a === "unsent-edit") {
        if (!giveBack(b, p)) { say(b, "Send or clear the message you are writing first, then tap Edit again.", "bad"); focusIn(b, '[data-in="text"]'); return; }
        b.pending = b.pending.filter(function (x) { return x !== p; }); saveStore(b); paintCompose(b, '[data-in="text"]'); paintList(b); say(b, "Your message is back in the box. Change it and send it again.", ""); return;
      }
      b.pending = b.pending.filter(function (x) { return x !== p; }); saveStore(b); paintList(b); status(b, "The unsent message was discarded."); return;
    }
    if (a === "star" || a === "got" || a === "hide") { mark(b, id, a); return; }
    if (a === "open") { b.ui.open[id] = !b.ui.open[id]; paintList(b); return; }
    if (a === "more") { b.ui.more[id] = !b.ui.more[id]; paintList(b); return; }
    if (a === "vote") { vote(b, id); return; }
    if (a === "revote") { b.ui.revote[id] = 1; delete b.ui.sel[id]; paintList(b); focusIn(b, 'input[data-in="choice"][data-id="' + id + '"]:checked, input[data-in="choice"][data-id="' + id + '"]'); return; }
    if (a === "revote-off") { delete b.ui.revote[id]; delete b.ui.sel[id]; paintList(b); focusIn(b, '[data-fk="revote:' + id + '"]'); return; }
    if (a === "pin") { var m = find(b, id); if (m) teacherDo(b, id, "pin", "eduverse_class_board_pin", { p_message: id, p_on: !m.pinned }); return; }
    if (a === "edit") { var me = find(b, id); if (me) { b.ui.edit[id] = { text: me.body, err: "" }; b.ui.ask = null; paintList(b); focusIn(b, '[data-fk="edit:' + id + '"]'); } return; }
    if (a === "edit-off") { delete b.ui.edit[id]; paintList(b); focusIn(b, '[data-fk="editbtn:' + id + '"]'); return; }
    if (a === "edit-save") { saveEdit(b, id); return; }
    if (a === "ask") { b.ui.ask = { id: id, what: t.getAttribute("data-what") }; paintList(b); focusIn(b, '[data-fk="askoff:' + id + '"]'); return; }
    if (a === "ask-off") { var what = b.ui.ask && b.ui.ask.what; b.ui.ask = null; paintList(b); focusIn(b, '[data-fk="ask' + what + ":" + id + '"]'); return; }
    if (a === "delete") { teacherDo(b, id, "delete", "eduverse_class_board_delete", { p_message: id }, "The message was deleted for everyone."); return; }
    if (a === "close") { teacherDo(b, id, "close", "eduverse_class_poll_close", { p_message: id }, "The poll is closed. Everyone can see the results."); return; }
  });
  var saveSoon = null;
  r.addEventListener("input", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-in");
    if (k === "edit") { var ed = b.ui.edit[t.getAttribute("data-id")]; if (ed) { ed.text = t.value; var c = t.closest(".cbEdit").querySelector('[data-el="ecount"]'), n = clean(t.value).length, max = lim(b, "body_max", 1000); if (c) { c.textContent = num(n) + " / " + num(max); c.classList.toggle("over", n > max); } } return; }
    if (k === "text" || k === "q" || k === "opt" || k === "multi" || k === "close") {
      if (k === "text") count(b);
      if (b.say) say(b, "", "");
      clearTimeout(saveSoon); saveSoon = setTimeout(function () { readDraft(b); saveStore(b); }, 400);
    }
  });
  r.addEventListener("change", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-in");
    if (k === "choice") { var id = t.getAttribute("data-id"); b.ui.sel[id] = [].map.call(r.querySelectorAll('input[data-in="choice"][data-id="' + id + '"]:checked'), function (i) { return Number(i.value); }); }
    if (k === "multi" || k === "close") { readDraft(b); saveStore(b); }
  });
  r.addEventListener("keydown", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-in");
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (k === "text" || k === "q" || k === "opt") { e.preventDefault(); send(b); }
      else if (k === "edit") { e.preventDefault(); saveEdit(b, t.getAttribute("data-id")); }
      return;
    }
    if (e.key === "Enter" && (k === "q" || k === "opt")) e.preventDefault();      /* Enter in a one-line box must not send half a poll */
    if (e.key === "Escape") {
      if (k === "edit") { e.preventDefault(); var id = t.getAttribute("data-id"); delete b.ui.edit[id]; paintList(b); focusIn(b, '[data-fk="editbtn:' + id + '"]'); }
      else if (b.ui.ask && t.closest && t.closest(".cbAsk")) { e.preventDefault(); var a = b.ui.ask; b.ui.ask = null; paintList(b); focusIn(b, '[data-fk="ask' + a.what + ":" + a.id + '"]'); }
    }
  });
  window.addEventListener("pagehide", function () { if (b.frame.indexOf("ok|") === 0 && b.root.isConnected) { readDraft(b); saveStore(b); } });
}

/* ------------------------------------------------------------------ for other files */
EV.classBoard = {
  mount: mount,
  /* call just before the page around the board is drawn again: mount() then puts the keyboard back where it was */
  hold: function (id) {
    var b = BOARDS[id], a = document.activeElement; if (!b) return;
    b.held = a && b.root.contains(a) ? { el: a, s: /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== "checkbox" && a.type !== "radio" ? a.selectionStart : null, e: a.selectionEnd } : null;
  },
  info: function (id) {
    sameUser(); var b = board(id);
    if (b.loaded && b.data) return Promise.resolve({ role: b.role, "class": b.data["class"] });
    if (b.setup && Date.now() - b.setupAt < 60000) { var e = new Error("setup"); e.setup = true; return Promise.reject(e); }
    return load(b, false).then(function (d) { return { role: d.role, "class": d["class"] }; });
  },
  unread: function (id) { return UN.map[id] || 0; },
  total: total,
  refresh: function () { return unreadFetch(); },
  missing: function () { return UN.setup; },
  pill: function (n) { n = Number(n) || 0; return n > 0 ? '<span class="cbUn">' + (n > 99 ? "99+" : n) + '<span class="sr"> new ' + (n === 1 ? "message" : "messages") + "</span></span>" : ""; },
  /* for the tests: shorter waits, and a look inside */
  tune: function (o) { Object.keys(o || {}).forEach(function (k) { if (k in TUNE) TUNE[k] = o[k]; }); Object.keys(BOARDS).forEach(function (id) { var b = BOARDS[id]; if (b.timer) { clearInterval(b.timer); b.timer = setInterval(function () { tick(b); }, TUNE.poll); } }); },
  _board: function (id) { return BOARDS[id] || null; }, _clean: clean, _tick: function (id) { if (BOARDS[id]) tick(BOARDS[id], true); }
};
})();
