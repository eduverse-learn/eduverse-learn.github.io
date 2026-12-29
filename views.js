/* EduVerse new design — views part 1: home, subjects, level, subject hub (all tabs), topic engine */
(function(){
"use strict";
var EV=window.EV,$=EV.$,$$=EV.$$,esc=EV.esc,ST=EV.ST,V=EV.views;
var QREG=EV.QREG={};

/* ---------- shared components ---------- */
function plainTitle(s){return String(s||'').replace(/<[^>]+>/g,'');}
EV.subjCard=function(o,extra){
  var s=o.s,fav=ST.favs.indexOf(o.ref)>=0;
  if(o.soon)return '<a class="subj" href="#level-'+o.level.slug+'"><span class="ic">'+s.icon+'</span><b>'+esc(s.name)+'</b><span>'+esc(s.fullName||'')+'</span><span class="pill">Coming soon</span></a>';
  var acc=EV.accuracy(o.ref);
  return '<a class="subj" href="#overview-'+o.slug+'"><button class="fav'+(fav?' on':'')+'" type="button" data-fav="'+o.ref+'" aria-label="'+(fav?'Remove from':'Add to')+' favourites" aria-pressed="'+fav+'">'+(fav?'♥':'♡')+'</button><span class="ic">'+s.icon+'</span><b>'+esc(s.name)+' <span class="code muted">'+esc(s.code)+'</span></b><span>'+esc(s.board)+(acc?' · '+acc.pct+'% accuracy':'')+'</span>'+(extra?'<p>'+esc(extra)+'</p>':'')+'</a>';
};
function pdfLabel(f){var m=String(f).match(/^resources\/[A-Za-z]+_(OLevel|IGCSE|Shared)(?:_(\d{4}))?\//);if(!m)return '';return m[1]==='Shared'?'Shared folder':(m[1]==='OLevel'?'O Level':'IGCSE')+(m[2]?' '+m[2]:'');}
/* A paid file shown to someone without a plan: the name and what it is, but no way to open it. */
EV.pdfLockRow=function(it,photo){
  return '<div class="pdf lock"><div class="ico'+(photo?' ph':'')+'" aria-hidden="true">'+(photo?'<img src="'+esc(photo)+'" alt="" loading="lazy">':'🔒')+'</div><div><b>'+esc(it.t)+'</b><span>'+esc(it.d||'')+'</span></div><div class="acts"><span class="pill gold">Plan holders</span></div></div>';
};
/* Free topic practice sets (7-8 exam-style questions per topic and paper), written by EduVerse. data/topical-added.js */
EV.chapN=function(o){return o.papersN?o.papersN.length:EV.notesOf(o).length;};
EV.topicSets=function(o,i){return ((window.EV_TOPICAL||{})[o.ref]||[]).filter(function(s){return i==null||s.i===i;});};
EV.topicPracticeRow=function(o,i){
  var L=EV.topicSets(o,i);if(!L.length)return '';
  return '<div class="tpRow"><b>📝 Practise this topic (free):</b> '+L.map(function(s){return '<a class="btn sm" href="'+EV.pdfView(s.f)+'" target="_blank" rel="noopener" title="'+esc(s.q+' questions · '+s.marks+' marks')+'">'+esc(s.paper+(s.ptype?' · '+s.ptype.replace(/ \(.*\)$/,''):''))+'</a>';}).join(' ')+'</div>';};
EV.topicLib=function(o){
  var L=EV.topicSets(o);if(!L.length)return '';
  var byP={};L.forEach(function(s){(byP[s.paper]=byP[s.paper]||[]).push(s);});
  var papers=Object.keys(byP).sort(function(a,b){return String(a).localeCompare(String(b),undefined,{numeric:true});});
  function pt(s){return String(s.ptype||'').replace(/ \(.*\)$/,'');}
  return '<div class="libGroup" style="margin-top:22px"><p class="small muted" style="margin:0 0 6px">Free short sets written by EduVerse: 7 to 8 questions from easy to hard, mark scheme on the last page. Pick a paper, then a topic.</p>'+
    papers.map(function(p){var S=byP[p].slice().sort(function(a,b){return a.i-b.i;});var kinds={};S.forEach(function(s){var k=pt(s);if(k)kinds[k]=(kinds[k]||0)+1;});var top=Object.keys(kinds).sort(function(a,b){return kinds[b]-kinds[a];})[0]||'';
      return '<h3 style="margin-top:18px">'+esc(p)+(top?' <span class="small muted" style="font-weight:500">· '+esc(top)+'</span>':'')+' <span class="pill">'+S.length+'</span></h3><div class="tpList">'+
        S.map(function(s){return '<div class="tpUnit"><b>'+esc(s.topic)+'</b><span class="tpChips"><a class="tpChip" href="'+EV.pdfView(s.f)+'" target="_blank" rel="noopener" title="'+esc(s.paper+' · '+s.ptype+' — '+s.q+' questions · '+s.marks+' marks · about '+s.time)+'">Open · '+s.marks+' marks</a></span></div>';}).join('')+'</div>';}).join('')+'</div>';};
EV.pdfRow=function(it){var lb=pdfLabel(it.f);
  return '<div class="pdf"><div class="ico">PDF</div><div><b>'+esc(it.t)+(lb?' <span class="pill" style="vertical-align:middle">'+esc(lb)+'</span>':'')+'</b><span>'+esc(it.d||'')+'</span></div><div class="acts">'+(it.ms?'<button class="btn sm gold" type="button" data-pair="'+esc(it.f)+'|'+esc(it.ms)+'" data-pt="'+esc(it.t)+'" title="Question paper and mark scheme next to each other">Paper + mark scheme</button>':'')+(EV.imock&&EV.imock.has(it.f)?'<button class="btn sm" type="button" data-imopen="'+esc(it.f)+'" title="Sit this paper on screen against the clock. Multiple choice is marked for you.">⏱ Sit timed on screen</button>':'')+(it.ms&&/^mocks\//.test(it.f)&&!/mocks\/art\d/.test(it.f)?'<button class="btn sm" type="button" data-ws="'+esc(it.f)+'" data-wst="'+esc(it.t)+'" data-wsms="'+esc(it.ms)+'" data-wstab="chk" title="Marks your answers against this paper\'s own mark scheme. Type them or add a photo or PDF.">✔ Check my answers</button>':'')+'<button class="btn sm teal" type="button" data-ws="'+esc(it.f)+'" data-wst="'+esc(it.t)+'"'+(it.ms?' data-wsms="'+esc(it.ms)+'"':'')+' title="Open beside Knovo, a calculator and a working sheet'+(it.ms?'; the mark scheme is one tab away':'')+'">'+(it.ms?'Attempt in workspace':'Workspace')+'</button>'+(EVLive.isPaidPath(it.f)?'<button class="btn sm gold" type="button" data-paid="'+esc(it.f)+'">Open</button><button class="btn sm" type="button" data-paid="'+esc(it.f)+'" data-dl="1">Download</button>':'<a class="btn sm gold" href="'+EV.pdfView(it.f)+'" target="_blank" rel="noopener">Open</a><a class="btn sm" href="'+EV.pdfRaw(it.f)+'" target="_blank" rel="noopener">Download</a><button class="btn sm" type="button" data-off="'+esc(it.f)+'" data-offt="'+esc(it.t)+'" title="Save this PDF on your device to read without internet">⬇ Offline</button>')+'</div></div>';
};
var DIFF={0:'Easy',1:'Medium',2:'Hard'};
EV.qCard=function(q,n){
  QREG[q.id]=q;
  var last=EV.lastResult(q.id);
  var h='<article class="q'+(last===true?' got':last===false?' miss':'')+'" data-q="'+esc(q.id)+'"><div class="qh">';
  h+='<span class="pill gold">'+esc(q.kind||'Question')+(n?' '+n:'')+'</span>';
  if(q.marks)h+='<span class="pill">'+q.marks+' marks</span>';
  if(q.diff!=null&&DIFF[q.diff])h+='<span class="pill">'+DIFF[q.diff]+'</span>';
  if(q.t)h+='<span class="small muted">'+esc(q.t)+'</span>';
  if(last!==null)h+='<span class="pill '+(last?'ok':'bad')+'" style="margin-left:auto">'+(last?'Got it last time':'Missed last time')+'</span>';
  h+='</div><div class="qt">'+esc(q.q)+'</div>';
  h+='<div class="reveal" hidden>';
  if(q.steps&&q.steps.length)h+='<ol class="steps">'+q.steps.map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>';
  if(q.a)h+='<div class="ans"><b>Answer:</b> '+esc(q.a)+'</div>';
  if(q.ms&&q.ms.length)h+='<ul class="ms"><b>Mark scheme</b>'+q.ms.map(function(m){return '<li>'+esc(m)+'</li>';}).join('')+'</ul>';
  h+='</div><div class="row"><button class="btn sm" type="button" data-reveal>'+(q.steps&&q.steps.length?'Show worked solution':'Show answer')+'</button><button class="btn sm ok" type="button" data-got>✓ I got it</button><button class="btn sm bad" type="button" data-miss>✗ I missed it</button><button class="btn sm teal" type="button" data-qask>Ask Knovo</button></div></article>';
  return h;
};
/* Flashcard deck. cards: [{q,a,key}] */
EV.deck=function(host,cards,title,onRev){
  if(!cards.length){host.innerHTML='<div class="empty"><b>No flashcards here yet</b><span>Cards for this subject are being prepared.</span></div>';return;}
  var order=cards.map(function(_,i){return i}),i=0,res={};
  function draw(){
    var c=cards[order[i]];var lv=(ST.cards[c.key]||{}).lv||0;
    var T=c.d?EV.TIERS[c.d-1]:null,cmb=ST.combo||0;
    host.innerHTML='<div class="deckWrap"><div class="row" style="justify-content:space-between;width:min(560px,100%)"><span class="pill gold">'+esc(title||'Flashcards')+'</span><span class="small muted">'+(cmb>=3?'<b class="combo">🔥 x'+cmb+'</b> · ':'')+'Card '+(i+1)+' of '+cards.length+(EV.cardKnown(c.key)?' · mastered ✓':' · level '+lv+'/4')+'</span></div>'+
    '<div class="fcard'+(T?' t'+T.d:'')+'" tabindex="0" role="button" aria-label="Flashcard. Press to flip"><div class="inr"><div class="side front"><small>'+(T?'<span class="tierTag">'+T.ic+' '+esc(T.name)+'</span>'+(c.tp?' · '+esc(c.tp):''):'Question')+'</small><p>'+esc(c.q)+'</p><small style="margin-top:8px">Tap to flip</small></div><div class="side back"><small>Answer</small><p>'+esc(c.a)+'</p></div></div></div>'+
    '<div class="deckCtl"><button class="btn sm" type="button" data-d="prev" '+(i?'':'disabled')+'>← Back</button><button class="btn bad" type="button" data-d="again">Again</button><button class="btn ok" type="button" data-d="good">Got it</button><button class="btn sm" type="button" data-d="shuffle">Shuffle</button></div>'+
    '<div class="dots">'+order.slice(0,80).map(function(k,j){return '<i class="'+(j===i?'cur':res[k]==='ok'?'ok':res[k]==='ag'?'ag':'')+'"></i>';}).join('')+'</div></div>';
    var fc=host.querySelector('.fcard');
    fc.addEventListener('click',function(){fc.classList.toggle('on')});
    fc.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();fc.classList.toggle('on');}});
  }
  host.onclick=function(e){var b=e.target.closest('[data-d]');if(!b)return;var d=b.dataset.d,c=cards[order[i]];
    if(d==='prev'&&i>0){i--;draw();return;}
    if(d==='shuffle'){order.sort(function(){return Math.random()-.5});i=0;res={};draw();EV.toast('Deck shuffled');return;}
    if(d==='again'||d==='good'){EV.reviewCard(c.key,d==='good');res[order[i]]=d==='good'?'ok':'ag';if(onRev)onRev(c);if(i<cards.length-1)i++;else{var okn=Object.keys(res).filter(function(k){return res[k]==='ok'}).length;EV.toast('Deck finished · '+okn+' of '+cards.length+' known'+(okn===cards.length&&cards.length>=10?' · flawless 🧊':''));i=0;}draw();}
  };
  draw();
};
/* question interactions (delegated on #view and the topic view) */
document.addEventListener('click',function(e){
  var card=e.target.closest('article.q');if(!card)return;var q=QREG[card.dataset.q];if(!q)return;
  if(e.target.closest('[data-reveal]')){var r=card.querySelector('.reveal');r.hidden=!r.hidden;e.target.closest('[data-reveal]').textContent=r.hidden?(q.steps&&q.steps.length?'Show worked solution':'Show answer'):'Hide solution';return;}
  if(e.target.closest('[data-got]')||e.target.closest('[data-miss]')){var ok=!!e.target.closest('[data-got]');EV.attempt(q,ok);card.classList.remove('got','miss');card.classList.add(ok?'got':'miss');card.querySelector('.reveal').hidden=false;return;}
  if(e.target.closest('[data-qask]')){EV.askKnovo('Help me with this question. Explain the method step by step, then check my understanding:\n\n'+q.q,'Question: '+q.q+(q.a?' | Model answer: '+q.a:''));}
});
document.addEventListener('click',function(e){var f=e.target.closest('[data-fav]');if(!f)return;e.preventDefault();e.stopPropagation();var on=EV.toggleFav(f.dataset.fav);f.classList.toggle('on',on);f.textContent=on?'♥':'♡';f.setAttribute('aria-pressed',on);EV.toast(on?'❤️ Liked. Find it in the ☰ menu':'Removed from liked subjects');},true);

EV.greeting=function(){return greeting();};
function greeting(){var h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening';}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}

/* ---------- daily quiz: 3 questions from 2 different subjects, same set all day ---------- */
EV.dailyQuiz=function(){
  var subs=EV.SUBJ.filter(function(o){return !o.soon&&((o.s.solved||[]).length+(o.s.practice||[]).length)>0});
  var seed=hash(EV.today());
  var a=subs[seed%subs.length],b=subs[(seed>>>8)%subs.length];if(a===b)b=subs[(subs.indexOf(a)+7)%subs.length];
  function pick(o,k,salt){var qs=EV.allQuestions(o).filter(function(q){return q.kind!=='Topic'});var out=[];for(var j=0;j<k&&qs.length;j++){out.push(qs.splice((seed>>>salt)%qs.length,1)[0]);salt+=3;}return out;}
  return pick(a,2,3).concat(pick(b,1,11));
};

/* =================== HOME =================== */
V.home=function(el){
  var subjN=EV.SUBJ.filter(function(o){return !o.soon}).length,pdfN=0,cardN=0;
  EV.SUBJ.forEach(function(o){pdfN+=EV.pdfCount(o);cardN+=(o.s.flash||[]).length;});
  if(EV.BYREF['olevel/math4024'].db)EV.BYREF['olevel/math4024'].db.chapters.forEach(function(c){c.topics.forEach(function(t){cardN+=(t.cards||[]).length;});});
  var qN=0,notesN=0;EV.SUBJ.forEach(function(o){if(o.soon)return;qN+=EV.allQuestions(o).length;notesN+=EV.chapN(o);});
  var st={subjN:subjN,pdfN:pdfN,cardN:cardN,notesN:notesN,qN:qN};
  var h=EV.heroHTML(st)+EV.tickerHTML(st)+EV.statsHTML(st);

  h+='<div class="in"><section class="sect"><span class="eyebrow">Step 1 · <b>Choose your qualification</b></span><h2>Pick your qualification, then your subject.</h2><p class="sub">Each shelf holds the subjects for that qualification, with their paper patterns, notes and PDF libraries. Cambridge and Edexcel are ready now; IELTS, SAT and ACT are coming soon.</p><div class="quals" id="worlds">';
  EV.LEVELS.forEach(function(L){h+=EV.qualCard(L);});
  h+='</div></section>';

  var quiz=EV.dailyQuiz();
  h+='<section class="sect"><span class="eyebrow">Step 2 · <b>Today</b></span><h2>Ten minutes a day keeps the syllabus small.</h2><div class="bento">'+
    '<div class="cell quizCell"><div class="hd"><h3>Daily quiz</h3><span class="pill gold" id="qCount">1 of '+quiz.length+'</span></div><p class="small muted" style="margin-top:-8px">3 questions from 2 different subjects, drawn from every subject on EduVerse.</p><div class="qstack" id="qstack">'+
    quiz.map(function(q,i){var o=EV.BYREF[q.ref];QREG[q.id]=q;return '<div class="qc" data-pos="'+Math.min(i,2)+'" data-qi="'+i+'" tabindex="'+(i?-1:0)+'" role="button" aria-label="Question '+(i+1)+'. Press to flip"><div class="fc"><span class="pill gold" style="width:max-content">'+o.s.icon+' '+esc(o.s.name)+' <span class="code">'+esc(o.s.code)+'</span></span><p>'+esc(q.q)+'</p><div class="foot"><span>Tap to flip</span><span>'+esc(q.kind)+'</span></div></div><div class="bc"><span class="pill gold" style="width:max-content">Answer</span>'+(q.steps.length?'<ol class="small" style="margin:0;padding-left:18px">'+q.steps.map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>':'')+'<p><b>'+esc(q.a)+'</b></p></div></div>';}).join('')+
    '</div><div class="quizCtl"><button type="button" id="qGot">✓ I got it</button><button type="button" id="qMiss">✗ Missed it</button><button type="button" class="k" id="qWhy">Ask Knovo why</button></div></div>'+
    '<div class="cell"><div class="hd"><h3>Streak</h3><span class="pill gold">streaks keep you going</span></div><div class="big">'+ST.streak.count+' <small>day'+(ST.streak.count===1?'':'s')+'</small></div><p class="bestStreak" id="bestStreak">🏅 Best streak: <b>'+EV.bestStreak()+' day'+(EV.bestStreak()===1?'':'s')+'</b></p>'+(EV.streakMiss()?'<p class="streakMiss" id="streakMiss">'+esc(EV.streakMiss())+'</p>':'')+'<div class="week" id="week"></div></div>'+
    '<div class="cell"><div class="hd"><h3>Daily goal</h3><a class="small muted" href="#dashboard">Change</a></div><div class="big">'+Math.min(ST.today.d===EV.today()?ST.today.q:0,999)+'<small> / '+ST.goal+' questions</small></div><div class="bar"><i style="width:'+Math.min(100,Math.round(100*(ST.today.d===EV.today()?ST.today.q:0)/ST.goal))+'%"></i></div></div>'+
    '<div class="cell"><div class="hd"><h3>Exam countdown</h3></div><div class="count"><div><b id="cD">0</b><span>days</span></div><div><b id="cH">0</b><span>hours</span></div><div><b id="cM">0</b><span>mins</span></div></div><label class="field" for="exDate">Your first paper<input type="date" id="exDate" value="'+esc(ST.exam._global||'')+'"></label></div>'+
    '<div class="cell"><div class="hd"><h3>Focus session</h3><span class="tag">Set any time</span></div><div class="timer"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#12171d" stroke-width="8"/><circle id="tArc" cx="50" cy="50" r="44" fill="none" stroke="#f0b429" stroke-width="8" stroke-linecap="round" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><b id="tTxt">25:00</b></div><div class="btns"><button class="btn gold sm" type="button" id="tGo">Start focus</button><button class="btn sm" type="button" id="tReset">Reset</button></div></div><div class="tSet"><label for="tHr">Hours<input class="inp" id="tHr" type="number" inputmode="numeric" min="0" max="23" step="1"></label><label for="tMin">Minutes<input class="inp" id="tMin" type="number" inputmode="numeric" min="0" max="999" step="1"></label><label for="tSec">Seconds<input class="inp" id="tSec" type="number" inputmode="numeric" min="0" max="59" step="1"></label><label class="tSnd" for="tSnd"><input type="checkbox" id="tSnd"> Sound</label></div></div>'+
    '</div></section>';


  h+='<section class="sect"><span class="eyebrow">Meet <b class="k">Knovo</b></span><div class="kshow"><div class="orbWrap" aria-hidden="true"><div class="orbit3d"><span class="o2"></span><span class="o1"></span><img src="assets/knovo-logo-sm.png" alt=""></div></div><div>'+
    '<h2 class="h2" style="margin-top:0">A tutor that knows <em>which page you\'re on.</em></h2><p class="sub">Open Knovo from any note, question or mock. It already knows the subject and topic and reads the EduVerse notes for it, so you can just ask "why?"</p>'+
    '<div class="kfeat"><div><b>Mark my answer</b><span>Paste an answer and get marks point by point against mark-scheme style criteria.</span></div><div><b>Scan a question</b><span>Photograph a question and get a worked solution.</span></div><div><b>Live Lessons</b><span>A guided lesson that checks you understood each part.</span></div><div><b>Chat to flashcards</b><span>Turn any explanation into a flashcard deck in one tap.</span></div></div>'+
    '<div class="row" style="margin-top:20px"><a class="btn teal" href="#knovo">Open the Knovo workspace →</a><button class="btn ghost" type="button" data-plans>See Knovo plans</button></div></div></div></section>';

  h+='<section class="sect"><span class="eyebrow">Questions students ask</span><h2>Frequently asked questions</h2><div class="faq">'+EV.D.extra.faq.map(function(f){return '<details><summary>'+esc(f.q)+'</summary><p>'+esc(f.a)+'</p></details>';}).join('')+'</div></section>';

  /* Contact EduVerse: messages go to the fixed EduVerse inbox through formsubmit.co */
  var me=ST.profile||{};
  h+='<section class="sect" id="contact"><span class="eyebrow">Contact us</span><h2>Contact EduVerse</h2><p class="sub">A short note is enough. Support, partnership ideas, resource reports and subject requests all land in the same inbox.</p>'+
  '<div class="contactWrap"><div class="cCards">'+
    '<div class="cCard"><span class="ci">✉️</span><div><b>Direct email</b><p>educationalverse2027@gmail.com</p><a href="mailto:educationalverse2027@gmail.com?subject=EduVerse%20website%20enquiry">Write to us →</a></div></div>'+
    '<div class="cCard"><span class="ci">📸</span><div><b>Instagram</b><p>Sneak peeks, study tips, new resources and behind-the-scenes updates.</p><a href="https://www.instagram.com/eduverse.27" target="_blank" rel="noopener">Follow @eduverse.27 →</a></div></div>'+
    '<div class="cCard"><span class="ci">?</span><div><b>Check the FAQ first</b><p>Pricing, boards and syllabus years are answered above.</p><button class="lnk" type="button" id="toFaq">Read the FAQ →</button></div></div>'+
  '</div>'+
  '<form class="cForm" id="cForm" novalidate><div class="cHead"><span class="ci">✦</span><div><b style="font-size:1.15rem">Send a quick message</b><div class="small muted">Usually takes less than a minute.</div></div></div>'+
    '<input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">'+
    '<div class="grid g2" style="gap:12px"><label class="field" for="cName">Your name<input class="inp" id="cName" name="Name" maxlength="60" autocomplete="name" required placeholder="How should we address you?" value="'+esc(me.name||'')+'"></label>'+
    '<label class="field" for="cEmail">Your email<input class="inp" id="cEmail" name="Email" type="email" maxlength="120" autocomplete="email" required placeholder="So we can reply" value="'+esc(me.email||'')+'"></label></div>'+
    '<label class="field" for="cType">What is this about?<select class="inp" id="cType" name="Enquiry type"><option>General support</option><option>Partnership or author enquiry</option><option>Report a resource or website problem</option><option>Suggest a subject or resource</option></select></label>'+
    '<label class="field" for="cMsg">Message<textarea class="inp" id="cMsg" name="Message" maxlength="700" required placeholder="For a report, include the subject and what needs fixing. For a partnership, tell us what you would like to offer."></textarea></label>'+
    '<div class="cFixed"><span>Sends to <b>educationalverse2027@gmail.com</b></span><span>🔒 Recipient fixed</span></div>'+
    '<button class="btn gold" type="submit" id="cSend">Send to EduVerse Support →</button><p class="small" id="cStatus" role="status" aria-live="polite" style="margin:0"></p>'+
    '<a class="small muted" id="cMail" href="mailto:educationalverse2027@gmail.com?subject=EduVerse%20website%20enquiry">Or open your email app</a></form></div></section></div>';
  el.innerHTML=h;

  /* contact form */
  $('#toFaq').addEventListener('click',function(){var f=$('.faq');if(f)f.scrollIntoView({behavior:EV.reduce?'auto':'smooth',block:'start'});});
  $('#cForm').addEventListener('submit',function(e){e.preventDefault();
    var f=e.currentTarget,st=$('#cStatus'),btn=$('#cSend');
    var name=$('#cName').value.trim(),email=$('#cEmail').value.trim(),type=$('#cType').value,msg=$('#cMsg').value.trim();
    if(f._honey.value)return;
    if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!msg){st.textContent='Please fill in your name, a valid email and your message.';st.style.color='var(--warn)';return;}
    $('#cMail').href='mailto:educationalverse2027@gmail.com?subject='+encodeURIComponent('EduVerse · '+type)+'&body='+encodeURIComponent('Name: '+name+'\nEmail: '+email+'\nType: '+type+'\n\n'+msg);
    var data=new FormData();data.append('Name',name);data.append('Email',email);data.append('Enquiry type',type);data.append('Message',msg);
    data.append('_subject','EduVerse · '+type+' · '+name);data.append('_template','table');data.append('_captcha','false');data.append('Page',location.href);
    btn.disabled=true;btn.textContent='Sending…';st.style.color='';st.textContent='Sending securely to EduVerse Support…';
    if(window.EVLive&&EVLive.contactNote)EVLive.contactNote(name,email,type,msg); /* a copy for the owner's inbox on the owner site */
    var ctrl=new AbortController(),tm=setTimeout(function(){ctrl.abort();},15000);
    fetch('https://formsubmit.co/ajax/educationalverse2027@gmail.com',{method:'POST',body:data,headers:{Accept:'application/json'},signal:ctrl.signal})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok)throw new Error(j.message||'failed');return j;});})
      .then(function(){st.style.color='var(--teal)';st.textContent='Thanks! Your message has been sent to EduVerse Support.';$('#cMsg').value='';})
      .catch(function(){st.style.color='var(--warn)';st.textContent='We could not send this automatically. Use "Or open your email app" below; your message is ready there.';})
      .then(function(){clearTimeout(tm);btn.disabled=false;btn.textContent='Send to EduVerse Support →';});
  });

  /* hero */
  var stop=EV.mountHero($('#hero2'),st);
  $('#heroAsk').addEventListener('submit',function(e){e.preventDefault();var i=$('#heroQ');EV.askKnovo(i.value||i.placeholder.replace('Ask Knovo: ',''));i.value='';});
  if(EV.fine&&!EV.reduce)$$('.qual').forEach(function(c){c.addEventListener('mousemove',function(e){var r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform='rotateY('+(x*6)+'deg) rotateX('+(-y*5)+'deg) translateY(-3px)';});c.addEventListener('mouseleave',function(){c.style.transform='';});});
  /* week dots */
  var wk=$('#week'),days=['S','M','T','W','T','F','S'],now=new Date();var wh='';
  for(var k=6;k>=0;k--){var d=new Date(now);d.setDate(now.getDate()-k);var ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');wh+='<span class="'+(ST.streak.days.indexOf(ds)>=0?'on':'')+'">'+days[d.getDay()]+'</span>';}
  wk.innerHTML=wh;
  /* quiz */
  var cards=$$('.qc'),qi=0;
  function layout(){cards.forEach(function(c,i){var p=i-qi;c.dataset.pos=p<0?'gone':String(Math.min(p,2));c.tabIndex=p===0?0:-1;});$('#qCount').textContent=Math.min(qi+1,cards.length)+' of '+cards.length;}
  cards.forEach(function(c,i){function f(){if(i===qi)c.classList.toggle('flipped');}c.addEventListener('click',f);c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();f();}});});
  function mark(ok){var q=quiz[qi];if(!q)return;EV.attempt(q,ok);if(qi<cards.length-1){qi++;layout();}else{qi=0;cards.forEach(function(c){c.classList.remove('flipped')});layout();EV.toast('Daily quiz done. Come back tomorrow for a new set.');}}
  $('#qGot').addEventListener('click',function(){mark(true)});$('#qMiss').addEventListener('click',function(){mark(false)});
  $('#qWhy').addEventListener('click',function(){var q=quiz[qi];var o=EV.BYREF[q.ref];EV.askKnovo('Explain how to answer this '+o.s.name+' question and why the answer is correct:\n\n'+q.q,'Question: '+q.q+' | Model answer: '+q.a);});
  layout();
  /* countdown */
  function tick(){var v=$('#exDate');if(!v)return;var t=v.value?new Date(v.value+'T09:00:00'):null,df=t?t-new Date():0;if(df<0)df=0;$('#cD').textContent=Math.floor(df/864e5);$('#cH').textContent=Math.floor(df/36e5)%24;$('#cM').textContent=Math.floor(df/6e4)%60;}
  $('#exDate').addEventListener('change',function(){ST.exam._global=this.value;EV.save();tick();EV.toast('Exam date saved');});
  tick();var ci=setInterval(tick,30000);
  /* focus timer */
  var T=Math.max(1,Math.min(86399,Number(ST.focusSecs)||1500)),left=T,run=null,C=276.5,AC=null;
  EV.streakPop();
  $('#tHr').value=Math.floor(T/3600);$('#tMin').value=Math.floor(T%3600/60);$('#tSec').value=T%60;$('#tSnd').checked=ST.focusSound!==false;
  /* a soft four-note chime, made in the browser (no sound file) */
  function audio(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();}catch(e){AC=null;}}
  function chime(){if(ST.focusSound===false||!AC)return;try{[[523.25,0],[659.25,.22],[783.99,.44],[1046.5,.7]].forEach(function(n){var o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+n[1];o.type='sine';o.frequency.value=n[0];g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.22,t+.03);g.gain.exponentialRampToValueAtTime(0.0001,t+1.3);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+1.4);});}catch(e){}}
  function setT(){var hr=Math.max(0,Math.min(23,Math.floor(Number($('#tHr').value)||0))),m=Math.max(0,Math.min(999,Math.floor(Number($('#tMin').value)||0))),s=Math.max(0,Math.min(59,Math.floor(Number($('#tSec').value)||0)));
    T=Math.min(86399,hr*3600+m*60+s); /* 90 minutes becomes 1 hour 30 minutes; the most is 23:59:59 */
    $('#tHr').value=Math.floor(T/3600);$('#tMin').value=Math.floor(T%3600/60);$('#tSec').value=T%60;if(T>0){ST.focusSecs=T;EV.save();}clearInterval(run);run=null;left=T;$('#tGo').textContent='Start focus';draw();}
  $('#tHr').addEventListener('change',setT);$('#tMin').addEventListener('change',setT);$('#tSec').addEventListener('change',setT);
  $('#tSnd').addEventListener('change',function(){ST.focusSound=this.checked;EV.save();if(this.checked){audio();chime();}});
  function draw(){var hh=Math.floor(left/3600),m=Math.floor(left%3600/60),s=left%60,long=T>=3600;$('#tTxt').textContent=(long?hh+':':'')+(m<10?'0':'')+m+':'+(s<10?'0':'')+s;$('#tTxt').classList.toggle('long',long);$('#tArc').style.strokeDashoffset=String(T>0?C*(1-left/T):0);}
  $('#tGo').addEventListener('click',function(){if(T<1){EV.toast('Choose a time first: type the minutes or seconds.');return;}audio();if(run){clearInterval(run);run=null;this.textContent='Resume';return;}if(left<=0)left=T;this.textContent='Pause';run=setInterval(function(){if(!$('#tTxt')){clearInterval(run);run=null;return;}left--;if(left<=0){left=0;clearInterval(run);run=null;$('#tGo').textContent='Start again';ST.focusDone=(ST.focusDone||0)+1;EV.save();chime();EV.toast('🎉 Focus session complete. Take a short break.');}draw();},1000);});
  $('#tReset').addEventListener('click',function(){clearInterval(run);run=null;left=T;$('#tGo').textContent='Start focus';draw();});
  draw();
  EV.cleanup=function(){if(stop)stop();clearInterval(ci);clearInterval(run);};
};

/* Qualification card: a shelf of real syllabus codes instead of a decorative planet */
var SPINE={olevel:['#1d5fd0','#2f7ae5','#123e86','#3b8cf0','#1a4fa8','#5aa0ff','#0f3170'],alevel:['#c98a12','#f0b429','#a8700c','#e0a020','#ffc847','#8a5a06','#d99a1c'],alevel_edx:['#0f8f98','#2fe0cd','#0b6f77','#20b8aa','#5ef0de','#0a5960','#18a59a'],ielts:['#4a3f8f','#6a5cc0','#3a3070'],act:['#2c6b45','#3f8f5e','#245a3a'],sat:['#7a3328','#a3473a','#5e2a22']};
var QDESC={olevel:'Cambridge O Level and IGCSE. Shared folders cover both syllabus codes.',alevel:'Cambridge International AS & A Level, staged or linear routes.',alevel_edx:'Pearson Edexcel International A Level, unit by unit.'};
EV.qualCard=function(L){
  var m=L.meta,soon=L.subjects.every(function(o){return o.soon}),cols=SPINE[L.lk]||SPINE.olevel;
  var subs=L.subjects.filter(function(o){return !o.soon});
  var pdf=0,cards=0,notes=0;subs.forEach(function(o){pdf+=EV.pdfCount(o);cards+=(o.s.flash||[]).length;notes+=EV.notesOf(o).length;});
  var spines=soon?[0,1,2].map(function(k){return {code:'SOON',h:[78,94,70][k],c:cols[k%cols.length]};}):subs.slice(0,7).map(function(o,k){return {code:o.s.code.split(' / ').pop(),h:[92,108,84,116,98,88,104][k%7],c:cols[k%cols.length]};});
  var shelf='<div class="shelf" aria-hidden="true">'+spines.map(function(s,k){return '<span class="spine" style="--h:'+s.h+'px;--c:'+s.c+';--k:'+k+'"><b>'+esc(s.code)+'</b></span>';}).join('')+'</div>';
  var h='<a class="qual'+(soon?' soon':'')+'" href="#level-'+L.slug+'"><div class="qTop"><span class="pill gold">'+esc(m.pill)+'</span><span class="pill '+(soon?'':'ok')+'">'+(soon?'Coming soon':'Ready')+'</span></div>'+
    '<div class="qBody"><div class="qText"><h3>'+esc(m.short||plainTitle(L.title))+'</h3><p>'+esc(soon?(L.subjects[0].s.fullName||''):QDESC[L.lk]||'')+'</p></div>'+shelf+'</div>';
  if(soon)h+='<div class="qStats"><span>Resources in preparation</span></div><span class="go">Preview →</span>';
  else h+='<div class="qStats"><span><b>'+subs.length+'</b> subjects</span>'+(pdf?'<span><b>'+pdf+'</b> PDFs</span>':'<span><b>'+notes+'</b> notes chapters</span>')+'<span><b>'+cards+'</b> flashcards</span></div><div class="qIcons" aria-hidden="true">'+subs.slice(0,8).map(function(o){return '<span title="'+esc(o.s.name)+'">'+o.s.icon+'</span>';}).join('')+(subs.length>8?'<span class="more">+'+(subs.length-8)+'</span>':'')+'</div><span class="go">Open subjects →</span>';
  return h+'</a>';
};
V.qualifications=function(el,r){V.home(el,r);setTimeout(function(){var w=$('#worlds');if(w)w=w.closest('section');if(w)w.scrollIntoView({behavior:EV.reduce?'auto':'smooth',block:'start'});},80);};

/* =================== ALL SUBJECTS =================== */
V.subjects=function(el){
  var h='<div class="in page"><div class="lvHead"><div class="pageHead" style="padding:0"><span class="eyebrow">All subjects</span><h1>Choose your subject</h1><p class="sub">Every subject has its paper pattern with codes, notes, flashcards, solved questions and practice with answers.</p></div><label class="search"><span aria-hidden="true">⌕</span><span class="sr">Search subjects</span><input id="sSearch" placeholder="Search by name, code or board"></label></div><div id="sList"></div></div>';
  el.innerHTML=h;
  function paint(q){q=(q||'').toLowerCase();var out='';
    EV.LEVELS.forEach(function(L){var list=L.subjects.filter(function(o){return !q||(o.s.name+' '+o.s.code+' '+o.s.board+' '+plainTitle(L.title)).toLowerCase().indexOf(q)>=0;});if(!list.length)return;
      out+='<section class="sect" style="padding-top:36px"><div class="hd"><h2 class="h2" style="font-size:1.5rem;margin:0">'+esc(L.meta.short||plainTitle(L.title))+'</h2><a class="small muted" style="display:inline-block;padding:10px 0" href="#level-'+L.slug+'">Open '+esc(L.meta.short||'level')+' →</a></div><div class="subjGrid">'+list.map(function(o){return EV.subjCard(o,o.s.tag)}).join('')+'</div></section>';});
    $('#sList').innerHTML=out||'<div class="empty" style="margin-top:24px"><b>No subjects match "'+esc(q)+'"</b><span>Try a syllabus code such as 5054 or 9709.</span></div>';}
  $('#sSearch').addEventListener('input',function(){paint(this.value)});paint('');
};

/* =================== LEVEL =================== */
V.level=function(el,r){
  var L=EV.LEVELS.find(function(x){return x.slug===r.lk});if(!L){EV.go('subjects');return;}
  var soon=L.subjects.every(function(o){return o.soon});
  var h='<div class="in page"><a class="crumb" href="#qualifications">← Choose qualification</a><div class="lvHead" style="margin-top:12px"><div class="pageHead" style="padding:0"><span class="eyebrow"><b>'+esc(L.meta.pill)+'</b> · '+(soon?'Coming soon':L.subjects.length+' subjects')+'</span><h1>'+esc(L.meta.short||plainTitle(L.title))+'</h1><p class="sub">'+esc(plainTitle(L.sub))+'</p></div>'+(soon?'':'<label class="search"><span aria-hidden="true">⌕</span><span class="sr">Search</span><input id="lSearch" placeholder="Search '+esc(L.meta.short)+' subjects"></label>')+'</div>';
  if(soon){var s=L.subjects[0].s;h+='<div class="soonBox"><span class="pill">Coming soon</span><h2>'+esc(s.comingTitle||'Coming soon')+'</h2><p class="muted">'+esc(s.comingMessage||s.tag||'')+'</p><div class="row"><a class="btn gold" href="#qualifications">Explore ready subjects</a><button class="btn" type="button" id="notify">Notify me</button></div></div>';}
  else h+='<div class="subjGrid" id="lGrid"></div>';
  h+='</div>';el.innerHTML=h;
  if(soon){$('#notify').addEventListener('click',function(){EV.toast('Saved. In the live site this would join the waiting list.')});return;}
  function paint(q){q=(q||'').toLowerCase();var list=L.subjects.filter(function(o){return !q||(o.s.name+' '+o.s.code).toLowerCase().indexOf(q)>=0});$('#lGrid').innerHTML=list.map(function(o){return EV.subjCard(o,o.s.tag)}).join('')||'<div class="empty"><b>No match</b></div>';}
  $('#lSearch').addEventListener('input',function(){paint(this.value)});paint('');
};

/* =================== SUBJECT HUB =================== */
var TABNAME={overview:'Overview',notes:'Notes',topics:'Topics',questions:'Questions',cards:'Flashcards',technique:'Exam technique',library:'Practice',tools:'Study tools',classroom:'Classroom'};
var RESCAT=[['mockpapers','Mock papers · question paper + mark scheme'],['detailed','Study notes by paper · PDFs'],['premium','Premium notes'],['quickref','Quick reference sheets'],['topical','Topical question banks'],['compiled','Compiled topical papers'],['tests','Topic tests'],['mixed','Mixed-topic tests'],['yearly','Yearly practice papers'],['assess','Full-syllabus assessment'],['mocks','Challenge mocks + marking guides']];
V.subject=function(el,r){
  var o=r.o,s=o.s,tab=r.tab;
  if(o.soon){EV.go('level-'+o.level.slug);return;}
  if(EV.bigPending(o))EV.loadBig(o).then(function(){if(EV.route.name==='subject'&&EV.route.o===o)EV.render();});
  if(tab==='topics'&&!o.db)tab='overview';
  EV.touchRecent(o.ref);
  var fav=ST.favs.indexOf(o.ref)>=0;
  var tabs=EV.TABS.filter(function(t){return t!=='topics'||o.db});
  var h='<div class="sHead"><div class="in"><a class="crumb" href="#level-'+o.level.slug+'">← '+esc(o.level.meta.short)+'</a>'+
    '<h1><span aria-hidden="true">'+s.icon+'</span>'+esc(s.name)+'<span class="code">'+esc(s.code)+'</span></h1>'+
    '<p class="tagline">'+esc(s.board)+' · '+esc(s.tag||'')+'</p>'+
    '<div class="row"><button class="btn sm'+(fav?' gold':'')+'" type="button" id="favBtn" aria-pressed="'+fav+'">'+(fav?'♥ Liked':'♡ Like this subject')+'</button><button class="btn sm" type="button" id="copyLink">Copy subject link</button><button class="btn sm teal" type="button" data-ask="Give me a quick overview of this subject: what each paper tests and where students usually lose marks.">Ask Knovo about '+esc(s.name)+'</button></div>'+
    '<nav class="tabs" aria-label="Subject sections">'+tabs.map(function(t){return '<a href="#'+t+'-'+o.slug+'" class="'+(t===tab?'on':'')+'"'+(t===tab?' aria-current="page"':'')+'>'+TABNAME[t]+'</a>';}).join('')+'</nav></div></div><div class="in page" id="tabBody"></div>';
  el.innerHTML=h;
  $('#favBtn').addEventListener('click',function(){var on=EV.toggleFav(o.ref);this.classList.toggle('gold',on);this.textContent=on?'♥ Liked':'♡ Like this subject';this.setAttribute('aria-pressed',on);EV.toast(on?'❤️ Liked. Find it in the ☰ menu':'Removed from liked subjects');});
  $('#copyLink').addEventListener('click',function(){var url=location.href;try{navigator.clipboard.writeText(url).then(function(){EV.toast('Link copied')},function(){EV.toast(url)});}catch(e){EV.toast(url);}});
  EV.ctxExtra='';
  TAB[tab](o,$('#tabBody'));
};
var TAB={};
TAB.overview=function(o,b){
  var s=o.s,notes=EV.notesOf(o),acc=EV.accuracy(o.ref),flashN=(s.flash||[]).length,qN=EV.allQuestions(o).length;
  if(o.db)o.db.chapters.forEach(function(c){c.topics.forEach(function(t){flashN+=(t.cards||[]).length;});});
  var h=(s.note?'<div class="warn" style="margin-bottom:18px">'+esc(s.note)+'</div>':'')+'<div class="stats">'+
    [[s.papers.length,'Exam papers'],[EV.chapN(o),'Notes chapters'],[flashN,'Flashcards'],[qN,'Questions with answers'],[EV.pdfCount(o),'PDF resources'],[acc?acc.pct+'%':'—',acc?'Your accuracy ('+acc.n+')':'Your accuracy']].map(function(x){return '<div class="stat"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>';
  h+='<section class="sect" style="padding-top:36px"><span class="eyebrow">Your study path</span><div class="steps4" style="margin-top:14px">'+
    '<a class="step" href="#notes-'+o.slug+'"><small>1 · Learn</small><b>Notes &amp; study book</b><span>'+EV.chapN(o)+' chapters'+(o.res&&o.res.detailed?' + PDF study book':'')+'</span></a>'+
    '<a class="step" href="#cards-'+o.slug+'"><small>2 · Recall</small><b>Flashcards</b><span>'+flashN+' cards with levels</span></a>'+
    '<a class="step" href="#library-'+o.slug+'"><small>3 · Practise</small><b>Practice</b><span>Free topic sets and mocks</span></a>'+
    '<a class="step" href="#mock"><small>4 · Test</small><b>Timed mock</b><span>Real paper timings</span></a></div></section>';
  h+='<section class="sect" style="padding-top:36px"><div class="twoCol"><div class="stack"><div class="hd"><h3 style="font-size:1.2rem">Syllabus map</h3><span class="small muted">Tick sections as learned in Notes</span></div><div class="chapSky" id="sky"></div></div>'+
    '<div class="stack"><h3 style="font-size:1.2rem">Paper pattern</h3>'+s.papers.map(function(p){return '<div class="paper"><span class="pn">'+esc(p.p)+'</span><div><b>'+esc(p.n||'')+'</b><div class="meta">'+[p.t,p.m,p.w].filter(function(x){return x&&x!=='—'}).map(function(x){return '<span class="pill">'+esc(x)+'</span>';}).join('')+'</div><p>'+esc(p.d||'')+'</p></div></div>';}).join('')+'<p class="small muted">Paper patterns follow the latest syllabuses. Confirm against the official syllabus PDF for your exam year.</p></div></div></section>';
  b.innerHTML=h;
  /* The syllabus map: a tidy list of chapters. While a big subject's notes are still arriving, nothing old is shown. */
  var n=notes.length,box=$('#sky');
  if(EV.bigPending(o)){box.innerHTML='<div class="chapWait" id="chapWait"><span class="spin" aria-hidden="true"></span>Opening the chapter list…</div>';return;}
  if(!(o.papersN&&n>50)){
    box.innerHTML=n?'<div class="chapList" id="chapList">'+notes.map(function(nt,i){var k=o.ref+'#n'+i,dn=ST.topicsDone.indexOf(k)>=0,sn=ST.notesSeen.indexOf(k)>=0,t=EV.strip(nt.t),m=/^(.{2,28}?)\s+[—–-]\s+(.+)$/.exec(t),lab=nt.g||(m?m[1]:'Section '+(i+1)),name=(nt.g?t:(m?m[2]:t)).replace(/^\d+\.\s*/,'');
      return '<a class="chap'+(dn?' done':'')+'" href="#notes-'+o.slug+'" data-open="'+i+'"><small>'+esc(lab)+'</small><b>'+esc(name)+'</b><span class="chapBar"><i style="width:'+(dn?100:sn?35:0)+'%"></i></span><em>'+(dn?'✓ Learned':sn?'Opened':'Not started')+'</em></a>';}).join('')+'</div>':'<div class="chapWait">Notes for this subject are being prepared.</div>';
  }else{
    var first={},tot={},done={};notes.forEach(function(nt,i){if(first[nt.gi]==null)first[nt.gi]=i;tot[nt.gi]=(tot[nt.gi]||0)+1;if(ST.topicsDone.indexOf(o.ref+'#n'+i)>=0)done[nt.gi]=(done[nt.gi]||0)+1;});
    box.innerHTML='<div class="chapList" id="chapList">'+o.papersN.map(function(p,pi){var d=done[pi]||0,t=tot[pi]||1;return '<a class="chap'+(d>=t?' done':'')+'" href="#notes-'+o.slug+'" data-open="'+first[pi]+'"><small>'+esc(p.g)+'</small><b>'+esc(p.n)+'</b><span class="chapBar"><i style="width:'+Math.round(100*d/t)+'%"></i></span><em>'+d+' / '+t+'</em></a>';}).join('')+'</div>';
  }
  box.addEventListener('click',function(e){var a=e.target.closest('[data-open]');if(a)EV.openNote=+a.dataset.open;}); /* tapping a chapter opens that chapter in Notes */
};

/* Find in notes: every word typed has to be somewhere in a section. Titles that match come first. */
EV.noteQ={};
function words(q){return String(q||'').toLowerCase().split(/\s+/).filter(Boolean);}
function wordsIn(text,q){var t=String(text).toLowerCase();return words(q).every(function(w){return t.indexOf(w)>=0;});}
function noteHitsHTML(o,notes,q){
  var ws=words(q);if(ws.join('').length<2)return '';
  if(!o.findText||o.findText.n!==notes)o.findText={n:notes,t:notes.map(function(nt){return {t:EV.strip(nt.t),b:EV.strip(String(nt.b).replace(/</g,' <')).replace(/\s+/g,' ').trim()};})};
  var found=[];o.findText.t.forEach(function(x,i){if(wordsIn(x.t+' '+x.b,q))found.push({i:i,x:x,top:wordsIn(x.t,q)?1:0});});
  if(!found.length)return '<p class="small muted">No section mentions “'+esc(q.trim())+'”. Try a shorter word.</p>';
  found.sort(function(a,b){return b.top-a.top||a.i-b.i;});
  var mark=function(t){var out=esc(t);ws.forEach(function(w){var safe=esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');out=out.replace(new RegExp('('+safe+')(?![^<&]*[>;])','ig'),'<mark>$1</mark>');});return out;};
  return '<p class="small muted">'+found.length+' section'+(found.length===1?' mentions':'s mention')+' it'+(found.length>12?'. Showing the first 12.':'.')+'</p>'+found.slice(0,12).map(function(f){
    var low=f.x.b.toLowerCase(),at=low.indexOf(ws[0]),from=Math.max(0,at-50),snip=(from>0?'…':'')+f.x.b.slice(from,from+150)+(f.x.b.length>from+150?'…':''),nt=notes[f.i];
    return '<button type="button" class="noteHit" data-hit="'+f.i+'">'+(nt.g?'<small>'+esc(nt.g)+(nt.gn?' · '+esc(nt.gn):'')+'</small>':'')+'<b>'+mark(f.x.t)+'</b><span>'+mark(snip)+'</span></button>';}).join('');
}
TAB.notes=function(o,b){
  if(EV.bigPending(o)){b.innerHTML='<div class="empty" id="notesLoading"><b>Opening the notes…</b><span>This subject has a full set of detailed notes. One moment.</span></div>';return;}
  var notes=EV.notesOf(o),askedI=EV.openNote,openI=EV.openNote!=null?EV.openNote:0;EV.openNote=null;
  /* Big subjects are not shown as one long list. The student picks a paper (or AS / A2), then a chapter, and sees only that chapter. */
  var PARTS=null,selP=0,selC=0,LEV=false,selL='AS';
  if(o.big&&o.papersN){
    var gset={};o.papersN.forEach(function(p){gset[p.g]=1;});var manyG=Object.keys(gset).length>12||Object.keys(gset).every(function(k){return /^(AS|A2) · (\d+|Practical)$/.test(k)}),pIdx={};PARTS=[];
    o.papersN.forEach(function(p,pi){var k=manyG?String(p.g).split(' · ')[0]:p.g;if(pIdx[k]==null){pIdx[k]=PARTS.length;PARTS.push({k:k,label:k==='AS'?'AS Level':k==='A2'?'A2 Level':k,chs:[],secs:0});}PARTS[pIdx[k]].chs.push(pi);PARTS[pIdx[k]].secs+=p.count;});
    EV.notesSel=EV.notesSel||{};var sel=EV.notesSel[o.ref]||(EV.notesSel[o.ref]={p:0,c:PARTS[0].chs[0]});
    if(askedI!=null&&notes[askedI]){sel.c=notes[askedI].gi;PARTS.forEach(function(P,x){if(P.chs.indexOf(sel.c)>=0)sel.p=x;});}
    if(!PARTS[sel.p])sel.p=0;if(PARTS[sel.p].chs.indexOf(sel.c)<0)sel.c=PARTS[sel.p].chs[0];
    selP=sel.p;selC=sel.c;
    /* AS / A2 on top: Cambridge groups say it in their name; Edexcel units are sorted here (first half of the units = AS) */
    if(!manyG){var nU=0;PARTS.forEach(function(P){var u=/^Unit (\d)/.exec(P.k);if(u)nU=Math.max(nU,+u[1]);});
      PARTS.forEach(function(P,x){var k=P.k,u=/^Unit (\d)/.exec(k);
        P.lv=/^AS\b/.test(k)?'AS':/^A2\b/.test(k)?'A2':u?(+u[1]<=nU/2?'AS':'A2'):/^(P1|P2|M1|S1|D1|FP1)\b/.test(k)?'AS':/^(P3|P4|M2|M3|S2|S3|FP2|FP3)\b/.test(k)?'A2':(x?PARTS[x-1].lv:'AS');});
      LEV=PARTS.some(function(P){return P.lv==='AS'})&&PARTS.some(function(P){return P.lv==='A2'});selL=PARTS[selP].lv;}
    if(askedI==null){for(var fi=0;fi<notes.length;fi++)if(notes[fi].gi===selC){openI=fi;break;}}
  }
  var h='<div class="hd"><div><h2 class="h2" style="margin:0;font-size:1.7rem">'+esc(o.s.name)+' notes</h2><p class="sub" style="margin-top:6px">'+(o.papersN?(o.big?'Choose a paper, then a chapter: '+o.papersN.length+' chapters in all. Short notes give the key points; detailed notes add full explanations, diagrams, worked examples, exam tips and common mistakes, and are in the study book below as one PDF.':'Paper by paper: '+o.papersN.length+' chapters across the papers. Short notes give the key points; detailed notes add diagrams, worked examples and exam tips, and are also in the study books below.'):o.deep?'Expanded edition: '+notes.length+' detailed chapters.':notes.length+' chapters covering the syllabus.')+' Mark a section as learned when you could teach it back from memory.</p></div><span class="pill ok">Free</span></div>';
  var isG=!!(EV.isGuest&&EV.isGuest());
  /* find a word anywhere in this subject's notes */
  var canFind=!isG&&notes.length>5;
  if(canFind)h+='<div class="noteFind"><label class="search"><span aria-hidden="true">⌕</span><span class="sr">Find a word in these notes</span><input id="noteFind" type="search" autocomplete="off" placeholder="Find a word in these notes" value="'+esc(EV.noteQ[o.ref]||'')+'"></label><div id="noteHits" class="noteHits" aria-live="polite"></div></div>';
  if(!isG&&o.res&&o.res.quickref&&o.res.quickref.length)h+='<div class="libGroup" style="margin-top:18px"><h3>🗒 Quick reference sheets <span class="pill ok">Free</span></h3>'+o.res.quickref.map(EV.pdfRow).join('')+'</div>';
  if(!isG&&o.res&&o.res.detailed)h+='<div class="libGroup" style="margin-top:18px"><h3>📚 Study notes, paper by paper (PDF) <span class="pill ok">Free</span></h3>'+o.res.detailed.map(EV.pdfRow).join('')+'</div>';
  /* Premium notes sit directly under the free study book. Shown only when a subject has some. */
  var prem=!isG&&o.res&&o.res.premium&&o.res.premium.length?o.res.premium:null;
  if(prem){var pro=EVLive.isPro();
    h+='<div class="libGroup premBox" id="premNotes" style="margin-top:18px"><h3>⭐ Premium notes <span class="pill">'+prem.length+'</span></h3>'+
      (pro?'':'<p class="premSay">These are for plan holders. Plans are not on sale yet, so nothing can be bought here. Everything above and below stays free.</p>')+
      prem.map(function(it){return EVLive.canOpenPaid(it.f)?EV.pdfRow(it):EV.pdfLockRow(it);}).join('')+
      (pro?'':'<div class="row"><button class="btn sm" type="button" data-plans>See the plans</button></div>')+'</div>';}
  /* paper-by-paper subjects have two views: short notes (the key points only) and detailed notes (with diagrams, worked examples and tips) */
  var guest=!!(EV.isGuest&&EV.isGuest()); /* a guest reads and prints the short notes only */
  var mode=guest?'short':o.papersN?(EV.notesMode==='detailed'?'detailed':'short'):'full';
  function bodyOf(nt){if(mode!=='short')return nt.b;var m=/<ul>[\s\S]*?<\/ul>/.exec(nt.b)||(guest&&(/<ol>[\s\S]*?<\/ol>/.exec(nt.b)||/<p>[\s\S]*?<\/p>/.exec(nt.b)));return m?m[0]:guest?'<p>'+esc(EV.strip(nt.b).slice(0,280))+'…</p>':nt.b;}
  /* the paper buttons come first; the short / detailed switch and the notes follow */
  if(LEV)h+='<h3 class="pickHead">Choose your level</h3><div class="lvPick" id="lvPick" role="group" aria-label="AS or A2">'+['AS','A2'].map(function(L){var ps=PARTS.filter(function(P){return P.lv===L}),n=ps.reduce(function(a,P){return a+P.secs},0);return '<button type="button" data-lv="'+L+'" class="'+(L===selL?'on':'')+'" aria-pressed="'+(L===selL)+'">'+L+' Level<small>'+ps.length+' '+(/^Unit/.test(ps[0].k)||!/Paper/.test(ps[0].k)?'unit':'paper')+(ps.length===1?'':'s')+' · '+ps.reduce(function(a,P){return a+P.chs.length},0)+' chapters</small></button>';}).join('')+'</div>';
  var pickWord=PARTS&&!LEV&&PARTS.every(function(P){return P.k==='AS'||P.k==='A2'})?'your level':PARTS&&PARTS.some(function(P){return /Paper/.test(P.k)})?'a paper':'a unit';
  if(PARTS)h+='<h3 class="pickHead">Choose '+pickWord+'</h3>'+'<div class="partPick" id="partPick" role="group" aria-label="Choose '+pickWord+'">'+PARTS.map(function(P,x){if(LEV&&P.lv!==selL)return '';return '<button type="button" data-part="'+x+'" class="'+(x===selP?'on':'')+'" aria-pressed="'+(x===selP)+'"><b>'+esc(LEV?P.label.replace(/^(AS|A2) · /,''):P.label)+'</b><span>'+P.chs.length+' chapter'+(P.chs.length===1?'':'s')+'</span></button>';}).join('')+'</div>';
  if(o.papersN)h+='<div class="notesMode" role="group" aria-label="Short or detailed notes"><button type="button" data-nmode="short" class="'+(mode==='short'?'on':'')+'" aria-pressed="'+(mode==='short')+'">Short notes<small>key points only</small></button><button type="button" data-nmode="detailed" class="'+(mode==='detailed'?'on':'')+'" aria-pressed="'+(mode==='detailed')+'">Detailed notes<small>diagrams, worked examples, tips</small></button></div>';
  /* print buttons, and the subject's formula sheet as its own block */
  var tps=EV.topicSets(o);if(tps.length&&!isG)h+='<div class="tpRow" style="margin-top:14px"><b>📝 Free topic practice for this subject:</b> <a class="btn sm" href="#library-'+o.slug+'">Open the topic practice sets ('+tps.length+' sets)</a></div>';
  var hasF=!isG&&!!(window.EV_FORMULAS||{})[o.ref];
  h+='<div class="row notesTools" style="margin-top:16px"><button class="btn sm gold" type="button" id="printNotes">🖨 Print these '+(mode==='short'?'short ':mode==='detailed'?'detailed ':'')+'notes</button>'+(hasF?'<button class="btn sm" type="button" id="printFormulas">🖨 Print the formula sheet</button>':'')+'<span class="small muted">Prints on white paper, with the diagrams. Choose "Save as PDF" to keep a copy.</span></div>';
  if(hasF)h+='<details class="note fsBox" id="formulaSheet"><summary><span class="nn">ƒ</span><b>Formula sheet</b><span class="pill gold">Separate sheet</span><span class="chev" aria-hidden="true">›</span></summary><div class="nb"><div class="rich">'+EV.formulaHTML(o)+'<p class="small muted">In the exam, use the official formula list or data booklet you are given.</p></div></div></details>';
  /* notes split paper by paper: a row of jump buttons, then one heading per paper */
  if(PARTS){
    var chs=PARTS[selP].chs;
    if(chs.length>1)h+='<div class="chapPick" id="chapPick" role="group" aria-label="Choose a chapter">'+chs.map(function(pi){var p=o.papersN[pi],lab=String(p.g).split(' · ').slice(manyG?1:9).join(' · ');return '<button type="button" data-chap="'+pi+'" class="'+(pi===selC?'on':'')+'" aria-pressed="'+(pi===selC)+'">'+(lab?'<i>'+esc(lab)+'</i> ':'')+esc(p.n)+'</button>';}).join('')+'</div>';
  }
  else if(o.papersN)h+='<nav class="paperJump" aria-label="Jump to a paper">'+o.papersN.map(function(p,pi){return '<a href="#" data-pjump="'+pi+'"><b>'+esc(p.g)+'</b><span>'+esc(p.n)+'</span></a>';}).join('')+'</nav>';
  h+='<div class="stack" id="noteList" style="margin-top:20px">'+notes.map(function(nt,i){if(PARTS&&nt.gi!==selC)return '';var k=o.ref+'#n'+i,dn=ST.topicsDone.indexOf(k)>=0;return (nt.g&&(i===0||notes[i-1].gi!==nt.gi||PARTS&&notes[i-1].gi!==selC)?'<h3 class="paperHead" id="paper-'+nt.gi+'"><span>'+esc(nt.g)+'</span>'+esc(nt.gn||'')+'<button class="btn sm" type="button" data-pprint="'+nt.gi+'">🖨 Print this chapter</button></h3>':'')+'<details class="note'+(dn?' done':'')+'" data-n="'+i+'"'+(i===openI?' open':'')+'><summary><span class="nn">'+String(i+1).padStart(2,'0')+'</span><b>'+esc(EV.strip(nt.t))+'</b>'+(dn?'<span class="pill ok">Learned</span>':'')+'<span class="chev" aria-hidden="true">›</span></summary><div class="nb"><div class="rich">'+bodyOf(nt)+'</div>'+'<div class="row"><button class="btn sm '+(dn?'ok':'gold')+'" type="button" data-learn="'+i+'">'+(dn?'✓ Learned':'Mark as learned')+'</button><button class="btn sm teal" type="button" data-nask="'+i+'">Ask Knovo about this section</button><button class="btn sm" type="button" data-nlive="'+i+'">▶ Live Lesson on this section</button></div></div></details>';}).join('')+'</div>';
  b.innerHTML=h;
  if(canFind){var fin=$('#noteFind',b),hits=$('#noteHits',b),wait=0;
    fin.addEventListener('input',function(){EV.noteQ[o.ref]=fin.value;clearTimeout(wait);wait=setTimeout(function(){hits.innerHTML=noteHitsHTML(o,notes,fin.value);},180);});
    if(fin.value)hits.innerHTML=noteHitsHTML(o,notes,fin.value);}
  function seen(i){var k=o.ref+'#n'+i;if(ST.notesSeen.indexOf(k)<0){ST.notesSeen.push(k);EV.save();}}
  seen(openI);
  /* big subjects print as a book: a contents page, then parts (AS, A2 or each unit), then chapters */
  function groupOf(g){var m=/^(AS|A2)\b/.exec(g||'');return m?(m[1]==='AS'?'Part 1 · AS Level':'Part 2 · A Level (A2)'):g;}
  function lab(g){return /^(AS|A2) · /.test(g||'')?g.replace(/^(AS|A2) · /,''):'';}
  function partsFor(gi){var out=[],last=null,lastG=null;
    if(gi==null&&o.big){var toc='',tg=null;o.papersN.forEach(function(p){var G=groupOf(p.g);if(G!==tg){toc+=(tg?'</ol>':'')+'<h3>'+esc(G)+'</h3><ol class="psToc">';tg=G;}toc+='<li>'+(lab(p.g)?'<b>'+esc(lab(p.g))+'</b> ':'')+esc(p.n)+' <span>'+p.count+' section'+(p.count===1?'':'s')+'</span></li>';});
      out.push({h:'Contents',html:toc+'</ol><p class="psNote">'+o.papersN.length+' chapters. Each chapter starts with its key points, then the full explanation, worked examples, an exam tip and a common mistake.</p>'});}
    notes.forEach(function(nt){if(gi!=null&&nt.gi!==gi)return;
      if(gi==null&&o.big&&groupOf(nt.g)!==lastG){lastG=groupOf(nt.g);out.push({h:'',html:'<div class="psDivider"><b>'+esc(lastG)+'</b><span>'+esc(o.s.name)+' · '+esc(o.s.board)+'</span></div>'});}
      if(nt.g&&nt.gi!==last){out.push({h:(o.big&&/^(AS|A2)\b/.test(nt.g)?lab(nt.g):nt.g)+(nt.gn?' · '+nt.gn:''),html:''});last=nt.gi;}
      out.push({h:'',html:'<h3>'+esc(EV.strip(nt.t))+'</h3><div class="rich">'+bodyOf(nt)+'</div>'});});return out;}
  var sub0=o.s.board+' · '+o.s.code;
  /* the course line on the cover */
  var subC=(o.lk==='alevel'?'Cambridge International AS & A Level':o.lk==='alevel_edx'?'Pearson Edexcel International A Level':o.lk==='olevel'?'Cambridge O Level / IGCSE':o.s.board)+' · '+o.s.code;
  var kind=mode==='short'?' short notes':mode==='detailed'?' detailed notes':' notes';
  var cam=!!(o.papersN&&/^(AS|A2)\b/.test(o.papersN[0].g));
  $('#printNotes').addEventListener('click',function(){EV.printSheet(o.s.name+kind,sub0,partsFor(null),{label:mode==='short'?'Short notes':mode==='detailed'?'Detailed notes':'Study notes',title:o.s.name+'\n'+(o.big?(mode==='short'?'Key Points Book':'Complete Study Book'):'Revision Notes'),l1:subC,
    l2:o.papersN?o.papersN.length+' chapters':notes.length+' chapters',detail:o.big?(cam?'AS first, then A2':'Unit by unit')+' · '+(mode==='short'?'the key points of every section':'explanations, diagrams, worked examples, exam tips'):'Every section of the course'});});
  $$('[data-nmode]',b).forEach(function(x){x.addEventListener('click',function(){if(EV.notesMode===x.dataset.nmode||(!EV.notesMode&&x.dataset.nmode==='short'))return;EV.notesMode=x.dataset.nmode;var open=$('details.note[data-n][open]',b);EV.openNote=open?+open.dataset.n:0;var nb=b.cloneNode(false);b.parentNode.replaceChild(nb,b);TAB.notes(o,nb);});}); /* a fresh box, so click handlers are not added twice */
  var pf=$('#printFormulas');if(pf)pf.addEventListener('click',function(){EV.printSheet(o.s.name+' formula sheet',sub0,[{h:'',html:'<div class="rich">'+EV.formulaHTML(o)+'</div><p class="psNote">In the exam, use the official formula list or data booklet you are given.</p>'}],{label:'Formula sheet',title:o.s.name+'\nFormula Sheet',l1:subC,l2:'Every formula for the course in one place',detail:'In the exam, use the official formula list you are given'});});
  b.addEventListener('click',function(e){var pp=e.target.closest('[data-pprint]');if(pp){e.preventDefault();var gi=+pp.dataset.pprint,first=notes.filter(function(n){return n.gi===gi;})[0];EV.printSheet(o.s.name+kind+': '+first.g,sub0+(first.gn?' · '+first.gn:''),partsFor(gi).slice(1),{label:mode==='short'?'Short notes':'Chapter notes',title:o.s.name+'\n'+(first.gn||first.g),l1:subC+' · '+first.g,l2:notes.filter(function(n){return n.gi===gi;}).length+' sections in this chapter',detail:mode==='short'?'The key points of every section':'Explanations, diagrams, worked examples, exam tips'});return;}
    var a=e.target.closest('[data-pjump]');if(!a)return;e.preventDefault();var hd=$('#paper-'+a.dataset.pjump);if(hd)hd.scrollIntoView({behavior:EV.reduce?'auto':'smooth',block:'start'});});
  $$('.note[data-n]',b).forEach(function(d){d.addEventListener('toggle',function(){if(d.open){seen(+d.dataset.n);EV.ctxExtra='Reading notes section: '+EV.strip(notes[+d.dataset.n].t);}});});
  if(openI>0){var t=$('.note[data-n="'+openI+'"]',b);if(t)setTimeout(function(){t.scrollIntoView({behavior:'smooth',block:'start'})},60);}
  b.addEventListener('click',function(e){
    var l=e.target.closest('[data-learn]');if(l){var i=+l.dataset.learn,on=EV.completeTopic(o.ref+'#n'+i,o.ref);l.className='btn sm '+(on?'ok':'gold');l.textContent=on?'✓ Learned':'Mark as learned';l.closest('.note').classList.toggle('done',on);return;}
    var hit=e.target.closest('[data-hit]');
    if(hit){var hi=+hit.dataset.hit;
      /* a word that is only in the full explanation: show the detailed notes, or the student would not see it */
      if(mode==='short'&&!wordsIn(EV.strip(String(notes[hi].t+' '+bodyOf(notes[hi])).replace(/</g,' <')),EV.noteQ[o.ref]))EV.notesMode='detailed';
      EV.openNote=hi;var nbH=b.cloneNode(false);b.parentNode.replaceChild(nbH,b);TAB.notes(o,nbH);
      var found=nbH.querySelector('.note[data-n="'+hi+'"]');if(found){found.open=true;found.scrollIntoView({block:'start'});}return;}
    var lb=e.target.closest('[data-lv]');
    if(lb&&PARTS){var s3=EV.notesSel[o.ref];if(PARTS[s3.p].lv!==lb.dataset.lv){for(var q=0;q<PARTS.length;q++)if(PARTS[q].lv===lb.dataset.lv){s3.p=q;s3.c=PARTS[q].chs[0];break;}
      var kY=window.scrollY,nb3=b.cloneNode(false);b.parentNode.replaceChild(nb3,b);TAB.notes(o,nb3);window.scrollTo(0,kY);}return;}
    var pb=e.target.closest('[data-part]'),cb=e.target.closest('[data-chap]');
    if((pb||cb)&&PARTS){var s2=EV.notesSel[o.ref];if(pb){s2.p=+pb.dataset.part;s2.c=PARTS[s2.p].chs[0];}else s2.c=+cb.dataset.chap;
      var keepY=window.scrollY,nb=b.cloneNode(false);b.parentNode.replaceChild(nb,b);TAB.notes(o,nb);window.scrollTo(0,keepY);var np=nb.querySelector(pb?'#partPick':'#chapPick');if(np&&np.getBoundingClientRect().top<70)np.scrollIntoView({block:'start'});return;}
    var lv=e.target.closest('[data-nlive]');
    if(lv){var ln=notes[+lv.dataset.nlive],pts=(/<ul>([\s\S]*?)<\/ul>/.exec(ln.b)||['',''])[1].replace(/<li>/g,' • ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
      EV.lessonNote={t:EV.strip(ln.t),where:(ln.g?ln.g+' · ':'')+(ln.gn||''),pts:pts.slice(0,700)};
      EV.openLesson(('Teach me '+EV.strip(ln.t)+' ('+o.s.name+' '+o.s.code+')').slice(0,290));return;}
    var a=e.target.closest('[data-nask]');if(a){var nt=notes[+a.dataset.nask];EV.askKnovo('Explain the key ideas in "'+EV.strip(nt.t)+'" simply, then give me one exam-style question to check I understood.','Notes section: '+EV.strip(nt.t));}
  });
};
TAB.questions=function(o,b){
  var all=EV.allQuestions(o),kinds=['All'];['Solved','Practice','Topic'].forEach(function(k){if(all.some(function(q){return q.kind===k}))kinds.push(k);});
  var h='<div class="hd"><div><h2 class="h2" style="margin:0;font-size:1.7rem">Questions &amp; mark schemes</h2><p class="sub" style="margin-top:6px">Attempt each on paper first, then reveal the worked solution and mark yourself. Anything you miss goes to your Mistakes notebook.</p></div></div>';
  var pdfs=[].concat(o.res&&o.res.topical||[],o.res&&o.res.compiled||[]);
  if(pdfs.length)h+='<div class="libGroup" style="margin-top:18px"><h3>📘 Topical question bank PDFs <span class="pill gold">Paid</span></h3>'+(EVLive.isPro()?pdfs.map(EV.pdfRow).join(''):'<p class="small muted" style="margin:0">🔒 '+pdfs.length+' topical PDF'+(pdfs.length>1?'s are':' is')+' sold one by one and not on sale yet. The questions below are free.</p>')+'</div>';
  var tn=EV.topicSets(o).length,mn=((o.res&&o.res.mockpapers)||[]).length;
  if(tn||mn)h+='<div class="row" style="margin-top:18px;gap:10px;flex-wrap:wrap"><a class="btn sm" href="#library-'+o.slug+'">📝 Free topic worksheets in Practice'+(tn?' ('+tn+')':'')+'</a>'+(mn?'<button class="btn sm gold" type="button" data-openmock="'+esc(o.ref)+'">🎯 Mock papers</button>':'')+'</div>';
  h+='<div class="row" style="margin-top:22px" id="qf">'+kinds.map(function(k,i){return '<button class="btn sm'+(i?'':' gold')+'" type="button" data-f="'+k+'">'+k+' ('+(k==='All'?all.length:all.filter(function(q){return q.kind===k}).length)+')</button>';}).join('')+'</div><div class="stack" id="qList" style="margin-top:16px"></div>';
  b.innerHTML=h;
  b.addEventListener('click',function(e){var k=e.target.closest('[data-openmock]');if(k)EV.openMock(k.dataset.openmock);});
  function paint(k){$('#qList').innerHTML=all.filter(function(q){return k==='All'||q.kind===k}).map(function(q,i){return EV.qCard(q,i+1)}).join('');}
  $('#qf').addEventListener('click',function(e){var f=e.target.closest('[data-f]');if(!f)return;$$('#qf button').forEach(function(x){x.classList.toggle('gold',x===f)});paint(f.dataset.f);});
  paint('All');
};
TAB.cards=function(o,b){
  var all=EV.cardsFor(o),kn=ST.kdeck.filter(function(c){return c.ref===o.ref}).map(function(c,i){return {q:c.q,a:c.a,key:'kn:'+c.t+'#'+i}});
  var h='<div class="hd"><div><h2 class="h2" style="margin:0;font-size:1.7rem">Flashcards</h2><p class="sub" style="margin-top:6px">Pick a tier and flip. Press <b>Got it</b> twice on a card and it counts as mastered. Master a whole tier to beat it, and keep a combo going.</p></div></div>';
  if(!all.length&&!kn.length){b.innerHTML=h+'<div class="empty" style="margin-top:20px"><b>No flashcards here yet</b><span>Cards for this subject are being prepared.</span></div>';return;}
  h+='<div class="tiers" id="tiers"></div><div class="row" id="dk" style="margin-top:12px"></div><div id="deckHost" style="margin-top:12px"></div>';
  b.innerHTML=h;
  var cur=0; /* 0 = first tier not yet cleared, 1-4 = a tier, 5 = mixed, 6 = Knovo */
  function tierCards(d){return all.filter(function(c){return c.d===d;});}
  function mixed(){return all.slice().sort(function(){return Math.random()-.5;});}
  function paintTiers(){
    var st=EV.tierStats(o);
    $('#tiers').innerHTML=EV.TIERS.map(function(t){var s=st[t.d],pct=s.total?Math.round(100*s.known/s.total):0,done=s.total>0&&s.known===s.total;
      return '<button class="tier t'+t.d+(cur===t.d?' on':'')+(done?' done':'')+'" type="button" data-tier="'+t.d+'" aria-pressed="'+(cur===t.d)+'"'+(s.total?'':' disabled')+'><span class="ti" aria-hidden="true">'+t.ic+'</span><b>'+esc(t.name)+'</b><small>'+esc(t.lvl)+' · '+s.total+' cards</small><span class="tbar"><i style="width:'+pct+'%"></i></span><em>'+(done?(t.d===4?'💀 Dethroned':'✓ Tier cleared'):t.d===4?'Demon HP '+(s.total-s.known)+' / '+s.total:s.known+' / '+s.total+' mastered')+'</em><span class="tag">'+esc(t.tag)+'</span></button>';}).join('');
    $('#dk').innerHTML=(all.length?'<button class="btn sm'+(cur===5?' gold':'')+'" type="button" data-tier="5">🎲 All tiers mixed ('+all.length+')</button>':'')+(kn.length?'<button class="btn sm'+(cur===6?' gold':'')+'" type="button" data-tier="6">From Knovo chats ('+kn.length+')</button>':'')+
      EV.TIERS.filter(function(t){var s=st[t.d];return s.total>0&&s.known===s.total;}).map(function(t){return EV.shareBtn({k:'tier'+t.d,e:t.ic,ey:o.s.name+' flashcards',b:t.name,bs:t.d===4?'Dethroned':'Tier cleared',l:'I mastered every '+t.name+' flashcard in '+o.s.name+' on EduVerse.',a:t.d===4?'#ff5d6c':'#f0b429'}).replace('↗ Share','↗ Share '+esc(t.name));}).join('');
  }
  function show(){
    var st=EV.tierStats(o);
    if(cur===0){cur=1;for(var d=1;d<=4;d++){if(st[d].total&&st[d].known<st[d].total){cur=d;break;}}if(!st[cur].total)cur=5;}
    var cards,title;
    if(cur>=1&&cur<=4){cards=tierCards(cur);title=EV.TIERS[cur-1].ic+' '+EV.TIERS[cur-1].name;}
    else if(cur===5){cards=mixed();title='🎲 All tiers mixed';}
    else{cards=kn;title='From Knovo chats';}
    paintTiers();
    EV.deck($('#deckHost'),cards,title,function(c){
      var before=cur>=1&&cur<=4?null:null;paintTiers();
      if(c.d){var s=EV.tierStats(o)[c.d];if(s.total&&s.known===s.total&&EV.cardKnown(c.key))EV.toast(c.d===4?'💀 Demon Lord dethroned! You cleared every card.':'✅ '+EV.TIERS[c.d-1].name+' cleared!');}
    });
  }
  b.addEventListener('click',function(e){var x=e.target.closest('[data-tier]');if(!x||x.disabled)return;cur=+x.dataset.tier;show();});
  show();
};
EV.ladder=[['✗ Weak answer (1–2 / 8)','"Inflation is bad because prices go up."','No definition, no mechanism, no development.','bad'],
 ['🙂 Good answer (4–5 / 8)','"Inflation is a sustained rise in the general price level. It erodes purchasing power, so households can buy less with the same income."','Definition ✓ one mechanism ✓ but no chain and no evidence.',''],
 ['✓ A-grade answer (6–7 / 8)','"Inflation, a sustained rise in the general price level, reduces real purchasing power: as prices rise faster than wages, households\' real income falls, consumption shifts toward essentials, and saving becomes unattractive — in Pakistan\'s 2023 episode, food inflation above 40% pushed low-income families below the poverty line."','Definition → mechanism chain → because/therefore → evidence. Missing only evaluation.','gold'],
 ['★ A*-grade answer (8 / 8)','Same as A-grade, plus judgement: "However, moderate inflation (2–3%) signals healthy demand, so the harm depends on its rate and on whether incomes are indexed — policy should target expectations, not zero inflation."','Balanced evaluation with a committed verdict. That final sentence separates A from A*.','ok']];
EV.commandsTable=function(){return '<div class="scrollx"><table class="tbl"><thead><tr><th>Command word</th><th>What the examiner wants</th><th>How to answer</th></tr></thead><tbody>'+EV.D.extra.commands.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td><td>'+esc(r[2])+'</td></tr>';}).join('')+'</tbody></table></div>';};
EV.ladderHTML=function(){return '<div class="grid g2">'+EV.ladder.map(function(l){return '<div class="card" style="display:grid;gap:8px;border-color:'+(l[3]==='bad'?'rgba(255,107,107,.3)':l[3]==='gold'?'var(--goldline)':l[3]==='ok'?'rgba(94,227,154,.3)':'var(--rim)')+'"><b>'+esc(l[0])+'</b><p style="font-size:.9rem">'+esc(l[1])+'</p><p class="small muted">'+esc(l[2])+'</p></div>';}).join('')+'</div>';};
TAB.technique=function(o,b){
  var s=o.s,t=s.technique||{};
  var h='<h2 class="h2" style="margin:0;font-size:1.7rem">'+esc(s.name)+' exam technique</h2><p class="sub">How '+esc(s.code)+' questions are built, worded and marked. Read this before your first timed attempt.</p>';
  if(s.fmt)h+='<section class="sect" style="padding-top:26px"><h3 style="font-size:1.15rem">🧭 How the questions come</h3><div class="card rich" style="margin-top:12px">'+s.fmt+'</div></section>';
  if(t.commandWords&&t.commandWords.length)h+='<section class="sect" style="padding-top:26px"><h3>Command words for '+esc(s.name)+'</h3><table class="tbl" style="margin-top:12px">'+t.commandWords.map(function(c){return '<tr><td>'+esc(c.w)+'</td><td>'+esc(c.meaning)+'</td></tr>';}).join('')+'</table></section>';
  if(t.commonMistakes&&t.commonMistakes.length)h+='<section class="sect" style="padding-top:26px"><h3>⚠️ Common mistakes</h3><div class="warn" style="margin-top:12px"><ul class="tlist">'+t.commonMistakes.map(function(m){return '<li>'+esc(m)+'</li>';}).join('')+'</ul></div></section>';
  if(t.examinerTips&&t.examinerTips.length)h+='<section class="sect" style="padding-top:26px"><h3>🏆 Examiner tips</h3><div class="okb" style="margin-top:12px"><ul class="tlist">'+t.examinerTips.map(function(m){return '<li>'+esc(m)+'</li>';}).join('')+'</ul></div></section>';
  h+='<section class="sect" style="padding-top:26px"><h3 style="font-size:1.15rem">🗣 Command words: the universal contract</h3><div style="margin-top:12px">'+EV.commandsTable()+'</div></section>';
  h+='<section class="sect" style="padding-top:26px"><h3 style="font-size:1.15rem">📈 Answer-style ladder</h3><p class="sub">How the same 8-mark question climbs from weak to A*.</p><div style="margin-top:12px">'+EV.ladderHTML()+'</div></section>';
  b.innerHTML=h;
};
/* A teacher's classroom: their notes and recorded lessons together. Free first, plan holders' below. */
TAB.classroom=function(o,b){
  var vd=EV.classOf(o);
  if(!vd){b.innerHTML='<h2 class="h2" style="margin:0;font-size:1.7rem">'+esc(o.s.name)+' classroom</h2><p class="sub">Notes and recorded lessons from teachers for '+esc(o.s.name)+' '+esc(o.s.code)+'.</p>'+
    '<div class="empty" style="margin-top:20px"><b>A teacher\'s classroom for this subject is being prepared</b><span>Their notes and recorded lessons will appear here. The EduVerse notes, flashcards and questions are ready now.</span><a class="btn gold sm" href="#notes-'+o.slug+'">Open notes</a></div>';return;}
  var t=vd.teacher||{},free=vd.free||[],paid=vd.paid||[];
  /* a course opens only for the account it was given to: a plan does not open it */
  var shut=function(it){return !(EVLive.isOwner()||(it.file&&EVLive.canOpenPaid(it.file)));},anyShut=paid.some(shut),priced=paid.some(function(it){return it.price;});
  var ITEMS=[];
  function row(it,locked){
    var i=ITEMS.push(it)-1,det=it.includes&&it.includes.length?'<button class="btn sm" type="button" data-cdet="'+i+'">Details</button>':'';
    return '<div class="pdf'+(locked?' lock':'')+'"><div class="ico'+(t.photo?' ph':'')+'" aria-hidden="true">'+(t.photo?'<img src="'+esc(t.photo)+'" alt="" loading="lazy">':locked?'🔒':'▶')+'</div><div><b>'+esc(it.t)+'</b><span>'+esc(it.d||'')+'</span></div><div class="acts">'+det+
      (it.price?'<span class="pill gold">'+esc(it.price)+'</span>':'')+(locked?(it.price?'<span class="pill">Not on sale yet</span>':'<span class="pill gold">Not on sale yet</span>'):it.file?'<button class="btn sm gold" type="button" data-paid="'+esc(it.file)+'">Open</button><button class="btn sm" type="button" data-paid="'+esc(it.file)+'" data-dl="1">Download</button>':it.url?'<a class="btn sm gold" href="'+esc(it.url)+'" target="_blank" rel="noopener">Open</a>':'<span class="pill">Being added</span>')+'</div></div>';
  }
  var h='<h2 class="h2" style="margin:0;font-size:1.7rem">'+esc(o.s.name)+' classroom</h2><p class="sub">Notes and recorded lessons from your teacher for '+esc(o.s.name)+' '+esc(o.s.code)+'.</p>';
  if(t.name)h+='<div class="teach"><img src="'+esc(t.photo||'')+'" alt="'+esc(t.name)+'" width="72" height="72"><div><small>Your teacher</small><b>'+esc(t.name)+'</b><span>'+esc(t.line||'')+'</span></div>'+(t.whatsapp?'<a class="teachWa" href="https://wa.me/'+esc(String(t.whatsapp).replace(/\D/g,''))+'" target="_blank" rel="noopener"><small>For further details</small><b>WhatsApp '+esc(t.whatsapp)+'</b></a>':'')+'</div>';
  if('workshop' in vd||EV.workshopOf(o)){var ws=EV.workshopOf(o);
    h+='<div class="wsCard'+(ws&&ws.days<=7?' soon':'')+'" id="wsCard"><span class="wsIc" aria-hidden="true">📅</span><div><small>Workshop day <span class="pill ok">Free accounts can join</span></small>'+
      (ws?'<b>'+esc(ws.title)+' · '+esc(ws.when)+'</b><span>'+esc([ws.time,ws.where].filter(Boolean).join(' · '))+(ws.time||ws.where?' · ':'')+'<em>'+esc(ws.inWords)+'</em></span>'
         :'<b>The date is not fixed yet</b><span>It will be shown here and in the 🔔 bell at the top one week before.</span>')+'</div>'+
      (ws&&ws.days<=7?'':'<button class="btn sm wsBell'+(EV.wsBell(o.ref)?' on':'')+'" type="button" id="wsBell" data-ref="'+esc(o.ref)+'" aria-pressed="'+EV.wsBell(o.ref)+'">'+(EV.wsBell(o.ref)?'🔔 Early notice on ✓':'🔔 Notify me early')+'</button>')+'</div>';}
  if(free.length)h+='<div class="libGroup" style="margin-top:18px"><h3>🎓 Free notes and lessons <span class="pill ok">Free</span></h3>'+free.map(function(it){return row(it,false);}).join('')+'</div>';
  if(paid.length)h+='<div class="libGroup premBox" id="paidClass" style="margin-top:18px"><h3>⭐ Full course: notes and recordings <span class="pill">'+paid.length+'</span></h3>'+
    (!anyShut?'':'<p class="premSay">'+(priced?'Prices are in US dollars. Nothing is on sale yet, so nothing can be bought here.':'These are paid and sold one by one. They are not on sale yet, so nothing can be bought here.')+'</p>')+
    paid.map(function(it){return row(it,shut(it));}).join('')+'</div>';
  b.innerHTML=h;
  b.addEventListener('click',function(e){var x=e.target.closest('[data-cdet]');if(!x)return;var it=ITEMS[+x.dataset.cdet];
    EV.info(esc(it.t),'<p class="sub" style="margin:0">'+(t.name?'With '+esc(t.name)+'. ':'')+'This course includes:</p><ul class="incl">'+it.includes.map(function(n){return '<li><span aria-hidden="true">'+esc(n.i||'✓')+'</span><div><b>'+esc(n.t)+(n.free?' <span class="pill ok">Free accounts can join</span>':'')+'</b><small>'+esc(n.d||'')+'</small></div></li>';}).join('')+'</ul>'+(it.price?'<p class="inclPrice"><b>'+esc(it.price)+'</b><span>US dollars · not on sale yet</span></p>':''));});
};
TAB.library=function(o,b){
  var h='<h2 class="h2" style="margin:0;font-size:1.7rem">Practice</h2><p class="sub">Questions to practise for '+esc(o.s.name)+' '+esc(o.s.code)+': mock papers, topic worksheets and practice papers, all with mark schemes. PDFs open in a new tab.</p>';
  if(!o.res){h+='<div class="empty" style="margin-top:20px"><b>PDFs for this subject are being prepared</b><span>Notes, flashcards and questions are ready now.</span><a class="btn gold sm" href="#notes-'+o.slug+'">Open notes</a></div>';b.innerHTML=h;return;}
  var NOTE_CATS={detailed:1,premium:1,quickref:1};
  var cats=RESCAT.filter(function(c){return !NOTE_CATS[c[0]]&&o.res[c[0]]&&o.res[c[0]].length});
  Object.keys(o.res).forEach(function(k){if(!NOTE_CATS[k]&&!RESCAT.some(function(c){return c[0]===k}))cats.push([k,k]);});
  /* Only the topical material is Pro. Mock-style papers (yearly, mixed, full-syllabus, challenge mocks) are free. */
  var pro=EVLive.isPro(),PRO_CATS={premium:1,topical:1,compiled:1,tests:1},FREE_CATS={detailed:1,quickref:1,yearly:1,mixed:1,assess:1,mocks:1,mockpapers:1};
  var paidCats=cats.filter(function(c){return PRO_CATS[c[0]];}),freeCats=cats.filter(function(c){return !PRO_CATS[c[0]]&&c[0]!=='mockpapers';});
  var tN=EV.topicSets(o).length,mockN=(o.res.mockpapers||[]).length;
  var freeN=tN+mockN+freeCats.reduce(function(a,c){return a+o.res[c[0]].length;},0),paidN=paidCats.reduce(function(a,c){return a+o.res[c[0]].length;},0);
  var mode=EV.libMode==='paid'?'paid':'free';
  h+='<div class="libMode" role="group" aria-label="Free or paid PDFs" style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button type="button" data-libmode="free" class="btn'+(mode==='free'?' gold':'')+'" aria-pressed="'+(mode==='free')+'">Free <span class="pill'+(mode==='free'?'':' ok')+'" style="margin-left:6px'+(mode==='free'?';background:rgba(0,0,0,.18);color:#1a1405;border-color:transparent':'')+'">'+freeN+'</span></button><button type="button" data-libmode="paid" class="btn'+(mode==='paid'?' gold':'')+'" aria-pressed="'+(mode==='paid')+'">Paid <span class="pill" style="margin-left:6px'+(mode==='paid'?';background:rgba(0,0,0,.18);color:#1a1405;border-color:transparent':'')+'">'+paidN+'</span></button></div>';
  function group(c,locked){var mine=locked?o.res[c[0]].filter(function(it){return EVLive.canOpenPaid(it.f);}):[];return '<div class="libGroup"><h3>'+esc(c[1])+' <span class="pill">'+o.res[c[0]].length+'</span>'+(PRO_CATS[c[0]]?' <span class="pill gold">Paid</span>':' <span class="pill ok">Free</span>')+'</h3>'+(locked?mine.map(EV.pdfRow).join('')+(mine.length===o.res[c[0]].length?'':'<div class="empty" style="padding:18px"><b>🔒 '+(mine.length?'The rest of this group is not on sale yet':'Not on sale yet')+'</b><span>Topical question banks, topical past papers and topic tests will be sold one by one. They are not on sale yet and nothing can be bought on this site. Mock papers and the topic worksheets are free.</span>'+(ST.profile?'':'<a class="btn gold sm" href="#signin">Sign in</a>')+'</div>'):o.res[c[0]].map(EV.pdfRow).join(''))+'</div>';}
  if(mode==='free'){
    h+='<div class="stack" style="margin-top:20px;gap:26px">';
    if(mockN)h+='<div class="libGroup"><h3>🎯 Mock papers <span class="pill">'+mockN+'</span> <span class="pill ok">Free</span></h3><div class="row" style="gap:12px;flex-wrap:wrap"><button class="btn gold" type="button" data-openmock="'+esc(o.ref)+'">Open the mock papers</button><span class="small muted">Full papers with separate mark schemes. Sit one against the clock, or open the question paper and mark scheme side by side.</span></div></div>';
    h+=EV.topicLib(o);
    h+=freeCats.map(function(c){return group(c,false);}).join('');
    h+='</div>';
  }else{
    h+='<div class="stack" style="margin-top:20px;gap:26px">'+(paidCats.length?paidCats.map(function(c){return group(c,!pro);}).join(''):'<div class="empty"><b>No paid PDFs for this subject</b><span>Everything for '+esc(o.s.name)+' is free. Open the Free tab.</span></div>')+'</div>';
  }
  b.innerHTML=h;
  /* one handler per render (assigned, not added): it must keep working after any other click on the page */
  b.onclick=function(e){if(!b.querySelector('.libMode'))return;var m=e.target.closest('[data-libmode]');if(m){EV.libMode=m.dataset.libmode;TAB.library(o,b);return;}var k=e.target.closest('[data-openmock]');if(k)EV.openMock(k.dataset.openmock);};
};
TAB.tools=function(o,b){
  var acc=EV.accuracy(o.ref),ex=ST.exam[o.ref]||'';
  var papers=o.s.papers.map(function(p){var w=parseFloat(String(p.w||'').replace('%',''));return {p:p.p,n:p.n,w:isNaN(w)?null:w};});
  var h='<h2 class="h2" style="margin:0;font-size:1.7rem">'+esc(o.s.name)+' study tools</h2><p class="sub">Keep your exam date, performance and grade plan for this subject in one place. Saved on this device.</p>'+
  '<div class="grid g3" style="margin-top:20px">'+
  '<div class="card stack"><span class="eyebrow">Exam planning</span><h3>Exam countdown</h3><div class="count"><div><b id="tD">—</b><span>days</span></div><div><b id="tW">—</b><span>weeks</span></div><div><b id="tS">—</b><span>study days*</span></div></div><label class="field" for="tEx">Exam date<input type="date" id="tEx" value="'+esc(ex)+'"></label><p class="small muted">*Assumes 6 study days a week.</p></div>'+
  '<div class="card stack"><span class="eyebrow">Real attempts</span><h3>Your accuracy</h3><div class="big">'+(acc?acc.pct+'<small>%</small>':'—')+'</div><div class="bar"><i style="width:'+(acc?acc.pct:0)+'%"></i></div><p class="small muted">'+(acc?acc.n+' questions attempted · indicative grade '+EV.grade(acc.pct):'Answer questions to set your baseline. Only your real attempts are used.')+'</p><a class="btn sm" href="#questions-'+o.slug+'">Practise questions →</a></div>'+
  '<div class="card stack"><span class="eyebrow">Learning</span><h3>Notes learned</h3>'+(function(){var n=EV.notesOf(o).length,d=0;for(var i=0;i<n;i++)if(ST.topicsDone.indexOf(o.ref+'#n'+i)>=0)d++;return '<div class="big">'+d+'<small> / '+n+'</small></div><div class="bar"><i style="width:'+Math.round(100*d/Math.max(1,n))+'%"></i></div>';})()+'<a class="btn sm" href="#notes-'+o.slug+'">Open notes →</a></div></div>'+
  '<section class="sect" style="padding-top:30px"><div class="card stack"><span class="eyebrow">Grade planning</span><h3>Grade target calculator</h3><p class="small muted">Enter the percentages you scored on papers you have done. Leave future papers blank, choose a target, and see the average you need on the rest. '+(papers.some(function(p){return p.w===null})?'Papers without a published weighting count equally.':'')+'</p>'+
  '<p class="small muted">Untick papers you are not sitting. Shared folders list both syllabuses\' papers, and some papers are alternatives (for example Paper 5 or Paper 6).</p><div class="grid g3" id="gcIn">'+papers.map(function(p,i){return '<div class="field"><label class="row" style="gap:6px;color:var(--ivory)" for="gs'+i+'"><input type="checkbox" id="gs'+i+'" checked> '+esc(p.p)+(p.w!==null?' · '+p.w+'%':'')+'</label><span class="small muted" style="min-height:2.4em">'+esc(p.n||'')+'</span><label class="sr" for="gc'+i+'">Score for '+esc(p.p)+'</label><input type="number" min="0" max="100" id="gc'+i+'" placeholder="Score % (blank = not sat yet)"></div>';}).join('')+'</div>'+
  '<div class="row"><label class="field" for="gcT" style="min-width:160px">Target grade<select id="gcT"><option value="85">A* (about 85%)</option><option value="75" selected>A (about 75%)</option><option value="65">B (about 65%)</option><option value="55">C (about 55%)</option></select></label><div class="grow" id="gcOut" style="font-size:.95rem"></div></div><p class="small muted">Boundaries are typical, not official. Real grade thresholds change every series.</p></div></section>';
  b.innerHTML=h;
  function cd(){var v=$('#tEx').value;if(!v){['tD','tW','tS'].forEach(function(i){$('#'+i).textContent='—'});return;}var d=Math.max(0,Math.ceil((new Date(v+'T09:00:00')-new Date())/864e5));$('#tD').textContent=d;$('#tW').textContent=Math.floor(d/7);$('#tS').textContent=Math.round(d*6/7);}
  $('#tEx').addEventListener('change',function(){ST.exam[o.ref]=this.value;EV.save();cd();EV.toast('Exam date saved');});cd();
  function gc(){var tw=0,done=0,rem=0;var on=papers.filter(function(_,i){return $('#gs'+i).checked});papers.forEach(function(p,i){var sit=$('#gs'+i).checked;$('#gc'+i).disabled=!sit;if(!sit)return;var w=p.w!==null?p.w:100/Math.max(1,on.length);tw+=w;var v=$('#gc'+i).value;if(v!==''){done+=w*Math.min(100,Math.max(0,+v))/100;}else rem+=w;});
    var target=+$('#gcT').value*tw/100,need=rem?Math.ceil(100*(target-done)/rem):null,out=$('#gcOut');
    if(rem===tw){out.innerHTML='<span class="muted">Enter at least one paper score.</span>';return;}
    if(need===null){var pct=Math.round(100*done/tw);out.innerHTML='All papers entered: about <b>'+pct+'%</b> overall, indicative grade <b style="color:var(--gold)">'+EV.grade(pct)+'</b>.';return;}
    out.innerHTML=need<=0?'<b style="color:var(--ok)">You have already reached this target</b> on the papers so far.':need>100?'<b style="color:var(--bad)">Out of reach</b> with the remaining papers. Try the next grade down.':'You need an average of <b style="color:var(--gold)">'+need+'%</b> on the remaining papers.';}
  $('#gcIn').addEventListener('input',gc);$('#gcIn').addEventListener('change',gc);$('#gcT').addEventListener('change',gc);gc();
};
TAB.topics=function(o,b){
  var m=o.db;
  var h='<div class="hd"><div><h2 class="h2" style="margin:0;font-size:1.7rem">Mathematics 4024 topic engine</h2><p class="sub" style="margin-top:6px">'+esc(m.statusNote||'')+'</p></div><span class="pill ok">Full topic guide</span></div>';
  var tot=0,dn=0;m.chapters.forEach(function(c){c.topics.forEach(function(t){tot++;if(ST.topicsDone.indexOf('db:'+t.id)>=0)dn++;});});
  h+='<div class="card" style="margin-top:16px;display:grid;gap:8px"><div class="hd"><b>Overall progress</b><span>'+dn+' / '+tot+' topics complete</span></div><div class="bar"><i style="width:'+Math.round(100*dn/tot)+'%"></i></div></div>';
  h+='<div class="grid g3" style="margin-top:18px">'+m.chapters.map(function(c){return '<div class="card stack" style="gap:8px"><h3>'+esc(c.name)+'</h3>'+c.topics.map(function(t){var d=ST.topicsDone.indexOf('db:'+t.id)>=0;return '<a class="row" href="#topic-'+t.id.toLowerCase().replace(/[^a-z0-9]/g,'')+'" style="text-decoration:none;gap:8px;font-size:.86rem;padding:6px 0;border-top:1px solid var(--rim)"><span style="color:'+(d?'var(--ok)':'var(--faint)')+'">'+(d?'●':'○')+'</span><span class="grow">'+esc(t.name)+'</span><span class="small muted">'+(t.questions||[]).length+' Q</span></a>';}).join('')+'</div>';}).join('')+'</div>';
  h+='<section class="sect" style="padding-top:30px"><div class="grid g2"><div class="card stack"><h3>🧮 Formula bank</h3><p class="small muted">Every formula from every topic, with when to use it and the common mistake.</p><button class="btn sm" type="button" id="showF">Show formula bank</button><div id="fBank" hidden></div></div><div class="card stack"><h3>📕 Definitions bank</h3><label class="search"><span aria-hidden="true">⌕</span><span class="sr">Search definitions</span><input id="defQ" placeholder="Search definitions"></label><div id="defList" class="defs" style="max-height:360px;overflow:auto"></div></div></div></section>';
  b.innerHTML=h;
  var F=[],DF=[];m.chapters.forEach(function(c){c.topics.forEach(function(t){(t.formulas||[]).forEach(function(f){F.push(f)});(t.defs||[]).forEach(function(d){DF.push({d:d,t:t.name})});});});
  $('#showF').addEventListener('click',function(){var fb=$('#fBank');fb.hidden=!fb.hidden;this.textContent=fb.hidden?'Show formula bank':'Hide formula bank';if(!fb.innerHTML)fb.innerHTML='<div class="scrollx"><table class="tbl"><thead><tr><th>Formula</th><th>Meaning</th><th>When to use</th><th>Example</th><th>Common mistake</th></tr></thead><tbody>'+F.map(function(f){return '<tr><td class="code">'+esc(f[0])+'</td><td>'+esc(f[1])+'</td><td>'+esc(f[3])+'</td><td>'+esc(f[4])+'</td><td>'+esc(f[5])+'</td></tr>';}).join('')+'</tbody></table></div>';});
  function pd(q){q=(q||'').toLowerCase();$('#defList').innerHTML=DF.filter(function(x){return !q||(x.d[0]+' '+x.d[1]).toLowerCase().indexOf(q)>=0}).map(function(x){return '<div><b>'+esc(x.d[0])+'</b> — '+esc(x.d[1])+'<br><span class="small muted">'+esc(x.t)+'</span></div>';}).join('')||'<span class="muted small">No match.</span>';}
  $('#defQ').addEventListener('input',function(){pd(this.value)});pd('');
};

/* =================== TOPIC (Maths 4024 engine) =================== */
V.topic=function(el,r){
  var T=EV.DBTOPIC[r.id],t=T.t,c=T.c,o=EV.BYREF[T.ref],m=o.db,key=T.key,done=ST.topicsDone.indexOf(key)>=0;
  EV.ctxExtra='';EV.touchRecent(o.ref);
  var side='<nav class="tside" aria-label="Topics">'+m.chapters.map(function(cc){return '<h4>'+esc(cc.name)+'</h4>'+cc.topics.map(function(tt){var id=tt.id.toLowerCase().replace(/[^a-z0-9]/g,'');return '<a href="#topic-'+id+'" class="'+(tt===t?'on ':'')+(ST.topicsDone.indexOf('db:'+tt.id)>=0?'dn':'')+'"><i></i>'+esc(tt.name)+'</a>';}).join('');}).join('')+'</nav>';
  var h='<div class="in page"><a class="crumb" href="#topics-'+o.slug+'">← Mathematics 4024 topics</a><div class="topicLayout" style="margin-top:14px">'+side+'<div class="stack" style="gap:26px">';
  h+='<div class="pageHead" style="padding:0"><span class="eyebrow"><b>'+esc(c.name)+'</b> · topic learning page</span><h1 style="font-size:clamp(1.8rem,4vw,2.8rem)">'+esc(t.name)+'</h1><div class="row"><button class="btn '+(done?'ok':'gold')+'" type="button" id="tDone">'+(done?'✓ Topic complete':'Mark topic complete')+'</button><button class="btn teal" type="button" data-ask="Teach me this topic step by step, then quiz me.">Ask Knovo to teach this</button></div></div>';
  if(t.obj)h+='<section class="tsec"><h3>🎯 Learning objectives</h3><ul class="tlist">'+t.obj.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></section>';
  if(t.simple)h+='<section class="tsec"><h3>💡 The simple version</h3><div class="simple">'+esc(t.simple)+'</div></section>';
  if(t.detail)h+='<section class="tsec"><h3>📖 In detail</h3><div class="card rich">'+t.detail+'</div></section>';
  if(t.defs&&t.defs.length)h+='<section class="tsec"><h3>📕 Key definitions</h3><div class="defs">'+t.defs.map(function(d){return '<div><b>'+esc(d[0])+'</b> — '+esc(d[1])+'</div>';}).join('')+'</div></section>';
  if(t.rules&&t.rules.length)h+='<section class="tsec"><h3>📏 Rules</h3><ul class="tlist">'+t.rules.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></section>';
  if(t.formulas&&t.formulas.length)h+='<section class="tsec"><h3>🧮 Formulas</h3><div class="scrollx"><table class="tbl"><thead><tr><th>Formula</th><th>Meaning</th><th>When to use</th><th>Example</th></tr></thead><tbody>'+t.formulas.map(function(f){return '<tr><td class="code">'+esc(f[0])+'</td><td>'+esc(f[1])+'</td><td>'+esc(f[3])+'</td><td>'+esc(f[4])+'</td></tr>';}).join('')+'</tbody></table></div></section>';
  if(t.method&&t.method.length)h+='<section class="tsec"><h3>🪜 Method</h3><ol class="tlist">'+t.method.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol></section>';
  if(t.examples&&t.examples.length)h+='<section class="tsec"><h3>✍️ Worked examples</h3>'+t.examples.map(function(x,i){return '<div class="q"><div class="qh"><span class="pill gold">Example '+(i+1)+'</span></div><div class="qt">'+esc(x.q)+'</div><ol class="steps">'+(x.steps||[]).map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>'+(x.why?'<p class="small muted"><b>Why it works:</b> '+esc(x.why)+'</p>':'')+'</div>';}).join('')+'</section>';
  if(t.mistakes&&t.mistakes.length)h+='<section class="tsec"><h3>⚠️ Common mistakes</h3><div class="warn"><ul class="tlist">'+t.mistakes.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div></section>';
  if(t.tips&&t.tips.length)h+='<section class="tsec"><h3>🏆 Exam tips</h3><div class="okb"><ul class="tlist">'+t.tips.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div></section>';
  if(t.summary&&t.summary.length)h+='<section class="tsec"><h3>🧾 Summary</h3><ul class="tlist">'+t.summary.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></section>';
  if(t.cards&&t.cards.length)h+='<section class="tsec"><h3>🃏 Flashcards ('+t.cards.length+')</h3><div id="tDeck"></div></section>';
  if(t.questions&&t.questions.length)h+='<section class="tsec"><h3>📝 Exam questions ('+t.questions.length+')</h3>'+t.questions.map(function(x,i){return EV.qCard({id:'db:'+t.id+'#'+i,ref:o.ref,kind:'Question',q:x.q,steps:x.steps||[],a:x.ans||'',ms:x.ms||[],marks:x.marks,diff:x.diff,src:t.name},i+1);}).join('')+'</section>';
  h+='</div></div></div>';
  el.innerHTML=h;
  if(t.cards&&t.cards.length)EV.deck($('#tDeck'),t.cards.map(function(x,i){return {q:x.q,a:x.a,key:'db:'+t.id+'#c'+i}}),t.name);
  $('#tDone').addEventListener('click',function(){var on=EV.completeTopic(key,o.ref);this.className='btn '+(on?'ok':'gold');this.textContent=on?'✓ Topic complete':'Mark topic complete';var a=$('.tside a.on');if(a)a.classList.toggle('dn',on);});
};
})();

/* workshop card: early notice in the bell */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#wsBell');if(!b||!window.EV)return;var on=!EV.wsBell(b.dataset.ref);EV.setWsBell(b.dataset.ref,on);EV.toast(on?'🔔 Early notice is on. Check the bell at the top.':'Early notice turned off');EV.render();});
