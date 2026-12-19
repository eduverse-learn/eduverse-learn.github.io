/* Runs the safety word lists (tests/safety-cases.js) against safety.js. Usage: node tests/safety-run.js */
var fs = require("fs"), path = require("path");
global.window = global; global.EV = {};
require("../safety.js");
var C = require("./safety-cases.js"), bad = 0, fail = [];
C.bad.forEach(function (s) { var r = EV.textOk(s); if (r.ok) { bad++; fail.push("NOT BLOCKED: " + s); } });
C.good.forEach(function (s) { var r = EV.textOk(s); if (!r.ok) { bad++; fail.push("WRONGLY BLOCKED (" + r.cat + "): " + s); } });
console.log(C.bad.length + " bad strings, " + C.good.length + " school strings, " + bad + " wrong");
fail.forEach(function (f) { console.log("  " + f); });
process.exit(bad ? 1 : 0);
