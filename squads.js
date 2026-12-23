/* EduVerse · squads.js: the Squads hub (#squad). Needs server-changes/squads.sql, and squads-10.sql for squads of 10.
   One page, in sections:
     My squad          members (with their online mark and this week's XP), the shared weekly goal, the invite code, leave
     Squad challenges  the card of challenge.js (needs squad-challenges.sql)
     Study hall        who of the squad is studying right now, the squad's focus minutes this week, "Enter the study hall"
                       (data from hall.js / hall.sql; without them this section says "almost ready" or is left out)
     Top squads        this week's XP table
   A student without a squad sees "create" and "join" instead of the first two.
   The page is drawn once (page head + #sqBody); later only #sqBody, or one section of it, is drawn again, so whatever
   another file puts above or inside the page head stays. Also here: the squad card of the dashboard (dashlayout.js reads it). */
(function () {
"use strict";
var EV = window.EV, $ = EV.$, esc = EV.esc, V = EV.views, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var MAX = 10;                                   /* members in one squad: the same number as in squads-10.sql */
var GOALS = [800, 1500, 2500, 4000, 6000, 8000, 10000];
function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
  });
}
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function n(x) { return Number(x || 0).toLocaleString("en-US"); }
function dur(min) { return EV.hall && EV.hall.dur ? EV.hall.dur(min) : Math.max(0, Math.floor(Number(min) || 0)) + " min"; }
var STATE = { sq: undefined, top: [], err: "", busy: false, hall: null, timer: 0, el: null };

var CSS =
  ".sqPage .btn{white-space:normal;text-align:center;line-height:1.25}.sqPage .btn.sm{min-height:40px}.sqPage .field input,.sqPage .field select{min-height:44px}" +
  ".sqJump{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.sqJump button{min-height:40px;padding:0 15px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck);color:var(--ivory);font-weight:700;font-size:.82rem}.sqJump button:hover{border-color:var(--goldline)}" +
  ".sqSec{scroll-margin-top:90px;margin-top:30px}.sqSec:first-of-type{margin-top:0}.sqSecH{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0 0 12px}.sqSecH h2{font-size:1.45rem;font-weight:800;letter-spacing:-.02em}.sqSecH span{font-size:.84rem;color:#a9b0b8}" +
  ".sqHero{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:22px;align-items:center;padding:26px;border-color:var(--rim2);background:radial-gradient(120% 120% at 0% 0%,rgba(240,180,41,.10),transparent 58%),radial-gradient(90% 120% at 100% 100%,rgba(47,224,205,.07),transparent 60%),var(--deck)}" +
  ".sqHero h3{font-size:clamp(1.6rem,4.4vw,2.3rem);font-weight:800;line-height:1.08;overflow-wrap:anywhere}.sqHeroL{display:grid;gap:14px;min-width:0}.sqHeroR{display:grid;gap:10px;min-width:0;padding:16px;border-radius:14px;border:1px solid var(--rim);background:rgba(3,4,5,.45)}" +
  ".sqGoalT{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:8px}.sqGoalT b{font-size:1.02rem}.sqGoalT span{font-size:.84rem;color:#a9b0b8;font-variant-numeric:tabular-nums}.sqHero .bar{height:12px}" +
  ".sqGrid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px;align-items:start;margin-top:14px}@media(max-width:860px){.sqHero,.sqGrid{grid-template-columns:minmax(0,1fr)}.sqHero{padding:20px}}" +
  ".sqPage .sqMem{min-height:58px}.sqWho{display:grid;gap:5px;min-width:0}.sqNm{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.sqNm .pill{font-size:.66rem}" +
  ".sqName{font-weight:700;font-size:.96rem;background:none;border:0;padding:0;color:var(--ivory);text-align:left;overflow-wrap:anywhere}button.sqName{min-height:40px;min-width:40px;margin:-10px 0;text-decoration:underline;text-decoration-color:var(--rim2);text-underline-offset:3px}button.sqName:hover{text-decoration-color:var(--gold)}" +
  ".sqSub{font-size:.78rem;color:#a9b0b8;display:flex;gap:4px 10px;flex-wrap:wrap;align-items:center}.sqXp{font-variant-numeric:tabular-nums;white-space:nowrap}" +
  ".sqNote{font-size:.84rem;color:#a9b0b8;line-height:1.55;margin:0}.sqActs{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.sqActs .field{margin:0}" +
  ".sqFacts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}@media(max-width:860px){.sqFacts{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
  ".sqFact{padding:14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck);display:grid;gap:4px;align-content:start}.sqFact i{font-style:normal;font-size:1.35rem}.sqFact b{font-size:.95rem}.sqFact span{font-size:.8rem;color:#a9b0b8;line-height:1.45}" +
  ".sqHall{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:center;border-color:var(--tealline);background:radial-gradient(110% 130% at 100% 0%,rgba(47,224,205,.10),transparent 60%),var(--deck)}@media(max-width:860px){.sqHall{grid-template-columns:minmax(0,1fr)}}" +
  ".sqHallL,.sqHallR{display:grid;gap:12px;min-width:0}.sqHall h3{font-size:1.2rem}.sqNow{list-style:none;margin:0;padding:0;display:grid;gap:8px}.sqNow li{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;border:1px solid var(--rim);min-height:48px;font-size:.92rem}.sqNow li small{color:#a9b0b8;font-size:.8rem;margin-left:auto;white-space:nowrap}" +
  ".sqLive{flex:none;width:9px;height:9px;border-radius:50%;background:var(--teal);box-shadow:0 0 0 0 rgba(47,224,205,.6);animation:sqLive 2.4s ease-out infinite}@keyframes sqLive{0%{box-shadow:0 0 0 0 rgba(47,224,205,.55)}70%{box-shadow:0 0 0 9px rgba(47,224,205,0)}100%{box-shadow:0 0 0 0 rgba(47,224,205,0)}}" +
  ".sqTiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sqTile{padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:rgba(3,4,5,.4);display:grid;gap:2px;min-width:0}.sqTile span{font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#a9b0b8;font-weight:700}.sqTile b{font-family:var(--display);font-size:clamp(1.15rem,4.6vw,1.5rem);line-height:1.15;font-variant-numeric:tabular-nums}" +
  ".sqEnter{min-height:56px;font-size:1.02rem;width:100%}" +
  "@media(prefers-reduced-motion:reduce){.sqLive{animation:none}}";
function css() { if (document.getElementById("sqStyle")) return; var st = document.createElement("style"); st.id = "sqStyle"; st.textContent = CSS; document.head.appendChild(st); }
function onPage(el) { return !!(el && el.isConnected && EV.route && EV.route.name === "squad" && el.querySelector("#sqBody")); }

/* keep = an action on the page has just finished: the squad stays on screen while it is read again (no flash, no jump) */
function load(el, keep) {
  STATE.err = "";
  if (!(keep && STATE.sq)) { STATE.sq = undefined; paint(el); }
  Promise.all([rpc("eduverse_my_squad"), rpc("eduverse_squad_top").catch(function () { return []; })]).then(function (r) {
    STATE.sq = r[0] || null; STATE.top = Array.isArray(r[1]) ? r[1] : []; paint(el);
  }, function (e) { STATE.sq = null; STATE.err = e.setup ? "setup" : (e.message || "Could not load squads."); paint(el); });
  hallLoad(el, true);
}
/* ---- the Study hall part: asked through hall.js (never needed for the rest of the page) ---- */
function hallLoad(el, force) {
  if (!EV.hall || !EV.hall.load || !LV.hasSession()) return;
  EV.hall.load(force).then(function (r) { STATE.hall = r || null; hallPaint(el); }, function () { });
}
function hallSt() { var r = STATE.hall; return r && !r.err && r.st ? r.st : null; }
function hallSquad() { var st = hallSt(); return st && st.squad && Array.isArray(st.squad.members) ? st.squad : null; }
function maxOf() { var q = hallSquad(), m = q && Number(q.max); return m >= 2 && m <= 50 ? m : MAX; }
function letters(x) { return String(x || "").replace(/[^A-Za-z\u00C0-\uFFFF]/g, "").slice(0, 20).toLowerCase(); }
/* the members of "my squad" with what the hall knows about each (player code, online status, studying now, focus minutes).
   The two answers have no shared id, so a member is paired by "is it me" and first name (the same XP is preferred). */
function paired(sq) {
  var q = hallSquad(), pool = q ? q.members.slice() : [];
  return sq.members.map(function (m) {
    var x = Number(m.xp) || 0, k = -1, nm = letters(m.name);
    pool.forEach(function (p, i) {
      if (!!p.is_me !== !!m.is_me) return; var pn = letters(p.name);
      if (!m.is_me && pn !== nm && !(pn === "student" && Number(p.xp) === x)) return;
      if (k < 0 || (Number(p.xp) === x && Number(pool[k].xp) !== x)) k = i;
    });
    return { m: m, x: x, h: k >= 0 ? pool.splice(k, 1)[0] : null };
  });
}
function nameHTML(m, h) {
  var nm = esc(m.name), code = h && h.handle ? String(h.handle).toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  return code && EV.profile && !m.is_me ? '<button type="button" class="sqName" data-profile="' + code + '" aria-label="Open the profile of ' + nm + '">' + nm + "</button>" : '<span class="sqName">' + nm + (m.is_me ? " (you)" : "") + "</span>";
}
function membersHTML(sq) {
  var rows = paired(sq), max = Math.max.apply(null, rows.map(function (r) { return r.x; }).concat([1]));
  return rows.map(function (r, i) {
    var h = r.h, pres = h && EV.profile && EV.profile.presenceHTML ? EV.profile.presenceHTML({ status: h.status }) : "", fm = h ? Math.max(0, Math.floor(Number(h.week_min) || 0)) : 0;
    return '<div class="sqMem' + (r.m.is_me ? " me" : "") + '"><span class="sqRank">' + (i + 1) + '</span><div class="sqWho"><div class="sqNm">' + nameHTML(r.m, h) +
      (h && h.studying ? '<span class="pill teal sqStudy">📚 Studying now</span>' : "") + '</div><div class="bar"><i style="width:' + Math.round(100 * r.x / max) + '%"></i></div>' +
      (pres || fm ? '<div class="sqSub">' + pres + (fm ? "<span>" + dur(fm) + " of focus this week</span>" : "") + "</div>" : "") +
      '</div><b class="sqXp">' + n(r.x) + " XP</b></div>";
  }).join("");
}
function hallHTML(sq) {
  if (!EV.hall) return "";
  var r = STATE.hall, st = hallSt(), q = hallSquad(), mine = EV.hall.session ? EV.hall.session() : null, running = !!(mine && (mine.phase === "focus" || mine.phase === "break"));
  var go = '<a class="btn gold sqEnter" id="sqHallGo" href="#hall">' + (running ? "📚 Back to my focus session" : "📚 Enter the study hall") + "</a>";
  var L = "", Rr = "";
  if (r && r.err === "setup") L = '<p class="sqNote" id="sqHallSetup"><b style="color:var(--ivory)">The shared hall is almost ready.</b> The Study hall database step has not been finished yet. The focus timer already works on this device.</p>';
  else if (r && r.err && r.err !== "signin") L = '<p class="sqNote" id="sqHallErr">Could not look into the hall just now: ' + esc(r.err) + "</p>";
  else if (!st) L = '<p class="sqNote" id="sqHallLoading">Looking into the hall…</p>';
  else {
    var room = Array.isArray(st.room) ? st.room : [], byH = {}, list = [], others = Math.max(0, Number(st.others) || 0);
    room.forEach(function (x) { if (x && x.handle) byH[x.handle] = x; });
    if (q) {
      q.members.forEach(function (m) {
        if (!m.studying) return; var x = byH[m.handle] || {}, sj = x.subject && EV.hall.subject ? EV.hall.subject(x.subject) : "";
        list.push('<li><i class="sqLive" aria-hidden="true"></i><b>' + esc(m.is_me ? "You" : String(m.name || "Student")) + "</b>" + (x.paused ? "<span>on a short pause</span>" : sj ? "<span>" + esc(sj) + "</span>" : "") +
          (m.is_me ? "" : "<small>" + Math.max(0, Math.floor(Number(x.mins) || 0)) + " min so far</small>") + "</li>");
      });
      L = '<h3 id="sqHallNowH">In the hall now</h3>' + (list.length ? '<ul class="sqNow" id="sqHallNow" aria-labelledby="sqHallNowH">' + list.join("") + "</ul>" : '<p class="sqNote" id="sqHallNone">Nobody from your squad is in the hall right now. Be the first: your squad will see you studying.</p>');
      Rr = '<div class="sqTiles"><div class="sqTile"><span>Squad focus this week</span><b id="sqHallWeek">' + dur(q.week_min) + '</b></div><div class="sqTile"><span>Studying now</span><b id="sqHallCount">' + list.length + " of " + q.members.length + "</b></div></div>";
    } else {
      room.forEach(function (x) { list.push('<li><i class="sqLive" aria-hidden="true"></i><b>' + esc(String(x.name || "Student")) + "</b><span>" + (x.rel === "squad" ? "squad-mate" : "friend") + "</span><small>" + Math.max(0, Math.floor(Number(x.mins) || 0)) + " min so far</small></li>"); });
      L = '<h3 id="sqHallNowH">In the hall now</h3>' + (list.length ? '<ul class="sqNow" id="sqHallNow" aria-labelledby="sqHallNowH">' + list.join("") + "</ul>" : '<p class="sqNote" id="sqHallNone">None of your friends is in the hall right now.</p>');
      Rr = '<div class="sqTiles"><div class="sqTile"><span>Studying now</span><b id="sqHallCount">' + (room.length + others + (st.me && st.me.in ? 1 : 0)) + '</b></div><div class="sqTile"><span>My focus this week</span><b>' + dur(st.me && st.me.week_min) + "</b></div></div>";
    }
    if (others) L += '<p class="sqNote" id="sqHallOthers">' + others + " other student" + (others === 1 ? " is" : "s are") + " studying quietly too.</p>";
  }
  return '<div class="card sqHall" id="sqHallCard"><div class="sqHallL">' + L + '</div><div class="sqHallR">' + Rr + go +
    '<p class="sqNote">A silent room with a focus timer. No chat, no messages: you just see who is studying.</p></div></div>';
}
function hallPaint(el) {
  if (!onPage(el)) return;
  var box = el.querySelector("#sqHallBox"), sq = STATE.sq;
  if (box) { var h = hallHTML(sq); if (box.__h !== h) { box.__h = h; box.innerHTML = h; } }
  var mem = el.querySelector("#sqMembers");
  if (mem && sq) {
    var mh = membersHTML(sq); if (mem.__h !== mh) { var act = document.activeElement, prof = act && mem.contains(act) ? act.getAttribute("data-profile") : null; mem.__h = mh; mem.innerHTML = mh; if (prof) { var to = mem.querySelector('[data-profile="' + prof + '"]'); if (to) try { to.focus({ preventScroll: true }); } catch (e) { } } }
    var pill = el.querySelector("#sqCount"); if (pill) pill.textContent = countText(sq);
    var free = el.querySelector("#sqFree"); if (free) free.textContent = freeText(sq);
  }
}
function countText(sq) { return sq.members.length + " / " + maxOf() + " members"; }
function freeText(sq) { var left = maxOf() - sq.members.length; return left > 0 ? left + " place" + (left === 1 ? "" : "s") + " left. Send the code to a friend." : "Your squad is full: " + maxOf() + " members."; }
function topHTML() {
  if (!STATE.top.length) return "";
  return '<section class="sqSec" id="sqSecTop" aria-labelledby="sqTopH"><div class="sqSecH"><h2 id="sqTopH">Top squads</h2><span>this week, by XP</span></div><div class="card stack">' + STATE.top.slice(0, 10).map(function (s, i) {
    return '<div class="sqMem"><span class="sqRank">' + (i + 1) + '</span><div><b>' + esc(s.name) + '</b><div class="small muted">' + s.members + ' member' + (s.members === 1 ? "" : "s") + '</div></div><b>' + n(s.weekly_xp) + ' XP</b></div>'; }).join("") +
    (EV.views.ranks ? '<div class="row"><a class="btn sm" href="#ranks">🏆 All leaderboards</a></div>' : "") + "</div></section>";
}
function hallSection(sq) {
  if (!EV.hall) return "";
  return '<section class="sqSec" id="sqSecHall" aria-labelledby="sqHallH"><div class="sqSecH"><h2 id="sqHallH">Study hall</h2><span>study at the same time, in silence</span></div><div id="sqHallBox">' + hallHTML(sq) + "</div></section>";
}
function skeleton(el) {
  css();
  el.innerHTML = '<div class="in page sqPage" id="sqPage"><div class="pageHead"><span class="eyebrow"><b>Study together</b></span><h1>Study squads</h1><p class="sub">Make a squad of up to ' + MAX + ' friends. Everyone\'s XP this week adds up to one shared goal. Weeks start on Monday.</p></div><div id="sqBody"></div></div>';
}
function paint(el) {
  if (!el.isConnected || EV.route.name !== "squad") return;
  var body = el.querySelector("#sqBody"); if (!body) { skeleton(el); body = el.querySelector("#sqBody"); }
  var h = "";
  if (!LV.hasSession()) { body.innerHTML = '<div class="empty"><b>Sign in to join a squad</b><span>Squads use your account XP.</span><a class="btn gold sm" href="#signin">Sign in</a></div>'; return; }
  if (STATE.err === "setup") { body.innerHTML = '<div class="empty"><b>Squads are almost ready</b><span>The squad database step has not been finished yet. Please check back soon.</span>' + (EV.hall ? '<a class="btn gold sm" href="#hall">📚 Open the Study hall</a>' : "") + "</div>"; return; }
  if (STATE.err) { body.innerHTML = '<div class="empty"><b>Could not load squads</b><span>' + esc(STATE.err) + '</span><button class="btn gold sm" type="button" id="sqRetry">Try again</button></div>'; return; }
  if (STATE.sq === undefined) { body.innerHTML = '<div class="empty"><b>Loading your squad…</b></div>'; return; }
  var sq = STATE.sq;
  if (!sq) {
    h += '<section class="sqSec" id="sqSecMine" aria-labelledby="sqMineH"><div class="sqSecH"><h2 id="sqMineH">Start or join a squad</h2><span>up to ' + MAX + ' friends</span></div>' +
      '<div class="sqFacts"><div class="sqFact"><i aria-hidden="true">👥</i><b>Up to ' + MAX + ' friends</b><span>One squad, one code to share.</span></div><div class="sqFact"><i aria-hidden="true">🎯</i><b>One shared goal</b><span>Everyone\'s XP this week adds up.</span></div>' +
      '<div class="sqFact"><i aria-hidden="true">⚔️</i><b>Squad challenges</b><span>The same quiz for all of you.</span></div><div class="sqFact"><i aria-hidden="true">📚</i><b>Study hall</b><span>See who is studying right now.</span></div></div>' +
      '<div class="grid g2"><div class="card stack"><h3>Create a squad</h3><p class="small muted">You get a 6-letter code to send to your friends.</p><div class="sqForm"><label class="field" for="sqName">Squad name<input id="sqName" maxlength="30" placeholder="For example: The Chem Crew"></label><button class="btn gold" type="button" id="sqCreate">Create</button></div></div>' +
      '<div class="card stack"><h3>Join with a code</h3><p class="small muted">Ask a friend for their squad code.</p><div class="sqForm"><label class="field" for="sqCode">Squad code<input id="sqCode" maxlength="6" placeholder="ABC123" style="text-transform:uppercase"></label><button class="btn teal" type="button" id="sqJoin">Join</button></div></div></div></section>';
    h += hallSection(null);
  } else {
    var total = 0; sq.members.forEach(function (m) { total += Number(m.xp) || 0; });
    var goal = Number(sq.weekly_goal) || 1500, pct = Math.min(100, Math.round(100 * total / goal)), goals = GOALS.indexOf(goal) < 0 ? GOALS.concat([goal]).sort(function (a, b) { return a - b; }) : GOALS;
    h += '<nav class="sqJump" aria-label="On this page"><button type="button" data-sqjump="sqSecMine">👥 My squad</button><button type="button" data-sqjump="sqSecCh">⚔️ Challenges</button>' + (EV.hall ? '<button type="button" data-sqjump="sqSecHall">📚 Study hall</button>' : "") + (STATE.top.length ? '<button type="button" data-sqjump="sqSecTop">🏆 Top squads</button>' : "") + "</nav>";
    h += '<section class="sqSec" id="sqSecMine" aria-labelledby="sqMineH"><div class="sqSecH"><h2 id="sqMineH">My squad</h2><span>members, goal and invite</span></div>' +
      '<div class="card sqHero"><div class="sqHeroL"><div class="hd"><h3>👥 ' + esc(sq.name) + '</h3><span class="pill gold" id="sqCount">' + countText(sq) + '</span></div>' +
      '<div><div class="sqGoalT"><b>This week: ' + n(total) + ' / ' + n(goal) + ' XP</b><span>' + pct + '% of the goal</span></div><div class="bar" role="img" aria-label="' + pct + ' percent of the weekly goal"><i style="width:' + pct + '%"></i></div></div>' +
      (pct >= 100 ? '<p class="small" style="margin:0;color:var(--ok)">🎉 Your squad hit its weekly goal!</p>' : '<p class="sqNote">Every member\'s XP this week counts. ' + n(Math.max(0, goal - total)) + " XP to go.</p>") + "</div>" +
      '<div class="sqHeroR"><div class="small muted">Invite code</div><div class="sqCode">' + esc(sq.code) + '</div><p class="sqNote" id="sqFree">' + freeText(sq) + '</p><div class="row"><button class="btn teal" type="button" id="sqCopy">Copy invite</button></div></div></div>' +
      '<div class="sqGrid"><div class="card stack"><div class="hd"><h3>Members</h3><span class="small muted">this week\'s XP</span></div><div class="stack" id="sqMembers" style="gap:8px">' + membersHTML(sq) + "</div>" +
      '<p class="sqNote">XP counts only for members who appear on the leaderboard (Ranks page). Hidden members show 0.</p></div>' +
      '<div class="card stack"><h3>Squad settings</h3>' +
      (sq.is_owner ? '<label class="field" for="sqGoal">Weekly goal (you are the owner)<select id="sqGoal">' + goals.map(function (g) { return '<option value="' + g + '"' + (g === goal ? " selected" : "") + ">Goal " + n(g) + " XP</option>"; }).join("") + '</select></label>'
        : '<p class="sqNote">Weekly goal: <b style="color:var(--ivory)">' + n(goal) + " XP</b>. The squad owner can change it.</p>") +
      '<div class="sqActs">' + EV.shareBtn({ k: "squad", e: "👥", ey: "Study squad", b: n(total) + " XP", bs: sq.name, l: "My EduVerse squad earned " + n(total) + " XP this week (" + pct + "% of our goal).", a: "#2fe0cd" }).replace("btn sm", "btn") +
      '<button class="btn ghost" type="button" id="sqLeave">Leave squad</button></div><div class="small" id="sqMsg" role="status" aria-live="polite"></div>' +
      '<p class="sqNote">If the owner leaves, the member who joined first becomes the owner.</p></div></div></section>';
    h += '<section class="sqSec" id="sqSecCh" aria-labelledby="sqChH"><div class="sqSecH"><h2 id="sqChH">Squad challenges</h2><span>the same questions for everyone</span></div><div id="chBox"></div></section>';
    h += hallSection(sq);
  }
  h += topHTML();
  var act = document.activeElement, fid = act && body.contains(act) ? act.id : "";
  body.innerHTML = h;
  if (fid) { var back = document.getElementById(fid); if (back && body.contains(back)) try { back.focus({ preventScroll: true }); } catch (e) { } }
  var hb = body.querySelector("#sqHallBox"); if (hb) hb.__h = hb.innerHTML ? hallHTML(sq) : "";
  var mb = body.querySelector("#sqMembers"); if (mb) mb.__h = membersHTML(sq);
  if (sq && EV.challenge) EV.challenge.mount(body.querySelector('#chBox'));
}
function wire(el) {
  if (el.__sqWired) return; el.__sqWired = 1;
  function run(p, okMsg) { if (STATE.busy) return; STATE.busy = true; p.then(function (r) { STATE.busy = false; if (okMsg) EV.toast(okMsg); load(el, true); return r; }, function (e) { STATE.busy = false; EV.toast(e.setup ? "Squads are not ready yet." : (e.message || "Something went wrong")); }); }
  el.addEventListener("click", function (e) {
    var t = e.target; if (!onPage(el) || !t.closest) return;
    var j = t.closest("[data-sqjump]");
    if (j) { var sec = document.getElementById(j.getAttribute("data-sqjump")); if (sec) { var calm = false; try { calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (x) { } sec.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); var hd = sec.querySelector("h2"); if (hd) { hd.tabIndex = -1; try { hd.focus({ preventScroll: true }); } catch (x) { } } } return; }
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
      }, function (er) { STATE.busy = false; EV.toast(er.setup ? "Squads are not ready yet." : (er.message || "Could not join.")); });
      return;
    }
    if (t.closest("#sqCopy")) {
      var sq = STATE.sq; if (!sq) return; var txt = 'Join my EduVerse study squad "' + sq.name + '": open ' + siteUrl() + "#squad and enter the code " + sq.code;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast("Invite copied. Paste it to your friends."); }, function () { EV.toast(txt); });
      else EV.toast(txt);
      return;
    }
    if (t.closest("#sqLeave")) {
      if (!t.closest("#sqLeave").dataset.sure) { var b = t.closest("#sqLeave"); b.dataset.sure = "1"; b.textContent = "Tap again to confirm"; setTimeout(function () { if (b.isConnected) { b.textContent = "Leave squad"; delete b.dataset.sure; } }, 4000); return; }
      run(rpc("eduverse_squad_leave"), "You left the squad."); return;
    }
  });
  el.addEventListener("change", function (e) {
    if (!onPage(el)) return; var g = e.target.closest && e.target.closest("#sqGoal"); if (!g) return;
    run(rpc("eduverse_squad_set_goal", { p_goal: +g.value }), "Weekly goal updated.");
  });
  el.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || !onPage(el) || !e.target) return;
    if (e.target.id === "sqName") { e.preventDefault(); var c = $("#sqCreate"); if (c) c.click(); }
    if (e.target.id === "sqCode") { e.preventDefault(); var jn = $("#sqJoin"); if (jn) jn.click(); }
  });
}
function stopTimer() { if (STATE.timer) { clearInterval(STATE.timer); STATE.timer = 0; } }
V.squad = function (el) {
  STATE.el = el; skeleton(el); wire(el); load(el);
  /* who is studying now is read again about once a minute while this page is open (and stops when the student leaves) */
  stopTimer();
  if (EV.hall) STATE.timer = setInterval(function () { if (!onPage(el)) { stopTimer(); return; } if (!document.hidden) hallLoad(el, true); }, 60000);
  var prev = EV.cleanup; EV.cleanup = function () { stopTimer(); if (typeof prev === "function") try { prev(); } catch (e) { } };
};
document.addEventListener("ev-hall", function () { var el = STATE.el; if (!el || !onPage(el) || !EV.hall || !EV.hall.state) return; STATE.hall = EV.hall.state(); hallPaint(el); });
window.addEventListener("hashchange", function () { setTimeout(function () { if (!EV.route || EV.route.name !== "squad") stopTimer(); }, 0); });
/* a squad card on the dashboard: this week's progress, the running challenge, and links to the squad page */
var DASH = { at: 0, sq: undefined, ch: null, err: "" };
function dashBody() {
  var sq = DASH.sq, h = '<div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">👥 ' + (sq ? esc(sq.name) : "Study squads") + '</h3>' + (sq ? '<span class="pill gold">' + sq.members.length + ' / ' + MAX + ' members</span>' : "") + '</div>';
  if (DASH.sq === undefined) return h + '<p class="small muted" style="margin:0">Loading your squad…</p></div>';
  if (!sq) return h + '<p class="small muted" style="margin:0">Study with up to ' + MAX + ' friends. Everyone’s XP this week adds up to one shared goal, and you can set each other quiz challenges.</p>' +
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
var origLoad = load; load = function () { DASH.at = 0; DASH.sq = undefined; origLoad.apply(null, arguments); };
/* a link to squads on the Ranks page */
var origRanks = V.ranks;
V.ranks = function (el) {
  origRanks(el);
  var head = $(".pageHead", el);
  if (head && !$("#sqLink", el)) head.insertAdjacentHTML("beforeend", '<div class="row" style="margin-top:12px"><a class="btn teal sm" id="sqLink" href="#squad">👥 Study squads</a></div>');
};
})();
