/* The ride: controls, camera, signs on screen, map and menus. */
const $ = id => document.getElementById(id), esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k, d) { try { const v = localStorage.getItem('chennai-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('chennai-' + k, JSON.stringify(v)); } catch (e) { } } };
const STARTS = [
  { id: 'besant', n: 'Besant Nagar', ta: 'பெசன்ட் நகர்', d: 'Elliot’s Beach and leafy avenues', p: [12.998075, 80.270749], h: 3.25 },
  { id: 'adyar', n: 'Adyar', ta: 'அடையாறு', d: 'Flyover, river bridge, big trees', p: [13.004575, 80.257052], h: .19 },
  { id: 'marina', n: 'Marina', ta: 'மெரினா', d: 'The long beach road to Napier Bridge', p: [13.055050, 80.281580], h: .19 },
  { id: 'mylapore', n: 'Mylapore', ta: 'மயிலாப்பூர்', d: 'Temple tower and narrow streets', p: [13.032839, 80.271112], h: 3.35 },
  { id: 'annasalai', n: 'Anna Salai', ta: 'அண்ணா சாலை', d: 'Mount Road, LIC and old shopfronts', p: [13.062310, 80.263190], h: .87 },
  { id: 'central', n: 'Central', ta: 'சென்ட்ரல்', d: 'Red station, white Ripon Building', p: [13.081567, 80.273639], h: 1.4 }
];
const RIDES = { bike: { n: 'Motorbike', top: 31, acc: 9, L: 2.1, W: .8, turn: 2.3, cam: 5.6, ch: 2.5, r: .5 }, auto: { n: 'Auto', top: 17, acc: 5, L: 2.7, W: 1.35, turn: 2.1, cam: 6, ch: 2.7, r: .75 }, car: { n: 'Car', top: 38, acc: 8, L: 4, W: 1.75, turn: 1.75, cam: 7, ch: 2.7, r: .95 } };
const opt = store.get('opt', { area: 'marina', ride: 'bike', time: 'Evening', rain: false });
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; let dpr = Math.min(devicePixelRatio || 1, 1.5); renderer.setPixelRatio(dpr);
const cam = new THREE.PerspectiveCamera(62, 1, .15, 3200);
function size() { const v = $('view'), w = v.clientWidth || innerWidth, h = v.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', size); size();

/* the rider */
const P = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, dir: 0, sp: 0, fx: 0, fz: 1, L: 2, W: 1, kind: 'bike', steer: 0, lean: 0, slide: 0, live: false, pitch: 0 };
const bodies = {};
function makeBody(k) {
  const g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt); const W = [];
  const addW = (r, w, x, z, st, thin) => { const s = new THREE.Group(), m = wheelMesh(r, w, thin); s.add(m); s.position.set(x, r, z); tilt.add(s); W.push({ s, m, r, st }); };
  if (k === 'bike') { tilt.add(V.bike({ noWheels: true, col: '#8f1d1d', shirt: '#2f6f8f', helmet: '#f2c200', trou: '#2a3348' }).mesh()); addW(.33, .1, 0, .72, 1, true); addW(.33, .12, 0, -.62, 0, true); }
  else if (k === 'auto') { tilt.add(V.auto({ noWheels: true }).mesh()); addW(.23, .1, 0, 1.12, 1); addW(.23, .11, .56, -.78, 0); addW(.23, .11, -.56, -.78, 0); }
  else { tilt.add(V.car({ noWheels: true, col: '#c4261d' }).mesh()); for (const s of [-1, 1]) { addW(.31, .2, s * .74, 1.22, 1); addW(.31, .2, s * .74, -1.22, 0); } }
  g.userData = { tilt, W }; scene.add(g); g.visible = false; return g;
}
function setRide(k) { P.kind = k; P.L = RIDES[k].L; P.W = RIDES[k].W; for (const q in bodies) bodies[q].visible = false; bodies[k] = bodies[k] || makeBody(k); bodies[k].visible = true; }
function dropAt(x, z, yaw, maxC = 3) {
  const r = nearRoad(x, z, 0, maxC, 6) || nearRoad(x, z, 0, 5, 9); if (!r) return; along(r.e, r.s, _o); let dx = _o.dx, dz = _o.dz; if (!r.e.ow && yaw !== null && dx * Math.sin(yaw) + dz * Math.cos(yaw) < 0) { dx = -dx; dz = -dz; }
  const o = r.e.ow ? 0 : r.e.w * .24; P.x = _o.x + dz * o; P.z = _o.z - dx * o; P.y = r.h; P.yaw = P.dir = Math.atan2(dx, dz); P.sp = P.vy = P.slide = 0; P.fx = dx; P.fz = dz; lead = null; safe = [P.x, P.z, P.yaw];
  for (const c of cars) if (Math.hypot(c.x - P.x, c.z - P.z) < 14) c.on = false;
}
let safe = [0, 0, 0], lead = null, cruise = false, view = 0, orb = { a: 0, b: 0, t: 0 }, zoom = 1, mode = 'menu', shake = 0, tGame = 0, camYaw = 0, wet = 0;
const keys = {};
const decksAt = (x, z) => { const R = []; const cx = Math.floor(x / GC), cz = Math.floor(z / GC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = RG.get((cx + i) * 4096 + cz + j); if (!L) continue; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (!e.h) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, l = Math.hypot(dx, dz) || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l / l, 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d < e.w / 2 + 3) R.push({ d, hw: e.w / 2, h: lerp(e.h[k], e.h[k + 1], t), px, pz }); } } return R; };
function drive(dt) {
  const R = RIDES[P.kind]; let th = (keys.KeyW || keys.ArrowUp ? 1 : 0), br = (keys.KeyS || keys.ArrowDown ? 1 : 0), st = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0); const hb = keys.Space;
  if (cruise) {
    if (th || br || st) { cruise = false; lead = null; toast('You have the handlebars'); } else {
      if (!lead) { const r = nearRoad(P.x, P.z, P.y, 4, 3); if (r) { along(r.e, r.s, _o); const d = r.e.ow || _o.dx * P.fx + _o.dz * P.fz > 0 ? 1 : -1; lead = { e: r.e, d, s: d > 0 ? r.s : r.e.len - r.s, t: { W: 1, L: 2 }, off: 0, push: 0 }; } }
      if (lead) {
        const look = 5 + P.sp * .7; let g = 0; for (; ;) { lead.off = lead.e.ow ? 0 : lead.e.w * .22; poseOn(lead, _o); if (Math.hypot(_o.X - P.x, _o.Z - P.z) > look || g++ > 60) break; lead.s += .6; if (lead.s > lead.e.len) { const n = nextEdge(lead.e, lead.d, false, true) || (lead.e.ow ? null : [lead.e, -lead.d]); if (!n) { lead = null; break; } lead.s = 0; lead.e = n[0]; lead.d = n[1]; } }
        if (lead) { let a = Math.atan2(_o.X - P.x, _o.Z - P.z) - P.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); st = clamp(a * 2.4, -1, 1); P.t = R; const me = { x: P.x, z: P.z, y: P.y, fx: P.fx, fz: P.fz, t: { L: R.L, W: R.W } }; const want = Math.min([12.5, 11, 9, 6, 4.5][lead.e.c] * (1 - Math.min(.65, Math.abs(a) * 1.1)), ahead(me, cars, null, 3 + P.sp * 1.2), ahead(me, cows, null, 4 + P.sp)); P.wait = want < .6 ? (P.wait || 0) + dt : 0; if (P.wait > 4) { const b = me.block; if (b && b.on) { if (b.t) b.on = false; } P.wait = 0; } if (P.sp < want) th = .7; else if (P.sp > want + .8) br = .7; }
      }
    }
  }
  P.steer = lerp(P.steer, st, 1 - Math.exp(-dt * (st ? 6 : 9)));
  const road = nearRoad(P.x, P.z, P.y), off = !road || road.out > 1.9, top = off ? R.top * .38 : R.top * (1 - rainAmt * .08);
  let a = 0; if (th) a += P.sp < 0 ? 16 : R.acc * th * Math.max(0, 1 - P.sp / top) * (P.sp < 3 ? .8 : 1); if (br) a -= P.sp > .3 ? 15 * br : P.sp > -5 ? 4 : 0; if (hb) a -= Math.sign(P.sp) * 8; a -= P.sp * .035 + Math.sign(P.sp) * (th ? 0 : .9); if (off && P.sp > top) a -= 14;
  const was = P.sp; P.sp += a * dt; if (!th && !br && Math.abs(P.sp) < .1) P.sp = 0; if (hb && was * P.sp < 0) P.sp = 0; thr = th;
  const v = Math.abs(P.sp), tr = R.turn * Math.min(1, v / 5) / (1 + v * v * .0034) * (hb ? 1.45 : 1); P.yaw += P.steer * tr * dt * Math.sign(P.sp || 1);
  const grip = (hb ? 2.2 : 9) * (1 - rainAmt * .45) * (off ? .6 : 1); let sl = P.yaw - P.dir; sl = Math.atan2(Math.sin(sl), Math.cos(sl)); P.dir += sl * Math.min(1, grip * dt); P.slide = Math.abs(sl);
  const ox = P.x, oz = P.z; P.x += Math.sin(P.dir) * P.sp * dt; P.z += Math.cos(P.dir) * P.sp * dt; P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw);
  /* flyovers: climb the ramp, stay between the parapets */
  let gy = 0; const D = decksAt(P.x, P.z), on = D.filter(d => d.d <= d.hw + .1 && Math.abs(d.h - P.y) < .9).sort((a, b) => Math.abs(a.h - P.y) - Math.abs(b.h - P.y));
  if (on.length) { gy = on[0].h; if (gy > .7) { const lim = q => q.hw - R.W / 2 - .15; if (!on.some(q => q.d < lim(q))) { const q = on.sort((a, b) => (a.d - a.hw) - (b.d - b.hw))[0], k = lim(q) / q.d; P.x = q.px + (P.x - q.px) * k; P.z = q.pz + (P.z - q.pz) * k; P.sp *= 1 - dt * 1.5; } } }
  else if (P.y > .9 && D.length) { const q = D.filter(d => Math.abs(d.h - P.y) < 1.2).sort((a, b) => a.d - b.d)[0]; if (q) { const k = (q.hw - .8) / q.d; if (k < 1) { P.x = q.px + (P.x - q.px) * k; P.z = q.pz + (P.z - q.pz) * k; } gy = q.h; P.sp *= .97; } }
  else if (D.some(d => d.d < d.hw + .5 && d.h > .9 && d.h < 2.4)) { P.x = ox; P.z = oz; if (v > 3) bump(v * .5); P.sp *= -.2; }
  if (P.y > gy + .05) { P.vy -= 20 * dt; P.y = Math.max(gy, P.y + P.vy * dt); if (P.y === gy) P.vy = 0; } else { P.vy = 0; P.y = lerp(P.y, gy, Math.min(1, dt * 18)); }
  if (P.y < 3) {
    for (const s of P.kind === 'car' ? [1.1, -1.1] : [.5, -.4]) { const q = { x: P.x + P.fx * s, z: P.z + P.fz * s }, bx = q.x, bz = q.z, n = hitWalls(q, R.r); if (n) { P.x += q.x - bx; P.z += q.z - bz; const into = -(Math.sin(P.dir) * n[0] + Math.cos(P.dir) * n[1]) * Math.sign(P.sp || 1); if (into > 0) { if (v * into > 2.5) bump(v * into); P.sp *= 1 - Math.min(.92, into * into * 1.1); let t = Math.atan2(-n[1], n[0]); if (Math.cos(t - P.yaw) < 0) t += Math.PI; let d = t - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1) { P.yaw += d * Math.min(1, dt * 5); P.dir = P.yaw; } } } }
    for (const q of PILLARS) { const dx = P.x - q[0], dz = P.z - q[1], d = Math.hypot(dx, dz), m = q[3] + R.r; if (d < m) { P.x = q[0] + dx / d * m; P.z = q[1] + dz / d * m; if (v > 3) bump(v * .6); P.sp *= .5; } }
  }
  for (const c of [...cars, ...cows]) { if (!c.on || Math.abs((c.y || 0) - P.y) > 2) continue; const cl = c.L || c.t.L, cw = c.W || c.t.W, dx = P.x - c.x, dz = P.z - c.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue; const f = dx * c.fx + dz * c.fz, l = dx * c.fz - dz * c.fx, hl = cl / 2 + R.L * .36, hw = cw / 2 + R.W / 2; if (Math.abs(f) < hl && Math.abs(l) < hw) { const pf = hl - Math.abs(f), pl = hw - Math.abs(l); let nx, nz, m; if (pl < pf) { const s = Math.sign(l) || 1; nx = c.fz * s; nz = -c.fx * s; m = pl; } else { const s = Math.sign(f) || 1; nx = c.fx * s; nz = c.fz * s; m = pf; } P.x += nx * m; P.z += nz * m; const rel = -((Math.sin(P.dir) * P.sp - c.fx * c.sp) * nx + (Math.cos(P.dir) * P.sp - c.fz * c.sp) * nz); if (rel > 1.5) { bump(rel); P.sp *= Math.max(.15, 1 - rel * .07); c.sp *= .4; if (c.t) honks.push([c.x, c.z, c.t.k === 'auto' ? 1 : c.t.W > 2 ? 2 : 0]); else Snd.tone([140, 146], .7, .12, 'sawtooth'); } } }
  /* water and the edge of the map */
  wet -= dt; if (wet < 0) { wet = .15; const w = areaAt(P.x, P.z); offT = w; if (w >= 0 && w < 2 && P.y < .5 && (!road || road.out > 1.2)) { rescue('Splash! Back to the road.'); return; } if (road && road.out < 0 && P.sp > 2) safe = [P.x, P.z, P.yaw]; }
  if (P.x < BX[0] + 25 || P.x > BX[2] - 5 || -P.z < BX[1] + 25 || -P.z > BX[3] - 25) { P.x = clamp(P.x, BX[0] + 26, BX[2] - 6); P.z = clamp(P.z, -BX[3] + 26, -BX[1] - 26); P.sp *= .2; toast('End of the map. Turn around.'); }
}
let thr = 0, offT = -1;
function bump(v) { Snd.bump(v); shake = Math.min(.5, shake + v * .03); }
function rescue(msg) { $('fade').className = 'on'; setTimeout(() => { dropAt(safe[0], safe[1], safe[2], 4); $('fade').className = ''; }, 260); P.sp = 0; if (msg) toast(msg); }
function poseBody(dt) {
  const b = bodies[P.kind], { tilt, W } = b.userData, bike = P.kind === 'bike', v = Math.abs(P.sp); b.position.set(P.x, P.y, P.z); b.rotation.y = P.yaw; P.lean = lerp(P.lean, (bike ? -1 : .16) * P.steer * Math.min(1, v / 14) * (bike ? .62 : .4), Math.min(1, dt * 7)); tilt.rotation.z = P.lean;
  const gy = decksAt(P.x + P.fx * 1.5, P.z + P.fz * 1.5).filter(d => d.d < d.hw && Math.abs(d.h - P.y) < 1)[0]; P.pitch = lerp(P.pitch, gy ? -Math.atan((gy.h - P.y) / 1.5) : 0, Math.min(1, dt * 6)); const rough = offT >= 2 || offT === -1 ? 0 : 0; tilt.rotation.x = P.pitch - thr * (bike ? .025 : .012); tilt.position.y = Math.sin(tGame * 31) * .006 * Math.min(1, v / 8) + rough;
  for (const w of W) { w.m.rotation.x += P.sp / w.r * dt; w.s.rotation.y = w.st ? P.steer * .5 / (1 + v * .08) : 0; }
}
function camera(dt) {
  const R = RIDES[P.kind], v = Math.abs(P.sp); orb.t -= dt; if (orb.t < 0 && v > 1.5) { orb.a *= Math.exp(-dt * 2.5); orb.b *= Math.exp(-dt * 2.5); }
  if (mode === 'menu') { const a = P.yaw + 2.55 + Math.sin(tGame * .11) * .35, d = P.kind === 'car' ? 6.6 : 5; cam.fov = 48; const right = innerWidth > 900 ? 1.35 : 0; const tx = P.x + Math.cos(a) * right, tz = P.z - Math.sin(a) * right; cam.position.set(P.x + Math.sin(a) * -d + Math.cos(a) * right * .3, P.y + 1.25, P.z + Math.cos(a) * -d - Math.sin(a) * right * .3); cam.lookAt(tx, P.y + (innerWidth > 900 ? 1.55 : -.2), tz); cam.updateProjectionMatrix(); camYaw = P.yaw; return; }
  shake *= Math.exp(-dt * 7); let dy = (P.sp < -1 ? P.dir : P.dir) - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw += dy * Math.min(1, dt * (2.2 + v * .12)); const fov = 60 + Math.min(20, v * .62); cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 4));
  if (view === 1) {
    const h = P.kind === 'bike' ? 1.62 : P.kind === 'auto' ? 1.5 : 1.4, f = P.kind === 'bike' ? .12 : P.kind === 'auto' ? .95 : .8, a = P.yaw + orb.a; cam.position.set(P.x + P.fx * f + Math.cos(P.yaw) * -P.lean * .5, P.y + h + (Math.random() - .5) * shake * .3, P.z + P.fz * f - Math.sin(P.yaw) * -P.lean * .5); cam.up.set(0, 1, 0); cam.lookAt(cam.position.x + Math.sin(a) * 10, cam.position.y - .6 - orb.b * 8, cam.position.z + Math.cos(a) * 10); cam.rotateZ(P.kind === 'bike' ? -P.lean * -.45 : 0);
  } else {
    const far = view === 2 ? 3.4 : 1, a = camYaw + orb.a, D = R.cam * zoom * far * (1 + v * .006), H = R.ch * (view === 2 ? 6.5 : 1) * (.55 + .45 * zoom) + orb.b * D; let k = 1; const hx = P.x, hz = P.z; if (P.y < 3 && view === 0) k = Math.max(.32, sight(hx, hz, hx - Math.sin(a) * D * 1.08, hz - Math.cos(a) * D * 1.08) * .93); P.ck = lerp(P.ck || 1, k, k < (P.ck || 1) ? Math.min(1, dt * 14) : Math.min(1, dt * 2)); const d = D * P.ck;
    cam.position.set(hx - Math.sin(a) * d + (Math.random() - .5) * shake, Math.max(P.y + .5, P.y + H), hz - Math.cos(a) * d + (Math.random() - .5) * shake); cam.lookAt(P.x + Math.sin(a) * 3, P.y + 1.25, P.z + Math.cos(a) * 3); cam.rotateZ(P.lean * -.09);
  }
  cam.updateProjectionMatrix();
}

/* ---------- map ---------- */
const MS = .26, mapC = document.createElement('canvas'); const mapXY = (x, z) => [(x - BX[0]) * MS, (z + BX[3]) * MS];
function paintMap() {
  mapC.width = (BX[2] - BX[0]) * MS | 0; mapC.height = (BX[3] - BX[1]) * MS | 0; const c = mapC.getContext('2d'); c.fillStyle = '#f0e7d3'; c.fillRect(0, 0, mapC.width, mapC.height);
  const col = { 0: '#7fb9c9', 1: '#7fb9c9', 2: '#ecd49a', 3: '#b9cf92', 4: '#98b878', 5: '#c9cf98', 6: '#ddd2be' }; for (const t of [2, 6, 5, 3, 4, 0, 1]) { c.fillStyle = col[t]; for (const a of AREAS) if (a.t === t) { c.beginPath(); for (const r of a.r) { r.forEach((v, i) => { const [x, y] = mapXY(v.x, -v.y); c[i ? 'lineTo' : 'moveTo'](x, y); }); c.closePath(); } c.fill('evenodd'); } }
  c.lineCap = c.lineJoin = 'round'; const S = [['#e0a21a', 4.6], ['#f2c84b', 3.6], ['#ffffff', 2.8], ['#ffffff', 1.5], ['#fffaf0', 1.1], ['#fffaf0', 1]]; for (let k = 5; k >= 0; k--) { c.strokeStyle = S[k][0]; c.lineWidth = S[k][1]; c.beginPath(); for (const e of EDGES) if (e.c === k) for (let i = 0; i < e.n; i++) { const [x, y] = mapXY(e.x[i], e.z[i]); c[i ? 'lineTo' : 'moveTo'](x, y); } c.stroke(); }
  c.strokeStyle = '#8a7f76'; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.beginPath(); for (let i = 0; i < MRTS.n; i++) { const [x, y] = mapXY(MRTS.x[i], MRTS.z[i]); c[i ? 'lineTo' : 'moveTo'](x, y); } c.stroke(); c.setLineDash([]);
}
const found = new Set(store.get('found', []));
function mini() {
  const cv = $('mini'), w = cv.width, c = cv.getContext('2d'), z = 1.75; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#7fb9c9'; c.fillRect(0, 0, w, w); c.translate(w / 2, w * .6); c.scale(z, z); c.rotate(P.yaw - Math.PI); const [x, y] = mapXY(P.x, P.z); c.translate(-x, -y); c.drawImage(mapC, 0, 0);
  for (const l of LM) { const [a, b] = mapXY(l.x, l.z); if (Math.hypot(a - x, b - y) > 90) continue; c.beginPath(); c.arc(a, b, 3.4, 0, 7); c.fillStyle = found.has(l.n) ? '#0b6e3b' : '#c8261d'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.stroke(); }
  c.setTransform(1, 0, 0, 1, w / 2, w * .6); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fillStyle = '#111'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
}
/* big map: scroll to zoom, drag to move, click to go there */
const MV = { k: 0, x: 0, z: 0 }, minK = () => { const b = $('big').parentElement.getBoundingClientRect(); return Math.min(b.width / (BX[2] - BX[0]), b.height / (BX[3] - BX[1])); };
function openMap() { MV.k = Math.max(minK() * 2.6, .16); MV.x = P.x; MV.z = P.z; bigMap(); }
function bigMap() {
  const cv = $('big'), b = cv.parentElement.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2), W = b.width, H = b.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * q; cv.height = H * q; const k = MV.k = clamp(MV.k, minK(), 4);
  MV.x = clamp(MV.x, BX[0], BX[2]); MV.z = clamp(MV.z, -BX[3], -BX[1]); const c = cv.getContext('2d'), X = x => (x - MV.x) * k + W / 2, Y = z => (z - MV.z) * k + H / 2, see = (x, z, m = 60) => { const a = X(x), d = Y(z); return a > -m && a < W + m && d > -m && d < H + m; }; c.scale(q, q);
  c.fillStyle = '#f0e7d3'; c.fillRect(0, 0, W, H); c.fillStyle = '#7fb9c9'; c.fillRect(X(BX[2]) - 1, 0, W * 9, H); c.drawImage(mapC, X(BX[0]), Y(-BX[3]), mapC.width / MS * k, mapC.height / MS * k); c.lineCap = c.lineJoin = 'round';
  if (k > .3) for (const [edge, C] of [[1, ['#b57f10', '#c99a24', '#b9ab92', '#cbbfa8', '#cbbfa8', '#cbbfa8']], [0, ['#efb42a', '#f7d566', '#ffffff', '#ffffff', '#ffffff', '#fffaf0']]]) for (let n = 5; n >= 0; n--) { c.strokeStyle = C[n]; c.beginPath(); for (const e of EDGES) { if (e.c !== n || !(see(e.x[0], e.z[0], 90 + e.len * k))) continue; for (let i = 0; i < e.n; i++) c[i ? 'lineTo' : 'moveTo'](X(e.x[i]), Y(e.z[i])); } c.lineWidth = Math.max([5, 4, 3, 2, 1.6, 1.4][n], [13, 10, 8, 6, 5, 4.5][n] * k) + edge * 2; c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; const put = [], fits = (x, y, w, h) => { if (put.some(p => Math.abs(p[0] - x) < (p[2] + w) / 2 && Math.abs(p[1] - y) < (p[3] + h) / 2)) return false; put.push([x, y, w, h]); return true; };
  const say = (t, x, y, f, col, halo = 4) => { c.font = f; c.lineWidth = halo; c.strokeStyle = '#fffaf0'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
  for (const l of LM) if (see(l.x, l.z)) { const x = X(l.x), y = Y(l.z); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = found.has(l.n) ? '#0b6e3b' : '#c8261d'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); if (k > .14 && fits(x, y + 16, l.n.length * 7.4, 34)) say(l.n, x, y + 17, '700 14px "Anek Tamil",sans-serif', '#8a1712'); }
  if (k < .5) for (const h of HOODS) if (see(h.x, h.z) && fits(X(h.x), Y(h.z), h.n.length * 8, 20)) say(h.n, X(h.x), Y(h.z), '700 15px "Anek Tamil",sans-serif', '#4a4238');
  const maxC = k > .9 ? 5 : k > .5 ? 3 : k > .28 ? 2 : 0; if (k > .14) for (const e of LABELS) { if (e.c > maxC || !see(e.x[0], e.z[0], 200)) continue; const t = CITY.names[e.nm][0], w = t.length * 7.2; if (e.run * k < w * .75) continue; along(e, e.len / 2, _o); const x = X(_o.x), y = Y(_o.z); let a = Math.atan2(_o.dz, _o.dx); if (Math.abs(a) > Math.PI / 2) a += Math.PI; if (!fits(x, y, w * Math.abs(Math.cos(a)) + 18, w * Math.abs(Math.sin(a)) + 18)) continue; c.save(); c.translate(x, y); c.rotate(a); say(t, 0, 0, '600 14px "Anek Tamil",sans-serif', '#2c2822'); c.restore(); }
  c.save(); c.translate(X(P.x), Y(P.z)); c.rotate(Math.PI - P.yaw); c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fillStyle = '#111'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#ffc400'; c.stroke(); c.restore();
}
/* total length of each named street, so names only show where they fit */
const LABELS = (() => { const L = {}; for (const e of EDGES) if (e.nm >= 0) L[e.nm] = (L[e.nm] || 0) + e.len; return EDGES.filter(e => e.nm >= 0 && e.len > 12).map(e => Object.assign(e, { run: Math.min(L[e.nm], e.len * 3) })).sort((a, b) => a.c - b.c || b.len - a.len); })();
/* nearest named street for lanes the map has no name for */
const OFFN = new Int32Array(EDGES.length).fill(-1);
{ let q = []; for (const e of EDGES) if (e.nm >= 0) { OFFN[e.i] = e.nm; q.push(e); } while (q.length) { const n = []; for (const e of q) for (const v of [e.a, e.b]) for (const [f] of NODES[v]) if (OFFN[f.i] < 0) { OFFN[f.i] = OFFN[e.i]; n.push(f); } q = n; } }
function streetAt(x, z, y = 0) {
  let h = HOODS[0], bd = 1e9; for (const q of HOODS) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; h = q; } } const r = nearRoad(x, z, y);
  if (areaAt(x, z) === 2 && (!r || r.out > 3)) return { en: 'On the beach', ta: 'கடற்கரை', sub: h.n }; if (!r || r.out > 30) return { en: 'Open ground', ta: '', sub: h.n };
  const nm = r.e.nm >= 0 ? r.e.nm : INFN[r.e.i]; if (nm >= 0) return { en: CITY.names[nm][0], ta: CITY.names[nm][1], sub: h.n }; const o = OFFN[r.e.i]; return { en: o >= 0 ? 'Unnamed road near ' + CITY.names[o][0] : 'Unnamed road', ta: '', sub: h.n };
}
{
  const cv = $('big'), tip = $('tip'); let d = null, moved = 0; const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - b.width / 2) / MV.k + MV.x, (e.clientY - b.top - b.height / 2) / MV.k + MV.z, e.clientX - b.left, e.clientY - b.top]; };
  const zoomBy = (f, x, z) => { const k0 = MV.k; MV.k = clamp(k0 * f, minK(), 4); const g = 1 - k0 / MV.k; MV.x += (x - MV.x) * g; MV.z += (z - MV.z) * g; bigMap(); };
  cv.onpointerdown = e => { d = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (d) { const dx = e.clientX - d[0], dy = e.clientY - d[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { MV.x -= dx / MV.k; MV.z -= dy / MV.k; bigMap(); tip.hidden = true; } d = [e.clientX, e.clientY]; if (moved > 6) return; } const [x, z, a, b] = at(e), s = streetAt(x, z); tip.hidden = false; tip.textContent = s.en + ', ' + s.sub; tip.style.left = clamp(a, 110, Math.max(110, cv.clientWidth - 110)) + 'px'; tip.style.top = b + 'px'; };
  cv.onpointerup = e => { if (d && moved <= 6) { const [x, z] = at(e); teleport(x, z); } d = null; }; cv.onpointercancel = () => d = null; cv.onpointerleave = () => tip.hidden = true;
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = at(e); zoomBy(e.deltaY < 0 ? 1.25 : .8, x, z); }, { passive: false }); $('zin').onclick = () => zoomBy(1.6, MV.x, MV.z); $('zout').onclick = () => zoomBy(.625, MV.x, MV.z);
  /* the small round map is clickable too */
  $('mini').onclick = e => { const m = $('mini'), b = m.getBoundingClientRect(), f = m.width / b.width / 1.75 / MS, u = (e.clientX - b.left - b.width / 2) * f, v = (e.clientY - b.top - b.height * .6) * f, a = P.yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); teleport(P.x + u * c + v * s, P.z - u * s + v * c); };
}
/* lands on the exact spot on open beach, otherwise on the street closest to the click */
function teleport(x, z) {
  x = clamp(x, BX[0] + 60, BX[2] - 60); z = clamp(z, -BX[3] + 60, -BX[1] - 60); show(null); cruise = false; $('fade').className = 'on';
  setTimeout(() => { const sand = areaAt(x, z) === 2, r = nearRoad(x, z, 0, 5, 1); dropAt(x, z, null, 5); if (sand && (!r || r.out > 6)) { P.x = x; P.z = z; P.y = 0; } streamChunks(P.x, P.z, 400); if (sand) hitWalls(P, 1.2); camYaw = P.yaw; orb.a = orb.b = 0; hudT = 0; for (const c of cars) { c.on = false; if (Math.random() < density) spawnCar(c, P.x, P.z, true); } $('fade').className = ''; toast(streetAt(P.x, P.z, P.y).en); }, 260);
}

/* street name boards on posts at the junctions around you. They turn to face you and skip the street you are on */
const JN = []; NODES.forEach(L => { if (L.length < 3) return; const [e, d] = L[0], k = d > 0 ? 0 : e.n - 1; if (L.some(q => q[0].nm >= 0 && !q[0].fly)) JN.push({ x: e.x[k], z: e.z[k], L }); });
const BOARDS = Array.from({ length: 12 }, () => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 160; const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const g = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); b.position.set(0, 3.3, .07); const p = new Maker(); p.cyl(.05, .06, 3.9, 0, 1.95, 0, '#8c9094', 6); g.add(b, p.mesh()); g.visible = false; scene.add(g); return { g, cv, t, nm: -1 }; });
let boardT = 0;
function stepBoards(dt) {
  for (const b of BOARDS) if (b.g.visible) b.g.rotation.y = Math.atan2(cam.position.x - b.g.position.x, cam.position.z - b.g.position.z); if ((boardT -= dt) > 0) return; boardT = .4;
  const me = nearRoad(P.x, P.z, P.y), cur = me ? me.e.nm : -1, want = []; for (const n of JN) { const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz); if (d > 130 || dx * P.fx + dz * P.fz < -12) continue; const had = new Set([cur]); for (const [e, s] of n.L) { if (e.nm < 0 || e.fly || had.has(e.nm)) continue; had.add(e.nm); const w = Math.max(...n.L.map(q => q[0].w)) / 2 + 1.5; if (e.len < 4) continue; along(e, s > 0 ? Math.min(w, e.len / 2) : e.len - Math.min(w, e.len / 2), _o); const o = e.w / 2 + .55; want.push({ d, nm: e.nm, x: _o.x - _o.dz * o, z: _o.z + _o.dx * o }); } }
  want.sort((a, b) => a.d - b.d); const keep = []; for (const w of want) { if (keep.length >= BOARDS.length) break; if (!keep.some(k => k.nm === w.nm && Math.hypot(k.x - w.x, k.z - w.z) < 45)) keep.push(w); }
  const free = BOARDS.filter(b => { const i = keep.findIndex(k => k.nm === b.nm && k.x === b.g.position.x && k.z === b.g.position.z); if (i >= 0) { keep.splice(i, 1); return false; } b.g.visible = false; return true; });
  for (const w of keep) { const b = free.pop(); if (!b) break; b.g.position.set(w.x, 0, w.z); b.g.visible = true; if (b.nm !== w.nm) { b.nm = w.nm; const c = b.cv.getContext('2d'), [en, ta] = CITY.names[w.nm]; c.fillStyle = '#0b6a3c'; c.fillRect(0, 0, 640, 160); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(9, 9, 622, 142); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (ta) { c.font = '600 46px "Anek Tamil",sans-serif'; c.fillText(ta, 320, 50, 590); } c.font = `750 ${ta ? 58 : 70}px "Anek Tamil",sans-serif`; c.fillText(en, 320, ta ? 109 : 84, 590); b.t.needsUpdate = true; } }
}

/* ---------- screens ---------- */
let toastT = 0; function toast(s) { $('toast').textContent = s; $('toast').className = 'on'; toastT = 2.6; }
let cardT = 0, sign = '', bellT = 0;
function hud(dt) {
  $('kmh').textContent = Math.round(Math.abs(P.sp) * 3.6); if ((toastT -= dt) < 0) $('toast').className = ''; if ((cardT -= dt) < 0) $('card').className = '';
  hudT -= dt; if (hudT > 0) return; hudT = .25; mini(); stepPhoto(.25); const s = streetAt(P.x, P.z, P.y); if (sign !== s.en + s.sub) { sign = s.en + s.sub; $('sta').textContent = s.ta; $('sen').textContent = s.en; $('hood').textContent = s.sub + ', Chennai'; }
  for (const l of LM) { const d = Math.hypot(l.x - P.x, l.z - P.z); if (d < l.r && !found.has(l.n)) { found.add(l.n); store.set('found', [...found]); $('cta').textContent = l.ta; $('cen').textContent = l.n; $('cfa').textContent = l.f; $('cnt').textContent = found.size + ' of ' + LM.length + ' landmarks found'; $('card').className = 'on'; cardT = 7; Snd.bell(); setTimeout(() => Snd.bell(), 500); break; } }
}
let hudT = 0;
/* Real street: Google Street View beside the game, following the rider. claude.ai blocks other sites inside a page, so there the button opens Google Maps in a new tab. */
const EMBED = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|.+\.github\.io)$/.test(location.hostname); let photoOn = false, shot = null, nextShot = null, shotT = 0, inPhoto = false;
const latlon = (x, z) => (LAT0 - z / KY).toFixed(6) + ',' + (LON0 + x / KX).toFixed(6);
const mapUrl = () => `https://www.google.com/maps/@?api=1&map_action=map&center=${encodeURIComponent(latlon(P.x, P.z))}&zoom=19&basemap=satellite`;
function setPhoto(on, save) { photoOn = on && EMBED; if (save) store.set('photo', photoOn); document.body.classList.toggle('photo', photoOn); $('photo').hidden = !photoOn; $('real').textContent = !EMBED ? 'See on Google Maps' : photoOn ? 'Hide real street' : 'Real street'; if (!photoOn) { $('shots').replaceChildren(); shot = nextShot = null; } shotT = 0; size(); }
function stepPhoto(dt) {
  if (!photoOn) return; shotT -= dt; if (document.activeElement && document.activeElement.tagName === 'IFRAME') { if (inPhoto) return; document.activeElement.blur(); window.focus(); }
  if (nextShot || shotT > 0) return; const lead = clamp(P.sp, 0, 20) * 1.5, x = P.x + P.fx * lead, z = P.z + P.fz * lead, h = (540 - P.yaw * 180 / Math.PI) % 360, turn = shot ? Math.abs(((h - shot.h) % 360 + 540) % 360 - 180) : 999;
  if (shot && Math.hypot(x - shot.x, z - shot.z) < 25 && turn < 35) return;
  const f = document.createElement('iframe'), me = { f, x, z, h }; f.title = 'Google Street View'; f.src = `https://maps.google.com/maps?layer=c&cbll=${latlon(x, z)}&cbp=12,${Math.round((h + 360) % 360)},0,0,0&output=svembed`; nextShot = me; shotT = 3.5;
  const done = () => { if (nextShot !== me) return; nextShot = null; f.className = 'on'; const old = shot; shot = me; if (old) setTimeout(() => old.f.remove(), 450); };
  f.onload = () => setTimeout(done, 1300); setTimeout(() => { if (nextShot === me) { nextShot = null; f.remove(); shotT = 6; } }, 15000); $('shots').append(f);
}
function show(id) { for (const s of ['start', 'pause', 'mapv']) $(s).hidden = s !== id; $('hud').hidden = !!id && id !== 'mapv'; mode = id === 'start' ? 'menu' : id ? 'pause' : 'ride'; P.live = mode === 'ride'; if (id === 'mapv') { openMap(); list(); $('mapx').focus(); } if (id === 'pause') { syncPause(); $('resume').focus(); } for (const k in keys) keys[k] = false; if (id) { cardT = toastT = 0; $('card').className = $('toast').className = ''; } }
const radios = (id, name, items, cur, fn) => { $(id).innerHTML = items.map(o => `<label><input type="radio" name="${name}" value="${o.v}" id="${name}-${o.v}" ${o.v === cur ? 'checked' : ''}><span>${o.h}</span></label>`).join(''); $(id).onchange = e => fn(e.target.value); };
const saveOpt = () => store.set('opt', opt);
function gotoArea(id) { opt.area = id; saveOpt(); const s = STARTS.find(q => q.id === id), [x, z] = geo(...s.p); dropAt(x, z, s.h === 0 ? Math.PI : Math.PI - s.h); streamChunks(P.x, P.z, 500); for (const c of cars) { c.on = false; if (Math.random() < density) spawnCar(c, P.x, P.z, true); } for (const w of walkers) { w.on = false; w.init = 0; } }
const times = Object.keys(TIMES).map(t => ({ v: t, h: t }));
function pickTime(t) { opt.time = t; saveOpt(); setTime(t); } function pickRain(r) { opt.rain = rainOn = r; saveOpt(); }
function syncPause() { radios('ptime', 'ptime', times, opt.time, pickTime); $('prain').checked = rainOn; $('psound').checked = Snd.on; $('ptraf').value = density; radios('pride', 'pride', Object.keys(RIDES).map(k => ({ v: k, h: RIDES[k].n })), P.kind, k => { opt.ride = k; saveOpt(); setRide(k); }); }
function list() { $('lms').innerHTML = LM.map((l, i) => `<li><button data-i="${i}" class="${found.has(l.n) ? 'f' : ''}"><b>${esc(l.n)}</b><span lang="ta">${esc(l.ta)}</span></button></li>`).join(''); $('mcount').textContent = found.size + ' of ' + LM.length + ' found'; }
$('lms').onclick = e => { const b = e.target.closest('button'); if (b) { const l = LM[b.dataset.i]; teleport(l.x, l.z); } };
function begin() { if (!ready) return; Snd.start(); show(null); setPhoto(store.get('photo', true)); $('go').blur(); $('help').className = 'on'; setTimeout(() => $('help').className = '', 9000); }
function nextTime() { const k = Object.keys(TIMES); pickTime(k[(k.indexOf(opt.time) + 1) % 4]); toast(opt.time); }
function horn() { Snd.horn(P.kind); for (const c of cars) if (c.on) { const dx = c.x - P.x, dz = c.z - P.z, f = dx * P.fx + dz * P.fz; if (f > 0 && f < 32 && Math.abs(dx * P.fz - dz * P.fx) < 4 && c.fx * P.fx + c.fz * P.fz > .3) c.hurry = 3; } }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (mode === 'menu') { if (k === 'Enter' && e.target.id !== 'go') begin(); return; }
  if (k === 'Escape' || k === 'KeyP') { show(mode === 'ride' ? 'pause' : null); e.preventDefault(); return; } if (k === 'KeyM') { show(mode === 'ride' ? 'mapv' : null); return; } if (mode !== 'ride') return;
  if (/^(Arrow|Space)/.test(k)) e.preventDefault(); keys[k] = true; if (e.repeat) return;
  if (k === 'KeyH') horn(); if (k === 'KeyG') $('real').click(); if (k === 'KeyV') { view = (view + 1) % 3; toast(['Behind', 'Rider’s eyes', 'From above'][view]); } if (k === 'KeyT') nextTime(); if (k === 'KeyR') { pickRain(!rainOn); toast(rainOn ? 'Rain' : 'Rain stopped'); } if (k === 'KeyF') rescue('Back on the road'); if (k === 'KeyN') { Snd.mute(!Snd.on); toast(Snd.on ? 'Sound on' : 'Sound off'); } if (k === 'KeyC') { cruise = !cruise; lead = null; toast(cruise ? 'Cruising. Sit back and look around.' : 'Cruise off'); }
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') show('pause'); });
{ const v = $('view'); let d = null; v.onpointerdown = e => { d = [e.clientX, e.clientY]; v.setPointerCapture(e.pointerId); }; v.onpointermove = e => { if (!d || mode !== 'ride') return; orb.a -= (e.clientX - d[0]) * .006; orb.b = clamp(orb.b + (e.clientY - d[1]) * .004, -.3, 1.2); orb.t = 1.6; d = [e.clientX, e.clientY]; }; v.onpointerup = v.onpointercancel = () => d = null; v.addEventListener('wheel', e => { zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * .08), .6, 2.6); }, { passive: true }); }
for (const b of document.querySelectorAll('#touch button')) { const set = v => e => { e.preventDefault(); keys[b.dataset.k] = v; }; b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false); b.oncontextmenu = e => e.preventDefault(); }
$('real').onclick = e => { if (EMBED) { e.preventDefault(); setPhoto(!photoOn, true); } else $('real').href = mapUrl(); }; $('photo').onpointerenter = () => inPhoto = true; $('photo').onpointerleave = () => { inPhoto = false; if (document.activeElement.tagName === 'IFRAME') document.activeElement.blur(); window.focus(); }; $('go').onclick = begin; $('resume').onclick = () => show(null); $('pmap').onclick = () => show('mapv'); $('mapx').onclick = () => show(null); $('phome').onclick = () => { cruise = false; $('hud').hidden = true; setPhoto(false); startScreen(); show('start'); }; $('bmenu').onclick = () => show('pause'); $('bmap').onclick = () => show('mapv'); $('prain').onchange = e => pickRain(e.target.checked); $('psound').onchange = e => Snd.mute(e.target.checked); $('ptraf').oninput = e => { density = +e.target.value; store.set('density', density); let n = 0; for (const c of cars) if (c.on && ++n > cars.length * density) c.on = false; }; $('rain').onchange = e => pickRain(e.target.checked); addEventListener('resize', () => { if (!$('mapv').hidden) bigMap(); });
function startScreen() {
  radios('areas', 'area', STARTS.map(s => ({ v: s.id, h: `<b>${esc(s.n)}</b><i lang="ta">${esc(s.ta)}</i><small>${esc(s.d)}</small>` })), opt.area, gotoArea); radios('rides', 'ride', Object.keys(RIDES).map(k => ({ v: k, h: RIDES[k].n })), P.kind, k => { opt.ride = k; saveOpt(); setRide(k); }); radios('times', 'time', times, opt.time, pickTime); $('rain').checked = rainOn;
}

/* ---------- main loop ---------- */
let ready = false, last = 0, slow = 0, frames = 0;
function step(dt) {
  tGame += dt; U.uT.value = tGame; stepSky(dt); if (mode === 'ride') { drive(dt); hud(dt); stepBoards(dt); } if (mode !== 'pause') { stepTraffic(dt, P); stepLife(dt, P, tGame); stepTrain(dt); }
  poseBody(dt); camera(dt); streamChunks(P.x + P.fx * 60, P.z + P.fz * 60, 5);
  const c = cam.position; sky.position.copy(c); baseGround.position.set(Math.round(c.x / 50) * 50, 0, Math.round(c.z / 50) * 50); baseGround.updateMatrix(); const f = 45, q = 95 * 2 / 2048 * 8, sx = Math.round((P.x + Math.sin(camYaw) * f) / q) * q, sz = Math.round((P.z + Math.cos(camYaw) * f) / q) * q; sun.target.position.set(sx, 0, sz); sun.position.copy(skyU.sunD.value).multiplyScalar(210).add(sun.target.position);
  rain.visible = rainAmt > .02; rain.material.uniforms.c.value.copy(c); rain.material.uniforms.a.value = rainAmt; U.uHead.value = smooth(.45, 1, U.uNight.value); U.uHP.value.set(P.x + P.fx * P.L * .5, P.y + .95, P.z + P.fz * P.L * .5); U.uHD.value.set(P.fx, -.07, P.fz).normalize();
  beam.rotation.y = tGame * .7; beam.material.opacity = U.uNight.value * .16; beam.visible = U.uNight.value > .5;
  const sea = clamp(1 - (2100 + (-P.z) * .055 - P.x) / 700, 0, 1); Snd.tick(P, thr, sea * .5); for (const [x, z, k] of honks.splice(0)) { const d = Math.hypot(x - P.x, z - P.z); if (P.live) Snd.horn(['bike', 'auto', 'bus'][k], .1 / (1 + d * d * .004)); }
}
const beam = new THREE.Mesh(new THREE.ConeGeometry(16, 330, 12, 1, true).translate(0, -165, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.set(...BEAM); scene.add(beam);
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); step(dt); renderer.render(scene, cam);
  if (raw > 0 && raw < .3) { slow = lerp(slow, raw, .02); if (++frames > 150 && slow > .027) { frames = 0; if (dpr > .75) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); size(); } else if (viewR > 520) viewR = 520; } }
}
(async () => {
  const bar = p => $('bar').style.width = p + '%'; bar(35); try { await Promise.race([Promise.all([document.fonts.load('700 40px "Anek Tamil"', 'டீ கடை'), document.fonts.load('800 40px "Anek Tamil"', 'TEA')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  paintSigns(renderer.capabilities.getMaxAnisotropy()); paintMap(); density = store.get('density', .85); rainOn = !!opt.rain; if (!TIMES[opt.time]) opt.time = 'Evening'; if (!RIDES[opt.ride]) opt.ride = 'bike'; if (!STARTS.some(s => s.id === opt.area)) opt.area = 'marina'; setTime(opt.time, true); setRide(opt.ride); bar(60); await new Promise(r => setTimeout(r, 20)); gotoArea(opt.area); startScreen(); bar(100); ready = true; $('go').disabled = false; $('go').textContent = 'Start riding'; $('load').hidden = true; requestAnimationFrame(t => { last = t; loop(t); });
})();
window.GAME = { P, opt, step, cars, renderer, cam, scene, show, begin, teleport, dropAt, keys, setView: v => view = v, cruise: v => { cruise = v; lead = null; }, chunks, info: () => ({ ...renderer.info.render, slow, dpr }) };
