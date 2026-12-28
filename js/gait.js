/* How people on foot move. Worked out once while a figure loads and written into its picture of bone turns, in place of the walk and stand that came with it.
   Riders keep their own rows. In play nothing is added: a person still shows a blend of two rows.
   Body space: +x is the person's left, +y up, +z ahead. Everything is worked out for the left side; the right side is mirrored. */
const Gait = (() => {
  const D = Math.PI / 180, TAU = Math.PI * 2, { sin, cos, sqrt, abs, min, max, hypot } = Math;
  /* where the joints sit in the body at rest: spine 1 to 3, neck, head [y, z]; then collar, shoulder, elbow, wrist, hip, knee, ankle, ball of the foot [x, y, z]; back of the heel z */
  const SK = {
    m: { s: [[1.015, -.002], [1.169, -.009], [1.321, -.02], [1.521, -.012], [1.587, .008]], cl: [.08, 1.465, -.02], ua: [.21, 1.428, -.025], fa: [.416, 1.23, -.019], ha: [.588, 1.046, .081], th: [.086, .893, -.003], kn: [.109, .497, .016], ft: [.117, .102, -.015], to: [.151, 0, .119], hz: -.085 },
    f: { s: [[1.044, -.002], [1.168, -.004], [1.289, -.018], [1.454, -.072], [1.522, -.056]], cl: [.093, 1.404, -.054], ua: [.172, 1.38, -.061], fa: [.359, 1.21, -.063], ha: [.524, 1.063, .031], th: [.099, .924, -.012], kn: [.108, .499, -.028], ft: [.118, .1, -.063], to: [.152, 0, .069], hz: -.1 },
    b: { s: [[.802, -.001], [.923, -.007], [1.044, -.016], [1.202, -.01], [1.254, .006]], cl: [.064, 1.156, -.015], ua: [.166, 1.128, -.02], fa: [.329, .972, -.015], ha: [.464, .826, .064], th: [.07, .708, -.002], kn: [.082, .392, .014], ft: [.092, .08, -.011], to: [.119, 0, .094], hz: -.066 },
    g: { s: [[.856, -.001], [.958, -.004], [1.057, -.014], [1.193, -.059], [1.249, -.046]], cl: [.071, 1.157, -.045], ua: [.131, 1.139, -.05], fa: [.293, .999, -.056], ha: [.43, .869, .027], th: [.08, .756, -.01], kn: [.09, .403, -.02], ft: [.099, .066, -.048], to: [.125, 0, .051], hz: -.085 }
  };
  /* sk body, st stride in metres, cad strides a second, arm swing in degrees, soft: a long cloth hangs from waist and legs, so hips and feet turn less */
  const KIND = {
    shirt: { sk: 'm', st: 1.3, cad: .93, arm: 19 }, office: { sk: 'm', st: 1.34, cad: .97, arm: 17 }, uncle: { sk: 'm', st: 1.1, cad: .84, arm: 13, old: 1 }, white: { sk: 'm', st: 1.2, cad: .87, arm: 15, old: 1 }, student: { sk: 'm', st: 1.36, cad: .92, arm: 21 }, khaki: { sk: 'm', st: 1.24, cad: .9, arm: 17 },
    veshti: { sk: 'm', st: .92, cad: .96, arm: 13, soft: .45, old: 1 }, sari: { sk: 'f', st: .9, cad: 1, arm: 13, soft: .45 }, abaya: { sk: 'f', st: 1, cad: .97, arm: 11, soft: .7 }, kurta: { sk: 'f', st: 1.16, cad: 1, arm: 17 }, tunic: { sk: 'f', st: 1.12, cad: .98, arm: 15 }, boy: { sk: 'b', st: 1.06, cad: 1.06, arm: 23 }, girl: { sk: 'g', st: 1, cad: 1.08, arm: 19 }
  };
  /* ---- small maths: a turn is 9 numbers by rows, a bone is { r, t } ---- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mulS = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => mulS(a, 1 / (hypot(a[0], a[1], a[2]) || 1));
  const mul = (a, b) => { const o = []; for (let i = 0; i < 9; i += 3) for (let j = 0; j < 3; j++) o.push(a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6]); return o; }, tr = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], turn = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
  const about = (v, deg) => { const [x, y, z] = v, c = cos(deg * D), s = sin(deg * D), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
  /* x: lean ahead, y: turn left, z: tip to the right, in degrees */
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], eul = e => mul(about(Y, e[1]), mul(about(X, e[0]), about(Z, e[2])));
  const base = (d, a) => { d = unit(d); a = unit(sub(a, mulS(d, dot(a, d)))); const c = cross(d, a); return [d[0], a[0], c[0], d[1], a[1], c[1], d[2], a[2], c[2]]; }, aim = (d0, a0, d1, a1) => mul(base(d1, a1), tr(base(d0, a0)));
  const at = (w, p) => add(turn(w.r, p), w.t), hang = (w, j, r) => ({ r, t: sub(at(w, j), turn(r, j)) }), flip = w => ({ r: [w.r[0], -w.r[1], -w.r[2], -w.r[3], w.r[4], w.r[5], -w.r[6], w.r[7], w.r[8]], t: [-w.t[0], w.t[1], w.t[2]] });
  const then = (w, k) => ({ r: mul(w.r, k.r), t: add(turn(w.r, k.t), w.t) }), back = w => { const r = tr(w.r); return { r, t: mulS(turn(r, w.t), -1) }; };
  /* two bones from a to b, the joint between them pushed towards pole. Gives both directions and the hinge */
  const reach = (a, b, l0, l1, pole) => { let v = sub(b, a), d = hypot(v[0], v[1], v[2]); const far = d - (l0 + l1) * .9995; v = mulS(v, 1 / d); d = min(max(d, abs(l0 - l1) + .02), (l0 + l1) * .9995); const c = (l0 * l0 + d * d - l1 * l1) / (2 * l0 * d), p = unit(sub(pole, mulS(v, dot(pole, v)))), u = add(mulS(v, c), mulS(p, sqrt(max(0, 1 - c * c)))); return { u, f: unit(sub(mulS(v, d), mulS(u, l0))), ax: cross(p, v), far }; };
  /* smooth line through points of a loop, never overshooting: [[where 0..1, value]] */
  const loop = K => { const n = K.length, g = i => { const m = ((i % n) + n) % n; return [K[m][0] + Math.floor(i / n), K[m][1]]; }, sl = i => { const a = g(i), b = g(i + 1); return (b[1] - a[1]) / (b[0] - a[0]); }, tan = i => { const a = sl(i - 1), b = sl(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }; return u => { u -= Math.floor(u); let i = n - 1; while (i >= 0 && K[i][0] > u) i--; const a = g(i), b = g(i + 1), h = b[0] - a[0], s = (u - a[0]) / h, q = 1 - s; return a[1] * (1 + 2 * s) * q * q + b[1] * s * s * (3 - 2 * s) + h * (tan(i) * s * q * q - tan(i + 1) * s * s * q); }; };

  /* ---- one body from one pose. Rows 0 to 79 of the skeleton: 0 to 3 trunk, 4 neck, 5 head, 34 to 37 and 53 to 56 arms, 72 to 75 and 76 to 79 legs; faces and fingers ride on head and hand ---- */
  const trunk = (S, p) => { const c = [0, S.th[1], 0], r = eul(p.pel), w = [{ r, t: sub(add(c, p.hip), turn(r, c)) }]; let e = p.pel; [p.s1, p.s2, p.s3].forEach((a, i) => { w.push(hang(w[i], [0, ...S.s[i]], mul(w[i].r, eul(a)))); e = add(e, a); }); w.push(hang(w[3], [0, ...S.s[3]], eul(mulS(add(e, p.head), .5)))); w.push(hang(w[4], [0, ...S.s[4]], eul(p.head))); return w; };
  const arm = (S, w, a) => {
    const u0 = sub(S.fa, S.ua), f0 = sub(S.ha, S.fa), x0 = cross(u0, f0), cl = hang(w, S.cl, mul(w.r, eul([0, a.fwd || 0, (a.up || 0) - 4]))), s = at(cl, S.ua); let u, f, ax;
    if (a.to) { const q = reach(s, at(w, a.to), hypot(...u0), hypot(...f0), turn(w.r, a.pole)); u = q.u; f = q.f; ax = q.ax; }
    else { const h = mul(w.r, mul(about(X, -a.fl), about(Z, a.ab))); u = turn(h, [0, -1, 0]); ax = turn(h, turn(about(Y, -a.in), [-1, 0, 0])); f = turn(about(ax, a.el), u); }
    const ua = hang(cl, S.ua, aim(u0, x0, u, ax)), fr = aim(f0, x0, f, ax), fa = hang(ua, S.fa, mul(fr, about(unit(f0), (a.pr || 0) * .5)));
    /* the hand turns the rest of the way and may bend at the wrist */
    return [cl, ua, fa, hang(fa, S.ha, mul(mul(fr, about(unit(f0), a.pr || 0)), about(unit(x0), a.wr || 0)))];
  };
  const leg = (S, w, l) => { const t0 = sub(S.kn, S.th), s0 = sub(S.ft, S.kn), o = about(Y, l.out), q = reach(at(w, S.th), l.a, hypot(...t0), hypot(...s0), turn(about(Y, l.out * .6), l.pole || Z)); const th = hang(w, S.th, aim(t0, X, q.u, q.ax)), sh = hang(th, S.kn, aim(s0, X, q.f, q.ax)), ft = hang(sh, S.ft, mul(o, about(X, l.ph))); return [th, sh, ft, hang(ft, S.to, mul(o, about(X, l.ph - l.fx)))]; };
  const body = (S, p) => { const T = trunk(S, p), m3 = flip(T[3]), m0 = flip(T[0]), B = []; T.forEach((w, i) => B[i] = w); arm(S, T[3], p.L).forEach((w, i) => B[34 + i] = w); arm(S, m3, p.R).forEach((w, i) => B[53 + i] = flip(w)); leg(S, T[0], p.l).forEach((w, i) => B[72 + i] = w); leg(S, m0, p.r).forEach((w, i) => B[76 + i] = flip(w)); return B; };
  /* the highest the hips can be with this foot still on its spot */
  const room = (S, p, l, side) => { const w = trunk(S, p)[0], h = at(side < 0 ? flip(w) : w, S.th), R = (hypot(...sub(S.kn, S.th)) + hypot(...sub(S.ft, S.kn))) * .997, x = l.a[0] - h[0], z = l.a[2] - h[2]; return l.a[1] + sqrt(max(.01, R * R - x * x - z * z)) - h[1]; };

  /* ---- walking: heel lands, foot flat, rolls over the ball, swings through. While it is down the foot goes back exactly as fast as the body goes on ---- */
  const DUTY = .62;
  function stepper(S, st, k, soft) {
    const ph = loop([[0, -17 * k], [.09, 0], [.34, 0], [.46, 13 * k], [.56, 35 * k], [.63, 50 * k], [.69, 46 * k], [.79, 10 * k], [.91, -15 * k]]), fx = u => (u -= Math.floor(u)) < .09 || u > .76 ? 0 : ph(u) * (u < DUTY ? 1 : (1 + cos((u - DUTY) / .14 * Math.PI)) / 2), z0 = st * DUTY * .5 - (soft < .6 ? .04 : .06) * st;
    /* where the ankle is while the foot is down */
    const down = u => { const p = ph(u), c = p < 0 ? [0, 0, S.hz] : [0, 0, S.to[2]], r = turn(about(X, p), [0, S.ft[1], S.ft[2] - c[2]]); return [r[1], z0 + r[2] + c[2] - st * u]; };
    const e = 1e-3, h = 1 - DUTY, a = down(DUTY)[1], b = down(0)[1], va = (a - down(DUTY - e)[1]) / e, vb = (down(e)[1] - b) / e;
    const fore = s => { const q = 1 - s; return a * (1 + 2 * s) * q * q + b * s * s * (3 - 2 * s) + h * (va * s * q * q - vb * s * s * q); };
    /* how far heel, ball and toe tip sit under the ankle: in the air the lowest of them clears the ground by a finger or two */
    const under = u => { const p = ph(u), r = v => turn(about(X, p), v)[1], ball = r([0, -S.ft[1], S.to[2] - S.ft[2]]); return min(r([0, -S.ft[1], S.hz - S.ft[2]]), ball, ball - sin((p - fx(u)) * D) * .07); };
    return u => { u -= Math.floor(u); const d = u <= DUTY, s = (u - DUTY) / h, q = d ? down(u) : [.022 * sin(s * Math.PI) ** 2 - under(u), fore(s)]; return { a: [S.ft[0], q[0], q[1]], ph: ph(u), fx: fx(u), out: 0 }; };
  }
  function walk(S, K, n, v) {
    const st = K.st * v.st, soft = K.soft || 1, k = min(1, st / S.th[1] / 1.36), foot = stepper(S, st, (soft < .6 ? .42 : soft < 1 ? .75 : 1) * min(1, .55 + .45 * k), soft), P = [], C = (u, a) => cos(TAU * (u - a)), lean = (K.old ? 4 : 2) + v.lean, narrow = soft < 1 ? .012 : .028;
    for (let i = 0; i < n; i++) {
      const u = i / n, l = foot(u), r = foot(u + .5); l.a[0] -= narrow; r.a[0] -= narrow; l.out = r.out = v.out; const yaw = -5 * k * soft * C(u, .03), list = 3 * k * soft * C(u, .17), sh = 5.5 * k * C(u, .05), sw = K.arm * v.arm;
      /* an arm goes with the other leg; the elbow follows a little late and never swings straight */
      const swing = (ph, a, h) => h || { fl: 3 + a * C(u, ph), ab: 8 + 1.5 * C(u, ph), in: 24, el: 17 + a * .55 * (1 + C(u, ph + .05)), pr: 0, up: .8 * C(2 * u, .1), fwd: 3 * C(u, ph), wr: 4 * C(u, ph + .12) };
      P.push({ hip: [.016 * C(u, .29), 0, .006 * C(2 * u, .1)], pel: [2 * soft, yaw, list], s1: [lean * .3 * soft, -yaw * .3 * soft, -list * .5], s2: [lean * .4, sh * .5 - yaw * .35, -list * .5], s3: [lean * .3, sh * .5 - yaw * .35, -list * .2 + 1.2 * C(u, .68)], head: [lean * .4 + 1 + v.nod + .8 * C(2 * u, .15), 1.2 * C(u, .1) + v.look * sin(TAU * u), .8 * C(u, .7)], l, r, L: swing(.54, sw, v.L && v.L(S)), R: swing(.04, sw * v.odd, v.R && v.R(S)) });
    }
    /* hips ride as high as the legs allow, as a smooth wave twice a stride */
    const H = P.map(p => min(room(S, p, p.l, 1), room(S, p, p.r, -1))), W = [0, 0, 0]; H.forEach((h, i) => { W[0] += h / n; W[1] += 2 * h / n * C(2 * i / n, 0); W[2] += 2 * h / n * sin(2 * TAU * i / n); }); const wave = i => W[0] + (W[1] * C(2 * i / n, 0) + W[2] * sin(2 * TAU * i / n)) * .85; let d = 0; H.forEach((h, i) => d = min(d, h - wave(i))); P.forEach((p, i) => p.hip[1] = wave(i) + d); P.st = st; return P;
  }

  /* ---- standing: both feet stay where they are, the weight goes slowly from one leg to the other, the shoulders tip the other way, the head looks about ---- */
  const hold = {
    side: (S, k = 0) => ({ fl: 2 + k * 5, ab: 7 + k * 2, in: 26, el: 17 + k * 12, pr: 0 }),
    back: S => ({ to: rel(S, .035, .36, -.18), pole: [1, -.2, -.8], pr: -70, fwd: -6 }), front: (S, k = 0) => ({ to: rel(S, .045, .5 + k * .02, .19), pole: [1, -.4, -.5], pr: 25, fwd: 4 }),
    hip: S => ({ to: rel(S, .19, .7, .0), pole: [1, .1, -.55], pr: 60, wr: 25 }), look: S => ({ to: rel(S, .1, .9, .3), pole: [.5, -1, -.2], pr: -70, wr: 10, fwd: 4 }), ear: S => ({ to: rel(S, .165, 1.58, S.s[4][1] + .085), pole: [.55, -1, .1], pr: -40, wr: 10, up: 3 }), umb: S => ({ to: rel(S, .12, .74, .25), pole: [.8, -1, -.3], pr: -20, wr: 0, fwd: 3 }), waist: S => ({ to: rel(S, .06, .68, .2), pole: [1, -.8, -.2], pr: -30, fwd: 3 })
  };
  /* a spot on the body: x and z in shoulder heights of a grown man, y from 0 at the hip to 1 at the shoulder */
  const rel = (S, x, y, z) => { const k = S.ua[1] / 1.428; return [x * k, S.th[1] + (S.ua[1] - S.th[1]) * (y * .8 + .06), S.s[2][1] + (z + .01) * k]; };
  function stand(S, K, n, o) {
    const soft = K.soft || 1, P = [], k = S.th[1] / .893, w = o.w, far = w > 0 ? 'r' : 'l';
    for (let i = 0; i < n; i++) {
      const u = i / n, C = (f, a) => cos(TAU * (f * u - a)), g = w * (.62 + .38 * Math.tanh(2.2 * C(1, .1)) / .976), b = C(3, .2), L = o.L(S, u), R = o.R(S, u), foot = { a: [S.ft[0] - .012, S.ft[1], S.ft[2]], ph: 0, fx: 0 }, l = { ...foot, a: [...foot.a], out: 2 }, r = { ...foot, a: [...foot.a], out: 2 }, q = far === 'l' ? l : r; q.a[2] += .07 * k * soft; q.a[0] += .02 * k * soft; q.out = 13 * soft; L.up = (L.up || 0) + b * .7; R.up = (R.up || 0) + b * .7;
      const list = 4.2 * g * soft, tw = w * -4 * soft + 1.5 * soft * C(1, .3), lk = o.look * (.6 * C(1, .15) + .5 * C(2, .4)) + (o.face || 0); P.push({ hip: [.034 * g * k * (.5 + soft * .5), 0, .008 * C(1, .4) * k], pel: [1.5 * soft, tw, list], s1: [-1 * soft, -tw * .3 * soft, -list * .55], s2: [(K.old ? 3 : 0) + b * .5 + (o.lean || 0), -tw * .4 + 1.5 * C(1, .55), -list * .55], s3: [(K.old ? 3 : 1) - b * .6, -tw * .3 + lk * .12, -list * .25], head: [2 + o.nod + 1.8 * C(2, .7) + (o.bob ? o.bob * C(5, .2) * max(0, C(1, .5)) : 0), lk, 1.5 * C(1, .6) + g * 1.5], l, r, L, R });
    }
    P.forEach(p => p.hip[1] = min(room(S, p, p.l, 1), room(S, p, p.r, -1))); return P;
  }
  /* a hand that talks: up and down between two spots */
  const say = (a, b) => (S, u) => { const f = .5 + .32 * sin(TAU * 2 * u) + .16 * sin(TAU * 5 * u + 1), m = max(0, min(1, 1 + 1.35 * cos(TAU * (u - .5)))), s = m * m * (3 - 2 * m), z = a(S), e = b(S), lo = [S.ha[0] * .42, S.th[1] - .06 * S.ua[1], .06 * S.ua[1]]; const t = add(mulS(z.to, 1 - f), mulS(e.to, f)); return { to: add(mulS(lo, 1 - s), mulS(t, s)), pole: [.7, -.6, -.6], pr: 20 - 60 * s - 20 * f * s, wr: 6 * s }; };
  const H = hold, side = k => S => H.side(S, k), low = S => ({ to: rel(S, .16, .55, .27) }), high = S => ({ to: rel(S, .1, .85, .33) }), wide = S => ({ to: rel(S, .24, .72, .3) });
  const man = K => K.sk === 'm' || K.sk === 'b';
  /* the ways each kind stands and walks. Two people of one kind next to each other seldom share one */
  const ways = (K, kind) => ({
    walk: [{ st: 1, arm: 1, odd: 1, lean: 0, nod: 0, look: 2, out: 3 }, { st: K.soft ? .9 : .84, arm: .7, odd: .75, lean: -1, nod: 2, look: 5, out: 6 }, { st: .94, arm: .95, odd: 1, lean: 1, nod: man(K) ? 8 : 0, look: 1, out: 3, R: man(K) ? H.look : H.waist }],
    idle: [{ w: 1, look: 22, nod: 0, L: side(0), R: side(1) }, { w: -1, look: 26, nod: 2, L: side(1), R: man(K) ? side(.3) : H.waist }],
    wait: [K.old ? { w: -1, look: 28, nod: 0, L: H.back, R: H.back } : { w: 1, look: 30, nod: 0, L: man(K) ? H.hip : S => H.front(S), R: man(K) ? side(.5) : S => H.front(S, 1) }, { w: -1, look: 34, nod: 1, L: side(.4), R: K.old || K.soft || kind === 'tunic' ? H.waist : H.hip }],
    talk: [{ w: 1, look: 9, nod: 0, bob: 3, L: side(.3), R: say(low, high) }, { w: -1, look: 10, nod: 0, bob: 3, L: say(low, wide), R: K.old ? H.waist : side(.6) }],
    listen: [{ w: 1, look: 7, nod: 3, bob: 5, L: side(.3), R: side(.7) }, { w: -1, look: 8, nod: 2, bob: 6, L: side(.8), R: K.old ? H.waist : side(.6) }],
    wave: [{ w: -1, look: 5, nod: -2, n: 12, L: side(.3), R: (S, u) => ({ to: rel(S, .27 + .075 * sin(TAU * 2 * u), 1.42, .1), pole: [1, -.7, -.2], pr: -80, up: 9, wr: 0 }) }],
    /* under an umbrella, on the way and standing */
    umb: [{ st: .94, arm: .8, odd: 0, lean: 0, nod: 1, look: 2, out: 3, R: H.umb }], umbs: [{ w: 1, look: 14, nod: 0, n: 2, L: side(.4), R: H.umb }],
    phone: [{ w: 1, look: 5, nod: 24, L: side(.3), R: H.look }, { w: -1, look: 30, nod: 3, L: side(.5), R: H.ear }]
  });
  /* ---- sitting in a car, a van or a truck. The middle between the hip joints is the zero point. Hands and feet are given in metres from there, for the left side; r: the right side where it differs ---- */
  const SITS = {
    drive: { lean: -15, foot: [.12, -.17, .7], ph: -38, hand: [.17, .4, .36], pole: [.8, -1, -.2] }, driveup: { lean: -7, foot: [.13, -.36, .46], ph: -14, hand: [.17, .36, .37], pole: [.9, -1, -.2] },
    ride: { lean: -19, foot: [.12, -.2, .68], ph: -20, hand: [.1, .1, .3], pole: [1, -.4, -.5] }, rideup: { lean: -9, foot: [.12, -.36, .44], ph: -8, hand: [.11, .11, .32], pole: [1, -.4, -.5] },
    ridephone: { lean: -17, foot: [.12, -.2, .68], ph: -20, hand: [.1, .1, .3], pole: [1, -.4, -.5], r: [.1, .36, .28], nod: 16 }
  };
  function sit(S, o) {
    const k = S.ua[1] / 1.428, lo = S.th[1] / .893, p = { hip: [0, -S.th[1], -S.th[2]], pel: [o.lean, 0, 0], s1: [2, 0, 0], s2: [4, 0, 0], s3: [5, 0, 0], head: [3 + (o.nod || 0), 0, 0] }, T = trunk(S, p), arm1 = (w, a) => ({ to: at(back(w), mulS(a, k)), pole: o.pole, pr: -20, wr: 10 });
    p.L = arm1(T[3], o.hand); p.R = arm1(flip(T[3]), o.r || o.hand); p.l = { a: mulS(o.foot, lo), ph: o.ph, fx: 0, out: 6, pole: [0, 1, .35] }; p.r = { ...p.l, a: [...p.l.a] }; return p;
  }
  const NW = 24, NS = 24, TIME = { idle: 13, wait: 14, talk: 9, listen: 11, phone: 12, wave: 1.7, umbs: 9 };

  /* B: rows of bones as they came, nf rows of nb. Gives new rows with the riders first, and where each clip is: clip.ways[name] = [[first row, rows, seconds, stride]] */
  function make(kind, B, nb, nf, clip) {
    const K = KIND[kind]; if (!K || nb !== 80) return { B, nf, clip }; const S = SK[K.sk], w0 = nb * 12, out = [], c = { ways: {} }, W = ways(K, kind);
    for (const k in clip) if (k[0] === 'r' && k[1] === '_') { const [a, n, t] = clip[k]; c[k] = [out.length, n, t]; for (let i = 0; i < n; i++) out.push(B.subarray((a + i) * w0, (a + i + 1) * w0)); }
    const old = (f, b) => { const o = f * w0 + b * 12; return { r: [B[o], B[o + 1], B[o + 2], B[o + 4], B[o + 5], B[o + 6], B[o + 8], B[o + 9], B[o + 10]], t: [B[o + 3], B[o + 7], B[o + 11]] }; };
    /* how faces and fingers sit on the head and hands: fingers half curled as in the old idle, faces as in the old clip of the same name */
    const ride = (f, a, b) => { const q = back(old(f, a)), L = []; for (let i = b[0]; i <= b[1]; i++) L[i] = then(q, old(f, i)); return L; }, i0 = clip.idle[0], LH = ride(i0, 37, [38, 52]), RH = ride(i0, 56, [57, 71]), faces = {};
    /* the four fingers a little apart, so that they are seen one by one */
    { const k = S.ua[1] / 1.428; for (const [H, s] of [[LH, 1], [RH, -1]]) [[.048, -.061, .05, -6], [.055, -.068, .031, -1.5], [.055, -.071, .011, 3], [.046, -.074, -.01, 8]].forEach(([x, y, z, a], i) => { const p = [(S.ha[0] + x * k) * s, S.ha[1] + y * k, S.ha[2] + z * k], r = about(unit([.77 * s, .62, 0]), a * s), q = { r, t: sub(p, turn(r, p)) }; for (let b = 0; b < 3; b++) { const o = (s > 0 ? 41 : 60) + i * 3 + b; H[o] = then(H[o], q); } }); }
    for (const name in W) c.ways[name] = W[name].map(v => {
      const go = name === 'walk' || name === 'umb', n = go ? NW : v.n || (name === 'talk' ? 40 : NS), P = go ? walk(S, K, n, v) : stand(S, K, n, v), first = out.length, [fa, fn] = clip[go ? 'idle' : name] || clip.wait;
      P.forEach((p, i) => { const R = body(S, p), f = fa + Math.floor(i * fn / n), F = faces[f] = faces[f] || ride(f, 5, [6, 33]), row = new Float32Array(w0); for (let b = 0; b < nb; b++) { const m = R[b] || (b < 34 ? then(R[5], F[b]) : b < 53 ? then(R[37], LH[b]) : then(R[56], RH[b])), o = b * 12; for (let q = 0; q < 3; q++) { row[o + q * 4] = m.r[q * 3]; row[o + q * 4 + 1] = m.r[q * 3 + 1]; row[o + q * 4 + 2] = m.r[q * 3 + 2]; row[o + q * 4 + 3] = m.t[q]; } } out.push(row); });
      return [first, n, TIME[name] || 1, P.st || 0];
    });
    { const F = ride(i0, 5, [6, 33]); for (const q in SITS) { const R = body(S, sit(S, SITS[q])), row = new Float32Array(w0); for (let b = 0; b < nb; b++) { const m = R[b] || (b < 34 ? then(R[5], F[b]) : b < 53 ? then(R[37], LH[b]) : then(R[56], RH[b])), o = b * 12; for (let e = 0; e < 3; e++) { row[o + e * 4] = m.r[e * 3]; row[o + e * 4 + 1] = m.r[e * 3 + 1]; row[o + e * 4 + 2] = m.r[e * 3 + 2]; row[o + e * 4 + 3] = m.t[e]; } } c['s_' + q] = out.length; out.push(row); } }
    const N = new Float32Array(out.length * w0); out.forEach((r, i) => N.set(r, i * w0)); c.cad = K.cad; return { B: N, nf: out.length, clip: c };
  }
  /* a sari's and a veshti's skirt was tied to the waist and a little to both feet, so legs came out through it. Here each half of the cloth goes with the leg inside it, evenly shared in the middle,
     and the wide trouser cuffs under the hem are drawn in to a bare ankle. g: position (floats), aBi, aBw (bytes) */
  const lerpz = (S, y) => S.ft[2] + (S.kn[2] - S.ft[2]) * min(1, max(0, (y - S.ft[1]) / (S.kn[1] - S.ft[1])));
  function trim(kind, g) {
    const K = KIND[kind]; const top = { kurta: 1, tunic: .95, girl: .8 }[kind]; if (!K || !top && !(K.soft < .6)) return 0; const S = SK[K.sk], P = g.attributes.position.array, I = g.attributes.aBi.array, W = g.attributes.aBw.array, step = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }; let n = 0;
    /* the four bones of one point: what it had, k of it given to L */
    const put = (o, k, L) => { const w = new Map(); for (let q = 0; q < 4; q++) if (W[o + q]) w.set(I[o + q], (w.get(I[o + q]) || 0) + W[o + q] / 255 * (1 - k)); for (const [b, v] of L) w.set(b, (w.get(b) || 0) + v * k); const T = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), t = T.reduce((a, q) => a + q[1], 0); let left = 255; for (let q = 3; q >= 0; q--) { const v = q ? Math.round((T[q] ? T[q][1] : 0) / t * 255) : left; I[o + q] = T[q] ? T[q][0] : 0; W[o + q] = v; left -= v; } };
    for (let i = 0; i < P.length / 3; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], o = i * 4; if (kind === 'kurta') {
        /* the kurta: its trousers are two tubes that end under the skirt. They are drawn in at the top, and the skirt goes with thigh and shin as they do, a little wider at the hem */
        if (y < .6 && y > .2 && (i < 5489 || i > 6364) && abs(x) < .24) { const x0 = S.kn[0] * (x < 0 ? -1 : 1), z0 = lerpz(S, y), k = 1 - .24 * step(.24, .5, y); P[i * 3] = x0 + (x - x0) * k; P[i * 3 + 2] = z0 + (z - z0) * k; n++; }
        if (i < 5489 || i > 6364 || y > .98) continue; const l = step(-.09, .09, x), k = 1 - step(.7, .98, y), kn = step(.3, .6, y), f = 1 + .07 * (1 - step(.46, .7, y)); P[i * 3] = x * f; P[i * 3 + 2] = z * f; put(o, k, [[72, l * kn], [73, l * (1 - kn)], [76, (1 - l) * kn], [77, (1 - l) * (1 - kn)]]); n++; continue; }
      if (kind !== 'kurta' && top) { /* a long top: front and back panel and what is turned in at the slits, found by their place in the picture. Each half goes smoothly with its leg */
        if (y > top || abs(x) > .3) continue; const U = g.attributes.uv.array, q = U instanceof Float32Array ? 1 : 65535, u = U[i * 2] / q; if (u < .18 || u > .487 || (u < .222 || u > .44) && U[i * 2 + 1] / q < .82) continue; let arm = 0; for (let k = 0; k < 4; k++) if (I[o + k] > 33 && I[o + k] < 72) arm += W[o + k]; if (arm > 8) continue;
        const l = step(-.12, .12, x), kn = step(S.kn[1] - .2, S.kn[1] + .1, y); put(o, 1 - step(top - .28, top, y), [[72, l * kn], [73, l * (1 - kn)], [76, (1 - l) * kn], [77, (1 - l) * (1 - kn)]]); n++; continue; }
      if (y > .95 || abs(x) > .32) continue; const w = new Map(); let leg = 0, up = 0; for (let k = 0; k < 4; k++) if (W[o + k]) { const b = I[o + k], v = W[o + k] / 255; w.set(b, (w.get(b) || 0) + v); if (b >= 73 && b !== 76) leg += v; if (b > 1 && b < 72) up += v; }
      if (leg > .97 && y < .26) { if (y < .075) continue; const x0 = (S.ft[0] - .012 * step(.075, .1, y)) * (x < 0 ? -1 : 1), z0 = S.ft[2] - .008, k = min(1, ((kind === 'sari' ? .026 : .036) + max(0, .1 - y) * 1.6) / hypot(x - x0, z - z0)); P[i * 3] = x0 + (x - x0) * k; P[i * 3 + 2] = z0 + (z - z0) * k; n++; continue; }
      if (up > .02) continue; const k = 1 - step(.6, .95, y), l = step(-.1, .1, x), kn = step(.38, .62, y); if (k < .01) continue; for (const [b, v] of w) w.set(b, v * (1 - k)); for (const [b, v] of [[72, l * kn], [73, l * (1 - kn)], [76, (1 - l) * kn], [77, (1 - l) * (1 - kn)]]) w.set(b, (w.get(b) || 0) + v * k);
      const T = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), t = T.reduce((a, q) => a + q[1], 0); let left = 255; for (let q = 3; q >= 0; q--) { const v = q ? Math.round((T[q] ? T[q][1] : 0) / t * 255) : left; I[o + q] = T[q] ? T[q][0] : 0; W[o + q] = v; left -= v; } n++;
    }
    return n;
  }
  return { make, trim, KIND, SK };
})();
