/* Many side carriageways have no name in the map data. Take it from the road they continue, or from the main road they run beside. INFN[edge] = name index or -1. */
const INFN = new Int32Array(EDGES.length).fill(-1);
{
  const o = {}, nameOf = e => e.nm >= 0 ? e.nm : INFN[e.i];
  const flyName = f => /flyover|bridge/i.test(CITY.names[nameOf(f)][0]);
  const dirAt = (e, s) => { along(e, s > 0 ? Math.min(6, e.len / 2) : e.len - Math.min(6, e.len / 2), o); return [o.dx * s, o.dz * s]; };
  const straight = () => {
    for (let pass = 0; pass < 4; pass++) {
      const add = [];
      for (const e of EDGES) {
        if (nameOf(e) >= 0 || e.c > 2 || e.fly) continue;
        for (const [node, s] of [[e.a, 1], [e.b, -1]]) {
          const d = dirAt(e, s); let best = -.92, nm = -1;
          for (const [f, t] of NODES[node]) {
            if (f === e || nameOf(f) < 0 || f.fly || flyName(f) || Math.abs(f.c - e.c) > 1) continue;
            const g = dirAt(f, t), c = d[0] * g[0] + d[1] * g[1]; if (c < best) { best = c; nm = nameOf(f); }
          }
          if (nm >= 0) { add.push([e.i, nm]); break; }
        }
      }
      for (const [i, n] of add) INFN[i] = n;
    }
  };
  const beside = (x, z, dx, dz) => {
    let bd = 24, nm = -1;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L = RG.get(gk(x + i * GC, z + j * GC)) || [];
      for (let q = 0; q < L.length; q += 2) {
        const f = L[q], k = L[q + 1]; if (f.nm < 0 || f.c > 2 || f.fly || flyName(f)) continue;
        const ax = f.x[k], az = f.z[k], bx = f.x[k + 1] - ax, bz = f.z[k + 1] - az, l = Math.hypot(bx, bz) || 1;
        if (Math.abs(bx * dx + bz * dz) / l < .95) continue;
        const t = clamp(((x - ax) * bx + (z - az) * bz) / (l * l), 0, 1), D = Math.hypot(x - ax - bx * t, z - az - bz * t);
        if (D < bd) { bd = D; nm = f.nm; }
      }
    }
    return nm;
  };
  straight();
  for (const e of EDGES) {
    if (nameOf(e) >= 0 || e.fly) continue; const hit = {};
    for (const u of [.2, .5, .8]) { along(e, e.len * u, o); const nm = beside(o.x, o.z, o.dx, o.dz); if (nm >= 0) hit[nm] = (hit[nm] || 0) + 1; }
    for (const n in hit) if (hit[n] >= 2) INFN[e.i] = +n;
  }
  straight();
}
