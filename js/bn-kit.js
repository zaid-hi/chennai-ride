/* Besant Nagar kit: lets each part of the neighbourhood live in its own file.
   BN.part('name', { x, z, ry, r, lm, make(m, K), after(o, K) })
     x, z, ry  where it stands, in game metres (x east, z south, ry about the vertical; local +z is the front)
     lm        optional [name, Tamil name, one line fact, radius]: shows it on the map and in the welcome line
     make      draws it with the Maker m (m.box, m.cyl, m.ball, m.dome, m.push/pop) and the helpers in K (= KIT)
     solids    optional [[u, v, w, d], ...] boxes in the part's own axes that stop vehicles
     hide      optional [[x, z], ...] game positions whose plain mapped building should be removed
     signs     optional [[text, w, h, x, y, z, ry, background, ink], ...] lettered boards in the part's own axes */
const BN = {
  parts: {}, pages: [],
  /* a place for one board on a lettering sheet (1024 x 2048, another is started when one is full). The same board asked for twice is painted once */
  cell(text, w, h, bg, ink, edge) {
    const key = [text, bg, ink, edge, (w / h).toFixed(1)].join('|'), n = text.split('\n').length, H = [64, 96, 128][Math.min(n, 3) - 1], W = Math.min(512, Math.max(40, Math.round(H * w / h / 8) * 8)); let P;
    for (P of BN.pages) if (P.at.has(key)) return P.at.get(key);
    const fit = P => { let r = P.rows.find(r => r.h === H && r.x + W <= 1024); if (!r && P.y + H <= 2048) { P.rows.push(r = { h: H, x: 0, y: P.y }); P.y += H; } return r; };
    let r; P = BN.pages.find(q => r = fit(q)); if (!P) {
      const c = document.createElement('canvas'); const S = typeof PHONE !== 'undefined' && PHONE ? .5 : 1; c.width = 1024 * S; c.height = 2048 * S; c.getContext('2d').scale(S, S); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      P = { c, g: c.getContext('2d'), t, at: new Map(), rows: [], y: 0, m: std({ map: t }, { key: 'bnsign', vhead: 'attribute float aLt;varying float vLt;', vert: 'vLt=aLt;', fhead: 'varying float vLt;', frag: MATS.board(.6, .06) + 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vLt;' }) }; BN.pages.push(P); r = fit(P);
    }
    const q = { P, x: r.x, y: r.y, W, H, text, bg, ink, edge }; r.x += W; P.at.set(key, q); BN.paint(q); P.t.needsUpdate = true; return q;
  },
  paint(q) {
    const g = q.P.g, L = q.text.split('\n'), n = L.length, m = n > 1 ? 7 : 4; g.fillStyle = q.bg; g.fillRect(q.x, q.y, q.W, q.H); if (q.edge) { g.strokeStyle = q.edge; g.lineWidth = 3; g.strokeRect(q.x + 3.5, q.y + 3.5, q.W - 7, q.H - 7); }
    g.fillStyle = q.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = (q.H - m * 2) / n;
    L.forEach((t, i) => { let f = Math.round(lh * (n > 1 ? .8 : .78)); do g.font = `700 ${f}px "Anek Tamil","Noto Sans Tamil","Nirmala UI",Arial,sans-serif`; while (g.measureText(t).width > q.W - 14 && --f > 9); g.fillText(t, q.x + q.W / 2, q.y + m + lh * (i + .5) + 1); });
  },
  /* lettered boards, as in "signs" below. One mesh for each sheet used, however many boards. A text may have up to three lines (\n).
     Two more optional values: glow at night (0 to 1.5) and the colour of a thin border */
  letters(o, L) {
    const by = new Map();
    for (const [text, w, h, x, y, z, ry = 0, bg = '#f3f1ea', ink = '#20201e', lit = 0, edge = ''] of L) {
      const q = BN.cell(text, w, h, bg, ink, edge), c = Math.cos(ry), s = Math.sin(ry); let B = by.get(q.P); if (!B) by.set(q.P, B = { p: [], n: [], u: [], l: [], ix: [] }); const k = B.p.length / 3;
      for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { B.p.push(x + a * w * c, y + b * h, z - a * w * s); B.n.push(s, 0, c); B.u.push((q.x + .5 + (a + .5) * (q.W - 1)) / 1024, 1 - (q.y + .5 + (.5 - b) * (q.H - 1)) / 2048); B.l.push(lit); } B.ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    for (const [P, B] of by) { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(B.p, 3)); g.setAttribute('normal', F(B.n, 3)); g.setAttribute('uv', F(B.u, 2)); g.setAttribute('aLt', F(B.l, 1)); g.setIndex(B.ix); const q = new THREE.Mesh(g, P.m); q.receiveShadow = true; q.matrixAutoUpdate = false; o.add(q); }
    o.updateMatrixWorld(true);
  },
  part(n, d) {
    BN.parts[n] = d; if (BN.preview) return null; const K = KIT, ry = d.ry || 0;
    for (const h of d.hide || []) K.cRing(h[0], h[1]);
    const o = K.place(d.x, d.z, ry, m => d.make(m, K));
    for (const s of d.solids || []) K.cBlock({ x: d.x, z: d.z, ry }, ...s);
    if (d.signs) BN.letters(o, d.signs); if (d.lm) K.at(d.lm[0], d.lm[1], d.lm[2], d.x, d.z, d.lm[3] || 70); if (d.after) d.after(o, K); return o;
  }
};
/* the Tamil web font may arrive after the boards were painted: paint them once more */
if (typeof document !== 'undefined' && document.fonts) document.fonts.load('700 40px "Anek Tamil"', 'டீ கடை A').then(() => { for (const P of BN.pages) { for (const q of P.at.values()) BN.paint(q); P.t.needsUpdate = true; } }).catch(() => { });
