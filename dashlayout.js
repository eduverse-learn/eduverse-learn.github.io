/* EduVerse · dashlayout.js: the Dashboard's first page (Overview) and the Plan page.
   Load this AFTER every file that adds something to the dashboard (it wraps V.dashboard last).

   OVERVIEW (#dashboard) keeps only what belongs on a dashboard, in this order:
     1. the four number boxes
     2. "Your study progress"
     3. ONE Plan card: today's tasks (from coach.js), the exam countdown in one line, and "Open my plan" (the heading opens #plan too)
     4. Achievements (a short row of badges with "See all"; "Founding 100" is shown as coming soon, it is not awarded yet)
        with the Achievement wheel directly under it
     5. "Continue": at most four shortcuts, chosen from what this student actually uses (class work or a squad challenge
        that is waiting, the subject opened last, open mistakes, a revision kit, the squad, a duel)
   Taken off the Overview because they only pointed somewhere else, or are now a page of their own in the Dashboard
   menu: the "More places to study" chips, the "My weak topics" card (Weak topics), "Readiness by subject" (Weak topics),
   "Recent subjects" (Continue, and "Recently opened" in the ☰ menu), "Timed mocks" (Mocks) and the "Open XP leaderboard"
   button (Ranks). The squad, class, kit and tests cards stay in the page, hidden, as the source of the live numbers.
   The offline library card stays (at the bottom) because it is the only place saved PDFs can be removed.

   PLAN (#plan) shows BOTH plans on one page: "Today" (the same list as on the Overview, ticking itself off the same way)
   and under it the "Exam countdown plan" (the page boost.js draws, unchanged). coach.js and boost.js are not edited. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.views || !EV.views.dashboard) return;
  var esc = EV.esc, V = EV.views, ST = EV.ST, SHOW = 7, MAXGO = 4;

  var CSS = "#view #ttDash,#view #khDash,#view #sqDash,#view #clsDash,#view #insDash,#view .dlOff{display:none!important}" +
    ".dlH{font-size:.74rem;letter-spacing:.12em;text-transform:uppercase;color:#a9b0b8;margin:0 0 12px;font-weight:700}" +
    ".dlGo{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px}" +
    ".dlGoCard{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;min-height:72px;padding:14px 16px;border-radius:16px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck,#0d1117);color:var(--ivory,#eceee8);text-decoration:none;transition:border-color .2s,transform .2s}" +
    ".dlGoCard:hover{border-color:var(--goldline,#8a6d12);transform:translateY(-2px)}.dlGoCard:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}" +
    ".dlGoCard .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:1.2rem;background:var(--deck2,#12171d);border:1px solid var(--rim,rgba(255,255,255,.07))}" +
    ".dlGoCard b{display:block;font-size:.95rem;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dlGoCard small{display:block;font-size:.78rem;color:#a9b0b8;line-height:1.35}" +
    ".dlGoCard .go{color:#a9b0b8;transition:transform .2s,color .2s}.dlGoCard:hover .go{transform:translateX(4px);color:var(--gold,#f0b429)}" +
    ".dlGoCard.hot{border-color:var(--goldline,#8a6d12);background:var(--goldsoft,rgba(240,180,41,.1))}" +
    ".dlGoCard .dot{position:absolute;top:-9px;right:12px;font-style:normal;font-size:.68rem;font-weight:800;padding:3px 9px;border-radius:999px;background:var(--gold,#f0b429);color:#1a1300;white-space:nowrap}" +
    "@media(max-width:520px){.dlGo{grid-template-columns:minmax(0,1fr);gap:10px}.dlGoCard{min-height:64px}}" +
    /* phones: the badges two to a row, so the Overview is not one long column */
    "@media(max-width:560px){#view .badges[data-dl]{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#view .badges[data-dl] .badge{padding:12px 10px;min-width:0;overflow-wrap:anywhere}}" +
    /* the Plan card */
    ".dlPlanLink{color:inherit;text-decoration:none;display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;min-height:40px;border-radius:8px}.dlPlanLink:hover .dlPlanT{color:var(--gold,#f0b429)}.dlPlanLink:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}" +
    ".dlPlanSub{font-family:var(--body);font-size:.84rem;font-weight:600;letter-spacing:0;color:#a9b0b8}" +
    ".dlExam{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-height:44px;padding:9px 14px;border-radius:12px;border:1px dashed var(--rim2,rgba(255,255,255,.18));color:var(--ivory,#eceee8);text-decoration:none;font-size:.9rem;line-height:1.4}.dlExam:hover{border-color:var(--goldline,#8a6d12)}.dlExam:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}.dlExam .go{margin-left:auto;font-weight:700;color:var(--gold,#f0b429);white-space:nowrap}" +
    /* the Plan page */
    ".dlPlanSec{padding-top:8px}.dlPlanSec + .dlPlanSec{padding-top:34px}.dlPlanSec>#coachCard{padding-top:0!important}" +
    ".dlPlanH2{display:flex;align-items:baseline;gap:12px;margin:0 0 6px;font-size:clamp(1.3rem,3vw,1.7rem);font-weight:800;letter-spacing:-.02em}.dlPlanH2 .no{font:700 .78rem var(--mono);color:var(--gold,#f0b429);letter-spacing:.06em}" +
    ".dlPlanP{margin:0 0 14px;color:#a9b0b8;font-size:.92rem;line-height:1.55;max-width:70ch}" +
    /* a finished exam task: crossed out and calmer, but still easy to read (the whole row used to be faded) */
    ".dlPlanSec .plTask.done{opacity:1;border-color:rgba(94,227,154,.3)}.dlPlanSec .plTask.done .plTx b{text-decoration:line-through;color:#a9b0b8}.dlPlanSec .plTask.done .plTx span{color:#9aa2ab}" +
    ".badge.soon{opacity:1;filter:none;border-style:dashed;border-color:var(--tealline,#1f7a6e);background:var(--tealsoft,rgba(45,226,200,.07))}.badge.soon b{color:var(--ivory,#eceee8)!important}.badge.soon span{color:#b9c0c8!important}" +
    ".badge.soon .nw{color:var(--teal,#2de2c8)}" +
    ".dlMore{margin-top:4px}.dlMore>summary{cursor:pointer;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--rim2,rgba(255,255,255,.14));font-weight:700;font-size:.84rem;list-style:none}.dlMore>summary::-webkit-details-marker{display:none}" +
    ".dlMore>summary::after{content:\"▾\";margin-left:8px}.dlMore[open]>summary::after{content:\"▴\"}.dlMore[open]>summary{margin-bottom:10px}.dlMore>summary:focus-visible{outline:2px solid var(--gold,#f0b429);outline-offset:3px}" +
    "@media(prefers-reduced-motion:reduce){.dlGoCard,.dlGoCard .go{transition:none}.dlGoCard:hover{transform:none}}";
  function css() { if (document.getElementById("dlCss")) return; var s = document.createElement("style"); s.id = "dlCss"; s.textContent = CSS; document.head.appendChild(s); }

  function sectionOf(el, sel) { var n = el.querySelector(sel); return n ? n.closest("section.sect") : null; }
  function textOf(el, sel) { var n = el.querySelector(sel); return n ? (n.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function put(after, node) { if (after && node && after.nextElementSibling !== node) after.insertAdjacentElement("afterend", node); }

  /* ---- achievements in a short row ---- */
  function achievements(el) {
    var grid = el.querySelector(".badges"); if (!grid || grid.dataset.dl) return;
    var sec = grid.closest("section.sect");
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
    /* the button that only opened the leaderboard: Ranks is in the menu */
    var lb = sec && sec.querySelector('a.btn[href="#ranks"]'); if (lb && lb.parentNode && lb.parentNode.classList.contains("row") && lb.parentNode.children.length === 1) lb.parentNode.classList.add("dlOff");
  }
  function wheelOf(el) {
    var w = null;
    [].forEach.call(el.querySelectorAll("section.sect"), function (s) { if (!w && !s.id && /Achievement wheel/i.test((s.querySelector("h3") || {}).textContent || "")) w = s; });
    return w;
  }

  /* ---- the order of the page, and what leaves it ---- */
  function order(el) {
    var top = el.querySelector(".dashTop"); if (!top) return;
    var prog = sectionOf(el, ".dataCard"), plan = el.querySelector("#coachCard"), ach = sectionOf(el, ".badges"), wheel = wheelOf(el), go = el.querySelector("#dlContinue");
    var at = top;
    [prog, plan, ach, wheel, go].forEach(function (n) { if (!n) return; put(at, n); at = n; });
    /* readiness by subject, recent subjects and timed mocks: each has its own page in the Dashboard menu now */
    var two = el.querySelector(".twoCol"), twoSec = two && two.closest("section.sect"); if (twoSec && !twoSec.classList.contains("dlOff")) twoSec.classList.add("dlOff");
  }

  /* ---- the Plan card ---- */
  function examLine(el, coach) {
    var card = el.querySelector("a.plDash");
    var sec = card && card.closest("section.sect"); if (sec && !sec.classList.contains("dlOff")) sec.classList.add("dlOff");
    var h3 = card ? textOf(card, "h3") : "", pill = card ? textOf(card, ".pill") : "", has = /Exam plan ·/.test(h3);
    var txt = has ? h3.replace(/^📅\s*Exam plan ·\s*/, "") + (pill ? " · " + pill : "") : "Have an exam coming? Add the date and get a day-by-day plan up to it.";
    var html = '<span aria-hidden="true">📅</span><span>' + (has ? "<b>Exam countdown:</b> " : "") + esc(txt) + '</span><span class="go">' + (has ? "Open exam plan" : "Add my exam date") + " →</span>";
    var line = coach.querySelector("#dlExam");
    if (!line) { line = document.createElement("a"); line.id = "dlExam"; line.className = "dlExam"; line.href = "#plan"; var hd = coach.querySelector(".hd"); if (hd) hd.insertAdjacentElement("afterend", line); else coach.insertBefore(line, coach.firstChild); }
    if (line.__h !== html) { line.__h = html; line.innerHTML = html; }
  }
  function planCard(el) {
    var host = el.querySelector("#coachCard");
    if (!host) {
      /* no tasks today (very rare): the card still leads to the plan */
      var top = el.querySelector(".dashTop"); if (!top) return;
      top.insertAdjacentHTML("afterend", '<section class="sect" id="coachCard" style="padding-top:26px"><div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">🎯 Plan</h3></div><p class="small muted" style="margin:0">Nothing is waiting for today. Add an exam date and you get a short list every day.</p><div class="row"></div></div></section>');
      host = el.querySelector("#coachCard");
    }
    var coach = host.querySelector(".card"); if (!coach) return;
    var h3 = coach.querySelector(".hd h3");
    if (h3 && !h3.querySelector(".dlPlanLink")) {
      var m = /about\s+(\d+)\s+minutes/.exec(h3.textContent || "");
      h3.innerHTML = '<a class="dlPlanLink" href="#plan" id="dlPlanLink"><span class="dlPlanT">🎯 Plan</span>' + (m ? '<span class="dlPlanSub">Today · about ' + m[1] + " minutes</span>" : "") + '<span class="sr"> · open my plan</span></a>';
    }
    examLine(el, coach);
    /* "My week" is a page in the Dashboard menu; the card gets one clear way into the plan instead */
    var wk = coach.querySelector("#coachWeek"); if (wk && !wk.hidden) wk.hidden = true;
    if (!coach.querySelector("#dlPlanOpen")) {
      var cal = coach.querySelector("#coachCal"), row = cal ? cal.parentNode : coach.querySelector(".row:last-of-type");
      if (!row) { row = document.createElement("div"); row.className = "row"; coach.appendChild(row); }
      row.insertAdjacentHTML("afterbegin", '<a class="btn sm gold" style="min-height:40px" href="#plan" id="dlPlanOpen">Open my plan →</a>');
    }
  }

  /* ---- "Continue": at most four shortcuts from what this student uses ---- */
  function shortcuts(el) {
    var sq = el.querySelector("#sqDash"), cls = el.querySelector("#clsDash"), a = [], b = [];
    var sqName = sq ? textOf(sq, "h3").replace(/^👥\s*/, "") : "", sqPct = sq ? (/(\d+)%/.exec(sq.textContent || "") || [])[1] : "", sqGo = sq ? textOf(sq, "#sqDashGo") : "";
    var inSquad = !!(sq && sq.querySelector("#sqDashCopy")), chal = /Take the challenge/i.test(sqGo);
    var todo = cls ? [].filter.call(cls.querySelectorAll("button"), function (x) { return /Do it now/i.test(x.textContent); }).length : 0;
    /* things that are waiting for the student come first */
    if (todo) a.push({ ic: "🏫", t: "Class work", s: "Work from your teacher", href: "#classes", dot: todo + " to do", id: "dlClass" });
    if (inSquad && chal) a.push({ ic: "👥", t: sqName, s: "This week " + (sqPct || "0") + "% of the goal", href: "#squad", dot: "Challenge waiting", id: "dlSquad" });
    var fi = EV.friends && EV.friends.inbox ? (EV.friends.inbox() || {}) : {}, rq = Number(fi.requests) || 0;
    if (rq) a.push({ ic: "🤝", t: "Friends", s: "Someone wants to be your friend", href: "#friends", dot: rq + " request" + (rq === 1 ? "" : "s"), id: "dlFriends" });
    var wait = EV.invite && EV.invite.pending ? EV.invite.pending() : 0;
    if (wait) a.push({ ic: "🎁", t: "Invite friends", s: "A friend you invited has joined", href: "#invite", dot: wait + " joined", id: "dlInvite" });
    /* then what they use */
    var rec = (ST.recent || []).map(function (r) { return EV.BYREF[r]; }).filter(Boolean);
    function subj(o, i) { return { ic: o.s.icon, t: o.s.name, s: i ? "Opened lately" : "Carry on where you stopped", href: "#overview-" + o.slug, id: "dlSub" + i }; }
    if (rec[0]) b.push(subj(rec[0], 0));
    var open = (ST.mistakes || []).filter(function (m) { return !m.resolved; }).length;
    if (open) b.push({ ic: "✎", t: "Mistakes", s: open + " to fix in your notebook", href: "#mistakes", id: "dlMist" });
    var kits = ST.kit && typeof ST.kit === "object" ? Object.keys(ST.kit).length : 0;
    if (kits && V.kit) b.push({ ic: "📘", t: "Revision kits", s: "Your recall cards are waiting", href: "#kit", id: "dlKit" });
    if (inSquad && !chal) b.push({ ic: "👥", t: sqName, s: "This week " + (sqPct || "0") + "% of the goal", href: "#squad", id: "dlSquad" });
    if (rec[1]) b.push(subj(rec[1], 1));
    if (Array.isArray(ST.duelLog) && ST.duelLog.length && V.duel) b.push({ ic: "⚔️", t: "1v1 duels", s: "Play another duel", href: V.arena ? "#arena" : "#duel", id: "dlDuel" });
    var plc = null; try { plc = EV.arena && typeof EV.arena.place === "function" ? EV.arena.place() : null; } catch (e) { plc = null; }
    if (plc && V.arena) b.push({ ic: "🏟️", t: "Arena", s: "You are #" + Number(plc).toLocaleString("en-US") + " in this week’s tournament", href: "#arena", id: "dlArena" });
    if ((ST.mocks || []).length) b.push({ ic: "⏱", t: "Mocks", s: "Sit another timed paper", href: "#mock", id: "dlMock" });
    var out = a.concat(b).slice(0, MAXGO), used = out.length > 0;
    /* a new student has used nothing yet: three good places to begin */
    if (!used) out = [
      { ic: "📚", t: "Pick a subject", s: "Notes, flashcards and questions", href: "#qualifications", id: "dlStart0" },
      { ic: "✦", t: "Ask Knovo", s: "Your tutor for any question", href: "#knovo", id: "dlStart1" },
      { ic: "⏱", t: "Sit a mock", s: "A timed paper with a real countdown", href: "#mock", id: "dlStart2" }];
    return '<p class="dlH" id="dlContinueH">' + (used ? "Continue" : "Start here") + '</p><div class="dlGo">' + out.map(function (c) {
      return '<a class="dlGoCard' + (c.dot ? " hot" : "") + '" id="' + c.id + '" href="' + c.href + '"><span class="ic" aria-hidden="true">' + c.ic + '</span><span><b>' + esc(c.t) + "</b><small>" + esc(c.s) + "</small></span>" + '<span class="go" aria-hidden="true">→</span>' + (c.dot ? '<i class="dot">' + esc(c.dot) + "</i>" : "") + "</a>";
    }).join("") + "</div>";
  }
  function links(el) {
    var box = el.querySelector("#dlContinue");
    if (!box) {
      var anchor = wheelOf(el) || sectionOf(el, ".badges") || el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
      anchor.insertAdjacentHTML("afterend", '<section class="sect" id="dlContinue" style="padding-top:26px" aria-labelledby="dlContinueH"></section>');
      box = el.querySelector("#dlContinue");
    }
    var h = shortcuts(el); if (box.__h !== h) { box.__h = h; box.innerHTML = h; }
  }

  function tidy(el) {
    if (!el || !el.isConnected || !EV.route || EV.route.name !== "dashboard" || !el.querySelector(".dashTop")) return;
    css(); achievements(el); planCard(el); links(el); order(el);
  }
  var orig = V.dashboard;
  V.dashboard = function (el) {
    orig.apply(this, arguments);
    try {
      tidy(el);
      /* the squad and class cards fill in a moment later, and the plan card redraws itself after a Talk quiz: tidy again when they do */
      if (!el.__dlWatch && "MutationObserver" in window) {
        el.__dlWatch = 1; var t = 0;
        new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { try { tidy(el); } catch (e) { } }, 60); }).observe(el, { childList: true, subtree: true });
      }
    } catch (e) { if (window.console) console.error(e); }
  };
  /* a new friend request arrives while the dashboard is open: refresh the shortcuts */
  function again() { var v = document.getElementById("view"); if (v) { try { tidy(v); } catch (e) { } } }
  document.addEventListener("ev-friends", again);
  document.addEventListener("ev-arena", again);          /* the student's place in this week's tournament changed */

  /* ------------------------------------------------------------------ the Plan page: both plans ------------------------------------------------------------------ */
  function askKnovo() {
    var p = EV.coach.plan(), list = p.tasks.map(function (t, i) { return (i + 1) + ". " + t.t + (t.done ? " (done)" : ""); }).join("\n");
    var ex = p.left !== null ? " My exam is in " + p.left + " days." : "";
    if (EV.askKnovo) EV.askKnovo("Here is my study plan for today:\n" + list + "\nI have about " + p.mins + " minutes." + ex + " Adjust it to suit me, and tell me what to focus on first.");
  }
  function planPage(el) {
    var page = el.querySelector(".in.page"), head = page && page.querySelector(".pageHead"); if (!head || page.querySelector("#dlPlanToday")) return;
    css();
    var ey = head.querySelector(".eyebrow"), h1 = head.querySelector("h1"), sub = head.querySelector(".sub");
    if (ey) ey.innerHTML = "<b>Today · Exam countdown</b>";
    if (h1) h1.textContent = "Plan";
    if (sub) sub.textContent = "Two plans on one page. Today is a short list built from what you have been studying. The exam countdown plan works back from your exam dates.";
    var rest = []; for (var n = head.nextElementSibling; n; n = n.nextElementSibling) rest.push(n);
    var card = ""; try { card = EV.coach && EV.coach.card ? EV.coach.card() : ""; } catch (e) { card = ""; }
    if (!card) card = '<div class="empty" id="dlPlanNone"><b>Nothing is waiting for today</b><span>Open a subject and study a little. Tomorrow a short list is ready for you here.</span></div>';
    head.insertAdjacentHTML("afterend",
      '<section class="dlPlanSec" id="dlPlanToday" aria-labelledby="dlPlanTodayH"><h2 class="dlPlanH2" id="dlPlanTodayH"><span class="no" aria-hidden="true">01</span>Today</h2><p class="dlPlanP">A short list of up to about 20 minutes, picked from your mistakes, your weakest flashcards and the subject you find hardest. Each task ticks itself off when you do it.</p>' + card + "</section>" +
      '<section class="dlPlanSec" id="dlPlanExam" aria-labelledby="dlPlanExamH"><h2 class="dlPlanH2" id="dlPlanExamH"><span class="no" aria-hidden="true">02</span>Exam countdown plan</h2><p class="dlPlanP">Tell EduVerse when each exam is. You get a short list every day up to it. Miss a day and the plan adjusts by itself.</p></section>');
    var exam = page.querySelector("#dlPlanExam"), today = page.querySelector("#dlPlanToday");
    rest.forEach(function (x) { exam.appendChild(x); });
    /* the first card of the exam part sat close under the old page head */
    var first = exam.querySelector(".card"); if (first && first.style && first.style.marginTop) first.style.marginTop = "0";
    /* two lists are called "Today" on this page: say which is which */
    [].forEach.call(exam.querySelectorAll("h3"), function (h) { if (/^📅\s*Today$/.test((h.textContent || "").trim())) h.textContent = "📅 Today for your exams"; });
    /* each tick box says which task it ticks (for screen readers) */
    [].forEach.call(exam.querySelectorAll("input[type=checkbox][data-tid]"), function (c) {
      var row = c.closest(".plTask"), b = row && row.querySelector(".plTx b"); if (b && !c.getAttribute("aria-label")) c.setAttribute("aria-label", "Done: " + (b.textContent || "").replace(/\s+/g, " ").trim());
    });
    /* inside the page the card's own heading is enough; its "My week" button is a page in the menu */
    var wk = today.querySelector("#coachWeek"); if (wk) wk.hidden = true;
    today.addEventListener("click", function (e) { if (e.target.closest("#coachKnovo")) askKnovo(); });
    /* after a Talk quiz the card redraws itself: hide the same button again */
    if ("MutationObserver" in window) new MutationObserver(function () { var w = today.querySelector("#coachWeek"); if (w && !w.hidden) w.hidden = true; }).observe(today, { childList: true });
  }
  var plan0 = V.plan;
  if (typeof plan0 === "function") V.plan = function (el) {
    var out = plan0.apply(this, arguments);
    try { planPage(el); } catch (e) { if (window.console) console.error(e); }
    return out;
  };

  EV.dashLayout = { tidy: tidy, shortcuts: shortcuts };
})();
