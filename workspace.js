/* EduVerse Study Workspace
   A full-screen split view: the paper or notes on one side; Knovo, calculators and a working sheet on the other.
   Open with EV.openWorkspace(path, title). Working is saved on this device and can be saved as a PDF. */
(function(){
"use strict";
var EV=window.EV,LV=window.EVLive;if(!EV)return;
var LSKEY='ev_ws_v1';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
function $(s,r){return (r||document).querySelector(s);}
function readStore(){try{return JSON.parse(localStorage.getItem(LSKEY)||'{}')||{};}catch(e){return {};}}
function writeStore(o){try{localStorage.setItem(LSKEY,JSON.stringify(o));return true;}catch(e){return false;}}
var BASE=(function(){var s=document.querySelector('script[src$="workspace.js"]');return s&&s.src?s.src.replace(/[^\/]*$/,''):'';})();

var CSS='\
#wsRoot{position:fixed;inset:0;z-index:300;background:var(--void,#030405);color:var(--ivory,#eceee8);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}\
#wsRoot[hidden]{display:none}\
#wsRoot *{box-sizing:border-box}\
.wsHead{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck,#0b0e12);flex-wrap:wrap}\
.wsHead .ttl{flex:1;min-width:120px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\
.wsHead .ttl small{display:block;font-weight:500;color:var(--dim,#8b939c);font-size:.72rem}\
.wsSeg{display:flex;border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:10px;overflow:hidden}\
.wsSeg button{border:0;background:transparent;color:var(--dim,#8b939c);padding:7px 11px;font:inherit;font-size:.78rem;cursor:pointer}\
.wsSeg button.on{background:var(--gold,#f0b429);color:#241a00;font-weight:700}\
.wsB{border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);border-radius:10px;padding:7px 12px;font:inherit;font-size:.8rem;cursor:pointer}\
.wsB:hover{border-color:var(--gold,#f0b429)}\
.wsB.gold{background:var(--gold,#f0b429);color:#241a00;border-color:var(--gold,#f0b429);font-weight:700}\
.wsB.on{border-color:var(--gold,#f0b429);color:var(--gold,#f0b429)}\
.wsSplit{flex:1;min-height:0;display:flex}\
.wsSplit.stack{flex-direction:column}\
.wsPaper,.wsTools{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}\
.wsPaper{flex:0 0 56%;background:#1a1d22}\
.wsTools{flex:1 1 0;background:var(--deck,#0b0e12)}\
.wsPaper iframe,.wsPaper .wsMsg{flex:1;width:100%;border:0;background:#2a2d33}\
.wsPaperIn{flex:1;min-height:0;display:flex;flex-direction:column}\
.wsEdit{position:absolute;inset:0;z-index:8;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px}\
.wsEditIn{width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;gap:10px;background:var(--deck,#0b0e12);border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:16px;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.7)}\
.wsEditIn p{margin:0;font-size:.78rem;line-height:1.5;color:var(--dim,#8b939c)}.wsEditIn textarea{flex:1;min-height:min(52vh,420px);resize:vertical;border:1px solid var(--rim2,rgba(255,255,255,.14));background:#fdfcf7;color:#1a1a1a;border-radius:12px;padding:12px;font:15px/1.55 "Segoe UI",Inter,Arial,sans-serif}\
.wsEditIn .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}\
.wsTy{gap:6px}.wsTy select,.wsTy input{border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);border-radius:10px;padding:7px 9px;font:inherit;font-size:.82rem}.wsTy input{flex:1;min-width:120px}\
.wsMk{flex:none;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 8px;background:var(--deck,#0b0e12);border-bottom:1px solid var(--rim2,rgba(255,255,255,.14))}\
.wsMk .mkLbl{color:var(--teal,#2fe0cd);font-size:.8rem;margin-right:2px;white-space:nowrap}.wsMk .mkHint{font-size:.76rem;color:var(--dim,#8b939c);flex:1;min-width:140px}\
.wsMk .wsB{padding:5px 10px;font-size:.8rem}\
.wsMkScroll{flex:1;min-height:0;overflow:auto;background:#2a2d33;padding:10px}\
.wsMkPage{position:relative;margin:0 auto 10px;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.45);max-width:1100px}\
.wsMkPage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}\
.wsMkPage canvas.ov{touch-action:none;cursor:crosshair}\
.wsMkScroll.move canvas.ov{pointer-events:none}\
.wsMkPop{position:absolute;z-index:5;width:min(330px,94%);background:#0b0e12;border:1px solid var(--gold,#f0b429);border-radius:14px;padding:10px;box-shadow:0 14px 34px rgba(0,0,0,.6);color:var(--ivory,#eceee8);display:grid;gap:6px}\
.wsMkPop .mkKind{display:grid;gap:4px;font-size:.74rem;color:var(--dim,#8b939c);line-height:1.35}.wsMkPop .mkPic{display:flex;gap:6px;align-items:center;color:var(--ivory,#eceee8)}\
.wsMkPop b{font-size:.84rem;color:var(--teal,#2fe0cd)}.wsMkPop .wsB{text-align:left;font-size:.84rem}\
.wsMkPop form{display:flex;gap:6px}.wsMkPop input{flex:1;min-width:0;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:inherit;border-radius:10px;padding:8px 10px;font:inherit;font-size:.84rem}\
.wsMsg{display:grid;place-items:center;text-align:center;padding:24px;color:var(--dim,#8b939c)}\
.wsDiv{flex:0 0 12px;background:var(--deck2,#12171d);position:relative;cursor:col-resize;touch-action:none;border-left:1px solid var(--rim2,rgba(255,255,255,.14));border-right:1px solid var(--rim2,rgba(255,255,255,.14))}\
.wsSplit.stack .wsDiv{cursor:row-resize;border:0;border-top:1px solid var(--rim2,rgba(255,255,255,.14));border-bottom:1px solid var(--rim2,rgba(255,255,255,.14))}\
.wsDiv::after{content:"";position:absolute;left:50%;top:50%;width:4px;height:44px;margin:-22px 0 0 -2px;border-radius:3px;background:var(--dim,#8b939c);opacity:.6}\
.wsSplit.stack .wsDiv::after{width:44px;height:4px;margin:-2px 0 0 -22px}\
.wsDiv:hover::after,.wsDiv.drag::after{background:var(--gold,#f0b429);opacity:1}\
.wsSplit.drag iframe{pointer-events:none}\
.wsSplit.focus .wsTools,.wsSplit.focus .wsDiv{display:none}\
.wsSplit.focus .wsPaper{flex:1 1 auto!important}\
.wsTabs{display:flex;gap:4px;padding:6px 8px;border-bottom:1px solid var(--rim2,rgba(255,255,255,.14));overflow-x:auto;flex:none}\
.wsTabs button{border:0;background:transparent;color:var(--dim,#8b939c);padding:7px 12px;border-radius:9px;font:inherit;font-weight:600;font-size:.82rem;white-space:nowrap;cursor:pointer}\
.wsTabs button.on{background:var(--goldsoft,rgba(240,180,41,.13));color:var(--gold,#f0b429)}\
.wsPane{flex:1;min-height:0;display:flex;flex-direction:column}\
.wsPane[hidden]{display:none}\
.wsPane iframe{flex:1;border:0;width:100%;background:#10151f}\
.wsLog{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}\
.wsAsk{display:flex;gap:6px;padding:8px;border-top:1px solid var(--rim2,rgba(255,255,255,.14));flex:none}\
.wsAsk textarea{flex:1;min-width:0;resize:none;height:42px;border:1px solid var(--rim2,rgba(255,255,255,.14));background:var(--deck2,#12171d);color:var(--ivory,#eceee8);border-radius:10px;padding:10px;font:inherit}\
.wsChips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}\
.wsChips button{border:1px solid var(--rim2,rgba(255,255,255,.14));background:transparent;color:var(--dim,#8b939c);border-radius:999px;padding:5px 11px;font:inherit;font-size:.76rem;cursor:pointer}\
.wsChips button:hover{color:var(--teal,#2fe0cd);border-color:var(--tealline,rgba(47,224,205,.38))}\
.wsTool{display:flex;gap:6px;align-items:center;padding:6px 8px;flex-wrap:wrap;border-bottom:1px solid var(--rim2,rgba(255,255,255,.14));flex:none}\
.wsTool .sw{width:22px;height:22px;border-radius:50%;border:2px solid var(--rim2,rgba(255,255,255,.14));padding:0;cursor:pointer}\
.wsTool .sw.on{border-color:#fff}\
.wsTool .sp{flex:1}\
.wsSheetWrap{flex:1;min-height:0;overflow:auto;background:#2a2d33;padding:10px}\
.wsSheet{position:relative;margin:0 auto;width:100%;max-width:900px;background:#fffefb;box-shadow:0 6px 24px rgba(0,0,0,.45)}\
.wsSheet canvas{display:block;width:100%;height:auto;touch-action:none;cursor:crosshair}\
.wsSheet canvas.move{touch-action:pan-y;cursor:grab}\
.wsNote{font-size:.7rem;color:var(--dim,#8b939c);padding:5px 12px;border-top:1px solid var(--rim2,rgba(255,255,255,.14));flex:none}\
.wsMenu{position:absolute;right:12px;top:54px;z-index:5;background:var(--deck,#0b0e12);border:1px solid var(--rim2,rgba(255,255,255,.14));border-radius:12px;padding:6px;min-width:270px;max-height:60vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.6)}\
.wsMenu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;font:inherit;font-size:.82rem;padding:9px 10px;border-radius:8px;cursor:pointer}\
.wsMenu button:hover{background:var(--deck2,#12171d)}\
.wsMenu small{display:block;color:var(--dim,#8b939c)}\
#wsCycle{display:none}\
.wsSplit.tools .wsPaper,.wsSplit.tools .wsDiv{display:none}\
.wsSplit.tools .wsTools{flex:1 1 auto}\
@media (max-width:900px) and (orientation:portrait){.wsSplit{flex-direction:column}.wsDiv{cursor:row-resize;border:0;border-top:1px solid var(--rim2,rgba(255,255,255,.14));border-bottom:1px solid var(--rim2,rgba(255,255,255,.14))}.wsDiv::after{width:44px;height:4px;margin:-2px 0 0 -22px}}\
@media (max-width:900px),(max-height:500px){.wsHead{flex-wrap:nowrap;gap:6px;padding:6px 8px}.wsHead .ttl{min-width:0;font-size:.9rem}.wsHead .ttl small{display:none}.wsSeg{display:none}#wsCycle{display:inline-block}#wsTab{display:none}.wsB{padding:7px 10px}#wsSess .long,#wsClose .long{display:none}.wsNote{display:none}.wsChips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px}.wsChips button{white-space:nowrap}.wsTabs{padding:4px 6px}.wsTabs button{padding:6px 10px}}\
@media (max-height:500px){.wsTool{padding:3px 6px}.wsAsk{padding:5px}}\
';

var root=null,S=null;
function build(){
  if(root)return;
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.id='wsRoot';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Study workspace');
  root.innerHTML=
  '<div class="wsHead"><div class="ttl"><span id="wsTitle"></span><small>Study workspace</small></div>'+
  '<div class="wsSeg" role="group" aria-label="Layout"><button data-l="side" class="on">Side by side</button><button data-l="stack">Stacked</button><button data-l="tools">Tools only</button><button data-l="focus">Paper only</button></div>'+
  '<button class="wsB" id="wsCycle" title="Change layout">▤ Layout</button>'+
  '<button class="wsB" id="wsSess">☰<span class="long"> My workspaces ▾</span></button><button class="wsB" id="wsTab" title="Open the paper in its own browser tab">Open in tab</button><button class="wsB gold" id="wsClose" aria-label="Close workspace">✕<span class="long"> Close</span></button></div>'+
  '<div class="wsSplit" id="wsSplit">'+
    '<section class="wsPaper" id="wsPaper"><div class="wsTool wsMk" id="wsMk"><b class="mkLbl">✦ Show Knovo</b><button class="wsB" data-mk="box" title="Draw a box round a question, diagram or sentence">▭ Box</button><button class="wsB" data-mk="hl" title="Run the highlighter over the part you mean">🖍 Highlighter</button><button class="wsB" data-mk="move" hidden title="Scroll the paper with your finger">✋ Scroll</button><button class="wsB on" data-mk="view" title="The normal PDF view">📄 Normal view</button><span class="mkHint" id="wsMkHint">Box or highlight a part of the paper, then ask Knovo about it.</span></div><div class="wsPaperIn" id="wsPaperIn"><div class="wsMsg" id="wsPaperMsg">Opening your paper…</div></div></section>'+
    '<div class="wsDiv" id="wsDiv" role="separator" aria-label="Drag to resize" tabindex="0"></div>'+
    '<section class="wsTools"><div class="wsTabs" role="tablist"><button class="on" data-p="knovo">✦ Knovo</button><button data-p="chk" id="wsChkTab" hidden>✔ Check answers</button><button data-p="calc">Calculator</button><button data-p="graph">Graph</button><button data-p="sheet">Working sheet</button><button data-p="ms" id="wsMsTab" hidden>Mark scheme</button></div>'+
      '<div class="wsPane" id="pKnovo"><div class="wsLog" id="wsLog"></div><div class="wsChips" id="wsChips"></div><form class="wsAsk" id="wsAsk"><textarea id="wsQ" placeholder="Ask Knovo about this paper…" rows="1"></textarea><button class="wsB gold">Ask</button></form></div>'+
      '<div class="wsPane" id="pCalc" hidden></div><div class="wsPane" id="pGraph" hidden></div><div class="wsPane" id="pMs" hidden></div><div class="wsPane" id="pChk" hidden style="overflow:auto"></div>'+
      '<div class="wsPane" id="pSheet" hidden>'+
        '<div class="wsTool"><button class="wsB on" data-t="pen">Pen</button><button class="wsB" data-t="hl">Highlighter</button><button class="wsB" data-t="er">Eraser</button><button class="wsB" data-t="move" title="Scroll the sheet with your finger">Scroll</button>'+
        '<button class="sw on" data-c="#9ec1ff" style="background:#9ec1ff" aria-label="Blue"></button><button class="sw" data-c="#ff7aa8" style="background:#ff7aa8" aria-label="Pink"></button><button class="sw" data-c="#5ee39a" style="background:#5ee39a" aria-label="Green"></button><button class="sw" data-c="#1a1a1a" style="background:#1a1a1a" aria-label="Black"></button>'+
        '<span class="sp"></span><button class="wsB" id="shUndo">Undo</button><button class="wsB" id="shClear">Clear page</button></div>'+
        '<form class="wsTool wsTy" id="shType" autocomplete="off"><select id="shTyKind" aria-label="Kind of line"><option value="p">Text</option><option value="title">Title</option><option value="h">Heading</option><option value="li">Bullet point</option><option value="note">Sticky note</option></select><input id="shTyIn" maxlength="600" placeholder="Type a line, or say “Hey Knovo, start writing”" aria-label="Line to add to your notes"><button class="wsB gold">Add</button><button type="button" class="wsB" id="shTyUndo" title="Remove the last typed line">Undo line</button><button type="button" class="wsB" id="shTyEdit" title="See and change all the typed notes as text">✎ Edit text</button></form>'+
        '<div class="wsSheetWrap" id="shWrap"><div class="wsSheet"><canvas id="shCv"></canvas></div></div>'+
        '<div class="wsTool"><button class="wsB" id="shPrev">◀</button><span id="shPg">Page 1 of 1</span><button class="wsB" id="shNext">▶</button><button class="wsB" id="shAdd">+ New page</button><span class="sp"></span><span id="shSaved" class="wsNote" style="border:0;padding:0"></span><button class="wsB gold" id="shPdf">Save as PDF</button></div>'+
      '</div>'+
      '<div class="wsNote">Knovo can see the name of this paper. Your working is saved on this device.</div>'+
    '</section></div>';
  document.body.appendChild(root);

  /* layout */
  var split=$('#wsSplit',root),paper=$('#wsPaper',root),div=$('#wsDiv',root);
  var mq=window.matchMedia('(max-width:900px) and (orientation:portrait)');
  function vertical(){return split.classList.contains('stack')||mq.matches;}
  function setLayout(l){
    split.classList.toggle('stack',l==='stack');split.classList.toggle('focus',l==='focus');split.classList.toggle('tools',l==='tools');
    root.querySelectorAll('.wsSeg button').forEach(function(x){x.classList.toggle('on',x.dataset.l===l);});
    split.dataset.layout=l;paper.style.flexBasis=(l==='stack'||mq.matches)?(mq.matches?'40%':'48%'):'56%';setTimeout(sizeSheet,40);}
  root._setLayout=setLayout;
  root.querySelectorAll('.wsSeg button').forEach(function(b){b.onclick=function(){setLayout(b.dataset.l);};});
  $('#wsCycle',root).onclick=function(){var order=['stack','tools','focus'],c=split.dataset.layout||'stack';setLayout(order[(order.indexOf(c)+1)%order.length]);
    EV.toast({stack:'Paper and tools',tools:'Tools only',focus:'Paper only'}[split.dataset.layout]);};
  div.addEventListener('pointerdown',function(e){div.setPointerCapture(e.pointerId);div._d=1;div.classList.add('drag');split.classList.add('drag');});
  div.addEventListener('pointermove',function(e){if(!div._d)return;var r=split.getBoundingClientRect(),p=vertical()?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width;
    paper.style.flexBasis=(Math.max(.2,Math.min(.8,p))*100)+'%';sizeSheet();});
  function endDrag(){div._d=0;div.classList.remove('drag');split.classList.remove('drag');}
  div.addEventListener('pointerup',endDrag);div.addEventListener('pointercancel',endDrag);
  div.addEventListener('dblclick',function(){paper.style.flexBasis=(split.classList.contains('stack')||mq.matches)?(mq.matches?'40%':'48%'):'56%';sizeSheet();});
  div.addEventListener('keydown',function(e){var cur=parseFloat(paper.style.flexBasis)||56,k=e.key;
    if(k==='ArrowLeft'||k==='ArrowUp')cur-=3;else if(k==='ArrowRight'||k==='ArrowDown')cur+=3;else return;
    paper.style.flexBasis=Math.max(20,Math.min(80,cur))+'%';sizeSheet();e.preventDefault();});

  /* tabs */
  root.querySelectorAll('.wsTabs button').forEach(function(b){b.onclick=function(){showPane(b.dataset.p);};});
  $('#wsClose',root).onclick=closeWs;
  $('#wsTab',root).onclick=function(){if(!S)return;if(/^paid\//.test(S.path)&&EV.openPaid)EV.openPaid(S.path);else window.open(EV.pdfView(S.path),'_blank');};
  $('#wsSess',root).onclick=function(e){e.stopPropagation();sessionsMenu();};
  root.addEventListener('click',function(e){var m=$('.wsMenu',root);if(m&&!m.contains(e.target)&&e.target.id!=='wsSess')m.remove();});
  window.addEventListener('resize',function(){if(root&&!root.hidden)sizeSheet();});
  initKnovoUI();initSheetUI();initMarkUI();
}
function showPane(p){
  var map={knovo:'#pKnovo',calc:'#pCalc',graph:'#pGraph',sheet:'#pSheet',ms:'#pMs',chk:'#pChk'};
  root.querySelectorAll('.wsTabs button').forEach(function(x){x.classList.toggle('on',x.dataset.p===p);});
  Object.keys(map).forEach(function(k){$(map[k],root).hidden=(k!==p);});
  if(p==='calc'&&!$('#pCalc iframe',root)){$('#pCalc',root).innerHTML='<iframe title="Scientific calculator" src="'+BASE+'tools/calculator.html"></iframe>';}
  if(p==='ms'&&S&&S.ms&&!$('#pMs iframe',root)){var pm=$('#pMs',root),want=S.ms;
    if(/^paid\//.test(want)){pm.innerHTML='<div class="wsMsg">Opening the mark scheme… large files can take a moment.</div>';
      LV.paidBlob(want).then(function(b){if(!S||S.ms!==want)return;if(S.msUrl)URL.revokeObjectURL(S.msUrl);S.msUrl=URL.createObjectURL(b);pm.innerHTML='<iframe title="Mark scheme" src="'+S.msUrl+'#view=FitH&navpanes=0"></iframe>';},function(){if(S&&S.ms===want)pm.innerHTML='<div class="wsMsg"><b>The mark scheme could not be opened.</b><br>Please sign in again or try later.</div>';});}
    else pm.innerHTML='<iframe title="Mark scheme" src="'+EV.pdfView(want)+'#view=FitH&navpanes=0"></iframe>';}
  if(p==='chk'&&S&&S.ms&&EV.checker&&!$('#pChk .ck',root)){EV.checker.mount($('#pChk',root),{ms:S.ms,path:S.path,title:S.title});}
  if(p==='graph'&&!$('#pGraph iframe',root)){$('#pGraph',root).innerHTML='<iframe title="Graphing calculator" src="'+BASE+'tools/graphing.html"></iframe>';}
  if(p==='sheet')setTimeout(sizeSheet,20);
}

/* ---------------- Knovo ---------------- */
var conv=null;
function initKnovoUI(){
  var form=$('#wsAsk',root),ta=$('#wsQ',root);
  form.addEventListener('submit',function(e){e.preventDefault();if(ask(ta.value))ta.value='';});
  ta.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});
  $('#wsChips',root).addEventListener('click',function(e){var b=e.target.closest('button');if(b)ask(b.dataset.q);});
}
function ask(text){
  if(!conv||!String(text||'').trim())return false;
  $('#wsChips',root).hidden=true;
  var p=EV.kSend(conv,text);return !(p&&p.keep); /* false: not sent, keep what was typed */
}
function resetKnovo(){
  var log=$('#wsLog',root);log.innerHTML='';
  conv={turns:[],log:log,mode:'chat',ctx:{label:S.title,ref:null,topic:null,extra:'The student has this paper or notes open next to the chat: "'+S.title+'". Help them with questions from it. If they ask about a specific question, ask them to use \"Show Knovo\" above the paper (draw a box or highlight the part: you then receive a picture of it), or to type it, because you cannot see the PDF itself.'}};
  EV.kBubble(log,'a','<p><b>Hi!</b> You have <b>'+esc(S.title)+'</b> open. Ask me anything about it. To point at a question, a diagram or a sentence, use <b>Show Knovo</b> above the paper: draw a box or highlight it, and I will look at exactly that part. I can explain, mark your working, or give a hint without the answer.</p>');
  var ch=$('#wsChips',root);ch.hidden=false;
  ch.innerHTML=['Give me a hint, not the answer','Explain how to approach a 6-mark question','Mark my working (I will paste it)','Make 3 quick revision questions on this topic'].map(function(q){return '<button type="button" data-q="'+esc(q)+'">'+esc(q)+'</button>';}).join('');
}

/* ---------------- Working sheet ---------------- */
var PG=null,cv,cx,tool='pen',color='#9ec1ff',cur=null,pageIdx=0,saveT=0;
var curB=null,lastMid=null,insB=[]; /* curB: new lines go after this block (null = at the end); lastMid: the line last put in the middle of the notes */
var RATIO=1.414;
function initSheetUI(){
  cv=$('#shCv',root);cx=cv.getContext('2d');
  root.querySelectorAll('[data-t]').forEach(function(b){b.onclick=function(){tool=b.dataset.t;
    root.querySelectorAll('[data-t]').forEach(function(x){x.classList.toggle('on',x===b);});cv.classList.toggle('move',tool==='move');};});
  root.querySelectorAll('[data-c]').forEach(function(b){b.onclick=function(){color=b.dataset.c;
    root.querySelectorAll('[data-c]').forEach(function(x){x.classList.toggle('on',x===b);});
    if(tool==='er'||tool==='move'){tool='pen';root.querySelectorAll('[data-t]').forEach(function(x){x.classList.toggle('on',x.dataset.t==='pen');});cv.classList.remove('move');}};});
  function pos(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.width];}  /* both axes use the width as the unit */
  cv.addEventListener('pointerdown',function(e){if(tool==='move')return;cv.setPointerCapture(e.pointerId);
    cur={t:tool,c:color,p:[pos(e)]};PG[pageIdx].push(cur);paintSheet();e.preventDefault();});
  cv.addEventListener('pointermove',function(e){if(!cur)return;cur.p.push(pos(e));paintSheet();});
  function up(){if(cur){cur=null;queueSave();}}
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  $('#shUndo',root).onclick=function(){PG[pageIdx].pop();paintSheet();queueSave();};
  $('#shClear',root).onclick=function(){var page=pageIdx,clear=function(){PG[page]=[];paintSheet();queueSave();};if(!PG[page].length){clear();return;}EV.ask({icon:'🧽',title:'Clear this page?',text:'Your working on this page will be rubbed out.',ok:'Clear it',no:'Keep it'}).then(function(yes){if(yes)clear();});};
  $('#shPrev',root).onclick=function(){go(pageIdx-1);};$('#shNext',root).onclick=function(){go(pageIdx+1);};
  $('#shAdd',root).onclick=function(){PG.push([]);go(PG.length-1);queueSave();};
  $('#shPdf',root).onclick=savePdf;
  $('#shType',root).addEventListener('submit',function(e){e.preventDefault();var i=$('#shTyIn',root),v=i.value.trim();if(!v)return;EV.wsTypist.add($('#shTyKind',root).value,v);i.value='';i.focus();});
  $('#shTyUndo',root).onclick=function(){EV.wsTypist.undo();};
  $('#shTyEdit',root).onclick=editText;
}
function paintCur(){var el=root&&$('#shTyIn',root);if(!el)return;var ok=TY&&curB&&TY.b.indexOf(curB)>=0&&TY.b.indexOf(curB)<TY.b.length-1;
  el.placeholder=ok?'New lines go after “'+String(curB.x||'').slice(0,28)+'”. Say “go to the end” to write at the bottom again.':'Type a line, or say “Hey Knovo, start writing”';}
function go(i){pageIdx=Math.max(0,Math.min(PG.length-1,i));$('#shPg',root).textContent='Page '+(pageIdx+1)+' of '+PG.length;paintSheet();$('#shWrap',root).scrollTop=0;}
function sizeSheet(){
  if(!cv||!PG)return;var w=Math.max(200,Math.round(cv.getBoundingClientRect().width||$('#shWrap',root).clientWidth-20));
  var dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(w*RATIO*dpr);paintSheet();
}
function drawPage(ctx,w,strokes,forPdf,pi){
  var h=w*RATIO;ctx.fillStyle='#fffefb';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#e4e1d6';ctx.lineWidth=Math.max(1,w/900);
  for(var y=w*0.075;y<h;y+=w*0.04){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  if(pi!=null&&TY&&TY.b.length)tyDraw(ctx,w,pi);
  /* strokes go on their own layer so the eraser removes ink but not the paper */
  var lay=document.createElement('canvas');lay.width=ctx.canvas.width;lay.height=ctx.canvas.height;
  var l=lay.getContext('2d'),k=ctx.canvas.width/w;l.setTransform(k,0,0,k,0,0);l.lineCap='round';l.lineJoin='round';
  strokes.forEach(function(s){
    if(!s.p.length)return;l.save();
    if(s.t==='er'){l.globalCompositeOperation='destination-out';l.lineWidth=w*0.035;l.strokeStyle='#000';}
    else if(s.t==='hl'){l.globalAlpha=.4;l.lineWidth=w*0.03;l.strokeStyle=forPdf?darken(s.c):s.c;}
    else{l.lineWidth=Math.max(1.6,w*0.0035);l.strokeStyle=forPdf?darken(s.c):s.c;}
    l.beginPath();l.moveTo(s.p[0][0]*w,s.p[0][1]*w);s.p.forEach(function(q){l.lineTo(q[0]*w,q[1]*w);});if(s.p.length===1)l.lineTo(s.p[0][0]*w+.1,s.p[0][1]*w);l.stroke();l.restore();});
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(lay,0,0);ctx.restore();
}
/* pen colours are bright for the dark screen; on the white PDF page they are darkened */
function darken(c){var m={'#9ec1ff':'#1f4fd0','#ff7aa8':'#d6246e','#5ee39a':'#0e8a52','#1a1a1a':'#1a1a1a'};return m[c]||c;}
function paintSheet(){
  if(!cv||!PG)return;var w=cv.width/(Math.min(2,window.devicePixelRatio||1));var d=cv.width/w;
  cx.setTransform(d,0,0,d,0,0);
  /* on screen the sheet is white, so draw colours darkened too: keeps ink readable */
  drawPage(cx,w,PG[pageIdx].map(function(s){return {t:s.t,c:darken(s.c),p:s.p};}),false,pageIdx);
}
/* Only real changes are written. Closing or switching notes must not write an old copy back over a note that the
   Study area has since renamed, added to or deleted, and must not move it to the top of the list. */
var dirty=false;
function queueSave(){dirty=true;clearTimeout(saveT);saveT=setTimeout(saveNow,500);}
function saveNow(){
  if(!S||!dirty)return;dirty=false;clearTimeout(saveT);var o=readStore();o.docs=o.docs||{};
  var has=PG.some(function(p){return p.length;})||!!(TY&&TY.b.length);
  var prev=o.docs[S.path]||{},isNote=/^notes:/.test(S.path);
  /* a note made in the Study area stays in the list even when it is empty; working on a paper is only kept when there is some */
  if(has||(isNote&&prev.keep)){o.docs[S.path]={title:S.title,t:has||!prev.t?Date.now():prev.t,pages:PG};if(TY&&TY.b.length)o.docs[S.path].typed=TY;
    ['keep','src','sub','mins','lang'].forEach(function(k){if(prev[k]!=null)o.docs[S.path][k]=prev[k];});}else delete o.docs[S.path];
  /* the newest 20 paper workings and the newest 120 notes are kept */
  var keys=Object.keys(o.docs).sort(function(a,b){return o.docs[b].t-o.docs[a].t;});
  keys.filter(function(k){return !/^notes:/.test(k);}).slice(20).forEach(function(k){delete o.docs[k];});
  keys.filter(function(k){return /^notes:/.test(k);}).slice(120).forEach(function(k){delete o.docs[k];});
  var ok=writeStore(o);var sv=$('#shSaved',root);if(sv)sv.textContent=ok?(has?'Saved on this device':''):'Could not save (storage full)';
}
function loadWork(){curB=null;lastMid=null;
  var o=readStore(),d=o.docs&&o.docs[S.path];PG=(d&&d.pages&&d.pages.length)?d.pages:[[]];pageIdx=0;
  TY=(d&&d.typed&&Array.isArray(d.typed.b))?d.typed:tyNew();dirty=false;TYR=[];TYS=null;
  $('#shSaved',root).textContent=d?'Restored your saved working':'';go(0);
}
/* ---- PDF writer: one JPEG page per sheet page ---- */
function savePdf(){
  var tyN=TY&&TY.b.length?tyLayout(1240).pages.length:0,pages=[];PG.forEach(function(p,i){if(p.length||i===0||i<tyN)pages.push(i);});
  var W=1240,H=Math.round(W*RATIO),jobs=pages.map(function(pi){var strokes=PG[pi];
    var c=document.createElement('canvas');c.width=W;c.height=H;drawPage(c.getContext('2d'),W,strokes,true,pi);
    var d=c.toDataURL('image/jpeg',0.88).split(',')[1],bin=atob(d),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;});
  var enc=function(s){var u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i)&255;return u;};
  var parts=[],len=0,offs=[];
  function push(x){var u=typeof x==='string'?enc(x):x;parts.push(u);len+=u.length;}
  function obj(n,body){offs[n]=len;push(n+' 0 obj\n');push(body);push('\nendobj\n');}
  var N=jobs.length;push('%PDF-1.4\n');
  /* 1 catalog, 2 pages, then per page: page, content, image */
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  var kids=[];for(var i=0;i<N;i++)kids.push((3+i*3)+' 0 R');
  obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+N+' >>');
  var PW=595,PH=Math.round(595*RATIO);
  for(var j=0;j<N;j++){
    var pn=3+j*3,cn=pn+1,im=pn+2,content='q '+PW+' 0 0 '+PH+' 0 0 cm /Im0 Do Q';
    obj(pn,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+PW+' '+PH+'] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+cn+' 0 R >>');
    obj(cn,'<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream');
    offs[im]=len;push(im+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jobs[j].length+' >>\nstream\n');push(jobs[j]);push('\nendstream\nendobj\n');
  }
  var total=3+N*3,xr=len;push('xref\n0 '+total+'\n0000000000 65535 f \n');
  for(var k=1;k<total;k++)push(('0000000000'+offs[k]).slice(-10)+' 00000 n \n');
  push('trailer\n<< /Size '+total+' /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF');
  var out=new Uint8Array(len),p=0;parts.forEach(function(u){out.set(u,p);p+=u.length;});
  var blob=new Blob([out],{type:'application/pdf'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=('My working - '+S.title).replace(/[^\w .\-]+/g,'').slice(0,80)+'.pdf';document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href);},4000);EV.toast('Your working was saved as a PDF.');
}

/* ---------------- Paper ---------------- */
function loadPaper(){
  var host=$('#wsPaperIn',root),path=S.path;
  markReset();$('#wsMk',root).hidden=/^notes:/.test(path);$('#wsTab',root).hidden=/^notes:/.test(path);
  if(/^notes:/.test(path)){host.innerHTML='<div class="wsMsg"><div><b>Notes workspace</b><br>No paper is open here. Write on the Working sheet, or say “Hey Knovo, start writing”.</div></div>';return;}
  if(S.url&&S.blob){URL.revokeObjectURL(S.url);S.url='';S.blob=false;}
  host.innerHTML='<div class="wsMsg" id="wsPaperMsg">Opening your paper… large papers can take a moment.</div>';
  function show(url){host.innerHTML='<iframe title="'+esc(S.title)+'" src="'+url+'#view=FitH&navpanes=0"></iframe>';}
  function fail(msg){host.innerHTML='<div class="wsMsg"><div><b>'+esc(msg)+'</b><br><br><button class="wsB gold" id="wsRetry">Try again</button></div></div>';var b=$('#wsRetry',host);if(b)b.onclick=loadPaper;}
  if(!/^paid\//.test(path)){S.blob=false;S.url=EV.pdfView(path);show(S.url);return;}
  LV.paidBlob(path).then(function(b){S.blob=true;S.url=URL.createObjectURL(b);show(S.url);},function(e){
    if(e&&e.code==='auth'){fail('Please sign in again to open this paper.');return;}
    if(e&&e.code==='refused'){fail('This paper is not on sale yet.');return;}
    return fetch(EV.pdfView(path),{method:'HEAD'}).then(function(r){if(r.ok){S.blob=false;S.url=EV.pdfView(path);show(S.url);return;}throw 0;}).catch(function(){
      fail(e&&e.code==='network'?'Could not connect. Check your internet and try again.':'This paper could not be opened.');});});
}
function sessionsMenu(){
  var old=$('.wsMenu',root);if(old){old.remove();return;}
  var o=readStore(),docs=o.docs||{},keys=Object.keys(docs).sort(function(a,b){return docs[b].t-docs[a].t;});
  var m=document.createElement('div');m.className='wsMenu';
  m.innerHTML=keys.length?keys.map(function(k){var d=docs[k],n=d.pages.reduce(function(s,p){return s+p.length;},0);
    return '<button type="button" data-k="'+esc(k)+'">'+esc(d.title)+'<small>'+d.pages.length+' page'+(d.pages.length>1?'s':'')+' of working · '+new Date(d.t).toLocaleDateString(undefined,{day:'numeric',month:'short'})+'</small></button>';}).join(''):
    '<div style="padding:10px;color:var(--dim,#8b939c);font-size:.82rem">Nothing saved yet. Draw on the Working sheet and it is saved on this device automatically.</div>';
  m.addEventListener('click',function(e){var b=e.target.closest('[data-k]');if(!b)return;var d=docs[b.dataset.k];m.remove();openWs(b.dataset.k,d.title);});
  root.appendChild(m);
}



/* ---------------- Typed notes: Knovo as the typist ----------------
   Neat typed notes on the Working sheet, kept on the ruled lines and flowing on to new pages by themselves:
   a centred title, black headings, text in the chosen pen colour, bullets, highlights and sticky notes.
   They are added by voice (voice.js, "Hey Knovo, start writing") or with the typing row above the sheet,
   are saved with the rest of the working, and print in "Save as PDF". Freehand ink is drawn on top of them. */
var TY=null,TYS=null,TYR=[]; /* TYS: the lines as they were before the last big erase, so it can be undone */ /* TYR: lines taken off, so "put it back" can return them */
var TYC={black:'#1a1a1a',blue:'#1f4fd0',red:'#c62828',green:'#0e7a45',purple:'#6a35c9',orange:'#c45a00',pink:'#c2256e'};
var HLC={yellow:'#ffe24a',green:'#9df0b4',pink:'#ffb3cf',blue:'#a9d3ff',orange:'#ffc98a',purple:'#d7c0ff'};
var BUL={dot:'•',default:'•',normal:'•',round:'•',star:'★',stars:'★',circle:'○',circles:'○',circular:'○',dash:'–',dashes:'–',arrow:'→',arrows:'→',tick:'✓',ticks:'✓',square:'▪',squares:'▪',number:'#',numbers:'#',numbered:'#'};
function tyNew(){return {b:[],pen:TYC.blue,bul:'•'};}
var TYF='"Segoe UI",Inter,Arial,Helvetica,"Noto Sans","Noto Naskh Arabic","Noto Sans Devanagari","Noto Sans CJK SC",sans-serif',tyM=null;
var RTL=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/; /* Hebrew, Arabic, Urdu, Persian: written from the right */
function tyWrap(text,font,maxW){
  if(!tyM)tyM=document.createElement('canvas').getContext('2d');tyM.font=font;
  var out=[],line='';String(text).split(/\s+/).forEach(function(wd){if(!wd)return;var t=line?line+' '+wd:wd;
    if(tyM.measureText(t).width<=maxW||!line){line=t;
      while(tyM.measureText(line).width>maxW&&line.length>1){var k=line.length-1;while(k>1&&tyM.measureText(line.slice(0,k)).width>maxW)k--;out.push(line.slice(0,k));line=line.slice(k);}}
    else{out.push(line);line=wd;}});
  if(line)out.push(line);return out.length?out:[''];
}
/* -> {pages:[[ops]], at:[page of each block]} for a sheet w units wide */
function tyLayout(w){
  var L=w*0.09,R=w*0.93,step=w*0.04,top=w*0.075,per=Math.floor((w*RATIO-top-w*0.045)/step)-1;
  var pages=[[]],pg=0,ln=1,at=[],num=0;
  function need(n){if(ln+n>per&&ln>1){pg++;pages[pg]=[];ln=1;}}
  function base(k){return top+k*step-w*0.0075;}
  function put(o){pages[pg].push(o);}
  if(!tyM)tyM=document.createElement('canvas').getContext('2d');
  /* a note that sits "beside" the lines before it: those lines are wrapped narrower so the two never overlap */
  var narrow={},anchorOf={},startLn={};
  (TY?TY.b:[]).forEach(function(b,bi){if(b.k!=='note'||!b.side)return;var j=bi-1;while(j>=0&&(TY.b[j].k==='sp'||TY.b[j].k==='note'))j--;if(j<0||TY.b[j].k==='title'||TY.b[j].k==='pb')return;
    var k0=j;if(TY.b[j].k==='li')while(k0>0&&TY.b[k0-1].k==='li')k0--;for(var q=k0;q<=j;q++)narrow[q]=1;anchorOf[bi]=k0;});
  (TY?TY.b:[]).forEach(function(b,bi){
    var Rr=narrow[bi]?R-w*0.39:R;
    if(b.k!=='li'||b.b!=='#')num=0; /* numbering starts again after anything that is not a numbered point */
    if(b.k==='sp'){ln++;if(ln>per){pg++;pages[pg]=[];ln=1;}at[bi]=pg;return;}
    if(b.k==='pb'){pg++;pages[pg]=[];ln=1;at[bi]=pg;return;}
    var font,x0=L,maxW=Rr-L,col=b.c||TYC.blue,lines,i;
    var rtl=!!(b.x&&RTL.test(b.x));
    if(b.k==='title'){font='700 '+(w*0.038)+'px '+TYF;lines=tyWrap(b.x,font,maxW*0.92);if(ln>1)ln++;need(lines.length+1);at[bi]=pg;
      for(i=0;i<lines.length;i++){tyM.font=font;var tw=tyM.measureText(lines[i]).width;if(b.hl)put({t:'rect',x:w/2-tw/2-w*0.008,y:base(ln)-step*0.74,w:tw+w*0.016,h:step*0.92,f:b.hl,a:.6});
        put({t:'text',x:w/2,y:base(ln),s:font,c:b.c||TYC.black,al:'center',v:lines[i],rtl:rtl});if(i===lines.length-1)put({t:'rule',x:w/2-tw/2,y:base(ln)+step*0.16,w:tw,c:b.c||TYC.black,lw:w*0.0022});ln++;}
      ln++;return;}
    var itl=b.it?'italic ':'';
    if(b.k==='h'){font=itl+'700 '+(w*0.03)+'px '+TYF;lines=tyWrap(b.x,font,maxW);if(ln>1)ln++;need(lines.length+1);at[bi]=pg;col=b.c||TYC.black;}
    else if(b.k==='note'){font='500 '+(w*0.0225)+'px '+TYF;var an=startLn[anchorOf[bi]],side=!!(b.side&&an&&an.pg===pg),bw=w*(side?0.36:0.46),bx=(b.al==='left'&&!side)?L:R-bw,keepLn=ln;
      lines=tyWrap(b.x,font,bw-w*0.04);if(side)ln=Math.max(1,Math.min(per-lines.length,an.ln+(b.dy||0)));else need(lines.length+1);at[bi]=pg;
      put({t:'rect',x:bx+w*0.006,y:base(ln)-step*0.82+w*0.006,w:bw,h:(lines.length+0.55)*step,f:'#000',a:.12});
      put({t:'rect',x:bx,y:base(ln)-step*0.82,w:bw,h:(lines.length+0.55)*step,f:b.hl||'#fff3a0',a:1,st:'#e3c84a'});
      put({t:'text',x:bx+bw-w*0.012,y:base(ln)-step*0.3,s:'600 '+(w*0.02)+'px '+TYF,c:'#b89b1c',al:'right',v:'📌'});
      for(i=0;i<lines.length;i++){put({t:'text',x:rtl?bx+bw-w*0.05:bx+w*0.02,y:base(ln),s:font,c:'#3a3000',al:rtl?'right':'left',v:lines[i],rtl:rtl});ln++;}
      ln++;if(side)ln=Math.max(keepLn,ln);return;}
    else if(b.k==='li'){font=itl+(b.bd?'700 ':'400 ')+(w*0.026)+'px '+TYF;x0=L+w*0.04;maxW=Rr-x0;lines=tyWrap(b.x,font,maxW);need(lines.length);at[bi]=pg;num++;
      put({t:'text',x:rtl?R-w*0.008:L+w*0.008,y:base(ln),s:(b.b==='★'?'400 ':'700 ')+(w*(b.b==='#'?0.024:0.026))+'px '+TYF,c:col,al:rtl?'right':'left',v:b.b==='#'?num+'.':(b.b||'•'),rtl:rtl});}
    else if(b.k==='meta'){font='italic 400 '+(w*0.0195)+'px '+TYF;lines=tyWrap(b.x,font,maxW);need(lines.length);at[bi]=pg;col='#6b7280';}
    else{font=itl+(b.bd?'700 ':'400 ')+(w*0.026)+'px '+TYF;lines=tyWrap(b.x,font,maxW);need(Math.min(lines.length,3));at[bi]=pg;}
    for(i=0;i<lines.length;i++){
      if(ln>per){pg++;pages[pg]=[];ln=1;}
      if(i===0)startLn[bi]={pg:pg,ln:ln};
      var xr=b.k==='li'?R-w*0.04:R,al=(b.al&&b.k!=='li')?b.al:(rtl?'right':'left'),xp=al==='center'?(x0+xr)/2:al==='right'?xr:x0;
      tyM.font=font;var hw=tyM.measureText(lines[i]).width,xl=al==='center'?xp-hw/2:al==='right'?xp-hw:xp; /* left edge of this line */
      if(b.hl)put({t:'rect',x:xl-w*0.006,y:base(ln)-step*0.72,w:hw+w*0.012,h:step*0.9,f:b.hl,a:.6});
      put({t:'text',x:xp,y:base(ln),s:font,c:b.ph?'#b3b8c0':col,al:al,v:lines[i],rtl:rtl}); /* a planned point not yet filled in is faint */
      if(b.ul)put({t:'rule',x:xl,y:base(ln)+step*0.13,w:hw,c:col,lw:w*0.0018});
      ln++;}
  });
  return {pages:pages,at:at};
}
function tyDraw(ctx,w,pi){
  var ops=tyLayout(w).pages[pi]||[];ctx.save();ctx.textBaseline='alphabetic';
  ops.forEach(function(o){
    if(o.t==='rect'){ctx.globalAlpha=o.a==null?1:o.a;ctx.fillStyle=o.f;ctx.fillRect(o.x,o.y,o.w,o.h);ctx.globalAlpha=1;if(o.st){ctx.strokeStyle=o.st;ctx.lineWidth=Math.max(1,w/700);ctx.strokeRect(o.x,o.y,o.w,o.h);}}
    else if(o.t==='rule'){ctx.strokeStyle=o.c;ctx.lineWidth=o.lw;ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(o.x+o.w,o.y);ctx.stroke();}
    else{ctx.font=o.s;ctx.fillStyle=o.c;ctx.textAlign=o.al;try{ctx.direction=o.rtl?'rtl':'ltr';}catch(e){}ctx.fillText(o.v,o.x,o.y);}});
  ctx.restore();
}
function tyChanged(bi){
  if(bi==null||!TY||bi>=TY.b.length-1)lastMid=null;
  var lay=tyLayout(600);while(PG.length<lay.pages.length)PG.push([]);
  var pgTo=bi!=null&&lay.at[bi]!=null?lay.at[bi]:(lay.at.length?lay.at[lay.at.length-1]:pageIdx);
  go(Math.min(PG.length-1,pgTo));queueSave();
}
function tyTidy(text,kind){
  var t=String(text||'').replace(/\s+/g,' ').trim();if(!t)return '';
  t=t.charAt(0).toUpperCase()+t.slice(1);
  if(kind==='title')t=t.replace(/\b([a-z])([a-z]{3,})/g,function(m,a,b){return a.toUpperCase()+b;}).replace(/[.]+$/,'');
  else if(kind==='h')t=t.replace(/[.]+$/,'');
  else if(kind==='p'&&/[A-Za-z0-9)\]]$/.test(t))t+='.'; /* only where a full stop is the right mark: not after Urdu, Hindi or Chinese */
  return t.slice(0,900);
}
/* ---- Notes as plain text, so they can be written by Knovo, pasted, or edited as a whole ----
   "# Title"   "## Heading"   "- point"   "1. numbered point"   "> sticky note"   "! exam tip" (highlighted)
   "---" starts a new page; any other line is a paragraph. */
function tyFromText(text,o){
  o=o||{};var out=[],seenTitle=false,blank=0,pen=o.pen||(TY&&TY.pen)||TYC.blue,bul=o.bul||(TY&&TY.bul)||'•';
  function push(k,x,extra){x=String(x||'').replace(/\s+/g,' ').trim();var bold=/^\*\*.+\*\*$/.test(x)&&(k==='p'||k==='li');x=x.replace(/\*\*|__|`/g,'').trim().slice(0,900);if(bold){extra=extra||{};extra.bd=1;}if(k==='title'||k==='h')x=x.replace(/[.:]+$/,'');if(!x)return; /* kept as written: "pH", "v = u + at" and "идти" must not be re-capitalised */var b={k:k,x:x};if(k==='p'||k==='li')b.c=pen;if(k==='li')b.b=bul;if(extra)for(var e in extra)b[e]=extra[e];out.push(b);blank=0;}
  String(text||'').replace(/\r/g,'').split('\n').forEach(function(line){
    var t=line.trim(),m;
    if(!t){if(o.raw&&out.length&&!blank){out.push({k:'sp'});blank=1;}return;} /* raw: the student's own blank lines are kept */
    if(/^(-{3,}|\*{3,}|_{3,})$/.test(t)){out.push({k:'pb'});blank=0;return;}
    if((m=/^#\s+(.+)/.exec(t))){if(!seenTitle&&!out.some(function(b){return b.x;})){seenTitle=true;push('title',m[1]);}else push('h',m[1]);return;}
    if((m=/^#{2,}\s*(.+)/.exec(t))){push('h',m[1]);return;}
    if((m=/^>\s*(.+)/.exec(t))){push('note',m[1]);return;}
    if((m=/^~\s*(.+)/.exec(t))){push('meta',m[1]);return;}
    if((m=/^!\s*(.+)/.exec(t))){push('p',m[1],{hl:HLC.yellow});return;}
    if((m=/^\d{1,3}[.)]\s+(.+)/.exec(t))){push('li',m[1],{b:'#'});return;}
    if((m=/^[-*•–]\s+(.+)/.exec(t))){push('li',m[1]);return;}
    /* a very long paragraph is cut at sentence ends so nothing is lost */
    while(t.length>880){var cut=t.lastIndexOf('. ',880);if(cut<300)cut=t.lastIndexOf(' ',880);if(cut<300)cut=880;push('p',t.slice(0,cut+1));t=t.slice(cut+1).trim();}
    push('p',t);
  });
  while(out.length&&out[out.length-1].k==='sp')out.pop();
  return out.slice(0,TYMAX);
}
function tyToText(ty){
  return ((ty&&ty.b)||[]).map(function(b){
    return b.k==='title'?'# '+b.x:b.k==='h'?'## '+b.x:b.k==='li'?(b.b==='#'?'1. ':'- ')+(b.bd?'**'+b.x+'**':b.x):b.k==='note'?'> '+b.x:b.k==='meta'?'~ '+b.x:b.k==='sp'?'':b.k==='pb'?'---':(b.hl===HLC.yellow?'! ':'')+(b.bd?'**'+b.x+'**':b.x);}).join('\n');
}
var TYMAX=2500;
/* All the typed notes in one box: write, paste or correct them, then they are laid out on the sheet again.
   Colours, bullet styles and highlights of lines that were not changed are kept. */
function editText(){
  if(!root||root.hidden||!TY)return;var old=$('.wsEdit',root);if(old){old.remove();return;}
  var d=document.createElement('div');d.className='wsEdit';
  d.innerHTML='<div class="wsEditIn" role="dialog" aria-label="Edit the notes as text"><b>✎ Your notes as text</b><p># Title &nbsp;·&nbsp; ## Heading &nbsp;·&nbsp; - bullet point &nbsp;·&nbsp; 1. numbered point &nbsp;·&nbsp; &gt; sticky note &nbsp;·&nbsp; ! exam tip (highlighted) &nbsp;·&nbsp; **bold line** &nbsp;·&nbsp; ~ small grey line &nbsp;·&nbsp; --- new page. Any other line is a paragraph. Any language works.</p><textarea id="wsEditTa" dir="auto" spellcheck="true" placeholder="# My notes&#10;## First heading&#10;- A point&#10;- Another point"></textarea><div class="row"><button type="button" class="wsB gold" data-e="save">Save to the sheet</button><button type="button" class="wsB" data-e="cancel">Cancel</button><span id="wsEditMsg"></span></div></div>';
  root.appendChild(d);var ta=$('#wsEditTa',d);ta.value=tyToText(TY);setTimeout(function(){try{ta.focus();}catch(e){}},30);
  d.addEventListener('click',function(e){var b=e.target.closest('[data-e]');if(!b&&e.target!==d)return;
    if(b&&b.dataset.e==='save'){var nb=tyFromText(ta.value,{raw:true}),pool=TY.b.slice();
      nb.forEach(function(x){for(var i=0;i<pool.length;i++){var y=pool[i];if(y&&y.k===x.k&&y.x===x.x){if(y.c)x.c=y.c;if(y.hl)x.hl=y.hl;if(y.b&&x.b!=='#')x.b=y.b;if(y.it)x.it=y.it;if(y.ul)x.ul=y.ul;if(y.al)x.al=y.al;if(y.side)x.side=y.side;if(y.dy)x.dy=y.dy;pool[i]=null;break;}}});
      TY.b=nb;tyChanged(0);}
    d.remove();});
  d.addEventListener('keydown',function(e){if(e.key==='Escape'){e.stopPropagation();d.remove();}});
}
/* ---- the student's own notes, for the Study area: a list, new ones, rename, delete, the text ---- */
EV.wsNotes={
  list:function(){var o=readStore(),d=o.docs||{};return Object.keys(d).filter(function(k){return /^notes:/.test(k);}).map(function(k){var x=d[k],b=(x.typed&&x.typed.b)||[];
    return {path:k,title:x.title||'My notes',t:x.t||0,lines:b.filter(function(y){return y.x;}).length,ink:(x.pages||[]).reduce(function(s,p){return s+p.length;},0),pages:(x.pages||[]).length,src:x.src||'',sub:x.sub||'',mins:x.mins||0,
      first:(b.filter(function(y){return y.x&&y.k!=='title'&&y.k!=='meta';})[0]||{}).x||''};}).sort(function(a,b){return b.t-a.t;});},
  /* o: {title, text, sub (subject, any words), src ('typed' | 'recording' | 'knovo'), mins, lang}. Returns the new path, or '' when the device is full. */
  create:function(o){o=o||{};var st=readStore();st.docs=st.docs||{};var path='notes:own:'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
    var bl=o.text?tyFromText(o.text,{pen:TYC.blue,bul:'•',raw:!!o.raw}):[];
    st.docs[path]={title:String(o.title||'My notes').slice(0,90),t:Date.now(),pages:[[]],keep:1,src:o.src||'typed',sub:String(o.sub||'').slice(0,60)};
    if(o.mins)st.docs[path].mins=o.mins;if(o.lang)st.docs[path].lang=o.lang;
    if(bl.length)st.docs[path].typed={b:bl,pen:TYC.blue,bul:'•'};
    return writeStore(st)?path:'';},
  open:function(path){var d=(readStore().docs||{})[path];if(!d)return false;openWs(path,d.title);return true;},
  rename:function(path,title){var st=readStore(),d=st.docs&&st.docs[path];title=String(title||'').trim().slice(0,90);if(!d||!title)return false;d.title=title;return writeStore(st);},
  remove:function(path){var st=readStore();if(!st.docs||!st.docs[path])return false;delete st.docs[path];return writeStore(st);},
  text:function(path){var d=(readStore().docs||{})[path];return d&&d.typed?tyToText(d.typed):'';},
  /* add more text to the end of a saved note (used while a long recording is being written up, part by part) */
  append:function(path,text){var st=readStore(),d=st.docs&&st.docs[path];if(!d)return false;var bl=tyFromText(text,{pen:TYC.blue,bul:'•'});if(!bl.length)return true;
    d.typed=d.typed||{b:[],pen:TYC.blue,bul:'•'};var has=d.typed.b.some(function(b){return b.k==='title';});bl.forEach(function(b){if(b.k==='title'&&has)b.k='h';if(d.typed.b.length<TYMAX)d.typed.b.push(b);});d.t=Date.now();return writeStore(st);},
  /* replace all the typed lines of a saved note (ink is kept), and its title if one is given */
  setText:function(path,text,title,raw){var st=readStore(),d=st.docs&&st.docs[path];if(!d)return false;d.typed={b:tyFromText(text,{pen:TYC.blue,bul:'•',raw:!!raw}),pen:(d.typed&&d.typed.pen)||TYC.blue,bul:(d.typed&&d.typed.bul)||'•'};
    if(title)d.title=String(title).slice(0,90);d.t=Date.now();return writeStore(st);},
  meta:function(path,o){var st=readStore(),d=st.docs&&st.docs[path];if(!d)return false;for(var k in o)d[k]=o[k];return writeStore(st);},
  fromText:function(text){return tyFromText(text,{pen:TYC.blue,bul:'•'}).length;}
};
EV.wsTypist={
  ready:function(){return !!(root&&!root.hidden&&TY&&PG);},
  show:function(){if(root&&!root.hidden){if($('#wsSplit',root).classList.contains('focus'))root._setLayout('side');showPane('sheet');}},
  /* kind: title | h | p | li | note | sp (blank line) | pb (new page) */
  add:function(kind,text){
    if(!this.ready())return false;var k=({title:'title',h:'h',heading:'h',p:'p',text:'p',li:'li',bullet:'li',note:'note',sp:'sp',pb:'pb'})[kind]||'p';
    var b={k:k};if(k!=='sp'&&k!=='pb'){b.x=tyTidy(text,k);if(!b.x)return false;if(k==='p'||k==='li'){b.c=TY.pen;if(TY.bold)b.bd=1;if(TY.italic)b.it=1;if(TY.under)b.ul=1;}if(k==='li')b.b=TY.bul;}
    if(TY.b.length>=TYMAX){EV.toast('This notes sheet is full. Start a new set of notes for more.');return false;}
    var ci=curB?TY.b.indexOf(curB):-1,at;
    if(ci>=0&&ci<TY.b.length-1){at=ci+1;TY.b.splice(at,0,b);curB=b;TYR.length=0;TYS=null;this.show();tyChanged(at);if(b.x){lastMid=b;insB.push(b);}paintCur();return true;}
    curB=null;TY.b.push(b);TYR.length=0;TYS=null;this.show();tyChanged(TY.b.length-1);paintCur();return true;},
  /* ---- writing in the middle: "after theory add advantage", "go to page 1 and write", "carry on after the heading" ---- */
  cursorOn:function(){return !!(TY&&curB&&TY.b.indexOf(curB)>=0&&TY.b.indexOf(curB)<TY.b.length-1);},
  cursorEnd:function(){curB=null;lastMid=null;paintCur();return true;},
  cursorAfter:function(which){if(!this.ready())return false;var idx=this._pick(which);if(!idx.length)return false;var i=idx[idx.length-1];while(TY.b[i+1]&&TY.b[i].k==='li'&&TY.b[i+1].k==='li')i++;if(which&&which.kind==='li'){}curB=TY.b[i];lastMid=null;paintCur();tyChanged(i);return TY.b[i].x||true;},
  /* put one new line next to another: where = 'after' | 'before' */
  insert:function(which,where,kind,text){
    if(!this.ready())return false;var idx=this._pick(which);if(!idx.length)return false;
    if(TY.b.length>=TYMAX){EV.toast('This notes sheet is full. Start a new set of notes for more.');return false;}
    var ref=TY.b[where==='before'?idx[0]:idx[idx.length-1]],k=({title:'title',h:'h',heading:'h',p:'p',text:'p',li:'li',bullet:'li',note:'note'})[kind]||(ref.k==='li'?'li':'p');
    var b={k:k};b.x=tyTidy(text,k);if(!b.x)return false;
    if(k==='p'||k==='li'){b.c=(ref.k===k&&ref.c)||TY.pen;if(TY.bold)b.bd=1;if(TY.italic)b.it=1;if(TY.under)b.ul=1;}
    if(k==='li')b.b=(ref.k==='li'&&ref.b)||TY.bul;
    var at=TY.b.indexOf(ref)+(where==='before'?0:1);
    TY.b.splice(at,0,b);TYR.length=0;TYS=null;this.show();tyChanged(at);if(at<TY.b.length-1){lastMid=b;insB.push(b);}return {x:b.x,k:k,at:at,after:ref.x};},
  pen:function(name){if(!this.ready()||!TYC[name])return false;TY.pen=TYC[name];queueSave();return true;},
  /* black headings are the default; "make the heading red" recolours the last one */
  colourLast:function(name){if(!this.ready()||!TYC[name])return false;for(var i=TY.b.length-1;i>=0;i--)if(TY.b[i].x){TY.b[i].c=TYC[name];tyChanged(i);return true;}return false;},
  bullet:function(name){if(!this.ready()||!BUL[name])return false;TY.bul=BUL[name];queueSave();return true;},
  /* highlight the last line, or the line that best matches some words */
  highlight:function(colour,words){
    if(!this.ready())return false;var c=colour==='none'?null:(HLC[colour]||HLC.yellow),best=-1,bs=0,i;
    if(words){var ws=String(words).toLowerCase().split(/[^a-z0-9]+/).filter(function(x){return x.length>2;});
      for(i=0;i<TY.b.length;i++){if(!TY.b[i].x)continue;var t=TY.b[i].x.toLowerCase(),sc=0;ws.forEach(function(x){if(t.indexOf(x)>=0)sc++;});if(sc>bs||(sc===bs&&sc>0)){bs=sc;best=i;}}}
    if(best<0)for(i=TY.b.length-1;i>=0;i--)if(TY.b[i].x){best=i;break;}
    if(best<0)return false;if(c)TY.b[best].hl=c;else delete TY.b[best].hl;tyChanged(best);return TY.b[best].x;},
  undo:function(){if(!this.ready()||!TY.b.length)return false;var mi=lastMid?TY.b.indexOf(lastMid):-1;if(mi>=0){var m=TY.b.splice(mi,1)[0];TYR.push({i:mi,b:m});if(curB===m)curB=TY.b[mi-1]||null;lastMid=(curB&&insB.indexOf(curB)>=0)?curB:null;tyChanged(Math.max(0,mi-1));return m.x||true;}var b=TY.b.pop();TYR.push({i:TY.b.length,b:b});tyChanged();return b.x||true;},
  /* "put it back": the line that was just removed returns to where it was */
  redo:function(){if(!this.ready())return false;
    if(TYS){TY.b=JSON.parse(TYS);TYS=null;TYR=[];tyChanged();return 'everything that was erased';} /* a big erase comes back whole */
    if(!TYR.length)return false;var r=TYR.pop();
    if(r.restore!=null){if(!TY.b[r.i])return false;TY.b[r.i].x=r.restore;tyChanged(r.i);return r.restore;} /* words taken off a line */
    if(r.s!=null){var bb=TY.b[r.i];if(!bb||bb.x==null)return false;bb.x=bb.x+' '+r.s;tyChanged(r.i);return r.s;} /* a sentence cut from a long answer */
    if(r.was!=null&&TY.b[r.ai])TY.b[r.ai].x=r.was; /* two lines that were joined come apart again */
    var at=Math.min(r.i,TY.b.length);TY.b.splice(at,0,r.b);tyChanged(at);return r.b.x||true;},
  /* "delete line 3", "delete the line about osmosis" */
  remove:function(which){if(!this.ready())return false;var idx=this._pick(which||'last');if(!idx.length)return false;var b=TY.b.splice(idx[0],1)[0];TYR.push({i:idx[0],b:b});tyChanged(Math.max(0,idx[0]-1));return b.x||true;},
  /* "move it up" / "move it down": one place, past blank lines */
  move:function(dir,which){if(!this.ready())return false;var idx=this._pick(which||'last');if(!idx.length)return false;var i=idx[0],k=i+(dir<0?-1:1);
    while(TY.b[k]&&!TY.b[k].x)k+=dir<0?-1:1;if(!TY.b[k]||TY.b[k].k==='meta'||(TY.b[k].k==='title'&&dir<0))return false;
    var b=TY.b.splice(i,1)[0];TY.b.splice(k,0,b);tyChanged(k);return b.x;},
  /* the words of a line or of everything, for reading back */
  read:function(which){if(!this.ready())return '';var idx=this._pick(which||'last');return idx.map(function(i){return TY.b[i].x;}).join('. ');},
  stats:function(){if(!this.ready())return null;var t=TY.b.filter(function(b){return b.x&&b.k!=='meta';}),w=0;t.forEach(function(b){w+=b.x.split(/\s+/).filter(Boolean).length;});return {lines:t.length,words:w,pages:PG.length,page:pageIdx+1};},
  /* the sheet's own pages: a number, 'next', 'prev', 'first', 'last' */
  page:function(what){if(!this.ready())return null;var k=what==='next'?pageIdx+1:what==='prev'?pageIdx-1:what==='first'?0:what==='last'?PG.length-1:Math.round(Number(what))-1;if(!(k>=0&&k<PG.length))return {page:0,total:PG.length};this.show();go(k);
    var last=-1,lay=tyLayout(600);for(var bi=0;bi<TY.b.length;bi++)if(lay.at[bi]!=null&&lay.at[bi]<=k)last=bi;
    curB=(k>=PG.length-1||last<0||last>=TY.b.length-1)?null:TY.b[last];lastMid=null;paintCur();
    return {page:k+1,total:PG.length,mid:!!curB};},
  text:function(){return TY?tyToText(TY):'';},
  rename:function(title){title=String(title||'').replace(/\s+/g,' ').trim().slice(0,90);if(!this.ready()||!title)return false;S.title=title.charAt(0).toUpperCase()+title.slice(1);$('#wsTitle',root).textContent=S.title;queueSave();return S.title;},
  italic:function(on){if(!this.ready())return false;TY.italic=on?1:0;queueSave();return true;},
  underline:function(on){if(!this.ready())return false;TY.under=on?1:0;queueSave();return true;},
  /* which line an instruction is about: 'last' (default), 'heading', 'title' or 'all'; returns the indexes */
  _pick:function(which){var i,out=[],lines=[];
    if(which==='last'||!which){var cbi=curB?TY.b.indexOf(curB):-1,mi=lastMid?TY.b.indexOf(lastMid):-1;if(cbi>=0&&cbi<TY.b.length-1&&curB.x&&curB.k!=='meta')return [cbi];if(mi>=0&&lastMid.x&&lastMid.k!=='meta')return [mi];}
    for(i=0;i<TY.b.length;i++)if(TY.b[i].x&&TY.b[i].k!=='meta')lines.push(i);
    if(which==='all')return lines;
    if(which==='first')return lines.length?[lines[0]]:[];
    if(which&&typeof which==='object'){
      if(which.kind){var kk=which.kind;lines=lines.filter(function(li){return TY.b[li].k===kk;});}
      if(which.last)return lines.slice(-which.last); /* "the last three lines" */
      if(which.n){var k=which.n>0?which.n-1:lines.length+which.n;return lines[k]!=null?[lines[k]]:[];}
      if(which.words){var ws=String(which.words).toLowerCase().split(/[^a-z0-9\u00c0-\uffff]+/).filter(function(x){return x.length>1;}),best=-1,bs=0;
        lines.forEach(function(li){var t=TY.b[li].x.toLowerCase(),sc=0;ws.forEach(function(x){if(t.indexOf(x)>=0)sc++;});if(sc&&sc>=bs){bs=sc;best=li;}}); /* the latest of the best matches */
        return best>=0&&bs>=Math.ceil(ws.length*0.6)?[best]:[];}
      return [];}
    for(i=lines.length-1;i>=0;i--){var b=TY.b[lines[i]];if(which==='heading'&&b.k!=='h')continue;if(which==='title'&&b.k!=='title')continue;return [lines[i]];}
    return [];},
  /* "make it bold", "make it a heading", "make that black", "centre it": change a line already on the sheet.
     st: {bold, italic, underline (true|false), colour (a pen name), kind (title|h|p|li|note), hl (a highlighter name|'none'),
     align (left|center|right), upper, lower}. Returns the text of the line, or false when there is none. */
  styleLast:function(st,which){
    if(!this.ready())return false;var idx=this._pick(which||'last');if(!idx.length)return false;var first='';
    idx.forEach(function(i){var b=TY.b[i];first=first||b.x;
      if(st.kind&&st.kind!==b.k&&b.k!=='meta'){var to=st.kind;b.k=to;
        if(to==='title'||to==='h'){b.x=b.x.replace(/[.]+$/,'');if(!st.colour)delete b.c;delete b.b;}
        else if(to==='li'){b.x=b.x.replace(/[.]+$/,'');b.b=b.b||TY.bul;b.c=b.c||TY.pen;}
        else if(to==='p'){b.c=b.c||TY.pen;delete b.b;if(/[A-Za-z0-9)\]]$/.test(b.x))b.x+='.';}
        else if(to==='note'){delete b.c;delete b.b;}}
      if(st.colour&&TYC[st.colour])b.c=TYC[st.colour];
      if(st.bold!=null){if(st.bold)b.bd=1;else delete b.bd;}
      if(st.italic!=null){if(st.italic)b.it=1;else delete b.it;}
      if(st.underline!=null){if(st.underline)b.ul=1;else delete b.ul;}
      if(st.hl){if(st.hl==='none')delete b.hl;else b.hl=HLC[st.hl]||HLC.yellow;}
      if(st.align){if(st.align==='left')delete b.al;else b.al=st.align;}
      if(st.upper)b.x=b.x.toUpperCase();if(st.lower)b.x=b.x.toLowerCase();
      if(st.tcase)b.x=b.x.replace(/(^|[\s(“"-])([a-z])/g,function(m,p1,p2){return p1+p2.toUpperCase();});});
    tyChanged(idx[idx.length-1]);return first||true;},
  /* "change it to …": new words for the last line, its style kept */
  replaceLast:function(text){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length)return false;var b=TY.b[idx[0]],x=tyTidy(text,b.k==='li'?'li':b.k);if(!x)return false;b.x=x;tyChanged(idx[0]);return x;},
  /* a sticky note; side: beside the lines just written instead of under them */
  note:function(text,side){if(!this.add('note',text))return false;if(side){TY.b[TY.b.length-1].side=1;tyChanged(TY.b.length-1);}return TY.b[TY.b.length-1].x;},
  /* "move the note up a little", "put the note beside the points", "…back under them" */
  noteMove:function(how,steps){if(!this.ready())return false;var idx=this._pick({kind:'note',n:-1});if(!idx.length)return false;var b=TY.b[idx[0]];steps=steps||1;
    if(how==='beside'){b.side=1;b.dy=0;}
    else if(how==='below'){delete b.side;delete b.dy;}
    else if(how==='up'){if(!b.side){b.side=1;b.dy=Math.max(0,1-steps)*0;if(steps>1)b.dy=-(steps-1);}else b.dy=(b.dy||0)-steps;}
    else if(how==='down'){if(b.side)b.dy=(b.dy||0)+steps;else{var moved=this.move(1,{kind:'note',n:-1});return moved||false;}}
    else if(how==='left'){delete b.side;delete b.dy;b.al='left';}
    else if(how==='right'){delete b.al;}
    tyChanged(idx[0]);return b.x;},
  /* is there a line of this kind among the last few? */
  lastKindIs:function(kind,within){if(!TY)return false;var seen=0;for(var i=TY.b.length-1;i>=0&&seen<(within||4);i--){if(!TY.b[i].x)continue;seen++;if(TY.b[i].k===kind)return true;}return false;},
  lastKind:function(){if(!TY)return '';for(var i=TY.b.length-1;i>=0;i--)if(TY.b[i].x)return TY.b[i].k;return '';},
  hasTitle:function(){return !!(TY&&TY.b.some(function(b){return b.k==='title';}));},
  /* "capitalise the word london", "all caps nato": one word in the last few lines. mode: cap | upper | lower */
  wordCase:function(word,mode){if(!this.ready()||!word)return false;var re=new RegExp('(^|[^A-Za-z0-9])('+String(word).replace(/[^A-Za-z0-9-]/g,'')+')(?![A-Za-z0-9])','i'),seen=0;
    for(var i=TY.b.length-1;i>=0&&seen<8;i--){var b=TY.b[i];if(!b.x)continue;seen++;var m=re.exec(b.x);if(!m)continue;
      var at=b.x.toLowerCase().lastIndexOf(m[2].toLowerCase()),w=b.x.substr(at,m[2].length),nw=mode==='upper'?w.toUpperCase():mode==='lower'?w.toLowerCase():w.charAt(0).toUpperCase()+w.slice(1);
      b.x=b.x.slice(0,at)+nw+b.x.slice(at+w.length);tyChanged(i);return nw;}
    return false;},
  /* "change the title to …", "change line 2 to …": new words for a chosen line, its style kept */
  replaceAt:function(which,text){if(!this.ready())return false;var idx=this._pick(which||'last');if(!idx.length)return false;var b=TY.b[idx[idx.length-1]],x=tyTidy(text,b.k==='li'?'li':b.k);if(!x)return false;b.x=x;tyChanged(idx[idx.length-1]);return x;},
  /* "add … to the end of it": more words on the last line */
  /* more words on the last line. how: 'same' = the sentence carries on (a pause in the middle of it);
     'sentence' = a new sentence in the same paragraph (a long answer); default = the words are simply added.
     Returns the line, or false when there is no line or it is full (then the caller starts a new one). */
  appendLast:function(text,how){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length)return false;var b=TY.b[idx[0]],add=String(text||'').replace(/\s+/g,' ').trim();if(!add)return false;
    var cur=b.x,out;
    if(how==='same'&&(/[?!:;]$/.test(cur)||b.k!=='p'))return false; /* a finished question, or a heading, is not carried on */
    if(how==='sentence'){add=add.charAt(0).toUpperCase()+add.slice(1);if(/[A-Za-z0-9)\]]$/.test(add))add+='.';if(/[A-Za-z0-9)\]]$/.test(cur))cur+='.';out=cur+' '+add;}
    else{if(how==='same'&&!/^(I\b|I'|[A-Z]{2,}|[A-Z][a-z]+ [A-Z])/.test(add))add=add.charAt(0).toLowerCase()+add.slice(1);out=cur.replace(/[.]+$/,'')+' '+add;if((b.k==='p'||how==='same')&&b.k!=='h'&&b.k!=='title'&&b.k!=='li'&&/[A-Za-z0-9)\]]$/.test(out))out+='.';}
    if(out.length>880)return false;b.x=out;tyChanged(idx[0]);return b.x;},
  /* "join that to the line before": the last two lines become one */
  joinLast:function(){if(!this.ready())return false;var lines=[];for(var i=0;i<TY.b.length;i++)if(TY.b[i].x&&TY.b[i].k!=='meta')lines.push(i);if(lines.length<2)return false;
    var a=TY.b[lines[lines.length-2]],b=TY.b[lines[lines.length-1]];if(a.k==='title'||a.k==='note'||b.k==='note')return false;
    var keep=/^(I\b|I'|[A-Z]{2,}|[A-Z][a-z]+ [A-Z])/.test(b.x),add=keep?b.x:b.x.charAt(0).toLowerCase()+b.x.slice(1),glue=/^(and|but|because|which|or|so|than|whereas|although|though|while|that|to|of|in|with|for|by|when|where|if|as|is|are|was|were)\b/i.test(add)||/[,;:]$/.test(a.x)?' ':', ',out=a.x.replace(/[.]+$/,'')+glue+add;if(out.length>880)return false;var was0=a.x;a.x=out;TYR.push({i:lines[lines.length-1],b:TY.b.splice(lines[lines.length-1],1)[0],was:was0,ai:lines[lines.length-2]});tyChanged(lines[lines.length-2]);return a.x;},
  /* a long answer is one paragraph of many sentences: "delete that" there means the sentence said last */
  _cut:function(x){var re=/[.?!]["\u201d)\]]?\s+(?=[A-Z0-9("\u201c])/g,m,at=-1;while((m=re.exec(x)))at=m.index+m[0].length;return at;},
  sentences:function(){if(!TY)return 0;var idx=this._pick('last');if(!idx.length)return 0;var b=TY.b[idx[0]];if(b.k!=='p')return 0;return this._cut(b.x)>0?2:1;},
  cutSentence:function(){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length)return false;var b=TY.b[idx[0]],at=this._cut(b.x);if(b.k!=='p'||at<=0)return false;
    var gone=b.x.slice(at);b.x=b.x.slice(0,at).replace(/\s+$/,'');TYR.push({s:gone,i:idx[0]});tyChanged(idx[0]);return gone;},
  listLen:function(){if(!TY)return 0;var c=0;for(var i=TY.b.length-1;i>=0;i--){var b=TY.b[i];if(b.k==='li')c++;else if(b.x&&b.k!=='note')break;}return c;},
  /* "remove the last word", "delete the last two words" */
  cutWords:function(n){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length)return false;var b=TY.b[idx[0]];if(b.ph)return false;var end=(/[.?!]+$/.exec(b.x)||[''])[0],w=b.x.replace(/[.?!]+$/,'').split(/\s+/).filter(Boolean);n=Math.max(1,n||1);if(w.length<=n)return false;
    var gone=w.splice(w.length-n,n).join(' '),was=b.x;b.x=w.join(' ').replace(/[,;:]+$/,'')+(b.k==='p'?(end||'.'):end);TYR.push({restore:was,i:idx[0]});tyChanged(idx[0]);return {gone:gone,x:b.x};},
  /* "delete the word very": taken out of the latest line that has it */
  dropWord:function(word){if(!this.ready())return false;word=String(word||'').trim();if(!word)return false;
    var re=new RegExp('(^|[^A-Za-z0-9\u00c0-\uffff])('+word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+')+')(?![A-Za-z0-9\u00c0-\uffff])','i'),seen=0;
    for(var i=TY.b.length-1;i>=0&&seen<12;i--){var b=TY.b[i];if(!b.x||b.k==='meta'||b.ph)continue;seen++;var m=re.exec(b.x);if(!m)continue;
      var at=m.index+m[1].length,was=b.x,out=(b.x.slice(0,at)+b.x.slice(at+m[2].length)).replace(/\s{2,}/g,' ').replace(/\s+([.,;:?!])/g,'$1').trim();if(!out.replace(/[.,;:?!\s]/g,''))return false;
      b.x=out.charAt(0).toUpperCase()+out.slice(1);TYR.push({restore:was,i:i});tyChanged(i);return b.x;}
    return false;},
  /* "change divide to multiply": the latest of the last lines that has the word */
  replaceWord:function(from,to){if(!this.ready())return false;from=String(from||'').trim();to=String(to||'').trim();if(!from||!to)return false;
    var re=new RegExp('(^|[^A-Za-z0-9\u00c0-\uffff])('+from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+')+')(?![A-Za-z0-9\u00c0-\uffff])','i'),seen=0;
    for(var i=TY.b.length-1;i>=0&&seen<12;i--){var b=TY.b[i];if(!b.x||b.k==='meta'||b.ph)continue;seen++;var m=re.exec(b.x);if(!m)continue;
      var at=m.index+m[1].length,was=b.x.substr(at,m[2].length),nw=/^[A-Z]/.test(was)&&at===0&&/^[a-z]/.test(to)?to.charAt(0).toUpperCase()+to.slice(1):to;
      b.x=b.x.slice(0,at)+nw+b.x.slice(at+m[2].length);tyChanged(i);return b.x;}
    return false;},
  hasWords:function(words){if(!TY)return false;var ws=String(words||'').toLowerCase().split(/[^a-z0-9\u00c0-\uffff]+/).filter(function(x){return x.length>1;});if(!ws.length)return false;
    for(var i=TY.b.length-1;i>=0;i--){var b=TY.b[i];if(!b.x||b.k==='meta')continue;var t=b.x.toLowerCase(),all=true;ws.forEach(function(x){if(t.indexOf(x)<0)all=false;});if(all)return true;}return false;},
  /* "question mark" said on its own: the mark goes on the end of the last line */
  endMark:function(ch){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length)return false;var b=TY.b[idx[0]];if(b.ph)return false;b.x=b.x.replace(/[.,;:?!]+$/,'')+ch;tyChanged(idx[0]);return b.x;},
  dropEmpty:function(){if(!this.ready())return 0;var c=0;for(var i=TY.b.length-1;i>=0;i--)if(TY.b[i].ph){TY.b.splice(i,1);c++;}if(c){TYR.length=0;TYS=null;tyChanged(Math.max(0,TY.b.length-1));}return c;},
  planned:function(){if(!TY)return 0;var c=0;for(var i=TY.b.length-1;i>=0;i--){var b=TY.b[i];if(b.k==='li'){if(b.ph)c++;}else if(b.x&&b.k!=='note')break;}return c;},
  /* a list planned first and filled in after: "three bullet points", then "in the first one write theory" */
  planList:function(count,numbered){if(!this.ready())return 0;var c=0;count=Math.max(1,Math.min(20,count));for(var i=0;i<count&&TY.b.length<TYMAX;i++){TY.b.push({k:'li',x:'…',c:TY.pen,b:numbered?'#':TY.bul,ph:1});c++;}TYR.length=0;TYS=null;this.show();tyChanged(TY.b.length-1);return c;},
  /* the nth point of the list written last: fills an empty one, adds it if the list is shorter. Returns 'filled' | 'added' | 'changed' */
  fillPoint:function(num,text){if(!this.ready())return false;var x=tyTidy(text,'li');if(!x)return false;var end=TY.b.length-1;
    while(end>=0&&TY.b[end].k!=='li'){if(TY.b[end].x&&TY.b[end].k!=='note')return this.add('li',text)?'added':false;end--;} /* no list at the end: a new point */
    if(end<0)return this.add('li',text)?'added':false;
    var start=end;while(start>0&&(TY.b[start-1].k==='li'||TY.b[start-1].k==='sp'||TY.b[start-1].k==='note'))start--;
    var pts=[];for(var i=start;i<=end;i++)if(TY.b[i].k==='li')pts.push(i);
    if(num<0)num=pts.length||1; /* "the last one" */
    if(!num){for(var q=0;q<pts.length;q++)if(TY.b[pts[q]].ph){num=q+1;break;}if(!num)num=pts.length+1;} /* "next one": the first empty place, else a new point */
    if(num<=pts.length){var b=TY.b[pts[num-1]],was=b.ph;b.x=x;delete b.ph;tyChanged(pts[num-1]);return was?'filled':'changed';}
    var at=pts.length?pts[pts.length-1]+1:TY.b.length,proto=pts.length?TY.b[pts[pts.length-1]]:null;
    for(var k=pts.length+1;k<=num&&TY.b.length<TYMAX;k++){var nb={k:'li',x:k===num?x:'…',c:proto?proto.c:TY.pen,b:proto?proto.b:TY.bul};if(k!==num)nb.ph=1;TY.b.splice(at++,0,nb);}
    tyChanged(at-1);return 'added';},
  /* "write that again": the last line once more */
  repeatLast:function(){if(!this.ready())return false;var idx=this._pick('last');if(!idx.length||TY.b.length>=TYMAX)return false;TY.b.push(JSON.parse(JSON.stringify(TY.b[idx[0]])));tyChanged(TY.b.length-1);return TY.b[idx[0]].x;},
  /* "bold on" / "bold off": the lines written from now on */
  bold:function(on){if(!this.ready())return false;TY.bold=on?1:0;queueSave();return true;},
  clear:function(){if(!this.ready())return false;TYS=JSON.stringify(TY.b);TY.b=[];curB=null;lastMid=null;tyChanged();paintCur();return true;},
  /* "erase everything except the title": keep the title (and the headings too when keep is 'h'); returns how many lines went */
  clearExcept:function(keep){if(!this.ready())return 0;var before=TY.b.length,snap=JSON.stringify(TY.b),first=TY.b.filter(function(x){return x.x&&x.k!=='meta';})[0];
    TY.b=TY.b.filter(function(b){return b.k==='title'||(keep==='h'&&b.k==='h')||(keep==='first'&&b===first);});
    var gone=before-TY.b.length;if(gone){TYS=snap;tyChanged(0);}return gone;},
  /* "erase the bullet points": the list written last (scope 'last'), or every line of that kind ('all') */
  removeKind:function(kind,scope){if(!this.ready())return 0;var snap=JSON.stringify(TY.b),gone=0,i;
    if(scope==='all'){var keep=TY.b.filter(function(b){return b.k!==kind;});gone=TY.b.length-keep.length;TY.b=keep;}
    else{for(i=TY.b.length-1;i>=0&&TY.b[i].k!==kind;i--){} /* the last line of that kind, then back over its group */
      for(;i>=0&&(TY.b[i].k===kind||TY.b[i].k==='sp');i--){if(TY.b[i].k===kind)gone++;TY.b.splice(i,1);}}
    if(gone){TYS=snap;tyChanged();}return gone;},
  /* "erase the last three lines" */
  removeLast:function(count){if(!this.ready())return 0;var snap=JSON.stringify(TY.b),gone=0;
    for(var i=TY.b.length-1;i>=0&&gone<count;i--){if(TY.b[i].k==='meta')continue;if(TY.b[i].x)gone++;TY.b.splice(i,1);}
    if(gone){TYS=snap;tyChanged();}return gone;},
  /* several points at once: "number one theory, number two advantages" */
  addList:function(items,numbered){if(!this.ready())return 0;var self=this,c=0,old=TY.bul;if(numbered)TY.bul='#';
    items.forEach(function(x){if(self.add('li',x))c++;});TY.bul=old;if(c)queueSave();return c;},
  count:function(){return TY?TY.b.length:0;},
  state:function(){return TY?{lines:TY.b.length,pen:TY.pen,bullet:TY.bul}:null;},
  savePdf:function(){if(this.ready())savePdf();},
  /* Knovo writes the notes itself: one Knovo message, then typed on the sheet */
  compose:function(topic){
    if(!this.ready()||!LV||!LV.askKnovo)return Promise.reject(new Error('not ready'));
    var self=this,sys='You write short, accurate exam revision notes for Cambridge and Pearson Edexcel students. Reply with the notes only, in exactly this plain format: the first line starts with "# " and is the title; each section heading is on its own line starting with "## "; every point is on its own line starting with "- " and is one short sentence of at most 18 words. Use 2 to 4 sections and 10 to 16 points in total. No bold, no tables, no introduction, no closing line.';
    return LV.askKnovo({system:sys,contents:[{role:'user',parts:[{text:('Subject or paper the student has open: '+S.title+'\nWrite revision notes on: '+topic).slice(0,900)}]}]}).then(function(r){
      var bl=tyFromText(EV.readable(r&&r.text||''),{}),n=0;
      /* a sheet that already has a title gets these as a new section, not a second title */
      var has=TY.b.some(function(b){return b.k==='title';});
      bl.forEach(function(b){if(TY.b.length>=TYMAX)return;if(b.k==='title'&&has)b.k='h';TY.b.push(b);n++;});
      if(!n)throw new Error('empty');self.show();tyChanged(TY.b.length-n);return n;});
  }
};

/* ---------------- Show Knovo: box or highlight a part of the paper ----------------
   The browser's own PDF viewer cannot tell a web page what is selected in it. So for marking, the paper is drawn
   here with pdf.js: each page is a canvas with a second canvas on top to draw on. The boxed or highlighted part is
   drawn again at high resolution and sent to Knovo as a picture, with the student's question. */
var MK={mode:'view',shown:false,doc:null,pages:[],sel:null,tok:0},PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/',pdfLoad=null;
function pdfLib(){if(window.pdfjsLib)return Promise.resolve();
  if(!pdfLoad)pdfLoad=new Promise(function(ok,no){var sc=document.createElement('script');sc.src=PDFJS+'pdf.min.js';
    sc.onload=function(){try{window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';}catch(e){}ok();};sc.onerror=function(){pdfLoad=null;no(new Error('pdf'));};document.head.appendChild(sc);});
  return pdfLoad;}
function markButtons(){if(!root)return;root.querySelectorAll('[data-mk]').forEach(function(b){b.classList.toggle('on',b.dataset.mk===MK.mode);if(b.dataset.mk==='move')b.hidden=!MK.shown;});
  var h=$('#wsMkHint',root);if(h)h.textContent=MK.mode==='box'?'Drag a box round the part you mean.':MK.mode==='hl'?'Run the highlighter over the part you mean.':MK.mode==='move'?'Scrolling. Choose Box or Highlighter to mark.':'Box or highlight a part of the paper, then ask Knovo about it.';
  var sc=$('#wsMkScroll',root);if(sc)sc.classList.toggle('move',MK.mode==='move');}
function markReset(){MK.tok++;MK.textP=null;MK.textDoc=null;if(MK.doc){try{MK.doc.destroy();}catch(e){}}MK.doc=null;MK.pages=[];MK.sel=null;MK.shown=false;MK.mode='view';if(MK.io){MK.io.disconnect();MK.io=null;}markButtons();}
function initMarkUI(){$('#wsMk',root).addEventListener('click',function(e){var b=e.target.closest('[data-mk]');if(b)setMark(b.dataset.mk);});}
function setMark(mode){
  if(!S)return;
  if(mode==='view'){if(MK.shown)loadPaper();else{MK.mode='view';markButtons();}return;}
  MK.mode=mode;markButtons();
  if(!MK.shown)openMarkView();
}
function openMarkView(){
  var host=$('#wsPaperIn',root),mine=++MK.tok,src=S.url;
  if(!src){MK.mode='view';markButtons();EV.toast('The paper is still opening. Try again in a moment.');return;}
  MK.shown=true;markButtons();
  host.innerHTML='<div class="wsMsg">Getting the paper ready to mark…</div>';
  function fail(){if(mine!==MK.tok)return;MK.shown=false;MK.mode='view';markButtons();host.innerHTML='<div class="wsMsg"><div><b>The marking view could not be opened.</b><br>Check your internet and try again.<br><br><button class="wsB gold" id="wsMkBack">Back to the paper</button></div></div>';var b=$('#wsMkBack',host);if(b)b.onclick=loadPaper;}
  pdfLib().then(function(){return fetch(src);}).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).then(function(buf){return window.pdfjsLib.getDocument({data:buf}).promise;}).then(function(doc){
    if(mine!==MK.tok){try{doc.destroy();}catch(e){}return;}
    MK.doc=doc;return doc.getPage(1).then(function(p1){
      var v=p1.getViewport({scale:1}),ar=v.width/v.height,h='';
      for(var i=1;i<=doc.numPages;i++)h+='<div class="wsMkPage" data-p="'+i+'" style="aspect-ratio:'+ar.toFixed(4)+'"><canvas class="pg"></canvas><canvas class="ov"></canvas></div>';
      host.innerHTML='<div class="wsMkScroll'+(MK.mode==='move'?' move':'')+'" id="wsMkScroll">'+h+'</div>';
      var sc=$('#wsMkScroll',host);
      MK.io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)mkDrawPage(e.target,mine);});},{root:sc,rootMargin:'700px 0px'});
      sc.querySelectorAll('.wsMkPage').forEach(function(d){MK.io.observe(d);});
      markWire(sc);
    });
  }).catch(fail);
}
function mkDrawPage(div,mine){
  if(div._done||!MK.doc||mine!==MK.tok)return;div._done=1;
  MK.doc.getPage(+div.dataset.p).then(function(pg){
    if(mine!==MK.tok)return;
    var v1=pg.getViewport({scale:1});div.style.aspectRatio=(v1.width/v1.height).toFixed(4);
    var w=div.clientWidth||600,sc=Math.min(2,window.devicePixelRatio||1)*w/v1.width,vp=pg.getViewport({scale:sc}),cv=div.querySelector('.pg');
    cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
    return pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  }).catch(function(){div._done=0;});
}
function ovClear(){if(!root)return;root.querySelectorAll('.wsMkPage canvas.ov').forEach(function(c){var x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);});var p=$('.wsMkPop',root);if(p)p.remove();MK.sel=null;}
function markWire(sc){
  var cur=null;
  function fit(c){var r=c.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);if(c.width!==Math.round(r.width*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);}return r;}
  function at(c,e){var r=c.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
  function paint(){var c=cur.c,x=c.getContext('2d'),W=c.width,H=c.height;x.clearRect(0,0,W,H);
    if(cur.mode==='box'){var a=cur.p[0],b=cur.p[cur.p.length-1],X=Math.min(a[0],b[0])*W,Y=Math.min(a[1],b[1])*H,w=Math.abs(a[0]-b[0])*W,h=Math.abs(a[1]-b[1])*H;
      x.fillStyle='rgba(240,180,41,.16)';x.fillRect(X,Y,w,h);x.lineWidth=Math.max(2,W/400);x.strokeStyle='#f0b429';x.setLineDash([W/90,W/130]);x.strokeRect(X,Y,w,h);x.setLineDash([]);}
    else{x.lineCap='round';x.lineJoin='round';x.lineWidth=W*0.03;x.strokeStyle='rgba(255,226,74,.45)';x.beginPath();cur.p.forEach(function(q,i){if(i)x.lineTo(q[0]*W,q[1]*H);else x.moveTo(q[0]*W,q[1]*H);});if(cur.p.length===1)x.lineTo(cur.p[0][0]*W+.1,cur.p[0][1]*H);x.stroke();}}
  sc.addEventListener('pointerdown',function(e){var c=e.target.closest('canvas.ov');if(!c||(MK.mode!=='box'&&MK.mode!=='hl'))return;if(e.button)return;
    ovClear();fit(c);try{c.setPointerCapture(e.pointerId);}catch(x){}cur={c:c,mode:MK.mode,p:[at(c,e)]};paint();e.preventDefault();});
  sc.addEventListener('pointermove',function(e){if(!cur)return;cur.p.push(at(cur.c,e));paint();});
  function up(){if(!cur)return;var xs=cur.p.map(function(q){return q[0];}),ys=cur.p.map(function(q){return q[1];}),pad=cur.mode==='hl'?0.022:0,ar=cur.c.width/cur.c.height;
    var b=[Math.max(0,Math.min.apply(0,xs)-pad),Math.max(0,Math.min.apply(0,ys)-pad*ar),Math.min(1,Math.max.apply(0,xs)+pad),Math.min(1,Math.max.apply(0,ys)+pad*ar)],div=cur.c.parentNode;cur=null;
    if((b[2]-b[0])<0.03||(b[3]-b[1])<0.008){ovClear();return;}
    var sel=MK.sel={p:+div.dataset.p,b:b};
    /* words inside the box are read here, on the device: a part that is text goes to Knovo as words, not as a picture */
    markText(sel).then(function(r){sel.text=r.text;sel.textual=r.textual;},function(){}).then(function(){if(MK.sel===sel)markPop(div,b);});}
  sc.addEventListener('pointerup',up);sc.addEventListener('pointercancel',up);
}
function markText(sel){
  return MK.doc.getPage(sel.p).then(function(pg){var v=pg.getViewport({scale:1}),b=sel.b,X0=b[0]*v.width,X1=b[2]*v.width,Y0=b[1]*v.height,Y1=b[3]*v.height;
    return pg.getTextContent().then(function(tc){var rows=[],hs=0;
      tc.items.forEach(function(it){if(!it.str||!it.str.trim())return;var tr=window.pdfjsLib.Util.transform(v.transform,it.transform),h=Math.hypot(tr[2],tr[3])||10,x=tr[4],y=tr[5],cx=x+(it.width||0)/2,cy=y-h*0.35;
        if(cx<X0||cx>X1||cy<Y0||cy>Y1)return;rows.push({x:x,y:y,h:h,s:it.str});hs+=h;});
      rows.sort(function(a,c){return Math.abs(a.y-c.y)<Math.max(3,a.h*0.5)?a.x-c.x:a.y-c.y;});
      var lines=[],cur=null;rows.forEach(function(r){if(cur&&Math.abs(r.y-cur.y)<Math.max(3,r.h*0.5))cur.s+=(/\s$/.test(cur.s)||/^\s/.test(r.s)?'':' ')+r.s;else{cur={y:r.y,s:r.s};lines.push(cur);}});
      var text=lines.map(function(l){return l.s.replace(/\s+/g,' ').trim();}).filter(Boolean).join('\n');
      var avg=rows.length?hs/rows.length:10;
      /* mostly words: the lines of text fill most of the box. A diagram, graph or table picture leaves it mostly empty of text. */
      return {text:text,textual:text.length>=20&&lines.length*avg*1.5>=(Y1-Y0)*0.55};});});
}
function markPop(div,b){
  var old=$('.wsMkPop',root);if(old)old.remove();
  var p=document.createElement('div');p.className='wsMkPop';
  var below=b[3]<0.78;p.style.left=Math.max(1,Math.min(100-62,b[0]*100))+'%';if(below)p.style.top='calc('+(b[3]*100)+'% + 8px)';else p.style.bottom='calc('+((1-b[1])*100)+'% + 8px)';
  var sel=MK.sel||{},kind=sel.textual?'<label class="mkKind"><span>📄 This part is text, so it is sent as words (a normal message).</span><span class="mkPic"><input type="checkbox" id="wsMkPic"> send the picture too</span></label>':'<div class="mkKind"><span>🖼 '+(sel.text?'This part has a diagram or little text':'This part has no readable text')+', so Knovo is sent a picture of it.</span></div>';
  p.innerHTML='<b>✦ Ask Knovo about this part</b>'+kind+['What does this mean?','Explain this step by step','Give me a hint for this, not the answer'].map(function(q){return '<button type="button" class="wsB" data-q="'+esc(q)+'">'+esc(q)+'</button>';}).join('')+
    '<form><input type="text" maxlength="300" placeholder="Or type your own question…" aria-label="Your question about this part"><button class="wsB gold">Ask</button></form><button type="button" class="wsB" data-x style="text-align:center;opacity:.8">Cancel</button>';
  div.appendChild(p);
  p.addEventListener('pointerdown',function(e){e.stopPropagation();});
  p.addEventListener('click',function(e){var q=e.target.closest('[data-q]');if(q){askMarked(q.dataset.q);return;}if(e.target.closest('[data-x]'))ovClear();});
  p.querySelector('form').addEventListener('submit',function(e){e.preventDefault();var v=p.querySelector('input').value.trim();askMarked(v||'What does this mean?');});
}
/* draw the marked part again, sharp, and hand it to Knovo as a picture */
function askMarked(question){
  var sel=MK.sel;if(!sel||!MK.doc||!conv)return false;
  var pc=$('#wsMkPic',root),withPic=!sel.textual||!!(pc&&pc.checked);
  var pop=$('.wsMkPop',root);if(pop)pop.remove();
  if(!withPic){
    if($('#wsSplit',root).classList.contains('focus'))root._setLayout('side');
    showPane('knovo');$('#wsChips',root).hidden=true;
    EV.kSend(conv,String(question||'What does this mean?')+'\n\nThe part of the paper I marked reads:\n“'+String(sel.text).slice(0,2500)+'”');
    return true;
  }
  MK.doc.getPage(sel.p).then(function(pg){
    var v1=pg.getViewport({scale:1}),b=sel.b,rw=(b[2]-b[0])*v1.width,rh=(b[3]-b[1])*v1.height;
    var sc=Math.max(1.2,Math.min(4,1500/Math.max(rw,rh),2200000/(rw*rh)>0?Math.sqrt(2200000/(rw*rh)):4));
    var cv=document.createElement('canvas');cv.width=Math.max(8,Math.round(rw*sc));cv.height=Math.max(8,Math.round(rh*sc));
    var vp=pg.getViewport({scale:sc,offsetX:-b[0]*v1.width*sc,offsetY:-b[1]*v1.height*sc}),cx2=cv.getContext('2d');cx2.fillStyle='#fff';cx2.fillRect(0,0,cv.width,cv.height);
    return pg.render({canvasContext:cx2,viewport:vp}).promise.then(function(){return new Promise(function(ok){cv.toBlob(ok,'image/png');});});
  }).then(function(blob){
    if(!blob)throw 0;var f;try{f=new File([blob],'part-of-the-paper.png',{type:'image/png'});}catch(e){f=blob;f.name='part-of-the-paper.png';}
    if($('#wsSplit',root).classList.contains('focus'))root._setLayout('side');
    showPane('knovo');$('#wsChips',root).hidden=true;
    EV.kSend(conv,String(question||'What does this mean?')+' (I have marked this part of the paper for you: see the picture.)',{images:[f],texts:[]});
  }).catch(function(){EV.toast('That part could not be sent. Try marking it again.');});
  return true;
}
/* voice and other tools: "what does this mean" uses the marked part when there is one */
EV.wsAskMarked=function(q){return !!(root&&!root.hidden&&MK.sel&&MK.doc&&askMarked(q));};
EV.wsIsOpen=function(){return !!(root&&!root.hidden);};
EV.wsTitle=function(){return root&&!root.hidden&&S?S.title:'';};
EV.wsPath=function(){return root&&!root.hidden&&S?S.path:'';};
/* a typed or spoken question goes to the workspace's own Knovo tab while the workspace is open */
EV.wsAsk=function(t){if(!(root&&!root.hidden&&conv&&String(t||'').trim()))return false;if($('#wsSplit',root).classList.contains('focus'))root._setLayout('side');showPane('knovo');ask(t);return true;};
EV.wsMark=function(mode){if(root&&!root.hidden)setMark(mode);};
/* ---- for voice control: layout, tool tabs, and moving round the paper by page or by words ----
   Page commands use the page-by-page view (the same one as Box / Highlighter, in its Scroll mode), because there
   the workspace knows which page is on screen and can jump to any page. */
function wsOn(){return !!(root&&!root.hidden&&S);}
EV.wsHasPaper=function(){return wsOn()&&!/^notes:/.test(S.path);};
EV.wsLayout=function(l){if(!wsOn())return '';if(l){if(l==='side'&&window.matchMedia('(max-width:900px) and (orientation:portrait)').matches)l='stack';root._setLayout(l);}return $('#wsSplit',root).dataset.layout||'';};
EV.wsPane=function(p){if(!wsOn())return false;var b=root.querySelector('.wsTabs button[data-p="'+p+'"]');if(!b||b.hidden)return false;if($('#wsSplit',root).classList.contains('focus'))root._setLayout('side');showPane(p);return true;};
function pagesReady(){
  if(!EV.wsHasPaper())return Promise.reject(new Error('nopaper'));
  if($('#wsSplit',root).classList.contains('tools'))EV.wsLayout('side');
  var tries=0;
  return new Promise(function(ok,no){(function wait(){
    if(!wsOn())return no(new Error('closed'));
    var sc=$('#wsMkScroll',root);
    if(sc&&MK.doc)return ok(sc);
    if(!MK.shown&&S.url)setMark('move');          /* opens the page-by-page view */
    if(++tries>120)return no(new Error('slow'));
    setTimeout(wait,150);})();});
}
function pageNow(sc){var top=sc.getBoundingClientRect().top+sc.clientHeight*0.35,cur=1;sc.querySelectorAll('.wsMkPage').forEach(function(d){if(d.getBoundingClientRect().top<=top)cur=+d.dataset.p;});return cur;}
function pageGo(sc,n){var d=sc.querySelector('.wsMkPage[data-p="'+n+'"]');if(d)sc.scrollTop+=d.getBoundingClientRect().top-sc.getBoundingClientRect().top-6;}
function pageTexts(){
  if(MK.textP&&MK.textDoc===MK.doc)return MK.textP;
  var doc=MK.doc,out=[],i=1;MK.textDoc=doc;
  MK.textP=(function next(){if(i>doc.numPages)return Promise.resolve(out);
    return doc.getPage(i).then(function(pg){return pg.getTextContent();}).then(function(tc){out[i]=tc.items.map(function(x){return x.str;}).join(' ').replace(/\s+/g,' ').toLowerCase();i++;return next();},function(){out[i]='';i++;return next();});})();
  return MK.textP;
}
/* what: a page number, or 'next' | 'prev' | 'first' | 'last' | 'contents' | 'now'. Resolves {page,total} or {page:0,total,why}. */
EV.wsPage=function(what){
  return pagesReady().then(function(sc){
    var total=MK.doc.numPages,cur=pageNow(sc),n=cur;
    if(what==='now')return {page:cur,total:total};
    if(what==='next')n=cur+1;else if(what==='prev')n=cur-1;else if(what==='first')n=1;else if(what==='last')n=total;
    else if(what==='contents')return pageTexts().then(function(tx){var k,lim=Math.min(total,10);
      /* EduVerse books call it "In this part" or "In this book"; other PDFs say "Contents" at the top of the page */
      for(k=1;k<=lim;k++)if(/\b(table of contents|in this (part|book|pack|guide|booklet)|chapters? in this|what is in this)\b/.test(tx[k]||'')){pageGo(sc,k);return {page:k,total:total};}
      for(k=1;k<=lim;k++)if(/\bcontents\b/.test((tx[k]||'').slice(0,300))){pageGo(sc,k);return {page:k,total:total};}
      return {page:0,total:total,why:'nocontents'};});
    else n=Math.round(Number(what));
    if(!(n>=1&&n<=total))return {page:0,total:total,why:'range',asked:n};
    pageGo(sc,n);return {page:n,total:total};
  });
};
/* jump to the next page that mentions these words (all of them); wraps round to the start */
EV.wsFind=function(text){
  var words=String(text||'').toLowerCase().replace(/[^a-z0-9\s.-]/g,' ').split(/\s+/).filter(function(w){return w.length>1&&!/^(the|of|and|on|in|to|for|about|an|is|are)$/.test(w);});
  return pagesReady().then(function(sc){
    if(!words.length)return {page:0,total:MK.doc.numPages,why:'empty'};
    return pageTexts().then(function(tx){
      var total=MK.doc.numPages,cur=pageNow(sc),hits=[],k;
      /* "chapter 14" and "section 12.2" look for the heading itself ("14 · Temperature", "12.2 Centripetal…"), not for any 14 */
      var m=/^(chapter|unit|topic|section|part)\s+(\d+(?:\.\d+)*)$/.exec(words.join(' ')),re=null;
      if(m){var num=m[2].replace(/\./g,'\\.');re=new RegExp('\\b'+m[1]+'\\s+'+num+'(?![\\d.])|(?:^|\\s)'+num+(m[2].indexOf('.')>=0?'\\s+[a-z(]':'\\s*·\\s'));}
      function has(k,all){var t=tx[k]||'',n=0;if(re)return re.test(t);words.forEach(function(w){if(t.indexOf(w)>=0)n++;});return all?n===words.length:n>=Math.ceil(words.length*0.6);}
      function isContents(k){var t=tx[k]||'';return k<=10&&(/\b(table of contents|in this (part|book|pack|guide|booklet)|chapters? in this)\b/.test(t)||/\bcontents\b/.test(t.slice(0,300)));}
      for(k=1;k<=total;k++)if(has(k,true))hits.push(k);
      if(!hits.length&&!re)for(k=1;k<=total;k++)if(has(k,false))hits.push(k);
      if(!hits.length)return {page:0,total:total,why:'notfound'};
      /* the contents page lists everything, so it is only the answer when nothing else mentions it */
      var real=hits.filter(function(x){return !isContents(x);});if(real.length)hits=real;
      var nx=hits.filter(function(x){return x>cur;})[0]||hits[0];
      pageGo(sc,nx);return {page:nx,total:total,count:hits.length};
    });
  });
};
EV.wsScroll=function(dir){if(!EV.wsHasPaper())return false;var sc=$('#wsMkScroll',root);if(!sc)return false;sc.scrollBy({top:dir*sc.clientHeight*0.8,behavior:'smooth'});return true;};

/* ---------------- Open / close ---------------- */
function openWs(path,title,ms,tab){
  build();
  if(S){saveNow();if(S.blob&&S.url)URL.revokeObjectURL(S.url);if(S.msUrl)URL.revokeObjectURL(S.msUrl);}
  S={ms:ms?String(ms):'',path:String(path),title:String(title||String(path).split('/').pop().replace(/\.pdf$/i,'').replace(/[_]+/g,' ')),url:'',blob:false};
  $('#wsTitle',root).textContent=S.title;
  $('#wsMsTab',root).hidden=!S.ms;$('#wsChkTab',root).hidden=!(S.ms&&EV.checker);var pm=$('#pMs',root);if(pm)pm.innerHTML='';var pc=$('#pChk',root);if(pc)pc.innerHTML='';
  root.hidden=false;document.body.style.overflow='hidden';
  root._setLayout(window.matchMedia('(max-width:900px) and (orientation:portrait)').matches?'stack':'side');
  showPane(tab==='chk'&&S.ms&&EV.checker?'chk':'knovo');resetKnovo();loadWork();loadPaper();
  if(/^notes:/.test(S.path)){root._setLayout('tools');showPane('sheet');}
  setTimeout(sizeSheet,60);
  try{document.dispatchEvent(new CustomEvent('ev-ws-open',{detail:{path:S.path}}));}catch(e){}
}
function closeWs(){
  if(!root)return;
  if(!root.hidden&&S){try{document.dispatchEvent(new CustomEvent('ev-ws-close',{detail:{path:S.path,title:S.title}}));}catch(e){}} /* the typist remembers where it was */
  saveNow();root.hidden=true;document.body.style.overflow='';
  var h=$('#wsPaperIn',root);if(h)h.innerHTML='';markReset();
  if(S&&S.blob&&S.url){URL.revokeObjectURL(S.url);}S.url='';
  var m=$('.wsMenu',root);if(m)m.remove();
}
EV.openWorkspace=openWs;EV.closeWorkspace=closeWs;
document.addEventListener('click',function(e){
  var t=e.target.closest('button[data-ws],a[data-ws]');if(t){e.preventDefault(); /* only real Workspace buttons: the partner workshop form also carries data-ws */openWs(t.dataset.ws,t.dataset.wst,t.dataset.wsms,t.dataset.wstab);}
});
window.addEventListener('pagehide',function(){if(S)saveNow();});
})();
