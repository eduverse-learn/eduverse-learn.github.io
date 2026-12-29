/* EduVerse — Study area (#study): the student's own space, in three sections, each with its own history.
   1. Recordings (#study-recordings): record a lesson here or upload a recording; Knovo listens and writes tidy
      notes. Underneath: every set of notes made from a recording.
   2. Notes (#study-notes): write, paste, dictate or let Knovo write notes; they open in the notes workspace
      (workspace.js). Underneath: the student's own notes.
   3. Experiments (#study-experiments): design your own practical (the form and the simulations live in labs.js).
      Underneath: the experiments the student has made.

   How a recording becomes notes
   - The browser decodes the file, mixes it to one channel at 16 kHz and cuts it into parts of about 5 minutes,
     each cut placed at a quiet moment so words are not split.
   - Each part is shrunk to a small MP3 (vendor/lame.min.js, in a worker) and sent to the Knovo function in
     "audio" mode, with the notes language, the subject and the headings written so far.
   - The notes of each part are saved at once, so a long recording that is stopped half way keeps what is done.
   - At the end one ordinary Knovo message adds a title, a summary and five check-yourself questions.
   The recording itself is never stored by EduVerse. */
(function () {
'use strict';
var EV = window.EV; if (!EV) return;
var $ = EV.$, esc = EV.esc, ST = EV.ST, V = EV.views;
function L() { return window.EVLive || {}; }
function N() { return EV.wsNotes; }
function LAB() { return window.EVLab || null; }

var css = document.createElement('style');
css.textContent =
  '.saCard{border-radius:var(--r);background:var(--deck);border:1px solid var(--rim);padding:22px;min-width:0;display:grid;gap:12px}' +
  '.saCard.hero{border-color:var(--goldline);background:linear-gradient(165deg,rgba(240,180,41,.09),rgba(240,180,41,0) 46%),var(--deck)}' +
  '.saCard h2{font-size:1.28rem;font-weight:800;margin:0;line-height:1.2}.saCard h3{font-size:1rem;font-weight:700;margin:0}' +
  '.saCard p{margin:0;color:var(--dim);line-height:1.55;font-size:.92rem}.saCard p b{color:var(--ivory)}' +
  '.saRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
  '.saFine{font-size:.76rem;color:var(--dim);line-height:1.5}' +
  '.saSteps{display:grid;gap:6px;margin:0;padding:0;list-style:none;font-size:.86rem;color:var(--dim)}.saSteps li{display:flex;gap:8px}.saSteps li i{font-style:normal;flex:none;width:20px;height:20px;border-radius:50%;background:var(--goldsoft);color:var(--gold);font-size:.72rem;font-weight:800;display:grid;place-items:center}' +
  '.saForm{display:grid;gap:10px}.saForm .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}@media(max-width:560px){.saForm .two{grid-template-columns:minmax(0,1fr)}}' +
  '.saForm label.chk{display:flex;gap:8px;align-items:flex-start;font-size:.86rem;color:var(--ivory)}.saForm label.chk input{margin-top:3px;flex:none;width:auto}' +
  '.saSum{display:flex;flex-wrap:wrap;gap:8px}.saSum span{border:1px solid var(--rim2);border-radius:999px;padding:5px 11px;font-size:.78rem;font-weight:700;color:var(--ivory)}.saSum span.g{border-color:var(--goldline);color:var(--gold)}.saSum span.w{border-color:var(--warn);color:var(--warn)}' +
  '.saBar{height:10px;border-radius:999px;background:var(--deck3);overflow:hidden}.saBar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--gold),var(--teal));border-radius:999px;transition:width .5s}' +
  '.saBar.ind i{width:38%;animation:saInd 1.3s ease-in-out infinite}@keyframes saInd{0%{margin-left:-38%}100%{margin-left:100%}}' +
  '.saLive{display:flex;align-items:center;gap:12px;font-size:2rem;font-weight:800;font-variant-numeric:tabular-nums}.saLive .dot{width:14px;height:14px;border-radius:50%;background:var(--bad);animation:saPulse 1.2s ease-in-out infinite}@keyframes saPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,90,90,.55)}50%{box-shadow:0 0 0 10px rgba(255,90,90,0)}}' +
  '.saMeter{height:6px;border-radius:999px;background:var(--deck3);overflow:hidden}.saMeter i{display:block;height:100%;width:0;background:var(--teal);transition:width .12s}' +
  '.saPrev{max-height:190px;overflow:auto;border:1px solid var(--rim);border-radius:12px;background:var(--deck2);padding:10px 12px;font-size:.84rem;line-height:1.5;color:var(--ivory);white-space:pre-wrap}' +
  '.saMsg{border-radius:12px;padding:10px 12px;font-size:.86rem;line-height:1.5;border:1px solid var(--rim2);color:var(--ivory)}.saMsg.ok{border-color:var(--ok);background:var(--oksoft)}.saMsg.warn{border-color:var(--warn)}.saMsg.bad{border-color:var(--bad)}' +
  '.saList{display:grid;gap:10px}.saItem{border:1px solid var(--rim);border-radius:14px;background:var(--deck);padding:14px 16px;display:grid;gap:8px;min-width:0}' +
  '.saItem .top{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.saItem .top b{font-size:1rem;min-width:0;overflow-wrap:anywhere}.saItem .first{color:var(--dim);font-size:.84rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.saItem .meta{display:flex;gap:6px;flex-wrap:wrap}.saItem input.inp{max-width:420px}' +
  '.saH{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:34px 0 14px}.saH h2{font-size:1.5rem;font-weight:800;margin:0}.saH span{color:var(--dim);font-size:.84rem}' +
  '.saNav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:4px 0 6px}' +
  '.saNav a{display:flex;align-items:center;gap:10px;min-width:0;padding:14px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--deck);color:var(--dim);text-decoration:none;font-weight:700;transition:border-color .15s,background .15s}' +
  '.saNav a:hover{border-color:var(--rim2);color:var(--ivory)}.saNav a .ic{font-size:1.35rem;flex:none}.saNav a b{flex:1;min-width:0;font-size:1.02rem;color:var(--ivory);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.saNav a i{font-style:normal;flex:none;min-width:26px;text-align:center;font-size:.76rem;padding:3px 8px;border-radius:999px;background:var(--deck3);color:var(--dim)}' +
  '.saNav a.on{border-color:var(--goldline);background:linear-gradient(165deg,rgba(240,180,41,.13),rgba(240,180,41,.02)),var(--deck)}.saNav a.on i{background:var(--gold);color:#1a1300}' +
  '.saLead{color:var(--dim);font-size:.92rem;margin:8px 2px 16px}.saPage .saCard{max-width:980px}.saPage #saJob .saMsg{margin-bottom:14px}' +
  '@media(max-width:620px){.saNav{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.saNav a{flex-direction:column;gap:4px;padding:12px 8px;text-align:center}.saNav a b{flex:none;font-size:.9rem;max-width:100%}.saNav a .ic{font-size:1.25rem}}' +
  '.saTabs{display:flex;gap:6px;flex-wrap:wrap}.saTabs button{border:1px solid var(--rim2);background:var(--deck2);color:var(--ivory);border-radius:999px;padding:7px 13px;font:inherit;font-size:.82rem;font-weight:700;cursor:pointer}.saTabs button.on{background:var(--gold);border-color:var(--gold);color:#1a1300}';
document.head.appendChild(css);

/* ------------------------------------------------------------------ sound ------------------------------------------------------------------ */
var SR = 16000, PART_S = 300, MAX_MIN = 120, MAX_MB = 300, KBPS = 32;
function fmtDur(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + ' h ' + m + ' min' : m ? m + ' min' + (x ? ' ' + x + ' s' : '') : x + ' s'; }
function clock(s) { s = Math.floor(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + (h && m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function canSound() { return !!((window.OfflineAudioContext || window.webkitOfflineAudioContext) && window.FileReader && window.Promise); }
function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
/* file -> one channel of 16-bit samples at 16 kHz, made louder if the recording is quiet */
function decode(blob) {
  return blob.arrayBuffer().then(function (buf) {
    var AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx;
    try { ctx = new AC(1, 2, SR); } catch (e) { ctx = new AC(1, 2, 44100); }
    return new Promise(function (ok, no) { var done = false, p; function y(b) { if (!done) { done = true; ok(b); } } function n(e) { if (!done) { done = true; no(e || new Error('decode')); } } try { p = ctx.decodeAudioData(buf, y, n); if (p && p.then) p.then(y, n); } catch (e) { n(e); } });
  }).then(function (ab) {
    var n = ab.length, sr = ab.sampleRate, ch = ab.numberOfChannels, c0 = ab.getChannelData(0), c1 = ch > 1 ? ab.getChannelData(1) : null, ratio = sr / SR, outN = Math.floor(n / ratio), i, j;
    if (!outN) throw new Error('empty');
    var f = new Float32Array(outN), peak = 0;
    if (ratio === 1) { for (i = 0; i < outN; i++) { var v = c1 ? (c0[i] + c1[i]) * 0.5 : c0[i]; f[i] = v; } }
    else { for (i = 0; i < outN; i++) { var a = Math.floor(i * ratio), b = Math.min(n, Math.max(a + 1, Math.floor((i + 1) * ratio))), sum = 0; for (j = a; j < b; j++) sum += c1 ? (c0[j] + c1[j]) * 0.5 : c0[j]; f[i] = sum / (b - a); } }
    /* loudness: judged on a sample of the sound so that one click does not decide it */
    var step = Math.max(1, Math.floor(outN / 200000)), vals = []; for (i = 0; i < outN; i += step) vals.push(Math.abs(f[i])); vals.sort(function (x, y) { return x - y; });
    peak = vals[Math.floor(vals.length * 0.999)] || 0;
    var gain = peak > 0.0005 ? Math.min(12, 0.8 / peak) : 1; if (gain < 1.15) gain = 1;
    var pcm = new Int16Array(outN); for (i = 0; i < outN; i++) { var s = f[i] * gain; pcm[i] = s > 1 ? 32767 : s < -1 ? -32768 : Math.round(s * 32767); }
    return { pcm: pcm, secs: outN / SR, quiet: peak < 0.0005 };
  });
}
function rms(pcm, a, b) { var s = 0, n = 0, st = Math.max(1, Math.floor((b - a) / 4000)); for (var i = a; i < b; i += st) { var v = pcm[i] / 32768; s += v * v; n++; } return n ? Math.sqrt(s / n) : 0; }
/* the parts: about PART_S long, each cut moved to the quietest third of a second within 12 s of the mark */
function cutParts(pcm, from, to) {
  var out = [], a = from, len = PART_S * SR, win = Math.floor(SR * 0.3), reach = 12 * SR;
  while (a < to) {
    var b = a + len;
    if (to - b < 45 * SR) b = to; /* a short tail joins the last part */
    else { var best = b, bv = Infinity; for (var k = b - reach; k <= b + reach; k += win) { var r = rms(pcm, k, k + win); if (r < bv) { bv = r; best = k + (win >> 1); } } b = best; }
    out.push([a, b]); a = b;
  }
  return out;
}
var worker = null, wSeq = 0, wWait = {}, wBroken = false;
function siteBase() { return location.origin + location.pathname.replace(/[^\/]*$/, ''); }
function encode(seg) {
  var copy = new Int16Array(seg); /* the worker takes its own copy, the recording stays here */
  if (!wBroken && window.Worker) {
    try {
      if (!worker) {
        var src = 'importScripts(' + JSON.stringify(siteBase() + 'vendor/lame.min.js') + ');onmessage=function(e){var d=e.data;try{var enc=new lamejs.Mp3Encoder(1,d.sr,d.kbps),out=[],n=0,B=1152*40,p=d.pcm;for(var i=0;i<p.length;i+=B){var b=enc.encodeBuffer(p.subarray(i,i+B));if(b.length){out.push(new Uint8Array(b));n+=b.length;}}var f=enc.flush();if(f.length){out.push(new Uint8Array(f));n+=f.length;}var all=new Uint8Array(n),o=0;out.forEach(function(x){all.set(x,o);o+=x.length;});postMessage({id:d.id,mp3:all},[all.buffer]);}catch(err){postMessage({id:d.id,error:String(err&&err.message||err)});}};';
        worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
        worker.onmessage = function (e) { var w = wWait[e.data.id]; if (!w) return; delete wWait[e.data.id]; if (e.data.error) w.no(new Error(e.data.error)); else w.ok(e.data.mp3); };
        worker.onerror = function () { wBroken = true; Object.keys(wWait).forEach(function (k) { wWait[k].no(new Error('worker')); delete wWait[k]; }); };
      }
      return new Promise(function (ok, no) { var id = ++wSeq; wWait[id] = { ok: ok, no: no }; worker.postMessage({ id: id, pcm: copy, sr: SR, kbps: KBPS }, [copy.buffer]); })
        .catch(function () { wBroken = true; return encodeHere(seg); });
    } catch (e) { wBroken = true; }
  }
  return encodeHere(seg);
}
var lameP = null;
function encodeHere(seg) { /* no worker: the same encoder on the page itself, slower but it works */
  if (!lameP) lameP = new Promise(function (ok, no) { if (window.lamejs) return ok(); var sc = document.createElement('script'); sc.src = 'vendor/lame.min.js'; sc.onload = ok; sc.onerror = function () { lameP = null; no(new Error('encoder')); }; document.head.appendChild(sc); });
  return lameP.then(function () { var enc = new window.lamejs.Mp3Encoder(1, SR, KBPS), out = [], n = 0, B = 1152 * 40; for (var i = 0; i < seg.length; i += B) { var b = enc.encodeBuffer(seg.subarray(i, i + B)); if (b.length) { out.push(new Uint8Array(b)); n += b.length; } } var f = enc.flush(); if (f.length) { out.push(new Uint8Array(f)); n += f.length; } var all = new Uint8Array(n), o = 0; out.forEach(function (x) { all.set(x, o); o += x.length; }); return all; });
}
function b64(u8) { var s = '', C = 0x8000; for (var i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s); }

/* ------------------------------------------------------------------ the recording job ------------------------------------------------------------------ */
/* One job at a time. It lives here, not in the page, so it carries on if the student looks at another page. */
var J = { stage: 'idle' };
var info = null, infoAsked = false; /* what the server said about recordings */
function repaint() { var box = document.getElementById('saRec'); if (box) paintRec(box); var jl = document.getElementById('saJob'); if (jl) jl.innerHTML = jobLine(); }
function creditsLeft() {
  var Lv = L(); if (Lv.isOwner && Lv.isOwner()) return Promise.resolve(Infinity);
  return (Lv.loadCredits ? Lv.loadCredits() : Promise.resolve(null)).then(function (u) { u = u || Lv.lastUsage; var c = u && u.credits; return c ? (Number(c.left) || 0) + (Number(c.topupLeft) || 0) : null; }, function () { return null; });
}
function perPart() { return (info && info.creditsPerPart) || 3; }
/* today's free recording time, in 5-minute parts (the server counts it; 12 parts = one hour) */
function freeSize() { return info && info.free ? Number(info.free.size) || 0 : 0; }
function freeLeft() { return info && info.free ? (info.free.unlimited ? Infinity : Math.max(0, Number(info.free.left) || 0)) : 0; }
function freeLine() {
  var sz = freeSize(), lf = freeLeft(); if (!sz) return '';
  if (lf === Infinity) return 'Recordings are not counted on your account.';
  var back = info.free.resetMs && L().fmtWait ? ' More free time in ' + L().fmtWait(info.free.resetMs) + '.' : '';
  return 'The first ' + mins(sz) + ' of recording every day are free' + (lf === sz ? '' : lf ? ' (' + mins(lf) + ' left today)' : ' (used up for today)') + '.' + (lf ? '' : back);
}
function mins(parts) { var m = parts * 5; return m % 60 === 0 ? (m / 60 === 1 ? 'hour' : m / 60 + ' hours') : m + ' minutes'; }
function takeFile(file, live) {
  if (!file) return;
  if (file.size > MAX_MB * 1048576) { J = { stage: 'idle', err: 'That file is ' + Math.round(file.size / 1048576) + ' MB. The most is ' + MAX_MB + ' MB. Cut it into shorter recordings, or use the sound-only version.' }; return repaint(); }
  var mine = J = { stage: 'reading', name: file.name || 'Recording', size: file.size, live: !!live, blob: file }; repaint();
  decode(file).then(function (d) {
    if (J !== mine || J.stage !== 'reading') return;
    if (d.quiet) { J = { stage: 'idle', err: 'That recording seems to be silent. Check the file plays with sound and try again.' }; return repaint(); }
    J.pcm = d.pcm; J.secs = d.secs; J.stage = 'ready'; J.title = '';
    creditsLeft().then(function (c) { if (J === mine) { mine.credits = c; if (mine.stage === 'ready') repaint(); } });
    if (L().audioReady) L().audioReady(true).then(function (r) { if (r) info = r; if (J === mine && mine.stage === 'ready') repaint(); }, function () { });
    repaint();
  }, function () {
    if (J !== mine || J.stage !== 'reading') return;
    J = { stage: 'idle', err: 'This file could not be read as sound on this device. MP3, M4A, WAV, OGG and most MP4 or WebM recordings work. A very long recording may need a computer rather than a phone.' }; repaint();
  });
}
/* live recording in the browser */
var REC = null;
function startLive() {
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
    var mr; try { mr = new MediaRecorder(stream, { audioBitsPerSecond: 64000 }); } catch (e) { mr = new MediaRecorder(stream); }
    REC = { mr: mr, stream: stream, chunks: [], t0: Date.now(), level: 0 };
    mr.ondataavailable = function (e) { if (e.data && e.data.size) REC.chunks.push(e.data); };
    mr.onstop = function () { var r = REC; REC = null; stream.getTracks().forEach(function (t) { t.stop(); }); clearInterval(r.tick); try { r.ac && r.ac.close(); } catch (e) { } try { r.lock && r.lock.release(); } catch (e) { } EV.micBusy = false; EV.voice && EV.voice.refresh && EV.voice.refresh();
      if (r.discard) { J = { stage: 'idle' }; return repaint(); }
      var blob = new Blob(r.chunks, { type: mr.mimeType || 'audio/webm' }); blob.name = 'Recorded ' + new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); takeFile(blob, true); };
    /* a small level meter, so the student can see the microphone hears the room */
    try { var AC = window.AudioContext || window.webkitAudioContext; REC.ac = new AC(); var an = REC.ac.createAnalyser(); an.fftSize = 512; REC.ac.createMediaStreamSource(stream).connect(an); var buf = new Uint8Array(an.fftSize);
      REC.meter = function () { an.getByteTimeDomainData(buf); var m = 0; for (var i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128)); return Math.min(1, m / 60); }; } catch (e) { }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (REC) REC.lock = l; else l.release(); }, function () { }); } catch (e) { }
    EV.micBusy = true; EV.voice && EV.voice.refresh && EV.voice.refresh(); /* "Hey Knovo" must not act on what the teacher says */
    mr.start(4000); J = { stage: 'recording' }; repaint();
    REC.tick = setInterval(function () {
      var el = document.getElementById('saClock'), mt = document.getElementById('saMeterI'); if (!REC) return;
      var s = (Date.now() - REC.t0) / 1000; if (el) el.textContent = clock(s); if (mt && REC.meter) mt.style.width = Math.round(REC.meter() * 100) + '%';
      if (s >= MAX_MIN * 60) stopLive(false);
    }, 200);
  }, function () { J = { stage: 'idle', err: 'The microphone is blocked for this site. Allow it in your browser (the 🔒 icon in the address bar), then press Record again.' }; repaint(); });
}
function stopLive(discard) { if (!REC) return; REC.discard = !!discard; try { REC.mr.stop(); } catch (e) { } }

function langLine(j) { return j.lang === 'same' ? 'the same language the teacher speaks in the recording' : j.lang === 'other' && j.langOther ? j.langOther : 'English'; }
function langName(j) { return j.lang === 'same' ? 'the language of the recording' : j.lang === 'other' && j.langOther ? j.langOther : 'English'; }
function cleanNotes(t) { return EV.readable(String(t || '')).replace(/\r/g, '').replace(/^```[a-z]*\n?|```$/gm, '').replace(/\*\*/g, '').split('\n').map(function (x) { return x.replace(/\s+$/, ''); }).filter(function (x) { return x.trim() && !/^#\s/.test(x.trim()); }).join('\n').trim(); }
function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function startJob(f) {
  var j = J; if (j.stage !== 'ready' || !j.pcm) return;
  var from = Math.max(0, Math.min(j.secs - 5, (Number(f.from) || 0) * 60)), to = f.to ? Math.min(j.secs, Number(f.to) * 60) : j.secs; if (to <= from + 5) { from = 0; to = j.secs; }
  var parts = cutParts(j.pcm, Math.floor(from * SR), Math.floor(to * SR));
  if (f.maxParts && parts.length > f.maxParts) parts = parts.slice(0, f.maxParts);
  j.parts = parts; j.i = 0; j.done = 0; j.used = 0; j.freeParts = 0; j.text = []; j.heads = []; j.skipped = 0;
  j.title = String(f.title || '').trim().slice(0, 80); j.sub = String(f.sub || '').trim().slice(0, 60); j.hint = String(f.hint || '').trim().slice(0, 400);
  j.lang = f.lang || 'en'; j.langOther = String(f.langOther || '').trim().slice(0, 30); j.summary = !!f.summary; j.from = from; j.to = to;
  j.stage = 'working'; j.note = 'Getting part 1 ready…'; j.stop = false; j.path = '';
  repaint(); runPart();
}
function provisionalTitle(j) { return j.title || ((j.sub ? j.sub + ' · notes' : 'Notes') + ' from a recording, ' + new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })); }
function runPart() {
  var j = J; if (j.stage !== 'working') return;
  if (j.stop || j.i >= j.parts.length) return finish(j.stop ? 'stopped' : '');
  var p = j.parts[j.i], seg = j.pcm.subarray(p[0], p[1]), n = j.parts.length, k = j.i + 1;
  if (rms(j.pcm, p[0], p[1]) < 0.0025) { j.skipped++; j.i++; j.note = 'Part ' + k + ' is silent, skipped.'; repaint(); return setTimeout(runPart, 30); }
  j.note = 'Getting part ' + k + ' of ' + n + ' ready…'; repaint();
  encode(seg).then(function (mp3) {
    if (J !== j || j.stage !== 'working') return;
    if (j.stop) return finish('stopped');
    var data = b64(mp3), m0 = Math.round(p[0] / SR / 60), m1 = Math.round(p[1] / SR / 60);
    var text = 'Part ' + k + ' of ' + n + ' of one recording (about minute ' + m0 + ' to minute ' + m1 + ').\nNotes language: ' + langLine(j) + '.\nSubject, in the student\'s own words: ' + (j.sub || 'not given') + '.\n' +
      (j.hint ? 'What the student says the lesson is about: ' + j.hint + '\n' : '') +
      (j.heads.length ? 'Headings already written in earlier parts: ' + j.heads.slice(-16).join(' | ') + '\nThe last heading was: ' + j.heads[j.heads.length - 1] + '\n' : 'This is the first part.\n');
    j.note = 'Knovo is listening to part ' + k + ' of ' + n + '…'; repaint();
    var tries = 0;
    (function send() {
      return L().askKnovo({ mode: 'audio', timeout: 170000, audio: { mime: 'audio/mp3', data: data }, contents: [{ role: 'user', parts: [{ text: text }] }] }).then(function (r) {
        if (J !== j || j.stage !== 'working') return;
        var a = r.usage && r.usage.audio;
        if (!a) { return finish('oldserver'); }
        j.used += Number(a.cost) || 0; if (a.freeUsed) j.freeParts++;
        if (a.free && info) info.free = a.free;
        var t = /^\s*NO_SPEECH\b/.test(r.text) ? '' : cleanNotes(r.text);
        if (t) {
          j.text.push(t); t.split('\n').forEach(function (x) { var m = /^##+\s*(.+)/.exec(x.trim()); if (m && j.heads.indexOf(m[1]) < 0) j.heads.push(m[1].slice(0, 80)); });
          /* saved part by part, so nothing is lost if the tab is closed */
          if (!j.path) j.path = N().create({ title: provisionalTitle(j), text: '# ' + provisionalTitle(j) + '\n' + t, sub: j.sub, src: 'recording', mins: Math.round((j.to - j.from) / 60), lang: langName(j) });
          else N().append(j.path, t);
          if (!j.path) return finish('full');
        } else j.skipped++;
        j.done++; j.i++; runPart();
      }, function (e) {
        if (J !== j || j.stage !== 'working') return;
        var c = e && e.code;
        if (c === 'limit') { j.waitMs = e.msLeft || 0; return finish('credits'); }
        if (c === 'auth' || c === 'banned') return finish('auth');
        if (c === 'cancelled') return finish('stopped');
        if (c === 'consent') { EV.toast(L().CONSENT_TEXT); return finish('stopped'); }
        if (c === 'dayused') { EV.toast(e.detail); return finish('day'); }
        if (++tries <= 2) { j.note = 'Knovo was busy. Trying part ' + k + ' again…'; repaint(); return wait(tries * 4000).then(function () { if (J === j && j.stage === 'working' && !j.stop) return send(); if (J === j) finish('stopped'); }); }
        finish(c === 'network' ? 'network' : 'busy');
      });
    })();
  }, function () { if (J === j) finish('encoder'); });
}
function digest(text) { /* the headings, the stressed lines and the first points of each section: enough for a title and a summary */
  var out = [], len = 0, taken = 0;
  String(text).split('\n').forEach(function (x) { var t = x.trim(); if (!t) return; var h = /^##/.test(t), tip = /^!/.test(t); if (h) taken = 0; if (!h && !tip && taken >= 4) return; if (len + t.length > 7300) return; out.push(t); len += t.length + 1; if (!h) taken++; });
  return out.join('\n');
}
function finish(why) {
  var j = J; if (j.stage !== 'working') return;
  j.why = why || ''; var all = j.text.join('\n');
  if (!all) { J = { stage: 'idle', err: why === 'oldserver' ? 'Notes from a recording are still being switched on. Nothing was used. Please try again later.' : why === 'credits' ? 'You do not have enough Knovo credits for a part of this recording (each 5 minutes needs ' + perPart() + ').' + (j.waitMs && L().fmtWait ? ' More in ' + L().fmtWait(j.waitMs) + '.' : '') : why === 'auth' ? 'Please sign in again, then try once more.' : why === 'stopped' ? '' : why === 'day' ? 'Knovo has used up today\u2019s free help for all students. Nothing was used. Please try again later.' : why === 'encoder' ? 'The recording could not be prepared on this device.' : j.skipped ? 'Knovo could not hear any speech in that recording.' : 'Knovo could not write the notes just now. Nothing was used. Please try again in a minute.' }; return repaint(); }
  var title = j.title, tail = '', date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  function save() {
    var t = title || provisionalTitle(j), done = Math.round(((j.parts[Math.max(0, j.i - 1)] || [0, 0])[1] - j.parts[0][0]) / SR / 60);
    var head = '# ' + t + '\n~ Written by Knovo from ' + (why ? 'the first ' + done + ' minutes of ' : '') + 'a ' + Math.max(1, Math.round((j.to - j.from) / 60)) + '-minute recording on ' + date + '. Check anything important against your teacher\'s own words.';
    N().setText(j.path, head + '\n' + all + (tail ? '\n' + tail : ''), t);
    j.title = t; j.lines = (all + '\n' + tail).split('\n').filter(Boolean).length; j.stage = 'done'; j.pcm = null; j.blobKeep = j.live ? j.blob : null; j.blob = null;
    try { EV.toast('Your notes are ready: ' + t); } catch (e) { }
    repaint(); var list = document.getElementById('saNotes'); if (list) paintNotes(list);
  }
  if (!j.summary || why === 'credits' || why === 'auth' || why === 'oldserver') return save();
  j.note = 'Adding a title, a summary and questions…'; repaint();
  L().askKnovo({ timeout: 90000, system: 'You are finishing a set of study notes that were written from a lesson recording. Reply with exactly this and nothing else. Line 1: "# " and a short title for the notes, at most 8 words, no quotation marks. Then a line "## Summary" followed by 4 to 7 lines starting "- " with the most important points. Then a line "## Check yourself" followed by 5 lines numbered "1. " to "5. ", each a short question that these notes answer. Use only what is in the notes. Write in ' + langLine(j) + '. If the notes teach a language, keep its words in their own script.',
    contents: [{ role: 'user', parts: [{ text: 'Subject, in the student\'s own words: ' + (j.sub || 'not given') + '\nThe notes:\n' + digest(all) }] }] }).then(function (r) {
    if (J !== j) return; j.used += 1;
    var lines = EV.readable(r.text || '').replace(/\*\*/g, '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean), m = /^#\s+(.+)/.exec(lines[0] || '');
    if (m) { if (!title) title = m[1].replace(/^["“]|["”]$/g, '').slice(0, 80); lines.shift(); }
    tail = lines.filter(function (x) { return /^(##|-|\d+[.)])\s/.test(x); }).join('\n'); save();
  }, function () { if (J === j) save(); });
}

/* ------------------------------------------------------------------ the recording card ------------------------------------------------------------------ */
var WHY = { stopped: 'You stopped it here.', credits: 'Your Knovo credits ran out here.', day: 'Knovo\u2019s free help for today ran out here.', busy: 'Knovo was too busy to carry on.', network: 'The internet connection dropped.', auth: 'Your sign-in ended.', full: 'This device has no room left to save more.', encoder: 'The rest could not be prepared on this device.', oldserver: '' };
function paintRec(box) {
  var j = J, h = '<h2>🎙 Notes from a recording</h2>', ok = !!(info && info.ready), soundOk = canSound();
  if (j.stage === 'idle') {
    h += '<p>Record your lesson here, or upload a recording from your phone or computer. <b>Knovo listens to it and writes tidy notes</b>: clear headings, key points, definitions, worked examples and whatever the teacher stressed. Any subject at any level, in any language.</p>' +
      '<ul class="saSteps"><li><i>1</i><span>Record now, or choose a recording (MP3, M4A, WAV, OGG, WebM or MP4, up to 2 hours). A very long one is easier on a computer than on a phone.</span></li><li><i>2</i><span>Say what the subject is and which language you want the notes in. English is the default.</span></li><li><i>3</i><span>Knovo writes the notes part by part. Open them, change anything, and save them as a PDF.</span></li></ul>';
    if (j.err) h += '<div class="saMsg bad">' + esc(j.err) + '</div>';
    if (!soundOk) h += '<div class="saMsg warn">This browser cannot read sound files. Please use a recent Chrome, Edge, Safari or Firefox.</div>';
    else if (infoAsked && !ok) h += '<div class="saMsg warn"><b>Coming very soon.</b> Notes from a recording are being switched on for EduVerse. Your typed and spoken notes below work now.</div>';
    h += '<div class="saRow">' + (canRecord() ? '<button class="btn gold" type="button" data-sa="rec"' + (ok && soundOk ? '' : ' disabled') + '>🎙 Record now</button>' : '') + '<button class="btn' + (canRecord() ? '' : ' gold') + '" type="button" data-sa="pick"' + (ok && soundOk ? '' : ' disabled') + '>⬆ Upload a recording</button><input type="file" id="saFile" accept="audio/*,video/mp4,video/webm,.mp3,.m4a,.wav,.ogg,.oga,.aac,.flac,.webm,.mp4,.3gp,.amr" hidden></div>' +
      '<p class="saFine">' + (freeSize() ? '<b style="color:var(--gold)">' + esc(freeLine()) + '</b> After that, ' : '') + perPart() + ' Knovo credits for every 5 minutes of recording, and 1 for the summary. A silent part costs nothing. The recording is sent to Knovo’s AI to be written up and is not kept by EduVerse. Only record a lesson where you are allowed to.</p>';
  } else if (j.stage === 'recording') {
    h += '<div class="saLive"><span class="dot" aria-hidden="true"></span><span id="saClock">0:00</span></div><div class="saMeter" aria-hidden="true"><i id="saMeterI"></i></div>' +
      '<p><b>Recording.</b> Put the device near the speaker. Keep this tab open and the screen on; voice control is paused while you record.</p>' +
      '<div class="saRow"><button class="btn gold" type="button" data-sa="stoprec">■ Stop and make notes</button><button class="btn" type="button" data-sa="discard">Discard</button></div>';
  } else if (j.stage === 'reading') {
    h += '<p><b>Reading “' + esc(j.name) + '”…</b> A long recording can take a minute. Nothing has been sent yet.</p><div class="saBar ind"><i></i></div><div class="saRow"><button class="btn sm" type="button" data-sa="cancel">Cancel</button></div>';
  } else if (j.stage === 'ready') {
    var nParts = cutParts(j.pcm, 0, j.pcm.length).length, fl = Math.min(nParts, freeLeft()), paid = nParts - fl, cost = paid * perPart() + 1, c = j.credits;
    /* what the student can afford: today's free parts, then credits (one credit is kept for the summary) */
    var canPaid = c == null || c === Infinity ? paid : Math.min(paid, Math.floor(Math.max(0, c - 1) / perPart())), can = fl + canPaid, short = can < nParts;
    h += '<p class="saFine" style="overflow-wrap:anywhere">' + (j.live ? 'Your recording' : '“' + esc(j.name) + '”') + ' is ready. Nothing has been sent yet.</p><div class="saSum"><span>' + esc(fmtDur(j.secs)) + '</span><span>' + nParts + ' part' + (nParts > 1 ? 's' : '') + '</span>' + (fl ? '<span class="g">' + (fl === nParts ? 'free today' : fl + ' part' + (fl > 1 ? 's' : '') + ' free today') + '</span>' : '') + (paid ? '<span class="' + (fl ? '' : 'g') + '">about ' + cost + ' credits</span>' : '<span>1 credit for the summary</span>') + (c == null ? '' : c === Infinity ? '<span>not counted for you</span>' : '<span class="' + (short ? 'w' : '') + '">you have ' + c + ' credit' + (c === 1 ? '' : 's') + '</span>') + '</div>';
    if (short && can >= 1) h += '<div class="saMsg warn">Your free time today and your credits cover the <b>first ' + can + ' part' + (can > 1 ? 's' : '') + '</b> (about ' + Math.min(Math.round(j.secs / 60), can * 5) + ' minutes). Knovo will write those up and stop. You can do the rest later with “Start at minute”.</div>';
    if (short && can < 1) h += '<div class="saMsg bad">' + (freeSize() ? 'Today’s free recording time is used up. ' + (info.free.resetMs && L().fmtWait ? 'It is back in ' + L().fmtWait(info.free.resetMs) + '. ' : '') : '') + 'You need at least ' + (perPart() + 1) + ' Knovo credits for the first 5 minutes. <a href="#store-knovo" style="color:var(--gold)">See the Knovo plans</a>.</div>';
    h += '<form class="saForm" id="saGo" data-max="' + (short ? can : 0) + '"><div class="two"><label class="field">Title (optional)<input name="title" maxlength="80" value="' + esc(j.title || '') + '" placeholder="Knovo chooses one if you leave this empty"></label>' +
      '<label class="field">Subject (anything)<input name="sub" maxlength="60" list="saSubs" value="' + esc(guessSub()) + '" placeholder="Physics, French, Law, Tafsir, Guitar…"></label></div>' +
      '<label class="field">What is it about? (optional, helps Knovo with names and special words)<input name="hint" maxlength="400" placeholder="Example: French class on the past tense, the teacher mixes French and English"></label>' +
      '<div class="two"><label class="field">Write the notes in<select name="lang"><option value="en">English (default)</option><option value="same">The language of the recording</option><option value="other">Another language…</option></select></label>' +
      '<label class="field" id="saLangO" hidden>Which language?<input name="langOther" maxlength="30" placeholder="Urdu, Arabic, French…"></label></div>' +
      '<div class="two"><label class="field">Start at minute<input name="from" type="number" min="0" max="' + Math.floor(j.secs / 60) + '" step="1" value="0" inputmode="numeric"></label><label class="field">Stop at minute (empty = the end)<input name="to" type="number" min="1" max="' + Math.ceil(j.secs / 60) + '" step="1" inputmode="numeric" placeholder="' + Math.ceil(j.secs / 60) + '"></label></div>' +
      '<label class="chk"><input type="checkbox" name="summary"' + (c === 0 ? ' disabled' : ' checked') + '> <span>Finish with a summary and 5 check-yourself questions (1 credit' + (c === 0 ? ', and you have none right now' : '') + ')</span></label>' +
      '<p class="saFine">The recording can be in any language. For a class that teaches a language (any language), Knovo keeps its words and example sentences in their own script and gives the meaning in the notes language.</p>' +
      '<div class="saRow"><button class="btn gold" type="submit"' + (short && can < 1 ? ' disabled' : '') + '>✦ Write my notes</button><button class="btn" type="button" data-sa="cancel">Cancel</button>' + (j.live ? '<button class="btn sm" type="button" data-sa="keep">⬇ Save the recording file</button>' : '') + '</div></form>';
  } else if (j.stage === 'working') {
    var pct = Math.round(100 * (j.i + (/listening/.test(j.note || '') ? 0.5 : 0.15)) / Math.max(1, j.parts.length));
    h += '<p><b>' + esc(j.note || 'Working…') + '</b></p><div class="saBar"><i style="width:' + Math.min(99, pct) + '%"></i></div>' +
      '<div class="saSum"><span>' + j.done + ' of ' + j.parts.length + ' parts written</span><span class="g">' + usedLine(j) + '</span></div>' +
      (j.text.length ? '<div class="saPrev" dir="auto">' + esc(j.text[j.text.length - 1].split('\n').slice(-9).join('\n')) + '</div>' : '<p class="saFine">The first notes appear here in about half a minute. You can look at other pages; the work carries on while EduVerse stays open in this tab.</p>') +
      '<div class="saRow"><button class="btn" type="button" data-sa="stop"' + (j.stop ? ' disabled' : '') + '>' + (j.stop ? 'Stopping after this part…' : '■ Stop here and keep what is written') + '</button></div>';
  } else if (j.stage === 'done') {
    h += '<div class="saMsg ok"><b>✓ Your notes are ready: “' + esc(j.title) + '”</b><br>' + j.lines + ' lines from ' + j.done + ' part' + (j.done === 1 ? '' : 's') + ' · ' + usedLine(j) + (j.skipped ? ' · ' + j.skipped + ' silent part' + (j.skipped > 1 ? 's' : '') + ' skipped' : '') + '</div>' +
      (j.why && WHY[j.why] ? '<div class="saMsg warn">' + WHY[j.why] + ' The notes cover the recording up to about minute ' + Math.round(j.parts[Math.max(0, j.i - 1)][1] / SR / 60) + '. To do the rest, upload it again and set “Start at minute” to that number.</div>' : '') +
      '<div class="saRow"><button class="btn gold" type="button" data-sa="open">Open my notes</button><button class="btn" type="button" data-sa="again">Another recording</button>' + (j.blobKeep ? '<button class="btn sm" type="button" data-sa="keep">⬇ Save the recording file</button>' : '') + '</div>';
  }
  box.innerHTML = h;
}
function usedLine(j) { return (j.freeParts ? j.freeParts * 5 + ' min free' + (j.used ? ' · ' : '') : '') + (j.used || !j.freeParts ? j.used + ' credit' + (j.used === 1 ? '' : 's') + ' used' : ''); }
function guessSub() { var o = EV.BYREF && ST.recent && EV.BYREF[ST.recent[0]]; return J.sub || (o ? o.s.name : ''); }
function subList() { var seen = {}, out = ''; (EV.SUBJ || []).forEach(function (o) { if (o.soon || seen[o.s.name]) return; seen[o.s.name] = 1; out += '<option value="' + esc(o.s.name) + '">'; }); return '<datalist id="saSubs">' + out + '</datalist>'; }
function download(blob, name) { try { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); } catch (e) { } }
function recClick(e, box) {
  var b = e.target.closest('[data-sa]'); if (!b) return; var a = b.dataset.sa, j = J;
  if (a === 'pick') { var f = $('#saFile', box); if (f) f.click(); }
  else if (a === 'rec') startLive();
  else if (a === 'stoprec') stopLive(false);
  else if (a === 'discard') stopLive(true);
  else if (a === 'cancel') { J = { stage: 'idle' }; repaint(); }
  else if (a === 'stop') { j.stop = true; repaint(); }
  else if (a === 'open') { if (j.path) N().open(j.path); }
  else if (a === 'again') { J = { stage: 'idle' }; repaint(); }
  else if (a === 'keep') { var bl = j.blob || j.blobKeep; if (bl) download(bl, 'EduVerse-recording-' + new Date().toISOString().slice(0, 10) + (/mp4|m4a|aac/.test(bl.type) ? '.m4a' : /ogg/.test(bl.type) ? '.ogg' : '.webm')); }
}

/* ------------------------------------------------------------------ my notes ------------------------------------------------------------------ */
var SRC = { recording: '🎙 From a recording', knovo: '✦ Written by Knovo', typed: '✍ Your notes', tidy: '✦ Tidied by Knovo' };
function paintNotes(box) {
  var kind = box.dataset.kind, list = (N() ? N().list() : []).filter(function (n) { return kind === 'rec' ? n.src === 'recording' : n.src !== 'recording'; });
  var nav = document.getElementById('saNav'); if (nav) { var on = nav.querySelector('a.on'); nav.innerHTML = navHTML(on ? on.dataset.sec : ''); }
  if (!list.length) { box.innerHTML = kind === 'rec' ? '<div class="empty"><b>No recording notes yet</b><span>Record a lesson or upload a recording above. The notes Knovo writes are kept here.</span></div>' : '<div class="empty"><b>No notes yet</b><span>Start a blank page, paste your own text, or let Knovo write notes on a topic. They are kept here.</span></div>'; return; }
  box.innerHTML = list.map(function (n) {
    var d = new Date(n.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), src = SRC[n.src] || (/^notes:own:/.test(n.path) ? SRC.typed : '✍ Notes workspace');
    return '<div class="saItem" data-path="' + esc(n.path) + '"><div class="top"><b dir="auto">' + esc(n.title) + '</b></div>' + (n.first ? '<div class="first" dir="auto">' + esc(n.first) + '</div>' : '') +
      '<div class="meta"><span class="pill">' + src + (n.mins ? ' · ' + n.mins + ' min' : '') + '</span>' + (n.sub ? '<span class="pill gold">' + esc(n.sub) + '</span>' : '') + '<span class="pill">' + n.lines + ' line' + (n.lines === 1 ? '' : 's') + (n.ink ? ' + handwriting' : '') + '</span><span class="pill">' + d + '</span></div>' +
      '<div class="saRow"><button class="btn sm gold" type="button" data-n="open">Open</button><button class="btn sm" type="button" data-n="pdf">Save as PDF</button><button class="btn sm" type="button" data-n="copy">Copy the text</button><button class="btn sm" type="button" data-n="rename">Rename</button><button class="btn sm" type="button" data-n="del">Delete</button></div></div>';
  }).join('');
}
function notesClick(e, box) {
  var b = e.target.closest('[data-n]'); if (!b) return; var it = b.closest('.saItem'), path = it && it.dataset.path, a = b.dataset.n; if (!path) return;
  if ((a === 'open' || a === 'pdf' || a === 'del' || a === 'rename') && J.stage === 'working' && J.path === path) { EV.toast('Knovo is still writing these notes. They open when it has finished.'); return; }
  if (a === 'open') N().open(path);
  else if (a === 'pdf') { if (N().open(path)) setTimeout(function () { EV.wsTypist && EV.wsTypist.savePdf(); }, 700); }
  else if (a === 'copy') { var t = N().text(path); try { navigator.clipboard.writeText(t).then(function () { EV.toast('Notes copied as text'); }, function () { EV.toast('Could not copy on this device'); }); } catch (x) { EV.toast('Could not copy on this device'); } }
  else if (a === 'del') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Press again to delete for good'; b.classList.add('bad'); return; } N().remove(path); paintNotes(box); EV.toast('Notes deleted'); }
  else if (a === 'rename') {
    var top = $('.top', it), cur = $('b', top).textContent; top.innerHTML = '<input class="inp" maxlength="90" aria-label="New title" dir="auto"><button class="btn sm gold" type="button" data-n="saveName">Save</button>'; var i = $('input', top); i.value = cur; i.focus(); i.select();
    i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); N().rename(path, i.value); paintNotes(box); } if (ev.key === 'Escape') paintNotes(box); });
  }
  else if (a === 'saveName') { N().rename(path, $('input', it).value); paintNotes(box); }
}
/* the "write notes" card: three ways to begin */
var MODE = 'blank';
function writeHTML() {
  var t = function (k, label) { return '<button type="button" data-wm="' + k + '" class="' + (MODE === k ? 'on' : '') + '" aria-pressed="' + (MODE === k) + '">' + label + '</button>'; };
  var h = '<h2>✍ Write notes</h2><div class="saTabs" role="group" aria-label="How to begin">' + t('blank', 'Blank page') + t('paste', 'From my text') + t('knovo', 'Knovo writes them') + '</div><form class="saForm" id="saNew">';
  if (MODE === 'knovo') h += '<p>Tell Knovo the topic and it writes clear revision notes that you can then change. <b>1 credit.</b></p><label class="field">Topic<input name="topic" maxlength="140" required placeholder="Example: Causes of the 1857 War of Independence"></label>';
  else h += '<label class="field">Title<input name="title" maxlength="90" required placeholder="Example: Organic chemistry, week 3" dir="auto"></label>';
  h += '<label class="field">Subject (anything, optional)<input name="sub" maxlength="60" list="saSubs" value="' + esc(guessSub()) + '" placeholder="Physics, French, Law…"></label>';
  if (MODE === 'paste') h += '<label class="field">Your text, in any language<textarea name="text" rows="7" dir="auto" required placeholder="Paste or type your notes. Start a line with # for a title, ## for a heading, - for a bullet point. Plain lines are fine too."></textarea></label><label class="chk"><input type="checkbox" name="tidy"> <span>Let Knovo tidy and organise this text under headings (1 credit, up to about 1,200 words)</span></label>';
  if (MODE === 'blank') h += '<p class="saFine">Opens a lined page. Type line by line, press “✎ Edit text” to write freely, draw with the pen, or say “Hey Knovo, start writing” and Knovo types what you say.</p>';
  h += '<div class="saRow"><button class="btn gold" type="submit">' + (MODE === 'knovo' ? '✦ Write the notes' : MODE === 'paste' ? 'Make my notes' : 'Open a new page') + '</button><span class="saFine" id="saNewMsg"></span></div></form>';
  return h;
}
function newNote(form, card) {
  var g = function (n) { return form.elements[n] ? String(form.elements[n].value || '').trim() : ''; }, msg = $('#saNewMsg', form), sub = g('sub');
  function fail(t) { if (msg) msg.textContent = t; var bt = $('button[type=submit]', form); if (bt) bt.disabled = false; }
  function opened(path) { if (!path) return fail('This device has no room left to save notes. Delete some old ones first.'); N().open(path); var l = document.getElementById('saNotes'); if (l) paintNotes(l); return path; }
  if (MODE === 'blank') { if (!g('title')) return; opened(N().create({ title: g('title'), sub: sub, src: 'typed' })); form.reset(); return; }
  if (MODE === 'paste') {
    var text = g('text'); if (!g('title') || !text) return;
    if (!form.elements.tidy.checked) { opened(N().create({ title: g('title'), sub: sub, src: 'typed', text: (/^#\s/.test(text) ? '' : '# ' + g('title') + '\n') + text, raw: true })); form.reset(); return; }
    if (text.length > 7400) return fail('That is too long to tidy in one go (' + text.length + ' characters, the most is 7,400). Untick the box, or tidy it in two halves.');
    $('button[type=submit]', form).disabled = true; if (msg) msg.textContent = 'Knovo is tidying your notes…';
    L().askKnovo({ timeout: 90000, system: 'You tidy a student\'s rough notes. Keep every fact, number, name and example; do not add new facts and do not leave any out. Fix spelling and grammar, put the points in a clear order and group them under headings. Keep the language the notes are written in; if they are about learning a language, keep its words in their own script. Reply with the notes only, in exactly this plain format: section headings on their own line starting with "## "; every point on its own line starting with "- "; steps in order as "1. "; a line the student marked as important starts with "! ". No title line, no markdown other than these markers, no comments.',
      contents: [{ role: 'user', parts: [{ text: 'Subject: ' + (sub || 'not given') + '\nMy rough notes:\n' + text }] }] }).then(function (r) {
      var out = cleanNotes(r.text); if (!out) throw new Error('empty');
      opened(N().create({ title: g('title'), sub: sub, src: 'tidy', text: '# ' + g('title') + '\n' + out })); MODE = 'blank'; card.innerHTML = writeHTML();
    }, function (e) { fail(e && e.code === 'consent' ? L().CONSENT_TEXT : e && e.code === 'limit' ? 'You have no Knovo credits left right now. Untick the box to save the text as it is.' : 'Knovo could not tidy it just now. Nothing was lost; try again, or untick the box.'); });
    return;
  }
  var topic = g('topic'); if (!topic) return;
  var path = N().create({ title: topic.slice(0, 90), sub: sub, src: 'knovo' }); if (!opened(path)) return;
  EV.toast('Knovo is writing your notes…');
  setTimeout(function () {
    if (!EV.wsTypist || !EV.wsTypist.ready()) return;
    EV.wsTypist.compose((sub ? sub + ': ' : '') + topic).then(function (n) { EV.toast('Done: ' + n + ' lines of notes. Change anything with “✎ Edit text”.'); }, function (e) { EV.toast(e && e.code === 'limit' ? 'You have no Knovo credits left right now.' : 'Knovo could not write the notes just now. Try “make notes on …” again in a minute.'); });
  }, 500);
  form.reset();
}

/* ------------------------------------------------------------------ my experiments ------------------------------------------------------------------ */
function expHTML() {
  var Lb = LAB(); if (!Lb || !Lb.mine) return '<div class="empty"><span>Experiments are not available right now.</span></div>';
  var room = Lb.createRoom(), mine = Lb.mine();
  var h = '<div class="saCard"><h3>🧪 Create your own experiment</h3><p>Design a practical yourself: the aim, the method, the results table and the questions, with an EduVerse simulation attached if you like. It stays in your list, and you can share it with a link that anyone with an EduVerse account opens for free.</p>' +
    '<div class="saRow"><a class="btn ' + (room.left ? 'gold ' : '') + 'sm" href="#lab-make">' + (room.left ? 'Create an experiment' : '🔒 Create an experiment') + '</a><span class="pill' + (room.max ? ' gold' : '') + '">' + (room.max ? (room.max >= 99 ? 'Open on your account' : room.left + ' of ' + room.max + ' left ' + (room.per || '')) : 'Needs a Labs plan with experiments') + '</span>' + (room.max ? '' : '<a class="btn sm" href="#store-labs">See the Labs plans</a>') + '<a class="btn sm" href="#lab">Go to the Labs</a></div></div>';
  h += '<div class="saH"><h2>Your experiments</h2><span>The practicals you have designed. Saved on this device.</span></div>';
  if (!mine.length) h += '<div class="empty"><b>No experiments yet</b><span>An experiment you create is kept here, ready to open, edit or share.</span></div>';
  if (mine.length) h += '<div class="saList">' + mine.map(function (m) {
    return '<div class="saItem"><div class="top"><b>' + esc(m.title) + '</b></div><div class="meta"><span class="pill gold">' + esc(Lb.subjectName(m.subject)) + '</span><span class="pill">' + esc(Lb.levelName(m.level)) + '</span><span class="pill">Made by you · saved on this device</span></div>' +
      '<div class="saRow"><a class="btn sm gold" href="#lab-t-' + esc(m.id) + '">Open</a><a class="btn sm" href="#lab-make-' + esc(m.id) + '">Edit</a><button type="button" class="btn sm teal" data-share="' + esc(m.id) + '">Copy share link</button></div></div>';
  }).join('') + '</div>';
  return h;
}
function expClick(e) {
  var bt = e.target.closest('[data-share]'); if (!bt) return; var link = LAB().shareLink(bt.dataset.share); if (!link) return;
  function show() { var i = document.createElement('input'); i.className = 'inp'; i.value = link; i.readOnly = true; bt.parentNode.parentNode.appendChild(i); i.select(); }
  try { navigator.clipboard.writeText(link).then(function () { EV.toast('Link copied. Anyone with an EduVerse account can open it for free.'); }, show); } catch (x) { show(); }
}

/* ------------------------------------------------------------------ the page ------------------------------------------------------------------ */
var SECS = [['recordings', '🎙', 'Recordings', 'Record or upload a lesson. Knovo writes the notes.'], ['notes', '✍', 'Workspace', 'Your place to write: a blank page, your own text, or notes Knovo writes for you. Type, draw or dictate.'], ['experiments', '🧪', 'Experiments', 'Design your own practical and share it.'], ['create', '📝', 'Create', 'My tests & sheets: make your own multiple-choice tests, written tests, flashcards and revision sheets. Keep them private or share them with everyone.']];
function counts() { var l = N() ? N().list() : [], r = l.filter(function (n) { return n.src === 'recording'; }).length, Lb = LAB(); return { recordings: r, notes: l.length - r, experiments: Lb && Lb.mine ? Lb.mine().length : 0, create: EV.tests && EV.tests.mineCount ? EV.tests.mineCount() : 0 }; }
function navHTML(sec) { var c = counts(); return SECS.map(function (x) { return '<a href="#study-' + x[0] + '" class="' + (x[0] === sec ? 'on' : '') + '"' + (x[0] === sec ? ' aria-current="page"' : '') + ' data-sec="' + x[0] + '"><span class="ic" aria-hidden="true">' + x[1] + '</span><b>' + x[2] + '</b><i>' + c[x[0]] + '</i></a>'; }).join(''); }
/* on the Notes and Experiments sections: a line that says a recording is being written up, or is ready */
function jobLine() {
  var j = J;
  if (j.stage === 'working') return '<div class="saMsg">🎙 <b>Knovo is writing notes from your recording.</b> ' + esc(j.note || '') + ' <a href="#study-recordings" style="color:var(--gold)">See progress</a></div>';
  if (j.stage === 'recording') return '<div class="saMsg">🎙 <b>Recording…</b> <a href="#study-recordings" style="color:var(--gold)">Go to the recording</a></div>';
  if (j.stage === 'done') return '<div class="saMsg ok">✓ <b>Notes from your recording are ready:</b> “' + esc(j.title) + '”. <a href="#study-recordings" style="color:var(--gold)">Open them in Recordings</a></div>';
  return '';
}
V.study = function (el, r) {
  var sec = r && r.sec, saved = ''; try { saved = localStorage.getItem('ev_study_sec') || ''; } catch (e) { }
  if (!sec) sec = /^(recordings|notes|experiments|create)$/.test(saved) ? saved : 'recordings';
  try { localStorage.setItem('ev_study_sec', sec); } catch (e) { }
  var S3 = SECS.filter(function (x) { return x[0] === sec; })[0];
  var h = '<div class="in page saPage"><div class="pageHead"><span class="eyebrow"><b>📒 Your own space</b></span><h1>Study area</h1><p class="sub">Four places: Recordings turns a lesson into notes, Workspace is where you write, Experiments is for practicals you design, and Create is where you make your own tests and sheets.</p></div>' +
    '<nav class="saNav" id="saNav" aria-label="Sections of the Study area">' + navHTML(sec) + '</nav><p class="saLead">' + esc(S3[3]) + '</p>';
  if (sec === 'recordings') h += '<section class="saCard hero" id="saRec" aria-live="polite"></section>' +
    '<div class="saH"><h2>Your recording notes</h2><span>Every set of notes Knovo has written from a recording. Saved on this device.</span></div><div class="saList" id="saNotes" data-kind="rec"></div>';
  else if (sec === 'notes') h += '<div id="saJob">' + jobLine() + '</div><section class="saCard" id="saWrite">' + writeHTML() + '</section>' +
    '<div class="saH"><h2>Your notes</h2><span>Everything you have written, pasted, dictated or asked Knovo to write. Saved on this device.</span></div><div class="saList" id="saNotes" data-kind="own"></div>';
  else if (sec === 'create') h += '<div id="saCreate"></div>';
  else h += '<div id="saJob">' + jobLine() + '</div><div id="saExp">' + expHTML() + '</div>';
  el.innerHTML = h + subList() + '</div>';
  var root = el.firstElementChild, rec = $('#saRec', root), write = $('#saWrite', root), notes = $('#saNotes', root);
  if (rec) paintRec(rec); if (notes) paintNotes(notes);
  if (sec === 'create' && EV.tests && EV.tests.mountMine) EV.tests.mountMine($('#saCreate', root));
  /* listeners go on this page's own element: #view itself is reused for every page */
  root.addEventListener('click', function (e) {
    if (rec && rec.contains(e.target)) return recClick(e, rec);
    if (notes && notes.contains(e.target)) return notesClick(e, notes);
    var m = e.target.closest('[data-wm]'); if (m && write) { MODE = m.dataset.wm; write.innerHTML = writeHTML(); var f = $('input,textarea', write); if (f) f.focus(); return; }
    expClick(e);
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'saFile') { var f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) takeFile(f, false); }
    if (e.target.name === 'lang') { var o = $('#saLangO', root); if (o) o.hidden = e.target.value !== 'other'; }
  });
  root.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'saNew') return newNote(e.target, write);
    if (e.target.id === 'saGo') { var f = e.target.elements; startJob({ title: f.title.value, sub: f.sub.value, hint: f.hint.value, lang: f.lang.value, langOther: f.langOther.value, from: f.from.value, to: f.to.value, summary: f.summary.checked, maxParts: Number(e.target.dataset.max) || 0 }); }
  });
  /* ask the server once whether it can take recordings */
  if (!info && L().audioReady) L().audioReady().then(function (r2) { info = r2; infoAsked = true; if (J.stage === 'idle') repaint(); }, function () { infoAsked = true; if (J.stage === 'idle') repaint(); });
  /* notes are changed in the workspace on top of this page: show the fresh list when it closes */
  var seen = '';
  var tick = setInterval(function () { if (!document.body.contains(root)) return clearInterval(tick); if (EV.wsIsOpen && EV.wsIsOpen()) { seen = 'open'; return; } if (seen === 'open') { seen = ''; if (notes) paintNotes(notes); } }, 700);
  EV.cleanup = function () { clearInterval(tick); };
};
/* leaving the site while a recording is being made or written up would lose it */
window.addEventListener('beforeunload', function (e) { if (REC || J.stage === 'working') { e.preventDefault(); e.returnValue = ''; } });
EV.study = { state: function () { return J; }, takeFile: takeFile, decode: decode, cutParts: cutParts, encode: encode };
})();
