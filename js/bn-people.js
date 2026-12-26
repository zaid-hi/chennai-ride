/* Besant Nagar: people who sit on the granite edge of Elliot's Beach, in ones, twos and threes, facing the road.
   More in the evening, few at noon. They use the seated figure of the auto passenger. */
const SEATED = (() => {
  const G = [[299.4, 4534], [313.4, 4409.5], [332.4, 4244], [338.4, 4193], [339.5, 4178], [342, 4167], [347.5, 4157.5], [354.4, 4146.1], [432.4, 4024.1], [466, 3971]];
  const TOP = .6, HIP = .36, BACK = .53, L = []; let s = 3, n = 0, base = 0;
  for (let i = 0; i < G.length - 1; i++) {
    const [ax, az] = G[i], [bx, bz] = G[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
    while (s < base + l) {
      const k = 1 + (hash(n * 7.7) * 2.6 | 0);
      for (let j = 0; j < k; j++) { const u = s - base + j * (.62 + hash(n * 3 + j) * .2); if (u > l) break; const yaw = Math.atan2(tz, -tx) + (hash(n * 5 + j * 9) - .5) * .7 + (k > 1 ? (j ? -.25 : .25) : 0); L.push({ x: ax + tx * u - tz * .2, z: az + tz * u + tx * .2, yaw, sd: hash(n * 13 + j * 4.1), h: hash(n * 2.3) }); }
      s += k * .7 + 2.5 + hash(n * 1.9) ** 2 * 16; n++;
    }
    base += l;
  }
  const share = () => ({ Morning: .55, Noon: .22, Evening: 1, Night: .7 })[timeName] || .6;
  /* every figure has the same skeleton, so all of them can take the passenger's seated pose */
  const S = [];
  return { L, make(Pp) {
    const T = PEOPLE.fig.tunic; for (const n of ['shirt', 'sari', 'student', 'office', 'white', 'tunic']) { const q = PEOPLE.fig[n]; if (!q || !T) continue; const w = { f: { n, g: q.g, t: q.t, nt: q.nt, b: T.b, clip: T.clip }, r: 'r_autop' }, a = Pp.set(w, 6, false); a.lo = Pp.set(w, 14, false, 1); a.far = Pp.set(w, 30, false, 2); S.push(a); Pp.all.push(...Pp.kin(a)); }
  }, draw() {
    if (!S.length || P.x < 100 || P.z < 3800 || P.z > 4700) return; const f = share();
    for (const q of L) { if (q.h > f) continue; const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > 110) continue; const c = Math.cos(q.yaw), s = Math.sin(q.yaw); _M.compose(_P.set(q.x + s * BACK, TOP - HIP, q.z + c * BACK), _Q.setFromEuler(_E.set(0, q.yaw, 0)), _S.setScalar(.95)); People.sit(S[q.sd * 997 % S.length | 0], _M, d, q.sd * 7.3 % 1); }
  } };
})();
