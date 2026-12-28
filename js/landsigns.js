/* Name boards and gates of the famous buildings, on top of their models in models.js. All drawn at load, nothing on first sight.
   Lettering goes through BN.letters (bn-kit.js); the small last number is how much of it a street lamp shows at night, none of these are lit from inside. */
{
  const own = (x, z, ry, make, signs) => { const o = place(x, z, ry, make); if (signs) BN.letters(o, signs); return o; };
  /* flat board on thin steel legs, standing on a roof: middle u, foot y, plane v */
  const roofBoard = (m, u, y, v, w, h, up = .5) => { m.box(w + .16, h + .16, .1, u, y + up + h / 2, v - .07, '#4f5250', 102); const n = Math.max(2, Math.round(w / 2.6)); for (let i = 0; i <= n; i++) { const x = u + (i / n - .5) * (w - .3); m.box(.07, up + h, .07, x, y + (up + h) / 2, v - .16, '#5a5d5b', 102); m.box(.05, Math.hypot(1.1, up + h * .7), .05, x, y + (up + h * .7) / 2, v - .7, '#5a5d5b', 102, .8); } };

  /* ---- Egmore: three boards spread along the roof, one language each, pale with dark letters; behind, the train shed over the platforms: blue sheet vaults with glazed grey ends ---- */
  {
    const W = '#d9d8cb', K = '#1d2624', L = [['சென்னை எழும்பூர்', 43.4, 11], ['CHENNAI EGMORE', -1.4, 12.6], ['चेन्नई एग्मोर', -40, 9]];
    own(-705.4, -4346.4, .155, m => { for (const [, u, w] of L) { roofBoard(m, u, 14.2, 5.45, w, 1.5, .7); /* small lamps on arms, so the names can be read after dark */ for (let i = 0, n = Math.round(w / 2.8); i < n; i++) { const x = u + ((i + .5) / n - .5) * w; m.box(.04, .04, .75, x, 16.62, 5.75, '#4f5250', 102); m.box(.26, .09, .16, x, 16.58, 6.14, '#3a3d3e', 105); m.box(.2, .02, .11, x, 16.53, 6.14, '#ffe9c4', 2.4); } }
      const Y = 6.85, S = '#7d8a90', B = '#5b87a6', G = '#6f8790', n = 8; for (let b = 0; b < 3; b++) { const v0 = -62 + b * 15.6, w = 15.4, h = 4.4, P = i => { const t = i / n * 2 - 1; return [v0 + (t + 1) * w / 2, Y + .5 + h * (1 - Math.pow(Math.abs(t), 1.7))]; }, A = new THREE.BufferGeometry(), p = [], g = [], x0 = -94, x1 = 88;
        for (let i = 0; i < n; i++) { const a = P(i), c = P(i + 1); p.push(x0, a[1], a[0], x0, c[1], c[0], x1, c[1], c[0], x0, a[1], a[0], x1, c[1], c[0], x1, a[1], a[0]); g.push(x1, Y, a[0], x1, a[1], a[0], x1, c[1], c[0], x1, Y, a[0], x1, c[1], c[0], x1, Y, c[0], x0, Y, a[0], x0, c[1], c[0], x0, a[1], a[0], x0, Y, a[0], x0, Y, c[0], x0, c[1], c[0]); }
        for (const [q, c, k] of [[p.slice(), B, 0], [g, G, 103]]) { for (let i = 0; i < q.length; i += 9) { /* turn each face outwards */ const ux = q[i + 3] - q[i], uy = q[i + 4] - q[i + 1], uz = q[i + 5] - q[i + 2], vx = q[i + 6] - q[i], vy = q[i + 7] - q[i + 1], vz = q[i + 8] - q[i + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz; if (k ? nx * Math.sign(q[i]) < 0 : ny < 0) for (let j = 0; j < 3; j++) { const t = q[i + 3 + j]; q[i + 3 + j] = q[i + 6 + j]; q[i + 6 + j] = t; } } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); m.add(f, 0, 0, 0, c, k); }
        for (const x of [x0 - .06, x1 + .06]) { for (let i = 1; i < 12; i++) { const t = i / 6 - 1, hh = .5 + h * (1 - Math.pow(Math.abs(t), 1.7)); m.box(.1, hh, .1, x, Y + hh / 2, v0 + (t + 1) * w / 2, S, 102); } for (const y of [1.3, 2.7]) { const r = Math.pow(1 - (y - .5) / h, 1 / 1.7); m.box(.1, .12, w * r, x, Y + y, v0 + w / 2, S, 102); } for (let i = 0; i < n; i++) { const a = P(i), c = P(i + 1); m.box(.35, .3, Math.hypot(c[0] - a[0], c[1] - a[1]) + .05, x, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2, S, 102, -Math.atan2(c[1] - a[1], c[0] - a[0])); } } }
    }, L.map(([t, u, w]) => [t, w, 1.5, u, 15.65, 5.46, 0, W, K, .44, '#8d9089']));
  }

  /* ---- Central: three boards on the parapet left of the clock tower ---- */
  {
    const b0 = bld(813, -4846, 813, -4700); if (b0) { const F = b0.D / 2 - .25, L = [['சென்னை சென்ட்ரல்', -20.8, 8.4, '#e9e6da', '#23262a'], ['चेन्नई सेंट्रल', -12.6, 5.8, '#1d1f22', '#e2b632'], ['CHENNAI CENTRAL', -6.95, 5, '#e9e6da', '#23262a']];
      own(b0.x, b0.z, b0.ry, m => { for (const [, u, w] of L) roofBoard(m, u, 15.2, F, w - .15, 1.35, .45); }, L.map(([t, u, w, bg, ink]) => [t, w - .15, 1.35, u, 16.33, F + .01, 0, bg, ink, .4])); }
  }

  /* ---- Madras High Court: the gateway on N S C Bose Road. Terracotta, two pointed openings, white columns in pairs, a raised name panel, white pots, red compound wall either side.
     Its exact place along the road is not known to us: it stands in the middle of the stretch opposite the east front ---- */
  {
    const b = { x: 2222.7, z: -5440.1, ry: 1.268 }, d = 7.25, t = Math.atan2(293, 122), nu = -Math.sin(t), nv = Math.cos(t), u = 105.2 + nu * d, v = -18.5 + nv * d, [x, z] = put3(b, u, v), ry = b.ry + Math.atan2(-nu, -nv), O = { x, z, ry };
    WALLS.unshift([x, z, 9.5, null, 'none']); CLEAR.push([x, z, 9]); { const e = put3(O, 0, 8), f = put3(O, 0, -3); SIGHT.push([...e, ...f, 8]); }
    const T = '#b9623f', T2 = '#a5553a', W = '#dcd8cc', R = '#8f3f2d', IR = '#1f2123';
    own(x, z, ry, m => {
      const S = new THREE.Shape(); S.moveTo(-7.6, 0); S.lineTo(7.6, 0); S.lineTo(7.6, 5.7); S.lineTo(-7.6, 5.7); for (const s of [-1, 1]) { const c = s * 4.35, h = new THREE.Shape(), a = 2.15; h.moveTo(c - a, .01); h.lineTo(c + a, .01); h.lineTo(c + a, 2.9); for (const [p, q] of [[.95, .3], [.8, .58], [.5, .83], [0, 1], [-.5, .83], [-.8, .58], [-.95, .3], [-1, 0]]) h.lineTo(c + a * p, 2.9 + 2.15 * q); S.holes.push(h); }
      m.add(new THREE.ExtrudeGeometry(S, { depth: .9, bevelEnabled: false }), 0, 0, -.45, T); m.box(1.7, 3.1, .08, 0, 2.5, .47, W);
      for (const s of [-1, 1]) for (const f of [-1, 1]) { /* white rim of the arch */ const a = 2.15, P = [[1, 0], [.95, .3], [.8, .58], [.5, .83], [0, 1], [-.5, .83], [-.8, .58], [-.95, .3], [-1, 0]].map(([p, q]) => [s * 4.35 + a * 1.04 * p, 2.9 + 2.24 * q]); for (let i = 0; i < 8; i++) { const p = P[i], q = P[i + 1]; m.box(Math.hypot(q[0] - p[0], q[1] - p[1]) + .04, .16, .1, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, f * .47, W, 0, 0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])); } }
      for (const c of [-7.25, -6.75, -1.85, -1.35, 1.35, 1.85, 6.75, 7.25]) { m.box(.5, .45, .5, c, .23, .72, W); m.cyl(.17, .2, 4.7, c, 2.8, .72, W, 12); m.box(.48, .22, .48, c, 5.25, .72, W); }
      m.box(15.6, .5, 1.75, 0, 5.6, .15, T2); m.box(16, .2, 2.1, 0, 5.94, .15, W);
      m.box(9.4, 2.1, 1, 0, 7.05, 0, T); m.box(9.9, .2, 1.4, 0, 8.2, 0, W); m.box(6.9, 1.3, .06, 0, 7, .52, '#8f9390');
      for (const [y, w, z1] of [[8.3, 9.2, .5], [6.04, 15.4, .9]]) for (let i = 0, n = Math.round(w / .55); i < n; i++) { const q = ((i + .5) / n - .5) * w; if (y < 7 && Math.abs(q) < 5.1) continue; m.cyl(.06, .24, .46, q, y + .23, z1, T2, 4, 0, 0, .785); }
      for (const [q, y] of [[-7.4, 6.04], [7.4, 6.04], [-4.5, 8.3], [4.5, 8.3]]) { m.box(.6, .5, .6, q, y + .25, .1, W); m.cyl(.16, .24, .2, q, y + .6, .1, W, 10); m.ball(.34, q, y + .98, .1, W, 0, 1); m.cyl(.02, .14, .4, q, y + 1.45, .1, W, 8); }
      /* iron gates: one leaf pair shut, the other folded back */ const leaf = (hx, w, a) => { m.push(hx, 0, -.1, a); for (const y of [.25, 1.3, 2.7]) m.box(w, .07, .05, w / 2, y, 0, IR, 102); for (let i = 0; i <= 9; i++) { const q = i / 9 * w, h = 2.75 + .5 * Math.sin(i / 9 * 1.57); m.box(.035, h, .035, q, h / 2 + .1, 0, IR, 102); } m.pop(); };
      leaf(2.25, 2.08, 0); leaf(6.45, 2.08, Math.PI); leaf(-6.45, 2.08, 1.45); leaf(-2.25, 2.08, Math.PI - 1.45);
      for (const s of [-1, 1]) { m.box(5.8, 2.05, .3, s * 10.45, 1.03, .3, R); m.box(5.9, .14, .44, s * 10.45, 2.1, .3, W); for (const q of [8.4, 13.2]) { m.box(.5, 2.4, .5, s * q, 1.2, .3, R); m.box(.62, .14, .62, s * q, 2.46, .3, W); } }
    }, [['சென்னை உயர் நீதிமன்றம்\nMADRAS HIGH COURT', 6.7, 1.15, 0, 7, .56, 0, '#8f9390', '#f4f1e6', .1]]);
    cBlockAt(O, 0, 0, 4.1, 1.3); for (const s of [-1, 1]) { cBlockAt(O, s * 7.05, .1, 1.1, 1.3); cBlockAt(O, s * 10.45, .3, 5.8, .4); cBlockAt(O, s * 6.35, -1.2, .2, 2); } cBlockAt(O, 4.35, -.1, 4.3, .2); cBlockAt(O, -2.35, -1.2, .2, 2);
  }

  /* ---- St George's Cathedral: the board by the drive, two short white columns with scrolled tops carrying a cream gable and a black stone with gold letters ---- */
  {
    const O = { x: -1656.55, z: -1485.5, ry: Math.atan2(-.79, .61) }, [x, z] = put3(O, 6.9, 97.2), W = '#e9e4d3', W2 = '#d5cfbb'; if (!nearRoad2DAt(x, z)) {
      own(x, z, O.ry, m => { for (const s of [-1, 1]) { m.box(.8, .4, .8, s * 1.45, .2, 0, W); m.cyl(.27, .31, 1.3, s * 1.45, 1.05, 0, W, 14); for (const e of [-1, 1]) m.cyl(.17, .17, .7, s * 1.45 + e * .28, 1.78, 0, W, 10, 0, 1.5708); m.box(.85, .1, .8, s * 1.45, 1.98, 0, W); m.box(.5, 1.55, .5, s * 1.52, 3.05, 0, W); m.cyl(.17, .17, .06, s * 1.52, 3.05, .26, W2, 12, 0, 1.5708); }
        m.box(4.1, .24, .8, 0, 2.15, 0, W); m.box(2.6, 1.55, .3, 0, 3.05, 0, '#17181a', 105); m.box(3.9, .16, .74, 0, 3.9, 0, W2); for (let i = 0; i < 13; i++) m.box(.13, .12, .14, (i - 6) * .29, 3.76, .3, W); const g = new THREE.Shape(); g.moveTo(-1.9, 0); g.lineTo(1.9, 0); g.lineTo(0, .85); m.add(new THREE.ExtrudeGeometry(g, { depth: .5, bevelEnabled: false }), 0, 3.98, -.25, W); for (const s of [-1, 1]) m.box(2.2, .14, .78, s * .98, 4.46, 0, W2, 0, 0, 0, -s * .421);
        for (let i = 0; i < 7; i++) { m.box(.11, 1, .04, (i - 3) * .32, .6, 0, '#eceae2'); m.cyl(0, .08, .2, (i - 3) * .32, 1.2, 0, '#eceae2', 4, 0, 0, .785); } m.box(2.1, .06, .06, 0, .45, -.03, '#eceae2'); m.box(2.1, .06, .06, 0, .85, -.03, '#eceae2'); },
        [['தூய ஜார்ஜ் பேராலயம்\nST. GEORGE’S\nCATHEDRAL', 2.5, 1.45, 0, 3.05, .16, 0, '#17181a', '#c9a44a', .1]]); solid(x, z, 3.9, .8, O.ry); }
  }

  /* ---- the cricket ground: its name across the back of the two stands that face the roads ---- */
  {
    const x = 1220, z = -2690, G = [[1257, -2783], [1306, -2748], [1321, -2705], [1316, -2658], [1286, -2606], [1241, -2580], [1191, -2588], [1151, -2619], [1126, -2672], [1130, -2721], [1158, -2766], [1208, -2790]].map(p => Math.atan2(p[0] - x, p[1] - z)).sort((a, b) => a - b), M = G.map((g, i) => (g + (i < 11 ? G[i + 1] : G[0] + 6.2832)) / 2);
    const o = place(x, z, 0, m => { for (const a of [1.36, -1.73]) { const q = near(M, a); m.box(17, 2.3, .14, Math.sin(q) * 111.75, 22.05, Math.cos(q) * 111.75, '#2a4d78', 105, 0, q); } });
    BN.letters(o, [1.36, -1.73].map(a => { const q = near(M, a); return ['சேப்பாக்கம் மைதானம்\nM. A. CHIDAMBARAM STADIUM', 16.6, 2.05, Math.sin(q) * 111.84, 22.05, Math.cos(q) * 111.84, q, '#2a4d78', '#f2f0e6', .4]; }).concat([...Array(60)].map((_, i) => { /* wall painters' lettering on the compound wall, and the gate numbers */
      const g = [12, 20, 40, 47].indexOf(i), a = i / 60 * 6.2832, r = 114.2 + .13; if (g >= 0) return ['வாயில் ' + (g * 3 + 1) + '\nGATE ' + (g * 3 + 1), 1.5, .72, Math.sin(a) * r + Math.cos(a) * 4.7, 1.55, Math.cos(a) * r - Math.sin(a) * 4.7, a, '#1f4f8c', '#f2f0e6', .1]; if (hash(i * 7.7) < .42 || [8, 51, 57, 58].includes(i)) return null;
      const T = [['சென்னை வெல்லும்', '#d9b33a', '#8e2320'], ['விளையாடு இந்தியா', '#d8d4c6', '#1f5a3c'], ['மரம் வளர்ப்போம்', '#2f6b48', '#efe9d6'], ['சுத்தம் சோறு போடும்', '#d8d4c6', '#9a2a24'], ['சேப்பாக்கம் கிரிக்கெட்', '#234f86', '#f0d24a']][hash(i * 5.1) * 5 | 0]; const s = hash(i * 3.9) < .5 ? -1 : 1; return [T[0], 5.2, 1.5, Math.sin(a) * r + Math.cos(a) * s * 3, 1.32, Math.cos(a) * r - Math.sin(a) * s * 3, a, T[1], T[2], .05]; }).filter(Boolean)));
  }
  function near(M, a) { const D = q => Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))); return M.reduce((s, q) => D(q) < D(s) ? q : s); }
  function cBlockAt(O, u, v, w, d) { const c = put3(O, u, v); solid(c[0], c[1], w, d, O.ry); }
  function nearRoad2DAt(x, z) { const q = nearRoad(x, z, 0, 5, 1); return q && q.out < .4; }
}
