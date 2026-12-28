/* The last look at a finished block. Walls, parked cars and stalls are put up by many hands, some of them after the small street things already stand.
   Here every pillar box, bin, bench, can and seller is checked once more, corner by corner, against all that is solid and against the road:
   it is moved a little if that helps, and taken away if not. Poles stay (wires hang on them) and step aside instead. Leaves without a tree go.
   Loaded after the areas, so it runs after all of them. */
const Tidy = (() => {
  if (typeof buildChunk === 'undefined' || typeof Street === 'undefined') return {};
  const box = (w, d) => [[-w, -d], [w, -d], [w, d], [-w, d], [0, 0], [0, d], [0, -d], [w, 0], [-w, 0]], B = { pole: box(.13, .13), trans: box(.47, 1.32) }, N = { moved: 0, hid: 0, leaves: 0, ms: 0 };
  for (const [t, w, d] of [['ebox', .44, .24], ['bin', .67, .52], ['litter', .57, .22], ['plate', .54, .08], ['pump', .61, .59], ['cans', .52, .27], ['post', .25, .25], ['bstop', .12, .12], ['boll', .12, .12], ['umb', .46, .46]]) B[t] = box(w, d);
  for (const t in Wares.PAVE) B[t] = box(Wares.PAVE[t][0] / 2 * .96, Wares.PAVE[t][1] / 2 * .96);
  const SLIM = box(.09, .09), TALL = new Set(['pole', 'trans']), CAR = /^p(bike|scoot|moped|car|auto)$/;
  const near = (key, f) => { const [a, b] = key.split('_').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) f((a + i) + '_' + (b + j), i || j); };
  /* everything solid within reach of x, z except the thing's own block */
  const round = (x, z, r) => { const L = []; for (const k of new Set([ckey(x - r, z - r), ckey(x + r, z - r), ckey(x - r, z + r), ckey(x + r, z + r)])) { const C = colliders.get(k); if (!C) continue; const g = gridOf(C), add = l => { if (l) for (const b of l) if (!b.gone && b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && !L.includes(b)) L.push(b); }; for (const u of new Set([Math.floor((x - r) / 10), Math.floor((x + r) / 10)])) for (const v of new Set([Math.floor((z - r) / 10), Math.floor((z + r) / 10)])) add(g.m.get(u * 8192 + v)); add(g.big); } return L; };
  const own = (b, x, z) => Math.abs((b.x0 + b.x1) / 2 - x) < .05 && Math.abs((b.z0 + b.z1) / 2 - z) < .05;
  const hits = (P, L, x, z, c, s, road) => { for (const [u, v] of P) { const X = x + u * c + v * s, Z = z - u * s + v * c; for (const b of L) if (inList([b], X, Z)) return b; if (road && onRoad(X, Z, null, -.02)) return 1; } return 0; };
  const take = (its, t, i, L) => { const A = its[t]; A[i + 4] = A[i + 5] = 0; const m = its.mate && its.mate.get(t + i); if (m) its[m[0]][m[1] + 4] = its[m[0]][m[1] + 5] = 0; for (const b of L) if (own(b, A[i], A[i + 2]) && b.x1 - b.x0 < 4.5) b.gone = true; N.hid++; };
  function* sweep(key, G) {
    const t0 = performance.now(); let T = t0, busy = 0; const late = () => performance.now() - T > 2; if (!G.userData.items) return;
    /* trees of this block and its neighbours, for the leaves */
    const trees = new Map(), TR = [...TREEK, ...Object.keys(TREES)]; near(key, (k, other) => { const g = other ? chunks.get(k) : G, it = g && g.userData.items; if (it) for (const t of new Set([...TR, ...Object.keys(it).filter(n => TREES[n] || /^bn(t|tree)/.test(n))])) { const A = it[t]; if (A) for (let i = 0; i < A.length; i += 7) if (A[i + 5]) { const q = Math.floor(A[i] / 4) * 8192 + Math.floor(A[i + 2] / 4), l = trees.get(q); l ? l.push(A[i], A[i + 2]) : trees.set(q, [A[i], A[i + 2]]); } } });
    const tree = (x, z, r) => { const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = trees.get((a + i) * 8192 + b + j); if (l) for (let q = 0; q < l.length; q += 2) if (Math.hypot(l[q] - x, l[q + 1] - z) < r) return true; } return false; };
    const GT = []; near(key, (k, other) => { const g = other ? chunks.get(k) : G, d = g && g.userData.doors; if (d && d.gates) GT.push(...d.gates); });
    const list = []; near(key, (k, other) => { const g = other ? chunks.get(k) : G; if (g && g.userData.items) list.push([g.userData.items, other]); }); const X0 = G.userData.x - CH / 2, X1 = X0 + CH, Z0 = G.userData.z - CH / 2, Z1 = Z0 + CH;
    for (const [its, other] of list) {
      for (const [t, r] of [['leaves', 1.3], ['leavesr', 3.4]]) { const A = its[t]; if (A) for (let i = 0; i < A.length; i += 7) { if (!A[i + 5]) continue; const far = other && (A[i] < X0 - 9 || A[i] > X1 + 9 || A[i + 2] < Z0 - 9 || A[i + 2] > Z1 + 9); /* a long road can take a tree away well outside its own block */ if (!tree(A[i], A[i + 2], r) || !far && t === 'leaves' && [[.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(q => onRoad(A[i] + q[0], A[i + 2] + q[1], null, -.03))) { A[i + 4] = A[i + 5] = 0; N.leaves++; } if (late()) { busy += performance.now() - T; yield; T = performance.now(); } } }
      for (const t in B) { const A = its[t], R = Math.max(...B[t].map(p => Math.hypot(p[0], p[1]))) + .05; if (A) for (let i = 0; i < A.length; i += 7) { const x = A[i], z = A[i + 2]; if (!A[i + 5] || other && t !== 'plate' && (x < X0 - 9 || x > X1 + 9 || z < Z0 - 9 || z > Z1 + 9)) continue; if (late()) { busy += performance.now() - T; yield; T = performance.now(); }
        let P = B[t]; const c = Math.cos(A[i + 3]), s = Math.sin(A[i + 3]), all = round(x, z, R + .75), L0 = all.filter(b => !own(b, x, z)); let L = L0; if (Wares.PAVE[t] && GT.some(q => { const u = x - q[0], v = z - q[1], f = u * q[2] + v * q[3]; return f > -.3 && f < 2.8 && Math.abs(v * q[2] - u * q[3]) < q[4] * .5 + .3; })) { take(its, t, i, all); continue; }
        const road = !['pump', 'umb'].includes(t); let h = hits(P, L, x, z, c, s, road);
        /* a parked bike makes room, a post does not */ for (let n = 0; h && h !== 1 && h.soft && n < 4; n++) { const q = h.soft; if (q.k === 'wall' || !q.it || q.it[5] === -1 || !(TALL.has(t) || Object.keys(its).some(k => CAR.test(k) && its[k] === q.it))) break; q.it[q.i + 4] = q.it[q.i + 5] = 0; h.gone = true; L.splice(L.indexOf(h), 1); N.hid++; h = hits(P, L, x, z, c, s, road); }
        if (!h) { const g = groundH(x, z), d = g - A[i + 1]; if (Math.abs(d) > .03 && Math.abs(d) < .35 && t !== 'boll') A[i + 1] = g; continue; }
        /* step aside: first a hand's width, then two, up to 70 cm */
        const tall = TALL.has(t), dirs = tall ? 16 : 8; if (tall) L = round(x, z, R + 3.5).filter(b => !own(b, x, z));
        let done = false; /* a pole squeezed between a house and the road: a second look in finer steps, with no room to spare */ for (const slim of t === 'pole' ? [0, 1] : [0]) for (let r = slim ? .06 : .12; r < (tall ? 3.4 : .72) && !done; r += slim ? .06 : .12) for (let k = 0; k < dirs; k++) { if (slim) P = SLIM; const a = A[i + 3] + k * 6.2832 / dirs, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (hits(P, L, X, Z, c, s, true) || Math.abs(groundH(X, Z) - groundH(x, z)) > (tall ? .2 : .05)) continue; for (const b of all) if (own(b, x, z)) { const dx = X - x, dz = Z - z; b.x0 += dx; b.x1 += dx; b.z0 += dz; b.z1 += dz; for (let q = 0; q < b.p.length; q += 2) { b.p[q] += dx; b.p[q + 1] += dz; } } A[i] = X; A[i + 2] = Z; A[i + 1] = groundH(X, Z); done = true; N.moved++; break; }
        if (!done && !TALL.has(t)) take(its, t, i, all); else if (!done) { N.stuck = (N.stuck || 0) + 1; /* no room for a transformer anywhere near: it is not there */ if (t === 'trans') take(its, t, i, all); } } }
    }
    /* the kerb of a long road can come up two blocks away: the street name plates there follow */
    { const [a, b] = key.split('_').map(Number); for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) if (Math.abs(i) > 1 || Math.abs(j) > 1) { const g = chunks.get((a + i) + '_' + (b + j)), A = g && g.userData.items && g.userData.items.plate; if (A) for (let q = 0; q < A.length; q += 7) if (A[q + 5]) { const h = groundH(A[q], A[q + 2]), d = h - A[q + 1]; if (Math.abs(d) > .03 && Math.abs(d) < .35) A[q + 1] = h; } if (late()) { busy += performance.now() - T; yield; T = performance.now(); } } }
    N.ms += busy + performance.now() - T; N.blocks = (N.blocks || 0) + 1; Scatter.dirty = true;
  }
  { const b0 = buildChunk; buildChunk = function* (key) { const G = yield* b0(key); if (G && G.userData && colliders.get(key)) { yield; yield* sweep(key, G); } return G; }; }
  return { N, B };
})();
