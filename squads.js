/* EduVerse · squads.js: the Squads hub (#squad). Needs server-changes/squads.sql, and squads-public.sql for squads of 15,
   public squads, emblems, mottos and the owner's tools.
   A student WITHOUT a squad sees, in this order:
     Find a public squad   the public list (search by name, "Show more"), one tap to join, a Report button on every squad
     Join with a code      the 6-letter invite code, as before
     Create a squad        name, emblem, colour, optional motto, then "public" or "invite only"
   A student WITH a squad sees the hub:
     My squad          the squad's crest, motto and kind, the shared weekly goal with a countdown, the invite code, the
                       members (with their online mark and this week's XP), the settings. The OWNER also gets: public /
                       invite only, emblem and motto, a new invite code, and for each member "Make owner" and "Remove".
     Squad challenges  the card of challenge.js (needs squad-challenges.sql)
     Study hall        who of the squad is studying right now, the squad's focus minutes this week, "Enter the study hall"
                       (data from hall.js / hall.sql; without them this section says "almost ready" or is left out)
     Top squads        this week's XP table
   Time: a week is the same for every student (Monday 00:00 to Monday 00:00, world time). The page never names a time
   zone: it shows a countdown, or the moment on the student's own clock.
   Older server: when squads-public.sql has not been run yet the page still works as before (create, join with a code,
   the hub) and the new parts say they are almost ready.
   The page is drawn once (page head + #sqBody); later only #sqBody, or one section of it, is drawn again, so whatever
   another file puts above or inside the page head stays. Also here: the squad card of the dashboard (dashlayout.js reads it). */
(function () {
"use strict";
var EV = window.EV, $ = EV.$, esc = EV.esc, V = EV.views, LV = window.EVLive;
if (!EV || !LV || !LV.rpc) return;
var MAX = 15, MAX_OLD = 10;                     /* members in one squad: the server says the real number (squads-public.sql); 10 was the number before it */
var MOTTO_MAX = 60, REMOVED_DAYS = 7;
var GOALS = [800, 1500, 2500, 4000, 6000, 8000, 10000];
function rpc(name, body) {
  return LV.rpc(name, body || {}).catch(function (e) {
    var missing = e.status === 404 || e.code === "PGRST202" || /could not find|schema cache/i.test(e.message || "");
    var x = new Error(missing ? "setup" : (e.message || "Something went wrong")); x.setup = missing; throw x;
  });
}
function siteUrl() { return location.origin + location.pathname.replace(/index\.html$/, ""); }
function n(x) { return Number(x || 0).toLocaleString("en-US"); }
function plural(k, w) { return k + " " + w + (k === 1 ? "" : "s"); }
function dur(min) { return EV.hall && EV.hall.dur ? EV.hall.dur(min) : Math.max(0, Math.floor(Number(min) || 0)) + " min"; }
var STATE = { sq: undefined, top: [], board: null, err: "", busy: false, hall: null, timer: 0, el: null, isNew: undefined, chName: "", chFresh: false,
  form: { name: "", motto: "", code: "", emblem: "", color: "" },
  pub: { st: "", q: "", typed: "", rows: [], page: 0, total: 0, more: false, max: 0, left: null, nextAt: null, busyId: "", ask: "", seq: 0 },
  man: { key: "", step: "" }, edit: null };

/* ------------------------------------------------------------------ time: one week for everyone, shown on the student's own clock ------------------------------------------------------------------ */
/* the moment this week ends (the next Monday 00:00 in world time), from the device clock */
function weekEnd() { var d = new Date(), dow = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow + 7); }
function inText(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60; return d ? d + " d " + h + " h" : h ? h + " h " + mi + " min" : mi + " min"; }
function weekLeft() { return inText(weekEnd() - Date.now()); }
/* a moment on the student's own clock, never with a zone name: "3:40 PM" today, "Thu 3:40 PM" on another day */
function clockText(ms) {
  var d = new Date(ms), same = d.toDateString() === new Date().toDateString();
  try { return same ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }); } catch (e) { return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); }
}
function dayText(ms) { var d = new Date(ms); try { return d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return d.toDateString(); } }

/* ------------------------------------------------------------------ emblems: a fixed set, drawn here (no uploads) ------------------------------------------------------------------ */
/* the ids and their order are the same as in eduverse_squad__cfg() (squads-public.sql) */
var COLORS = { gold: "#f0b429", teal: "#2fe0cd", green: "#5ee39a", rose: "#ff8fa3", blue: "#7fb2ff", violet: "#c4a1ff" };
var COLOR_NAMES = { gold: "Gold", teal: "Teal", green: "Green", rose: "Rose", blue: "Blue", violet: "Violet" };
var LINE = ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
var EMBLEMS = {
  star: ["Star", '<path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/>'],
  bolt: ["Lightning", '<path d="M13.6 2 5 13.4h5.3L9.2 22 19 9.9h-5.6z"/>'],
  flame: ["Flame", '<path d="M12.6 2c.5 3.3 5 5.4 5 10.6a5.6 5.6 0 0 1-11.2 0c0-2.2.9-3.9 2.1-5.1.2 1.7.9 2.8 1.9 3.3C10 7.5 11 4.5 12.6 2z"/>'],
  book: ["Book", '<path d="M3 5.6c2.8-1.1 5.7-.9 8.2.7v13.5c-2.5-1.6-5.4-1.8-8.2-.7zM21 5.6c-2.8-1.1-5.7-.9-8.2.7v13.5c2.5-1.6 5.4-1.8 8.2-.7z"/>'],
  crown: ["Crown", '<path d="M3 7.5l4.6 4.1L12 4.4l4.4 7.2L21 7.5l-1.7 9.3H4.7zM4.7 18.3h14.6v2.2H4.7z"/>'],
  leaf: ["Leaf", '<path d="M20.2 3.4C11 3.3 4.8 8.4 4.8 15.2c0 1 .2 2 .5 2.9l-1.9 1.9 1.3 1.3 2-2c.9.4 1.9.6 3 .6 6.7 0 11-6.3 10.5-16.5z"/>'],
  atom: ["Atom", '<g' + LINE + ' stroke-width="1.5"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></g><circle cx="12" cy="12" r="2"/>'],
  peak: ["Mountain", '<path d="M1.8 20 9 6.5l3.3 6.1 2.5-3.6L22.2 20z"/>'],
  moon: ["Moon", '<path d="M20.5 14.3A8.6 8.6 0 1 1 9.7 3.5a7 7 0 0 0 10.8 10.8z"/>'],
  sun: ["Sun", '<circle cx="12" cy="12" r="4.3"/><g' + LINE + ' stroke-width="2"><path d="M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6M5.1 5.1l1.8 1.8M17.1 17.1l1.8 1.8M5.1 18.9l1.8-1.8M17.1 6.9l1.8-1.8"/></g>'],
  gem: ["Gem", '<path d="M7 3.5h10l4.5 5.8L12 21 2.5 9.3z" fill-opacity=".35"/><path' + LINE + ' stroke-width="1.6" d="M7 3.5h10l4.5 5.8L12 21 2.5 9.3zM2.5 9.3h19M9 9.3 12 21l3-11.7M7 3.5l2 5.8 3-5.8 3 5.8 2-5.8"/>'],
  rocket: ["Rocket", '<path fill-rule="evenodd" d="M12 1.8c3.3 2.4 4.9 5.9 4.9 9.5 0 1.7-.3 3.2-.8 4.4H7.9c-.5-1.2-.8-2.7-.8-4.4 0-3.6 1.6-7.1 4.9-9.5zm0 6.4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z"/><path d="M6.3 12.8 3.8 16.2V19l3.3-1.4zM17.7 12.8l2.5 3.4V19l-3.3-1.4zM9.9 17.2h4.2L12 22z"/>'],
  compass: ["Compass", '<circle cx="12" cy="12" r="9.2"' + LINE + '/><path d="M16.3 7.7 13.6 13.6 7.7 16.3l2.7-5.9z"/>'],
  anchor: ["Anchor", '<g' + LINE + '><circle cx="12" cy="4.8" r="2.2"/><path d="M12 7v14M8 11h8M4.3 14c0 3.9 3.4 7 7.7 7s7.7-3.1 7.7-7"/></g>'],
  flag: ["Flag", '<path d="M5 2.5h1.9V22H5zM8.2 4H20l-2.8 4.1L20 12.2H8.2z"/>'],
  wave: ["Wave", '<g' + LINE + ' stroke-width="2.1"><path d="M2.5 7.5c2.4-2.3 4.7-2.3 7.1 0s4.7 2.3 7.1 0c1.6-1.5 3.2-2 4.8-1.5"/><path d="M2.5 12.8c2.4-2.3 4.7-2.3 7.1 0s4.7 2.3 7.1 0c1.6-1.5 3.2-2 4.8-1.5"/><path d="M2.5 18.1c2.4-2.3 4.7-2.3 7.1 0s4.7 2.3 7.1 0c1.6-1.5 3.2-2 4.8-1.5"/></g>']
};
var EMBLEM_IDS = Object.keys(EMBLEMS), COLOR_IDS = Object.keys(COLORS);
function emOf(id) { return EMBLEMS[id] ? id : "star"; }
function colOf(id) { return COLORS[id] ? id : "gold"; }
/* a squad's crest: a shield in the squad's colour with its emblem. Decoration only (the name is always next to it). */
function crest(em, col, size) {
  return '<svg class="sqCrest" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" aria-hidden="true" focusable="false" style="color:' + COLORS[colOf(col)] + '">' +
    '<path d="M24 3.5 41 9v13.5c0 10.2-7 17.7-17 21.5-10-3.8-17-11.3-17-21.5V9z" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
    '<g transform="translate(12 10.8)" fill="currentColor">' + EMBLEMS[emOf(em)][1] + "</g></svg>";
}
function glyph(em) { return '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">' + EMBLEMS[emOf(em)][1] + "</svg>"; }
/* the two rows of choices (emblem, colour) of the create form and of the owner's editor; pre = a prefix for the names */
function pickerHTML(pre, em, col) {
  return '<fieldset class="sqPick"><legend>Emblem</legend><div class="sqPickG">' + EMBLEM_IDS.map(function (id) {
    return '<label><input type="radio" name="' + pre + 'Em" value="' + id + '"' + (id === em ? " checked" : "") + '><span title="' + EMBLEMS[id][0] + '">' + glyph(id) + '<span class="sr">' + EMBLEMS[id][0] + "</span></span></label>"; }).join("") +
    '</div></fieldset><fieldset class="sqPick"><legend>Colour</legend><div class="sqPickG">' + COLOR_IDS.map(function (id) {
      return '<label><input type="radio" name="' + pre + 'Col" value="' + id + '"' + (id === col ? " checked" : "") + '><span title="' + COLOR_NAMES[id] + '"><i class="sqDot" style="background:' + COLORS[id] + '"></i><span class="sr">' + COLOR_NAMES[id] + "</span></span></label>"; }).join("") + "</div></fieldset>";
}

/* ------------------------------------------------------------------ words: the page's own check (the server checks again) ------------------------------------------------------------------ */
function textBad(s) { try { var r = EV.textOk && EV.textOk(s); return r && r.ok === false ? (r.why || "words that are not allowed here") : ""; } catch (e) { return ""; } }
/* "" when a motto may be sent, else a plain sentence. The same rules as eduverse_squad__text_ok(): letters, at most 4 digits, plain punctuation. */
function mottoBad(s) {
  s = String(s || "").replace(/\s+/g, " ").trim(); if (!s) return "";
  if (s.length > MOTTO_MAX) return "A motto can have " + MOTTO_MAX + " characters at most.";
  var odd = false; try { odd = new RegExp("[^\\p{L}\\p{N} .,!?'\u2019:&()*+%#-]", "u").test(s); } catch (e) { odd = /[@\/\\_=<>\[\]{}|~^`$;"]/.test(s); }
  if (odd) return "Use letters, numbers and simple punctuation only in a motto (no @ and no links).";
  var digits = s.replace(/[^0-9]/g, "").length; try { digits = (s.match(new RegExp("\\p{Nd}", "gu")) || []).length; } catch (e) { }
  if (digits > 4) return "A motto can have 4 digits at most.";
  var w = textBad(s); if (w) return "That motto is not allowed on EduVerse (" + w + "). Please change it.";
  return "";
}
function nameBad(s) { var w = textBad(s); return w ? "That squad name is not allowed on EduVerse (" + w + "). Please change it." : ""; }

var CSS =
  ".sqPage .btn{white-space:normal;text-align:center;line-height:1.25}.sqPage .btn.sm{min-height:40px}.sqPage .field input,.sqPage .field select{min-height:44px}" +
  ".sqJump{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.sqJump button{min-height:40px;padding:0 15px;border-radius:999px;border:1px solid var(--rim2);background:var(--deck);color:var(--ivory);font-weight:700;font-size:.82rem}.sqJump button:hover{border-color:var(--goldline)}" +
  ".sqSec{scroll-margin-top:90px;margin-top:30px}.sqSec:first-of-type{margin-top:0}.sqSecH{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0 0 12px}.sqSecH h2{font-size:1.45rem;font-weight:800;letter-spacing:-.02em}.sqSecH span{font-size:.84rem;color:#a9b0b8}" +
  ".sqHero{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:22px;align-items:center;padding:26px;border-color:var(--rim2);background:radial-gradient(120% 120% at 0% 0%,rgba(240,180,41,.10),transparent 58%),radial-gradient(90% 120% at 100% 100%,rgba(47,224,205,.07),transparent 60%),var(--deck)}" +
  ".sqHero h3{font-size:clamp(1.6rem,4.4vw,2.3rem);font-weight:800;line-height:1.08;overflow-wrap:anywhere}.sqHeroL{display:grid;gap:14px;min-width:0}.sqHeroR{display:grid;gap:10px;min-width:0;padding:16px;border-radius:14px;border:1px solid var(--rim);background:rgba(3,4,5,.45)}" +
  ".sqId{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:center}.sqIdT{display:grid;gap:8px;min-width:0}.sqCrest{flex:none;display:block}.sqMotto{margin:0;font-size:1rem;color:#d5dae0;font-style:italic;overflow-wrap:anywhere}.sqPills{display:flex;gap:8px;flex-wrap:wrap}" +
  ".sqGoalT{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:8px}.sqGoalT b{font-size:1.02rem}.sqGoalT span{font-size:.84rem;color:#a9b0b8;font-variant-numeric:tabular-nums}.sqHero .bar{height:12px}" +
  ".sqGrid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px;align-items:start;margin-top:14px}@media(max-width:860px){.sqHero,.sqGrid{grid-template-columns:minmax(0,1fr)}.sqHero{padding:20px}}" +
  "@media(max-width:480px){.sqId{gap:12px}.sqId .sqCrest{width:56px;height:56px}}" +
  ".sqPage .sqMem{min-height:58px}.sqWho{display:grid;gap:5px;min-width:0}.sqNm{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.sqNm .pill{font-size:.66rem}" +
  ".sqName{font-weight:700;font-size:.96rem;background:none;border:0;padding:0;color:var(--ivory);text-align:left;overflow-wrap:anywhere}button.sqName{min-height:40px;min-width:40px;margin:-10px 0;text-decoration:underline;text-decoration-color:var(--rim2);text-underline-offset:3px}button.sqName:hover{text-decoration-color:var(--gold)}" +
  ".sqSub{font-size:.78rem;color:#a9b0b8;display:flex;gap:4px 10px;flex-wrap:wrap;align-items:center}.sqXp{font-variant-numeric:tabular-nums;white-space:nowrap}" +
  ".sqEnd{display:grid;gap:6px;justify-items:end}.sqEnd .btn{min-width:84px}" +
  ".sqManBox{margin:-2px 0 4px;padding:12px 14px;border-radius:12px;border:1px solid var(--goldline);background:var(--goldsoft);display:grid;gap:10px}.sqManBox p{margin:0;font-size:.9rem;line-height:1.5;color:var(--ivory)}" +
  ".sqNote{font-size:.84rem;color:#a9b0b8;line-height:1.55;margin:0}.sqActs{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.sqActs .field{margin:0}" +
  ".sqFacts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}@media(max-width:860px){.sqFacts{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
  ".sqFact{padding:14px;border-radius:14px;border:1px solid var(--rim);background:var(--deck);display:grid;gap:4px;align-content:start}.sqFact i{font-style:normal;font-size:1.35rem}.sqFact b{font-size:.95rem}.sqFact span{font-size:.8rem;color:#a9b0b8;line-height:1.45}" +
  /* the public list */
  ".sqFindBar{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:end;margin-bottom:12px}.sqFindBar .field{margin:0}.sqFindBar .btn{min-height:44px}@media(max-width:520px){.sqFindBar{grid-template-columns:minmax(0,1fr) auto}.sqFindBar .field{grid-column:1/-1}}" +
  ".sqFindS{display:flex;gap:6px 12px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin:0 0 10px;font-size:.86rem;color:#b9c0c8;min-height:1.4em}" +
  ".sqPubL{list-style:none;margin:0;padding:0;display:grid;gap:10px}@media(min-width:1000px){.sqPubL{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
  ".sqPub{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px 14px;align-items:center;padding:14px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--deck)}.sqPub.full{opacity:.92}" +
  ".sqPubB{display:grid;gap:6px;min-width:0}.sqPubB h3{font-size:1.08rem;font-weight:800;overflow-wrap:anywhere;line-height:1.2}.sqPubM{margin:0;font-size:.88rem;color:#d0d5db;font-style:italic;overflow-wrap:anywhere}" +
  ".sqPubF{display:flex;gap:4px 14px;flex-wrap:wrap;font-size:.8rem;color:#a9b0b8;font-variant-numeric:tabular-nums}.sqPubF b{color:var(--ivory)}.sqPub .bar{height:6px;max-width:340px}" +
  ".sqPubA{display:grid;gap:8px;justify-items:stretch;min-width:112px}.sqPubA .btn{min-height:44px}.sqPubA .btn.sm{min-height:40px}" +
  ".sqPubAsk{grid-column:1/-1;padding:12px 14px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);display:grid;gap:10px}.sqPubAsk p{margin:0;font-size:.9rem;line-height:1.5}" +
  "@media(max-width:560px){.sqPub{grid-template-columns:auto minmax(0,1fr)}.sqPubA{grid-column:1/-1;grid-template-columns:minmax(0,1fr) auto}}" +
  ".sqSoft{padding:14px 16px;border-radius:14px;border:1px dashed var(--rim2);display:grid;gap:8px;justify-items:start;color:#b9c0c8;font-size:.9rem;line-height:1.55}.sqSoft b{color:var(--ivory)}" +
  ".sqNew{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:14px;align-items:start}@media(max-width:860px){.sqNew{grid-template-columns:minmax(0,1fr)}}" +
  ".sqNewF{display:grid;gap:14px}.sqPrev{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center;padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:rgba(3,4,5,.4)}.sqPrev b{font-size:1.05rem;overflow-wrap:anywhere}.sqPrev span{display:block;font-size:.86rem;color:#d0d5db;font-style:italic;overflow-wrap:anywhere}" +
  /* emblem and colour choices */
  ".sqPick{border:0;padding:0;margin:0;min-width:0;display:grid;gap:7px}.sqPick legend{padding:0;font-size:.74rem;color:#a9b0b8}.sqPickG{display:flex;gap:8px;flex-wrap:wrap}" +
  ".sqPick label{position:relative;display:block;cursor:pointer}.sqPick input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}" +
  ".sqPick label>span{display:grid;place-items:center;width:46px;height:46px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);color:#c9cfd6}" +
  ".sqPick input:checked+span{border-color:var(--gold);background:var(--goldsoft);color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold)}.sqPick input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}" +
  ".sqDot{display:block;width:22px;height:22px;border-radius:50%}@media(max-width:480px){.sqPickG{gap:6px}.sqPick label>span{width:44px;height:44px}}" +
  ".sqSeg{border:0;padding:0;margin:0;min-width:0;display:grid;gap:7px}.sqSeg legend{padding:0;font-size:.74rem;color:#a9b0b8}.sqSeg>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" +
  ".sqSeg label{position:relative;display:block;cursor:pointer}.sqSeg input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}" +
  ".sqSeg label>span{display:flex;align-items:center;justify-content:center;gap:4px;min-height:46px;padding:4px 8px;border-radius:12px;border:1px solid var(--rim2);background:var(--deck2);font-weight:700;font-size:.88rem;text-align:center;line-height:1.2}" +
  ".sqSeg input:checked+span{border-color:var(--gold);background:var(--goldsoft);color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold)}.sqSeg input:checked+span::before{content:\"✓ \"}.sqSeg input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}.sqSeg input:disabled+span{opacity:.55;cursor:not-allowed}" +
  ".sqMsg{font-size:.86rem;min-height:1.3em;line-height:1.5;margin:0;color:#b9c0c8}.sqMsg.bad{color:var(--bad)}.sqCount{font-size:.74rem;color:#a9b0b8;font-variant-numeric:tabular-nums}" +
  ".sqEditBox{display:grid;gap:14px;padding:14px;border-radius:14px;border:1px solid var(--rim2);background:rgba(3,4,5,.35)}" +
  /* top squads */
  ".sqTopRow{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 12px;border-radius:12px;border:1px solid var(--rim);min-height:56px}.sqTopRow.me{border-color:var(--goldline);background:var(--goldsoft)}.sqTopRow b.nm{overflow-wrap:anywhere}" +
  /* the hall */
  ".sqHall{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:center;border-color:var(--tealline);background:radial-gradient(110% 130% at 100% 0%,rgba(47,224,205,.10),transparent 60%),var(--deck)}@media(max-width:860px){.sqHall{grid-template-columns:minmax(0,1fr)}}" +
  ".sqHallL,.sqHallR{display:grid;gap:12px;min-width:0}.sqHall h3{font-size:1.2rem}.sqNow{list-style:none;margin:0;padding:0;display:grid;gap:8px}.sqNow li{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;border:1px solid var(--rim);min-height:48px;font-size:.92rem}.sqNow li small{color:#a9b0b8;font-size:.8rem;margin-left:auto;white-space:nowrap}" +
  ".sqLive{flex:none;width:9px;height:9px;border-radius:50%;background:var(--teal);box-shadow:0 0 0 0 rgba(47,224,205,.6);animation:sqLive 2.4s ease-out infinite}@keyframes sqLive{0%{box-shadow:0 0 0 0 rgba(47,224,205,.55)}70%{box-shadow:0 0 0 9px rgba(47,224,205,0)}100%{box-shadow:0 0 0 0 rgba(47,224,205,0)}}" +
  ".sqTiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sqTile{padding:12px 14px;border-radius:14px;border:1px solid var(--rim);background:rgba(3,4,5,.4);display:grid;gap:2px;min-width:0}.sqTile span{font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#a9b0b8;font-weight:700}.sqTile b{font-family:var(--display);font-size:clamp(1.15rem,4.6vw,1.5rem);line-height:1.15;font-variant-numeric:tabular-nums}" +
  ".sqEnter{min-height:56px;font-size:1.02rem;width:100%}" +
  "@media(prefers-reduced-motion:reduce){.sqLive{animation:none}}";
function css() { if (document.getElementById("sqStyle")) return; var st = document.createElement("style"); st.id = "sqStyle"; st.textContent = CSS; document.head.appendChild(st); }
function onPage(el) { return !!(el && el.isConnected && EV.route && EV.route.name === "squad" && el.querySelector("#sqBody")); }
function focusId(id) { var x = id && document.getElementById(id); if (x) try { x.focus({ preventScroll: true }); } catch (e) { } return !!x; }

/* keep = an action on the page has just finished: the squad stays on screen while it is read again (no flash, no jump) */
function load(el, keep) {
  STATE.err = "";
  if (!(keep && STATE.sq)) { STATE.sq = undefined; paint(el); }
  /* the board (with emblems) is part of squads-public.sql; without it the older table is asked */
  var top = rpc("eduverse_squad_board").then(function (b) { return { board: b && Array.isArray(b.top) ? b.top : [] }; },
    function () { return rpc("eduverse_squad_top").then(function (t) { return { top: Array.isArray(t) ? t : [] }; }, function () { return { top: [] }; }); });
  hallLoad(el, true);
  return Promise.all([rpc("eduverse_my_squad"), top]).then(function (r) {
    STATE.sq = r[0] || null; STATE.board = r[1].board || null; STATE.top = r[1].board || r[1].top || [];
    if (STATE.sq) { STATE.isNew = STATE.sq.max != null; STATE.pub.st = ""; }
    if (STATE.sq && !STATE.sq.is_owner) { STATE.man = { key: "", step: "" }; STATE.edit = null; }
    paint(el);
    if (!STATE.sq && !STATE.pub.st) findLoad(el, true);
  }, function (e) { STATE.sq = null; STATE.err = e.setup ? "setup" : (e.message || "Could not load squads."); paint(el); });
}
/* ---- the Study hall part: asked through hall.js (never needed for the rest of the page) ---- */
function hallLoad(el, force) {
  if (!EV.hall || !EV.hall.load || !LV.hasSession()) return;
  EV.hall.load(force).then(function (r) { STATE.hall = r || null; hallPaint(el); }, function () { });
}
function hallSt() { var r = STATE.hall; return r && !r.err && r.st ? r.st : null; }
function hallSquad() { var st = hallSt(); return st && st.squad && Array.isArray(st.squad.members) ? st.squad : null; }
function okMax(m) { m = Number(m); return m >= 2 && m <= 50 ? m : 0; }
/* the size of a squad: what the server says (my squad, the public list, the hall), else the number of the server step that is there */
function maxOf() {
  var q = hallSquad();
  return okMax(STATE.sq && STATE.sq.max) || okMax(STATE.pub.max) || okMax(q && q.max) || (STATE.isNew === false ? MAX_OLD : MAX);
}
function letters(x) { return String(x || "").replace(/[^A-Za-z\u00C0-\uFFFF]/g, "").slice(0, 20).toLowerCase(); }
/* the members of "my squad" with what the hall knows about each (player code, online status, studying now, focus minutes).
   The two answers have no shared id, so a member is paired by "is it me" and first name (the same XP is preferred). */
function paired(sq) {
  var q = hallSquad(), pool = q ? q.members.slice() : [];
  return sq.members.map(function (m) {
    var x = Number(m.xp) || 0, k = -1, nm = letters(m.name);
    pool.forEach(function (p, i) {
      if (!!p.is_me !== !!m.is_me) return; var pn = letters(p.name);
      if (!m.is_me && pn !== nm && !(pn === "student" && Number(p.xp) === x)) return;
      if (k < 0 || (Number(p.xp) === x && Number(pool[k].xp) !== x)) k = i;
    });
    return { m: m, x: x, h: k >= 0 ? pool.splice(k, 1)[0] : null };
  });
}
function nameHTML(m, h) {
  var nm = esc(m.name), code = h && h.handle ? String(h.handle).toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  return code && EV.profile && !m.is_me ? '<button type="button" class="sqName" data-profile="' + code + '" aria-label="Open the profile of ' + nm + '">' + nm + "</button>" : '<span class="sqName">' + nm + (m.is_me ? " (you)" : "") + "</span>";
}
function keyOk(k) { return /^[0-9a-f-]{8,40}$/i.test(String(k || "")) ? String(k) : ""; }
/* the owner's small panel under one member: make owner / remove, each with a second step to confirm */
function manHTML(m) {
  var nm = esc(m.name), k = keyOk(m.key), st = STATE.man.step, days = Number(STATE.sq && STATE.sq.removed_days) || REMOVED_DAYS, h;
  if (st === "remove") h = "<p>Remove <b>" + nm + "</b> from the squad? They cannot join this squad again for " + plural(days, "day") + '.</p><div class="sqActs"><button class="btn bad sm" type="button" id="sqManYes" data-sqdo="remove">Yes, remove ' + nm + '</button><button class="btn sm" type="button" id="sqManNo">Cancel</button></div>';
  else if (st === "pass") h = "<p>Make <b>" + nm + "</b> the owner? You stay in the squad as a member, and only " + nm + ' can change its settings then.</p><div class="sqActs"><button class="btn gold sm" type="button" id="sqManYes" data-sqdo="pass">Yes, make ' + nm + ' the owner</button><button class="btn sm" type="button" id="sqManNo">Cancel</button></div>';
  else h = '<div class="sqActs"><button class="btn sm" type="button" id="sqManPass">👑 Make owner</button><button class="btn sm" type="button" id="sqManRemove">Remove from squad</button><button class="btn ghost sm" type="button" id="sqManNo">Close</button></div>';
  return '<div class="sqManBox" id="sqManBox" role="group" aria-label="Manage ' + nm + '" data-key="' + k + '">' + h + "</div>";
}
function membersHTML(sq) {
  var rows = paired(sq), max = Math.max.apply(null, rows.map(function (r) { return r.x; }).concat([1])), owner = !!sq.is_owner;
  return rows.map(function (r, i) {
    var h = r.h, m = r.m, pres = h && EV.profile && EV.profile.presenceHTML ? EV.profile.presenceHTML({ status: h.status }) : "", fm = h ? Math.max(0, Math.floor(Number(h.week_min) || 0)) : 0;
    var k = owner && !m.is_me ? keyOk(m.key) : "", open = k && STATE.man.key === k;
    return '<div class="sqMem' + (m.is_me ? " me" : "") + '"><span class="sqRank">' + (i + 1) + '</span><div class="sqWho"><div class="sqNm">' + nameHTML(m, h) +
      (m.is_owner ? '<span class="pill gold sqOwner">👑 Owner</span>' : "") +
      (h && h.studying ? '<span class="pill teal sqStudy">📚 Studying now</span>' : "") + '</div><div class="bar"><i style="width:' + Math.round(100 * r.x / max) + '%"></i></div>' +
      (pres || fm ? '<div class="sqSub">' + pres + (fm ? "<span>" + dur(fm) + " of focus this week</span>" : "") + "</div>" : "") +
      '</div><div class="sqEnd"><b class="sqXp">' + n(r.x) + " XP</b>" +
      (k ? '<button class="btn sm' + (open ? " gold" : "") + '" type="button" id="sqMan_' + k + '" data-sqman="' + k + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="Manage ' + esc(m.name) + '">Manage</button>' : "") +
      "</div></div>" + (open ? manHTML(m) : "");
  }).join("");
}
function hallHTML(sq) {
  if (!EV.hall) return "";
  var r = STATE.hall, st = hallSt(), q = hallSquad(), mine = EV.hall.session ? EV.hall.session() : null, running = !!(mine && (mine.phase === "focus" || mine.phase === "break"));
  var go = '<a class="btn gold sqEnter" id="sqHallGo" href="#hall">' + (running ? "📚 Back to my focus session" : "📚 Enter the study hall") + "</a>";
  var L = "", Rr = "";
  if (r && r.err === "setup") L = '<p class="sqNote" id="sqHallSetup"><b style="color:var(--ivory)">The shared hall is almost ready.</b> The Study hall database step has not been finished yet. The focus timer already works on this device.</p>';
  else if (r && r.err && r.err !== "signin") L = '<p class="sqNote" id="sqHallErr">Could not look into the hall just now: ' + esc(r.err) + "</p>";
  else if (!st) L = '<p class="sqNote" id="sqHallLoading">Looking into the hall…</p>';
  else {
    var room = Array.isArray(st.room) ? st.room : [], byH = {}, list = [], others = Math.max(0, Number(st.others) || 0);
    room.forEach(function (x) { if (x && x.handle) byH[x.handle] = x; });
    if (q) {
      q.members.forEach(function (m) {
        if (!m.studying) return; var x = byH[m.handle] || {}, sj = x.subject && EV.hall.subject ? EV.hall.subject(x.subject) : "";
        list.push('<li><i class="sqLive" aria-hidden="true"></i><b>' + esc(m.is_me ? "You" : String(m.name || "Student")) + "</b>" + (x.paused ? "<span>on a short pause</span>" : sj ? "<span>" + esc(sj) + "</span>" : "") +
          (m.is_me ? "" : "<small>" + Math.max(0, Math.floor(Number(x.mins) || 0)) + " min so far</small>") + "</li>");
      });
      L = '<h3 id="sqHallNowH">In the hall now</h3>' + (list.length ? '<ul class="sqNow" id="sqHallNow" aria-labelledby="sqHallNowH">' + list.join("") + "</ul>" : '<p class="sqNote" id="sqHallNone">Nobody from your squad is in the hall right now. Be the first: your squad will see you studying.</p>');
      Rr = '<div class="sqTiles"><div class="sqTile"><span>Squad focus this week</span><b id="sqHallWeek">' + dur(q.week_min) + '</b></div><div class="sqTile"><span>Studying now</span><b id="sqHallCount">' + list.length + " of " + q.members.length + "</b></div></div>";
    } else {
      room.forEach(function (x) { list.push('<li><i class="sqLive" aria-hidden="true"></i><b>' + esc(String(x.name || "Student")) + "</b><span>" + (x.rel === "squad" ? "squad-mate" : "friend") + "</span><small>" + Math.max(0, Math.floor(Number(x.mins) || 0)) + " min so far</small></li>"); });
      L = '<h3 id="sqHallNowH">In the hall now</h3>' + (list.length ? '<ul class="sqNow" id="sqHallNow" aria-labelledby="sqHallNowH">' + list.join("") + "</ul>" : '<p class="sqNote" id="sqHallNone">None of your friends is in the hall right now.</p>');
      Rr = '<div class="sqTiles"><div class="sqTile"><span>Studying now</span><b id="sqHallCount">' + (room.length + others + (st.me && st.me.in ? 1 : 0)) + '</b></div><div class="sqTile"><span>My focus this week</span><b>' + dur(st.me && st.me.week_min) + "</b></div></div>";
    }
    if (others) L += '<p class="sqNote" id="sqHallOthers">' + others + " other student" + (others === 1 ? " is" : "s are") + " studying quietly too.</p>";
  }
  return '<div class="card sqHall" id="sqHallCard"><div class="sqHallL">' + L + '</div><div class="sqHallR">' + Rr + go +
    '<p class="sqNote">A silent room with a focus timer. No chat in this room: you just see who is studying.</p></div></div>';
}
function hallPaint(el) {
  if (!onPage(el)) return;
  var box = el.querySelector("#sqHallBox"), sq = STATE.sq;
  if (box) { var h = hallHTML(sq); if (box.__h !== h) { box.__h = h; box.innerHTML = h; } }
  var mem = el.querySelector("#sqMembers");
  if (mem && sq) {
    var mh = membersHTML(sq);
    if (mem.__h !== mh) {
      var act = document.activeElement, inside = act && mem.contains(act), prof = inside ? act.getAttribute("data-profile") : null, fid = inside ? act.id : "";
      mem.__h = mh; mem.innerHTML = mh;
      if (inside && !focusId(fid) && prof) { var to = mem.querySelector('[data-profile="' + prof + '"]'); if (to) try { to.focus({ preventScroll: true }); } catch (e) { } }
    }
    var pill = el.querySelector("#sqCount"); if (pill) pill.textContent = countText(sq);
    var free = el.querySelector("#sqFree"); if (free) free.textContent = freeText(sq);
  }
  var hd = el.querySelector("#sqUpTo"), up = "up to " + maxOf() + " friends"; if (hd && hd.textContent !== up) hd.textContent = up;
}
function countText(sq) { return sq.members.length + " / " + maxOf() + " members"; }
function freeText(sq) {
  var left = maxOf() - sq.members.length;
  if (left <= 0) return "Your squad is full: " + maxOf() + " members.";
  return plural(left, "place") + " left. " + (sq.is_public ? "Anyone can join from the public list, or with this code." : "Send the code to a friend.");
}
function topHTML() {
  if (!STATE.top.length) return "";
  var board = !!STATE.board;
  return '<section class="sqSec" id="sqSecTop" aria-labelledby="sqTopH"><div class="sqSecH"><h2 id="sqTopH">Top squads</h2><span>this week, by XP</span></div><div class="card stack">' + STATE.top.slice(0, 10).map(function (s, i) {
    var mem = Number(s.members) || 0, meta = plural(mem, "member") + (board && s.is_public ? " · public" : "");
    if (board) return '<div class="sqTopRow' + (s.mine ? " me" : "") + '"><span class="sqRank">' + (Number(s.pos) || i + 1) + "</span>" + crest(s.emblem, s.color, 36) + '<div><b class="nm">' + esc(s.name) + (s.mine ? " (your squad)" : "") + '</b><div class="small muted">' + meta + '</div></div><b class="sqXp">' + n(s.weekly_xp) + " XP</b></div>";
    return '<div class="sqMem"><span class="sqRank">' + (i + 1) + '</span><div><b>' + esc(s.name) + '</b><div class="small muted">' + meta + '</div></div><b>' + n(s.weekly_xp) + ' XP</b></div>'; }).join("") +
    '<p class="sqNote">This week ends in <span data-sqweek>' + weekLeft() + "</span>. Then every squad starts again from 0 XP.</p>" +
    (EV.views.ranks ? '<div class="row"><a class="btn sm" href="#ranks">🏆 All leaderboards</a></div>' : "") + "</div></section>";
}
function hallSection(sq) {
  if (!EV.hall) return "";
  return '<section class="sqSec" id="sqSecHall" aria-labelledby="sqHallH"><div class="sqSecH"><h2 id="sqHallH">Study hall</h2><span>study at the same time, in silence</span></div><div id="sqHallBox">' + hallHTML(sq) + "</div></section>";
}
function skeleton(el) {
  css();
  el.innerHTML = '<div class="in page sqPage" id="sqPage"><div class="pageHead"><span class="eyebrow"><b>Study together</b></span><h1>Study squads</h1><p class="sub">A squad is a team of <span id="sqUpTo">up to ' + maxOf() + ' friends</span>. Everyone\'s XP this week adds up to one shared goal. Join a public squad, or make your own.</p></div><div id="sqBody"></div></div>';
}

/* ------------------------------------------------------------------ no squad yet: find, join with a code, create ------------------------------------------------------------------ */
function findLoad(el, reset, more) {
  var P = STATE.pub, seq = ++P.seq, page = more ? P.page + 1 : 0;
  if (reset) { P.rows = []; P.page = 0; P.ask = ""; }
  if (!more) P.st = P.rows.length ? P.st : "loading";
  P.busyMore = !!more; findPaint(el);
  return rpc("eduverse_squad_find", { p_search: P.q, p_page: page }).then(function (r) {
    if (seq !== P.seq) return;
    r = r && typeof r === "object" ? r : {}; var rows = Array.isArray(r.squads) ? r.squads : [];
    P.st = "ok"; P.busyMore = false; STATE.isNew = true;
    if (more) { var have = {}; P.rows.forEach(function (x) { have[x.id] = 1; }); rows = rows.filter(function (x) { return !have[x.id]; }); P.rows = P.rows.concat(rows); P.page = page; }
    else { P.rows = rows; P.page = 0; }
    P.total = Math.max(Number(r.total) || 0, P.rows.length); P.more = !!r.more; P.max = okMax(r.max);
    P.left = r.joins_left == null ? null : Number(r.joins_left); P.nextAt = r.next_join_at ? Date.parse(r.next_join_at) : null;
    findPaint(el); hallPaint(el);
    if (more && rows.length) focusId("sqJoin_" + rows[0].id);
  }, function (e) {
    if (seq !== P.seq) return; P.busyMore = false;
    if (e.setup) { P.st = "setup"; STATE.isNew = false; paint(el); return; }
    P.st = "err"; P.msg = e.message || "Could not load the public squads."; findPaint(el);
  });
}
function idOk(x) { return /^[0-9a-f-]{8,40}$/i.test(String(x || "")) ? String(x) : ""; }
function pubCard(s) {
  var id = idOk(s.id), P = STATE.pub, max = maxOf(), mem = Number(s.members) || 0, goal = Number(s.weekly_goal) || 1500, xp = Number(s.weekly_xp) || 0, pct = Math.min(100, Math.round(100 * xp / goal));
  var nm = esc(String(s.name || "Squad")), full = !!s.full || mem >= max, busy = P.busyId === id;
  var h = '<li class="sqPub' + (full ? " full" : "") + '" data-squad="' + id + '">' + crest(s.emblem, s.color, 52) + '<div class="sqPubB"><h3>' + nm + "</h3>" +
    (s.motto ? '<p class="sqPubM">“' + esc(String(s.motto)) + "”</p>" : "") +
    '<div class="sqPubF"><span><b>' + mem + " / " + max + "</b> members</span><span><b>" + n(xp) + "</b> / " + n(goal) + ' XP this week</span></div><div class="bar" role="img" aria-label="' + pct + ' percent of the weekly goal"><i style="width:' + pct + '%"></i></div></div>' +
    '<div class="sqPubA">' + (full ? '<span class="pill" style="justify-content:center;min-height:44px">Full</span>'
      : '<button class="btn gold" type="button" id="sqJoin_' + id + '" data-sqjoin="' + id + '"' + (P.busyId ? " disabled" : "") + ' aria-label="Join ' + nm + '">' + (busy ? "Joining…" : "Join") + "</button>") +
    '<button class="btn ghost sm" type="button" id="sqRep_' + id + '" data-sqreport="' + id + '" aria-expanded="' + (P.ask === id ? "true" : "false") + '" aria-label="Report ' + nm + '">⚑ Report</button></div>';
  if (P.ask === id) h += '<div class="sqPubAsk" role="group" aria-label="Report ' + nm + '"><p>Report <b>' + nm + '</b> to EduVerse because its name or motto is not okay? You will not see this squad again.</p><div class="sqActs"><button class="btn sm bad" type="button" id="sqRepYes" data-sqreportyes="' + id + '">Yes, report it</button><button class="btn sm" type="button" id="sqRepNo">Cancel</button></div></div>';
  return h + "</li>";
}
function findHTML() {
  var P = STATE.pub, h = "";
  if (P.st === "setup") return '<div class="sqSoft" id="sqFindSetup"><b>Public squads are almost ready</b><span>The newest squad database step has not been finished yet. Until then you can create a squad, or join one with a code from a friend.</span></div>';
  h += '<div class="sqFindBar"><label class="field" for="sqFindQ">Search by squad name<input id="sqFindQ" type="search" maxlength="30" autocomplete="off" enterkeyhint="search" placeholder="For example: owls" value="' + esc(P.typed) + '"></label>' +
    '<button class="btn teal" type="button" id="sqFindGo">Search</button>' + (P.q ? '<button class="btn" type="button" id="sqFindClear">Show all</button>' : '<button class="btn" type="button" id="sqFindRefresh">Refresh</button>') + "</div>";
  var status = "";
  if (P.st === "loading" || !P.st) status = "Looking for public squads…";
  else if (P.st === "err") status = "";
  else if (P.q) status = P.total ? plural(P.total, "public squad") + " with “" + esc(P.q) + "” in the name." : "";
  else status = P.total ? plural(P.total, "public squad") + (P.total === 1 ? " has" : " have") + " room right now. The most active this week come first." : "";
  h += '<p class="sqFindS" id="sqFindS" role="status" aria-live="polite"><span>' + status + "</span>" + (P.st === "ok" && P.rows.length ? '<span class="sqCount">Showing ' + P.rows.length + " of " + P.total + "</span>" : "") + "</p>";
  if (P.st === "ok" && P.left === 0) h += '<div class="sqSoft" id="sqFindLimit" style="margin-bottom:10px"><b>You have joined a lot of squads today</b><span>To keep squads steady, a student can only join a few squads in a day. You can join another one ' + (P.nextAt && P.nextAt > Date.now() ? "after " + esc(clockText(P.nextAt)) : "soon") + ".</span></div>";
  if (P.st === "err") h += '<div class="sqSoft" id="sqFindErr"><b>Could not load the public squads</b><span>' + esc(P.msg || "") + '</span><button class="btn sm" type="button" id="sqFindRetry">Try again</button></div>';
  else if (P.st === "ok" && !P.rows.length) h += P.q
    ? '<div class="sqSoft" id="sqFindNone"><b>No public squad has “' + esc(P.q) + '” in its name</b><span>Check the spelling, or look at all public squads. If your friend\'s squad is invite only, ask them for its code.</span><button class="btn sm" type="button" id="sqFindClear2">Show all public squads</button></div>'
    : '<div class="sqSoft" id="sqFindNone"><b>No public squad has room right now</b><span>Be the first: create a public squad below and other students can join it with one tap.</span><button class="btn gold sm" type="button" data-sqjump="sqSecNew">Create a squad</button></div>';
  else if (P.rows.length) h += '<ul class="sqPubL" id="sqPubL" aria-label="Public squads">' + P.rows.map(pubCard).join("") + "</ul>";
  if (P.st === "ok" && P.more) h += '<div class="row" style="justify-content:center;margin-top:14px"><button class="btn" type="button" id="sqFindMore"' + (P.busyMore ? " disabled" : "") + ">" + (P.busyMore ? "Loading…" : "Show more squads") + "</button></div>";
  if (P.st === "ok" && P.rows.length) h += '<p class="sqNote" id="sqFindNote" style="margin-top:12px">In a squad, the members see each other\'s first name, XP and whether they are studying. Members can write to each other in the squad chat, where anything can be reported or muted. You can leave a squad at any time.</p>';
  return h;
}
function findPaint(el) {
  if (!onPage(el)) return; var box = el.querySelector("#sqFindBox"); if (!box) return;
  var h = findHTML(); if (box.__h === h) return;
  var act = document.activeElement, fid = act && box.contains(act) ? act.id : "", sel = fid === "sqFindQ" ? [act.selectionStart, act.selectionEnd] : null;
  box.__h = h; box.innerHTML = h;
  if (fid && focusId(fid) && sel) { try { document.getElementById(fid).setSelectionRange(sel[0], sel[1]); } catch (e) { } }
}
function previewHTML() {
  var F = STATE.form, nm = F.name.trim() || "Your squad", mo = F.motto.trim();
  return crest(F.emblem, F.color, 56) + "<div><b>" + esc(nm) + "</b>" + (mo ? "<span>“" + esc(mo) + "”</span>" : "<span>Your motto shows here</span>") + "</div>";
}
function lobbyHTML() {
  var F = STATE.form, isNew = STATE.pub.st !== "setup", max = maxOf();
  if (!F.emblem) { F.emblem = EMBLEM_IDS[Math.floor(Math.random() * EMBLEM_IDS.length)]; F.color = COLOR_IDS[Math.floor(Math.random() * COLOR_IDS.length)]; }
  var h = '<nav class="sqJump" aria-label="On this page"><button type="button" data-sqjump="sqSecFind">🔎 Find a public squad</button><button type="button" data-sqjump="sqSecCode">🔑 Join with a code</button><button type="button" data-sqjump="sqSecNew">✨ Create a squad</button></nav>';
  h += '<section class="sqSec" id="sqSecFind" aria-labelledby="sqFindH"><div class="sqSecH"><h2 id="sqFindH">Find a public squad</h2><span>join with one tap</span></div><div id="sqFindBox">' + findHTML() + "</div></section>";
  h += '<section class="sqSec" aria-label="Join with a code or create a squad"><div class="sqNew">' +
    '<div class="card stack" id="sqSecCode" style="scroll-margin-top:90px"><h2 class="h3" id="sqCodeH" style="font-size:1.2rem">Join with a code</h2><p class="small muted" style="margin:0">A friend\'s squad? Ask them for its 6-letter code.</p><div class="sqForm"><label class="field" for="sqCode">Squad code<input id="sqCode" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123" style="text-transform:uppercase" value="' + esc(F.code) + '"></label><button class="btn teal" type="button" id="sqJoin">Join</button></div></div>' +
    '<div class="card stack" id="sqSecNew" style="scroll-margin-top:90px"><h2 class="h3" id="sqNewH" style="font-size:1.2rem">Create a squad</h2><div class="sqNewF">' +
    '<label class="field" for="sqName">Squad name<input id="sqName" maxlength="30" autocomplete="off" placeholder="For example: The Chem Crew" value="' + esc(F.name) + '"></label>';
  if (isNew) h += pickerHTML("sqNew", F.emblem, F.color) +
    '<label class="field" for="sqMotto">Motto (optional)<input id="sqMotto" maxlength="' + MOTTO_MAX + '" autocomplete="off" placeholder="For example: We solve it together" value="' + esc(F.motto) + '" aria-describedby="sqMottoHint"></label>' +
    '<p class="sqNote" id="sqMottoHint">Other students can see the name and the motto. Keep them kind: no names of people, no phone numbers, no links.</p>' +
    '<div class="sqPrev" id="sqPrev" aria-hidden="true">' + previewHTML() + "</div>" +
    '<div class="sqActs"><button class="btn gold" type="button" id="sqCreatePub">🌍 Create a public squad</button><button class="btn" type="button" id="sqCreate">🔒 Create an invite-only squad</button></div>' +
    '<p class="sqNote"><b style="color:var(--ivory)">Public:</b> any student can find the squad and join it while it has room. <b style="color:var(--ivory)">Invite only:</b> friends join with your 6-letter code. You can change this later, and a squad holds up to ' + max + " members.</p>";
  else h += '<p class="small muted" style="margin:0">You get a 6-letter code to send to your friends.</p><div class="row"><button class="btn gold" type="button" id="sqCreate">Create</button></div>';
  h += '<p class="sqMsg" id="sqNewMsg" role="status" aria-live="polite"></p></div></div></div></section>';
  h += '<section class="sqSec" aria-labelledby="sqWhyH"><div class="sqSecH"><h2 id="sqWhyH">What a squad gives you</h2></div><div class="sqFacts"><div class="sqFact"><i aria-hidden="true">👥</i><b>Up to ' + max + ' members</b><span>Friends, or students you meet here.</span></div><div class="sqFact"><i aria-hidden="true">🎯</i><b>One shared goal</b><span>Everyone\'s XP this week adds up.</span></div>' +
    '<div class="sqFact"><i aria-hidden="true">⚔️</i><b>Squad challenges</b><span>The same quiz for all of you.</span></div><div class="sqFact"><i aria-hidden="true">🐉</i><b>Monthly Boss</b><span>Your damage counts for your squad.</span></div></div></section>';
  return h + hallSection(null);
}

/* ------------------------------------------------------------------ in a squad: the hub ------------------------------------------------------------------ */
function editHTML(sq) {
  var E = STATE.edit, max = Number(sq.motto_max) || MOTTO_MAX;
  return '<div class="sqEditBox" id="sqEditBox" role="group" aria-label="Emblem and motto">' + pickerHTML("sqEd", E.emblem, E.color) +
    '<label class="field" for="sqEdMotto">Motto (optional)<input id="sqEdMotto" maxlength="' + max + '" autocomplete="off" placeholder="For example: We solve it together" value="' + esc(E.motto) + '" aria-describedby="sqEdHint"></label>' +
    '<p class="sqNote" id="sqEdHint">Other students can see the motto. Keep it kind: no names of people, no phone numbers, no links.</p>' +
    '<div class="sqActs"><button class="btn gold" type="button" id="sqEdSave">Save</button><button class="btn" type="button" id="sqEdCancel">Cancel</button></div><p class="sqMsg" id="sqEdMsg" role="status" aria-live="polite"></p></div>';
}
function settingsHTML(sq, goal, goals, total, pct) {
  var isNew = sq.max != null, hold = sq.hold_until ? Date.parse(sq.hold_until) : NaN, held = !!sq.hold_until, h = '<div class="card stack" id="sqSettings"><h3>Squad settings</h3>';
  var ownerName = ""; sq.members.forEach(function (m) { if (m.is_owner) ownerName = m.is_me ? "" : String(m.name || ""); });
  if (sq.is_owner) {
    h += '<label class="field" for="sqGoal">Weekly goal (you are the owner)<select id="sqGoal">' + goals.map(function (g) { return '<option value="' + g + '"' + (g === goal ? " selected" : "") + ">Goal " + n(g) + " XP</option>"; }).join("") + "</select></label>";
    if (isNew) {
      h += '<fieldset class="sqSeg" id="sqVis"><legend>Who can join</legend><div><label><input type="radio" name="sqVis" value="public"' + (sq.is_public ? " checked" : "") + (held ? " disabled" : "") + '><span>🌍 Public</span></label><label><input type="radio" name="sqVis" value="invite"' + (sq.is_public ? "" : " checked") + '><span>🔒 Invite only</span></label></div></fieldset>' +
        '<p class="sqNote" id="sqVisNote">' + (held ? "Other students reported this squad, so it is off the public list" + (hold > Date.now() ? " until " + esc(dayText(hold)) : " for now") + ". It works as before for its members."
          : sq.is_public ? "Public: any student can find this squad on the list and join it while it has room." : "Invite only: students join with the code. Make it public to let anyone find it.") + "</p>";
      h += STATE.edit ? editHTML(sq) : '<div class="sqActs"><button class="btn" type="button" id="sqEdOpen">🎨 Change emblem and motto</button><button class="btn" type="button" id="sqNewCode">🔁 New invite code</button></div>';
    }
  } else {
    h += '<p class="sqNote">Weekly goal: <b style="color:var(--ivory)">' + n(goal) + " XP</b>." + (isNew ? " Who can join: <b style=\"color:var(--ivory)\">" + (sq.is_public ? "anyone (public squad)" : "friends with the code (invite only)") + "</b>." : "") +
      " " + (ownerName ? "The owner, " + esc(ownerName) + ", can change these." : "The squad owner can change these.") + "</p>";
  }
  h += '<div class="sqActs">' + EV.shareBtn({ k: "squad", e: "👥", ey: "Study squad", b: n(total) + " XP", bs: sq.name, l: "My EduVerse squad earned " + n(total) + " XP this week (" + pct + "% of our goal).", a: "#2fe0cd" }).replace("btn sm", "btn") +
    '<button class="btn ghost" type="button" id="sqLeave">Leave squad</button></div><div class="small" id="sqMsg" role="status" aria-live="polite"></div>' +
    '<p class="sqNote">' + (sq.is_owner && isNew && sq.members.length > 1 ? "Before you leave, you can pass the squad on: use “Manage” next to a member. If you leave without doing that, the member who has been here longest becomes the owner."
      : "If the owner leaves, the member who has been here longest becomes the owner.") + (sq.members.length === 1 ? " You are the only member: if you leave, the squad is deleted." : "") + "</p></div>";
  return h;
}
function hubHTML(sq) {
  var total = 0; sq.members.forEach(function (m) { total += Number(m.xp) || 0; });
  var goal = Number(sq.weekly_goal) || 1500, pct = Math.min(100, Math.round(100 * total / goal)), goals = GOALS.indexOf(goal) < 0 ? GOALS.concat([goal]).sort(function (a, b) { return a - b; }) : GOALS;
  var isNew = sq.max != null, h = "";
  h += '<nav class="sqJump" aria-label="On this page"><button type="button" data-sqjump="sqSecMine">👥 My squad</button><button type="button" data-sqjump="sqSecChat">💬 Chat</button><button type="button" data-sqjump="sqSecCh">⚔️ Challenges</button>' + (EV.hall ? '<button type="button" data-sqjump="sqSecHall">📚 Study hall</button>' : "") + (STATE.top.length ? '<button type="button" data-sqjump="sqSecTop">🏆 Top squads</button>' : "") + "</nav>";
  h += '<section class="sqSec" id="sqSecMine" aria-labelledby="sqMineH"><div class="sqSecH"><h2 id="sqMineH">My squad</h2><span>members, goal and invite</span></div>' +
    '<div class="card sqHero"><div class="sqHeroL">' +
    (isNew ? '<div class="sqId">' + crest(sq.emblem, sq.color, 76) + '<div class="sqIdT"><h3 id="sqTitle">' + esc(sq.name) + "</h3>" + (sq.motto ? '<p class="sqMotto" id="sqMottoLine">“' + esc(sq.motto) + "”</p>" : "") +
        '<div class="sqPills"><span class="pill ' + (sq.is_public ? "teal" : "") + '" id="sqKind">' + (sq.is_public ? "🌍 Public squad" : "🔒 Invite only") + '</span><span class="pill gold" id="sqCount">' + countText(sq) + "</span></div></div></div>"
      : '<div class="hd"><h3 id="sqTitle">👥 ' + esc(sq.name) + '</h3><span class="pill gold" id="sqCount">' + countText(sq) + "</span></div>") +
    '<div><div class="sqGoalT"><b>This week: ' + n(total) + ' / ' + n(goal) + ' XP</b><span>' + pct + '% of the goal</span></div><div class="bar" role="img" aria-label="' + pct + ' percent of the weekly goal"><i style="width:' + pct + '%"></i></div></div>' +
    (pct >= 100 ? '<p class="small" style="margin:0;color:var(--ok)">🎉 Your squad hit its weekly goal! The week ends in <span data-sqweek>' + weekLeft() + "</span>.</p>"
      : '<p class="sqNote">Every member\'s XP this week counts. ' + n(Math.max(0, goal - total)) + ' XP to go, and the week ends in <span data-sqweek id="sqWeekEnd">' + weekLeft() + "</span>.</p>") + "</div>" +
    '<div class="sqHeroR"><div class="small muted">Invite code</div><div class="sqCode" id="sqCodeNow">' + esc(sq.code) + '</div><p class="sqNote" id="sqFree">' + freeText(sq) + '</p><div class="row"><button class="btn teal" type="button" id="sqCopy">Copy invite</button></div></div></div>' +
    '<div class="sqGrid"><div class="card stack"><div class="hd"><h3>Members</h3><span class="small muted">this week\'s XP</span></div><div class="stack" id="sqMembers" style="gap:8px">' + membersHTML(sq) + "</div>" +
    '<p class="sqNote">XP counts only for members who appear on the leaderboard (Ranks page). Hidden members show 0.</p></div>' +
    settingsHTML(sq, goal, goals, total, pct) + "</div></section>";
  h += '<section class="sqSec" id="sqSecChat" aria-labelledby="sqChatH"><div class="sqSecH"><h2 id="sqChatH">Squad chat</h2><span>only your squad sees it</span></div><div id="sqChatBox"></div></section>';
  h += '<section class="sqSec" id="sqSecCh" aria-labelledby="sqChH"><div class="sqSecH"><h2 id="sqChH">Squad challenges</h2><span>the same questions for everyone</span></div><div id="chBox"></div></section>';
  return h + hallSection(sq);
}
function paint(el) {
  if (!el.isConnected || EV.route.name !== "squad") return;
  var body = el.querySelector("#sqBody"); if (!body) { skeleton(el); body = el.querySelector("#sqBody"); }
  if (!LV.hasSession()) { body.innerHTML = '<div class="empty"><b>Sign in to join a squad</b><span>Squads use your account XP.</span><a class="btn gold sm" href="#signin">Sign in</a></div>'; return; }
  if (STATE.err === "setup") { body.innerHTML = '<div class="empty"><b>Squads are almost ready</b><span>The squad database step has not been finished yet. Please check back soon.</span>' + (EV.hall ? '<a class="btn gold sm" href="#hall">📚 Open the Study hall</a>' : "") + "</div>"; return; }
  if (STATE.err) { body.innerHTML = '<div class="empty"><b>Could not load squads</b><span>' + esc(STATE.err) + '</span><button class="btn gold sm" type="button" id="sqRetry">Try again</button></div>'; return; }
  if (STATE.sq === undefined) { body.innerHTML = '<div class="empty"><b>Loading your squad…</b></div>'; return; }
  var sq = STATE.sq, h = (sq ? hubHTML(sq) : lobbyHTML()) + topHTML();
  var act = document.activeElement, fid = act && body.contains(act) ? act.id : "", sel = null;
  if (fid && act.tagName === "INPUT") { try { sel = [act.selectionStart, act.selectionEnd]; } catch (e) { sel = null; } }
  /* the challenge card of the same squad stays as it is (it has its own timers) unless an action asked for a fresh one */
  var oldCh = sq && !STATE.chFresh && STATE.chName === sq.name ? body.querySelector("#chBox") : null; if (oldCh && !oldCh.firstChild) oldCh = null;
  STATE.chFresh = false;
  body.innerHTML = h;
  if (fid && focusId(fid) && sel && sel[0] != null) { try { document.getElementById(fid).setSelectionRange(sel[0], sel[1]); } catch (e) { } }
  var hb = body.querySelector("#sqHallBox"); if (hb) hb.__h = hb.innerHTML ? hallHTML(sq) : "";
  var mb = body.querySelector("#sqMembers"); if (mb) mb.__h = membersHTML(sq);
  var fb = body.querySelector("#sqFindBox"); if (fb) fb.__h = findHTML();
  var up = el.querySelector("#sqUpTo"); if (up) up.textContent = "up to " + maxOf() + " friends";
  var ch = body.querySelector("#chBox");
  if (ch && oldCh) ch.replaceWith(oldCh); else if (ch && EV.challenge) EV.challenge.mount(ch);
  STATE.chName = ch ? sq.name : "";
  var talk = body.querySelector("#sqChatBox");
  if (EV.squadChat) { if (talk) EV.squadChat.mount(talk, sq.name); else if (!sq) EV.squadChat.forget(); }
  if (fid === "scInp") focusId(fid);
}
/* once a minute: has the squad changed (a new member, XP, the owner removed me)? Drawn again only when it has. */
function quiet(el) {
  if (STATE.busy || !STATE.sq || STATE.err || document.hidden) return;
  rpc("eduverse_my_squad").then(function (r) {
    if (!onPage(el) || STATE.busy || !STATE.sq) return;
    if (!r) {
      STATE.sq = null; STATE.man = { key: "", step: "" }; STATE.edit = null; STATE.pub.st = ""; DASH.at = 0; DASH.sq = undefined;
      EV.toast("You are no longer in that squad."); paint(el); findLoad(el, true); return;
    }
    if (JSON.stringify(r) === JSON.stringify(STATE.sq)) return;
    STATE.sq = r; STATE.isNew = r.max != null;
    if (!r.is_owner) { STATE.man = { key: "", step: "" }; STATE.edit = null; }
    else if (STATE.man.key && !r.members.some(function (m) { return keyOk(m.key) === STATE.man.key; })) STATE.man = { key: "", step: "" };
    paint(el);
  }, function () { });
}
function say(id, text, bad) { var m = document.getElementById(id); if (m) { m.textContent = text || ""; m.className = (m.className || "").replace(/\s*\bbad\b/, "") + (text && bad ? " bad" : ""); } else if (text) EV.toast(text); }
function jumpTo(id) {
  var sec = document.getElementById(id); if (!sec) return;
  var calm = false; try { calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (x) { }
  sec.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  var hd = sec.querySelector("h2"); if (hd) { hd.tabIndex = -1; try { hd.focus({ preventScroll: true }); } catch (x) { } }
}
function readPick(el, pre, into) {
  var e = el.querySelector('input[name="' + pre + 'Em"]:checked'), c = el.querySelector('input[name="' + pre + 'Col"]:checked');
  if (e) into.emblem = emOf(e.value); if (c) into.color = colOf(c.value);
}
function wire(el) {
  if (el.__sqWired) return; el.__sqWired = 1;
  function errText(e) { return e.setup ? "Squads are not ready yet." : (e.message || "Something went wrong"); }
  /* one action at a time (a second tap sends nothing); then the squad is read again. after(r) runs when both are done. */
  function run(start, okMsg, after) {
    if (STATE.busy) return; STATE.busy = true;
    start().then(function (r) { STATE.busy = false; STATE.chFresh = true; if (okMsg) EV.toast(okMsg); return load(el, true).then(function () { if (after) after(r); }); },
      function (e) { STATE.busy = false; EV.toast(errText(e)); if (after) after(null, e); });
  }
  function create(pub) {
    var F = STATE.form, name = F.name.replace(/\s+/g, " ").trim(), motto = F.motto.replace(/\s+/g, " ").trim(), isNew = STATE.pub.st !== "setup", bad;
    if (name.length < 2) { say("sqNewMsg", "Give your squad a name (2 to 30 characters).", true); focusId("sqName"); return; }
    if ((bad = nameBad(name))) { say("sqNewMsg", bad, true); focusId("sqName"); return; }
    if (isNew && (bad = mottoBad(motto))) { say("sqNewMsg", bad, true); focusId("sqMotto"); return; }
    if (STATE.busy) return; STATE.busy = true; say("sqNewMsg", "Creating your squad…", false);
    var p = isNew ? rpc("eduverse_squad_start", { p_name: name, p_public: !!pub, p_emblem: F.emblem, p_color: F.color, p_motto: motto })
      /* the server step for public squads is not there yet: the older way (invite only, no emblem) */
      .catch(function (e) { if (!e.setup) throw e; STATE.pub.st = "setup"; STATE.isNew = false; if (pub) { var x = new Error("Public squads are almost ready. For now you can create an invite-only squad."); throw x; } return rpc("eduverse_squad_create", { p_name: name }); })
      : rpc("eduverse_squad_create", { p_name: name });
    p.then(function () {
      STATE.busy = false; STATE.form = { name: "", motto: "", code: "", emblem: "", color: "" };
      EV.toast(pub ? "👥 Squad created. It is on the public list now." : "👥 Squad created. Send the code to your friends.");
      load(el).then(function () { jumpTo("sqSecMine"); });
    }, function (e) { STATE.busy = false; if (STATE.pub.st === "setup" && el.querySelector("#sqCreatePub")) paint(el); say("sqNewMsg", errText(e), true); });
  }
  function joined(name) { STATE.form.code = ""; EV.toast("🎉 You joined " + name + "!"); load(el).then(function () { jumpTo("sqSecMine"); }); }
  el.addEventListener("click", function (e) {
    var t = e.target; if (!onPage(el) || !t.closest) return; var b, P = STATE.pub, sq = STATE.sq;
    if ((b = t.closest("[data-sqjump]"))) { jumpTo(b.getAttribute("data-sqjump")); return; }
    if (t.closest("#sqRetry")) { load(el); return; }
    /* ---- the public list ---- */
    if (t.closest("#sqFindGo")) { P.q = P.typed.replace(/\s+/g, " ").trim().slice(0, 30); findLoad(el, true); return; }
    if (t.closest("#sqFindClear") || t.closest("#sqFindClear2")) { P.q = ""; P.typed = ""; findLoad(el, true).then(function () { focusId("sqFindQ"); }); return; }
    if (t.closest("#sqFindRefresh") || t.closest("#sqFindRetry")) { P.st = P.st === "err" ? "loading" : P.st; findLoad(el, false).then(function () { if (P.st === "ok") EV.toast("The list is up to date."); }); return; }
    if (t.closest("#sqFindMore")) { if (!P.busyMore) findLoad(el, false, true); return; }
    if ((b = t.closest("[data-sqjoin]"))) {
      var id = idOk(b.getAttribute("data-sqjoin")); if (!id || P.busyId || STATE.busy) return;
      P.busyId = id; P.ask = ""; findPaint(el);
      rpc("eduverse_squad_join_public", { p_squad: id }).then(function (r) { P.busyId = ""; joined(r && r.name ? r.name : "the squad"); },
        function (er) { P.busyId = ""; EV.toast(errText(er)); findLoad(el, false); });
      return;
    }
    if ((b = t.closest("[data-sqreport]"))) { var rid = idOk(b.getAttribute("data-sqreport")); P.ask = P.ask === rid ? "" : rid; findPaint(el); if (P.ask) focusId("sqRepNo"); return; }
    if (t.closest("#sqRepNo")) { var back = P.ask; P.ask = ""; findPaint(el); focusId("sqRep_" + back); return; }
    if ((b = t.closest("[data-sqreportyes]"))) {
      var pid = idOk(b.getAttribute("data-sqreportyes")); if (!pid || STATE.busy) return; STATE.busy = true;
      rpc("eduverse_squad_report", { p_squad: pid }).then(function () {
        STATE.busy = false; P.ask = ""; P.rows = P.rows.filter(function (x) { return x.id !== pid; }); P.total = Math.max(0, P.total - 1);
        EV.toast("Thank you. EduVerse will look at it."); findPaint(el); focusId("sqFindQ"); if (!P.rows.length) findLoad(el, true);
      }, function (er) { STATE.busy = false; EV.toast(errText(er)); });
      return;
    }
    /* ---- create, join with a code ---- */
    if (t.closest("#sqCreatePub")) { create(true); return; }
    if (t.closest("#sqCreate")) { create(false); return; }
    if (t.closest("#sqJoin")) {
      var code = STATE.form.code.trim().toUpperCase();
      if (code.length < 6) { EV.toast("A squad code has 6 letters and numbers."); focusId("sqCode"); return; }
      if (STATE.busy) return; STATE.busy = true;
      rpc("eduverse_squad_join", { p_code: code }).then(function (name) {
        STATE.busy = false;
        if (!name) { EV.toast("No squad has that code. Check it and try again."); return; }
        joined(name);
      }, function (er) { STATE.busy = false; EV.toast(er.setup ? "Squads are not ready yet." : (er.message || "Could not join.")); });
      return;
    }
    /* ---- my squad ---- */
    if (t.closest("#sqCopy")) {
      if (!sq) return; var txt = 'Join my EduVerse study squad "' + sq.name + '": open ' + siteUrl() + "#squad and enter the code " + sq.code;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast("Invite copied. Paste it to your friends."); }, function () { EV.toast(txt); });
      else EV.toast(txt);
      return;
    }
    if ((b = t.closest("#sqLeave"))) {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to leave"; setTimeout(function () { if (b.isConnected) { b.textContent = "Leave squad"; delete b.dataset.sure; } }, 4000); return; }
      STATE.man = { key: "", step: "" }; STATE.edit = null; STATE.pub.st = "";
      run(function () { return rpc("eduverse_squad_leave"); }, "You left the squad."); return;
    }
    /* ---- the owner's tools ---- */
    if ((b = t.closest("[data-sqman]"))) { var k = keyOk(b.getAttribute("data-sqman")); STATE.man = STATE.man.key === k ? { key: "", step: "" } : { key: k, step: "" }; hallPaint(el); if (STATE.man.key) focusId("sqManPass"); else focusId("sqMan_" + k); return; }
    if (t.closest("#sqManNo")) { var was = STATE.man.key, step = STATE.man.step; if (step) { STATE.man.step = ""; hallPaint(el); focusId(step === "pass" ? "sqManPass" : "sqManRemove"); } else { STATE.man = { key: "", step: "" }; hallPaint(el); focusId("sqMan_" + was); } return; }
    if (t.closest("#sqManPass")) { STATE.man.step = "pass"; hallPaint(el); focusId("sqManNo"); return; }
    if (t.closest("#sqManRemove")) { STATE.man.step = "remove"; hallPaint(el); focusId("sqManNo"); return; }
    if ((b = t.closest("#sqManYes"))) {
      var mk = STATE.man.key, what = b.getAttribute("data-sqdo"), who = ""; if (!mk || !sq) return;
      sq.members.forEach(function (m) { if (keyOk(m.key) === mk) who = String(m.name || "The member"); });
      STATE.man = { key: "", step: "" };
      run(function () { return rpc(what === "pass" ? "eduverse_squad_pass" : "eduverse_squad_remove", { p_member: mk }); }, what === "pass" ? "👑 " + who + " is the owner now." : who + " was removed from the squad.", function () { jumpTo("sqSecMine"); });
      return;
    }
    if (t.closest("#sqEdOpen")) { if (!sq) return; STATE.edit = { emblem: emOf(sq.emblem), color: colOf(sq.color), motto: String(sq.motto || "") }; paint(el); focusId("sqEdMotto"); return; }
    if (t.closest("#sqEdCancel")) { STATE.edit = null; paint(el); focusId("sqEdOpen"); return; }
    if (t.closest("#sqEdSave")) {
      var E = STATE.edit; if (!E) return; readPick(el, "sqEd", E); var mo = E.motto.replace(/\s+/g, " ").trim(), bad = mottoBad(mo);
      if (bad) { say("sqEdMsg", bad, true); focusId("sqEdMotto"); return; }
      if (STATE.busy) return; STATE.busy = true; say("sqEdMsg", "Saving…", false);
      rpc("eduverse_squad_edit", { p_emblem: E.emblem, p_color: E.color, p_motto: mo }).then(function () { STATE.busy = false; STATE.edit = null; EV.toast("Saved. Your squad has a new look."); load(el, true).then(function () { focusId("sqEdOpen"); }); },
        function (er) { STATE.busy = false; say("sqEdMsg", er.setup ? "This is almost ready. Please try again later." : errText(er), true); });
      return;
    }
    if ((b = t.closest("#sqNewCode"))) {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: the old code will stop working"; setTimeout(function () { if (b.isConnected) { b.textContent = "🔁 New invite code"; delete b.dataset.sure; } }, 5000); return; }
      run(function () { return rpc("eduverse_squad_new_code"); }, "The squad has a new invite code. The old one no longer works.", function () { focusId("sqNewCode"); }); return;
    }
  });
  el.addEventListener("change", function (e) {
    if (!onPage(el) || !e.target.closest) return; var t = e.target;
    if (t.closest("#sqGoal")) { run(function () { return rpc("eduverse_squad_set_goal", { p_goal: +t.value }); }, "Weekly goal updated."); return; }
    if (t.name === "sqVis") {
      var pub = t.value === "public";
      run(function () { return rpc("eduverse_squad_edit", { p_public: pub }); }, pub ? "🌍 Your squad is public now: anyone can find it and join." : "🔒 Your squad is invite only now.", function (r, er) {
        if (er) paint(el);                                   /* the choice goes back to what the server has */
        var inp = el.querySelector('input[name="sqVis"]:checked'); if (inp) try { inp.focus({ preventScroll: true }); } catch (x) { }
      });
      return;
    }
    if (t.name === "sqNewEm" || t.name === "sqNewCol") { readPick(el, "sqNew", STATE.form); var pv = document.getElementById("sqPrev"); if (pv) pv.innerHTML = previewHTML(); return; }
    if (t.name === "sqEdEm" || t.name === "sqEdCol") { if (STATE.edit) readPick(el, "sqEd", STATE.edit); return; }
  });
  el.addEventListener("input", function (e) {
    if (!onPage(el)) return; var t = e.target, F = STATE.form, pv;
    if (t.id === "sqName") { F.name = t.value; pv = document.getElementById("sqPrev"); if (pv) pv.innerHTML = previewHTML(); say("sqNewMsg", "", false); }
    else if (t.id === "sqMotto") { F.motto = t.value; pv = document.getElementById("sqPrev"); if (pv) pv.innerHTML = previewHTML(); say("sqNewMsg", "", false); }
    else if (t.id === "sqCode") F.code = t.value;
    else if (t.id === "sqFindQ") STATE.pub.typed = t.value;
    else if (t.id === "sqEdMotto" && STATE.edit) { STATE.edit.motto = t.value; say("sqEdMsg", "", false); }
  });
  el.addEventListener("keydown", function (e) {
    if (!onPage(el) || !e.target) return; var id = e.target.id, go;
    if (e.key === "Escape") { if (STATE.pub.ask && e.target.closest && e.target.closest(".sqPubAsk")) { go = $("#sqRepNo"); if (go) go.click(); } else if (STATE.man.key && e.target.closest && e.target.closest("#sqManBox")) { go = $("#sqManNo"); if (go) go.click(); } return; }
    if (e.key !== "Enter") return;
    go = id === "sqCode" ? "#sqJoin" : id === "sqFindQ" ? "#sqFindGo" : id === "sqEdMotto" ? "#sqEdSave" : id === "sqName" && !$("#sqCreatePub") ? "#sqCreate" : "";
    if (go) { e.preventDefault(); var c = $(go); if (c) c.click(); }
  });
}
function stopTimer() { if (STATE.timer) { clearInterval(STATE.timer); STATE.timer = 0; } }
function minute(el) {
  if (!onPage(el)) { stopTimer(); return; }
  var txt = weekLeft(); [].forEach.call(el.querySelectorAll("[data-sqweek]"), function (x) { if (x.textContent !== txt) x.textContent = txt; });
  if (!document.hidden) { hallLoad(el, true); quiet(el); }
}
V.squad = function (el) {
  STATE.el = el; STATE.man = { key: "", step: "" }; STATE.edit = null; STATE.pub.st = ""; STATE.pub.ask = ""; STATE.pub.busyId = "";
  skeleton(el); wire(el); load(el);
  /* once a minute while this page is open (it stops when the student leaves): the countdown, and who is studying now */
  stopTimer();
  STATE.timer = setInterval(function () { minute(el); }, 60000);
  var prev = EV.cleanup; EV.cleanup = function () { stopTimer(); if (typeof prev === "function") try { prev(); } catch (e) { } };
};
document.addEventListener("ev-hall", function () { var el = STATE.el; if (!el || !onPage(el) || !EV.hall || !EV.hall.state) return; STATE.hall = EV.hall.state(); hallPaint(el); });
window.addEventListener("hashchange", function () { setTimeout(function () { if (!EV.route || EV.route.name !== "squad") stopTimer(); }, 0); });
/* a squad card on the dashboard: this week's progress, the running challenge, and links to the squad page */
var DASH = { at: 0, sq: undefined, ch: null, err: "" };
function dashMax() { return okMax(DASH.sq && DASH.sq.max) || maxOf(); }
function dashBody() {
  var sq = DASH.sq, h = '<div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">👥 ' + (sq ? esc(sq.name) : "Study squads") + '</h3>' + (sq ? '<span class="pill gold">' + sq.members.length + ' / ' + dashMax() + ' members</span>' : "") + '</div>';
  if (DASH.sq === undefined) return h + '<p class="small muted" style="margin:0">Loading your squad…</p></div>';
  if (!sq) return h + '<p class="small muted" style="margin:0">Study in a squad of up to ' + dashMax() + '. Everyone’s XP this week adds up to one shared goal, and you can set each other quiz challenges. Join a public squad or make your own.</p>' +
    '<div class="row"><a class="btn teal sm" href="#squad" id="sqDashGo">👥 Study squads</a></div></div>';
  var total = 0; sq.members.forEach(function (m) { total += Number(m.xp) || 0; });
  var goal = Number(sq.weekly_goal) || 1500, pct = Math.min(100, Math.round(100 * total / goal)), ch = DASH.ch, line = "";
  if (ch && ch.active) {
    var me = (ch.scores || []).filter(function (x) { return x.is_me; })[0];
    line = '<p style="margin:0">⚔️ <b>' + esc(ch.title) + ' challenge</b> <span class="small muted">· ' + (ch.scores || []).length + ' of ' + ch.members + ' answered' + (me ? ' · you scored ' + me.score + ' / ' + me.total : '') + '</span></p>';
  }
  return h + '<div><div class="row" style="justify-content:space-between"><b>This week: ' + n(total) + ' / ' + n(goal) + ' XP</b><span class="small muted">' + pct + '%</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' + line +
    '<div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn ' + (ch && ch.active && !(ch.scores || []).some(function (x) { return x.is_me; }) ? 'gold' : 'teal') + ' sm" href="#squad" id="sqDashGo">' + (ch && ch.active && !(ch.scores || []).some(function (x) { return x.is_me; }) ? '⚔️ Take the challenge' : '👥 Open my squad') + '</a>' +
    '<button class="btn sm" type="button" id="sqDashCopy">Copy invite</button></div></div>';
}
function dashPaint(el) { var box = el.querySelector("#sqDash"); if (box) box.innerHTML = dashBody(); }
function dashLoad(el) {
  if (DASH.sq !== undefined && Date.now() - DASH.at < 60000) { dashPaint(el); return; }
  DASH.sq = DASH.sq === undefined ? undefined : DASH.sq; dashPaint(el);
  rpc("eduverse_my_squad").then(function (sq) {
    DASH.sq = sq && sq.members ? sq : null; DASH.at = Date.now();
    if (DASH.sq) STATE.isNew = DASH.sq.max != null;
    if (!DASH.sq) { DASH.ch = null; dashPaint(el); return; }
    return rpc("eduverse_challenge_current").then(function (c) { DASH.ch = c || null; }, function () { DASH.ch = null; }).then(function () { dashPaint(el); });
  }, function () { DASH.sq = null; DASH.at = Date.now(); dashPaint(el); });
}
var origDash = V.dashboard;
V.dashboard = function (el) {
  origDash(el);
  try {
    if (!LV.hasSession() || !el || el.querySelector("#sqDash")) return;
    var anchor = el.querySelector("#coachCard") || el.querySelector(".dashTop"); if (!anchor) return;
    anchor.insertAdjacentHTML("afterend", '<section class="sect" id="sqDash" style="padding-top:18px"></section>');
    dashLoad(el);
    el.querySelector("#sqDash").addEventListener("click", function (e) {
      if (!e.target.closest("#sqDashCopy") || !DASH.sq) return;
      var txt = 'Join my EduVerse study squad "' + DASH.sq.name + '": open ' + siteUrl() + "#squad and enter the code " + DASH.sq.code;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { EV.toast("Invite copied. Paste it to your friends."); }, function () { EV.toast(txt); });
      else EV.toast(txt);
    });
  } catch (e) { if (window.console) console.error(e); }
};
/* leaving or joining a squad on the squad page must show on the dashboard next time */
var origLoad = load; load = function () { DASH.at = 0; DASH.sq = undefined; return origLoad.apply(null, arguments); };
/* a link to squads on the Ranks page */
var origRanks = V.ranks;
V.ranks = function (el) {
  origRanks(el);
  var head = $(".pageHead", el);
  if (head && !$("#sqLink", el)) head.insertAdjacentHTML("beforeend", '<div class="row" style="margin-top:12px"><a class="btn teal sm" id="sqLink" href="#squad">👥 Study squads</a></div>');
};
/* for other pages (the Monthly Boss sends students without a squad here) and for the tests */
EV.squads = { crest: crest, emblems: EMBLEM_IDS.slice(), colors: COLOR_IDS.slice(), state: function () { return STATE; }, weekLeft: weekLeft };
})();
