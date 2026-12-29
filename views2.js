/* EduVerse new design — views part 2: dashboard, technique, mistakes, mock, papers, ranks, knovo, about, sign in, ideas */
(function(){
"use strict";
var EV=window.EV,$=EV.$,$$=EV.$$,esc=EV.esc,ST=EV.ST,V=EV.views;

/* Members-only pages show what they do before asking for sign-in */
function lockPage(el,title,text,preview){
  EV.afterSignin=(location.hash||'#home').slice(1); /* come back here after signing in */
  el.innerHTML='<div class="in page"><div style="position:relative;border-radius:24px;overflow:hidden;border:1px solid var(--rim);margin-top:10px"><div style="filter:blur(4px);opacity:.5;pointer-events:none;padding:24px" aria-hidden="true">'+preview+'</div><div style="position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:12px;text-align:center;padding:24px;background:linear-gradient(180deg,rgba(3,4,5,.2),rgba(3,4,5,.88))"><span class="eyebrow">Members only · free account</span><h2 class="h2" style="margin:0">'+esc(title)+'</h2><p class="muted" style="max-width:52ch">'+esc(text)+'</p><div class="row" style="justify-content:center"><a class="btn gold" href="#signin">Sign in to unlock</a><a class="btn" href="#signin">Create free account</a></div></div></div></div>';
}

/* =================== DASHBOARD =================== */
V.dashboard=function(el){
  setTimeout(function(){EV.streakPop();},80); /* the "streak ended" card, once, on the day a student comes back */
  var lp=EV.levelProgress(EV.shownXP()),b=EV.badges(),earned=b.filter(function(x){return x.ok}).length;
  var tq=ST.today.d===EV.today()?ST.today.q:0,open=ST.mistakes.filter(function(m){return !m.resolved}).length;
  var STARTERS=['olevel/phys5054','olevel/chem5070','olevel/math4024','olevel/bio5090','alevel/m9709','olevel/eng1123'].map(function(r){return EV.BYREF[r]}).filter(Boolean);
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow">My study dashboard'+(ST.profile?' · '+esc(ST.profile.name):'')+'</span><h1>Your progress</h1><p class="sub">Streaks, XP, mistakes and a quick way back into every subject. Everything here comes from what you actually do.</p></div>';
  h+='<div class="dashTop">'+
    '<div class="cell"><span class="eyebrow">Daily streak</span><div class="big">🔥 '+ST.streak.count+'<small> day'+(ST.streak.count===1?'':'s')+'</small></div><span class="small muted" id="dashBest">🏅 Best streak: <b>'+EV.bestStreak()+' day'+(EV.bestStreak()===1?'':'s')+'</b></span></div>'+
    '<div class="cell"><span class="eyebrow">Today</span><div class="big">'+tq+'<small> / '+ST.goal+'</small></div><label class="field" for="goal">Daily goal<select id="goal">'+[5,10,15,20,30].map(function(g){return '<option value="'+g+'"'+(g===ST.goal?' selected':'')+'>'+g+' questions</option>';}).join('')+'</select></label></div>'+
    '<div class="cell"><span class="eyebrow">Questions attempted</span><div class="big">'+ST.attempts.length+'</div><span class="small muted">across all subjects</span></div>'+
    '<a class="cell" href="#mistakes" style="text-decoration:none"><span class="eyebrow">Mistakes to review</span><div class="big" style="color:'+(open?'var(--bad)':'inherit')+'">'+open+'</div><span class="small muted">in your notebook →</span></a></div>';
  h+='<section class="sect" style="padding-top:28px"><div class="card stack"><div class="hd"><h3 style="font-size:1.3rem">⭐ Level '+lp.l+' · '+EV.shownXP()+' XP</h3><span class="pill gold">'+earned+' / '+b.length+' badges</span></div><div class="bar"><i style="width:'+lp.pct+'%"></i></div><p class="small muted">'+lp.pct+'% of the way to Level '+(lp.l+1)+' · XP comes from correct answers (+15 each, once per question), mastering a Maths topic (+50) and serious timed mocks (+100)</p>'+
    '<div class="badges">'+b.map(function(x){return '<div class="badge'+(x.ok?' on':'')+'"><span class="e">'+x.ic+'</span><b>'+esc(x.t)+'</b><span>'+esc(x.d)+'</span></div>';}).join('')+'</div><div class="row"><a class="btn sm" href="#ranks">🏆 Open XP leaderboard</a></div></div></section>';
  h+='<section class="sect" style="padding-top:18px">'+EV.wheelCard()+'</section>';
  var bySub={};ST.attempts.forEach(function(a){var s=bySub[a.ref]=bySub[a.ref]||{n:0,ok:0};s.n++;if(a.ok)s.ok++;});
  var refs=Object.keys(bySub).filter(function(r){return EV.BYREF[r]}).sort(function(a,b){return bySub[b].n-bySub[a].n});
  var read='<div class="card stack"><div class="hd"><h3>Readiness by subject</h3><span class="pill">From your attempts</span></div>';
  if(refs.length)read+=refs.map(function(r){var o=EV.BYREF[r],p=Math.round(100*bySub[r].ok/bySub[r].n),c=p>=70?'var(--ok)':p>=50?'var(--gold)':'var(--bad)';return '<a class="rrow" href="#questions-'+o.slug+'"><div class="nm"><b>'+o.s.icon+' '+esc(o.s.name)+'</b><span class="code">'+esc(o.s.code)+' · '+bySub[r].n+' attempts · '+EV.grade(p)+'</span></div><div class="bar"><i style="width:'+p+'%;background:'+c+'"></i></div><b class="r">'+p+'%</b></a>';}).join('');
  else{var pick=(ST.recent.length?ST.recent.map(function(r){return EV.BYREF[r]}).filter(Boolean):[]).concat(STARTERS).filter(function(o,i,a){return a.indexOf(o)===i}).slice(0,4);
    read+='<p class="small muted">Answer 5 questions in a subject and its readiness score appears here. Pick one to start:</p><div class="dRead">'+pick.map(function(o){return '<a class="ghostRow" href="#questions-'+o.slug+'"><span class="ic">'+o.s.icon+'</span><span><b style="font-size:.9rem">'+esc(o.s.name)+'</b> <span class="code muted">'+esc(o.s.code)+'</span><div class="gb"></div></span><span class="go">Practise →</span></a>';}).join('')+'</div>';}
  read+='</div>';
  var rec=ST.recent.map(function(r){return EV.BYREF[r]}).filter(Boolean).slice(0,5);
  var recH='<div class="card stack"><h3>Recent subjects</h3>'+(rec.length?'<div>'+rec.map(function(o){var n=EV.notesOf(o).length,d=0;for(var i=0;i<n;i++)if(ST.topicsDone.indexOf(o.ref+'#n'+i)>=0)d++;return '<a class="recRow" href="#overview-'+o.slug+'"><span class="ic">'+o.s.icon+'</span><span><b style="font-size:.88rem">'+esc(o.s.name)+'</b> <span class="code muted">'+esc(o.s.code)+'</span><small>'+d+' of '+n+' notes learned</small></span><span class="muted">→</span></a>';}).join('')+'</div>':'<p class="small muted">Nothing opened yet. Popular places to start:</p><div class="startGrid">'+STARTERS.slice(0,4).map(function(o){return '<a href="#overview-'+o.slug+'"><span>'+o.s.icon+'</span>'+esc(o.s.name)+' <span class="code muted">'+esc(o.s.code.split(' / ').pop())+'</span></a>';}).join('')+'</div>')+'</div>';
  var best=ST.mocks.reduce(function(m,x){return Math.max(m,x.pct)},0);
  var mockH='<div class="card stack"><div class="hd"><h3>Timed mocks</h3>'+(ST.mocks.length?'<span class="pill gold">Best '+best+'%</span>':'')+'</div>'+(ST.mocks.length?ST.mocks.slice().reverse().slice(0,4).map(function(m){return '<div class="row" style="justify-content:space-between;font-size:.84rem"><span>'+esc(m.subject)+' · '+esc(m.paper)+'</span><span class="pill gold">'+m.pct+'% · '+esc(m.grade)+'</span></div>';}).join(''):
    '<div class="watch"><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#191f27" stroke-width="8"/><circle cx="50" cy="50" r="42" fill="none" stroke="#f0b429" stroke-width="8" stroke-linecap="round" stroke-dasharray="263.9" stroke-dashoffset="198"/></svg><b>0:00</b></div><div class="stack" style="gap:6px"><span class="small">Sit a paper with a real countdown, then mark it against the solutions.</span><div class="row" style="gap:6px"><span class="pill gold">Up to +100 XP</span><span class="pill">⏱ Exam Ready badge</span></div></div></div>')+'<a class="btn sm gold" href="#mock">Sit a timed mock →</a></div>';
  h+='<section class="sect" style="padding-top:28px"><div class="twoCol">'+read+'<div class="stack">'+recH+mockH+'</div></div></section>';
  h+='<section class="sect" style="padding-top:28px"><div class="dataCard"><div class="ico">💾</div><div class="stack"><div><h3 style="font-size:1.15rem">Your study progress</h3><p class="small muted" style="margin-top:4px">Your streak, topics, mistakes and XP are saved on this device'+(ST.profile?', and your XP syncs to your account for genuine rankings.':'. Sign in to sync your XP to your account.')+'</p></div>'+
    '<div class="dataChips"><span><b>'+EV.shownXP()+'</b>XP</span><span><b>'+ST.attempts.length+'</b>attempts</span><span><b>'+ST.mistakes.length+'</b>mistakes</span><span><b>'+ST.topicsDone.length+'</b>topics learned</span><span><b>'+ST.chats.length+'</b>Knovo chats</span><span><b>'+ST.mocks.length+'</b>mocks</span></div>'+
    '<div class="row" id="resetRow"><button class="btn sm" type="button" id="resetA">Clear saved Knovo chats</button></div></div></div></section></div>';
  el.innerHTML=h;EV.wheelWire();
  $('#goal').addEventListener('change',function(){ST.goal=+this.value;EV.save();EV.toast('Daily goal set to '+ST.goal);EV.render();});
  $('#resetA').addEventListener('click',function(){$('#resetRow').innerHTML='<span class="small">This deletes your saved Knovo chats on this device. Your study progress and XP are kept.</span><button class="btn sm bad" type="button" id="resetY">Yes, clear chats</button><button class="btn sm" type="button" id="resetN">Cancel</button>';$('#resetY').addEventListener('click',function(){Object.keys(LIVE).forEach(drop);ST.chats=[];ST.chatCur='';EV.save();EV.toast('Knovo chats cleared');EV.render();});$('#resetN').addEventListener('click',function(){EV.render()});});
};

/* =================== TECHNIQUE (general) =================== */
V.technique=function(el){
  var withFmt=EV.SUBJ.filter(function(o){return !o.soon&&o.s.fmt});
  function card(n,t,d){return '<div class="card stack" style="gap:8px"><span class="eyebrow">'+n+'</span><h3 style="margin:0">'+t+'</h3><p class="small muted" style="margin:0">'+d+'</p></div>';}
  function list(items){return '<ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:7px">'+items.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul>';}
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow">Exam technique</span><h1>How marks are earned</h1><p class="sub">Knowing the content is half of the exam. The other half is giving the examiner exactly what the question asks for, in the time available. This guide applies to every subject.</p></div>'+
  '<div class="row" style="gap:8px;margin-bottom:22px"><a class="btn sm" href="#tq-principles">Principles</a><a class="btn sm" href="#tq-commands">Command words</a><a class="btn sm" href="#tq-ladder">Answer quality</a><a class="btn sm" href="#tq-time">Timing</a><a class="btn sm" href="#tq-check">Checklist</a><a class="btn sm" href="#tq-subjects">By subject</a></div>'+
  '<section id="tq-principles"><h2 class="h2" style="font-size:1.5rem;margin:0">Three principles</h2><div class="grid g3" style="margin-top:14px">'+
    card('01','Answer the command word','"State", "explain" and "evaluate" ask for three different answers. Identify the command word before you write anything.')+
    card('02','Match the marks','The mark allocation shows how much is expected. As a guide, plan one distinct, creditworthy point for each mark.')+
    card('03','Make it easy to credit','Show your working, give units, use the subject\'s own terms and refer to the data or case study in the question.')+
  '</div></section>'+
  '<section class="sect" id="tq-commands" style="padding-top:36px"><h2 class="h2" style="font-size:1.5rem;margin:0">Command words</h2><p class="sub">Each command word sets what a complete answer must contain.</p>'+EV.commandsTable()+'</section>'+
  '<section class="sect" id="tq-ladder" style="padding-top:36px"><h2 class="h2" style="font-size:1.5rem;margin:0">From a weak answer to a top-band answer</h2><p class="sub">The same question, answered at four levels. Use it for any extended "explain", "discuss" or "evaluate" question.</p><div style="margin-top:14px">'+EV.ladderHTML()+'</div></section>'+
  '<section class="sect" id="tq-time" style="padding-top:36px"><h2 class="h2" style="font-size:1.5rem;margin:0">Timing</h2><div class="grid g2" style="margin-top:14px"><div class="card stack"><h3 style="margin:0">Work out your pace</h3>'+list(['Divide the minutes on the paper by its total marks. That is your time per mark.','Multiply by the marks for each question to set a limit for it.','Keep the last five to ten minutes for checking.'])+'</div><div class="card stack"><h3 style="margin:0">When you are stuck</h3>'+list(['Write what you do know: method and working can earn marks without a final answer.','Mark the question, move on, and return at the end.','Never leave a multiple-choice question blank.'])+'</div></div></section>'+
  '<section class="sect" id="tq-check" style="padding-top:36px"><h2 class="h2" style="font-size:1.5rem;margin:0">Checklist</h2><div class="grid g3" style="margin-top:14px"><div class="card stack"><h3 style="margin:0">Before you write</h3>'+list(['Read the whole question, including any data.','Underline the command word and the marks.','Note the units and the form of answer required.'])+'</div><div class="card stack"><h3 style="margin:0">While you write</h3>'+list(['One point per sentence, in the subject\'s terms.','Show every step of a calculation.','Refer to the context you were given.'])+'</div><div class="card stack"><h3 style="margin:0">Before you hand in</h3>'+list(['Every question attempted.','Units, significant figures and labels checked.','For "evaluate": a justified conclusion is written.'])+'</div></div></section>'+
  '<section class="sect" id="tq-subjects" style="padding-top:36px"><h2 class="h2" style="font-size:1.5rem;margin:0">Technique by subject</h2><p class="sub">Paper format and specific advice for each subject.</p><div class="subjGrid">'+withFmt.map(function(o){return '<a class="subj" href="#technique-'+o.slug+'"><span class="ic">'+o.s.icon+'</span><b>'+esc(o.s.name)+' <span class="code muted">'+esc(o.s.code)+'</span></b><p>'+esc(EV.strip(o.s.fmt)).slice(0,140)+'…</p></a>';}).join('')+'</div></section></div>';
  $$('a[href^="#tq-"]',el).forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var t=document.getElementById(a.getAttribute('href').slice(1));if(t)t.scrollIntoView({behavior:'smooth',block:'start'});});});
};


/* =================== MISTAKES =================== */
V.mistakes=function(el){
  var act=ST.mistakes.filter(function(m){return !m.resolved}),res=ST.mistakes.filter(function(m){return m.resolved});
  var rate=ST.mistakes.length?Math.round(100*res.length/ST.mistakes.length):0;
  var cnt={};act.forEach(function(m){if(m.ref&&EV.BYREF[m.ref])cnt[m.ref]=(cnt[m.ref]||0)+1;});var pri=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]})[0];
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow"><b>Recover · Retry · Master</b></span><h1>Mistakes recovery</h1><p class="sub">Turn every lost mark into a next step. Retry a question and it resolves only when you get it right.</p></div>'+
  '<div class="dashTop"><div class="cell"><span class="eyebrow">Active reviews</span><div class="big">'+act.length+'</div></div><div class="cell"><span class="eyebrow">Resolved</span><div class="big">'+res.length+'</div></div><div class="cell"><span class="eyebrow">Recovery rate</span><div class="big">'+rate+'<small>%</small></div></div><div class="cell"><span class="eyebrow">Priority subject</span><div style="font-weight:700;font-size:1rem">'+(pri?esc(EV.BYREF[pri].s.name+' '+EV.BYREF[pri].s.code):'No open priority')+'</div></div></div>'+
  '<div class="row" style="margin-top:18px"><button class="btn teal" type="button" id="plan"'+(act.length?'':' disabled')+'>✦ Build my recovery plan with Knovo</button></div>';
  if(!ST.mistakes.length)h+='<div class="empty" style="margin-top:20px"><b>No mistakes recorded yet</b><span>Answer some questions. Anything you mark as missed, in practice, the daily quiz or a mock, is collected here.</span><a class="btn gold sm" href="#qualifications">Practise a subject</a></div>';
  else h+='<div class="mist" style="margin-top:20px" id="mList">'+act.concat(res).map(function(m){var o=EV.BYREF[m.ref];return '<div class="mi'+(m.resolved?' res':'')+'" data-mid="'+esc(m.id)+'"><div class="row"><span class="pill gold">'+(o?o.s.icon+' '+esc(o.s.name)+' '+esc(o.s.code):'')+'</span><span class="pill">'+esc(m.src||'')+'</span>'+(m.misses>1?'<span class="pill bad">Missed '+m.misses+'×</span>':'')+(m.resolved?'<span class="pill ok">Resolved</span>':'')+'</div><div style="font-size:.98rem">'+esc(m.q)+'</div><div class="reveal ans" hidden style="padding:10px 12px;border-radius:10px;background:var(--goldsoft);border:1px solid var(--goldline);font-size:.88rem">'+(m.steps&&m.steps.length?'<ol style="margin:0 0 6px;padding-left:18px">'+m.steps.map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>':'')+'<b>Answer:</b> '+esc(m.a||'See the worked solution in the subject.')+'</div><div class="acts">'+(m.resolved?'':'<button class="btn sm" type="button" data-mr>Retry · show answer</button><button class="btn sm ok" type="button" data-mok>✓ Got it now</button><button class="btn sm bad" type="button" data-mno>✗ Still wrong</button>')+'<button class="btn sm teal" type="button" data-mask>Ask Knovo why</button><button class="btn sm ghost" type="button" data-mdel>Remove</button></div></div>';}).join('')+'</div>';
  h+='</div>';el.innerHTML=h;
  var pb=$('#plan');if(pb)pb.addEventListener('click',function(){var list=act.slice(0,12).map(function(m,i){var o=EV.BYREF[m.ref];return (i+1)+'. ['+(o?o.s.name+' '+o.s.code:'')+'] '+m.q;}).join('\n');EV.askKnovo('Build me a 7-day recovery plan for these questions I got wrong. Group them by topic, explain the misconception behind each group in one line, and give daily actions:\n\n'+list,'Mistakes notebook with '+act.length+' open items');});
  var L=$('#mList');if(!L)return;
  L.addEventListener('click',function(e){var card=e.target.closest('[data-mid]');if(!card)return;var m=ST.mistakes.find(function(x){return x.id===card.dataset.mid});if(!m)return;
    if(e.target.closest('[data-mr]')){card.querySelector('.reveal').hidden=false;return;}
    if(e.target.closest('[data-mok]')||e.target.closest('[data-mno]')){EV.attempt(m,!!e.target.closest('[data-mok]'));EV.render();return;}
    if(e.target.closest('[data-mask]')){EV.askKnovo('I got this question wrong. Diagnose the likely misconception, explain the correct method, then give me a similar question to retry:\n\n'+m.q+(m.a?'\n\nCorrect answer: '+m.a:''),'Mistake: '+m.q);return;}
    if(e.target.closest('[data-mdel]')){ST.mistakes=ST.mistakes.filter(function(x){return x!==m});EV.save();EV.render();}
  });
};

/* =================== MOCK EXAM =================== */
var MOCK=null,mockTimer=null;
/* imock.js (interactive timed mocks) moves the Mock page between its own stages through this */
EV.mockState=function(v){if(arguments.length)MOCK=v;return MOCK;};
function imN(o){return EV.imock?EV.imock.count(o):0;}
EV.openMock=function(ref){MOCK={stage:'paper',ref:ref};if(location.hash==='#mock')EV.render();else location.hash='#mock';window.scrollTo(0,0);};
function parseDur(t){t=String(t||'');var h=t.match(/(\d+(?:\.\d+)?)\s*h/i),m=t.match(/(\d+)\s*m(?:in(?:ute)?s?)?\b/i),mins=0;if(h)mins+=parseFloat(h[1])*60;if(m)mins+=parseInt(m[1],10);return mins||60;}
function fmt(s){var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(x).padStart(2,'0');}
/* Mock papers are FREE for every member: challenge mocks, full yearly practice papers, mixed-topic tests and
   full-syllabus assessments. Only the topical material (Papers section, topical banks, topic tests) is Pro. */
var MOCK_CATS=[['mockpapers','📝 Mock papers · question paper + mark scheme (open side by side)'],['yearly','🗓 Full-length practice papers + marking schemes'],['mixed','🔀 Mixed-topic tests + marking schemes'],['assess','🎓 Full-syllabus assessment + marking guide']];
function mockPdfN(o){var n=0;if(o.res)MOCK_CATS.forEach(function(c){n+=(o.res[c[0]]||[]).length;});return n;}
function mockSubs(){return EV.SUBJ.filter(function(o){return !o.soon&&(imN(o)||EV.allQuestions(o).length||mockPdfN(o))});}
function mockMatch(o,q){return !q||(o.s.name+' '+o.s.code+' '+o.s.board+' '+(o.lk.indexOf('alevel')===0?'A Level':'O Level IGCSE')+' '+(o.lk==='alevel_edx'?'pearson edexcel':'cambridge')).toLowerCase().indexOf(q)>=0;}
EV.mkQ='';
function mockGroups(card,q){
  var G=[['olevel','O Level / IGCSE'],['alevel','A Level · Cambridge'],['alevel_edx','A Level · Pearson Edexcel']],subs=mockSubs().filter(function(o){return mockMatch(o,q);}),out='';
  if(!subs.length)return '<div class="empty" style="margin-top:28px"><b>No matching subjects</b><span>Try a subject name, syllabus code, board, "O Level" or "A Level".</span><button class="btn gold sm" type="button" data-mkclear>Clear search</button></div>';
  G.forEach(function(g){var f=subs.filter(function(o){return o.lk===g[0];});if(!f.length)return;
    var n=0;f.forEach(function(o){n+=mockPdfN(o);});
    out+='<section style="margin-top:26px"><div class="ppLevelHead"><h2>'+g[1]+'</h2><p>'+f.length+' subject'+(f.length===1?'':'s')+(n?' · '+n+' mock paper PDFs, each with its own mark scheme':'')+'</p></div><div class="subjGrid">'+f.map(card).join('')+'</div></section>';});
  var rest=subs.filter(function(o){return !G.some(function(g){return g[0]===o.lk;});});
  if(rest.length)out+='<section style="margin-top:26px"><div class="ppLevelHead"><h2>Other</h2></div><div class="subjGrid">'+rest.map(card).join('')+'</div></section>';
  return out;
}
V.mock=function(el){
  if(!ST.profile){lockPage(el,'Timed mock exams','Full timed mock exams with a real countdown and mark schemes are member material. Sign in to sit a paper under exam conditions.','<div class="grid g3">'+mockSubs().slice(0,6).map(function(o){return '<div class="card"><b>'+o.s.icon+' '+esc(o.s.name)+'</b><p class="small muted">'+o.s.papers.length+' papers</p></div>';}).join('')+'</div>');return;}
  clearInterval(mockTimer);
  var st=MOCK?MOCK.stage:'subject';
  if(st==='paper')return mockPapers(el);
  if(st==='run')return mockRun(el);
  if(st==='mark')return mockMark(el);
  if(st==='result')return mockResult(el);
  if((st==='irun'||st==='imark')&&EV.imock)return EV.imock.view(el,st);
  var mockCard=function(o){return '<button class="subj" type="button" data-pick="'+o.ref+'" style="text-align:left;border:1px solid var(--rim);font:inherit;color:inherit;cursor:pointer"><span class="ic">'+o.s.icon+'</span><b>'+esc(o.s.name)+' <span class="code muted">'+esc(o.s.code)+'</span></b><span>'+(imN(o)?imN(o)+' interactive timed mock'+(imN(o)>1?'s':''):o.s.papers.length+' papers')+(mockPdfN(o)?' · '+mockPdfN(o)+' free mock PDF'+(mockPdfN(o)>1?'s':''):'')+'</span></button>';};
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow">Timed mock exam</span><h1>Sit a paper under exam conditions</h1><p class="sub">Pick a subject, then a paper. A real countdown runs while you work; at zero the paper submits itself. Multiple choice is marked for you; written answers you mark against the paper\'s own mark scheme. <b>Mock papers are free</b> with your account.</p></div>'+(EV.imock?EV.imock.resumeHTML():'')+'<form class="ppSearch" role="search" id="mkF"><label class="field" for="mkQ">Find a subject<input id="mkQ" type="search" autocomplete="off" placeholder="Search Mathematics, 0580, Cambridge, O Level…" value="'+esc(EV.mkQ)+'"></label><button class="btn gold" type="submit">Search</button><button class="btn" type="button" id="mkClear">Clear</button></form><div id="mkRes">'+mockGroups(mockCard,EV.mkQ.trim().toLowerCase())+'</div>';
  if(ST.mocks.length)h+='<section class="sect" style="padding-top:36px"><h2 class="h2" style="font-size:1.4rem;margin:0">Past mocks ('+ST.mocks.length+')</h2><div class="stack" style="margin-top:14px">'+ST.mocks.slice().reverse().map(function(m){return '<div class="card row" style="padding:14px 18px"><span class="grow"><b>'+esc(m.subject)+'</b> · '+esc(m.paper)+' <span class="small muted">'+esc(m.date)+'</span></span><span class="pill">'+m.score+'/'+m.total+' · '+m.pct+'%</span><span class="pill ok">Grade '+esc(m.grade)+'</span></div>';}).join('')+'</div></section>';
  el.innerHTML=h+'</div>';
  function mkPaint(){var q=EV.mkQ.trim().toLowerCase();$('#mkRes',el).innerHTML=mockGroups(mockCard,q);}
  $('#mkQ',el).addEventListener('input',function(){EV.mkQ=this.value;mkPaint();});
  $('#mkF',el).addEventListener('submit',function(e){e.preventDefault();EV.mkQ=$('#mkQ',el).value;mkPaint();});
  $('#mkClear',el).addEventListener('click',function(){EV.mkQ='';$('#mkQ',el).value='';mkPaint();$('#mkQ',el).focus();});
  el.firstElementChild.addEventListener('click',function(e){if(!EV.imock)return;var r=e.target.closest('[data-imresume]');if(r){EV.imock.resume(r);return;}if(e.target.closest('[data-imdiscard]')){EV.imock.discard();var x=$('#imResume',el);if(x)x.remove();EV.toast('Unfinished mock discarded');}});
  $('#mkRes',el).addEventListener('click',function(e){
    if(e.target.closest('[data-mkclear]')){EV.mkQ='';$('#mkQ',el).value='';mkPaint();return;}
    var b=e.target.closest('[data-pick]');if(!b)return;MOCK={stage:'paper',ref:b.dataset.pick};EV.render();window.scrollTo(0,0);});
};
function mockPapers(el){
  var o=EV.BYREF[MOCK.ref];
  var h='<div class="in page"><button class="crumb" type="button" id="mBack" style="border:0;background:none;padding:0">← All subjects</button><div class="pageHead" style="margin-top:10px"><span class="eyebrow">'+esc(o.s.board)+'</span><h1>'+o.s.icon+' '+esc(o.s.name)+' · choose your paper</h1></div>';
  var IMH=EV.imock?EV.imock.section(o):'';
  h+=IMH;
  if(mockPdfN(o))h+=(IMH?'<h2 class="h2" style="font-size:1.4rem;margin:30px 0 14px">The same papers as PDFs</h2>':'')+'<div class="stack" style="gap:22px">'+MOCK_CATS.filter(function(c){return o.res[c[0]]&&o.res[c[0]].length}).map(function(c){return '<div class="libGroup"><h3>'+c[1]+' <span class="pill ok">Free</span></h3>'+o.res[c[0]].map(EV.pdfRow).join('')+'</div>';}).join('')+'</div>';
  if(!IMH&&EV.allQuestions(o).length)h+='<section class="sect" style="padding-top:28px"><h2 class="h2" style="font-size:1.4rem;margin:0">Interactive timed papers</h2><p class="sub">The timer follows the paper\'s stated duration. Questions are drawn from this subject\'s question pool.</p><label class="field" for="mLen" style="max-width:260px;margin-top:12px">Timer<select id="mLen"><option value="real">Real paper duration</option><option value="15">15-minute practice run</option><option value="1">1-minute test of auto-submit</option></select></label><div class="stack" style="margin-top:14px">'+
    o.s.papers.map(function(p,i){return '<div class="card row"><span class="grow"><b>'+esc(p.p)+'</b> — '+esc(p.n||'')+'<br><span class="small muted">'+[p.t,p.m,p.w].filter(Boolean).map(esc).join(' · ')+'</span></span><button class="btn gold" type="button" data-start="'+i+'">Start mock →</button></div>';}).join('')+'</div></section>';
  h+='</div>';
  el.innerHTML=h;
  if(IMH)EV.imock.wire(el,o);
  $('#mBack').addEventListener('click',function(){MOCK=null;EV.render();});
  $$('[data-start]',el).forEach(function(b){b.addEventListener('click',function(){
    var p=o.s.papers[+b.dataset.start],len=$('#mLen').value,mins=len==='real'?parseDur(p.t):+len;
    var qs=EV.allQuestions(o).sort(function(){return Math.random()-.5}).slice(0,15);
    MOCK={stage:'run',ref:o.ref,paper:p,qs:qs,i:0,flags:{},ans:{},marks:{},startAt:Date.now(),mins:mins,endAt:Date.now()+mins*60000};
    EV.mockRunning=true;EV.render();window.scrollTo(0,0);});});
}
function mockSubmit(){clearInterval(mockTimer);if(!MOCK||MOCK.stage!=='run')return;MOCK.stage='mark';EV.mockRunning=false;EV.render();window.scrollTo(0,0);}
function mockRun(el){
  var o=EV.BYREF[MOCK.ref],q=MOCK.qs[MOCK.i];
  var h='<div class="in page"><div class="mockBar"><span class="clock" id="clock">--:--</span><span class="grow small"><b>'+esc(o.s.name)+' '+esc(o.s.code)+'</b> · '+esc(MOCK.paper.p)+' · question '+(MOCK.i+1)+' of '+MOCK.qs.length+'</span><button class="btn sm gold" type="button" id="mSub">Submit paper</button></div>'+
    '<div class="qnav" style="margin-bottom:16px">'+MOCK.qs.map(function(_,j){return '<button type="button" data-j="'+j+'" class="'+(j===MOCK.i?'cur ':'')+(MOCK.ans[j]?'ans ':'')+(MOCK.flags[j]?'fl':'')+'" aria-label="Question '+(j+1)+'">'+(j+1)+'</button>';}).join('')+'</div>'+
    '<div class="q"><div class="qh"><span class="pill gold">Question '+(MOCK.i+1)+'</span>'+(q.marks?'<span class="pill">'+q.marks+' marks</span>':'')+'<span class="small muted">'+esc(q.t||q.kind)+'</span></div><div class="qt" style="font-size:1.05rem">'+esc(q.q)+'</div><label class="field" for="mAns">Your answer (working counts)<textarea id="mAns" placeholder="Write your working and answer here">'+esc(MOCK.ans[MOCK.i]||'')+'</textarea></label>'+
    '<div class="row"><button class="btn sm" type="button" id="mPrev"'+(MOCK.i?'':' disabled')+'>← Previous</button><button class="btn sm '+(MOCK.flags[MOCK.i]?'bad':'')+'" type="button" id="mFlag">'+(MOCK.flags[MOCK.i]?'⚑ Flagged':'⚐ Flag for review')+'</button><button class="btn sm gold" type="button" id="mNext">'+(MOCK.i<MOCK.qs.length-1?'Next →':'Finish & submit')+'</button></div></div>'+
    '<p class="small muted" style="margin-top:14px">Answers stay hidden until you submit. Knovo is switched off during a mock.</p></div>';
  el.innerHTML=h;
  var ta=$('#mAns');ta.addEventListener('input',function(){MOCK.ans[MOCK.i]=ta.value;});
  function go(j){MOCK.ans[MOCK.i]=ta.value;MOCK.i=j;EV.render();}
  $$('.qnav button',el).forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.j)});});
  $('#mPrev').addEventListener('click',function(){go(MOCK.i-1)});
  $('#mNext').addEventListener('click',function(){if(MOCK.i<MOCK.qs.length-1)go(MOCK.i+1);else{MOCK.ans[MOCK.i]=ta.value;mockSubmit();}});
  $('#mFlag').addEventListener('click',function(){MOCK.flags[MOCK.i]=!MOCK.flags[MOCK.i];MOCK.ans[MOCK.i]=ta.value;EV.render();});
  $('#mSub').addEventListener('click',function(){MOCK.ans[MOCK.i]=ta.value;mockSubmit();});
  function tick(){var s=Math.max(0,Math.round((MOCK.endAt-Date.now())/1000)),c=$('#clock');if(c){c.textContent=fmt(s);c.classList.toggle('low',s<60);}if(s<=0){EV.toast('Time! Your paper was submitted.');mockSubmit();}}
  tick();mockTimer=setInterval(tick,1000);
  EV.cleanup=function(){clearInterval(mockTimer);};
}
function mockMark(el){
  var o=EV.BYREF[MOCK.ref];
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow">Mark your paper</span><h1>Self-mark against the solutions</h1><p class="sub">For each question, compare your answer with the worked solution and award marks honestly. Structured questions without published marks are out of 4.</p></div><div class="stack">'+
    MOCK.qs.map(function(q,j){var mx=q.marks||4,cur=MOCK.marks[j];return '<div class="q"><div class="qh"><span class="pill gold">Question '+(j+1)+'</span><span class="pill">'+mx+' marks</span>'+(MOCK.flags[j]?'<span class="pill bad">Flagged</span>':'')+'</div><div class="qt">'+esc(q.q)+'</div><div class="field">Your answer<div style="padding:10px 12px;border-radius:10px;background:var(--deck2);font-size:.9rem;white-space:pre-wrap;color:var(--ivory)">'+(MOCK.ans[j]?esc(MOCK.ans[j]):'<span class="muted">No answer written</span>')+'</div></div><div class="reveal">'+(q.steps&&q.steps.length?'<ol class="steps">'+q.steps.map(function(s){return '<li>'+esc(s)+'</li>';}).join('')+'</ol>':'')+(q.a?'<div class="ans"><b>Answer:</b> '+esc(q.a)+'</div>':'')+(q.ms&&q.ms.length?'<ul class="ms"><b>Mark scheme</b>'+q.ms.map(function(m){return '<li>'+esc(m)+'</li>';}).join('')+'</ul>':'')+'</div><div class="row"><span class="small muted">Marks awarded:</span><div class="markOpts" data-j="'+j+'">'+Array.from({length:mx+1},function(_,k){return '<button type="button" data-m="'+k+'" class="'+(cur===k?'on':'')+'">'+k+'</button>';}).join('')+'</div></div></div>';}).join('')+
    '</div><div class="row" style="margin-top:18px"><button class="btn gold" type="button" id="mFin">See my result →</button><span class="small muted" id="mLeft"></span></div></div>';
  el.innerHTML=h;
  function left(){var n=MOCK.qs.filter(function(_,j){return MOCK.marks[j]==null}).length;$('#mLeft').textContent=n?n+' question'+(n>1?'s':'')+' still to mark':'All marked';}
  $$('.markOpts',el).forEach(function(g){g.addEventListener('click',function(e){var b=e.target.closest('[data-m]');if(!b)return;MOCK.marks[+g.dataset.j]=+b.dataset.m;$$('button',g).forEach(function(x){x.classList.toggle('on',x===b)});left();});});
  left();
  $('#mFin').addEventListener('click',function(){
    var score=0,total=0;MOCK.qs.forEach(function(q,j){var mx=q.marks||4;total+=mx;score+=MOCK.marks[j]||0;if((MOCK.marks[j]||0)<mx/2)EV.attempt(Object.assign({},q,{src:'Mock exam'}),false);else EV.attempt(q,true);});
    var pct=Math.round(100*score/total);
    MOCK.result={score:score,total:total,pct:pct,grade:EV.grade(pct)};
    var mts=Date.now();ST.mocks.push({ref:o.ref,subject:o.s.name+' '+o.s.code,paper:MOCK.paper.p,score:score,total:total,pct:pct,grade:EV.grade(pct),date:new Date().toLocaleDateString(),ts:mts});
    /* XP only for a serious attempt: half the time used, 40%+ scored, once per paper each week */
    var used=(Date.now()-(MOCK.startAt||Date.now()))/60000,wk=Math.floor((Date.now()/864e5+3)/7);
    MOCK.result.xp=(used>=(MOCK.mins||60)/2&&pct>=40)?EV.earn('mock','exam:'+o.ref+':'+MOCK.paper.p+':w'+wk,false):0;
    MOCK.result.xpWhy=MOCK.result.xp?'':(used<(MOCK.mins||60)/2?'Mock XP needs at least half the paper time.':pct<40?'Mock XP needs a score of 40% or more.':'Mock XP for this paper was already earned this week.');
    EV.save();MOCK.stage='result';EV.render();window.scrollTo(0,0);});
}
function mockResult(el){
  var o=EV.BYREF[MOCK.ref],R=MOCK.result;
  el.innerHTML='<div class="in page"><div class="card" style="display:grid;gap:16px;justify-items:center;text-align:center;padding:44px 24px;margin-top:20px;background:radial-gradient(500px 260px at 50% 0%,rgba(240,180,41,.15),transparent 70%),var(--deck)"><span class="eyebrow">'+esc(o.s.name+' '+o.s.code)+' · '+esc(MOCK.paper.p)+'</span><div class="gradeBig">'+esc(R.grade)+'</div><div class="big">'+R.score+'<small> / '+R.total+' · '+R.pct+'%</small></div><p class="muted" style="max-width:52ch">Indicative grade from typical boundaries. '+(R.xp?'+'+R.xp+' XP earned. ':esc(R.xpWhy||'')+' ')+'Questions where you scored under half went to your Mistakes notebook.</p><div class="row" style="justify-content:center"><a class="btn gold" href="#mistakes">Review mistakes</a><button class="btn" type="button" id="mAgain">Sit another mock</button>'+EV.shareBtn({k:'mock',e:'🏅',ey:esc(o.s.name)+' mock',b:R.pct+'%',bs:'Grade '+R.grade,l:'I scored '+R.score+' / '+R.total+' in a timed '+o.s.name+' mock on EduVerse.',a:'#f0b429'}).replace('btn sm shareBtn','btn shareBtn')+'<button class="btn teal" type="button" data-ask="I just scored '+R.pct+'% on a '+esc(o.s.name)+' mock. Give me 3 specific things to fix before my next attempt.">Ask Knovo what to fix</button></div></div></div>';
  $('#mAgain').addEventListener('click',function(){MOCK=null;EV.render();});
}

/* =================== PAPERS =================== */
/* Papers: same structure as the live site (search → O Level / A Level groups → subject paper page) */
function ppLevel(o){return o.lk.indexOf('alevel')===0?'A Level':'O Level';}
function topicalN(o){return o.res&&o.res.compiled?o.res.compiled.filter(function(it){return !it.practice&&EVLive.canOpenPaid(it.f);}).length:0;}
function practiceN(o){return o.res&&o.res.compiled?o.res.compiled.filter(function(it){return it.practice&&EVLive.canOpenPaid(it.f);}).length:0;}
EV.ppQ='';
/* The Papers section (topical past papers) is a Pro area: only the owner and Pro accounts can open it.
   Nothing is on sale: Pro can only be given by the owner (Admin → Gift EduVerse Pro). */
function papersLocked(el){
  if(EVLive.isPro()||EVLive.hasPaperAccess())return false; /* a plan, or at least one paper the owner opened for this account */
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow">📄 Past papers · <b>sold one by one</b></span><h1>Past papers</h1><p class="sub">Topical past papers for every subject, organised topic by topic.</p></div>'+
  '<div class="empty" style="margin-top:10px;padding:48px 24px"><div style="font-size:2.6rem" aria-hidden="true">🔒</div><b>Topical past papers are not on sale yet</b><span style="max-width:56ch">Each paper will be bought on its own, so you only pay for the ones you need. They are not open to students yet and nothing can be bought on this site, so this section is locked for now. Mock papers, timed mocks, notes, study books, flashcards, question practice and Knovo all stay free with your account.</span><div class="row" style="justify-content:center"><a class="btn gold" href="#mock">Open the free mock papers</a><a class="btn" href="#qualifications">Keep studying</a></div></div></div>';
  return true;
}
V.papers=function(el){
  if(papersLocked(el))return;
  var subs=EV.SUBJ.filter(function(o){return !o.soon});
  el.innerHTML='<div class="in page"><a class="crumb" href="#store">← Store</a><div class="pageHead" style="margin-top:10px"><span class="eyebrow">📄 Past papers</span><h1>Past papers</h1><p class="sub">Find your subject and open its topical past papers, organised topic by topic. Full mock papers are free in the <a href="#mock">Mock area</a>.</p></div>'+
    '<form class="ppSearch" role="search" id="ppF"><label class="field" for="ppQ">Find a subject<input id="ppQ" type="search" autocomplete="off" placeholder="Search Mathematics, 0580, Cambridge, O Level…" value="'+esc(EV.ppQ)+'"></label><button class="btn gold" type="submit">Search</button><button class="btn" type="button" id="ppClear">Clear</button></form>'+
    '<div class="ppMeta" id="ppMeta" aria-live="polite"></div>'+
    '<div class="ppIntro"><b>⭐ Plan holders area</b><span>'+(EVLive.isPro()?'Your account can open every paper here.':'Your account has been given access to particular papers. Only those are shown as available.')+' Nothing is on sale and the site takes no payments.</span></div><div id="ppRes"></div></div>';
  function match(o,q){return !q||(o.s.name+' '+o.s.code+' '+o.s.board+' '+ppLevel(o)+' '+(o.lk==='alevel_edx'?'pearson edexcel':'cambridge')).toLowerCase().indexOf(q)>=0;}
  function card(o){var n=topicalN(o),pn=practiceN(o);return '<a class="ppCard" href="#papers-'+o.slug+'"><div class="row" style="gap:6px"><span class="pill">'+esc(o.s.board)+'</span><span class="pill gold code">'+esc(o.s.code)+'</span></div><div class="t"><span>'+o.s.icon+'</span><b>'+esc(o.s.name)+'</b></div><div class="foot"><span>'+(n?n+' topical paper'+(n>1?'s':'')+(pn?' · '+pn+' practice paper'+(pn>1?'s':''):'')+' available':pn?pn+' EduVerse practice paper'+(pn>1?'s':'')+' available':'Topical papers being prepared')+'</span><span>→</span></div></a>';}
  function paint(){var q=EV.ppQ.trim().toLowerCase(),f=subs.filter(function(o){return match(o,q)}),out='';
    if(!f.length)out='<div class="empty" style="margin-top:28px"><b>No matching subjects</b><span>Try a subject name, syllabus code, board, "O Level" or "A Level".</span><button class="btn gold sm" type="button" data-ppclear>Clear search</button></div>';
    [['olevel','O Level / IGCSE','Including Cambridge IGCSE subjects'],['alevel','A Level · Cambridge','Cambridge International AS & A Level'],['alevel_edx','A Level · Pearson Edexcel','Pearson Edexcel International A Level']].forEach(function(L){var g=f.filter(function(o){return o.lk===L[0]});if(!g.length)return;
      out+='<section><div class="ppLevelHead"><h2>'+L[1]+'</h2><p>'+L[2]+' · '+g.length+' subject'+(g.length===1?'':'s')+'</p></div><div class="grid g3">'+g.map(card).join('')+'</div></section>';});
    $('#ppRes').innerHTML=out;$('#ppMeta').textContent=q?f.length+' matching subject'+(f.length===1?'':'s'):'Search by subject name, syllabus code, board or qualification.';}
  $('#ppQ').addEventListener('input',function(){EV.ppQ=this.value;paint();});
  $('#ppF').addEventListener('submit',function(e){e.preventDefault();EV.ppQ=$('#ppQ').value;paint();});
  function clear(){EV.ppQ='';$('#ppQ').value='';paint();$('#ppQ').focus();}
  $('#ppClear').addEventListener('click',clear);el.addEventListener('click',function(e){if(e.target.closest('[data-ppclear]'))clear();});
  paint();
};
V.paperSubj=function(el,r){
  if(papersLocked(el))return;
  var o=r.o,s=o.s,res=o.res||{},pay='';
  var h='<div class="in page"><a class="crumb" href="#papers">← All subjects</a><div class="pageHead" style="margin-top:10px"><span class="eyebrow">📄 Past papers · '+esc(s.board)+'</span><h1 style="font-size:clamp(1.9rem,4.4vw,3rem)">'+s.icon+' '+esc(s.name)+' <span class="code" style="font-size:.45em;color:var(--gold)">'+esc(s.code)+'</span></h1><p class="sub">Topical past papers, topic by topic, and EduVerse practice papers. Attempt first, then check the mark scheme and self-mark honestly.</p></div>'+pay;
  var comp=(res.compiled||[]).filter(function(it){return EVLive.canOpenPaid(it.f);}),hidden=(res.compiled||[]).length-comp.length;
  var hasPdf=!!comp.length,freeN=mockPdfN(o);
  /* two groups: topical past papers, and EduVerse's own practice papers (clearly named so nobody takes them for past papers) */
  var past=comp.filter(function(it){return !it.practice;}),prac=comp.filter(function(it){return it.practice;});
  if(past.length)h+='<section class="sect" style="padding-top:28px"><div class="libGroup"><h3>📑 Topical past papers (PDF) <span class="pill">Topic by topic</span></h3>'+past.map(EV.pdfRow).join('')+'</div></section>';
  if(prac.length)h+='<section class="sect" style="padding-top:'+(past.length?'18':'28')+'px"><div class="libGroup"><h3>✍️ EduVerse Practice Papers (PDF) <span class="pill gold">Not past papers</span></h3><p class="small muted" style="margin:0 0 6px">Original questions written by EduVerse in the style of each paper, covering every topic, with the mark scheme below the questions. They are extra practice and are not Cambridge or Pearson past papers.</p>'+prac.map(EV.pdfRow).join('')+'</div></section>';
  if(comp.length&&hidden)h+='<p class="small muted" style="margin:10px 0 0">'+hidden+' more paper'+(hidden>1?'s':'')+' in this subject '+(hidden>1?'are':'is')+' for plan holders.</p>';
  if(hasPdf)h+='<div class="noteBox" style="margin-top:22px"><b>'+(freeN?freeN+' full mock paper PDF'+(freeN>1?'s':'')+' for this subject '+(freeN>1?'are':'is')+' free in the Mock area.':'Want a full paper under exam conditions?')+'</b><br>The papers above are ready to use now.<div class="row" style="margin-top:12px"><a class="btn gold sm" href="#mock">⏱ Open the Mock area</a><a class="btn sm" href="#overview-'+o.slug+'">📖 Open the '+esc(s.name)+' hub</a></div></div>';
  else h+='<div class="empty" style="margin-top:28px"><span style="font-size:2.4rem">📄</span><b>'+(hidden?'The topical papers for this subject are not on sale yet.':'No topical past papers added yet for this subject. They will be added soon.')+'</b><span>'+(freeN?freeN+' full mock paper PDF'+(freeN>1?'s are':' is')+' ready now, free, in the Mock area.':'Topical papers for '+esc(s.name)+' ('+esc(s.code)+') will appear here once they are added.')+'</span><div class="row" style="justify-content:center"><a class="btn gold sm" href="#mock">⏱ Sit a timed mock instead</a><a class="btn sm" href="#overview-'+o.slug+'">📖 Open the '+esc(s.name)+' hub</a></div></div>';
  h+='<div style="margin-top:22px"><a class="btn" href="#papers">← All subjects</a></div></div>';
  el.innerHTML=h;
};

/* =================== RANKS =================== */
/* ---- Store: one place for everything EduVerse offers. Nothing can be bought: the basket only remembers choices. ---- */
/* The revision books as basket items (also used by voice control when someone asks for a paid book). */
EV.revisionBooks=function(){var out=[];(window.EV_STUDY_PACKS||[]).forEach(function(p){p.items.forEach(function(it){out.push({id:('note:'+p.key+':'+it.f.replace(/^EduVerse_|\.pdf$/g,'')).slice(0,80),t:it.t+' · '+p.short+' revision book',d:it.c+' · '+it.p+' pages: the notes, a big Exam Kit (decoded answers, topic pages, recall questions, mini mock exams, a revision plan) and a one-page cheat sheet. One-time. EduVerse opens it on your account.',usd:p.each,kind:'Revision book',pack:p,it:it});});});return out;};
/* Knovo plans and the paid-paper plans, as basket items */
EV.STORE_PLANS=[{id:'plan:monthly',t:'Knovo Plus Monthly',d:'1,500 Knovo credits a month, usable on any day. Price is per month.',usd:2.99,kind:'Knovo plan'},
    {id:'plan:season',t:'Exam Season Pass',d:'5,000 Knovo credits in total, usable for 120 days. One-time, no automatic renewal.',usd:7.99,kind:'Knovo plan'},
    {id:'plan:annual',t:'Knovo Plus Annual',d:'1,500 Knovo credits a month, refilled each month for 12 months. Price is per year.',usd:24.99,kind:'Knovo plan'},
    {id:'plan:topup',t:'Top-up pack',d:'300 extra Knovo credits, valid for 12 months. Works with any plan, including Free.',usd:0.99,kind:'Knovo credits'},
    {id:'plan:papers1',t:'One-Subject Papers',d:'All paid papers of 1 subject of your choice. One-time. EduVerse opens them on your account.',usd:8,kind:'Past papers'},
    {id:'plan:papers4',t:'Four-Subject Papers',d:'All paid papers of 4 subjects of your choice. One-time. EduVerse opens them on your account.',usd:25,kind:'Past papers'}];
V.store=function(el,r){
  var sec=r.sec||'',n=EV.cart().length;
  var PLANS=EV.STORE_PLANS;
  /* Revision books: paid study notes, sold one subject at a time. They live only here, never in the free Notes area. */
  var SP=window.EV_STUDY_PACKS||[],NBOOKS=EV.revisionBooks();
  /* where this account can open the book: its own level, or the same book under another level or board */
  function bookPath(p,it){if(!ST.profile)return '';var own='paid/'+p.folder+'/'+it.f;if(EVLive.canOpenPaid(own))return own;
    for(var a=0;a<(p.also||[]).length;a++){var alt='paid/'+p.also[a]+'/'+it.f;if(EVLive.canOpenPaid(alt))return alt;} /* the same book given under an earlier folder name */
    for(var i=0;i<SP.length;i++){if(SP[i]!==p&&SP[i].items.some(function(x){return x.f===it.f;})){var q='paid/'+SP[i].folder+'/'+it.f;if(EVLive.canOpenPaid(q))return q;}}return '';}
  function levelHTML(p,k){var mine=0,rows=NBOOKS.filter(function(x){return x.pack===p;}).map(function(x){var path=bookPath(p,x.it),inb=EV.cartHas(x.id);
      if(path){mine++;var pr=EV.pdfRow({f:path,t:x.it.t,d:x.it.c+' · '+x.it.p+' pages'});return EV.kitRow?EV.kitRow(pr,x.it.f):pr;}
      return '<div class="stItem'+(inb?' in':'')+'" style="padding:12px 16px"><div><b>'+esc(x.it.t)+'</b><p>'+esc(x.it.c+' · '+x.it.p+' pages')+'</p></div><div class="stBuy"><span class="stPrice">'+EV.money(x.usd)+'</span><button class="btn sm'+(inb?'':' gold')+'" type="button" data-cart="'+esc(x.id)+'" aria-pressed="'+inb+'">'+(inb?'✓ In basket · Remove':'🛒 Add to basket')+'</button></div></div>';}).join('');
    var bp='paid/'+p.folder+'/'+p.bonus.f,bonus=ST.profile&&EVLive.canOpenPaid(bp)?EV.pdfRow({f:bp,t:'⭐ '+p.bonus.t,d:'bonus booklet · '+p.bonus.p+' pages'}):'<div class="stNote" style="margin-top:0">⭐ <b>Bonus:</b> a '+p.bonus.p+'-page booklet with every one-page cheat sheet of this level opens when you have all '+p.items.length+' books.</div>';
    return '<details class="stLevel"'+(k===0||mine?' open':'')+' style="margin-top:16px"><summary style="cursor:pointer;padding:12px 4px;font:800 1.12rem var(--display);color:var(--ivory)">'+esc(p.t)+' <span class="pill gold" style="margin-left:6px">'+EV.money(p.each)+' a subject</span> <span class="pill">'+p.items.length+' subjects</span>'+(mine?' <span class="pill ok">'+mine+' open on your account</span>':'')+'</summary><div class="stList" style="margin-top:6px">'+rows+bonus+'</div></details>';}
  var CLASS=[];EV.SUBJ.forEach(function(o){var v=EV.classOf(o);if(!v)return;(v.paid||[]).forEach(function(it,i){var p=parseFloat(String(it.price||'').replace(/[^0-9.]/g,''));
    CLASS.push({id:'class:'+o.ref+':'+i,t:it.t,d:((v.teacher&&v.teacher.name)?'With '+v.teacher.name+' · ':'')+o.s.name+' '+o.s.code+(it.d?' · '+it.d:''),usd:isNaN(p)?0:p,kind:'Classroom',slug:o.slug,noPrice:isNaN(p)});});});
  function discountBlock(c){
    var D=EV.cartDiscount(),who=D.edu?'Educator discount':'Bundle discount';
    if(!D.count)return '';
    var h='<div class="stNote" style="margin-top:12px">Subtotal <b>'+EV.money(D.subtotal)+'</b>';
    if(D.off>0)h+=' · <span style="color:var(--ok)">'+who+' <b>−'+EV.money(D.off)+'</b></span>';
    else if(D.next>0)h+=' · Add one more item to save <b>'+EV.money(D.next)+'</b>.';
    return h+(D.count<c.length?' <span class="muted">(Classroom courses and frames are not discounted.)</span>':'')+'</div>';}
  function offerBanner(){
    var edu=EV.ST.profile&&EVLive.isEducator&&EVLive.isEducator();
    return '<div class="stNote" style="margin-top:12px">'+(edu?'🎓 <b>Educator offer:</b> you save $0.75 to $3 on small baskets, and up to 12% on large ones (max $30), on any plan or papers. Applied automatically in your basket.':'🛍️ <b>Bundle offer:</b> put 2 or more items in your basket and save automatically. Classroom courses and frames are not included.')+'</div>';}
  function tile(href,ic,t,d,key,extra){return '<a class="stTile'+(sec===key&&key?' on':'')+'" href="'+href+'"><span class="ti" aria-hidden="true">'+ic+'</span><b>'+t+'</b><span>'+d+'</span>'+(extra||'')+'</a>';}
  function item(it){var inb=EV.cartHas(it.id);
    return '<div class="stItem'+(inb?' in':'')+'"><div><b>'+esc(it.t)+'</b><p>'+esc(it.d)+'</p></div><div class="stBuy">'+(it.noPrice?'<span class="pill">Price to be announced</span>':'<span class="stPrice">'+EV.money(it.usd)+'</span>')+
      (it.slug?'<a class="btn sm" href="#classroom-'+esc(it.slug)+'">Open classroom</a>':'')+'<button class="btn sm'+(inb?'':' gold')+'" type="button" data-cart="'+esc(it.id)+'" aria-pressed="'+inb+'">'+(inb?'✓ In basket · Remove':'🛒 Add to basket')+'</button></div></div>';}
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow">🛍️ EduVerse Store</span><h1>Store</h1><p class="sub">Everything EduVerse offers, in one place. <b>Nothing is on sale yet:</b> EduVerse takes no payments. You can put things in your basket now, and checkout opens at launch.</p></div>'+
    offerBanner()+'<div class="stTiles">'+tile('#frames','🖼️','Profile frames','Decorations for your picture. Win the rare ones at the monthly boss.','')+
    tile('#store-knovo','✦','Knovo plans','More Knovo credits: monthly, exam season, annual, or a top-up.','knovo')+
    tile('#papers','📄','Past papers','Topical past papers, subject by subject.','')+
    tile('#store-labs','🧪','Labs plans','Every lab is free. A plan lets you add your own past papers without a limit.','labs')+
    tile('#store-classrooms','🎓','Classrooms','Full courses from teachers: notes, recordings and workshops.','classrooms')+
    tile('#store-notes','📚','Revision books','Complete revision books with an Exam Kit and a one-page cheat sheet, sold subject by subject. From '+EV.money(Math.min.apply(null,SP.map(function(p){return p.each;}).concat(SP.length?[]:[2.59])))+'.','notes')+
    tile('#store-basket','🛒','Your basket',n?n+' item'+(n===1?'':'s')+' · '+EV.money(EV.cartNet()):'Nothing in it yet.','basket')+'</div>';
  if(!sec&&window.EVFrames&&ST.profile&&EVLive.hasSession())h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">🖼️ Your frames</h2><p class="sub">Tap one to wear it. Frames you buy or win show up here.</p><div id="stFrames"></div>';
  if(sec==='knovo')h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">✦ Knovo plans</h2><p class="sub">1 credit = 1 Knovo message. A Live Lesson costs 10 credits, and notes from a recording 3 for every 5 minutes after the free hour each day. Prices are in US dollars. Knovo Free (20 credits, refilled 5 hours after you start using them) needs no purchase.</p><div class="stList">'+PLANS.map(item).join('')+'</div><div class="row" style="margin-top:14px"><button class="btn sm" type="button" data-plans>Compare the plans</button></div>';
  var LABP=(window.EVLab&&EVLab.PLANS)||[];
  if(sec==='labs')h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">🧪 Labs plans</h2><p class="sub">Every lab in Physics, Chemistry, Biology and Computer Science is free, and a free account can put one past paper beside a lab each month. A plan removes that limit, and some plans let you create your own experiments. Prices are in US dollars.</p>'+(EVLive.isEducator&&EVLive.isEducator()?'<div class="stNote">🎓 <b>For verified educators:</b> the Monthly with experiments plan lets you create up to 8 experiments, not 5.</div>':'')+'<div class="stList">'+LABP.map(item).join('')+'</div><div class="row" style="margin-top:14px"><a class="btn sm" href="#lab">Open the labs</a></div>';
  if(sec==='notes')h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">📚 Revision books</h2><p class="sub">One complete book per subject for the weeks before the exam. Part 1 is the notes: how each paper works, the key points of every topic, worked examples, common traps and a quiz. Part 2 is the Exam Kit: exam questions with a typical answer and the full-mark answer side by side, a one-page summary and diagram for every chapter, 100+ recall questions, mini mock exams with mark schemes, and a revision plan. The last page is a one-page cheat sheet. They are a separate set from the free notes, which stay free, and are not in the Notes section. Buy only the subjects you take. Prices are in US dollars, one-time.</p>'+SP.map(levelHTML).join('')+'<div class="stNote">Original EduVerse material, not exam-board publications. Urdu and Art &amp; Design are not covered. Under A Level, most books cover Cambridge and Pearson Edexcel IAL in one book, with the differences labelled; a book for one board only says so in its name. Five books cover O Level and A Level in one (Literature, Environmental Management, Sociology, Global Perspectives, Travel &amp; Tourism): if you have one under either heading it is open under both.</div>';
  if(sec==='classrooms')h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">🎓 Classrooms</h2><p class="sub">Full courses from teachers. Free notes and workshop days stay free inside each classroom.</p>'+(CLASS.length?'<div class="stList">'+CLASS.map(item).join('')+'</div>':'<div class="stNote">No paid courses are listed yet. They will appear here as teachers add them.</div>');
  if(sec==='basket'){var c=EV.cart();h+='<h2 class="h2" style="margin-top:30px;font-size:1.5rem">🛒 Your basket</h2>'+(c.length?'<div class="stList">'+c.map(function(x){return '<div class="stItem in"><div><b>'+esc(x.t)+'</b><p>'+esc(x.kind)+(x.d?' · '+esc(x.d):'')+'</p>'+(EV.giftLine?EV.giftLine(x):'')+'</div><div class="stBuy">'+(x.usd?'<span class="stPrice">'+EV.money(x.usd)+'</span>':'<span class="pill">Price to be announced</span>')+'<button class="btn sm" type="button" data-cart="'+esc(x.id)+'">Remove</button></div></div>';}).join('')+'</div>'+
      discountBlock(c)+'<div class="stTotal"><span>Total for '+c.length+' item'+(c.length===1?'':'s')+'</span><b id="stSum">'+EV.money(EV.cartNet())+'</b><button class="btn gold" type="button" id="stPay" disabled aria-disabled="true">Checkout opens at launch</button></div>'
      :'<div class="stNote">Your basket is empty. Open <a href="#store-knovo">Knovo plans</a>, <a href="#store-notes">Revision books</a> or <a href="#store-classrooms">Classrooms</a> and press "Add to basket".</div>')+
      '<div class="stNote">No payment is taken and nothing is reserved. Your basket is saved on this device so it is ready when checkout opens. To buy something for a friend, press <b>Gift to a friend</b> and type their EduVerse ID.</div>';}
  if(!sec)h+='<div class="stNote">Pick a tile above. Past papers are sold paper by paper and are not on sale yet; your teacher or EduVerse can also open one for you.</div>';
  h+='</div>';el.innerHTML=h;EV.paintCart();if($('#stFrames'))EVFrames.picker($('#stFrames'));
  el.firstChild.addEventListener('click',function(e){var b=e.target.closest('[data-cart]');if(!b)return;var id=b.dataset.cart,it=PLANS.concat(NBOOKS,CLASS,(window.EVLab&&EVLab.PLANS)||[]).filter(function(x){return x.id===id;})[0]||EV.cart().filter(function(x){return x.id===id;})[0];if(!it)return;
    var was=EV.cartHas(id),now=EV.cartToggle(it)!==false&&EV.cartHas(id);if(was!==now)EV.toast(now?'🛒 Added to your basket':'Removed from your basket');var y=window.scrollY;EV.render();window.scrollTo(0,y);});
};
V.ranks=function(el){
  var X=EVLive.XP,mode=EV.rankMode||'all',authed=!!ST.profile&&EVLive.hasSession();
  if(authed&&X.status==='guest')X.status='idle';
  var ready=authed&&X.status==='ready'&&X.me;
  var total=ready?Number(X.me.total_xp)||0:ST.xp,lp=EV.levelProgress(total);
  var rank=ready?X.me.all_rank:null;
  var key='total_xp';var SEA=EVLive.seasonOf(Math.max(Date.now(),EVLive.FIRST_SEASON));
  var rows=ready?X.leaders.filter(function(r){return Number(r[key])>0;}).slice().sort(function(a,b){return Number(b[key])-Number(a[key])||String(a.display_name).localeCompare(String(b.display_name));}):[];
  var state=authed?X.status:'guest';
  var status=state==='ready'?'Account XP synced'+(X.updated?' · '+new Date(X.updated).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):''):state==='loading'?'Syncing your study activity…':state==='guest'?'XP on this device':'Your XP is safe on this device';
  var body;
  if(authed&&!EVLive.lbOptIn())body='<div class="empty" style="padding:28px"><b>You are hidden from the leaderboard</b><span>You chose not to appear on the rankings, so your XP is not synced. Your XP still counts for you on this device.</span><button class="btn gold sm" type="button" id="rkShow">Show me on the leaderboard</button></div>';
  else if(state==='guest')body='<div class="empty" style="padding:28px"><b>Sign in to see genuine student rankings</b><span>You can keep earning XP now. After you sign in, your study events sync to your student account. Your email address is never shown.</span><a class="btn gold sm" href="#signin">Sign in or create a student account</a></div>';
  else if(state==='loading'||state==='idle')body='<div class="empty" style="padding:28px"><b>Loading genuine student scores…</b><span>No sample rows are shown while you wait.</span></div>';
  else if(state==='setup')body='<div class="empty" style="padding:28px"><b>Shared rankings are not connected yet</b><span>The leaderboard database still needs its one-time setup. Your own XP above is safe, and no substitute students are shown.</span></div>';
  else if(state==='auth')body='<div class="empty" style="padding:28px"><b>Please sign in again</b><span>Your session has expired. Your XP is safe on this device and will sync after you sign in.</span><a class="btn gold sm" href="#signin">Sign in</a></div>';
  else if(state==='error')body='<div class="empty" style="padding:28px"><b>Could not load the rankings</b><span>'+esc(X.message||'Check your connection and try again.')+' Your new XP is saved on this device.</span></div>';
  else if(!rows.length)body='<div class="empty" style="padding:28px"><b>The leaderboard is waiting for its first student</b><span>Answer a question correctly or pass a timed mock to start the ranking.</span><a class="btn gold sm" href="#dashboard">Start earning XP</a></div>';
  else body='<div class="scrollx"><table class="tbl"><thead><tr><th>Rank</th><th>Student</th><th>Level</th><th style="text-align:right">XP</th></tr></thead><tbody>'+rows.map(function(r,i){var xp=Number(r[key])||0,me=!!r.is_me;return '<tr'+(me?' style="background:var(--goldsoft)"':'')+'><td>'+(i<3?['🥇','🥈','🥉'][i]:i+1)+'</td><td><span class="efAv" aria-hidden="true"'+(r.user_id?' data-fu="'+esc(r.user_id)+'"':'')+'>'+esc(String(r.display_name||'S').charAt(0).toUpperCase())+'</span>'+esc(r.display_name||'Student')+(me?' <span class="pill gold">You</span>':'')+'</td><td>'+EV.level(Number(r.total_xp)||0)+'</td><td style="text-align:right;font-variant-numeric:tabular-nums">'+xp.toLocaleString('en-US')+'</td></tr>';}).join('')+'</tbody></table></div>';
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · genuine student progress</span><h1>Study ranks</h1><p class="sub">XP rewards real revision. See where you stand among EduVerse students, and compete in six-month seasons where the top three choose a reward.</p></div>'+
  '<div class="lbHero"><div class="cell"><span class="eyebrow">'+(ready?'Your account XP':'Your XP · this device')+'</span><div class="big">'+total.toLocaleString('en-US')+'</div></div><div class="cell"><span class="eyebrow">Your level</span><div class="big">'+lp.l+'</div></div><div class="cell"><span class="eyebrow">Current season</span><div class="big" style="font-size:1.25rem;line-height:1.3">'+esc(SEA.label)+'</div></div><div class="cell"><span class="eyebrow">Your rank</span><div class="big">'+(rank?'#'+rank:'—')+'</div></div></div>'+
  '<section class="sect" style="padding-top:22px"><div id="seasonHost"></div></section>'+
  '<section class="sect" style="padding-top:28px"><div class="card stack"><div class="hd"><h3 style="margin:0">Leaderboard</h3><span class="small muted">'+esc(status)+'</span>'+(authed?'<button class="btn sm" type="button" id="rkSync"'+(state==='loading'?' disabled':'')+'>↻ Sync &amp; refresh</button>':'')+'</div>'+body+'</div></section>'+
  '<section class="sect" style="padding-top:28px"><div class="grid g2"><div class="card stack"><h3>How XP is earned</h3><p class="small muted">XP is awarded for demonstrated knowledge only. Each achievement counts once, and incorrect answers earn nothing.</p><table class="tbl">'+[['Correct answer to a question','+15 XP'],['Topic completed with every question correct','+50 XP'],['Timed mock paper passed (40% or more, with at least half the time used)','+100 XP'],['Browsing, ticking topics or reviewing flashcards','No XP']].map(function(r){return '<tr><td>'+r[0]+'</td><td style="text-align:right;color:var(--gold);white-space:nowrap">'+r[1]+'</td></tr>';}).join('')+'</table></div>'+
  '<div class="card stack" style="align-content:start"><h3>Fair rankings</h3><p class="small muted">Only real student accounts appear on the leaderboard. Display names are shown; email addresses are never published. XP is awarded by the server under fixed rules, so scores cannot be edited.</p><p class="small muted">Rankings run in two seasons a year: January to June and July to December. When a season ends, the top three students each choose a reward.</p></div></div></section></div>';
  $$('[data-rm]',el).forEach(function(b){b.addEventListener('click',function(){EV.rankMode=b.dataset.rm;EV.render();});});
  var sy=$('#rkSync');if(sy)sy.addEventListener('click',function(){EVLive.xpSync(true);});
  var sh=$('#rkShow');if(sh)sh.addEventListener('click',function(){EVLive.setLbOptIn(true);EVLive.xpSync(true);EV.render();});
  EV.seasonCard($('#seasonHost'));
  if(authed&&EVLive.lbOptIn()&&(X.status==='idle'||X.status==='hidden'))setTimeout(function(){EVLive.xpSync(false);},0);
};

/* =================== SEASONS (every 6 months, top 3 pick a mystery reward) =================== */
function fmtLeft(ms){ms=Math.max(0,ms);var d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5);return d>0?d+' day'+(d===1?'':'s')+' '+h+' h':Math.max(1,Math.ceil(ms/6e4))+' min';}
EV.seasonCard=function(host){
  var now=Date.now(),LVx=EVLive;
  if(now<LVx.FIRST_SEASON){
    host.innerHTML='<div class="season"><span class="eyebrow"><b>Seasons</b> · every 6 months</span><h3 style="margin:0;font-size:1.35rem">Season 1 starts on 1 January 2027, when EduVerse launches.</h3><div class="clock">Starts in '+fmtLeft(LVx.FIRST_SEASON-now)+'</div><p class="small muted" style="margin:0">Each season runs January–June or July–December. When a season ends, the top 3 students by season XP each choose one of three mystery rewards. Only XP from real effort counts.</p></div>';
    return;
  }
  var S=LVx.seasonOf(now);
  host.innerHTML='<div class="season"><span class="eyebrow"><b>Season '+esc(S.id)+'</b> · '+esc(S.label)+'</span><div class="row" style="justify-content:space-between"><h3 style="margin:0;font-size:1.35rem">Top 3 this season pick a mystery reward</h3><div class="clock">Ends in '+fmtLeft(S.end-now)+'</div></div><div id="seasonBody"><p class="small muted">Loading season standings…</p></div><div id="rewardBody"></div></div>';
  if(!LVx.hasSession())return;
  LVx.seasonBoard().then(function(rows){
    rows=(rows||[]).filter(function(r){return Number(r.season_xp)>0;});
    var b=$('#seasonBody');if(!b)return;
    b.innerHTML=rows.length?'<div class="scrollx"><table class="tbl"><thead><tr><th>Rank</th><th>Student</th><th style="text-align:right">Season XP</th></tr></thead><tbody>'+rows.slice(0,10).map(function(r,i){return '<tr'+(r.is_me?' style="background:var(--goldsoft)"':'')+'><td>'+(i<3?['🥇','🥈','🥉'][i]:i+1)+'</td><td><span class="efAv" aria-hidden="true"'+(r.user_id?' data-fu="'+esc(r.user_id)+'"':'')+'>'+esc(String(r.display_name||'S').charAt(0).toUpperCase())+'</span>'+esc(r.display_name||'Student')+(r.is_me?' <span class="pill gold">You</span>':'')+'</td><td style="text-align:right">'+Number(r.season_xp).toLocaleString('en-US')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="small muted">No season XP yet. Answer questions correctly and finish timed mocks to climb.</p>';
  }).catch(function(e){var b=$('#seasonBody');if(b)b.innerHTML='<p class="small muted">'+(e.setup?'Season standings switch on after the owner runs the EduVerse database update.':'Season standings could not load right now.')+'</p>';});
  LVx.mySeasonReward().then(function(r){
    var b=$('#rewardBody');if(!b||!r||!r.season)return;
    if(r.claimed_slot){b.innerHTML='<div class="mystery">'+[1,2,3].map(function(k){return '<button class="mbox'+(k===r.claimed_slot?' won':'')+'" type="button" disabled><span class="q">'+(k===r.claimed_slot?'🎁':'❔')+'</span>'+(k===r.claimed_slot?'<b>'+esc(r.reward_title||'Your reward')+'</b><span class="small muted">'+esc(r.reward_details||'')+'</span>':'<span class="small muted">Mystery '+k+'</span>')+'</button>';}).join('')+'</div><p class="small muted">You finished #'+r.rank+' in season '+esc(r.season)+'. The EduVerse team will contact you at your account email about your reward.</p>';return;}
    if(!r.claimable)return;
    b.innerHTML='<p style="margin:0"><b>🏆 You finished #'+r.rank+' in season '+esc(r.season)+'!</b> Choose one mystery reward. Your choice is final.</p><div class="mystery">'+[1,2,3].map(function(k){return '<button class="mbox" type="button" data-slot="'+k+'"><span class="q">❔</span><b>Mystery '+k+'</b><span class="small muted">Tap to choose</span></button>';}).join('')+'</div>';
    $$('[data-slot]',b).forEach(function(btn){btn.addEventListener('click',function(){
      EV.ask({icon:'🎁',title:'Choose Mystery '+btn.dataset.slot+'?',text:'You can only choose once.',ok:'Yes, this one',no:'Think again'}).then(function(yes){
        if(!yes)return;
        $$('[data-slot]',b).forEach(function(x){x.disabled=true;});
        LVx.claimSeasonReward(+btn.dataset.slot).then(function(){EV.toast('Reward chosen!');EV.seasonCard(host);}).catch(function(e){EV.toast(e.message==='setup'?'Rewards are not set up yet.':e.message);$$('[data-slot]',b).forEach(function(x){x.disabled=false;});});
      });
    });});
  }).catch(function(){});
};

/* =================== ADMIN (owner and co-owner only) =================== */
/* The owner's Admin is not part of this website. It lives on a separate private site. */
V.admin=function(el){el.innerHTML='<div class="in page"><div class="empty" style="margin-top:30px"><b>Page not found</b><span>This page does not exist.</span><a class="btn gold sm" href="#home">Back to home</a></div></div>';};

/* =================== KNOVO WORKSPACE =================== */
/* Live Lesson: the board studio in lesson.js. It opens on a start screen and begins only when the student taps Start. */
function openLesson(topic){if(window.knovoLiveLesson)window.knovoLiveLesson(String(topic||'').trim());else EV.toast('The Live Lesson board could not load. Reload the page.');}
EV.openLesson=openLesson;
var MODES=[['chat','Chat'],['mark','Mark my answer'],['scan','Scan a question'],['lesson','Live lesson']];
var STARTERS={chat:['Explain this topic simply, then test me','What do examiners look for in a 6-mark explain question?','Make me a 20-minute revision plan for tonight'],
  mark:['Question (6 marks): Explain how the structure of a leaf is adapted for photosynthesis.\nMy answer: Leaves are thin and have chlorophyll which absorbs light. They have stomata for gas exchange.'],
  scan:['Attach up to 5 photos of questions (or a zip) with the 📎 button, then press Send.'],
  lesson:['Teach me moments and the principle of moments','Teach me electrolysis of copper(II) sulfate','Teach me supply and demand diagrams']};
/* The Knovo page: the conversation in the middle, everything else (chats, subject, plan, cards, help) in one quiet,
   collapsible side column that becomes a slide-over panel on smaller screens. One screen tall: only the conversation
   scrolls. */
var KCSS=
  'body.kChat footer{display:none}body.kChat{min-height:0}body.kChat .evBack{margin-bottom:0}'+
  'html body.kChat #toolsFab{bottom:auto;top:calc(70px + env(safe-area-inset-top,0px))}'+
  '.in.knPage{max-width:1480px}'+
  '.kw.kn{display:flex;gap:12px;height:calc(100vh - 140px);min-height:420px;padding-block:8px 10px;position:relative}'+
  '.kw.kn>.kmain{flex:1;min-width:0;height:auto;min-height:0;display:flex;flex-direction:column;container:kmain/inline-size}'+
  '.kw.kn>.kside{width:272px;flex:none;display:flex;flex-direction:column;gap:6px;padding:12px;overflow:auto;max-height:none;scrollbar-width:thin}'+
  '.kw.kn.noSide>.kside{display:none}'+
  '.kn .ksTop{display:flex;gap:8px;align-items:center}.kn .ksTop #kNew{flex:1;min-height:44px}'+
  '.kn .ksX{display:none;width:44px;height:44px;flex:none;border-radius:12px;border:1px solid var(--rim);background:transparent;color:var(--ivory);font-size:1.2rem}'+
  '.kn .ks{border:1px solid var(--rim);border-radius:14px;flex:none}'+
  '.kn .ks>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;cursor:pointer;font-weight:700;font-size:.85rem}.kn .ks>summary::-webkit-details-marker{display:none}'+
  '.kn .ks>summary .ksm{margin-left:auto;min-width:0;max-width:52%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dim);font-weight:600;font-size:.74rem}'+
  '.kn .ks>summary::after{content:"";flex:none;width:7px;height:7px;border-right:1.6px solid var(--dim);border-bottom:1.6px solid var(--dim);transform:rotate(45deg) translate(-2px,-2px)}.kn .ks[open]>summary::after{transform:rotate(225deg) translate(-1px,-1px)}'+
  '.kn .ks>summary:not(:has(.ksm))::after{margin-left:auto}'+
  '.kn .ksb{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:2px 10px 12px;min-width:0}.kn .ksb>*,.kn .ksb #kList>*{min-width:0}'+
  '.kn .kside .s button.o{min-height:40px}.kn .kside .s button.x{opacity:.7;min-width:36px;min-height:40px}'+
  '.kn .ksMore{min-height:40px;border:0;background:transparent;color:var(--teal);font:600 .8rem var(--body);cursor:pointer;text-align:left;padding:0 10px}'+
  '.kn .ksb .kv{gap:0}.kn .ksb .kv div{padding:2px 0}.kn .ksb .kv p{line-height:1.45;margin-top:4px!important}.kn .ksb .mini{margin:0;padding:8px 10px}.kn .ksb .mini .btn,.kn .ksb>div>.btn,.kn #kDeck .btn{min-height:40px}'+
  '.kn .ksb select{width:100%;min-height:44px;background:var(--deck2);border:1px solid var(--rim2);border-radius:12px;padding:0 10px;color:var(--ivory);font:500 .88rem var(--body)}'+
  '.kn .aiNote{margin:0;flex:none;padding:8px 10px}'+
  '.kn .ksScrim{display:none}'+
  '.kn .khead{flex:none;flex-wrap:nowrap;gap:10px;padding:8px 12px}'+
  '.kn .kIco{width:40px;height:40px;flex:none;display:grid;place-items:center;border-radius:12px;border:1px solid var(--rim);background:transparent;color:var(--dim);cursor:pointer}.kn .kIco:hover{color:var(--teal);border-color:var(--tealline)}.kn .kIco[aria-expanded=true]{color:var(--teal)}'+
  '.kn .knm{min-width:0;margin-right:auto}.kn .knm span.s{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}'+
  '.kn .modes{margin-left:0;flex-wrap:nowrap;gap:4px}.kn .modes button{white-space:nowrap}.kn .modes .mS{display:none}'+
  '.kn [data-klang-slot]{flex:none}'+
  '.kw.kn .log{flex:1;min-height:0;overflow:auto;padding:18px max(14px,calc((100% - 860px)/2))}'+
  '.kw.kn .log>*{flex:none}'+
  '.kn .compose{flex:none;gap:6px;padding:8px max(12px,calc((100% - 880px)/2)) 12px}'+
  '.kn .kmeta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}.kn .kmeta:not(:has(button)):has(.kCred:empty){display:none}.kn .kmeta .kCred{padding:0 4px;margin-left:auto}'+
  '.kn .voiceMic.kMic{width:48px;height:48px;flex:none;border-radius:50%;border:1px solid var(--tealline);background:var(--tealsoft);color:var(--teal);box-shadow:none}'+
  '.kn .voiceMic.kMic.live,.kn .voiceMic.kMic:active{background:var(--teal);border-color:var(--teal);color:#032220;animation:vPulse2 1.3s ease-in-out infinite}'+
  '.kn .compose form{align-items:flex-end}.kn .compose .send,.kn .compose .stop,.kn .compose .att{min-height:48px}.kn .compose .att{width:48px}.kn .compose textarea{min-height:48px;padding-block:13px}'+
  '.kHello{margin:auto 0;width:100%;display:grid;justify-items:center;text-align:center;gap:10px}'+
  '.kHello img{width:64px;height:64px}.kHello h2{margin:0;font-size:1.6rem;line-height:1.25}.kHello p{margin:0;color:var(--dim);max-width:46ch;line-height:1.55}'+
  '.kStarts.chips{justify-content:center;max-width:680px}.kStarts.chips button{min-height:44px;padding:8px 16px;font-size:.86rem;color:var(--ivory);background:var(--deck2);text-align:left}'+
  '.kTalk{display:flex;align-items:center;gap:14px;margin-top:8px;padding:8px 22px 8px 8px;border-radius:999px;border:1px solid var(--tealline);background:var(--tealsoft);color:var(--ivory);cursor:pointer;text-align:left}'+
  '.kTalk .ic{width:56px;height:56px;flex:none;display:grid;place-items:center;border-radius:50%;background:var(--teal);color:#032220}.kTalk b{display:block;font-size:1.02rem}.kTalk small{display:block;color:var(--dim);font-size:.78rem}.kTalk:hover{border-color:var(--teal)}'+
  '@media(max-width:1099px){'+
    '.kw.kn>.kside,.kw.kn.noSide>.kside{display:flex;position:fixed;z-index:95;left:0;top:0;bottom:0;width:min(330px,88vw);max-height:none;border-radius:0 18px 18px 0;background:#0a0d11;padding-top:calc(12px + env(safe-area-inset-top,0px));padding-bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-105%);visibility:hidden;transition:transform .25s,visibility .25s}'+
    '.kw.kn.sideOpen>.kside{transform:none;visibility:visible}.kn.sideOpen .ksScrim{display:block;position:fixed;inset:0;z-index:94;background:rgba(0,0,0,.6);border:0}'+
    '.kn .ksX{display:block}'+
    'body.kSideOpen #toolsFab,body.kSideOpen .tabbar{display:none}'+
  '}'+
  /* the header and the message box follow the width of the conversation itself, not of the window */
  '@container kmain (max-width:900px){'+
    '.kn .khead{flex-wrap:wrap;row-gap:8px}.kn .modes{order:5;width:100%}.kn .modes button{flex:1 1 auto}'+
  '}'+
  '@container kmain (max-width:540px){'+
    '.kn .khead{gap:8px;padding:8px}.kn .khead>img{width:28px;height:28px}.kn .knm span.s{max-width:140px}'+
    '.kn .modes button{padding:6px 6px}.kn .modes .mL{display:none}.kn .modes .mS{display:inline}'+
    '.kn .m{max-width:94%}.kw.kn .log{padding:12px 10px}.kn .compose{padding:8px}.kn .compose form{gap:5px}.kn .compose .att,.kn .voiceMic.kMic{width:44px;height:44px}.kn .compose .send,.kn .compose .att,.kn .compose .stop,.kn .compose textarea{min-height:44px}.kn .compose textarea{padding-block:10px}.kn .compose .send{padding-inline:12px}'+
    '.kHello h2{font-size:1.3rem}.kHello img{width:48px;height:48px}.kStarts.chips button{font-size:.82rem}'+
  '}'+
  '@container kmain (max-width:540px){.kn .compose form:has(.stop:not([hidden])) .att{display:none}}'+
  '@container kmain (max-width:345px){.kn .klBtnT{display:none}.kn .klBtn{width:40px;padding:0;justify-content:center}}'+
  '@media(max-width:700px){'+
    '.in.knPage{padding-inline:8px}.kw.kn{padding-block:6px}'+
  '}'+
  /* the voice panel and the voice card (shown here only after a 🎙 press) stay clear of the message box */
  'body.kChat #voiceAsk{bottom:calc(170px + env(safe-area-inset-bottom,0px))}'+
  'body.kChat #voiceTalk{top:calc(196px + env(safe-area-inset-top,0px));bottom:auto;left:auto;right:calc(18px + env(safe-area-inset-right,0px))}'+
  '@media(max-width:700px){body.kChat #voiceTalk{top:calc(66px + env(safe-area-inset-top,0px));left:8px;right:8px;width:auto}}'+
  '@media(max-height:760px){.kHello img{display:none}.kHello{gap:8px}}'+
  '@media(max-height:760px) and (max-width:700px){.kStarts.chips button:nth-child(3){display:none}}';
var KMIC='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/></svg>';
var LIVE={},DRAFT={}; /* LIVE: chats waiting for an answer, by id; DRAFT: the message being typed */
function drop(id){var x=LIVE[id];if(x){x.cur.gone=true;delete LIVE[id];if(x.conv.ctl)x.conv.ctl.abort();}}
function kCss(){if(document.getElementById('knCss'))return;var st=document.createElement('style');st.id='knCss';st.textContent=KCSS;document.head.appendChild(st);}
V.knovo=function(el){
  if(!ST.profile){lockPage(el,'Knovo is members-only','Sign in to chat with Knovo, mark your answers, scan questions and start Live Lessons. Your free allowance is waiting.',
    '<div class="stack" style="max-width:640px;margin:0 auto"><div class="m u" style="align-self:flex-end">Can you mark my 6-mark answer on photosynthesis?</div><div class="m a"><div class="who">Knovo</div>You scored 4/6. You named chlorophyll and light energy, but you missed the word equation and a limiting factor…</div><div class="m u" style="align-self:flex-end">Make me 5 flashcards from that</div><div class="m a"><div class="who">Knovo</div>1. What is the word equation for photosynthesis?…</div></div>');EV.wsConv=null;return;}
  kCss();
  /* a question still waiting for its answer keeps its conversation while the page is redrawn or left */
  var live=ST.chatCur&&LIVE[ST.chatCur];
  var cur=live?live.cur:ST.chats.find(function(c){return c.id===ST.chatCur});
  if(!cur){cur={id:'c'+Date.now(),title:'New chat',mode:'chat',ref:(EV.prevRef||''),turns:[],t:Date.now()};}
  var wide=function(){return window.innerWidth>=1100;};
  var allHist=false;
  function det(id,title,extra,body,open){return '<details class="ks" data-ks="'+id+'"'+(open?' open':'')+'><summary>'+title+(extra!=null?'<span class="ksm" id="'+extra+'"></span>':'')+'</summary><div class="ksb">'+body+'</div></details>';}
  var subs=(EV.SUBJ||[]).filter(function(o){return !o.soon;});
  var h='<div class="in knPage"><div class="kw kn'+(ST.kside===0?' noSide':'')+'">'+
    '<aside class="kside" id="kSide" aria-label="Chats and study tools">'+
      '<div class="ksTop"><button class="btn teal" type="button" id="kNew">+ New chat</button><button class="ksX" type="button" data-kside-close aria-label="Close chats and tools">×</button></div>'+
      det('hist','💬 Your chats','kCount','<div id="kList"></div>',true)+
      det('subj','📚 Subject','kSubjName','<label class="sr" for="kSubj">Subject Knovo is helping with</label><select id="kSubj"><option value="">Any subject</option>'+subs.map(function(o){return '<option value="'+esc(o.ref)+'">'+esc(o.s.name+' '+o.s.code)+'</option>';}).join('')+'</select><div id="kKnowWrap" hidden><h4>Knovo is reading</h4><div class="kv" id="kKnow"></div></div>')+
      det('plan','⚡ Plan and credits','kPlanMini','<div class="kv" id="kAllow"></div><div class="mini"><small>Knovo Plus</small>1,500 credits a month, no daily limit, or a 300-credit top-up. <button class="btn sm teal" type="button" data-plans style="justify-self:start">See plans</button></div>')+
      det('deck','🃏 Flashcards','kDeckN','<div id="kDeck" style="display:grid;gap:8px"></div>')+
      '<details class="ks" data-ks="help" id="kVid"><summary>▶ How to use Knovo</summary><div class="ksb"><video controls preload="none" playsinline style="width:100%;border-radius:10px;border:1px solid var(--line);background:#000"><source src="assets/knovo-tutorial.mp4" type="video/mp4"></video><p class="small" style="margin:0">A short video with voice: ask a question, start a Live Lesson, talk with “Hey Knovo”, choose a language, and let Knovo type your notes. <a style="color:var(--acc);display:inline-block;padding:10px 0" href="assets/knovo-tutorial.mp4" target="_blank" rel="noopener">Open in a new tab</a></p><p class="small muted" style="margin:0">Knovo is EduVerse\'s study tutor. It reads this subject\'s EduVerse notes and paper pattern. EduVerse is not affiliated with Cambridge International or Pearson.</p></div></details>'+
      '<div class="aiNote" id="kAi"></div></aside>'+
    '<button type="button" class="ksScrim" data-kside-close tabindex="-1" aria-label="Close chats and tools"></button>'+
    '<section class="kmain" aria-label="Conversation with Knovo"><div class="khead"><button class="kIco" type="button" id="kSideBtn" aria-controls="kSide" aria-label="Chats and study tools" title="Chats and study tools"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg></button>'+
      '<img src="assets/knovo-logo-sm.png" alt=""><div class="knm"><b>Knovo</b><span class="s" id="kSubLine">EduVerse study tutor</span></div>'+
      '<div class="modes" id="kModes" role="group" aria-label="What Knovo does">'+MODES.map(function(m){var sh={chat:'Chat',mark:'Mark',scan:'Scan',lesson:'Lesson'}[m[0]];return '<button type="button" data-mode="'+m[0]+'" aria-label="'+m[1]+'" aria-pressed="'+(cur.mode===m[0])+'" class="'+(cur.mode===m[0]?'on':'')+'"><span class="mL">'+m[1]+'</span><span class="mS">'+sh+'</span></button>';}).join('')+
      '<button type="button" id="kCards" aria-label="Practise flashcards"><span class="mL">Flashcards</span><span class="mS">Cards</span></button></div><span data-klang-slot></span></div>'+
    '<div class="log" id="klog" role="log" aria-label="Conversation" aria-live="polite" tabindex="0"></div>'+
    '<div class="compose"><div class="kmeta"><div data-klang-chip></div><div class="kCred" id="kCred"></div></div><div class="pv" id="kPv" hidden></div><form id="kform" autocomplete="off"><button class="att" type="button" id="kAtt" title="Attach up to 5 photos, or a zip (10 MB at most)" aria-label="Attach photos or a zip">📎</button><input type="file" id="kFile" accept="image/*,.zip,.txt,.md,.csv" multiple hidden><label for="kq" class="sr">Message Knovo</label><textarea id="kq" rows="1" placeholder="Ask anything about your syllabus…"></textarea><button class="voiceMic kMic" type="button" id="kMic" data-kmic aria-label="Talk to Knovo" title="Talk to Knovo">'+KMIC+'</button><button class="stop" type="button" id="kStop" hidden>Stop</button><button class="send" type="submit" id="kSend">Send</button></form></div></section></div></div>';
  el.innerHTML=h;
  document.body.classList.add('kChat');
  var kw=el.querySelector('.kw'),log=$('#klog'),conv=live?live.conv:{turns:cur.turns.slice(),log:log,mode:cur.mode,ctx:null};
  EV.wsConv=conv;
  function ctxFor(){var o=cur.ref?EV.BYREF[cur.ref]:null;return {label:o?o.s.name+' '+o.s.code:'Knovo workspace',ref:cur.ref||null,topic:null,extra:''};}
  if(!live)conv.ctx=ctxFor();
  /* this drawing of the page may be gone by the time an answer arrives: paint only while it is showing */
  function here(){return kw.isConnected;}
  function persist(){if(!conv.turns.length||cur.gone)return;cur.turns=conv.turns.slice(-40);cur.t=Date.now();if(cur.title==='New chat'){var f=conv.turns[0].content;cur.title=f.slice(0,48)+(f.length>48?'…':'');}
    if(ST.chats.indexOf(cur)<0)ST.chats.unshift(cur);if(EV.wsConv===conv)ST.chatCur=cur.id;if(ST.chats.length>30)ST.chats=ST.chats.slice(0,30);EV.save();if(here())paintList();}
  conv.onDone=function(){delete LIVE[cur.id];persist();if(here())paintAllow();else if(!cur.gone&&EV.wsConv!==conv&&(conv.answered||conv.err))EV.toast(conv.answered?'Knovo has answered. It is in your chats on the Knovo page.':'Knovo could not answer your last question. Please send it again.');};
  conv.onBusy=function(b){if(b){LIVE[cur.id]={conv:conv,cur:cur};if(EV.wsConv===conv){ST.chatCur=cur.id;EV.save();}}if(!here())return;$('#kStop').hidden=!b;$('#kSend').disabled=b;};
  var HELLO={chat:'Ask me anything about your syllabus, or talk to me.',mark:'Paste the question (with marks) and your answer. I\'ll mark it point by point.',scan:'Attach a photo of a question with 📎 and I\'ll solve it step by step.',lesson:'Name a topic and I\'ll teach it on the board. I write and speak step by step, and you can stop me with a question at any time.'};
  var PH={chat:'Ask anything about your syllabus…',mark:'Paste the question, marks and your answer…',scan:'Add a note about the photo (optional)…',lesson:'Name a topic, then press Send to open the board…'};
  var PHS={chat:'Ask Knovo…',mark:'Your answer…',scan:'Add a note…',lesson:'Name a topic…'};
  function hello(){var talk=EV.voice&&EV.voice.supported,wake=talk&&EV.voice.prefs().on&&EV.voice.prefs().wake;
    var d=document.createElement('div');d.className='kHello';
    d.innerHTML='<img src="assets/knovo-logo-sm.png" alt=""><h2>Hi'+(ST.profile?' '+esc(ST.profile.name):'')+', what are we learning?</h2><p>'+HELLO[conv.mode]+'</p>'+
      (conv.mode==='lesson'?'<button class="btn teal" type="button" data-open-lesson>✨ Open the Live Lesson board</button>':'')+
      '<div class="chips kStarts">'+STARTERS[conv.mode].map(function(x){return '<button type="button" data-start-q="'+esc(x)+'">'+esc(x.split('\n')[0].slice(0,70))+'</button>';}).join('')+'</div>'+
      (talk&&conv.mode==='chat'?'<button type="button" class="kTalk" data-kmic><span class="ic">'+KMIC+'</span><span><b>Talk to Knovo</b><small>'+(wake?'Tap, or say “Hey Knovo”':'Tap once, then just speak')+'</small></span></button>':'');
    log.appendChild(d);log.scrollTop=0;}
  function paintLog(){
    if(conv.busy){while(conv.log!==log&&conv.log.firstChild)log.appendChild(conv.log.firstChild);conv.log=log;log.scrollTop=log.scrollHeight;return;} /* the bubbles being filled in move here as they are */
    conv.log=log;log.innerHTML='';
    if(!conv.turns.length){hello();if(conv.mode==='mark'&&EV.markMount)EV.markMount(log,conv);}
    else conv.turns.forEach(function(t,i){if(t.role==='user')EV.kBubble(log,'u','',t.content);else{var a=EV.kBubble(log,'a',EV.md(t.content));
      EV.kActs(a,t.content,i===conv.turns.length-1?String((conv.turns[i-1]||{}).content||'').split('\n')[0].slice(0,160):null);}});}
  /* only as many recent chats as fit without a scrollbar; "Show all" opens the rest */
  function paintList(){var n=ST.chats.length,few=window.innerHeight<900?4:6,list=ST.chats.slice(0,allHist?30:few);
    if(!allHist&&ST.chats.indexOf(cur)>=few)list[few-1]=cur;
    $('#kList').innerHTML=n?list.map(function(c){return '<div class="s'+(c.id===cur.id?' on':'')+'"><button class="o" type="button" data-open="'+c.id+'" title="'+esc(c.title)+'">'+esc(c.title)+'</button><button class="x" type="button" data-del="'+c.id+'" aria-label="Delete chat">×</button></div>';}).join('')+(n>few?'<button type="button" class="ksMore" data-khist title="Chats are saved on this device">'+(allHist?'Show fewer':'Show all '+n+' chats')+'</button>':'<p class="small muted" style="padding:2px 6px;margin:0">Saved on this device.</p>'):'<p class="small muted" style="padding:2px 6px;margin:0">Your chats will be saved here, on this device.</p>';
    $('#kCount').textContent=n?n:'';}
  function paintKnow(){var o=cur.ref?EV.BYREF[cur.ref]:null,acc=o?EV.accuracy(o.ref):null;$('#kKnow').innerHTML=o?'<div><span>Subject</span><b>'+esc(o.s.name)+'</b></div><div><span>Code</span><b class="code">'+esc(o.s.code)+'</b></div><div><span>Notes it reads</span><b>'+EV.notesOf(o).length+' sections</b></div><div><span>Your accuracy</span><b>'+(acc?acc.pct+'%':'—')+'</b></div>':'';$('#kKnowWrap').hidden=!o;
    $('#kSubj').value=o?o.ref:'';$('#kSubjName').textContent=o?o.s.name:'Any';$('#kSubLine').textContent=o?o.s.name+' '+String(o.s.code).split(' ')[0]:'EduVerse study tutor';}
  function paintAllow(){var a=EV.allowance(),C=EVLive.CREDIT_COSTS,n=function(x){return Number(x).toLocaleString('en-US');};
    var bal=a.unlimited?'<div><span>Credits</span><b>Unlimited (owner)</b></div>':
      a.paid?'<div><span>Credits '+(a.type==='season'?'on your pass':'this month')+'</span><b>'+(a.left==null?n(a.poolSize):n(a.left)+' / '+n(a.poolSize))+'</b></div>'+(a.poolResetsAt?'<div><span>'+(a.type==='season'?'Valid until':'Refills on')+'</span><b>'+esc(EV.fmtDay(a.poolResetsAt))+'</b></div>':''):
      a.blockedFor&&!a.topupLeft?'<div><span>Credits today</span><b style="color:var(--warn)">Refill in '+esc(EVLive.fmtWait(a.blockedFor))+'</b></div>':
      '<div><span>Free credits</span><b>'+(a.left==null?a.daily+' per 5 hours':a.left+' / '+a.daily)+'</b></div>';
    $('#kAllow').innerHTML='<div><span>Plan</span><b>'+esc(EV.planLabel())+'</b></div>'+bal+
      (a.topupLeft?'<div><span>Extra credits <small style="display:block;font-weight:400;opacity:.75">earned or gifted · used after the others</small></span><b>+ '+n(a.topupLeft)+'</b></div>':'')+
      '<p class="small muted" style="margin:0">'+(a.unlimited?'The owner account is not charged credits.':'Costs: message '+C.chat+' · Live Lesson '+C.whiteboard+' credits. '+(a.paid?'Your plan credits are a pool with no daily limit. Top-up credits are used after them.':'Free accounts get '+a.daily+' credits; they refill 5 hours after you start using them, the same on every device.'))+'</p>';
    $('#kPlanMini').textContent=a.unlimited?'Unlimited':a.paid?'Knovo Plus':'Free';
    var cl=$('#kCred');if(cl)cl.textContent=a.unlimited?'':(!a.paid&&a.blockedFor&&!a.topupLeft?'Credits refill in '+EVLive.fmtWait(a.blockedFor):EV.creditLine(a));}
  function paintDeck(){var d=ST.kdeck;$('#kDeck').innerHTML=d.length?'<div class="mini"><small>'+d.length+' cards</small><b>'+esc(d[d.length-1].q)+'</b><span class="muted">'+esc(d[d.length-1].a)+'</span></div><button class="btn sm" type="button" id="kPlay" style="justify-self:start">Practise deck</button>':'<p class="small muted" style="margin:0">Press "Make flashcards" under any answer to save cards here.</p>';$('#kDeckN').textContent=d.length?d.length:'';var p=$('#kPlay');if(p)p.addEventListener('click',function(){side(false,true);playDeck();});}
  function paintAi(){$('#kAi').innerHTML='Knovo is an AI and can make mistakes: check important facts against your syllabus. <a href="#privacy">Privacy</a>';}
  function backBtn(){var back=document.createElement('button');back.className='btn sm';back.type='button';back.textContent='← Back to chat';back.style.alignSelf='center';back.addEventListener('click',paintLog);log.appendChild(back);}
  function playDeck(){if(conv.busy){EV.toast('Wait for the answer first, or press Stop.');return;}log.innerHTML='';
    if(!ST.kdeck.length){var o=cur.ref?EV.BYREF[cur.ref]:null,d=document.createElement('div');d.className='kHello';d.innerHTML='<h2>No Knovo flashcards yet</h2><p>Ask Knovo something, then press “Make flashcards” under the answer. Your cards are kept here.</p>'+(o?'<a class="btn sm teal" href="#cards-'+o.slug+'">Open the '+esc(o.s.name)+' flashcards</a>':'');log.appendChild(d);backBtn();return;}
    var host=document.createElement('div');log.appendChild(host);EV.deck(host,ST.kdeck.map(function(c,i){return {q:c.q,a:c.a,key:'kn:'+c.t+'#'+i}}),'Knovo deck');backBtn();}
  /* the side column: hidden or shown on wide screens (remembered), a slide-over panel on smaller ones */
  var sideBtn=$('#kSideBtn'),side$=$('#kSide'),from=null;
  function sideShown(){return wide()?!kw.classList.contains('noSide'):kw.classList.contains('sideOpen');}
  function side(open,quiet){
    if(wide()){kw.classList.toggle('noSide',!open);if(!quiet){ST.kside=open?1:0;EV.save();}}
    else{kw.classList.toggle('sideOpen',open);document.body.classList.toggle('kSideOpen',open);
      if(open){from=document.activeElement;setTimeout(function(){var b=$('#kNew');if(b&&kw.classList.contains('sideOpen'))b.focus();},60);}
      else if(from&&from.isConnected&&!quiet){from.focus();from=null;}}
    sideBtn.setAttribute('aria-expanded',sideShown()?'true':'false');
  }
  if(!wide())kw.classList.remove('noSide');
  sideBtn.setAttribute('aria-expanded',sideShown()?'true':'false');
  sideBtn.addEventListener('click',function(){side(!sideShown());});
  kw.addEventListener('click',function(e){if(e.target.closest('[data-kside-close]'))side(false);if(e.target.closest('[data-kmic]')){if(EV.voice&&EV.voice.mic)EV.voice.mic();else EV.toast('Voice control needs Chrome, Edge or Safari.');}});
  kw.addEventListener('keydown',function(e){if(e.key==='Escape'&&kw.classList.contains('sideOpen'))side(false);});
  /* one section open at a time keeps the column short */
  side$.addEventListener('click',function(e){var s=e.target.closest('.ks>summary');if(!s)return;var d=s.parentNode;if(!d.open)$$('.ks',side$).forEach(function(x){if(x!==d)x.open=false;});});
  EV.onDeckChange=paintDeck;EV.onKnovoUsage=function(){paintAllow();};
  paintLog();paintList();paintKnow();paintAllow();paintDeck();paintAi();
  if(conv.busy)conv.onBusy(true);
  /* always ask the server when the page opens, so a gift or reset shows up without sending a message */
  EVLive.loadCredits().then(function(u){if(u&&$('#kAllow'))paintAllow();}).catch(function(){});
  var att=null;
  function paintAtt(notes){var pv=$('#kPv');if(!pv)return;var n=att?att.images.length+att.texts.length:0;
    if(!n&&!(notes&&notes.length)){pv.hidden=true;pv.innerHTML='';return;}
    pv.hidden=false;pv.innerHTML=(att?att.images.map(function(f){return '<img alt="Attached photo" src="'+URL.createObjectURL(f)+'">';}).join('')+att.texts.map(function(t){return '<span class="attChip">📄 '+esc(t.name)+'</span>';}).join(''):'')+
      '<span class="grow">'+(n?(att.images.length?att.images.length+' of 5 photos':'')+(att.images.length&&att.texts.length?' · ':'')+(att.texts.length?att.texts.length+' file'+(att.texts.length>1?'s':''):''):'')+(notes&&notes.length?'<br><span style="color:var(--warn)">'+notes.map(esc).join(' ')+'</span>':'')+'</span>'+(n?'<button class="btn sm ghost" type="button" id="kRm">Remove</button>':'');
    var rm=$('#kRm');if(rm)rm.addEventListener('click',function(){att=null;paintAtt();$('#kFile').value='';});}
  function setMode(m){conv.mode=cur.mode=m;$$('#kModes [data-mode]').forEach(function(x){var on=x.dataset.mode===m;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);});ta.placeholder=window.innerWidth<480?PHS[m]:PH[m];}
  $('#kAtt').addEventListener('click',function(){$('#kFile').click();});
  $('#kFile').addEventListener('change',function(){var fs=this.files;if(!fs||!fs.length)return;var inp=this;
    EV.readAttachments(fs,att).then(function(r){att={images:r.images,texts:r.texts};paintAtt(r.notes);inp.value='';},function(e){paintAtt([e.message||'Those files could not be read.']);inp.value='';});
    if(conv.mode!=='scan')setMode('scan');
  });
  var ta=$('#kq');
  if(window.innerWidth<480)ta.placeholder=PHS[conv.mode];
  ta.addEventListener('input',function(){EV.autoGrow(ta)});
  ta.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#kform').requestSubmit();}});
  /* what was typed but not sent stays through a redraw of the page */
  ta.value=DRAFT.id===cur.id?DRAFT.text:'';if(ta.value)EV.autoGrow(ta);
  ta.addEventListener('input',function(){DRAFT={id:cur.id,text:ta.value};});
  $('#kform').addEventListener('submit',function(e){e.preventDefault();if(conv.mode==='lesson'){openLesson(ta.value);ta.value='';ta.style.height='';DRAFT={};return;}if(!conv.busy&&!conv.turns.length&&(ta.value.trim()||att))log.innerHTML='';
    if(EV.kSend(conv,ta.value,att).keep)return;ta.value='';ta.style.height='';DRAFT={};att=null;paintAtt();$('#kFile').value='';});
  $('#kStop').addEventListener('click',function(){if(conv.ctl)conv.ctl.abort();});
  $('#kModes').addEventListener('click',function(e){if(e.target.closest('#kCards')){playDeck();return;}var b=e.target.closest('[data-mode]');if(!b)return;var deck=!!log.querySelector('.kHello,.deck');setMode(b.dataset.mode);if(!conv.turns.length||deck)paintLog();});
  $('#kNew').addEventListener('click',function(){ST.chatCur='';EV.save();EV.render();});
  $('#kSubj').addEventListener('change',function(){cur.ref=this.value;conv.ctx=ctxFor();paintKnow();if(ST.chats.indexOf(cur)>=0)EV.save();});
  side$.addEventListener('click',function(e){var o=e.target.closest('[data-open]'),d=e.target.closest('[data-del]');
    if(e.target.closest('[data-khist]')){allHist=!allHist;paintList();return;}
    if(o){ST.chatCur=o.dataset.open;document.body.classList.remove('kSideOpen');EV.save();EV.render();}
    if(d){drop(d.dataset.del);ST.chats=ST.chats.filter(function(c){return c.id!==d.dataset.del});if(ST.chatCur===d.dataset.del)ST.chatCur='';EV.save();if(d.dataset.del===cur.id)EV.render();else paintList();}});
  log.addEventListener('click',function(e){if(e.target.closest('[data-open-lesson]')){openLesson(ta.value);return;}var s=e.target.closest('[data-start-q]');if(!s)return;if(conv.mode==='scan'){$('#kAtt').click();return;}if(conv.mode==='lesson'){openLesson(s.dataset.startQ.replace(/^Teach me /,''));return;}log.innerHTML='';EV.kSend(conv,s.dataset.startQ);});
  /* exactly one screen tall, whatever is above it (top bar, Back button, the phone's tab bar, the keyboard) */
  function fit(){if(!kw.isConnected)return;var vv=window.visualViewport,vh=vv?vv.height:window.innerHeight,tb=document.querySelector('.tabbar'),th=tb&&getComputedStyle(tb).display!=='none'?tb.offsetHeight:0,bs=getComputedStyle(document.body);
    var under=Math.max(th,parseFloat(bs.paddingBottom)||0)+(parseFloat(bs.marginBottom)||0);
    var h=Math.max(Math.min(420,Math.max(300,vh-100)),Math.floor(vh-(kw.getBoundingClientRect().top+window.scrollY)-under))+'px';if(kw.style.height!==h){kw.style.height=h;kw.style.minHeight=h;}}
  var onSize=function(){if(wide()){kw.classList.remove('sideOpen');document.body.classList.remove('kSideOpen');kw.classList.toggle('noSide',ST.kside===0);}else kw.classList.remove('noSide');sideBtn.setAttribute('aria-expanded',sideShown()?'true':'false');fit();};
  window.addEventListener('resize',onSize);if(window.visualViewport)window.visualViewport.addEventListener('resize',fit);
  var ro=window.ResizeObserver?new ResizeObserver(fit):null;if(ro)ro.observe(el);
  fit();requestAnimationFrame(fit);setTimeout(fit,120);setTimeout(fit,600);
  /* leaving does not stop an answer on its way: it is already paid for, and it is saved when it arrives */
  EV.cleanup=function(){EV.wsConv=null;EV.onDeckChange=null;EV.onKnovoUsage=null;window.removeEventListener('resize',onSize);if(window.visualViewport)window.visualViewport.removeEventListener('resize',fit);if(ro)ro.disconnect();document.body.classList.remove('kChat','kSideOpen');};
};

/* =================== ABOUT =================== */
V.about=function(el){
  var P=[['Clarity before complexity','Focused explanations and structured notes help students find the point before they dive deeper. A difficult topic should become easier to navigate, not more intimidating.'],['Practice with a purpose','Questions, flashcards and mock exams should reveal what needs work, not simply fill a study session. Every attempt is another piece of useful feedback.'],['Honesty over hype','Original practice material is labelled clearly. Knovo\'s limitations are stated openly, and official syllabus documents and teacher guidance remain important final references.']];
  var L=[['Choose','Start with the right course.','Choose O Level, IGCSE, International AS & A Level or Pearson Edexcel IAL, then open your subject with its paper codes and structures.','#qualifications'],['Understand','Learn it. Recall it. Explain it.','Use focused notes, study books and flashcards. Move beyond rereading by checking whether you can retrieve the idea without looking.','#qualifications'],['Practise','Make the next step a little harder.','Use question practice and original timed mocks to test recall, method and exam rhythm.','#mock'],['Review','Let your mistakes choose the next topic.','Return to missed ideas, check your progress and use XP as encouragement rather than pressure.','#dashboard']];
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · about us · independent · student-first</span><h1>Study with direction.<br>Revise with purpose.</h1><p class="sub">Revision should feel like a way forward, not a wall. EduVerse brings clear explanations, deliberate practice and honest guidance into one study space, so you always know what to do next.</p></div>'+
  '<section class="sect" style="padding-top:20px"><span class="eyebrow">Our purpose</span><h2>One connected place to learn, practise and improve.</h2><p class="sub">Students often move between separate notes, question banks, flashcards, mock papers and chat tools. EduVerse brings those steps together. The goal is not to make students stare at more material; it is to help them understand a topic, test what stayed, discover what needs attention and return with a clearer plan.</p><div class="grid g3" style="margin-top:20px">'+P.map(function(p){return '<div class="card stack"><h3>'+p[0]+'</h3><p class="small muted">'+p[1]+'</p></div>';}).join('')+'</div></section>'+
  '<section class="sect"><span class="eyebrow">The EduVerse study loop</span><h2>From "where do I start?" to "I know my next step."</h2><div class="steps4" style="margin-top:20px">'+L.map(function(l,i){return '<a class="step" href="'+l[3]+'"><small>'+String(i+1).padStart(2,'0')+' · '+l[0]+'</small><b>'+l[1]+'</b><span>'+l[2]+'</span></a>';}).join('')+'</div></section>'+
  '<section class="sect"><div class="kshow" style="grid-template-columns:auto minmax(0,1fr)"><img src="assets/knovo-logo-sm.png" alt="Knovo logo" style="width:120px;height:120px"><div class="stack"><span class="eyebrow"><b class="k">Knovo</b> · EduVerse\'s AI study tutor</span><h2 class="h2" style="margin:0">A place to ask the follow-up question.</h2><p class="muted">Knovo helps students work through explanations, follow-ups, practice and revision planning without leaving EduVerse. What we will not pretend: Knovo does not have complete knowledge and can make mistakes. It is a study aid, not a replacement for your teacher, official syllabus or exam-board guidance.</p><a class="btn teal" href="#knovo" style="justify-self:start">Open Knovo →</a></div></div></section>'+
  '<section class="sect"><span class="eyebrow">What students can expect</span><h2>Clear labels. Original practice. No exaggerated promises.</h2><div class="grid g3" style="margin-top:20px"><div class="card stack"><h3>Free core, clearly separated access</h3><p class="small muted">Notes, flashcards, question practice, timed mocks and mock papers are free with an account. Topical past papers will be sold one by one. Nothing is on sale yet, and the site takes no payments.</p></div><div class="card stack"><h3>Original practice material</h3><p class="small muted">EduVerse mock papers and question banks are original practice resources, not official Cambridge or Pearson papers.</p></div><div class="card stack"><h3>Independent by design</h3><p class="small muted">EduVerse is not affiliated with or endorsed by Cambridge International Education or Pearson.</p></div></div></section>'+
  '<section class="sect"><span class="eyebrow">Contact us</span><h2>Get in touch</h2><div class="grid g2" style="margin-top:20px"><div class="card stack"><h3>Email</h3><p class="code" style="font-size:.95rem;user-select:all">educationalverse2027@gmail.com</p><p class="small muted">Support, partnership ideas, resource reports and subject requests.</p></div><div class="card stack"><h3>Instagram</h3><p class="code" style="font-size:.95rem;user-select:all">@eduverse.27</p><p class="small muted">Study tips, new resources and behind-the-scenes updates.</p></div></div></section></div>';
};

/* =================== PRIVACY ===================
   Open without an account, so a parent can read it before agreeing. Keep it true to what the site really does. */
V.privacy=function(el){
  function card(h,list){return '<div class="card stack"><h3>'+h+'</h3><ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:6px">'+list.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul></div>';}
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · privacy</span><h1>Your information and Knovo</h1><p class="sub">In plain words, for students and their parents or guardians.</p></div><div class="grid g2">'+
  card('What EduVerse keeps',['Your account: name, username, email, exam board and qualification.','Your study progress, XP and rankings.','Messages you send to friends and squads, and anything you are given or buy.','A count of your Knovo use, to manage credits.','Your Knovo chats are saved on your own device.','Your account and progress are stored with Supabase, our database service. The website is hosted on GitHub.','Fonts and a few tools load from Google Fonts and public code libraries, and the contact form is delivered by formsubmit.co.'])+
  card('What happens when you use Knovo',['Knovo is an AI, not a person. It can make mistakes.','What you type, the pictures you attach and the recordings you choose are sent to Cloudflare, which runs the AI models that answer, turn speech into text and make pictures.','If Cloudflare cannot answer a typed chat message, that message and the recent messages in the chat may be sent to Groq instead. Pictures and recordings are never sent to Groq.','The models are open models: Google\u2019s Gemma and Meta\u2019s Llama on Cloudflare, and OpenAI\u2019s gpt-oss and Alibaba\u2019s Qwen on Groq. Built with Llama.','EduVerse does not send them your name or email.','Cloudflare says it does not use them to train AI, and does not keep them once the answer is made, unless the law requires it.','Groq says it does not train on them. It may keep them for a short time to fix faults or stop abuse.','EduVerse does not keep the sound of a recording: it is turned into text and notes.','When you talk to Knovo, your browser turns speech into text. Some browsers use their maker\'s online service to do that.'])+
  card('Age and safety',['Knovo is for students aged 13 and over. If you are under 18, you need a parent or guardian\'s permission.','Messages and pictures are checked automatically, and Knovo refuses unsafe requests.','If an answer is wrong, upsetting or unsafe, email us and tell us what happened.','If you are worried or do not feel safe, talk to an adult you trust.'])+
  card('Your choices',['Do not type your address, school, phone number or other people\'s private details.','You can stay off the leaderboard, and you can clear your saved Knovo chats.','You, or your parent or guardian, can ask to see or delete your account and its data: email educationalverse2027@gmail.com.'])+
  '</div><p class="small muted">Last updated 29 December 2026.</p></div>';
};

/* =================== SIGN IN =================== */
/* ---------- Choose a new password (reached from the reset link in the email) ---------- */
V.newpassword=function(el){
  el.innerHTML='<div class="in page"><div class="card stack" style="max-width:480px;margin:30px auto"><span class="eyebrow"><b>EduVerse</b> · your account</span><h2 class="h2" style="margin:0">Choose a new password</h2><p class="small muted" style="margin:0">You are signed in'+(ST.profile&&ST.profile.email?' as <b>'+esc(ST.profile.email)+'</b>':'')+'. Type the password you want to use from now on.</p><form id="npForm" class="stack" style="gap:12px" novalidate><label class="field" for="np1">New password<input id="np1" type="password" autocomplete="new-password" placeholder="At least 8 characters" required></label><label class="field" for="np2">Type it again<input id="np2" type="password" autocomplete="new-password" placeholder="Type it again" required></label><button class="btn gold" type="submit" id="npBtn">Save my new password</button><p class="small" id="npNote" role="status" aria-live="polite" style="margin:0"></p></form></div></div>';
  $('#npForm').addEventListener('submit',function(e){e.preventDefault();var a=$('#np1').value,b=$('#np2').value,n=$('#npNote'),btn=$('#npBtn');
    var bad=(a.length<8||!/[A-Za-z]/.test(a)||!/\d/.test(a))?'Use at least 8 characters, with letters and numbers.':a!==b?'The two passwords do not match.':'';
    if(bad){n.style.color='var(--warn)';n.textContent=bad;return;}
    btn.disabled=true;n.style.color='';n.textContent='Saving…';
    EVLive.updatePassword(a).then(function(x){btn.disabled=false;if(!x.ok){n.style.color='var(--warn)';n.textContent=x.error;return;}EV.toast('✓ Password changed');EV.go('home');});});
  $('#np1').focus();
};
/* ---------- Educators: sign-up fields and the verification page ----------
   Choosing "Educator" only sends a request. The owner checks each one by hand before anything is given.
   Every request has its own code that must appear in the proof, so an old or ready-made picture cannot be reused. */
function eduFields(p,v){v=v||{};return '<div class="grid g2" style="gap:12px"><label class="field" for="'+p+'School">School or institute<input id="'+p+'School" maxlength="120" placeholder="Where you teach" value="'+esc(v.school||'')+'"></label><label class="field" for="'+p+'City">City<input id="'+p+'City" maxlength="80" value="'+esc(v.city||'')+'"></label></div>'+'<label class="field" for="'+p+'Subj">Subjects you teach<input id="'+p+'Subj" maxlength="200" placeholder="For example: O Level Chemistry, IGCSE Physics" value="'+esc(v.subjects||'')+'"></label>'+'<label class="field" for="'+p+'SEmail">Your school email, if you have one<input id="'+p+'SEmail" type="email" maxlength="160" placeholder="name@yourschool.edu" value="'+esc(v.school_email||'')+'"></label>'+'<div class="grid g2" style="gap:12px"><label class="field" for="'+p+'CName">Someone at your school we can confirm with<input id="'+p+'CName" maxlength="80" placeholder="Name and role, e.g. the coordinator" value="'+esc(v.contact_name||'')+'"></label><label class="field" for="'+p+'Contact">Their official email or phone<input id="'+p+'Contact" maxlength="160" value="'+esc(v.contact||'')+'"></label></div>';}
function eduRead(p){return {school:$('#'+p+'School').value.trim(),city:$('#'+p+'City').value.trim(),subjects:$('#'+p+'Subj').value.trim(),schoolEmail:$('#'+p+'SEmail').value.trim(),contactName:$('#'+p+'CName').value.trim(),contact:$('#'+p+'Contact').value.trim()};}
/* Tells the owner by email that a new request is waiting. The request itself is saved in the database;
   this is only the notification, so a failure here changes nothing for the teacher. */
function eduNotify(t,who){try{if(!EVLive.hasSession())return;EVLive.getSession().then(function(s){if(!s)return;
  fetch(EVLive.SUPA_URL+'/functions/v1/eduverse_notify_educator',{method:'POST',headers:{'Content-Type':'application/json',apikey:EVLive.SUPA_KEY,Authorization:'Bearer '+s.access_token},body:JSON.stringify({request:true})}).catch(function(){});});}catch(e){}}
function eduCheck(t){return t.school.length<3?'Please enter the name of your school or institute.':t.subjects.length<2?'Please enter the subjects you teach.':(t.schoolEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.schoolEmail))?'That school email address does not look right.':t.contact.length<5?'Please give someone at your school we can confirm with (their official email or phone).':'';}
/* =================== PARTNER AREA ===================
   A partner (a teacher the owner has named for a subject) sets the date, time and time zone of their workshop here. */
V.partner=function(el){
  var refs=EVLive.partnerSubjects(),owner=EVLive.isOwner();
  var subs=EV.SUBJ.filter(function(o){return !o.soon&&(refs.indexOf(o.ref)>=0||(owner&&EV.classOf(o)));});
  var h='<div class="in page"><div class="pageHead"><span class="eyebrow">🤝 Partner area</span><h1>Your workshops</h1><p class="sub">Set the day and time of your workshop in your own country\'s time. Students everywhere see it in their own local time, on your Classroom page and in the 🔔 bell from one week before.</p></div>';
  if(!subs.length){el.innerHTML=h+'<div class="empty" style="margin-top:10px"><b>This area is for EduVerse partners</b><span>If you teach with EduVerse and expected to see your subject here, ask the EduVerse owner to add your account as a partner, then sign out and in again.</span><a class="btn gold sm" href="#home">Back to EduVerse</a></div></div>';return;}
  var myTz='UTC';try{myTz=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch(e){}
  var zones=EV.ZONES.slice();if(!zones.some(function(z){return z[0]===myTz}))zones.unshift([myTz,myTz.replace(/_/g,' ')+' (this device)']);
  function pad(n){return String(n).padStart(2,'0');}
  h+='<div class="stack" style="gap:16px">'+subs.map(function(o,i){var row=EVLive.workshops().filter(function(x){return x.subject_ref===o.ref})[0],ws=EV.workshopOf(o),tz=row?row.tz:(zones.some(function(z){return z[0]===myTz})?myTz:'Asia/Karachi'),dv='',tv='18:00';
    if(row){try{var p={};new Intl.DateTimeFormat('en-CA',{timeZone:row.tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(row.starts_at)).forEach(function(x){p[x.type]=x.value;});dv=p.year+'-'+p.month+'-'+p.day;tv=pad(+p.hour%24)+':'+p.minute;}catch(e){}}
    return '<form class="card stack wsForm" data-ws="'+esc(o.ref)+'" novalidate><h3 style="margin:0">'+o.s.icon+' '+esc(o.s.name)+' <span class="code" style="color:var(--gold);font-size:.8em">'+esc(o.s.code)+'</span></h3>'+
      '<p class="small muted" style="margin:0" data-wsnow>'+(ws&&ws.fromPartner?'Now showing: <b style="color:var(--ivory)">'+esc(ws.title)+'</b> · '+esc(ws.when)+' · '+esc(ws.time)+(ws.where?' · '+esc(ws.where):''):'No workshop is set for this subject yet.')+'</p>'+
      '<div class="wsGrid"><label class="field">Workshop name<input name="title" maxlength="80" value="'+esc(row?row.title:'Exam workshop')+'"></label>'+
      '<label class="field">Date<input name="date" type="date" value="'+esc(dv)+'" required></label>'+
      '<label class="field">Start time<input name="time" type="time" value="'+esc(tv)+'" required></label>'+
      '<label class="field">Your time zone<select name="tz">'+zones.map(function(z){return '<option value="'+esc(z[0])+'"'+(z[0]===tz?' selected':'')+'>'+esc(z[1])+'</option>';}).join('')+'</select></label>'+
      '<label class="field wsWide">Where or how to join<input name="place" maxlength="160" placeholder="e.g. Online: the link is sent on WhatsApp" value="'+esc(row?row.place:'')+'"></label></div>'+
      '<div class="row"><button class="btn gold" type="submit">Save workshop</button>'+(row?'<button class="btn" type="button" data-wsclear>Remove it</button>':'')+'<a class="btn" href="#classroom-'+o.slug+'">Open the Classroom page</a></div><p class="small" data-wsnote role="status" aria-live="polite"></p></form>';}).join('')+'</div></div>';
  el.innerHTML=h;
  $$('.wsForm',el).forEach(function(f){var ref=f.dataset.ws,note=f.querySelector('[data-wsnote]');
    function say(m,bad){note.style.color=bad?'var(--warn)':'var(--teal)';note.textContent=m;}
    f.addEventListener('submit',function(e){e.preventDefault();var d=f.date.value,t=f.time.value,tz=f.tz.value;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return say('Choose the date of the workshop.',true);
      if(!/^\d{2}:\d{2}/.test(t))return say('Choose the start time.',true);
      var at=EV.zonedToUtc(d,t,tz);if(isNaN(at)||at.getTime()<Date.now())return say('That date and time has already passed. Choose one in the future.',true);
      var btn=f.querySelector('[type=submit]');btn.disabled=true;say('Saving…');
      EVLive.setWorkshop(ref,at.toISOString(),tz,f.title.value.trim(),f.place.value.trim()).then(function(){return EVLive.loadWorkshops();}).then(function(){EV.paintBell();EV.toast('Workshop saved');EV.render();})
        .catch(function(x){btn.disabled=false;say(x.status===404||x.code==='PGRST202'?'The workshop tool is not switched on yet. Ask the EduVerse owner to run the database update.':(x.message||'Could not save. Try again.'),true);});});
    var cl=f.querySelector('[data-wsclear]');if(cl)cl.addEventListener('click',function(){EV.ask({icon:'🗑️',title:'Remove this workshop?',text:'Students will no longer see it.',ok:'Remove it',no:'Keep it'}).then(function(yes){if(!yes)return;cl.disabled=true;
      EVLive.clearWorkshop(ref).then(function(){return EVLive.loadWorkshops();}).then(function(){EV.paintBell();EV.toast('Workshop removed');EV.render();}).catch(function(x){cl.disabled=false;say(x.message||'Could not remove it.',true);});});});});
};
V.educator=function(el){
  var u=EVLive.user()||{};
  el.innerHTML='<div class="in page"><div class="pageHead"><span class="eyebrow"><b>EduVerse</b> · for teachers</span><h1>Educator verification</h1><p class="sub">Verified educators get a badge on their account and any educator offer EduVerse is running. Every request is checked by a person, usually in about 24 hours.</p></div><div id="eduHost"><p class="small muted">Checking your request…</p></div></div>';
  var host=$('#eduHost');
  function form(v,title,intro){
    host.innerHTML='<div class="card stack" style="max-width:720px"><h3 style="margin:0">'+title+'</h3><p class="small muted" style="margin:0">'+intro+'</p><form id="eduForm" class="stack" style="gap:12px" novalidate>'+eduFields('e',v)+'<button class="btn gold" type="submit" id="eduBtn" style="justify-self:start">Send my request</button><p class="small" id="eduNote" role="status" aria-live="polite" style="margin:0"></p></form></div>';
    $('#eduForm').addEventListener('submit',function(e){e.preventDefault();var t=eduRead('e'),bad=eduCheck(t),n=$('#eduNote'),b=$('#eduBtn');
      if(bad){n.style.color='var(--warn)';n.textContent=bad;return;}
      b.disabled=true;n.style.color='';n.textContent='Sending…';
      EVLive.educatorApply(t).then(function(){eduNotify(t,{name:u.name,email:u.email});return EVLive.educatorStatus();}).then(function(r){paint(r);window.scrollTo(0,0);})
        .catch(function(x){b.disabled=false;n.style.color='var(--warn)';n.textContent=x.status===404||x.code==='PGRST202'?'Educator verification is not switched on yet. Please try again later.':(x.message||'Could not send your request.');});});
  }
  function paint(r){
    if(!r){form({},'Ask to be verified','Tell us where you teach. Your request goes straight to the EduVerse team, and we check it in about 24 hours.');return;}
    if(r.status==='approved'){host.innerHTML='<div class="card stack" style="max-width:720px;border-color:var(--goldline)"><span class="pill gold" style="width:max-content">🎓 Verified Educator</span><h3 style="margin:0">'+esc(r.school)+'</h3><p class="small muted" style="margin:0">'+esc(r.subjects)+'</p><p style="margin:0"><b>Your educator account is verified.</b> You do not need to do anything else: the gold badge shows at the top of every page and in the ☰ menu.</p><p class="small muted" style="margin:0">Thank you for teaching. To keep educator accounts safe, EduVerse notes the time, device type, time zone and country when a verified educator signs in. Only the owner can see it.</p><a class="btn gold sm" href="#home" style="justify-self:start">Back to EduVerse</a></div>';if(EV.paintDrawer)EV.paintDrawer();return;}
    if(r.status==='rejected'){form(r,'Your request was not approved','<b>Reason:</b> '+esc(r.note||'The proof could not be confirmed.')+' You can correct your details and send it again; you will get a new code.');return;}
    var mail=EVLive.SUPPORT_EMAIL,subj='Educator verification '+r.code,body='My verification code: '+r.code+'\nMy EduVerse account email: '+(u.email||'')+'\nSchool: '+r.school+'\n\n(Attach your proof to this email.)';
    host.innerHTML='<div class="card stack" style="max-width:760px"><span class="pill gold" style="width:max-content">✓ Request received</span><h3 style="margin:0">We will check it in about 24 hours</h3><p class="muted" style="margin:0">Your request for <b>'+esc(r.school)+'</b> ('+esc(r.subjects)+') is with the EduVerse team. You do not need to do anything else.</p>'+
      '<ol class="eduWays"><li><b>Keep using EduVerse.</b> Your account works normally while you wait.</li><li><b>We check your request,</b> usually within a day.</li><li><b>Once you are accepted, just sign in as usual.</b> Your 🎓 Verified Educator badge appears by itself.</li></ol>'+
      '<details class="eduMore"><summary>Want to be accepted faster? Send proof now (optional)</summary><div class="stack" style="gap:10px;margin-top:10px"><p class="small muted" style="margin:0">If we cannot confirm your school ourselves, we will ask you for one of these. Sending it now saves that step. Your personal code:</p><div class="eduCode" id="eduCode">'+esc(r.code)+'</div>'+
      '<ol class="eduWays"><li><b>An email from your official school address</b> with the code in the subject. Nothing to attach.</li><li><b>A photo of your staff card or appointment letter</b> with the code handwritten on paper next to it, in the same photo.</li><li><b>A photo of your screen</b> showing your Cambridge School Support Hub or Pearson Edexcel Online account with your name, and the handwritten code next to it.</li></ol>'+
      '<div class="row" style="gap:8px"><a class="btn gold" href="mailto:'+mail+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body)+'">✉️ Open an email with my code</a><button class="btn" type="button" id="eduCopy">Copy the code</button></div>'+
      '<p class="small muted" style="margin:0">Cover your ID number and home address: we only need your name, school and role. Your proof is deleted after the check.</p></div></details>'+
      '<p class="small muted" style="margin:0">We may contact '+esc(r.contact_name||'the person you named')+' at your school to confirm. <button class="lnk small" type="button" id="eduEdit" style="background:none;border:0;padding:0;color:var(--gold);text-decoration:underline;cursor:pointer">Change my details</button></p><a class="btn gold sm" href="#home" style="justify-self:start">Continue to EduVerse</a></div>';
    $('#eduCopy').addEventListener('click',function(){var b=this;(navigator.clipboard?navigator.clipboard.writeText(r.code):Promise.reject()).then(function(){b.textContent='✓ Copied';},function(){b.textContent=r.code;});});
    $('#eduEdit').addEventListener('click',function(){form(r,'Change your details','Your code stays the same.');});
  }
  EVLive.educatorStatus().then(paint).catch(function(x){
    if(x.status===404||x.code==='PGRST202'){host.innerHTML='<div class="empty"><b>Educator verification is not switched on yet</b><span>Please check back soon.</span><a class="btn gold sm" href="#home">Back to home</a></div>';return;}
    host.innerHTML='<div class="empty"><b>Could not load your request</b><span>'+esc(x.message||'')+'</span><button class="btn gold sm" type="button" id="eduRetry">Try again</button></div>';$('#eduRetry').addEventListener('click',function(){EV.render();});});
};
/* "Take a look inside": a static preview for visitors. It reads one real note and one real flashcard from
   the data already on the page (with fixed text as a fallback) and makes no network request. */
function peekHTML(){
  var note={t:'Work, energy & power',b:'W = Fd; KE = ½mv²; PE = mgh; P = W/t = Fv. Energy conversions & efficiency = useful output ÷ input × 100%.'},
      card={q:'Half-life definition?',a:'Time for half the unstable nuclei (or activity) to decay — constant for each isotope.'},subj='Physics';
  try{var o=EV.SUBJ.filter(function(x){return x.lk==='olevel'&&/^Physics/.test(x.s.name);})[0];
    if(o){subj=o.s.name;if(o.s.notes&&o.s.notes[1]&&o.s.notes[1].b)note={t:String(o.s.notes[1].t).replace(/^\d+\.\s*/,''),b:EV.strip(o.s.notes[1].b)};
      if(o.s.flash&&o.s.flash[1]&&o.s.flash[1].a)card=o.s.flash[1];}}catch(e){}
  return '<section class="peek" aria-label="Take a look inside"><span class="eyebrow">Take a look inside</span>'+
    '<div class="peekGrid">'+
    '<div class="peekCard"><small>📖 Short note · '+esc(subj)+'</small><b>'+esc(note.t)+'</b><p class="peekFade">'+esc(note.b)+'</p></div>'+
    '<button class="peekCard peekFlip" type="button" id="peekFlip" aria-pressed="false"><small>🃏 Flashcard · tap to flip</small><b class="pq">'+esc(card.q)+'</b><span class="pa" hidden>'+esc(card.a)+'</span></button>'+
    '<div class="peekCard peekChat"><small><b class="k">✦ Knovo</b> · your study tutor</small><p class="pu">Why does a ship float but a steel nail sinks?</p><p class="pk">A ship is shaped to push aside a lot of water. It floats because the weight of water it displaces equals its own weight. A nail displaces very little water, so the upthrust is smaller than its weight.</p></div>'+
    '</div><button class="btn gold" type="button" id="peekJoin" style="justify-self:start">Create a free account to see everything</button></section>';
}
V.signin=function(el,r){
  if(ST.profile){el.innerHTML='<div class="in page"><div class="card stack" style="max-width:520px;margin:30px auto;text-align:center;justify-items:center"><div class="avatar" data-fm="1" style="width:64px;height:64px;font-size:1.6rem;margin:12px 0">'+esc(ST.profile.name.charAt(0).toUpperCase())+'</div><h2 class="h2" style="margin:0">Signed in as '+esc(ST.profile.name)+'</h2><p class="small muted">'+esc(ST.profile.email||'')+' · '+esc(EV.planLabel())+'</p><p class="small muted">'+(EVLive.lbOptIn()?'You appear on the XP leaderboard with your display name.':'You chose not to appear on the XP leaderboard.')+' You can change this in the ☰ menu.</p><div class="row" style="justify-content:center"><a class="btn gold" href="#dashboard">My dashboard</a><a class="btn" href="#frames">My frames</a><button class="btn" type="button" id="out">Sign out</button></div></div></div>';$('#out').addEventListener('click',EV.signOut);return;}
  var tab=EV.signTab||'in';
  var lb=function(id){return '<label class="lbOpt"><input type="checkbox" id="'+id+'"'+(EVLive.lbOptIn()?' checked':'')+'><span><b>Show me on the XP leaderboard</b><small>Only your display name and XP are shown, never your email. You can change this any time in the ☰ menu.</small></span></label>';};
  var inForm='<form id="inForm" class="stack" style="gap:12px" novalidate><label class="field" for="em">Email<input id="em" type="email" placeholder="you@example.com" autocomplete="email" required></label><label class="field" for="pw">Password<input id="pw" type="password" placeholder="Your password" autocomplete="current-password" required></label>'+lb('lbOpt')+'<button class="btn gold" type="submit" id="siBtn">Sign in</button><p class="small" id="note" role="status" aria-live="polite"></p><button class="lnk small" type="button" id="forgot" style="justify-self:start">Forgot your password?</button></form>';
  var upForm='<form id="upForm" class="stack" style="gap:12px" novalidate><div class="grid g2" style="gap:12px"><label class="field" for="rName">Full name<input id="rName" autocomplete="name" maxlength="40" required></label><label class="field" for="rUser">Username<input id="rUser" autocomplete="username" maxlength="20" placeholder="letters, numbers, _" required></label></div><label class="field" for="rEmail">Email<input id="rEmail" type="email" autocomplete="email" required></label><div class="grid g2" style="gap:12px"><label class="field" for="rPw">Password<input id="rPw" type="password" autocomplete="new-password" placeholder="At least 8 characters" required></label><label class="field" for="rPw2">Repeat password<input id="rPw2" type="password" autocomplete="new-password" placeholder="Type it again" required></label></div><div class="grid g2" style="gap:12px"><label class="field" for="rBoard">Exam board<select id="rBoard"><option value="">Choose…</option><option value="cambridge">Cambridge International</option><option value="edexcel">Pearson Edexcel</option></select></label><label class="field" for="rQual">Qualification<select id="rQual"><option value="">Choose…</option><option>O Level</option><option>IGCSE</option><option>AS Level</option><option>A Level</option></select></label></div><label class="field" for="rRole">I am<select id="rRole"><option value="student">a Student</option><option value="teacher">an Educator (teacher)</option></select></label><div id="eduBox" class="eduBox stack" hidden><b>🎓 Educator verification</b><p class="small muted" style="margin:0">Fill this in and your request goes straight to the EduVerse team. We check it in about 24 hours. Once you are accepted, just sign in as usual: there is nothing else to do.</p>'+eduFields('r',{})+'</div>'+lb('lbOpt2')+'<button class="btn gold" type="submit" id="upBtn">Create my free account</button><p class="small" id="note" role="status" aria-live="polite"></p></form>';
  el.innerHTML='<div class="in page"><div class="grid g2 signGrid"><div class="stack signIntro"><span class="eyebrow"><b>EduVerse</b> · members only</span><h1 class="signH1">'+(r&&r.gated?'Sign in to open EduVerse.':'Your EduVerse account.')+'</h1><p class="muted">EduVerse is for signed-in students. One free account opens every subject, note, flashcard and practice question, plus Knovo, timed mocks and genuine rankings.</p><ul class="signPerks"><li>📚 Every O Level, IGCSE, A Level and Edexcel IAL subject</li><li>✦ Knovo, your study tutor</li><li>🏆 XP for real effort, and season rewards for the top 3</li></ul></div>'+
  '<div class="card stack signForm" style="gap:14px"><div class="seg" role="tablist"><button type="button" role="tab" data-st="in" class="'+(tab==='in'?'on':'')+'" aria-selected="'+(tab==='in')+'">Sign in</button><button type="button" role="tab" data-st="up" class="'+(tab==='up'?'on':'')+'" aria-selected="'+(tab==='up')+'">Create account</button></div>'+(tab==='in'?inForm:upForm)+'<p class="small muted" style="margin:0;text-align:center"><a href="#privacy">How EduVerse handles your information</a></p>'+
  '</div>'+peekHTML()+'</div></div>';
  $('#peekFlip').addEventListener('click',function(){var on=this.getAttribute('aria-pressed')!=='true';this.setAttribute('aria-pressed',on);this.querySelector('.pq').hidden=on;this.querySelector('.pa').hidden=!on;this.querySelector('small').textContent=on?'🃏 Answer · tap to flip back':'🃏 Flashcard · tap to flip';});
  $('#peekJoin').addEventListener('click',function(){EV.signTab='up';EV.render();var f=$('.signForm');if(f)f.scrollIntoView({behavior:'smooth',block:'start'});var n=$('#rName');if(n)n.focus({preventScroll:true});});
  $$('[data-st]',el).forEach(function(b){b.addEventListener('click',function(){EV.signTab=b.dataset.st;EV.render();});});
  var note=$('#note');function say(t,bad){note.textContent=t;note.style.color=bad?'var(--warn)':'var(--teal)';}
  if(EV.banMsg){say(EV.banMsg,true);EV.banMsg='';}
  function welcome(optIn){EV.syncProfile();EV.save();EV.paintProfile();EVLive.setLbOptIn(optIn);EV.toast('Welcome, '+ST.profile.name+'!');
    EVLive.checkOwner().then(function(){EV.paintProfile();if(EV.paintBell)EV.paintBell();EV.refreshPlan();});if(optIn)EVLive.xpSync(true);
    var back='';try{back=sessionStorage.getItem('ev_after_signin_url')||'';sessionStorage.removeItem('ev_after_signin_url');}catch(e){}
    if(/^[A-Za-z0-9._-]+\.html$/.test(back)){location.href=back;return;} /* e.g. back to the owner dashboard */
    /* an educator who is not verified yet is taken to their code and the ways to prove it */
    if((EVLive.user()||{}).role==='teacher'&&!EV.afterSignin)EVLive.educatorStatus().then(function(r){if(r&&r.status!=='approved'&&EV.route.name==='home')EV.go('educator');}).catch(function(){});
    var to=EV.afterSignin;EV.afterSignin=null;EV.go(to&&to!=='signin'?to:'home');}
  if(tab==='up'){var rr=$('#rRole');rr.addEventListener('change',function(){$('#eduBox').hidden=rr.value!=='teacher';});}
  if(tab==='in'){
    $('#inForm').addEventListener('submit',function(e){e.preventDefault();
      var em=$('#em').value.trim(),pw=$('#pw').value,btn=$('#siBtn');
      if(!em||!pw){say('Enter your email and password.',true);return;}
      btn.disabled=true;btn.textContent='Signing in…';say('');
      EVLive.signIn(em,pw).then(function(x){btn.disabled=false;btn.textContent='Sign in';if(!x.ok){say(x.error,true);return;}welcome($('#lbOpt').checked);});
    });
    $('#forgot').addEventListener('click',function(){var em=$('#em').value.trim();if(!em){say('Type your email above first, then press "Forgot your password?" again.',true);$('#em').focus();return;}
      say('Sending a reset link…');EVLive.recover(em).then(function(x){say(x.ok?'If that email has an account, a password-reset link is on its way. Check your inbox.':x.error,!x.ok);});});
  }else{
    $('#upForm').addEventListener('submit',function(e){e.preventDefault();
      var f={teacher:$('#rRole').value==='teacher'?eduRead('r'):null,name:$('#rName').value.trim(),username:$('#rUser').value.trim(),email:$('#rEmail').value.trim(),password:$('#rPw').value,board:$('#rBoard').value,qualification:$('#rQual').value,role:$('#rRole').value};
      var bad=f.name.length<2?'Please enter your full name.':!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)?'Please enter a valid email address.':EVLive.usernameOk(f.username)||((f.password.length<8||!/[A-Za-z]/.test(f.password)||!/\d/.test(f.password))?'Use a password of at least 8 characters with letters and numbers.':f.password!==$('#rPw2').value?'The two passwords do not match.':!f.board?'Please choose your exam board.':!f.qualification?'Please choose your qualification.':f.teacher?eduCheck(f.teacher):'');
      if(bad){say(bad,true);return;}
      var btn=$('#upBtn'),opt=$('#lbOpt2').checked;btn.disabled=true;btn.textContent='Creating your account…';say('');
      EVLive.signUp(f).then(function(x){btn.disabled=false;btn.textContent='Create my free account';$('#rPw').value='';$('#rPw2').value='';
        if(!x.ok){say(x.error,true);return;}
        if(f.teacher){EV.afterSignin='educator';eduNotify(f.teacher,{name:f.name,email:f.email});}
        if(x.needsConfirm){try{localStorage.setItem('ev_lb_optin',opt?'1':'0');}catch(_){}EV.signTab='in';EV.render();var n=$('#note');if(n){n.textContent='Account created. Check your inbox to confirm your email, then sign in here.';n.style.color='var(--teal)';}return;}
        welcome(opt);});
    });
  }
};

/* =================== WHAT TO ADD =================== */


/* Gate the side sheet like the live site: Knovo is for signed-in students */
var openSheet=EV.openSheet;
EV.openSheet=EV.askKnovo=function(q,extra){
  if(!ST.profile){openSheet();var log=$('#slog');log.innerHTML='';EV.kBubble(log,'sys','<b>Knovo is members-only.</b> Sign in with a free account to chat, mark answers and scan questions.<div class="row" style="justify-content:center;margin-top:8px"><a class="btn sm gold" href="#signin" data-close-sheet>Sign in</a></div>');EV.SHEET.ctx=null;return;}
  if(EV.route&&EV.route.name==='mock'&&EV.mockRunning){EV.toast('Knovo is switched off during a mock');return;}
  openSheet(q,extra);
};
/* EV.boot() is called from index.html once every script has loaded. */
})();
