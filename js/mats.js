/* Materials: the shared surface library. Ageing, dust, wear, bump and street reflections, all worked out from where a thing stands in the
   world, so every object weathers the same way and nothing repeats. patch() in engine.js puts MATS.head in front of every material. */
const MATS = {
  /* uMQ: 0 on the lowest setting (same colours and wear, no close-up grain), 1 otherwise */
  U: { uMQ: { value: tier === 'Low' ? 0 : 1 } },
  head: `\n#if NUM_DIR_LIGHT_SHADOWS < 2\nconst float uMQ=0.;\n#else\nuniform float uMQ;\n#endif\n
float mLum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
/* sun-bleached paint: less colour, a little chalky */
vec3 mFade(vec3 c,float k){float l=mLum(c);return mix(c,vec3(l)*vec3(1.05,1.,.92)+.012,k);}
/* the dust of the city: pale, grey-brown */
const vec3 mDust=vec3(.31,.262,.2);
`,
  /* for materials that carry the wall pictures (tW). Layers 4 and 5 are evened-out photographs of bleached and flaking plaster: .214 means no change */
  wall: `/* a painted wall that has stood through years of sun and rain. u metres along and up from the ground, top metres down from its upper edge, sd its own number, age 0..1 */
/* Shade shows every cloudy patch two to three times as strongly as sun does, and pale paint hits the .68 ceiling below, so patches used to change hue as well.
   So a wall has a calmer colour for sky light. mCl: how much the cloudy pictures have changed the colour so far (a caller may start it off).
   mSh: calm colour over full colour; engine.js lays it on the sky light where the sun does not reach. Streaks, damp and dust stay in both */
vec3 mCl=vec3(1.),mSh=vec3(1.);
vec3 mWall(vec3 c,vec2 u,float top,float sd,float age,inout float rg){
 /* Besant Nagar (the box in bn-kit.js) is repainted every few years: far less patching and staining there */
 float bn=step(-700.,vWP.x)*step(vWP.x,650.)*step(3900.,vWP.z)*step(vWP.z,5450.),pk=1.-bn*(1.-smoothstep(.45,.75,age))*.72;age*=mix(1.,.6,bn*(1.-smoothstep(.5,.8,age)));
 float a=ns(u*.17+sd*13.),b=ns(u*.61+sd*5.),n=ns(u*2.7+sd*9.);
 {float m=max(c.r,max(c.g,c.b));c=mFade(c,min(.06+.2*a+.1*age+.14*smoothstep(.72,.97,1.-min(c.g,c.b)/max(m,.001))*smoothstep(.04,.15,m),.8));}float tn=.9+.22*a+.18*b;c*=tn;mCl*=tn;
 /* each wall has the stain pictures its own way: turned left or right, larger or smaller, drawn out here and there, strong on one stretch and nearly gone on the next */
 float v1=fract(sd*13.7+.31),v2=fract(sd*29.3+.17),bl=mix(.2,1.35,smoothstep(.3,.68,a*.65+b*.35))*(.5+.6*v2);vec2 uq=vec2(v1<.5?u.x:-u.x,-u.y)+vec2(a*1.5+v2*5.,b*.35-a*1.1);
 vec3 p4=texture(tW,vec3(uq*(.15+.13*v2)+sd*7.,4.)).rgb*4.67;p4=mix(vec3(mLum(p4)),p4,.45);float pe=step(.8,h1(vec2(sd*91.7,3.1)));p4=mix(vec3(1.),p4,min((.28+.5*pe)*pk*bl,1.));c*=p4;mCl*=p4;
 if(age>.4&&uMQ>.5){vec3 p5=texture(tW,vec3(vec2(-uq.x,uq.y)*(.12+.1*v1)+sd*3.,5.)).rgb*4.67;p5=mix(vec3(mLum(p5)),p5,.35);p5=mix(vec3(1.),clamp(p5,.55,1.3),min((age-.4)*(.3+.85*pe)*(.6+.6*v1),1.)*smoothstep(.45,.65,b*.6+a*.4));c*=p5;mCl*=p5;}
 vec2 rp=(u+vec2(sd*31.,0.))/vec2(4.7,3.2),ri=floor(rp),rf=fract(rp);float rh=h1(ri+sd*17.);
 if(rh<.16*age+.04){vec2 lo=vec2(.08+rh*2.,.1),hi=vec2(.55+rh*2.2,.62+rh*2.);rf+=(n-.5)*.03;float k=step(lo.x,rf.x)*step(rf.x,hi.x)*step(lo.y,rf.y)*step(rf.y,hi.y);c=mix(c,mix(mFade(c,.5)*1.16,vec3(.4,.38,.34),step(.11,rh)*.6),k*.7);}
 /* rain runs: from the parapet, and from under every sill */
 float s1=ns(vec2(u.x*4.3+sd*50.,u.y*.16)),s2=ns(vec2(u.x*1.15+sd*7.,u.y*.1+3.)),s3=uMQ>.5?ns(vec2(u.x*13.+sd*3.,u.y*.35)):s1;
 float run=smoothstep(.5,.9,s1*.4+s3*.12+s2*.56),fy=fract(u.y/3.2)*3.2;
 float w=run*.75*exp(-max(top,0.)*.55);
 /* damp: a soft dark band below the roof edge and on the wall under the sunshades, in places */
 w+=(.18+.5*smoothstep(.35,.75,b))*exp(-abs(top-.05)*1.7)+.4*smoothstep(.4,.75,ns(vec2(u.x*.55+sd*9.,floor(u.y/3.2)*5.1)))*smoothstep(2.05,2.4,fy)*smoothstep(2.62,2.44,fy);if(run>0.&&fy<.95&&u.y>=1.6)w+=run*.9*smoothstep(.95,.75,fy)*exp((fy-.9)*1.3)*smoothstep(.4,.62,ns(vec2(u.x*.8+sd*21.,floor(u.y/3.2)*3.7)));
 w+=.16*smoothstep(.55,.85,s1*.6+s2*.5);
 c=mix(c,c*vec3(.36,.345,.31)+vec3(.006),clamp(w,0.,1.)*(.45*mix(.5,1.,pk)+.5*age));
 /* wet foot of the wall: black-green algae, then a splash of road dust */
 float ft=smoothstep(.95,.05,u.y+(b-.5)*1.3+(n-.5)*.5);c=mix(c,mix(c*vec3(.42,.43,.36),vec3(.05,.058,.038),.45*n),ft*(.4*mix(.6,1.,pk)+.5*age));
 float du=smoothstep(.55,0.,u.y+(n-.5)*.35)*.5;c=mix(c,mDust*.8,du);
 /* the calm colour: a third of the clouds, and a soft ceiling that keeps the hue */
 vec3 cs=c*mix(.35+.65/max(mCl,vec3(.25)),vec3(1.),du);float cm=max(cs.r,max(cs.g,cs.b)),cx=max(cm-.56,0.);cs*=(min(cm,.56)+cx/(1.+cx*5.))/max(cm,.001);
 c=min(c,vec3(.68));mSh=cs/max(c,vec3(.01));rg=clamp(rg+.05*a-.12*ft,.05,1.);return c;}
`,
  tail: `/* dust that settles on whatever looks up */
vec3 mSettle(vec3 c,float up,vec2 q,float k,inout float rg){float d=smoothstep(.45,.95,up)*k*(.35+.65*smoothstep(.25,.75,ns(q*1.7)*.6+ns(q*7.3)*.4));rg=mix(rg,.93,d);return mix(c,mDust,d);}
/* a little height turned into a slope, in world space */
vec3 mBump(vec3 n,float h){vec3 dx=dFdx(vWP),dy=dFdy(vWP);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(hx*r1+hy*r2));}
/* what stands round a shiny thing in a street: road below, house fronts and trees along the sides, sky left to the light picture. a: how much of it covers the sky.
   E sunlight on level ground, S light of the sky, o 0..1 blur */
vec4 mStreet(vec3 r,vec3 p,vec3 E,vec3 S,float o){
 float lh=max(length(r.xz),.05),sl=r.y/lh;
 if(uMQ<.5)return sl<0.?vec4(vec3(.17,.155,.135)*(E*.21+S*.75),smoothstep(.0,-.05-o*.3,sl)):vec4(vec3(.32,.3,.26)*(E*.13+S*.8),smoothstep(.62+o*.5,.5-o*.3,sl)*.9);
 vec2 dr=r.xz/lh,hit=p.xz+dr*13.;float az=atan(dr.y,dr.x);
 if(sl<0.){float d=min(max(p.y,.5)/-sl,60.);vec2 g=p.xz+dr*d;vec3 rd=mix(vec3(.13,.128,.122),vec3(.27,.23,.18),smoothstep(4.,7.,d))*(.8+.4*ns(g*.7));return vec4(rd*(E*(.3*.7)+S*.75),smoothstep(.0,-.05-o*.3,sl));}
 float ce=floor(hit.x/8.+7.)*3.1+floor(hit.y/8.),h=h1(vec2(ce,3.)),tr=step(.62,h1(vec2(ce,8.))),top=mix(.32+.5*h,.42+.25*ns(vec2(az*9.,ce)),tr),s=.03+o*.5;
 vec3 b=mix(.24+.2*cos(6.28*(h+vec3(0.,.08,.18))),vec3(.42,.39,.34),.55);if(o<.35&&tr<.5){vec2 w=fract(vec2(az*7.,sl*4.6));b*=1.-.55*smoothstep(.2,.34,w.x)*smoothstep(.8,.66,w.x)*smoothstep(.22,.36,w.y)*smoothstep(.84,.7,w.y);}
 b=mix(b,vec3(.05,.075,.028),tr);return vec4(b*(E*.13+S*.8),smoothstep(top+s,top-s,sl)*.9);}
`,
  /* sunlight on level ground and light of the sky, for mStreet */
  light: `
#if NUM_DIR_LIGHTS > 0
vec3 mE=directionalLights[0].color*max(uSunD.y,0.);
#else
vec3 mE=vec3(0.);
#endif
vec3 mS=uSky*mix(.8,.5,uNight);`,
  /* joins the light picture's shine: added after three has read it. Only where a surface is smooth enough for it to matter */
  spec: `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && defined( STANDARD )
if(material.roughness<.45){`+'${L}'+`vec3 mr=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);vec4 ms=mStreet(mr,vWP,mE,mS,material.roughness);ms.a*=clamp(1.5-pSV*1.2,.2,1.);radiance=mix(radiance,ms.rgb,ms.a);}
#endif`,
  /* lacquer over paint: a clear skin that mirrors sky and street, and a tight sun spot. k how much */
  coat: (k, rg = '.09', n = 'normal', so = 'cr') => `
#if defined( USE_ENVMAP ) && NUM_DIR_LIGHTS > 0
{float ck=${k};if(ck>.01){`+'${L}'+`vec3 cV=normalize(vViewPosition),cn=${n};float cr=${rg},cF=(.04+.5*pow(1.-clamp(dot(cV,cn),0.,1.),5.))*ck;
vec3 cR=inverseTransformDirection(reflect(-cV,cn),viewMatrix),ce=getIBLRadiance(cV,cn,cr);vec4 cs=mStreet(cR,vWP,mE,mS,${so});cs.a*=clamp(1.5-pSV*1.2,.2,1.);ce=mix(ce,cs.rgb,cs.a);
vec3 cH=normalize(cV+directionalLights[0].direction);float cd=max(dot(cn,cH),0.),ca=cr*cr*cr*cr+.0018,cq=cd*cd*(ca-1.)+1.;float cl=max(dot(cn,directionalLights[0].direction),0.);
outgoingLight=outgoingLight*(1.-cF)+ce*cF+directionalLights[0].color*min(ca/(3.1416*cq*cq)*.25,60.)*cl*(.04+.96*pow(1.-max(dot(cV,cH),0.),5.))*ck*clamp(mLum(reflectedLight.directDiffuse)*30.,0.,1.);}}
#endif`
};
MATS.spec = MATS.spec.replace('${L}', MATS.light + '\n'); { const c = MATS.coat; MATS.coat = (...a) => c(...a).replace('${L}', MATS.light + '\n'); }
/* painted boards and prints: sun-faded, dust along the top, rain runs, a slight sheen. k is the smoothness */
MATS.board = (rg, k = .06) => `{vec2 bq=vec2(vWP.x+vWP.z,vWP.y);pR=${rg};float b1=ns(bq*.9),b2=ns(vec2(bq.x*9.,bq.y*.7));diffuseColor.rgb=mFade(diffuseColor.rgb,${k}+.18*b1)*(.86+.2*b1);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.5,.43),smoothstep(.55,.85,b2*.7+b1*.35)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,mDust,.1+.12*ns(bq*3.1));pR+=.2*b1;}`;
/* carved or printed stone: the picture's own lights and darks become relief */
MATS.relief = (h, rg) => ({ frag: `float bh=mLum(diffuseColor.rgb)*${h}*uMQ;pR=${rg};diffuseColor.rgb=mFade(diffuseColor.rgb,.18)*(.84+.3*ns(vec2(vWP.x+vWP.z,vWP.y)*.35));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.4,.35),.6*smoothstep(.5,.8,ns(vec2((vWP.x+vWP.z)*3.1,vWP.y*.2))*.6+ns(vWP.xy*.7)*.45));diffuseColor.rgb=mSettle(diffuseColor.rgb,wn.y,vWP.xz,.4,pR);`, norm: 'wn=mBump(wn,bh);' });
MATS.head += MATS.tail;
Object.assign(U, MATS.U);

/* What hand-built things are made of. Maker parts carry a number in the spare range of their glow value: 100 + kind.
   0 stone, plaster or concrete, 1 painted metal, 2 bare steel, 3 glass, 4 wood, 5 plastic or rubber, 6 brass, 7 leaf, 8 clay */
const KINDS = { stone: 0, paint: 1, steel: 2, glass: 3, wood: 4, plastic: 5, brass: 6, leaf: 7, clay: 8 };
MATS.kindOf = (g, col) => {
  const p = g.parameters || {}, h = {}; lin(col).getHSL(h, THREE.SRGBColorSpace); const H = h.h * 360, S = h.s, L = h.l; let d;
  if (g.type === 'CylinderGeometry') { const r = Math.max(p.radiusTop, p.radiusBottom) * 2; d = [r, r, p.height]; } else if (g.type === 'BoxGeometry') d = [p.width, p.height, p.depth]; else if (g.type === 'IcosahedronGeometry' || g.type === 'SphereGeometry') d = [(p.radius || 1) * 2, (p.radius || 1) * 2, (p.radius || 1) * 2];
  else { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; }
  d = d.slice().sort((a, b) => a - b); const rod = d[1] <= .27, sheet = d[0] <= .07, round = g.type !== 'BoxGeometry';
  if (H > 66 && H < 160 && S > .22 && L < .5 && (g.type === 'IcosahedronGeometry' || sheet && !round && d[2] < .5 || g.type === 'BufferGeometry')) return 7;
  if (round && H > 34 && H < 52 && S > .5 && L > .42 && L < .75) return 6;
  if (H > 8 && H < 30 && S > .3 && L > .2 && L < .5 && g.type === 'CylinderGeometry' && d[2] < .7) return 8;
  if (H > 10 && H < 42 && S > .2 && L > .1 && L < .52 && d[0] < .24 && d[2] > .25) return 4;
  if (sheet && H > 165 && H < 235 && S > .1 && S < .55 && L < .42 && d[1] > .3) return 3;
  if (L < .17 && S < .25) return rod ? 1 : 5;
  if (rod || sheet) return S < .13 && L > .3 && L < .74 ? 2 : 1;
  if (S > .5 && L > .2 && L < .7 && d[2] < 2.6) return 1;
  return 0;
};
