/* The ride: controls, camera, signs on screen, map and menus. */
const STARTS = [
  { id: 'besant', n: 'Besant Nagar', ta: 'பெசன்ட் நகர்', d: 'Elliot’s Beach and leafy avenues', p: [12.998075, 80.270749], h: 3.25 },
  { id: 'adyar', n: 'Adyar', ta: 'அடையாறு', d: 'Flyover, river bridge, big trees', p: [13.004575, 80.257052], h: .19 },
  { id: 'marina', n: 'Marina', ta: 'மெரினா', d: 'The long beach road to Napier Bridge', p: [13.055050, 80.281580], h: .19 },
  { id: 'mylapore', n: 'Mylapore', ta: 'மயிலாப்பூர்', d: 'Temple tower and narrow streets', p: [13.032839, 80.271112], h: 3.35 },
  { id: 'annasalai', n: 'Anna Salai', ta: 'அண்ணா சாலை', d: 'Mount Road, LIC and old shopfronts', p: [13.062310, 80.263190], h: .87 },
  { id: 'central', n: 'Central', ta: 'சென்ட்ரல்', d: 'Red station, white Ripon Building', p: [13.081567, 80.273639], h: 1.4 }
];
const RIDES = { bike: { n: 'Motorbike', top: 31, acc: 8, L: 2.1, W: .8, turn: 2.1, rv: 3.4, bk: 10, cam: 5.6, ch: 2.5, r: .5 }, auto: { n: 'Auto', top: 17, acc: 4.6, L: 2.7, W: 1.35, turn: 2, rv: 4, bk: 8.5, cam: 6, ch: 2.7, r: .75 }, car: { n: 'Car', top: 38, acc: 7, L: 4, W: 1.75, turn: 1.7, rv: 5.5, bk: 10.5, cam: 7, ch: 2.7, r: .95 } };
const opt = store.get('opt', { area: 'marina', ride: 'bike', time: 'Evening', rain: false });
/* the rider */
const P = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, dir: 0, sp: 0, fx: 0, fz: 1, L: 2, W: 1, kind: 'bike', steer: 0, lean: 0, slide: 0, live: false, pitch: 0 };
const bodies = {};
function makeBody(k) {
  const g = new THREE.Group(), tilt = new THREE.Group(), v = { bike: 'bike', auto: 'auto', car: 'hatch' }[k], m = vehSet(v, 1); g.add(tilt); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, lin(k === 'car' ? '#8e1a14' : '#ffffff')); m.count = 1; tilt.add(m); for (const r of k === 'bike' ? ['me'] : k === 'auto' ? ['auto'] : []) { const q = People.set(PEOPLE.ride[r][0], 1, false); q.setMatrixAt(0, new THREE.Matrix4()); q.aP.setXY(0, 0, .37); q.count = 1; tilt.add(q); g.userData = { rider: q }; }
  for (const q of tilt.children) { q.onBeforeShadow = (r, o, cm, sc) => { q.count = sc === sun2.shadow.camera ? 0 : 1; }; q.onAfterShadow = () => { q.count = inside() ? 0 : 1; }; }
  g.userData = { ...g.userData, tilt, m, roll: 0, r: k === 'bike' ? .3 : k === 'auto' ? .23 : .31, st: 0 }; scene.add(g); g.visible = false; return g;
}
/* seat view: 1. Remembered between visits */
const inside = () => view === 1 && mode !== 'menu';
function setView(v) { view = v; store.set('view', v); Ride.S.fresh = 1; orb.a = orb.b = 0; }
function setRide(k) { P.kind = k; Ride.S.fresh = 1; P.L = RIDES[k].L; P.W = RIDES[k].W; for (const q in bodies) bodies[q].visible = false; bodies[k] = bodies[k] || makeBody(k); bodies[k].visible = true; }
function dropAt(x, z, yaw, maxC = 3) {
  const r = nearRoad(x, z, 0, maxC, 6) || nearRoad(x, z, 0, 5, 9); if (!r) return; along(r.e, r.s, _o); let dx = _o.dx, dz = _o.dz; if (!r.e.ow && yaw !== null && dx * Math.sin(yaw) + dz * Math.cos(yaw) < 0) { dx = -dx; dz = -dz; }
  const o = r.e.ow ? 0 : r.e.w * .24; P.x = _o.x + dz * o; P.z = _o.z - dx * o; P.y = r.h; P.yaw = P.dir = Math.atan2(dx, dz); P.sp = P.vy = P.slide = P.th = P.br = P.steer = P.lean = P.acc = 0; P.fx = dx; P.fz = dz; lead = null; camYaw = P.yaw; P.ck = 1; safe = [P.x, P.z, P.yaw];
  for (const c of cars) if (Math.hypot(c.x - P.x, c.z - P.z) < 14) c.on = false;
}
let safe = [0, 0, 0], lead = null, cruise = false, view = clamp(store.get('view', 1) | 0, 0, 2), orb = { a: 0, b: 0, t: 0 }, zoom = 1, mode = 'menu', shake = 0, shT = 0, glance = 0, tGame = 0, camYaw = 0, wet = 0;
const keys = {};
function drive(dt) {
  if (P.wash) return;
  const R = RIDES[P.kind]; let th = (keys.KeyW || keys.ArrowUp ? 1 : 0), br = (keys.KeyS || keys.ArrowDown ? 1 : 0), st = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0); const hb = keys.Space;
  if (cruise) {
    if (th || br || st) { cruise = false; lead = null; toast('You have the handlebars'); } else {
      if (!lead) { const r = nearRoad(P.x, P.z, P.y, 4, 3); if (r) { along(r.e, r.s, _o); const d = r.e.ow || _o.dx * P.fx + _o.dz * P.fz > 0 ? 1 : -1; lead = { e: r.e, d, s: d > 0 ? r.s : r.e.len - r.s, t: { W: 1, L: 2 }, off: 0, push: 0, q: [], pe: null }; } }
      if (lead) {
        const look = 5 + P.sp * .7; let g = 0; for (; ;) { lead.off = lead.e.ow ? 0 : lead.e.w * .22; poseOn(lead, _o); if (Math.hypot(_o.X - P.x, _o.Z - P.z) > look || g++ > 60) break; lead.s += .6; if (lead.s > lead.e.len) { const n = nextEdge(lead.e, lead.d, false, true) || (lead.e.ow ? null : [lead.e, -lead.d]); if (!n) { lead = null; break; } lead.s = 0; lead.e = n[0]; lead.d = n[1]; } }
        if (lead) { let a = Math.atan2(_o.X - P.x, _o.Z - P.z) - P.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); st = clamp(a * 2.4, -1, 1); P.t = R; const me = { x: P.x, z: P.z, y: P.y, fx: P.fx, fz: P.fz, t: { L: R.L, W: R.W } }; const want = Math.min([12.5, 11, 9, 6, 4.5][lead.e.c] * (1 - Math.min(.65, Math.abs(a) * 1.1)), ahead(me, cars, null, 3 + P.sp * 1.2), ahead(me, cows, null, 4 + P.sp)); P.wait = want < .6 ? (P.wait || 0) + dt : 0; if (P.wait > 4) { const b = me.block; if (b && b.on) { horn(); b.hurry = 3; } P.wait = 0; } if (P.sp < want) th = .7; else if (P.sp > want + .8) br = .7; }
      }
    }
  }
  const go = (v, to, up, dn) => v + clamp(to - v, -dn * dt, up * dt); P.th = go(P.th || 0, th, 2.4, 6); P.br = go(P.br || 0, br, 3.6, 7); P.hb = go(P.hb || 0, hb ? 1 : 0, 4, 8);
  P.steer = lerp(P.steer, st, 1 - Math.exp(-dt * (st ? 9 - Math.min(4, Math.abs(P.sp) * .14) : 11)));
  const road = nearRoad(P.x, P.z, P.y), off = !road || road.out > 1.9, top = P.y < -1.2 ? R.top * .16 : off ? R.top * (offT === 2 ? .5 : offT === 0 || offT === 1 ? .22 : .62) : R.top * (1 - rainAmt * .08);
  /* pull and brake build up over a few tenths of a second, and both ease off as the wheels come to rest */
  const s0 = Math.abs(P.sp), ease = .3 + .7 * smooth(0, 2.2, s0); let a = 0; P.held = br && s0 < .12 ? (P.held || 0) + dt : br && P.sp < 0 ? P.held || 0 : 0;
  if (P.th > 0) a += P.sp < -.05 ? R.bk * P.th : R.acc * P.th * Math.max(0, 1 - P.sp / top) * (.55 + .45 * smooth(0, 3, s0));
  if (P.br > 0) { if (P.sp > .05) a -= R.bk * P.br * ease; else if (P.held > .22 || P.sp < -.05) a -= P.sp > -R.rv ? 2.6 * P.br : 0; }
  if (P.hb > 0) a -= Math.sign(P.sp) * 7.5 * P.hb * ease; a -= P.sp * .035 + Math.sign(P.sp) * (1 - P.th) * (th && P.sp < 0 ? 0 : .9) * ease; if (off && P.sp > top) a -= Math.min(14, 3 + (P.sp - top) * 2.2);
  a -= Math.sign(P.sp) * Math.abs(P.steer) * 1.5 * smooth(4, 14, s0); /* a hard corner costs a little speed, but not at walking pace in narrow streets */
  const was = P.sp; P.sp += a * dt; P.acc = lerp(P.acc || 0, Math.abs(P.sp) < .1 && !P.th ? 0 : a, Math.min(1, dt * 8)); if (!th && Math.abs(P.sp) < .1 && !(P.held > .22)) P.sp = 0; if ((hb || br && was > 0 || th && was < 0) && was * P.sp < 0) P.sp = 0; thr = P.th;
  const oyaw = P.yaw, odir = P.dir, v = Math.abs(P.sp), tr = R.turn * Math.min(1, v / 5) / (1 + v * v * .0034) * (hb ? 1.45 : 1); P.tr = tr; P.yaw += P.steer * tr * dt * Math.sign(P.sp || 1);
  const grip = (hb ? 2.2 : 9) * (1 - rainAmt * .45) * (off ? .8 : 1); let sl = P.yaw - P.dir; sl = Math.atan2(Math.sin(sl), Math.cos(sl)); P.dir += sl * Math.min(1, grip * dt); P.slide = Math.abs(sl);
  const ox = P.x, oz = P.z; P.x += Math.sin(P.dir) * P.sp * dt; P.z += Math.cos(P.dir) * P.sp * dt; P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw);
  /* flyovers: climb the ramp, stay between the parapets */
  let gy = floorAt(P.x, P.z, P.y); P.over = Math.max(0, (P.over || 0) - dt);
  if (blockedDeck(P.x, P.z, P.y)) { P.x = ox; P.z = oz; gy = floorAt(ox, oz, P.y); if (v > 3) bump(v * .5); P.sp *= -.2; }
  else if (P.y > .6 && !P.over) { const all = decksAt(P.x, P.z), on = all.filter(d => d.h > .7 && (!d.bw || d.wet) && Math.abs(d.h - P.y) < .9 && d.d < d.hw + .6), lim = d => d.tw ? d.hw + .3 : d.hw - R.W / 2 - (d.bw ? .3 : .15); if (on.length && !all.some(d => d.d < lim(d) && Math.abs(d.h - P.y) < (d.h > .7 && (!d.bw || d.wet) ? .9 : .4))) { /* the road goes on past the end of the bridge: not off the side */ const q = on.sort((a, b) => (a.d - a.hw) - (b.d - b.hw))[0], nx = (P.x - q.px) / q.d, nz = (P.z - q.pz) / q.d, out = (Math.sin(P.dir) * nx + Math.cos(P.dir) * nz) * P.sp; if (out > 4.5) { P.over = 1.2; P.vy = 3.4; P.y += .3; bump(out); Give.v = v; Give.burst(null, P, 7, .8); P.sp *= .8; } else { const k = lim(q) / q.d; P.x = q.px + (P.x - q.px) * k; P.z = q.pz + (P.z - q.pz) * k; P.sp *= 1 - dt * 1.5; } gy = Math.max(gy, floorAt(P.x, P.z, P.y)); } }
  if (P.y > gy + .05 || P.vy > 0) { P.vy -= 20 * dt; P.y = Math.max(gy, P.y + P.vy * dt); if (P.y === gy) P.vy = 0; } else { P.vy = 0; P.y = lerp(P.y, gy, Math.min(1, dt * 18)); }
  lowWalls(P, ox, oz, R, v);
  Give.v = v; if (P.y < 3) {
    for (const s of P.kind === 'car' ? [1.1, -1.1] : [.5, -.4]) { const q = { x: P.x + P.fx * s, z: P.z + P.fz * s }, bx = q.x, bz = q.z, n = hitWalls(q, R.r, P); if (n) { P.x += q.x - bx; P.z += q.z - bz; const into = -(Math.sin(P.dir) * n[0] + Math.cos(P.dir) * n[1]) * Math.sign(P.sp || 1); if (into > 0) { if (v * into > 2.5) bump(v * into); P.sp *= 1 - Math.min(.92, into * into * 1.1); let t = Math.atan2(-n[1], n[0]); if (Math.cos(t - P.yaw) < 0) t += Math.PI; let d = t - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1) { P.yaw += d * Math.min(1, dt * 5); P.dir = P.yaw; } } } }
    for (const q of PILLARS) { const dx = P.x - q[0], dz = P.z - q[1], d = Math.hypot(dx, dz), m = q[3] + R.r; if (d < m) { P.x = q[0] + dx / d * m; P.z = q[1] + dz / d * m; if (v > 3) bump(v * .6); P.sp *= .5; } }
  }
  MEET.drive(P, ox, oz, oyaw, odir, dt); bumpCars(P, ox, oz, oyaw, odir);
  /* water and the edge of the map */
  wet -= dt; if (wet < 0) { wet = .15; offT = areaAt(P.x, P.z); if (deepAt(P.x, P.z, P.y)) { wash(); return; } if (P.y > -.1 && P.sp > 1) safe = [P.x, P.z, P.yaw]; }
  if (P.x < BX[0] + 25 || P.x > BX[2] - 5 || -P.z < BX[1] + 25 || -P.z > BX[3] - 25) { P.x = clamp(P.x, BX[0] + 26, BX[2] - 6); P.z = clamp(P.z, -BX[3] + 26, -BX[1] - 26); P.sp *= .2; toast('End of the map. Turn around.'); }
}
/* low walls along canal roads whose deck is level with the street: a knock stops you, speed takes you over */
function lowWalls(P, ox, oz, R, v) {
  if (P.y > .75 || P.y < -.4 || P.over) return; let near = null;
  for (const s of P.kind === 'car' ? [1.2, -1.2] : [.7, -.6]) {
    const x = P.x + P.fx * s, z = P.z + P.fz * s, D = decksAt(x, z); if (!D.length) return; for (const d of D) {
      if (!d.bw || !d.wet || d.tw || d.h > .7 || d.hw - d.w < .1 || Math.abs(d.d - d.hw) > 1.6) continue; const e = d.e, k = d.k, ax = e.x[k + 1] - e.x[k], az = e.z[k + 1] - e.z[k]; const end = (d.px - e.x[0]) ** 2 + (d.pz - e.z[0]) ** 2 < .04 || (d.px - e.x[e.n - 1]) ** 2 + (d.pz - e.z[e.n - 1]) ** 2 < .04; if (end && Math.abs((x - d.px) * ax + (z - d.pz) * az) > .02 * Math.hypot(ax, az)) continue;
      near = near || decksAt(ox, oz); const was = near.find(q => q.e === e && Math.abs(q.k - k) < 2); if (!was || D.some(q => q !== d && q.d < q.hw - .4)) continue; const g = nearRoad(x, z, 0, 5, 0); if (g && g.e !== e && !g.e.bw && g.out < 1) continue;
      const inn = was.d < was.hw - .1, r = R.r * .55, o = inn ? d.d - (d.hw - .28 - r) : d.hw + r - d.d; if (o <= 0) continue; const f = (inn ? -1 : 1) / d.d, nx = (x - d.px) * f, nz = (z - d.pz) * f, hit = -(Math.sin(P.dir) * nx + Math.cos(P.dir) * nz) * P.sp;
      if (inn && hit > 7) { P.over = 1.2; P.vy = 3.4; P.y += .3; bump(hit); Give.v = v; Give.burst(null, P, 7, .8); P.sp *= .8; return; } P.x += nx * o; P.z += nz * o; if (hit > 0) { if (hit > 2.5) bump(hit); const c = hit / Math.max(.1, Math.abs(P.sp)); P.sp *= 1 - Math.min(.92, c * c * 1.1); }
    }
  }
}
let thr = 0, offT = -1;
function bump(v) { PLAY.hit(v); Snd.bump(v); shake = Math.min(.5, shake + v * .03); }
function rescue(msg) { $('fade').className = 'on'; setTimeout(() => { dropAt(P.x, P.z, P.yaw, 4); $('fade').className = ''; }, 260); P.sp = 0; if (msg) toast(msg); }
/* deep water: back to the nearest dry ground, facing away from it */
function wash() { if (P.wash) return; P.wash = 1; P.sp = 0; Snd.bump(6); $('fade').className = 'on'; toast('Splash! Back on dry land.'); setTimeout(() => { const wx = P.x, wz = P.z, q = nearestClear(wx, wz, 1.1) || safe; P.x = q[0]; P.z = q[1]; const a = Math.atan2(P.x - wx, P.z - wz), b = [P.x + Math.sin(a) * 2, P.z + Math.cos(a) * 2]; if (clearAt(b[0], b[1], 1.1)) [P.x, P.z] = b; P.yaw = P.dir = camYaw = a; P.fx = Math.sin(a); P.fz = Math.cos(a); P.vy = P.sp = P.th = P.br = P.steer = P.lean = P.acc = 0; P.y = floorAt(P.x, P.z, 0); P.wash = 0; $('fade').className = ''; }, 260); }
function poseBody(dt) {
  const b = bodies[P.kind], D = b.userData, { tilt } = D, bike = P.kind === 'bike', v = Math.abs(P.sp); b.position.set(P.x, P.y, P.z); b.rotation.y = P.yaw; P.lean = lerp(P.lean, (bike ? -1 : .16) * P.steer * Math.min(1, v / 14) * (bike ? .62 : .3), Math.min(1, dt * 7)); tilt.rotation.z = P.lean;
  const up = clamp(floorAt(P.x + P.fx * .9, P.z + P.fz * .9, P.y) - floorAt(P.x - P.fx * .9, P.z - P.fz * .9, P.y), -1.4, 1.4); P.pitch = lerp(P.pitch, P.y > floorAt(P.x, P.z, P.y) + .3 ? P.pitch : -Math.atan(up / 1.8), Math.min(1, dt * 8)); P.nod = lerp(P.nod || 0, clamp((P.acc || 0) * -.0035, -.03, .05), Math.min(1, dt * 6)); tilt.rotation.x = P.pitch + P.nod; tilt.position.y = Math.sin(tGame * 31) * .004 * Math.min(1, v / 8) + Math.sin(tGame * 9.3 + P.x) * .006 * Math.min(1, v / 10);
  D.roll = (D.roll + P.sp / D.r * dt) % 6.28318; const I = D.m.aI; I.setXYZW(0, D.roll, P.steer * .5 / (1 + v * .1), ((P.br || 0) > .1 ? .88 : 0) + (Ride.S.sig && Ride.S.blink < .5 ? (Ride.S.sig > 0 ? 2 : 4) : 0), .3); I.needsUpdate = true;
  const inn = inside(); $('hud').className = inn ? 'seat ' + P.kind : ''; for (const q of tilt.children) q.count = inn ? 0 : 1; Ride.update(dt, P, inn, thr);
}
function camera(dt) {
  const R = RIDES[P.kind], v = Math.abs(P.sp); orb.t -= dt; if (orb.t < 0 && v > 1.5) { orb.a *= Math.exp(-dt * 2.5); orb.b *= Math.exp(-dt * 2.5); }
  if (mode === 'menu') { Ride.S.fresh = 1; const a = P.yaw + 2.55 + Math.sin(tGame * .11) * .35, d = P.kind === 'car' ? 6.6 : 5; cam.fov = 48; const right = innerWidth > 900 ? 1.35 : 0; const tx = P.x + Math.cos(a) * right, tz = P.z - Math.sin(a) * right; cam.position.set(P.x + Math.sin(a) * -d + Math.cos(a) * right * .3, P.y + 1.25, P.z + Math.cos(a) * -d - Math.sin(a) * right * .3); cam.lookAt(tx, P.y + (innerWidth > 900 ? 1.55 : -.2), tz); cam.updateProjectionMatrix(); camYaw = P.yaw; return; }
  /* a knock swings the camera in two smooth waves that start from rest, the same on any screen */
  shT = shake < .01 ? 0 : shT + dt; shake *= Math.exp(-dt * 7); const s1 = Math.sin(shT * 36) * shake * .41, s2 = Math.sin(shT * 27) * shake * .41;
  /* it follows the way you travel and glances a little into the turn. Not in reverse. Slide and glance ease in together, so a wall that stops or straightens you does not jerk it */
  const slip = Math.atan2(Math.sin(P.dir - P.yaw), Math.cos(P.dir - P.yaw)); glance = P.steer ? lerp(glance, slip + P.steer * (P.tr || 0) * .06 * smooth(0, 3, P.sp), 1 - Math.exp(-dt * 8)) : slip; let dy = P.yaw + glance - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw += dy * (1 - Math.exp(-dt * (5 + v * .12))); if (view !== 1) { const fov = 60 + Math.min(20, v * .62); cam.fov = Ride.S.fresh ? fov : lerp(cam.fov, fov, Math.min(1, dt * 4)); Ride.S.fresh = 0; } const near = view === 1 ? .1 : .18; if (cam.near !== near) cam.near = near;
  if (view === 1) {
    orb.a = clamp(orb.a, -2, 2); Ride.eye(dt, P, cam, orb, 0); if (Ride.S.wob) cam.position.y += s1 * .1;
  } else {
    const far = view === 2 ? 3.4 : 1, a = camYaw + orb.a, D = R.cam * zoom * far * (1 + v * .006), H = R.ch * (view === 2 ? 6.5 : 1) * (.55 + .45 * zoom) + orb.b * D; let k = 1; const hx = P.x, hz = P.z; const sa = Math.sin(a), ca = Math.cos(a), clear = (q, up) => { let m = 1; for (const w of [-.45, 0, .45]) m = Math.min(m, sight(hx, hz, hx - sa * D * q + ca * w, hz - ca * D * q - sa * w, P.y + 1.4, P.y + up)); return m; };
    /* walls behind the rider bring the camera closer. From above it climbs towards straight overhead instead, so it is never inside a roof */
    if (P.y < 3 && view === 0) k = Math.max(.32, clear(1.08, H) * .93); else if (view === 2) for (k of [1, .78, .58, .4, .24, .1]) if (clear(k * 1.06, H + (1 - k) * 5) === 1) break; P.ck = lerp(P.ck || 1, k, k < (P.ck || 1) ? Math.min(1, dt * 14) : Math.min(1, dt * 2)); const d = D * P.ck;
    cam.position.set(hx - Math.sin(a) * (d + s2) + Math.cos(a) * s1, Math.max(P.y + .5, P.y + H + (view === 2 ? (1 - P.ck) * 5 : 0)), hz - Math.cos(a) * (d + s2) - Math.sin(a) * s1); cam.lookAt(P.x + Math.sin(a) * 3, P.y + 1.25, P.z + Math.cos(a) * 3); cam.rotateZ(P.lean * -.09);
  }
  if (cam.position.y < .4) cam.position.y = .4; cam.updateProjectionMatrix();
}

/* ---------- map ---------- */
const MS = .26, mapC = document.createElement('canvas'); const mapXY = (x, z) => [(x - BX[0]) * MS, (z + BX[3]) * MS];
function paintMap() {
  mapC.width = (BX[2] - BX[0]) * MS | 0; mapC.height = (BX[3] - BX[1]) * MS | 0; const c = mapC.getContext('2d'); c.fillStyle = '#f0e7d3'; c.fillRect(0, 0, mapC.width, mapC.height);
  const col = { 0: '#7fb9c9', 1: '#7fb9c9', 2: '#ecd49a', 3: '#b9cf92', 4: '#98b878', 5: '#c9cf98', 6: '#ddd2be' }; for (const t of [2, 6, 5, 3, 4, 0, 1]) { c.fillStyle = col[t]; for (const a of AREAS) if (a.t === t) { c.beginPath(); for (const r of a.r) { r.forEach((v, i) => { const [x, y] = mapXY(v.x, -v.y); c[i ? 'lineTo' : 'moveTo'](x, y); }); c.closePath(); } c.fill('evenodd'); } }
  c.lineCap = c.lineJoin = 'round'; const S = [['#e0a21a', 4.6], ['#f2c84b', 3.6], ['#ffffff', 2.8], ['#ffffff', 1.5], ['#fffaf0', 1.1], ['#fffaf0', 1]]; for (let k = 5; k >= 0; k--) { c.strokeStyle = S[k][0]; c.lineWidth = S[k][1]; c.beginPath(); for (const e of EDGES) if (e.c === k) for (let i = 0; i < e.n; i++) { const [x, y] = mapXY(e.x[i], e.z[i]); c[i ? 'lineTo' : 'moveTo'](x, y); } c.stroke(); }
  c.strokeStyle = '#8a7f76'; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.beginPath(); for (let i = 0; i < MRTS.n; i++) { const [x, y] = mapXY(MRTS.x[i], MRTS.z[i]); c[i ? 'lineTo' : 'moveTo'](x, y); } c.stroke(); c.setLineDash([]);
}
const found = new Set(store.get('found', [])), seen = new Set();
function mini() {
  const cv = $('mini'), w = cv.width, c = cv.getContext('2d'), z = 1.75; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#7fb9c9'; c.fillRect(0, 0, w, w); c.translate(w / 2, w * .6); c.scale(z, z); c.rotate(P.yaw - Math.PI); const [x, y] = mapXY(P.x, P.z); c.translate(-x, -y); c.drawImage(mapC, 0, 0);
  for (const l of LM) { const [a, b] = mapXY(l.x, l.z); if (Math.hypot(a - x, b - y) > 90) continue; c.beginPath(); c.arc(a, b, 3.4, 0, 7); c.fillStyle = found.has(l.n) ? '#0b6e3b' : '#c8261d'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.stroke(); }
  PLAY.mini(c); c.setTransform(1, 0, 0, 1, w / 2, w * .6); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fillStyle = '#111'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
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
  PLAY.big(c, X, Y); c.save(); c.translate(X(P.x), Y(P.z)); c.rotate(Math.PI - P.yaw); c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fillStyle = '#111'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#ffc400'; c.stroke(); c.restore();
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
  cv.onpointerup = e => { if (d && moved <= 6) { const [x, z] = at(e), l = LM.find(l => Math.hypot(l.x - x, l.z - z) * MV.k < 13); l ? visit(l) : teleport(x, z); } d = null; }; cv.onpointercancel = () => d = null; cv.onpointerleave = () => tip.hidden = true;
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = at(e); zoomBy(e.deltaY < 0 ? 1.25 : .8, x, z); }, { passive: false }); $('zin').onclick = () => zoomBy(1.6, MV.x, MV.z); $('zout').onclick = () => zoomBy(.625, MV.x, MV.z);
  /* the small round map is clickable too */
  $('mini').onclick = e => { const m = $('mini'), b = m.getBoundingClientRect(), f = m.width / b.width / 1.75 / MS, u = (e.clientX - b.left - b.width / 2) * f, v = (e.clientY - b.top - b.height * .6) * f, a = P.yaw - Math.PI, c = Math.cos(a), s = Math.sin(a); teleport(P.x + u * c + v * s, P.z - u * s + v * c); };
}
/* lands exactly where you clicked. Inside a building or deep water it takes the nearest clear ground */
/* true in a yard with no way out: spreads from here until it meets a road or runs out of ground. Things that can be knocked over do not count as walls */
function boxedIn(x, z) {
  const r = RIDES[P.kind].r + .05, L = [], cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of colliders.get((cx + i) + '_' + (cy + j)) || []) if (!b.gone && !b.soft && x > b.x0 - 45 && x < b.x1 + 45 && z > b.z0 - 45 && z < b.z1 + 45) L.push(b);
  const wall = (x, z) => { for (const b of L) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && hitOne(b, { x, z }, r)) return true; return false; };
  const S = new Set([0]); let q = [[0, 0]], n = 0; while (q.length) { const m = []; for (const [i, j] of q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u * 4096 + v; if (S.has(k)) continue; S.add(k); const px = x + u * .5, pz = z + v * .5; if (wall(px, pz)) continue; if (++n > 1400) return false; if (n % 40 === 0) { const R = nearRoad(px, pz, 0); if (R && R.out < 0) return false; } m.push([u, v]); } q = m; } return true;
}
function putAt(x, z) {
  noCard();
  streamChunks(x, z, 600); const D = decksAt(x, z).filter(d => d.d < d.hw - .5).sort((a, b) => b.h - a.h)[0]; let y = D ? D.h : 0; if (!D || y < .3) { y = 0; const q = nearestClear(x, z); if (q) [x, z] = q; if (boxedIn(x, z)) { const r = nearRoad(x, z, 0, 90, 4); if (r) { x = r.e.x[r.k] + r.dx * r.t; z = r.e.z[r.k] + r.dz * r.t; } } }
  P.x = x; P.z = z; P.y = floorAt(x, z, y); P.sp = P.vy = P.slide = P.th = P.br = P.steer = P.lean = P.acc = 0; const r = nearRoad(x, z, P.y); if (r && r.out < 0) { let a = Math.atan2(r.dx, r.dz); if (!r.e.ow && Math.cos(a - P.yaw) < 0) a += Math.PI; P.yaw = P.dir = a; } P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw); lead = null; P.ck = 1; safe = [x, z, P.yaw]; for (const c of cars) if (Math.hypot(c.x - x, c.z - z) < 14) c.on = false;
}
/* where to stand to see the front of each landmark: x, z, and where to look if that is not the landmark's own spot */
const SEE = { 'Napier Bridge': [1779, -3290], 'Chettinad Vidyashram': [180, 2262], 'Kapaleeshwarar Temple': [293, 568], 'San Thome Basilica': [1026, 491], 'Theosophical Society': [-196, 3406], 'Chennai Lighthouse': [1221, -209], 'Marina Memorials': [1680, -2925, 1711, -2897], 'Triumph of Labour': [1737, -2808], 'Senate House': [1690, -2931], 'Chepauk Palace': [1404, -2810], 'Vivekananda House': [1383, -1237], 'MA Chidambaram Stadium': [1339, -2649], 'Victory War Memorial': [1881, -3949], 'Parthasarathy Temple': [1005, -1681], 'LIC Building': [-295, -2823], 'Higginbothams Building': [-132, -2940], 'Bharat Insurance Building': [-92, -2989], 'Agurchand Mansion': [-468, -2678], 'Spencer Plaza': [-662.3, -2509.7, -688.1, -2529.8], 'Anna Flyover': [-1829, -1489], 'St George’s Cathedral': [-1600, -1485], 'Valluvar Kottam': [-2816, -1658], 'Schmidt Memorial': [479, 4302], 'Arupadai Veedu': [44, 5436], 'Ratnagiriswarar Temple': [-106, 4663], 'Varasiddhi Vinayakar Koil': [-93, 4171], 'Besant Nagar Water Tank': [-106, 4204], 'Besant Nagar Bus Terminus': [-150, 4222], 'U. V. Swaminatha Iyer Library': [-423, 5316], 'Rajaji Bhavan': [184, 4054], 'Elliot\'s Beach Police Outpost': [302, 4168], 'Pigeon Hill': [330, 4317], 'Elliot\'s Beach Skate Park': [270, 4596], 'Turtle Park': [423, 4020], 'Velankanni Church': [269, 4737], 'Ashtalakshmi Temple': [266, 5016], 'Thousand Lights Mosque': [-1479, -1789], 'Chennai Central': [786, -4782], 'Ripon Building': [404, -4723], 'Victoria Public Hall': [566, -4794], 'Egmore Station': [-708, -4290], 'St Andrew’s Church': [-439, -4638], 'Madras High Court': [2205, -5543], 'Law College': [1877, -5543], 'Government Museum': [-1160, -3530, -1180, -3573], 'National Art Gallery': [-1262, -3418], 'Fort St George': [2174, -4545], 'St Mary’s Church': [1975, -4553] };
/* a landmark is reached at the spot that shows its front, looking at it */
function visit(l) { const s = SEE[l.n] || [l.x, l.z]; teleport(s[0], s[1], s.length > 2 ? [s[2], s[3]] : [l.x, l.z]); }
function teleport(x, z, to) {
  x = clamp(x, BX[0] + 60, BX[2] - 60); z = clamp(z, -BX[3] + 60, -BX[1] - 60); show(null); cruise = false; $('fade').className = 'on';
  setTimeout(() => { putAt(x, z); if (to && Math.hypot(to[0] - P.x, to[1] - P.z) > 4) { P.yaw = P.dir = Math.atan2(to[0] - P.x, to[1] - P.z); P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw); safe = [P.x, P.z, P.yaw]; } camYaw = P.yaw; orb.a = orb.b = 0; hudT = 0; fillTraffic(); $('fade').className = ''; toast(streetAt(P.x, P.z, P.y).en); }, 260);
}

/* street name boards on posts at the junctions around you. They turn to face you and skip the street you are on */
const JN = []; NODES.forEach(L => { if (L.length < 3) return; const [e, d] = L[0], k = d > 0 ? 0 : e.n - 1; if (L.some(q => q[0].nm >= 0 && !q[0].fly)) JN.push({ x: e.x[k], z: e.z[k], L }); });
const BOARDS = Array.from({ length: 12 }, () => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 160; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .625), std({ map: t }, { key: 'brd', frag: MATS.board(.4, .04) + 'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.5+uHead*.0);' })); b.position.set(0, 2.45, .07); const p = new Maker(); for (const s of [-1, 1]) p.cyl(.035, .035, 2.8, s * .95, 1.4, 0, '#6f7478', 6); g.add(b, p.mesh()); g.visible = false; scene.add(g); return { g, cv, t, nm: -1 }; });
let boardT = 0;
function stepBoards(dt) {
  for (const b of BOARDS) if (b.g.visible) b.g.rotation.y = Math.atan2(cam.position.x - b.g.position.x, cam.position.z - b.g.position.z); if ((boardT -= dt) > 0) return; boardT = .4;
  const me = nearRoad(P.x, P.z, P.y), cur = me ? me.e.nm : -1, want = []; for (const n of JN) { const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz); if (d > 130 || dx * P.fx + dz * P.fz < -12) continue; const had = new Set([cur]); for (const [e, s] of n.L) { if (e.nm < 0 || e.fly || had.has(e.nm)) continue; had.add(e.nm); const w = Math.max(...n.L.map(q => q[0].w)) / 2 + 1.5; if (e.len < 4) continue; along(e, s > 0 ? Math.min(w, e.len / 2) : e.len - Math.min(w, e.len / 2), _o); const o = e.w / 2 + .55; want.push({ d, nm: e.nm, x: _o.x - _o.dz * o, z: _o.z + _o.dx * o, x2: _o.x + _o.dz * o, z2: _o.z - _o.dx * o }); } }
  want.sort((a, b) => a.d - b.d); const keep = []; for (const w of want) { if (keep.length >= BOARDS.length) break; if (keep.some(k => k.nm === w.nm && Math.hypot(k.x - w.x, k.z - w.z) < 45)) continue; /* two boards at one corner: the second goes across the road */ const hit = (x, z) => keep.some(k => Math.hypot(k.x - x, k.z - z) < 5); if (hit(w.x, w.z)) { if (hit(w.x2, w.z2)) continue; w.x = w.x2; w.z = w.z2; } keep.push(w); }
  const free = BOARDS.filter(b => { const i = keep.findIndex(k => k.nm === b.nm && k.x === b.g.position.x && k.z === b.g.position.z); if (i >= 0) { keep.splice(i, 1); return false; } b.g.visible = false; return true; });
  for (const w of keep) { const b = free.pop(); if (!b) break; b.g.position.set(w.x, 0, w.z); b.g.visible = true; if (b.nm !== w.nm) { b.nm = w.nm; const c = b.cv.getContext('2d'), [en, ta] = CITY.names[w.nm]; c.fillStyle = '#0b6a3c'; c.fillRect(0, 0, 640, 160); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(9, 9, 622, 142); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (ta) { c.font = '600 46px "Anek Tamil",sans-serif'; c.fillText(ta, 320, 50, 590); } c.font = `750 ${ta ? 58 : 70}px "Anek Tamil",sans-serif`; c.fillText(en, 320, ta ? 109 : 84, 590); b.t.needsUpdate = true; } }
}

/* ---------- screens ---------- */
let toastT = 0; function toast(s) { $('toast').textContent = s; $('toast').className = 'on'; toastT = 2.6; }
let cardT = 0, sign = '', bellT = 0;
const noCard = () => { cardT = 0; $('card').className = ''; };
function hud(dt) {
  $('kmh').textContent = Math.round(Math.abs(P.sp) * 3.6); if ((toastT -= dt) < 0) $('toast').className = ''; if ((cardT -= dt) < 0) $('card').className = '';
  hudT -= dt; if (hudT > 0) return; hudT = .25; mini(); const s = streetAt(P.x, P.z, P.y); if (sign !== s.en + s.sub) { sign = s.en + s.sub; $('sta').textContent = s.ta; $('sen').textContent = s.en; $('hood').textContent = s.sub + ', Chennai'; }
  for (const l of LM) { const d = Math.hypot(l.x - P.x, l.z - P.z); if (d < PLAY.reach(l) && !found.has(l.n) && (PLAY.rode() || !seen.has(l.n))) { /* a stamp is for those who ride there, not for a jump on the map */ const rode = PLAY.rode(); seen.add(l.n); if (rode) { found.add(l.n); store.set('found', [...found]); PLAY.stamp(l); } $('cta').textContent = l.ta; $('cen').textContent = l.n; $('cfa').textContent = l.f; $('cnt').textContent = rode ? 'Stamp ' + found.size + ' of ' + LM.length + ' in your passport, +₹20' : 'Ride around a little to earn its stamp'; $('card').className = P.kind === 'car' && view === 1 ? 'on low' : 'on'; cardT = 7; Snd.bell(); setTimeout(() => Snd.bell(), 500); break; } }
}
let hudT = 0;
function show(id) { for (const s of ['start', 'pause', 'mapv', 'pass']) $(s).hidden = s !== id; $('hud').hidden = !!id && id !== 'mapv'; mode = id === 'start' ? 'menu' : id ? 'pause' : 'ride'; P.live = mode === 'ride'; if (!id) padSize(); if (id === 'mapv') { openMap(); list(); $('mapx').focus(); } if (id === 'pause') { syncPause(); $('resume').focus(); } if (id === 'pass') { PLAY.passport(); $('passx').focus(); } for (const k in keys) keys[k] = false; if (id) { cardT = toastT = 0; $('card').className = $('toast').className = ''; } }
const radios = (id, name, items, cur, fn) => { $(id).innerHTML = items.map(o => `<label><input type="radio" name="${name}" value="${o.v}" id="${name}-${o.v}" ${o.v === cur ? 'checked' : ''}><span>${o.h}</span></label>`).join(''); $(id).onchange = e => fn(e.target.value); };
const saveOpt = () => store.set('opt', opt);
function gotoArea(id, ms = 1500) { noCard(); opt.area = id; saveOpt(); const s = STARTS.find(q => q.id === id), [x, z] = geo(...s.p); dropAt(x, z, s.h === 0 ? Math.PI : Math.PI - s.h); streamChunks(P.x, P.z, ms); fillTraffic(); for (const w of walkers) { w.on = false; w.init = 0; } }
const times = Object.keys(TIMES).map(t => ({ v: t, h: t }));
function pickTime(t) { opt.time = t; saveOpt(); setTime(t); } function pickRain(r) { opt.rain = rainOn = r; saveOpt(); }
const QN = ['Auto', 'High', 'Medium', 'Low'].map(v => ({ v, h: v }));
function syncPause() { radios('pqual', 'pqual', QN, quality, v => { quality = v; store.set('quality', v); if (v === 'Auto') { store.set('auto', null); Auto.up = 0; Auto.wait = 2.5; } setTier(v === 'Auto' ? (PHONE ? 'Low' : 'Medium') : v); }); radios('ptime', 'ptime', times, opt.time, pickTime); $('prain').checked = rainOn; $('psound').checked = Snd.on; $('pjobs').checked = PLAY.on; $('pmove').checked = Ride.S.wob; $('pblur').checked = opts.blur; $('pblur').parentElement.hidden = !Q.blur; $('pblur').disabled = !Ride.S.wob; radios('pview', 'pview', [['1', 'Seat'], ['0', 'Behind'], ['2', 'Above']].map(([v, h]) => ({ v, h })), String(view), v => setView(+v)); $('ptraf').value = density; radios('pride', 'pride', Object.keys(RIDES).map(k => ({ v: k, h: RIDES[k].n })), P.kind, k => { opt.ride = k; saveOpt(); setRide(k); }); }
function list() { $('lms').innerHTML = LM.map((l, i) => `<li><button data-i="${i}" class="${found.has(l.n) ? 'f' : ''}"><b>${esc(l.n)}</b><span lang="ta">${esc(l.ta)}</span></button></li>`).join(''); $('mcount').textContent = found.size + ' of ' + LM.length + ' stamped'; }
$('lms').onclick = e => { const b = e.target.closest('button'); if (b) { visit(LM[b.dataset.i]); } };
function begin() { if (!ready) return; Snd.start(); show(null); $('go').blur(); $('help').className = 'on'; setTimeout(() => $('help').className = '', 9000); }
function nextTime() { const k = Object.keys(TIMES); pickTime(k[(k.indexOf(opt.time) + 1) % 4]); toast(opt.time); }
function horn() { PLAY.horn(); Snd.horn(P.kind); MEET.horn(); for (const c of cars) if (c.on) { const dx = c.x - P.x, dz = c.z - P.z, f = dx * P.fx + dz * P.fz; if (f > 0 && f < 32 && Math.abs(dx * P.fz - dz * P.fx) < 4 && c.fx * P.fx + c.fz * P.fz > .3) c.hurry = 3; } }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (mode === 'menu') { if (k === 'Enter' && e.target.id !== 'go') begin(); return; }
  if (k === 'Escape' || k === 'KeyP') { show(mode === 'ride' ? 'pause' : null); e.preventDefault(); return; } if (k === 'KeyM') { show(mode === 'ride' ? 'mapv' : null); return; } if (mode !== 'ride') return;
  if (/^(Arrow|Space)/.test(k)) e.preventDefault(); keys[k] = true; if (e.repeat) return;
  if (k === 'KeyH') horn(); if (k === 'KeyJ') PLAY.skip(); if (k === 'KeyG') PLAY.again(); if (k === 'KeyV') { setView([2, 0, 1][view]); toast(['Behind', P.kind === 'bike' ? 'Rider’s eyes' : 'Driver’s seat', 'From above'][view]); } if (k === 'KeyQ') Ride.signal(1); if (k === 'KeyE') Ride.signal(-1); if (k === 'KeyT') nextTime(); if (k === 'KeyR') { pickRain(!rainOn); toast(rainOn ? 'Rain' : 'Rain stopped'); } if (k === 'KeyF') rescue('Back on the road'); if (k === 'KeyN') { Snd.mute(!Snd.on); toast(Snd.on ? 'Sound on' : 'Sound off'); } if (k === 'KeyC') { cruise = !cruise; lead = null; toast(cruise ? 'Cruising. Sit back and look around.' : 'Cruise off'); }
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') show('pause'); });
{ const v = $('view'); let d = null; v.onpointerdown = e => { d = [e.clientX, e.clientY]; v.setPointerCapture(e.pointerId); }; v.onpointermove = e => { if (!d || mode !== 'ride') return; orb.a -= (e.clientX - d[0]) * .006; orb.b = clamp(orb.b + (e.clientY - d[1]) * .004, -.3, 1.2); orb.t = 1.6; d = [e.clientX, e.clientY]; }; v.onpointerup = v.onpointercancel = () => d = null; v.addEventListener('wheel', e => { zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * .08), .6, 2.6); }, { passive: true }); }
for (const b of document.querySelectorAll('#touch button')) { const set = v => e => { e.preventDefault(); keys[b.dataset.k] = v; }; b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false); b.oncontextmenu = e => e.preventDefault(); }
const padSize = () => { const t = $('touch').getBoundingClientRect(); Ride.S.pad = t.height ? (innerHeight - t.top) / innerHeight : 0; }; addEventListener('resize', padSize);
$('go').onclick = begin; $('resume').onclick = () => show(null); $('pmap').onclick = () => show('mapv'); $('ppass').onclick = () => show('pass'); $('passx').onclick = () => show(null); $('jskip').onclick = () => { PLAY.skip(); $('jskip').blur(); }; $('jagain').onclick = () => { $('jagain').blur(); PLAY.again(); }; $('pfind').onclick = () => { PLAY.find(); show(null); }; $('jobs').onchange = $('pjobs').onchange = e => PLAY.setOn(e.target.checked); $('mapx').onclick = () => show(null); $('phome').onclick = () => { cruise = false; $('hud').hidden = true; startScreen(); show('start'); }; $('bmenu').onclick = () => show('pause'); $('bmap').onclick = () => show('mapv'); $('prain').onchange = e => pickRain(e.target.checked); $('psound').onchange = e => Snd.mute(e.target.checked); $('pblur').onchange = e => { opts.blur = e.target.checked; store.set('blur', opts.blur); }; $('pmove').onchange = e => { $('pblur').disabled = !e.target.checked; Ride.setWob(e.target.checked); }; $('ptraf').oninput = e => { density = +e.target.value; store.set('density', density); let n = 0; for (const c of cars) if (c.on && ++n > cars.length * density) c.on = false; }; $('rain').onchange = e => pickRain(e.target.checked); addEventListener('resize', () => { if (!$('mapv').hidden) bigMap(); });
function startScreen() {
  radios('areas', 'area', STARTS.map(s => ({ v: s.id, h: `<b>${esc(s.n)}</b><i lang="ta">${esc(s.ta)}</i><small>${esc(s.d)}</small>` })), opt.area, gotoArea); radios('rides', 'ride', Object.keys(RIDES).map(k => ({ v: k, h: RIDES[k].n })), P.kind, k => { opt.ride = k; saveOpt(); setRide(k); }); radios('times', 'time', times, opt.time, pickTime); $('rain').checked = rainOn; $('jobs').checked = PLAY.on; $('sbest').textContent = PLAY.left(); $('sbest').hidden = !PLAY.left();
}

/* ---------- main loop ---------- */
let ready = false, last = 0;
function step(dt) {
  tGame += dt; U.uT.value = tGame; stepSky(dt); if (mode === 'ride') { drive(dt); PLAY.tick(dt); hud(dt); stepBoards(dt); Give.tick(dt); } if (mode !== 'pause') { stepTraffic(dt, P); stepLife(dt, P, tGame); stepTrain(dt); Dust.tick(dt); }
  poseBody(dt); camera(dt); streamChunks(P.x + P.fx * 60, P.z + P.fz * 60, 4);
  const c = cam.position; baseGround.position.set(Math.round(c.x / 50) * 50, 0, Math.round(c.z / 50) * 50); baseGround.updateMatrix(); baseGround.userData.d.position.copy(baseGround.position);
  const D = U.uSunD.value, f = SH * .72, q = SH * 2 / Q.shadow * 16, a = view === 0 || mode === 'menu' ? camYaw + (mode === 'menu' ? 2.55 + Math.PI : orb.a) : P.yaw, sx = Math.round((P.x + Math.sin(a) * f) / q) * q, sz = Math.round((P.z + Math.cos(a) * f) / q) * q; sun.target.position.set(sx, 0, sz); sun.position.copy(D).multiplyScalar(210).add(sun.target.position);
  if (Q.far && (Math.hypot(farAt.x - P.x, farAt.z - P.z) > 45 || farAt.d.angleTo(D) > .01)) { farAt.x = P.x; farAt.z = P.z; farAt.d.copy(D); sun2.target.position.set(P.x + P.fx * 120, 0, P.z + P.fz * 120); sun2.position.copy(D).multiplyScalar(500).add(sun2.target.position); sun2.shadow.needsUpdate = true; }
  if (Scatter.tick(dt, P.x, P.z)) sun2.shadow.needsUpdate = true;
  rain.visible = rainAmt > .02; rain.material.uniforms.c.value.copy(c); rain.material.uniforms.a.value = rainAmt; { const v = rain.material.uniforms.v.value, k = P.live && view !== 2 ? P.sp : 0; v.set(P.fx * k, 0, P.fz * k); } U.uHead.value = smooth(.45, 1, U.uNight.value); U.uHP.value.set(P.x + P.fx * P.L * .5, P.y + .95, P.z + P.fz * P.L * .5); U.uHD.value.set(P.fx, -.07, P.fz).normalize();
  beam.rotation.y = tGame * .7; beam.material.opacity = U.uNight.value * .16; beam.visible = U.uNight.value > .5;
  const sea = clamp(1 - (2100 + (-P.z) * .055 - P.x) / 700, 0, 1); Snd.tick(P, thr, sea * .5); for (const [x, z, k] of honks.splice(0)) { const d = Math.hypot(x - P.x, z - P.z); if (P.live) Snd.horn(['bike', 'auto', 'bus'][k], .1 / (1 + d * d * .004)); }
}
const farAt = { x: 1e9, z: 0, d: new THREE.Vector3() }; let fpsN = 0;
const beam = new THREE.Mesh(new THREE.ConeGeometry(16, 330, 12, 1, true).translate(0, -165, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a4430', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.set(...BEAM); scene.add(beam);
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); step(dt); Auto.tick(raw); Post.render(); fpsN++;
}
(async () => {
  const fail = e => { console.error(e); $('go').textContent = 'Could not load. Reload to try again'; };
  try {
    Load.on = p => { $('bar').style.width = 6 + p * 84 + '%'; }; if (!TIMES[opt.time]) opt.time = 'Evening'; if (!RIDES[opt.ride]) opt.ride = 'bike'; if (!STARTS.some(s => s.id === opt.area)) opt.area = 'marina'; timeName = opt.time; rainOn = !!opt.rain; density = store.get('density', .85);
    const S = PHONE ? 512 : 1024, F = PHONE ? 256 : 512, g8 = s => Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(i => img(`assets/g/g${i}_${s}.webp`))), w4 = s => Promise.all([0, 1, 2, 3, 4, 5].map(i => img(`assets/g/w${i}_${s}.webp`))), one = l => l.map(i => ({ i, c: 1, r: 1 }));
    const fonts = Promise.race([Promise.all([document.fonts.load('700 40px "Anek Tamil"', 'டீ கடை'), document.fonts.load('800 40px "Anek Tamil"', 'TEA'), SGN.fonts()]), new Promise(r => setTimeout(r, 4000))]).catch(() => { });
    let seatGo; const waitSeat = new Promise(r => { seatGo = r; });
    const gets = Promise.all([g8('c'), g8('n'), w4('c'), w4('n'), img('assets/f/c.webp'), img('assets/f/n.webp'), img('assets/f/m.webp'), wantSky(), fonts, loadLife(), Seat.load().then(async () => { await waitSeat; Ride.seat(opt.ride); Post.prep().catch(() => { }); }), ...Object.keys(VEH).filter(k => !LATER.includes(k)).map(loadVeh)]); gets.catch(() => { });
    /* while the pictures arrive: build the streets and start on their shaders, which take longest of all */
    await wantSky(); setTier(tier); setTime(opt.time, true); gotoArea(opt.area); Post.prep().catch(() => { }); seatGo(); /* the handlebars, hands and dials too: built on the first ride they stopped the game for seconds */
    const [gc, gn, wc, wn, fc, fn, fm] = await gets;
    T.G.value = layers(one(gc), S, true); T.GN.value = layers(one(gn), S, false); T.W.value = layers(one(wc), S, true); T.WN.value = layers(one(wn), S / 2, false); for (const [k, i, sr] of [['F', fc, true], ['FN', fn, false], ['FM', fm, false]]) T[k].value = layers([{ i, c: 8, r: 5 }], k === 'FM' ? F / 2 : F, sr);
    Shops.paint(); Street.paint();
    paintSigns(); SGN.repaint(); paintMap(); startLife(); setTime(opt.time, true); setRide(opt.ride); await CLOSE.ready(); gotoArea(opt.area, 250); startScreen(); $('bar').style.width = '97%'; $('go').textContent = 'Warming up';
    PLAY.warm(); step(.02); { const p = Post.prep().catch(e => console.warn(e)); await Post.load(); await p; }
    for (let i = 0, g = renderer.getContext(), b = new Uint8Array(4); i < 4; i++) { await new Promise(r => setTimeout(r, 30)); step(.02); Post.render(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); } // the first frames compile shaders and upload textures: finish that behind the loading bar
    $('bar').style.width = '100%'; ready = true; $('go').disabled = false; $('go').textContent = 'Start riding'; $('load').hidden = true; requestAnimationFrame(t => { last = t; loop(t); }); loadLater();
  } catch (e) { fail(e); }
})();
window.GAME = { P, opt, step, cars, renderer, cam, scene, show, begin, teleport, putAt, dropAt, keys, setView, cruise: v => { cruise = v; lead = null; }, chunks, setTime, rain: r => { rainOn = r; }, info: () => ({ ...renderer.info.render, ms: Auto.ms, tier, dprK, gpu: GPU, frames: fpsN, prog: renderer.info.programs.length, tex: renderer.info.memory }) };
