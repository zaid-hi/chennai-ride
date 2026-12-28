/* Street animals: cows and dogs, standing and lying, and the pigeons on their hill. Shapes, coats and small idle movements.
   Each body is a set of rounded skins drawn along a line of rings. The coat (colour, patches, dark points, dust) is worked out in the shader from
   one number per animal, which comes from its own colour in the Scatter list, so it stays the same when a dog is pushed. Nothing is moved from JS. */
const ANIMALS = (() => {
  const mixd = (a, b, t) => a.map((v, i) => .5 * (2 * a[i] + (b[1][i] - b[0][i]) * t + (2 * b[0][i] - 5 * a[i] + 4 * b[1][i] - b[2][i]) * t * t + (3 * a[i] - b[0][i] - 3 * b[1][i] + b[2][i]) * t * t * t));
  const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const step = (a, b, v) => smooth(a, b, v);
  /* fine: close up. Otherwise the plain version for further off and for Low */
  class Body {
    constructor(fine) { this.fine = fine; this.p = []; this.n = []; this.f = []; this.m = []; this.u = []; this.ix = []; this.o = [0, 0, 0]; this.parts = []; }
    /* rings [x, y, z, half width, height above the line, depth below it, own ridge]. o: seg and sub [fine, plain], leg (runs downwards), ridge (narrow back), box (below 1 = squarer), tag, breath,
       head / tail / ear (x, y, z, position along 0..1) => how much it moves, dark and pale => coat masks */
    skin(R, o = {}) {
      const F = this.fine ? 0 : 1, seg = (o.seg || [10, 7])[F], sub = (o.sub || [2, 1])[F], O = this.o, base = this.p.length / 3; let Q = [];
      R = R.map(r => [r[0] + O[0], r[1] + O[1], r[2] + O[2], r[3], r[4] === undefined ? r[3] : r[4], r[5] === undefined ? r[4] === undefined ? r[3] : r[4] : r[5], r[6] === undefined ? o.ridge || 0 : r[6]]);
      if (F && o.skip) R = R.filter((r, i) => !o.skip.includes(i));
      for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < sub; k++) Q.push(k ? mixd(R[i], [R[Math.max(0, i - 1)], R[i + 1], R[Math.min(R.length - 1, i + 2)]], k / sub) : R[i]); Q.push(R[R.length - 1]);
      const n = Q.length, G = [], N = [], T = []; let len = 0; const L = [0];
      for (let i = 1; i < n; i++) L.push(len += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1], Q[i][2] - Q[i - 1][2]));
      for (let i = 0; i < n; i++) { const q = Q[i], a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), x = norm(cross(o.leg ? [0, 0, 1] : [0, 1, 0], t)), y = cross(t, x);
        for (let k = 0; k < seg; k++) { const w = k / seg * 6.28318 - 1.5708, bx = v => o.box ? Math.sign(v) * Math.abs(v) ** o.box : v, c = bx(Math.cos(w)), s = bx(Math.sin(w)), X = c * Math.max(q[3], .001) * (1 - q[6] * Math.max(s, 0) ** 2), Y = s * Math.max(s > 0 ? q[4] : q[5], .001); G.push([q[0] + x[0] * X + y[0] * Y, Math.max(0, q[1] + x[1] * X + y[1] * Y), q[2] + x[2] * X + y[2] * Y]); N.push([0, 0, 0]); } }
      /* the two ends */ for (const i of [0, n - 1]) { G.push([Q[i][0], Math.max(0, Q[i][1]), Q[i][2]]); N.push([0, 0, 0]); }
      const tri = (a, b, c) => { const A = G[a], B = G[b], C = G[c], v = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]); for (const k of [a, b, c]) for (let j = 0; j < 3; j++) N[k][j] += v[j]; T.push([a, b, c]); };
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, A = i * seg + k, B = i * seg + j, C = B + seg, D = A + seg; tri(A, B, C); tri(A, C, D); }
      for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, e = (n - 1) * seg; if (!o.open0) tri(j, k, n * seg); if (!o.open1) tri(e + k, e + j, n * seg + 1); }
      /* the hair picture has a join: that row of corners is there twice */
      const id = [], put = (g, u, v, l) => { const P = G[g], q = norm(N[g]), e = (o.tag || 0) + (o.breath ? .5 : 0), w = f => f ? f(P[0] - O[0], P[1] - O[1], P[2] - O[2], l) : 0, side = P[0] * q[0] < 0 && o.leg ? .78 : 1; this.p.push(...P); this.n.push(...q); this.f.push(e, w(o.head), w(o.ear), w(o.tail)); this.m.push(clamp(w(o.dark), 0, 1), clamp(w(o.pale), 0, 1), (o.solid ? 1 : .5 + .5 * step(-1, .25, q[1])) * side); this.u.push(u, v); return this.p.length / 3 - 1; };
      const r = Q.reduce((a, q) => a + q[3] + q[4] / 2 + q[5] / 2, 0) / n / 2; for (let i = 0; i < n; i++) { for (let k = 0; k <= seg; k++) id.push(put(i * seg + k % seg, k / seg * 6.28318 * r, L[i], L[i] / len)); }
      const e0 = put(n * seg, 0, 0, 0), e1 = put(n * seg + 1, 0, len, 1), at = (g, last) => g === n * seg ? e0 : g > n * seg ? e1 : id[(g / seg | 0) * (seg + 1) + (last && g % seg === 0 ? seg : g % seg)];
      for (const t of T) { const last = t.some(g => g < n * seg && g % seg === seg - 1); this.ix.push(...t.map(g => at(g, last))); }
      this.parts.push({ name: o.name || '', a: base, b: this.p.length / 3 }); return this;
    }
    /* where a neck or leg comes out of the body it takes over the body's shading, so no edge shows. h: how far out that fades */
    join(names, h) {
      const B = this.parts.find(q => q.name === 'body'), P = this.p, N = this.n; for (const q of this.parts) if (names.includes(q.name)) for (let i = q.a; i < q.b; i++) {
        let sw = 0, d = 0; const n = [0, 0, 0]; for (let j = B.a; j < B.b; j++) { const x = P[i * 3] - P[j * 3], y = P[i * 3 + 1] - P[j * 3 + 1], z = P[i * 3 + 2] - P[j * 3 + 2], w = 1 / (x * x + y * y + z * z + 1e-5) ** 3; sw += w; d += w * (x * N[j * 3] + y * N[j * 3 + 1] + z * N[j * 3 + 2]); for (let k = 0; k < 3; k++) n[k] += w * N[j * 3 + k]; }
        const t = 1 - step(h * .15, h, d / sw), m = norm(n), v = norm([0, 1, 2].map(k => lerp(N[i * 3 + k], m[k], t))); for (let k = 0; k < 3; k++) N[i * 3 + k] = v[k]; }
      return this;
    }
    geo() { const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); A('position', this.p, 3); A('normal', this.n, 3); A('aF', this.f, 4); A('aM', this.m, 3); A('aU', this.u, 2); g.setIndex(this.ix); g.userData.parts = this.parts; return g; }
  }
  const HORN = 1, HOOF = 2, EYE = 3, NOSE = 4, TUFT = 6;

  /* ---------- the native cow: humped, loose-skinned and bony. Nose at +z ---------- */
  function cowHead(b) {
    const head = (x, y, z) => step(.4, .9, z), all = () => 1;
    b.skin([[0, .99, .3, .19, .25, .25], [0, 1.04, .47, .175, .225, .28], [0, 1.115, .62, .145, .175, .235], [0, 1.21, .765, .115, .14, .165], [0, 1.325, .9, .09, .085, .1]], { name: 'neck', seg: [10, 8], sub: [2, 1], skip: [1], ridge: .25, head, dark: (x, y, z) => .35 * step(.9, .5, z) });
    /* the dewlap: a thin fold from the throat to the chest */
    b.skin([[0, 1.17, .92, .012, .05, .04], [.008, 1.08, .85, .016, .07, .1], [-.01, .97, .76, .019, .1, .16], [.012, .87, .65, .021, .12, .2], [-.006, .78, .51, .022, .12, .165], [0, .7, .36, .02, .08, .08]], { name: 'dewlap', seg: [8, 5], sub: [1, 1], head, pale: () => .7 });
    /* broad flat forehead, deep jaw, square muzzle; the face slopes down at about 45 degrees */
    b.skin([[0, 1.405, .88, .058, .045, .06], [0, 1.39, .925, .096, .066, .1], [0, 1.34, .985, .108, .072, .135], [0, 1.27, 1.05, .097, .066, .145], [0, 1.2, 1.115, .084, .06, .122], [0, 1.14, 1.17, .081, .058, .1], [0, 1.1, 1.207, .088, .06, .09], [0, 1.076, 1.23, .08, .052, .078]], { name: 'head', seg: [10, 8], sub: [2, 1], skip: [5], box: .74, head: all, dark: (x, y, z) => .55 * step(1.12, 1.2, z) + .55 * Math.exp(-(((Math.abs(x) - .1) / .05) ** 2 + ((y - 1.35) / .035) ** 2 + ((z - 1.0) / .04) ** 2)), pale: (x, y, z) => step(1.08, 1.13, z) * .4 });
    b.skin([[0, 1.1, 1.207, .093, .065, .094], [0, 1.07, 1.236, .09, .06, .084], [0, 1.056, 1.25, .07, .044, .062]], { name: 'nose', seg: [10, 8], sub: [1, 1], skip: [2], box: .7, tag: NOSE, solid: 1, head: all });
    for (const s of [-1, 1]) {
      b.skin([[s * .07, 1.348, 1.0, .012], [s * .1, 1.35, 1.003, .023], [s * .117, 1.35, 1.004, .012]], { name: 'eye', seg: [6, 4], sub: [1, 1], tag: EYE, solid: 1, head: all });
      b.skin([[s * .07, 1.36, .905, .018, .024], [s * .145, 1.352, .885, .015, .045], [s * .225, 1.31, .872, .012, .058], [s * .29, 1.24, .868, .009, .042], [s * .322, 1.185, .87, .003, .006]], { name: 'ear', seg: [6, 5], sub: [1, 1], head: all, ear: (x, y, z, l) => s * l * l, dark: (x, y, z, l) => .5 * step(.6, 1, l) });
      b.skin([[s * .05, 1.415, .91, .032], [s * .115, 1.455, .895, .029], [s * .18, 1.52, .888, .022], [s * .212, 1.605, .9, .014], [s * .2, 1.685, .925, .004]], { name: 'horn', seg: [6, 5], sub: [2, 1], tag: HORN, solid: 1, head: all, ear: (x, y) => Math.max(0, y - 1.43) });
    }
  }
  const hump = b => b.skin([[0, 1.17, .08, .04, .06, .06], [0, 1.21, .22, .09, .1, .1], [0, 1.26, .35, .115, .145, .12], [0, 1.28, .46, .11, .135, .12], [0, 1.23, .58, .085, .095, .1], [0, 1.18, .7, .04, .05, .05]], { name: 'hump', seg: [10, 5], sub: [2, 1], ridge: .3, dark: () => .4 });
  const legDark = (a, b0) => (x, y) => .85 * step(a, b0, y);
  const standCow = fine => {
    const b = new Body(fine);
    b.skin([[0, 1.02, -.845, .045, .08, .08], [0, 1.02, -.8, .15, .18, .2], [0, .99, -.7, .215, .27, .28, .3], [0, 1, -.52, .262, .3, .28, .02], [0, .98, -.36, .245, .272, .29, .3], [0, .94, -.1, .295, .305, .34], [0, .93, .14, .29, .325, .34], [0, .95, .36, .235, .325, .33], [0, .97, .54, .185, .29, .29], [0, 1.01, .67, .125, .19, .22], [0, 1.03, .73, .06, .09, .11]], { name: 'body', seg: [14, 9], sub: [2, 1], ridge: .34, breath: 1, pale: (x, y) => step(.8, .62, y), dark: (x, y, z) => .3 * step(.2, .5, z) }); hump(b);
    b.skin([[0, .72, -.62, .05, .04, .03], [0, .7, -.5, .1, .06, .085], [0, .7, -.36, .08, .05, .05], [0, .73, -.26, .02, .02, .02]], { name: 'udder', seg: [8, 5], sub: [1, 1], pale: () => .6 });
    for (const s of [-1, 1]) { const f = s * .05, h = s * -.075, X = x => s * x, ft = s > 0 ? .06 : -.05, bk = s > 0 ? -.08 : .06, F = (y, x, z, w, d, e) => [X(x), y, z + ft * step(1, .1, y), w, d, e], H = (y, x, z, w, d, e) => [X(x), y, z + bk * step(1, .1, y), w, d, e];
      b.skin([F(1.04, .12, .4, .07, .1), F(.9, .15, .42, .088, .13), F(.72, .16, .45, .064, .085), F(.57, .165, .46, .047, .054), F(.45, .168, .475, .046, .048), F(.375, .168, .468, .034, .038), F(.17, .168, .462, .031, .034), F(.105, .168, .472, .038, .043), F(.06, .168, .488, .036, .042)], { name: 'foreleg', leg: 1, seg: [8, 5], sub: [1, 1], skip: [5], open1: 1, dark: legDark(.62, .3) });
      b.skin([F(.075, .168, .49, .038, .042), F(.03, .168, .5, .045, .054), F(0, .168, .506, .049, .062)], { name: 'hoof', leg: 1, seg: [8, 5], sub: [1, 1], skip: [1], tag: HOOF, solid: 1, open0: 1 });
      b.skin([H(1.1, .1, -.58, .07, .14), H(.96, .145, -.58, .112, .19), H(.8, .158, -.575, .096, .15), H(.65, .165, -.595, .064, .092), H(.54, .168, -.65, .042, .058), H(.46, .168, -.695, .036, .05), H(.375, .168, -.69, .033, .04), H(.17, .168, -.662, .031, .035), H(.105, .168, -.652, .038, .043), H(.06, .168, -.638, .036, .042)], { name: 'hindleg', leg: 1, seg: [8, 5], sub: [1, 1], skip: [6], open1: 1, dark: legDark(.6, .3) });
      b.skin([H(.075, .168, -.636, .038, .042), H(.03, .168, -.626, .045, .054), H(0, .168, -.62, .049, .062)], { name: 'hoof', leg: 1, seg: [8, 5], sub: [1, 1], skip: [1], tag: HOOF, solid: 1, open0: 1 }); }
    const tail = (x, y) => clamp((1.15 - y) / .85, 0, 1); b.skin([[0, 1.18, -.76, .03], [0, 1.17, -.84, .034], [0, 1.06, -.89, .026], [0, .82, -.9, .018], [0, .58, -.895, .014]], { name: 'tail', leg: 1, seg: [6, 4], sub: [1, 1], tail, dark: (x, y) => step(1, .6, y) });
    b.skin([[0, .61, -.896, .013], [.004, .52, -.896, .032], [-.004, .42, -.893, .04], [.004, .33, -.89, .026], [0, .26, -.888, .003]], { name: 'tuft', leg: 1, seg: [7, 5], sub: [1, 1], tag: TUFT, tail });
    cowHead(b); return b.join(['neck', 'foreleg', 'hindleg', 'hump'], .07).geo();
  };
  const lieCow = fine => {
    const b = new Body(fine);
    b.skin([[0, .34, -.87, .05, .1, .1], [0, .34, -.81, .17, .24, .26], [.01, .36, -.69, .275, .33, .38], [.02, .37, -.5, .345, .39, .41, .12], [.02, .36, -.3, .34, .36, .41], [.01, .36, 0, .355, .38, .41], [0, .38, .24, .31, .385, .41], [0, .42, .43, .24, .36, .4], [0, .46, .58, .17, .28, .32], [0, .5, .67, .08, .14, .18]], { name: 'body', seg: [12, 9], sub: [2, 1], ridge: .36, breath: 1, pale: (x, y) => .5 * step(.25, .05, y) });
    for (const s of [-1, 1]) { const X = x => s * x;
      b.skin([[X(.16), .36, .32, .08, .12], [X(.2), .27, .46, .085, .12], [X(.225), .15, .63, .058, .07], [X(.23), .085, .73, .048, .055], [X(.23), .07, .775, .026, .03]], { name: 'foreleg', seg: [8, 4], sub: [1, 1], dark: (x, y, z) => .6 * step(.5, .72, z) });
      b.skin([[X(.23), .05, .765, .025, .025], [X(.232), .048, .7, .038, .036], [X(.225), .042, .56, .032, .032], [X(.215), .046, .46, .038, .038], [X(.212), .046, .42, .034, .036]], { name: 'shank', seg: [6, 4], sub: [1, 1], dark: () => .7 });
      b.skin([[X(.213), .048, .43, .038, .038], [X(.208), .05, .35, .045, .045], [X(.206), .048, .335, .03, .03]], { name: 'hoof', seg: [7, 4], sub: [1, 1], tag: HOOF, solid: 1 });
      b.skin([[X(.2), .36, -.72, .08, .12], [X(.27), .3, -.6, .13, .2], [X(.33), .2, -.42, .105, .15], [X(.385), .12, -.27, .065, .09], [X(.4), .085, -.2, .03, .045]], { name: 'thigh', seg: [7, 5], sub: [1, 1] });
      b.skin([[X(.405), .06, -.2, .03, .04], [X(.41), .055, -.3, .042, .045], [X(.4), .045, -.45, .033, .035], [X(.385), .046, -.55, .038, .038], [X(.38), .046, -.59, .034, .036]], { name: 'shank', seg: [6, 4], sub: [1, 1], dark: () => .7 });
      b.skin([[X(.381), .048, -.58, .038, .038], [X(.374), .05, -.66, .045, .045], [X(.372), .048, -.675, .03, .03]], { name: 'hoof', seg: [7, 4], sub: [1, 1], tag: HOOF, solid: 1 }); }
    /* the tail lies along the ground with the tuft beside the thigh; only its end moves */
    const tail = (x, y, z, l) => 0; b.skin([[0, .5, -.8, .032], [.03, .4, -.885, .03], [.1, .17, -.945, .024], [.2, .035, -.945, .019], [.33, .022, -.87, .016]], { name: 'tail', seg: [6, 4], sub: [1, 1], tail, dark: () => .5 });
    b.skin([[.32, .022, -.877, .015], [.39, .03, -.82, .034, .03], [.46, .028, -.745, .034, .028], [.51, .01, -.68, .003]], { name: 'tuft', seg: [7, 5], sub: [1, 1], tag: TUFT, tail: (x, y, z, l) => l });
    /* head held up */ b.o = [0, -.5, -.06]; hump(b); b.o = [0, -.43, -.09]; cowHead(b); return b.join(['neck', 'foreleg', 'thigh', 'hump'], .07).geo();
  };

  /* ---------- the street dog: lean, deep chest, tucked belly, sharp ears, tail curled over the back ---------- */
  function dogHead(b, neck) {
    const all = () => 1;
    b.skin([[0, .69, .318, .03, .025, .03], [0, .695, .345, .058, .046, .05], [0, .695, .385, .066, .052, .056], [0, .685, .422, .058, .045, .052], [0, .67, .455, .043, .035, .044], [0, .659, .497, .034, .029, .036], [0, .652, .537, .029, .026, .028], [0, .65, .556, .016, .016, .016]], { name: 'head', seg: [9, 7], sub: [2, 1], skip: [0, 5], head: all, dark: (x, y, z) => step(.45, .53, z), pale: (x, y, z) => .7 * step(.67, .64, y) * step(.36, .42, z) });
    b.skin([[0, .667, .54, .013, .009], [0, .667, .559, .017, .013], [0, .663, .57, .009, .008]], { name: 'nose', seg: [6, 3], sub: [1, 1], tag: NOSE, solid: 1, head: all });
    for (const s of [-1, 1]) {
      b.skin([[s * .034, .7, .437, .004], [s * .043, .703, .443, .01], [s * .05, .705, .448, .005]], { name: 'eye', seg: [5, 3], sub: [1, 1], tag: EYE, solid: 1, head: all });
      b.skin([[s * .034, .715, .37, .029, .014], [s * .045, .745, .368, .028, .011], [s * .056, .78, .37, .018, .007], [s * .063, .807, .377, .002, .002]], { name: 'ear', leg: 1, seg: [6, 4], sub: [1, 1], head: all, ear: (x, y, z, l) => s * l, dark: () => .7 });
    }
  }
  const dogDark = (a, b0, k) => (x, y) => k * step(a, b0, y);
  const standDog = fine => {
    const b = new Body(fine);
    b.skin([[0, .435, -.335, .026, .03, .035], [0, .43, -.3, .064, .07, .08], [0, .43, -.235, .084, .093, .1], [0, .445, -.13, .074, .073, .072], [0, .44, -.03, .078, .078, .092], [0, .425, .07, .092, .097, .122], [0, .42, .16, .098, .115, .142], [0, .43, .23, .086, .108, .125], [0, .445, .285, .062, .075, .085], [0, .45, .312, .03, .04, .045]], { name: 'body', seg: [12, 8], sub: [2, 1], ridge: .28, breath: 1, skip: [9], pale: (x, y, z) => step(.4, .31, y) + step(.27, .33, z) * .6 });
    b.skin([[0, .44, .165, .075, .085, .1], [0, .51, .25, .072, .076, .092], [0, .58, .305, .06, .06, .07], [0, .64, .34, .05, .046, .05]], { name: 'neck', seg: [9, 7], sub: [2, 1], head: (x, y) => step(.48, .68, y), pale: (x, y, z) => step(.3, .37, z) * .7 });
    for (const s of [-1, 1]) { const X = x => s * x, ft = s * .022, bk = s * -.035, F = (y, x, z, w, d, e) => [X(x), y, z + ft * step(.42, .05, y), w, d, e], H = (y, x, z, w, d, e) => [X(x), y, z + bk * step(.42, .05, y), w, d, e];
      b.skin([F(.47, .05, .19, .035, .055), F(.4, .062, .185, .038, .055), F(.31, .068, .172, .027, .038), F(.235, .07, .18, .019, .023), F(.13, .07, .19, .016, .018), F(.055, .07, .194, .014, .015), F(.032, .07, .202, .02, .026), F(0, .07, .208, .021, .031)], { name: 'foreleg', leg: 1, seg: [7, 5], sub: [1, 1], skip: [4], dark: dogDark(.18, .05, .5), pale: dogDark(.25, .1, .6) });
      b.skin([H(.48, .045, -.24, .04, .06), H(.42, .058, -.235, .05, .076), H(.33, .066, -.215, .041, .06), H(.255, .071, -.21, .027, .037), H(.2, .073, -.25, .019, .026), H(.155, .073, -.283, .015, .021), H(.06, .073, -.266, .013, .015), H(.032, .073, -.252, .019, .026), H(0, .073, -.245, .02, .031)], { name: 'hindleg', leg: 1, seg: [7, 5], sub: [1, 1], dark: dogDark(.18, .05, .5), pale: dogDark(.25, .1, .6) }); }
    const tail = (x, y, z, l) => l; b.skin([[0, .485, -.295, .022], [0, .53, -.365, .022], [.002, .595, -.4, .024], [.01, .66, -.375, .025], [.022, .685, -.315, .021], [.032, .665, -.265, .013], [.036, .64, -.25, .003]], { name: 'tail', seg: [7, 5], sub: [2, 1], tail, pale: (x, y, z, l) => step(.7, 1, l) });
    b.o = [0, -.042, -.012]; dogHead(b); return b.join(['neck', 'foreleg', 'hindleg', 'tail'], .03).geo();
  };
  const lieDog = fine => {
    const b = new Body(fine);
    b.skin([[0, .1, -.355, .03, .04, .05], [0, .1, -.32, .07, .09, .11], [0, .105, -.235, .098, .118, .12], [0, .105, -.12, .088, .1, .12], [0, .105, 0, .094, .115, .12], [0, .11, .11, .104, .13, .12], [0, .12, .2, .094, .118, .12], [0, .13, .27, .065, .08, .1], [0, .13, .305, .03, .04, .05]], { name: 'body', skip: [8], seg: [10, 7], sub: [2, 1], ridge: .25, breath: 1, pale: (x, y) => step(.09, .03, y) });
    b.skin([[0, .15, .17, .066, .07, .08], [0, .15, .26, .057, .06, .07], [0, .122, .335, .05, .052, .056], [0, .11, .38, .045, .045, .045]], { name: 'neck', seg: [8, 6], sub: [1, 1], head: (x, y, z) => step(.2, .37, z), pale: (x, y, z) => .7 * step(.1, .06, y) });
    for (const s of [-1, 1]) { const X = x => s * x, k = s * .02;
      b.skin([[X(.07), .12, .14, .04, .06], [X(.095), .07, .17, .036, .05], [X(.1), .032, .235, .024, .026], [X(.092), .024, .33, .018, .02], [X(.086), .02, .42 + k, .016, .017], [X(.084), .02, .465 + k, .023, .02], [X(.084), .017, .505 + k, .019, .016]], { name: 'foreleg', seg: [6, 4], sub: [1, 1], dark: (x, y, z) => .5 * step(.38, .46, z), pale: (x, y, z) => .6 * step(.3, .4, z) });
      b.skin([[X(.07), .13, -.27, .05, .07], [X(.105), .11, -.215, .058, .08], [X(.14), .07, -.13, .042, .056], [X(.152), .04, -.085, .02, .028]], { name: 'thigh', seg: [7, 4], sub: [1, 1] });
      b.skin([[X(.145), .024, -.29, .012, .014], [X(.15), .024, -.262, .018, .02], [X(.156), .02, -.18, .014, .016], [X(.16), .02, -.12, .021, .02], [X(.16), .016, -.08, .017, .014]], { name: 'shank', seg: [6, 4], sub: [1, 1], dark: (x, y, z) => .5 * step(-.16, -.1, z), pale: (x, y, z) => .5 * step(-.2, -.12, z) }); }
    b.skin([[0, .13, -.31, .024], [.03, .08, -.385, .022], [.09, .026, -.435, .021], [.17, .022, -.435, .021], [.235, .02, -.385, .015], [.26, .01, -.35, .003]], { name: 'tail', seg: [6, 4], sub: [1, 1], tail: (x, y, z, l) => step(.4, 1, l), pale: (x, y, z, l) => step(.7, 1, l) });
    b.o = [0, -.583, .01]; dogHead(b); return b.join(['neck', 'foreleg', 'thigh', 'tail'], .03).geo();
  };

  /* ---------- a street cat, sitting up with its tail round it, or lying with its paws in front ---------- */
  const catHead = b => { const all = () => 1;
    b.skin([[0, .318, .03, .034, .032, .034], [0, .326, .052, .051, .041, .044], [0, .326, .084, .054, .042, .046], [0, .32, .112, .043, .031, .038], [0, .312, .13, .026, .018, .025], [0, .309, .139, .012, .009, .012]], { name: 'head', seg: [9, 6], sub: [2, 1], skip: [4], head: all, pale: (x, y, z) => step(.1, .13, z) });
    b.skin([[0, .318, .134, .004], [0, .318, .141, .006], [0, .316, .144, .003]], { name: 'nose', seg: [5, 3], sub: [1, 1], tag: NOSE, solid: 1, head: all });
    for (const s of [-1, 1]) { b.skin([[s * .021, .334, .11, .003], [s * .025, .335, .115, .0085], [s * .029, .335, .117, .003]], { name: 'eye', seg: [5, 3], sub: [1, 1], tag: EYE, solid: 1, head: all });
      b.skin([[s * .03, .35, .066, .024, .009], [s * .036, .372, .064, .015, .006], [s * .042, .397, .063, .002, .002]], { name: 'ear', leg: 1, seg: [5, 4], sub: [1, 1], head: all, ear: (x, y, z, l) => s * l, dark: () => .4 }); } };
  const sitCat = fine => { const b = new Body(fine);
    b.skin([[0, .05, -.135, .03, .03, .03], [0, .075, -.1, .07, .065, .07], [0, .105, -.045, .078, .08, .08], [0, .165, .005, .07, .074, .072], [0, .23, .03, .058, .06, .058], [0, .275, .042, .049, .05, .046], [0, .31, .052, .04, .036, .036]], { name: 'body', seg: [10, 7], sub: [2, 1], ridge: .15, breath: 1, pale: (x, y, z) => .8 * step(.05, .09, z), head: (x, y) => step(.24, .32, y) * .8 });
    for (const s of [-1, 1]) { const X = x => s * x; b.skin([[X(.045), .075, -.1, .028, .045], [X(.062), .065, -.045, .034, .052], [X(.066), .038, .01, .023, .032], [X(.06), .016, .05, .014, .015], [X(.058), .012, .076, .008, .009]], { name: 'thigh', seg: [6, 4], sub: [1, 1] });
      b.skin([[X(.028), .2, .062, .022, .026], [X(.029), .12, .084, .016, .018], [X(.029), .04, .09, .012, .014], [X(.029), .015, .098, .015, .02], [X(.029), 0, .102, .016, .022]], { name: 'foreleg', leg: 1, seg: [6, 4], sub: [1, 1], pale: (x, y) => step(.09, .03, y) }); }
    b.skin([[0, .04, -.14, .014], [.05, .018, -.155, .013], [.1, .014, -.105, .012], [.118, .013, -.03, .011], [.105, .012, .04, .01], [.08, .01, .08, .003]], { name: 'tail', seg: [5, 4], sub: [2, 1], tail: (x, y, z, l) => step(.6, 1, l), dark: () => .4 });
    catHead(b); return b.join(['foreleg', 'thigh'], .02).geo(); };
  const lieCat = fine => { const b = new Body(fine);
    b.skin([[0, .06, -.18, .028, .03, .03], [0, .075, -.145, .066, .06, .075], [0, .08, -.06, .08, .07, .08], [0, .08, .03, .074, .064, .08], [0, .092, .1, .06, .052, .075], [0, .112, .14, .047, .042, .055], [0, .124, .16, .036, .03, .034]], { name: 'body', seg: [10, 7], sub: [2, 1], ridge: .2, breath: 1, pale: (x, y) => step(.05, .02, y) });
    for (const s of [-1, 1]) { const X = x => s * x; b.skin([[X(.045), .07, -.12, .03, .05], [X(.068), .055, -.07, .032, .05], [X(.072), .03, -.01, .02, .028], [X(.068), .013, .03, .012, .013]], { name: 'thigh', seg: [6, 4], sub: [1, 1] }); b.skin([[X(.035), .035, .09, .02, .026], [X(.03), .018, .16, .013, .015], [X(.028), .013, .205, .014, .013], [X(.028), .01, .225, .007, .007]], { name: 'foreleg', seg: [6, 4], sub: [1, 1], pale: (x, y, z) => step(.14, .2, z) }); }
    b.skin([[0, .06, -.18, .014], [.05, .02, -.2, .013], [.1, .014, -.15, .012], [.12, .013, -.07, .011], [.115, .01, -.01, .003]], { name: 'tail', seg: [5, 4], sub: [2, 1], tail: (x, y, z, l) => step(.6, 1, l), dark: () => .4 });
    b.o = [0, -.195, .075]; catHead(b); return b.join(['foreleg', 'thigh'], .02).geo(); };

  /* ---------- a pigeon, crouched on the sand on Low, up on two short legs otherwise ---------- */
  const pigeon = fine => {
    const b = new Body(fine), d = fine ? -.035 : -.055, head = (x, y, z) => step(.05, .11, z);
    b.skin([[0, .1 + d, -.185, .032, .005, .005], [0, .118 + d, -.09, .036, .024, .024], [0, .13 + d, .02, .057, .05, .054], [0, .175 + d, .08, .035, .034, .038], [0, .212 + d, .108, .024, .024, .024], [0, .205 + d, .152, .003, .004, .004]], { name: 'bird', seg: [5, 4], sub: [1, 1], skip: [1], solid: 1, head });
    if (fine) for (const s of [-1, 1]) b.skin([[s * .02, .066, .02, .006], [s * .024, 0, .03, .008]], { name: 'foot', leg: 1, seg: [3, 3], sub: [1, 1], tag: NOSE, open0: 1, open1: 1 });
    return b.geo();
  };

  /* ---------- movement, in the vertex shader. uAk: kind, head nod, ear flick, head turn. uAt: where the neck bends (y, z), tail swing, its speed ---------- */
  const MOVE = `attribute vec4 aF;uniform vec4 uAk,uAt;
float aSeed(){
#ifdef USE_INSTANCING_COLOR
return fract(dot(instanceColor,vec3(317.13,571.71,233.37)));
#else
return .37;
#endif
}
void aMove(inout vec3 p,inout vec3 n){float s=aSeed(),t=uT+s*97.,g=floor(aF.x+.01),w=aF.y;
 p+=n*fract(aF.x)*.008*(sin(t*1.7)*.5+.5);
 if(g>.5&&g<1.5)p.y-=aF.z*fract(s*5.31)*.5;
 else if(abs(aF.z)>.001){float e=pow(max(sin(t*.9+sign(aF.z)*1.3)*sin(t*.37),0.),6.)*sin(t*21.);p.z-=abs(aF.z)*uAk.z*e;}
 if(aF.w>.001){float k=aF.w*aF.w*uAt.z*(.3*sin(t*1.1)+smoothstep(.1,.7,sin(t*.43))*sin(t*uAt.w));p.x+=k;p.z+=abs(k)*.25;}
 if(w>.001){float a=uAk.w*w*sin(1.6*sin(t*.29)+.4*sin(t*.9)),d=uAk.y*w*(uAk.x>1.5?smoothstep(.1,.5,sin(t*.8))*(.62+.38*sin(t*11.)):smoothstep(.3,.95,sin(t*.21)));
  float c=cos(a),q=sin(a),e=cos(d),f=sin(d);p-=vec3(0.,uAt.xy);p=vec3(p.x*c+p.z*q,p.y,p.z*c-p.x*q);p=vec3(p.x,p.y*e-p.z*f,p.z*e+p.y*f);p+=vec3(0.,uAt.xy);
  n=vec3(n.x*c+n.z*q,n.y,n.z*c-n.x*q);n=vec3(n.x,n.y*e-n.z*f,n.z*e+n.y*f);}}
`;
  /* walking: only for those that go about (js/strays.js). aL: which leg, aG: where in the stride, how long it is. uWk: hip height, stride, height of a step, 1 = trot (legs in crossed pairs).
     While a foot is down it goes back exactly as fast as the body goes on */
  const MOVEW = 'attribute vec2 aG;attribute float aL;uniform vec4 uWk;' + MOVE.replace('{float s=aSeed()', `{if(aG.y>.001){float am=aG.y;
  if(aL>.5){float o=uWk.w>.5?(aL<1.5||aL>3.5?0.:.5):(aL<1.5?.25:aL<2.5?.75:aL<3.5?0.:.5),u=fract(aG.x+o),D=uWk.w>.5?.55:.66,S=uWk.y*am,w=clamp((uWk.x-p.y)/uWk.x,0.,1.),z,l=0.;if(u<D)z=S*(D*.5-u);else{float q=(u-D)/(1.-D);z=mix(-S*D*.5,S*D*.5,q*q*(3.-2.*q));l=sin(q*3.14159)*uWk.z*min(am,1.3);}p.z+=z*w;p.y+=l*w*w;}
  else p.y+=aF.y*sin(aG.x*12.566)*uWk.z*.12*min(am,1.)+(1.-aF.y)*sin(aG.x*12.566)*uWk.z*.06*min(am,1.);}
 float s=aSeed()`);
  /* ---------- the coat ---------- */
  const COAT = `{vec3 c=diffuseColor.rgb,lp=vAP;float s=vAD.x,tg=vAD.y,s1=fract(s*7.13),s2=fract(s*13.71),s3=fract(s*29.3),dog=step(uAk.x,.5),ed=length(vWP-cameraPosition),nd=smoothstep(9.,2.5,ed)*uMQ,nm=smoothstep(30.,9.,ed)*uMQ,fs=mix(1.,1.7,dog);
 float hr=nd>0.?ns(vec2(vAU.x*120.,vAU.y*34.)*fs):.5,hm=nm>0.?ns(vec2(vAU.x*30.+7.,vAU.y*11.)*fs):.5;pA=vAM.z;
 if(uAk.x>1.5){ /* pigeon */
  if(tg>3.5)c=vec3(.33,.09,.07);else{float g=smoothstep(.05,.09,lp.z);c=vec3(.17,.19,.225)*(.75+.5*s1);c=mix(c,mix(vec3(.05,.13,.1),vec3(.14,.06,.13),step(.5,fract(lp.z*17.+lp.y*9.))),g*.75);c*=1.-.75*step(.02,abs(lp.x))*(1.-g)*step(.55,fract(lp.z*14.+.1))*step(lp.z,.0);c*=1.-.6*smoothstep(-.14,-.17,lp.z);if(s2>.85)c=mix(c,vec3(.42,.4,.37),.7);c*=.8+.4*hm;}pR=.8;}
 else if(tg<.5||tg>5.5){
  vec3 q=lp*mix(2.3,5.5,dog)+s*43.;float bg=(ns(q.zy)+ns(q.xz+19.))*.5,md=ns(lp.zy*mix(5.,13.,dog)+s*31.)*.6+ns(lp.xz*mix(7.,17.,dog)+s*17.)*.4,dk=vAM.x,pl=vAM.y;vec3 wh=vec3(.5,.45,.37);
  if(tg>5.5){c=c*.16+.012;pR=.9;hm=hm*1.7-.35;}
  else if(dog>.5){
   if(s1<.38)c=mix(c,wh,smoothstep(.5,.55,bg+pl*.2-dk*.08+(hm-.5)*.05)); /* white with patches */
   else{c=mix(c,mix(c,wh,.6),pl*(.35+.6*s3));if(s1>.8)c*=mix(1.,.55,smoothstep(.5,.62,ns(vec2(lp.z*26.+lp.y*7.,lp.y*5.+s*9.)))*(1.-pl)*nm);} /* one colour, pale below; some striped */
   c*=mix(1.,.2,dk*smoothstep(.25,.6,s2)*step(.38,s1));c*=1.-.28*smoothstep(.1,.8,wn.y);}
  else{
   if(s1<.3)c=mix(c,wh*1.05,smoothstep(.49,.53,bg+pl*.1+(hm-.5)*.04)); /* two colours */
   else c=mix(c,mix(c,wh,.5),pl*.6);
   c*=mix(1.,.3,dk*mix(.35,1.,s2));}
  c*=.8+.4*md;c*=mix(1.,.72+.56*hr,nd*.8)*mix(1.,.86+.28*hm,nm);bh=(hr*.0009*nd+hm*.0018*nm)*mix(1.,.6,dog);
  /* lean flanks: the ribs just show */
  if(uAk.x<1.5&&vAD.y<.5&&dog<.5&&lp.z>-.22&&lp.z<.3)bh+=.0035*nm*sin(lp.z*66.+lp.y*9.)*smoothstep(-.22,-.05,lp.z)*smoothstep(.3,.15,lp.z)*smoothstep(.85,.4,abs(wn.y));
  aFz=1.;}
 else if(tg<1.5){float tp=vAU.y*3.3;c=mix(vec3(.17,.145,.115),vec3(.03,.027,.024),smoothstep(.35,.9,tp));if(s3<.2)c=mix(s2<.5?vec3(.03,.11,.3):vec3(.36,.045,.03),c,.25+.5*smoothstep(.5,.7,ns(vAU*vec2(60.,25.))));c*=.75+.5*ns(vec2(vAU.y*70.,3.));pR=.6;} /* horns, some still painted from Pongal */
 else if(tg<2.5){c=vec3(.05,.043,.036)*(.7+.6*hm);pR=.7;}
 else if(tg<3.5){c=vec3(.012,.007,.004);pR=.16;}
 else{c=mix(vec3(.06,.045,.042),vec3(.02,.018,.018),dog);if(dog<.5&&uAk.x<1.5)c*=1.-.8*smoothstep(.02,.011,length(vec2(abs(lp.x)-.046,(vAU.y-.03)*.8)))*step(abs(vAU.x-.24),.11);pR=.38;}
 /* street dust: thick on the feet, thinner up to the belly, a little along the back */
 if(tg<2.5||tg>5.5){float hi=uAt.x<mix(.8,.3,dog)?mix(.24,.09,dog):mix(.62,.27,dog),du=smoothstep(hi,0.,lp.y)*(.25+.5*ns(lp.zy*21.+s*5.));if(uAk.x<1.5)c=mix(c,mDust*.85,min(du,.6)*(tg<.5?.8:.6));}
 diffuseColor.rgb=c;}`;
  const look = (k, a, wk) => { const MV = wk ? MOVEW : MOVE, uni = { uAk: { value: new THREE.Vector4(...k) }, uAt: { value: new THREE.Vector4(...a) } }; if (wk) uni.uWk = { value: new THREE.Vector4(...wk) };
    const mat = std({}, { key: wk ? 'furw' : 'fur', uni, vhead: MV + 'attribute vec3 aM;attribute vec2 aU;varying vec3 vAP,vAM;varying vec2 vAU;flat varying vec2 vAD;vec3 aPos;', vnorm: 'aPos=position;aMove(aPos,objectNormal);', vert: 'transformed=aPos;vAP=position;vAM=aM;vAU=aU;vAD=vec2(aSeed(),floor(aF.x+.01));',
      fhead: 'uniform vec4 uAk,uAt;varying vec3 vAP,vAM;varying vec2 vAU;flat varying vec2 vAD;', frag: 'float bh=0.,aFz=0.;' + COAT, norm: 'if(bh>0.)wn=mBump(wn,bh);',
      /* light caught in the hair ends round the outline, in place of a plastic shine */
      last: 'outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*aFz*.45*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);' });
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = s => { s.uniforms.uT = U.uT; Object.assign(s.uniforms, uni); s.vertexShader = 'uniform float uT;' + MV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 aN=vec3(0.);aMove(transformed,aN);}'); }; shade.customProgramCacheKey = () => wk ? 'furshadew' : 'furshade';
    return { mat, shade }; };

  /* a goat: barrel on thin legs, short tail held up, hanging ears, horns swept back, a beard */
  const standGoat = fine => {
    const b = new Body(fine), all = () => 1, step3 = (x, y) => .5 * step(.3, .1, y);
    b.skin([[0, .6, -.36, .03, .04, .05], [0, .6, -.32, .09, .1, .11], [0, .59, -.22, .12, .125, .15], [0, .575, -.08, .145, .13, .175], [0, .57, .08, .14, .135, .17], [0, .585, .2, .11, .135, .15], [0, .6, .28, .075, .1, .11], [0, .61, .315, .03, .04, .05]], { name: 'body', seg: [12, 8], sub: [2, 1], ridge: .3, breath: 1, pale: (x, y) => step(.5, .42, y) });
    b.skin([[0, .62, .2, .075, .09, .11], [0, .7, .3, .062, .075, .085], [0, .79, .36, .05, .055, .06], [0, .86, .395, .042, .045, .045]], { name: 'neck', seg: [9, 7], sub: [2, 1], head: (x, y) => step(.62, .84, y) });
    b.skin([[0, .905, .35, .025, .02, .025], [0, .91, .385, .05, .042, .05], [0, .89, .44, .047, .042, .052], [0, .86, .5, .036, .034, .042], [0, .832, .55, .031, .028, .034], [0, .82, .57, .02, .018, .02]], { name: 'head', seg: [9, 7], sub: [2, 1], head: all, dark: (x, y, z) => .6 * step(.5, .56, z) });
    b.skin([[0, .826, .558, .02, .014], [0, .822, .575, .017, .013], [0, .82, .582, .007, .006]], { name: 'nose', seg: [6, 4], sub: [1, 1], tag: NOSE, solid: 1, head: all });
    b.skin([[0, .815, .5, .016], [0, .77, .505, .014], [0, .725, .5, .003]], { name: 'beard', leg: 1, seg: [5, 4], sub: [1, 1], tag: TUFT, head: all });
    for (const s of [-1, 1]) { const X = x => s * x, ft = s * .025;
      b.skin([[X(.036), .905, .425, .004], [X(.046), .907, .43, .011], [X(.053), .907, .433, .005]], { name: 'eye', seg: [5, 3], sub: [1, 1], tag: EYE, solid: 1, head: all });
      b.skin([[X(.04), .925, .375, .012, .014], [X(.075), .9, .372, .009, .024], [X(.095), .845, .378, .007, .026], [X(.1), .79, .385, .002, .006]], { name: 'ear', seg: [6, 4], sub: [1, 1], head: all, ear: (x, y, z, l) => s * l * .5, dark: () => .5 });
      b.skin([[X(.022), .94, .385, .013], [X(.032), .99, .36, .011], [X(.045), 1.03, .315, .008], [X(.055), 1.045, .265, .002]], { name: 'horn', seg: [6, 4], sub: [2, 1], tag: HORN, solid: 1, head: all });
      const L = (nm, z, top) => { b.skin([[X(.07), .6, z, .04, .06], [X(.082), .5, z, top, top * 1.35], [X(.085), .38, z + ft * .4, .024, .03], [X(.085), .3, z + ft, .021, .024], [X(.085), .12, z + ft, .014, .016], [X(.085), .05, z + ft + .004, .017, .02]], { name: nm, leg: 1, seg: [7, 5], sub: [1, 1], open1: 1, dark: step3 }); b.skin([[X(.085), .055, z + ft + .004, .018, .021], [X(.085), 0, z + ft + .012, .023, .03]], { name: 'hoof', leg: 1, seg: [7, 5], sub: [1, 1], tag: HOOF, solid: 1, open0: 1 }); }; L('foreleg', .2, .036); L('hindleg', -.24, .05); }
    b.skin([[0, .67, -.33, .022, .014], [0, .72, -.37, .024, .013], [0, .76, -.385, .004, .004]], { name: 'tail', seg: [6, 4], sub: [1, 1], tail: (x, y, z, l) => l });
    return b.join(['neck', 'foreleg', 'hindleg'], .04).geo();
  };
  /* which leg each corner belongs to: 1 left front, 2 right front, 3 left back, 4 right back */
  const legs = g => { const n = g.attributes.position.count, L = new Float32Array(n), P = g.attributes.position; for (const q of g.userData.parts) if (/leg|hoof/.test(q.name)) { let z = 0; for (let i = q.a; i < q.b; i++) z += P.getZ(i); const f = z > 0 ? 1 : 3; for (let i = q.a; i < q.b; i++) L[i] = f + (P.getX(i) > 0 ? 0 : 1); } g.setAttribute('aL', new THREE.BufferAttribute(L, 1)); return g; };
  /* 48 animals of each kind from a few real coat colours, each a little lighter, darker or warmer than the next */
  const coats = (C, sd) => Array.from({ length: 48 }, (_, i) => { const c = lin(C[i * 5 % C.length]), k = .78 + .44 * hash(i * 3.7 + sd), w = (hash(i * 5.9 + sd) - .5) * .16; return c.setRGB(Math.min(1, c.r * k * (1 + w)), Math.min(1, c.g * k), Math.min(1, c.b * k * (1 - w))); });
  const DOGC = coats(['#a87a4c', '#b98f60', '#2f2824', '#8a5a36', '#c7a77c', '#6b4a32', '#9c7146'], 1), CATC = coats(['#b9824a', '#3a3632', '#a9a298', '#8a7a66', '#c9c0ae', '#26221f', '#b07a44'], 3), COWC = coats(['#c9c0b0', '#8f5a3a', '#b3aa9b', '#4a342a', '#d2cabb', '#7a4a30', '#2c2624'], 7);
  const KIND = {
    dog: { f: standDog, k: [0, .3, .018, .55], a: [.47, .24, .07, 9], col: DOGC, r: .14, cap: 40 }, dogl: { f: lieDog, k: [0, -.4, .018, .45], a: [.12, .22, .05, 6], col: DOGC, r: .14, cap: 40 },
    cow: { f: standCow, k: [1, .3, .06, .32], a: [1.06, .5, .2, 3.1], col: COWC, r: .25, cap: 16 }, cowl: { f: lieCow, k: [1, .12, .06, .3], a: [.61, .4, .06, 2.2], col: COWC, r: .25, cap: 16 },
    cats: { f: sitCat, k: [0, .25, .01, .7], a: [.27, .05, .03, 4], col: CATC, r: .07, cap: 10 }, catl: { f: lieCat, k: [0, .2, .01, .6], a: [.09, .1, .03, 3], col: CATC, r: .07, cap: 10 }
  };
  /* the full shape close by, the plain one further off; Low has only the plain one */
  const near = () => tier === 'Low' ? 0 : 30;
  if (typeof Scatter !== 'undefined') for (const n in KIND) { const k = KIND[n], { mat, shade } = look(k.k, k.a), o = { col: k.col, low: 1 }; Scatter.def(n, [[k.f(true), mat, true]], 0, near, Math.min(k.cap, 16), o); Scatter.def(n + '1', [[k.f(false), mat, true]], near, near1(k.r), k.cap, { ...o, src: n }); for (const q of Scatter.K[n]) q.parts[0].customDepthMaterial = shade; }
  const GOATC = coats(['#4a3a30', '#8a6a4c', '#c2b7a4', '#2c2724', '#6e4a34', '#a08a6c'], 11), W = [[0, .3, .018, .55], [.47, .24, .07, 9]];
  const GO = { dog: { f: standDog, k: W[0], a: W[1], w: [.44, .62, .07, 1], col: DOGC }, cow: { f: standCow, k: [1, .3, .06, .32], a: [1.06, .5, .2, 3.1], w: [.98, 1.15, .09, 0], col: COWC }, goat: { f: standGoat, k: [0, .55, .018, .5], a: [.66, .25, .05, 11], w: [.57, .62, .06, 0], col: GOATC } };
  let bird = null;
  return { KIND, GO, walking(n, cap) { const G = GO[n], { mat, shade } = look(G.k, G.a, G.w), g = legs(G.f(tier !== 'Low')), A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aG', A); const m = new THREE.InstancedMesh(g, mat, cap); m.setColorAt(0, new THREE.Color()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = shade; m.count = 0; m.aG = A; scene.add(m); return nearShade(m); }, Body, pigeonGeo: pigeon,
    /* the birds of Pigeon Hill: gives an instanced mesh its shape, its look and a number per bird */
    birds(im) { bird = bird || { g: pigeon(tier !== 'Low'), m: look([2, 1.15, 0, .5], [.11, .03, 0, 0]).mat }; im.geometry = bird.g; im.material = bird.m; const c = new THREE.Color(); for (let i = 0; i < im.count; i++) im.setColorAt(i, c.setRGB(hash(i * 1.3), hash(i * 2.9), hash(i * 4.1))); }
  };
})();
