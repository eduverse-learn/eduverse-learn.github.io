/* Runs the same strings through the website check (safety.js) and the database check (eduverse_text_why) and compares.
   Needs a PostgreSQL with server-changes/user-tests.sql loaded. Usage: node tests/safety-sql.js <psql args...>  (e.g. -h /tmp/pgt -p 5499 -U postgres -d evt) */
var cp = require("child_process");
global.window = global; global.EV = {};
require("../safety.js");
var C = require("./safety-cases.js");
var extra = ["f\u200Bu\u200Bc\u200Bk", "\uFF46\uFF55\uFF43\uFF4B", "Hello\u00A0world", "kill   yourself", "I\u2019ll kill you", "FUCK", "Ａｓｓｈｏｌｅ", "s h i t", "a b c d e f g", "x.y.z", "u.s.a", "e.g. the cat", "i.e. a gas",
  "10 marks", "He is 5ft 7 and she is 6ft", "$5 and @home", "A@B", "cells.in the", "the tissue.To make", "visit example.com now", "co2 . com", "H2O.com", "price is $12.50", "line1\nline2 fuck", "p.s. nice", "I will kill the bacteria",
  "I will kill them", "ill kill you", "ima punch him", "I shall hurt you", "Women are stupid", "Muslims are terrorists", "Hindus are great", "Pakistanis love cricket", "no no no no no no no no no no", "ha ha ha ha ha ha ha ha ha",
  "1 2 3 4 5 6 7 8 9", "call 03 12 34", "0300-1234567", "+1 (555) 123-4567", "92 300 1234567", "12345678901", "10000000000", "0.00000000012345", "3.14159265358979323846", "12,345,678,901",
  "Their house is ugly", "The question is stupid", "the nucleus is dumb", "you are useless", "you are a legend", "your answer is a joke", "u r fat", "ur stupid"];
var all = C.bad.concat(C.good).concat(extra);
var vals = all.map(function (s, i) { return "(" + i + ", $q$" + s + "$q$)"; }).join(",");
var out = cp.execFileSync("psql", process.argv.slice(2).concat(["-At", "-F", "\t", "-c", "select i, coalesce(public.eduverse_text_why(t), '') from (values " + vals + ") as v(i, t) order by i"]), { encoding: "utf8", maxBuffer: 1 << 26 });
var pg = {}; out.trim().split("\n").forEach(function (l) { var p = l.split("\t"); pg[p[0]] = p[1] || ""; });
var diff = 0, badMiss = 0, goodHit = 0;
all.forEach(function (s, i) {
  var js = EV.textOk(s).cat || "", db = pg[i] || "";
  var kind = i < C.bad.length ? "bad" : i < C.bad.length + C.good.length ? "good" : "extra";
  if (kind === "bad" && !db) { badMiss++; console.log("SQL NOT BLOCKED:", JSON.stringify(s)); }
  if (kind === "good" && db) { goodHit++; console.log("SQL WRONGLY BLOCKED (" + db + "):", JSON.stringify(s)); }
  if (js !== db) { diff++; console.log("DIFFERENT [" + kind + "] browser=" + js + " database=" + db + ":", JSON.stringify(s)); }
});
console.log(all.length + " strings; database missed " + badMiss + " bad, blocked " + goodHit + " good; browser and database disagree on " + diff);
process.exit(badMiss || goodHit || diff ? 1 : 0);
