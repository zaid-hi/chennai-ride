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
function laneOf(v, e) { const w = e.w, two = v.t.W < 1; if (!e.ow) return Math.max(v.t.W / 2 + .1, w * (two ? rnd(.2, .4) : rnd(.22, .28))); const [l, h] = band(e), a = v.t.W / 2 + .1; return clamp((l + h) / 2 + (Math.random() < .5 ? -1 : 1) * (h - l) * rnd(.16, two ? .36 : .26), Math.min(l + a, (l + h) / 2), Math.max(h - a, (l + h) / 2)); }
function nextEdge(e, d, big, keepMain) {
  const node = d > 0 ? e.b : e.a; along(e, d > 0 ? e.len : 0, _q); const ux = _q.dx * d, uz = _q.dz * d; let tot = 0; const op = [];
  for (const [n, nd] of NODES[node]) { if (n === e || n.out || (n.ow && nd < 0) || n.c > (big ? 2 : 4) || BLIND[big ? 0 : 1][n.i * 2 + (nd > 0 ? 1 : 0)]) continue; along(n, nd > 0 ? 0 : n.len, _q); const c = _q.dx * nd * ux + _q.dz * nd * uz; if (c < -.75) continue; if (big && c < (e.len < 14 ? .3 : -.25)) continue; let jam = 1; for (const o of cars) if (o.on && o.e === n && o.d === nd && o.stuck > 2) jam += 1.5; const w = (c < -.25 ? .01 : c + 1.1) / jam * [6, 4, 2.4, .7, .25][n.c] * (keepMain && c > .8 && n.nm === e.nm ? 6 : 1) * (NODES[nd > 0 ? n.b : n.a].length < 2 ? .02 : 1); op.push([n, nd, w]); tot += w; }
  let r = Math.random() * tot; for (const o of op) if ((r -= o[2]) <= 0) return o; return null;
}
function spawnCar(v, px, pz, near) {
  for (let k = 0; k < 4; k++) {
    const a = rnd(6.283), r = near ? rnd(25, 260) : rnd(130, 335), R = nearRoad(px + Math.sin(a) * r, pz + Math.cos(a) * r, null, 3, 0); if (!R || R.e.out || R.e.len < 24) continue; const e = R.e;
    if (e.c === 3 && (v.t.W > 2 || Math.random() < .6)) continue; if (v.t.W > 2 && e.c > 1) continue;
    v.e = e; v.d = e.ow ? 1 : Math.random() < .5 ? 1 : -1; if (BLIND[v.t.W > 2 ? 0 : 1][e.i * 2 + (v.d > 0 ? 1 : 0)]) continue; v.s = v.d > 0 ? R.s : e.len - R.s; v.push = 0; v.off = laneOf(v, e); poseOn(v, _o); if (!near && [0, -7, 7].some(k => inView(_o.X + _o.dx * k, _o.Z + _o.dz * k, _o.y))) continue; if (cars.some(c => c.on && c !== v && Math.abs(c.y - _o.y) < 2.2 && pen(_o.X, _o.Z, _o.dx, _o.dz, v.hl + 2, v.hw + .3, c) > 0)) continue;
    if (!near) { let n = 0; for (const c of cars) if (c.on && Math.abs(c.x - _o.X) < 40 && Math.abs(c.z - _o.Z) < 40) n++; if (n > 9) continue; }
    v.x = _o.X; v.z = _o.Z; v.y = _o.y; v.yaw = Math.atan2(_o.dx, _o.dz); v.sp = CS[e.c] * .5; v.on = true; v.stuck = v.push = v.dt = v.rev = v.halt = v.hurry = v.kx = v.kz = v.tl = v.jw = v.jq = v.shuf = 0; v.ask = Math.random(); v.q.length = 0; v.jn = 0; v.pe = null; v.lim = undefined; v.fx = _o.dx; v.fz = _o.dz; return;
  }
}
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
for (const v of cars) { v.hl = v.t.L / 2; v.hw = v.t.W / 2; v.nb = []; v.q = []; v.dt = v.halt = v.rev = v.kx = v.kz = v.tl = v.ask = v.jw = 0; }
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
/* choose the streets ahead, as far as the first one beyond the next group of junctions */
function plan(v) { let e = v.e, d = v.d; v.q.length = 0; const g = CJ[d > 0 ? e.b : e.a]; for (let i = 0; i < 7; i++) { const n = nextEdge(e, d, v.t.W > 2) || [e, -d], was = i ? v.q[i - 1][2] : v.off; v.q.push([n[0], n[1], n[0].w !== e.w || n[0].ow !== e.ow ? laneOf(v, n[0]) : was]); if (n[0] === e || !g || n[0].len >= 24 || CJ[n[1] > 0 ? n[0].b : n[0].a] !== g) break; e = n[0]; d = n[1]; } v.jw = 0; v.jt = 0; v.way = null; }
/* pick a side offset that gets past what is in the way. back: how far it would reverse first. Returns null if there is no room */
function wayRound(v, back) {
  const [l, h] = band(v.e), lo = l + v.hw - v.off, hi = h - v.hw + .5 - v.off, b = v.block, reach = b ? Math.max(3, (b.x - v.x) * v.fx + (b.z - v.z) * v.fz) + b.hl + v.hl + 2.5 : 10; let best = null, bc = 1e9;
  for (let f = lo; f <= hi + .01; f += .45) { const c = Math.abs(f - v.push) + (f + v.off < 0 && !v.e.ow ? 1.6 : 0) + Math.abs(f) * .3; if (c >= bc) continue; if (clearWay(v, f, reach, back)) { bc = c; best = f; } } return best;
}
/* walls and poles near a vehicle, looked up once every few metres */
let _cs = 0; function wallAt(v, x, z, r) { if (Math.abs(x - v.x) + Math.abs(z - v.z) > 24) return solidAt(x, z, r); if (!v.so || Math.abs(v.sx - v.x) + Math.abs(v.sz - v.z) > 10 || !(v.sn > _cs)) { v.sn = _cs + 400; solidsBy(v, 36); } return solidBy(v, x, z, r); }
/* room to back up? */
function rearClear(v, d) { for (let q = 1; q <= d; q += 1) { pathAt(v, -q, v.push, _g); for (const o of v.nb) if (pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl + .1, v.hw + .05, o) > 0 && (o.x - v.x) * v.fx + (o.z - v.z) * v.fz < 0) return o; } return null; }
function clearWay(v, to, reach, back = 0) {
  const k = v.e.w / 2 - v.hw - .9; for (let ds = 1.2; ds < reach + back; ds += 1.4) { pathAt(v, ds - back, to, _g); if (back && ds < back) continue; const t = ds / 3; for (const o of v.nb) { const m = o.sp > .5 ? t : 0; _p.x = o.x + o.fx * o.sp * m; _p.z = o.z + o.fz * o.sp * m; _p.fx = o.fx; _p.fz = o.fz; _p.hl = o.hl; _p.hw = o.hw; if (pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl, v.hw + .16, _p) > 0) return false; } if (Math.abs(v.off + to) > k && wallAt(v, _g.X, _g.Z, v.hw)) return false; } return true;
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
function mayGo(v, g, r) {
  let H = HOLD.get(g); if (!H) HOLD.set(g, H = { L: [], w: null }); if (H.w && (!H.w.on || H.w.jg !== g || H.w.jn)) H.w = null; if (!v.way) v.way = wayOf(v, r); const [e, d, f] = v.q[v.q.length - 1]; let more = 0;
  for (let i = H.L.length; i--;) { const h = H.L[i]; if (!h.on || h.jn !== g) { H.L.splice(i, 1); continue; } if (h === v) continue; const same = h.je === v.e; if (h.jx === e) more += h.hl * 2 + 1; if (same && Math.hypot(h.hway[0] - v.way[0], h.hway[1] - v.way[1]) < (h.hw + v.hw) * .7) { if (h.stuck > .8) { v.why = h; return false; } continue; } if (crossing(v.way, h, h.hway, (h.hw + v.hw) * (same ? .8 : 1) + (same ? 0 : .3) + ((v.hl > 3 ? .5 : 0) + (h.hl > 3 ? .5 : 0)) * (same ? .6 : 1), tailOf(h), true)) { v.why = h; return false; } }
  if (H.w && H.w !== v && H.w.jw > 5 && H.w.way && H.w.jw > v.jw && crossing(v.way, H.w, H.w.way, H.w.hw + v.hw, 0, false)) { v.why = H.w; return false; } if (!H.w || v.jw > H.w.jw) H.w = v;
  const s = Math.min(e.len, v.rx + more), z = side(e, d, s, f), fx = _p.dx * d, fz = _p.dz * d; for (const o of v.nb) if (o.t && o.on && Math.abs(o.sp) < .8 && pen(z[0], z[1], fx, fz, v.hl + .5, v.hw, o) > 0) { v.why = o; return false; }
  v.jn = g; v.hway = v.way; v.past = 0; v.tk = 0; v.je = v.e; v.jx = e; H.L.push(v); if (H.w === v) H.w = null; return true;
}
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
function stepTraffic(dt, P) { _cs++;
  for (const k in KIND) for (const m of KIND[k].m) m.count = 0; People.begin(); Glow.begin(); trafT++;
  me.x = P.x; me.z = P.z; me.y = P.y; me.fx = P.fx; me.fz = P.fz; me.sp = P.sp; me.hl = P.L / 2; me.hw = P.W / 2; const A = []; let on = 0; for (const c of cars) if (c.on) on++;
  for (const v of cars) { if (!v.on) { if (on < cars.length * density && Math.random() < dt * 3 * density) { spawnCar(v, P.x, P.z, false); if (v.on) on++; } if (!v.on) continue; } A.push(v); }
  /* who is close to whom */
  if (trafT % 4 === 0 || !dt) for (const a of A) a.nb.length = 0; if (trafT % 4 === 0 || !dt) for (let i = 0; i < A.length; i++) { const a = A[i]; for (let j = i + 1; j < A.length; j++) { const b = A[j], dx = a.x - b.x, dz = a.z - b.z; if (dx > 32 || dx < -32 || dz > 32 || dz < -32 || a.y - b.y > 2.2 || b.y - a.y > 2.2) continue; a.nb.push(b); b.nb.push(a); } const dx = a.x - P.x, dz = a.z - P.z; if (dx < 40 && dx > -40 && dz < 40 && dz > -40 && Math.abs(a.y - P.y) < 2.2) a.nb.push(me); if (dx < 130 && dx > -130 && dz < 130 && dz > -130) for (const w of walkers) if (w.on && !w.sunk && Math.abs(w.x - a.x) < 14 && Math.abs(w.z - a.z) < 14 && Math.abs(w.y - a.y) < 1.5) a.nb.push(w); }
  for (let ai = 0; ai < A.length; ai++) {
    const v = A[ai], t = v.t, far = Math.hypot(v.x - P.x, v.z - P.z); if (far > 340 && (far > 460 || !inView(v.x, v.z, v.y))) { v.on = false; continue; }
    let want = CS[v.e.c] * t.sp; if (v.hurry > 0) { v.hurry -= dt; want *= 1.35; if (!v.e.ow && v.ask <= 0) { v.ask = .8; const f = band(v.e)[1] - v.hw - v.off; if (f > v.dt && clearWay(v, f, 12)) v.dt = f; } }
    const left = v.e.len - v.s; if (!v.q.length && left < 34) { plan(v); v.rj = boxR(v.d > 0 ? v.e.b : v.e.a, v.e); } const nx = v.q[0]; if (nx && left < 12) { along(nx[0], nx[1] > 0 ? 0 : nx[0].len, _q); const c = (_q.dx * v.fx + _q.dz * v.fz) * nx[1]; if (c < .8) want = Math.min(want, 3.2 + 4 * Math.max(0, c)); }
    /* look along the path */
    if ((trafT + ai) % (far < 70 ? 2 : far < 160 ? 4 : 6) === 0 || v.lim === undefined) { v.block = null; let lim = 99; const reach = 2.5 + v.sp * 1.5, N = _N; N.length = 0; for (const o of v.nb) { const r = reach + v.hl + o.hl + 1.5, dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz < r * r && dx * v.fx + dz * v.fz > -v.hl - o.hl - 1) N.push(o); } if (N.length) for (let ds = .7; ds < reach && lim > 98; ds += 1.3) { pathAt(v, ds, v.dt, _g); for (const o of N) { const p = pen(_g.X, _g.Z, _g.dx, _g.dz, v.hl, v.hw + (o.me ? .2 : .08), o); if (p <= 0) continue; const dir = o.fx * _g.dx + o.fz * _g.dz; if (o.t && o.block === v && v.sd > o.sd && v.stuck > 1) continue; if (!o.me && (o.x - v.x) * v.fx + (o.z - v.z) * v.fz < (dir > .5 ? o.hl - v.hl + (v.sd > o.sd ? .2 : -.2) : ds < 2.5 ? 0 : -9)) continue; const os = dir > .3 ? Math.max(0, o.sp * dir) : 0, s = Math.max(0, (ds - .7 - (o.me ? 1.1 : .8)) * .85) + os * .9; if (s < lim) { lim = s; v.block = o; } } } v.lim = lim; }
    let lim = v.lim; const g = CJ[v.d > 0 ? v.e.b : v.e.a]; v.jq = 0;
    if (nx && g && v.jn !== g) { const stop = left - v.rj - v.hl - 1.6; if (stop < 1.5 + v.sp * 1.1 && !(stop < -1.4 && v.jw > 12)) { v.jg = g; if ((v.jt -= dt) > 0 || !mayGo(v, g, v.rj)) { if (v.jt <= 0) v.jt = .2; v.jw += dt; v.jq = 1; lim = Math.min(lim, Math.max(0, stop * .85)); if (v.jw > 14) { const w = v.jw; plan(v); v.jw = w - 8; } } else v.jt = 0; } }
    if (v.halt > 0) { v.halt -= dt; lim = 0; } if (v.block && v.block.who !== undefined && !v.block.t) v.block.flee = .6; want = Math.min(want, lim); if (v.rev > 0) { v.rev -= dt; want = -1.7; if (v.rev <= 0 && v.wait) { v.halt = v.wait; v.wait = 0; } }
    v.sp += clamp(want - v.sp, -14 * dt, 4.5 * dt); if (Math.abs(v.sp) < .4 && lim < 1) v.stuck += dt; else v.stuck = Math.max(0, v.stuck - dt * 1.5); if (v.gt > 0) v.gt -= dt; const B = v.gt > 0 ? v.gb : v.block, still = B && Math.abs(B.sp) < .6;
    if (B === me && v.stuck > 1.2 && Math.random() < dt * .7 || Math.random() < dt * .012) honks.push([v.x, v.z, t.W > 2 ? 2 : t.k === 'auto' ? 1 : 0]);
    /* go round it, back off, or be gone if nobody is looking */
    v.ask -= dt; if (v.shuf > 0) v.shuf -= dt; if (v.back > 0) v.back -= dt; if (v.ask <= 0) {
      v.ask = rnd(.6, 1.1); if (far < 220 && v.sp > .5) { /* a pole or a wall in the outer lane: ease inwards */ const lat = v.off + v.dt; if (Math.abs(lat) > v.e.w / 2 - v.hw - 1.2 && Math.abs(lat) > .5) for (const u of [3, 6, 9, 12]) { pathAt(v, u, v.dt, _g); if (wallAt(v, _g.X, _g.Z, v.hw + .12)) { v.off -= Math.sign(lat) * .6; if (!v.e.ow) v.off = Math.max(v.off, v.hw + .1); break; } } }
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
    { let bad = null; for (const o of v.nb) { const g = o.me ? .12 : v.stuck > 8 ? -.09 : .01, p = pen(v.x, v.z, fx, fz, v.hl + g, v.hw + g, o); if (p > 0 && p > pen(ox, oz, v.fx, v.fz, v.hl + g, v.hw + g, o) + 1e-4) { bad = o; break; } }
      /* no room for that: creep straight on, slide along it, or only turn, whichever is free */
      if (bad && !(v.halt > 0)) { const b0 = bad;
        const free = (x, z, y) => { const a = Math.sin(y), b = Math.cos(y); for (const o of v.nb) { const g = o.me ? .12 : .01, p = pen(x, z, a, b, v.hl + g, v.hw + g, o); if (p > 0 && p > pen(ox, oz, v.fx, v.fz, v.hl + g, v.hw + g, o) + 1e-4) return false; } v.x = x; v.z = z; v.yaw = y; fx = a; fz = b; bad = null; return true; };
        const q = Math.min(Math.abs(v.sp), 1.5) * dt * Math.sign(v.sp), ny = v.yaw, X = v.x - ox, Z = v.z - oz, c = Math.hypot(X, Z) > .05 ? .05 / Math.hypot(X, Z) : 1; const n = wayOut(v, bad), k = Math.min(0, X * n[0] + Z * n[1]);
        if (v.sp > 0 && v.fx * _o.dx + v.fz * _o.dz > .6 && Math.abs((ox - _o.X) * _o.dz - (oz - _o.Z) * _o.dx) < 2 && free(ox + v.fx * q, oz + v.fz * q, oy) || free(ox + (X - n[0] * k) * c, oz + (Z - n[1] * k) * c, oy) || free(ox, oz, ny)) { const real = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, .001); v.sp = clamp(v.sp, -1.5, 1.5); if (real < .25) { /* only turning: that is standing still */ v.sp = 0; v.stuck += dt * 1.5; v.gb = b0; v.gt = 1.5; if (!v.block) v.block = b0; } if (Math.hypot(v.x - _o.X, v.z - _o.Z) > 1.2 && !took) v.s = oldS; }
      }
      if (bad) { v.x = ox; v.z = oz; v.yaw = oy; fx = v.fx; fz = v.fz; v.s = oldS; if (took) { v.q.unshift(took); v.past = op0; v.rj = orj; v.pe = ope; } v.e = oe; v.d = od; v.off = oo; v.push = op; v.sp = 0; v.rev = 0; v.kx = v.kz = 0; v.stuck += dt * 1.5; dy = 0; v.gb = bad; v.gt = 1.5; if (!v.block) v.block = bad; } }
    v.fx = fx; v.fz = fz; v.tl *= Math.exp(-dt * 5);
    if (far < 16) { let hid = 0; for (let q = 0; q < (view === 0 && mode === 'ride' ? 4 : 1); q++) { const cx = lerp(cam.position.x, P.x, q * .24) - v.x, cz = lerp(cam.position.z, P.z, q * .24) - v.z, g = q ? 0 : view === 0 ? .6 : .3; if (cam.position.y < v.y + (q && t.W < 2 ? 0 : t.W < 2 ? 2.4 : 3.8) && Math.abs(cx * v.fx + cz * v.fz) < t.L / 2 + g && Math.abs(cx * v.fz - cz * v.fx) < t.W / 2 + g) hid = 1; } if (hid) continue; } /* never look out from inside someone else, or have a lorry between the camera and the rider */
    const m = t.m[far < 18 ? 0 : far < 55 ? 1 : 2], i = m.count++, I = m.aI, st = clamp(dy * 1.6, -.55, .55); v.roll = (v.roll + v.sp / t.r * dt) % 6.28318; v.st = lerp(v.st, st, Math.min(1, dt * 6)); v.br = lerp(v.br, want < v.sp - .5 || v.sp < .3 ? 1 : 0, Math.min(1, dt * 8)); _E.set(-Math.atan(_o.sl), v.yaw, (t.two ? -lean : 0) + v.tl); m.setMatrixAt(i, _M.compose(_P.set(v.x, v.y, v.z), _Q.setFromEuler(_E), _S.set(1, 1, 1))); m.setColorAt(i, v.col); I.setXYZW(i, v.roll, v.st, v.br, v.sd);
    if (far < 170) People.ride(v, _M, far); if (far < 260) Glow.car(v, t, far);
  }
  for (const k in KIND) for (const m of KIND[k].m) if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.aI.needsUpdate = true; Glow.end();
}
/* ---------- walkers keep out of walls, poles, vehicles and the player's way ---------- */
const CROSS = new Map(); /* how far from each end of a street the crossing street begins */
function endPad(e) { let c = CROSS.get(e.i); if (!c) { c = [e.a, e.b].map(n => Math.min(e.len * .4, NODES[n].length > 1 ? boxR(n, e) + 1.2 : 1)); CROSS.set(e.i, c); } return c; }
/* the spot beside the street, o metres out from the middle */
const besideAt = (p, s, o) => { along(p.e, s, _g); _p.x = _g.x - _g.dz * o; _p.z = _g.z + _g.dx * o; _p.y = _g.y; return _p; };
/* solids within reach of a walker, looked up now and then so each step only tests a handful */
/* solids of a map cell sorted into 16 m squares, made the first time someone asks and added to when the cell grows */
const _sq = new Map(); function squares(k) {
  const A = colliders.get(k); if (!A) return null; let q = _sq.get(k); if (!q || q.A !== A || q.n > A.length) { q = { A, n: 0, m: new Map() }; _sq.set(k, q); if (_sq.size > 80) _sq.delete(_sq.keys().next().value); }
  for (; q.n < A.length; q.n++) { const b = A[q.n]; for (let i = Math.floor(b.x0 / 16); i <= b.x1 / 16; i++) for (let j = Math.floor(b.z0 / 16); j <= b.z1 / 16; j++) { const h = i * 4096 + j, L = q.m.get(h); if (L) L.push(b); else q.m.set(h, [b]); } } return q.m;
}
function solidAt(x, z, r) { _c.x = x; _c.z = z; const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), i1 = Math.floor((x + r) / 16), j1 = Math.floor((z + r) / 16); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const M = squares((cx + a) + '_' + (cy + c)); if (M) for (let i = Math.floor((x - r) / 16); i <= i1; i++) for (let j = Math.floor((z - r) / 16); j <= j1; j++) { const Q = M.get(i * 4096 + j); if (Q) for (const b of Q) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.soft && !b.gone) { _c.x = x; _c.z = z; if (hitOne(b, _c, r)) return true; } } } return false; }
function solidsBy(p, r = 7) { const x = p.x, z = p.z, L = p.so = p.so || []; L.length = 0; const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), i1 = Math.floor((x + r) / 16), j1 = Math.floor((z + r) / 16); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const M = squares((cx + a) + '_' + (cy + c)); if (M) for (let i = Math.floor((x - r) / 16); i <= i1; i++) for (let j = Math.floor((z - r) / 16); j <= j1; j++) { const Q = M.get(i * 4096 + j); if (Q) for (const b of Q) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.soft && !b.gone && !L.includes(b)) L.push(b); } } p.sx = x; p.sz = z; }
const _c = {}; function solidBy(p, x, z, r) { _c.x = x; _c.z = z; for (const b of p.so) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && !b.gone && hitOne(b, _c, r)) return true; return false; }
const walkFree = (x, z, br, p) => br || !(p ? solidBy(p, x, z, .32) : solidAt(x, z, .32)) && riverY(x, z) > -.1;
/* someone or something in the next step? returns the box */
function inWay(p, x, z, g) { if ((x - me.x) ** 2 + (z - me.z) ** 2 < 25 && Math.abs(p.y - me.y) < 1.8 && pen(x, z, 0, 1, g, g, me) > 0) return me; for (const c of p.nc) if (c.on && Math.abs(c.x - x) < c.hl + 1.2 && Math.abs(c.z - z) < c.hl + 1.2 && pen(x, z, 0, 1, g, g, c) > 0) return c; return null; }
function stepWalker(p, dt, P, t) {
  const px = p.x, pz = p.z, dP = Math.hypot(px - P.x, pz - P.z), br = p.e && p.e.bw; let go = 1; p.ask -= dt;
  if (p.ask <= 0) { p.ask = .3; p.nc = p.nc || []; p.nc.length = 0; if (Math.abs(p.sx - px) + Math.abs(p.sz - pz) > 4 || !(p.st > t)) { p.st = t + 9 + Math.random() * 3; solidsBy(p); } if (dP < 130) for (const c of cars) if (c.on && Math.abs(c.x - px) < 12 && Math.abs(c.z - pz) < 12 && Math.abs(c.y - p.y) < 1.6) p.nc.push(c); }
  /* a vehicle bearing down: hop aside, away from its line */
  let hx = 0, hz = 0; const flee = (q, sp, reach) => { const dx = px - q.x, dz = pz - q.z, s = sp < 0 ? -1 : 1, f = (dx * q.fx + dz * q.fz) * s, l = dx * q.fz - dz * q.fx; if (f > -q.hl && f < q.hl + reach && Math.abs(l) < q.hw + .55) { const k = l < 0 ? -1 : 1; hx += q.fz * k; hz -= q.fx * k; } };
  if (dP < 24 && Math.abs(p.y - P.y) < 1.8 && Math.abs(P.sp) > .3) flee(me, P.sp, .6 + Math.abs(P.sp) * 1.1); for (const c of p.nc) if (c.sp > .5) flee(c, c.sp, .3 + c.sp * .5);
  if (p.flee > 0) { p.flee -= dt; if (p.e && !p.tn) { p.d *= -1; p.tn = 3; } } if (p.tn > 0) p.tn -= dt; else p.tn = 0;
  if (hx || hz) { const l = Math.hypot(hx, hz) || 1, v = dt * 3.4; let x = px + hx / l * v, z = pz + hz / l * v; if (!walkFree(x + hx / l * .3, z + hz / l * .3, br, p) || br) { x = px; z = pz; } p.ox = (p.ox || 0) + x - px; p.oz = (p.oz || 0) + z - pz; go = .25; }
  else if (p.ox || p.oz) { const k = Math.hypot(p.ox, p.oz), q = Math.max(0, 1 - dt * .9 / Math.max(k, .01)); if (dP > 3.2 && !p.held) { p.ox *= q; p.oz *= q; if (k < .04) p.ox = p.oz = 0; } }
  let x, z;
  if (p.e) {
    const c = endPad(p.e); let s = p.s + p.d * p.ws * dt * go; if (s < c[0] && p.d < 0 || s > p.e.len - c[1] && p.d > 0) { p.d *= -1; s = clamp(p.s, 0, p.e.len); }
    /* look a step and a half ahead: slide past a pole or a house corner, or turn round */
    if ((p.lk -= dt * go) <= 0) { p.lk = .32; if (!br) { let ok = null; for (const f of [p.want, p.o, p.want - .5, p.want - 1, p.want + .6, p.want - 1.5, p.want + 1.2, p.want - 2]) { if (f < p.e.w / 2 - .7) continue; const a = besideAt(p, s + p.d * .55, p.side * f), u = !solidBy(p, a.x, a.z, .34); if (!u) continue; const b = besideAt(p, s + p.d * 1.3, p.side * f); if (!solidBy(p, b.x, b.z, .34)) { ok = f; break; } } if (ok === null) { p.d *= -1; if (++p.bad > 5) p.lost = 1; } else { p.to = ok; p.bad = Math.max(0, p.bad - .1); } } }
    const slide = clamp(p.to - p.o, -dt * 1.1, dt * 1.1); if (Math.abs(p.to - p.o) > .3 && !br) s = p.s + (s - p.s) * .45; const o = p.o + slide, a = besideAt(p, s, p.side * o); x = a.x + (p.ox || 0); z = a.z + (p.oz || 0); _o.y = a.y; _o.dx = _g.dx; _o.dz = _g.dz; p.ns = s; p.no = o; p.ny = Math.atan2(_g.dx * p.d, _g.dz * p.d);
  } else { x = px + Math.sin(p.yaw) * p.ws * dt * .7 * go; z = pz + Math.cos(p.yaw) * p.ws * dt * .7 * go; if (hx || hz) { x += p.ox || 0; z += p.oz || 0; } p.ox = p.oz = 0; if ((p.lk -= dt) <= 0) { p.lk = .4; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); if (areaAt(x + fx * 5, z + fz * 5) !== 2 || solidBy(p, x + fx, z + fz, .4)) { p.yaw += rnd(1.8, 4.4); if (++p.bad > 8) p.lost = 1; } else p.bad = 0; } p.ny = p.yaw; }
  /* never a step into a vehicle, the player or a wall. If one is already touching, get out by the short side */
  const hitB = inWay(p, x, z, .26); p.held = 0; if (hitB) { const b0 = inWay(p, px, pz, .24); if (b0) { const m = { x: px, z: pz, fx: 0, fz: 1, hl: .26, hw: .26 }, n = wayOut(m, b0); let ax = n[0], az = n[1], q = Math.min(n[2] + .01, dt * 6 + Math.abs(b0.sp) * dt * 1.3); if (!br && solidBy(p, px + ax * .3, pz + az * .3, .2)) { ax = -az; az = n[0]; if (solidBy(p, px + ax * .3, pz + az * .3, .2)) { ax = -ax; az = -az; } } p.x = px + ax * q; p.z = pz + az * q; p.ox = (p.ox || 0) + p.x - px; p.oz = (p.oz || 0) + p.z - pz; } p.held = 1; p.wt = (p.wt || 0) + dt; if (p.wt > 1.6 && !p.tn) { p.wt = 0; p.d *= -1; p.tn = 2; if (!p.e) p.yaw += 2.4; } p.sp = 0; }
  else { p.x = x; p.z = z; if (p.e) { p.s = p.ns; p.o = p.no; } p.wt = 0; p.sp = p.ws * go; }
  let dy = p.ny - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 7);
}
function placeWalker(p, P) {
  const a = rnd(6.283), r = rnd(p.init ? 60 : 8, 125), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, fresh = !p.init; p.init = 1; p.ox = p.oz = p.bad = p.wt = p.lost = p.tn = p.flee = p.lk = p.ask = 0; p.nc = []; p.dod = 0; p.ck = 0;
  if (Math.random() < .5 && areaAt(x, z) === 2) { if (solidAt(x, z, .5)) return; p.e = null; p.x = x; p.z = z; p.yaw = rnd(6.28); }
  else {
    const R = nearRoad(x, z, 0, 5, 0); if (!R || R.e.out || !(R.e.bw && R.e.bn !== 'Broken Bridge' || !elevated(R.e) && !R.e.br) || R.e.len <= 12 || R.e.bw && (Math.random() > .3 || walkers.reduce((n, w) => n + (w.on && w.e && w.e.bw ? 1 : 0), 0) >= 12)) return;
    const e = R.e, side = e.bw && e.c < 5 ? [0, 1].filter(i => !e.tw[i][R.k] && e.ext[i][R.k] > .9).map(i => i ? -1 : 1) : 0; if (side && !side.length) return; const c = endPad(e); if (e.len - c[0] - c[1] < 6) return; p.e = e; p.d = pick([1, -1]); p.side = side ? pick(side) : e.ow && e.c <= 2 ? -1 : pick([1, -1]); p.s = clamp(R.s, c[0], e.len - c[1]);
    const bx = e.bw && e.c < 5 ? Math.max(.5, e.ext[p.side > 0 ? 0 : 1][e.n >> 1]) : 0; p.want = e.bw && e.c > 4 ? e.w * .2 : e.w / 2 + (bx ? Math.min(bx - .45, .35 + p.who % 5 * .22) : (e.c < 3 ? 1 : .35)); p.o = p.to = p.want; let ok = false; for (const f of [p.want, p.want - .6, p.want + .7]) { const a = besideAt(p, p.s, p.side * f); if (walkFree(a.x, a.z, e.bw)) { p.o = p.to = f; p.x = a.x; p.z = a.z; ok = true; break; } } if (!ok) return; p.yaw = Math.atan2(_g.dx * p.d, _g.dz * p.d);
  }
  if (!fresh && inView(p.x, p.z) || inWay(p, p.x, p.z, .4) || cars.some(c => c.on && Math.abs(c.x - p.x) < 9 && Math.abs(c.z - p.z) < 9 && pen(p.x, p.z, 0, 1, .4, .4, c) > 0)) return; p.on = true; p.st = 0;
}
for (let i = 0; i < 120; i++) walkers.push({ who: i, on: false, x: 0, z: 0, y: 0, sp: 0, ws: rnd(.95, 1.4), ph: Math.random(), hl: .26, hw: .26, fx: 0, fz: 1, nc: [], ask: 0, lk: 0 });
const birdM = new THREE.InstancedMesh((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.25, .6, .12, -.05, 0, 0, .25, -.6, .12, -.05, 0, 0, -.25], 3)); g.computeVertexNormals(); return g; })(), patch(new THREE.MeshBasicMaterial({ color: '#16161a', side: THREE.DoubleSide }), { key: 'bird', basic: true }), 26); birdM.frustumCulled = false; scene.add(birdM);
for (let i = 0; i < 26; i++) birds.push({ a: rnd(6.28), r: rnd(12, 60), h: rnd(16, 34), s: rnd(.15, .35), p: rnd(9) });
function stepLife(dt, P, t) {
  for (const p of walkers) {
    const far = p.on ? Math.hypot(p.x - P.x, p.z - P.z) : 999; if (far > 135 || p.lost && !inView(p.x, p.z)) { p.on = false; placeWalker(p, P); if (!p.on) continue; }
    stepWalker(p, dt, P, t);
    if (p.e && !(p.ck > t)) { p.ck = t + .4; p.sunk = !p.e.bw && decksAt(p.x, p.z).some(d => d.d < d.hw + .5 && d.h > .15 && d.h < 2.3); } if (p.e && p.sunk) continue; /* not inside a flyover ramp */
    p.y = lerp(p.y, p.e && p.e.bw ? _o.y + (p.e.c < 5 ? .15 : .03) : p.e && p.e.c < 3 ? groundH(p.x, p.z) : 0, Math.min(1, dt * 10)); p.fx = Math.sin(p.yaw); p.fz = Math.cos(p.yaw); p.ph = (p.ph + p.sp * dt / 1.33) % 1; { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < viewR * .3) People.walk(p, _M.compose(_P.set(p.x, p.y, p.z), _Q.setFromEuler(_E.set(0, p.yaw, 0)), _S.setScalar(.92 + p.who % 9 * .013)), d); }
  }
  People.end();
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
