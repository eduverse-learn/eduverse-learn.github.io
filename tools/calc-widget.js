/* EduVerse floating calculator: pill button + popup with Scientific / Graphing tabs. Self-contained. */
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
    '#calcFab{position:fixed;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:69;display:flex;align-items:center;gap:10px;padding:6px 16px 6px 6px;border-radius:999px;background:rgba(5,12,14,.94);border:1px solid rgba(240,180,41,.45);box-shadow:0 0 30px rgba(240,180,41,.18),0 20px 40px rgba(0,0,0,.6);color:#eceee8;font:700 .85rem system-ui,sans-serif;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none}'+
    '#calcFab.drag{cursor:grabbing;box-shadow:0 0 0 2px rgba(240,180,41,.55),0 24px 46px rgba(0,0,0,.7)}'+
    '#calcFab .ic{width:34px;height:34px;border-radius:50%;background:#f0b429;color:#241a00;display:grid;place-items:center;font-size:18px;font-weight:800}'+
    'body.inKnovo #calcFab,body.inMock #calcFab{bottom:calc(20px + env(safe-area-inset-bottom,0px))}'+
    '#calcPopup{position:fixed;z-index:9999;width:380px;height:700px;max-width:100vw;max-height:calc(100vh - 20px);right:20px;bottom:20px;display:none;flex-direction:column;background:#0d121b;border:1px solid #2b3a58;border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.7);overflow:hidden}'+
    '#calcPopup.open{display:flex}'+
    '#calcPopup.max{width:min(1100px,96vw)!important;height:min(760px,94vh)!important}'+
    '#calcHead{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#141b28;border-bottom:1px solid #26324a;cursor:move;user-select:none;touch-action:none}'+
    '#calcTitle{flex:1;color:#eceee8;font:700 .9rem system-ui,sans-serif}'+
    '#calcHead .tab{border:1px solid #26324a;background:transparent;color:#8d9bb5;border-radius:8px;padding:4px 9px;font:600 12px system-ui;cursor:pointer}'+
    '#calcHead .tab.on{background:#f0b429;color:#241a00;border-color:#f0b429}'+
    '#calcMax,#calcClose{width:28px;height:28px;border:0;border-radius:8px;background:#1a2333;color:#eceee8;cursor:pointer;font-size:14px}'+
    '#calcFrame{flex:1;border:0;width:100%;background:#0d121b}'+
    '@media (max-width:720px){#calcFab{bottom:calc(80px + env(safe-area-inset-bottom,0px));padding:6px}#calcFab span.t{display:none}body.inKnovo #calcFab,body.inMock #calcFab{bottom:calc(20px + env(safe-area-inset-bottom,0px))}}'+
    '@media (max-width:520px){#calcPopup,#calcPopup.max{inset:0!important;width:100vw!important;height:100dvh!important;max-height:none;border-radius:0}#calcHead{cursor:default}}'+
    '@media print{#calcFab,#calcPopup{display:none!important}}';
    document.head.appendChild(css);
    var fab=document.createElement('button');fab.id='calcFab';fab.type='button';fab.setAttribute('aria-label','Open calculator');fab.title='Calculator: tap to open, drag to move';
    fab.innerHTML='<span class="ic">∑</span><span class="t">Calculator</span>';
    var pop=document.createElement('div');pop.id='calcPopup';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Calculator');
    pop.innerHTML='<div id="calcHead"><span id="calcTitle">Calculator</span><button class="tab on" data-k="sci" type="button">Scientific</button><button class="tab" data-k="gra" type="button">Graphing</button><button id="calcMax" type="button" title="Expand">⤢</button><button id="calcClose" type="button" title="Close (Esc)">✕</button></div>';
    document.body.appendChild(fab);document.body.appendChild(pop);
    var frame=null,cur='sci';
    function load(k){cur=k;pop.querySelectorAll('.tab').forEach(function(t){t.classList.toggle('on',t.dataset.k===k);});
      if(!frame){frame=document.createElement('iframe');frame.id='calcFrame';frame.title='Calculator';pop.appendChild(frame);}
      var u=URLS[k];if(frame.getAttribute('src')!==u)frame.src=u;}
    function open(){pop.classList.add('open');fab.style.display='none';load(cur);}
    function close(){pop.classList.remove('open');fab.style.display='';fab.focus&&fab.focus();}
    /* the pill can be dragged anywhere on screen; a plain tap still opens the calculator. The place is remembered on this device. */
    var F=floaty(fab,'ev_calcfab_pos');
    fab.addEventListener('click',open);
    /* never sit under the Ask Knovo button: if the two overlap, the calculator steps aside */
    function avoid(){var dock=document.getElementById('dock');if(!dock||fab.style.display==='none')return;
      var a=fab.getBoundingClientRect(),d=dock.getBoundingClientRect(),g=8;if(!a.width||!d.width)return;
      if(a.left>=d.right+g||a.right<=d.left-g||a.top>=d.bottom+g||a.bottom<=d.top-g)return;
      var up=d.top-a.height-g-2,lf=d.left-a.width-g-2;
      if(up>=6)F.place(a.left,up,false);else if(lf>=6)F.place(lf,a.top,false);else F.place(a.left,d.bottom+g+2,false);}
    var rt=0;function refresh(){clearTimeout(rt);rt=setTimeout(function(){F.reset();avoid();},40);}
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
