/* The city: map data, streets, ground, buildings, street furniture.
   Metres everywhere. x = east, z = south, y = up. */
const LON0 = 80.268, LAT0 = 13.0385, KX = 108450, KY = 110610;
const geo = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KY];
const BX = CITY.box.map(v => v / 10), CH = CITY.ch;               // west, south, east, north (north positive)

/* hand made things: vertex colour, plaster and concrete grain, and a glow that switches on at night */
const propLook = {
  key: 'prop', tex: ['W', 'WN'], vhead: 'attribute float glow;varying float vG;flat varying float vKd;', vert: 'vG=glow>50.?0.:max(glow,0.);vKd=glow>50.?glow-100.:glow<0.?9.:0.;if(glow<0.){float h=dot(position,vec3(2.1,1.3,1.7));\n#ifdef USE_INSTANCING\nh+=instanceMatrix[3].x*3.1+instanceMatrix[3].z;\n#endif\ntransformed+=abs(objectNormal)*-glow*(sin(uT*2.3-h)*.6+sin(uT*4.1-h*1.9)*.3+sin(uT*.7+h)*.4);}', fhead: 'varying float vG;flat varying float vKd;',
  frag: `vec3 an=abs(wn),c=diffuseColor.rgb;vec2 tp=an.y>.6?vWP.xz:an.x>an.z?vWP.zy:vWP.xy,nr=vec2(0.);float ed=length(vWP-cameraPosition),nd=smoothstep(45.,8.,ed)*uMQ,n1=ns(tp*1.3+vWP.y*.2),n2=ns(tp*6.1+3.),n3=ns(tp*23.),bh=0.;int kd=int(vKd+.5);pA=.82+.18*smoothstep(0.,1.,vWP.y);pR=.86;
  if(kd==0){float g1=texture(tW,vec3(tp*vec2(.31,-.31),0.)).g/.37,g2=texture(tW,vec3(tp*vec2(.13,-.13),1.)).g/.215;c*=mix(1.,g1*.55+g2*.5,.8);if(wn.y<.6)c=mWall(c,vec2(vWP.x+vWP.z,max(vWP.y,0.)),99.,.37,/*age*/.5,pR);else c=mFade(c,.25);if(nd>0.)nr=((texture(tWN,vec3(tp*vec2(.31,-.31),0.)).xy*2.-1.)+(texture(tWN,vec3(tp*vec2(1.1,-1.1),2.)).xy*2.-1.)*.7)*nd;}
  else if(kd==1){float ch=smoothstep(.79,.84,n2*.3+n3*.4+n1*.26+ns(tp*57.)*.16+.08*smoothstep(.5,0.,vWP.y));c=mix(mFade(c,.12+.2*n1)*(.85+.25*n1),vec3(.1,.047,.025)*(.7+.6*n3),ch*.85);pR=mix(.4+.22*n1,.92,ch);}
  else if(kd==2){float ru=smoothstep(.7,.84,n2*.35+n3*.25+n1*.35+.15*smoothstep(.6,0.,vWP.y));c=mix(c*(.85+.35*n1),vec3(.12,.06,.03),ru*.6);pM=.6*(1.-ru);pR=.46+.2*n2+.25*ru;}
  else if(kd==3){c=c*.35+.004;pR=.06+.05*n1;}
  else if(kd==4){float gr=ns(vec2((vWP.x+vWP.z)*46.,vWP.y*3.1))*.6+ns(vec2((vWP.x-vWP.z)*13.,vWP.y*1.3))*.4;c=mFade(c,.15+.3*n1)*(.62+.7*gr);bh=gr*.0016*nd;pR=.74;}
  else if(kd==5){c=c*(.8+.4*n1)+.006;pR=.42+.25*n1;}
  else if(kd==6){c=mix(c,vec3(.78,.55,.22),.5)*(.75+.35*n1);pM=1.;pR=.26+.28*n2;}
  else if(kd==7){c*=.7+.6*h1(floor(tp*40.));pR=.52;}
  else if(kd==8){c*=.78+.4*n1;c=mix(c,vec3(.42,.38,.32),smoothstep(.6,.75,n2)*.35);pR=.92;}
  else{float f=ns(vec2((vWP.x+vWP.z)*7.,vWP.y*1.1)),wv=sin((vWP.x+vWP.z)*1900.)*.5+.5;c=mFade(c,.2+.15*n1)*(.72+.42*f);bh=f*.012*uMQ;pR=.95;}
  diffuseColor.rgb=mSettle(c,wn.y,tp,kd==3||kd==7?.18:kd==0?.42:.55,pR);
  totalEmissiveRadiance+=vColor*vG*uNight*2.2;`,
  norm: 'if(bh>0.)wn=mBump(wn,bh);else if(nd>0.&&kd==0){vec3 pT=abs(wn.y)>.6?vec3(1.,0.,0.):normalize(vec3(wn.z,0.,-wn.x)),pB=abs(wn.y)>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);wn=normalize(wn+(pT*nr.x+pB*nr.y)*.8);}',
  last: 'if(kd==9){' + THRU('.3') + '}'
};
const propMat = std({ vertexColors: true }, propLook);
const concMat = std({ color: lin('#8d877c') }, { key: 'conc', tex: ['W'], frag: `vec3 an=abs(wn);vec2 tp=an.y>.6?vWP.xz:an.x>an.z?vWP.zy:vWP.xy;diffuseColor.rgb*=texture(tW,vec3(tp*vec2(.3,-.3),2.)).rgb/.23;pR=.88;diffuseColor.rgb=mWall(diffuseColor.rgb,vec2(vWP.x+vWP.z,max(vWP.y,0.)),99.,.61,.6,pR);diffuseColor.rgb=mSettle(diffuseColor.rgb,wn.y,vWP.xz,.4,pR);pA=.92;` });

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


/* every part gets a kind (metal, wood, glass...) from its shape and colour unless it glows */
{ const add = Maker.prototype.add; Maker.prototype.add = function (g, x, y, z, col, glow = 0, rx = 0, ry = 0, rz = 0) { return add.call(this, g, x, y, z, col, glow || (typeof col === 'string' && MATS.kindOf(g, col) ? 100 + MATS.kindOf(g, col) : 0), rx, ry, rz); }; }
/* a sheet of cloth between four corners that moves in the wind. free(u, v) says how far each spot may move, in metres. Both sides are drawn */
Maker.prototype.cloth = function (A, B, C, D, nu, nv, col, free) {
  const P = (u, v) => [0, 1, 2].map(k => lerp(lerp(A[k], B[k], u), lerp(D[k], C[k], u), v)), q = [], w = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / nu, b / nv]); for (const t of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) { q.push(...P(...c[t])); w.push(-Math.max(1e-4, free(...c[t]))); } }
  const g = new THREE.BufferGeometry(), n = this.g.length; g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); this.add(g, 0, 0, 0, col); for (let i = 0; i < w.length; i++) this.g[n + i] = w[i]; return this;
};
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
vec3 cg(vec2 p){vec3 a=texture(tG,vec3(p,5.)).rgb;return mix(vec3(dot(a,vec3(.35,.5,.15))),a,.22)*vec3(1.03,1.,.95);}
vec3 dust(vec2 P){float m=smoothstep(.3,.7,ns(P*.23)*.6+ns(P*1.1+7.)*.4);return mix(gc(2.,P*.31)*vec3(.44,.62,.92),gc(3.,P*.27)*vec3(.82,1.08,1.45),m);}`;
/* open ground is never one tone: broad pale and dark sweeps, trodden bare earth, dry grass. Every patch is a photograph, and its edge follows the light and dark
   of the photograph, so it stays sharp up close */
const GVAR = `vec3 gv(vec3 r,vec2 P,float k){float a=ns(P*.019+9.),b=ns(P*.083+2.),c=ns(P*.9+4.);vec3 e3=gc(3.,P*.61),e6=gc(6.,P*.53);float t3=mLum(e3)/.185,t6=mLum(e6)/.24,t7=mLum(gc(7.,P*.19))/.18;
 r=mix(vec3(mLum(r))*vec3(1.1,1.,.82),r,1.-.3*k)*mix(1.,.56+.26*a+.24*b,k);
 r=mix(r,mDust*vec3(1.,.87,.74)*(.25+.75*t3)*(.45+.5*t7),smoothstep(-.02,.14,b*.6+c*.2+a*.2-.49+(t7-1.)*.2-(t6-1.)*.1)*.8*k);
 r=mix(r,e6*vec3(.44,.50,.42),smoothstep(0.,.18,a*.5+c*.35+(t6-1.)*.24-.5)*.55*k);return r*mix(1.,clamp(.3+.45*t3+.25*t6,.45,1.5),k*.85);}`;
const GNORM = 'wn=normalize(vec3((nr.x*2.-1.)*nk,1.,(1.-nr.y*2.)*nk));';
const WETG = 'float pu=smoothstep(.44,.66,ns(P*.21+4.)*.75+ns(P*.9)*.25)*uWet;diffuseColor.rgb*=1.-uWet*(.6+.1*pu);pR=mix(pR,mix(.75,.55,uPost),uWet*.85);nk*=1.-pu*.95;gPu=pu;gG=1.;';
const soil = `vec2 P=vWP.xz;float w=ns(P*.027+3.),b=ns(P*.55+7.),nk=1.;vec3 r=dust(P)*(.72+.5*ns(P*.06));vec3 nr=gn(3.,P*.27);`;
/* what each plot is, 1 m a dot, 2 km wrapped round: red kind, green metres to the nearest wall x20, blue which way it faces, alpha a number of its own */
const LAND = (() => { const t = new THREE.DataTexture(new Uint8Array(2000 * 2000 * 4), 2000, 2000, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return { value: t }; })();
const baseMat = std({}, { key: 'base', tex: ['G', 'GN'], fhead: 'uniform sampler2D tLand;uniform vec2 uLO;' + WLIB + GR + GVAR, uni: { ...WUNI, tLand: LAND, uLO: { value: new THREE.Vector2(BX[0], -BX[1]) } }, frag: soil + `
  pR=.95;vec2 lp=P-uLO;vec4 l0=texture(tLand,lp/2000.);float cl=0.;
  if(l0.r>.0004){vec2 lj=lp+(vec2(ns(P*1.9+3.),ns(P*1.9+21.))-.5)*1.1;vec4 lc=texelFetch(tLand,ivec2(mod(floor(lj),2000.)),0);cl=floor(lc.r*255.+.5);if(cl>.5){float db=l0.g*12.75,an=lc.b*1.5708,tv=lc.a,n5=ns(P*3.1),n6=ns(P*.17+11.);
  vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*P;vec3 ds=dust(P);
  float low=smoothstep(1.3,.1,db+n5*.7),dirt=.5;vec3 c5=cg(q*.29+tv*7.);
    if(cl<1.5){r=c5*mix(2.7,3.8,tv);nr=gn(5.,q*.29);vec2 f=abs(fract(q/vec2(2.7,3.1))-.5);float j=max(smoothstep(.4935,.4975,f.x),smoothstep(.4935,.4975,f.y));r*=1.-.6*j;r*=.74+.42*n6;r=mix(r,r*vec3(.5,.49,.47),smoothstep(.52,.78,ns(P*.7+5.)*.6+n5*.35));dirt=.35;}
    else if(cl<2.5){vec3 t=gc(4.,q*.42);r=t*mix(vec3(1.75,1.72,1.7),vec3(2.3,1.35,1.05),smoothstep(.45,.6,tv))*(.8+.35*n6);nr=gn(4.,q*.42);nk=1.2;dirt=.32;}
    else if(cl<3.5){vec3 gr=mix(gc(6.,P*.31),gc(6.,P.yx*.09),.4)*vec3(.4,.52,.34);float k=smoothstep(.3,.5,b*.55+n6*.5+.12-low*.25);r=mix(ds*vec3(.55,.5,.45),gr,k);nr=mix(nr,gn(6.,P*.31),k);dirt=0.;}
    else if(cl<4.5){vec3 e4=mix(vec3(dot(ds,vec3(.35,.5,.15))),ds,.5);r=mix(e4*vec3(.86,.8,.72),gc(2.,q*.23)*vec3(.5,.52,.6),.35)*(.8+.3*n6);r*=.93+.12*smoothstep(.3,.7,ns(vec2(q.x*9.,q.y*.8)));r=mix(r,gc(6.,P*.31)*vec3(.4,.5,.34),smoothstep(.42,.6,b*.4+n5*.25+n6*.12+low*.3));dirt=0.;}
    else if(cl<5.5){r=mix(gc(0.,q*.23)*vec3(.5),gc(1.,q*.21)*vec3(.9,.9,.96),n6);nr=gn(1.,q*.21);float bx=abs(fract(q.x/2.6)-.5)*2.6,by=fract(q.y/11.);float m=smoothstep(1.24,1.26,bx)*step(by,.43);m=max(m,smoothstep(.0045,.003,abs(by-.43)));r=mix(r,vec3(.5,.49,.45),m*smoothstep(.3,.6,n5*.5+b*.5)*.8);r*=1.-.35*smoothstep(.62,.8,ns(P*.9+3.));dirt=.4;}
    else if(cl<6.5){r=mix(gc(3.,P*.27)*vec3(.95,1.05,1.2),gc(7.,P*.2)*vec3(1.05,1.1,1.25),n6)*(.82+.25*b);dirt=0.;r=mix(r,gc(6.,P*.31)*vec3(.42,.5,.34),smoothstep(.6,.75,n6*.6+low*.5));}
    else if(cl<7.5){vec2 s=q/vec2(1.7,.85);s.x+=.5*mod(floor(s.y),2.);vec2 i=floor(s),f=fract(s);float j=step(.012,f.x)*step(.024,f.y);r=cg(q*.5+h1(i)*5.)*mix(2.4,3.8,h1(i+3.))*vec3(1.02,.98,.92)*mix(.4,1.,j);nr=gn(5.,q*.5);dirt=.25;}
    else if(cl<8.5){if(tv<.45){r=c5*mix(3.,4.4,fract(tv*9.));nr=gn(5.,q*.29);float j=smoothstep(.4925,.497,abs(fract(q.x/2.2)-.5));r*=.85-.5*j;}
      else if(tv<.75){vec2 s=q/vec2(1.25,.62),i=floor(s),f=fract(s);float j=step(.014,f.x)*step(.028,f.y);r=mix(vec3(.1,.105,.115),vec3(.21,.2,.185),h1(i+2.))*(.7+.6*gc(5.,q*.5).g/.13*.5)*mix(.45,1.,j);pR=.6;}
      else{r=c5*vec3(2.5,1.7,1.4);nr=gn(5.,q*.29);r*=.7+.4*n6;}
      r=mix(r,r*vec3(.45,.43,.4),smoothstep(.5,.8,ns(P*.8+5.)*.6+n5*.35)*.8);dirt=.4;}
    else if(cl<9.5){r=mix(gc(1.,P*.21)*vec3(.95,.93,.95),ds*.8,smoothstep(.35,.7,b*.6+n6*.5));dirt=.3;}
    else{vec2 i=floor(q/.3),f=fract(q/.3);vec3 a=mix(vec3(.42,.36,.28),vec3(.5,.47,.42),step(.5,fract(tv*13.))),c=mix(vec3(.3,.09,.055),vec3(.13,.17,.16),step(.5,fract(tv*29.)));r=mix(a,c,mod(i.x+i.y,2.))*(.85+.25*h1(i))*mix(.55,1.,step(.03,f.x)*step(.03,f.y));nk=.3;nr=vec3(.5,.5,.9);pR=.6;dirt=.2;}
    r=mix(r,ds*.72,dirt*smoothstep(.42,.85,b*.55+n6*.55));
    r*=1.-.45*low*smoothstep(.25,.6,n5*.5+b*.5);if(cl>.5&&(cl<2.5||cl>6.5))r=mix(r,gc(6.,P*.5)*vec3(.3,.4,.25),smoothstep(.62,.78,n5*.55+b*.25+low*.3)*low);}}
  if(cl<.5){float g=smoothstep(.55,.78,w*.75+b*.35);r=mix(r,gc(6.,P*.3)*vec3(.42,.5,.42),g*.75);float cc=smoothstep(.6,.66,ns(P*.045+40.));r=mix(r,gc(5.,P*.33)*4.2,cc*.7);r=gv(r,P,1.);}else r=gv(r,P,cl>2.5&&cl<4.5||cl>5.5&&cl<6.5?.8:.3);
  diffuseColor.rgb=r;` + WETG, last: WETLAST, norm: GNORM });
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
  mk([4, 3, 5, 6, 2], std({ vertexColors: true }, { key: 'area', tex: ['G', 'GN'], fhead: WLIB + GR + GVAR, uni: WUNI, frag: soil + `float t=floor(vColor.r*10.+.5),fl=0.;
    if(t<2.5){r=mix(gc(7.,P*.24),gc(7.,P.yx*.071),.45)*vec3(1.42,1.62,2.02)*(.86+.28*ns(P*.05));float gy=dot(r,vec3(.3,.6,.1));r=mix(vec3(gy)*vec3(1.09,1.,.84),r,.45)*(.9+.2*ns(P*31.))*(.93+.14*ns(P*7.));nr=gn(7.,P*.24);nk=1.1;
      float ds=P.x-shoreX(P.y);if(ds>-26.&&ds<30.){float sw=swash(P),wt=smoothstep(-17.,-7.,ds);r*=mix(1.,.5,wt);nk*=1.-wt*.8;fl=wt*.55;float fm=smoothstep(sw-.25,sw+.25,ds);vec4 sf=surf(P,ds);r=mix(r,sf.rgb,fm*smoothstep(sw,1.,ds));float ed=max(smoothstep(.45,.0,abs(ds-sw-.3))*smoothstep(.2,.6,ns(P*5.)*.6+ns(P*17.)*.4),fm*sf.a);r=mix(r,vec3(.7,.72,.7),clamp(ed,0.,.9));fl=max(fl,fm*(1.-clamp(ed,0.,1.)));}}
    else if(t>5.5){float j=ns(P*.04);r=mix(gc(4.,P*.32)*vec3(1.7,1.85,2.1),gc(5.,P*.27)*3.1,smoothstep(.4,.6,j))*.85;nr=mix(gn(4.,P*.32),gn(5.,P*.27),smoothstep(.4,.6,j));r=mix(r,dust(P),smoothstep(.55,.9,b*.5+w*.6)*.6);}
    else{float k=t<3.5?.82:t<4.5?.5:.6;float g=smoothstep(1.-k,1.25-k,w*.5+b*.35+ns(P*.13)*.3);vec3 gr=mix(gc(6.,P*.29),gc(6.,P.yx*.083),.4)*(t<4.5?vec3(.36,.46,.36):vec3(.55,.55,.42));r=mix(r*(t>3.5&&t<4.5?.6:.9),gr,g);nr=mix(nr,gn(6.,P*.29),g);}
    r=gv(r,P,t<2.5?.2*(1.-fl):t>5.5?.45:.95);diffuseColor.rgb=r;pR=.96;gF=fl;` + WETG, last: WETLAST + `if(gF>.01){vec3 wV=normalize(cameraPosition-vWP);float wF=(.02+.98*pow(1.-max(wV.y,0.),5.))*gF*.9;outgoingLight=mix(outgoingLight,refl(vWP,wV,wv(vWP.xz,1.7,vec2(.05,.02))*.03,1.5),wF);}`, norm: GNORM }), -53);
  mk([1, 0], waterMat, -54);
}
/* streets */
const roadMat = std({}, {
  key: 'road', tex: ['G', 'GN'], vhead: 'attribute vec4 aR;attribute vec2 aQ;varying vec4 vR;varying vec2 vQ;', vert: 'vR=aR;vQ=aQ;', fhead: 'varying vec4 vR;varying vec2 vQ;' + WLIB + GR, uni: WUNI,
  frag: `float x=vR.x,s=vR.y,hw=vR.z,L=vR.w,k0=floor(vQ.x+.5),c=mod(k0,10.),ow=step(9.5,k0),on0=step(.01,hw);vec2 P=vWP.xz,P2=mat2(.8,.6,-.6,.8)*P;float e=hw>.01?abs(x)/hw:0.,ed=hw>.01?hw-abs(x):9.,nk=.9;
  float n1=ns(P*.13),n2=ns(P*.9),n3=ns(P*.031+5.),mx=smoothstep(.36,.7,n1*.55+n3*.5);
  vec3 r=mix(gc(0.,P*.23)*vec3(.47,.48,.5),gc(1.,P2*.21)*vec3(1.05,1.04,1.12),mx),nr=mix(gn(0.,P*.23),gn(1.,P2*.21),mx);
  r*=(.62+.72*clamp(gc(0.,P2*.037).g/.45,0.,1.)+.18*n3)*(c<1.5?.68:c<2.5?.8:.95);pR=.88;
  /* two-tone: whole lanes relaid at different times, old ones grey and bleached, new ones dark, with a tarred joint between */
  float edv=length(vWP-cameraPosition),near=smoothstep(26.,4.,edv)*uMQ;
  if(on0>.5&&c<3.5){float sx=step(0.,x),sq=(s+sx*17.+(n2-.5)*2.6)/47.,sg=floor(sq),lh=mix(h1(vec2(sg*1.7+sx*9.,c+3.)),h1(vec2((sg+1.)*1.7+sx*9.,c+3.)),smoothstep(.955,1.,fract(sq))),ja=abs(x)+n2*.05;r=mix(r,vec3(mLum(r))*vec3(1.07,1.,.89),.75)*mix(.7,1.,smoothstep(.1,.9,lh));pR+=.05*lh;r*=1.-.5*smoothstep(.07,.03,ja)*step(.42,ns(vec2(s*.3,sx*7.)));}
  if(near>0.){float g=gc(0.,P*1.37).g/.36,g4=gc(1.,P2*2.3).g/.07;r*=mix(1.,clamp(g*.55+g4*.45,.35,2.),near*.55);nr=mix(nr,(nr+gn(0.,P*1.37)*1.)*.5,near*.6);nk+=.9*near;}
  if(c>2.5){float k=smoothstep(.35,.7,ns(P*.05+9.));r=mix(r*1.12,gc(5.,P*.3)*vec3(3.,2.8,2.5),k*.55);nr=mix(nr,gn(5.,P*.3),k*.5);}
  if(on0>.5&&c<3.5){float tr=abs(fract(abs(x)/1.75+.25)-.5),tk=smoothstep(.2,.42,tr)*(1.-smoothstep(.8,.95,e));r*=1.-.33*tk*(.6+.6*n1);pR-=.07*tk;nk*=1.-.3*tk;
    /* oil and soot down the middle of the lane, between the wheels */
    float ol=smoothstep(.16,.02,tr)*smoothstep(.35,.75,ns(vec2(x*3.,s*.23))*.6+n2*.4)*(1.-smoothstep(.8,.95,e));r*=1.-.5*ol;pR-=.03*ol;}
  /* tar patches, trench cuts, manholes */
  if(on0>.5){vec2 q=vec2((x+40.)/2.3,s/6.1),id=floor(q),f=fract(q);float h=h1(id+c*7.),lo=.08+.3*h1(id+3.),hi=.95-.35*h1(id+5.);if(h<.2){float pk=h1(id+31.),n8=ns(P*2.3)*.6+ns(P*7.1)*.4-.5,fx=f.x+n8*.13,fy=f.y+n8*.06,k=smoothstep(lo,lo+.03,fy)*(1.-smoothstep(hi,hi+.03,fy))*smoothstep(.07,.15,fx)*(1.-smoothstep(.85,.93,fx));r=mix(r,r*vec3(.97,.985,1.03)*(pk<.8?.58:.8)*(.55+.45*gc(1.,P*.31).g/.11),k*.85);r*=1.-.35*smoothstep(0.,.35,k)*smoothstep(1.,.65,k);pR-=k*.08;}
    float hs=floor(s/43.),xc=(h1(vec2(hs,c+2.))-.5)*hw*1.2,mh=length(vec2(x-xc,mod(s,43.)-20.));if(c<3.5){r=mix(r,vec3(.055,.05,.047)*(.7+.5*step(.5,fract((P.x+P.y)*9.))),1.-smoothstep(.31,.33,mh));r*=1.-.4*(1.-smoothstep(.0,.06,abs(mh-.36)));}}
  if(on0>.5&&c<3.5){float i=floor(s/57.),z=mod(s,57.),h=h1(vec2(i,c+5.));if(h<.4){float xx=(h1(vec2(i,9.))-.5)*hw*1.1+(z-20.)*(h-.2)*.12,k=smoothstep(14.,17.,z)*(1.-smoothstep(19.+h*22.,24.+h*22.,z));float t=min(abs(x-xx),h<.18?abs(x-xx-1.35):9.);r*=1.-.5*k*smoothstep(.11,.06,t)*(.55+.45*ns(P*7.));}
    vec2 oc=vec2(floor(x/3.),floor(s/5.3)),of=vec2(mod(x,3.),mod(s,5.3))-vec2(.6+1.8*h1(oc+3.),1.+3.3*h1(oc+8.));float od=length(of*vec2(1.2,.8));r*=1.-.42*step(h1(oc+1.),.32)*smoothstep(.34+.25*n2,.05,od);}
  float ho=smoothstep(.8,.9,ns(P*.31+17.)*.8+n2*.2+gc(0.,P*.6).g*.2-.05)*smoothstep(1.4,2.6,c+n3)*.7;vec3 hd=dust(P);r=mix(r,mix(vec3(dot(hd,vec3(.3,.6,.1))),hd,.42)*.36,ho*.8);nk+=ho;

  float w=fwidth(x)+.008,ws=fwidth(s)+.01,m=0.,endD=min(s,L-s);
  if(c<2.5&&hw>0.){
    float on=smoothstep(7.,8.,endD),wear=smoothstep(.34,.72,ns(P*3.1)*.36+ns(P*.23+3.)*.5+gc(0.,P*.7).g*.55+ns(P*19.)*.14)*(.72+.28*ns(P*.9+8.));
    float eg=1.-smoothstep(.055,.055+w,abs(abs(x)-hw+.45)),dash=smoothstep(0.,ws,mod(s,9.))*(1.-smoothstep(3.,3.+ws,mod(s,9.)));
    float mid=ow>.5?0.:1.-smoothstep(.06,.06+w,abs(abs(x)-.15));if(c>1.5)mid=ow>.5?0.:(1.-smoothstep(.06,.06+w,abs(x)))*dash;
    float ln=ow>.5?1.-smoothstep(.055,.055+w,abs(x)):1.-smoothstep(.055,.055+w,abs(abs(x)-hw*.52));if(c>1.5&&ow<.5)ln=0.;
    vec3 mc=c<1.5&&ow<.5&&mid>.1?vec3(.55,.36,.05):vec3(.56,.55,.52);m=max(max(eg*.75,mid),ln*dash)*on;
    if(c<1.5&&vQ.y>.5&&L>45.){float z=smoothstep(3.2,3.2+ws,endD)*(1.-smoothstep(6.2,6.2+ws,endD));float q=mod(x+50.,1.);float zb=z*smoothstep(0.,w,q)*(1.-smoothstep(.5,.5+w,q))*step(e,.94);zb=max(zb,smoothstep(7.4,7.4+ws,endD)*(1.-smoothstep(7.75,7.75+ws,endD))*step(e,.94));if(zb>m){mc=vec3(.56,.55,.52);m=zb;}}
    m*=wear*.92;r=mix(r,mc,m);pR-=m*.2;
  }
  float du=on0*(1.-smoothstep(0.,c<2.5?1.15:.9,ed+n2*1.1-.5))+(c>2.5?.32*smoothstep(.4,.8,n1):.12*smoothstep(.55,.9,n1));du=clamp(du,0.,1.)*(c<1.5?.38:1.);{vec3 d5=dust(P);r=mix(r,mix(vec3(mLum(d5))*vec3(1.08,1.,.88),d5,.5)*.92,du*.8);}nr=mix(nr,gn(3.,P*.27),du*.8);pR=mix(pR,.96,du);
  diffuseColor.rgb=r;` + WETG.replace('ns(P*.9)*.25)', 'ns(P*.9)*.25+on0*(.2*smoothstep(1.5,.3,ed)-.17))'), last: WETLAST, norm: GNORM
});
const walkMat = std({}, { key: 'walk', tex: ['G', 'GN'], fhead: WLIB + GR, uni: WUNI, frag: soil + 'float k=smoothstep(.35,.6,w*.6+b*.4);r=mix(r*.8,cg(P*.3)*3.3,.35+k*.6);nr=mix(nr,gn(5.,P*.3),k);diffuseColor.rgb=r;pR=.95;' + WETG, last: WETLAST, norm: GNORM });
{
  const walk = new Ribbon(), road = new Ribbon(), order = EDGES.filter(e => !elevated(e)).sort((a, b) => a.c - b.c);
  for (const e of order) { road.strip(e); if (e.c <= 2) walk.strip(e, 2.1); }
  NODES.forEach(L => { let r = 0, c = 9, x, z; for (const [e, d] of L) if (!elevated(e)) { const k = d > 0 ? 0 : e.n - 1; x = e.x[k]; z = e.z[k]; r = Math.max(r, e.w / 2); c = Math.min(c, e.c); } if (r) { if (c <= 2) walk.disc(x, z, r + 1.8, c); road.disc(x, z, r, c); } });
  { const a = Near.add(flat(walk.mesh(walkMat), -56)), b = Near.add(flat(road.mesh(roadMat), -60)); scene.add(a, b); Mirror.hide.push(a, b); }
}
/* lets vehicles and walls sit on the ground, and gives contact shade something to work with */
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc })); m.renderOrder = -50; m.frustumCulled = false; scene.add(m); baseGround.userData.d = m; Mirror.hide.push(m, sky, rain); }

/* rail lines on the ground, and the raised MRTS line */
const railLine = (pts, w, y) => { const n = pts.length / 2, x = [], z = [], cum = [0]; for (let k = 0; k < n; k++) { x.push(pts[k * 2] / 10); z.push(-pts[k * 2 + 1] / 10); if (k) cum.push(cum[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1])); } return { x, z, cum, n, len: cum[n - 1], w, c: 0, a: 0, b: 0, h: null }; };
const railMat = std({}, { key: 'rail', tex: ['G', 'GN'], vhead: 'attribute vec4 aR;varying vec4 vR;', vert: 'vR=aR;', fhead: 'varying vec4 vR;' + GR, frag: `vec2 P=vWP.xz;float nk=2.;vec3 nr=gn(0.,P*.9),r=gc(0.,P*.9)*vec3(.62,.52,.44)*(.5+h1(floor(P*7.)));if(mod(vR.y,.65)<.24&&abs(vR.x)<1.3){r=vec3(.23,.215,.195)*(.75+.5*ns(P*2.1));nk=.2;}float gd=abs(abs(vR.x)-.84);r=mix(r,vec3(.11,.066,.042),smoothstep(.5,.06,gd)*.55);if(vR.x*vR.x<.25)r*=1.-.4*smoothstep(.45,.75,ns(P*.8));if(gd<.05){float hd=1.-smoothstep(.02,.028,gd);r=mix(vec3(.1,.052,.03)*(.7+.6*ns(P*9.)),vec3(.52,.5,.48),hd);pM=hd;pR=mix(.9,.24+.12*ns(P*3.),hd);nk=0.;}diffuseColor.rgb=r;`, norm: GNORM });
{ const R = new Ribbon(); for (const r of CITY.rail) if (!r[0]) R.strip(railLine(r[1], 3.6)); { const f = flat(R.mesh(railMat), -57); scene.add(f); Mirror.hide.push(f); } }
let MRTS;
{
  const r = CITY.rail.filter(r => r[0]).map(r => railLine(r[1], 9)).sort((a, b) => b.len - a.len)[0], src = r;
  /* even 20 m steps */
  const n = Math.floor(src.len / 20), x = [], z = [], cum = [], o = {}; for (let k = 0; k <= n; k++) { along(src, k * 20, o); x.push(o.x); z.push(o.z); cum.push(k * 20); }
  MRTS = { x, z, cum, n: n + 1, len: n * 20, w: 9, c: 0, a: 0, b: 0, h: z.map(v => 8.4 * (1 - smooth(4190, 4490, -v))) };
}

/* a raised deck with walls; used by flyovers and the MRTS */
const deckMat = std({ vertexColors: true, side: THREE.DoubleSide }, { key: 'deck', tex: ['W'], frag: `vec3 an=abs(wn);vec2 tp=an.y>.6?vWP.xz:vec2(vWP.x+vWP.z,vWP.y);vec3 ct=texture(tW,vec3(tp*vec2(.27,-.27),2.)).rgb/.225;diffuseColor.rgb*=ct*(1.-.45*smoothstep(.5,.8,ns(vec2((vWP.x+vWP.z)*1.1,vWP.y*.1))));pR=.88;if(an.y<.6)diffuseColor.rgb=mWall(diffuseColor.rgb,vec2(vWP.x+vWP.z,mod(vWP.y,3.2)+1.6),1.6,.23,.75,pR);pA=an.y>.6&&wn.y<0.?.8:.8;if(wn.y<-.4)totalEmissiveRadiance+=diffuseColor.rgb*.16*(1.-uNight);` });
function deck(E, solid, rail) {
  const p = [], c = [], A = lin('#a8a094'), B = lin('#d9c94a'), K = lin('#33302c');
  const quad = (a, b, d, e, col) => { for (const v of [a, b, d, a, d, e]) { p.push(...v); c.push(col.r, col.g, col.b); } };
  for (const e of E) {
    const hw = e.w / 2 + .35;
    for (let k = 0; k < e.n - 1; k++) {
      const [ax, az] = normalAt(e, k), [bx, bz] = normalAt(e, k + 1), h0 = e.h[k], h1 = e.h[k + 1]; if (h0 + h1 < .1) continue;
      const lo = h => h < (solid ? 2.4 : 3.4) ? 0 : h - 1.3, P = (m, s, y, w = hw) => m ? [e.x[k + 1] + bx * s * w, y, e.z[k + 1] + bz * s * w] : [e.x[k] + ax * s * w, y, e.z[k] + az * s * w];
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
  for (const [L, step] of [[F, 24], [[MRTS], 20]]) for (const e of L) for (let s = step / 2; s < e.len; s += step) {
    const r = e.w * .16; let best = null; for (const d of [0, 3, -3, 6, -6, 9, -9]) { if (s + d < 0 || s + d > e.len) continue; along(e, s + d, o); if (o.y < 3) continue; const g = Math.min(r, roadGap(o.x, o.z) - .5); if (!best || g > best[3] + .01) best = [o.x, o.z, o.y - 1.2, g]; if (g >= r) break; }
    if (best && best[3] >= .7) pil.push(best);
  }
  const g = new THREE.CylinderGeometry(1, 1, 1, 10); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, concMat, pil.length), M = new THREE.Matrix4();
  pil.forEach((q, i) => im.setMatrixAt(i, M.makeScale(q[3], q[2], q[3]).setPosition(q[0], 0, q[1]))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  var PILLARS = pil;
}

function patch2(m, from) { patch(m, from.userData.o); m.stencilWrite = false; m.depthTest = m.depthWrite = true; m.side = THREE.DoubleSide; }
/* free ground between a point and the closest kerb, looking into the neighbouring grid squares too */
function roadGap(x, z) { let g = 99; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = RG.get(gk(x + i * 14, z + j * 14)) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (elevated(e) && !e.bw) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); g = Math.min(g, Math.hypot(x - ax - dx * t, z - az - dz * t) - e.w / 2); } } return g; }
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
  mount: { lo: 3, hi: 7, shop: .72, up: [39, 26, 32, 31, 39, 2, 38], g: [16, 21], pal: CITYW, tree: .42, sp: ['rain', 'neem', 'pungai'], ed: 'wall', wall: .2, park: .45, bill: .42, vs: .35, big: 1, tall: 1, fill: .85 },
  office: { lo: 4, hi: 8, shop: .6, up: [39, 23, 25, 32, 31, 24, 39], g: [16, 34, 21], pal: CITYW.concat(STONEW), tree: .5, sp: ['rain', 'neem', 'pungai', 'banyan'], ed: 'wall', wall: .8, park: .25, bill: .3, vs: .1, tall: 1, fill: .55 },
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
/* ---------- fronts seen from close by ----------
   Within about 45 m of the player the flat facade picture gives way to a built front with the same layout: openings cut in the wall, frames,
   grilles, sills, sunshades, balconies, doors, and a room worked out behind each pane. The two are swapped pixel by pixel over the last few metres, so nothing jumps.
   aU: metres along and up, then two values for the surface; aK: surface, seed */
const uDC = { value: new THREE.Vector3(0, 0, -10) }, FTOP = 28.8; T.E = { value: null }; T.EN = { value: null };
const NEARK = 'float fk=(length(vWP.xz-uDC.xy)-uDC.z+4.)/4.,fh=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));';
const FACADE = {
  key: 'facade', uni: { uDC }, tex: ['F', 'FN', 'FM', 'W', 'G', 'E', 'EN'], vhead: 'attribute vec4 aF;attribute vec4 aS;varying vec4 vFq;flat varying vec4 vS;', vert: 'vFq=aF;vS=aS;', fhead: 'uniform vec3 uDC;varying vec4 vFq;flat varying vec4 vS;',
  frag: `vec4 vF=vFq;/*cut*/if(vF.w>99.){vF.w-=100.;if(vF.y<${FTOP.toFixed(1)}){` + NEARK + `if(fh>=fk)discard;}}/*end*/
  vec2 nr2=vec2(0.);vec3 paint=diffuseColor.rgb,fn=vec3(.5,.5,.85);vec2 hp=vec2(vWP.x*abs(wn.z)+vWP.z*abs(wn.x),vWP.y);float fg=0.;pA=.86+.14*smoothstep(0.,1.5,vWP.y);
  if(vF.z<-2.5){ /* temple wall: red and white stripes, blackened by rain */
    float st=smoothstep(.0,.03,abs(fract(vF.x/1.5)-.5)-.25);vec3 c=mix(vec3(.62,.58,.5),vec3(.36,.075,.05),st);if(vF.y<.7)c=vec3(.2,.17,.14);float g1=texture(tW,vec3(vec2(vF.x,-vF.y)*.33,0.)).g/.37;c*=g1*.6+.4;c*=1.-.6*smoothstep(.5,.85,ns(vec2(vF.x*2.1,vF.y*.4)))*smoothstep(1.,5.,vF.y);diffuseColor.rgb=c;pR=.9;
  }else if(vF.z<-.5){
    if(vF.z>-1.5){vec2 P=vWP.xz;vec3 r=texture(tG,vec3(P*.27,5.)).rgb*3.2;r=mix(r,vec3(.09,.085,.078),smoothstep(.45,.8,ns(P*.35)*.7+ns(P*1.7)*.3)*.6);diffuseColor.rgb=r*paint*1.7;pR=.95;pA=1.;}
    else{vec2 tp=abs(wn.y)>.6?vWP.xz:hp;float g1=texture(tW,vec3(tp*vec2(.33,-.33),0.)).g/.37,g2=texture(tW,vec3(tp*vec2(.15,-.15),1.)).g/.215;diffuseColor.rgb*=(g1*.5+g2*.5)*(wn.y>.6?.72:1.);diffuseColor.rgb*=1.-.4*smoothstep(.55,.85,ns(vec2(hp.x*2.3,hp.y*.3)));pR=.9;/*close*/float nd=smoothstep(45.,15.,length(vWP-cameraPosition))*step(.02,textureLod(tE,vec3(0.),9.).g);if(nd>0.){vec2 tq=tp*vec2(.93,-.93);diffuseColor.rgb*=mix(vec3(1.),texture(tE,vec3(tq,0.)).rgb/.4,nd*.6);nr2=(texture(tEN,vec3(tq,0.)).xy*2.-1.)*nd;}/*end*/}
  }else{
    float y=vF.y/3.2,fl=floor(y+.0001),fv=y-fl;float l=fl<.5?vF.z:(h1(vec2(fl*3.1+vS.w,vS.x*61.))<.17?vS.z:vF.w);if((fl+1.)*3.2>vS.y+.45&&(vF.w<22.5||vF.w>25.5))l=0.;
    vec3 uv=vec3(vF.x,1.-fv,l);vec2 dx=vec2(dFdx(vF.x),-dFdx(y)),dy=vec2(dFdy(vF.x),-dFdy(y));
    vec3 t=textureGrad(tF,uv,dx,dy).rgb,m=textureGrad(tFM,uv,dx,dy).rgb;fn=textureGrad(tFN,uv,dx,dy).rgb;
    vec3 a=mix(t,t/.55*paint,clamp(m.r*1.03,0.,1.));
    /* damp, soot and rain streaks on painted walls */
    float g2=texture(tW,vec3(hp*vec2(.093,-.093)+vS.x*7.,1.)).g/.215,st=ns(vec2(hp.x*3.7+vS.x*50.,hp.y*.22)),st2=ns(vec2(hp.x*.9,hp.y*.35)+vS.x*31.);
    float dirt=.3*smoothstep(.5,.9,st*.6+st2*.5)+.5*smoothstep(1.5,0.,vS.y+.9-vF.y)*smoothstep(.35,.7,st)+.35*smoothstep(1.1,0.,vF.y+st2*.5);dirt*=.2+.95*pow(fract(vS.x*17.3),1.6);
    a*=mix(1.,g2*.42+.62,m.r*.8);a=mix(a,a*vec3(.33,.3,.27),clamp(dirt,0.,.8)*(.2+.5*m.r)*(1.-m.r*.75));
    pR=mix(fn.z,.05,m.g*.95);if(m.r>.02)a=mix(a,mWall(a,vec2(hp.x,vF.y),vS.y-vF.y,vS.x,.12+.88*pow(fract(vS.x*17.3),1.7),pR),m.r);diffuseColor.rgb=a;fg=m.g;pA*=1.;
    float r=h1(vec2(fl+vS.w*7.,vS.x*97.));vec3 lc=r*7.-floor(r*7.)>.4?vec3(1.,.68,.34):vec3(.75,.93,1.);
    if(l>9.5&&l<17.5)totalEmissiveRadiance+=t*uNight*smoothstep(.92,.8,1.-fv+.0)*step(.06,fv)*step(fv,.8)*(1.-m.r)*vec3(1.,.9,.74)*3.4;
    else if(l>.5&&l<22.5||l>25.5)totalEmissiveRadiance+=lc*uNight*step(.52,r)*smoothstep(.55,.9,m.g)*(.35+.5*fract(r*31.));
    else if(l>22.5&&l<25.5){float rn=h1(vec2(floor(vF.x*.45+h1(vec2(fl,vS.x*37.))*3.),fl*3.7+vS.x*91.));totalEmissiveRadiance+=(rn>.9?vec3(1.,.72,.42):vec3(.82,.95,1.))*uNight*step(.72,rn)*m.g*(.2+.22*h1(floor(vec2(vF.x*3.,fl))+vS.xw*9.));}
  }
  diffuseColor.rgb*=1.-uWet*.18;`,
  last: 'if(vF.z<-1.5&&vF.z>-2.5&&vS.y>8.5){' + THRU('.2', '(diffuseColor.rgb*(diffuseColor.rgb*.6+.4))') + '}',
  norm: 'if(vF.z>-.5){vec3 tt=normalize(cross(vec3(0.,1.,0.),wn));vec2 q=(fn.xy*2.-1.);wn=normalize(wn*max(.25,sqrt(max(0.,1.-dot(q,q))))+tt*q.x+vec3(0.,q.y,0.));}else if(vF.z<-1.5&&vF.z>-2.5&&abs(wn.y)<.6){wn=normalize(wn+normalize(vec3(wn.z,0.,-wn.x))*nr2.x+vec3(0.,nr2.y,0.));}'
};
/* the fading look only for the blocks beside the rider. All others use one that never drops a pixel, so the graphics card can skip hidden walls */
const facade = std({ vertexColors: true }, FACADE), facadeFar = std({ vertexColors: true }, { ...FACADE, key: 'facadeFar', frag: FACADE.frag.replace(/\/\*cut\*\/[^]*?\/\*end\*\//, 'if(vF.w>99.)vF.w-=100.;').replace(/\/\*close\*\/[^]*?\/\*end\*\//, '') });
const frontMat = std({ vertexColors: true }, {
  key: 'front', tex: ['F', 'W', 'E', 'EN'], uni: { uDC }, vhead: 'attribute vec4 aU;attribute vec2 aK;varying vec4 vU;flat varying vec2 vK;', vert: 'vU=aU;vK=aK;if(aU.z<0.&&aK.x==7.){float h=aK.y*40.+position.x*2.+position.z*2.;transformed+=abs(objectNormal)*(-aU.z-aU.y)*(sin(uT*1.7-h)*.1+sin(uT*3.3-h*1.7+aU.y*3.)*.05);}', fhead: `uniform vec3 uDC;varying vec4 vU;flat varying vec2 vK;vec3 wn0;
  vec3 e3(float l,vec2 p){return texture(tE,vec3(p.x,-p.y,l)).rgb;}vec3 n3(float l,vec2 p){return texture(tEN,vec3(p.x,-p.y,l)).rgb;}
  vec3 hue(float h){return h<.16?vec3(.42,.06,.05):h<.32?vec3(.6,.36,.07):h<.46?vec3(.08,.2,.28):h<.6?vec3(.5,.44,.33):h<.75?vec3(.1,.22,.11):h<.88?vec3(.4,.16,.22):vec3(.55,.5,.45);}
  /* a room behind a pane: q metres from its lower left corner, wh its size. ty 0 home 1 office 2 hall 3 shop */
  vec3 room(vec2 q,vec2 wh,vec3 V,float sd,float ty,vec3 wc,float til){
    vec3 rd=vec3(dot(V,vec3(wn0.z,0.,-wn0.x)),V.y,-dot(V,wn0));rd.z=max(rd.z,.02);rd.x+=rd.x<0.?-1e-4:1e-4;rd.y+=rd.y<0.?-1e-4:1e-4;
    float a=fract(sd*7.31),b=fract(sd*13.7),c=fract(sd*29.3),sill=ty>2.5?0.:wh.y>1.75?.08:.95,D=ty>2.5?1.5:ty>.5&&ty<1.5?5.5:2.5+1.5*a,dk=1.;
    vec3 lo=ty>2.5?vec3(0.):vec3(-.35-a,-sill,0.),hi=ty>2.5?vec3(wh,D):vec3(wh.x+.35+b,max(wh.y+.25,2.85-sill),D);
    vec3 tt=(mix(lo,hi,step(0.,rd))-vec3(q,0.))/rd;float t=min(min(tt.x,tt.y),tt.z);vec3 p=vec3(q,0.)+rd*t,r;float em=0.;
    if(ty>2.5){
      if(t==tt.z){vec2 k=vec2(.05+.9*p.x/wh.x,.04+.755*clamp(p.y/wh.y,0.,1.)),s=vec2(.9/wh.x,.755/wh.y);r=textureGrad(tF,vec3(k.x,1.-k.y,til),dFdx(q)*s*vec2(1.,-1.),dFdy(q)*s*vec2(1.,-1.)).rgb*1.5;}
      else if(t==tt.x){vec2 k=vec2(p.z/.13,p.y/.34);float g=h1(floor(k)+sd*37.);r=mix(vec3(.12,.1,.08),hue(g)*1.1,step(.12,fract(k.y))*step(.08,fract(k.x))*step(fract(k.y),.5+.45*fract(g*7.)));}
      else r=rd.y>0.?vec3(.5,.5,.47):vec3(.26,.24,.21)*(.75+.25*step(.04,fract(p.x/.4))*step(.04,fract(p.z/.4)));
      if(rd.y>0.&&t==tt.y)em=smoothstep(.05,.03,abs(p.z-.5))*step(abs(p.x-wh.x*.5),.6)*3.;
      r=mix(r,vec3(dot(r,vec3(.35,.5,.15))),.28);return (r*(.62+.38*exp(-p.z*.9))*vec3(.62,.6,.55)*mix(1.,1.5,uNight)+em)*mix(.85,.75,uNight);}
    if(t==tt.z){r=wc*(p.y<.9-sill?.7:1.);if(ty>.5&&ty<1.5){r=vec3(.5,.5,.48);float u=p.x/1.2;r*=.8+.2*step(.03,fract(u));if(p.y+sill<1.3)r=vec3(.16,.2,.25);}
      else{float dx=lo.x+.3+a*(hi.x-lo.x-1.5);if(p.x>dx&&p.x<dx+.95&&p.y<2.05-sill)r=p.x>dx+.06&&p.x<dx+.89&&p.y<1.99-sill?(b<.5?vec3(.1,.085,.07):vec3(.22,.11,.05)):vec3(.2,.1,.05);
        vec2 f=abs(vec2(p.x-(dx+1.5-step(hi.x,dx+1.6)*2.1),p.y+sill-1.65));if(f.x<.24&&f.y<.32)r=f.x>.2||f.y>.28?vec3(.12,.06,.03):hue(c);}
      em=step(abs(p.y+sill-2.45),.022)*step(abs(p.x-mix(lo.x,hi.x,.5)),.6);r+=em*step(.45,c)*1.4;}
    else if(t==tt.x)r=wc*(p.y+sill<.9?.62:.85);
    else if(rd.y>0.){r=vec3(.62,.61,.58);if(ty>.5&&ty<1.5){vec2 g=fract(vec2(p.x,p.z)/vec2(1.8,1.2));r*=.85+.15*step(.03,g.x)*step(.03,g.y);em=step(g.x,.72)*step(abs(g.y-.5),.09);r+=em*1.6;}}
    else r=ty>.5&&ty<1.5?vec3(.17,.17,.18):a<.4?vec3(.3,.09,.055):vec3(.36,.33,.28)*(.85+.15*step(.03,fract(p.x/.6))*step(.03,fract(p.z/.6)));
    /* a cupboard, a bed or a desk standing in the room */
    float zf=D*(.45+.35*b),tf=zf/rd.z;if(tf<t){vec2 f=q+rd.xy*tf;float x0=mix(lo.x,hi.x,.08+.5*c),w=ty>.5&&ty<1.5?1.5:c<.5?.95:1.7,h=ty>.5&&ty<1.5?1.15:c<.5?1.85:.62;if(f.x>x0&&f.x<x0+w&&f.y+sill<h){r=ty>.5&&ty<1.5?vec3(.2,.21,.23):c<.5?mix(vec3(.24,.29,.3),vec3(.2,.1,.045),step(.5,a)):hue(b);r*=.75+.25*step(.02,abs(f.x-x0-w*.5));p.z=zf;}}
    if(ty<.5&&rd.y>0.){float tn=(hi.y-.38-q.y)/rd.y;if(tn>0.&&tn<t){vec2 f=q.xx*0.+vec2(q.x+rd.x*tn-mix(lo.x,hi.x,.5),rd.z*tn-D*.45);float l=length(f);if(l<.6&&(l<.1||cos(atan(f.y,f.x)*3.+uT*(b<.5?9.:0.)+a*6.)>.72))r=vec3(.16,.13,.1);}}
    r*=.16+.84*exp(-p.z*(ty>.5&&ty<1.5?.22:.52));
    /* curtains and blinds just inside the pane */
    vec2 cq=q+rd.xy/rd.z*.09;float cs=fract(sd*53.1),cl=ty>.5&&ty<1.5?step(wh.y*(1.-.6*a*step(.6,c)),cq.y):ty>1.5?0.:cs<.3?step(cq.x,wh.x*.24)+step(wh.x*.76,cq.x):cs<.5?step(cq.y,wh.y*.55):cs<.62?step(cq.x,wh.x*.62):0.;
    if(cl>.5){vec3 cc=ty>.5?vec3(.5,.49,.44)*(.72+.28*step(.2,fract(cq.y/.05))):mix(hue(fract(sd*91.)),vec3(.6,.56,.48),.35)*(.62+.38*sin(cq.x*44.+3.*ns(vec2(cq.x*5.,cq.y*1.2)+sd*30.)));r=cc*.85;}
    float on=step(.52,fract(sd*17.9));vec3 lc=c>.4?vec3(1.,.72,.4):vec3(.8,.93,1.);
    return r*mix(uSky*.62,lc*on*.9,uNight);
  }`,
  frag: NEARK + `if(fh<fk)discard;wn0=wn;int K=int(vK.x+.5);float sd=vK.y;vec2 u=vU.xy,nr=vec2(0.);vec3 paint=diffuseColor.rgb,V=normalize(vWP-cameraPosition);pA=.86+.14*smoothstep(0.,1.5,vWP.y);float ed=length(vWP-cameraPosition),thin=0.;
  if(K==0){ /* painted plaster: fine grain, old coats, damp at the foot, soot under ledges. vU.z wall height, vU.w 0 wall 1 trim 2 inside a recess */
    vec3 g=e3(0.,u*.93)/.4,o=e3(1.,u*.31+sd*3.)/.4;float g2=texture(tW,vec3(u*vec2(.093,-.093)+sd*7.,1.)).g/.215,st=ns(vec2(u.x*3.7+sd*50.,u.y*.22)),s2=ns(vec2(u.x*.9,u.y*.35)+sd*31.),ro=pow(fract(sd*17.3),1.6),n5=ns(u*9.+sd*9.);
    vec3 a=paint*mix(vec3(1.),g,.55)*mix(vec3(1.),o,.34);nr=(n3(0.,u*.93).xy*2.-1.)*1.25+(n3(1.,u*.31).xy*2.-1.)*.6;pR=.9;
    if(vU.w<.5||vU.w>1.5){a*=(g2*.42+.62);float dirt=.3*smoothstep(.5,.9,st*.6+s2*.5)+.55*smoothstep(1.1,0.,u.y+s2*.5);if(vU.w<.5)dirt+=.5*smoothstep(1.5,0.,vU.z+.9-u.y)*smoothstep(.35,.7,st);dirt*=.25+.95*ro;
      a*=mix(vec3(1.),vec3(.33,.3,.27)*1.35,clamp(dirt,0.,.8)*.25);a=mWall(a,vec2(vWP.x*abs(wn0.z)+vWP.z*abs(wn0.x),vWP.y),vU.w<.5?vU.z-u.y:9.,sd,.12+.88*pow(fract(sd*17.3),1.7),pR);
      /* flaked patches down to grey render, more on old walls and near the ground */
      float pe=ns(u*vec2(1.1,1.5)+sd*40.)*.42+ns(u*4.3+sd*11.)*.24+n5*.14+ns(u*31.)*.12+ns(u*83.)*.08+(.13+.05*ro)*smoothstep(1.3,0.,u.y);float th=.80-.07*ro,e1=smoothstep(th,th+.02,pe),e2=smoothstep(th-.02,th,pe)-e1;a=mix(a,mix(vec3(.36,.325,.275),paint,.3)*g,e1*.85);a*=1.+e2*.12;nr*=1.+e1;
      /* hairline cracks */
      float ck=abs(ns(u*vec2(.9,1.3)+ns(u*3.)*.35+sd*17.)-.5);a*=1.-.45*smoothstep(.006,.001,ck)*step(.45,ro)*step(.55,ns(u*.4+sd*5.));}
    else{a=mFade(a,.2)*(1.-.45*smoothstep(.45,.8,ns(vec2(u.x*2.3,vWP.y*1.3))));a=mSettle(a,wn0.y,vWP.xz,.5,pR);if(wn0.y<-.5)a*=.72;}
    if(vU.w>1.5)pA*=.62;diffuseColor.rgb=a;
  }else if(K==1){ /* wood. vU.z 1 bare teak, 0 painted */
    vec3 g=e3(5.,vec2(u.y,u.x)*1.4)/.4;nr=(n3(5.,vec2(u.y,u.x)*1.4).yx*2.-1.)*.8;float w=smoothstep(.62,.75,ns(u*vec2(14.,2.5)+sd*20.)*.6+ns(u*3.)*.4);diffuseColor.rgb=mix(paint*mix(vec3(1.),g,.35),mix(paint,vec3(.17,.09,.045),1.-vU.z)*g,max(vU.z,w*.7));pR=mix(.5,.78,w);
  }else if(K==2){ /* painted iron, a little rust */
    float w=smoothstep(.6,.8,ns(vWP.xy*7.+vWP.z*7.)*.7+ns(vWP.zy*31.)*.3);w*=.22+.5*smoothstep(.3,.05,dot(paint,vec3(.333)));diffuseColor.rgb=mix(paint,vec3(.13,.05,.022),w);pR=.5+.3*w;pM=.15;
  }else if(K==3||K==4){ /* pane with a room behind. K 4: shop opening, no glass */
    float ty=floor(sd),s=fract(sd);vec3 r=room(u,vU.zw,V,s,K==4?3.:ty,paint,K==4?ty:0.);if(K==3){float cf=clamp(-dot(V,wn),0.,1.),ds=.05+.09*ns(u*2.3+s*30.)+.12*smoothstep(.35,0.,min(u.y,min(u.x,vU.z-u.x)));r*=(ty>.5&&ty<1.5?vec3(.5,.62,.68):vec3(.86,.92,.9))*(1.-pow(1.-cf,4.)*.8);diffuseColor.rgb=vec3(.42,.38,.32)*ds;pR=.06+ds*.25;pA=.8;nr=(vec2(ns(u*1.7+s*9.),ns(u*1.7+s*5.+4.))-.5)*.035;}else{diffuseColor.rgb=vec3(.004);pR=1.;pA=0.;}
    totalEmissiveRadiance+=r;
  }else if(K==5){ /* granite. vU.z 1: a kolam drawn on it */
    vec3 g=e3(3.,u*.55);nr=n3(3.,u*.55).xy*2.-1.;pR=.55;diffuseColor.rgb=g*paint*(.75+.4*ns(u*1.9));
    if(vU.z>.5){vec2 k=(u-vec2(vU.w,0.))/.11;k.y-=2.6;vec2 c=fract(k)-.5,i=floor(k);float in0=step(abs(k.x)+abs(k.y),3.6),dt=smoothstep(.13,.08,length(c)),lp=smoothstep(.09,.04,abs(abs(sin(k.x*1.5708))-abs(cos(k.y*1.5708)))*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.79,.75),max(dt,lp)*in0*(.55+.4*ns(u*17.)));}
  }else if(K==6){ /* clay roof tiles */
    vec3 g=e3(4.,u*.4+sd);nr=(n3(4.,u*.4+sd).xy*2.-1.)*1.3;diffuseColor.rgb=mix(g,vec3(dot(g,vec3(.4,.5,.1))),.45)*paint*(.6+.55*ns(u*.8+sd*7.));diffuseColor.rgb*=1.-.45*smoothstep(.5,.8,ns(vec2(u.x*2.6,u.y*.7)+sd*13.));pR=.85;
  }else if(K==7){ /* cloth */
    float s=fract(sd*7.7),f=ns(vec2(u.x*9.+sd*40.,u.y*1.4));vec3 c=paint;if(s<.35)c=mix(c,vec3(.7,.66,.58),step(.62,fract(u.y*(s<.18?9.:17.)))*.8);else if(s<.5)c=mix(c,c*.3,step(.5,fract(u.x*11.))*step(.5,fract(u.y*11.)));if(u.y<.07)c=mix(c,vec3(.6,.42,.1),step(.6,s));diffuseColor.rgb=c*(.7+.5*f);nr=vec2((f-.5)*1.3,0.);pR=.95;thin=.28;
  }else if(K==8){ /* leaves */
    diffuseColor.rgb=paint*(.7+.6*h1(floor(vWP.xz*40.)));pR=.6;thin=.5;
  }else if(K==9){ /* rolling shutter */
    float y=u.y/.085,sl=cos(y*6.2832);nr=vec2(0.,-sl*.75);float w=smoothstep(.6,.82,ns(vec2(u.x*5.+sd*9.,u.y*1.6))*.45+ns(u*19.)*.3+ns(u*61.)*.14+.2*smoothstep(.5,0.,u.y));diffuseColor.rgb=mix(paint*(.72+.28*sin(y*6.2832)),vec3(.16,.07,.035),w*.55);diffuseColor.rgb*=1.-.35*smoothstep(.5,0.,u.y)*ns(u*3.);pR=.55;pM=.2;
  }else if(K==10){ /* brick */
    vec3 g=e3(2.,u);nr=(n3(2.,u).xy*2.-1.)*1.2;diffuseColor.rgb=g*vec3(1.5,1.12,.95)*(.7+.5*ns(u*.6+sd*9.));pR=.9;
  }else if(K==11){ /* red oxide, or glazed tile when vU.z is 1 */
    float g=e3(0.,u*.7).g/.4;diffuseColor.rgb=paint*(.8+.2*g);pR=.42;nr=(n3(0.,u*.7).xy*2.-1.)*.35;if(vU.z>.5){vec2 k=u/.3,f=fract(k);diffuseColor.rgb*=(.86+.2*h1(floor(k)+sd*7.))*mix(.5,1.,step(.03,f.x)*step(.03,f.y));pR=.22;}diffuseColor.rgb*=1.-.4*smoothstep(.4,0.,vWP.y)*ns(u*4.);
  }else if(K==12){ /* the face of an air conditioner's outdoor unit: vU.xy 0..1 */
    vec2 c=(u-vec2(.36,.5))*vec2(.8,.56);float l=length(c);vec3 b=vec3(.62,.61,.57)*(.86+.2*ns(vWP.xy*4.+vWP.z*4.));if(l<.23){float a=atan(c.y,c.x);b=mix(vec3(.035),vec3(.1),step(.6,sin(a*5.+l*9.+uT*7.*step(.5,sd))));b=mix(b,vec3(.42),max(step(.72,fract(l/.032)),step(abs(fract(a/.7854)-.5),.05)));}else if(l<.25)b*=.55;if(u.x>.78&&u.x<.94&&u.y>.25&&u.y<.8)b*=.55+.45*step(.4,fract(u.y*16.));b*=1.-.4*smoothstep(.3,0.,u.y);diffuseColor.rgb=b;pR=.55;
  }else{diffuseColor.rgb=paint*(.85+.25*ns(vWP.xz*3.+vWP.y*5.));pR=.8;}
  diffuseColor.rgb*=1.-uWet*.18;nr*=smoothstep(60.,8.,ed);`,
  norm: '{vec3 fT=abs(wn.y)>.7?vec3(1.,0.,0.):normalize(vec3(wn.z,0.,-wn.x)),fB=abs(wn.y)>.7?vec3(0.,0.,1.):cross(wn,fT);wn=normalize(wn+fT*nr.x+fB*nr.y);}',
  last: 'if(thin>0.){' + THRU('thin') + '}'
});
/* shadows follow the same swap */
const nearDepth = flag => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uDC = uDC; s.vertexShader = (flag ? 'attribute vec4 aF;' : '') + 'varying vec4 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvQ=vec4((modelMatrix*vec4(position,1.)).xyz,${flag ? 'aF.w>99.?aF.y:99.' : '0.'});`); s.fragmentShader = 'uniform vec3 uDC;varying vec4 vQ;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfloat fk=(length(vQ.xz-uDC.xy)-uDC.z+4.)/4.;if(${flag ? `fk<.5&&vQ.w<${FTOP.toFixed(1)}` : 'fk>=.5'})discard;`); }; m.customProgramCacheKey = () => 'nd' + flag; return m; };
const baseDepth = nearDepth(1), frontDepth = nearDepth(0);

/* builds the close-up mesh for one group of buildings, a wall at a time */
const OXIDE = lin('#74352a'), TEAK = lin('#6f452a'), GRAN = lin('#ffffff').multiplyScalar(1.9), IRON = ['#23211f', '#e2ded2', '#3b2a22', '#5d6a63', '#1f3b52'].map(lin), WOODS = ['#6b3a1e', '#3f5e46', '#2f5673', '#8a8474', '#5a2d1a', '#c9c0a8'].map(lin), CLOTH = ['#c8542e', '#e0b23a', '#b8365f', '#3a78a8', '#e6e0d2', '#4f8a5a', '#7a3f8c', '#d98a9a', '#22364f', '#efe9da'].map(lin), LEAF = ['#3f6a24', '#587d2c', '#2f5a2a', '#7c8f3a'].map(lin), PIPE = ['#b9b4a8', '#6f7a80', '#d9d5c8'].map(lin), DARK = lin('#1c1a18'), POT = lin('#a4532f'), SHUT = [lin('#b9bcc0'), lin('#2f62a4'), lin('#357a4c')], ROOMC = ['#e4d6b0', '#bcd3c4', '#e0b8a4', '#d8dde0', '#c9b6d0', '#e6cf8a'].map(lin);
const tmpC = new THREE.Color();
function* buildFront(cell) {
  const p = [], n = [], c = [], u = [], k = [], ix = []; let v = 0, W, dO = 0, SD = 0, HT = 9;
  const pt = (a, y, d) => p.push(W.mx + W.ux * a + W.nx * (d + dO), y, W.mz + W.uz * a + W.nz * (d + dO));
  const nm = (na, ny, nd) => { const x = W.ux * na + W.nx * nd, z = W.uz * na + W.nz * nd; for (let i = 0; i < 4; i++) n.push(x, ny, z); };
  const fin = (C, K, s) => { const r = C.r > 1 ? 1 : C.r, g = C.g > 1 ? 1 : C.g, b = C.b > 1 ? 1 : C.b; for (let i = 0; i < 4; i++) { c.push(r, g, b); k.push(K, s); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  const uv = (x0, y0, x1, y1, z, w) => u.push(x0, y0, z, w, x1, y0, z, w, x1, y1, z, w, x0, y1, z, w);
  /* z, w: surface values. Plaster takes the wall height and its kind */
  const front = (a0, a1, y0, y1, d, C, K = 0, z = HT, w = 0, s = SD) => { pt(a0, y0, d); pt(a1, y0, d); pt(a1, y1, d); pt(a0, y1, d); nm(0, 0, 1); uv(a0, y0, a1, y1, z, w); fin(C, K, s); };
  const pane = (a0, a1, y0, y1, d, C, K, s) => { pt(a0, y0, d); pt(a1, y0, d); pt(a1, y1, d); pt(a0, y1, d); nm(0, 0, 1); uv(0, 0, a1 - a0, y1 - y0, a1 - a0, y1 - y0); fin(C, K, s); };
  const back = (a0, a1, y0, y1, d, C, K, z, w, s = SD) => { pt(a1, y0, d); pt(a0, y0, d); pt(a0, y1, d); pt(a1, y1, d); nm(0, 0, -1); uv(a1, y0, a0, y1, z, w); fin(C, K, s); };
  const side = (a, y0, y1, d0, d1, r, C, K = 0, z = HT, w = 1, s = SD) => { if (r > 0) { pt(a, y0, d1); pt(a, y0, d0); pt(a, y1, d0); pt(a, y1, d1); } else { pt(a, y0, d0); pt(a, y0, d1); pt(a, y1, d1); pt(a, y1, d0); } nm(r, 0, 0); uv(d0 + a, y0, d1 + a, y1, z, w); fin(C, K, s); };
  const flat = (a0, a1, d0, d1, y, r, C, K = 0, z = HT, w = 1, s = SD) => { if (r > 0) { pt(a0, y, d1); pt(a1, y, d1); pt(a1, y, d0); pt(a0, y, d0); uv(a0, d1, a1, d0, z, w); } else { pt(a0, y, d0); pt(a1, y, d0); pt(a1, y, d1); pt(a0, y, d1); uv(a0, d0, a1, d1, z, w); } nm(0, r, 0); fin(C, K, s); };
  /* m: which faces, 1 front 2 top 4 under 8 left 16 right 32 back */
  const box = (a0, a1, y0, y1, d0, d1, C, K = 0, m = 31, z = K ? 0 : HT, w = K ? 0 : 1, s = SD) => { if (m & 1) front(a0, a1, y0, y1, d1, C, K, z, w, s); if (m & 2) flat(a0, a1, d0, d1, y1, 1, C, K, z, w, s); if (m & 4) flat(a0, a1, d0, d1, y0, -1, C, K, z, w, s); if (m & 8) side(a0, y0, y1, d0, d1, -1, C, K, z, w, s); if (m & 16) side(a1, y0, y1, d0, d1, 1, C, K, z, w, s); if (m & 32) back(a0, a1, y0, y1, d0, C, K, z, w, s); };
  const free = (P, N, U, C, K, s) => { for (const q of P) pt(...q); nm(...N); for (const q of U) u.push(q[0], q[1], q[2] || 0, 0); fin(C, K, s); };
  /* wall with openings in it. o: [a0, a1, y0, y1, arched] in order along the wall */
  const wall = (a0, a1, y0, y1, H, C, w = 0, K = 0) => { let a = a0; for (const [b0, b1, z0, z1, r] of H) { if (b0 > a + .001) front(a, b0, y0, y1, 0, C, K, HT, w); if (z0 > y0 + .001) front(b0, b1, y0, z0, 0, C, K, HT, w);
    if (r) { const m = (b0 + b1) / 2, R = (b1 - b0) / 2, N = 10; for (let i = 0; i < N; i++) { const t0 = Math.PI * (1 - i / N), t1 = Math.PI * (1 - (i + 1) / N), x0 = m + Math.cos(t0) * R, x1 = m + Math.cos(t1) * R, e0 = z1 + Math.sin(t0) * R, e1 = z1 + Math.sin(t1) * R; pt(x0, e0, 0); pt(x1, e1, 0); pt(x1, y1, 0); pt(x0, y1, 0); nm(0, 0, 1); u.push(x0, e0, HT, w, x1, e1, HT, w, x1, y1, HT, w, x0, y1, HT, w); fin(C, K, SD); } }
    else if (z1 < y1 - .001) front(b0, b1, z1, y1, 0, C, K, HT, w); a = b1; } if (a < a1 - .001) front(a, a1, y0, y1, 0, C, K, HT, w); };
  const reveal = (a0, a1, y0, y1, dp, C, r, K = 0) => { const z = K ? 0 : HT, w = K ? 0 : 2; side(a0, y0, y1, -dp, 0, 1, C, K, z, w); side(a1, y0, y1, -dp, 0, -1, C, K, z, w); flat(a0, a1, -dp, 0, y0, 1, C, K, z, w); if (!r) flat(a0, a1, -dp, 0, y1, -1, C, K, z, w); };
  /* raised moulding and the underside of an arch */
  const arch = (a0, a1, y, dp, t, d, C) => { const m = (a0 + a1) / 2, R = (a1 - a0) / 2, N = 10; for (let i = 0; i < N; i++) { const t0 = Math.PI * (1 - i / N), t1 = Math.PI * (1 - (i + 1) / N), c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1), q = (r, cc, ss, dd) => pt(m + cc * r, y + ss * r, dd), S = (r0, d0, r1, d1, N3) => { q(r0, c0, s0, d0); q(r0, c1, s1, d0); q(r1, c1, s1, d1); q(r1, c0, s0, d1); nm(...N3); const L = i * .2; u.push(L, r0 + d0, HT, 1, L + .2, r0 + d0, HT, 1, L + .2, r1 + d1, HT, 1, L, r1 + d1, HT, 1); fin(C, 0, SD); }, cm = Math.cos((t0 + t1) / 2), sm = Math.sin((t0 + t1) / 2); S(R, d, R + t, d, [0, 0, 1]); S(R + t, d, R + t, 0, [cm, sm, 0]); q(R, c0, s0, -dp); q(R, c1, s1, -dp); q(R, c1, s1, d); q(R, c0, s0, d); nm(-cm, -sm, 0); u.push(0, 0, HT, 2, .2, 0, HT, 2, .2, dp, HT, 2, 0, dp, HT, 2); fin(C, 0, SD); } };
  const bars = (a0, a1, y0, y1, d, st, C, t = .011) => { const m = Math.max(2, Math.round((a1 - a0) / st)); for (let i = 1; i < m; i++) { const a = a0 + (a1 - a0) * i / m; box(a - t, a + t, y0, y1, d - t, d + t, C, 2, 25); } };
  const rails = (a0, a1, Y, d, C, t = .012) => { for (const y of Y) box(a0, a1, y - t, y + t, d - t, d + t * 1.4, C, 2, 7); };
  const pipe = (a, y0, y1, d, r, C) => { for (let i = 0; i < 5; i++) { const t0 = -.35 + i * .77, t1 = t0 + .77, P = t => [a - Math.cos(t) * r, d + Math.sin(t) * r]; const [x0, e0] = P(t0), [x1, e1] = P(t1), tm = (t0 + t1) / 2; pt(x0, y0, e0); pt(x1, y0, e1); pt(x1, y1, e1); pt(x0, y1, e0); nm(-Math.cos(tm), 0, Math.sin(tm)); uv(0, y0, .06, y1, 0, 0); fin(C, 13, SD); } for (let y = y0 + .9; y < y1 - .2; y += 1.6) box(a - r * 1.5, a + r * 1.5, y, y + .05, 0, d + r * 1.25, C, 13, 31); };
  const ac = (a, y, s) => { box(a - .4, a + .4, y, y + .56, .1, .4, PIPE[2], 13, 30); pt(a - .4, y, .4); pt(a + .4, y, .4); pt(a + .4, y + .56, .4); pt(a - .4, y + .56, .4); nm(0, 0, 1); uv(0, 0, 1, 1, 0, 0); fin(PIPE[2], 12, s); for (const q of [-.28, .28]) { box(a + q - .02, a + q + .02, y - .04, y, 0, .42, IRON[0], 2, 31); box(a + q - .02, a + q + .02, y - .3, y - .04, 0, .04, IRON[0], 2, 25); } box(a + .3, a + .33, y - .5, y, .02, .05, PIPE[2], 13, 25); box(a + .35, a + .375, y - .4, y, .02, .045, IRON[0], 13, 25); };
  const cable = (a0, a1, y, d, C) => { const m = Math.max(1, Math.round((a1 - a0) / .8)); for (let i = 0; i < m; i++) { const x0 = lerp(a0, a1, i / m), x1 = lerp(a0, a1, (i + 1) / m), sg = q => -.07 * Math.sin(Math.PI * (q / m * 2.5 % 1)), y0 = y + sg(i), y1 = y + sg(i + 1); for (const [o0, o1, N] of [[-.011, .011, [0, 0, 1]], [.011, .011, [0, 1, 0]]]) { pt(x0, y0 + o0, d); pt(x1, y1 + o0, d); pt(x1, y1 + o1, N[1] ? d - .02 : d); pt(x0, y0 + o1, N[1] ? d - .02 : d); nm(...N); uv(0, 0, 1, 1, 0, 0); fin(C, 13, SD); } } };
  const chajja = (a0, a1, y, C, out = .42) => { box(a0, a1, y, y + .07, 0, out, C, 0, 31); box(a0, a1, y - .035, y, out - .05, out, C, 0, 13 + 16); };
  const H = (B, i) => hash(B.s * 517 + i * 7.13);
  const iron = B => IRON[H(B, 2.5) * IRON.length | 0], wood = B => WOODS[H(B, 3.5) * WOODS.length | 0];
  /* one window. st: 'case' wooden casements, 'slide' metal sliding, 'lou' louvred leaves, 'plain'. gr: grille 0 none 1 upright bars 2 squares 3 bars with a bow */
  const win = (B, a0, a1, y0, y1, r, st, gr, o = {}) => {
    const dp = o.dp || .17, fc = o.fc || (st === 'slide' ? IRON[1] : wood(B)), FK = st === 'slide' ? 2 : 1, y2 = o.arch ? y1 + (a1 - a0) / 2 : y1, f = .055, z = -dp + .05; reveal(a0, a1, y0, y1, dp, o.rc || B.c, o.arch); if (o.arch) arch(a0, a1, y1, dp, .13, .05, B.trim);
    pane(a0, a1, y0, y2, -dp, ROOMC[r * 97 % 1 * 6 | 0], 3, (o.ty || 0) + .02 + r * .96);
    if (st === 'lou') { const m = (a0 + a1) / 2, open = r * 31 % 1; for (const s of [-1, 1]) { const b0 = s < 0 ? a0 : m, b1 = s < 0 ? m : a1; if (open * 3 % 1 < .3 || open > .5 && s > 0 && !o.shut) { /* leaf swung out against the wall */ const e = s < 0 ? a0 - (b1 - b0) * .16 : a1 + .02; box(e, e + (b1 - b0) * .14, y0, y1, 0, (b1 - b0) * .9, fc, 1, 63); } else { box(b0, b0 + f, y0, y1, z - .04, z, fc, 1, 17); box(b1 - f, b1, y0, y1, z - .04, z, fc, 1, 9); box(b0, b1, y0, y0 + f, z - .04, z, fc, 1, 3); box(b0, b1, y1 - f, y1, z - .04, z, fc, 1, 5); for (let y = y0 + f; y < y1 - f - .02; y += .075) { free([[b0 + f, y, z], [b1 - f, y, z], [b1 - f, y + .07, z - .045], [b0 + f, y + .07, z - .045]], [0, .55, .83], [[b0, y], [b1, y], [b1, y + .07], [b0, y + .07]], fc, 1, SD); free([[b0 + f, y + .07, z - .045], [b1 - f, y + .07, z - .045], [b1 - f, y + .078, z - .005], [b0 + f, y + .078, z - .005]], [0, -1, 0], [[b0, y], [b1, y], [b1, y], [b0, y]], fc, 1, SD); } } } }
    else { const m = Math.max(1, Math.round((a1 - a0) / (st === 'slide' ? .8 : .62))); box(a0, a1, y0, y0 + f, -dp, z, fc, FK, 3); box(a0, a1, y2 - f, y2, -dp, z, fc, FK, 5); for (let i = 0; i <= m; i++) { const a = lerp(a0 + f / 2, a1 - f / 2, i / m); box(a - f / 2, a + f / 2, y0 + f, y2 - f, -dp, z + (i % m ? .012 : 0), fc, FK, 25); } if (st === 'case' && y1 - y0 > 1) box(a0 + f, a1 - f, y0 + (y1 - y0) * .68, y0 + (y1 - y0) * .68 + .04, -dp, z, fc, FK, 7);
      if (st === 'case' && r * 53 % 1 > .55 && !o.arch && !o.noleaf) { const w = (a1 - a0) / m * .92, e = r * 71 % 1 > .5 ? a0 - .03 : a1; /* a leaf standing open */ box(e, e + .03, y0 + .02, y0 + .09, 0, w, fc, 1, 63); box(e, e + .03, y1 - .09, y1 - .02, 0, w, fc, 1, 63); box(e, e + .03, y0 + .02, y1 - .02, 0, .06, fc, 1, 63); box(e, e + .03, y0 + .02, y1 - .02, w - .06, w, fc, 1, 63); box(e, e + .03, y0 + (y1 - y0) * .5, y0 + (y1 - y0) * .5 + .05, 0, w, fc, 1, 63); box(e + .011, e + .019, y0 + .08, y1 - .08, .05, w - .05, lin('#6f7f80'), 13, 24); } }
    if (gr) { const C = iron(B), d = gr === 3 ? .1 : -.045; if (gr === 1) { bars(a0, a1, y0, y2 - (o.arch ? .12 : 0), d, .115, C); rails(a0, a1, [y0 + (y1 - y0) * .33, y0 + (y1 - y0) * .67], d, C); } else if (gr === 2) { bars(a0, a1, y0, y1, d, .17, C); const h = Math.round((y1 - y0) / .22), Y = []; for (let i = 1; i < h; i++) Y.push(lerp(y0, y1, i / h)); rails(a0, a1, Y, d, C); } else { bars(a0 - .02, a1 + .02, y0, y1, d, .13, C); rails(a0 - .04, a1 + .04, [y0, y0 + (y1 - y0) * .5, y1], d, C, .015); for (const a of [a0 - .03, a1 + .03]) for (const y of [y0, y1]) box(a - .012, a + .012, y - .012, y + .012, 0, d, C, 2, 30); } }
    if (!o.nosill) box(a0 - .07, a1 + .07, y0 - .07, y0, o.sillin ? -dp : -.02, .085, B.trim, 0, 31); if (o.ch !== 0) chajja(a0 - .14, a1 + .14, y1 + .1, B.trim, o.ch || .42);
  };
  /* a panelled door in the wall, with frame, knob and threshold */
  const door = (B, a0, a1, y0, y1, r, o = {}) => {
    const dp = o.dp || .16, C = o.teak ? TEAK : wood(B), t = o.teak ? 1 : 0, z = -dp + .03, f = .08, two = o.two; reveal(a0, a1, y0, y1, dp, o.rc || B.c); const P = (a, b, c2, d2, e, g, m = 31) => box(a, b, c2, d2, e, g, C, 1, m, t, 0);
    P(a0, a0 + f, y0, y1, -dp, z + .05, 17); P(a1 - f, a1, y0, y1, -dp, z + .05, 9); P(a0 + f, a1 - f, y1 - f, y1, -dp, z + .05, 5); if (o.teak) { P(a0 - .12, a0, y0, y1 + .12, 0, .035); P(a1, a1 + .12, y0, y1 + .12, 0, .035); P(a0, a1, y1, y1 + .12, 0, .035); box(a0 + .1, a1 - .1, y1 + .03, y1 + .09, .035, .045, lin('#b8862c'), 13, 31); }
    if (o.open) { pane(a0 + f, a1 - f, y0, y1 - f, -dp, ROOMC[r * 97 % 1 * 6 | 0], 3, 2.02 + r * .96); P(a0 + f, a0 + f + .04, y0, y1 - f, -dp, -dp + .02); return; }
    front(a0 + f, a1 - f, y0, y1 - f, z - .02, C, 1, t, 0); const w = a1 - a0 - 2 * f, L = two ? 2 : 1; for (let l = 0; l < L; l++) { const x0 = a0 + f + w * l / L, x1 = a0 + f + w * (l + 1) / L, q = two ? .055 : .09; for (const [e0, e1] of two || r < .3 ? [[.05, .3], [.35, .62], [.67, .95]] : [[.05, .42], [.5, .95]]) { const h = y1 - f - y0; const b0 = y0 + h * e0, b1 = y0 + h * e1; P(x0 + q, x1 - q, b0, b1, z - .02, z + .004); if (!two && x1 - x0 > .7) P((x0 + x1) / 2 - .02, (x0 + x1) / 2 + .02, b0, b1, z, z - .001, 1); } if (l) P(x0 - .018, x0 + .018, y0, y1 - f, z - .02, z + .02); const kx = two ? (l ? x0 + .08 : x1 - .08) : x1 - .1; box(kx - .02, kx + .02, y0 + 1, y0 + 1.12, z - .02, z + .045, lin('#b08a3c'), 13, 31); if (o.teak) for (let i = 0; i < 4; i++) box(kx - .02, kx + .02, y0 + .35 + i * .4, y0 + .39 + i * .4, z, z + .02, lin('#b08a3c'), 13, 31); }
  };
  const step = (B, a0, a1, y, out, ko) => { const m = Math.max(1, Math.round(y / .17)); for (let i = 0; i < m; i++) box(a0 - .03 * (m - i), a1 + .03 * (m - i), y * i / m, y * (i + 1) / m, 0, out * (m - i) / m, GRAN, 5, 27, 0, 0); if (ko) flat(a0 + .05, a1 - .05, .02, out - .03, y + .002, 1, GRAN, 5, 1, (a0 + a1) / 2); };
  const plinth = (B, a0, a1, h, K) => box(a0, a1, 0, h, 0, .045, K === 5 ? GRAN : K === 11 ? OXIDE : B.pc, K === 5 ? 5 : K === 11 ? 11 : 0, 3, K === 11 ? H(B, 9.1) < .4 ? 1 : 0 : K ? 0 : HT, K ? 0 : 0);
  const pot = (a, y, d, s, r) => { const w = .13 * s, h = .24 * s; box(a - w, a + w, y, y + h, d - w, d + w, r < .7 ? POT : PIPE[r * 30 % 3 | 0], 13, 63); const C = LEAF[r * 41 % 1 * 4 | 0]; for (let i = 0; i < 13; i++) { const t = i * 2.4 + r * 9, l = (.2 + .22 * hash(i + r * 77)) * s, up = .35 + hash(i * 3 + r * 51) * .9, x = Math.cos(t), z = Math.sin(t), e = [a + x * l * .9, y + h + l * up, d + z * l * .9], g = .05 * s; free([[a, y + h * .9, d], [a + x * l * .5 - z * g, y + h + l * up * .75, d + z * l * .5 + x * g], e, [a + x * l * .5 + z * g, y + h + l * up * .75, d + z * l * .5 - x * g]], [-x * .4, .8, -z * .4], [[0, 0], [1, 0], [1, 1], [0, 1]], C, 8, r); free([e, [a + x * l * .5 - z * g, y + h + l * up * .75, d + z * l * .5 + x * g], [a, y + h * .9, d], [a + x * l * .5 + z * g, y + h + l * up * .75, d + z * l * .5 - x * g]], [x * .4, -.3, z * .4], [[0, 0], [1, 0], [1, 1], [0, 1]], C, 8, r); } };
  const washing = (a0, a1, y, d, r) => { box(a0, a1, y - .006, y + .006, d - .006, d + .006, IRON[1], 13, 7); let a = a0 + .12; for (let i = 0; a < a1 - .35 && i < 7; i++) { const q = hash(r * 91 + i * 3.7), w = .28 + q * .4, h = .45 + hash(q * 77) * .65; if (q > .2) { const b = Math.min(a1 - .05, a + w), C = CLOTH[q * 61 % 1 * CLOTH.length | 0], sw = (hash(q * 9) - .5) * .12; free([[a + .02, y - h, d + sw], [b - .02, y - h * .97, d + sw], [b, y, d], [a, y, d]], [0, 0, 1], [[0, 0, -h], [w, 0, -h], [w, h, -h], [0, h, -h]], C, 7, q); free([[b - .02, y - h * .97, d + sw], [a + .02, y - h, d + sw], [a, y, d], [b, y, d]], [0, 0, -1], [[w, 0, -h], [0, 0, -h], [0, h, -h], [w, h, -h]], C, 7, q); } a += w + .05; } };
  /* a balcony: the wall steps back, a slab stands out, with a parapet or railings round it */
  const balcony = (B, a0, a1, Y, y1, tile, r, nl, nr, out) => {
    const w = a1 - a0, x = q => a0 + q * w, b0 = x(.035), b1 = x(.965), t = Y + 2.72, dp = .42, C = iron(B), rc = B.c; wall(a0, a1, Y, y1, [[b0, b1, Y, Math.min(t, y1 - .05)]], B.c); const T1 = Math.min(t, y1 - .05); reveal(b0, b1, Y, T1, dp, rc);
    dO = -dp; const d0 = x(.156), d1 = x(.42), w0 = x(.51), w1 = x(.86); wall(b0, b1, Y, T1, [[d0, d1, Y + .02, Y + 2.12], [w0, w1, Y + 1.05, Y + 2.1]], rc, 2); door(B, d0, d1, Y + .02, Y + 2.12, r, { dp: .1, open: r * 13 % 1 < .25 }); win(B, w0, w1, Y + 1.05, Y + 2.1, r * 7 % 1, 'case', 1, { dp: .1, ch: 0, noleaf: 1 }); dO = 0;
    const s0 = nl ? a0 : a0 + .08, s1 = nr ? a1 : a1 - .08, top = Y + .95; if (out) { box(s0, s1, Y - .16, Y, 0, .95, B.trim, 0, 7 + (nl ? 0 : 8) + (nr ? 0 : 16)); } const D = out ? .9 : -.04;
    if (tile === 6) { bars(s0, s1, Y, Y + 2.62, D, .15, C); rails(s0, s1, [Y + .05, Y + .5, Y + .95, Y + 1.4, Y + 1.85, Y + 2.3, Y + 2.6], D, C); if (out) { box(s0, s1, Y + 2.62, Y + 2.7, 0, .95, B.trim, 0, 31); for (const [e, a] of [[nl, s0], [nr, s1]]) if (!e) { for (let q = 1; q < 6; q++) box(a - .011, a + .011, Y, Y + 2.62, D * q / 6 - .011, D * q / 6 + .011, C, 2, 57); for (const y of [.5, .95, 1.85]) box(a - .011, a + .011, Y + y, Y + y + .02, 0, D, C, 2, 30); } } }
    else if (B.solid || tile === 7) { box(s0, s1, Y, top, D - .06, D + .05, B.c, 0, 35, HT, 0); box(s0 - .02, s1 + .02, top, top + .06, D - .1, D + .09, B.trim, 0, 31 + 32); if (out) for (const [e, a, g] of [[nl, s0, 1], [nr, s1, -1]]) if (!e) { box(Math.min(a, a + g * .1), Math.max(a, a + g * .1), Y, top, 0, D, B.c, 0, 26, HT, 0); box(Math.min(a - g * .02, a + g * .12), Math.max(a - g * .02, a + g * .12), top, top + .06, 0, D, B.trim, 0, 30); } if (r * 19 % 1 < .5) for (let i = 0; i < 3; i++) if (hash(r * 7 + i) < .75) pot(lerp(s0, s1, .2 + i * .3), top + .06, D, .8, hash(r * 3 + i * 5)); }
    else { bars(s0, s1, Y + .08, top, D, .12, C, .009); rails(s0, s1, [Y + .08, Y + .72], D, C, .014); box(s0, s1, top, top + .045, D - .03, D + .03, C, 2, 63); for (const [e, a] of [[nl, s0 + .02], [nr, s1 - .02]]) { box(a - .02, a + .02, Y, top, D - .02, D + .02, C, 2, 57); if (!e && out) { box(a - .025, a + .025, top, top + .045, 0, D, C, 2, 30); for (let q = 1; q < 8; q++) box(a - .009, a + .009, Y + .08, top, D * q / 8 - .009, D * q / 8 + .009, C, 2, 57); } } const m = Math.round((s1 - s0) / .24); if (r < .6) for (let i = 0; i < m; i++) { const a = lerp(s0, s1, (i + .5) / m), y = Y + .84; for (let q = 0; q < 4; q++) { const g = q * Math.PI / 2 + .785, cx = Math.cos(g) * .06, cy = Math.sin(g) * .06; box(a + cx - .012, a + cx + .012, y + cy - .03, y + cy + .03, D - .008, D + .01, C, 2, 1); } } if (out && r * 19 % 1 < .55) for (let i = 0; i < 3; i++) if (hash(r * 7 + i) < .7) pot(lerp(s0, s1, .18 + i * .3), Y, .5, 1, hash(r * 3 + i * 5)); }
    if (tile === 8 || r * 37 % 1 < .3) washing(s0 + .1, s1 - .1, Y + 2.05, out ? .74 : -.2, r); if (out && r * 43 % 1 < .5) box((a0 + a1) / 2 - .3, (a0 + a1) / 2 + .3, T1 - .06, T1 - .02, -.2, -.15, PIPE[2], 13, 31);
  };
  /* what fills a bay, by its picture number */
  const bay = (B, wl, q, a0, a1, Y, y1, l, r, L, R0, fr) => {
    const w = a1 - a0, x = e => a0 + e * w, g = Y < .1, plain = () => wall(a0, a1, Y, y1, [], B.c), C = B.c, full = y1 - Y > 2.9; if (!full && !(l > 22.5 && l < 25.5)) l = 0; if (w < 1.7) l = 0;
    const PH = B.old ? 11 : B.ph;
    switch (l) {
      case 1: case 2: { const m = l === 2, b0 = x(m ? .22 : .266), b1 = x(m ? .78 : .734), z0 = Y + (m ? 1.11 : .95), z1 = Y + (m ? 2.35 : 2.3); wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); win(B, b0, b1, z0, z1, r, m ? 'slide' : 'case', m ? (B.g3 ? 3 : 2) : 1); if (m) ac(x(.5), Y + .25, r); break; }
      case 3: case 30: { const o = l === 3 ? [[.156, .45], [.547, .84]] : [[.12, .36], [.61, .84]], z0 = Y + (l === 3 ? .95 : 1), z1 = Y + (l === 3 ? 2.3 : 2.23), fc = l === 3 ? WOODS[1] : WOODS[2]; wall(a0, a1, Y, y1, o.map(e => [x(e[0]), x(e[1]), z0, z1]), C); o.forEach((e, i) => win(B, x(e[0]), x(e[1]), z0, z1, (r + i * .37) % 1, 'lou', l === 3 ? 1 : 0, { fc, ch: l === 3 ? 0 : .36, shut: l === 30 })); if (l === 3) chajja(x(.09), x(.91), Y + 2.42, B.trim); break; }
      case 4: { const b0 = x(.6), b1 = x(.77), z0 = Y + 1.73, z1 = Y + 2.3; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); reveal(b0, b1, z0, z1, .14, C); front(b0, b1, z0, z1, -.14, DARK, 13); for (let y = z0 + .02; y < z1 - .05; y += .095) free([[b0, y, -.03], [b1, y, -.03], [b1, y + .08, -.09], [b0, y + .08, -.09]], [0, .6, .8], [[0, 0], [1, 0], [1, 1], [0, 1]], PIPE[1], 2, r); chajja(b0 - .1, b1 + .1, z1 + .08, B.trim, .32); if (!wl.f && !(wl.pp & 1 << q)) { wl.pp |= 1 << q; pipe(x(.13), .2, Math.min(B.h, FTOP), .1, .055, PIPE[0]); pipe(x(.18), .2, Math.min(B.h, FTOP), .08, .035, PIPE[0]); } if (!wl.f) box(x(.18), x(.6), Y + 1.38, Y + 1.43, .03, .08, PIPE[0], 13, 7); if (r < .6) ac(x(.43), Y + .5, r); break; }
      case 5: case 6: case 7: case 8: balcony(B, a0, a1, Y, y1, l, r, L === l && q > 0, R0 === l && a1 < wl.L - .1, wl.b && l === B.bal && Y > .1 && Y < Math.min(B.fl, 6) * 3.2 - .1); break;
      case 9: { const b0 = x(.34), b1 = x(.655), z0 = Y + .1, z1 = Math.min(y1, Y + 3.02); wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); reveal(b0, b1, z0, z1, .16, C); front(b0, b1, z0, z1, -.6, DARK, 13); const nx = 5, ny = 13; for (let i = 0; i <= nx; i++) { const a = lerp(b0, b1, i / nx); box(a - .022, a + .022, z0, z1, -.13, -.02, B.trim, 0, 25); } for (let i = 0; i <= ny; i++) { const y = lerp(z0, z1, i / ny); box(b0, b1, y - .02, y + .02, -.13, -.025, B.trim, 0, 7); } break; }
      case 10: case 11: case 12: case 13: case 14: case 15: case 17: { const b0 = x(.035), b1 = x(.965), z1 = Y + 2.5, z0 = .16; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); const TC = B.sh[0], TK = B.sh[1]; reveal(b0, b1, z0, z1, .72, TC, 0, TK); pane(b0, b1, z0, z1, -.72, ROOMC[3], 4, l + .02 + r * .96); box(b0 - .04, b1 + .04, z1, z1 + .24, -.05, .1, SHUT[r * 23 % 3 | 0], 9, 31); for (const a of [b0, b1]) box(a - .035, a + .035, z0, z1, -.02, .03, PIPE[1], 2, 25); box(a0, a1, 0, z0, -.02, .16, GRAN, 5, 3); 
        const c1 = r * 3 % 1 < .5, k0 = c1 ? b0 + .02 : b0 + (b1 - b0) * .3, k1 = c1 ? b1 - (b1 - b0) * .32 : b1 - .02, ch = .92; if (l !== 17) { box(k0, k1, z0, z0 + ch, -.58, -.12, CC(r), 11, 27, r < .5 ? 1 : 0, 0); box(k0 - .02, k1 + .02, z0 + ch, z0 + ch + .04, -.6, -.09, GRAN, 5, 31); if (l === 12 || l === 13 || l === 10) for (let i = 0, m = Math.floor((k1 - k0) / .27); i < m; i++) { const h = hash(r * 9 + i), a = k0 + .15 + i * .27; if (h < .3) continue; box(a - .09, a + .09, z0 + ch + .04, z0 + ch + .2 + h * .16, -.42 - h * .1, -.24, h < .75 ? CLOTH[h * 71 % 1 * 10 | 0] : lin('#d8dcdc'), 13, 27); } } else for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const e0 = lerp(b0 + .05, b1 - .7, i / 4), e1 = e0 + (b1 - b0 - .7) / 4 - .04, h = z0 + .1 + j * .24, d = -.12 - j * .2; box(e0, e1, z0, h, d - .2, d, lin('#4a6f9a'), 13, 27); for (let f = 0; f < 5; f++) { const h2 = hash(i * 7 + j * 3 + f + r * 9), fa = lerp(e0 + .05, e1 - .05, f / 4); box(fa - .042, fa + .042, h, h + .075, d - .16, d - .06, [lin('#c8391f'), lin('#e0a020'), lin('#5f8f2a'), lin('#d9692a')][(i + j * 2 + (h2 < .1)) % 4], 13, 27); } }
        if (l === 10 || l === 13 || l === 17 || l === 15) for (let i = 0, m = Math.floor((b1 - b0) / .2); i < m; i++) { const h = hash(r * 31 + i * 1.7); if (h < .28) continue; const a = b0 + .12 + i * .2, S = 3 + (h * 5 | 0), cl = CLOTH[(h * 97 % 1 * 3 + r * 7 | 0) % 10]; for (let j = 0; j < S; j++) { const y = z1 - .06 - j * .115; free([[a - .042, y - .1, -.05], [a + .042, y - .1, -.05], [a + .042, y, -.05], [a - .042, y, -.05]], [0, .1, 1], [[0, .2], [.1, .2], [.1, .3], [0, .3]], tmpC.copy(cl).lerp(DARK, .25 + (j % 2) * .12), 13, h); box(a - .034, a + .034, y - .065, y - .035, -.05, -.046, PIPE[2], 13, 1); } }
        if (l === 11) for (let i = 0; i < 4; i++) { const a = lerp(b0 + .2, b1 - .2, i / 3), C2 = CLOTH[(r * 50 + i * 3 | 0) % 10], z = -.08; free([[a - .13, z0 + 1.15, z], [a + .13, z0 + 1.15, z], [a + .13, z1 - .1, z], [a - .13, z1 - .1, z]], [0, 0, 1], [[0, 0], [.3, 0], [.3, 1.2], [0, 1.2]], C2, 7, .65 + i * .08); } break; }
      case 16: { const b0 = x(.035), b1 = x(.965), z0 = .16, z1 = Y + 2.5; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); reveal(b0, b1, z0, z1, .3, B.sh[0], 0, B.sh[1]); pane(b0, b1, z0, z1, -.28, ROOMC[0], 3, 1.02 + r * .96); const F = PIPE[2]; for (const e of [0, .333, .667, 1]) { const a = lerp(b0 + .03, b1 - .03, e); box(a - .03, a + .03, z0, z1, -.28, -.22, F, 2, 25); } box(b0, b1, z0, z0 + .09, -.28, -.22, F, 2, 3); box(b0, b1, z1 - .3, z1, -.28, -.22, F, 2, 5); const h0 = lerp(b0, b1, .36), h1 = h0 + .04; box(h0 + .1, h1 + .1, z0 + .8, z0 + 1.35, -.2, -.15, PIPE[0], 2, 31); { const e0 = b0 + .22, e1 = e0 + .5, C2 = [lin('#d9d2bd'), lin('#b9c9d2'), lin('#d8c48a')][r * 77 % 3 | 0]; box(e0, e1, z0 + 1.05, z0 + 1.7, -.26, -.255, C2, 13, 1); box(e0, e1, z0 + 1.55, z0 + 1.7, -.255, -.25, CLOTH[[0, 3, 5][r * 53 % 3 | 0]], 13, 1); for (let i = 0; i < 5; i++) box(e0 + .05, e1 - .05 - hash(i + r) * .2, z0 + 1.12 + i * .08, z0 + 1.145 + i * .08, -.255, -.25, DARK, 13, 1); } box(a0, a1, 0, z0, -.02, .3, GRAN, 5, 3); break; }
      case 18: case 19: case 20: { const b0 = x(.035), b1 = x(.965), z0 = .16, z1 = Y + 2.5; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); reveal(b0, b1, z0, z1, .15, B.sh[0], 0, B.sh[1]); const S = SHUT[l - 18]; front(b0, b1, z0, z1, -.13, S, 9, 0, 0, r); box(b0, b1, z0, z0 + .09, -.13, -.09, IRON[0], 2, 3); for (const e of [.12, .88]) box(lerp(b0, b1, e) - .06, lerp(b0, b1, e) + .06, z0 + .1, z0 + .2, -.12, -.06, IRON[0], 2, 31); box((b0 + b1) / 2 - .16, (b0 + b1) / 2 + .16, z0 + .32, z0 + .35, -.12, -.07, PIPE[1], 2, 31); box(b0 - .04, b1 + .04, z1, z1 + .24, -.05, .1, S, 9, 31); for (const a of [b0, b1]) box(a - .035, a + .035, z0, z1, -.05, .03, PIPE[1], 2, 25); box(a0, a1, 0, z0, -.02, .16, GRAN, 5, 3); break; }
      case 21: { const b0 = x(.06), b1 = x(.94), z0 = .05, z1 = Y + 2.35; wall(a0, a1, Y, y1, [[b0, b1, 0, z1]], C); reveal(b0, b1, 0, z1, .3, C); pane(b0, b1, 0, z1, -.3, ROOMC[r * 6 | 0], 3, 2.02 + r * .96); const G = iron(B), m = (b0 + b1) / 2, h = z0 + 1.15, t2 = z0 + 2.02; for (const [e0, e1] of [[b0 + .03, m - .015], [m + .015, b1 - .03]]) { box(e0, e1, z0, h, -.12, -.09, G, 2, 3); for (let i = 1; i < 3; i++) { const a = lerp(e0, e1, i / 3); box(a - .02, a + .02, z0, h, -.09, -.07, G, 2, 25); } box(e0, e0 + .05, z0, t2, -.13, -.07, G, 2, 25); box(e1 - .05, e1, z0, t2, -.13, -.07, G, 2, 25); rails(e0, e1, [z0 + .04, h, h + .43, t2], -.1, G, .02); bars(e0, e1, h, t2 + .1, -.1, .11, G); } box(m - .1, m + .1, h - .1, h - .05, -.09, -.03, PIPE[1], 2, 31); chajja(a0 + .03, a1 - .03, Y + 2.56, B.trim, .5); break; }
      case 22: { const d0 = x(.125), d1 = x(.40), w0 = x(.57), w1 = x(.855), z = .42; wall(a0, a1, Y, y1, [[d0, d1, z, z + 2.02], [w0, w1, Y + 1.1, Y + 2.29]], C); door(B, d0, d1, z, z + 2.02, r, { two: B.old, teak: B.old || r < .4, open: r * 11 % 1 < .16 }); win(B, w0, w1, Y + 1.1, Y + 2.29, r * 5 % 1, 'case', 1, { ch: 0 }); chajja(x(.07), x(.92), Y + 2.56, B.trim, .55); plinth(B, a0, d0, z, PH); plinth(B, d1, a1, z, PH); step(B, d0 - .12, d1 + .12, z, .62 * (wl.cells[q][6] || 1), B.old || r < .5); box(d1 + .16, d1 + .42, z + 1.35, z + 1.52, 0, .02, r < .5 ? DARK : lin('#6e1f1a'), 13, 31); box(d1 + .2, d1 + .3, z + 1.85, z + 2.02, 0, .1, lin('#e9dfc0'), 13, 31); break; }
      case 23: case 24: case 25: { const nn = l === 23 ? 3 : l === 24 ? 2 : 4, z = Math.min(y1, Y + 3.2), hh = l === 23 ? .3 : l === 24 ? .24 : .5, F = PIPE[2]; pane(a0, a1, Y, y1, -.05, ROOMC[3], 3, 1.02 + r * .96); if (l === 24 && z - Y > .7) box(a0, a1, Y, Y + .72, -.05, .015, lin('#c4c8c8'), 2, 3); for (let i = 0; i <= nn; i++) { const a = lerp(a0, a1, i / nn); box(a - .03, a + .03, Y, y1, -.05, .06, F, 2, 25); } box(a0, a1, Y, Y + .06, -.05, .05, F, 2, 7); if (z - Y > hh * 3.2 + .1) box(a0, a1, Y + hh * 3.2 - .03, Y + hh * 3.2 + .03, -.05, .05, F, 2, 7); break; }
      case 26: case 39: case 32: { const z0 = Y + (l === 39 ? .75 : 1), z1 = Y + (l === 39 ? 2.68 : 2.3), nn = l === 26 ? 3 : 4; if (l === 32) { const y = Y + .58; wall(a0, a1, Y, y1, [[a0, a1, Y + .85, Y + 2.75]], C); reveal(a0, a1, Y + .85, Y + 2.75, .3, C); pane(a0, a1, Y + .85, Y + 2.75, -.28, ROOMC[3], 3, 1.02 + r * .96); for (let i = 0; i < 8; i++) { const a = x(.06 + i * .125); box(a - .045, a + .045, Y, y1, -.05, .42, C, 0, 25, HT, 1); } void y; box(a0, a1, Y + .78, Y + .86, -.05, .5, B.trim, 0, 7); break; }
        wall(a0, a1, Y, y1, [[a0, a1, z0, z1]], C); flat(a0, a1, -.24, 0, z0, 1, B.trim); flat(a0, a1, -.24, 0, z1, -1, C, 0, HT, 2); if (!q) side(a0, z0, z1, -.24, 0, 1, C, 0, HT, 2); if (a1 > wl.L - .05) side(a1, z0, z1, -.24, 0, -1, C, 0, HT, 2); pane(a0, a1, z0, z1, -.22, ROOMC[3], 3, 1.02 + r * .96); const F = r * 3 % 1 < .7 ? PIPE[2] : IRON[2]; for (let i = 0; i <= nn; i++) { const a = lerp(a0, a1, i / nn); box(a - .025, a + .025, z0, z1, -.22, -.16, F, 2, 25); } box(a0, a1, z0, z0 + .05, -.22, -.16, F, 2, 3); box(a0, a1, z1 - .05, z1, -.22, -.16, F, 2, 5); if (l === 39) box(a0, a1, z1 - .5, z1 - .46, -.22, -.17, F, 2, 7); box(a0, a1, z1 + .02, z1 + .1, 0, l === 39 ? .3 : .45, B.trim, 0, 7 + (q ? 0 : 8) + (a1 > wl.L - .05 ? 16 : 0)); box(a0, a1, z0 - .08, z0, -.02, .1, B.trim, 0, 7); if (l === 26 || r > .8) ac(x(.23), Y + .28, r); break; }
      case 27: { const b0 = x(.31), b1 = x(.69), z0 = Y + .58, zs = Y + 1.95; wall(a0, a1, Y, y1, [[b0, b1, z0, zs, 1]], C); win(B, b0, b1, z0, zs, r, 'case', 0, { arch: 1, ch: 0, dp: .28, fc: WOODS[1] }); for (const a of [b0 - .14, b1]) box(a, a + .14, z0 - .1, zs, 0, .05, B.trim, 0, 31); box(b0 - .2, b1 + .2, zs - .06, zs + .03, 0, .08, B.trim, 0, 31); break; }
      case 28: case 35: { const o = l === 28 ? [[.17, .83]] : [[.09, .4], [.59, .9]], zs = Y + (l === 28 ? 1.95 : 1.72); wall(a0, a1, Y, y1, o.map(e => [x(e[0]), x(e[1]), Y, zs, 1]), C); o.forEach((e, i) => { const b0 = x(e[0]), b1 = x(e[1]), t = zs + (b1 - b0) / 2; reveal(b0, b1, Y, zs, .45, C, 1); arch(b0, b1, zs, .45, .13, .05, B.trim); pane(b0, b1, Y, t, -.45, ROOMC[0], 3, 2.02 + (r + i * .3) % 1 * .96); for (const a of [b0 - .13, b1]) box(a, a + .13, Y, zs, 0, .05, B.trim, 0, 27); for (const a of [b0 - .17, b1 - .04]) { box(a, a + .21, zs - .1, zs + .02, 0, .09, B.trim, 0, 31); box(a, a + .21, Y, Y + .16, 0, .09, B.trim, 0, 31); } if (l === 35) { bars(b0, b1, Y + .06, Y + .88, -.1, .13, IRON[1], .014); box(b0, b1, Y + .86, Y + .92, -.14, -.06, IRON[1], 2, 7); box(b0, b1, Y + .04, Y + .08, -.13, -.07, IRON[1], 2, 7); } }); if (g) step(B, a0, a1, .16, .4 * (wl.cells[q][6] || 1)); break; }
      case 36: { const o = [[.11, .4], [.6, .89]], z0 = Y + .72, zs = Y + 1.72; wall(a0, a1, Y, y1, o.map(e => [x(e[0]), x(e[1]), z0, zs, 1]), C); o.forEach((e, i) => { win(B, x(e[0]), x(e[1]), z0, zs, (r + i * .41) % 1, 'case', 0, { arch: 1, ch: 0, dp: .26, fc: IRON[1] }); for (const a of [x(e[0]) - .13, x(e[1])]) box(a, a + .13, z0 - .08, zs, 0, .05, B.trim, 0, 31); }); break; }
      case 29: { wall(a0, a1, Y, y1, [], C, 0, 10); break; }
      case 31: { const b0 = x(.11), b1 = x(.89), z0 = Y + .93, z1 = Y + 2.48; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); win(B, b0, b1, z0, z1, r, 'slide', r < .5 ? 2 : 0, { ch: 0, nosill: 1, dp: .22 }); for (const a of [b0 - .14, b1]) box(a, a + .14, z0 - .14, z1 + .14, 0, .12, B.trim, 0, 31); box(b0, b1, z1, z1 + .14, 0, .16, B.trim, 0, 31); box(b0, b1, z0 - .14, z0, 0, .14, B.trim, 0, 31); break; }
      case 33: { const b0 = x(.03), b1 = x(.65), z1 = Y + 2.78, dp = .6; wall(a0, x(.7), Y, y1, [[b0, b1, Y + .12, z1]], C); front(x(.7), a1, Y, y1, 0, B.acc, 0); reveal(b0, b1, Y + .12, z1, dp, C); pane(b0, b1, Y + .12, z1, -dp, ROOMC[r * 6 | 0], 3, .02 + r * .96); for (let i = 0; i < 3; i++) { const a = lerp(b0 + .03, b1 - .03, i / 2); box(a - .03, a + .03, Y + .12, z1, -dp, -dp + .06, IRON[1], 2, 25); } box(b0, b1, Y, Y + .12, 0, .5, B.trim, 0, 31); const D = .46; for (const [e0, e1] of [[b0, (b0 + b1) / 2 - .02], [(b0 + b1) / 2 + .02, b1]]) { box(e0, e1, Y + .16, Y + 1.05, D - .012, D, lin('#a3b3ae'), 13, 63); } for (const a of [b0 + .02, (b0 + b1) / 2, b1 - .02]) box(a - .02, a + .02, Y + .12, Y + 1.1, D - .02, D + .02, PIPE[2], 2, 57); box(b0, b1, Y + 1.08, Y + 1.13, D - .025, D + .025, PIPE[2], 2, 63); for (const a of [b0, b1]) box(a - .006, a + .006, Y + .16, Y + 1.05, 0, D, lin('#a3b3ae'), 13, 24); if (r < .55) for (let i = 0; i < 2; i++) pot(lerp(b0, b1, .25 + i * .5), Y + .12, -.03, 1, (r * 9 + i * .3) % 1); if (r * 7 % 1 < .3) washing(b0 + .1, b1 - .1, Y + 2.2, .1, r); break; }
      case 34: { const b0 = x(.07), b1 = x(.93), z1 = Y + 2.68, dp = wl.dp > 6 ? 5 : wl.dp > 3 ? 2.2 : .8; wall(a0, a1, Y, y1, [[b0, b1, 0, z1]], C); const FC = lin('#8b867c'); side(b0, 0, z1, -dp, 0, 1, C, 0, HT, 2); side(b1, 0, z1, -dp, 0, -1, C, 0, HT, 2); flat(b0, b1, -dp, 0, z1, -1, PIPE[2], 0, HT, 2); flat(b0, b1, -dp, 0, .02, 1, FC, 0, HT, 2); dO = -dp; const m = (b0 + b1) / 2; wall(b0, b1, 0, z1, r < .5 ? [[m - .45, m + .45, .02, 2.1]] : [], C, 2); if (r < .5) door(B, m - .45, m + .45, .02, 2.1, r, {}); box(m - .6, m + .6, z1 - .1, z1 - .06, .3, .36, lin('#fffbe8'), 13, 31); dO = 0; if (r < .6 && dp > 2) box(m - .17, m + .17, 0, z1, -dp * .5 - .17, -dp * .5 + .17, C, 0, 57, HT, 2); plinth(B, a0, b0, .4, B.ph); plinth(B, b1, a1, .4, B.ph); break; }
      case 37: { /* the old tiled house: raised thinnai between wooden posts, heavy double door, clay tiles on rafters */
        const dp = Math.min(1.15, wl.dp * .3), z = .46, z1 = 2.32, cl = L === 37 && q > 0, cr = R0 === 37 && a1 < wl.L - .1; front(a0, a1, z1 + .12, y1, 0, C, 0); box(a0, a1, z1, z1 + .14, -.09, .05, TEAK, 1, 7 + 8 + 16 + 32, 1, 0); if (!cl) side(a0, 0, z1, -dp, 0, 1, C, 0, HT, 2); if (!cr) side(a1, 0, z1, -dp, 0, -1, C, 0, HT, 2);
        flat(a0, a1, -dp, 0, 2.7, -1, TEAK, 1, 1, 0); const d0 = x(.36), d1 = x(.64); dO = -dp; wall(a0, a1, 0, 2.7, [[x(.1), x(.27), z + .62, z + 1.6], [d0, d1, z - .26, z + 1.86], [x(.73), x(.9), z + .62, z + 1.6]], C, 2); for (const [e0, e1, i] of [[.1, .27, 0], [.73, .9, 1]]) win(B, x(e0), x(e1), z + .62, z + 1.6, (r + i * .43) % 1, 'case', 1, { ch: 0, dp: .12, fc: WOODS[1], noleaf: 1 }); door(B, d0, d1, z - .26, z + 1.86, r, { two: 1, teak: 1, open: r < .22, dp: .12 }); for (let i = 0; i < 7; i++) { const a = lerp(d0, d1, i / 6); free([[a - .035, z + 1.72, .06], [a + .035, z + 1.72, .06], [a + .05, z + 1.9, .05], [a - .05, z + 1.9, .05]], [0, 0, 1], [[0, .2], [.1, .2], [.1, .3], [0, .3]], i % 2 ? LEAF[1] : CLOTH[1], 8, r); } dO = 0;
        const O = z - .24, ox = [OXIDE, 11]; for (const [e0, e1] of [[a0, d0 - .1], [d1 + .1, a1]]) { front(e0, e1, 0, z, .02, OXIDE, 11, 0, 0); flat(e0, e1, -dp, .02, z, 1, OXIDE, 11, 0, 0); front(e0, e1, z - .05, z, .035, lin('#d8c9a4'), 0, HT, 1); } side(d0 - .1, 0, z, -dp, .02, 1, ...ox, 0, 0); side(d1 + .1, 0, z, -dp, .02, -1, ...ox, 0, 0); flat(d0 - .1, d1 + .1, -dp, .02, O, 1, OXIDE, 11, 0, 0); step(B, d0 - .1, d1 + .1, O, .38 * (wl.cells[q][6] || 1), 1);
        for (const [a, on] of [[a0 + .1, !cl || q % 2 === 0], [x(.33) - .06, 1], [x(.67) + .06, 1], [a1 - .1, !cr]]) if (on) { box(a - .11, a + .11, z, z + .16, -.2, .015, GRAN, 5, 27); for (let i = 0; i < 6; i++) { const t0 = i * 1.047, t1 = t0 + 1.047, tm = t0 + .52, q0 = .07, D = -.09; pt(a + Math.cos(t0) * q0, z + .16, D - Math.sin(t0) * q0); pt(a + Math.cos(t1) * q0, z + .16, D - Math.sin(t1) * q0); pt(a + Math.cos(t1) * q0 * .85, z1 - .14, D - Math.sin(t1) * q0 * .85); pt(a + Math.cos(t0) * q0 * .85, z1 - .14, D - Math.sin(t0) * q0 * .85); nm(Math.cos(tm), 0, -Math.sin(tm)); uv(0, z, .08, z1, 1, 0); fin(TEAK, 1, SD); } box(a - .13, a + .13, z1 - .14, z1 - .07, -.21, .03, TEAK, 1, 31 + 32, 1, 0); box(a - .24, a + .24, z1 - .07, z1, -.15, -.03, TEAK, 1, 31 + 32, 1, 0); }
        if (r > .72) { box(x(.08), x(.3), z, z + .03, -.75, -.3, CLOTH[r * 91 % 1 * 10 | 0], 7, 3, 0, 0, .2); } if (r * 9 % 1 < .55) pot(x(.95) - .1, z, -.25, 1, r); roofTiles(B, a0, a1, 2.92, 0, 2.3, .78, cl, cr); break; }
      case 38: { const b0 = x(.33), b1 = x(.68), z0 = Y + .64, z1 = Y + 2.46; wall(a0, a1, Y, y1, [[b0, b1, z0, z1]], C); win(B, b0, b1, z0, z1, r, 'case', 0, { ch: 0, dp: .3, nosill: 1, fc: IRON[1] }); for (const a of [b0 - .1, b1]) box(a, a + .1, z0, z1, 0, .04, B.trim, 0, 27); box(b0 - .2, b1 + .2, z1, z1 + .1, 0, .1, B.trim, 0, 31); box(b0 - .24, b1 + .24, z1 + .1, z1 + .16, 0, .2, B.trim, 0, 31); box(b0 - .18, b1 + .18, z0 - .1, z0, 0, .13, B.trim, 0, 31); for (const a of [b0 - .1, b1 - .02]) box(a, a + .12, z0 - .24, z0 - .1, 0, .09, B.trim, 0, 29); for (const a of [a0, a1 - .13]) box(a, a + .13, Y, y1 - .3, 0, .07, B.trim, 0, 25); box(a0, a1, y1 - .3, y1 - .18, 0, .12, B.trim, 0, 7); for (let i = 0; i < 10; i++) box(x(.03 + i * .1), x(.03 + i * .1) + .12, y1 - .38, y1 - .3, 0, .1, B.trim, 0, 29); break; }
      default: plain();
    }
    if (g && (l < 5 || l === 30 || l === 31 || l === 9 || l === 21 || l === 26 || l === 39) && l !== 21) plinth(B, a0, a1, fr ? .42 : .3, fr ? PH : 0);
  };
  const CC = r => [lin('#c8c4ba'), lin('#7e9aa6'), lin('#a9826a'), lin('#d8d2c0')][r * 47 % 1 * 4 | 0];
  /* a slope of clay tiles standing out from the wall: rows of half-round tiles with their ends showing */
  const roofTiles = (B, a0, a1, y0, d0, y1, d1, cl, cr) => { const m = Math.max(4, Math.round((a1 - a0) / .2)), N = [0, d1 - d0, y0 - y1], l = Math.hypot(N[1], N[2]); N[1] /= l; N[2] /= l; const P = (a, t, h) => [a, lerp(y0, y1, t) + N[1] * h, lerp(d0, d1, t) + N[2] * h], CT = lin('#ffffff'), up = r => [r * .75, N[1] * .66, N[2] * .66]; const sp = .2 / 2.5 * 2.5;
    flat(a0, a1, d0, d1, y1 - .03, -1, TEAK, 1, 1, 0); for (let i = 0; i < m; i++) { const x0 = lerp(a0, a1, i / m), x1 = lerp(a0, a1, (i + 1) / m), w = x1 - x0, u0 = Math.floor(hash(i + a0 * 3) * 17) * .156 * 2.5; for (let j = 0; j < 3; j++) { const t0 = j / 3, t1 = (j + 1) / 3 + (j < 2 ? .03 : .02), lift = .012; for (const [e0, h0, e1, h1, r] of [[0, 0, .22, .055, -.8], [.22, .055, .6, .055, 0], [.6, .055, .82, 0, .8], [.82, 0, 1, 0, 0]]) { const A = P(x0 + w * e0, t1, h0 + lift), D = P(x0 + w * e1, t1, h1 + lift), E1 = P(x0 + w * e1, t0, h1), F = P(x0 + w * e0, t0, h0); const v0 = u0 + e0 * sp * .8, v1 = u0 + e1 * sp * .8, z = j * .33 + hash(i * 3 + j) * 2; free([A, D, E1, F], up(r), [[v0, z], [v1, z], [v1, z + .33], [v0, z + .33]], CT, 6, B.s); if (j === 2) free([[A[0], A[1] - .05, A[2]], [D[0], D[1] - .05, D[2]], D, A], [0, 0, 1], [[v0, z], [v1, z], [v1, z + .05], [v0, z + .05]], CT, 6, B.s); } } }
    for (const [e, a, r] of [[cl, a0, -1], [cr, a1, 1]]) if (!e) { const q = [[a, y1 - .03, d0], [a, y1 - .03, d1], [a, y1 + .02, d1], [a, y0, d0]]; if (r > 0) q.reverse(); free(q, [r, 0, 0], [[0, 0], [1, 0], [1, .1], [0, .6]], B.c, 13, B.s); } for (let i = 0; i <= 4; i++) { const a = lerp(a0 + .1, a1 - .1, i / 4); box(a - .035, a + .035, y1 - .1, y1 - .03, d0, d1 - .04, TEAK, 1, 29, 1, 0); } };
  for (const B of cell.list) {
    SD = B.s; HT = B.h; B.pc = B.c.clone().multiplyScalar(.55); B.ph = [0, 5, 11, 0][H(B, 4.2) * 4 | 0]; B.g3 = H(B, 5.1) < .4; B.acc = [lin('#c9905f'), lin('#7f8f95'), lin('#a8553c'), lin('#d8c08a')][H(B, 6.3) * 4 | 0]; B.sh = H(B, 7.7) < .5 ? [lin('#cfc8b8'), 11] : [B.c, 0];
    for (const w of B.walls) {
      W = w.W; const top = Math.min(B.top, FTOP);
      w.pp = 0; if (!w.cells.length) { front(0, w.L, 0, top, 0, B.c); continue; }
      for (let f = 0; f * 3.2 < top - .01; f++) {
        const Y = f * 3.2, y1 = Math.min(Y + 3.2, B.top, FTOP), last = y1 >= B.top - .01, id = i => { const e = w.cells[i]; if (!e) return -1; if ((f + 1) * 3.2 > B.h + .45 && (e[3] < 22.5 || e[3] > 25.5)) return 0; return !f ? e[2] : gh1(f * 3.1 + e[5], Math.fround(B.s) * 61) < .17 ? e[4] : e[3]; };
        for (let i = 0; i < w.cells.length; i++) { const e = w.cells[i]; let l = id(i); if (!f && l > 9.5 && l < 20.5 && y1 - Y < 2.9) l = 0; bay(B, w, i, e[0], e[1], Y, last && y1 - Y > 3.2 ? Y + 3.2 : y1, l, hash(B.s * 517 + i * 3.3 + f * 11.9 + w.i * 17.7), id(i - 1), id(i + 1), w.f); yield; }
      }
      /* pipes, wires, a meter box */
      const r = H(B, 30 + w.i), L = w.L, hh = Math.min(B.h, FTOP); if (L > 3 && hh > 3 && B.st < 3) { const y = Math.min(hh, 3.2 * 5); if (r < .7) pipe(r < .35 ? .14 : L - .14, .25, y, .09, .05, PIPE[r * 41 % 3 | 0]); if (w.f && !B.shop) { cable(.1, L - .1, 3.06, .03, DARK); if (r * 7 % 1 < .5) cable(.1, L - .1, 2.98, .035, IRON[0]); const a = r < .5 ? L * .02 + .35 : L - .5; if (r * 17 % 1 < .6) { box(a - .16, a + .16, 1.55, 2, 0, .13, PIPE[1], 13, 31); box(a - .012, a + .012, 2, 3.05, .01, .035, DARK, 13, 25); } } }
      yield;
    }
  }
  yield;
  /* packing the numbers is the heavy part: a slice at a time, so no frame waits for it */
  const pack = function* (A, K, m, e) { const o = new K(A.length); for (let i = 0; i < A.length; i++) { o[i] = m ? A[i] * m + e : A[i]; if (i % 24000 === 23999) yield; } yield; return o; };
  const g = new THREE.BufferGeometry(), set = (k, a, w, nm) => g.setAttribute(k, new THREE.BufferAttribute(a, w, nm));
  set('position', yield* pack(p, Float32Array), 3); set('normal', yield* pack(n, Int8Array, 127, 0), 3, true); set('color', yield* pack(c, Uint8Array, 255, .5), 3, true); set('aU', yield* pack(u, Float32Array), 4); set('aK', yield* pack(k, Float32Array), 2); g.setIndex(new THREE.BufferAttribute(yield* pack(ix, Uint32Array), 1)); freeUp(g); yield;
  const m = new THREE.Mesh(g, frontMat); m.customDepthMaterial = frontDepth; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}
/* the shader's own dice, in single precision, so both versions pick the same window for a floor */
const gh1 = (x, y) => { const f = Math.fround, fr = v => f(v - Math.floor(v)), a = fr(f(f(x) * f(.1031))), b = fr(f(f(y) * f(.1031))), d = f(f(f(a * f(b + f(33.33))) + f(b * f(a + f(33.33)))) + f(a * f(a + f(33.33)))), x1 = f(a + d), y1 = f(b + d), z1 = f(a + d); return fr(f(f(x1 + y1) * z1)); };
const Fronts = {
  on: true, r: -10, job: null, jc: null, ready: false, R: () => ({ High: 34, Medium: 30, Low: 20 })[tier] || 40,
  /* buildings are filed in 28 m squares, each its own mesh */
  file(list) { const m = new Map(); for (const b of list) { const k = Math.floor(b.x / 28) + '_' + Math.floor(b.z / 28); let c = m.get(k); if (!c) m.set(k, c = { list: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, m: null }); c.list.push(b); c.x0 = Math.min(c.x0, b.b[0]); c.z0 = Math.min(c.z0, b.b[1]); c.x1 = Math.max(c.x1, b.b[2]); c.z1 = Math.max(c.z1, b.b[3]); } return [...m.values()]; },
  drop(c) { if (c.m) { scene.remove(c.m); c.m.geometry.dispose(); c.m = null; } if (this.jc === c) this.job = this.jc = null; },
  tick(x, z, budget) {
    const t = performance.now(), R = this.on ? this.R() : -10, big = budget > 100, lim = big ? budget : 2.2; let got;
    do {
      let near = R, best = null, bd = 1e9; for (const g of chunks.values()) { const L = g.userData.fronts, fm = g.userData.fm; if (fm) { fm.renderOrder = -3 + Math.hypot(Math.max(0, Math.abs(g.userData.x - x) - CH / 2), Math.max(0, Math.abs(g.userData.z - z) - CH / 2)) * 1e-3; const nr = Math.abs(g.userData.x - x) < CH / 2 + 47 && Math.abs(g.userData.z - z) < CH / 2 + 47; if (nr !== (fm.material === facade)) { fm.material = nr ? facade : facadeFar; fm.customDepthMaterial = nr ? baseDepth : undefined; } const fine = nearBox(fm, x, z, 90); if (fine !== fm.userData.fine) { fm.userData.fine = fine; fm.geometry.setDrawRange(0, fine ? Infinity : fm.userData.nx); } const km = g.userData.km, kf = km && nearBox(km, x, z, 70); if (km && kf !== km.userData.fine) { km.userData.fine = kf; km.geometry.setDrawRange(0, kf ? Infinity : km.userData.nx); } } if (!L || Math.abs(g.userData.x - x) > CH / 2 + 130 || Math.abs(g.userData.z - z) > CH / 2 + 130) continue; for (const c of L) { const d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)); if (c.m) { if (d > R + 22) this.drop(c); else { c.m.visible = d < R + 1; c.m.renderOrder = -4 + d * .01; } } else if (d < R + 14) { if (d < near) near = d; if (d < bd) { bd = d; best = c; } } } }
      this.near = near; got = false; if (this.jc !== best && best && (!this.job || bd < 8)) { this.job = buildFront(best); this.jc = best; }
      while (this.job) { const q = this.job.next(); if (q.done) { this.jc.m = q.value; scene.add(q.value); this.job = this.jc = null; got = true; break; } if (performance.now() - t > lim) break; }
    } while (got && performance.now() - t < lim);
    const want = this.ready ? this.near : -10; this.r = big ? want : want < this.r ? Math.max(want, this.r - 1.2) : Math.min(want, this.r + .5); if (want < this.r - 8) this.r = want; uDC.value.set(x, z, this.r);
  }
};
Promise.all(['c', 'n'].map(s => Promise.all([0, 1, 2, 3, 4, 5].map(i => img(`assets/f/e${i}_${s}.webp`))))).then(([a, b]) => { const f = l => l.map(i => ({ i, c: 1, r: 1 })); T.E.value = layers(f(a), PHONE ? 512 : 1024, true); T.EN.value = layers(f(b), PHONE ? 256 : 768, false); Fronts.ready = true; }).catch(() => { });
/* shop signboards, painted once to a sheet. All made up names of trades, no real shops */
const SIGNS = [['டீ கடை', 'TEA STALL'], ['பேக்கரி', 'SWEETS & BAKERY'], ['மருந்தகம்', 'MEDICALS'], ['சைவ உணவகம்', 'PURE VEG MEALS'], ['பிரியாணி', 'BIRYANI HOTEL'], ['ஜவுளிக்கடை', 'SILKS & SAREES'], ['நகைக்கடை', 'JEWELLERS'], ['மளிகை கடை', 'PROVISION STORE'], ['தையல் கடை', 'TAILORS'], ['புத்தகக் கடை', 'BOOK CENTRE'], ['ஜெராக்ஸ்', 'XEROX · PRINT'], ['மொபைல்', 'MOBILE SERVICE'], ['சலூன்', 'GENTS SALOON'], ['பூக்கடை', 'FLOWERS'], ['ஹார்டுவேர்', 'HARDWARE & PAINTS'], ['டிபன் சென்டர்', 'TIFFIN CENTRE'], ['ஜூஸ் கடை', 'FRESH JUICE'], ['காபி', 'FILTER COFFEE'], ['சைக்கிள் கடை', 'CYCLE MART'], ['பாத்திரக்கடை', 'STEEL VESSELS'], ['கண் கண்ணாடி', 'OPTICALS'], ['காலணி', 'FOOTWEAR'], ['பழமுதிர்', 'FRUITS & VEG'], ['எலக்ட்ரிகல்ஸ்', 'ELECTRICALS'], ['மெஸ்', 'HOME MESS'], ['பஞ்சர் கடை', 'PUNCTURE SHOP'], ['ஸ்டூடியோ', 'PHOTO STUDIO'], ['டிராவல்ஸ்', 'TOURS & TRAVELS'], ['மீன் கடை', 'FRESH FISH'], ['பரோட்டா', 'PAROTTA STALL'], ['ஐஸ்கிரீம்', 'ICE CREAM'], ['இசை', 'MUSIC HOUSE']];
let signMat;
function paintSigns() {
  const K = PHONE ? .5 : 1, c = document.createElement('canvas'); c.width = 2048 * K; c.height = 6144 * K; const x = c.getContext('2d'); x.scale(K, K);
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
  /* sixteen small signs: light boxes, tin plates, printed sheets */
  [['ATM', '24 மணி நேரம்', '#0f4c9a', '#ffffff'], ['Rx', 'மருந்து', '#f2f4f0', '#0c7a3c'], ['TEA', 'டீ காபி', '#c4202a', '#ffe27a'], ['RECHARGE', 'ரீசார்ஜ்', '#5a1a7a', '#ffffff'], ['XEROX', 'ஜெராக்ஸ்', '#f0d21c', '#141414'], ['TO LET', 'வாடகைக்கு', '#f1efe6', '#b01822'], ['1st FLOOR', 'முதல் மாடி', '#1b1b1d', '#f0c028'], ['CLINIC', 'மருத்துவர்', '#e8f0f2', '#134a8a'], ['TAILOR', 'தையல்', '#e9dcc0', '#5a1420'], ['TUITION', 'டியூஷன்', '#0c6a5a', '#fff2c0'], ['MESS', 'மெஸ்', '#e07a1a', '#ffffff'], ['OPTICALS', 'கண்ணாடி', '#12345a', '#a8e0f0'], ['SALOON', 'சலூன்', '#a81c50', '#ffffff'], ['PARKING', 'வண்டி நிறுத்தம்', '#1c5aa8', '#ffffff'], ['SERVICE', 'பழுது பார்க்கப்படும்', '#dcdcd6', '#a02018'], ['SILVER', 'வெள்ளி', '#3a0c14', '#e8d8a0']].forEach(([e, t, a, b], i) => {
    const X = (i % 4) * 512, Y = 5120 + (i >> 2) * 256; x.save(); x.beginPath(); x.rect(X, Y, 512, 256); x.clip(); x.fillStyle = a; x.fillRect(X, Y, 512, 256); x.textAlign = 'center';
    if (i % 3 === 1) { x.fillStyle = b; x.fillRect(X, Y + 176, 512, 80); } if (i % 3 === 0) { x.strokeStyle = b; x.lineWidth = 7; x.strokeRect(X + 12, Y + 12, 488, 232); }
    x.fillStyle = b; x.font = '800 116px "Anek Tamil","Noto Sans Tamil",sans-serif'; x.fillText(e, X + 256, Y + 138, 460); x.fillStyle = i % 3 === 1 ? a : b; x.font = '700 58px "Anek Tamil","Noto Sans Tamil",sans-serif'; x.fillText(t, X + 256, Y + 228, 440);
    x.fillStyle = 'rgba(190,175,150,.12)'; x.fillRect(X, Y, 512, 256); for (let q = 0; q < 26; q++) { x.fillStyle = `rgba(${R() > .5 ? '40,30,22' : '215,205,185'},${.03 + R() * .08})`; x.fillRect(X + R() * 512, Y + R() * R() * 200, 4 + R() * 40, 40 + R() * 200); } x.restore();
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 2 : 8; signMat = std({ map: t }, { key: 'sign', vhead: 'attribute float aLt;varying float vLt;', vert: 'vLt=aLt;', fhead: 'varying float vLt;', frag: MATS.board(.55) + 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*vLt;' });
}

/* extra solid things (landmarks) and extra facade buildings added by hand, by chunk key */
const EXTRA = {}, SOLID = {}, CLEAR = [];   // CLEAR: circles kept free of ordinary buildings
const ckey = (x, z) => Math.floor((x - BX[0]) / CH) + '_' + Math.floor((-z - BX[1]) / CH);
function rectRing(x, z, w, d, a) { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([u, v]) => [x + u * c + v * s, -(z - u * s + v * c)]); }
const solidRing = (ring) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const p = new Float32Array(ring.length * 2); ring.forEach(([x, y], i) => { p[i * 2] = x; p[i * 2 + 1] = -y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, -y); z1 = Math.max(z1, -y); }); return { p, x0, x1, z0, z1 }; };
function solid(x, z, w, d, a = 0) { (SOLID[ckey(x, z)] = SOLID[ckey(x, z)] || []).push(solidRing(rectRing(x, z, w, d, a))); }
function extraBuilding(x, z, w, d, a, h, st) { (EXTRA[ckey(x, z)] = EXTRA[ckey(x, z)] || []).push({ ring: rectRing(x, z, w, d, a), h, st, fe: 0 }); }


/* ---------- things that repeat: trees, poles, parked vehicles, tanks. One draw per part, refilled as you move ---------- */
const LOWK = new Set(['pbike', 'pscoot', 'pmoped', 'pcar', 'pauto', 'cart']);
const Scatter = {
  /* order inside each draw: near things, then what lies ahead, then what is behind. The eye gets the first two, the close shadow picture only the first, the wide one all */
  K: {}, at: [1e9, 0], dirty: true, fw: [0, 1], NEAR: 110,
  def(n, parts, r0, r1, cap, o = {}) { const low = o.low || LOWK.has(o.src || n), small = o.col || low || r1 < 200, k = { n, near: low ? 14 : 0, low, src: o.src || n, r0, r1, cap, c: 0, c1: 0, c2: 0, w: [[], [], []], parts: parts.map(([g, m, sh]) => { const im = new THREE.InstancedMesh(g, m, cap); im.frustumCulled = false; im.castShadow = !!sh; im.receiveShadow = !o.noRecv; im.count = 0; im.onBeforeShadow = (r, q, cm, sc) => { im.count = sc === sun2.shadow.camera ? small ? 0 : k.c : low ? k.c2 : k.c1; }; im.onAfterShadow = () => { im.count = k.c2; }; if (o.col) im.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(im); return im; }), col: o.col }; (this.K[k.src] = this.K[k.src] || []).push(k); },
  fill(x, z) {
    const nr = { Low: 50, Medium: 80 }[tier] || this.NEAR, all = Object.values(this.K).flat(), f = cam.matrixWorld.elements; let fx = -f[8], fz = -f[10]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; for (const k of all) { k.w = k.w || [[], [], []]; for (const w of k.w) w.length = 0; k.c = 0; k.a = k.parts[0].instanceMatrix.array; k.R1 = typeof k.r1 === 'function' ? k.r1() : k.r1; k.R0 = typeof k.r0 === 'function' ? k.r0() : k.r0; }
    for (const g of chunks.values()) { const it = g.userData.items; if (!it) continue; for (const n in it) { const ks = this.K[n]; if (!ks) continue; const L = it[n]; for (let i = 0; i < L.length; i += 7) { const dx = L[i] - x, dz = L[i + 2] - z, d = Math.hypot(dx, dz), ahead = dx * fx + dz * fz > d * .2 ? 1 : 2; for (const k of ks) { if (d < k.R0 || d >= k.R1 || k.c >= k.cap || k.vn && Math.abs(L[i] * 7.31 + L[i + 2] * 3.77 | 0) % k.vn !== k.vr) continue; k.w[d < (k.near || nr) ? 0 : ahead].push(L, i); k.c++; } } } }
    for (const k of all) {
      const a = k.a, b = k.col && k.parts[0].instanceColor.array; let e = 0; k.c1 = k.w[0].length / 2; k.c2 = k.c1 + k.w[1].length / 2;
      for (const W of k.w) for (let j = 0; j < W.length; j += 2) { const L = W[j], i = W[j + 1], o = e * 16, c = Math.cos(L[i + 3]), s = Math.sin(L[i + 3]), w = L[i + 4], h = L[i + 5]; a[o] = c * w; a[o + 1] = 0; a[o + 2] = -s * w; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s * w; a[o + 9] = 0; a[o + 10] = c * w; a[o + 11] = 0; a[o + 12] = L[i]; a[o + 13] = L[i + 1]; if (h < 0) { a[o] = a[o + 2] = a[o + 5] = 0; a[o + 1] = w; a[o + 4] = c * h; a[o + 6] = -s * h; a[o + 13] += .3; } a[o + 14] = L[i + 2]; a[o + 15] = 1; if (k.lean && L[i + 6]) { a[o + 4] = s * h * L[i + 6]; a[o + 6] = c * h * L[i + 6]; } if (b) { const q = k.col[L[i + 6] % k.col.length]; b[e * 3] = q.r; b[e * 3 + 1] = q.g; b[e * 3 + 2] = q.b; } e++; }
      k.parts.forEach((m, i) => { m.count = k.c2; m.visible = k.c > 0; const M = m.instanceMatrix; M.clearUpdateRanges(); M.addUpdateRange(0, k.c * 16); if (i) { M.array.set(a.subarray(0, k.c * 16)); if (b) m.instanceColor.array.set(b.subarray(0, k.c * 3)); } if (k.c) { M.needsUpdate = true; if (b) m.instanceColor.needsUpdate = true; } });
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
/* roof water heater: tilted black tubes under a white drum, facing south */
const solarGeo = (() => { const m = new Maker(); m.box(1.7, .05, 1.7, 0, .62, .1, '#20242a', 0, .42); for (let i = 0; i < 11; i++) m.cyl(.035, .035, 1.7, -.78 + i * .156, .68, .1, '#2a3442', 5, 0, 1.99); m.cyl(.26, .26, 1.9, 0, 1.25, -.85, '#d9d9d4', 12, 0, 0, 0, 1.5708); for (const x of [-.8, .8]) { m.box(.05, 1.2, .05, x, .6, -.85, '#8d9296'); m.box(.05, .35, .05, x, .17, .85, '#8d9296'); } return m.geo(); })();
Scatter.def('solar', [[solarGeo, propMat, true]], 0, 170, 160);
Scatter.def('lamp', [[lampGeo, propMat, true]], 0, () => viewR * .8, 700); Scatter.def('pole', [[poleGeo, propMat, true]], 0, () => viewR * .5, 500); Scatter.def('trans', [[transGeo, propMat, true]], 0, () => viewR * .6, 60); Scatter.def('tank', [[tankGeo, propMat, true]], 0, 75, 260); Scatter.def('tank2', [[tankFar, propMat, true]], 75, () => viewR * .7, 1800, { src: 'tank' }); Scatter.def('dish', [[dishGeo, propMat, true]], 0, 160, 400);
{ const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), poolMat, 700); im.frustumCulled = false; im.count = 0; im.renderOrder = -42; scene.add(im); (Scatter.K.pool = []).push({ n: 'pool', src: 'pool', r0: 0, r1: () => U.uNight.value > .05 ? viewR * .8 : 0, cap: 700, c: 0, parts: [im] }); }
const lamp2Geo = (() => { const m = new Maker(); m.cyl(.07, .13, 9, 0, 4.5, 0, '#8a8e91', 8); for (const s of [-1, 1]) { m.cyl(.035, .05, 2.3, 0, 9.15, s * 1.05, '#8a8e91', 6, 0, s * 1.35); m.box(.26, .09, .7, 0, 9.35, s * 2.2, '#a4a6a6'); m.box(.2, .03, .5, 0, 9.29, s * 2.2, '#ffe2bd', 6); } m.box(.4, .5, .4, 0, .25, 0, '#77756f'); return m.geo(); })();
const pierGeo = (() => { const m = new Maker(), c = '#cfc6b2'; m.cyl(.95, .95, 9.2, 0, 4.6, 0, c, 20); m.prism([-1.1, 0, -4.6, 1.5, -4.6, 2.5, 4.6, 2.5, 4.6, 1.5, 1.1, 0], 1.9, 0, 8.8, 0, c); for (const s of [-1, 1]) m.box(1.2, .35, .9, 0, 11.45, s * 3.1, '#a9a394'); return m.geo(); })();
const lanternGeo = (() => { const m = new Maker(), c = '#1d1f20'; m.cyl(.13, .2, .9, 0, .45, 0, c, 10); m.cyl(.055, .075, 3.4, 0, 2.5, 0, c, 8); for (const [x, y] of [[-.55, 3.9], [0, 4.45], [.55, 3.9]]) { if (x) m.box(.55, .05, .05, x / 2, 3.85, 0, c); m.cyl(.17, .1, .42, x, y + .2, 0, '#efe7cf', 6, 2.4); m.cyl(.02, .22, .16, x, y + .5, 0, c, 6); } return m.geo(); })();
const kioskGeo = (() => { const m = new Maker(); m.box(1.8, 1.05, 1.2, 0, .55, 0, '#3d6f8f'); m.box(1.9, .06, 1.35, 0, 1.1, 0, '#c9c2b0'); m.box(1.8, 1.2, .06, 0, 1.7, -.58, '#5a5148'); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.06, 2.4, .06, s * .88, 1.2, t * .58, '#6b665c'); m.box(2.5, .05, 2.1, 0, 2.42, .2, '#2f6fa8', 0, .14); for (let i = 0; i < 9; i++) { m.cyl(.075, .075, .24, -.72 + i * .18, 1.25, .35, ['#b8402f', '#d9a02a', '#3f7f4a', '#e8e0c8'][i % 4], 8); m.box(.14, .22, .03, -.72 + i * .18, 1.95 - i % 2 * .25, -.53, ['#c8302a', '#e8c02a', '#2f6fb0', '#e8e0c8'][i * 3 % 4]); } return m.geo(); })();
const barriGeo = (() => { const m = new Maker(), c = '#d9a514'; for (const s of [-1, 1]) { m.box(.05, 1.15, .05, s * .85, .6, 0, c); m.box(.06, .05, .7, s * .85, .04, 0, c); } m.box(1.75, .05, .05, 0, 1.15, 0, c); m.box(1.75, .05, .05, 0, .3, 0, c); m.box(1.6, .42, .03, 0, .85, 0, '#e8e4d8'); m.box(1.6, .14, .04, 0, .85, 0, '#a8221c'); for (let i = 0; i < 6; i++) m.box(.03, .35, .03, -.7 + i * .28, .47, 0, c); return m.geo(); })();
const signalGeo = (() => { const m = new Maker(), c = '#d8a81c'; m.cyl(.09, .13, 6.2, 0, 3.1, 0, c, 10); m.box(5.2, .14, .14, 2.6, 6.1, 0, c); m.box(3, .07, .07, 1.5, 5.4, 0, c, 0, 0, 0, .42); const hd = (x, y) => { m.box(.36, 1.05, .22, x, y, .12, '#15161a'); for (const [k, q, g] of [[.33, '#4a1512', 0], [0, '#ffb52a', 2.2], [-.33, '#123a22', 0]]) m.cyl(.11, .11, .06, x, y + k, .25, q, 12, g, 1.5708); }; hd(4.9, 5.65); hd(2.9, 5.65); hd(.05, 3); return m.geo(); })();
for (const [n, g, r, c] of [['lamp2', lamp2Geo, .8, 500], ['pier', pierGeo, 1, 60], ['lantern', lanternGeo, .5, 200], ['kiosk', kioskGeo, .35, 120], ['barricade', barriGeo, .35, 160], ['signal', signalGeo, .5, 60]]) Scatter.def(n, [[g, propMat, true]], 0, () => viewR * r, c);
/* ---------- street clutter: everything small that stands on paths and in yards. Built in code, one draw per kind ---------- */
/* a soft round shape along points [x, y, z, radius] : bodies, legs, necks */
function tube(m, pts, col, seg = 7) {
  if (seg > 7) { const q = []; seg += 4; for (let i = 0; i < pts.length - 1; i++) { const A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(pts.length - 1, i + 2)]; for (const t of [0, .33, .67]) q.push(B.map((b, k) => .5 * (2 * b + (C[k] - A[k]) * t + (2 * A[k] - 5 * b + 4 * C[k] - D[k]) * t * t + (3 * b - A[k] - 3 * C[k] + D[k]) * t * t * t))); } q.push(pts[pts.length - 1]); pts = q; }
  const R = [], up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), n = pts.length, p = [];
  for (let i = 0; i < n; i++) { const q = pts[i], u = pts[Math.max(0, i - 1)], v = pts[Math.min(n - 1, i + 1)]; t.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]).normalize(); a.crossVectors(Math.abs(t.y) > .9 ? b.set(0, 0, 1) : up, t).normalize(); b.crossVectors(t, a); const r = []; for (let k = 0; k < seg; k++) { const w = k / seg * 6.2832, c = Math.cos(w) * q[3], s = Math.sin(w) * q[3]; r.push([q[0] + a.x * c + b.x * s, q[1] + a.y * c + b.y * s, q[2] + a.z * c + b.z * s]); } R.push(r); }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, A = R[i][k], B = R[i][j], C = R[i + 1][j], D = R[i + 1][k]; p.push(...A, ...B, ...C, ...A, ...C, ...D); }
  for (const [r, q, f] of [[R[0], pts[0], 0], [R[n - 1], pts[n - 1], 1]]) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; p.push(...(f ? [...r[k], ...r[j]] : [...r[j], ...r[k]]), q[0], q[1], q[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return m.add(g, 0, 0, 0, col);
}
/* rounds the shading off by sharing normals between corners that touch */
function smoothOut(g) { const p = g.attributes.position, n = g.attributes.normal, M = new Map(), K = []; for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 200) + '_' + Math.round(p.getY(i) * 200) + '_' + Math.round(p.getZ(i) * 200); K.push(k); const q = M.get(k) || [0, 0, 0]; q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); M.set(k, q); } for (let i = 0; i < p.count; i++) { const q = M.get(K[i]), l = Math.hypot(...q) || 1; n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); } return g; }
const mkGeo = (f, soft) => { const m = new Maker(); f(m); const g = m.geo(); return soft ? smoothOut(g) : g; };
/* fallen leaves beside a kerb tree: one half lies on the path, the other in the gutter and on the road. x runs out from the kerb */
const leafBed = sd => mkGeo(m => { for (let i = 0; i < 80; i++) { const a = hash(i * 1.7 + sd), b = hash(i * 3.9 + sd), r = hash(i * 5.1 + sd), x = sd > 0 ? .1 + a * 1.8 : i < 40 ? -.05 - a * a * .5 : -.2 - a * 2.9, z = (b + hash(i * 8.3) - 1) * 4.2, s = .013 + r * .014, w = r * 40, c = Math.cos(w), t = Math.sin(w), P = (u, v, y) => [(u * c - v * t) * s, y, (u * t + v * c) * s], e = .01 + r * .03, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...P(-1.3, 0, 0), ...P(0, .75, e), ...P(1.3, 0, 0), ...P(-1.3, 0, 0), ...P(1.3, 0, 0), ...P(0, -.75, e)], 3)); m.add(g, x, 0, z, ['#a8913f', '#8c7740', '#86602f', '#747040', '#a08a45', '#684c2e'][i % 6]); } });
const CLUT = {
  /* a tea stall: counter, stove with a brass boiler, glass jars, tarpaulin on four sticks, a bench */
  tea: mkGeo(m => {
    m.box(2, .82, .75, 0, .41, 0, '#5b7f8c'); m.box(2.1, .05, .9, 0, .85, 0, '#b9b6ad'); m.box(1.9, .5, .02, 0, .45, .385, '#c9a23a'); for (const s of [-1, 1]) for (const t of [-1, 1]) m.cyl(.025, .025, 2.35, s * 1.05, 1.17, t * .6 + (t > 0 ? .35 : 0), '#6a5a45', 5);
    m.cyl(.17, .19, .42, -.62, 1.08, -.05, '#b98a3c', 12); m.cyl(.06, .16, .12, -.62, 1.35, -.05, '#a87a32', 12); m.cyl(.02, .02, .2, -.42, 1.05, .05, '#a87a32', 5, 0, 1.2); m.cyl(.13, .1, .1, -.25, .93, 0, '#8f8f8c', 10); m.cyl(.11, .11, .06, -.25, .99, 0, '#d9cdb6', 10);
    for (let i = 0; i < 4; i++) { m.cyl(.085, .085, .24, .1 + i * .21, 1, .15, ['#c98d3a', '#e2cf9c', '#8f5a2c', '#d8b25a'][i], 9); m.cyl(.09, .09, .04, .1 + i * .21, 1.14, .15, '#b32a24', 9); } for (let i = 0; i < 6; i++) m.cyl(.028, .022, .07, -.05 + i * .08, .91, -.25, '#d9e0de', 6);
    { const sag = (u, v) => .05 * Math.sin(u * 3.1416) * Math.sin(v * 3.1416) + .008; m.cloth([-1.25, 2.34, -.73], [1.25, 2.34, -.73], [1.25, 2.5, .34], [-1.25, 2.5, .34], 6, 3, '#2f62a8', sag); m.cloth([-1.25, 2.5, .34], [1.25, 2.5, .34], [1.25, 2.28, 1.24], [-1.25, 2.28, 1.24], 6, 3, '#2f62a8', sag); m.cloth([-1.25, 2.06, 1.24], [1.25, 2.06, 1.24], [1.25, 2.29, 1.24], [-1.25, 2.29, 1.24], 8, 1, '#e0b52c', (u, v) => .07 * (1 - v)); }
    m.box(1.7, .05, .3, 0, .45, 1.45, '#7c5c3c'); for (const s of [-1, 1]) m.box(.06, .44, .26, s * .7, .22, 1.45, '#6b4e33'); for (let i = 0; i < 7; i++) m.box(.09, .2, .015, -.9 + i * .3, 1.98, -.5, ['#b8322a', '#2f7a46', '#d9a02a', '#355f9e'][i % 4]);
    m.cyl(.17, .15, .36, 1.25, .18, .3, '#2c5fa0', 10); m.cyl(.13, .13, .03, .85, .47, 1.45, '#c9c9c6', 8);
  }),
  /* gunny sacks and cardboard boxes outside a provision shop */
  sacks: mkGeo(m => { const s = (x, y, z, r, c) => { m.push(x, y, z, r); m.add(new THREE.SphereGeometry(.34, 8, 6).scale(1, .62, .72), 0, .2, 0, c); m.cyl(.05, .1, .1, .3, .24, 0, c, 6, 0, 0, 0, -1.2); m.pop(); }; s(0, 0, 0, .1, '#a98f63'); s(.62, 0, .04, -.15, '#b39a6c'); s(.3, .33, .02, .2, '#a08660'); s(-.55, 0, .1, 1.3, '#c9c2ac'); m.box(.5, .38, .4, 1.25, .19, 0, '#a37d4f', 0, 0, .1); m.box(.45, .3, .38, 1.22, .53, .02, '#b08a5a', 0, 0, -.15); m.box(.46, .012, .06, 1.22, .686, .02, '#d9cfae', 0, 0, -.15); }, 0),
  /* plastic crates and flat baskets of vegetables and fruit */
  crates: mkGeo(m => { const c = (x, y, z, col, r = 0) => { m.push(x, y, z, r); for (const q of [.05, .15, .25]) for (const s of [-1, 1]) { m.box(.56, .06, .025, 0, q, s * .19, col); m.box(.025, .06, .38, s * .27, q, 0, col); } m.box(.54, .02, .36, 0, .02, 0, col); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.04, .3, .04, s * .26, .15, t * .18, col); m.pop(); };
    c(0, 0, 0, '#2f66a8'); c(.02, .31, .01, '#b5342c', .05); c(.02, .62, 0, '#2f66a8', -.04); c(.64, 0, .02, '#c99a2a', .06); const b = (x, z, cols, r) => { m.cyl(.32, .24, .16, x, .08, z, '#9a7a4a', 12); for (let i = 0; i < 16; i++) { const a = i * 2.4, d = .06 * Math.sqrt(i); m.ball(r, x + Math.cos(a) * d, .17 + .07 * (1 - i / 16), z + Math.sin(a) * d, cols[i % cols.length], 0, 0); } }; b(1.32, .05, ['#b8302a', '#c43a2c'], .055); b(1.98, 0, ['#4f7a35', '#6d9440'], .06); b(1.65, .62, ['#d98a24', '#e09a30'], .06); b(.95, .6, ['#7a2f56', '#86365e'], .05); }),
  /* water: bright plastic pots and a blue drum */
  pots: mkGeo(m => { const p = (x, z, c) => { m.cyl(.15, .1, .13, x, .065, z, c, 10); m.cyl(.09, .15, .11, x, .185, z, c, 10); m.cyl(.11, .08, .08, x, .28, z, c, 10); }; p(0, 0, '#c8372d'); p(.34, .06, '#2f8a4c'); p(.68, -.02, '#d9a321'); p(.2, .36, '#3a62b0'); m.cyl(.27, .27, .86, -.5, .43, 0, '#24539a', 14); for (const y of [.28, .58]) m.cyl(.285, .285, .035, -.5, y, 0, '#24539a', 14); m.cyl(.25, .25, .02, -.5, .865, 0, '#1b3f78', 14); }, 0),
  /* clay flowerpots; the green is put in them separately */
  pot: mkGeo(m => { m.cyl(.17, .12, .26, 0, .13, 0, '#9c5134', 12); m.cyl(.19, .19, .05, 0, .27, 0, '#a85a3a', 12); m.cyl(.155, .155, .02, 0, .29, 0, '#3a2c20', 10); }),
  tulsi: mkGeo(m => { m.box(.62, .16, .62, 0, .08, 0, '#c8bfae'); m.box(.46, .5, .46, 0, .41, 0, '#d8b04a'); m.box(.47, .1, .47, 0, .3, 0, '#a8322a'); m.box(.56, .09, .56, 0, .7, 0, '#d8cfbe'); m.box(.12, .14, .02, 0, .5, .235, '#3a2418'); m.box(.4, .02, .4, 0, .755, 0, '#3a2c20'); }),
  /* corporation bin with bags beside it, and a small loose heap */
  bin: mkGeo(m => { m.prism([-.42, .22, .42, .22, .56, 1.02, -.56, 1.02], 1.3, 0, 0, 0, '#2f6b45'); m.box(1.42, .06, 1.2, 0, 1.03, 0, '#28593a'); m.box(1.36, .05, .56, 0, 1.12, -.28, '#2f6b45', 0, -.2); for (const s of [-1, 1]) for (const t of [-1, 1]) m.cyl(.09, .09, .06, s * .5, .1, t * .3, '#1c1c1c', 8, 0, 0, 0, 1.5708); m.box(.5, .2, .01, 0, .7, .515, '#d9d6cb', 0, .17); for (const [x, z, r, c] of [[-.3, .2, .16, '#1d1d20'], [.1, .25, .18, '#c8c4b8'], [.4, .1, .15, '#2a4a70'], [.95, .3, .2, '#1d1d20'], [.98, -.1, .15, '#b8b4a6']]) m.ball(r, x, Math.abs(x) > .6 ? r * .7 : 1.08, z, c, 0, 1); }),
  heap: mkGeo(m => { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = .13 * Math.sqrt(i), r = hash(i * 3.1), c = ['#8f8674', '#c9c4b6', '#3f6b8f', '#6b5a40', '#a83a30', '#5c6b3a', '#d8d4c8'][i % 7]; if (i % 3) m.box(.1 + r * .16, .02 + r * .04, .08 + r * .1, Math.cos(a) * d, .03 + .12 * (1 - d / .7), Math.sin(a) * d, c, 0, r - .5, a, r * .8 - .4); else m.ball(.07 + r * .08, Math.cos(a) * d, .06 + .08 * (1 - d / .7), Math.sin(a) * d, c, 0, 0); } }),
  ebox: mkGeo(m => { m.box(.9, .22, .5, 0, .11, 0, '#8d877b'); m.box(.8, 1.15, .4, 0, .79, 0, '#8a9296'); m.prism([-.24, 0, .24, 0, .24, .05, 0, .12, -.24, .05], .9, 0, 1.36, 0, '#7d858a'); m.box(.01, 1.02, .01, 0, .8, .203, '#4d5356'); for (const s of [-1, 1]) m.box(.03, .12, .03, s * .06, .85, .21, '#3c3f42'); m.box(.2, .2, .008, -.22, 1.12, .203, '#d6b32c'); for (let i = 0; i < 4; i++) m.box(.24, .015, .01, .22, .4 + i * .05, .203, '#4d5356'); }),
  /* bus shelter: steel frame, curved roof, bench, a panel of routes */
  shelter: mkGeo(m => { const c = '#8f979a'; for (const x of [-2, 0, 2]) { m.cyl(.045, .045, 2.5, x, 1.25, -.5, c, 7); m.box(.05, .05, 1.5, x, 2.5, .12, c, 0, -.08); } m.box(4.6, .06, 1.75, 0, 2.58, .12, '#2f6f9e', 0, -.08); m.box(4.6, .3, .04, 0, 2.6, .98, '#1f4f7c'); m.box(3.9, .05, .38, 0, .5, -.28, '#a9adb0'); for (const x of [-1.7, 0, 1.7]) m.box(.06, .48, .3, x, .24, -.28, c); m.box(1.7, 1.1, .03, -1, 1.45, -.52, '#d8d3c4'); m.box(1.7, 1.1, .03, 1, 1.45, -.52, '#c4a23c'); m.box(1.5, .14, .01, -1, 1.85, -.5, '#1f4f7c'); for (let i = 0; i < 5; i++) m.box(1.3, .04, .01, -1, 1.65 - i * .13, -.5, '#5a5a56'); m.box(1.4, .22, .01, 1, 1.75, -.5, '#8f1f22'); m.box(1.1, .1, .01, 1, 1.45, -.5, '#3a2a18'); }),
  /* flower seller: low table, heaps of jasmine and marigold, strings hanging from a rail */
  flower: mkGeo(m => { m.box(1.5, .06, .75, 0, .55, 0, '#7a5a3a'); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(.06, .54, .06, s * .68, .27, t * .32, '#6a4c30'); m.box(1.52, .3, .01, 0, .42, .385, '#b8433a'); for (const [x, c] of [[-.5, '#e59a1c'], [-.05, '#ece8d8'], [.45, '#b8274a']]) { m.cyl(.24, .19, .09, x, .62, 0, '#8f7040', 10); for (let i = 0; i < 14; i++) { const a = i * 2.4, d = .055 * Math.sqrt(i); m.ball(.05, x + Math.cos(a) * d, .69 + .05 * (1 - i / 14), Math.sin(a) * d, c, 0, 0); } } for (const s of [-1, 1]) m.cyl(.02, .02, 2.1, s * .72, 1.05, -.36, '#6a5a45', 5); m.box(1.5, .03, .03, 0, 2, -.36, '#6a5a45'); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) m.box(.055, .1, .05, -.62 + i * .155, 1.92 - k * .105, -.36, i % 3 === 1 ? '#ece8d8' : i % 3 ? '#e59a1c' : (k % 2 ? '#e59a1c' : '#a8243a')); m.box(1.7, .025, 1.2, 0, 2.12, 0, '#3f7a56', 0, .1); }),
  /* tender coconuts in a heap with a chopping block */
  coconuts: mkGeo(m => { for (let i = 0; i < 24; i++) { const l = i < 13 ? 0 : i < 21 ? 1 : 2, k = i - [0, 13, 21][l], a = k * 2.4 + l, d = .13 * Math.sqrt(k) * 1.15; m.ball(.125, Math.cos(a) * d, .11 + l * .17, Math.sin(a) * d, ['#5f8a34', '#7a9a3c', '#8a7a34'][i % 3], 0, 1); } m.cyl(.16, .18, .5, .95, .25, .1, '#7c5c3c', 9); m.box(.3, .02, .06, .95, .52, .1, '#a9adb0', 0, 0, .5); }),
  /* builder's sand and a stack of bricks, left by the road as always */
  build: mkGeo(m => { m.add(new THREE.SphereGeometry(1, 12, 5, 0, 6.2832, 0, 1.5708).scale(1.05, .5, .8), 0, 0, 0, '#a88f68'); for (let l = 0; l < 6; l++) for (let i = 0; i < 5; i++) for (const t of [-1, 1]) if (l < 5 || i < 3) m.box(.21, .075, .1, 1.35 + i * .225, .04 + l * .08, t * .055 + (l % 2) * .01, ['#9c4a33', '#8f4530', '#a5553b'][(i + l * 2) % 3]); m.cyl(.16, .1, .14, .5, .5, .1, '#4a4a4a', 9, 0, .5); }),
  chairs: mkGeo(m => { const c = (x, z, r, col) => { m.push(x, 0, z, r); m.box(.42, .035, .4, 0, .42, 0, col); m.box(.42, .4, .03, 0, .66, -.2, col, 0, -.14); for (const s of [-1, 1]) { for (const t of [-1, 1]) m.box(.04, .42, .04, s * .18, .21, t * .17, col); m.box(.035, .03, .38, s * .21, .62, -.02, col); } m.pop(); }; c(0, 0, .1, '#b8372e'); c(.62, .05, -.25, '#d9d4c6'); }),
  /* finger board with a street name plate */
  plate: mkGeo(m => { for (const s of [-1, 1]) m.cyl(.03, .03, 1.7, s * .42, .85, 0, '#8a8e91', 6); m.box(1.1, .5, .035, 0, 1.45, 0, '#1f5f9e'); m.box(1.02, .42, .04, 0, 1.45, 0, '#ddd9cc'); m.box(1.02, .13, .045, 0, 1.6, 0, '#1f5f9e'); m.box(.7, .06, .046, 0, 1.47, 0, '#25282c'); m.box(.5, .045, .046, 0, 1.36, 0, '#25282c'); }),
  /* leaves that fell from the kerb trees: x is out from the road, the kerb runs down the middle */
  leaves: leafBed(1), leavesr: leafBed(-1),
  scrap: mkGeo(m => { for (let i = 0; i < 12; i++) { const r = hash(i * 9.1), a = i * 2.4; m.box(.05 + r * .1, .006, .04 + r * .08, Math.cos(a) * .32 * Math.sqrt(i), .012 + r * .012, Math.sin(a) * .32 * Math.sqrt(i), ['#d8d4c8', '#b8b2a0', '#a83a30', '#2f6fa0', '#d9c23a', '#7a7466'][i % 6], 0, r * .3, a, 0); } }),
};
/* ---------- compound walls: iron gate leaves and grilles, gate lamps and the planted strip outside the wall. One draw each, a plain version further off ---------- */
const GATEC = ['#2b2725', '#21402f', '#5c2620', '#2f4d68', '#7f8589', '#6a4a2d', '#1d2a38', '#3a3f3a'].map(lin);
const VWALL = ['#e6d3a4', '#d9ab74', '#cf9f88', '#c2cdb4', '#e9e0c8', '#b9c4c9', '#d98f6a', '#e3c98f'].map(lin), VTRIM = ['#8a3b2c', '#f1ecdd', '#5f6d58', '#a8683c', '#f1ecdd', '#5d6f78'].map(lin);
/* the look of one property's wall, from its own number */
const villa = h => ({ st: h < .55 ? 1 : h < .85 ? 2 : 0, wh: 1.5 + hash(h * 31) * .22, wc: VWALL[hash(h * 57) * 8 | 0], tc: VTRIM[hash(h * 83) * 6 | 0], gc: hash(h * 119) * 8 | 0, lamp: hash(h * 151) < .5 });
const LEAFW = 1.42, leafTop = x => 1.4 + .2 * Math.sin(x / LEAFW * 1.5708);
/* a leaf 1.42 m wide hanging from x = 0: sheet foot with ribs, diamonds in the middle band, spiked bars under a rising top rail */
CLUT.leaf = mkGeo(m => {
  const c = '#ffffff', L = LEAFW; m.box(.055, 1.42, .05, .027, .77, 0, c); m.box(.05, 1.6, .045, L - .025, .86, 0, c); for (const y of [.08, .72, .88]) m.box(L - .06, .04, .04, L / 2, y, 0, c); m.box(L - .08, .6, .012, L / 2, .4, 0, '#c9c9c9'); for (const x of [.36, .71, 1.06]) m.box(.03, .6, .034, x, .4, 0, c); m.box(L - .1, .03, .034, L / 2, .4, 0, c);
  for (let i = 0; i < 6; i++) m.box(.075, .075, .016, .16 + i * .22, .8, 0, c, 0, 0, 0, .785); for (let i = 1; i < 12; i++) { const x = .05 + i * (L - .1) / 12, h = leafTop(x) + .05 - .88; m.box(.017, h, .017, x, .88 + h / 2, 0, c); m.cyl(0, .021, .08, x, .92 + h, 0, c, 4); }
  for (let i = 0; i < 5; i++) { const x0 = i * L / 5, x1 = (i + 1) * L / 5, y0 = leafTop(x0) - .03, y1 = leafTop(x1) - .03; m.box(Math.hypot(x1 - x0, y1 - y0) + .01, .035, .035, (x0 + x1) / 2, (y0 + y1) / 2, 0, c, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)); } m.box(.05, .16, .09, L - .09, .98, 0, '#8a8a86');
});
CLUT.leaf2 = mkGeo(m => { const c = '#ffffff', L = LEAFW; for (const x of [.027, L - .027]) m.box(.055, 1.5, .05, x, .8, 0, c); for (const y of [.08, .8, 1.45]) m.box(L, .05, .04, L / 2, y, 0, c); m.box(L - .08, .64, .012, L / 2, .42, 0, '#c9c9c9'); for (let i = 1; i < 7; i++) m.box(.026, .66, .02, i * L / 7, 1.14, 0, c); });
/* the grille that stands on a low wall between two pillars, 3.4 m */
CLUT.grl = mkGeo(m => { const c = '#ffffff'; for (const y of [.06, .13, .5]) m.box(3.4, .028, .028, 0, y, 0, c); for (let i = 0; i < 27; i++) { const x = -1.69 + i * .13; m.box(.016, .6, .016, x, .3, 0, c); if (i % 2) m.cyl(0, .022, .08, x, .64, 0, c, 4); else m.box(.05, .05, .012, x, .36, 0, c, 0, 0, 0, .785); } });
CLUT.grl2 = mkGeo(m => { const c = '#ffffff'; for (const y of [.09, .5]) m.box(3.4, .035, .02, 0, y, 0, c); for (let i = 0; i < 14; i++) m.box(.026, .6, .02, -1.62 + i * .25, .3, 0, c); });
CLUT.glamp = mkGeo(m => { m.cyl(.045, .06, .1, 0, .05, 0, '#2a2a2a', 8); m.ball(.125, 0, .2, 0, '#f3e9d2', 2, 1); });
/* a clump of garden plants 1.9 m long and about .7 m deep. kind 0 clipped green, 1 croton, 2 ixora in flower */
const plants = (kind, n, big) => mkGeo(m => {
  const G = [['#3d6b2a', '#4f8233', '#2f5a26', '#66963f'], ['#6f7d2a', '#b58a22', '#8a3a24', '#4c6e2a', '#c9a63a'], ['#35622a', '#457a33', '#2c5525']][kind], q = [], col = [];
  for (let i = 0; i < n; i++) {
    const a = hash(i * 1.71 + kind * 9), b = hash(i * 3.13 + kind), t = Math.sqrt(hash(i * 5.7 + 2)), x = (a - .5) * 1.75, w = i * 2.4, y = kind ? .1 + t * (.62 + .2 * Math.sin(x * 4 + kind)) : .08 + t * .52, z = Math.cos(w) * .3 * (kind ? 1.1 - t * .5 : 1) * Math.sqrt(b), s = (kind ? .088 : .062) * big * (.75 + b * .6), u = [Math.cos(w * 1.3), .25 + b * .5, Math.sin(w * 1.3)], v = [-Math.sin(w * 1.3) * .5, .35 * (a - .5), Math.cos(w * 1.3) * .5], P = (e, f) => [x + (u[0] * e + v[0] * f) * s, y + (u[1] * e + v[1] * f) * s, z + (u[2] * e + v[2] * f) * s];
    const A = P(-1, 0), B = P(0, .9), C = P(1.2, 0), D = P(0, -.9), fl = kind === 2 && i % 7 === 0 && t > .7, c = lin(fl ? ['#c8321f', '#d9502c'][i % 2] : G[i % G.length]).multiplyScalar(fl ? 1 : .4 + .75 * y); for (const p of [A, B, C, A, C, D, A, C, B, A, D, C]) { q.push(...p); col.push(c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); m.add(g, 0, 0, 0, '#ffffff'); for (let i = 0; i < col.length; i++) { m.c[i * 3] = col[i].r; m.c[i * 3 + 1] = col[i].g; m.c[i * 3 + 2] = col[i].b; }
});
/* light things that must not stand in a doorway */
const LIGHT = ['pbike', 'pscoot', 'pmoped', 'pot', 'pots', 'sacks', 'crates', 'chairs', 'coconuts', 'flower', 'heap', 'tea', 'build', 'tulsi', 'dog', 'dogl', 'plate', 'cart', 'kiosk'];
/* last look at a finished block and the finished blocks round it: nothing in a doorway, no two-wheeler or pot partly inside a house */
function clearDoors(key, items, cols, doors, inHouse, stilt) {
  const [ci, cj] = key.split('_').map(Number), hide = (its, C, t, i) => { const L = its[t]; if (!L[i + 5]) return; L[i + 4] = L[i + 5] = 0; const m = its.mate && its.mate.get(t + i); if (m) its[m[0]][m[1] + 4] = its[m[0]][m[1] + 5] = 0; for (const b of C) if (b.x0 < L[i] + .1 && b.x1 > L[i] - .1 && b.z0 < L[i + 2] + .1 && b.z1 > L[i + 2] - .1 && (b.x1 - b.x0) * (b.z1 - b.z0) < 14 && b.x1 - b.x0 < 4.5 && !(b.soft && b.soft.k === 'wall') && Math.abs((b.x0 + b.x1) / 2 - L[i]) < .05 && Math.abs((b.z0 + b.z1) / 2 - L[i + 2]) < .05) b.gone = true; };
  const sift = (its, C, D, own) => { if (!D.length && !own) return; const g = new Map(); for (const d of D) { const k = Math.floor(d[0] / 4) * 8192 + Math.floor(d[1] / 4), a = g.get(k); a ? a.push(d) : g.set(k, [d]); }
    for (const t of LIGHT) { const L = its[t]; if (L) for (let i = 0; i < L.length; i += 7) { const x = L[i], z = L[i + 2], bike = t === 'pbike' || t === 'pscoot' || t === 'pmoped'; if (!L[i + 5] || own && bike && stilt.has(t + i)) continue; let bad = false; const cx = Math.floor(x / 4), cz = Math.floor(z / 4), r = bike ? .3 : (FOOT[t] || .4) * .6; for (let a = -1; a < 2 && !bad; a++) for (let b = -1; b < 2 && !bad; b++) for (const d of g.get((cx + a) * 8192 + cz + b) || []) if (Math.hypot(d[0] - x, d[1] - z) < d[2] + r) { bad = true; break; }
      if (!bad && own && (bike || t === 'pot')) { const s = Math.sin(L[i + 3]) * .85, c = Math.cos(L[i + 3]) * .85; bad = inHouse(x, z) || bike && (inHouse(x + s, z + c) || inHouse(x - s, z - c)); } if (bad) hide(its, C, t, i); } } };
  sift(items, cols, doors, true); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const k = (ci + i) + '_' + (cj + j), o = chunks.get(k), c = colliders.get(k); if (o && c && o.userData.items) { sift(items, cols, o.userData.doors || [], false); sift(o.userData.items, c, doors, false); } }
}
/* no trunk in a gateway: from 1 m inside to 4 m out, in this block and the ones around it */
function* clearGates(key, items, cols, doors) {
  const [ci, cj] = key.split('_').map(Number), sift = (its, C, Q) => { if (Q) for (const t of [...TREEK, 'bush', 'bush2', 'hdg', 'crt', 'ixo']) { const L = its[t]; if (!L) continue; const keep = []; for (let i = 0; i < L.length; i += 7) { const x = L[i], z = L[i + 2], T = TREES[t], r = T ? (T.tr || .2) * L[i + 4] : .5; if (Q.some(g => { const dx = x - g[0], dz = z - g[1], d = dx * g[2] + dz * g[3]; return d > (T ? -1 : -6) && d < 4 && Math.abs(dz * g[2] - dx * g[3]) < g[4] * .75 + r; })) { if (!T) { if (L[i + 1] < .15) L[i + 4] = L[i + 5] = 0; for (let k = 0; k < 7; k++) keep.push(L[i + k]); } else for (let k = C.length; k--;) { const b = C[k]; if (b.x1 - b.x0 < 1.3 && Math.abs((b.x0 + b.x1) / 2 - x) < .03 && Math.abs((b.z0 + b.z1) / 2 - z) < .03) C.splice(k, 1); } } else for (let k = 0; k < 7; k++) keep.push(L[i + k]); } its[t] = keep; } };
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (ci + i) + '_' + (cj + j), o = i || j ? chunks.get(k) : 0, c = colliders.get(k); if (!i && !j) sift(items, cols, doors.gates); else if (o && c) { yield; sift(items, cols, (o.userData.doors || {}).gates); sift(o.userData.items, c, doors.gates); } }
  yield; /* and nothing parked or stacked against a trunk */
  const trunks = new Map(), WIDE = { pcar: 1.6, pauto: 1.15, cart: .8, tea: 1, kiosk: 1, shelter: 1.4, crates: .6 }; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const o = i || j ? chunks.get((ci + i) + '_' + (cj + j)) : { userData: { items } }; if (o && o.userData.items) for (const t of TREEK) { const L = o.userData.items[t]; if (L) for (let q = 0; q < L.length; q += 7) { const k = Math.floor(L[q] / 4) * 8192 + Math.floor(L[q + 2] / 4), a = trunks.get(k), v = [L[q], L[q + 2], (TREES[t].tr || .2) * L[q + 4]]; a ? a.push(v) : trunks.set(k, [v]); } } }
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (ci + i) + '_' + (cj + j), o = i || j ? chunks.get(k) : 0, its = i || j ? o && o.userData.items : items, C = i || j ? colliders.get(k) : cols; if (!its || !C) continue; yield;
    for (const t of [...new Set([...LIGHT, 'pcar', 'pauto', 'cart', 'kiosk'])]) { const L = its[t]; if (L) for (let q = 0; q < L.length; q += 7) { if (!L[q + 5]) continue; const x = L[q], z = L[q + 2], m = WIDE[t] || .35, a = Math.floor(x / 4), b = Math.floor(z / 4); let bad = false; for (let u = -1; u < 2 && !bad; u++) for (let v = -1; v < 2 && !bad; v++) for (const h of trunks.get((a + u) * 8192 + b + v) || []) if (Math.hypot(h[0] - x, h[1] - z) < m + h[2]) { bad = true; break; } if (!bad) continue;
      L[q + 4] = L[q + 5] = 0; const e = its.mate && its.mate.get(t + q); if (e) its[e[0]][e[1] + 4] = its[e[0]][e[1] + 5] = 0; for (const c of C) if (!(c.soft && c.soft.k === 'wall') && Math.abs((c.x0 + c.x1) / 2 - x) < .05 && Math.abs((c.z0 + c.z1) / 2 - z) < .05 && c.x1 - c.x0 < 4.5) c.gone = true; } } }
}
const WALLC = ['#d8c58e', '#c9c1ae', '#b7c4b4', '#cfa78c', '#a9b6bf'].map(lin), DOGC = ['#a9784a', '#c9a878', '#3a302a', '#d8cdb8', '#8a5c38', '#b98f5e'].map(lin), COWC = ['#b3aa99', '#8a6547', '#a89c86', '#5f4432', '#bfb6a5'].map(lin);
CLUT.dog = mkGeo(m => { const w = '#ffffff'; tube(m, [[0, .43, -.3, .05], [0, .44, -.22, .095], [0, .43, -.02, .09], [0, .43, .16, .115], [0, .47, .25, .1], [0, .56, .33, .068], [0, .64, .39, .075], [0, .65, .45, .07], [0, .62, .53, .042], [0, .615, .585, .03]], w, 8); for (const s of [-1, 1]) { tube(m, [[s * .065, .42, .2, .05], [s * .075, .24, .19, .03], [s * .075, .04, .2, .022], [s * .075, .015, .235, .026]], w, 6); tube(m, [[s * .06, .43, -.23, .07], [s * .075, .26, -.2, .035], [s * .075, .17, -.27, .022], [s * .075, .02, -.25, .02], [s * .075, .015, -.215, .026]], w, 6); tube(m, [[s * .045, .69, .4, .022], [s * .07, .755, .395, .008]], '#8a7a6a', 4); } tube(m, [[0, .47, -.3, .028], [0, .56, -.4, .022], [0, .67, -.41, .018], [0, .73, -.33, .01]], w, 5); m.ball(.018, 0, .625, .6, '#201a18', 0, 0); }, 1);
CLUT.dogl = mkGeo(m => { const w = '#ffffff'; tube(m, [[0, .1, -.34, .04], [0, .12, -.24, .1], [.01, .115, -.02, .095], [0, .125, .16, .11], [-.02, .1, .28, .075], [-.04, .085, .38, .072], [-.05, .075, .46, .05], [-.055, .06, .54, .03]], w, 8); for (const [z, y] of [[.18, .07], [.1, .03], [-.2, .08], [-.28, .03]]) tube(m, [[.05, y + .03, z, .045], [.2, y, z + .05, .026], [.36, .025, z + (z > 0 ? .1 : -.05), .02]], w, 5); tube(m, [[0, .08, -.36, .024], [.08, .03, -.48, .018], [.2, .02, -.5, .01]], w, 5); tube(m, [[-.01, .14, .37, .02], [.03, .155, .35, .007]], '#8a7a6a', 4); }, 1);
CLUT.cow = mkGeo(m => { const w = '#ffffff'; tube(m, [[0, 1.02, -.78, .1], [0, 1.02, -.7, .24], [0, .96, -.35, .31], [0, .92, .1, .33], [0, 1, .45, .29], [0, 1.1, .62, .22], [0, 1.2, .82, .15], [0, 1.28, .98, .13], [0, 1.22, 1.14, .1], [0, 1.12, 1.3, .075], [0, 1.08, 1.36, .055]], w, 10); tube(m, [[0, 1.2, .3, .08], [0, 1.33, .46, .1], [0, 1.25, .58, .06]], w, 6); tube(m, [[0, .92, .6, .05], [0, .82, .72, .03], [0, 1.02, .92, .03]], '#d8d0c4', 5); for (const s of [-1, 1]) { tube(m, [[s * .17, .9, .48, .1], [s * .17, .5, .48, .06], [s * .17, .45, .48, .062], [s * .17, .1, .47, .042], [s * .17, .02, .49, .055]], w, 6); tube(m, [[s * .17, .95, -.6, .14], [s * .18, .6, -.58, .075], [s * .18, .48, -.68, .055], [s * .18, .1, -.66, .042], [s * .18, .02, -.63, .055]], w, 6); tube(m, [[s * .1, 1.38, .98, .03], [s * .2, 1.48, .95, .022], [s * .19, 1.62, .98, .008]], '#5a5046', 5); tube(m, [[s * .11, 1.3, .95, .03], [s * .25, 1.27, .92, .045], [s * .33, 1.22, .92, .012]], w, 5); } tube(m, [[0, 1.12, -.8, .035], [0, .8, -.88, .022], [0, .5, -.86, .016]], w, 5); tube(m, [[0, .5, -.86, .02], [0, .42, -.86, .045], [0, .3, -.86, .015]], '#4a4038', 5); m.ball(.05, 0, 1.08, 1.37, '#3a302c', 0, 1); }, 1);
CLUT.cowl = mkGeo(m => { const w = '#ffffff'; tube(m, [[0, .34, -.82, .1], [0, .38, -.72, .27], [0, .38, -.3, .36], [0, .38, .1, .36], [0, .46, .45, .29], [0, .62, .6, .2], [0, .78, .76, .14], [0, .86, .9, .125], [0, .8, 1.06, .095], [0, .72, 1.2, .07], [0, .68, 1.25, .05]], w, 10); tube(m, [[0, .66, .25, .08], [0, .8, .4, .1], [0, .74, .52, .06]], w, 6); for (const s of [-1, 1]) { tube(m, [[s * .2, .24, .45, .1], [s * .26, .1, .7, .055], [s * .2, .06, .5, .045]], w, 6); tube(m, [[s * .28, .26, -.5, .13], [s * .4, .1, -.25, .06], [s * .36, .06, -.55, .045]], w, 6); tube(m, [[s * .1, .95, .9, .03], [s * .2, 1.05, .87, .022], [s * .19, 1.19, .9, .008]], '#5a5046', 5); tube(m, [[s * .11, .88, .87, .03], [s * .25, .85, .84, .045], [s * .33, .8, .84, .012]], w, 5); } tube(m, [[0, .4, -.86, .03], [.2, .08, -.95, .02], [.4, .04, -.8, .03]], w, 5); m.ball(.045, 0, .68, 1.26, '#3a302c', 0, 1); }, 1);
/* how far each thing is drawn */
const near1 = k => () => viewR * k;
for (const [n, r, c] of [['tea', .3, 60], ['sacks', .17, 90], ['crates', .15, 80], ['pots', .14, 90], ['pot', .14, 260], ['tulsi', .15, 40], ['bin', .3, 50], ['heap', .15, 90], ['ebox', .28, 70], ['shelter', .6, 20], ['flower', .2, 40], ['coconuts', .17, 40], ['build', .2, 50], ['chairs', .15, 60], ['plate', .22, 60]]) Scatter.def(n, [[CLUT[n], propMat, !['plate', 'heap', 'tulsi', 'coconuts', 'flower'].includes(n)]], 0, near1(r), c, { low: 1 });
for (const [n, r, c] of [['leaves', .085, 70], ['leavesr', .085, 70], ['scrap', .06, 60]]) Scatter.def(n, [[CLUT[n], propMat, false]], 0, near1(r), c, { low: 1 });
Scatter.def('dog', [[CLUT.dog, propMat, true]], 0, near1(.14), 40, { col: DOGC, low: 1 }); Scatter.def('dogl', [[CLUT.dogl, propMat, true]], 0, near1(.14), 40, { col: DOGC, low: 1 }); Scatter.def('cow', [[CLUT.cow, propMat, true]], 0, near1(.25), 16, { col: COWC, low: 1 }); Scatter.def('cowl', [[CLUT.cowl, propMat, true]], 0, near1(.25), 16, { col: COWC, low: 1 });

Scatter.def('leaf', [[CLUT.leaf, propMat, true]], 0, near1(.075), 60, { col: GATEC, low: 1 }); Scatter.def('leaf2', [[CLUT.leaf2, propMat, false]], near1(.075), near1(.4), 160, { src: 'leaf', col: GATEC, low: 1 });
Scatter.def('grl', [[CLUT.grl, propMat, true]], 0, near1(.065), 70, { col: GATEC, low: 1 }); Scatter.def('grl2', [[CLUT.grl2, propMat, false]], near1(.065), near1(.36), 420, { src: 'grl', col: GATEC, low: 1 }); Scatter.def('glamp', [[CLUT.glamp, propMat, false]], 0, near1(.2), 90, { low: 1 });
['hdg', 'crt', 'ixo'].forEach((n, i) => { Scatter.def(n, [[plants(i, i ? 170 : 230, 1), propMat, true]], 0, near1(.045), 60, { low: 1 }); Scatter.def(n + '2', [[plants(i, i ? 30 : 36, 2.6), propMat, false]], near1(.045), near1(.2), 320, { src: n, low: 1 }); });
/* adverts painted straight on compound walls. All made up */
const adTex = { value: null };
function paintAds() {
  const K = PHONE ? .5 : 1, c = document.createElement('canvas'); c.width = c.height = 1024 * K; const x = c.getContext('2d'); x.scale(K, K);
  [['குயில் டீ', 'KUYIL TEA', '#c9a21c', '#8f1420', '#1c1a16'], ['வானவில் பெயிண்ட்ஸ்', 'VANAVIL PAINTS', '#1f5a9a', '#f0e6c8', '#f0c22a'], ['கணினி பயிற்சி', 'COMPUTER CLASS · 30 DAYS', '#e6e0d0', '#1a3f7c', '#a01c24'], ['மல்லி குடைகள்', 'MALLI UMBRELLAS', '#a8242a', '#f2ead4', '#f0c22a'], ['விளம்பரம் செய்யாதீர்', 'STICK NO BILLS', '#dcd6c6', '#202020', '#202020'], ['செங்கல் · மணல் · ஜல்லி', 'BRICKS · SAND · CALL SHOP', '#2f6b45', '#f0ead6', '#f0ce4a'], ['வாகனம் நிறுத்தாதீர்', 'NO PARKING IN FRONT OF GATE', '#dcd6c6', '#a01c24', '#a01c24'], ['தட்டச்சு வகுப்பு', 'TYPEWRITING · TAMIL ENGLISH', '#e3c64a', '#173a7c', '#7a1420']].forEach(([t, e, bg, a, b], i) => {
    const X = i % 2 * 512, Y = (i >> 1) * 256; x.save(); x.beginPath(); x.rect(X, Y, 512, 256); x.clip(); x.fillStyle = bg; x.fillRect(X, Y, 512, 256); if (i % 3 === 0) { x.fillStyle = a; x.fillRect(X, Y + 226, 512, 30); } if (i === 1) ['#b8322a', '#e09a1c', '#e8d23a', '#3f8a4a', '#6a3a8a'].forEach((k, q) => { x.strokeStyle = k; x.lineWidth = 9; x.beginPath(); x.arc(X + 440, Y + 250, 40 + q * 10, 3.14, 6.29); x.stroke(); });
    x.textAlign = 'center'; const f = (s, y, px, col, w = 470) => { x.fillStyle = col; x.font = `800 ${px}px "Anek Tamil","Noto Sans Tamil",sans-serif`; x.fillText(s, X + 256, y, w); }; f(t, Y + 108, 78, a); f(e, Y + 188, 54, b, i === 1 ? 340 : 470);
    for (let q = 0; q < 70; q++) { x.fillStyle = `rgba(${hash(q + i) > .5 ? '70,60,48' : '210,200,180'},${.04 + hash(q * 3 + i) * .1})`; x.fillRect(X + hash(q * 7.1 + i) * 512, Y + hash(q * 2.3 + i) * 230, 3 + hash(q) * 30, 20 + hash(q * 9) * 120); } x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 2 : 8; adTex.value = t;
}

/* film posters and notices pasted in rows on street walls. Every film, show and name is made up */
const pstTex = { value: null };
function paintPosters() {
  const K = PHONE ? .5 : 1, c = document.createElement('canvas'); c.width = 1024 * K; c.height = 768 * K; const x = c.getContext('2d'); x.scale(K, K); const F = '"Anek Tamil","Noto Sans Tamil",sans-serif';
  /* a face as a printed cut-out: neck, jaw, hair, moustache or bindi, all flat tones */
  const face = (cx, cy, s, skin, hair, coat, m) => { x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = coat; x.beginPath(); x.moveTo(-88, 150); x.quadraticCurveTo(-84, 74, -26, 62); x.lineTo(26, 62); x.quadraticCurveTo(84, 74, 88, 150); x.fill(); x.fillStyle = skin; x.fillRect(-17, 34, 34, 36); x.beginPath(); x.moveTo(-17, 60); x.lineTo(0, 92); x.lineTo(17, 60); x.fill(); x.fillStyle = 'rgba(40,10,0,.35)'; x.fillRect(-17, 40, 34, 9); x.fillStyle = skin; x.beginPath(); x.ellipse(0, 4, 34, 45, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(50,14,0,.30)'; x.beginPath(); x.ellipse(15, 6, 19, 42, 0, -1.6, 1.6); x.fill();
    x.fillStyle = hair; x.beginPath(); if (m) { x.moveTo(-37, 4); x.quadraticCurveTo(-44, -54, 4, -56); x.quadraticCurveTo(44, -52, 37, 4); x.quadraticCurveTo(32, -20, 20, -26); x.quadraticCurveTo(-10, -18, -29, -22); x.fill(); x.fillRect(-20, 19, 40, 6); x.fillRect(-26, 21, 8, 9); x.fillRect(18, 21, 8, 9); } else { x.moveTo(-34, 84); x.quadraticCurveTo(-56, -50, 0, -54); x.quadraticCurveTo(56, -50, 34, 84); x.lineTo(26, 30); x.quadraticCurveTo(36, -12, 0, -34); x.quadraticCurveTo(-36, -12, -26, 30); x.fill(); x.fillStyle = '#a3121c'; x.beginPath(); x.arc(0, -14, 3.6, 0, 7); x.fill(); x.fillRect(-9, 26, 18, 5); }
    x.fillStyle = '#140c0a'; if (m === 2) { x.fillRect(-28, -8, 24, 15); x.fillRect(4, -8, 24, 15); x.fillRect(-5, -6, 10, 4); } else for (const q of [-14, 14]) { x.fillRect(q - 9, -9, 18, 4); x.beginPath(); x.ellipse(q, 1, 7, 3.4, 0, 0, 7); x.fill(); } x.restore(); };
  const P = [
    ['புயல் வேலன்', 'PUYAL VELAN', '#c7341a', '#f3b52a', 1, 'வெள்ளி முதல்'], ['கடலோர காற்று', 'KADALORA KAATRU', '#1a5f86', '#9ad0d6', 3, '25வது நாள்'], ['சிங்கார வீதி', 'SINGARA VEEDHI', '#e0a51e', '#b3202c', 2, 'வெற்றிநடை'], ['இரவு பேருந்து', 'IRAVU PERUNDHU', '#15182e', '#4a5fa8', 1, 'விரைவில்'],
    ['இன்னிசை இரவு', 'LIGHT MUSIC NIGHT', '#6a1f6e', '#f06a9a', 0, 'அனுமதி இலவசம்'], ['கணித வகுப்பு', 'MATHS TUITION 9 - 12', '#e9e4d2', '#1c3f8c', 9, 'இன்றே சேருங்கள்'], ['மாபெரும் தள்ளுபடி', 'SAREE SALE', '#d81f4a', '#ffd63a', 9, '50% வரை'], ['நாடக விழா', 'DRAMA FESTIVAL', '#1f6b46', '#e6d27a', 4, '7 நாட்கள்']];
  P.forEach(([t, e, a, b, m, w], i) => { const X = i % 4 * 256, Y = (i >> 2) * 384; x.save(); x.beginPath(); x.rect(X, Y, 256, 384); x.clip(); x.translate(X, Y); const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, m === 9 ? a : b); g.addColorStop(.75, a); x.fillStyle = g; x.fillRect(0, 0, 256, 384);
    if (m !== 9) { x.globalAlpha = .22; x.fillStyle = '#fff2c0'; for (let q = 0; q < 14; q++) { x.beginPath(); x.moveTo(128, 150); x.arc(128, 150, 330, q * .4488, q * .4488 + .2); x.fill(); } x.globalAlpha = 1; } const dk = '#1a100e';
    if (m === 1) { face(178, 132, .8, '#b06a42', dk, '#3a1a20', 0); face(100, 142, 1.35, '#a3603a', dk, i ? '#20242e' : '#e8dcc0', i ? 2 : 1); } else if (m === 2) { face(66, 130, .86, '#a3603a', dk, '#27406f', 1); face(190, 130, .86, '#b8734a', dk, '#8a1f4a', 0); face(128, 158, 1.05, '#9a5834', dk, '#e8e0cc', 2); } else if (m === 3) { face(92, 140, 1.15, '#b8734a', dk, '#c9a21c', 0); face(176, 150, 1.1, '#a3603a', dk, '#e6e6ea', 1); } else if (m === 4 || m === 0) { x.fillStyle = b; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(28 + q * 50, 250, 26, 0, 7); x.fill(); } face(128, 128, 1.25, '#a3603a', dk, m ? '#d9a441' : '#1c1c24', m ? 1 : 0); }
    else { x.strokeStyle = b; x.lineWidth = 9; x.strokeRect(10, 10, 236, 364); x.fillStyle = b; x.beginPath(); x.arc(128, 142, 74, 0, 7); x.fill(); x.fillStyle = a; x.textAlign = 'center'; x.font = `800 92px ${F}`; x.fillText(i === 5 ? 'x²' : '50%', 128, 174, 136); }
    x.textAlign = 'center'; const T = (s, y, px, col, o) => { x.font = `800 ${px}px ${F}`; x.lineJoin = 'round'; if (o) { x.strokeStyle = o; x.lineWidth = px * .2; x.strokeText(s, 128, y, 232); } x.fillStyle = col; x.fillText(s, 128, y, 232); }; const lt = m === 9 && i === 5; T(t, 296, 50, lt ? b : '#ffe45a', lt ? 0 : '#2a0608'); T(e, 330, 26, lt ? '#a01c24' : '#fff', lt ? 0 : '#2a0608'); x.fillStyle = lt ? b : '#f4ecd8'; x.fillRect(16, 343, 224, 28); T(w, 365, 23, lt ? '#fff' : '#a01c24');
    x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 2 : 8; pstTex.value = t;
}

/* ---------- what the ground of every plot is. Worked out per block on a 1 m grid: each spot belongs to the nearest building, and that building decides ----------
   0 open soil 1 cement yard 2 paving blocks 3 garden 4 swept earth 5 car park 6 school ground 7 temple slabs 8 shop front floor 9 edge of the road 10 tiles */
const LP = 24, LW = CH + LP * 2;
/* halls that stand in their own grounds. The hall outline is mapped, the lawn round it and the path to the road are by rule: paving along the walls, then grass */
const LAWNS = [[-424, -4542, 34], [501, -4812, 26], [-1213, -3617, 26]].map(([x, z, r]) => ({ x, z, r, ring: null }));
const lawnRing = l => { if (l.ring) return l.ring; l.ring = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const e of CITY.b[ckey(l.x + i * 120, l.z + j * 120)] || []) { let u = e[3], v = e[4]; const r = [[u / 10, -v / 10]]; for (let k = 5; k < e.length; k += 2) { u += e[k]; v += e[k + 1]; r.push([u / 10, -v / 10]); } if (inRing(r.map(p => ({ x: p[0], y: p[1] })), l.x, l.z)) l.ring = r; } const n = nearRoad(l.x, l.z, 0, 20, 2); l.to = n && n.out < 90 ? [n.e.x[n.k] + n.dx * n.t, n.e.z[n.k] + n.dz * n.t] : null; return l.ring; };
const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const planOf = (b, Z, area, s) => {
  const r = hash(s * 31.7), q = hash(s * 57.1), n = Z.n || 'flats'; if (b.lk) return b.lk.stripe ? [7, 7, 24] : area > 900 ? [r < .5 ? 2 : 5, 3, 24] : [2, 3, 18];
  if (n === 'mylapore' || n === 'triplicane' || n === 'georgetown' || n === 'bazaar' || n === 'lbroad' || n === 'central') return [r < .72 ? 8 : r < .88 ? 1 : 2, q < .72 ? 1 : 4, 13];
  if (n === 'mount' || n === 'office') return area > 420 ? [r < .55 ? 5 : 2, q < .6 ? 5 : 3, 24] : [r < .6 ? 8 : r < .8 ? 2 : 1, q < .7 ? 1 : 4, 14];
  if (n === 'civic' || n === 'marina') return area > 700 ? [r < .4 ? 5 : 3, q < .35 ? 6 : 3, 24] : [r < .4 ? 1 : r < .7 ? 3 : 4, q < .5 ? 4 : 3, 16];
  return [r < .34 ? 1 : r < .56 ? 2 : r < .72 ? 10 : r < .9 ? 3 : 4, q < .22 ? 1 : q < .68 ? 3 : 4, area > 700 ? 20 : 12];
};
function* landOf(key, rows, near) {
  const [ci, cj] = key.split('_').map(Number), X0 = BX[0] + ci * CH - LP, Z0 = -(BX[1] + (cj + 1) * CH) - LP, N = LW * LW, D = new Uint16Array(N).fill(60000), O = new Uint16Array(N), RO = new Uint8Array(N).fill(255), RA = new Uint8Array(N), all = [null];
  /* mark the cells under each building */
  const add = b => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, a = 0; const R = b.ring, m = R.length; for (let i = 0; i < m; i++) { const [x, y] = R[i], q = R[(i + 1) % m]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, -y); z1 = Math.max(z1, -y); a += x * q[1] - q[0] * y; } if (x1 < X0 || x0 > X0 + LW || z1 < Z0 || z0 > Z0 + LW) return;
    const id = all.push({ b, a: Math.abs(a / 2), P: null }) - 1; let any = false; for (let j = Math.max(0, Math.floor(z0 - Z0)); j <= Math.min(LW - 1, Math.floor(z1 - Z0)); j++) { const y = -(Z0 + j + .5), xs = []; for (let i = 0; i < m; i++) { const p = R[i], q = R[(i + 1) % m]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let k = Math.max(0, Math.round(xs[i] - X0)); k < Math.min(LW, Math.round(xs[i + 1] - X0)); k++) { D[j * LW + k] = 0; O[j * LW + k] = id; any = true; } }
    if (!any) { const i = clamp(Math.floor((x0 + x1) / 2 - X0), 0, LW - 1), j = clamp(Math.floor((z0 + z1) / 2 - Z0), 0, LW - 1); D[j * LW + i] = 0; O[j * LW + i] = id; }
  };
  for (const b of rows) add(b); for (const b of near) add(b); yield;
  /* spread outwards: two sweeps */
  const S = (i, j, w) => { const d = D[j] + w; if (d < D[i]) { D[i] = d; O[i] = O[j]; } };
  for (let j = 0; j < LW; j++) for (let i = 0; i < LW; i++) { const k = j * LW + i; if (i) S(k, k - 1, 10); if (j) { S(k, k - LW, 10); if (i) S(k, k - LW - 1, 14); if (i < LW - 1) S(k, k - LW + 1, 14); } }
  yield;
  for (let j = LW - 1; j >= 0; j--) for (let i = LW - 1; i >= 0; i--) { const k = j * LW + i; if (i < LW - 1) S(k, k + 1, 10); if (j < LW - 1) { S(k, k + LW, 10); if (i < LW - 1) S(k, k + LW + 1, 14); if (i) S(k, k + LW - 1, 14); } } yield;
  /* distance from the nearest road edge in 1/10 m, and which way that road runs */
  const seen = new Set(); for (let gx = Math.floor((X0 - 30) / GC); gx <= Math.floor((X0 + LW + 30) / GC); gx++) for (let gz = Math.floor((Z0 - 30) / GC); gz <= Math.floor((Z0 + LW + 30) / GC); gz++) { const L = RG.get(gx * 4096 + gz) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1], id = e.i * 512 + k; if (e.c > 5 || elevated(e) || seen.has(id)) continue; seen.add(id);
    const ax = e.x[k] - X0, az = e.z[k] - Z0, dx = e.x[k + 1] - e.x[k], dz = e.z[k + 1] - e.z[k], l2 = dx * dx + dz * dz || 1, hw = e.w / 2, m = hw + 7.5, an = Math.round(((Math.atan2(dz, dx) / 1.5708 % 1 + 1) % 1) * 255), l = Math.sqrt(l2), j1 = Math.min(LW, Math.max(az, az + dz) + m), xa = Math.max(0, Math.floor(Math.min(ax, ax + dx) - m)), xb = Math.min(LW, Math.max(ax, ax + dx) + m);
    for (let j = Math.max(0, Math.floor(Math.min(az, az + dz) - m)); j < j1; j++) { const pz = j + .5 - az; let i0 = xa, i1 = xb; if (Math.abs(dz) > .02 * l) { const c = pz * dx / dz, h = m * l / Math.abs(dz); i0 = Math.max(i0, Math.floor(ax + c - h)); i1 = Math.min(i1, ax + c + h); }
      for (let i = i0; i < i1; i++) { const px = i + .5 - ax; let t = (px * dx + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - dx * t, v = pz - dz * t, q = (Math.sqrt(u * u + v * v) - hw) * 10, d = q < 0 ? 0 : q, w = j * LW + i; if (d < RO[w]) { RO[w] = d; RA[w] = an; } } } } } yield;
  const out = new Uint8Array(CH * CH * 4), zn = ZONES[areaZone(X0 + LW / 2, Z0 + LW / 2)], zone = Object.keys(ZONES).find(k => ZONES[k] === zn), open = zone === 'civic' || zone === 'marina' || zone === 'santhome' ? 3 : 0;
  const LN = LAWNS.filter(l => l.x > X0 - 70 && l.x < X0 + LW + 70 && l.z > Z0 - 70 && l.z < Z0 + LW + 70 && lawnRing(l).length);
  for (let j = 0; j < CH; j++) { if (j % 50 === 49) yield; for (let i = 0; i < CH; i++) {
    const k = (j + LP) * LW + i + LP, o = (j * CH + i) * 4, d = D[k], ro = RO[k], A = all[O[k]]; let c = open, an = RA[k], tv = 128;
    if (A) { if (!A.P) { const R = A.b.ring; let cx = 0, cy = 0; for (const p of R) { cx += p[0] / R.length; cy += p[1] / R.length; } const s = hash(R[0][0] * 3.7 + R[0][1]), f = A.b.fe >= 0 && A.b.fe < R.length ? A.b.fe : 0, p = R[f], q = R[(f + 1) % R.length], nr = nearRoad(cx, -cy, 0, 4, 1), z = nr && nr.out < 40 ? edgeZone(nr.e) : null, n = z ? z.n : areaZone(cx, -cy); if (A.b.lk === undefined) A.b.lk = lookOf(R, cx, -cy); A.P = planOf(A.b, { n }, A.a, s); A.an = Math.round(((Math.atan2(-(q[1] - p[1]), q[0] - p[0]) / 1.5708 % 1 + 1) % 1) * 255); A.tv = 1 + (hash(s * 91) * 254 | 0); A.dense = /mylapore|triplicane|georgetown|bazaar|lbroad|mount|central/.test(n); }
      if (d < A.P[2] * 10) { c = ro < 70 ? A.P[0] : A.P[1]; an = A.an; tv = A.tv; } else if (A.dense && d < 260) c = 4; }
    for (const l of LN) { const x = X0 + LP + i + .5, z = Z0 + LP + j + .5; if (Math.abs(x - l.x) > 90 || Math.abs(z - l.z) > 90) continue; let q = 1e9; for (let a = 0, R = l.ring; a < R.length; a++) { const b = R[(a + 1) % R.length]; q = Math.min(q, segD(x, z, R[a][0], R[a][1], b[0], b[1])); } if (q < l.r && q * 10 < d) { c = q < 2.6 || l.to && segD(x, z, l.x, l.z, l.to[0], l.to[1]) < 2.4 ? 2 : 3; tv = 90; } }
    if (ro < 9 && c !== 8) c = 9; out[o] = c; out[o + 1] = Math.min(255, d * 2); out[o + 2] = an; out[o + 3] = tv;
  } }
  return out;
}
/* the blocks near the player live side by side in one picture that wraps round every 2 km */
const LANDR = new Map();
function landPut(key, a) { const [i, j] = key.split('_').map(Number); LANDR.set(key, a); const t = new THREE.DataTexture(a, CH, CH, THREE.RGBAFormat); t.needsUpdate = true; renderer.copyTextureToTexture(t, LAND.value, null, new THREE.Vector2((i % 8 + 8) % 8 * CH, ((-(j + 1)) % 8 + 8) % 8 * CH)); t.dispose(); }
function landAt(x, z) { const a = LANDR.get(ckey(x, z)); if (!a) return 0; const u = ((x - BX[0]) % CH + CH) % CH | 0, v = ((z + BX[1]) % CH + CH) % CH | 0; return a[(v * CH + u) * 4]; }

/* walls of particular places: centre, radius, colour, kind */
const WALLS = [[-740, -2475, 95, '#fff', 'none'], [-690, -4320, 80, '#e6e0d0', 'fence'], [2190, -5400, 215, '#8f3f2d', 'wall'], [2050, -4560, 330, '#b9ab90', 'stone'], [-1290, -3520, 190, '#a5523d', 'wall'], [388, -4800, 170, '#f0ede4', 'fence'], [1063, 541, 90, '#efece2', 'wall'], [1500, -2720, 260, '#d9cfba', 'rail'], [-2849, -1762, 170, '#c9b68f', 'wall'], [820, -4840, 150, '#e6e0d0', 'fence']].map(w => [w[0], w[1], w[2], lin(w[3]), w[4]]);
const NOWIRE = { marina: 1, civic: 1, santhome: 1, office: 1, mount: 1, beachfront: 1 };
const cableMat = patch(new THREE.MeshBasicMaterial({ color: lin('#14130f'), side: THREE.DoubleSide }), { key: 'wire', basic: true, frag: 'diffuseColor.rgb*=.35+uSky*1.6;' });
const wireMat = patch(new THREE.MeshBasicMaterial({ color: lin('#1a1917') }), { key: 'wire', basic: true, frag: 'diffuseColor.rgb*=.35+uSky*1.6;' });
/* is this spot within r metres of what the mesh covers? A street belongs to one block but can reach far beyond it */
const nearBox = (m, x, z, r) => { const g = m.geometry, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); return x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r; };
const pathMat = std({}, { key: 'path', tex: ['G', 'GN', 'W'], vhead: 'attribute vec3 aK;varying vec3 vK;', vert: 'vK=aK;', fhead: 'uniform sampler2D tAd,tPst;varying vec3 vK;' + WLIB + GR, uni: { ...WUNI, tAd: adTex, tPst: pstTex }, frag: `vec2 P=vWP.xz;float b=ns(P*.6),w=ns(P*.05+3.),nk=1.1;vec3 r,nr;
  if(vK.z>16.5){nr=vec3(.5,.5,.9);float k=floor(vK.z-16.5),sd=floor(vK.y*.5);vec2 q=vec2(vK.y-sd*2.,vK.x);float tr=ns(q*vec2(3.,4.)+sd*7.3)*.65+ns(q*vec2(15.,19.)+sd)*.35,ed=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
    /* corners torn off, the wall showing; paler and stained where rain has run */
    float gone=smoothstep(.62,.66,tr+.16*smoothstep(.16,0.,ed));if(gone>.5&&ns(q*41.+sd)>.42)discard;vec2 u=vec2((mod(k,4.)+.006+q.x*.988)*.25,1.-(floor(k*.25)+1.-q.y)*.5);r=pow(texture2D(tPst,u).rgb,vec3(1.));float l=mLum(r),ag=fract(sd*.377);r=mix(r,vec3(l)*vec3(1.04,1.,.9),.18+.35*ag)*(.74+.12*ag);r=mix(r,vec3(.46,.44,.39),gone);r*=1.-.28*smoothstep(.45,.75,ns(vec2(q.x*9.+sd,q.y*1.2)));r*=1.-.18*smoothstep(.012,.0,abs(fract(q.y*2.)-.5));r=mix(r,dust(P)*.7,.4*smoothstep(.25,0.,q.y));}
  else if(vK.z>8.5){nr=vec3(.5,.5,.9);float k=floor(vK.z-8.5),wr=ns(vec2(vK.y*7.+k,vK.x*3.))*.5+ns(vec2(vK.y*23.,vK.x*13.)+k)*.5;if(wr>.79)discard;vec2 u=vec2(mod(k,2.)*.5+vK.y*.496+.002,1.-(floor(k*.5)+1.-vK.x*.99)*.25);r=pow(texture2D(tAd,u).rgb,vec3(1.));r*=(.55+.6*texture(tW,vec3(vK.y*1.1,vK.x*.6,0.)).g/.37*.8)*(.75+.3*smoothstep(0.,.3,vK.x));}
  else if(vK.z>2.5){nr=vec3(.5,.5,.9);nk=.3;float y=vK.x,u=vK.y;r=vec3(.4);
    if(vK.z<3.5){float st=step(.5,fract((u+y*.9)/1.5)),w2=smoothstep(.35,.7,ns(vec2(u*2.3,y*3.))*.7+ns(vec2(u*.4,1.))*.4);r=mix(vec3(.03),vec3(.6,.585,.54),st);r=mix(r,texture(tW,vec3(u*.35,y*.35,2.)).rgb*1.5,w2*.55);r=mix(r,dust(P)*.6,.5*smoothstep(.3,0.,y));}
    else if(vK.z<4.5){float st=step(.5,fract((u+y)/.9)),rb=.5+.5*sin(u*28.);r=y<.55?mix(vec3(.03),vec3(.62,.42,.03),st):vec3(.035,.13,.33)*(.78+.3*rb)*(1.-.5*step(.97,fract(u/2.4)));r=mix(r,dust(P)*.55,.25+.4*smoothstep(.7,0.,y));}
    else{float fw=fwidth(u),b=vK.z<5.5?step(fract(u/.14),.2):vK.z<6.5?0.:step(fract((u+y)/.2),.22)+step(fract((u-y)/.2),.22),t=abs(y-.06);float rl=vK.z<5.5?step(.93,y)*step(y,1.)+step(t,.03):vK.z<6.5?step(.93,y)*step(y,1.)+step(abs(y-.62),.03)+step(abs(y-.3),.03):step(.94,y)+step(y,.05);rl+=step(fract(u/(vK.z>6.5?2.4:2.)),vK.z>6.5?.07:.035);
      float a=min(1.,b+rl);if(fw>.05&&b<.5&&rl<.5)a=step(h1(gl_FragCoord.xy),smoothstep(.05,.14,fw)*(vK.z<5.5?.24:vK.z<6.5?0.:.42));if(a<.5)discard;
      r=vK.z<5.5?vec3(.018,.018,.02):vK.z<6.5?vec3(.36,.37,.38):vec3(.62,.61,.57);if(vK.z>5.5&&vK.z<6.5)pR=.35;}}
  else if(vK.z>1.5){float g=smoothstep(.4,.62,b*.5+ns(P*.17)*.55);r=mix(dust(P)*.8,gc(6.,P*.3)*vec3(.42,.52,.4),g);nr=mix(gn(3.,P*.27),gn(6.,P*.3),g);}
  else if(vK.z<.5){float k=smoothstep(.42,.58,w);r=mix(gc(4.,P*.42)*vec3(1.45,1.5,1.62),gc(5.,P*.3)*2.8,k);nr=mix(gn(4.,P*.42),gn(5.,P*.3),k);r=mix(r,dust(P)*.85,smoothstep(.45,.85,b*.6+ns(P*.19)*.55)*.7);r*=.82;if(vK.z<-.5){float kd=floor(.5-vK.z),da=.3;vec2 q=vec2(vK.y,vK.x);
      if(kd<1.5){vec2 f=fract(q/vec2(.6,.6)),i=floor(q/.6);float j=step(.03,f.x)*step(.03,f.y);r=vec3(.3,.285,.26)*(.8+.35*h1(i))*mix(.55,1.,j);}
      else if(kd<2.5){vec2 i=floor(q/.3);r=mod(i.x+i.y,2.)<.5?vec3(.3,.085,.05):vec3(.46,.4,.31);r*=.8+.3*h1(i);}
      else if(kd<3.5){float n=floor(q.x/.62),h=h1(vec2(n,3.)),f=fract(q.x/.62),j=smoothstep(0.,.05,f)*(1.-smoothstep(.95,1.,f));r=cg(vec2(q.x*.7+h*7.,q.y*.7))*mix(1.9,2.8,h);nr=gn(5.,q*.7);r*=.22+.78*j;r*=1.-.75*step(abs(f-.5),.09)*step(abs(q.y-.13),.022);r*=mix(1.,.62,smoothstep(.45,.75,b));r*=1.-.45*step(h,.12);da=.35;}
      else if(kd<4.5){float e=max(abs(q.x),abs(q.y));vec2 bq=vec2(abs(q.x)>abs(q.y)?q.y:q.x,0.);r=e>.44?vec3(.3,.12,.075)*(.7+.5*h1(floor(vec2(bq.x/.22,1.))+floor(P)))*mix(.5,1.,step(.06,fract(bq.x/.22))):gc(3.,P*.6)*vec3(.42,.42,.46)*(.7+.5*ns(P*9.));nr=gn(3.,P*.6);da=.25;}
      else if(kd<5.5){float d=length(q),e=max(abs(q.x),abs(q.y));r=cg(P*.6)*2.5*(e>.42?.6:1.);if(d<.31){vec2 g=abs(fract(mat2(.707,-.707,.707,.707)*q/.075)-.5);r=vec3(.075,.068,.062)*(.6+.8*step(.32,max(g.x,g.y)));r=mix(r,vec3(.13,.075,.045),.5*ns(P*8.));}r*=1.-.65*smoothstep(.02,.0,abs(d-.32));da=.2;}
      else if(kd<6.5){float R0=length(q)/.62,a=atan(q.y,q.x),l=abs(R0-(.62+.26*cos(8.*a)));l=min(l,abs(R0-(.36+.13*cos(4.*a))));l=min(l,abs(R0-(.36-.13*cos(4.*a))));l=min(l,abs(R0-.95));vec2 dt=q/.62;float dd=min(abs(length(vec2(R0*cos(mod(a+.3927,.7854)-.3927)-.76,R0*sin(mod(a+.3927,.7854)-.3927)))),R0);if(l>.028&&dd>.05||ns(P*17.)*.6+ns(P*3.)*.4>.66)discard;r=vec3(.7,.69,.66);da=0.;}
      else if(kd<7.5){float st=step(.5,fract(q.x/1.1+floor(q.y/.95)*.5)),wr=smoothstep(.3,.62,ns(P*3.)*.5+ns(P*9.)*.5);r=mix(gc(1.,P*.3)*vec3(.7,.7,.76),mix(vec3(.55,.53,.48),vec3(.55,.37,.04),st),wr*step(abs(q.y-.95),.8)*.9);nr=gn(1.,P*.3);da=.15;}
      else{r=cg(q*.31)*2.65;nr=gn(5.,q*.31);float j=smoothstep(.49,.4965,abs(fract(q.x/1.85)-.5));r*=(1.-.55*j)*(.75+.4*w);r*=mix(1.,.6,smoothstep(.55,.8,ns(P*.8)*.6+b*.4));da=.4;}
      r=mix(r,dust(P)*.75,da*smoothstep(.4,.8,b*.6+w*.5));}}
  else{nr=vec3(.5,.5,.9);vec3 cc=texture(tW,vec3(vK.y*.35,vK.x*.35+vWP.y*.35,2.)).rgb*1.35;float bl=step(.9,mod(vK.y,1.8)),wr=smoothstep(.32,.6,ns(vec2(vK.y*4.,vWP.y*9.+vK.x*6.))*.6+w*.55);vec3 pc=mix(vec3(.035,.034,.033),w>.5?vec3(.55,.38,.05):vec3(.5,.48,.44),bl);if(vK.z>1.1){wr=max(wr,.8-.35*smoothstep(.45,.8,ns(vec2(vK.y*3.,vK.x*5.))*.6+b*.5));pc=mix(vec3(.028),vK.z>1.35?vec3(.6,.42,.05):vec3(.6,.585,.54),step(.5,fract(vK.y/1.6)));}{float rb=smoothstep(.5,.68,ns(vec2(vK.y*2.1,vWP.y*26.))*.5+ns(vK.yy*.9)*.5);wr*=.55+.45*smoothstep(.25,.5,ns(vec2(vK.y*11.,vWP.y*21.))*.6+ns(vec2(vK.y*1.3,2.))*.4);r=mix(cc,pc,wr*.95);r*=1.-.45*rb*step(vK.z,1.1);}r=mix(r,dust(P)*.7,.45*smoothstep(.08,0.,vWP.y)+.15);}
  diffuseColor.rgb=r;if(vK.z<4.5||vK.z>6.5||vK.z<5.5)pR=vK.z<-2.5&&vK.z>-3.5?.62:.88;if(vK.z<.5){float gA=gc(0.,P*1.1).g/.36;r=mix(vec3(mLum(r))*vec3(1.04,1.,.94),r,.7);diffuseColor.rgb=r*mix(1.,gA,.4*uMQ*smoothstep(24.,4.,length(vWP-cameraPosition)))*(1.12+.46*ns(P*.13+31.));}` + WETG, last: 'gG*=smoothstep(.8,.95,normalize(vWN).y);' + WETLAST, norm: 'if(vK.z<.5||vK.z>1.5&&vK.z<2.5){' + GNORM + '}' });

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
/* long lists get a 10 m grid, brought up to date as they grow and made anew if anything was taken out */
const CGRID = new WeakMap(), gridOf = C => {
  let g = CGRID.get(C); if (!g || C.length < g.n || g.n && C[g.n - 1] !== g.last) CGRID.set(C, g = { n: 0, m: new Map(), big: [], last: null });
  for (; g.n < C.length; g.n++) { const b = g.last = C[g.n], a0 = Math.floor(b.x0 / 10), a1 = Math.floor(b.x1 / 10), c0 = Math.floor(b.z0 / 10), c1 = Math.floor(b.z1 / 10); if (!((a1 - a0 + 1) * (c1 - c0 + 1) < 60)) { g.big.push(b); continue; } for (let a = a0; a <= a1; a++) for (let c = c0; c <= c1; c++) { const k = a * 8192 + c, L = g.m.get(k); L ? L.push(b) : g.m.set(k, [b]); } }
  return g;
};
const inCols = (C, x, z) => { if (C.length < 24) return inList(C, x, z); const g = gridOf(C), L = g.m.get(Math.floor(x / 10) * 8192 + Math.floor(z / 10)); return !!L && inList(L, x, z) || g.big.length > 0 && inList(g.big, x, z); };
const inList = (C, x, z) => { for (const b of C) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const q = b.p, n = q.length; let ins = false; for (let a = 0, c = n - 2; a < n; c = a, a += 2) if ((q[a + 1] > z) !== (q[c + 1] > z) && x < (q[c] - q[a]) * (z - q[a + 1]) / (q[c + 1] - q[a + 1]) + q[a]) ins = !ins; if (ins) return true; } return false; };
const WST = 2.5, KERB = .16;
/* raised footpath, drain slab or speed breaker under a point, or 0 */
const KLOW = .05, HUMP = .065;
const humpOf = e => e.hp !== undefined ? e.hp : e.hp = (e.c === 3 || e.c === 2 && !main(e)) && !e.ow && !e.br && !elevated(e) && e.len > 95 && edgeZone(e).wall > .5 && hash(e.i * 4.7) < .4 ? e.len * (.4 + .2 * hash(e.i * 2.9)) : 0;
function groundH(x, z) {
  const r = nearRoad(x, z, 0, 4, 0); if (!r) return 0; const e = r.e; if (r.out < .02) { const h = humpOf(e); return h && Math.abs(r.s - h) < .95 ? HUMP * Math.cos((r.s - h) / .95 * 1.5708) : 0; } if (r.out > 4.2 || !e.wk) return 0;
  const px = e.x[r.k] + r.dx * r.t, pz = e.z[r.k] + r.dz * r.t, side = (x - px) * -r.dz + (z - pz) * r.dx > 0 ? 1 : 2, i = Math.min(e.wk.length - 1, Math.floor(r.s / WST)), wd = e.wd ? e.wd[side - 1][i] : 0; return e.wk[i] & side && r.out < (wd || 2) ? (e.c <= 2 ? KERB : KLOW) * smooth(0, .12, r.out) : 0;
}
/* keep the view of a landmark open */
const OPEN = new Set(['Chennai Central', 'Ripon Building', 'Victoria Public Hall', 'Senate House', 'San Thome Basilica', 'Egmore Station', 'Vivekananda House', 'Schmidt Memorial', 'Victory War Memorial', 'Chennai Lighthouse', 'Madras High Court', 'Valluvar Kottam', 'Higginbothams Building', 'LIC Building', 'Chepauk Palace', 'Marina Memorials', 'Spencer Plaza', 'Government Museum']);
const VIEW = [[152, 519, 15], [138, 514, 13], [2322, -5411, 9], [508, -4758, 5]];
/* open strips so a landmark set back from its road can be seen from it: from, to, half width */
const SIGHT = [[-426, -4541, -434, -4632, 30], [-426, -4541, -428, -4420, 24]], inSight = (x, z) => SIGHT.some(v => segD(x, z, v[0], v[1], v[2], v[3]) < v[4]);
const openView = (x, z, r) => inSight(x, z) || VIEW.some(v => Math.hypot(v[0] - x, v[1] - z) < v[2]) || LM.some(l => r < (OPEN.has(l.n) ? .96 : .7) && Math.hypot(l.x - x, l.z - z) < Math.min(95, l.r + 5));
const under = (x, z) => decksAt(x, z).some(d => d.d < d.hw + 1.2 + (d.bw ? d.h * SK : 0));
const Mesher = () => ({ p: [], n: [], c: [], f: [], s: [], ix: [], k: 0 });
/* outlines of the buildings just over the edge of a block */
function nearRows(key) { const [ci, cj] = key.split('_').map(Number), X0 = BX[0] + ci * CH - 45, Y0 = BX[1] + cj * CH - 45, S = CH + 90, out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) for (const r of CITY.b[(ci + i) + '_' + (cj + j)] || []) { let x = r[3], y = r[4]; if (x / 10 < X0 || x / 10 > X0 + S || y / 10 < Y0 || y / 10 > Y0 + S) continue; const ring = [[x / 10, y / 10]]; for (let q = 5; q < r.length; q += 2) { x += r[q]; y += r[q + 1]; ring.push([x / 10, y / 10]); } out.push({ ring, fe: r[2] }); } return out; }
/* room each thing takes, so nothing is put on top of another; and the box that is hit when you ride into it */
const FOOT = { pbike: .55, pscoot: .55, pmoped: .55, pcar: 1.9, pauto: 1.3, cart: 1.4, kiosk: 1.2, tea: 1.5, sacks: 1, crates: 1.3, pots: .7, pot: .22, tulsi: .4, bin: 1, heap: .75, ebox: .6, shelter: 2.4, flower: .9, coconuts: .8, build: 1.4, chairs: .7, plate: .6, dog: .5, dogl: .5, cow: 1.2, cowl: 1.2, pole: .4, trans: 1.5, lamp: .3, neem: .5, rain: .5, gul: .5, tall: .5, banyan: .7, coco: .4, palm: .4, signal: .4, bush: .35, bush2: .35 };
const SIZE = { tea: [2.2, 1.3], sacks: [2, .6], crates: [2.6, .6], pots: [1.2, .5], flower: [1.5, .8], coconuts: [1.4, .9], chairs: [1.2, .5], heap: [1, .9], dog: [.25, .8], dogl: [.4, .8], build: [2.4, 1.3] };
function* buildChunk(key) {
  const G = new THREE.Group(), M = Mesher(), S = { p: [], u: [], n: [], ix: [], k: 0 }, K = { p: [], n: [], a: [], ix: [], k: 0 }, WR = [], TB = [], items = {}, cols = [...(SOLID[key] || [])], o = {}, o2 = {};
  const OG = new Map(), occ = { push(x, z, r) { const k = Math.floor(x / 5) * 8192 + Math.floor(z / 5), a = OG.get(k); a ? a.push(x, z, r) : OG.set(k, [x, z, r]); } }, put = (t, x, y, z, yaw = 0, w = 1, h = w, c = 0) => { (items[t = t === 'cassia' ? 'gul' : t] = items[t] || []).push(x, y, z, yaw, w, h, c); if (FOOT[t]) occ.push(x, z, FOOT[t]); };
  const free = (x, z, r) => { const cx = Math.floor(x / 5), cz = Math.floor(z / 5); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = OG.get((cx + a) * 8192 + cz + b); if (L) for (let i = 0; i < L.length; i += 3) { const dx = L[i] - x, dz = L[i + 1] - z, q = L[i + 2] + r; if (dx * dx + dz * dz < q * q) return false; } } return true; };
  if (!adTex.value) paintAds(), paintPosters();
  let thin = false; M.iy = []; K.iy = [];
  const quad = (P, N, c, F, s4) => { const k = M.k; for (let i = 0; i < 4; i++) { const p = P[i], f = F[i]; M.p.push(p[0], p[1], p[2]); M.n.push(N[0], N[1], N[2]); M.c.push(c.r, c.g, c.b); M.f.push(f[0], f[1], f[2], f[3]); M.s.push(s4[0], s4[1], s4[2], s4[3]); } (thin ? M.iy : M.ix).push(k, k + 1, k + 2, k, k + 2, k + 3); M.k += 4; };
  const BF0 = [[0, 0, -2, 0], [0, 0, -2, 0], [0, 0, -2, 0], [0, 0, -2, 0]], BFN = BF0.map(() => [0, 0, -2, 100]), B0 = [0, 0, 0, 0], FR = []; let BF = BF0;
  /* a box on a wall: along a0..a1, up y0..y1, out d0..d1 */
  const wbox = (W, a0, a1, y0, y1, d0, d1, c, f = 31) => {
    const V = (a, y, d) => [W.mx + W.ux * a + W.nx * d, y, W.mz + W.uz * a + W.nz * d], N = [W.nx, 0, W.nz], U1 = [W.ux, 0, W.uz], U0 = [-W.ux, 0, -W.uz], D = [a1 - a0, y1 - y0, d1 - d0].sort((p, q) => p - q); thin = D[0] < .37 && D[1] < .63;
    if (f & 1) quad([V(a0, y0, d1), V(a1, y0, d1), V(a1, y1, d1), V(a0, y1, d1)], N, c, BF, B0); if (f & 2) quad([V(a0, y1, d1), V(a1, y1, d1), V(a1, y1, d0), V(a0, y1, d0)], [0, 1, 0], c, BF, B0); if (f & 4) quad([V(a0, y0, d0), V(a1, y0, d0), V(a1, y0, d1), V(a0, y0, d1)], [0, -1, 0], c, BF, B0);
    if (f & 8) quad([V(a1, y0, d1), V(a1, y0, d0), V(a1, y1, d0), V(a1, y1, d1)], U1, c, BF, B0); if (f & 16) quad([V(a0, y0, d0), V(a0, y0, d1), V(a0, y1, d1), V(a0, y1, d0)], U0, c, BF, B0); if (f & 32) quad([V(a1, y0, d0), V(a0, y0, d0), V(a0, y1, d0), V(a1, y1, d0)], [-W.nx, 0, -W.nz], c, BF, B0); thin = false;
  };
  const board = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d], u0 = (q % 2) / 2, v1 = 1 - (q >> 1) / 24; [V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)].forEach(p => S.p.push(...p)); S.u.push(u0 + .002, v1 - 1 / 24 + .001, u0 + .498, v1 - 1 / 24 + .001, u0 + .498, v1 - .001, u0 + .002, v1 - .001); for (let i = 0; i < 4; i++) S.n.push(W.nx, 0, W.nz); S.ix.push(S.k, S.k + 1, S.k + 2, S.k, S.k + 2, S.k + 3); S.k += 4; };
  /* a hoarding, and an upright sign that sticks out over the street */
  const face = (P, N, U) => { for (const p of P) { S.p.push(...p); S.n.push(...N); } S.u.push(...U); S.ix.push(S.k, S.k + 1, S.k + 2, S.k, S.k + 2, S.k + 3); S.k += 4; };
  const hoard = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d], u0 = (q & 1) / 2 + .002, v1 = 1 / 3 - (q >> 1) / 12 - .001; face([V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)], [W.nx, 0, W.nz], [u0, v1 - 1 / 12 + .002, u0 + .496, v1 - 1 / 12 + .002, u0 + .496, v1, u0, v1]); };
  /* a small sign flat on the wall, or on an arm so it is read along the street */
  const small = q => { const u = (q & 3) / 4 + .002, v = 1 / 6 - (q >> 2) / 24 - .001; return [u, v - 1 / 24 + .002, u + .246, v - 1 / 24 + .002, u + .246, v, u, v]; };
  const tin = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d]; wbox(W, a - w / 2, a + w / 2, y, y + h, d - .06, d - .005, TRIM[2]); face([V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)], [W.nx, 0, W.nz], small(q)); };
  const arm = (W, a, y, w, h, q) => { const V = (o, d, yy) => [W.mx + W.ux * (a + o) + W.nx * d, yy, W.mz + W.uz * (a + o) + W.nz * d], e = .5 + w; wbox(W, a - .05, a + .05, y, y + h, .5, e, TRIM[2]); wbox(W, a - .015, a + .015, y + h * .7, y + h * .7 + .03, 0, .5, TRIM[2]); face([V(-.056, .5, y), V(-.056, e, y), V(-.056, e, y + h), V(-.056, .5, y + h)], [-W.ux, 0, -W.uz], small(q)); face([V(.056, e, y), V(.056, .5, y), V(.056, .5, y + h), V(.056, e, y + h)], [W.ux, 0, W.uz], small(q)); };
  const blade = (W, a, y, h, w, q) => { const V = (d, yy) => [W.mx + W.ux * a + W.nx * d, yy, W.mz + W.uz * a + W.nz * d], u0 = (q % 2) / 2 + .002, v1 = 1 - (q >> 1) / 24 - .001, A = [V(.25, y), V(.25 + w, y), V(.25 + w, y + h), V(.25, y + h)], uv = [u0, v1, u0, v1 - 1 / 24 + .002, u0 + .496, v1 - 1 / 24 + .002, u0 + .496, v1]; face(A, [-W.ux, 0, -W.uz], uv); face([A[1], A[0], A[3], A[2]], [W.ux, 0, W.uz], [u0, v1, u0, v1 - 1 / 24 + .002, u0 + .496, v1 - 1 / 24 + .002, u0 + .496, v1]); wbox(W, a - .04, a + .04, y - .05, y, 0, .25 + w, TRIM[2]); wbox(W, a - .04, a + .04, y + h, y + h + .05, 0, .25 + w, TRIM[2]); };
  const kq = (P, N, A) => { const k = K.k; for (let i = 0; i < 4; i++) { K.p.push(...P[i]); K.n.push(...N); K.a.push(...A[i]); } (Math.abs(P[0][0] - P[2][0]) + Math.abs(P[0][2] - P[2][2]) < 6.5 ? K.iy : K.ix).push(k, k + 1, k + 2, k, k + 2, k + 3); K.k += 4; };
  /* boxes and sheets that run along a street: P is a list of [x, z, distance along], cross-section [offset, height] pairs */
  const along2 = (a, b, off, ya, yb, k, both, nd) => { const V = (t, y) => [t[0] + t[2] * off, y, t[1] + t[3] * off], N = [a[2] * nd, 0, a[3] * nd], hh = k > 4.5 ? 1 : yb - ya, A = [[0, a[4], k], [0, b[4], k], [hh, b[4], k], [hh, a[4], k]], p = [V(a, ya), V(b, ya), V(b, yb), V(a, yb)], f = nd > 0; if (f || both) kq([p[1], p[0], p[3], p[2]], f ? N : N.map(v => -v), [A[1], A[0], A[3], A[2]]); if (!f || both) kq(p, f ? N.map(v => -v) : N, A); };
  const top2 = (a, b, o0, o1, y, k) => { const V = (t, d) => [t[0] + t[2] * d, y, t[1] + t[3] * d]; kq([V(b, o0), V(a, o0), V(a, o1), V(b, o1)], [0, 1, 0], [[0, b[4], k], [0, a[4], k], [.15, a[4], k], [.15, b[4], k]]); };
  /* a flat piece facing up whichever way round its corners are given: [x, y, z] x4 with [across, along] in metres */
  const up4 = (P, U, k) => { const [a, b, c] = P, f = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0, A = U.map(u => [u[0], u[1], k]); kq(f ? P : [P[1], P[0], P[3], P[2]], [0, 1, 0], f ? A : [A[1], A[0], A[3], A[2]]); };
  const patchAt = (x, y, z, dx, dz, w, l, k) => { const V = (a, b) => [x + dx * a - dz * b, y, z + dz * a + dx * b]; up4([V(-l, -w), V(l, -w), V(l, w), V(-l, w)], [[-w, -l], [-w, l], [w, l], [w, -l]], k); };
  /* an advert painted on a wall face */
  const advert = (W, a, w, y, h, d, q) => { const V = (b, yy) => [W.mx + W.ux * b + W.nx * d, yy, W.mz + W.uz * b + W.nz * d], k = 9 + q; kq([V(a - w / 2, y), V(a + w / 2, y), V(a + w / 2, y + h), V(a - w / 2, y + h)], [W.nx, 0, W.nz], [[0, 0, k], [0, 1, k], [1, 1, k], [1, 0, k]]); };
  /* a run of posters from a0 to a1, the same one many times over, not quite straight */
  const posters = (W, a0, a1, y, d, r, H = 1.7) => { const h = Math.min(1.26, H - y - .1), w = h / 1.5, n = Math.floor((a1 - a0) / (w + .03)); if (n < 1 || h < .7) return; const k = hash(r * 31.7) * 8 | 0, k2 = hash(r * 17.3) < .4 ? hash(r * 5.9) * 8 | 0 : k, s0 = a0 + (a1 - a0 - n * (w + .03)) / 2; for (let q = 0; q < n; q++) { const v = hash(r * 77 + q * 3.7); if (v < .06) continue; const a = s0 + q * (w + .03), e = d + .001 + q % 2 * .002, t = (v - .5) * .035, yy = y + (hash(v * 91) - .5) * .05, V = (b, u) => [W.mx + W.ux * b + W.nx * e, u, W.mz + W.uz * b + W.nz * e], z = 17 + (q % 2 ? k2 : k), c = (v * 97 | 0) * 2; kq([V(a, yy), V(a + w, yy + t), V(a + w - t, yy + h + t), V(a - t, yy + h)], [W.nx, 0, W.nz], [[0, c, z], [0, c + 1, z], [1, c + 1, z], [1, c, z]]); } };
  /* one bay of compound wall: foot, wall, coping, a capped pillar at its start, and on a low wall an iron grille. Returns what has to fall with it */
  const wbay = (W, b0, b1, d, Y) => {
    const h = Y.st === 1 ? Y.wh * .58 : Y.wh, V = (a, e) => [W.mx + W.ux * a + W.nx * e, W.mz + W.uz * a + W.nz * e], L = []; wbox(W, b0, b1, 0, h, d - .17, d - .03, Y.wc, 33); wbox(W, b0, b1, 0, .3, d - .2, d + .012, Y.fc || Y.tc, 3); wbox(W, b0, b1, h, h + .07, d - .24, d + .04, Y.tc, 35);
    wbox(W, b0 - .16, b0 + .16, 0, Y.wh + .16, d - .27, d + .07, Y.wc, 57); wbox(W, b0 - .23, b0 + .23, Y.wh + .16, Y.wh + .24, d - .34, d + .14, Y.tc, 59); wbox(W, b0 - .15, b0 + .15, Y.wh + .24, Y.wh + .31, d - .26, d + .06, Y.tc, 59);
    if (Y.st === 1 && b1 - b0 > 1) { const p = V((b0 + b1) / 2 + .08, d - .1); put('grl', p[0], h + .06, p[1], Math.atan2(-W.uz, W.ux), (b1 - b0 - .3) / 3.4, (Y.wh + .1 - h) / .62, Y.gc); L.push([items.grl, items.grl.length - 7]); }
    else if (Y.st === 2 && b1 - b0 > 1.5) { const n = Math.round((b1 - b0) / 1.3); for (let q = 0; q < n; q++) { const s = (b1 - b0 - .4) / n, a = b0 + .26 + q * s; wbox(W, a, a + s - .1, .42, h - .13, d - .03, d + .002, Y.tc, 3); wbox(W, a + .07, a + s - .17, .49, h - .2, d, d + .012, Y.wc, 1); } }
    return L;
  };
  /* a planted strip on the ground in front of a wall, from d0 out to d1 */
  const bed = (W, a0, a1, d0, d1, r) => { const V = (a, e) => [W.mx + W.ux * a + W.nx * e, .016, W.mz + W.uz * a + W.nz * e], L = a1 - a0, n = Math.max(1, Math.round(L / 2)); if (L < .8) return; up4([V(a0, d0), V(a1, d0), V(a1, d1), V(a0, d1)], [[0, a0], [0, a1], [1, a1], [1, a0]], 2); const y = Math.atan2(-W.uz, W.ux); for (let q = 0; q < n; q++) { const v = hash(r * 71 + q * 3.1); if (v < .14) continue; const p = V(lerp(a0, a1, (q + .5) / n), (d0 + d1) / 2 - .06); if (free(p[0], p[2], .1) && !onRoad(p[0], p[2], null, .3)) put(['hdg', 'crt', 'ixo'][hash(r * 13 + (v < .3)) * 3 | 0], p[0], .01, p[2], y + (v < .5 ? 3.1416 : 0), Math.min(1.12, L / n / 1.8), .8 + v * .5); } };
  /* a stretch of compound wall from a0 to a1 with its outer face at d. Y: its look, ad: an advert painted on it */
  const cwall = (W, a0, a1, d, Y, ad) => {
    for (let n = Math.max(1, Math.ceil((a1 - a0) / 3.6)), q = 0; q < n; q++) {
      const b0 = lerp(a0, a1, q / n), b1 = lerp(a0, a1, (q + 1) / n), v0 = M.k, k0 = K.k, V = (a, e) => [W.mx + W.ux * a + W.nx * e, W.mz + W.uz * a + W.nz * e], p = V((b0 + b1) / 2, d - .1); if ([b0, (b0 + b1) / 2, b1].some(a => { const t = V(a, d - .1); return inCols(cols, t[0], t[1]) || onRoad(t[0], t[1], null, .12); })) continue;
      const L = wbay(W, b0, b1, d, Y); for (let a = b0; a <= b1; a += 1) { const t = V(a, d); CW.add(Math.floor(t[0] / 2) * 16384 + Math.floor(t[1] / 2)); }
      if (Y.st !== 1 && ad >= 0 && b1 - b0 > 2.2 && (q + (ad * 7 | 0)) % 3 === 1) { const u = Math.min(b1 - b0 - .4, (Y.wh - .42) * 2.1); advert(W, (b0 + b1) / 2 + .08, u, .37, Math.min(u * .5, Y.wh - .42), d + .016, ad * 97 % 8 | 0); } else if (Y.st === 0 && ad >= 0 && Y.pst) posters(W, b0 + .22, b1 - .22, .34, d + .004, ad + q, Y.wh);
      soft(cols, p[0], p[1], b1 - b0, .3, Math.atan2(-W.uz, W.ux), { k: 'wall', G, v0, v1: M.k, k0, k1: K.k, L });
    }
  };
  /* two capped posts and two real leaves standing part open. room: how far a leaf can swing in */
  const gate = (W, a, gw, d, Y, room, r) => { const V = (b, e) => [W.mx + W.ux * b + W.nx * e, W.mz + W.uz * b + W.nz * e]; if ([-.4, .4, 1.2, 2, 2.8].some(e => { const t = V(a, d + e); return ckey(t[0], t[1]) === key ? inCols(HOUSES, t[0], t[1]) : blockedAt(t[0], t[1]); })) { cwall(W, a - gw / 2 - .37, a + gw / 2 + .37, d, Y, -1); return; } { const p = V(a, d); (doors.gates = doors.gates || []).push([p[0], p[1], W.nx, W.nz, gw / 2]); } for (const s of [-1, 1]) { const b = a + s * (gw / 2 + .17), v0 = M.k, h = Y.wh + .4, c = V(b, d - .1), L = []; wbox(W, b - .2, b + .2, 0, h, d - .31, d + .09, Y.wc, 57); wbox(W, b - .22, b + .22, 0, .34, d - .33, d + .11, Y.tc, 59); wbox(W, b - .28, b + .28, h, h + .09, d - .39, d + .17, Y.tc, 59); wbox(W, b - .18, b + .18, h + .09, h + .17, d - .29, d + .07, Y.tc, 59); if (Y.lamp) { put('glamp', c[0], h + .16, c[1], 0); L.push([items.glamp, items.glamp.length - 7]); } soft(cols, c[0], c[1], .42, .42, Math.atan2(-W.uz, W.ux), { k: 'wall', G, v0, v1: M.k, k0: 0, k1: 0, L });
      const e = V(a + s * (gw / 2 - .02), d - .12), k = (gw / 2 - .07) / LEAFW, t = Math.min(Math.asin(clamp((room - .3) / (LEAFW * k), .15, 1)), hash(r * 7 + s) < .6 ? 1.3 : .72), dx = -s * W.ux * Math.cos(t) - W.nx * Math.sin(t), dz = -s * W.uz * Math.cos(t) - W.nz * Math.sin(t), y = Math.atan2(-dz, dx); put('leaf', e[0], .03, e[1], y, k, (Y.wh + .1) / 1.6, Y.gc); const it = items.leaf; soft(cols, e[0] + dx * LEAFW * k / 2, e[1] + dz * LEAFW * k / 2, LEAFW * k, .1, y, { k: 'bike', it, i: it.length - 7 }); } for (const [e, k] of [[0, .62], [1.3, .5], [2.5, .45]]) { const p = V(a, d + e); occ.push(p[0], p[1], gw * k); } };
  /* light things that can be knocked over */
  const lay = (t, x, y, z, yw, k = 'cart', s = 1, c = 0) => { put(t, x, y, z, yw, s, s, c); const f = SIZE[t]; if (f) { const it = items[t], b = soft(cols, x, z, f[0] * s, f[1] * s, yw, { k, it, i: it.length - 7 }); if (t === 'dog' || t === 'dogl') { const i = it.length - 7; b.soft.i = 0; b.soft.it = { get 0() { return it[i]; }, set 0(v) { it[i] = v; }, get 2() { return it[i + 2]; }, set 2(v) { it[i + 2] = v; }, get 3() { return it[i + 3]; }, set 3(v) { it[i + 3] = v; }, 5: -1 }; b.soft.k = 'bike'; } } };
  /* a pot and its plant: they go over together when hit */
  const mate = items.mate = new Map(), potted = (x, y, z, r) => { put('pot', x, y, z, r * 9, .8 + r * .5); const p = items.pot, i = p.length - 7, t = r < .5 ? 'bush' : 'bush2'; put(t, x, y + .24, z, r * 40, .17 + r * .1, .2 + r * .16); const b = items[t], j = b.length - 7; mate.set('pot' + i, [t, j]); soft(cols, x, z, .4, .4, 0, { k: 'bike', i: 0, it: { get 0() { return p[i]; }, set 0(v) { b[j] += v - p[i]; p[i] = v; }, get 2() { return p[i + 2]; }, set 2(v) { b[j + 2] += v - p[i + 2]; p[i + 2] = v; }, get 3() { return p[i + 3]; }, set 3(v) { p[i + 3] = v; }, get 5() { return p[i + 5]; }, set 5(v) { p[i + 5] = v; b[j + 1] = p[i + 1] + .02; b[j + 5] *= .5; } } }); };
  /* doorways and their steps, by the picture number of each ground floor bay. doors: spots kept free; lows: steps you can not ride through */
  const doors = [], lows = [], stilt = new Set(), HOUSES = [];
  const entries = (W, i, s, cells) => {
    let run = null; const P = (a, d) => [W.mx + W.ux * a + W.nx * d, W.mz + W.uz * a + W.nz * d], strip = (a0, a1, d) => lows.push(solidRing([P(a0, -.05), P(a1, -.05), P(a1, d), P(a0, d)].map(p => [p[0], -p[1]])));
    cells.forEach((c, q) => { const w = c[1] - c[0], g = c[2]; if (w < 1.7) return; const x = e => c[0] + e * w, r = hash(s * 517 + q * 3.3 + i * 17.7), D = []; let st = null;
      if (g === 22) { st = [x(.125) - .2, x(.4) + .2, .62]; D.push([x(.262), .6]); } else if (g === 37) { st = [x(.36) - .17, x(.64) + .17, .38]; D.push([x(.5), .62]); } else if (g === 28) { st = [c[0], c[1], .4]; D.push([x(.5), .6]); } else if (g === 35) { st = [c[0], c[1], .4]; D.push([x(.25), .5], [x(.75), .5]); } else if (g === 16) { st = [c[0], c[1], .3]; D.push([x(.62), .65]); } else if (g === 33 || g === 32) st = [c[0], c[1], .5]; else if (g > 9 && g < 21) { st = [c[0], c[1], .16]; if (g < 18) D.push([g === 17 ? c[1] - .5 : r * 3 % 1 < .5 ? x(.8) : x(.19), .55]); } else if (g === 21 || g === 34) D.push([x(.5), .95]);
      if (st) { const over = d => [st[0], (st[0] + st[1]) / 2, st[1]].some(a => { const p = P(a, d); return onRoad(p[0], p[1], null, .06); }); if (st[2] > .2 && over(st[2])) { c[6] = .4; st[2] *= .4; } if (run && run[2] === st[2] && Math.abs(run[1] - st[0]) < .02) run[1] = st[1]; else { if (run) strip(...run); run = st; } }
      for (const [a, k] of D) for (const [d, m] of [[.5, 1], [1.3, .95], [2.1, .85]]) { const p = P(a, d); occ.push(p[0], p[1], k * m); doors.push([p[0], p[1], k * m * .8]); }
    }); if (run) strip(...run);
  };
  const inLow = (x, z) => inCols(lows, x, z), bikeFits = (x, z, yw) => { const s = Math.sin(yw) * .85, c = Math.cos(yw) * .85; return !inCols(HOUSES, x, z) && !blockedAt(x + s, z + c) && !blockedAt(x - s, z - c); };
  /* where a house already has its own wall, the street does not put up a second one */
  const CW = new Set(), cwNear = (x, z) => { const i = Math.floor(x / 2), j = Math.floor(z / 2); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (CW.has((i + a) * 16384 + j + b)) return true; return false; };
  const kolams = [];
  /* what stands in front of a shop or a house with no wall: goods by the shutters, bikes, a stall if there is room. Always leaves a way through */
  function goods(W, L, gap, rd, Z, H, shop) {
    const yw = Math.atan2(W.nx, W.nz), old = Z.n === 'mylapore' || Z.n === 'mylares', bg = rd.e.c <= 2, y1 = d => gap < (bg ? 3.78 : 2.42) || d > gap - (bg ? 2.1 : .95) ? bg ? KERB : KLOW : 0, P = (a, d) => [W.mx + W.ux * a + W.nx * d, W.mz + W.uz * a + W.nz * d], ok = (x, z, r) => free(x, z, r) && !onRoad(x, z, null, .25) && !inCols(cols, x, z) && !inLow(x, z);
    if (!shop) { if (H(45) < (old ? .7 : .3)) { const p = P(L * (.3 + .4 * H(52)), Math.min(.95, gap * .6)); kolams.push([p[0], p[1], W.ux, W.uz]); occ.push(p[0], p[1], .5); } for (let q = 0, n = Math.min(6, L / 1.3 | 0); q < n; q++) { const r = H(110 + q); if (r > .3) continue; const p = P(L * (q + .5) / n, .3); if (ok(p[0], p[1], .15)) potted(p[0], y1(.3), p[1], r / .3); } if (H(53) < .16) { const p = P(L * .8, .4); if (ok(p[0], p[1], .5)) lay('pots', p[0], y1(.4), p[1], yw); } }
    else for (let q = 0, n = Math.max(1, L / 3.4 | 0); q < n; q++) { const r = H(120 + q); if (r > .62 || gap < 1) continue; const t = r < .15 ? 'crates' : r < .27 ? 'sacks' : r < .35 ? 'pots' : r < .42 ? 'chairs' : r < .47 ? 'coconuts' : r < .53 ? old ? 'flower' : 'crates' : 'heap', d = t === 'heap' ? .5 : .48, p = P(L * (q + .3 + .4 * H(130 + q)) / n, d); if (ok(p[0], p[1], FOOT[t] * .7)) lay(t, p[0], y1(d), p[1], yw, 'cart', t === 'heap' ? .7 : .9); }
    if (gap > (bg ? 5.4 : 4.4)) for (let s = 1.6, q = 0; s < L - 1.2; q++) { /* wide frontage: a second row towards the road */
      const r = H(140 + q), d = clamp(gap - (bg ? 3.4 : 2.4), 2.1, 7.5), p = P(s, d); if (r < Z.park * .55) { const n = 2 + (r * 91 % 1 * 4 | 0); for (let k = 0; k < n && s + k * .72 < L; k++) { const v = H(150 + q * 5 + k), c = P(s + k * .72, d + (v - .5) * .2); const by = yw + .2 + (v - .5) * .4 + (v < .3 ? 3.14 : 0); if (v > .12 && ok(c[0], c[1], .12) && bikeFits(c[0], c[1], by)) put(['pbike', 'pscoot', 'pbike', 'pmoped'][v * 40 % 4 | 0], c[0], 0, c[1], by, 1, 1, v * 100 | 0); } s += n * .72 + 1.6; }
      else if (r < Z.park * .55 + .13 && gap > 5) { if (ok(p[0], p[1], 1.5) && L - s > 1.5) { lay(shop && H(160 + q) < .7 || old ? 'tea' : 'chairs', p[0], 0, p[1], yw, 'cart'); } s += 4.2; }
      else if (r < Z.park * .55 + .3 && gap > 6 && L - s > 3) { const c = P(s + 2, d); if (ok(c[0], c[1], 1.9)) { const a = yw + 1.5708, t = r * 53 % 1 < .4 ? 'pauto' : 'pcar'; put(t, c[0], 0, c[1], a, 1, 1, r * 1e4 | 0); solid2(cols, c[0], c[1], t === 'pcar' ? 1.7 : 1.35, t === 'pcar' ? 3.9 : 2.6, a); } s += 5.6; }
      else s += 2.6; }
  }
  const rows = rowsOf(key); const nSolid = cols.length; for (const b of rows) cols.push(solidRing(b.ring)); let KM2 = null; let done = 0, FM = null; const softItem = (t, k, x, z, a, b, yw) => { const it = items[t]; soft(cols, x, z, a, b, yw, { k, it, i: it.length - 7 }); }; for (const q of XI[key] || []) put(...q);
  const nbr = new Map(), blockedAt = (x, z) => { const k = ckey(x, z); if (k === key) return inCols(cols, x, z); let c = nbr.get(k); if (!c) nbr.set(k, c = rowsOf(k).map(b => solidRing(b.ring)).concat(SOLID[k] || [])); return inCols(c, x, z); };
  yield;
  /* shopping streets have an unbroken line of small shops: fill the holes the map leaves in it */
  for (const e of EC[key] || []) {
    if (elevated(e) || e.br || e.len < 24 || e.c > 4) continue; const Z = edgeZone(e), M1 = main(e); if (Z.shop < .3 || !M1 && Z.shop < .7) continue; const near = (x, z) => LM.some(l => OPEN.has(l.n) && Math.hypot(l.x - x, l.z - z) < l.r); const back = e.w / 2 + (e.c <= 2 ? 2.4 : 1.1);
    for (const sd of e.ow ? [-1] : [-1, 1]) for (let s = 8, q = 0; s < e.len - 12; q++) {
      const r = hash(e.i * 5.3 + q * 2.9 + sd), wd = 4.4 + r * 5, dp = 5.5 + 3 * hash(r * 41); if (r * 13 % 1 > (Z.fill || Math.min(.9, Z.shop + .05))) { s += 5; continue; } along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd, x0 = o.x + nx * back, z0 = o.z + nz * back, dx = o.dx, dz = o.dz; let ok = true;
      if (near(x0, z0) || inSight(x0 + nx * 3, z0 + nz * 3) || WALLS.some(w => Math.hypot(x0 - w[0], z0 - w[1]) < w[2])) { s += 12; continue; }
      along(e, Math.min(e.len, s + wd), o2); if (Math.abs((o2.x - o.x) * nx + (o2.z - o.z) * nz) > .5) ok = false;
      for (const a of [-.6, wd / 3, wd * .67, wd + .6]) for (const d of [-.3, dp * .5, dp + .5]) { const x = x0 + dx * a + nx * d, z = z0 + dz * a + nz * d; if (!ok || blockedAt(x, z) || onRoad(x, z, d > 1 ? null : e, .5) || d > 0 && under(x, z)) { ok = false; break; } } const ta = areaAt(x0 + nx * 4, z0 + nz * 4); if (ta >= 0 && ta !== 6 || CLEAR.some(c => Math.hypot(c[0] - x0, c[1] - z0) < c[2] + 5)) ok = false;
      if (!ok) { s += 3; continue; } const P = (a, d) => [x0 + dx * a + nx * d, -(z0 + dz * a + nz * d)], ring = sd < 0 ? [P(wd, 0), P(0, 0), P(0, dp), P(wd, dp)] : [P(0, 0), P(wd, 0), P(wd, dp), P(0, dp)]; let ar = 0; for (let i = 0; i < 4; i++) { const p = ring[i], q = ring[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) { ring.reverse(); const t = ring.splice(0, 2); ring.push(...t); }
      const b = { ring, h: 3.6, st: 1, fe: 0, fill: 1 + (hash(r * 19) * (Z.lo > 2 ? 2.6 : 2.1) | 0) }; rows.push(b); cols.push(solidRing(ring)); s += wd + .25;
    }
    yield;
  }
  HOUSES.push(...cols);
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
    cols[nSolid + done - 1].h = top; const rec = { s, h, top, c, trim, st, bal, fl, old: /^(myl|trip)/.test(Z.n), shop: st === 1, solid: bal === 7 || H(6) < .5, x: cx, z: -cy, b: [Math.min(...R.map(q => q[0])), Math.min(...R.map(q => -q[1])), Math.max(...R.map(q => q[0])), Math.max(...R.map(q => -q[1]))], walls: [] };
    for (let i = 0; i < m; i++) {
      const [x0, y0] = R[i], [x1, y1] = R[(i + 1) % m], L = Math.hypot(x1 - x0, y1 - y0); if (L < .05) continue; const nx = (y1 - y0) / L, nz = (x1 - x0) / L, ux = (x1 - x0) / L, uz = -(y1 - y0) / L, mid = [x0 + ux * L / 2 + nx * 3, -y0 + uz * L / 2 + nz * 3], rr = st === 1 && i !== b.fe && L > 3.4 ? nearRoad(mid[0], mid[1], 0, 4, 1) : null, front = i === b.fe || !!(rr && rr.out < 4), n = L < 1.7 ? 1 : Math.max(1, Math.round(L / 3.2)), W = { mx: x0, mz: -y0, ux, uz, nx, nz };
      const det = !(LK && (LK.stripe || LM.some(l => Math.hypot(l.x - cx, l.z + cy) < l.r + 25))) && [.12, .5, .88].some(t => !blockedAt(x0 + ux * L * t + nx * .6, -y0 + uz * L * t + nz * .6)), cells = []; if (det) rec.walls.push({ W, L, i, f: front, b: front && st < 2 && n > 1, dp: area / L * .9, cells });
      for (let q = 0; q < n; q++) {
        const h2 = hash(s * 517 + q * 3.3 + i * 17.7), a0 = L * q / n, a1 = L * (q + 1) / n; let g = 0, u = 0, alt = 0;
        const gq = gf === 21 && n > 1 && st < 2 ? q === (H(38) * n | 0) ? 21 : q === ((H(38) * n | 0) + 1) % n ? 22 : [1, 2, 31, 1][h2 * 43 % 1 * 4 | 0] : gf;   /* one garage gate to a house, not a row of them */
        if (L >= 1.7) {
          if (LK) { u = alt = LK.u; g = LK.g; if (LK.u === 27 && h2 < .2) u = 0; }
          else if (st === 5) { g = u = alt = uf; if (front && L > 5) g = 16; }
          else if (st < 2 && unif) { u = alt = uf; if (!front && h2 < .3) u = alt = 0; g = st === 1 && front ? (h2 < .75 ? 10 + (h2 * 71 % 1 * 8 | 0) : 18 + (h2 * 37 % 1 * 3 | 0)) : front || uf === 39 || uf === 32 ? gq : 1; }
          else if (st > 1) { u = alt = 27; g = front || h2 < .3 ? 28 : 27; if (st === 4 && h2 < .25) u = 3; }
          else { const wd = front ? .05 : .24; u = h2 < wd ? 0 : front && h2 > .5 && n > 1 ? bal : win[h2 * 97 % 1 < .72 ? 0 : 1]; if (n > 2 && q === (n >> 1) && H(8) < .35) u = 9; alt = [0, 1, 4, 2][h2 * 31 % 1 * 4 | 0]; g = front ? (st === 1 ? (h2 < .7 ? 10 + (h2 * 71 % 1 * 8 | 0) : 18 + (h2 * 37 % 1 * 3 | 0)) : (gf === 34 ? 34 : gf === 21 && n > 1 || h2 * 13 % 1 < .6 ? gq : [22, 1, 2, 22][h2 * 29 % 1 * 4 | 0])) : [0, 1, 0, 4, 30][h2 * 11 % 1 * 5 | 0]; if (!front && s > .985) { g = u = alt = 29; } }
        }
        const F = [[0, 0, g, u], [1, 0, g, u], [1, top, g, u], [0, top, g, u]]; if (L < 1.7) { F[1][0] = F[2][0] = L / 3.2; } if (LK && LK.stripe) { F.forEach(f => { f[2] = -3; }); F[0][0] = F[3][0] = a0; F[1][0] = F[2][0] = a1; }
        if (front && st < 2 && u === bal && n > 1) alt = u; if (det) { F.forEach(f => { f[3] = (L < 1.7 ? 0 : u) + 100; }); if (L >= 1.7) cells.push([a0, a1, g, u, alt, q + i * 5]); if (g === 34 && area / L * .9 > 6 && h2 * 61 % 1 < .6) { const a = (a0 + a1) / 2 + .5, d = h2 * 87 % 1 < .5 ? 2.5 : 1.5; if (d < 2) stilt.add('pscoot' + (items.pscoot || []).length); put(d > 2 && a1 - a0 > 2.9 ? 'pcar' : 'pscoot', x0 + ux * a - nx * d, 0, -y0 + uz * a - nz * d, Math.atan2(nx, nz) + (h2 * 23 % 1 < .5 ? Math.PI : 0), 1, 1, h2 * 1000 | 0); } }
        quad([[x0 + ux * a0, 0, -y0 + uz * a0], [x0 + ux * a1, 0, -y0 + uz * a1], [x0 + ux * a1, top, -y0 + uz * a1], [x0 + ux * a0, top, -y0 + uz * a0]], [nx, 0, nz], c, F, [s, h, alt, q + i * 5]);
        if (det) BF = BFN; if (front && st < 2 && u === bal && n > 1) for (let f = 1; f < Math.min(fl, 6); f++) { const y = f * 3.2; wbox(W, a0 + .08, a1 - .08, y - .16, y, 0, .95, trim); if (bal === 7 || H(6) < .5) wbox(W, a0 + .08, a1 - .08, y, y + .95, .86, .95, c); else { wbox(W, a0 + .08, a1 - .08, y + .92, y + .98, .88, .93, TRIM[2]); wbox(W, a0 + .08, a1 - .08, y + .45, y + .48, .89, .92, TRIM[2]); const nb = 5; for (let z = 0; z <= nb; z++) { const a = lerp(a0 + .1, a1 - .1, z / nb); wbox(W, a - .015, a + .015, y, y + .93, .89, .92, TRIM[2]); } } } BF = BF0;
      }
      if (cells.length) entries(W, i, s, cells);
      if (st !== 5 && L > 2.5 && h > 3) { wbox(W, -.06, L + .06, top - .1, top, -.2, .12, trim); const V = (a, y) => [x0 + ux * a - nx * .16, y, -y0 + uz * a - nz * .16]; quad([V(L, h), V(0, h), V(0, top), V(L, top)], [-nx, 0, -nz], c, BF, B0); } if (LK && !LK.stripe && L > 4) for (let f = 1; f <= fl; f++) wbox(W, -.05, L + .05, f * 3.2 - .16, f * 3.2 + .04, 0, f === fl ? .34 : .14, trim);
      if (front && st < 2 && onMain && L > 5.5 && h < 26 && !nearL && !low && H(94) < Z.bill * (frd.e.c < 2 ? 1 : .5)) { const w = Math.min(L * .9, 11), bh = w * .49, a = L / 2, y = top + 1; wbox(W, a - w / 2 - .1, a + w / 2 + .1, y - .1, y + bh + .1, -.75, -.6, TRIM[2]); hoard(W, a, w, y, bh, -.58, H(95) * 4 | 0); for (let q = 0; q <= 4; q++) { const p = a + (q / 4 - .5) * w * .96; wbox(W, p - .05, p + .05, h, y + bh, -.85, -.75, TRIM[2]); } }
      if (front && st < 2 && L > 3) {
        if (H(9) < .75) for (let f = 1; f < Math.min(fl, 7); f++) wbox(W, 0, L, f * 3.2 - .12, f * 3.2, 0, H(10) < .5 ? .5 : .16, trim);
        const rd = nearRoad(x0 + ux * L / 2 + nx, -y0 + uz * L / 2 + nz, 0, 5, 1), gap = rd ? rd.out + 1 - (rd.e.c <= 2 ? 2 : .3) : 0;
        if (st === 1) {
          const nb = Math.max(1, Math.round(L / 6.4)), y = 2.72, bg = Z.big ? 1.35 : 1; for (let q = 0; q < nb; q++) { const w = Math.min(L / nb * .94, 7.6), a = L * (q + .5) / nb;
            /* a bay is one to three shops, each with its own board: other width, height, depth and lean */
            const parts = w < 3.4 ? 1 : H(110 + q) < .3 ? 1 : w > 5.2 && H(110 + q) > .75 ? 3 : 2; let p0 = a - w / 2; for (let r = 0; r < parts; r++) { const z = 130 + q * 7 + r, pw = parts === 1 ? w : r === parts - 1 ? a + w / 2 - p0 : w / parts * (.8 + .4 * H(z)), bw = pw - .08 - H(z + .3) * .35, ba = p0 + pw / 2, hh = clamp(bw * .25 * bg, .5, 1.7) * (.9 + .2 * H(z + .6)), by = y + H(z + .8) * .22, d = .6 + H(z + .5) * .16; p0 += pw; if (parts > 1 && H(z + .9) < .1) continue; const id = H(z + .2) * 32 | 0; wbox(W, ba - bw / 2, ba + bw / 2, by - .04, by + hh + .04, d - .3, d - .01, TRIM[2]); board(W, ba, bw, by, hh, d, id); if (H(z + .4) < .42) arm(W, p0 - .25, by + hh + .1, .8 + H(z + .7) * .35, .42 + H(z + .7) * .2, H(z + .1) * 16 | 0); if (fl > 1 && H(z + .15) < .3) tin(W, ba, 1.1 + H(z + .25) * .9, by + hh + .22, .5 + H(z + .25) * .4, d - .04, H(z + .35) * 16 | 0); }
            if (H(30 + q) < .55) { const ac = PAINT[H(40 + q) * PAINT.length | 0].clone().multiplyScalar(.7), k = M.k, V = (a, y, d) => [W.mx + ux * a + nx * d, y, W.mz + uz * a + nz * d]; const A = [V(a - w / 2, 2.3, 1.7), V(a + w / 2, 2.3, 1.7), V(a + w / 2, 2.72, .3), V(a - w / 2, 2.72, .3)]; quad(A, [nx * .3, .95, nz * .3], ac, BF, [0, 9, 0, 0]); quad([A[3], A[2], A[1], A[0]], [0, -1, 0], ac, BF, [0, 9, 0, 0]); } }
          if (fl > 1 && H(12) < .4) { const w = Math.min(L * .6, 6), a = L * (.3 + .4 * H(13)); const yy = 3.2 * (1 + (H(14) * (fl - 1) | 0)) + (fl > 2 ? 1 : 1.3); wbox(W, a - w / 2, a + w / 2, yy - .04, yy + w * .25 + .04, .95, 1.02, TRIM[2]); for (const e of [-.42, .42]) wbox(W, a + w * e - .02, a + w * e + .02, yy + .2, yy + .24, 0, .95, TRIM[2]); board(W, a, w, yy, w * .25, 1.03, H(15) * 32 | 0); }
          if (fl > 1) for (let q = 0; q < nb; q++) if (H(80 + q) < Z.vs) { const hh = Math.min(3 + H(84 + q) * 3, (fl - 1) * 3.2); blade(W, L * (q + .06) / nb, 4.6, hh, hh * .25, H(87 + q) * 32 | 0); }
          if (H(16) < .3) { const y = 3.6, w = 2.6, a = H(17) < .5 ? .3 : L - .3, W2 = { mx: x0 + ux * a, mz: -y0 + uz * a, ux: nx, uz: nz, nx: -ux, nz: -uz }, W3 = { mx: W2.mx, mz: W2.mz, ux: -nx, uz: -nz, nx: ux, nz: uz }, id = H(18) * 32 | 0; board(W2, .3 + w / 2, w, y, w * .25, .05, id); board(W3, -.3 - w / 2, w, y, w * .25, .05, id); }
          if (rd && rd.out > .9 && H(19) < Z.park) { const y = Math.atan2(nx, nz), cnt = Math.min(9, L / .8 | 0); let run = 0; for (let q = 0; q < cnt; q++) { const r = H(50 + q); const a = L * (q + .5) / cnt, d = Math.min(1.35, rd.out + .1); if (r > .75 || (a / 3.6 + s * 9 | 0) % 2 || blockedAt(x0 + ux * a + nx * (d + .45), -y0 + uz * a + nz * (d + .45)) || !free(x0 + ux * a + nx * d, -y0 + uz * a + nz * d, .08) || !bikeFits(x0 + ux * a + nx * d, -y0 + uz * a + nz * d, y + (r < .3 ? 0 : Math.PI) + (H(60 + q) - .5) * .5)) continue; const bk = ['pbike', 'pscoot', 'pbike', 'pmoped'][r * 40 % 4 | 0]; put(bk, x0 + ux * a + nx * d, rd.out + 1 < (rd.e.c <= 2 ? 3.78 : 2.42) ? rd.e.c <= 2 ? KERB : KLOW : 0, -y0 + uz * a + nz * d, y + (r < .3 ? 0 : Math.PI) + (H(60 + q) - .5) * .5, 1, 1, r * 100 | 0); softItem(bk, 'bike', x0 + ux * a + nx * d, -y0 + uz * a + nz * d, .6, 1.7, y + (r < .3 ? 0 : Math.PI) + (H(60 + q) - .5) * .5); run++; } }
          if (rd) goods(W, L, rd.out + 1, rd, Z, H, 1);
        } else if (gap > 2.2 && gap < 16 && H(18) < Z.wall + (onMain ? 0 : .3)) {
          /* compound wall with an open gate, a yard behind it */
          const vil = Z.wall > .55, d = gap - .5 - (vil && gap > 3.4 ? .8 : 0), gw = L > 6 ? 3 : 2.4, gp = L * (H(21) < .5 ? .25 : .75), Y = villa(H(41)); if (!vil) { Y.st = H(41) < .4 ? 1 : 0; Y.wc = H(22) < .5 ? c : H(22) < .7 ? TRIM[4] : WALLC[H(51) * 5 | 0]; Y.tc = trim; Y.fc = H(41) < .7 ? trim : Y.wc; Y.lamp = false; } const V = (a, d) => [x0 + ux * a + nx * d, -y0 + uz * a + nz * d]; const ok = a => { const p = V(a, d); return !onRoad(p[0], p[1], null, .3) && !inCols(cols, p[0], p[1]); }, gk = ok(gp);
          for (const [a0, a1] of gk ? [[-.6, gp - gw / 2 - .37], [gp + gw / 2 + .37, L + .6]] : [[-.6, L + .6]]) if (a1 - a0 > .8) { cwall(W, a0, a1, d, H(47) < (onMain ? .5 : .2) ? { ...Y, pst: 1 } : Y, H(42) < .16 || onMain && H(42) < .5 ? H(43) : -1); if (vil && gap > 3.4) bed(W, a0 + .1, a1 - .1, d + .02, d + .84, H(44) + a0); }
          if (gk) { gate(W, gp, gw, d, Y, d, H(44)); if (H(45) < .5) { const p = V(gp, d + .75); kolams.push([p[0], p[1], ux, uz]); } }
          /* side walls back to the house, so the yard is closed off from next door */
          if (d > 1.2) for (const a of [-.55, L + .55]) { const r = V(a, .3); if (!inCols(cols, r[0], r[1]) && ![-1.1, -.8, -.5, -.25, 0, .25, .5, .8, 1.1].some(e => [d * .25, d / 2, d - .4].some(b => { const t = V(a + e, b); return (!e || e * (a - L / 2) > 0) && inCols(cols, t[0], t[1]); }))) { const o = V(a, 0); cwall({ mx: o[0], mz: o[1], ux: nx, uz: nz, nx: -ux, nz: -uz }, .05, d - .3, .1, { ...Y, st: 0, wh: Y.wh - .15 }, -1); } }
          for (let q = 0; q < 2; q++) if (H(24 + q) < .55 && d > 3) { const a = L * (.15 + .7 * H(26 + q)), p = V(a, d * (.35 + .4 * H(28 + q))); if (Math.abs(a - gp) > gw * .6 && !inCols(cols, p[0], p[1])) put(H(28 + q) < .2 ? palmOf(q) : treeOf(H(35 + q) * 100 | 0), p[0], 0, p[1], H(29) * 6, .45 + H(31 + q) * .35, .5 + H(33 + q) * .35); }
          const ca = gp + (gp < L / 2 ? 2.5 : -2.5), cp = V(ca, d - 2.9), cy2 = Math.atan2(nx, nz); if (H(36) < .5 && d > 5.4 && ca > .9 && ca < L - .9 && [-2, 0, 2].every(t => [-.9, .9].every(e => { const p = V(ca + e, d - 2.9 + t); return !inCols(cols, p[0], p[1]) && !inLow(p[0], p[1]); }))) { put('pcar', cp[0], 0, cp[1], cy2, 1, 1, H(37) * 100 | 0); solid2(cols, cp[0], cp[1], 1.7, 3.9, cy2); } else if (H(36) < .85 && d > 2.4) { const p = V(gp + (gp < L / 2 ? 1 : -1) * (1.3 + H(46) * .5), d * .45), yw = cy2 + H(48) - .5; if (free(p[0], p[1], .2) && bikeFits(p[0], p[1], yw)) put(H(47) < .5 ? 'pscoot' : 'pbike', p[0], 0, p[1], yw, 1, 1, H(37) * 100 | 0); }
          if (d > 1.1) for (let q = 0, n = Math.min(7, L / 1.1 | 0); q < n; q++) { const r = H(110 + q), a = L * (q + .5) / n; if (r > .55 || Math.abs(a - gp) < 1.1) continue; const p = V(a, .34 + r * .2); if (!inCols(cols, p[0], p[1]) && !inLow(p[0], p[1]) && free(p[0], p[1], .15)) potted(p[0], 0, p[1], r / .55); }
          if (H(49) < .3 && d > 1.8) { const p = V(gp + (gp < L / 2 ? 2.1 : -2.1), d * .55); if (free(p[0], p[1], .3) && !inCols(cols, p[0], p[1])) put(H(50) < .5 ? 'tulsi' : 'chairs', p[0], 0, p[1], Math.atan2(nx, nz)); }
        } else if (rd && rd.out > -.3) {
          /* a house right on the pavement of a quiet street: a low masonry planter under its windows, leaving the doors and at least a metre to walk */
          if (Z.wall > .55 && rd.out > .55 && H(54) < .8) for (const e of cells) { const g = e[2]; if (g === 21 || g === 22 || g === 34 || g === 37 || g === 16 || e[1] - e[0] < 2) continue; const a0 = e[0] + .2, a1 = e[1] - .2, P = (a, d) => [x0 + ux * a + nx * d, -y0 + uz * a + nz * d], m = P((a0 + a1) / 2, .3); if ([a0, a1].some(a => { const p = P(a, .6); return onRoad(p[0], p[1], null, .9) || inCols(cols, p[0], p[1]); }) || !free(m[0], m[1], .5)) continue;
            wbox(W, a0, a1, 0, .36, .02, .54, trim); wbox(W, a0 - .03, a1 + .03, .36, .41, .02, .58, c); const v = H(55); put(['hdg', 'crt', 'ixo'][v * 3 | 0], m[0], .3, m[1], Math.atan2(-uz, ux), (a1 - a0) / 1.95, .7 + v * .4); lows.push(solidRing([P(a0, -.05), P(a1, -.05), P(a1, .56), P(a0, .56)].map(p => [p[0], -p[1]]))); occ.push(m[0], m[1], .7); }
          goods(W, L, rd.out + 1, rd, Z, H, 0);
        }
      }
    }
    if (rec.walls.length) FR.push(rec);
    const V = R.map(q => new THREE.Vector2(q[0], q[1])), k = M.k, rc = ROOF[s * 53 % 4 | 0]; for (const v of V) { M.p.push(v.x, h, -v.y); M.n.push(0, 1, 0); M.c.push(rc.r, rc.g, rc.b); M.f.push(0, 0, -1, 0); M.s.push(0, 0, 0, 0); } M.k += V.length; for (const f of THREE.ShapeUtils.triangulateShape(V, [])) M.ix.push(k + f[0], k + f[1], k + f[2]);
    if (area > 45 && h > 3 && st < 3 && inRing(V, cx, cy)) {
      const e = b.fe >= 0 && b.fe < m ? b.fe : 0, [x0, y0] = R[e], [x1, y1] = R[(e + 1) % m], L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uz = -(y1 - y0) / L, W = { mx: cx, mz: -cy, ux, uz, nx: -uz, nz: ux }, fits = (x, z, a, d) => [[a, d], [-a, d], [a, -d], [-a, -d]].every(([p, q]) => inRing(V, x + ux * p + W.nx * q, -(z + uz * p + W.nz * q))), room = s > .22 && fits(cx, -cy, 1.75, 1.85); if (room) { wbox(W, -1.5, 1.5, h, h + 2.5, -1.6, 1.6, c); wbox({ ...W, ux: -W.ux, uz: -W.uz, nx: -W.nx, nz: -W.nz }, -1.5, 1.5, h, h + 2.5, 1.5, 1.6, c); quad([[cx - 1.7 * ux, h + 2.6, -cy - 1.7 * uz], [cx, h + 2.6, -cy], [cx, h + 2.6, -cy], [cx, h + 2.6, -cy]], [0, 1, 0], c, BF, B0); wbox(W, -1.7, 1.7, h + 2.5, h + 2.62, -1.8, 1.8, trim); wbox(W, -.5, .4, h, h + 2, 1.6, 1.63, TRIM[5], 1); wbox(W, -.7, .6, h + 2.1, h + 2.17, 1.6, 2.05, trim); wbox({ ...W, ux: -W.nx, uz: -W.nz, nx: W.ux, nz: W.uz }, -.5, .5, h + 1, h + 1.9, 1.5, 1.52, TRIM[3], 1); if (H(76) < .3) { wbox(W, -1.2, 1.2, h + 3.1, h + 4.3, -1, 1, WHITE); for (const a of [-1.1, .9]) for (const d of [-.9, .7]) wbox(W, a, a + .2, h + 2.6, h + 3.1, d, d + .2, WHITE, 25); } }
      const nt = 1 + (area > 160) + (area > 400); for (let q = 0; q < nt; q++) { const a = (H(70 + q) - .5) * 1.6 + q * 1.7, on = room && q === 0, tx = cx + ux * (on ? 0 : 2.8 + a * .3) - uz * (on ? 0 : a), tz = -cy + uz * (on ? 0 : 2.8 + a * .3) + ux * (on ? 0 : a); if (on ? H(76) >= .3 : fits(tx, tz, .8, .8)) put('tank', tx, on ? h + 2.6 : h, tz, a, .85 + H(73) * .35); } if (area > 80 && H(77) < .4) { const sx = cx - ux * 3.4 - uz * 2.2, sz = -cy - uz * 3.4 + ux * 2.2; if (fits(sx, sz, 1.3, 1.3)) put('solar', sx, h, sz, 0); } if (H(74) < .5) put('dish', cx - ux * 1.2, room ? h + 2.6 : h, -cy - uz * 1.2, Math.PI / 2);
    }
  }
  yield;
  const land = yield* landOf(key, rows, nearRows(key)), kindAt = (x, z) => { const u = Math.floor(x - BX[0]) % CH, v = ((Math.floor(z + BX[1]) % CH) + CH) % CH; return ckey(x, z) === key ? land[(v * CH + u) * 4] : -1; };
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
        const dd = a[5] - .25; put(r < .55 ? 'bush' : 'bush2', a[0] + a[2] * (w0 + dd), yb - .12, a[1] + a[3] * (w0 + dd), r * 40, .5 + r * .25, .4 + hash(q * 1.7 + e.i) * .35); if (lead && q % 5 === 2 && r < .5) put(['pungai', 'neem', 'pungai', 'coco'][r * 8 | 0], a[0] + a[2] * mid(a), yb, a[1] + a[3] * mid(a), r * 40, .34 + r * .2, .4 + r * .25);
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
    if (e.c <= 4 && !e.br) {
      const Z = edgeZone(e), big = e.c <= 2, kk = main(e) ? Z.n === 'georgetown' ? 1.4 : 1.2 : 1, dense = Z.wall < .5, pv = Z.marina ? -1 : Z.beach ? -2 : dense || hash(e.nm * 1.3 + .5) < .4 ? -8 : 0, n = Math.ceil(e.len / WST), H0 = big ? KERB : KLOW; e.wk = e.wk || new Uint8Array(n); e.wd = [new Float32Array(n), new Float32Array(n)];
      const w0 = e.w / 2 + .04, wd0 = Z.marina ? 4.2 : Z.beach ? 2.8 : big ? 2.08 : .92, more = big ? 1.7 : 1.5, dy = (e.i % 5) * .004; e.dy = dy;
      for (const sd of [1, -1]) {
        const bit = sd > 0 ? 1 : 2, ok = []; for (let q = 0; q <= n; q++) {
          const s = Math.min(e.len, q * WST); along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd; let g = s > 1.5 && s < e.len - 1.5 ? wd0 + more : 0;
          for (let d = .1; d < g; d += .3) if (blockedAt(o.x + nx * (w0 + d), o.z + nz * (w0 + d))) { g = d - .1; break; }
          if (g) { g = g < wd0 + more - .01 ? g + .1 : wd0; for (let d = .1; d < g + .3; d += .45) if (onRoad(o.x + nx * (w0 + d), o.z + nz * (w0 + d), e, .25)) { g = d > 1.3 ? d - .7 : 0; break; } } ok.push(g > .34 ? [o.x, o.z, nx, nz, s, g] : null);
        }
        yield;
        for (let q = 0; q < n; q++) {
          const a = ok[q], b = ok[q + 1]; if (!a || !b) continue; if (big && !dense && kk === 1 && hash(e.i * 3.1 + (q / 14 | 0) + sd) < .06) continue; const jump = Math.abs(a[5] - b[5]) > .7, m = Math.min(a[5], b[5]), wa = jump ? m : a[5], wb = jump ? m : b[5]; e.wk[q] |= bit; e.wd[bit - 1][q] = Math.max(wa, wb) + .05;
          const V = (t, d, y) => [t[0] + t[2] * (w0 + d), y + (y > 0 ? dy : 0), t[1] + t[3] * (w0 + d)], f = sd > 0, Q4 = (A, B, C, D, N, k) => f ? kq([A, B, C, D], N, k) : kq([B, A, D, C], N, [k[1], k[0], k[3], k[2]]), top = (d0, a1, b1, k) => Q4(V(b, d0, H0), V(a, d0, H0), V(a, a1, H0), V(b, b1, H0), [0, 1, 0], [[d0, b[4], k], [d0, a[4], k], [a1, a[4], k], [b1, b[4], k]]); let in0 = 0;
          if (big) { Q4(V(b, 0, 0), V(a, 0, 0), V(a, .02, KERB), V(b, .02, KERB), [-a[2], .1, -a[3]], [[0, b[4], kk], [0, a[4], kk], [.1, a[4], kk], [.1, b[4], kk]]); Q4(V(b, .02, KERB), V(a, .02, KERB), V(a, .17, KERB), V(b, .17, KERB), [0, 1, 0], [[.1, b[4], kk], [.1, a[4], kk], [.25, a[4], kk], [.25, b[4], kk]]); in0 = .17; }
          else Q4(V(b, 0, 0), V(a, 0, 0), V(a, .02, H0), V(b, .02, H0), [-a[2], .1, -a[3]], [[0, b[4], -8], [0, a[4], -8], [.1, a[4], -8], [.1, b[4], -8]]);
          /* covered drain next to the kerb, then paving to the wall */
          const dr = pv === -1 || pv === -2 ? in0 : Math.min(in0 + .72, wa, wb); if (dr > in0 + .02) top(in0 ? in0 : .02, dr, dr, -3); if (wa > dr + .03 || wb > dr + .03) top(dr, Math.max(dr, wa), Math.max(dr, wb), pv);
          Q4(V(b, wb, H0), V(a, wa, H0), V(a, wa + .02, 0), V(b, wb + .02, 0), [a[2], 0, a[3]], [[0, b[4], -8], [0, a[4], -8], [.1, a[4], -8], [.1, b[4], -8]]);
          for (const [t, g, sg] of [[q && ok[q - 1] ? null : a, wa, -1], [ok[q + 2] ? null : b, wb, 1]]) if (t) { const A = V(t, 0, 0), B = V(t, g, 0), C = V(t, g, H0), D = V(t, .02, H0), kz = big ? kk : -8; kq([A, B, C, D], [0, .7, 0], [[0, t[4], kz], [0, t[4], kz], [.2, t[4], kz], [.2, t[4], kz]]); kq([B, A, D, C], [0, .7, 0], [[0, t[4], kz], [0, t[4], kz], [.2, t[4], kz], [.2, t[4], kz]]); }
          if (big && wa > 1.2 && hash(e.i * 1.9 + q * 7.7 + sd) < .05) patchAt(...((p) => [p[0], H0 + dy + .008, p[2]])(V(a, .55, 0)), -a[3] * sd, a[2] * sd, .46, .46, -5);
        }
      }
      const hs = humpOf(e); if (hs) { const N = 6, S = []; for (let i = 0; i <= N; i++) { const t = (i / N - .5) * 1.9; along(e, hs + t, o); S.push([o.x, o.z, -o.dz, o.dx, HUMP * Math.cos(t / .95 * 1.5708) + .004, t + .95]); } const hw = e.w / 2 - .12; for (let i = 0; i < N; i++) { const a = S[i], b = S[i + 1], V = (t, d) => [t[0] + t[2] * d, t[4], t[1] + t[3] * d]; up4([V(a, -hw), V(b, -hw), V(b, hw), V(a, hw)], [[a[5], -hw], [b[5], -hw], [b[5], hw], [a[5], hw]], -7); } }
    }
    if (e.c <= 2 && !e.br && e.len > 16) yield* median(e);
    if (!e.br && e.len > 14 && e.c <= 4) {
      const Z = edgeZone(e), M1 = main(e), villas = Z.ed === 'wall' && Z.wall > .55 && !Z.marina && !Z.beach, back = e.w / 2 + (e.c <= 2 ? Z.marina ? 4.5 : Z.beach ? 3.1 : 2.2 : 1) + (villas ? .85 : 0), st = 4, n = Math.floor(e.len / st), kind = M1 || e.c <= 2 ? Z.ed : Z.wall > .5 ? 'wall' : 'none';
      for (const sd of e.ow ? [-1] : [-1, 1]) {
        const P = []; for (let q = 0; q <= n; q++) {
          along(e, Math.min(e.len, q * st), o); const nx = -o.dz * sd, nz = o.dx * sd; let k = q * st > 3 && q * st < e.len - 3; if (k) for (const d of [0, 1.5, 3.4, 6, 8.5]) { const x = o.x + nx * (back + d), z = o.z + nz * (back + d); if (d < 4 && (onRoad(x, z, e, d ? .5 : 1.2) || under(x, z)) || blockedAt(x, z)) { k = false; break; } } if (k) { const t = areaAt(o.x + nx * (back + 5), o.z + nz * (back + 5)); if (t === 1 || t === 0 || t === 2) k = false; } P.push(k ? [o.x + nx * back, o.z + nz * back, -nx, -nz, q * st] : null);
        }
        yield; const wc0 = kind === 'stone' ? lin('#8f8573') : Z.pal[hash(e.nm + 3.7) * Z.pal.length | 0], tc = kind === 'stone' ? lin('#a09682') : lin('#cfc8b8'), wh = kind === 'stone' ? Z.n === 'besant' ? 2.9 : 2.3 : 1.7 + hash(e.nm + .7) * .35;
        if (kind !== 'none') for (let q = 0; q < n; q++) {
          const a = P[q], b = P[q + 1]; if (!a || !b || cwNear(a[0], a[1]) || cwNear(b[0], b[1]) || cwNear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue; const own = (q + e.i * 3) % 5, prop = villa(hash(e.i * 7.9 + Math.floor((q + e.i * 3) / 5) * 3.3 + sd)); let LG = null; const v0 = M.k, k0 = K.k, gateQ = villas ? own === 2 : (q + e.i * 5) % 11 === 5, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, W = { mx: a[0], mz: a[1], ux: dx / L, uz: dz / L, nx: -dz / L, nz: dx / L }, f = W.nx * a[2] + W.nz * a[3] > 0, W1 = f ? W : { mx: b[0], mz: b[1], ux: -W.ux, uz: -W.uz, nx: -W.nx, nz: -W.nz };
                    const ow = WALLS.find(w => Math.hypot(a[0] - w[0], a[1] - w[1]) < w[2]), kd = Z.marina && a[2] < 0 && a[1] > -1000 && a[1] < -430 ? 'sheet' : ow ? ow[4] : kind; if (kd !== 'none' && (kd === 'wall' || kd === 'stone')) { const wc = ow ? ow[3] : wc0; if (villas && !ow) { const hr = hash(e.i * 2.1 + q * 1.3 + sd);
              if (gateQ) { const gw = Math.min(3, L - .8), g0 = L / 2 - gw / 2 - .37; gate(W1, L / 2, gw, .1, prop, 9, hr); const I = (u, d) => [W1.mx + W1.ux * u + W1.nx * d, .018, W1.mz + W1.uz * u + W1.nz * d]; up4([I(.5, -5.5), I(L - .5, -5.5), I(L - .5, .95), I(.5, .95)], [[0, 0], [L - 1, 0], [L - 1, 6.4], [0, 6.4]], -8); for (const [u0, u1] of [[0, g0], [L - g0, L]]) if (u1 - u0 > .05) wbox(W1, u0, u1, 0, prop.wh, -.1, .06, prop.wc); if (hr < .5) { const p = I(L / 2, .55); kolams.push([p[0], p[2], W1.ux, W1.uz]); }
                const cu = L / 2 + (hr * 37 % 1 < .5 ? 2.6 : -2.6), cy2 = Math.atan2(W1.nx, W1.nz), cp = I(cu, -4.2); if (hr * 17 % 1 < .5 && [-2.1, 0, 2.1].every(t => [-1, 1].every(k => { const p = I(cu + k, -4.2 + t); return !blockedAt(p[0], p[2]) && !onRoad(p[0], p[2], null, .3); })) && free(cp[0], cp[2], 1.6)) { put('pcar', cp[0], 0, cp[2], cy2, 1, 1, hr * 1e4 | 0); solid2(cols, cp[0], cp[2], 1.7, 3.9, cy2); } }
              else { LG = wbay(W1, 0, L, .1, prop); if (hr < .09 && prop.st !== 1) { const u = Math.min(L - .7, (prop.wh - .5) * 2.1); advert(W1, L / 2 + .12, u, .42, Math.min(u * .5, prop.wh - .5), .118, hr * 911 % 8 | 0); } if ((q + e.i * 3) % 5 === 1) wbox(W1, L - .16, L + .02, 0, prop.wh, -.1, .06, prop.wc); bed(W1, .05, L - .05, .12, .95, hr); } }
            else if (gateQ) { gate(W1, L / 2, Math.min(3, L - .7), .1, { wh, wc, tc, gc: hash(e.i + q) * 8 | 0 }, 9, hash(e.i * 1.3 + q)); } else { wbox(W1, -.02, L + .02, 0, wh, -.12, .06, wc); wbox(W1, -.02, L + .02, 0, .38, -.15, .09, kind === 'stone' ? wc : tc); wbox(W1, -.03, L + .03, wh, wh + .1, -.17, .12, tc); wbox(W1, 0, .3, 0, wh + .22, -.16, .13, kind === 'stone' ? wc : tc); const ar = hash(e.i * 2.1 + q * 1.3 + sd); const pr = hash(e.i * 3.7 + Math.floor(q / 3) * 1.9 + sd * .6); if (!ow && kind !== 'stone' && ar >= .16 && pr < (M1 ? .5 : .3)) posters(W1, .34, L - .06, .4, .062, pr + e.i, wh); if (!ow && kind !== 'stone' && ar < .16) { const w = Math.min(L - .7, (wh - .5) * 2.1); advert(W1, L / 2 + .12, w, .42, Math.min(w * .5, wh - .5), .068, ar * 911 % 8 | 0); } } }
          else if (kd === 'rail' || kd === 'fence') { if (gateQ) { const p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; occ.push(p[0], p[1], 1.8); for (const x of [0, L - .5]) wbox(W1, x, x + .5, 0, 2.3, -.25, .25, tc); } else { wbox(W1, -.02, L + .02, 0, .55, -.14, .12, tc); wbox(W1, 0, .28, 0, 1.95, -.15, .15, tc); along2(a, b, 0, .55, 1.8, kind === 'fence' ? 7 : 5, 1, 1); } }
          else if (kd === 'sheet') { along2(a, b, 0, 0, 2.5, 4, 1, 1); wbox(W1, 0, .08, 0, 2.6, -.2, -.06, TRIM[2]); }
          else if (kd === 'post') { wbox(W1, 0, .22, 0, 1, -.11, .11, tc); along2(a, b, 0, .1, 1, 6, 1, 1); }
          if (kd !== 'post' && kd !== 'none' && !gateQ) soft(cols, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L, .35, Math.atan2(-dz, dx), { k: 'wall', G, v0, v1: M.k, k0: LG ? 0 : k0, k1: LG ? 0 : K.k, L: LG, steel: kd !== 'wall' && kd !== 'stone' });
          /* greenery that leans over the wall */
          const r = hash(e.i * 7.7 + q * 3.1 + sd), dd = 1.6 + r * 3; if (r < .3 + Z.tree * .45) { const x = (a[0] + b[0]) / 2 - a[2] * dd, z = (a[1] + b[1]) / 2 - a[3] * dd; if (r < (Z.marina && sd * o.dz >= 0 ? .75 : .1 + Z.tree * .3) && (q % 2 || Z.marina) && !openView(x, z, hash(r * 77))) put(Z.sp[r * 97 % Z.sp.length | 0], x, 0, z, r * 60, .6 + r * .5, .65 + r * .5); else put(r * 50 % 1 < .5 ? 'bush' : 'bush2', x, 0, z, r * 60, .9, 1.1); }
        }
        /* beach side of the Marina: granite posts with two steel rails */
        if (Z.marina) { let pv = null; const VQ = []; for (let q = 0; q * 2.5 <= e.len; q++) { VQ.push([M.k, K.k]); along(e, q * 2.5, o); const d = e.w / 2 + .42, x = o.x - o.dz * sd * d, z = o.z + o.dx * sd * d; if (onRoad(x, z, e, .3) || q * 2.5 < 4 || q * 2.5 > e.len - 4 || q % 24 > 21) { pv = null; continue; } const t = [x, z, o.dz * sd, -o.dx * sd, q * 2.5], W1 = { mx: x, mz: z, ux: o.dx, uz: o.dz, nx: -o.dz, nz: o.dx }; wbox(W1, -.13, .13, KERB, KERB + .95, -.13, .13, lin('#a9a294')); if (pv) { along2(pv, t, 0, KERB + .1, KERB + .85, 6, 1, 1); soft(cols, x - o.dx * 1.25, z - o.dz * 1.25, .3, 2.5, Math.atan2(o.dx, o.dz), { k: 'wall', G, v0: VQ[q][0], v1: M.k, k0: VQ[q][1], k1: K.k }); } pv = t; if (q % 10 === 5 && sd * o.dz < 0) put('lantern', x + o.dz * sd * -1.2, KERB, z - o.dx * sd * -1.2, 0); } }
        /* kerb trees, kiosks, barricades */
        for (let s = 9 + 6 * hash(e.i + sd); s < e.len - 9; s += Z.tree > .55 ? 7.5 : 9) {
          const r = hash(e.i * 3.3 + s * 1.9 + sd * .7); along(e, s, o); const nx = -o.dz * sd, nz = o.dx * sd, d = e.w / 2 + (e.c <= 2 ? Z.marina ? 3.2 : 1.35 : .75), x = o.x + nx * d, z = o.z + nz * d; if (onRoad(x, z, e, .9) || under(x, z) || blockedAt(x, z)) continue; const nr = blockedAt(x + nx * .9, z + nz * .9), ta = areaAt(x + nx * 2, z + nz * 2); if (ta === 0 || ta === 1) continue; const y = e.c <= 2 ? .12 : 0;
          if (r < Z.tree * (M1 || e.c <= 2 ? .85 : .5)) { if (openView(x, z, hash(r * 77)) || !free(x, z, .2)) continue; const q = hash(r * 911), k0 = Z.sp[q * Z.sp.length | 0], k = k0 === 'banyan' ? 'rain' : k0 /* its hanging roots would stand in the traffic lane */, tight = nr || blockedAt(x + nx * 3, z + nz * 3), c = (tight ? .8 : .92) * (e.w < 6 ? .86 : 1) + hash(q * 77) * .2; put(k, x, y, z, tight ? Math.atan2(-nx, -nz) + (hash(q * 31) - .5) * 1.2 : q * 60, c * (tight ? .8 : 1) * (.92 + q * .16), c, tight ? .17 : .04); solid2(cols, x, z, .5, .5, 0); const gh = groundH(x, z); if (gh > .03 && e.wk) patchAt(x, gh + (e.dy || 0) + .009, z, o.dx, o.dz, Math.min(.55, d - e.w / 2 - .2), .6, -4); if (q < .85) put('leaves', o.x + nx * (e.w / 2 + .04), gh > .03 ? (e.c <= 2 ? KERB : KLOW) + .012 : .012, o.z + nz * (e.w / 2 + .04), Math.atan2(-nz, nx), 1, 1), put('leavesr', o.x + nx * (e.w / 2 + .02), .01, o.z + nz * (e.w / 2 + .02), Math.atan2(-nz, nx), 1, 1); }
          else if (nr) continue; else if (Z.park > .4 && e.c <= 3 && r > .9 - Z.park * .28) { const yw = Math.atan2(nx, nz); if (e.w > 8.5 && M1 && r > .82 && Z.vs < .3 && !Z.marina) { const t = e.w / 2 - .95, y2 = Math.atan2(o.dx, o.dz) + (e.ow || sd < 0 ? 0 : Math.PI); for (let k = 0; k < 1 + (r * 71 % 1 * 3 | 0); k++) { const px = o.x + nx * t + o.dx * k * 5.2, pz = o.z + nz * t + o.dz * k * 5.2; if (onRoad(px, pz, e, .3) || s + k * 5.2 > e.len - 14) break; put('pcar', px, 0, pz, y2, 1, 1, r * 1e5 + k * 7 | 0); solid2(cols, px, pz, 1.7, 3.9, y2); } } else if (e.w > 8.5 && M1 && r > .82) { const t = e.w / 2 - .8, y2 = Math.atan2(o.dx, o.dz) + (e.ow || sd < 0 ? 0 : Math.PI); for (let k = 0; k < 1 + (r * 71 % 1 * 3 | 0); k++) { const px = o.x + nx * t + o.dx * k * 3.1, pz = o.z + nz * t + o.dz * k * 3.1; if (onRoad(px, pz, e, .3) || s + k * 3.1 > e.len - 12) break; put('pauto', px, 0, pz, y2 + (hash(k + r) - .5) * .12); solid2(cols, px, pz, 1.35, 2.6, y2); } } else for (let k = 0; k < 6; k++) { const v = hash(r * 50 + k * 3.3); if (v < .25 || blockedAt(x + o.dx * k * .72 + nx * .8, z + o.dz * k * .72 + nz * .8) || !free(x + o.dx * k * .72, z + o.dz * k * .72, .1) || !bikeFits(x + o.dx * k * .72, z + o.dz * k * .72, yw + .35 + (v - .5) * .4)) continue; put(['pbike', 'pscoot', 'pbike', 'pmoped'][v * 40 % 4 | 0], x + o.dx * k * .72, e.c <= 2 ? KERB : 0, z + o.dz * k * .72, yw + .35 + (v - .5) * .4, 1, 1, v * 100 | 0); } }
          else if (M1 && Z.shop > .5 && r > .93) { if (free(x + nx * .3, z + nz * .3, 1)) put('kiosk', x + nx * .3, KERB, z + nz * .3, Math.atan2(-nx, -nz), 1, 1, r * 1e4 | 0), solid2(cols, x + nx * .3, z + nz * .3, 1.9, 1.5, Math.atan2(-nx, -nz)); }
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
        let x, z; for (const m of [0, 1.4, -1.4, 2.6]) { along(e, clamp((e.len - n * st) / 2 + q * st + m, 0, e.len), o); x = o.x - o.dz * sd * off; z = o.z + o.dx * sd * off; if (free(x, z, .1)) break; } if (onRoad(x, z, e, .25) || inCols(cols, x, z)) { pv = null; continue; } const yw = Math.atan2(o.dx, o.dz), tr = hash(e.i + q * 3) < .06, y = e.c <= 2 ? .12 : 0; put(tr ? 'trans' : 'pole', x, y, z, yw); cols.push(solidRing(rectRing(x, z, tr ? 2.6 : .3, tr ? 1.6 : .3, yw)));
        if (pv) for (const [a, hh, sag] of [[-.65, 8.1, .5], [-.25, 8.1, .55], [.25, 8.1, .5], [.65, 8.1, .6], [-.45, 7.4, .7], [.45, 7.4, .9], [.1, 6.3, 1.1], [-.1, 6.1, 1.35]]) { const N = 7, c1 = Math.cos(yw) * a, s1 = -Math.sin(yw) * a; for (let t = 0; t < N; t++) for (const v of [t / N, (t + 1) / N]) WR.push(lerp(pv[0], x, v) + c1, hh + y - sag * 4 * v * (1 - v), lerp(pv[1], z, v) + s1); }
        for (let d = 0; d < 2; d++) if (hash(e.i + q * 7 + d) < .6) { const f = d ? 1 : -1, tx = x + o.dx * f * (6 + 9 * hash(q + d)) - o.dz * sd * 3.5, tz = z + o.dz * f * (6 + 9 * hash(q + d)) + o.dx * sd * 3.5; if (inCols(cols, tx - o.dz * sd * 2, tz + o.dx * sd * 2)) for (let t = 0; t < 5; t++) for (const v of [t / 5, (t + 1) / 5]) WR.push(lerp(x, tx, v), lerp(7.3 + y, 5.6, v) - 2 * v * (1 - v), lerp(z, tz, v)); }
        /* black bundles: three to five at uneven heights, some nearly slack, and a coil left on the pole */
        const tube = (A, B, sag, r) => { const N = 8, dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, sx = -dz / l * r, sz = dx / l * r, P = v => [lerp(A[0], B[0], v), lerp(A[1], B[1], v) - sag * 4 * v * (1 - v), lerp(A[2], B[2], v)], O = [[0, r], [1, -r * .6], [-1, -r * .6]]; for (let t = 0; t < N; t++) { const a = P(t / N), b = P((t + 1) / N); for (let i = 0; i < 3; i++) { const p = O[i], q = O[(i + 1) % 3], V = (c, o) => [c[0] + sx * o[0], c[1] + o[1], c[2] + sz * o[0]], a0 = V(a, p), a1 = V(a, q), b0 = V(b, p), b1 = V(b, q); TB.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1); } } };
        if (pv) for (let c = 0, m = 3 + (hash(e.i * 3.1 + q) * 3 | 0); c < m; c++) { const h = k => hash(e.i * 1.9 + q * 5.3 + c * 2.7 + k), a = (h(1) - .5) * .5, ya = 5.7 + c * .22 + y, c1 = Math.cos(yw) * a, s1 = -Math.sin(yw) * a; tube([pv[0] + c1, ya + h(2) * .12, pv[1] + s1], [x + c1, ya + h(3) * .12, z + s1], .35 + h(4) * h(4) * 1.1, .012 + h(5) * h(5) * .026); }
        if (hash(e.i + q * 2.3) < .45) { const R = .2 + hash(q * 1.7) * .1, yc = 4.9 + y + hash(q * 3.1) * .5, p = v => [x + o.dx * Math.sin(v) * R + o.dz * sd * .17, yc + Math.cos(v) * R, z + o.dz * Math.sin(v) * R - o.dx * sd * .17]; for (let t = 0; t < 10; t++) { const a = p(t * .6283), b = p((t + 1) * .6283); TB.push(a[0], a[1], a[2], b[0], b[1], b[2], b[0], b[1] + .035, b[2], a[0], a[1], a[2], b[0], b[1] + .035, b[2], a[0], a[1] + .035, a[2]); } }
        pv = [x, z];
      }
    }
    /* parked vehicles at the edge of side streets */
    if (e.c >= 2 && e.c <= 4 && e.len > 20 && !e.br) for (let s = 8; s < e.len - 8; s += 7) { const r = hash(e.i * 1.7 + s * 3.3), quiet = edgeZone(e).wall > .5; if (r > .3) continue; along(e, s, o); const sd = r * 50 % 1 < .5 ? 1 : -1, t = r < (quiet ? .012 : .035) ? 'cart' : r < (quiet ? .04 : .08) ? 'pauto' : r < (quiet ? .19 : .12) && e.w > 5 ? 'pcar' : ['pbike', 'pscoot', 'pmoped'][r * 90 % 3 | 0], wd = t === 'pcar' ? 1.7 : t === 'pauto' ? 1.35 : .7, off = e.w / 2 + (t === 'pcar' ? .35 : t === 'cart' ? 1.5 : .15), x = o.x - o.dz * sd * off, z = o.z + o.dx * sd * off; if (onRoad(x, z, e, .6) || inCols(cols, x, z) || (e.c <= 2 && t !== 'pauto' && t !== 'cart') || !free(x, z, wd * .55)) continue; const yw = Math.atan2(o.dx, o.dz) + (sd > 0 ? 0 : Math.PI) + (hash(s) - .5) * (wd < 1 ? .6 : .08); put(t, x, t === 'cart' ? e.c <= 2 ? KERB : KLOW : 0, z, yw, t === 'cart' ? .9 : 1, t === 'cart' ? .9 : 1, r * 1e4 | 0); if (wd < 1 || t === 'cart') softItem(t, t === 'cart' ? 'cart' : 'bike', x, z, wd, wd < 1 ? 1.8 : 2.6, yw); else solid2(cols, x, z, wd, t === 'pcar' ? 3.9 : 2.6, yw); }
  }
  yield;
  for (const [x, z, dx, dz] of kolams) { const y = groundH(x, z); if (!onRoad(x, z, null, .3) && !inCols(cols, x, z)) patchAt(x, y + .024, z, dx, dz, .62, .62, -6); }
  for (const e of EC[key] || []) {
    if (elevated(e) || e.br || e.c > 4 || e.len < 24 || !e.wd) continue; const Z = edgeZone(e), M1 = main(e), big = e.c <= 2, w0 = e.w / 2 + .04, dense = Z.wall < .5, quiet = Z.marina || Z.beach || Z.n === 'civic';
    if (M1 && e.c < 3 && e.len > 60 && hash(e.i * 9.1) < .3) { const sd = -1; along(e, e.len * .4, o); const nx = -o.dz * sd, nz = o.dx * sd, i = Math.floor(e.len * .4 / WST), wd = e.wd[1][i], c = w0 + 1.32, x = o.x + nx * c, z = o.z + nz * c; let k = wd > 1.95 && !under(x, z) && !openView(x, z, .5); for (const a of [-2.3, 0, 2.3]) for (const d of [-.5, .55]) if (k && (blockedAt(x + o.dx * a + nx * d, z + o.dz * a + nz * d) || onRoad(x + o.dx * a + nx * d, z + o.dz * a + nz * d, e, .4))) k = false; if (k && free(x, z, 1.7)) { const yw = Math.atan2(-nx, -nz); put('shelter', x, KERB + e.dy, z, yw); solid2(cols, x + nx * .5, z + nz * .5, 4.1, .14, yw); } }
    for (const sd of e.ow && big ? [-1] : [1, -1]) for (let q = 1, n = Math.floor(e.len / WST) - 1; q < n; q++) {
      const wd = e.wd[sd > 0 ? 0 : 1][q]; if (!wd) continue; const r = hash(e.i * 6.1 + q * 3.7 + sd * 1.9), r2 = hash(r * 771), k = r / (quiet ? .07 : dense ? .42 : .36); if (k > 1) continue;
      let t = dense ? k < .12 ? 'dogl' : k < .19 ? 'dog' : k < .28 ? 'bin' : k < .42 ? 'heap' : k < .5 ? 'ebox' : k < .54 ? 'cow' : k < .56 ? 'cowl' : k < .7 ? 'scrap' : k < .8 ? 'crates' : k < .88 ? 'pots' : k < .94 ? 'plate' : 'build' : k < .1 ? 'dogl' : k < .17 ? 'dog' : k < .23 ? 'bin' : k < .33 ? 'heap' : k < .39 ? 'ebox' : k < .41 ? 'cow' : k < .43 ? 'cowl' : k < .53 ? 'scrap' : k < .6 ? 'pots' : k < .68 ? 'plate' : k < .76 ? 'build' : 'pot'; if (quiet) t = k < .3 ? 'dogl' : k < .5 ? 'ebox' : k < .7 ? 'plate' : 'scrap';
      const hd = { dogl: .3, dog: .25, bin: .62, heap: .55, ebox: .3, cow: .5, cowl: .6, scrap: .4, crates: .5, pots: .4, plate: .1, build: .85, pot: .2 }[t]; if (wd < hd * 2 - .3) continue; along(e, q * WST + r2 * 1.6, o); const nx = -o.dz * sd, nz = o.dx * sd, d = w0 + wd - hd - .1, x = o.x + nx * d, z = o.z + nz * d, along1 = t === 'dog' || t === 'dogl' || t === 'cow' || t === 'cowl', yw = along1 ? Math.atan2(o.dx, o.dz) + (r2 < .5 ? 3.14 : 0) + (r2 - .5) * .5 : Math.atan2(-nx, -nz) + (t === 'heap' || t === 'scrap' ? r2 * 6 : 0), f = (FOOT[t] || .4) * .8;
      if (!free(x, z, f) || blockedAt(x, z) || onRoad(x, z, e, .5) || under(x, z) || (t === 'bin' || t === 'cow' || t === 'cowl' || t === 'build') && (blockedAt(x + o.dx * .8, z + o.dz * .8) || blockedAt(x - o.dx * .8, z - o.dz * .8))) continue; const y = wd > .3 ? (big ? KERB : KLOW) + e.dy : 0;
      if (t === 'pot') { for (let c = 0; c < 1 + (r2 * 3 | 0); c++) potted(x + o.dx * c * .42, y, z + o.dz * c * .42, hash(r2 + c)); } else if (t === 'bin' || t === 'ebox') { put(t, x, y, z, yw); solid2(cols, x, z, t === 'bin' ? 1.4 : .85, t === 'bin' ? 1.05 : .45, yw); } else if (t === 'cow' || t === 'cowl') { put(t, x, y, z, yw, .92, .92, r2 * 50 | 0); solid2(cols, x, z, .55, 2, yw); } else lay(t, x, y, z, yw, 'cart', t === 'dog' || t === 'dogl' ? .95 : t === 'build' ? .8 : t === 'crates' ? .85 : 1, r2 * 50 | 0);
      if (t === 'bin' && r2 < .6) { const a = [x + o.dx * 1.5, z + o.dz * 1.5]; if (free(a[0], a[1], .5) && !blockedAt(a[0], a[1])) put('heap', a[0], y, a[1], r2 * 9, .8); }
    }
    yield;
  }
  /* open plots: weeds, trees, a few parked things and food carts near the street */
  {
    const [ci, cj] = key.split('_').map(Number), X0 = BX[0] + ci * CH, Z0 = -(BX[1] + (cj + 1) * CH), st = 10, m = Math.floor(CH / st); let c = 0;
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
      const s = hash(ci * 71 + cj * 37 + i * 13.7 + j * 5.3), s2 = hash(s * 877), x = X0 + (i + s) * st, z = Z0 + (j + s2) * st; if (++c % 60 === 0) yield; if (s2 > .8) continue; const w = areaAt(x, z); if (w >= 0 && w !== 3 && w !== 6) continue;
      const r = nearRoad(x, z, 0, 5, 1); if (!r || r.out < 2.6 || r.out > 45 || under(x, z) || inCols(cols, x, z) || inCols(cols, x + 1.6, z) || inCols(cols, x - 1.6, z) || inCols(cols, x, z + 1.6) || inCols(cols, x, z - 1.6)) continue; const k = hash(s * 331 + s2);
      const g = kindAt(x, z); if (g === 5 || g === 1 || g === 2 || g === 8 || g === 10 || g === 7 || g === 6) { const a = land[((((Math.floor(z + BX[1]) % CH) + CH) % CH) * CH + Math.floor(x - BX[0]) % CH) * 4 + 2] / 255 * 1.5708; if (!free(x, z, 1.6)) continue;
        if (g === 5) { if (k < .75 && r.out > 4) for (let q = 0; q < 1 + (s * 3 | 0); q++) { const cx = x + Math.cos(a) * q * 2.6, cz = z + Math.sin(a) * q * 2.6; if (inCols(cols, cx, cz) || inCols(cols, cx - Math.sin(a) * 2, cz + Math.cos(a) * 2) || inCols(cols, cx + Math.sin(a) * 2, cz - Math.cos(a) * 2) || !free(cx, cz, .5) || kindAt(cx, cz) !== 5) break; put('pcar', cx, 0, cz, -a, 1, 1, k * 1e4 + q * 31 | 0); solid2(cols, cx, cz, 1.7, 3.9, -a); } }
        else if (g === 6 || g === 7) { if (k < .2) put(treeOf(k * 1e4 | 0), x, 0, z, k * 90, .7 + s * .4, .7 + s2 * .4); }
        else if (k < .2) { put(treeOf(k * 1e4 | 0), x, 0, z, k * 90, .5 + s * .35, .5 + s2 * .4); patchAt(x, .012, z, Math.cos(a), Math.sin(a), .55, .55, -4); } else if (k < .36) for (let q = 0; q < 3; q++) potted(x + Math.cos(a) * q * .42, 0, z + Math.sin(a) * q * .42, hash(k + q)); else if (k < .56) for (let q = 0; q < 1 + (s2 * 4 | 0); q++) free(x + Math.cos(a) * q * .75, z + Math.sin(a) * q * .75, .1) && bikeFits(x + Math.cos(a) * q * .75, z + Math.sin(a) * q * .75, -a) && put(q % 2 ? 'pscoot' : 'pbike', x + Math.cos(a) * q * .75, 0, z + Math.sin(a) * q * .75, -a + (q % 3 - 1) * .1, 1, 1, k * 1e3 + q * 17 | 0); else if (k < .72) lay(['chairs', 'pots', 'build', 'sacks'][k * 97 % 4 | 0], x, 0, z, -a); continue; }
      if (g === 4 && k < .34) { if (free(x, z, 1) && !openView(x, z, hash(k * 77))) put(k < .16 ? 'coco' : treeOf(k * 1e4 | 0), x, 0, z, k * 90, .8 + s * .3, .8 + s2 * .35); continue; } if (g === 4 && k > .55) continue; if (!free(x, z, .5)) continue;
      if (k < .24) openView(x, z, hash(k * 77)) || put(treeOf(k * 1e4 | 0), x, 0, z, k * 90, .45 + s * .5, .5 + s2 * .5); else if (k < .3) put(palmOf(k * 1e4 | 0), x, 0, z, k * 90, .9, .8 + s * .4); else if (k < .8) for (let q = 0; q < 1 + (s * 4 | 0); q++) put(q % 2 ? 'bush' : 'bush2', x + Math.cos(q * 2 + s * 9) * q * .9, 0, z + Math.sin(q * 2 + s * 9) * q * .9, s * 50 + q, .5 + hash(s + q) * .8, .4 + hash(s2 + q) * .7); else if (r.out < 9 && k < .9) { const y = Math.atan2(r.dx, r.dz); put(k < .84 ? 'cart' : k < .87 ? 'pauto' : 'pcar', x, 0, z, y + (s < .5 ? Math.PI : 0), k < .84 ? .9 : 1, k < .84 ? .9 : 1, s * 1e4 | 0); if (k < .84) softItem('cart', 'cart', x, z, 1.7, 2.4, y); else solid2(cols, x, z, 1.7, 3, y); }
    }
  }
  yield;
  const Tr = CITY.t[key] || []; for (let i = 0; i < Tr.length; i += 3) { const x = Tr[i] / 10, z = -Tr[i + 1] / 10, a = hash(x + z), p = Tr[i + 2] === 1; if (openView(x, z, .72 + hash(a * 51) * .28) || blockedAt(x, z)) continue; put(p ? palmOf(a * 1000 | 0) : treeOf(a * 1000 | 0), x, 0, z, a * 40, p ? .8 + a * .4 : .65 + a * .5, p ? .85 + hash(x) * .5 : .7 + hash(x) * .45); }
  const Ln = CITY.l[key] || []; for (let i = 0; i < Ln.length; i += 3) { const x = Ln[i] / 10, z = -Ln[i + 1] / 10, a = lampYaw(x, z), g = 0, nr = nearRoad(x, z, 0, 2, 0); if (nr && main(nr.e) && !nr.e.br && !['low'].includes(edgeZone(nr.e).med) && (nr.e.ow || nr.e.w > 10.5)) continue; put('lamp', x, g, z, a); put('pool', x + Math.sin(a) * 2.4, 0, z + Math.cos(a) * 2.4); }
  cols.push(...lows); clearDoors(key, items, cols, doors, (x, z) => ckey(x, z) === key ? inCols(HOUSES, x, z) : blockedAt(x, z), stilt); yield;
  yield* pruneTrees(key, items, cols, blockedAt); yield; yield* clearGates(key, items, cols, doors); yield;
  landPut(key, land);
  /* everything stands on whatever is under it */
  for (const t in FOOT) { const L = items[t]; if (L) for (let i = 0; i < L.length; i += 7) if (L[i + 1] < .2) L[i + 1] = groundH(L[i], L[i + 2]); } yield;
  /* number lists into packed arrays a slice at a time: all at once held a frame up for 20 to 80 ms */
  const pack = function* (A, T, f = 1) { const o = new T(A.length), u8 = T === Uint8Array; for (let i = 0; i < A.length;) { const e = Math.min(A.length, i + 60000); if (u8) for (; i < e; i++) { const v = A[i]; o[i] = v < 0 ? 0 : v > 1 ? 255 : v * 255; } else if (f !== 1) for (; i < e; i++) o[i] = A[i] * f; else for (; i < e; i++) o[i] = A[i]; if (i < A.length) yield; } return o; };
  const mk = (p, n, at, ix, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p instanceof Float32Array ? new THREE.BufferAttribute(p, 3) : new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.BufferAttribute(n instanceof Int8Array ? n : Int8Array.from(n, v => v * 127), 3, true)); for (const [k, a, c] of at) g.setAttribute(k, a.length !== undefined && !(a instanceof Array) ? new THREE.BufferAttribute(a, c, a instanceof Uint8Array) : new THREE.Float32BufferAttribute(a, c)); if (ix) g.setIndex(ix instanceof Array ? ix : new THREE.BufferAttribute(ix, 1)); return new THREE.Mesh(g, mat); };
  if (M.k) { const ap = yield* pack(M.p, Float32Array); yield; const an = yield* pack(M.n, Int8Array, 127), ac = yield* pack(M.c, Uint8Array); yield; const af = yield* pack(M.f, Float32Array); yield; const as = yield* pack(M.s, Float32Array); yield; const ai = yield* pack(M.iy.length ? M.ix.concat(M.iy) : M.ix, M.k > 65535 ? Uint32Array : Uint16Array), m = mk(ap, an, [['color', ac, 3], ['aF', af, 4], ['aS', as, 4]], ai, facadeFar); m.userData.nx = M.ix.length; m.userData.fine = true; m.geometry.computeBoundingBox(); m.castShadow = m.receiveShadow = true; G.add(m); FM = m; }
  yield;
  if (S.k) { const lt = []; for (let i = 0; i < S.k; i += 4) { const h = hash(S.p[i * 3] * 1.3 + S.p[i * 3 + 2] * 2.1 + S.p[i * 3 + 1] * 5.7), l = h < .3 ? .03 : .7 + h * .9; lt.push(l, l, l, l); } const m = mk(S.p, S.n, [['uv', S.u, 2], ['aLt', lt, 1]], S.ix, signMat); m.receiveShadow = true; G.add(m); }
  if (K.k) { const m = mk(K.p, K.n, [['aK', K.a, 3]], K.ix.concat(K.iy), pathMat); m.userData.nx = K.ix.length; m.userData.fine = true; m.geometry.computeBoundingBox(); m.receiveShadow = true; G.add(m); KM2 = m; }
  if (TB.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(TB, 3)); G.add(new THREE.Mesh(g, cableMat)); }
  if (WR.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(WR, 3)); G.add(new THREE.LineSegments(g, wireMat)); }
  /* parked vehicles that ended up in a traffic lane near a junction are taken away again */
  for (const t in items) if (/^p(bike|scoot|moped|car|auto)$/.test(t)) for (let L = items[t], i = 0; i < L.length; i += 7) { const r = nearRoad(L[i], L[i + 2], 0, 6, 0); if (!r || r.out > -1.1) continue; for (let c = cols.length - 1; c >= 0; c--) { const b = cols[c]; if (b.x1 - b.x0 < 4.5 && b.z1 - b.z0 < 4.5 && Math.hypot((b.x0 + b.x1) / 2 - L[i], (b.z0 + b.z1) / 2 - L[i + 2]) < .1) cols.splice(c, 1); } L[i + 4] = L[i + 5] = 0; }
  const [i, j] = key.split('_'); G.userData = { x: BX[0] + (+i + .5) * CH, z: -(BX[1] + (+j + .5) * CH), fronts: Fronts.file(FR), doors, items, fm: FM, km: typeof KM2 === 'undefined' ? null : KM2, tris: M.ix.length / 3 }; G.children.forEach(c => { c.matrixAutoUpdate = false; freeUp(c.geometry, c === FM || c === G.userData.km ? ['position'] : []); }); colliders.set(key, cols); return G;
}
/* a tree has to stand on open ground: drop any whose trunk is in a wall, a building, a carriageway, under a deck, or on top of another tree.
   Streets reach over block edges, so the blocks around are looked at too, and trees already standing there make way for walls built later */
const TreeDrop = { wall: 0, road: 0, near: 0, kept: 0 };
function* pruneTrees(key, items, cols, blockedAt) {
  let nq = 0;
  const own = (b, x, z) => Math.abs((b.x0 + b.x1) / 2 - x) < .03 && Math.abs((b.z0 + b.z1) / 2 - z) < .03 && b.x1 - b.x0 < 1.3, [ci, cj] = key.split('_').map(Number), near = [], seen = [];
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const k = (ci + i) + '_' + (cj + j), c = colliders.get(k), g = chunks.get(k); if (c && g) near.push([c, g.userData.items]); }
  const inWall = (C, x, z, r, far) => { const others = C.filter(b => x > b.x0 - 1.2 && x < b.x1 + 1.2 && z > b.z0 - 1.2 && z < b.z1 + 1.2 && (b.x1 - b.x0 > 1.3 || b.z1 - b.z0 > 1.3) && (!b.soft || b.soft.k === 'wall')); for (let q = 0; q < 7; q++) { const a = q * 1.0472, m = q < 6 ? r : 0, px = x + Math.cos(a) * m, pz = z + Math.sin(a) * m; if (inCols(others, px, pz) || far && ckey(px, pz) !== key && blockedAt(px, pz)) return true; } return false; };
  const sift = function* (its, C, test) { for (const t of TREEK) { const L = its[t]; if (!L) continue; const keep = []; for (let i = 0; i < L.length; i += 7) { if (++nq % 10 === 0) yield; const x = L[i], z = L[i + 2], why = test(x, z, (TREES[t].tr || .2) * L[i + 4] + .12); if (why) { TreeDrop[why]++; for (let k = C.length; k--;) if (own(C[k], x, z)) C.splice(k, 1); } else for (let k = 0; k < 7; k++) keep.push(L[i + k]); } its[t] = keep; } };
  yield* sift(items, cols, (x, z, r) => { const why = inWall(cols, x, z, r, true) || near.some(n => inWall(n[0], x, z, r)) ? 'wall' : onRoad(x, z, null, r - .05) || under(x, z) ? 'road' : seen.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.4) ? 'near' : ''; if (!why) { TreeDrop.kept++; seen.push([x, z]); } return why; });
  for (const [c, its] of near) yield* sift(its, c, (x, z, r) => inWall(cols, x, z, r) ? 'wall' : '');
  TreeDrop.blocks = (TreeDrop.blocks || 0) + 1;
}
function soft(cols, x, z, w, d, a, s) { const b = solidRing(rectRing(x, z, w, d, a)); b.soft = s; cols.push(b); return b; }
function solid2(cols, x, z, w, d, a) { cols.push(solidRing(rectRing(x, z, w, d, a))); }
function lampYaw(x, z) { const r = nearRoad(x, z, 0, 3, 0) || nearRoad(x, z, 0); if (!r) return 0; const px = r.e.x[r.k] + r.dx * r.t, pz = r.e.z[r.k] + r.dz * r.t; return Math.atan2(px - x, pz - z); }
let job = null, jobK = '';
function streamChunks(x, z, budget) { const r = streamCity(x, z, budget), far = budget > 100; Fronts.tick(far ? x : P.x, far ? z : P.z, budget); return r; }
function streamCity(x, z, budget) {
  const cx = Math.floor((x - BX[0]) / CH), cy = Math.floor((-z - BX[1]) / CH), r = Math.ceil(viewR / CH), need = []; const t = performance.now(), end = g => { chunks.set(jobK, g); scene.add(g); Scatter.dirty = true; sun2.shadow.needsUpdate = true; job = null; };
  const run = () => { while (job) { const q = job.next(); if (q.done) { end(q.value); break; } if (performance.now() - t > budget) return false; } return true; };
  if (job && !run()) return 1;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = (cx + i) + '_' + (cy + j), d = Math.hypot(BX[0] + (cx + i + .5) * CH - x, -(BX[1] + (cy + j + .5) * CH) - z); if (d < viewR + 120 && !chunks.has(k) && (CITY.b[k] || CITY.t[k] || CITY.l[k] || EXTRA[k] || SOLID[k] || EC[k])) need.push([d, k]); }
  need.sort((a, b) => a[0] - b[0]); let left = need.length;
  for (const [, k] of need) { if (performance.now() - t > budget) break; job = buildChunk(k); jobK = k; if (!run()) break; left--; }
  for (const [k, g] of chunks) if (Math.hypot(g.userData.x - x, g.userData.z - z) > viewR + 420) { scene.remove(g); g.children.forEach(c => c.geometry.dispose()); chunks.delete(k); colliders.delete(k); LANDR.delete(k); Scatter.dirty = true; for (const c of g.userData.fronts || []) Fronts.drop(c); }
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
/* how far a sight line gets before a wall (0..1). With heights ay, by it passes over anything lower than the line. Solids with no known height count as 9 m */
function sight(ax, az, bx, bz, ay, by) {
  let best = 1; const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), ks = new Set([ckey(ax, az), ckey(bx, bz)]), rx = bx - ax, rz = bz - az;
  for (const k of ks) for (const b of colliders.get(k) || []) { if (b.gone || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue; const q = b.p, n = q.length; for (let a = 0, c = n - 2; a < n; c = a, a += 2) { const sx = q[a] - q[c], sz = q[a + 1] - q[c + 1], d = rx * sz - rz * sx; if (Math.abs(d) < 1e-6) continue; const t = ((q[c] - ax) * sz - (q[c + 1] - az) * sx) / d, u = ((q[c] - ax) * rz - (q[c + 1] - az) * rx) / d; if (t > 0 && t < best && u >= 0 && u <= 1 && (by === undefined || ay + (by - ay) * t < (b.h === undefined ? b.soft ? 1.2 : 9 : b.h) + .8)) best = t; } }
  return best;
}


