/* Random mixes of words and signs: the website check and the database check must agree. Usage: node tests/safety-fuzz.js <psql args...> */
var cp = require("child_process");
global.window = global; global.EV = {};
require("../safety.js");
var V = ["fuck", "f u c k", "sh!t", "sh*t", "kill", "kill yourself", "i will", "ill", "you", "u", "r", "are", "a", "stupid", "ugly", "loser", "www.example.com", "a@b.com", "@bob", "03001234567", "0300 1234567", "+92 300 1234567", "12345678901", "1000000000", "5 000 000 000", "hello", "the", "cell", "acid", "kill bacteria", "sex", "sex-linked", "oilseed rape", "bomb", "bomb calorimeter", "how to make", "a bomb", "nude", "pics", "send", "me", "hate", "muslims", "jews", "women", "are", "terrorists", "dot com", "(dot) com", "[at] gmail", "whatsapp", "my", "ig", "dm me", "madarchod", "teri maa ki", "beat", "up", "him", "them", "x y z", "a b c", "f.u.c.k", "f-u-c-k", "fuuuuck", "ass", "dumb ass", "dumbass", "1 2 3", "3.14159", "i\u2019ll", "kys", "go die", "buy weed", "free robux", "click here", "ha ha ha ha ha ha ha ha ha", "\u200Bz\u200Bw", "\uFF46\uFF55\uFF43\uFF4B", "$", "@", "!", "*", "#", ".", ",", "-", "_", "(", ")", "[", "]", "/", ":"];
var seed = 12345; function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
var cases = []; for (var i = 0; i < 3000; i++) { var n = 1 + Math.floor(rnd() * 6), parts = []; for (var k = 0; k < n; k++) parts.push(V[Math.floor(rnd() * V.length)]); cases.push(parts.join(rnd() < 0.8 ? " " : rnd() < 0.5 ? "" : "\n")); }
var diff = 0, blocked = 0, done = 0;
for (var off = 0; off < cases.length; off += 500) {
  var chunk = cases.slice(off, off + 500), vals = chunk.map(function (s, i) { return "(" + i + ", $q$" + s + "$q$)"; }).join(",");
  var out = cp.execFileSync("psql", process.argv.slice(2).concat(["-At", "-F", "\t", "-c", "select i, coalesce(public.eduverse_text_why(t), '') from (values " + vals + ") as v(i, t) order by i"]), { encoding: "utf8", maxBuffer: 1 << 26 });
  var pg = {}; out.trim().split("\n").forEach(function (l) { var p = l.split("\t"); pg[p[0]] = p[1] || ""; });
  chunk.forEach(function (s, i) { var js = EV.textOk(s).cat || "", db = pg[i] || ""; done++; if (db) blocked++; if (js !== db) { diff++; if (diff <= 15) console.log("DIFFERENT browser=" + js + " database=" + db + ":", JSON.stringify(s)); } });
}
console.log(done + " random strings (" + blocked + " blocked); browser and database disagree on " + diff);
process.exit(diff ? 1 : 0);
