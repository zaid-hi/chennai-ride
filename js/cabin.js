/* Cars, vans and trucks with real windows and somebody at the wheel.
   The panes are taken out of each model's points and drawn see-through, as in the buses (openBus in models.js). Behind them is what the models already have (seats, dashboard, wheel) and a dark lining:
   doors, floor and roof as seen from inside, which the models lack. Cars made with the wheel on the left get it on the right. Nobody sits in a parked one: those keep their dark panes.
   n: how many corners the near and middle model have, g: which triangles are glass in each, from and to. They belong to assets/v/*.bin: work them out again if those files change. uv: a dull dark spot of the paint sheet, for the lining
   y: height of the window sill, x: half width there, f: floor, z: back and front of the cabin, r: the roof from back to front [z, height, half width], w: the steering wheel, middle and size, s: where the driver's hips are, and the size of people here */
const CABIN = {
  K: {
    hatch: {n: [30081, 8997], g: [[0, 56, 1019, 1034, 8125, 8137, 9168, 9183, 9509, 9521, 9947, 9949, 9977, 9979, 9981, 10027], [0, 8, 303, 306, 1051, 1053, 2439, 2441, 2862, 2865, 2929, 2931, 2988, 2991, 2992, 2997, 2998, 2999]], uv: [.7756, .3997], y: .92, x: .66, f: .28, z: [-1.6, .93], r: [[-1.2, 1.2, .45], [-1.0, 1.33, .5], [-.67, 1.34, .5], [-.33, 1.34, .5], [.01, 1.315, .5], [.3, 1.255, .5]], w: [.35, .92, .38, .34, .33, .14], s: [-.35, .46, -.03, .9]},
    compact: {n: [52845, 8946], g: [[15529, 15735, 15997, 16017, 17312, 17332, 17559, 17615], [1157, 1158, 2752, 2767, 2795, 2798, 2805, 2806, 2903, 2907, 2976, 2982]], uv: [.4534, .0597], y: .86, x: .67, f: .26, z: [-1.55, .85], r: [[-1.2, 1.24, .46], [-.9, 1.295, .48], [-.6, 1.305, .48], [-.3, 1.305, .48], [0, 1.278, .48], [.27, 1.21, .46]], w: [.32, .81, .27, .36, .34, .2], s: [-.32, .44, -.13, .9]},
    sedan: {n: [38238, 8712], g: [[12356, 12628], [1527, 1528, 2036, 2037, 2091, 2092, 2100, 2101, 2836, 2892, 2900, 2902]], uv: [.6562, .1763], y: .9, x: .65, f: .26, z: [-1.5, 1.05], r: [[-.95, 1.31, .45], [-.64, 1.338, .5], [-.33, 1.35, .5], [0, 1.334, .5], [.29, 1.279, .5], [.5, 1.23, .47]], w: [.42, .93, .64, .32, .33, .36], s: [-.42, .475, .14, .9]},
    van: {n: [44997, 8982], g: [[10535, 10731], [1936, 1947, 1948, 1979]], uv: [.6438, .4683], y: 1.2, x: .62, f: .42, z: [-1.5, 1.42], r: [[-1.35, 1.75, .5], [-.84, 1.77, .5], [-.33, 1.77, .5], [.18, 1.77, .5], [.69, 1.75, .45], [1.15, 1.65, .45]], w: [.28, 1.08, 1.23, .41, .54, .43], s: [-.28, .86, .8, .95], up: 1},
    amby: {n: [36894, 9000], g: [[9872, 9960, 9961, 10090, 10154, 10218], [596, 597, 612, 613, 699, 700, 1942, 1947, 1948, 1950, 1951, 1981, 1986, 1996]], uv: [.0656, .528], y: 1.08, x: .72, f: .3, z: [-1.2, .98], r: [[-1.0, 1.42, .55], [-.66, 1.53, .58], [-.32, 1.55, .58], [.02, 1.55, .58], [.36, 1.54, .58], [.65, 1.45, .55]], s: [-.4, .63, .1, .95]},
    lorry: {n: [88554, 10455], g: [[2940, 2942, 2944, 2946, 2948, 2950, 2952, 2954], [555, 557, 559, 561, 563, 565, 741, 743, 744, 747, 2037, 2038, 2244, 2245]], uv: [.765, .9403]},
    truck: {n: [39858, 8919], g: [[7228, 7402], [1944, 1950, 1951, 1957]], uv: [.4622, .8664], y: 1.15, x: .96, f: .42, z: [1.48, 2.7], r: [[1.48, 1.9, .85], [1.97, 1.91, .85], [2.23, 1.91, .85], [2.49, 1.905, .85], [2.72, 1.8, .85]], s: [-.55, .94, 2.04, 1], up: 1}
  },
  /* the lining: four walls below the windows, floor and roof. Gives corners, normals and triangles that face inwards */
  lining(c) {
    const p = [], n = [], ix = [], q = (a, b, d, e, N) => { const k = p.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], f = (u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2] > 0; p.push(...a, ...b, ...d, ...e); for (let i = 0; i < 4; i++) n.push(...N); ix.push(...(f ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); };
    const { x, y, f, z: [b, a], r } = c; for (const s of [-1, 1]) q([s * x, f, b], [s * x, f, a], [s * x, y, a], [s * x, y, b], [-s, 0, 0]);
    q([-x, f, b], [x, f, b], [x, f, a], [-x, f, a], [0, 1, 0]); q([-x, f, a], [x, f, a], [x * .94, y, a], [-x * .94, y, a], [0, 0, -1]); q([-x, f, b], [x, f, b], [x * .9, y, b], [-x * .9, y, b], [0, 0, 1]);
    for (let i = 0; i < r.length - 1; i++) { const [z0, y0, w0] = r[i], [z1, y1, w1] = r[i + 1]; q([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1], [0, -1, 0]); } return { p, n, ix };
  },
  /* g: the model, L: its two lists of corners. Returns the glass and both lists without it; adds the lining to the model's own corners, so a cabin costs no extra draw */
  cut(k, g, L) {
    const c = this.K[k], A = g.attributes, P = A.position, extra = L[0].length - c.n[0]; if (extra < 0 || extra > 12 || L[1].length - c.n[1] !== extra) return null; let H = null;
    if (c.r) {
      H = this.lining(c); const n0 = P.count, m = H.p.length / 3; if (n0 + m > 65535) return null;
      for (const [a, b] of Object.entries(A)) { const o = new b.array.constructor((n0 + m) * b.itemSize), M = o instanceof Int8Array ? 127 : 1, U = o instanceof Uint16Array ? 65535 : o instanceof Int16Array ? 32767 : 1; o.set(b.array); for (let i = 0; i < m; i++) { const j = (n0 + i) * b.itemSize; if (a === 'position') o.set(H.p.slice(i * 3, i * 3 + 3), j); else if (a === 'normal') for (let e = 0; e < 3; e++) o[j + e] = H.n[i * 3 + e] * M; else if (a === 'uv') { o[j] = c.uv[0] * U; o[j + 1] = c.uv[1] * U; } } g.setAttribute(a, new THREE.BufferAttribute(o, b.itemSize, b.normalized)); }
      H.ix = H.ix.map(i => i + n0);
    }
    /* the wheel changes sides: mirrored, so its triangles are turned over */
    const pos = g.attributes.position.array, W = new Uint8Array(pos.length / 3), w = c.w; if (w) {
      for (let i = 0; i < P.count; i++) if (Math.abs(pos[i * 3] - w[0]) < w[3] / 2 + .012 && Math.abs(pos[i * 3 + 1] - w[1]) < w[4] / 2 + .012 && Math.abs(pos[i * 3 + 2] - w[2]) < w[5] / 2 + .012) W[i] = 1;
      for (let t = 0; t < 3; t++) for (const a of L) for (let i = 0; i < a.length; i += 3) { const s = W[a[i]] + W[a[i + 1]] + W[a[i + 2]]; if (s && s < 3) W[a[i]] = W[a[i + 1]] = W[a[i + 2]] = 0; }
      const N = g.attributes.normal; for (let i = 0; i < P.count; i++) if (W[i]) { pos[i * 3] *= -1; N.array[i * N.itemSize] = -Math.max(-127, N.array[i * N.itemSize]); }
    }
    const glass = [], out = L.map((a, n) => { const o = []; let f = 0; const R = c.g[n], put = t => W[a[t * 3]] ? o.push(a[t * 3], a[t * 3 + 2], a[t * 3 + 1]) : o.push(a[t * 3], a[t * 3 + 1], a[t * 3 + 2]); for (let i = 0; i < R.length; i += 2) { for (; f < R[i]; f++) put(f); for (; f < R[i + 1]; f++) if (!n) glass.push(a[f * 3], a[f * 3 + 1], a[f * 3 + 2]); } for (; f < a.length / 3; f++) put(f); if (H) o.push(...H.ix); return new a.constructor(o); });
    return { glass: new L[0].constructor(glass), out, moved: W };
  },
  open(t) {
    const v = VEH[t.k], g = v.g; if (!this.K[t.k] || t.pane) return; const r = this.cut(t.k, g, [g.index.array, g.userData.raw.l1]); if (!r) return;
    /* the near, middle and far sets were made from the corners as they were: hand them the new ones */
    for (const m of t.m) for (const a of ['position', 'normal', 'uv', 'aW']) m.geometry.setAttribute(a, g.attributes[a]); r.out.forEach((a, n) => t.m[n].geometry.setIndex(new THREE.BufferAttribute(a, 1)));
    const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setIndex(new THREE.BufferAttribute(r.glass, 1)); this.pane(t, q);
  },
  pane(t, q) { const m = t.pane = new THREE.InstancedMesh(q, paneMat(.2), t.n); m.frustumCulled = false; m.count = 0; scene.add(m); },
  /* who sits where: [x, height, z of the hips, 1 = behind]. The driver first; the front seat beside, then the back bench */
  SEATS: {},
  seats(k) { const c = this.K[k]; if (!c.s) return []; const [x, y, z] = c.s, L = [[x, y, z]]; L.push([-x, y, z - .03]); const B = { hatch: [.47, -.98, .3], compact: [.46, -.72, .3], sedan: [.46, -.72, .32], van: [.88, -1.0, .36], amby: [.66, -.72, .36] }[k]; if (B) for (const s of [-1, 1]) L.push([s * B[2], B[0], B[1]]); return this.SEATS[k] = L; },
  WHO: ['shirt', 'office', 'uncle', 'white', 'shirt', 'student', 'khaki', 'kurta', 'office', 'tunic', 'uncle'], WITH: ['sari', 'shirt', 'kurta', 'office', 'tunic', 'uncle', 'sari', 'student', 'white', 'kurta', 'girl', 'boy'],
  /* the people in one car, near enough to be seen. They are drawn together with the walkers of the same kind: no draws of their own. yaw: how far the driver's head is turned */
  ride(v, M, d, yaw) {
    const k = v.t.k, c = this.K[k]; if (!c || !c.s || tier === 'Low' && d > 16) return; const L = this.SEATS[k] || this.seats(k), work = k === 'truck' || k === 'van', w = v.who;
    for (let i = 0; i < L.length; i++) {
      const h = hash(w * 1.31 + i * 7.7); if (i && (h > (work ? .3 : i === 1 ? .55 : .34) || d > 24 && i > 1 || tier === 'Low')) continue;
      let n = i ? this.WITH[(w * 3 + i * 5) % this.WITH.length] : work ? w % 3 ? 'khaki' : 'shirt' : this.WHO[w % this.WHO.length]; if (i && work) n = w & 1 ? 'shirt' : 'uncle'; const kid = n === 'girl' || n === 'boy'; let s = People.sets[n]; if (!s) s = People.sets[i ? 'tunic' : 'shirt']; if (!s) return; const C = s.fig.clip, up = c.up ? 'up' : '', f = i ? !up && h < .1 ? C.s_ridephone : C['s_ride' + up] : C['s_drive' + up]; if (f === undefined) return;
      const o = L[i], z = c.s[3]; _N4.makeScale(z, z, z).setPosition(o[0], o[1] + (kid ? .06 : 0), o[2]).premultiply(M); People.put(d < 13 ? s.lo : s.far, _N4, f, f, 0, i ? h * 17.3 % 1 : v.sd, i ? (h * 40 % 1 - .5) * .8 : yaw);
    }
  }
};
