/* EduVerse new design — ☰ side menu, notifications bell, text size (matches the live site's menu and bell) */
(function(){
"use strict";
var EV=window.EV,$=EV.$,$$=EV.$$,esc=EV.esc,ST=EV.ST;
ST.notifsRead=ST.notifsRead||[];ST.notifsHidden=ST.notifsHidden||[];if(ST.futureNotify===undefined)ST.futureNotify=false;if(!ST.font)ST.font=1;

/* ---------- text size ---------- */
function applyFont(){document.documentElement.style.setProperty('--fs',String(ST.font));}
EV.fontStep=function(d){ST.font=d===0?1:Math.min(1.25,Math.max(.85,Math.round((ST.font+d*.05)*100)/100));applyFont();EV.save();EV.toast('Text size '+Math.round(ST.font*100)+'%');};
applyFont();

/* ---------- the ☰ menu ----------
   One element (#drawer), two shapes, drawn from the site map in navmenu.js (EV.nav):
   - computers (821px and wider): ONE wide panel headed NAVIGATION, every category as a column with its numbered pages;
   - phones and tablets: a side drawer with the same categories as groups that open and close (the open page's group starts open).
   Under the pages come the things that fit nowhere else: profile, liked subjects, settings, Knovo, community, sign out. */
var MORE=[['🏠','Home','#home',''],['📚','Choose qualification','#qualifications',''],['📅','Reminders & calendar','#remind','remind'],['ℹ️','About EduVerse','#about',''],['🧭','Take the tour','#tour','tour']];
var DCSS=
  '.nmHead{display:flex;align-items:center;gap:14px}.nmTitle{flex:1;display:flex;align-items:center;gap:14px;margin:0;font:800 .7rem/1 var(--body);letter-spacing:.3em;text-transform:uppercase;color:var(--gold)}.nmTitle::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--goldline),transparent)}'+
  '.drawer .dClose{width:40px;height:40px;flex:none}.drawer .dClose:hover{border-color:var(--goldline);color:var(--gold)}'+
  '.nmNav{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}'+
  '.nmCat{border:1px solid var(--rim);border-radius:16px;background:rgba(255,255,255,.02);overflow:hidden}'+
  '.nmCatH{margin:0;font:inherit;letter-spacing:0}'+
  '.nmCatB{display:flex;align-items:center;gap:11px;width:100%;min-height:52px;padding:0 14px;border:0;background:transparent;color:var(--ivory);font:700 .95rem var(--body);text-align:left;text-decoration:none;cursor:pointer}'+
  '.nmCatB .ic{flex:none;width:1.5em;text-align:center}.nmCatB .t{flex:1;min-width:0}.nmCatB .n{flex:none;font:700 .68rem var(--mono);color:#9aa2ab}'+
  '.nmCatB .chev{flex:none;width:8px;height:8px;border-right:1.8px solid #9aa2ab;border-bottom:1.8px solid #9aa2ab;transform:translateY(-2px) rotate(45deg);transition:transform .2s}.nmCatB[aria-expanded=true] .chev{transform:translateY(2px) rotate(225deg)}'+
  '.nmCatB .ar,.nmItem .ar{flex:none;color:#9aa2ab;transition:transform .2s,color .2s}.nmCatB:hover .ar,.nmItem:hover .ar,.nmItem:focus-visible .ar{transform:translateX(4px);color:var(--gold)}'+
  '.nmCatB:focus-visible,.nmItem:focus-visible{outline:2px solid var(--gold);outline-offset:-2px;border-radius:12px}'+
  '.nmCat.cur>.nmCatH .t,.nmCat.cur>.nmCatB .t{color:var(--gold)}'+
  '.nmList{list-style:none;margin:0;padding:0 8px 8px}.nmList li{border-top:1px solid var(--rim)}'+
  '.nmItem{display:grid;grid-template-columns:2em minmax(0,1fr) auto auto;align-items:center;gap:8px;min-height:44px;padding:6px 8px;border-radius:10px;text-decoration:none;color:var(--ivory);font-size:.9rem;font-weight:600;position:relative;overflow-wrap:normal;word-break:normal}'+
  '.nmItem .no{font:700 .72rem var(--mono);color:#9aa2ab;letter-spacing:.04em}.nmItem:hover{background:rgba(255,255,255,.05)}.nmItem:hover .no{color:var(--gold)}'+
  '.nmItem.on{background:var(--goldsoft);color:var(--gold)}.nmItem.on .no{color:var(--gold)}.nmItem .nmHere{grid-column:3}'+
  '.nmItem .nmBadge{grid-column:3}'+
  '.nmQuals{display:flex;flex-wrap:wrap;gap:6px;padding:2px 2px 0}.nmQuals a{text-decoration:none;min-height:32px}'+
  '.nmRest{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}'+
  '.frDot{pointer-events:none}'+
  '@media(min-width:821px){'+
    '.drawer{left:50%;right:auto;top:calc(10px + env(safe-area-inset-top,0px));bottom:auto;width:min(1240px,calc(100vw - 24px));max-height:calc(100vh - 20px);border:1px solid var(--rim2);border-radius:26px;padding:20px 24px 24px;gap:18px;box-shadow:0 44px 100px rgba(0,0,0,.78);transform:translate(-50%,-16px) scale(.985);opacity:0;transition:transform .34s cubic-bezier(.2,.8,.2,1),opacity .24s,visibility .34s}'+
    '.drawer.open{transform:translate(-50%,0);opacity:1}'+
    '.nmNav.cols{grid-template-columns:repeat(auto-fit,minmax(176px,1fr));gap:6px 26px;align-items:start}.nmCol{display:grid;gap:14px;align-content:start;min-width:0}'+
    '.nmNav.cols .nmCat{border:0;border-radius:0;background:transparent;overflow:visible}'+
    '.nmNav.cols .nmCatH{display:flex;align-items:center;gap:10px;padding:8px 8px 9px;font:800 .66rem/1.2 var(--body);letter-spacing:.24em;text-transform:uppercase;color:#a9b0b8;border-bottom:1px solid var(--rim2)}.nmNav.cols .nmCat.cur .nmCatH{color:var(--gold);border-bottom-color:var(--goldline)}'+
    '.nmNav.cols .nmList{padding:0}.nmNav.cols .nmList li:first-child{border-top:0}.nmNav.cols .nmItem{min-height:42px;font-size:.88rem}'+
    '.nmRest{grid-template-columns:repeat(auto-fit,minmax(250px,1fr));align-items:start;padding-top:18px;border-top:1px solid var(--rim2)}'+
  '}'+
  '@media(prefers-reduced-motion:reduce){.drawer,.nmCatB .chev,.nmItem .ar,.nmCatB .ar{transition:none!important}}';
(function(){var st=document.createElement('style');st.id='dmCss';st.textContent=DCSS;document.head.appendChild(st);})();
var DOPEN={},mqWide=window.matchMedia?window.matchMedia('(min-width:821px)'):{matches:true};
function isWide(){return !!mqWide.matches;}
function navHTML(wideM){
  var N=EV.nav;if(!N)return '';
  var cats=N.cats(),w=ST.profile?N.where():{cat:'',sub:'',exact:false};
  function item(s,no){var on=w.exact&&s.r===w.sub;return '<li><a class="nmItem'+(on?' on':'')+'" href="'+s.href+'" data-dclose data-go="'+s.r+'"'+(on?' aria-current="page"':'')+'><span class="no" aria-hidden="true">'+no+'</span><span class="nm">'+esc(s.t)+'</span>'+(N.badgeHTML?N.badgeHTML(s.r):'')+(on?'<span class="nmHere"><span class="sr">You are </span>here</span>':'<span class="ar" aria-hidden="true">→</span>')+'</a></li>';}
  var more=MORE.filter(function(m){return !m[3]||typeof EV.views[m[3]]==='function';});
  function moreItems(){return more.map(function(m){return '<li><a class="nmItem" href="'+m[2]+'" data-dclose><span class="no" aria-hidden="true">'+m[0]+'</span><span class="nm">'+esc(m[1])+'</span><span class="ar" aria-hidden="true">→</span></a></li>';}).join('');}
  /* the qualifications that are open today, one tap away (the ones still to come are on the Choose qualification page) */
  var quals='<div class="nmQuals" id="dQuals">'+EV.LEVELS.filter(function(L){return !L.subjects.every(function(o){return o.soon});}).map(function(L){return '<a href="#level-'+L.slug+'" data-dclose class="pill gold">'+esc(L.meta.short)+'</a>';}).join('')+'</div>';
  if(wideM){
    /* columns: the categories in order, short ones share a column so the panel stays low and wide */
    var blocks=cats.map(function(c){return {wt:c.subs.length+1.4,h:'<section class="nmCat'+(c.id===w.cat?' cur':'')+'" data-cat="'+c.id+'" aria-labelledby="dCatH-'+c.id+'"><h3 class="nmCatH" id="dCatH-'+c.id+'"><span aria-hidden="true">'+c.ic+'</span>'+esc(c.t)+'</h3><ul class="nmList" role="list">'+c.subs.map(function(s){return item(s,s.no);}).join('')+'</ul></section>'};});
    blocks.push({wt:more.length+1.4,h:'<section class="nmCat" data-cat="more" aria-labelledby="dCatH-more"><h3 class="nmCatH" id="dCatH-more"><span aria-hidden="true">＋</span>More</h3><ul class="nmList" role="list">'+moreItems()+'</ul></section>'});
    /* as many columns as the panel has room for (4 on a small laptop, 5 or 6 on a wide screen), filled evenly */
    var room=Math.max(3,Math.floor((Math.min(window.innerWidth-24,1240)-48)/186)),cap=Math.max.apply(null,blocks.map(function(b){return b.wt;}))+1,cols=[],guard=0;
    do{var cur=null,sum=0;cols=[];blocks.forEach(function(b){if(!cur||sum+b.wt>cap+.01){cur=[];cols.push(cur);sum=0;}cur.push(b.h);sum+=b.wt;});cap+=1;}while(cols.length>room&&++guard<40);
    return '<nav class="nmNav cols" id="dNav" aria-label="All pages">'+cols.map(function(c){return '<div class="nmCol">'+c.join('')+'</div>';}).join('')+'</nav>'+quals;
  }
  return '<nav class="nmNav" id="dNav" aria-label="All pages">'+cats.map(function(c){
    if(!c.drop)return '<div class="nmCat one'+(c.id===w.cat?' cur':'')+'" data-cat="'+c.id+'"><a class="nmCatB" href="'+c.href+'" data-dclose data-go="'+c.subs[0].r+'"'+(c.id===w.cat&&w.exact?' aria-current="page"':'')+'><span class="ic" aria-hidden="true">'+c.ic+'</span><span class="t">'+esc(c.t)+'</span><span class="ar" aria-hidden="true">→</span></a></div>';
    var open=!!DOPEN[c.id];
    return '<div class="nmCat'+(c.id===w.cat?' cur':'')+'" data-cat="'+c.id+'"><h3 class="nmCatH"><button type="button" class="nmCatB" data-dcat="'+c.id+'" aria-expanded="'+open+'" aria-controls="dCat-'+c.id+'"><span class="ic" aria-hidden="true">'+c.ic+'</span><span class="t">'+esc(c.t)+'</span><span class="n" aria-hidden="true">'+c.subs.length+'</span><span class="sr"> '+c.subs.length+' pages</span><span class="chev" aria-hidden="true"></span></button></h3>'+
      '<ul class="nmList" role="list" id="dCat-'+c.id+'"'+(open?'':' hidden')+'>'+c.subs.map(function(s){return item(s,s.no);}).join('')+'</ul></div>';
  }).join('')+
  '<div class="nmCat" data-cat="more"><h3 class="nmCatH"><button type="button" class="nmCatB" data-dcat="more" aria-expanded="'+!!DOPEN.more+'" aria-controls="dCat-more"><span class="ic" aria-hidden="true">＋</span><span class="t">More</span><span class="chev" aria-hidden="true"></span></button></h3><ul class="nmList" role="list" id="dCat-more"'+(DOPEN.more?'':' hidden')+'>'+moreItems()+'</ul></div>'+
  '</nav>'+quals;
}
EV.renderDrawer=function(){
  var p=ST.profile,favs=ST.favs.map(function(r){return EV.BYREF[r]}).filter(Boolean),rec=ST.recent.map(function(r){return EV.BYREF[r]}).filter(function(o){return o&&favs.indexOf(o)<0}).slice(0,4);
  var wideM=isWide();
  var h='<div class="nmHead"><h2 class="nmTitle" id="dTitle">Navigation</h2><button class="dClose" type="button" data-dclose aria-label="Close menu">✕</button></div>'+
  navHTML(wideM)+
  '<div class="nmRest">'+
  '<section class="dSec"><h4>Profile</h4><div class="dProf"><div class="avatar dAv"'+(p?' data-fm="1"':'')+'>'+esc((p?p.name:'G').charAt(0).toUpperCase())+'</div><div class="grow"><b>'+esc(p?p.name:'Guest student')+'</b><small>'+esc(p&&p.email?p.email:'Student · EduVerse learner')+'</small><small style="color:var(--gold)">⭐ Level '+EV.level(EV.shownXP())+' · '+EV.shownXP()+' XP</small><span class="pill'+(EVLive.isPro()||EVLive.isOwner()?' gold':'')+'" style="width:max-content;margin-top:4px">'+esc(p?EV.planLabel():'🌱 Free plan')+'</span>'+(EVLive.isEducator()?'<span class="pill gold" style="width:max-content;margin-top:4px">🎓 Verified Educator</span>':'')+'</div></div>'+
  (p&&(EVLive.user()||{}).role==='teacher'&&!EVLive.isEducator()?'<a class="btn" href="#educator" data-dclose style="margin-top:10px">🎓 Educator verification</a>':'')+
  (p&&(EVLive.partnerSubjects().length||EVLive.isOwner())?'<a class="btn" href="#partner" data-dclose id="dPartner" style="margin-top:10px">🤝 Partner area</a>':'')+
  (p&&EVLive.isEducator()?'<a class="pill gold" href="#educator" data-dclose id="dEdu" style="margin-top:10px;width:max-content;text-decoration:none">🎓 Verified Educator</a>':'')+
    (p?'<div class="row" id="dEditRow"><button class="btn sm" type="button" id="dEdit">✦ Edit profile</button></div><button class="btn" type="button" id="dOut">🚪 Log out</button>':'<a class="btn gold sm" href="#signin" data-dclose>✦ Sign in / Join free</a>')+'</section>'+
  '<section class="dSec"><h4>❤️ Liked subjects</h4>'+(favs.length?'<div class="dList">'+favs.map(function(o){return '<div class="dItem"><a href="#overview-'+o.slug+'" data-dclose><span>'+o.s.icon+'</span><span class="grow">'+esc(o.s.name)+' <span class="code muted">'+esc(o.s.code)+'</span></span></a><button type="button" data-unfav="'+o.ref+'" aria-label="Remove '+esc(o.s.name)+' from liked subjects">✕</button></div>';}).join('')+'</div>':'<p class="dEmpty">Tap ♡ on any subject and it will be pinned here.</p>')+
  (rec.length?'<h4 style="margin-top:6px">🕘 Recently opened</h4><div class="dList">'+rec.map(function(o){return '<div class="dItem"><a href="#overview-'+o.slug+'" data-dclose><span>'+o.s.icon+'</span><span class="grow">'+esc(o.s.name)+' <span class="code muted">'+esc(o.s.code)+'</span></span></a></div>';}).join('')+'</div>':'')+'</section>'+
  '<section class="dSec"><h4>⚙️ Settings</h4><div class="dRow"><span>🔠 Text size</span><span class="row" style="gap:4px"><button class="btn sm" type="button" data-fs="-1" aria-label="Smaller text">A−</button><button class="btn sm" type="button" data-fs="0" aria-label="Default text size">A</button><button class="btn sm" type="button" data-fs="1" aria-label="Larger text">A+</button></span></div><div class="dRow"><span>🏆 Show me on the leaderboard</span><button class="btn sm'+(EVLive.lbOptIn()?' gold':'')+'" type="button" data-lb aria-pressed="'+EVLive.lbOptIn()+'">'+(EVLive.lbOptIn()?'✓ On':'Off')+'</button></div><div class="dRow"><span>🔔 Future-update alerts</span><button class="btn sm'+(ST.futureNotify?' teal':'')+'" type="button" data-notify>'+(ST.futureNotify?'✓ On':'Turn on')+'</button></div>'+(p&&EV.voice?EV.voice.settingsHTML():'')+'</section>'+
  '<section class="dSec"><h4>✦ Knovo AI</h4><a class="btn teal" href="#knovo" data-dclose>Open Knovo workspace</a><button class="btn" type="button" data-lesson="" data-dclose>✨ Start a Live Lesson</button><button class="btn ghost sm" type="button" data-plans>See Knovo plans</button>'+
    '<h4 style="margin-top:6px">🌐 Community</h4><a class="btn" href="https://www.instagram.com/eduverse.27" target="_blank" rel="noopener">📸 Sneak peeks on Instagram · @eduverse.27</a><p class="dEmpty">New features, study tips and behind-the-scenes previews land on Instagram first. Discord: <b>to be added</b></p></section>'+
  '</div>'+
  (p?'':'<section class="dSec"><a class="btn gold" href="#signin" data-dclose>✦ Sign in / Join</a></section>')+
  '<p class="dFoot">EDUVERSE · Study Platform</p>';
  var d=$('#drawer'),keep=d.scrollTop;d.innerHTML=h;d.scrollTop=keep;d.classList.toggle('mega',wideM);
  var e=$('#dEdit');if(e)e.addEventListener('click',function(){$('#dEditRow').innerHTML='<form class="row" id="dEditF" style="width:100%"><label class="sr" for="dName">Display name</label><input class="inp grow" id="dName" maxlength="30" value="'+esc(p.name)+'"><button class="btn sm gold" type="submit">Save name</button></form><div style="width:100%"><h4 style="margin:12px 0 0">Your frame</h4><div id="dFrames"></div></div>';if(window.EVFrames)EVFrames.picker($('#dFrames'));var i=$('#dName');i.focus();i.select();$('#dEditF').addEventListener('submit',function(ev){ev.preventDefault();var n=i.value.trim();if(!n)return;ST.profile.name=n;EV.save();EV.paintProfile();EV.renderDrawer();EV.toast('Profile updated');});});
  var o=$('#dOut');if(o)o.addEventListener('click',function(){EV.closeDrawer();EV.signOut();});
};
function drawerOpen(){var d=$('#drawer');return !!(d&&d.classList.contains('open'));}
function expand(on){$('#menuBtn').setAttribute('aria-expanded',on?'true':'false');var t=$('#tabMore');if(t)t.setAttribute('aria-expanded',on?'true':'false');}
EV.paintDrawer=function(){if(drawerOpen())EV.renderDrawer();};
var dBack=null;
EV.openDrawer=function(){
  if(drawerOpen())return;
  EV.closeBell();if(EV.nav&&EV.nav.close)EV.nav.close();
  /* on a phone the group of the open page starts open, the other categories closed */
  DOPEN={more:true};var w=EV.nav&&ST.profile?EV.nav.where():null;if(w&&w.cat)DOPEN[w.cat]=true; /* More (Home, the tour …) is short and was always in sight: it starts open too */
  dBack=document.activeElement;
  var d=$('#drawer');d.scrollTop=0;EV.renderDrawer();d.classList.add('open');d.setAttribute('aria-hidden','false');$('#drawerScrim').classList.add('on');expand(true);
  setTimeout(function(){if(!drawerOpen())return;var c=d.querySelector('.dClose');if(c)c.focus();},300);
};
EV.closeDrawer=function(){
  var d=$('#drawer'),was=drawerOpen();d.classList.remove('open');d.setAttribute('aria-hidden','true');$('#drawerScrim').classList.remove('on');expand(false);
  /* the focus goes back to where it was, unless the student has already moved on to something outside the menu */
  if(was&&dBack&&dBack.isConnected&&(d.contains(document.activeElement)||document.activeElement===document.body)){try{dBack.focus({preventScroll:true});}catch(e){}}
  dBack=null;
};
$('#menuBtn').addEventListener('click',function(){if(drawerOpen())EV.closeDrawer();else EV.openDrawer();});
$('#drawerScrim').addEventListener('click',EV.closeDrawer);
if(mqWide.addEventListener)mqWide.addEventListener('change',function(){if(drawerOpen())EV.renderDrawer();});
var rzT=0,rzW=window.innerWidth;window.addEventListener('resize',function(){clearTimeout(rzT);rzT=setTimeout(function(){if(window.innerWidth===rzW)return;rzW=window.innerWidth;if(drawerOpen()&&isWide())EV.renderDrawer();},160);});   /* the columns follow the width */
$('#drawer').addEventListener('change',function(e){var v=e.target.closest('[data-voicepick]');if(v&&EV.voice)EV.voice.setVoice(v.value);});
$('#drawer').addEventListener('click',function(e){
  var g=e.target.closest('[data-dcat]');
  if(g){var id=g.dataset.dcat,on=!DOPEN[id];DOPEN[id]=on;g.setAttribute('aria-expanded',on?'true':'false');var l=document.getElementById('dCat-'+id);if(l)l.hidden=!on;return;}
  if(e.target.closest('[data-dclose]')){
    var a=e.target.closest('a[data-go]'),same=a&&(location.hash||'')===a.getAttribute('href');
    dBack=null;EV.closeDrawer();if(same){EV.render();window.scrollTo(0,0);}return;}
  var u=e.target.closest('[data-unfav]');if(u){EV.toggleFav(u.dataset.unfav);EV.renderDrawer();EV.toast('Removed from liked subjects');if(EV.route.name==='subject'||EV.route.name==='subjects'||EV.route.name==='level')EV.render();return;}
  var f=e.target.closest('[data-fs]');if(f){EV.fontStep(+f.dataset.fs);return;}
  if(e.target.closest('[data-notify]')){EV.toggleNotify();EV.renderDrawer();}
  var vz=e.target.closest('[data-voice]');if(vz&&EV.voice){EV.voice.toggle(vz.dataset.voice);EV.renderDrawer();return;}
  if(e.target.closest('[data-voicetest]')&&EV.voice){EV.voice.test();return;}
  if(e.target.closest('[data-lb]')){var on2=!EVLive.lbOptIn();EVLive.setLbOptIn(on2);EV.renderDrawer();EV.toast(on2?'You now appear on the XP leaderboard':'You are hidden from the XP leaderboard. Your XP still counts for you.');if(EV.route.name==='ranks')EV.render();}
});
/* the arrow keys move through the pages of the menu, as in the drop-downs; Tab stays inside the menu while it is open */
$('#drawer').addEventListener('keydown',function(e){
  var k=e.key;
  if(k==='Tab'&&drawerOpen()){
    var f=$$('#drawer a[href],#drawer button:not([disabled]),#drawer input,#drawer select').filter(function(x){return x.offsetParent!==null;});
    if(f.length){var first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    return;
  }
  if(k!=='ArrowDown'&&k!=='ArrowUp')return;
  var cur=e.target.closest&&e.target.closest('#dNav .nmItem, #dNav .nmCatB');if(!cur)return;
  var all=$$('#dNav .nmItem, #dNav .nmCatB').filter(function(x){return x.offsetParent!==null;}),i=all.indexOf(cur);if(i<0)return;
  e.preventDefault();var to=all[(i+(k==='ArrowDown'?1:all.length-1))%all.length];if(to)to.focus();
});

/* ---------- notifications ---------- */
EV.buildNotifs=function(){
  var list=[],t=EV.today(),sN=ST.streak.count||0,tq=ST.today.d===t?ST.today.q:0;
  list.push({id:'future_updates',ic:'🔔',pin:true,notify:true,t:'Coming soon: new subject folders, more past-paper packs and Knovo Plus.',d:'Tap "Notify me" and we\'ll flag it here first.'});
  /* a workshop is flagged here from one week before, for every signed-in account */
  (EV.SUBJ||[]).forEach(function(o){if(EV.wsBell(o.ref)&&!EV.workshopOf(o))list.push({id:'wsb_'+o.ref,ic:'🔔',pin:true,t:'Early notice is on for the '+o.s.name+' workshop.',d:'The date is not fixed yet. It will appear here the moment it is set.',go:'#classroom-'+o.slug});});
  EV.workshopsSoon().forEach(function(x){list.push({id:'ws_'+x.o.ref+'_'+x.w.date,ic:'📅',pin:true,t:'Workshop '+x.w.inWords+': '+x.w.title+(x.w.teacher?' with '+x.w.teacher:'')+' ('+x.o.s.name+'). Free accounts can join.',d:x.w.when+(x.w.time?' · '+x.w.time:''),go:'#classroom-'+x.o.slug});});
  list.push({id:'quiz_'+t,ic:'❓',t:'Your daily quiz is ready: 3 questions from 2 different subjects.',d:'Today',go:'#home'});
  if(sN>0)list.push({id:'streak_'+t,ic:'🔥',t:sN+'-day streak! '+Math.max(0,ST.goal-tq)+' more question'+(ST.goal-tq===1?'':'s')+' to reach today\'s goal.',d:'Today',go:'#dashboard'});
  var open=ST.mistakes.filter(function(m){return !m.resolved}).length;
  if(open)list.push({id:'mist_'+t+'_'+open,ic:'✎',t:open+' mistake'+(open>1?'s':'')+' waiting in your notebook. Retry them to resolve.',d:'Today',go:'#mistakes'});
  list.push({id:'new_look',ic:'🪐',t:'New look: the black 3D EduVerse design is in testing. Every subject, note and PDF is inside.',d:'Announcement'});
  list.push({id:'edx_launch',ic:'🧭',t:'New: 9 Pearson Edexcel IAL subjects: Maths, Further Maths, Physics, Chemistry, Biology, Economics, Business, Accounting and English Language.',d:'Announcement',go:'#level-aleveledx'});
  list.push({id:'ai_buddy',ic:'✦',t:'Knovo has its own workspace: chat, mark your answers, scan a question and start Live Lessons. The floating button gives quick answers on any page.',d:'Announcement',go:'#knovo'});
  if(ST.favs.length)list.push({id:'favs_'+ST.favs.length,ic:'❤️',t:'You have '+ST.favs.length+' liked subject'+(ST.favs.length>1?'s':'')+' pinned in the ☰ menu.',d:'Account',menu:true});
  return list.filter(function(x){return x.pin||ST.notifsHidden.indexOf(x.id)<0;});
};
EV.paintBell=function(){var b=$('#bellBadge');if(!b)return;var n=EV.buildNotifs().filter(function(x){return ST.notifsRead.indexOf(x.id)<0}).length;b.hidden=!n;b.textContent=n>9?'9+':n;$('#bellBtn').setAttribute('aria-label','Notifications'+(n?', '+n+' unread':''));};
EV.toggleNotify=function(){ST.futureNotify=!ST.futureNotify;EV.save();EV.toast(ST.futureNotify?'Subscribed. Future releases will be flagged here first.':'Future-update notifications turned off');if(!$('#bellDrop').hidden)EV.renderBell();};
EV.renderBell=function(){
  var list=EV.buildNotifs(),d=$('#bellDrop');
  d.innerHTML='<div class="bdHead"><b>🔔 Notifications</b><button class="btn sm" type="button" data-bclear>Clear all</button><button class="btn sm ghost" type="button" data-bclose aria-label="Close notifications">✕</button></div>'+
    (list.length?list.map(function(x){var unread=ST.notifsRead.indexOf(x.id)<0;return '<div class="bItem'+(x.pin?' pin':'')+(unread?' new':'')+'"><span class="bi" aria-hidden="true">'+x.ic+'</span><div class="grow">'+esc(x.t)+'<small>'+esc(x.d)+'</small>'+(x.go?'<a href="'+x.go+'" data-bclose>Open →</a>':'')+(x.menu?'<button type="button" class="lnk" data-bmenu>Open ☰ menu →</button>':'')+'</div>'+(x.notify?'<button class="btn sm'+(ST.futureNotify?' teal':' gold')+'" type="button" data-bnotify>'+(ST.futureNotify?'✓ Subscribed':'🔔 Notify me')+'</button>':'')+'</div>';}).join(''):'<p class="dEmpty" style="text-align:center;padding:16px">You\'re all caught up ✨</p>');
};
EV.openBell=function(){EV.closeDrawer();EV.renderBell();var d=$('#bellDrop');d.hidden=false;$('#bellBtn').setAttribute('aria-expanded','true');ST.notifsRead=EV.buildNotifs().map(function(x){return x.id});EV.save();setTimeout(EV.paintBell,600);};
EV.closeBell=function(){var d=$('#bellDrop');if(!d||d.hidden)return;d.hidden=true;$('#bellBtn').setAttribute('aria-expanded','false');};
$('#bellBtn').addEventListener('click',function(e){e.stopPropagation();if($('#bellDrop').hidden)EV.openBell();else EV.closeBell();});
$('#bellDrop').addEventListener('click',function(e){
  if(e.target.closest('[data-bclose]')){EV.closeBell();return;}
  if(e.target.closest('[data-bnotify]')){EV.toggleNotify();return;}
  if(e.target.closest('[data-bmenu]')){EV.closeBell();EV.openDrawer();return;}
  if(e.target.closest('[data-bclear]')){ST.notifsHidden=ST.notifsHidden.concat(EV.buildNotifs().filter(function(x){return !x.pin}).map(function(x){return x.id}));EV.save();EV.renderBell();EV.paintBell();EV.toast('Notifications cleared ✨');}
});
document.addEventListener('click',function(e){var d=$('#bellDrop');if(d&&!d.hidden&&!d.contains(e.target)&&!e.target.closest('#bellBtn'))EV.closeBell();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){EV.closeDrawer();EV.closeBell();}});

/* keep the bell and menu in step with what students do */
var addXP=EV.addXP;EV.addXP=function(a,w){addXP(a,w);EV.paintBell();};
var tf=EV.toggleFav;EV.toggleFav=function(ref){var on=tf(ref);EV.paintBell();if($('#drawer').classList.contains('open'))EV.renderDrawer();return on;};
})();
