/* EduVerse · markphoto.js: "Mark my handwriting".
   Upgrades Knovo's "Mark my answer" mode (workspace). A student picks what is being marked (a flashcard question, or their own
   question with the marks available), adds 1 to 3 photos of the handwritten answer, and Knovo marks it against the mark scheme.
   Knovo is asked for JSON only; the reply is read carefully, checked and clamped before anything is shown.
   Nothing here is sent anywhere except through EV.knovoAsk (the same Knovo connection as every other message). */
(function () {
  "use strict";
  var EV = window.EV, LV = window.EVLive; if (!EV || !EV.knovoAsk || !EV.knovoRules) return;
  var ST = EV.ST, esc = EV.esc, $ = EV.$;
  var MAX_PHOTOS = 3, MAX_SIDE = 1600, QUALITY = 0.82, MAX_B64 = 1500000;

  var S = { src: 'card', ref: '', card: null, q: '', marks: 2, ownMarks: 4, scheme: '', files: [], busy: false, ctl: null, note: '', err: '', errHTML: '', result: null, host: null, conv: null };

  /* ---------------- the instructions Knovo gets for this job ---------------- */
  var MARK_RULES =
    'MODE: Handwriting marking. The student\'s handwritten answer is in the attached photo(s). You are a careful, fair marker who uses the mark scheme in the student\'s message. ' +
    'Reply with ONLY one JSON object and nothing else: no Markdown, no code fences, no words before or after it. Format: ' +
    '{"marks_awarded":number,"marks_total":number,"points":[{"point":"short name of the mark-scheme point","earned":true or false,"comment":"one short sentence"}],"advice":"one short sentence: the single change that would gain the most marks","unreadable":false}. ' +
    'Rules: marks_total is exactly the marks available. marks_awarded is a whole number or ends in .5 and is never above marks_total. Give a mark only for what you can really read in the photo; never invent or guess words. Use at most 12 points. ' +
    'If the photo is blank, too blurry, too dark, cut off or not an answer, reply {"marks_awarded":0,"marks_total":N,"points":[],"advice":"say kindly what to fix, for example a clearer photo","unreadable":true}. You are a helpful marker, not an examiner.';
  var baseRules = EV.knovoRules;
  EV.knovoRules = function (c, mode, split) {
    var out = baseRules.apply(EV, arguments);
    if (mode !== 'markjson') return out;
    var add = MARK_RULES + (c && c.lang && c.lang !== 'en' && EV.klangRule ? '\n' + EV.klangRule(c.lang, true) : '');
    if (split) return { system: add + '\n\n' + out.system, notes: out.notes };
    return add + '\n\n' + out;
  };

  /* ---------------- reading Knovo's reply ---------------- */
  /* every balanced {...} piece of the text, in order (quotes and escapes are respected) */
  function objects(text) {
    var out = [], i = 0;
    while (i < text.length) {
      var s = text.indexOf('{', i); if (s < 0) break;
      var depth = 0, inStr = false, esc1 = false, e = -1;
      for (var j = s; j < text.length; j++) {
        var ch = text.charAt(j);
        if (inStr) { if (esc1) esc1 = false; else if (ch === '\\') esc1 = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true; else if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 0) { e = j; break; } }
      }
      if (e < 0) break;
      out.push(text.slice(s, e + 1)); i = e + 1;
    }
    return out;
  }
  function tryParse(str) {
    str = EV.texJSON(str);
    try { return JSON.parse(str); } catch (e) {}
    var fixed = str.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/,\s*([}\]])/g, '$1').replace(/:\s*True\b/g, ': true').replace(/:\s*False\b/g, ': false');
    try { return JSON.parse(fixed); } catch (e) {}
    return null;
  }
  function extract(text) {
    text = String(text || '').replace(/^\uFEFF/, '').replace(/```[a-zA-Z]*/g, ' ');
    var list = objects(text);
    for (var i = 0; i < list.length; i++) {
      var o = tryParse(list[i]);
      if (o && typeof o === 'object' && !Array.isArray(o) && ('marks_awarded' in o || 'unreadable' in o || 'points' in o)) return o;
    }
    return null;
  }
  function toBool(v) { return v === true || /^(true|yes|y|1)$/i.test(String(v == null ? '' : v).trim()); }
  function num(v) { if (typeof v === 'number') return v; var m = /-?\d+(?:\.\d+)?/.exec(String(v == null ? '' : v)); return m ? parseFloat(m[0]) : NaN; }
  function clean(s, n) { return EV.readable(String(s == null ? '' : s)).replace(/[\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
  /* Checks and tidies Knovo's JSON. total = the marks the student said are available. Returns null if it cannot be trusted. */
  function validate(o, total) {
    if (!o || typeof o !== 'object') return null;
    var advice = clean(o.advice, 320);
    if (toBool(o.unreadable)) return { unreadable: true, advice: advice, awarded: 0, total: total, points: [] };
    var pts = (Array.isArray(o.points) ? o.points : []).map(function (p) {
      if (typeof p === 'string') return { point: clean(p, 200), earned: false, comment: '' };
      if (!p || typeof p !== 'object') return null;
      return { point: clean(p.point, 200), earned: toBool(p.earned), comment: clean(p.comment, 240) };
    }).filter(function (p) { return p && (p.point || p.comment); }).slice(0, 12);
    var a = num(o.marks_awarded);
    if (!isFinite(a)) { if (!pts.length) return null; a = pts.filter(function (p) { return p.earned; }).length; }
    a = Math.round(a * 2) / 2; a = Math.max(0, Math.min(total, a));
    return { unreadable: false, awarded: a, total: total, points: pts, advice: advice };
  }
  function parseMark(text, total) { return validate(extract(text), total); }

  /* ---------------- photos: shrink before sending ---------------- */
  function loadBitmap(file) {
    function viaImg() {
      return new Promise(function (ok, no) {
        var im = new Image(), u = URL.createObjectURL(file);
        im.onload = function () { URL.revokeObjectURL(u); ok({ src: im, w: im.naturalWidth, h: im.naturalHeight }); };
        im.onerror = function () { URL.revokeObjectURL(u); no(new Error('That photo could not be opened.')); };
        im.src = u;
      });
    }
    if (window.createImageBitmap) return createImageBitmap(file).then(function (bm) { return { src: bm, w: bm.width, h: bm.height, bm: bm }; }).catch(viaImg);
    return viaImg();
  }
  /* resolves {mime, data (base64), w, h, kb, thumb}: longest side 1600 px, JPEG quality 0.82 (lower only if the picture is still huge) */
  function compress(file) {
    if (!file || !(/^image\//.test(file.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || ''))) return Promise.reject(new Error('That file is not a photo.'));
    if (file.size > 30 * 1024 * 1024) return Promise.reject(new Error('That photo is too big. Please choose a smaller one.'));
    return loadBitmap(file).then(function (L) {
      var k = Math.min(1, MAX_SIDE / Math.max(L.w, L.h)), w = Math.max(1, Math.round(L.w * k)), h = Math.max(1, Math.round(L.h * k)), url = '';
      for (var round = 0; round < 6; round++) {
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(L.src, 0, 0, w, h);
        var q = QUALITY; url = cv.toDataURL('image/jpeg', q);
        while (url.length > MAX_B64 && q > 0.5) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
        if (url.length <= MAX_B64 || Math.max(w, h) < 800) break;
        w = Math.round(w * 0.8); h = Math.round(h * 0.8);
      }
      var tk = Math.min(1, 160 / Math.max(w, h)), tc = document.createElement('canvas'); tc.width = Math.max(1, Math.round(w * tk)); tc.height = Math.max(1, Math.round(h * tk));
      tc.getContext('2d').drawImage(L.src, 0, 0, tc.width, tc.height);
      if (L.bm && L.bm.close) L.bm.close();
      var data = url.slice(url.indexOf(',') + 1);
      return { mime: 'image/jpeg', data: data, w: w, h: h, kb: Math.round(data.length * 0.75 / 1024), thumb: tc.toDataURL('image/jpeg', 0.7), name: file.name || 'photo' };
    });
  }

  /* ---------------- helpers ---------------- */
  function subjects() { return (EV.SUBJ || []).filter(function (o) { return EV.cardsFor(o).length; }); }
  function pickCard(ref, avoidKey) {
    var o = EV.BYREF[ref]; if (!o) return null;
    var all = EV.cardsFor(o), good = all.filter(function (c) { return String(c.a || '').length >= 20; });
    var pool = (good.length ? good : all).filter(function (c) { return c.key !== avoidKey; });
    if (!pool.length) pool = good.length ? good : all;
    return pool[Math.floor(Math.random() * pool.length)] || null;
  }
  function defMarks(card) { var w = String(card && card.a || '').trim().split(/\s+/).length; return Math.max(1, Math.min(6, Math.round(w / 10))); }
  function hash(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function subjName(ref) { var o = ref && EV.BYREF[ref]; return o ? o.s.name + ' ' + o.s.code : ''; }
  function say(x) { return EV.textOk ? EV.textOk(x) : { ok: true, why: '' }; }
  function cost() {
    var C = (LV && LV.CREDIT_COSTS) || { chat: 1, image: 3 };
    return S.files.length * C.image + C.chat;
  }
  function costHTML() {
    var a = EV.allowance(), C = LV.CREDIT_COSTS, n = S.files.length;
    if (a.unlimited) return '<span>The owner account is not charged credits.</span>';
    var c = cost(), have = a.left, extra = a.topupLeft || 0;
    var t = 'This will use about <b>' + c + ' credit' + (c === 1 ? '' : 's') + '</b>: ' + C.chat + ' for the message' + (n ? ' and ' + C.image + ' for each photo (' + n + ' photo' + (n > 1 ? 's' : '') + ')' : '') + '.';
    if (have != null) t += ' You have ' + have + ' left' + (extra ? ' (plus ' + extra + ' extra)' : '') + '.';
    if (have != null && have + extra < c) t += ' <span style="color:var(--warn)">That may not be enough right now: use fewer photos, or wait for your credits to refill.</span>';
    return t;
  }
  function grade(a, t) { var p = t ? a / t : 0; return p >= 0.8 ? 'Excellent' : p >= 0.6 ? 'Good work' : p >= 0.4 ? 'Getting there' : 'Needs more work'; }

  /* ---------------- the screen ---------------- */
  var css = document.createElement('style');
  css.textContent =
    '.mpWrap{align-self:stretch;display:grid;gap:14px;padding:16px;border:1px solid var(--tealline);border-radius:18px;background:linear-gradient(170deg,rgba(47,224,205,.07),rgba(255,255,255,.02));min-width:0}' +
    '.mpWrap h3{font-size:1.2rem}.mpWrap h4{font-family:var(--body);font-size:.9rem;display:flex;align-items:center;gap:8px;margin:0 0 8px}' +
    '.mpN{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--teal);color:#031412;font-size:.78rem;font-weight:800;flex:none}' +
    '.mpWrap .btn,.mpWrap .btn.sm{min-height:44px}' +
    '.mpStep{display:grid;gap:8px;min-width:0}.mpWrap label{font-size:.78rem;color:var(--dim);font-weight:600}' +
    '.mpWrap select,.mpWrap textarea{width:100%;min-height:44px;background:var(--deck2);border:1px solid var(--rim2);border-radius:12px;padding:10px 12px;font-size:.9rem;color:var(--ivory)}' +
    '.mpWrap textarea{resize:vertical;line-height:1.45}.mpWrap select:focus,.mpWrap textarea:focus{border-color:var(--tealline);outline:none}' +
    '.mpSeg{display:flex;flex-wrap:wrap;gap:6px}.mpSeg button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--dim);font-weight:600;font-size:.85rem}' +
    '.mpSeg button[aria-pressed=true]{background:var(--tealsoft);border-color:var(--tealline);color:var(--teal)}' +
    '.mpRow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}@media(max-width:520px){.mpRow{grid-template-columns:minmax(0,1fr)}}' +
    '.mpQ{padding:12px 14px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim)}.mpQ p{margin:4px 0 0;font-size:.95rem}' +
    '.mpThumbs{display:flex;flex-wrap:wrap;gap:10px}.mpThumbs figure{position:relative;margin:0;width:96px;height:96px;border-radius:12px;overflow:hidden;border:1px solid var(--rim2);background:#000}' +
    '.mpThumbs img{width:100%;height:100%;object-fit:cover;display:block}.mpThumbs button{position:absolute;top:2px;right:2px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:1.2rem;line-height:1}' +
    '.mpAct{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.mpWrap .small{font-size:.78rem}' +
    '.mpCost{padding:10px 12px;border-radius:12px;background:var(--goldsoft);border:1px solid var(--goldline);font-size:.82rem;line-height:1.5}' +
    '.mpErr{padding:10px 12px;border-radius:12px;background:var(--badsoft);border:1px solid rgba(255,107,107,.35);font-size:.85rem}' +
    '.mpNote{font-size:.82rem;color:var(--dim);min-height:1.2em}' +
    '.mpSpin{display:inline-block;width:14px;height:14px;border:2px solid var(--tealline);border-top-color:var(--teal);border-radius:50%;animation:mpSp .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes mpSp{to{transform:rotate(360deg)}}' +
    '@media(prefers-reduced-motion:reduce){.mpSpin{animation:none}}' +
    '.mpCard{display:grid;gap:14px}.mpScore{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.mpScore b{font-family:var(--display);font-size:3.4rem;line-height:1;font-weight:800}' +
    '.mpScore span{font-size:1.3rem;color:var(--dim)}.mpScore em{font-style:normal;font-weight:700;font-size:.9rem;padding:4px 12px;border-radius:999px;border:1px solid var(--rim2)}' +
    '.mpBar{height:8px;border-radius:99px;background:var(--rim);overflow:hidden}.mpBar i{display:block;height:100%;border-radius:99px}' +
    '.mpPts{list-style:none;margin:0;padding:0;display:grid;gap:8px}.mpPts li{display:grid;grid-template-columns:30px minmax(0,1fr);gap:10px;align-items:start;padding:10px 12px;border-radius:12px;background:var(--deck2);border:1px solid var(--rim)}' +
    '.mpMk{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-weight:800;font-size:.95rem}.mpMk.y{background:var(--oksoft);color:var(--ok);border:1px solid var(--ok)}.mpMk.n{background:var(--badsoft);color:var(--bad);border:1px solid var(--bad)}' +
    '.mpPts b{font-size:.9rem;display:block;overflow-wrap:anywhere}.mpPts small{display:block;color:var(--dim);font-size:.8rem;line-height:1.45;margin-top:2px;overflow-wrap:anywhere}' +
    '.mpAdv{padding:12px 14px;border-radius:12px;background:var(--tealsoft);border:1px solid var(--tealline);font-size:.9rem;overflow-wrap:anywhere}' +
    '.mpHist{font-size:.82rem}.mpHist summary{cursor:pointer;min-height:40px;display:flex;align-items:center;color:var(--dim)}.mpHist ul{margin:4px 0 0;padding:0;list-style:none;display:grid;gap:4px}.mpHist li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--rim)}' +
    '.mpHist li span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}';
  document.head.appendChild(css);

  function subjOptions(sel, blank) {
    return (blank ? '<option value="">Not sure / any subject</option>' : '') + subjects().map(function (o) { return '<option value="' + esc(o.ref) + '"' + (o.ref === sel ? ' selected' : '') + '>' + esc(o.s.name + ' ' + o.s.code) + '</option>'; }).join('');
  }
  function marksOptions(sel) { var h = ''; for (var i = 1; i <= 12; i++) h += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + i + (i === 1 ? ' mark' : ' marks') + '</option>'; return h; }

  function formHTML() {
    var d = S.busy ? ' disabled' : '', card = S.src === 'card';
    var h = '<div><h3 id="mpT">Mark my handwriting</h3><p class="small muted" style="margin-top:4px">Write your answer on paper, take a clear photo, and Knovo marks it. Three quick steps. Prefer typing? Paste the question and your answer in the message box below and press Send.</p></div>';
    h += '<section class="mpStep"><h4><span class="mpN">1</span> What should Knovo mark?</h4><div class="mpSeg" role="group" aria-label="What to mark">' +
      '<button type="button" data-mp-src="card" aria-pressed="' + card + '"' + d + '>A flashcard question</button><button type="button" data-mp-src="type" aria-pressed="' + !card + '"' + d + '>My own question</button></div>';
    if (card) {
      h += '<label for="mpSub">Subject</label><select id="mpSub"' + d + '>' + subjOptions(S.ref, false) + '</select>';
      h += '<div class="mpQ"><span class="eyebrow">Question</span><p id="mpQ">' + (S.card ? esc(S.card.q) : 'This subject has no flashcards yet.') + '</p></div>';
      h += '<div class="mpAct"><button class="btn sm" type="button" data-mp-next' + d + '>Another question</button><span class="small muted">The flashcard\'s model answer is used as the mark scheme.</span></div>';
      h += '<div><label for="mpMk">Marks available</label><select id="mpMk"' + d + '>' + marksOptions(S.marks) + '</select></div>';
    } else {
      h += '<label for="mpTq">Question</label><textarea id="mpTq" rows="3" maxlength="1500" placeholder="Type or paste the question"' + d + '>' + esc(S.q) + '</textarea>';
      h += '<div class="mpRow"><div><label for="mpMk">Marks available</label><select id="mpMk"' + d + '>' + marksOptions(S.ownMarks) + '</select></div><div><label for="mpSub">Subject (helps Knovo)</label><select id="mpSub"' + d + '>' + subjOptions(S.ref, true) + '</select></div></div>';
      h += '<label for="mpTs">Mark scheme (optional)</label><textarea id="mpTs" rows="3" maxlength="2500" placeholder="Paste the mark scheme if you have it. If not, Knovo uses the syllabus."' + d + '>' + esc(S.scheme) + '</textarea>';
    }
    h += '</section>';
    h += '<section class="mpStep"><h4><span class="mpN">2</span> Add 1 to ' + MAX_PHOTOS + ' photos of your answer</h4>';
    if (S.files.length) h += '<div class="mpThumbs">' + S.files.map(function (f, i) { return '<figure><img src="' + f.thumb + '" alt="Photo ' + (i + 1) + ' of your answer"><button type="button" data-mp-rm="' + i + '" aria-label="Remove photo ' + (i + 1) + '"' + d + '>×</button></figure>'; }).join('') + '</div>';
    var full = S.files.length >= MAX_PHOTOS;
    h += '<div class="mpAct"><button class="btn" type="button" data-mp-take' + (full || S.busy ? ' disabled' : '') + '>📷 Take a photo</button><button class="btn" type="button" data-mp-pick' + (full || S.busy ? ' disabled' : '') + '>🖼 Choose photos</button><span class="small muted">' + S.files.length + ' of ' + MAX_PHOTOS + '</span></div>' +
      '<input type="file" id="mpCam" accept="image/*" capture="environment" hidden><input type="file" id="mpGal" accept="image/*" multiple hidden>' +
      '<p class="small muted">Tips: dark pen on plain paper, good light, hold the phone flat, and keep the whole answer in the picture.</p></section>';
    h += '<section class="mpStep"><h4><span class="mpN">3</span> Mark it</h4><div class="mpCost" id="mpCost">' + costHTML() + '</div>' +
      '<div class="mpAct"><button class="btn gold" type="button" data-mp-go' + d + '>Mark it</button>' + (S.busy ? '<button class="btn ghost" type="button" data-mp-stop>Stop</button>' : '') + '</div>' +
      '<div class="mpNote" id="mpNote" role="status" aria-live="polite">' + (S.busy ? '<span class="mpSpin" aria-hidden="true"></span>Knovo is reading your handwriting. This can take up to a minute.' : esc(S.note)) + '</div>' +
      (S.err || S.errHTML ? '<div class="mpErr" role="alert">' + (S.errHTML || esc(S.err)) + '</div>' : '') + '</section>';
    var log = ST.markLog || [];
    if (log.length) h += '<details class="mpHist"><summary>Your recent marking (' + log.length + ')</summary><ul>' + log.slice(0, 6).map(function (m) {
      return '<li><span>' + esc(m.s ? m.s + ' · ' : '') + esc(m.q) + '</span><b>' + m.got + ' / ' + m.total + '</b></li>'; }).join('') + '</ul></details>';
    return h;
  }
  function resultHTML() {
    var r = S.result, h = '<div class="mpCard"><h3 id="mpT" tabindex="-1">Your marks</h3>';
    if (r.unreadable) {
      h += '<div class="mpAdv"><b>Knovo could not read this writing well enough to mark it.</b><br>No marks were given, and nothing was saved to your Mistakes notebook.' + (r.advice ? '<br>' + esc(r.advice) : '<br>Try again with a clearer, brighter photo that shows the whole answer.') + '</div>' +
        '<div class="mpAct"><button class="btn gold" type="button" data-mp-again>Try again with new photos</button></div>';
      return h + '</div>';
    }
    var pct = r.total ? Math.round(100 * r.awarded / r.total) : 0, col = pct >= 70 ? 'var(--ok)' : pct >= 50 ? 'var(--gold)' : 'var(--bad)';
    h += '<div class="mpScore" aria-label="You scored ' + r.awarded + ' out of ' + r.total + '"><b style="color:' + col + '">' + r.awarded + '</b><span>/ ' + r.total + '</span><em style="color:' + col + ';border-color:' + col + '">' + grade(r.awarded, r.total) + '</em></div>' +
      '<div class="mpBar" aria-hidden="true"><i style="width:' + pct + '%;background:' + col + '"></i></div>';
    if (r.points.length) h += '<ul class="mpPts">' + r.points.map(function (p) {
      return '<li><span class="mpMk ' + (p.earned ? 'y' : 'n') + '" role="img" aria-label="' + (p.earned ? 'Mark earned' : 'Mark not earned') + '">' + (p.earned ? '✓' : '✗') + '</span><div><b>' + esc(p.point || (p.earned ? 'Point earned' : 'Point missed')) + '</b>' + (p.comment ? '<small>' + esc(p.comment) + '</small>' : '') + '</div></li>'; }).join('') + '</ul>';
    if (r.advice) h += '<div class="mpAdv"><b>Next step:</b> ' + esc(r.advice) + '</div>';
    if (r.saved) h += '<p class="small" style="color:var(--warn)">Saved to your Mistakes notebook so you can try it again.</p>';
    if (r.model) h += '<details class="mpHist"><summary>Show the model answer</summary><p style="padding:4px 0;font-size:.88rem">' + esc(r.model) + '</p></details>';
    h += '<p class="small muted">Knovo is a helpful marker, not an examiner. Marks are a guide.</p>' +
      '<div class="mpAct"><button class="btn teal" type="button" data-mp-explain>Ask Knovo to explain</button><button class="btn" type="button" data-mp-again>Mark another</button></div></div>';
    return h;
  }
  function draw() {
    var host = S.host; if (!host || !host.isConnected) return;
    var keep = document.activeElement && host.contains(document.activeElement) ? document.activeElement.id || '' : '';
    host.innerHTML = S.result ? resultHTML() : formHTML();
    if (keep) { var el = host.querySelector('#' + keep); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch (e) {} }
  }
  function status(msg) { S.note = msg || ''; var n = S.host && S.host.querySelector('#mpNote'); if (n && !S.busy) n.textContent = S.note; }

  /* ---------------- doing things ---------------- */
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []); if (!files.length) return;
    S.err = ''; S.errHTML = '';
    var room = MAX_PHOTOS - S.files.length;
    if (room <= 0) { S.err = 'You can add up to ' + MAX_PHOTOS + ' photos. Remove one first.'; draw(); return; }
    var skipped = files.length > room; files = files.slice(0, room);
    status('Getting your photo' + (files.length > 1 ? 's' : '') + ' ready…');
    var chain = Promise.resolve(), bad = [];
    files.forEach(function (f) { chain = chain.then(function () { return compress(f).then(function (c) { S.files.push(c); }, function (e) { bad.push(e && e.message || 'A photo could not be used.'); }); }); });
    chain.then(function () {
      S.note = ''; if (bad.length) S.err = bad[0]; else if (skipped) S.note = 'Only the first ' + MAX_PHOTOS + ' photos were kept.';
      draw();
    });
  }
  function nextCard() { S.card = pickCard(S.ref, S.card && S.card.key); S.marks = defMarks(S.card); }
  /* a flashcard's marks come from its answer; the student's own question keeps what the student chose */
  function total() { return S.src === 'card' ? S.marks : S.ownMarks; }
  function prompt() {
    var o = S.ref ? EV.BYREF[S.ref] : null, card = S.src === 'card';
    var q = card ? S.card.q : S.q, scheme = card ? S.card.a : S.scheme;
    var t = 'Please mark my handwritten answer (in the attached photo' + (S.files.length > 1 ? 's, in order' : '') + ').\n';
    if (o) t += 'Subject: ' + o.s.name + ' ' + o.s.code + ' (' + o.s.board + ').\n';
    t += 'Question: ' + q.slice(0, 1500) + '\nMarks available: ' + total() + '\n';
    t += scheme ? (card ? 'Model answer (use it as the mark scheme):\n' : 'Mark scheme:\n') + scheme.slice(0, 2500) + '\n' : 'No mark scheme was given: mark it the way a careful examiner would for this syllabus.\n';
    return t + 'Reply with the JSON object only.';
  }
  function fail(e) {
    S.busy = false; S.ctl = null;
    var c = e && e.code;
    if (c === 'cancelled') { S.note = 'Stopped. Nothing was marked.'; S.err = ''; S.errHTML = ''; draw(); return; }
    if (c === 'banned') { EV.banMsg = LV.banText(''); ST.profile = null; EV.save(); if (EV.paintProfile) EV.paintProfile(); EV.render(); return; }
    if (c === 'auth') { if (EV.syncProfile) EV.syncProfile(); if (EV.paintProfile) EV.paintProfile(); S.errHTML = 'Your session has expired. <a href="#signin" data-close-sheet>Sign in again</a> to keep using Knovo.'; draw(); return; }
    S.err = EV.knovoErr(e); S.errHTML = '';
    if (c === 'limit') S.errHTML = esc(S.err) + ' <button class="btn sm teal" type="button" data-plans>See plans</button>';
    draw();
  }
  function go() {
    if (S.busy) return;
    S.err = ''; S.errHTML = ''; S.note = '';
    if (!ST.profile) { S.errHTML = 'Please <a href="#signin">sign in</a> to use Knovo.'; return draw(); }
    var card = S.src === 'card';
    if (card && !S.card) { S.err = 'Pick a subject that has flashcards first.'; return draw(); }
    if (!card) {
      if (S.q.trim().length < 5) { S.err = 'Type or paste the question first.'; return draw(); }
      var a = say(S.q), b = say(S.scheme);
      if (!a.ok || !b.ok) { S.err = (a.ok ? b.why : a.why) || 'Please check the words you typed and keep them kind and school-safe.'; return draw(); }
    }
    if (!S.files.length) { S.err = 'Add at least one photo of your handwritten answer first.'; return draw(); }
    var wait = LV.chatBlockedFor();
    if (wait) { S.err = EV.knovoErr({ code: 'limit', msLeft: wait }); S.errHTML = esc(S.err) + ' <button class="btn sm teal" type="button" data-plans>See plans</button>'; return draw(); }
    var snap = { src: S.src, ref: S.ref, q: card ? S.card.q : S.q.trim(), model: card ? S.card.a : S.scheme.trim(), key: card ? S.card.key : '', total: total() };
    S.busy = true; S.ctl = new AbortController(); draw();
    var imgs = S.files.map(function (f) { return { mime: f.mime, data: f.data }; });
    EV.knovoAsk([{ role: 'user', content: prompt() }], { mode: 'markjson', ctx: { label: 'Marking handwriting', ref: null, topic: null, extra: '', lang: EV.klang ? EV.klang() : 'en' }, signal: S.ctl.signal, images: imgs })
      .then(function (r) {
        S.busy = false; S.ctl = null;
        var res = parseMark(r.text, snap.total);
        if (!res) { S.err = 'Knovo\'s marking could not be understood this time, so no marks were recorded. Please try again. This try may have used credits.'; return draw(); }
        if (!res.unreadable) finish(res, snap);
        res.q = snap.q;
        S.result = res; S.snap = snap; draw();
        var h = S.host && S.host.querySelector('#mpT'); if (h) try { h.focus({ preventScroll: false }); } catch (e) {}
      }, fail);
  }
  function finish(res, snap) {
    res.model = snap.model; res.ref = snap.ref;
    if (res.awarded * 2 < res.total) {
      var id = snap.key || ('mp:' + hash(snap.q));
      try { EV.attempt({ id: id, ref: snap.ref, q: snap.q, a: snap.model || '', src: 'Handwriting marking' }, false); res.saved = true; } catch (e) {}
    }
    var log = ST.markLog || (ST.markLog = []);
    log.unshift({ t: Date.now(), q: snap.q.slice(0, 120), s: subjName(snap.ref), ref: snap.ref, got: res.awarded, total: res.total, src: snap.src });
    ST.markLog = log.slice(0, 30); EV.save();
  }
  function explain() {
    var r = S.result; if (!r) return;
    var missed = r.points.filter(function (p) { return !p.earned; }).map(function (p) { return '- ' + p.point; }).join('\n');
    var txt = 'Please explain how to get full marks on this question and what I missed.\n\nQuestion (' + r.total + ' marks): ' + r.q + '\nMy mark: ' + r.awarded + ' / ' + r.total + (missed ? '\nPoints I missed:\n' + missed : '') + (r.model ? '\nModel answer: ' + r.model.slice(0, 600) : '');
    var cv = EV.wsConv, m0 = cv && cv.mode;
    if (cv) cv.mode = 'chat'; /* answer it as a normal explanation, not as another marking job */
    EV.askKnovo(txt, 'Handwriting marking result');
    if (cv) setTimeout(function () { cv.mode = m0; }, 0);
  }
  function again() { S.result = null; S.files = []; S.err = ''; S.errHTML = ''; S.note = ''; if (S.src === 'card') nextCard(); else { S.q = ''; S.scheme = ''; } draw(); var b = S.host && S.host.querySelector('[data-mp-src]'); if (b) try { b.focus(); } catch (e) {} }

  function onClick(e) {
    var t;
    if ((t = e.target.closest('[data-mp-src]'))) { S.src = t.dataset.mpSrc; S.err = ''; S.errHTML = ''; if (S.src === 'card' && !S.card) { if (!S.ref) S.ref = (subjects()[0] || {}).ref || ''; nextCard(); } draw(); return; }
    if (e.target.closest('[data-mp-next]')) { nextCard(); draw(); return; }
    if ((t = e.target.closest('[data-mp-rm]'))) { S.files.splice(+t.dataset.mpRm, 1); draw(); return; }
    if (e.target.closest('[data-mp-take]')) { var c = S.host.querySelector('#mpCam'); if (c) c.click(); return; }
    if (e.target.closest('[data-mp-pick]')) { var g = S.host.querySelector('#mpGal'); if (g) g.click(); return; }
    if (e.target.closest('[data-mp-go]')) { go(); return; }
    if (e.target.closest('[data-mp-stop]')) { if (S.ctl) S.ctl.abort(); return; }
    if (e.target.closest('[data-mp-again]')) { again(); return; }
    if (e.target.closest('[data-mp-explain]')) { explain(); return; }
  }
  function onChange(e) {
    var t = e.target;
    if (t.id === 'mpSub') { S.ref = t.value; if (S.src === 'card') { nextCard(); draw(); } return; }
    if (t.id === 'mpMk') { S[S.src === 'card' ? 'marks' : 'ownMarks'] = +t.value || 1; var c = S.host.querySelector('#mpCost'); if (c) c.innerHTML = costHTML(); return; }
    if (t.id === 'mpCam' || t.id === 'mpGal') { var fl = t.files; addFiles(fl); try { t.value = ''; } catch (x) {} }
  }
  function onInput(e) { var t = e.target; if (t.id === 'mpTq') S.q = t.value; else if (t.id === 'mpTs') S.scheme = t.value; }

  /* called by the Knovo workspace when "Mark my answer" is open on an empty chat */
  function mount(log, conv) {
    S.conv = conv;
    if (!S.ref) S.ref = (conv && conv.ctx && conv.ctx.ref && EV.BYREF[conv.ctx.ref] && EV.cardsFor(EV.BYREF[conv.ctx.ref]).length ? conv.ctx.ref : '') || (subjects()[0] || {}).ref || '';
    if (S.src === 'card' && !S.card) nextCard();
    if (conv && !conv.turns.length) log.innerHTML = ''; /* the guided panel replaces the plain greeting on an empty chat */
    var host = document.createElement('div'); host.className = 'mpWrap'; host.setAttribute('aria-labelledby', 'mpT'); host.setAttribute('role', 'region');
    host.addEventListener('click', onClick); host.addEventListener('change', onChange); host.addEventListener('input', onInput);
    log.appendChild(host); S.host = host; draw();
  }
  EV.markMount = mount;
  /* The workspace only draws the panel on an empty chat. A student who already has a saved chat open and taps "Mark my answer"
     should still get it: add it at the end of the chat, and take it away again when another mode is chosen. */
  var V = EV.views, drawKnovo = V && V.knovo;
  if (drawKnovo) V.knovo = function (el) {
    var r = drawKnovo.apply(this, arguments);
    try {
      var log = el.querySelector('#klog'), modes = el.querySelector('#kModes'), conv = EV.wsConv;
      if (log && modes && conv) {
        var sync = function (scroll) {
          var have = log.querySelector('.mpWrap');
          if (conv.mode === 'mark') { if (!have) { mount(log, conv); if (scroll) { var h = log.querySelector('.mpWrap'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'nearest' }); } } }
          else if (have) { have.remove(); if (S.host === have) S.host = null; }
        };
        modes.addEventListener('click', function () { sync(true); });
        sync(false);
      }
    } catch (e) {}
    return r;
  };
  EV.markPhoto = { mount: mount, parse: parseMark, extract: extract, validate: validate, compress: compress, state: function () { return S; }, cost: cost, rules: MARK_RULES };
})();
