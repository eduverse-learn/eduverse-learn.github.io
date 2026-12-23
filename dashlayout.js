/* EduVerse · dashlayout.js: keeps the dashboard about the student's own progress.
   Load this AFTER every file that adds something to the dashboard (it wraps V.dashboard last). It:
   1. puts "Your study progress" and then Achievements (level, XP and badges) right under the four number boxes, and shows a short row of badges
      with "See all" for the rest; a "Founding 100" achievement is shown as coming soon (it is not awarded yet:
      set EV.FOUNDING_OPEN = true and add the server check when the owner starts it);
   2. takes the cards that are not about progress off the dashboard (squad, class, revision kits, tests and sheets) and
      replaces them with ONE row of shortcuts that still shows when something is waiting (a squad challenge, class work);
   3. puts the achievement wheel directly under Achievements, and folds the separate Exam countdown plan card into one
      line inside Today's plan (the two cards looked like two different plans).
   The hidden cards stay in the page as the source of the live numbers for the shortcuts, so their own files are unchanged. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views || !EV.views.dashboard) return;
  var esc = EV.esc, V = EV.views, SHOW = 7;

  var CSS = "#view #ttDash,#view #khDash,#view #sqDash,#view #clsDash{display:none!important}" +
    ".dlLinks{display:flex;flex-wrap:wrap;gap:10px}" +
    ".dlChip{display:inline-flex;align-items:center;gap:9px;min-height:46px;padding:8px 16px 8px 12px;border-radius:999px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck,#0d1117);color:var(--ivory,#eceee8);text-decoration:none;font-weight:700;font-size:.9rem;max-width:100%}" +
    ".dlChip:hover{border-color:var(--goldline,#8a6d12)}.dlChip:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}" +
    ".dlChip .ic{font-size:1.15rem;flex:none}.dlChip small{display:block;font-weight:500;font-size:.74rem;color:var(--dim,#a9b0b8);line-height:1.2}" +
    ".dlChip .dot{flex:none;font-style:normal;font-size:.72rem;font-weight:800;padding:3px 9px;border-radius:999px;background:var(--gold,#f0b429);color:#1a1300}" +
    ".dlChip.hot{border-color:var(--goldline,#8a6d12);background:var(--goldsoft,rgba(240,180,41,.1))}" +
    ".dlExam{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-height:44px;padding:9px 14px;border-radius:12px;border:1px dashed var(--rim2,rgba(255,255,255,.18));color:var(--ivory,#eceee8);text-decoration:none;font-size:.9rem;line-height:1.4}.dlExam:hover{border-color:var(--goldline,#8a6d12)}.dlExam:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}.dlExam .go{margin-left:auto;font-weight:700;color:var(--gold,#f0b429);white-space:nowrap}" +
    ".dlH{font-size:.74rem;letter-spacing:.12em;text-transform:uppercase;color:var(--dim,#a9b0b8);margin:0 0 10px;font-weight:700}" +
    ".badge.soon{opacity:1;filter:none;border-style:dashed;border-color:var(--tealline,#1f7a6e);background:var(--tealsoft,rgba(45,226,200,.07))}.badge.soon b{color:var(--ivory,#eceee8)!important}.badge.soon span{color:#b9c0c8!important}" +
    ".badge.soon .nw{color:var(--teal,#2de2c8)}" +
    ".dlMore{margin-top:4px}.dlMore>summary{cursor:pointer;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2,rgba(255,255,255,.14));font-weight:700;font-size:.84rem;list-style:none}.dlMore>summary::-webkit-details-marker{display:none}" +
    ".dlMore>summary::after{content:\"▾\";margin-left:8px}.dlMore[open]>summary::after{content:\"▴\"}.dlMore[open]>summary{margin-bottom:10px}.dlMore>summary:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}";
  function css() { if (document.getElementById("dlCss")) return; var s = document.createElement("style"); s.id = "dlCss"; s.textContent = CSS; document.head.appendChild(s); }

  function sectionOf(el, sel) { var n = el.querySelector(sel); return n ? n.closest("section.sect") : null; }
  function textOf(el, sel) { var n = el.querySelector(sel); return n ? (n.textContent || "").replace(/\s+/g, " ").trim() : ""; }

  /* ---- achievements first, in a short row ---- */
  function achievements(el) {
    var grid = el.querySelector(".badges"); if (!grid || grid.dataset.dl) return;
    var sec = grid.closest("section.sect"), top = el.querySelector(".dashTop"), prog = sectionOf(el, ".dataCard");
    /* order under the number boxes: your study progress, then achievements */
    if (prog && top && top.nextElementSibling !== prog) top.insertAdjacentElement("afterend", prog);
    var after = prog || top;
    if (sec && after && after.nextElementSibling !== sec) after.insertAdjacentElement("afterend", sec);
    grid.dataset.dl = "1";
    var all = [].slice.call(grid.querySelectorAll(".badge")), on = all.filter(function (b) { return b.classList.contains("on"); }), off = all.filter(function (b) { return !b.classList.contains("on"); });
    var ordered = on.concat(off), first = ordered.slice(0, SHOW), rest = ordered.slice(SHOW);
    var f = document.createElement("div"); f.className = "badge soon"; f.id = "dlFounding";
    f.innerHTML = '<span class="e" aria-hidden="true">💯</span><b>Founding 100</b><span>For the first 100 students who join EduVerse.</span><i class="nw" style="font-style:normal">' + (EV.FOUNDING_OPEN ? "OPEN NOW" : "COMING SOON") + "</i>";
    grid.innerHTML = ""; grid.appendChild(f); first.forEach(function (b) { grid.appendChild(b); });
    if (rest.length) {
      var d = document.createElement("details"); d.className = "dlMore"; d.id = "dlMore";
      d.innerHTML = "<summary>See all " + all.length + " achievements</summary>";
      var g2 = document.createElement("div"); g2.className = "badges"; g2.dataset.dl = "1"; rest.forEach(function (b) { g2.appendChild(b); }); d.appendChild(g2);
      grid.insertAdjacentElement("afterend", d);
      try { if (sessionStorage.getItem("ev_dl_more") === "1") d.open = true; } catch (e) { }
      d.addEventListener("toggle", function () { try { sessionStorage.setItem("ev_dl_more", d.open ? "1" : "0"); } catch (e) { } });
    }
    var h3 = sec && sec.querySelector("h3"); if (h3 && !/Achievements/.test(h3.textContent)) h3.innerHTML = "🏅 Achievements · " + h3.innerHTML.replace(/^⭐\s*/, "");
  }

  /* ---- one row of shortcuts in place of four cards ---- */
  function chips(el) {
    var sq = el.querySelector("#sqDash"), cls = el.querySelector("#clsDash"), out = [];
    var sqName = sq ? textOf(sq, "h3").replace(/^👥\s*/, "") : "", sqPct = sq ? (/(\d+)%/.exec(sq.textContent || "") || [])[1] : "", sqGo = sq ? textOf(sq, "#sqDashGo") : "";
    var inSquad = !!(sq && sq.querySelector("#sqDashCopy")), chal = /Take the challenge/i.test(sqGo);
    out.push({ ic: "👥", t: inSquad ? sqName : "Study squads", s: inSquad ? "This week " + (sqPct || "0") + "% of the goal" : "Study with up to 5 friends", href: "#squad", dot: chal ? "Challenge waiting" : "", id: "dlSquad" });
    if (EV.friends) { var fi = EV.friends.inbox ? (EV.friends.inbox() || {}) : {}, rq = Number(fi.requests) || 0; out.push({ ic: "🤝", t: "Friends", s: "Add friends and challenge them", href: "#friends", dot: rq ? rq + " request" + (rq === 1 ? "" : "s") : "", id: "dlFriends" }); }
    if (EV.duel) out.push({ ic: "⚔️", t: "1v1 duel", s: "Race a friend on 7 questions", href: "#duel", id: "dlDuel" });
    var todo = cls ? [].filter.call(cls.querySelectorAll("button"), function (b) { return /Do it now/i.test(b.textContent); }).length : 0;
    var inClass = !!(cls && /Open my classes/i.test(cls.textContent || ""));
    if (cls || EV.views.classes) out.push({ ic: "🏫", t: "My class", s: inClass ? (todo ? "Work from your teacher" : "Nothing to do right now") : "Join with a class code", href: "#classes", dot: todo ? todo + " to do" : "", id: "dlClass" });
    var kits = EV.kit && EV.kit.books ? EV.kit.books().length : 0;
    if (EV.kit) out.push({ ic: "📘", t: "Revision kits", s: kits ? kits + " book" + (kits === 1 ? "" : "s") + " with decks and mini mocks" : "Interactive Exam Kits", href: "#kit", id: "dlKit" });
    if (EV.tests) out.push({ ic: "🧪", t: "Tests & sheets", s: "Make your own or try others", href: "#study-create", id: "dlTests" });
    if (EV.invite) { var iv = EV.invite.stats ? EV.invite.stats() : null, wait = EV.invite.pending ? EV.invite.pending() : 0; out.push({ ic: "🎁", t: "Invite friends", s: iv && iv.reward ? "You both get " + iv.reward + " Knovo credits" : "You both get bonus Knovo credits", href: "#invite", dot: wait ? wait + " joined" : "", id: "dlInvite" }); }
    if (EV.views.formulas) out.push({ ic: "ƒ", t: "Formula sheets", s: "Every subject, searchable", href: "#formulas", id: "dlForm" });
    return '<p class="dlH">More places to study</p><div class="dlLinks">' + out.map(function (c) {
      return '<a class="dlChip' + (c.dot ? " hot" : "") + '" id="' + c.id + '" href="' + c.href + '"><span class="ic" aria-hidden="true">' + c.ic + '</span><span><span>' + esc(c.t) + '</span><small>' + esc(c.s) + '</small></span>' + (c.dot ? '<i class="dot">' + esc(c.dot) + "</i>" : "") + "</a>";
    }).join("") + "</div>";
  }
  function links(el) {
    var box = el.querySelector("#dlLinks");
    if (!box) {
      var anchor = el.querySelector("#coachCard") || sectionOf(el, ".badges") || el.querySelector(".dashTop"); if (!anchor) return;
      anchor.insertAdjacentHTML("afterend", '<section class="sect" id="dlLinks" style="padding-top:22px" aria-label="More places to study"></section>');
      box = el.querySelector("#dlLinks");
    }
    var h = chips(el); if (box.__h !== h) { box.__h = h; box.innerHTML = h; }
  }
  /* the achievement wheel sits directly under Achievements */
  function wheelLast(el) {
    var w = null, ach = sectionOf(el, ".badges");
    [].forEach.call(el.querySelectorAll("section.sect"), function (s) { if (!w && !s.id && /Achievement wheel/i.test((s.querySelector("h3") || {}).textContent || "")) w = s; });
    if (w && ach && ach.nextElementSibling !== w) ach.insertAdjacentElement("afterend", w);
  }
  /* "Exam countdown plan" and "Today's plan" looked like two plans. The exam plan is now one line inside Today's plan. */
  function examLine(el) {
    var card = el.querySelector("a.plDash"), coach = el.querySelector("#coachCard .card"); if (!card || !coach) return;
    var sec = card.closest("section.sect"); if (sec) sec.style.display = "none";
    var h3 = textOf(card, "h3"), pill = textOf(card, ".pill"), has = /Exam plan ·/.test(h3);
    var txt = has ? h3.replace(/^📅\s*Exam plan ·\s*/, "") + (pill ? " · " + pill : "") : "Have an exam coming? Add the date and get a day-by-day plan up to it.";
    var html = '<span aria-hidden="true">📅</span><span>' + (has ? "<b>Exam plan:</b> " : "") + esc(txt) + '</span><span class="go">' + (has ? "Open exam plan" : "Add my exam date") + " →</span>";
    var line = coach.querySelector("#dlExam");
    if (!line) { line = document.createElement("a"); line.id = "dlExam"; line.className = "dlExam"; line.href = "#plan"; var hd = coach.querySelector(".hd"); if (hd) hd.insertAdjacentElement("afterend", line); else coach.insertBefore(line, coach.firstChild); }
    if (line.__h !== html) { line.__h = html; line.innerHTML = html; }
  }

  function tidy(el) {
    if (!el || !el.isConnected || !EV.route || EV.route.name !== "dashboard" || !el.querySelector(".dashTop")) return;
    css(); achievements(el); wheelLast(el); examLine(el); links(el);
  }
  var orig = V.dashboard;
  V.dashboard = function (el) {
    orig.apply(this, arguments);
    try {
      tidy(el);
      /* the squad and class cards fill in a moment later: refresh the shortcuts when they do */
      if (!el.__dlWatch && "MutationObserver" in window) {
        el.__dlWatch = 1; var t = 0;
        new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { try { tidy(el); } catch (e) { } }, 60); }).observe(el, { childList: true, subtree: true });
      }
    } catch (e) { if (window.console) console.error(e); }
  };
  /* a new friend request arrives while the dashboard is open: refresh the shortcut badge */
  document.addEventListener("ev-friends", function () { var v = document.getElementById("view"); if (v) { try { tidy(v); } catch (e) { } } });
  EV.dashLayout = { tidy: tidy };
})();
