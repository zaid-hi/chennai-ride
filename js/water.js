/* Water and wet ground: ripples, sky and mirror reflections, shoreline. Shared by the sea, rivers, tanks and rainy streets */
const W = { tWv: { value: null }, uRT: { value: null }, uRM: { value: new THREE.Matrix4() }, uRY: { value: new THREE.Vector2(0, 0) }, tShore: { value: null }, uShZ: { value: new THREE.Vector2(0, 1) }, tS0: null, tS1: null };
/* a tile of small wind ripples, stored as slopes. Smooth at every size, so nothing blotchy shows up close */
W.tWv.value = (() => {
  const N = 256, S = Float32Array.from({ length: N }, (_, i) => Math.cos(i / N * 6.28318)), a = new Float32Array(N * N * 2), r = hash; let e = 0;
  for (let k = 0; k < 56; k++) { const len = 2 + 24 * Math.pow(r(k * 3.7), 1.7), an = (r(k * 9.1) + r(k * 5.3) - 1) * 1.7, kx = Math.round(Math.cos(an) * len), ky = Math.round(Math.sin(an) * len), l = Math.hypot(kx, ky); if (!l) continue; const A = Math.pow(l, -.35), ph = r(k * 7.7) * N | 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = S[(kx * x + ky * y + ph) & (N - 1)] * A, i = (y * N + x) * 2; a[i] += s * kx / l; a[i + 1] += s * ky / l; } }
  for (const v of a) e += v * v; e = Math.sqrt(e / a.length) * 3.6; const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = clamp(a[i * 2] / e, -1, 1) * 127 + 128; d[i * 4 + 1] = clamp(a[i * 2 + 1] / e, -1, 1) * 127 + 128; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PHONE ? 2 : 8; t.needsUpdate = true; return t;
})();
const WUNI = { tWv: W.tWv, uRT: W.uRT, uRM: W.uRM, uRY: W.uRY, tShore: W.tShore, uShZ: W.uShZ, tS0: skyU.a, tS1: skyU.b, uSk: { value: new THREE.Vector4() }, uSkK: skyU.k, uSunC: skyU.sunC };
const WLIB = `uniform sampler2D tWv,uRT,tS0,tS1,tShore;uniform mat4 uRM;uniform vec2 uRY,uShZ;uniform vec4 uSk;uniform float uSkK;uniform vec3 uBl,uHz;
vec2 wv(vec2 q,float s,vec2 d){return texture2D(tWv,q/s+d*uT).rg*2.-1.;}
vec2 wv2(vec2 q,float s,vec2 d){mat2 m=mat2(.77,.64,-.64,.77);return (texture2D(tWv,m*q/s+d*uT).rg*2.-1.)*m;}
vec3 skyT(sampler2D t,float o,vec3 v,float l){float u=atan(v.z,v.x)/6.28318531+.5+o;vec2 p=vec2(u,(.5-asin(clamp(v.y,.004,1.))/3.14159265)/.53);vec3 e=pow(textureLod(t,p,l).rgb,vec3(2.2));return e/max(1.-e,.09);}
vec3 skyR(vec3 v,float l){vec3 c=mix(skyT(tS0,uSk.x,v,l)*uSk.z,skyT(tS1,uSk.y,v,l)*uSk.w,uSkK);float q=dot(c,vec3(.3,.6,.1)),w=smoothstep(.02,.32,(c.b-c.r)/max(c.b,.01));c=mix(c*1.1,vec3(q)*uBl*1.08+vec3(.0,.03,.08),w*.8*(1.-uNight)*(1.-uWet));c=mix(c,vec3(q)*vec3(.94,1.,1.06),uWet*.85);
 vec3 h=mix(uFogC,uFogS,pow(max(dot(v,uSunD),0.),4.)*.75);return mix(c,h,max(exp(-v.y*22.)*.93,exp(-v.y*uHz.y)*uHz.x*.65));}
/* what a flat wet surface shows. V points to the eye, sl is the slope of the ripples */
vec3 refl(vec3 p,vec3 V,vec2 sl,float l){vec3 n=normalize(vec3(-sl.x,1.,-sl.y)),r=reflect(-V,n);r.y=max(abs(r.y),.012);r=normalize(r);vec3 c=skyR(r,l+1.);
 float rk=uRY.y*smoothstep(1.1,.12,abs(p.y-uRY.x));if(rk>.002){vec4 q=uRM*vec4(p.x,uRY.x,p.z,1.);vec2 h=normalize(V.xz+1e-5),u=q.xy/q.w+vec2(dot(sl,vec2(-h.y,h.x))*(V.y*1.1+.08),dot(sl,h))*.95;
  vec4 t=textureLod(uRT,clamp(u,.002,.998),l);c=mix(c,c*(1.-t.a)+t.rgb,rk);}
 return c;}
float shoreX(float z){float u=clamp((z-uShZ.x)/uShZ.y*512.-.5,0.,510.),i=floor(u);return mix(texelFetch(tShore,ivec2(int(i),0),0).r,texelFetch(tShore,ivec2(int(i)+1,0),0).r,smoothstep(0.,1.,u-i));}
/* breaking waves along the shore: colour of the water, and how much foam in a. ds is metres out from the dry sand */
vec4 surf(vec2 q,float ds){vec2 g=q+vec2(ns(q*.7+uT*.15),ns(q.yx*.7-uT*.12))*1.3+(vec2(ns(q*3.1),ns(q.yx*3.1+5.))-.5)*.55;float a=abs(ns(g*1.15)-.5),b=abs(ns(g*2.9+3.)-.5),fine=ns(q*13.)*.55+ns(q*29.)*.45;float net=smoothstep(.18,.0,a+fine*.09)+smoothstep(.15,.0,b+fine*.08)*.7;net=clamp(net*smoothstep(.2,.6,fine+.18),0.,1.)*smoothstep(.25,.6,ns(q*.23+uT*.05)+.12);
 float w=ns(vec2(q.y*.016,uT*.04)),ph=ds/(13.+ds*.05)+uT*.15+w*2.2+ns(vec2(q.y*.07,3.))*.35,cr=fract(ph),gate=smoothstep(.28,.5,ns(vec2(floor(ph)*7.3+.5,q.y/45.)))*smoothstep(70.,38.,ds);
 float crest=smoothstep(0.,.03,cr)*smoothstep(.15,.05,cr)*smoothstep(.3,.62,fine*.6+ns(q*vec2(.5,.16)+uT*.1)*.6),wake=smoothstep(.04,.12,cr)*smoothstep(.75,.1,cr);
 float f=max(crest*gate,net*wake*gate*.9);f=max(f,net*smoothstep(13.,1.,ds)*.8);
 vec3 c=mix(vec3(.2,.185,.13),vec3(.075,.095,.08),smoothstep(-4.,34.,ds));c*=1.-.3*smoothstep(.93,1.,cr)*gate;return vec4(c,clamp(f,0.,1.));}
float swash(vec2 q){return -3.-3.6*sin(uT*.42+ns(vec2(q.y*.02,2.))*7.)-2.2*ns(vec2(q.y*.09,uT*.2));}
vec2 rings(vec2 p){vec2 s=vec2(0.);for(float i=0.;i<2.;i++){vec2 q=p*(1.7+i*.9)+i*5.3,c=floor(q),f=fract(q)-.5;float t=fract(uT*(1.1+i*.3)+h1(c+i));vec2 d=f-(vec2(h1(c+floor(uT*(1.1+i*.3)+h1(c+i))),h1(c.yx+9.))-.5)*.5;float l=length(d)+.001,w=sin((l-t*.42)*46.)*smoothstep(.1,.0,abs(l-t*.42))*(1.-t);s+=d/l*w;}return s;}
float gPu=0.,gG=0.,gF=0.;`;
/* wet streets: a thin shine everywhere, real mirrors in the puddles */
const WETLAST = `if(uWet>.01){vec3 wV=normalize(cameraPosition-vWP);float wD=length(vWP-cameraPosition);vec2 wS=(wv(vWP.xz,2.3,vec2(.05,.03))*.018+rings(vWP.xz)*.11*smoothstep(26.,8.,wD))*gPu+(vec2(ns(vWP.xz*9.),ns(vWP.zx*9.+4.))-.5)*.045*(1.-gPu);
 float wF=.02+.98*pow(1.-max(wV.y,0.),5.);wF=(wF*mix(mix(.42,.55,uNight*uNight),.95,gPu)+.035*gPu)*uWet*gG;vec3 wR=refl(vWP,wV,wS,mix(3.4,.6,gPu));
 /* no mirror picture (Low): the street hides the low sky, and only puddles are smooth enough to show it whole */
 if(uRY.y<.998){float hz=(1.-pSV)*.95;vec3 wN=mix(uStC,wR*mix(.16,.34,gPu),smoothstep(hz-.3,hz+.3,wV.y));wN/=1.+dot(wN,vec3(.33))*.6;wR=mix(wN,wR,uRY.y);}wR/=1.+dot(wR,vec3(.3))*(1.-uNight);outgoingLight=mix(outgoingLight,wR,wF);
 /* drops bursting on the road: a short bright fleck, somewhere else each time */
 if(wD<13.&&gG>.5){vec2 q=vWP.xz*3.3,i=floor(q);float t=uT*5.+h1(i)*9.,k=fract(t);vec2 o=vec2(h1(i+floor(t)),h1(i.yx+floor(t)+7.))*.7+.15;float l=length(fract(q)-o);outgoingLight+=mix(uFogC,vec3(.05),uNight)*uWet*step(.35,h1(i+floor(t)+3.))*(.07*smoothstep(.035,.0,abs(l-k*.16))*(1.-k)*(1.-k)+.09*smoothstep(.05,.02,l)*step(k,.18))*smoothstep(13.,4.,wD);}}`;

/* ---------- the mirror: the scene seen from below the water, only while water (or a wet street) is in view ---------- */
const Mirror = {
  rt: null, cam: new THREE.PerspectiveCamera(), hide: [], only: [], away: [], swap: [],
  /* people, street objects and close-up house fronts are too small to matter in a reflection. The plain fronts are whole again while the close ones are away */
  small(on) { const L = this.away; if (on) { const put = o => { if (o && o.visible) { o.visible = false; L.push(o); } }; L.length = 0; for (const n in Scatter.K) for (const k of Scatter.K[n]) { if (k.low && !LOWK.has(n) || /^(tank2?|solar|dish)$/.test(n)) k.parts.forEach(put); const m = k.parts[0], t = m.lite; if (t) { this.swap.push(m, m.geometry); m.geometry = t; } } if (Ride.S.on && Ride.S.cur) put(Ride.S.cur.g); for (const m of DYN) if (m.fig) put(m); for (const g of chunks.values()) for (const c of g.userData.fronts || []) put(c.m); this.r = uDC.value.z; uDC.value.z = -10; } else { for (const o of L) o.visible = true; L.length = 0; /* last in, first out: a thing swapped twice must end on its own shape */ for (let i = this.swap.length - 2; i >= 0; i -= 2) this.swap[i].geometry = this.swap[i + 1]; this.swap.length = 0; uDC.value.z = this.r; } }, level: null, want: null, k: 0, T: 0, since: -9, n: 0, t: 0, find: null, ms: 0,
  size(w, h) { if (this.rt) this.rt.dispose(); this.rt = null; this.n = 0; W.uRY.value.y = 0; if (!Q.refl) return; this.rt = new THREE.WebGLRenderTarget(Math.max(2, w * Q.refl | 0), Math.max(2, h * Q.refl | 0), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, stencilBuffer: false }); W.uRT.value = this.rt.texture; },
  render() {
    const u = WUNI.uSk.value; u.set(skyU.oa.value, skyU.ob.value, skyU.da.value, skyU.db.value);
    if (!this.rt) return; const now = performance.now() / 1000, dt = Math.min(.05, now - this.T); this.T = now; if (--this.t < 0) { this.t = 12; const l = U.uWet.value > .25 ? 0 : this.find ? this.find() : null; if (l !== this.want && (this.want === null || U.uWet.value > .25 || now - this.since > 3)) { this.want = l; this.since = now; } }
    if (this.k <= 0 && this.level !== this.want) { this.level = this.want; this.n = 0; } this.k = clamp(this.k + (this.level !== null && this.level === this.want ? dt : -dt) * 1.8, 0, 1); const on = this.k * this.k * (3 - 2 * this.k);
    const y = this.level; if (y === null || cam.position.y < y + .1) { W.uRY.value.y = 0; return; } W.uRY.value.y = this.n ? on : 0; if (Q.reflSkip && this.n++ % 2 && !(Q.wetEach && U.uWet.value > .25)) return; this.n = this.n || 1;
    const c = this.cam, p = cam.position; cam.updateMatrixWorld(); c.position.set(p.x, 2 * y - p.y, p.z); const f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld); c.up.set(up.x, -up.y, up.z).negate(); c.lookAt(c.position.x + f.x, c.position.y - f.y, c.position.z + f.z);
    c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); W.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); W.uRY.value.set(y, on);
    /* cut away everything under the water */
    const v = c.matrixWorldInverse.elements, o4 = new THREE.Vector3(p.x, y + .02, p.z).applyMatrix4(c.matrixWorldInverse), k = new THREE.Vector4(v[4], v[5], v[6], -(v[4] * o4.x + v[5] * o4.y + v[6] * o4.z)), e = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const off = [], far = U.uWet.value > .25 ? Q.reflFar * .65 : Q.reflFar; for (const o of this.hide) if (o.visible) { o.visible = false; off.push(o); } for (const g of chunks.values()) if (Math.hypot(g.userData.x - p.x, g.userData.z - p.z) > far) { if (g.visible) { g.visible = false; off.push(g); } } for (const o of this.only) o.visible = true;
    const A = renderer.shadowMap.autoUpdate, C = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), tm = renderer.toneMapping, up0 = U.uPost.value, ry = W.uRY.value.y; W.uRY.value.y = 0; U.uPost.value = 0; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.clear(); W.uRT.value = null; this.small(true); renderer.render(scene, c); this.small(false); W.uRT.value = this.rt.texture;
    renderer.shadowMap.autoUpdate = A; renderer.setClearColor(C, a); renderer.toneMapping = tm; U.uPost.value = up0; W.uRY.value.y = ry; for (const o of off) o.visible = true; for (const o of this.only) o.visible = false;
  }
};
