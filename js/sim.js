/* Traffic, walkers and cows around the rider. Everyone keeps left, more or less. */
/* lamps at night: small bright dots with a soft halo, always facing you */
const Glow = {
  n: 420, c: 0, begin() { this.c = 0; }, make() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;varying vec3 c;void main(){v=position.xy;c=instanceColor;vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);float d=-p.z;p.xyz*=max(.3,1.-.25/max(d,.3));p.xy+=position.xy*instanceMatrix[0][0]*(1.+d*.012);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying vec3 c;void main(){float r=length(v);float k=smoothstep(.34,.12,r)*1.6+pow(max(0.,1.-r),3.)*.35;gl_FragColor=vec4(c*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), this.n); this.m.setColorAt(0, new THREE.Color()); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 40; scene.add(this.m);
  },
  add(x, y, z, s, r, g, b) { if (this.c >= this.n) return; const a = this.m.instanceMatrix.array, o = this.c * 16; a[o] = s; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; const q = this.m.instanceColor.array; q[this.c * 3] = r; q[this.c * 3 + 1] = g; q[this.c * 3 + 2] = b; this.c++; },
  car(v, t) { const nt = U.uNight.value; if (nt < .2 && v.br < .5) return; const h = t.two ? .82 : t.W > 2 ? .85 : t.k === 'auto' ? .72 : .68, w = t.two ? 0 : t.W * .36, L = t.L / 2, rx = v.fz, rz = -v.fx, to = (cam.position.x - v.x) * v.fx + (cam.position.z - v.z) * v.fz; for (const s of w ? [-1, 1] : [0]) { if (to > 0) { if (nt > .2) this.add(v.x + v.fx * L + rx * w * s, v.y + h, v.z + v.fz * L + rz * w * s, t.two ? .42 : .5, 5 * nt, 4.4 * nt, 3.4 * nt); } else { const b = (nt > .2 ? .9 : 0) + v.br * 1.6; this.add(v.x - v.fx * L + rx * w * s, v.y + h + .05, v.z - v.fz * L + rz * w * s, .3, b, b * .06, b * .03); } } },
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
/* people: walk cycles are stored as points per frame; riders are fixed poses that fit each seat */
const PEOPLE = { walk: [], ride: {} };
const pplMat = (m, vat) => std({}, { key: 'ppl' + (vat ? 1 : 0), nocol: true, uni: { tA: { value: m.t }, tV: { value: m.v || null }, tN: { value: m.n || null }, uF: { value: m.f || 1 }, uDye: { value: m.dye || 0 } }, vhead: `attribute vec2 aP;varying vec2 vU;varying vec2 vP;uniform sampler2D tV,tN;uniform float uF;
  ${vat ? 'vec3 at(sampler2D t){float f=aP.x*uF,i=floor(f);int v=gl_VertexID;return mix(texelFetch(t,ivec2(v,int(mod(i,uF))),0).xyz,texelFetch(t,ivec2(v,int(mod(i+1.,uF))),0).xyz,f-i);}' : ''}`, vnorm: vat ? 'objectNormal=at(tN);' : '', vert: (vat ? 'transformed=at(tV);' : '') + 'vU=uv;vP=aP;', fhead: 'uniform sampler2D tA;uniform float uDye;varying vec2 vU,vP;',
  frag: `vec4 a=texture2D(tA,vU);if(a.a<.3)discard;vec3 c=a.rgb;float h=vP.y;vec3 tn=vec3(fract(h*7.3),fract(h*13.7),fract(h*3.1));c*=mix(vec3(1.),.55+.9*tn,(1.-smoothstep(.55,.9,a.a))*.7);if(a.a<.5){vec3 dy=.52+.48*cos(6.2832*(vec3(0.,.33,.67)+fract(h*17.3)));dy*=dy;c=a.rgb*mix(vec3(.62+.5*fract(h*5.1)),dy*(.45+.75*fract(h*29.)),uDye);}diffuseColor.rgb=c;pR=.85;pA=.5+.5*smoothstep(0.,1.2,vWP.y);` });
const MIX = [0, 1, 2, 3, 4, 1, 5, 2, 6, 1, 0, 4, 3, 1, 7, 2, 0, 1, 4, 8, 3, 1];
const People = {
  sets: [], rs: {}, make() {
    PEOPLE.walk.forEach(w => { const a = this.set(w, 24, true); a.lo = this.set(w, 40, true, 1); a.far = this.set(w, 60, true, 2); this.sets.push(a); }); for (const k in PEOPLE.ride) this.rs[k] = PEOPLE.ride[k].map(w => { const a = this.set(w, 24, false); a.lo = this.set(w, 24, false, 1); a.far = this.set(w, 30, false, 2); return a; }); this.all = [...this.sets, ...Object.values(this.rs).flat()].flatMap(m => [m, m.lo, m.far]);
  },
  set(w, n, vat, lod = 0) { const g = new THREE.BufferGeometry(); g.setIndex(lodIx(w.g, lod)); for (const a in w.g.attributes) g.setAttribute(a, w.g.attributes[a]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', A); const m = new THREE.InstancedMesh(g, w.mat = w.mat || pplMat(w, vat), n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.aP = A; m.cap = n; scene.add(m); return nearShade(m); },
  put(m, M, ph, sd) { if (m.count >= m.cap) return; m.setMatrixAt(m.count, M); m.aP.setXY(m.count++, ph, sd); },
  begin() { for (const m of this.all) m.count = 0; }, end() { for (const m of this.all) if (m.count) m.instanceMatrix.needsUpdate = m.aP.needsUpdate = true; }, pick(m, d) { return d > 42 || m.lo.count >= m.lo.cap ? m.far : d > 13 || m.count >= m.cap ? m.lo : m; },
  walk(p, M, d) { this.put(this.pick(this.sets[MIX[p.who % MIX.length]], d), M, p.ph, hash(p.who)); },
  ride(v, M, d) { const s = this.rs[v.t.k]; if (s) this.put(this.pick(s[v.who % s.length], d), M, 0, v.sd); if (v.t.k === 'auto' && v.who % 5 < 3) this.put(this.pick(this.rs.autop[0], d), M, 0, v.sd); }
};
async function loadPeople() {
  const W = ['w_Male_Adult_08', 'w_sari', 'w_Male_Adult_14', 'w_veshti', 'w_Male_Adult_15', 'w_Business_Male_06', 'w_Female_Adult_10', 'w_Female_Adult_06', 'w_Female_Adult_05'], R = { me: ['r_me'], moto: ['r_moto1', 'r_moto2'], moped: ['r_moped1'], scooter: ['r_scoot1', 'r_scoot2'], auto: ['r_autod'], autop: ['r_autop'] }, tx = {};
  const one = async n => { const g = await loadMesh(`assets/p/${n}.bin`), k = g.userData.t; tx[k] = tx[k] || img(`assets/p/${k}.webp`).then(i => { const t = tex2(i, true); t.flipY = false; return t; }); const r = { g, t: await tx[k] };
    if (g.userData.f) { const { f, vc, vs, raw } = g.userData, n = raw.v.length / 3 / f, V = new Float32Array(n * f * 4), N = new Float32Array(n * f * 4); for (let i = 0; i < n * f; i++) for (let c = 0; c < 3; c++) { V[i * 4 + c] = raw.v[i * 3 + c] / 32767 * vs + vc[c]; N[i * 4 + c] = raw.n[i * 3 + c] / 127; } const mk = a => { const t = new THREE.DataTexture(a, n, f, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; r.v = mk(V); r.n = mk(N); r.f = f; } return r; };
  await Promise.all([...W.map(async (n, i) => { (PEOPLE.walk[i] = await one(n)).dye = n === 'w_sari' ? .8 : .22; }), ...Object.keys(R).map(async k => { PEOPLE.ride[k] = await Promise.all(R[k].map(one)); })]);
}
async function loadLife() { await Promise.all([loadTrees(), loadPeople()]); }
function startLife() {
  for (const k in KIND) { const t = KIND[k]; t.m = [vehSet(k, t.n), vehSet(k, t.n, true, 1), vehSet(k, t.n, true, 2)]; scene.add(...t.m); } Glow.make(); Dust.make(); People.make(); startTrees();
  const still = (k, lod) => [vehSet(k, 220, true, lod).geometry, VEH[k].mat, true]; for (const [n, k, cap, r, col] of [['pbike', 'moto', 160, 90, null], ['pscoot', 'scooter', 160, 90, KIND.scooter.col], ['pmoped', 'moped', 90, 80, null], ['pauto', 'auto', 40, 160, null], ['pcar', 'hatch', 40, 170, PAINTS], ['cart', 'cart', 24, 150, null]]) { const o = { col: (col || ['#ffffff']).map(lin) }; const c0 = k === 'cart' ? 22 : 16, c1 = c0 * 2; Scatter.def(n, [still(k, 0)], 0, c0, cap >> 2, o); Scatter.def(n + '1', [still(k, 1)], c0, c1, cap >> 1, { ...o, src: n }); Scatter.def(n + '2', [still(k, 2)], c1, () => Math.min(r, viewR * .3), cap, { ...o, src: n }); }
}
const PAINTS = ['#e8e8e6', '#dcdcda', '#b9bcbe', '#7d8184', '#26282b', '#8c1f1a', '#1f3350', '#5b2320', '#c9c2b2', '#3f4c3c'];
const KIND = {
  moto: { L: 2, W: .8, sp: 1.15, n: 26, r: .3, col: ['#ffffff'] }, scooter: { L: 1.8, W: .75, sp: 1, n: 16, r: .22, col: ['#e8e8e6', '#7d8184', '#8c1f1a', '#1f3350', '#c9c2b2', '#5b2320', '#4a6a72'] }, moped: { L: 1.9, W: .75, sp: .85, n: 10, r: .26, col: ['#ffffff'] },
  auto: { L: 2.7, W: 1.35, sp: .85, n: 28, r: .23, col: ['#ffffff'] }, hatch: { L: 3.85, W: 1.7, sp: 1.05, n: 12, r: .31, col: PAINTS }, compact: { L: 3.75, W: 1.65, sp: 1, n: 8, r: .28, col: PAINTS }, sedan: { L: 4.35, W: 1.72, sp: 1.05, n: 8, r: .3, col: PAINTS },
  van: { L: 3.4, W: 1.55, sp: .95, n: 6, r: .29, col: ['#e8e8e6', '#dcdcda', '#b9bcbe'] }, amby: { L: 4.35, W: 1.7, sp: .9, n: 4, r: .32, col: ['#e6e2d6', '#d9b13a', '#e8e8e6'] }, bus: { L: 11.2, W: 2.6, sp: .8, n: 7, r: .5, col: ['#ffffff'] }, lorry: { L: 9, W: 2.6, sp: .72, n: 3, r: .5, col: ['#ffffff'] }, truck: { L: 6.1, W: 2.2, sp: .8, n: 5, r: .36, col: ['#d9d9d6', '#c9a13a', '#3c5f7e', '#e8e8e6'] }
};
const cars = [], walkers = [], cows = [], birds = [], _o = {}, _q = {}, _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(0, 0, 0, 'YXZ'), _P = new THREE.Vector3(), _S = new THREE.Vector3(1, 1, 1), _C = new THREE.Color();
for (const k in KIND) { const t = KIND[k]; t.k = k; t.two = t.W < 1; for (let i = 0; i < t.n; i++) cars.push({ t, on: false, col: lin(pick(t.col)), x: 0, z: 0, y: 0, yaw: 0, fx: 0, fz: 1, sp: 0, stuck: 0, ghost: 0, push: 0, off: 0, roll: 0, sd: Math.random(), br: 0, who: Math.random() * 97 | 0, st: 0 }); }
let density = 1;
const CS = [12.5, 10.5, 8.5, 5.5, 3.8, 3];
function laneOf(v) { const w = v.e.w, two = v.t.W < 1; v.off = v.e.ow ? (Math.random() < .5 ? -1 : 1) * w * rnd(.16, two ? .36 : .26) : Math.max(v.t.W / 2 + .1, w * (two ? rnd(.2, .4) : rnd(.22, .28))); }
function nextEdge(e, d, big, keepMain) {
  const node = d > 0 ? e.b : e.a; along(e, d > 0 ? e.len : 0, _q); const ux = _q.dx * d, uz = _q.dz * d; let tot = 0; const op = [];
  for (const [n, nd] of NODES[node]) { if (n === e || (n.ow && nd < 0) || n.c > (big ? 2 : 4)) continue; along(n, nd > 0 ? 0 : n.len, _q); const c = _q.dx * nd * ux + _q.dz * nd * uz; if (c < -.75) continue; const w = (c + 1.1) * [6, 4, 2.4, .7, .25][n.c] * (keepMain && c > .8 && n.nm === e.nm ? 6 : 1) * (NODES[nd > 0 ? n.b : n.a].length < 2 ? .02 : 1); op.push([n, nd, w]); tot += w; }
  let r = Math.random() * tot; for (const o of op) if ((r -= o[2]) <= 0) return o; return null;
}
function spawnCar(v, px, pz, near) {
  for (let k = 0; k < 4; k++) {
    const a = rnd(6.283), r = near ? rnd(25, 260) : rnd(170, 300), R = nearRoad(px + Math.sin(a) * r, pz + Math.cos(a) * r, null, 3, 0); if (!R || R.e.len < 14) continue; const e = R.e;
    if (e.c === 3 && (v.t.W > 2 || Math.random() < .6)) continue; if (v.t.W > 2 && e.c > 1) continue;
    v.e = e; v.d = e.ow ? 1 : Math.random() < .5 ? 1 : -1; v.s = v.d > 0 ? R.s : e.len - R.s; laneOf(v); poseOn(v, _o); if (cars.some(c => c.on && c !== v && Math.hypot(c.x - _o.X, c.z - _o.Z) < (c.t.L + v.t.L) / 2 + 2)) continue;
    v.x = _o.X; v.z = _o.Z; v.y = _o.y; v.yaw = Math.atan2(_o.dx, _o.dz); v.sp = CS[e.c] * .5; v.on = true; v.stuck = v.ghost = v.push = 0; v.fx = _o.dx; v.fz = _o.dz; return;
  }
}
function poseOn(v, o) { along(v.e, v.d > 0 ? v.s : v.e.len - v.s, o); o.dx *= v.d; o.dz *= v.d; o.sl *= v.d; const f = v.off + v.push; o.X = o.x + o.dz * f; o.Z = o.z - o.dx * f; return o; }
/* gap to whatever is in front */
function ahead(v, list, me, reach) {
  let lim = 99; for (const o of list) { if (o === me || o.on === false || Math.abs((o.y || 0) - v.y) > 2.5) continue; const dx = o.x - v.x, dz = o.z - v.z; if (Math.abs(dx) > 26 || Math.abs(dz) > 26) continue; const f = dx * v.fx + dz * v.fz; if (f < .2) continue; const l = Math.abs(dx * v.fz - dz * v.fx), L = ((o.L || o.t.L) + v.t.L) / 2, W = ((o.W || o.t.W) + v.t.W) / 2, dir = o.fx * v.fx + o.fz * v.fz; if (f > L + reach || l > W + (dir < -.4 ? -.05 : .3)) continue; const os = dir > .3 ? Math.max(0, o.sp * dir) : 0; const s = Math.max(0, (f - L - .9) * .85) + os * .9; if (s < lim) { lim = s; v.block = o; } } return lim;
}
const honks = [];
function stepTraffic(dt, P) {
  for (const k in KIND) for (const m of KIND[k].m) m.count = 0; People.begin(); const obs = [P]; Glow.begin();
  for (const v of cars) {
    const t = v.t; if (!v.on) { if (Math.random() < dt * 3 * density && cars.reduce((n, c) => n + (c.on ? 1 : 0), 0) < cars.length * density) spawnCar(v, P.x, P.z, false); if (!v.on) continue; }
    const far = Math.hypot(v.x - P.x, v.z - P.z); if (far > 340) { v.on = false; continue; }
    let want = CS[v.e.c] * t.sp; v.block = null; v.ghost = Math.max(0, v.ghost - dt); let lim = v.ghost > 0 ? 99 : ahead(v, cars, v, 2 + v.sp * 1.2); lim = Math.min(lim, ahead(v, obs, null, 2.5 + v.sp * 1.3), ahead(v, cows, null, 3 + v.sp));
    if (v.hurry > 0) { v.hurry -= dt; want *= 1.35; } v.push = lerp(v.push, v.hurry > 0 && !v.e.ow ? Math.max(0, v.e.w / 2 - v.off - t.W / 2) : 0, dt * 1.5);
    const left = v.e.len - v.s; if (!v.nx && left < 16) v.nx = nextEdge(v.e, v.d, t.W > 2) || [v.e, -v.d, 1, 1]; if (v.nx && left < 12) { along(v.nx[0], v.nx[1] > 0 ? 0 : v.nx[0].len, _q); const c = (_q.dx * v.fx + _q.dz * v.fz) * v.nx[1]; if (c < .8) want = Math.min(want, 3.2 + 4 * Math.max(0, c)); }
    want = Math.min(want, lim); v.sp += clamp(want - v.sp, -14 * dt, 4.5 * dt); if (v.sp < .4 && lim < 1) { v.stuck += dt; if (v.block === P && v.stuck > 1.2 && Math.random() < dt * .7) honks.push([v.x, v.z, t.W > 2 ? 2 : t.k === 'auto' ? 1 : 0]); if (v.stuck > 3 && v.block !== P) { v.ghost = 2.2; v.stuck = 0; } } else v.stuck = 0; if (Math.random() < dt * .012) honks.push([v.x, v.z, t.W > 2 ? 2 : t.k === 'auto' ? 1 : 0]);
    v.s += v.sp * dt;
    if (v.s >= v.e.len) { const n = v.nx || nextEdge(v.e, v.d, t.W > 2) || [v.e, -v.d]; if (n[0] === v.e && v.e.ow) { v.on = false; continue; } v.s -= v.e.len; const was = v.e; v.e = n[0]; v.d = n[1]; v.nx = null; if (was.w !== v.e.w || was.ow !== v.e.ow) laneOf(v); if (v.s > v.e.len) v.s = v.e.len * .5; }
    poseOn(v, _o); const k = 1 - Math.exp(-dt * (3.2 + v.sp * .25)); const ox = v.x, oz = v.z; const tx = _o.X + _o.dx * v.sp * .28, tz = _o.Z + _o.dz * v.sp * .28; v.x = lerp(v.x, tx, k); v.z = lerp(v.z, tz, k); v.y = lerp(v.y, _o.y, Math.min(1, dt * 8));
    const mx = v.x - ox, mz = v.z - oz, ty = Math.hypot(mx, mz) > .02 ? Math.atan2(mx * .6 + _o.dx * .04, mz * .6 + _o.dz * .04) : v.yaw; let dy = ty - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const lean = clamp(dy * 2.5, -.4, .4); v.yaw += dy * Math.min(1, dt * 7); v.fx = Math.sin(v.yaw); v.fz = Math.cos(v.yaw);
    if (far < 16) { let hid = 0; for (let q = 0; q < (view === 0 && mode === 'ride' ? 4 : 1); q++) { const cx = lerp(cam.position.x, P.x, q * .24) - v.x, cz = lerp(cam.position.z, P.z, q * .24) - v.z, g = q ? 0 : view === 0 ? 1 : .3; if (cam.position.y < v.y + 3.8 && Math.abs(cx * v.fx + cz * v.fz) < t.L / 2 + g && Math.abs(cx * v.fz - cz * v.fx) < t.W / 2 + g) hid = 1; } if (hid) continue; } /* never look out from inside someone else, or have a lorry between the camera and the rider */
    const m = t.m[far < 18 ? 0 : far < 55 ? 1 : 2], i = m.count++, I = m.aI, st = clamp(dy * 1.6, -.55, .55); v.roll = (v.roll + v.sp / t.r * dt) % 6.28318; v.st = lerp(v.st, st, Math.min(1, dt * 6)); v.br = lerp(v.br, want < v.sp - .5 || v.sp < .3 ? 1 : 0, Math.min(1, dt * 8)); _E.set(-Math.atan(_o.sl), v.yaw, t.two ? -lean : 0); m.setMatrixAt(i, _M.compose(_P.set(v.x, v.y, v.z), _Q.setFromEuler(_E), _S.set(1, 1, 1))); m.setColorAt(i, v.col); I.setXYZW(i, v.roll, v.st, v.br, v.sd);
    if (far < 170) People.ride(v, _M, far); if (far < 260) Glow.car(v, t, far);
  }
  for (const k in KIND) for (const m of KIND[k].m) if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.aI.needsUpdate = true; Glow.end();
}
for (let i = 0; i < 120; i++) walkers.push({ who: i, on: false, x: 0, z: 0, y: 0, sp: rnd(.95, 1.4), ph: Math.random() });
const birdM = new THREE.InstancedMesh((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.25, .6, .12, -.05, 0, 0, .25, -.6, .12, -.05, 0, 0, -.25], 3)); g.computeVertexNormals(); return g; })(), patch(new THREE.MeshBasicMaterial({ color: '#16161a', side: THREE.DoubleSide }), { key: 'bird', basic: true }), 26); birdM.frustumCulled = false; scene.add(birdM);
for (let i = 0; i < 26; i++) birds.push({ a: rnd(6.28), r: rnd(12, 60), h: rnd(16, 34), s: rnd(.15, .35), p: rnd(9) });
function stepLife(dt, P, t) {
  for (const p of walkers) {
    let far = p.on ? Math.hypot(p.x - P.x, p.z - P.z) : 999; if (far > 135) { p.on = false; const a = rnd(6.283), r = rnd(p.init ? 80 : 8, 125), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; p.init = 1; if (Math.random() < .5 && areaAt(x, z) === 2) { p.on = true; p.e = null; p.x = x; p.z = z; p.yaw = rnd(6.28); } else { const R = nearRoad(x, z, 0, 5, 0); if (R && (R.e.bw && R.e.bn !== 'Broken Bridge' || !elevated(R.e) && !R.e.br) && R.e.len > 12 && (!R.e.bw || Math.random() < .3 && walkers.reduce((n, w) => n + (w.on && w.e && w.e.bw ? 1 : 0), 0) < 12)) { const side = R.e.bw && R.e.c < 5 ? [0, 1].filter(i => !R.e.tw[i][R.k] && R.e.ext[i][R.k] > .9).map(i => i ? -1 : 1) : 0; if (side && !side.length) continue; p.on = true; p.e = R.e; p.d = pick([1, -1]); p.side = R.e.ow && R.e.c <= 2 ? -1 : pick([1, -1]); if (side) p.side = pick(side); p.s = R.s; p.dod = 0; } } if (!p.on) continue; }
    if (p.e) { p.s += p.d * p.sp * dt; if (p.s < 1 || p.s > p.e.len - 1) { p.d *= -1; p.s = clamp(p.s, 1, p.e.len - 1); } along(p.e, p.s, _o); const near = Math.hypot(p.x - P.x, p.z - P.z) < 3.2 + P.sp * .15; p.dod = lerp(p.dod || 0, near ? .9 : 0, dt * (near ? 9 : 1.5)); const bx = p.e.bw && p.e.c < 5 ? Math.max(.5, p.e.ext[p.side > 0 ? 0 : 1][p.e.n >> 1]) : 0, o = p.side * (p.e.bw && p.e.c > 4 ? p.e.w * .2 : p.e.w / 2 + (bx ? Math.min(bx - .45, .35 + p.who % 5 * .22 + p.dod) : (p.e.c < 3 ? 1 : .35) + p.dod)); p.x = _o.x - _o.dz * o; p.z = _o.z + _o.dx * o; p.yaw = Math.atan2(_o.dx * p.d, _o.dz * p.d); }
    else { p.x += Math.sin(p.yaw) * p.sp * dt * .7; p.z += Math.cos(p.yaw) * p.sp * dt * .7; if (Math.random() < dt && areaAt(p.x + Math.sin(p.yaw) * 5, p.z + Math.cos(p.yaw) * 5) !== 2) p.yaw += Math.PI; const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); if (d < 3) { p.x += dx / d * dt * 5; p.z += dz / d * dt * 5; } }
    if (p.e && !(p.ck > t)) { p.ck = t + .4; p.sunk = !p.e.bw && decksAt(p.x, p.z).some(d => d.d < d.hw + .5 && d.h > .15 && d.h < 2.3); } if (p.e && p.sunk) continue; /* not inside a flyover ramp */
    p.y = lerp(p.y, p.e && p.e.bw ? _o.y + (p.e.c < 5 ? .15 : .03) : p.e && p.e.c < 3 ? groundH(p.x, p.z) : 0, Math.min(1, dt * 10)); p.ph = (p.ph + p.sp * dt / 1.33) % 1; { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < viewR * .3) People.walk(p, _M.compose(_P.set(p.x, p.y, p.z), _Q.setFromEuler(_E.set(0, p.yaw, 0)), _S.setScalar(.92 + p.who % 9 * .013)), d); }
  }
  People.end();
  const nt = timeName === 'Night'; birdM.visible = !nt; birds.forEach((b, i) => { b.a += b.s * dt; const f = Math.sin(t * 9 + b.p); _E.set(0, b.a + Math.PI / 2, .25); birdM.setMatrixAt(i, _M.compose(_P.set(P.x + 40 + Math.sin(b.a) * b.r, b.h + Math.sin(t + b.p), P.z - 40 + Math.cos(b.a) * b.r), _Q.setFromEuler(_E), _S.set(1, f * 2.4, 1))); }); birdM.instanceMatrix.needsUpdate = true;
}
/* MRTS train, up and down the raised line */
const train = (() => { const cs = []; for (let i = 0; i < 6; i++) { const m = new Maker(); m.box(2.9, 2.5, 19, 0, 2, 0, i % 5 ? '#cfc6ae' : '#c9a024'); for (let w = 0; w < 9; w++) m.box(2.94, .78, 1.25, 0, 2.35, -8 + w * 2, '#141b20', .5); m.box(2.95, .35, 19.02, 0, 1.2, 0, '#7a2030'); m.box(2.6, .3, 18.6, 0, 3.35, 0, '#b8b6ac'); m.box(2.3, .6, 17, 0, .5, 0, '#26262a'); const o = m.mesh(); scene.add(o); cs.push(o); } return { cs, s: 2500, d: 1, v: 15 }; })();
function stepTrain(dt) { train.s += train.d * train.v * dt; if (train.s > MRTS.len - 150) train.d = -1; if (train.s < 150) train.d = 1; train.cs.forEach((c, i) => { along(MRTS, train.s - i * 19.8, _o); const o = 2.1; c.position.set(_o.x - _o.dz * o, _o.y, _o.z + _o.dx * o); c.rotation.y = Math.atan2(_o.dx, _o.dz); }); }

/* ---------- sound, all generated in the browser ---------- */
const Snd = {
  on: true, start() {
    if (this.c) { this.c.resume(); return; } try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.c; this.m = c.createGain(); this.m.gain.value = this.on ? .5 : 0; this.m.connect(c.destination); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; } this.nb = b;
    const noise = (f, q, type) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const F = c.createBiquadFilter(); F.type = type || 'lowpass'; F.frequency.value = f; F.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(this.m); s.start(); return { g, F }; };
    this.wind = noise(700, .5); this.rain = noise(5200, .3, 'highpass'); this.sea = noise(480, .4); this.city = noise(210, .8); this.skid = noise(1500, 5, 'bandpass');
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = c.createOscillator(); this.o2.type = 'square'; this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.eg = c.createGain(); this.eg.gain.value = 0; this.lf = c.createOscillator(); this.lg = c.createGain(); this.th = c.createGain(); this.lf.type = 'sawtooth'; this.lf.connect(this.lg); this.lg.connect(this.th.gain); this.o1.connect(this.ef); this.o2.connect(this.ef); this.ef.connect(this.th); this.th.connect(this.eg); this.eg.connect(this.m); this.o1.start(); this.o2.start(); this.lf.start();
  },
  set(p, v, t = .08) { if (p) p.setTargetAtTime(v, this.c.currentTime, t); },
  tick(P, thr, sea) {
    if (!this.c) return; const K = P.kind, G = K === 'bike' ? [0, 6, 11, 17, 24, 40] : K === 'auto' ? [0, 4, 9, 20] : [0, 7, 14, 22, 31, 60], v = Math.abs(P.sp); let g = 0; while (g < G.length - 2 && v > G[g + 1]) g++; const r = clamp((v - G[g]) / (G[g + 1] - G[g]), 0, 1) * .65 + (g ? .35 : 0), f = K === 'bike' ? 38 + r * 62 : K === 'auto' ? 60 + r * 95 : 48 + r * 80;
    this.set(this.o1.frequency, f); this.set(this.o2.frequency, f * .5); this.set(this.lf.frequency, K === 'car' ? f * .5 : f * .25); this.lg.gain.value = K === 'bike' ? .55 : K === 'auto' ? .42 : .12; this.th.gain.value = .6; this.set(this.ef.frequency, 220 + r * 700 + thr * 500); this.set(this.eg.gain, P.live ? .1 + thr * .1 + r * .05 : 0);
    this.set(this.wind.g.gain, Math.min(.35, v * v * .0005)); this.set(this.rain.g.gain, rainAmt * .22, .4); this.set(this.sea.g.gain, sea * (.5 + .3 * Math.sin(U.uT.value * .7)), .3); this.set(this.city.g.gain, .35, .5); this.set(this.skid.g.gain, P.slide > .25 && v > 5 ? Math.min(.25, P.slide * .3) : 0, .04);
  },
  tone(fs, d, vol, type = 'square', t0 = 0) { if (!this.c || vol < .004) return; const c = this.c, t = c.currentTime + t0, g = c.createGain(), F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 2600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol, t + d - .03); g.gain.linearRampToValueAtTime(0, t + d); for (const f of fs) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(F); o.start(t); o.stop(t + d); } F.connect(g); g.connect(this.m); },
  horn(k, vol = .16) { if (k === 'auto') { this.tone([390, 398], .13, vol, 'sawtooth'); this.tone([390, 398], .2, vol, 'sawtooth', .18); } else if (k === 'bus') this.tone([233, 277, 349], .5, vol, 'sawtooth'); else if (k === 'car') this.tone([415, 523], .28, vol); else this.tone([620, 780], .16, vol); },
  bump(v) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), F = c.createBiquadFilter(); s.buffer = this.nb; F.type = 'lowpass'; F.frequency.value = 380; g.gain.value = Math.min(1.2, v * .13); g.gain.setTargetAtTime(0, c.currentTime + .02, .07); s.connect(F); F.connect(g); g.connect(this.m); s.start(); s.stop(c.currentTime + .4); },
  bell() { for (const [f, v] of [[784, .05], [1568, .03], [2210, .018]]) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = v; g.gain.setTargetAtTime(0, c.currentTime + .02, .8); o.connect(g); g.connect(this.m); o.start(); o.stop(c.currentTime + 4); } },
  mute(on) { this.on = on; if (this.c) this.set(this.m.gain, on ? .5 : 0); }
};
