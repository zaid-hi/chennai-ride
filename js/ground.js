/* Things that grow out of the ground and wear it: young street trees behind guards, old roots that lift the paving, stumps,
   grass and weeds close to the eye, water dripping off shop fronts in the rain.
   Colours of the ground itself are in world.js. Loaded after the areas and before tidy.js. */
const Ground = (() => {
  if (typeof buildChunk === 'undefined' || typeof Scatter === 'undefined') return {};
  const N = { young: 0, stump: 0, roots: 0, noroom: 0 }, C3 = (c, k = 1) => { const q = lin(c); return [q.r * k, q.g * k, q.b * k]; };
  /* adds loose triangles with their own smooth normals to what a Maker has built */
  const join = (m, L) => { const g = m.geo(), n = g.attributes.position.count, k = L.p.length / 3, out = new THREE.BufferGeometry(); for (const [a, q, s] of [['position', L.p, 3], ['normal', L.n, 3], ['color', L.c, 3], ['glow', L.g, 1]]) { const A = new Float32Array((n + k) * s); A.set(g.attributes[a].array); A.set(q, n * s); out.setAttribute(a, new THREE.BufferAttribute(A, s)); } return out; };
  const list = () => ({ p: [], n: [], c: [], g: [] });

  /* ---------- a root: an arched back that leaves the trunk high, winds and sinks. Sizes are in trunk radii ---------- */
  const root = (L, a, len, w0, h0, sd, seg = 5) => {
    const P = []; let x = Math.cos(a) * .7, z = Math.sin(a) * .7, d = a; for (let i = 0; i <= seg; i++) { const t = i / seg; P.push([x, z, d, w0 * (1 - .8 * t), h0 * (1 - t) ** 1.5 * (.85 + .3 * hash(sd + i * 3.1)) - .05 * t * t]); d += (hash(sd * 2.3 + i * 1.7) - .5) * .75; x += Math.cos(d) * len / seg; z += Math.sin(d) * len / seg; }
    const V = P.map(([x, z, d, w, h]) => [[-1, -.12], [-.5, .8], [.5, .8], [1, -.12]].map(([u, v]) => [[x - Math.sin(d) * u * w, v < 0 ? -.06 : Math.max(-.02, h * v / .8), z + Math.cos(d) * u * w], [-Math.sin(d) * u, v < 0 ? .25 : .8, Math.cos(d) * u]]));
    for (let i = 0; i < seg; i++) for (let j = 0; j < 3; j++) { const q = [V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]], c = C3(['#6d5f50', '#75675a', '#64574a'][(i + j + (sd | 0)) % 3], .75 + .25 * (1 - i / seg)); for (const k of [0, 1, 2, 0, 2, 3]) { L.p.push(...q[k][0]); L.n.push(...q[k][1]); L.c.push(...c); L.g.push(108); } }
  };
  /* +z points away from the road, x runs along it: roots go far along the path and stay short towards the tar and the wall */
  const roots = () => { const m = new Maker(), L = list(); [[.12, 2.5, .34, .62], [-.32, 2.1, .26, .5], [3.0, 2.6, .36, .66], [3.5, 1.9, .24, .44], [1.15, .75, .28, .5], [2.05, .8, .3, .42], [-1.2, .5, .28, .5], [-2.1, .5, .26, .44]].forEach(([a, l, w, h], i) => root(L, a, l, w, h, i * 7.3 + 1)); m.cyl(1.75, 1.75, .02, 0, .012, 0, '#54473a', 9, 108); return join(m, L); };
  /* the stones it has pushed out of level: each leans away from the root under it */
  const stones = () => mkGeo(m => { for (const [x, z, w, d, tx, tz, y, c] of [[1.75, .62, 1.05, .85, -.05, -.2, .08, 0], [1.95, -.5, 1.1, .75, .06, .17, .07, 1], [2.75, .1, .8, 1.05, 0, -.1, .03, 2], [-1.8, .55, 1.1, .85, -.06, .22, .09, 1], [-1.9, -.55, .95, .7, .07, -.15, .06, 0], [-2.8, .15, .85, 1, .03, .09, .03, 2]]) m.box(w, .15, d, x, y, z, ['#ffffff', '#e6e3dc', '#f3efe8'][c], 107, tx, (x * 7 % 1 - .5) * .22, tz); });

  /* ---------- a sapling, 2.6 m: thin stem, a handful of twigs. how: 0 iron guard, 1 two stakes and coir rope, 2 green net on three sticks ---------- */
  const LEAF = [[18, 19, 26, 27], [2, 3, 10, 11], [20, 21, 28, 29]], GRN = ['#5f7d3c', '#6f8c44', '#527034', '#7c9148'];
  const twigs = (v, n, big, rows) => { const L = []; for (let i = 0; i < n; i++) { const h = q => hash(i * 1.71 + q * 7.3 + v * 9), t = (i + .5) / n, a = i * 2.39996, C = Math.cos(a), S = Math.sin(a), r = .34 * Math.sin(.35 + t * 2.5) * (.6 + .5 * h(1)); L.push([C * r, 1.45 + t * .95, S * r, [C * (.95 - .6 * t), .55 + .5 * t, S * (.95 - .6 * t)], [C * .5, .7, S * .5], (.5 + .22 * h(2)) * big, LEAF[v][i % 4], GRN[(i + v) % 4], .72 + .3 * t]); } return sprigs(L, rows); };
  const stem = (how, near) => mkGeo(m => {
    const B = '#6f6250', k = near ? 5 : 3; m.cyl(.021, .032, 1.5, 0, .75, 0, B, k, 108, 0, 0, .02); m.cyl(.008, .021, 1.05, -.01, 1.98, 0, B, k, 108, .05, 0, -.03);
    if (near) for (let i = 0; i < 5; i++) { const a = i * 2.4, q = .5 + .25 * Math.sin(i * 3); m.cyl(.004, .01, .5, Math.cos(a) * .15, 1.5 + i * .15, Math.sin(a) * .15, B, 3, 108, Math.sin(a) * q, 0, -Math.cos(a) * q); }
    if (how === 0) { const c = '#3a6b4b', r = .27, n = near ? 6 : 4; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n; m.box(.02, 1.38, .02, Math.cos(a) * r, .69, Math.sin(a) * r, c, 101); if (near) for (const y of [.22, 1.3]) { const b = a + 3.14159 / n; m.box(.01, .028, r, Math.cos(b) * r * .866, y, Math.sin(b) * r * .866, y > 1 ? '#c9c2ae' : c, 101, 0, -b); } } }
    else if (how === 1) { for (const s of [-1, 1]) m.cyl(.018, .022, 1.7, s * .2, .83, s * .03, '#8f7a55', near ? 6 : 3, 104, 0, 0, s * .05); m.box(.42, .025, .035, 0, 1.36, 0, '#a08a5c', 109, 0, .15, .04); if (near) { m.box(.4, .022, .03, 0, 1.31, .01, '#94804f', 109, 0, .15, -.05); m.cyl(.32, .36, .05, 0, .02, 0, '#5b4a38', 8, 108); } }
    else { for (let i = 0; i < 3; i++) { const a = i * 2.0944; m.cyl(.014, .018, 1.35, Math.cos(a) * .25, .67, Math.sin(a) * .25, '#8f7a55', near ? 5 : 3, 104); } m.add(new THREE.CylinderGeometry(.262, .255, .95, near ? 9 : 5, 1, true), 0, .62, 0, '#3d6a4e', 109); m.add(new THREE.CylinderGeometry(.262, .255, .95, near ? 9 : 5, 1, true).scale(-.97, 1, .97), 0, .62, 0, '#2c4e3a', 109); }
  });
  /* what is left when one is cut down: a rough top with rings, roots still in the ground, new shoots at the side */
  const stump = () => { const m = new Maker(), L = list(); m.cyl(.235, .31, .3, 0, .15, 0, '#6a5d4e', 10, 108, .02, 0, .04); m.cyl(.215, .22, .012, -.006, .304, 0, '#857764', 10, 104, .02, 0, .04); m.cyl(.12, .12, .004, .01, .313, .01, '#675a48', 8, 104, .02, 0, .04); m.box(.05, .11, .12, -.17, .34, .06, '#756753', 104, 0, .3, .2); m.cyl(.5, .5, .012, 0, .006, 0, '#574a3c', 9, 108);
    const R = list(); [[.3, 1.5], [2.2, 1.3], [3.7, 1.6], [5.1, 1]].forEach(([a, l], i) => root(R, a, l, .3, .42, i * 5.1 + 40, 3)); R.p = R.p.map(v => v * .29); return join(m, R); };
  const shoots = () => { const L = []; for (let i = 0; i < 6; i++) { const a = .6 + i * .5, C = Math.cos(a), S = Math.sin(a); L.push([C * .22, .05 + i % 3 * .05, S * .22, [C * .6, 1, S * .6], [C, .4, S], .26 + .12 * hash(i * 3.3), LEAF[0][i % 4], GRN[i % 4], .85]); } return sprigs(L, 2); };

  const LOW = () => tier === 'Low', r = (a, b = a * .55) => () => viewR * (LOW() ? b : a), PAVE = ['#8f8a80', '#8a857c', '#7f7a70', '#8d6a5c', '#77746d'].map(lin);
  for (let h = 0; h < 3; h++) { Scatter.def('gsap' + h, [[stem(h, 1), propMat, true], [twigs(h, 24, 1, 3), sprigMat, true]], 0, r(.045, .02), 40, { low: 1 }); Scatter.def('gsapf' + h, [[stem(h, 0), propMat, false], [twigs(h, 10, 1.55, 2), sprigMat, false]], r(.045, .02), r(.26, .2), 90, { src: 'gsap' + h, low: 1 }); }
  Scatter.def('groot', [[roots(), propMat, false]], 0, r(.075, .04), 50, { low: 1 }); Scatter.def('gstone', [[stones(), propMat, false]], 0, r(.06, .03), 50, { src: 'groot', col: PAVE, low: 1 });
  Scatter.def('gstump', [[stump(), propMat, true], [shoots(), sprigMat, false]], 0, r(.1, .06), 20, { low: 1 });

  /* ---------- which trees of a finished block change ---------- */
  const PITS = ['tpit', 'bnpit', 'bnpit2', 'bnguard'], own = (b, x, z) => Math.abs((b.x0 + b.x1) / 2 - x) < .05 && Math.abs((b.z0 + b.z1) / 2 - z) < .05;
  function* dress(key, G) {
    const it = G.userData.items, C = colliders.get(key); if (!it || !C) return; let q = 0;
    /* trees an area has set by hand stay as they are */
    const set = (XI[key] || []).filter(e => TREES[e[0]]), put = (t, x, y, z, yw, w, h, c = 0) => (it[t] = it[t] || []).push(x, y, z, yw, w, h, c);
    const pit = (x, z) => { for (const t of PITS) { const A = it[t]; if (A) for (let i = 0; i < A.length; i += 7) if (Math.abs(A[i] - x) < .06 && Math.abs(A[i + 2] - z) < .06) A[i + 4] = A[i + 5] = 0; } };
    const hit = (x, z, X, Z) => { const D = ckey(x, z) === key ? C : colliders.get(ckey(x, z)); if (!D) return false; const g = gridOf(D), f = l => l && l.some(b => !b.gone && !own(b, X, Z) && inList([b], x, z)); return f(g.m.get(Math.floor(x / 10) * 8192 + Math.floor(z / 10))) || f(g.big); };
    for (const t of TREEK) {
      const A = it[t], T = TREES[t]; if (!A || T.palm) continue; const keep = [];
      for (let i = 0; i < A.length; i += 7) {
        if (++q % 12 === 0) yield; const x = A[i], z = A[i + 2], w = A[i + 4], go = () => { for (let k = 0; k < 7; k++) keep.push(A[i + k]); }; if (!A[i + 5]) continue;
        const e = nearRoad(x, z, 0, 4, 0); if (!e || e.out > 2.6 || e.out < .3 || set.some(s => Math.abs(s[1] - x) < .1 && Math.abs(s[3] - z) < .1)) { go(); continue; }
        const l = Math.hypot(e.dx, e.dz) || 1, dx = e.dx / l, dz = e.dz / l, px = e.e.x[e.k] + e.dx * e.t, pz = e.e.z[e.k] + e.dz * e.t, s = (x - px) * -dz + (z - pz) * dx > 0 ? 1 : -1, nx = -dz * s, nz = dx * s, yw = Math.atan2(nx, nz), h = hash(x * 1.31 + z * 2.17), h2 = hash(h * 913), y = groundH(x, z), tr = (T.tr || .2) * w;
        /* a guard or a stump is wider than a thin trunk: leave the tree if anything solid is that close */
        const room = () => ![[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4], [.28, .28], [-.28, .28], [.28, -.28], [-.28, -.28]].some(([u, v]) => hit(x + u, z + v, x, z) || onRoad(x + u, z + v, null, 0));
        if ((h < .1 || w < .5) && room()) { put('gsap' + (h2 < .42 ? 0 : h2 < .72 ? 1 : 2), x, y, z, h2 * 60, .85 + h2 * .3, .8 + hash(h2 * 77) * .4); pit(x, z); N.young++; continue; }
        if (h >= .1 && h < .125 && room()) { put('gstump', x, y, z, h2 * 60, .85 + h2 * .5, .7 + hash(h2 * 77) * .9); pit(x, z); N.stump++; continue; }
        go(); if (tr < .3 || y < .03 || h > .85) continue;
        /* room for the roots: nothing solid under their ends, no tar */
        const k = Math.min(.52, tr, (e.out - .12) / 1.3); if (k < .27 || tr > k * 1.5) { N.noroom++; continue; }
        if ([[2.9, 0], [-2.9, 0], [2, 1.05], [-2, 1.05], [0, 1.3], [2, -.95], [-2, -.95], [3.2, .6], [-3.2, .6], [2.4, -.95], [-2.4, -.95]].some(([u, v]) => { const X = x + (nz * u + nx * v) * k, Z = z + (-nx * u + nz * v) * k; return hit(X, Z, x, z) || onRoad(X, Z, null, .03) || Math.abs(groundH(X, Z) - y) > .03; })) { N.noroom++; continue; }
        const Z0 = edgeZone(e.e), W = WALKS[Z0.n], pv = Z0.marina ? -1 : Z0.beach ? -8 : e.e.c <= 2 && W ? W[hash(e.e.nm * 1.3 + (e.e.nm < 0 ? e.e.i : .5)) * W.length | 0] : 0; put('groot', x, y + .004, z, yw, k, k * (.85 + .4 * h2), { 0: 0, [-1]: 1, [-8]: 1, [-9]: 3, [-10]: 4 }[pv] || 0); pit(x, z); N.roots++;
      }
      it[t] = keep;
    }
  }
  { const b0 = buildChunk; buildChunk = function* (key) { const G = yield* b0(key); if (G && G.userData) { yield; yield* dress(key, G); } return G; }; }

  /* ---------- tufts: only within a few steps of you, only where the ground is grass or earth, thick at the foot of walls. None on Low ---------- */
  const fr = v => v - Math.floor(v), h1 = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
  const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(h1(i, j), h1(i + 1, j), f), lerp(h1(i, j + 1), h1(i + 1, j + 1), f), g); };
  /* the two broad noises of the ground's own colour (gv in world.js): how green it is here, and whether a path runs through */
  const lay = (x, z) => { const u = .8 * x - .6 * z, v = .6 * x + .8 * z, a = ns(u * .019 + 9, v * .019 + 9), b = ns(u * .083 + 2 + a * 2, v * .083 + 2 + a * 2); return { a, b, path: Math.abs(Math.abs(a - .5) - .12) < .024 && b > .25, bare: b * .6 + a * .2 + .1 - .49 }; };
  const blades = (n, hgt, wid, lean) => { const L = list(); for (let i = 0; i < n; i++) { const h = q => hash(i * 2.13 + q * 5.7 + n), a = i * 2.39996, C = Math.cos(a), S = Math.sin(a), x = C * .07 * h(1), z = S * .07 * h(1), H = hgt * (.55 + .45 * h(2)), o = lean * (.4 + .8 * h(3)) * H, w = wid * (.7 + .6 * h(4)), P = [[x - S * w, 0, z + C * w], [x + S * w, 0, z - C * w], [x + C * o, H, z + S * o]]; for (const k of [0, 1, 2, 1, 0, 2]) { L.p.push(...P[k]); L.n.push(C * .3, .95, S * .3); const c = k > 1 ? 1 : .5; L.c.push(c, c, c); L.g.push(105); } } const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', L.p, 3], ['normal', L.n, 3], ['color', L.c, 3], ['glow', L.g, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; };
  const CELL = .85, GC2 = ['#6f7a3c', '#7d8446', '#5f6f36', '#8a8a4c'].map(lin), DRY = ['#a3915c', '#94845a', '#b09d6a', '#85784e'].map(lin), WEED = ['#5a7038', '#66793c', '#4d6433'].map(lin);
  const T = { cells: new Map(), at: [1e9, 0], m: [], full: false, n: 0, wait: 0 };
  const mk = (g, cap) => { const m = new THREE.InstancedMesh(g, propMat, cap); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.cap = cap; scene.add(m); Mirror.hide.push(m); T.m.push(m); };
  mk(blades(8, .2, .011, .55), 620); mk(blades(7, .13, .026, 1.1), 200);
  /* parks and sand are asked for once per 3 m square */
  const areas = new Map(), area3 = (x, z) => { const i = Math.floor(x / 3), j = Math.floor(z / 3), k = (i + 32768) * 65536 + j + 32768; let v = areas.get(k); if (v === undefined) { if (areas.size > 12000) areas.clear(); areas.set(k, v = areaAt(i * 3 + 1.5, j * 3 + 1.5)); } return v; };
  /* one cell of the grid: nothing, or [which, x, y, z, turn, wide, tall, colour]. undefined: that block is not built yet */
  const cell = (i, j) => {
    const p = h1(i + 31, j + 17); if (p > .8) return 0; const h = h1(i * 1.7 + 3, j * 2.3 + 5), x = (i + .1 + .8 * h) * CELL, z = (j + .1 + .8 * h1(j + 11, i + 7)) * CELL, key = ckey(x, z), A = LANDR.get(key), C = colliders.get(key); if (!A || !C || !chunks.has(key)) return undefined;
    const t = area3(x, z); let d = 0, wall = 0, k = -1; if (t === 0 || t === 1 || t === 6) return 0;
    if (t < 0) { const u = ((x - BX[0]) % CH + CH) % CH | 0, v = ((z + BX[1]) % CH + CH) % CH | 0, o = (v * CH + u) * 4; k = A[o]; wall = A[o + 1] < 24 ? 1 : 0; d = [.34, 0, 0, .75, .16, 0, .2, 0, 0, .1, 0][k] || 0; if (wall) d = Math.max(d, [.4, .16, .14, .8, .4, .1, .35, .06, 0, .3, .05][k] || 0); } else d = t === 2 ? .012 : t === 5 ? .22 : .7;
    if (p > d) return 0; const g = lay(x, z); if (!wall) { if (g.path) return 0; if (p > d * clamp(1 - g.bare * 4.5, .12, 1)) return 0; }
    if (onRoad(x, z, null, .12) || inCols(C, x, z) || under(x, z)) return 0; const y = groundH(x, z); if (y > .03 && !(wall && p < .1)) return 0;
    const q = p / d, green = g.bare < .02 && t !== 2 || k === 3, w = wall && q < .6 || q < .16, s = (.65 + .8 * fr(h * 37)) * (t === 5 ? .55 : 1), L = w ? WEED : green ? GC2 : DRY; return [w ? 1 : 0, x, y, z, h * 80, s, s * (.7 + .7 * fr(h * 91)), L[h * 997 % L.length | 0]];
  };
  T.tick = (x, z) => {
    if (LOW() || view === 2) { for (const m of T.m) m.visible = false; T.at[0] = 1e9; return; } const moved = Math.hypot(x - T.at[0], z - T.at[1]) > 2.5; if (!moved && (T.full || ++T.wait % 3)) return; /* unfinished ones go on every third frame */
    const t0 = performance.now(), R = tier === 'High' ? 27 : 20, a = Math.floor(x / CELL), b = Math.floor(z / CELL), n = Math.ceil(R / CELL), M = T.m, c = [0, 0]; if (T.cells.size > 24000) T.cells.clear(); let full = true;
    for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) {
      const D = Math.hypot((i + .5) * CELL - x, (j + .5) * CELL - z); if (D > R) continue; const k = (i + 32768) * 65536 + j + 32768; let v = T.cells.get(k);
      if (v === undefined) { if (performance.now() - t0 > .8) { full = false; continue; } v = cell(i, j); if (v === undefined) { full = false; continue; } T.cells.set(k, v); }
      if (!v) continue; const m = M[v[0]], e = c[v[0]]; if (e >= m.cap) continue; c[v[0]]++; /* they grow in over the last few metres */ const f = clamp((R - D) / 7, .02, 1), C = Math.cos(v[4]), S = Math.sin(v[4]), o = e * 16, A = m.instanceMatrix.array, B = m.instanceColor.array; A[o] = C * v[5]; A[o + 2] = -S * v[5]; A[o + 5] = v[6] * f; A[o + 8] = S * v[5]; A[o + 10] = C * v[5]; A[o + 12] = v[1]; A[o + 13] = v[2] - .004; A[o + 14] = v[3]; A[o + 1] = A[o + 3] = A[o + 4] = A[o + 6] = A[o + 7] = A[o + 9] = A[o + 11] = 0; A[o + 15] = 1; B[e * 3] = v[7].r; B[e * 3 + 1] = v[7].g; B[e * 3 + 2] = v[7].b;
    }
    M.forEach((m, i) => { m.count = c[i]; m.visible = c[i] > 0; if (c[i]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c[i] * 16); m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, c[i] * 3); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } }); T.at = [x, z]; T.full = full; T.n = c[0] + c[1];
  };

  /* ---------- rain: water falling in beads off the ledge over a door, a small ring where each lands. One draw, only while it rains ---------- */
  const D = { m: null, at: 0, make() {
    const p = [], d = [], ix = []; for (let i = 0; i < 26; i++) { const ring = i > 15, k = ring ? i - 16 : i, x = (hash(k * 3.7 + 1) - .5) * 2.1, ph = hash(k * 7.1), n = p.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, u, v); d.push(ph, ring ? 1 : 0, (hash(k * 1.9) - .5) * .12); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 3)); g.setIndex(ix);
    const m = this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: 5, blendSrc: 204, blendDst: 201, blendSrcAlpha: 200, blendDstAlpha: 201, uniforms: { uT: U.uT, uWet: U.uWet, uFogC: U.uFogC, uNight: U.uNight },
      vertexShader: 'attribute vec3 aD;uniform float uT,uWet;varying vec3 v;void main(){vec3 o=instanceMatrix[3].xyz;float t=fract(uT*(.8+.25*aD.x)+aD.x*7.+o.x*.37+o.z*.71)*1.6,l=distance(o,cameraPosition),k=smoothstep(24.,15.,l)*uWet;vec3 p;if(aD.y<.5){float y=2.62*(1.-t*t);p=vec3(position.x+position.y*(.004+l*.0006),y+position.z*(.02+.05*t),aD.z);k*=step(t,1.);v=vec3(position.yz,0.);}else{float r=(t-1.)/.6;p=vec3(position.x+position.y*.13*r,.02,aD.z+position.z*.13*r);k*=step(1.,t)*(1.-r);v=vec3(position.yz,1.);}gl_Position=k>.01?projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.):vec4(0.,0.,9.,1.);v.z+=k*.5;}',
      fragmentShader: 'uniform vec3 uFogC;uniform float uNight;varying vec3 v;void main(){float q=floor(v.z+.001),k=(v.z-q)*2.,l=length(v.xy),a=q<.5?(1.-v.x*v.x)*(1.-v.y*v.y)*.55:smoothstep(.62,.82,l)*smoothstep(1.,.86,l)*.3;gl_FragColor=vec4(mix(uFogC,vec3(.16,.14,.11),uNight*.7),a*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), 36); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = 44; scene.add(m); Mirror.hide.push(m);
  }, tick(x, z) {
    const m = this.m; if (U.uWet.value < .3) { m.visible = false; this.at = 0; return; } const now = performance.now(); if (now - this.at < 600) return; this.at = now; const cap = LOW() ? 8 : 36, R = LOW() ? 14 : 23, M = m.instanceMatrix.array; let n = 0;
    for (const [i, j] of [[0, 0], [-R, 0], [R, 0], [0, -R], [0, R]]) { const k = ckey(x + i, z + j), g = chunks.get(k), L = g && g.userData.doors; if (!L || this.seen && this.seen.includes(k)) continue; (this.seen = this.seen || []).push(k);
      /* a doorway is noted as three spots going outwards from it: the first two tell where it is and which way it faces */
      for (let q = 0; q + 1 < L.length && n < cap; q++) { const a = L[q], b = L[q + 1]; if (Math.abs(a[0] - x) > R || Math.abs(a[1] - z) > R) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (Math.abs(l - .8) > .02 || b[2] >= a[2] || q && Math.abs(Math.hypot(L[q - 1][0] - a[0], L[q - 1][1] - a[1]) - .8) < .02 && L[q - 1][2] > a[2]) continue; const u = dx / l, w = dz / l, X = a[0] + u * .28, Z = a[1] + w * .28, o = n++ * 16; M.set([w, 0, -u, 0, 0, 1, 0, 0, u, 0, w, 0, X, groundH(X, Z), Z, 1], o); } }
    this.seen = null; m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true;
  } };
  D.make();
  { const t0 = Scatter.tick; Scatter.tick = function (dt, x, z) { T.tick(x, z); D.tick(x, z); return t0.call(this, dt, x, z); }; }
  return { N, T, D, cell, lay };
})();
