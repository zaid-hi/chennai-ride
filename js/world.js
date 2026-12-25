/* The city: map data, streets, ground, buildings, street furniture.
   Metres everywhere. x = east, z = south, y = up. */
const LON0 = 80.268, LAT0 = 13.0385, KX = 108450, KY = 110610;
const geo = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KY];
const BX = CITY.box.map(v => v / 10), CH = CITY.ch;               // west, south, east, north (north positive)

/* hand made things: vertex colour, plaster and concrete grain, and a glow that switches on at night */
const propLook = {
  key: 'prop', tex: ['W', 'WN'], vhead: 'attribute float glow;varying float vG;', vert: 'vG=glow;', fhead: 'varying float vG;',
  frag: `vec3 an=abs(wn);vec2 tp=an.y>.6?vWP.xz:an.x>an.z?vWP.zy:vWP.xy;float g1=texture(tW,vec3(tp*vec2(.31,-.31),0.)).g/.37,g2=texture(tW,vec3(tp*vec2(.13,-.13),1.)).g/.215;
  diffuseColor.rgb*=mix(1.,g1*.55+g2*.5,.8);diffuseColor.rgb*=1.-.28*smoothstep(.55,.8,ns(vec2((vWP.x+vWP.z)*1.4,vWP.y*.16)));pR=.82;pA=.55+.45*smoothstep(0.,2.5,vWP.y);
  totalEmissiveRadiance+=vColor*vG*uNight*2.2;`
};
const propMat = std({ vertexColors: true }, propLook);
const concMat = std({ color: lin('#8d877c') }, { key: 'conc', tex: ['W'], frag: `vec3 an=abs(wn);vec2 tp=an.y>.6?vWP.xz:an.x>an.z?vWP.zy:vWP.xy;diffuseColor.rgb*=texture(tW,vec3(tp*vec2(.3,-.3),2.)).rgb/.23;pA=.7;` });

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
  return { i, a: e[0], b: e[1], c: e[2], nm: e[3], ow: !!(e[4] & 1), br: !!(e[4] & 2), fly: !!(e[4] & 4), bw: !!(e[4] & 8) && !(e[4] & 4), w: e[5] / 10, x, z, cum, n, len: cum[n - 1], h: e[7] ? e[7].map(v => v / 10) : null };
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


const AREAS = CITY.areas.map(a => { const r = a.slice(1).map(q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(new THREE.Vector2(q[i] / 10, q[i + 1] / 10)); return o; }); const b = new THREE.Box2().setFromPoints(r[0]); return { t: a[0], r, b }; });
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
function areaAt(x, z) {
  let f = -1; const y = -z; if (x > BX[2]) return 0;
  for (const a of AREAS) { if (x < a.b.min.x || x > a.b.max.x || y < a.b.min.y || y > a.b.max.y) continue; if (inRing(a.r[0], x, y) && !a.r.slice(1).some(h => inRing(h, x, y))) { if (a.t < 2) return a.t; f = a.t; } }
  return f;
}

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

const elevated = e => e.bw || e.fly && Math.max(...e.h) > .3, XI = {};

/* ---------- flat ground. Every layer lies at y = 0, so the top one is drawn first and marks its pixels ---------- */
const flat = (o, order) => { const m = o.material; m.depthTest = m.depthWrite = false; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = 516; m.stencilZPass = THREE.ReplaceStencilOp; o.renderOrder = order; o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; return o; };
const GR = `vec3 gc(float l,vec2 p){return texture(tG,vec3(p,l)).rgb;}vec3 gn(float l,vec2 p){return texture(tGN,vec3(p,l)).rgb;}
vec3 dust(vec2 P){float m=smoothstep(.3,.7,ns(P*.23)*.6+ns(P*1.1+7.)*.4);return mix(gc(2.,P*.31)*vec3(.44,.62,.92),gc(3.,P*.27)*vec3(.82,1.08,1.45),m);}`;
const GNORM = 'wn=normalize(vec3((nr.x*2.-1.)*nk,1.,(1.-nr.y*2.)*nk));';
const WETG = 'float pu=smoothstep(.5,.72,ns(P*.21+4.)*.75+ns(P*.9)*.25)*uWet;diffuseColor.rgb*=1.-uWet*.45;pR=mix(pR,.5,uWet*.8);nk*=1.-pu*.95;gPu=pu;gG=1.;';
const soil = `vec2 P=vWP.xz;float w=ns(P*.027+3.),b=ns(P*.55+7.),nk=1.;vec3 r=dust(P)*(.72+.5*ns(P*.06));vec3 nr=gn(3.,P*.27);`;
const baseMat = std({}, { key: 'base', tex: ['G', 'GN'], fhead: WLIB + GR, uni: WUNI, frag: soil + `float g=smoothstep(.55,.78,w*.75+b*.35);r=mix(r,gc(6.,P*.3)*vec3(.42,.5,.42),g*.75);float cc=smoothstep(.6,.66,ns(P*.045+40.));r=mix(r,gc(5.,P*.33)*2.6,cc*.7);diffuseColor.rgb=r;pR=.95;` + WETG, last: WETLAST, norm: GNORM });
const baseGround = flat(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), baseMat), -52); scene.add(baseGround); Mirror.hide.push(baseGround);
/* murky rivers and tanks, blue-grey sea with surf along the real shoreline */
const waterLook = {
  key: 'water', uni: WUNI, fhead: WLIB, frag: `vec2 q=vWP.xz;vec3 wV=normalize(cameraPosition-vWP);float dd=length(vWP-cameraPosition),nk=1./(1.+dd*.006),sea=step(vColor.r*1.9,vColor.b),fo=0.;vec2 sl;
  if(sea>.5){float ds=q.x-shoreX(q.y),dp=smoothstep(0.,120.,ds);sl=(wv(q,31.,vec2(-.016,.004))*.34+wv2(q,11.,vec2(-.03,.012))*.3+wv(q,3.1,vec2(-.07,-.03))*.24+wv2(q,.9,vec2(.1,-.12))*.12)*.62*nk;
   vec4 sf=surf(q,ds);fo=sf.a;diffuseColor.rgb=mix(sf.rgb,vec3(.03,.046,.054),smoothstep(20.,120.,ds))*(.85+.3*ns(q*.013));fo=max(fo,smoothstep(.965,.99,ns(q*vec2(.22,.09)+uT*vec2(.12,.03)))*smoothstep(.45,.7,ns(q*3.1))*.5*dp);sl*=1.-fo*.6;}
  else sl=(wv(q,8.3,vec2(.012,.008))*.34+wv2(q,2.9,vec2(-.02,.028))*.3+wv(q,1.1,vec2(.05,-.04))*.2)*(.09+.2*smoothstep(.3,.75,ns(q*.024+uT*.015)))*nk;
  //@depth
  sl+=rings(q)*.12*uWet*smoothstep(13.,4.,dd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.74,.73),fo);pR=.14+.12*(1.-nk);pA=1.;`,
  norm: 'wn=normalize(vec3(-sl.x,1.,-sl.y));',
  last: `{float wc=clamp(dot(wn,wV),0.,1.)+.045,wF=(.02+.98*pow(1.-min(wc,1.),5.))*(1.-fo*.85);outgoingLight=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+diffuseColor.rgb*(headL(vWP)+streetL(vWP,wn)))*(1.-wF)+reflectedLight.directSpecular*.8+refl(vWP,wV,sl,sea>.5?1.5:.8+min(dd*.012,1.5))*wF;}`
};
const waterMat = std({ vertexColors: true }, waterLook);
/* temple tanks are stored as water like the sea; this tells them apart */
const isTank = a => a.t === 1 ? !a.rv : a.t === 0 && a.b.max.x - a.b.min.x < 900 && a.b.max.y - a.b.min.y < 900 && a.b.max.x < 1300;
{
  const cols = { 0: '#1f4a50', 1: '#37402f' }, by = {}; for (const a of AREAS) (by[a.t] = by[a.t] || []).push(a);
  const mk = (ts, mat, ord) => {
    const p = [], c = [], nrm = []; const quad = (x0, z0, x1, z1, col) => { for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { p.push(x, 0, z); c.push(col.r, col.g, col.b); nrm.push(0, 1, 0); } };
    for (const t of ts) { const col = cols[t] ? lin(cols[t]) : new THREE.Color(t / 10, 0, 0); if (t === 0) quad(BX[2] - 2, -BX[3] - 3000, BX[2] + 6000, -BX[1] + 3000, col); for (const a of by[t] || []) { const v = a.r.flat(); if (t === 0 && isTank(a)) col.set(cols[1]); else if (t === 0) col.set(cols[0]); for (const f of THREE.ShapeUtils.triangulateShape(a.r[0], a.r.slice(1))) for (const k of f) { p.push(v[k].x, 0, -v[k].y); c.push(col.r, col.g, col.b); nrm.push(0, 1, 0); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); mat.side = THREE.DoubleSide; const f = flat(new THREE.Mesh(g, mat), ord); scene.add(f); Mirror.hide.push(f);
  };
  /* sand 2, park 3, wood 4, pitch 5, paved 6: first drawn wins, so the order is top to bottom */
  mk([4, 3, 5, 6, 2], std({ vertexColors: true }, { key: 'area', tex: ['G', 'GN'], fhead: WLIB + GR, uni: WUNI, frag: soil + `float t=floor(vColor.r*10.+.5),fl=0.;
    if(t<2.5){r=mix(gc(7.,P*.24),gc(7.,P.yx*.071),.45)*vec3(1.42,1.62,2.02)*(.86+.28*ns(P*.05));float gy=dot(r,vec3(.3,.6,.1));r=mix(vec3(gy)*vec3(1.09,1.,.84),r,.45)*(.9+.2*ns(P*31.))*(.93+.14*ns(P*7.));nr=gn(7.,P*.24);nk=1.1;
      float ds=P.x-shoreX(P.y);if(ds>-26.&&ds<30.){float sw=swash(P),wt=smoothstep(-17.,-7.,ds);r*=mix(1.,.5,wt);nk*=1.-wt*.8;fl=wt*.55;float fm=smoothstep(sw-.25,sw+.25,ds);vec4 sf=surf(P,ds);r=mix(r,sf.rgb,fm*smoothstep(sw,1.,ds));float ed=max(smoothstep(.45,.0,abs(ds-sw-.3))*smoothstep(.2,.6,ns(P*5.)*.6+ns(P*17.)*.4),fm*sf.a);r=mix(r,vec3(.7,.72,.7),clamp(ed,0.,.9));fl=max(fl,fm*(1.-clamp(ed,0.,1.)));}}
    else if(t>5.5){float j=ns(P*.04);r=mix(gc(4.,P*.32)*vec3(1.7,1.85,2.1),gc(5.,P*.27)*3.1,smoothstep(.4,.6,j));nr=mix(gn(4.,P*.32),gn(5.,P*.27),smoothstep(.4,.6,j));r=mix(r,dust(P),smoothstep(.55,.9,b*.5+w*.6)*.6);}
    else{float k=t<3.5?.82:t<4.5?.5:.6;float g=smoothstep(1.-k,1.25-k,w*.5+b*.35+ns(P*.13)*.3);vec3 gr=mix(gc(6.,P*.29),gc(6.,P.yx*.083),.4)*(t<4.5?vec3(.36,.46,.36):vec3(.55,.55,.42));r=mix(r*(t>3.5&&t<4.5?.6:.9),gr,g);nr=mix(nr,gn(6.,P*.29),g);}
    diffuseColor.rgb=r;pR=.96;gF=fl;` + WETG, last: WETLAST + `if(gF>.01){vec3 wV=normalize(cameraPosition-vWP);float wF=(.02+.98*pow(1.-max(wV.y,0.),5.))*gF*.9;outgoingLight=mix(outgoingLight,refl(vWP,wV,wv(vWP.xz,1.7,vec2(.05,.02))*.03,1.5),wF);}`, norm: GNORM }), -53);
  mk([1, 0], waterMat, -54);
}
/* streets */
const roadMat = std({}, {
  key: 'road', tex: ['G', 'GN'], vhead: 'attribute vec4 aR;attribute vec2 aQ;varying vec4 vR;varying vec2 vQ;', vert: 'vR=aR;vQ=aQ;', fhead: 'varying vec4 vR;varying vec2 vQ;' + WLIB + GR, uni: WUNI,
  frag: `float x=vR.x,s=vR.y,hw=vR.z,L=vR.w,k0=floor(vQ.x+.5),c=mod(k0,10.),ow=step(9.5,k0),on0=step(.01,hw);vec2 P=vWP.xz,P2=mat2(.8,.6,-.6,.8)*P;float e=hw>.01?abs(x)/hw:0.,ed=hw>.01?hw-abs(x):9.,nk=.9;
  float n1=ns(P*.13),n2=ns(P*.9),n3=ns(P*.031+5.),mx=smoothstep(.36,.7,n1*.55+n3*.5);
  vec3 r=mix(gc(0.,P*.23)*vec3(.47,.48,.5),gc(1.,P2*.21)*vec3(1.05,1.04,1.12),mx),nr=mix(gn(0.,P*.23),gn(1.,P2*.21),mx);
  r*=(.62+.72*clamp(gc(0.,P2*.037).g/.45,0.,1.)+.18*n3)*(c<1.5?.68:c<2.5?.78:.9);pR=.86;
  if(c>2.5){float k=smoothstep(.35,.7,ns(P*.05+9.));r=mix(r*1.12,gc(5.,P*.3)*vec3(3.,2.8,2.5),k*.55);nr=mix(nr,gn(5.,P*.3),k*.5);}
  if(on0>.5&&c<3.5){float tr=abs(fract(abs(x)/1.75+.25)-.5);r*=1.-.13*smoothstep(.2,.42,tr)*(1.-smoothstep(.8,.95,e));}
  /* tar patches, trench cuts, manholes */
  if(on0>.5){vec2 q=vec2((x+40.)/2.3,s/6.1),id=floor(q),f=fract(q);float h=h1(id+c*7.),lo=.08+.3*h1(id+3.),hi=.95-.35*h1(id+5.);if(h<.13){float k=smoothstep(lo,lo+.02,f.y+n2*.03)*(1.-smoothstep(hi,hi+.02,f.y))*smoothstep(.06,.1,f.x+n2*.05)*(1.-smoothstep(.9,.94,f.x));r=mix(r,gc(1.,P*.31)*vec3(.62,.63,.7),k*.85);pR-=k*.12;}
    float hs=floor(s/43.),xc=(h1(vec2(hs,c+2.))-.5)*hw*1.2,mh=length(vec2(x-xc,mod(s,43.)-20.));if(c<3.5){r=mix(r,vec3(.055,.05,.047)*(.7+.5*step(.5,fract((P.x+P.y)*9.))),1.-smoothstep(.31,.33,mh));r*=1.-.4*(1.-smoothstep(.0,.06,abs(mh-.36)));}}
  float ho=smoothstep(.8,.9,ns(P*.31+17.)*.8+n2*.2+gc(0.,P*.6).g*.2-.05)*smoothstep(1.4,2.6,c+n3)*.7;vec3 hd=dust(P);r=mix(r,mix(vec3(dot(hd,vec3(.3,.6,.1))),hd,.55)*.62,ho);nk+=ho;

  float w=fwidth(x)+.008,ws=fwidth(s)+.01,m=0.,endD=min(s,L-s);
  if(c<2.5&&hw>0.){
    float on=smoothstep(7.,8.,endD),wear=smoothstep(.2,.62,ns(P*3.1)*.4+ns(P*.23+3.)*.45+gc(0.,P*.7).g*.7);
    float eg=1.-smoothstep(.055,.055+w,abs(abs(x)-hw+.45)),dash=smoothstep(0.,ws,mod(s,9.))*(1.-smoothstep(3.,3.+ws,mod(s,9.)));
    float mid=ow>.5?0.:1.-smoothstep(.06,.06+w,abs(abs(x)-.15));if(c>1.5)mid=ow>.5?0.:(1.-smoothstep(.06,.06+w,abs(x)))*dash;
    float ln=ow>.5?1.-smoothstep(.055,.055+w,abs(x)):1.-smoothstep(.055,.055+w,abs(abs(x)-hw*.52));if(c>1.5&&ow<.5)ln=0.;
    vec3 mc=c<1.5&&ow<.5&&mid>.1?vec3(.55,.36,.05):vec3(.56,.55,.52);m=max(max(eg*.75,mid),ln*dash)*on;
    if(c<1.5&&vQ.y>.5&&L>45.){float z=smoothstep(3.2,3.2+ws,endD)*(1.-smoothstep(6.2,6.2+ws,endD));float q=mod(x+50.,1.);float zb=z*smoothstep(0.,w,q)*(1.-smoothstep(.5,.5+w,q))*step(e,.94);zb=max(zb,smoothstep(7.4,7.4+ws,endD)*(1.-smoothstep(7.75,7.75+ws,endD))*step(e,.94));if(zb>m){mc=vec3(.56,.55,.52);m=zb;}}
    m*=wear*.92;r=mix(r,mc,m);pR-=m*.2;
  }
  float du=on0*(1.-smoothstep(0.,c<2.5?1.15:.9,ed+n2*1.1-.5))+(c>2.5?.32*smoothstep(.4,.8,n1):.12*smoothstep(.55,.9,n1));du=clamp(du,0.,1.)*(c<1.5?.38:1.);r=mix(r,dust(P)*.92,du*.8);nr=mix(nr,gn(3.,P*.27),du*.8);
  diffuseColor.rgb=r;` + WETG, last: WETLAST, norm: GNORM
});
const walkMat = std({}, { key: 'walk', tex: ['G', 'GN'], fhead: WLIB + GR, uni: WUNI, frag: soil + 'float k=smoothstep(.35,.6,w*.6+b*.4);r=mix(r,gc(5.,P*.3)*2.5,k*.7);nr=mix(nr,gn(5.,P*.3),k);diffuseColor.rgb=r;pR=.95;' + WETG, last: WETLAST, norm: GNORM });
{
  const walk = new Ribbon(), road = new Ribbon(), order = EDGES.filter(e => !elevated(e)).sort((a, b) => a.c - b.c);
  for (const e of order) { road.strip(e); if (e.c <= 2) walk.strip(e, 2.1); }
  NODES.forEach(L => { let r = 0, c = 9, x, z; for (const [e, d] of L) if (!elevated(e)) { const k = d > 0 ? 0 : e.n - 1; x = e.x[k]; z = e.z[k]; r = Math.max(r, e.w / 2); c = Math.min(c, e.c); } if (r) { if (c <= 2) walk.disc(x, z, r + 1.8, c); road.disc(x, z, r, c); } });
  { const a = flat(walk.mesh(walkMat), -56), b = flat(road.mesh(roadMat), -60); scene.add(a, b); Mirror.hide.push(a, b); }
}
/* lets vehicles and walls sit on the ground, and gives contact shade something to work with */
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc })); m.renderOrder = -50; m.frustumCulled = false; scene.add(m); baseGround.userData.d = m; Mirror.hide.push(m, sky, rain); }

/* rail lines on the ground, and the raised MRTS line */
const railLine = (pts, w, y) => { const n = pts.length / 2, x = [], z = [], cum = [0]; for (let k = 0; k < n; k++) { x.push(pts[k * 2] / 10); z.push(-pts[k * 2 + 1] / 10); if (k) cum.push(cum[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1])); } return { x, z, cum, n, len: cum[n - 1], w, c: 0, a: 0, b: 0, h: null }; };
const railMat = std({}, { key: 'rail', tex: ['G', 'GN'], vhead: 'attribute vec4 aR;varying vec4 vR;', vert: 'vR=aR;', fhead: 'varying vec4 vR;' + GR, frag: `vec2 P=vWP.xz;float nk=2.;vec3 nr=gn(0.,P*.9),r=gc(0.,P*.9)*vec3(.62,.52,.44)*(.5+h1(floor(P*7.)));if(mod(vR.y,.65)<.24&&abs(vR.x)<1.3){r=vec3(.2,.185,.17);nk=.2;}if(abs(abs(vR.x)-.84)<.045){r=vec3(.3,.26,.24);pM=.8;pR=.35;nk=0.;}diffuseColor.rgb=r;`, norm: GNORM });
{ const R = new Ribbon(); for (const r of CITY.rail) if (!r[0]) R.strip(railLine(r[1], 3.6)); { const f = flat(R.mesh(railMat), -57); scene.add(f); Mirror.hide.push(f); } }
let MRTS;
{
  const r = CITY.rail.filter(r => r[0]).map(r => railLine(r[1], 9)).sort((a, b) => b.len - a.len)[0], src = r;
  /* even 20 m steps */
  const n = Math.floor(src.len / 20), x = [], z = [], cum = [], o = {}; for (let k = 0; k <= n; k++) { along(src, k * 20, o); x.push(o.x); z.push(o.z); cum.push(k * 20); }
  MRTS = { x, z, cum, n: n + 1, len: n * 20, w: 9, c: 0, a: 0, b: 0, h: z.map(v => 8.4 * (1 - smooth(4100, 4800, -v))) };
}

/* a raised deck with walls; used by flyovers and the MRTS */
const deckMat = std({ vertexColors: true, side: THREE.DoubleSide }, { key: 'deck', tex: ['W'], frag: `vec3 an=abs(wn);vec2 tp=an.y>.6?vWP.xz:vec2(vWP.x+vWP.z,vWP.y);vec3 ct=texture(tW,vec3(tp*vec2(.27,-.27),2.)).rgb/.225;diffuseColor.rgb*=ct*(1.-.45*smoothstep(.5,.8,ns(vec2((vWP.x+vWP.z)*1.1,vWP.y*.1))));pA=an.y>.6&&wn.y<0.?.8:.8;if(wn.y<-.4)totalEmissiveRadiance+=diffuseColor.rgb*.16*(1.-uNight);` });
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
  const F = EDGES.filter(e => elevated(e) && !e.bw); deck(F, true, .9); deck([MRTS], false, .7);
  const top = new Ribbon(); for (const e of F) top.strip(e, 0, 0, e.h.map(h => h + .02)); const tm = top.mesh(roadMat.clone()); patch2(tm.material, roadMat); tm.receiveShadow = true; scene.add(tm);
  const mt = new Ribbon(), side = s => { const e = { ...MRTS, x: [], z: [], w: 3 }; for (let k = 0; k < MRTS.n; k++) { const [a, b] = normalAt(MRTS, k); e.x.push(MRTS.x[k] + a * s); e.z.push(MRTS.z[k] + b * s); } return e; };
  for (const s of [-2.1, 2.1]) mt.strip(side(s), 0, 0, MRTS.h.map(h => h + .03)); const rm = mt.mesh(railMat.clone()); patch2(rm.material, railMat); scene.add(rm);
  /* pillars, skipped where one would stand in a street */
  const pil = [], o = {};
  for (const [L, step] of [[F, 24], [[MRTS], 20]]) for (const e of L) for (let s = step / 2; s < e.len; s += step) { along(e, s, o); if (o.y < 3) continue; let hit = false; const R = nearRoad2D(o.x, o.z); if (R) hit = true; if (!hit) pil.push([o.x, o.z, o.y - 1.2, e.w * .16]); }
  const g = new THREE.CylinderGeometry(1, 1, 1, 10); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, concMat, pil.length), M = new THREE.Matrix4();
  pil.forEach((q, i) => im.setMatrixAt(i, M.makeScale(q[3], q[2], q[3]).setPosition(q[0], 0, q[1]))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  var PILLARS = pil;
}

function patch2(m, from) { patch(m, from.userData.o); m.stencilWrite = false; m.depthTest = m.depthWrite = true; m.side = THREE.DoubleSide; }
function nearRoad2D(x, z) { const L = RG.get(gk(x, z)) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (elevated(e) && !e.bw) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < e.w / 2 + 1) return e; } return null; }


/* ---------- the character of each stretch, written from notes on the real streets ----------
   lo..hi floors, shop: share of street fronts that are shops, up / g: upper and ground tiles, pal: wall paints, side: tiles on side walls
   tree: chance of a kerb tree every 11 m, sp: kinds, ed: what closes an open frontage, park: bikes nose-in, bill: roof hoardings, vs: upright signs, wall: compound walls */
const pal = (...a) => a.map(lin);
const CREAM = pal('#e9e0c8', '#e2d3ae', '#efece2', '#d9c7a2', '#e8d9bd', '#c9b892', '#f0ead6'), CITYW = pal('#e8e6df', '#d5d2c8', '#c8c2b4', '#efede6', '#bdb6a6', '#ddd5c3', '#cfc9bd'), GRIME = pal('#bdb4a2', '#a9a294', '#c9bfa6', '#b8a68a', '#98938a', '#cdbb98', '#b0b5ae'), WARMW = pal('#e3c48e', '#d9a066', '#e8dcc0', '#d8b5a0', '#e9cf9a', '#c9806a', '#efe4c6', '#b7cbb4', '#dba9a0'), BRITE = pal('#e2c14e', '#d98f4a', '#e9e4d6', '#8fb9c4', '#d08a94', '#b9cc9a', '#efe9d6', '#c46a55', '#a79ac0', '#6fa39a'), FLATW = pal('#f0eee8', '#e6e2d8', '#f3f0e6', '#d9d6cd', '#e9dcc4', '#d6dcd8', '#cfd0cc', '#ead2b4'), STONEW = pal('#c9b79a', '#b9a88c', '#d6cab2', '#a99c88', '#cdc6b8');
const ZONES = {
  flats: { lo: 2, hi: 4, shop: .12, up: [1, 2, 31, 3, 7, 5, 33], g: [21, 34, 22, 1, 34], pal: FLATW, tree: .5, sp: ['neem', 'rain', 'banyan', 'neem'], ed: 'wall', wall: 1, park: .3, bill: .01, vs: 0 },
  besant: { lo: 3, hi: 4, shop: .07, up: [33, 5, 7, 31, 33, 2], g: [34, 34, 21, 34, 22], pal: FLATW, tree: .8, sp: ['rain', 'neem', 'banyan', 'rain', 'gul', 'tall'], ed: 'wall', wall: 1, park: .15, bill: 0, vs: 0 },
  beachfront: { lo: 2, hi: 4, shop: .5, up: [33, 39, 31, 5, 33, 26], g: [34, 21, 16], pal: FLATW, tree: .3, sp: ['neem', 'palm', 'neem'], ed: 'wall', wall: .5, park: .5, bill: .06, vs: .15, pave: 1 },
  adyar: { lo: 2, hi: 4, shop: .15, up: [1, 5, 7, 2, 33, 3], g: [21, 34, 22, 34], pal: FLATW.concat(CREAM), tree: .65, sp: ['rain', 'neem', 'banyan', 'gul', 'tall'], ed: 'wall', wall: 1, park: .3, bill: .02, vs: 0 },
  lbroad: { lo: 2, hi: 4, shop: .95, up: [26, 31, 2, 1, 39, 7], g: [21], pal: BRITE, tree: .45, sp: ['rain', 'banyan', 'neem'], ed: 'wall', wall: 0, park: .9, bill: .22, vs: .5, big: 1 },
  mylapore: { lo: 2, hi: 4, shop: .8, up: [5, 7, 1, 3, 30, 7, 8, 6], g: [37, 22, 37, 21], pal: WARMW, tree: .42, sp: ['neem', 'rain', 'neem', 'tall'], ed: 'wall', wall: 0, park: 1, bill: .03, vs: .45 },
  mylares: { lo: 2, hi: 3, shop: .25, up: [1, 3, 5, 7, 30, 6], g: [37, 22, 21, 34, 37], pal: WARMW, tree: .5, sp: ['neem', 'neem', 'coco'], ed: 'wall', wall: .7, park: .7, bill: 0, vs: .05 },
  triplicane: { lo: 3, hi: 5, shop: .88, up: [1, 30, 5, 6, 8, 2, 4, 3], g: [22, 21], pal: GRIME.concat(WARMW), tree: .1, sp: ['neem'], ed: 'wall', wall: 0, park: 1, bill: .08, vs: .85 },
  georgetown: { lo: 3, hi: 5, shop: .92, up: [30, 1, 26, 2, 5, 8, 6, 3], g: [18, 22], pal: GRIME, tree: .1, sp: ['neem'], ed: 'wall', wall: 0, park: 1, bill: .07, vs: .95 },
  bazaar: { lo: 2, hi: 4, shop: .7, up: [1, 2, 5, 30, 7, 26, 8], g: [22, 21], pal: BRITE.concat(GRIME), tree: .35, sp: ['neem', 'rain', 'banyan'], ed: 'wall', wall: .2, park: .9, bill: .08, vs: .55 },
  mount: { lo: 3, hi: 7, shop: .72, up: [39, 26, 32, 31, 39, 2, 38], g: [16, 21], pal: CITYW, tree: .42, sp: ['rain', 'neem', 'cassia'], ed: 'wall', wall: .2, park: .45, bill: .42, vs: .35, big: 1, tall: 1, fill: .85 },
  office: { lo: 4, hi: 8, shop: .6, up: [39, 23, 25, 32, 31, 24, 39], g: [16, 34, 21], pal: CITYW.concat(STONEW), tree: .5, sp: ['rain', 'neem', 'cassia', 'banyan'], ed: 'wall', wall: .8, park: .25, bill: .3, vs: .1, tall: 1, fill: .55 },
  central: { lo: 3, hi: 5, shop: .8, up: [26, 1, 31, 30, 2, 39], g: [21, 18], pal: GRIME.concat(CITYW), tree: .25, sp: ['rain', 'neem'], ed: 'wall', wall: .3, park: .6, bill: .14, vs: .7 },
  civic: { lo: 2, hi: 4, shop: .05, up: [31, 1, 26, 38, 1], g: [21, 1, 31], pal: CREAM.concat(CITYW), tree: .6, sp: ['rain', 'neem', 'banyan', 'neem'], ed: 'wall', wall: 1, park: .1, bill: 0, vs: 0 },
  santhome: { lo: 2, hi: 5, shop: .3, up: [31, 1, 26, 39, 2, 7], g: [21, 34, 16], pal: CITYW.concat(CREAM), tree: .7, sp: ['rain', 'banyan', 'neem', 'rain'], ed: 'wall', wall: .9, park: .2, bill: .03, vs: .1 },
  marina: { lo: 2, hi: 4, shop: .02, up: [31, 26, 38, 1], g: [31, 1, 21], pal: CREAM.concat(CITYW), tree: .75, sp: ['rain', 'banyan', 'neem', 'neem'], ed: 'rail', wall: .9, park: 0, bill: 0, vs: 0 },
};
/* which character an address has when no main road claims it: nearest of these places */
const PLACES = [[12.998, 80.2675, 'besant'], [12.9935, 80.268, 'besant'], [12.9905, 80.264, 'besant'], [13.003, 80.269, 'besant'], [12.985, 80.2595, 'adyar'], [12.9945, 80.2525, 'adyar'], [13.003, 80.2545, 'adyar'], [13.0065, 80.262, 'besant'], [12.99, 80.245, 'flats'], [13.0075, 80.244, 'civic'], [13.019, 80.243, 'flats'], [13.019, 80.257, 'flats'], [13.025, 80.262, 'mylares'], [13.0245, 80.272, 'flats'], [13.0338, 80.2695, 'mylapore'], [13.0372, 80.267, 'mylares'], [13.0405, 80.27, 'mylares'], [13.036, 80.276, 'mylares'], [13.035, 80.257, 'flats'], [13.04, 80.24, 'bazaar'], [13.044, 80.263, 'flats'], [13.046, 80.277, 'triplicane'], [13.055, 80.275, 'triplicane'], [13.054, 80.266, 'bazaar'], [13.0605, 80.2715, 'triplicane'], [13.063, 80.2655, 'mount'], [13.058, 80.259, 'office'], [13.06, 80.2445, 'office'], [13.052, 80.2445, 'flats'], [13.0705, 80.2435, 'flats'], [13.069, 80.2585, 'office'], [13.077, 80.26, 'bazaar'], [13.0725, 80.273, 'bazaar'], [13.082, 80.272, 'central'], [13.083, 80.281, 'central'], [13.09, 80.283, 'georgetown'], [13.091, 80.291, 'georgetown'], [13.0795, 80.2875, 'civic'], [13.0655, 80.2815, 'civic'], [13.087, 80.2875, 'civic'], [13.081, 80.246, 'flats'], [13.0885, 80.2605, 'bazaar'], [13.0745, 80.281, 'civic']].map(([a, b, n]) => { const [x, z] = geo(a, b); return [x, z, n]; });
/* main roads. med: median, z may change along the road (list of [latitude up to, name, extra]) */
const RD = {
  'Anna Salai (Mount Road)': { by: [[13.0325, 'office', { med: 'metro' }], [13.0445, 'office', { med: 'metro' }], [13.0535, 'office', { med: 'jersey' }], [13.0608, 'mount', { med: 'jersey' }], [13.0675, 'mount', { med: 'planter' }], [99, 'civic', { med: 'planter' }]], bari: .5 },
  'East Mada Street': { z: 'mylapore', tree: .16, at: [300, 580, 420] }, 'Anna Salai': { z: 'mount', med: 'planter' }, 'Kamarajar Promenade': { z: 'marina', med: 'low', marina: 1, tree: .7 }, 'Santhome High Road': { by: [[13.0245, 'santhome', { med: 'planter', tree: .9 }], [13.0305, 'santhome', { med: 'jersey' }], [99, 'santhome', {}]] },
  'EVR Periyar Salai': { z: 'central', med: 'jersey', tree: .55 }, 'General Hospital Road': { z: 'central', med: 'jersey', tree: .15, ed: 'fence', bari: .6 }, 'Muthuswamy Road': { z: 'civic', med: 'jersey', ed: 'stone', tree: .6 }, 'Rajaji Salai': { by: [[13.0835, 'civic', { ed: 'post', med: 'low', tree: .7 }], [99, 'georgetown', { med: 'steel', tree: .35 }]] },
  'Netaji Subhash Chandra Bose Road': { z: 'georgetown', med: 'jersey' }, 'Wall Tax Road': { z: 'georgetown', med: 'jersey' }, 'Evening Bazaar Road': { z: 'georgetown', med: 'jersey' }, 'Rattan Bazaar Road': { z: 'georgetown' }, 'Esplanade': { z: 'georgetown', med: 'jersey' }, 'Pallavan Salai': { z: 'civic', med: 'planter' }, 'North Fort Road': { z: 'civic', ed: 'stone', med: 'planter' },
  'Sardar Patel Road': { z: 'civic', med: 'jersey', tree: .7, ed: 'stone' }, 'Lattice Bridge Road': { z: 'lbroad', med: 'steel', tree: .6, wall: .6 }, 'Dr. Muthulakshmi Road': { z: 'lbroad', med: 'steel', tree: .6 }, 'Dr Muthulakshmi Road': { z: 'lbroad', med: 'steel', tree: .6 }, 'Durgabai Deshmukh Road': { z: 'santhome', med: 'low', tree: .35 }, 'Besant Avenue Road': { z: 'besant', ed: 'stone', tree: 1 }, 'Rajiv Gandhi IT Expressway': { z: 'office', med: 'jersey' }, 'Gandhi Mandapam Road': { z: 'civic', tree: .9 }, 'Mahatma Gandhi Road': { z: 'lbroad', tree: .5 },
  'Elliot\'s Beach Promenade': { by: [[12.9958, 'bazaar', { med: 'steel', tree: .25, shop: .95, vs: .2 }], [99, 'beachfront', { med: 'planter', beach: 1, tree: .45 }]] }, 'Annai Velankanni Road': { z: 'bazaar', med: 'steel', tree: .25, shop: .95, vs: .2 }, '6th Avenue': { z: 'beachfront', med: 'planter', beach: 1, tree: .3 }, 'Greenways Road': { z: 'santhome', med: 'planter', tree: .9 }, 'RK Mutt Road': { by: [[13.0315, 'mylapore', { med: 'jersey', tree: .8 }], [99, 'mylapore', { med: 'jersey', tree: .65 }]] }, 'Kutchery Road': { z: 'mylapore', tree: .2 }, 'Luz Church Road': { z: 'bazaar', tree: .6 }, 'St. Mary\'s Road': { z: 'bazaar', tree: .5 },
  'Dr Radhakrishnan Salai': { z: 'office', med: 'planter', tree: .7 }, 'Cathedral Road': { z: 'office', med: 'planter', tree: .7 }, 'Royapettah High Road': { z: 'bazaar', med: 'jersey', tree: .65 }, 'Triplicane High Road': { z: 'triplicane' }, 'Bharathi Salai': { z: 'triplicane' }, 'Wallajah Road': { z: 'triplicane', med: 'planter', tree: .25 }, 'Peters Road': { z: 'bazaar', med: 'jersey' }, 'TTK Road': { z: 'office', med: 'steel', tree: .7 }, 'Gopathi Narayanaswami Road': { z: 'office', med: 'planter', tree: .6 }, 'Uttamar Gandhi Salai (Nungambakkam High Road)': { z: 'office', med: 'jersey', tree: .45 }, 'College Road': { z: 'civic', tree: .8 }, 'Haddows Road': { z: 'office', tree: .7 }, 'Greams Road': { z: 'office', tree: .7, ed: 'wall' }, 'Pantheon Road': { z: 'civic', med: 'steel', tree: .6 }, 'Gandhi Irwin Road': { z: 'bazaar', med: 'planter', tree: .5 }, 'Mayor Ramanathan Road (Spur Tank Road)': { z: 'civic', med: 'low', tree: .6 }, 'Swami Sivananda Salai': { z: 'civic', tree: .7 }, 'Loop Road': { z: 'marina', med: 'jersey', ed: 'none', tree: .3 }, 'P S Kumaraswamy Raja Road': { z: 'santhome', tree: .8 },
};
/* what is written for this road. at: only the street of that name near this spot */
const rdOf = e => { const d = e.nm >= 0 ? RD[CITY.names[e.nm][0]] : null, a = d && d.at, m = e.n >> 1; return a && Math.hypot(e.x[m] - a[0], e.z[m] - a[1]) > a[2] ? null : d || null; };
const zoneCache = new Map();
/* the look of a street: its area, changed by what is written for that road */
function edgeZone(e) {
  if (e.Z) return e.Z; const m = e.n >> 1, x = e.x[m], z = e.z[m], d = rdOf(e); let n = areaZone(x, z), o = d;
  if (d) { if (d.by) { const la = LAT0 - z / KY, q = d.by.find(b => la < b[0]) || d.by[d.by.length - 1]; n = q[1]; o = { ...d, ...q[2] }; } else n = d.z; } const k = d ? CITY.names[e.nm][0] + n + (o.med || '') : n; let r = zoneCache.get(k); if (!r) zoneCache.set(k, r = { n, med: 'low', ...ZONES[n], ...(o || {}) }); return e.Z = r;
}
function areaZone(x, z) { let b = 'flats', s = 1e18; for (const p of PLACES) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < s) { s = d; b = p[2]; } } return b; }
const main = e => !!rdOf(e);

/* real buildings whose walls are dressed by hand notes. Matched to the mapped outline that holds this spot.
   h height, c wall, u / g upper and ground tiles, t trim, flat: no roof clutter, tower blocks and domes are added in models.js */
/* smaller places of worship on their mapped outlines: c church, m mosque, k temple */
const SACRED = [[-2038, 3051, 'c'], [-2139, 3727, 'c'], [12, 3308, 'c'], [1132, 748, 'c'], [681, 1357, 'c'], [-611, 36, 'c'], [-804, -715, 'c'], [-361, -2121, 'c'], [214, -3048, 'c'], [-705, -3672, 'c'], [-458, -4129, 'c'], [-537, -5577, 'c'], [431, -4059, 'c'], [916, -5014, 'c'], [-932, 4836, 'c'], [-1248, 4383, 'm'], [514, 3845, 'm'], [-2937, 1449, 'm'], [-43, -3097, 'm'], [237, -5110, 'm'], [182, -4138, 'm'], [-1428, -1818, 'm'], [-1761, 4979, 'k'], [-1154, 3377, 'k'], [511, 3890, 'k'], [-789, 956, 'k'], [-472, 1645, 'k'], [186, -911, 'k'], [1104, -5499, 'k'], [-2657, -1936, 'k'], [-874, 5932, 'k'], [-835, 5911, 'k']];
const LOOKS = SACRED.map(([x, z, t]) => [x, z, t === 'k' ? { h: 5.2, c: '#d9cbb0', stripe: 1, r: 14 } : { h: t === 'c' ? 7.5 : 9, c: '#f3efe4', u: 27, g: 27, t: '#ffffff', r: 14 }]).concat([
  [991, -4873, { h: 17, c: '#dcd6c6', u: 38, g: 28 }], [655, -4941, { h: 15, c: '#85523f', u: 36, g: 35 }], [388, -4800, { h: 18, c: '#f3f1ea', u: 36, g: 35, t: '#ffffff' }], [504, -4812, { h: 14, c: '#8c4c3a', u: 36, g: 35, t: '#cdb99a' }], [923, -4953, { h: 12, c: '#85523f', u: 36, g: 35 }],
  [-207, -2842, { h: 46, c: '#d9c08a', u: 32, g: 16, t: '#e6d6ac' }], [-172, -2962, { h: 11, c: '#f1efe8', u: 38, g: 38, t: '#ffffff' }], [-78, -2935, { h: 14, c: '#85523f', u: 36, g: 35 }], [-750, -2559, { h: 23, c: '#b9a78d', u: 26, g: 16, t: '#8f8069' }], [-468, -2624, { h: 14, c: '#85523f', u: 36, g: 35 }],
  [1618, -2941, { h: 15, c: '#85523f', u: 36, g: 35, t: '#cbb48c' }], [1534, -2914, { h: 13, c: '#dfd6c2', u: 36, g: 35 }], [1476, -2827, { h: 13, c: '#85523f', u: 36, g: 35 }], [1482, -2782, { h: 13, c: '#85523f', u: 36, g: 35 }], [1489, -2736, { h: 13, c: '#85523f', u: 36, g: 35 }], [1536, -2593, { h: 14, c: '#85523f', u: 36, g: 35 }],
  [1337, -1212, { h: 7, c: '#ecc9b0', u: 27, g: 27, t: '#f6ead6' }], [1345, -1264, { h: 9, c: '#ecd5bd', u: 36, g: 36, t: '#f6ead6' }], [1179, -388, { h: 13, c: '#ece8de', u: 38, g: 35, t: '#b0472f' }], [1063, 541, { h: 11, c: '#f5f4ef', u: 27, g: 27, t: '#ffffff' }], [1132, 748, { h: 8, c: '#f2ede2', u: 27, g: 27 }],
  [-690, -4345, { h: 13, c: '#85523f', u: 36, g: 35 }], [-1292, -3452, { h: 14, c: '#94503f', u: 36, g: 35 }], [-1228, -3542, { h: 14, c: '#94503f', u: 36, g: 35 }], [-1207, -3611, { h: 12, c: '#94503f', u: 36, g: 35 }], [-611, 36, { h: 9, c: '#f0e6cf', u: 27, g: 27 }], [307, 4802, { h: 10, c: '#f6f5f0', u: 27, g: 27, t: '#ffffff' }], [221, 4792, { h: 9, c: '#f6f5f0', u: 27, g: 27 }], [-426, -4541, { h: 11, c: '#f3efe4', u: 38, g: 38 }], [-1633, -1504, { h: 11, c: '#f1ece0', u: 38, g: 38 }],
  [1936, -2880, { h: 5, c: '#efece2', u: 38, g: 28 }], [1848, -2930, { h: 5, c: '#efece2', u: 38, g: 28 }], [2236, -5426, { h: 16, c: '#85523f', u: 36, g: 35 }], [2165, -5420, { h: 15, c: '#85523f', u: 36, g: 35 }], [2016, -5264, { h: 14, c: '#85523f', u: 36, g: 35 }], [2062, -4563, { h: 15, c: '#e9e4d6', u: 38, g: 28 }], [2126, -4671, { h: 13, c: '#e9e4d6', u: 38, g: 38 }], [2025, -4455, { h: 9, c: '#ede8db', u: 38, g: 38 }], [753, -3417, { h: 12, c: '#f0ede3', u: 38, g: 38 }], [2403, -5863, { h: 18, c: '#ddd8c8', u: 27, g: 28 }], [237, -5110, { h: 12, c: '#d8dccb', u: 27, g: 27 }], [-3061, 2377, { h: 34, c: '#b98a5e', u: 39, g: 16 }],
  [813, -4846, { h: 13, c: '#85523f', u: 36, g: 35, t: '#e8dcc2' }], [205, 533, { h: 5.4, c: '#d9cbb0', stripe: 1, r: 47 }], [907, -1706, { h: 6, c: '#d9cbb0', stripe: 1, r: 34 }], [-87, 4629, { h: 6, c: '#d9cbb0', stripe: 1, r: 24 }], [-874, 5932, { h: 6, c: '#d9cbb0', stripe: 1, r: 40 }],
]).map(([x, z, o]) => ({ x, z, ...o, c: lin(o.c), t: o.t ? lin(o.t) : null }));
const lookOf = (ring, cx, cz) => { for (const l of LOOKS) { if (l.r ? Math.hypot(cx - l.x, cz - l.z) < l.r : Math.abs(cx - l.x) < 140 && Math.abs(cz - l.z) < 140 && (Math.hypot(cx - l.x, cz - l.z) < 7 || inRing(ring.map(p => ({ x: p[0], y: p[1] })), l.x, -l.z))) return l; } return null; };

/* places where everything is low and plain: x, z, radius, floors, wall */
const LOWS = [[1865, -2900, 170, 1, '#ece9df'], [1239, -133, 60, 1, '#e8e2d2'], [1350, 60, 170, 1, '#a9b7b3'], [1420, 420, 200, 1, '#b9ad97'], [446, 4322, 90, 1, '#e8e2d2']].map(w => [w[0], w[1], w[2], w[3], lin(w[4])]);

/* ---------- buildings ---------- */
const PAINT = ['#e6dbc0', '#ece2c7', '#eeece3', '#dfbe8c', '#d8c7aa', '#ebdcad', '#c5d5c7', '#e7e6e0', '#ce9173', '#e8d1b0', '#b7ced8', '#dec27c', '#dad1bf', '#f1eee5', '#c7b698', '#deb6a1', '#a2c1a8', '#e9d1cb', '#cfa856', '#93b3c7', '#edebe6', '#c17562', '#dfe2d5', '#82ab9b', '#d390a2', '#aba3cc', '#dea064', '#73a3a4'].map(lin);
const TRIM = ['#e4e0d6', '#9a4a34', '#8a8378', '#6d7f86', '#b9b2a4', '#7c5a3c'].map(lin), GLASS = ['#9a9c9c', '#a9a59c', '#8b9296', '#b5b1a8'].map(lin), RED = lin('#8e4632'), CREAM_T = lin('#e6dcc4'), WHITE = lin('#dcd8cc'), ROOF = ['#8f887c', '#9b7a66', '#7f7b74', '#a49c8f'].map(lin);
/* facade tiles: 0 plain 1-3 windows 4 bathroom 5-8 balconies 9 stair jali 10-17 shops 18-20 shutters 21 gate 22 door 23-25 glass 26 strip window 27 arch window 28 arcade 29 brick 30 31 windows
   aF: across 0..1, height, ground tile, upper tile (ground -1 roof, -2 plain painted box); aS: seed, wall height, other tile, column */
const facade = std({ vertexColors: true }, {
  key: 'facade', tex: ['F', 'FN', 'FM', 'W', 'G'], vhead: 'attribute vec4 aF;attribute vec4 aS;varying vec4 vF;flat varying vec4 vS;', vert: 'vF=aF;vS=aS;', fhead: 'varying vec4 vF;flat varying vec4 vS;',
  frag: `vec3 paint=diffuseColor.rgb,fn=vec3(.5,.5,.85);vec2 hp=vec2(vWP.x*abs(wn.z)+vWP.z*abs(wn.x),vWP.y);float fg=0.;pA=.62+.38*smoothstep(0.,4.5,vWP.y);
  if(vF.z<-2.5){ /* temple wall: red and white stripes, blackened by rain */
    float st=smoothstep(.0,.03,abs(fract(vF.x/1.5)-.5)-.25);vec3 c=mix(vec3(.62,.58,.5),vec3(.36,.075,.05),st);if(vF.y<.7)c=vec3(.2,.17,.14);float g1=texture(tW,vec3(vec2(vF.x,-vF.y)*.33,0.)).g/.37;c*=g1*.6+.4;c*=1.-.6*smoothstep(.5,.85,ns(vec2(vF.x*2.1,vF.y*.4)))*smoothstep(1.,5.,vF.y);diffuseColor.rgb=c;pR=.9;
  }else if(vF.z<-.5){
    if(vF.z>-1.5){vec2 P=vWP.xz;vec3 r=texture(tG,vec3(P*.27,5.)).rgb*3.2;r=mix(r,vec3(.09,.085,.078),smoothstep(.45,.8,ns(P*.35)*.7+ns(P*1.7)*.3)*.6);diffuseColor.rgb=r*paint*1.7;pR=.95;pA=1.;}
    else{vec2 tp=abs(wn.y)>.6?vWP.xz:hp;float g1=texture(tW,vec3(tp*vec2(.33,-.33),0.)).g/.37,g2=texture(tW,vec3(tp*vec2(.15,-.15),1.)).g/.215;diffuseColor.rgb*=(g1*.5+g2*.5)*(wn.y>.6?.72:1.);diffuseColor.rgb*=1.-.4*smoothstep(.55,.85,ns(vec2(hp.x*2.3,hp.y*.3)));pR=.9;}
  }else{
    float y=vF.y/3.2,fl=floor(y+.0001),fv=y-fl;float l=fl<.5?vF.z:(h1(vec2(fl*3.1+vS.w,vS.x*61.))<.17?vS.z:vF.w);if((fl+1.)*3.2>vS.y+.45&&(vF.w<22.5||vF.w>25.5))l=0.;
    vec3 uv=vec3(vF.x,1.-fv,l);vec2 dx=vec2(dFdx(vF.x),-dFdx(y)),dy=vec2(dFdy(vF.x),-dFdy(y));
    vec3 t=textureGrad(tF,uv,dx,dy).rgb,m=textureGrad(tFM,uv,dx,dy).rgb;fn=textureGrad(tFN,uv,dx,dy).rgb;
    vec3 a=mix(t,t/.55*paint,clamp(m.r*1.03,0.,1.));
    /* damp, soot and rain streaks on painted walls */
    float g2=texture(tW,vec3(hp*vec2(.093,-.093)+vS.x*7.,1.)).g/.215,st=ns(vec2(hp.x*3.7+vS.x*50.,hp.y*.22)),st2=ns(vec2(hp.x*.9,hp.y*.35)+vS.x*31.);
    float dirt=.3*smoothstep(.5,.9,st*.6+st2*.5)+.5*smoothstep(1.5,0.,vS.y+.9-vF.y)*smoothstep(.35,.7,st)+.35*smoothstep(1.1,0.,vF.y+st2*.5);dirt*=.2+.95*pow(fract(vS.x*17.3),1.6);
    a*=mix(1.,g2*.42+.62,m.r*.8);a=mix(a,a*vec3(.33,.3,.27),clamp(dirt,0.,.8)*(.2+.5*m.r));
    diffuseColor.rgb=a;pR=mix(fn.z,.07,m.g*.9);fg=m.g;pA*=1.;
    float r=h1(vec2(fl+vS.w*7.,vS.x*97.));vec3 lc=r*7.-floor(r*7.)>.4?vec3(1.,.68,.34):vec3(.75,.93,1.);
    if(l>9.5&&l<17.5)totalEmissiveRadiance+=t*uNight*smoothstep(.92,.8,1.-fv+.0)*step(.06,fv)*step(fv,.8)*(1.-m.r)*vec3(1.,.9,.74)*2.4;
    else if(l>.5&&l<22.5||l>25.5)totalEmissiveRadiance+=lc*uNight*step(.52,r)*smoothstep(.55,.9,m.g)*(.35+.5*fract(r*31.));
    else if(l>22.5&&l<25.5)totalEmissiveRadiance+=lc*uNight*step(.6,h1(floor(vec2(vF.x*3.,y*2.))+vS.xw*9.))*m.g*.35;
  }
  diffuseColor.rgb*=1.-uWet*.18;`,
  last: 'if(vF.z<-1.5&&vF.z>-2.5&&vS.y>8.5){' + THRU('.2', '(diffuseColor.rgb*(diffuseColor.rgb*.6+.4))') + '}',
  norm: 'if(vF.z>-.5){vec3 tt=normalize(cross(vec3(0.,1.,0.),wn));vec2 q=(fn.xy*2.-1.);wn=normalize(wn*max(.25,sqrt(max(0.,1.-dot(q,q))))+tt*q.x+vec3(0.,q.y,0.));}'
});
/* shop signboards, painted once to a sheet. All made up names of trades, no real shops */
const SIGNS = [['டீ கடை', 'TEA STALL'], ['பேக்கரி', 'SWEETS & BAKERY'], ['மருந்தகம்', 'MEDICALS'], ['சைவ உணவகம்', 'PURE VEG MEALS'], ['பிரியாணி', 'BIRYANI HOTEL'], ['ஜவுளிக்கடை', 'SILKS & SAREES'], ['நகைக்கடை', 'JEWELLERS'], ['மளிகை கடை', 'PROVISION STORE'], ['தையல் கடை', 'TAILORS'], ['புத்தகக் கடை', 'BOOK CENTRE'], ['ஜெராக்ஸ்', 'XEROX · PRINT'], ['மொபைல்', 'MOBILE SERVICE'], ['சலூன்', 'GENTS SALOON'], ['பூக்கடை', 'FLOWERS'], ['ஹார்டுவேர்', 'HARDWARE & PAINTS'], ['டிபன் சென்டர்', 'TIFFIN CENTRE'], ['ஜூஸ் கடை', 'FRESH JUICE'], ['காபி', 'FILTER COFFEE'], ['சைக்கிள் கடை', 'CYCLE MART'], ['பாத்திரக்கடை', 'STEEL VESSELS'], ['கண் கண்ணாடி', 'OPTICALS'], ['காலணி', 'FOOTWEAR'], ['பழமுதிர்', 'FRUITS & VEG'], ['எலக்ட்ரிகல்ஸ்', 'ELECTRICALS'], ['மெஸ்', 'HOME MESS'], ['பஞ்சர் கடை', 'PUNCTURE SHOP'], ['ஸ்டூடியோ', 'PHOTO STUDIO'], ['டிராவல்ஸ்', 'TOURS & TRAVELS'], ['மீன் கடை', 'FRESH FISH'], ['பரோட்டா', 'PAROTTA STALL'], ['ஐஸ்கிரீம்', 'ICE CREAM'], ['இசை', 'MUSIC HOUSE']];
let signMat;
function paintSigns() {
  const K = PHONE ? .5 : 1, c = document.createElement('canvas'); c.width = 2048 * K; c.height = 5120 * K; const x = c.getContext('2d'); x.scale(K, K);
  const P = [['#a8182c', '#f4efe4', '#f2c230'], ['#e2b21c', '#1a1712', '#8f1020'], ['#0d5a34', '#f1efe6', '#ecd25a'], ['#173a7c', '#f1f0ea', '#f0c22a'], ['#e9e5d9', '#a01626', '#173a7c'], ['#4d1b5a', '#efd85c', '#f4efe4'], ['#c4541a', '#f8f1e2', '#ffe9a0'], ['#18181a', '#efc028', '#eeeeee']]; let sd = 5; const R = () => hash(sd++);
  SIGNS.forEach(([t, e], i) => {
    const X = (i % 2) * 1024, Y = (i >> 1) * 256, k = P[(i * 5 + (i >> 3)) % 8], st = i % 4; x.save(); x.beginPath(); x.rect(X, Y, 1024, 256); x.clip();
    const g = x.createLinearGradient(X, Y, X + (st === 1 ? 1024 : 0), Y + 256); g.addColorStop(0, k[0]); g.addColorStop(1, st === 2 ? k[2] + 'cc' : k[0]); x.fillStyle = k[0]; x.fillRect(X, Y, 1024, 256); if (st !== 3) { x.fillStyle = g; x.fillRect(X, Y, 1024, 256); }
    x.textAlign = 'center'; const inset = st === 0 ? 0 : 190; const cx = X + 512 + (st === 1 ? inset / 2 : st === 2 ? -inset / 2 : 0), W = 960 - inset;
    if (inset) { const bx = st === 1 ? X + 14 : X + 1024 - 204, col = ['#7a4a2a', '#3c6b3a', '#a86a2a', '#31506e'][i % 4]; if (st !== 3) { x.fillStyle = '#efe9da'; x.fillRect(bx, Y + 14, 190, 228); for (let q = 0; q < 14; q++) { x.fillStyle = [col, '#c98a3a', '#8c2f24', '#d9c9a0', '#46603a'][q % 5]; x.globalAlpha = .85; x.beginPath(); x.ellipse(bx + 30 + R() * 130, Y + 50 + R() * 160, 14 + R() * 26, 10 + R() * 22, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; } }
    if (st === 0) { x.strokeStyle = k[2]; x.lineWidth = 8; x.strokeRect(X + 12, Y + 12, 1000, 232); }
    const f = (s, y, px, col, wt) => { x.fillStyle = col; x.font = `${wt} ${px}px "Anek Tamil","Noto Sans Tamil",sans-serif`; x.fillText(s, cx, y, W); };
    if (i % 3 === 0) { f(e, Y + 112, 104, k[1], 800); f(t, Y + 198, 74, k[2], 700); } else { f(t, Y + 108, 100, k[2], 700); f(e, Y + 196, 80, k[1], 800); }
    x.font = '600 24px "Anek Tamil",sans-serif'; x.fillStyle = k[1]; x.globalAlpha = .8; x.fillText(['No. ' + (3 + i * 7 % 90) + ', Main Road', 'Since ' + (1951 + i * 13 % 60), 'Open 7 am to 11 pm', 'Wholesale & Retail'][i % 4], cx, Y + 234, W); x.globalAlpha = 1;
    /* sun fade, dust, rust and creases */
    x.fillStyle = 'rgba(190,175,150,.13)'; x.fillRect(X, Y, 1024, 256); for (let q = 0; q < 60; q++) { x.fillStyle = `rgba(${R() > .5 ? '40,30,22' : '215,205,185'},${.03 + R() * .08})`; const w = 4 + R() * 60; x.fillRect(X + R() * 1024, Y + R() * R() * 200, w, 40 + R() * 200); } const d = x.createLinearGradient(0, Y, 0, Y + 256); d.addColorStop(0, 'rgba(30,22,15,.4)'); d.addColorStop(.12, 'rgba(30,22,15,0)'); d.addColorStop(.85, 'rgba(30,22,15,0)'); d.addColorStop(1, 'rgba(60,45,30,.35)'); x.fillStyle = d; x.fillRect(X, Y, 1024, 256); x.restore();
  });
  /* four big roof hoardings, for no real company */
  [['#0c4f8a', '#1b86c8', 'NEW HOMES', 'புதிய வீடுகள்', 'Plots and flats near the sea'], ['#7a0f1e', '#c42a2a', 'WEDDING SILKS', 'பட்டுப் புடவைகள்', 'Festival season now on'], ['#e9b61c', '#f6e08a', 'GOLD SAVINGS', 'தங்க நகை திட்டம்', 'Ask at your nearest shop'], ['#0f5a3c', '#e9efe6', 'ADMISSIONS OPEN', 'சேர்க்கை நடைபெறுகிறது', 'Coaching for all exams']].forEach(([a, b, e, t, l], i) => {
    const X = (i % 2) * 1024, Y = 4096 + (i >> 1) * 512, g = x.createLinearGradient(X, Y, X + 1024, Y + 300); g.addColorStop(0, a); g.addColorStop(1, b); x.save(); x.beginPath(); x.rect(X, Y, 1024, 512); x.clip(); x.fillStyle = g; x.fillRect(X, Y, 1024, 512); const dk = i === 2 ? '#3a1608' : '#ffffff';
    if (i === 0) for (let q = 0; q < 6; q++) { const h = 120 + R() * 210, bx = X + 640 + q * 62; x.fillStyle = q % 2 ? '#e8e2d2' : '#cfd8dc'; x.fillRect(bx, Y + 440 - h, 56, h); x.fillStyle = '#3f6078'; for (let r = 0; r < h / 26 - 1; r++) for (let w = 0; w < 3; w++) x.fillRect(bx + 7 + w * 16, Y + 452 - h + r * 26, 10, 15); }
    if (i === 1) for (let q = 0; q < 9; q++) { x.fillStyle = ['#d99a2a', '#7a1f5a', '#1f6a4a', '#b8322a'][q % 4]; x.beginPath(); x.moveTo(X + 660 + q * 40, Y); x.quadraticCurveTo(X + 720 + q * 34, Y + 260, X + 640 + q * 46, Y + 512); x.lineTo(X + 676 + q * 46, Y + 512); x.quadraticCurveTo(X + 760 + q * 34, Y + 250, X + 700 + q * 40, Y); x.fill(); x.fillStyle = '#e8bf4a'; for (let r = 0; r < 12; r++) x.fillRect(X + 690 + q * 36, Y + 20 + r * 42, 6, 6); }
    if (i === 2) for (let q = 0; q < 3; q++) { x.strokeStyle = '#9a5a0a'; x.lineWidth = 16; x.beginPath(); x.arc(X + 850, Y + 160 + q * 20, 90 + q * 46, .3, 2.84); x.stroke(); for (let r = 0; r < 11; r++) { const w = .35 + r * .245; x.fillStyle = '#b3202a'; x.beginPath(); x.arc(X + 850 + Math.cos(w) * (90 + q * 46), Y + 160 + q * 20 + Math.sin(w) * (90 + q * 46), 10, 0, 7); x.fill(); } }
    if (i === 3) { x.fillStyle = '#123f6a'; for (let q = 0; q < 4; q++) { x.save(); x.translate(X + 830, Y + 400 - q * 62); x.rotate((R() - .5) * .16); x.fillStyle = ['#a02a2a', '#1b4f86', '#c98a1a', '#2f6a3a'][q]; x.fillRect(-130, -28, 260, 54); x.fillStyle = '#f2ecdc'; x.fillRect(-120, -20, 246, 10); x.restore(); } }
    x.textAlign = 'left'; const f = (s, y, px, col, wt) => { x.fillStyle = col; x.font = `${wt} ${px}px "Anek Tamil","Noto Sans Tamil",sans-serif`; x.fillText(s, X + 44, y, 590); }; f(e, Y + 170, 92, dk, 800); f(t, Y + 290, 70, i === 2 ? '#7a0f1e' : '#ffe08a', 700); f(l, Y + 390, 38, dk, 600);
    x.fillStyle = 'rgba(200,190,165,.14)'; x.fillRect(X, Y, 1024, 512); for (let q = 1; q < 4; q++) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(X + q * 256, Y, 2, 512); } x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 2 : 8; signMat = std({ map: t }, { key: 'sign', frag: 'pR=.55;totalEmissiveRadiance+=diffuseColor.rgb*uNight*1.1*step(.35,h1(floor(vWP.xz*.12)));' });
}

/* extra solid things (landmarks) and extra facade buildings added by hand, by chunk key */
const EXTRA = {}, SOLID = {}, CLEAR = [];   // CLEAR: circles kept free of ordinary buildings
const ckey = (x, z) => Math.floor((x - BX[0]) / CH) + '_' + Math.floor((-z - BX[1]) / CH);
function rectRing(x, z, w, d, a) { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([u, v]) => [x + u * c + v * s, -(z - u * s + v * c)]); }
const solidRing = (ring) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const p = new Float32Array(ring.length * 2); ring.forEach(([x, y], i) => { p[i * 2] = x; p[i * 2 + 1] = -y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, -y); z1 = Math.max(z1, -y); }); return { p, x0, x1, z0, z1 }; };
function solid(x, z, w, d, a = 0) { (SOLID[ckey(x, z)] = SOLID[ckey(x, z)] || []).push(solidRing(rectRing(x, z, w, d, a))); }
function extraBuilding(x, z, w, d, a, h, st) { (EXTRA[ckey(x, z)] = EXTRA[ckey(x, z)] || []).push({ ring: rectRing(x, z, w, d, a), h, st, fe: 0 }); }


/* ---------- things that repeat: trees, poles, parked vehicles, tanks. One draw per part, refilled as you move ---------- */
const Scatter = {
  /* order inside each draw: near things, then what lies ahead, then what is behind. The eye gets the first two, the close shadow picture only the first, the wide one all */
  K: {}, at: [1e9, 0], dirty: true, fw: [0, 1], NEAR: 110,
  def(n, parts, r0, r1, cap, o = {}) { const small = o.col || r1 < 200, k = { n, src: o.src || n, r0, r1, cap, c: 0, c1: 0, c2: 0, w: [[], [], []], parts: parts.map(([g, m, sh]) => { const im = new THREE.InstancedMesh(g, m, cap); im.frustumCulled = false; im.castShadow = !!sh; im.receiveShadow = !o.noRecv; im.count = 0; im.onBeforeShadow = (r, q, cm, sc) => { im.count = sc === sun2.shadow.camera ? small ? 0 : k.c : k.c1; }; im.onAfterShadow = () => { im.count = k.c2; }; if (o.col) im.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(im); return im; }), col: o.col }; (this.K[k.src] = this.K[k.src] || []).push(k); },
  fill(x, z) {
    const all = Object.values(this.K).flat(), f = cam.matrixWorld.elements; let fx = -f[8], fz = -f[10]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; for (const k of all) { k.w = k.w || [[], [], []]; for (const w of k.w) w.length = 0; k.c = 0; k.a = k.parts[0].instanceMatrix.array; k.R1 = typeof k.r1 === 'function' ? k.r1() : k.r1; k.R0 = typeof k.r0 === 'function' ? k.r0() : k.r0; }
    for (const g of chunks.values()) { const it = g.userData.items; if (!it) continue; for (const n in it) { const ks = this.K[n]; if (!ks) continue; const L = it[n]; for (let i = 0; i < L.length; i += 7) { const dx = L[i] - x, dz = L[i + 2] - z, d = Math.hypot(dx, dz), q = d < this.NEAR ? 0 : dx * fx + dz * fz > d * .2 ? 1 : 2; for (const k of ks) { if (d < k.R0 || d >= k.R1 || k.c >= k.cap) continue; k.w[q].push(L, i); k.c++; } } } }
    for (const k of all) {
      const a = k.a, b = k.col && k.parts[0].instanceColor.array; let e = 0; k.c1 = k.w[0].length / 2; k.c2 = k.c1 + k.w[1].length / 2;
      for (const W of k.w) for (let j = 0; j < W.length; j += 2) { const L = W[j], i = W[j + 1], o = e * 16, c = Math.cos(L[i + 3]), s = Math.sin(L[i + 3]), w = L[i + 4], h = L[i + 5]; a[o] = c * w; a[o + 1] = 0; a[o + 2] = -s * w; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s * w; a[o + 9] = 0; a[o + 10] = c * w; a[o + 11] = 0; a[o + 12] = L[i]; a[o + 13] = L[i + 1]; if (h < 0) { a[o] = a[o + 2] = a[o + 5] = 0; a[o + 1] = w; a[o + 4] = c * h; a[o + 6] = -s * h; a[o + 13] += .3; } a[o + 14] = L[i + 2]; a[o + 15] = 1; if (k.lean && L[i + 6]) { a[o + 4] = s * h * L[i + 6]; a[o + 6] = c * h * L[i + 6]; } if (b) { const q = k.col[L[i + 6] % k.col.length]; b[e * 3] = q.r; b[e * 3 + 1] = q.g; b[e * 3 + 2] = q.b; } e++; }
      k.parts.forEach((m, i) => { m.count = k.c2; const M = m.instanceMatrix; M.clearUpdateRanges(); M.addUpdateRange(0, k.c * 16); if (i) { M.array.set(a.subarray(0, k.c * 16)); if (b) m.instanceColor.array.set(b.subarray(0, k.c * 3)); } if (k.c) { M.needsUpdate = true; if (b) m.instanceColor.needsUpdate = true; } });
    }
    this.at = [x, z]; this.fw = [fx, fz]; this.wait = .5;
  },
  /* true when the wide shadow picture has to be drawn again; a mere turn of the head does not need that */
  tick(dt, x, z) { this.wait = (this.wait || 0) - dt; const d = Math.hypot(this.at[0] - x, this.at[1] - z); if (d > 60 || (this.wait < 0 && (d > 14 || this.dirty))) { this.dirty = false; this.fill(x, z); return true; } const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; if ((-e[8] * this.fw[0] - e[10] * this.fw[1]) / l < .93) this.fill(x, z); }
};
const poolMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: false, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 v;varying float d;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uNight;varying vec2 v;varying float d;void main(){float r=max(0.,1.-length(v));gl_FragColor=vec4(vec3(1.,.79,.53)*r*r*(3.-2.*r)*smoothstep(.3,1.,uNight)*.075*smoothstep(600.,150.,d),1.);}' });
const lampGeo = (() => { const m = new Maker(); m.cyl(.055, .1, 7.6, 0, 3.8, 0, '#83878a', 8); m.cyl(.035, .045, 2, 0, 7.75, .85, '#83878a', 6, 0, 1.35); m.box(.24, .09, .62, 0, 7.9, 1.75, '#9a9c9c'); m.box(.18, .03, .46, 0, 7.84, 1.75, '#ffe2bd', 6); m.box(.34, .5, .2, 0, 1.1, .12, '#7b7f80'); return m.geo(); })();
const poleGeo = (() => { const m = new Maker(); m.box(.2, 8.4, .17, 0, 4.2, 0, '#8b857b'); m.box(1.5, .09, .09, 0, 7.9, 0, '#4a4642'); m.box(1.1, .08, .08, 0, 7.2, 0, '#4a4642'); for (const x of [-.65, -.25, .25, .65]) m.cyl(.035, .05, .16, x, 8.02, 0, '#6b3a2c', 6); for (const x of [-.45, .45]) m.cyl(.035, .05, .16, x, 7.32, 0, '#6b3a2c', 6); m.box(.32, .42, .2, 0, 3.1, .17, '#77736b'); return m.geo(); })();
const transGeo = (() => { const m = new Maker(); for (const s of [-1, 1]) m.box(.2, 8.6, .2, s * 1.1, 4.3, 0, '#8b857b'); m.box(2.8, .12, .5, 0, 3.4, 0, '#5a5650'); m.box(1.15, 1.2, .8, 0, 4.1, 0, '#6f7672'); for (let i = 0; i < 6; i++) m.box(1.25, .9, .05, 0, 4.1, -.35 + i * .14, '#646b67'); for (const x of [-.35, 0, .35]) m.cyl(.04, .07, .4, x, 4.9, 0, '#6b3a2c', 6); m.box(2.8, .1, .1, 0, 7.9, 0, '#4a4642'); m.box(2.8, .1, .1, 0, 7, 0, '#4a4642'); m.box(2.5, .5, .8, 0, .25, 0, '#7e7a70'); return m.geo(); })();
const tankGeo = (() => { const m = new Maker(); const c = '#1b1b1d'; m.cyl(.62, .62, 1.15, 0, .95, 0, c, 14); for (const y of [.55, .85, 1.15, 1.42]) m.cyl(.65, .65, .06, 0, y, 0, c, 14); m.cyl(.24, .6, .26, 0, 1.64, 0, c, 14); m.cyl(.25, .25, .1, 0, 1.8, 0, c, 10); m.box(1.5, .35, 1.5, 0, .18, 0, '#8b8478'); m.cyl(.03, .03, 1.2, .7, .5, 0, '#c9c9c4', 5); return m.geo(); })();
const tankFar = (() => { const m = new Maker(); m.cyl(.63, .63, 1.15, 0, .95, 0, '#1b1b1d', 7); m.cyl(.24, .6, .3, 0, 1.66, 0, '#1b1b1d', 7); m.box(1.5, .35, 1.5, 0, .18, 0, '#8b8478'); return m.geo(); })();
const dishGeo = (() => { const m = new Maker(); m.cyl(.025, .025, .8, 0, .4, 0, '#888', 5); m.cyl(.42, .1, .12, 0, .95, .1, '#a9a9a6', 12, 0, 1); m.cyl(.012, .012, .5, 0, 1.1, .3, '#777', 4, 0, 1); return m.geo(); })();
Scatter.def('lamp', [[lampGeo, propMat, true]], 0, () => viewR * .8, 700); Scatter.def('pole', [[poleGeo, propMat, true]], 0, () => viewR * .5, 500); Scatter.def('trans', [[transGeo, propMat, true]], 0, () => viewR * .6, 60); Scatter.def('tank', [[tankGeo, propMat, true]], 0, 75, 260); Scatter.def('tank2', [[tankFar, propMat, true]], 75, () => viewR * .7, 1800, { src: 'tank' }); Scatter.def('dish', [[dishGeo, propMat, true]], 0, 160, 400);
{ const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), poolMat, 700); im.frustumCulled = false; im.count = 0; im.renderOrder = -42; scene.add(im); (Scatter.K.pool = []).push({ n: 'pool', src: 'pool', r0: 0, r1: () => U.uNight.value > .05 ? viewR * .8 : 0, cap: 700, c: 0, parts: [im] }); }
const lamp2Geo = (() => { const m = new Maker(); m.cyl(.07, .13, 9, 0, 4.5, 0, '#8a8e91', 8); for (const s of [-1, 1]) { m.cyl(.035, .05, 2.3, 0, 9.15, s * 1.05, '#8a8e91', 6, 0, s * 1.35); m.box(.26, .09, .7, 0, 9.35, s * 2.2, '#a4a6a6'); m.box(.2, .03, .5, 0, 9.29, s * 2.2, '#ffe2bd', 6); } m.box(.4, .5, .4, 0, .25, 0, '#77756f'); return m.geo(); })();
const pierGeo = (() => { const m = new Maker(), c = '#cfc6b2'; m.cyl(.95, .95, 9.2, 0, 4.6, 0, c, 20); m.prism([-1.1, 0, -4.6, 1.5, -4.6, 2.5, 4.6, 2.5, 4.6, 1.5, 1.1, 0], 1.9, 0, 8.8, 0, c); for (const s of [-1, 1]) m.box(1.2, .35, .9, 0, 11.45, s * 3.1, '#a9a394'); return m.geo(); })();
const lanternGeo = (() => { const m = new Maker(), c = '#1d1f20'; m.cyl(.13, .2, .9, 0, .45, 0, c, 10); m.cyl(.055, .075, 3.4, 0, 2.5, 0, c, 8); for (const [x, y] of [[-.55, 3.9], [0, 4.45], [.55, 3.9]]) { if (x) m.box(.55, .05, .05, x / 2, 3.85, 0, c); m.cyl(.17, .1, .42, x, y + .2, 0, '#efe7cf', 6, 2.4); m.cyl(.02, .22, .16, x, y + .5, 0, c, 6); } return m.geo(); })();
const kioskGeo = (() => { const m = new Maker(); m.box(1.8, 1.05, 1.2, 0, .55, 0, '#3d6f8f'); m.box(1.9, .06, 1.35, 0, 1.1, 0, '#c9c2b0'); m.box(1.8, 1.2, .06, 0, 1.7, -.58, '#5a5148'); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.06, 2.4, .06, s * .88, 1.2, t * .58, '#6b665c'); m.box(2.5, .05, 2.1, 0, 2.42, .2, '#2f6fa8', 0, .14); for (let i = 0; i < 9; i++) { m.cyl(.075, .075, .24, -.72 + i * .18, 1.25, .35, ['#b8402f', '#d9a02a', '#3f7f4a', '#e8e0c8'][i % 4], 8); m.box(.14, .22, .03, -.72 + i * .18, 1.95 - i % 2 * .25, -.53, ['#c8302a', '#e8c02a', '#2f6fb0', '#e8e0c8'][i * 3 % 4]); } return m.geo(); })();
const barriGeo = (() => { const m = new Maker(), c = '#d9a514'; for (const s of [-1, 1]) { m.box(.05, 1.15, .05, s * .85, .6, 0, c); m.box(.06, .05, .7, s * .85, .04, 0, c); } m.box(1.75, .05, .05, 0, 1.15, 0, c); m.box(1.75, .05, .05, 0, .3, 0, c); m.box(1.6, .42, .03, 0, .85, 0, '#e8e4d8'); m.box(1.6, .14, .04, 0, .85, 0, '#a8221c'); for (let i = 0; i < 6; i++) m.box(.03, .35, .03, -.7 + i * .28, .47, 0, c); return m.geo(); })();
const signalGeo = (() => { const m = new Maker(), c = '#d8a81c'; m.cyl(.09, .13, 6.2, 0, 3.1, 0, c, 10); m.box(5.2, .14, .14, 2.6, 6.1, 0, c); m.box(3, .07, .07, 1.5, 5.4, 0, c, 0, 0, 0, .42); const hd = (x, y) => { m.box(.36, 1.05, .22, x, y, .12, '#15161a'); for (const [k, q, g] of [[.33, '#4a1512', 0], [0, '#ffb52a', 2.2], [-.33, '#123a22', 0]]) m.cyl(.11, .11, .06, x, y + k, .25, q, 12, g, 1.5708); }; hd(4.9, 5.65); hd(2.9, 5.65); hd(.05, 3); return m.geo(); })();
for (const [n, g, r, c] of [['lamp2', lamp2Geo, .8, 500], ['pier', pierGeo, 1, 60], ['lantern', lanternGeo, .5, 200], ['kiosk', kioskGeo, .35, 120], ['barricade', barriGeo, .35, 160], ['signal', signalGeo, .5, 60]]) Scatter.def(n, [[g, propMat, true]], 0, () => viewR * r, c);
/* walls of particular places: centre, radius, colour, kind */
const WALLS = [[-740, -2475, 95, '#fff', 'none'], [-690, -4320, 80, '#e6e0d0', 'fence'], [2190, -5400, 215, '#8f3f2d', 'wall'], [2050, -4560, 330, '#b9ab90', 'stone'], [-1290, -3520, 190, '#a5523d', 'wall'], [388, -4800, 170, '#f0ede4', 'fence'], [1063, 541, 90, '#efece2', 'wall'], [1500, -2720, 260, '#d9cfba', 'rail'], [-2849, -1762, 170, '#c9b68f', 'wall'], [820, -4840, 150, '#e6e0d0', 'fence']].map(w => [w[0], w[1], w[2], lin(w[3]), w[4]]);
const NOWIRE = { marina: 1, civic: 1, santhome: 1, office: 1, mount: 1, beachfront: 1 };
const wireMat = patch(new THREE.MeshBasicMaterial({ color: lin('#1a1917') }), { key: 'wire', basic: true });
const pathMat = std({}, { key: 'path', tex: ['G', 'GN', 'W'], vhead: 'attribute vec3 aK;varying vec3 vK;', vert: 'vK=aK;', fhead: 'varying vec3 vK;' + WLIB + GR, uni: WUNI, frag: `vec2 P=vWP.xz;float b=ns(P*.6),w=ns(P*.05+3.),nk=1.1;vec3 r,nr;
  if(vK.z>2.5){nr=vec3(.5,.5,.9);nk=.3;float y=vK.x,u=vK.y;r=vec3(.4);
    if(vK.z<3.5){float st=step(.5,fract((u+y*.9)/1.5)),w2=smoothstep(.35,.7,ns(vec2(u*2.3,y*3.))*.7+ns(vec2(u*.4,1.))*.4);r=mix(vec3(.03),vec3(.6,.585,.54),st);r=mix(r,texture(tW,vec3(u*.35,y*.35,2.)).rgb*1.5,w2*.55);r=mix(r,dust(P)*.6,.5*smoothstep(.3,0.,y));}
    else if(vK.z<4.5){float st=step(.5,fract((u+y)/.9)),rb=.5+.5*sin(u*28.);r=y<.55?mix(vec3(.03),vec3(.62,.42,.03),st):vec3(.035,.13,.33)*(.78+.3*rb)*(1.-.5*step(.97,fract(u/2.4)));r=mix(r,dust(P)*.55,.25+.4*smoothstep(.7,0.,y));}
    else{float fw=fwidth(u),b=vK.z<5.5?step(fract(u/.14),.2):vK.z<6.5?0.:step(fract((u+y)/.2),.22)+step(fract((u-y)/.2),.22),t=abs(y-.06);float rl=vK.z<5.5?step(.93,y)*step(y,1.)+step(t,.03):vK.z<6.5?step(.93,y)*step(y,1.)+step(abs(y-.62),.03)+step(abs(y-.3),.03):step(.94,y)+step(y,.05);rl+=step(fract(u/(vK.z>6.5?2.4:2.)),vK.z>6.5?.07:.035);
      float a=min(1.,b+rl);if(fw>.05&&b<.5&&rl<.5)a=step(h1(gl_FragCoord.xy),smoothstep(.05,.14,fw)*(vK.z<5.5?.24:vK.z<6.5?0.:.42));if(a<.5)discard;
      r=vK.z<5.5?vec3(.018,.018,.02):vK.z<6.5?vec3(.36,.37,.38):vec3(.62,.61,.57);if(vK.z>5.5&&vK.z<6.5)pR=.35;}}
  else if(vK.z>1.5){float g=smoothstep(.4,.62,b*.5+ns(P*.17)*.55);r=mix(dust(P)*.8,gc(6.,P*.3)*vec3(.42,.52,.4),g);nr=mix(gn(3.,P*.27),gn(6.,P*.3),g);}
  else if(vK.z<.5){float k=smoothstep(.42,.58,w);r=mix(gc(4.,P*.42)*vec3(1.45,1.5,1.62),gc(5.,P*.3)*2.8,k);nr=mix(gn(4.,P*.42),gn(5.,P*.3),k);r=mix(r,dust(P)*.85,smoothstep(.45,.85,b*.6+ns(P*.19)*.55)*.7);r*=.82;if(vK.z<-.5){vec2 q=vec2(vK.y,vK.x*2.6);if(vK.z>-1.5){vec2 f=fract(q/vec2(.6,.6)),i=floor(q/.6);float j=step(.03,f.x)*step(.03,f.y);r=vec3(.3,.285,.26)*(.8+.35*h1(i))*mix(.55,1.,j);}else{vec2 i=floor(q/.3);r=mod(i.x+i.y,2.)<.5?vec3(.3,.085,.05):vec3(.46,.4,.31);r*=.8+.3*h1(i);}r=mix(r,dust(P)*.8,.3*smoothstep(.4,.8,b*.6+w*.5));}}
  else{nr=vec3(.5,.5,.9);vec3 cc=texture(tW,vec3(vK.y*.35,vK.x*.35+vWP.y*.35,2.)).rgb*1.35;float bl=step(.9,mod(vK.y,1.8)),wr=smoothstep(.32,.6,ns(vec2(vK.y*4.,vWP.y*9.+vK.x*6.))*.6+w*.55);vec3 pc=mix(vec3(.035,.034,.033),w>.5?vec3(.55,.38,.05):vec3(.5,.48,.44),bl);if(vK.z>1.1){wr=max(wr,.8-.35*smoothstep(.45,.8,ns(vec2(vK.y*3.,vK.x*5.))*.6+b*.5));pc=mix(vec3(.028),vK.z>1.35?vec3(.6,.42,.05):vec3(.6,.585,.54),step(.5,fract(vK.y/1.6)));}r=mix(cc,pc,wr*.95);r=mix(r,dust(P)*.7,.45*smoothstep(.08,0.,vWP.y)+.15);}
  diffuseColor.rgb=r;if(vK.z<4.5||vK.z>6.5||vK.z<5.5)pR=.88;` + WETG, last: 'gG*=smoothstep(.8,.95,normalize(vWN).y);' + WETLAST, norm: 'if(vK.z<.5||vK.z>1.5&&vK.z<2.5){' + GNORM + '}' });

/* ---------- chunks ---------- */
const chunks = new Map(), colliders = new Map(), EC = {};
for (const e of EDGES) { const k = ckey(e.x[e.n >> 1], e.z[e.n >> 1]); (EC[k] = EC[k] || []).push(e); }
function rowsOf(key) {
  const out = []; for (const r of CITY.b[key] || []) { let x = r[3], y = r[4]; const ring = [[x / 10, y / 10]]; for (let i = 5; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; ring.push([x / 10, y / 10]); } out.push({ ring, h: r[0] / 10, st: r[1], fe: r[2] }); }
  return out.filter(b => { let x = 0, y = 0; for (const p of b.ring) { x += p[0] / b.ring.length; y += p[1] / b.ring.length; } return !CLEAR.some(c => Math.hypot(c[0] - x, c[1] + y) < c[2]); }).concat(EXTRA[key] || []);
}
/* is this spot on some other street? */
function onRoad(x, z, me, m) {
  const cx = Math.floor(x / GC), cz = Math.floor(z / GC), fx = x / GC - cx, fz = z / GC - cz, a = fx < .2 ? -1 : 0, b = fx > .8 ? 1 : 0, c = fz < .2 ? -1 : 0, d = fz > .8 ? 1 : 0;
  for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const L = RG.get((cx + i) * 4096 + cz + j); if (!L) continue; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (e === me || elevated(e) && !e.bw) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < e.w / 2 + m) return true; } }
  return false;
}
const inCols = (C, x, z) => { for (const b of C) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const q = b.p, n = q.length; let ins = false; for (let a = 0, c = n - 2; a < n; c = a, a += 2) if ((q[a + 1] > z) !== (q[c + 1] > z) && x < (q[c] - q[a]) * (z - q[a + 1]) / (q[c + 1] - q[a + 1]) + q[a]) ins = !ins; if (ins) return true; } return false; };
const WST = 2.5, KERB = .16;
/* raised footpath under a point, or 0 */
function groundH(x, z) { const r = nearRoad(x, z, 0, 2, 0); if (!r || r.out < .02 || r.out > 2 || !r.e.wk) return 0; const px = r.e.x[r.k] + r.dx * r.t, pz = r.e.z[r.k] + r.dz * r.t, side = (x - px) * -r.dz + (z - pz) * r.dx > 0 ? 1 : 2; return r.e.wk[Math.min(r.e.wk.length - 1, Math.floor(r.s / WST))] & side ? KERB * smooth(0, .12, r.out) : 0; }
/* keep the view of a landmark open */
const OPEN = new Set(['Chennai Central', 'Ripon Building', 'Victoria Public Hall', 'Senate House', 'San Thome Basilica', 'Egmore Station', 'Vivekananda House', 'Schmidt Memorial', 'Victory War Memorial', 'Chennai Lighthouse', 'Madras High Court', 'Valluvar Kottam', 'Higginbothams Building', 'LIC Building', 'Chepauk Palace', 'Marina Memorials', 'Spencer Plaza', 'Government Museum']);
const VIEW = [[152, 519, 15], [138, 514, 13], [2322, -5411, 9], [508, -4758, 5]];
const openView = (x, z, r) => VIEW.some(v => Math.hypot(v[0] - x, v[1] - z) < v[2]) || LM.some(l => r < (OPEN.has(l.n) ? .96 : .7) && Math.hypot(l.x - x, l.z - z) < Math.min(95, l.r + 5));
const under = (x, z) => decksAt(x, z).some(d => d.d < d.hw + 1.2 + (d.bw ? d.h * SK : 0));
const Mesher = () => ({ p: [], n: [], c: [], f: [], s: [], ix: [], k: 0 });
function* buildChunk(key) {
  const G = new THREE.Group(), M = Mesher(), S = { p: [], u: [], n: [], ix: [], k: 0 }, K = { p: [], n: [], a: [], ix: [], k: 0 }, WR = [], items = {}, cols = [...(SOLID[key] || [])], o = {}, o2 = {};
  const put = (t, x, y, z, yaw = 0, w = 1, h = w, c = 0) => (items[t = t === 'cassia' ? 'gul' : t] = items[t] || []).push(x, y, z, yaw, w, h, c);
  const quad = (P, N, c, F, s4) => { const k = M.k; for (let i = 0; i < 4; i++) { M.p.push(...P[i]); M.n.push(...N); M.c.push(c.r, c.g, c.b); M.f.push(...F[i]); M.s.push(...s4); } M.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); M.k += 4; };
  const BF = [[0, 0, -2, 0], [0, 0, -2, 0], [0, 0, -2, 0], [0, 0, -2, 0]], B0 = [0, 0, 0, 0];
  /* a box on a wall: along a0..a1, up y0..y1, out d0..d1 */
  const wbox = (W, a0, a1, y0, y1, d0, d1, c) => {
    const V = (a, y, d) => [W.mx + W.ux * a + W.nx * d, y, W.mz + W.uz * a + W.nz * d], N = [W.nx, 0, W.nz], U1 = [W.ux, 0, W.uz], U0 = [-W.ux, 0, -W.uz];
    quad([V(a0, y0, d1), V(a1, y0, d1), V(a1, y1, d1), V(a0, y1, d1)], N, c, BF, B0); quad([V(a0, y1, d1), V(a1, y1, d1), V(a1, y1, d0), V(a0, y1, d0)], [0, 1, 0], c, BF, B0); quad([V(a0, y0, d0), V(a1, y0, d0), V(a1, y0, d1), V(a0, y0, d1)], [0, -1, 0], c, BF, B0);
    quad([V(a1, y0, d1), V(a1, y0, d0), V(a1, y1, d0), V(a1, y1, d1)], U1, c, BF, B0); quad([V(a0, y0, d0), V(a0, y0, d1), V(a0, y1, d1), V(a0, y1, d0)], U0, c, BF, B0);
  };
  const board = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d], u0 = (q % 2) / 2, v1 = 1 - (q >> 1) / 20; [V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)].forEach(p => S.p.push(...p)); S.u.push(u0 + .002, v1 - 1 / 20 + .001, u0 + .498, v1 - 1 / 20 + .001, u0 + .498, v1 - .001, u0 + .002, v1 - .001); for (let i = 0; i < 4; i++) S.n.push(W.nx, 0, W.nz); S.ix.push(S.k, S.k + 1, S.k + 2, S.k, S.k + 2, S.k + 3); S.k += 4; };
  /* a hoarding, and an upright sign that sticks out over the street */
  const face = (P, N, U) => { for (const p of P) { S.p.push(...p); S.n.push(...N); } S.u.push(...U); S.ix.push(S.k, S.k + 1, S.k + 2, S.k, S.k + 2, S.k + 3); S.k += 4; };
  const hoard = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d], u0 = (q & 1) / 2 + .002, v1 = .2 - (q >> 1) * .1 - .001; face([V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)], [W.nx, 0, W.nz], [u0, v1 - .098, u0 + .496, v1 - .098, u0 + .496, v1, u0, v1]); };
  const blade = (W, a, y, h, w, q) => { const V = (d, yy) => [W.mx + W.ux * a + W.nx * d, yy, W.mz + W.uz * a + W.nz * d], u0 = (q % 2) / 2 + .002, v1 = 1 - (q >> 1) / 20 - .001, A = [V(.25, y), V(.25 + w, y), V(.25 + w, y + h), V(.25, y + h)], uv = [u0, v1, u0, v1 - .048, u0 + .496, v1 - .048, u0 + .496, v1]; face(A, [-W.ux, 0, -W.uz], uv); face([A[1], A[0], A[3], A[2]], [W.ux, 0, W.uz], [u0, v1, u0, v1 - .048, u0 + .496, v1 - .048, u0 + .496, v1]); wbox(W, a - .04, a + .04, y - .05, y, 0, .25 + w, TRIM[2]); wbox(W, a - .04, a + .04, y + h, y + h + .05, 0, .25 + w, TRIM[2]); };
  const rows = rowsOf(key); for (const b of rows) cols.push(solidRing(b.ring)); let KM2 = null; let done = 0, FM = null; const softItem = (t, k, x, z, a, b, yw) => { const it = items[t]; soft(cols, x, z, a, b, yw, { k, it, i: it.length - 7 }); }; for (const q of XI[key] || []) put(...q);
  const nbr = new Map(), blockedAt = (x, z) => { const k = ckey(x, z); if (k === key) return inCols(cols, x, z); let c = nbr.get(k); if (!c) nbr.set(k, c = rowsOf(k).map(b => solidRing(b.ring)).concat(SOLID[k] || [])); return inCols(c, x, z); };
  yield;
  /* shopping streets have an unbroken line of small shops: fill the holes the map leaves in it */
  for (const e of EC[key] || []) {
    if (elevated(e) || e.br || e.len < 24 || e.c > 4) continue; const Z = edgeZone(e), M1 = main(e); if (Z.shop < .3 || !M1 && Z.shop < .7) continue; const near = (x, z) => LM.some(l => OPEN.has(l.n) && Math.hypot(l.x - x, l.z - z) < l.r); const back = e.w / 2 + (e.c <= 2 ? 2.4 : 1.1);
    for (const sd of e.ow ? [-1] : [-1, 1]) for (let s = 8, q = 0; s < e.len - 12; q++) {
      const r = hash(e.i * 5.3 + q * 2.9 + sd), wd = 4.4 + r * 5, dp = 5.5 + 3 * hash(r * 41); if (r * 13 % 1 > (Z.fill || Math.min(.9, Z.shop + .05))) { s += 5; continue; } along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd, x0 = o.x + nx * back, z0 = o.z + nz * back, dx = o.dx, dz = o.dz; let ok = true;
      if (near(x0, z0) || WALLS.some(w => Math.hypot(x0 - w[0], z0 - w[1]) < w[2])) { s += 12; continue; }
      along(e, Math.min(e.len, s + wd), o2); if (Math.abs((o2.x - o.x) * nx + (o2.z - o.z) * nz) > .5) ok = false;
      for (const a of [-.6, wd / 3, wd * .67, wd + .6]) for (const d of [-.3, dp * .5, dp + .5]) { const x = x0 + dx * a + nx * d, z = z0 + dz * a + nz * d; if (!ok || blockedAt(x, z) || onRoad(x, z, e, .5) || d > 0 && under(x, z)) { ok = false; break; } } const ta = areaAt(x0 + nx * 4, z0 + nz * 4); if (ta >= 0 && ta !== 6 || CLEAR.some(c => Math.hypot(c[0] - x0, c[1] - z0) < c[2] + 5)) ok = false;
      if (!ok) { s += 3; continue; } const P = (a, d) => [x0 + dx * a + nx * d, -(z0 + dz * a + nz * d)], ring = sd < 0 ? [P(wd, 0), P(0, 0), P(0, dp), P(wd, dp)] : [P(0, 0), P(wd, 0), P(wd, dp), P(0, dp)]; let ar = 0; for (let i = 0; i < 4; i++) { const p = ring[i], q = ring[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) { ring.reverse(); const t = ring.splice(0, 2); ring.push(...t); }
      const b = { ring, h: 3.6, st: 1, fe: 0, fill: 1 + (hash(r * 19) * (Z.lo > 2 ? 2.6 : 2.1) | 0) }; rows.push(b); cols.push(solidRing(ring)); s += wd + .25;
    }
    yield;
  }
  for (const b of rows) {
    if (++done % 5 === 0) yield;
    const R = b.ring, m = R.length, s = hash(R[0][0] * 3.7 + R[0][1]), H = k => hash(s * 913 + k * 7.13);
    let area = 0, cx = 0, cy = 0; for (let i = 0; i < m; i++) { const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % m]; area += x0 * y1 - x1 * y0; cx += x0 / m; cy += y0 / m; } area /= 2;
    /* who this building is: a known place with written notes, or one of its street's kind */
    const LK = b.lk === undefined ? b.lk = lookOf(R, cx, -cy) : b.lk, fr = b.fe >= 0 && b.fe < m ? b.fe : 0, fA = R[fr], fB = R[(fr + 1) % m], fL = Math.hypot(fB[0] - fA[0], fB[1] - fA[1]) || 1, frd = nearRoad((fA[0] + fB[0]) / 2 + (fB[1] - fA[1]) / fL, -(fA[1] + fB[1]) / 2 + (fB[0] - fA[0]) / fL, 0, 5, 1), Z = frd && frd.out < 30 ? edgeZone(frd.e) : ZONES[areaZone(cx, -cy)], onMain = !!(frd && frd.out < 22 && main(frd.e));
    let nearL = 0, fl = Math.max(1, Math.round(b.h / 3.2)), st = b.st; const real = Math.abs((b.h - .4) / 3.2 - Math.round((b.h - .4) / 3.2)) > .04 || b.h > 30;
    if (LK) { st = 6; fl = Math.max(1, Math.round(LK.h / 3.2)); } else if (st < 2 || st === 5 && !real) {
      if (!real) { const t = H(90); fl = Math.round(lerp(Z.lo - .4, Z.hi + .4, onMain ? t : t * .75)); if (area < 45) fl = Math.min(fl, 2); else if (area > 500 && Z.tall && onMain) fl += 1 + (H(91) * 3 | 0); if (area < 14) fl = 1; if (area > 1500 && !Z.tall) fl = Math.min(fl, 3); if (area < 500 && LM.some(l => OPEN.has(l.n) && Math.hypot(l.x - cx, l.z + cy) < l.r)) { fl = 1; st = 0; nearL = 1; } }
      if (st < 2 && fl > 1) st = frd && frd.out < 14 && H(92) < (onMain ? Z.shop : frd.e.c <= 3 ? Z.shop * .8 : Z.shop * .45) ? 1 : 0;
    }
    const low = !LK && LOWS.find(l => Math.hypot(l[0] - cx, l[1] + cy) < l[2]); if (low) { fl = low[3]; st = 0; }
    if (b.fill) { fl = b.fill; st = 1; }
    const uf = LK ? LK.u : st === 5 ? 23 + (s * 3 | 0) : Z.up[H(3) * Z.up.length | 0], unif = uf > 22 && uf !== 30 && uf !== 31, gf = Z.g[H(4) * Z.g.length | 0], big = st < 3 && fl > 5, h = LK ? LK.stripe ? LK.h : fl * 3.2 : st > 4 ? b.h : fl * 3.2;
    const c = LK ? LK.c : low ? low[4] : st === 3 || st === 2 ? RED : st === 4 ? WHITE : st === 5 ? GLASS[s * 4 | 0] : Z.pal[H(5) * Z.pal.length | 0], top = h + (h > 5 ? .9 : .35), trim = LK ? LK.t || CREAM_T : H(1) < .5 ? c.clone().multiplyScalar(1.12) : TRIM[H(2) * TRIM.length | 0];
    const win = [[1, 2, 31, 30, 3, 1][H(3) * 6 | 0], [1, 4, 26, 30, 2][H(4) * 5 | 0]], bal = uf > 4 && uf < 9 ? uf : [5, 7, 8, 6, 7][H(5) * 5 | 0]; if (uf < 5 || uf === 30 || uf === 31) win[0] = uf;
    for (let i = 0; i < m; i++) {
      const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % m], L = Math.hypot(x1 - x0, y1 - y0); if (L < .05) continue; const nx = (y1 - y0) / L, nz = (x1 - x0) / L, ux = (x1 - x0) / L, uz = -(y1 - y0) / L, mid = [x0 + ux * L / 2 + nx * 3, -y0 + uz * L / 2 + nz * 3], rr = st === 1 && i !== b.fe && L > 3.4 ? nearRoad(mid[0], mid[1], 0, 4, 1) : null, front = i === b.fe || !!(rr && rr.out < 4), n = L < 1.7 ? 1 : Math.max(1, Math.round(L / 3.2)), W = { mx: x0, mz: -y0, ux, uz, nx, nz };
      for (let q = 0; q < n; q++) {
        const h2 = hash(s * 517 + q * 3.3 + i * 17.7), a0 = L * q / n, a1 = L * (q + 1) / n; let g = 0, u = 0, alt = 0;
        if (L >= 1.7) {
          if (LK) { u = alt = LK.u; g = LK.g; if (LK.u === 27 && h2 < .2) u = 0; }
          else if (st === 5) { g = u = alt = uf; if (front && L > 5) g = 16; }
          else if (st < 2 && unif) { u = alt = uf; if (!front && h2 < .3) u = alt = 0; g = st === 1 && front ? (h2 < .75 ? 10 + (h2 * 71 % 1 * 8 | 0) : 18 + (h2 * 37 % 1 * 3 | 0)) : front || uf === 39 || uf === 32 ? gf : 1; }
          else if (st > 1) { u = alt = 27; g = front || h2 < .3 ? 28 : 27; if (st === 4 && h2 < .25) u = 3; }
          else { const wd = front ? .05 : .24; u = h2 < wd ? 0 : front && h2 > .5 && n > 1 ? bal : win[h2 * 97 % 1 < .72 ? 0 : 1]; if (n > 2 && q === (n >> 1) && H(8) < .35) u = 9; alt = [0, 1, 4, 2][h2 * 31 % 1 * 4 | 0]; g = front ? (st === 1 ? (h2 < .7 ? 10 + (h2 * 71 % 1 * 8 | 0) : 18 + (h2 * 37 % 1 * 3 | 0)) : (gf === 34 ? 34 : h2 * 13 % 1 < .6 ? gf : [22, 1, 2, 21][h2 * 29 % 1 * 4 | 0])) : [0, 1, 0, 4, 30][h2 * 11 % 1 * 5 | 0]; if (!front && s > .985) { g = u = alt = 29; } }
        }
        const F = [[0, 0, g, u], [1, 0, g, u], [1, top, g, u], [0, top, g, u]]; if (L < 1.7) { F[1][0] = F[2][0] = L / 3.2; } if (LK && LK.stripe) { F.forEach(f => { f[2] = -3; }); F[0][0] = F[3][0] = a0; F[1][0] = F[2][0] = a1; }
        quad([[x0 + ux * a0, 0, -y0 + uz * a0], [x0 + ux * a1, 0, -y0 + uz * a1], [x0 + ux * a1, top, -y0 + uz * a1], [x0 + ux * a0, top, -y0 + uz * a0]], [nx, 0, nz], c, F, [s, h, alt, q + i * 5]);
        if (front && st < 2 && u === bal && n > 1) for (let f = 1; f < Math.min(fl, 6); f++) { const y = f * 3.2; wbox(W, a0 + .08, a1 - .08, y - .16, y, 0, .95, trim); if (bal === 7 || H(6) < .5) wbox(W, a0 + .08, a1 - .08, y, y + .95, .86, .95, c); else { wbox(W, a0 + .08, a1 - .08, y + .92, y + .98, .88, .93, TRIM[2]); wbox(W, a0 + .08, a1 - .08, y + .45, y + .48, .89, .92, TRIM[2]); const nb = 5; for (let z = 0; z <= nb; z++) { const a = lerp(a0 + .1, a1 - .1, z / nb); wbox(W, a - .015, a + .015, y, y + .93, .89, .92, TRIM[2]); } } }
      }
      if (st !== 5 && L > 2.5 && h > 3) wbox(W, -.06, L + .06, top - .1, top, -.02, .12, trim); if (LK && !LK.stripe && L > 4) for (let f = 1; f <= fl; f++) wbox(W, -.05, L + .05, f * 3.2 - .16, f * 3.2 + .04, 0, f === fl ? .34 : .14, trim);
      if (front && st < 2 && onMain && L > 5.5 && h < 26 && !nearL && !low && H(94) < Z.bill * (frd.e.c < 2 ? 1 : .5)) { const w = Math.min(L * .9, 11), bh = w * .49, a = L / 2, y = top + 1; wbox(W, a - w / 2 - .1, a + w / 2 + .1, y - .1, y + bh + .1, -.75, -.6, TRIM[2]); hoard(W, a, w, y, bh, -.58, H(95) * 4 | 0); for (let q = 0; q <= 4; q++) { const p = a + (q / 4 - .5) * w * .96; wbox(W, p - .05, p + .05, h, y + bh, -.85, -.75, TRIM[2]); } }
      if (front && st < 2 && L > 3) {
        if (H(9) < .75) for (let f = 1; f < Math.min(fl, 7); f++) wbox(W, 0, L, f * 3.2 - .12, f * 3.2, 0, H(10) < .5 ? .5 : .16, trim);
        const rd = nearRoad(x0 + ux * L / 2 + nx, -y0 + uz * L / 2 + nz, 0, 5, 1), gap = rd ? rd.out + 1 - (rd.e.c <= 2 ? 2 : .3) : 0;
        if (st === 1) {
          const nb = Math.max(1, Math.round(L / 6.4)), y = 2.72, bg = Z.big ? 1.35 : 1; for (let q = 0; q < nb; q++) { const w = Math.min(L / nb * .94, 7.6), a = L * (q + .5) / nb, id = H(20 + q) * 32 | 0, hh = Math.min(w * .25 * bg, 2.1); wbox(W, a - w / 2, a + w / 2, y - .04, y + hh + .04, .3, .4, TRIM[2]); board(W, a, w, y, hh, .41, id); if (H(30 + q) < .55) { const ac = PAINT[H(40 + q) * PAINT.length | 0].clone().multiplyScalar(.7), k = M.k, V = (a, y, d) => [W.mx + ux * a + nx * d, y, W.mz + uz * a + nz * d]; const A = [V(a - w / 2, 2.3, 1.7), V(a + w / 2, 2.3, 1.7), V(a + w / 2, 2.72, .3), V(a - w / 2, 2.72, .3)]; quad(A, [nx * .3, .95, nz * .3], ac, BF, [0, 9, 0, 0]); quad([A[3], A[2], A[1], A[0]], [0, -1, 0], ac, BF, [0, 9, 0, 0]); } }
          if (fl > 1 && H(12) < .4) { const w = Math.min(L * .6, 6), a = L * (.3 + .4 * H(13)); board(W, a, w, 3.2 * (1 + (H(14) * (fl - 1) | 0)) + 1, w * .25, .56, H(15) * 32 | 0); }
          if (fl > 1) for (let q = 0; q < nb; q++) if (H(80 + q) < Z.vs) { const hh = Math.min(3 + H(84 + q) * 3, (fl - 1) * 3.2); blade(W, L * (q + .06) / nb, 4.6, hh, hh * .25, H(87 + q) * 32 | 0); }
          if (H(16) < .3) { const y = 3.6, w = 2.6, a = H(17) < .5 ? .3 : L - .3, W2 = { mx: x0 + ux * a, mz: -y0 + uz * a, ux: nx, uz: nz, nx: -ux, nz: -uz }, W3 = { mx: W2.mx, mz: W2.mz, ux: -nx, uz: -nz, nx: ux, nz: uz }, id = H(18) * 32 | 0; board(W2, .3 + w / 2, w, y, w * .25, .05, id); board(W3, -.3 - w / 2, w, y, w * .25, .05, id); }
          if (gap > 1.6 && H(19) < Z.park) { const y = Math.atan2(nx, nz), cnt = Math.min(9, L / .8 | 0); let run = 0; for (let q = 0; q < cnt; q++) { const r = H(50 + q); if (r > .6) continue; const a = L * (q + .5) / cnt, d = Math.min(1.35, gap - .4), bk = ['pbike', 'pscoot', 'pbike', 'pmoped'][r * 40 % 4 | 0], bx = x0 + ux * a + nx * d, bz = -y0 + uz * a + nz * d, bw = y + (r < .3 ? 0 : Math.PI) + (H(60 + q) - .5) * .5; put(bk, bx, 0, bz, bw, 1, 1, r * 100 | 0); softItem(bk, 'bike', bx, bz, .6, 1.7, bw); run++; } }
        } else if (gap > 2.2 && gap < 16 && H(18) < Z.wall + (onMain ? 0 : .3)) {
          /* compound wall with a gate, garden behind it */
          const d = gap - .5, gw = L > 6 ? 3 : 2.4, gp = L * (H(21) < .5 ? .25 : .75), wc = H(22) < .5 ? c : TRIM[4], wh = 1.45 + H(23) * .5; const V = (a, d) => [x0 + ux * a + nx * d, -y0 + uz * a + nz * d]; const ok = a => { const p = V(a, d); return !onRoad(p[0], p[1], null, .3) && !inCols(cols, p[0], p[1]); };
          for (const [a0, a1] of [[-.6, gp - gw / 2], [gp + gw / 2, L + .6]]) if (a1 - a0 > .8 && ok(a0) && ok(a1) && ok((a0 + a1) / 2)) for (let n = Math.ceil((a1 - a0) / 3), q = 0; q < n; q++) { const b0 = lerp(a0, a1, q / n), b1 = lerp(a0, a1, (q + 1) / n), v0 = M.k; wbox(W, b0, b1, 0, wh, d - .2, d, wc); wbox(W, b0 - .04, b1 + .04, wh, wh + .09, d - .25, d + .05, trim); const p = V((b0 + b1) / 2, d - .1); soft(cols, p[0], p[1], b1 - b0, .3, Math.atan2(-uz, ux), { k: 'wall', G, v0, v1: M.k }); }
          if (ok(gp)) for (const q of [-1, 1]) wbox(W, gp + q * (gw / 2 + .12) - .18, gp + q * (gw / 2 + .12) + .18, 0, wh + .5, d - .3, d + .08, trim);
          for (let q = 0; q < 2; q++) if (H(24 + q) < .55 && d > 3) { const a = L * (.15 + .7 * H(26 + q)), p = V(a, d * (.35 + .4 * H(28 + q))); if (!inCols(cols, p[0], p[1])) put(H(28 + q) < .2 ? palmOf(q) : treeOf(H(35 + q) * 100 | 0), p[0], 0, p[1], H(29) * 6, .45 + H(31 + q) * .35, .5 + H(33 + q) * .35); }
          if (H(36) < .4 && d > 4.6) { const p = V(gp, d - 2.8); put('pcar', p[0], 0, p[1], Math.atan2(nx, nz), 1, 1, H(37) * 100 | 0); }
        }
      }
    }
    const V = R.map(q => new THREE.Vector2(q[0], q[1])), k = M.k, rc = ROOF[s * 53 % 4 | 0]; for (const v of V) { M.p.push(v.x, h, -v.y); M.n.push(0, 1, 0); M.c.push(rc.r, rc.g, rc.b); M.f.push(0, 0, -1, 0); M.s.push(0, 0, 0, 0); } M.k += V.length; for (const f of THREE.ShapeUtils.triangulateShape(V, [])) M.ix.push(k + f[0], k + f[1], k + f[2]);
    if (area > 45 && h > 3 && st < 3 && inRing(V, cx, cy)) {
      const e = b.fe >= 0 && b.fe < m ? b.fe : 0, [x0, y0] = R[e], [x1, y1] = R[(e + 1) % m], L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uz = -(y1 - y0) / L, W = { mx: cx, mz: -cy, ux, uz, nx: -uz, nz: ux }, fits = (x, z, a, d) => [[a, d], [-a, d], [a, -d], [-a, -d]].every(([p, q]) => inRing(V, x + ux * p + W.nx * q, -(z + uz * p + W.nz * q))), room = s > .22 && fits(cx, -cy, 1.75, 1.85); if (room) { wbox(W, -1.5, 1.5, h, h + 2.5, -1.6, 1.6, c); wbox({ ...W, ux: -W.ux, uz: -W.uz, nx: -W.nx, nz: -W.nz }, -1.5, 1.5, h, h + 2.5, 1.5, 1.6, c); quad([[cx - 1.7 * ux, h + 2.6, -cy - 1.7 * uz], [cx, h + 2.6, -cy], [cx, h + 2.6, -cy], [cx, h + 2.6, -cy]], [0, 1, 0], c, BF, B0); wbox(W, -1.7, 1.7, h + 2.5, h + 2.62, -1.8, 1.8, trim); }
      const nt = 1 + (area > 160) + (area > 400); for (let q = 0; q < nt; q++) { const a = (H(70 + q) - .5) * 1.6 + q * 1.7, on = room && q === 0, tx = cx + ux * (on ? 0 : 2.8 + a * .3) - uz * (on ? 0 : a), tz = -cy + uz * (on ? 0 : 2.8 + a * .3) + ux * (on ? 0 : a); if (on || fits(tx, tz, .8, .8)) put('tank', tx, on ? h + 2.6 : h, tz, a, .85 + H(73) * .35); } if (H(74) < .5) put('dish', cx - ux * 1.2, room ? h + 2.6 : h, -cy - uz * 1.2, Math.PI / 2);
    }
  }
  yield;
  /* raised footpaths with painted kerbs along the bigger streets */
  const kq = (P, N, A) => { const k = K.k; for (let i = 0; i < 4; i++) { K.p.push(...P[i]); K.n.push(...N); K.a.push(...A[i]); } K.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); K.k += 4; };
  /* boxes and sheets that run along a street: P is a list of [x, z, distance along], cross-section [offset, height] pairs */
  const along2 = (a, b, off, ya, yb, k, both, nd) => { const V = (t, y) => [t[0] + t[2] * off, y, t[1] + t[3] * off], N = [a[2] * nd, 0, a[3] * nd], hh = k > 4.5 ? 1 : yb - ya, A = [[0, a[4], k], [0, b[4], k], [hh, b[4], k], [hh, a[4], k]], p = [V(a, ya), V(b, ya), V(b, yb), V(a, yb)], f = nd > 0; if (f || both) kq([p[1], p[0], p[3], p[2]], f ? N : N.map(v => -v), [A[1], A[0], A[3], A[2]]); if (!f || both) kq(p, f ? N.map(v => -v) : N, A); };
  const top2 = (a, b, o0, o1, y, k) => { const V = (t, d) => [t[0] + t[2] * d, y, t[1] + t[3] * d]; kq([V(b, o0), V(a, o0), V(a, o1), V(b, o1)], [0, 1, 0], [[0, b[4], k], [0, a[4], k], [.15, a[4], k], [.15, b[4], k]]); };
  /* what stands between the two directions of a street */
  function* median(e) {
    const Z = edgeZone(e), kind = Z.med, isM = main(e); if (!e.ow && (!isM || e.w < 10.5 || kind === 'low' || Z.n === 'mylapore')) return;
    const n = Math.ceil(e.len / WST), w0 = e.ow ? e.w / 2 + .1 : 0, ok = []; e.wk = e.wk || new Uint8Array(n); const kk = isM ? Z.n === 'georgetown' ? 1.4 : 1.2 : 1;
    for (let q = 0; q <= n; q++) { const s = Math.min(e.len, q * WST); let h = 0; if (s > 6 && s < e.len - 6) { along(e, s, o); if (e.ow) { for (let d = .1; d < (isM ? 17 : 11); d += .5) if (onRoad(o.x - o.dz * (w0 + d), o.z + o.dx * (w0 + d), e, 0)) { h = Math.max(.12, d / 2); break; } } else h = .12; if (h && under(o.x - o.dz * (w0 + h), o.z + o.dx * (w0 + h))) h = 0; if (h && !e.ow && (onRoad(o.x, o.z, e, 1))) h = 0; } ok.push(h ? [o.x, o.z, -o.dz, o.dx, s, h] : null); }
    yield;
    let run = null; const close = () => { if (!run) return; const [a, b, w, hh, k0] = run, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L > 1 && hh > .5) { const oa = w0 + a[5], ob = w0 + b[5], x = (a[0] + a[2] * oa + b[0] + b[2] * ob) / 2, z = (a[1] + a[3] * oa + b[1] + b[3] * ob) / 2; if (kind === 'metro') solid2(cols, x, z, w, L + .3, Math.atan2(dx, dz)); else soft(cols, x, z, w, L + .1, Math.atan2(dx, dz), { k: 'wall', G, v0: 0, v1: 0, k0, k1: K.k, steel: kind === 'steel' }); } run = null; };
    for (let q = 0; q < n; q++) {
      const a = ok[q], b = ok[q + 1]; if (!a || !b) { close(); continue; } const wide = Math.min(a[5], b[5]) >= .5, y = KERB + .02, V = (t, d, y) => [t[0] + t[2] * (w0 + d), y, t[1] + t[3] * (w0 + d)], ends = [[ok[q - 1] ? null : a, 0], [ok[q + 2] ? null : b, 1]];
      if (wide && !(e.wk[q] & 1)) {
        e.wk[q] |= 1; const sk = kind === 'planter' || kind === 'low' ? 2 : 0; kq([V(b, 0, 0), V(a, 0, 0), V(a, .02, y), V(b, .02, y)], [-a[2], .1, -a[3]], [[0, b[4], kk], [0, a[4], kk], [.1, a[4], kk], [.1, b[4], kk]]); kq([V(b, .02, y), V(a, .02, y), V(a, .18, y), V(b, .18, y)], [0, 1, 0], [[.1, b[4], kk], [.1, a[4], kk], [.25, a[4], kk], [.25, b[4], kk]]); kq([V(b, .18, y), V(a, .18, y), V(a, a[5], y), V(b, b[5], y)], [0, 1, 0], [[0, b[4], sk], [0, a[4], sk], [1, a[4], sk], [1, b[4], sk]]);
        for (const [t, k] of ends) if (t) kq(k ? [V(t, t[5], 0), V(t, 0, 0), V(t, 0, y), V(t, t[5], y)] : [V(t, 0, 0), V(t, t[5], 0), V(t, t[5], y), V(t, 0, y)], [0, .8, 0], [[0, t[4], kk], [0, t[4], kk], [.2, t[4], kk], [.2, t[4], kk]]);
        if (sk === 2 && kind !== 'planter') { const r = hash(e.i * 2.3 + q * 5.1), d = a[5] * (.75 + .3 * r); if (r < .6) put(r < .4 ? 'bush' : 'bush2', a[0] + a[2] * (w0 + d), y, a[1] + a[3] * (w0 + d), r * 40, .4 + hash(q + r) * .35, .4 + r * .5); }
      }
      const kv = K.k, mid = t => w0 + t[5], r = hash(e.i * 2.3 + q * 5.1), lead = !e.ow || a[2] * .8 + a[3] * .6 > 0;
      if (kind === 'planter' && wide) { /* each half builds the face on its own side */
        const d = Math.min(a[5], 1.1), yb = .62, da = a[5] - d + .12, db = b[5] - d + .12; const F = (t, off, y) => [t[0] + t[2] * (w0 + off), y, t[1] + t[3] * (w0 + off)];
        kq([F(b, db, y), F(a, da, y), F(a, da, yb), F(b, db, yb)], [-a[2], 0, -a[3]], [[0, b[4], kk], [0, a[4], kk], [.4, a[4], kk], [.4, b[4], kk]]); kq([F(b, db, yb), F(a, da, yb), F(a, a[5], yb), F(b, b[5], yb)], [0, 1, 0], [[0, b[4], 2], [0, a[4], 2], [1, a[4], 2], [1, b[4], 2]]); for (const [t, k] of ends) if (t) { const dd = t === a ? da : db, P4 = [F(t, dd, y), F(t, t[5], y), F(t, t[5], yb), F(t, dd, yb)]; kq(k ? [P4[1], P4[0], P4[3], P4[2]] : P4, [0, .6, 0], [[0, t[4], kk], [0, t[4], kk], [.4, t[4], kk], [.4, t[4], kk]]); }
        const dd = a[5] - .25; put(r < .55 ? 'bush' : 'bush2', a[0] + a[2] * (w0 + dd), yb - .12, a[1] + a[3] * (w0 + dd), r * 40, .5 + r * .25, .4 + hash(q * 1.7 + e.i) * .35); if (lead && q % 5 === 2 && r < .5) put(['cassia', 'neem', 'cassia', 'coco'][r * 8 | 0], a[0] + a[2] * mid(a), yb, a[1] + a[3] * mid(a), r * 40, .34 + r * .2, .4 + r * .25);
      }
      if (lead) {
        const base = wide ? y : 0;
        const box = (hw, y0, y1, k, tk) => { const P = (t, d, yy) => [t[0] + t[2] * (mid(t) + d), yy, t[1] + t[3] * (mid(t) + d)], h = y1 - y0; kq([P(a, hw, y0), P(b, hw, y0), P(b, hw * .7, y1), P(a, hw * .7, y1)], [a[2], .15, a[3]], [[0, a[4], k], [0, b[4], k], [h, b[4], k], [h, a[4], k]]); kq([P(b, -hw, y0), P(a, -hw, y0), P(a, -hw * .7, y1), P(b, -hw * .7, y1)], [-a[2], .15, -a[3]], [[0, b[4], k], [0, a[4], k], [h, a[4], k], [h, b[4], k]]); kq([P(b, -hw * .7, y1), P(a, -hw * .7, y1), P(a, hw * .7, y1), P(b, hw * .7, y1)], [0, 1, 0], [[h, b[4], tk], [h, a[4], tk], [h, a[4], tk], [h, b[4], tk]]); for (const [t, kx] of ends) if (t) { const p = [P(t, -hw, y0), P(t, hw, y0), P(t, hw * .7, y1), P(t, -hw * .7, y1)]; kq(kx ? [p[1], p[0], p[3], p[2]] : p, [0, .5, 0], [[0, 0, k], [0, hw * 2, k], [h, hw * 2, k], [h, 0, k]]); } };
        const fence = (y0, y1, k) => { const P = (t, yy) => [t[0] + t[2] * mid(t), yy, t[1] + t[3] * mid(t)], p = [P(a, y0), P(b, y0), P(b, y1), P(a, y1)], u = [[0, a[4], k], [0, b[4], k], [1, b[4], k], [1, a[4], k]]; kq(p, [a[2], 0, a[3]], u); kq([p[1], p[0], p[3], p[2]], [-a[2], 0, -a[3]], [u[1], u[0], u[3], u[2]]); };
        let hw = .3, hh = 0; if (kind === 'jersey') { box(.3, base, base + (Z.bari || .85), 3, 3); hh = 1; } else if (kind === 'steel') { if (!wide) box(.16, 0, .2, kk, kk); fence(base + (wide ? 0 : .2), base + 1.15, 6); hh = 1; hw = .15; } else if (kind === 'metro') { hw = wide ? Math.min(a[5], 2.2) : .3; box(hw, base, base + 2.3, 4, 4); hh = 1; } else if (kind === 'planter' && wide) { hh = 1; hw = Math.min(a[5], 1.1) - .1; } else if (kind === 'planter' || kind === 'low' && !wide) box(.16, 0, .22, kk, kk);
        if (hh) { if (kind === 'metro' && run && Math.hypot(b[0] - run[0][0], b[1] - run[0][1]) < 28 && Math.abs((a[2] * run[0][3] - a[3] * run[0][2])) < .03) run[1] = b; else { close(); run = [a, b, hw * 2, 1, kv]; if (kind !== 'metro') close(); } }
        if (kind === 'metro' && q % 12 === 5) { const x = a[0] + a[2] * mid(a), z = a[1] + a[3] * mid(a); put('pier', x, 0, z, Math.atan2(a[2], a[3])); solid2(cols, x, z, 2, 2, 0); }
        else if (kind !== 'low' && (q * WST) % 32.5 < 1 || kind === 'low' && isM && !Z.marina && wide && (q * WST) % 32.5 < 1) { const x = a[0] + a[2] * mid(a), z = a[1] + a[3] * mid(a); put('lamp2', x, base, z, Math.atan2(a[2], a[3])); for (const g of [-1, 1]) put('pool', x + a[2] * g * 3.4, 0, z + a[3] * g * 3.4); }
      }
    }
    close();
  }
  for (const e of EC[key] || []) {
    if (elevated(e) || e.len < 8) continue;
    if (e.c <= 2 && !e.br) {
      const Z = edgeZone(e), kk = main(e) ? Z.n === 'georgetown' ? 1.4 : 1.2 : 1, pv = Z.marina ? -1 : Z.beach ? -2 : 0, n = Math.ceil(e.len / WST); e.wk = e.wk || new Uint8Array(n); const w0 = e.w / 2 + .04, wd = Z.marina ? 4.2 : Z.beach ? 2.8 : e.c < 2 ? 1.9 : 1.5, dy = (e.i % 5) * .004;
      for (const sd of [1, -1]) {
        const bit = sd > 0 ? 1 : 2, ok = []; for (let q = 0; q <= n; q++) { const s = Math.min(e.len, q * WST); along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd; let k = s > 1.5 && s < e.len - 1.5; if (k) for (const d of [.1, wd]) if (onRoad(o.x + nx * (w0 + d), o.z + nz * (w0 + d), e, .25)) { k = false; break; } ok.push(k ? [o.x, o.z, nx, nz, s] : null); }
        for (let q = 0; q < n; q++) {
          const a = ok[q], b = ok[q + 1]; if (!a || !b) continue; if (kk === 1 && hash(e.i * 3.1 + (q / 14 | 0) + sd) < .1) continue; e.wk[q] |= bit;
          const V = (t, d, y) => [t[0] + t[2] * (w0 + d), y + (y > 0 ? dy : 0), t[1] + t[3] * (w0 + d)], f = sd > 0, Q4 = (A, B, C, D, N, k) => f ? kq([A, B, C, D], N, k) : kq([B, A, D, C], N, [k[1], k[0], k[3], k[2]]);
          Q4(V(b, 0, 0), V(a, 0, 0), V(a, .02, KERB), V(b, .02, KERB), [-a[2], .1, -a[3]], [[0, b[4], kk], [0, a[4], kk], [.1, a[4], kk], [.1, b[4], kk]]); Q4(V(b, .02, KERB), V(a, .02, KERB), V(a, .17, KERB), V(b, .17, KERB), [0, 1, 0], [[.1, b[4], kk], [.1, a[4], kk], [.25, a[4], kk], [.25, b[4], kk]]); Q4(V(b, .17, KERB), V(a, .17, KERB), V(a, wd, KERB), V(b, wd, KERB), [0, 1, 0], [[0, b[4], pv], [0, a[4], pv], [1, a[4], pv], [1, b[4], pv]]); Q4(V(b, wd, KERB), V(a, wd, KERB), V(a, wd + .02, 0), V(b, wd + .02, 0), [a[2], 0, a[3]], [[0, b[4], pv], [0, a[4], pv], [1, a[4], pv], [1, b[4], pv]]);
          for (const [t, sg] of [[q && ok[q - 1] ? null : a, -1], [ok[q + 2] ? null : b, 1]]) if (t) { const nn = [-t[3] * sg * sd * -1, 0, t[2] * sg * sd * -1]; const A = V(t, 0, 0), B = V(t, wd, 0), C = V(t, wd, KERB), D = V(t, .02, KERB); kq([A, B, C, D], [0, .7, 0], [[0, t[4], kk], [0, t[4], kk], [.2, t[4], kk], [.2, t[4], kk]]); kq([B, A, D, C], [0, .7, 0], [[0, t[4], kk], [0, t[4], kk], [.2, t[4], kk], [.2, t[4], kk]]); }
        }
      }
    }
    if (e.c <= 2 && !e.br && e.len > 16) yield* median(e);
    if (!e.br && e.len > 14 && e.c <= 4) {
      const Z = edgeZone(e), M1 = main(e), back = e.w / 2 + (e.c <= 2 ? Z.marina ? 4.5 : Z.beach ? 3.1 : 2.2 : 1), st = 4, n = Math.floor(e.len / st), kind = M1 || e.c <= 2 ? Z.ed : Z.wall > .5 ? 'wall' : 'none';
      for (const sd of e.ow ? [-1] : [-1, 1]) {
        const P = []; for (let q = 0; q <= n; q++) {
          along(e, Math.min(e.len, q * st), o); const nx = -o.dz * sd, nz = o.dx * sd; let k = q * st > 3 && q * st < e.len - 3; if (k) for (const d of [0, 1.5, 3.4, 6, 8.5]) { const x = o.x + nx * (back + d), z = o.z + nz * (back + d); if (d < 4 && (onRoad(x, z, e, d ? .5 : 1.2) || under(x, z)) || blockedAt(x, z)) { k = false; break; } } if (k) { const t = areaAt(o.x + nx * (back + 5), o.z + nz * (back + 5)); if (t === 1 || t === 0 || t === 2) k = false; } P.push(k ? [o.x + nx * back, o.z + nz * back, -nx, -nz, q * st] : null);
        }
        yield; const wc0 = kind === 'stone' ? lin('#8f8573') : Z.pal[hash(e.nm + 3.7) * Z.pal.length | 0], tc = kind === 'stone' ? lin('#a09682') : lin('#cfc8b8'), wh = kind === 'stone' ? Z.n === 'besant' ? 2.9 : 2.3 : 1.7 + hash(e.nm + .7) * .35;
        if (kind !== 'none') for (let q = 0; q < n; q++) {
          const a = P[q], b = P[q + 1]; if (!a || !b) continue; const v0 = M.k, k0 = K.k, gate = (q + e.i * 5) % 11 === 5, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, W = { mx: a[0], mz: a[1], ux: dx / L, uz: dz / L, nx: -dz / L, nz: dx / L }, f = W.nx * a[2] + W.nz * a[3] > 0, W1 = f ? W : { mx: b[0], mz: b[1], ux: -W.ux, uz: -W.uz, nx: -W.nx, nz: -W.nz };
                    const ow = WALLS.find(w => Math.hypot(a[0] - w[0], a[1] - w[1]) < w[2]), kd = Z.marina && a[2] < 0 && a[1] > -1000 && a[1] < -430 ? 'sheet' : ow ? ow[4] : kind; if (kd !== 'none' && (kd === 'wall' || kd === 'stone')) { const wc = ow ? ow[3] : wc0; wbox(W1, -.02, L * (gate ? .15 : 1) + .02, 0, wh, -.12, .1, wc); if (gate) { wbox(W1, L * .15, L * .15 + .4, 0, wh + .5, -.2, .2, tc); wbox(W1, L - .4, L, 0, wh + .5, -.2, .2, tc); quad([[W1.mx + W1.ux * (L * .15 + .4), .05, W1.mz + W1.uz * (L * .15 + .4)], [W1.mx + W1.ux * (L - .4), .05, W1.mz + W1.uz * (L - .4)], [W1.mx + W1.ux * (L - .4), wh, W1.mz + W1.uz * (L - .4)], [W1.mx + W1.ux * (L * .15 + .4), wh, W1.mz + W1.uz * (L * .15 + .4)]], [W1.nx, 0, W1.nz], wc, [[0, 0, 21, 21], [1, 0, 21, 21], [1, wh * 1.35, 21, 21], [0, wh * 1.35, 21, 21]], [.4, 9, 21, 0]); } else { wbox(W1, -.03, L + .03, wh, wh + .1, -.17, .15, tc); wbox(W1, 0, .3, 0, wh + .22, -.15, .16, kind === 'stone' ? wc : tc); } }
          else if (kd === 'rail' || kd === 'fence') { if (gate) { for (const x of [0, L - .5]) wbox(W1, x, x + .5, 0, 2.3, -.25, .25, tc); } else { wbox(W1, -.02, L + .02, 0, .55, -.14, .12, tc); wbox(W1, 0, .28, 0, 1.95, -.15, .15, tc); along2(a, b, 0, .55, 1.8, kind === 'fence' ? 7 : 5, 1, 1); } }
          else if (kd === 'sheet') { along2(a, b, 0, 0, 2.5, 4, 1, 1); wbox(W1, 0, .08, 0, 2.6, -.2, -.06, TRIM[2]); }
          else if (kd === 'post') { wbox(W1, 0, .22, 0, 1, -.11, .11, tc); along2(a, b, 0, .1, 1, 6, 1, 1); }
          if (kd !== 'post' && kd !== 'none' && !gate) soft(cols, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L, .35, Math.atan2(-dz, dx), { k: 'wall', G, v0, v1: M.k, k0, k1: K.k, steel: kd !== 'wall' && kd !== 'stone' });
          /* greenery that leans over the wall */
          const r = hash(e.i * 7.7 + q * 3.1 + sd), dd = 1.6 + r * 3; if (r < .3 + Z.tree * .45) { const x = (a[0] + b[0]) / 2 - a[2] * dd, z = (a[1] + b[1]) / 2 - a[3] * dd; if (r < (Z.marina && sd * o.dz >= 0 ? .75 : .1 + Z.tree * .3) && (q % 2 || Z.marina) && !openView(x, z, hash(r * 77))) put(Z.sp[r * 97 % Z.sp.length | 0], x, 0, z, r * 60, .6 + r * .5, .65 + r * .5); else put(r * 50 % 1 < .5 ? 'bush' : 'bush2', x, 0, z, r * 60, .9, 1.1); }
        }
        /* beach side of the Marina: granite posts with two steel rails */
        if (Z.marina) { let pv = null; const VQ = []; for (let q = 0; q * 2.5 <= e.len; q++) { VQ.push([M.k, K.k]); along(e, q * 2.5, o); const d = e.w / 2 + .42, x = o.x - o.dz * sd * d, z = o.z + o.dx * sd * d; if (onRoad(x, z, e, .3) || q * 2.5 < 4 || q * 2.5 > e.len - 4 || q % 24 > 21) { pv = null; continue; } const t = [x, z, o.dz * sd, -o.dx * sd, q * 2.5], W1 = { mx: x, mz: z, ux: o.dx, uz: o.dz, nx: -o.dz, nz: o.dx }; wbox(W1, -.13, .13, KERB, KERB + .95, -.13, .13, lin('#a9a294')); if (pv) { along2(pv, t, 0, KERB + .1, KERB + .85, 6, 1, 1); soft(cols, x - o.dx * 1.25, z - o.dz * 1.25, .3, 2.5, Math.atan2(o.dx, o.dz), { k: 'wall', G, v0: VQ[q][0], v1: M.k, k0: VQ[q][1], k1: K.k }); } pv = t; if (q % 10 === 5 && sd * o.dz < 0) put('lantern', x + o.dz * sd * -1.2, KERB, z - o.dx * sd * -1.2, 0); } }
        /* kerb trees, kiosks, barricades */
        for (let s = 9 + 6 * hash(e.i + sd); s < e.len - 9; s += Z.tree > .55 ? 7.5 : 9) {
          const r = hash(e.i * 3.3 + s * 1.9 + sd * .7); along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd, d = e.w / 2 + (e.c <= 2 ? Z.marina ? 3.2 : 1.35 : .75), x = o.x + nx * d, z = o.z + nz * d; if (onRoad(x, z, e, .9) || under(x, z) || blockedAt(x, z)) continue; const nr = blockedAt(x + nx * .9, z + nz * .9), ta = areaAt(x + nx * 2, z + nz * 2); if (ta === 0 || ta === 1) continue; const y = e.c <= 2 ? .12 : 0;
          if (r < Z.tree * (M1 || e.c <= 2 ? .85 : .5)) { if (openView(x, z, hash(r * 77))) continue; const q = hash(r * 911), k = Z.sp[q * Z.sp.length | 0], tight = nr || blockedAt(x + nx * 3, z + nz * 3), c = (tight ? .8 : .92) * (e.w < 6 ? .86 : 1) + hash(q * 77) * .2; put(k, x, y, z, tight ? Math.atan2(-nx, -nz) + (hash(q * 31) - .5) * 1.2 : q * 60, c * (tight ? .8 : 1) * (.92 + q * .16), c, tight ? .17 : .04); solid2(cols, x, z, .5, .5, 0); }
          else if (nr) continue; else if (Z.park > .4 && e.c <= 3 && r > .9 - Z.park * .28) { const yw = Math.atan2(nx, nz); if (e.w > 8.5 && M1 && r > .82 && Z.vs < .3 && !Z.marina) { const t = e.w / 2 - .95, y2 = Math.atan2(o.dx, o.dz) + (e.ow || sd < 0 ? 0 : Math.PI); for (let k = 0; k < 1 + (r * 71 % 1 * 3 | 0); k++) { const px = o.x + nx * t + o.dx * k * 5.2, pz = o.z + nz * t + o.dz * k * 5.2; if (onRoad(px, pz, e, .3) || s + k * 5.2 > e.len - 14) break; put('pcar', px, 0, pz, y2, 1, 1, r * 1e5 + k * 7 | 0); solid2(cols, px, pz, 1.7, 3.9, y2); } } else if (e.w > 8.5 && M1 && r > .82) { const t = e.w / 2 - .8, y2 = Math.atan2(o.dx, o.dz) + (e.ow || sd < 0 ? 0 : Math.PI); for (let k = 0; k < 1 + (r * 71 % 1 * 3 | 0); k++) { const px = o.x + nx * t + o.dx * k * 3.1, pz = o.z + nz * t + o.dz * k * 3.1; if (onRoad(px, pz, e, .3) || s + k * 3.1 > e.len - 12) break; put('pauto', px, 0, pz, y2 + (hash(k + r) - .5) * .12); solid2(cols, px, pz, 1.35, 2.6, y2); } } else for (let k = 0; k < 6; k++) { const v = hash(r * 50 + k * 3.3); if (v < .25) continue; put(['pbike', 'pscoot', 'pbike', 'pmoped'][v * 40 % 4 | 0], x + o.dx * k * .72, e.c <= 2 ? KERB : 0, z + o.dz * k * .72, yw + .35 + (v - .5) * .4, 1, 1, v * 100 | 0); } }
          else if (M1 && Z.shop > .5 && r > .93) { put('kiosk', x + nx * .3, KERB, z + nz * .3, Math.atan2(-nx, -nz), 1, 1, r * 1e4 | 0); solid2(cols, x + nx * .3, z + nz * .3, 1.9, 1.5, Math.atan2(-nx, -nz)); }
          else if (M1 && e.c < 2 && r > .9) for (let q = 0; q < 2; q++) put('barricade', x + o.dx * q * 2.2 - nx * .8, KERB, z + o.dz * q * 2.2 - nz * .8, Math.atan2(nx, nz) + .1 * q);
        }
      }
      /* signals on yellow arms where main roads end at a crossing. Traffic keeps left */
      if (M1 && e.c < 2 && e.len > 45 && e.b >= 0 && NODES[e.b] && NODES[e.b].length > 2 && NODES[e.b].filter(L => L[0].c <= 2).length > 2) { along(e, e.len - 8.5, o); const x = o.x + o.dz * (e.w / 2 + .5), z = o.z - o.dx * (e.w / 2 + .5); if (!onRoad(x, z, e, .3) && !under(x, z) && !blockedAt(x, z)) { put('signal', x, KERB, z, Math.atan2(-o.dx, -o.dz)); solid2(cols, x, z, .4, .4, 0); } }
      yield;
    }
    /* poles and cables */
    if (!NOWIRE[edgeZone(e).n] && e.c >= 1 && e.c <= 4 && !e.br && e.len > 30) {
      const sd = hash(e.i) < .5 ? 1 : -1, off = e.w / 2 + (e.c <= 2 ? 1.75 : .5), st = 31, n = Math.floor(e.len / st); let pv = null; for (let q = 0; q <= n; q++) {
        along(e, (e.len - n * st) / 2 + q * st, o); const x = o.x - o.dz * sd * off, z = o.z + o.dx * sd * off; if (onRoad(x, z, e, .25) || inCols(cols, x, z)) { pv = null; continue; } const yw = Math.atan2(o.dx, o.dz), tr = hash(e.i + q * 3) < .06, y = e.c <= 2 ? .12 : 0; put(tr ? 'trans' : 'pole', x, y, z, yw); cols.push(solidRing(rectRing(x, z, tr ? 2.6 : .3, tr ? 1.6 : .3, yw)));
        if (pv) for (const [a, hh, sag] of [[-.65, 8.1, .5], [-.25, 8.1, .55], [.25, 8.1, .5], [.65, 8.1, .6], [-.45, 7.4, .7], [.45, 7.4, .9], [.1, 6.3, 1.1], [-.1, 6.1, 1.35]]) { const N = 7, c1 = Math.cos(yw) * a, s1 = -Math.sin(yw) * a; for (let t = 0; t < N; t++) for (const v of [t / N, (t + 1) / N]) WR.push(lerp(pv[0], x, v) + c1, hh + y - sag * 4 * v * (1 - v), lerp(pv[1], z, v) + s1); }
        for (let d = 0; d < 2; d++) if (hash(e.i + q * 7 + d) < .6) { const f = d ? 1 : -1, tx = x + o.dx * f * (6 + 9 * hash(q + d)) - o.dz * sd * 3.5, tz = z + o.dz * f * (6 + 9 * hash(q + d)) + o.dx * sd * 3.5; if (inCols(cols, tx - o.dz * sd * 2, tz + o.dx * sd * 2)) for (let t = 0; t < 5; t++) for (const v of [t / 5, (t + 1) / 5]) WR.push(lerp(x, tx, v), lerp(7.3 + y, 5.6, v) - 2 * v * (1 - v), lerp(z, tz, v)); }
        pv = [x, z];
      }
    }
    /* parked vehicles at the edge of side streets */
    if (e.c >= 2 && e.c <= 4 && e.len > 20 && !e.br) for (let s = 8; s < e.len - 8; s += 7) { const r = hash(e.i * 1.7 + s * 3.3), quiet = edgeZone(e).wall > .5; if (r > .3) continue; along(e, s, o); const sd = r * 50 % 1 < .5 ? 1 : -1, t = r < (quiet ? .012 : .035) ? 'cart' : r < (quiet ? .04 : .08) ? 'pauto' : r < (quiet ? .19 : .12) && e.w > 5 ? 'pcar' : ['pbike', 'pscoot', 'pmoped'][r * 90 % 3 | 0], wd = t === 'pcar' ? 1.7 : t === 'pauto' ? 1.35 : .7, off = e.w / 2 + (t === 'pcar' ? .35 : t === 'cart' ? 1.5 : .15), x = o.x - o.dz * sd * off, z = o.z + o.dx * sd * off; if (onRoad(x, z, e, .6) || inCols(cols, x, z) || (e.c <= 2 && t !== 'pauto' && t !== 'cart')) continue; const yw = Math.atan2(o.dx, o.dz) + (sd > 0 ? 0 : Math.PI) + (hash(s) - .5) * (wd < 1 ? .6 : .08); put(t, x, t === 'cart' && e.c <= 2 ? KERB : 0, z, yw, t === 'cart' ? .9 : 1, t === 'cart' ? .9 : 1, r * 1e4 | 0); if (wd < 1 || t === 'cart') softItem(t, t === 'cart' ? 'cart' : 'bike', x, z, wd, wd < 1 ? 1.8 : 2.6, yw); else solid2(cols, x, z, wd, t === 'pcar' ? 3.9 : 2.6, yw); }
  }
  yield;
  /* open plots: weeds, trees, a few parked things and food carts near the street */
  {
    const [ci, cj] = key.split('_').map(Number), X0 = BX[0] + ci * CH, Z0 = -(BX[1] + (cj + 1) * CH), st = 13, m = Math.floor(CH / st); let c = 0;
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
      const s = hash(ci * 71 + cj * 37 + i * 13.7 + j * 5.3), s2 = hash(s * 877), x = X0 + (i + s) * st, z = Z0 + (j + s2) * st; if (++c % 60 === 0) yield; if (s2 > .8) continue; const w = areaAt(x, z); if (w >= 0 && w !== 3 && w !== 6) continue;
      const r = nearRoad(x, z, 0, 5, 1); if (!r || r.out < 2.6 || r.out > 45 || under(x, z) || inCols(cols, x, z) || inCols(cols, x + 1.6, z) || inCols(cols, x - 1.6, z) || inCols(cols, x, z + 1.6) || inCols(cols, x, z - 1.6)) continue; const k = hash(s * 331 + s2);
      if (k < .24) openView(x, z, hash(k * 77)) || put(treeOf(k * 1e4 | 0), x, 0, z, k * 90, .45 + s * .5, .5 + s2 * .5); else if (k < .3) put(palmOf(k * 1e4 | 0), x, 0, z, k * 90, .9, .8 + s * .4); else if (k < .8) for (let q = 0; q < 1 + (s * 4 | 0); q++) put(q % 2 ? 'bush' : 'bush2', x + Math.cos(q * 2 + s * 9) * q * .9, 0, z + Math.sin(q * 2 + s * 9) * q * .9, s * 50 + q, .5 + hash(s + q) * .8, .4 + hash(s2 + q) * .7); else if (r.out < 9 && k < .9) { const y = Math.atan2(r.dx, r.dz); put(k < .84 ? 'cart' : k < .87 ? 'pauto' : 'pcar', x, 0, z, y + (s < .5 ? Math.PI : 0), k < .84 ? .9 : 1, k < .84 ? .9 : 1, s * 1e4 | 0); if (k < .84) softItem('cart', 'cart', x, z, 1.7, 2.4, y); else solid2(cols, x, z, 1.7, 3, y); }
    }
  }
  yield;
  const Tr = CITY.t[key] || []; for (let i = 0; i < Tr.length; i += 3) { const x = Tr[i] / 10, z = -Tr[i + 1] / 10, a = hash(x + z), p = Tr[i + 2] === 1; if (openView(x, z, .72 + hash(a * 51) * .28) || blockedAt(x, z)) continue; put(p ? palmOf(a * 1000 | 0) : treeOf(a * 1000 | 0), x, 0, z, a * 40, p ? .8 + a * .4 : .65 + a * .5, p ? .85 + hash(x) * .5 : .7 + hash(x) * .45); }
  const Ln = CITY.l[key] || []; for (let i = 0; i < Ln.length; i += 3) { const x = Ln[i] / 10, z = -Ln[i + 1] / 10, a = lampYaw(x, z), g = 0, nr = nearRoad(x, z, 0, 2, 0); if (nr && main(nr.e) && !nr.e.br && !['low'].includes(edgeZone(nr.e).med) && (nr.e.ow || nr.e.w > 10.5)) continue; put('lamp', x, g, z, a); put('pool', x + Math.sin(a) * 2.4, 0, z + Math.cos(a) * 2.4); }
  yield; pruneTrees(key, items, cols, blockedAt); yield;
  /* number lists into packed arrays a slice at a time: all at once held a frame up for 20 to 80 ms */
  const pack = function* (A, T, f = 1) { const o = new T(A.length), u8 = T === Uint8Array; for (let i = 0; i < A.length;) { const e = Math.min(A.length, i + 60000); if (u8) for (; i < e; i++) { const v = A[i]; o[i] = v < 0 ? 0 : v > 1 ? 255 : v * 255; } else if (f !== 1) for (; i < e; i++) o[i] = A[i] * f; else for (; i < e; i++) o[i] = A[i]; if (i < A.length) yield; } return o; };
  const mk = (p, n, at, ix, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p instanceof Float32Array ? new THREE.BufferAttribute(p, 3) : new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.BufferAttribute(n instanceof Int8Array ? n : Int8Array.from(n, v => v * 127), 3, true)); for (const [k, a, c] of at) g.setAttribute(k, a.length !== undefined && !(a instanceof Array) ? new THREE.BufferAttribute(a, c, a instanceof Uint8Array) : new THREE.Float32BufferAttribute(a, c)); if (ix) g.setIndex(ix instanceof Array ? ix : new THREE.BufferAttribute(ix, 1)); return new THREE.Mesh(g, mat); };
  if (M.k) { const ap = yield* pack(M.p, Float32Array); yield; const an = yield* pack(M.n, Int8Array, 127), ac = yield* pack(M.c, Uint8Array); yield; const af = yield* pack(M.f, Float32Array); yield; const as = yield* pack(M.s, Float32Array); yield; const ai = yield* pack(M.ix, M.k > 65535 ? Uint32Array : Uint16Array), m = mk(ap, an, [['color', ac, 3], ['aF', af, 4], ['aS', as, 4]], ai, facade); m.castShadow = m.receiveShadow = true; G.add(m); }
  yield;
  if (S.k) { const m = mk(S.p, S.n, [['uv', S.u, 2]], S.ix, signMat); m.receiveShadow = true; G.add(m); }
  if (K.k) { const m = mk(K.p, K.n, [['aK', K.a, 3]], K.ix, pathMat); m.receiveShadow = true; G.add(m); KM2 = m; }
  if (WR.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(WR, 3)); G.add(new THREE.LineSegments(g, wireMat)); }
  const [i, j] = key.split('_'); G.userData = { x: BX[0] + (+i + .5) * CH, z: -(BX[1] + (+j + .5) * CH), items, fm: FM, km: typeof KM2 === 'undefined' ? null : KM2, tris: M.ix.length / 3 }; G.children.forEach(c => { c.matrixAutoUpdate = false; }); colliders.set(key, cols); return G;
}
/* a tree has to stand on open ground: drop any whose trunk is in a wall, a building, a carriageway, under a deck, or on top of another tree.
   Streets reach over block edges, so the blocks around are looked at too, and trees already standing there make way for walls built later */
const TreeDrop = { wall: 0, road: 0, near: 0, kept: 0 };
function pruneTrees(key, items, cols, blockedAt) {
  const t0 = performance.now();
  const own = (b, x, z) => Math.abs((b.x0 + b.x1) / 2 - x) < .03 && Math.abs((b.z0 + b.z1) / 2 - z) < .03 && b.x1 - b.x0 < 1.3, [ci, cj] = key.split('_').map(Number), near = [], seen = [];
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const k = (ci + i) + '_' + (cj + j), c = colliders.get(k), g = chunks.get(k); if (c && g) near.push([c, g.userData.items]); }
  const inWall = (C, x, z, r, far) => { const others = C.filter(b => (b.x1 - b.x0 > 1.3 || b.z1 - b.z0 > 1.3) && (!b.soft || b.soft.k === 'wall') && x > b.x0 - 1.2 && x < b.x1 + 1.2 && z > b.z0 - 1.2 && z < b.z1 + 1.2); for (let q = 0; q < 7; q++) { const a = q * 1.0472, m = q < 6 ? r : 0, px = x + Math.cos(a) * m, pz = z + Math.sin(a) * m; if (inCols(others, px, pz) || far && ckey(px, pz) !== key && blockedAt(px, pz)) return true; } return false; };
  const sift = (its, C, test) => { for (const t of TREEK) { const L = its[t]; if (!L) continue; const keep = []; for (let i = 0; i < L.length; i += 7) { const x = L[i], z = L[i + 2], why = test(x, z, (TREES[t].tr || .2) * L[i + 4] + .12); if (why) { TreeDrop[why]++; for (let k = C.length; k--;) if (own(C[k], x, z)) C.splice(k, 1); } else for (let k = 0; k < 7; k++) keep.push(L[i + k]); } its[t] = keep; } };
  sift(items, cols, (x, z, r) => { const why = inWall(cols, x, z, r, true) || near.some(n => inWall(n[0], x, z, r)) ? 'wall' : onRoad(x, z, null, r - .05) || under(x, z) ? 'road' : seen.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.4) ? 'near' : ''; if (!why) { TreeDrop.kept++; seen.push([x, z]); } return why; });
  for (const [c, its] of near) sift(its, c, (x, z, r) => inWall(cols, x, z, r) ? 'wall' : '');
  TreeDrop.ms = (TreeDrop.ms || 0) + performance.now() - t0; TreeDrop.blocks = (TreeDrop.blocks || 0) + 1;
}
function soft(cols, x, z, w, d, a, s) { const b = solidRing(rectRing(x, z, w, d, a)); b.soft = s; cols.push(b); return b; }
function solid2(cols, x, z, w, d, a) { cols.push(solidRing(rectRing(x, z, w, d, a))); }
function lampYaw(x, z) { const r = nearRoad(x, z, 0, 3, 0) || nearRoad(x, z, 0); if (!r) return 0; const px = r.e.x[r.k] + r.dx * r.t, pz = r.e.z[r.k] + r.dz * r.t; return Math.atan2(px - x, pz - z); }
let job = null, jobK = '';
function streamChunks(x, z, budget) {
  const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), r = Math.ceil(viewR / CH), need = []; const t = performance.now(), end = g => { chunks.set(jobK, g); scene.add(g); Scatter.dirty = true; sun2.shadow.needsUpdate = true; job = null; };
  const run = () => { while (job) { const q = job.next(); if (q.done) { end(q.value); break; } if (performance.now() - t > budget) return false; } return true; };
  if (job && !run()) return 1;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = (cx + i) + '_' + (cy + j), d = Math.hypot(BX[0] + (cx + i + .5) * CH - x, -(BX[1] + (cy + j + .5) * CH) - z); if (d < viewR + 120 && !chunks.has(k) && (CITY.b[k] || CITY.t[k] || CITY.l[k] || EXTRA[k] || SOLID[k] || EC[k])) need.push([d, k]); }
  need.sort((a, b) => a[0] - b[0]); let left = need.length;
  for (const [, k] of need) { if (performance.now() - t > budget) break; job = buildChunk(k); jobK = k; if (!run()) break; left--; }
  for (const [k, g] of chunks) if (Math.hypot(g.userData.x - x, g.userData.z - z) > viewR + 420) { scene.remove(g); g.children.forEach(c => c.geometry.dispose()); chunks.delete(k); colliders.delete(k); Scatter.dirty = true; }
  return left;
}
/* one solid against a circle: how far and which way it pushes, or null */
function hitOne(b, p, r) {
  let ins = false, bd = 1e9, qx = 0, qz = 0; const q = b.p, n = q.length;
  for (let a = 0, c = n - 2; a < n; c = a, a += 2) { const x0 = q[c], z0 = q[c + 1], x1 = q[a], z1 = q[a + 1], dx = x1 - x0, dz = z1 - z0, t = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = x0 + dx * t, ez = z0 + dz * t, d = Math.hypot(p.x - ex, p.z - ez); if (d < bd) { bd = d; qx = ex; qz = ez; } if ((z1 > p.z) !== (z0 > p.z) && p.x < (x0 - x1) * (p.z - z1) / (z0 - z1) + x1) ins = !ins; }
  if (!ins && bd >= r) return null; let nx = p.x - qx, nz = p.z - qz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (ins) { nx = -nx; nz = -nz; } return [nx, nz, ins ? bd + r : r - bd];
}
/* push a circle out of walls. returns the push direction or null. rider: things that give way are knocked over instead */
function hitWalls(p, r, rider) {
  const cx = Math.floor((p.x - BX[0]) / CH), cy = Math.floor((-p.z - BX[1]) / CH); let hx = 0, hz = 0, hit = false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of colliders.get((cx + i) + '_' + (cy + j)) || []) {
    if (b.gone || p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue; const h = hitOne(b, p, r); if (!h) continue;
    if (b.soft && rider) { b.t = (b.t || 0) + 1; if (Give.v > 1.2 || b.t > 14) { Give.hit(b, rider); continue; } }
    p.x += h[0] * h[2]; p.z += h[1] * h[2]; hx += h[0]; hz += h[1]; hit = true;
  }
  if (!hit) return null; const l = Math.hypot(hx, hz) || 1; return [hx / l, hz / l];
}
/* how far a sight line gets before a wall (0..1) */
function sight(ax, az, bx, bz, ay, by) {
  let best = 1; const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), ks = new Set([ckey(ax, az), ckey(bx, bz)]), rx = bx - ax, rz = bz - az;
  for (const k of ks) for (const b of colliders.get(k) || []) { if (b.gone || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue; const q = b.p, n = q.length; for (let a = 0, c = n - 2; a < n; c = a, a += 2) { const sx = q[a] - q[c], sz = q[a + 1] - q[c + 1], d = rx * sz - rz * sx; if (Math.abs(d) < 1e-6) continue; const t = ((q[c] - ax) * sz - (q[c + 1] - az) * sx) / d, u = ((q[c] - ax) * rz - (q[c + 1] - az) * rx) / d; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; } }
  return best;
}


