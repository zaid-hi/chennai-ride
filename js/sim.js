/* Traffic, walkers and cows around the rider. Everyone keeps left, more or less. */
/* lamps at night: small bright dots with a soft halo, always facing you */
const Glow = {
  n: 420, c: 0, begin() { this.c = 0; }, make() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;varying vec3 c;void main(){v=position.xy;c=instanceColor;vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float d=-p.z;p.xyz*=max(.3,1.-.25/max(d,.3));p.xy+=position.xy*max(instanceMatrix[0][0]*(1.+d*.012),d*.0024)*smoothstep(.8,5.,d);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying vec3 c;void main(){float r=length(v);float k=smoothstep(.34,.12,r)*1.6+pow(max(0.,1.-r),3.)*.35;gl_FragColor=vec4(c*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), this.n); this.m.setColorAt(0, new THREE.Color()); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 40; scene.add(this.m);
  },
  add(x, y, z, s, r, g, b) { if (this.c >= this.n) return; const a = this.m.instanceMatrix.array, o = this.c * 16; a[o] = s; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; const q = this.m.instanceColor.array; q[this.c * 3] = r; q[this.c * 3 + 1] = g; q[this.c * 3 + 2] = b; this.c++; },
  /* where the lamps sit on each kind: front [out from the middle, height, forward], back [out, height, backward] */
  AT: { moto: [0, .93, .62, 0, .87, .86], scooter: [0, 1.04, .5, 0, .8, .86], moped: [0, 1, .48, 0, .73, .84], auto: [.24, .81, 1.3, .54, .82, 1.33], hatch: [.62, .67, 1.84, .56, .8, 1.86], compact: [.6, .62, 1.84, .62, 1.02, 1.8], sedan: [.65, .66, 2.08, .62, .8, 2.12], van: [.49, .94, 1.66, .58, .95, 1.68], amby: [.73, .86, 2.05, .72, .89, 2.12], bus: [.74, .88, 5.55, 1.05, 1.12, 5.62], lorry: [.95, 1.08, 4.48, 1, 1.02, 4.5], truck: [.96, .78, 3.02, .92, .66, 2.98] },
  /* at dusk or in rain some have switched on, small and weak; by night everyone, wider and brighter */
  car(v, t) {
    const nt = U.uNight.value, on = nt > .03 && v.sd < .3 + smooth(.3, .7, nt) * .8 ? smooth(.03, .2, nt) : 0; if (!on && v.br < .5) return; const A = this.AT[t.k], rx = v.fz, rz = -v.fx, to = (cam.position.x - v.x) * v.fx + (cam.position.z - v.z) * v.fz > 0, i = to ? 0 : 3, w = A[i], L = to ? A[2] : -A[5], h = v.y + A[i + 1]; if (to && !on) return;
    const s = to ? lerp(.12, t.two ? .22 : .25, nt) : lerp(.1, .17, nt), k = on * v.sc * (to ? lerp(1.5, 5, nt) : lerp(.35, .9, nt)) + (to ? 0 : v.br * 1.5); for (const q of w ? [-w, w] : [0]) if (to) this.add(v.x + v.fx * L + rx * q, h, v.z + v.fz * L + rz * q, s, k, k * .88, k * .68); else this.add(v.x + v.fx * L + rx * q, h, v.z + v.fz * L + rz * q, s, k, k * .06, k * .03);
  },
  end() { this.m.count = this.c; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
};
/* dust thrown up on soil and sand, in one draw */
const Dust = {
  n: 96, i: 0, acc: 0, make() {
    const g = new THREE.BufferGeometry(); g.isInstancedBufferGeometry = true; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4), B = this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', A); g.setAttribute('b', B); g.instanceCount = this.n;
    for (let i = 0; i < this.n; i++) A.array[i * 4 + 3] = -99; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201, uniforms: { uT: U.uT, uSC: skyU.sunC, uSky: U.uSky, uNight: U.uNight },
      vertexShader: 'attribute vec4 a,b;uniform float uT;varying vec2 v;varying float k,s;void main(){float t=(uT-a.w)/b.w;v=position.xy;k=t;s=b.z;vec3 p=a.xyz;p.xz+=b.xy*t*b.w*(1.-t*.4);float r=mix(.18,1.15,sqrt(clamp(t,0.,1.)))*(.7+.6*fract(b.z*7.));p.y+=r*.55+t*.35;vec4 q=viewMatrix*vec4(p,1.);q.xy+=position.xy*r;if(t<0.||t>=1.)q=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform vec3 uSC,uSky;uniform float uNight;varying vec2 v;varying float k,s;' + HASH + 'void main(){float r=length(v);float n=ns(v*2.3+s*40.)*.65+ns(v*5.7+s*90.)*.35;float a=smoothstep(1.,.15,r+(.5-n)*.7)*(1.-k)*(1.-k)*.34*smoothstep(0.,.08,k)*smoothstep(-.75,-.1,v.y+.0);gl_FragColor=vec4(vec3(.5,.41,.29)*(uSC*.42*(.75+.5*v.y)+uSky*.75+.01),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 45; scene.add(this.m);
  },
  puff(x, y, z, vx, vz, l) { const o = this.i++ % this.n * 4; this.a.array.set([x, y, z, U.uT.value], o); this.b.array.set([vx, vz, Math.random(), l], o); this.a.needsUpdate = this.b.needsUpdate = true; },
  from(q, L, W, dt, k) { const v = Math.abs(q.sp); if (v < 2.5 || Math.random() > dt * Math.min(34, v * 2.6) * k) return; const s = (Math.random() - .5) * W * .8, b = L * (.2 + Math.random() * .3); this.puff(q.x - q.fx * b + q.fz * s, q.y || 0, q.z - q.fz * b - q.fx * s, q.fx * v * .22 + rnd(-.4, .4), q.fz * v * .22 + rnd(-.4, .4), rnd(.9, 1.9)); },
  tick(dt) {
    if (rainAmt > .2) return; if ((this.w = (this.w || 0) - dt) < 0) { this.w = .2; const r = nearRoad(P.x, P.z, P.y); this.dry = P.y > .4 || P.y < -.9 ? 0 : !r || r.out > 1.9 ? 1 : r.e.c > 4 ? .5 : r.e.c > 3 ? .22 : 0; } if (this.dry) this.from(P, P.L, P.W, dt, this.dry);
    for (const c of cars) if (c.on && c.e && c.e.c > 3 && !c.e.bw && Math.abs(c.x - P.x) < 45 && Math.abs(c.z - P.z) < 45) this.from(c, c.t.L, c.t.W, dt, .2);
  }
};
/* people: one body per kind with a skeleton. Every move (walk, stand, wait, talk, listen, phone, and each way of riding) is a row of bone turns in a small picture.
   Colours: the picture's alpha says what a spot is: .42 first cloth, .6 second cloth (both take a colour from the kind's list), .75 as painted, 1 skin, 0 gap between hairs. */
const PEOPLE = { fig: {}, ride: {} };
const shade = a => a.map(h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); });
const WEAR = {
  sari: [['#9b1f35', '#1d6a5a', '#c8791c', '#4a2a78', '#b23a6e', '#23508f', '#6d7a25', '#d8c9a4'], ['#d9a441', '#7a1f3a', '#1f4f4a', '#c2a13a', '#2b2b30', '#a8324a', '#5a2348', '#8a2630'], 0], kurta: [['#c24a5f', '#e0b04a', '#2f7f8a', '#efe6d6', '#6b3f86', '#4f7f3f', '#d07a3c', '#27406f'], ['#efe9dc', '#2c2f45', '#8c2f45', '#e8d9b5', '#3b3b3b', '#d9d2c5', '#6b2b52', '#f0ece2'], 0],
  tunic: [['#4c5f7a', '#7a4a5e', '#8a7a52', '#3f6656', '#6a5a78', '#a07f6a', '#46505c', '#7d8a94'], 0, 0], shirt: [['#8fb3d9', '#e9e6df', '#c9b48e', '#7f93a8', '#a3b899', '#d9a8a0', '#5c6f8f', '#e4dcc4'], ['#2b2f3a', '#4b4238', '#7c6a4f', '#33383d', '#5a5348', '#23262b', '#6b6152', '#3d3f4a'], 1],
  office: [['#eceae4', '#dfe6ee', '#b9cbe0', '#e9dfe6', '#f0ecdd', '#a9b7c4', '#d6e2d6', '#e6e6ea'], ['#1d1f26', '#2b2c33', '#3a3530', '#23262f', '#45403a', '#1a1b1f', '#33363d', '#544a3e'], 1], uncle: [['#b9b19c', '#8d9aa0', '#cfc6b0', '#9a6a4a', '#7d8b6c', '#d8d2c6', '#6d7f99', '#a88f70'], ['#6d5f4a', '#3b3a3a', '#8a7a5e', '#4a4f55', '#574a3c', '#2e3036', '#7b6d58', '#494038'], 1],
  student: [['#22252d', '#8f2b2e', '#dedad0', '#2f5a48', '#d0a035', '#31538a', '#6c6f73', '#7a3f62'], 0, 0], khaki: [['#a08148', '#a98a50', '#967843', '#ad9058', '#a08148', '#9a7d48', '#a5874e', '#93764a'], 0, 0], boy: [['#ecebe6', '#e8e9ea', '#ecebe6', '#dfe7ee', '#ecebe6', '#e8e9ea', '#ecebe6', '#dfe7ee'], ['#1f2a4a', '#1f2a4a', '#5b1f28', '#1f2a4a', '#3a3d42', '#1f2a4a', '#5b1f28', '#3a3d42'], 0],
  girl: [['#4a6fa0', '#7d2f3e', '#4a6fa0', '#50795f', '#7d2f3e', '#4a6fa0', '#50795f', '#7d2f3e'], ['#e9e7e0', '#e9e7e0', '#1f2a4a', '#e9e7e0', '#e9e7e0', '#e9e7e0', '#e9e7e0', '#e9e7e0'], 0], white: [['#f1ede2'], ['#23252b', '#e8e6e0', '#8c1f24', '#1f2f55', '#23252b', '#3a3c40', '#d8d6d0', '#5a1a1e'], 0], veshti: [['#ece8dc', '#b7c7d6', '#e6d9b8', '#9fb39a', '#d9b9a0', '#ece8dc', '#8fa3b8', '#efe9d8'], 0, 1]
};
const BONES = `attribute vec2 aP;attribute vec4 aF;attribute vec4 aBi;attribute vec4 aBw;varying vec2 vU;varying vec2 vP;uniform highp sampler2D tB;vec4 bA,bB,bC;float bOn=0.;
  void bones(){if(bOn>0.)return;bOn=1.;bA=bB=bC=vec4(0.);int f=int(aF.x+.5),g=int(aF.y+.5);for(int i=0;i<4;i++){float w=aBw[i];if(w<.004)continue;int b=int(aBi[i]+.5)*3;bA+=w*mix(texelFetch(tB,ivec2(b,f),0),texelFetch(tB,ivec2(b,g),0),aF.z);bB+=w*mix(texelFetch(tB,ivec2(b+1,f),0),texelFetch(tB,ivec2(b+1,g),0),aF.z);bC+=w*mix(texelFetch(tB,ivec2(b+2,f),0),texelFetch(tB,ivec2(b+2,g),0),aF.z);}}`;
/* the shadow has to bend with the body */
const pplShade = w => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.tB = { value: w.b }; s.vertexShader = BONES + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbones();{vec4 p4=vec4(position,1.);transformed=vec3(dot(bA,p4),dot(bB,p4),dot(bC,p4));}'); }; m.customProgramCacheKey = () => 'pplshade'; return m; };
const pplMat = w => { const W = WEAR[w.n] || [['#888888'], 0, 0], a = shade(W[0]), b = shade(W[1] || W[0]); while (a.length < 8) a.push(a[0]); while (b.length < 8) b.push(b[0]); return std({}, { key: 'ppl5', nocol: true, uni: { tA: { value: w.t }, tNm: { value: w.nt }, tB: { value: w.b }, uPa: { value: a }, uPb: { value: b }, uChk: { value: W[2] } },
  vhead: BONES,
  vnorm: 'bones();objectNormal=normalize(vec3(dot(bA.xyz,normal),dot(bB.xyz,normal),dot(bC.xyz,normal)));', vert: 'bones();{vec4 p4=vec4(position,1.);transformed=vec3(dot(bA,p4),dot(bB,p4),dot(bC,p4));}vU=uv;vP=aP;', fhead: 'uniform sampler2D tA,tNm;uniform vec3 uPa[8],uPb[8];uniform float uChk;varying vec2 vU,vP;float kSk=0.,kCl=0.;',
  frag: `vec4 a=texture2D(tA,vU);if(a.a<.3)discard;vec3 c=a.rgb;float h=vP.y;float d1=1.-smoothstep(.45,.54,a.a),d2=smoothstep(.45,.54,a.a)*(1.-smoothstep(.65,.70,a.a));kSk=smoothstep(.84,.95,a.a);kCl=1.-kSk;
  vec3 ca=uPa[int(fract(h*17.31)*7.99)],cb=uPb[int(fract(h*29.77)*7.99)];
  if(uChk>.5&&d1>.01){float k=fract(h*41.3);vec2 q=vU*vec2(1.5,1.)*(uChk>1.5?26.:62.);vec2 fw=fwidth(q);float fd=1.-smoothstep(.25,.7,max(fw.x,fw.y));if(uChk<1.5&&k>.45){vec2 l=smoothstep(.09+fw,.02+fw*.2,abs(fract(q)-.5));float s=k>.72?max(l.x,l.y*.8):l.x;ca=mix(ca,k>.86?ca*.35:mix(ca*.55,vec3(.7),step(.8,k)),s*.75*fd);}}
  c=mix(c,c*c*1.45*ca,d1);c=mix(c,c*c*1.45*cb,d2);c*=mix(1.,mix(.68,1.25,fract(h*53.7)),kSk);c=mix(c,vec3(dot(c,vec3(.36,.52,.12))),.26*kSk);diffuseColor.rgb=c;pR=mix(.88,.52,kSk);pR=mix(pR,.2,d2*step(.93,a.r));pA=1.;`,
  norm: `vec3 q0=dFdx(vWP),q1=dFdy(vWP);vec2 s0=dFdx(vU),s1=dFdy(vU);float dt=s0.x*s1.y-s1.x*s0.y;vec3 N0=normalize(vWN),tU=(q0*s1.y-q1*s0.y)*sign(dt),tW=(q1*s0.x-q0*s1.x)*sign(dt);vec2 nm=texture2D(tNm,vU).xy*2.-1.;wn=normalize(N0+(tU/max(length(tU),1e-7)*nm.x-tW/max(length(tW),1e-7)*nm.y)*1.1);`,
  last: `{float e=1.-max(dot(normalize(cameraPosition-vWP),wn),0.);outgoingLight+=diffuseColor.rgb*kSk*vec3(.30,.14,.08)*uFogC*e*.4*pSV;}` }); };
/* how often each kind is seen */
const WHO = ['sari', 'shirt', 'kurta', 'office', 'veshti', 'student', 'sari', 'uncle', 'tunic', 'shirt', 'boy', 'sari', 'office', 'student', 'kurta', 'white', 'veshti', 'girl', 'uncle', 'shirt', 'sari', 'abaya', 'student'];
const RIDER = { me: ['shirt:me'], moto: ['student:moto1', 'office:moto2'], moped: ['white:moped1'], scooter: ['tunic:scoot1', 'shirt:scoot2'], auto: ['khaki:autod'], autop: ['tunic:autop'], pill: ['student:moto1:bare'] };
const People = {
  sets: {}, rs: {}, make() {
    this.all = []; for (const n in PEOPLE.fig) this.add(n);
    for (const k in PEOPLE.ride) this.rs[k] = PEOPLE.ride[k].map(w => { const b = k === 'autop' ? 2 : 1, a = this.set(w, 12 * b, false); a.lo = this.set(w, 30 * b, false, 1); a.far = this.set(w, 56, false, 2); return a; }); for (const m of Object.values(this.rs).flat()) this.all.push(...this.kin(m)); if (typeof SEATED !== 'undefined') SEATED.make(this);
  },
  kin: m => m.kin = m.lo.kin = m.far.kin = [m.far, m.lo, m],
  add(n) { const w = PEOPLE.fig[n], a = this.set(w, 14, true); a.lo = this.set(w, 30, true, 1); a.far = this.set(w, 60, true, 2); this.all.push(...this.kin(a)); this.sets[n] = a; },
  /* w: a figure, or { f: figure, r: clip of a rider, hel: wears a helmet } */
  set(w, n, vat, lod = 0) {
    const f = w.f || w, g = new THREE.BufferGeometry(); const ix = bodyIx(f.g, lod, w.hel); g.setIndex(ix.a); g.setDrawRange(0, ix.n); for (const a in f.g.attributes) g.setAttribute(a, f.g.attributes[a]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), F = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); A.setUsage(THREE.DynamicDrawUsage); F.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', A); g.setAttribute('aF', F);
    const f0 = w.r ? f.clip[w.r][0] : 0; for (let i = 0; i < n; i++) F.setXYZ(i, f0, f0, 0); const m = new THREE.InstancedMesh(g, f.mat = f.mat || pplMat(f), n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = f.sh = f.sh || pplShade(f); m.count = 0; m.aP = A; m.aF = F; m.cap = n; m.fig = f; m.f0 = f0; scene.add(m); nearShade(m);
    /* shadows are drawn from the next lighter body */
    const a = m.onBeforeShadow, b = m.onAfterShadow; m.onBeforeShadow = (...q) => { a(...q); g.setDrawRange(ix.n, ix.s); }; m.onAfterShadow = (...q) => { b(...q); g.setDrawRange(0, ix.n); }; return m;
  },
  put(m, M, f, g, k, sd) { if (m.count >= m.cap) { m = (m.kin || []).find(q => q.count < q.cap); if (!m) return; } const i = m.count++; m.setMatrixAt(i, M); m.aP.setXY(i, 0, sd); m.aF.setXYZ(i, f, g, k); },
  begin() { for (const m of this.all) m.count = 0; }, end() { for (const m of this.all) if (m.count) m.instanceMatrix.needsUpdate = m.aP.needsUpdate = m.aF.needsUpdate = true; }, pick(m, d) { const k = Q.post ? .65 : .4; return d > 30 * k || m.lo.count >= m.lo.cap ? m.far : d > 10 * k || m.count >= m.cap ? m.lo : m; },
  /* a fifth of the people stand: waiting, on the phone, or two of them talking */
  mood(p) {
    p.st = 0; p.tw = rnd(-.7, .7); p.so = (p.d > 0 ? 0 : .34) + p.who % 3 * .07; const k = Math.random(), q = walkers[walkers.indexOf(p) + 1]; if (p.e && (p.e.bw || p.e.c > 5) || k > .36) return;
    const st = k < .16 ? 'talk' : k < .25 ? 'wait' : k < .31 ? 'phone' : 'idle', two = st === 'talk'; if (two && (!q || q.tie || q.on && Math.hypot(q.x - P.x, q.z - P.z) < 120)) return;
    /* only where there is room: no wall, trunk or parked bike, nobody else standing */
    const free = (x, z) => !hitWalls({ x, z }, .42) && !walkers.some(w => w !== p && w.on && w.st && Math.abs(w.x - x) < 1.5 && Math.abs(w.z - z) < 1.5);
    if (!p.e) { if (!free(p.x, p.z) || two && !free(p.x + Math.sin(p.yaw) * .92, p.z + Math.cos(p.yaw) * .92)) return; }
    else { along(p.e, p.s, _o); let so = 0; for (const c of [1, 1.3, .8]) { const o = p.side * (p.e.w / 2 + (p.e.c < 3 ? 1 : .35) + c), x = _o.x - _o.dz * o, z = _o.z + _o.dx * o; if (free(x, z) && (!two || free(x + _o.dx * p.d * .92, z + _o.dz * p.d * .92))) { so = c; break; } } if (!so) return; p.so = so; }
    p.st = st; if (two) q.tie = p;
  },
  show(p, t, dt = 0) {
    let n = p.wn || WHO[p.who % WHO.length]; if (!this.sets[n]) n = p.wn = ['shirt', 'sari', 'student', 'office'][p.who % 4]; const s = this.sets[n], c = s.fig.clip, z = (n === 'boy' || n === 'girl' ? .98 : .93) + p.who % 9 * .012, st = p.tie ? (Math.floor(t / 9 + p.who) & 1 ? 'talk' : 'listen') : p.st === 'talk' ? (Math.floor(t / 9 + p.tw * 9) & 1 ? 'listen' : 'talk') : p.st; let q;
    /* own way of walking, own pace: speed is stride times steps, so nobody hurries or skates */
    const W = c.ways; if (p.wk !== n) { p.wk = n; p.q0 = -1; p.ty = p.vm = 0; p.wv = hash(p.who * 1.7) * W.walk.length | 0; p.pv = hash(p.who * 2.3 + 5); p.hs = hash(p.who); p.ws = W.walk[p.wv][3] * z * c.cad * (.9 + hash(p.who * 3.1) * .2); }
    /* steps are counted from the ground really covered. The body turns to where it is going, also when it steps aside */
    let mx = p.x - p.lx, mz = p.z - p.lz, l = Math.hypot(mx, mz); p.lx = p.x; p.lz = p.z; if (!(l < .6)) l = mx = mz = 0; if (dt > 0) { p.vm += (l / dt - p.vm) * Math.min(1, dt * 9); let a = 0; if (l > dt * .12) { const s = Math.sin(p.yaw), k = Math.cos(p.yaw), f = mx * s + mz * k; if (f > -.2 * l) a = clamp(Math.atan2(mx * k - mz * s, f), -1.2, 1.2); } p.ty += (a - p.ty) * Math.min(1, dt * 6); }
    p.mw = !st && p.vm > (p.mw ? .06 : .15); p.sw = p.vm < p.ws * (p.sw ? .85 : .72);
    if (p.mw) { q = W.walk[p.sw ? 1 : p.wv]; p.ph = (p.ph + Math.min(l / (q[3] * z), dt * 2.4)) % 1; } else { const L = W[st] || W[st ? 'wait' : 'idle']; q = L[p.pv * L.length | 0]; }
    const x = (p.mw ? p.ph : (t / q[2] * (.85 + p.pv * .3) + p.hs) % 1) * q[1], i = Math.floor(x) % q[1]; this.f = q[0] + i; this.g = q[0] + (i + 1) % q[1]; this.k = x - Math.floor(x);
    /* from one thing to the next in a third of a second */
    if (p.q0 !== q[0]) { p.bt = p.q0 < 0 ? -9 : t; p.fr = p.rw; p.q0 = q[0]; } const o = this.k < .5 ? this.f : this.g, b = (t - p.bt) / .35; if (b >= 0 && b < 1) { this.f = p.fr; this.g = o; this.k = b * b * (3 - 2 * b); } if (!(b < .5)) p.rw = o;
    const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < viewR * .3) this.put(this.pick(s, d), _M.compose(_P.set(p.x, p.y, p.z), _Q.setFromEuler(_E.set(0, p.yaw + (p.ty || 0), 0)), _S.setScalar(z)), this.f, this.g, this.k, hash(p.who + 3));
  },
  sit(s, M, d, sd) { const m = this.pick(s, d); this.put(m, M, m.f0, m.f0, 0, sd); },
  /* the one behind: a man astride, or a woman sitting sideways with her feet to the left */
  ON: { moto: [[0, .06, -.4], [.53, .31, -.62]], scooter: [[0, -.05, -.5], [.53, .19, -.74]], moped: [[0, -.04, -.42], [.53, .22, -.68]] }, back(v, M, d) { const o = (this.ON[v.t.k] || [])[v.pil - 1], r = this.rs[v.pil === 2 ? 'autop' : 'pill']; if (!o || !r) return; if (v.pil === 2) _N4.makeRotationY(Math.PI / 2); else _N4.identity(); _N4.setPosition(o[0], o[1], o[2]); this.sit(r[0], _N4.premultiply(M), d, (v.sd * 7.3) % 1); },
  /* inside a bus, near enough to see in: the driver on the right (+z is ahead, so right is -x), and people on some of the benches, at the windows. BENCH: height, forward */
  BENCH: [[.92, 1.98], [.92, 1.2], [.92, .47], [.92, -.31], [1.09, -1.09], [1.37, -1.85], [1.37, -2.55]],
  bus(v, M, d) {
    if (!v.t.pane || d >= LODV[tier][1]) return; const s = this.rs.auto && this.rs.auto[0], c = s && s.fig.clip.r_bus; if (c) this.put(this.pick(s, Math.max(0, d - 5)), _N4.identity().setPosition(-.6485, .36, 4.29).premultiply(M), c[0], c[0], 0, v.sd);
    const W = typeof SEATED !== 'undefined' && SEATED.S, B = this.BENCH; if (!W || !W.length) return; const full = (.35 + hash(v.who) * .4) * (tier === 'Low' ? .5 : 1);
    for (let i = 0; i < 14; i++) { const h = hash(v.who * 1.7 + i * 5.3); if (h > full) continue; const m = W[(v.who + i * 5) % W.length], b = B[i >> 1]; this.put(d < 9 ? m.lo : m.far, _N4.identity().setPosition(i & 1 ? .74 : -.74, b[0] - .61, b[1] + .615).premultiply(M), m.f0, m.f0, 0, h * 17.3 % 1); }
  },
  ride(v, M, d) { if (v.t.k === 'bus') return this.bus(v, M, d); if (v.pil && d < 130) this.back(v, M, d); const s = this.rs[v.t.k]; if (s) this.sit(s[v.who % s.length], M, d, v.sd); if (v.t.k === 'auto' && v.who % 5 < 3 && this.rs.autop) this.sit(this.rs.autop[0], M, d, v.sd); }
};
/* points of one body: first the run to look at, then a lighter one for its shadow; each with the helmet if there is one */
const bodyIx = (g, n, hel) => { const u = g.userData, k = 'b' + n + (hel ? 'h' : ''); u.ix = u.ix || {}; if (!u.ix[k]) { const a = lodIx(g, n).array, s = lodIx(g, 2 - (n < 1)).array, h = hel && u.raw.h || [], c = new a.constructor(a.length + s.length + h.length * 2); c.set(a); c.set(h, a.length); c.set(s, a.length + h.length); c.set(h, a.length + h.length + s.length); u.ix[k] = { a: new THREE.BufferAttribute(c, 1), n: a.length + h.length, s: s.length + h.length }; } return u.ix[k]; };
/* the auto driver's seated pose with his arms moved onto a bus wheel: turns for upper arm, forearm and hand (rows of 3 x 4) and the first and last bone of each. The other arm is the mirror image, 19 bones on. Written as one more row of the same picture, so bus drivers share the auto drivers' draw */
const BUSARM = [[0.964, -0.1964, -0.1793, 0.2649, 0.2636, 0.7941, 0.5476, 0.1765, 0.0348, -0.5752, 0.8173, 0.7286], [0.8957, -0.1173, 0.429, 0.1046, 0.0137, 0.9714, 0.237, 0.1216, -0.4445, -0.2064, 0.8717, 0.4871], [0.5736, 0.0, -0.8192, 0.5659, 0.2027, 0.9689, 0.1419, 0.1177, 0.7937, -0.2474, 0.5557, 0.3623]], BUSB = [[35, 35], [36, 36], [37, 52]];
function busPose(B, nb, from, to) {
  const w = nb * 12, a = from * w, z = to * w; B.copyWithin(z, a, a + w);
  BUSARM.forEach((R, i) => { for (const s of [1, -1]) for (let b = BUSB[i][0]; b <= BUSB[i][1]; b++) { const o = (s > 0 ? b : b + 19) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { let v = c > 2 ? R[r * 4 + 3] * (r ? 1 : s) : 0; for (let q = 0; q < 3; q++) v += R[r * 4 + q] * (!r === !q ? 1 : s) * B[a + o + q * 4 + c]; B[z + o + r * 4 + c] = v; } } });
}
async function loadPeople() {
  const pic = (u, srgb) => img(u).then(i => { const t = tex2(i, srgb); t.flipY = false; return t; });
  const one = async n => {
    const [g, t, nt] = await Promise.all([loadMesh(`assets/p/${n}.bin`), pic(`assets/p/${n}.webp`, true), pic(`assets/p/${n}_n.webp`, false)]), { nb, nf, ts, clip, raw } = g.userData, ex = clip.r_autod ? 1 : 0, B = new Float32Array(nb * 3 * (nf + ex) * 4);
    for (let i = 0; i < nb * nf; i++) { let x = raw.q[i * 4 + 1], y = raw.q[i * 4 + 2], z = raw.q[i * 4 + 3], w = raw.q[i * 4]; const l = 1 / Math.hypot(x, y, z, w); x *= l; y *= l; z *= l; w *= l; const o = i * 12, k = ts / 32767; B.set([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), raw.t[i * 3] * k, 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), raw.t[i * 3 + 1] * k, 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y), raw.t[i * 3 + 2] * k], o); }
    if (ex) { busPose(B, nb, clip.r_autod[0], nf); clip.r_bus = [nf, 1, 1]; }
    Gait.trim(n, g); const R = Gait.make(n, B, nb, nf + ex, clip), b = new THREE.DataTexture(R.B, nb * 3, R.nf, THREE.RGBAFormat, THREE.FloatType); b.needsUpdate = true; PEOPLE.fig[n] = { n, g, t, nt, b, clip: R.clip };
  };
  await Promise.all(['khaki', 'sari', 'shirt', 'student', 'office', 'white', 'tunic'].map(one)); PEOPLE.one = one; for (const k in RIDER) PEOPLE.ride[k] = RIDER[k].map(q => { const [n, r] = q.split(':'); return { f: PEOPLE.fig[n], r: 'r_' + r, hel: !/bare$/.test(q) && /moto|moped|scoot2|^me$/.test(r) }; });
}
/* kinds of vehicle and walker that can come a little later */
const LATER = ['moped', 'cart', 'compact', 'sedan', 'van', 'bus', 'truck', 'amby', 'lorry'];
async function loadLater() {
  const send = async L => { for (const t of L) { renderer.initTexture(t); await new Promise(r => requestAnimationFrame(r)); } };
  await Promise.all([(async () => { for (const k of LATER) { try { await loadVeh(k); } catch (e) { continue; } const s = VEH[k].mat.sheets; await send([s.a.value, s.b.value]); addVeh(k); await new Promise(r => setTimeout(r, 60)); } })(), (async () => { for (const n of new Set(WHO)) if (!PEOPLE.fig[n]) { try { await PEOPLE.one(n); } catch (e) { continue; } const f = PEOPLE.fig[n]; await send([f.t, f.nt, f.b]); People.add(n); await new Promise(r => setTimeout(r, 60)); } })()]);
}
async function loadLife() { await Promise.all([loadTrees(), loadPeople()]); }
function startLife() { paintArt(); paintPlates(); for (const k in VEH) if (VEH[k].g) addVeh(k); Glow.make(); Dust.make(); People.make(); startTrees(); }
/* one kind of vehicle: those that drive, and those that stand at the kerb */
function addVeh(kind) {
  const t = KIND[kind]; if (t) { t.m = [vehSet(kind, t.n), vehSet(kind, t.n, true, 1), vehSet(kind, t.n, true, 2)]; scene.add(...t.m); if (kind === 'bus') openBus(t); } Scatter.dirty = true;
  const still = (k, lod) => [vehSet(k, 220, true, lod).geometry, VEH[k].mat, true]; for (const [n, k, cap, r, col] of [['pbike', 'moto', 160, 90, null], ['pscoot', 'scooter', 160, 90, KIND.scooter.col], ['pmoped', 'moped', 90, 80, null], ['pauto', 'auto', 40, 160, null], ['pcar', 'hatch', 40, 170, PAINTS], ['cart', 'cart', 24, 150, null]]) if (k === kind) { const o = { col: (col || ['#ffffff']).map(lin) }; const c0 = k === 'cart' ? 22 : 16, c1 = c0 * 2; Scatter.def(n, [still(k, 0)], 0, c0, cap >> 2, o); Scatter.def(n + '1', [still(k, 1)], c0, c1, cap >> 1, { ...o, src: n }); { const [a, b] = Scatter.K[n].slice(-2); a.parts[0].lite = b.parts[0].geometry; } Scatter.def(n + '2', [still(k, 2)], c1, () => Math.min(r, viewR * .3), cap, { ...o, src: n }); }
  if (kind === 'bus') { const o = { col: ['#ffffff', '#2746c8'].map(lin) }, far = () => viewR * .6; Scatter.def('pbus', [still(kind, 0)], 0, 30, 8, o); Scatter.def('pbus1', [still(kind, 1)], 30, 80, 12, { ...o, src: 'pbus' }); Scatter.def('pbus2', [still(kind, 2)], 80, far, 24, { ...o, src: 'pbus' }); } /* city buses standing in the terminus: red, and blue */
}
const PAINTS = ['#e8e8e6', '#dcdcda', '#b9bcbe', '#7d8184', '#26282b', '#8c1f1a', '#1f3350', '#5b2320', '#c9c2b2', '#3f4c3c'];
const KIND = {
  moto: { L: 2, W: .8, sp: 1.15, n: 44, r: .3, col: ['#ffffff'] }, scooter: { L: 1.8, W: .75, sp: 1, n: 30, r: .22, col: ['#e8e8e6', '#7d8184', '#8c1f1a', '#1f3350', '#c9c2b2', '#5b2320', '#4a6a72'] }, moped: { L: 1.9, W: .75, sp: .85, n: 12, r: .26, col: ['#ffffff'] },
  auto: { L: 2.7, W: 1.35, sp: .85, n: 32, r: .23, col: ['#ffffff'] }, hatch: { L: 3.85, W: 1.7, sp: 1.05, n: 11, r: .31, col: PAINTS }, compact: { L: 3.75, W: 1.65, sp: 1, n: 8, r: .28, col: PAINTS }, sedan: { L: 4.35, W: 1.72, sp: 1.05, n: 8, r: .3, col: PAINTS },
  van: { L: 3.4, W: 1.55, sp: .95, n: 6, r: .29, col: ['#e8e8e6', '#dcdcda', '#b9bcbe'] }, amby: { L: 4.35, W: 1.7, sp: .9, n: 4, r: .32, col: ['#e6e2d6', '#d9b13a', '#e8e8e6'] }, bus: { L: 11.2, W: 2.6, sp: .8, n: 9, r: .5, col: ['#b5231c', '#a81d18', '#dcc48c', '#b5231c', '#2350a8'] }, lorry: { L: 9, W: 2.6, sp: .72, n: 3, r: .5, col: ['#ffffff'] }, truck: { L: 6.1, W: 2.2, sp: .8, n: 5, r: .36, col: ['#d9d9d6', '#c9a13a', '#3c5f7e', '#e8e8e6'] }
};
const cars = [], walkers = [], cows = [], birds = [], _o = {}, _q = {}, _M = new THREE.Matrix4(), _N4 = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(0, 0, 0, 'YXZ'), _P = new THREE.Vector3(), _S = new THREE.Vector3(1, 1, 1), _C = new THREE.Color();
for (const k in KIND) { const t = KIND[k]; t.k = k; t.m = []; t.two = t.W < 1; for (let i = 0; i < t.n; i++) cars.push({ t, on: false, col: lin(k === 'bus' ? t.col[i % 4] : pick(t.col)), x: 0, z: 0, y: 0, yaw: 0, fx: 0, fz: 1, sp: 0, stuck: 0, ghost: 0, push: 0, off: 0, roll: 0, sd: Math.random(), br: 0, who: Math.random() * 97 | 0, st: 0 }); }
const LODV = { High: [13, 38], Medium: [11, 34], Low: [7, 26] };
let density = 1;
const CS = [12.5, 10.5, 8.5, 5.5, 3.8, 3];
/* nobody keeps to a lane: a two-wheeler uses any part of the road, buses and autos hang to the left, cars to the middle */
function laneOf(v, e) { const [l, h] = band(e), a = v.t.W / 2 + .15, lo = e.ow ? l + a : a + .1, hi = Math.max(lo, h - a), u = Math.random(), k = v.t.two ? u : v.t.W > 2 ? .55 + u * .45 : v.t.k === 'auto' ? .25 + u * .75 : u * .75; return lo + (hi - lo) * k; }
function nextEdge(e, d, big, keepMain, out) {
  const node = d > 0 ? e.b : e.a; along(e, d > 0 ? e.len : 0, _q); const ux = _q.dx * d, uz = _q.dz * d; let tot = 0; const op = [];
  for (const [n, nd] of NODES[node]) { if (n === e || n.out || (n.ow && nd < 0) || n.c > (big ? 2 : 4) || BLIND[big ? 0 : 1][n.i * 2 + (nd > 0 ? 1 : 0)]) continue; along(n, nd > 0 ? 0 : n.len, _q); const c = _q.dx * nd * ux + _q.dz * nd * uz; if (c < -.75) continue; if (big && c < (e.len < 14 ? .3 : -.25)) continue; let jam = 1; for (const o of cars) if (o.on && o.e === n && o.d === nd && o.stuck > 2) jam += 1.5; const w = (c < -.25 ? .01 : c + 1.1) / jam * [6, 4, 2.4, .7, .25][n.c] * (keepMain && c > .8 && n.nm === e.nm ? 6 : 1) * (NODES[nd > 0 ? n.b : n.a].length < 2 ? .02 : 1) * (e.ring ? n.ring ? out ? .02 : 1 : 1.6 : 1); op.push([n, nd, w]); tot += w; }
  let r = Math.random() * tot; for (const o of op) if ((r -= o[2]) <= 0) return o; return null;
}
/* ---------- how busy the streets are ----------
   Vehicles come in packs with open road between them. FLOW: vehicles per 100 m of one direction, by street class.
   MIX: out of a hundred there, how many of each kind */
const HOUR = { Morning: 1.12, Noon: 1, Evening: 1.18, Night: .5 }, FLOW = [10.5, 7.5, 5, 2.4, .8, 0];
const HOOD = { 'Besant Nagar': .8, 'Adyar': .45, 'Thiruvanmiyur': .65, 'Indira Nagar': .6, 'Anna Salai': 1.2, 'Park Town': 1.2, 'Chepauk': 1.1, 'Marina': 1.15, 'Royapettah': 1.1 };
const MIX = [{ moto: 26, scooter: 18, moped: 4, auto: 20, hatch: 7, compact: 5, sedan: 5, van: 3, amby: 2, bus: 6, lorry: 1.5, truck: 2.5 }, { moto: 28, scooter: 19, moped: 5, auto: 21, hatch: 7, compact: 5, sedan: 4, van: 3, amby: 2, bus: 4, truck: 2 }, { moto: 31, scooter: 23, moped: 6, auto: 23, hatch: 6, compact: 4, sedan: 3, van: 2, amby: 2 }, { moto: 36, scooter: 29, moped: 9, auto: 16, hatch: 4, compact: 3, van: 2, amby: 1 }, { moto: 45, scooter: 40, moped: 15 }];
const Crowd = {
  S: [], x: 1e9, z: 0, t: 0, jam: 0, fr: 0, main: 1,
  /* spots on the streets around here, 24 m apart, each with its share of the traffic */
  look(P) {
    this.x = P.x; this.z = P.z; const S = this.S, R = 360, H = nearRoad(P.x, P.z, 0, 30), nm = H && H.e.nm, hc = H ? H.e.c : 9; S.length = 0; for (const e of EDGES) {
      if (!FLOW[e.c] || e.out || e.ring) continue; if (!e.bx) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < e.n; i++) { a = Math.min(a, e.x[i]); b = Math.max(b, e.x[i]); c = Math.min(c, e.z[i]); d = Math.max(d, e.z[i]); } e.bx = [a, b, c, d]; let m = 1e9; e.hk = 1; for (const h of HOODS) { const q = Math.hypot(h.x - (a + b) / 2, h.z - (c + d) / 2); if (q < m) { m = q; e.hk = HOOD[h.n] || 1; } } }
      const b = e.bx; if (b[0] > P.x + R || b[1] < P.x - R || b[2] > P.z + R || b[3] < P.z - R || e.len < 14) continue; const n = Math.max(1, Math.round(e.len / 24)); for (let i = 0; i < n; i++) { const s = e.len * (i + .5) / n; along(e, s, _g); const x = _g.x, z = _g.z; if (Math.hypot(x - P.x, z - P.z) > R) continue; for (const d of e.ow ? [1] : [1, -1]) if (!BLIND[1][e.i * 2 + (d > 0 ? 1 : 0)]) S.push({ e, d, s: d > 0 ? s : e.len - s, x, z, fx: _g.dx * d, fz: _g.dz * d, own: hc < 3 ? nm && e.nm === nm || Math.abs((x - P.x) * P.fz - (z - P.z) * P.fx) < 14 && Math.abs(_g.dx * P.fx + _g.dz * P.fz) > .85 ? (_g.dx * P.fx + _g.dz * P.fz) * d > 0 ? 3.4 : 1.9 : .5 : 1, w: FLOW[e.c] * e.hk * e.len / n / 100 * (e.ow ? Math.min(1, e.w / (e.c ? 8 : 10)) : .6) }); }
    }
  },
  /* full around you and ahead, thinner behind and far off */
  /* the street you are on gets most of them: that is the one you see */
  k(q, P) { return q.own * this.k0(q, P); },
  k0(q, P) { const x = q.x - P.x, z = q.z - P.z, d = Math.hypot(x, z), f = x * P.fx + z * P.fz; return d > 345 ? 0 : d < 110 ? 1 : f > d * .82 ? 1.1 - (d - 110) / 235 * .35 : f < -d * .82 ? .45 : .25; },
  want() { return HOUR[timeName] * density / .85; }, cap: () => Math.min(cars.length, 142) * density / .85 * .88 * Q.crowd,
  fill(P) { this.look(P); for (const c of cars) c.on = false; this.on = 0; for (let i = 0; i < 260; i++) if (this.pack(P, true) === null) break; },
  /* one pack, on a street that has room for it */
  pack(P, near) {
    const S = this.S; let sum = 0; for (const q of S) sum += q.w * (q.k = this.k(q, P)); const goal = Math.min(sum * this.want(), this.cap()) * clamp(1.12 - this.jam * 2.8, P.sp > 5 ? .7 : .4, 1); this.goal = goal; let q = null;
    /* the rider's own street comes first: it is filled again from behind. Riding along, those who are faster come up, pass, and stay in front */
    const zip = !near && this.fr < 17 * this.want() * this.main && this.on < goal + 8 && Math.random() < .7; if (zip) { const L = S.filter(o => { const x = o.x - P.x, z = o.z - P.z, f = x * P.fx + z * P.fz; return f < -48 && f > -170 && Math.abs(x * P.fz - z * P.fx) < 12 - f * .15 && o.fx * P.fx + o.fz * P.fz > .8 && o.e.c < 4; }); if (L.length) q = L[Math.random() * L.length | 0]; }
    if (!q) { if (this.on >= goal || !sum) return null; let r = Math.random() * sum; for (const o of S) if ((r -= o.w * o.k) <= 0) { q = o; break; } if (!q) return 0; } const pass = zip && q;
    let st = 0; for (const o of cars) if (o.on && o.stuck > 2 && !o.kb && Math.abs(o.x - q.x) < 70 && Math.abs(o.z - q.z) < 70) st++; if (!near && Math.random() < st * .09) return 0;
    const c = q.e.c, D = Math.hypot(q.x - P.x, q.z - P.z), rich = Math.min(1.3, FLOW[c] * q.e.hk * this.want() / 10); let n = c < 2 ? 4 + Math.random() * (10 * rich) | 0 : c < 3 ? 2 + Math.random() * 4 * rich | 0 : 1 + Math.random() * 2.4 | 0, L = Math.min(q.e.len - 8, 5 + n * (c < 2 ? 2.7 : 4.5)); if (D < 26 && !near) return 0; if (L < 6) { L = 6; n = Math.min(n, 2); }
    /* open road in front of a pack and behind it */
    const gap = L / 2 + (pass ? 7 : q.own > 1 ? 5 : c < 2 ? 20 : 12) + rnd(pass || q.own > 1 ? 6 : 12); for (const o of cars) if (o.on && Math.abs(o.x - q.x) < gap && Math.abs(o.z - q.z) < gap && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < gap * gap && o.fx * q.fx + o.fz * q.fz > .3) return 0;
    const far = D > 300, cr = c < 2 ? timeName === 'Night' ? rnd(.95, 1.2) : rnd(.66, .94) : rnd(.8, 1.05); let got = 0; for (let i = 0; i < n && this.on < goal + 2; i++) { const v = this.one(c, c < 3 ? 1 : 1); if (v && (!pass || v.t.W < 2) && this.put(v, q, clamp(q.s + (got ? rnd(-L / 2, L / 2) : 0), 3, q.e.len - 3), P, near, far, cr)) { got++; this.on++; if (pass) { v.sc = 1; if (P.sp > 5) { v.zip = 30; v.zf = rnd(8, 70); } } } } return got;
  },
  one(c) { const M = MIX[c]; for (let k = 0; k < 4; k++) { let t = 0; for (const n in M) t += M[n]; t *= Math.random(); for (const n in M) if ((t -= M[n]) <= 0) { const T = KIND[n]; if (T.m.length) { const L = T.cars, a = Math.random() * L.length | 0; for (let i = 0; i < L.length; i++) { const v = L[(a + i) % L.length]; if (!v.on) return v; } } break; } } return null; },
  put(v, q, s, P, near, far, cr) {
    const e = q.e; if (v.t.W > 2 && BLIND[0][e.i * 2 + (q.d > 0 ? 1 : 0)]) return false; v.e = e; v.d = q.d; v.pe = null; v.q.length = 0; v.push = 0;
    for (let k = 0; k < 5; k++) { v.s = k ? clamp(s + rnd(-5, 5), 3, e.len - 3) : s; v.off = laneOf(v, e); poseOn(v, _o); if (near ? Math.hypot(_o.X - P.x, _o.Z - P.z) < 14 : [0, -v.hl, v.hl].some(k => inView(_o.X + _o.dx * k, _o.Z + _o.dz * k, _o.y)) && !(far && Math.hypot(_o.X - P.x, _o.Z - P.z) > (v.t.W > 2 ? 330 : 300))) continue;
      if (cars.some(c => c.on && c !== v && Math.abs(c.y - _o.y) < 2.2 && pen(_o.X, _o.Z, _o.dx, _o.dz, v.hl + .8, v.hw + .22, c) > 0) || solidAt(_o.X, _o.Z, v.hw + .1)) continue;
      v.x = _o.X; v.z = _o.Z; v.y = _o.y; v.yaw = Math.atan2(_o.dx, _o.dz); v.fx = _o.dx; v.fz = _o.dz; v.cr = cr * (.55 + .45 * v.t.sp) * rnd(.95, 1.06) * (v.t.two ? 1.07 : 1); v.sp = CS[e.c] * v.cr * .8; v.on = true; v.sc = near ? 1 : .01; v.stuck = v.push = v.dt = v.rev = v.halt = v.hurry = v.kx = v.kz = v.tl = v.jw = v.jq = v.shuf = v.kb = v.park = v.bye = v.gt = v.jn = v.zip = 0; v.ask = Math.random(); v.rove = rnd(1, 7); v.lim = undefined; v.block = v.gb = null;
      v.pil = v.t.two && Math.random() < .36 ? 1 + (Math.random() < .5 ? 1 : 0) : 0; return true; } return false;
  },
  tick(dt, P) {
    if (Math.abs(P.x - this.x) + Math.abs(P.z - this.z) > 30) { this.look(P); let m = 40; this.main = .3; for (const q of this.S) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < m && Math.abs(q.fx * P.fx + q.fz * P.fz) > .7) { m = d; this.main = Math.min(1.2, FLOW[q.e.c] * q.e.hk / 10.5); } } } let n = 0, a = 0, b = 0, w = 0; for (const c of cars) if (c.on) { n++; const x = c.x - P.x, z = c.z - P.z, f = x * P.fx + z * P.fz; if (f > 0 && f < 95 && x * x + z * z < f * f * 1.4 && c.fx * P.fx + c.fz * P.fz > .3) w++; if (!c.kb && Math.abs(c.x - P.x) < 130 && Math.abs(c.z - P.z) < 130) { a++; if (Math.abs(c.sp) < .4) b++; } } this.on = n; this.fr = w; /* the share that stands: where a crossing cannot cope, less comes in */ this.jam += (b / (a + 8) - this.jam) * Math.min(1, dt / 5); if ((this.t -= dt) > 0) return; this.t = .12; let k = this.pack(P, false); for (let i = 0; i < 2 && k === 0; i++) k = this.pack(P, false); if (k === null && n > this.goal * 1.12 + 3) { let v = cars[0], m = -1; for (let i = 0; i < 6; i++) { const c = cars[Math.random() * cars.length | 0], d = c.on ? Math.hypot(c.x - P.x, c.z - P.z) : -1; if (d > m) { m = d; v = c; } } if (v.on && (v.stuck > .5 || Math.random() < .4) && Math.hypot(v.x - P.x, v.z - P.z) > 45 && !inView(v.x, v.z, v.y)) v.on = false; }
  }
};
const fillTraffic = () => Crowd.fill(P);
function poseOn(v, o) { return pathAt(v, 0, v.push, o); }
/* gap to whatever is in front, straight ahead (the cruise rider uses it) */
function ahead(v, list, me, reach) {
  let lim = 99; for (const o of list) { if (o === me || o.on === false || Math.abs((o.y || 0) - v.y) > 2.5) continue; const dx = o.x - v.x, dz = o.z - v.z; if (Math.abs(dx) > 26 || Math.abs(dz) > 26) continue; const f = dx * v.fx + dz * v.fz; if (f < .2) continue; const l = Math.abs(dx * v.fz - dz * v.fx), L = ((o.L || o.t.L) + v.t.L) / 2, W = ((o.W || o.t.W) + v.t.W) / 2, dir = o.fx * v.fx + o.fz * v.fz; if (f > L + reach || l > W + (dir < -.4 ? -.05 : .3)) continue; const os = dir > .3 ? Math.max(0, o.sp * dir) : 0; const s = Math.max(0, (f - L - .9) * .85) + os * .9; if (s < lim) { lim = s; v.block = o; } } return lim;
}
const honks = [];
/* ---------- everyone takes up room ----------
   Each vehicle is a box seen from above. It looks along its own path, stops short of any box there, waits its turn at
   junctions, steers round what stays put, backs up when nose to nose, and never moves into another box. */
/* how deep box (x, z, facing, half sizes) sits inside box b. 0 when clear */
function pen(x, z, fx, fz, hl, hw, b) {
  const dx = b.x - x, dz = b.z - z, far = hl + hw + b.hl + b.hw; if (dx > far || dx < -far || dz > far || dz < -far || b.on === false) return 0; const c = Math.abs(fx * b.fx + fz * b.fz), s = Math.abs(fx * b.fz - fz * b.fx); let m = hl + b.hl * c + b.hw * s - Math.abs(dx * fx + dz * fz); if (m <= 0) return 0;
  let q = hw + b.hl * s + b.hw * c - Math.abs(dx * fz - dz * fx); if (q <= 0) return 0; if (q < m) m = q; q = b.hl + hl * c + hw * s - Math.abs(dx * b.fx + dz * b.fz); if (q <= 0) return 0; if (q < m) m = q; q = b.hw + hl * s + hw * c - Math.abs(dx * b.fz - dz * b.fx); return q <= 0 ? 0 : q < m ? q : m;
}
/* shortest way out of box b: [x, z, how far] */
function wayOut(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z; let m = 1e9, nx = 0, nz = 0; for (const [ux, uz] of [[a.fx, a.fz], [a.fz, -a.fx], [b.fx, b.fz], [b.fz, -b.fx]]) { const r = (q, l, w) => Math.abs(q.fx * ux + q.fz * uz) * l + Math.abs(q.fz * ux - q.fx * uz) * w, d = dx * ux + dz * uz, o = r(a, a.hl, a.hw) + r(b, b.hl, b.hw) - Math.abs(d); if (o < m) { m = o; nx = d < 0 ? -ux : ux; nz = d < 0 ? -uz : uz; } } return [nx, nz, m];
}
for (const k in KIND) KIND[k].cars = cars.filter(c => c.t === KIND[k]); for (const v of cars) { v.hl = v.t.L / 2; v.hw = v.t.W / 2; v.nb = []; v.cl = []; v.q = []; v.dt = v.halt = v.rev = v.kx = v.kz = v.tl = v.ask = v.jw = 0; }
const me = { x: 0, z: 0, y: 0, fx: 0, fz: 1, sp: 0, hl: 1, hw: .4, me: 1 }, _p = {}, _g = {};
/* streets that, driven this way, only lead into a dead end: nobody drives into those, so nobody has to turn round in a lane. Index: street * 2, + 1 when driven a to b */
const BLIND = (() => {
  const U = new Float32Array(EDGES.length * 4); for (const e of EDGES) { along(e, 0, _g); U[e.i * 4] = _g.dx; U[e.i * 4 + 1] = _g.dz; along(e, e.len, _g); U[e.i * 4 + 2] = _g.dx; U[e.i * 4 + 3] = _g.dz; }
  return [2, 4].map(maxC => { const D = new Uint8Array(EDGES.length * 2), from = []; let todo = []; for (const e of EDGES) for (const d of [1, -1]) if (!(e.ow && d < 0)) todo.push([e, d]);
    while (todo.length) { const next = new Map(); for (const [e, d] of todo) { const k = e.i * 2 + (d > 0 ? 1 : 0); if (D[k]) continue; const L = NODES[d > 0 ? e.b : e.a], p = e.i * 4 + (d > 0 ? 2 : 0); if (L.length < 2 && !e.ow && e.len > 150) continue;
        if (L.some(([n, nd]) => n !== e && !n.out && !(n.ow && nd < 0) && n.c <= maxC && !D[n.i * 2 + (nd > 0 ? 1 : 0)] && (U[p] * U[n.i * 4 + (nd > 0 ? 0 : 2)] + U[p + 1] * U[n.i * 4 + (nd > 0 ? 1 : 3)]) * d * nd >= (maxC > 2 ? -.75 : e.len < 14 ? .3 : -.25))) continue; /* buses and lorries need room to turn */
        D[k] = 1; for (const [n, nd] of NODES[d > 0 ? e.a : e.b]) if (n !== e && !(n.ow && nd > 0)) next.set(n.i * 2 + (nd < 0 ? 1 : 0), [n, -nd]); } todo = [...next.values()]; } return D; });
})();
/* the part of a one-way street that is its own: where a twin carriageway overlaps it on the map, the two share the ground between them */
function band(e) {
  if (e.band) return e.band; const h = e.w / 2; let lo = -h, hi = h; if (e.ow) for (let k = 0, n = Math.min(12, Math.ceil(e.len / 15)); k < n; k++) { const s = e.len * (k + .5) / n; if (e.len > 30 && (s < 10 || s > e.len - 10)) continue; along(e, s, _g); const L = RG.get(gk(_g.x, _g.z)) || []; for (let q = 0; q < L.length; q += 2) { const o = L[q], i = L[q + 1]; if (o === e || o.c > 4 || Math.abs((o.h ? o.h[i] : 0) - (e.h ? _g.y : 0)) > 2) continue; const ax = o.x[i], az = o.z[i], ux = o.x[i + 1] - ax, uz = o.z[i + 1] - az, l = Math.hypot(ux, uz) || 1; if (Math.abs(ux * _g.dx + uz * _g.dz) < l * .9) continue; const t = ((_g.x - ax) * ux + (_g.z - az) * uz) / l / l; if (t < 0 || t > 1) continue; const D = (ax + ux * t - _g.x) * _g.dz - (az + uz * t - _g.z) * _g.dx, m = Math.abs(D) * e.w / (e.w + o.w); if (Math.abs(D) < 1.5 || m >= h) continue; if (D < 0) lo = Math.max(lo, -m); else hi = Math.min(hi, m); } }
  if (hi - lo < 2.6) { const c = clamp((lo + hi) / 2, 1.3 - h, h - 1.3); lo = c - 1.3; hi = c + 1.3; } return e.band = [lo, hi];
}
/* half width of a junction, seen from edge e */
const boxR = (nd, e) => { let r = 0; const L = NODES[nd]; if (L.length < 2) return 0; if (L.length === 2) { along(e, nd === e.b ? e.len : 0, _g); const n = L[0][0] === e ? L[1] : L[0], x = _g.dx * (nd === e.b ? 1 : -1), z = _g.dz * (nd === e.b ? 1 : -1); along(n[0], n[1] > 0 ? 0 : n[0].len, _g); if ((x * _g.dx + z * _g.dz) * n[1] > .6) return 0; } for (const [n] of L) if (n !== e && n.w > r) r = n.w; return r / 2; };
/* can the player see this spot? Walls and houses hide it. slack in metres */
function inView(x, z, y = 0) {
  const c = cam.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < 20) return true; if (d > viewR * 1.05) return false; const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, f = -(dx * e[8] + dz * e[10]) / l / d, half = Math.atan(Math.tan(cam.fov * .00873) * cam.aspect) + .12; if (f < Math.cos(Math.min(3.1, half + 6 / d))) return d < 60 && f < -.4 && view === 1; /* the mirrors */
  if (c.y > 9 || y > 3) return true; let N = 0; const ks = new Set(); for (let i = 0; i <= 8; i++) ks.add(ckey(c.x + dx * i / 8, c.z + dz * i / 8)); const x0 = Math.min(x, c.x), x1 = Math.max(x, c.x), z0 = Math.min(z, c.z), z1 = Math.max(z, c.z);
  for (const k of ks) for (const b of colliders.get(k) || []) { if (b.soft || b.gone || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1 || Math.min(b.x1 - b.x0, b.z1 - b.z0) < 5) continue; const q = b.p, n = q.length; for (let a = 0, i = n - 2; a < n; i = a, a += 2) { const sx = q[a] - q[i], sz = q[a + 1] - q[i + 1], D = dx * sz - dz * sx; if (Math.abs(D) < 1e-6) continue; const t = ((q[i] - c.x) * sz - (q[i + 1] - c.z) * sx) / D, u = ((q[i] - c.x) * dz - (q[i + 1] - c.z) * dx) / D; if (t > 0 && t < 1 && u >= 0 && u <= 1 && ++N > 1) return false; } } return true;
}
/* where v will be ds metres further on, if it steers to side offset to. Corners are rounded, from up to 7 m before a node to 7 m after it */
const _a = {}, _b = {}, lane = (e, d, s, f, o) => { along(e, d > 0 ? s : e.len - s, o); o.dx *= d; o.dz *= d; o.X = o.x + o.dz * f; o.Z = o.z - o.dx * f; };
function pathAt(v, ds, to, o) {
  let s = v.s + ds, p = v.pe, e = v.e, d = v.d, f = v.off, n = null, i = 0; const q = v.q;
  if (s < 0 && p) { n = [e, d, f]; [e, d, f] = p; p = null; s += e.len; } else { for (; i < q.length && s > e.len && q[i][0] !== e; i++) { s -= e.len; p = [e, d, f]; [e, d, f] = q[i]; } if (i < q.length && q[i][0] !== e) n = q[i]; }
  const k = Math.max(0, ds) * .5, g = v.push + clamp(to - v.push, -k, k), over = s > e.len ? s - e.len : s < 0 ? s : 0; lane(e, d, s, f + g, o); o.sl *= d; o.X += o.dx * over; o.Z += o.dz * over;
  let A = null, B, u, R; if (p && s < 7 && s < (R = Math.min(7, e.len / 2, p[0].len / 2))) { A = p; B = [e, d, f]; u = s; } else if (n && e.len - s < 7 && e.len - s < (R = Math.min(7, e.len / 2, n[0].len / 2))) { A = [e, d, f]; B = n; u = s - e.len; } if (!A) return o;
  lane(A[0], A[1], A[0].len - R, A[2] + g, _a); lane(B[0], B[1], R, B[2] + g, _b); const D = _a.dx * _b.dz - _a.dz * _b.dx, X = _b.X - _a.X, Z = _b.Z - _a.Z; let m = Math.abs(D) > .05 ? (X * _b.dz - Z * _b.dx) / D : -1, w = Math.abs(D) > .05 ? (X * _a.dz - Z * _a.dx) / D : 1; let cx = (_a.X + _b.X) / 2, cz = (_a.Z + _b.Z) / 2; if (m > 0 && m < R * 2.2 && w < 0 && w > -R * 2.2) { cx = _a.X + _a.dx * m; cz = _a.Z + _a.dz * m; }
  const t = (u + R) / (2 * R), T = 1 - t; o.X = T * T * _a.X + 2 * T * t * cx + t * t * _b.X; o.Z = T * T * _a.Z + 2 * T * t * cz + t * t * _b.Z; const x = T * (cx - _a.X) + t * (_b.X - cx), z = T * (cz - _a.Z) + t * (_b.Z - cz), l = Math.hypot(x, z); if (l > .01) { o.dx = x / l; o.dz = z / l; } return o;
}
/* junctions that lie close together work as one. CJ: node to group, 0 for a plain bend or a street end */
const CJ = new Int32Array(NODES.length); {
  const up = CJ.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, box = {}; const at = n => { const [e, d] = NODES[n][0], k = d > 0 ? 0 : e.n - 1; return box[n] = box[n] || [e.x[k], e.x[k], e.z[k], e.z[k]]; };
  for (const e of EDGES.filter(e => e.len < 24 && e.a !== e.b && NODES[e.a].length > 2 && NODES[e.b].length > 2).sort((a, b) => a.len - b.len)) { const a = top(e.a), b = top(e.b); if (a === b) continue; const p = at(a), q = at(b), r = [Math.min(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3])]; if (r[1] - r[0] > 55 || r[3] - r[2] > 55) continue; up[b] = a; box[a] = r; }
  for (let i = 0; i < CJ.length; i++) if (NODES[i] && NODES[i].length > 1 && NODES[i].some(([e]) => boxR(i, e) > 0)) CJ[i] = top(i) + 1;
}
/* roundabouts: one-way pieces that keep turning right until they meet themselves. Their nodes get a CJ below 0: whoever is on the circle goes first, the rest slip in when there is a gap */
{
  const ang = (a, b, c, d) => Math.atan2(a * d - b * c, a * c + b * d), bend = new Map(), dirs = e => { let q = bend.get(e); if (!q) { let t = 0; for (let i = 1; i < e.n - 1; i++) t += ang(e.x[i] - e.x[i - 1], e.z[i] - e.z[i - 1], e.x[i + 1] - e.x[i], e.z[i + 1] - e.z[i]); const n = e.n; bend.set(e, q = [t, e.x[1] - e.x[0], e.z[1] - e.z[0], e.x[n - 1] - e.x[n - 2], e.z[n - 1] - e.z[n - 2]]); } return q; }; let id = 0;
  for (const e of EDGES) { if (!e.ow || e.ring || e.len > 80 || e.out || e.c > 3) continue; let c = e, turn = dirs(e)[0], len = e.len; const L = [e];
    for (let i = 0; i < 18 && len < 210; i++) { let best = null, bt = -.5; for (const [n, d] of NODES[c.b]) if (d > 0 && n.ow && n !== c && n.len < 80 && n.c < 4) { const p = dirs(c), q = dirs(n), t = ang(p[3], p[4], q[1], q[2]); if (t > bt && t < 1.3) { bt = t; best = n; } } if (!best || L.includes(best) && best !== e) break; turn += bt; if (best === e) { if (Math.abs(turn - 6.283) < .7 && len > 30 && L.length > 2) { id++; for (const o of L) { o.ring = id; CJ[o.a] = CJ[o.b] = -id; } } break; } turn += dirs(best)[0]; len += best.len; L.push(best); c = best; } }
}
const _h = {}, _i = {};
/* is there a gap on the circle? Both are moved along their own paths for the next three seconds */
/* a packed circle locks up, so only so many are let onto it at a time. R: ring -> [its length, how full it is now] */
const RING = {}; for (const e of EDGES) if (e.ring) (RING[-e.ring] = RING[-e.ring] || [0, 0])[0] += e.len;
const bulk = v => v.t.two ? .45 : v.t.W > 2 ? 3 : 1;
function ringGo(v, g) {
  const R = RING[g]; if (R[1] > .5 && R[1] + bulk(v) > R[0] / (v.jw > 8 ? 5 : 6.5)) { v.why = v.block; return false; }
  const m = v.jw > 7 ? .05 : .22; for (const o of v.nb) { if (o.on === false || o.t && !(o.e.ring === -g || o.jn === g)) continue; if (!o.t && !o.me) continue; const sp = o.t ? Math.max(o.sp, o.lim > 1.5 ? 2.4 : 0) : o.sp, lead = v.hl + (v.jw > 7 ? .2 : .8); if ((o.x - v.x) * v.fx + (o.z - v.z) * v.fz < -v.hl - 6 && sp < 6) continue;
    for (let t = 0; t < 3.1; t += .42) { pathAt(v, Math.max(v.sp, 1) * t + 1.1 * t * t, v.dt, _h); if (o.t) pathAt(o, sp * t, o.dt, _i); else { _i.X = o.x + o.fx * sp * t; _i.Z = o.z + o.fz * sp * t; _i.dx = o.fx; _i.dz = o.fz; } _p.x = _i.X; _p.z = _i.Z; _p.fx = _i.dx; _p.fz = _i.dz; _p.hl = o.hl; _p.hw = o.hw; if (pen(_h.X, _h.Z, _h.dx, _h.dz, lead, v.hw + m, _p) > 0) { v.why = o; return false; } } }
  R[1] += bulk(v); v.jn = g; v.past = 0; v.je = v.e; return true;
}
/* choose the streets ahead, as far as the first one beyond the next group of junctions */
function plan(v) { let e = v.e, d = v.d; v.q.length = 0; const g = CJ[d > 0 ? e.b : e.a]; for (let i = 0; i < (g < 0 ? 14 : 7); i++) { const n = nextEdge(e, d, v.t.W > 2, false, i > 3) || [e, -d], was = i ? v.q[i - 1][2] : v.off; v.q.push([n[0], n[1], n[0].w !== e.w || n[0].ow !== e.ow ? laneOf(v, n[0]) : was]); if (n[0] === e || !g || n[0].len >= 24 && !n[0].ring || CJ[n[1] > 0 ? n[0].b : n[0].a] !== g) break; e = n[0]; d = n[1]; }
  /* on a roundabout: whoever leaves soon keeps to the outside, whoever goes on moves to the inside, so nobody has to cut across */
  if (g < 0) { let to = 0, f = null; const j = rnd(0, 1.2); for (let i = v.q.length; i--;) { const q = v.q[i], n = q[0]; if (!n.ring) { to = 0; f = null; continue; } const [l, h] = band(n), a = l + v.hw + .3, b = h - v.hw - .3; f = clamp(f === null ? b - j : f - n.len * (.12 + v.sd * .1), Math.min(a, b), b); q[2] = f; to += n.len; } }
  v.jw = 0; v.jt = 0; v.way = null; }
/* pick a side offset that gets past what is in the way. back: how far it would reverse first. Returns null if there is no room */
function wayRound(v, back, own) {
  const [l, h] = band(v.e), lo = (own && !v.e.ow ? 0 : l) + v.hw + (own ? .1 : 0) - v.off, hi = h - v.hw + .5 - v.off, b = v.block, reach = b ? Math.max(3, (b.x - v.x) * v.fx + (b.z - v.z) * v.fz) + b.hl + v.hl + 2.5 : 10; let best = null, bc = 1e9;
  for (let f = lo; f <= hi + .01; f += .45) { const c = Math.abs(f - v.push) + (f + v.off < 0 && !v.e.ow ? 1.6 : 0) + Math.abs(f) * (own ? 0 : .3); if (c >= bc) continue; if (clearWay(v, f, reach, back)) { bc = c; best = f; } } return best;
}
/* walls and poles near a vehicle, looked up once every few metres */
let _cs = 0; function wallAt(v, x, z, r) { if (Math.abs(x - v.x) + Math.abs(z - v.z) > 24) return solidAt(x, z, r); if (!v.so || Math.abs(v.sx - v.x) + Math.abs(v.sz - v.z) > 10 || !(v.sn > _cs)) { v.sn = _cs + 400; solidsBy(v, 36); } return solidBy(v, x, z, r); }
/* room to back up? */
function rearClear(v, d) { for (let q = 1; q <= d; q += 1) { pathAt(v, -q, v.push, _g); for (const o of v.nb) if (pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl + .1, v.hw + .05, o) > 0 && (o.x - v.x) * v.fx + (o.z - v.z) * v.fz < 0) return o; } return null; }
function clearWay(v, to, reach, back = 0) {
  const k = v.e.w / 2 - v.hw - 1.8; for (let ds = 1.2; ds < reach + back; ds += 1.4) { pathAt(v, ds - back, to, _g); if (back && ds < back) continue; const t = ds / 3; for (const o of v.nb) { const m = o.sp > .5 ? t : 0; _p.x = o.x + o.fx * o.sp * m; _p.z = o.z + o.fz * o.sp * m; _p.fx = o.fx; _p.fz = o.fz; _p.hl = o.hl; _p.hw = o.hw; if (pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl, v.hw + (v.t.two ? .1 : .16), _p) > 0) return false; } if (Math.abs(v.off + to) > k && wallAt(v, _g.X, _g.Z, v.hw)) return false; } return true;
}
/* junctions: go when nobody holds a crossing path and there is room on the far side. Someone who has waited long goes before the stream */
const HOLD = new Map(), side = (e, d, s, f) => { along(e, d > 0 ? s : e.len - s, _p); return [_p.x + _p.dz * d * f, _p.z - _p.dx * d * f]; };
function wayOf(v, r) { const R = [], left = v.e.len - v.s, n = v.q.length - 1, [e, d] = v.q[n]; v.rx = boxR(d > 0 ? e.a : e.b, e) + v.hl; let to = left + Math.min(e.len, v.rx + 1); for (let i = 0; i < n; i++) to += v.q[i][0].len; for (let u = left - r; u < to; u += 1.5) { pathAt(v, u, v.dt, _g); R.push(_g.X, _g.Z, _g.dx, _g.dz); } return R; }
/* do two paths meet? soon: the other one is already moving, so it is enough that it clears the spot, or enters it, well before v gets there */
function crossing(A, h, B, m, from, soon) {
  let i0 = -1, j0 = 1e9, j1 = 0, c = 1; m *= m; for (let i = 0; i < A.length; i += 4) for (let j = from; j < B.length; j += 4) { const x = A[i] - B[j], z = A[i + 1] - B[j + 1]; if (x * x + z * z > m) continue; if (i0 < 0) i0 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; c = Math.min(c, A[i + 2] * B[j + 2] + A[i + 3] * B[j + 3]); }
  if (i0 < 0) return false; if (!soon || h.sp < 1) return true; return c > .5 ? i0 < j0 - from + 8 : i0 / 4 < (j1 - from + 4) / h.sp;
}
/* where the tail of a holder has got to on its path */
function tailOf(h) { const B = h.hway, x = h.x - h.fx * h.hl, z = h.z - h.fz * h.hl; let b = 1e9, k = h.tk; for (let j = h.tk; j < Math.min(B.length, h.tk + 40); j += 4) { const d = Math.hypot(B[j] - x, B[j + 1] - z); if (d < b) { b = d; k = j; } } return h.tk = k; }
/* how far back can it reverse? Into the street it came from, too */
const backTo = v => v.pe ? -Math.min(8, v.pe[0].len - 1) : 0;
/* is v waiting for someone who, in the end, is waiting for v? */
const waitsFor = v => v.jq ? v.why : v.lim < .3 && v.block ? v.block : v.gt > 0 ? v.gb : v.block;
function inKnot(v) { let o = waitsFor(v); for (let i = 0; i < 7 && o && o.t; i++) { if (o.rev > 0 || o.halt > 0) return false; if (o === v) return true; o = waitsFor(o); } return false; }
let simT = 0;
function mayGo(v, g, r) {
  let H = HOLD.get(g); if (!H) HOLD.set(g, H = { L: [], w: null }); if (H.w && (!H.w.on || H.w.jg !== g || H.w.jn)) H.w = null; if (!v.way) v.way = wayOf(v, r); const [e, d, f] = v.q[v.q.length - 1]; let more = 0;
  for (let i = H.L.length; i--;) { const h = H.L[i]; if (!h.on || h.jn !== g) { H.L.splice(i, 1); continue; } if (h === v || h.sp < .5 && h.block === v) continue; /* never wait for someone who waits for you */ const same = h.je === v.e; if (h.jx === e) more += h.hl * 2 + 1; if (same && Math.hypot(h.hway[0] - v.way[0], h.hway[1] - v.way[1]) < (h.hw + v.hw) * .7) { if (h.stuck > .8) { v.why = h; return false; } continue; } if (crossing(v.way, h, h.hway, (h.hw + v.hw) * (same ? .8 : 1) + (same ? 0 : .3) + ((v.hl > 3 ? .5 : 0) + (h.hl > 3 ? .5 : 0)) * (same ? .6 : 1), tailOf(h), true)) { v.why = h; return false; } }
  /* turns: when a queue has got its go, everyone in it follows for a few seconds before the cross traffic cuts in again */
  const G = H.g; if (G) { if (G.e === v.e) G.seen = simT; if (simT > G.to || simT - G.seen > 1.1) H.g = null; else if (G.e !== v.e && G.e !== e && crossing(v.way, G.h, G.way, G.h.hw + v.hw, 0, false)) { v.why = G.h; return false; } }
  if (H.w && H.w !== v && H.w.jw > 5 && H.w.way && H.w.jw > v.jw && crossing(v.way, H.w, H.w.way, H.w.hw + v.hw, 0, false)) { v.why = H.w; return false; } if (!H.w || v.jw > H.w.jw) H.w = v;
  const s = Math.min(e.len, v.rx + more), z = side(e, d, s, f), fx = _p.dx * d, fz = _p.dz * d; for (const o of v.nb) if (o.t && o.on && Math.abs(o.sp) < .8 && pen(z[0], z[1], fx, fz, v.hl + .5, v.hw, o) > 0) { v.why = o; return false; }
  if (!H.g && v.jw > 2.5) H.g = { e: v.e, way: v.way, h: v, to: simT + rnd(6, 10), seen: simT };
  takeIt(v, g, r); if (H.w === v) H.w = null; return true;
}
/* its go: also for someone who already stands in the middle, who must get out of there first */
function takeIt(v, g, r) { let H = HOLD.get(g); if (!H) HOLD.set(g, H = { L: [], w: null }); if (!v.way) v.way = wayOf(v, r); v.jn = g; v.hway = v.way; v.past = 0; v.tk = 0; v.je = v.e; v.jx = v.q[v.q.length - 1][0]; H.L.push(v); }
function gapSeg(ax, az, bx, bz, cx, cz, dx, dz) {
  const p = (x, z, a, b, c, d) => { const u = c - a, w = d - b, t = clamp(((x - a) * u + (z - b) * w) / (u * u + w * w || 1), 0, 1); return Math.hypot(x - a - u * t, z - b - w * t); }, r = bx - ax, s = bz - az, q = dx - cx, w = dz - cz, k = r * w - s * q; if (Math.abs(k) > 1e-6) { const t = ((cx - ax) * w - (cz - az) * q) / k, u = ((cx - ax) * s - (cz - az) * r) / k; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0; }
  return Math.min(p(ax, az, cx, cz, dx, dz), p(bx, bz, cx, cz, dx, dz), p(cx, cz, ax, az, bx, bz), p(dx, dz, ax, az, bx, bz));
}
/* the player against vehicles: both take a knock and end up side by side, never inside each other */
function bumpCars(P, ox, oz, oyaw, odir) {
  me.hl = P.L / 2; me.hw = P.W / 2; const at = () => { me.x = P.x; me.z = P.z; me.fx = Math.sin(P.yaw); me.fz = Math.cos(P.yaw); }; at(); let hit = null, N = null, left = true;
  for (let i = 0; i < 4 && left; i++) { left = false; for (const c of cars) { if (!c.on || Math.abs(c.x - P.x) > 9 || Math.abs(c.z - P.z) > 9 || Math.abs(c.y - P.y) > 2 || !pen(me.x, me.z, me.fx, me.fz, me.hl, me.hw, c)) continue; const n = wayOut(me, c); hit = hit || c; N = N || n; P.x += n[0] * (n[2] + .01); P.z += n[1] * (n[2] + .01); at(); left = true; } }
  if (!hit) return; const vx = Math.sin(P.dir) * P.sp, vz = Math.cos(P.dir) * P.sp, rel = -((vx - hit.fx * hit.sp) * N[0] + (vz - hit.fz * hit.sp) * N[1]);
  if (left || P.y < 3 && inSolid(P.x, P.z, P.W / 2 - .05)) { P.x = ox; P.z = oz; P.yaw = oyaw; P.dir = odir; P.fx = Math.sin(oyaw); P.fz = Math.cos(oyaw); at(); }
  const into = Math.max(0, -(Math.sin(P.dir) * N[0] + Math.cos(P.dir) * N[1]) * Math.sign(P.sp || 1)), mp = P.kind === 'car' ? 9 : P.kind === 'auto' ? 5 : 2.5, mc = hit.t.two ? 2 : hit.t.W > 2 ? 60 : hit.t.k === 'auto' ? 4 : 9, k = mp / (mp + mc);
  if (into > 0) P.sp *= 1 - Math.min(.97, into * into * (1.15 - k * .45)); if (rel < .7) return; const q = Math.min(5, rel) * k * 1.3; hit.kx -= N[0] * q; hit.kz -= N[1] * q; hit.tl = clamp((N[0] * hit.fz - N[1] * hit.fx) * rel * k * .12, -.3, .3); hit.sp *= .3; hit.halt = Math.max(hit.halt, Math.min(2.5, rel * .4));
  if (rel > 1.4) { bump(rel); honks.push([hit.x, hit.z, hit.t.k === 'auto' ? 1 : hit.t.W > 2 ? 2 : 0]); }
}
let trafT = 0;
const _N = [];
function stepTraffic(dt, P) { _cs++; simT += dt;
  for (const k in KIND) for (const m of KIND[k].m) m.count = 0; if (KIND.bus.pane) KIND.bus.pane.count = 0; People.begin(); Glow.begin(); trafT++;
  me.x = P.x; me.z = P.z; me.y = P.y; me.fx = P.fx; me.fz = P.fz; me.sp = P.sp; me.hl = P.L / 2; me.hw = P.W / 2; const A = []; if (dt) Crowd.tick(dt, P);
  for (const g in RING) RING[g][1] = 0; for (const v of cars) if (v.on) { A.push(v); if (v.jn < 0) RING[v.jn][1] += bulk(v); }
  /* who is close to whom */
  if (trafT % 4 === 0 || !dt) for (const a of A) a.nb.length = 0; if (trafT % 4 === 0 || !dt) for (let i = 0; i < A.length; i++) { const a = A[i]; for (let j = i + 1; j < A.length; j++) { const b = A[j], dx = a.x - b.x, dz = a.z - b.z; if (dx > 32 || dx < -32 || dz > 32 || dz < -32 || a.y - b.y > 2.2 || b.y - a.y > 2.2) continue; a.nb.push(b); b.nb.push(a); } const dx = a.x - P.x, dz = a.z - P.z; if (dx < 40 && dx > -40 && dz < 40 && dz > -40 && Math.abs(a.y - P.y) < 2.2) a.nb.push(me); if (dx < 130 && dx > -130 && dz < 130 && dz > -130) for (const w of walkers) if (w.on && !w.sunk && Math.abs(w.x - a.x) < 14 && Math.abs(w.z - a.z) < 14 && Math.abs(w.y - a.y) < 1.5) a.nb.push(w); }
  for (let ai = 0; ai < A.length; ai++) {
    const v = A[ai], t = v.t, far = Math.hypot(v.x - P.x, v.z - P.z); if (far > 230 && (trafT + ai) % 8 === 0) { const f = (v.x - P.x) * P.fx + (v.z - P.z) * P.fz; if (far > (f < 0 ? 230 : 375) && !inView(v.x, v.z, v.y)) { v.on = false; continue; } if (far > 440) v.bye = 1; }
    if (v.bye) { if ((v.sc -= dt) <= 0) { v.on = false; continue; } } else if (v.sc < 1) v.sc = Math.min(1, v.sc + dt * .8);
    let want = CS[v.e.c] * v.cr; if (v.zip > 0) { v.zip -= dt; if ((v.x - P.x) * P.fx + (v.z - P.z) * P.fz > v.zf || far > 150) v.zip = 0; else want = Math.min(Math.max(want, P.sp * 1.15 + 3), CS[v.e.c] * 1.5); } if (P.sp > 5 && v.e.c < 3 && far < 330 && !(v.zip > 0)) { /* company: on your street the traffic closes up around you instead of thinning out */ const dx = v.x - P.x, dz = v.z - P.z, f = dx * P.fx + dz * P.fz; if (v.fx * P.fx + v.fz * P.fz > .8 && Math.abs(dx * P.fz - dz * P.fx) < 14 + Math.abs(f) * .1) { const C = CS[v.e.c], at = v.sd * 115 - 25; /* each has its own place it drifts to, most of them ahead of you */ if (f > 130) want *= .68; else if (v.who % 5) want = clamp(P.sp + (at - f) * .11, C * .5, C * (v.t.W > 2 ? 1.2 : 1.5)); } }
    if (v.hurry > 0) { v.hurry -= dt; want *= 1.35; if (!v.e.ow && v.ask <= 0) { v.ask = .8; const f = band(v.e)[1] - v.hw - v.off; if (f > v.dt && clearWay(v, f, 12)) v.dt = f; } }
    const left = v.e.len - v.s; if (!v.q.length && left < 34) { plan(v); v.rj = boxR(v.d > 0 ? v.e.b : v.e.a, v.e); } const nx = v.q[0]; if (nx && left < 12) { along(nx[0], nx[1] > 0 ? 0 : nx[0].len, _q); const c = (_q.dx * v.fx + _q.dz * v.fz) * nx[1]; if (c < .8) want = Math.min(want, 3.2 + 4 * Math.max(0, c)); }
    const want0 = want; /* look along the path */
    if ((trafT + ai) % (far < 70 ? 2 : far < 160 ? 4 : 6) === 0 || v.lim === undefined) { v.block = null; let lim = 99; const reach = 2.5 + v.sp * 1.5, N = _N; N.length = 0; for (const o of v.nb) { const r = reach + v.hl + o.hl + 1.5, dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz < r * r && dx * v.fx + dz * v.fz > -v.hl - o.hl - 1) N.push(o); } if (N.length) for (let ds = .7; ds < reach && lim > 98; ds += 1.3) { pathAt(v, ds, v.dt, _g); for (const o of N) { const p = pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl, v.hw + (o.me ? .2 : .08), o); if (p <= 0) continue; const dir = o.fx * _g.dx + o.fz * _g.dz; if (o.t && o.block === v && v.sd > o.sd && v.stuck > 1) continue; if (!o.me && (o.x - v.x) * v.fx + (o.z - v.z) * v.fz < (dir > .5 ? o.hl - v.hl + (v.sd > o.sd ? .2 : -.2) : ds < 2.5 ? 0 : -9)) continue; const os = dir > .3 ? Math.max(0, o.sp * dir) : 0, s = Math.max(0, (ds - .7 - (o.me ? t.two ? 1.3 : me.sp < 1 ? 2.6 : 1.2 : t.two ? .35 : .6)) * .85) + os * .92; if (s < lim) { lim = s; v.block = o; } } } v.lim = lim; }
    let lim = v.lim; const g = CJ[v.d > 0 ? v.e.b : v.e.a]; v.jq = 0;
    if (nx && g && v.jn !== g && !(g < 0 && v.e.ring)) { const stop = left - v.rj - v.hl - 1.6; if (stop < 1.5 + v.sp * 1.1) { if (g > 0 && (stop < -1.4 && v.jw > 6 || v.e.len < 24 && CJ[v.e.a] === CJ[v.e.b])) takeIt(v, g, v.rj); else { v.jg = g; if ((v.jt -= dt) > 0 || !(g < 0 ? ringGo(v, g) : mayGo(v, g, v.rj))) { if (v.jt <= 0) v.jt = .2; v.jw += dt; v.jq = 1; lim = Math.min(lim, Math.max(0, stop * .85)); if (v.jw > 14) { const w = v.jw; plan(v); v.jw = w - 8; } } else v.jt = 0; } } }
    /* an auto at the kerb: glide in, wait for a fare, pull out when there is a gap */
    if (v.kb) { v.stuck = 0; if (v.kb === 1) { const o = Math.abs(v.dt - v.push); want = Math.min(want, o < .15 || left < v.rj + 12 ? 0 : 2 + o * 2.5); if (v.sp < .15) { v.kb = 2; v.park = rnd(5, 16); v.off += v.push; v.push = v.dt = 0; } } else { want = 0; if ((v.park -= dt) <= 0) { let ok = true; for (const o of v.nb) { const x = o.x - v.x, z = o.z - v.z, f = x * v.fx + z * v.fz, q = o.sp * (o.fx * v.fx + o.fz * v.fz); if (f < 5 && f > -5 - q * 2 && q > .5 && Math.abs(x * v.fz - z * v.fx) < v.hw + o.hw + 1.4) ok = false; } if (ok || v.park < -7) { v.kb = v.park = 0; v.rove = 6; v.dt = laneOf(v, v.e) - v.off; } } } }
    if (v.halt > 0) { v.halt -= dt; lim = 0; } if (v.block && v.block.who !== undefined && !v.block.t) v.block.flee = .6; want = Math.min(want, lim); if (v.rev > 0) { v.rev -= dt; want = -1.7; if (v.rev <= 0 && v.wait) { v.halt = v.wait; v.wait = 0; } }
    v.sp += clamp(want - v.sp, -14 * dt, 4.5 * dt); if (Math.abs(v.sp) < .4 && lim < 1) v.stuck += dt; else v.stuck = Math.max(0, v.stuck - dt * 1.5); if (v.gt > 0) v.gt -= dt; const B = v.gt > 0 ? v.gb : v.block, still = B && Math.abs(B.sp) < .6;
    if (B === me && v.stuck > 1.2 && Math.random() < dt * .7 || Math.random() < dt * .012) honks.push([v.x, v.z, t.W > 2 ? 2 : t.k === 'auto' ? 1 : 0]);
    /* go round it, back off, or be gone if nobody is looking */
    if (v.rove > 0) v.rove -= dt; if (v.kb) v.ask = 1; else if (v.ask <= 0 && far < 260 && !v.jq && v.rev <= 0 && !(v.halt > 0) && (v.sp > .4 || v.stuck > .3)) {
      const slow = B && v.lim < want0 * .8 && B.sp * (B.fx * v.fx + B.fz * v.fz) < want0 * .7 && B.fx * v.fx + B.fz * v.fz > .3; let q = 0;
      /* the player is slow or parked up ahead: change sides early, while there is room to */
      if (!slow && far > 6 && far < 38 && me.sp < want0 * .6 && v.nb.includes(me)) { const x = me.x - v.x, z = me.z - v.z, f = x * v.fx + z * v.fz; if (f > 6 && me.fx * v.fx + me.fz * v.fz > -.3 && left > f * .6) { pathAt(v, f, v.dt, _g); if (Math.abs((me.x - _g.X) * _g.dz - (me.z - _g.Z) * _g.dx) < v.hw + me.hw + .35) { const b = v.block; v.block = me; const w = wayRound(v, 0, !v.e.ow && !t.two); v.block = b; if (w !== null) { v.dt = w; q = 1; v.ask = .5; } } else if (Math.abs(v.dt - v.push) > .05) q = 1; } }
      /* squeeze past whoever is slower: two-wheelers between and beside cars, the rest only where there is a second lane */
      if (slow && (t.two || v.e.ow && t.W < 2 && v.e.w > 6)) { const f = wayRound(v, 0, true); if (f !== null && Math.abs(f - v.push) > .2) { v.dt = f; v.ask = q = .55; } }
      /* no lanes: where it is now becomes its place, and now and then it wanders over */
      if (!q && v.s > 9 && left > 12 && Math.abs(v.dt - v.push) < .06 && v.push && (v.e.ow || v.off + v.push > v.hw)) { const o = v.off; v.off += v.push; v.push = v.dt = 0; for (const n of v.q) if (n[2] === o) n[2] = v.off; }
      if (!q && !B && !(v.rove > 0) && v.sp > 2 && !v.dt && left > 25) { v.rove = rnd(3, 9); const f = clamp(laneOf(v, v.e) - v.off, -1.5, 1.5); if (clearWay(v, f, 9 + v.sp)) v.dt = f;
        if (t.k === 'auto' && v.e.c < 4 && far < 200 && left > v.rj + 26 && Math.random() < .4) { const k = band(v.e)[1] - v.hw + .1 - v.off; if (clearWay(v, k, 16)) { v.dt = k; v.kb = 1; } } }
    }
    v.ask -= dt; if (v.shuf > 0) v.shuf -= dt; if (v.back > 0) v.back -= dt; if (v.ask <= 0) {
      v.ask = rnd(.6, 1.1); if (far < 220 && v.sp > .5 && !v.kb) { /* a pole or a wall in the outer lane: ease inwards */ const lat = v.off + v.dt; if (Math.abs(lat) > v.e.w / 2 - v.hw - 1.9 && Math.abs(lat) > .5) for (const u of [3, 6, 9, 12, 16, 20]) { pathAt(v, u, v.dt, _g); const q = v.hl - v.hw; if (wallAt(v, _g.X, _g.Z, v.hw + .15) || wallAt(v, _g.X + _g.dx * q, _g.Z + _g.dz * q, v.hw + .15)) { const m = Math.sign(lat) * .7; if (Math.abs(v.s - v.e.len / 2) < v.e.len / 2 - 9) { v.off -= m; v.push += m; for (const n of v.q) if (Math.abs(n[2] - v.off - m) < .01) n[2] = v.off; } else v.dt -= m; if (!v.e.ow) v.off = Math.max(v.off, v.hw + .1); break; } } }
      if (far < 220 && v.e.c < 2 && v.sp > .5 && !v.kb && v.e.ow && v.s > 4 && v.s < v.e.len - 30) { /* and something solid standing in the road itself: pick the side that is clear */ const hit = f => { for (let u = 6; u < 27; u += 2.5) { pathAt(v, u, v.push, _g); if (wallAt(v, _g.X + _g.dz * f, _g.Z - _g.dx * f, v.hw + .1)) return true; } return false; }; if (hit(0)) { const [l, h] = band(v.e), at = v.off + v.push; let b = 0; for (let k = .8; k < 7 && !b; k += .8) for (const f of [k, -k]) if (!b && at + f > l + v.hw && at + f < h - v.hw && !hit(f)) b = f; if (b) { v.off += b; v.push -= b; v.dt = 0; for (const n of v.q) n[2] = clamp(n[2] + b, -n[0].w / 2 + v.hw + .3, n[0].w / 2 - v.hw - .3); } } }
      if (v.back > 0 && v.rev <= 0 && v.s > backTo(v) + 4) { const r = rearClear(v, 2.5); if (!r) { v.rev = rnd(1.8, 2.6); v.wait = 3; v.back = 0; } else if (r.t) r.back = 2; } const on = B && B.fx * v.fx + B.fz * v.fz < -.3;
      if (v.stuck > (on ? .6 : 1.3) && still && (!v.jq || v.gt > 0) && v.rev <= 0) { let f = wayRound(v, 0); if (f !== null) v.dt = f; else { const can = v.s > backTo(v) + 4, rear = can ? rearClear(v, 3) : null, room = can && !rear, knot = v.stuck > 2 && inKnot(v); if (room && (f = wayRound(v, 3)) !== null) { v.dt = f; v.rev = 1.7; } else if (room && v.stuck > (on || knot ? 2.5 : B.block === v ? 2 + v.sd * 4 : 9 + v.sd * 5)) { v.rev = rnd(1.2, 2.6); v.wait = 2.5; v.stuck = 1; } else if (rear && rear.t && v.stuck > (knot ? 3 : 5) && rear.rev <= 0 && Math.abs(rear.sp) < .5) rear.back = 2; if (f === null && knot && t.two && v.stuck > 3 && B.t) { const a = (B.x - v.x) * v.fz - (B.z - v.z) * v.fx > 0 ? -1 : 1, [l, h] = band(v.e); v.shuf = 1.6; v.dt = clamp(v.push + a * .7, l - .5 - v.off, h + .5 - v.off); } if (f === null && on) { const w = band(v.e)[1] - v.hw + .45 - v.off; if (w > v.dt && clearWay(v, w, 3)) v.dt = w; } } }
      else if (v.dt && v.stuck < .5 && !(v.hurry > 0) && (!B || !still) && clearWay(v, 0, 9 + v.sp)) v.dt = 0;
      if (v.stuck > (far > 130 ? 2.5 : far > 60 ? 4 : far > 22 ? 7 : 1e9) && !inView(v.x, v.z, v.y)) { v.on = false; continue; }
    }
    const oldS = v.s, stepF = Math.abs(v.sp) * dt * .5 + (v.shuf > 0 ? dt * .5 : 0), op = v.push; v.push += clamp(v.dt - v.push, -stepF, stepF); v.s = Math.max(backTo(v), v.s + v.sp * dt); const ope = v.pe, oe = v.e, od = v.d, oo = v.off, orj = v.rj, op0 = v.past; let took = null;
    const back = nx && nx[0] === v.e ? Math.min(v.hl + 1.6, v.e.len * .4) : 0; if (v.s >= v.e.len - back) { if (!nx) plan(v); const n = took = v.q.shift(); if (n[0] === v.e && v.e.ow && !inView(v.x, v.z, v.y)) { v.on = false; continue; } v.s = n[0] === v.e ? v.e.len - v.s : v.s - v.e.len; v.past = v.e === n[0] || !v.q.length ? 1 : 0; v.pe = n[0] === v.e ? null : [v.e, v.d, v.off]; v.e = n[0]; v.d = n[1]; v.off = n[2]; if (v.q.length === 0) v.rj = boxR(v.d > 0 ? v.e.a : v.e.b, v.e); if (v.s > v.e.len) v.s = v.e.len * .5; const [l, h] = band(v.e), a = Math.min(0, l + v.hw - .3 - v.off), b = Math.max(0, h - v.hw + .3 - v.off); v.push = clamp(v.push, a, b); v.dt = clamp(v.dt, a, b); }
    else if (v.jn && v.past && v.s > (v.rj || 0) + v.hl) v.jn = 0;
    poseOn(v, _o); const k = 1 - Math.exp(-dt * (3.2 + v.sp * .25)); const ox = v.x, oz = v.z, oy = v.yaw; const tx = _o.X + _o.dx * v.sp * .28, tz = _o.Z + _o.dz * v.sp * .28; v.x = lerp(v.x, tx, k) + v.kx * dt; v.z = lerp(v.z, tz, k) + v.kz * dt; if (v.kx || v.kz) { const q = Math.exp(-dt * 4); v.kx *= q; v.kz *= q; if (Math.abs(v.kx) + Math.abs(v.kz) < .05) v.kx = v.kz = 0; } v.y = lerp(v.y, _o.y, Math.min(1, dt * 8));
    const mx = v.x - ox, mz = v.z - oz, go = mx * _o.dx + mz * _o.dz, ty = v.sp < 0 || v.halt > 0 ? v.yaw : go > .015 ? Math.atan2(mx * .6 + _o.dx * .04, mz * .6 + _o.dz * .04) : go < -.005 || v.fx * _o.dx + v.fz * _o.dz < .7 ? Math.atan2(_o.dx, _o.dz) : v.yaw; let dy = ty - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const lean = clamp(dy * 2.5, -.4, .4); v.yaw += dy * Math.min(1, dt * 7); let fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    /* the last word: no step that ends inside someone. In a long knot vehicles may brush past each other */
    { let bad = null; const cl = v.cl; let nc = 0; for (const o of v.nb) { const X = o.x - v.x, Z = o.z - v.z, R = v.hl + o.hl + 2.6; if (X * X + Z * Z < R * R) cl[nc++] = o; } cl.length = nc; for (const o of cl) { const g = o.me ? .12 : v.stuck > 8 ? -.02 : .01, p = pen(v.x, v.z, fx, fz, v.hl + g, v.hw + g, o); if (p > 0 && p > pen(ox, oz, v.fx, v.fz, v.hl + g, v.hw + g, o) + 1e-4) { bad = o; break; } }
      /* no room for that: creep straight on, slide along it, or only turn, whichever is free */
      if (bad && !(v.halt > 0)) { const b0 = bad;
        const free = (x, z, y) => { const a = Math.sin(y), b = Math.cos(y); for (const o of cl) { const g = o.me ? .12 : .01, p = pen(x, z, a, b, v.hl + g, v.hw + g, o); if (p > 0 && p > pen(ox, oz, v.fx, v.fz, v.hl + g, v.hw + g, o) + 1e-4) return false; } v.x = x; v.z = z; v.yaw = y; fx = a; fz = b; bad = null; return true; };
        const q = Math.min(Math.abs(v.sp), 1.5) * dt * Math.sign(v.sp), ny = v.yaw, X = v.x - ox, Z = v.z - oz, c = Math.hypot(X, Z) > .05 ? .05 / Math.hypot(X, Z) : 1; const n = wayOut(v, bad), k = Math.min(0, X * n[0] + Z * n[1]);
        if (v.sp > 0 && v.fx * _o.dx + v.fz * _o.dz > .6 && Math.abs((ox - _o.X) * _o.dz - (oz - _o.Z) * _o.dx) < 2 && (ox - _o.X) * _o.dx + (oz - _o.Z) * _o.dz < 1.5 && free(ox + v.fx * q, oz + v.fz * q, oy) || free(ox + (X - n[0] * k) * c, oz + (Z - n[1] * k) * c, oy) || free(ox, oz, ny)) { const real = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, .001); v.sp = clamp(v.sp, -1.5, 1.5); if (real < .25) { /* only turning: that is standing still */ v.sp = 0; v.stuck += dt * 1.5; v.gb = b0; v.gt = 1.5; if (!v.block) v.block = b0; } if (Math.hypot(v.x - _o.X, v.z - _o.Z) > 1.2 && !took) v.s = oldS; }
      }
      if (bad) { v.x = ox; v.z = oz; v.yaw = oy; fx = v.fx; fz = v.fz; v.s = oldS; if (took) { v.q.unshift(took); v.past = op0; v.rj = orj; v.pe = ope; } v.e = oe; v.d = od; v.off = oo; v.push = op; v.sp = 0; v.rev = 0; v.kx = v.kz = 0; v.stuck += dt * 1.5; dy = 0; v.gb = bad; v.gt = 1.5; if (!v.block) v.block = bad; } }
    v.fx = fx; v.fz = fz; v.tl *= Math.exp(-dt * 5);
    if (far < 16) { let hid = 0; for (let q = 0; q < (view === 0 && mode === 'ride' ? 4 : 1); q++) { const cx = lerp(cam.position.x, P.x, q * .24) - v.x, cz = lerp(cam.position.z, P.z, q * .24) - v.z, g = q ? 0 : view === 0 ? .6 : .3; if (cam.position.y < v.y + (q && t.W < 2 ? 0 : t.W < 2 ? 2.4 : 3.8) && Math.abs(cx * v.fx + cz * v.fz) < t.L / 2 + g && Math.abs(cx * v.fz - cz * v.fx) < t.W / 2 + g) hid = 1; } if (hid) continue; } /* never look out from inside someone else, or have a lorry between the camera and the rider */
    const m = t.m[far < LODV[tier][0] ? 0 : far < LODV[tier][1] ? 1 : 2], i = m.count++, I = m.aI, st = clamp(dy * 1.6, -.55, .55); v.roll = (v.roll + v.sp / t.r * dt) % 6.28318; v.st = lerp(v.st, st, Math.min(1, dt * 6)); v.br = lerp(v.br, want < v.sp - .5 || v.sp < .3 ? 1 : 0, Math.min(1, dt * 8)); _E.set(-Math.atan(_o.sl), v.yaw, (t.two ? -lean : 0) + v.tl); m.setMatrixAt(i, _M.compose(_P.set(v.x, v.y, v.z), _Q.setFromEuler(_E), _S.setScalar(v.sc))); m.setColorAt(i, v.col); I.setXYZW(i, v.roll, v.st, v.br, v.sd); if (t.pane && m !== t.m[2]) t.pane.setMatrixAt(t.pane.count++, _M);
    if (far < 170) People.ride(v, _M, far); if (far < 260) Glow.car(v, t, far);
  }
  for (const k in KIND) for (const m of KIND[k].m) if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.aI.needsUpdate = true; { const q = KIND.bus.pane; if (q && q.count) { q.instanceMatrix.needsUpdate = true; q.material.uniforms.uR.value = LODV[tier][1]; } } Glow.end();
}
/* ---------- walkers keep out of walls, poles, vehicles and the player's way ---------- */
const CROSS = new Map(); /* how far from each end of a street the crossing street begins */
function endPad(e) { let c = CROSS.get(e.i); if (!c) { c = [e.a, e.b].map(n => Math.min(e.len * .4, NODES[n].length > 1 ? boxR(n, e) + 1.2 : 1)); CROSS.set(e.i, c); } return c; }
/* the spot beside the street, o metres out from the middle */
/* A segment normal changes abruptly at a vertex. Follow the street's chord
   across the bend so the pavement stays continuous even on wide roads. */
const walkBack = {}, walkAhead = {};
function besideAt(p, s, o) {
  const e = p.e;
  along(e, s, _g);
  if (e.n > 2) {
    const reach = clamp(Math.abs(o), 2, 7);
    along(e, s - reach, walkBack);
    along(e, s + reach, walkAhead);
    const dx = walkAhead.x - walkBack.x, dz = walkAhead.z - walkBack.z;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len > .01) { _g.dx = dx / len; _g.dz = dz / len; }
  }
  _p.x = _g.x - _g.dz * o; _p.z = _g.z + _g.dx * o; _p.y = _g.y;
  return _p;
}
/* solids within reach of a walker, looked up now and then so each step only tests a handful */
/* solids of a map cell sorted into 16 m squares, made the first time someone asks and added to when the cell grows */
const _sq = new Map(); function squares(k) {
  const A = colliders.get(k); if (!A) return null; let q = _sq.get(k); if (!q || q.A !== A || q.n > A.length) { q = { A, n: 0, m: new Map() }; _sq.set(k, q); if (_sq.size > 80) _sq.delete(_sq.keys().next().value); }
  for (; q.n < A.length; q.n++) { const b = A[q.n]; for (let i = Math.floor(b.x0 / 16); i <= b.x1 / 16; i++) for (let j = Math.floor(b.z0 / 16); j <= b.z1 / 16; j++) { const h = i * 4096 + j, L = q.m.get(h); if (L) L.push(b); else q.m.set(h, [b]); } } return q.m;
}
function solidAt(x, z, r) { _tc.x = x; _tc.z = z; const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), i1 = Math.floor((x + r) / 16), j1 = Math.floor((z + r) / 16); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const M = squares((cx + a) + '_' + (cy + c)); if (M) for (let i = Math.floor((x - r) / 16); i <= i1; i++) for (let j = Math.floor((z - r) / 16); j <= j1; j++) { const Q = M.get(i * 4096 + j); if (Q) for (const b of Q) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.soft && !b.gone) { _tc.x = x; _tc.z = z; if (hitOne(b, _tc, r)) return true; } } } return false; }
function solidsBy(p, r = 7) { const x = p.x, z = p.z, L = p.sl = p.sl || []; L.length = 0; const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), i1 = Math.floor((x + r) / 16), j1 = Math.floor((z + r) / 16); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const M = squares((cx + a) + '_' + (cy + c)); if (M) for (let i = Math.floor((x - r) / 16); i <= i1; i++) for (let j = Math.floor((z - r) / 16); j <= j1; j++) { const Q = M.get(i * 4096 + j); if (Q) for (const b of Q) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.soft && !b.gone && !L.includes(b)) L.push(b); } } p.sx = x; p.sz = z; }
const _tc = {}; function solidBy(p, x, z, r) { _tc.x = x; _tc.z = z; for (const b of p.sl) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.gone && hitOne(b, _tc, r)) return true; return false; }
const walkFree = (x, z, br, p) => br || !(p ? solidBy(p, x, z, .32) : solidAt(x, z, .32)) && riverY(x, z) > -.1;
/* someone or something in the next step? returns the box */
function inWay(p, x, z, g) { if ((x - me.x) ** 2 + (z - me.z) ** 2 < 25 && Math.abs(p.y - me.y) < 1.8 && pen(x, z, 0, 1, g, g, me) > 0) return me; for (const c of p.nc) if (c.on && Math.abs(c.x - x) < c.hl + 1.2 && Math.abs(c.z - z) < c.hl + 1.2 && pen(x, z, 0, 1, g, g, c) > 0) return c; return null; }
function stepWalker(p, dt, P, t) {
  const px = p.x, pz = p.z, dP = Math.hypot(px - P.x, pz - P.z), br = p.e && p.e.bw; let go = 1; p.ask -= dt;
  if (p.ask <= 0) { p.ask = .3; p.nc = p.nc || []; p.nc.length = 0; if (Math.abs(p.sx - px) + Math.abs(p.sz - pz) > 4 || !(p.sk > t)) { p.sk = t + 9 + Math.random() * 3; solidsBy(p); } if (dP < 130) p.back = 0; if (dP < 60 && !p.st) for (const w of walkers) if (w !== p && w.on && w.e === p.e && w.d === p.d && !w.st) { const ax = w.x - px, az = w.z - pz; if (ax * ax + az * az < .72 && (w.who > p.who)) { p.back = 1; break; } } if (dP < 130) for (const c of cars) if (c.on && Math.abs(c.x - px) < 12 && Math.abs(c.z - pz) < 12 && Math.abs(c.y - p.y) < 1.6) p.nc.push(c); }
  /* a vehicle bearing down: hop aside, away from its line */
  let hx = 0, hz = 0; const flee = (q, sp, reach) => { const dx = px - q.x, dz = pz - q.z, s = sp < 0 ? -1 : 1, f = (dx * q.fx + dz * q.fz) * s, l = dx * q.fz - dz * q.fx; if (f > -q.hl && f < q.hl + reach && Math.abs(l) < q.hw + .55) { const k = l < 0 ? -1 : 1; hx += q.fz * k; hz -= q.fx * k; } };
  if (dP < 24 && Math.abs(p.y - P.y) < 1.8 && Math.abs(P.sp) > .3) flee(me, P.sp, .6 + Math.abs(P.sp) * 1.1); for (const c of p.nc) if (c.sp > .5) flee(c, c.sp, .3 + c.sp * .5);
  if (p.flee > 0) { p.flee -= dt; if (p.e && !p.tn) { p.d *= -1; p.tn = 3; } } if (p.tn > 0) p.tn -= dt; else p.tn = 0;
  if (hx || hz) { const l = Math.hypot(hx, hz) || 1, v = dt * 3.4; let x = px + hx / l * v, z = pz + hz / l * v; if (!walkFree(x + hx / l * .3, z + hz / l * .3, br, p) || br) { x = px; z = pz; } p.ox = (p.ox || 0) + x - px; p.oz = (p.oz || 0) + z - pz; go = .25; }
  else if (p.ox || p.oz) { const k = Math.hypot(p.ox, p.oz), q = Math.max(0, 1 - dt * .9 / Math.max(k, .01)); if (dP > 3.2 && !p.held) { p.ox *= q; p.oz *= q; if (k < .04) p.ox = p.oz = 0; } }
  if (p.back) go *= .45; /* two in the same spot: one falls behind */
  if (p.st) { if (hx || hz || p.flee > 0 || inWay(p, px, pz, .3)) { p.st = 0; p.lk = 0; } else go = 0; }
  let x, z;
  if (p.e) {
    const c = endPad(p.e); let s = p.s + p.d * p.ws * dt * go; if (s < c[0] && p.d < 0 || s > p.e.len - c[1] && p.d > 0) { p.d *= -1; s = clamp(p.s, 0, p.e.len); }
    /* look a step and a half ahead: slide past a pole or a house corner, or turn round */
    if ((p.lk -= dt * go) <= 0) { p.lk = .32; if (!br) { let ok = null; for (const f of [p.want, p.o, p.want - .5, p.want - 1, p.want + .6, p.want - 1.5, p.want + 1.2, p.want - 2]) { if (f < p.e.w / 2 - .7) continue; const a = besideAt(p, s + p.d * .55, p.side * f), u = !solidBy(p, a.x, a.z, .34); if (!u) continue; const b = besideAt(p, s + p.d * 1.3, p.side * f); if (!solidBy(p, b.x, b.z, .34)) { ok = f; break; } } if (ok === null) { p.d *= -1; if (++p.bad > 5) p.lost = 1; } else { p.to = ok; p.bad = Math.max(0, p.bad - .1); } } }
    const slide = clamp(p.to - p.o, -dt * 1.1, dt * 1.1); if (Math.abs(p.to - p.o) > .3 && !br) s = p.s + (s - p.s) * .45; const o = p.o + slide, a = besideAt(p, s, p.side * o); x = a.x + (p.ox || 0); z = a.z + (p.oz || 0); _o.y = a.y; _o.dx = _g.dx; _o.dz = _g.dz; p.ns = s; p.no = o; p.ny = Math.atan2(_g.dx * p.d, _g.dz * p.d);
  } else { x = px + Math.sin(p.yaw) * p.ws * dt * .7 * go; z = pz + Math.cos(p.yaw) * p.ws * dt * .7 * go; if (hx || hz) { x += p.ox || 0; z += p.oz || 0; } p.ox = p.oz = 0; if ((p.lk -= dt) <= 0) { p.lk = .4; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); if (areaAt(x + fx * 5, z + fz * 5) !== 2 || solidBy(p, x + fx, z + fz, .4)) { p.yaw += rnd(1.8, 4.4); if (++p.bad > 8) p.lost = 1; } else p.bad = 0; } p.ny = p.yaw; }
  /* never a step into a vehicle, the player or a wall. If one is already touching, get out by the short side */
  /* Very tight bends can still cover more pavement than road in a step. */
  if (p.e) {
    const dx = x - px, dz = z - pz, limit = (hx || hz ? 4.5 : 2.6) * dt;
    if (dx * dx + dz * dz > limit * limit) {
      const k = limit / Math.sqrt(dx * dx + dz * dz);
      x = px + dx * k; z = pz + dz * k;
      p.ns = lerp(p.s, p.ns, k); p.no = lerp(p.o, p.no, k);
    }
  }
  const hitB = inWay(p, x, z, .26); p.held = 0; if (hitB) { const b0 = inWay(p, px, pz, .24); if (b0) { const m = { x: px, z: pz, fx: 0, fz: 1, hl: .26, hw: .26 }, n = wayOut(m, b0); let ax = n[0], az = n[1], q = Math.min(n[2] + .01, dt * 6 + Math.abs(b0.sp) * dt * 1.3); if (!br && solidBy(p, px + ax * .3, pz + az * .3, .2)) { ax = -az; az = n[0]; if (solidBy(p, px + ax * .3, pz + az * .3, .2)) { ax = -ax; az = -az; } } p.x = px + ax * q; p.z = pz + az * q; p.ox = (p.ox || 0) + p.x - px; p.oz = (p.oz || 0) + p.z - pz; } p.held = 1; p.wt = (p.wt || 0) + dt; if (p.wt > 1.6 && !p.tn) { p.wt = 0; p.d *= -1; p.tn = 2; if (!p.e) p.yaw += 2.4; } p.sp = 0; }
  else { p.x = x; p.z = z; if (p.e) { p.s = p.ns; p.o = p.no; } p.wt = 0; p.sp = p.ws * go; }
  if (p.st) p.ny = p.st === 'talk' || !p.e ? p.ny : Math.atan2(_g.dz * p.side, -_g.dx * p.side) + p.tw; let dy = p.ny - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 7);
}
function placeWalker(p, P) {
  const a = rnd(6.283), r = p.init ? rnd(60, 125) : 8 + 117 * Math.random() ** 1.25, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, fresh = !p.init; p.init = 1; p.ox = p.oz = p.bad = p.wt = p.lost = p.tn = p.flee = p.lk = p.ask = 0; p.nc = []; p.dod = 0; p.ck = 0;
  if (Math.random() < .5 && areaAt(x, z) === 2) { if (solidAt(x, z, .5)) return; p.e = null; p.x = x; p.z = z; p.yaw = rnd(6.28); }
  else {
    const R = nearRoad(x, z, 0, 5, 0); if (!R || R.e.out || !(R.e.bw && R.e.bn !== 'Broken Bridge' || !elevated(R.e) && !R.e.br) || R.e.len <= 12 || R.e.bw && (Math.random() > .3 || walkers.reduce((n, w) => n + (w.on && w.e && w.e.bw ? 1 : 0), 0) >= 12)) return;
    const e = R.e, side = e.bw && e.c < 5 ? [0, 1].filter(i => !e.tw[i][R.k] && e.ext[i][R.k] > .9).map(i => i ? -1 : 1) : 0; if (side && !side.length) return; const c = endPad(e); if (e.len - c[0] - c[1] < 6) return; p.e = e; p.d = pick([1, -1]); p.side = side ? pick(side) : e.ow && e.c <= 2 ? -1 : pick([1, -1]); p.s = clamp(R.s, c[0], e.len - c[1]);
    const bx = e.bw && e.c < 5 ? Math.max(.5, e.ext[p.side > 0 ? 0 : 1][e.n >> 1]) : 0; p.want = e.bw && e.c > 4 ? e.w * .2 : e.w / 2 + (bx ? Math.min(bx - .45, .35 + p.who % 5 * .22) : (e.c < 3 ? 1 : .35)); p.o = p.to = p.want; let ok = false; for (const f of [p.want, p.want - .6, p.want + .7]) { const a = besideAt(p, p.s, p.side * f); if (walkFree(a.x, a.z, e.bw)) { p.o = p.to = f; p.x = a.x; p.z = a.z; ok = true; break; } } if (!ok) return; p.yaw = Math.atan2(_g.dx * p.d, _g.dz * p.d);
  }
  if (!fresh && inView(p.x, p.z) || inWay(p, p.x, p.z, .4) || cars.some(c => c.on && Math.abs(c.x - p.x) < 9 && Math.abs(c.z - p.z) < 9 && pen(p.x, p.z, 0, 1, .4, .4, c) > 0)) return; p.on = true; p.sk = 0;
}
for (let i = 0; i < 230; i++) walkers.push({ who: i, on: false, x: 0, z: 0, y: 0, sp: 0, ws: rnd(.95, 1.4), ph: Math.random(), hl: .26, hw: .26, fx: 0, fz: 1, nc: [], ask: 0, lk: 0 });
const birdM = new THREE.InstancedMesh((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.25, .6, .12, -.05, 0, 0, .25, -.6, .12, -.05, 0, 0, -.25], 3)); g.computeVertexNormals(); return g; })(), patch(new THREE.MeshBasicMaterial({ color: '#16161a', side: THREE.DoubleSide }), { key: 'bird', basic: true, frag: 'diffuseColor.rgb*=.5+uSky*2.;' }), 26); birdM.frustumCulled = false; scene.add(birdM);
/* the other half of a talking pair stands with its friend, and becomes an ordinary walker when the talk ends */
function stepTied(p, P, t) {
  const o = p.tie; if (!o.on || Math.hypot(o.x - P.x, o.z - P.z) > 130) { p.tie = null; p.on = false; return false; }
  if (o.st === 'talk' && !inWay(p, p.x, p.z, .3)) { const c = Math.sin(o.yaw), k = Math.cos(o.yaw); p.x = o.x + c * .92; p.z = o.z + k * .92; p.y = o.y; p.yaw = o.yaw + Math.PI + .12; p.fx = Math.sin(p.yaw); p.fz = Math.cos(p.yaw); p.on = true; p.st = 'talk'; p.sp = 0; return true; }
  o.st = p.st = 0; p.tie = null; p.e = o.e; p.d = -o.d; p.side = o.side; p.want = o.want; p.o = p.to = o.o; p.nc = []; p.lk = p.ask = p.tn = p.bad = p.lost = p.flee = p.wt = p.ck = 0; p.sk = 0; p.sx = 1e9;
  if (p.e) { p.s = clamp(o.s + o.d * .92, 0, p.e.len); const a = besideAt(p, p.s, p.side * p.o); p.ox = p.x - a.x; p.oz = p.z - a.z; } else p.ox = p.oz = 0; return true;
}
for (let i = 0; i < 26; i++) birds.push({ a: rnd(6.28), r: rnd(12, 60), h: rnd(16, 34), s: rnd(.15, .35), p: rnd(9) });
function stepLife(dt, P, t) {
  for (const p of walkers) {
    if (p.tie) { if (!stepTied(p, P, t)) continue; if (p.st) { if (!p.tie.sunk) People.show(p, t); continue; } }
    const far = p.on ? Math.hypot(p.x - P.x, p.z - P.z) : 999; if (far > 135 || p.lost && !inView(p.x, p.z)) { p.on = false; p.st = 0; p.wn = 0; if (walkers.indexOf(p) >= walkers.length * Q.folk) continue; const fresh = !p.init; placeWalker(p, P); if (!p.on) continue; People.mood(p); if (p.e && !p.e.bw) { const o = p.want + p.so, a = besideAt(p, p.s, p.side * o); if (p.st || walkFree(a.x, a.z, 0)) { p.want = p.o = p.to = o; p.x = a.x; p.z = a.z; } }
      if (!fresh && (inView(p.x, p.z) || p.st === 'talk' && inView(p.x + Math.sin(p.yaw) * .92, p.z + Math.cos(p.yaw) * .92))) { const q = walkers[walkers.indexOf(p) + 1]; if (q && q.tie === p) q.tie = null; p.on = false; p.st = 0; continue; } }
    stepWalker(p, dt, P, t);
    if (p.e && !(p.ck > t)) { p.ck = t + .4; p.sunk = !p.e.bw && decksAt(p.x, p.z).some(d => d.d < d.hw + .5 && d.h > .15 && d.h < 2.3); } if (p.e && p.sunk) continue; /* not inside a flyover ramp */
    p.y = lerp(p.y, p.e && p.e.bw ? _o.y + (p.e.c < 5 ? .15 : .03) : p.e && p.e.c < 3 ? groundH(p.x, p.z) : p.e && p.e.py || 0, Math.min(1, dt * 10)); p.fx = Math.sin(p.yaw); p.fz = Math.cos(p.yaw); People.show(p, t, dt);
  }
  if (typeof SEATED !== 'undefined') SEATED.draw(t); People.end(); for (const p of walkers) p.init = 1;
  const nt = timeName === 'Night'; birdM.visible = !nt; birds.forEach((b, i) => { b.a += b.s * dt; const f = Math.sin(t * 9 + b.p); _E.set(0, b.a + Math.PI / 2, .25); birdM.setMatrixAt(i, _M.compose(_P.set(P.x + 40 + Math.sin(b.a) * b.r, b.h + Math.sin(t + b.p), P.z - 40 + Math.cos(b.a) * b.r), _Q.setFromEuler(_E), _S.set(1, f * 2.4, 1))); }); birdM.instanceMatrix.needsUpdate = true;
}
/* MRTS train, up and down the raised line */
const train = (() => { const cs = []; for (let i = 0; i < 6; i++) { const m = new Maker(); m.box(2.9, 2.5, 19, 0, 2, 0, i % 5 ? '#cfc6ae' : '#c9a024'); for (let w = 0; w < 9; w++) m.box(2.94, .78, 1.25, 0, 2.35, -8 + w * 2, '#141b20', .5); m.box(2.95, .35, 19.02, 0, 1.2, 0, '#7a2030'); m.box(2.6, .3, 18.6, 0, 3.35, 0, '#b8b6ac'); m.box(2.3, .6, 17, 0, .5, 0, '#26262a'); const o = m.mesh(); scene.add(o); cs.push(o); } return { cs, s: 2500, d: 1, v: 15 }; })();
function stepTrain(dt) { train.s += train.d * train.v * dt; if (train.s > MRTS.len - 150) train.d = -1; if (train.s < 2300) train.d = 1; /* turns back before the level part, where roads cross the rails */ train.cs.forEach((c, i) => { along(MRTS, train.s - i * 19.8, _o); const o = 2.1; c.position.set(_o.x - _o.dz * o, _o.y, _o.z + _o.dx * o); c.rotation.y = Math.atan2(_o.dx, _o.dz); }); }

/* ---------- sound, all generated in the browser ---------- */
const Snd = {
  on: true, start() {
    if (this.c) { this.c.resume(); return; } try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.c; this.m = c.createGain(); this.m.gain.value = this.on ? .5 : 0; this.m.connect(c.destination); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; } this.nb = b;
    const noise = (f, q, type) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const F = c.createBiquadFilter(); F.type = type || 'lowpass'; F.frequency.value = f; F.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(this.m); s.start(); return { g, F }; };
    this.wind = noise(700, .5); this.rain = noise(5200, .3, 'highpass'); this.sea = noise(480, .4); this.city = noise(210, .8); this.skid = noise(1500, 5, 'bandpass');
    /* the engine: recordings made here of single bangs down an exhaust pipe, at three speeds, blended by the revs */
    this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.Q.value = .4; this.eg = c.createGain(); this.eg.gain.value = 0; this.ef.connect(this.eg); this.eg.connect(this.m); this.tyre = noise(420, .7, 'bandpass'); this.en = {};
    /* the three nearest vehicles are heard passing */
    this.near = [0, 1, 2].map(() => { const g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 1500; g.gain.value = 0; F.connect(g); if (p) { g.connect(p); p.connect(this.m); } else g.connect(this.m); return { g, p, F, car: null, src: null, a: 0 }; }); for (const k in this.ENG) this.loops(k);
  },
  /* pipe: the notes the pipe rings at [Hz, how fast it dies, how loud]. fire: bangs a second on each of the three loops */
  ENG: { bike: { pipe: [[84, 26, 1], [163, 34, .75], [292, 52, .5], [640, 105, .24], [1250, 190, .12]], fire: [13, 27, 54], air: .34, tick: .10 }, auto: { pipe: [[132, 34, .9], [308, 48, .8], [705, 90, .55], [1480, 150, .3]], fire: [16, 33, 62], air: .42, tick: .16 }, car: { pipe: [[88, 14, 1], [176, 22, .5], [330, 40, .22], [760, 110, .08]], fire: [28, 58, 110], air: .16, tick: .03 }, bus: { pipe: [[62, 13, 1], [118, 19, .8], [240, 32, .4], [820, 95, .2]], fire: [24, 42, 70], air: .3, tick: .22 } },
  loops(k) {
    this.lb = this.lb || {}; if (this.lb[k]) return this.lb[k]; const E = this.ENG[k], c = this.c, R = 24000; let sd = 7; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    /* one bang worked out in four versions, then laid down again and again with small differences */
    const M = Math.round(R * .16), W = [0, 1, 2, 3].map(() => { const w = new Float32Array(M); let lp = 0; for (let q = 0; q < M; q++) { const t = q / R; let v = 0; for (const [h, z, a] of E.pipe) v += a * Math.exp(-t * z) * Math.sin(6.28318 * h * t); lp += (rn() * 2 - 1 - lp) * .45; w[q] = (v + lp * E.air * (Math.exp(-t * 70) * 1.6 + Math.exp(-t * 16) * .25)) * (1 - Math.exp(-t * 900)); } return w; });
    return this.lb[k] = E.fire.map(f => { const n = Math.max(12, Math.round(f * .8)), N = Math.round(n / f * R), b = c.createBuffer(1, N, R), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t0 = Math.round((i + (rn() - .5) * .05) / f * R), amp = .84 + rn() * .32, w = W[rn() * 4 | 0]; for (let q = 0; q < M; q++) d[(t0 + q + N) % N] += w[q] * amp; const t1 = t0 + Math.round(R / f * .5); for (let q = 0; q < 160; q++) d[(t1 + q + N) % N] += (rn() * 2 - 1) * E.tick * Math.exp(-q / 34); }
      let e = 0, m = 0; for (let i = 0; i < N; i++) m += d[i] / N; for (let i = 0; i < N; i++) { d[i] -= m; e += d[i] * d[i] / N; } const k1 = .2 / Math.sqrt(e); for (let i = 0; i < N; i++) d[i] = Math.tanh(d[i] * k1 * 1.3) / 1.3; return { b, f }; });
  },
  voice(k) { if (!this.en[k]) this.en[k] = this.loops(k).map(({ b, f }) => { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.ef); s.start(0, Math.random() * b.duration); return { s, g, f }; }); return this.en[k]; },
  set(p, v, t = .08) { if (p) p.setTargetAtTime(v, this.c.currentTime, t); },
  tick(P, thr, sea) {
    if (!this.c) return; const K = P.kind, G = K === 'bike' ? [0, 6, 11, 17, 24, 40] : K === 'auto' ? [0, 4, 9, 20] : [0, 7, 14, 22, 31, 60], v = Math.abs(P.sp); let g = 0; while (g < G.length - 2 && v > G[g + 1]) g++; const r = clamp((v - G[g]) / (G[g + 1] - G[g]), 0, 1) * .65 + (g ? .35 : 0), f = K === 'bike' ? (v < 1.2 && !thr ? 12.5 : 17 + r * 45) : K === 'auto' ? (v < 1.2 && !thr ? 15 : 22 + r * 46) : v < 1.2 && !thr ? 26 : 34 + r * 90;
    /* a gear change: the pull goes for a moment */
    if (g !== this.g0) { if (this.g0 !== undefined && v > 2) this.cut = .16; this.g0 = g; } const now = this.c.currentTime, dt = Math.min(.1, now - (this.t0 || now)); this.t0 = now; this.cut = Math.max(0, (this.cut || 0) - dt); const pull = this.cut ? .25 : thr, k0 = K === 'car' ? 'car' : K;
    this.rv = lerp(this.rv || f, f + (v < 1.2 ? thr * 14 : 0), 1 - Math.exp(-dt * 9)); for (const k in this.en) if (k !== k0) for (const e of this.en[k]) this.set(e.g.gain, 0); const E = this.voice(k0), L = Math.log(this.rv), w = E.map((e, i) => { const x = Math.log(e.f), lo = i ? Math.log(E[i - 1].f) : -9, hi = i < 2 ? Math.log(E[i + 1].f) : 99; return L < x ? smooth(lo, x, L) : 1 - smooth(x, hi, L); }); E.forEach((e, i) => { this.set(e.s.playbackRate, this.rv / e.f, .03); this.set(e.g.gain, w[i], .04); });
    this.set(this.ef.frequency, 420 + r * 900 + pull * 2300, .06); this.set(this.eg.gain, P.live ? (K === 'car' ? .3 : .52) * (.55 + pull * .55 + r * .15) : 0, .06); this.set(this.tyre.g.gain, Math.min(.16, v * .008)); this.pass(P, dt);
    this.set(this.wind.g.gain, Math.min(.42, v * v * .0009)); this.set(this.rain.g.gain, rainAmt * .22, .4); this.set(this.sea.g.gain, sea * (.5 + .3 * Math.sin(U.uT.value * .7)), .3); this.set(this.city.g.gain, .35, .5); this.set(this.skid.g.gain, P.slide > .25 && v > 5 ? Math.min(.25, P.slide * .3) : 0, .04);
  },
  pass(P, dt) {
    if ((this.nt = (this.nt || 0) - dt) < 0) { this.nt = .25; const L = cars.filter(c => c.on && Math.abs(c.sp) > .6).map(c => [Math.hypot(c.x - P.x, c.z - P.z), c]).filter(q => q[0] < 34).sort((a, b) => a[0] - b[0]).slice(0, 3).map(q => q[1]); for (const n of this.near) if (n.car && !L.includes(n.car)) n.out = 1; for (const c of L) if (!this.near.some(n => n.car === c)) { const n = this.near.find(n => !n.car || n.out && n.a < .02); if (!n) continue; if (n.src) n.src.stop(); const k = c.t.k === 'auto' ? 'auto' : c.t.two ? 'bike' : /bus|lorry|truck/.test(c.t.k) ? 'bus' : 'car', q = this.loops(k)[1], s = this.c.createBufferSource(); s.buffer = q.b; s.loop = true; s.connect(n.F); s.start(0, Math.random() * q.b.duration); n.src = s; n.car = c; n.k = k; n.out = 0; n.a = 0; n.d = 0; } }
    for (const n of this.near) if (n.car) { const c = n.car, dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz) || 1, dv = n.d ? clamp((d - n.d) / Math.max(dt, .008), -30, 30) : 0; n.d = d; n.dv = lerp(n.dv || 0, dv, .2); if (!c.on || d > 40) n.out = 1; n.a = lerp(n.a, n.out ? 0 : 1, 1 - Math.exp(-dt * 7)); this.set(n.g.gain, (P.live ? 1 : 0) * n.a * ({ bus: .55, auto: .42, bike: .3, car: .16 })[n.k] * smooth(36, 14, d) / (1 + d * d / 40), .05); const sx = -(dx * P.fz - dz * P.fx) / d; if (n.p) this.set(n.p.pan, clamp(sx, -1, 1) * .75 * smooth(.5, 4, d)); this.set(n.src.playbackRate, (.72 + Math.min(1, Math.abs(c.sp) / 14) * .75) * (1 - n.dv / 340), .06); if (n.out && n.a < .01) { n.src.stop(); n.src = null; n.car = null; } }
  },
  tone(fs, d, vol, type = 'square', t0 = 0) { if (!this.c || vol < .004) return; const c = this.c, t = c.currentTime + t0, g = c.createGain(), F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 2600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol, t + d - .03); g.gain.linearRampToValueAtTime(0, t + d); for (const f of fs) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(F); o.start(t); o.stop(t + d); } F.connect(g); g.connect(this.m); },
  horn(k, vol = .16) { if (k === 'auto') { this.tone([390, 398], .13, vol, 'sawtooth'); this.tone([390, 398], .2, vol, 'sawtooth', .18); } else if (k === 'bus') this.tone([233, 277, 349], .5, vol, 'sawtooth'); else if (k === 'car') this.tone([415, 523], .28, vol); else this.tone([620, 780], .16, vol); },
  bump(v) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), F = c.createBiquadFilter(); s.buffer = this.nb; F.type = 'lowpass'; F.frequency.value = 380; g.gain.value = Math.min(1.2, v * .13); g.gain.setTargetAtTime(0, c.currentTime + .02, .07); s.connect(F); F.connect(g); g.connect(this.m); s.start(); s.stop(c.currentTime + .4); },
  bell() { for (const [f, v] of [[784, .05], [1568, .03], [2210, .018]]) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = v; g.gain.setTargetAtTime(0, c.currentTime + .02, .8); o.connect(g); g.connect(this.m); o.start(); o.stop(c.currentTime + 4); } },
  mute(on) { this.on = on; if (this.c) this.set(this.m.gain, on ? .5 : 0); }
};
