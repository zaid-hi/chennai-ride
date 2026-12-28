/* The edge of the map, and a few solid things the player used to ride through. */
for (const e of EDGES) e.out = !!(CITY.edges[e.i][4] & 16); /* beyond the barrier: drawn, never used */
{
  /* metal sheet hoarding across every street that leaves the map */
  const m = new Maker(), S = { p: [], u: [], n: [] }; for (const [x, z, dx, dz, w] of CITY.ends || []) {
    const W = w + 3.4, a = Math.atan2(dx, dz), n = Math.round(W / 1.1), b = W / n; solid(x, z, W, .5, a); m.push(x, 0, z, a);
    for (let i = 0; i < n; i++) { const u = (i + .5) * b - W / 2; m.box(b - .03, 2.05, .05, u, 1.2, 0, i % 2 ? '#2f6288' : '#3a7199'); m.box(b - .03, .2, .06, u, 1.75, 0, '#dfe3e2'); m.box(b, .3, .07, u, 2.4, 0, i % 2 ? '#d8d6cf' : '#b3251b'); m.box(b, .28, .34, u, .14, 0, i % 2 ? '#d9b52a' : '#2a2928'); if (i) m.box(.07, 2.5, .09, u - b / 2, 1.25, .05, '#8a8f92'); } m.pop();
    const c = Math.cos(a), s = Math.sin(a), hw = Math.min(2.1, W * .32); for (const f of [-1, 1]) { const q = (u, y) => { S.p.push(x + c * u * -f + s * f * .1, y, z - s * u * -f + c * f * .1); S.n.push(s * f, 0, c * f); }; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { q(-u * hw, 1.02 + v * 1.18); S.u.push((u + 1) / 2, v); } }
  }
  if (S.p.length) {
    scene.add(m.mesh()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2));
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 180; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const paint = () => { const c = cv.getContext('2d'); c.fillStyle = '#f2c21a'; c.fillRect(0, 0, 640, 180); c.lineWidth = 10; c.strokeStyle = '#191919'; c.strokeRect(8, 8, 624, 164); c.fillStyle = '#191919'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 66px "Anek Tamil",sans-serif'; c.fillText('END OF MAP', 320, 62, 590); c.font = '600 40px "Anek Tamil",sans-serif'; c.fillText('சாலை மூடப்பட்டுள்ளது', 320, 128, 590); t.needsUpdate = true; }; paint(); document.fonts.load('800 40px "Anek Tamil"', 'சாலை').then(paint, () => { });
    const b = new THREE.Mesh(g, std({ map: t, side: THREE.DoubleSide }, { key: 'brd', frag: 'pR=.45;totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.5+uHead*.0);' })); b.frustumCulled = false; scene.add(b);
  }
  /* the foot of the raised railway, where it comes down to the ground */
  const o = {}; for (let s = 5; s < MRTS.len; s += 10) { along(MRTS, s, o); if (o.y > .25 && o.y < 3.3) solid(o.x, o.z, MRTS.w + .7, 10.4, Math.atan2(o.dx, o.dz)); }
}
/* People take up room. The rider brakes for anyone straight ahead, stops against them, and slides past with a nudge to the side.
   Those who stand about at the beach (F in bn-people.js) shuffle back, and make way if the rider keeps pushing or sounds the horn.
   near: the beach people drawn in the last frame, so only those you can see are solid. X, Z: middle of the space one takes; r: half its width */
const MEET = {
  near: [], C: [], slip: 0, ep: 0, jx: 0, jz: 0, jam: [0, 0], lx: 1e9, lz: 0, kind: '', t: 0, dt: 0,
  begin(t) { this.near.length = 0; this.dt = clamp(t - this.t, 0, .05); this.t = t; if (Math.abs(P.x - this.lx) + Math.abs(P.z - this.lz) > 6 || this.kind !== P.kind) this.ep++; this.lx = P.x; this.lz = P.z; this.kind = P.kind; },
  /* may this one be drawn? Someone on the very spot where the rider has just arrived, or who would appear there as the evening fills up, stays away until nobody is looking */
  show(q) {
    const dx = q.X - P.x, dz = q.Z - P.z;
    if (q.ep !== this.ep || !q.on) { if (Math.abs(dx * P.fx + dz * P.fz) < P.L / 2 + 1 && Math.abs(dx * P.fz - dz * P.fx) < P.W / 2 + .8) q.away = 1; else if (!q.on) q.away = 0; q.ep = this.ep; q.on = 1; }
    if (q.away) { if (dx * dx + dz * dz < 900 || inView(q.x, q.z)) return false; q.away = 0; }
    if (dx < 32 && dx > -32 && dz < 32 && dz > -32) this.near.push(q); else if (q.F && q.x !== q.hx && !inView(q.x, q.z)) { q.X = q.x = q.hx; q.Z = q.z = q.hz; } return true;
  },
  horn() { CROWS.up(24); for (const w of walkers) if (w.on) { const dx = w.x - P.x, dz = w.z - P.z; if (dx * dx + dz * dz > 324) continue; w.hk = 1.4 + hash(w.who) * .8; const f = dx * P.fx + dz * P.fz; if (f > 0 && f < 8 && Math.abs(dx * P.fz - dz * P.fx) < P.W / 2 + .7) w.hp = .6; } for (const q of this.near) if (q.F) { const dx = q.X - P.x, dz = q.Z - P.z, f = dx * P.fx + dz * P.fz; if (f > 0 && f < 9 && Math.abs(dx * P.fz - dz * P.fx) < P.W / 2 + .6) q.ask = 2.5; } },
  deep(q, x, z, fx, fz, a, b) { const dx = q.X - x, dz = q.Z - z, f = a - Math.abs(dx * fx + dz * fz), e = b - Math.abs(dx * fz - dz * fx); return f <= 0 || e <= 0 ? 0 : Math.min(f, e); },
  at(x, z, a, b) { const dx = x - P.x, dz = z - P.z, f = a - Math.abs(dx * P.fx + dz * P.fz), e = b - Math.abs(dx * P.fz - dz * P.fx); return f <= 0 || e <= 0 ? 0 : Math.min(f, e); },
  drive(P, ox, oz, oyaw, odir, dt) {
    const C = this.C; C.length = 0; for (const q of this.near) if (Math.abs(q.y - P.y) < 1.5) C.push(q);
    for (const w of walkers) if (w.on && !w.sunk && w.x - P.x < 32 && w.x - P.x > -32 && w.z - P.z < 32 && w.z - P.z > -32 && Math.abs(w.y - P.y) < 1.5) { w.X = w.x; w.Z = w.z; w.r = .2; C.push(w); }
    for (const w of STRAYS.L) if (w.on && w.x - P.x < 12 && w.x - P.x > -12 && w.z - P.z < 12 && w.z - P.z > -12 && Math.abs(w.y - P.y) < 1.5) C.push(w);
    if (!C.length) { this.slip = 0; return; }
    P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw); /* a wall may just have turned the rider */ const hl = P.L / 2, hw = P.W / 2, fx = P.fx, fz = P.fz, s = P.sp < 0 || !P.sp && P.br > .1 ? -1 : 1, push = P.th > .1 || P.br > .1; let hit = false, front = 0, step = 0;
    if (this.slip) { P.x += fz * this.slip * dt; P.z -= fx * this.slip * dt; } step = Math.hypot(P.x - ox, P.z - oz);
    for (let i = 0; i < 4; i++) { let any = false; for (const q of C) {
      const a = hl + q.r, b = hw + q.r, dx = q.X - P.x, dz = q.Z - P.z; if (dx * dx + dz * dz > (a + b + step + .5) ** 2) continue; const f1 = dx * fx + dz * fz, e1 = dx * fz - dz * fx, gx = q.X - ox, gz = q.Z - oz, f0 = gx * fx + gz * fz, e0 = gx * fz - gz * fx; let F = true, k = 0, sg = 1;
      if (Math.abs(f0) < a && Math.abs(e0) < b) { /* touching already, after a turn or a shove: out by the short side, not in one jump */ const m = a - Math.abs(f1), n = b - Math.abs(e1); if (m <= 0 || n <= 0) continue; F = m < n; sg = (F ? f1 : e1) < 0 ? -1 : 1; k = Math.min(F ? m : n, 4 * dt + step) + .002; }
      else { /* where along this step do they meet? */ const u = f1 - f0, v = e1 - e0; let t0 = 0, t1 = 1; if (Math.abs(u) > 1e-9) { const p = (-a - f0) / u, o = (a - f0) / u, n = Math.min(p, o); if (n > t0) t0 = n; t1 = Math.min(t1, Math.max(p, o)); } else if (Math.abs(f0) >= a) continue; F = true; if (Math.abs(v) > 1e-9) { const p = (-b - e0) / v, o = (b - e0) / v, n = Math.min(p, o); if (n > t0) { t0 = n; F = false; } t1 = Math.min(t1, Math.max(p, o)); } else if (Math.abs(e0) >= b) continue; if (t0 >= t1) continue; if (Math.abs(f0) < a) F = false; sg = (F ? f0 : e0) < 0 ? -1 : 1; k = (F ? a - sg * f1 : b - sg * e1) + .002; if (k <= .002) continue; }
      any = hit = true; if (F) { P.x -= fx * sg * k; P.z -= fz * sg * k; if (sg === s) front = e1 || .01; } else { P.x -= fz * sg * k; P.z += fx * sg * k; }
      const mx = Math.sin(P.dir) * s, mz = Math.cos(P.dir) * s, into = (F ? mx * fx + mz * fz : mx * fz - mz * fx) * sg, v = Math.abs(P.sp); if (into > 0) { if (v * into > 2.5) bump(Math.min(3, v * into * .5)); P.sp *= 1 - Math.min(.92, into * into * 1.1); }
    } if (!any) break; }
    /* never through one person into the next, or into a wall: then this step does not happen */
    if (hit || this.slip) { let bad = P.y < 3 && inSolid(P.x, P.z, hw - .05) && !inSolid(ox, oz, hw - .05); if (!bad) for (const q of C) { const d = this.deep(q, P.x, P.z, fx, fz, hl + q.r, hw + q.r); if (d > .01 && d > this.deep(q, ox, oz, Math.sin(oyaw), Math.cos(oyaw), hl + q.r, hw + q.r) + .001) { bad = true; break; } } if (bad) { P.x = ox; P.z = oz; P.yaw = oyaw; P.dir = odir; P.fx = Math.sin(oyaw); P.fz = Math.cos(oyaw); P.sp *= .5; } }
    /* wedged between people and a wall, with both forward and reverse tried: whoever is in the way leaves, so the rider can always get out */
    const J = this.jam; if (Math.abs(P.x - this.jx) + Math.abs(P.z - this.jz) > .7) { this.jx = P.x; this.jz = P.z; J[0] = J[1] = 0; } else if (push && hit) J[s > 0 ? 0 : 1] += dt; if (J[0] > .8 && J[1] > .8 && J[0] + J[1] > 2.5) { J[0] = J[1] = 0; for (const q of this.near) if (this.deep(q, P.x, P.z, P.fx, P.fz, hl + q.r + .6, hw + q.r + .6)) q.away = 1; }
    this.slip = front && push && Math.abs(P.sp) < 3 ? (front > 0 ? -.45 : .45) : 0;
    const v = Math.abs(P.sp), bend = s > 0 ? P.steer * (P.tr || 0) / Math.max(v, .5) / 2 : 0; let lim = 99;
    for (const q of C) {
      const dx = q.X - P.x, dz = q.Z - P.z, f = (dx * P.fx + dz * P.fz) * s, e = dx * P.fz - dz * P.fx, gap = f - hl - q.r, w = hw + q.r, g = Math.min(f, 10);
      if (gap > -.05 && Math.abs(e) < w + .05 && Math.abs(e - bend * g * g) < w + .05) lim = Math.min(lim, Math.max(1.2, Math.sqrt(40 * Math.max(0, gap)))); if (q.F) this.way(q, f, e, gap, w, v, s, push, dt);
    }
    if (v > lim) P.sp = Math.max(lim, v - 45 * dt) * s;
  },
  /* one who stands about: a small step back from a rider coming close, a longer one aside for a rider who keeps pushing, and home again afterwards */
  way(q, f, e, gap, w, v, s, push, dt) {
    const lane = Math.abs(e) < w + .3; q.ask = Math.max(0, (q.ask || 0) - dt); q.mv = 0;
    if (lane && push && gap > -.3 && gap < .3) q.press = (q.press || 0) + dt; else if (f > 4 || !lane) q.press = Math.max(0, (q.press || 0) - dt * .5);
    const ask = q.press > .5 || q.ask > 0, ux = P.fz, uz = -P.fx; let lx, lz, far, sp;
    if (lane && f > 0 && (ask || (v > .3 || push) && gap < .8 + v * .5)) {
      if (!q.sg || Math.abs(e) > .3) q.sg = e ? Math.sign(e) : hash(q.who) < .5 ? -1 : 1; if (ask && solidAt(q.x + ux * q.sg * .5, q.z + uz * q.sg * .5, .25)) q.sg *= -1;
      const b = ask ? 0 : .9; lx = ux * q.sg + P.fx * s * b; lz = uz * q.sg + P.fz * s * b; far = ask ? Math.min(3, 1.5 + Math.max(0, q.press - 2) * .5) : .4; sp = ask ? 1.5 : 1; if (Math.hypot(q.x - q.hx, q.z - q.hz) >= far) { const d = lx * (q.x - q.hx) + lz * (q.z - q.hz); if (d > 0) return; }
    } else { q.sg = 0; if (Math.abs(f) < P.L / 2 + 2 && Math.abs(e) < w + 2) return; lx = q.hx - q.x; lz = q.hz - q.z; if (Math.abs(lx) + Math.abs(lz) < .01) return; sp = .8; far = 0; }
    const l = Math.hypot(lx, lz), d = far ? sp * dt : Math.min(sp * dt, l), a = q.x, b = q.z;
    for (let i = 0; i < 2; i++) { let mx = lx / l * d, mz = lz / l * d; if (i) { if (!far) return; mx = P.fx * s * d; mz = P.fz * s * d; } const x = a + mx, z = b + mz; if (solidAt(x, z, .25)) continue; let ok = this.deep(q, P.x, P.z, P.fx, P.fz, P.L / 2 + q.r, w) >= this.at(x, z, P.L / 2 + q.r, w); if (ok) for (const o of this.near) if (o !== q) { const c = (o.X - x) ** 2 + (o.Z - z) ** 2; if (c < .16 && c < (o.X - a) ** 2 + (o.Z - b) ** 2) { ok = false; break; } } if (!ok) continue; q.X = q.x = x; q.Z = q.z = z; q.mv = sp; return; }
  }
};
