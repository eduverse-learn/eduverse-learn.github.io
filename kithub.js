/* EduVerse · kithub.js: the interactive Exam Kit. One hub per revision book the student owns.
   Routes:  #kit                    my kits (a card per owned book, then the books not owned yet)
            #kit-<key>              one book's hub (tiles for every part of the kit)
            #kit-<key>-<section>    recall | gaps | terms | decoded | power | plan | mock
   The data comes from EV.kit.load(key) (kitdata.js). Every string is sanitised with EV.kit.clean before it is drawn.
   Saved progress lives in EV.kit.prog(key) = EV.ST.kit[key]:
     cards {id:{b box 0-4, d due day, m misses, n reviews, l last day}}   id = "r:<chapter>:<question>"
     nd {d, n} new cards first seen today          gaps {passage:{best, score, n}}
     seen {...} small ticks: i_c_i (I can), p30_i, p7_i, ex_i (plans), d<i> (decoded: marks given), q<c>_<i> (power quick), c<c> (power page opened)
     tot {cards,gaps,dec,ch,ican,mock,terms} counts, saved the first time the kit opens so the rings can show without loading the book
     last day number of the last visit.
   Leitner boxes 0..4 come back after 0 / 1 / 2 / 4 / 8 days. The mini mock player is EV.kitMock (kitmock.js, another file). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive;
  if (!EV || !LV || !EV.kit || !EV.views) return;
  var K = EV.kit, V = EV.views, esc = EV.esc, ST = EV.ST;

  /* ------------------------------------------------------------------ small helpers */
  var D1 = 864e5, INT = [0, 1, 2, 4, 8], NEWMAX = 10, SESSMAX = 40;
  var SEC = { recall: ["🃏", "Recall deck", "Quick questions that come back just when you are about to forget them."],
    gaps: ["✏️", "Gap-fill", "Short passages with blanks to fill in."],
    terms: ["📖", "A to Z terms and toolkit", "Every key term, a term quiz and the formula and rules toolkit."],
    decoded: ["🔍", "Decoded answers", "Real-style questions: try first, then see what the examiner wants."],
    power: ["⚡", "Topic power pages", "One page per chapter: 60-second bullets, traps and a picture."],
    plan: ["🗓", "Revision plan", "I-can checklists, 30-day and 7-day plans, exam-day list."],
    mock: ["📝", "Mini mock exams", "Timed practice papers with mark schemes."] };
  var ORDER = ["recall", "gaps", "terms", "decoded", "power", "plan", "mock"];
  function dayNum() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / D1); }
  /* EV.kit.clean escapes every &, but the kit text writes &amp; &lt; &gt; for those three characters: put them back */
  function cl(s) { return K.clean(s).replace(/&amp;(amp|lt|gt);/g, "&$1;"); }
  function plain(s) {
    return String(s == null ? "" : s).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function num(x) { x = +x; return isFinite(x) && x >= 0 ? Math.floor(x) : 0; }
  function str(x) { return typeof x === "string" ? x : x == null ? "" : String(x); }
  function pair(x) { return Array.isArray(x) ? [str(x[0]), str(x[1])] : ["", str(x)]; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function plural(n, a, b) { return n + " " + (n === 1 ? a : (b || a + "s")); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function lev(a, b) {
    if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
    var prev = [], cur = [], i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function saveP() { EV.save(); }

  /* ------------------------------------------------------------------ style */
  function css() {
    if (document.getElementById("khStyle")) return;
    var s = document.createElement("style"); s.id = "khStyle";
    s.textContent = [
      ".khPage .sr,.khSr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
      ".khPre{white-space:pre-line;overflow-wrap:anywhere}",
      ".khGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}",
      ".khKit{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center}",
      ".khKit.off{opacity:.9}",
      ".khKit h3{margin:0;overflow-wrap:anywhere}",
      ".khRing{width:64px;height:64px;border-radius:50%;background:conic-gradient(var(--gold) calc(var(--p)*1%),var(--deck3) 0);display:grid;place-items:center;position:relative;flex:0 0 auto}",
      ".khRing::before{content:'';position:absolute;inset:7px;border-radius:50%;background:var(--deck)}",
      ".khRing b{position:relative;font-size:.78rem}",
      ".khRing.sm{width:52px;height:52px}.khRing.sm::before{inset:6px}",
      ".khTiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:6px}",
      ".khTile{display:grid;gap:4px;align-content:start;padding:16px;border-radius:var(--r);background:var(--deck);border:1px solid var(--rim);color:var(--ivory);text-decoration:none;min-height:104px;text-align:left;font:inherit;cursor:pointer;width:100%}",
      "a.khTile:hover,button.khTile:hover{border-color:var(--goldline);transform:translateY(-1px)}",
      ".khTile .ti{font-size:1.5rem;line-height:1}.khTile b{font-size:1rem}.khTile span.d{font-size:.8rem;color:var(--dim)}.khTile .st{font-size:.76rem;color:var(--teal);font-weight:600}",
      ".khTile.soon{opacity:.9;cursor:default}",
      ".khSecHead{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:4px 0 14px}.khSecHead h2{font-size:1.5rem;margin:0}",
      ".khNote{font-size:.78rem;color:var(--dim);margin-top:14px;line-height:1.5}",
      ".khStats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px}",
      ".khStat{padding:12px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);display:grid;gap:2px}.khStat b{font-size:1.5rem;font-family:var(--display)}.khStat span{font-size:.74rem;color:var(--dim)}",
      ".khBoxes{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;text-align:center}.khBoxes div{padding:8px 2px;border-radius:10px;background:var(--deck2);border:1px solid var(--rim);font-size:.7rem;color:var(--dim)}.khBoxes b{display:block;font-size:1.1rem;color:var(--ivory)}",
      ".khMode{display:grid;gap:10px}",
      ".khRow{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);min-height:48px;width:100%;text-align:left;color:var(--ivory);font:inherit;cursor:pointer}",
      "button.khRow:hover{border-color:var(--goldline)}",
      ".khRun{display:grid;gap:14px}",
      ".khTop{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}",
      ".khQ{font-size:1.25rem;line-height:1.45;font-weight:600;overflow-wrap:anywhere}",
      ".khAns{padding:14px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim)}",
      ".khAns.good{border-color:rgba(94,227,154,.45)}.khAns.part{border-color:var(--goldline)}.khAns.miss{border-color:rgba(255,107,107,.4)}",
      ".khGrade{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.khGrade .btn{min-height:52px;white-space:normal;text-align:center;line-height:1.2}",
      ".khGrade .btn.sug{outline:2px solid var(--gold);outline-offset:2px}",
      ".khRun textarea,.khTry{width:100%;min-height:84px;padding:12px;border-radius:12px;border:1px solid var(--rim);background:var(--deck2);color:var(--ivory);font:500 1rem var(--body);line-height:1.5;resize:vertical}",
      ".khRun textarea:focus,.khTry:focus,.khBl:focus,.khSearch:focus{outline:2px solid var(--gold);outline-offset:1px;border-color:var(--goldline)}",
      ".khGap{line-height:2.4;font-size:1.05rem;white-space:pre-line;overflow-wrap:anywhere}",
      ".khBl{display:inline-block;min-height:40px;width:9ch;max-width:100%;padding:4px 10px;margin:0 3px;border-radius:10px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:600 1rem var(--body);vertical-align:middle}",
      ".khBl.ok{border-color:var(--ok);background:var(--oksoft)}.khBl.bad{border-color:var(--bad);background:var(--badsoft)}",
      ".khFix{display:inline-block;font-size:.84rem;color:var(--ok);font-weight:700;margin-right:4px;padding:2px 8px;border-radius:8px;background:var(--oksoft);line-height:1.4}",
      ".khSearch{width:100%;min-height:44px;padding:10px 14px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:500 1rem var(--body)}",
      ".khTerms{display:grid;gap:8px}.khTerms details{border:1px solid var(--rim);border-radius:12px;background:var(--deck2)}",
      ".khTerms summary{cursor:pointer;padding:12px 14px;font-weight:700;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:10px;list-style:none}.khTerms summary::-webkit-details-marker{display:none}.khTerms summary::after{content:'+';font-size:1.3rem;color:var(--dim);line-height:1}.khTerms details[open] summary::after{content:'\\2212'}",
      ".khTerms details[open] summary{color:var(--gold)}.khTerms .df{padding:0 14px 14px;color:var(--ivory)}",
      ".khT{overflow-x:auto;border:1px solid var(--rim);border-radius:12px}",
      ".khT table{border-collapse:collapse;width:100%;font-size:.88rem}.khT th,.khT td{padding:10px 12px;border-bottom:1px solid var(--rim);text-align:left;vertical-align:top;white-space:pre-line;overflow-wrap:anywhere}",
      ".khT th{background:var(--deck2);font-size:.76rem;text-transform:uppercase;letter-spacing:.06em;color:var(--dim)}.khT tr:last-child td{border-bottom:0}",
      "@media(max-width:640px){.khT{overflow:visible;border:0}.khT table,.khT tbody,.khT tr,.khT td{display:block;width:100%}.khT thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}",
      ".khT tr{margin-bottom:10px;border:1px solid var(--rim);border-radius:12px;background:var(--deck2);padding:4px 0}.khT td{border:0;padding:6px 12px}.khT td::before{content:attr(data-l);display:block;font-size:.68rem;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);font-weight:700}",
      ".khGrade{grid-template-columns:1fr}.khQ{font-size:1.12rem}.khBoxes{grid-template-columns:repeat(3,minmax(0,1fr))}}",
      ".khChk{display:flex;gap:12px;align-items:flex-start;padding:8px 6px;min-height:44px;cursor:pointer;border-radius:10px;overflow-wrap:anywhere}.khChk:hover{background:var(--deck2)}",
      ".khChk input{width:22px;height:22px;flex:0 0 auto;margin-top:2px;accent-color:var(--gold)}",
      ".khChk.done span{color:var(--dim)}",
      ".khTabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.khTabs .btn{min-height:42px}.khTabs .btn[aria-pressed=true]{background:var(--gold);color:#1b1300;border-color:var(--gold)}",
      ".khBul{margin:0;padding-left:20px;display:grid;gap:8px}",
      ".khTrap{display:grid;gap:4px;padding:10px 12px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim)}.khTrap .w{color:var(--bad)}.khTrap .r{color:var(--ok)}",
      ".khHook{padding:14px 16px;border-left:4px solid var(--teal);background:var(--tealsoft);border-radius:0 12px 12px 0}.khHook b{font:700 1.15rem var(--display)}",
      ".khMMc{display:inline-block;padding:10px 18px;border-radius:999px;background:var(--gold);color:#1b1300;font-weight:800;margin-bottom:12px;overflow-wrap:anywhere}",
      ".khMMb{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.khMMb>div{padding:12px;border-radius:12px;background:var(--deck2);border:1px solid var(--tealline)}.khMMb b{color:var(--teal)}.khMMb ul{margin:6px 0 0;padding-left:18px;display:grid;gap:4px;font-size:.88rem}",
      ".khFlow,.khTL,.khLad{list-style:none;margin:0;padding:0;display:grid;gap:8px}",
      ".khFlow li{position:relative;padding:10px 14px 10px 44px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);counter-increment:s;overflow-wrap:anywhere}",
      ".khFlow{counter-reset:s}.khFlow li::before{content:counter(s);position:absolute;left:10px;top:9px;width:26px;height:26px;border-radius:50%;background:var(--gold);color:#1b1300;font-weight:800;display:grid;place-items:center;font-size:.8rem}",
      ".khTL li{display:grid;grid-template-columns:minmax(80px,auto) minmax(0,1fr);gap:12px;padding:8px 0 8px 14px;border-left:3px solid var(--teal)}.khTL b{color:var(--gold)}",
      ".khLad li{padding:10px 14px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);margin-left:calc(var(--i)*18px);overflow-wrap:anywhere}.khLad b{color:var(--gold)}",
      "@media(max-width:640px){.khLad li{margin-left:calc(var(--i)*8px)}.khTL li{grid-template-columns:1fr;gap:2px}}",
      ".khItem{display:grid;gap:4px;width:100%;text-align:left;padding:12px 14px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim);color:var(--ivory);font:inherit;cursor:pointer;min-height:56px}.khItem:hover{border-color:var(--goldline)}",
      ".khBlock{display:grid;gap:6px;padding:14px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim)}.khBlock>h4{margin:0;font-size:.78rem;text-transform:uppercase;letter-spacing:.08em;color:var(--dim)}",
      ".khBlock.best{border-color:rgba(94,227,154,.4)}.khBlock.weak{border-color:rgba(255,107,107,.35)}",
      ".khAsk{display:block;width:100%;text-align:left;white-space:normal;line-height:1.4;padding:10px 16px;justify-content:flex-start;height:auto}",
      ".khBtns{display:flex;gap:10px;flex-wrap:wrap;align-items:center}",
      ".khStore{display:inline-flex}.khPage .btn.sm,#khDash .btn.sm,.btn.sm.khStore{min-height:40px}",
      ".khSel{min-height:44px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);padding:8px 12px;font:600 .95rem var(--body);max-width:100%}",
      ".khPage details.khMore summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700}"
    ].join("\n");
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------ rendering bits */
  function table(cols, rows) {
    cols = arr(cols); rows = arr(rows);
    return '<div class="khT"><table><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + cl(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { r = arr(r); return "<tr>" + cols.map(function (c, i) { return '<td data-l="' + esc(plain(c)) + '">' + cl(r[i]) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function ring(pct, small) { return '<span class="khRing' + (small ? " sm" : "") + '" style="--p:' + pct + '" role="img" aria-label="' + pct + ' percent done"><b>' + pct + "%</b></span>"; }
  function note(t) { return '<p class="khNote">' + t + "</p>"; }
  var PRACTICE = "EduVerse wrote this practice material. Marks and mark points here are EduVerse practice guides, not exam-board mark schemes.";
  function emptyBox(title, msg, extra) { return '<div class="empty"><b>' + esc(title) + "</b><span>" + esc(msg) + "</span>" + (extra || "") + "</div>"; }

  /* ------------------------------------------------------------------ progress */
  function recallDeck(d) {
    var out = [];
    arr(d && d.recall && d.recall.rapid).forEach(function (g, ci) {
      arr(g && g.qa).forEach(function (qa, qi) {
        if (!Array.isArray(qa) || !str(qa[0]) || !str(qa[1])) return;
        out.push({ id: "r:" + ci + ":" + qi, ci: ci, qi: qi, q: str(qa[0]), a: str(qa[1]), ch: str(g.chapter) });
      });
    });
    return out;
  }
  function totals(d) {
    var rm = d && d.recall || {}, mp = arr(d && d.mock && d.mock.papers);
    return { cards: recallDeck(d).length, gaps: arr(rm.gaps).length, dec: arr(d && d.decoded && d.decoded.items).length, ch: arr(d && d.power && d.power.chapters).length,
      ican: arr(d && d.system && d.system.ican).reduce(function (n, c) { return n + arr(c && c.items).length; }, 0), mock: mp.length, terms: arr(rm.terms).length };
  }
  function frac(p) {
    var t = p.tot || {}, now = dayNum(), out = {}, k;
    var n = 0, sum = 0; for (k in p.cards) { n++; sum += Math.min(4, p.cards[k].b || 0); }
    out.recall = t.cards ? Math.min(1, sum / (4 * t.cards)) : 0;
    var g = 0; for (k in p.gaps) g += Math.min(1, p.gaps[k] && p.gaps[k].best || 0);
    out.gaps = t.gaps ? Math.min(1, g / t.gaps) : 0;
    var dc = 0, pc = 0, ic = 0, kk;
    for (kk in p.seen) { if (/^d\d+$/.test(kk)) dc++; else if (/^c\d+$/.test(kk)) pc++; else if (/^i_/.test(kk) && p.seen[kk]) ic++; }
    out.decoded = t.dec ? Math.min(1, dc / t.dec) : 0;
    out.power = t.ch ? Math.min(1, pc / t.ch) : 0;
    out.plan = t.ican ? Math.min(1, ic / t.ican) : 0;
    var ms = {}; arr(p.mocks).forEach(function (m) { var id = m && (m.paper != null ? m.paper : m.p != null ? m.p : m.i != null ? m.i : m.index); ms[id == null ? "x" : id] = 1; });
    out.mock = t.mock ? Math.min(1, Object.keys(ms).length / t.mock) : 0;
    var cats = ["recall", "gaps", "decoded", "power", "plan", "mock"].filter(function (c) { return t[{ recall: "cards", gaps: "gaps", decoded: "dec", power: "ch", plan: "ican", mock: "mock" }[c]] > 0; });
    out.pct = cats.length ? Math.round(100 * cats.reduce(function (a, c) { return a + out[c]; }, 0) / cats.length) : 0;
    out.cards = n;
    return out;
  }
  function dueCount(p, now) { var n = 0, k; now = now == null ? dayNum() : now; for (k in p.cards) if (p.cards[k].d <= now) n++; return n; }
  function newLeft(p, now) { var seen = p.nd && p.nd.d === now ? p.nd.n : 0; return Math.max(0, NEWMAX - seen); }

  /* Leitner: boxes 0..4 -> back after INT[box] days. Knew = up a box. Nearly = same box (at least box 1). Missed = box 0, due today. */
  function gradeCard(p, id, lvl, now) {
    now = now == null ? dayNum() : now;
    var c = p.cards[id], isNew = !c;
    if (!c) c = p.cards[id] = { b: 0, d: now, m: 0, n: 0 };
    c.n = (c.n || 0) + 1;
    if (lvl === "knew") c.b = Math.min(4, (c.b || 0) + 1);
    else if (lvl === "near") c.b = Math.max(1, c.b || 0);
    else { c.b = 0; c.m = (c.m || 0) + 1; }
    c.d = now + INT[c.b]; c.l = now;
    if (isNew) { if (!p.nd || p.nd.d !== now) p.nd = { d: now, n: 0 }; p.nd.n++; }
    return c;
  }
  function todayQueue(deck, p, now) {
    now = now == null ? dayNum() : now;
    var due = [], fresh = [];
    deck.forEach(function (c) { var s = p.cards[c.id]; if (s) { if (s.d <= now) due.push(c); } else fresh.push(c); });
    due.sort(function (a, b) { return (p.cards[a.id].b - p.cards[b.id].b) || (p.cards[a.id].d - p.cards[b.id].d); });
    var allow = newLeft(p, now), nw = fresh.slice(0, allow);
    return { due: due, fresh: nw, freshTotal: fresh.length, list: due.slice(0, SESSMAX).concat(nw) };
  }
  function weakList(deck, p) {
    return deck.filter(function (c) { var s = p.cards[c.id]; return s && s.b <= 1 && (s.m > 0 || s.b === 0); })
      .sort(function (a, b) { var x = p.cards[a.id], y = p.cards[b.id]; return (x.b - y.b) || (y.m - x.m); });
  }

  /* ------------------------------------------------------------------ routes */
  var origParse = EV.parse;
  EV.parse = function () {
    var h = (location.hash || "").slice(1);
    if (h === "kit") return { name: "kit" };
    var m = /^kit-([A-Za-z0-9_]+)(?:-(recall|gaps|terms|decoded|power|plan|mock))?$/.exec(h);
    if (m) return { name: "kitbook", key: m[1], sec: m[2] || "" };
    return origParse.apply(this, arguments);
  };
  if (EV.backnav) {
    EV.backnav.parent("kit", function () { return { to: "#dashboard", label: "Dashboard" }; });
    EV.backnav.parent("kitbook", function (r) { return r.sec ? { to: "#kit-" + r.key, label: "Kit home", force: true } : { to: "#kit", label: "My kits" }; });
    EV.backnav.title("kit", function () { return "My kits"; });
    EV.backnav.title("kitbook", function (r) { var b = K.get(r.key); return r.sec ? "Kit" : (b ? b.title : "Kit"); });
    EV.backnav.key("kitbook", function (r) { return "kit:" + r.key; });
  }

  /* ---- #kit: my kits ---- */
  function bookCard(b) {
    var p = K.prog(b.key), f = frac(p), now = dayNum(), due = dueCount(p, now), started = !!(p.last || Object.keys(p.cards).length);
    return '<article class="card khKit">' + ring(f.pct) + '<div class="stack" style="gap:6px"><h3>' + esc(b.title) + '</h3><div class="row" style="gap:6px"><span class="pill">' + esc(b.level) + "</span>" + (b.code ? '<span class="pill">' + esc(b.code) + "</span>" : "") +
      (due ? '<span class="pill gold">' + plural(due, "card") + " due</span>" : "") + "</div>" +
      '<div><a class="btn gold sm" href="#kit-' + esc(b.key) + '">' + (started ? "Continue →" : "Open kit →") + "</a></div></div></article>";
  }
  V.kit = function (el) {
    css();
    var before = K.books().length;
    function draw() {
      var all = K.all(), mine = all.filter(function (b) { return b.owned; }), rest = all.filter(function (b) { return !b.owned; });
      var h = '<div class="in page khPage"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · Exam Kit</span><h1>📘 My revision kits</h1><p class="sub">Each revision book has an interactive kit: recall cards that come back at the right time, gap-fill, decoded answers, power pages, a revision plan and mini mock exams. It is EduVerse practice material, written by us.</p></div>';
      if (!mine.length) h += '<div class="empty"><b>You do not have a revision book yet</b><span>When you get a revision book, its interactive kit opens here, on your account. Have a look at the books below.</span><a class="btn gold sm" href="#store-notes">See the revision books</a></div>';
      else h += '<div class="khGrid">' + mine.map(bookCard).join("") + "</div>";
      if (rest.length) h += '<section class="sect" style="padding-top:28px"><details class="khMore"' + (mine.length ? "" : " open") + '><summary>Books you do not have yet (' + rest.length + ')</summary><div class="khGrid" style="margin-top:10px">' +
        rest.map(function (b) { return '<article class="card khKit off"><span class="khRing sm" aria-hidden="true"><b>🔒</b></span><div class="stack" style="gap:6px"><h3 style="font-size:1rem">' + esc(b.title) + '</h3><div class="row" style="gap:6px"><span class="pill">' + esc(b.level) + '</span></div><div><a class="btn sm" href="#store-notes">Get this book</a></div></div></article>'; }).join("") + "</div></details></section>";
      el.innerHTML = h + note(esc(PRACTICE)) + "</div>";
    }
    draw();
    if (LV.loadPaperAccess) LV.loadPaperAccess().then(function () { if (el.isConnected && EV.route.name === "kit" && K.books().length !== before) draw(); }, function () { });
  };

  /* ---- #kit-<key>: the hub and its sections ---- */
  var HEAD = '<div class="in page khPage">';
  V.kitbook = function (el, r) {
    css();
    var key = r.key, book = K.get(key), before = K.books().length;
    function mine() { return el.isConnected && EV.route === r; }
    if (!book) { el.innerHTML = HEAD + emptyBox("We could not find that book", "Check the link, or open your list of kits.", '<a class="btn gold sm" href="#kit">My kits</a>') + "</div>"; return; }
    function locked() {
      el.innerHTML = HEAD + '<div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · Exam Kit</span><h1>' + esc(book.title) + "</h1></div>" +
        emptyBox("This kit is not on your account", "The interactive kit opens for students who have this revision book.", '<div class="row"><a class="btn gold sm" href="#store-notes">Get this book</a><a class="btn sm" href="#kit">My kits</a></div>') + "</div>";
    }
    if (!book.owned) {
      locked();
      if (LV.loadPaperAccess) LV.loadPaperAccess().then(function () { if (mine() && K.get(key) && K.get(key).owned) V.kitbook(el, r); }, function () { });
      return;
    }
    el.innerHTML = HEAD + '<div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · Exam Kit</span><h1>' + esc(book.title) + '</h1></div><div class="empty" role="status"><b>Opening your kit…</b><span>This takes a moment the first time.</span></div></div>';
    K.load(key).then(function (d) {
      if (!mine()) return;
      var p = K.prog(key); p.tot = totals(d); p.last = dayNum();
      if (!r.sec) saveP();
      if (!r.sec) return hub(el, { key: key, book: book, d: d, p: p, r: r });
      sectionPage(el, { key: key, book: book, d: d, p: p, r: r });
    }, function (e) {
      if (!mine()) return;
      el.innerHTML = HEAD + '<div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · Exam Kit</span><h1>' + esc(book.title) + "</h1></div>" +
        '<div class="empty" role="alert"><b>We could not open this kit</b><span>' + esc(K.err(e)) + '</span><div class="row"><button class="btn gold sm" type="button" id="khRetry">Try again</button><a class="btn sm" href="#kit">My kits</a></div></div></div>';
      var b = $("#khRetry", el); if (b) b.onclick = function () { V.kitbook(el, r); };
    });
  };

  function tileStatus(sec, X) {
    var p = X.p, t = p.tot || {}, now = dayNum(), f = frac(p);
    if (sec === "recall") { var due = dueCount(p, now), nl = Math.min(newLeft(p, now), t.cards - f.cards); return due ? plural(due, "card") + " due today" : nl > 0 ? "Ready: " + plural(nl, "new card") : "All caught up"; }
    if (sec === "gaps") { var g = Object.keys(p.gaps).length; return g + " of " + t.gaps + " tried"; }
    if (sec === "terms") return plural(t.terms, "term");
    if (sec === "decoded") { var dd = Object.keys(p.seen).filter(function (k) { return /^d\d+$/.test(k); }).length; return dd + " of " + t.dec + " tried"; }
    if (sec === "power") { var cc = Object.keys(p.seen).filter(function (k) { return /^c\d+$/.test(k); }).length; return cc + " of " + t.ch + " chapters opened"; }
    if (sec === "plan") { var ic = Object.keys(p.seen).filter(function (k) { return /^i_/.test(k) && p.seen[k]; }).length; return ic + " of " + t.ican + " “I can” ticked"; }
    if (sec === "mock") return EV.kitMock ? plural(t.mock, "paper") : "Coming soon";
    return "";
  }
  function hub(el, X) {
    var d = X.d, p = X.p, meta = d.meta || {}, f = frac(p), now = dayNum(), due = dueCount(p, now);
    var h = HEAD + '<div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · ' + esc(plain(meta.kit_title) || "Exam Kit") + "</span><h1>" + esc(X.book.title) + "</h1>" + '<div class="row" style="gap:6px"><span class="pill gold">' + esc(X.book.level) + "</span>" + (X.book.code ? '<span class="pill">' + esc(X.book.code) + "</span>" : "") + "</div>" + (meta.tagline ? '<p class="sub">' + cl(meta.tagline) + "</p>" : "") + "</div>";
    h += '<div class="card khKit" style="margin-bottom:16px">' + ring(f.pct) + '<div class="stack" style="gap:6px"><h3>Your progress</h3><p class="small muted" style="margin:0">' +
      (f.pct ? "You have worked through about " + f.pct + "% of this kit. Small steps every day beat one long night." : "Start anywhere. The recall deck is a good first step: a few minutes a day is enough.") + "</p>" +
      '<div class="row"><a class="btn gold sm" href="#kit-' + esc(X.key) + '-recall">🃏 ' + (due ? "Practise " + plural(due, "due card") : "Open the recall deck") + "</a></div></div></div>";
    h += '<div class="khTiles">' + ORDER.map(function (s) {
      var i = SEC[s], soon = s === "mock" && !EV.kitMock, st = tileStatus(s, X);
      var inner = '<span class="ti" aria-hidden="true">' + i[0] + "</span><b>" + i[1] + '</b><span class="d">' + i[2] + '</span><span class="st">' + esc(st) + "</span>";
      return soon ? '<div class="khTile soon" aria-disabled="true">' + inner + "</div>" : '<a class="khTile" href="#kit-' + esc(X.key) + "-" + s + '">' + inner + "</a>";
    }).join("") + "</div>";
    h += note(esc(PRACTICE) + " Check anything important against your teacher, your syllabus and past papers.");
    var un = arr(meta.unsure).map(plain).filter(Boolean), chk = plain(meta.syllabus_checked);
    if (un.length || chk) h += '<section class="sect" style="padding-top:18px"><details class="khMore card"><summary>Teacher check notes</summary><div class="stack" style="margin-top:10px">' +
      '<p class="small muted" style="margin:0">Points where the writer was not completely sure. A teacher can check these.</p>' +
      (un.length ? '<ul class="khBul small">' + un.map(function (u) { return "<li>" + esc(u) + "</li>"; }).join("") + "</ul>" : "") +
      (chk ? '<p class="small muted" style="margin:0"><b>Checked against:</b> ' + esc(chk) + "</p>" : "") + "</div></details></section>";
    el.innerHTML = h + "</div>";
  }

  function sectionPage(el, X) {
    var s = X.r.sec, info = SEC[s];
    el.innerHTML = HEAD + '<div class="pageHead" style="padding-bottom:6px"><span class="eyebrow"><b>EduVerse</b> · ' + esc(X.book.title) + " · " + esc(X.book.level) + '</span><h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">' + info[0] + " " + info[1] + '</h1></div><div id="khBody"></div></div>';
    var body = $("#khBody", el); X.el = el;
    var fn = { recall: secRecall, gaps: secGaps, terms: secTerms, decoded: secDecoded, power: secPower, plan: secPlan, mock: secMock }[s];
    try { fn(body, X); } catch (e) { if (window.console) console.error(e); body.innerHTML = emptyBox("Something went wrong", "This part of the kit could not be drawn. Please go back and try again.", '<a class="btn sm" href="#kit-' + esc(X.key) + '">Kit home</a>'); }
  }

  /* ------------------------------------------------------------------ the card runner (recall deck, term quiz) */
  var GRADES = [["knew", "✓ I knew it", "ok"], ["near", "~ Nearly", ""], ["miss", "✗ Missed", "bad"]];
  function micOK() { return !!(EV.voice && EV.voice.capture && EV.voice.release && EV.voice.micOK && EV.voice.micOK()); }
  function judgeSaid(said, model) {
    if (!EV.judge) return null;
    try { return EV.judge(said, plain(model)); } catch (e) { return null; }
  }
  function runner(body, cfg) {
    var items = cfg.items.slice(), i = 0, res = [], said = "", live;
    body.innerHTML = '<div class="khRun"><div class="khTop"><b>' + esc(cfg.title) + '</b><span class="small muted" id="khCnt"></span><button class="btn ghost sm" type="button" id="khQuit">End session</button></div>' +
      '<div class="bar"><i id="khBar" style="width:0%"></i></div><div id="khStage"></div><div class="khSr" id="khSay" role="status" aria-live="polite"></div></div>';
    var stage = $("#khStage", body); live = $("#khSay", body);
    $("#khQuit", body).onclick = function () { stopMic(); if (res.length) summary(); else cfg.back(); };
    /* "Say it out loud": the same microphone hooks as the Talk quiz. The words heard are put in the answer box and checked. */
    var listening = false;
    function stopMic() { if (!listening) return; listening = false; if (EV.cleanup === stopMic) EV.cleanup = null; try { EV.voice.release(); } catch (e) { } var m = $("#khMic", stage), h = $("#khHeard", stage); if (m) { m.setAttribute("aria-pressed", "false"); m.textContent = "🎙 Say it out loud"; } if (h) h.textContent = ""; }
    function startMic(inp, mic) {
      listening = true; EV.cleanup = stopMic; mic.setAttribute("aria-pressed", "true"); mic.textContent = "⏹ Stop listening";
      var h = $("#khHeard", stage); if (h) h.textContent = "Listening… say your answer.";
      try { if (EV.voice.micOn) EV.voice.micOn(); EV.voice.capture(function (txt) { if (!listening) return; inp.value = (inp.value ? inp.value + " " : "") + txt; stopMic(); check(); }, function (part) { var h2 = $("#khHeard", stage); if (h2 && listening) h2.textContent = "Hearing: " + part; }); }
      catch (e) { stopMic(); }
    }
    function say(t) { live.textContent = ""; setTimeout(function () { live.textContent = t; }, 30); }
    function counter() { $("#khCnt", body).textContent = "Card " + Math.min(i + 1, items.length) + " of " + items.length; $("#khBar", body).style.width = Math.round(100 * i / Math.max(1, items.length)) + "%"; }
    function ask() {
      var it = items[i]; said = ""; counter();
      stage.innerHTML = '<div class="card stack">' + (it.ch ? '<span class="pill" style="justify-self:start">' + cl(it.ch) + "</span>" : "") + (cfg.label ? '<span class="small muted">' + esc(cfg.label(it)) + "</span>" : "") +
        '<div class="khQ khPre" id="khQtext">' + cl(it.q) + '</div><label class="field" for="khIn" style="gap:6px">' + esc(cfg.inLabel || "Type your answer, or just think of it and show the answer") +
        '<textarea id="khIn" rows="2" autocomplete="off" autocapitalize="sentences" spellcheck="true"></textarea></label>' +
        '<div class="khBtns"><button class="btn gold" type="button" id="khCheck">Check my answer</button><button class="btn" type="button" id="khShow">Show answer</button>' + (micOK() ? '<button class="btn teal" type="button" id="khMic" aria-pressed="false">🎙 Say it out loud</button>' : "") + '</div><div class="small muted" id="khHeard" aria-live="polite"></div>' + (cfg.hint ? '<p class="small muted" style="margin:0">' + esc(cfg.hint) + "</p>" : "") + "</div>";
      var inp = $("#khIn", stage);
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); check(); } });
      $("#khCheck", stage).onclick = function () { stopMic(); check(); }; $("#khShow", stage).onclick = function () { stopMic(); review(inp.value.trim(), null); };
      var mic = $("#khMic", stage); if (mic) mic.onclick = function () { if (listening) { stopMic(); return; } startMic(inp, mic); };
      inp.focus();
    }
    function check() { var v = $("#khIn", stage).value.trim(); if (!v) { review("", null); return; } review(v, (cfg.check || judgeSaid)(v, items[i].a, items[i])); }
    function review(typed, verdict) {
      stopMic(); var it = items[i], vt = verdict && verdict.verdict, sug = vt === "good" ? "knew" : vt === "part" ? "near" : vt === "miss" ? "miss" : "";
      var msg = vt === "good" ? "✓ That looks right. Well done!" : vt === "part" ? "Nearly there. Look at the answer and decide how you did." : vt === "miss" ? "Not quite yet, and that is fine. Here is the answer." : "Here is the answer. Be honest with yourself: how did you do?";
      var miss = verdict && arr(verdict.missing).length && vt !== "good" ? '<p class="small muted" style="margin:6px 0 0">Key words to look for: <b>' + arr(verdict.missing).slice(0, 5).map(function (w) { return esc(String(w)); }).join(", ") + "</b></p>" : "";
      stage.innerHTML = '<div class="card stack"><div class="khQ khPre">' + cl(it.q) + "</div>" + (typed ? '<div class="small"><span class="muted">Your answer:</span> <span class="khPre">' + esc(typed) + "</span></div>" : "") +
        '<div class="khAns ' + (vt || "") + '"><div class="small muted">' + esc(msg) + '</div><div class="khPre" style="margin-top:6px;font-weight:600">' + cl(it.a) + "</div>" + miss + "</div>" +
        '<div><div class="small muted" style="margin-bottom:6px">How did you do? ' + (sug ? "(We suggest the outlined button. You decide.)" : "") + '</div><div class="khGrade">' +
        GRADES.map(function (g) { return '<button class="btn ' + g[2] + (g[0] === sug ? " sug" : "") + '" type="button" data-g="' + g[0] + '">' + g[1] + "</button>"; }).join("") + "</div></div></div>";
      say(msg);
      $$("[data-g]", stage).forEach(function (b) { b.onclick = function () { grade(b.getAttribute("data-g")); }; });
      var f = $('[data-g="' + (sug || "knew") + '"]', stage); if (f) f.focus();
    }
    function grade(lvl) {
      var it = items[i];
      if (!it.rep) { res.push({ it: it, lvl: lvl }); if (cfg.onGrade && !it.nolog) cfg.onGrade(it, lvl); saveP(); }
      if (lvl === "miss" && cfg.requeue && !it.rep && !it.nolog) items.push({ id: it.id, q: it.q, a: it.a, ch: it.ch, rep: true });
      i++; if (i >= items.length) summary(); else ask();
    }
    function summary() {
      var n = { knew: 0, near: 0, miss: 0 }; res.forEach(function (r) { n[r.lvl]++; });
      var again = res.filter(function (r) { return r.lvl !== "knew"; });
      body.innerHTML = '<div class="card stack khRun"><h3 style="font-size:1.3rem">Session finished 🎉</h3><p class="small muted" style="margin:0">' + esc(res.length ? "You went through " + plural(res.length, "card") + ". Every attempt helps, even the misses." : "No cards were done this time.") + "</p>" +
        '<div class="khStats"><div class="khStat"><b style="color:var(--ok)">' + n.knew + "</b><span>Knew it</span></div><div class=\"khStat\"><b style=\"color:var(--gold)\">" + n.near + "</b><span>Nearly</span></div><div class=\"khStat\"><b style=\"color:var(--bad)\">" + n.miss + "</b><span>Missed</span></div></div>" +
        (again.length ? '<details class="khMore" open><summary>Look at these again (' + again.length + ')</summary><div class="stack" style="margin-top:8px">' + again.map(function (r) { return '<div class="khBlock"><div class="khPre">' + cl(r.it.q) + '</div><div class="khPre small" style="color:var(--teal)">' + cl(r.it.a) + "</div></div>"; }).join("") + "</div></details>" : '<p style="margin:0">Nothing to look at again. Lovely work!</p>') +
        '<div class="khBtns" id="khEnd"></div></div>';
      var box = $("#khEnd", body);
      var acts = (again.length && cfg.again !== false ? [{ l: "Practise the ones to look at again", c: "gold", f: function () { runner(body, Object.assign({}, cfg, { items: again.map(function (r) { return { id: r.it.id, q: r.it.q, a: r.it.a, ch: r.it.ch, nolog: true }; }), title: "Second go" })); } }] : []).concat(arr(cfg.after), [{ l: "Back", c: "", f: cfg.back }]);
      acts.forEach(function (a) { var b = document.createElement("button"); b.type = "button"; b.className = "btn " + (a.c || ""); b.textContent = a.l; b.onclick = a.f; box.appendChild(b); });
      var fb = box.firstChild; if (fb) fb.focus();
      if (cfg.done) cfg.done(res);
    }
    if (!items.length) { cfg.back(); return; }
    ask();
  }

  /* ------------------------------------------------------------------ recall deck */
  function secRecall(body, X) {
    var deck = recallDeck(X.d), p = X.p;
    if (!deck.length) { body.innerHTML = emptyBox("No recall cards in this kit", "Please tell us if you see this: the kit should have more than 100 questions."); return; }
    function start(list, title, extra) {
      runner(body, { items: list, title: title, requeue: true, back: menu,
        onGrade: function (it, lvl) { gradeCard(p, it.id, lvl, dayNum()); p.last = dayNum(); }, hint: "Enter checks your answer. Shift + Enter makes a new line.", after: extra || [] });
    }
    function menu() {
      var now = dayNum(), q = todayQueue(deck, p, now), weak = weakList(deck, p), bx = [0, 0, 0, 0, 0], seen = 0;
      deck.forEach(function (c) { var s = p.cards[c.id]; if (s) { seen++; bx[Math.min(4, s.b)]++; } });
      var learnt = bx[3] + bx[4], chap = [];
      deck.forEach(function (c) { var g = chap[c.ci] || (chap[c.ci] = { ci: c.ci, ch: c.ch, list: [], due: 0, learnt: 0 }); g.list.push(c); var s = p.cards[c.id]; if (s && s.d <= now) g.due++; if (s && s.b >= 3) g.learnt++; });
      chap = chap.filter(Boolean);
      var todayN = q.list.length;
      body.innerHTML = '<div class="stack"><div class="card stack"><p style="margin:0">Answer each question, then say how you did. Cards you know come back later; cards you miss come back sooner. Five boxes: box 1 comes back tomorrow, box 5 after 8 days.</p>' +
        '<div class="khStats"><div class="khStat"><b>' + deck.length + '</b><span>cards in total</span></div><div class="khStat"><b>' + q.due.length + '</b><span>due today</span></div><div class="khStat"><b>' + q.fresh.length + '</b><span>new for today (max ' + NEWMAX + ')</span></div><div class="khStat"><b>' + learnt + '</b><span>nearly learnt</span></div></div>' +
        '<div class="khBoxes" aria-label="Cards in each box"><div><b>' + (deck.length - seen) + '</b>New</div>' + bx.map(function (n, k) { return "<div><b>" + n + "</b>Box " + (k + 1) + "</div>"; }).join("") + "</div></div>" +
        '<div class="khMode"><button class="btn gold" type="button" id="khToday" style="min-height:52px"' + (todayN ? "" : " disabled") + ">▶ Today: " + (todayN ? plural(q.due.slice(0, SESSMAX).length, "due card") + " + " + plural(q.fresh.length, "new card") : "nothing due") + "</button>" +
        (todayN ? "" : '<p class="small muted" style="margin:0">You are all caught up for today. Come back tomorrow, or practise a chapter or your weak cards below.</p>') +
        (q.due.length > SESSMAX ? '<p class="small muted" style="margin:0">' + (q.due.length - SESSMAX) + " more are due. Do a session, then start another one.</p>" : "") +
        '<button class="btn" type="button" id="khWeak"' + (weak.length ? "" : " disabled") + ">🎯 Weak ones (" + weak.length + ")</button>" +
        (weak.length ? "" : '<p class="small muted" style="margin:0">Cards you miss will collect here.</p>') + "</div>" +
        '<div class="card stack"><h3>By chapter</h3><div class="stack" style="gap:8px">' + chap.map(function (g) { return '<button class="khRow" type="button" data-ch="' + g.ci + '"><span class="khPre">' + cl(g.ch || "Chapter " + (g.ci + 1)) + '</span><span class="small muted">' + g.list.length + " cards" + (g.due ? " · " + g.due + " due" : "") + (g.learnt ? " · " + g.learnt + " nearly learnt" : "") + "</span></button>"; }).join("") + "</div></div></div>";
      var bt = $("#khToday", body); if (bt) bt.onclick = function () { start(todayQueue(deck, p, dayNum()).list, "Today’s cards"); };
      var bw = $("#khWeak", body); if (bw) bw.onclick = function () { start(weakList(deck, p), "Weak ones"); };
      $$("[data-ch]", body).forEach(function (b) { b.onclick = function () { var g = chap.filter(function (c) { return c.ci === +b.getAttribute("data-ch"); })[0]; start(g.list, plain(g.ch) || "Chapter"); }; });
    }
    menu();
  }

  /* ------------------------------------------------------------------ gap-fill */
  function altsOf(ans) {
    /* "resultant (or sum)", "general (nominal)", "14 (Fourteen)": either word is fine. "P(B)" and "sin(x)" have no space, so they stay whole. */
    var s = plain(ans), out = [s], m = /^(.*?\S)\s+\((?:or\s+)?([^()]+)\)\s*$/.exec(s);
    if (m && (/^or\s/i.test(s.slice(m[1].length).replace(/^\s*\(/, "")) || (m[2].match(/[a-z]/gi) || []).length >= 2)) { out.push(m[1]); out.push(m[2]); }
    return out;
  }
  function norm(s) {
    return plain(s).toLowerCase().replace(/[\u2212\u2013\u2014]/g, "-").replace(/(\d),(\d{3})/g, "$1$2").replace(/^(the|a|an)\s+/, "").replace(/[\s^_]+/g, "").replace(/[.,;:!?]+$/, "");
  }
  function gapOk(said, ans) {
    var s = norm(said); if (!s) return false;
    return altsOf(ans).some(function (a) {
      var n = norm(a); if (!n) return false; if (s === n) return true;
      return n.replace(/[^a-z]/g, "").length >= 5 && lev(s, n) <= 1;
    });
  }
  function secGaps(body, X) {
    var gaps = arr(X.d.recall && X.d.recall.gaps), p = X.p;
    if (!gaps.length) { body.innerHTML = emptyBox("No gap-fill passages in this kit", "There is nothing to show here."); return; }
    function list() {
      body.innerHTML = '<div class="stack"><p style="margin:0">Fill every blank. Small spelling slips are fine for longer words.</p>' + gaps.map(function (g, i) {
        var b = p.gaps[i], n = (str(g.text).match(/_{3,}/g) || []).length;
        return '<button class="khRow" type="button" data-g="' + i + '"><span><b>' + cl(g.title || "Passage " + (i + 1)) + '</b><br><span class="small muted">' + plural(n, "blank") + "</span></span>" + (b ? '<span class="pill ok">Best ' + b.score + " / " + b.n + "</span>" : '<span class="pill">Not tried</span>') + "</button>";
      }).join("") + "</div>";
      $$("[data-g]", body).forEach(function (b) { b.onclick = function () { open(+b.getAttribute("data-g")); }; });
    }
    function open(i) {
      var g = gaps[i], parts = str(g.text).split(/_{3,}/), answers = arr(g.answers).map(str), n = parts.length - 1, best = p.gaps[i];
      var h = '<div class="stack"><div class="khBtns"><button class="btn ghost sm" type="button" id="khBack">← All passages</button>' + (best ? '<span class="pill ok">Best so far: ' + best.score + " / " + best.n + "</span>" : "") + "</div>" +
        '<div class="card stack"><h3>' + cl(g.title) + '</h3><form id="khForm" autocomplete="off" novalidate><div class="khGap">';
      for (var k = 0; k < parts.length; k++) {
        h += cl(parts[k]);
        if (k < n) h += '<input class="khBl" type="text" id="khB' + k + '" data-i="' + k + '" aria-label="Blank ' + (k + 1) + " of " + n + '" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:' + Math.min(24, Math.max(9, plain(answers[k] || "").length + 4)) + 'ch">';
      }
      h += '</div><div class="khBtns" style="margin-top:12px"><button class="btn gold" type="submit" id="khChk">Check my answers</button><button class="btn" type="button" id="khRetry" hidden>Try the wrong ones again</button><button class="btn ghost" type="button" id="khClr">Clear all</button></div></form>' +
        '<div id="khRes" role="status" aria-live="polite"></div></div></div>';
      body.innerHTML = h;
      var ins = $$(".khBl", body);
      $("#khBack", body).onclick = list;
      ins.forEach(function (inp, k) {
        inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (k < ins.length - 1) ins[k + 1].focus(); else check(); } });
        inp.addEventListener("input", function () { inp.classList.remove("ok", "bad"); inp.removeAttribute("aria-invalid"); var nx = inp.nextSibling; if (nx && nx.className === "khFix") nx.remove(); });
      });
      $("#khForm", body).onsubmit = function (e) { e.preventDefault(); check(); };
      $("#khClr", body).onclick = function () { ins.forEach(function (x) { x.value = ""; x.dispatchEvent(new Event("input")); }); $("#khRes", body).textContent = ""; $("#khRetry", body).hidden = true; if (ins[0]) ins[0].focus(); };
      $("#khRetry", body).onclick = function () { var first = null; ins.forEach(function (x) { if (x.classList.contains("bad")) { x.value = ""; x.dispatchEvent(new Event("input")); if (!first) first = x; } }); $("#khRetry", body).hidden = true; if (first) first.focus(); };
      function check() {
        var right = 0;
        ins.forEach(function (inp, k) {
          var ok = gapOk(inp.value, answers[k]); if (ok) right++;
          inp.classList.toggle("ok", ok); inp.classList.toggle("bad", !ok); if (!ok) inp.setAttribute("aria-invalid", "true");
          var nx = inp.nextSibling; if (nx && nx.className === "khFix") nx.remove();
          if (!ok) inp.insertAdjacentHTML("afterend", '<span class="khFix">' + cl(answers[k]) + "</span>");
        });
        var prev = p.gaps[i]; if (!prev || right > prev.score || prev.n !== n) p.gaps[i] = { score: right, n: n, best: n ? right / n : 0 };
        p.last = dayNum(); saveP();
        var msg = right === n ? "🎉 Every blank is right: " + right + " out of " + n + "." : "You got " + right + " out of " + n + ". The green words show the right answers for the others.";
        $("#khRes", body).innerHTML = '<p style="margin:10px 0 0"><b>' + esc(msg) + '</b> <span class="small muted">Best so far: ' + p.gaps[i].score + " / " + p.gaps[i].n + "</span></p>";
        $("#khRetry", body).hidden = right === n;
      }
      if (ins[0]) ins[0].focus();
    }
    list();
  }

  /* ------------------------------------------------------------------ A to Z terms and toolkit */
  function secTerms(body, X) {
    var rc = X.d.recall || {}, terms = arr(rc.terms).map(pair).filter(function (t) { return t[0]; }), tk = rc.toolkit;
    var h = '<div class="stack"><div class="card stack"><div class="khBtns"><h3 style="margin:0;flex:1 1 auto">A to Z terms (' + terms.length + ")</h3>" + (terms.length >= 4 ? '<button class="btn gold sm" type="button" id="khQz">🧠 Quiz me on terms</button>' : "") + "</div>" +
      '<label class="field" for="khSrch" style="gap:6px">Search the terms<input class="khSearch" id="khSrch" type="search" placeholder="Type a word…" autocomplete="off"></label><div class="small muted" id="khCnt" role="status" aria-live="polite"></div><div class="khTerms" id="khList">' +
      terms.map(function (t, i) { return '<details data-i="' + i + '"><summary>' + cl(t[0]) + '</summary><div class="df khPre">' + cl(t[1]) + "</div></details>"; }).join("") + "</div></div>";
    if (tk && arr(tk.cols).length) h += '<div class="card stack"><h3>' + cl(tk.title || "Toolkit") + "</h3>" + table(tk.cols, tk.rows) + "</div>";
    body.innerHTML = h + "</div>";
    var srch = $("#khSrch", body), cnt = $("#khCnt", body);
    function filt() {
      var q = srch.value.trim().toLowerCase(), n = 0;
      $$("#khList details", body).forEach(function (d) { var t = terms[+d.getAttribute("data-i")], hit = !q || plain(t[0]).toLowerCase().indexOf(q) >= 0 || plain(t[1]).toLowerCase().indexOf(q) >= 0; d.hidden = !hit; if (hit) n++; });
      cnt.textContent = q ? (n ? n + " of " + terms.length + " terms match." : "No term matches. Try a shorter word.") : "";
    }
    srch.addEventListener("input", filt);
    var qz = $("#khQz", body);
    if (qz) qz.onclick = function () { quizSetup(); };
    function back() { secTerms(body, X); }
    function quizSetup() {
      body.innerHTML = '<div class="card stack"><h3>Quiz me on terms</h3><p style="margin:0">Ten terms, picked at random. Which way round?</p><div class="khBtns"><button class="btn gold" type="button" data-d="td">Term → what it means</button><button class="btn" type="button" data-d="dt">Meaning → which term</button></div><div><button class="btn ghost sm" type="button" id="khBk">← Back to the list</button></div></div>';
      $("#khBk", body).onclick = back;
      $$("[data-d]", body).forEach(function (b) { b.onclick = function () { quiz(b.getAttribute("data-d")); }; });
    }
    function quiz(dir) {
      var pick = shuffle(terms).slice(0, 10).map(function (t, i) { return dir === "td" ? { id: "t" + i, q: t[0], a: t[1] } : { id: "t" + i, q: t[1], a: t[0] }; });
      runner(body, { items: pick, title: dir === "td" ? "Terms: what does it mean?" : "Terms: which term is this?", back: back, again: true,
        label: function () { return dir === "td" ? "What does this term mean?" : "Which term is this?"; }, inLabel: dir === "td" ? "Type what it means, or show the answer" : "Type the term, or show the answer",
        check: dir === "td" ? judgeSaid : function (said, ans) {
          if (gapOk(said, ans)) return { verdict: "good", missing: [] };
          var j = judgeSaid(said, ans); return j && j.verdict === "good" ? j : { verdict: j && j.verdict === "part" ? "part" : "miss", missing: [] };
        }, after: [{ l: "Another ten", c: "gold", f: function () { quiz(dir); } }] });
    }
  }

  /* ------------------------------------------------------------------ decoded answers */
  function pointMarks(s) { var m = String(s).match(/\[(\d+)\]/g) || []; return m.reduce(function (a, x) { return a + (+x.replace(/\D/g, "")); }, 0); }
  function secDecoded(body, X) {
    var items = arr(X.d.decoded && X.d.decoded.items).filter(function (x) { return x && typeof x === "object"; }).map(function (x) { var o = Object.assign({}, x); o.marks = num(x.marks); o.weak_marks = num(x.weak_marks); return o; }), p = X.p, intro = str(X.d.decoded && X.d.decoded.intro), drafts = {}, filter = "";
    if (!items.length) { body.innerHTML = emptyBox("No decoded questions in this kit", "There is nothing to show here."); return; }
    var papers = []; items.forEach(function (it) { if (papers.indexOf(it.paper) < 0) papers.push(it.paper); });
    function list() {
      body.innerHTML = '<div class="stack">' + (intro ? '<div class="card"><p class="khPre" style="margin:0">' + cl(intro) + "</p></div>" : "") +
        (papers.length > 1 ? '<label class="field" for="khPap" style="gap:6px">Show questions from<select id="khPap" class="khSel"><option value="">All papers (' + items.length + ")</option>" + papers.map(function (pp, k) { return '<option value="' + k + '"' + (filter === String(k) ? " selected" : "") + ">" + esc(plain(pp)) + " (" + items.filter(function (x) { return x.paper === pp; }).length + ")</option>"; }).join("") + "</select></label>" : "") +
        '<div class="stack" style="gap:8px">' + items.map(function (it, i) { return { it: it, i: i }; }).filter(function (o) { return filter === "" || o.it.paper === papers[+filter]; }).map(function (o) {
          var sc = p.seen["d" + o.i]; return '<button class="khItem" type="button" data-i="' + o.i + '"><span class="row" style="gap:6px"><b>' + cl(o.it.topic) + "</b><span class=\"pill\">" + o.it.marks + (o.it.marks === 1 ? " mark" : " marks") + '</span><span class="pill teal">' + cl(o.it.cmd) + "</span>" + (sc != null ? '<span class="pill ok">You: ' + sc + " / " + o.it.marks + "</span>" : "") + '</span><span class="small muted khPre">' + esc(plain(o.it.q).slice(0, 110)) + (plain(o.it.q).length > 110 ? "…" : "") + "</span></button>";
        }).join("") + "</div>" + note(esc(PRACTICE)) + "</div>";
      var sel = $("#khPap", body); if (sel) sel.onchange = function () { filter = sel.value; list(); var s2 = $("#khPap", body); if (s2) s2.focus(); };
      $$("[data-i]", body).forEach(function (b) { b.onclick = function () { show(+b.getAttribute("data-i")); }; });
    }
    function show(i) {
      var it = items[i], rev = false;
      var h = '<div class="stack"><div class="khBtns"><button class="btn ghost sm" type="button" id="khBk">← All questions</button><span class="small muted">Question ' + (i + 1) + " of " + items.length + "</span>" +
        '<button class="btn sm" type="button" id="khPv"' + (i ? "" : " disabled") + '>← Previous</button><button class="btn sm" type="button" id="khNx"' + (i < items.length - 1 ? "" : " disabled") + ">Next →</button></div>" +
        '<div class="card stack"><div class="row" style="gap:6px"><span class="pill gold">' + cl(it.topic) + '</span><span class="pill">' + it.marks + (it.marks === 1 ? " mark" : " marks") + '</span><span class="pill teal">Command word: ' + cl(it.cmd) + '</span></div><div class="small muted">' + cl(it.paper) + "</div>" +
        '<div class="khQ khPre">' + cl(it.q) + "</div>" + (it.data && arr(it.data.cols).length ? table(it.data.cols, it.data.rows) : "") +
        '<label class="field" for="khTry" style="gap:6px">Try it first: write your answer here<textarea id="khTry" class="khTry" rows="4"></textarea></label><div class="khBtns"><button class="btn gold" type="button" id="khRv">Show what the examiner wants</button></div></div><div id="khRev"></div></div>';
      body.innerHTML = h;
      var ta = $("#khTry", body); ta.value = drafts[i] || ""; ta.oninput = function () { drafts[i] = ta.value; };
      $("#khBk", body).onclick = list; $("#khPv", body).onclick = function () { show(i - 1); }; $("#khNx", body).onclick = function () { show(i + 1); };
      $("#khRv", body).onclick = function () { $("#khRv", body).hidden = true; reveal(i); };
      if (p.seen["d" + i] != null) { $("#khRv", body).hidden = true; reveal(i, true); }
      else ta.focus();
    }
    function reveal(i, quiet) {
      var it = items[i], pts = arr(it.points).map(str), marks = it.marks, total = pts.reduce(function (a, x) { return a + pointMarks(x); }, 0), auto = total === marks && total > 0;
      var ticks = p.seen["dt" + i] || {}, host = $("#khRev", body);
      host.innerHTML = '<div class="stack">' + (drafts[i] ? '<div class="khBlock"><h4>Your attempt</h4><div class="khPre">' + esc(drafts[i]) + "</div></div>" : "") +
        '<div class="khBlock"><h4>What the examiner wants</h4><div class="khPre">' + cl(it.wants) + "</div></div>" +
        '<div class="khBlock best"><h4>Full-mark answer</h4><div class="khPre">' + cl(it.best) + "</div></div>" +
        '<div class="khBlock weak"><h4>A typical weak answer · ' + it.weak_marks + " / " + marks + " marks</h4><div class=\"khPre\">" + cl(it.weak) + "</div>" + (arr(it.why_weak).length ? '<ul class="khBul small">' + arr(it.why_weak).map(function (w) { return "<li>" + cl(w) + "</li>"; }).join("") + "</ul>" : "") + "</div>" +
        '<div class="khBlock"><h4>Mark points: tick each one your answer had</h4>' + pts.map(function (pt, k) { var v = pointMarks(pt); return '<label class="khChk"><input type="checkbox" data-kk="' + k + '"' + (ticks[k] ? " checked" : "") + (auto && !v ? " disabled" : "") + "><span class=\"khPre\">" + cl(pt) + "</span></label>"; }).join("") +
        (auto ? "" : '<label class="field" for="khSelf" style="gap:6px;margin-top:6px">These points are marked in bands, so choose the marks you would give yourself<select id="khSelf" class="khSel">' + Array.apply(null, Array(marks + 1)).map(function (_, m) { return '<option value="' + m + '">' + m + " mark" + (m === 1 ? "" : "s") + "</option>"; }).join("") + "</select></label>") +
        '<div id="khScore" class="khStat" style="margin-top:6px" role="status" aria-live="polite"></div></div>' +
        (it.pattern ? '<div class="khBlock"><h4>Pattern to remember</h4><div class="khPre">' + cl(it.pattern) + "</div></div>" : "") +
        '<div class="khBtns"><button class="btn teal" type="button" id="khAskK">✦ Ask Knovo about this question</button>' + (i < items.length - 1 ? '<button class="btn gold" type="button" id="khNext">Next question →</button>' : "") + '</div>' + note(esc(PRACTICE)) + "</div>";
      var sel = $("#khSelf", host), cur = p.seen["d" + i];
      if (sel && cur != null) sel.value = String(Math.min(marks, cur));
      function score() {
        var s;
        if (auto) { s = 0; $$("[data-kk]", host).forEach(function (c) { if (c.checked) s += pointMarks(pts[+c.getAttribute("data-kk")]); }); }
        else s = sel ? +sel.value : 0;
        s = Math.min(marks, s);
        $("#khScore", host).innerHTML = "<b>You gave yourself " + s + " / " + marks + "</b><span>" + (s >= marks ? "Full marks. Brilliant!" : s >= marks / 2 ? "A good start. Look at the points you missed." : "That is useful to know. Read the full-mark answer, then try again later.") + "</span>";
        return s;
      }
      function persist() {
        var t = {}; $$("[data-kk]", host).forEach(function (c) { if (c.checked) t[c.getAttribute("data-kk")] = 1; });
        p.seen["dt" + i] = t; p.seen["d" + i] = score(); p.last = dayNum(); saveP();
      }
      $$("[data-kk]", host).forEach(function (c) { c.onchange = persist; });
      if (sel) sel.onchange = persist;
      score();
      if (p.seen["d" + i] == null) persist(); /* opening the answer counts as trying it */
      $("#khAskK", host).onclick = function () { if (EV.askKnovo) EV.askKnovo("Please help me understand this exam-style question and what a full-mark answer needs.\n\n" + plain(it.q)); };
      var nx = $("#khNext", host); if (nx) nx.onclick = function () { show(i + 1); window.scrollTo(0, 0); };
      if (!quiet) host.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    list();
  }

  /* ------------------------------------------------------------------ topic power pages */
  function visual(v) {
    if (!v || typeof v !== "object") return "";
    var t = v.type, h = "";
    if (t === "mindmap") {
      h = '<div class="khMMc">' + cl(v.centre) + '</div><div class="khMMb">' + arr(v.branches).map(function (b) { return "<div><b>" + cl(b && b.t) + "</b><ul>" + arr(b && b.leaves).map(function (l) { return "<li>" + cl(l) + "</li>"; }).join("") + "</ul></div>"; }).join("") + "</div>";
    } else if (t === "flow") {
      h = '<ol class="khFlow">' + arr(v.steps).map(function (s) { return "<li>" + cl(s) + "</li>"; }).join("") + "</ol>" + (v.cycle ? '<p class="small muted" style="margin:6px 0 0">↻ Then it goes back to step 1.</p>' : "");
    } else if (t === "compare") {
      h = table(v.cols, v.rows);
    } else if (t === "timeline") {
      h = '<ol class="khTL">' + arr(v.events).map(function (e) { e = pair(e); return "<li><b>" + cl(e[0]) + "</b><span>" + cl(e[1]) + "</span></li>"; }).join("") + "</ol>";
    } else if (t === "ladder") {
      h = '<ol class="khLad">' + arr(v.steps).map(function (s, i) { s = pair(s); return '<li style="--i:' + i + '"><b>' + cl(s[0]) + "</b> " + cl(s[1]) + "</li>"; }).join("") + "</ol>";
    } else {
      var rows = arr(v.steps || v.events || v.rows); h = rows.length ? '<ul class="khBul">' + rows.map(function (r) { return "<li>" + cl(Array.isArray(r) ? r.join(": ") : r) + "</li>"; }).join("") + "</ul>" : "";
    }
    return (v.title ? '<h3 style="margin:0 0 8px">' + cl(v.title) + "</h3>" : "") + h;
  }
  function secPower(body, X) {
    var chs = arr(X.d.power && X.d.power.chapters), p = X.p, cur = Math.min(Math.max(0, +p.seen.pw || 0), Math.max(0, chs.length - 1));
    if (!chs.length) { body.innerHTML = emptyBox("No power pages in this kit", "There is nothing to show here."); return; }
    function page(ci) {
      cur = ci; var c = chs[ci] || {}; p.seen.pw = ci; p.seen["c" + ci] = 1; p.last = dayNum(); saveP();
      var q = arr(c.quick).map(pair), sc = {}; q.forEach(function (x, k) { var v = p.seen["q" + ci + "_" + k]; if (v != null) sc[k] = v; });
      body.innerHTML = '<div class="stack"><div class="khBtns"><label class="khSr" for="khCh">Chapter</label><select id="khCh" class="khSel" style="flex:1 1 220px">' + chs.map(function (x, k) { return '<option value="' + k + '"' + (k === ci ? " selected" : "") + ">" + esc((x.n ? x.n + ". " : "") + plain(x.title)) + "</option>"; }).join("") + "</select>" +
        '<button class="btn sm" type="button" id="khPv"' + (ci ? "" : " disabled") + '>← Previous</button><button class="btn sm" type="button" id="khNx"' + (ci < chs.length - 1 ? "" : " disabled") + ">Next →</button></div>" +
        '<div class="card stack"><h3>' + cl((c.n ? c.n + ". " : "") + c.title) + "</h3>" + (arr(c.sixty).length ? '<div><div class="small muted" style="margin-bottom:6px">⏱ 60-second revision</div><ul class="khBul">' + arr(c.sixty).map(function (s) { return "<li>" + cl(s) + "</li>"; }).join("") + "</ul></div>" : "") + "</div>" +
        (c.hook && (c.hook.phrase || c.hook.means) ? '<div class="khHook"><b>' + cl(c.hook.phrase) + '</b><div class="small" style="margin-top:4px">' + cl(c.hook.means) + "</div></div>" : "") +
        (c.visual ? '<div class="card stack">' + visual(c.visual) + "</div>" : "") +
        (arr(c.favourites).length ? '<div class="card stack"><h3>Likely exam questions</h3><ul class="khBul">' + arr(c.favourites).map(function (s) { return "<li>" + cl(s) + "</li>"; }).join("") + "</ul></div>" : "") +
        (arr(c.traps).length ? '<div class="card stack"><h3>Traps to avoid</h3>' + arr(c.traps).map(function (t) { t = pair(t); return '<div class="khTrap"><span class="w">✗ ' + cl(t[0]) + '</span><span class="r">✓ ' + cl(t[1]) + "</span></div>"; }).join("") + "</div>" : "") +
        (q.length ? '<div class="card stack"><div class="khBtns"><h3 style="margin:0;flex:1 1 auto">Quick questions</h3><span class="pill" id="khScore" role="status" aria-live="polite"></span></div>' + q.map(function (x, k) {
          return '<div class="khBlock" data-kk="' + k + '"><div class="khPre"><b>' + (k + 1) + ". </b>" + cl(x[0]) + '</div><div class="khBtns"><button class="btn sm" type="button" data-show="' + k + '" aria-expanded="false">Show answer</button></div><div class="khAns" hidden id="khA' + k + '"><div class="khPre">' + cl(x[1]) + '</div><div class="khBtns" style="margin-top:8px"><button class="btn ok sm" type="button" data-r="1" data-kk="' + k + '">✓ I got it</button><button class="btn sm" type="button" data-r="0" data-kk="' + k + '">Not yet</button></div></div></div>'; }).join("") + "</div>" : "") + "</div>";
      $("#khCh", body).onchange = function () { page(+this.value); }; $("#khPv", body).onclick = function () { page(ci - 1); window.scrollTo(0, 0); }; $("#khNx", body).onclick = function () { page(ci + 1); window.scrollTo(0, 0); };
      function paintScore() { var got = 0, did = 0; q.forEach(function (x, k) { var v = p.seen["q" + ci + "_" + k]; if (v != null) { did++; got += v ? 1 : 0; } }); var s = $("#khScore", body); if (s) s.textContent = did ? got + " of " + q.length + " got it" : ""; }
      $$("[data-show]", body).forEach(function (b) { b.onclick = function () { var a = $("#khA" + b.getAttribute("data-show"), body); a.hidden = false; b.hidden = true; var f = $("[data-r]", a); if (f) f.focus(); }; });
      $$("[data-r]", body).forEach(function (b) {
        var k = b.getAttribute("data-kk"), v = p.seen["q" + ci + "_" + k];
        if (v != null) { var a = $("#khA" + k, body); a.hidden = false; var sb = $('[data-show="' + k + '"]', body); if (sb) sb.hidden = true; if ((v ? "1" : "0") === b.getAttribute("data-r")) b.classList.add("gold"); }
        b.onclick = function () { p.seen["q" + ci + "_" + k] = +b.getAttribute("data-r"); saveP(); $$('[data-r][data-kk="' + k + '"]', body).forEach(function (x) { x.classList.toggle("gold", x === b); }); paintScore(); };
      });
      paintScore();
    }
    page(cur);
  }

  /* ------------------------------------------------------------------ revision plan */
  function numbered(s) {
    var parts = String(s).split(/\s+(?=\d\.\s)/); if (parts.length >= 2 && /^1\.\s/.test(parts[0])) return '<ol class="khBul" style="margin-top:6px">' + parts.map(function (x) { return "<li>" + cl(x.replace(/^\d\.\s*/, "")) + "</li>"; }).join("") + "</ol>";
    return '<div class="khPre">' + cl(s) + "</div>";
  }
  function secPlan(body, X) {
    var sy = X.d.system || {}, p = X.p, tab = p.seen.ptab || "ican", TABS = [["ican", "✅ I can"], ["p30", "30 days"], ["p7", "7 days"], ["paper", "Paper plans"], ["grade", "Grade moves"], ["exam", "Exam day"], ["knovo", "Ask Knovo"]];
    function chk(k, text, tag) { var on = !!p.seen[k]; return '<label class="khChk' + (on ? " done" : "") + '"><input type="checkbox" data-t="' + esc(k) + '"' + (on ? " checked" : "") + '><span class="khPre">' + (tag ? "<b>" + cl(tag) + ":</b> " : "") + cl(text) + "</span></label>"; }
    function paint() {
      var h = '<div class="stack"><div class="khTabs" role="group" aria-label="Plan sections">' + TABS.map(function (t) { return '<button class="btn" type="button" data-tab="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + "</button>"; }).join("") + '</div><div id="khPlanBody" class="stack"></div>' + note(esc(PRACTICE)) + "</div>";
      body.innerHTML = h;
      $$("[data-tab]", body).forEach(function (b) { b.onclick = function () { tab = b.getAttribute("data-tab"); p.seen.ptab = tab; saveP(); paint(); }; });
      var host = $("#khPlanBody", body), o = "";
      if (tab === "ican") {
        var ic = arr(sy.ican); o = ic.length ? '<p style="margin:0">Tick each line when you can do it without your notes. Be honest: it shows you where to work.</p>' : "<p>No checklist in this kit.</p>";
        ic.forEach(function (c, ci) { var its = arr(c && c.items), n = its.filter(function (_, ii) { return p.seen["i_" + ci + "_" + ii]; }).length; o += '<div class="card stack"><div class="khBtns"><h3 style="margin:0;flex:1 1 auto" class="khPre">' + cl(c && c.chapter) + '</h3><span class="pill' + (n === its.length && n ? " ok" : "") + '" id="khIc' + ci + '">' + n + " / " + its.length + "</span></div>" + its.map(function (t, ii) { return chk("i_" + ci + "_" + ii, t); }).join("") + "</div>"; });
      } else if (tab === "p30" || tab === "p7") {
        var pl = arr(sy[tab === "p30" ? "plan30" : "plan7"]).map(pair); o = '<p style="margin:0">' + (tab === "p30" ? "A month of revision, in blocks of days. Tick a block when it is done." : "The last week before the exam, day by day.") + "</p>" + '<div class="card stack">' + pl.map(function (x, i) { return chk(tab + "_" + i, x[1], x[0]); }).join("") + "</div>";
      } else if (tab === "paper") {
        o = arr(sy.paperplan).map(function (pp) { return '<div class="card stack"><h3 class="khPre">' + cl(pp && pp.paper) + "</h3>" + (pp && pp.time ? '<span class="pill gold" style="justify-self:start">⏱ ' + cl(pp.time) + "</span>" : "") + '<ol class="khBul">' + arr(pp && pp.plan).map(function (s) { return "<li>" + cl(s) + "</li>"; }).join("") + "</ol></div>"; }).join("") || "<p>No paper plans in this kit.</p>";
      } else if (tab === "grade") {
        o = '<p style="margin:0">Small, clear moves that lift your grade.</p>' + arr(sy.grade_moves).map(pair).map(function (g) { return '<div class="card stack"><h3>' + cl(g[0]) + "</h3>" + numbered(g[1]) + "</div>"; }).join("");
      } else if (tab === "exam") {
        o = '<p style="margin:0">Pack and check these the day before.</p><div class="card stack">' + arr(sy.examday).map(function (t, i) { return chk("ex_" + i, t); }).join("") + "</div>";
      } else {
        var kp = arr(sy.knovo).map(str).filter(Boolean); o = '<p style="margin:0">Tap one to open Knovo with the question ready. Fill in anything in [brackets] before you send. Knovo may use some of your Knovo credits.</p><div class="stack" style="gap:8px">' + kp.map(function (t, i) { return '<button class="btn khAsk" type="button" data-kq="' + i + '">✦ ' + cl(t) + "</button>"; }).join("") + "</div>";
        host.innerHTML = o; $$("[data-kq]", host).forEach(function (b) { b.onclick = function () { if (EV.askKnovo) EV.askKnovo(kp[+b.getAttribute("data-kq")]); }; }); return;
      }
      host.innerHTML = o;
      $$("[data-t]", host).forEach(function (c) {
        c.onchange = function () {
          var k = c.getAttribute("data-t"); if (c.checked) p.seen[k] = 1; else delete p.seen[k]; p.last = dayNum(); saveP(); c.parentNode.classList.toggle("done", c.checked);
          var m = /^i_(\d+)_/.exec(k); if (m) { var its = arr(sy.ican[+m[1]] && sy.ican[+m[1]].items), n = its.filter(function (_, ii) { return p.seen["i_" + m[1] + "_" + ii]; }).length, pl = $("#khIc" + m[1], host); if (pl) { pl.textContent = n + " / " + its.length; pl.classList.toggle("ok", n === its.length); } }
        };
      });
    }
    paint();
  }

  /* ------------------------------------------------------------------ mini mock exams (player is EV.kitMock) */
  function secMock(body, X) {
    var fallback = arr(X.d.mock && X.d.mock.papers).map(function (pp, i) { return { index: i, title: str(pp.title), time: str(pp.time), marks: num(pp.marks), done: null }; });
    if (!EV.kitMock || !EV.kitMock.open) { body.innerHTML = emptyBox("Mini mock exams are coming soon", "They are not switched on yet. Your recall deck and decoded answers are ready now.", '<a class="btn sm" href="#kit-' + esc(X.key) + '">Kit home</a>'); return; }
    body.innerHTML = '<div class="empty" role="status"><b>Loading your mock exams…</b></div>';
    var pr; try { pr = Promise.resolve(EV.kitMock.list ? EV.kitMock.list(X.key) : fallback); } catch (e) { pr = Promise.resolve(fallback); }
    pr.then(function (l) { return Array.isArray(l) && l.length ? l : fallback; }, function () { return fallback; }).then(function (l) {
      if (!body.isConnected) return;
      body.innerHTML = '<div class="stack"><p style="margin:0">Sit a paper against the clock, then see your marks and the mark scheme. Practise under real conditions when you can.</p>' + l.map(function (m, k) {
        var idx = num(m.index != null ? m.index : k), dn = m.done;
        return '<div class="card khKit" style="grid-template-columns:minmax(0,1fr) auto"><div class="stack" style="gap:6px"><h3 class="khPre">' + cl(m.title) + '</h3><div class="row" style="gap:6px">' + (m.time ? '<span class="pill">⏱ ' + cl(m.time) + "</span>" : "") + (num(m.marks) ? '<span class="pill">' + num(m.marks) + " marks</span>" : "") + (dn ? '<span class="pill ok">Best ' + esc(dn.best != null ? dn.best : "") + (num(dn.attempts) ? " · " + plural(num(dn.attempts), "try", "tries") : "") + "</span>" : "") + '</div></div><button class="btn gold" type="button" data-p="' + idx + '">' + (dn ? "Try again" : "Start") + "</button></div>";
      }).join("") + note(esc(PRACTICE)) + "</div>";
      $$("[data-p]", body).forEach(function (b) { b.onclick = function () { EV.kitMock.open(X.key, +b.getAttribute("data-p")); }; });
    });
  }

  /* ------------------------------------------------------------------ entry points: Store button and dashboard card */
  EV.kitRow = function (rowHtml, file) {
    var key = String(file || "").replace(/^EduVerse_|\.pdf$/g, "");
    if (!key || !K.get(key) || !K.get(key).owned) return rowHtml;
    css();
    return String(rowHtml).replace('<div class="acts">', '<div class="acts"><a class="btn sm teal khStore" href="#kit-' + esc(key) + '">📘 Interactive kit</a>');
  };
  var origDash = V.dashboard;
  V.dashboard = function (el) {
    origDash.apply(this, arguments);
    try {
      if (!ST.profile || !el || el.querySelector("#khDash")) return;
      var mine = K.books(); if (!mine.length) return;
      css();
      var now = dayNum(), best = null, bd = -1;
      mine.forEach(function (b) { var p = K.prog(b.key), n = dueCount(p, now) * 1000 + (p.last || 0) % 1000; if (n > bd) { bd = n; best = b; } });
      var p = K.prog(best.key), due = dueCount(p, now), t = p.tot || {}, f = frac(p), fresh = t.cards ? Math.min(newLeft(p, now), Math.max(0, t.cards - f.cards)) : (Object.keys(p.cards).length ? 0 : NEWMAX);
      var anchors = el.querySelectorAll("#insDash,#sqDash,#coachCard,.dashTop"), anchor = anchors[anchors.length - 1]; if (!anchor) return;
      anchor.insertAdjacentHTML("afterend", '<section class="sect" id="khDash" style="padding-top:18px"><div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">📘 My revision kits</h3><span class="pill gold">' + plural(mine.length, "kit") + "</span></div>" +
        '<div class="khKit">' + ring(f.pct, true) + '<div class="stack" style="gap:4px"><b class="khPre">' + esc(best.title) + '</b><span class="small muted">' + (due ? plural(due, "recall card") + " due today" : fresh ? "Ready for " + plural(fresh, "new card") : "All caught up for today. Nice!") + "</span></div></div>" +
        '<div class="row" style="gap:8px"><a class="btn gold sm" id="khDashGo" href="#kit-' + esc(best.key) + '-recall">🃏 ' + (due ? "Practise now" : "Open recall deck") + '</a><a class="btn sm" id="khDashAll" href="#kit">' + (mine.length > 1 ? "All my kits" : "Open kit") + "</a></div></div></section>");
    } catch (e) { if (window.console) console.error(e); }
  };

  EV.kitHub = { dayNum: dayNum, gradeCard: gradeCard, todayQueue: todayQueue, weakList: weakList, recallDeck: recallDeck, gapOk: gapOk, altsOf: altsOf, lev: lev, frac: frac, totals: totals, pointMarks: pointMarks, visual: visual, table: table, numbered: numbered, INT: INT };
})();
