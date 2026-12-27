/* Buildings modelled in Blender (assets/b/NAME.bin): fetched when the rider comes near, small parts drawn only close up and never on Low.
   B3D.put('ripon', {x, z, ry, mat}) : same place and turn as place() in models.js; local +z looks at the street */
const B3D = {
  L: [], busy: 0, far: 1800, near: { Low: 0, Medium: 130, High: 210 },
  put(n, b, y = 0) { this.L.push({ n, x: b.x, z: b.z, ry: b.ry || 0, y, s: 0, mat: b.mat }); },
  tick() { if (this.busy) return; let b = null, d = this.far; for (const o of this.L) { const q = Math.hypot(o.x - cam.position.x, o.z - cam.position.z); if (!o.s && !(o.wait > U.uT.value) && q < d) { d = q; b = o; } } if (b) { b.s = this.busy = 1; this.load(b).catch(e => { b.s = 0; b.wait = U.uT.value + 20; console.warn('building ' + b.n, e.message); }).finally(() => { this.busy = 0; if (!b.wait) this.tick(); }); } },
  async load(o) {
    const g = await loadMesh(`assets/b/${o.n}.bin`), u = g.userData, all = g.index.count, c = u.coarse || all; g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, o.mat || propMat), r = g.boundingSphere.radius * .6; m.castShadow = m.receiveShadow = true; m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry; m.updateMatrix(); m.matrixAutoUpdate = false;
    m.onBeforeRender = (R, S, k) => { g.setDrawRange(0, tier !== 'Low' && Math.hypot(o.x - k.position.x, o.z - k.position.z) - r < B3D.near[tier] ? all : c); }; m.onBeforeShadow = () => g.setDrawRange(0, c);
    scene.add(m); m.updateMatrixWorld(true); o.m = m; if (typeof sun2 !== 'undefined') sun2.shadow.needsUpdate = true;
  }
};
setInterval(() => B3D.tick(), 700);
