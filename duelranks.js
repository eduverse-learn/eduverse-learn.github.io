/* EduVerse · duelranks.js: the duel leaderboard, and the Ranks page laid out like the dashboard.
   Needs server-changes/duels-ranked.sql for the duel ratings (until then the duel parts say "almost ready").

   1. EV.duelRanks.html(scope) gives the duel leaderboard as HTML to place anywhere (scope = "general" or a subject ref):
      a scope picker (General + the student's subjects), my own row pinned on top with my real position, a top-3 podium,
      the list up to place 100, how many players are ranked, how the rating works, and "Play a ranked duel".
      The box fills itself in when the server answers; the clicks are handled here.
   2. The Ranks page (V.ranks in views2.js) is drawn by the old code first, so nothing is lost, and then put in order:
        "Your position" (three cards: XP rank, duel rating and position, my squad)
        tabs  ⚔️ Duels (shown first once the student has played a rated duel) · ⭐ XP · 👥 Squads · then one tab for every
        entry in EV.ranksExtra
      The XP tab holds everything the old page had: the four number boxes, the season card with its countdown and
      rewards, the XP leaderboard with its opt-in states and "Sync & refresh", "How XP is earned" and "Fair rankings".
      views2.js itself is not changed.
      The page is LEADERBOARDS ONLY: the shortcut buttons under the heading (Study squads, Friends, 1v1 duel) are gone
      (those pages are in the menus), and "Play a ranked duel" shows here only until the student has a place.
   3. EV.ranksExtra: a list other parts push to, one more leaderboard tab each:
        EV.ranksExtra = EV.ranksExtra || [];
        EV.ranksExtra.push({ id: "week", label: "🗓️ This week", order: 20,
          load: function () { return aPromise; },     (optional) called when the tab is first shown
          html: function () { return "<div>…</div>"; },  what the tab shows (called again after load and on "ev-ranks")
          onShow: function (el) { } });                 (optional) el is the tab's panel, after html() is in it
      Fire document.dispatchEvent(new CustomEvent("ev-ranks")) when your numbers changed: the open tab is drawn again.
      An entry that throws shows a short "could not be shown" note in its own tab and never breaks the page.
   Other code can use: EV.duelRanks.html(scope), EV.duelRanks.load(scope, force), EV.duelRanks.tab(name). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !LV || !LV.rpc || !EV.views || EV.duelRanks) return;
  var ST = EV.ST, esc = EV.esc, V = EV.views;

  function $(s, r) { return (r || document).querySelector(s); }
  function rpc(name, body) {
    return LV.rpc(name, body || {}).catch(function (e) {
      var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
      var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
    });
  }
  function num(x) { return Number(x || 0).toLocaleString("en-US"); }
  function subjName(o) { return o ? (o.s.name + " " + (o.s.code || "")).trim() : ""; }
  function scopeName(sc) { return !sc || sc === "general" ? "General" : (subjName(EV.BYREF[sc]) || String(sc)); }
  function signedIn() { return !!(ST.profile && LV.hasSession()); }
  function games(n) { n = Number(n) || 0; return num(n) + " game" + (n === 1 ? "" : "s"); }
  function wld(r, d) { return num(r.wins) + " W · " + num(r.losses) + " L" + (d ? " · " + num(r.draws) + " D" : ""); }
  /* the subjects this student uses (liked first, then opened lately) that have enough flashcards for a duel */
  function myRefs() {
    var out = [];
    (ST.favs || []).concat(ST.recent || []).forEach(function (r) {
      var o = EV.BYREF[r]; if (!o || out.indexOf(r) >= 0) return;
      if (EV.flashReady && EV.cardsFor(o).length < 12) return;
      out.push(r);
    });
    return out;
  }

  /* ------------------------------------------------------------------ style ------------------------------------------------------------------ */
  var CSS =
    ".rkH{font-size:.74rem;letter-spacing:.12em;text-transform:uppercase;color:#a9b0b8;margin:0 0 10px;font-weight:700}" +
    ".rkPos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}" +
    ".rkCard{display:grid;gap:3px;align-content:start;text-align:left;min-height:64px;padding:14px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--deck);color:var(--ivory);font:inherit;cursor:pointer;min-width:0}" +
    ".rkCard:hover{border-color:var(--rim2)}.rkCard:focus-visible,.rkTabs button:focus-visible,.drChip:focus-visible{outline:2px solid var(--gold);outline-offset:2px}.rkCard.on{border-color:var(--goldline);background:var(--goldsoft)}" +
    ".rkCard .k{font-size:.7rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#a9b0b8}.rkCard .v{font-family:var(--display);font-weight:800;font-size:1.7rem;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rkCard.on .v{color:var(--gold)}.rkCard .s{font-size:.8rem;color:#a9b0b8;line-height:1.4}" +
    "@media(max-width:700px){.rkPos{grid-template-columns:minmax(0,1fr);gap:8px}.rkCard{grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:12px;padding:10px 14px}.rkCard .k{grid-column:1}.rkCard .s{grid-column:1}.rkCard .v{grid-column:2;grid-row:1 / span 2;font-size:1.35rem;max-width:44vw}}" +
    ".rkTabs{display:flex;gap:4px;padding:5px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck);margin:18px 0 16px;width:max-content;max-width:100%;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}.rkTabs::-webkit-scrollbar{display:none}" +
    ".rkTabs.rkMany button{flex:0 0 auto}.rkTabs button:focus-visible{outline-offset:-3px}" +
    ".rkTabs button{flex:1 1 auto;min-height:44px;padding:0 20px;border-radius:999px;border:0;background:transparent;color:#a9b0b8;font-weight:700;font-size:.9rem;white-space:nowrap;cursor:pointer}.rkTabs button[aria-selected=true]{background:var(--ivory);color:var(--void)}" +
    "@media(max-width:480px){.rkTabs{width:100%}.rkTabs button{padding:0 8px}.rkTabs.rkMany{border-radius:18px}.rkTabs.rkMany button{padding:0 14px}}" +
    ".rkPanel[hidden]{display:none!important}.rkPanel>.lbHero{margin-top:0}.rkPanel:focus{outline:none}.rkLinks .btn.sm,.rkPanel .btn.sm{min-height:40px}" +
    /* the duel leaderboard */
    ".drBox{display:grid;gap:14px;min-width:0}.drBox .btn{white-space:normal;text-align:center;line-height:1.25}.drBox .btn.sm{min-height:40px}.drBox .field select{min-height:44px}" +
    ".drHead{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,260px);gap:12px;align-items:end}@media(max-width:620px){.drHead{grid-template-columns:minmax(0,1fr)}}" +
    ".drMe{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;padding:12px 14px;border-radius:14px;border:1px solid var(--goldline);background:var(--goldsoft);min-height:60px}" +
    ".drMe .drPosBig{font-family:var(--display);font-weight:800;font-size:1.6rem;color:var(--gold);line-height:1}.drMe small{display:block;color:#b9c0c8;font-size:.8rem;line-height:1.45}.drMe .drEloBig{font-family:var(--display);font-weight:800;font-size:1.6rem;line-height:1;text-align:right}.drMe .drEloBig small{font-family:var(--body);font-weight:600;font-size:.68rem;letter-spacing:.1em;text-transform:uppercase}" +
    ".drNote{font-size:.84rem;color:var(--dim);line-height:1.55;margin:0}" +
    ".drPod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:end}.drPodCard{display:grid;gap:6px;justify-items:center;text-align:center;padding:14px 8px 12px;border-radius:16px;border:1px solid var(--rim);background:var(--deck2);min-width:0}" +
    ".drPodCard.p1{border-color:var(--goldline);background:var(--goldsoft);padding-top:22px}.drPodCard .m{font-size:1.7rem;line-height:1}.drPodCard .e{font-family:var(--display);font-weight:800;font-size:1.35rem;line-height:1}.drPodCard small{color:#a9b0b8;font-size:.74rem;line-height:1.35}.drPodCard.me{outline:2px solid var(--gold);outline-offset:-2px}" +
    ".drPodCard .pfChip,.drPodCard .drChip{max-width:100%}.drPodCard .pfChip small{display:none}@media(max-width:520px){.drPodCard .pfChip{padding:4px 8px;gap:6px;justify-content:center}.drPodCard .pfChip .pfDot{display:none}}" +
    ".drTbl{table-layout:fixed}.drTbl th,.drTbl td{vertical-align:middle;padding:6px 8px}.drTbl th:first-child,.drTbl td:first-child{width:3.2em;text-align:center}.drTbl .cR{width:5em;text-align:right;font-variant-numeric:tabular-nums}.drTbl .cW{width:7.6em;text-align:right;white-space:nowrap}" +
    ".drTbl td.cR b{font-size:.98rem}.drTbl td.cW small{display:block;color:var(--dim);font-size:.74rem}.drTbl tr.me td{background:var(--goldsoft)}" +
    ".drChip{display:inline-flex;align-items:center;gap:8px;min-height:40px;max-width:100%;padding:0 12px 0 4px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--ivory);font:inherit;font-weight:600;cursor:pointer;text-align:left}" +
    ".drChip:hover{border-color:var(--goldline)}.drChip .d{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--deck3);border:1px solid var(--rim2);font-size:.78rem;font-weight:800;color:var(--gold)}.drChip .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}span.drChip{cursor:default}" +
    "@media(max-width:480px){.drTbl .cW{width:6.2em}.drTbl .cR{width:4.6em;padding-right:10px}.drTbl th,.drTbl td{padding:4px 4px}.drTbl th:first-child,.drTbl td:first-child{width:2.6em}.drChip .d{display:none}.drChip{padding:0 6px}}" +
    ".drTbl.drShort tbody tr.drMore{display:none}.drAll{display:flex;justify-content:center;padding:10px 0 4px}" +
    ".drHow{margin:0;padding-left:1.2em;color:var(--dim);font-size:.88rem;line-height:1.65}.drHow b{color:var(--ivory)}";
  function css() { if (document.getElementById("drStyle")) return; var st = document.createElement("style"); st.id = "drStyle"; st.textContent = CSS; document.head.appendChild(st); }
  css();

  /* ------------------------------------------------------------------ the duel leaderboard ------------------------------------------------------------------ */
  var TOP = {};                          /* scope -> { data, err, at, wait } */
  function slot(sc) { return TOP[sc] || (TOP[sc] = { data: undefined, err: "", at: 0, wait: null }); }
  function load(sc, force) {
    sc = sc || "general"; var s = slot(sc);
    if (!signedIn()) return Promise.resolve(null);
    if (s.wait) return s.wait;
    if (!force && s.data !== undefined && !s.err && Date.now() - s.at < 60000) return Promise.resolve(s.data);
    s.wait = rpc("eduverse_duel_top", { p_scope: sc, p_limit: 100 }).then(function (d) {
      s.wait = null; d = d || {};
      s.data = { scope: sc, total: Math.max(0, Number(d.total) || 0), top: (Array.isArray(d.top) ? d.top : []).slice(0, 100), me: d.me && typeof d.me === "object" ? d.me : null };
      s.err = ""; s.at = Date.now();
      if (sc === "general" && s.data.me && Number(s.data.me.games) > 0) { ST.social = ST.social || {}; if (!ST.social.rated) { ST.social.rated = 1; if (EV.save) EV.save(); } }
      return s.data;
    }, function (e) { s.wait = null; s.err = e.setup ? "setup" : (e.message || "Could not load the leaderboard."); s.at = Date.now(); return null; });
    s.wait.then(function () { repaint(sc); try { document.dispatchEvent(new CustomEvent("ev-duelranks", { detail: { scope: sc } })); } catch (e) { } });
    return s.wait;
  }
  /* the player's online status (friends.js draws the mark; the word is there for screen readers). Nothing when the server sent none. */
  function statusHTML(r) {
    var P = EV.profile, st = r && r.status;
    if (!st || !P || typeof P.dotHTML !== "function" || typeof P.statusWord !== "function" || !P.statusWord(st)) return "";
    return P.dotHTML(st) + '<span class="sr"> · ' + esc(P.statusWord(st)) + "</span>";
  }
  function chip(r) {
    var nm = String(r.name || "Student"), h = String(r.handle || "");
    var inner = '<span class="d" aria-hidden="true"' + (h ? ' data-fh="' + esc(h) + '"' : "") + ">" + esc(nm.charAt(0).toUpperCase()) + '</span><span class="n">' + esc(nm) + "</span>" + statusHTML(r);
    return h && EV.profile ? '<button type="button" class="drChip" data-profile="' + esc(h) + '" title="Open profile">' + inner + "</button>" : '<span class="drChip">' + inner + "</span>";
  }
  function playHTML(sc) {
    if (!V.duel) return "";
    return '<div class="row"><button class="btn gold drPlay" type="button">⚔️ Play a ranked duel</button><span class="drNote">You play a random student close to your rating' + (sc === "general" ? "." : " in " + esc(scopeName(sc)) + ".") + "</span></div>";
  }
  function howHTML() {
    return '<div class="card stack drHowCard"><h3>How the duel rating works</h3><ul class="drHow">' +
      "<li>Everyone starts at <b>1000</b>.</li>" +
      "<li>Win a ranked duel and your rating goes up. Lose and it goes down. A draw moves it only a little.</li>" +
      "<li>Beating a <b>stronger</b> player gives you <b>more points</b> than beating a weaker one. Losing to a stronger player costs you less.</li>" +
      "<li>Only ranked duels against a <b>random student</b> count. A duel with a friend, by link or by challenge, is a friendly game and never changes a rating.</li>" +
      "<li>Every ranked duel counts for General. It also counts for a subject’s leaderboard when that subject is the only one you and your opponent share.</li>" +
      "<li>Your first 10 ranked duels move your rating faster, so you find your level quickly.</li>" +
      "<li>Leaving a ranked duel counts as a loss. A rating never goes below 100.</li></ul></div>";
  }
  function pickerHTML(sc) {
    var refs = myRefs(); if (sc !== "general" && refs.indexOf(sc) < 0) refs.unshift(sc);
    refs = refs.slice(0, 14);
    return '<label class="field">Leaderboard for<select class="drScope"><option value="general"' + (sc === "general" ? " selected" : "") + ">General (all subjects)</option>" +
      refs.map(function (r) { return '<option value="' + esc(r) + '"' + (r === sc ? " selected" : "") + ">" + esc(scopeName(r)) + "</option>"; }).join("") + "</select></label>";
  }
  function inner(sc, lean) {
    var s = slot(sc), d = s.data, h;
    h = '<div class="card stack"><div class="drHead"><div><h3 style="font-size:1.3rem">⚔️ Duel leaderboard</h3><p class="drNote">' + (sc === "general" ? "Every ranked duel counts here, whatever the subject." : "Ranked duels in " + esc(scopeName(sc)) + " only.") + "</p></div>" + pickerHTML(sc) + "</div>";
    if (!signedIn()) return h + '<div class="empty" style="padding:28px"><b>Sign in to see the duel leaderboard</b><span>Duels use your EduVerse account.</span><a class="btn gold sm" href="#signin">Sign in</a></div></div>';
    if (s.err === "setup") return h + '<div class="empty drSetup" style="padding:28px"><b>Ranked duels are almost ready</b><span>The ranked duel database step has not been finished yet. Please check back soon. You can already play a friend with a duel link.</span>' + (V.duel ? '<a class="btn gold sm" href="#duel">⚔️ 1v1 duel</a>' : "") + "</div></div>";
    if (s.err) return h + '<div class="empty" style="padding:28px"><b>Could not load the leaderboard</b><span>' + esc(s.err) + '</span><button class="btn gold sm drRetry" type="button">Try again</button></div></div>';
    if (d === undefined) return h + '<div class="empty drWait" style="padding:28px"><b>Loading the duel leaderboard…</b><span>No sample players are shown while you wait.</span></div></div>';
    var me = d.me, top = d.top;
    /* my own row, always on top, with my real position even when it is far below the list */
    if (me && Number(me.games) > 0) h += '<div class="drMe" aria-label="Your position"><span class="drPosBig">' + (me.pos ? "#" + num(me.pos) : "—") + '</span><div><b>You</b><small>' + (me.pos ? "Place " + num(me.pos) + " of " + num(d.total) : "Not placed yet") + " · " + games(me.games) + " · " + wld(me, true) + '</small></div><span class="drEloBig">' + num(me.elo) + "<small>rating</small></span></div>";
    else h += '<div class="drMe drMeNew" aria-label="Your position"><span class="drPosBig">—</span><div><b>You are not on this leaderboard yet</b><small>Play one ranked duel' + (sc === "general" ? "" : " in " + esc(scopeName(sc))) + ' to get your place. Everyone starts at 1000.</small></div><span class="drEloBig">' + num((me && me.elo) || 1000) + "<small>rating</small></span></div>";
    if (!(lean && me && Number(me.games) > 0)) h += playHTML(sc);      /* on the Ranks page: only until the student has a place */
    if (!top.length) return h + '<div class="empty drEmpty" style="padding:28px"><b>Nobody is ranked here yet</b><span>' + (sc === "general" ? "Be the first: play a ranked duel and your name goes on top." : "Be the first to play a ranked duel in " + esc(scopeName(sc)) + ".") + "</span></div></div>" + howHTML();
    h += "</div>";
    var pod = top.slice(0, 3), rest = top.slice(3), medals = ["🥇", "🥈", "🥉"];
    h += '<div class="drPod" aria-label="Top three">' + pod.map(function (r, i) {
      return '<div class="drPodCard p' + (i + 1) + (r.is_me ? " me" : "") + '"><span class="m" aria-hidden="true">' + medals[i] + '</span><span class="sr">Place ' + (i + 1) + "</span>" +
        (EV.profile ? EV.profile.miniHTML(r) : chip(r)) + '<span class="e">' + num(r.elo) + "</span><small>" + games(r.games) + "<br>" + wld(r, false) + (r.is_me ? " · you" : "") + "</small></div>";
    }).join("") + "</div>";
    var SHOW = 17, short = !ALL && rest.length > SHOW + 3;       /* places 4 to 20 first; one tap shows everyone */
    if (rest.length) h += '<div class="card" style="padding:8px 6px"><table class="tbl drTbl' + (short ? " drShort" : "") + '"><thead><tr><th scope="col"><span class="sr">Place</span><span aria-hidden="true">#</span></th><th scope="col">Player</th><th scope="col" class="cR">Rating</th><th scope="col" class="cW">Record</th></tr></thead><tbody>' +
      rest.map(function (r, i) {
        return "<tr" + (r.is_me || i >= SHOW ? ' class="' + (r.is_me ? "me" : "") + (i >= SHOW ? " drMore" : "") + '"' : "") + "><td>" + num(r.pos) + "</td><td>" + chip(r) + (r.is_me ? ' <span class="pill gold">You</span>' : "") + '</td><td class="cR"><b>' + num(r.elo) + '</b></td><td class="cW">' + wld(r, false) + "<small>" + games(r.games) + "</small></td></tr>";
      }).join("") + "</tbody></table>" + (rest.length > SHOW + 3 ? '<div class="drAll"><button type="button" class="btn sm drToggle" aria-expanded="' + (short ? "false" : "true") + '">' + (short ? "Show all " + top.length + " players" : "Show fewer") + "</button></div>" : "") + "</div>";
    h += '<div class="row drCount" style="justify-content:space-between"><span class="drNote">' + num(d.total) + " player" + (d.total === 1 ? "" : "s") + " ranked" + (d.total > top.length ? " · the top " + top.length + " are listed" : "") + '</span><button type="button" class="btn sm drRetry">↻ Refresh</button></div>';
    return h + howHTML();
  }
  function html(scope, lean) {
    css(); var sc = scope || CUR || "general";
    var s = slot(sc); if (s.data === undefined || s.err || Date.now() - s.at > 60000) setTimeout(function () { load(sc, false); }, 0);
    return '<div class="drBox"' + (lean ? ' data-lean="1"' : "") + ' data-scope="' + esc(sc) + '">' + inner(sc, !!lean) + "</div>";
  }
  function leanBox(b) { return !!(b && b.hasAttribute("data-lean")); }
  function repaint(sc) {
    [].forEach.call(document.querySelectorAll(".drBox"), function (b) {
      if (b.getAttribute("data-scope") !== sc) return;
      var act = document.activeElement, cls = act && b.contains(act) ? (act.classList.contains("drScope") ? ".drScope" : act.classList.contains("drRetry") ? ".drRetry" : act.classList.contains("drPlay") ? ".drPlay" : act.classList.contains("drToggle") ? ".drToggle" : "") : "";
      b.innerHTML = inner(sc, leanBox(b));
      if (cls) { var again = b.querySelector(cls); if (again) try { again.focus({ preventScroll: true }); } catch (e) { } }
    });
    if (sc === "general") posPaint();
  }
  var CUR = "general", ALL = false;
  function play(sc) {
    var d = EV.duel, refs;
    if (d && typeof d.ranked === "function") {
      try {
        if (sc && sc !== "general") { d.ranked("general", [sc]); return; }
        refs = myRefs().slice(0, 8);
        if (refs.length) { d.ranked("general", refs); return; }
      } catch (e) { if (window.console) console.error(e); }
    }
    EV.go("duel");
  }
  document.addEventListener("change", function (e) {
    var sel = e.target && e.target.closest && e.target.closest(".drScope"); if (!sel) return;
    var box = sel.closest(".drBox"); if (!box) return;
    CUR = sel.value || "general"; box.setAttribute("data-scope", CUR); box.innerHTML = inner(CUR, leanBox(box));
    var again = box.querySelector(".drScope"); if (again) try { again.focus({ preventScroll: true }); } catch (x) { }
    load(CUR, false);
  });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var box = t.closest(".drBox"); if (!box) return;
    var sc = box.getAttribute("data-scope") || "general";
    if (t.closest(".drPlay")) { play(sc); return; }
    var tg = t.closest(".drToggle");
    if (tg) {                                   /* every row is already in the page: this only shows or hides them */
      ALL = !ALL; var tb = box.querySelector(".drTbl"); if (tb) tb.classList.toggle("drShort", !ALL);
      tg.setAttribute("aria-expanded", ALL ? "true" : "false"); tg.textContent = ALL ? "Show fewer" : "Show all " + ((slot(sc).data || {}).top || []).length + " players";
      if (!ALL && tb) try { tb.scrollIntoView({ block: "nearest" }); } catch (x) { }
      return;
    }
    if (t.closest(".drRetry")) { var s = slot(sc); s.err = ""; s.data = undefined; box.innerHTML = inner(sc, leanBox(box)); load(sc, true); }
  });

  /* ------------------------------------------------------------------ the Ranks page ------------------------------------------------------------------ */
  var TAB = { cur: "", chosen: false }, SQ = { sq: undefined, top: [], err: "", at: 0, wait: null }, SQMAX = 15;
  function loadSquad(force) {
    if (!signedIn()) return Promise.resolve();
    if (SQ.wait) return SQ.wait;
    if (!force && SQ.sq !== undefined && Date.now() - SQ.at < 60000) return Promise.resolve();
    SQ.wait = Promise.all([rpc("eduverse_my_squad"), rpc("eduverse_squad_top").catch(function () { return []; })]).then(function (r) {
      SQ.wait = null; SQ.sq = r[0] && r[0].members ? r[0] : null; SQ.top = Array.isArray(r[1]) ? r[1] : []; SQ.err = ""; SQ.at = Date.now();
    }, function (e) { SQ.wait = null; SQ.sq = null; SQ.top = []; SQ.err = e.setup ? "setup" : (e.message || "Could not load squads."); SQ.at = Date.now(); });
    SQ.wait.then(function () { posPaint(); squadPaint(); });
    return SQ.wait;
  }
  function squadTotals(sq) { var total = 0; (sq.members || []).forEach(function (m) { total += Number(m.xp) || 0; }); var goal = Number(sq.weekly_goal) || 1500; return { total: total, goal: goal, pct: Math.min(100, Math.round(100 * total / goal)) }; }
  function xpNow() {
    var X = LV.XP || {}, authed = signedIn(), ready = authed && X.status === "ready" && X.me;
    var total = ready ? Number(X.me.total_xp) || 0 : Number(ST.xp) || 0;
    return { ready: !!ready, total: total, level: EV.levelProgress(total).l, rank: ready ? X.me.all_rank : null, hidden: authed && !LV.lbOptIn() };
  }
  function posHTML() {
    var x = xpNow(), g = slot("general"), d = g.data, me = d && d.me, sq = SQ.sq, cur = TAB.cur;
    function cardHTML(tab, k, v, s, id) { return '<button type="button" class="rkCard' + (cur === tab ? " on" : "") + '" id="' + id + '" data-rktab="' + tab + '"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + "</span></button>"; }
    var dv, ds;
    if (!signedIn()) { dv = "—"; ds = "Sign in to play ranked duels"; }
    else if (g.err === "setup") { dv = "—"; ds = "Ranked duels are almost ready"; }
    else if (g.err) { dv = "—"; ds = "Could not load right now"; }
    else if (d === undefined) { dv = "…"; ds = "Loading your rating"; }
    else if (me && Number(me.games) > 0) { dv = num(me.elo); ds = (me.pos ? "#" + num(me.pos) + " of " + num(d.total) : "Not placed yet") + " · " + games(me.games); }
    else { dv = num((me && me.elo) || 1000); ds = "No ranked duels yet. Everyone starts at 1000"; }
    var sv, ss;
    if (SQ.err === "setup") { sv = "—"; ss = "Squads are almost ready"; }
    else if (SQ.sq === undefined) { sv = "…"; ss = "Loading your squad"; }
    else if (sq) { var t = squadTotals(sq); sv = esc(sq.name); ss = "This week " + num(t.total) + " / " + num(t.goal) + " XP · " + t.pct + "%"; }
    else { sv = "No squad yet"; ss = "Study with up to " + SQMAX + " friends"; }
    return cardHTML("xp", "⭐ XP rank", x.rank ? "#" + num(x.rank) : "—", num(x.total) + " XP · Level " + x.level + (x.hidden ? " · hidden from the leaderboard" : x.ready ? "" : " · on this device"), "rkPosXp") +
      cardHTML("duels", "⚔️ Duel rating", dv, ds, "rkPosDuel") + cardHTML("squads", "👥 My squad", sv, ss, "rkPosSquad");
  }
  function posPaint() { var box = document.getElementById("rkPos"); if (!box || !box.isConnected) return; var h = posHTML(); if (box.__h !== h) { var act = document.activeElement, id = act && box.contains(act) ? act.id : ""; box.__h = h; box.innerHTML = h; if (id) { var a = document.getElementById(id); if (a) try { a.focus({ preventScroll: true }); } catch (e) { } } } autoTab(); }
  function squadHTML() {
    var sq = SQ.sq, h = "";
    if (!signedIn()) return '<div class="empty" style="padding:28px"><b>Sign in to join a squad</b><span>Squads use your account XP.</span><a class="btn gold sm" href="#signin">Sign in</a></div>';
    if (SQ.err === "setup") return '<div class="empty" style="padding:28px"><b>Squads are almost ready</b><span>The squad database step has not been finished yet. Please check back soon.</span></div>';
    if (SQ.err) return '<div class="empty" style="padding:28px"><b>Could not load squads</b><span>' + esc(SQ.err) + '</span><button class="btn gold sm" type="button" id="rkSqRetry">Try again</button></div>';
    if (SQ.sq === undefined) return '<div class="empty" style="padding:28px"><b>Loading the squads…</b></div>';
    if (sq) {
      var t = squadTotals(sq);
      h += '<div class="card stack" id="rkMySquad"><div class="hd"><h3 style="font-size:1.3rem">👥 ' + esc(sq.name) + '</h3><span class="pill gold">' + (sq.members || []).length + " / " + Math.max(SQMAX, (sq.members || []).length) + ' members</span></div>' +
        '<div><div class="row" style="justify-content:space-between"><b>This week: ' + num(t.total) + " / " + num(t.goal) + ' XP</b><span class="small muted">' + t.pct + '%</span></div><div class="bar"><i style="width:' + t.pct + '%"></i></div></div>' +
        (sq.members || []).map(function (m, i) { return '<div class="sqMem' + (m.is_me ? " me" : "") + '"><span class="sqRank">' + (i + 1) + "</span><div><b>" + esc(m.name) + (m.is_me ? " (you)" : "") + "</b></div><b>" + num(m.xp) + " XP</b></div>"; }).join("") + "</div>";
    } else h += '<div class="card stack" id="rkMySquad"><h3 style="font-size:1.3rem">👥 Study squads</h3><p class="small muted" style="margin:0">You are not in a squad yet, so you have no place here. A squad is up to ' + SQMAX + ' friends: everyone’s XP this week adds up to one shared goal. Make or join one in the menu: Squads → My squad.</p></div>';
    h += '<div class="card stack" id="rkTopSquads" style="margin-top:14px"><h3>🏆 Top squads this week</h3>' + (SQ.top.length ? SQ.top.slice(0, 10).map(function (s, i) {
      return '<div class="sqMem"><span class="sqRank">' + (i + 1) + "</span><div><b>" + esc(s.name) + '</b><div class="small muted">' + s.members + " member" + (s.members === 1 ? "" : "s") + "</div></div><b>" + num(s.weekly_xp) + " XP</b></div>"; }).join("")
      : '<p class="small muted" style="margin:0">No squad has earned XP this week yet. Weeks start on Monday.</p>') +
      '<p class="small muted" style="margin:0">A squad’s XP is the XP its members earned this week. It counts only for members who appear on the XP leaderboard.</p></div>';
    return h;
  }
  function squadPaint() { var p = document.getElementById("rkPanelSquads"); if (!p || !p.isConnected) return; var h = squadHTML(); if (p.__h !== h) { p.__h = h; p.innerHTML = h; } }
  var TABS = [["duels", "⚔️ Duels"], ["xp", "⭐ XP"], ["squads", "👥 Squads"]];
  /* ---- more leaderboards from other parts (EV.ranksExtra) ---- */
  EV.ranksExtra = Array.isArray(EV.ranksExtra) ? EV.ranksExtra : [];
  var XS = {};                                  /* entry id -> { at, wait } */
  function xid(e) { return String(e.id).replace(/[^A-Za-z0-9_-]/g, ""); }
  function extras() {
    var seen = {}, out = [];
    (Array.isArray(EV.ranksExtra) ? EV.ranksExtra : []).forEach(function (e, i) {
      try {
        if (!e || typeof e !== "object" || e.id == null || !xid(e) || seen[xid(e)] || typeof e.html !== "function") return;
        seen[xid(e)] = 1; out.push({ e: e, id: xid(e), label: String(e.label == null ? e.id : e.label), order: Number(e.order) || 0, i: i });
      } catch (x) { }
    });
    return out.sort(function (a, b) { return a.order - b.order || a.i - b.i; });
  }
  /* every tab now: [name, label, entry or null] */
  function tabList() { return TABS.map(function (t) { return [t[0], t[1], null]; }).concat(extras().map(function (x) { return ["x-" + x.id, x.label, x.e]; })); }
  /* "duels" / "xp" / "squads", or the id of an EV.ranksExtra entry ("week"), to the tab's own name; "" when there is no such tab */
  function tabName(id, list) {
    id = String(id == null ? "" : id); list = list || tabList();
    if (list.some(function (t) { return t[0] === id; })) return id;
    var x = "x-" + id.replace(/[^A-Za-z0-9_-]/g, "");
    return list.some(function (t) { return t[0] === x; }) ? x : "";
  }
  function panelId(name) { return name.indexOf("x-") === 0 ? "rkPanelX-" + name.slice(2) : "rkPanel" + name.charAt(0).toUpperCase() + name.slice(1); }
  function failHTML() { return '<div class="empty rkXFail" style="padding:28px"><b>This leaderboard could not be shown</b><span>Something went wrong while drawing it. The other leaderboards still work.</span><button class="btn gold sm" type="button" data-rkxretry>Try again</button></div>'; }
  /* Draws one extra tab. Safe to call again and again while the tab is open: nothing in the page is touched when the
     entry's html() gives what is already there (the entry may have repainted its own box first), and when it does
     change, the focus and the scroll position are kept. */
  var DRAWING = false, FOCUSABLE = "a[href],button,select,input,textarea,[tabindex]";
  function drawExtra(name, e, quiet) {
    var p = document.getElementById(panelId(name)); if (!p || !p.isConnected || DRAWING) return;
    DRAWING = true; var put = false;
    try {
      var h = null;
      try { h = e.html(); } catch (x) { h = null; if (window.console) console.error(x); }
      if (h == null || typeof h === "object") { if (!p.querySelector(".rkXFail")) { p.__h = ""; p.innerHTML = failHTML(); } return; }
      h = String(h);
      if (p.__h !== h) {
        p.__h = h;
        var tmp = document.createElement("div"); tmp.innerHTML = h;
        if (tmp.innerHTML !== p.innerHTML) {
          var act = document.activeElement, inside = !!(act && p.contains(act)), id = inside ? act.id : "", key = inside && act.getAttribute ? act.getAttribute("data-k") : "";
          var idx = inside ? [].indexOf.call(p.querySelectorAll(FOCUSABLE), act) : -1, tag = inside ? act.tagName : "", y = window.scrollY, x0 = window.scrollX;
          p.innerHTML = h; put = true;
          if (inside) { var again = (id && document.getElementById(id)) || (key && p.querySelector('[data-k="' + key + '"]')) || p.querySelectorAll(FOCUSABLE)[idx]; if (again && p.contains(again) && (id || key || again.tagName === tag) && !again.disabled) try { again.focus({ preventScroll: true }); } catch (x) { } }
          if (window.scrollY !== y) window.scrollTo(x0, y);
        }
      }
      /* onShow: when the tab is shown, and after its content was put in again. Not for a redraw that changed nothing
         (an entry that fires "ev-ranks" from its own onShow would otherwise go round for ever). */
      if (!quiet || put) { try { if (typeof e.onShow === "function") e.onShow(p); } catch (x) { if (window.console) console.error(x); } }
    } finally { DRAWING = false; }
  }
  function showExtra(name, e, force) {
    var st = XS[name] || (XS[name] = { at: 0, wait: null }), p = document.getElementById(panelId(name)); if (!p) return;
    if (st.wait) { if (!p.firstChild) p.innerHTML = '<div class="empty rkXWait" style="padding:28px"><b>Loading this leaderboard…</b></div>'; return; }
    if (typeof e.load !== "function" || (!force && Date.now() - st.at < 30000)) { drawExtra(name, e); return; }
    var w; try { w = e.load(); } catch (x) { w = null; if (window.console) console.error(x); }
    st.at = Date.now();
    if (!w || typeof w.then !== "function") { drawExtra(name, e); return; }
    if (!p.firstChild) p.innerHTML = '<div class="empty rkXWait" style="padding:28px"><b>Loading this leaderboard…</b></div>';
    st.wait = w; var done = function () { st.wait = null; if (TAB.cur === name) drawExtra(name, e); };
    w.then(done, done);
  }
  function setTab(name, focus) {
    var list = tabList(); if (!list.some(function (t) { return t[0] === name; })) return;
    TAB.cur = name;
    list.forEach(function (t) {
      var b = document.getElementById("rkTab-" + t[0]), p = document.getElementById(panelId(t[0])), on = t[0] === name;
      if (b) {
        b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1;
        if (on) { if (focus) try { b.focus({ preventScroll: true }); } catch (e) { } var bar = b.parentNode; if (bar && bar.scrollWidth > bar.clientWidth + 2) { var bb = bar.getBoundingClientRect(), tb = b.getBoundingClientRect(); if (tb.left < bb.left + 8) bar.scrollLeft += tb.left - bb.left - 8; else if (tb.right > bb.right - 8) bar.scrollLeft += tb.right - bb.right + 8; } }
      }
      if (p) p.hidden = !on;
      if (on && t[2] && p) showExtra(t[0], t[2], false);
    });
    [].forEach.call(document.querySelectorAll("#rkPos .rkCard"), function (c) { c.classList.toggle("on", c.getAttribute("data-rktab") === name); });
    var box = document.getElementById("rkPos"); if (box) box.__h = "";
  }
  /* the Duels tab comes first once we know the student has played a rated duel (unless they already chose a tab) */
  function autoTab() {
    if (TAB.chosen || TAB.cur === "duels" || !(ST.social && ST.social.rated) || !document.getElementById("rkTabs")) return;
    setTab("duels", false);
  }
  function tabsHTML(list) {
    return list.map(function (t) { return '<button type="button" role="tab" id="rkTab-' + t[0] + '" data-rktab="' + t[0] + '" aria-controls="' + panelId(t[0]) + '" aria-selected="false" tabindex="-1">' + esc(t[1]) + "</button>"; }).join("");
  }
  var TABSIG = "";
  function rebuild(el) {
    css();
    var page = el.querySelector(".in.page"); if (!page || page.querySelector("#rkTabs")) return;
    var head = page.querySelector(".pageHead"), hero = page.querySelector(".lbHero"), sects = [].filter.call(page.children, function (c) { return c.tagName === "SECTION"; });
    if (!head || !hero || !sects.length) return;             /* not the page we know: leave it as it is */
    var list = tabList(); TABSIG = list.map(function (t) { return t[0] + "\u0001" + t[1]; }).join("\u0002");
    /* another part asked for one tab ("See the full table" in the Arena sets EV.ranksWant = "week"): open it, once */
    if (EV.ranksWant != null) { var want = tabName(EV.ranksWant, list); EV.ranksWant = null; if (want) { TAB.cur = want; TAB.chosen = true; } }
    if (!TAB.cur || !list.some(function (t) { return t[0] === TAB.cur; })) TAB.cur = ST.social && ST.social.rated ? "duels" : "xp";
    /* leaderboards only: the shortcut that squads.js puts under the heading is taken away (Squads is in the menu) */
    var sql = head.querySelector("#sqLink"), row = sql ? sql.parentNode : null;
    if (sql) { sql.remove(); if (row && row !== head && !row.children.length) row.remove(); }
    var top = document.createElement("div"); top.id = "rkTop";
    top.innerHTML = '<p class="rkH" id="rkPosH">Your position</p><div class="rkPos" id="rkPos" role="group" aria-labelledby="rkPosH"></div>' +
      '<div class="rkTabs' + (list.length > 3 ? " rkMany" : "") + '" id="rkTabs" role="tablist" aria-label="Leaderboards">' + tabsHTML(list) + "</div>" +
      list.map(function (t) { return '<div class="rkPanel" id="' + panelId(t[0]) + '" role="tabpanel" aria-labelledby="rkTab-' + t[0] + '" tabindex="-1" hidden></div>'; }).join("");
    head.insertAdjacentElement("afterend", top);
    var xp = top.querySelector("#rkPanelXp");
    xp.appendChild(hero); sects.forEach(function (s) { xp.appendChild(s); });          /* everything the old page drew, in the same order */
    top.querySelector("#rkPanelDuels").innerHTML = html(CUR, true);
    var pos = top.querySelector("#rkPos"); pos.__h = posHTML(); pos.innerHTML = pos.__h;
    squadPaint(); setTab(TAB.cur, false);
    top.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rktab]"); if (b) { TAB.chosen = true; setTab(b.getAttribute("data-rktab"), b.getAttribute("role") === "tab"); return; }
      if (e.target.closest("#rkSqRetry")) { SQ.sq = undefined; SQ.err = ""; squadPaint(); loadSquad(true); return; }
      if (e.target.closest("[data-rkxretry]")) { var cur = tabList().filter(function (t) { return t[0] === TAB.cur; })[0]; if (cur && cur[2]) { var p = document.getElementById(panelId(cur[0])); if (p) { p.__h = ""; p.innerHTML = ""; } showExtra(cur[0], cur[2], true); } }
    });
    top.querySelector("#rkTabs").addEventListener("keydown", function (e) {
      var names = tabList().map(function (t) { return t[0]; }), i = names.indexOf(TAB.cur), n = names.length, to = -1;
      if (e.key === "ArrowRight") to = (i + 1) % n; else if (e.key === "ArrowLeft") to = (i + n - 1) % n; else if (e.key === "Home") to = 0; else if (e.key === "End") to = n - 1;
      if (to < 0) return; e.preventDefault(); TAB.chosen = true; setTab(names[to], true);
    });
    if (signedIn()) { load("general", false); loadSquad(false); }
  }
  /* another part says its numbers changed (or it has just added its tab): draw the open tab again */
  var evT = 0, evAt = 0;
  function onRanksEvent() {
    evT = 0; evAt = Date.now();
    if (!document.getElementById("rkTabs") || !EV.route || EV.route.name !== "ranks") return;
    try {
      var list = tabList(), sig = list.map(function (t) { return t[0] + "\u0001" + t[1]; }).join("\u0002");
      if (sig !== TABSIG) { EV.render(); return; }                    /* a tab was added or taken away: build the row again */
      var cur = list.filter(function (t) { return t[0] === TAB.cur; })[0];
      if (cur && cur[2] && !(XS[cur[0]] && XS[cur[0]].wait)) drawExtra(cur[0], cur[2], true);
    } catch (e) { if (window.console) console.error(e); }
  }
  /* several events in a row (or one fired while a tab is being drawn) make one redraw */
  document.addEventListener("ev-ranks", function () { if (!evT) evT = setTimeout(onRanksEvent, Math.max(0, 200 - (Date.now() - evAt))); });   /* at once, then at most five times a second */
  var ranks0 = V.ranks;
  if (typeof ranks0 === "function") V.ranks = function (el) {
    var out = ranks0.apply(this, arguments);
    try { rebuild(el); } catch (e) { if (window.console) console.error(e); }
    return out;
  };

  EV.duelRanks = {
    html: html, load: load, refresh: function (scope) { return load(scope || CUR, true); },
    /* name: "duels", "xp", "squads" or the id of an EV.ranksExtra entry. Works before the Ranks page is drawn too. */
    tab: function (name) { var n = tabName(name); if (!n) return false; TAB.chosen = true; if (EV.ranksWant != null && tabName(EV.ranksWant) === n) EV.ranksWant = null; setTab(n, false); return true; },
    tabs: function () { return tabList().map(function (t) { return t[0]; }); },
    state: function () { return { tab: TAB.cur, scope: CUR, top: TOP, squad: SQ }; }
  };
})();
