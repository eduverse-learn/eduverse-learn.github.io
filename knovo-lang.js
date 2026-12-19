/* EduVerse · knovo-lang.js: Knovo can answer in English, Urdu or Roman Urdu.
   - the choice lives in EV.ST.klang ('en' by default, 'ur', 'rur') and is shown in the Knovo workspace and the Knovo side sheet
   - the language rule is added to Knovo's instructions by wrapping EV.knovoRules (core.js is not changed for this)
   - an answer written in Urdu is drawn right-to-left, with English words, formulas and numbers kept in their own left-to-right pieces
   - under each Knovo answer, small buttons ask Knovo to explain that same answer again in another language (costs a normal credit)
   The only Urdu words in the interface are the two labels  اردو  and  اردو میں. Everything else is English. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.ST || !EV.knovoRules) return;
  var ST = EV.ST, esc = EV.esc, $ = EV.$;
  var NAMES = { en: 'English', ur: 'اردو', rur: 'Roman Urdu' };
  var NAMES_IN_ENGLISH = { en: 'English', ur: 'Urdu', rur: 'Roman Urdu' };

  function lang() { return ST.klang === 'ur' || ST.klang === 'rur' ? ST.klang : 'en'; }
  EV.klang = lang;

  /* ---------------- 1. the rule that goes into Knovo's instructions ---------------- */
  var KEEP = 'Keep exam words, command words, formulas, equations, chemical symbols, units, names and numbers in English / Latin letters exactly as the syllabus writes them. ';
  var TAIL = 'Never invent facts. Quietly double-check your grammar and spelling before you answer.';
  var RULE = {
    ur: 'ANSWER LANGUAGE: Write the whole explanation in clear, simple, correct Urdu in standard Urdu script (the Urdu of a Pakistani school textbook). Use short sentences, correct grammar and correct spelling. ' + KEEP + 'You may add a short Urdu meaning after a new English term. ' + TAIL,
    rur: 'ANSWER LANGUAGE: Write the whole explanation in simple everyday Roman Urdu (Urdu written in English letters, the way Pakistani students write it). Use short sentences, correct grammar and the same spelling every time. ' + KEEP + TAIL
  };
  /* for answers that must stay machine-readable (the handwriting marker): only the words a student reads change language */
  EV.klangRule = function (l, jsonOnly) {
    var r = RULE[l]; if (!r) return '';
    return jsonOnly ? r.replace('Write the whole explanation in', 'Write the text of "comment" and "advice" in') + ' Keys, true / false and numbers stay exactly as the format says.' : r;
  };
  var baseRules = EV.knovoRules;
  EV.knovoRules = function (c, mode, split) {
    var out = baseRules.apply(EV, arguments);
    var l = c && c.lang ? c.lang : lang();
    if (l === 'en' || !RULE[l] || mode === 'markjson') return out;
    /* the rule goes FIRST: the server only keeps the start of long instructions */
    if (split) return { system: RULE[l] + '\n\n' + out.system, notes: out.notes };
    return RULE[l] + '\n\n' + out;
  };

  /* ---------------- 2. drawing Urdu answers ---------------- */
  var AR_ANY = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var AR_ALL = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g, LAT_ALL = /[A-Za-z]/g;
  var fontLoaded = false;
  function ensureFont() {
    if (fontLoaded) return; fontLoaded = true;
    try {
      var l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600&family=Noto+Naskh+Arabic:wght@400;600&display=swap';
      document.head.appendChild(l);
    } catch (e) {}
  }
  function count(s, re) { var m = String(s || '').match(re); return m ? m.length : 0; }
  /* a run of English / numbers inside Urdu text, e.g. "Newton's second law", "F = ma", "10 m/s" */
  var RUN = /[A-Za-z0-9(][A-Za-z0-9 .,:;=+\-*\/^()%°²³·×÷<>'_]*[A-Za-z0-9)%°²³]|[A-Za-z]/g;
  function isolateLatin(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), list = [], t;
    while ((t = w.nextNode())) { if (t.parentNode && /^(CODE|PRE)$/.test(t.parentNode.nodeName)) continue; list.push(t); }
    list.forEach(function (tn) {
      var s = tn.nodeValue; if (!AR_ANY.test(s) && !/[A-Za-z]/.test(s)) return;
      var frag = document.createDocumentFragment(), last = 0, m, any = false;
      RUN.lastIndex = 0;
      while ((m = RUN.exec(s))) {
        if (!/[A-Za-z]/.test(m[0])) continue;
        any = true;
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        var sp = document.createElement('span'); sp.className = 'kLtr'; sp.setAttribute('dir', 'ltr'); sp.textContent = m[0]; frag.appendChild(sp);
        last = m.index + m[0].length;
      }
      if (!any) return;
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      tn.parentNode.replaceChild(frag, tn);
    });
  }
  function rtlHTML(h) {
    var t = document.createElement('template'); t.innerHTML = h;
    var root = t.content, ar = count(root.textContent, AR_ALL), la = count(root.textContent, LAT_ALL);
    var wrap = document.createElement('div'); wrap.className = 'kUr'; wrap.setAttribute('dir', ar >= la ? 'rtl' : 'ltr');
    Array.prototype.slice.call(root.childNodes).forEach(function (n) {
      if (n.nodeType === 1) {
        var nm = n.nodeName;
        if (nm === 'PRE') n.setAttribute('dir', 'ltr');
        else {
          var a = count(n.textContent, AR_ALL), l = count(n.textContent, LAT_ALL);
          if (a > 0 && a >= 0.25 * (a + l)) { n.setAttribute('dir', 'rtl'); n.classList.add('urb'); isolateLatin(n); } else n.setAttribute('dir', 'ltr');
        }
        n.querySelectorAll('code').forEach(function (c) { c.setAttribute('dir', 'ltr'); });
      }
      wrap.appendChild(n);
    });
    var d = document.createElement('div'); d.appendChild(wrap); return d.innerHTML;
  }
  var baseMd = EV.md;
  EV.md = function (src) {
    var h = baseMd.apply(EV, arguments);
    if (!AR_ANY.test(String(src || ''))) return h; /* English answers come out exactly as before */
    try { ensureFont(); return rtlHTML(h); } catch (e) { return h; }
  };

  /* ---------------- 3. styles ---------------- */
  var css = document.createElement('style');
  css.textContent =
    '.kLang{display:grid;gap:6px;min-width:0}' +
    '.kLang .kLrow{display:flex;flex-wrap:wrap;align-items:center;gap:6px}' +
    '.kLang .kLt{font-size:.74rem;color:var(--dim);font-weight:600;margin-right:2px}' +
    '.kLang button{min-height:40px;min-width:44px;padding:0 12px;border-radius:999px;border:1px solid var(--rim);background:transparent;color:var(--dim);font-size:.8rem;font-weight:600}' +
    '.kLang button[lang=ur]{font-family:"Noto Naskh Arabic","Noto Nastaliq Urdu",serif;font-size:1rem}' +
    '.kLang button[aria-pressed=true]{background:var(--tealsoft);border-color:var(--tealline);color:var(--teal)}' +
    '.kLang button:hover{border-color:var(--rim2)}' +
    '.kLang .kLn{font-size:.68rem;line-height:1.4;color:var(--dim);margin:0}.kLang .kLn:empty{display:none}' +
    '@media(max-width:480px){.kLang[data-l=en] .kLn.kNote{display:none}.kLang .kLrow{gap:5px}}' +
    '.sheet .kLang{padding:0 0 2px}' +
    '.kUr{font-family:"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Noto Naskh Arabic",serif}' +
    '.kUr .urb{line-height:2.2;text-align:start}' +
    '.kUr .kLtr{font-family:var(--body);unicode-bidi:isolate;display:inline}' +
    '.m.a .md .kUr ul,.m.a .md .kUr ol{padding-left:0;padding-right:20px}' +
    '.m.a .md .kUr ul[dir=ltr],.m.a .md .kUr ol[dir=ltr]{padding-right:0;padding-left:20px}' +
    '.m.a .md .kUr [dir=rtl] li{line-height:2.2}' +
    '.m.a .md .kUr code,.m.a .md .kUr pre{font-family:var(--mono);line-height:1.5}' +
    '.m .acts .kLa{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;flex-basis:100%}' +
    '.m .acts .kLa .kLc{font-size:.68rem;color:var(--dim)}' +
    '.m .acts .kLa button{min-height:36px}' +
    '.m .acts .kLa button[lang=ur]{font-family:"Noto Naskh Arabic","Noto Nastaliq Urdu",serif;font-size:.95rem}';
  document.head.appendChild(css);

  /* ---------------- 4. the language chooser ---------------- */
  function chooserHTML() {
    var l = lang();
    return '<div class="kLang" data-klang-box data-l="' + l + '"><div class="kLrow" role="group" aria-label="Language for Knovo answers"><span class="kLt">Answer in</span>' +
      ['en', 'ur', 'rur'].map(function (k) {
        return '<button type="button" data-klang-set="' + k + '" aria-pressed="' + (l === k) + '"' + (k === 'ur' ? ' lang="ur" aria-label="Urdu"' : k === 'rur' ? '' : '') + '>' + NAMES[k] + '</button>';
      }).join('') + '</div>' +
      '<p class="kLn kNote">Urdu answers are written by AI. For exams, check important facts and spellings with your notes.</p>' +
      '<p class="kLn" data-klang-live aria-live="polite"></p></div>';
  }
  function paintAll() {
    var l = lang();
    Array.prototype.forEach.call(document.querySelectorAll('[data-klang-box]'), function (x) { x.setAttribute('data-l', l); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-klang-set]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.klangSet === l)); });
  }
  EV.setKlang = function (l) {
    if (l !== 'en' && l !== 'ur' && l !== 'rur') l = 'en';
    ST.klang = l; EV.save(); paintAll();
    if (l !== 'en') ensureFont();
    Array.prototype.forEach.call(document.querySelectorAll('[data-klang-live]'), function (p) { p.textContent = 'Knovo will now answer in ' + NAMES_IN_ENGLISH[l] + '.'; });
    if (l === 'en') Array.prototype.forEach.call(document.querySelectorAll('[data-klang-live]'), function (p) { p.textContent = 'Knovo will now answer in English.'; });
  };
  EV.klangChooserHTML = chooserHTML;

  function mountIn(compose) {
    if (!compose || compose.querySelector('[data-klang-box]')) return;
    var d = document.createElement('div'); d.innerHTML = chooserHTML();
    compose.insertBefore(d.firstChild, compose.firstChild);
  }
  /* the Knovo side sheet is part of index.html: add the chooser once */
  mountIn(document.querySelector('#sheet .compose'));
  /* the Knovo workspace page is drawn by a view function: add the chooser after each draw */
  var V = EV.views, drawKnovo = V && V.knovo;
  if (drawKnovo) V.knovo = function (el) {
    var r = drawKnovo.apply(this, arguments);
    try { mountIn(el.querySelector('.compose')); } catch (e) {}
    return r;
  };

  /* ---------------- 5. "explain this again" buttons under each answer ---------------- */
  EV.klangActs = function () {
    var l = lang(), cost = 1;
    try { cost = (window.EVLive && EVLive.CREDIT_COSTS && EVLive.CREDIT_COSTS.chat) || 1; } catch (e) {}
    var unl = false; try { unl = !!EV.allowance().unlimited; } catch (e) {}
    var cap = 'Explain this answer again' + (unl ? '' : ' (' + cost + ' credit, like a normal message)') + ':';
    var tip = function (n) { return 'Ask Knovo to explain its last answer again in ' + n + (unl ? '.' : '. This uses ' + cost + ' credit, like a normal message.'); };
    return '<span class="kLa"><span class="kLc">' + esc(cap) + '</span>' +
      '<button type="button" lang="ur" data-klang-ask="ur" title="' + esc(tip('Urdu')) + '" aria-label="' + esc(tip('Urdu')) + '">اردو میں</button>' +
      '<button type="button" data-klang-ask="rur" title="' + esc(tip('Roman Urdu')) + '">Roman Urdu</button>' +
      (l !== 'en' ? '<button type="button" data-klang-ask="en" title="' + esc(tip('English')) + '">English</button>' : '') + '</span>';
  };
  function askAgain(btn, l) {
    var conv = btn.closest('#sheet') ? EV.SHEET : (EV.wsConv || EV.SHEET);
    if (!conv || conv.busy) return;
    var text = 'Please explain your last answer again in ' + NAMES_IN_ENGLISH[l] + '. Keep it short and simple.';
    var old = conv.ctx, mine = Object.assign({}, old || EV.ctx(), { lang: l });
    conv.ctx = mine;
    var p = EV.kSend(conv, text);
    var back = function () { if (conv.ctx === mine) conv.ctx = old; };
    if (p && p.then) p.then(back, back); else back();
  }
  document.addEventListener('click', function (e) {
    var s = e.target.closest('[data-klang-set]');
    if (s) { EV.setKlang(s.dataset.klangSet); return; }
    var a = e.target.closest('[data-klang-ask]');
    if (a) { e.preventDefault(); askAgain(a, a.dataset.klangAsk); }
  });

  /* the handwriting marker lives in its own file; it is loaded from here so index.html needs only this one script line */
  if (!window.__evMarkPhotoLoading && !(EV.markPhoto)) {
    window.__evMarkPhotoLoading = true;
    var sc = document.createElement('script'); sc.src = 'markphoto.js'; sc.async = false; document.body.appendChild(sc);
  }
})();
