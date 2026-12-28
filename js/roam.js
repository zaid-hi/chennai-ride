/* Rivers with banks, road bridges, and the ground rules that let you ride anywhere. */
const WL = -1.55, BED = -2.3;                       // water level and river bed
const RIV = (CITY.riv || []).map(r => {
  const o = r.o.map(q => { const a = []; for (let i = 0; i < q.length; i += 2) a.push(new THREE.Vector2(q[i] / 10, q[i + 1] / 10)); return a; }), b = new THREE.Box2().setFromPoints(o[0]), g = new Map(), W = r.w / 10;
  for (const a of o) for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const s = [a[j].x, a[j].y, a[i].x, a[i].y], n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 6) || 1, had = new Set(); for (let q = 0; q <= n; q++) { const k = Math.floor(lerp(s[0], s[2], q / n) / 16) * 8192 + Math.floor(lerp(s[1], s[3], q / n) / 16); if (!had.has(k)) { had.add(k); g.has(k) ? g.get(k).push(s) : g.set(k, [s]); } } }
  AREAS.push({ t: 1, r: o, b, rv: 1 }); return { o, b, g, W, v: r.v, t: r.t };
});
const WCELL = [];   // points on water, to know when a mirror is worth drawing
/* height of the river bed below street level: 0 on land */
function riverY(x, z) {
  const y = -z; for (const r of RIV) {
    if (x < r.b.min.x || x > r.b.max.x || y < r.b.min.y || y > r.b.max.y || !inRing(r.o[0], x, y) || r.o.slice(1).some(h => inRing(h, x, y))) continue;
    let d2 = r.W * r.W; const cx = Math.floor(x / 16), cy = Math.floor(y / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of r.g.get((cx + i) * 8192 + cy + j) || []) { const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), q = (x - s[0] - dx * t) ** 2 + (y - s[1] - dy * t) ** 2; if (q < d2) d2 = q; }
    return BED * Math.sqrt(d2) / r.W;
  } return 0;
}
{
  for (const a of AREAS) if (isTank(a)) for (let r = a.r[0], i = 0, j = r.length - 1; i < r.length; j = i++) for (let n = Math.ceil(r[i].distanceTo(r[j]) / 12), k = 0; k < n; k++) WCELL.push([lerp(r[j].x, r[i].x, k / n), -lerp(r[j].y, r[i].y, k / n), 0]);
  /* the river outline cuts a window in the flat ground; bank and water sit below it */
  const tri = (pts, idx, y, col) => { const g = new THREE.BufferGeometry(), n = new Float32Array(pts.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); if (col) { const c = lin(col), a = new Float32Array(pts.length); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); } g.setIndex(idx); return g; };
  const wp = [], wi = [], bp = [], bi = []; for (const r of RIV) { const v = r.o.flat(), k = wp.length / 3; for (const q of v) wp.push(q.x, 0, -q.y); for (const f of THREE.ShapeUtils.triangulateShape(r.o[0], r.o.slice(1))) wi.push(k + f[0], k + f[1], k + f[2]); const m = bp.length / 3; for (let i = 0; i < r.v.length; i += 3) bp.push(r.v[i] / 10, BED * r.v[i + 2] / 10, -r.v[i + 1] / 10); for (const i of r.t) bi.push(m + i); }
  const cut = new THREE.Mesh(tri(wp, wi), new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 2, stencilFunc: 514, stencilFuncMask: 1, stencilZPass: THREE.ReplaceStencilOp })); cut.renderOrder = -55.5;
  const inHole = (m, o) => { Object.assign(m, { stencilWrite: true, stencilRef: 2, stencilFunc: 514, stencilFuncMask: 255, side: THREE.DoubleSide }); o.renderOrder = -49; o.receiveShadow = true; o.frustumCulled = false; return o; };
  /* the water surface reuses the bank triangles, laid flat, so every point knows how deep it is */
  const wq = wp.slice(), dep = wp.filter((_, i) => i % 3 === 0).map(() => .75); for (let i = 1; i < wq.length; i += 3) wq[i] = WL - .012; const m0 = wq.length / 3; for (let i = 0; i < bp.length; i += 3) { wq.push(bp[i], WL, bp[i + 2]); dep.push(WL - bp[i + 1]); } const wg = tri(wq, [...wi, ...bi.map(i => i + m0)], 0, '#3d3e2e'); wg.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1));
  const wm = new THREE.MeshStandardMaterial({ vertexColors: true }); patch(wm, { ...waterLook, key: 'river', tex: ['G'], vhead: 'attribute float aD;varying float vD;', vert: 'vD=aD;', fhead: 'varying float vD;' + WLIB, frag: waterLook.frag.replace('//@depth', 'float cl=exp(-max(vD,0.)*7.);diffuseColor.rgb*=.8+.35*ns(q*.05);diffuseColor.rgb=mix(diffuseColor.rgb,texture(tG,vec3(q*.3,3.)).rgb*vec3(.26,.27,.25),cl*.8);fo=smoothstep(.62,.9,ns(q*2.3)*.6+ns(q*7.)*.4)*smoothstep(.05,.0,vD)*.35;') });
  for (let i = 0; i < wq.length; i += 3) if (dep[i / 3] > .15) WCELL.push([wq[i], wq[i + 2], WL]);
  const bg = tri(bp, bi); bg.computeVertexNormals(); { const a = bg.attributes.normal.array; for (let i = 0; i < a.length; i += 3) if (a[i + 1] < 0) { a[i] *= -1; a[i + 1] *= -1; a[i + 2] *= -1; } }
  const bm = std({}, { key: 'bank', tex: ['G', 'GN', 'W'], fhead: GR, frag: soil + `float st=1.-smoothstep(.55,.85,wn.y),g=smoothstep(.42,.62,w*.6+b*.5)*smoothstep(-1.5,-.7,vWP.y);r=mix(r*.75,gc(6.,P*.3)*vec3(.4,.52,.38),g*(1.-st));vec2 tp=vec2((vWP.x+vWP.z)*.3,vWP.y*.3);r=mix(r,texture(tW,vec3(tp,2.)).rgb*1.1,st);r*=mix(.42,1.,smoothstep(${WL.toFixed(2)},${(WL + .35).toFixed(2)},vWP.y));diffuseColor.rgb=r;pR=.9;`, norm: 'wn=normalize(wn+vec3(nr.x*2.-1.,0.,1.-nr.y*2.)*.5);' });
  const rw = inHole(wm, new THREE.Mesh(wg, wm)), rb = inHole(bm, new THREE.Mesh(bg, bm)), rm = bm.clone(); patch(rm, bm.userData.o); rm.stencilWrite = false; rm.side = THREE.DoubleSide; const rc = new THREE.Mesh(bg, rm); rc.visible = false; rc.frustumCulled = false;
  scene.add(cut, rw, rb, rc); Mirror.hide.push(cut, rw, rb); Mirror.only.push(rc);
}

/* cuts one big loose mesh into tiles, so only the ones in view are drawn */
function tiled(m, S = 240) {
  const a = m.geometry.attributes, p = a.position.array, T = new Map(); for (let i = 0; i < p.length; i += 9) { const k = Math.floor((p[i] + p[i + 3] + p[i + 6]) / 3 / S) * 999 + Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / S); T.has(k) ? T.get(k).push(i / 3) : T.set(k, [i / 3]); }
  return [...T.values()].map(L => { const g = new THREE.BufferGeometry(); for (const n in a) { const c = a[n].itemSize, s = a[n].array, d = new s.constructor(L.length * 3 * c); L.forEach((v, i) => d.set(s.subarray(v * c, (v + 3) * c), i * 3 * c)); g.setAttribute(n, new THREE.BufferAttribute(d, c, a[n].normalized)); } const q = new THREE.Mesh(g, m.material); q.castShadow = q.receiveShadow = true; return q; });
}
/* hand made places too far to be seen through the haze are skipped */
const farCull = { t: 0, tick(dt) { if ((this.t -= dt) > 0) return; this.t = .6; if (!this.L) this.L = scene.children.filter(m => m.isMesh && !m.isInstancedMesh && m.frustumCulled && m.castShadow && (m.geometry.boundingSphere || m.geometry.computeBoundingSphere(), m.geometry.boundingSphere.radius < 500)); const c = cam.position; for (const m of this.L) { const b = m.geometry.boundingSphere, e = m.matrixWorld.elements, x = b.center.x * e[0] + b.center.z * e[8] + e[12], z = b.center.x * e[2] + b.center.z * e[10] + e[14]; const d = Math.hypot(x - c.x, z - c.z); m.visible = d < viewR * 1.05 + b.radius; for (const k of m.children) if (k.isInstancedMesh) k.visible = d < 170 + b.radius; } } };

/* ---------- bridge decks ---------- */
const BW = EDGES.filter(e => e.bw), SK = 1.9, FP = .15;       // SK: how far an approach bank spreads per metre of height
{
  const o = {}, onDeck = (x, z, me) => { const L = RG.get(gk(x, z)) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (e === me || !e.bw) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < e.w / 2 + .1) return true; } return false; };
  for (const e of BW) {
    e.ext = [new Float32Array(e.n), new Float32Array(e.n)]; e.tw = [new Uint8Array(e.n), new Uint8Array(e.n)]; e.wt = new Uint8Array(e.n); const fp = e.c > 4 ? .2 : e.c > 2 ? 1.1 : 1.8, nm = e.nm >= 0 ? CITY.names[e.nm][0] : ''; e.bn = nm;
    for (let k = 0; k < e.n; k++) {
      const [nx, nz] = normalAt(e, k), a = Math.max(0, k - 1), b = Math.min(e.n - 1, k + 1), l = Math.hypot(e.x[b] - e.x[a], e.z[b] - e.z[a]) || 1, tx = (e.x[b] - e.x[a]) / l, tz = (e.z[b] - e.z[a]) / l;
      for (const i of [0, 1]) {
        const s = i ? -1 : 1; let gap = 99, dir = 0, near = null; const cx = Math.floor(e.x[k] / GC), cz = Math.floor(e.z[k] / GC);
        for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const L = RG.get((cx + u) * 4096 + cz + v) || []; for (let q = 0; q < L.length; q += 2) { const f = L[q], j = L[q + 1]; if (f === e || !f.bw) continue; const ax = f.x[j], az = f.z[j], dx = f.x[j + 1] - ax, dz = f.z[j + 1] - az, fl = Math.hypot(dx, dz) || 1; if (Math.abs(dx * tx + dz * tz) / fl < .93) continue; const t = clamp(((e.x[k] - ax) * dx + (e.z[k] - az) * dz) / fl / fl, 0, 1), vx = ax + dx * t - e.x[k], vz = az + dz * t - e.z[k]; if (Math.abs(vx * tx + vz * tz) > 1.6) continue; const lat = (vx * nx + vz * nz) * s; if (lat < 2) continue; const g = lat - e.w / 2 - f.w / 2; if (g < gap) { gap = g; near = f; dir = f.i > e.i ? 1 : 2; if (f.c > 3 || e.c > 3) dir = 2; } } }
        if (gap < 7) { e.ext[i][k] = Math.max(0, gap / 2) + .02; e.tw[i][k] = dir; if (e.c > 3 && near.c < 4 && near.nm >= 0) e.bn = CITY.names[near.nm][0]; } else { const w = e.w / 2 + fp * .6; e.ext[i][k] = onDeck(e.x[k] + nx * s * w, e.z[k] + nz * s * w, e) ? 0 : fp; }
      }
    }
    for (let k = 0; k < e.n - 1; k++) { for (let q = 0; q <= 4 && !e.wt[k]; q++) for (const s of [-1, 0, 1]) { const x = lerp(e.x[k], e.x[k + 1], q / 4), z = lerp(e.z[k], e.z[k + 1], q / 4), L = e.cum[k + 1] - e.cum[k] || 1, w = s * (e.w / 2 + .5); if (riverY(x - (e.z[k + 1] - e.z[k]) / L * w, z + (e.x[k + 1] - e.x[k]) / L * w) < 0) e.wt[k] = 1; } }
  }
}
/* everything raised near a point: flyovers and bridges. hw is the edge of what you can stand on */
const decksAt = (x, z) => { const R = []; const cx = Math.floor(x / GC), cz = Math.floor(z / GC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = RG.get((cx + i) * 4096 + cz + j); if (!L) continue; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (!e.h) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, l = Math.hypot(dx, dz) || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l / l, 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz); if (d > e.w / 2 + 7) continue; const i2 = (x - px) * -dz + (z - pz) * dx > 0 ? 0 : 1; R.push({ e, k, d, bw: e.bw, tw: e.bw ? e.tw[i2][k] : 0, wet: e.bw ? e.wt[k] : 0, w: e.w / 2, hw: e.w / 2 + (e.bw ? lerp(e.ext[i2][k], e.ext[i2][k + 1], t) : 0), h: lerp(e.h[k], e.h[k + 1], t), px, pz }); } } return R; };
{
  const C = { p: [], c: [], t: [] }, K = { p: [], n: [], a: [], ix: [], k: 0 }, S = c => lin(c), CON = S('#a39d92'), DK = S('#6f6a62'), WH = S('#e9e7df');
  const quad = (a, b, d, e, col, y0, y1, yt) => { for (const v of [a, b, d, a, d, e]) { C.p.push(...v); C.c.push(col.r, col.g, col.b); } for (const i of [0, 0, 1, 0, 1, 1]) yt === undefined ? C.t.push(0, 9, 0, 1) : C.t.push(0, i ? y1 : y0, yt, .6); };
  const pave = (A, N, kind) => { const k = K.k; A.forEach(v => { K.p.push(...v.slice(0, 3)); K.n.push(...N); K.a.push(v[3], v[4], kind); }); K.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); K.k += 4; };
  const at = (e, k, s, t = 0) => { const [ax, az] = normalAt(e, k), [bx, bz] = normalAt(e, Math.min(k + 1, e.n - 1)), j = Math.min(k + 1, e.n - 1), nx = lerp(ax, bx, t) * s, nz = lerp(az, bz, t) * s, x = lerp(e.x[k], e.x[j], t), z = lerp(e.z[k], e.z[j], t), h = lerp(e.h[k], e.h[j], t); return (w, y) => [x + nx * w, h + y, z + nz * w]; };
  /* a bar that runs along the deck from A to B, offset o0..o1, height y0..y1 */
  const bar = (A, B, o0, o1, y0, y1, col) => { const T = [y0, y1, y1]; quad(A(o0, y0), B(o0, y0), B(o0, y1), A(o0, y1), col, ...T); quad(A(o1, y0), B(o1, y0), B(o1, y1), A(o1, y1), col, ...T); quad(A(o0, y1), B(o0, y1), B(o1, y1), A(o1, y1), col, ...T); quad(A(o0, y0), A(o1, y0), A(o1, y1), A(o0, y1), col, ...T); quad(B(o0, y0), B(o1, y0), B(o1, y1), B(o0, y1), col, ...T); };
  const STY = { 'Thiru Vi Ka Bridge': ['mural', ['#7f9a86', '#7d9690', '#8a9c7e', '#95a184']], 'Napier Bridge': ['balus'], 'Kotturpuram Bridge': ['solid', ['#b5afa2']], 'St. Andrews Bridge': ['steel', ['#3b4044']], 'Harris Bridge': ['posts', ['#8aa389', '#d9d6c8', '#93808e']], 'Periyar Bridge': ['posts', ['#93a985', '#e8e6dc', '#93a985']], 'College Bridge': ['steel', ['#c79a86']], 'Commander-In-Chief Bridge': ['solid', ['#7488a6', '#7b90ad', '#6d82a2']], 'Munro Bridge': ['solid', ['#b9b1a0']], 'Quaid-e-Milleth Bridge': ['posts', ['#c8c2b4', '#b5ae9e', '#c8c2b4']], 'Broken Bridge': ['ruin'] };
  const ARCH = new Set(['St. Andrews Bridge', 'Harris Bridge', 'College Bridge', 'Commander-In-Chief Bridge', 'Munro Bridge', 'Periyar Bridge']);
  const parapet = (e, k, s, w) => {
    const st = STY[e.bn] || (e.c > 4 ? ['steel', ['#7d8488']] : ['solid', ['#b8b1a3']]), L = e.cum[k + 1] - e.cum[k], n = Math.max(1, Math.round(L / 1.5)), T = q => at(e, k, s, q / n), y0 = -.05, id = q => Math.floor((e.cum[k] + L * q / n) / 3);
    for (let q = 0; q < n; q++) {
      const A = T(q), B = T(q + 1), j = id(q), pick = st[1] && S(st[1][j % st[1].length]);
      if (st[0] === 'ruin') { if (hash(e.i + j * 3.1) < .55) continue; bar(A, at(e, k, s, (q + .12) / n), w - .2, w, y0, .9, CON); if (hash(j * 7.7) < .5) bar(A, B, w - .16, w - .04, .6, .72, CON); }
      else if (st[0] === 'steel') { bar(A, at(e, k, s, (q + .05) / n), w - .14, w - .04, y0, 1.25, pick); for (const y of [.35, .62, .9, 1.18]) bar(A, B, w - .1, w - .05, y, y + .06, pick); bar(A, B, w - .25, w, y0, .2, CON); }
      else if (st[0] === 'balus') { bar(A, B, w - .3, w, y0, .28, WH); bar(A, B, w - .3, w, .88, 1.05, WH); for (let u = 0; u < 4; u++) bar(at(e, k, s, (q + u / 4 + .06) / n), at(e, k, s, (q + u / 4 + .17) / n), w - .22, w - .08, .28, .88, WH); if (q % 3 === 0) bar(A, at(e, k, s, (q + .2) / n), w - .34, w + .04, y0, 1.2, WH); }
      else if (st[0] === 'posts') { bar(A, B, w - .2, w, y0, .5, S(st[1][2])); if (q % 2 === 0) bar(A, at(e, k, s, (q + .2) / n), w - .28, w + .06, y0, 1.35, S(st[1][q % 4 ? 0 : 1])); for (const y of [.75, 1, 1.22]) bar(A, B, w - .13, w - .08, y, y + .04, S('#3c423c')); for (let u = 0; u < 5; u++) bar(at(e, k, s, (q + u / 5) / n), at(e, k, s, (q + u / 5 + .03) / n), w - .12, w - .09, .5, 1.24, S('#3c423c')); }
      else { bar(A, B, w - .22, w, y0, 1, pick); bar(A, B, w - .27, w + .04, 1, 1.1, st[0] === 'mural' ? S('#dcd8ca') : CON); if (st[0] === 'mural' && j % 2) { const c = S(['#ded8c6', '#c2a877', '#c4ccc8', '#a9857c'][j % 4]); bar(at(e, k, s, (q + .2) / n), at(e, k, s, (q + .8) / n), w - .235, w - .2, .22, .82, c); } }
    }
  };
  const top = new Ribbon(), wall = (A, B, y0, y1, w, col) => quad(A(w, y0), B(w, y0), B(w, y1), A(w, y1), col);
  const PM = new Maker();
  for (const e of BW) {
    top.strip(e, 0, 0, e.h.map(h => h + .02 + (5 - e.c) * .003)); const slab = e.c > 4 ? .3 : .4;
    for (let k = 0; k < e.n - 1; k++) {
      const wet = e.wt[k], mu = e.h[k] + e.h[k + 1];
      for (const i of [0, 1]) {
        const s = i ? -1 : 1, hw = e.w / 2, A = at(e, k, s), B = at(e, k + 1, s), xa = e.ext[i][k], xb = e.ext[i][k + 1], tw = e.tw[i][k] && e.tw[i][k + 1]; const ua = e.cum[k], ub = e.cum[k + 1]; if (!xa && !xb) continue; const wa = hw + xa, wb = hw + xb, [nx, nz] = normalAt(e, k);
        if (tw) {
          pave([[...A(hw, .03), 0, ua], [...B(hw, .03), 0, ub], [...B(wb, .03), 1, ub], [...A(wa, .03), 1, ua]], [0, 1, 0], 0);
          if (e.tw[i][k] === 1 && e.c < 3 && mu > .2) { const n = Math.max(1, Math.round((ub - ua) / 1.1)); for (let q = 0; q < n; q++) { const a = at(e, k, s, q / n), b = at(e, k, s, (q + 1) / n), w = lerp(wa, wb, (q + .5) / n); if (e.bn !== 'Napier Bridge') bar(a, b, w - .2, w + .2, 0, .82, q % 2 ? S('#2a2928') : S('#d8d5cb')); } }
        } else {
          const y = e.c > 4 ? .03 : FP; if (y > .1) pave([[...A(hw, 0), 0, ua], [...B(hw, 0), 0, ub], [...B(hw + .02, y), .1, ub], [...A(hw + .02, y), .1, ua]], [-nx * s, .2, -nz * s], 1), pave([[...A(hw + .02, y), .1, ua], [...B(hw + .02, y), .1, ub], [...B(hw + .18, y), .25, ub], [...A(hw + .18, y), .25, ua]], [0, 1, 0], 1);
          pave([[...A(hw + .1, y - .002), 0, ua], [...B(hw + .1, y - .002), 0, ub], [...B(wb, y), 1, ub], [...A(wa, y), 1, ua]], [0, 1, 0], 0);
          if (!wet && mu > .06) { const g = (F, w, h) => { const q = F(w + h * SK, 0); q[1] = -.02; return q; }; pave([[...A(wa, y), 0, ua], [...B(wb, y), 0, ub], [...g(B, wb, e.h[k + 1] + y), 1, ub], [...g(A, wa, e.h[k] + y), 1, ua]], [nx * s * .4, .9, nz * s * .4], 2); }
        }
        if (wet) {
          if (!tw) parapet(e, k, s, Math.min(wa, wb));
          if (e.bn === 'Broken Bridge') { const y = -.9; wall(A, B, y, FP, wa, DK); }
          else if (!ARCH.has(e.bn)) { wall(A, B, -slab, FP, wa, CON); quad(A(wa, -slab), B(wb, -slab), B(wb - .7, -slab), A(wa - .7, -slab), DK); wall(A, B, -(slab + .65), -slab, wa - .7, CON); }
          quad(A(0, -(slab + .65)), B(0, -(slab + .65)), B(wb - .02, -(slab + (ARCH.has(e.bn) ? 0 : .65))), A(wa - .02, -(slab + (ARCH.has(e.bn) ? 0 : .65))), DK);
        }
        /* end wall where the land stops */
        for (const [q, F, w] of [[k - 1, A, wa], [k + 1, B, wb]]) if (wet && !(q >= 0 && q < e.n - 1 && e.wt[q])) { const h = F(0, 0)[1]; quad(F(0, FP * .1), F(w + (tw ? 0 : .5), FP * .1), F(w + (tw ? 0 : .5), -h - 2.4), F(0, -h - 2.4), CON); }
      }
    }
    /* piers and lamps, worked out along the wet part */
    let s0 = 1e9, s1 = 0; for (let k = 0; k < e.n - 1; k++) if (e.wt[k]) { s0 = Math.min(s0, e.cum[k]); s1 = Math.max(s1, e.cum[k + 1]); } const o = {}, L = s1 - s0; if (!(L > 0)) continue;
    const mid = Math.min(e.n - 2, e.n >> 1), x0 = e.ext[0][mid], x1 = e.ext[1][mid], W = e.w + x0 + x1, off = (x0 - x1) / 2, arch = ARCH.has(e.bn) && L > 24, bay = arch ? 11 : e.bn === 'Broken Bridge' ? 11 : e.bn === 'Napier Bridge' ? L / 6 : 19, n = Math.max(1, Math.round(L / bay));
    for (let q = 1; q < n; q++) { along(e, s0 + L * q / n, o); const x = o.x - o.dz * off, z = o.z + o.dx * off, yw = Math.atan2(o.dx, o.dz), h = o.y - (arch ? .6 : slab + .6); PM.push(x, 0, z, yw); if (e.bn === 'Broken Bridge') { for (const u of [-1, 1]) PM.box(.55, h + 2.5, .7, u * (W / 2 - .6), (h - 2.5) / 2, 0, '#8d8577'); PM.box(W, .5, .9, 0, h - .2, 0, '#968e80'); } else { PM.box(W - (arch ? .1 : 2), h + 2.5, arch ? 1.5 : 1.1, 0, (h - 2.5) / 2, 0, arch ? '#a79b86' : '#9c968a'); if (!arch) PM.box(W - .8, .7, 1.6, 0, h - .3, 0, '#a39d92'); PM.box(W + .6, .5, arch ? 2.6 : 2.2, 0, WL + .1, 0, '#8a857a'); } PM.pop(); }
    if (arch) for (let q = 0; q < n; q++) for (let u = 0; u < 10; u++) { const f = v => { const t = (q + v / 10) / n; along(e, s0 + L * t, o); const r = Math.abs(v / 10 * 2 - 1), y = r > .88 ? WL - .5 : -1.25 + Math.sqrt(1 - (r / .88) ** 2) * (o.y + .7); return { x: o.x, z: o.z, nx: -o.dz, nz: o.dx, y: Math.min(y, o.y - .5), h: o.y }; }, a = f(u), b = f(u + 1), c = S('#a89c88'); for (const [i, s] of [[0, 1], [1, -1]]) { const w = e.w / 2 + e.ext[i][mid]; if (!e.tw[i][mid]) quad([a.x + a.nx * w * s, a.y, a.z + a.nz * w * s], [b.x + b.nx * w * s, b.y, b.z + b.nz * w * s], [b.x + b.nx * w * s, b.h + FP, b.z + b.nz * w * s], [a.x + a.nx * w * s, a.h + FP, a.z + a.nz * w * s], c); quad([a.x, a.y, a.z], [b.x, b.y, b.z], [b.x + b.nx * w * s, b.y, b.z + b.nz * w * s], [a.x + a.nx * w * s, a.y, a.z + a.nz * w * s], DK); } }
    if (e.c < 3 && L > 36) for (const [i, s] of [[0, 1], [1, -1]]) if (!e.tw[i][mid]) for (let q = 0; q < Math.round(L / 28); q++) { along(e, s0 + L * (q + .5) / Math.round(L / 28), o); const w = e.w / 2 + e.ext[i][mid] - .5, x = o.x - o.dz * w * s, z = o.z + o.dx * w * s; (XI[ckey(x, z)] = XI[ckey(x, z)] || []).push(['lamp', x, o.y + FP, z, Math.atan2(o.dz * s, -o.dx * s)]); }
    /* Napier: six bowstring arches on each line of ribs */
    if (e.bn === 'Napier Bridge' && e.c < 3) for (const [i, s] of [[0, 1], [1, -1]]) {
      if (e.tw[i][mid] === 2) continue; const N = 6, w = e.w / 2 + (e.tw[i][mid] ? e.ext[i][mid] : .45), bl = L / N, col = ['#eceae2', '#1c1c1e'];
      for (let q = 0; q < N; q++) { along(e, s0 + bl * (q + .5), o); PM.push(o.x - o.dz * w * s, o.y, o.z + o.dx * w * s, Math.atan2(o.dx, o.dz)); const M = 16, H = 5.6, Z = bl - .8; PM.box(.62, .8, bl, 0, .3, 0, '#e6e4db'); for (const u of [-1, 1]) PM.box(.95, 1.9, .9, 0, .85, u * (bl / 2 - .1), '#e6e4db'); let kc = 0; for (let u = 0; u < M; u++) { const t0 = u / M, t1 = (u + 1) / M, y0 = 4 * t0 * (1 - t0) * H + .7, y1 = 4 * t1 * (1 - t1) * H + .7, z0 = (t0 - .5) * Z, z1 = (t1 - .5) * Z; const a = Math.atan2(y1 - y0, z1 - z0), l = Math.hypot(z1 - z0, y1 - y0), n = Math.round(l / .43); for (let c = 0; c < n; c++) for (const r of [0, 1]) { const t = (c + .5) / n, h = (r - .5) * .43, k = (c + r + kc) & 1; PM.box(.6, .43, l / n + (c === n - 1 || !c ? .07 : 0), 0, lerp(y0, y1, t) + Math.cos(a) * h, lerp(z0, z1, t) - Math.sin(a) * h, col[k], k ? 0 : .25, -a); } kc += n; if (u && u % 2 === 0) for (let y = .5, c = 0; y < y0 - .1; y += .4, c++) PM.box(.34, .4, .4, 0, y + .2, z0, col[c & 1], c & 1 ? 0 : .12); } PM.pop(); }
    }
    /* Adyar bridge: mosaic bowls on plinths at the ends */
    if (e.bn === 'Thiru Vi Ka Bridge' && e.c < 3) for (const q of [s0 - 5, s1 + 5]) { along(e, q, o); const i = e.tw[0][mid] ? 1 : 0, s = i ? -1 : 1, w = e.w / 2 + e.ext[i][mid] + 1.4; PM.push(o.x - o.dz * w * s, 0, o.z + o.dx * w * s, Math.atan2(o.dx, o.dz)); PM.box(2.2, o.y + 1.3, 2.2, 0, (o.y + 1.3) / 2, 0, '#c9bfa8'); PM.box(1.7, 1, 1.7, 0, o.y + 1.8, 0, '#7485a8'); PM.cyl(1.9, .5, .9, 0, o.y + 2.75, 0, '#8394b4', 20); PM.cyl(1.95, 1.9, .12, 0, o.y + 3.25, 0, '#d5d8dc', 20); PM.pop(); }
  }
  /* rail lines at street level cross on plain girders */
  for (const r of CITY.rail) if (!r[0]) { const l = railLine(r[1], 3.6), o = {}; for (let s = 0; s < l.len; s += 4) { along(l, Math.min(s + 2, l.len), o); if (riverY(o.x, o.z) >= -.02) continue; PM.push(o.x, 0, o.z, Math.atan2(o.dx, o.dz)); PM.box(4.2, .9, 4.05, 0, -.5, 0, '#5a5f60'); for (const u of [-1, 1]) { PM.box(.1, .07, 4.05, u * 2.05, 1, 0, '#8d9294'); PM.box(.07, 1, .07, u * 2.05, .5, 0, '#8d9294'); } if ((s / 4 | 0) % 3 === 0) PM.box(3.6, 1.6, 1, 0, -1.7, 0, '#9c968a'); PM.pop(); } }
  NODES.forEach(L => { const f = L.filter(([e]) => e.bw); if (!f.length) return; let r = 0, c = 9, x, y, z; for (const [e, d] of f) { const k = d > 0 ? 0 : e.n - 1; x = e.x[k]; z = e.z[k]; y = e.h[k]; r = Math.max(r, e.w / 2); c = Math.min(c, e.c); } if (L.length > 1) top.disc(x, z, r, c, y + .018); });
  const tm = top.mesh(roadMat.clone()); patch2(tm.material, roadMat); tm.receiveShadow = true; tm.frustumCulled = false; scene.add(tm);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C.c, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(C.t, 4)); g.computeVertexNormals();
  /* sunlight bounced off moving water plays on the underside and the piers */
  const o0 = deckMat.userData.o, bmat = std({ vertexColors: true, side: THREE.DoubleSide }, { ...o0, key: 'bdeck', uni: WUNI, fhead: o0.fhead + 'uniform sampler2D tWv;', last: '/* only under the deck and on what stands in the water: it used to draw bright squiggles on the dividers and parapets above */if(uNight<.5&&(wn.y<-.4||wn.y<.3&&vWP.y<-.2)){vec2 cp=wn.y<-.4?vWP.xz:vec2(vWP.x+vWP.z,vWP.y*1.4);vec2 c1=texture2D(tWv,cp*.13+uT*vec2(.021,.013)).rg-.5,c2=texture2D(tWv,cp*.19-uT*vec2(.017,.024)).rg-.5;float ca=pow(clamp(1.-abs(c1.x+c2.y)*3.4,0.,1.),5.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*ca*.16*uSunD.y*exp(-max(vWP.y+1.5,0.)*.38)*(1.-uWet);}' });
  scene.add(...tiled(new THREE.Mesh(g, bmat)));
  const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(K.p, 3)); kg.setAttribute('normal', new THREE.Float32BufferAttribute(K.n, 3)); kg.setAttribute('aK', new THREE.Float32BufferAttribute(K.a, 3)); kg.setIndex(K.ix); const pm = pathMat.clone(); patch(pm, pathMat.userData.o); pm.side = THREE.DoubleSide; const km = new THREE.Mesh(kg, pm); km.receiveShadow = true; scene.add(km); scene.add(...tiled(PM.mesh()));
}

/* ---------- where you can be ---------- */
/* the surface under a point, given how high you already are. up: how far you can step up */
function floorAt(x, z, y, up = .85) {
  const rv = riverY(x, z); let f = rv < 0 ? rv : y < .6 ? groundH(x, z) : 0;
  for (const d of decksAt(x, z)) { let h; if (d.bw) { const out = d.d - d.hw; if (out <= 0) h = d.h + (d.d > d.w && !d.tw && d.e.c < 5 ? FP * smooth(0, .12, d.d - d.w) : .02); else if (!d.wet && out < d.h * SK) h = d.h - out / SK; else continue; } else if (d.d <= d.hw + .1) h = d.h; else continue; if (h <= y + up && h > f) f = h; }
  return f;
}
/* a raised thing you would run into from below or from the side */
const blockedDeck = (x, z, y) => decksAt(x, z).some(d => d.bw ? !d.wet && d.d < d.hw && d.h > y + .85 : d.d < d.hw + .5 && d.h > y + .85 && d.h < 2.4);
const seaDeep = (x, z) => areaAt(x, z) === 0 && [[-12, 0], [-6, 0], [0, 7], [0, -7]].every(([a, b]) => areaAt(x + a, z + b) === 0);
const pondDeep = (x, z) => riverY(x, z) === 0 && areaAt(x, z) === 1 && [[-3, 0], [3, 0], [0, 3], [0, -3]].every(([a, b]) => areaAt(x + a, z + b) === 1);
const deepAt = (x, z, y) => y < .5 && (floorAt(x, z, y) < -1.78 || y > -.1 && !decksAt(x, z).some(d => d.d < d.hw && Math.abs(d.h - y) < .6) && (seaDeep(x, z) || pondDeep(x, z)));
function inSolid(x, z, r) { const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of colliders.get((cx + i) + '_' + (cy + j)) || []) { if (b.soft || b.gone || x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue; const t = { x, z }; if (hitOne(b, t, r)) return true; } return false; }
const clearAt = (x, z, r = .9) => x > BX[0] + 27 && x < BX[2] - 7 && -z > BX[1] + 27 && -z < BX[3] - 27 && riverY(x, z) > -.2 && areaAt(x, z) !== 0 && !pondDeep(x, z) && !blockedDeck(x, z, 0) && !inSolid(x, z, r) && !PILLARS.some(q => Math.hypot(q[0] - x, q[1] - z) < q[3] + r);
/* the exact spot if it is clear, else the nearest clear ground */
function nearestClear(x, z, r = .9) { if (clearAt(x, z, r)) return [x, z]; for (let d = 1.5; d < 420; d += d < 30 ? 1.5 : 5) { const n = Math.max(8, Math.min(40, d * 1.6 | 0)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + d, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d; if (clearAt(u, v, r)) return [u, v]; } } return farClear(x, z, r); }
/* a long way out at sea: find the closest shore, load it, then look for clear ground there */
function farClear(x, z, r) {
  for (let d = 420; d < 6000; d += 15) for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d; if (u < BX[0] + 60 || u > BX[2] - 60 || -v < BX[1] + 60 || -v > BX[3] - 60 || areaAt(u, v) === 0 || riverY(u, v) < 0) continue; streamChunks(u, v, 600); if (clearAt(u, v, r)) return [u, v]; }
  return null;
}

/* ---------- things that give way ---------- */
const Give = {
  v: 0, live: [], bits: null, n: 0,
  hit(b, P) {
    b.gone = true; const s = b.soft, v = Math.min(12, this.v); P.sp *= s.k === 'wall' ? .82 : .93; Snd.bump(s.k === 'wall' ? 5 : 2.5); shake = Math.min(.35, shake + .08);
    if (s.k === 'wall') { if (s.L && s.L.length) { for (const [A, i] of s.L) A[i + 4] = A[i + 5] = 0; Scatter.fill(Scatter.at[0], Scatter.at[1]); } for (const [m, i0, i1] of [[s.G.userData.fm, s.v0, s.v1], [s.G.userData.km, s.k0, s.k1]]) if (m && i1 > i0) { const a = m.geometry.attributes.position; for (let i = i0; i < i1; i++) a.array[i * 3 + 1] = a.array[i * 3 + 1] > .3 ? .05 + hash(i) * .16 : 0; a.addUpdateRange(i0 * 3, (i1 - i0) * 3); a.needsUpdate = true; } this.burst(b, P, s.steel ? 3 : 9, .9); }
    else { const A = s.it, i = s.i; this.live.push({ A, i, vx: Math.sin(P.dir) * v * .45 * Math.sign(P.sp || 1), vz: Math.cos(P.dir) * v * .45 * Math.sign(P.sp || 1), w: (hash(i + v) - .5) * 5, t: .8 }); if (A[i + 5] > 0) { A[i + 5] *= -1; } if (s.k === 'cart') this.burst(b, P, 5, .6); }
  },
  burst(b, P, n, y) { const B = this.bits = this.bits || Array.from({ length: 28 }, () => { const m = new THREE.Mesh(this.chip = this.chip || new THREE.IcosahedronGeometry(.075, 0).scale(1.5, .8, 1), propBit); m.scale.setScalar(.55 + Math.random() ** 2 * 1.1); m.visible = false; m.castShadow = true; scene.add(m); return { m, t: 0 }; }); for (let k = 0; k < n; k++) { const q = B[this.n++ % B.length]; q.t = 2.2; q.m.visible = true; const f = P.L / 2 + .5 + Math.random() * .8, e = (Math.random() - .5) * (P.W + .8); q.m.position.set(P.x + P.fx * f + P.fz * e, P.y + .2 + Math.random() * y, P.z + P.fz * f - P.fx * e); q.v = [P.fx * this.v * .5 + (Math.random() - .5) * 4, 1.5 + Math.random() * 3, P.fz * this.v * .5 + (Math.random() - .5) * 4]; q.r = Math.random() * 9; q.y0 = P.y; } },
  tick(dt) { farCull.tick(dt);
    if (this.live.length) { for (const l of this.live) { l.t -= dt; const f = Math.max(0, l.t / .8); l.A[l.i] += l.vx * f * dt; l.A[l.i + 2] += l.vz * f * dt; l.A[l.i + 3] += l.w * f * dt; } this.live = this.live.filter(l => l.t > 0); Scatter.fill(Scatter.at[0], Scatter.at[1]); }
    if (this.bits) for (const q of this.bits) if (q.t > 0) { q.t -= dt; q.v[1] -= 14 * dt; const p = q.m.position; p.x += q.v[0] * dt; p.y += q.v[1] * dt; p.z += q.v[2] * dt; { const dx = p.x - P.x, dz = p.z - P.z, f = dx * P.fx + dz * P.fz, e = dx * P.fz - dz * P.fx, w = P.W / 2 + .25; if (Math.abs(f) < P.L / 2 + .2 && Math.abs(e) < w) { const o = (e < 0 ? -w : w) - e; p.x += P.fz * o; p.z -= P.fx * o; } } /* never inside the vehicle */ if (p.y < q.y0 + .05) { p.y = q.y0 + .05; q.v = [q.v[0] * .4, -q.v[1] * .25, q.v[2] * .4]; } q.m.rotation.set(q.r * q.t, q.r, q.r * q.t * .7); if (q.t <= 0) q.m.visible = false; }
  }
};
const propBit = std({ color: lin('#9a968d') }, { key: 'bit', frag: 'pR=.95;diffuseColor.rgb*=.7+.6*ns(vWP.xz*9.+vWP.y*7.);' });

/* is a river or tank in view? the nearest one that can be seen sets the mirror's height */
Mirror.find = () => { const c = cam.position, f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), near = [], k = Math.cos(Math.atan(Math.tan(cam.fov * .00873) * cam.aspect) + .12); for (const w of WCELL) { const dx = w[0] - c.x, dz = w[1] - c.z, d = Math.hypot(dx, dz); if (d < 230 && (d < 14 || (dx * f.x + dz * f.z) / d > k * Math.hypot(f.x, f.z))) near.push([d, w]); } near.sort((a, b) => a[0] - b[0]); let lv = null, a = 9, b = 9, e = -9, g = -9; const v = new THREE.Vector3(); for (let i = 0; i < near.length; i += Math.max(1, near.length / 24 | 0)) { const w = near[i][1]; if (lv !== null && w[2] !== lv || sight(c.x, c.z, w[0], w[1], c.y, w[2]) <= .97) continue; lv = w[2]; if (near[i][0] < 9) return lv; v.set(w[0], w[2] - .5, w[1]).project(cam); if (v.z > 1) continue; a = Math.min(a, v.x); e = Math.max(e, v.x); b = Math.min(b, v.y); g = Math.max(g, v.y); }
  /* the share of the picture its outline covers; a sliver of water keeps the sky's reflection only */
  const s = lv === null ? 0 : Math.max(0, Math.min(1, e) - Math.max(-1, a)) * Math.max(0, Math.min(1, g) - Math.max(-1, b)) / 4; Mirror.part = s; return s > (Mirror.want === null ? .01 : .0015) ? lv : null; };
/* where the sea starts, for the surf */
{ const N = 512, z0 = -BX[3], z1 = -BX[1], a = new Float32Array(N * 4), sea = (x, z) => areaAt(x, z) === 0; for (let i = 0; i < N; i++) { const z = z0 + (i + .5) / N * (z1 - z0); let x = BX[2] - 6; if (sea(x, z)) { while (x > BX[0] && sea(x, z)) x -= 14; let lo = x, hi = x + 14; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; sea(m, z) ? hi = m : lo = m; } x = hi; } else x = BX[2] - 2; a[i * 4] = x; } const t = new THREE.DataTexture(a, N, 1, THREE.RGBAFormat, 1015); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; W.tShore.value = t; W.uShZ.value.set(z0, z1 - z0); }
