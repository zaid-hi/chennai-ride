/* Traffic, walkers and cows around the rider. Everyone keeps left, more or less. */
const KIND = {
  bike: { g: V.bike({ shirt: '#d9d2c4', helmet: '#1c1c20' }), L: 2.1, W: .8, sp: 1.15, n: 30, col: ['#ffffff', '#ff6a5a', '#7ab8ff', '#9a9a9a', '#ffe08a'] },
  scooter: { g: V.scooter(), L: 1.9, W: .75, sp: 1, n: 18, col: ['#ffffff', '#ffb0c0', '#a8e0d8', '#ffd98a', '#b8b8ff'] },
  auto: { g: V.auto({ pass: true }), L: 2.7, W: 1.35, sp: .85, n: 30, col: ['#ffffff'] },
  car: { g: V.car(), L: 4, W: 1.75, sp: 1.05, n: 22, col: ['#ffffff', '#e8e8ea', '#c03028', '#3a4a5a', '#b9bcc0', '#2f5f9a', '#7a2f2a'] },
  sedan: { g: V.car({ sedan: true, taxi: true }), L: 4.4, W: 1.75, sp: 1.05, n: 8, col: ['#fff6d8', '#ffffff'] },
  bus: { g: V.bus(), L: 10.6, W: 2.5, sp: .8, n: 7, col: ['#e8564a', '#5a9fd8', '#7ac06a'] },
  lorry: { g: V.lorry(), L: 7, W: 2.3, sp: .75, n: 4, col: ['#ffffff'] },
  cycle: { g: V.cycle(), L: 1.8, W: .7, sp: .4, n: 6, col: ['#ffffff'] }
};
const cars = [], walkers = [], cows = [], birds = [], _o = {}, _q = {}, _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(0, 0, 0, 'YXZ'), _P = new THREE.Vector3(), _S = new THREE.Vector3(1, 1, 1), _C = new THREE.Color();
for (const k in KIND) { const t = KIND[k]; t.k = k; t.m = new THREE.InstancedMesh(t.g.geo(), instMat, t.n); t.m.frustumCulled = false; t.m.castShadow = t.m.receiveShadow = true; t.m.setColorAt(0, _C.set('#fff')); scene.add(t.m); for (let i = 0; i < t.n; i++) cars.push({ t, on: false, col: lin(pick(t.col)), x: 0, z: 0, y: 0, yaw: 0, fx: 0, fz: 1, sp: 0, stuck: 0, ghost: 0, push: 0, off: 0 }); }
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
  for (const k in KIND) KIND[k].c = 0; const obs = [P];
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
    const i = t.c++; _E.set(-Math.atan(_o.sl), v.yaw, t.W < 1 ? -lean : 0); t.m.setMatrixAt(i, _M.compose(_P.set(v.x, v.y, v.z), _Q.setFromEuler(_E), _S.set(1, 1, 1))); t.m.setColorAt(i, v.col);
  }
  for (const k in KIND) { const t = KIND[k]; t.m.count = t.c; t.m.instanceMatrix.needsUpdate = true; t.m.instanceColor.needsUpdate = true; }
}
const WM = [false, true].map(w => { const m = new THREE.InstancedMesh(person(w), walkerMat, 60); m.frustumCulled = false; m.castShadow = true; m.setColorAt(0, _C.set('#fff')); scene.add(m); return m; });
for (let i = 0; i < 110; i++) walkers.push({ w: i % 2, on: false, x: 0, z: 0, col: lin(pick(i % 2 ? ['#c8283c', '#e0a020', '#1f8a6a', '#7a2f8a', '#e0608a', '#2a6ab0', '#e8762a'] : ['#f2eee2', '#8ab4d8', '#c8d8a8', '#e8c890', '#d88a7a', '#5a7a9a'])), sp: rnd(.8, 1.4) });
const cowM = new THREE.InstancedMesh(cow(), instMat, 8); cowM.frustumCulled = false; cowM.castShadow = true; cowM.setColorAt(0, _C.set('#fff')); scene.add(cowM);
for (let i = 0; i < 8; i++) cows.push({ on: false, x: 0, z: 0, y: 0, fx: 0, fz: 1, sp: 0, L: 1.8, W: .8, col: lin(pick(['#f4eee2', '#c9a27a', '#8a6a50', '#efe6d6'])) });
const birdM = new THREE.InstancedMesh((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.25, .6, .12, -.05, 0, 0, .25, -.6, .12, -.05, 0, 0, -.25], 3)); g.computeVertexNormals(); return g; })(), new THREE.MeshBasicMaterial({ color: '#16161a', side: THREE.DoubleSide }), 26); birdM.frustumCulled = false; scene.add(birdM);
for (let i = 0; i < 26; i++) birds.push({ a: rnd(6.28), r: rnd(12, 60), h: rnd(16, 34), s: rnd(.15, .35), p: rnd(9) });
function stepLife(dt, P, t) {
  const c = [0, 0];
  for (const p of walkers) {
    let far = p.on ? Math.hypot(p.x - P.x, p.z - P.z) : 999; if (far > 135) { p.on = false; const a = rnd(6.283), r = rnd(p.init ? 80 : 8, 125), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; p.init = 1; if (Math.random() < .5 && areaAt(x, z) === 2) { p.on = true; p.e = null; p.x = x; p.z = z; p.yaw = rnd(6.28); } else { const R = nearRoad(x, z, 0, 5, 0); if (R && !elevated(R.e) && !R.e.br && R.e.len > 12) { p.on = true; p.e = R.e; p.d = pick([1, -1]); p.side = pick([1, -1]); p.s = R.s; p.dod = 0; } } if (!p.on) continue; }
    if (p.e) { p.s += p.d * p.sp * dt; if (p.s < 1 || p.s > p.e.len - 1) { p.d *= -1; p.s = clamp(p.s, 1, p.e.len - 1); } along(p.e, p.s, _o); const near = Math.hypot(p.x - P.x, p.z - P.z) < 3.2 + P.sp * .15; p.dod = lerp(p.dod || 0, near ? .9 : 0, dt * (near ? 9 : 1.5)); const o = p.side * (p.e.w / 2 + (p.e.c < 3 ? 1 : .35) + p.dod); p.x = _o.x - _o.dz * o; p.z = _o.z + _o.dx * o; p.yaw = Math.atan2(_o.dx * p.d, _o.dz * p.d); }
    else { p.x += Math.sin(p.yaw) * p.sp * dt * .7; p.z += Math.cos(p.yaw) * p.sp * dt * .7; if (Math.random() < dt && areaAt(p.x + Math.sin(p.yaw) * 5, p.z + Math.cos(p.yaw) * 5) !== 2) p.yaw += Math.PI; const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); if (d < 3) { p.x += dx / d * dt * 5; p.z += dz / d * dt * 5; } }
    if (p.e && !(p.ck > t)) { p.ck = t + .4; p.sunk = decksAt(p.x, p.z).some(d => d.d < d.hw + .5 && d.h > .15 && d.h < 2.3); } if (p.e && p.sunk) continue; /* not inside a flyover ramp */
    const m = WM[p.w], i = c[p.w]++; if (i >= 60) continue; _E.set(0, p.yaw, 0); m.setMatrixAt(i, _M.compose(_P.set(p.x, 0, p.z), _Q.setFromEuler(_E), _S.setScalar(.95 + p.sp * .06))); m.setColorAt(i, p.col);
  }
  WM.forEach((m, i) => { m.count = Math.min(60, c[i]); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
  let n = 0; for (const q of cows) { if (!q.on || Math.hypot(q.x - P.x, q.z - P.z) > 260) { q.on = false; if (Math.random() < dt * .8) { const a = rnd(6.28), r = rnd(110, 240), R = nearRoad(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r, 0, 4, 0); if (R && R.e.c > 1 && !R.e.br && !R.e.fly && R.e.len > 25) { along(R.e, R.s, _o); const s = pick([1, -1]), o = R.e.w / 2 - .5; q.x = _o.x - _o.dz * o * s; q.z = _o.z + _o.dx * o * s; q.yaw = Math.atan2(_o.dx, _o.dz) + rnd(-.5, .5); q.fx = Math.sin(q.yaw); q.fz = Math.cos(q.yaw); q.on = true; } } if (!q.on) continue; } _E.set(0, q.yaw + Math.sin(t * .4 + q.x) * .06, 0); cowM.setMatrixAt(n, _M.compose(_P.set(q.x, 0, q.z), _Q.setFromEuler(_E), _S.set(1, 1, 1))); cowM.setColorAt(n++, q.col); }
  cowM.count = n; cowM.instanceMatrix.needsUpdate = cowM.instanceColor.needsUpdate = true;
  const nt = TIMES[timeName].n === 1; birdM.visible = !nt; birds.forEach((b, i) => { b.a += b.s * dt; const f = Math.sin(t * 9 + b.p); _E.set(0, b.a + Math.PI / 2, .25); birdM.setMatrixAt(i, _M.compose(_P.set(P.x + 40 + Math.sin(b.a) * b.r, b.h + Math.sin(t + b.p), P.z - 40 + Math.cos(b.a) * b.r), _Q.setFromEuler(_E), _S.set(1, f * 2.4, 1))); }); birdM.instanceMatrix.needsUpdate = true;
}
/* MRTS train, up and down the raised line */
const train = (() => { const cs = []; for (let i = 0; i < 6; i++) { const m = new Maker(); m.box(2.9, 2.5, 19, 0, 2, 0, i % 5 ? '#e9e2cc' : '#f0c21c'); m.box(2.94, .8, 17.6, 0, 2.3, 0, '#1e2a33', .5); m.box(2.95, .35, 19.02, 0, 1.2, 0, '#7a2030'); m.box(2.6, .3, 18.6, 0, 3.35, 0, '#b8b6ac'); m.box(2.3, .6, 17, 0, .5, 0, '#26262a'); const o = m.mesh(); scene.add(o); cs.push(o); } return { cs, s: 2500, d: 1, v: 15 }; })();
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
