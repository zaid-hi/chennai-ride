/* Besant Nagar: people who sit on the granite edge of Elliot's Beach, in ones, twos and threes, facing the road.
   More in the evening, few at noon. They use the seated figure of the auto passenger. */
const SEATED = (() => {
  const G = [[299.4, 4534], [313.4, 4409.5], [332.4, 4244], [338.4, 4193], [339.5, 4178], [342, 4167], [347.5, 4157.5], [354.4, 4146.1], [432.4, 4024.1], [466, 3971]];
  const TOP = .6, HIP = .36, BACK = .53, L = []; let s = 3, n = 0, base = 0;
  for (let i = 0; i < G.length - 1; i++) {
    const [ax, az] = G[i], [bx, bz] = G[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
    while (s < base + l) {
      const k = 1 + (hash(n * 7.7) * 2.6 | 0);
      for (let j = 0; j < k; j++) { const u = s - base + j * (.62 + hash(n * 3 + j) * .2); if (u > l) break; const yaw = Math.atan2(tz, -tx) + (hash(n * 5 + j * 9) - .5) * .7 + (k > 1 ? (j ? -.25 : .25) : 0); L.push({ X: ax + tx * u - tz * .2 + Math.sin(yaw) * .3, Z: az + tz * u + tx * .2 + Math.cos(yaw) * .3, y: TOP, r: .27, x: ax + tx * u - tz * .2, z: az + tz * u + tx * .2, yaw, sd: hash(n * 13 + j * 4.1), h: hash(n * 2.3) }); }
      s += k * .7 + 2 + hash(n * 1.9) ** 2 * 12; n++;
    }
    base += l;
  }
  /* people who stand about: at the shop fronts and on the walk, in twos and threes, or alone with a phone. [x, z, how many, which way the first one faces] */
  const ST = [[305.6, 4204, 3, 1.4], [306.2, 4198.6, 2, 2.4], [305.9, 4191.6, 3, .6], [306, 4187.4, 2, 1.9], [307.4, 4190.2, 1, 1.5], [307.6, 4182.2, 2, 1.2], [307.5, 4176.6, 3, 2.2], [320.2, 4155.2, 2, .4], [324.6, 4153.2, 3, 2.6], [315.2, 4157.6, 2, 1], [328.6, 4151.4, 2, 1.3], [336.8, 4142.2, 2, .9], [340.8, 4130.6, 3, 1.9], [291.2, 4156.7, 2, .3]], F = [];
  { let i = 0; const put = (x, z, y, k, a, h) => { for (let j = 0; j < k; j++) { const t = a + j * 6.283 / Math.max(k, 2), R = k > 1 ? .52 : 0; F.push({ who: 1000 + i * 7 + j * 3 | 0, x: x + Math.sin(t) * R, z: z + Math.cos(t) * R, y, yaw: k > 1 ? t + Math.PI + (hash(i + j * 3.3) - .5) * .5 : a, tw: i * .37 % 1 + j / 9, st: k > 1 ? 'talk' : hash(i * 3.7) < .5 ? 'phone' : 'wait', h }); } i++; };
    for (const [x, z, k, a] of ST) put(x, z, 0, k, a, hash(i * 5.3 + 1) * .55);
    /* on the walk, two to five metres in from the ledge */ base = 0; for (let g = 0; g < G.length - 1; g++) { const [ax, az] = G[g], [bx, bz] = G[g + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l; for (let u = 6 + hash(g + 2) * 9; u < l - 2; u += 11 + hash(i * 1.3) * 20) { const d = 2.1 + hash(i * 2.9) * 1.6; put(ax + tx * u - tz * d, az + tz * u + tx * d, TOP, 1 + (hash(i * 7.1) * 2.7 | 0), hash(i * 4.7) * 6.28, hash(i * 8.3)); } } }
  /* inside the chicken shop: two behind the counter, others waiting at it */
  for (const [x, z, a, st, h, w, y = .28] of [[300.55, 4205.1, 1.5, 'wait', .08, 3], [300.55, 4203.2, 1.7, 'talk', .3, 11], [302, 4203.4, -1.4, 'talk', .09, 5], [302.1, 4201.9, -1.7, 'wait', .22, 10], [302.7, 4204.6, -1.2, 'phone', .4, 13],
    /* the coffee bar, the phone shop, the sweet shop */ [301.1, 4189, 1.5, 'wait', .07, 8, .22], [302.75, 4190.1, -1.5, 'talk', .28, 1, .22], [304.05, 4183.2, 1.6, 'wait', .06, 9, .13], [304.65, 4176.1, 1.5, 'wait', .05, 7, .13]]) F.push({ who: 1012 + w, x, y, z, yaw: a, tw: h, st, h });
  /* COSY CORNER and MISTER SPUD, whose front is turned (x along it, z out of it, a from it), then the burger diner */
  { const c = Math.cos(1.995), s = Math.sin(1.995); for (const [x, z, a, st, h, w] of [[-5.1, 3.85, 0, 'wait', .07, 8], [-3.2, 3.85, .2, 'talk', .3, 9], [-4.1, 5.2, 3.3, 'wait', .24, 10], [5.2, 4.05, -.1, 'wait', .06, 7], [5.8, 5.4, 3, 'phone', .35, 13]]) F.push({ who: 1012 + w, x: 319 + x * c + z * s, y: .18, z: 4144.7 - x * s + z * c, yaw: 1.995 + a, tw: h, st, h });
    for (const [x, z, a, st, h, w] of [[-.8, -3.6, .1, 'wait', .05, 3], [1.6, -3.6, -.2, 'talk', .28, 11], [0, -1.9, 3.1, 'wait', .2, 5], [2.2, -1.9, 3.3, 'phone', .38, 1]]) F.push({ who: 1012 + w, x: 292.5 + x, y: .11, z: 4155.4 + z, yaw: a, tw: h, st, h }); }
  /* those inside the shops stand behind walls and glass: they are not in anybody's way */
  for (const q of F) if (q.y === 0 || q.y === TOP) { q.F = 1; q.hx = q.X = q.x; q.hz = q.Z = q.z; q.r = .27; q.ph = 0; }
  const share = () => ({ Morning: .55, Noon: .22, Evening: 1, Night: .7 })[timeName] || .6;
  /* every figure has the same skeleton, so all of them can take the passenger's seated pose */
  const S = [];
  return { S, L, make(Pp) {
    const T = PEOPLE.fig.tunic; for (const n of ['shirt', 'sari', 'student', 'office', 'white', 'tunic']) { const q = PEOPLE.fig[n]; if (!q || !T) continue; const w = { f: { n, g: q.g, t: q.t, nt: q.nt, b: T.b, clip: T.clip }, r: 'r_autop' }, a = Pp.set(w, 6, false); a.lo = Pp.set(w, 14, false, 1); a.far = Pp.set(w, 30, false, 2); S.push(a); Pp.all.push(...Pp.kin(a)); }
  }, F, draw(t) { MEET.begin(t);
    if (!S.length || P.x < 100 || P.z < 3800 || P.z > 4700) return; const f = share();
    for (const q of L) { if (q.h > f) { q.on = 0; continue; } const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > 110) { q.on = 0; continue; } if (!MEET.show(q)) continue; const c = Math.cos(q.yaw), s = Math.sin(q.yaw); _M.compose(_P.set(q.x + s * BACK, TOP - HIP, q.z + c * BACK), _Q.setFromEuler(_E.set(0, q.yaw, 0)), _S.setScalar(.95)); People.sit(S[q.sd * 997 % S.length | 0], _M, d, q.sd * 7.3 % 1); }
    const e = f * Q.folk; for (const q of F) if (q.h <= e && Math.abs(q.x - P.x) < 95 && Math.abs(q.z - P.z) < 95) { if (!q.F) People.show(q, t); else if (MEET.show(q)) { const st = q.st; if (q.mv) { q.st = 0; q.sp = q.mv; q.mv = 0; } People.show(q, t, MEET.dt); q.st = st; } } else q.on = 0;
  } };
})();
