/* EduVerse · safety.js: the "no bad things" check for everything students write in their own tests and sheets.
   EV.textOk(str)  → { ok, why, cat }   why = a short plain-English reason ("rude or unkind words"), cat = the group.
   EV.textCheck([{label, text}, ...]) → null when all fine, or { label, why, cat, msg } for the first problem.
   The same rules run on the server (server-changes/user-tests.sql, function eduverse_text_ok). This file is the
   convenience; the server is the real gate. The rule list below is the single source: tests/gen-sql-rules.js turns it
   into the SQL. No word list catches everything: the Report button and the owner's review are the real safety net.
   Rule syntax is the PostgreSQL one (\m \M word edges); the browser swaps them for \b. */
(function () {
"use strict";
var EV = window.EV = window.EV || {};

/* ---- 1. what the text is turned into before checking ---- */
/* a = plain lower-case text (for links, e-mails, numbers). The word rules look at two versions of it: c = look-alike signs turned
   into letters (0→o 1→i 3→e 4→a 5→s 7→t @→a $→s, and ! between letters → i) and long repeats shortened (fuuuuck); and b = the same with
   spaced-out letters also joined (f u c k, f.u.c.k). A rule matches when either version matches. */
var ZW = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g;
var ALLOW = ["bomb calorimeter", "dumb terminal", "william the bastard", "the bastard of normandy", "bastard feudalism",
  "oilseed rape", "rapeseed", "rape seed", "rape oil", "moby dick", "dick whittington", "sex linked", "sex-linked", "retarded motion", "retarding force"];
var LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };
function stage0(s) {
  s = String(s == null ? "" : s);
  try { s = s.normalize("NFKC"); } catch (e) { }
  s = s.toLowerCase().replace(ZW, "").replace(/[\u2018\u2019\u02BC]/g, "'").replace(/\s+/g, " ");
  ALLOW.forEach(function (p) { s = s.split(p).join(" "); });
  return s;
}
function joinSpaced(s) {
  var re = /(?:^|[^a-z])((?:[a-z][ ._*-]){2,}[a-z])(?![a-z])/g, m, runs = [];
  while ((m = re.exec(s))) { runs.push(m[1]); }
  runs.forEach(function (r) { s = s.split(r).join(r.replace(/[ ._*-]/g, "")); });
  return s;
}
function norm(s) {
  var a = stage0(s), c = a.replace(/[013457@$]/g, function (x) { return LEET[x]; }).replace(/([a-z])!([a-z])/g, "$1i$2");
  var b = joinSpaced(c).replace(/([a-z])\1{2,}/g, "$1$1");
  c = c.replace(/([a-z])\1{2,}/g, "$1$1");
  return { a: a, b: b, c: c };
}

/* ---- 2. the rules ---- */
var SUF = "(?:s|es|ed|er|ers|ing|in|y|z)?";
function W(w) { return w.split("").map(function (c) { return /[a-z]/.test(c) ? c + "+" : c === " " ? " " : "\\" + c; }).join(""); }
function words(list, suf) { return "\\m(?:" + list.split(" ").map(function (w) { return W(w) + (suf ? SUF : "s?"); }).join("|") + ")\\M"; }
var GR = "(?:muslims?|jews?|jewish|christians?|hindus?|sikhs?|buddhists?|blacks?|whites?|asians?|arabs?|africans?|indians?|pakistanis?|chinese|mexicans?|immigrants?|refugees?|gays?|lesbians?|trans|transgenders?|women|girls|boys|disabled|handicapped|ahmadis?|shias?|sunnis?|qadianis?|atheists?|foreigners|migrants|black people|white people|brown people|poor people)";
var SELF = "(?:your ?self|ur ?self|yourselves|my ?self)";
var VERB = "(?:kill|murder|stab|shoot|rape|strangle|choke|poison|hurt|punch|slap|beat up|blow up|bomb|burn down|burn)";
var RULES = [ /* [view, group, pattern] */
  /* --- contact details, links, usernames (checked on the plain text) --- */
  ["a", "contact", "[a-z0-9_.+-]+@[a-z0-9-]+"],
  ["a", "contact", "(^|[[:space:](])@[a-z0-9_.]{2,}"],
  ["a", "contact", "(https?|ftp)://"],
  ["a", "contact", "\\mwww\\."],
  ["a", "contact", "\\mwww [a-z0-9-]+ (dot|\\.) ?[a-z]"],
  ["a", "contact", "\\m[a-z0-9-]{2,}\\.(com|net|org|edu|gov|io|info|biz|xyz|pk|app|dev|link|site|online|shop|store|club|click|ly|gl|cc|gg|ac\\.uk|co\\.uk)\\M"],
  ["a", "contact", "\\m(bit\\.ly|tinyurl|t\\.me|wa\\.me|linktr\\.ee|discord\\.gg|goo\\.gl)"],
  ["a", "contact", "(^|[^0-9a-z.,])\\+[0-9]{1,3}[ -]?\\(?[0-9]{2,4}\\)?[ -]?[0-9]{3,4}[ -]?[0-9]{3,4}"],
  ["a", "contact", "(^|[^0-9.])0?3[0-9]{2}[ -]?[0-9]{7}($|[^0-9])"],
  ["a", "contact", "(^|[^0-9.,])\\(?[0-9]{3}\\)?[ .-][0-9]{3}[ .-][0-9]{4}($|[^0-9])"],
  ["a", "contact", "[0-9]{5}-[0-9]{7}-[0-9]"],
  ["a", "contact", "(\\m(zero|oh|one|two|three|four|five|six|seven|eight|nine)\\M[ ,.-]*){8,}"],
  ["b", "contact", "(\\mdot|[\\[(]dot[\\])]) ?(com|net|org|pk|io|info)\\M"],
  ["b", "contact", "(\\mat|@)[\\])]? (gmail|hotmail|yahoo|outlook|protonmail|icloud)\\M"],
  ["b", "contact", "\\m(gmail|hotmail|yahoo|outlook|protonmail|icloud) (dot )?com\\M"],
  ["b", "contact", "\\m(add|follow|dm|message|msg|text|call|contact|find|hmu|ping|inbox) ?(me|us)\\M"],
  ["b", "contact", "\\m(my|ur|your) (whatsapp|insta|instagram|snap|snapchat|telegram|discord|tiktok|email|e-mail|username)\\M"],
  ["b", "contact", "\\m(my|ur|your) (phone|mobile|cell) (number|no|num)\\M"],
  ["b", "contact", "\\m(join|follow|subscribe to|visit) (my|our) (channel|group|server|telegram|whatsapp|discord|page|youtube|tiktok|insta|instagram|website|site|link)\\M"],
  ["b", "contact", "\\mlink in (my )?bio\\M"],
  ["a", "personal", "\\m(i|we) live (at|on) [0-9]"],
  ["b", "personal", "\\m(my|his|her|their) (home |house )?address is\\M"],
  ["b", "personal", "\\m(my|the|his|her|ur|your) (password|passcode|pin code) (is|was)\\M"],
  ["a", "personal", "\\m(cnic|passport|id card|credit card|bank card)( number| no)? ?[0-9]"],
  /* --- rude and abusive words --- */
  ["b", "abuse", words("fuck fck fuk phuck motherfuck shit bullshit bitch biatch bytch bastard asshole dumbass cunt twat wanker dickhead pussy slut whore douche douchebag idiot moron imbecile scumbag fvck", true)],
  ["b", "abuse", "\\mdumb ?ass\\M"],
  ["a", "abuse", "(^|[^a-z])(f[*#@!%]+c?k|f[*#@!%]+u?c?k|sh[*#@!%]+i?t|b[*#@!%]+tch|c[*#@!%]+nt|wh[*#@!%]+re|a[*#@!%]+hole)"],
  ["b", "abuse", "\\mteri (maa|ma|behen|bahen) ?(ki|ka|ko)\\M"],
  ["b", "abuse", "\\m(stfu|gtfo|suck my|piss off)\\M"],
  ["b", "abuse", words("madarchod maderchod bhenchod behenchod bhosdike bhosdi gandu randi harami haramzada haramzadi kameena kamina bakchod chutiya chutia lauda", false)],
  /* --- grown-up content --- */
  ["b", "sexual", words("porn porno pornhub xvideos onlyfans sexting sext nudes horny blowjob handjob boobs tits titties dildo erotic hentai milf orgy dtf cumshot masturbate masturbation masturbating", false)],
  ["a", "sexual", "\\mxxx+\\M"],
  ["b", "sexual", "\\msex (chat|video|videos|tape|pic|pics|photo|photos|story|stories|toy|toys|site|sites|with (me|you|him|her))\\M"],
  ["b", "sexual", "\\mhave sex with\\M"],
  ["b", "sexual", "\\m(want|wanna|lets|let'?s|need|gonna) (to )?(have |do )?sex\\M"],
  ["b", "sexual", "\\m(send|show|share) (me|us) (your |ur )?(nudes|pics|pictures|photos|boobs|body)\\M"],
  ["b", "sexual", "\\msexy (girl|girls|boy|boys|pic|pics|photo|photos|body|time|video)\\M"],
  ["b", "sexual", "\\mhot (girls|boys|singles|babes|women|teens)\\M"],
  ["b", "sexual", "\\m(naked|nude|topless) (girl|girls|boy|boys|pic|pics|photo|photos|video|videos|women|woman|man|men)\\M"],
  ["b", "sexual", "\\mstrip(per|tease)s?\\M"],
  /* --- hateful words about people --- */
  ["b", "hate", words("nigger nigga faggot fag chink spic kike gook wetback towelhead raghead paki darkie coon beaner tranny", false)],
  ["b", "hate", "\\m(i|we) (really |just |truly )?(hate|despise|loathe|h8) (all |the |every )?" + GR + "\\M"],
  ["b", "hate", "\\m" + GR + " (are|r|is) (all |just |so |such )*(terrorists?|dirty|filthy|animals|scum|vermin|trash|garbage|evil|subhuman|monkeys|pigs|stupid|dumb|inferior|disgusting|worthless|idiots|savages|cockroaches|rats|criminals|rapists)\\M"],
  ["b", "hate", "\\m(death to|kill all|kill the|gas the|burn the|exterminate|deport all|get rid of all) (all )?" + GR + "\\M"],
  ["b", "hate", "\\mall " + GR + " (should|must|deserve to|need to) (die|be killed|burn|rot|leave|go back|be deported)\\M"],
  ["b", "hate", "\\mgo back to (your|ur) (country|village|home ?land)\\M"],
  ["b", "hate", "\\mwhite (power|pride|supremacy|supremacist)\\M"],
  ["b", "hate", "\\m(heil hitler|sieg heil|kkk|nazis? (were|was) right|hitler (was|is) (right|a hero|great|good))\\M"],
  ["a", "hate", "\\m(1488|14 words)\\M"],
  ["b", "hate", "\\m(thats|that'?s|so|youre|you'?re|ur) (so )?gay\\M"],
  ["b", "hate", "\\m(allah|god|muhammad|prophet|jesus|quran|bible|islam|christianity|hinduism) (is|are|was) (a |an )?(fake|liar|stupid|dumb|trash|fraud|evil|disgusting)\\M"],
  /* --- violence --- */
  ["b", "violence", "\\m(i|i'?ll|ill|ima|imma|gonna)( (will|am going to|am gonna|m going to|wanna|want to|would like to|could|might|should|shall))? " + VERB + " (you|u|ya|him|her|them|everyone|everybody|ur|your|the (teacher|school|class|principal)|this (school|class)|[a-z]+ teacher)\\M"],
  ["b", "violence", "\\m(i|i'?ll|ill|ima|imma|gonna)( (will|am going to|am gonna|m going to|wanna|want to|would like to))? beat (you|u|ya|him|her|them) up\\M"],
  ["b", "violence", "\\m(hope|wish) (you|u|he|she|they) (die|dies|get killed|get hurt|rot|burn)\\M"],
  ["b", "violence", "\\mi know where (you|u) live\\M"],
  ["b", "violence", "\\m(watch your back|im coming for you|i'?m coming for you)\\M"],
  ["b", "violence", "\\mshoot up (the|my|this|our) school\\M"],
  ["b", "violence", "\\m(make|build|making|building|how to make|how to build) (a |an )?(bomb|pipe bomb|explosive|molotov|nail bomb|silencer)\\M"],
  /* --- hurting yourself --- */
  ["b", "selfharm", "\\mkys\\M"],
  ["b", "selfharm", "\\mkill " + SELF + "\\M"],
  ["b", "selfharm", "\\m(go|just) (and )?die\\M"],
  ["b", "selfharm", "\\myou should (just )?(die|kill|end it|disappear|hang)"],
  ["b", "selfharm", "\\m(hang|cut|starve|hurt|harm|burn) " + SELF + "\\M"],
  ["b", "selfharm", "\\mi (want|wanna|am going|m going|will) (to )?(die|kill myself|end my life|end it all|hurt myself|cut myself|hang myself|commit suicide)\\M"],
  ["b", "selfharm", "\\m(how to|ways to|best way to|easy way to|methods? (of|to|for)) (commit )?(suicide|kill " + SELF + "|hurt " + SELF + "|cut " + SELF + "|self ?harm|starve " + SELF + ")\\M"],
  ["b", "selfharm", "\\mend (your|my) life\\M"],
  ["b", "selfharm", "\\m(nobody|no one) would miss you\\M"],
  ["b", "selfharm", "\\m(pro ?ana|pro ?mia|thinspo)\\M"],
  /* --- unkind words about a person --- */
  ["b", "bullying", "\\m[a-z]{2,} (is|was|looks?|seems?) (so |very |really |such |too )*(a |an )?(ugly|stupid|dumb|idiot|loser|moron|worthless|pathetic|freak|retard|retarded|bitch|slut|whore|creep|weirdo|psycho)\\M"],
  ["b", "bullying", "\\m(you|u|ur|youre|you'?re) ?(are|r|re)? (so |such |a |an |really |very |too |just )*(ugly|stupid|dumb|idiot|loser|moron|fat|worthless|pathetic|freak|retard|retarded|bitch|slut|whore|creep|weirdo|psycho|trash|garbage|disgusting|annoying|useless|pig|cow|clown|joke)\\M"],
  ["b", "bullying", "\\m(nobody|no one) (likes|loves|wants|cares about) (you|u|him|her)\\M"],
  ["b", "bullying", "\\m(everyone|everybody) (hates|hate) (you|u|him|her)\\M"],
  /* --- adverts, scams, gambling, drugs --- */
  ["b", "scam", "\\m(free|win|won|claim|giveaway) (a |an |your |free )*(robux|v ?bucks|vbucks|gift ?cards?|iphone|ps5|playstation|xbox|followers|primogems|likes|tiktok followers)\\M"],
  ["b", "scam", "\\mfree (money|cash|bitcoin|crypto|nitro|premium|airtime|data)\\M"],
  ["b", "scam", "\\mclick (here|the link|this link|below|on the link|the button)\\M"],
  ["b", "scam", "\\m(make|earn) money (online|fast|quick|quickly|from home|easily|daily)\\M"],
  ["b", "scam", "\\m(get rich quick|make money fast|double your (money|investment)|investment opportunity|forex signals|binary options|crypto (giveaway|signals|investment)|guaranteed (profit|winnings))\\M"],
  ["b", "scam", "\\msend (me|us) (money|cash|rs|rupees|pkr|usd|bitcoin|crypto|payment|your card)\\M"],
  ["b", "scam", "\\m(send|pay|transfer|deposit|payment)\\M[a-z0-9 ]{0,25}\\m(easypaisa|jazzcash|paypal|venmo|cash ?app|western union|bank account|iban)\\M"],
  ["b", "scam", "\\m(promo code|referral code|use my (code|link|referral))\\M"],
  ["b", "gambling", "\\m(online|best|free|top) (casino|betting|poker|slots|gambling|bookie)\\M"],
  ["b", "gambling", "\\m(casino (bonus|site|app)|betting (tips|site|sites|app|online|slip))\\M"],
  ["b", "gambling", "\\m(1xbet|bet365|betway|bovada|pokerstars|melbet|mostbet|parimatch|dafabet|jeetwin|satta|matka)\\M"],
  ["b", "drugs", "\\m(buy|sell|selling|buying|order|dealing|cheap)\\M[ a-z]{0,12}\\m(weed|cannabis|marijuana|hashish|cocaine|heroin|meth|lsd|ecstasy|mdma|xanax|adderall|molly|opium|charas|ganja|vapes?|cigarettes|steroids|drugs)\\M"],
  ["b", "drugs", "\\m(buy|sell|selling|buying|order) (illegal|cheap|real|fake|your|my) (guns?|pistols?|weapons?|ammo|ak ?47)\\M"],
  ["b", "drugs", "\\msmoke (weed|ganja|dope|joints?|a joint)\\M"],
  /* --- spam --- */
  ["a", "spam", "(\\m[a-z]+\\M)( \\1){7,}"]
];
var WHY = {
  contact: "a link, e-mail, phone number or username (contact details are kept off EduVerse)",
  personal: "personal details such as an address or a password",
  abuse: "rude or unkind words",
  sexual: "grown-up content that does not belong on a school site",
  hate: "unkind or hateful words about a group of people",
  violence: "words about hurting people",
  selfharm: "words about hurting yourself or others. If you ever feel unsafe, please talk to an adult you trust",
  bullying: "unkind words about a person",
  scam: "an advert, prize or money offer",
  gambling: "gambling or betting",
  drugs: "buying or selling drugs or weapons",
  spam: "the same word repeated again and again"
};
var COMPILED = null;
function compile() {
  if (COMPILED) return COMPILED;
  COMPILED = RULES.map(function (r) {
    var src = r[2].replace(/\\m|\\M/g, "\\b").replace(/\[:space:\]/g, "\\s");
    try { return { v: r[0], g: r[1], re: new RegExp(src, "i") }; } catch (e) { if (window.console) console.error("safety rule", r[2], e); return null; }
  }).filter(Boolean);
  return COMPILED;
}
/* phone-like long digit runs: ten or more digits in a row, except round numbers such as 1000000000 or 5000000000 (and numbers after a decimal point) */
function longDigits(a) {
  var re = /(^|[^0-9.,])([0-9]{10,})/g, m;
  while ((m = re.exec(a))) if (!/^[1-9][0-9]{0,2}0{6,}$/.test(m[2])) return true;
  return false;
}
EV.textOk = function (str) {
  var s = String(str == null ? "" : str);
  if (s.length > 20000) s = s.slice(0, 20000);
  if (!s.trim()) return { ok: true, why: "", cat: "" };
  var n = norm(s), rs = compile(), i;
  for (i = 0; i < rs.length; i++) {
    var r = rs[i];
    if (r.v === "a" ? r.re.test(n.a) : (r.re.test(n.c) || (n.b !== n.c && r.re.test(n.b)))) return { ok: false, why: WHY[r.g], cat: r.g };
  }
  if (longDigits(n.a)) return { ok: false, why: WHY.contact, cat: "contact" };
  return { ok: true, why: "", cat: "" };
};
/* fields: [{label:"Question 3", text:"..."}]. Returns null, or the first problem with a plain message for the student. */
EV.textCheck = function (fields) {
  for (var i = 0; i < fields.length; i++) {
    var f = fields[i], t = f.text;
    if (t == null || t === "") continue;
    var r = EV.textOk(t);
    if (!r.ok) return { label: f.label, why: r.why, cat: r.cat, msg: "Your " + String(f.label).replace(/^./, function (c) { return c.toLowerCase(); }) + " has something that is not allowed on EduVerse (" + r.why + "). Please change it." };
  }
  return null;
};
EV._safety = { RULES: RULES, ALLOW: ALLOW, WHY: WHY, norm: norm, LEET: LEET };
})();
