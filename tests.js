/* EduVerse · tests.js: "My tests & sheets" and the Community library.
   Students make multiple-choice tests, written tests, flashcard sets and revision sheets, keep them private (opened with a
   long link) or share them in the Community library. Needs server-changes/user-tests.sql.
   Files: safety.js (the "no bad things" check), tests.js (this file: lists, library, owner review, EV.tests),
          tests-play.js (playing, reporting), tests-make.js (the creator and "Make it with Knovo").
   Pages: #study-create (my list), #community (library), #testmake / #testedit-<id> (creator), #test-<id or link code> (play),
          #testreview (site owner only).
   Other features can use:  EV.tests.get(key), EV.tests.play(key, {onFinish}), EV.tests.open(key), EV.tests.pick(cb). */
(function () {
  /* load the other parts in order, before the first screen is drawn */
  var cs = document.currentScript;
  if (cs && cs.src) {
    var base = cs.src.replace(/[^\/]*$/, "");
    ["safety.js", "tests-play.js", "tests-make.js"].forEach(function (f) {
      if (document.readyState === "loading") document.write('<script src="' + base + f + '"><\/script>');
      else { var s = document.createElement("script"); s.src = base + f; s.async = false; document.head.appendChild(s); }
    });
  }
})();
(function () {
"use strict";
var EV = window.EV, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var $ = EV.$, esc = EV.esc, V = EV.views;

/* ------------------------------------------------------------------ small helpers ------------------------------------------------------------------ */
var KINDS = {
  mcq: { icon: "✅", name: "Multiple choice", about: "Pick the right answer from four. 3 to 40 questions.", unit: "question" },
  written: { icon: "✍️", name: "Written answers", about: "Type an answer, then compare with your model answer. 1 to 20 questions.", unit: "question" },
  cards: { icon: "🗂️", name: "Flashcards", about: "A front and a back, to flip and learn. 4 to 100 cards.", unit: "card" },
  sheet: { icon: "📄", name: "Revision sheet", about: "Headed notes to read and print. Up to 12 sections.", unit: "section" }
};
var LEVELS = ["O Level", "IGCSE", "A Level", "Edexcel IAL", "Other"];
function subjects() {
  var seen = {}, out = [];
  (EV.SUBJ || []).forEach(function (o) { var n = o.s && o.s.name; if (n && !seen[n]) { seen[n] = 1; out.push(n); } });
  out.sort(); out.push("Other"); return out;
}
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function linkOf(key) { return siteUrl() + "#test-" + key; }
function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; x.status = e.status; throw x;
  });
}
function setupHTML() { return '<div class="empty"><b>My tests &amp; sheets is almost ready</b><span>The database step has not been finished yet. Please check back soon.</span></div>'; }
function errHTML(msg, retryId) { return '<div class="empty"><b>Something went wrong</b><span>' + esc(msg) + '</span>' + (retryId ? '<button class="btn gold sm" type="button" id="' + retryId + '">Try again</button>' : "") + "</div>"; }
function kindPill(k) { var K = KINDS[k] || KINDS.sheet; return '<span class="pill gold">' + K.icon + " " + esc(K.name) + "</span>"; }
function ago(iso) {
  var d = new Date(iso); if (isNaN(d)) return ""; var s = (Date.now() - d.getTime()) / 1000;
  if (s < 90) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago";
  if (s < 86400 * 30) return Math.round(s / 86400) + " days ago"; return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
/* plain text → safe html: new lines kept, lines that start with "- " or "• " become a list */
function fmt(text) {
  var lines = String(text == null ? "" : text).split("\n"), out = [], list = false;
  lines.forEach(function (ln) {
    var m = /^\s*[-•*]\s+(.*)$/.exec(ln);
    if (m) { if (!list) { out.push("<ul>"); list = true; } out.push("<li>" + esc(m[1]) + "</li>"); return; }
    if (list) { out.push("</ul>"); list = false; }
    if (ln.trim()) out.push("<p>" + esc(ln) + "</p>");
  });
  if (list) out.push("</ul>");
  return out.join("");
}
function copyText(txt, okMsg) {
  function show() { EV.toast(txt); }
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { EV.toast(okMsg || "Copied."); }, show); return; } } catch (e) { }
  show();
}
function shareLink(t, key) {
  var url = linkOf(key);
  if (navigator.share) { navigator.share({ title: t.title, text: 'Try "' + t.title + '" on EduVerse', url: url }).catch(function () { }); return; }
  copyText(url, "Link copied. Paste it to your friends.");
}

/* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
var css = document.createElement("style");
css.textContent =
  ".ttPage .btn,.ttOv .btn,.ttOver .btn{white-space:normal;text-align:center;line-height:1.25}" +
  ".ttPage .btn.sm,.ttOv .btn.sm,.ttOver .btn.sm{min-height:40px}" +
  ".ttBack{display:inline-flex;align-items:center;gap:6px;min-height:40px;color:var(--dim);font-weight:600;font-size:.88rem;text-decoration:none;margin:0 0 6px;background:none;border:0;padding:0;cursor:pointer;font-family:inherit}.ttBack:hover{color:var(--ivory)}" +
  ".ttHead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}.ttHead h2{font-size:1.28rem;font-weight:800;margin:0}" +
  ".ttGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:14px;margin-top:14px}" +
  ".ttItem{display:grid;gap:10px;align-content:start;padding:16px;border-radius:var(--r);border:1px solid var(--rim);background:var(--deck);min-width:0;color:inherit;text-decoration:none}" +
  "a.ttItem:hover{border-color:var(--rim2)}.ttItem h3{font-size:1.02rem;margin:0;line-height:1.3;overflow-wrap:anywhere}.ttItem p{margin:0;color:var(--dim);font-size:.86rem;line-height:1.5;overflow-wrap:anywhere}" +
  ".ttMeta{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.ttAct{display:flex;flex-wrap:wrap;gap:8px}.ttSmall{font-size:.78rem;color:var(--dim)}" +
  ".ttFilters{display:grid;grid-template-columns:minmax(0,2fr) repeat(4,minmax(0,1fr));gap:10px;align-items:end;margin:6px 0 4px}" +
  "@media(max-width:860px){.ttFilters{grid-template-columns:repeat(2,minmax(0,1fr))}.ttFilters .ttQ{grid-column:1/-1}}" +
  ".ttPager{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;margin-top:18px}" +
  ".ttOv{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.66);display:grid;place-items:center;padding:16px;overflow:auto}" +
  ".ttDlg{width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--deck);border:1px solid var(--rim2);border-radius:var(--r);padding:20px;display:grid;gap:12px}" +
  ".ttDlg h3{margin:0;font-size:1.15rem}.ttDlg p{margin:0;color:var(--dim);font-size:.9rem;line-height:1.55}" +
  ".ttPick{display:grid;gap:8px}.ttPick button{display:flex;gap:10px;align-items:center;text-align:left;min-height:48px;padding:10px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);color:var(--ivory);cursor:pointer;font:600 .92rem var(--body)}.ttPick button:hover{border-color:var(--goldline)}" +
  ".ttRev{display:grid;gap:8px;padding:14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2);min-width:0}.ttRev pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font:.82rem/1.5 var(--body);color:var(--ivory)}" +
  ".ttMsg{font-size:.88rem;min-height:1.2em}.ttMsg.bad{color:var(--bad)}.ttMsg.ok{color:var(--ok)}";
document.head.appendChild(css);

function modal(html, label) {
  var prev = document.activeElement, ov = document.createElement("div");
  ov.className = "ttOv"; ov.innerHTML = '<div class="ttDlg" role="dialog" aria-modal="true" aria-label="' + esc(label || "Dialog") + '">' + html + "</div>";
  document.body.appendChild(ov);
  var dlg = ov.firstChild;
  function close() { document.removeEventListener("keydown", key, true); if (ov.parentNode) ov.parentNode.removeChild(ov); try { if (prev && prev.focus) prev.focus(); } catch (e) { } }
  function key(e) {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key !== "Tab") return;
    var f = [].slice.call(dlg.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return; var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  document.addEventListener("keydown", key, true);
  ov.addEventListener("mousedown", function (e) { if (e.target === ov) close(); });
  setTimeout(function () { var f = dlg.querySelector("[data-first],input,textarea,select,button"); if (f) f.focus(); }, 30);
  return { el: ov, dlg: dlg, close: close };
}

/* ------------------------------------------------------------------ my list ------------------------------------------------------------------ */
var MINE = null, MINE_ERR = "";
function mineCount() { return MINE ? MINE.length : 0; }
function refreshBadge() { var i = document.querySelector('#saNav a[data-sec="create"] i'); if (i) i.textContent = String(mineCount()); }
function loadMine(force) {
  if (MINE && !force) return Promise.resolve(MINE);
  return rpc("eduverse_my_tests").then(function (r) { MINE = Array.isArray(r) ? r : []; MINE_ERR = ""; refreshBadge(); return MINE; }, function (e) { MINE_ERR = e.setup ? "setup" : e.message; throw e; });
}
function mineItem(t, i) {
  var K = KINDS[t.kind] || KINDS.sheet, hidden = t.status === "hidden", pub = t.visibility === "public";
  return '<div class="ttItem" data-i="' + i + '"><div class="ttMeta">' + kindPill(t.kind) + '<span class="pill ' + (pub ? "teal" : "") + '">' + (pub ? "🌍 Public" : "🔒 Private") + "</span>" +
    (hidden ? '<span class="pill bad">Hidden, under review</span>' : "") + "</div><h3>" + esc(t.title) + "</h3>" +
    '<p class="ttSmall">' + esc(t.subject) + " · " + esc(t.level) + " · " + t.n + " " + K.unit + (t.n === 1 ? "" : "s") + (t.kind === "sheet" ? "" : " · " + t.plays + " play" + (t.plays === 1 ? "" : "s")) + " · " + esc(ago(t.updated_at)) + "</p>" +
    (hidden ? '<p class="ttSmall" style="color:var(--bad)">Other students reported this. It is hidden while the owner checks it. Only you can see it.</p>' : "") +
    '<div class="ttAct"><a class="btn gold sm" href="#test-' + esc(t.token) + '">Open</a><a class="btn sm" href="#testedit-' + esc(t.id) + '">Edit</a>' +
    '<button class="btn teal sm" type="button" data-act="copy">Copy link</button>' + (navigator.share ? '<button class="btn sm" type="button" data-act="share">Share</button>' : "") + "</div>" +
    '<div class="ttAct"><button class="btn ghost sm" type="button" data-act="vis">' + (pub ? "Make private" : "Make public") + '</button><button class="btn ghost sm" type="button" data-act="newtok">New link</button><button class="btn ghost sm" type="button" data-act="del">Delete</button></div></div>';
}
function mountMine(box) {
  if (!box) return;
  var head = '<div class="ttPage"><div class="saCard hero"><h2>🧪 Make your own tests &amp; sheets</h2><p>Multiple-choice tests, written tests, flashcards and revision sheets. Keep them <b>private</b> and share them with a link, or make them <b>public</b> so every EduVerse student can find them in the Community library. Please keep everything kind and school-safe.</p>' +
    '<div class="row" id="ttBtns"><a class="btn gold" href="#testmake">＋ Create</a><a class="btn teal" href="#community">🌍 Community library</a></div></div>' +
    '<div class="ttHead" style="margin-top:22px"><h2>My tests &amp; sheets</h2></div><div id="ttMine" aria-live="polite"></div></div>';
  box.innerHTML = head;
  var list = $("#ttMine", box);
  function paint() {
    if (!box.isConnected) return;
    if (MINE_ERR === "setup") { list.innerHTML = setupHTML(); return; }
    if (MINE_ERR && !MINE) { list.innerHTML = errHTML(MINE_ERR, "ttRetry"); return; }
    if (!MINE) { list.innerHTML = '<p class="small muted">Loading your tests…</p>'; return; }
    if (!MINE.length) { list.innerHTML = '<div class="empty"><b>Nothing here yet</b><span>Press “Create” to make your first test or sheet. Knovo can help you write it.</span></div>'; return; }
    list.innerHTML = '<div class="ttGrid">' + MINE.map(mineItem).join("") + "</div>";
  }
  paint();
  loadMine(true).then(paint, paint);
  (LV.checkOwner ? LV.checkOwner() : Promise.resolve(LV.isOwner && LV.isOwner())).then(function (own) {
    var row = $("#ttBtns", box); if (own && row && box.isConnected && !$("#ttRev", box)) row.insertAdjacentHTML("beforeend", '<a class="btn ghost" id="ttRev" href="#testreview">🛡 Review reported items</a>');
  }, function () { });
  var armed = {};
  box.addEventListener("click", function (e) {
    if (e.target.closest("#ttRetry")) { MINE_ERR = ""; list.innerHTML = '<p class="small muted">Loading your tests…</p>'; loadMine(true).then(paint, paint); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    var card = b.closest("[data-i]"), t = card && MINE && MINE[+card.dataset.i]; if (!t) return;
    var act = b.dataset.act;
    if (act === "copy") { copyText(linkOf(t.token), "Link copied. Anyone signed in to EduVerse who has it can open it."); return; }
    if (act === "share") { shareLink(t, t.token); return; }
    var need = { vis: t.visibility === "public" ? "" : "Tap again: everyone signed in will see this", newtok: "Tap again: the old link will stop working", del: "Tap again to delete for good" };
    if (need[act]) {
      var k = act + t.id;
      if (!armed[k]) { armed[k] = b.textContent; b.textContent = need[act]; setTimeout(function () { if (b.isConnected && armed[k]) { b.textContent = armed[k]; delete armed[k]; } }, 4000); return; }
      delete armed[k];
    }
    b.disabled = true;
    var p;
    if (act === "vis") p = rpc("eduverse_test_set_visibility", { p_id: t.id, p_vis: t.visibility === "public" ? "private" : "public" }).then(function (v) { t.visibility = v; EV.toast(v === "public" ? "Now public. It is in the Community library." : "Now private. Only people with your link can open it."); });
    else if (act === "newtok") p = rpc("eduverse_test_new_token", { p_id: t.id }).then(function (tok) { t.token = tok; EV.toast("New link made. Copy it again to share."); });
    else p = rpc("eduverse_test_delete", { p_id: t.id }).then(function () { MINE = MINE.filter(function (x) { return x.id !== t.id; }); refreshBadge(); EV.toast("Deleted."); });
    p.then(paint, function (er) { b.disabled = false; EV.toast(er.setup ? "Not ready yet." : er.message); });
  });
}

/* ------------------------------------------------------------------ community library ------------------------------------------------------------------ */
var LIB = { q: "", subject: "", level: "", kind: "", sort: "new", page: 1 };
function libCard(t) {
  var K = KINDS[t.kind] || KINDS.sheet;
  return '<a class="ttItem" href="#test-' + esc(t.id) + '"><div class="ttMeta">' + kindPill(t.kind) + '<span class="pill">' + esc(t.level) + "</span></div><h3>" + esc(t.title) + "</h3>" +
    (t.description ? "<p>" + esc(t.description) + "</p>" : "") +
    '<p class="ttSmall">' + esc(t.subject) + " · " + t.n + " " + K.unit + (t.n === 1 ? "" : "s") + (t.time_limit ? " · " + t.time_limit + " min" : "") + "</p>" +
    '<p class="ttSmall">By ' + esc(t.by) + (t.kind === "sheet" ? "" : " · " + t.plays + " play" + (t.plays === 1 ? "" : "s")) + " · " + esc(ago(t.created_at)) + "</p></a>";
}
V.community = function (el) {
  var h = '<div class="in page ttPage"><a class="ttBack" href="#study-create">← My tests &amp; sheets</a><div class="pageHead"><span class="eyebrow"><b>🌍 Made by students</b></span><h1>Community library</h1><p class="sub">Tests, flashcards and revision sheets that EduVerse students have shared. Nobody here has been checked by EduVerse or an exam board, so double-check anything important. See something that does not belong? Use the Report button on it.</p></div>' +
    '<form class="ttFilters" id="ttF" role="search" aria-label="Search the Community library">' +
    '<label class="field ttQ" for="ttQ">Search<input id="ttQ" type="search" maxlength="60" placeholder="For example: photosynthesis" value="' + esc(LIB.q) + '"></label>' +
    '<label class="field" for="ttS">Subject<select id="ttS"><option value="">All subjects</option>' + subjects().map(function (s) { return "<option" + (s === LIB.subject ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select></label>" +
    '<label class="field" for="ttL">Level<select id="ttL"><option value="">All levels</option>' + LEVELS.map(function (s) { return "<option" + (s === LIB.level ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select></label>" +
    '<label class="field" for="ttK">Type<select id="ttK"><option value="">All types</option>' + Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (k === LIB.kind ? " selected" : "") + ">" + esc(KINDS[k].name) + "</option>"; }).join("") + "</select></label>" +
    '<label class="field" for="ttO">Sort by<select id="ttO"><option value="new"' + (LIB.sort === "new" ? " selected" : "") + '>Newest</option><option value="plays"' + (LIB.sort === "plays" ? " selected" : "") + ">Most played</option></select></label></form>" +
    '<div id="ttRes" aria-live="polite"></div></div>';
  el.innerHTML = h;
  var root = el.firstChild, res = $("#ttRes", root), tm = null, seq = 0;
  function run() {
    var my = ++seq; res.innerHTML = '<p class="small muted" style="margin-top:16px">Loading…</p>';
    rpc("eduverse_test_list_public", { p_q: LIB.q, p_subject: LIB.subject, p_level: LIB.level, p_kind: LIB.kind, p_sort: LIB.sort, p_page: LIB.page }).then(function (r) {
      if (my !== seq || !root.isConnected) return;
      var items = (r && r.items) || [], total = (r && r.total) || 0, pages = Math.max(1, Math.ceil(total / ((r && r.per) || 20)));
      if (!items.length) { res.innerHTML = '<div class="empty" style="margin-top:16px"><b>' + (LIB.q || LIB.subject || LIB.level || LIB.kind ? "Nothing matches" : "Nothing shared yet") + "</b><span>" + (LIB.q || LIB.subject || LIB.level || LIB.kind ? "Try different words or clear a filter." : "Be the first: make a test and set it to public.") + '</span><a class="btn gold sm" href="#testmake">＋ Create</a></div>'; return; }
      res.innerHTML = '<p class="ttSmall" style="margin:10px 2px 0">' + total + " found</p><div class=\"ttGrid\" style=\"margin-top:8px\">" + items.map(libCard).join("") + "</div>" +
        (pages > 1 ? '<div class="ttPager"><button class="btn sm" type="button" id="ttPrev"' + (LIB.page <= 1 ? " disabled" : "") + '>← Previous</button><span class="ttSmall">Page ' + LIB.page + " of " + pages + '</span><button class="btn sm" type="button" id="ttNext"' + (LIB.page >= pages ? " disabled" : "") + ">Next →</button></div>" : "");
    }, function (e) { if (my !== seq || !root.isConnected) return; res.innerHTML = e.setup ? setupHTML() : errHTML(e.message, "ttRetry"); });
  }
  function changed() { LIB.page = 1; run(); }
  root.addEventListener("input", function (e) { if (e.target.id !== "ttQ") return; LIB.q = e.target.value.trim(); clearTimeout(tm); tm = setTimeout(changed, 350); });
  root.addEventListener("change", function (e) {
    var id = e.target.id, m = { ttS: "subject", ttL: "level", ttK: "kind", ttO: "sort" }[id]; if (!m) return; LIB[m] = e.target.value; changed();
  });
  root.addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(tm); LIB.q = $("#ttQ", root).value.trim(); changed(); });
  root.addEventListener("click", function (e) {
    if (e.target.closest("#ttRetry")) { run(); return; }
    if (e.target.closest("#ttPrev") && LIB.page > 1) { LIB.page--; run(); window.scrollTo(0, 0); return; }
    if (e.target.closest("#ttNext")) { LIB.page++; run(); window.scrollTo(0, 0); }
  });
  EV.cleanup = function () { clearTimeout(tm); seq++; };
  run();
};

/* ------------------------------------------------------------------ owner review ------------------------------------------------------------------ */
function previewHTML(t) {
  var b = t.body || {}, out = "";
  if (t.kind === "mcq" || t.kind === "written") out = (b.q || []).map(function (q, i) { return (i + 1) + ". " + q.q + (q.o ? "\n   " + q.o.map(function (o, j) { return (j === q.c ? "✓ " : "· ") + o; }).join("\n   ") : "") + (q.a ? "\n   Model answer: " + q.a : ""); }).join("\n");
  else if (t.kind === "cards") out = (b.c || []).map(function (c, i) { return (i + 1) + ". " + c.q + "  →  " + c.a; }).join("\n");
  else out = (b.s || []).map(function (s) { return (s.h ? s.h + "\n" : "") + s.t; }).join("\n\n");
  return "<pre>" + esc(out) + "</pre>";
}
V.testreview = function (el) {
  var h = '<div class="in page ttPage"><a class="ttBack" href="#study-create">← My tests &amp; sheets</a><div class="pageHead"><span class="eyebrow"><b>Owner only</b></span><h1>Reported tests &amp; sheets</h1><p class="sub">Items that students reported, and items that were hidden after three reports. Restore keeps an item and clears its reports. Delete removes it for good.</p></div><div id="trBox" aria-live="polite"></div></div>';
  el.innerHTML = h; var box = $("#trBox", el), root = el.firstChild, LIST = [];
  function paint() {
    if (!root.isConnected) return;
    if (!LIST.length) { box.innerHTML = '<div class="empty"><b>Nothing to review</b><span>No reported items right now. Thank you for checking.</span></div>'; return; }
    box.innerHTML = '<div class="stack">' + LIST.map(function (t, i) {
      return '<div class="ttItem" data-i="' + i + '"><div class="ttMeta">' + kindPill(t.kind) + '<span class="pill ' + (t.status === "hidden" ? "bad" : "") + '">' + (t.status === "hidden" ? "Hidden" : "Visible") + '</span><span class="pill">' + (t.visibility === "public" ? "Public" : "Private") + '</span><span class="pill bad">' + t.reports + " report" + (t.reports === 1 ? "" : "s") + "</span></div><h3>" + esc(t.title) + "</h3>" +
        '<p class="ttSmall">By ' + esc(t.by) + " · " + esc(t.subject) + " · " + esc(t.level) + " · " + t.plays + " plays</p>" +
        (t.reasons || []).map(function (r) { return '<p class="ttSmall"><b>' + esc(r.reason) + "</b>" + (r.note ? ": " + esc(r.note) : "") + "</p>"; }).join("") +
        '<details><summary class="ttSmall" style="cursor:pointer;min-height:40px;display:flex;align-items:center">Preview the content</summary>' + previewHTML(t) + "</details>" +
        '<div class="ttAct"><button class="btn ok sm" type="button" data-act="restore">Restore</button><button class="btn bad sm" type="button" data-act="delete">Delete</button></div></div>';
    }).join("") + "</div>";
  }
  function load() {
    box.innerHTML = '<p class="small muted">Loading…</p>';
    rpc("eduverse_test_review_list").then(function (r) { LIST = Array.isArray(r) ? r : []; paint(); }, function (e) { box.innerHTML = e.setup ? setupHTML() : errHTML(e.message, "trRetry"); });
  }
  var checkOwner = LV.checkOwner ? LV.checkOwner() : Promise.resolve(LV.isOwner());
  checkOwner.then(function (own) {
    if (!root.isConnected) return;
    if (!own) { box.innerHTML = '<div class="empty"><b>This page is for the site owner</b><span>Only the owner can review reported items.</span><a class="btn gold sm" href="#study-create">Back</a></div>'; return; }
    load();
  });
  var armed = {};
  root.addEventListener("click", function (e) {
    if (e.target.closest("#trRetry")) { load(); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    var t = LIST[+b.closest("[data-i]").dataset.i]; if (!t) return;
    if (b.dataset.act === "delete" && !armed[t.id]) { armed[t.id] = 1; b.textContent = "Tap again to delete for good"; setTimeout(function () { if (b.isConnected) { b.textContent = "Delete"; delete armed[t.id]; } }, 4000); return; }
    b.disabled = true;
    rpc("eduverse_test_review_set", { p_id: t.id, p_action: b.dataset.act }).then(function () { LIST = LIST.filter(function (x) { return x.id !== t.id; }); EV.toast(b.dataset.act === "restore" ? "Restored." : "Deleted."); paint(); }, function (er) { b.disabled = false; EV.toast(er.message); });
  });
};

/* ------------------------------------------------------------------ routes ------------------------------------------------------------------ */
var P = EV.parse;
EV.parse = function () {
  var h = (location.hash || "").slice(1), m;
  if ((m = /^test-([^\s]+)$/.exec(h))) return { name: "tplay", key: decodeURIComponent(m[1]) };
  if ((m = /^testedit-([^\s]+)$/.exec(h))) return { name: "tmake", id: decodeURIComponent(m[1]) };
  if (h === "testmake") return { name: "tmake", id: "" };
  if (h === "study-create") return { name: "study", sec: "create" };
  return P.apply(this, arguments);
};
var CTX = EV.ctx;
EV.ctx = function () {
  var c = CTX.apply(this, arguments), n = EV.route && EV.route.name;
  if (n === "community") c.label = "Community library";
  else if (n === "tplay") c.label = "A student-made test";
  else if (n === "tmake") c.label = "Making a test or sheet";
  return c;
};

/* ------------------------------------------------------------------ a small card on the dashboard ------------------------------------------------------------------ */
var origDash = V.dashboard;
V.dashboard = function (el) {
  origDash.apply(this, arguments);
  try {
    if (!LV.hasSession() || !el || el.querySelector("#ttDash")) return;
    var anchor = el.querySelector("#sqDash") || el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", '<section class="sect ttPage" id="ttDash" style="padding-top:18px"><div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">🧪 Tests &amp; sheets made by students</h3></div>' +
      '<p class="small muted" style="margin:0">Make your own multiple-choice test, written test, flashcards or revision sheet, and keep it private or share it. Or try what other students shared.</p>' +
      '<div class="row"><a class="btn gold sm" href="#testmake">＋ Create</a><a class="btn teal sm" href="#community">🌍 Community library</a><a class="btn sm" href="#study-create">My tests &amp; sheets</a></div></div></section>');
  } catch (e) { if (window.console) console.error(e); }
};

/* ------------------------------------------------------------------ the public face for other features ------------------------------------------------------------------ */
var GETC = {};
function get(key) {
  key = String(key || "");
  if (GETC[key] && Date.now() - GETC[key].at < 15000) return GETC[key].p;
  var p = rpc("eduverse_test_get", { p_key: key }).then(function (t) { return t || null; });
  GETC[key] = { at: Date.now(), p: p }; p.catch(function () { delete GETC[key]; });
  return p;
}
function pick(cb) {
  var m = modal('<h3>Pick one of your tests</h3><p>Choose a test or sheet you made.</p><div class="ttPick" id="ttPk" aria-live="polite"><p class="small muted">Loading…</p></div><div class="row"><a class="btn sm" href="#testmake" data-first>＋ Make a new one</a><button class="btn ghost sm" type="button" id="ttPkX">Cancel</button></div>', "Pick one of your tests");
  var box = $("#ttPk", m.dlg);
  loadMine(true).then(function (l) {
    if (!l.length) { box.innerHTML = '<p class="small muted">You have not made any yet.</p>'; return; }
    box.innerHTML = l.map(function (t, i) { return '<button type="button" data-i="' + i + '">' + (KINDS[t.kind] || KINDS.sheet).icon + " " + esc(t.title) + "</button>"; }).join("");
  }, function (e) { box.innerHTML = e.setup ? setupHTML() : '<p class="small muted">' + esc(e.message) + "</p>"; });
  m.dlg.addEventListener("click", function (e) {
    if (e.target.closest("#ttPkX")) { m.close(); return; }
    if (e.target.closest("a")) { m.close(); return; }
    var b = e.target.closest("[data-i]"); if (!b || !MINE) return;
    var t = MINE[+b.dataset.i]; m.close(); try { cb(t); } catch (x) { if (window.console) console.error(x); }
  });
}
EV.tests = EV.tests || {};
EV.tests.get = get;
EV.tests.open = function (key) { EV.go("test-" + encodeURIComponent(key)); };
EV.tests.pick = pick;
EV.tests.mine = loadMine;
EV.tests.mineCount = mineCount;
EV.tests.mountMine = mountMine;
EV.tests.bust = function () { MINE = null; GETC = {}; };
EV.tests._ = { KINDS: KINDS, LEVELS: LEVELS, subjects: subjects, rpc: rpc, esc: esc, fmt: fmt, linkOf: linkOf, siteUrl: siteUrl, copyText: copyText, shareLink: shareLink, modal: modal, setupHTML: setupHTML, errHTML: errHTML,
  kindPill: kindPill, loadMine: loadMine, get: get, bustMine: function () { MINE = null; } };
})();
