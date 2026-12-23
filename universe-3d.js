/* EduVerse · universe-3d.js: the WebGL scene of "Your Universe" (#universe).
   Fetched only when that page is opened, after vendor/three-r128.min.js (universe.js does both). It needs nothing else:
   no textures from the web, no other three.js files. Every surface is made here, in code.

   HOW THE PICTURE IS MADE
   - Each planet's surface is worked out once by the graphics card (a "bake") into pictures that wrap the sphere:
       S  colour (rgb) and, in alpha, water shine (below .5) or night lights (above .5)
       M  slope of the ground (r,g: for the lighting), cracks (b: where lava shows on weak regions), growth noise (a)
       C  clouds (only on worlds with weather)
     The bake is done in small strips with a time limit per frame, so a slow phone never freezes.
     A planet in focus gets a sharper bake; it is thrown away when the student leaves that planet.
   - D is a small picture from universe.js (one colour per region): red = how alive the region is, green = weak,
     blue = how near a border is, alpha = the chosen region. Changing a topic's state only changes D.
   - While drawing, the planet shader mixes bare grey rock with the living surface by D.red, adds night lights where
     the region is alive, and a red, moving glow where it is weak. The air around the planet gets thicker with mastery.
   - One draw loop. It stops when the tab is hidden, the stage is off screen or the page is left. With reduced motion
     nothing moves by itself and the camera cuts instead of flying.
   - Quality: "high" or "low" (texture size, number of stars, small details). On "auto" the loop measures the frame time
     and lowers the drawing resolution in steps, then switches to "low".

   window.EVUniverse3D.create(options) returns the scene, or null when WebGL cannot start. */
(function () {
  "use strict";
  if (window.EVUniverse3D) return;
  var PI = Math.PI, TAU = PI * 2, SUN_R = 2.2;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function wrapPi(a) { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; }

  /* ------------------------------------------------------------ shader text */
  var NOISE = [
    "vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}",
    "float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}",
    "float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);",
    " float a=dot(h33(i)*2.-1.,f),b=dot(h33(i+vec3(1.,0.,0.))*2.-1.,f-vec3(1.,0.,0.)),c=dot(h33(i+vec3(0.,1.,0.))*2.-1.,f-vec3(0.,1.,0.)),d=dot(h33(i+vec3(1.,1.,0.))*2.-1.,f-vec3(1.,1.,0.));",
    " float e=dot(h33(i+vec3(0.,0.,1.))*2.-1.,f-vec3(0.,0.,1.)),g=dot(h33(i+vec3(1.,0.,1.))*2.-1.,f-vec3(1.,0.,1.)),h=dot(h33(i+vec3(0.,1.,1.))*2.-1.,f-vec3(0.,1.,1.)),k=dot(h33(i+vec3(1.,1.,1.))*2.-1.,f-vec3(1.));",
    " return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z)*1.6;}",
    "float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*gn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}",
    "float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*gn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}",
    "float rid(vec3 p){float a=.5,s=0.,w=1.;for(int i=0;i<5;i++){float n=1.-abs(gn(p));n*=n;s+=a*n*w;w=clamp(n*1.4,0.,1.);p=p*2.07+vec3(4.1,2.3,7.9);a*=.5;}return s;}",
    "float rid3(vec3 p){float a=.5,s=0.,w=1.;for(int i=0;i<3;i++){float n=1.-abs(gn(p));n*=n;s+=a*n*w;w=clamp(n*1.4,0.,1.);p=p*2.07+vec3(4.1,2.3,7.9);a*=.5;}return s;}"
  ].join("\n");

  var BAKE_V = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
  var BAKE_F = [
    "#define PI 3.14159265",
    "varying vec2 vUv;uniform vec3 uSeed;uniform vec3 uPal[6];uniform vec4 uP;uniform vec4 uQ;uniform int uPass;uniform float uEps;",
    NOISE,
    "struct Surf{vec3 col;float spec;float lights;};",
    /* the same wrapping as THREE.SphereGeometry, so the picture lands exactly on the sphere */
    "vec3 dirOf(vec2 uv){float th=(1.-uv.y)*PI,ph=uv.x*2.*PI,s=sin(th);return vec3(-cos(ph)*s,cos(th),sin(ph)*s);}",
    "float crackN(vec3 d){return clamp(pow(rid(d*4.6+uSeed+vec3(120.)),2.)*1.9,0.,1.);}",
    "float growN(vec3 d){return clamp(fbm3(d*3.3+uSeed+vec3(160.))*1.25+.5,0.,1.);}",
    "vec3 rotAx(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}",

    "#if TYPE==0", /* land and sea: uP = sea level, ice-cap latitude, mountains, dryness · uQ = size of continents, cloud, cities */
    "float contN(vec3 d){vec3 p=d*uQ.x+uSeed;vec3 w=vec3(fbm3(p*1.1+vec3(11.3,0.,0.)),fbm3(p*1.1+vec3(0.,23.7,0.)),fbm3(p*1.1+vec3(0.,0.,37.1)));p+=w*.9;return fbm(p)*1.15+gn(p*.42+vec3(5.))*.3;}",
    "float mtn(vec3 d){return rid(d*uQ.x*2.3+uSeed+vec3(50.));}",
    "float H(vec3 d){float el=contN(d)-uP.x;float land=smoothstep(0.,.02,el);float m=smoothstep(.3,.9,mtn(d))*smoothstep(0.,.2,el)*uP.z;return land*(.04+el*.25+m*.55+fbm3(d*26.+uSeed)*.035);}",
    "Surf surf(vec3 d){Surf s;float c=contN(d),el=c-uP.x,land=smoothstep(0.,.012,el),lat=abs(d.y);",
    " float m=smoothstep(.3,.9,mtn(d))*smoothstep(0.,.2,el)*uP.z;",
    " float moist=clamp(fbm(d*2.4+uSeed+vec3(90.))*1.1+.5,0.,1.);float n1=gn(d*3.1+uSeed.zxy);",
    " float temp=1.-lat*1.05-max(el,0.)*.35-m*.45+n1*.1;",
    " vec3 oc=mix(uPal[0],uPal[1],smoothstep(-.55,-.02,el));oc=mix(oc,uPal[1]*1.4+vec3(.02,.07,.06),smoothstep(-.07,0.,el)*.6);",
    " oc*=.9+.2*fbm3(d*7.+uSeed);",
    " float arid=clamp(uP.w+(1.-moist)*1.15-.5+(1.-smoothstep(0.,.22,abs(lat-.3)))*.3,0.,1.);",
    " vec3 veg=mix(uPal[2]*1.3,uPal[2]*vec3(.5,.72,.5),smoothstep(.3,.8,moist));",
    " vec3 ld=mix(veg,uPal[3],smoothstep(.4,.8,arid));",
    " ld=mix(ld,uPal[4],smoothstep(.2,.7,m+max(el,0.)*.35));",
    " ld*=.84+.32*(fbm3(d*20.+uSeed)+.5*gn(d*55.+uSeed));",
    " ld=mix(uPal[3]*1.15,ld,smoothstep(0.,.022,el));",
    " float snow=smoothstep(.17,.03,temp);ld=mix(ld,uPal[5],snow);",
    " vec3 col=mix(oc,ld,land);",
    " float ice=smoothstep(uP.y,uP.y+.07,lat+n1*.05+fbm3(d*9.+uSeed)*.05);col=mix(col,uPal[5]*(.93+.07*n1),ice);",
    " s.col=col;s.spec=(1.-land)*(1.-ice)+ice*.2;",
    " float pop=clamp(fbm3(d*4.2+uSeed+vec3(70.))*1.6+.45+smoothstep(.08,0.,el)*.5,0.,1.)*land*(1.-snow)*(1.-ice)*(1.-smoothstep(.2,.6,m))*mix(1.,.3,smoothstep(.5,.9,arid));",
    " float web=pow(rid3(d*30.+uSeed),4.);float dots=step(.84,h13(floor(d*230.)+uSeed));float blob=smoothstep(.15,.5,gn(d*64.+uSeed));",
    " s.lights=clamp(pop*(web*.9+dots*.85+blob)*uQ.z,0.,1.);return s;}",
    "float cloudD(vec3 d){vec3 p=vec3(d.x,d.y*1.5,d.z)*2.5+uSeed+vec3(200.);",
    " vec3 w=vec3(fbm3(p+vec3(1.,0.,0.)),fbm3(p+vec3(0.,7.,0.)),fbm3(p+vec3(0.,0.,13.)));",
    " float c=fbm(p*1.1+w*1.9);float lat=abs(d.y);",
    " float cover=.05+.17*smoothstep(.25,.6,lat)*(1.-smoothstep(.78,.96,lat))+.09*(1.-smoothstep(0.,.14,lat));",
    " float v=smoothstep(.04-cover,.44-cover,c);v*=.62+.7*clamp(fbm3(p*5.3)+.5,0.,1.);return clamp(v*uQ.y,0.,1.);}",
    "#endif",

    "#if TYPE==1", /* gas bands: uP = number of bands, turbulence, storm latitude, storm size · uQ = storm longitude, storm on, dark poles, streak contrast */
    "float H(vec3 d){return 0.;}",
    "float bandV(vec3 d){float v=asin(clamp(d.y,-1.,1.))/(PI*.5);float t1=fbm(vec3(d.x,d.y*3.5,d.z)*2.2+uSeed)*uP.y;float t2=fbm3(vec3(d.x*5.,d.y*30.,d.z*5.)+uSeed.yzx)*uP.y;return v+t1*.085+t2*.022;}",
    "vec3 gasCol(vec3 d){float v=asin(clamp(d.y,-1.,1.))/(PI*.5);float vv=bandV(d);float b=vv*uP.x;",
    " float k1=gn(vec3(b*.9,1.7,uSeed.x)),k2=gn(vec3(b*2.1+4.,7.3,uSeed.y)),k3=gn(vec3(b*4.7+9.,3.1,uSeed.z));",
    " vec3 col=mix(uPal[0],uPal[1],smoothstep(-.32,.32,k1));col=mix(col,uPal[2],smoothstep(.05,.5,k2)*.75);col=mix(col,uPal[3],smoothstep(.15,.55,k3)*.6);",
    " float fine=fbm(vec3(d.x*3.,vv*24.,d.z*3.)*1.7+uSeed);col*=1.+fine*uQ.w;",
    " float edge=1.-smoothstep(0.,.3,abs(k1));float curl=fbm(d*13.+vec3(vv*9.))*edge;col=mix(col,uPal[2],clamp(curl*1.4,0.,1.)*.4);",
    " col=mix(col,uPal[5],smoothstep(.6,.98,abs(v))*uQ.z);return col;}",
    "Surf surf(vec3 d){Surf s;vec3 col;float la=uP.z*PI*.5,lo=uQ.x;vec3 sc=vec3(-cos(lo)*cos(la),sin(la),sin(lo)*cos(la));",
    " vec3 east=normalize(cross(vec3(0.,1.,0.),sc)),north=cross(sc,east);vec2 q=vec2(dot(d,east)/1.75,dot(d,north))/uP.w;float r=length(q)+step(dot(d,sc),0.)*9.;",
    " if(uQ.y>.5&&r<2.6){vec3 d2=rotAx(d,sc,2.4*exp(-r*r*.8));col=gasCol(d2);float sp=fbm3(vec3(q*3.5,r*2.)+uSeed);",
    "  col=mix(col,uPal[4]*(.85+.3*sp),smoothstep(1.05,.25,r)*.9);col*=1.-.22*smoothstep(.8,1.05,r)*smoothstep(1.4,1.05,r);}else col=gasCol(d);",
    " for(int i=0;i<3;i++){vec3 hh=h33(vec3(float(i)+3.,uSeed.x,uSeed.y));float la2=(hh.x-.5)*1.5,lo2=hh.y*6.283;vec3 c2=vec3(-cos(lo2)*cos(la2),sin(la2),sin(lo2)*cos(la2));",
    "  vec3 e2=normalize(cross(vec3(0.,1.,0.),c2)),n2=cross(c2,e2);float r2=length(vec2(dot(d,e2)/1.6,dot(d,n2)))/(.03+.03*hh.z)+step(dot(d,c2),0.)*9.;col=mix(col,uPal[2]*1.08,smoothstep(1.,.4,r2)*.7);}",
    " s.col=col;s.spec=0.;float vv=bandV(d);",
    " float cities=step(.9,h13(floor(d*150.)+uSeed))*smoothstep(-.1,.3,gn(vec3(vv*uP.x*2.1+4.,7.3,uSeed.y)));float storm=smoothstep(.35,.7,gn(d*22.+uSeed))*smoothstep(.2,.6,fbm3(vec3(d.x*3.,vv*9.,d.z*3.)+uSeed));",
    " s.lights=clamp(cities*.9+storm*.55,0.,1.);return s;}",
    "float cloudD(vec3 d){return 0.;}",
    "float crackG(vec3 d){float vv=bandV(d);return clamp(pow(rid(vec3(d.x*2.6,vv*15.,d.z*2.6)+uSeed+vec3(120.)),2.)*1.9,0.,1.);}",
    "#endif",

    "#if TYPE==2", /* ice: uP = cracks, broken ground, frost-cap latitude, craters */
    "float lines(vec3 d){vec3 p=d*uQ.x+uSeed;vec3 w=vec3(fbm3(p*.7+vec3(3.,0.,0.)),fbm3(p*.7+vec3(0.,13.,0.)),fbm3(p*.7+vec3(0.,0.,29.)));p+=w*1.3;",
    " float a=1.-smoothstep(0.,.03,abs(gn(p))),b=1.-smoothstep(0.,.024,abs(gn(p*2.3+vec3(7.)))),c=1.-smoothstep(0.,.03,abs(gn(p*5.1+vec3(17.))));",
    " float reg=smoothstep(-.12,.3,fbm3(d*1.3+uSeed+vec3(33.)));float reg2=smoothstep(0.,.3,fbm3(d*2.1+uSeed+vec3(77.)));return clamp((a+b*.6*reg2+c*.25*reg2)*(.25+.75*reg)*uP.x,0.,1.);}",
    "float H(vec3 d){return -lines(d)*.14+fbm(d*5.+uSeed)*.06*uP.y+fbm3(d*22.+uSeed)*.025;}",
    "Surf surf(vec3 d){Surf s;float l=lines(d);float n=fbm(d*2.5+uSeed);float ch=smoothstep(.1,.45,fbm(d*5.+uSeed+vec3(40.)))*uP.y;",
    " vec3 col=mix(uPal[0],uPal[1],smoothstep(-.25,.35,n));col=mix(col,uPal[3],ch*.5);col*=.92+.16*fbm3(d*24.+uSeed);col=mix(col,uPal[2],l*.85);",
    " col=mix(col,uPal[5],smoothstep(uP.z,uP.z+.18,abs(d.y)+n*.1));s.col=col;s.spec=0.;",
    " float pop=clamp(fbm3(d*3.6+uSeed+vec3(70.))*1.6+.5,0.,1.);float dots=step(.86,h13(floor(d*220.)+uSeed));",
    " s.lights=clamp(l*pop*1.1+dots*pop*pop*.8*smoothstep(0.,.4,l+pop-.6),0.,1.);return s;}",
    "float cloudD(vec3 d){return 0.;}",
    "#endif",

    "#if TYPE==3", /* craters: uP = craters, dark plains, rust, roughness */
    "float crat(vec3 p,float sd){vec3 i=floor(p),f=fract(p);float h=0.;",
    " for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(float(x),float(y),float(z));vec3 r=h33(i+o+vec3(sd));if(r.z<.42)continue;",
    "  float rad=.15+.3*r.x*r.x;float t=length(o+r*.7+vec3(.15)-f)/rad;if(t<1.7){float bowl=t<1.?(t*t-1.)*.55:0.;float rim=exp(-pow((t-1.)*4.5,2.))*.34;h+=rad*(bowl+rim);}}return h;}",
    "float cr3(vec3 d){return crat(d*3.3+uSeed,1.)*1.+crat(d*7.7+uSeed,7.)*.62+crat(d*18.+uSeed,13.)*.38;}",
    "float H(vec3 d){return fbm(d*3.+uSeed)*.22*uP.w+cr3(d)*uP.x*1.25+fbm3(d*34.+uSeed)*.02;}",
    "Surf surf(vec3 d){Surf s;float n=fbm(d*1.6+uSeed),c=cr3(d)*uP.x;float maria=smoothstep(-.02,.22,n)*uP.y;",
    " vec3 col=mix(uPal[1],uPal[0],maria);col=mix(col,uPal[2],smoothstep(.05,.45,fbm(d*3.7+uSeed+vec3(21.)))*uP.z);",
    " col*=.86+.3*fbm3(d*16.+uSeed);col*=1.+clamp(c*2.2,-.38,.3);col=mix(col,uPal[3],smoothstep(.05,.13,c)*.45);s.col=col;s.spec=0.;",
    " float pop=clamp(fbm3(d*4.+uSeed+vec3(70.))*1.7+.35,0.,1.)*(.35+.65*maria);float dots=step(.83,h13(floor(d*210.)+uSeed));float blob=smoothstep(.25,.55,gn(d*58.+uSeed));",
    " s.lights=clamp(pop*(dots*.9+blob*.8+pow(rid3(d*26.+uSeed),4.)*.7),0.,1.);return s;}",
    "float cloudD(vec3 d){return 0.;}",
    "#endif",

    "#if TYPE==4", /* desert: uP = dune size, canyons, frost-cap latitude, dark rock */
    "float dunes(vec3 d){vec3 p=d*uP.x+uSeed;p+=fbm3(p*.25)*2.5;float a=abs(sin(p.x+p.y*2.3+fbm3(p*.5)*4.));return pow(1.-a,2.);}",
    "float cany(vec3 d){vec3 p=d*2.1+uSeed+vec3(80.);p+=vec3(fbm3(p+vec3(1.,0.,0.)),fbm3(p+vec3(0.,9.,0.)),fbm3(p+vec3(0.,0.,17.)))*.9;",
    " float a=1.-smoothstep(0.,.04,abs(gn(p))),b=1.-smoothstep(0.,.026,abs(gn(p*2.6+vec3(5.))));float reg=smoothstep(-.15,.25,fbm3(d*1.4+uSeed+vec3(44.)));return clamp(a+b*.5*reg,0.,1.)*(.35+.65*reg)*uP.y;}",
    "float H(vec3 d){float base=fbm(d*2.4+uSeed);float mesa=smoothstep(.05,.2,base)*.12;return base*.3+mesa+rid(d*5.+uSeed)*.16*smoothstep(-.1,.3,base)+dunes(d)*.022-cany(d)*.24+fbm3(d*30.+uSeed)*.02;}",
    "Surf surf(vec3 d){Surf s;float n=fbm(d*2.+uSeed),n2=fbm(d*4.3+uSeed+vec3(30.)),ca=cany(d),du=dunes(d);",
    " vec3 col=mix(uPal[1],uPal[2],smoothstep(-.3,.3,n));col=mix(col,uPal[3],smoothstep(.05,.45,n2)*.75);col=mix(col,uPal[0],smoothstep(.2,.5,fbm(d*1.5+uSeed+vec3(60.)))*uP.w);",
    " col*=.88+.24*fbm3(d*22.+uSeed);col*=.93+.14*du;col=mix(col,uPal[4],ca*.7);col=mix(col,uPal[5],smoothstep(uP.z,uP.z+.07,abs(d.y)+n*.06));s.col=col;s.spec=0.;",
    " float pop=clamp(fbm3(d*3.8+uSeed+vec3(70.))*1.6+.4,0.,1.);float dots=step(.85,h13(floor(d*220.)+uSeed));float blob=smoothstep(.2,.5,gn(d*60.+uSeed));",
    " s.lights=clamp(ca*pop*1.2+pop*pop*(dots*.8+blob*.7),0.,1.);return s;}",
    "float cloudD(vec3 d){return 0.;}",
    "#endif",

    "#if TYPE==5", /* the far sky: a soft band of a galaxy, dust lanes and faint colour (the sharp stars are drawn as points) */
    "vec3 sky(vec3 d){float b=d.y;vec3 p=d*3.2+uSeed;float n=fbm(p)*.5+.5,n2=fbm(d*8.+uSeed+vec3(4.))*.5+.5;",
    " float wob=fbm3(d*1.7+uSeed)*.12;float band=exp(-pow((b+wob)/.2,2.));float wide=exp(-pow((b+wob)/.5,2.));",
    " float dust=smoothstep(.3,.75,rid(d*3.6+uSeed+vec3(9.)))*exp(-pow((b+wob)/.13,2.));",
    " float core=exp(-pow(acos(clamp(dot(d,normalize(vec3(.9,0.,.45))),-1.,1.))/.75,2.));",
    " float lum=(band*(.3+.9*n)*(.4+.7*n2)+wide*.1*n)*(.35+core*1.5);lum*=1.-dust*.82;",
    " vec3 col=mix(vec3(.34,.44,.8),vec3(1.,.82,.58),core*.9)*lum*.8;",
    " float nb=smoothstep(.2,.7,fbm(d*1.5+uSeed+vec3(30.)));float nc=smoothstep(.25,.75,fbm(d*1.9+uSeed+vec3(55.)));",
    " col+=vec3(.5,.1,.36)*nb*n2*.07+vec3(.04,.26,.36)*nc*n*.08;",
    " col+=vec3(.010,.012,.022);return col;}",
    "#endif",

    "void main(){vec3 d=dirOf(vUv);",
    "#if TYPE==5",
    " gl_FragColor=vec4(sky(d),1.);",
    "#else",
    " if(uPass==2){gl_FragColor=vec4(vec3(cloudD(d)),1.);return;}",
    " if(uPass==0){Surf s=surf(d);gl_FragColor=vec4(clamp(s.col,0.,1.),clamp(.5+(s.lights-s.spec)*.5,0.,1.));return;}",
    " vec3 T=normalize(cross(vec3(0.,1.,0.),d)+vec3(1e-5,0.,0.)),B=cross(d,T);float h0=H(d),hx=H(normalize(d+T*uEps)),hy=H(normalize(d+B*uEps));",
    "#if TYPE==1",
    " float ck=crackG(d);",
    "#else",
    " float ck=crackN(d);",
    "#endif",
    " gl_FragColor=vec4(clamp(vec2(hx-h0,hy-h0)/uEps*.11+.5,0.,1.),ck,growN(d));",
    "#endif",
    "}"
  ].join("\n");

  var PLANET_V = "varying vec2 vUv;varying vec3 vNw;varying vec3 vPw;varying vec3 vNo;void main(){vUv=uv;vNo=normalize(position);vNw=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
  var PLANET_F = [
    "uniform sampler2D tS,tM,tD,tC,tN,tRing;uniform vec3 uSun,uCenter,uAxis,uAtmo,uLight,uRingN,uBarren;",
    "uniform float uTime,uR,uFocus,uCloudRot,uCloud,uSpec,uGloss,uBump,uAir,uGas,uDetail,uNight,uFill;uniform vec4 uRing;",
    "varying vec2 vUv;varying vec3 vNw;varying vec3 vPw;varying vec3 vNo;",
    "void main(){vec3 N=normalize(vNw),V=normalize(cameraPosition-vPw),L=uSun;",
    " vec4 S=texture2D(tS,vUv),M=texture2D(tM,vUv),D=texture2D(tD,vUv);",
    " vec3 T=normalize(cross(uAxis,N)+vec3(1e-5,0.,0.)),B=cross(N,T);vec2 g=(M.rg-.5)*2.;",
    " float life=D.r,weak=D.g,det=M.a;",
    " float aw=mix(.13,.3,uGas);float alive=smoothstep(det-aw,det+aw,life*(1.+2.*aw)-aw);",
    " float dn=.5;",
    "#ifdef DETAIL",
    " vec3 w3=abs(vNo);w3=w3*w3*w3*w3;w3/=(w3.x+w3.y+w3.z);dn=texture2D(tN,vNo.yz*7.).r*w3.x+texture2D(tN,vNo.zx*7.).r*w3.y+texture2D(tN,vNo.xy*7.).r*w3.z;",
    "#endif",
    " vec3 Nn=normalize(N-uBump*(.6+.4*alive)*(g.x*T+g.y*B));",
    " vec3 alb=S.rgb;float lum=dot(alb,vec3(.3,.59,.11));",
    " vec3 barren=uBarren*(.2+.95*lum)*(.82+.36*det);",
    " alb=mix(barren,alb,alive);alb*=1.+(dn-.5)*uDetail;",
    " alb=mix(alb,alb*vec3(.5,.26,.22)+vec3(.035,.008,.004),weak*.85);",
    " float nl=dot(Nn,L),nlg=dot(N,L);float day=smoothstep(-.1,.22,nlg);",
    " float dif=clamp(nl,0.,1.);dif=mix(dif,smoothstep(-.15,.95,nlg),.22*uAir+.06)*day;",
    " float sh=1.;",
    "#ifdef RINGSH",
    " float dnr=dot(L,uRingN);if(abs(dnr)>1e-4){float tt=dot(uCenter-vPw,uRingN)/dnr;if(tt>0.){float rr=length(vPw+L*tt-uCenter)/uR;if(rr>uRing.x&&rr<uRing.y){sh=1.-texture2D(tRing,vec2((rr-uRing.x)/(uRing.y-uRing.x),.5)).a*.82;}}}",
    "#endif",
    " vec3 sunC=vec3(1.,.965,.9);",
    " vec3 col=alb*sunC*dif*sh*1.18;",
    " col*=mix(vec3(1.,.66,.42),vec3(1.),smoothstep(-.02,.34,nlg)*uAir*alive+(1.-uAir*alive));",
    " float sm=max(clamp((.5-S.a)*2.,0.,1.),uGloss)*alive,lm=clamp((S.a-.5)*2.,0.,1.);",
    " vec3 Hh=normalize(L+V);float nh=max(dot(Nn,Hh),0.);col+=sunC*(pow(nh,420.)*1.05+pow(nh,60.)*.16+pow(nh,10.)*.045)*sm*uSpec*day*sh;",
    " float c=0.;",
    "#ifdef CLOUDS",
    " vec2 cuv=vec2(vUv.x+uCloudRot,vUv.y);c=texture2D(tC,cuv).r*uCloud*smoothstep(.1,.7,life);",
    "#ifdef CLOUDSH",
    " float cs=texture2D(tC,cuv+vec2(dot(L,T),dot(L,B))*.011).r*uCloud*smoothstep(.1,.7,life);col*=1.-cs*.42*day;",
    "#endif",
    " vec3 cc=vec3(1.,.99,.97)*(clamp(nlg*1.1+.08,0.,1.)*.96*day)*mix(vec3(1.,.6,.4),vec3(1.),smoothstep(-.05,.3,nlg));col=mix(col,cc*sh,c*.93);",
    "#endif",
    " float night=smoothstep(.14,-.2,nlg);",
    " col+=alb*vec3(.62,.72,1.)*uFill*(1.-day)*(.55+.45*max(dot(N,V),0.));",
    " float tw=.86+.14*sin(uTime*2.3+det*37.+vUv.x*211.);",
    " col+=uLight*lm*alive*(.3+.7*life)*night*uNight*tw*(1.-c*.75);",
    " col+=uLight*uGas*alive*life*night*.035;",
    " float cr=M.b;float pulse=.62+.38*sin(uTime*1.7+det*11.+vUv.x*29.+vUv.y*17.);",
    " float lv=weak*smoothstep(.42,.95,cr+(dn-.5)*.1)*pulse;",
    " col+=mix(vec3(.9,.07,.015),vec3(1.,.72,.2),smoothstep(.7,1.,cr*pulse))*lv*(.5+.9*night)*1.35;",
    " col+=vec3(.42,.035,.012)*weak*(.5+.5*night)*(.16+.09*sin(uTime*1.25+det*6.));",
    " float fr=pow(1.-max(dot(N,V),0.),3.4);float air=uAir*(.3+.7*life);",
    " col=mix(col,uAtmo*(.3+.95*smoothstep(-.2,.5,nlg)),fr*.7*air*smoothstep(-.4,.2,nlg));",
    " col+=vec3(.9,.16,.06)*weak*fr*.55*(.7+.3*pulse);",
    " float bd=D.b;col+=vec3(.5,.78,1.)*bd*bd*uFocus*.2*(.3+day);col+=vec3(1.,.74,.2)*D.a*uFocus*(.05+.6*bd*bd);",
    " gl_FragColor=vec4(col,1.);}"
  ].join("\n");

  var ATMO_F = [
    "uniform vec3 uSun,uCenter,uAtmo;uniform float uR,uRa,uAir,uTime;uniform sampler2D tD;varying vec3 vPw;varying vec2 vUv;",
    "void main(){vec3 d=normalize(vPw-cameraPosition);vec3 oc=uCenter-cameraPosition;float tc=dot(oc,d);vec3 pc=cameraPosition+d*tc;float b=length(pc-uCenter);",
    " float x=clamp((b-uR)/(uRa-uR),0.,1.);float i=pow(1.-x,2.6);vec3 n=normalize(pc-uCenter);float nl=dot(n,uSun);",
    " float s=smoothstep(-.32,.42,nl);float fwd=pow(max(dot(d,uSun),0.),5.);vec4 D=texture2D(tD,vUv);",
    " vec3 col=uAtmo*s*(1.+fwd*2.2)*uAir*(.3+.7*D.r);col=mix(col,col*vec3(1.,.5,.35),smoothstep(.3,-.2,nl)*.7);",
    " col+=vec3(1.,.2,.07)*D.g*(.5+.2*sin(uTime*1.4))*.9;",
    " gl_FragColor=vec4(col,i);}"
  ].join("\n");

  var RING_V = "varying vec3 vPw;varying float vRad;void main(){vRad=length(position.xz);vec4 w=modelMatrix*vec4(position,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
  var RING_F = [
    "uniform sampler2D tRing;uniform vec3 uSun,uCenter,uRingN;uniform float uR,uLife;uniform vec2 uRR;varying vec3 vPw;varying float vRad;",
    "void main(){float t=(vRad-uRR.x)/(uRR.y-uRR.x);vec4 rg=texture2D(tRing,vec2(t,.5));float a=rg.a*smoothstep(0.,.025,t)*smoothstep(1.,.975,t);",
    " vec3 oc=vPw-uCenter;float b=dot(oc,uSun);float sh=1.;if(b<0.){sh=smoothstep(uR*.97,uR*1.05,length(oc-uSun*b));}",
    " vec3 V=normalize(cameraPosition-vPw);float side=dot(V,uRingN)*dot(uSun,uRingN);float lit=mix(.42+.5*(1.-rg.a),1.,step(0.,side));float fwd=pow(max(dot(-V,uSun),0.),4.)*.5;",
    " vec3 base=mix(vec3(dot(rg.rgb,vec3(.33)))*.8,rg.rgb,.35+.65*uLife);vec3 col=base*(lit+fwd)*(.6+.55*abs(dot(uSun,uRingN)));col*=mix(.05,1.,sh);",
    " gl_FragColor=vec4(col,a*(.75+.25*uLife));}"
  ].join("\n");

  var STAR_V = "varying vec3 vNo;varying vec3 vNw;varying vec3 vPw;void main(){vNo=normalize(position);vNw=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vPw=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
  var STAR_F = [
    "uniform float uTime;varying vec3 vNo;varying vec3 vNw;varying vec3 vPw;", NOISE,
    "void main(){vec3 p=vNo*3.6;float n=fbm3(p+vec3(0.,uTime*.045,0.));float g=fbm3(p*3.2+vec3(n*1.6)+vec3(uTime*.03,0.,uTime*.02))*1.1;",
    " float cell=1.-abs(gn(p*9.+vec3(uTime*.12)));float spots=smoothstep(.2,.55,gn(p*.75+vec3(7.,uTime*.008,0.)));",
    " float mu=max(dot(normalize(vNw),normalize(cameraPosition-vPw)),0.);",
    " float t=.55+.75*g+.3*n+cell*.12-spots*.42;",
    " vec3 col=mix(vec3(.96,.4,.08),vec3(1.,.76,.32),smoothstep(.1,.6,t));col=mix(col,vec3(1.,.97,.86),smoothstep(.55,1.05,t));",
    " col*=.62+.62*pow(mu,.55);col+=vec3(1.,.55,.16)*pow(1.-mu,2.5)*.55;",
    " gl_FragColor=vec4(col*1.22,1.);}"
  ].join("\n");
  var CORONA_V = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
  var CORONA_F = [
    "uniform float uTime,uRs;uniform sampler2D tRay;varying vec2 vUv;",
    "void main(){vec2 p=vUv*2.-1.;float r=length(p);float a=atan(p.y,p.x)/6.2831853+.5;float x=max(r-uRs*.92,0.)/(1.-uRs);",
    " float r1=texture2D(tRay,vec2(a*2.,uTime*.007)).r,r2=texture2D(tRay,vec2(a*5.+.31,.37+uTime*.012)).r,r3=texture2D(tRay,vec2(a*11.+.7,.71-uTime*.018)).r;",
    " float rays=clamp((r1*.5+r2*.32+r3*.18-.3)*2.4,0.,1.);",
    " float glow=exp(-x*9.)*1.25+exp(-x*3.4)*.32+exp(-x*1.3)*.07;float streak=exp(-x*3.6)*rays*.75+exp(-x*1.5)*rays*rays*.13;",
    " float fade=smoothstep(1.,.5,r);float I=(glow+streak)*fade;",
    " vec3 col=mix(vec3(1.,.94,.8),vec3(1.,.56,.2),smoothstep(0.,.42,x));col=mix(col,vec3(1.,.4,.14),smoothstep(.3,1.,x));",
    " gl_FragColor=vec4(col*I,I);}"
  ].join("\n");

  var POINT_V = "attribute float aSize;attribute vec3 aCol;attribute float aPh;uniform float uPx,uTime,uTw;varying vec3 vCol;varying float vS;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float tw=1.+uTw*.3*sin(uTime*(.7+aPh*2.2)+aPh*40.);gl_PointSize=max(1.,aSize*uPx*(.92+.08*tw));vCol=aCol*tw;vS=aSize;}";
  var POINT_F = "varying vec3 vCol;varying float vS;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=exp(-r*(vS<2.2?2.2:4.5));if(vS>4.6){a=exp(-r*60.)*1.6+(exp(-abs(p.x)*34.)*exp(-abs(p.y)*3.4)+exp(-abs(p.y)*34.)*exp(-abs(p.x)*3.4))*.42+exp(-r*7.)*.12;}gl_FragColor=vec4(vCol*a,a);}";
  var ORBIT_V = "attribute float aT;varying float vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
  var ORBIT_F = "uniform float uHead,uBase,uTrail;uniform vec3 uCol;varying float vT;void main(){float k=fract(uHead-vT);float a=uBase+uTrail*pow(1.-k,5.);gl_FragColor=vec4(uCol,a);}";

  /* ------------------------------------------------------------ small pictures made on the device */
  function glowTex(THREE, stops) {
    var c = document.createElement("canvas"); c.width = c.height = 256; var x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  }
  function ringTex(THREE, ring) {
    var W = 512, c = document.createElement("canvas"); c.width = W; c.height = 2; var x = c.getContext("2d"), img = x.createImageData(W, 2), d = img.data, r = rng(ring.seed), A = ring.pal[0], B = ring.pal[1];
    var gaps = [.34 + r() * .08, .62 + r() * .06, .8 + r() * .08], gw = [.012 + r() * .012, .03 + r() * .02, .008 + r() * .008], f1 = 16 + r() * 14, f2 = 44 + r() * 30, f3 = 96 + r() * 40, p1 = r() * 9, p2 = r() * 9, p3 = r() * 9;
    for (var i = 0; i < W; i++) {
      var t = i / (W - 1), den = .62 + .2 * Math.sin(t * f1 + p1) + .14 * Math.sin(t * f2 + p2) + .1 * Math.sin(t * f3 + p3);
      den *= .35 + .75 * Math.sin(Math.min(1, t * 1.15) * PI * .5 + .25) * (t < .22 ? .35 + t * 3 : 1);
      for (var k = 0; k < 3; k++) { var q = Math.abs(t - gaps[k]) / gw[k]; if (q < 1) den *= .06 + .94 * q * q; }
      den = clamp(den, 0, 1); var m = .5 + .5 * Math.sin(t * 31 + p2), bright = .8 + .3 * Math.sin(t * f2 * .7 + p3);
      for (var row = 0; row < 2; row++) { var o = (row * W + i) * 4; d[o] = clamp((A[0] + (B[0] - A[0]) * m) * bright, 0, 1) * 255; d[o + 1] = clamp((A[1] + (B[1] - A[1]) * m) * bright, 0, 1) * 255; d[o + 2] = clamp((A[2] + (B[2] - A[2]) * m) * bright, 0, 1) * 255; d[o + 3] = den * 255; }
    }
    x.putImageData(img, 0, 0); var tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; return tx;
  }
  /* a small grain picture that repeats without a seam (fine detail when a planet is close) */
  function grainTex(THREE, n, mips) {
    var a = new Float32Array(n * n), b = new Float32Array(n * n), r = rng(777), i, x, y, pass;
    for (i = 0; i < n * n; i++) a[i] = r();
    function blur(src, dst, rad) { for (y = 0; y < n; y++) for (x = 0; x < n; x++) { var s = 0, c = 0; for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) { s += src[((y + dy + n) % n) * n + ((x + dx + n) % n)]; c++; } dst[y * n + x] = s / c; } }
    blur(a, b, 1); var c2 = new Float32Array(n * n); blur(b, c2, 3);
    var d = new Uint8Array(n * n * 4), mn = 9, mx = -9, v;
    for (i = 0; i < n * n; i++) { v = b[i] * .6 + c2[i] * 1.4; if (v < mn) mn = v; if (v > mx) mx = v; a[i] = v; }
    for (i = 0; i < n * n; i++) { v = (a[i] - mn) / (mx - mn) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    var t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = !!mips; t.needsUpdate = true; return t;
  }
  function flat(THREE, r, g, b, a) { var t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; }

  /* ------------------------------------------------------------ the scene */
  function create(o) {
    var THREE = window.THREE; if (!THREE) return null;
    var stage = o.stage, host = o.host, model = o.planets || [], hooks = o.hooks || {}, reduced = !!o.reduced, coarse = !!o.coarse;
    var auto = o.quality !== "high" && o.quality !== "low", adapt = o.quality !== "high";
    var level = o.quality === "low" ? "low" : o.quality === "high" ? "high" : ((coarse && ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4))) ? "low" : "high");
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: !(coarse && (window.devicePixelRatio || 1) >= 2), alpha: false, stencil: false, powerPreference: "high-performance" }); } catch (e) { return null; }
    var gl = renderer.getContext(); if (!gl) return null;
    /* a computer that draws WebGL without a graphics card (a software renderer) starts on Low: building the planets is slow there */
    try { var dbg = gl.getExtension("WEBGL_debug_renderer_info"), who = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ""); if (auto && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(who)) level = "low"; } catch (e) { }
    var maxTex = renderer.capabilities.maxTextureSize || 2048, maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    var canvas = renderer.domElement; canvas.className = "uvGL"; canvas.setAttribute("aria-hidden", "true"); host.innerHTML = ""; host.appendChild(canvas);
    renderer.setClearColor(0x010207, 1);
    var alive = true, lost = false, ready = false, raf = 0, frames = 0, drawn = 0, offs = [], texs = [], rts = [], scale = 1;
    function on(t, type, fn, opt) { t.addEventListener(type, fn, opt); offs.push(function () { t.removeEventListener(type, fn, opt); }); }
    function keep(t) { texs.push(t); return t; }
    function Q() {
      var hi = level === "high", dpr = window.devicePixelRatio || 1;
      return { pr: hi ? Math.min(dpr, coarse ? 1.5 : 2) : Math.min(dpr, 1), stars: hi ? 15000 : 6000, tex: Math.min(maxTex, hi ? (coarse ? 512 : 1024) : (coarse ? 256 : 512)), focus: Math.min(maxTex, hi ? 2048 : (coarse ? 512 : 1024)), sky: Math.min(maxTex, hi ? 2048 : 1024), detail: hi ? .22 : 0 };
    }
    var q = Q();

    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .08, 6000);
    var uTime = { value: 0 }, T = 0, sim = 0;

    /* ---- bakes: strips with a time budget ---- */
    var bake = (function () {
      var scn = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(geo, null), mats = {}, queue = [], px = new Uint8Array(4), total = 0, done = 0;
      mesh.frustumCulled = false; scn.add(mesh);
      function mat(type) {
        if (!mats[type]) mats[type] = new THREE.ShaderMaterial({ vertexShader: BAKE_V, fragmentShader: BAKE_F, defines: { TYPE: type }, depthTest: false, depthWrite: false,
          uniforms: { uSeed: { value: new THREE.Vector3() }, uPal: { value: [0, 1, 2, 3, 4, 5].map(function () { return new THREE.Vector3(); }) }, uP: { value: new THREE.Vector4() }, uQ: { value: new THREE.Vector4() }, uPass: { value: 0 }, uEps: { value: .004 } } });
        return mats[type];
      }
      function add(job) {
        job.rt = new THREE.WebGLRenderTarget(job.w, job.h, { minFilter: job.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
        job.rt.texture.anisotropy = job.aniso || 1; rts.push(job.rt);
        job.y = 0; job.dead = false; queue.push(job); total++; return job;
      }
      /* one strip of rows. How many rows is learned from how long the last strip took, so one strip costs about the
         same time on a fast and on a slow graphics card and a frame is never held up for long. */
      var pxCost = {};                                   /* milliseconds per pixel, per kind of surface, measured */
      function strip(j, target) {
        var m = mat(j.type), u = m.uniforms, pr = j.params || {}, key = j.type + ":" + j.pass, cost = pxCost[key] || 2e-4, rows = Math.max(2, Math.min(j.h - j.y, Math.round(target / (cost * j.w)))), y = j.y;
        u.uSeed.value.set(pr.sv[0], pr.sv[1], pr.sv[2]); (pr.pal || []).forEach(function (c, i) { if (i < 6) u.uPal.value[i].set(c[0], c[1], c[2]); });
        var P = pr.P || [0, 0, 0, 0], Qq = pr.Q || [0, 0, 0, 0]; u.uP.value.set(P[0], P[1], P[2], P[3]); u.uQ.value.set(Qq[0], Qq[1], Qq[2], Qq[3]); u.uPass.value = j.pass; u.uEps.value = Math.max(.0025, 1.3 * PI / j.h);
        mesh.material = m; j.rt.scissorTest = true; j.rt.scissor.set(0, y, j.w, rows); j.rt.viewport.set(0, 0, j.w, j.h);
        j.rt.texture.generateMipmaps = j.mips !== false && y + rows >= j.h;
        var t0 = performance.now();
        renderer.setRenderTarget(j.rt); renderer.render(scn, cam);
        try { renderer.readRenderTargetPixels(j.rt, 0, y, 1, 1, px); } catch (e) { }           /* waits for the graphics card, so the time is real */
        renderer.setRenderTarget(null);
        var per = Math.max(2e-7, (performance.now() - t0) / (rows * j.w)); pxCost[key] = pxCost[key] ? pxCost[key] * .5 + per * .5 : per;
        j.y += rows;
      }
      return {
        add: add, pending: function () { return queue.length; }, total: function () { return total; }, done: function () { return done; },
        cancel: function (job) { if (!job || job.dead) return; job.dead = true; var i = queue.indexOf(job); if (i >= 0) { queue.splice(i, 1); total--; } drop(job.rt); },
        step: function (budget) {
          var t0 = performance.now(), did = false;
          while (queue.length && performance.now() - t0 < budget) {
            var j = queue[0]; strip(j, Math.max(2, budget * .6)); did = true;
            if (j.y >= j.h) { queue.shift(); done++; j.rt.scissorTest = false; try { j.done(j.rt); } catch (e) { if (window.console) console.error(e); } }
          }
          return did;
        },
        dispose: function () { geo.dispose(); Object.keys(mats).forEach(function (k) { mats[k].dispose(); }); queue = []; }
      };
    })();
    function drop(rt) { if (!rt) return; var i = rts.indexOf(rt); if (i >= 0) rts.splice(i, 1); rt.dispose(); }

    /* ---- shared small textures ---- */
    var tGrey = keep(flat(THREE, 120, 120, 120, 128)), tMid = keep(flat(THREE, 128, 128, 0, 128)), tZero = keep(flat(THREE, 0, 0, 0, 255)), tLive = keep(flat(THREE, 255, 0, 0, 0)), tGrain = keep(grainTex(THREE, 128, true)), tRay = keep(grainTex(THREE, 64, false));
    var tGlow = keep(glowTex(THREE, [[0, "rgba(255,255,255,1)"], [.25, "rgba(255,255,255,.42)"], [.6, "rgba(255,255,255,.1)"], [1, "rgba(255,255,255,0)"]]));

    /* ---- far sky, stars ---- */
    var skyTilt = new THREE.Euler(.95, .4, .5), skyQ = new THREE.Quaternion().setFromEuler(skyTilt);
    var skyMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false });
    var skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat); skyMesh.renderOrder = -100; skyMesh.frustumCulled = false; skyMesh.quaternion.copy(skyQ); scene.add(skyMesh);
    var skyJob = null;
    function bakeSky() { skyJob = bake.add({ type: 5, pass: 0, w: q.sky, h: q.sky / 2, params: { sv: [17.3, 4.1, 9.7], pal: [], P: [0, 0, 0, 0], Q: [0, 0, 0, 0] }, done: function (rt) { var old = skyMat.map; skyMat.map = rt.texture; skyMat.color.setHex(0xffffff); skyMat.needsUpdate = true; if (old && old._rt) drop(old._rt); rt.texture._rt = rt; kick(); } }); }
    var starMat = new THREE.ShaderMaterial({ vertexShader: POINT_V, fragmentShader: POINT_F, uniforms: { uPx: { value: 1 }, uTime: uTime, uTw: { value: reduced ? 0 : 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    var stars = (function () {
      var N = 15000, r = rng(20270101), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N), v = new THREE.Vector3();
      var tints = [[.72, .8, 1], [.86, .9, 1], [1, 1, 1], [1, .96, .86], [1, .86, .66], [1, .7, .5]];
      for (var i = 0; i < N; i++) {
        var u = r() * 2 - 1, a = r() * TAU, inBand = r() < .5;
        if (inBand) { u = (r() + r() + r() - 1.5) * (r() < .5 ? .12 : .3); }
        var s = Math.sqrt(Math.max(0, 1 - u * u)); v.set(Math.cos(a) * s, u, Math.sin(a) * s); if (inBand) v.applyQuaternion(skyQ);
        var dist = 420 + r() * 900; pos[i * 3] = v.x * dist; pos[i * 3 + 1] = v.y * dist; pos[i * 3 + 2] = v.z * dist;
        var m = Math.pow(r(), 9), big = i < 34, sz = big ? 6 + r() * 6 : 1.05 + Math.pow(r(), 2.4) * 1.1 + m * 2.6, br = big ? .85 : .36 + .64 * Math.pow(r(), 1.5) + m * .3, t = tints[Math.min(5, Math.floor(Math.pow(r(), 1.25) * 6))];
        col[i * 3] = t[0] * br; col[i * 3 + 1] = t[1] * br; col[i * 3 + 2] = t[2] * br; size[i] = sz; ph[i] = r();
      }
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 3)); g.setAttribute("aSize", new THREE.BufferAttribute(size, 1)); g.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      var p = new THREE.Points(g, starMat); p.frustumCulled = false; p.renderOrder = -50; scene.add(p); return p;
    })();

    /* ---- the star ---- */
    var sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 32), new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { uTime: uTime } })); scene.add(sun);
    /* the glow is drawn on flat sheets that face the camera's position, so a planet on the near side of the star is in front of the glow */
    var corona = new THREE.Mesh(new THREE.PlaneGeometry(SUN_R * 11, SUN_R * 11), new THREE.ShaderMaterial({ vertexShader: CORONA_V, fragmentShader: CORONA_F, uniforms: { uTime: uTime, uRs: { value: 2 / 11 }, tRay: { value: tRay } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    corona.renderOrder = 5; scene.add(corona);
    var halo = new THREE.Mesh(new THREE.PlaneGeometry(SUN_R * 30, SUN_R * 30), new THREE.MeshBasicMaterial({ map: tGlow, color: 0xff9a4a, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending })); halo.renderOrder = 4; scene.add(halo);

    /* ---- planets ---- */
    var planets = [], moonSet = null, moonJobs = [];
    function v3(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
    function planetMat(p, defs) {
      return new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: PLANET_F, defines: defs,
        uniforms: { tS: { value: tGrey }, tM: { value: tMid }, tD: { value: tLive }, tC: { value: tZero }, tN: { value: tGrain }, tRing: { value: tZero },
          uSun: { value: new THREE.Vector3(1, 0, 0) }, uCenter: { value: new THREE.Vector3() }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uAtmo: { value: v3(p.atmo) }, uLight: { value: v3(p.light) }, uRingN: { value: new THREE.Vector3(0, 1, 0) },
          uBarren: { value: new THREE.Vector3(.58, .56, .54) }, uTime: uTime, uR: { value: p.R }, uFocus: { value: 0 }, uCloudRot: { value: 0 }, uCloud: { value: p.clouds || 0 }, uSpec: { value: p.spec || 0 }, uGloss: { value: p.type === 2 ? .55 : 0 },
          uBump: { value: p.bump || 0 }, uAir: { value: p.air || 0 }, uGas: { value: p.type === 1 ? 1 : 0 }, uDetail: { value: p.type === 1 ? q.detail * .35 : q.detail }, uNight: { value: p.type === 1 ? 1.15 : 1.7 }, uFill: { value: .2 }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) } } });
    }
    function bakePlanet(P, size, cb) {
      var p = P.p, set = { size: size, jobs: [] }, left = 0, par = { sv: p.sv, pal: p.pal, P: p.P, Q: p.Q };
      function one(pass, w, key) { left++; set.jobs.push(bake.add({ type: p.type, pass: pass, w: w, h: w / 2, aniso: maxAniso, params: par, done: function (rt) { set[key] = rt; if (--left === 0) cb(set); } })); }
      one(0, size, "S"); one(1, size, "M"); if (p.type === 0 && p.clouds > 0) one(2, size, "C");
      return set;
    }
    function useSet(P, set) { var u = P.mat.uniforms; u.tS.value = set.S.texture; u.tM.value = set.M.texture; if (set.C) u.tC.value = set.C.texture; kick(); }
    function freeSet(set) { if (!set) return; set.jobs.forEach(function (j) { bake.cancel(j); }); drop(set.S); drop(set.M); drop(set.C); set.S = set.M = set.C = null; }
    function addPlanet(p, i) {
      var P = { p: p, i: i, orbit: new THREE.Group(), pivot: new THREE.Group(), tilt: new THREE.Group(), pos: new THREE.Vector3(), base: null, hi: null, built: false, spinV: 1, spinTo: null, ang: p.phase, moons: [], focusK: 0 };
      P.orbit.rotation.set(Math.sin(p.node) * p.incl, 0, Math.cos(p.node) * p.incl); scene.add(P.orbit); P.orbit.add(P.pivot); P.pivot.add(P.tilt);
      P.tilt.rotation.set(p.tilt * Math.cos(p.node * 3), 0, p.tilt * Math.sin(p.node * 3));
      var defs = {}; if (p.type === 0 && p.clouds > 0) { defs.CLOUDS = 1; defs.CLOUDSH = 1; } if (p.ring) defs.RINGSH = 1; defs.DETAIL = 1;
      P.mat = planetMat(p, defs); var u = P.mat.uniforms;
      P.dataTex = keep(new THREE.DataTexture(p.data, 512, 256, THREE.RGBAFormat)); P.dataTex.magFilter = P.dataTex.minFilter = THREE.LinearFilter; P.dataTex.wrapS = THREE.RepeatWrapping; P.dataTex.wrapT = THREE.ClampToEdgeWrapping; P.dataTex.needsUpdate = true; P.dataVer = p.dataVer; u.tD.value = P.dataTex;
      /* two shapes: a light one while the planet is small on the screen, a fine one when it is in focus */
      P.geoLo = new THREE.SphereGeometry(p.R, 40, 24); P.geoHi = new THREE.SphereGeometry(p.R, 112, 72); P.isHi = false;
      P.mesh = new THREE.Mesh(P.geoLo, P.mat); P.mesh.rotation.y = (p.seed % 628) / 100; P.tilt.add(P.mesh);
      var ra = p.R * (p.type === 1 ? 1.05 : 1.1);
      P.atmoLo = new THREE.SphereGeometry(ra, 32, 16); P.atmoHi = new THREE.SphereGeometry(ra, 80, 48);
      P.atmo = new THREE.Mesh(P.atmoLo, new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: ATMO_F, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { uSun: u.uSun, uCenter: u.uCenter, uAtmo: u.uAtmo, uR: { value: p.R * .995 }, uRa: { value: ra }, uAir: { value: p.air * 1.4 }, uTime: uTime, tD: { value: P.dataTex } } }));
      P.atmo.renderOrder = 1; P.mesh.add(P.atmo);
      if (p.ring) {
        P.ringTex = keep(ringTex(THREE, p.ring)); u.tRing.value = P.ringTex; u.uRing.value.set(p.ring.inner, p.ring.outer, 1, 1);
        var rg = new THREE.RingGeometry(p.R * p.ring.inner, p.R * p.ring.outer, 128, 1); rg.rotateX(-PI / 2);
        P.ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({ vertexShader: RING_V, fragmentShader: RING_F, transparent: true, side: THREE.DoubleSide, depthWrite: false,
          uniforms: { tRing: { value: P.ringTex }, uSun: u.uSun, uCenter: u.uCenter, uRingN: u.uRingN, uR: { value: p.R }, uLife: { value: 0 }, uRR: { value: new THREE.Vector2(p.R * p.ring.inner, p.R * p.ring.outer) } } }));
        P.ring.renderOrder = 2; P.tilt.add(P.ring);
      }
      p.moons.forEach(function (mn) {
        var piv = new THREE.Group(); piv.rotation.set(mn.incl, mn.phase, 0);
        var mm = planetMat({ atmo: [.6, .6, .7], light: [0, 0, 0], R: mn.r, clouds: 0, spec: 0, bump: 1.4, air: .05, type: 3 }, {});
        mm.uniforms.uDetail.value = 0; mm.uniforms.uBarren.value.set(.5, .49, .48);
        var mesh = new THREE.Mesh(new THREE.SphereGeometry(mn.r, 20, 12), mm); mesh.position.set(mn.dist, 0, 0); mesh.rotation.y = mn.phase * 3; piv.add(mesh); P.tilt.add(piv);
        P.moons.push({ piv: piv, mesh: mesh, mat: mm, mn: mn });
      });
      /* the orbit: a fine line, brighter just behind the planet */
      var SEG = 256, lp = new Float32Array(SEG * 3), lt = new Float32Array(SEG);
      for (var k = 0; k < SEG; k++) { var a = k / SEG * TAU; lp[k * 3] = Math.cos(a) * p.orbit; lp[k * 3 + 1] = 0; lp[k * 3 + 2] = Math.sin(a) * p.orbit; lt[k] = k / SEG; }
      var lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3)); lg.setAttribute("aT", new THREE.BufferAttribute(lt, 1));
      P.line = new THREE.LineLoop(lg, new THREE.ShaderMaterial({ vertexShader: ORBIT_V, fragmentShader: ORBIT_F, transparent: true, depthWrite: false, uniforms: { uHead: { value: 0 }, uBase: { value: .12 }, uTrail: { value: .5 }, uCol: { value: new THREE.Vector3(.55, .68, 1) } } }));
      P.line.frustumCulled = false; P.orbit.add(P.line);
      P.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: tGlow, color: new THREE.Color(p.atmo[0] * .6 + .4, p.atmo[1] * .6 + .35, p.atmo[2] * .5 + .2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      P.aura.scale.set(p.R * 5.2, p.R * 5.2, 1); P.aura.renderOrder = 0; P.pivot.add(P.aura);
      planets.push(P); applyState(P);
      P.base = bakePlanet(P, q.tex, function (set) { useSet(P, set); P.built = true; });
      return P;
    }
    /* things that follow the planet's mastery as a whole */
    function applyState(P) {
      var p = P.p, lit = clamp((p.lit || 0) / 100, 0, 1), started = p.T && p.T.length ? (p.started || 0) / p.T.length : 0;
      P.atmo.material.uniforms.uAir.value = p.air * (0.2 + 1.0 * Math.max(lit, started * .5)) * 1.4;
      if (P.ring) P.ring.material.uniforms.uLife.value = Math.max(lit, started * .4);
      P.auraTo = p.full ? .34 : 0; P.line.material.uniforms.uCol.value.set(p.weak && p.weak.length ? .95 : .55, p.weak && p.weak.length ? .5 : .68, p.weak && p.weak.length ? .42 : 1);
    }
    function ensureMoonSet() {
      if (moonSet || !model.some(function (p) { return p.moons.length; })) return;
      var par = { sv: [31.4, 15.9, 26.5], pal: [[.3, .3, .32], [.62, .6, .57], [.45, .4, .36], [.8, .78, .74], [0, 0, 0], [0, 0, 0]], P: [1, .8, .3, 1], Q: [1, 0, 0, 0] }; moonSet = {};
      [0, 1].forEach(function (pass) { moonJobs.push(bake.add({ type: 3, pass: pass, w: 256, h: 128, params: par, done: function (rt) { moonSet[pass ? "M" : "S"] = rt; if (moonSet.S && moonSet.M) planets.forEach(function (P) { P.moons.forEach(function (m) { m.mat.uniforms.tS.value = moonSet.S.texture; m.mat.uniforms.tM.value = moonSet.M.texture; }); }); kick(); } })); });
    }

    /* ---- camera ---- */
    var W = 1, H = 1, inset = { right: 0, bottom: 0, top: 0 }, ofs = { x: 0, y: 0 }, tanV = Math.tan(18 * PI / 180);
    var cam = { yaw: .55, pitch: .4, dist: 80, tgt: new THREE.Vector3() }, goalDist = 80, vel = { yaw: 0, pitch: 0 }, foc = -1, selT = -1, fly = null, idleAt = 0, dirty = 3, userSys = false, userFoc = false;
    function avail() { return { w: Math.max(120, W - inset.right), h: Math.max(120, H - inset.bottom - inset.top) }; }
    function small() { return W < 640; }
    function sysPitch() { return small() ? .5 : .4; }
    /* computers and tablets see the whole system; a phone starts closer (the planets would be dots) and can pinch out to see it all */
    function sysFit() { var a = avail(), Rm = (o.extent || 12) + .8, p = sysPitch(), dh = Rm * H / (tanV * a.w * .95), dv = Rm * (Math.sin(p) + .14) * H / (tanV * a.h * .92); return Math.max(dh, dv); }
    function sysDist() { return sysFit() * (small() && model.length > 4 ? .72 : 1); }
    function sysMax() { return sysFit() * 1.1; }
    function reff(P) { return P.p.R * (P.p.ring ? P.p.ring.outer * .8 : 1); }
    function focusDist(P) { var a = avail(), px = .6 * Math.min(a.w, a.h) / 2; return reff(P) * (H / 2) / (tanV * px); }
    function limits() { var P = planets[foc]; return P ? [P.p.R * 2.0, reff(P) * 11] : [SUN_R * 5, sysMax()]; }
    function clampDist(d) { var l = limits(); return clamp(d, l[0], l[1]); }
    function clampPitch(p) { return foc >= 0 ? clamp(p, -1.25, 1.25) : clamp(p, .06, 1.45); }
    function startFly(to, yaw, pitch, dist, dur) {
      if (!dur) { cam.yaw = yaw; cam.pitch = pitch; cam.dist = goalDist = dist; fly = null; if (to >= 0) cam.tgt.copy(planets[to].pos); else cam.tgt.set(0, 0, 0); vel.yaw = vel.pitch = 0; kick(); return; }
      fly = { t: 0, dur: dur, to: to, from: cam.tgt.clone(), y0: cam.yaw, y1: cam.yaw + wrapPi(yaw - cam.yaw), p0: cam.pitch, p1: pitch, d0: cam.dist, d1: dist, user: false }; goalDist = dist; vel.yaw = vel.pitch = 0; kick();
    }
    function focus(i, instant) {
      var prev = planets[foc]; foc = planets[i] ? i : -1; selT = -1; userFoc = false; var P = planets[foc]; if (P) P.lastAng = null;
      if (prev && prev !== P) { prev.spinTo = null; if (prev.hi) { var h = prev.hi; prev.hi = null; if (prev.base && prev.base.S) useSet(prev, prev.base); freeSet(h); } }
      var dur;
      if (P) {
        updateWorld(); var sx = -P.pos.x, sz = -P.pos.z, a = Math.atan2(sx, sz) + .95, pt = .2;            /* stand to one side of the sunlit face */
        if (P.p.ring) { /* look at the rings from their sunlit side */
          P.tilt.getWorldQuaternion(wq); wv.set(0, 1, 0).applyQuaternion(wq); var sl = Math.sqrt(sx * sx + sz * sz) || 1, sd = (sx * wv.x + sz * wv.z) / sl;
          pt = .34; var up = Math.cos(pt) * (Math.sin(a) * wv.x + Math.cos(a) * wv.z) + Math.sin(pt) * wv.y, dn = Math.cos(pt) * (Math.sin(a) * wv.x + Math.cos(a) * wv.z) - Math.sin(pt) * wv.y;
          if (Math.abs(sd) > .04 && up * sd < 0 && dn * sd > 0) pt = -pt;
        }
        dur = (instant || reduced) ? 0 : 1.9; startFly(foc, a, pt, focusDist(P), dur);
        if (q.focus > q.tex && !P.hi) { var set = bakePlanet(P, q.focus, function (s) { if (P.hi === s && planets[foc] === P) useSet(P, s); else freeSet(s); }); P.hi = set; }
      } else { dur = (instant || reduced) ? 0 : 1.7; startFly(-1, cam.yaw, sysPitch(), sysDist(), dur); userSys = false; }
      idleAt = performance.now() + 2500; kick();
    }
    var tmpQ = null, tmpV = null, tmpV2 = null;
    function select(ti, turn) {
      var P = planets[foc]; selT = ti; if (!P) return; kick();
      if (ti < 0 || !P.p.reg || !P.p.reg.cen[ti]) { P.spinTo = null; return; }
      if (turn === false) { P.spinTo = { hold: true }; return; }
      /* turn the planet (not the camera) so the region faces the student, and keep it there */
      updateWorld(); var c = P.p.reg.cen[ti]; tmpQ = tmpQ || new THREE.Quaternion(); tmpV = tmpV || new THREE.Vector3();
      P.tilt.getWorldQuaternion(tmpQ); tmpQ.invert(); tmpV.copy(camera.position).sub(P.pos).normalize().applyQuaternion(tmpQ);
      var want = Math.atan2(tmpV.x, tmpV.z) - Math.atan2(c[0], c[2]), cur = P.mesh.rotation.y, to = cur + wrapPi(want - cur);
      P.spinTo = { from: cur, to: to, t: 0, dur: reduced ? 0 : .9 }; if (reduced) { P.mesh.rotation.y = to; P.spinTo = { hold: true }; }
      var lat = Math.asin(clamp(c[1], -1, 1)); if (!reduced) fly = { t: 0, dur: .9, to: foc, from: cam.tgt.clone(), y0: cam.yaw, y1: cam.yaw, p0: cam.pitch, p1: clamp(lat * .75, -.8, .8), d0: cam.dist, d1: cam.dist, user: false }; else cam.pitch = clamp(lat * .75, -.8, .8);
    }

    /* ---- size, pause ---- */
    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; W = w; H = h;
      renderer.setPixelRatio(Math.max(.5, q.pr * scale)); renderer.setSize(W, H, false); camera.aspect = W / H; starMat.uniforms.uPx.value = renderer.getPixelRatio() * (coarse ? .85 : 1) * (W > 1500 ? 1.15 : 1);
      if (!fly && foc < 0 && !userSys) { cam.dist = goalDist = sysDist(); cam.pitch = sysPitch(); }
      goalDist = clampDist(goalDist); kick();
    }
    var visible = true, hidden = document.hidden, io = null, ro = null;
    if ("IntersectionObserver" in window) { io = new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }); io.observe(stage); }
    if ("ResizeObserver" in window) { ro = new ResizeObserver(function () { resize(); }); ro.observe(stage); } else on(window, "resize", resize);
    on(document, "visibilitychange", function () { hidden = document.hidden; if (hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
    function wake() { if (alive && !lost && !raf && !hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function kick(n) { dirty = Math.max(dirty, reduced ? 3 : (n || 50)); }      /* with reduced motion nothing eases, so a few frames are enough */

    /* ---- pointer, wheel, pick ---- */
    var pts = {}, np = 0, drag = null, pinch = null, ray = new THREE.Vector3(), ro3 = new THREE.Vector3(), hoverI = -1, kbHover = -1, lastHover = 0;
    function rel(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function setRay(x, y) { ray.set(x / W * 2 - 1, -(y / H) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize(); ro3.copy(camera.position); }
    function hit(c, R) { var ox = c.x - ro3.x, oy = c.y - ro3.y, oz = c.z - ro3.z, tc = ox * ray.x + oy * ray.y + oz * ray.z; if (tc < 0) return -1; var d2 = ox * ox + oy * oy + oz * oz - tc * tc; if (d2 > R * R) return -1; return tc - Math.sqrt(R * R - d2); }
    function pickAt(x, y, minPx) {
      setRay(x, y); var best = -1, bt = 1e9;
      planets.forEach(function (P, i) { var d = P.pos.distanceTo(camera.position), R = Math.max(reff(P) * (i === foc ? 1 : 1.12), i === foc ? 0 : d * tanV * minPx / (H / 2)); var t = hit(P.pos, R); if (t >= 0 && t < bt) { bt = t; best = i; } });
      return best;
    }
    function tap(x, y, type) {
      var i = pickAt(x, y, type === "mouse" ? 12 : 24); if (i < 0) return;
      if (i !== foc) { if (hooks.pick) hooks.pick(i); return; }
      var P = planets[i], t = hit(P.pos, P.p.R); if (t < 0) return;
      tmpV2 = tmpV2 || new THREE.Vector3(); tmpV2.copy(ray).multiplyScalar(t).add(ro3); P.mesh.worldToLocal(tmpV2).normalize();
      var id = o.idAt(P.p.reg, tmpV2.x, tmpV2.y, tmpV2.z); if (hooks.pickTopic) hooks.pickTopic(i, id);
    }
    function pdist() { var k = Object.keys(pts); if (k.length < 2) return 1; var a = pts[k[0]], b = pts[k[1]]; return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)); }
    on(canvas, "pointerdown", function (e) {
      if (e.button !== undefined && e.button > 0) return; try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
      var r = rel(e); pts[e.pointerId] = { x: r.x, y: r.y }; np = Object.keys(pts).length;
      if (np === 1) { drag = { x: r.x, y: r.y, t: performance.now(), moved: 0, type: e.pointerType }; vel.yaw = vel.pitch = 0; } else if (np === 2) { pinch = { d: pdist(), d0: goalDist }; drag = null; }
      if (hooks.drag) hooks.drag(true); kick();
    });
    on(canvas, "pointermove", function (e) {
      var p = pts[e.pointerId], r = rel(e);
      if (!p) { if (e.pointerType === "mouse") { var now = performance.now(); if (now - lastHover > 60) { lastHover = now; var h = ready ? pickAt(r.x, r.y, 10) : -1; if (h === foc) h = -1; if (h !== hoverI) { hoverI = h; if (hooks.hover) hooks.hover(h); kick(10); } } } return; }
      var dx = r.x - p.x, dy = r.y - p.y; p.x = r.x; p.y = r.y;
      if (pinch && np >= 2) { goalDist = clampDist(pinch.d0 * pinch.d / pdist()); if (fly) fly.d1 = goalDist; if (foc < 0) userSys = true; else userFoc = true; }
      else if (drag) {
        drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved < 4) return;
        var k = (foc >= 0 ? 2.6 : 2.2) / Math.max(320, Math.min(W, H)); cam.yaw -= dx * k * 1.25; cam.pitch = clampPitch(cam.pitch + dy * k); vel.yaw = -dx * k * 1.25; vel.pitch = dy * k; if (fly) fly.user = true; if (foc < 0) userSys = true;
      }
      kick();
    });
    function up(e) {
      var p = pts[e.pointerId]; if (!p) return; delete pts[e.pointerId]; np = Object.keys(pts).length; try { canvas.releasePointerCapture(e.pointerId); } catch (x) { }
      if (drag && e.type === "pointerup" && drag.moved < 8 && performance.now() - drag.t < 600) { vel.yaw = vel.pitch = 0; tap(p.x, p.y, drag.type); }
      if (np < 2) pinch = null; if (np === 0) { drag = null; if (hooks.drag) hooks.drag(false); } else if (np === 1) { var k = Object.keys(pts)[0]; drag = { x: pts[k].x, y: pts[k].y, t: 0, moved: 99, type: "touch" }; }
      idleAt = performance.now() + 4000; kick();
    }
    on(canvas, "pointerup", up); on(canvas, "pointercancel", up);
    on(canvas, "pointerleave", function (e) { if (e.pointerType === "mouse" && hoverI !== -1) { hoverI = -1; if (hooks.hover) hooks.hover(-1); } });
    var wheelAt = 0, wheelPage = false;
    on(window, "wheel", function (e) { var now = performance.now(); if (now - wheelAt > 350) wheelPage = e.target !== canvas; wheelAt = now; }, { passive: true, capture: true });
    on(canvas, "wheel", function (e) {
      if (wheelPage) return;                                                    /* the student is scrolling the page, not zooming */
      var f = Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -260, 260) * .0016), nd = clampDist(goalDist * f);
      if (Math.abs(nd - goalDist) < goalDist * 1e-3) return;                 /* at the end of the zoom: let the page scroll */
      e.preventDefault(); goalDist = nd; if (fly) fly.d1 = nd; if (foc < 0) userSys = true; else userFoc = true; idleAt = performance.now() + 4000; kick();
    }, { passive: false });
    function gone() { if (lost) return; lost = true; cancelAnimationFrame(raf); raf = 0; if (alive && hooks.fail) setTimeout(function () { if (alive) hooks.fail(); }, 0); }
    on(canvas, "webglcontextlost", function (e) { e.preventDefault(); gone(); });

    /* ---- per frame ---- */
    var last = performance.now(), wq = new THREE.Quaternion(), wv = new THREE.Vector3(), pv = new THREE.Vector3(), Pl = [], Mk = [], msAvg = 16, cpuAvg = 2, slow = 0, fast = 0, warm = 0, floorScale = .5, lastStep = 0;
    function updateWorld() {
      planets.forEach(function (P) { var p = P.p; P.ang = p.phase + sim * p.omega + (p.wob || 0) * Math.sin(sim * (p.wobF || 0) + (p.wobP || 0)); P.pivot.position.set(Math.cos(P.ang) * p.orbit, 0, Math.sin(P.ang) * p.orbit); });
      scene.updateMatrixWorld(true);
      planets.forEach(function (P) { P.pivot.getWorldPosition(P.pos); });
    }
    function update(dt) {
      var now = performance.now(), i;
      planets.forEach(function (P) {
        var p = P.p, target = (P.spinTo ? 0 : 1); P.spinV += (target - P.spinV) * Math.min(1, dt * 3);
        if (P.spinTo && !P.spinTo.hold) { var s = P.spinTo; s.t = Math.min(1, s.t + dt / Math.max(.001, s.dur)); P.mesh.rotation.y = s.from + (s.to - s.from) * ease(s.t); if (s.t >= 1) P.spinTo = { hold: true }; kick(4); }
        else if (!reduced) P.mesh.rotation.y += dt * p.spinS * P.spinV;
        if (!reduced) P.moons.forEach(function (m) { m.piv.rotation.y += dt * m.mn.speed; m.mesh.rotation.y += dt * .1; });
      });
      updateWorld();
      /* while a planet is in focus the camera goes round the star with it, so the sunlight stays where it was */
      if (foc >= 0 && !reduced) { var F0 = planets[foc]; if (F0.lastAng != null && F0.lastFoc === foc) cam.yaw -= F0.ang - F0.lastAng; F0.lastAng = F0.ang; F0.lastFoc = foc; }
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.dur); var e = ease(fly.t), to = fly.to >= 0 ? planets[fly.to].pos : wv.set(0, 0, 0);
        cam.tgt.lerpVectors(fly.from, to, e);
        if (!fly.user) { cam.yaw = fly.y0 + (fly.y1 - fly.y0) * e; cam.pitch = fly.p0 + (fly.p1 - fly.p0) * e; }
        cam.dist = Math.exp(Math.log(fly.d0) + (Math.log(fly.d1) - Math.log(fly.d0)) * e) * (1 + .1 * Math.sin(PI * e) * (fly.to >= 0 && fly.d0 > fly.d1 * 2 ? 1 : 0));
        if (fly.t >= 1) { goalDist = fly.d1; fly = null; idleAt = now + 2500; } kick(4);
      } else {
        if (foc >= 0) cam.tgt.copy(planets[foc].pos); else cam.tgt.multiplyScalar(Math.max(0, 1 - dt * 4));
        if (!drag && !pinch) {
          if (reduced) vel.yaw = vel.pitch = 0;
          if (Math.abs(vel.yaw) > 1e-4 || Math.abs(vel.pitch) > 1e-4) { cam.yaw += vel.yaw; cam.pitch = clampPitch(cam.pitch + vel.pitch); var dk = Math.pow(.0025, dt); vel.yaw *= dk; vel.pitch *= dk; kick(4); }
          else if (!reduced && now > idleAt) cam.yaw += dt * (foc >= 0 ? .012 : .028);
        }
        var dd = goalDist - cam.dist; if (Math.abs(dd) > 1e-4 * cam.dist) { cam.dist += dd * (reduced ? 1 : Math.min(1, dt * 7)); kick(4); }
      }
      /* the picture's centre moves aside for the panel */
      var ox = inset.right / 2, oy = (inset.bottom - inset.top) / 2, kx = Math.min(1, dt * 6); ofs.x += (ox - ofs.x) * (reduced ? 1 : kx); ofs.y += (oy - ofs.y) * (reduced ? 1 : kx);
      if (Math.abs(ox - ofs.x) > .3 || Math.abs(oy - ofs.y) > .3) kick(4);
      camera.setViewOffset(W, H, ofs.x, ofs.y, W, H);
      var cp = Math.cos(cam.pitch); camera.position.set(cam.tgt.x + cam.dist * cp * Math.sin(cam.yaw), cam.tgt.y + cam.dist * Math.sin(cam.pitch), cam.tgt.z + cam.dist * cp * Math.cos(cam.yaw)); camera.lookAt(cam.tgt); camera.updateMatrixWorld(true);
      skyMesh.position.copy(camera.position); corona.lookAt(camera.position); halo.lookAt(camera.position);
      for (i = 0; i < planets.length; i++) {
        var P = planets[i], p = P.p, u = P.mat.uniforms, f = i === foc ? 1 : 0;
        u.uSun.value.copy(P.pos).multiplyScalar(-1).normalize(); u.uCenter.value.copy(P.pos);
        P.tilt.getWorldQuaternion(wq); u.uAxis.value.set(0, 1, 0).applyQuaternion(wq); u.uRingN.value.copy(u.uAxis.value);
        if (!reduced) u.uCloudRot.value = (T * .0016 * (1 + (p.seed % 7) * .1)) % 1;
        P.focusK += (f - P.focusK) * (reduced ? 1 : Math.min(1, dt * 3)); if (Math.abs(f - P.focusK) > .01) kick(4); u.uFocus.value = P.focusK;
        var hi = f === 1 || P.focusK > .04; if (hi !== P.isHi) { P.isHi = hi; P.mesh.geometry = hi ? P.geoHi : P.geoLo; P.atmo.geometry = hi ? P.atmoHi : P.atmoLo; } u.uFill.value = .2 * (1 - P.focusK) + .012;
        P.line.material.uniforms.uHead.value = ((P.ang / TAU) % 1 + 1) % 1;
        var hot = (i === hoverI || i === kbHover || i === foc) ? 1 : 0; P.line.material.uniforms.uBase.value += ((foc >= 0 ? (f ? .2 : .05) : hot ? .34 : .13) - P.line.material.uniforms.uBase.value) * Math.min(1, dt * 6);
        P.line.material.uniforms.uTrail.value = foc >= 0 ? (f ? .35 : .12) : .5;
        var ao = P.aura.material.opacity, at = (P.auraTo || 0) * (reduced ? 1 : .86 + .14 * Math.sin(T * .9 + i)); P.aura.material.opacity = ao + (at - ao) * Math.min(1, dt * 2); P.aura.visible = P.aura.material.opacity > .004;
        P.moons.forEach(function (m) { var mu = m.mat.uniforms; m.mesh.getWorldPosition(mu.uCenter.value); mu.uSun.value.copy(mu.uCenter.value).multiplyScalar(-1).normalize(); });
        if (P.dataVer !== p.dataVer) { P.dataVer = p.dataVer; P.dataTex.needsUpdate = true; applyState(P); }
      }
    }
    function labels() {
      if (!hooks.place) return; var i, k = (H / 2) / tanV;
      Pl.length = planets.length;
      for (i = 0; i < planets.length; i++) {
        var P = planets[i]; pv.copy(P.pos).project(camera); var d = P.pos.distanceTo(camera.position), a = Pl[i] || (Pl[i] = {});
        a.x = (pv.x * .5 + .5) * W; a.y = (-pv.y * .5 + .5) * H; a.r = P.p.R / d * k * (P.p.ring ? 1.25 : 1.05); a.on = pv.z < 1 && pv.z > -1; a.fade = clamp((a.r - 2.2) / 3, 0, 1);
      }
      var F = planets[foc], out = null;
      if (F && F.p.T.length && (!fly || fly.t > .55)) {
        var cen = F.p.reg.cen, n = F.p.T.length, cd = F.pos.distanceTo(camera.position), hz = F.p.R / cd, fade = fly ? clamp((fly.t - .55) / .35, 0, 1) : 1; Mk.length = n; pv.copy(F.pos).project(camera); var cx = (pv.x * .5 + .5) * W;
        for (i = 0; i < n; i++) {
          var c = cen[i], m = Mk[i] || (Mk[i] = {}); wv.set(c[0] * F.p.R * 1.01, c[1] * F.p.R * 1.01, c[2] * F.p.R * 1.01); F.mesh.localToWorld(wv);
          var nx = wv.x - F.pos.x, ny = wv.y - F.pos.y, nz = wv.z - F.pos.z, nl = Math.sqrt(nx * nx + ny * ny + nz * nz), vx = camera.position.x - F.pos.x, vy = camera.position.y - F.pos.y, vz = camera.position.z - F.pos.z;
          var facing = (nx * vx + ny * vy + nz * vz) / (nl * cd); pv.copy(wv).project(camera);
          m.x = (pv.x * .5 + .5) * W; m.y = (-pv.y * .5 + .5) * H; m.cx = cx; m.vis = clamp((facing - hz - .06) / .2, 0, 1) * fade;
        }
        out = Mk;
      }
      hooks.place(Pl, out, W, H);
    }
    /* Too slow for more than a second: draw fewer pixels (in steps), and when that is not enough switch to Low.
       "High" chosen by hand is left alone; "Low" chosen by hand still lowers the resolution when it must. */
    function perf(dtms) {
      if (dtms > 400) return; msAvg += (dtms - msAvg) * (dtms > 60 ? .2 : .06); warm += dtms; if (warm < 900) return;
      if (!adapt) return; var now = performance.now(); if (now - lastStep < 1500) return;
      if (msAvg > 26) { slow += dtms; if (slow > 1100) { slow = 0; lastStep = now; if (scale > floorScale + .01) { scale = Math.max(floorScale, scale * (msAvg > 55 ? .64 : .8)); resize(); } else if (level === "high" && auto) { setQuality("low", true); } } } else slow = 0;
    }
    function frame(now) {
      raf = 0; if (!alive || lost) return; if (hidden) return; if (gl.isContextLost()) { gone(); return; } raf = requestAnimationFrame(frame);
      var dtms = now - last, dt = Math.min(.05, Math.max(0, dtms / 1000)); last = now; frames++;
      if (!visible) return;
      var baked = bake.step(ready ? 5 : 26);
      if (!ready) {
        if (hooks.progress) hooks.progress(planets.filter(function (P) { return P.built; }).length, planets.length);
        if (planets.every(function (P) { return P.built; }) && skyMat.map && !bake.pending()) { ready = true; intro(); if (hooks.ready) hooks.ready(); } else return;
      }
      if (baked) kick(2);
      if (reduced && dirty <= 0) return;
      if (dirty > 0) dirty--;
      if (!reduced) { T += dt; sim += dt; uTime.value = T; perf(dtms); }
      var c0 = performance.now(); update(dt); renderer.setRenderTarget(null); renderer.render(scene, camera); drawn++; labels(); cpuAvg += (performance.now() - c0 - cpuAvg) * .05;
    }
    function intro() {
      resize(); var d = sysDist(), p = sysPitch(); userSys = false;
      if (reduced) { startFly(-1, .55, p, d, 0); return; }
      cam.yaw = -.25; cam.pitch = p + .32; cam.dist = d * 1.9; cam.tgt.set(0, 0, 0); goalDist = d; fly = { t: 0, dur: 3.2, to: -1, from: new THREE.Vector3(), y0: cam.yaw, y1: .55, p0: cam.pitch, p1: p, d0: cam.dist, d1: d, user: false }; idleAt = performance.now() + 5000;
    }
    function setQuality(lv, byAuto) {
      if (lv !== "high" && lv !== "low") return; if (!byAuto) { auto = false; adapt = lv === "low"; scale = 1; } else scale = Math.max(scale, .8);
      var was = q; level = lv; q = Q(); stars.geometry.setDrawRange(0, q.stars);
      planets.forEach(function (P) { P.mat.uniforms.uDetail.value = P.p.type === 1 ? q.detail * .35 : q.detail; });
      if (q.tex !== was.tex) planets.forEach(function (P) { var old = P.base; P.base = bakePlanet(P, q.tex, function (set) { if (P.base !== set) { freeSet(set); return; } if (!P.hi || !P.hi.S) useSet(P, set); freeSet(old); }); });
      if (q.sky !== was.sky) bakeSky();
      resize(); warm = 0; slow = 0; msAvg = 16; lastStep = performance.now(); if (hooks.quality) hooks.quality(level, !!byAuto); kick();
    }

    /* ---- build ---- */
    try {
      bakeSky(); stars.geometry.setDrawRange(0, q.stars);
      model.forEach(addPlanet); ensureMoonSet();
      resize(); cam.dist = goalDist = sysDist(); cam.pitch = sysPitch(); updateWorld();
    } catch (e) { if (window.console) console.error(e); try { destroy(); } catch (x) { } return null; }
    raf = requestAnimationFrame(frame);

    function destroy() {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); raf = 0;
      offs.forEach(function (f) { try { f(); } catch (e) { } }); offs = []; if (io) io.disconnect(); if (ro) ro.disconnect();
      scene.traverse(function (ob) { if (ob.geometry) ob.geometry.dispose(); if (ob.material) ob.material.dispose(); });
      planets.forEach(function (P) { [P.geoLo, P.geoHi, P.atmoLo, P.atmoHi].forEach(function (g) { if (g) g.dispose(); }); });
      bake.dispose(); rts.slice().forEach(function (rt) { rt.dispose(); }); rts = []; texs.forEach(function (t) { t.dispose(); }); texs = [];
      renderer.renderLists.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas); canvas.width = canvas.height = 1;
      planets = []; model = []; hooks = {};
    }
    return {
      quality: function () { return level; }, setQuality: function (lv) { setQuality(lv, false); },
      hover: function (i) { kbHover = i; kick(10); }, redraw: function () { kick(); },
      setInset: function (x) { inset = { right: x.right || 0, bottom: x.bottom || 0, top: x.top || 0 }; if (ready && foc < 0 && !userSys) { goalDist = sysDist(); if (fly && fly.to < 0) fly.d1 = goalDist; } else if (ready && foc >= 0 && planets[foc] && !userFoc) { goalDist = focusDist(planets[foc]); if (fly && fly.to === foc) fly.d1 = goalDist; } goalDist = clampDist(goalDist); kick(); },
      focus: focus, select: select,
      refresh: function (i) { var P = planets[i]; if (P) { P.dataVer = -1; kick(); } },
      zoom: function (f) { goalDist = clampDist(goalDist * f); if (fly) fly.d1 = goalDist; if (foc < 0) userSys = true; else userFoc = true; idleAt = performance.now() + 4000; kick(); },
      info: function () {
        var mem = renderer.info.memory;
        return { mode: "3d", ready: ready, frames: frames, drawn: drawn, running: !!raf, hidden: hidden, visible: visible, ms: Math.round(msAvg * 10) / 10, cpu: Math.round(cpuAvg * 100) / 100, fps: Math.round(1000 / Math.max(1, msAvg)), scale: Math.round(scale * 100) / 100, level: level, auto: auto,
          pr: renderer.getPixelRatio(), focus: foc, sel: selT, flying: !!fly, pending: bake.pending(), textures: mem.textures, geometries: mem.geometries, programs: (renderer.info.programs || []).length, targets: rts.length, listeners: offs.length,
          cam: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, x: camera.position.x, y: camera.position.y, z: camera.position.z }, tex: q.tex, focusTex: q.focus, stars: q.stars, size: [W, H],
          planets: planets.map(function (P) { return { x: P.pos.x, y: P.pos.y, z: P.pos.z, built: P.built, hi: !!(P.hi && P.hi.S), spin: P.mesh.rotation.y }; }) };
      },
      /* for the tests: draw one frame and read back the colours of a small box (CSS pixels from the stage's top left) */
      probe: function (x, y, w, h) {
        if (!ready || !alive || lost) return null; update(0); renderer.setRenderTarget(null); renderer.render(scene, camera);
        var pr = renderer.getPixelRatio(), bw = Math.max(1, Math.round(w * pr)), bh = Math.max(1, Math.round(h * pr)), buf = new Uint8Array(bw * bh * 4), r = 0, g = 0, b = 0, mx = 0, n = bw * bh;
        gl.readPixels(Math.round(x * pr), Math.round((H - y - h) * pr), bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (var i = 0; i < n; i++) { var R = buf[i * 4], G = buf[i * 4 + 1], B = buf[i * 4 + 2]; r += R; g += G; b += B; var l = .3 * R + .59 * G + .11 * B; if (l > mx) mx = l; }
        return { r: r / n, g: g / n, b: b / n, max: mx, n: n };
      },
      destroy: destroy
    };
  }
  window.EVUniverse3D = { create: create };
})();
