/* EduVerse · arena.js: the Arena page (#arena), the weekly tournament and the short opening scene.
   The Arena is the place for every fight on EduVerse. This file draws the page, adds a weekly
   tournament and plays a short welcome scene the first time the page opens each day (see "the Arena
   opening" below: skippable, quiet on calm devices, made with the code sounds of boss-audio.js).
   Duels are duel.js, friends and profiles are friends.js, the monthly boss is boss.js: this file only
   uses what they offer, and every use is checked first (any of those files may not be loaded).

   The page, top to bottom
     1. Play now          my duel rating, my position and my place this week, then three big choices: Ranked duel,
                          Not-ranked duel (both use the subject or general choice of my last random duel and go through
                          EV.duel.ranked; with no usable choice they open #duel) and Challenge a friend.
     2. Monthly boss      whatever EV.boss.cardHTML() gives (boss.js), drawn again on the "ev-boss" event. When that file
                          is not loaded there is simply nothing here.
     3. This week's tournament   a countdown to the reset, my own row, the top 5, last week's three winners, the rule in
                          plain words and "See the full table" (the Ranks page). Needs server-changes/arena.sql (run after
                          duels-ranked.sql). Until that has been run the card says "The weekly tournament is almost
                          ready" and everything else on the page still works.
     4. Challenge a friend       up to 10 friends, in a duel / online / away / offline, each with a Challenge button.
     5. Recent matches    the last 5 finished duels on this device; each opens its review. Links to the leaderboards
                          and to every duel option.

   The full table lives on the Ranks page: this file adds one entry to EV.ranksExtra ({ id: "week", label: "🗓️ This
   week", order: 20, html, load, onShow }) with my row, the top 10 and "Show top 50", last week's winners and the rule,
   and fires the "ev-ranks" document event when the table has changed.

   The tournament: every RANKED duel against a random student counts for the week in which it ended. A win is 3 points,
   a draw 1, a loss 0. The server works the table out from the ranked duels it already keeps; this file only shows it.
   GENERAL TIME: a week runs from Monday 00:00 to the next Monday 00:00 on the world's standard clock (UTC); the server
   decides that. The page never names a place or a time zone. It shows a countdown (from the seconds the server sends,
   so a wrong clock on the device does not matter) and the moment the week ends on the student's OWN device clock
   ("Monday 28 December at 05:00, your time"). When the countdown reaches zero the page asks for the new week by itself.

   The server is asked: when the Arena or the "This week" leaderboard opens (not more often than every 15 seconds) and
   when a week ends. The friends list is read again only when friends.js says something changed (its own once-a-minute
   check). There is no new loop.

   Other code can use: EV.arena.open(), EV.arena.place() (my place in this week's tournament, or null when not known),
   EV.arena.week() (the last answer of the server), EV.arena.refresh(), and the "ev-arena" document event (the
   tournament data changed; detail.place = my place or null). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.views || EV.arena) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;
  var TOP_CARD = 5, TOP_SHORT = 10, TOP_MAX = 50, FRIENDS_MAX = 10, RECENT_MAX = 5, FRESH = 15000, RK_NEED = 12;
  var HANDLE_RE = /^[A-HJ-NP-Z2-9]{8}$/, CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/, REF_RE = /^[a-z0-9][a-z0-9/_-]{0,59}$/, DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  function byId(id) { return document.getElementById(id); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function num(x) { return Number(x || 0).toLocaleString("en-US"); }
  function int(x) { x = Number(x); return isFinite(x) ? Math.floor(x) : 0; }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function onPage() { return !!(P.el && P.el.isConnected && EV.route && EV.route.name === "arena" && byId("arWeek")); }
  function rankBoxes() { return [].slice.call(document.querySelectorAll(".arRk")); }
  function plural(n, one, many) { return num(n) + " " + (Number(n) === 1 ? one : many); }
  function subjName(o) { return o ? (o.s.name + " " + (o.s.code || "")).trim() : ""; }
  function nameOf(m) { return String((m && m.name) || "Student"); }
  function who() { return ST.profile ? String(ST.profile.email || ST.profile.name || "me") : ""; }
  function calm() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  /* put new HTML into a box only when it changed, and keep the keyboard on the same control */
  function setBox(box, html) {
    if (!box || box.__h === html) return false;
    var act = document.activeElement, inside = !!(act && box.contains(act)), id = inside ? (act.id || "") : "", key = inside && act.getAttribute ? (act.getAttribute("data-k") || "") : "";
    box.__h = html; box.innerHTML = html;
    var again = id ? byId(id) : key ? box.querySelector('[data-k="' + key + '"]') : null;
    if (again && !again.disabled) { try { again.focus({ preventScroll: true }); } catch (e) { } }
    return true;
  }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".arPage .btn,.arRk .btn{white-space:normal;text-align:center;line-height:1.25}.arPage .btn.sm,.arRk .btn.sm{min-height:40px}" +
    ".arH{font-size:.74rem;letter-spacing:.12em;text-transform:uppercase;color:#a9b0b8;margin:0 0 10px;font-weight:700}" +
    ".arPage h2.arH2,.arRk h3.arH2{font-size:1.25rem;font-weight:700;line-height:1.2}.arPage .arH3,.arRk .arH3{font-size:.98rem;font-weight:700;font-family:var(--display);margin:0}" +
    ".arNote{font-size:.86rem;color:#a9b0b8;line-height:1.55;margin:0}.arNote b{color:var(--ivory)}" +
    ".arSec{margin-top:22px}.arPage .card{scroll-margin-top:84px;align-content:start}.arRk{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0}" +
    /* the strip: rating, position, this week */
    ".arStrip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px}" +
    ".arStat{display:grid;gap:2px;align-content:start;min-height:64px;padding:12px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--deck);color:var(--ivory);text-decoration:none;font:inherit;text-align:left;cursor:pointer;min-width:0}" +
    ".arStat:hover{border-color:var(--rim2)}.arStat:focus-visible,.arTile:focus-visible,.arChip:focus-visible,.arRec:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    ".arStat .k{font-size:.68rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#a9b0b8}.arStat .v{font-family:var(--display);font-weight:800;font-size:1.6rem;line-height:1.15;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".arStat .s{font-size:.8rem;color:#a9b0b8;line-height:1.35}.arStat.arHot{border-color:var(--goldline);background:var(--goldsoft)}.arStat.arHot .v{color:var(--gold)}" +
    "@media(max-width:620px){.arStrip{gap:8px}.arStat{padding:10px 10px}.arStat .k{font-size:.6rem;letter-spacing:.08em}.arStat .v{font-size:1.25rem}.arStat .s{font-size:.72rem}}" +
    ".arTitles{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.arTitles:empty{display:none}.arTitles .pill{font-size:.76rem;padding:6px 12px;white-space:normal}" +
    /* the three big choices */
    ".arPlay{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}" +
    ".arTile{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;align-content:start;justify-items:start;text-align:left;min-height:132px;padding:18px;border-radius:var(--r);border:1px solid var(--rim2);background:var(--deck);color:var(--ivory);font:inherit;cursor:pointer;transition:transform .18s,border-color .18s,background .18s}" +
    ".arTile:hover{transform:translateY(-2px)}.arTile .e{font-size:1.9rem;line-height:1}.arTile b{font-family:var(--display);font-size:1.25rem;line-height:1.15}.arTile .d{font-size:.86rem;color:#b9c0c8;line-height:1.45}" +
    ".arTile .u{font-size:.76rem;font-weight:700;color:var(--ivory);padding:3px 10px;border-radius:999px;border:1px solid var(--rim2);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".arTile.arGold{border-color:var(--goldline);background:radial-gradient(420px 200px at 0% 0%,rgba(240,180,41,.16),transparent 70%),var(--deck)}.arTile.arGold b{color:var(--gold)}.arTile.arGold:hover{border-color:var(--gold)}" +
    ".arTile.arTeal{border-color:var(--tealline);background:radial-gradient(420px 200px at 0% 0%,rgba(47,224,205,.13),transparent 70%),var(--deck)}.arTile.arTeal b{color:var(--teal)}.arTile.arTeal:hover{border-color:var(--teal)}" +
    ".arTile.arPlain:hover{border-color:var(--ivory)}" +
    "@media(max-width:820px){.arPlay{grid-template-columns:minmax(0,1fr);gap:10px}.arTile{grid-template-columns:auto minmax(0,1fr);column-gap:14px;min-height:76px;padding:14px 16px;align-items:center}.arTile .e{grid-row:1 / span 3;font-size:1.7rem}.arTile b{font-size:1.1rem}.arTile .u{justify-self:start}}" +
    ".arUsing{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px}" +
    /* the tournament */
    ".arLeft{font-size:.8rem;padding:6px 12px;white-space:normal;text-align:center}.arLeft b{font-variant-numeric:tabular-nums}" +
    ".arMe{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;padding:12px 14px;border-radius:14px;border:1px solid var(--goldline);background:var(--goldsoft);min-height:60px}" +
    ".arMe .arBig{font-family:var(--display);font-weight:800;font-size:1.6rem;color:var(--gold);line-height:1;font-variant-numeric:tabular-nums}.arMe small{display:block;color:#b9c0c8;font-size:.8rem;line-height:1.45}" +
    ".arMe .arPts{font-family:var(--display);font-weight:800;font-size:1.6rem;line-height:1;text-align:right;font-variant-numeric:tabular-nums}.arMe .arPts small{font-family:var(--body);font-weight:600;font-size:.68rem;letter-spacing:.1em;text-transform:uppercase}" +
    ".arTblBox{border:1px solid var(--rim);border-radius:14px;padding:4px 6px;min-width:0}" +
    ".arTbl{table-layout:fixed}.arTbl th,.arTbl td{vertical-align:middle;padding:6px 8px}.arTbl tbody tr:last-child td{border-bottom:0}" +
    ".arTbl th:first-child,.arTbl td:first-child{width:3.4em;text-align:center}.arTbl .cP{width:5.4em;text-align:right;font-variant-numeric:tabular-nums}.arTbl .cW{width:11.4em;text-align:right;white-space:nowrap;color:#b9c0c8;font-variant-numeric:tabular-nums}" +
    ".arTbl td.cP b{font-size:1rem}.arTbl tr.me td{background:var(--goldsoft)}.arTbl .m{font-size:1.1rem}" +
    ".arTbl.arShort tbody tr.arMore{display:none}.arAll{display:flex;justify-content:center;padding:8px 0 2px}" +
    ".arChip{display:inline-flex;align-items:center;gap:8px;min-height:40px;max-width:100%;padding:0 12px 0 4px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--ivory);font:inherit;font-weight:600;cursor:pointer;text-align:left;vertical-align:middle}" +
    "button.arChip:hover{border-color:var(--goldline)}.arChip .d{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--deck3);border:1px solid var(--rim2);font-size:.78rem;font-weight:800;color:var(--gold)}.arChip .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}span.arChip{cursor:default}" +
    "@media(max-width:520px){.arTbl th,.arTbl td{padding:4px 4px}.arTbl th:first-child,.arTbl td:first-child{width:2.5em}.arTbl .cP{width:3.9em;padding-right:6px}.arTbl .cW{width:8.4em;font-size:.72rem}.arTbl th.cW{font-size:.62rem}.arChip .d{display:none}.arChip{padding:0 6px}.arMe{gap:10px;padding:10px 12px}.arMe .arBig,.arMe .arPts{font-size:1.35rem}}" +
    ".arLast{display:grid;gap:8px;padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck2)}" +
    ".arPod{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.arPod li{display:flex;align-items:center;gap:4px;min-height:44px;padding:2px 12px 2px 10px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck);font-size:.86rem;max-width:100%}" +
    ".arPod li.p1{border-color:var(--goldline);background:var(--goldsoft)}.arPod li.me{outline:2px solid var(--gold);outline-offset:-2px}.arPod .pts{color:#b9c0c8;white-space:nowrap}.arPod .m{font-size:1.15rem}" +
    ".arMsg{font-size:.86rem;min-height:1.2em;margin:0;color:#a9b0b8}.arMsg:empty{display:none}" +
    ".arSoon{display:grid;gap:8px;justify-items:start;padding:18px;border-radius:14px;border:1px dashed var(--rim2)}.arSoon b{font-family:var(--display);font-size:1.15rem}" +
    ".arFoot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 14px}" +
    /* friends and recent matches */
    ".arFr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:8px 10px;border-radius:12px;border:1px solid var(--rim);min-height:60px}" +
    ".arFr .arFrWho{min-width:0}.arFr .arFrPres{grid-column:1 / -1;padding-left:6px;font-size:.78rem;color:#a9b0b8;min-width:0}.arFr .arFrPres .pfPres{flex-wrap:wrap}" +
    ".arFlash{animation:arFlash 1.4s ease-out 1}@keyframes arFlash{0%{box-shadow:0 0 0 0 rgba(240,180,41,.55)}100%{box-shadow:0 0 0 14px rgba(240,180,41,0)}}" +
    ".arRec{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--rim);min-height:56px;color:var(--ivory);text-decoration:none}" +
    ".arRec:hover{border-color:var(--goldline)}.arRec small{display:block;color:#a9b0b8;font-size:.8rem;line-height:1.4}.arRec .go{font-weight:700;font-size:.84rem;color:var(--gold);white-space:nowrap}" +
    ".arRec .w{font-weight:700}.arRec .w.w{color:var(--ok)}.arRec .w.l{color:var(--bad)}.arRec .w.t{color:var(--gold)}" +
    ".arWhat{margin:0;padding-left:1.2em;color:#b9c0c8;font-size:.92rem;line-height:1.7}.arWhat b{color:var(--ivory)}" +
    /* the opening scene: a short welcome, once a day, always skippable */
    "#arCine{position:fixed;inset:0;z-index:10020;background:#030507;overflow:hidden;display:grid;place-items:center;animation:arCFade .5s ease-out both}" +
    "@keyframes arCFade{0%{opacity:0}100%{opacity:1}}#arCine.arCOut{animation:arCOut .7s ease-in both}@keyframes arCOut{0%{opacity:1}100%{opacity:0}}" +
    ".arCFloor{position:absolute;left:-50%;right:-50%;bottom:-12%;height:70%;background:repeating-linear-gradient(90deg,rgba(240,180,41,.16) 0 2px,transparent 2px 90px),repeating-linear-gradient(0deg,rgba(240,180,41,.12) 0 2px,transparent 2px 56px);transform:perspective(520px) rotateX(64deg);transform-origin:50% 100%;animation:arCGrid 8s linear both;opacity:.9}" +
    "@keyframes arCGrid{0%{background-position:0 0,0 0;filter:brightness(.4)}100%{background-position:0 0,0 560px;filter:brightness(1.15)}}" +
    ".arCLogo{width:min(240px,60vw);opacity:0;transform:scale(.92);position:relative;z-index:2;transition:opacity 1.2s ease,transform 1.2s ease,filter 1.6s ease;filter:drop-shadow(0 0 0 rgba(240,180,41,0))}" +
    "#arCine.arCLogoOn .arCLogo{opacity:1;transform:scale(1);filter:drop-shadow(0 0 34px rgba(240,180,41,.75))}" +
    ".arCLights{position:absolute;top:8%;left:0;right:0;display:flex;justify-content:center;gap:min(4vw,26px);z-index:2}" +
    ".arCLights i{width:10px;height:10px;border-radius:50%;background:#2a2f38;transition:background .3s,box-shadow .5s}" +
    ".arCLights i.on{background:#ffd98a;box-shadow:0 0 18px rgba(240,180,41,.9)}" +
    ".arCPage{position:absolute;z-index:1;padding:6px 9px;border-radius:6px;background:rgba(20,26,36,.85);border:1px solid var(--rim2);color:#9fd0ff;font-weight:800;font-size:.9rem;opacity:0;animation:arCPage 6s ease-in both}" +
    "@keyframes arCPage{0%{opacity:0;transform:translateY(30vh) rotate(-8deg)}12%{opacity:.9}80%{opacity:.8}100%{opacity:0;transform:translateY(-46vh) rotate(10deg)}}" +
    ".arCGate{position:absolute;top:0;bottom:0;width:12px;z-index:1;transition:background 1s ease,box-shadow 1s ease}" +
    ".arCGate.l{left:6%}.arCGate.r{right:6%}" +
    "#arCine.arCGateOn .arCGate{background:linear-gradient(180deg,rgba(240,180,41,.05),rgba(240,180,41,.85) 50%,rgba(240,180,41,.05));box-shadow:0 0 44px rgba(240,180,41,.5)}" +
    ".arCTitle{position:relative;z-index:3;text-align:center;padding:0 16px;opacity:0;transform:translateY(14px);transition:opacity .9s ease,transform .9s ease}" +
    "#arCine.arCTitleOn .arCTitle{opacity:1;transform:none}" +
    ".arCTitle span{display:block;font-size:.72rem;font-weight:800;letter-spacing:.3em;color:var(--gold);text-transform:uppercase;margin-bottom:8px}" +
    ".arCTitle b{display:block;font-family:var(--display);font-weight:800;font-size:clamp(1.7rem,7vw,3.2rem);line-height:1.1;color:#fff;text-shadow:0 0 30px rgba(240,180,41,.45)}" +
    "#arCine .arCSkip{position:absolute;right:14px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:4;min-height:44px;min-width:84px;padding:0 20px;border-radius:999px;border:1px solid var(--rim2);background:rgba(3,4,5,.72);color:var(--ivory);font:700 .9rem var(--body);cursor:pointer}#arCine .arCSkip:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
    "body.arCining #voiceFloat,body.arCining #voiceTalk,body.arCining #voiceBubble,body.arCining #voiceAsk{display:none!important}" +
    "@media(prefers-reduced-motion:reduce){.arCFloor,.arCPage{animation:none}.arCLogo,.arCTitle,.arCLights i,.arCGate{transition:none}}" +
    "@media(prefers-reduced-motion:reduce){.arTile{transition:none}.arTile:hover{transform:none}.arFlash{animation:none}}";
  function css() { if (byId("arStyle")) return; var st = document.createElement("style"); st.id = "arStyle"; st.textContent = CSS; document.head.appendChild(st); }
  css();

  /* ------------------------------------------------------------------ what the server told us (kept in memory only) ------------------------------------------------------------------ */
  var P = { el: null, timer: 0, all: false, msg: "", sent: null };
  var W = { data: undefined, err: "", at: 0, wait: null, endsAt: 0, off: false, roll: null, user: "" };   /* this week's tournament */
  var T = { data: undefined, at: 0, wait: null };                                                           /* my weekly titles */
  var ME = { data: undefined, err: "", at: 0, wait: null };                                                 /* my duel rating and position */
  var FR = { list: undefined, err: "", at: 0, wait: null };                                                 /* my friends (friends.js keeps them) */
  function forget() {
    if (W.roll) clearTimeout(W.roll.t);
    W.data = undefined; W.err = ""; W.at = 0; W.endsAt = 0; W.off = false; W.roll = null; W.user = "";
    T.data = undefined; T.at = 0; ME.data = undefined; ME.err = ""; ME.at = 0; FR.list = undefined; FR.err = ""; FR.at = 0; P.all = false;
  }
  function sameUser() { if (W.user !== who()) { forget(); W.user = who(); } }

  function row(r) {
    r = r || {};
    return { pos: int(r.pos), handle: HANDLE_RE.test(String(r.handle || "")) ? String(r.handle) : "", name: nameOf(r), points: int(r.points), wins: int(r.wins), draws: int(r.draws), losses: int(r.losses), games: int(r.games), elo: int(r.elo), is_me: r.is_me === true };
  }
  function tidyWeek(d) {
    d = d && typeof d === "object" ? d : {};
    var me = d.me && typeof d.me === "object" && int(d.me.games) > 0 ? { pos: int(d.me.pos), points: int(d.me.points), wins: int(d.me.wins), draws: int(d.me.draws), losses: int(d.me.losses), games: int(d.me.games) } : null;
    var last = d.last && typeof d.last === "object" && Array.isArray(d.last.winners) ? d.last.winners.slice(0, 3).map(row).filter(function (w) { return w.pos >= 1 && w.pos <= 3; }) : [];
    var ru = d.rules && typeof d.rules === "object" ? d.rules : {};
    return {
      starts_on: DAY_RE.test(String(d.starts_on || "")) ? String(d.starts_on) : "", ends_on: DAY_RE.test(String(d.ends_on || "")) ? String(d.ends_on) : "", tz: String(d.tz || ""),
      week_start: String(d.week_start || ""), secs: Math.max(0, int(d.ends_in_secs)), total: Math.max(0, int(d.total)),
      top: (Array.isArray(d.top) ? d.top : []).slice(0, TOP_MAX).map(row), me: me, last: last,
      last_on: d.last && DAY_RE.test(String(d.last.starts_on || "")) ? String(d.last.starts_on) : "",
      rules: { win: ru.win == null ? 3 : int(ru.win), draw: ru.draw == null ? 1 : int(ru.draw), loss: ru.loss == null ? 0 : int(ru.loss) }
    };
  }
  /* one name for "which week": the week's first day as the server names it, else the moment the week starts */
  function weekKey(w) { return w ? (w.starts_on || w.week_start || "") : ""; }

  function loadWeek(force) {
    if (!signedIn()) return Promise.resolve(null);
    sameUser();
    if (W.wait) return W.wait;
    if (!force && W.at && Date.now() - W.at < FRESH) return Promise.resolve(W.data || null);
    var asked = Date.now();
    W.wait = rpc("eduverse_arena_week", { p_limit: TOP_MAX }).then(function (d) {
      W.wait = null; W.at = Date.now(); W.err = ""; W.off = false;
      W.data = tidyWeek(d);
      W.endsAt = asked + Math.round((Date.now() - asked) / 2) + W.data.secs * 1000;       /* the server's seconds, counted from the middle of the request */
      return W.data;
    }, function (e) {
      W.wait = null; W.at = Date.now();
      if (e.setup) { W.err = "setup"; W.off = true; W.data = undefined; }
      else W.err = e.message || "Could not load the tournament.";
      return null;
    });
    W.wait.then(changed);
    return W.wait;
  }
  function loadTitles(force) {
    if (!signedIn() || T.wait || W.err === "setup") return;
    if (!force && T.at && Date.now() - T.at < 300000) return;
    T.wait = rpc("eduverse_arena_titles", {}).then(function (d) {
      T.wait = null; T.at = Date.now(); d = d && typeof d === "object" ? d : {};
      T.data = { golds: Math.max(0, int(d.golds)), silvers: Math.max(0, int(d.silvers)), bronzes: Math.max(0, int(d.bronzes)), last: int(d.last_week_pos) >= 1 && int(d.last_week_pos) <= 3 ? int(d.last_week_pos) : 0 };
      paintTitles();
    }, function () { T.wait = null; T.at = Date.now(); });
  }
  function loadMe(force) {
    if (!signedIn() || ME.wait) return;
    if (!force && ME.at && Date.now() - ME.at < FRESH) return;
    ME.wait = rpc("eduverse_duel_top", { p_scope: "general", p_limit: 1 }).then(function (d) {
      ME.wait = null; ME.at = Date.now(); ME.err = ""; d = d && typeof d === "object" ? d : {};
      var me = d.me && typeof d.me === "object" ? d.me : null;
      ME.data = { total: Math.max(0, int(d.total)), elo: me && int(me.elo) ? int(me.elo) : 1000, pos: me ? int(me.pos) : 0, games: me ? int(me.games) : 0, wins: me ? int(me.wins) : 0, losses: me ? int(me.losses) : 0, draws: me ? int(me.draws) : 0 };
      paintStrip();
    }, function (e) { ME.wait = null; ME.at = Date.now(); ME.err = e.setup ? "setup" : (e.message || "error"); paintStrip(); });
  }
  /* friends.js keeps the list and asks the server at most every 30 seconds; here it is only read */
  function loadFriends() {
    var F = EV.friends;
    if (!signedIn() || !F || typeof F.list !== "function" || FR.wait) return;
    if (FR.err && Date.now() - FR.at < 60000) return;             /* after a failure: not again for a minute */
    var got; try { got = F.list(); } catch (e) { got = null; }
    if (!got || typeof got.then !== "function") { FR.list = Array.isArray(got) ? got : []; FR.at = Date.now(); paintFriends(); return; }
    if (Array.isArray(got) && got.length && FR.list === undefined) { FR.list = got.slice(); paintFriends(); }      /* what is known already, at once */
    FR.wait = Promise.resolve(got.then(function (a) { return a; })).then(function (a) {
      FR.wait = null; FR.at = Date.now(); FR.err = ""; FR.list = Array.isArray(a) ? a : []; paintFriends();
    }, function (e) { FR.wait = null; FR.at = Date.now(); FR.err = e && e.setup ? "setup" : ((e && e.message) || "error"); if (FR.list === undefined) FR.list = null; paintFriends(); });
  }

  /* ------------------------------------------------------------------ words ------------------------------------------------------------------ */
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  /* the moment this week ends, on the student's OWN device clock (no time zone is asked for, so the device's own is
     used): { day: "Monday", date: "Monday 28 December", time: "05:00" }. It is rounded to the minute so that it reads the
     same each time the table is loaded. Null until the server has answered. */
  function endMoment() {
    if (!W.data || !W.endsAt) return null;
    var d = new Date(Math.round(W.endsAt / 60000) * 60000); if (isNaN(d.getTime())) return null;
    return { day: DAYS[d.getDay()], date: DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()], time: ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) };
  }
  function leftText(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    function u(n, one, many) { return n + " " + (n === 1 ? one : many); }
    if (d >= 1) return u(d, "day", "days") + " " + u(h, "hour", "hours");
    if (h >= 1) return u(h, "hour", "hours") + " " + m + " min";
    if (m >= 1) return m + " min " + x + " s";
    return x + " s";
  }
  function ordinal(n) { return n === 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : "number " + num(n); }
  function record(r) { return num(r.wins) + " won · " + num(r.draws) + " drawn · " + num(r.losses) + " lost"; }
  function wdl(r) { return num(r.wins) + " W · " + num(r.draws) + " D · " + num(r.losses) + " L"; }
  var MEDAL = ["", "🥇", "🥈", "🥉"];

  /* ------------------------------------------------------------------ Play now: which subject would a random duel use? ------------------------------------------------------------------ */
  /* the same test duel.js makes: the subject is on this device, has at least 12 flashcards and 12 of the easier three levels */
  function usable(ref) {
    if (typeof ref !== "string" || !REF_RE.test(ref)) return false;
    var o = EV.BYREF && EV.BYREF[ref]; if (!o || typeof EV.cardsFor !== "function") return false;
    var cs = EV.cardsFor(o), easy = 0; if (cs.length < RK_NEED) return false;
    for (var i = 0; i < cs.length && easy < RK_NEED; i++) if ((Number(cs[i].d) || 1) <= 3) easy++;
    return easy >= RK_NEED;
  }
  /* the choice of the last random duel on this device: { mode, refs }, or null when there is none that still works */
  function lastChoice() {
    var L = ST.duelLast, refs;
    if (L && typeof L === "object" && Array.isArray(L.refs)) {
      refs = L.refs.filter(function (r, i, a) { return usable(r) && a.indexOf(r) === i; });
      if (refs.length) return L.mode === "general" ? { mode: "general", refs: refs.slice(0, 8) } : { mode: "subject", refs: [refs[0]] };
    }
    if (usable(ST.duelRkRef)) return { mode: "subject", refs: [ST.duelRkRef] };
    refs = (Array.isArray(ST.duelGen) ? ST.duelGen : []).filter(function (r, i, a) { return usable(r) && a.indexOf(r) === i; });
    if (refs.length) return { mode: "general", refs: refs.slice(0, 8) };
    return null;
  }
  function choiceText(c) {
    if (!c) return "";
    return c.mode === "general" ? "General · " + plural(c.refs.length, "subject", "subjects") : subjName(EV.BYREF[c.refs[0]]);
  }
  function canRanked() { return !!(EV.duel && typeof EV.duel.ranked === "function"); }
  function play(rated) {
    var c = lastChoice();
    if (!canRanked() || !c) { EV.toast("Choose a subject for your duel first."); EV.go("duel"); return; }
    try { EV.duel.ranked(c.mode, c.refs.slice(), !!rated); } catch (e) { if (window.console) console.error(e); EV.go("duel"); }
  }
  function toFriends() {
    function go() {
      var list = friendsShown();
      if (!list.length) { EV.go("duel"); return; }
      var card = byId("arFriends"), b = card && card.querySelector("[data-ar-chal]");
      if (!b) { EV.go("duel"); return; }
      try { card.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); } catch (e) { try { card.scrollIntoView(); } catch (x) { } }
      try { b.focus({ preventScroll: true }); } catch (e) { }
      card.classList.remove("arFlash"); void card.offsetWidth; card.classList.add("arFlash");
      say("Pick a friend to challenge.");
    }
    if (FR.list !== undefined || !FR.wait) { go(); return; }
    var done = false, t = setTimeout(function () { if (!done) { done = true; go(); } }, 2500);          /* the list is on its way: wait for it, but not for long */
    FR.wait.then(function () { if (!done) { done = true; clearTimeout(t); if (onPage()) go(); } });
  }
  function say(t) { P.msg = t || ""; var m = byId("arSay"); if (m) m.textContent = P.msg; }

  /* ------------------------------------------------------------------ the parts of the Arena page ------------------------------------------------------------------ */
  function stripHTML() {
    var m = ME.data, w = W.data, rv, rs, pv, ps, wv, ws, hot = false;
    if (ME.err === "setup") { rv = "—"; rs = "Ranked duels are almost ready"; pv = "—"; ps = "Coming soon"; }
    else if (ME.err && !m) { rv = "—"; rs = "Could not load right now"; pv = "—"; ps = "Could not load right now"; }
    else if (!m) { rv = "…"; rs = "Loading your rating"; pv = "…"; ps = "Loading your position"; }
    else {
      rv = num(m.elo); rs = m.games ? plural(m.games, "ranked duel", "ranked duels") : "Everyone starts at 1000";
      if (m.games && m.pos) { pv = "#" + num(m.pos); ps = "of " + plural(m.total, "player", "players"); } else { pv = "—"; ps = "Play one ranked duel to get your place"; }
    }
    if (W.err === "setup") { wv = "—"; ws = "The weekly tournament is almost ready"; }
    else if (W.err && !w) { wv = "—"; ws = "Could not load right now"; }
    else if (!w) { wv = "…"; ws = "Loading this week"; }
    else if (W.roll) { wv = "…"; ws = "A new week is starting"; }
    else if (w.me) { wv = "#" + num(w.me.pos); ws = plural(w.me.points, "point", "points") + " · " + plural(w.me.games, "duel", "duels"); hot = true; }
    else { wv = "—"; ws = "No ranked duel yet this week"; }
    function cell(tag, attrs, k, v, s, cls) { return "<" + tag + ' class="arStat' + (cls || "") + '" ' + attrs + '><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + "</span></" + tag + ">"; }
    return cell("a", 'href="#ranks" id="arStatRating"', "⚔️ Duel rating", rv, rs) + cell("a", 'href="#ranks" id="arStatPos"', "📊 Position", pv, ps) +
      cell("button", 'type="button" id="arStatWeek"', "🏆 This week", wv, ws, hot ? " arHot" : "");
  }
  function paintStrip() { if (onPage()) setBox(byId("arStrip"), stripHTML()); }
  function titlesHTML() {
    var t = T.data; if (!t) return "";
    var out = [];
    if (t.golds) out.push('<span class="pill gold" id="arGold">🏅 Weekly champion ×' + num(t.golds) + "</span>");
    if (t.silvers) out.push('<span class="pill">🥈 Second place ×' + num(t.silvers) + "</span>");
    if (t.bronzes) out.push('<span class="pill">🥉 Third place ×' + num(t.bronzes) + "</span>");
    if (t.last) out.push('<span class="pill teal" id="arLastPos">' + (t.last === 1 ? "You won last week's tournament!" : "You finished " + ordinal(t.last) + " last week") + "</span>");
    return out.join("");
  }
  function paintTitles() { if (onPage()) setBox(byId("arTitles"), titlesHTML()); }
  function playHTML() {
    if (!V.duel) return '<p class="arNote" id="arNoDuel">Duels are not on this device yet.</p>';
    var c = lastChoice(), txt = choiceText(c), ready = EV.flashReady !== false;
    function tile(id, cls, e, big, d, use) { return '<button type="button" class="arTile ' + cls + '" id="' + id + '"><span class="e" aria-hidden="true">' + e + "</span><b>" + big + '</b><span class="d">' + d + "</span>" + (use ? '<span class="u">' + esc(use) + "</span>" : "") + "</button>"; }
    var h = '<div class="arPlay">' +
      tile("arPlayRanked", "arGold", "🏆", "Ranked duel", "Changes your duel rating and counts for this week's tournament.", txt) +
      tile("arPlayFun", "arTeal", "🎈", "Not-ranked duel", "The same game, just for fun. Your rating does not change.", txt) +
      tile("arPlayFriend", "arPlain", "🤝", "Challenge a friend", "You both get the same questions at the same time. Never ranked.", "") + "</div>";
    h += '<div class="arUsing" id="arUsing"><p class="arNote">' + (c ? "Ranked and not-ranked duels find you a random student and use your last choice: <b>" + esc(txt) + "</b>."
      : ready ? "Ranked and not-ranked duels find you a random student. You have not chosen a subject yet, so both buttons open the duel page first."
        : "The flashcards are still loading…") + '</p><a class="btn sm" href="#duel" id="arChange">' + (c ? "Change subject" : "Choose a subject") + "</a></div>" +
      '<p class="arMsg" id="arSay" role="status" aria-live="polite">' + esc(P.msg) + "</p>" +
      '<div class="row"><button class="btn sm ghost" type="button" id="arCineAgain" title="Watch the Arena opening again">\u25B6 Arena opening</button></div>';
    return h;
  }
  function paintPlay() { if (onPage()) setBox(byId("arPlayBox"), playHTML()); }

  /* the monthly boss: boss.js draws its own card; this page only gives it a place */
  function hasBoss() { return !!(EV.boss && typeof EV.boss.cardHTML === "function"); }
  function bossHTML() {
    if (!hasBoss()) return "";
    try { var h = EV.boss.cardHTML(); return typeof h === "string" ? h : ""; } catch (e) { if (window.console) console.error(e); return ""; }
  }
  function paintBoss() {
    if (!onPage()) return;
    var box = byId("arBoss"); if (!box) return;
    var h = bossHTML(); setBox(box, h); box.hidden = !h;
  }

  function chipHTML(r) {
    var nm = nameOf(r), inner = '<span class="d" aria-hidden="true">' + esc(nm.charAt(0).toUpperCase()) + '</span><span class="n">' + esc(nm) + "</span>";
    return r.handle && EV.profile && typeof EV.profile.open === "function"
      ? '<button type="button" class="arChip" data-profile="' + esc(r.handle) + '" data-k="p' + esc(r.handle) + '" aria-label="Open the profile of ' + esc(nm) + '">' + inner + "</button>"
      : '<span class="arChip">' + inner + "</span>";
  }
  /* ---- the pieces of the tournament, used by the Arena card (short) and by the Ranks page (full) ---- */
  function pillHTML(left) {
    if (W.roll) return '<span class="pill gold arLeft" data-ar-pill>This week has ended</span>';
    return '<span class="pill gold arLeft" data-ar-pill><span aria-hidden="true">⏳</span><span>Ends in <b data-ar-left role="timer" aria-live="off">' + (left ? esc(leftText(W.endsAt - Date.now())) : "") + "</b></span></span>";
  }
  function soonHTML() {
    if (W.err === "setup") return '<div class="arSoon" data-ar-soon><b>The weekly tournament is almost ready</b><p class="arNote">The last database step has not been finished yet. Please check back soon. Duels and challenges already work.</p></div>';
    if (W.err) return '<div class="arSoon" data-ar-err><b>Could not load the tournament</b><p class="arNote">' + esc(W.err) + '</p><button class="btn gold sm" type="button" data-ar-retry data-k="retry">Try again</button></div>';
    return '<p class="arNote" data-ar-wait>Loading this week\'s table…</p>';
  }
  function datesHTML(w) {
    var e = W.roll ? null : endMoment();
    return '<p class="arNote" data-ar-dates>' + (e ? "This week ends on <b>" + esc(e.date) + " at " + esc(e.time) + "</b> (your time) · " : "") + (w.total ? plural(w.total, "player", "players") + " this week" : "Nobody on the table yet") + "</p>";
  }
  function rollHTML() {
    if (!W.roll) return "";
    return '<p class="arMsg" data-ar-roll role="status" aria-live="polite">' + (W.roll.stuck ? "The new week has not opened yet." : "Loading the new week…") + "</p>" +
      (W.roll.stuck ? '<div class="row"><button class="btn gold sm" type="button" data-ar-retry data-k="retry">Try again</button></div>' : "");
  }
  function meHTML(w) {
    var me = w.me;
    if (me) return '<div class="arMe" data-ar-me role="group" aria-label="My place this week"><span class="arBig">#' + num(me.pos) + '</span><div><b>You</b><small>Place ' + num(me.pos) + " of " + num(w.total) + " · " + record(me) + '</small></div><span class="arPts">' + num(me.points) + "<small>" + (me.points === 1 ? "point" : "points") + "</small></span></div>";
    return '<div class="arMe" data-ar-me role="group" aria-label="My place this week"><span class="arBig">—</span><div><b>You are not on this week\'s table yet</b><small>Play one ranked duel to join. A win is ' + plural(w.rules.win, "point", "points") + '.</small></div><span class="arPts">0<small>points</small></span></div>';
  }
  function emptyHTML() { return '<div class="arSoon" data-ar-empty><b>Nobody has played a ranked duel this week yet</b><p class="arNote">Be the first: one win puts your name on top.</p></div>'; }
  /* rows: how many rows to give; shown: how many are visible before "Show top 50" (0 = all of them, no button) */
  function tableHTML(w, rows, shown) {
    var list = w.top.slice(0, rows), more = shown > 0 && list.length > shown, short = more && !P.all;
    return '<div class="arTblBox"><table class="tbl arTbl' + (short ? " arShort" : "") + '" data-ar-tbl><caption class="sr">This week\'s tournament table</caption><thead><tr><th scope="col"><span class="sr">Place</span><span aria-hidden="true">#</span></th><th scope="col">Player</th><th scope="col" class="cP">Points</th><th scope="col" class="cW">Record</th></tr></thead><tbody>' +
      list.map(function (r, i) {
        var cls = (r.is_me ? "me" : "") + (shown > 0 && i >= shown ? " arMore" : "");
        return "<tr" + (cls ? ' class="' + cls.trim() + '"' : "") + "><td>" + (r.pos >= 1 && r.pos <= 3 ? '<span class="m" aria-hidden="true">' + MEDAL[r.pos] + '</span><span class="sr">' + r.pos + "</span>" : num(r.pos)) + "</td><td>" + chipHTML(r) + (r.is_me ? ' <span class="pill gold">You</span>' : "") +
          '</td><td class="cP"><b>' + num(r.points) + '</b></td><td class="cW">' + wdl(r) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      (more ? '<div class="arAll"><button type="button" class="btn sm" data-ar-toggle data-k="toggle" aria-expanded="' + (short ? "false" : "true") + '">' + toggleText(list.length, short) + "</button></div>" : "") + "</div>";
  }
  function toggleText(n, short) { return short ? (n >= TOP_MAX ? "Show top " + TOP_MAX : "Show all " + n + " players") : "Show top " + TOP_SHORT; }
  function lastHTML(w) {
    if (!w.last.length) return "";
    return '<div class="arLast" data-ar-last><p class="arH3" role="heading" aria-level="3">Last week\'s winners</p><ol class="arPod">' +
      w.last.map(function (r) { return '<li class="p' + r.pos + (r.is_me ? " me" : "") + '"><span class="m" aria-hidden="true">' + MEDAL[r.pos] + '</span><span class="sr">' + ordinal(r.pos) + ": </span>" + chipHTML(r) + '<span class="pts">' + plural(r.points, "point", "points") + (r.is_me ? " · you" : "") + "</span></li>"; }).join("") + "</ol></div>";
  }
  function ruleHTML(w, full) {
    var e = endMoment();
    return '<p class="arNote" data-ar-rule><b>How it works:</b> every ranked duel against a random student counts. A win is ' + plural(w.rules.win, "point", "points") + ", a draw " + num(w.rules.draw) + ", a loss " + num(w.rules.loss) + "." +
      (full ? " Equal points? More wins comes first, then fewer games, then the higher duel rating, then whoever won first." : "") +
      " Not-ranked duels and duels with a friend do not count. The table starts again once a week, at the same moment for everyone" + (e ? ": for you that is every " + esc(e.day) + " at " + esc(e.time) : "") + ".</p>";
  }
  /* the short card on the Arena page */
  function weekHTML() {
    var w = W.data, h = '<div class="hd"><h2 class="arH2">🏆 This week\'s tournament</h2>';
    if (!w) return h + "</div>" + soonHTML();
    h += pillHTML(false) + "</div>" + datesHTML(w) + rollHTML() + meHTML(w);
    h += w.top.length ? tableHTML(w, TOP_CARD, 0) : emptyHTML();
    h += lastHTML(w) + ruleHTML(w, false) +
      '<div class="arFoot"><span class="arNote" data-ar-foot>' + (w.total > TOP_CARD ? "These are the top " + TOP_CARD + " of " + num(w.total) + " players." : "The tournament gives no XP. It is for fun and for the title.") + '</span><a class="btn teal sm" href="#ranks" id="arFull" data-ar-full>See the full table</a></div>';
    return h;
  }
  function paintWeek() { if (onPage()) { setBox(byId("arWeek"), weekHTML()); tick(); } }
  /* the full table for the Ranks page (EV.ranksExtra) */
  function ranksHTML(left) {
    var w = W.data, h = '<div class="card stack"><div class="hd"><div><h3 class="arH2">🗓️ This week\'s tournament</h3><p class="arNote">Every ranked duel of this week counts. The table starts again every week.</p></div>';
    if (!signedIn()) return h + '</div><div class="arSoon"><b>Sign in to see this week\'s tournament</b><a class="btn gold sm" href="#signin">Sign in</a></div></div>';
    if (!w) return h + "</div>" + soonHTML() + "</div>";
    h += pillHTML(left) + "</div>" + datesHTML(w) + rollHTML() + meHTML(w);
    if (V.arena) h += '<div class="row"><a class="btn gold sm" href="#arena" data-ar-play>⚔️ Play in the Arena</a><span class="arNote">A ranked duel is how you get points.</span></div>';
    h += w.top.length ? tableHTML(w, TOP_MAX, TOP_SHORT) : emptyHTML();
    h += '<div class="arFoot"><span class="arNote" data-ar-count>' + plural(w.total, "player", "players") + " on the table" + (w.total > w.top.length ? " · the top " + w.top.length + " are listed" : "") + '</span><button type="button" class="btn sm" data-ar-refresh data-k="refresh">↻ Refresh</button></div></div>';
    h += lastHTML(w);
    h += '<div class="card stack">' + ruleHTML(w, true) + '<p class="arNote">The tournament gives no XP and no credits. It is for fun and for the title of weekly champion.</p></div>';
    return h;
  }
  function paintRanks() {
    var boxes = rankBoxes(); if (!boxes.length) return;
    var h = ranksHTML(false); boxes.forEach(function (b) { setBox(b, h); });
    startTimer(); tick();
  }
  /* the tournament data changed: draw it wherever it is on screen, and tell the other parts of the site (once for each real change) */
  function changed() {
    paintWeek(); paintStrip(); paintRanks();
    var sig = JSON.stringify([W.data ? [weekKey(W.data), W.data.total, W.data.me, W.data.top, W.data.last] : null, W.err, W.roll ? (W.roll.stuck ? 2 : 1) : 0]);
    if (sig === P.sent) return; P.sent = sig;
    try { document.dispatchEvent(new CustomEvent("ev-arena", { detail: { place: place(true) } })); } catch (e) { }
    try { document.dispatchEvent(new CustomEvent("ev-ranks", { detail: { id: "week" } })); } catch (e) { }
    try { var v = byId("view"); if (v && EV.dashLayout && typeof EV.dashLayout.tidy === "function" && EV.route && EV.route.name === "dashboard") EV.dashLayout.tidy(v); } catch (e) { }
  }

  var ORDER = { duel: 0, online: 1, away: 2, offline: 3 };
  function friendsShown() {
    var a = Array.isArray(FR.list) ? FR.list.filter(function (m) { return m && HANDLE_RE.test(String(m.handle || "")); }) : [];
    return a.map(function (m, i) { return { m: m, i: i, o: ORDER.hasOwnProperty(m.status) ? ORDER[m.status] : 4 }; }).sort(function (x, y) { return x.o - y.o || x.i - y.i; }).map(function (x) { return x.m; }).slice(0, FRIENDS_MAX);
  }
  function friendsHTML() {
    var F = EV.friends, Pf = EV.profile, reqs = 0;
    try { reqs = F && typeof F.inbox === "function" ? Math.max(0, int((F.inbox() || {}).requests)) : 0; } catch (e) { reqs = 0; }
    var h = '<div class="hd"><h2 class="arH2">🤝 Challenge a friend</h2>' + (reqs ? '<a class="pill gold" href="#friends" id="arReqs" style="min-height:40px;padding:0 14px;text-decoration:none;font-size:.78rem">' + plural(reqs, "new request", "new requests") + "</a>" : "") + "</div>";
    var link = V.duel ? '<a class="btn sm" href="#duel" id="arFrDuel">⚔️ Make a duel link</a>' : "";
    if (!F || !V.friends) return h + '<p class="arNote" id="arFrOff">Make a duel and send the link to a friend. You both get the same questions at the same time.</p>' + (link ? '<div class="row">' + link + "</div>" : "");
    if (FR.err === "setup") return h + '<p class="arNote" id="arFrSoon">Friends are almost ready. The database step has not been finished yet.</p>';
    if (FR.list === undefined) return h + '<p class="arNote" id="arFrWait">Loading your friends…</p>';
    if (FR.list === null) return h + '<p class="arNote" id="arFrErr">Your friends could not be loaded right now.</p><div class="row"><a class="btn sm" href="#friends" id="arFrOpen">🤝 Open Friends</a></div>';
    var list = friendsShown();
    if (!list.length) return h + '<p class="arNote" id="arFrNone">No friends yet. Add a friend with their friend code, then challenge them from here. You can also make a duel link and send it to anyone.</p><div class="row"><a class="btn teal sm" href="#friends" id="arFrOpen">🤝 Add friends</a>' + link + "</div>";
    h += '<p class="arNote">A duel with a friend is a friendly game. It never changes a rating.</p>' + list.map(function (m) {
      var nm = esc(nameOf(m)), pres = "", chip = "";
      try { chip = Pf && typeof Pf.miniHTML === "function" ? Pf.miniHTML(m) : ""; } catch (e) { chip = ""; }
      try { pres = Pf && typeof Pf.presenceHTML === "function" ? Pf.presenceHTML(m, { friend: true }) : ""; } catch (e) { pres = ""; }
      if (!chip) chip = "<b>" + nm + "</b>";
      return '<div class="arFr" data-h="' + esc(m.handle) + '"><div class="arFrWho">' + chip + "</div>" +
        (typeof F.challenge === "function" ? '<button class="btn gold sm" type="button" data-ar-chal="' + esc(m.handle) + '" data-k="c' + esc(m.handle) + '" aria-label="Challenge ' + nm + ' to a duel">⚔️ Challenge</button>' : "<span></span>") +
        (pres ? '<span class="arFrPres">' + pres + "</span>" : "") + "</div>";
    }).join("");
    return h + '<div class="row"><a class="btn sm" href="#friends" id="arFrOpen">🤝 All friends and requests</a></div>';
  }
  function paintFriends() { if (onPage()) setBox(byId("arFriends"), friendsHTML()); }

  function matches() {
    var a = [];
    try { a = EV.duel && typeof EV.duel.log === "function" ? EV.duel.log() : (Array.isArray(ST.duelLog) ? ST.duelLog : []); } catch (e) { a = []; }
    return (Array.isArray(a) ? a : []).filter(function (x) { return x && CODE_RE.test(String(x.c || "")) && Array.isArray(x.qs); }).slice().sort(function (x, y) { return (y.t || 0) - (x.t || 0); }).slice(0, RECENT_MAX);
  }
  function pts(x) { return String(Math.round((Number(x) || 0) * 2) / 2); }
  function recentHTML() {
    var rows = matches(), h = '<div class="hd"><h2 class="arH2">🕘 Recent matches</h2></div>';
    if (!rows.length) h += '<p class="arNote" id="arRecNone">Your finished duels on this device will show here. Tap one to see every question and answer again.</p>';
    else h += '<div class="stack" id="arRecList" style="gap:8px">' + rows.map(function (x) {
      var title = x.ref === "general" ? "General" : (subjName(EV.BYREF && EV.BYREF[x.ref]) || String(x.title || "Duel")), res = x.w === "w" ? "You won" : x.w === "l" ? "You lost" : "A tie";
      var kind = x.mode === "friend" ? "With a friend" : x.rated ? "Ranked" + (typeof x.de === "number" ? " (" + (x.de > 0 ? "+" : "") + x.de + ")" : "") : "Not ranked";
      var when = ""; try { when = new Date(x.t || Date.now()).toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (e) { when = ""; }
      var score = pts(x.me) + " to " + pts(x.th == null ? 0 : x.th);
      return '<a class="arRec" href="#duel-review-' + esc(x.c) + '" data-k="r' + esc(x.c) + '" aria-label="Review the ' + esc(title) + " match" + (x.nm ? " against " + esc(x.nm) : "") + ": " + res.toLowerCase() + " " + score + '">' +
        "<div><b>" + esc(title) + '</b><small><span class="w ' + (x.w === "w" ? "w" : x.w === "l" ? "l" : "t") + '">' + res + "</span> " + score + (x.nm ? " against " + esc(x.nm) : "") + " · " + esc(kind) + (when ? " · " + esc(when) : "") + '</small></div><span class="go" aria-hidden="true">Review →</span></a>';
    }).join("") + "</div>";
    return h + '<div class="row"><a class="btn sm" href="#ranks" id="arToRanks">🏆 Leaderboards</a><a class="btn sm" href="#duel" id="arToDuel">⚔️ All duel options</a></div>';
  }
  function paintRecent() { if (onPage()) setBox(byId("arRecent"), recentHTML()); }

  /* ------------------------------------------------------------------ the countdown, and what happens when a week ends ------------------------------------------------------------------ */
  var RETRY = [1500, 3000, 6000, 12000, 30000, 60000];
  function live() { return onPage() || rankBoxes().length > 0; }
  function startTimer() { if (!P.timer) P.timer = setInterval(tick, 1000); }
  function stopTimer() { clearInterval(P.timer); P.timer = 0; }
  function tick() {
    if (!live()) { stop(); return; }
    var w = W.data; if (!w || W.roll) return;
    var ms = W.endsAt - Date.now();
    if (ms <= 0) { rollover(); return; }
    var t = leftText(ms);
    [].forEach.call(document.querySelectorAll("[data-ar-left]"), function (el) { if (el.textContent !== t) el.textContent = t; });
  }
  /* the week has ended: show that at once, then ask for the new week (again, with longer waits, if the server cannot be reached) */
  function rollover() {
    if (W.roll || !W.data) return;
    W.roll = { was: weekKey(W.data), n: 0, t: 0, stuck: false };
    changed();
    nextTry();
  }
  function nextTry() {
    var r = W.roll; if (!r) return;
    if (r.n >= RETRY.length) { r.stuck = true; changed(); return; }
    clearTimeout(r.t);
    r.t = setTimeout(function () {
      if (W.roll !== r) return;
      if (document.hidden) { r.wake = true; return; }           /* a hidden tab waits; it asks when it is shown again */
      r.n++;
      loadWeek(true).then(function (d) {
        if (W.roll !== r) return;
        if (d && d.secs > 0) {                                  /* the server says a week is running: show it */
          var fresh = weekKey(d) !== r.was;
          W.roll = null; if (fresh) P.all = false;
          changed();
          if (fresh) { T.at = 0; loadTitles(true); say("A new week has started. Everyone is back to 0 points."); }
          return;
        }
        if (W.err === "setup") { W.roll = null; changed(); return; }
        nextTry();
      });
    }, RETRY[r.n]);
  }
  /* nothing of the tournament is on screen any more: stop the clock, and give up a week change that was under way */
  function stop() { stopTimer(); if (W.roll) { clearTimeout(W.roll.t); W.roll = null; W.at = 0; } }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden || !live()) return;
    var r = W.roll; if (r && r.wake) { r.wake = false; nextTry(); return; }
    tick();
  });

  /* ------------------------------------------------------------------ the Arena opening ------------------------------------------------------------------
     A short welcome scene the first time the Arena opens each day: the logo lights up, the arena lights come on one
     by one, the camera travels over the floor, study pages drift up, the gates glow, then WELCOME TO EDUVERSE ARENA.
     The score is made by code (boss-audio.js, key "arena"). It can always be skipped (button, Escape or a tap),
     reduced-effects devices are never auto-played, and a small "Opening" button on the page plays it again. */
  var CINE = null;
  function cineBody(on) { document.body.classList.toggle("arCining", !!on); }
  function cineStop() { cineBody(false); if (!CINE) return; var c = CINE; CINE = null; c.timers.forEach(clearTimeout); var A = window.EVBossAudio; if (A) A.stopLoop(); document.removeEventListener("keydown", c.key, true); if (c.d.parentNode) c.d.remove(); }
  function cine(replay) {
    if (CINE) return;
    var A = window.EVBossAudio || null, reduce = calm() || !!(ST.boss && ST.boss.calm);
    if (!replay && reduce) return;                                  /* calm devices go straight to the page */
    var day = (function () { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); })();
    if (!replay && ST.arCineDay === day) return;
    ST.arCineDay = day; if (EV.save) EV.save();
    var d = document.createElement("div"); d.id = "arCine"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "Welcome to EduVerse Arena");
    var SYMB = ["\u2211", "?", "\u2713", "A*", "\u03C0", "H\u2082O", "x\u00B2", "\u270E", "%", "\u03B2"], pages = "", i;
    for (i = 0; i < 10; i++) pages += '<span class="arCPage" aria-hidden="true" style="left:' + (6 + (i * 37) % 88) + '%;bottom:-10%;animation-delay:' + (1.6 + i * .34).toFixed(2) + 's">' + SYMB[i] + "</span>";
    var lights = ""; for (i = 0; i < 8; i++) lights += "<i></i>";
    d.innerHTML = '<div class="arCFloor" aria-hidden="true"></div><div class="arCGate l" aria-hidden="true"></div><div class="arCGate r" aria-hidden="true"></div><div class="arCLights" aria-hidden="true">' + lights + "</div>" + pages +
      '<img class="arCLogo" src="assets/eduverse-logo.png" alt="EduVerse">' +
      '<div class="arCTitle"><span>Welcome to</span><b>EDUVERSE ARENA</b></div>' +
      '<button type="button" class="arCSkip" id="arCSkip">Skip</button>';
    document.body.appendChild(d); cineBody(true);
    var C = CINE = { d: d, timers: [], key: null };
    var speed = reduce ? .4 : 1;
    function later(ms, fn) { C.timers.push(setTimeout(fn, Math.round(ms * speed))); }
    function end() { if (CINE !== C) return; CINE = null; cineBody(false); C.timers.forEach(clearTimeout); if (A) A.stopLoop(); document.removeEventListener("keydown", C.key, true); d.classList.add("arCOut"); setTimeout(function () { d.remove(); }, 750); }
    if (A) { A.unlock(); A.enter("arena"); A.loop("arena"); }
    later(300, function () { d.classList.add("arCLogoOn"); });
    [].slice.call(d.querySelectorAll(".arCLights i")).forEach(function (dot, k) { later(1100 + k * 170, function () { dot.classList.add("on"); if (A) A.sfx("tick"); }); });
    later(2500, function () { if (A) A.cue("arena", "wind"); });
    later(4300, function () { d.classList.add("arCGateOn"); if (A) A.cue("arena", "land"); });
    later(5100, function () { d.classList.add("arCTitleOn"); if (A) A.sfx("go"); });
    later(7800, end);
    d.querySelector("#arCSkip").addEventListener("click", function (e) { e.stopPropagation(); end(); });
    d.addEventListener("click", function (e) { if (e.target === d || e.target.classList.contains("arCFloor")) end(); });
    C.key = function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); } };
    document.addEventListener("keydown", C.key, true);
    try { d.querySelector("#arCSkip").focus({ preventScroll: true }); } catch (e) { }
  }

  /* ------------------------------------------------------------------ #arena ------------------------------------------------------------------ */
  function headHTML() {
    return '<div class="pageHead"><span class="eyebrow"><b>The Arena</b> · Every fight in one place</span><h1>Arena</h1><p class="sub">1v1 duels, a tournament that starts again every week' + (hasBoss() ? ", the monthly boss" : "") + " and your friends to challenge.</p></div>";
  }
  function signedOutHTML() {
    return '<div class="in page arPage">' + headHTML() +
      '<div class="card stack" id="arOut"><h2 class="arH2">What is the Arena?</h2><ul class="arWhat">' +
      "<li><b>1v1 duels:</b> race another student through the same flashcard questions. Play ranked, or just for fun.</li>" +
      "<li><b>A weekly tournament:</b> every ranked duel gives points. The table starts again every week.</li>" +
      (hasBoss() ? "<li><b>The monthly boss:</b> one big fight each month.</li>" : "") +
      "<li><b>Challenge a friend:</b> see who is online and send them a duel.</li></ul>" +
      '<p class="arNote">Other students only ever see your first name. The Arena never gives XP: it is for fun and practice.</p>' +
      '<div class="row"><a class="btn gold" href="#signin" id="arSignin">Sign in to play</a></div></div></div>';
  }
  /* "See the full table" opens the Ranks page (the link does that). If the Ranks page can choose a tab, ask for this week's. */
  function toRanksTab() {
    EV.ranksWant = "week";
    var tries = 0;
    (function again() {
      if (!EV.route || EV.route.name !== "ranks") { if (++tries < 20) setTimeout(again, 50); return; }
      try { if (EV.duelRanks && typeof EV.duelRanks.tab === "function") EV.duelRanks.tab("week"); } catch (e) { }
    })();
  }
  /* one listener for the Arena page and for the table on the Ranks page */
  document.addEventListener("click", function (e) {
    var t = e.target, b; if (!t || !t.closest) return;
    var rk = t.closest(".arRk"), inPage = !rk && !!t.closest(".arPage") && onPage();
    if (!inPage && !rk) return;
    if ((b = t.closest("[data-ar-toggle]"))) {                    /* every row is already in the page: this only shows or hides them */
      var scope = rk || byId("arWeek"), tb = scope && scope.querySelector("[data-ar-tbl]");
      P.all = !P.all;
      if (tb) tb.classList.toggle("arShort", !P.all);
      b.setAttribute("aria-expanded", P.all ? "true" : "false"); b.textContent = toggleText(tb ? tb.querySelectorAll("tbody tr").length : TOP_MAX, !P.all);
      if (rk) rk.__h = ranksHTML(false);
      if (!P.all && tb) { try { tb.scrollIntoView({ block: "nearest" }); } catch (x) { } }
      return;
    }
    if (t.closest("[data-ar-retry]") || t.closest("[data-ar-refresh]")) {
      if (W.wait) return;
      if (W.roll) { clearTimeout(W.roll.t); W.roll = null; }
      if (t.closest("[data-ar-retry]")) { W.err = ""; W.data = undefined; changed(); }
      else if (Date.now() - W.at < 5000) { EV.toast("The table is up to date."); return; }
      loadWeek(true).then(function () { if (W.data && !W.err && live()) EV.toast("The table is up to date."); });
      if (inPage) loadMe(true);
      return;
    }
    if (!inPage) return;
    if (t.closest("#arPlayRanked")) { play(true); return; }
    if (t.closest("#arPlayFun")) { play(false); return; }
    if (t.closest("#arPlayFriend")) { toFriends(); return; }
    if (t.closest("#arCineAgain")) { cine(true); return; }
    if (t.closest("[data-ar-full]")) { toRanksTab(); return; }
    if (t.closest("#arStatWeek")) {
      var card = byId("arWeek"); if (!card) return;
      try { card.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" }); } catch (x) { }
      try { card.focus({ preventScroll: true }); } catch (x) { }
      return;
    }
    if ((b = t.closest("[data-ar-chal]"))) {
      var hd = b.getAttribute("data-ar-chal");
      try { if (EV.friends && typeof EV.friends.challenge === "function") { EV.friends.challenge(hd); return; } } catch (x) { if (window.console) console.error(x); }
      EV.go("duel");
    }
  });
  V.arena = function (el) {
    css(); stop();
    P.el = el; P.msg = "";
    if (!LV.hasSession()) { el.innerHTML = signedOutHTML(); return; }
    sameUser();
    el.innerHTML = '<div class="in page arPage">' + headHTML() +
      '<section aria-labelledby="arPlayH"><h2 class="arH" id="arPlayH">Play now</h2><div class="arStrip" id="arStrip"></div><div class="arTitles" id="arTitles"></div><div id="arPlayBox"></div></section>' +
      '<section class="arSec" id="arBoss" aria-label="Monthly boss" hidden></section>' +
      '<section class="arSec" aria-label="This week\'s tournament"><div class="card stack" id="arWeek" tabindex="-1" style="outline:none"></div></section>' +
      '<div class="grid g2 arSec"><section class="card stack" id="arFriends" aria-label="Challenge a friend"></section><section class="card stack" id="arRecent" aria-label="Recent matches"></section></div></div>';
    paintStrip(); paintTitles(); paintPlay(); paintBoss(); paintWeek(); paintFriends(); paintRecent();
    EV.cleanup = function () { if (!rankBoxes().length) stop(); if (!(EV.route && EV.route.name === "arena")) cineStop(); };
    cine(false);
    startTimer();
    if (!ST.arenaSeen) { ST.arenaSeen = 1; if (EV.save) EV.save(); }
    loadWeek(false).then(function () { loadTitles(false); });
    loadMe(false); loadFriends();
  };

  /* ------------------------------------------------------------------ the Ranks page: one more leaderboard tab ------------------------------------------------------------------ */
  /* html()   the tab's content as it is known now (the Ranks page puts it into its panel)
     load()   asks the server when what we have is older than 15 seconds; resolves when the content is ready
     onShow() the panel is on screen: start the countdown and make sure the data is on its way
     Whenever the table changes, the box is drawn again here AND the "ev-ranks" event is fired, so it does not matter
     whether the Ranks page draws the tab again by itself. */
  var RANKS = {
    id: "week", label: "🗓️ This week", order: 20,
    html: function () { css(); setTimeout(function () { startTimer(); tick(); }, 0); return '<div class="arRk">' + ranksHTML(true) + "</div>"; },
    load: function () { return signedIn() ? loadWeek(false).then(function () { return W.data || null; }) : Promise.resolve(null); },
    onShow: function (el) {
      css(); startTimer();
      if (signedIn() && !W.wait && !(W.at && Date.now() - W.at < FRESH)) loadWeek(false);
      if (el && el.querySelector && !el.querySelector(".arRk")) { try { el.innerHTML = RANKS.html(); } catch (e) { } }
      tick();
    }
  };
  EV.ranksExtra = Array.isArray(EV.ranksExtra) ? EV.ranksExtra : [];
  if (!EV.ranksExtra.some(function (x) { return x && x.id === "week"; })) EV.ranksExtra.push(RANKS);

  /* ------------------------------------------------------------------ things that change while the page is open ------------------------------------------------------------------ */
  /* friends.js says: the inbox was checked, a request arrived, the list was read. Draw the card again from what it holds. */
  document.addEventListener("ev-friends", function () {
    if (!onPage()) return;
    if (Array.isArray(FR.list) && EV.friends && typeof EV.friends.list === "function") {        /* what friends.js holds now (it has answered before) */
      try { var a = EV.friends.list(); if (Array.isArray(a)) FR.list = a.slice(); } catch (e) { }
    }
    paintFriends();
    if (!FR.wait && Date.now() - FR.at > 20000) loadFriends();
  });
  /* boss.js says its card has changed */
  document.addEventListener("ev-boss", paintBoss);
  /* the flashcards arrived after the page: now we know which subject a random duel would use */
  document.addEventListener("ev-flash", function () { if (onPage()) paintPlay(); });
  /* signed out, or another student signed in on this device: nothing of the last student may stay */
  window.addEventListener("hashchange", function () { setTimeout(function () { if (!signedIn()) forget(); else sameUser(); if (!live()) { stop(); cineStop(); } }, 0); });

  /* ------------------------------------------------------------------ my place, for other parts of the site ------------------------------------------------------------------ */
  /* my place this week, when it is known (asked for in the last minutes, for the week that is still running) */
  function place(quiet) {
    if (!signedIn()) return null;
    if (!quiet) kick();
    var w = W.data;
    if (!w || W.user !== who() || W.roll || W.endsAt <= Date.now() || !w.me) return null;
    return w.me.pos || null;
  }
  /* Asking for the place may look it up, but gently: only for students who have used the Arena or played a random duel,
     at most every 10 minutes, and never again in this visit once the server says the tournament is not set up. */
  function kick() {
    if (W.wait || W.off || document.hidden) return;
    if (!(ST.arenaSeen || ST.duelLast || (Array.isArray(ST.duelLog) && ST.duelLog.length))) return;
    if (W.at && Date.now() - W.at < 600000 && W.user === who()) return;
    setTimeout(function () { if (!W.wait && signedIn() && !(W.at && Date.now() - W.at < 600000 && W.user === who())) loadWeek(true); }, 0);
  }

  /* ------------------------------------------------------------------ route, back button ------------------------------------------------------------------ */
  var parse0 = EV.parse;
  EV.parse = function () {
    if ((location.hash || "").slice(1) === "arena") return { name: "arena" };
    return parse0.apply(this, arguments);
  };
  var ctx0 = EV.ctx;
  if (ctx0) EV.ctx = function () { var c = ctx0.apply(this, arguments); if (EV.route && EV.route.name === "arena") c.label = "Arena"; return c; };
  if (EV.backnav) {
    EV.backnav.parent("arena", function () { return { to: "#dashboard", label: "Dashboard" }; });
    EV.backnav.title("arena", function () { return "Arena"; });
  }

  EV.arena = {
    open: function () { EV.go("arena"); }, place: function () { return place(false); }, week: function () { return W.data || null; },
    refresh: function () { return loadWeek(true); }, state: function () { return { week: W, titles: T, me: ME, friends: FR, page: P }; }
  };
})();
