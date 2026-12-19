/* EduVerse · squads.js: study squads (up to 5 friends, one weekly XP goal). Needs server-changes/squads.sql. */
(function () {
"use strict";
var EV = window.EV, $ = EV.$, esc = EV.esc, V = EV.views, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
  });
}
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function n(x) { return Number(x || 0).toLocaleString("en-US"); }
var STATE = { sq: undefined, top: [], err: "", busy: false };

function load(el) {
  STATE.err = ""; STATE.sq = undefined;
  paint(el);
  Promise.all([rpc("eduverse_my_squad"), rpc("eduverse_squad_top").catch(function () { return []; })]).then(function (r) {
    STATE.sq = r[0] || null; STATE.top = Array.isArray(r[1]) ? r[1] : []; paint(el);
  }, function (e) { STATE.sq = null; STATE.err = e.setup ? "setup" : (e.message || "Could not load squads."); paint(el); });
}
function paint(el) {
  if (!el.isConnected || EV.route.name !== "squad") return;
  var h = '<div class="in page"><div class="pageHead"><span class="eyebrow"><b>Study together</b></span><h1>Study squads</h1><p class="sub">Make a squad of up to 5 friends. Everyone\'s XP this week adds up to one shared goal. Weeks start on Monday.</p></div>';
  if (!LV.hasSession()) { el.innerHTML = h + '<div class="empty"><b>Sign in to join a squad</b><span>Squads use your account XP.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>'; return; }
  if (STATE.err === "setup") { el.innerHTML = h + '<div class="empty"><b>Squads are almost ready</b><span>The squad database step has not been finished yet. Please check back soon.</span></div></div>'; return; }
  if (STATE.err) { el.innerHTML = h + '<div class="empty"><b>Could not load squads</b><span>' + esc(STATE.err) + '</span><button class="btn gold sm" type="button" id="sqRetry">Try again</button></div></div>'; wire(el); return; }
  if (STATE.sq === undefined) { el.innerHTML = h + '<div class="empty"><b>Loading your squad…</b></div></div>'; return; }
  var sq = STATE.sq;
  if (!sq) {
    h += '<div class="grid g2" style="margin-top:14px"><div class="card stack"><h3>Create a squad</h3><p class="small muted">You get a 6-letter code to send to your friends.</p><div class="sqForm"><label class="field" for="sqName">Squad name<input id="sqName" maxlength="30" placeholder="For example: The Chem Crew"></label><button class="btn gold" type="button" id="sqCreate">Create</button></div></div>' +
      '<div class="card stack"><h3>Join with a code</h3><p class="small muted">Ask a friend for their squad code.</p><div class="sqForm"><label class="field" for="sqCode">Squad code<input id="sqCode" maxlength="6" placeholder="ABC123" style="text-transform:uppercase"></label><button class="btn teal" type="button" id="sqJoin">Join</button></div></div></div>';
  } else {
    var total = 0; sq.members.forEach(function (m) { total += Number(m.xp) || 0; });
    var goal = Number(sq.weekly_goal) || 1500, pct = Math.min(100, Math.round(100 * total / goal)), max = Math.max.apply(null, sq.members.map(function (m) { return Number(m.xp) || 0; }).concat([1]));
    h += '<div class="card stack" style="margin-top:14px"><div class="hd"><h3 style="font-size:1.4rem">👥 ' + esc(sq.name) + '</h3><span class="pill gold">' + sq.members.length + ' / 5 members</span></div>' +
      '<div class="row" style="justify-content:space-between;align-items:center;gap:12px"><div><div class="small muted">Invite code</div><div class="sqCode">' + esc(sq.code) + '</div></div><button class="btn sm" type="button" id="sqCopy">Copy invite</button></div>' +
      '<div><div class="row" style="justify-content:space-between"><b>This week: ' + n(total) + ' / ' + n(goal) + ' XP</b><span class="small muted">' + pct + '%</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
      (pct >= 100 ? '<p class="small" style="margin:0;color:var(--ok)">🎉 Your squad hit its weekly goal!</p>' : "") +
      sq.members.map(function (m, i) { var x = Number(m.xp) || 0; return '<div class="sqMem' + (m.is_me ? " me" : "") + '"><span class="sqRank">' + (i + 1) + '</span><div><b>' + esc(m.name) + (m.is_me ? " (you)" : "") + '</b><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(100 * x / max) + '%"></i></div></div><b>' + n(x) + ' XP</b></div>'; }).join("") +
      '<p class="small muted" style="margin:0">XP counts only for members who appear on the leaderboard (Ranks page). Hidden members show 0.</p>' +
      '<div class="row">' + EV.shareBtn({ k: "squad", e: "👥", ey: "Study squad", b: n(total) + " XP", bs: sq.name, l: "My EduVerse squad earned " + n(total) + " XP this week (" + pct + "% of our goal).", a: "#2fe0cd" }).replace("btn sm", "btn") +
      (sq.is_owner ? '<label class="field" for="sqGoal" style="margin:0"><select id="sqGoal">' + [800, 1500, 2500, 4000, 6000].map(function (g) { return '<option value="' + g + '"' + (g === goal ? " selected" : "") + ">Goal " + n(g) + " XP</option>"; }).join("") + '</select></label>' : "") +
      '<button class="btn ghost" type="button" id="sqLeave">Leave squad</button></div><div class="small" id="sqMsg"></div></div>';
    h += '<div id="chBox" style="margin-top:14px"></div>';
  }
  if (STATE.top.length) h += '<section class="sect" style="padding-top:22px"><div class="card stack"><h3>🏆 Top squads this week</h3>' + STATE.top.slice(0, 10).map(function (s, i) {
    return '<div class="sqMem"><span class="sqRank">' + (i + 1) + '</span><div><b>' + esc(s.name) + '</b><div class="small muted">' + s.members + ' member' + (s.members === 1 ? "" : "s") + '</div></div><b>' + n(s.weekly_xp) + ' XP</b></div>'; }).join("") + "</div></section>";
  el.innerHTML = h + "</div>"; wire(el);
  if (sq && EV.challenge) EV.challenge.mount(el.querySelector('#chBox'));
}
function wire(el) {
  var root = el.firstChild || el;
  function say(t, bad) { var m = $("#sqMsg", el) || $(".sqMsg", el); if (!m) { EV.toast(t); return; } m.textContent = t; m.style.color = bad ? "var(--bad)" : ""; }
  function run(p, okMsg) { if (STATE.busy) return; STATE.busy = true; p.then(function (r) { STATE.busy = false; if (okMsg) EV.toast(okMsg); load(el); return r; }, function (e) { STATE.busy = false; EV.toast(e.setup ? "Squads are not ready yet." : (e.message || "Something went wrong")); }); }
  root.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("#sqRetry")) { load(el); return; }
    if (t.closest("#sqCreate")) { run(rpc("eduverse_squad_create", { p_name: $("#sqName").value }), "👥 Squad created. Send the code to your friends."); return; }
    if (t.closest("#sqJoin")) {
      var code = $("#sqCode").value.trim().toUpperCase();
      if (code.length < 6) { EV.toast("A squad code has 6 letters and numbers."); return; }
      if (STATE.busy) return; STATE.busy = true;
      rpc("eduverse_squad_join", { p_code: code }).then(function (name) {
        STATE.busy = false;
        if (!name) { EV.toast("No squad has that code. Check it and try again."); return; }
        EV.toast("🎉 You joined " + name + "!"); load(el);
      }, function (er) { STATE.busy = false; EV.toast(er.message || "Could not join."); });
      return;
    }
    if (t.closest("#sqCopy")) {
      var sq = STATE.sq, txt = 'Join my EduVerse study squad "' + sq.name + '": open ' + siteUrl() + "#squad and enter the code " + sq.code;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast("Invite copied. Paste it to your friends."); }, function () { EV.toast(txt); });
      else EV.toast(txt);
      return;
    }
    if (t.closest("#sqLeave")) {
      if (!t.closest("#sqLeave").dataset.sure) { var b = t.closest("#sqLeave"); b.dataset.sure = "1"; b.textContent = "Tap again to confirm"; setTimeout(function () { if (b.isConnected) { b.textContent = "Leave squad"; delete b.dataset.sure; } }, 4000); return; }
      run(rpc("eduverse_squad_leave"), "You left the squad."); return;
    }
  });
  root.addEventListener("change", function (e) {
    var g = e.target.closest("#sqGoal"); if (!g) return;
    run(rpc("eduverse_squad_set_goal", { p_goal: +g.value }), "Weekly goal updated.");
  });
}
V.squad = function (el) { load(el); };
/* a squad card on the dashboard: this week's progress, the running challenge, and links to the squad page */
var DASH = { at: 0, sq: undefined, ch: null, err: "" };
function dashBody() {
  var sq = DASH.sq, h = '<div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">👥 ' + (sq ? esc(sq.name) : "Study squads") + '</h3>' + (sq ? '<span class="pill gold">' + sq.members.length + ' / 5 members</span>' : "") + '</div>';
  if (DASH.sq === undefined) return h + '<p class="small muted" style="margin:0">Loading your squad…</p></div>';
  if (!sq) return h + '<p class="small muted" style="margin:0">Study with up to 5 friends. Everyone’s XP this week adds up to one shared goal, and you can set each other quiz challenges.</p>' +
    '<div class="row"><a class="btn teal sm" href="#squad" id="sqDashGo">👥 Study squads</a></div></div>';
  var total = 0; sq.members.forEach(function (m) { total += Number(m.xp) || 0; });
  var goal = Number(sq.weekly_goal) || 1500, pct = Math.min(100, Math.round(100 * total / goal)), ch = DASH.ch, line = "";
  if (ch && ch.active) {
    var me = (ch.scores || []).filter(function (x) { return x.is_me; })[0];
    line = '<p style="margin:0">⚔️ <b>' + esc(ch.title) + ' challenge</b> <span class="small muted">· ' + (ch.scores || []).length + ' of ' + ch.members + ' answered' + (me ? ' · you scored ' + me.score + ' / ' + me.total : '') + '</span></p>';
  }
  return h + '<div><div class="row" style="justify-content:space-between"><b>This week: ' + n(total) + ' / ' + n(goal) + ' XP</b><span class="small muted">' + pct + '%</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' + line +
    '<div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn ' + (ch && ch.active && !(ch.scores || []).some(function (x) { return x.is_me; }) ? 'gold' : 'teal') + ' sm" href="#squad" id="sqDashGo">' + (ch && ch.active && !(ch.scores || []).some(function (x) { return x.is_me; }) ? '⚔️ Take the challenge' : '👥 Open my squad') + '</a>' +
    '<button class="btn sm" type="button" id="sqDashCopy">Copy invite</button></div></div>';
}
function dashPaint(el) { var box = el.querySelector("#sqDash"); if (box) box.innerHTML = dashBody(); }
function dashLoad(el) {
  if (DASH.sq !== undefined && Date.now() - DASH.at < 60000) { dashPaint(el); return; }
  DASH.sq = DASH.sq === undefined ? undefined : DASH.sq; dashPaint(el);
  rpc("eduverse_my_squad").then(function (sq) {
    DASH.sq = sq && sq.members ? sq : null; DASH.at = Date.now();
    if (!DASH.sq) { DASH.ch = null; dashPaint(el); return; }
    return rpc("eduverse_challenge_current").then(function (c) { DASH.ch = c || null; }, function () { DASH.ch = null; }).then(function () { dashPaint(el); });
  }, function () { DASH.sq = null; DASH.at = Date.now(); dashPaint(el); });
}
var origDash = V.dashboard;
V.dashboard = function (el) {
  origDash(el);
  try {
    if (!LV.hasSession() || !el || el.querySelector("#sqDash")) return;
    var anchor = el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", '<section class="sect" id="sqDash" style="padding-top:18px"></section>');
    dashLoad(el);
    el.querySelector("#sqDash").addEventListener("click", function (e) {
      if (!e.target.closest("#sqDashCopy") || !DASH.sq) return;
      var txt = 'Join my EduVerse study squad "' + DASH.sq.name + '": open ' + siteUrl() + "#squad and enter the code " + DASH.sq.code;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast("Invite copied. Paste it to your friends."); }, function () { EV.toast(txt); });
      else EV.toast(txt);
    });
  } catch (e) { if (window.console) console.error(e); }
};
/* leaving or joining a squad on the squad page must show on the dashboard next time */
var origLoad = load; load = function (el) { DASH.at = 0; DASH.sq = undefined; origLoad(el); };
/* a link to squads on the Ranks page */
var origRanks = V.ranks;
V.ranks = function (el) {
  origRanks(el);
  var head = $(".pageHead", el);
  if (head && !$("#sqLink", el)) head.insertAdjacentHTML("beforeend", '<div class="row" style="margin-top:12px"><a class="btn teal sm" id="sqLink" href="#squad">👥 Study squads</a></div>');
};
})();
