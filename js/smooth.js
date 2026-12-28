/* Two-wheelers and other bodies seen from arm's length: their surface directions are worked out again from the shape itself, so painted panels shine as one round sheet and not like crumpled foil.
   Works on plain lists: P points, N directions (with their step nc, -127..127), I corners of the near shape. crease: panels that meet more sharply than this keep their edge */
const SMOOTH = {
  /* crease, rounds of evening out, 1 = the near shape's own directions are good, how finely the near shape is rounded */
  K: { scooter: [62, 3, 0, .0012], van: [45, 1], moped: [75, 5], moto: [50, 1] },
  run(P, N, nc, I, crease = 55, soft = 2) {
    const n = P.length / 3, id = new Int32Array(n), map = new Map(); let m = 0;
    for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2500) * 73856093 ^ Math.round(P[i * 3 + 1] * 2500) * 19349663 ^ Math.round(P[i * 3 + 2] * 2500) * 83492791; let L = map.get(k), j = -1; if (L) for (const q of L) if (Math.abs(P[q * 3] - P[i * 3]) + Math.abs(P[q * 3 + 1] - P[i * 3 + 1]) + Math.abs(P[q * 3 + 2] - P[i * 3 + 2]) < 8e-4) { j = id[q]; break; } if (j < 0) { j = m++; if (L) L.push(i); else map.set(k, [i]); } id[i] = j; }
    const T = I.length / 3, F = new Float32Array(T * 3), W = new Float32Array(T * 3), cnt = new Int32Array(m + 1), own = new Float32Array(n * 3);
    for (let t = 0; t < T; t++) {
      const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const A = Math.hypot(x, y, z); if (A < 1e-10) continue; x /= A; y /= A; z /= A; F.set([x, y, z], t * 3);
      const lu = Math.hypot(ux, uy, uz), lv = Math.hypot(vx, vy, vz), lw = Math.hypot(wx, wy, wz), ac = q => Math.acos(Math.max(-1, Math.min(1, q))), s = Math.sqrt(A), a0 = ac((ux * vx + uy * vy + uz * vz) / (lu * lv)), a1 = ac(-(ux * wx + uy * wy + uz * wz) / (lu * lw)); W[t * 3] = a0 * s; W[t * 3 + 1] = a1 * s; W[t * 3 + 2] = Math.max(0, Math.PI - a0 - a1) * s;
      for (let q = 0; q < 3; q++) { const i = I[t * 3 + q]; cnt[id[i] + 1]++; for (let e = 0; e < 3; e++) own[i * 3 + e] += F[t * 3 + e] * W[t * 3 + q]; }
    }
    for (let i = 0; i < m; i++) cnt[i + 1] += cnt[i]; const at = cnt.slice(0, m), list = new Int32Array(cnt[m]); for (let t = 0; t < T; t++) if (W[t * 3]) for (let q = 0; q < 3; q++) list[at[id[I[t * 3 + q]]]++] = t * 3 + q;
    const cc = Math.cos(crease * Math.PI / 180); let R = new Float32Array(n * 3), used = new Uint8Array(n);
    const unit = (A, i) => { const l = Math.hypot(A[i], A[i + 1], A[i + 2]); if (l < 1e-9) return false; A[i] /= l; A[i + 1] /= l; A[i + 2] /= l; return true; };
    for (let i = 0; i < n; i++) { const j = i * 3; if (!unit(own, j)) continue; used[i] = 1; const g = id[i]; for (let k = cnt[g]; k < cnt[g + 1]; k++) { const f = (list[k] / 3 | 0) * 3; if (F[f] * own[j] + F[f + 1] * own[j + 1] + F[f + 2] * own[j + 2] < cc) continue; const w = W[list[k]]; R[j] += F[f] * w; R[j + 1] += F[f + 1] * w; R[j + 2] += F[f + 2] * w; } if (!unit(R, j)) { R[j] = own[j]; R[j + 1] = own[j + 1]; R[j + 2] = own[j + 2]; } }
    /* evened out over the neighbours, but never across an edge */
    for (let r = 0; r < soft; r++) { const S = Float32Array.from(R); for (let i = 0; i < n; i++) { if (!used[i]) continue; const j = i * 3, g = id[i]; let x = R[j] * .5, y = R[j + 1] * .5, z = R[j + 2] * .5; for (let k = cnt[g]; k < cnt[g + 1]; k++) { const t = (list[k] / 3 | 0) * 3; for (let q = 0; q < 3; q++) { const o = I[t + q] * 3; if (id[I[t + q]] === g || R[o] * R[j] + R[o + 1] * R[j + 1] + R[o + 2] * R[j + 2] < cc + .12) continue; x += R[o] * .16; y += R[o + 1] * .16; z += R[o + 2] * .16; } } S[j] = x; S[j + 1] = y; S[j + 2] = z; unit(S, j); } R = S; }
    for (let i = 0; i < n; i++) if (used[i]) for (let e = 0; e < 3; e++) N[i * nc + e] = Math.round(R[i * 3 + e] * 127); return { R, id, m };
  },
/* long edges that ought to bend get a point in the middle, pushed out onto the curve the directions describe. Both sides of an edge get the same point, so no slits open. A: lists by name { a: list, n: step }, I: corners.
     bend: how far, in metres, a straight edge must be off the curve before it is split */
  round(A, I, bend = .0012) {
    const P = A.position.a, N = A.normal.a, nc = A.normal.n, n = P.length / 3, { id } = this.run(P, Int8Array.from(N), nc, I, 60, 0), E = new Map(), key = (a, b) => { a = id[a]; b = id[b]; return a < b ? a * 131072 + b : b * 131072 + a; };
    for (let t = 0; t < I.length; t += 3) for (let q = 0; q < 3; q++) {
      const a = I[t + q], b = I[t + (q + 1) % 3], k = key(a, b); let e = E.get(k); if (!e) E.set(k, e = { x: 0, y: 0, z: 0, c: 0 }); e.c++; const i = a * 3, j = b * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], na = a * nc, nb = b * nc, wa = (dx * N[na] + dy * N[na + 1] + dz * N[na + 2]) / 127, wb = -(dx * N[nb] + dy * N[nb + 1] + dz * N[nb + 2]) / 127;
      /* a third of what the curve asks for at each end, as in a cubic through both points */
      e.x -= (wa * N[na] + wb * N[nb]) / 127 / 8; e.y -= (wa * N[na + 1] + wb * N[nb + 1]) / 127 / 8; e.z -= (wa * N[na + 2] + wb * N[nb + 2]) / 127 / 8; e.l = Math.hypot(dx, dy, dz);
    }
    for (const e of E.values()) { e.x /= e.c; e.y /= e.c; e.z /= e.c; const h = Math.hypot(e.x, e.y, e.z), m = e.l * .13; e.on = e.l > .018 && h > bend && e.c > 1; if (h > m) { e.x *= m / h; e.y *= m / h; e.z *= m / h; } }
    const add = {}, mid = new Map(), out = []; for (const k in A) add[k] = []; let v = n;
    const M = (a, b) => { const e = E.get(key(a, b)); if (!e.on) return -1; const k = a < b ? a * 131072 + b : b * 131072 + a; let i = mid.get(k); if (i !== undefined) return i; for (const q in A) { const { a: L, n: w } = A[q], o = []; for (let c = 0; c < w; c++) o.push((L[a * w + c] + L[b * w + c]) / 2); if (q === 'position') { o[0] += e.x; o[1] += e.y; o[2] += e.z; } else if (q === 'normal') { const l = Math.hypot(o[0], o[1], o[2]) || 1; for (let c = 0; c < 3; c++) o[c] = Math.round(o[c] / l * 127); } else for (let c = 0; c < w; c++) o[c] = Math.round(o[c]); add[q].push(...o); } mid.set(k, v); return v++; };
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], x = M(a, b), y = M(b, c), z = M(c, a), k = (x >= 0) + (y >= 0) + (z >= 0); if (!k) out.push(a, b, c); else if (k === 3) out.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (k === 1) x >= 0 ? out.push(a, x, c, x, b, c) : y >= 0 ? out.push(a, b, y, a, y, c) : out.push(a, b, z, z, b, c); else x < 0 ? out.push(a, b, z, b, y, z, z, y, c) : y < 0 ? out.push(a, x, z, x, b, c, x, c, z) : out.push(a, x, c, x, b, y, x, y, c); }
    if (v > 65535) return null; const R = {}; for (const k in A) { const o = new A[k].a.constructor(v * A[k].n); o.set(A[k].a); o.set(add[k], n * A[k].n); R[k] = o; } return { A: R, I: new I.constructor(out) };
  },
  /* the shapes for further off have points of their own: each is done by itself, the near one last */
  fix(k, g) {
    const c = this.K[k]; if (!c) return; const r = g.userData.raw, P = g.attributes.position, N = g.attributes.normal; for (const L of [r.l2, r.l1, g.index.array]) if (L && !(L === g.index.array && c[2])) this.run(P.array, N.array, N.itemSize, L, c[0], c[1]);
    if (c[3]) { const A = {}; for (const q in g.attributes) A[q] = { a: g.attributes[q].array, n: g.attributes[q].itemSize }; const o = this.round(A, g.index.array, c[3]); if (o) { for (const q in o.A) g.setAttribute(q, new THREE.BufferAttribute(o.A[q], g.attributes[q].itemSize, g.attributes[q].normalized)); g.setIndex(new THREE.BufferAttribute(o.I, 1)); } }
  }
};
if (typeof module !== 'undefined') module.exports = SMOOTH;
