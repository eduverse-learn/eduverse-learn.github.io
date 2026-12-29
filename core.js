/* EduVerse — core: data, saved progress, XP, router, Knovo AI engine.
   Real connections (sign-in, Knovo, XP, saved progress) come from live.js (window.EVLive).
   Design-only settings are saved under "ev_design_v1"; shared progress is kept in step with the
   live site's "ev_state_v1" so students keep their streaks, XP and mistakes on both designs. */
(function(){
"use strict";
var EV=window.EV={};
var $=EV.$=function(s,r){return (r||document).querySelector(s)};
var $$=EV.$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var reduce=EV.reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
EV.fine=window.matchMedia('(pointer: fine)').matches;
var esc=EV.esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
EV.strip=function(h){return new DOMParser().parseFromString(String(h||''),'text/html').body.textContent||'';}; /* an inert document: nothing in h can run or load */

/* ---------------- Where the site's files live ----------------
   This page is the site's index.html, so PDFs and data are beside it. */
EV.SITE=(typeof window.EV_SITE_ROOT==='string')?window.EV_SITE_ROOT:'';
/* PDFs open from the same site with relative paths (resources/..., notes/...) */
function encPath(p){return String(p).split('/').map(encodeURIComponent).join('/');}
EV.pdfView=function(p){return EV.SITE+encPath(p);};
EV.pdfRaw=EV.pdfView;
/* Open or download a paid paper from private storage. A blank tab is opened at once (so the browser does
   not block it) and filled when the file arrives. While a file is still also in the public folder
   (before the owner has finished moving it), that copy is used as a fallback. */
EV.openPaid=function(path,download){
  var name=String(path).split('/').pop(),w=download?null:window.open('','_blank');
  if(w){try{w.document.title='Opening…';w.document.body.innerHTML='<p style="font:16px system-ui;padding:24px">Opening your paper… large papers can take a moment.</p>';}catch(e){}}
  EV.toast(download?'Preparing your download…':'Opening your paper…');
  function show(url){if(download){var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}else if(w)w.location.href=url;else location.href=url;}
  return LV.paidBlob(path).then(function(b){show(URL.createObjectURL(b));},function(e){
    if(e&&e.code==='auth'){if(w)w.close();EV.toast('Please sign in again to open this paper.');return;}
    if(e&&e.code==='refused'){if(w)w.close();EV.toast('This paper is not on sale yet.');return;}
    return fetch(EV.pdfView(path),{method:'HEAD'}).then(function(r){if(r.ok){show(EV.pdfView(path));return;}throw 0;}).catch(function(){
      if(w)w.close();EV.toast(e&&e.code==='network'?'Could not connect. Check your internet and try again.':'This paper could not be opened. It is a paid paper that is not on sale yet. If you were given access, sign out and in again.');});});
};

/* ---------------- Saved progress ---------------- */
var KEY='ev_design_v1';var LV=window.EVLive;
var DEF=function(){return {v:1,xp:0,xpLog:[],streak:{last:'',count:0,days:[]},today:{d:'',q:0},goal:10,
  attempts:[],mistakes:[],cards:{},cardsSeen:[],topicsDone:[],mocks:[],lastTest:null,favs:[],recent:[],exam:{},
  chats:[],chatCur:'',kdeck:[],kn:{msgs:[],scans:[]},profile:null,notesSeen:[],combo:0,comboBest:0,checks:0,badgeSeen:null,
  plan:{exams:[],done:{},snap:{}},shields:1,bossWins:0,offline:[]};};
var ST;
try{ST=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){ST=null;}
if(!ST||ST.v!==1)ST=DEF();
var d0=DEF();Object.keys(d0).forEach(function(k){if(ST[k]===undefined)ST[k]=d0[k];});
EV.ST=ST;
var saveT=null;
EV.save=function(){clearTimeout(saveT);saveT=setTimeout(function(){try{localStorage.setItem(KEY,JSON.stringify(ST));}catch(e){}if(EV.ready)EV.syncToLive();},120);};
EV.resetAll=function(){var n=DEF();Object.keys(ST).forEach(function(k){delete ST[k];});Object.assign(ST,n);try{localStorage.removeItem(KEY);}catch(e){}EV.syncFromLive();EV.toast('Design settings reset. Your study progress is kept.');EV.render();};

function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
EV.today=today;
function dayDiff(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);}

/* ---------------- XP: earned only through real knowledge and effort ----------------
   XP comes ONLY from: a question answered correctly (once per question, never for a wrong answer,
   and not faster than one every 15 seconds), completing a topic with every question right,
   and finishing a timed mock seriously (at least half the time used and 40%+ scored, once per paper
   per week). Opening or ticking chapters, flipping flashcards and daily visits earn no XP.
   The server enforces the same rules.
   Every achievement is one ledger event with a unique key (topic:…, question:…, card:…, streak:<date>,
   mock:<time>), stored in the live site's ev_state_v1 and synced to the real leaderboard.
   The same achievement can never be counted twice, even across the old and new design. */
var XPR=EV.XPR={topic:50,question:10,correct:5,card:3,streak:20,mock:100};
EV.earn=function(action,key,correct){var got=LV.xpRecord(action,key,correct);ST.xp=LV.xpTotal();if(got){ST.xpLog.push({a:got,w:action,t:Date.now()});if(ST.xpLog.length>400)ST.xpLog=ST.xpLog.slice(-400);}EV.save();EV.addXP();return got;};
EV.addXP=function(){ST.xp=LV.xpTotal();EV.paintXP();}; /* kept for other modules; XP itself only comes from EV.earn */
EV.level=function(xp){return Math.floor(Math.sqrt(xp/60))+1;};
EV.levelProgress=function(xp){var l=EV.level(xp),cur=60*Math.pow(l-1,2),nxt=60*Math.pow(l,2);return {l:l,pct:Math.min(100,Math.round(100*(xp-cur)/Math.max(1,nxt-cur))),next:nxt};};
EV.weekXP=function(){return LV.xpWeek();};
/* shown XP: this device's ledger, or the account total from the server when that is higher (e.g. a new device) */
EV.shownXP=function(){var X=LV.XP,srv=X&&X.status==='ready'&&X.me?Number(X.me.total_xp)||0:0;return Math.max(ST.xp,srv);};
EV.paintXP=function(){var n=$('#xpNum'),x=EV.shownXP();if(n)n.textContent=x+' XP · Lv '+EV.level(x);};
EV.STREAK_MISS=["🥺 Your {n}-day streak slipped away… but it left a note: \"come back, I miss you\".","🌱 Streaks are like plants. This one got thirsty. Water it today!","🐢 Slow and steady still wins. Day 1 starts right now.","🫶 No guilt here. Rest counts too. Ready for round two?","🔥 The flame went out, but you still have the matches. Light it again!","🐣 Fresh start hatched! A brand-new streak is waiting for you.","😴 Your streak took a little nap. Wake it up with one question.","🚀 Even rockets refuel. Countdown restarted: 3… 2… 1…","🧸 Your books missed you. They saved your seat.","🌈 Bad days end. Streaks restart. You've got this.","🍪 One question today and the streak cookie is yours again.","🐱 Knovo looked for you yesterday. Knovo is very happy you're back.","⭐ Stars skip a night behind the clouds too. Shine again today.","🎮 Game over? No. Press START to continue.","🌙 You missed a day, not your goal. Keep going.","🦋 Every comeback starts with one small flap. Try one flashcard.","🧩 One piece went missing. Put today's piece in and keep building.","☕ Break time is over, champion. Let's get back to it.","🐧 Penguins slip on ice and keep waddling. Waddle on!","💛 {n} days was amazing. Let's beat it this time.","🏃 You paused the race, you didn't quit it. On your marks…","🌻 Sunflowers turn back to the sun every morning. So can you.","🧠 Your brain kept everything you learned. Only the counter reset.","🎈 Oops, the streak balloon floated off. Let's blow up a new one.","🐼 Even pandas take lazy days. Today is a bamboo-and-books day.","📚 Missed one day? The A* is still on the table.","🛠️ Streak broken? Good news: you are the repair team.","🌊 Waves go out and come back in. Welcome back.","🍀 Lucky you: today is a perfect day to start again.","🦁 Champions miss days too. They just don't miss two.","🎯 You missed yesterday. Hit today.","🐝 The hive got quiet without you. Buzz back in!","🍫 Sweet news: a new streak starts with just one question.","🚲 You wobbled, you didn't fall. Keep pedalling.","🌟 Your record was {n} days. Records are made to be broken.","🧃 Juice break finished. Back to being brilliant.","🐶 Wag wag! Someone is back! Let's fetch that streak.","⏰ Yesterday is gone, today is yours.","🎒 Bag packed, pencils ready. Day 1, take two.","🦉 A wise owl once said: start again, hoot hoot.","🍕 Nobody stays cross with you for long. Not even your streak.","🏔️ Climbers rest at base camp. Time to climb again.","💪 One missed day doesn't undo {n} days of hard work.","🎵 The music paused. Press play.","🌤️ Little clouds pass. Here comes your sunny study day.","🧁 Fresh day, fresh streak, fresh start. Yum.","🐠 Just keep swimming, just keep studying.","✨ Plot twist: the comeback is always better than the streak."];
/* today's kind message after a missed day, or '' */
EV.streakMiss=function(){var m=ST.streak&&ST.streak.miss;return m&&m.d===today()?m.m:'';};
EV.bestStreak=function(){return Math.max((ST.streak&&ST.streak.best)||0,(ST.streak&&ST.streak.count)||0);};
/* The "your streak ended" card: shown once, on the day the student comes back. */
EV.streakPop=function(){
  var m=ST.streak&&ST.streak.miss;if(!m||m.d!==today()||!m.pop||$('#streakPop'))return;
  delete m.pop;EV.save();
  var em=(m.m.match(/^\S+/)||['🔥'])[0],text=m.m.replace(/^\S+\s*/,''),was=m.was||1,best=EV.bestStreak(),prev=document.activeElement;
  var w=document.createElement('div');w.id='streakPop';w.className='spWrap';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-labelledby','spTitle');
  w.innerHTML='<div class="spCard"><div class="spFlame" aria-hidden="true"><span class="spOld">🔥</span><span class="spNew">'+esc(em)+'</span></div>'+
    '<small class="spEye">Streak ended</small><h2 id="spTitle">Your '+was+'-day streak has ended</h2><p class="spMsg">'+esc(text)+'</p>'+
    '<div class="spStats"><div><b>'+was+'</b><span>day'+(was===1?'':'s')+' you just had</span></div><div><b>'+best+'</b><span>your best ever</span></div><div><b>1</b><span>new streak, day one</span></div></div>'+
    '<button class="btn gold" type="button" id="spGo">🔥 Start my new streak</button><button class="spSkip" type="button" id="spSkip">Close</button></div>';
  document.body.appendChild(w);
  function close(){document.removeEventListener('keydown',key);w.remove();if(prev&&prev.focus)try{prev.focus();}catch(e){}}
  function key(e){if(e.key==='Escape')close();if(e.key==='Tab'){var f=[$('#spGo'),$('#spSkip')],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?f.length-1:1))%f.length].focus();}}
  document.addEventListener('keydown',key);
  $('#spGo').addEventListener('click',function(){close();EV.toast('🔥 Day 1. One question today keeps it alive.');});
  $('#spSkip').addEventListener('click',close);w.addEventListener('click',function(e){if(e.target===w)close();});
  setTimeout(function(){var g=$('#spGo');if(g)g.focus();},60);
};
function touchStreak(){
  var t=today();if(ST.streak.last===t)return;
  var gap=ST.streak.last?dayDiff(ST.streak.last,t):0,missedDays=gap>1?gap-1:0;
  if(ST.streak.last&&gap===1)ST.streak.count++;
  else if(missedDays>0&&(ST.streak.count||0)>0&&(ST.shields||0)>=missedDays){ /* streak shields: each one covers one missed day */
    ST.shields-=missedDays;ST.streak.count++;ST.streak.shielded={d:t,n:missedDays};
    setTimeout(function(){EV.toast('🛡️ A streak shield saved your '+ST.streak.count+'-day streak!');},900);}
  else{ /* a missed day: pick one kind message at random and keep it for today */
    if(ST.streak.last&&dayDiff(ST.streak.last,t)>1){var M=EV.STREAK_MISS,was=ST.streak.count||1;ST.streak.best=Math.max(ST.streak.best||0,was);ST.streak.comebacks=(ST.streak.comebacks||0)+1;
      ST.streak.miss={d:t,m:M[Math.floor(Math.random()*M.length)].replace('{n}',was),was:was,pop:1};}
    ST.streak.count=1;}
  ST.streak.best=Math.max(ST.streak.best||0,ST.streak.count);
  /* a new shield for every 7th day of a streak; you can keep 2 */
  if(ST.streak.count>=7&&ST.streak.count%7===0&&ST.streak.shieldGiven!==ST.streak.count&&(ST.shields||0)<2){
    ST.shields=(ST.shields||0)+1;ST.streak.shieldGiven=ST.streak.count;
    setTimeout(function(){EV.toast('🛡️ New streak shield earned for your '+ST.streak.count+'-day streak!');},1500);}
  var hr=new Date().getHours();ST.flags=ST.flags||{};if(hr>=22||hr<4)ST.flags.night=1;if(hr>=4&&hr<7)ST.flags.early=1;
  ST.streak.last=t;ST.streak.days.push(t);if(ST.streak.days.length>60)ST.streak.days=ST.streak.days.slice(-60);
  EV.save(); /* streaks are tracked for motivation; visiting alone earns no XP */
}
EV.badges=function(raw){
  /* once earned, an achievement stays earned (ST.badgeSeen); raw=true gives only what the current progress earns */
  var b=[],sN=EV.bestStreak(),F=ST.flags||{},okN=ST.attempts.filter(function(a){return a.ok;}).length,asked=(ST.chats||[]).reduce(function(n,c){return n+(c.turns||[]).filter(function(t){return t.role==='user'||t.r==='u'||t.who==='u';}).length;},0);
  function add(ok,ic,t,d,s){if(!ok&&!raw&&(ST.badgeSeen||[]).indexOf(t)>=0)ok=true;b.push({ok:ok,ic:ic,t:t,d:d,s:s||1});}
  add(ST.topicsDone.length>=1,'🎯','First Steps','Complete your first topic');
  add(ST.topicsDone.length>=10,'📚','Bookworm','Complete 10 topics');
  add(ST.topicsDone.length>=25,'🏆','Scholar','Complete 25 topics');
  add(ST.attempts.length>=10,'✍️','Getting Serious','Attempt 10 questions');
  add(ST.attempts.length>=50,'💪','Grinder','Attempt 50 questions');
  add(ST.attempts.length>=100,'🧠','Centurion','Attempt 100 questions');
  add(sN>=3,'🔥','On Fire','3-day study streak');
  add(sN>=7,'⚡','Unstoppable','7-day study streak');
  add(ST.cardsSeen.length>=25,'🃏','Card Shark','Review 25 flashcards');
  add(ST.mocks.length>=1,'⏱','Exam Ready','Sit a timed mock exam');
  add(ST.mocks.some(function(m){return m.pct>=50;}),'📝','Tested','Score 50% or more in a timed mock');
  add(okN>=25,'🎯','Sharpshooter','Get 25 answers right');
  add(ST.attempts.length>=200,'💯','Double Century','Attempt 200 questions');
  add(sN>=30,'🗓️','Month Strong','Reach a 30-day streak');
  add((ST.streak.comebacks||0)>=1,'🦋','Comeback','Return after losing a streak');
  add((ST.focusDone||0)>=5,'🧘','Deep Focus','Finish 5 focus sessions');
  add(asked>=10,'🤝','Knovo\'s Friend','Ask Knovo 10 questions');
  add((ST.recent||[]).length>=5,'🧭','Explorer','Open 5 different subjects');
  add(ST.mocks.length>=5,'🥇','Mock Master','Sit 5 timed mocks');
  add(!!F.night,'🌙','Night Owl','Study after 10 at night');
  add(!!F.early,'🌅','Early Bird','Study before 7 in the morning');
  /* the Flashcard set: four tiers, the Demon Lord and the combo */
  var K=[0,0,0,0,0],bossDown=false,idx=EV.cardIndex(),per={};
  Object.keys(ST.cards).forEach(function(k){var m=idx[k];if(!m||ST.cards[k].lv<2)return;K[m.d]++;var p=m.ref+'|'+m.d;per[p]=(per[p]||0)+1;});
  EV.SUBJ.forEach(function(o){var n=0,t=0;EV.cardsFor(o).forEach(function(c){if(c.d===4){t++;if(EV.cardKnown(c.key))n++;}});if(t>0&&n===t)bossDown=true;});
  add(K[1]>=15,'🌱','Fresh Spawn','Master 15 Fresh Spawn cards',2);
  add(K[2]>=15,'✨','Aura Farmer','Master 15 Aura Farmer cards',2);
  add(K[3]>=15,'🐺','Sigma Grind','Master 15 Sigma Grindset cards',2);
  add(K[4]>=10,'👹','Demon Hunter','Master 10 Demon Lord cards',2);
  add(bossDown,'💀','Demon Lord Dethroned','Clear every Demon Lord card in one subject',2);
  add((ST.comboBest||0)>=10,'🔥','Combo x10','Get 10 flashcards right in a row',2);
  add((ST.checks||0)>=3,'✔️','Self-Marker','Check your answers against a mark scheme 3 times',2);
  return b;
};
/* ---- The achievement wheel. One spin for each complete set of achievements. The server picks the prize;
        the wheel only shows it. Prizes are extra Knovo credits that last one month. ---- */
EV.WHEEL_SET='set-1';
EV.WHEEL=[50,100,50,250,50,100,50,50]; /* what is drawn on the wheel, clockwise from the top */
EV.wheelCard=function(){
  var b=EV.badges().filter(function(x){return x.s!==2;}),got=b.filter(function(x){return x.ok;}).length,all=got===b.length,win=(ST.spins||{})[EV.WHEEL_SET],n=function(x){return Number(x).toLocaleString('en-US');};
  var disc='<div class="whWrap" aria-hidden="true"><span class="whPin"></span><div class="whDisc" id="whDisc"'+(win?' style="transform:rotate('+EV.wheelAngle(win.prize,0)+'deg)"':'')+'>'+EV.WHEEL.map(function(p,i){return '<span class="whLab'+(p===250?' top':'')+'" style="--a:'+(i*45+22.5)+'deg">'+n(p)+'</span>';}).join('')+'<i class="whHub">🎡</i></div></div>';
  var h='<div class="card stack whCard'+(all&&!win?' ready':'')+'" id="wheelCard"><div class="hd"><h3 style="font-size:1.3rem">🎡 Achievement wheel</h3><span class="pill'+(win||all?' gold':'')+'">'+(win?'Prize won':all?'1 spin ready':got+' / '+b.length+' achievements')+'</span></div><div class="whGrid">'+disc+'<div class="stack whSide">';
  if(win)h+='<p class="whWon">You won <b>'+n(win.prize)+' earned credits</b> 🎉</p><p class="small muted" style="margin:0">They sit in your <b>extra credits</b> for Knovo. Knovo uses your daily credits first and these after, so they are never wasted.'+(win.expires?' They disappear on <b>'+esc(new Date(win.expires).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}))+'</b>.':'')+'</p>';
  else if(all)h+='<p style="margin:0">You have earned <b>every achievement</b>. Spin once for extra Knovo credits.</p><button class="btn gold" type="button" id="whSpin">🎡 Spin the wheel</button><p class="small" id="whMsg" role="status" style="margin:0"></p>';
  else h+='<p style="margin:0">Earn <b>all '+b.length+' achievements</b> to unlock one spin.</p><div class="bar"><i style="width:'+Math.round(100*got/b.length)+'%"></i></div>';
  h+='<ul class="whPrizes"><li><b>50</b> credits <span>most spins</span></li><li><b>100</b> credits <span>about 1 in 4</span></li><li><b>250</b> credits <span>rare</span></li></ul>'+
    '<p class="small muted" style="margin:0">Prize credits are <b>earned credits</b>: they are extra, on top of your daily Knovo credits, and they last <b>one month</b>. Daily credits still do not carry over to the next day. <b>When new achievements are added, more spins will be granted.</b></p></div></div></div>';
  return h;
};
/* the angle that brings a slice with this prize under the pointer; `turns` whole turns are added for the spin */
EV.wheelAngle=function(prize,turns){var idx=[];EV.WHEEL.forEach(function(p,i){if(p===prize)idx.push(i);});var i=idx.length?idx[Math.floor(Math.random()*idx.length)]:0;return 360*(turns||0)+(360-(i*45+22.5));};
EV.wheelWire=function(box){
  function paint(){var old=$('#wheelCard');if(!old)return;var t=document.createElement('div');t.innerHTML=EV.wheelCard();old.parentNode.replaceChild(t.firstChild,old);wire();}
  function keep(w){ST.spins=ST.spins||{};ST.spins[EV.WHEEL_SET]={prize:Number(w.prize)||0,expires:w.expires||null};EV.save();}
  function wire(){var go=$('#whSpin');if(!go)return;go.addEventListener('click',function(){var m=$('#whMsg');
    if(!LV.hasSession()){m.style.color='var(--warn)';m.textContent='Sign in first, so your prize can be saved to your account.';return;}
    go.disabled=true;m.style.color='var(--dim)';m.textContent='Spinning…';
    LV.spin(EV.WHEEL_SET).then(function(r){if(!r||!r.prize)throw new Error('The wheel did not answer. Please try again.');
      var d=$('#whDisc'),still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches,ms=still?0:4200;
      if(d){d.style.transition=still?'none':'transform 4.2s cubic-bezier(.12,.72,.1,1)';d.style.transform='rotate('+EV.wheelAngle(Number(r.prize),6)+'deg)';}
      setTimeout(function(){keep(r);EV.toast('🎉 You won '+Number(r.prize).toLocaleString('en-US')+' earned credits!');if(LV.loadCredits)try{var q=LV.loadCredits();if(q&&q.catch)q.catch(function(){});}catch(e){}paint();},ms+350);
    }).catch(function(x){var miss=x.status===404||x.code==='PGRST202'||/could not find|schema cache/i.test(x.message||'');
      if(/already used/i.test(x.message||'')){LV.mySpins().then(function(s){var w=((s&&s.wins)||[]).filter(function(y){return y.key===EV.WHEEL_SET;})[0];if(w){keep(w);paint();}}).catch(function(){});}
      m.style.color='var(--warn)';m.textContent=miss?'The wheel is not open yet. Please try again soon.':(x.message||'Could not spin. Please try again.');go.disabled=false;});});}
  wire();
  /* what the server remembers wins over this device */
  if(LV.hasSession()&&!EV.wheelAsked){EV.wheelAsked=1;LV.mySpins().then(function(s){var w=((s&&s.wins)||[]).filter(function(y){return y.key===EV.WHEEL_SET;})[0],had=(ST.spins||{})[EV.WHEEL_SET];
    if(w&&(!had||had.prize!==Number(w.prize))){keep(w);paint();}}).catch(function(){}).then(function(){setTimeout(function(){EV.wheelAsked=0;},15000);});}
};
/* ---- Store basket. It only remembers what a student wants; EduVerse takes no payments, so there is no checkout yet. ---- */
EV.cart=function(){if(!Array.isArray(ST.cart))ST.cart=[];return ST.cart;};
EV.cartHas=function(id){return EV.cart().some(function(x){return x.id===id;});};
EV.cartToggle=function(it){var c=EV.cart(),i=-1;c.forEach(function(x,k){if(x.id===it.id)i=k;});
  if(i>=0)c.splice(i,1);else{if(c.length>=30){EV.toast('Your basket is full (30 items).');return false;}c.push({id:String(it.id).slice(0,80),t:String(it.t).slice(0,90),d:String(it.d||'').slice(0,140),usd:Math.max(0,Number(it.usd)||0),kind:String(it.kind||'')});}
  EV.save();EV.paintCart();return i<0;};
EV.cartTotal=function(){return EV.cart().reduce(function(n,x){return n+(Number(x.usd)||0);},0);};
/* Basket discount: students get it with 2 or more items, approved educators with 1 or more. Classroom courses and profile frames are not included. */
EV.DISC=[[5,.5,.75],[10,1,1.5],[20,1.5,2],[30,2.5,3],[50,3.5,4.5],[75,5,7],[100,7.5,10]];
EV.cartDiscount=function(){
  var items=EV.cart().filter(function(x){return x.kind!=='Classroom'&&x.kind!=='Frame'&&Number(x.usd)>0;}),edu=!!(LV&&LV.isEducator&&LV.isEducator()),sub=items.reduce(function(n,x){return n+Number(x.usd);},0),need=edu?1:2;
  var r={edu:edu,count:items.length,subtotal:sub,off:0,need:need,next:0};
  if(!ST.profile||items.length<1)return r;
  var row=null;for(var i=0;i<EV.DISC.length;i++)if(sub<EV.DISC[i][0]){row=EV.DISC[i];break;}
  var off=row?(edu?row[2]:row[1]):(edu?Math.min(sub*.12,30):Math.min(sub*.10,25));
  off=Math.round(Math.min(off,sub)*100)/100;
  if(items.length>=need)r.off=off;else r.next=off; /* what one more item would save */
  return r;};
EV.cartNet=function(){return Math.max(0,EV.cartTotal()-EV.cartDiscount().off);};
EV.money=function(n){return '$'+(Math.round(n*100)/100).toFixed(2).replace(/\.00$/,'');};
EV.paintCart=function(){var b=$('#cartN'),n=EV.cart().length;if(b){b.hidden=!n;b.textContent=n;}};
EV.grade=function(p){return p>=85?'A*':p>=75?'A':p>=65?'B':p>=55?'C':p>=45?'D':p>=35?'E':'U';};

/* Record a question attempt. q = {id, ref, q, a, steps?, topic?} */
EV.attempt=function(q,ok){
  var first=!ST.attempts.some(function(x){return x.id===q.id});
  ST.attempts.push({id:q.id,ref:q.ref,ok:!!ok,t:Date.now()});
  if(ST.attempts.length>2000)ST.attempts=ST.attempts.slice(-2000);
  var t=today();if(ST.today.d!==t){ST.today={d:t,q:0};}ST.today.q++;
  var got=0;
  if(ok&&Date.now()-(EV.lastQXP||0)>=15000){got=EV.earn('question','q:'+EV.toLiveId(q.id),true);if(got)EV.lastQXP=Date.now();}
  var mastered=ok?EV.checkMastery(q):0;
  var ex=ST.mistakes.find(function(m){return m.id===q.id});
  if(!ok){
    if(ex){ex.resolved=false;ex.misses=(ex.misses||1)+1;ex.t=Date.now();}
    else ST.mistakes.unshift({id:q.id,ref:q.ref,q:q.q,a:q.a||'',steps:q.steps||[],src:q.src||'Practice',t:Date.now(),resolved:false,misses:1});
  }else if(ex&&!ex.resolved){ex.resolved=true;ex.rt=Date.now();}
  EV.save();
  EV.toast(ok?(ex&&ex.resolved&&!first?'Mistake resolved':'Correct')+(got?' · +'+got+' XP':'')+(mastered?' · Topic mastered +'+mastered+' XP':''):'Saved to your Mistakes notebook');
};
EV.lastResult=function(id){for(var i=ST.attempts.length-1;i>=0;i--)if(ST.attempts[i].id===id)return ST.attempts[i].ok;return null;};
EV.accuracy=function(ref){var a=ST.attempts.filter(function(x){return !ref||x.ref===ref});if(!a.length)return null;return {n:a.length,pct:Math.round(100*a.filter(function(x){return x.ok}).length/a.length)};};
EV.completeTopic=function(key,ref){if(ST.topicsDone.indexOf(key)>=0){ST.topicsDone=ST.topicsDone.filter(function(k){return k!==key});EV.save();EV.toast('Marked as not learned');return false;}
  ST.topicsDone.push(key);EV.save();EV.toast('✓ Marked as learned. This tick gives no XP: XP comes from correct answers in Questions and mocks.');return true;};
/* A Maths topic is mastered when every one of its questions has been answered correctly. +50 XP once. */
EV.checkMastery=function(q){
  var m=/^db:([^#]+)#\d+$/.exec(String(q.id||''));if(!m)return 0;
  var T=EV.DBTOPIC[slugify(m[1])];if(!T||!(T.t.questions||[]).length)return 0;
  var all=T.t.questions.every(function(_,i){var id='db:'+T.t.id+'#'+i;return ST.attempts.some(function(a){return a.id===id&&a.ok;});});
  return all?EV.earn('topic','mastery:'+EV.toLiveId('db:'+T.t.id),false):0;
};
EV.reviewCard=function(key,ok){var c=ST.cards[key]||{lv:0,n:0};c.n++;c.lv=ok?Math.min(4,c.lv+1):0;c.t=Date.now();ST.cards[key]=c;if(ST.cardsSeen.indexOf(key)<0)ST.cardsSeen.push(key);
  ST.combo=ok?(ST.combo||0)+1:0;if(ST.combo>(ST.comboBest||0))ST.comboBest=ST.combo;
  EV.save();EV.checkBadges();}; /* flashcards build memory; they earn no XP */
/* ---- Flashcard difficulty tiers. A card is {d:1-4, tp, q, a}; its saved key is fc2:<subject ref>#<index>. ---- */
EV.TIERS=[
 {d:1,id:'spawn',name:'Fresh Spawn',ic:'🌱',lvl:'Beginner',tag:'Warm-up round. Key terms and quick facts.'},
 {d:2,id:'aura',name:'Aura Farmer',ic:'✨',lvl:'Easy',tag:'Build your aura. Connect ideas and explain why.'},
 {d:3,id:'main',name:'Sigma Grindset',ic:'🐺',lvl:'Medium',tag:'Exam energy. Apply it and calculate it.'},
 {d:4,id:'boss',name:'Demon Lord',ic:'👹',lvl:'Hard',tag:'Traps, tricks and A* thinking. Only legends dethrone the Demon Lord.'}];
EV.cardsFor=function(o){return (o.s.flash||[]).map(function(c,i){return {q:c.q,a:c.a,d:c.d||1,tp:c.tp||'',key:'fc2:'+o.ref+'#'+i};});};
EV.cardKnown=function(key){var c=ST.cards[key];return !!c&&c.lv>=2;}; /* known = got it twice in a row-ish (level 2 or more) */
var cardIdx=null;
/* The flashcard file is large, so it loads after the first page is drawn (index.html loads it with "defer").
   When it arrives, every subject gets its cards and the page in view is drawn again if it shows card numbers. */
EV.flashReady=!!window.EV_FLASH;
EV.flashLoaded=function(){
  var F=window.EV_FLASH||{};if(!EV.SUBJ||!EV.SUBJ.length){EV.flashReady=true;return;}
  var had=EV.flashReady;EV.SUBJ.forEach(function(o){o.s.flash=F[o.ref]||[];});cardIdx=null;EV.flashReady=true;
  try{document.dispatchEvent(new CustomEvent('ev-flash'));}catch(e){}
  if(had||!EV.ready)return;
  var r=EV.route||{},a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  var busy=document.querySelector('.sheet.open,.modal.open,.modal.on,#tqRoot:not([hidden]),#chRoot,#pvRoot:not([hidden]),.ttOver,#knovoLiveModal');
  /* this happens a moment after the first page is drawn, so drawing it again is safe on any page (many pages list subjects that have cards) */
  if(!typing&&!busy&&!/^(mock|kitmock|duelgo|lab|tplay|tmake|knovo|signin|newpassword|admin)$/.test(r.name||''))EV.render();
};
EV.cardIndex=function(){if(cardIdx)return cardIdx;cardIdx={};EV.SUBJ.forEach(function(o){EV.cardsFor(o).forEach(function(c){cardIdx[c.key]={ref:o.ref,d:c.d};});});return cardIdx;};
EV.tierStats=function(o){var s=[0,0,0,0,0].map(function(){return {total:0,known:0};});EV.cardsFor(o).forEach(function(c){s[c.d].total++;if(EV.cardKnown(c.key))s[c.d].known++;});return s;};
/* tell the student the moment an achievement is earned (the first run only records what is already earned) */
EV.checkBadges=function(){
  if(!EV.ready||!EV.SUBJ.length)return;
  var earned=EV.badges(true).filter(function(x){return x.ok;}).map(function(x){return x.t;});
  if(!ST.badgeSeen){ST.badgeSeen=earned;EV.save();return;}
  var fresh=earned.filter(function(t){return ST.badgeSeen.indexOf(t)<0;});
  if(!fresh.length)return;
  ST.badgeSeen=ST.badgeSeen.concat(fresh);EV.save();
  var b=EV.badges().filter(function(x){return fresh.indexOf(x.t)>=0;})[0];
  EV.toast('🏆 Achievement unlocked: '+b.ic+' '+b.t+(fresh.length>1?' (+'+(fresh.length-1)+' more)':''));
};
EV.touchRecent=function(ref){ST.recent=[ref].concat(ST.recent.filter(function(r){return r!==ref})).slice(0,8);EV.save();};
EV.toggleFav=function(ref){var i=ST.favs.indexOf(ref);if(i>=0)ST.favs.splice(i,1);else ST.favs.push(ref);EV.save();return i<0;};

/* ---------------- Bridge to the live site's saved progress (ev_state_v1) ----------------
   Maths topic-engine items use the live site's own ids (chapter/topic[/n]) so the same topic, card
   or question is recognised on both designs. Everything else keeps the design's own keys. */
function liveIdParts(key){var m=/^db:([^#]+)(?:#(c?)(\d+))?$/.exec(String(key));if(!m)return null;var T=EV.DBTOPIC[slugify(m[1])];return T?{T:T,n:m[3]}:null;}
EV.toLiveId=function(key){var p=liveIdParts(key);return p?p.T.c.id+'/'+p.T.t.id+(p.n!=null?'/'+p.n:''):String(key);};
EV.fromLiveId=function(id,kind){var q=String(id).split('/');if(q.length<2||q.length>3)return String(id);var T=EV.DBTOPIC[slugify(q[1])];if(!T||T.c.id!==q[0])return String(id);return q.length===2?'db:'+T.t.id:'db:'+T.t.id+'#'+(kind==='card'?'c':'')+q[2];};
function uniq(a){var seen={};return a.filter(function(x){if(seen[x])return false;seen[x]=1;return true;});}
EV.syncFromLive=function(){
  LV.ensureLedger();
  var LS=LV.liveState();
  if(LS.streak.last&&(!ST.streak.last||LS.streak.last>ST.streak.last||(LS.streak.last===ST.streak.last&&(LS.streak.count||0)>ST.streak.count))){
    ST.streak.last=LS.streak.last;ST.streak.count=LS.streak.count||0;if(ST.streak.days.indexOf(LS.streak.last)<0)ST.streak.days.push(LS.streak.last);}
  if(LS.dayCount.date&&(ST.today.d!==LS.dayCount.date||LS.dayCount.n>ST.today.q)&&(!ST.today.d||LS.dayCount.date>=ST.today.d))ST.today={d:LS.dayCount.date,q:Math.max(LS.dayCount.n||0,ST.today.d===LS.dayCount.date?ST.today.q:0)};
  if(LS.dailyGoal)ST.goal=Number(LS.dailyGoal)||ST.goal;
  ST.topicsDone=uniq(ST.topicsDone.concat(LS.topicsDone.map(function(i){return EV.fromLiveId(i);})));
  ST.cardsSeen=uniq(ST.cardsSeen.concat(LS.cardsSeen.map(function(i){return EV.fromLiveId(i,'card');})));
  var have={};ST.attempts.forEach(function(a){have[a.id+'|'+a.t]=1;});
  LS.attempts.forEach(function(a){var id=EV.fromLiveId(a.qid||'');if(have[id+'|'+a.t])return;have[id+'|'+a.t]=1;ST.attempts.push({id:id,ref:/^db:/.test(id)?'olevel/math4024':null,ok:!!a.ok,t:a.t||0,live:1});});
  ST.attempts.sort(function(a,b){return (a.t||0)-(b.t||0);});
  LS.mistakes.forEach(function(m){
    var mine=ST.mistakes.find(function(x){return x.id===m.ref;})||ST.mistakes.find(function(x){return x.id==='live:'+m.ref;});
    if(mine){if((m.ts||0)>(mine.t||0)){mine.resolved=!!m.resolved;mine.t=m.ts;}return;}
    ST.mistakes.push({id:'live:'+m.ref,ref:EV.BYREF[m.ref]?m.ref:null,q:EV.strip(m.question||''),a:EV.strip(m.correctAnswer||''),steps:[],src:m.subject||'EduVerse',t:m.ts||0,resolved:!!m.resolved,misses:1,live:1});
  });
  ST.mistakes.sort(function(a,b){return (b.t||0)-(a.t||0);});
  var mts={};ST.mocks.forEach(function(m){if(m.ts)mts[m.ts]=1;});
  LS.mocks.forEach(function(m){if(m.ts&&!mts[m.ts])ST.mocks.push({subject:m.subject,paper:m.paper,score:m.score,total:m.total,pct:m.pct,grade:m.grade,date:m.date,ts:m.ts,live:1});});
  ST.favs=uniq(ST.favs.concat(LS.favs.filter(function(r){return typeof r==='string';})));
  if(LS.cardState)Object.keys(LS.cardState).forEach(function(uid){var k=EV.fromLiveId(uid,'card');if(!ST.cards[k])ST.cards[k]={lv:Math.max(0,Math.min(4,(LS.cardState[uid].box||1)-1)),n:1,t:LS.cardState[uid].due||0};});
  ST.xp=LV.xpTotal();
};
EV.syncToLive=function(){
  var LS=LV.liveState();
  LS.streak={last:ST.streak.last,count:ST.streak.count};
  if(ST.today.d)LS.dayCount={date:ST.today.d,n:ST.today.q};
  LS.dailyGoal=ST.goal;
  LS.topicsDone=uniq(ST.topicsDone.map(EV.toLiveId));
  LS.cardsSeen=uniq(ST.cardsSeen.map(EV.toLiveId));
  ST.attempts.forEach(function(a){if(a.live||a.exp)return;var p=liveIdParts(a.id);LS.attempts.push({qid:EV.toLiveId(a.id),chap:p?p.T.c.id:'',ok:!!a.ok,t:a.t});a.exp=1;});
  if(LS.attempts.length>3000)LS.attempts=LS.attempts.slice(-3000);
  ST.mistakes.forEach(function(m){
    var ref=/^live:/.test(m.id)?m.id.slice(5):m.id,ex=LS.mistakes.find(function(x){return x.ref===ref;});
    if(ex){ex.resolved=!!m.resolved;ex.ts=Math.max(ex.ts||0,m.t||0);}
    else if(!m.live)LS.mistakes.push({ref:ref,subject:m.src||'EduVerse',question:m.q,yourAnswer:'',correctAnswer:m.a||'',ts:m.t||Date.now(),resolved:!!m.resolved});
  });
  while(LS.mistakes.length>200)LS.mistakes.shift();
  ST.mocks.forEach(function(m){if(m.live||m.exp||!m.ts)return;LS.mocks.push({subject:m.subject,paper:m.paper,score:m.score,total:m.total,pct:m.pct,grade:m.grade,date:m.date,ts:m.ts});m.exp=1;});
  LS.mocks=LS.mocks.slice(-20);
  LS.favs=ST.favs.slice();
  if(ST.profile&&ST.profile.name)LS.profileName=ST.profile.name;
  LV.saveLiveState(LS);
};

/* ---------------- Who is signed in (real Supabase session from live.js) ---------------- */
EV.syncProfile=function(){var u=LV.user();if(!u){ST.profile=null;return;}var LS=LV.liveState();ST.profile={name:(ST.profile&&ST.profile.email===u.email&&ST.profile.name)||u.name||LS.profileName||u.email.split('@')[0]||'Student',email:u.email};};
EV.planLabel=function(){if(LV.isOwner())return '👑 Owner · unlimited';if(LV.isPro()){var u=LV.proUntil(),pc=LV.lastUsage&&LV.lastUsage.credits,pn=pc&&LV.PLAN_NAMES[pc.plan];return '⭐ '+(pn||'Knovo Plus')+(u?' · until '+new Date(u).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'');}return '🌱 Free plan';};
/* read the account's plan from the server; say so when Pro has just arrived (a gift from the owner) */
EV.refreshPlan=function(){return LV.loadPlan().then(function(p){EV.paintProfile();if(p.gained&&!LV.isOwner())EV.toast('🎁 You have been given full access!');if(p.gained||/^(subject|knovo|papers|paperSubj)$/.test(EV.route.name||''))EV.render();return p;});};
EV.signOut=function(){LV.signOut();ST.profile=null;EV.save();EV.paintProfile();EV.toast('Signed out. Your study progress stays saved on this device.');EV.render();};

/* ---------------- Toast ---------------- */
var tT;EV.toast=function(msg){if(!msg)return;var t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(tT);tT=setTimeout(function(){t.classList.remove('on')},2400);};

/* ---------------- Ask before doing something ---------------- */
/* The site's own pop-up, in place of the browser's "eduverse says..." box.
   EV.ask({icon, title, text, ok, no}) gives a Promise: true when the student presses the ok button. With no: "" there is
   only the one button (a message to read). The safe button has the focus; Esc and the phone's Back button say no.
   EV.ask.close() takes an open pop-up away (its Promise gives false). */
var askNow=null;
EV.ask=function(o){
  EV.ask.close();
  if(!document.getElementById('evAskCss')){var c=document.createElement('style');c.id='evAskCss';c.textContent=
    '#evAsk{position:fixed;inset:0;z-index:12000;display:grid;place-items:center;padding:20px;background:rgba(4,6,9,.78);backdrop-filter:blur(4px);overflow:auto}'+
    '#evAsk .box{width:min(400px,100%);box-sizing:border-box;display:grid;justify-items:center;gap:10px;text-align:center;padding:26px 22px 20px;border-radius:22px;border:1px solid var(--goldline);background:var(--deck);color:var(--ivory);box-shadow:0 40px 90px -20px #000;animation:evAskIn .22s cubic-bezier(.2,.9,.3,1.2)}'+
    '#evAsk .ic{font-size:2.6rem;line-height:1}#evAsk h2{margin:0;font-size:1.35rem;line-height:1.25}#evAsk p{margin:0;color:var(--dim);line-height:1.55;font-size:.95rem}'+
    '#evAsk .acts{display:grid;gap:10px;width:100%;margin-top:8px}#evAsk .btn{min-height:48px;justify-content:center;white-space:normal;line-height:1.25}#evAsk .btn.leave{border-color:var(--bad);color:var(--bad);background:transparent}'+
    '@keyframes evAskIn{from{opacity:0;transform:translateY(14px) scale(.95)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#evAsk .box{animation:none}}';
    document.head.appendChild(c);}
  return new Promise(function(res){
    var back=document.activeElement,el=document.createElement('div'),one=o.no==='';
    el.id='evAsk';el.setAttribute('role','alertdialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','evAskT');el.setAttribute('aria-describedby','evAskX');
    el.innerHTML='<div class="box"><div class="ic" aria-hidden="true">'+EV.esc(o.icon||'❓')+'</div><h2 id="evAskT">'+EV.esc(o.title||'Are you sure?')+'</h2><p id="evAskX">'+EV.esc(o.text||'')+'</p><div class="acts">'+
      (one?'<button type="button" class="btn gold" data-yn="yes">'+EV.esc(o.ok||'OK')+'</button>':'<button type="button" class="btn gold" data-yn="no">'+EV.esc(o.no||'Stay here')+'</button><button type="button" class="btn leave" data-yn="yes">'+EV.esc(o.ok||'Yes')+'</button>')+'</div></div>';
    function done(v){if(askNow!==done)return;askNow=null;window.removeEventListener('hashchange',gone);el.remove();if(back&&back.isConnected&&back.focus)try{back.focus({preventScroll:true});}catch(e){}res(v);}
    function gone(){done(false);}
    askNow=done;
    el.addEventListener('click',function(e){var b=e.target.closest('[data-yn]');if(b)done(b.getAttribute('data-yn')==='yes');});
    el.addEventListener('keydown',function(e){
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(false);return;}
      if(e.key==='Tab'){var f=el.querySelectorAll('button'),a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}
      e.stopPropagation();});
    window.addEventListener('hashchange',gone);
    document.body.appendChild(el);
    var first=el.querySelector('button');try{first.focus({preventScroll:true});}catch(e){first.focus();}
  });
};
EV.ask.close=function(){if(askNow)askNow(false);};

/* ---------------- Data ---------------- */
EV.D={};EV.SUBJ=[];EV.BYREF={};EV.BYSLUG={};EV.LEVELS=[];EV.DBTOPIC={};
var LEVEL_META={
  olevel:{short:'O Level / IGCSE',pill:'Cambridge',c1:'#3b7fe6',c2:'#123e86',ring:'rgba(240,180,41,.35)'},
  alevel:{short:'A Level · AS & A2',pill:'Cambridge',c1:'#e8b23a',c2:'#7a4b08',ring:'rgba(47,224,205,.3)'},
  alevel_edx:{short:'Edexcel IAL',pill:'Pearson',c1:'#39e3d0',c2:'#0b5d66',ring:'rgba(240,180,41,.3)'},
  ielts:{short:'IELTS',pill:'English proficiency',c1:'#8b7cf0',c2:'#2b2266',ring:'rgba(255,255,255,.15)'},
  act:{short:'ACT',pill:'US admissions',c1:'#6ad08a',c2:'#174d2a',ring:'rgba(255,255,255,.15)'},
  sat:{short:'SAT',pill:'US admissions',c1:'#f07c6a',c2:'#5a1f17',ring:'rgba(255,255,255,.15)'}
};
EV.LEVEL_META=LEVEL_META;
function slugify(s){return String(s).toLowerCase().replace(/[^a-z0-9]/g,'');}
/* Study data: index.html loads data/site-data.js (subjects, notes, questions, PDF lists),
   data/pastpapers.js and data/extra.js before this file, so everything is already in memory.
   Those three files are the single source of truth; edit content there. */
EV.load=function(){
  return new Promise(function(ok,no){
    if(!window.EV_HUB||!window.EV_DB){no(new Error('data/site-data.js did not load'));return;}
    ok([null,window.EV_EXTRA||{commands:[],faq:[]}]);
  }).then(function(a){
    EV.D={hub:window.EV_HUB,deep:window.EV_HUB_DEEP||{},resources:window.EV_RESOURCES||{},db:window.EV_DB,papers:window.EV_PASTPAPERS||[],extra:a[1]};
    Object.keys(EV.D.hub).forEach(function(lk){
      var L=EV.D.hub[lk];var lv={lk:lk,slug:slugify(lk),title:L.title,sub:L.sub,meta:LEVEL_META[lk]||{},subjects:[]};
      L.subjects.forEach(function(s){
        var ref=lk+'/'+s.id,slug=slugify(lk)+slugify(s.id);
        var o={ref:ref,slug:slug,lk:lk,s:s,level:lv,soon:!!s.comingSoon};
        s.flash=(window.EV_FLASH||{})[ref]||[]; /* the new tiered decks replace every older card */
        o.deep=EV.D.deep[ref]||null;
        /* paper-by-paper notes (data/notes-*.js) replace the short list: one flat list, each section tagged with its paper */
        EV.attachPapers(o);
        o.res=EV.D.resources[ref]||null;
        EV.SUBJ.push(o);EV.BYREF[ref]=o;EV.BYSLUG[slug]=o;lv.subjects.push(o);
      });
      EV.LEVELS.push(lv);
    });
    /* Maths 4024 deep engine (EV_DB) is attached to the shared O Level Maths folder */
    var m=(EV.D.db.subjects||[]).find(function(x){return x.id==='olm4024'});
    if(m&&EV.BYREF['olevel/math4024']){EV.BYREF['olevel/math4024'].db=m;
      m.chapters.forEach(function(c){c.topics.forEach(function(t){EV.DBTOPIC[slugify(t.id)]={c:c,t:t,ref:'olevel/math4024',key:'db:'+t.id};});});}
  });
};
EV.notesOf=function(o){return (o.deep&&o.deep.length)?o.deep:(o.s.notes||[]);};
EV.pdfCount=function(o){var n=0;if(o.res)Object.keys(o.res).forEach(function(k){n+=o.res[k].length;});return n;};
EV.allQuestions=function(o){
  var out=[],s=o.s;
  (s.solved||[]).forEach(function(x,i){out.push({id:o.ref+'#s'+i,ref:o.ref,kind:'Solved',t:x.t,q:x.q,steps:x.steps||[],a:x.a,src:'Solved questions'});});
  (s.practice||[]).forEach(function(x,i){out.push({id:o.ref+'#p'+i,ref:o.ref,kind:'Practice',q:x.q,a:x.a,steps:[],src:'Practice questions'});});
  if(o.db)o.db.chapters.forEach(function(c){c.topics.forEach(function(t){(t.questions||[]).forEach(function(x,i){out.push({id:'db:'+t.id+'#'+i,ref:o.ref,kind:'Topic',t:t.name,q:x.q,steps:x.steps||[],a:x.ans||'',ms:x.ms||[],marks:x.marks,diff:x.diff,src:t.name});});});});
  return out;
};

/* ---------------- Router ---------------- */
EV.TABS=['overview','notes','library','topics','cards','technique','tools','classroom'];
/* Workshop days. A classroom may carry  workshop: {date:"2027-01-20", time:"6:00 pm (Pakistan time)", title:"…", where:"…"}
   or  workshop: null  while the date is not fixed. A workshop is announced from 7 days before until the day itself. */
/* minutes that a time zone is ahead of UTC at a given moment */
function tzOffsetMin(ts,tz){try{var o={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ts)).forEach(function(x){o[x.type]=+x.value;});
  return (Date.UTC(o.year,o.month-1,o.day,o.hour%24,o.minute,o.second)-Math.floor(ts/1000)*1000)/60000;}catch(e){return 0;}}
/* a clock date and time in a named time zone ("2027-01-20", "18:00", "Asia/Karachi") as one exact moment */
EV.zonedToUtc=function(d,t,tz){var a=String(d).split('-'),b=String(t).split(':'),guess=Date.UTC(+a[0],+a[1]-1,+a[2],+b[0],+b[1]||0),ts=guess-tzOffsetMin(guess,tz)*60000;return new Date(guess-tzOffsetMin(ts,tz)*60000);};
EV.ZONES=[['Asia/Karachi','Pakistan'],['Asia/Riyadh','Saudi Arabia'],['Asia/Dubai','UAE'],['Asia/Qatar','Qatar'],['Asia/Kolkata','India'],['Asia/Dhaka','Bangladesh'],['Asia/Kuala_Lumpur','Malaysia'],['Africa/Cairo','Egypt'],['Europe/London','United Kingdom'],['America/New_York','USA (Eastern)'],['UTC','UTC']];
EV.zoneName=function(tz){var z=EV.ZONES.filter(function(x){return x[0]===tz})[0];return z?z[1]:String(tz||'').replace(/_/g,' ');};
EV.workshopOf=function(o){var v=(window.EV_CLASSROOM||{})[o.ref]||{},teacher=(v.teacher||{}).name||'',n=new Date();n.setHours(0,0,0,0);
  function words(days){return days===0?'today':days===1?'tomorrow':'in '+days+' days';}
  /* 1. set by the partner from the Partner area (an exact moment, shown in the reader's own time) */
  var row=LV.workshops().filter(function(x){return x.subject_ref===o.ref})[0];
  if(row){var at=new Date(row.starts_at);if(!isNaN(at)&&at.getTime()>Date.now()-6*36e5){var day=new Date(at);day.setHours(0,0,0,0);var days=Math.max(0,Math.round((day-n)/864e5)),local='',theirs='';
      try{local=at.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});theirs=at.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZone:row.tz});}catch(e){}
      return {date:row.starts_at,days:days,title:row.title||'Workshop day',where:row.place||'',teacher:teacher,fromPartner:true,
        when:at.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),
        time:local+' your time'+(theirs&&theirs!==local?' ('+theirs+' '+EV.zoneName(row.tz)+' time)':''),inWords:words(days)};}}
  /* 2. typed into data/extra.js by hand */
  var w=v.workshop;if(!w||!/^\d{4}-\d{2}-\d{2}$/.test(w.date||''))return null;
  var d=new Date(w.date+'T00:00:00');if(isNaN(d))return null;var dd=Math.round((d-n)/864e5);if(dd<0)return null;
  return {date:w.date,days:dd,time:w.time||'',title:w.title||'Workshop day',where:w.where||'',teacher:teacher,
    when:d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),inWords:words(dd)};};
/* the bell shows a workshop from one week before, or straight away for a student who asked for early notice */
EV.wsBell=function(ref){return !!(ST.wsBell&&ST.wsBell[ref]);};
EV.setWsBell=function(ref,on){ST.wsBell=ST.wsBell||{};if(on)ST.wsBell[ref]=1;else delete ST.wsBell[ref];EV.save();if(EV.paintBell)EV.paintBell();};
/* paper-by-paper notes: one flat list, each section tagged with its paper or chapter */
EV.attachPapers=function(o){var pn=(window.EV_PAPER_NOTES||{})[o.ref];if(!pn||!pn.length)return;
  o.deep=[];o.papersN=pn.map(function(p){return {g:p.g,n:p.n,count:(p.s||[]).length};});
  pn.forEach(function(p,pi){(p.s||[]).forEach(function(x){o.deep.push({t:x.t,b:x.b,g:p.g,gn:p.n,gi:pi});});});};
/* the big detailed notes (data/notes2/) are large, so a subject's files are fetched only when that subject is opened */
EV.bigNotes=function(o){return (window.EV_NOTES2||{})[o.ref]||null;};
EV.bigPending=function(o){return !!(EV.bigNotes(o)&&!o.bigDone);};
EV.loadBig=function(o){if(o.bigP)return o.bigP;var files=(EV.bigNotes(o)||{}).files||[];
  /* the part files are fetched together (each one says which part it is, so the order they arrive in does not matter) */
  o.bigP=Promise.all(files.map(function(f){return new Promise(function(ok,no){var sc=document.createElement('script');sc.src='data/notes2/'+f;sc.async=true;sc.onload=ok;sc.onerror=function(){no(new Error('notes file'));};document.head.appendChild(sc);});}))
    .then(function(){EV.attachPapers(o);o.big=true;o.bigDone=true;}).catch(function(){o.bigDone=true;o.bigFailed=true;});
  return o.bigP;};
EV.workshopsSoon=function(){return (EV.SUBJ||[]).map(function(o){var w=EV.workshopOf(o);return w&&(w.days<=7||EV.wsBell(o.ref))?{o:o,w:w}:null;}).filter(Boolean);};
EV.classOf=function(o){var v=(window.EV_CLASSROOM||{})[o.ref];return v&&((v.free||[]).length||(v.paid||[]).length)?v:null;};
EV.route={name:'home'};
EV.parse=function(){
  var h=(location.hash||'').slice(1)||'home';
  var i=h.indexOf('-');
  if(i>0){var pre=h.slice(0,i),rest=h.slice(i+1);
    if(pre==='level')return {name:'level',lk:rest};
    if(pre==='lab')return {name:'lab',arg:rest};
    if(pre==='study'&&/^(recordings|notes|experiments)$/.test(rest))return {name:'study',sec:rest};
    if(pre==='papers'&&EV.BYSLUG[rest])return {name:'paperSubj',o:EV.BYSLUG[rest]};
    if(pre==='store'&&/^(knovo|classrooms|basket|labs|notes)$/.test(rest))return {name:'store',sec:rest};
    if(pre==='topic'&&EV.DBTOPIC[rest])return {name:'topic',id:rest};
    if(pre==='questions')pre='library';
    if(EV.TABS.indexOf(pre)>=0&&EV.BYSLUG[rest])return {name:'subject',tab:pre,o:EV.BYSLUG[rest]};
  }
  return {name:h};
};
EV.views={};
/* Members only: every page needs a signed-in EduVerse account. Signed-out visitors see the
   sign-in / create-account page, and return to the page they asked for after signing in. */
EV.OPEN_ROUTES={signin:1,privacy:1};
EV.render=function(){
  var r=EV.parse();
  if(EV.guestRoute)r=EV.guestRoute(r); /* guest.js: a few pages can be read without an account */
  if(!ST.profile&&!EV.OPEN_ROUTES[r.name]&&!r.guest){if(r.name!=='home'||location.hash)EV.afterSignin=(location.hash||'#home').slice(1);r={name:'signin',gated:true};}
  EV.route=r;
  document.body.classList.toggle('signedOut',!ST.profile);
  /* the sign-in form is already on the page, so the header Sign in button would be a duplicate there */
  document.body.classList.toggle('onSignin',r.name==='signin'&&!ST.profile);
  var fn=EV.views[r.name]||EV.views.home;
  if(EV.cleanup){try{EV.cleanup();}catch(e){}EV.cleanup=null;}
  var v=$('#view');v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');
  fn(v,r);
  var navKey=/^(paperSubj|papers|store)$/.test(r.name)?'store':r.name;
  $$('#nav a,#tabbar a').forEach(function(a){a.classList.toggle('on',a.dataset.n===(a.parentNode.id==='tabbar'&&r.name==='home'?'home':navKey))});
  document.body.classList.toggle('inKnovo',r.name==='knovo');
  document.body.classList.toggle('inMock',!!(r.name==='mock'&&EV.mockRunning)); /* must be a real true/false: an undefined value makes toggle() flip the class on every render */
  EV.paintCtx();
  var sp=$('#subjPick');if(sp)sp.value=(r.o&&r.o.ref)||(r.name==='topic'?'olevel/math4024':'');
  EV.paintEdu();
};
/* The gold "Verified Educator" badge in the top bar, and a one-time welcome the first time it appears. */
EV.paintEdu=function(fresh){
  var on=!!(ST.profile&&EVLive.isEducator()),ch=$('#eduChip');if(ch)ch.hidden=!on;
  if(on&&fresh){var k='ev_edu_welcomed',em=(EVLive.user()||{}).email||'';try{if(localStorage.getItem(k)!==em){localStorage.setItem(k,em);EV.toast('🎓 You are now a Verified Educator');if(EV.paintDrawer)EV.paintDrawer();}}catch(e){}}
};
EV.go=function(h){if(location.hash==='#'+h)EV.render();else location.hash=h;};
window.addEventListener('hashchange',function(){var q=location.hash==='#qualifications';EV.render();if(!q)window.scrollTo(0,0);});
/* Gifts arrive by themselves: when the owner gives this account a paper or a plan, the student does not have to sign out.
   The site asks the server again when they open Papers or a subject, and when they come back to the tab (at most every 10 seconds). */
/* The owner can reset a streak or give one; it is applied once on each device, when the site opens and when the student comes back to the tab. */
EV.streakReset=function(){if(!LV.hasSession())return;
  LV.myStreakOrder().then(function(o){if(!o||ST.streak.resetSeen===o.at)return;var n=o.days;
    if(n>0){ST.streak.count=n;ST.streak.best=Math.max(ST.streak.best||0,n);if(ST.streak.days.indexOf(today())<0)ST.streak.days.push(today());}
    else{ST.streak.count=0;ST.streak.days=[];if(o.best)ST.streak.best=0;} /* a reset keeps the best streak unless the owner asked for that too */
    ST.streak.last=today();ST.streak.resetSeen=o.at;delete ST.streak.miss;var sp=$('#streakPop');if(sp)sp.remove();EV.save();
    EV.toast(n>0?'🎁 EduVerse gave you a '+n+'-day streak! Keep it going.':'🔄 Your streak was reset by EduVerse. A new one starts tomorrow.');if(/^(home|dashboard)$/.test(EV.route.name))EV.render();}).catch(function(){});
};
var giftAt=0;
EV.freshGifts=function(force){
  if(!EV.ready||!ST.profile||!LV.hasSession())return;var now=Date.now();if(!force&&now-giftAt<10000)return;giftAt=now;
  var before=JSON.stringify(LV.paperAccess());
  LV.loadPaperAccess().then(function(p){var after=JSON.stringify(p||[]);if(after===before)return;
    if((p||[]).length>JSON.parse(before).length)EV.toast('🎁 A paper has been opened for you. It is in Papers and in Practice.');
    if(/^(papers|paperSubj|subject)$/.test(EV.route.name))EV.render();}).catch(function(){});
  LV.loadPlan().then(function(p){EV.paintProfile();if(p&&p.gained){if(!LV.isOwner())EV.toast('🎁 You have been given a plan!');EV.render();}}).catch(function(){});
  EV.streakReset();
  var pb=JSON.stringify(LV.partnerSubjects?LV.partnerSubjects():[]);
  LV.loadPartner().then(function(q){if(JSON.stringify(q||[])===pb)return;if(EV.paintDrawer)EV.paintDrawer();if((q||[]).length)EV.toast('🤝 You are now a partner. Open the ☰ menu → Partner area.');if(EV.route.name==='partner')EV.render();}).catch(function(){});
};
window.addEventListener('hashchange',function(){if(/^#(papers|library-|paper)/.test(location.hash))EV.freshGifts();});
window.addEventListener('focus',function(){EV.freshGifts();});
document.addEventListener('visibilitychange',function(){if(!document.hidden)EV.freshGifts();});

/* ---------------- Knovo context ---------------- */
EV.ctx=function(){
  var r=EV.route,c={label:'Home',ref:null,topic:null,extra:''};
  if(r.name==='subject'){c.ref=r.o.ref;c.label=r.o.s.name+' '+r.o.s.code+' · '+r.tab;}
  else if(r.name==='topic'){var T=EV.DBTOPIC[r.id];c.ref=T.ref;c.topic=T.t;c.label='Mathematics 4024 · '+T.t.name;}
  else if(r.name==='level'){var L=EV.LEVELS.find(function(x){return x.slug===r.lk});c.label=L?L.title:'Subjects';}
  else c.label={dashboard:'My dashboard',technique:'Exam technique',mistakes:'Mistakes notebook',mock:'Mock exam',papers:'Past papers',store:'Store',ranks:'Ranks',knovo:'Knovo',study:'Study area',subjects:'All subjects',about:'About',privacy:'Privacy',ideas:'What to add',signin:'Sign in'}[r.name]||'Home';
  if(EV.ctxExtra)c.extra=EV.ctxExtra;
  return c;
};
EV.paintCtx=function(){var c=EV.ctx(),el=$('#ctxChip');if(el)el.textContent='Studying: '+c.label;};

/* ---------------- Knovo AI engine ---------------- */
/* Knovo answers through EduVerse's own Supabase Knovo edge function (live.js → EVLive.askKnovo). */

function notesText(o,max){
  if(!o)return '';var out='';
  EV.notesOf(o).forEach(function(n){out+='## '+EV.strip(n.t)+'\n'+EV.strip(n.b)+'\n\n';});
  if(o.s.fmt)out+='## How the questions come\n'+EV.strip(o.s.fmt)+'\n';
  return out.slice(0,max||9000);
}
EV.knovoRules=function(c,mode,split){
  var o=c.ref?EV.BYREF[c.ref]:null;
  var r='You are Knovo, the study tutor inside EduVerse, a revision site for Cambridge O Level, IGCSE, International AS & A Level and Pearson Edexcel International A Level students (many in Pakistan). '+
  'Be warm, clear and exam-focused. Use the syllabus\'s own terms and command words. For calculations show formula, substitution, then the answer with units. '+
  'Keep answers short enough to read on a phone unless the student asks for depth. Use simple Markdown: short paragraphs, **bold** key terms, bullet or numbered lists, and `code` for equations if useful. '+
  'Never claim to be an official examiner; marks you give are study guidance. If you are unsure of a syllabus detail, say so.\n\n'+
  'EduVerse pages: Dashboard, Study area, Revision kits, Formula sheets, Tests and sheets, Labs, Universe, Arena, 1v1 duels, Monthly boss, My squad, Study hall, Friends, My class, Invite friends, Ranks, Profile frames, Store. You cannot press buttons or show links, so never say "tap here". To go to a page the student types "open" and its name, for example "open monthly boss". Mention the Store only if they want to buy something.\n\n';
  r+='The student is currently on: '+c.label+'.\n';
  if(o)r+='Subject: '+o.s.name+' '+o.s.code+' ('+o.s.board+'). Paper pattern: '+(o.s.papers||[]).map(function(p){return p.p+' '+(p.n||'')+' ('+(p.t||'')+', '+(p.m||'')+')';}).join('; ')+'.\n';
  if(c.topic){var t=c.topic;r+='Topic: '+t.name+'. Objectives: '+(t.obj||[]).join('; ')+'. Summary: '+(t.summary||[]).join('; ')+'.\n';}
  if(c.extra)r+='What is on screen: '+String(c.extra).slice(0,600)+'\n';
  var notes=o?'\nEduVerse short notes for this subject (use them as your main reference):\n'+notesText(o,8000)+'\n':'';
  var M={
    mark:'MODE: Mark my answer. The student will give a question (with marks if known) and their answer. Mark it point by point like a Cambridge/Edexcel mark scheme: list each creditworthy point with ✓ or ✗, give a total like "4/6", then show the single change that would gain the most marks, and finish with a model answer.',
    scan:'MODE: Scan a question. The student sends a photo of an exam question. First write out the question as you read it, then solve it step by step with method marks shown, then give the final answer.',
    lesson:'MODE: Live Lesson. Teach the requested topic as a short guided lesson: give part 1 (a short explanation with one example), then ask ONE quick check question and stop. When the student answers, tell them if they are right, explain briefly, then continue with the next part. Three parts in total, then a 3-bullet recap.',
    plan:'MODE: Recovery and revision planning. Build a clear, realistic plan with days or weeks, specific topics and actions, and short reasons.'
  };
  if(M[mode])r+='\n'+M[mode]+'\n';
  return split?{system:r,notes:notes}:r+notes;
};
/* turns: [{role:"user"|"assistant", content}] ending with a user turn. Resolves {text}.
   The edge function keeps its own rules first and adds ours underneath (up to 3,000 characters), so the
   rules go in systemInstruction and the subject's notes ride in the first student message. */
EV.knovoAsk=function(turns,opts){
  opts=opts||{};
  var c=opts.ctx||EV.ctx(),rules=EV.knovoRules(c,opts.mode,true);
  var notes=rules.notes?rules.notes.slice(0,6000):'';
  var list=turns.slice(-24),total=0;
  /* stay inside the server's limits: newest turns first, about 30,000 characters in all */
  for(var i=list.length-1;i>=0;i--){total+=String(list[i].content).length;if(total>30000-notes.length){list=list.slice(i+1);break;}}
  while(list.length&&list[0].role!=='user')list.shift();
  var contents=list.map(function(t,i){var txt=String(t.content).slice(0,7000);if(i===0&&notes)txt=notes+'\n---\nStudent: '+txt;return {role:t.role==='assistant'?'model':'user',parts:[{text:txt.slice(0,7900)}]};});
  return LV.askKnovo({system:rules.system,contents:contents,signal:opts.signal,mode:opts.edgeMode||'chat',images:opts.images}).then(function(r){
    if(opts.onText)try{opts.onText({text:r.text});}catch(e){}
    if(EV.onKnovoUsage)try{EV.onKnovoUsage(r.usage);}catch(e){}
    return {text:r.text};
  });
};
EV.knovoErr=function(e){
  var c=e&&e.code;
  if(c==='limit')return 'You have used your Knovo credits. They refill in '+LV.fmtWait(e.msLeft||0)+'. Get more with Knovo Plus or a top-up pack.';
  return {auth:'Please sign in again to keep using Knovo.',
    banned:LV.banText(''),
    consent:LV.CONSENT_TEXT,
    dayused:e&&e.detail,
    network:'Knovo could not be reached. Check your internet connection and try again.',
    timeout:'Knovo took too long to answer. Please try again.',
    server:'Knovo is very busy right now. Please try again in a minute.',
    empty:'Knovo returned an empty answer. Please try again.',
    scanner:'The photo scanner could not load. Check your connection, or type the question instead.'}[c]||'Knovo could not answer just now. Try again in a moment.';
};
/* Free allowance is enforced by the server (429 LIMIT_REACHED). This only reads what the server last told us. */
/* ---- Knovo attachments: up to 5 photos, text files, or one zip (10 MB at most) ----
   Photos are read in the browser (text scanner). A zip is opened in the browser too: its photos and
   text files are used, everything else is skipped. Nothing is uploaded except the text Knovo reads. */
EV.ATT={maxImages:5,maxBytes:10*1024*1024,maxChars:7600};
var IMG_RE=/\.(png|jpe?g|webp|gif|bmp)$/i,TXT_RE=/\.(txt|md|csv|json|js|ts|py|java|c|cpp|h|cs|html?|css|sql|xml|ya?ml|tex)$/i;
function mimeOf(n){n=n.toLowerCase();return /\.png$/.test(n)?'image/png':/\.webp$/.test(n)?'image/webp':/\.gif$/.test(n)?'image/gif':/\.bmp$/.test(n)?'image/bmp':'image/jpeg';}
function inflate(u8){if(typeof DecompressionStream==='undefined')return Promise.reject(new Error('This browser cannot open zip files. Please update it, or send the files separately.'));
  return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(function(b){return new Uint8Array(b);});}
/* reads a zip: resolves [{name, bytes}] for the entries we can use (photos and text files) */
function unzip(file){
  return file.arrayBuffer().then(function(buf){
    var dv=new DataView(buf),n=buf.byteLength,eo=-1;
    for(var i=n-22;i>=Math.max(0,n-65558);i--){if(dv.getUint32(i,true)===0x06054b50){eo=i;break;}}
    if(eo<0)throw new Error('That zip file could not be read.');
    var count=dv.getUint16(eo+10,true),off=dv.getUint32(eo+16,true),td=new TextDecoder(),jobs=[],total=0,skipped=0;
    for(var k=0;k<count&&off+46<=n;k++){
      if(dv.getUint32(off,true)!==0x02014b50)break;
      var flag=dv.getUint16(off+8,true),method=dv.getUint16(off+10,true),csize=dv.getUint32(off+20,true),usize=dv.getUint32(off+24,true),nl=dv.getUint16(off+28,true),el=dv.getUint16(off+30,true),cl=dv.getUint16(off+32,true),lo=dv.getUint32(off+42,true);
      var name=td.decode(new Uint8Array(buf,off+46,nl));off+=46+nl+el+cl;
      var base=name.split('/').pop();
      if(!base||/^__MACOSX\//.test(name)||base.charAt(0)==='.')continue;
      if(!(IMG_RE.test(base)||TXT_RE.test(base))||(flag&1)||(method!==0&&method!==8)||usize>12*1024*1024){skipped++;continue;}
      total+=usize;if(total>40*1024*1024)throw new Error('That zip unpacks to more than 40 MB. Please send a smaller one.');
      if(jobs.length>=40){skipped++;continue;}
      (function(base,method,csize,lo){
        var ln=dv.getUint16(lo+26,true),le=dv.getUint16(lo+28,true),raw=new Uint8Array(buf,lo+30+ln+le,csize);
        jobs.push((method===0?Promise.resolve(raw):inflate(raw)).then(function(b){return {name:base,bytes:b};}));
      })(base,method,csize,lo);
    }
    return Promise.all(jobs).then(function(list){return {list:list,skipped:skipped};});
  });
}
/* files: FileList/array. Resolves {images:[File], texts:[{name,text}], notes:[string]} or rejects with a clear message. */
EV.readAttachments=function(files,already){
  files=Array.prototype.slice.call(files||[]);already=already||{images:[],texts:[]};
  var out={images:already.images.slice(),texts:already.texts.slice(),notes:[]},size=0,zips=0;
  for(var i=0;i<files.length;i++){size+=files[i].size;if(/\.zip$/i.test(files[i].name))zips++;}
  if(size>EV.ATT.maxBytes)return Promise.reject(new Error('That is larger than 10 MB. Please send smaller files.'));
  if(zips>1)return Promise.reject(new Error('Please send one zip at a time.'));
  function addImage(f){if(out.images.length>=EV.ATT.maxImages){if(out.notes.indexOf('Only the first 5 photos were kept.')<0)out.notes.push('Only the first 5 photos were kept.');return;}out.images.push(f);}
  function addText(name,text){text=String(text||'').replace(/\u0000/g,'').trim();if(text)out.texts.push({name:name,text:text});}
  var chain=Promise.resolve();
  files.forEach(function(f){chain=chain.then(function(){
    if(/\.zip$/i.test(f.name))return unzip(f).then(function(z){
      z.list.forEach(function(e){if(IMG_RE.test(e.name))addImage(new File([e.bytes],e.name,{type:mimeOf(e.name)}));else addText(e.name,new TextDecoder().decode(e.bytes));});
      if(!z.list.length)out.notes.push('No photos or text files were found in the zip.');
      else if(z.skipped)out.notes.push(z.skipped+' file'+(z.skipped>1?'s':'')+' in the zip could not be used (only photos and text files are read).');});
    if(/^image\//.test(f.type)||IMG_RE.test(f.name)){addImage(f);return;}
    if(/^text\//.test(f.type)||TXT_RE.test(f.name))return f.text().then(function(t){addText(f.name,t);});
    out.notes.push('"'+f.name+'" is not a photo, a text file or a zip, so it was left out.');
  });});
  return chain.then(function(){return out;});
};
function attCount(att){return att?(att.images?att.images.length:0)+(att.texts?att.texts.length:0):0;}
/* Only the owner is unlimited. Free = a daily balance; paid plans = a pool with no daily cap; top-ups are extra. */
EV.allowance=function(){var u=LV.lastUsage||{},unl=LV.isOwner(),c=u.credits||null,type=c&&c.plan&&c.plan!=='free'?c.plan:(LV.isPro()&&!unl?'monthly':'free'),paid=type!=='free';
  return {unlimited:unl,paid:paid,type:type,known:!!c,
    left:unl?null:(c?(paid?c.poolLeft:c.left):(typeof u.remaining==='number'?u.remaining:null)), /* an older server sends only "remaining" */
    daily:(c&&c.daily)||LV.DAILY_CREDITS,
    poolSize:paid?((c&&c.poolSize)||LV.PLAN_POOL[type]):null,
    poolResetsAt:paid&&c?c.poolResetsAt:null,
    topupLeft:c?Number(c.topupLeft)||0:0,
    resetMs:c?c.resetMs:0,blockedFor:LV.chatBlockedFor(),plan:u.plan||null};};
EV.fmtDay=function(d){return d?new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short'}):'';};
/* one line of credit text, e.g. "17 / 20 credits today" or "1,420 / 1,500 credits this month, refills on 3 Jan" */
EV.creditLine=function(a){a=a||EV.allowance();if(a.unlimited)return 'Unlimited (owner)';var n=function(x){return Number(x).toLocaleString('en-US');},t='';
  if(a.paid){t=(a.left==null?n(a.poolSize):n(a.left)+' / '+n(a.poolSize))+(a.type==='season'?' credits on your pass'+(a.poolResetsAt?', until '+EV.fmtDay(a.poolResetsAt):''):' credits this month'+(a.poolResetsAt?', refills on '+EV.fmtDay(a.poolResetsAt):''));}
  else t=(a.left==null?a.daily+' credits per 5 hours':a.left+' / '+a.daily+' credits');
  return t+(a.topupLeft?' + '+n(a.topupLeft)+' extra credits':'');};

/* ---------------- maths in AI answers ----------------
   Knovo often writes maths in LaTeX. One small reader turns it into fractions and powers on screen (EV.md),
   plain symbols for the Live Lesson board (EV.readable) and words for reading aloud (EV.sayable). */
var TEXSYM={times:'×',cdot:'·',ast:'*',div:'÷',pm:'±',mp:'∓',le:'≤',leq:'≤',ge:'≥',geq:'≥',ll:'≪',gg:'≫',neq:'≠',ne:'≠',approx:'≈',sim:'~',equiv:'≡',propto:'∝',infty:'∞',
  to:'→',rightarrow:'→',longrightarrow:'→',Rightarrow:'⇒',implies:'⇒',leftarrow:'←',leftrightarrow:'↔',Leftrightarrow:'⇔',iff:'⇔',rightleftharpoons:'⇌',uparrow:'↑',downarrow:'↓',mapsto:'↦',
  degree:'°',circ:'°',angle:'∠',triangle:'△',perp:'⊥',parallel:'∥',therefore:'∴',because:'∵',int:'∫',oint:'∮',sum:'Σ',prod:'Π',partial:'∂',nabla:'∇','in':'∈',notin:'∉',subset:'⊂',subseteq:'⊆',cup:'∪',cap:'∩',emptyset:'∅',forall:'∀',exists:'∃',
  ldots:'…',cdots:'⋯',dots:'…',prime:'′',ell:'ℓ',hbar:'ℏ',langle:'⟨',rangle:'⟩',mid:'|',vert:'|',lvert:'|',rvert:'|',colon:':',backslash:'\\',
  alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',varepsilon:'ε',zeta:'ζ',eta:'η',theta:'θ',iota:'ι',kappa:'κ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',upsilon:'υ',phi:'φ',varphi:'φ',chi:'χ',psi:'ψ',omega:'ω',
  Gamma:'Γ',Delta:'Δ',Theta:'Θ',Lambda:'Λ',Xi:'Ξ',Pi:'Π',Sigma:'Σ',Phi:'Φ',Psi:'Ψ',Omega:'Ω',
  '%':'%','$':'$','#':'#','&':'&','_':'_','{':'{','}':'}','|':'∥',',':' ',';':' ',':':' ','!':'',' ':' ',quad:' ',qquad:' ',
  left:'',right:'',big:'',Big:'',bigg:'',Bigg:'',displaystyle:'',textstyle:'',limits:'',nolimits:''};
function texNodes(src){
  var i=0,n=src.length,depth=0;
  function raw(){while(src[i]===' ')i++;if(src[i]!=='{')return src[i++]||'';var d=0,a=i+1;for(;i<n;i++){if(src[i]==='{')d++;else if(src[i]==='}'&&!--d)break;}return src.slice(a,i++);}
  function group(end){var out=[];
    while(i<n){var c=src[i];
      if(c===end){i++;return out;}
      if(c==='{'){i++;out.push({g:++depth>40?[]:group('}')});depth--;continue;}
      if(c==='}'){i++;continue;}
      if(c==='^'||c==='_'){i++;out.push({s:c,a:arg()});continue;}
      if(c==='\\'){out.push(command());continue;}
      if(c==='&'||c==='~'){i++;out.push(' ');continue;}
      out.push(c);i++;}
    return out;}
  function arg(){while(src[i]===' ')i++;if(i>=n)return [];if(++depth>40){i=n;return [];}var r;
    if(src[i]==='{'){i++;r=group('}');}else if(src[i]==='\\')r=[command()];else r=[src[i++]];depth--;return r;}
  function command(){
    i++;var m=/^[A-Za-z]+/.exec(src.slice(i,i+24)),name=m?m[0]:(src[i]||'');i+=name.length||1;
    if(name==='frac'||name==='dfrac'||name==='tfrac')return {f:arg(),d:arg()};
    if(name==='sqrt'){var root='';if(src[i]==='['){var j=src.indexOf(']',i);if(j>0){root=src.slice(i+1,j);i=j+1;}}return {r:arg(),n:root};}
    if(name==='binom'){var top=arg(),low=arg();return {g:['('].concat(top,[' choose '],low,[')'])};}
    if(/^(text|textrm|textbf|textit|mathrm|mathbf|mathit|mathsf|mathbb|mathcal|operatorname|boxed|underline|mbox)$/.test(name))return {g:arg()};
    if(name==='ce')return {g:texNodes(raw().replace(/<=>/g,'\\rightleftharpoons ').replace(/->/g,'\\to ').replace(/([A-Za-z)\]])(\d+)/g,'$1_{$2}'))};
    if(/^(vec|overrightarrow|bar|overline|hat|dot|ddot|tilde)$/.test(name))return {m:{vec:'\u20d7',overrightarrow:'\u20d7',bar:'\u0305',overline:'\u0305',hat:'\u0302',dot:'\u0307',ddot:'\u0308',tilde:'\u0303'}[name],a:arg()};
    if(name==='begin'||name==='end'){var env=raw(),open=name==='begin';if(env==='array'&&open)raw();
      return /matrix/.test(env)?(env.charAt(0)==='b'?(open?'[':']'):env.charAt(0)==='v'?'|':(open?'(':')')):'';}
    if(name==='\\')return {br:1};
    if(Object.prototype.hasOwnProperty.call(TEXSYM,name)){if(/^[A-Za-z]{2,}$/.test(name)&&/[α-ωΑ-Ω∠△Σ∫∂]/.test(TEXSYM[name]))while(src[i]===' ')i++;return TEXSYM[name];}
    return name+(/^[A-Za-z\\]/.test(src.charAt(i))?' ':''); /* sin, cos, log, ln ... */
  }
  return group();
}
var SUPS={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','x':'ˣ'},
  SUBS={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','−':'₋','(':'₍',')':'₎'};
function scriptText(t,map,mark){var out='';for(var i=0;i<t.length;i++){if(!map[t[i]])return mark+(t.length>1?'('+t+')':t);out+=map[t[i]];}return out;}
function oneTerm(t){return t.length<2||/^[\d.,]+$/.test(t)?t:'('+t+')';}
function texPlain(list){return list.map(function(x){
  if(typeof x==='string')return x;
  if(x.g)return texPlain(x.g);
  if(x.f)return oneTerm(texPlain(x.f))+'/'+oneTerm(texPlain(x.d));
  if(x.r){var r=texPlain(x.r);return (x.n==='3'?'∛':x.n?scriptText(x.n,SUPS,'')+'√':'√')+(r.length>1&&!/^[\d.]+$/.test(r)?'('+r+')':r);}
  if(x.s){var t=texPlain(x.a);return /^[°′]+$/.test(t)?t:x.s==='^'?scriptText(t,SUPS,'^'):scriptText(t,SUBS,'_');}
  if(x.m)return texPlain(x.a)+x.m;
  return x.br?'\n':'';
}).join('');}
function texHTML(list){return list.map(function(x){
  if(typeof x==='string')return esc(x);
  if(x.g)return texHTML(x.g);
  if(x.f)return '<span class="frc"><i>'+texHTML(x.f)+'</i><i>'+texHTML(x.d)+'</i></span>';
  if(x.r)return (x.n?'<sup>'+esc(x.n)+'</sup>':'')+'√<span class="sqr">'+texHTML(x.r)+'</span>';
  if(x.s){var t=texPlain(x.a),tag=x.s==='^'?'sup':'sub';return /^[°′]+$/.test(t)?esc(t):'<'+tag+'>'+texHTML(x.a)+'</'+tag+'>';}
  if(x.m)return esc(texPlain(x.a)+x.m);
  return x.br?'<br>':'';
}).join('');}
var SAYSYM={'×':' times ','·':' times ','÷':' divided by ','=':' equals ','+':' plus ','−':' minus ','±':' plus or minus ','≤':' is less than or equal to ','≥':' is greater than or equal to ','≠':' is not equal to ','≈':' is about ','<':' is less than ','>':' is greater than ','∝':' is proportional to ','→':' gives ','⇒':' so ','⇌':' is in equilibrium with ','°':' degrees ','∴':' therefore ','∞':' infinity ','∫':' the integral of ','Σ':' the sum of ','√':' the square root of ','∠':' angle ','/':' over ',
  'π':' pi ','θ':' theta ','α':' alpha ','β':' beta ','γ':' gamma ','δ':' delta ','Δ':' delta ','λ':' lambda ','μ':' mu ','ρ':' rho ','σ':' sigma ','ω':' omega ','Ω':' ohms ','φ':' phi ','ε':' epsilon ','τ':' tau '};
function sayChars(t){return t.replace(/[×·÷=+−±≤≥≠≈<>∝→⇒⇌°∴∞∫Σ√∠\/πθαβγδΔλμρσωΩφετ]/g,function(c){return SAYSYM[c];}).replace(/([\w)\s])-(?=[\s\w(])/g,'$1 minus ').replace(/^-(?=[\w(])/,'minus ');}
function texWords(list){return list.map(function(x){
  if(typeof x==='string')return x;
  if(x.g)return texWords(x.g);
  if(x.f)return ' '+texWords(x.f)+' over '+texWords(x.d)+' ';
  if(x.r)return ' the '+(x.n==='3'?'cube ':x.n?x.n+'th ':'square ')+'root of '+texWords(x.r)+' ';
  if(x.s){var t=texPlain(x.a);if(x.s==='_')return ' '+texWords(x.a)+' ';
    return t==='°'?' degrees ':t==='2'?' squared ':t==='3'?' cubed ':' to the power '+texWords(x.a)+' ';}
  if(x.m)return texWords(x.a)+(x.m==='\u0305'?' bar ':x.m==='\u0302'?' hat ':' ');
  return x.br?'. ':'';
}).join('');}
/* every piece of maths in a text: $$…$$, \[…\], \(…\) and $…$ (a price like $5 is left alone) */
function mathIn(text,fn){
  return String(text).replace(/\$\$([\s\S]{1,600}?)\$\$|\\\[([\s\S]{1,600}?)\\\]|\\\(([\s\S]{1,400}?)\\\)|\$(?![\s$])((?:\\.|[^$\\\n\s]|[ \t](?!\$)){1,200}?)\$(?!\d)/g,function(all,a,b,c,d){
    if(d!=null&&!(/[\\^_=]/.test(d)||/^\d*[A-Za-z]$/.test(d)||(/[A-Za-z]/.test(d)&&/[+\-*\/<>(]/.test(d)&&!/[A-Za-z]{3}/.test(d))))return all;
    var body=a!=null?a:b!=null?b:c!=null?c:d;
    return fn(body.trim(),a!=null||b!=null,all);
  });
}
/* the model sometimes leaves a command outside the $ signs */
var BARETEX=/\\(?:frac|dfrac|sqrt|times|div|pm|cdot|pi|theta|lambda|alpha|beta|Delta|mu|rho|omega|rightarrow|le|ge|neq|approx|degree|circ|(?:text|textbf|mathrm|mathbf|vec|overline)(?=\{))(?![a-zA-Z])/;
EV.readable=function(text){var s=mathIn(text||'',function(body){return texPlain(texNodes(body));});/* bare LaTeX (no $ around it) is converted line by line, so braces on other lines are left as written */
  return BARETEX.test(s)?s.split('\n').map(function(l){return BARETEX.test(l)?texPlain(texNodes(l)):l;}).join('\n'):s;};
/* JSON from the AI often carries LaTeX with a single backslash ("\frac", "\pi"), which either breaks the JSON or
   silently turns into a form feed or a tab: double those before reading it */
var TEXJSON=/\\\\|\\(?=(?:frac|times|theta|tau|text|textbf|textrm|triangle|tan|therefore|to|rightarrow|rightleftharpoons|Rightarrow|rho|right|beta|bar|binom|begin|because|neq|nu|nabla|forall)(?![a-z]))|\\(?!["\\\/bfnrt]|u[0-9a-fA-F]{4})/g;
EV.texJSON=function(text){return String(text||'').replace(TEXJSON,function(m){return m.length>1?m:'\\\\';});};
/* an answer as it should be spoken: no Markdown signs, no code blocks, maths in words */
EV.sayable=function(text){
  var s=String(text||'').replace(/```[\s\S]*?(```|$)/g,' ');
  s=mathIn(s,function(body){return ' '+sayChars(texWords(texNodes(body)))+' ';});
  if(BARETEX.test(s))s=sayChars(texWords(texNodes(s)));
  s=s.replace(/^\s*\|?[\s:|-]*-{2,}[\s:|-]*$/gm,' ').replace(/^\s*\|(.*)\|\s*$/gm,function(_,row){return row.split('|').join(', ')+'.';})
    .replace(/\[([^\]\n]+)\]\(https?:[^)\s]+\)/g,'$1').replace(/^\s*(#{1,6}|>)\s*/gm,'').replace(/^\s*[-*•]\s+/gm,'')
    .replace(/(\d)\s*[*×]\s*(?=\d)/g,'$1 times ').replace(/[*#`]+/g,'').replace(/\\\$/g,'$');
  return s.replace(/([^.!?:,;\s])[ \t]*\n\s*(?=\S)/g,'$1. ').replace(/\s+/g,' ').replace(/ ([.,!?;:])/g,'$1').trim();
};
/* long answers are read up to the end of a sentence, never stopped in the middle of one */
EV.clipSpeech=function(t,max,more){
  t=String(t||'');if(t.length<=max)return t;
  var cut=t.slice(0,max),end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('? '),cut.lastIndexOf('! '),cut.lastIndexOf('۔ '),cut.lastIndexOf('। '),cut.lastIndexOf('。'));
  if(end<max*0.4)end=cut.lastIndexOf(' ');
  return cut.slice(0,end>0?end+1:max).trim()+(more?' '+more:'');
};
/* Safe Markdown → HTML for AI answers */
EV.md=function(src){
  var keep=[];
  function hold(html){keep.push(html);return '\u0000'+(keep.length-1)+'\u0000';}
  var s=String(src||'').replace(/\u0000/g,'').replace(/\r\n?/g,'\n');
  s=s.replace(/```[\w+-]*[ \t]*\n?([\s\S]*?)(```|$)/g,function(_,c){return '\n'+hold('<pre>'+esc(c.replace(/\n$/,''))+'</pre>')+'\n';});
  s=s.replace(/`([^`\n]+)`/g,function(_,c){return hold('<code>'+esc(c)+'</code>');});
  s=mathIn(s,function(body,display){return hold('<span class="tex'+(display?' texD':'')+'" dir="ltr">'+texHTML(texNodes(body))+'</span>');});
  s=s.replace(/\\(times|div|pm|cdot|rightarrow|degree|pi|theta|le|ge|neq|approx)(?![a-zA-Z])/g,function(_,name){return TEXSYM[name];});
  s=esc(s.replace(/\\\$/g,'$'));
  function inline(t){return t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,'$1 ($2)')
    .replace(/\*\*([^\n]+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*\w])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\w*])/g,'$1<i>$2</i>');}
  var lines=s.split('\n'),out=[],list=null,quote=null,blank=false;
  function endList(){if(!list)return;
    out.push('<'+list.tag+(list.start>1?' start="'+list.start+'"':'')+'>'+list.items.map(function(it){return '<li>'+inline(it.t)+(it.sub.length?'<ul>'+it.sub.map(function(x){return '<li>'+inline(x)+'</li>';}).join('')+'</ul>':'')+'</li>';}).join('')+'</'+list.tag+'>');list=null;}
  function endQuote(){if(quote){out.push('<blockquote>'+inline(quote.join('<br>'))+'</blockquote>');quote=null;}}
  function close(){endList();endQuote();}
  var cells=function(l){return l.trim().replace(/^\||\|$/g,'').split('|').map(function(c){return inline(c.trim());});};
  for(var i=0;i<lines.length;i++){
    var l=lines[i],m;
    if(!l.trim()){blank=true;endQuote();continue;}
    var item=l.match(/^(\s*)(?:([-*•])|(\d{1,3})[.)])\s+(.*)$/);
    /* a list carries on over a blank line when the next line is another item of it */
    if(blank){blank=false;if(list&&!(item&&(item[1].length>1||(item[3]?'ol':'ul')===list.tag)))endList();}
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){close();out.push('<hr>');continue;}
    if(item){
      endQuote();var tag=item[3]?'ol':'ul';
      if(list&&item[1].length>1&&list.items.length){list.items[list.items.length-1].sub.push(item[4]);continue;}
      if(!list||list.tag!==tag){endList();list={tag:tag,start:tag==='ol'?+item[3]:1,items:[]};}
      list.items.push({t:item[4],sub:[]});continue;}
    if(l.indexOf('|')>=0&&i+1<lines.length&&/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i+1])&&lines[i+1].indexOf('|')>=0){
      close();var head=cells(l),rows='';
      for(i+=2;i<lines.length&&lines[i].indexOf('|')>=0;i++)rows+='<tr>'+cells(lines[i]).map(function(c){return '<td>'+c+'</td>';}).join('')+'</tr>';
      i--;out.push('<div class="mdTable"><table><thead><tr>'+head.map(function(c){return '<th>'+c+'</th>';}).join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>');continue;}
    if((m=l.match(/^\s*&gt;\s?(.*)$/))){endList();(quote||(quote=[])).push(m[1]);continue;}
    if(list&&/^\s{2,}\S/.test(l)){list.items[list.items.length-1].t+='<br>'+l.trim();continue;}
    close();
    if(/^\s*\u0000\d+\u0000\s*$/.test(l)&&/^<(pre|span class="tex texD")/.test(keep[+l.replace(/[^\d]/g,'')])){out.push(l.trim());continue;}
    if((m=l.match(/^\s*#{1,6}\s+(.*)$/))){out.push('<h4>'+inline(m[1])+'</h4>');continue;}
    out.push('<p>'+inline(l)+'</p>');
  }
  close();
  /* code and maths go back in last; maths may itself sit inside a held piece */
  function back(t){return t.replace(/\u0000(\d+)\u0000/g,function(_,k){return back(keep[+k]);});}
  return back(out.join('\n'));
};

/* ---------------- Knovo chat widget (used by the side sheet and the workspace) ---------------- */
EV.kBubble=function(log,role,html,raw){
  var d=document.createElement('div');d.className='m '+role;
  if(role==='a')d.innerHTML='<div class="who"><img src="assets/knovo-logo-sm.png" alt="">Knovo</div><div class="md">'+html+'</div>';
  else if(role==='sys')d.innerHTML=html;
  else{d.textContent=raw||'';}
  log.appendChild(d);log.scrollTop=log.scrollHeight;return d;
};
function limitBubble(log,ms,cr){EV.kBubble(log,'sys',(cr&&cr.left>0?'<b>Not enough credits for this.</b> It needs '+cr.need+' and you have '+cr.left+' left.':(cr&&cr.plan&&cr.plan!=='free'?'<b>You have used your plan\'s Knovo credits.</b>':'<b>You have used your free Knovo credits.</b>'))+(ms?' Your credits refill in <b>'+esc(LV.fmtWait(ms))+'</b>.':'')+' Get more with Knovo Plus or a top-up pack. <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm teal" type="button" data-plans>See plans</button></div>');}
/* Send one message in a conversation.
   conv: {turns:[], log:Element, mode?, onBusy?, onDone?}  text: string. A message that was not sent comes back as a
   promise marked keep, so the page leaves what was typed in the box.
   att: {images:[File], texts:[{name,text}]} from EV.readAttachments, or one photo File */
EV.kSend=function(conv,text,att){
  if(att&&!att.images&&!att.texts)att={images:[att],texts:[]};
  if(!attCount(att))att=null;
  var img=att&&att.images.length?att.images[0]:null;
  text=String(text||'').trim();if(!text&&!att)return Promise.resolve();
  var kept=function(){var p=Promise.resolve();p.keep=true;return p;};
  if(conv.busy){EV.toast('Knovo is still answering. Send this when the answer is here.');return kept();}
  if(!ST.profile){EV.kBubble(conv.log,'sys','<b>Sign in to use Knovo.</b> Knovo is free for signed-in students. <div class="row" style="justify-content:center;margin-top:8px"><a class="btn sm gold" href="#signin" data-close-sheet>Sign in</a></div>');return kept();}
  /* "open the boss", "take me to my class": go there. No credit is used. */
  if(!att&&conv.mode==='chat'&&EV.voice&&EV.voice.typed&&EV.voice.typed(text)){EV.kBubble(conv.log,'u','',text);EV.kBubble(conv.log,'a',EV.md('Opening it for you.'));return Promise.resolve();}
  var wait=LV.chatBlockedFor();if(wait){limitBubble(conv.log,wait);return kept();}
  var u=EV.kBubble(conv.log,'u','',text||(att&&att.images.length?'('+att.images.length+' photo'+(att.images.length>1?'s':'')+')':'(files)'));
  if(att){var strip=document.createElement('div');strip.className='attStrip';
    att.images.forEach(function(f){var im=document.createElement('img');im.alt='Your photo';im.src=URL.createObjectURL(f);strip.appendChild(im);});
    att.texts.forEach(function(t){var c=document.createElement('span');c.className='attChip';c.textContent='📄 '+t.name;strip.appendChild(c);});
    u.insertBefore(strip,u.firstChild);}
  var a=EV.kBubble(conv.log,'a','<span class="typing"><i></i><i></i><i></i></span> <span class="small muted">'+(img?'Reading your photo…':att?'Reading your files…':'Thinking…')+'</span>');
  var md=a.querySelector('.md');
  conv.busy=true;conv.err='';conv.answered=false;conv.ctl=new AbortController();if(conv.onBusy)conv.onBusy(true);
  var prep=Promise.resolve(text);
  if(att){
    var parts=[],N=att.images.length,chainO=Promise.resolve(),pics=[];
    /* the pictures themselves, for the AI to look at (diagrams, graphs, handwriting) */
    var picJob=Promise.all(att.images.slice(0,LV.MAX_AI_IMAGES).map(function(f){return LV.imageForAI(f).then(function(im){pics.push(im);},function(){});}));
    att.images.forEach(function(f,ix){chainO=chainO.then(function(){
      return LV.ocr(f,function(p){var sm=md.querySelector('.small');if(sm)sm.textContent='Reading photo '+(ix+1)+' of '+N+'… '+p+'%';}).then(function(t){if(t)parts.push((N>1?'Text read from photo '+(ix+1)+' of '+N:'Question text read from my photo')+' (the scanner can misread a few characters):\n'+t);},
        function(e){/* the word reader failed: the picture itself is still sent */});});});
    prep=chainO.then(function(){return picJob;}).then(function(){
      att.texts.forEach(function(t){parts.push('File "'+t.name+'":\n'+t.text);});
      conv.pics=pics;
      if(!parts.length&&!pics.length){var e=new Error('nothing read');e.code='noText';throw e;}
      if(!parts.length){md.innerHTML='<span class="typing"><i></i><i></i><i></i></span> <span class="small muted">Looking at your photo…</span>';return text||'Please look at my photo and help me with it.';}
      md.innerHTML='<span class="typing"><i></i><i></i><i></i></span> <span class="small muted">Thinking…</span>';
      var body=(text?text+'\n\n':'')+parts.join('\n\n');
      if(body.length>EV.ATT.maxChars)body=body.slice(0,EV.ATT.maxChars)+'\n\n[The rest was too long and was left out.]';
      return body;});
  }
  var asked=false;
  return prep.then(function(content){
    conv.turns.push({role:'user',content:content});asked=true;
    var sendPics=conv.pics;conv.pics=null;
    return EV.knovoAsk(conv.turns,{mode:conv.mode,ctx:conv.ctx,signal:conv.ctl.signal,images:sendPics,onText:function(e){md.innerHTML=EV.md(e.text);conv.log.scrollTop=conv.log.scrollHeight;}});
  }).then(function(r){md.innerHTML=EV.md(r.text);conv.turns.push({role:'assistant',content:r.text});conv.answered=true;
    var asked='';for(var qi=conv.turns.length-2;qi>=0;qi--)if(conv.turns[qi].role==='user'){asked=String(conv.turns[qi].content).split('\n')[0].slice(0,160);break;}
    EV.kActs(a,r.text,asked);
  }).catch(function(e){
    if(asked)conv.turns.pop();
    if(e&&e.code==='cancelled'){md.innerHTML='<span class="muted small">Stopped.</span>';return;}
    if(e&&e.code==='noText'){md.innerHTML='<p class="muted small">No clear printed text was found in what you sent. Try a sharper, well-lit photo of printed text, or type the question.</p>';return;}
    if(e&&e.code==='limit'){conv.err='You have no Knovo credits left right now.';a.remove();limitBubble(conv.log,e.msLeft||0,e.credits);return;}
    if(e&&e.code==='banned'){EV.banMsg=LV.banText('');ST.profile=null;EV.save();EV.paintProfile();EV.closeSheet&&EV.closeSheet();EV.render();return;}
    if(e&&e.code==='auth'){EV.syncProfile();EV.paintProfile();md.innerHTML='<p class="muted small">Your session has expired. <a href="#signin" data-close-sheet>Sign in again</a> to keep using Knovo.</p>';return;}
    conv.err=EV.knovoErr(e);
    md.innerHTML='<p class="muted small">'+esc(conv.err)+'</p><button type="button" class="btn sm teal" data-kretry>Try again</button>';
    a.kRetry={conv:conv,u:u,text:text,att:att};})
  .then(function(){conv.busy=false;if(conv.onBusy)conv.onBusy(false);if(conv.onDone)conv.onDone();conv.log.scrollTop=conv.log.scrollHeight;});
};
/* The buttons under an answer. Without asked (an older answer in a saved chat) only Listen, Copy and flashcards. */
EV.kActs=function(a,text,asked){
  a.kText=text;
  var acts=document.createElement('div');acts.className='acts';
  acts.innerHTML=(asked!=null?'<button type="button" data-k="Give me an exam-style answer to that, worth full marks.">Exam answer</button><button type="button" data-k="Test me with one quick question on this.">Test me</button>':'')+
    '<button type="button" data-kflash>Make flashcards</button>'+(asked!=null?'<button type="button" data-lesson="'+esc(asked)+'">✨ Live Lesson</button>':'')+
    ('speechSynthesis' in window?'<button type="button" data-klisten>🔊 Listen</button>':'')+'<button type="button" data-kcopy>Copy</button>'+(asked!=null&&EV.klangActs?EV.klangActs():'');
  a.appendChild(acts);
};
function listen(btn,text){
  var V=EV.voice;if(!V||!V.readAloud)return;
  var mine=btn.dataset.on==='1';
  if(V.state&&V.state()==='speaking'){V.hush();if(mine)return;} /* a second press stops it */
  V.readAloud(text,EV.klang?EV.klang():'en');
  if(!V.state||V.state()!=='speaking')return;
  btn.dataset.on='1';btn.textContent='⏹ Stop';
  var t=setInterval(function(){if(V.state()==='speaking'&&btn.dataset.on==='1')return;clearInterval(t);btn.dataset.on='';btn.textContent='🔊 Listen';},300);
}
function copy(text){
  var ok=function(){EV.toast('Answer copied.');},no=function(){EV.toast('Copying is not available here. Select the text and copy it.');};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,no);else no();
}
/* Turn a Knovo answer (the one the button sits under, else the last) into flashcards saved to the Knovo deck */
EV.kFlash=function(conv,btn){
  var bub=btn&&btn.closest('.m'),last=(bub&&bub.kText)||null;
  if(!last)for(var i=conv.turns.length-1;i>=0;i--)if(conv.turns[i].role==='assistant'){last=conv.turns[i].content;break;}
  if(!last){EV.toast('Ask Knovo something first');return;}
  if(btn){if(btn.disabled)return;btn.disabled=true;} /* one press, one message */
  var b=EV.kBubble(conv.log,'sys','Making flashcards…');
  var ref=(conv.ctx||EV.ctx()).ref;
  var done=function(cards){
    if(btn)btn.textContent='Flashcards saved ✓';
    cards.forEach(function(c){ST.kdeck.push({q:EV.readable(String(c.q)),a:EV.readable(String(c.a)),ref:ref,t:Date.now()});});EV.save();
    b.innerHTML='<b>'+cards.length+' flashcards saved</b> to your Knovo deck.<div class="row" style="justify-content:center;margin-top:6px"><a class="btn sm teal" href="#knovo" data-close-sheet>Open the deck</a></div>';
    if(EV.onDeckChange)EV.onDeckChange();
  };
  var failed=function(msg){b.textContent=msg;if(btn)btn.disabled=false;};
  LV.askKnovo({system:'You turn a tutor explanation into exam flashcards for EduVerse students. Reply with JSON only.',
    contents:[{role:'user',parts:[{text:('Turn this tutor explanation into 3 to 5 exam flashcards. Return ONLY a JSON array of objects with "q" (a short question) and "a" (a short answer). No other text.\n\nExplanation:\n'+last).slice(0,7800)}]}]})
   .then(function(r){var t=String(r.text).replace(/```(?:json)?/gi,''),i=t.indexOf('['),j=t.lastIndexOf(']'),v=[];try{v=JSON.parse(EV.texJSON(i>=0&&j>i?t.slice(i,j+1):t));}catch(e){}
     if(!Array.isArray(v))v=(v&&v.cards)||[];v=v.filter(function(c){return c&&c.q&&c.a;}).slice(0,6);
     if(!v.length){failed('Knovo could not make flashcards from that answer. Try again.');return;}done(v);})
   .catch(function(e){failed(EV.knovoErr(e));});
};
/* Delegated clicks for Knovo actions anywhere on the page */
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-plans]');if(t){e.preventDefault();EV.openPlans();return;}
  t=e.target.closest('[data-paid]');if(t){e.preventDefault();EV.openPaid(t.dataset.paid,t.dataset.dl==='1');return;}
  t=e.target.closest('[data-cur]');if(t){e.preventDefault();EV.paintPrices(t.dataset.cur==='pkr');return;}
  t=e.target.closest('[data-close]');if(t&&t.closest('.modal')){t.closest('.modal').hidden=true;return;}
  t=e.target.closest('[data-close-sheet]');if(t){EV.closeSheet();return;}
  t=e.target.closest('[data-ask]');if(t){e.preventDefault();EV.askKnovo(t.dataset.ask,t.dataset.askExtra);return;}
  t=e.target.closest('[data-lesson]');if(t){e.preventDefault();EV.closeSheet();if(EV.openLesson)EV.openLesson(t.dataset.lesson||'');return;}
  t=e.target.closest('[data-k]');if(t){var conv=t.closest('#sheet')?SHEET:(EV.wsConv||SHEET);EV.kSend(conv,t.dataset.k);return;}
  t=e.target.closest('[data-kflash]');if(t){var conv2=t.closest('#sheet')?SHEET:(EV.wsConv||SHEET);EV.kFlash(conv2,t);return;}
  t=e.target.closest('[data-klisten]');if(t){listen(t,t.closest('.m').kText||'');return;}
  t=e.target.closest('[data-kcopy]');if(t){copy(t.closest('.m').kText||'');return;}
  t=e.target.closest('[data-kretry]');if(t){var bad=t.closest('.m'),rt=bad&&bad.kRetry;if(!rt)return;
    if(rt.conv.busy){EV.toast('Knovo is still answering.');return;}
    rt.u.remove();bad.remove();EV.kSend(rt.conv,rt.text,rt.att);return;}
});
/* Prices: rupees for visitors in Pakistan (browser time zone Asia/Karachi, or Urdu as the language), US dollars elsewhere. */
EV.inPakistan=function(){try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';if(tz==='Asia/Karachi')return true;}catch(e){}
  var l=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'']);for(var i=0;i<l.length;i++)if(/^ur\b/i.test(l[i]||''))return true;return false;};
/* Prices are in US dollars for everyone by default. The student picks dollars or rupees themselves; the choice is remembered on this device. */
EV.paintPrices=function(pk){if(pk===undefined){try{pk=localStorage.getItem('ev_cur')==='pkr';}catch(e){pk=false;}}else{pk=pk===true;try{localStorage.setItem('ev_cur',pk?'pkr':'usd');}catch(e){}}$$('[data-pkr]').forEach(function(e){e.textContent=pk?e.dataset.pkr:e.dataset.usd;});var c=$('#plansCur');if(c)c.textContent=pk?'Prices in Pakistani rupees':'Prices in US dollars';
  $$('[data-cur]').forEach(function(b){b.classList.toggle('on',(b.dataset.cur==='pkr')===pk);});};
/* Print something on clean white paper: builds a print-only sheet, opens the print window, then removes it.
   parts = [{h: heading or '', html: content}] */
/* the EduVerse cover: the first page of everything that is printed or saved as a PDF */
EV.coverHTML=function(c){c=c||{};var t=String(c.title||'').split('\n');
  return '<div class="psCover"><div class="pcTop"><span class="pcLib">EduVerse Study Library</span><span class="pcLogo"><img src="assets/eduverse-logo.png" alt=""><i>EduVerse</i></span><span class="pcTag"><b>'+esc(c.label||'Study notes')+'</b></span></div>'+
    '<div class="pcBand"><h1>'+t.map(esc).join('<br>')+'</h1>'+(c.l1?'<p>'+esc(c.l1)+'</p>':'')+(c.l2?'<p>'+esc(c.l2)+'</p>':'')+(c.detail?'<p class="pcGold">'+esc(c.detail)+'</p>':'')+'</div>'+
    '<div class="pcFoot"><span>Original EduVerse revision notes</span><span>Not an official examination board publication</span></div></div>';};
EV.printSheet=function(title,sub,parts,cover){
  var old=$('#printSheet');if(old)old.remove();
  var s=document.createElement('div');s.id='printSheet';
  s.innerHTML=EV.coverHTML(cover||{title:title,l1:sub})+'<header class="psHead"><img src="assets/eduverse-logo.png" alt=""><div><h1>'+esc(title)+'</h1><p>'+esc(sub||'')+'</p></div></header>'+
    parts.map(function(p){return '<section class="psPart">'+(p.h?'<h2>'+esc(p.h)+'</h2>':'')+p.html+'</section>';}).join('')+
    '<footer class="psFoot">EduVerse · original revision notes · not an official examination board publication</footer>';
  document.body.appendChild(s);document.body.classList.add('printing');
  function done(){document.body.classList.remove('printing');var x=$('#printSheet');if(x)x.remove();window.removeEventListener('afterprint',done);}
  window.addEventListener('afterprint',done);
  setTimeout(function(){try{window.print();}catch(e){done();EV.toast('Printing is not available in this browser.');}},60);
};
/* the table for a subject's formula sheet */
EV.formulaHTML=function(o){var F=(window.EV_FORMULAS||{})[o.ref];if(!F)return '';
  return F.map(function(g){return '<div class="fsGroup"><h4>'+esc(g.h)+'</h4><table class="fsTable"><tbody>'+g.r.map(function(r){return '<tr><th scope="row">'+r[0]+'</th><td>'+r[1]+'</td></tr>';}).join('')+'</tbody></table></div>';}).join('');};
/* A small pop-up for extra details. Closes with the X, the Close button, Escape or a click outside. */
EV.info=function(title,html){
  var m=$('#infoPop'),from=document.activeElement;
  if(!m){m=document.createElement('div');m.className='modal';m.id='infoPop';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','infoT');document.body.appendChild(m);
    m.addEventListener('click',function(e){if(e.target===m||e.target.closest('[data-close]'))EV.closeInfo();});}
  m.innerHTML='<div class="modalBox infoBox"><button class="x" type="button" data-close aria-label="Close">×</button><h2 id="infoT">'+title+'</h2>'+html+'<div class="row"><button class="btn gold" type="button" data-close>Close</button></div></div>';
  m.hidden=false;EV.infoFrom=from;m.querySelector('.x').focus();
};
EV.closeInfo=function(){var m=$('#infoPop');if(m&&!m.hidden){m.hidden=true;if(EV.infoFrom&&EV.infoFrom.focus)EV.infoFrom.focus();}};
EV.openPlans=function(){EV.paintPrices();var m=$('#plans');m.hidden=false;var x=m.querySelector('.x');if(x)x.focus();};
$('#plans').addEventListener('click',function(e){if(e.target.id==='plans')e.currentTarget.hidden=true;});

/* Side sheet */
var SHEET={turns:[],log:null,ctx:null};
EV.SHEET=SHEET;
function sheetInit(){SHEET.log=$('#slog');SHEET.log.innerHTML='';EV.kBubble(SHEET.log,'a','<p>Hi! I can see what you\'re studying. Ask me anything about it.</p>');}
EV.openSheet=function(q,extra){
  if(EV.route.name==='knovo'&&EV.wsConv){if(q)EV.kSend(EV.wsConv,q);return;}
  var c=EV.ctx();if(extra)c.extra=extra;
  if(!SHEET.busy&&(!SHEET.ctx||SHEET.ctx.label!==c.label)){SHEET.turns=[];sheetInit();}
  SHEET.ctx=c;EV.paintCtx();
  var sh=$('#sheet');sh.classList.add('open');$('#scrim').classList.add('on');sh.setAttribute('aria-hidden','false');$('#dock').setAttribute('aria-expanded','true');
  if(q)EV.kSend(SHEET,q);
  setTimeout(function(){$('#sq').focus({preventScroll:true});},350);
};
EV.closeSheet=function(){var sh=$('#sheet');sh.classList.remove('open');$('#scrim').classList.remove('on');sh.setAttribute('aria-hidden','true');$('#dock').setAttribute('aria-expanded','false');};
EV.askKnovo=function(q,extra){EV.openSheet(q,extra);};
$('#dock').addEventListener('click',function(){EV.openSheet();});
$('#scrim').addEventListener('click',EV.closeSheet);
$('#sheetX').addEventListener('click',EV.closeSheet);
function autoGrow(ta){ta.style.height='auto';ta.style.height=Math.min(160,ta.scrollHeight)+'px';}
EV.autoGrow=autoGrow;
$('#sq').addEventListener('input',function(){autoGrow(this);});
$('#sq').addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#sform').requestSubmit();}});
$('#sform').addEventListener('submit',function(e){e.preventDefault();var i=$('#sq'),p=EV.kSend(SHEET,i.value);if(!p.keep)i.value='';autoGrow(i);});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){EV.closeSheet();$('#plans').hidden=true;EV.closeInfo();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();EV.openSheet();}
});
sheetInit();

/* The home hero (Earth, slideshow, floating cards) lives in hero.js, which defines EV.mountHero. */

/* ---------------- Boot ---------------- */
EV.syncProfile();EV.paintXP();EV.paintCart();
EV.boot=function(){
  EV.load().then(function(){
    EV.syncFromLive();touchStreak();EV.ready=true;EV.syncToLive();EV.paintXP();
    /* confirm the session with Supabase (renewing it if needed), then check owner / Pro */
    LV.getSession().then(function(sess){
      if(!sess){if(ST.profile){ST.profile=null;EV.paintProfile();EV.render();}return;}
      EV.streakReset();
      LV.checkOwner().then(function(){EV.paintProfile();if(/^(subject|knovo|papers|paperSubj|admin)$/.test(EV.route.name))EV.render();EV.refreshPlan();});
      /* a suspended account is signed out wherever it is still open */
      LV.accountState().then(function(st){if(st&&st.banned){EV.banMsg=LV.banText(st.reason);LV.signOut();ST.profile=null;EV.save();EV.paintProfile();EV.render();}});
      LV.loadWorkshops().then(function(w){EV.paintBell();if(w.length&&EV.route.name==='subject')EV.render();});
      LV.loadPartner().then(function(p){if(p.length){if(EV.paintDrawer)EV.paintDrawer();if(EV.route.name==='partner')EV.render();}});
      LV.loadPaperAccess().then(function(p){if(p.length&&/^(papers|paperSubj|subject)$/.test(EV.route.name))EV.render();});
      var eu=LV.user();if(eu&&eu.role==='teacher')LV.educatorStatus().then(function(){EV.paintEdu(true);LV.educatorSeen();if(EV.route.name==='educator')EV.render();}).catch(function(){});
    });
    var sp=$('#subjPick');
    EV.LEVELS.forEach(function(L){var g=document.createElement('optgroup');g.label=L.title.replace(/<[^>]+>/g,'');L.subjects.filter(function(o){return !o.soon}).forEach(function(o){var op=document.createElement('option');op.value=o.ref;op.textContent=o.s.icon+' '+o.s.name+' '+o.s.code;g.appendChild(op);});if(g.children.length)sp.appendChild(g);});
    sp.addEventListener('change',function(){var o=EV.BYREF[this.value];if(o)EV.go('overview-'+o.slug);});
    EV.paintProfile();EV.render();if(EV.paintBell)EV.paintBell();
  }).catch(function(err){if(window.console)console.error(err);$('#view').innerHTML='<div class="in page"><div class="empty"><b>The study library could not load.</b><span>Check your connection and reload the page.</span></div></div>';});
};
EV.paintProfile=function(){var b=$('#signBtn');if(!b)return;if(ST.profile){b.className='avatar';b.textContent=(ST.profile.name||'S').trim().charAt(0).toUpperCase();b.title='Signed in as '+ST.profile.name+(ST.profile.email?' ('+ST.profile.email+')':'');}else{b.className='btn gold sm';b.textContent='Sign in';b.removeAttribute('title');}};
/* keep in step with the old site open in another tab */
window.addEventListener('storage',function(e){
  if(!EV.ready)return;
  if(e.key==='ev_state_v1'){EV.syncFromLive();EV.paintXP();if(EV.paintBell)EV.paintBell();}
  if(e.key==='ev_auth_token'||e.key==='ev_auth_user'){EV.syncProfile();EV.paintProfile();EV.render();}
});
LV.onXP=function(){EV.paintXP();if(EV.route&&EV.route.name==='ranks')EV.render();};
})();
