/* Buildings modelled in Blender (assets/b/NAME.bin): fetched when the rider comes near, small parts drawn only close up and never on Low.
   B3D.put('ripon', {x, z, ry, mat}) : same place and turn as place() in models.js; local +z looks at the street */
const B3D = {
  L: [], busy: 0, far: 1800, near: { Low: 0, Medium: 130, High: 210 }, lit: { egmore: 2.4 },
  put(n, b, y = 0) { this.L.push({ n, x: b.x, z: b.z, ry: b.ry || 0, y, s: 0, mat: b.mat }); },
  tick() { if (this.busy) return; let b = null, d = this.far; for (const o of this.L) { const q = Math.hypot(o.x - cam.position.x, o.z - cam.position.z); if (!o.s && !(o.wait > U.uT.value) && q < d) { d = q; b = o; } } if (b) { b.s = this.busy = 1; this.load(b).catch(e => { b.s = 0; b.wait = U.uT.value + 20; console.warn('building ' + b.n, e.message); }).finally(() => { this.busy = 0; if (!b.wait) this.tick(); }); } },
  async load(o) {
    const g = await loadMesh(`assets/b/${o.n}.bin`), u = g.userData, all = g.index.count, c = u.coarse || all; g.computeBoundingSphere(); g.computeBoundingBox();
    if (this.lit[o.n]) { /* lamps on inside at night: the darkest paint is what lies behind the windows and arches */ const C = g.attributes.color, w = g.attributes.glow; for (let i = 0; i < w.count; i++) if (w.array[i] === 0 && C.getX(i) < .05 && C.getY(i) < .034 && C.getZ(i) < .03) w.array[i] = this.lit[o.n]; }
    const m = new THREE.Mesh(g, o.mat || propMat), r = g.boundingSphere.radius * .6; m.castShadow = m.receiveShadow = true; m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry; m.updateMatrix(); m.matrixAutoUpdate = false;
    m.onBeforeRender = (R, S, k) => { g.setDrawRange(0, tier !== 'Low' && Math.hypot(o.x - k.position.x, o.z - k.position.z) - r < B3D.near[tier] ? all : c); }; m.onBeforeShadow = () => g.setDrawRange(0, c);
    if (o.mat) for (let i = 0; i < 400 && !Post.warm(o.mat, m); i++) await new Promise(r => setTimeout(r, 25)); /* its own paint: shown once the shader is ready */
    scene.add(m); m.updateMatrixWorld(true); o.m = m; if (typeof sun2 !== 'undefined') sun2.shadow.needsUpdate = true;
  }
};
setInterval(() => B3D.tick(), 700);
