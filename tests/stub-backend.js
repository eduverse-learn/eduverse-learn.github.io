/* In-page stand-in for the database functions of server-changes/user-tests.sql (for the browser tests only).
   Call window.__installStub() after the site has loaded. It replaces EVLive.rpc. The real SQL is tested in tests/user-tests-sql-test.py. */
window.__installStub = function (opt) {
  opt = opt || {};
  var S = window.__S = { me: "u1", admin: !!opt.admin, items: [], plays: {}, reports: [], calls: [], missing: false, failSave: null, seq: 1 };
  function hex(n) { var s = ""; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16); return s; }
  function uuid() { return hex(8) + "-" + hex(4) + "-4" + hex(3) + "-a" + hex(3) + "-" + hex(12); }
  var NAMES = { u1: "Ayesha", u2: "Bilal", u3: "Sara", u4: "Omar", u5: "Zain" };
  function mk(owner, kind, title, subject, level, vis, plays, body, extra) {
    var t = { id: uuid(), owner: owner, kind: kind, title: title, subject: subject, level: level, description: "About " + title, time_limit: 0, lang: "", visibility: vis, token: hex(32), status: "live", body: body, plays: plays || 0, created_at: new Date(Date.now() - (S.seq++) * 3600e3).toISOString(), updated_at: new Date().toISOString() };
    for (var k in extra || {}) t[k] = extra[k]; S.items.push(t); return t;
  }
  var cards = { c: [1, 2, 3, 4].map(function (i) { return { q: "Front " + i, a: "Back " + i }; }) };
  var mcq = { q: [1, 2, 3].map(function (i) { return { q: "Seed question " + i + "?", o: ["One", "Two", "Three", "Four"], c: i % 4, e: "Because " + i } ; }) };
  for (var i = 0; i < 24; i++) mk("u2", i % 3 === 0 ? "cards" : "mcq", "Seed item " + (i < 9 ? "0" : "") + (i + 1), i % 2 ? "Physics" : "Chemistry", i % 4 === 0 ? "A Level" : "IGCSE", "public", i, i % 3 === 0 ? cards : mcq);
  S.priv = mk("u2", "mcq", "Bilal private quiz", "Biology", "IGCSE", "private", 0, mcq);
  S.sheet = mk("u3", "sheet", "Sara forces sheet", "Physics", "O Level", "public", 2, { s: [{ h: "Speed", t: "speed = distance / time\n- units are m/s\n- average speed" }, { h: "", t: "Second block of text" }] });
  S.written = mk("u3", "written", "Sara written test", "Biology", "O Level", "public", 1, { q: [{ q: "State the function of the mitochondria.", a: "Mitochondria release energy from glucose by aerobic respiration.", m: 2, k: ["release energy", "respiration"] }] });
  S.bad = mk("u4", "cards", "Reported cards", "Other", "Other", "public", 0, cards);
  S.reports = [{ test: S.bad.id, by: "x1", reason: "Spam", note: "looks like an advert" }, { test: S.bad.id, by: "x2", reason: "Inappropriate", note: "" }];
  function find(key) {
    key = String(key || "");
    var t = S.items.filter(function (x) { return x.id === key; })[0];
    if (t) { if (t.owner !== S.me && t.visibility !== "public") return null; return t; }
    return S.items.filter(function (x) { return x.token === key; })[0] || null;
  }
  function need(x, label) { var r = EV.textOk(x); if (!r.ok) throw new Error("Your " + label + " has something that is not allowed on EduVerse. Please change it."); }
  function summary(t) { return { id: t.id, kind: t.kind, title: t.title, subject: t.subject, level: t.level, description: t.description, visibility: t.visibility, token: t.token, status: t.status, plays: t.plays, updated_at: t.updated_at, n: (t.body.q || t.body.c || t.body.s).length, time_limit: t.time_limit, created_at: t.created_at, by: NAMES[t.owner] }; }
  var impl = {
    eduverse_test_save: function (b) {
      var p = b.p; S.calls.push(["save", p]); if (S.failSave) throw new Error(S.failSave);
      if (!p.title || p.title.length < 3) throw new Error("Give it a title (3 to 80 letters).");
      need(p.title, "title"); need(p.description || "", "description");
      var body = p.body, items = body.q || body.c || body.s, lim = { mcq: [3, 40], written: [1, 20], cards: [4, 100], sheet: [1, 12] }[p.kind];
      if (!lim || items.length < lim[0] || items.length > lim[1]) throw new Error("Wrong number of items.");
      items.forEach(function (x, i) { need(JSON.stringify(x), "question " + (i + 1)); });
      var t;
      if (p.id) { t = S.items.filter(function (x) { return x.id === p.id && x.owner === S.me; })[0]; if (!t) throw new Error("You can only change your own tests and sheets."); }
      else { t = mk(S.me, p.kind, "", "", "", "private", 0, body); }
      t.title = p.title; t.subject = p.subject; t.level = p.level; t.description = p.description || ""; t.lang = p.lang || ""; t.time_limit = p.time_limit || 0; t.visibility = p.visibility; t.body = body; t.updated_at = new Date().toISOString();
      return { id: t.id, token: t.token, visibility: t.visibility, status: t.status };
    },
    eduverse_my_tests: function () { return S.items.filter(function (t) { return t.owner === S.me; }).sort(function (a, b) { return b.updated_at < a.updated_at ? -1 : 1; }).map(summary); },
    eduverse_test_get: function (b) {
      var t = find(b.p_key); if (!t) return null;
      if (t.status === "hidden" && t.owner !== S.me && !S.admin) return { hidden: true, id: t.id };
      var o = summary(t); o.body = t.body; o.mine = t.owner === S.me; o.token = o.mine ? t.token : null; o.lang = t.lang;
      o.reported = S.reports.some(function (r) { return r.test === t.id && r.by === S.me; }); return o;
    },
    eduverse_test_delete: function (b) { var n = S.items.length; S.items = S.items.filter(function (t) { return !(t.id === b.p_id && t.owner === S.me); }); return S.items.length < n; },
    eduverse_test_set_visibility: function (b) { var t = S.items.filter(function (x) { return x.id === b.p_id && x.owner === S.me; })[0]; if (!t) throw new Error("You can only change your own tests and sheets."); t.visibility = b.p_vis; return b.p_vis; },
    eduverse_test_new_token: function (b) { var t = S.items.filter(function (x) { return x.id === b.p_id && x.owner === S.me; })[0]; t.token = hex(32); return t.token; },
    eduverse_test_list_public: function (b) {
      var q = (b.p_q || "").toLowerCase(), l = S.items.filter(function (t) { return t.visibility === "public" && t.status === "live" && (!q || (t.title + " " + t.description + " " + t.subject).toLowerCase().indexOf(q) >= 0) && (!b.p_subject || t.subject === b.p_subject) && (!b.p_level || t.level === b.p_level) && (!b.p_kind || t.kind === b.p_kind); });
      l.sort(function (a, c) { return b.p_sort === "plays" && c.plays !== a.plays ? c.plays - a.plays : (a.created_at < c.created_at ? 1 : -1); });
      var pg = Math.max(1, b.p_page || 1); return { total: l.length, page: pg, per: 20, items: l.slice((pg - 1) * 20, pg * 20).map(summary) };
    },
    eduverse_test_play: function (b) { var t = find(b.p_key); if (!t || t.owner === S.me || t.status !== "live") return false; var k = t.id + S.me; if (S.plays[k]) return false; S.plays[k] = 1; t.plays++; S.calls.push(["play", b]); return true; },
    eduverse_test_report: function (b) {
      var t = find(b.p_key); if (!t) throw new Error("That item could not be found."); if (t.owner === S.me) throw new Error("This one is yours. You can delete it instead.");
      need(b.p_note || "", "note"); S.calls.push(["report", b]);
      if (!S.reports.some(function (r) { return r.test === t.id && r.by === S.me; })) S.reports.push({ test: t.id, by: S.me, reason: b.p_reason, note: b.p_note });
      var n = S.reports.filter(function (r) { return r.test === t.id; }).length; if (n >= 3) t.status = "hidden";
      return { ok: true, hidden: t.status === "hidden" };
    },
    eduverse_test_review_list: function () {
      if (!S.admin) throw new Error("Owner only");
      return S.items.filter(function (t) { return t.status === "hidden" || S.reports.some(function (r) { return r.test === t.id; }); }).map(function (t) { var o = summary(t); o.body = t.body; o.reports = S.reports.filter(function (r) { return r.test === t.id; }).length; o.reasons = S.reports.filter(function (r) { return r.test === t.id; }).map(function (r) { return { reason: r.reason, note: r.note }; }); return o; });
    },
    eduverse_test_review_set: function (b) { if (!S.admin) throw new Error("Owner only"); if (b.p_action === "delete") S.items = S.items.filter(function (t) { return t.id !== b.p_id; }); else { var t = S.items.filter(function (x) { return x.id === b.p_id; })[0]; t.status = "live"; S.reports = S.reports.filter(function (r) { return r.test !== b.p_id; }); } return b.p_action; }
  };
  EVLive.rpc = function (name, body) {
    return new Promise(function (res, rej) {
      setTimeout(function () {
        try {
          if (S.missing && /test/.test(name)) { var e0 = new Error("Could not find the function"); e0.status = 404; e0.code = "PGRST202"; return rej(e0); }
          if (!impl[name]) return res(null);
          var out = impl[name](body || {}); res(JSON.parse(JSON.stringify(out === undefined ? null : out)));
        } catch (e) { var er = new Error(e.message); er.status = 400; rej(er); }
      }, 8);
    });
  };
  EVLive.checkOwner = function () { return Promise.resolve(S.admin); };
  EVLive.isOwner = function () { return S.admin; };
  return S;
};
