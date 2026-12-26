/* EduVerse · boss-audio.js: every sound of the Arena, made by code on the student's own device.
   Nothing is downloaded and nothing is copied: the music motifs and the effects are synthesized with
   WebAudio the moment they are played, so every boss has its own original sound identity and there are
   no audio files and no licensing worries.

   What each boss gets
     a battle music loop (its own scale, tempo and instruments), an entrance sting, signature effects
     (its hits, its strike back, its phase surge), a defeat sound and a victory fanfare.
   Shared sounds: buttons, the 3-2-1 ticks, BEGIN, right / half-right / missed answers, combos,
   leaving and rewards.

   Controls (saved on the device in ST.boss.snd): master, music and effects volumes, and a mute.
   For other code
     EV.bossAudio.unlock()          resume audio after a user gesture (also automatic on tap/key)
     EV.bossAudio.sfx(name)         a shared sound: click, tick, go, hit, half, miss, combo, surge, leave, reward
     EV.bossAudio.enter(key)        a boss's entrance sting
     EV.bossAudio.cue(key, name)    a moment inside a cutscene (called from boss.js when the 3D says so)
     EV.bossAudio.loop(key)         start a boss's battle music
     EV.bossAudio.stopLoop()        fade the music out
     EV.bossAudio.defeat(key)       a boss's defeat sound
     EV.bossAudio.victory(key)      a boss's victory fanfare
     EV.bossAudio.vol(kind) / .setVol(kind, v)   kind: "master" | "music" | "sfx" (0..1)
     EV.bossAudio.muted() / .setMute(on)
     EV.bossAudio.settings()        { master, music, sfx, mute } */
(function () {
  "use strict";
  if (window.EVBossAudio) return;
  var EV = window.EV || {};

  /* ------------------------------------------------------------ the settings ------------------------------------------------------------ */
  var DEF = { master: 0.8, music: 0.55, sfx: 0.9, mute: false };
  function store() { try { var ST = EV.ST; if (ST) { if (!ST.boss || typeof ST.boss !== "object") ST.boss = {}; if (!ST.boss.snd || typeof ST.boss.snd !== "object") ST.boss.snd = {}; return ST.boss.snd; } } catch (e) { } return MEM; }
  var MEM = {};
  function settings() { var s = store(), o = {}, k; for (k in DEF) o[k] = s[k] == null ? DEF[k] : (k === "mute" ? !!s[k] : Math.max(0, Math.min(1, Number(s[k])))); return o; }
  function persist() { var s = store(); if (s !== MEM) { try { if (EV.save) EV.save(); } catch (e) { } } }

  /* ------------------------------------------------------------ the engine ------------------------------------------------------------ */
  var AC = null, master = null, musicG = null, sfxG = null, NOISE = null;
  function ctx() {
    if (AC) return AC;
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try {
      AC = new C();
      /* a gentle compressor glues everything together, and a small space makes it feel like a real arena */
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 3.2; comp.attack.value = .004; comp.release.value = .22;
      master = AC.createGain(); master.connect(comp); comp.connect(AC.destination);
      musicG = AC.createGain(); musicG.connect(master);
      sfxG = AC.createGain(); sfxG.connect(master);
      var dry = AC.createGain(); dry.gain.value = .86; sfxG.connect(dry); dry.connect(master);
      var dly = AC.createDelay(.5); dly.delayTime.value = .17;
      var fb = AC.createGain(); fb.gain.value = .26;
      var wet = AC.createGain(); wet.gain.value = .2;
      sfxG.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(master);
      applyVol();
      var b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      NOISE = b;
    } catch (e) { AC = null; }
    return AC;
  }
  function unlock() { var c = ctx(); if (c && c.state === "suspended") { try { c.resume(); } catch (e) { } } return !!c; }
  function applyVol() { var s = settings(); if (!AC) return; master.gain.value = s.mute ? 0 : s.master * s.master; musicG.gain.value = s.music * s.music; sfxG.gain.value = s.sfx * s.sfx; }
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) { window.addEventListener(ev, function h() { unlock(); }, { passive: true }); });

  /* midi note number -> frequency */
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* one soft oscillator note with an envelope. o: { f, f1, t, dur, type, vol, dest, slideT } */
  function tone(o) {
    if (!AC) return;
    var t0 = o.t != null ? o.t : AC.currentTime, dur = o.dur || .3;
    var os = AC.createOscillator(), g = AC.createGain();
    os.type = o.type || "sine";
    os.frequency.setValueAtTime(Math.max(20, o.f), t0);
    if (o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.slideT || dur));
    g.gain.setValueAtTime(.0001, t0);
    g.gain.linearRampToValueAtTime(o.vol || .2, t0 + (o.a || .012));
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    os.connect(g); g.connect(o.dest || sfxG);
    os.start(t0); os.stop(t0 + dur + .05);
  }
  /* filtered noise: wind, whooshes, flutters, footsteps. o: { t, dur, vol, f0, f1, q, type, dest, a } */
  function noise(o) {
    if (!AC || !NOISE) return;
    var t0 = o.t != null ? o.t : AC.currentTime, dur = o.dur || .4;
    var src = AC.createBufferSource(); src.buffer = NOISE; src.loop = true;
    var fl = AC.createBiquadFilter(); fl.type = o.type || "bandpass"; fl.Q.value = o.q || 1;
    fl.frequency.setValueAtTime(o.f0 || 800, t0);
    if (o.f1) fl.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t0 + dur);
    var g = AC.createGain();
    g.gain.setValueAtTime(.0001, t0);
    g.gain.linearRampToValueAtTime(o.vol || .2, t0 + (o.a || dur * .3));
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(fl); fl.connect(g); g.connect(o.dest || sfxG);
    src.start(t0, Math.random()); src.stop(t0 + dur + .05);
  }
  /* a row of bell-like notes. midis = midi numbers, gap seconds apart */
  function chimes(midis, o) {
    o = o || {}; var t0 = o.t != null ? o.t : (AC ? AC.currentTime : 0), gap = o.gap == null ? .12 : o.gap;
    midis.forEach(function (m, i) {
      tone({ f: hz(m), t: t0 + i * gap, dur: o.dur || .9, type: o.type || "sine", vol: o.vol || .16, dest: o.dest });
      tone({ f: hz(m) * 2.01, t: t0 + i * gap, dur: (o.dur || .9) * .6, type: "sine", vol: (o.vol || .16) * .35, dest: o.dest });
    });
  }
  function thud(f0, vol, dur, t) { tone({ f: f0 || 90, f1: 38, t: t, dur: dur || .28, type: "sine", vol: vol || .5 }); noise({ t: t, dur: .12, vol: (vol || .5) * .5, f0: 900, f1: 200, q: .8 }); }

  /* ------------------------------------------------------------ who sounds like what ------------------------------------------------------------
     root: the lowest note (midi) · scale: the notes it may sing · bpm: the speed of its battle music
     bass / lead / pad: the instruments (oscillator shapes) · arp: the little melody pattern it loops
     sting: the chord of its entrance and fanfares */
  var CAST = {
    glacius:    { root: 50, scale: [0, 3, 5, 7, 10], bpm: 72, bass: "triangle", lead: "sine", pad: "sine", arp: [0, 4, 7, 10, 7, 4], bright: 4200 },
    mole:       { root: 41, scale: [0, 2, 3, 7, 8], bpm: 96, bass: "square", lead: "triangle", pad: "triangle", arp: [0, 3, 2, 7, 3, 0], bright: 2000 },
    entropy:    { root: 57, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 112, bass: "triangle", lead: "sine", pad: "triangle", arp: [0, 4, 7, 11, 9, 7, 4, 2], bright: 5200 },
    hydra:      { root: 48, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 90, bass: "sawtooth", lead: "triangle", pad: "sine", arp: [0, 3, 7, 10, 7, 3], bright: 2600 },
    chronos:    { root: 48, scale: [0, 4, 7, 9, 12], bpm: 88, bass: "square", lead: "triangle", pad: "sawtooth", arp: [0, 7, 12, 9, 7, 4], bright: 2600 },
    kraken:     { root: 43, scale: [0, 3, 5, 6, 10], bpm: 84, bass: "sine", lead: "sine", pad: "sine", arp: [10, 6, 5, 3, 0, 3, 5, 6], bright: 3000 },
    ghost:      { root: 55, scale: [0, 2, 3, 7, 8], bpm: 66, bass: "sine", lead: "sine", pad: "sine", arp: [8, 7, 3, 2, 0, 2, 3, 7], bright: 3800 },
    dragon:     { root: 52, scale: [0, 2, 4, 7, 9], bpm: 100, bass: "sawtooth", lead: "square", pad: "triangle", arp: [0, 4, 7, 9, 7, 4], bright: 3400 },
    quadratica: { root: 55, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 92, bass: "triangle", lead: "triangle", pad: "sine", arp: [0, 2, 4, 5, 7, 9, 11, 9, 7, 4], bright: 4600 },
    spider:     { root: 47, scale: [0, 1, 5, 6, 10], bpm: 108, bass: "square", lead: "sine", pad: "triangle", arp: [0, 1, 5, 6, 10, 6, 5, 1], bright: 2800 },
    magmar:     { root: 45, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 118, bass: "sawtooth", lead: "sawtooth", pad: "triangle", arp: [0, 5, 7, 11, 8, 7, 5, 3], bright: 2200 },
    examiner:   { root: 50, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 68, bass: "sine", lead: "triangle", pad: "sawtooth", arp: [0, 7, 11, 9, 7, 4], bright: 3600 }
  };
  function cast(key) { return CAST[key] || CAST.examiner; }

  /* ------------------------------------------------------------ the battle music ------------------------------------------------------------
     A small loop made on the fly: a bass note each bar, the boss's little melody above it, a soft pad. */
  var LP = null;      /* { key, step, next, timer } */
  function stopLoop(fade) {
    if (!LP) return; var old = LP; LP = null;
    clearInterval(old.timer);
    if (AC && old.g) { var t = AC.currentTime; old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(.0001, t + (fade || .8)); }
  }
  function loop(key) {
    var c = cast(key); if (!c || !unlock()) return;
    if (LP && LP.key === key) return;
    stopLoop(.5);
    var g = AC.createGain(); g.gain.value = .0001; g.connect(musicG);
    g.gain.linearRampToValueAtTime(.9, AC.currentTime + 1.2);
    var st = { key: key, c: c, g: g, step: 0, next: AC.currentTime + .1, timer: 0 };
    var stepDur = 60 / c.bpm / 2;          /* eighth notes */
    function schedule() {
      if (LP !== st) return;
      while (st.next < AC.currentTime + .6) {
        var t = st.next, s16 = st.step % 16, bar = Math.floor(st.step / 8) % 2, ai = st.step % c.arp.length;
        if (s16 === 0) tone({ f: hz(c.root + (bar ? c.scale[c.scale.length - 1] - 12 : 0)), t: t, dur: stepDur * 7, type: c.bass, vol: .34, dest: g, a: .03 });
        if (s16 === 0) { [0, 2, 4].forEach(function (ix) { var n = c.scale[ix % c.scale.length]; tone({ f: hz(c.root + 12 + n), t: t, dur: stepDur * 14, type: c.pad, vol: .05, dest: g, a: .6 }); }); }
        if (st.step % 2 === 0) {
          var n = c.arp[ai % c.arp.length];
          tone({ f: hz(c.root + 24 + n), t: t, dur: stepDur * 1.8, type: c.lead, vol: .12, dest: g });
        }
        if (s16 === 12) noise({ t: t, dur: .18, vol: .05, f0: c.bright, q: 2, dest: g });
        st.step++; st.next += stepDur;
      }
    }
    st.timer = setInterval(schedule, 180); schedule();
    LP = st;
  }

  /* ------------------------------------------------------------ shared sounds ------------------------------------------------------------ */
  var SHARED = {
    click: function (t) { tone({ f: 660, f1: 520, t: t, dur: .07, type: "triangle", vol: .14 }); },
    confirm: function (t) { chimes([76, 81], { t: t, gap: .07, dur: .3, vol: .12 }); },
    tick: function (t) { tone({ f: 880, t: t, dur: .09, type: "square", vol: .1 }); tone({ f: 1760, t: t, dur: .05, type: "sine", vol: .05 }); },
    go: function (t) { thud(120, .4, .3, t); chimes([69, 76, 81], { t: t, gap: .05, dur: .7, vol: .16 }); noise({ t: t, dur: .3, vol: .1, f0: 2000, f1: 6000, q: 1 }); },
    hit: function (t) { thud(150, .42, .22, t); noise({ t: t, dur: .2, vol: .16, f0: 3000, f1: 900, q: 1.4 }); chimes([88], { t: t, dur: .4, vol: .1 }); },
    half: function (t) { tone({ f: 520, t: t, dur: .14, type: "triangle", vol: .14 }); tone({ f: 660, t: t + .08, dur: .2, type: "triangle", vol: .12 }); },
    miss: function (t) { tone({ f: 160, f1: 70, t: t, dur: .5, type: "sawtooth", vol: .2 }); noise({ t: t, dur: .3, vol: .14, f0: 500, f1: 120, q: 1 }); },
    combo: function (t) { chimes([81, 85, 88], { t: t, gap: .05, dur: .35, vol: .1 }); },
    surge: function (t) { tone({ f: 80, f1: 220, t: t, dur: .6, type: "sawtooth", vol: .22 }); noise({ t: t, dur: .6, vol: .12, f0: 300, f1: 2400, q: 1.2 }); },
    leave: function (t) { tone({ f: 440, f1: 330, t: t, dur: .18, type: "triangle", vol: .12 }); },
    reward: function (t) { chimes([76, 80, 83, 88], { t: t, gap: .08, dur: .8, vol: .14 }); }
  };
  function sfx(name) { if (!unlock()) return; var f = SHARED[name]; if (f) f(AC.currentTime + .01); }

  /* ------------------------------------------------------------ per-boss signatures ------------------------------------------------------------ */
  /* the entrance sting: one recognisable gesture per creature */
  var ENTER = {
    glacius: function (t) { /* the Frost Warden rises: a dark drone, a slow frozen climb, then the deep boom */
      [38, 50, 57].forEach(function (m, i) { tone({ f: hz(m), t: t, dur: 3.8, type: i ? "triangle" : "sine", vol: i ? .1 : .22, a: 1.2 + i * .3 }); });
      noise({ t: t, dur: 3.4, vol: .2, f0: 200, f1: 1100, q: .6, a: 1.4 });
      [62, 65, 69, 74].forEach(function (m, i) { tone({ f: hz(m), t: t + .8 + i * .5, dur: 1.1, type: "triangle", vol: .09, a: .1 }); });
      thud(46, .55, .7, t + 3.1); chimes([86, 91, 98], { t: t + 2.4, gap: .3, dur: 2, vol: .13 });
    },
    mole: function (t) { noise({ t: t, dur: 1.4, vol: .3, f0: 200, f1: 900, q: 1, a: .2 }); for (var i = 0; i < 5; i++) thud(80 + i * 8, .3, .2, t + .3 + i * .18); chimes([65, 72], { t: t + 1.3, gap: .12, dur: .7, vol: .12 }); },
    entropy: function (t) { noise({ t: t, dur: 2.2, vol: .22, f0: 1200, f1: 5000, q: .8, a: .5 }); for (var i = 0; i < 6; i++) noise({ t: t + .2 + i * .22, dur: .16, vol: .12, f0: 2400, q: 3 }); chimes([81, 85, 88, 93], { t: t + .9, gap: .14, dur: 1, vol: .12 }); },
    hydra: function (t) { for (var i = 0; i < 3; i++) { noise({ t: t + i * .5, dur: .5, vol: .2, f0: 700 + i * 300, f1: 300, q: 1.4 }); thud(90, .3, .3, t + i * .5); } chimes([72, 75, 79], { t: t + 1.5, gap: .16, dur: .9, vol: .12 }); },
    kraken: function (t) { noise({ t: t, dur: 2.4, vol: .2, f0: 250, f1: 700, q: 1, a: .8 }); for (var i = 0; i < 9; i++) tone({ f: 300 + Math.random() * 500, f1: 700 + Math.random() * 500, t: t + .3 + i * .18, dur: .22, type: "sine", vol: .08 }); chimes([67, 70, 77], { t: t + 1.6, gap: .18, dur: 1.1, vol: .12 }); },
    chronos: function (t) { [60, 64, 67, 72].forEach(function (m, i) { tone({ f: hz(m), t: t + i * .22, dur: .8, type: "sawtooth", vol: .1, a: .03 }); tone({ f: hz(m + 12), t: t + i * .22, dur: .7, type: "square", vol: .04 }); }); for (var j = 0; j < 6; j++) noise({ t: t + .9 + j * .15, dur: .14, vol: .08, f0: 2200, q: 2.4 }); chimes([84, 79, 72], { t: t + 1.6, gap: .2, dur: 1.6, vol: .12 }); },
    ghost: function (t) { chimes([79, 74, 67], { t: t, gap: .3, dur: 2.2, vol: .12 }); tone({ f: 220, f1: 180, t: t + .4, dur: 2.4, type: "sine", vol: .1, slideT: 2 }); noise({ t: t, dur: 2.6, vol: .1, f0: 900, f1: 400, q: .7, a: 1 }); },
    dragon: function (t) { noise({ t: t, dur: 1.8, vol: .28, f0: 400, f1: 2600, q: .8, a: .3 }); tone({ f: 98, f1: 65, t: t + .5, dur: 1.4, type: "sawtooth", vol: .26, slideT: 1.2 }); chimes([76, 83], { t: t + 1.4, gap: .1, dur: .8, vol: .12 }); },
    quadratica: function (t) { chimes([79, 83, 86, 91], { t: t, gap: .13, dur: .9, vol: .12 }); tone({ f: 392, t: t + .7, dur: 1.2, type: "triangle", vol: .1 }); noise({ t: t, dur: 1, vol: .1, f0: 3000, f1: 6000, q: 2 }); },
    spider: function (t) { for (var i = 0; i < 7; i++) tone({ f: 1200 + (i % 3) * 500, t: t + i * .11, dur: .08, type: "sine", vol: .07 }); tone({ f: 70, f1: 50, t: t + .8, dur: 1, type: "square", vol: .18 }); noise({ t: t + .8, dur: .8, vol: .12, f0: 4000, f1: 900, q: 2 }); },
    magmar: function (t) { for (var i = 0; i < 4; i++) thud(70 + i * 10, .42, .35, t + i * .3); noise({ t: t, dur: 2.2, vol: .2, f0: 150, f1: 800, q: .8, a: .4 }); tone({ f: 110, f1: 82, t: t + 1.2, dur: 1.4, type: "sawtooth", vol: .22 }); },
    examiner: function (t) { /* the Grand Examiner descends: a violet choir, a golden ring, the staff's resonance */
      [50, 57, 62, 66].forEach(function (m) { tone({ f: hz(m), t: t, dur: 3.6, type: "sawtooth", vol: .05, a: 1.5 }); tone({ f: hz(m) * 1.003, t: t, dur: 3.6, type: "sawtooth", vol: .05, a: 1.5 }); });
      [62, 66, 69, 74, 78].forEach(function (m, i) { tone({ f: hz(m), t: t + .9 + i * .4, dur: 1.2, type: "triangle", vol: .08, a: .08 }); });
      thud(48, .55, .8, t + 3.0); chimes([86, 93], { t: t + 2.6, gap: .3, dur: 2.2, vol: .12 });
    }
  };
  function enter(key) { if (!unlock()) return; var f = ENTER[key]; if (f) f(AC.currentTime + .02); }

  /* ------------------------------------------------------------ per-boss cue sets ------------------------------------------------------------
     Moments inside a cutscene. A boss with its own set here gets a fully custom sound for each moment;
     everyone else uses the shared set below. */
  var CUESPEC = {
    glacius: {
      /* the deep rumble of waking ice */
      rumble: function (t) { tone({ f: 38, t: t, dur: 3.4, type: "sine", vol: .4, a: .8 }); tone({ f: 57, t: t + .2, dur: 3, type: "triangle", vol: .14, a: .9 }); noise({ t: t, dur: 3.2, vol: .1, f0: 120, f1: 320, q: .7, a: 1.1 }); },
      /* ice crackling, close and sharp */
      crack: function (t) { for (var i = 0; i < 7; i++) noise({ t: t + i * (.09 + Math.random() * .12), dur: .06 + Math.random() * .07, vol: .16, f0: 1800 + Math.random() * 3200, q: 4 }); },
      /* one body part slamming into place */
      slam: function (t) { thud(64, .55, .4, t); noise({ t: t, dur: .3, vol: .2, f0: 600, f1: 160, q: 1 }); chimes([103], { t: t + .03, dur: .7, vol: .08 }); },
      /* cold wind, slower and lower than usual */
      wind: function (t) { noise({ t: t, dur: 3.6, vol: .3, f0: 160, f1: 900, q: .55, a: 1.3 }); noise({ t: t + .6, dur: 2.6, vol: .12, f0: 500, f1: 1800, q: 1.2, a: 1 }); },
      /* crystalline chimes */
      chime: function (t) { chimes([96, 103, 108], { t: t, gap: .07, dur: 1.4, vol: .11 }); tone({ f: hz(115), t: t + .05, dur: 1.6, type: "sine", vol: .04 }); },
      /* the eyes snap open */
      eyes: function (t) { chimes([103, 110], { t: t, gap: .05, dur: .9, vol: .18 }); thud(48, .55, .5, t); tone({ f: hz(79), f1: hz(103), t: t, dur: .5, type: "triangle", vol: .1 }); },
      /* one heavy frozen step */
      step: function (t) { thud(46, .75, .7, t); tone({ f: 30, t: t + .05, dur: 1.1, type: "sine", vol: .3 }); noise({ t: t, dur: .55, vol: .26, f0: 420, f1: 90, q: .9 }); chimes([108], { t: t + .08, dur: 1.1, vol: .07 }); },
      roar: function (t) { tone({ f: 55, f1: 34, t: t, dur: 1.2, type: "sawtooth", vol: .3, slideT: 1 }); noise({ t: t, dur: .9, vol: .2, f0: 300, f1: 1200, q: .8 }); chimes([96, 103], { t: t + .3, gap: .1, dur: .8, vol: .08 }); },
      flash: function (t) { chimes([108], { t: t, dur: .8, vol: .1 }); noise({ t: t, dur: .3, vol: .1, f0: 5000, q: 1.2 }); },
      hit1: function (t) { SHARED.hit(t); },
      hit2: function (t) { SHARED.hit(t); chimes([100], { t: t + .04, dur: .4, vol: .08 }); },
      hit3: function (t) { SHARED.hit(t); chimes([100, 105], { t: t + .04, gap: .06, dur: .45, vol: .09 }); },
      /* it breaks into glowing snow: a glassy shatter, then a long soft shimmer */
      break: function (t) { for (var i = 0; i < 10; i++) tone({ f: hz(96 + (i % 5) * 3 - i), t: t + i * .05, dur: .7, type: "sine", vol: .1 }); thud(52, .6, .6, t); noise({ t: t, dur: 1.6, vol: .22, f0: 3600, f1: 700, q: .9, a: .1 }); },
      shimmer: function (t) { chimes([103, 108, 112, 115], { t: t, gap: .2, dur: 2.2, vol: .1 }); noise({ t: t, dur: 2.6, vol: .08, f0: 6000, f1: 9000, q: 2, a: .8 }); },
      /* the one crystal that stays behind */
      crystal: function (t) { chimes([110], { t: t, dur: 2.4, vol: .2 }); tone({ f: hz(110) * 1.005, t: t, dur: 2.4, type: "sine", vol: .06, a: .3 }); thud(60, .3, .5, t); },
      cup: function (t) { SHARED.reward(t); },
      land: function (t) { thud(65, .5, .4, t); },
      strike: function (t) { SHARED.miss(t); },
      stagger: function (t) { SHARED.hit(t); SHARED.combo(t + .1); },
      clash: function (t) { SHARED.hit(t); }
    },
    examiner: {
      wind: function (t) { [50, 57, 62].forEach(function (m, i) { tone({ f: hz(m), t: t, dur: 3.6, type: "sawtooth", vol: .05, a: 1.4 }); tone({ f: hz(m) * 1.004, t: t, dur: 3.6, type: "sawtooth", vol: .05, a: 1.4 }); }); noise({ t: t, dur: 3, vol: .08, f0: 300, f1: 900, q: .7, a: 1.2 }); },
      chime: function (t) { chimes([86, 90, 93], { t: t, gap: .1, dur: 1.5, vol: .1 }); },
      eyes: function (t) { tone({ f: hz(74), t: t, dur: 2.2, type: "sine", vol: .14, a: .02 }); tone({ f: hz(148), t: t, dur: 2.2, type: "sine", vol: .07, a: .02 }); thud(52, .5, .6, t); chimes([98], { t: t + .05, dur: 1.6, vol: .1 }); },
      roar: function (t) { [62, 66, 69, 74].forEach(function (m, i) { tone({ f: hz(m), t: t + i * .18, dur: 1.2, type: "triangle", vol: .1, a: .06 }); }); thud(50, .5, .7, t + .7); },
      break: function (t) { chimes([93, 86, 81, 74], { t: t, gap: .2, dur: 1.8, vol: .12 }); [50, 57].forEach(function (m) { tone({ f: hz(m), f1: hz(m - 12), t: t + .3, dur: 2.6, type: "sawtooth", vol: .05, slideT: 2.2 }); }); },
      shimmer: function (t) { chimes([90, 93, 98], { t: t, gap: .18, dur: 2, vol: .1 }); },
      crystal: function (t) { chimes([98, 105], { t: t, gap: .2, dur: 2.4, vol: .15 }); thud(58, .35, .6, t); },
      cup: function (t) { SHARED.reward(t); },
      land: function (t) { thud(60, .5, .5, t); },
      strike: function (t) { SHARED.miss(t); },
      stagger: function (t) { SHARED.hit(t); SHARED.combo(t + .1); },
      clash: function (t) { SHARED.hit(t); }
    }
  };
  /* moments inside a cutscene, called when the 3D picture reaches them */
  function cue(key, name) {
    if (!unlock()) return; var t = AC.currentTime + .01;
    var spec = CUESPEC[key];
    if (spec && spec[name]) { spec[name](t); return; }
    switch (name) {
      case "wind": noise({ t: t, dur: 2.8, vol: .26, f0: 250, f1: 1600, q: .6, a: 1 }); break;
      case "chime": chimes([91, 95, 98], { t: t, gap: .09, dur: 1.2, vol: .1 }); break;
      case "step": thud(55, .6, .5, t); noise({ t: t, dur: .4, vol: .18, f0: 400, f1: 120, q: 1 }); chimes([98], { t: t + .05, dur: .9, vol: .07 }); break;
      case "eyes": chimes([98, 105], { t: t, gap: .08, dur: 1.4, vol: .12 }); break;
      case "roar": SHARED.surge(t); break;
      case "flash": chimes([88], { t: t, dur: .5, vol: .08 }); noise({ t: t, dur: .25, vol: .08, f0: 4000, q: 1 }); break;
      case "hit1": SHARED.hit(t); break;
      case "hit2": SHARED.hit(t); chimes([84], { t: t + .03, dur: .3, vol: .07 }); break;
      case "hit3": SHARED.hit(t); chimes([84, 88], { t: t + .03, gap: .05, dur: .35, vol: .08 }); break;
      case "break": thud(60, .6, .6, t); noise({ t: t, dur: 1.2, vol: .24, f0: 2600, f1: 500, q: .8 }); chimes([98, 93, 86], { t: t + .1, gap: .12, dur: 1.4, vol: .12 }); break;
      case "shimmer": chimes([91, 95, 98, 103], { t: t, gap: .16, dur: 1.8, vol: .1 }); noise({ t: t, dur: 2, vol: .08, f0: 5000, f1: 8000, q: 2 }); break;
      case "cup": SHARED.reward(t); break;
      case "strike": SHARED.miss(t); break;
      case "stagger": SHARED.hit(t); SHARED.combo(t + .1); break;
      case "clash": SHARED.hit(t); break;
      case "land": thud(75, .5, .4, t); break;
    }
  }

  /* the defeat: the creature comes apart, each in its own way */
  var DEFEAT = {
    glacius: function (t) { /* it melts into glowing snow: a long glassy fall, soft wind, one crystal stays */
      for (var i = 0; i < 9; i++) tone({ f: hz(103 - i * 3), t: t + i * .22, dur: 1.6, type: "sine", vol: .1 });
      noise({ t: t + .3, dur: 3.2, vol: .12, f0: 5500, f1: 1600, q: 1.2, a: .9 });
      chimes([110], { t: t + 2.4, dur: 2.8, vol: .16 });
      tone({ f: hz(62), t: t + 2.2, dur: 2.6, type: "triangle", vol: .05, a: .7 });
    },
    mole: function (t) { for (var i = 0; i < 6; i++) thud(90 - i * 6, .24, .25, t + i * .16); chimes([72, 65, 60], { t: t + 1, gap: .25, dur: 1.4, vol: .1 }); },
    entropy: function (t) { for (var i = 0; i < 10; i++) noise({ t: t + i * .16, dur: .2, vol: .1, f0: 2000 + (i % 4) * 800, q: 3 }); chimes([93, 88, 85, 81], { t: t + .8, gap: .2, dur: 1.6, vol: .1 }); },
    hydra: function (t) { for (var i = 0; i < 4; i++) noise({ t: t + i * .35, dur: .45, vol: .16, f0: 900 - i * 150, f1: 250, q: 1.2 }); chimes([79, 75, 72], { t: t + 1.2, gap: .2, dur: 1.3, vol: .1 }); },
    kraken: function (t) { for (var i = 0; i < 12; i++) tone({ f: 500 - i * 25, f1: 200, t: t + i * .13, dur: .25, type: "sine", vol: .07 }); chimes([77, 70, 67], { t: t + 1.4, gap: .22, dur: 1.6, vol: .1 }); },
    chronos: function (t) { chimes([72, 67, 64, 60], { t: t, gap: .26, dur: 2, vol: .12 }); for (var j = 0; j < 8; j++) noise({ t: t + .4 + j * .17, dur: .18, vol: .07, f0: 1800, q: 2 }); tone({ f: hz(48), f1: hz(36), t: t + 1.2, dur: 2.4, type: "square", vol: .08, slideT: 2 }); },
    ghost: function (t) { chimes([67, 62, 55], { t: t, gap: .45, dur: 3, vol: .1 }); tone({ f: 180, f1: 90, t: t + .6, dur: 2.6, type: "sine", vol: .08, slideT: 2.2 }); },
    dragon: function (t) { tone({ f: 130, f1: 55, t: t, dur: 1.6, type: "sawtooth", vol: .2, slideT: 1.4 }); for (var i = 0; i < 5; i++) noise({ t: t + .3 + i * .2, dur: .3, vol: .1, f0: 1500, f1: 500, q: 1 }); chimes([83, 76, 71], { t: t + 1.2, gap: .2, dur: 1.4, vol: .1 }); },
    quadratica: function (t) { chimes([91, 86, 83, 79, 74], { t: t, gap: .18, dur: 1.5, vol: .1 }); tone({ f: 392, f1: 196, t: t + .8, dur: 1.8, type: "triangle", vol: .1 }); },
    spider: function (t) { for (var i = 0; i < 9; i++) tone({ f: 1400 - i * 130, t: t + i * .1, dur: .1, type: "sine", vol: .06 }); tone({ f: 60, f1: 40, t: t + .9, dur: 1.4, type: "square", vol: .14 }); },
    magmar: function (t) { for (var i = 0; i < 5; i++) thud(75 - i * 7, .3, .4, t + i * .25); noise({ t: t + .5, dur: 2, vol: .14, f0: 600, f1: 120, q: 1 }); chimes([63, 58, 51], { t: t + 1.2, gap: .25, dur: 1.5, vol: .1 }); },
    examiner: function (t) { /* the ring arcs into a crown, he bows, and fades into purple-gold */
      chimes([93, 86, 81, 74], { t: t, gap: .3, dur: 2.4, vol: .12 });
      [62, 57, 50].forEach(function (m, i) { tone({ f: hz(m), t: t + .4 + i * .5, dur: 2.4, type: "sawtooth", vol: .05, a: .5 }); });
      chimes([98, 105], { t: t + 2.6, gap: .25, dur: 2.6, vol: .14 });
      tone({ f: hz(50), f1: hz(38), t: t + .8, dur: 3, type: "triangle", vol: .05, slideT: 2.6 });
    }
  };
  function defeat(key) { if (!unlock()) return; var f = DEFEAT[key]; if (f) f(AC.currentTime + .02); }

  /* the victory fanfare: bright, short, and in the boss's own scale */
  function victory(key) {
    if (!unlock()) return; var c = cast(key); if (!c) return; var t = AC.currentTime + .02;
    var seq = [0, 4, 7, 12].map(function (n) { return c.root + 24 + (c.scale[n % c.scale.length] + 12 * Math.floor(n / c.scale.length)); });
    chimes(seq, { t: t, gap: .13, dur: 1, vol: .16 });
    chimes([c.root + 36, c.root + 43], { t: t + .62, gap: .16, dur: 1.8, vol: .14 });
    [0, 2, 4].forEach(function (ix) { tone({ f: hz(c.root + 12 + c.scale[ix % c.scale.length]), t: t + .62, dur: 2.6, type: c.pad, vol: .06, a: .25 }); });
    noise({ t: t + .55, dur: .9, vol: .06, f0: 6000, q: 1.4 });
    thud(100, .3, .4, t + .62);
  }

  /* ------------------------------------------------------------ the controls ------------------------------------------------------------ */
  function vol(kind) { return settings()[kind]; }
  function setVol(kind, v) { var s = store(); s[kind] = Math.max(0, Math.min(1, Number(v))); applyVol(); persist(); }
  function muted() { return settings().mute; }
  function setMute(on) { var s = store(); s.mute = !!on; applyVol(); if (on) stopSay(); persist(); }

  /* ------------------------------------------------------------ creature voices ------------------------------------------------------------
     Each boss talks in its own synthesized voice: no real words, but full of character. The words it "says"
     always appear on screen as text at the same moment. */
  var VOICE = {
    glacius:    { f: 85,  type: "sawtooth", rate: .19, harm: .5,  drop: .6,  vol: .34 },
    mole:       { f: 130, type: "sine",     rate: .3,  harm: .4,  drop: .75, vol: .3 },
    entropy:    { f: 660, type: "sine",     rate: .09, harm: .5,  drop: 1.15, vol: .22 },
    hydra:      { f: 210, type: "triangle", rate: .14, harm: .45, drop: .85, vol: .3 },
    chronos:    { f: 150, type: "square",   rate: .17, harm: .35, drop: .8,  vol: .26 },
    kraken:     { f: 190, type: "sine",     rate: .13, harm: .5,  drop: .9,  vol: .3 },
    ghost:      { f: 320, type: "sine",     rate: .22, harm: .45, drop: .7,  vol: .24 },
    dragon:     { f: 240, type: "sawtooth", rate: .12, harm: .5,  drop: .8,  vol: .3 },
    quadratica: { f: 380, type: "triangle", rate: .13, harm: .5,  drop: 1.0, vol: .26 },
    spider:     { f: 520, type: "square",   rate: .08, harm: 0,   drop: 1.0, vol: .2 },
    magmar:     { f: 110, type: "sawtooth", rate: .15, harm: .5,  drop: .7,  vol: .32 },
    examiner:   { f: 170, type: "triangle", rate: .2,  harm: .45, drop: .85, vol: .28 }
  };
  /* a single spoken syllable: a voiced pitch through vowel filters, so it sounds like real talking */
  var VOW = [[700, 1220], [300, 2300], [430, 820], [520, 1750], [500, 1000], [350, 600]];
  function formant(f0, f1, t, dur, type, vow, vol) {
    var os = AC.createOscillator(); os.type = type;
    os.frequency.setValueAtTime(Math.max(30, f0), t);
    os.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    var vib = AC.createOscillator(), vibG = AC.createGain(); vib.frequency.value = 5.5; vibG.gain.value = f0 * .05;
    vib.connect(vibG); vibG.connect(os.frequency);
    var b1 = AC.createBiquadFilter(); b1.type = "bandpass"; b1.frequency.value = vow[0]; b1.Q.value = 5;
    var b2 = AC.createBiquadFilter(); b2.type = "bandpass"; b2.frequency.value = vow[1]; b2.Q.value = 8;
    var g = AC.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .025); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    os.connect(b1); b1.connect(g); os.connect(b2); b2.connect(g); g.connect(sfxG);
    os.start(t); os.stop(t + dur + .06); vib.start(t); vib.stop(t + dur + .06);
  }
  /* a short "sentence" in the boss's own voice: syllables shaped like speech, matched to the words on screen */
  function talk(key, dur, words) {
    if (!unlock()) return;
    var v = VOICE[key] || VOICE.examiner, t = AC.currentTime + .03, end = t + (dur || 1.4);
    var n = Math.max(3, Math.min(16, Math.round((words || 6) * 1.4))), step = (end - t) / n;
    for (var i = 0; i < n; i++) {
      var t0 = t + i * step + Math.random() * step * .18, d = Math.min(step * 1.1, step * (.65 + Math.random() * .5));
      var f = v.f * (.88 + Math.random() * .3) * (1 + Math.sin(i / n * Math.PI) * .12);
      formant(f, f * v.drop, t0, d, v.type, VOW[(i * 7 + String(key).length) % VOW.length], v.vol * 1.35 * (.85 + Math.random() * .35));
      if (Math.random() < .5) noise({ t: t0 - .012, dur: .045, vol: .1, f0: 1100 + Math.random() * 2200, q: 2 });
    }
  }

  /* ------------------------------------------------------------ real spoken words ------------------------------------------------------------
     Each boss really says its line, in its own voice: the device's speech, tuned per creature (pitch and pace).
     Returns roughly how many seconds the line takes, or 0 when speech is not possible. */
  var SAY = {
    glacius:    { pitch: .12, rate: .76 },
    mole:       { pitch: .5,  rate: .7 },
    entropy:    { pitch: 1.5, rate: 1.1 },
    hydra:      { pitch: .7,  rate: .92 },
    chronos:    { pitch: .45, rate: .85 },
    kraken:     { pitch: .38, rate: .8 },
    ghost:      { pitch: .85, rate: .78 },
    dragon:     { pitch: .8,  rate: .98 },
    quadratica: { pitch: 1.25, rate: .98 },
    spider:     { pitch: 1.05, rate: 1.2 },
    magmar:     { pitch: .3,  rate: .84 },
    examiner:   { pitch: .5,  rate: .84 }
  };
  var voiceOf = null;
  function say(key, text) {
    try {
      var SS = window.speechSynthesis; if (!SS) return 0;
      var st = settings(); if (st.mute || st.master <= 0 || st.sfx <= 0) return 0;
      SS.cancel();
      var u = new SpeechSynthesisUtterance(text), v = SAY[key] || SAY.examiner;
      u.pitch = v.pitch; u.rate = v.rate; u.volume = Math.max(0, Math.min(1, st.sfx * st.master * 1.2));
      if (voiceOf === null) { var vs = SS.getVoices(); voiceOf = vs.filter(function (x) { return /^en(-|_|$)/i.test(x.lang); })[0] || vs[0] || undefined; }
      if (voiceOf) u.voice = voiceOf;
      SS.speak(u);
      return Math.max(1.2, text.split(/\s+/).length / (2.9 * v.rate));
    } catch (e) { return 0; }
  }
  function stopSay() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { } }

  window.EVBossAudio = {
    unlock: unlock, ready: function () { return !!AC; },
    sfx: sfx, enter: enter, cue: cue, loop: loop, stopLoop: stopLoop, defeat: defeat, victory: victory, talk: talk, say: say, stopSay: stopSay,
    vol: vol, setVol: setVol, muted: muted, setMute: setMute, settings: settings
  };
})();
