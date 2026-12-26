/* Besant Nagar: homes. See bn-kit.js for how to add a part.
   The ordinary buildings of the neighbourhood are sorted into kinds (besant/out/homes/TYPES.md), and each kind decides its floors, paints, windows,
   balconies, compound wall, gate and what stands between wall and road. world.js asks BNH at a few marked places; outside the Besant Nagar box
   BNH.pick answers null and the rest of the city is drawn as before.
   Kind of a building: 1. the map helper's list if it is there (BNH.feed below says which shapes are read), 2. else a guess from size, shape and place. */
const BNH = (() => {
  const P = (...a) => a.map(lin), BOX = [-700, 650, 3900, 5450];
  const CREAMS = P('#ece3c6', '#e6d6a8', '#dcc48e', '#efe9d8', '#d8b888', '#e9d9b6', '#e3c0a8', '#c9d4b8'), PASTEL = P('#efe6cf', '#f0d2b8', '#e2b8a4', '#cfdcc0', '#f3efe4', '#e6bf86', '#c9d9e0', '#d99a78', '#e8d48a', '#b9cdb0', '#e9c7c0'),
    WHITES = P('#f2f1ec', '#e4e2dc', '#cfcbc2', '#bdb7aa', '#f6f4ee'), FLATS = P('#f0eee8', '#e9dcc4', '#ecc9a4', '#cfdad6', '#e6e2d8', '#dfb98c', '#d9c3b4', '#c6d3c0', '#f4f1e6', '#d8a888'),
    FADED = P('#e4d7b4', '#d9c7a2', '#e2c4a8', '#cfc5ae', '#d8ccb0'), QTR = P('#e6d59a', '#e9dcc0', '#d9c9a8'), ROWS = P('#e3c48e', '#d8b5a0', '#e8dcc0', '#b7cbb4', '#dba9a0', '#e9cf9a'),
    HUT = P('#5fa3c4', '#7fc0a0', '#e6c14e', '#e59a8a', '#b9a0d0', '#efe9d6', '#4f8fb0', '#d98f4a', '#8fc46a'), SHEDC = P('#b5b0a2', '#c9c1ae', '#a9a294'),
    MAROON = P('#8a3b2c', '#7a3326', '#9a4a34'), STONE = P('#8f8a80', '#a39c8e', '#6f6b64'), PALE = P('#f1ecdd', '#e4e0d6'), GREY = P('#b9b6ae', '#8f9296', '#d9d6cd'), DEEP = P('#8a3b2c', '#5f6d58', '#a8683c', '#5d6f78', '#f1ecdd', '#f1ecdd');
  const WOODC = P('#6b4a2e', '#3a3a3c', '#8a6a44', '#2a2c2e', '#5a3a24');
  /* lo..hi floors, up / g: pictures for upper and ground bays (as in ZONES), pal: paints, tr: trim paints, bal: balcony kinds,
     wallP: chance of a compound wall, wh: wall height from..to, ws: wall styles to pick from (0 solid, 1 low wall with grille, 2 panelled),
     wc: wall paint ('own' = the house paint), wt: coping paints, gk: gate leaves, gw: gate width, shut: chance the gate is closed, kol: chance of a kolam at the gate,
     crp: chance per wall bay of bougainvillea over the wall, plate: chance of a name plate, ramp: ground kind of the ramp at the gate (0 none), shed: chance of a car shed over a car in the yard,
     booth: chance of a watchman's cabin, plan: ground of the plot (front kinds, back kinds, depth) */
  const T = {
    bung: { wear: [.3, .7], lo: 1, hi: 2, up: [1, 3, 1, 5, 7, 30], g: [22, 21, 22, 1], pal: CREAMS, tr: MAROON.concat(PALE), bal: [7, 5], wallP: 1, wh: [1.3, 1.5], ws: [1, 1, 2, 0], wc: 'own', wt: MAROON, gk: ['bnlB', 'leaf', 'bnlB', 'bnlS'], gw: 2.8, shut: .55, kol: .8, crp: .3, plate: .9, ramp: -8, shed: .6, booth: 0, plan: [[3, 1, 3, 4], [3, 4], 12] },
    house2: { wear: [.08, .4], tr: PALE.concat(DEEP), lo: 2, hi: 3, up: [5, 7, 2, 6, 1], g: [21, 22, 34, 22], pal: PASTEL, bal: [5, 7, 6], wallP: 1, wh: [1.5, 1.7], ws: [2, 0, 2, 1], wc: 'own', wt: PALE.concat(MAROON), gk: ['bnlS', 'leaf', 'bnlS'], gw: 3, shut: .6, kol: .6, crp: .22, plate: .85, ramp: -2, shed: .35, booth: 0, plan: [[1, 2, 10, 3], [1, 3], 12] },
    modern: { wear: [0, .1], lo: 2, hi: 3, up: [33, 31, 39, 33], g: [21, 34, 31], pal: WHITES, tr: STONE, bal: [7], wallP: 1, wh: [1.9, 2.15], ws: [0, 0, 2], wc: P('#e9e7e0', '#8f8a80', '#d6d2c8', '#a39c8e'), wt: STONE, gk: ['bnlW', 'bnlW', 'bnlS'], gw: 3.4, shut: .85, kol: .25, crp: .18, plate: 1, ramp: -1, shed: 0, booth: 0, lamp: 1, plan: [[10, 2, 3], [3, 10], 12] },
    stilt: { wear: [.03, .25], tr: PALE.concat(GREY), lo: 4, hi: 5, up: [33, 33, 5, 7, 2], g: [34], pal: FLATS, bal: [7, 5], wallP: 1, wh: [1.6, 1.8], ws: [2, 0], wc: 'own', wt: PALE, gk: ['bnlS', 'bnlS', 'bnlW'], gw: 3.8, shut: .4, kol: .3, crp: .12, plate: 1, ramp: -8, shed: 0, booth: .7, lamp: 1, plan: [[2, 5, 2], [2, 1], 14] },
    oldflat: { wear: [.4, .75], lo: 3, hi: 4, up: [7, 1], g: [1, 22], pal: FADED, tr: PALE, bal: [7], wallP: .85, wh: [1.2, 1.4], ws: [0, 1, 0], wc: P('#d9cfb6', '#cfc5ae', '#c9c1ae'), wt: P('#b9b2a4', '#8a8378'), gk: ['bnlB', 'bnlB', 'leaf'], gw: 3.2, shut: .2, kol: .35, crp: .15, plate: .6, ramp: -8, shed: .2, booth: .15, stair: 1, plan: [[4, 1, 3], [4, 3], 14] },
    quarters: { wear: [.4, .7], lo: 3, hi: 4, up: [7], g: [1], pal: QTR, tr: PALE, bal: [7], wallP: .8, wh: [1.25, 1.3], ws: [1], wc: P('#e2d6ae'), wt: P('#b9b2a4'), gk: ['bnlB'], gw: 3.2, shut: .15, kol: .15, crp: .06, plate: .3, ramp: -8, shed: 0, booth: .1, stair: 1, colony: 1, plan: [[4, 3], [4, 3], 16] },
    row: { wear: [.2, .6], tr: PALE.concat(DEEP), lo: 2, hi: 3, up: [5, 6, 8, 1, 2], g: [22, 21], pal: ROWS, bal: [5, 6, 8], wallP: .75, wh: [1.15, 1.35], ws: [1, 0], wc: 'own', wt: MAROON.concat(PALE), gk: ['leaf', 'bnlB', 'bnlS'], gw: 2.4, shut: .5, kol: .75, crp: .2, plate: .5, ramp: -8, shed: 0, booth: 0, plan: [[1, 10, 1], [1, 4], 8] },
    kuppam: { wear: [.2, .6], tr: PALE, lo: 1, hi: 2, up: [1, 30, 0, 3], g: [22, 22, 1], pal: HUT, bal: [5], wallP: 0, wh: [1, 1.1], ws: [0], wc: 'own', wt: PALE, gk: ['bnlB'], gw: 2.2, shut: 0, kol: .7, crp: 0, plate: 0, ramp: 0, shed: 0, booth: 0, lane: 1, plan: [[4, 0, 4], [0, 4], 6] },
    out: { wear: [.5, .85], tr: GREY, lo: 1, hi: 1, up: [0, 1], g: [1, 21, 0], pal: SHEDC, bal: [7], wallP: 0, wh: [1.2, 1.3], ws: [0], wc: 'own', wt: PALE, gk: ['bnlB'], gw: 2.4, shut: 0, kol: 0, crp: 0, plate: 0, ramp: 0, shed: 0, booth: 0, plan: [[1, 4], [4], 5] },
  };
  for (const k in T) {
    const t = T[k]; t.t = k;
    t.paint = t.colony ? (h, x, z) => t.pal[hash(Math.round(x / 110) * 7.3 + Math.round(z / 110) * 3.1) * t.pal.length | 0] : h => t.pal[h * t.pal.length | 0];
    t.plan = (p => (r, q) => [p[0][r * p[0].length | 0], p[1][q * p[1].length | 0], p[2]])(t.plan);
  }
  /* a block of walk-up flats: every third bay is the staircase, a door below a tall lattice; balconies and windows repeat between them */
  T.oldflat.cell = T.quarters.cell = (q, n, front, g, u, alt, bal) => { if (!front || n < 3) return [g, u === 9 ? 1 : u, alt]; const k = q % 3; return k === 1 ? [22, 9, 9] : k ? [1, 1, 1] : [1, bal, bal]; };
  /* flats on stilts: the whole street face of the ground floor is open car park */
  T.stilt.cell = (q, n, front, g, u, alt, bal, fl) => front && fl > 2 ? [34, u, alt] : [g === 34 ? 1 : g, u, alt];
  /* the map's own kinds (CITY.besant.types) to ours. 0: not a home, leave it as the city draws it */
  const fromMap = (n, f, x, z, area, R, s) => {
    const r = hash(s * 71.3), sea = x > 120;
    if (n === 'house') return f <= 1 ? area < 40 ? 'row' : 'bung' : area < 60 ? 'row' : f === 2 ? r < (sea ? .25 : .38) ? 'bung' : r < (sea ? .68 : .86) ? 'house2' : 'modern' : r < .65 ? 'house2' : 'modern';
    if (n === 'apartment') return f >= 4 ? r < .85 ? 'stilt' : 'oldflat' : f === 3 ? isSlab(span(R), area) ? 'oldflat' : r < .55 ? 'stilt' : 'oldflat' : 'house2';
    if (n === 'quarters_cpwd' || n === 'quarters_rbi') return 'quarters'; if (n === 'hut' || n === 'kuppam_house') return 'kuppam'; if (n === 'shed' || n === 'stall') return 'out'; return 0;
  };
  /* names another list may use for the same kinds */
  const ALIAS = { bungalow: 'bung', house: 'bung', detached: 'bung', independent: 'bung', villa: 'modern', glass: 'modern', new: 'modern', house3: 'house2', duplex: 'house2', apartments: 'stilt', apartment: 'stilt', flats: 'stilt', stiltflats: 'stilt', tnhb: 'oldflat', walkup: 'oldflat', oldflats: 'oldflat', quarter: 'quarters', cpwd: 'quarters', rbi: 'quarters', rowhouse: 'row', terrace: 'row', hut: 'kuppam', kuppamhouse: 'kuppam', shed: 'out', garage: 'out', outhouse: 'out' };
  /* the map helper's list, filed in 8 m squares. Read as: BESANT.buildings | BESANT.b | BN_BUILDINGS, each entry {x, z, type|t|kind, floors|fl|levels} or [x, z, type, floors] */
  let FED = null;
  const feed = () => {
    FED = new Map(); const W = typeof window === 'object' ? window : {}, B = typeof BESANT === 'object' && BESANT ? BESANT : W.BESANT || {}, L = B.buildings || B.b || B.homes || W.BN_BUILDINGS || [];
    for (const e of Array.isArray(L) ? L : Object.values(L)) { if (!e) continue; const a = Array.isArray(e), x = a ? e[0] : e.x !== undefined ? e.x : e.c && e.c[0], z = a ? e[1] : e.z !== undefined ? e.z : e.c && e.c[1]; let t = a ? e[2] : e.type || e.t || e.kind; const f = a ? e[3] : e.floors || e.fl || e.levels; if (typeof x !== 'number' || typeof z !== 'number') continue; t = typeof t === 'string' ? t.toLowerCase().replace(/[^a-z0-9]/g, '') : ''; t = T[t] ? t : ALIAS[t] || ''; const k = Math.floor(x / 8) * 8192 + Math.floor(z / 8), o = [x, z, t, f > 0 && f < 30 ? Math.round(f) : 0], q = FED.get(k); q ? q.push(o) : FED.set(k, [o]); }
  };
  const fed = (x, z) => { if (!FED) feed(); if (!FED.size) return null; let best = null, bd = 36; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of FED.get((i + a) * 8192 + j + b) || []) { const d = (o[0] - x) ** 2 + (o[1] - z) ** 2; if (d < bd) { bd = d; best = o; } } return best; };
  /* length and width of an outline, measured along its longest side */
  const span = R => { let bl = 0, ux = 1, uy = 0; const m = R.length; for (let i = 0; i < m; i++) { const p = R[i], q = R[(i + 1) % m], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > bl) { bl = l; ux = (q[0] - p[0]) / l; uy = (q[1] - p[1]) / l; } } let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of R) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); } return [a1 - a0, b1 - b0 || 1]; };
  const isSlab = (o, area) => o[0] / o[1] > 2.2 && area > 180 && o[1] > 6 && o[1] < 16;
  /* long blocks of the whole neighbourhood, found once: three alike close together are a colony of quarters */
  let SLABS = null;
  const slabs = () => { SLABS = []; if (typeof CITY !== 'object') return; for (const key in CITY.b) for (const r of CITY.b[key]) { let x = r[3], y = r[4], cx = 0, cy = 0, a = 0; const R = [[x / 10, y / 10]]; for (let i = 5; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; R.push([x / 10, y / 10]); } const m = R.length; for (let i = 0; i < m; i++) { const p = R[i], q = R[(i + 1) % m]; cx += p[0] / m; cy += p[1] / m; a += p[0] * q[1] - q[0] * p[1]; } if (cx < BOX[0] - 80 || cx > BOX[1] + 80 || -cy < BOX[2] - 80 || -cy > BOX[3] + 80) continue; const o = span(R); if (isSlab(o, Math.abs(a / 2))) SLABS.push([cx, -cy, o[0]]); } };
  const colony = (x, z, len) => { if (!SLABS) slabs(); let n = 0; for (const s of SLABS) if (Math.abs(s[0] - x) < 75 && Math.abs(s[1] - z) < 75 && Math.abs(s[2] - len) < len * .16) n++; return n >= 3; };
  const guess = (x, z, area, R, s) => {
    const o = span(R), r = hash(s * 71.3), sea = x > 120, fish = x > 150 && z > 4550 && z < 5150 || x > 430 && z < 4050;
    if (fish && area < 90) return 'kuppam'; if (area < 22) return 'out'; if (area < 45) return 'row';
    if (isSlab(o, area)) return colony(x, z, o[0]) ? 'quarters' : 'oldflat';
    if (area > 330) return r < .72 ? 'stilt' : 'oldflat';
    if (area > 150) return sea && r < .4 ? 'modern' : r < (area > 220 ? .38 : .12) ? 'stilt' : r < .52 ? 'modern' : r < .8 ? 'house2' : 'bung';
    return r < .4 ? 'bung' : r < .75 ? 'house2' : r < .87 && sea ? 'modern' : 'row';
  };
  /* ---------- pieces that repeat: one draw each ---------- */
  const LW = 1.42;
  /* old gate leaf: sheet foot, upright bars with spear tips, a row of rings. Hangs from x = 0 like the city's own leaf */
  const gateB = m => { const c = '#ffffff', L = LW; for (const x of [.025, L - .025]) m.box(.05, 1.5, .05, x, .8, 0, c); for (const y of [.08, .55, .72, 1.52]) m.box(L - .05, .04, .04, L / 2, y, 0, c); m.box(L - .1, .45, .012, L / 2, .32, 0, '#bdbdbd'); for (let i = 1; i < 10; i++) { const x = i * L / 10; m.box(.018, .82, .018, x, 1.12, 0, c); m.cyl(0, .021, .08, x, 1.59, 0, c, 4); } for (let i = 0; i < 5; i++) m.cyl(.07, .07, .014, (i + .5) * L / 5, .635, 0, c, 8, 0, 1.5708); };
  /* sheet gate: pressed steel to shoulder height with ribs and a diamond, short bars above */
  const gateS = m => { const c = '#ffffff', L = LW; for (const x of [.03, L - .03]) m.box(.06, 1.56, .05, x, .8, 0, c); for (const y of [.06, 1.16, 1.55]) m.box(L - .06, .05, .045, L / 2, y, 0, c); m.box(L - .1, 1.1, .014, L / 2, .61, 0, '#cfcfcf'); for (const x of [.36, .71, 1.06]) m.box(.035, 1.08, .03, x, .61, 0, c); m.box(.3, .3, .024, L / 2, .62, 0, c, 0, 0, 0, .785); for (let i = 1; i < 9; i++) m.box(.02, .36, .02, i * L / 9, 1.36, 0, c); m.box(.05, .16, .09, L - .1, 1, 0, '#8a8a86'); };
  /* new gate: level boards on a steel frame, shut tight */
  const gateW = m => { const L = LW; for (const x of [.03, L - .03]) m.box(.06, 1.6, .06, x, .82, 0, '#9a9a9a'); for (let i = 0; i < 12; i++) m.box(L - .1, .105, .028, L / 2, .13 + i * .13, 0, i % 2 ? '#ffffff' : '#ececec'); m.box(.04, 1.5, .02, L / 2, .82, -.02, '#9a9a9a'); m.box(.035, .3, .05, L - .1, 1, .03, '#d8d8d8'); };
  const gateFar = m => { const L = LW; for (const x of [.03, L - .03]) m.box(.06, 1.56, .05, x, .8, 0, '#ffffff'); m.box(L - .1, 1.45, .02, L / 2, .8, 0, '#d8d8d8'); };
  /* name plates for a gate post. No names on them: only bars where the letters go */
  const plate1 = m => { m.box(.46, .28, .03, 0, 0, .015, '#17171a'); m.box(.09, .09, .012, -.15, .06, .034, '#e9e6dc'); m.box(.2, .035, .01, .07, .07, .034, '#c9a24a'); m.box(.34, .03, .01, 0, -.02, .034, '#c9a24a'); m.box(.24, .025, .01, -.05, -.08, .034, '#c9a24a'); };
  const plate2 = m => { m.box(.4, .24, .025, 0, .02, .012, '#e9e6dc'); m.box(.3, .034, .01, 0, .07, .028, '#25282c'); m.box(.22, .028, .01, -.04, .01, .028, '#25282c'); m.box(.1, .1, .012, .13, -.045, .028, '#1f4f8a'); m.box(.24, .3, .11, 0, -.34, .055, '#a3261f'); m.box(.16, .02, .012, 0, -.25, .112, '#1c1c1c'); };
  /* bougainvillea coming over a wall: y = 0 is the top of the wall, z runs out to the street */
  const creeper = (m, n, big) => { for (let i = 0; i < n; i++) { const a = hash(i * 1.71 + 3), b = hash(i * 3.13 + 1), t = hash(i * 5.7 + 2), hang = b < .58, x = (a - .5) * 2.1 * (1 - .25 * t * hang), y = hang ? -.04 - t * t * .78 : .03 + t * .42 * (1 - Math.abs(a - .5) * 1.2), z = hang ? .1 + .14 * hash(i * 7.7) + t * .06 : (hash(i * 9.1) - .62) * .5, s = .08 * big * (.7 + b * .6), w = i * 2.4, u = [Math.cos(w), .2 + b * .5, Math.sin(w)], v = [-Math.sin(w) * .55, .4 * (a - .5), Math.cos(w) * .55], Q = (e, f) => [x + (u[0] * e + v[0] * f) * s, y + (u[1] * e + v[1] * f) * s, z + (u[2] * e + v[2] * f) * s];
    const A = Q(-1, 0), B = Q(0, .9), C = Q(1.2, 0), D = Q(0, -.9), fl = i % 3 === 0 && (hang ? t < .75 : t > .3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, C, A, C, D, A, C, B, A, D, C].flat(), 3)); m.add(g, 0, 0, 0, fl ? ['#c2317a', '#d4498f', '#a8265f'][i % 3] : ['#3d6b2a', '#4f8233', '#2f5a26', '#5d8a35'][i % 4]); } };
  /* watchman's cabin by the gate of a block of flats, with his chair */
  const booth = m => { m.box(1.35, .1, 1.35, 0, .05, 0, '#8d877b'); m.box(1.2, 2, 1.2, 0, 1.1, 0, '#e6dfca'); m.box(.72, .62, .02, 0, 1.45, .605, '#27323c'); m.box(.8, .05, .08, 0, 1.12, .62, '#cfc8b4'); m.box(.02, 1.75, .62, .605, .98, 0, '#3a6f9a'); m.box(1.6, .07, 1.7, 0, 2.16, .08, '#5a6f86', 0, .07); m.box(.4, .035, .38, 1.05, .42, .1, '#b8372e'); m.box(.4, .4, .03, 1.05, .64, -.09, '#b8372e', 0, -.14); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.04, .42, .04, 1.05 + s * .17, .21, .1 + t * .16, '#b8372e'); };
  /* car shed in a front yard: pipe posts and a curved sheet roof. The car stands lengthways along z */
  const shed = m => { for (const s of [-1, 1]) for (const z of [-2.1, 0, 2.1]) m.cyl(.035, .035, s < 0 ? 2.35 : 2.15, s * 1.3, s < 0 ? 1.175 : 1.075, z, '#c9c9c4', 6); for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, x0 = -1.45 + t0 * 2.9, x1 = -1.45 + t1 * 2.9, f = t => 2.38 - .24 * t + .16 * Math.sin(t * 3.1416), y0 = f(t0), y1 = f(t1); m.box(Math.hypot(x1 - x0, y1 - y0) + .01, .03, 4.7, (x0 + x1) / 2, (y0 + y1) / 2, 0, i % 2 ? '#7f9db4' : '#8aa8be', 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)); } for (const z of [-2.1, 0, 2.1]) m.box(2.7, .04, .04, 0, 2.3, z, '#c9c9c4', 0, 0, 0, -.08); };
  if (BN.preview) {
    for (const [n, f] of [['gateB', gateB], ['gateS', gateS], ['gateW', gateW], ['plate1', plate1], ['plate2', plate2], ['booth', booth], ['shed', shed], ['creeper', m => creeper(m, 150, 1)], ['creeperFar', m => creeper(m, 34, 2.3)], ['gateFar', gateFar]]) BN.part(n, { x: 0, z: 0, make: f });
    /* one house front as the game puts it together, for checking sizes: wall bays, posts, gate, plate, creeper, ramp */
    BN.part('strip', { x: 0, z: 0, make(m) { const wc = '#e6d6a8', tc = '#8a3b2c', wh = 1.45; m.box(9, 6.4, .3, 0, 3.2, -4.5, '#ece3c6'); for (const [a0, a1] of [[-4.5, -1.77], [1.77, 4.5]]) { m.box(a1 - a0, wh, .14, (a0 + a1) / 2, wh / 2, -.1, wc); m.box(a1 - a0, .07, .28, (a0 + a1) / 2, wh + .035, -.1, tc); m.box(a1 - a0, .3, .2, (a0 + a1) / 2, .15, -.09, tc); } for (const s of [-1, 1]) { m.box(.4, wh + .4, .4, s * 1.57, (wh + .4) / 2, -.11, wc); m.box(.56, .09, .56, s * 1.57, wh + .445, -.11, tc); m.push(s * 1.4, .03, -.12, s < 0 ? -.5 : Math.PI + .5, 1); (s < 0 ? gateB : gateS)(m); m.pop(); } m.push(1.57, 1.2, .1); plate1(m); m.pop(); m.push(-3.2, wh, -.03); creeper(m, 150, 1); m.pop(); m.box(2.8, .02, 1.5, 0, .05, .8, '#a9a59a', 0, .06); m.push(3, 0, -2.6); shed(m); m.pop(); } });
  } else {
    const def = (n, f, col, sh, r, cap) => Scatter.def(n, [[mkGeo(f), propMat, sh]], 0, near1(r), cap, col ? { col, low: 1 } : { low: 1 });
    def('bnlB', gateB, GATEC, true, .075, 60); def('bnlS', gateS, GATEC, true, .075, 60); def('bnlW', gateW, WOODC, true, .075, 40);
    Scatter.def('bnlB2', [[CLUT.leaf2, propMat, false]], near1(.075), near1(.4), 160, { src: 'bnlB', col: GATEC, low: 1 }); const far = mkGeo(gateFar);
    Scatter.def('bnlS2', [[far, propMat, false]], near1(.075), near1(.4), 160, { src: 'bnlS', col: GATEC, low: 1 }); Scatter.def('bnlW2', [[far, propMat, false]], near1(.075), near1(.4), 120, { src: 'bnlW', col: WOODC, low: 1 });
    def('bnplate', plate1, null, false, .06, 40); def('bnplate2', plate2, null, false, .06, 40); def('bnbooth', booth, null, true, .2, 24); def('bnshed', shed, null, true, .25, 40);
    const CR = ['#d62f86', '#e0529c', '#c2266f']; Scatter.def('bncrp', [[creeperGeo(80, 1, CR, 2.2, .8, 3), sprigMat, true]], 0, near1(.08), 30, { low: 1 }); Scatter.def('bncrp2', [[creeperGeo(26, 1.45, CR, 2.2, .8, 3), sprigMat, false]], near1(.08), near1(.22), 140, { src: 'bncrp', low: 1 });
  }
  return {
    T, guess,
    /* the kind of one mapped building, or null when it is not Besant Nagar's to decide. Kept on the building */
    pick(b, x, z, area, R, s) {
      if (b.bt !== undefined) return b.bt; const M = typeof CITY === 'object' && CITY.besant, X = M && M.box || [BOX[0], BOX[2], BOX[1], BOX[3]]; if (x < X[0] || x > X[2] || z < X[1] || z > X[3] || b.fill) return b.bt = null;
      const L = M && M.binfo && b.bk && M.binfo[b.bk], v = L && b.bi !== undefined ? L[b.bi] : -1;
      if (v >= 0) { const k = fromMap(M.types[Math.floor(v / 100)], v % 100, x, z, area, R, s); if (v % 100 > 0 && k) b.bf = v % 100; return b.bt = k ? T[k] : null; }
      const f = fed(x, z); if (f && f[3]) b.bf = f[3]; return b.bt = T[f && f[2] || guess(x, z, area, R, s)] || null;
    },
    floors(t, r) { return Math.round(lerp(t.lo - .4, t.hi + .4, r)); },
    /* the wall shader ages a wall by its building's number: give a number that is as worn as this kind should be */
    seed(s, t) { return (Math.min(16, Math.floor(s * 17.3)) + Math.pow(lerp(t.wear[0], t.wear[1], hash(s * 43.7)), .6)) / 17.3; },
    trim(t, c, h) { return t.tr ? t.tr[h * t.tr.length | 0] : c.clone().multiplyScalar(1.1); },
    /* the look of this property's compound wall and gate */
    wall(t, H, c, trim) { const ws = t.ws[H(41) * t.ws.length | 0], gk = t.gk[H(22) * t.gk.length | 0]; return { st: ws, wh: lerp(t.wh[0], t.wh[1], H(51)), wc: t.wc === 'own' ? H(23) < .7 ? c : PALE[0] : t.wc[H(23) * t.wc.length | 0], tc: t.wt[H(27) * t.wt.length | 0], gc: H(32) * 8 | 0, lamp: t.lamp ? true : H(34) < .35, gk, shut: gk === 'bnlW' ? 1 : t.shut }; },
    /* what goes with a wall and gate: name plate on a post, ramp from the gate to the road, bougainvillea over the wall, a watchman's cabin */
    strip(c) {
      const { Q, W, L, d, gp, gw, Y, H, V } = c, yw = Math.atan2(W.nx, W.nz), G = c.gates, g = G && G[G.length - 1], p0 = V(gp, d), made = c.gk && g && Math.abs(g[0] - p0[0]) + Math.abs(g[1] - p0[1]) < .01;
      if (made) {
        if (H(61) < Q.plate) { const s = H(62) < .5 ? -1 : 1, p = V(gp + s * (gw / 2 + .17), d + .095); c.put(H(63) < (Q.t === 'modern' || Q.t === 'stilt' ? .8 : .35) ? 'bnplate' : 'bnplate2', p[0], Math.min(1.3, Y.wh - .25), p[1], yw); }
        const reach = Math.min(c.edge - d + .1, c.big ? 1.2 : 1.9);
        if (Q.ramp && reach > .4) { const A = V(gp - gw / 2, d - .05), B = V(gp + gw / 2, d - .05), C = V(gp + gw / 2 + .12, d + reach), D = V(gp - gw / 2 - .12, d + reach), ya = groundH(p0[0], p0[1]) + .1, e = V(gp, d + reach), yb = groundH(e[0], e[1]) + .014; c.up4([[A[0], ya, A[1]], [B[0], ya, B[1]], [C[0], yb, C[1]], [D[0], yb, D[1]]], [[0, 0], [gw, 0], [gw, reach], [0, reach]], Q.ramp); }
        if (H(64) < Q.booth && d > 3.2) { const s = gp < L / 2 ? 1 : -1, p = V(gp + s * (gw / 2 + 1.25), d - 1.15); if (p && c.free(p[0], p[1], .9) && !inCols(c.cols, p[0], p[1]) && [-.7, .7].every(a => [-.7, .7].every(e => { const t = V(gp + s * (gw / 2 + 1.25) + a, d - 1.15 + e); return !inCols(c.cols, t[0], t[1]); }))) { c.put('bnbooth', p[0], 0, p[1], yw + (s > 0 ? -1.5708 : 1.5708)); solid2(c.cols, p[0], p[1], 1.3, 1.3, yw); } }
      }
      if (Q.crp) for (let q = 0, n = Math.min(5, L / 2.6 | 0); q < n; q++) { const a = L * (q + .5) / n; if (H(70 + q) > Q.crp || Math.abs(a - gp) < gw / 2 + 1.5) continue; const p = V(a, d - .03); if (c.cwNear(p[0], p[1])) c.put('bncrp', p[0], Y.wh + (Y.st === 1 ? .08 : .05), p[1], yw, .8 + H(75 + q) * .45, .85 + H(80 + q) * .4); }
    },
    /* a fishing village lane: water pots and a drum by the door, plastic chairs */
    lane(c) {
      const { W, L, H } = c, yw = Math.atan2(W.nx, W.nz), at = (a, d) => [W.mx + W.ux * a + W.nx * d, W.mz + W.uz * a + W.nz * d], ok = p => c.free(p[0], p[1], .6) && !onRoad(p[0], p[1], null, .3) && !inCols(c.cols, p[0], p[1]); if (c.gap < 1.1 || L < 2.4) return;
      if (H(61) < .6) { const p = at(L * (.2 + .6 * H(62)), .5); if (ok(p)) c.lay('pots', p[0], groundH(p[0], p[1]), p[1], yw + H(63) * 3); } if (H(64) < .3 && L > 4) { const p = at(L * (.2 + .6 * H(65)), .6); if (ok(p)) c.lay('chairs', p[0], groundH(p[0], p[1]), p[1], yw); }
    }
  };
})();
