/* EduVerse · boss-3d.js: the Monthly Boss in 3D. This file is NOT a page script: boss.js starts it as a Web Worker
   (new Worker("boss-3d.js")) and hands it a canvas (OffscreenCanvas). Everything here, three.js included, runs on the
   worker's own thread, so building a boss, compiling shaders and drawing can never make the page wait. A browser that
   cannot do this simply keeps the still pictures of boss-art.js. No pictures or models are downloaded: all is made in code.

   THE SCENE   this month's study enemy on a floor of graph paper, in the dark, with shafts of light: twelve original
   3D creatures, each built from the things a student studies with (flashcards, past papers, pens, a mock timer, the
   mistakes notebook, textbooks ...). Every right answer sends flashcards flying at it and drives it back; a miss makes
   it strike out. Three looks (phase 1, 2, 3), a flinch, a strike back.

   CUTSCENES   each creature has its own way of arriving (put together out of its own study things) and of being beaten
   (it comes apart into them again, they spell out a sign and a gold cup rises), and two short ones for the end of an
   attack (it staggers, or it strikes back). A beaten boss is remembered on the page as that cup.

   MESSAGES   page -> here: init {canvas, three, flags} · bind {key, phase, dead, hp, reduced, look, inset, w, h, dpr,
   hidden, seq} · size · vis · set {phase, dead, hp} · hit {k, combo} · attack · surge · defeat · party {on} ·
   cine {kind: intro|fall|stagger|clash|strike, short, id} · skip · unbind · dispose · info {token} · lose (tests)
   here -> page: boot {ok} · ready {seq} · cineEnd {id} · cue {cue} (a sound moment: boss.js plays it) · fail · info {token, info}

   LIGHT ON THE DEVICE   about 30 pictures a second, starting at a small size and only getting sharper after smooth
   frames; nothing at all when unbound, hidden or off screen; with reduced motion one still picture per change. */
(function () {
  "use strict";
  if (typeof window !== "undefined" || typeof self === "undefined") return;      /* only ever run as a worker */

  var E = null;
  self.onmessage = function (e) {
    var m = e.data;
    if (m.t === "init") {
      try { if (!self.requestAnimationFrame) throw new Error("no rAF"); importScripts(m.three); E = engine(m); } catch (x) { E = null; }
      self.postMessage({ t: "boot", ok: !!E });
    } else if (E) { try { E.recv(m); } catch (x) { self.postMessage({ t: "fail", why: String(x && x.stack || x) }); E = null; } }
  };

  function engine(init) {
    var THREE = self.THREE, canvas = init.canvas, flags = init.flags || {};
    if (!THREE || !canvas) return null;
    var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
    function outBack(x) { x = clamp(x, 0, 1) - 1; return 1 + x * x * (2.4 * x + 1.4); }
    function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function rgb(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
    function col(h) { var c = rgb(h); return new THREE.Color(c[0], c[1], c[2]); }
    function v3(x, y, z) { return new THREE.Vector3(x, y, z); }

    /* ------------------------------------------------------------ the graphics context */
    var soft = false;
    try { var pc = new OffscreenCanvas(1, 1), pg = pc.getContext("webgl2") || pc.getContext("webgl"); if (pg) { var dbg = pg.getExtension("WEBGL_debug_renderer_info"); soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(pg.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : pg.RENDERER) || "")); var lc = pg.getExtension("WEBGL_lose_context"); if (lc) lc.loseContext(); } } catch (e) { }
    if (flags.notSoft) soft = false;
    var attrs = { alpha: false, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" };
    var gl = null; try { gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs); } catch (e) { gl = null; }
    if (!gl) return null;
    var renderer; try { renderer = new THREE.WebGLRenderer({ canvas: canvas, context: gl, antialias: false, alpha: false, stencil: false }); } catch (e) { return null; }
    var gl2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    renderer.setClearColor(0x02030a, 1);

    /* ------------------------------------------------------------ materials: [surface, roughness, metal]
       surfaces: 0 satin · 1 paper (fibres and ruled lines) · 2 brushed metal · 3 stone · 4 scales · 5 fur · 6 ice ·
       7 cloth · 8 leather */
    var MAT = { satin: [0, .45, 0], gloss: [0, .2, 0], paper: [1, .84, 0], brass: [2, .36, .9], gold: [2, .26, 1], steel: [2, .32, .85], stone: [3, .9, 0], scales: [4, .34, .2], fur: [5, .8, 0], ice: [6, .1, .1], cloth: [7, .72, 0], leather: [8, .5, 0], wax: [0, .34, 0] };

    /* ------------------------------------------------------------ shader text */
    var NOISE = "float h3(vec3 p){p=fract(p*.3183099+vec3(.11,.23,.37));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}" +
      "float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}";

    var WAVE = "uniform float uTime,uWave,uWaveF,uWaveS;vec3 wav(vec3 p,float k){float ph=uTime*uWaveS+k*uWaveF+p.x*.35;return p+vec3(sin(ph),cos(ph*1.1)*.5,sin(ph*.8+1.7)*.6)*(uWave*k*k);}";
    var BOSS_V = "attribute vec3 aCol,aMat;attribute vec2 aFx;" + WAVE + "varying vec3 vC,vN,vW,vO,vM;varying float vE;" +
      "void main(){vec3 p=wav(position,aFx.y);vO=position;vC=aCol;vE=aFx.x;vM=aMat;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";
    /* lit the way real surfaces are: a key light with a GGX highlight, a rim light in the boss's colour, sky and floor
       fill, reflections from a little studio painted in code, a bumpy surface for each material, and haze with depth */
    var BOSS_F = "uniform float uTime,uHit,uDead,uDissolve,uCrack,uCrackF,uGlow,uFar;uniform vec2 uCut;uniform vec3 uRim,uKey,uKeyCol,uFill,uCrackCol,uFog,uEnvTint;uniform sampler2D tEnv,tEnvSoft;varying vec3 vC,vN,vW,vO,vM;varying float vE;" + NOISE +
      "float surf(vec3 p,float m){if(m<.5)return vn(p*2.6)*.5;if(m<1.5)return vn(p*34.)*.35+vn(p*7.)*.3;if(m<2.5)return vn(vec3(p.x*3.,p.y*46.,p.z*3.))*.3+vn(p*3.)*.2;if(m<3.5)return vn(p*2.7)*.7+vn(p*8.5)*.45;" +
      "if(m<4.5){vec2 q=vec2(p.x+p.z*.7,p.y+p.z*.3)*4.2;q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=fract(q)-vec2(.5,.62);return smoothstep(.72,.15,length(f));}" +
      "if(m<5.5)return vn(vec3(p.x*21.,p.y*4.5,p.z*21.))*.8;if(m<6.5)return vn(p*3.4)*.55+vn(p*9.)*.2;if(m<7.5)return (sin(p.x*48.)*sin(p.y*48.)*.5+.5)*.22+vn(p*5.)*.3;return vn(p*15.)*.55;}" +
      "vec3 env(vec3 r,float rough){vec2 uv=vec2(atan(r.z,r.x)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5);return mix(texture2D(tEnv,uv).rgb,texture2D(tEnvSoft,uv).rgb,clamp(rough*1.7,0.,1.))*uEnvTint;}" +
      "void main(){if(vW.y<uCut.x||vW.y>uCut.y)discard;vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;" +
      "float m=vM.x,rough=vM.y,metal=vM.z;float n=vn(vO*2.1)*.65+vn(vO*5.7)*.35;float edge=0.;" +
      "if(uDissolve>0.){float d=vn(vO*1.3+7.)*.8+n*.2;if(d<uDissolve*1.02)discard;edge=smoothstep(uDissolve+.09,uDissolve,d);}" +
      "float h=surf(vO,m);float e=.045;vec3 g=vec3(surf(vO+vec3(e,0.,0.),m),surf(vO+vec3(0.,e,0.),m),surf(vO+vec3(0.,0.,e),m))-h;" +
      "float bk=m<.5?.12:m<1.5?.3:m<2.5?.16:m<3.5?.85:m<4.5?.55:m<5.5?.7:m<6.5?.35:m<7.5?.3:.42;N=normalize(N-(g-N*dot(g,N))*bk);" +
      "vec3 base=vC*(.9+.2*n);" +
      "if(m>.5&&m<1.5){float rl=smoothstep(.055,.02,abs(fract(vO.y*2.6)-.5));base=mix(base,base*vec3(.55,.66,.92),rl*.55);base*=.93+.14*h;}" +
      "else if(m>2.5&&m<3.5){base*=.62+.62*smoothstep(.2,.85,h);}else if(m>3.5&&m<4.5){base*=.66+.52*h;}else if(m>4.5&&m<5.5){base*=.6+.75*h;}else if(m>1.5&&m<2.5){rough=clamp(rough+(h-.3)*.3,.08,1.);}else if(m>7.5){base*=.85+.3*h;}" +
      "float nv=max(dot(N,V),.001);float nl=dot(N,uKey);vec3 H=normalize(uKey+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);" +
      "vec3 F0=mix(vec3(.045),base,metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float a=rough*rough,a2=a*a+.0004;float dd=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*dd*dd);float vis=.25/((max(nl,0.)*(1.-a)+a)*(nv*(1.-a)+a)+.02);" +
      "float wrap=clamp(nl*.72+.28,0.,1.);vec3 diff=base*(1.-metal*.85);" +
      "vec3 c=diff*(uKeyCol*wrap*wrap*1.25+uFill*(.6+.5*N.y)+mix(vec3(.02,.02,.03),env(N,1.)*.55,.8));" +
      "c+=uKeyCol*F*min(D*vis,6.)*max(nl,0.)*1.1;" +
      "vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);c+=env(reflect(-V,N),rough)*Fr*(1.-rough*.55)*(.55+metal*.75);" +
      "float back=max(dot(N,vec3(.66,-.1,-.74)),0.);c+=(base*.55+.14)*uRim*back*.8;c+=uRim*pow(1.-nv,3.)*(.5+.5*n)*.62;" +
      "if(m>5.5&&m<6.5){c+=base*.12+vec3(.6,.85,1.)*pow(vn(vO*9.+V*3.),7.)*1.6+uRim*pow(1.-nv,2.)*.45;}" +
      "if(uCrack>0.){float k=vn(vO*uCrackF+3.1)+vn(vO*uCrackF*2.3+11.)*.45;float ck=smoothstep(.055*uCrack,0.,abs(k-.72));float pu=.75+.25*sin(uTime*3.2+vO.y*2.+vO.x);c=mix(c,uCrackCol*1.5*pu,ck*min(1.,uCrack*1.5));c+=uCrackCol*smoothstep(.14*uCrack,0.,abs(k-.72))*.16;}" +
      "c=mix(c,vC*uGlow*(1.14+.18*sin(uTime*2.3+vO.x*3.+vO.y*2.))+uRim*pow(1.-nv,2.)*.3,vE);" +
      "c=mix(c,vec3(1.,.96,.9),uHit*.26)+uHit*pow(1.-nv,2.)*.55;" +
      "if(uDead>0.){float y=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(y)*vec3(.82,.86,1.)*.82+.012,uDead*.88);}" +
      "float far=clamp((length(cameraPosition-vW)-uFar)/13.,0.,.72);float low=smoothstep(-2.6,-5.6,vW.y)*.45;c=mix(c,uFog,max(far,low));" +
      "c+=uCrackCol*edge*2.4;gl_FragColor=vec4(c,1.);}";

    var HOLO_V = "attribute vec2 aFx;" + WAVE + "varying vec3 vN,vW,vO;varying float vA;void main(){vec3 p=wav(position,aFx.y);vO=position;vA=aFx.x;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";
    var HOLO_F = "uniform float uTime,uOp,uBase,uPow,uStripe,uSwirl,uDead,uHit,uShow;uniform vec3 uColor;varying vec3 vN,vW,vO;varying float vA;" +
      "void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(N,V)),uPow);" +
      "float s=1.;if(uStripe>0.){float an=atan(vO.z,vO.x);s=.6+.4*sin(vO.y*uStripe+an*uSwirl-uTime*5.)*sin(vO.y*uStripe*.37-an*2.+uTime*2.3);}" +
      "vec3 c=mix(uColor,vec3(1.),uHit*.6);float a=(fr*1.15+uBase)*uOp*vA*max(s,0.)*uShow;if(uDead>0.){c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),uDead*.8);a*=1.-uDead*.55;}gl_FragColor=vec4(c*a,a);}";

    var QUAD_V = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
    var SKY_F = "uniform vec3 uA,uB,uC;uniform float uSeed;varying vec2 vUv;" + NOISE +
      "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}" +
      "void main(){float th=(1.-vUv.y)*3.14159265;float ph=vUv.x*6.2831853;vec3 d=vec3(-cos(ph)*sin(th),cos(th),sin(ph)*sin(th));" +
      "vec3 p=d*2.4+uSeed;vec3 w=vec3(fbm(p),fbm(p+5.2),fbm(p+9.7));float a=fbm(p*1.1+w*2.2);float b=fbm(p*2.2+w*1.4+4.);float dust=fbm(p*3.6+w*2.+13.);float f=fbm(p*6.+w*3.);" +
      "vec3 c=vec3(.006,.008,.018);c+=uA*pow(smoothstep(.36,.8,a),1.8)*.46;c+=uB*pow(smoothstep(.46,.82,b),2.)*.4;" +
      "c+=uC*pow(smoothstep(.58,.84,a*.6+b*.4),2.)*smoothstep(.4,.7,f)*.45;c*=1.-.72*smoothstep(.47,.66,dust);gl_FragColor=vec4(c,1.);}";

    var STAR_V = "attribute float aSize,aPh;attribute vec3 aCol;uniform float uTime,uPx;varying vec3 vC;varying float vS;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float tw=.82+.3*sin(uTime*(.8+aPh*2.4)+aPh*40.);gl_PointSize=max(1.,aSize*uPx);vC=aCol*tw;vS=aSize;}";
    var STAR_F = "varying vec3 vC;varying float vS;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=exp(-r*4.);gl_FragColor=vec4(vC*a,a);}";

    var PART_V = "attribute vec3 aFrom,aVel;attribute float aSeed;uniform float uTime,uStart,uLife,uSize,uPx,uLoop,uSway;uniform vec3 uGrav;varying float vA;" +
      "void main(){float age=uLoop>.5?fract(uTime/uLife+aSeed):(uTime-uStart)/(uLife*(.55+.45*fract(aSeed*13.7)));vec3 p=aFrom+aVel*age*uLife+uGrav*(age*age*uLife*uLife*.5);if(uLoop<.5)p=aFrom+aVel*uLife*(1.-exp(-age*3.))*.55+uGrav*(age*age*uLife*uLife*.5);p.x+=sin(uTime*1.3+aSeed*31.)*uSway*age;p.z+=cos(uTime*1.1+aSeed*17.)*uSway*age;" +
      "vA=(age<0.||age>1.)?0.:(uLoop>.5?sin(age*3.14159):(1.-age));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=vA>0.?uSize*(.45+fract(aSeed*7.31))*uPx/max(1.,-mv.z):0.;}";
    var PART_F = "uniform vec3 uColor;uniform float uOp,uSoft;varying float vA;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float a=mix(exp(-r*4.),1.-smoothstep(.45,1.,r),uSoft)*vA*uOp;gl_FragColor=vec4(uColor*a,a);}";

    /* the study things that build a boss and that it falls apart into: many of one shape, drawn in one go */
    var SWARM_V = "attribute vec3 aTint;varying vec2 vUv;varying vec3 vT,vN,vW;void main(){vUv=uv;vT=aTint;vec4 p=vec4(position,1.);vec3 n=normal;\n#ifdef USE_INSTANCING\np=instanceMatrix*p;n=mat3(instanceMatrix)*n;\n#endif\nvec4 w=modelMatrix*p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}";
    var SWARM_F = "uniform sampler2D map;uniform vec3 uKey,uKeyCol,uRim;uniform float uGlowK,uMetal;varying vec2 vUv;varying vec3 vT,vN,vW;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;vec4 t=texture2D(map,vUv);if(t.a<.3)discard;vec3 base=t.rgb*vT;float nl=dot(N,uKey)*.6+.4;vec3 H=normalize(uKey+V);float s=pow(max(dot(N,H),0.),mix(24.,80.,uMetal));vec3 c=base*(uKeyCol*max(nl,0.)*.82+.18)+uKeyCol*s*mix(.14,.8,uMetal)+uRim*pow(1.-max(dot(N,V),0.),2.5)*.45+base*uGlowK;gl_FragColor=vec4(c,1.);}";

    var BRIGHT_F = "uniform sampler2D tSrc;uniform vec2 uStep;uniform float uCut;varying vec2 vUv;void main(){vec3 c=(texture2D(tSrc,vUv+uStep*vec2(1.,1.)).rgb+texture2D(tSrc,vUv+uStep*vec2(-1.,1.)).rgb+texture2D(tSrc,vUv+uStep*vec2(1.,-1.)).rgb+texture2D(tSrc,vUv-uStep).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(uCut,uCut+.34,l),1.);}";
    var BLUR_F = "uniform sampler2D tSrc;uniform vec2 uStep;varying vec2 vUv;void main(){vec3 c=texture2D(tSrc,vUv).rgb*.227;c+=(texture2D(tSrc,vUv+uStep*1.385).rgb+texture2D(tSrc,vUv-uStep*1.385).rgb)*.316;c+=(texture2D(tSrc,vUv+uStep*3.23).rgb+texture2D(tSrc,vUv-uStep*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}";
    var COMP_F = "uniform sampler2D tSrc,tB1,tB2;uniform float uFlash,uDanger,uShift,uExpo;uniform vec3 uFlashCol;varying vec2 vUv;void main(){vec2 p=vUv-.5;vec2 o=p*uShift;vec3 c=vec3(texture2D(tSrc,vUv+o).r,texture2D(tSrc,vUv).g,texture2D(tSrc,vUv-o).b);" +
      "vec3 g=texture2D(tB1,vUv).rgb*.5+texture2D(tB2,vUv).rgb*.66;c+=g*(1.-c*.45);c*=uExpo;c=c/(1.+c*.16)*1.13;c=pow(c,vec3(1.04,1.03,1.));float d=dot(p,p);c*=1.-d*.66;c=mix(c,vec3(1.,.12,.1),smoothstep(.08,.42,d)*uDanger);c+=uFlashCol*uFlash;gl_FragColor=vec4(c,1.);}";

    /* ------------------------------------------------------------ textures and shared uniforms */
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .5, 900);
    var sharedGeo = [], sharedMat = [], sharedTex = [];
    function canvasTex(w, h, draw) {
      var c = new OffscreenCanvas(w, h), g = c.getContext("2d"); draw(g, w, h);
      var t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
    }
    /* a little photo studio in the dark, for metals, glass and ice to reflect: a big warm window high on one side, a cool
       strip on the other, a ring above, a faint floor */
    function studio(g, w, h) {
      var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#2a3050"); sky.addColorStop(.45, "#0b0d18"); sky.addColorStop(.55, "#05060c"); sky.addColorStop(1, "#141018"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      function box(x, y, rw, rh, c, a) { var r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, c); r.addColorStop(.55, c); r.addColorStop(1, "rgba(0,0,0,0)"); g.save(); g.translate(x * w, y * h); g.scale(rw * w, rh * h); g.globalAlpha = a; g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
      box(.62, .24, .1, .2, "#fff4e0", 1); box(.62, .24, .24, .34, "#ffd9a8", .35); box(.08, .42, .035, .3, "#cfe4ff", .95); box(.93, .42, .03, .24, "#9ec4ff", .6); box(.34, .1, .3, .09, "#e8ecff", .55); box(.3, .86, .4, .1, "#5a3a30", .6);
    }
    var tEnv = canvasTex(256, 128, studio), tEnvSoft = canvasTex(24, 12, function (g, w, h) { studio(g, w, h); }); tEnv.wrapS = tEnvSoft.wrapS = THREE.RepeatWrapping;
    var tGlow = canvasTex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,255,255,.55)"); r.addColorStop(.6, "rgba(255,255,255,.13)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    sharedTex.push(tEnv, tEnvSoft, tGlow);

    var PX = { value: 400 };
    var U = {
      uTime: { value: 0 }, uHit: { value: 0 }, uDead: { value: 0 }, uDissolve: { value: 0 }, uCrack: { value: 0 }, uCrackF: { value: 1.25 }, uGlow: { value: 1 }, uFar: { value: 24 }, uCut: { value: new THREE.Vector2(-99, 99) },
      uRim: { value: v3(.5, .8, 1) }, uKey: { value: v3(-.55, .6, .58).normalize() }, uKeyCol: { value: v3(.98, .9, .8) }, uFill: { value: v3(.12, .14, .3) }, uCrackCol: { value: v3(1, .6, .3) }, uFog: { value: v3(.03, .04, .09) }, uEnvTint: { value: v3(1, 1, 1) },
      uWave: { value: .3 }, uWaveF: { value: 3 }, uWaveS: { value: 1.6 }, tEnv: { value: tEnv }, tEnvSoft: { value: tEnvSoft }
    };
    function bossMat() { return new THREE.ShaderMaterial({ vertexShader: BOSS_V, fragmentShader: BOSS_F, uniforms: U }); }
    var SHOW = { value: 1 };        /* see-through parts fade out while a boss is only half there */
    function holoMat(color, o) {
      o = o || {};
      return new THREE.ShaderMaterial({ vertexShader: HOLO_V, fragmentShader: HOLO_F, transparent: true, depthWrite: false, side: o.side == null ? THREE.DoubleSide : o.side, blending: THREE.AdditiveBlending,
        uniforms: { uTime: U.uTime, uShow: o.own ? { value: 1 } : SHOW, uWave: { value: o.wave == null ? 0 : o.wave }, uWaveF: { value: o.waveF || 3 }, uWaveS: { value: o.waveS || 1.6 }, uOp: { value: o.op == null ? 1 : o.op }, uBase: { value: o.base == null ? .1 : o.base }, uPow: { value: o.pow || 2 }, uStripe: { value: o.stripe || 0 }, uSwirl: { value: o.swirl || 0 }, uDead: o.own ? { value: 0 } : U.uDead, uHit: o.own ? { value: 0 } : U.uHit, uColor: { value: v3.apply(null, rgb(color)) } } });
    }
    function glowSprite(color, size, op, tex, normal) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || tGlow, color: col(color), transparent: true, opacity: op == null ? 1 : op, depthWrite: false, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending }));
      s.scale.set(size, size, 1); return s;
    }

    /* ------------------------------------------------------------ geometry: small builders, then merged into one mesh */
    function sph(r, w, h) { return new THREE.SphereGeometry(r, w || 32, h || 22); }
    function cyl(a, b, h, s, open) { return new THREE.CylinderGeometry(a, b, h, s || 20, 1, !!open); }
    function cone(r, h, s) { return new THREE.ConeGeometry(r, h, s || 14); }
    function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
    function torus(R, r, a, b, arc) { return new THREE.TorusGeometry(R, r, a || 10, b || 40, arc == null ? TAU : arc); }
    function ico(r, d) { return new THREE.IcosahedronGeometry(r, d || 0); }
    function lathe(pts, seg, ps, pl) { return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(max(0, p[0]), p[1]); }), seg || 32, ps || 0, pl == null ? TAU : pl); }
    function noise3(x, y, z) { return sin(x * 1.7 + sin(z * 2.3)) * sin(y * 1.9 + sin(x * 2.1)) * sin(z * 1.5 + sin(y * 2.7)); }
    /* push every point out or in by a smooth wobble */
    function lumpy(g, amp, f, seed) {
      var p = g.attributes.position, i, x, y, z, l, k; seed = seed || 0;
      for (i = 0; i < p.count; i++) { x = p.getX(i); y = p.getY(i); z = p.getZ(i); l = Math.sqrt(x * x + y * y + z * z) || 1; k = 1 + amp * (noise3(x * f + seed, y * f + seed * 2, z * f) + .5 * noise3(x * f * 2.3, y * f * 2.3 + seed, z * f * 2.3)); p.setXYZ(i, x * k, y * k, z * k); }
      g.computeVertexNormals(); return g;
    }
    function blob(r, amp, f, seed, w, h) { return lumpy(sph(r, w || 36, h || 26), amp, f || 1.2, seed); }
    function rock(r, amp, seed, d) { return lumpy(ico(r, d == null ? 1 : d), amp == null ? .2 : amp, 2 / r, seed); }
    /* a double pointed crystal standing on its middle */
    function crystal(r, h, sides) {
      sides = sides || 6; var up = h * .62, dn = h * .38, pts = [], i, a, a2, ring = [];
      for (i = 0; i < sides; i++) { a = i / sides * TAU; ring.push([cos(a) * r, sin(a) * r]); }
      for (i = 0; i < sides; i++) { a = ring[i]; a2 = ring[(i + 1) % sides]; pts.push(0, up, 0, a2[0], 0, a2[1], a[0], 0, a[1], 0, -dn, 0, a[0], 0, a[1], a2[0], 0, a2[1]); }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3)); g.computeVertexNormals(); return g;
    }
    function shape(pts) { var s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) { var p = pts[i]; if (p.length > 2) s.quadraticCurveTo(p[2], p[3], p[0], p[1]); else s.lineTo(p[0], p[1]); } return s; }
    function extrude(pts, depth, bevel, holes) {
      var s = shape(pts); (holes || []).forEach(function (h) { s.holes.push(shape(h)); });
      var g = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 10, steps: 1 });
      g.translate(0, 0, -depth / 2); return g;
    }
    function rrect(w, h, r) { var x = -w / 2, y = -h / 2; return [[x + r, y], [x + w - r, y], [x + w, y + r, x + w, y], [x + w, y + h - r], [x + w - r, y + h, x + w, y + h], [x + r, y + h], [x, y + h - r, x, y + h], [x, y + r], [x + r, y, x, y]]; }
    function gear(r, teeth, depth) {
      var pts = [], i, a, st = TAU / teeth;
      for (i = 0; i < teeth; i++) { a = i * st; pts.push([cos(a) * r * .84, sin(a) * r * .84], [cos(a + st * .18) * r, sin(a + st * .18) * r], [cos(a + st * .48) * r, sin(a + st * .48) * r], [cos(a + st * .66) * r * .84, sin(a + st * .66) * r * .84]); }
      var hole = []; for (i = 0; i < 12; i++) { a = -i / 12 * TAU; hole.push([cos(a) * r * .34, sin(a) * r * .34]); }
      return extrude(pts, depth, .03, [hole]);
    }
    /* a bending, tapering arm along a smooth line. radius(t) with t from 0 to 1; aT keeps t for the wave and the colours */
    function tube(points, radius, seg, rad) {
      seg = seg || 36; rad = rad || 10;
      var curve = new THREE.CatmullRomCurve3(points.map(function (p) { return v3(p[0], p[1], p[2]); })), fr = curve.computeFrenetFrames(seg, false), pos = [], nor = [], ts = [], idx = [], i, j, p = v3(0, 0, 0);
      var R = typeof radius === "function" ? radius : Array.isArray(radius) ? function (t) { return lerp(radius[0], radius[1], t); } : function () { return radius; };
      for (i = 0; i <= seg + 1; i++) {
        var end = i > seg, k = end ? seg : i, t = k / seg; curve.getPointAt(t, p); var r = end ? 0 : R(t), N = fr.normals[k], B = fr.binormals[k];
        for (j = 0; j <= rad; j++) { var a = j / rad * TAU, cx = cos(a), cy = sin(a), nx = cx * N.x + cy * B.x, ny = cx * N.y + cy * B.y, nz = cx * N.z + cy * B.z; pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); ts.push(t); }
      }
      for (i = 0; i <= seg; i++) for (j = 0; j < rad; j++) { var q = i * (rad + 1) + j, w = q + rad + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(ts), 1)); g.setIndex(idx); g.userData.curve = curve; return g;
    }
    /* many parts, one mesh. part = { g, c, c2 + y0/y1 (colour runs from c2 at y0 to c at y1), bands (two colours along a tube),
       p, r, s, e (glow), t (wave), tk (wave grows along a tube), flat (sharp faces) , a (strength, for see-through parts) } */
    var M4 = new THREE.Matrix4(), EU = new THREE.Euler(), QU = new THREE.Quaternion(), SV = new THREE.Vector3(), PV = new THREE.Vector3(), DV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    function merge(parts) {
      var geos = [], n = 0, i, j;
      parts.forEach(function (part) {
        var g = part.g.index ? part.g.toNonIndexed() : part.g.clone();
        if (part.flat) g.computeVertexNormals();
        var s = part.s == null ? [1, 1, 1] : typeof part.s === "number" ? [part.s, part.s, part.s] : part.s;
        if (part.dir) QU.setFromUnitVectors(UP, DV.set(part.dir[0], part.dir[1], part.dir[2]).normalize()); else { EU.set(part.r ? part.r[0] : 0, part.r ? part.r[1] : 0, part.r ? part.r[2] : 0, part.order || "XYZ"); QU.setFromEuler(EU); }
        M4.compose(PV.set(part.p ? part.p[0] : 0, part.p ? part.p[1] : 0, part.p ? part.p[2] : 0), QU, SV.set(s[0], s[1], s[2])); g.applyMatrix4(M4);
        geos.push(g); n += g.attributes.position.count;
      });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3), fx = new Float32Array(n * 2), mt = new Float32Array(n * 3), o = 0;
      for (i = 0; i < geos.length; i++) {
        var g = geos[i], part = parts[i], cnt = g.attributes.position.count, at = g.attributes.aT, c = rgb(part.c == null ? 0xffffff : part.c), c2 = part.c2 != null ? rgb(part.c2) : null;
        if (!g.attributes.normal) g.computeVertexNormals();
        var mm = MAT[part.m || (B && B.colorMat && B.colorMat[part.c]) || (B && B.def) || "satin"];
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
        for (j = 0; j < cnt; j++) {
          var k = o + j, t = at ? at.getX(j) : 0, m = c;
          if (c2 && part.bands) m = (Math.floor(t * part.bands) % 2) ? c2 : c;
          else if (c2) { var y = g.attributes.position.getY(j), u = ease((y - part.y0) / (part.y1 - part.y0)); m = [lerp(c2[0], c[0], u), lerp(c2[1], c[1], u), lerp(c2[2], c[2], u)]; }
          cl[k * 3] = m[0]; cl[k * 3 + 1] = m[1]; cl[k * 3 + 2] = m[2];
          fx[k * 2] = part.fade ? clamp((g.attributes.position.getY(j) - part.fade[0]) / (part.fade[1] - part.fade[0]), 0, 1) : part.a != null ? part.a : (part.e || 0);
          fx[k * 2 + 1] = part.tk ? t * part.tk : (part.t || 0);
          mt[k * 3] = mm[0]; mt[k * 3 + 1] = mm[1]; mt[k * 3 + 2] = mm[2];
        }
        o += cnt; g.dispose();
      }
      var out = new THREE.BufferGeometry();
      out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      out.setAttribute("aCol", new THREE.BufferAttribute(cl, 3)); out.setAttribute("aFx", new THREE.BufferAttribute(fx, 2)); out.setAttribute("aMat", new THREE.BufferAttribute(mt, 3));
      out.computeBoundingSphere(); return out;
    }

    /* ------------------------------------------------------------ the parts a boss is made with */
    var B = null;                 /* the boss being built or shown */
    function group(parent, x, y, z) { var g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); (parent || B.root).add(g); return g; }
    function solid(parent, parts) { var m = new THREE.Mesh(merge(parts), B.mat); m.frustumCulled = false; (parent || B.root).add(m); return m; }
    function holo(parent, parts, color, o) { parts.forEach(function (q) { if (q.a == null && !q.fade) q.a = 1; }); var mat = holoMat(color, o), m = new THREE.Mesh(merge(parts), mat); m.frustumCulled = false; m.renderOrder = 3; (parent || B.root).add(m); return m; }
    function glow(parent, x, y, z, size, color, op) { var s = glowSprite(color, size, op); s.position.set(x, y, z); s.renderOrder = 4; (parent || B.root).add(s); B.halos.push({ s: s, op: op == null ? 1 : op, size: size }); return s; }
    function basic(color, o) { o = o || {}; return new THREE.MeshBasicMaterial({ color: col(color), map: o.map || null, transparent: !!o.map || o.op != null, opacity: o.op == null ? 1 : o.op, side: THREE.DoubleSide, depthWrite: o.depth !== false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending }); }
    /* an eye that burns: colour follows the phase. geo may be any shape */
    function eye(parent, x, y, z, r, o) {
      o = o || {}; var m = new THREE.Mesh(o.geo || sph(r, 18, 12), basic(0xffffff)); m.position.set(x, y, z); if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]); if (o.rz) m.rotation.z = o.rz; (parent || B.root).add(m);
      var halo = glow(parent, x, y, z + r * .9, r * (o.halo || 6), 0xffffff, o.haloOp == null ? .9 : o.haloOp);
      var pupil = null; if (o.pupil) { pupil = new THREE.Mesh(o.pupil === "slit" ? sph(r * .3, 10, 8) : o.pupil === "bar" ? box(r * 1.15, r * .34, r * .2) : sph(r * .38, 10, 8), basic(0x070308)); if (o.pupil === "slit") pupil.scale.set(.55, 2.3, 1); pupil.position.set(x, y, z + r * (o.pz || .92)); (parent || B.root).add(pupil); }
      B.eyes.push({ m: m, halo: halo, pupil: pupil, sy: m.scale.y }); return m;
    }
    /* a flat card with something drawn on it (a page of an exam, a screen, a speech bubble) */
    function card(parent, w, h, tw, th, draw, o) {
      o = o || {}; var t = canvasTex(tw, th, draw); B.tex.push(t);
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(o.tint == null ? 0xdde2ee : o.tint, { map: t, add: o.add, depth: o.depth })); (parent || B.root).add(m); m.userData.tex = t; if (o.order != null) m.renderOrder = o.order; return m;
    }
    function sprite(parent, size, tw, th, draw, op) {
      var t = canvasTex(tw, th, draw); B.tex.push(t);
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: op == null ? 1 : op })); s.scale.set(size, size * th / tw, 1); s.renderOrder = 5; (parent || B.root).add(s); return s;
    }
    function words(g, text, x, y, px, color, font) { g.font = (font || "800") + " " + px + "px system-ui,-apple-system,Segoe UI,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(text, x, y); }
    function page(mark, lines, markColor, bg) {
      return function (g, w, h) {
        g.fillStyle = bg || "#f4f1e6"; g.fillRect(0, 0, w, h); g.fillStyle = "#e0566a"; g.fillRect(w * .14, 0, 2, h);
        g.fillStyle = "#59618e"; for (var i = 0; i < (lines || 0); i++) g.fillRect(w * .22, h * .16 + i * h * .11, w * (.42 + .24 * ((i * 37) % 10) / 10), 4);
        if (mark) words(g, mark, w * .56, h * .62, h * (mark.length > 2 ? .22 : .46), markColor || "#e11d3c", "900");
      };
    }
    /* drifting or bursting bits of light */
    function particles(o) {
      var n = o.n, from = new Float32Array(n * 3), vel = new Float32Array(n * 3), seed = new Float32Array(n), r = rng(o.seed || 7), i, a, b;
      for (i = 0; i < n; i++) { a = o.from(i, r); b = o.vel(i, r); from.set(a, i * 3); vel.set(b, i * 3); seed[i] = r(); }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aFrom", new THREE.BufferAttribute(from, 3)); g.setAttribute("aVel", new THREE.BufferAttribute(vel, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      var mat = new THREE.ShaderMaterial({ vertexShader: PART_V, fragmentShader: PART_F, transparent: true, depthWrite: false, blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: { uTime: U.uTime, uStart: { value: -999 }, uLife: { value: o.life || 3 }, uSize: { value: o.size || .2 }, uPx: PX, uLoop: { value: o.loop === false ? 0 : 1 }, uSway: { value: o.sway || 0 }, uGrav: { value: v3.apply(null, o.grav || [0, 0, 0]) }, uColor: { value: v3.apply(null, rgb(o.color || 0xffffff)) }, uOp: { value: o.op == null ? 1 : o.op }, uSoft: { value: o.soft || 0 } } });
      var p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = o.order == null ? 6 : o.order; return p;
    }
    /* bits that drift all the time round the boss (part of the boss: they go when it falls) */
    function ambient(o, parent) { var p = particles(o); (parent || B.root).add(p); B.ambients.push({ p: p, op: o.op == null ? 1 : o.op }); return p; }
    function around(rx, ry, rz, cx, cy, cz) { return function (i, r) { return [(cx || 0) + (r() * 2 - 1) * rx, (cy || 0) + (r() * 2 - 1) * ry, (cz || 0) + (r() * 2 - 1) * rz]; }; }
    function drift(x, y, z, j) { return function (i, r) { return [x + (r() - .5) * j, y + (r() - .5) * j, z + (r() - .5) * j]; }; }
    function tick(fn) { B.ticks.push(fn); }
    /* something that only comes out from a phase on: it grows into place */
    function from(phase, obj) { B.phased.push({ o: obj, ph: phase, k: 0 }); obj.visible = false; return obj; }
    /* the point of a waving tube (the same sum as the shader), so a head or a card can ride on its end */
    function waveAt(out, x, y, z, k, t) { var ph = t * U.uWaveS.value + k * U.uWaveF.value + x * .35, a = U.uWave.value * k * k; out.set(x + sin(ph) * a, y + cos(ph * 1.1) * .5 * a, z + sin(ph * .8 + 1.7) * .6 * a); return out; }
    function mirrorPts(pts) { return pts.map(function (p) { return p.length > 2 ? [-p[0], p[1], -p[2], p[3]] : [-p[0], p[1]]; }); }

    /* ------------------------------------------------------------ the twelve study enemies
       theme: rim = the light on its edges, crack = what glows when it gets angry, sky = three colours of the nebula,
       eye = its eyes at phase 1, wave = [how far, how often along an arm, how fast], core = where hits land */
    var THEME = {
      glacius: { rim: 0x8fe4ff, crack: 0xc9f6ff, sky: [0x1b56a8, 0x3a1f7a, 0x9fe8ff], eye: 0x9ff4ff, wave: [.1, 2, 1.2], core: [0, .3, 2], crackF: 1.15 },
      mole: { rim: 0xc9a2ff, crack: 0x8a6aff, sky: [0x2a1a58, 0x0e0a2e, 0xb49aff], eye: 0xb49aff, wave: [.16, 3, 2], core: [0, -.3, 2.8], crackF: 1.3 },
      entropy: { rim: 0x93d2ff, crack: 0xfff1a0, sky: [0x22357a, 0x4a1f70, 0x7fdcff], eye: 0xfff09a, wave: [.3, 3.4, 2.6], core: [0, .4, 2.2], crackF: 1.2 },
      hydra: { rim: 0xffe4a0, crack: 0xff5a40, sky: [0x6a5216, 0x1c3058, 0xffe6a0], eye: 0xff5648, wave: [.45, 2.4, 1.5], core: [0, -1, 2], crackF: 1.4 },
      chronos: { rim: 0xffd47c, crack: 0xff5a30, sky: [0x4a1f8a, 0x140a34, 0xffd45a], eye: 0xffd45a, wave: [.08, 2, 2], core: [0, .3, 2], crackF: 1.1 },
      kraken: { rim: 0x62a8ff, crack: 0x7dfcff, sky: [0x07307a, 0x0a4a52, 0x3f8cff], eye: 0xffd04a, wave: [1.15, 3.6, 1.7], core: [0, 1, 2.2], crackF: 1.35 },
      ghost: { rim: 0x86ffe2, crack: 0x54ffcf, sky: [0x07524c, 0x1a1c62, 0x7ff0d8], eye: 0x8afff0, wave: [.55, 2.6, 1.8], core: [0, .4, 1.8], crackF: 1.3 },
      dragon: { rim: 0x8affb4, crack: 0xffa22a, sky: [0x0d6038, 0x471878, 0x78e8a8], eye: 0xffe24a, wave: [.5, 2.4, 1.6], core: [0, -.6, 2.4], crackF: 1.4 },
      quadratica: { rim: 0xff8ed4, crack: 0xff4668, sky: [0x641462, 0x141e78, 0xff8ec8], eye: 0xff4fb0, wave: [.14, 2.4, 1.4], core: [0, .6, 1.6], crackF: 1.1 },
      spider: { rim: 0x9fb8ff, crack: 0xff4040, sky: [0x1a2a5a, 0x0a1030, 0x8ab8ff], eye: 0xff4040, wave: [.06, 2, 3], core: [0, -.5, 2.4], crackF: 1.2 },
      magmar: { rim: 0xff7a34, crack: 0xff7414, sky: [0x7a1c04, 0x300a40, 0xff8228], eye: 0xffdc5a, wave: [.1, 2, 1.4], core: [0, -.6, 2.6], crackF: 1.05, crackBase: .42 },
      examiner: { rim: 0xa08cff, crack: 0xff3a5a, sky: [0x261a86, 0x4c0c46, 0xa898ff], eye: 0xffd85e, wave: [.16, 2.6, 1.5], core: [0, .6, 2], crackF: 1.2 }
    };
    var BUILD = {};

    /* ---- study things the creatures are built from ---- */
    function slab(w, h, d, r) { return extrude(rrect(w, h, r == null ? .14 : r), d, .025); }
    /* a flashcard: a coloured edge with a face on it, both turned the same way */
    function flash(parts, w, h, p, r, face, edge, e, m) {
      r = r || [0, 0, 0]; var n = v3(0, 0, .11).applyEuler(new THREE.Euler(r[0], r[1], r[2]));
      parts.push({ g: slab(w, h, .16), c: edge, p: p, r: r, e: e || 0, m: m }, { g: slab(w - .18, h - .18, .06, .09), c: face, p: [p[0] + n.x, p[1] + n.y, p[2] + n.z], r: r, e: e || 0, m: m });
    }
    /* a sharpened pencil from one point to another */
    function pencil(parts, a, b, rad, body) {
      var d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); d.normalize();
      function at(t) { return [a[0] + d.x * len * t, a[1] + d.y * len * t, a[2] + d.z * len * t]; }
      var dir = [d.x, d.y, d.z];
      parts.push({ g: cyl(rad, rad, len * .7, 6), c: body || 0xffc832, p: at(.39), dir: dir, e: .14, flat: true, m: "gloss" }, { g: cyl(rad * 1.04, rad * 1.04, len * .06, 14), c: 0xd8dce8, p: at(.04), dir: dir, m: "steel" },
        { g: cyl(rad * .96, rad * .96, len * .05, 14), c: 0xff7f9a, p: at(-.01), dir: dir, e: .12, m: "wax" }, { g: cyl(rad * .36, rad, len * .2, 6), c: 0xf0cfa4, p: at(.84), dir: dir, e: .12, flat: true, m: "leather" }, { g: cone(rad * .36, len * .08, 6), c: 0x23232e, p: at(.978), dir: dir, flat: true, m: "steel" });
    }
    /* one picture, used by many flat pieces */
    function picture(w, h, draw) { var t = canvasTex(w, h, draw); B.tex.push(t); return t; }
    function plane(parent, w, h, t, o) { o = o || {}; var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(o.tint == null ? 0xdde2ee : o.tint, { map: t, add: o.add, depth: o.depth })); (parent || B.root).add(m); return m; }
    /* graph paper with a formula written on it */
    function formula(txt, sub) {
      return function (g, w, h) {
        g.fillStyle = "#fbf6e6"; g.fillRect(0, 0, w, h); g.fillStyle = "#b8d4ea"; var x; for (x = 16; x < w; x += 16) g.fillRect(x, 0, 1, h); for (x = 16; x < h; x += 16) g.fillRect(0, x, w, 1);
        g.fillStyle = "#e0566a"; g.fillRect(14, 0, 3, h); var px = Math.min(h * .34, w * 1.5 / Math.max(4, txt.length)); words(g, txt, w / 2 + 6, h * (sub ? .42 : .5), px, "#1c2454", "800"); if (sub) words(g, sub, w / 2 + 6, h * .76, px * .62, "#b02448", "700");
      };
    }
    /* a textbook lying flat: cover, the edge of its pages, and a band on its spine */
    function book(parts, w, t, d, p, r, color) {
      r = r || [0, 0, 0]; var e = new THREE.Euler(r[0], r[1], r[2]);
      function at(x, y, z) { var n = v3(x, y, z).applyEuler(e); return [p[0] + n.x, p[1] + n.y, p[2] + n.z]; }
      parts.push({ g: box(w, t * .2, d), c: color, p: at(0, t * .4, 0), r: r, flat: true, m: "leather" }, { g: box(w, t * .2, d), c: color, p: at(0, -t * .4, 0), r: r, flat: true, m: "leather" }, { g: box(w * .14, t, d), c: color, p: at(-w * .44, 0, 0), r: r, flat: true, m: "leather" },
        { g: box(w * .9, t * .62, d * .93), c: 0xf4e6c4, p: at(w * .03, 0, 0), r: r, e: .05, flat: true, m: "paper" }, { g: box(w * .03, t * 1.02, d * 1.02), c: 0xffd060, p: at(-w * .34, 0, 0), r: r, e: .2, flat: true, m: "gold" });
      for (var i = -1; i <= 1; i++) parts.push({ g: box(w * .9, .018, .02), c: 0xa89468, p: at(w * .03, i * t * .17, d * .47), r: r, m: "paper" });
    }

    /* January: The Blank-Out. A golem stacked from frozen blank flashcards, with an empty exam page for a face. */
    BUILD.glacius = function () {
      var CARD = 0xb9d8f4, EDGE = 0x2f74bc, DEEP = 0x143a7a, ICE = 0x6cc4f4, LITE = 0xc4ecff, i, r = rng(11);
      B.def = "ice"; B.colorMat = {}; B.colorMat[CARD] = "paper"; B.colorMat[0x8cc0ec] = "paper"; B.colorMat[0x86b8e4] = "paper"; B.colorMat[0x7fb0dc] = "paper";
      var body = group(), torso = [];
      [[-.55, -.2, -.2], [-.3, .15, .13], [-.05, -.06, -.07], [.25, 0, .02]].forEach(function (q, j) { flash(torso, 3.5 - j * .08, 3.3, [q[1] * .6, .2, q[0]], [0, q[1] * .5, q[2]], j === 3 ? CARD : 0x7fb0dc, j % 2 ? EDGE : DEEP); });
      for (i = 0; i < 3; i++) flash(torso, 2.5 - i * .15, 1.8, [0, -1.75 - i * .27, 0], [PI / 2, 0, (r() - .5) * .4], CARD, i % 2 ? EDGE : DEEP);
      [-1, 1].forEach(function (s) {
        for (i = 0; i < 6; i++) flash(torso, 1.45, 1.35, [s * (1.0 + i * .06), -2.65 - i * .37, .05], [PI / 2, 0, (r() - .5) * .5], i % 2 ? CARD : 0x86b8e4, i % 2 ? EDGE : DEEP);
        flash(torso, 1.9, 1.9, [s * 1.36, -4.95, .3], [PI / 2, 0, s * .2], CARD, EDGE);
        torso.push({ g: crystal(.3, 1.5, 5), c: LITE, c2: ICE, y0: -5, y1: -3.4, p: [s * 2.0, -4.6, .5], r: [0, 0, -s * .35], flat: true }, { g: rock(.5, .25, 7 + s), c: ICE, p: [s * 1.2, -2.5, .2], flat: true });
        for (i = 0; i < 5; i++) { var a = -s * (.15 + i * .34), up = v3(0, 1.1, 0).applyEuler(new THREE.Euler(0, 0, a)); flash(torso, 1.15, 2.2, [s * 2.0 + up.x, 1.15 + up.y, -.45 + i * .14], [0, 0, a], i % 2 ? CARD : 0x8cc0ec, i % 2 ? EDGE : DEEP); }
        torso.push({ g: rock(.85, .2, 3 + s), c: 0x3f8ad0, p: [s * 2.15, 1.05, .35], flat: true }, { g: crystal(.5, 2.4, 6), c: LITE, c2: ICE, y0: 1, y1: 3.6, p: [s * 2.7, 1.5, -.1], r: [0, 0, -s * 1.15], flat: true });
      });
      solid(body, torso);
      var cursor = group(body, -.7, .65, .42); solid(cursor, [{ g: box(.14, .9, .06), c: 0x143c8c, m: "gloss" }]);
      tick(function (t, dt, st) { cursor.visible = st.dead < .5 && (st.still || (t * 1.6) % 1 < .55); });
      glow(body, 0, .1, .9, 2.6, 0x3ab8ff, .35);
      [-1, 1].forEach(function (s) {
        var arm = group(body, s * 2.45, .85, .35), ap = [];
        for (i = 0; i < 3; i++) flash(ap, 1.05 - i * .06, 1.0, [s * (.35 + i * .42), -.5 - i * .62, i * .18], [PI / 2 - .25, 0, -s * (.55 - i * .1)], CARD, i % 2 ? EDGE : DEEP);
        for (i = 0; i < 6; i++) flash(ap, 1.7, 2.0, [s * (1.75 + (r() - .5) * .14), -2.55, .5 + (i - 2.5) * .2], [0, 0, -s * .12 + (r() - .5) * .14], i === 5 ? CARD : 0x8cc0ec, i % 2 ? EDGE : DEEP);
        ap.push({ g: crystal(.26, 1.3, 5), c: LITE, p: [s * 2.75, -2.3, 1.1], r: [0, 0, -s * 1.2], flat: true }, { g: crystal(.24, 1.1, 5), c: LITE, p: [s * 2.55, -3.45, 1.1], r: [0, 0, -s * 2.4], flat: true }, { g: rock(.55, .2, 17 + s), c: ICE, p: [s * 1.6, -1.6, .55], flat: true });
        if (s > 0) {
          var d = [.3, 1, .12], l = Math.sqrt(d[0] * d[0] + 1 + .0144); d = [d[0] / l, d[1] / l, d[2] / l];
          var at = function (k) { return [1.8 + d[0] * k, -2.45 + d[1] * k, 1.35 + d[2] * k]; };
          ap.push({ g: cyl(.22, .22, 3.6, 18), c: 0x1c2a78, p: at(.7), dir: d, m: "gloss" }, { g: cyl(.25, .25, 1.0, 18), c: 0xd8e4f8, p: at(2.7), dir: d, m: "steel" }, { g: box(.1, 1.0, .16), c: 0xd8e4f8, p: [at(2.6)[0] + .28, at(2.6)[1] - .06, at(2.6)[2]], dir: d, m: "steel" }, { g: cone(.22, .7, 18), c: 0xc8b060, p: at(-1.45), dir: [-d[0], -d[1], -d[2]], m: "gold" });
        }
        solid(arm, ap);
        tick(function (t, dt, st) { arm.rotation.z = s * (sin(t * 1.2 + s) * .05 + st.atk * .75); arm.rotation.x = -st.atk * .9; });
        follow(arm, .5, s);
      });
      var head = group(body, 0, 3.35, .45), hp = [{ g: slab(2.45, 2.75, .5, .22), c: 0x2f74bc, p: [0, 0, -.3], flat: true }];
      for (i = -3; i <= 3; i++) { var a2 = i * .3; hp.push({ g: crystal(.2, 1.9 - abs(i) * .24, 5), c: LITE, c2: ICE, y0: 1, y1: 3, p: [sin(a2) * 1.5, cos(a2) * 1.4 + .25, -.45], r: [0, 0, -a2], flat: true }); }
      hp.push({ g: box(.68, .26, .06), c: 0x061230, p: [-.45, .3, .06], r: [0, 0, -.18], m: "gloss" }, { g: box(.68, .26, .06), c: 0x061230, p: [.45, .3, .06], r: [0, 0, .18], m: "gloss" });
      solid(head, hp);
      var face = card(head, 2.1, 2.45, 256, 300, function (g, w, h) {
        g.fillStyle = "#f7fbff"; g.beginPath(); g.moveTo(6, 6); g.lineTo(w - 58, 6); g.lineTo(w - 6, 58); g.lineTo(w - 6, h - 6); g.lineTo(6, h - 6); g.closePath(); g.fill();
        g.fillStyle = "#bfd3ee"; g.beginPath(); g.moveTo(w - 58, 6); g.lineTo(w - 6, 58); g.lineTo(w - 58, 58); g.closePath(); g.fill();
        g.fillStyle = "#cadef6"; for (var k = 0; k < 6; k++) g.fillRect(28, 174 + k * 19, w - 56, 3);
        g.fillStyle = "#f2a9b8"; g.fillRect(44, 18, 3, h - 36);
      }, { tint: 0xa9bbd6 });
      face.position.set(0, 0, 0);
      var slitL = eye(head, -.45, .3, .12, .2, { geo: box(.52, .11, .06), halo: 5, haloOp: .65 }), slitR = eye(head, .45, .3, .12, .2, { geo: box(.52, .11, .06), halo: 5, haloOp: .65 });
      var mouth = group(head, 0, -.42, .1); solid(mouth, [{ g: box(.9, .09, .05), c: 0x143c8c, m: "gloss" }]);
      tick(function (t, dt, st) { var lean = .12 + st.ph * .09; slitL.rotation.z = -lean; slitR.rotation.z = lean; head.position.y = 3.35 + sin(t * 1.4) * .08; head.rotation.y = sin(t * .6) * .16; head.rotation.x = st.atk * .25; head.rotation.z = 0; mouth.scale.set(1 - st.atk * .3, 1 + st.atk * 5, 1); });
      follow(head, 1, 0);
      var sp = []; for (i = -2; i <= 2; i++) if (i) sp.push({ g: crystal(.4, 3.6 - abs(i) * .5, 5), c: 0xd8f6ff, c2: ICE, y0: 1, y1: 5, p: [i * 1.1, 2.6 - abs(i) * .1, -1.2], r: [-.35, 0, -i * .34], flat: true });
      from(2, solid(body, sp));
      var storm = group(), PG = picture(64, 80, page("", 0, null, "#eef6ff")), sheets = [];
      for (i = 0; i < 18; i++) sheets.push(plane(storm, .62, .82, PG, { tint: 0x9fbde0 }));
      tick(function (t, dt, st) { sheets.forEach(function (m, j) { var n = st.ph === 3 ? 18 : 7; m.visible = j < n; var u = (j * .618) % 1, a = t * (.25 + st.ph * .22) * (1.2 - u * .4) + j * 2.4, rr = 4.6 + u * 1.9; m.position.set(cos(a) * rr, -4 + u * 9 + sin(t + j) * .3, sin(a) * rr * .5); m.rotation.set(sin(t * 1.3 + j) * .7, a + t * .4, sin(t * .7 + j) * .8); }); });
      ambient({ n: 150, from: around(8, 6, 4, 0, 1, 0), vel: drift(-.25, -.9, 0, .5), life: 7, size: .16, color: 0xd8f4ff, sway: .7, op: .8 });
    };

    /* February: The Snooze Sloth. It hangs from a branch of sticky notes above its pillow of flashcards, and it is
       always five more minutes away from everything. (The server still calls this month "mole".) */
    BUILD.mole = function () {
      var FUR = 0x8a6ab0, DARK = 0x5a3c80, BEL = 0xd8c4f0, PIL = 0xf4ecff, NOTE = 0xffe98a, i, r = rng(22);
      B.def = "fur"; B.colorMat = {}; B.colorMat[FUR] = "fur"; B.colorMat[DARK] = "fur"; B.colorMat[BEL] = "fur"; B.colorMat[PIL] = "satin"; B.colorMat[NOTE] = "paper"; B.colorMat[0x6a4a94] = "fur";
      var body = group();
      /* the branch it hangs from, hung with sticky notes */
      solid(body, [{ g: cyl(.32, .38, 8.5, 10), c: 0x6a4a38, p: [0, 3.3, -.4], dir: [1, 0, 0], flat: true }]);
      var NOTES = ["#ffe98a", "#ff9ec4", "#9ee8ff", "#c8ffc8"];
      for (i = -3; i <= 3; i++) (function (i2) {
        if (!i2) return;
        var nn = card(body, .62, .62, 64, 64, function (g, w, h) { g.fillStyle = NOTES[(i2 + 3) % 4]; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120,80,0,.35)"; g.fillRect(10, 14, 44, 4); g.fillRect(10, 26, 34, 4); }, { tint: 0xffffff });
        nn.position.set(i2 * 1.1, 2.6 - (i2 % 2 ? .25 : 0), -.35); nn.rotation.z = i2 * .09;
      })(i);
      /* long arms holding the branch */
      [-1, 1].forEach(function (s) {
        solid(body, [{ g: tube([[s * 1.5, .8, .1], [s * 1.9, 2.0, -.1], [s * 1.55, 3.15, -.35]], [.4, .26], 16, 12), c: FUR, c2: DARK, y0: .8, y1: 3.1 },
          { g: sph(.34), c: DARK, p: [s * 1.55, 3.15, -.35] },
          { g: cone(.1, .5, 6), c: 0xf0e2bc, p: [s * 1.75, 3.3, -.15], r: [PI, 0, .2], flat: true }, { g: cone(.1, .5, 6), c: 0xf0e2bc, p: [s * 1.4, 3.34, -.15], r: [PI, 0, -.2], flat: true }]);
      });
      /* the soft body slumped under the branch */
      solid(body, [
        { g: blob(2.5, .08, 1.4, 3, 40, 30), c: FUR, c2: DARK, y0: -3.4, y1: 1, p: [0, -1.2, -.2], s: [1.15, 1.1, .95] },
        { g: blob(1.7, .05, 2.0, 5), c: BEL, c2: 0xb094d8, y0: -3.2, y1: .4, p: [0, -1.7, 1.1], s: [1, .9, .5], m: "fur" }]);
      for (i = 0; i < 26; i++) { var a = r() * TAU, b = r() * 1.2, x = cos(a) * sin(b) * 2.7, y = cos(b) * 2.4, z = sin(a) * sin(b) * 1.6; if (z > .8 && y < .8) continue; solid(body, [{ g: cone(.16, .6 + r() * .4, 5), c: r() < .5 ? FUR : DARK, p: [x, y - 1.2, z - .2], r: [z * .3, 0, -x * .3] }]); }
      /* legs tucked up, pencil claws */
      [-1, 1].forEach(function (s) {
        solid(body, [{ g: blob(.85, .05, 2.2, 4 + s), c: DARK, p: [s * 1.6, -3.9, .9], s: [1.1, .65, 1.2] }]);
        var claws = [];
        for (i = -1; i <= 1; i++) pencil(claws, [s * 1.6 + i * .38, -4.15, 1.4], [s * 1.6 + i * .42, -4.85, 1.9], .09);
        solid(body, claws);
      });
      /* the pillow of flashcards it never studies */
      var pil = group(body, 0, -4.55, .3), pp = [{ g: blob(1.9, .04, 1.6, 6), c: PIL, c2: 0xd0bce8, y0: -1, y1: 1, s: [1.25, .5, .85], m: "satin" }];
      solid(pil, pp);
      var pc = card(pil, 1.5, 1.1, 128, 96, function (g, w, h) { g.fillStyle = "#f4ecff"; g.fillRect(0, 0, w, h); words(g, "revision", w / 2, 26, 15, "#8a6ab0", "700"); words(g, "zzz", w / 2, 58, 30, "#b094d8", "900"); }, { tint: 0xffffff });
      pc.position.set(0, .45, .4); pc.rotation.x = -.5;
      /* the head: big sleepy mask, tiny smile */
      var head = group(body, 0, .95, .85);
      var hp = [{ g: blob(1.5, .05, 1.8, 8, 40, 30), c: FUR, c2: DARK, y0: -1.3, y1: 1.3, s: [1.05, .95, .95] },
        { g: blob(1.1, .03, 2.4, 9), c: BEL, p: [0, -.35, .75], s: [1.15, .8, .6], m: "fur" }];
      solid(head, hp);
      var lidK = { v: .55 };
      var eyeL = eye(head, -.52, .12, .55, .34, { pupil: true, halo: 5 }), eyeR = eye(head, .52, .12, .55, .34, { pupil: true, halo: 5 });
      /* the sleepy lids: purple caps that droop over the eyes */
      var lids = group(head), lp = [];
      [-1, 1].forEach(function (s) { lp.push({ g: sph(.38), c: FUR, p: [s * .52, .42, .58], s: [1.15, .55, .6], flat: true }); });
      solid(lids, lp);
      var mouth = group(head, 0, -.55, .8); solid(mouth, [{ g: torus(.22, .06, 8, 16, PI), c: 0x3a2050, r: [0, 0, PI] }]);
      tick(function (t, dt, st) {
        var sleepy = st.still ? .6 : .45 + Math.sin(t * .5) * .15, yawn = st.atk;
        eyeL.scale.y = eyeR.scale.y = Math.max(.12, 1 - sleepy - yawn * .3);
        lids.position.y = sleepy * .35;
        mouth.scale.set(1 + yawn * 1.6, .6 + yawn * 3, 1);
        head.position.y = .95 + Math.sin(t * .8) * .08 * (1 - st.dead) - yawn * .15;
        head.rotation.z = Math.sin(t * .45) * .06; head.rotation.x = st.atk * .35;
      });
      follow(head, .8, 0);
      /* the alarm clock it ignores (phase 2): it rings and rings */
      var alarm = group(body, 2.6, 2.7, -.3);
      solid(alarm, [{ g: sph(.5), c: 0xe0344a, e: .2 }, { g: cyl(.06, .06, .5, 8), c: 0x9aa8c4, p: [0, -.6, 0], flat: true }, { g: sph(.12), c: 0xffd45a, p: [0, .58, 0] }]);
      var bellL = group(alarm, -.35, .5, 0), bellR = group(alarm, .35, .5, 0);
      solid(bellL, [{ g: lathe([[.3, 0], [.26, .1], [.2, .28], [0, .36]], 20), c: 0xffd45a }]);
      solid(bellR, [{ g: lathe([[.3, 0], [.26, .1], [.2, .28], [0, .36]], 20), c: 0xffd45a }]);
      tick(function (t, dt, st) { var ring = st.ph >= 2 && !st.still ? Math.sin(t * 30) * .3 : 0; bellL.rotation.z = ring; bellR.rotation.z = -ring; alarm.rotation.z = st.ph >= 2 ? Math.sin(t * 30) * .06 : 0; });
      from(2, alarm);
      /* Z z z rising from its head */
      ["z", "Z", "z", "Z", "z"].forEach(function (txt, j) {
        var s = sprite(null, .8 + j * .12, 64, 64, function (g) { words(g, txt, 32, 32, 44, "#c9a2ff", "900"); }, .8);
        tick(function (t, dt, st) { var u = st.still ? (j * .2) % 1 : (t * .16 + j * .2) % 1; s.position.set(.9 + j * .28 + u * .8, 1.4 + u * 3.6, .6); s.material.opacity = .8 * (1 - u) * (1 - st.dead); });
      });
      ambient({ n: 110, from: around(5, 4.5, 3), vel: drift(0, .3, 0, .4), life: 7, size: .15, color: 0xb49aff, sway: .5, op: .7 });
    };

    /* March: The Scatterstorm. A storm bird made of loose notes, with highlighters for flight feathers. */
    BUILD.entropy = function () {
      var BL = 0x4a58a0, DB = 0x1c2250, PAPER = 0xdfe6ff, GD = 0xffc648, HL = [0xfff04a, 0xff5ca8, 0x5cff8a, 0x4ad8ff, 0xffa43a], i, r = rng(33);
      B.def = "paper"; B.colorMat = {}; B.colorMat[GD] = "gold"; B.colorMat[0xc08a20] = "gold"; HL.forEach(function (c) { B.colorMat[c] = "gloss"; }); B.colorMat[0x2a3060] = "gloss"; B.colorMat[0x080c22] = "gloss";
      var bird = group(null, 0, .2, 0);
      var bp = [{ g: rock(1.55, .08, 5, 2), c: BL, c2: DB, y0: -1.8, y1: 1.6, p: [0, -.45, 0], s: [1.08, 1.38, .88], flat: true }, { g: rock(1.0, .06, 9, 2), c: PAPER, c2: 0x8a96c8, y0: -1.8, y1: .6, p: [0, -.65, .9], s: [.95, 1.35, .55], flat: true },
        { g: cyl(.62, .95, 1.5, 7), c: BL, p: [0, 1.45, .35], r: [.2, 0, 0], flat: true }];
      for (i = 0; i < 9; i++) bp.push({ g: cone(.22, 1.0, 4), c: i % 2 ? PAPER : BL, p: [sin(i * .7 - 2.8) * .8, 1.05 - abs(i - 4) * .06, .9 + cos(i * .7 - 2.8) * .25], r: [PI - .35, 0, (i - 4) * .12], flat: true });
      [-1, 1].forEach(function (s) {
        bp.push({ g: tube([[s * .65, -1.9, .2], [s * .95, -2.6, .55], [s * .8, -3.05, 1.0]], [.24, .14], 12, 6), c: GD, flat: true });
        for (var k = -1; k <= 1; k++) bp.push({ g: tube([[s * .8, -3.05, 1.0], [s * .8 + k * .32, -3.4, 1.45], [s * .8 + k * .42, -3.85, 1.35]], [.13, .015], 10, 5), c: GD, flat: true });
      });
      bp.push({ g: slab(2.5, .95, .3, .1), c: 0xd83a5a, p: [0, -3.45, 1.05], r: [.3, 0, -.08], flat: true, m: "leather" }, { g: box(2.3, .1, .34), c: 0xfff4dc, p: [0, -3.0, 1.18], r: [.3, 0, -.08], e: .1 });
      for (i = -5; i <= 5; i++) bp.push({ g: torus(.1, .028, 6, 12), c: 0xd8dce8, p: [i * .2, -2.95 - i * .016, 1.2], r: [0, PI / 2, 0], m: "steel" });
      solid(bird, bp);
      var head = group(bird, 0, 2.6, .8);
      var hp = [{ g: rock(1.15, .06, 4, 2), c: 0x5a68b0, c2: 0x2a3272, y0: -1, y1: 1, s: [1.08, 1, .95], flat: true }];
      [-1, 1].forEach(function (s) { hp.push({ g: sph(.46, 20, 14), c: 0x080c22, p: [s * .52, .16, .84], s: [1, 1, .5] }, { g: box(1.0, .2, .3), c: DB, p: [s * .55, .66, 1.02], r: [0, s * .15, s * .42], flat: true }, { g: cone(.3, 1.1, 4), c: PAPER, p: [s * 1.05, -.2, .1], r: [0, 0, -s * 1.9], flat: true }); });
      for (i = 0; i < 7; i++) { var a = (i - 3) * .3, up = v3(0, 1.25 + (3 - abs(i - 3)) * .14, 0).applyEuler(new THREE.Euler(0, 0, -a)); hp.push({ g: slab(.5, .92, .07, .04), c: HL[i % 5], p: [up.x, up.y, -.1 - abs(i - 3) * .09], r: [-.15, 0, -a], e: .36, flat: true }); }
      solid(head, hp);
      var top = group(head, 0, -.18, 1.0), low = group(head, 0, -.42, .9);
      solid(top, [{ g: cone(.5, 1.55, 4), c: GD, p: [0, -.2, .55], r: [PI / 2 + .42, 0, 0], s: [1.25, 1, .66], flat: true }, { g: box(.05, .06, .9), c: 0x6a4a08, p: [0, -.17, .72], r: [.42, 0, 0] }, { g: sph(.09, 8, 6), c: 0x2a1a04, p: [0, .06, .34] }]);
      solid(low, [{ g: cone(.32, 1.0, 4), c: 0xc08a20, p: [0, -.12, .35], r: [PI / 2 + .25, PI / 4, 0], order: "YXZ", s: [1.2, 1, .45], flat: true }]);
      eye(head, -.52, .16, 1.08, .28, { pupil: true, halo: 6 }); eye(head, .52, .16, 1.08, .28, { pupil: true, halo: 6 });
      tick(function (t, dt, st) { head.position.y = 2.6 + sin(t * 1.6) * .12; head.rotation.set(st.atk * .35, sin(t * .8) * .24, sin(t * .5) * .06); low.rotation.x = .1 + .08 * abs(sin(t * 3)) * (st.ph - 1) + st.atk * .55; });
      follow(head, 1, 0);
      var NOTES = [picture(48, 192, page("", 8)), picture(48, 192, page("", 7, null, "#e8f0ff")), picture(48, 192, page("", 8, null, "#fff6d8"))];
      [-1, 1].forEach(function (s) {
        var wing = group(bird, s * 1.25, .75, -.25), hard = [{ g: tube([[0, 0, 0], [s * 1.3, 1.0, .1], [s * 2.7, 1.55, .15]], [.36, .16], 18, 8), c: BL, flat: true }];
        for (i = 0; i < 12; i++) {
          var k = i / 11, ang = 1.0 - k * 2.45, len = 4.3 - k * 1.9, root = [s * (2.5 - k * 2.4), 1.45 - k * 1.6, -.05 - i * .03];
          var m = plane(wing, .72, len, NOTES[i % 3], { tint: 0xb8c2e6 }); m.position.set(root[0] + s * cos(ang) * len * .46, root[1] + sin(ang) * len * .46, root[2]); m.rotation.z = s * ang - s * PI / 2;
        }
        for (i = 0; i < 5; i++) {
          var a2 = 1.32 - i * .25, fr = [s * (2.5 - i * .1), 1.5 - i * .08, .18 - i * .04], l = 3.1 - i * .12, d = [s * cos(a2), sin(a2), 0];
          var at = function (u) { return [fr[0] + d[0] * l * u, fr[1] + d[1] * l * u, fr[2]]; };
          hard.push({ g: cyl(.19, .19, l * .72, 8), c: HL[i], p: at(.36), dir: d, e: .34, flat: true }, { g: cyl(.21, .21, l * .2, 8), c: 0x2a3060, p: at(.8), dir: d, flat: true }, { g: cyl(.05, .14, l * .11, 4), c: HL[i], p: at(.955), dir: d, e: 1, flat: true });
          glow(wing, at(1)[0], at(1)[1], .3, .95, HL[i], .65);
        }
        solid(wing, hard);
        tick(function (t, dt, st) { var f = sin(t * (2.0 + st.ph * .6)) * (.16 + st.atk * .2); wing.rotation.set(0, -s * (f * .8 + .05), s * (f - st.atk * .25)); if (st.dead > .5) wing.rotation.z = -s * .6; });
        follow(wing, .35, s);
      });
      var tail = group(bird, 0, -1.6, -.9), tp = [];
      for (i = -2; i <= 2; i++) { var a3 = -PI / 2 + i * .34, d3 = [cos(a3), sin(a3), -.25], l3 = Math.sqrt(1.0625); d3 = [d3[0] / l3, d3[1] / l3, d3[2] / l3]; var q = function (u) { return [d3[0] * u, d3[1] * u, d3[2] * u]; }; tp.push({ g: cyl(.2, .2, 2.2, 8), c: HL[(i + 2) % 5], p: q(1.5), dir: d3, e: .3, flat: true }, { g: cyl(.22, .22, .7, 8), c: 0x2a3060, p: q(.55), dir: d3, flat: true }, { g: cyl(.15, .05, .34, 4), c: HL[(i + 2) % 5], p: q(2.75), dir: d3, e: 1, flat: true }); }
      solid(tail, tp); tick(function (t) { tail.rotation.z = sin(t * 1.7) * .1; });
      var fun = group();
      var spin = holo(fun, [{ g: lathe([[.2, -5.6], [.6, -5.0], [1.1, -4.3], [1.9, -3.7], [3.0, -3.3]], 40), c: 0xffffff }], 0x6a9cf0, { base: .28, pow: 1.3, stripe: 6, swirl: 5, op: .9 });
      var junk = [], tex = [picture(96, 128, page("", 6)), picture(96, 128, page("B+", 4, "#2a62d8")), picture(96, 128, page("?", 5))];
      for (i = 0; i < 16; i++) junk.push(plane(null, .7, .92, tex[i % 3], { tint: 0xc0cce8 }));
      tick(function (t, dt, st) {
        spin.rotation.y -= dt * (1.6 + st.ph);
        junk.forEach(function (m, j) {
          if (st.dead > .5) { m.position.set((j - 8) * .7, -5.2 + (j % 3) * .15, 1 + (j % 4) * .4); m.rotation.set(-1.3, 0, j); return; }
          var u = ((j * .618) % 1), y = -5.0 + u * u * 9 + sin(t * 1.3 + j) * .3, rr = 1.6 + u * 4.8, a = -t * (.5 + st.ph * .3) * (1.6 - u * .8) + j * 2.4;
          m.position.set(cos(a) * rr, y, sin(a) * rr * .55); m.rotation.set(sin(t * 2 + j) * .7, -a, a * .7 + j);
        });
      });
      var bolts = group(), BL2 = [];
      for (i = 0; i < 3; i++) { var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(10 * 3), 3)); var ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff6b8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ln.frustumCulled = false; bolts.add(ln); var thick = new THREE.Line(geo, ln.material); thick.position.x = .05; thick.frustumCulled = false; bolts.add(thick); var fl = glow(bolts, 0, -3, 1, 2.6, 0xfff0a0, 0); BL2.push({ g: geo, l: ln, th: thick, fl: fl }); }
      tick(function (t, dt, st) {
        BL2.forEach(function (b, j) {
          var on = st.ph >= 2 && j < st.ph && st.dead < .4, rr = rng((Math.floor(t * 8) + j * 13) * 97 + j); on = on && (rr() < .4 || st.still && j === 0);
          b.l.visible = b.th.visible = on; b.fl.material.opacity = on ? .9 : 0;
          if (!on) return; var p = b.g.attributes.position, x0 = (rr() - .5) * 9, x1 = x0 + (rr() - .5) * 3, k;
          for (k = 0; k < 10; k++) { var u = k / 9; p.setXYZ(k, lerp(x0, x1, u) + (k && k < 9 ? (rr() - .5) * 1.1 : 0), lerp(3.5, -5.2, u), -.8 + (rr() - .5) * .8); }
          p.needsUpdate = true; b.fl.position.set(x1, -5.2, -.8);
        });
      });
      tick(function (t, dt, st) { bird.position.y = .2 + sin(t * 1.5) * .3 - st.dead * .8; });
      ambient({ n: 130, from: around(2.4, .3, 2.4, 0, -5.3, 0), vel: function (i, r) { var a = r() * TAU; return [cos(a) * 1.3, .25 + r() * .6, sin(a) * 1.3]; }, life: 2.6, size: .2, color: 0x9ec8ff, sway: 1.2, op: .7 });
    };

    /* April: The Scroll Serpent. A long serpent coiled from past papers, one loop for every paper put off. Its rattle
       is a stack of mock papers. (The server still calls this month "hydra".) */
    BUILD.hydra = function () {
      var PAP = 0xf4ecd0, SH = 0xc9bd98, INK = 0x2a3258, RED = 0xc01c3a, GOLD = 0xd8b040, i, r = rng(44);
      B.def = "paper"; B.colorMat = {}; B.colorMat[PAP] = "paper"; B.colorMat[SH] = "paper"; B.colorMat[RED] = "wax"; B.colorMat[GOLD] = "gold";
      /* the coil it rests in: loops of paper, each one a paper never done */
      var coil = group(), cp = [];
      for (i = 0; i < 5; i++) {
        var rr2 = 2.9 - i * .45;
        cp.push({ g: torus(rr2, .3, 10, 44), c: i % 2 ? PAP : SH, p: [0, -4.6 + i * .42, 0], r: [PI / 2, 0, 0], flat: true });
      }
      solid(coil, cp);
      tick(function (t, dt, st) { coil.rotation.y = st.still ? .2 : t * .12; });
      /* the body: a long neck of paper segments rising from the coil */
      var neck = group(), seg = [], N = 9, pts = [];
      for (i = 0; i <= N; i++) { var q = i / N, x = Math.sin(q * 2.2) * (1 - q * .3) * 1.6, y = -3.4 + q * 6.2, z = Math.cos(q * 1.8) * .5; pts.push([x, y, z]); }
      var nk = tube(pts, [.62, .34], 60, 12);
      solid(neck, [{ g: nk, c: PAP, c2: SH, y0: -3.4, y1: 2.8 }]);
      /* paper fins along the neck: the papers it is made of */
      var fins = [];
      for (i = 1; i < N; i++) {
        var a = pts[i - 1], b = pts[i], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, cz = (a[2] + b[2]) / 2;
        fins.push({ g: slab(.95, .68, .06, .1), c: i % 2 ? 0xfbf6e6 : PAP, p: [cx + .3 * (i % 2 ? 1 : -1), cy, cz + .3], r: [0, i * .5, (i % 2 ? 1 : -1) * .5], flat: true });
      }
      solid(neck, fins);
      tick(function (t, dt, st) { neck.rotation.y = st.still ? 0 : Math.sin(t * .5) * .14 * (1 - st.dead); neck.rotation.z = st.atk * .18; });
      follow(neck, .6, 0);
      /* the head: an open exam paper, with a red cross for a tongue */
      var head = group(neck, pts[N][0], pts[N][1] + .3, pts[N][2]);
      var hp = [{ g: slab(1.7, 1.25, .3, .16), c: SH, p: [0, 0, -.15], flat: true },
        { g: cone(.16, .5, 4), c: GOLD, p: [-.62, .78, -.1], r: [0, 0, .5], flat: true }, { g: cone(.16, .5, 4), c: GOLD, p: [.62, .78, -.1], r: [0, 0, -.5], flat: true }];
      solid(head, hp);
      var face = card(head, 1.55, 1.1, 160, 110, function (g, w, h) {
        g.fillStyle = "#fbf6e6"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#59618e"; for (var i = 0; i < 3; i++) g.fillRect(16, 18 + i * 18, w - 50, 3);
        g.strokeStyle = "#c01c3a"; g.lineWidth = 5; g.beginPath(); g.moveTo(w - 44, h - 40); g.lineTo(w - 20, h - 16); g.moveTo(w - 20, h - 40); g.lineTo(w - 44, h - 16); g.stroke();
      }, { tint: 0xf0e2bc });
      face.position.set(0, .05, .02);
      eye(head, -.38, .22, .1, .17, { pupil: "slit", halo: 5 }); eye(head, .38, .22, .1, .17, { pupil: "slit", halo: 5 });
      /* the tongue: a red cross mark that flicks out */
      var tongue = group(head, 0, -.32, .3);
      solid(tongue, [{ g: box(.09, .5, .05), c: RED, r: [0, 0, .5] }, { g: box(.09, .5, .05), c: RED, r: [0, 0, -.5] }]);
      tick(function (t, dt, st) {
        var flick = st.still ? .3 : (Math.sin(t * (1.2 + st.ph * .5)) > .7 ? 1 : 0);
        tongue.position.z = .3 + flick * .5 + st.atk * .5; tongue.scale.setScalar(.7 + flick * .4);
        head.position.y = pts[N][1] + .3 + Math.sin(t * 1.4) * .1; head.rotation.y = Math.sin(t * .8) * .3 + st.atk * .4; head.rotation.x = st.atk * .3;
      });
      follow(head, 1, 0);
      /* the rattle: a fan of mock papers at the tail */
      var rattle = group(neck, pts[0][0], pts[0][1], pts[0][2] - .3), rp = [];
      for (i = -2; i <= 2; i++) rp.push({ g: slab(.8, 1.05, .07, .1), c: i % 2 ? PAP : 0xfbf6e6, p: [i * .3, -.4, 0], r: [0, 0, i * .4], flat: true });
      solid(rattle, rp);
      tick(function (t, dt, st) { rattle.rotation.z = st.still ? 0 : Math.sin(t * (6 + st.ph * 3)) * .12 * (1 - st.dead); });
      /* loose papers orbit the coil */
      var storm = group(), PG = picture(64, 80, page("", 0, null, "#fbf6e6")), sheets = [];
      for (i = 0; i < 14; i++) sheets.push(plane(storm, .55, .72, PG, { tint: 0xd8cca8 }));
      tick(function (t, dt, st) { sheets.forEach(function (m, j) { var n2 = st.ph === 3 ? 14 : 8; m.visible = j < n2; var u = (j * .618) % 1, a = t * (.3 + st.ph * .15) + j * 2.4, rr3 = 4.2 + u * 1.6; m.position.set(cos(a) * rr3, -3 + u * 7 + sin(t + j) * .3, sin(a) * rr3 * .55); m.rotation.set(sin(t * 1.2 + j) * .6, a + t * .3, sin(t * .8 + j) * .5); }); });
      ambient({ n: 120, from: around(5.5, 4, 3), vel: drift(0, -.4, 0, .5), life: 6, size: .15, color: 0xf4e6b0, sway: .6 });
    };

    /* May: The Deadline King. A king crowned with unstarted homework; his robe is a to-do list on which nothing is
       ever crossed out. He rules the land of Later. (The server still calls this month "chronos".) */
    BUILD.chronos = function () {
      var ROY = 0x5a2ea8, RD = 0x3a1c78, GD = 0xf4c45a, GDB = 0xc48a2e, CREAM = 0xfbf3d8, RED = 0xe0344a, i;
      B.def = "satin"; B.colorMat = {}; B.colorMat[ROY] = "satin"; B.colorMat[RD] = "satin"; B.colorMat[CREAM] = "paper"; B.colorMat[0xf0e2bc] = "paper"; B.colorMat[0x8a2a4a] = "leather"; B.colorMat[0x2a6ac8] = "leather"; B.colorMat[0x1f9a6a] = "leather";
      var body = group();
      /* the robe: a bell of royal velvet with a golden hem, standing on his unstarted planners */
      var rp = [{ g: lathe([[.7, 0], [2.35, .25], [3.15, 1.3], [3.35, 2.5], [2.3, 3.3], [1.15, 3.55]], 44), c: ROY, c2: RD, y0: 0, y1: 3.55, p: [0, -3.3, 0] },
        { g: torus(3.28, .17, 10, 48), c: GD, p: [0, -.95, 0], r: [PI / 2, 0, 0], flat: true },
        { g: torus(1.3, .16, 10, 36), c: GD, p: [0, .14, 0], r: [PI / 2, 0, 0], flat: true },
        { g: torus(2.4, .1, 8, 40), c: GDB, p: [0, -2.25, 0], r: [PI / 2, 0, 0], flat: true }];
      solid(body, rp);
      var bp = [];
      book(bp, 2.7, .55, 2.0, [-1.35, -3.95, .55], [0, .32, 0], 0x8a2a4a);
      book(bp, 2.4, .5, 1.8, [1.4, -3.85, .35], [0, -.24, 0], 0x2a6ac8);
      book(bp, 2.2, .45, 1.7, [.15, -4.15, -.6], [0, .1, 0], 0x1f9a6a);
      solid(body, bp);
      /* his chest is the royal to-do list: rows of boxes, not one of them ticked */
      var chest = card(body, 3.1, 3.6, 240, 280, function (g, w, h) {
        g.fillStyle = "#fbf3d8"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#c8b060"; g.fillRect(0, 0, w, 34); words(g, "TO DO", w / 2, 18, 24, "#4a3006", "900");
        for (var i = 0; i < 6; i++) {
          var y = 52 + i * 37;
          g.strokeStyle = "#8a6a20"; g.lineWidth = 3; g.strokeRect(18, y, 18, 18);
          g.fillStyle = "#59618e"; g.fillRect(48, y + 7, w - 70 - (i * 29) % 40, 5);
        }
        words(g, "due: yesterday", w / 2, h - 18, 17, "#c01c3a", "800");
      }, { tint: 0xf0e2bc });
      chest.position.set(0, -.9, 1.62); chest.rotation.x = -.12;
      /* the cape of red DUE notes: it grows out of him from phase 2 */
      var cape = group(body, 0, -.4, -1.5), cpp = [];
      for (i = -2; i <= 2; i++) cpp.push({ g: slab(1.15, 3.6 - abs(i) * .3, .1, .2), c: 0xb01c3a, c2: 0x6a0a24, y0: -1.8, y1: 1.8, p: [i * 1.05, .6 + abs(i) * .12, -abs(i) * .22], r: [0, i * .22, 0], flat: true });
      solid(cape, cpp); from(2, cape);
      /* arms: the scepter of Later in one hand, the DUE stamp in the other */
      [-1, 1].forEach(function (s) {
        var arm = group(body, s * 2.35, -.5, .35), ap = [];
        for (i = 0; i < 3; i++) flash(ap, .95 - i * .05, .95, [s * (.3 + i * .4), -.42 - i * .6, i * .16], [PI / 2 - .2, 0, -s * (.5 - i * .1)], i % 2 ? ROY : 0x6a3ac8, GDB);
        ap.push({ g: sph(.42), c: GD, p: [s * 1.45, -2.0, .5] });
        solid(arm, ap);
        if (s > 0) {
          var sc = group(arm, 1.45, -2.1, .55);
          solid(sc, [{ g: cyl(.09, .09, 3.2, 12), c: GD, p: [0, .6, 0] }, { g: sph(.16), c: GDB, p: [0, 2.3, 0] }]);
          var note = card(sc, 1.15, 1.15, 128, 128, function (g, w, h) { g.fillStyle = "#ffe98a"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(200,150,40,.5)"; g.fillRect(0, h - 20, w, 20); words(g, "LATER", 64, 58, 34, "#8a5a06", "900"); }, { tint: 0xffffff });
          note.position.set(0, 3.05, .1); note.rotation.z = -.12;
          glow(sc, 0, 3.05, .3, 2.2, 0xffe98a, .4);
          tick(function (t, dt, st) { sc.rotation.z = sin(t * 1.1) * .1 - st.atk * .9; note.rotation.z = -.12 + sin(t * 1.7) * .06 - st.atk * .3; });
        } else {
          var st2 = group(arm, -1.45, -2.15, .6);
          solid(st2, [{ g: cyl(.16, .22, .8, 12), c: GDB, p: [0, .1, 0] }, { g: box(.9, .5, .9), c: RED, p: [0, -.55, 0], e: .18, flat: true, m: "gloss" }]);
          var stamp = card(st2, .82, .82, 128, 96, function (g, w, h) { g.fillStyle = "#e0344a"; g.fillRect(0, 0, w, h); words(g, "DUE", 64, 48, 40, "#fff", "900"); }, { tint: 0xffffff });
          stamp.position.set(0, -.55, .48);
          tick(function (t, dt, st) { st2.rotation.x = -st.atk * 1.1; });
        }
        tick(function (t, dt, st) { arm.rotation.z = s * (sin(t * 1.2 + s) * .06 + st.atk * .7); arm.rotation.x = -st.atk * .8; });
        follow(arm, .5, s);
      });
      /* the head: a planner page for a face, the crown of postponed work above it */
      var head = group(body, 0, 1.6, .35), hp = [{ g: slab(2.5, 2.5, .5, .24), c: GDB, p: [0, .55, -.25], flat: true }];
      for (i = -1; i <= 1; i++) hp.push({ g: crystal(.22, 1.5 - abs(i) * .25, 5), c: GD, c2: GDB, y0: 0, y1: 1.5, p: [i * .8, .62, -.3], r: [0, 0, -i * .3], flat: true });
      solid(head, hp);
      var face = card(head, 2.15, 2.35, 220, 240, function (g, w, h) {
        g.fillStyle = "#fdf6e0"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#e8d8a8"; g.fillRect(0, 0, w, 30); words(g, "PLANNER", w / 2, 15, 19, "#6a4a08", "900");
        g.fillStyle = "#cadef6"; for (var k = 0; k < 5; k++) g.fillRect(20, 52 + k * 32, w - 40, 2);
        words(g, "start revision", w / 2, 66, 17, "#59618e", "700"); words(g, "start revision", w / 2, 98, 17, "#59618e", "700");
        words(g, "START SOMETHING", w / 2, 130, 17, "#c01c3a", "800"); words(g, "anything…", w / 2, 162, 15, "#59618e", "700");
      }, { tint: 0xf0e2bc });
      face.position.set(0, .55, .06);
      var eyeL = eye(head, -.45, .78, .12, .2, { pupil: "bar", halo: 5 }), eyeR = eye(head, .45, .78, .12, .2, { pupil: "bar", halo: 5 });
      var mouth = group(head, 0, .28, .1); solid(mouth, [{ g: box(.8, .1, .06), c: 0x241040, m: "gloss" }]);
      tick(function (t, dt, st) { var lean = .1 + st.ph * .07; eyeL.rotation.z = -lean; eyeR.rotation.z = lean; head.position.y = 1.6 + sin(t * 1.3) * .07; head.rotation.y = sin(t * .55) * .14; head.rotation.x = st.atk * .2; mouth.scale.set(1 - st.atk * .25, 1 + st.atk * 4, 1); });
      follow(head, 1, 0);
      /* the crown: golden spikes and sticky notes for jewels */
      var crown = group(head, 0, 2.1, -.1), cp = [{ g: cyl(1.15, 1.3, .55, 24), c: GD, c2: GDB, y0: 0, y1: .55, flat: true }, { g: torus(1.27, .09, 10, 36), c: GDB, p: [0, .05, 0], r: [PI / 2, 0, 0], flat: true }];
      for (i = -3; i <= 3; i++) cp.push({ g: cone(.17, .8 - abs(i) * .07, 4), c: GD, p: [sin(i * .44) * 1.22, .75, (i % 2 ? .1 : -.1) + (abs(i) > 2 ? -.15 : .55)], e: .14, flat: true });
      solid(crown, cp);
      var NOTES = ["#ffe98a", "#ff9ec4", "#9ee8ff"];
      for (i = -1; i <= 1; i++) (function (i2) {
        var nn = card(crown, .52, .52, 64, 64, function (g, w, h) { g.fillStyle = NOTES[i2 + 1]; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120,80,0,.35)"; g.fillRect(10, 14, 44, 4); g.fillRect(10, 26, 34, 4); }, { tint: 0xffffff });
        nn.position.set(i2 * .78, .34, 1.22); nn.rotation.z = i2 * .1;
      })(i);
      var jewel = glow(crown, 0, .9, 1.0, 2.6, 0xffd45a, .45);
      tick(function (t, dt, st) { crown.rotation.z = st.ph === 3 && !st.still ? .14 + sin(t * 1.1) * .06 : st.ph * .03; crown.position.y = 2.1 + sin(t * 1.3 + 1) * .05; jewel.material.opacity = (.3 + st.ph * .15) * (1 - st.dead); });
      /* sticky notes with his favourite word, circling his throne */
      ["LATER", "later", "tomorrow", "LATER"].forEach(function (txt, j) {
        var s = sprite(null, 1.35, 128, 96, function (g) { g.fillStyle = "#ffe98a"; g.fillRect(0, 0, 128, 96); g.shadowColor = "#8a5a06"; g.shadowBlur = 6; words(g, txt, 64, 48, 30, "#7a4e04", "900"); }, .85);
        tick(function (t, dt, st) { var a = -t * (.22 + st.ph * .1) + j * TAU / 4; s.position.set(cos(a) * 5.6, .4 + sin(a * 2 + j) * 2.4, -1.4 + sin(a) * 1.6); s.material.opacity = .85 * (1 - st.dead); });
      });
      ambient({ n: 140, from: around(6, 4.5, 3), vel: drift(0, -.5, 0, .5), life: 6, size: .16, color: 0xffe0a0, sway: .5, op: .8 });
    };

    /* June: The Careless Kraken. It lives in your mistakes notebook. */
    BUILD.kraken = function () {
      var SKIN = 0x2c4cc0, DK = 0x101a58, LT = 0x5a86ec, SUC = 0xe0a8ff, COVER = 0xc22844, i, r = rng(66);
      B.def = "gloss"; B.colorMat = {}; B.colorMat[COVER] = "leather"; B.colorMat[0x8a1430] = "leather"; B.colorMat[0xf4e8cc] = "paper"; B.colorMat[0xc8b890] = "paper"; B.colorMat[0xd8dcec] = "steel"; B.colorMat[0x86f4ff] = "gloss";
      var head = group(null, 0, 1.35, -.1);
      var man = [{ g: extrude(rrect(4.7, 5.0, .3), 1.5, .14), c: COVER, c2: 0x6a0c28, y0: -2.4, y1: 2.6 }, { g: box(4.55, 4.72, 1.18), c: 0xf4e8cc, p: [.22, 0, 0], e: .05, flat: true }, { g: extrude(rrect(4.7, 5.0, .3), .12, .04), c: 0x8a1430, p: [-.05, -.02, -.84] }];
      for (i = -5; i <= 5; i++) man.push({ g: box(.03, 4.5, .012), c: 0xc8b890, p: [2.52, 0, i * .1] });
      for (i = 0; i < 9; i++) man.push({ g: torus(.34, .085, 10, 24), c: 0xd8dcec, p: [-2.36, 1.95 - i * .49, .06], r: [PI / 2, 0, 0], s: [1.1, 1, 1] });
      [0xffd23c, 0x40d8a0, 0x4aa8ff, 0xff7ac0].forEach(function (c, j) { man.push({ g: slab(.75, .55, .08, .08), c: c, p: [2.72, 1.6 - j * .85, -.15 + j * .08], e: .34 }); });
      man.push({ g: tube([[1.45, 2.45, .6], [1.65, 3.2, .75], [2.25, 3.35, .6], [2.7, 2.8, .5]], [.17, .14], 20, 10), c: 0xffd23c, e: .28 }, { g: cone(.62, 1.0, 4), c: DK, p: [0, -2.2, .95], r: [PI, PI / 4, 0], flat: true });
      [-1, 1].forEach(function (s) { man.push({ g: sph(.84, 28, 18), c: 0x0a0c24, p: [s * 1.1, -.75, .72], s: [1, 1, .4] }, { g: tube([[s * 2.05, .3, 1.15], [s * 1.2, .35, 1.6], [s * .25, -.15, 1.55]], function (t) { return .14 + .18 * sin(t * PI); }, 24, 12), c: DK }); });
      solid(head, man);
      var label = card(head, 3.4, 1.35, 320, 128, function (g, w, h) { g.fillStyle = "#fdf7e4"; g.fillRect(0, 0, w, h); g.strokeStyle = "#8a1430"; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); words(g, "MY MISTAKES", w / 2, 50, 40, "#7a1028", "900"); words(g, "\u2717  \u2717  \u2717  \u2717", w / 2, 94, 30, "#e3243c", "900"); }, { tint: 0xd8d2c2 });
      label.position.set(.12, 1.35, .92); label.rotation.z = -.035;
      eye(head, -1.1, -.75, 1.1, .56, { pupil: "bar", halo: 3.2, haloOp: .5, pz: .97 }); eye(head, 1.1, -.75, 1.1, .56, { pupil: "bar", halo: 3.2, haloOp: .5, pz: .97 });
      var ink = glow(head, 0, -2.3, 1.2, 2.6, 0x3a4aff, .25);
      tick(function (t, dt, st) { head.rotation.set(sin(t * .8) * .05 + st.atk * .28, sin(t * .5) * .2 - .08, sin(t * .65) * .06); head.position.y = 1.35 + sin(t * 1.1) * .22; ink.material.opacity = (.2 + st.atk * .7) * (1 - st.dead); });
      follow(head, 1, 0);
      var arms = group(), ap = [];
      function arm(path, r0, c0, c1) {
        var geo = tube(path, function (t) { return r0 * Math.pow(1 - t, .85) + .05; }, 64, 16), curve = geo.userData.curve, j;
        ap.push({ g: geo, c: c0, c2: c1, y0: -4.8, y1: -.6, tk: 1 });
        for (j = 2; j < 18; j++) { var t = j / 19, q = curve.getPointAt(t), rad = r0 * Math.pow(1 - t, .85) + .05; ap.push({ g: sph(rad * .34, 10, 8), c: SUC, p: [q.x, q.y - rad * .35, q.z + rad * .82], e: .4, t: t }); }
      }
      for (i = 0; i < 8; i++) {
        var s = i < 4 ? -1 : 1, n = i % 4, x1 = s * (1.0 + n * .5), z = [1.3, .6, -.5, -1.2][n];
        arm([[s * (.35 + n * .4), -.9, z * .45], [x1 * 1.3, -2.3, z], [s * (2.0 + n * 1.25), -3.7 - (n % 2) * .6, z * 1.15], [s * (2.6 + n * 1.45), -4.4 + n * .22, z + .4], [s * (3.5 + n * 1.2), -3.4 + n * .2, z + 1.0]], .7 - n * .05, SKIN, DK);
      }
      solid(arms, ap);
      var SUMS = [["2+2 = 5", "7\u00d78 = 54"], ["\u22123\u00b2 = 9", "5 m = 5 cm"]];
      [-1, 1].forEach(function (s, j) {
        var e = [s * 5.2, .6, 2.0], path = [[s * 1.6, -1.0, .8], [s * 3.3, -2.0, 1.9], [s * 4.8, -1.1, 2.2], e];
        solid(arms, [{ g: tube(path, function (t) { return .5 * (1 - t) + .13; }, 40, 14), c: LT, c2: SKIN, y0: -2, y1: .6, tk: 1 }]);
        var paper = card(arms, 1.75, 1.3, 192, 144, function (g, w, h) { g.fillStyle = "#f6f2e4"; g.fillRect(0, 0, w, h); words(g, SUMS[j][0], w / 2, 48, 34, "#2a346a"); words(g, SUMS[j][1], w / 2, 100, 34, "#2a346a"); g.strokeStyle = "#e3243c"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(26, 22); g.lineTo(w - 26, h - 22); g.moveTo(w - 26, 22); g.lineTo(26, h - 22); g.stroke(); });
        var tmp = v3(0, 0, 0);
        tick(function (t) { waveAt(tmp, e[0], e[1], e[2], 1, t); paper.position.set(tmp.x, tmp.y + .45, tmp.z + .15); paper.rotation.z = -s * .18 + sin(t * 1.9 + s) * .2; paper.rotation.y = -s * .25; });
      });
      var leaves = [], LP = picture(96, 128, page("\u2717", 6, "#e3243c"));
      for (i = 0; i < 9; i++) leaves.push(plane(null, .66, .88, LP, { tint: 0xbcb8cc }));
      tick(function (t, dt, st) { leaves.forEach(function (m, j) { m.visible = j < 3 + st.ph * 2; var u = (t * (.05 + st.ph * .025) + j * .111) % 1; m.position.set((j % 2 ? 1 : -1) * (3.6 + (j % 4) * .8) + sin(t + j) * .4, -3.5 + u * 10, -1.6 + (j % 3) * .4); m.rotation.set(sin(t + j) * .6, t * .5 + j, sin(t * .8 + j) * .6); }); });
      ambient({ n: 70, from: around(5, 1.5, 1.5, 0, -3.2, -2.5), vel: drift(0, .2, 0, .5), life: 6, size: 2.6, color: 0x02030e, dark: true, op: .5, order: 1, sway: .5 });
      ambient({ n: 80, from: around(7, 5, 3, 0, -1, 0), vel: drift(0, 1.1, 0, .5), life: 6, size: .2, color: 0x8ad8ff, sway: .5, soft: .3, op: .65 });
      var squirt = ambient({ n: 80, from: around(.4, .3, .4, 0, -.9, 2.0), vel: function (i, r) { var a = r() * TAU; return [cos(a) * 2.6, sin(a) * 1.6 - .6, .6 + r()]; }, life: 2.2, size: 1.5, color: 0x04061c, dark: true, op: .75 }); from(3, squirt);
    };

    /* July: Sir Forget-a-Lot. A ghost knight in armour of old flashcards, who carries a great eraser. */
    BUILD.ghost = function () {
      var ST = 0xb4c8e0, DS = 0x46586e, GH = 0x5cf0d0, PL = 0xff5c7c, GD = 0xffd27a, CARD = 0xd4e2ee, TE = 0x17707a, i, r = rng(77);
      B.def = "steel"; B.colorMat = {}; B.colorMat[GD] = "gold"; B.colorMat[CARD] = "paper"; B.colorMat[PL] = "paper"; B.colorMat[0xffb0c0] = "paper"; B.colorMat[0x1a3c4a] = "cloth"; B.colorMat[0x020608] = "gloss"; B.colorMat[0x3a72d8] = "paper"; B.colorMat[0xff8aa4] = "wax"; B.colorMat[0xfff4dc] = "paper";
      function folds(g, n, amp) { var p = g.attributes.position, j; for (j = 0; j < p.count; j++) { var x = p.getX(j), y = p.getY(j), z = p.getZ(j), a = Math.atan2(z, x), k = 1 + amp * sin(a * n) * clamp((1.2 - y) / 4, 0, 1); p.setXYZ(j, x * k, y + (y < -3.4 ? sin(a * 7) * .7 : 0), z * k); } g.computeVertexNormals(); return g; }
      var body = group();
      var cloakG = function (sc) { return folds(lathe([[2.5, -5.1], [2.0, -4.0], [1.55, -2.6], [1.45, -1.2], [1.75, .2], [2.2, 1.2], [1.3, 1.9]], 64), 9, .2).scale(sc, 1, sc * .75); };
      holo(body, [{ g: cloakG(1.12), c: 0xffffff, fade: [-5.0, .4] }], GH, { base: .62, pow: 1.3, stripe: 1.6, swirl: 3, wave: .18, op: 1 });
      holo(body, [{ g: cloakG(.72), c: 0xffffff, fade: [-4.8, 1.5] }], 0x2a8ad0, { base: .7, pow: 1.1, op: 1 });
      var ap = [{ g: lathe([[.2, -2.4], [.7, -1.4], [1.1, -.4], [1.5, .6], [1.7, 1.4], [.9, 1.9]], 32), c: 0x1a3c4a, c2: 0x071418, y0: -2.4, y1: 1.6, s: [1, 1, .72] }, { g: torus(1.5, .14, 10, 44), c: GD, p: [0, -1.15, .2], r: [PI / 2, 0, 0], s: [1, .7, 1] }, { g: torus(1.05, .16, 10, 40), c: DS, p: [0, 1.85, .25], r: [PI / 2, 0, 0], s: [1, .8, 1] }];
      flash(ap, 3.3, 2.5, [0, .35, 1.05], [-.06, 0, 0], CARD, DS);
      for (i = -2; i <= 2; i++) flash(ap, .78, 1.3, [i * .72, -1.9 - abs(i) * .06, .95 - abs(i) * .2], [.1, i * .2, i * .1], i % 2 ? CARD : ST, DS);
      [-1, 1].forEach(function (s) {
        for (i = 0; i < 5; i++) flash(ap, 1.55, 1.05, [s * (2.05 + i * .24), 1.9 - i * .38, .45 - i * .12], [-.55, 0, -s * (.12 + i * .24)], i % 2 ? CARD : ST, DS);
        ap.push({ g: sph(.62), c: ST, p: [s * 2.0, 1.3, .2], s: [1.15, .8, 1] }, { g: cone(.26, 1.3, 8), c: ST, p: [s * 2.55, 2.7, .1], r: [0, 0, -s * .55] });
      });
      solid(body, ap);
      var front = card(body, 3.0, 2.2, 256, 188, function (g, w, h) { g.fillStyle = "#e8f4f4"; g.fillRect(0, 0, w, h); words(g, "Q:  _ _ _ _ _ _ ?", w / 2, 34, 22, "rgba(30,70,80,.75)"); g.shadowColor = "#20c8a8"; g.shadowBlur = 18; words(g, "?", w / 2, 108, 96, "#127a70", "900"); g.shadowBlur = 0; words(g, "A:  _ _ _ _ _ _", w / 2, 166, 22, "rgba(30,70,80,.4)"); }, { tint: 0xb8ccd2 });
      front.position.set(0, .34, 1.26); front.rotation.x = -.06;
      var head = group(body, 0, 3.25, .3);
      var hp = [{ g: lathe([[1.0, -1.15], [1.22, -.85], [1.28, .1], [1.14, .95], [.7, 1.45], [0, 1.62]], 48), c: ST, c2: DS, y0: -1.2, y1: 1.6 },
        { g: box(2.05, .48, .4), c: 0x020608, p: [0, .12, 1.1] }, { g: box(.34, 1.3, .4), c: 0x020608, p: [0, -.55, 1.12] },
        { g: torus(1.3, .09, 8, 48), c: GD, p: [0, .42, 0], r: [PI / 2, 0, 0] }, { g: cyl(.24, .24, .4, 10), c: GD, p: [0, 1.7, 0] }];
      for (i = -2; i <= 2; i++) if (i) hp.push({ g: box(.1, .5, .12), c: 0x020608, p: [i * .28, -.62, 1.17] });
      solid(head, hp);
      eye(head, -.55, .13, 1.3, .17, { s: [1.4, .9, .5], halo: 8 }); eye(head, .55, .13, 1.3, .17, { s: [1.4, .9, .5], halo: 8 });
      var plume = group(head), pl = []; for (i = 0; i < 6; i++) flash(pl, .62, .95, [i * .42 - .1, 2.2 + sin(i * .7 + .4) * .5 - i * .1, -.2 - i * .24], [0, 0, .25 - i * .36], i % 2 ? 0xffb0c0 : PL, 0x8a2440, .34); solid(plume, pl);
      tick(function (t, dt, st) { head.position.y = 3.25 + sin(t * 1.5) * .17; head.rotation.set(0, sin(t * .55) * .24, st.ph === 3 ? .1 : sin(t * .9) * .03); plume.rotation.z = sin(t * 2.2) * .05 - (st.ph >= 2 ? .15 : 0); });
      follow(head, 1, 0);
      var shield = group(null, -4.5, -.2, 1.3), shp = [];
      flash(shp, 2.5, 3.2, [0, 0, 0], [0, 0, 0], TE, ST); shp.push({ g: sph(.55), c: GH, p: [1.05, -.1, -.35], s: [1, 1, .6], e: .3, m: "gloss" }); solid(shield, shp);
      var sq = card(shield, 2.1, 2.75, 192, 250, function (g, w) { words(g, "photosynthesis", w / 2, 40, 24, "rgba(215,255,246,.95)"); g.fillStyle = "rgba(215,255,246,.6)"; g.fillRect(30, 62, w - 60, 3); words(g, "= light + CO\u2082 +", w / 2, 96, 22, "rgba(215,255,246,.55)"); words(g, "\u2026 ? \u2026", w / 2, 140, 30, "rgba(215,255,246,.3)"); g.shadowColor = "#5cffd8"; g.shadowBlur = 18; words(g, "?", w / 2, 200, 66, "#d8fff6", "900"); }, { add: true, depth: false, tint: 0xffffff }); sq.position.set(0, .05, .24);
      var sword = group(null, 4.5, -.6, 1.3);
      solid(sword, [{ g: extrude([[-.62, .55], [.62, .55], [.62, 2.3], [-.62, 2.3]], .55, .08), c: 0x3a72d8, c2: 0x1c3a86, y0: .5, y1: 2.3 }, { g: extrude([[-.62, 2.38], [.62, 2.38], [.62, 3.7], [.3, 4.35], [-.62, 3.6]], .55, .08), c: 0xff8aa4, c2: 0xd8506c, y0: 2.4, y1: 4.3, e: .08 }, { g: box(1.4, .12, .72), c: 0xfff4dc, p: [0, 2.34, 0], e: .2 },
        { g: box(1.8, .26, .5), c: GD, p: [0, .34, 0] }, { g: cyl(.15, .15, 1.1, 12), c: DS, p: [0, -.28, 0] }, { g: sph(.26), c: GD, p: [0, -.93, 0] }, { g: sph(.55), c: GH, p: [0, -.23, -.1], s: [1, .9, .9], e: .3, m: "gloss" }]);
      var el = card(sword, 1.15, .5, 160, 70, function (g) { words(g, "ERASE", 80, 36, 40, "#ffffff", "900"); }, { add: true, depth: false, tint: 0xffffff }); el.position.set(0, 1.45, .4);
      var edge = glow(sword, 0, 3.6, .2, 2.4, 0xff8aa4, .3);
      tick(function (t, dt, st) { shield.position.set(-4.5, -.2 + sin(t * 1.4) * .35, 1.3 + st.atk * .6); shield.rotation.set(0, .35 - st.atk * .3, .08 + sin(t) * .06); sword.position.set(4.5, -.6 + sin(t * 1.6 + 2) * .35 + st.atk * .5, 1.3 + st.atk * 2); sword.rotation.set(st.atk * 1.3, -.3, -.42 + sin(t * 1.2) * .09 + st.atk * .9); edge.material.opacity = .2 + .15 * st.ph; });
      follow(shield, .6, -1); follow(sword, .6, 1);
      var crumbs = particles({ n: 50, from: around(.5, .2, .2, 0, 4.0, 0), vel: drift(0, -1.2, 0, 1.2), life: 1.6, size: .2, color: 0xffa8bc }); sword.add(crumbs); B.ambients.push({ p: crumbs, op: 1 });
      var WORDS = ["E = mc\u00b2", "osmosis", "1066", "sin\u00b2 + cos\u00b2", "allele", "demand", "ionic bond", "\u222bx dx"], gone = [];
      for (i = 0; i < 8; i++) gone.push(plane(null, 1.25, .85, picture(160, 108, (function (w0) { return function (g, w, h) { g.fillStyle = "rgba(225,250,244,.92)"; g.fillRect(2, 2, w - 4, h - 4); words(g, w0, w / 2, h / 2, w0.length > 9 ? 22 : 28, "#135a52"); }; })(WORDS[i])), { tint: 0xb0dcd0, depth: false }));
      tick(function (t, dt, st) { gone.forEach(function (m, j) { var u = (t * (.075 + st.ph * .02) + j * .125) % 1, s = j % 2 ? 1 : -1; m.position.set(s * (2.2 + u * 4.6) + sin(t + j) * .3, -3.6 + u * 8.4, -1.6 + (j % 3) * .4); m.rotation.set(sin(t * .8 + j) * .4, s * u * 1.6, s * u * .7); m.material.opacity = .8 * sin(u * PI) * (1 - u * .5) * (1 - st.dead); }); });
      var cracks = group(head); holo(cracks, [{ g: tube([[.4, 1.5, .8], [.75, .95, 1.15], [.55, .5, 1.28], [.95, -.1, 1.15]], .055, 16, 4), c: 0xffffff, a: 1 }], 0x9affea, { base: 1, own: true }); from(2, cracks);
      var broke = group(); var br = []; for (i = 0; i < 9; i++) { var a = i / 9 * TAU; flash(br, .6, .8, [cos(a) * 4.0, -.5 + r() * 4.5, sin(a) * 2.6], [r() * 2, r() * 2, r() * 2], CARD, DS); }
      solid(broke, br); from(3, broke); tick(function (t) { broke.rotation.y = t * .5; });
      var fire = ambient({ n: 70, from: around(.85, .15, .2, 0, 3.55, 1.55), vel: drift(0, 1.7, .1, .7), life: .9, size: .5, color: 0xff8a3a, sway: .25 }); from(3, fire);
      ambient({ n: 130, from: around(3.2, .8, 2, 0, -4.6, 0), vel: drift(0, 1.0, 0, .5), life: 6, size: .24, color: 0x6affd8, sway: .9, op: .75 });
    };

    /* August: The Distraction Dragon. Wings of phone screens, a charger for a tail, your focus timer in its claws. */
    BUILD.dragon = function () {
      var SC = 0x22b088, DK = 0x0a4a44, BEL = 0xf4d868, HORN = 0xfff0c8, WING = 0x8a48d8, WD = 0x2a0c58, i, k;
      B.def = "scales"; B.colorMat = {}; B.colorMat[BEL] = "leather"; B.colorMat[HORN] = "gloss"; B.colorMat[0xfffdf0] = "gloss"; B.colorMat[WING] = "leather"; B.colorMat[0x141a30] = "gloss"; B.colorMat[0xe8ecf8] = "gloss"; B.colorMat[0xffc848] = "gold"; B.colorMat[0x8a1c3c] = "wax"; B.colorMat[0x2fc090] = "gloss"; B.colorMat[0x02100c] = "gloss";
      var body = group();
      var bp = [{ g: blob(2.15, .05, 1.5, 4, 48, 34), c: SC, c2: DK, y0: -4, y1: .2, p: [0, -2.0, -.1], s: [1.1, 1.2, .92] }];
      for (i = 0; i < 6; i++) { var y = -3.6 + i * .56, w = 1.25 - abs(i - 2.5) * .13; bp.push({ g: sph(1.0, 28, 14), c: BEL, c2: 0xc89a30, y0: y - .25, y1: y + .25, p: [0, y, 1.55 + sin((i + .5) / 6.5 * PI) * .52], s: [w, .26, .42] }); }
      [-1, 1].forEach(function (s) {
        bp.push({ g: blob(1.05, .05, 2, 9 + s), c: SC, c2: DK, y0: -5, y1: -2.5, p: [s * 2.0, -3.75, .5], s: [1, 1.15, 1.2] }, { g: sph(.6), c: SC, p: [s * 2.25, -4.75, 1.5], s: [1.25, .6, 1.5] });
        for (i = -1; i <= 1; i++) bp.push({ g: cone(.16, .65, 8), c: HORN, p: [s * 2.25 + i * .42, -4.87, 2.45], r: [PI / 2 + .2, 0, 0] });
      });
      solid(body, bp);
      var loot = group(body, 0, -1.75, 2.55);
      solid(loot, [{ g: extrude(rrect(2.5, 1.55, .26), .3, .06), c: 0x141a30 }]);
      var timer = card(loot, 2.3, 1.36, 256, 152, function (g, w, h) { g.fillStyle = "#06231c"; g.fillRect(0, 0, w, h); words(g, "FOCUS", w / 2, 30, 26, "#7affc8", "900"); words(g, "25:00", w / 2, 92, 74, "#c8ffe8", "900"); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 3; g.beginPath(); g.moveTo(196, 0); g.lineTo(170, 44); g.lineTo(196, 70); g.lineTo(160, 152); g.moveTo(170, 44); g.lineTo(120, 56); g.stroke(); }, { tint: 0xd0d8d4 }); timer.position.set(0, 0, .24);
      [-1, 1].forEach(function (s) { solid(body, [{ g: tube([[s * 1.6, -.9, 1.0], [s * 2.15, -1.7, 2.0], [s * 1.35, -2.05, 2.75]], [.48, .3], 18, 14), c: SC, c2: DK, y0: -2.2, y1: -.8 }]); var fg = [{ g: sph(.42), c: SC, p: [s * 1.45, -2.05, 2.7], s: [1, 1.2, .9] }]; for (i = -1; i <= 1; i++) fg.push({ g: cone(.13, .62, 8), c: HORN, p: [s * 1.1, -2.0 + i * .42, 2.98], r: [0, 0, s * 1.5] }); solid(body, fg); });
      tick(function (t) { loot.rotation.z = sin(t * 1.4) * .04; });
      var tail = group(), tp = [[0, -3.3, -.9], [-2.8, -4.4, -.6], [-5.0, -3.6, .2], [-5.6, -1.6, .5], [-4.7, -.4, .7]];
      var tg = tube(tp, function (t) { return .85 * (1 - t) + .16; }, 64, 14), tc = tg.userData.curve, ta = [{ g: tg, c: SC, c2: DK, y0: -5, y1: -.5, tk: 1 }];
      for (i = 2; i < 12; i++) { var tt = i / 12.5, q = tc.getPointAt(tt); ta.push({ g: cone(.17, .6, 4), c: WING, p: [q.x, q.y + .85 * (1 - tt) + .3, q.z], t: tt, e: .1, flat: true }); }
      solid(tail, ta);
      var plug = group(tail); solid(plug, [{ g: extrude(rrect(.95, .9, .2), .5, .07), c: 0xe8ecf8, p: [0, .45, 0] }, { g: box(.16, .6, .16), c: 0xffc848, p: [-.22, 1.2, 0], e: .5 }, { g: box(.16, .6, .16), c: 0xffc848, p: [.22, 1.2, 0], e: .5 }]); var tmp = v3(0, 0, 0);
      var zap = glow(plug, 0, 1.5, .2, 1.4, 0x8ad8ff, .6);
      tick(function (t, dt, st) { waveAt(tmp, -4.7, -.4, .7, 1, t); plug.position.copy(tmp); plug.rotation.z = -.55 + sin(t * 2) * .2; zap.material.opacity = (.35 + .4 * max(0, sin(t * 7))) * (1 - st.dead); });
      var shapeR = [[0, 0], [2.1, 2.7], [5.7, 3.7], [5.0, 2.0, 4.8, 3.0], [5.5, .5, 4.6, 1.5], [4.0, .7, 4.5, .9], [3.6, -.9, 3.6, .3], [2.2, -.2, 2.8, -.2], [1.2, -1.5, 1.8, -.4], [0, -.9, .8, -.4]];
      var PH = [["#ff5a78", "!"], ["#4aa8ff", "@"], ["#62e88c", "+1"], ["#ffc43a", "\u2665"], ["#b070ff", "\u25b6"], ["#ff8a3a", "9+"]].map(function (q) { return picture(80, 136, function (g, w, h) { g.fillStyle = "#0a0d1c"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c8d0ee"; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = q[0]; g.fillRect(10, 16, w - 20, h - 32); words(g, q[1], w / 2, h / 2, 38, "#fff", "900"); g.fillStyle = "#c8d0ee"; g.fillRect(26, 8, 28, 4); }); });
      [-1, 1].forEach(function (s) {
        var w = group(null, s * 1.35, .1, -1.0), sh = s > 0 ? shapeR : mirrorPts(shapeR), wp = [{ g: extrude(sh, .07), c: WING, c2: WD, y0: -1.2, y1: 3.4 }];
        [[[0, 0], [2.1, 2.7], [5.7, 3.7]], [[2.1, 2.7], [4.3, 1.8], [5.5, .5]], [[2.1, 2.7], [3.1, 1.0], [3.6, -.9]], [[2.1, 2.7], [1.7, .8], [1.2, -1.5]]].forEach(function (b, j) { wp.push({ g: tube(b.map(function (q) { return [s * q[0], q[1], .06]; }), j ? [.13, .03] : [.3, .05], 18, 10), c: 0x2fc090 }); });
        wp.push({ g: cone(.16, .8, 8), c: HORN, p: [s * 2.1, 3.1, .06], r: [0, 0, -s * .25] });
        solid(w, wp);
        [[1.15, .75, -.5], [2.55, 1.55, -.15], [3.6, 2.35, .2], [4.55, 2.55, .45], [2.55, .35, -.05], [3.85, 1.1, .25], [4.75, 1.3, .55], [1.75, -.35, -.4]].forEach(function (q, j) {
          var m = plane(w, .7, 1.14, PH[(j + (s > 0 ? 3 : 0)) % 6], { tint: 0xf0f0f0 }); m.position.set(s * q[0], q[1], .14 + j * .002); m.rotation.z = s * q[2];
          tick(function (t, dt, st) { var on = st.dead < .5 && (sin(t * (2 + st.ph) + j * 2.1 + s) > -.75); m.material.opacity = on ? 1 : .25; });
        });
        tick(function (t, dt, st) { var f = sin(t * (1.7 + st.ph * .5)) * (.2 + st.atk * .2); w.rotation.set(.06, -s * (f + .1), s * (f * .55 - st.atk * .2)); if (st.dead > .5) w.rotation.z = -s * .55; });
        follow(w, .3, s);
      });
      var np = [[0, -.9, .1], [-1.1, .4, .7], [-.7, 1.8, .7], [.35, 2.45, 1.1], [.55, 2.95, 1.7]];
      var ng = tube(np, function (t) { return 1.05 - t * .42; }, 56, 18), nc = ng.userData.curve, na = [{ g: ng, c: SC, c2: DK, y0: -1, y1: 3 }];
      for (i = 1; i < 8; i++) { var q2 = nc.getPointAt(i / 8), tn = nc.getTangentAt(i / 8), ox = -tn.y, oy = tn.x; if (ox > 0) { ox = -ox; oy = -oy; } var rad = 1.05 - i / 8 * .42; na.push({ g: cone(.22, .85, 4), c: WING, p: [q2.x + ox * rad, q2.y + oy * rad, q2.z - .1], r: [0, 0, Math.atan2(-ox, oy)], e: .15, flat: true }, { g: sph(rad * .62, 16, 10), c: BEL, p: [q2.x - ox * rad * .42, q2.y - oy * rad * .42, q2.z + rad * .52], s: [.9, .7, .8] }); }
      solid(body, na);
      var head = group(body, .62, 3.25, 2.0);
      var hp = [{ g: blob(1.05, .04, 2.4, 2, 40, 28), c: SC, c2: DK, y0: -.8, y1: .9, s: [1.12, .9, 1] }, { g: sph(.72), c: SC, p: [0, -.12, 1.05], s: [1.05, .72, 1.5] }, { g: sph(.3), c: SC, p: [0, .2, 1.95], s: [1.5, .7, 1] }];
      [-1, 1].forEach(function (s) {
        var frill = [[0, .5], [1.35, .85], [.85, .2], [1.45, -.15], [.8, -.25], [1.0, -.8], [0, -.5]];
        hp.push({ g: sph(.1, 10, 8), c: 0x02100c, p: [s * .26, .24, 2.2] }, { g: tube([[s * .5, .6, -.2], [s * 1.05, 1.45, -.8], [s * 1.25, 1.7, -1.75], [s * 1.0, 2.25, -2.2]], [.28, .015], 28, 12), c: HORN, c2: 0xb09060, y0: .6, y1: 2 },
          { g: extrude(s > 0 ? frill : mirrorPts(frill), .1, .02), c: WING, p: [s * .85, .05, -.45], r: [0, s * .45, 0], e: .1 }, { g: box(.75, .2, .34), c: DK, p: [s * .55, .66, .72], r: [0, s * .25, s * .34] });
        for (i = 0; i < 3; i++) hp.push({ g: cone(.085, .34, 6), c: 0xfffdf0, p: [s * (.52 - i * .1), -.55, 1.1 + i * .42], r: [PI, 0, 0], e: .2 });
      });
      solid(head, hp);
      eye(head, -.55, .36, .82, .27, { pupil: "slit", halo: 5.5, pz: .96 }); eye(head, .55, .36, .82, .27, { pupil: "slit", halo: 5.5, pz: .96 });
      var jaw = group(head, 0, -.5, .1), jp = [{ g: sph(.62), c: DK, p: [0, -.12, .95], s: [1.0, .38, 1.75] }, { g: sph(.5), c: 0x8a1c3c, p: [0, .02, .95], s: [.85, .2, 1.65], e: .18 }];
      [-1, 1].forEach(function (s) { for (i = 0; i < 2; i++) jp.push({ g: cone(.07, .3, 6), c: 0xfffdf0, p: [s * (.4 - i * .08), .18, 1.2 + i * .5], e: .2 }); });
      solid(jaw, jp);
      var fire = glow(head, 0, -.6, 1.7, 2.6, 0xff9a2a, .3);
      tick(function (t, dt, st) { head.position.set(.62 + sin(t * 1.1) * .18, 3.25 + sin(t * 1.5) * .13, 2.0 + st.atk * .9); head.rotation.set(.1 + sin(t * .9) * .07 - st.atk * .1, sin(t * .6) * .22, -.06); jaw.rotation.x = .14 + .09 * abs(sin(t * 1.7)) + (st.ph - 1) * .11 + st.atk * .55; fire.material.opacity = (st.atk + (st.ph === 3 ? .6 : st.ph === 2 ? .28 : .1)) * (1 - st.dead); });
      follow(head, 1, 0);
      var belly = glow(null, 0, -3.3, 2.6, 4.4, 0xffa020, .5); from(3, belly);
      [["!", "#ff4a6a"], ["+1", "#3a9cff"], [":)", "#3ad880"], ["\u2026", "#b070ff"], ["@", "#ffaa2a"], ["\u2665", "#ff4a9a"], ["99+", "#ff4a4a"], ["\u25b6", "#2ad8d8"]].forEach(function (q, j) {
        var sp = sprite(null, 1.25, 128, 104, function (g) { g.fillStyle = q[1]; g.beginPath(); g.moveTo(24, 6); g.arcTo(122, 6, 122, 80, 24); g.arcTo(122, 80, 6, 80, 24); g.arcTo(6, 80, 6, 6, 24); g.arcTo(6, 6, 122, 6, 24); g.fill(); g.beginPath(); g.moveTo(30, 76); g.lineTo(22, 102); g.lineTo(56, 76); g.fill(); words(g, q[0], 64, 44, 46, "#fff"); }, .95);
        tick(function (t, dt, st) { var a = t * (.24 + st.ph * .1) + j * TAU / 8, show = j < 2 + st.ph * 2 ? 1 : 0; sp.position.set(cos(a) * (6.2 + (j % 2) * .5), sin(a * 2 + j * 1.3) * 2.8 + .3, sin(a) * 2.6 - .8); sp.material.opacity = .9 * show * (1 - st.dead); var p = 1 + .16 * max(0, sin(t * 3 + j * 1.9)); sp.scale.set(1.1 * p, .89 * p, 1); });
      });
      ambient({ n: 100, from: around(5, .5, 2.5, 0, -4.9, 0), vel: drift(0, 1.4, 0, .9), life: 4.5, size: .18, color: 0xffb030, sway: .7 });
      var breath = ambient({ n: 70, from: around(.3, .2, .2, .7, 2.6, 4.0), vel: function (i, r) { return [(r() - .5) * 1.4, -.6 - r() * 1.2, 1.6 + r() * 2]; }, life: 1.2, size: .6, color: 0xff8a20 }); from(3, breath);
    };

    /* September: Queen Quadratica. Her gown is sewn from formula sheets, her crown is pencils. */
    BUILD.quadratica = function () {
      var VI = 0x7a3ad8, DV = 0x200c4a, ROSE = 0xff5cb0, GD = 0xffd060, SKIN = 0xffdcee, CY = 0x66e8ff, i, k;
      B.def = "cloth"; B.colorMat = {}; B.colorMat[GD] = "gold"; B.colorMat[SKIN] = "satin"; B.colorMat[0xe8bcd8] = "satin"; B.colorMat[CY] = "ice"; B.colorMat[0x2a0630] = "gloss";
      var body = group(null, 0, -.1, 0);
      function gownR(u) { return .5 + 3.15 * Math.sqrt(u); }
      var prof = []; for (i = 24; i >= 0; i--) prof.push([gownR(i / 24), -i / 24 * 4.9]);
      var gp = [{ g: lathe(prof, 72), c: VI, c2: DV, y0: -4.9, y1: -.2 }, { g: torus(gownR(1), .14, 10, 96), c: GD, p: [0, -4.9, 0], r: [PI / 2, 0, 0], e: .2 }];
      for (i = 0; i < 12; i++) { var a = i / 12 * TAU + .13, pts = []; for (k = 0; k <= 10; k++) { var u = k / 10, rr = gownR(u * u) + .05; pts.push([sin(a) * rr, -u * u * 4.9, cos(a) * rr]); } gp.push({ g: tube(pts, .05, 40, 6), c: GD, e: .3 }); }
      var gown = group(body); solid(gown, gp);
      var FS = [["x = (\u2212b\u00b1\u221a\u0394)/2a", "\u0394 = b\u00b2 \u2212 4ac"], ["(a+b)\u00b2", "a\u00b2 + 2ab + b\u00b2"], ["dy/dx = nx\u207f\u207b\u00b9", "show each step"], ["sin\u00b2\u03b8 + cos\u00b2\u03b8", "= 1"], ["y = mx + c", "gradient m"], ["A = \u03c0r\u00b2", "C = 2\u03c0r"]];
      var ft = FS.map(function (q) { return picture(200, 168, formula(q[0], q[1])); });
      [[.42, 8, 1.35, 1.2], [.8, 11, 1.7, 1.45]].forEach(function (row, ri) {
        var u = row[0], n = row[1], rr = gownR(u) + .13, slope = Math.atan2(3.15 * .5 / Math.sqrt(u), 4.9);
        for (i = 0; i < n; i++) { var a = i / n * TAU + ri * .3, m = plane(gown, row[2], row[3], ft[(i + ri * 3) % 6], { tint: 0xc4b0e0 }); m.position.set(sin(a) * rr, -u * 4.9, cos(a) * rr); m.rotation.order = "YXZ"; m.rotation.set(-slope, a, (i % 2 ? .07 : -.07)); }
      });
      solid(body, [{ g: lathe([[.55, 0], [.62, .4], [1.05, 1.15], [.92, 1.6], [.36, 1.95]], 40), c: ROSE, c2: 0x8a1a6a, y0: 0, y1: 1.7 }, { g: torus(.62, .13, 10, 44), c: GD, p: [0, .05, 0], r: [PI / 2, 0, 0] }, { g: ico(.26, 0), c: CY, p: [0, .08, .7], e: .6, flat: true },
        { g: cyl(.18, .24, .65, 16), c: SKIN, p: [0, 2.15, 0] }, { g: torus(.34, .08, 10, 30), c: GD, p: [0, 1.92, 0], r: [PI / 2, 0, 0] }, { g: ico(.17, 0), c: CY, p: [0, 1.45, 1.0], e: .6, flat: true }]);
      var cl = [], edge = []; for (i = -12; i <= 12; i++) { var x = i / 12 * 3.0; cl.push([x, x * x * .36]); edge.push([x, x * x * .36 + .02, 0]); }
      cl.push([0, -.7]);
      solid(body, [{ g: extrude(cl, .14, .03), c: 0x5a1a9a, c2: ROSE, y0: 1.4, y1: 4.7, p: [0, 1.5, -.75] }, { g: tube(edge, .11, 70, 10), c: GD, p: [0, 1.5, -.68], e: .25 }]);
      var head = group(body, 0, 3.0, .1);
      var hp = [{ g: ico(.82, 2), c: 0xe8bcd8, c2: 0xb070a8, y0: -.9, y1: .8, s: [.88, 1.06, .86] }, { g: extrude([[-.3, .02], [.26, .2], [.18, -.16]], .05), c: 0x2a0630, p: [-.3, .07, .68] }, { g: extrude([[.3, .02], [-.18, -.16], [-.26, .2]], .05), c: 0x2a0630, p: [.3, .07, .68] }, { g: box(.34, .08, .06), c: 0xb02470, p: [0, -.42, .7], e: .2 }];
      [-1, 1].forEach(function (s) {
        var hair = [[0, .75], [s * 1.25, .35, s * 1.05, .95], [s * 1.35, -1.5, s * 1.75, -.55], [s * .75, -.85, s * .95, -1.0], [s * .55, .1, s * .45, -.5], [0, .75, s * .55, .55]];
        hp.push({ g: extrude(hair, .5, .14), c: ROSE, c2: 0x7a1468, y0: -1.5, y1: .9, p: [s * .12, .05, -.25], m: "gloss" }, { g: ico(.13, 0), c: GD, p: [s * .82, -.5, .2], e: .5, flat: true });
      });
      for (i = -3; i <= 3; i++) { var an = i * .24; pencil(hp, [sin(an) * .62, .55 + cos(an) * .12, .1 - abs(i) * .07], [sin(an) * (2.05 - abs(i) * .12), .55 + cos(an) * (1.85 - abs(i) * .17), .1 - abs(i) * .1], .12, i % 2 ? ROSE : GD); }
      hp.push({ g: torus(.74, .14, 10, 44), c: GD, p: [0, .78, -.04], r: [PI / 2 - .15, 0, 0] });
      solid(head, hp);
      eye(head, -.3, .06, .72, .13, { geo: extrude([[-.18, .02], [.16, .11], [.11, -.08]], .08), halo: 6, haloOp: .6 }); eye(head, .3, .06, .72, .13, { geo: extrude([[.18, .02], [-.11, -.08], [-.16, .11]], .08), halo: 6, haloOp: .6 });
      tick(function (t, dt, st) { head.position.y = 3.0 + sin(t * 1.4) * .08; head.rotation.set(0, sin(t * .6) * .16, sin(t * .8) * .03); body.rotation.y = sin(t * .45) * .12; gown.rotation.y = t * .1 * (1 - st.dead); });
      follow(head, 1, 0);
      [-1, 1].forEach(function (s) { solid(body, [{ g: tube([[s * .78, 1.5, .1], [s * 1.9, .75, .5], [s * 3.1, 1.0, 1.0]], [.24, .1], 20, 14), c: SKIN }, { g: sph(.22), c: SKIN, p: [s * 3.1, 1.0, 1.0] }, { g: torus(.3, .12, 10, 24), c: ROSE, p: [s * .95, 1.45, .12], r: [0, PI / 2, s * .6] }]); });
      var comp = group(body, 3.25, 2.4, 1.1), legL = group(comp), legR = group(comp);
      solid(comp, [{ g: torus(.3, .11, 10, 30), c: GD }, { g: cyl(.1, .1, .8, 10), c: GD, p: [0, .55, 0] }]);
      solid(legL, [{ g: cyl(.12, .09, 4.2, 12), c: GD, p: [0, -2.1, 0] }, { g: cone(.09, .5, 10), c: 0xffffff, p: [0, -4.45, 0], r: [PI, 0, 0], e: .3, m: "steel" }]);
      var rp = [{ g: cyl(.12, .12, 2.6, 12), c: GD, p: [0, -1.3, 0] }]; pencil(rp, [0, -2.55, 0], [0, -4.5, 0], .17, ROSE); solid(legR, rp);
      glow(comp, 0, 0, .2, 1.8, 0xffd060, .5);
      tick(function (t, dt, st) { var sp = .2 + .09 * sin(t * 1.8) + (st.ph - 1) * .06; legL.rotation.z = -sp; legR.rotation.z = sp; comp.rotation.set(-st.atk * 1.0, 0, -.12 + sin(t * 1.2) * .08 + st.atk * .5); comp.position.y = 2.4 + sin(t * 1.4 + 1) * .15; });
      follow(comp, .5, 1);
      var sq = group(body, -3.3, 1.1, 1.2);
      holo(sq, [{ g: extrude([[0, 2.2], [0, -.6], [-2.2, -.6]], .16, .03, [[[-.45, .9], [-.45, -.15], [-1.3, -.15]]]), c: 0xffffff, a: 1 }], CY, { base: .42, pow: 1.4, own: false });
      var sp2 = [{ g: tube([[0, 2.2, 0], [0, -.6, 0]], .07, 8, 8), c: CY, e: .8 }, { g: tube([[0, -.6, 0], [-2.2, -.6, 0]], .07, 8, 8), c: CY, e: .8 }, { g: tube([[-2.2, -.6, 0], [0, 2.2, 0]], .07, 8, 8), c: CY, e: .8 }]; for (i = 0; i < 7; i++) sp2.push({ g: box(i % 2 ? .12 : .2, .03, .03), c: CY, p: [-(i % 2 ? .06 : .1), -.2 + i * .3, .1], e: 1 }); solid(sq, sp2);
      tick(function (t) { sq.rotation.set(0, .35 + sin(t * 1.1) * .15, .06 + sin(t * 1.4) * .08); sq.position.y = 1.1 + sin(t * 1.3 + 2.5) * .18; });
      var curves = group(), cp = []; [[.11, -5.4, 0xff8ed4], [-.17, 5.6, 0x66e8ff], [.3, -3.2, 0xffd060]].forEach(function (q) { var pts = [], j, w = q[0] > 0 ? (q[0] > .2 ? 5.4 : 8) : 6.6; for (j = -12; j <= 12; j++) { var x = j / 12 * w; pts.push([x, q[0] * x * x + q[1], -3.4]); } cp.push({ g: tube(pts, function (t) { return .02 + .05 * sin(t * PI); }, 70, 6), c: q[2], e: .8 }); });
      solid(curves, cp); tick(function (t) { curves.rotation.y = sin(t * .3) * .2; curves.position.y = sin(t * .5) * .2; });
      var roots = group(); [-1, 1].forEach(function (s) { glow(roots, s * 3.9, -4.7, 1.4, 2.2, 0xff3a5a, .7); var gk = sprite(roots, 1.3, 64, 80, function (g) { g.shadowColor = "#ff3a5a"; g.shadowBlur = 14; words(g, s < 0 ? "\u03b1" : "\u03b2", 32, 40, 60, "#ffe0e6", "italic 800"); }); gk.position.set(s * 3.9, -4.7, 1.6); }); from(2, roots);
      var miss = group(), MT = picture(160, 72, function (g, w, h) { g.strokeStyle = "#ff3a5a"; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8); words(g, "M0", w / 2, h / 2 + 2, 44, "#ff5a74", "900"); }), stamps = []; for (i = 0; i < 6; i++) stamps.push(plane(miss, 1.2, .54, MT, { tint: 0xffffff, depth: false })); from(3, miss);
      tick(function (t) { stamps.forEach(function (m, j) { var a = t * .5 + j * TAU / 6; m.position.set(cos(a) * 5.4, sin(a * 2 + j) * 3, sin(a) * 2); m.rotation.z = sin(t + j) * .4; }); });
      ["x\u00b2", "\u00b1", "\u221a", "\u03c0", "[M1]", "=0"].forEach(function (txt, j) { var s = sprite(null, txt.length > 3 ? 1.6 : 1.1, 192, 80, function (g) { g.shadowColor = "#ff60c0"; g.shadowBlur = 14; words(g, txt, 96, 40, 46, "#ffd8f0", "italic 700"); }, .7); tick(function (t, dt, st) { var u = (t * .06 + j / 6) % 1; s.position.set((j % 2 ? 1 : -1) * (4.4 + (j % 3) * 1.0), -4.5 + u * 10, -1.5 + (j % 3)); s.material.opacity = .7 * sin(u * PI) * (1 - st.dead); }); });
      ambient({ n: 110, from: around(4.5, .4, 4, 0, -5, 0), vel: drift(0, 1.1, 0, .5), life: 6, size: .17, color: 0xff9ae0, sway: .7 });
    };

    /* October: The Shortcut Bot. A friendly-looking homework machine: it prints finished answers and understands
       none of them. White shell, red and blue buttons, a screen face that always says COPY. (Server: "spider".) */
    BUILD.spider = function () {
      var SHELL = 0xe8ecf4, SHADE = 0x9aa8c4, DARK = 0x1c2436, RED = 0xe0344a, BLU = 0x2a6ac8, GRN = 0x2ac080, SCR = 0x061224, i, r = rng(1010);
      B.def = "steel"; B.colorMat = {}; B.colorMat[SHELL] = "steel"; B.colorMat[SHADE] = "steel"; B.colorMat[RED] = "gloss"; B.colorMat[BLU] = "gloss"; B.colorMat[GRN] = "gloss"; B.colorMat[DARK] = "gloss"; B.colorMat[0x8a94ac] = "steel";
      var body = group();
      /* the body: a rounded white answer machine with a panel of colourful buttons */
      solid(body, [
        { g: extrude(rrect(4.6, 4.4, .9), 2.6, .3), c: SHELL, c2: SHADE, y0: -2.2, y1: 2.2, p: [0, -.4, 0] },
        { g: extrude(rrect(3.9, 1.1, .3), .3, .06), c: DARK, p: [0, -2.3, 1.42] },
        { g: torus(.28, .09, 8, 24), c: RED, p: [-1.5, -2.3, 1.56], e: .3 }, { g: torus(.28, .09, 8, 24), c: BLU, p: [-0.5, -2.3, 1.56], e: .3 },
        { g: torus(.28, .09, 8, 24), c: GRN, p: [0.5, -2.3, 1.56], e: .3 }, { g: torus(.28, .09, 8, 24), c: 0xffc850, p: [1.5, -2.3, 1.56], e: .3 },
        { g: box(4.9, .5, 2.9), c: SHADE, p: [0, -2.75, 0], flat: true }]);
      /* the screen face: it always offers the answer */
      var scr = card(body, 3.8, 2.6, 320, 220, function (g, w, h) { }, { tint: 0xffffff });
      scr.position.set(0, .35, 1.55);
      var lastShown = -1;
      tick(function (t, dt, st) {
        var mood = st.dead > .5 ? 3 : st.ph >= 3 ? 2 : st.ph === 2 ? 1 : 0;
        if (mood === lastShown) return; lastShown = mood;
        var c = scr.userData.tex.image, g = c.getContext("2d");
        g.fillStyle = "#061224"; g.fillRect(0, 0, 320, 220);
        g.strokeStyle = "#3a5a9a"; g.lineWidth = 6; g.strokeRect(8, 8, 304, 204);
        if (mood === 0) { words(g, "HOMEWORK?", 160, 60, 34, "#8ab8ff", "800"); g.shadowColor = "#2affc0"; g.shadowBlur = 16; words(g, "COPY [Y/n]", 160, 130, 44, "#2affc0", "900"); g.shadowBlur = 0; }
        else if (mood === 1) { words(g, "ANSWERS", 160, 60, 36, "#ffb020", "800"); g.shadowColor = "#ffb020"; g.shadowBlur = 16; words(g, "READY", 160, 130, 48, "#ffb020", "900"); g.shadowBlur = 0; }
        else if (mood === 2) { g.shadowColor = "#ff3020"; g.shadowBlur = 18; words(g, "LEARNING", 160, 60, 36, "#ff5040", "900"); words(g, "NOT FOUND", 160, 130, 44, "#ff5040", "900"); g.shadowBlur = 0; }
        else { g.fillStyle = "#0a0a12"; g.fillRect(8, 8, 304, 204); words(g, "…", 160, 110, 60, "#3a5a9a", "900"); }
        scr.userData.tex.needsUpdate = true;
      });
      /* eyes on stalks: two LEDs */
      [-1, 1].forEach(function (s) {
        solid(body, [{ g: cyl(.07, .07, .9, 8), c: SHADE, p: [s * .8, 2.2, .4] }]);
        var e = eye(body, s * .8, 2.68, .42, .3, { halo: 6 });
        tick(function (t, dt, st) { e.position.y = 2.68 + sin(t * 1.5 + s) * .06; });
      });
      /* arms: printer arms that feed out answer slips */
      [-1, 1].forEach(function (s) {
        var arm = group(body, s * 2.6, -.6, .3);
        solid(arm, [{ g: tube([[0, 0, 0], [s * .7, -.9, .3], [s * .6, -1.9, .7]], [.3, .22], 14, 12), c: SHADE }, { g: sph(.34), c: SHELL, p: [s * .6, -1.9, .7] },
          { g: box(.5, .7, .5), c: s > 0 ? RED : BLU, p: [s * .55, -2.35, .9], e: .14, flat: true, m: "gloss" }]);
        tick(function (t, dt, st) { arm.rotation.z = s * (sin(t * 1.4 + s) * .07 + st.atk * .8); arm.rotation.x = -st.atk * .9; });
        follow(arm, .5, s);
      });
      /* the answer slip it feeds out, forever */
      var slip = card(body, .9, 1.5, 96, 160, function (g, w, h) {
        g.fillStyle = "#f8f8f2"; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 6; i++) { g.fillStyle = "#9aa4c0"; g.fillRect(12, 16 + i * 22, w - 30, 4); }
        words(g, "A+", 48, 140, 26, "#e11d3c", "900");
      }, { tint: 0xffffff });
      slip.position.set(0, -2.2, 1.5);
      var slipY = 0;
      tick(function (t, dt, st) { slipY = st.still ? .3 : (t * .5) % 1; slip.position.y = -2.2 - slipY * 1.6; slip.material.opacity = (1 - slipY) * (1 - st.dead); });
      /* wheels */
      [-1.4, 0, 1.4].forEach(function (x) {
        var w = group(body, x, -3.1, .6);
        solid(w, [{ g: cyl(.62, .62, .5, 20), c: DARK, r: [PI / 2, 0, 0] }, { g: cyl(.3, .3, .56, 12), c: SHADE, r: [PI / 2, 0, 0] }]);
        tick(function (t, dt, st) { w.rotation.z += dt * (1 + st.ph) * (st.dead ? 0 : .6); });
      });
      /* antenna with a red light: it blinks faster as it gets angrier */
      solid(body, [{ g: cyl(.06, .06, 1.4, 8), c: SHADE, p: [0, 2.6, -.6] }]);
      var tip = glow(body, 0, 3.4, -.6, 2.4, 0xff4040, .8);
      solid(body, [{ g: sph(.18), c: RED, p: [0, 3.4, -.6], e: .3 }]);
      tick(function (t, dt, st) { var on = st.still || sin(t * (2 + st.ph * 4)) > 0; tip.material.opacity = (on ? .8 : .1) * (1 - st.dead); });
      /* the paper tray of stolen homework on its back */
      var tray = group(body, 0, .4, -1.6), tp = [];
      for (i = 0; i < 4; i++) tp.push({ g: slab(2.4 - i * .1, 1.5, .08, .14), c: 0xf8f8f2, c2: 0xd8dcea, y0: 0, y1: 1.5, p: [(r() - .5) * .3, .2 + i * .5, -i * .12], r: [-.2 - i * .06, (r() - .5) * .3, 0], flat: true });
      solid(tray, tp); from(2, tray);
      ambient({ n: 120, from: around(5, 4, 3), vel: drift(0, -.6, 0, .6), life: 5, size: .14, color: 0x8ab8ff, sway: .4 });
    };

    /* November: The Cramosaurus. A beast of stacked textbooks, on fire with everything left for later. */
    BUILD.magmar = function () {
      var COL = [0xc8344e, 0x2a6ac8, 0x1f9a6a, 0x8a3ac0, 0xd8862a], LV = 0xff6a10, HOT = 0xffd050, i, k, r = rng(111);
      B.def = "leather"; B.colorMat = {}; B.colorMat[HOT] = "satin"; B.colorMat[0xfffbe8] = "gloss"; B.colorMat[0xfff0d0] = "gloss"; B.colorMat[0xf2f2f8] = "gloss"; B.colorMat[0x12040a] = "gloss";
      var beast = group(null, -.4, 0, 0); beast.rotation.y = .5;
      var bp = [];
      [[3.0, .72, 2.5, -2.85], [3.8, .78, 3.0, -2.05], [4.1, .74, 3.2, -1.24], [3.8, .7, 3.0, -.46], [3.2, .66, 2.6, .28]].forEach(function (q, j) {
        book(bp, q[0], q[1], q[2], [(r() - .5) * .35, q[3], 0], [0, (r() - .5) * .45, (r() - .5) * .07], COL[j % 5]);
        bp.push({ g: box(q[0] * .7, .2, q[2] * .72), c: j % 2 ? HOT : LV, p: [0, q[3] + q[1] * .55, 0], e: 1 });
      });
      [-1, 1].forEach(function (s) {
        for (i = 0; i < 3; i++) book(bp, 1.55 - i * .1, .5, 1.6, [s * (1.75 + i * .03), -3.45 - i * .55, .25], [0, (r() - .5) * .6, 0], COL[(i + 2 + (s > 0 ? 1 : 0)) % 5]);
        book(bp, 1.9, .5, 2.3, [s * 1.85, -5.05, .75], [0, s * .12, 0], COL[s > 0 ? 3 : 1]);
        for (k = -1; k <= 1; k++) bp.push({ g: cone(.16, .75, 8), c: 0xfff0d0, p: [s * 1.85 + k * .5, -5.15, 2.05], r: [PI / 2 + .15, 0, 0], e: .12 });
      });
      for (i = 0; i < 3; i++) { book(bp, 2.2 - i * .18, .52, 1.9 - i * .1, [0, .85 + i * .6, .35 + i * .42], [-.42, (r() - .5) * .3, 0], COL[(i + 1) % 5]); bp.push({ g: box(1.4, .14, 1.2), c: LV, p: [0, 1.13 + i * .6, .55 + i * .42], r: [-.42, 0, 0], e: 1 }); }
      solid(beast, bp);
      var plates = [], OP = picture(128, 160, page("", 8, null, "#fff0cc"));
      [[0, 1.75, -1.15, 1.2], [0, .6, -1.75, 1.35], [0, -.7, -2.0, 1.25], [0, -2.0, -2.0, 1.0]].forEach(function (q) {
        var g = group(beast, q[0], q[1], q[2]), L = plane(g, q[3], q[3] * 1.35, OP, { tint: 0xc0b088 }), R2 = plane(g, q[3], q[3] * 1.35, OP, { tint: 0xc0b088 });
        L.position.set(-q[3] * .42, q[3] * .5, 0); L.rotation.set(0, .5, .42); R2.position.set(q[3] * .42, q[3] * .5, 0); R2.rotation.set(0, -.5, -.42);
        solid(g, [{ g: box(.16, q[3] * 1.5, .16), c: COL[0], p: [0, q[3] * .45, -.1], e: .1 }]); plates.push(g);
      });
      var tail = group(beast, 0, -3.2, -1.3), tp = [];
      for (i = 0; i < 9; i++) { var u = i / 8, x = -u * 3.9, y = -1.5 * sin(u * PI * .75) + u * u * 2.0, z = -u * .8 + sin(u * 3) * .4, s0 = 2.05 - u * 1.25; book(tp, s0, s0 * .42, s0 * .95, [x - .5, y, z], [0, u * 1.2, -u * .5 + (r() - .5) * .25], COL[i % 5]); if (i % 2 === 0 && i < 8) tp.push({ g: cone(.16 + (1 - u) * .1, .8 - u * .3, 4), c: HOT, p: [x - .5, y + s0 * .38, z], e: .9, flat: true }); }
      solid(tail, tp); glow(tail, -4.5, 2.0, -.7, 2.2, LV, .8);
      tick(function (t, dt, st) { tail.rotation.y = sin(t * 1.6) * .2 * (1 - st.dead); tail.rotation.z = sin(t * 1.1) * .06 + st.atk * .2; });
      follow(tail, .5, 1);
      [-1, 1].forEach(function (s) {
        var arm = group(beast, s * 1.9, -.55, 1.1), ap = [];
        book(ap, 1.3, .42, .8, [s * .5, -.3, .35], [0, -s * .5, -s * .55], COL[s > 0 ? 4 : 2]); book(ap, 1.0, .36, .65, [s * .95, -.85, 1.0], [.3, -s * .8, -s * .2], COL[s > 0 ? 0 : 3]);
        for (k = -1; k <= 1; k++) ap.push({ g: cone(.1, .48, 8), c: 0xfff0d0, p: [s * .95 + k * .26, -1.05, 1.55], r: [PI / 2 + .5, 0, 0], e: .12 });
        if (s > 0) ap.push({ g: cyl(.46, .4, .85, 28), c: 0xf2f2f8, p: [s * .95, -.55, 1.35] }, { g: torus(.28, .09, 10, 24), c: 0xf2f2f8, p: [s * .95 + .52, -.55, 1.35] }, { g: cyl(.4, .4, .04, 28), c: 0x3a1c0c, p: [s * .95, -.11, 1.35] });
        solid(arm, ap);
        tick(function (t, dt, st) { arm.rotation.x = -st.atk * .9 + sin(t * 1.8 + s) * .07; arm.rotation.z = s * (st.atk * .4 + sin(t * 1.3 + s) * .05); });
      });
      var head = group(beast, 0, 2.95, 1.75), upper = group(head, 0, 0, -.7), lower = group(head, 0, -.35, -.7);
      var up = []; book(up, 2.75, .85, 3.1, [0, .25, 1.35], [0, 0, 0], COL[0]); book(up, 2.1, .6, 1.8, [0, .93, .55], [0, .12, 0], COL[1]);
      [-1, 1].forEach(function (s) { up.push({ g: box(.9, .34, .55), c: 0x2a0a10, p: [s * .72, 1.35, 1.55], r: [0, s * .2, s * .38], flat: true }, { g: sph(.42), c: 0x12040a, p: [s * .68, .92, 1.75], s: [1, .85, .8] }, { g: cone(.2, .9, 8), c: HOT, p: [s * 1.1, 1.55, .25], r: [-.55, 0, -s * .5], e: .9 }, { g: sph(.13, 10, 8), c: 0x1a0604, p: [s * .45, .5, 2.92] });
        for (i = 0; i < 4; i++) up.push({ g: cone(.13, .48 - (i % 2) * .12, 6), c: 0xfffbe8, p: [s * 1.16, -.38, 1.0 + i * .5], r: [PI, 0, 0], e: .14 }); });
      for (i = -2; i <= 2; i++) up.push({ g: cone(.13, .42 + (i % 2 ? .12 : 0), 6), c: 0xfffbe8, p: [i * .46, -.36, 2.82], r: [PI, 0, 0], e: .14 });
      up.push({ g: box(2.3, .08, 2.7), c: LV, p: [0, -.17, 1.35], e: .9 });
      solid(upper, up);
      var lp = []; book(lp, 2.45, .55, 2.75, [0, -.28, 1.2], [0, 0, 0], COL[0]);
      for (i = -2; i <= 2; i++) lp.push({ g: cone(.12, .4, 6), c: 0xfffbe8, p: [i * .44, .14, 2.45], e: .14 });
      [-1, 1].forEach(function (s) { for (i = 0; i < 3; i++) lp.push({ g: cone(.12, .36, 6), c: 0xfffbe8, p: [s * 1.05, .12, .9 + i * .55], e: .14 }); });
      lp.push({ g: box(1.9, .1, 2.2), c: HOT, p: [0, .02, 1.15], e: 1 });
      solid(lower, lp);
      eye(upper, -.68, .92, 2.14, .25, { pupil: "slit", halo: 5.5, pz: .96 }); eye(upper, .68, .92, 2.14, .25, { pupil: "slit", halo: 5.5, pz: .96 });
      var fire = glow(head, 0, -.35, 1.7, 3.6, LV, .6);
      tick(function (t, dt, st) { var open = .1 + max(0, sin(t * (1.4 + st.ph * .5))) * .16 + (st.ph - 1) * .07 + st.atk * .5; upper.rotation.x = -open * .55; lower.rotation.x = open; head.position.y = 2.95 + sin(t * 1.5) * .14; head.rotation.set(0, sin(t * .7) * .22 - .1, sin(t * .5) * .05); fire.material.opacity = (.35 + st.ph * .14 + st.atk * .5) * (1 - st.dead); plates.forEach(function (g, j) { g.rotation.x = sin(t * 2.2 - j * .7) * .07; g.scale.setScalar(1 + (st.ph - 1) * .1); }); });
      follow(head, 1, 0);
      var breath = particles({ n: 70, seed: 5, from: around(.6, .15, .3, 0, -.1, 2.0), vel: function (i, rn) { return [(rn() - .5) * 1.6, -.2 + rn() * .9, .8 + rn() * 1.8]; }, life: 1.6, size: .34, color: 0xff8a20 }); head.add(breath); B.ambients.push({ p: breath, op: 1 });
      function spray(n, sp, size, color, life) { var p = particles({ n: n, seed: n, from: around(1.4, .6, 1.0, 0, -.6, 0), vel: function (i, rn) { var a = rn() * TAU, h = rn() * sp; return [cos(a) * h, sp * (.6 + rn()), sin(a) * h * .6]; }, life: life, size: size, color: color, grav: [0, -sp * .7, 0] }); beast.add(p); B.ambients.push({ p: p, op: 1 }); return p; }
      from(2, spray(60, 3.2, .3, HOT, 2.4)); from(3, spray(90, 4.4, .46, 0xff3a08, 2.6));
      ambient({ n: 22, from: around(1.2, .3, 1, 0, 2.4, -1.6), vel: drift(-.5, 1.0, -.3, .5), life: 6, size: 2.8, color: 0x241820, dark: true, op: .5, sway: .9, order: 2 });
      ambient({ n: 110, from: around(7, .6, 3.5, 0, -5.0, 0), vel: drift(0, 1.3, 0, .7), life: 5.5, size: .17, color: 0xff8a20, sway: .8 });
    };

    /* December: The Final Examiner. */
    BUILD.examiner = function () {
      var RB = 0x392a92, RL = 0x6a54d8, DK = 0x0c0826, GD = 0xffc648, PEN = 0xe42442, i, k;
      B.def = "cloth"; B.colorMat = {}; B.colorMat[GD] = "gold"; B.colorMat[PEN] = "gloss"; B.colorMat[0x03020a] = "satin"; B.colorMat[0x8a1630] = "leather"; B.colorMat[0xfff4dc] = "paper"; B.colorMat[0xf2ecde] = "steel"; B.colorMat[0xff5068] = "gloss"; B.colorMat[0x140c30] = "leather";
      function folds(g, n, amp) { var p = g.attributes.position, j; for (j = 0; j < p.count; j++) { var x = p.getX(j), y = p.getY(j), z = p.getZ(j), a = Math.atan2(x, z), w = 1 + amp * sin(a * n) * clamp((1.8 - y) / 5, .1, 1); p.setXYZ(j, x * w, y + (y < -4.5 ? abs(sin(a * 8)) * .5 : 0), z * w); } g.computeVertexNormals(); return g; }
      var body = group();
      var rp = [{ g: folds(lathe([[3.7, -5.1], [3.0, -3.7], [2.35, -2.1], [1.85, -.4], [1.9, .9], [2.25, 1.6], [1.55, 2.2], [.55, 2.5]], 96), 11, .13), c: RL, c2: DK, y0: -5, y1: 2.2, s: [1, 1, .74] }];
      [-1, 1].forEach(function (s) {
        rp.push({ g: tube([[s * .42, 1.9, 1.2], [s * .62, .6, 1.55], [s * .75, -1.6, 1.62], [s * 1.0, -3.4, 2.25], [s * 1.25, -4.9, 2.85]], [.16, .2], 30, 6), c: GD, e: .35 },
          { g: blob(.95, .06, 2, 3 + s), c: RL, c2: RB, y0: 1, y1: 2.4, p: [s * 1.95, 1.55, .1], s: [1.25, .8, 1] }, { g: torus(.92, .1, 6, 32), c: GD, p: [s * 2.05, 1.2, .1], r: [PI / 2, -s * .35, 0], order: "ZXY", e: .25 });
      });
      rp.push({ g: cyl(.62, .62, .14, 32), c: GD, p: [0, .72, 1.72], r: [PI / 2, 0, 0], e: .4 }, { g: torus(.62, .08, 8, 32), c: GD, p: [0, .72, 1.8], e: .5 });
      solid(body, rp);
      var medal = card(body, .95, .95, 96, 96, function (g) { g.fillStyle = "#2a1c72"; g.beginPath(); g.arc(48, 48, 42, 0, TAU); g.fill(); words(g, "A*", 48, 51, 50, "#ffd66a", "900"); }, { tint: 0xffffff }); medal.position.set(0, .72, 1.83);
      var head = group(body, 0, 3.15, .2);
      var hood = [{ g: lathe([[1.45, -1.25], [1.9, -.55], [1.95, .35], [1.6, 1.3], [.95, 1.95], [.3, 2.3], [0, 2.5]], 40, .72, TAU - 1.44), c: RL, c2: RB, y0: -1.2, y1: 2.2 },
        { g: torus(1.3, .11, 8, 40, PI * 1.55), c: GD, p: [0, .14, 1.12], r: [0, 0, -.86], s: [1, 1.14, 1], e: .4 }, { g: sph(1.4), c: 0x03020a, p: [0, -.02, -.08], s: [1, 1.05, .78] }];
      solid(head, hood);
      eye(head, -.46, .18, 1.08, .21, { s: [1.25, .85, .5], halo: 8 }); eye(head, .46, .18, 1.08, .21, { s: [1.25, .85, .5], halo: 8 });
      /* half-moon spectacles */
      var spec = group(head, 0, -.06, 1.3); solid(spec, [{ g: torus(.42, .05, 6, 28, PI), c: GD, p: [-.48, 0, 0], r: [0, 0, PI], e: .6 }, { g: torus(.42, .05, 6, 28, PI), c: GD, p: [.48, 0, 0], r: [0, 0, PI], e: .6 }, { g: box(.9, .06, .06), c: GD, p: [-.48, 0, 0], e: .6 }, { g: box(.9, .06, .06), c: GD, p: [.48, 0, 0], e: .6 }, { g: box(.14, .05, .05), c: GD, p: [0, 0, 0], e: .6 }]);
      tick(function (t, dt, st) { head.position.y = 3.15 + sin(t * 1.4) * .12; head.rotation.set(.06 + sin(t * .9) * .025 + st.atk * .12, sin(t * .55) * .17, 0); });
      follow(head, 1, 0);
      /* sleeves, a mark book in one hand and the great red pen in the other */
      [-1, 1].forEach(function (s) {
        var arm = group(body, s * 2.0, 1.25, .25);
        solid(arm, [{ g: tube([[0, 0, 0], [s * 1.0, -.2, .5], [s * 1.75, -1.0, 1.1]], function (t) { return .55 + t * t * .6; }, 24, 14), c: RL, c2: RB, y0: -1.6, y1: .4 }, { g: torus(1.12, .1, 6, 36), c: GD, p: [s * 1.76, -1.02, 1.11], r: [PI / 2 - .7, s * .55, 0], order: "YXZ", e: .3 },
          { g: sph(.42), c: 0x140c30, p: [s * 2.0, -1.2, 1.3], s: [1, .9, 1] }]);
        tick(function (t, dt, st) { arm.rotation.z = sin(t * 1.3 + s * 1.6) * .07 + (s > 0 ? st.atk * .5 : 0); arm.rotation.x = s > 0 ? -st.atk * .45 : 0; });
      });
      var pen = group(body, 4.25, -.2, 1.65); follow(pen, .6, 1);
      solid(pen, [{ g: cyl(.34, .34, 5.4, 24), c: PEN, c2: 0x7a0a20, y0: -2.7, y1: 2.7, p: [0, .6, 0] }, { g: cyl(.37, .37, .34, 24), c: GD, p: [0, 2.4, 0], e: .25 }, { g: cyl(.37, .37, .34, 24), c: GD, p: [0, -1.55, 0], e: .25 }, { g: sph(.36), c: PEN, p: [0, 3.3, 0], s: [1, .6, 1] }, { g: box(.14, 2.0, .1), c: GD, p: [.42, 2.2, 0], e: .25 }, { g: box(.2, .18, .1), c: GD, p: [.34, 3.1, 0] },
        { g: cone(.34, .95, 24), c: 0xf2ecde, p: [0, -2.58, 0], r: [PI, 0, 0] }, { g: cone(.13, .36, 12), c: 0xff3a4a, p: [0, -2.98, 0], r: [PI, 0, 0], e: 1 }]);
      var ink = glow(pen, 0, -3.15, .2, 3.0, 0xff2a48, .8);
      var trail = particles({ n: 40, from: around(.1, .1, .1, 0, -3.1, 0), vel: drift(0, -1.2, 0, .8), life: 1.4, size: .22, color: 0xff3a58 }); pen.add(trail); B.ambients.push({ p: trail, op: 1 });
      tick(function (t, dt, st) { pen.position.set(4.25 - st.atk * 1.0, -.2 + sin(t * 1.5) * .2 + st.atk * .8, 1.65 + st.atk * 2.0); pen.rotation.set(st.atk * .7, 0, -.14 + sin(t * 1.1) * .06 - st.atk * 1.0); ink.material.opacity = (.45 + st.ph * .18 + st.atk * .3) * (1 - st.dead); });
      var bookG = group(body, -4.15, .1, 1.7); solid(bookG, [{ g: box(1.5, 1.95, .38), c: 0x8a1630, e: .12, flat: true }, { g: box(1.38, 1.83, .3), c: 0xfff4dc, p: [.08, 0, 0], flat: true }, { g: box(1.5, 1.95, .06), c: 0x8a1630, p: [0, 0, .2], e: .12 }, { g: box(.95, .14, .04), c: GD, p: [0, 0, .26], r: [0, 0, .8], e: .6 }, { g: box(.95, .14, .04), c: GD, p: [0, 0, .26], r: [0, 0, -.8], e: .6 }]);
      tick(function (t) { bookG.position.y = .1 + sin(t * 1.5 + 2) * .22; bookG.rotation.set(sin(t * .9) * .1, .4, .12); });
      /* a great clock stands behind: the exam is always running */
      var halo = group(null, 0, 2.2, -2.1), hl = [{ g: torus(4.1, .13, 8, 96), c: GD, e: .55 }, { g: torus(3.55, .045, 6, 96), c: GD, e: .4 }];
      for (i = 0; i < 24; i++) { var a = i / 24 * TAU, big = !(i % 6); hl.push({ g: box(big ? .18 : .08, big ? .8 : .42, .08), c: GD, p: [sin(a) * 3.8, cos(a) * 3.8, 0], r: [0, 0, -a], e: .65 }); }
      solid(halo, hl);
      var hand = group(halo), hand2 = group(halo); solid(hand, [{ g: extrude([[-.1, -.5], [.1, -.5], [0, 3.35]], .08), c: 0xffe4a0, e: .8 }]); solid(hand2, [{ g: extrude([[-.16, -.3], [.16, -.3], [0, 2.3]], .08), c: GD, e: .5 }]);
      var th = 0; tick(function (t, dt, st) { th += dt * (.35 + (st.ph - 1) * .7) * (1 - st.dead); hand.rotation.z = -th; hand2.rotation.z = -th / 7 - 2.1; halo.rotation.z = sin(t * .25) * .06; });
      var outer = group(halo); var op = []; for (i = 0; i < 12; i++) { var a2 = i / 12 * TAU; op.push({ g: crystal(.17, 1.0, 4), c: 0xff5068, p: [sin(a2) * 4.75, cos(a2) * 4.75, 0], r: [0, 0, -a2], e: .7, flat: true }); } solid(outer, op); from(2, outer); tick(function (t) { outer.rotation.z = t * .4; });
      /* marked papers circle it */
      var MARKS = ["X", "D", "?", "U", "E", "7/40", "X", "C\u2212", "?"], papers = [], P = group();
      MARKS.forEach(function (m) { papers.push(card(P, 1.0, 1.32, 128, 168, page(m, 6), { tint: 0xd8d4ea })); });
      tick(function (t, dt, st) { papers.forEach(function (m, j) { var n = st.ph === 1 ? 6 : 9; m.visible = j < n; var a = t * (.22 + st.ph * .14) + j / n * TAU; m.position.set(cos(a) * 6.2, -1.9 + sin(a * 2 + j) * .7 + (st.dead > .5 ? -2.6 : 0), sin(a) * 3.9); m.rotation.set(sin(t + j) * .2, -a * .15 + sin(a) * .5, sin(t * .8 + j) * .25); }); });
      var flame = ambient({ n: 120, from: function (i, rn) { var a = rn() * TAU; return [cos(a) * 3.6, -5.0 + rn() * .3, sin(a) * 2.7]; }, vel: drift(0, 2.0, 0, .9), life: 2.0, size: .45, color: 0xff2e54, sway: .5 }); from(3, flame);
      ambient({ n: 130, from: around(7.5, 6, 3.5, 0, 0, -1), vel: drift(0, -.35, 0, .3), life: 8, size: .14, color: 0xffd884, sway: .5 });
    };

    /* ------------------------------------------------------------ the stage: sky, stars, floor, light */
    var skyRT = null, skyKey = "", quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false; quadScene.add(quad); sharedGeo.push(quad.geometry);
    function fsMat(frag, uni) { var m = new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: frag, uniforms: uni, depthTest: false, depthWrite: false }); sharedMat.push(m); return m; }
    var mSky = fsMat(SKY_F, { uA: { value: v3(0, 0, 0) }, uB: { value: v3(0, 0, 0) }, uC: { value: v3(0, 0, 0) }, uSeed: { value: 1 } });
    var skyMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, depthWrite: false, depthTest: false });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 20), skyMat); sky.renderOrder = -20; sky.frustumCulled = false; sky.visible = false; scene.add(sky);
    function paintSky(key) {
      if (skyKey === key) return; var th = THEME[key], w = soft ? 512 : 1024;
      if (!skyRT) { skyRT = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false, stencilBuffer: false }); skyRT.texture.generateMipmaps = false; skyRT.texture.minFilter = skyRT.texture.magFilter = THREE.LinearFilter; skyRT.texture.wrapS = THREE.RepeatWrapping; }
      mSky.uniforms.uA.value.set.apply(mSky.uniforms.uA.value, rgb(th.sky[0])); mSky.uniforms.uB.value.set.apply(mSky.uniforms.uB.value, rgb(th.sky[1])); mSky.uniforms.uC.value.set.apply(mSky.uniforms.uC.value, rgb(th.sky[2])); mSky.uniforms.uSeed.value = 3 + Object.keys(THEME).indexOf(key) * 1.73;
      quad.material = mSky; renderer.setRenderTarget(skyRT); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null);
      skyMat.map = skyRT.texture; skyMat.needsUpdate = true; sky.visible = true; skyKey = key;
    }
    var starMat = new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { uTime: U.uTime, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    var stars = (function () {
      var N = soft ? 400 : 800, r = rng(20270101), pos = new Float32Array(N * 3), cl = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N);
      for (var i = 0; i < N; i++) {
        var x = (r() * 2 - 1) * 1.15, y = (r() * 2 - 1) * .75, d = 160 + r() * 220; pos[i * 3] = x * d; pos[i * 3 + 1] = y * d; pos[i * 3 + 2] = -d;
        var m = Math.pow(r(), 9), br = .14 + r() * .34 + m * .3; cl[i * 3] = br * .85; cl[i * 3 + 1] = br * .9; cl[i * 3 + 2] = br; size[i] = .7 + r() * .8 + m * 1.6; ph[i] = r();
      }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(cl, 3)); g.setAttribute("aSize", new THREE.BufferAttribute(size, 1)); g.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      var p = new THREE.Points(g, starMat); p.frustumCulled = false; p.renderOrder = -10; scene.add(p); sharedGeo.push(g); sharedMat.push(starMat); return p;
    })();
    /* a floor of graph paper that fades into the dark, the boss's shadow on it, shafts of light, pages adrift far off */
    var tintU = { value: v3(.5, .7, 1) };
    var floorMat = new THREE.ShaderMaterial({ vertexShader: "varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: "uniform vec3 uTint;uniform float uTime;varying vec2 vP;void main(){vec2 g=abs(fract(vP/1.35)-.5);vec2 G=abs(fract(vP/5.4)-.5);float l=smoothstep(.465,.5,max(g.x,g.y))*.5+smoothstep(.488,.5,max(G.x,G.y))*.8;float d=length(vP*vec2(.82,1.15));float f=exp(-d*d*.0085);float pool=exp(-d*d*.05);float run=.75+.25*sin(d*1.1-uTime*1.4);gl_FragColor=vec4(uTint*(l*f*run*.5+pool*.17),1.);}",
      uniforms: { uTint: tintU, uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    var floorG = new THREE.PlaneGeometry(90, 50), floorM = new THREE.Mesh(floorG, floorMat); floorM.rotation.x = -PI / 2; floorM.position.set(0, -5.55, -6); floorM.renderOrder = -6; scene.add(floorM); sharedGeo.push(floorG); sharedMat.push(floorMat);
    var tShadow = canvasTex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,.92)"); r.addColorStop(.5, "rgba(0,0,0,.6)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); sharedTex.push(tShadow);
    var shadowG = new THREE.PlaneGeometry(1, 1), shadowMat = new THREE.MeshBasicMaterial({ map: tShadow, transparent: true, depthWrite: false }), shadow = new THREE.Mesh(shadowG, shadowMat); shadow.rotation.x = -PI / 2; shadow.position.set(0, -5.5, 0); shadow.renderOrder = -5; scene.add(shadow); sharedGeo.push(shadowG); sharedMat.push(shadowMat);
    var shaftMat = new THREE.ShaderMaterial({ vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform vec3 uTint;uniform float uTime;varying vec2 vUv;void main(){float x=(vUv.x-.5)*2.;float w=mix(1.,.22,vUv.y);float a=smoothstep(w,0.,abs(x))*smoothstep(0.,.35,vUv.y)*smoothstep(1.,.6,vUv.y);a*=.8+.2*sin(x*9.+uTime*.7);gl_FragColor=vec4(uTint*a*.085,1.);}",
      uniforms: { uTint: tintU, uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    var shaftG = new THREE.PlaneGeometry(8, 26); sharedGeo.push(shaftG); sharedMat.push(shaftMat);
    var shafts = [[-9, -.42, -12], [0, 0, -14], [9.5, .42, -12]].map(function (q) { var m = new THREE.Mesh(shaftG, shaftMat); m.position.set(q[0], 3.5, q[2]); m.rotation.z = q[1]; m.renderOrder = -7; scene.add(m); return m; });
    var tSheet = canvasTex(64, 80, function (g) { g.fillStyle = "#cfd8f4"; g.fillRect(3, 3, 58, 74); g.fillStyle = "#4a568c"; for (var i = 0; i < 7; i++) g.fillRect(12, 14 + i * 9, 30 + (i * 13) % 14, 3); }); sharedTex.push(tSheet);
    var sheetG = new THREE.PlaneGeometry(1, 1.28), sheetMat = new THREE.MeshBasicMaterial({ map: tSheet, color: 0x8892c0, transparent: true, opacity: .15, depthWrite: false, side: THREE.DoubleSide }); sharedGeo.push(sheetG); sharedMat.push(sheetMat);
    var drifting = (function () { var list = [], i, r = rng(515); for (i = 0; i < 12; i++) { var m = new THREE.Mesh(sheetG, sheetMat); m.renderOrder = -8; scene.add(m); list.push({ m: m, x: (r() * 2 - 1) * 1.1, y: r(), z: -10 - r() * 16, s: .8 + r() * 1.3, k: r() * 9 }); } return list; })();

    /* gold that rises when a boss is beaten, with a slow crown of rays */
    var winG = new THREE.Group(); scene.add(winG); winG.visible = false;
    var winDust = particles({ n: 150, seed: 99, from: around(8, .8, 3, 0, -5.2, 0), vel: drift(0, 1.5, 0, .6), life: 7, size: .24, color: 0xffd060, sway: 1.0 }); winG.add(winDust); sharedGeo.push(winDust.geometry); sharedMat.push(winDust.material);
    var rays = (function () {
      var p = [], i, a; for (i = 0; i < 14; i++) { a = i / 14 * TAU; p.push(0, 0, 0, cos(a - .08) * 14, sin(a - .08) * 14, 0, cos(a + .08) * 14, sin(a + .08) * 14, 0); }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
      var m = new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      var mesh = new THREE.Mesh(g, m); mesh.position.set(0, -.5, -8); mesh.renderOrder = -5; winG.add(mesh); sharedGeo.push(g); sharedMat.push(m); return mesh;
    })();

    /* ------------------------------------------------------------ effects: bolts, rings of light, sparks */
    var fx = [], ringG = new THREE.RingGeometry(.9, 1, 64, 1), ringThin = new THREE.RingGeometry(.975, 1, 96, 1); sharedGeo.push(ringG, ringThin);
    function addFx(dur, update, end, delay) { fx.push({ t: -(delay || 0), dur: dur, update: update, end: end }); }
    function clearFx() { fx.forEach(function (f) { if (f.end) f.end(); }); fx = []; }
    function shockwave(pos, color, from, to, dur, op, delay, flat) {
      var m = new THREE.Mesh(flat ? ringThin : ringG, basic(color, { add: true, op: 0, depth: false })); m.renderOrder = 8; m.visible = false; scene.add(m);
      addFx(dur, function (u) { m.visible = true; m.position.copy(pos); if (flat) m.rotation.set(-PI / 2 + .12, 0, 0); else m.quaternion.copy(camera.quaternion); m.scale.setScalar(lerp(from, to, 1 - (1 - u) * (1 - u))); m.material.opacity = op * (1 - u); }, function () { scene.remove(m); m.material.dispose(); }, delay);
    }
    function burst(pos, color, n, speed, size, life, grav) {
      var p = particles({ n: n, seed: (Math.random() * 1e6) | 0, loop: false, life: life, size: size, color: color, grav: grav || [0, -2, 0], from: function () { return [pos.x, pos.y, pos.z]; }, vel: function (i, r) { var a = r() * TAU, z = r() * 2 - 1, s = Math.sqrt(1 - z * z), k = speed * (.35 + r()); return [cos(a) * s * k, z * k, sin(a) * s * k]; } });
      p.material.uniforms.uStart.value = U.uTime.value; scene.add(p);
      addFx(life, function () { }, function () { scene.remove(p); p.geometry.dispose(); p.material.dispose(); });
    }
    function flashAt(pos, color, size, dur, delay) { var s = glowSprite(color, size, 0); s.renderOrder = 9; scene.add(s); addFx(dur, function (u) { s.position.copy(pos); s.scale.setScalar(size * (.5 + u)); s.material.opacity = 1 - u; }, function () { scene.remove(s); s.material.dispose(); }, delay); }
    var tCard = canvasTex(128, 88, function (g) { g.fillStyle = "#ffffff"; g.fillRect(4, 4, 120, 80); g.strokeStyle = "#35d8ff"; g.lineWidth = 8; g.strokeRect(5, 5, 118, 78); g.strokeStyle = "#12a860"; g.lineWidth = 13; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(40, 46); g.lineTo(58, 63); g.lineTo(92, 27); g.stroke(); });
    var tCross = canvasTex(128, 88, function (g) { g.fillStyle = "#2a0408"; g.fillRect(4, 4, 120, 80); g.strokeStyle = "#ff4a44"; g.lineWidth = 8; g.strokeRect(5, 5, 118, 78); g.lineWidth = 15; g.lineCap = "round"; g.beginPath(); g.moveTo(42, 24); g.lineTo(86, 66); g.moveTo(86, 24); g.lineTo(42, 66); g.stroke(); });
    sharedTex.push(tCard, tCross);
    var cardG = new THREE.PlaneGeometry(1, .69); sharedGeo.push(cardG);
    /* a card with a tail of light, flying on a curve from a to b */
    function fly(a, b, lift, o, done) {
      var head = new THREE.Mesh(cardG, new THREE.MeshBasicMaterial({ map: o.tex, color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false })); head.renderOrder = 10; head.visible = false; scene.add(head);
      var parts = [], i; for (i = 0; i < 8; i++) { var s = glowSprite(o.color, o.size * 1.5 * (1 - i / 9), 0); s.renderOrder = 9; scene.add(s); parts.push(s); }
      var A = a.clone(), mid = a.clone().add(b).multiplyScalar(.5); mid.y += lift; mid.x += o.side || 0; var hit = false, spin = (Math.random() - .5) * 9;
      function at(t, out) { var q = 1 - t; return out.set(q * q * A.x + 2 * q * t * mid.x + t * t * b.x, q * q * A.y + 2 * q * t * mid.y + t * t * b.y, q * q * A.z + 2 * q * t * mid.z + t * t * b.z); }
      addFx(o.dur, function (u) {
        var t = clamp(u * 1.15, 0, 1); head.visible = t < 1; at(t, head.position); head.quaternion.copy(camera.quaternion); head.rotateZ(spin * u); head.rotateY(u * 7); var sc = o.size * (o.grow ? .5 + t * t * 2.2 : 1.15 - t * .35); head.scale.set(sc, sc, sc);
        for (var i = 0; i < 8; i++) { var k = clamp(u * 1.15 - (i + 1) * .032, 0, 1); at(k, parts[i].position); parts[i].material.opacity = k > 0 && k < 1 ? .6 * (1 - i / 8) : 0; }
        if (!hit && u >= .85) { hit = true; if (done) done(); }
      }, function () { scene.remove(head); head.material.dispose(); parts.forEach(function (s) { scene.remove(s); s.material.dispose(); }); }, o.delay);
    }
    /* a point near the glass, in picture coordinates: where the student is */
    function near(sx, sy, depth) { var v = v3(sx, sy, .5).unproject(camera).sub(camera.position).normalize(); return camera.position.clone().addScaledVector(v, depth); }

    /* ------------------------------------------------------------ the boss that is on */
    function disposeBoss() {
      if (!B) return; freeSwarm(); freeTrophy(); scene.remove(B.holder);
      B.holder.traverse(function (o) { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material && o.material !== B.mat) o.material.dispose(); });
      B.mat.dispose(); B.tex.forEach(function (t) { t.dispose(); }); B = null;
    }
    function follow(g, amt, side) { B.follow.push({ g: g, amt: amt, side: side || 0, x: 0, v: 0, ax: 0, az: 0 }); }
    function makeBoss(key) {
      if (B && B.key === key) return; var t0 = performance.now(); disposeBoss();
      var th = THEME[key] || THEME.examiner;
      B = { key: key, th: th, holder: new THREE.Group(), root: new THREE.Group(), mat: bossMat(), tex: [], ticks: [], eyes: [], halos: [], phased: [], ambients: [], follow: [], extras: [], def: "satin", colorMat: {} };
      B.holder.add(B.root); scene.add(B.holder);
      U.uWave.value = th.wave[0]; U.uWaveF.value = th.wave[1]; U.uWaveS.value = th.wave[2]; U.uCrackF.value = th.crackF;
      (BUILD[key] || BUILD.examiner)();
      B.holder.traverse(function (o) { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.material !== B.mat) B.extras.push(o); });
      paintSky(key); makeSwarm(key);
      B.ms = performance.now() - t0;
    }

    /* ------------------------------------------------------------ the cast: how each one arrives and how it falls
       obj = the study thing it is made of · intro = how those fly together · reveal = how the creature appears
       fall = how the things behave when it comes apart · sign = what they spell out at the end
       cam = where the camera starts [turn, tilt, distance, height] and the turn of its close shot */
    var CAST = {
      glacius: { obj: "card", tint: [0xcfeaff, 0x9fd0ff, 0xffffff], intro: "blizzard", reveal: "dissolve", fall: "snow", sign: "\u2713", cam: [-1.15, .1, 1.32, 1.45], hero: .34 },
      mole: { obj: "pillow", tint: [0xf4ecff, 0xc9a2ff, 0xffffff], intro: "drop", reveal: "down", fall: "float", sign: "\u03c0", cam: [.2, .42, .9, -2.5], hero: -.36 },
      entropy: { obj: "note", tint: [0xfff04a, 0xff5ca8, 0x5cff8a, 0x4ad8ff, 0xffffff], intro: "vortex", reveal: "dissolve", fall: "swirl", sign: "\u2605", cam: [.9, -.1, 1.25, -1.5], hero: -.3 },
      hydra: { obj: "paper", tint: [0xf4ecd0, 0xffffff, 0xd8b040], intro: "swarm", reveal: "swoop", fall: "swirl", sign: "A*", cam: [-.7, .3, 1.05, -3], hero: .42 },
      chronos: { obj: "todo", tint: [0xffe98a, 0xfbf3d8, 0xffd45a], intro: "rain", reveal: "rise", fall: "flutter", sign: "\u2605", cam: [1.0, .12, 1.3, .5], hero: .28 },
      kraken: { obj: "mistake", tint: [0xffffff, 0xe8e0ff], intro: "rain", reveal: "drop", fall: "flutter", sign: "\u2713", cam: [-.4, -.12, 1.2, 1.5], hero: -.3 },
      ghost: { obj: "faded", tint: [0xbdfff0, 0xffffff], intro: "rise", reveal: "dissolve", fall: "float", sign: "!", cam: [.5, -.08, .75, 2.6], hero: .38 },
      dragon: { obj: "phone", tint: [0xffffff, 0xd8d0ff], intro: "swarm", reveal: "swoop", fall: "scatter", sign: "\u2713", cam: [-1.0, .2, 1.3, .8], hero: .45 },
      quadratica: { obj: "pencil", tint: [0xffd060, 0xff5cb0, 0x66e8ff], intro: "parabola", reveal: "down", fall: "arc", sign: "x\u00b2", cam: [.8, .28, 1.2, -1], hero: -.34 },
      spider: { obj: "slip", tint: [0xffffff, 0x9fb8ff, 0xffb0b0], intro: "lock", reveal: "up", fall: "gravity", sign: "{ }", cam: [-.6, -.14, 1.1, 2], hero: .32 },
      magmar: { obj: "book", tint: [0xc8344e, 0x2a6ac8, 0x1f9a6a, 0x8a3ac0, 0xd8862a], intro: "pile", reveal: "dissolve", fall: "gravity", sign: "\u2605", cam: [1.1, -.14, 1.15, -2], hero: -.5 },
      examiner: { obj: "graded", tint: [0xffffff, 0xf0eaff], intro: "verdict", reveal: "dissolve", fall: "flutter", sign: "A*", cam: [-.3, -.16, .7, 2.2], hero: .3 }
    };

    /* the study things themselves, many copies of one shape */
    var SW = null, DUM = new THREE.Object3D(), TV = new THREE.Vector3();
    var OBJ = {
      card: [function () { return new THREE.PlaneGeometry(.92, .64); }, 96, 64, function (g, w, h) { g.fillStyle = "#3f86c8"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffffff"; g.fillRect(5, 5, w - 10, h - 10); g.fillStyle = "#b8cce8"; for (var i = 0; i < 3; i++) g.fillRect(14, 24 + i * 11, w - 30 - i * 9, 3); }],
      sheet: [function () { return new THREE.PlaneGeometry(.7, .9); }, 96, 124, formula("n = m\u00f7M", "mol")],
      note: [function () { return new THREE.PlaneGeometry(.55, .55); }, 64, 64, function (g) { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64); g.fillStyle = "rgba(20,24,60,.55)"; for (var i = 0; i < 4; i++) g.fillRect(10, 16 + i * 10, 40 - i * 5, 3); }],
      paper: [function () { return new THREE.PlaneGeometry(.68, .9); }, 96, 124, function (g, w, h) { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a3258"; g.fillRect(8, 8, w - 16, 16); words(g, "PAPER 1", w / 2, 16.5, 12, "#fff", "900"); g.fillStyle = "#59618e"; for (var i = 0; i < 6; i++) g.fillRect(12, 36 + i * 13, w - 40 - (i * 29) % 17, 3); words(g, "[3]", w - 18, h - 14, 14, "#c01c3a", "900"); }],
      gear: [function () { return gear(.46, 9, .14); }, 8, 8, function (g) { g.fillStyle = "#fff"; g.fillRect(0, 0, 8, 8); }],
      mistake: [function () { return new THREE.PlaneGeometry(.68, .9); }, 96, 124, page("\u2717", 6, "#e3243c")],
      pillow: [function () { return new THREE.PlaneGeometry(.8, .62); }, 96, 80, function (g, w, h) { g.fillStyle = "#f4ecff"; g.beginPath(); g.moveTo(10, 0); g.lineTo(w - 10, 0); g.quadraticCurveTo(w, 0, w, 10); g.lineTo(w, h - 10); g.quadraticCurveTo(w, h, w - 10, h); g.lineTo(10, h); g.quadraticCurveTo(0, h, 0, h - 10); g.lineTo(0, 10); g.quadraticCurveTo(0, 0, 10, 0); g.fill(); g.strokeStyle = "#c9a2ff"; g.lineWidth = 3; g.stroke(); words(g, "Z", w / 2, h / 2, 34, "#b094d8", "900"); }],
      slip: [function () { return new THREE.PlaneGeometry(.56, .86); }, 96, 124, function (g, w, h) { g.fillStyle = "#f8f8f2"; g.fillRect(0, 0, w, h); g.fillStyle = "#9aa4c0"; for (var i = 0; i < 4; i++) g.fillRect(14, 16 + i * 20, w - 34, 4); words(g, "A+", w / 2, h - 20, 22, "#e11d3c", "900"); }],
      todo: [function () { return new THREE.PlaneGeometry(.62, .82); }, 96, 124, function (g, w, h) { g.fillStyle = "#ffe98a"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(200,150,40,.6)"; g.fillRect(0, h - 16, w, 16); g.strokeStyle = "#8a6a20"; g.lineWidth = 3; g.strokeRect(12, 14, 14, 14); g.fillStyle = "#8a6a20"; g.fillRect(34, 18, w - 48, 4); g.strokeRect(12, 40, 14, 14); g.fillRect(34, 44, w - 58, 4); g.strokeRect(12, 66, 14, 14); g.fillRect(34, 70, w - 52, 4); }],
      faded: [function () { return new THREE.PlaneGeometry(.9, .64); }, 96, 68, function (g, w, h) { g.fillStyle = "#e4fff6"; g.fillRect(0, 0, w, h); words(g, "?", w / 2, h / 2 + 2, 46, "rgba(20,110,96,.7)", "900"); }],
      phone: [function () { return new THREE.BoxGeometry(.42, .72, .07); }, 64, 112, function (g, w, h) { g.fillStyle = "#10142a"; g.fillRect(0, 0, w, h); g.fillStyle = "#ff5a78"; g.fillRect(8, 20, w - 16, 20); g.fillStyle = "#4aa8ff"; g.fillRect(8, 46, w - 16, 20); g.fillStyle = "#62e88c"; g.fillRect(8, 72, w - 16, 20); g.strokeStyle = "#c8d0ee"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); }],
      pencil: [function () { return new THREE.CylinderGeometry(.09, .09, 1.15, 6); }, 16, 64, function (g) { g.fillStyle = "#fff"; g.fillRect(0, 0, 16, 64); g.fillStyle = "#f0cfa4"; g.fillRect(0, 0, 16, 9); g.fillStyle = "#c8ccd8"; g.fillRect(0, 54, 16, 6); g.fillStyle = "#ff7f9a"; g.fillRect(0, 60, 16, 4); }],
      key: [function () { return new THREE.BoxGeometry(.44, .44, .26); }, 64, 64, function (g) { g.fillStyle = "#4a5a7c"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#d8f4e8"; g.fillRect(8, 8, 48, 46); words(g, "{ }", 32, 32, 26, "#0a5a32", "900"); }],
      book: [function () { return new THREE.BoxGeometry(.95, .26, .72); }, 64, 32, function (g) { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#f4e6c4"; g.fillRect(4, 8, 60, 16); g.fillStyle = "#c89a30"; g.fillRect(10, 0, 4, 32); }],
      graded: [function () { return new THREE.PlaneGeometry(.72, .94); }, 96, 124, page("A?", 6, "#e11d3c")]
    };
    var swarmU = { uKey: U.uKey, uKeyCol: U.uKeyCol, uRim: U.uRim };
    function freeSwarm() { if (!SW) return; scene.remove(SW.m); SW.m.geometry.dispose(); SW.m.material.dispose(); SW.tex.dispose(); SW = null; }
    function makeSwarm(key) {
      freeSwarm(); var C = CAST[key] || CAST.examiner, o = OBJ[C.obj], N = 120, i, k, r = rng(key.length * 977 + key.charCodeAt(0));
      var geo = o[0](), tex = canvasTex(o[1], o[2], o[3]), tint = new Float32Array(N * 3);
      for (i = 0; i < N; i++) tint.set(rgb(C.tint[i % C.tint.length]), i * 3);
      geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
      var mat = new THREE.ShaderMaterial({ vertexShader: SWARM_V, fragmentShader: SWARM_F, side: THREE.DoubleSide, uniforms: { map: { value: tex }, uKey: swarmU.uKey, uKeyCol: swarmU.uKeyCol, uRim: swarmU.uRim, uGlowK: { value: .05 }, uMetal: { value: C.obj === "gear" ? 1 : .1 } } });
      var m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.visible = false; scene.add(m);
      /* where on the creature each piece belongs: points picked from its own surface, at rest */
      var pools = [], total = 0, idle = { ph: 1, atk: 0, hit: 0, dead: 0, still: true, surge: 0 };
      for (i = 0; i < B.ticks.length; i++) B.ticks[i](2.4, 0, idle);
      B.holder.position.set(0, 0, 0); B.holder.rotation.set(0, 0, 0); B.holder.scale.setScalar(1); B.holder.updateMatrixWorld(true);
      B.root.traverse(function (ob) { if (ob.isMesh && ob.material === B.mat) { var n = ob.geometry.attributes.position.count; pools.push({ ob: ob, n: n, at: total }); total += n; } });
      var target = [], sign = [], seed = [];
      for (i = 0; i < N; i++) {
        var pick = Math.floor(r() * total), p = null; for (k = 0; k < pools.length; k++) if (pick < pools[k].at + pools[k].n) { p = pools[k]; break; }
        var v = v3(0, 0, 0); if (p) { v.fromBufferAttribute(p.ob.geometry.attributes.position, pick - p.at); p.ob.localToWorld(v); }
        target.push(v); seed.push([r(), r(), r(), r(), r()]);
      }
      /* the sign they spell at the end: the lit points of the letters, drawn small */
      var cw = 72, ch = 44, sc = new OffscreenCanvas(cw, ch), g = sc.getContext("2d"); words(g, C.sign, cw / 2, ch / 2 + 2, C.sign.length > 2 ? 34 : 44, "#fff", "900");
      var d = g.getImageData(0, 0, cw, ch).data, lit = [], x, y; for (y = 0; y < ch; y += 2) for (x = 0; x < cw; x += 2) if (d[(y * cw + x) * 4 + 3] > 110) lit.push([x, y]);
      for (i = 0; i < N; i++) { var q = lit.length ? lit[Math.floor((i * lit.length) / N) % lit.length] : [36, 22]; sign.push(v3((q[0] / cw - .5) * 14 + (lit.length < N ? (seed[i][0] - .5) * .22 : 0), (.5 - q[1] / ch) * 9.2 + 2.6, -3.4 + (seed[i][1] - .5) * .5)); }
      SW = { m: m, tex: tex, n: N, target: target, sign: sign, seed: seed, kind: C.obj };
    }
    function put(i, x, y, z, rx, ry, rz, s) { DUM.position.set(x, y, z); DUM.rotation.set(rx, ry, rz); DUM.scale.setScalar(Math.max(.0001, s)); DUM.updateMatrix(); SW.m.setMatrixAt(i, DUM.matrix); }
    /* one piece on its way in: p = 0 (far off) to 1 (in its place on the creature) */
    function inbound(style, i, p, t, out) {
      var T0 = SW.target[i], s = SW.seed[i], e = ease(p), k = 1 - e, a = s[0] * TAU, side = s[1] < .5 ? -1 : 1, x = T0.x, y = T0.y, z = T0.z, rx = k * (s[2] * 9 - 4), ry = k * (s[3] * 9), rz = k * (s[4] * 6 - 3), sc = 1;
      if (style === "blizzard") { var R = 12 + s[2] * 6, an = a + k * 5.5; x = T0.x * e + cos(an) * R * k; y = T0.y * e + (s[3] - .5) * 18 * k; z = T0.z * e + sin(an) * R * .55 * k; }
      else if (style === "erupt") { x = T0.x * (1 + k * 1.1) + (s[2] - .5) * 3 * k; y = lerp(-9 - s[3] * 3, T0.y, e) + sin(e * PI) * 4 * s[4]; z = T0.z + (s[1] - .5) * 7 * k; }
      else if (style === "vortex") { var R2 = lerp(8 + s[2] * 4, Math.sqrt(T0.x * T0.x + T0.z * T0.z), e), an2 = Math.atan2(T0.z, T0.x) + k * 10; x = cos(an2) * R2; z = sin(an2) * R2 * .7; y = lerp(-5.4 + s[3], T0.y, e * e); }
      else if (style === "stack") { var s1 = ease(p / .62), s2 = ease((p - .55) / .45); x = lerp(side * (14 + s[2] * 6), T0.x * 1.3, s1); x = lerp(x, T0.x, s2); y = lerp(-5.35 + s[3] * .5, T0.y, s2); z = lerp((s[4] - .5) * 8, T0.z, s2); rx = -PI / 2 * (1 - s2); ry = k * s[0] * 3; rz = s[0] * 6 * (1 - s2); }
      else if (style === "lock") { var st = e * 7, e2 = (Math.floor(st) + ease((st - Math.floor(st)) * 2.2)) / 7, k2 = 1 - clamp(e2, 0, 1); x = T0.x + (s[1] < .5 ? -1 : 1) * 13 * k2; y = T0.y + (s[2] < .5 ? -1 : 1) * 9 * k2; z = T0.z + 4 * k2; rz = e2 * 9 * side; rx = 0; ry = k2 * 1.4; }
      else if (style === "rain") { var f = p * p; x = T0.x + (s[2] - .5) * 6 * (1 - f); y = lerp(7 + s[3] * 7, T0.y, f); z = T0.z + (s[4] - .5) * 4 * (1 - f); }
      else if (style === "rise") { x = T0.x * (1 + k * .5) + (s[2] - .5) * 9 * k + sin(t * 2 + a) * k; y = lerp(-9 - s[3] * 6, T0.y, e); z = T0.z - s[4] * 6 * k; rx = sin(t + a) * k; ry = k * 2; rz = sin(t * .8 + a) * .4 * k; }
      else if (style === "swarm") { var R3 = 10 * (1 - e * e), an3 = a + p * 7; x = T0.x * e + cos(an3) * R3; y = T0.y * e + sin(an3 * .7 + s[2] * 5) * 4 * k; z = T0.z * e + sin(an3) * R3 * .7; ry = an3 * k; }
      else if (style === "parabola") { x = lerp(side * (13 + s[2] * 3), T0.x, e); y = lerp(-5.2, T0.y, e) + 4 * (5 + s[3] * 4) * e * (1 - e); z = lerp(s[4] * 5, T0.z, e); rz = k * side * 2.2; rx = 0; ry = 0; }
      else if (style === "drop") { var f2 = p * p; x = T0.x; y = T0.y + (1 - f2) * (7 + s[2] * 8); z = T0.z; rx = (1 - f2) * s[3] * 7; ry = 0; rz = (1 - f2) * s[4] * 5; }
      else if (style === "pile") { var f3 = p * p; x = T0.x + (s[2] - .5) * 2 * (1 - f3); y = lerp(13 + s[3] * 3, T0.y, f3); z = T0.z; rx = 0; ry = (1 - f3) * (s[4] - .5) * 4; rz = (1 - f3) * (s[1] - .5) * 1.5; sc = p >= 1 ? 1 : 1.1; }
      else { var ring = 8.5 + s[2] * 1.5, an4 = a + t * 2.6, c = ease((p - .5) / .5); x = lerp(cos(an4) * ring, T0.x, c); y = lerp((s[3] - .5) * 4 + sin(an4 * 2) * .6, T0.y, c); z = lerp(sin(an4) * ring * .6, T0.z, c); ry = -an4 * (1 - c); rx = (1 - c) * .2; rz = 0; sc = ease(p * 3); }
      out.x = x; out.y = y; out.z = z; out.rx = rx; out.ry = ry; out.rz = rz; out.s = sc * (p <= 0 ? 0 : 1);
    }
    /* one piece after the creature has come apart, t seconds after the break */
    function outbound(style, i, t, out) {
      var T0 = SW.target[i], s = SW.seed[i], a = s[0] * TAU, up = s[1], sp = 5 + s[2] * 8, dx = T0.x * .55 + cos(a) * .9, dy = (T0.y - .2) * .4 + (up - .3) * 1.4, dz = T0.z * .55 + sin(a) * .9;
      var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
      var x = T0.x, y = T0.y, z = T0.z, rx = t * (s[3] * 8 - 4), ry = t * (s[4] * 8 - 4), rz = t * (s[2] * 5 - 2.5), d;
      if (style === "gravity" || style === "arc") { d = sp * (1 - Math.exp(-t * 1.6)) / 1.6; x += dx * d * 1.5; y += dy * d * 1.5 + (style === "arc" ? t * 7 * up : t * 2.5 * up) - t * t * 4.6; z += dz * d; if (y < -5.35) { var hop = Math.max(0, .9 - (-5.35 - y) * .25) * abs(sin(t * 7 + a)) * .5; y = -5.35 + hop; rx = -PI / 2; ry = 0; rz = a; } }
      else if (style === "flutter") { d = sp * (1 - Math.exp(-t * 2.1)) / 2.1; x += dx * d * 1.7 + sin(t * 2.6 + a) * .7 * Math.min(1, t); y += dy * d * 1.6 - t * 1.25; z += dz * d; rx = sin(t * 2.2 + a) * 1.2; ry = t * 1.5 + a; rz = cos(t * 2.6 + a) * .8; if (y < -5.35) { y = -5.35; rx = -PI / 2; ry = 0; rz = a; } }
      else if (style === "float") { d = sp * (1 - Math.exp(-t * 1.4)) / 1.4; x += dx * d * .9 + sin(t * 1.4 + a) * .5; y += dy * d * .7 + t * (.5 + up * .8); z += dz * d * .6; rx = sin(t + a) * .6; ry = t * .8 + a; rz = sin(t * .7 + a) * .5; }
      else if (style === "swirl") { var R = Math.sqrt(x * x + z * z) + sp * (1 - Math.exp(-t)) * .75, an = Math.atan2(T0.z, T0.x) + t * (2.2 + up); x = cos(an) * R; z = sin(an) * R * .6; y += (up - .45) * 7 * (1 - Math.exp(-t * .9)); }
      /* The Blank-Out's own ending: the pieces do not drop, they melt upward like glowing snow */
      else if (style === "snow") { d = sp * (1 - Math.exp(-t * 1.15)) / 1.15; x += dx * d * .7 + sin(t * 1.5 + a) * .55 * Math.min(1, t); y += dy * d * .4 + t * (1.1 + up * 1.8); z += dz * d * .7 + cos(t * 1.2 + a) * .3 * Math.min(1, t); rx = sin(t * 1.2 + a) * .8; ry = t * .9 + a; rz = cos(t * 1.4 + a) * .6; }
      else { d = sp * (1 - Math.exp(-t * 3)) / 3; x += dx * d * 3.2; y += dy * d * 3; z += dz * d * 1.6; y -= t * t * .5; rx *= 2; ry *= 2; }
      out.x = x; out.y = y; out.z = z; out.rx = rx; out.ry = ry; out.rz = rz; out.s = 1;
    }
    var P1 = {}, P2 = {}, SIGN_SIZE = { card: .58, sheet: .6, note: .78, paper: .6, gear: .72, mistake: .6, todo: .6, slip: .62, pillow: .66, faded: .6, phone: .88, pencil: .62, key: .86, book: .48, graded: .58 };
    function swarmSign(t, k) {          /* the pieces stand as the sign, breathing a little; k = how far they have got there from where they fell */
      var C = CAST[B.key], i;
      for (i = 0; i < SW.n; i++) {
        var q = SW.sign[i], s = SW.seed[i], e = ease(clamp(k * 1.4 - s[3] * .4, 0, 1)); outbound(C.fall, i, 3.2, P1);
        var bob = sin(t * 1.3 + s[0] * 9) * .09;
        put(i, lerp(P1.x, q.x, e), lerp(P1.y, q.y + bob, e) + sin(e * PI) * 2 * s[2], lerp(P1.z, q.z, e), lerp(P1.rx, sin(t + s[1] * 9) * .18, e), lerp(P1.ry, sin(t * .7 + s[2] * 9) * .3, e), lerp(P1.rz, (SW.kind === "pencil" ? .7 : 0) + (s[4] - .5) * .25, e), SIGN_SIZE[SW.kind] || .6);
      }
      SW.m.instanceMatrix.needsUpdate = true; SW.m.visible = true;
    }

    /* ------------------------------------------------------------ the cup a beaten boss leaves behind */
    var TR = null;
    function freeTrophy() { if (!TR) return; scene.remove(TR.g); TR.g.traverse(function (o) { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material && o.material !== TR.mat) o.material.dispose(); }); TR.mat.dispose(); TR.tex.dispose(); TR = null; }
    function trophy() {
      if (TR) return TR; var g = new THREE.Group(), GD = 0xffc848, th = B.th, own = {}, k; for (k in U) own[k] = U[k];      /* the cup is never dissolved, cracked or greyed with the boss */
      own.uDissolve = { value: 0 }; own.uCrack = { value: 0 }; own.uDead = { value: 0 }; own.uHit = { value: 0 }; own.uGlow = { value: 1 }; own.uCut = { value: new THREE.Vector2(-99, 99) }; own.uCrackCol = { value: v3(0, 0, 0) };
      var mat = new THREE.ShaderMaterial({ vertexShader: BOSS_V, fragmentShader: BOSS_F, uniforms: own });
      var parts = [{ g: lathe([[0, 0], [1.15, .02], [1.18, .22], [.5, .42], [.28, .75], [.3, 1.35], [.62, 1.55], [1.3, 2.05], [1.68, 2.8], [1.8, 3.75], [1.66, 3.8], [1.52, 3.1], [1.0, 2.5], [0, 2.3]], 56), c: GD, m: "gold" },
        { g: torus(1.74, .09, 10, 64), c: 0xfff0b0, p: [0, 3.76, 0], r: [PI / 2, 0, 0], m: "gold" }, { g: torus(.34, .1, 8, 32), c: GD, p: [0, 1.05, 0], r: [PI / 2, 0, 0], m: "gold" }];
      [-1, 1].forEach(function (s) { parts.push({ g: tube([[s * 1.62, 3.45, 0], [s * 2.65, 3.4, 0], [s * 2.6, 2.4, 0], [s * 1.9, 1.95, 0], [s * 1.15, 1.95, 0]], .14, 36, 12), c: GD, m: "gold" }); });
      parts.push({ g: extrude(rrect(3.4, 1.35, .2), 2.6, .12), c: rgbHex(th.sky[0]), c2: 0x0a0818, y0: -1.4, y1: 0, p: [0, -.72, 0], m: "gloss" }, { g: box(3.75, .22, 2.95), c: GD, p: [0, -.04, 0], m: "gold", flat: true }, { g: box(3.75, .26, 2.95), c: GD, p: [0, -1.45, 0], m: "gold", flat: true });
      var mesh = new THREE.Mesh(merge(parts), mat); mesh.frustumCulled = false; g.add(mesh);
      var tex = canvasTex(320, 96, function (c, w, h) { c.fillStyle = "#1a1004"; c.fillRect(0, 0, w, h); c.strokeStyle = "#ffc848"; c.lineWidth = 6; c.strokeRect(4, 4, w - 8, h - 8); words(c, "BEATEN", w / 2, h / 2 + 2, 50, "#ffd96a", "900"); });
      var plq = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .78), basic(0xf4ecd8, { map: tex })); plq.position.set(0, -.74, 1.45); g.add(plq);
      var star = new THREE.Mesh(extrude([[0, 1], [.24, .32], [.95, .31], [.38, -.12], [.59, -.81], [0, -.4], [-.59, -.81], [-.38, -.12], [-.95, .31], [-.24, .32]], .14, .04), basic(0xfff2b0)); star.scale.setScalar(.6); star.position.set(0, 3.0, 1.75); g.add(star);
      var halo = glowSprite(0xffc848, 9, .42); halo.position.set(0, 2.4, -.8); g.add(halo);
      var sparkle = glowSprite(0xffffff, 1.4, .9); sparkle.position.set(-1.2, 3.6, 1.4); g.add(sparkle);
      g.visible = false; scene.add(g); TR = { g: g, mat: mat, tex: tex, star: star, halo: halo, sparkle: sparkle };
      return TR;
    }
    function rgbHex(h) { var c = rgb(h); return ((c[0] * 255 * .8) << 16) | ((c[1] * 255 * .8) << 8) | (c[2] * 255 * .8); }
    function showTrophy(k, t) {          /* k = how far the cup has risen */
      var tr = trophy(); tr.g.visible = k > .001; if (!tr.g.visible) return;
      tr.g.position.set(0, lerp(-10, -3.55, outBack(k)), .4); tr.g.rotation.y = S.still ? 0 : sin(t * .5) * .32; tr.g.scale.setScalar(1.05);
      tr.star.rotation.y = S.still ? 0 : t * 1.6; tr.halo.material.opacity = .34 + (S.still ? 0 : .1 * sin(t * 2)); tr.sparkle.material.opacity = S.still ? .8 : max(0, sin(t * 3.1)) * .9;
    }

    /* ------------------------------------------------------------ state, camera */
    var S = { ph: 1, dead: 0, still: false, look: "trophy", atk: 0, hit: 0, surge: 0, party: 0, hp: 1, hpNow: 1, shake: 0, flash: 0, danger: 0, phShow: 1, kx: 0, kv: 0, cine: null, expo: 1, eyeK: 1, talk: 0 };
    var W = 2, H = 2, DPR = 1, inset = { top: 0, bottom: 0 }, bound = false, hidden = false, visible = true, raf = 0, frames = 0, drawn = 0, lost = false, T = 0, lastDraw = 0, dirty = 0, seq = 0, sentReady = 0, activeUntil = 0, partyT = 0;
    var step = soft ? 0 : 1, STEPS = [{ pr: .65 }, { pr: .9 }, { pr: 1.2 }, { pr: 1.5 }], tune = { n: 0, sum: 0, skip: 20, ceil: 3, ups: 0, downs: 0 };
    var cam = { dist: 24, ty: 0, aspect: 1 }, CV = { yaw: 0, pitch: 0, mul: 1, ty: 0 }, IN = { x: 0, y: 0, z: 0, sq: 0, ry: 0 };
    var rtScene = null, rtA = null, rtB = null, rtC = null, rtD = null, rtW = 0, rtH = 0, rtMS = false;
    var mBright = fsMat(BRIGHT_F, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uCut: { value: .78 } });
    var mBlur = fsMat(BLUR_F, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } });
    var mComp = fsMat(COMP_F, { tSrc: { value: null }, tB1: { value: null }, tB2: { value: null }, uFlash: { value: 0 }, uDanger: { value: 0 }, uShift: { value: 0 }, uExpo: { value: 1 }, uFlashCol: { value: v3(1, .95, .85) } });
    function target(w, h, depth, ms) { var o = { depthBuffer: !!depth, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, t = ms ? new THREE.WebGLMultisampleRenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o); if (ms) t.samples = 4; t.texture.generateMipmaps = false; return t; }
    function freeTargets() { [rtScene, rtA, rtB, rtC, rtD].forEach(function (t) { if (t) t.dispose(); }); rtScene = rtA = rtB = rtC = rtD = null; rtW = rtH = 0; }
    function resize() {
      if (W < 2 || H < 2) return;
      var pr = soft ? .62 : min(STEPS[step].pr, max(1, DPR));
      var w = max(2, Math.round(W * pr)), h = max(2, Math.round(H * pr)), big = w * h; if (big > 1500000) { var k = Math.sqrt(1500000 / big); w = Math.round(w * k); h = Math.round(h * k); }
      var ms = gl2 && !soft && step >= 2;
      if (w !== rtW || h !== rtH || ms !== rtMS) {
        freeTargets(); rtW = w; rtH = h; rtMS = ms; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
        rtScene = target(w, h, true, ms); var w4 = max(2, w >> 2), h4 = max(2, h >> 2), w8 = max(2, w >> 3), h8 = max(2, h >> 3);
        rtA = target(w4, h4); rtB = target(w4, h4); rtC = target(w8, h8); rtD = target(w8, h8);
      }
      PX.value = h / (2 * Math.tan(34 * PI / 360)); starMat.uniforms.uPx.value = max(.6, h / H);
      fit(); dirty = 2;
    }
    /* how far the camera stands for this shape of picture: the boss fills it */
    function fit() {
      var ins = S.cine && S.cineInset ? S.cineInset : inset;
      var th = Math.tan(17 * PI / 180), aspect = W / H, availH = max(40, H - ins.top - ins.bottom), wide = aspect > 2.1;
      var needH = wide ? 5.95 : 6.05, needW = 6.5, dh = needH / th * H / availH, dw = needW / (th * aspect);
      cam.dist = max(dh, dw); cam.aspect = aspect; cam.ty = -.05;
      camera.aspect = aspect; camera.setViewOffset(W, H, 0, (ins.bottom - ins.top) / 2, W, H);
    }
    function hideExtras(h) { if (B.hidden === h) return; B.hidden = h; for (var i = 0; i < B.extras.length; i++) B.extras[i].layers.set(h ? 1 : 0); }

    function phaseLook(dt) {
      var st = S, k = min(1, dt * 3), th = B.th, ph = st.ph;
      st.phShow += (ph - st.phShow) * (st.still ? 1 : k);
      var p = st.phShow, base = th.crackBase || 0, crack = p < 2 ? lerp(base, max(base, .55), p - 1) : lerp(max(base, .55), 1, p - 2);
      U.uCrack.value = crack * (1 - st.dead * .72);
      var rim = rgb(th.rim), mixR = clamp((p - 1) * .26, 0, .52);
      U.uRim.value.set(lerp(rim[0], 1, mixR), lerp(rim[1], .22, mixR), lerp(rim[2], .2, mixR)).multiplyScalar(1 - st.dead * .55);
      var ck = rgb(th.crack), mixC = clamp(p - 2, 0, 1) * .72; U.uCrackCol.value.set(lerp(ck[0], 1, mixC), lerp(ck[1], .14, mixC), lerp(ck[2], .2, mixC));
      var fill = rgb(th.sky[0]), hi = rgb(th.sky[2]); U.uFill.value.set(fill[0] * .5 + .04, fill[1] * .5 + .04, fill[2] * .5 + .08);
      U.uFog.value.set(fill[0] * .1 + .012, fill[1] * .1 + .012, fill[2] * .1 + .03); U.uEnvTint.value.set(hi[0] * .4 + .65, hi[1] * .4 + .65, hi[2] * .4 + .65);
      var e = rgb(th.eye), e2 = ph >= 3 ? [1, .2, .14] : ph === 2 ? [1, .66, .18] : e, blink = !st.still && (T + 1.3) % 5.2 < .12 ? .2 : 1, alive = 1 - st.dead, eyeK = st.eyeK == null ? 1 : st.eyeK;
      B.eyes.forEach(function (q) {
        var c = e2, ek = .14 + .86 * alive * eyeK;
        q.m.material.color.setRGB(min(1, c[0] * 1.05 + .12) * ek, min(1, c[1] * 1.05 + .1) * ek, min(1, c[2] * 1.05 + .1) * (ek + .01));
        q.halo.material.color.setRGB(c[0] * eyeK, c[1] * eyeK, c[2] * eyeK); q.m.scale.y = q.sy * blink; if (q.pupil) q.pupil.visible = alive * eyeK > .5;
      });
      B.halos.forEach(function (q) { q.s.material.opacity = q.op * alive * eyeK * (1 + st.atk * .4); });
      B.ambients.forEach(function (q) { q.p.material.uniforms.uOp.value = q.op * alive; });
      B.phased.forEach(function (q) {
        var on = ph >= q.ph && st.dead < .6 ? 1 : 0; q.k += (on - q.k) * (st.still ? 1 : min(1, dt * 2.6));
        q.o.visible = q.k > .02; if (q.o.isPoints) { q.o.material.uniforms.uSize.value = q.o.userData.size || (q.o.userData.size = q.o.material.uniforms.uSize.value); q.o.material.uniforms.uSize.value *= q.k; }
        else if (q.o.isSprite) q.o.material.opacity = q.k * .6 * alive; else q.o.scale.setScalar(max(.001, outBack(q.k)));
      });
    }

    /* ------------------------------------------------------------ cutscenes */
    var LEN = { intro: [6.2, 2.0], fall: [9.6, 2.8], stagger: [3.4, 1.7], strike: [3.2, 1.6], clash: [3.2, 1.6] };
    /* bosses with their own longer, film-length scenes */
    var LENK = { glacius: { intro: [8.2, 2.2], fall: [11.5, 3.0] }, examiner: { intro: [8.0, 2.2], fall: [11.0, 3.0] } };
    function lenFull(kind) { var d = LENK[B.key] && LENK[B.key][kind] || LEN[kind]; return d[0]; }
    function once(c, name, u, at) { if (!c.ev[name] && u >= at) { c.ev[name] = 1; return true; } return false; }
    /* tell the page a sound moment has arrived (boss.js plays it with boss-audio.js) */
    function cue(name) { try { self.postMessage({ t: "cue", cue: name }); } catch (e) { } }
    function camTo(yaw, pitch, mul, ty, k) { CV.yaw = lerp(CV.yaw, yaw, k); CV.pitch = lerp(CV.pitch, pitch, k); CV.mul = lerp(CV.mul, mul, k); CV.ty = lerp(CV.ty, ty, k); }
    function resetReveal() { U.uDissolve.value = 0; U.uCut.value.set(-99, 99); IN.x = IN.y = IN.z = IN.sq = IN.ry = 0; }
    function ringAt(color, to, dur, op) { var c = bossPoint(v3(0, 0, 0)); shockwave(c, color, 1, to, dur, op); }
    function startCine(kind, short, id) {
      clearFx(); resetReveal(); S.atk = S.hit = S.shake = S.flash = S.danger = S.surge = S.kx = S.kv = 0; S.eyeK = 1;
      if (kind === "intro" || kind === "fall") { S.dead = 0; S.party = 0; }
      S.cine = { kind: kind, id: id, t: 0, short: !!short, dur: (LENK[B.key] && LENK[B.key][kind] || LEN[kind])[short ? 1 : 0], ev: {} };
    }
    function endCine(skipped) {
      var c = S.cine; if (!c) return; S.cine = null;
      if (skipped) clearFx();
      resetReveal(); CV.yaw = CV.pitch = CV.ty = 0; CV.mul = 1; S.expo = 1; S.eyeK = 1; S.atk = S.hit = S.shake = S.danger = 0; if (skipped) S.flash = 0;
      if (c.kind === "fall") { S.dead = 1; S.look = "trophy"; S.party = skipped ? 0 : .5; }
      S.cineInset = null; fit();
      SW.m.visible = false; hideExtras(false); dirty = 2;
      self.postMessage({ t: "cineEnd", id: c.id, skipped: !!skipped });
    }
    /* the timelines. u = seconds along the full version; the short one runs the same story faster */
    function director(dt) {
      var c = S.cine, C = CAST[B.key], i, th = B.th, full = lenFull(c.kind), u, soften = c.short ? .45 : 1;
      c.t += dt;
      if (c.kind === "fall" && c.short) u = 1.55 + c.t / c.dur * (full - 1.55); else u = c.t / c.dur * full;
      if (c.kind === "intro") {
        S.expo = lerp(.45, 1, ease(seg(u, 0, 2.6)));
        var r = ease(seg(u, 2.45, 3.65)), rv = C.reveal, inside = 0;
        if (rv === "dissolve") { U.uDissolve.value = 1 - r; inside = 1 - r; }
        else if (rv === "up") { U.uCut.value.set(-99, lerp(-6.2, 9, seg(u, 2.2, 3.8))); inside = 1 - seg(u, 3.0, 3.8); }
        else if (rv === "down") { U.uCut.value.set(lerp(9, -6.5, seg(u, 2.2, 3.8)), 99); inside = 1 - seg(u, 3.0, 3.8); }
        else if (rv === "rise") { var p = seg(u, 2.1, 3.75); IN.y = lerp(-13, 0, ease(p)); U.uCut.value.x = -5.6; inside = 1 - p; if (u > 2.1 && u < 3.7) S.shake = max(S.shake, .3); }
        else if (rv === "drop") { var p2 = seg(u, 2.7, 3.4); IN.y = lerp(17, 0, p2 * p2); IN.sq = sin(seg(u, 3.4, 3.95) * PI) * .2; inside = 1 - p2; if (once(c, "land", u, 3.4)) { S.shake = 1; shockwave(v3(0, -5.3, 1), th.rim, 1, 14, .9, .8, 0, true); burst(v3(0, -4.8, 1), 0x2a2aff, 90, 7, .5, 1.3, [0, -5, 0]); cue("land"); } }
        else if (rv === "swoop") { var p3 = ease(seg(u, 1.9, 3.7)); IN.z = lerp(-60, 0, p3); IN.y = lerp(10, 0, p3); IN.ry = (1 - p3) * -1.4; inside = 1 - p3; }
        else { var p4 = ease(seg(u, 1.7, 3.7)); IN.y = lerp(14, 0, p4); inside = 1 - p4; }
        hideExtras(rv === "dissolve" ? r < .72 : rv === "up" || rv === "down" ? u < 3.35 : rv === "swoop" ? u < 1.9 : rv === "rise" ? u < 2.9 : u < 1.7);
        B.holder.visible = rv === "drop" ? u > 2.7 : rv === "rise" ? u > 2.05 : rv === "swoop" ? u > 1.9 : u > 2.0;
        /* the study things fly in and sink into it */
        SW.m.visible = u < 4.2;
        if (SW.m.visible) {
          var bliz = C.intro === "blizzard";
          for (i = 0; i < SW.n; i++) {
            var s = SW.seed[i], dl;
            if (bliz) { var ty = SW.target[i].y, band = ty < -2.2 ? 0 : ty < -.3 ? 1 : ty < 1.2 ? 2 : 3; dl = band * .7 + s[3] * .12; }        /* the Frost Warden slams together in four parts: legs, body, arms, head */
            else dl = C.intro === "pile" || C.intro === "stack" ? clamp((SW.target[i].y + 5.5) / 11, 0, 1) * 1.1 + s[3] * .2 : s[3] * 1.05;
            inbound(C.intro, i, seg(u, .25 + dl, (bliz ? 1.15 : 2.45) + dl * (bliz ? 1 : .75)), u, P1);
            put(i, P1.x, P1.y, P1.z, P1.rx, P1.ry, P1.rz, P1.s * (1 - seg(u, (bliz ? 3.55 : 3.0) + s[4] * .4, (bliz ? 4.0 : 3.55) + s[4] * .4)));
          }
          SW.m.instanceMatrix.needsUpdate = true;
        }
        if (once(c, "flash", u, 3.6)) { S.flash = .34 * soften; ringAt(0xffffff, 13, .8, .7); ringAt(th.rim, 17, 1.2, .8); burst(bossPoint(v3(0, 0, 0)), th.rim, 120, 8, .34, 1.5, [0, -1.5, 0]); cue("flash"); }
        if (once(c, "roar", u, 4.0)) { S.atk = 1; S.shake = .8; S.kv -= 4; ringAt(th.crack, 14, .9, .55); cue("roar"); }
        /* The Blank-Out's own arrival: frost spreads, the body locks together from the legs up, a chime for each
           part, the eyes light last, then one heavy frozen step and a wave of mist */
        if (B.key === "examiner" && !c.short) {
          /* the Final Examiner, in four shots: the symbols rise from the floor in violet dark · the golden
             ring forms behind him · his staff rises, close · the constellation, wide */
          if (u < 2.0) camTo(-.4, -.3, 2.7, -3.4 + u * .3, u < .12 ? 1 : .1);
          else if (u < 4.2) { if (once(c, "xm2", u, 2.0)) { CV.yaw = .9; CV.pitch = .15; CV.mul = 1.55; CV.ty = .9; } camTo(.9 - (u - 2) * .08, .15, 1.55 - (u - 2) * .1, .9 - (u - 2) * .12, .12); }
          else if (u < 5.6) { if (once(c, "xm3", u, 4.2)) { CV.yaw = -.1; CV.pitch = .03; CV.mul = .62; CV.ty = 1.7; } camTo(-.1, .03, .62, 1.7, .14); }
          else { if (once(c, "xm4", u, 5.6)) { CV.yaw = .55; CV.pitch = .09; CV.mul = 1.4; CV.ty = .9; } camTo(.55 - (u - 5.6) * .06, .09, 1.4 - (u - 5.6) * .1, .9, .1); }
        } else if (B.key === "glacius" && !c.short) {
          /* The Frost Warden, like a film: the arena dims and rumbles, frost spreads and crackles, the body
             slams together piece by piece (legs, body, arms, head), one beat of silence, the eyes snap open,
             and a single heavy step rolls a wave of mist at the camera */
          if (once(c, "gRumble", u, .05)) { cue("rumble"); shockwave(v3(0, -5.4, 0), 0x9fe8ff, .5, 17, 2.6, .5, 0, true); }
          if (once(c, "gCrack", u, .6)) { cue("crack"); burst(v3(0, -5.2, 1.5), 0xcfeaff, 70, 5, .4, 1.6, [0, 1.5, 0]); }
          if (once(c, "gLegs", u, 1.2)) { cue("slam"); S.shake = max(S.shake, .5); burst(v3(0, -4.6, 1), 0x9fe8ff, 60, 5, .4, 1.4, [0, 1, 0]); }
          if (once(c, "gTorso", u, 1.9)) { cue("slam"); S.shake = max(S.shake, .55); burst(v3(0, -2, 1), 0xcfeaff, 70, 5, .42, 1.5, [0, 1, 0]); }
          if (once(c, "gArms", u, 2.6)) { cue("slam"); S.shake = max(S.shake, .6); burst(v3(0, 0, 1), 0xcfeaff, 80, 5.5, .45, 1.5, [0, 1, 0]); }
          if (once(c, "gHead", u, 3.3)) { cue("slam"); cue("chime"); S.shake = max(S.shake, .65); burst(v3(0, 2.4, 1), 0xffffff, 80, 5, .4, 1.4, [0, 1, 0]); }
          if (once(c, "gEyes", u, 4.6)) { cue("eyes"); flashAt(bossPoint(v3(0, 3.3, .8)), 0x9ff4ff, 4.5, .6); ringAt(0x9fe8ff, 12, .8, .6); }
          if (once(c, "gStep", u, 5.9)) { cue("step"); S.shake = 1; shockwave(v3(0, -5.3, 1), 0x9fe8ff, 1, 16, 1.1, .75, 0, true); burst(v3(0, -5, 1.5), 0xd8f4ff, 150, 9, .5, 2.0, [0, .4, 0]); burst(v3(0, -4, 3), 0xffffff, 90, 7, .45, 1.6, [0, .6, 0]); }
          S.eyeK = ease(seg(u, 4.6, 4.75));
        } else if (B.key === "chronos" && !c.short) {
          /* The Deadline King: his notes rain down and stack into a throne, the DUE stamp slams twice,
             the crown drops on last with a golden chime */
          if (once(c, "kNotes", u, .05)) { cue("wind"); burst(v3(0, 4, 0), 0xffe98a, 70, 5, .4, 2.0, [0, -2, 0]); }
          if (once(c, "kStamp1", u, 1.1)) { cue("step"); S.shake = max(S.shake, .35); flashAt(v3(0, -1.5, 1.6), 0xe0344a, 5, .5); }
          if (once(c, "kStamp2", u, 1.9)) { cue("step"); S.shake = max(S.shake, .45); flashAt(v3(0, -1.5, 1.6), 0xe0344a, 6, .55); shockwave(v3(0, -5.3, 1), 0xe0344a, 1, 13, .9, .6, 0, true); }
          if (once(c, "kCrown", u, 3.85)) { cue("chime"); flashAt(bossPoint(v3(0, 2.6, 0)), 0xffd45a, 4.5, .7); ringAt(0xffd45a, 12, .9, .7); }
          S.eyeK = ease(seg(u, 3.8, 4.05));
        } else if (B.key === "spider" && !c.short) {
          /* The Shortcut Bot: its parts click into place one by one, the antenna light blinks on,
             and its screen boots up with a flicker */
          if (once(c, "sBoot", u, .05)) { cue("wind"); }
          if (once(c, "sClick1", u, .9)) { cue("chime"); }
          if (once(c, "sClick2", u, 1.5)) { cue("chime"); }
          if (once(c, "sClick3", u, 2.2)) { cue("chime"); }
          if (once(c, "sScreen", u, 3.7)) { cue("eyes"); flashAt(bossPoint(v3(0, .4, 1.6)), 0x2affc0, 4, .5); }
          if (once(c, "sBlink", u, 4.05)) { flashAt(bossPoint(v3(0, 3.4, -.6)), 0xff4040, 3, .5); }
          S.eyeK = ease(seg(u, 3.65, 3.95));
        } else if (B.key === "mole" && !c.short) {
          /* The Snooze Sloth: it lowers itself from above, yawns once (wide and slow), then its eyes
             almost open. Almost. */
          if (once(c, "mYawn", u, .8)) { cue("wind"); }
          if (once(c, "mNote", u, 1.8)) { cue("chime"); }
          if (once(c, "mEyes", u, 3.85)) { cue("eyes"); }
          S.eyeK = .35 + ease(seg(u, 3.7, 4.0)) * .55;
        } else if (B.key === "entropy" && !c.short) {
          /* The Scatterstorm: pages spiral, a shadow crosses the floor, the bird dives through, and its
             feathers light up one by one */
          if (once(c, "eShadow", u, .05)) { cue("wind"); shockwave(v3(0, -5.4, 0), 0x7fd8ff, .5, 15, 2.0, .5, 0, true); }
          if (once(c, "eF1", u, .9)) { cue("chime"); flashAt(bossPoint(v3(-1.5, 1, 1)), CAST[B.key].tint[1] || 0xff5ca8, 2.5, .4); }
          if (once(c, "eF2", u, 1.5)) { cue("chime"); flashAt(bossPoint(v3(1.5, 1, 1)), 0x5cff8a, 2.5, .4); }
          if (once(c, "eF3", u, 2.1)) { cue("chime"); flashAt(bossPoint(v3(0, 2, 1)), 0x4ad8ff, 2.5, .4); }
          if (once(c, "eCall", u, 3.9)) { cue("eyes"); burst(bossPoint(v3(0, 1, 1)), 0xfff04a, 60, 5, .3, 1.4, [0, -1, 0]); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "hydra" && !c.short) {
          /* The Scroll Serpent: the papers swirl into a coil, the rattle shakes, the red cross tongue flicks out */
          if (once(c, "hCoil", u, .05)) { cue("wind"); shockwave(v3(0, -5.4, 0), 0xf4e6b0, .5, 14, 2.0, .5, 0, true); }
          if (once(c, "hRattle", u, 1.6)) { cue("chime"); S.shake = max(S.shake, .3); }
          if (once(c, "hTongue", u, 3.85)) { cue("eyes"); flashAt(bossPoint(v3(0, 2.4, 1.2)), 0xc01c3a, 3, .5); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "kraken" && !c.short) {
          /* The Careless Kraken: a book appears in a pool of purple light, opens by itself, crosses float
             out, and the tentacles rise one by one */
          if (once(c, "kBook", u, .05)) { cue("wind"); shockwave(v3(0, -5.4, 0), 0x7dfcff, .5, 13, 2.2, .5, 0, true); }
          if (once(c, "kOpen", u, 1.1)) { cue("chime"); flashAt(bossPoint(v3(0, 0, 1.5)), 0x62a8ff, 3.5, .6); }
          if (once(c, "kT1", u, 1.8)) { cue("chime"); }
          if (once(c, "kT2", u, 2.5)) { cue("chime"); }
          if (once(c, "kEyes", u, 3.85)) { cue("eyes"); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "ghost" && !c.short) {
          /* Sir Forget-a-Lot: faded cards rise like mist, the ghost fades in, and he draws his great eraser */
          if (once(c, "gMist", u, .05)) { cue("wind"); burst(v3(0, -4, 1), 0xbdfff0, 80, 3.5, .5, 2.4, [0, .8, 0]); }
          if (once(c, "gFade", u, 2.0)) { cue("chime"); }
          if (once(c, "gDraw", u, 3.85)) { cue("eyes"); flashAt(bossPoint(v3(1.6, .8, 1)), 0x8afff0, 3, .5); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "dragon" && !c.short) {
          /* The Distraction Dragon: the cards rush past and freeze, a green spark jumps between them,
             and the dragon lands in their orbit */
          if (once(c, "dRush", u, .05)) { cue("wind"); }
          if (once(c, "dSpark", u, 1.4)) { cue("chime"); flashAt(bossPoint(v3(0, 1, 1)), 0x7fe3a8, 3.5, .5); }
          if (once(c, "dLand", u, 3.6)) { cue("land"); S.shake = max(S.shake, .5); shockwave(v3(0, -5.3, 1), 0x7fe3a8, 1, 13, .9, .6, 0, true); }
          S.eyeK = ease(seg(u, 3.7, 3.95));
        } else if (B.key === "quadratica" && !c.short) {
          /* Queen Quadratica: the pencils fly their parabolas, she descends, and her crown glows */
          if (once(c, "qPens", u, .05)) { cue("wind"); }
          if (once(c, "qCrown", u, 3.85)) { cue("chime"); flashAt(bossPoint(v3(0, 3, 0)), 0xff8ed4, 3.5, .6); ringAt(0xff8ed4, 11, .9, .6); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "magmar" && !c.short) {
          /* The Cramosaurus: the books pile up, then the pile catches its study-fire glow */
          if (once(c, "mPile", u, .05)) { cue("wind"); }
          if (once(c, "mGlow1", u, 2.0)) { cue("chime"); }
          if (once(c, "mFire", u, 3.85)) { cue("eyes"); burst(bossPoint(v3(0, -2, 1)), 0xff8228, 90, 5, .4, 1.6, [0, 1.5, 0]); }
          S.eyeK = ease(seg(u, 3.75, 4.0));
        } else if (B.key === "examiner" && !c.short) {
          if (once(c, "xRumble", u, .05)) { cue("wind"); S.expo = .5; shockwave(v3(0, -5.4, 0), 0xa08cff, .5, 15, 2.4, .5, 0, true); }
          if (once(c, "xSym1", u, .8)) { cue("chime"); burst(v3(0, -4.8, 1), 0xa08cff, 60, 4, .4, 1.8, [0, 1.5, 0]); }
          if (once(c, "xSym2", u, 1.6)) { cue("chime"); burst(v3(0, -3.5, 1), 0xffd45a, 50, 4, .35, 1.6, [0, 1.5, 0]); }
          if (once(c, "xRing", u, 2.6)) { cue("chime"); ringAt(0xffd45a, 12, 1.1, .7); }
          if (once(c, "xStaff", u, 4.6)) { cue("eyes"); flashAt(bossPoint(v3(1.4, 2.6, 1)), 0xffd45a, 4, .7); S.expo = 1; }
          if (once(c, "xConst", u, 6.2)) { cue("roar"); ringAt(0xa08cff, 14, 1.0, .6); burst(bossPoint(v3(0, 1, 1)), 0xf0eaff, 100, 5, .35, 1.8, [0, -1, 0]); }
          S.eyeK = ease(seg(u, 4.5, 4.75));
        } else S.eyeK = 1;
        var h = C.hero;
        CV.yaw = CV.pitch = CV.ty = 0; CV.mul = 1;
        if (B.key === "glacius" && !c.short) {
          /* the Frost Warden, in four shots: close on the frozen floor · low angle while the body slams
             together · the face as the eyes snap open · wide, the step and the wave of mist */
          if (u < 2.0) camTo(.5, -.3, 2.7, -3.4 + u * .3, u < .12 ? 1 : .1);
          else if (u < 4.0) { if (once(c, "mv2", u, 2.0)) { CV.yaw = -1.1; CV.pitch = .16; CV.mul = 1.55; CV.ty = .9; } camTo(-1.1 + (u - 2) * .1, .16, 1.55 - (u - 2) * .12, .9 - (u - 2) * .15, .12); }
          else if (u < 5.4) { if (once(c, "mv3", u, 4.0)) { CV.yaw = .1; CV.pitch = .03; CV.mul = .62; CV.ty = 1.7; } camTo(.1, .03, .62, 1.7, .14); }
          else { if (once(c, "mv4", u, 5.4)) { CV.yaw = -.65; CV.pitch = .09; CV.mul = 1.4; CV.ty = .9; } camTo(-.65 + (u - 5.4) * .07, .09, 1.4 - (u - 5.4) * .1, .9, .1); }
        } else {
          var a = ease(seg(u, 0, 3.5)); camTo(lerp(C.cam[0], h * .5, a), lerp(C.cam[1], 0, a), lerp(C.cam[2], 1.02, a), lerp(C.cam[3], 0, a), 1);
          camTo(h, -.08, .9, .25, ease(seg(u, 3.5, 4.5)));
          camTo(0, 0, 1, 0, ease(seg(u, 5.0, 6.2)));
        }
        CV.yaw *= c.short ? .5 : 1;
      } else if (c.kind === "fall") {
        S.expo = 1;
        var h2 = C.hero;
        var spk = B.key;
        if (spk === "glacius" && !c.short) {
          if (once(c, "fgHold", u, 2.9)) IN.y -= .8;
          if (once(c, "fgCrystal", u, 7.2)) { cue("crystal"); flashAt(v3(0, .6, 1), 0x9fe8ff, 3.5, 1.1); }
        } else if (spk === "kraken" && !c.short) {
          /* The Careless Kraken: the red crosses turn green — every mistake corrected */
          if (once(c, "fkFix", u, 2.15)) { burst(bossPoint(v3(0, 0, 1.2)), 0x2aff80, 110, 6, .42, 2.0, [0, -1, 0]); cue("chime"); }
        } else if (spk === "dragon" && !c.short) {
          /* The Distraction Dragon: the cards align into one calm green flash */
          if (once(c, "fdFocus", u, 2.15)) { burst(bossPoint(v3(0, 0, 1.2)), 0x7fe3a8, 110, 6, .42, 2.0, [0, -1, 0]); cue("chime"); }
        } else if (spk === "examiner" && !c.short) {
          /* The Final Examiner: he bows with respect, and his ring separates into arcs that form a crown */
          if (once(c, "fxBow", u, 2.9)) IN.y -= .8;
          if (once(c, "fxArcs", u, 3.6)) { ringAt(0xffd45a, 13, 1.1, .8); burst(bossPoint(v3(0, 2, 1)), 0xffd45a, 130, 6, .42, 2.2, [0, -1, 0]); cue("chime"); }
          if (once(c, "fxCrown2", u, 7.2)) { cue("crystal"); flashAt(bossPoint(v3(0, 2.4, 1)), 0xffd45a, 4, 1.0); }
        } else if (spk === "chronos" && !c.short) {
          /* The Deadline King: the crown tumbles off */
          if (once(c, "fkTumble", u, 2.1)) { flashAt(bossPoint(v3(0, 3, .6)), 0xffd45a, 4, .7); cue("chime"); }
        } else if (spk === "spider" && !c.short) {
          /* The Shortcut Bot: its screen flickers and powers down */
          if (once(c, "fsOff", u, 2.1)) { S.expo = .6; flashAt(bossPoint(v3(0, .4, 1.6)), 0xff4040, 3.5, .6); }
          if (once(c, "fsOff2", u, 2.7)) { S.expo = 1; cue("chime"); }
        } else if (spk === "hydra" && !c.short) {
          /* The Scroll Serpent: it uncoils into the papers it was made of */
          if (once(c, "fhUncoil", u, 2.1)) { burst(bossPoint(v3(0, -2, 1)), 0xf4e6b0, 120, 7, .4, 2.2, [0, 1, 0]); cue("chime"); }
        } else if (spk === "entropy" && !c.short) {
          /* The Scatterstorm: its feathers settle into a neat floating book */
          if (once(c, "feBook", u, 2.15)) { burst(bossPoint(v3(0, 0, 1.2)), 0xffffff, 120, 6, .42, 2.0, [0, -1, 0]); cue("chime"); }
        } else if (spk === "ghost" && !c.short) {
          /* Sir Forget-a-Lot: he fades politely away */
          if (once(c, "fgFade", u, 2.1)) { burst(bossPoint(v3(0, 0, 1)), 0xbdfff0, 90, 4, .5, 2.4, [0, 1, 0]); cue("chime"); }
        } else if (spk === "quadratica" && !c.short) {
          /* Queen Quadratica: her gown opens into pink arcs */
          if (once(c, "fqArcs", u, 2.1)) { ringAt(0xff8ed4, 12, 1.0, .7); cue("chime"); }
        } else if (spk === "magmar" && !c.short) {
          /* The Cramosaurus: its study-fire burns out to embers */
          if (once(c, "fmEmber", u, 2.1)) { burst(bossPoint(v3(0, -2, 1)), 0xff8228, 90, 4, .5, 2.4, [0, 1.5, 0]); cue("chime"); }
        } else if (spk === "mole" && !c.short) {
          /* The Snooze Sloth: it simply falls asleep, at last */
          if (once(c, "fmSleep", u, 2.1)) { burst(bossPoint(v3(0, 1, 1)), 0xc9a2ff, 70, 3, .5, 2.6, [0, 1, 0]); cue("chime"); }
        }
        var hEnd = spk === "glacius" || spk === "examiner" ? 3.4 : 1.9, movie = (spk === "glacius" || spk === "examiner") && !c.short;
        var mov = spk === "glacius" || spk === "examiner", h1t = mov ? .3 : .12, h2t = mov ? 1.3 : .62, h3t = mov ? 2.3 : 1.12;
        if (u < hEnd) {
          if (once(c, "h1", u, h1t)) { S.hit = 1; S.kv += 7; S.shake = .7; burst(bossPoint(v3(1.5, 1, 1)), 0xffd25a, 50, 6, .34, 1.0); cue("hit1"); }
          if (once(c, "h2", u, h2t)) { S.hit = 1; S.kv += 8; S.shake = .8; burst(bossPoint(v3(-1.8, -.5, 1)), 0x6ae8ff, 60, 6, .34, 1.0); cue("hit2"); }
          if (once(c, "h3", u, h3t)) { S.hit = 1; S.kv += 9; S.shake = 1; burst(bossPoint(v3(0, .5, 1.5)), 0xffffff, 80, 7, .36, 1.1); cue("hit3"); }
          U.uCrack.value = 1 + u * .9 * (spk === "glacius" ? .45 : 1); U.uCrackCol.value.set(1, .92, .66);
          IN.x = sin(u * 57) * .22 * seg(u, .1, hEnd);
          IN.y = -sin(seg(u, .2, mov ? 2.7 : 1.7) * PI) * .5;
          if (!movie) { CV.yaw = CV.pitch = CV.ty = 0; CV.mul = 1; camTo(h2 * .8, -.05, .76, .3, ease(seg(u, 0, 1.6))); }
          else camTo(h2 * .7, .04, .68, .6, ease(seg(u, 0, 2.4)));
          if (u > hEnd - .35) S.flash = max(S.flash, seg(u, hEnd - .35, hEnd) * .45);
          hideExtras(false); B.holder.visible = true; SW.m.visible = false;
        }
        if (once(c, "break", u, hEnd)) { var cp = bossPoint(v3(0, 0, 0)); burst(cp, th.crack, 240, 9, .5, 2.6, [0, -2.5, 0]); burst(cp, 0xffd25a, 160, 6.5, .42, 3.0, [0, -1.6, 0]); ringAt(0xffffff, 17, 1.0, .8); ringAt(th.rim, 13, 1.3, .8); shockwave(v3(0, -5.3, 0), 0xffd25a, 1, 18, 1.4, .8, .15, true); flashAt(cp, 0xfff0c8, 10, .7); S.flash = .36; S.shake = 1; S.kv = 0; cue("break"); }
        if (u >= hEnd) {
          U.uCrack.value = 1.6; U.uCrackCol.value.set(1, .92, .66);
          var d = seg(u, hEnd, hEnd + .45); U.uDissolve.value = d * 1.05; hideExtras(true); B.holder.visible = d < 1;
          var k = seg(u, mov ? 6.8 : 5.2, mov ? 8.8 : 7.3);
          if (k <= 0) { for (i = 0; i < SW.n; i++) { outbound(C.fall, i, (u - hEnd), P1); put(i, P1.x, P1.y, P1.z, P1.rx, P1.ry, P1.rz, seg(u, hEnd, hEnd + .2)); } SW.m.instanceMatrix.needsUpdate = true; SW.m.visible = true; }
          else swarmSign(T, k);
          if (once(c, "shimmer", u, mov ? 3.7 : 2.3)) cue("shimmer");
          if (!movie) {
            CV.yaw = h2 * .8; CV.pitch = -.05; CV.mul = .76; CV.ty = .3;
            camTo(-h2, .2, 1.16, -.5, ease(seg(u, 2.0, 4.6)));
            camTo(h2 * .25, -.04, 1.02, .2, ease(seg(u, 5.0, 7.4)));
            camTo(0, -.02, .96, .2, ease(seg(u, 7.6, 9.6)));
          } else {
            /* the melt: the camera lifts slowly away and up, then closes on the one crystal that stays */
            camTo(-h2 * .9, .3, 1.45, -.7, ease(seg(u, hEnd, 6.2)));
            camTo(h2 * .2, -.02, .72, .45, ease(seg(u, 6.6, 8.4)));
            camTo(0, 0, 1, .2, ease(seg(u, 9.8, 11.4)));
          }
          if (once(c, "cup", u, mov ? 8.5 : 6.7)) { S.flash = .22; S.party = 1; ringAt(0xffd25a, 15, 1.2, .8); burst(v3(0, 0, 1), 0xffd25a, 170, 8, .34, 2.4, [0, -2.2, 0]); cue("cup"); }
        }
      } else {
        /* the short ones at the end of an attack */
        var h3 = C.hero, mid = sin(seg(u, 0, full) * PI);
        CV.yaw = CV.pitch = CV.ty = 0; CV.mul = 1;
        if (c.kind === "stagger") {
          camTo(h3 * .9, -.06, .84, .2, ease(mid * 1.3));
          if (once(c, "v1", u, .15)) doHit(1, 2); if (once(c, "v2", u, .75)) doHit(1, 4); if (once(c, "v3", u, 1.35)) doHit(1, 6);
          if (once(c, "big", u, 2.0)) { S.hit = 1; S.kv += 11; S.shake = 1; S.flash = .3; ringAt(0xffffff, 13, .8, .8); burst(bossPoint(v3(0, 0, 1)), 0xffd25a, 110, 8, .4, 1.6, [0, -4, 0]); cue("stagger"); }
          if (u > 2.0) IN.ry = sin(seg(u, 2.0, 3.0) * PI) * .35;
        } else if (c.kind === "strike") {
          camTo(h3 * .6, -.14, .86, .7, ease(mid * 1.3));
          if (once(c, "roar", u, .15)) { S.atk = 1; S.shake = .9; ringAt(th.crack, 14, .9, .6); cue("strike"); }
          if (once(c, "s1", u, .95)) { doAttack(); cue("strike"); }
          if (once(c, "laugh", u, 2.1)) { S.atk = .85; S.shake = .4; }
        } else {
          camTo(h3 * .8, -.08, .86, .35, ease(mid * 1.3));
          if (once(c, "v1", u, .15)) { doHit(.8, 2); cue("hit1"); } if (once(c, "v2", u, .7)) { doHit(1, 3); cue("hit2"); }
          if (once(c, "s1", u, 1.6)) { doAttack(); cue("strike"); }
        }
        /* study things knocked off it, or thrown at the student */
        var t0 = c.kind === "stagger" ? 2.0 : c.kind === "strike" ? .95 : -1;
        SW.m.visible = t0 >= 0 && u > t0 && u < t0 + 1.25;
        if (SW.m.visible) {
          var tt = u - t0;
          for (i = 0; i < SW.n; i++) {
            if (i >= 34) { put(i, 0, -30, 0, 0, 0, 0, 0); continue; }
            if (c.kind === "stagger") { outbound("gravity", i, tt * 1.1, P1); put(i, P1.x, P1.y, P1.z, P1.rx, P1.ry, P1.rz, .8 * (1 - seg(tt, .8, 1.25))); }
            else { var s2 = SW.seed[i], p5 = clamp((tt - s2[3] * .3) / .75, 0, 1); TV.copy(near((s2[0] - .5) * 2.2, (s2[1] - .55) * 1.6, cam.dist * .35)); var st = SW.target[i]; put(i, lerp(st.x * .5, TV.x, p5), lerp(st.y * .5, TV.y, p5), lerp(1, TV.z, p5), tt * 9 * s2[2], tt * 7 * s2[4], tt * 5, p5 > 0 && p5 < 1 ? .55 : 0); }
          }
          SW.m.instanceMatrix.needsUpdate = true;
        }
      }
      if (c.t >= c.dur) endCine(false);
    }

    /* ------------------------------------------------------------ one step of the world */
    function update(dt) {
      var st = S, i;
      if (!st.still) T += dt; else T = 2.4;
      U.uTime.value = T;
      st.talk = max(0, (st.talk || 0) - dt); st.atk = max(0, st.atk - dt * 1.25); st.hit = max(0, st.hit - dt * 2.6); st.surge = max(0, st.surge - dt * .9); st.shake = max(0, st.shake - dt * 2.4); st.flash = max(0, st.flash - dt * 2.4); st.danger = max(0, st.danger - dt * 1.1); st.party = max(0, st.party - dt / 7);
      var h = min(dt, .033), n = Math.ceil(dt / .033) || 1; for (i = 0; i < n && i < 4; i++) { st.kv += (-st.kx * 70 - st.kv * 7) * h; st.kx += st.kv * h; }
      st.hpNow += (st.hp - st.hpNow) * (st.still ? 1 : min(1, dt * 1.6));
      phaseLook(dt);
      var c = st.cine, cupState = st.dead > .5 && st.look === "trophy" && !c;
      if (!c) { resetReveal(); st.expo = 1; }
      if (c) director(dt); c = st.cine; cupState = st.dead > .5 && st.look === "trophy" && !c;
      U.uDead.value = st.dead; U.uHit.value = st.still ? 0 : st.hit * st.hit; SHOW.value = clamp(1 - U.uDissolve.value * 1.4, 0, 1);
      U.uGlow.value = (1 - st.dead * .8) * (1 + st.atk * .5);
      /* the boss: breathing, turning to watch, pushed back by blows and by the health it has lost */
      var dead = st.dead, hold = B.holder, root = B.root;
      var back = (1 - st.hpNow) * 2.4, atkU = st.atk > 0 ? sin(clamp((1 - st.atk) * 1.5, 0, 1) * PI) : 0, calm = c && c.kind === "intro" ? .3 : 1;
      hold.position.set((st.still ? 0 : sin(T * .33) * .4 * (1 - dead) * calm + st.hit * sin(T * 70) * .16) + IN.x,
        (st.still ? 0 : sin(T * .9) * .22 * (1 - dead) * calm) + IN.y - dead * .6,
        -back - st.kx * 1.6 + atkU * 3.2 - dead * 2 + IN.z);
      var sc = .93 * (1 + sin(clamp(st.surge, 0, 1) * PI) * .13 + atkU * .05) * (1 - dead * .1) * (1 + (st.talk > 0 ? sin(T * 37) * .012 * min(1, st.talk) : 0));
      hold.scale.set(sc * (1 + IN.sq), sc * (1 - IN.sq), sc * (1 + IN.sq));
      hold.rotation.set(atkU * .2 - st.kx * .16 + dead * .16, (st.still ? .12 : sin(T * .27) * .2 * (1 - dead) * calm) + IN.ry + dead * .3 + (st.talk > 0 ? sin(T * 43) * .014 * min(1, st.talk) : 0), dead * .2 + (st.still ? 0 : sin(T * .5) * .02) + st.kx * .04);
      var breathe = st.still ? 0 : sin(T * 1.9) * .014 * (1 - dead); root.scale.set(1 - breathe * .7, 1 + breathe, 1 - breathe * .7); root.position.y = breathe * 3;
      var sdt = dt * (1 - dead * .9), tst = { ph: st.ph, atk: atkU, hit: st.hit, dead: dead, still: st.still, surge: st.surge };
      for (i = 0; i < B.follow.length; i++) { var f = B.follow[i]; f.g.rotation.x -= f.ax; f.g.rotation.z -= f.az; }
      for (i = 0; i < B.ticks.length; i++) B.ticks[i](T, st.still ? 0 : sdt, tst);
      for (i = 0; i < B.follow.length; i++) {       /* heads, arms and tails come after the body, and swing past */
        var q = B.follow[i]; for (var j = 0; j < n && j < 4; j++) { q.v += ((st.kx - q.x) * 55 - q.v * 5) * h; q.x += q.v * h; }
        var lag = st.still ? 0 : (q.x - st.kx) * q.amt, idle = st.still ? 0 : sin(T * 1.25 + i * 1.7) * .018 * q.amt * (1 - dead);
        q.ax = clamp(lag * .55, -.4, .4) + idle; q.az = clamp(lag * .3 * q.side, -.3, .3); q.g.rotation.x += q.ax; q.g.rotation.z += q.az;
      }
      if (c) { /* the director has decided what is seen */ }
      else { hideExtras(false); B.holder.visible = !cupState; SW.m.visible = false; if (cupState) swarmSign(st.still ? 0 : T, 1); }
      if (cupState) showTrophy(1, T); else if (c && c.kind === "fall") { var fu = c.short ? 1.55 + c.t / c.dur * (lenFull("fall") - 1.55) : c.t / c.dur * lenFull("fall"); showTrophy(seg(fu, 5.6, 7.1), T); } else if (TR) TR.g.visible = false;
      /* shadow, floor, light shafts, pages far off */
      var high = clamp((hold.position.y + 1) / 10, 0, 1); shadow.position.set(hold.position.x, -5.5, hold.position.z * .6); shadow.scale.set(11 * (1 - high * .5), 6 * (1 - high * .5), 1); shadow.visible = B.holder.visible && !cupState; shadowMat.opacity = (1 - high) * (1 - U.uDissolve.value);
      if (cupState) { shadow.visible = true; shadow.position.set(0, -5.5, .4); shadow.scale.set(5.5, 3, 1); shadowMat.opacity = .9; }
      for (i = 0; i < drifting.length; i++) { var d = drifting[i], u = (d.y + T * .012 * (1 + d.s * .3)) % 1, spread = (cam.dist - d.z) * .31 * cam.aspect; d.m.position.set(d.x * max(10, spread), -7 + u * 18, d.z); d.m.rotation.set(sin(T * .3 + d.k) * .5, T * .12 + d.k, sin(T * .21 + d.k) * .6); d.m.scale.setScalar(d.s); }
      for (i = 0; i < shafts.length; i++) shafts[i].rotation.z = (i - 1) * .42 + (st.still ? 0 : sin(T * .23 + i * 2) * .07);
      var tr = rgb(B.th.sky[2]), warn = st.ph === 3 ? .45 : st.ph === 2 ? .2 : 0, fall = c && c.kind === "fall" ? seg(c.t / c.dur, .2, .7) : 0, win = max(st.dead, fall);
      tintU.value.set(lerp(lerp(tr[0], 1, warn), 1, win), lerp(lerp(tr[1], .2, warn), .76, win), lerp(lerp(tr[2], .18, warn), .28, win));
      starMat.uniforms.uTime.value = T;
      winG.visible = win > .02; if (winG.visible) { rays.material.opacity = win * .06; rays.rotation.z = st.still ? .12 : T * .09; winDust.material.uniforms.uOp.value = win; }
      /* gold rain while the win is celebrated */
      if (st.party > 0 && !st.still) { partyT -= dt; if (partyT <= 0) { partyT = .34; var pos = v3((Math.random() - .5) * cam.dist * .5 * cam.aspect, 2 + Math.random() * 4, (Math.random() - .5) * 4); burst(pos, [0xffd25a, 0x6ae8ff, 0xff8ad0, 0xffffff][(Math.random() * 4) | 0], 44, 3.2, .26, 1.8, [0, -2.4, 0]); } }
      for (i = fx.length - 1; i >= 0; i--) { var e = fx[i]; if (!e) continue; e.t += dt; if (e.t < 0) continue; var w = e.t / e.dur; if (w >= 1) { if (e.end) e.end(); fx.splice(i, 1); } else e.update(w); }
      /* the camera: a slow sway, the cutscene's moves, a shake at a blow */
      var yaw = (st.still ? .06 : sin(T * .19) * .12 * (c ? .3 : 1)) + CV.yaw, pitch = .055 + (st.still ? 0 : sin(T * .15) * .03) + CV.pitch;
      var dist = cam.dist * CV.mul * (1 - sin(clamp(st.surge, 0, 1) * PI) * .08), ty = cam.ty + CV.ty;
      var sh = st.still ? 0 : st.shake, sx = sh * sin(T * 83) * .42, sy = sh * cos(T * 67) * .3;
      camera.position.set(sin(yaw) * cos(pitch) * dist + sx, ty + sin(pitch) * dist + sy, cos(yaw) * cos(pitch) * dist);
      if (camera.position.y < -5) camera.position.y = -5;
      camera.lookAt(sx * .5, ty + sy * .5, 0);
      U.uFar.value = dist + 1.5;
      sky.position.copy(camera.position); sky.rotation.y = T * .004;
    }
    function bossPoint(out) { var c = B.th.core; B.holder.updateMatrixWorld(true); out.set(c[0], c[1], c[2]); return B.holder.localToWorld(out); }

    /* ------------------------------------------------------------ blows */
    /* a right answer: flashcards fly up from the student and drive the boss back */
    function doHit(k, combo) {
      if (!B || S.still || S.dead > .5) return;
      var n = 2 + min(combo | 0, 4), color = combo >= 4 ? 0xff7ad0 : combo >= 2 ? 0xffb030 : 0x52c8ff, core = bossPoint(v3(0, 0, 0)), depth = cam.dist * .62;
      camera.updateMatrixWorld(true);
      for (var i = 0; i < n; i++) {
        var side = i % 2 ? 1 : -1, a = near(side * (.45 + Math.random() * .4), -1.05, depth), b = core.clone(); b.x += (Math.random() - .5) * 2.6; b.y += (Math.random() - .5) * 2.4;
        fly(a, b, 1.5 + Math.random() * 2.5, { tex: tCard, color: color, size: .85 + k * .35, dur: .46, delay: i * .055, side: side * (1 + Math.random() * 2) }, (function (b, first) {
          return function () {
            burst(b, color, first ? 50 + min(combo, 6) * 14 : 18, 6, .32, 1.0, [0, -5, 0]); flashAt(b, color, first ? 3.4 + k * 2 : 1.6, .3);
            if (!first) return; S.hit = min(1, .55 + k * .45); S.kv += 3 + k * 4 + min(combo, 5) * .4; S.shake = max(S.shake, .22 + k * .3); S.flash = max(S.flash, .07 + min(combo, 5) * .025);
            burst(b, B.th.rim, 34, 4.5, .28, 1.0, [0, -3, 0]); shockwave(b, 0xffffff, .3, 3.2 + k * 2.4 + min(combo, 5) * .5, .5, .7);
          };
        })(b, i === 0));
      }
      activeUntil = T + 1.8;
    }
    /* a miss: it lunges and strikes out at the student */
    function doAttack() {
      if (!B || S.still || S.dead > .5) return;
      S.atk = 1; S.kv -= 4;
      camera.updateMatrixWorld(true);
      var a = bossPoint(v3(0, 0, 0)), depth = cam.dist * .42;
      flashAt(a, B.th.crack, 7, .5);
      [[-.45, -.55, 0], [.5, -.4, .09], [.02, -.72, .17]].forEach(function (q, i) {
        var b = near(q[0] + (Math.random() - .5) * .2, q[1], depth);
        fly(a, b, 1.2 + i, { tex: tCross, color: 0xff3a30, size: .62, grow: true, dur: .56, delay: q[2], side: (i - 1) * 3 }, function () {
          burst(b, 0xff5a30, 34, 3.0, .2, .8, [0, -3, 0]); flashAt(b, 0xff4a28, 2.6, .34);
          if (i === 0) { S.shake = 1; S.danger = .9; shockwave(b, 0xff5040, .4, 3.4, .55, .8); }
        });
      });
      activeUntil = T + 1.8;
    }
    function doSurge() {
      if (!B || S.still) return; S.surge = 1; S.shake = max(S.shake, .8); S.flash = .2; S.danger = .7;
      var c = bossPoint(v3(0, 0, 0)); shockwave(c, 0xff5040, 1, 15, 1.0, .95); shockwave(c, 0xffb090, 1, 11, 1.1, .7, .2); burst(c, B.th.crack, 140, 7, .4, 1.8, [0, -1, 0]);
      activeUntil = T + 1.8;
    }

    /* ------------------------------------------------------------ drawing */
    function pass(mat, tgt) { quad.material = mat; renderer.setRenderTarget(tgt); renderer.render(quadScene, quadCam); }
    function render() {
      renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
      mBright.uniforms.tSrc.value = rtScene.texture; mBright.uniforms.uStep.value.set(1 / rtW, 1 / rtH); pass(mBright, rtA);
      mBlur.uniforms.tSrc.value = rtA.texture; mBlur.uniforms.uStep.value.set(1 / rtA.width, 0); pass(mBlur, rtB);
      mBlur.uniforms.tSrc.value = rtB.texture; mBlur.uniforms.uStep.value.set(0, 1 / rtA.height); pass(mBlur, rtA);
      mBlur.uniforms.tSrc.value = rtA.texture; mBlur.uniforms.uStep.value.set(1.6 / rtC.width, 0); pass(mBlur, rtC);
      mBlur.uniforms.tSrc.value = rtC.texture; mBlur.uniforms.uStep.value.set(0, 1.6 / rtC.height); pass(mBlur, rtD);
      mComp.uniforms.tSrc.value = rtScene.texture; mComp.uniforms.tB1.value = rtA.texture; mComp.uniforms.tB2.value = rtD.texture;
      mComp.uniforms.uExpo.value = S.expo; mComp.uniforms.uFlash.value = S.still ? 0 : S.flash * S.flash * 1.3; mComp.uniforms.uDanger.value = S.still ? 0 : S.danger * .55; mComp.uniforms.uShift.value = S.still ? 0 : S.shake * .006 + S.hit * .002;
      pass(mComp, null); drawn++;
    }
    function busy() { return !!S.cine || fx.length > 0 || T < activeUntil; }
    function frame() {
      raf = 0; if (!bound || lost || hidden || !visible || !B || !rtScene) return;
      var now = performance.now(), gap = soft ? (busy() ? 41 : 62) : 31;
      if (S.still && dirty <= 0) return;                               /* reduced motion: one picture for each change */
      raf = self.requestAnimationFrame(frame); frames++;
      if (now - lastDraw < gap - 5) return;
      var dt = lastDraw ? min(.1, (now - lastDraw) / 1000) : .033; tuneStep(now - lastDraw, gap); lastDraw = now;
      if (gl.isContextLost()) { gone(); return; }
      update(dt); render(); if (S.still) dirty--;
      if (sentReady !== seq) { sentReady = seq; self.postMessage({ t: "ready", seq: seq }); }
    }
    /* quality starts light; it goes up only after a long run of pictures on time, and down again when they are late */
    function tuneStep(ms, gap) {
      if (soft || S.still || !ms || ms > 500) return; if (tune.skip > 0) { tune.skip--; return; }
      tune.n++; tune.sum += ms; if (tune.n < 60) return; var avg = tune.sum / tune.n; tune.n = tune.sum = 0;
      if (avg > gap + 11 && step > 0) { tune.ceil = step - 1; step--; tune.downs++; tune.skip = 20; resize(); }
      else if (avg < gap + 4 && step < tune.ceil && step < (DPR > 1.2 ? 3 : 2) && !S.cine) { step++; tune.ups++; tune.skip = 20; resize(); }
    }
    function wake() { if (bound && !lost && !raf && !hidden && visible) { lastDraw = 0; raf = self.requestAnimationFrame(frame); } }
    function sleep() { if (raf) self.cancelAnimationFrame(raf); raf = 0; }
    function poke() { if (S.still) dirty = max(dirty, 1); wake(); }
    function gone() { if (lost) return; lost = true; sleep(); self.postMessage({ t: "fail", why: "lost" }); }
    if (canvas.addEventListener) canvas.addEventListener("webglcontextlost", function (e) { if (e && e.preventDefault) e.preventDefault(); gone(); });

    function bind(m) {
      sleep(); seq = m.seq; var same = B && B.key === m.key;
      W = max(2, m.w); H = max(2, m.h); DPR = m.dpr || 1; inset = m.inset || { top: 0, bottom: 0 }; hidden = !!m.hidden; visible = true;
      clearFx(); S.cine = null; S.cineInset = null; makeBoss(m.key);
      S.still = !!m.reduced; S.look = m.look === "husk" ? "husk" : "trophy"; S.ph = m.phase || 1; S.phShow = S.ph; S.dead = m.dead ? 1 : 0; S.hp = S.hpNow = m.hp == null ? 1 : m.hp;
      S.atk = S.hit = S.surge = S.shake = S.flash = S.danger = S.party = S.kx = S.kv = 0; S.expo = 1; S.eyeK = 1; activeUntil = 0; resetReveal(); CV.yaw = CV.pitch = CV.ty = 0; CV.mul = 1;
      B.phased.forEach(function (q) { q.k = S.ph >= q.ph && !m.dead ? 1 : 0; });
      if (!same) T = 0;
      bound = true; resize(); tune.skip = 30; tune.n = tune.sum = 0; dirty = 2; lastDraw = 0; wake();
    }
    var CMD = {
      bind: bind,
      size: function (m) { if (m.w === W && m.h === H && m.dpr === DPR) return; W = max(2, m.w); H = max(2, m.h); DPR = m.dpr || 1; if (m.inset) inset = m.inset; if (bound) { resize(); poke(); } },
      vis: function (m) { visible = !!m.visible; hidden = !!m.hidden; if (hidden || !visible) sleep(); else { dirty = max(dirty, 1); wake(); } },
      set: function (m) { if (m.phase) S.ph = m.phase; if (m.hp != null) S.hp = m.hp; if (m.dead != null) S.dead = m.dead ? 1 : 0; poke(); },
      hit: function (m) { doHit(m.k == null ? 1 : m.k, m.combo | 0); },
      attack: function () { doAttack(); },
      surge: function () { doSurge(); },
      talk: function (m) { S.talk = Math.max(S.talk || 0, (m && m.dur) || 1); poke(); },
      defeat: function () { if (S.still) { S.dead = 1; poke(); } else if (S.dead < 1 && !S.cine && B) { startCine("fall", true, 0); poke(); } },
      cine: function (m) {
        if (!B || !LEN[m.kind]) { self.postMessage({ t: "cineEnd", id: m.id }); return; }
        if (S.still || S.dead > .5 && m.kind !== "intro" && m.kind !== "fall") { if (m.kind === "fall") S.dead = 1; poke(); self.postMessage({ t: "cineEnd", id: m.id }); return; }
        S.cineInset = m.inset || null; startCine(m.kind, m.short, m.id); fit(); poke();
      },
      skip: function () { if (S.cine) { endCine(true); poke(); } },
      party: function (m) { S.party = m.on === false || S.still ? 0 : 1; },
      unbind: function () { bound = false; sleep(); S.cine = null; clearFx(); },
      dispose: function () { bound = false; sleep(); S.cine = null; clearFx(); disposeBoss(); freeTargets(); if (skyRT) skyRT.dispose(); sharedGeo.forEach(function (g) { g.dispose(); }); sharedMat.forEach(function (m) { m.dispose(); }); sharedTex.forEach(function (t) { t.dispose(); }); try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { } },
      info: function (m) {
        var mem = renderer.info.memory;
        self.postMessage({ t: "info", token: m.token, info: { key: B ? B.key : "", bound: bound, running: !!raf, frames: frames, drawn: drawn, soft: soft, step: step, ups: tune.ups, downs: tune.downs, size: [rtW, rtH], css: [W, H], geometries: mem.geometries, textures: mem.textures, programs: (renderer.info.programs || []).length, phase: S.ph, dead: S.dead, look: S.look, hp: S.hp, cine: S.cine ? S.cine.kind : "", cineT: S.cine ? S.cine.t : -1, still: S.still, fx: fx.length, buildMs: B ? Math.round(B.ms) : 0, hidden: hidden, visible: visible, ready: sentReady === seq } });
      },
      /* for the tests: the graphics card drops the picture */
      lose: function () { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
    };
    return { recv: function (m) { var f = CMD[m.t]; if (f && !lost) f(m); } };
  }
})();
