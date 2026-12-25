/* The edge of the map, and a few solid things the player used to ride through. */
for (const e of EDGES) e.out = !!(CITY.edges[e.i][4] & 16); /* beyond the barrier: drawn, never used */
{
  /* metal sheet hoarding across every street that leaves the map */
  const m = new Maker(), S = { p: [], u: [], n: [] }; for (const [x, z, dx, dz, w] of CITY.ends || []) {
    const W = w + 3.4, a = Math.atan2(dx, dz), n = Math.round(W / 1.1), b = W / n; solid(x, z, W, .5, a); m.push(x, 0, z, a);
    for (let i = 0; i < n; i++) { const u = (i + .5) * b - W / 2; m.box(b - .03, 2.05, .05, u, 1.2, 0, i % 2 ? '#2f6288' : '#3a7199'); m.box(b - .03, .2, .06, u, 1.75, 0, '#dfe3e2'); m.box(b, .3, .07, u, 2.4, 0, i % 2 ? '#d8d6cf' : '#b3251b'); m.box(b, .28, .34, u, .14, 0, i % 2 ? '#d9b52a' : '#2a2928'); if (i) m.box(.07, 2.5, .09, u - b / 2, 1.25, .05, '#8a8f92'); } m.pop();
    const c = Math.cos(a), s = Math.sin(a), hw = Math.min(2.1, W * .32); for (const f of [-1, 1]) { const q = (u, y) => { S.p.push(x + c * u * -f + s * f * .1, y, z - s * u * -f + c * f * .1); S.n.push(s * f, 0, c * f); }; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { q(-u * hw, 1.02 + v * 1.18); S.u.push((u + 1) / 2, v); } }
  }
  if (S.p.length) {
    scene.add(m.mesh()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2));
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 180; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const paint = () => { const c = cv.getContext('2d'); c.fillStyle = '#f2c21a'; c.fillRect(0, 0, 640, 180); c.lineWidth = 10; c.strokeStyle = '#191919'; c.strokeRect(8, 8, 624, 164); c.fillStyle = '#191919'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 66px "Anek Tamil",sans-serif'; c.fillText('END OF MAP', 320, 62, 590); c.font = '600 40px "Anek Tamil",sans-serif'; c.fillText('சாலை மூடப்பட்டுள்ளது', 320, 128, 590); t.needsUpdate = true; }; paint(); document.fonts.load('800 40px "Anek Tamil"', 'சாலை').then(paint, () => { });
    const b = new THREE.Mesh(g, std({ map: t, side: THREE.DoubleSide }, { key: 'brd', frag: 'pR=.45;totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.5+uHead*.0);' })); b.frustumCulled = false; scene.add(b);
  }
  /* the foot of the raised railway, where it comes down to the ground */
  const o = {}; for (let s = 5; s < MRTS.len; s += 10) { along(MRTS, s, o); if (o.y > .25 && o.y < 3.3) solid(o.x, o.z, MRTS.w + .7, 10.4, Math.atan2(o.dx, o.dz)); }
}
