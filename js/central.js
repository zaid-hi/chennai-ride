/* The ground around Chennai Central: station forecourt, the square over the metro, the hospital yard and a small pay and park.
   Three frames, each x, z, turn, in game metres. u runs along the road (to the east), v away from the station's middle line or from the road (to the south).
   Everything is placed in u, v of its frame. Lanes stay free: the list LANE is there for checking. */
const CENTRAL = (() => {
  const S = { x: 810.462, z: -4848.806, ry: .16399 }, MT = { x: 650.6, z: -4771.4, ry: .079 }, H = { x: 812.7, z: -4770.8, ry: .1438 }, PI = Math.PI, H90 = PI / 2;
  const LIVE = typeof XI !== 'undefined' && typeof KIT !== 'undefined', W = (F, u, v) => KIT.put3(F, u, v), own = [], softs = [], F2 = [];
  const LANE = [[S, -46.5, -34.5, 24, 56], [S, -46.5, 58, 16.6, 22.6], [S, -46.5, 45, 30.8, 36.6], [S, 38.6, 52, 45, 59], [S, 36.5, 40, 16.6, 36.6], [H, -2, 72, 20, 25.5], [MT, 73, 78, 22, 36]];
  if (!LIVE) return { LANE, own };

  /* ---------- placing ---------- */
  /* t: one of the game's repeating things. a: turn in the frame, 0 looks to the south */
  const put = (F, t, u, v, a = 0, w = 1, h = w, c = 0, y = 0) => { const p = W(F, u, v), k = ckey(p[0], p[1]); (XI[k] = XI[k] || []).push([t, p[0], y, p[1], F.ry + a, w, h, c]); own.push([t, F, u, v, a]); return p; };
  /* a solid block, w along u, d along v, h high (so the camera can look over it) */
  const block = (F, u, v, w, d, h = 1, a = 0) => { const p = W(F, u, v); solid(p[0], p[1], w, d, F.ry + a); const L = SOLID[ckey(p[0], p[1])], b = L[L.length - 1]; b.h = h; own.push(['#', F, u, v, a, w, d]); return b; };
  /* a parked or stacked thing that gives way when hit, like the ones along the streets */
  const loose = (F, t, k, u, v, a, w, d, s = 1, c = 0) => { const p = put(F, t, u, v, a, s, s, c); own.push(['~', F, u, v, a, w, d]); softs.push([ckey(p[0], p[1]), t, k, p[0], p[1], w, d, F.ry + a]); };
  /* their solids join a block when it is finished, so they are not taken for house walls while it is built. Fresh ones each time: what was knocked over stands again */
  { const set0 = colliders.set; colliders.set = function (key, cols) { const g = softs.filter(q => q[0] === key); if (g.length) for (const [, t, k, x, z, w, d, a] of g) soft(cols, x, z, w, d, a, { k, get it() { return chunks.get(key).userData.items[t]; }, get i() { const L = this.it; for (let i = 0; i < L.length; i += 7) if (L[i] === x && L[i + 2] === z) return i; return 0; } }); return set0.call(this, key, cols); }; }
  const auto = (F, u, v, a) => { put(F, 'pauto', u, v, a); block(F, u, v, 1.4, 2.7, 1.8, a); }, car = (F, u, v, a, c) => { put(F, 'pcar', u, v, a, 1, 1, c); block(F, u, v, 1.75, 3.9, 1.5, a); };
  const bikes = (F, u0, n, v, a, sd) => { for (let i = 0; i < n; i++) { const r = hash(sd + i * 3.7); if (r < .13) continue; loose(F, ['pbike', 'pscoot', 'pbike', 'pmoped', 'pscoot'][r * 50 % 5 | 0], 'bike', u0 + i * .82, v + (r - .5) * .22, a + (r - .5) * .16 + (r > .9 ? PI : 0), .55, 1.7, 1, r * 1e3 | 0); } };
  const lamp = (F, t, u, v, a = 0) => { const p = put(F, t, u, v, a), k = ckey(p[0], p[1]); block(F, u, v, .34, .34, 8); if (t !== 'lantern') XI[k].push(['pool', p[0], 0, p[1], 0, 1, 1, 0]); };
  const tree = (F, t, u, v, s, h = s) => { put(F, t, u, v, u * 7 + v, s, h); block(F, u, v, .7, .7, 6); };
  const hedge = (F, u0, u1, v, a = 0, seed = 1) => { const n = Math.max(1, Math.round(Math.abs(u1 - u0) / 1.8)); for (let i = 0; i < n; i++) put(F, ['ixo', 'crt', 'hdg'][seed % 3], lerp(u0, u1, (i + .5) / n), v, a, Math.min(1.1, Math.abs(u1 - u0) / n / 1.75), .85 + hash(seed + i) * .3, 0, .01); };
  const folk = (F, u, v, k, a, h, y = 0) => { const n = F2.length; for (let j = 0; j < k; j++) { const t = a + j * 6.283 / Math.max(k, 2), R = k > 1 ? .52 : 0, p = W(F, u + Math.sin(t) * R, v + Math.cos(t) * R); F2.push({ who: 2000 + n * 7 + j * 3, x: p[0], z: p[1], y, yaw: F.ry + (k > 1 ? t + PI + (hash(n + j * 3.3) - .5) * .5 : a), tw: n * .37 % 1 + j / 9, st: k > 1 ? 'talk' : hash(n * 3.7) < .4 ? 'phone' : 'wait', h: Math.min(.98, h + j * .04) }); } };

  /* ---------- drawing ---------- */
  const LO = tier === 'Low' /* the smallest things are left out there */, ASPH = '#4b4a4a', WH = '#d6d2c6', ST = '#a9adb0', YE = '#d9a514', BK = '#26272a', CC = '#b3ada0';
  /* a flat sheet on the ground from u0, v0 to u1, v1 */
  const _c = {}, sheet = (m, u0, u1, v0, v1, col, y = .03) => { const k = _c[col] || (_c[col] = lin(col)), e = m.m.elements; for (const [x, z] of [[u0, v1], [u1, v1], [u1, v0], [u0, v1], [u1, v0], [u0, v0]]) { m.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); m.c.push(k.r, k.g, k.b); m.g.push(0); } };
  /* kerb stones in a line, black and white by turns */
  const kerb = (m, u0, v0, u1, v1, c = ['#cfcabd', '#33343a']) => { const l = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(l / 1.5)), a = Math.atan2(-(v1 - v0), u1 - u0); for (let i = 0; i < n; i++) { const t = (i + .5) / n; m.box(l / n - .015, .13, .2, lerp(u0, u1, t), .065, lerp(v0, v1, t), c[i % 2], 0, 0, a); } };
  const island = (m, u0, u1, v0, v1, c) => { kerb(m, u0 - .1, v0, u1 + .1, v0, c); kerb(m, u0 - .1, v1, u1 + .1, v1, c); kerb(m, u0, v0 + .1, u0, v1 - .1, c); kerb(m, u1, v0 + .1, u1, v1 - .1, c); };
  /* steel railing: posts, two rails and thin uprights. It stops vehicles */
  const rail = (m, F, u0, v0, u1, v1, col = '#7d8a86', h = 1.05) => { const l = Math.hypot(u1 - u0, v1 - v0), a = Math.atan2(-(v1 - v0), u1 - u0), n = Math.max(1, Math.round(l / 2.4)); m.push((u0 + u1) / 2, 0, (v0 + v1) / 2, a); for (let i = 0; i <= n; i++) m.box(.07, h + .06, .07, (i / n - .5) * l, h / 2 + .03, 0, col, 102); for (const y of [.2, h]) m.box(l, .05, .05, 0, y, 0, col, 102); for (let i = 0, k = Math.round(l / .3); i < k; i++) m.cyl(.011, .011, h - .22, ((i + .5) / k - .5) * l, h / 2 + .1, 0, col, 3, 102); m.pop(); const q = Math.ceil(l / 12); for (let i = 0; i < q; i++) block(F, lerp(u0, u1, (i + .5) / q), lerp(v0, v1, (i + .5) / q), l / q, .16, h, a); };
  const bench = (m, F, u, v, a = 0) => { m.push(u, 0, v, a); for (const s of [-.8, .8]) { m.box(.06, .42, .42, s, .21, 0, '#5b6065', 102); m.box(.06, .5, .05, s, .68, -.23, '#5b6065', 102, -.18); } for (let i = 0; i < 4; i++) m.box(1.8, .035, .09, 0, .44, -.16 + i * .115, ST, 102); for (let i = 0; i < 3; i++) m.box(1.8, .09, .03, 0, .6 + i * .13, -.22 - i * .022, ST, 102, -.18); m.pop(); block(F, u, v, 1.9, .6, .9, a); };
  const planter = (m, F, u, v, w = 1.9, a = 0, seed = 0) => { m.push(u, 0, v, a); m.box(w, .5, .72, 0, .25, 0, CC); m.box(w + .1, .07, .82, 0, .5, 0, '#c9c3b4'); m.box(w - .16, .04, .56, 0, .53, 0, '#4a3b2c'); m.pop(); put(F, seed % 2 ? 'ixo' : 'crt', u, v, a, (w - .2) / 1.8, .7, 0, .5); block(F, u, v, w + .1, .82, 1, a); };
  const BAG = ['#24304a', '#5a1f24', '#2b2c30', '#3f5a48', '#6b4a2c', '#7a2f55'];
  /* suitcase, holdall, tied sack */
  const bag = (m, k, u, y, v, a, c) => { m.push(u, y, v, a); if (k === 0) { m.box(.44, .62, .24, 0, .36, 0, BAG[c % 6], 105); m.box(.34, .03, .02, 0, .5, .125, '#8b8f92', 102); for (const s of [-.12, .12]) m.box(.02, .3, .02, s, .8, -.08, '#8b8f92', 102); m.box(.26, .03, .03, 0, .95, -.08, BK); for (const s of [-.16, .16]) m.box(.05, .06, .2, s, .03, 0, BK); } else if (k === 1) { m.cyl(.17, .17, .62, 0, .18, 0, BAG[c % 6], 9, 108, 0, 0, H90); m.box(.3, .02, .05, 0, .39, 0, BK); for (const s of [-.14, .14]) m.box(.03, .2, .36, s, .24, 0, BK); } else { m.cyl(.13, .27, .5, 0, .25, 0, c % 2 ? '#d8d2bd' : '#c7b48c', 8, 108); m.cyl(.1, .05, .1, 0, .54, 0, '#c7b48c', 6, 108); } m.pop(); };
  /* flat four wheeled barrow with a load on it: bags, or parcels sewn in sackcloth */
  const barrow = (m, F, u, v, a, parcels, seed) => { m.push(u, 0, v, a); m.box(.95, .07, 1.9, 0, .42, 0, '#7a5a3a', 104); for (const s of [-1, 1]) for (const e of [-1, 1]) m.cyl(.16, .16, .07, s * .4, .16, e * .68, BK, 10, 0, 0, 0, H90); for (const s of [-.4, .4]) m.box(.05, .85, .05, s, .8, -.92, '#4c6a8a', 102); m.box(.85, .05, .05, 0, 1.2, -.92, '#4c6a8a', 102);
    if (parcels) for (let i = 0; i < 6; i++) { const r = hash(seed + i); m.box(.44, .3 + r * .12, .52, i % 2 ? .23 : -.23, .46 + (i > 3 ? .36 : 0) + .18, (i % 4 >> 1) * .62 - .35 + (r - .5) * .06, ['#c9b48a', '#b89f74', '#d8cfb8'][i % 3], 108, 0, (r - .5) * .16); } else { bag(m, 1, 0, .46, -.55, 0, seed); bag(m, 1, .02, .46, -.1, .1, seed + 2); bag(m, 0, -.2, .46, .5, .2, seed + 1); bag(m, 0, .26, .46, .5, -.1, seed + 4); bag(m, 2, 0, .8, -.32, 0, seed); } m.pop(); block(F, u, v, 1, 2, 1.1, a); };
  /* ticket hut with a counter under a tin roof, open side to the south */
  const booth = (m, F, u, v, a, col, w = 3.2) => { m.push(u, 0, v, a); m.box(w, 1.02, 2.2, 0, .51, 0, col, 101); m.box(w, .5, 2.2, 0, 2.35, 0, col, 101); m.box(w, .9, .08, 0, 1.55, -1.06, col, 101); for (const s of [-1, 1]) { m.box(.12, 1.1, 2.2, s * (w / 2 - .06), 1.56, 0, col, 101); m.box(.1, .06, .5, s * w * .3, 1.06, 1.25, ST, 102); } m.box(.08, 1.1, .08, 0, 1.56, 1.06, col, 101); m.box(w - .2, .05, 2, 0, 1.05, 0, '#5a5148'); m.box(w + .1, .06, .45, 0, 1.08, 1.25, '#8b8f92', 102); m.box(w - .4, .06, .1, 0, 2.05, -.5, '#f2efe2', 3); m.box(.5, .36, .06, -w * .22, 1.32, .1, BK); m.box(.36, .5, .3, w * .22, 1.3, -.2, '#6d7277'); m.box(w + .7, .08, 3.1, 0, 2.66, .3, '#7b8c94', 102, .06); m.pop(); block(F, u, v, w, 2.5, 2.7, a); };
  /* board on two posts. L collects its lettering in the axes of the part */
  const board = (m, L, F, u, v, a, text, w, h, y, bg, ink, lit = .25, two = 1, post = '#6f7478') => { m.push(u, 0, v, a); for (const s of [-1, 1]) m.box(.11, y + h / 2, .11, s * (w / 2 - .18), (y + h / 2) / 2, 0, post, 102); m.box(w + .08, h + .08, .09, 0, y, 0, bg); m.pop(); const c = Math.cos(a), s = Math.sin(a), put = (d, r) => L.push([text, w, h, u + d * s, y, v + d * c, r, bg, ink, lit, ink]); put(.075, a); if (two) put(-.075, a + PI); for (const e of [-1, 1]) block(F, u + e * (w / 2 - .18) * c, v - e * (w / 2 - .18) * s, .16, .16, y); };
  /* one place: big things in one mesh, small ones in a second that is only drawn from close by */
  const spot = (F, big, small) => { const L = [], o = KIT.place(F.x, F.z, F.ry, m => big(m, L)); if (small) { const m = new Maker(); small(m); const im = new THREE.InstancedMesh(m.geo(), propMat, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.castShadow = im.receiveShadow = true; im.matrixAutoUpdate = false; o.add(im); im.updateMatrixWorld(true); } if (L.length) BN.letters(o, L); return o; };

  /* ---------- the station forecourt ---------- */
  const TX = [6.2, 8.9, 11.6, 14.3, 19.7, 22.4, 25.1, 30.5];
  spot(S, (m, L) => {
    /* roads: in from the west, along the front, back along the parking, out to the east */
    sheet(m, -46, -34, 16.6, 57, ASPH); sheet(m, -34, 60, 16.6, 22.8, ASPH); sheet(m, -34, 45, 30.6, 36.8, ASPH); sheet(m, 36, 45, 22.8, 30.6, ASPH); sheet(m, 40, 50, 36.8, 59.6, ASPH); sheet(m, 45, 48, 33.6, 36.8, ASPH);
    for (const [u0, u1, v] of [[-33, 35, 16.95], [-33, 35, 22.5]]) sheet(m, u0, u1, v - .06, v + .06, WH, .045);
    for (let u = -31; u < 34; u += 5) if (Math.abs(u) > 5) { sheet(m, u, u + 2, 19.62, 19.74, WH, .045); sheet(m, u, u + 2, 33.62, 33.74, WH, .045); } for (let v = 26; v < 55; v += 5) sheet(m, -40.06, -39.94, v, v + 2, WH, .045);
    /* crossing to the main door */
    for (let i = 0; i < 6; i++) { sheet(m, -3.2 + i * 1.15, -2.6 + i * 1.15, 17.1, 22.3, WH, .046); sheet(m, -3.2 + i * 1.15, -2.6 + i * 1.15, 31, 36.4, WH, .046); }
    /* middle island: autos to the west, taxis to the east */
    island(m, -31, -5, 23, 30.3); island(m, 4.2, 35, 23, 30.3); for (let i = 0; i <= 10; i++) sheet(m, 4.85 + i * 2.7 - .05, 4.85 + i * 2.7 + .05, 24, 28.4, WH, .012); for (let i = 0; i <= 9; i++) sheet(m, -25.05 + i * 1.9 - .04, -25.05 + i * 1.9 + .04, 24, 27.4, WH, .012);
    rail(m, S, -30.5, 29.7, -5.5, 29.7); rail(m, S, 4.8, 29.7, 34.4, 29.7);
    board(m, L, S, 19.6, 29.1, 0, 'TAXI STAND\nவாடகைக் கார்', 3, .95, 2.75, '#e3b41c', '#1c1c1e'); board(m, L, S, -16.5, 29.1, 0, 'AUTO STAND\nஆட்டோ நிலையம்', 3, .95, 2.75, '#e3b41c', '#1c1c1e');
    booth(m, S, -28.6, 26.4, 0, '#d9b23a'); L.push(['PREPAID AUTO · TAXI', 3.1, .46, -28.6, 2.36, 27.51, 0, '#14407f', '#ffffff', .5]);
    for (const u of TX) { m.box(.62, .17, .2, u, 1.52, 26.1, '#efc22a', 1.1); }
    /* chequered waiting strip behind the ranks, yellow guiding tiles along the front, oil marks where taxis stand */
    for (const [a, b] of [[-30.8, -5.2], [4.4, 34.8]]) { sheet(m, a, b, 28.5, 29.6, '#8f8673', .02); if (!LO) for (let i = 0, n = Math.floor((b - a) / .55); i < n; i++) sheet(m, a + i * .55, a + i * .55 + .52, i % 2 ? 28.5 : 29.05, i % 2 ? 29.05 : 29.6, '#80503f', .026); }
    for (const [a, b] of [[-54, -4.2], [4.2, 56]]) for (let i = 0, n = Math.round((b - a) / 1.8); i < n; i++) sheet(m, lerp(a, b, i / n), lerp(a, b, (i + 1) / n) - .03, 15.2, 15.52, i % 3 ? '#b0913a' : '#a08641', .055);
    TX.forEach((u, i) => { const r = hash(i * 7.7); sheet(m, u - .3 - r * .3, u + .25 + r * .2, 25 + r, 25.7 + r * 1.5, '#3b3936', .016); });
    /* the tall mast that lights the whole yard */
    m.cyl(.5, .6, .7, -.4, .35, 26.6, CC, 8); block(S, -.4, 26.6, 1.2, 1.2, 3); m.cyl(.13, .3, 27, -.4, 14, 26.6, '#8d9396', 8, 102); m.cyl(.95, .95, .16, -.4, 27.3, 26.6, '#6f7478', 10, 102); for (let i = 0; i < 6; i++) { const a = i * PI / 3; m.box(.55, .16, .42, -.4 + Math.sin(a) * 1.2, 27.25, 26.6 + Math.cos(a) * 1.2, '#f1ead2', 2.4, .3, a); }
    /* signs hung from the canopy between its posts */
    for (const [u, w, t, bg] of [[0, 3.6, 'MAIN ENTRANCE\nநுழைவாயில்', '#14407f'], [-14.9, 3, 'TICKETS\nபயணச்சீட்டு', '#14407f'], [14.9, 3, 'WAITING HALL\nகாத்திருப்பு அறை', '#14407f'], [-40, 3, 'PLATFORMS 1 – 11\nநடைமேடை', '#8f2a22'], [40, 3, 'PARCELS\nபார்சல்', '#8f2a22']]) { m.box(w, .8, .1, u, 3.5, 14, bg, 101); for (const s of [-1, 1]) m.box(.04, .75, .04, u + s * w * .4, 4.2, 14, ST, 102); L.push([t, w - .06, .76, u, 3.5, 14.06, 0, bg, '#f4f1e6', .55, '#f4f1e6']); }
    /* police box by the canal side */
    m.push(-52.4, 0, 19.8, H90); m.box(1.7, 1.05, 1.7, 0, .52, 0, '#1f3f7a', 101); m.box(1.7, .4, 1.7, 0, 2.3, 0, '#e8e6dd', 101); for (const s of [-1, 1]) for (const e of [-1, 1]) m.box(.12, 1.1, .12, s * .79, 1.6, e * .79, '#e8e6dd', 101); m.box(1.5, 1.05, .03, 0, 1.58, -.8, '#4d6470', 103); m.box(2.2, .09, 2.3, 0, 2.55, .15, '#cfcdc4', 102); m.box(.7, .05, .1, 0, 2.08, 0, '#f2efe2', 3); m.pop(); block(S, -52.4, 19.8, 1.8, 1.8, 2.6); L.push(['POLICE  காவல்', 1.6, .36, -51.53, 2.3, 19.8, H90, '#1f3f7a', '#ffffff', .5]);
    /* two wheelers, behind a rail along the lawn */
    kerb(m, -10, 37.2, 35, 37.2); kerb(m, 35, 37.2, 35, 45.4); kerb(m, -10, 37.2, -10, 45.4); rail(m, S, 3, 45.5, 34.8, 45.5); board(m, L, S, 1.4, 38.3, 0, 'TWO WHEELER PARKING', 2.6, .5, 2.5, '#14407f', '#ffffff');
    /* the small square by the way in: name board, tea, benches */
    for (const q of [[-33, 37.6, -12, 37.6], [-33, 37.6, -33, 53], [-33, 53, -29, 53], [-29, 53, -12, 45.6], [-12, 45.6, -12, 37.6]]) kerb(m, ...q); board(m, L, S, -22.6, 47.4, 0, 'சென்னை சென்ட்ரல்\nचेन्नई सेंट्रल\nCHENNAI CENTRAL', 5, 1.8, 2.3, '#f0c419', '#17171a', .45, 1, '#8a8d90'); m.box(5.4, .3, .7, -22.6, .15, 47.4, CC);
    /* way in and way out */
    board(m, L, S, -47.6, 51.2, 0, 'IN  உள்ளே', 1.7, .62, 2.3, '#14407f', '#ffffff', .4, 0); board(m, L, S, 53.6, 50.6, 0, 'OUT  வெளியே', 1.9, .62, 2.3, '#14407f', '#ffffff', .4, 0);
    /* planted strip and railing along the canal */
    kerb(m, -47, 24, -47, 49.6); rail(m, S, -57, 24, -57, 47);
    /* posts along the front footway, none at the crossing */
    for (let u = -52; u <= 52; u += 4) if (Math.abs(u) > 4) { m.cyl(.085, .1, .85, u, .43, 16.1, YE, 7, 102); m.cyl(.09, .09, .13, u, .62, 16.1, BK, 7); block(S, u, 16.1, .22, .22, .85); }
    kerb(m, -56, 16.4, -4, 16.4); kerb(m, 4, 16.4, 58, 16.4);
    /* parcel yard past the east end */
    rail(m, S, 60.5, 21.4, 71.5, 21.4); board(m, L, S, 63.5, 8.4, 0, 'PARCEL OFFICE\nபார்சல் அலுவலகம்', 3, .95, 2.6, '#99281f', '#f4efe2');
  }, m => {
    for (const [u, v, a] of [[-29.5, 43, 0], [-26.6, 43, 0], [-18.4, 43, 0], [-15.5, 43, 0], [-52, 27, H90], [-52, 36, H90]]) bench(m, S, u, v, a);
    [[-30.6, 39, 2.2], [-22.4, 39, 2.2], [-14.6, 39, 2.2], [-22.5, 43.4, 1.9], [-3.4, 26.4, 1.9, H90], [2.6, 26.4, 1.9, H90], [-7, 24.6, 1.7], [32.9, 24.4, 1.7]].forEach((q, i) => planter(m, S, q[0], q[1], q[2], q[3] || 0, i));
    /* against the piers between the arches: ticket machines, filtered water with taps, a book stall, train times */
    const V0 = 7.2; for (const u of [-9.4, -20.4]) { for (const q of [-.42, .42]) { m.box(.68, 1.6, .5, u + q, .84, V0 + .3, '#2c5a94', 101); m.box(.5, .4, .04, u + q, 1.3, V0 + .56, '#9fc3d6', 1.2, -.12); m.box(.44, .12, .06, u + q, .85, V0 + .56, BK); m.box(.68, .2, .52, u + q, 1.74, V0 + .3, YE, 101); } block(S, u, V0 + .3, 1.6, .6, 1.8); }
    m.box(1.7, .95, .55, 9.4, .5, V0 + .3, '#a8b0b2', 102); m.box(1.7, .06, .75, 9.4, 1, V0 + .4, ST, 102); m.box(1.5, .9, .4, 9.4, 1.75, V0 + .24, '#3d78a8', 101); for (let i = 0; i < 4; i++) { m.box(.04, .04, .16, 8.85 + i * .37, 1.24, V0 + .5, '#d8dadb', 102); m.box(.05, .1, .05, 8.85 + i * .37, 1.2, V0 + .57, '#d8dadb', 102); } sheet(m, 8.6, 10.1, V0 + .8, V0 + 1.5, '#6c675e', .046); block(S, 9.4, V0 + .35, 1.7, .8, 2.2);
    m.box(1.8, .75, .8, 14.9, .42, V0 + .42, '#6b4a2f', 104); m.box(1.8, 1.5, .1, 14.9, 1.5, V0 + .08, '#5c3f28', 104); for (let r = 0; r < (LO ? 0 : 4); r++) { m.box(1.76, .04, .2, 14.9, .98 + r * .34, V0 + .2, '#7a5636', 104); for (let i = 0; i < 9; i++) { const h = hash(r * 11 + i * 3.1); m.box(.15, .2 + h * .06, .03, 14.12 + i * .195, 1.12 + r * .34, V0 + .27, ['#b8453a', '#d8c58a', '#3d6a8a', '#d6d2c6', '#5a7a4a', '#c98a35', '#7a4a6a'][h * 97 % 7 | 0], 0, -.12); } } for (let i = 0; i < 8; i++) m.box(.2, .05 + hash(i) * .09, .28, 14.15 + i * .215, .83, V0 + .62, ['#d6d2c6', '#c9b48a', '#b8453a', '#3d6a8a'][i % 4]); m.box(1.9, .05, .9, 14.9, 2.42, V0 + .5, '#99281f', 101, .1); block(S, 14.9, V0 + .42, 1.8, .85, 2.4);
    for (const u of [-14.9, 20.4]) { m.box(1.5, 1.2, .07, u, 1.75, V0 + .08, '#5d6265', 102); m.box(1.38, 1.08, .02, u, 1.75, V0 + .13, '#e4e0d2'); m.box(1.38, .16, .02, u, 2.2, V0 + .142, '#14407f'); if (!LO) for (let i = 0; i < 7; i++) m.box(1.25, .035, .015, u, 2.02 - i * .11, V0 + .142, i % 3 ? '#6d6c68' : '#a33a30'); }
    /* green and blue bins, drain covers along the kerb, no parking signs */
    for (const [u, v] of [[-9.7, 29], [5.4, 29], [24.4, 8], [-24.4, 8]]) { for (const q of [-.3, .3]) { m.cyl(.23, .19, .62, u + q, .5, v, q < 0 ? '#2f7a45' : '#2a5c9a', 10, 105); m.cyl(.06, .23, .14, u + q, .88, v, q < 0 ? '#276839' : '#234e84', 10, 105); } m.box(1.3, .05, .05, u, .75, v - .26, '#6f7478', 102); for (const q of [-.62, .62]) m.box(.05, .8, .05, u + q, .4, v - .26, '#6f7478', 102); block(S, u, v, 1.3, .55, .95); }
    if (!LO) for (let u = -46; u < 56; u += 9) if (Math.abs(u) > 5) { sheet(m, u, u + .7, 16.66, 17.0, '#2c2b2a', .05); for (let i = 0; i < 5; i++) sheet(m, u + .06 + i * .13, u + .12 + i * .13, 16.7, 16.96, '#77736b', .054); }
    for (const [u, v, a] of [[-30.6, 23.5, 0], [34.6, 23.5, 0], [-30, 15.8, 0], [26, 15.8, 0], [-10.4, 37.6, 0]]) { m.cyl(.035, .035, 2.6, u, 1.3, v, ST, 6, 102); m.cyl(.3, .3, .025, u, 2.4, v + .05, '#b3271f', 16, 101, H90); m.cyl(.23, .23, .03, u, 2.4, v + .053, '#1d4a8c', 16, 101, H90); m.box(.05, .5, .035, u, 2.4, v + .055, '#b3271f', 101, 0, 0, .785); block(S, u, v, .16, .16, 2.4); }
    /* luggage beside the benches and under the canopy */
    [[1, -28.1, 43.1, 1.5, 0], [0, -30.8, 43, .3, 1], [2, -25.4, 43.1, 0, 0], [1, -17, 43.1, 1.4, 3], [0, -14.2, 43.1, -.2, 2], [0, -20.6, 12.7, .4, 0], [0, -20.1, 12.9, -.2, 4], [1, 12.2, 12.5, .5, 1], [2, 12.8, 12.9, 0, 1], [0, 43.4, 12.6, .1, 5], [1, -44, 12.7, .2, 3], [0, -5.6, 28.4, .5, 1]].forEach(q => bag(m, q[0], q[1], 0, q[2], q[3], q[4]));
    barrow(m, S, -13, 12.4, .3, 0, 1); barrow(m, S, 21.5, 12.3, H90 + .2, 0, 3); barrow(m, S, 60.6, 12.4, .2, 1, 5); barrow(m, S, 62.6, 12.6, -.1, 1, 9); barrow(m, S, 66.4, 17.6, H90, 1, 14);
    for (let i = 0; i < 9; i++) { const r = hash(i * 5.1); m.box(.7, .5 + r * .2, .6, 66.2 + (i % 3) * .78, .3 + (i > 5 ? .6 : 0), 9.4 + (i % 6 / 3 | 0) * .7, ['#c9b48a', '#b89f74', '#d8cfb8'][i % 3], 108, 0, (r - .5) * .2); } block(S, 67, 9.8, 2.5, 1.5, 1.2);
  });
  for (let i = 0; i < 9; i++) if (i !== 3 && i !== 7) auto(S, -24.1 + i * 1.9, 25.7, 0); TX.forEach((u, i) => car(S, u, 26.2, i % 3 === 2 ? 0 : PI, [0, 1, 8][i % 3])); for (let i = 0; i < 4; i++) auto(S, -48.4, 27.2 + i * 3.4, PI);
  bikes(S, 4.6, 20, 39.4, 0, 11); bikes(S, 8, 22, 43.6, PI, 57); bikes(S, -8.8, 6, 43.6, PI, 91);
  for (const [u, v] of [[-20, 29.1], [27.7, 29.1], [-1.2, 44.6], [35.6, 45.4]]) lamp(S, 'lamp2', u, v); lamp(S, 'lamp', -47.9, 24.6, H90); lamp(S, 'lamp', -47.9, 46, H90); lamp(S, 'lamp', 59.4, 20, -H90); for (const [u, v] of [[-32, 40.6], [-13, 40.6], [-32, 52], [-12.8, 44.2]]) lamp(S, 'lantern', u, v);
  loose(S, 'tea', 'cart', -27.6, 50.6, 0, 2.2, 1.3); loose(S, 'coconuts', 'cart', -18, 45.4, 0, 1.4, .9); loose(S, 'chairs', 'cart', -30.7, 50, .5, 1.2, .5); loose(S, 'flower', 'cart', -14.4, 45.9, 0, 1.5, .8); loose(S, 'cart', 'cart', -50.6, 44.4, .2, 1.7, 2.4, .9); loose(S, 'crates', 'cart', 57.4, 9, 0, 2.6, .6); loose(S, 'sacks', 'cart', 70.6, 9.2, 0, 2, .6);
  put(S, 'kiosk', -30.4, 46.4); block(S, -30.4, 46.4, 2.1, 1.6, 2.4); for (const [u, v, a] of [[-33.6, 48.2, H90], [-33.6, 50.4, H90 + .15], [-47.4, 48, H90], [37.4, 50, H90 - .1], [38, 53.6, H90], [53.6, 54.6, H90 + .1]]) { put(S, 'barricade', u, v, a); block(S, u, v, 1.8, .4, 1.2, a); } put(S, 'bin', -52.6, 23.4, 0);
  /* green: palms on the lawns, low clipped rows at their edge, young trees by the canal */
  for (const [u, v, h] of [[13, 52.4, .8], [24, 53.6, .9], [33, 51.4, .8], [57, 30, .9], [62, 38, 1], [66, 28, .85]]) tree(S, 'palm', u, v, .85, h); hedge(S, 1, 34, 46.6, 0, 3); hedge(S, 46.4, 66, 23.2, 0, 1);
  for (const [t, u, v, s] of [['pungai', -54.4, 31.5, .5], ['neem', -54.2, 40.6, .5], ['pungai', -54.4, 49.4, .5]]) tree(S, t, u, v, s); for (const v of [27, 36, 45]) put(S, 'hdg', -55.6, v, H90, 1, .9, 0, .01);
  /* people: waiting with bags under the canopy, at the ranks, round the tea */
  [[-45, 12.6, 2, .4, .3], [-37, 13.4, 1, 0, .1], [-19.4, 13.4, 3, 1, .05], [-11.4, 13.2, 1, .3, .25], [-7.4, 12.4, 2, 2, .5], [6.5, 13.2, 2, .7, .15], [13.6, 13.4, 3, 0, .02], [19.4, 13.2, 1, -.4, .35], [35.6, 12.8, 2, 1.2, .45], [42.6, 13.4, 1, .2, .2], [48.4, 13, 2, 2.2, .6], [-28.9, 29, 1, PI, .04], [-27.8, 28.8, 1, PI + .2, .12], [-26.7, 29.1, 1, PI, .4], [-7.6, 28, 2, .5, .28], [32.6, 27.4, 2, 1.7, .22], [-28.4, 52.1, 2, .9, .03], [-26.2, 49, 3, 2.1, .18], [-17.4, 47, 1, .2, .33], [-20.4, 41.4, 2, 1.3, .42], [-28, 41.2, 1, .2, .55], [-28.1, 47.2, 2, .8, .09], [-14.6, 47, 1, -.6, .48], [61.8, 15.4, 2, .3, .24], [-50, 40.4, 2, 1, .14]].forEach(q => folk(S, ...q));

  /* ---------- the square over the metro, between the walks and the main road ---------- */
  spot(MT, (m, L) => {
    /* way down to the trains: glass sides, steel roof, steps */
    m.push(17, 0, -16.2); for (const s of [-1, 1]) { m.box(.25, 1, 8.4, s * 2.6, .5, 0, '#8f9599', 101); m.box(.05, 1.6, 8.2, s * 2.6, 1.8, 0, '#4d6470', 103); for (const z of [-4, 0, 4]) m.box(.14, 3.1, .14, s * 2.6, 1.55, z, ST, 102); } m.box(5.4, 3, .25, 0, 1.5, -4.1, '#8f9599', 101); m.box(6.4, .16, 9.6, 0, 3.2, 0, '#c4c9cc', 102, .05); m.box(6.4, .5, .1, 0, 3.2, 4.84, '#1b4f9c', 101); sheet(m, -2.45, 2.45, -4, 3.9, '#17181a', .02); for (let i = 0; i < 5; i++) m.box(4.8, .06, .3, 0, .05, 3.7 - i * .42, ['#a5a8a8', '#8d9090', '#737676', '#565959', '#3a3c3c'][i]); m.pop(); block(MT, 17, -16.2, 5.5, 8.5, 3.2);
    L.push(['CENTRAL METRO  சென்ட்ரல் மெட்ரோ', 5.6, .42, 17, 3.2, -11.24, 0, '#1b4f9c', '#ffffff', .8]); board(m, L, MT, 25.6, -11, 0, 'METRO\nமெட்ரோ', 1.5, 1.05, 3, '#1b4f9c', '#ffffff', .8);
    kerb(m, -4, -9.9, 12, -9.9); kerb(m, 22, -9.9, 44, -9.9); rail(m, MT, 91.2, -20, 91.2, -11); rail(m, MT, 90, -50, 90.9, -22);
    /* the pay and park south of the road */
    sheet(m, 61.6, 84, 22.6, 38.4, ASPH); for (let i = 0; i <= 5; i++) sheet(m, 63.9, 68.4, 24 + i * 2.7, 24.1 + i * 2.7, WH, .045); for (let i = 0; i <= 5; i++) sheet(m, 79.2, 83.6, 24 + i * 2.7, 24.1 + i * 2.7, WH, .045); kerb(m, 84.2, 22.6, 84.2, 38.4); kerb(m, 61.6, 38.6, 84.2, 38.6); board(m, L, MT, 86, 22.6, 0, 'PAY & PARK\nவாகன நிறுத்தம்', 2.4, .95, 2.6, '#14407f', '#ffffff', .4);
  }, m => {
    for (const [u, v] of [[4, -12.4], [8.6, -12.4], [30.6, -12.6], [35, -12.6]]) bench(m, MT, u, v); [[1.4, -12.4], [6.3, -12.4], [11.2, -12.4], [28.3, -12.6], [32.8, -12.6], [37.4, -12.6], [23.4, -17]].forEach((q, i) => planter(m, MT, q[0], q[1], 1.8, 0, i + 1)); [[0, 5.3, -12.2, .2, 1], [1, 31.9, -12.4, 1.4, 4]].forEach(q => bag(m, q[0], q[1], 0, q[2], q[3], q[4]));
  });
  for (const [u, v] of [[2.6, -15.4], [22.4, -12], [40, -12.4], [30, -18.4]]) lamp(MT, 'lantern', u, v); loose(MT, 'tea', 'cart', 7, -16.4, 0, 2.2, 1.3); loose(MT, 'coconuts', 'cart', 33.6, -16.8, 0, 1.4, .9); loose(MT, 'chairs', 'cart', 9.6, -15.4, -.4, 1.2, .5); bikes(MT, 25.6, 6, -20.6, PI, 23);
  for (const [u, v, s] of [[86, -17, .85], [86.6, -27, .95], [85.4, -36, .8], [86.4, -46, .9]]) tree(MT, 'palm', u, v, .85, s); for (const v of [-14, -18, -24, -30, -39, -43]) hedge(MT, 88.4, 90, v, H90, Math.abs(v));
  [0, 1, 3].forEach(i => car(MT, 66.1, 25.4 + i * 2.7, H90, i * 3 + 2)); [1, 2, 4].forEach(i => car(MT, 81.4, 25.4 + i * 2.7, -H90, i * 2)); tree(MT, 'neem', 87.4, 27, .55); tree(MT, 'pungai', 87.6, 34.5, .6); lamp(MT, 'lamp', 85.4, 30.4, -H90); hedge(MT, 85.6, 91, 38.4, 0, 2);
  [[6.6, -14.6, 3, .4, .06], [9, -10.9, 1, .2, .3], [20.9, -10.9, 2, 1, .12], [26.9, -14.4, 1, .6, .22], [33.4, -14.9, 2, 2, .1], [38.6, -11.2, 2, .3, .5]].forEach(q => folk(MT, ...q));

  /* ---------- the hospital yard across the road ---------- */
  spot(H, (m, L) => {
    sheet(m, -3, 72, 19.8, 25.8, ASPH); kerb(m, -3, 19.6, 72, 19.6); kerb(m, -3, 26, 72, 26); for (let u = 0; u < 70; u += 5) sheet(m, u, u + 2, 22.74, 22.86, WH, .045);
    for (let i = 0; i <= 7; i++) sheet(m, 26.6 + i * 2.7, 26.7 + i * 2.7, 15, 19.3, WH, .012); rail(m, H, 27, 14.4, 45, 14.4, '#5d7a6a');
    board(m, L, H, 37, 9.9, PI, 'அரசு பொது மருத்துவமனை\nGOVERNMENT GENERAL HOSPITAL', 7, 1.3, 2.9, '#14407f', '#ffffff', .5); board(m, L, H, 59, 28.4, PI, 'OUTPATIENTS  புறநோயாளிகள்', 4, .55, 2.5, '#f1efe6', '#99281f', .4);
  }, m => {
    for (const [u, v, a] of [[12.4, 14.6, 0], [15.4, 14.6, 0], [50.6, 11.6, 0], [30, 28, PI], [36, 28, PI], [48, 28, PI]]) bench(m, H, u, v, a); [[10, 14.6], [17.8, 14.6], [33, 28], [51, 28]].forEach((q, i) => planter(m, H, q[0], q[1], 1.9, 0, i)); bag(m, 1, 14, 0, 14.7, 1.4, 1); bag(m, 2, 31.4, 0, 28, 0, 1);
  });
  [0, 1, 3, 4, 6].forEach(i => car(H, 28 + i * 2.7, 17.1, i % 2 ? 0 : PI, i * 3 + 1)); bikes(H, 47.4, 13, 17.6, 0, 131); for (const [t, u, v, s] of [['neem', 13.8, 11.2, .75], ['rain', 30.6, 11.4, .6], ['pungai', 43.4, 11, .7], ['neem', 64.6, 13.6, .8], ['pungai', 20, 30, .7], ['neem', 39.5, 30.4, .8], ['rain', 62, 31, .6]]) tree(H, t, u, v, s, s); for (const u of [6, 24, 46, 68]) lamp(H, 'lamp', u, 27, PI);
  hedge(H, 27, 45, 13.6, 0, 4); hedge(H, 2, 20, 27.4, 0, 5); loose(H, 'coconuts', 'cart', 8, 11.4, PI, 1.4, .9); loose(H, 'cart', 'cart', 57.6, 11.6, 1.4, 1.7, 2.4, .9); put(H, 'bin', 22.6, 14.6, 0); block(H, 22.6, 14.6, 1.4, 1.05, 1.2);
  [[14, 16.2, 3, .3, .1], [20.6, 17.2, 1, .2, .3], [34.4, 27, 2, 1.1, .2], [48.8, 13.4, 2, .4, .16], [60.4, 17.6, 1, 2.6, .36], [58, 27, 3, 1.9, .07], [9.4, 12.8, 1, PI, .26]].forEach(q => folk(H, ...q));

  /* ---------- what lies on the ground: kinds as in the ground picture (1 slabs, 2 square tiles, 3 worn grass, 7 paving blocks), first one that fits ---------- */
  const LAY = [[S, -58.5, 74, 6, 16.4, 1, 180], [S, -58.5, -47, 16.4, 54, 3, 120], [S, -33, -12, 37.6, 53, 2, 190], [S, -31, 35.5, 23, 30.4, 7, 60], [S, -34, 56, 16.4, 58, 1, 90], [S, 53, 73, 8, 22, 1, 40], [MT, -7, 47, -24, -9.6, 7, 150], [MT, 73, 91, -58, -10, 3, 120], [MT, 84, 92, 21, 40, 3, 120], [MT, 60, 84, 21, 40, 1, 90], [H, -4, 74, 19, 26.4, 1, 90], [H, 24, 60, 14, 19, 7, 90], [H, 8, 19, 13, 16, 7, 90], [H, 28, 64, 26.4, 29.4, 7, 90], [H, -6, 80, 8.6, 32, 3, 120]].map(l => [l[0], Math.cos(l[0].ry), Math.sin(l[0].ry), ...l.slice(1), Math.round(((-l[0].ry / H90 % 1 + 1) % 1) * 255)]);
  const lay0 = landPut; landPut = (key, a) => {
    const [ci, cj] = key.split('_').map(Number), X0 = BX[0] + ci * CH, Z0 = -(BX[1] + (cj + 1) * CH);
    if (X0 < 910 && X0 + CH > 630 && Z0 < -4710 && Z0 + CH > -4850) {
      for (const [F, c, s, u0, u1, v0, v1, k, tv, an] of LAY.slice().reverse()) { const P = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(p => W(F, p[0], p[1])), xs = P.map(p => p[0] - X0), zs = P.map(p => p[1] - Z0); for (let j = Math.max(0, Math.floor(Math.min(...zs))); j < Math.min(CH, Math.max(...zs)); j++) for (let i = Math.max(0, Math.floor(Math.min(...xs))); i < Math.min(CH, Math.max(...xs)); i++) { const dx = X0 + i + .5 - F.x, dz = Z0 + j + .5 - F.z, u = dx * c - dz * s, v = dx * s + dz * c; if (u < u0 || u > u1 || v < v0 || v > v1) continue; const o = (j * CH + i) * 4; a[o] = k; a[o + 2] = an; a[o + 3] = tv; } } }
    lay0(key, a);
  };
  /* keeps wild bushes and street rubbish off all this: a thing that is never drawn but takes up room */
  FOOT.kept = 2.6; for (const [F, , , u0, u1, v0, v1, k] of LAY) if (k !== 3) for (let u = u0 + 1.5; u < u1; u += 4) for (let v = v0 + 1.5; v < v1; v += 4) { const p = W(F, u, v), q = ckey(p[0], p[1]); (XI[q] = XI[q] || []).push(['kept', p[0], 0, p[1], 0, 0, 0, 0]); }

  /* people here are drawn with those of the beach */
  if (typeof SEATED !== 'undefined') { const d0 = SEATED.draw; SEATED.draw = function (t) { d0.call(this, t); if (!People.sets.shirt || P.z > -4600 || P.x < 540 || P.x > 1010 || P.z < -5000) return; const e = (({ Morning: .9, Noon: .5, Evening: 1, Night: .6 })[timeName] || .7) * Q.folk; for (const q of F2) if (q.h <= e && Math.abs(q.x - P.x) < 95 && Math.abs(q.z - P.z) < 95) { if (MEET.show(q)) { const st = q.st; if (q.mv) { q.st = 0; q.sp = q.mv; q.mv = 0; } People.show(q, t, MEET.dt); q.st = st; } } else q.on = 0; }; }
  for (const q of F2) { q.F = 1; q.hx = q.X = q.x; q.hz = q.Z = q.z; q.r = .27; q.ph = 0; } /* solid, like the people at the beach (MEET in border.js) */
  return { LANE, own, F2 };
})();
