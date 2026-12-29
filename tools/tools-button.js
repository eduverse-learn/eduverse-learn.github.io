/* EduVerse Tools button: one button that stays in the bottom corner, beside Ask Knovo. It opens three choices: Talk to Knovo
   (the microphone, voice.js), Messages (the squad chat, squad-chat.js) and Calculator (a popup with Scientific and Graphing tabs, made here).
   Public: window.EVTools { calc, messages, close, count(n), mic(on, hearing) }. window.EVFloaty makes Ask Knovo movable over a paper. */
(function(){
  if(window.__evCalcWidget)return;window.__evCalcWidget=1;
  var cs=document.currentScript,base=cs&&cs.src?cs.src.replace(/[^\/]*$/,''):'tools/';
  var URLS={sci:base+'calculator.html',gra:base+'graphing.html'};
  /* Make a floating button draggable. A plain tap still clicks it; the place is remembered on this device under `key`.
     opt.when() can limit dragging to certain screens (used for Ask Knovo inside the paper + mark scheme viewer). */
  function floaty(el,key,opt){
    opt=opt||{};var fd=null,moved=false,m=6;
    function on(){return !opt.when||opt.when();}
    function saved(){var p=null;try{p=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}return p&&typeof p.x==='number'&&typeof p.y==='number'?p:null;}
    function place(l,t,save){var w=el.offsetWidth||60,h=el.offsetHeight||46;
      l=Math.min(Math.max(m,l),Math.max(m,innerWidth-w-m));t=Math.min(Math.max(m,t),Math.max(m,innerHeight-h-m));
      el.style.left=l+'px';el.style.top=t+'px';el.style.right='auto';el.style.bottom='auto';
      if(save){try{localStorage.setItem(key,JSON.stringify({x:(l+w/2)/innerWidth,y:(t+h/2)/innerHeight}));}catch(e){}}}
    function clear(){el.style.left=el.style.top=el.style.right=el.style.bottom='';}
    function reset(){var p=on()?saved():null;if(!p){clear();return;}place(p.x*innerWidth-(el.offsetWidth||60)/2,p.y*innerHeight-(el.offsetHeight||46)/2,false);}
    el.addEventListener('pointerdown',function(e){if(e.button||!on())return;var r=el.getBoundingClientRect();fd={x:e.clientX,y:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,id:e.pointerId};moved=false;try{el.setPointerCapture(e.pointerId);}catch(x){}});
    el.addEventListener('pointermove',function(e){if(!fd||e.pointerId!==fd.id)return;
      if(!moved){if(Math.abs(e.clientX-fd.x)+Math.abs(e.clientY-fd.y)<8)return;moved=true;el.classList.add('drag');}
      e.preventDefault();place(e.clientX-fd.ox,e.clientY-fd.oy,false);});
    function end(){if(!fd)return;var was=moved;fd=null;el.classList.remove('drag');
      if(was){var r=el.getBoundingClientRect();place(r.left,r.top,true);window.dispatchEvent(new Event('ev-float-moved'));}
      setTimeout(function(){moved=false;},60);}
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
    /* the click that ends a drag must not open anything */
    document.addEventListener('click',function(e){if(moved&&el.contains(e.target)){moved=false;e.preventDefault();e.stopPropagation();}},true);
    return {place:place,reset:reset,clear:clear};
  }
  window.EVFloaty=floaty;
  function init(){
    var css=document.createElement('style');
    css.textContent=
    '#toolsFab{position:fixed;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:69;display:flex;align-items:center;gap:9px;min-height:48px;padding:6px 18px 6px 7px;border-radius:999px;background:rgba(5,12,14,.95);border:1px solid rgba(240,180,41,.45);box-shadow:0 14px 34px rgba(0,0,0,.55);color:#eceee8;font:700 .9rem system-ui,sans-serif;cursor:pointer}'+
    '#toolsFab.hearing{border-color:#f0b429;animation:toolsHear 1.2s ease-in-out infinite}@keyframes toolsHear{0%,100%{box-shadow:0 0 0 0 rgba(240,180,41,.6)}50%{box-shadow:0 0 0 10px rgba(240,180,41,0)}}'+
    '#toolsFab:hover{border-color:#f0b429}#toolsFab .ic{width:34px;height:34px;border-radius:50%;background:#f0b429;color:#241a00;display:grid;place-items:center}#toolsFab .ic svg{width:19px;height:19px}'+
    '#toolsFab .n,#toolsMenu .n{min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#e5484d;color:#fff;font:800 .7rem/20px system-ui;text-align:center}'+
    '#toolsFab .n{position:absolute;top:-6px;right:-4px}#toolsFab .n[hidden],#toolsMenu .n[hidden]{display:none}'+
    '#toolsMenu{position:fixed;z-index:10060;display:grid;gap:6px;width:230px;padding:8px;border-radius:18px;background:#0d121b;border:1px solid #2b3a58;box-shadow:0 24px 60px rgba(0,0,0,.7)}#toolsMenu[hidden]{display:none}'+
    '#toolsMenu button{display:flex;align-items:center;gap:12px;min-height:56px;padding:0 14px;border:1px solid #26324a;border-radius:12px;background:#141b28;color:#eceee8;font:700 .95rem system-ui,sans-serif;cursor:pointer;text-align:left}'+
    '#toolsMenu button:hover,#toolsMenu button:focus-visible{border-color:#f0b429;outline:none}#toolsMenu button .e{font-size:1.3rem;width:1.6em;text-align:center}#toolsMenu button .t{flex:1}'+
    'body.inKnovo #toolsFab,body.inMock #toolsFab{bottom:calc(20px + env(safe-area-inset-bottom,0px))}'+
    '#calcPopup{position:fixed;z-index:9999;width:380px;height:700px;max-width:100vw;max-height:calc(100vh - 20px);right:20px;bottom:20px;display:none;flex-direction:column;background:#0d121b;border:1px solid #2b3a58;border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.7);overflow:hidden}'+
    '#calcPopup.open{display:flex}'+
    '#calcPopup.max{width:min(1100px,96vw)!important;height:min(760px,94vh)!important}'+
    '#calcHead{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#141b28;border-bottom:1px solid #26324a;cursor:move;user-select:none;touch-action:none}'+
    '#calcTitle{flex:1;color:#eceee8;font:700 .9rem system-ui,sans-serif}'+
    '#calcHead .tab{border:1px solid #26324a;background:transparent;color:#8d9bb5;border-radius:8px;padding:4px 9px;font:600 12px system-ui;cursor:pointer}'+
    '#calcHead .tab.on{background:#f0b429;color:#241a00;border-color:#f0b429}'+
    '#calcMax,#calcClose{width:28px;height:28px;border:0;border-radius:8px;background:#1a2333;color:#eceee8;cursor:pointer;font-size:14px}'+
    '#calcFrame{flex:1;border:0;width:100%;background:#0d121b}'+
    '@media (max-width:820px){#toolsFab{bottom:calc(80px + env(safe-area-inset-bottom,0px));right:calc(12px + env(safe-area-inset-right,0px));padding:6px}#toolsFab span.t{display:none}body.inKnovo #toolsFab,body.inMock #toolsFab{bottom:calc(20px + env(safe-area-inset-bottom,0px))}}'+
    '@media (max-width:520px){#calcPopup,#calcPopup.max{inset:0!important;width:100vw!important;height:100dvh!important;max-height:none;border-radius:0}#calcHead{cursor:default}}'+
    '@media print{#toolsFab,#toolsMenu,#calcPopup{display:none!important}}';
    document.head.appendChild(css);
    var fab=document.createElement('button');fab.id='toolsFab';fab.type='button';fab.setAttribute('aria-label','Tools: talk to Knovo, messages and calculator');fab.title='Tools';
    fab.setAttribute('aria-haspopup','menu');fab.setAttribute('aria-expanded','false');
    fab.innerHTML='<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2.5"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/><rect x="13" y="13" width="8" height="8" rx="2.5"/></svg></span><span class="t">Tools</span><span class="n" hidden></span>';
    var menu=document.createElement('div');menu.id='toolsMenu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','Tools');
    menu.innerHTML='<button type="button" role="menuitem" data-tool="mic"><span class="e" aria-hidden="true">🎙</span><span class="t">Talk to Knovo</span></button><button type="button" role="menuitem" data-tool="msg"><span class="e" aria-hidden="true">💬</span><span class="t">Messages</span><span class="n" hidden></span></button><button type="button" role="menuitem" data-tool="calc"><span class="e" aria-hidden="true">🧮</span><span class="t">Calculator</span></button>';
    var pop=document.createElement('div');pop.id='calcPopup';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Calculator');
    pop.innerHTML='<div id="calcHead"><span id="calcTitle">Calculator</span><button class="tab on" data-k="sci" type="button">Scientific</button><button class="tab" data-k="gra" type="button">Graphing</button><button id="calcMax" type="button" title="Expand">⤢</button><button id="calcClose" type="button" title="Close (Esc)">✕</button></div>';
    document.body.appendChild(fab);document.body.appendChild(menu);document.body.appendChild(pop);
    var frame=null,cur='sci';
    function load(k){cur=k;pop.querySelectorAll('.tab').forEach(function(t){t.classList.toggle('on',t.dataset.k===k);});
      if(!frame){frame=document.createElement('iframe');frame.id='calcFrame';frame.title='Calculator';pop.appendChild(frame);}
      var u=URLS[k];if(frame.getAttribute('src')!==u)frame.src=u;}
    function open(){hide();pop.classList.add('open');fab.style.display='none';load(cur);}
    function close(){if(!pop.classList.contains('open'))return;pop.classList.remove('open');fab.style.display='';fab.focus&&fab.focus();}
    /* the two choices open above the button, or below it when the button sits at the top (the Knovo page on a phone) */
    function hide(){menu.hidden=true;fab.setAttribute('aria-expanded','false');}
    function show(){menu.hidden=false;fab.setAttribute('aria-expanded','true');
      var r=fab.getBoundingClientRect(),h=menu.offsetHeight,w=menu.offsetWidth;
      menu.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';
      menu.style.top=(r.top>h+16?r.top-h-10:Math.min(r.bottom+10,innerHeight-h-8))+'px';
      menu.querySelector('button').focus({preventScroll:true});}
    function messages(){hide();close();if(window.EV&&window.EV.squadChat)window.EV.squadChat.open();}
    fab.addEventListener('click',function(){if(menu.hidden)show();else hide();});
    menu.addEventListener('click',function(e){var b=e.target.closest('[data-tool]');if(!b)return;if(b.dataset.tool==='calc')open();else if(b.dataset.tool==='mic'){hide();if(window.EV&&window.EV.voice&&window.EV.voice.mic)window.EV.voice.mic();}else messages();});
    document.addEventListener('click',function(e){if(!menu.hidden&&!menu.contains(e.target)&&!fab.contains(e.target))hide();},true);
    document.addEventListener('keydown',function(e){if(menu.hidden)return;if(e.key==='Escape'){hide();fab.focus();}
      else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();var b=[].slice.call(menu.querySelectorAll('button')),i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:b.length-1))%b.length].focus();}});
    window.addEventListener('hashchange',hide);window.addEventListener('resize',hide);
    /* while Knovo listens, the button glows so the student can see the microphone is on */
    var micText=menu.querySelector('[data-tool="mic"] .t');
    function mic(on,hearing){var t=on?'Stop listening':'Talk to Knovo';if(micText.textContent!==t)micText.textContent=t;fab.classList.toggle('hearing',!!hearing);}
    window.EVTools={mic:mic,calc:open,messages:messages,close:function(){hide();close();if(window.EV&&window.EV.squadChat)window.EV.squadChat.close();},
      count:function(n){[fab.querySelector('.n'),menu.querySelector('.n')].forEach(function(b){b.hidden=!n;b.textContent=n||'';});}};
    if(window.EV&&window.EV.squadChat)window.EV.squadChat.tools();
    /* Ask Knovo can be dragged out of the way over a paper: the Tools button steps aside if the two overlap */
    function avoid(){var dock=document.getElementById('dock');fab.style.transform='';if(!dock||fab.style.display==='none')return;
      var a=fab.getBoundingClientRect(),d=dock.getBoundingClientRect(),g=8;if(!a.width||!d.width)return;
      if(a.left>=d.right+g||a.right<=d.left-g||a.top>=d.bottom+g||a.bottom<=d.top-g)return;
      var up=d.top-a.bottom-g;if(a.top+up>=6)fab.style.transform='translateY('+up+'px)';else fab.style.transform='translateY('+(d.bottom+g-a.top)+'px)';}
    var rt=0;function refresh(){clearTimeout(rt);rt=setTimeout(avoid,60);}
    window.addEventListener('ev-float-moved',refresh);window.addEventListener('resize',refresh);window.addEventListener('hashchange',function(){setTimeout(refresh,120);});
    try{new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});}catch(e){}
    refresh();
    document.getElementById('calcClose').addEventListener('click',close);
    document.getElementById('calcMax').addEventListener('click',function(){pop.classList.toggle('max');if(pop.classList.contains('max')){pop.style.left='';pop.style.top='';pop.style.right='20px';pop.style.bottom='20px';}});
    pop.querySelectorAll('.tab').forEach(function(t){t.addEventListener('click',function(){load(t.dataset.k);if(t.dataset.k==='gra'){pop.classList.add('max');pop.style.left='';pop.style.top='';pop.style.right='20px';pop.style.bottom='20px';}});});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pop.classList.contains('open'))close();});
    window.addEventListener('message',function(e){if(e.data&&e.data.type==='ev-calc-close')close();});
    /* drag by header */
    var head=document.getElementById('calcHead'),d=null;
    head.addEventListener('pointerdown',function(e){if(e.target.closest('button')||innerWidth<=520)return;var r=pop.getBoundingClientRect();d={x:e.clientX-r.left,y:e.clientY-r.top};head.setPointerCapture(e.pointerId);});
    head.addEventListener('pointermove',function(e){if(!d)return;var w=pop.offsetWidth,h=pop.offsetHeight;
      var l=Math.min(Math.max(0,e.clientX-d.x),innerWidth-w),t=Math.min(Math.max(0,e.clientY-d.y),innerHeight-h);
      pop.style.left=l+'px';pop.style.top=t+'px';pop.style.right='auto';pop.style.bottom='auto';});
    head.addEventListener('pointerup',function(){d=null;});
  }
  if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
})();
