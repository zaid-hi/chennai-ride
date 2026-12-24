/* The city: map data, streets, buildings, trees, sea, sky, time of day and rain.
   Metres everywhere. x = east, z = south, y = up. */
const LON0 = 80.268, LAT0 = 13.0385, KX = 108450, KY = 110610;
const geo = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KY];
const BX = CITY.box.map(v => v / 10), CH = CITY.ch;               // west, south, east, north (north positive)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const lin = h => new THREE.Color(h).convertSRGBToLinear();

/* ---------- shared look: every material gets headlights, night glow and wetness ---------- */
const U = { uT: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uHP: { value: new THREE.Vector3() }, uHD: { value: new THREE.Vector3(0, 0, 1) }, uHead: { value: 0 }, uSky: { value: new THREE.Color() } };
const HASH = `float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`;
/* haze is mixed in before the film look, so it matches the sky */
for (const k of ['lambert', 'basic']) { const L = THREE.ShaderLib[k]; L.fragmentShader = L.fragmentShader.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n#include <tonemapping_fragment>'); }
function patch(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uT;varying vec3 vWP;' + (o.vhead || '') + '\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;
        #endif
        vWP=(modelMatrix*wq).xyz;`);
    s.fragmentShader = `uniform float uT,uNight,uWet,uHead;uniform vec3 uHP,uHD,uSky;varying vec3 vWP;${HASH}
      vec3 headL(vec3 p){vec3 d=p-uHP;float l=length(d);float c=dot(d/l,uHD);return vec3(1.,.9,.7)*uHead*smoothstep(.86,.985,c)*2.6/(1.+l*l*.0035)*smoothstep(75.,20.,l);}
      ` + (o.fhead || '') + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.frag || ''))
      .replace('#include <envmap_fragment>', '#include <envmap_fragment>\noutgoingLight+=diffuseColor.rgb*headL(vWP);' + (o.last || ''));
  };
  mat.customProgramCacheKey = () => o.key || 'plain';
  return mat;
}
const flat = (o, order) => { o.material.depthTest = o.material.depthWrite = false; o.renderOrder = order; o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; return o; };
/* props, vehicles, landmarks: vertex colour + a glow amount that switches on at night */
const propLook = {
  key: 'prop', vhead: 'attribute float glow;varying float vG;', vert: 'vG=glow;', fhead: 'varying float vG;',
  frag: 'totalEmissiveRadiance+=vColor*vG*(.12+uNight*1.7);'
};
const newProp = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), propLook), propMat = newProp(), instMat = newProp(), lampMat = newProp();

/* ---------- small mesh builder used for everything hand made ---------- */
class Maker {
  constructor() { this.p = []; this.c = []; this.g = []; this.m = new THREE.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  add(g, x, y, z, col, glow = 0, rx = 0, ry = 0, rz = 0) {
    const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position, c = lin(col), v = new THREE.Vector3();
    const M = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); this.g.push(glow); }
    return this;
  }
  box(w, h, d, x, y, z, col, glow, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, col, glow, rx, ry, rz); }
  cyl(rt, rb, h, x, y, z, col, seg = 8, glow, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, col, glow, rx, ry, rz); }
  ball(r, x, y, z, col, glow, d = 1) { return this.add(new THREE.IcosahedronGeometry(r, d), x, y, z, col, glow); }
  dome(r, x, y, z, col, sq = 1, glow) { const g = new THREE.SphereGeometry(r, 12, 6, 0, 6.2832, 0, 1.5708); g.scale(1, sq, 1); return this.add(g, x, y, z, col, glow); }
  /* side profile [z,y,...] stretched across a width */
  prism(pts, w, x, y, z, col, glow, ry = 0) {
    const s = new THREE.Shape(); for (let i = 0; i < pts.length; i += 2) s[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2);
    return this.add(g, x, y, z, col, glow, 0, ry, 0);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1)); g.computeVertexNormals(); return g;
  }
  mesh() { const m = new THREE.Mesh(this.geo(), propMat); m.castShadow = m.receiveShadow = true; return m; }
}

/* ---------- roads: graph and lookup ---------- */
const EDGES = CITY.edges.map((e, i) => {
  const p = e[6], n = p.length / 2, x = new Float32Array(n), z = new Float32Array(n), cum = new Float32Array(n);
  for (let k = 0; k < n; k++) { x[k] = p[k * 2] / 10; z[k] = -p[k * 2 + 1] / 10; if (k) cum[k] = cum[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1]); }
  return { i, a: e[0], b: e[1], c: e[2], nm: e[3], ow: !!(e[4] & 1), br: !!(e[4] & 2), fly: !!(e[4] & 4), w: e[5] / 10, x, z, cum, n, len: cum[n - 1], h: e[7] ? e[7].map(v => v / 10) : null };
});
const NODES = [];
for (const e of EDGES) { (NODES[e.a] = NODES[e.a] || []).push([e, 1]); (NODES[e.b] = NODES[e.b] || []).push([e, -1]); }
const GC = 60, RG = new Map(), gk = (x, z) => Math.floor(x / GC) * 4096 + Math.floor(z / GC);
for (const e of EDGES) for (let k = 0; k < e.n - 1; k++) {
  const seen = new Set(), L = e.cum[k + 1] - e.cum[k], st = Math.ceil(L / 30) || 1;
  for (let q = 0; q <= st; q++) { const key = gk(lerp(e.x[k], e.x[k + 1], q / st), lerp(e.z[k], e.z[k + 1], q / st)); if (!seen.has(key)) { seen.add(key); RG.has(key) ? RG.get(key).push(e, k) : RG.set(key, [e, k]); } }
}
/* closest road; score is distance beyond the kerb so wide roads win. y picks the flyover deck or the street below */
function nearRoad(x, z, y = null, maxC = 5, rings = 1) {
  let best = null, bs = 1e9; const cx = Math.floor(x / GC), cz = Math.floor(z / GC);
  for (let i = -rings; i <= rings; i++) for (let j = -rings; j <= rings; j++) {
    const L = RG.get((cx + i) * 4096 + cz + j); if (!L) continue;
    for (let q = 0; q < L.length; q += 2) {
      const e = L[q], k = L[q + 1]; if (e.c > maxC) continue;
      const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t), h = e.h ? lerp(e.h[k], e.h[k + 1], t) : 0;
      if (y !== null && Math.abs(h - y) > 1.7) continue;
      const s = d - e.w / 2; if (s < bs) { bs = s; best = { e, k, t, d, h, s: e.cum[k] + t * Math.sqrt(l2), out: s, dx, dz }; }
    }
  }
  return best;
}
function along(e, s, o) {
  s = clamp(s, 0, e.len); let lo = 0, hi = e.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; e.cum[m] <= s ? lo = m : hi = m; }
  const L = e.cum[lo + 1] - e.cum[lo] || 1, t = (s - e.cum[lo]) / L;
  o.x = lerp(e.x[lo], e.x[lo + 1], t); o.z = lerp(e.z[lo], e.z[lo + 1], t); o.dx = (e.x[lo + 1] - e.x[lo]) / L; o.dz = (e.z[lo + 1] - e.z[lo]) / L;
  o.y = e.h ? lerp(e.h[lo], e.h[lo + 1], t) : 0; o.sl = e.h ? (e.h[lo + 1] - e.h[lo]) / L : 0; return o;
}

/* ---------- flat ground: painted in order, so nothing flickers ---------- */
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 120, 900);
const baseGround = flat(new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), patch(new THREE.MeshLambertMaterial({ color: lin('#96816a') }), {
  key: 'base', frag: `float g=ns(vWP.xz*.35)*.5+ns(vWP.xz*1.7)*.3+ns(vWP.xz*.02)*.5;diffuseColor.rgb*=.62+.5*g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.06),smoothstep(.72,1.,ns(vWP.xz*.06+9.))*.6);diffuseColor.rgb*=1.-uWet*.4;`
})), -50); scene.add(baseGround); baseGround.matrixAutoUpdate = true;

const AREAS = CITY.areas.map(a => { const r = a.slice(1).map(q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(new THREE.Vector2(q[i] / 10, q[i + 1] / 10)); return o; }); const b = new THREE.Box2().setFromPoints(r[0]); return { t: a[0], r, b }; });
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
function areaAt(x, z) {
  let f = -1; const y = -z; if (x > BX[2]) return 0;
  for (const a of AREAS) { if (x < a.b.min.x || x > a.b.max.x || y < a.b.min.y || y > a.b.max.y) continue; if (inRing(a.r[0], x, y) && !a.r.slice(1).some(h => inRing(h, x, y))) { if (a.t < 2) return a.t; f = a.t; } }
  return f;
}
const waterMat = patch(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), {
  key: 'water', last: `vec3 V=normalize(cameraPosition-vWP);vec2 q=vWP.xz;
  float a=ns(q*.22+uT*.35)+ns(q*.5-uT*.5)*.6+ns(q*1.6+uT*.9)*.3;float fr=pow(1.-max(V.y,0.),3.);
  outgoingLight=mix(outgoingLight*(.7+.35*a),mix(uSky,diffuseColor.rgb*2.2*(1.-uNight*.8),.45),clamp(fr*.75+.05,0.,.7));
  outgoingLight+=uSky*smoothstep(1.45,1.62,a)*.3;`
});
{
  const cols = { 0: '#1c6f86', 1: '#4d6b4e', 2: '#cda970', 3: '#6f9440', 4: '#4c6b2c', 5: '#a7a05c', 6: '#a99c8c' }, by = {};
  for (const a of AREAS) (by[a.t] = by[a.t] || []).push(a);
  const grass = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'grass', frag: 'diffuseColor.rgb*=.72+.36*ns(vWP.xz*.5)+.2*ns(vWP.xz*3.);diffuseColor.rgb*=1.-uWet*.3;' });
  const mk = (ts, mat, ord) => {
    const p = [], c = [], nrm = [];
    const quad = (x0, z0, x1, z1, col) => { for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { p.push(x, 0, z); c.push(col.r, col.g, col.b); nrm.push(0, 1, 0); } };
    for (const t of ts) {
      const col = lin(cols[t]); if (t === 0) quad(BX[2] - 2, -BX[3] - 3000, BX[2] + 6000, -BX[1] + 3000, col);
      for (const a of by[t] || []) { const v = a.r.flat(); for (const f of THREE.ShapeUtils.triangulateShape(a.r[0], a.r.slice(1))) for (const k of f) { p.push(v[k].x, 0, -v[k].y); c.push(col.r, col.g, col.b); nrm.push(0, 1, 0); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    mat.side = THREE.DoubleSide; scene.add(flat(new THREE.Mesh(g, mat), ord));
  };
  mk([2, 6, 5, 3, 4], grass, -49); mk([0, 1], waterMat, -48);
}

/* ribbons along the streets */
const roadMat = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
  key: 'road', vhead: 'attribute vec4 aR;attribute vec2 aQ;varying vec4 vR;varying vec2 vQ;', vert: 'vR=aR;vQ=aQ;', fhead: 'varying vec4 vR;varying vec2 vQ;',
  frag: `float x=vR.x,s=vR.y,hw=vR.z,L=vR.w,k0=floor(vQ.x+.5),c=mod(k0,10.),ow=step(9.5,k0);vec2 P=vWP.xz;
  float n=ns(P*.13)*.6+ns(P*.9)*.4,gr=mix(ns(P*11.),.5,clamp((fwidth(P.x)+fwidth(P.y))*9.,0.,1.));
  vec3 r=mix(vec3(.105,.112,.128),vec3(.155,.162,.176),n)*(.88+.2*gr);
  if(c>2.5)r=mix(r,vec3(.2,.19,.175),.25+.35*ns(P*.05));
  float pt=smoothstep(.62,.64,ns(P*.07+31.))*step(c,3.5);r*=1.-pt*.32;
  float e=abs(x)/hw;r=mix(r,vec3(.31,.27,.21),smoothstep(.88,1.02,e+ns(P*.8)*.12-.06)*(c<2.5?.3:.7));
  float w=fwidth(x)+.01,ws=fwidth(s)+.01,m=0.,endD=min(s,L-s);
  if(c<2.5&&hw>0.){
    float on=smoothstep(7.,8.,endD),wear=.55+.45*ns(P*2.3);
    float ed=1.-smoothstep(.06,.06+w,abs(abs(x)-hw+.45));
    float dash=smoothstep(0.,ws,mod(s,9.))*(1.-smoothstep(3.6,3.6+ws,mod(s,9.)));
    float mid=ow>.5?0.:1.-smoothstep(.07,.07+w,abs(abs(x)-.16));if(c>1.5)mid=ow>.5?0.:(1.-smoothstep(.07,.07+w,abs(x)))*dash;
    float ln=ow>.5?1.-smoothstep(.06,.06+w,abs(x)):1.-smoothstep(.06,.06+w,abs(abs(x)-hw*.52));if(c>1.5&&ow<.5)ln=0.;
    vec3 mc=c<1.5&&ow<.5&&mid>.1?vec3(.75,.52,.06):vec3(.68);
    m=max(max(ed*.8,mid),ln*dash)*on*wear;r=mix(r,mc,m);
    if(c<1.5&&vQ.y>.5&&L>45.){float z=smoothstep(3.2,3.2+ws,endD)*(1.-smoothstep(6.2,6.2+ws,endD));float q=mod(x+50.,1.1);r=mix(r,vec3(.7),z*smoothstep(0.,w,q)*(1.-smoothstep(.55,.55+w,q))*wear*step(e,.94));}
  }
  diffuseColor.rgb=r*(1.-uWet*.55);`,
  last: `if(uWet>.01){vec3 V=normalize(cameraPosition-vWP);float fr=pow(1.-clamp(V.y,0.,1.),2.5);float pu=smoothstep(.45,.75,ns(vWP.xz*.25+4.));outgoingLight=mix(outgoingLight,uSky*(.85+.15*ns(vWP.xz*3.+uT*4.)),uWet*fr*(.35+.5*pu));}`
});
const walkMat = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
  key: 'walk', vhead: 'attribute vec4 aR;varying vec4 vR;', vert: 'vR=aR;', fhead: 'varying vec4 vR;',
  frag: `float d=vR.z-abs(vR.x);vec2 P=vWP.xz;vec2 t=fract(P*1.6);float j=smoothstep(.0,.06,t.x)*smoothstep(0.,.06,t.y);
  vec3 r=mix(vec3(.24,.21,.185),vec3(.33,.285,.25),ns(P*.5))*(.8+.2*j);if(vR.z>0.&&d>1.35)r=mod(vR.y,2.4)<1.2?vec3(.62,.58,.5):vec3(.05);diffuseColor.rgb=r*(1.-uWet*.35);`
});
class Ribbon {
  constructor() { this.p = []; this.r = []; this.q = []; this.ix = []; this.n = 0; }
  strip(e, extra = 0, col = 0, y = null) {
    const hw = e.w / 2 + extra, jn = NODES[e.a].length > 2 || NODES[e.b].length > 2 ? 1 : 0;
    for (let k = 0; k < e.n; k++) {
      const [mx, mz] = normalAt(e, k);
      for (const s of [-1, 1]) { this.p.push(e.x[k] + mx * hw * s, y ? y[k] : 0, e.z[k] + mz * hw * s); this.r.push(hw * s, e.cum[k], hw, e.len); this.q.push(e.c + (e.ow ? 10 : 0), jn); }
      if (k) { const a = this.n + k * 2; this.ix.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    }
    this.n += e.n * 2;
  }
  disc(x, z, r, c, y = 0) {
    this.p.push(x, y, z); this.r.push(0, 0, 0.001, 0); this.q.push(c, 0);
    for (let k = 0; k < 14; k++) { this.p.push(x + Math.cos(k / 14 * 6.2832) * r, y, z + Math.sin(k / 14 * 6.2832) * r); this.r.push(0, 0, 0.001, 0); this.q.push(c, 0); this.ix.push(this.n, this.n + 1 + (k + 1) % 14, this.n + 1 + k); }
    this.n += 15;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), nn = new Float32Array(this.n * 3); for (let i = 1; i < nn.length; i += 3) nn[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(this.r, 4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(this.q, 2)); g.setIndex(this.ix);
    mat.side = THREE.DoubleSide; return new THREE.Mesh(g, mat);
  }
}
function normalAt(e, k) {
  const a = Math.max(0, k - 1), b = Math.min(e.n - 1, k + 1), d1x = e.x[k] - e.x[a], d1z = e.z[k] - e.z[a], d2x = e.x[b] - e.x[k], d2z = e.z[b] - e.z[k], l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
  let nx = -(d1z / l1 + d2z / l2), nz = d1x / l1 + d2x / l2; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  const rx = -(k ? d1z / l1 : d2z / l2), rz = k ? d1x / l1 : d2x / l2, m = Math.min(1.6, 1 / Math.max(.4, nx * rx + nz * rz)); return [nx * m, nz * m];
}
const elevated = e => e.fly && Math.max(...e.h) > .3;
{
  const walk = new Ribbon(), road = new Ribbon(), order = EDGES.filter(e => !elevated(e)).sort((a, b) => b.c - a.c);
  for (const e of order) if (e.c <= 2) walk.strip(e, 1.7);
  NODES.forEach(L => { let r = 0, c = 9, x, z; for (const [e, d] of L) if (!elevated(e)) { const k = d > 0 ? 0 : e.n - 1; x = e.x[k]; z = e.z[k]; r = Math.max(r, e.w / 2); c = Math.min(c, e.c); } if (r) { if (c <= 2) walk.disc(x, z, r + 1.6, c); road.disc(x, z, r, c); } });
  for (const e of order) road.strip(e);
  scene.add(flat(walk.mesh(walkMat), -46), flat(road.mesh(roadMat), -44));
}
/* rail lines on the ground, and the raised MRTS line */
const railLine = (pts, w, y) => { const n = pts.length / 2, x = [], z = [], cum = [0]; for (let k = 0; k < n; k++) { x.push(pts[k * 2] / 10); z.push(-pts[k * 2 + 1] / 10); if (k) cum.push(cum[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1])); } return { x, z, cum, n, len: cum[n - 1], w, c: 0, a: 0, b: 0, h: null }; };
const railMat = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), { key: 'rail', vhead: 'attribute vec4 aR;varying vec4 vR;', vert: 'vR=aR;', fhead: 'varying vec4 vR;', frag: `vec3 r=vec3(.17,.14,.12)*(.6+.8*h1(floor(vWP.xz*5.)));if(mod(vR.y,.7)<.25&&abs(vR.x)<1.3)r=vec3(.3,.28,.25);if(abs(abs(vR.x)-.84)<.06)r=vec3(.5,.45,.42);diffuseColor.rgb=r;` });
{ const R = new Ribbon(); for (const r of CITY.rail) if (!r[0]) R.strip(railLine(r[1], 3.6)); scene.add(flat(R.mesh(railMat), -47)); }
let MRTS;
{
  const r = CITY.rail.filter(r => r[0]).map(r => railLine(r[1], 9)).sort((a, b) => b.len - a.len)[0], src = r;
  /* even 20 m steps */
  const n = Math.floor(src.len / 20), x = [], z = [], cum = [], o = {}; for (let k = 0; k <= n; k++) { along(src, k * 20, o); x.push(o.x); z.push(o.z); cum.push(k * 20); }
  MRTS = { x, z, cum, n: n + 1, len: n * 20, w: 9, c: 0, a: 0, b: 0, h: z.map(v => 8.4 * (1 - smooth(4100, 4800, -v))) };
}
/* a raised deck with walls; used by flyovers and the MRTS */
const deckMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'deck', frag: 'diffuseColor.rgb*=.78+.3*ns(vWP.xz*.4+vWP.y*.7);' }); deckMat.side = THREE.DoubleSide;
function deck(E, solid, rail) {
  const p = [], c = [], A = lin('#a8a094'), B = lin('#d9c94a'), K = lin('#33302c');
  const quad = (a, b, d, e, col) => { for (const v of [a, b, d, a, d, e]) { p.push(...v); c.push(col.r, col.g, col.b); } };
  for (const e of E) {
    const hw = e.w / 2 + .35;
    for (let k = 0; k < e.n - 1; k++) {
      const [ax, az] = normalAt(e, k), [bx, bz] = normalAt(e, k + 1), h0 = e.h[k], h1 = e.h[k + 1]; if (h0 + h1 < .1) continue;
      const lo = h => solid && h < 2.4 ? 0 : h - 1.3, P = (m, s, y, w = hw) => m ? [e.x[k + 1] + bx * s * w, y, e.z[k + 1] + bz * s * w] : [e.x[k] + ax * s * w, y, e.z[k] + az * s * w];
      for (const s of [-1, 1]) {
        const r0 = rail * Math.min(1, h0 / .8), r1 = rail * Math.min(1, h1 / .8);
        const inner = hw - .3;
        quad(P(0, s, lo(h0)), P(1, s, lo(h1)), P(1, s, h1 + r1), P(0, s, h0 + r0), A); quad(P(0, s, h0, inner), P(1, s, h1, inner), P(1, s, h1 + r1, inner), P(0, s, h0 + r0, inner), solid && k % 2 ? K : solid ? B : A); quad(P(0, s, h0 + r0), P(1, s, h1 + r1), P(1, s, h1 + r1, inner), P(0, s, h0 + r0, inner), A);
      }
      quad(P(0, -1, lo(h0)), P(1, -1, lo(h1)), P(1, 1, lo(h1)), P(0, 1, lo(h0)), K);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, deckMat); m.castShadow = m.receiveShadow = true; scene.add(m);
}
{
  const F = EDGES.filter(elevated); deck(F, true, .9); deck([MRTS], false, .7);
  const top = new Ribbon(); for (const e of F) top.strip(e, 0, 0, e.h.map(h => h + .02)); const tm = top.mesh(roadMat.clone()); patch2(tm.material, roadMat); tm.receiveShadow = true; scene.add(tm);
  const mt = new Ribbon(), side = s => { const e = { ...MRTS, x: [], z: [], w: 3 }; for (let k = 0; k < MRTS.n; k++) { const [a, b] = normalAt(MRTS, k); e.x.push(MRTS.x[k] + a * s); e.z.push(MRTS.z[k] + b * s); } return e; };
  for (const s of [-2.1, 2.1]) mt.strip(side(s), 0, 0, MRTS.h.map(h => h + .03)); const rm = mt.mesh(railMat.clone()); patch2(rm.material, railMat); scene.add(rm);
  /* pillars, skipped where one would stand in a street */
  const pil = [], o = {};
  for (const [L, step] of [[F, 24], [[MRTS], 20]]) for (const e of L) for (let s = step / 2; s < e.len; s += step) { along(e, s, o); if (o.y < 3) continue; let hit = false; const R = nearRoad2D(o.x, o.z); if (R) hit = true; if (!hit) pil.push([o.x, o.z, o.y - 1.2, e.w * .16]); }
  const g = new THREE.CylinderGeometry(1, 1, 1, 10); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: lin('#9b948a') }), pil.length), M = new THREE.Matrix4();
  pil.forEach((q, i) => im.setMatrixAt(i, M.makeScale(q[3], q[2], q[3]).setPosition(q[0], 0, q[1]))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  var PILLARS = pil;
}
function patch2(m, from) { m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; m.depthTest = m.depthWrite = true; m.side = THREE.DoubleSide; }
function nearRoad2D(x, z) { const L = RG.get(gk(x, z)) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (elevated(e)) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < e.w / 2 + 1) return e; } return null; }

/* ---------- buildings ---------- */
const PAINT = ['#efe3c4', '#f1d58a', '#e9b9a0', '#bcd8c0', '#a9cbdc', '#f3efe6', '#e8c7d0', '#d9b27c', '#cfd3c0', '#f0c65a', '#c9bfe0', '#dd8f6a', '#e7e0d2', '#9fc79a', '#f4e9b8', '#d6d2cb', '#e58aa0', '#6fb7b0'].map(lin);
const GLASS = ['#8fa3ad', '#b9b4a8', '#7e93a0', '#c9c2b4'].map(lin), RED = lin('#a5432f'), WHITE = lin('#f4f0e6'), ROOF = ['#a39a8c', '#b5836a', '#8f8a82', '#c2b8a6'].map(lin);
const facade = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  key: 'facade', vhead: 'attribute vec4 aF;attribute vec2 aS;varying vec4 vF;varying vec2 vS;', vert: 'vF=aF;vS=aS;', fhead: `varying vec4 vF;varying vec2 vS;
  float bx(vec2 p,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p));return q.x*q.y;}`,
  frag: `if(vF.z>.5){
    float sy=floor(vS.y+.5),st=mod(sy,10.),fr=step(9.5,sy),sd=floor(vS.x*997.+.5)/997.;vec3 wall=diffuseColor.rgb;vec3 em=vec3(0.);
    float n=max(1.,floor(vF.z/(st>4.5?2.2:3.1)+.5));vec2 g=vec2(vF.x/vF.z*n,vF.y/3.2);vec2 w=fwidth(g)*.6+.003;vec2 id=floor(g),f=fract(g);
    float fade=1.-smoothstep(.2,.7,max(w.x,w.y));float ok=step((id.y+1.)*3.2,vF.w+.5);
    float r=h1(id+sd*91.),r2=h1(vec2(id.x,sd*57.)),r3=h1(vec2(sd*13.,3.));
    float stain=ns(vec2(vWP.x+vWP.z,vWP.y*.25)*1.3);wall*=.8+.28*stain;wall*=1.-.25*smoothstep(1.2,0.,vF.y);
    wall*=1.-.22*smoothstep(vF.w-1.6,vF.w,vF.y)*ns(vec2((vWP.x+vWP.z)*2.5,1.));
    vec3 glass=mix(vec3(.03,.045,.055),uSky*.35,.35+.4*r);float lit=step(.46,fract(r*7.7+sd))*uNight;vec3 lc=r>.5?vec3(1.,.72,.36):vec3(.8,.95,1.);
    if(st>4.5){float gl=bx(f,vec2(.05,.2),vec2(.95,.95),w)*ok;wall=mix(wall,glass*1.5+vec3(.02,.05,.07),mix(.72,gl,fade));em+=lc*lit*gl*.5*fade;}
    else if(st>2.5){vec2 q=f-vec2(.5,.55);float ar=bx(f,vec2(.27,.12),vec2(.73,.56),w)+step(length(q*vec2(1.,.95)),.23)*step(0.,q.y);ar=clamp(ar,0.,1.)*ok;
      float tr=step(length(q*vec2(1.,.95)),.31)*step(0.,q.y)*ok;vec3 tc=st>3.5?vec3(.75,.68,.55):vec3(.85,.78,.66);
      wall=mix(wall,tc,(tr*.8+bx(f,vec2(-1.,.92),vec2(2.,1.),w)*.7)*fade);wall=mix(wall,glass*.8,ar*mix(.5,1.,fade));em+=vec3(1.,.66,.3)*uNight*(ar*.55+.1);}
    else{
      float bal=step(.62,r2)*step(4.,vF.z)*step(.5,id.y);
      float wn=bx(f,bal>.5?vec2(.14,.04):vec2(.24,.32),bal>.5?vec2(.86,.8):vec2(.76,.76),w)*ok;
      float sh=bx(f,vec2(.17,.78),vec2(.83,.85),w)*ok,un=bx(f,vec2(.17,.68),vec2(.83,.78),w)*ok;
      float slab=bx(vec2(.5,f.y),vec2(0.,.95),vec2(1.,1.),w)*ok;
      vec3 trim=mix(wall*1.25+.05,vec3(.75,.35,.12),step(.8,r3));
      wall=mix(wall,mix(glass,wall*.5,.15),wn*mix(.6,1.,fade));wall*=1.-un*.35*fade*(1.-wn);wall=mix(wall,trim,max(sh,slab*.6)*fade);
      float mull=bx(f,vec2(.485,.32),vec2(.515,.76),w)*wn*(1.-bal);wall=mix(wall,vec3(.45,.3,.16),mull*fade);
      if(bal>.5){float ra=bx(f,vec2(.06,.04),vec2(.94,.36),w)*ok;float b=step(.35,fract(f.x*14.));wall=mix(wall,trim*.9,ra*(r3>.5?1.:max(b,step(.33,f.y)))*fade);}
      em+=lc*lit*wn*.6*fade;
      if(st>.5&&fr>.5&&vF.y<2.9){float m=max(1.,floor(vF.z/3.4+.5));float u=vF.x/vF.z*m,fu=fract(u),hh=h1(vec2(floor(u),sd*77.));float wu=fwidth(u)+.002;
        float op=smoothstep(.05-wu,.05+wu,fu)*(1.-smoothstep(.95-wu,.95+wu,fu))*step(vF.y,2.7);
        vec3 sc=hh>.62?(vec3(.1,.28,.4)+.25*vec3(h1(vec2(hh,1.)),h1(vec2(hh,2.))*.6,h1(vec2(hh,3.))*.5))*(.8+.2*step(.5,fract(vF.y*5.))):vec3(.07,.05,.04);
        if(hh<=.62){vec2 c=vec2(floor(fu*9.),floor(vF.y*3.));float it=h1(c+hh*50.);sc+=step(.35,it)*step(.4,vF.y)*.45*vec3(h1(c+1.),h1(c+2.),h1(c+3.))*fade;em+=op*(sc*1.3+vec3(.25,.19,.1))*uNight*1.3;sc+=.03;}
        wall=mix(wall,sc,op);}
    }
    diffuseColor.rgb=wall*(1.-uWet*.12);totalEmissiveRadiance+=em;
  }`
});
/* shop signboards, painted once to a sheet */
const SIGNS = [['டீ கடை', 'TEA STALL'], ['பேக்கரி', 'SWEETS & BAKERY'], ['மருந்தகம்', 'MEDICALS'], ['சைவ உணவகம்', 'PURE VEG MEALS'], ['பிரியாணி', 'BIRYANI HOTEL'], ['ஜவுளிக்கடை', 'SILKS & SAREES'], ['நகைக்கடை', 'JEWELLERS'], ['மளிகை கடை', 'PROVISION STORE'], ['தையல் கடை', 'TAILORS'], ['புத்தகக் கடை', 'BOOK CENTRE'], ['ஜெராக்ஸ்', 'XEROX · PRINT'], ['மொபைல்', 'MOBILE SERVICE'], ['சலூன்', 'GENTS SALOON'], ['பூக்கடை', 'FLOWERS'], ['ஹார்டுவேர்', 'HARDWARE & PAINTS'], ['டிபன் சென்டர்', 'TIFFIN CENTRE'], ['ஜூஸ் கடை', 'FRESH JUICE'], ['காபி', 'FILTER COFFEE'], ['சைக்கிள் கடை', 'CYCLE MART'], ['பாத்திரக்கடை', 'STEEL VESSELS'], ['கண் கண்ணாடி', 'OPTICALS'], ['காலணி', 'FOOTWEAR'], ['பழமுதிர்', 'FRUITS & VEG'], ['எலக்ட்ரிகல்ஸ்', 'ELECTRICALS'], ['மெஸ்', 'HOME MESS'], ['பஞ்சர் கடை', 'PUNCTURE SHOP'], ['ஸ்டூடியோ', 'PHOTO STUDIO'], ['டிராவல்ஸ்', 'TOURS & TRAVELS'], ['மீன் கடை', 'FRESH FISH'], ['பரோட்டா', 'PAROTTA STALL'], ['ஐஸ்கிரீம்', 'ICE CREAM'], ['இசை', 'MUSIC HOUSE']];
let signMat;
function paintSigns(maxAniso) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const x = c.getContext('2d'), P = [['#c8102e', '#fff', '#ffd400'], ['#ffd100', '#111', '#b00020'], ['#0b6e3b', '#fff', '#ffe15a'], ['#12439b', '#fff', '#ffd400'], ['#fff', '#b00020', '#12439b'], ['#5a1a6b', '#ffe15a', '#fff'], ['#e8590c', '#fff', '#fff3b0'], ['#111', '#ffd100', '#fff']];
  SIGNS.forEach(([t, e], i) => {
    const X = (i % 2) * 512, Y = (i >> 1) * 128, k = P[(i * 5 + (i >> 3)) % 8]; x.fillStyle = k[0]; x.fillRect(X, Y, 512, 128); x.strokeStyle = k[2]; x.lineWidth = 6; x.strokeRect(X + 7, Y + 7, 498, 114);
    x.textAlign = 'center'; x.fillStyle = k[2]; x.font = '700 50px "Anek Tamil",sans-serif'; x.fillText(t, X + 256, Y + 58, 470); x.fillStyle = k[1]; x.font = '800 42px "Anek Tamil",sans-serif'; x.fillText(e, X + 256, Y + 106, 470);
  });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = maxAniso; signMat = patch(new THREE.MeshLambertMaterial({ map: t }), { key: 'sign', frag: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.75;' });
}

/* extra solid things (landmarks) and extra facade buildings added by hand, by chunk key */
const EXTRA = {}, SOLID = {}, CLEAR = [];   // CLEAR: circles kept free of ordinary buildings
const ckey = (x, z) => Math.floor((x - BX[0]) / CH) + '_' + Math.floor((-z - BX[1]) / CH);
function rectRing(x, z, w, d, a) { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([u, v]) => [x + u * c + v * s, -(z - u * s + v * c)]); }
const solidRing = (ring) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const p = new Float32Array(ring.length * 2); ring.forEach(([x, y], i) => { p[i * 2] = x; p[i * 2 + 1] = -y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, -y); z1 = Math.max(z1, -y); }); return { p, x0, x1, z0, z1 }; };
function solid(x, z, w, d, a = 0) { (SOLID[ckey(x, z)] = SOLID[ckey(x, z)] || []).push(solidRing(rectRing(x, z, w, d, a))); }
function extraBuilding(x, z, w, d, a, h, st) { (EXTRA[ckey(x, z)] = EXTRA[ckey(x, z)] || []).push({ ring: rectRing(x, z, w, d, a), h, st, fe: 0 }); }

/* trees and lamps */
const treeGeo = [(() => { const m = new Maker(); m.cyl(.13, .24, 3, 0, 1.5, 0, '#6b5138', 6); m.ball(1.9, 0, 4.4, 0, '#4f7a2c'); m.ball(1.5, 1.2, 3.8, .5, '#5e8a33'); m.ball(1.45, -1, 3.9, -.8, '#446b26'); m.ball(1.2, .1, 5.5, -.5, '#6d9a3b'); return m.geo(); })(),
(() => {
  const m = new Maker(); for (let i = 0; i < 5; i++) m.cyl(.13 - i * .008, .16 - i * .01, 1.7, i * i * .05, .8 + i * 1.6, 0, i % 2 ? '#8d7a60' : '#7b694f', 6, 0, 0, 0, -.05 * i);
  for (let i = 0; i < 9; i++) { const a = i * .698, g = new THREE.BufferGeometry(), v = []; const S = [[0, 0, .05], [1, .45, .42], [2.1, .35, .4], [3, -.5, .04]]; for (let k = 0; k < 3; k++) { const [x0, y0, w0] = S[k], [x1, y1, w1] = S[k + 1]; for (const s of [1, -1]) v.push(x0, y0, 0, x1, y1, 0, x1, y1 - .22, w1 * s, x0, y0, 0, x1, y1 - .22, w1 * s, x0, y0 - .22, w0 * s); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); m.add(g, .8, 8, 0, i % 2 ? '#5f8c35' : '#79a344', 0, 0, a, 0); }
  m.ball(.2, 1, 7.7, .2, '#b98a3a', 0, 0); m.ball(.2, .7, 7.7, -.2, '#8aa03a', 0, 0); return m.geo();
})()];
const treeMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'tree', vert: `#ifdef USE_INSTANCING
  float wv=sin(uT*1.3+instanceMatrix[3].x*.4+position.y*.5)*.018*max(0.,position.y-1.5);transformed.x+=wv;transformed.z+=wv*.6;
  #endif` });
const lampGeo = (() => { const m = new Maker(); m.cyl(.06, .1, 7, 0, 3.5, 0, '#8c9094', 6); m.box(.08, .08, 1.9, 0, 6.95, .9, '#8c9094'); m.box(.26, .1, .7, 0, 6.88, 1.8, '#ffd9a0', 1.6); return m.geo(); })();
const poolMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 v;varying float d;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uNight;varying vec2 v;varying float d;void main(){float r=max(0.,1.-length(v));gl_FragColor=vec4(vec3(1.,.62,.26)*r*r*smoothstep(.3,1.,uNight)*1.1*smoothstep(700.,150.,d),1.);}' });
const poolGeo = new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2);

const chunks = new Map(), colliders = new Map();
function rowsOf(key) {
  const out = []; for (const r of CITY.b[key] || []) { let x = r[3], y = r[4]; const ring = [[x / 10, y / 10]]; for (let i = 5; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; ring.push([x / 10, y / 10]); } out.push({ ring, h: r[0] / 10, st: r[1], fe: r[2] }); }
  return out.filter(b => { let x = 0, y = 0; for (const p of b.ring) { x += p[0] / b.ring.length; y += p[1] / b.ring.length; } return !CLEAR.some(c => Math.hypot(c[0] - x, c[1] + y) < c[2]); }).concat(EXTRA[key] || []);
}
function buildChunk(key) {
  const G = new THREE.Group(), pos = [], nor = [], col = [], aF = [], aS = [], ix = [], sp = [], su = [], sn = [], six = [], cols = [...(SOLID[key] || [])]; let n = 0, sc = 0;
  const vert = (x, y, z, nx, ny, nz, c, u, v, l, h, sd, st) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); aF.push(u, v, l, h); aS.push(sd, st); n++; };
  const cube = (x, z, w, d, y0, y1, c) => { const f = [[1, 0], [-1, 0], [0, 1], [0, -1]]; for (const [a, b] of f) { const k = n; for (const [s, y] of [[-1, y0], [1, y0], [1, y1], [-1, y1]]) vert(x + a * w / 2 + b * s * w / 2, y, z + b * d / 2 - a * s * d / 2, a, 0, b, c, 0, 0, 0, 0, 0, 0); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } const k = n; vert(x - w / 2, y1, z + d / 2, 0, 1, 0, c, 0, 0, 0, 0, 0, 0); vert(x + w / 2, y1, z + d / 2, 0, 1, 0, c, 0, 0, 0, 0, 0, 0); vert(x + w / 2, y1, z - d / 2, 0, 1, 0, c, 0, 0, 0, 0, 0, 0); vert(x - w / 2, y1, z - d / 2, 0, 1, 0, c, 0, 0, 0, 0, 0, 0); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const BLACK = lin('#1c1c1e'), TANKW = lin('#e8e8e2');
  for (const b of rowsOf(key)) {
    const R = b.ring, m = R.length, s = hash(R[0][0] * 3.7 + R[0][1]), h = b.h, c = b.st === 3 ? RED : b.st === 4 ? WHITE : b.st === 5 ? GLASS[s * 4 | 0] : PAINT[s * PAINT.length | 0], top = h + (h > 5 ? .9 : .3);
    cols.push(solidRing(R)); let area = 0, cx = 0, cy = 0;
    for (let i = 0; i < m; i++) {
      const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % m], L = Math.hypot(x1 - x0, y1 - y0) || .01, nx = (y1 - y0) / L, nz = (x1 - x0) / L, k = n, st = b.st + (i === b.fe ? 10 : 0); area += x0 * y1 - x1 * y0; cx += x0 / m; cy += y0 / m;
      vert(x0, 0, -y0, nx, 0, nz, c, 0, 0, L, h, s, st); vert(x1, 0, -y1, nx, 0, nz, c, L, 0, L, h, s, st); vert(x1, top, -y1, nx, 0, nz, c, L, top, L, h, s, st); vert(x0, top, -y0, nx, 0, nz, c, 0, top, L, h, s, st); ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      if (i === b.fe && b.st === 1 && L > 3) {      // signboard and awning
        const w = Math.min(L * .92, 7.5), ux = (x1 - x0) / L, uz = -(y1 - y0) / L, mx = (x0 + x1) / 2, mz = -(y0 + y1) / 2, q = s * 997 % 32 | 0, u0 = (q % 2) / 2, v1 = 1 - (q >> 1) / 16, hh = w * .21, o = .22, yy = 2.95;
        for (const [a, y, u, v] of [[-w / 2, yy, u0, v1 - 1 / 16], [w / 2, yy, u0 + .5, v1 - 1 / 16], [w / 2, yy + hh, u0 + .5, v1], [-w / 2, yy + hh, u0, v1]]) { sp.push(mx + ux * a + nx * o, y, mz + uz * a + nz * o); su.push(u, v); sn.push(nx, 0, nz); } six.push(sc, sc + 1, sc + 2, sc, sc + 2, sc + 3); sc += 4;
        const ac = PAINT[(s * 71 | 0) % PAINT.length], kk = n; for (const [a, y, d] of [[-w / 2, 2.45, 1.25], [w / 2, 2.45, 1.25], [w / 2, 2.95, .1], [-w / 2, 2.95, .1]]) vert(mx + ux * a + nx * d, y, mz + uz * a + nz * d, nx * .5, .8, nz * .5, ac, 0, 0, 0, 0, 0, 0); ix.push(kk, kk + 1, kk + 2, kk, kk + 2, kk + 3, kk, kk + 2, kk + 1, kk, kk + 3, kk + 2);
      }
    }
    area /= 2; const V = R.map(q => new THREE.Vector2(q[0], q[1])), k = n, rc = ROOF[s * 53 % 4 | 0]; for (const v of V) vert(v.x, h, -v.y, 0, 1, 0, rc, 0, 0, 0, 0, 0, 0); for (const f of THREE.ShapeUtils.triangulateShape(V, [])) ix.push(k + f[0], k + f[1], k + f[2]);
    if (area > 55 && h > 5 && b.st < 3 && inRing(V, cx, cy)) { if (s > .25) cube(cx, -cy, 2.6, 3, h, h + 2.5, c); const tx = cx + (s - .5) * 3, r = .75; if (inRing(V, tx + 1, cy + 2)) cube(tx, -cy - 2.4, r * 1.7, r * 1.7, h + (s > .25 ? .4 : 1), h + 2.2, s > .6 ? BLACK : TANKW); }
  }
  colliders.set(key, cols);
  if (n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 2)); g.setIndex(ix); const M = new THREE.Mesh(g, facade); M.castShadow = M.receiveShadow = true; G.add(M); }
  if (sc) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); g.setIndex(six); G.add(new THREE.Mesh(g, signMat)); }
  const T = CITY.t[key] || [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Sc = new THREE.Vector3(), bx = new THREE.Vector3(BX[0] + (+key.split('_')[0] + .5) * CH, 5, -(BX[1] + (+key.split('_')[1] + .5) * CH));
  const inst = (g, mat, list, fn, shadow) => { if (!list.length) return; const im = new THREE.InstancedMesh(g, mat, list.length); list.forEach((t, i) => im.setMatrixAt(i, fn(t))); im.castShadow = shadow; im.frustumCulled = false; G.add(im); return im; };
  for (const k of [0, 1]) { const L = []; for (let i = 0; i < T.length; i += 3) if (T[i + 2] === k) L.push([T[i] / 10, -T[i + 1] / 10]); inst(treeGeo[k], treeMat, L, ([x, z]) => { const a = hash(x + z), s = k ? .75 + a * .45 : .7 + a * .8; return M.compose(P.set(x, 0, z), Q.setFromAxisAngle(Y, a * 40), Sc.set(s, s * (.9 + hash(x) * .3), s)); }, true); }
  const L = CITY.l[key] || [], LL = []; for (let i = 0; i < L.length; i += 3) LL.push([L[i] / 10, -L[i + 1] / 10, L[i + 2] / 100]);
  inst(lampGeo, lampMat, LL, ([x, z]) => M.compose(P.set(x, 0, z), Q.setFromAxisAngle(Y, lampYaw(x, z)), Sc.set(1, 1, 1)), false);
  const po = inst(poolGeo, poolMat, LL, ([x, z]) => { const a = lampYaw(x, z); return M.makeTranslation(x + Math.sin(a) * 1.8, 0, z + Math.cos(a) * 1.8); }, false); if (po) po.renderOrder = -42;
  G.userData = { x: bx.x, z: bx.z }; G.children.forEach(c => { c.matrixAutoUpdate = false; }); return G;
}
function lampYaw(x, z) { const r = nearRoad(x, z, 0, 3, 0) || nearRoad(x, z, 0); if (!r) return 0; const px = r.e.x[r.k] + r.dx * r.t, pz = r.e.z[r.k] + r.dz * r.t; return Math.atan2(px - x, pz - z); }
let viewR = 800;
function streamChunks(x, z, budget) {
  const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), r = Math.ceil(viewR / CH), need = []; let left = 0;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = (cx + i) + '_' + (cy + j), d = Math.hypot(BX[0] + (cx + i + .5) * CH - x, -(BX[1] + (cy + j + .5) * CH) - z); if (d < viewR + 120 && !chunks.has(k) && (CITY.b[k] || CITY.t[k] || CITY.l[k] || EXTRA[k] || SOLID[k])) need.push([d, k]); }
  need.sort((a, b) => a[0] - b[0]); const t = performance.now();
  for (const [, k] of need) { if (performance.now() - t > budget) { left++; continue; } const g = buildChunk(k); chunks.set(k, g); scene.add(g); }
  for (const [k, g] of chunks) if (Math.hypot(g.userData.x - x, g.userData.z - z) > viewR + 420) { scene.remove(g); g.children.forEach(c => { if (c.isInstancedMesh) c.dispose(); else c.geometry.dispose(); }); chunks.delete(k); colliders.delete(k); }
  return left;
}
/* push a circle out of walls. returns the push direction or null */
function hitWalls(p, r) {
  const cx = Math.floor((p.x - BX[0]) / CH), cy = Math.floor((-p.z - BX[1]) / CH); let hx = 0, hz = 0, hit = false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of colliders.get((cx + i) + '_' + (cy + j)) || []) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    let ins = false, bd = 1e9, qx = 0, qz = 0; const q = b.p, n = q.length;
    for (let a = 0, c = n - 2; a < n; c = a, a += 2) { const x0 = q[c], z0 = q[c + 1], x1 = q[a], z1 = q[a + 1], dx = x1 - x0, dz = z1 - z0, t = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = x0 + dx * t, ez = z0 + dz * t, d = Math.hypot(p.x - ex, p.z - ez); if (d < bd) { bd = d; qx = ex; qz = ez; } if ((z1 > p.z) !== (z0 > p.z) && p.x < (x0 - x1) * (p.z - z1) / (z0 - z1) + x1) ins = !ins; }
    if (ins || bd < r) { let nx = p.x - qx, nz = p.z - qz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (ins) { nx = -nx; nz = -nz; } const m = ins ? bd + r : r - bd; p.x += nx * m; p.z += nz * m; hx += nx; hz += nz; hit = true; }
  }
  if (!hit) return null; const l = Math.hypot(hx, hz) || 1; return [hx / l, hz / l];
}
/* how far a sight line gets before a wall (0..1) */
function sight(ax, az, bx, bz, ay, by) {
  let best = 1; const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), ks = new Set([ckey(ax, az), ckey(bx, bz)]), rx = bx - ax, rz = bz - az;
  for (const k of ks) for (const b of colliders.get(k) || []) { if (b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue; const q = b.p, n = q.length; for (let a = 0, c = n - 2; a < n; c = a, a += 2) { const sx = q[a] - q[c], sz = q[a + 1] - q[c + 1], d = rx * sz - rz * sx; if (Math.abs(d) < 1e-6) continue; const t = ((q[c] - ax) * sz - (q[c + 1] - az) * sx) / d, u = ((q[c] - ax) * rz - (q[c + 1] - az) * rx) / d; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; } }
  return best;
}

/* ---------- sky, sun, time of day, rain ---------- */
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(sun, sun.target, hemi);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = c.bottom = -95; c.right = c.top = 95; c.near = 1; c.far = 420; sun.shadow.bias = -.0006; sun.shadow.normalBias = .08; }
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, uT: U.uT, uNight: U.uNight, cl: { value: .4 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 top,hor,sunC,sunD;uniform float uT,uNight,cl;varying vec3 d;${HASH}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(v,sunD),0.);c+=sunC*(pow(s,900.)*6.+pow(s,24.)*.35+pow(s,5.)*.16);
  if(v.y>.015){vec2 p=v.xz/(v.y+.12);float n=ns(p*1.6+uT*.008)*.5+ns(p*3.4+uT*.012)*.28+ns(p*7.+uT*.02)*.16+ns(p*15.)*.07;float k=smoothstep(1.-cl,1.12-cl*.4,n+.22)*smoothstep(.015,.2,v.y);c=mix(c,mix(hor,vec3(1.),.35)*(1.-uNight*.8)+sunC*.16*pow(s,3.),k*.75);
  vec2 q=floor(v.xz/(v.y+.3)*170.);c+=step(.9965,h1(q))*smoothstep(.6,1.,uNight)*(1.-k)*.8*h1(q+3.);}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  }` })); sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);
const TIMES = {
  Morning: { top: '#4c93d6', hor: '#ffe0b8', sun: '#ffd9a0', si: 2.7, sky: '#d6e6ff', gr: '#b59c7c', hi: 1.12, el: 24, az: 95, n: 0, cl: .45 },
  Noon: { top: '#2f7fd3', hor: '#cfe6f2', sun: '#fff4dc', si: 2.7, sky: '#dcebff', gr: '#c4ab86', hi: 1.1, el: 62, az: 150, n: 0, cl: .5 },
  Evening: { top: '#5f7fc0', hor: '#ffbf86', sun: '#ffb873', si: 3, sky: '#e6d3e0', gr: '#b58a70', hi: 1.15, el: 21, az: 262, n: .4, cl: .55 },
  Night: { top: '#060b1e', hor: '#2a2740', sun: '#8fa6e8', si: .5, sky: '#5f70b4', gr: '#4a3e48', hi: 1.15, el: 48, az: 120, n: 1, cl: .35 }
};
const NOW = {}; let timeName = 'Evening', rainOn = false, rainAmt = 0;
function setTime(n, instant) { timeName = n; if (instant) stepSky(99); }
function stepSky(dt) {
  const t = TIMES[timeName], k = 1 - Math.exp(-dt * 1.6), C = (o, h) => { NOW[o] = NOW[o] || lin(h); NOW[o].lerp(lin(h), k); return NOW[o]; }, F = (o, v) => NOW[o] = NOW[o] === undefined ? v : lerp(NOW[o], v, k);
  rainAmt = clamp(rainAmt + (rainOn ? dt : -dt) * .5, 0, 1); const g = rainAmt, grey = lin(timeName === 'Night' ? '#1c2030' : timeName === 'Evening' ? '#8d7f86' : '#97a3ab');
  skyU.top.value.copy(C('top', t.top)).lerp(grey, g * .85); skyU.hor.value.copy(C('hor', t.hor)).lerp(grey, g * .8); skyU.sunC.value.copy(C('sun', t.sun)).multiplyScalar(1 - g); skyU.cl.value = lerp(F('cl', t.cl), .95, g);
  sun.color.copy(NOW.sun); sun.intensity = F('si', t.si) * (1 - g * .75); hemi.color.copy(C('sky', t.sky)); hemi.groundColor.copy(C('gr', t.gr)); hemi.intensity = F('hi', t.hi) * (1 - g * .1);
  const el = F('el', t.el) * Math.PI / 180, az = F('az', t.az) * Math.PI / 180; skyU.sunD.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  U.uNight.value = Math.max(F('n', t.n), g * .3); U.uWet.value = g; U.uSky.value.copy(skyU.hor.value).lerp(skyU.top.value, .55);
  scene.fog.color.copy(skyU.hor.value); scene.fog.near = lerp(viewR * .22, 40, g); scene.fog.far = lerp(viewR * 1.02, viewR * .72, g);
}
const rain = (() => { const n = 3500, p = new Float32Array(n * 6); const o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = rnd(-22, 22), y = rnd(0, 22), z = rnd(-22, 22); p.set([x, y, z, x, y, z], i * 6); o[i * 2 + 1] = .6; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('o', new THREE.BufferAttribute(o, 1)); const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, c: { value: new THREE.Vector3() }, a: { value: 0 } }, vertexShader: 'attribute float o;uniform float uT;uniform vec3 c;void main(){vec3 p=position;p.y-=uT*26.;p=mod(p-c+22.,vec3(44.,22.,44.))-vec3(22.,8.,22.);p.y+=o;gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);}', fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(.75,.82,.9,a*.32);}' })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
