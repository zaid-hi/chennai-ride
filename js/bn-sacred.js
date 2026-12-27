/* Besant Nagar: sacred. See bn-kit.js for how to add a part.
   Places of worship, each on its mapped outline, front towards the street it is entered from. Sources and guesses: besant/out/sacred/NOTES.md.
   Parts: velankanni (new twin-spired shrine + its court), velankanni-old (older wide-gabled church), velankanni-stalls,
          ashtalakshmi, arupadai, ratnagiri, varasiddhi, shrine-* (street corner shrines). */
(() => {
  const PI = Math.PI, H90 = PI / 2;
  /* ---------- small things used at every site ---------- */
  /* street lamp or court light: pole, arm and a head that glows at night */
  const lamp = (m, x, z, h = 6, ry = 0, col = '#6d7275') => { m.push(x, 0, z, ry); m.cyl(.07, .1, h, 0, h / 2, 0, col, 6); m.box(.07, .07, 1.1, 0, h, .5, col); m.box(.3, .1, .55, 0, h - .06, 1, '#fff3cf', 1.4); m.pop(); };
  /* steel crowd barricade, 2 m */
  const barricade = (m, x, z, ry, col = '#d9b21f') => { m.push(x, 0, z, ry); m.box(2, .05, .05, 0, 1.05, 0, col); m.box(2, .05, .05, 0, .25, 0, col); for (let i = 0; i < 9; i++) m.box(.035, .8, .035, -1 + i * .25, .65, 0, col); for (const s of [-1, 1]) m.box(.05, .05, .7, s * .85, .03, 0, col); m.pop(); };
  /* railing from a to b: posts, two rails and thin bars */
  const rail = (m, ax, az, bx, bz, h = 1.5, col = '#22304a', tip) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.2)); m.push((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax)); m.box(L, .05, .05, 0, h - .12, 0, col); m.box(L, .05, .05, 0, .22, 0, col); for (let i = 0; i <= n; i++) { m.box(.09, h + .1, .09, -L / 2 + i * L / n, (h + .1) / 2, 0, col); if (tip) m.box(.12, .12, .12, -L / 2 + i * L / n, h + .16, 0, tip); } for (let i = 0, q = Math.round(L / .16); i < q; i++) m.box(.022, h - .34, .022, -L / 2 + (i + .5) * L / q, h / 2 + .05, 0, col); m.pop(); };
  /* low wall from a to b; stripes: the red and white bands of a temple wall */
  const wall = (m, ax, az, bx, bz, h, col, o = {}) => { const L = Math.hypot(bx - ax, bz - az), t = o.t || .28; m.push((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax)); m.box(L, h, t, 0, h / 2, 0, col); m.box(L + .06, .1, t + .12, 0, h + .05, 0, o.cap || col); if (o.stripe) { const n = Math.max(1, Math.round(L / .9)); for (let i = 0; i < n; i += 2) m.box(L / n, h - .12, t + .03, -L / 2 + (i + .5) * L / n, h / 2 - .02, 0, o.stripe); } m.pop(); };
  /* a flower or candle seller: table, goods, tarpaulin on four poles, one bulb */
  const stall = (m, x, z, ry, kind, tarp = '#2f6fb3') => { m.push(x, 0, z, ry); m.box(1.9, .06, .85, 0, .78, 0, '#8a6a48'); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.06, .78, .06, s * .88, .39, t * .36, '#5c4632'); m.box(1.9, .5, .03, 0, .5, .43, kind === 'candle' ? '#f1ede0' : '#3d7a4a');
    for (const s of [-1, 1]) for (const t of [-1, 1]) m.cyl(.03, .03, 2.3 + (t < 0 ? .25 : 0), s * 1.15, (2.3 + (t < 0 ? .25 : 0)) / 2, t * .75, '#7d7f80', 5);
    m.cloth([-1.25, 2.3, .95], [1.25, 2.3, .95], [1.25, 2.55, -.85], [-1.25, 2.55, -.85], 4, 3, tarp, (u, v) => .03 + .05 * Math.sin(u * PI) * Math.sin(v * PI));
    if (kind === 'candle') { for (let i = 0; i < 7; i++) { const u = -.8 + i * .27; m.box(.2, .3 + (i % 3) * .14, .06, u, .96 + (i % 3) * .07, -.22, i % 2 ? '#f4efdc' : '#ecd98a'); m.box(.2, .1, .3, u, .86, .12, i % 2 ? '#e7c64d' : '#f4efdc'); } m.box(.5, .66, .04, 0, 1.75, -.72, '#2c5fa8'); m.box(.36, .5, .05, 0, 1.75, -.7, '#f2e6c4', .25); }
    else { const F = ['#e8902a', '#f4efe2', '#d9456a', '#f0c62e', '#e8902a', '#f4efe2']; for (let i = 0; i < 6; i++) { m.cyl(.2, .17, .16, -.75 + i * .3, .89, .1, '#9a8f7c', 8); m.ball(.17, -.75 + i * .3, 1, .1, F[i], 0, 0); } for (let i = 0; i < 7; i++) m.box(.07, .95, .07, -.9 + i * .3, 1.78, .8, F[i % 6]); m.box(2.3, .03, .03, 0, 2.27, .8, '#555'); }
    m.ball(.07, 0, 2.12, .2, '#ffe9a8', 1.6, 0); m.pop(); };
  const steps = (m, w, n, x, y, z, rise = .16, run = .3, c0 = '#a39d92', c1 = '#968f84') => { for (let i = 0; i < n; i++) m.box(w, (n - i) * rise, run, x, y + (n - i) * rise / 2, z + (i + .5) * run, i % 2 ? c1 : c0); };

  /* ================= Annai Velankanni Shrine (2020s rebuilding): white, two spires, giant arch under a pediment, broad steps =================
     local +z is the front (east, to the court and the sea), +x is north. Outline 19.6 x 58 m from the map. */
  {
    const n = [.994, .108], O = { x: 249.45, z: 4795.05, ry: Math.atan2(n[0], n[1]) }, W = '#f4f2ec', W2 = '#e2ddd0', Bl = '#3f7fb0', St = '#a8a29a', Gd = '#cda23a', Rd = '#b3262b';
    BN.part('velankanni', {
      x: O.x, z: O.z, ry: O.ry, lm: ['Velankanni Church', 'வேளாங்கண்ணி ஆலயம்', 'The Besant Nagar shrine that fills the streets every September.', 80],
      solids: [[0, -29, 19.4, 58], [0, 4.4, 10.2, 7], [13, 6, 4.4, 4.4], [14.6, 1.6, 3, 3]],
      make(m, K) {
        const { cPanel, cPoly, cBay, cCol, cPed, cMass, cExt, cArchPath, hip } = K;
        /* court paving between the steps, the lane and the service road (map lines) */
        cMass(m, [[-10.5, .3], [16, .3], [16, 9.6], [-.3, 23.3], [-6.3, 12.6]], 0, .05, '#b7b0a2');
        for (let i = 0; i < 6; i++) m.box(.06, .012, 9 + i * 1.5, -6 + i * 3.6, .06, 5.2 + i * .2, '#a49d90');
        /* nave: 14 m walls, ten bays a side, blue arched glass over a dado, low hipped roof */
        m.box(18.6, 14, 56, 0, 7, -30, W); m.box(19.2, .5, 56.4, 0, 14, -30, W2); m.box(18.8, 1.1, 56, 0, .55, -30, St); hip(m, 18, 55, 2.6, 0, 14.2, -30, '#d8d4c8', 0);
        for (const s of [-1, 1]) { m.push(s * 9.3, 0, -30, s * H90); for (let i = 0; i < 10; i++) { const u = (i - 4.5) * 5.3; m.box(.6, 14, .5, u - 2.65, 7, .1, W2); cPanel(m, u, 5.6, .08, 1.8, 4.2, .9, Bl, 0, .35); m.box(1.8, 1.6, .1, u, 2.3, .06, '#4c5558', .2); m.box(2.2, .14, .3, u, 5.45, .12, W2); } m.box(.6, 14, .5, 23.85, 7, .1, W2); m.box(2, 2.6, .12, -10.6, 1.3, .07, '#5a3a26'); m.pop(); }
        /* centre: steps between curved parapets, angels at the foot, the arch and its door */
        for (let i = 0; i < 12; i++) m.box(8.4, 3.6 - i * .3, .5, 0, (3.6 - i * .3) / 2, 1.4 + i * .48, i % 2 ? '#8d877e' : '#9b958b');
        for (const s of [-1, 1]) { cPoly(m, [0, 0, 6.6, 0, 6.6, .9, .6, 4.6, 0, 4.6], .35, s * 4.4, 0, .9, W, -H90); m.box(.5, .12, 6.4, s * 4.4, 2.85, 4.2, W2, 0, .51); m.box(.9, 1.5, .9, s * 5.1, .75, 7.6, W); m.box(1.1, .14, 1.1, s * 5.1, 1.55, 7.6, W2); m.cyl(.14, .3, 1.5, s * 5.1, 2.35, 7.6, W, 7); m.ball(.17, s * 5.1, 3.25, 7.6, W, 0, 1); for (const q of [-1, 1]) m.box(.7, .9, .07, s * 5.1 + q * .4, 2.8, 7.48, W, 0, 0, 0, q * -.5); m.box(3.2, 1.7, .12, s * 7.3, 1.9, 2.3, '#cfc8b8'); m.box(2.6, 1.2, .14, s * 7.3, 1.9, 2.32, '#ded8c9'); }
        m.box(9.4, 3.6, 4, 0, 1.8, -1.2, St); cBay(m, 0, 3.6, 0, 9, 9.6, 6.2, .01, 4.1, 3.1, W, W2, { d: 1.6, t: .32 }); cPanel(m, 0, 3.6, -1.6, 6.2, 4.1, 3.1, '#6a4028', 0, .35); cPanel(m, 0, 3.6, -1.5, 3.4, 3.4, 1.6, '#3f261a', 0, .1); cPanel(m, 0, 8, -1.45, 4.6, .1, 2.1, '#2f5f9a', 0, .5);
        for (const s of [-1, 1]) cCol(m, .5, 9.4, s * 4, 3.6, 1.3, W, 14); m.box(10, .8, 2.4, 0, 13.4, .6, W); cPed(m, 10.6, 2.6, 2.4, 0, 13.8, .6, W, '#e6d6b4'); m.box(9, 3, 2, 0, 15.5, -1.6, W); m.box(9.4, .4, 2.4, 0, 17, -1.6, W2); m.box(2.4, 1.2, .8, 0, 17.6, -1.2, W); m.ball(.7, 0, 18.4, -1.2, W2, 0, 1);
        /* two towers: mosaic window (Our Lady in blue on the south, the Good Shepherd in red on the north), lace band, belfry, holed spire, red cross lit at night */
        for (const s of [-1, 1]) { m.push(s * 7.1, 0, -.6); m.box(5.4, 18, 5.6, 0, 9, 0, W); m.box(5.6, 3.6, 5.8, 0, 1.8, 0, St); for (const q of [-1, 1]) m.box(.6, 14.4, .4, q * 2.3, 10.8, 2.85, W2); cPanel(m, 0, 4.6, 2.86, 2.5, 8.6, 1.25, Bl, 0, .45); m.box(2.5, .16, .16, 0, 9.3, 2.9, W2); m.box(1.2, 3.4, .14, 0, 11.4, 2.92, s < 0 ? '#5aa0d0' : Rd, .4); m.ball(.34, 0, 13.4, 2.9, '#e9c9a4', .3, 0); m.cyl(.7, .7, .16, 0, 14.4, 2.9, '#e8ddb0', 18, .3, H90);
          for (let k = 0; k < 4; k++) { m.push(0, 0, 0, k * H90); m.box(5.7, .9, .14, 0, 17, 2.82, W2); for (let i = 0; i < 9; i++) m.cyl(.2, .2, .1, (i - 4) * .6, 16.5, 2.9, W, 6, 0, H90); m.pop(); }
          m.box(6.1, .7, 6.3, 0, 18.2, 0, W2); m.box(5.7, .5, 5.9, 0, 18.8, 0, W); m.box(4.4, 3.2, 4.4, 0, 20.5, 0, W); m.box(5, .4, 5, 0, 22.2, 0, W2); m.box(3.4, 2.6, 3.4, 0, 23.6, 0, W); m.box(3.9, .35, 3.9, 0, 25, 0, W2);
          for (let k = 0; k < 4; k++) { m.push(0, 0, 0, k * H90); cPanel(m, 0, 19.4, 2.22, 1.3, 1.4, .65, '#2f3a40'); cPed(m, 2.6, .8, .2, 0, 21.9, 2.3, W2); for (const q of [-.65, .65]) cPanel(m, q, 22.7, 1.72, .75, 1.1, .38, '#2f3a40'); m.push(2.5, 19.1, 2.5, PI / 4); m.cyl(.12, .3, 1.5, 0, .75, 0, W2, 7); m.ball(.17, 0, 1.65, 0, W2, 0, 1); for (const q of [-1, 1]) m.box(.75, .9, .08, q * .42, 1.25, -.12, W2, 0, 0, 0, q * -.5); m.pop(); m.pop(); }
          m.cyl(.12, 1.85, 9.4, 0, 29.8, 0, W, 8); for (let k = 0; k < 8; k++) { m.push(0, 0, 0, k * PI / 4 + PI / 8); for (let i = 0; i < 3; i++) m.cyl(.2, .2, .16, 0, 26.7 + i * 1.7, 1.45 - i * .32, '#4a565c', 8, 0, H90 - .18); m.pop(); } m.box(.22, 2.3, .22, 0, 35.5, 0, Rd, 1.2); m.box(1.35, .22, .22, 0, 35.8, 0, Rd, 1.2); m.pop(); }
        /* golden flag mast on a stepped maroon plinth inside a dark railing: gallery at two thirds, cross on top */
        m.push(13, 0, 6); for (let i = 0; i < 4; i++) m.box(3 - i * .5, .4, 3 - i * .5, 0, .2 + i * .4, 0, i < 3 ? '#6e2b2a' : '#7c3432'); m.cyl(.5, .62, 1.6, 0, 2.4, 0, Gd, 12); for (let i = 0; i < 15; i++) { m.cyl(.25 - i * .007, .26 - i * .007, 1.5, 0, 3.95 + i * 1.5, 0, i % 2 ? '#d3a63a' : '#c1932c', 10); m.cyl(.34 - i * .007, .34 - i * .007, .14, 0, 4.7 + i * 1.5, 0, '#e2bd58', 10); }
        m.cyl(1.15, .5, .7, 0, 17.2, 0, Gd, 8); m.cyl(1.2, 1.2, .1, 0, 17.6, 0, '#e2bd58', 8); for (let k = 0; k < 8; k++) m.box(.9, .6, .05, Math.sin(k * PI / 4) * 1.12, 17.95, Math.cos(k * PI / 4) * 1.12, '#e9d79a', 0, 0, k * PI / 4); m.cyl(.32, .3, .5, 0, 26.2, 0, '#e2bd58', 8); m.box(.1, 1.2, .1, 0, 27, 0, Gd); m.box(.7, .1, .1, 0, 27.2, 0, Gd);
        m.cloth([.3, 21.2, 0], [.3, 23.4, 0], [2.6, 23, .2], [2.6, 20.9, .2], 4, 3, '#3f8fd0', (u, v) => .02 + u * .22);
        for (let k = 0; k < 4; k++) { m.push(0, 0, 0, k * H90); rail(m, -2.2, 2.2, 2.2, 2.2, 1.9, '#1d2a44', '#c9a24a'); m.pop(); } m.pop();
        /* grotto of Our Lady on rockwork: blue arched niche, lit (2012 photo; where it stands is a guess) */
        m.push(14.6, 0, 1.6, .5); m.box(2.8, 2.2, 2.4, 0, 1.1, 0, '#6b6257'); for (let i = 0; i < 7; i++) m.ball(.55, -1.2 + i * .4, 1 + (i % 3) * .5, 1.15, '#7a7065', 0, 0); m.box(2.4, .2, 2, 0, 2.3, 0, '#4a443c'); m.box(2.2, 3, 1.2, 0, 3.9, -.2, '#2f5f9a'); cPanel(m, 0, 5.4, .1, 2.6, .1, 1, '#2f5f9a'); cPanel(m, 0, 2.6, .42, 1.3, 1.6, .6, '#fff2cc', 0, 1.2); m.cyl(.14, .28, 1.1, 0, 3.2, .5, '#f4f2ec', 7, .4); m.ball(.16, 0, 3.86, .5, '#f4f2ec', .4, 0); m.box(1.7, .1, .1, 0, 6.4, .3, '#7fb4ff', 1.6); m.box(.1, .5, .1, 0, 6.9, .3, '#c9a24a'); m.box(.34, .1, .1, 0, 7, .3, '#c9a24a'); m.pop();
        /* yellow barricades by the steps (2026 photo), two court lights */
        for (const u of [-6.6, -4.4, 4.4, 6.6]) barricade(m, u, 9.6, 0); barricade(m, -8.2, 8.4, 1.1); lamp(m, -5.6, 11.6, 9, .3); lamp(m, 10.5, 9.5, 9, -.5);
      },
      after(o, K) { const r = K.cRing(221, 4792); if (r) K.cSolid(r); }
    });

    /* ---- the older church across the lane: long low gable, three arches, medallion and slim spire, pink-domed corner turret (2017 photo) ---- */
    BN.part('velankanni-old', {
      x: 307 - 13.6, z: 4802 - 2.6, ry: Math.atan2(-.978, -.207), solids: [[0, -12, 33.6, 24], [-5, 2.4, 5.4, 3.4]],
      make(m, K) {
        const { cPoly, cExt, cArchPath, cPanel } = K, w = 33.6, C = '#ece6d6', C2 = '#fbfaf4', Br = '#a4553c', top = x => 7.4 + 4.3 * (1 - Math.pow(Math.abs(x) / 17.2, 1.35)); const pts = [-w / 2, 0, w / 2, 0]; for (let i = 0; i <= 18; i++) { const x = w / 2 - i * w / 18; pts.push(x, top(x)); } cPoly(m, pts, 24, 0, 0, -12.2, C);
        for (let i = 0; i < 18; i++) { const x0 = -w / 2 + i * w / 18, x1 = x0 + w / 18, y0 = top(x0), y1 = top(x1), a = Math.atan2(y1 - y0, x1 - x0); m.box(Math.hypot(x1 - x0, y1 - y0) + .08, .5, 25, (x0 + x1) / 2, (y0 + y1) / 2 + .1, -12, C2, 0, 0, 0, a); m.box(Math.hypot(x1 - x0, y1 - y0), .7, .12, (x0 + x1) / 2, (y0 + y1) / 2 - .75, .12, '#d9cdb0', 0, 0, 0, a); for (let j = 0; j < 3; j++) m.cyl(.2, .2, .1, x0 + (j + .5) * w / 54, y0 + (y1 - y0) * (j + .5) / 3 - .75, .2, C2, 6, 0, H90); }
        m.box(w, 1.5, .5, 0, .75, .1, Br);
        for (const [x, aw, sp, rs, c] of [[-4.6, 10.4, 2.6, 4.9, '#4a3c30'], [6.2, 6.4, 3, 2.9, '#6a4e40'], [-13, 3.2, 3, 1.5, '#4d4a45'], [12.4, 3.2, 3, 1.5, '#4d4a45']]) { cExt(m, 'vo' + x, () => { const q = cArchPath(new THREE.Shape(), aw + 1.1, 0, sp, rs + .55); q.holes.push(cArchPath(new THREE.Shape(), aw, .01, sp, rs)); return q; }, .7, x, 0, .3, C2); cPanel(m, x, 0, .1, aw, sp, rs, c, 0, .3); }
        cPanel(m, 6.2, 3.3, .3, 6, .1, 2.6, '#3f8fd0', 0, .6); m.cyl(.5, .8, 1.5, 6.2, 4.1, .42, '#f4efe2', 8, .5); m.ball(.3, 6.2, 5.1, .42, '#e9c9a4', .5, 0); for (let i = 0; i < 9; i++) m.box(.06, 3.9, .06, 12.4 + (i - 4) * .34, 1.95, .2, '#2a2a2a');
        /* green sheet canopy on posts before the big arch */ m.box(13, .08, 4.6, -4.6, 3.9, 2.9, '#3f7f6a', 0, .1); for (const u of [-10.6, -4.6, 1.4]) { m.cyl(.06, .06, 3.7, u, 1.85, 5, '#7d7f80', 6); } m.box(13, .3, .05, -4.6, 3.6, 5.2, '#e8e0cc');
        /* crest: medallion with a cross, and the slim white spire behind it */ m.box(3, 1.4, 1.2, 0, 12, -.2, C2); m.cyl(1.35, 1.35, .9, 0, 13.2, -.2, C2, 22, 0, H90); m.cyl(1, 1, 1, 0, 13.2, -.2, '#7f8d92', 20, .1, H90); m.box(.16, 1.4, .2, 0, 13.2, .4, C2); m.box(.9, .16, .2, 0, 13.4, .4, C2);
        m.cyl(.16, .7, 10.5, 0, 16.6, -2.4, C2, 6); m.box(.14, 1.5, .14, 0, 22.6, -2.4, '#ff5a4a', 1.4); m.box(.9, .14, .14, 0, 22.9, -2.4, '#ff5a4a', 1.4);
        /* corner turret with a pink dome */ m.push(14.6, 0, -1.4); m.box(4.4, 9, 4, 0, 4.5, 0, C); m.box(5, .5, 4.6, 0, 9, 0, C2); for (let k = 0; k < 8; k++) m.cyl(.13, .13, 1.7, Math.cos(k * PI / 4) * 1.1, 10.1, Math.sin(k * PI / 4) * 1.1, C2, 6); m.cyl(1.4, 1.4, .25, 0, 11, 0, C2, 14); m.dome(1.25, 0, 11.1, 0, '#c9535f', 1); m.cyl(.03, .1, 1, 0, 12.8, 0, C2, 5); m.pop();
        lamp(m, -15.5, 3.2, 7, 0); lamp(m, 9.6, 3.6, 7, 0);
      },
      after(o, K) { const r = K.cRing(307, 4802); if (r) K.cSolid(r); }
    });

    /* ---- candle and flower sellers on the east side of the lane, by the mapped candle shop (274, 4781); axes here are plain east and south ---- */
    BN.part('velankanni-stalls', {
      x: 272, z: 4784, ry: 0, solids: [[-2.1, -5.2, 2.4, 2.4], [1.3, -.2, 2.4, 2.4], [4.7, 4.7, 2.4, 2.4]],
      make(m) { const a = Math.atan2(-.829, .559) + PI; /* tables face the lane */ stall(m, -2.1, -5.2, a, 'candle'); stall(m, 1.3, -.2, a, 'flower', '#c9482f'); stall(m, 4.7, 4.7, a, 'candle', '#2f8f6a'); for (const [x, z] of [[-.4, -2.9], [3, 2.3]]) { m.box(.5, .32, .5, x, .16, z, '#3a66a8'); m.box(.42, .5, .06, x, .57, z, '#f4efdc'); } },
      signs: [['மெழுகுவர்த்தி  CANDLES', 2.2, .34, -2.1 - .55, 2.2, -5.2 - .8, Math.atan2(-.829, .559) + PI, '#f6f1dc', '#8a1f24']]
    });
  }
  /* ---------- Dravidian kit: the little roof shrines that ring every storey of a temple tower ---------- */
  const TC = { pink: '#e7a6b5', lav: '#a99ad0', mint: '#8fd0a8', yel: '#ead06a', gold: '#d9b040', red: '#c8483a', teal: '#2f9f96', sky: '#6fb0d8', mar: '#a8434a', cream: '#f1eadb', slate: '#6d8296', dark: '#3b2f2a' };
  const FC = ['#c9584a', '#d9b45e', '#4f8fc0', '#5fae76', '#d98aa8', '#ece2cc', '#8d76b8', '#e08f42'];
  /* square domed corner shrine */
  const kuta = (m, K, x, y, z, w, h, c, c2 = TC.yel) => { m.box(w, h * .42, w, x, y + h * .21, z, c2); m.box(w * .46, h * .3, w + .06, x, y + h * .2, z, TC.dark); m.box(w + .06, h * .3, w * .46, x, y + h * .2, z, TC.dark); m.box(w * 1.25, h * .07, w * 1.25, x, y + h * .46, z, TC.gold); K.cDome(m, [[w * .56, 0], [w * .66, h * .1], [w * .52, h * .26], [w * .22, h * .38], [w * .06, h * .5]], 8, x, y + h * .5, z, c); m.cyl(.02, w * .09, h * .16, x, y + h * 1.06, z, '#2a2a2a', 5); };
  /* long barrel-roofed shrine: along x unless turned */
  const sala = (m, x, y, z, w, d, h, c, turn) => { m.push(x, y, z, turn ? H90 : 0); m.box(w, h * .42, d, 0, h * .21, 0, TC.pink); m.box(w * .5, h * .3, d + .08, 0, h * .2, 0, TC.dark); m.box(w * 1.08, h * .07, d * 1.25, 0, h * .46, 0, TC.gold); m.cyl(d * .58, d * .58, w * 1.02, 0, h * .56, 0, c, 10, 0, 0, 0, H90); for (const s of [-1, 1]) m.cyl(d * .7, d * .7, .12, s * w * .52, h * .6, 0, TC.gold, 10, 0, 0, 0, H90); for (let i = -1; i < 2; i++) m.cyl(.02, .08, h * .2, i * w * .3, h * .56 + d * .62, 0, '#2a2a2a', 5); m.pop(); };
  /* small square storey for a lesser tower: four pilasters and a niche a face, cornice, corner domes */
  const storeyS = (m, K, a, y, h, body) => { const H = h * .66; m.box(a * .84, H, a * .84, 0, y + H / 2, 0, body); for (let k = 0; k < 4; k++) { m.push(0, 0, 0, k * H90); for (const u of [-.36, -.14, .14, .36]) m.box(a * .06, H, .12, u * a, y + H / 2, a * .43, [TC.pink, TC.lav, TC.mint, TC.yel][(k + Math.round(u * 9) + 8) % 4]); m.box(a * .16, H * .7, .1, 0, y + H * .4, a * .425, TC.teal); K.cFig(m, 0, y + .05, a * .47, H * .8, 0, 1, k, FC[(k * 3 + Math.round(a * 7)) % 8]); m.cyl(a * .1, a * .1, a * .3, 0, y + H + (h - H) * .5, a * .44, TC.mar, 8, 0, 0, 0, H90); m.pop(); } m.box(a * .94, (h - H) * .3, a * .94, 0, y + H + (h - H) * .15, 0, TC.gold); m.box(a, (h - H) * .2, a, 0, y + H + (h - H) * .4, 0, TC.red); for (const s of [-1, 1]) for (const t of [-1, 1]) K.cDome(m, [[a * .09, 0], [a * .11, a * .04], [a * .08, a * .1], [.02, a * .16]], 6, s * a * .44, y + H + (h - H) * .5, t * a * .44, (s + t) ? TC.teal : TC.sky); };
  /* gate tower, light on triangles: stone storey with the gate through it, n shrinking storeys crowded with (instanced) figures, barrel roof with a row of finials. plain: bare stone */
  const gop = (m, K, w, d, h, n, plain) => { const b = h * .25, wall = plain ? '#b3a58a' : '#e6d9bd', stone = plain ? '#9d927d' : '#a39782', edge = plain ? '#8d826d' : '#c4ab88', C = i => plain ? ['#c3b594', '#a89a7e', '#bcae90'][i % 3] : [TC.pink, TC.mint, TC.yel, TC.sky, TC.lav][i % 5], F = i => plain ? ['#b9ab8c', '#a39678', '#c7ba9c'][i % 3] : FC[i % 8];
    for (const s of [-1, 1]) { m.box(w * .36, b, d, s * w * .32, b / 2, 0, stone); m.box(w * .38, .45, d * 1.04, s * w * .32, .22, 0, edge); for (const t of [-1, 1]) { for (const u of [.2, .32, .44]) m.box(.3, b * .8, .2, s * w * u, b * .45, t * (d / 2 + .06), edge); K.cFig(m, s * w * .26, b * .12, t * (d / 2 + .25), b * .42, 0, t, 0, F(1)); } }
    m.box(w, b * .3, d, 0, b * .85, 0, stone); m.box(w * .28, b * .7, d * .96, 0, b * .35, 0, '#241c17'); for (const [k, y, t] of [[1.05, .96, .28], [1.09, 1, .2], [1.03, 1.035, .22]]) m.box(w * k, t, d * k, 0, b * y, 0, edge);
    let y = b * 1.05, tot = 0; const hs = h * .58; for (let i = 0; i < n; i++) tot += Math.pow(.9, i);
    for (let i = 0; i < n; i++) { const th = hs * Math.pow(.9, i) / tot, k = 1 - Math.pow((i + .15) / n, .92) * .56, W = w * k, D = d * k; m.box(W * .88, th, D * .8, 0, y + th / 2, 0, wall); m.box(W * 1.02, th * .1, D * 1.02, 0, y + th * .86, 0, C(i)); m.box(W * .96, th * .08, D * .95, 0, y + th * .95, 0, edge);
      for (const t of [-1, 1]) { const q = Math.max(4, Math.round(W / 1.15)); for (let j = 0; j < q; j++) { const u = ((j + .5) / q - .5) * W * .9; if (Math.abs(u) < W * .09) continue; if (j % 2) m.box(.16, th * .78, .16, u, y + th * .4, t * D * .42, edge); else K.cFig(m, u, y + .04, t * (D * .42 + .2), th * .72, 0, t, (i + j) % 4, F(i + j)); } m.box(W * .1, th * .66, .2, 0, y + th * .34, t * D * .41, '#30251e'); for (const s of [-1, 1]) K.cFig(m, s * W * .08, y, t * (D * .42 + .32), th * .82, 0, t, 0, F(i)); }
      for (const s of [-1, 1]) for (const v of [-.22, .22]) K.cFig(m, s * (W * .45 + .2), y + .04, v * D, th * .7, s, 0, (i + 1) % 4, F(i + 3)); y += th; }
    const W = w * .44, r = d * .19; m.box(W * .94, h * .03, d * .34, 0, y + h * .015, 0, wall); y += h * .03; m.cyl(r, r * 1.06, W, 0, y + r * .55, 0, plain ? '#b3a58a' : '#c9ab74', 12, 0, 0, 0, H90); for (const s of [-1, 1]) { m.cyl(r * 1.3, r * 1.3, .28, s * W * .51, y + r * .75, 0, plain ? edge : TC.mint, 12, 0, 0, 0, H90); m.cyl(r * .85, r * .85, .4, s * W * .515, y + r * .72, 0, plain ? wall : TC.red, 10, 0, 0, 0, H90); K.cFig(m, s * W * .58, y + r * .1, 0, r * 1.2, s, 0, 2, F(2)); }
    for (let i = 0; i < 5; i++) K.cDome(m, [[.16, 0], [.08, .1], [.17, .28], [.07, .42], [.01, .85]], 6, (i / 4 - .5) * W * .86, y + r * 1.5, 0, plain ? '#b89a4a' : '#d9ab45'); };
  /* bands of a temple wall on every outer edge of an outline */
  const striped = (m, K, R, h, skip = () => 0) => K.cEdges(m, R, (L, i) => { if (skip(L, i)) return; const n = Math.max(1, Math.round(L / .95)); for (let j = 0; j < n; j += 2) m.box(L / n, h - .5, .06, -L / 2 + (j + .5) * L / n, (h - .5) / 2, .03, '#a3303a'); m.box(L + .2, .3, .34, 0, h - .15, .05, '#ddd2b6'); m.box(L, .5, .1, 0, .25, .05, '#8d867a'); });

  /* ================= Ashtalakshmi Temple: on its mapped outline; entrance hall on Beach Road (north), the storeyed tower over the sanctum, long range on the shore road =================
     axes are plain east (x) and south (z) about (265, 5061). */
  /* statues of the temple: x, y, z, size, which way they look (x, z), kind, cloth. Written by the Blender script */
  const ASHTA = [[-12.61, 1.72, -4.63, 1.45, -1, -.05, 3, '#4f8a62'], [-12.84, 1.72, -.43, 1.45, -1, -.05, 1, '#b8584a'], [-13.06, 1.72, 3.77, 1.45, -1, -.05, 0, '#4a6a9a'], [-13.29, 1.72, 7.97, 1.45, -1, -.05, 3, '#c9a04c'], [-10.45, 1.72, 10.72, 1.45, -.05, 1, 1, '#4f8a62'], [-5.51, 1.72, 10.96, 1.45, -.05, 1, 0, '#b8584a'], [-.57, 1.72, 11.2, 1.45, -.05, 1, 3, '#4a6a9a'], [4.37, 1.72, 11.44, 1.45, -.05, 1, 1, '#c9a04c'], [9.31, 1.72, 11.68, 1.45, -.05, 1, 0, '#4f8a62'], [12.42, 1.72, 8.8, 1.45, 1, .05, 3, '#b8584a'], [12.67, 1.72, 3.75, 1.45, 1, .05, 1, '#4a6a9a'], [14.17, 1.72, 1.8, 1.45, -.05, 1, 0, '#c9a04c'], [16.7, 1.72, -.93, 1.45, 1, .04, 3, '#4f8a62'], [16.9, 1.72, -5.63, 1.45, 1, .04, 1, '#b8584a'], [14.14, 1.72, -8.61, 1.45, .05, -1, 0, '#4a6a9a'], [9.36, 1.72, -8.84, 1.45, .05, -1, 3, '#c9a04c'], [4.59, 1.72, -9.06, 1.45, .05, -1, 1, '#4f8a62'], [-.19, 1.72, -9.29, 1.45, .05, -1, 0, '#b8584a'], [-16.2, 1.72, -9.32, 1.45, -1, -.04, 3, '#4a6a9a'], [-13.91, 1.72, -6.25, 1.45, -.03, 1, 1, '#c9a04c'], [-8.12, 6.96, 8.02, 1.15, 0, 1, 4, '#e0603a'], [-6.75, 6.96, 8.02, 1.15, 0, 1, 4, '#ea7f42'], [-5.39, 6.96, 8.02, 1.15, 0, 1, 4, '#d65238'], [-4.03, 6.96, 8.02, 1.15, 0, 1, 4, '#e0603a'], [-2.66, 6.96, 8.02, 1.15, 0, 1, 4, '#ea7f42'], [-1.3, 6.96, 8.02, 1.15, 0, 1, 4, '#d65238'], [.06, 6.96, 8.02, 1.15, 0, 1, 4, '#e0603a'], [1.43, 6.96, 8.02, 1.15, 0, 1, 4, '#ea7f42'], [2.79, 6.96, 8.02, 1.15, 0, 1, 4, '#d65238'], [4.15, 6.96, 8.02, 1.15, 0, 1, 4, '#e0603a'], [5.52, 6.96, 8.02, 1.15, 0, 1, 4, '#ea7f42'], [6.72, 6.96, 6.81, 1.15, 1, 0, 4, '#ea7f42'], [6.72, 6.96, 5.43, 1.15, 1, 0, 4, '#d65238'], [6.72, 6.96, 4.06, 1.15, 1, 0, 4, '#e0603a'], [6.72, 6.96, -1.46, 1.15, 1, 0, 4, '#ea7f42'], [6.72, 6.96, -2.83, 1.15, 1, 0, 4, '#d65238'], [6.72, 6.96, -4.21, 1.15, 1, 0, 4, '#e0603a'], [5.52, 6.96, -5.42, 1.15, 0, -1, 4, '#d65238'], [4.15, 6.96, -5.42, 1.15, 0, -1, 4, '#e0603a'], [2.79, 6.96, -5.42, 1.15, 0, -1, 4, '#ea7f42'], [1.43, 6.96, -5.42, 1.15, 0, -1, 4, '#d65238'], [.06, 6.96, -5.42, 1.15, 0, -1, 4, '#e0603a'], [-1.3, 6.96, -5.42, 1.15, 0, -1, 4, '#ea7f42'], [-2.66, 6.96, -5.42, 1.15, 0, -1, 4, '#d65238'], [-4.03, 6.96, -5.42, 1.15, 0, -1, 4, '#e0603a'], [-5.39, 6.96, -5.42, 1.15, 0, -1, 4, '#ea7f42'], [-6.75, 6.96, -5.42, 1.15, 0, -1, 4, '#d65238'], [-8.12, 6.96, -5.42, 1.15, 0, -1, 4, '#e0603a'], [-9.32, 6.96, -4.21, 1.15, -1, 0, 4, '#e0603a'], [-9.32, 6.96, -2.83, 1.15, -1, 0, 4, '#ea7f42'], [-9.32, 6.96, -1.46, 1.15, -1, 0, 4, '#d65238'], [-9.32, 6.96, -.08, 1.15, -1, 0, 4, '#e0603a'], [-9.32, 6.96, 1.3, 1.15, -1, 0, 4, '#ea7f42'], [-9.32, 6.96, 2.68, 1.15, -1, 0, 4, '#d65238'], [-9.32, 6.96, 4.06, 1.15, -1, 0, 4, '#e0603a'], [-9.32, 6.96, 5.43, 1.15, -1, 0, 4, '#ea7f42'], [-9.32, 6.96, 6.81, 1.15, -1, 0, 4, '#d65238'], [-4.94, 7.32, 7.64, 1.73, 0, 1, 3, '#a9506a'], [-2.98, 7.24, 8.1, 2.4, 0, 1, 0, '#3f6296'], [.38, 7.24, 8.1, 2.4, 0, 1, 0, '#3f8052'], [2.34, 7.32, 7.64, 1.73, 0, 1, 3, '#a9506a'], [6.34, 7.32, 4.31, 1.73, 1, 0, 3, '#c9a04c'], [6.8, 7.24, 2.69, 2.4, 1, 0, 0, '#3f6296'], [6.8, 7.24, -.09, 2.4, 1, 0, 0, '#3f8052'], [6.34, 7.32, -1.71, 1.73, 1, 0, 3, '#c9a04c'], [2.34, 7.32, -5.04, 1.73, 0, -1, 3, '#c0693f'], [.38, 7.24, -5.5, 2.4, 0, -1, 0, '#3f6296'], [-2.98, 7.24, -5.5, 2.4, 0, -1, 0, '#3f8052'], [-4.94, 7.32, -5.04, 1.73, 0, -1, 3, '#c0693f'], [-8.94, 7.32, -1.71, 1.73, -1, 0, 3, '#4f8a72'], [-9.4, 7.24, -.09, 2.4, -1, 0, 0, '#3f6296'], [-9.4, 7.24, 2.69, 2.4, -1, 0, 0, '#3f8052'], [-8.94, 7.32, 4.31, 1.73, -1, 0, 3, '#4f8a72'], [-3.77, 11.78, 5.62, 1.38, 0, 1, 3, '#a9506a'], [-2.44, 11.71, 5.95, 1.92, 0, 1, 0, '#3f6296'], [-.16, 11.71, 5.95, 1.92, 0, 1, 0, '#3f8052'], [1.17, 11.78, 5.62, 1.38, 0, 1, 3, '#a9506a'], [3.9, 11.78, 3.34, 1.38, 1, 0, 3, '#c9a04c'], [4.23, 11.71, 2.24, 1.92, 1, 0, 0, '#3f6296'], [4.23, 11.71, .36, 1.92, 1, 0, 0, '#3f8052'], [3.9, 11.78, -.74, 1.38, 1, 0, 3, '#c9a04c'], [1.17, 11.78, -3.02, 1.38, 0, -1, 3, '#c0693f'], [-.16, 11.71, -3.35, 1.92, 0, -1, 0, '#3f6296'], [-2.44, 11.71, -3.35, 1.92, 0, -1, 0, '#3f8052'], [-3.77, 11.78, -3.02, 1.38, 0, -1, 3, '#c0693f'], [-6.5, 11.78, -.74, 1.38, -1, 0, 3, '#4f8a72'], [-6.83, 11.71, .36, 1.92, -1, 0, 0, '#3f6296'], [-6.83, 11.71, 2.24, 1.92, -1, 0, 0, '#3f8052'], [-6.5, 11.78, 3.34, 1.38, -1, 0, 3, '#4f8a72'], [-1.3, 15.36, 4.43, 1.15, 0, 1, 2, '#b8584a'], [2.3, 15.29, 1.94, 1.49, 1, 0, 0, '#3f6296'], [2.3, 15.29, .66, 1.49, 1, 0, 0, '#3f8052'], [-1.3, 15.36, -1.83, 1.15, 0, -1, 2, '#b8584a'], [-4.9, 15.29, .66, 1.49, -1, 0, 0, '#3f6296'], [-4.9, 15.29, 1.94, 1.49, -1, 0, 0, '#3f8052'], [-.59, 17.9, 3.01, .95, .38, .92, 0, '#4a6a9a'], [.41, 17.9, 2.01, .95, .92, .38, 2, '#b8584a'], [.41, 17.9, .59, .95, .92, -.38, 0, '#4f8a62'], [-.59, 17.9, -.41, .95, .38, -.92, 2, '#c9a04c'], [-2.01, 17.9, -.41, .95, -.38, -.92, 0, '#4a6a9a'], [-3.01, 17.9, .59, .95, -.92, -.38, 2, '#b8584a'], [-3.01, 17.9, 2.01, .95, -.92, .38, 0, '#4f8a62'], [-2.01, 17.9, 3.01, .95, -.38, .92, 2, '#c9a04c']];
  BN.part('ashtalakshmi', {
    x: 265, z: 5061, ry: 0, lm: ['Ashtalakshmi Temple', 'அஷ்டலட்சுமி கோயில்', 'Eight forms of Lakshmi, right by the waves.', 90], hide: [[266, 5061], [285, 5087]],
    solids: [[-21, -11.4, 1, 1], [-25.4, -10.9, 1, 1]],
    make(m, K) {
      const { cMass, cEdges, cFig, cDome } = K, R = [[-12, -6.7], [-12.9, 10.1], [11.8, 11.3], [12.3, 1.2], [16.1, 1.4], [16.5, -8], [-2.6, -8.9], [-2.5, -11.1], [-15.6, -11.8], [-15.8, -6.8]], E = [[23.7, 1.7], [23.3, -4.1], [16.4, -4.7], [12, 48.3], [12.5, 48.4], [11.9, 56], [18, 56.4], [20.7, 24], [21.8, 24.1]], Hh = 5.6, hall = L => L > 12.8 && L < 13.4;
      /* the hall block, its blue-grey pillared walls, the terrace, the tower and all roof shrines are the Blender model ashtalakshmi.bin; its statues stand where the script put them */
      for (const [x, y, z, q, sx, sz, v, c] of ASHTA) cFig(m, x, y, z, q, sx, sz, v, c);
      cEdges(m, R, (L, i) => { if (hall(L)) {
        /* entrance hall: blue-grey front, grille, four pillars, conch and discus panels, three steps (earlier model, kept) */
        m.box(L, 7.4, .5, 0, 3.7, -.2, '#6a8290'); m.box(L, 7.4, 4.4, 0, 3.7, -2.3, '#6a8290'); m.box(6.6, 4.7, .16, 0, 2.75, .08, '#1f2a2c', .25); for (let j = 0; j < 14; j++) m.box(.08, 4.7, .08, (j - 6.5) * .5, 2.75, .2, '#6b8a8f'); for (const y of [1.6, 3.2, 4.6]) m.box(6.6, .09, .09, 0, y, .22, '#6b8a8f');
        for (const x of [-6.1, -3.7, 3.7, 6.1]) { m.box(.75, 7, .6, x, 3.5, .34, '#869ca8'); m.box(.9, 2, .72, x, 1, .36, '#5f7482'); m.box(1.1, .45, .9, x, 6.9, .4, '#728a99'); }
        for (const s of [-1, 1]) { m.box(1.7, 3, .1, s * 4.9, 4.6, .1, s < 0 ? '#b9924c' : '#cfd8d4'); m.cyl(.7, .7, .1, s * 4.9, 4.7, .16, s < 0 ? '#b8423c' : '#f3efe2', 18, .15, H90); m.box(1.7, 1.4, .12, s * 4.9, 1.6, .1, '#efeadd'); for (let j = 0; j < 3; j++) m.box(.3, 1.4, .14, s * 4.9 + (j - 1) * .6, 1.6, .12, '#a3303a'); }
        m.box(L + 1, .36, 5.6, 0, 7.55, -1.6, '#5f7482'); m.box(L + 1.5, .2, 6, 0, 7.83, -1.6, '#b9924c'); for (let j = 0; j < 20; j++) m.box(.4, .26, .1, (j - 9.5) * .68, 7.55, 1.25, ['#99503f', '#d9d0b8'][j % 2]);
        steps(m, 7.4, 3, 0, 0, .6, .15, .3);
        /* Gajalakshmi group over the door */
        cFig(m, 0, 8.3, -.3, 1.9, 0, 1, 2, '#c9a04c'); cFig(m, -1.1, 8.3, -.2, 1.6, 0, 1, 0, '#b8685a'); cFig(m, 1.1, 8.3, -.2, 1.6, 0, 1, 0, '#6f93ac');
        m.ball(.09, -2.2, 6.6, .5, '#ffe9a8', 1.8, 0); m.ball(.09, 2.2, 6.6, .5, '#ffe9a8', 1.8, 0);
      } });
      /* range along the shore road: one tall storey, striped, a gateway with Lakshmi over it facing the sea (look is a guess; outline is mapped) */
      cMass(m, E, 0, 4.2, '#efeadd'); cMass(m, K.cGrow(E, .2), 4.2, .28, '#ddd2b6'); striped(m, K, E, 4.2);
      m.push(23.5, 0, 13, H90 - .085); m.box(7, 6.4, .6, 0, 3.2, .3, '#efeadd'); m.box(3.4, 3.6, .7, 0, 1.8, .32, '#1d1614'); for (let j = 0; j < 8; j++) m.box(.06, 3.6, .06, (j - 3.5) * .42, 1.8, .7, '#b89a3a'); for (const s of [-1, 1]) { m.box(.7, 6.4, .8, s * 2.2, 3.2, .4, '#728a99'); m.box(.7, 6.4, .8, s * 3.3, 3.2, .4, '#869ca8'); } m.box(7.6, .35, 1.2, 0, 6.5, .4, '#b9924c'); m.box(7.2, .2, 1, 0, 6.8, .4, '#99503f'); m.box(3.2, 2, .2, 0, 7.9, .1, '#2f4d6a'); cFig(m, 0, 6.9, .5, 1.9, 0, 1, 2, '#d9b45e'); for (const s of [-1, 1]) { cFig(m, s * 1.1, 6.9, .5, 1.5, 0, 1, 0, s < 0 ? '#c9786a' : '#6f9fc0'); } m.ball(.09, 0, 5.9, 1, '#ffe9a8', 1.8, 0); m.pop();
      /* gate from Beach Road at the north-west corner (mapped gate), striped wall down the west lane */
      for (const [x, z] of [[-25.4, -10.9], [-21, -11.4]]) { m.box(.8, 3.4, .8, x, 1.7, z, '#efeadd'); m.box(.8, .5, .82, x, 2.2, z, '#a3303a'); }
      m.push(-23.2, 0, -11.15, .11); m.box(5.2, .7, .25, 0, 4.5, 0, '#2f6a78'); for (const s of [-1, 1]) { m.box(.12, 4.2, .12, s * 2.5, 2.1, 0, '#2f6a78'); for (let j = 0; j < 8; j++) m.box(.04, 2.3, .04, s * 2.1, 1.2, .25 + j * .22, '#2a2a2a'); m.box(.05, .05, 1.9, s * 2.1, 2.3, 1.1, '#2a2a2a'); m.box(.05, .05, 1.9, s * 2.1, .3, 1.1, '#2a2a2a'); } m.pop();
      wall(m, -21, -11.4, -15.7, -11.8, 2.6, '#efeadd', { stripe: '#a3303a', cap: '#ddd2b6' }); wall(m, -25.6, -10.6, -32.6, 25, 2.6, '#efeadd', { stripe: '#a3303a', cap: '#ddd2b6' });
      /* flower sellers on the footpath beside the hall steps; a lamp at the gate */
      stall(m, 1.6, -9.9, PI, 'flower', '#d98a2a'); stall(m, 5, -9.75, PI, 'flower', '#3f7fb0'); lamp(m, -19.6, -12.6, 6.5, PI + .4);
    },
    after(o, K) { B3D.put('ashtalakshmi', { x: 265, z: 5061, ry: 0 }); for (const p of [[266, 5061], [285, 5087]]) { const r = K.cRing(p[0], p[1], 0); if (r) K.cSolid(r); } },
    signs: [['ஸ்ரீ அஷ்டலட்சுமி திருக்கோயில்', 4.9, .56, -23.2, 4.5, -11.3, PI + .11, '#2f6a78', '#f6e7a8'], ['SRI ASHTALAKSHMI TEMPLE', 6.4, .5, -9.05, 6.2, -11.98, PI - .053, '#f3efe2', '#7a1f24']]
  });
  /* ---------- granite kit (Arupadai Veedu): unpainted stone shrines by one sthapati ---------- */
  const GR = ['#a7a39a', '#8f8b83', '#bdb8ad', '#77736c'], GOLD = '#d3a63a';
  /* a shrine w wide, l long, front at +z: square sanctum at the back under a two storey stone tower, pillared hall in front */
  const gshrine = (m, K, w, l, o = {}) => { const h = o.h || 3.2, s = w, zc = -l / 2 + s / 2, ml = l - s, mz = -l / 2 + s + ml / 2, y0 = .75;
    m.box(w + .7, .45, l + .7, 0, .225, 0, GR[1]); m.box(w + .35, .3, l + .35, 0, .6, 0, GR[2]); m.box(w, h, s, 0, y0 + h / 2, zc, GR[0]);
    for (let k = 1; k < 4; k++) { m.push(0, 0, zc, k * H90 + PI); for (const u of [-s / 2 + .2, -s * .2, s * .2, s / 2 - .2]) m.box(.26, h, .16, u, y0 + h / 2, s / 2 + .04, GR[2]); m.box(.8, 1.5, .1, 0, y0 + 1.3, s / 2 + .03, GR[3]); K.cFig(m, 0, y0 + .55, s / 2 + .12, 1.25, 0, 1, k, GR[2]); m.box(1.1, .16, .3, 0, y0 + 2.15, s / 2 + .1, GR[2]); m.pop(); }
    if (ml > .5) { const n = Math.max(2, Math.round(ml / 2.2)); for (const sx of [-1, 1]) for (let i = 1; i <= n; i++) { const z = -l / 2 + s + i * ml / n - .25; m.box(.34, h, .34, sx * (w / 2 - .2), y0 + h / 2, z, GR[0]); m.box(.5, .22, .5, sx * (w / 2 - .2), y0 + h - .35, z, GR[2]); m.box(.46, .5, .46, sx * (w / 2 - .2), y0 + .25, z, GR[1]); } if (w > 5) for (const sx of [-1, 1]) m.box(.34, h, .34, sx * w * .17, y0 + h / 2, l / 2 - .25, GR[0]); m.box(w, .3, ml, 0, y0 + h + .15, mz, GR[0]); m.box(w * .28, h * .74, .12, 0, y0 + h * .37, -l / 2 + s + .07, '#2b2420'); m.ball(.08, 0, y0 + h - .5, mz, '#ffe2a0', 1.6, 0); steps(m, Math.min(3, w * .5), 3, 0, 0, l / 2 + .15, .25, .3, GR[2], GR[1]); }
    m.box(w + .7, .22, l + .7, 0, y0 + h + .1, 0, GR[2]); m.box(w + .4, .25, l + .4, 0, y0 + h + .33, 0, GR[1]); for (let i = 0, q = Math.round(w / .7); i < q; i++) for (const t of [-1, 1]) m.box(.3, .22, .12, -w / 2 + (i + .5) * w / q, y0 + h + .12, t * (l / 2 + .36), GR[0]);
    let y = y0 + h + .45, a = s * .82; for (let i = 0; i < (o.tiers || 2); i++) { const th = 1.25 - i * .18; m.box(a * .8, th, a * .8, 0, y + th / 2, zc, GR[0]); for (let k = 0; k < 4; k++) { m.push(0, 0, zc, k * H90); m.cyl(a * .09, a * .09, a * .34, 0, y + th * .78, a * .43, GR[2], 8, 0, 0, 0, H90); m.box(a * .34, th * .7, .14, 0, y + th * .36, a * .41, GR[1]); for (const q of [-1, 1]) { m.box(a * .14, th * .62, a * .14, q * a * .43, y + th * .31, a * .43, GR[1]); m.cyl(.02, a * .1, a * .16, q * a * .43, y + th * .7, a * .43, GR[2], 6); } m.pop(); } m.box(a * .94, .16, a * .94, 0, y + th + .08, zc, GR[2]); y += th + .16; a *= .74; }
    m.cyl(a * .5, a * .56, .5, 0, y + .25, zc, GR[1], 8); K.cDome(m, [[a * .56, 0], [a * .68, a * .16], [a * .62, a * .42], [a * .4, a * .66], [a * .12, a * .8]], 8, 0, y + .5, zc, GR[0]); K.cDome(m, [[.16, 0], [.09, .1], [.18, .28], [.08, .45], [.01, .8]], 8, 0, y + .5 + a * .8, zc, GOLD); };
  const vel = (m, K, x, z, h = 2.6, ry = 0) => { m.push(x, 0, z, ry); m.box(1.1, .5, 1.1, 0, .25, 0, GR[1]); m.cyl(.05, .06, h * .6, 0, .5 + h * .3, 0, GR[2], 6); K.cPoly(m, [0, 0, .34, h * .14, 0, h * .42, -.34, h * .14], .07, 0, .5 + h * .58, 0, GR[2]); m.pop(); };
  const beast = (m, x, z, ry, s, col) => { m.push(x, 0, z, ry, s); m.box(.9, .35, 1.7, 0, .18, 0, GR[1]); m.box(.7, .75, 1.3, 0, .95, 0, col); m.ball(.38, 0, 1.35, .75, col, 0, 0); m.cyl(.07, .12, .7, 0, .95, 1.08, col, 6, 0, .5); for (const a of [-1, 1]) for (const b of [-1, 1]) m.cyl(.13, .14, .6, a * .22, .62, b * .42, col, 6); m.pop(); };

  /* ================= Arupadai Veedu Murugan Temple: seven granite shrines on their mapped outlines inside one wall, four-storey stone gopuram on the sea side =================
     who stands where is from two written descriptions (NOTES.md); axes are plain east and south about (68, 5472) */
  BN.part('arupadai', {
    x: 68, z: 5472, ry: 0, lm: ['Arupadai Veedu', 'அறுபடை வீடு முருகன் கோயில்', 'All six abodes of Murugan in granite, a few steps from the sea.', 70],
    hide: [[58.7, 5483.1], [84.1, 5488.3], [53.6, 5469.5], [63.5, 5454.4], [72.3, 5461.2], [71.3, 5452.4], [72.5, 5468.4], [85.2, 5477.9]],
    solids: [[17.2, 5.9, 8, 9], [4.5, -3.6, 9.6, 6], [4.3, -10.8, 4, 7], [3.3, -19.4, 3.4, 3.4], [-4.5, -17.6, 9.6, 6], [-14.4, -2.5, 10, 7.4], [-9.3, 11.1, 4, 10], [16.1, 16.3, 7, 7], [26.6, 3.2, 4.8, 2.6], [26.6, 8.6, 4.8, 2.6], [-8, -23, 36, .5], [-26, .5, .5, 47], [-1, 24, 50, .5], [24, 15.4, .5, 17], [24, -8, .5, 19], [17, -19.5, 16, .5, -.464]],
    make(m, K) {
      const P = [[-26, -23], [10, -23], [24, -16], [24, 24], [-26, 24]], put = (x, z, ry, w, l, o) => { m.push(x, 0, z, ry); gshrine(m, K, w, l, o); m.pop(); };
      K.cMass(m, P, 0, .08, '#b9b4a8'); for (let i = -5; i < 5; i++) m.box(.05, .01, 46, i * 5, .086, .5, '#a39e93'); for (let i = -4; i < 5; i++) m.box(49, .01, .05, -1, .086, i * 5, '#a39e93');
      /* wall: granite foot, cream above, openings at the gopuram (east) and on Thirumurugan Street (north) */
      const W = (ax, az, bx, bz) => { wall(m, ax, az, bx, bz, 2.5, '#e9e2cf', { cap: GR[1], stripe: '#a3303a', t: .3 }); };
      W(-26, -23, -9.4, -23); W(-6.6, -23, 10, -23); W(10, -23, 24, -16); W(24, -16, 24, 1.9); W(24, 9.9, 24, 24); W(24, 24, -26, 24); W(-26, 24, -26, -23);
      for (const x of [-9.4, -6.6]) { m.box(.7, 3.2, .7, x, 1.6, -23, GR[0]); m.cyl(.02, .3, .5, x, 3.45, -23, GR[2], 8); } m.box(4.2, .5, .5, -8, 3.5, -23, GR[0]); lamp(m, -11.5, -24.2, 6, PI);
      /* gopuram: plain stone, four storeys over a gate, facing the sea */
      m.push(26.6, 0, 5.9, H90); gop(m, K, 8.2, 4.8, 12, 4, 1); m.pop();
      /* Tiruchendur behind the gopuram with flagstaff, altar and peacock; Maha Ganapati in the middle */
      put(17.2, 5.9, H90, 7.4, 8.4, { tiers: 3, h: 3.5 }); m.cyl(.5, .6, .9, 23.1, .45, 5.9, GR[1], 10); for (let i = 0; i < 9; i++) { m.cyl(.13, .14, .8, 23.1, 1.3 + i * .8, 5.9, i % 2 ? '#c1932c' : GOLD, 8); m.cyl(.2, .2, .08, 23.1, 1.7 + i * .8, 5.9, '#e2bd58', 8); } m.box(.9, .06, .3, 23.1, 8.2, 5.9, GOLD); m.box(.7, .06, .3, 23.1, 7.9, 5.9, GOLD);
      m.cyl(.25, .5, .5, 22.2, .25, 5.9, GR[0], 8); m.cyl(.5, .25, .3, 22.2, .65, 5.9, GR[2], 8); beast(m, 21.9, 4.3, -H90, .5, GR[2]);
      put(4.5, -3.6, H90, 5.8, 9.4, { tiers: 2 });
      /* Swamimalai looking north at its stone Vel in a four pillar pavilion; elephant beside it */
      put(4.3, -10.8, PI, 3.6, 6.6, {}); m.push(3.3, 0, -19.4); m.box(3.4, .4, 3.4, 0, .2, 0, GR[1]); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(.3, 2.6, .3, a * 1.4, 1.7, b * 1.4, GR[0]); m.box(3.6, .3, 3.6, 0, 3.15, 0, GR[2]); K.hip(m, 3.2, 3.2, 1, 0, 3.3, 0, GR[0], 0); K.cDome(m, [[.14, 0], [.07, .1], [.15, .25], [.01, .6]], 8, 0, 4.3, 0, GOLD); m.pop(); vel(m, K, 3.3, -19.4, 2.2); beast(m, 7.4, -16.2, PI, .8, GR[0]);
      /* Tiruttani (north-west) with its elephant, Palani (west, looking west), Pazhamudircholai and Tirupparankundram (south, looking north) */
      put(-4.5, -17.6, H90, 5.6, 9.4, {}); beast(m, 2, -17.6, -H90, .8, GR[0]); put(-14.4, -2.5, -H90, 7, 9.6, { tiers: 3 }); put(-9.3, 11.1, PI, 3.6, 9.8, {}); vel(m, K, -9.3, 4.6, 3); put(16.1, 16.3, PI, 6.6, 6.8, { tiers: 2 }); put(11.4, 18.2, PI, 2.4, 3, { h: 2.4, tiers: 1 });
      /* nine planets on one platform, lamps */
      m.push(-20, 0, 15); m.box(3.4, .7, 3.4, 0, .35, 0, GR[1]); for (let i = 0; i < 9; i++) K.cFig(m, (i % 3 - 1) * .9, .7, ((i / 3 | 0) - 1) * .9, .8, 0, 1, i % 4, GR[3]); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(.22, 2.4, .22, a * 1.5, 1.9, b * 1.5, GR[0]); m.box(3.6, .25, 3.6, 0, 3.2, 0, GR[2]); m.pop();
      lamp(m, 21, -6, 7, -H90); lamp(m, -22, 20, 7, .8); lamp(m, 30.5, 11.5, 6.5, H90);
      /* flower and archanai sellers outside the gopuram */
      stall(m, 29.4, 12.6, H90 + .2, 'flower', '#d98a2a'); stall(m, 29.6, -.6, H90 - .2, 'flower', '#3f8f5a');
    },
    signs: [['அறுபடை வீடு முருகன் திருக்கோயில்', 4, .46, -8, 3.5, -23.27, PI, '#8f8b83', '#fff7dc']]
  });

  /* ================= Ratnagiriswarar Temple: mapped outline; five-storey gopuram in the west wall on 6th Cross Street (read: faces west, five tiers, about 40 ft, 1992) =================
     axes are plain east and south about (-88, 4627); towers over the sanctums stand where the plan suggests (guess) */
  BN.part('ratnagiri', {
    x: -88, z: 4627, ry: 0, lm: ['Ratnagiriswarar Temple', 'இரத்தினகிரீஸ்வரர் கோயில்', 'Besant Nagar’s Shiva temple, begun by its first residents in 1968.', 60], hide: [[-84.6, 4629.2]],
    make(m, K) {
      const R = [[21.7, -5.2], [25.1, -6.3], [21, -18.6], [15.3, -16.7], [16.3, -13.6], [-.5, -8.2], [-1.1, -9.9], [-20.3, -3.7], [-20, -2.8], [-22.9, -2.3], [-22.7, 20.2], [-8.6, 19.1], [-12, 9], [.3, 5], [3.6, 15.1], [6.7, 14.1], [7.4, 11.8], [9.5, 10.2], [11.9, 10.2], [14, 11.8], [26, 7.9]], Hh = 5.2;
      K.cMass(m, R, 0, Hh, '#efe9da'); K.cMass(m, K.cGrow(R, .22), Hh, .3, '#d9cfb4'); striped(m, K, R, Hh, L => L > 22 && L < 23);
      /* west front: the gopuram stands in the wall; stripes either side, nandis on the parapet */
      m.push(-22.8, 0, 8.95, -H90 + .009); for (const s of [-1, 1]) { for (let j = 0; j < 4; j++) m.box(.95, Hh - .5, .06, s * (4.6 + j * 1.9), (Hh - .5) / 2, .03, '#a3303a'); m.box(7.4, .3, .34, s * 7.6, Hh - .15, .05, '#d9cfb4'); m.box(7.4, .5, .1, s * 7.6, .25, .05, '#8d867a'); for (const u of [5, 8, 10.6]) { m.box(.9, .5, .5, s * u, Hh + .55, -.3, '#e9e2cf'); m.ball(.3, s * u, Hh + 1, -.1, '#e9e2cf', 0, 0); } } m.pop();
      m.push(-20.5, 0, 8.95, -H90); gop(m, K, 7.2, 4.7, 12.2, 5, 0); m.pop(); m.box(.2, 2.6, 1.1, -22.95, 1.3, 8.4, '#5a3a22'); m.box(.2, 2.6, 1.1, -22.95, 1.3, 9.5, '#6a4528'); m.ball(.09, -23.4, 3.4, 8.95, '#ffe2a0', 1.8, 0);
      /* towers over the sanctums: Swami five storeys, Ambal three, Rama two (counts read) */
      const tw = (x, z, a, n, c) => { m.push(x, 0, z); let y = Hh + .3, w = a; for (let i = 0; i < n; i++) { const h = Math.max(1.1, a * .34 - i * .12); storeyS(m, K, w, y, h, [TC.cream, TC.yel, TC.pink, TC.lav, TC.mint][(i + c) % 5]); y += h; w *= .8; } m.cyl(w * .42, w * .48, .5, 0, y + .25, 0, TC.cream, 8); K.cDome(m, [[w * .5, 0], [w * .62, w * .15], [w * .56, w * .4], [w * .34, w * .62], [w * .1, w * .74]], 8, 0, y + .5, 0, TC.teal); K.cDome(m, [[.18, 0], [.1, .1], [.2, .3], [.08, .5], [.01, .9]], 8, 0, y + .5 + w * .74, 0, '#d9ab45'); m.pop(); };
      tw(14, -4, 5.6, 5, 0); tw(4, 1, 3.8, 3, 2); tw(20, 3, 3.2, 2, 1);
      /* a flower seller's low table by the door; lamp */
      m.push(-23.25, 0, 14.5, -H90); m.box(1.4, .4, .5, 0, .2, 0, '#7a6248'); for (let i = 0; i < 4; i++) { m.cyl(.17, .14, .14, -.5 + i * .34, .47, 0, '#9a8f7c', 8); m.ball(.15, -.5 + i * .34, .56, 0, ['#e8902a', '#f4efe2', '#d9456a', '#f0c62e'][i], 0, 0); } m.pop(); lamp(m, -23.1, 2.5, 6.5, -H90);
    },
    after(o, K) { const r = K.cRing(-84.6, 4629.2, 0); if (r) K.cSolid(r); },
    signs: [['ஸ்ரீ இரத்தினகிரீஸ்வரர் திருக்கோயில்', 5.6, .5, -23.08, 4.3, 15.6, -H90, '#f3efe2', '#7a1f24']]
  });

  /* ================= Varasiddhi Vinayakar Koil: the north-west end of a long mapped block facing Besant Avenue Road, hall for music behind it (read) =================
     local +z is the street front (north-west); the look of the front is a guess of the ordinary kind */
  BN.part('varasiddhi', {
    x: -93.45, z: 4200.95, ry: Math.atan2(-.856, -.518), lm: ['Varasiddhi Vinayakar Koil', 'வரசித்தி விநாயகர் கோயில்', 'Ganesha opposite the bus terminus; concerts every Vinayaka Chaturthi.', 60], hide: [[-66.7, 4217.1]],
    solids: [[0, -31.25, 25.4, 62.5], [-9, 3.2, 2.4, 2], [9.4, 3.2, 2.4, 2]],
    make(m, K) {
      const Wd = 25.4, C = '#efe9da';
      /* temple: striped walls, pillared front hall with Ganesha over the door, tower behind */
      m.box(Wd, 5, 26, 0, 2.5, -13, C); m.box(Wd + .5, .3, 26.4, 0, 5.15, -13, '#d9cfb4'); for (const s of [-1, 1]) { m.push(s * Wd / 2, 0, -13, s * H90); for (let j = 0; j < 14; j += 2) m.box(.93, 4.5, .06, -13 + (j + .5) * 1.86, 2.25, .03, '#a3303a'); m.pop(); }
      for (let j = 0; j < 13; j++) if (Math.abs(j - 6) > 2) m.box(.98, 4.5, .06, -Wd / 2 + (j + .5) * Wd / 13, 2.25, .03, '#a3303a');
      m.box(9, 5.6, 3, 0, 2.8, .6, '#e3d6b0'); for (const x of [-4, -1.9, 1.9, 4]) { m.box(.5, 4.6, .5, x, 2.3, 2.1, TC.slate); m.box(.7, .3, .7, x, 4.45, 2.1, TC.gold); m.box(.66, .6, .66, x, .3, 2.1, '#51606e'); } m.box(9.6, .4, 3.6, 0, 4.8, 1.1, TC.gold); m.box(9.9, .25, 3.9, 0, 5.1, 1.1, TC.red); m.box(3.2, 3.4, .16, 0, 1.7, 2.15, '#1d1614'); for (let j = 0; j < 9; j++) m.box(.05, 3.4, .05, (j - 4) * .38, 1.7, 2.3, '#b89a3a'); steps(m, 5, 3, 0, 0, 2.4, .15, .3);
      m.box(3.6, 2.4, .2, 0, 6.5, .9, '#2f4d6a'); K.cFig(m, 0, 5.3, 1.3, 2.1, 0, 1, 1, '#d98a4a'); for (const s of [-1, 1]) { K.cFig(m, s * 1.2, 5.3, 1.3, 1.3, 0, 1, 0, s < 0 ? '#c9786a' : '#6f9fc0'); kuta(m, K, s * 4, 5.2, 1.1, 1.4, 2.8, TC.teal); } sala(m, 0, 7.7, .9, 4, 1.4, 2.4, TC.mar); m.ball(.09, 0, 4.4, 2.5, '#ffe2a0', 1.8, 0);
      m.push(0, 0, -14); let y = 5.3, w = 5.6; for (let i = 0; i < 2; i++) { storeyS(m, K, w, y, 1.9 - i * .3, i ? TC.pink : TC.yel); y += 1.9 - i * .3; w *= .76; } m.cyl(w * .42, w * .48, .5, 0, y + .25, 0, TC.cream, 8); K.cDome(m, [[w * .5, 0], [w * .62, w * .15], [w * .56, w * .4], [w * .34, w * .62], [w * .1, w * .74]], 8, 0, y + .5, 0, TC.sky); K.cDome(m, [[.18, 0], [.1, .1], [.2, .3], [.08, .5], [.01, .9]], 8, 0, y + .5 + w * .74, 0, '#d9ab45'); m.pop();
      /* hall behind: taller, plain, sheet roof, high windows */
      m.box(Wd, 8.6, 36.5, 0, 4.3, -44.25, '#e6dfcc'); K.hip(m, Wd + .8, 37, 1.6, 0, 8.6, -44.25, '#8fa3a8', 30); for (const s of [-1, 1]) { m.push(s * Wd / 2, 0, -44.25, s * H90); for (let j = 0; j < 7; j++) { m.box(2.2, 1.5, .08, (j - 3) * 4.8, 6, .04, '#3d4a52', .25); m.box(2.6, .14, .3, (j - 3) * 4.8, 5.15, .12, '#d9cfb4'); } m.box(2, 2.6, .08, 12, 1.3, .04, '#5a4632'); m.pop(); }
      /* front yard: flower sellers either side of the steps, shoe rack, lamp */
      stall(m, -9, 3.2, 0, 'flower', '#d98a2a'); stall(m, 9.4, 3.2, 0, 'flower', '#3f7fb0'); m.box(1.6, 1, .4, 5.6, .5, 1.1, '#6a5a48'); for (let i = 0; i < 3; i++) m.box(1.5, .03, .36, 5.6, .25 + i * .32, 1.15, '#3a3028'); lamp(m, -11.6, 5.4, 6.5, 0);
    },
    signs: [['ஸ்ரீ வரசித்தி விநாயகர் திருக்கோயில்', 6.2, .56, 0, 5.62, 2.95, 0, '#f3efe2', '#7a1f24']]
  });

  /* ================= street shrines: places named in the map data with no outline; each stands just behind the footpath of its street, facing it (looks are the ordinary kind, a guess) ================= */
  const small = (key, x, z, ry, kind, name) => BN.part('shrine-' + key, {
    x, z, ry, solids: [[0, -.4, 3.2, 3.6]],
    make(m, K) { const a = kind === 'amman', c = a ? ['#e9d37a', '#c8483a', '#2f9f96'] : ['#efe9da', '#d98a2a', '#6fb0d8'];
      m.box(3.2, .5, 3.6, 0, .25, -.4, '#8d867a'); steps(m, 1.4, 2, 0, 0, 1.4, .25, .28); m.box(2.4, 2.5, 2.4, 0, 1.75, -.8, c[0]); for (const s of [-1, 1]) { m.box(.24, 2.5, .24, s * 1.1, 1.75, .9, c[1]); for (let j = 0; j < 3; j += 2) m.box(.8, 2.4, .05, s * 1.21, 1.75, -1.6 + j * .8 + .4, '#a3303a', 0, 0, H90); }
      m.box(1.2, 1.9, .1, 0, 1.45, .42, '#1d1614'); m.box(.9, 1.2, .08, 0, 1.3, .36, '#ffd98a', .9); K.cFig(m, 0, .75, .1, 1, 0, 1, a ? 2 : 1, a ? '#2a2a2a' : '#4a4038'); for (let j = 0; j < 5; j++) m.box(.03, 1.9, .03, (j - 2) * .26, 1.45, .5, '#b89a3a');
      m.box(2.9, .2, 3.6, 0, 3.1, -.3, c[1]); m.box(2.7, .16, 3.4, 0, 3.28, -.3, TC.cream); kuta(m, K, 0, 3.3, -.8, 1.5, 2.6, c[2], c[0]); for (const s of [-1, 1]) K.cFig(m, s * .95, 3.36, .9, .7, 0, 1, a ? 3 : 0, a ? '#c9463a' : '#d9b45e');
      if (a) { m.cyl(.03, .03, 2.2, 1.9, 1.1, 1, '#3a3a3a', 5); for (const s of [-1, 0, 1]) m.box(.03, .5, .03, 1.9 + s * .16, 2.4, 1, '#3a3a3a'); m.box(.36, .03, .03, 1.9, 2.18, 1, '#3a3a3a'); for (let j = 0; j < 6; j++) m.box(.1, .12, .1, -.6 + j * .24, 2.95, 1, j % 2 ? '#f0c62e' : '#e8902a'); }
      else { m.cyl(.16, .2, .5, -1.9, .25, .9, '#8d867a', 8); m.ball(.3, -1.9, .75, .9, '#3a332c', 0, 0); }
      m.ball(.07, 0, 2.75, 1, '#ffe2a0', 1.8, 0); m.cyl(.1, .14, .1, .5, .55, 1.3, '#b08a3a', 8); m.ball(.05, .5, .66, 1.3, '#ffb84a', 2, 0); },
    signs: [[name, 2.2, .3, 0, 2.85, 1.03, 0, kind === 'amman' ? '#e9d37a' : '#f3efe2', '#7a1f24']]
  });
  small('omsakthi', -698.2, 5048.8, -.15, 'vinayagar', 'ஸ்ரீ ஓம் சக்தி விநாயகர்'); small('selva', -631.6, 4434.1, 1.432, 'vinayagar', 'ஸ்ரீ செல்வ விநாயகர்');
  small('mariyamman', -656.3, 4677.9, -1.681, 'amman', 'ஸ்ரீ முத்து மாரியம்மன்'); small('mundakanni', -352.5, 4760.8, -1.701, 'amman', 'ஸ்ரீ முண்டகக்கண்ணி அம்மன்');
})();
