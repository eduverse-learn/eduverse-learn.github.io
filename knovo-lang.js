/* EduVerse · knovo-lang.js: the language Knovo answers in.
   - The website is always in English. Knovo answers in English unless the student asks for another language.
   - "Language" on the Knovo page, the Knovo side panel and Profile and settings: choose your country ("Prefer not to say" by
     default), then pick one of that country's languages for Knovo. English is always first.
   - Saying or typing "speak in Spanish", "reply in French", "talk to me in Arabic" … switches too, until
     "speak English" or the "back to English" chip.
   - Saved on this device: EV.ST.klang ('en' by default), EV.ST.kcountry ('' by default), EV.ST.ksay (read answers aloud).
   - The language rule goes first in Knovo's instructions (EV.knovoRules is wrapped; core.js is not changed for this).
   - Answers in right-to-left languages are drawn right-to-left, with English words, formulas and numbers kept in their
     own left-to-right pieces. */
(function () {
  "use strict";
  var EV = window.EV; if (!EV || !EV.ST || !EV.knovoRules) return;
  var ST = EV.ST, esc = EV.esc;

  /* ---------------- the languages ----------------
     code: [English name, its own name, speech tag, other names people say] */
  var L = {
    en: ['English', 'English', 'en-GB'],
    af: ['Afrikaans', 'Afrikaans', 'af-ZA'], sq: ['Albanian', 'Shqip', 'sq-AL'], am: ['Amharic', 'አማርኛ', 'am-ET'], ar: ['Arabic', 'العربية', 'ar-SA', 'arabik|arbi'],
    hy: ['Armenian', 'Հայերեն', 'hy-AM'], az: ['Azerbaijani', 'Azərbaycanca', 'az-AZ', 'azeri'], be: ['Belarusian', 'Беларуская', 'be-BY'], bn: ['Bengali', 'বাংলা', 'bn-BD', 'bangla'],
    bs: ['Bosnian', 'Bosanski', 'bs-BA'], bg: ['Bulgarian', 'Български', 'bg-BG'], my: ['Burmese', 'မြန်မာ', 'my-MM', 'myanmar'], yue: ['Cantonese', '廣東話', 'yue-Hant-HK'],
    ca: ['Catalan', 'Català', 'ca-ES'], zh: ['Chinese', '中文', 'zh-CN', 'mandarin|mandarin chinese|putonghua'], hr: ['Croatian', 'Hrvatski', 'hr-HR'], cs: ['Czech', 'Čeština', 'cs-CZ'],
    da: ['Danish', 'Dansk', 'da-DK'], dv: ['Dhivehi', 'ދިވެހި', 'dv-MV', 'divehi|maldivian'], nl: ['Dutch', 'Nederlands', 'nl-NL'], et: ['Estonian', 'Eesti', 'et-EE'],
    fj: ['Fijian', 'Vosa Vakaviti', 'fj-FJ'], fil: ['Filipino', 'Filipino', 'fil-PH', 'tagalog|pilipino'], fi: ['Finnish', 'Suomi', 'fi-FI'], fr: ['French', 'Français', 'fr-FR', 'francais'],
    ka: ['Georgian', 'ქართული', 'ka-GE'], de: ['German', 'Deutsch', 'de-DE', 'deutsch'], el: ['Greek', 'Ελληνικά', 'el-GR'], gu: ['Gujarati', 'ગુજરાતી', 'gu-IN'],
    ht: ['Haitian Creole', 'Kreyòl ayisyen', 'ht-HT', 'creole'], ha: ['Hausa', 'Hausa', 'ha-NG'], he: ['Hebrew', 'עברית', 'he-IL'], hi: ['Hindi', 'हिन्दी', 'hi-IN'],
    hu: ['Hungarian', 'Magyar', 'hu-HU'], is: ['Icelandic', 'Íslenska', 'is-IS'], ig: ['Igbo', 'Igbo', 'ig-NG'], id: ['Indonesian', 'Bahasa Indonesia', 'id-ID', 'bahasa indonesia'],
    ga: ['Irish', 'Gaeilge', 'ga-IE', 'gaelic'], it: ['Italian', 'Italiano', 'it-IT'], ja: ['Japanese', '日本語', 'ja-JP'], kn: ['Kannada', 'ಕನ್ನಡ', 'kn-IN'],
    kk: ['Kazakh', 'Қазақша', 'kk-KZ'], km: ['Khmer', 'ខ្មែរ', 'km-KH', 'cambodian'], rw: ['Kinyarwanda', 'Ikinyarwanda', 'rw-RW'], ko: ['Korean', '한국어', 'ko-KR'],
    ky: ['Kyrgyz', 'Кыргызча', 'ky-KG'], lo: ['Lao', 'ລາວ', 'lo-LA'], lv: ['Latvian', 'Latviešu', 'lv-LV'], lt: ['Lithuanian', 'Lietuvių', 'lt-LT'],
    lb: ['Luxembourgish', 'Lëtzebuergesch', 'lb-LU'], mk: ['Macedonian', 'Македонски', 'mk-MK'], mg: ['Malagasy', 'Malagasy', 'mg-MG'], ms: ['Malay', 'Bahasa Melayu', 'ms-MY', 'bahasa melayu|bahasa malaysia|melayu'],
    ml: ['Malayalam', 'മലയാളം', 'ml-IN'], mt: ['Maltese', 'Malti', 'mt-MT'], mi: ['Maori', 'Te reo Māori', 'mi-NZ', 'te reo'], mr: ['Marathi', 'मराठी', 'mr-IN'],
    mn: ['Mongolian', 'Монгол', 'mn-MN'], ne: ['Nepali', 'नेपाली', 'ne-NP'], no: ['Norwegian', 'Norsk', 'nb-NO'], ps: ['Pashto', 'پښتو', 'ps-AF', 'pushto|pashtu'],
    fa: ['Persian', 'فارسی', 'fa-IR', 'farsi|dari'], pl: ['Polish', 'Polski', 'pl-PL'], pt: ['Portuguese', 'Português', 'pt-PT'], pa: ['Punjabi', 'پنجابی', 'pa-PK', 'panjabi'],
    ro: ['Romanian', 'Română', 'ro-RO'], rur: ['Roman Urdu', 'Roman Urdu', 'ur-PK', 'urdu in english letters|urdu in english'], ru: ['Russian', 'Русский', 'ru-RU'], sm: ['Samoan', 'Gagana Sāmoa', 'sm-WS'],
    sr: ['Serbian', 'Српски', 'sr-RS'], sn: ['Shona', 'chiShona', 'sn-ZW'], sd: ['Sindhi', 'سنڌي', 'sd-PK'], si: ['Sinhala', 'සිංහල', 'si-LK', 'sinhalese'],
    sk: ['Slovak', 'Slovenčina', 'sk-SK'], sl: ['Slovenian', 'Slovenščina', 'sl-SI', 'slovene'], so: ['Somali', 'Soomaali', 'so-SO'], es: ['Spanish', 'Español', 'es-ES', 'espanol|castellano'],
    sw: ['Swahili', 'Kiswahili', 'sw-KE', 'kiswahili'], sv: ['Swedish', 'Svenska', 'sv-SE'], tg: ['Tajik', 'Тоҷикӣ', 'tg-TJ'], ta: ['Tamil', 'தமிழ்', 'ta-IN'],
    te: ['Telugu', 'తెలుగు', 'te-IN'], th: ['Thai', 'ไทย', 'th-TH'], ti: ['Tigrinya', 'ትግርኛ', 'ti-ER'], to: ['Tongan', 'Lea faka-Tonga', 'to-TO'],
    tr: ['Turkish', 'Türkçe', 'tr-TR'], tk: ['Turkmen', 'Türkmençe', 'tk-TM'], uk: ['Ukrainian', 'Українська', 'uk-UA'], ur: ['Urdu', 'اردو', 'ur-PK', 'urdoo|ordu'],
    uz: ['Uzbek', 'Oʻzbekcha', 'uz-UZ'], vi: ['Vietnamese', 'Tiếng Việt', 'vi-VN'], cy: ['Welsh', 'Cymraeg', 'cy-GB'], xh: ['Xhosa', 'isiXhosa', 'xh-ZA'],
    yo: ['Yoruba', 'Yorùbá', 'yo-NG'], zu: ['Zulu', 'isiZulu', 'zu-ZA']
  };
  /* ---------------- countries and their languages (English is added in front of every list) ---------------- */
  var C = ('AF Afghanistan fa,ps|AL Albania sq|DZ Algeria ar,fr|AD Andorra ca,es,fr|AO Angola pt|AG Antigua and Barbuda|AR Argentina es|AM Armenia hy,ru|AU Australia|AT Austria de|' +
    'AZ Azerbaijan az,ru|BS Bahamas|BH Bahrain ar|BD Bangladesh bn|BB Barbados|BY Belarus be,ru|BE Belgium nl,fr,de|BZ Belize es|BJ Benin fr,yo|BT Bhutan ne|BO Bolivia es|' +
    'BA Bosnia and Herzegovina bs,hr,sr|BW Botswana|BR Brazil pt|BN Brunei ms,zh|BG Bulgaria bg|BF Burkina Faso fr|BI Burundi fr,sw|CV Cabo Verde pt|KH Cambodia km|CM Cameroon fr|' +
    'CA Canada fr,zh,pa|CF Central African Republic fr|TD Chad fr,ar|CL Chile es|CN China zh,yue|CO Colombia es|KM Comoros ar,fr,sw|CG Congo fr|CD Congo (DR) fr,sw|CR Costa Rica es|' +
    'CI Côte d’Ivoire fr|HR Croatia hr|CU Cuba es|CY Cyprus el,tr|CZ Czechia cs|DK Denmark da|DJ Djibouti fr,ar,so|DM Dominica|DO Dominican Republic es|EC Ecuador es|EG Egypt ar|' +
    'SV El Salvador es|GQ Equatorial Guinea es,fr,pt|ER Eritrea ti,ar|EE Estonia et,ru|SZ Eswatini zu|ET Ethiopia am,so,ti|FJ Fiji fj,hi|FI Finland fi,sv|FR France fr|GA Gabon fr|' +
    'GM Gambia|GE Georgia ka|DE Germany de,tr|GH Ghana ha|GR Greece el|GD Grenada|GT Guatemala es|GN Guinea fr|GW Guinea-Bissau pt|GY Guyana|HT Haiti ht,fr|HN Honduras es|' +
    'HK Hong Kong yue,zh|HU Hungary hu|IS Iceland is|IN India hi,bn,te,mr,ta,gu,kn,ml,pa|ID Indonesia id|IR Iran fa|IQ Iraq ar|IE Ireland ga|IL Israel he,ar|IT Italy it|' +
    'JM Jamaica|JP Japan ja|JO Jordan ar|KZ Kazakhstan kk,ru|KE Kenya sw|KI Kiribati|KW Kuwait ar|KG Kyrgyzstan ky,ru|LA Laos lo|LV Latvia lv,ru|LB Lebanon ar,fr|LS Lesotho zu,xh|' +
    'LR Liberia|LY Libya ar|LI Liechtenstein de|LT Lithuania lt|LU Luxembourg lb,fr,de|MO Macau yue,zh,pt|MG Madagascar mg,fr|MW Malawi|MY Malaysia ms,zh,ta|MV Maldives dv|ML Mali fr|' +
    'MT Malta mt|MH Marshall Islands|MR Mauritania ar,fr|MU Mauritius fr,hi|MX Mexico es|FM Micronesia|MD Moldova ro,ru|MC Monaco fr|MN Mongolia mn|ME Montenegro sr,hr,bs,sq|' +
    'MA Morocco ar,fr|MZ Mozambique pt|MM Myanmar my|NA Namibia af,de|NR Nauru|NP Nepal ne,hi|NL Netherlands nl|NZ New Zealand mi,sm|NI Nicaragua es|NE Niger fr,ha|' +
    'NG Nigeria ha,yo,ig|KP North Korea ko|MK North Macedonia mk,sq|NO Norway no|OM Oman ar|PK Pakistan ur,rur,pa,ps,sd|PW Palau|PS Palestine ar|PA Panama es|PG Papua New Guinea|' +
    'PY Paraguay es|PE Peru es|PH Philippines fil|PL Poland pl|PT Portugal pt|PR Puerto Rico es|QA Qatar ar|RO Romania ro|RU Russia ru|RW Rwanda rw,fr,sw|KN Saint Kitts and Nevis|' +
    'LC Saint Lucia|VC Saint Vincent and the Grenadines|WS Samoa sm|SM San Marino it|ST Sao Tome and Principe pt|SA Saudi Arabia ar|SN Senegal fr|RS Serbia sr|SC Seychelles fr|' +
    'SL Sierra Leone|SG Singapore zh,ms,ta|SK Slovakia sk|SI Slovenia sl|SB Solomon Islands|SO Somalia so,ar|ZA South Africa af,zu,xh|KR South Korea ko|SS South Sudan ar,sw|ES Spain es,ca|' +
    'LK Sri Lanka si,ta|SD Sudan ar|SR Suriname nl|SE Sweden sv|CH Switzerland de,fr,it|SY Syria ar|TW Taiwan zh|TJ Tajikistan tg,ru|TZ Tanzania sw|TH Thailand th|TL Timor-Leste pt|' +
    'TG Togo fr|TO Tonga to|TT Trinidad and Tobago es,hi|TN Tunisia ar,fr|TR Türkiye tr|TM Turkmenistan tk,ru|TV Tuvalu|UG Uganda sw|UA Ukraine uk,ru|AE United Arab Emirates ar|' +
    'GB United Kingdom cy|US United States es,zh|UY Uruguay es|UZ Uzbekistan uz,ru|VU Vanuatu fr|VA Vatican City it|VE Venezuela es|VN Vietnam vi|YE Yemen ar|ZM Zambia|ZW Zimbabwe sn,zu')
    .split('|').map(function (x) {
      var cc = x.slice(0, 2), rest = x.slice(3), m = / ((?:[a-z]{2,3})(?:,[a-z]{2,3})*)$/.exec(rest);
      return { cc: cc, name: m ? rest.slice(0, m.index) : rest, langs: m ? m[1].split(',') : [] };
    });
  var BYCC = {}; C.forEach(function (c) { BYCC[c.cc] = c; });

  /* the speech tag with the country's own accent where browsers commonly have it */
  var REGION = { ar: ['AE', 'BH', 'DZ', 'EG', 'IQ', 'JO', 'KW', 'LB', 'LY', 'MA', 'OM', 'QA', 'SA', 'TN', 'YE', 'PS'], es: ['AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GT', 'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'US', 'UY', 'VE'], pt: ['BR', 'PT'], fr: ['BE', 'CA', 'CH', 'FR'], de: ['AT', 'CH', 'DE'], zh: ['CN', 'TW'], nl: ['BE', 'NL'], bn: ['BD', 'IN'], ta: ['IN', 'LK', 'MY', 'SG'], sw: ['KE', 'TZ'], ur: ['PK'] };

  /* ---------------- the choice ---------------- */
  function known(k) { return Object.prototype.hasOwnProperty.call(L, k); }
  function lang() { return known(ST.klang) ? ST.klang : 'en'; }
  function country() { return BYCC[ST.kcountry] ? ST.kcountry : ''; }
  /* a student who had already chosen Urdu or Roman Urdu keeps it: they are treated as in Pakistan */
  if ((ST.klang === 'ur' || ST.klang === 'rur') && ST.kcountry === undefined) { ST.kcountry = 'PK'; try { EV.save(); } catch (e) { } }
  EV.klang = lang;
  EV.kcountry = country;
  function name(k) { return (L[k] || L.en)[0]; }
  function native(k) { return (L[k] || L.en)[1]; }
  function label(k) { return k === 'en' || native(k) === name(k) ? name(k) : name(k) + ' (' + native(k) + ')'; }
  function tag(k) {
    var t = (L[k] || L.en)[2], cc = country(), base = t.split('-')[0];
    return cc && REGION[base] && REGION[base].indexOf(cc) >= 0 ? base + '-' + cc : t;
  }
  /* which device voices can read it (language prefixes); none for Roman Urdu: there is no voice for it */
  function voicePrefix(k) {
    return ({ rur: [], zh: ['zh-CN', 'zh-TW', 'zh_CN', 'zh_TW', 'cmn', 'zh'], yue: ['yue', 'zh-HK', 'zh_HK'], fil: ['fil', 'tl'], no: ['nb', 'no', 'nn'], he: ['he', 'iw'], id: ['id', 'in'], pa: ['pa'] })[k] || [k];
  }
  EV.klangInfo = function (k) { k = k || lang(); return { code: k, name: name(k), native: native(k), label: label(k), tag: tag(k), voices: voicePrefix(k) }; };
  EV.klangCountries = function () { return C; };
  EV.klangLanguages = function (cc) { var c = BYCC[cc === undefined ? country() : cc]; return ['en'].concat(c ? c.langs.filter(known) : []); };

  /* prices: the chosen country wins; with no country chosen nothing changes */
  var basePk = EV.inPakistan;
  EV.inPakistan = function () { var c = country(); if (c) return c === 'PK'; return basePk ? basePk.apply(this, arguments) : false; };

  /* ---------------- short lines Knovo says in the language itself ----------------
     [when it switches, when it wakes]. Other languages use the English lines. */
  var SAY = {
    es: ['¡Claro! Ahora te respondo en español.', 'Sí, te escucho.'], fr: ['Bien sûr ! Je te réponds en français.', 'Oui, je t’écoute.'],
    de: ['Gern! Ich antworte jetzt auf Deutsch.', 'Ja, ich höre zu.'], it: ['Certo! Ora ti rispondo in italiano.', 'Sì, ti ascolto.'],
    pt: ['Claro! Agora respondo em português.', 'Sim, estou ouvindo.'], nl: ['Prima! Ik antwoord nu in het Nederlands.', 'Ja, ik luister.'],
    tr: ['Tabii! Artık Türkçe cevap vereceğim.', 'Evet, dinliyorum.'], ar: ['حسنًا، سأجيبك بالعربية.', 'نعم، أنا أسمعك.'],
    hi: ['ठीक है, अब मैं हिंदी में जवाब दूँगा।', 'जी, मैं सुन रहा हूँ।'], ur: ['جی ہاں، اب میں اردو میں جواب دوں گا۔', 'جی، میں سن رہا ہوں۔'],
    rur: ['Theek hai, ab main Roman Urdu mein jawab doon ga.', 'Ji, main sun raha hoon.'], bn: ['ঠিক আছে, এখন আমি বাংলায় উত্তর দেব।', 'জি, আমি শুনছি।'],
    zh: ['好的，我现在用中文回答。', '好的，我在听。'], ja: ['はい、これから日本語で答えます。', 'はい、聞いています。'], ko: ['네, 이제 한국어로 대답할게요.', '네, 듣고 있어요.'],
    ru: ['Хорошо, теперь я отвечаю по-русски.', 'Да, я слушаю.'], id: ['Baik, sekarang saya menjawab dalam bahasa Indonesia.', 'Ya, saya mendengarkan.'],
    ms: ['Baiklah, sekarang saya menjawab dalam bahasa Melayu.', 'Ya, saya mendengar.'], sw: ['Sawa, sasa nitajibu kwa Kiswahili.', 'Ndiyo, nasikiliza.']
  };
  EV.klangAck = function () { var k = lang(); return SAY[k] ? SAY[k][1] : ''; };

  /* ---------------- "speak in Spanish": understanding the request ---------------- */
  var NAMES = {}, ALL = [];
  Object.keys(L).forEach(function (k) {
    [L[k][0]].concat(L[k][3] ? L[k][3].split('|') : []).forEach(function (n) { n = n.toLowerCase(); NAMES[n] = k; ALL.push(n); });
  });
  ALL.sort(function (a, b) { return b.length - a.length; });
  var LN = '(' + ALL.join('|') + ')';
  function tidy(t) { return String(t || '').toLowerCase().replace(/[’'‘]/g, '').replace(/[.,!?;:"“”()¿¡。，！？]/g, ' ').replace(/\s+/g, ' ').trim(); }
  var LEAD = /^(?:(?:hey|hi|hello|ok|okay|so|now|well|um+|uh+|knovo|novo|please|pls|plz|kindly|and|then|also|actually|yes|no|sorry|can you|can u|could you|will you|would you|can we|could we|shall we|i want you to|i want to|i would like you to|id like you to|i need you to|lets|let us|from now on|from here on|you should|i would like to|id like to)\s+)+/;
  var TAIL = /(?:\s+(?:please|pls|plz|now|from now on|from here on|with me|to me|only|instead|ok|okay|thanks|thank you|knovo|novo|for me|for a while|again|language|if you can|can you|will you))+$/;
  var VERB = '(?:speak|talk|chat|converse|reply|answer|respond|speaking|talking|replying|answering)';
  var OBJ = '(?: (?:to me|with me|back to me|back|everything|always|only|your (?:answers?|replies)|the (?:answers?|replies)))*';
  var PURE = [
    new RegExp('^' + VERB + OBJ + '(?: (?:in|into))? (?:the )?' + LN + '$'),
    new RegExp('^(?:explain|teach me|tell me|say|give|write|read|do)(?: (?:it|that|this|everything|things|to me|your (?:answers?|replies)|the (?:answers?|replies)|me the answers?))* in ' + LN + '$'),
    new RegExp('^(?:switch|change|set|go)(?: (?:the|your|my))?(?: (?:language|answers?|voice|it))?(?: (?:over|back))? (?:to|into|in) ' + LN + '$'),
    new RegExp('^(?:use|i prefer|i want|i need) (?:the )?' + LN + '(?: language)?$'),
    new RegExp('^(?:in|back to|return to|go back to) ' + LN + '$'),
    new RegExp('^(?:language )' + LN + '$')
  ];
  /* a question that names the language: "explain osmosis in Spanish" */
  var WITH = new RegExp('^(?:explain|describe|tell me about|teach me|help me with|answer|reply to|summarise|summarize)\\b.{2,}? in (?:the )?' + LN + '$');
  var NOTWITH = /\b(translat|write|essay|letter|paragraph|exam|paper|oral|sentence|word for|meaning of|mean)\b|\bsay\b/;
  /* "speak English" said in the other language (the listener may be set to it) */
  var BACK = ['habla en inglés', 'habla inglés', 'en inglés', 'en ingles', 'habla en ingles', 'parle anglais', 'parle en anglais', 'en anglais', 'sprich englisch', 'auf englisch', 'parla inglese', 'in inglese', 'fala inglês', 'em inglês', 'spreek engels', 'ingilizce konuş', 'تحدث بالإنجليزية', 'تكلم بالإنجليزية', 'بالإنجليزية', 'انگریزی میں بولو', 'انگریزی میں بات کرو', 'انگلش میں بولو', 'انگلش میں بات کرو', 'انگریزی', 'انگلش', 'अंग्रेज़ी में बोलो', 'अंग्रेजी में बोलो', 'अंग्रेज़ी में', 'अंग्रेजी में', 'इंग्लिश में बोलो', 'ইংরেজিতে বলো', 'ইংরেজিতে বলুন', 'english mein bolo', 'english me bolo', 'english mein baat karo', 'angrezi mein bolo', '说英语', '说英文', '用英语', '請講英文', '英語で話して', '英語で', '영어로 말해', '영어로', 'говори по английски', 'говори по-английски', 'по-английски', 'bicara bahasa inggris', 'cakap bahasa inggeris', 'ongea kiingereza'];
  EV.klangRequest = function (text) {
    var t = tidy(text); if (!t || t.length > 200) return null;
    var i;
    for (i = 0; i < BACK.length; i++) if (t === BACK[i] || t === 'knovo ' + BACK[i]) return { lang: 'en', say: true, content: false };
    var s = t.replace(LEAD, ''), m;
    if (/^(?:(?:speak|talk|reply|answer|respond)(?: to me| with me)? in (?:my|my own|our) (?:own )?language|(?:change|switch|choose|set|pick)(?: the| my| your| knovos)? language)(?: please)?$/.test(s)) return { choose: true, content: false };
    s = s.replace(TAIL, '');
    if (/^(?:stop|no more|dont|do not|quit)(?: (?:speaking|talking|replying|answering))?(?: (?:in|to me in))? (?!english)/.test(s) && (m = new RegExp(LN + '$').exec(s))) return { lang: 'en', say: false, content: false };
    if (/^(?:english|english again)$/.test(s) && /\b(please|only|again)\b/.test(t)) return { lang: 'en', say: false, content: false };
    for (i = 0; i < PURE.length; i++) if ((m = PURE[i].exec(s))) return { lang: NAMES[m[1]], say: /\b(speak|talk|converse|speaking|talking|say)\b/.test(s), content: false, about: i === 1 && /\b(it|that|this)\b/.test(s) };
    if ((m = WITH.exec(s)) && !NOTWITH.test(s)) return { lang: NAMES[m[m.length - 1]], say: false, content: true };
    return null;
  };

  /* ---------------- 1. the rule that goes into Knovo's instructions ---------------- */
  var KEEP = 'Keep exam words, command words, formulas, equations, chemical symbols, units, names and numbers in English / Latin letters exactly as the syllabus writes them. ';
  var END = 'Never invent facts. Quietly double-check your grammar and spelling before you answer.';
  var RULE = {
    ur: 'ANSWER LANGUAGE: Write the whole explanation in clear, simple, correct Urdu in standard Urdu script (the Urdu of a Pakistani school textbook). Use short sentences, correct grammar and correct spelling. ' + KEEP + 'You may add a short Urdu meaning after a new English term. ' + END,
    rur: 'ANSWER LANGUAGE: Write the whole explanation in simple everyday Roman Urdu (Urdu written in English letters, the way Pakistani students write it). Use short sentences, correct grammar and the same spelling every time. ' + KEEP + END
  };
  function rule(k) {
    if (k === 'en' || !known(k)) return '';
    return RULE[k] || 'ANSWER LANGUAGE: The student asked for ' + name(k) + '. Write the whole explanation in clear, simple, correct ' + name(k) + ', in its usual script, even where other instructions ask for English. Use short sentences, correct grammar and correct spelling. ' + KEEP + 'You may add a short ' + name(k) + ' meaning after a new English term. ' + END;
  }
  /* for answers that must stay machine-readable (the handwriting marker): only the words a student reads change language */
  EV.klangRule = function (k, jsonOnly) {
    var r = rule(k); if (!r) return '';
    return jsonOnly ? r.replace('Write the whole explanation in', 'Write the text of "comment" and "advice" in') + ' Keys, true / false and numbers stay exactly as the format says.' : r;
  };
  var baseRules = EV.knovoRules;
  EV.knovoRules = function (c, mode, split) {
    var out = baseRules.apply(EV, arguments);
    var k = c && c.lang ? c.lang : lang();
    var r = rule(k);
    if (!r || mode === 'markjson') return out;
    /* the rule goes FIRST: the server only keeps the start of long instructions */
    if (split) return { system: r + '\n\n' + out.system, notes: out.notes };
    return r + '\n\n' + out;
  };
  /* the server's own rules ask for simple English, so in a chat the request is repeated beside the question itself
     (only chats pass onText; calls that expect JSON back are left as they were) */
  var baseAsk = EV.knovoAsk;
  if (baseAsk) EV.knovoAsk = function (turns, opts) {
    var k = opts && opts.ctx && opts.ctx.lang ? opts.ctx.lang : lang();
    if (k !== 'en' && known(k) && turns && turns.length && opts && opts.onText && opts.mode !== 'markjson') {
      var last = turns[turns.length - 1];
      if (last && last.role === 'user') turns = turns.slice(0, -1).concat([{ role: 'user', content: String(last.content).slice(0, 6800) + '\n\n(Please answer in ' + name(k) + '.)' }]);
    }
    return baseAsk.call(this, turns, opts);
  };

  /* ---------------- 2. drawing right-to-left answers ---------------- */
  var AR_ANY = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u0780-\u07BF\uFB1D-\uFDF9\uFDFE\uFDFF\uFE70-\uFEFF]/;
  var AR_ALL = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u0780-\u07BF\uFB1D-\uFDF9\uFDFE\uFDFF\uFE70-\uFEFF]/g, LAT_ALL = /[A-Za-z]/g;
  var URDU_LETTERS = /[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06C2\u06D2\u06D3]/;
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
  /* a run of English / numbers inside right-to-left text, e.g. "Newton's second law", "F = ma", "10 m/s" */
  var RUN = /[A-Za-z0-9(][A-Za-z0-9 .,:;=+\-*\/^()%°²³·×÷<>'_]*[A-Za-z0-9)%°²³]|[A-Za-z]/g;
  function isolateLatin(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), list = [], t;
    while ((t = w.nextNode())) { if (t.parentNode && /^(CODE|PRE)$/.test(t.parentNode.nodeName)) continue; list.push(t); }
    list.forEach(function (tn) {
      var s = tn.nodeValue; if (!/[A-Za-z]/.test(s)) return;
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
  function rtlHTML(h, naskh) {
    var t = document.createElement('template'); t.innerHTML = h;
    var root = t.content, ar = count(root.textContent, AR_ALL), la = count(root.textContent, LAT_ALL);
    var wrap = document.createElement('div'); wrap.className = 'kUr' + (naskh ? ' kNaskh' : ''); wrap.setAttribute('dir', ar >= la ? 'rtl' : 'ltr');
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
    var h = baseMd.apply(EV, arguments), s = String(src || '');
    if (!AR_ANY.test(s) || count(s, AR_ALL) < 3) return h; /* English answers come out exactly as before */
    try { ensureFont(); return rtlHTML(h, !URDU_LETTERS.test(s)); } catch (e) { return h; }
  };

  /* ---------------- 3. styles ---------------- */
  var css = document.createElement('style');
  css.textContent =
    '.klBtn{display:inline-flex;align-items:center;gap:6px;min-height:40px;max-width:100%;padding:0 12px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--dim);font:600 .8rem var(--body);cursor:pointer;white-space:nowrap}' +
    '.klBtn:hover{color:var(--teal);border-color:var(--tealline)}.klBtn .klBtnT{overflow:hidden;text-overflow:ellipsis}' +
    '.klChip{display:inline-flex;align-items:center;gap:8px;min-height:40px;max-width:100%;padding:4px 14px;border-radius:999px;border:1px solid var(--tealline);background:var(--tealsoft);color:var(--teal);font:600 .8rem/1.3 var(--body);text-align:left;cursor:pointer}' +
    '.klChip u{text-underline-offset:3px}[data-klang-chip]:empty{display:none}' +
    '.sheet [data-klang-slot]{margin-left:auto;flex:none}.sheet [data-klang-slot]+.x{margin-left:0;flex:none}' +
    '@media(max-width:480px){.sheet .klBtn{width:40px;padding:0;justify-content:center}.sheet .klBtnT{display:none}}' +
    '.klDlg{position:fixed;inset:0;z-index:10070;display:grid;place-items:center;padding:14px;background:rgba(0,0,0,.72)}' +
    '.klBox{width:min(520px,100%);max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:20px;border:1px solid var(--tealline);background:linear-gradient(170deg,#0b1a1c,#05090a);color:var(--ivory);box-shadow:0 30px 80px rgba(0,0,0,.8)}' +
    '.klBox h2{font-size:1.25rem;margin:0;flex:1}.klTop{display:flex;align-items:center;gap:10px}.klX{width:40px;height:40px;flex:none;border-radius:12px;border:1px solid var(--rim);background:transparent;color:var(--ivory);font-size:1.2rem;cursor:pointer}' +
    '.klBox p{margin:0;font-size:.86rem;line-height:1.5;color:var(--dim)}.klBox h3{font:700 .72rem var(--body);letter-spacing:.12em;text-transform:uppercase;color:var(--dim);margin:0}' +
    '.klBox input[type=search]{width:100%;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);font:500 .95rem var(--body)}' +
    '.klList{flex:1 1 auto;min-height:120px;max-height:40vh;overflow:auto;display:grid;align-content:start;gap:2px;border:1px solid var(--rim);border-radius:12px;padding:6px}' +
    '.klList button{min-height:40px;text-align:left;padding:4px 10px;border:0;border-radius:9px;background:transparent;color:var(--ivory);font:500 .9rem var(--body);cursor:pointer}.klList button:hover,.klList button:focus-visible{background:var(--deck2)}.klList button[aria-pressed=true]{background:var(--tealsoft);color:var(--teal);font-weight:700}' +
    '.klNow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.klNow b{flex:1;min-width:0}' +
    '.klLangs{display:flex;flex-wrap:wrap;gap:8px}.klLangs button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--rim2);background:transparent;color:var(--ivory);font:600 .9rem var(--body);cursor:pointer}.klLangs button[aria-checked=true]{background:var(--teal);border-color:var(--teal);color:#032220}' +
    '.kUr{font-family:"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Noto Naskh Arabic",serif}.kUr.kNaskh{font-family:"Noto Naskh Arabic",var(--body),serif}' +
    '.kUr .urb{line-height:2.2;text-align:start}.kUr.kNaskh .urb{line-height:1.85}' +
    '.kUr .kLtr{font-family:var(--body);unicode-bidi:isolate;display:inline}' +
    '.m.a .md .kUr ul,.m.a .md .kUr ol{padding-left:0;padding-right:20px}' +
    '.m.a .md .kUr ul[dir=ltr],.m.a .md .kUr ol[dir=ltr]{padding-right:0;padding-left:20px}' +
    '.m.a .md .kUr [dir=rtl] li{line-height:2.2}' +
    '.m.a .md .kUr code,.m.a .md .kUr pre{font-family:var(--mono);line-height:1.5}' +
    '.m .acts .kLa{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex-basis:100%}.m .acts .kLa:empty{display:none}' +
    '.m .acts .kLa .kLc{font-size:.68rem;color:var(--dim);flex-basis:100%}' +
    '.m .acts .kLa button{min-height:36px}' +
    '.m .acts .kLa button[lang=ur]{font-family:"Noto Naskh Arabic","Noto Nastaliq Urdu",serif;font-size:.95rem}';
  document.head.appendChild(css);

  /* ---------------- 4. the Language button, the "back to English" chip and the chooser ---------------- */
  var live = null;
  function announce(msg) {
    if (!live) { live = document.createElement('div'); live.className = 'sr'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); live.id = 'klLive'; document.body.appendChild(live); }
    live.textContent = msg;
  }
  function paint() {
    var k = lang();
    Array.prototype.forEach.call(document.querySelectorAll('[data-klang-slot]'), function (x) {
      var b = x.firstElementChild; /* the button stays the same element, so focus can return to it */
      if (!b) { x.innerHTML = '<button type="button" class="klBtn" data-klang-open aria-haspopup="dialog" title="Language of Knovo’s answers">🌐 <span class="klBtnT"></span></button>'; b = x.firstElementChild; }
      b.setAttribute('aria-label', 'Language of Knovo’s answers: ' + name(k) + '. Change'); b.lastElementChild.textContent = k === 'en' ? 'Language' : name(k);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-klang-chip]'), function (x) {
      x.innerHTML = k === 'en' ? '' : '<button type="button" class="klChip" data-klang-en>Speaking ' + esc(name(k)) + ' · <u>back to English</u></button>';
    });
    Array.prototype.forEach.call(document.querySelectorAll('.kLa'), function (x) { x.outerHTML = actsHTML(); });
  }
  EV.klangPaint = paint;
  /* how: {say: read chat answers aloud too} */
  EV.setKlang = function (k, how) {
    if (!known(k)) k = 'en';
    var was = lang();
    ST.klang = k; ST.ksay = k !== 'en' && !!(how && how.say); EV.save();
    if (k === 'ur' || k === 'pa' || k === 'ar' || k === 'fa' || k === 'ps' || k === 'sd') ensureFont();
    paint(); paintDlg();
    if (was !== k) { announce('Knovo will now answer in ' + name(k) + '.'); try { if (EV.voice && EV.voice.langChanged) EV.voice.langChanged(); } catch (e) { } }
  };
  EV.setKcountry = function (cc) {
    ST.kcountry = BYCC[cc] ? cc : '';
    if (EV.klangLanguages().indexOf(lang()) < 0) EV.setKlang('en'); else EV.save();
    paint(); paintDlg();
    try { if (EV.voice && EV.voice.langChanged) EV.voice.langChanged(); } catch (e) { }
  };
  /* the confirmation for a spoken or typed request: {html, speak, speakLang} */
  EV.klangSwitch = function (req) {
    if (req.choose) { openDlg(); return { html: 'Choose your country, then your language.', speak: 'Choose your country, then your language.', speakLang: 'en' }; }
    EV.setKlang(req.lang, { say: req.say });
    var k = lang();
    if (k === 'en') return { html: '<b>Back to English.</b> Knovo will answer in English.', speak: 'Okay, I will speak English.', speakLang: 'en' };
    var own = SAY[k] ? SAY[k][0] : '';
    return { html: '<b>Knovo will answer in ' + esc(name(k)) + '.</b>' + (own ? '<br><span dir="auto" lang="' + esc(tag(k)) + '">' + esc(own) + '</span>' : '') + '<br>Say or type “speak English”, or press the “back to English” button, to change back.', speak: own || 'Okay. I will answer in ' + name(k) + '.', speakLang: own ? k : 'en' };
  };

  var dlg = null, dlgFrom = null, picking = false, query = '';
  function openDlg() {
    if (dlg) return;
    dlgFrom = document.activeElement; picking = !country() && ST.kcountry === undefined; query = '';
    dlg = document.createElement('div'); dlg.className = 'klDlg'; dlg.id = 'klDlg';
    dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'klT');
    document.body.appendChild(dlg); paintDlg();
    var f = dlg.querySelector(picking ? '#klSearch' : '[data-klang-set][aria-checked=true]'); if (f) f.focus();
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('.klX') || e.target.closest('[data-kl-done]')) return closeDlg();
      var c = e.target.closest('[data-kl-cc]');
      if (c) { picking = false; EV.setKcountry(c.dataset.klCc); var n = dlg.querySelector('[data-klang-set][aria-checked=true]'); if (n) n.focus(); return; }
      if (e.target.closest('[data-kl-change]')) { picking = true; query = ''; paintDlg(); var s = dlg.querySelector('#klSearch'); if (s) s.focus(); return; }
      var l = e.target.closest('[data-klang-set]');
      if (l) { EV.setKlang(l.dataset.klangSet); var again = dlg.querySelector('[data-klang-set="' + l.dataset.klangSet + '"]'); if (again) again.focus(); }
    });
    dlg.addEventListener('input', function (e) { if (e.target.id === 'klSearch') { query = e.target.value; paintList(); } });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDlg(); return; }
      if (e.key === 'Enter' && e.target.id === 'klSearch') { e.preventDefault(); var first = dlg.querySelector('.klList button[data-kl-cc]:not([data-kl-cc=""])') || dlg.querySelector('.klList button'); if (first) first.click(); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(dlg.querySelectorAll('button,input'), function (x) { return x.offsetParent !== null; }); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
  }
  function closeDlg() {
    if (!dlg) return; dlg.remove(); dlg = null;
    if (dlgFrom && dlgFrom.isConnected) try { dlgFrom.focus({ preventScroll: true }); } catch (e) { }
    else { var b = document.querySelector('[data-klang-open]'); if (b && b.offsetParent) b.focus(); }
  }
  function listHTML() {
    var q = tidy(query), cc = country();
    var hit = C.filter(function (c) { return !q || tidy(c.name).indexOf(q) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return (q ? '' : '<button type="button" data-kl-cc="" aria-pressed="' + !cc + '">Prefer not to say</button>') +
      hit.map(function (c) { return '<button type="button" data-kl-cc="' + c.cc + '" aria-pressed="' + (c.cc === cc) + '">' + esc(c.name) + '</button>'; }).join('') +
      (hit.length ? '' : '<p>No country found. Check the spelling.</p>');
  }
  function paintList() { var x = dlg && dlg.querySelector('.klList'); if (x) x.innerHTML = listHTML(); }
  function paintDlg() {
    if (!dlg) return;
    var cc = country(), k = lang(), langs = EV.klangLanguages();
    if (langs.indexOf(k) < 0) langs.push(k); /* asked for by voice or typing */
    dlg.innerHTML = '<div class="klBox"><div class="klTop"><h2 id="klT">Knovo’s language</h2><button type="button" class="klX" aria-label="Close">×</button></div>' +
      '<p>The website stays in English. This only changes the language Knovo answers and talks in.</p>' +
      '<h3>Your country</h3>' +
      (picking ? '<input type="search" id="klSearch" aria-label="Search for your country" placeholder="Search for your country" autocomplete="off" value="' + esc(query) + '"><div class="klList" role="group" aria-label="Countries">' + listHTML() + '</div>'
        : '<div class="klNow"><b>' + esc(cc ? BYCC[cc].name : 'Prefer not to say') + '</b><button type="button" class="klBtn" data-kl-change>' + (cc ? 'Change country' : 'Choose country') + '</button></div>') +
      (picking ? '' : '<h3 id="klLh">Knovo answers in</h3><div class="klLangs" role="radiogroup" aria-labelledby="klLh">' + langs.map(function (x) {
        return '<button type="button" role="radio" data-klang-set="' + x + '" aria-checked="' + (x === k) + '">' + esc(label(x)) + '</button>';
      }).join('') + '</div>' +
        (k !== 'en' ? '<p>Knovo is an AI, so answers in ' + esc(name(k)) + ' can have mistakes. For exams, check facts and spellings with your notes.</p>' : '<p>You can also just say or type “speak in Spanish” (or any language).</p>') +
        '<button type="button" class="btn teal" data-kl-done>Done</button>') + '</div>';
  }
  EV.klangOpen = openDlg;

  /* ---------------- 5. "explain this again" buttons under each answer ---------------- */
  function actsHTML() {
    var k = lang(), cost = 1;
    try { cost = (window.EVLive && EVLive.CREDIT_COSTS && EVLive.CREDIT_COSTS.chat) || 1; } catch (e) {}
    var unl = false; try { unl = !!EV.allowance().unlimited; } catch (e) {}
    var list = EV.klangLanguages().filter(function (x) { return x !== 'en' && x !== k; }).slice(0, 2);
    if (k !== 'en') list.push('en');
    var tip = function (n) { return 'Ask Knovo to explain its last answer again in ' + n + (unl ? '.' : '. This uses ' + cost + ' credit, like a normal message.'); };
    var h = '';
    if (list.length) h += '<span class="kLc">' + esc('Explain this answer again' + (unl ? '' : ' (' + cost + ' credit, like a normal message)') + ':') + '</span>' + list.map(function (x) {
      return '<button type="button" data-klang-ask="' + x + '"' + (x === 'ur' ? ' lang="ur"' : '') + ' title="' + esc(tip(name(x))) + '" aria-label="' + esc(tip(name(x))) + '">' + esc(x === 'ur' ? 'اردو میں' : x === 'rur' || x === 'en' ? name(x) : native(x)) + '</button>';
    }).join('');
    if (k !== 'en' && EV.voice && EV.voice.readAloud) h += '<button type="button" data-klang-listen>🔊 Listen</button>';
    return '<span class="kLa">' + h + '</span>';
  }
  EV.klangActs = actsHTML;
  function askAgain(btn, k) {
    var conv = btn.closest('#sheet') ? EV.SHEET : (EV.wsConv || EV.SHEET);
    if (!conv || conv.busy) return;
    var text = 'Please explain your last answer again in ' + name(k) + '. Keep it short and simple.';
    var old = conv.ctx, mine = Object.assign({}, old || EV.ctx(), { lang: k });
    conv.ctx = mine;
    var p = baseSend.call(EV, conv, text);
    var back = function () { if (conv.ctx === mine) conv.ctx = old; };
    if (p && p.then) p.then(back, back); else back();
  }

  /* ---------------- 6. typed requests, and reading answers aloud ---------------- */
  var baseSend = EV.kSend;
  EV.kSend = function (conv, text, att) {
    var has = att && (att.images || att.texts) ? (att.images || []).length + (att.texts || []).length : att ? 1 : 0;
    var req = !has && conv && !conv.busy && conv.log ? EV.klangRequest(text) : null;
    /* "say that in French" after an answer asks for that answer again, in French */
    if (req && req.about && conv.turns.some(function (t) { return t.role === 'assistant'; })) req.content = true;
    if (req && !req.content) {
      var out = EV.klangSwitch(req);
      EV.kBubble(conv.log, 'u', '', String(text).trim());
      EV.kBubble(conv.log, 'a', '<p>' + out.html + '</p>');
      if (req.say && EV.voice && EV.voice.readAloud) EV.voice.readAloud(out.speak, out.speakLang);
      return Promise.resolve();
    }
    if (req) EV.setKlang(req.lang, { say: req.say });
    var spoken = EV.voice && EV.voice.takeSpokenReply ? EV.voice.takeSpokenReply() : false;
    var before = conv && conv.turns ? conv.turns.length : 0;
    var p = baseSend.apply(this, arguments);
    if (p && p.then) p.then(function () {
      var t = conv && conv.turns ? conv.turns[conv.turns.length - 1] : null;
      if (t && t.role === 'assistant' && conv.turns.length > before && (spoken || (ST.ksay && lang() !== 'en')) && EV.voice && EV.voice.readAloud) EV.voice.readAloud(plain(EV.md(t.content)), lang());
    });
    return p;
  };
  function plain(h) { var d = document.createElement('div'); d.innerHTML = h; return (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1200); }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-klang-open]')) { e.preventDefault(); openDlg(); return; }
    if (e.target.closest('[data-klang-en]')) { e.preventDefault(); EV.setKlang('en'); try { if (EV.voice && EV.voice.hush) EV.voice.hush(); } catch (x) { } return; }
    var a = e.target.closest('[data-klang-ask]');
    if (a) { e.preventDefault(); askAgain(a, a.dataset.klangAsk); return; }
    var r = e.target.closest('[data-klang-listen]');
    if (r && EV.voice && EV.voice.readAloud) {
      if (EV.voice.state && EV.voice.state() === 'speaking') { EV.voice.hush(); return; } /* a second press stops it */
      var md = r.closest('.m') && r.closest('.m').querySelector('.md'); if (md) EV.voice.readAloud(plain(md.innerHTML), lang());
    }
  });

  /* the Knovo side panel is part of index.html: add the button and the chip once */
  (function () {
    var x = document.querySelector('#sheet #sheetX'), comp = document.querySelector('#sheet .compose');
    if (x && !document.querySelector('#sheet [data-klang-slot]')) { var s = document.createElement('span'); s.setAttribute('data-klang-slot', ''); x.parentNode.insertBefore(s, x); }
    if (comp && !comp.querySelector('[data-klang-chip]')) { var c = document.createElement('div'); c.setAttribute('data-klang-chip', ''); comp.insertBefore(c, comp.firstChild); }
    paint();
  })();
  /* the Knovo page is drawn by a view function: fill its slots after each draw */
  var V = EV.views, drawKnovo = V && V.knovo;
  if (drawKnovo) V.knovo = function (el) {
    var r = drawKnovo.apply(this, arguments);
    try { paint(); } catch (e) {}
    return r;
  };

  /* the settings on Profile and settings get the same control */
  if (EV.voice && EV.voice.settingsHTML) {
    var baseSet = EV.voice.settingsHTML;
    EV.voice.settingsHTML = function () {
      return '<div class="dRow" style="flex-wrap:nowrap;gap:10px"><span style="flex:1;min-width:0">🌐 Knovo’s language<br><span class="small muted">' + esc(lang() === 'en' ? 'English. The website is always in English.' : name(lang()) + '. The website stays in English.') + '</span></span><button class="btn sm" type="button" style="flex:none" data-klang-open>Change</button></div>' + baseSet.apply(this, arguments);
    };
  }

  /* the handwriting marker lives in its own file; it is loaded from here so index.html needs only this one script line */
  if (!window.__evMarkPhotoLoading && !(EV.markPhoto)) {
    window.__evMarkPhotoLoading = true;
    var sc = document.createElement('script'); sc.src = 'markphoto.js'; sc.async = false; document.body.appendChild(sc);
  }
})();
