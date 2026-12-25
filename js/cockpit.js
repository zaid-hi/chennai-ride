/* What you see from the seat: arms and hands, bars or wheel, levers, dials, mirrors. All built here in code except the
   hands, which are one small model (assets/c/hand.bin). Local axes: +z ahead, +y up, +x is the rider's LEFT. */
const Seat = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), FLIP = M4().makeScale(-1, 1, 1);
  const TM = (x, y, z, rx = 0, ry = 0, rz = 0) => M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  /* smooth curve through points, evenly paced by distance between them */
  const curve = P => { const n = P.length - 1, K = [0]; for (let i = 0; i < n; i++) K.push(K[i] + Math.sqrt(P[i].distanceTo(P[i + 1])) + 1e-6); return { getPoint(t) { let x = clamp(t, 0, 1) * n, i = Math.min(n - 1, x | 0); const u = K[i] + (x - i) * (K[i + 1] - K[i]), a = P[i], b = P[i + 1], g = i ? P[i - 1] : a.clone().multiplyScalar(2).sub(b), h = i < n - 1 ? P[i + 2] : b.clone().multiplyScalar(2).sub(a), k0 = i ? K[i - 1] : 2 * K[0] - K[1], k1 = K[i], k2 = K[i + 1], k3 = i < n - 1 ? K[i + 2] : 2 * K[n] - K[n - 1], L = (p, q, s, e) => p.clone().lerp(q, (u - s) / (e - s)), A = L(g, a, k0, k1), B = L(a, b, k1, k2), C = L(b, h, k2, k3); return L(L(A, B, k0, k2), L(B, C, k1, k3), k1, k2); } }; };
  /* a frame at p whose y axis runs along d */
  const alongY = (p, d, hint = V(0, 0, 1)) => { const y = d.clone().normalize(), x = hint.clone().cross(y); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); return M4().makeBasis(x, y, x.clone().cross(y)).setPosition(p); };

  /* ---------- shape builder: everything ends up in one mesh per moving part ---------- */
  class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.t = []; this.ix = []; this.base = M4(); this.s = {}; }
    /* c colour, r roughness, m metal, pat surface, gl lamp channel, sh 1: ignore the shadow of the vehicle's own outer body */
    set(s) { this.s = { c: '#222', r: .6, m: 0, pat: 0, gl: 0, sh: 1, ...s }; return this; }
    grid(nu, nv, f, o = {}) {
      const w = o.wrap, cols = w ? nv : nv + 1, P = [], T = [], I = [], M = o.at ? this.base.clone().multiply(o.at) : this.base, q = V(), cen = V();
      for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) { const a = f(i / nu, j / nv); q.set(a[0], a[1], a[2]).applyMatrix4(M); P.push(q.x, q.y, q.z); cen.add(q); T.push(a[3] === undefined ? i / nu * (o.len || 1) : a[3], j / nv); }
      cen.divideScalar(P.length / 3); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * cols + j, b = i * cols + (j + 1) % (w ? nv : 1e9), c = a + cols, d = b + cols; I.push(a, b, c, b, d, c); }
      const A = V(), B = V(), C = V(), G = i => V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let vol = 0; const N = new Float64Array(P.length);
      for (let i = 0; i < I.length; i += 3) { A.copy(G(I[i])); B.copy(G(I[i + 1])).sub(A); C.copy(G(I[i + 2])).sub(A); B.cross(C); vol += B.dot(A.sub(cen)); for (let k = 0; k < 3; k++) { N[I[i + k] * 3] += B.x; N[I[i + k] * 3 + 1] += B.y; N[I[i + k] * 3 + 2] += B.z; } }
      let sg = vol < 0 ? -1 : 1; if (o.face) { let d = 0; const fd = o.face.clone().transformDirection(M); for (let i = 0; i < N.length; i += 3) d += N[i] * fd.x + N[i + 1] * fd.y + N[i + 2] * fd.z; sg = d < 0 ? -1 : 1; }
      /* where a ring closes to a point, or two rows sit on each other, borrow the neighbour's direction */
      for (let i = 0; i < N.length; i += 3) { let l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (l < 1e-14) { N[i + 1] = 1; l = 1; } N[i] *= sg / l; N[i + 1] *= sg / l; N[i + 2] *= sg / l; }
      this.push(P, N, T, I, sg);
    }
    push(P, N, T, I, sg = 1) {
      const s = this.s, b = this.p.length / 3, c = lin(s.c); for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); } for (let i = 0; i < P.length / 3; i++) { this.c.push(c.r, c.g, c.b); this.m.push(s.r, s.m, s.pat, s.gl); this.t.push(T[i * 2], T[i * 2 + 1], s.sh); }
      for (let i = 0; i < I.length; i += 3) sg > 0 ? this.ix.push(b + I[i], b + I[i + 1], b + I[i + 2]) : this.ix.push(b + I[i], b + I[i + 2], b + I[i + 1]);
    }
    /* turned shape. pr: [radius, height] list, split at sharp corners */
    lathe(pr, at, seg = 20, o = {}) {
      let run = [pr[0]], L = 0; const go = r => { if (r.length > 1) this.grid(r.length - 1, seg, (u, v) => { const [R, h] = r[Math.round(u * (r.length - 1))], a = v * 6.283185; return [Math.cos(a) * R * (o.sx || 1), h, Math.sin(a) * R, h]; }, { at, wrap: true, ...o }); };
      for (let i = 1; i < pr.length; i++) { run.push(pr[i]); if (i < pr.length - 1) { const a = Math.atan2(pr[i][1] - pr[i - 1][1], pr[i][0] - pr[i - 1][0]), b = Math.atan2(pr[i + 1][1] - pr[i][1], pr[i + 1][0] - pr[i][0]); let d = Math.abs(a - b); if (d > Math.PI) d = 6.283 - d; if (d > .62) { go(run); run = [pr[i]]; } } } go(run);
    }
    /* swept tube through points. r: number, or t => [across, up] */
    tube(pts, r, o = {}) {
      const c = curve(pts), nu = o.nu || Math.max(4, pts.length * 6), nv = o.nv || 12, F = []; let N = o.up ? o.up.clone() : null, len = 0, last = null;
      for (let i = 0; i <= nu; i++) { const p = c.getPoint(i / nu), a = c.getPoint(Math.max(0, i / nu - .004)), b = c.getPoint(Math.min(1, i / nu + .004)), T = b.sub(a).normalize(); if (!N) N = Math.abs(T.y) < .9 ? V(0, 1, 0) : V(0, 0, 1); N.sub(T.clone().multiplyScalar(N.dot(T))).normalize(); if (last) len += last.distanceTo(p); last = p; F.push([p, N.clone(), T.clone().cross(N), len]); }
      const R = typeof r === 'function' ? r : () => [r, r];
      this.grid(nu, nv, (u, v) => { const [p, n, b, l] = F[Math.round(u * nu)], a = v * 6.283185, [x, y] = R(u), s = Math.sin(a) * x, k = Math.cos(a) * y; return [p.x + b.x * s + n.x * k, p.y + b.y * s + n.y * k, p.z + b.z * s + n.z * k, l]; }, { ...o, wrap: true });
      if (!o.open) for (const e of [0, nu]) { const [p, n, b, l] = F[e], [x, y] = R(e / nu), T = b.clone().cross(n).multiplyScalar(e ? -1 : 1), d = o.round ? Math.min(x, y) * .9 : 0; this.grid(d ? 4 : 1, nv, (u, v) => { const a = v * 6.283185, q = Math.sin(u * 1.5708), k = d ? Math.cos(u * 1.5708) * d : 0, w = d ? q : u; return [p.x + (b.x * Math.sin(a) * x + n.x * Math.cos(a) * y) * w - T.x * k, p.y + (b.y * Math.sin(a) * x + n.y * Math.cos(a) * y) * w - T.y * k, p.z + (b.z * Math.sin(a) * x + n.z * Math.cos(a) * y) * w - T.z * k, l]; }, { at: o.at, wrap: true, face: T.multiplyScalar(-1) }); }
    }
    /* box with rounded edges */
    box(w, h, d, r, at, k = 3) {
      const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H); const In = H.map(v => v - r), st = a => { const o = []; for (let i = 0; i <= k; i++) o.push(-In[a] - r * Math.tan((1 - i / k) * .7853982)); return [...o, ...o.map(v => -v).reverse()]; }, M = at ? this.base.clone().multiply(at) : this.base, NM = new THREE.Matrix3().getNormalMatrix(M), S = [st(0), st(1), st(2)], n2 = 2 * k + 2;
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3, P = [], N = [], T = [], I = []; for (let i = 0; i < n2; i++) for (let j = 0; j < n2; j++) { const q = [0, 0, 0]; q[a] = s * H[a]; q[b] = S[b][i]; q[c] = S[c][j]; const l = q.map((v, x) => clamp(v, -In[x], In[x])), e = V(q[0] - l[0], q[1] - l[1], q[2] - l[2]).normalize(), p = V(l[0] + e.x * r, l[1] + e.y * r, l[2] + e.z * r).applyMatrix4(M); e.applyMatrix3(NM).normalize(); P.push(p.x, p.y, p.z); N.push(e.x, e.y, e.z); T.push(q[b], q[c]); } for (let i = 0; i < n2 - 1; i++) for (let j = 0; j < n2 - 1; j++) { const p = i * n2 + j; I.push(p, p + n2, p + 1, p + 1, p + n2, p + n2 + 1); } this.push(P, N, T, I, s * (M.determinant() < 0 ? -1 : 1)); }
    }
    ball(r, at, o = {}) { const n = o.n || 8; this.grid(n, n * 2, (u, v) => { const a = u * 3.14159, b = v * 6.28318; return [Math.sin(a) * Math.cos(b) * r * (o.sx || 1), Math.cos(a) * r * (o.sy || 1), Math.sin(a) * Math.sin(b) * r * (o.sz || 1)]; }, { at, wrap: true }); }
    bolt(at, r = .0045, c = '#b9bcc0') { const o = this.s; this.set({ c, r: .28, m: 1 }); this.lathe([[0, r * .75], [r * .55, r * .75], [r * .6, r * .35], [r * .98, r * .35], [r * 1.05, r * .2], [r * 1.05, -r * .3]], at, 14); this.s = o; }
    both(f) { for (const s of [1, -1]) { this.base = s > 0 ? M4() : FLIP.clone(); f(s); } this.base = M4(); }
    mesh(mat = ckMat) { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.p, 3); F('normal', this.n, 3); F('color', this.c, 3); F('aM', this.m, 4); F('aT', this.t, 3); g.setIndex(this.ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m; }
  }

  /* ---------- surfaces ---------- */
  const cu = { uGl: { value: new THREE.Vector4() }, uDash: { value: V(0, 0, 0) }, uDashK: { value: 0 }, uLcd: { value: 1 }, uWear: { value: 0 } };
  const BUMP = `vec3 bumpN(vec3 n,vec3 p,float h){vec3 dx=dFdx(p),dy=dFdy(p);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-sign(d)*(hx*r1+hy*r2));}
  vec3 eyeW(vec3 v){return (vec4(v,0.)*viewMatrix).xyz;}`;
  const NORM = 'wn=bumpN(normalize(eyeW(normal)),eyeW(-vViewPosition),bH);';
  /* the outer body is not drawn from the seat but still throws the shadow on the road. Parts marked sh skip blockers closer than 1.7 m */
  const ownShade = (m, k) => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('D0.shadowBias', `(D0.shadowBias-.0041*${k})`).replaceAll('D1.shadowBias', `(D1.shadowBias-.0018*${k})`)); }; return m; };
  const DASHL = 'outgoingLight+=diffuseColor.rgb*vec3(.75,.88,1.)*uDashK*exp(-length(vWP-uDash)*8.);';
  const ckMat = ownShade(std({ vertexColors: true }, {
    key: 'seat', uni: cu, vhead: 'attribute vec4 aM;attribute vec3 aT;varying vec4 vM;varying vec3 vT,vL;', vert: 'vM=aM;vT=aT;vL=position;', fhead: 'uniform vec4 uGl;uniform vec3 uDash;uniform float uDashK;varying vec4 vM;varying vec3 vT,vL;' + BUMP,
    frag: `float bH=0.;pR=vM.x;pM=vM.y;int pt=int(vM.z+.5);vec2 q=vL.xz+vL.yy*vec2(.63,.41);float fw=length(fwidth(q));
    float wear=ns(q*55.)*.6+ns(q*170.)*.4;
    if(pt==1){float a=vT.x*430.,b=vT.y*40.;float k=clamp(1.6-fwidth(a)*.8,0.,1.);float d=max(abs(fract(a*.5+b*.25)-.5),abs(fract(a*.5-b*.25)-.5))*2.;d=smoothstep(.45,.75,d);bH=-d*.0006*k;diffuseColor.rgb*=1.-.45*d*k;pR=.72+wear*.15;}
    else if(pt==2){pR=.16+wear*wear*.12;float sp=h1(floor(q*2600.));diffuseColor.rgb*=.9+.35*sp*clamp(1.-fw*1400.,0.,1.);float du=(.35+.65*smoothstep(.3,.9,ns(q*24.)*.5+ns(q*420.)*.5))*.05*clamp(normalize(vWN).y+.25,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.25,.19),du);pR+=du*2.;}
    else if(pt==3){float k=clamp(1.5-fw*1500.,0.,1.);float c=ns(q*620.)*.6+ns(q*1300.)*.4;bH=c*.0003*k+ns(q*90.)*.0004;diffuseColor.rgb*=.82+.35*c*k;pR=.52+.2*wear;}
    else if(pt==4){float k=clamp(1.4-fw*1900.,0.,1.);bH=ns(q*900.)*.00005*k;pR+=wear*.18;diffuseColor.rgb*=.85+.2*wear;if(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))<.05)diffuseColor.rgb*=.4;}
    else if(pt==5){float k=clamp(1.3-fw*2600.,0.,1.);float w1=sin((q.x+q.y)*3600.)*.5+.5;diffuseColor.rgb*=.75+.35*mix(.5,w1,k)+.35*(wear-.5);bH=w1*.0002*k+ns(q*28.)*.003;pR=.95;}
    else if(pt==6){float k=clamp(1.5-fw*2100.,0.,1.);float c=ns(q*1150.);bH=c*.00011*k;diffuseColor.rgb*=.9+.18*c*k+.1*(wear-.5);float du=(.3+.7*smoothstep(.25,.9,ns(q*9.)*.45+ns(q*380.)*.55))*.07*clamp(normalize(vWN).y,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.205,.155),du*2.4);pR=clamp(pR+(wear-.5)*.1+du*1.6,.1,1.);}
    else if(pt==7){float k=clamp(1.3-fw*1700.,0.,1.);diffuseColor.rgb*=.9+.12*ns(q*900.)*k+.14*(ns(q*26.)-.5);diffuseColor.rgb=mFade(min(diffuseColor.rgb,vec3(.42)),.25);bH=ns(q*900.)*.00012*k+ns(q*vec2(34.,22.))*.0032+ns(q*vec2(70.,30.)+7.)*.0012;pR=.92;}
    else{pR+=(wear-.5)*.12*(1.-pR);}
    if(pt!=1&&pt!=7&&pt!=4&&pM<.5)diffuseColor.rgb=diffuseColor.rgb*.94+vec3(.0125,.012,.0115);pA=.82;pR=clamp(pR*(1.-uWet*.45),.06,1.);`,
    norm: NORM, last: `if(pt==4&&max(vColor.r,vColor.g)<.05)outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.6,.1))),outgoingLight,.35)*.7;${DASHL}if(vM.w>.5){float g=vM.w<1.5?uGl.x:vM.w<2.5?uGl.y:vM.w<3.5?uGl.z:uGl.w;outgoingLight+=vColor*g;}`
  }), 'vT.z');
  const hu = { ...cu };
  const handMat = side => ownShade(std({}, {
    key: 'hand', uni: { ...hu, uB: { value: Array.from({ length: 22 }, M4) } }, vhead: 'attribute vec4 aB,aW,aH,aC;uniform mat4 uB[22];varying vec4 vH;varying float vC;varying vec3 vL,vR3;', vnorm: 'vR3=normal;mat4 bM=aW.x*uB[int(aB.x+.5)]+aW.y*uB[int(aB.y+.5)]+aW.z*uB[int(aB.z+.5)]+aW.w*uB[int(aB.w+.5)];objectNormal=normalize(mat3(bM)*objectNormal);', vert: 'transformed=(bM*vec4(transformed,1.)).xyz;vH=aH;vC=aC.x*12.7;vL=position;',
    fhead: 'uniform vec3 uDash;uniform float uDashK,uSunK;varying vec4 vH;varying float vC;varying vec3 vL,vR3;' + BUMP,
    frag: `float cav=vH.x*2.-1.,nl=smoothstep(.35,.65,vH.y),pal=smoothstep(.35,.95,vH.z);vec2 q=vL.xz*vec2(1.,.8)+vL.y*vec2(.45,.7);float fw=length(fwidth(q));float k=clamp(1.5-fw*1500.,0.,1.);
    vec3 aN=abs(vR3);float my=smoothstep(.35,.65,aN.y/(aN.x+aN.y+.001));vec2 qa=vL.zy,qb=vL.xz;
    float n1=ns(q*60.),n2=ns(q*210.),n3=mix(ns(qa*1400.),ns(qb*1400.),my),n4=mix(ns(qa*640.+3.),ns(qb*640.+3.),my);
    vec3 sk=vec3(.162,.087,.054);sk*=.86+.2*n1+.16*n2;sk=mix(sk,vec3(.30,.175,.125),pal*.7);sk=mix(sk,sk*vec3(.62,.5,.46),smoothstep(-.08,-.6,cav)*.75);sk=mix(sk,sk*vec3(.78,.66,.62),smoothstep(.12,.5,cav)*.35);
    float cr=0.;if(abs(vC)<9.&&nl<.5){float e=exp(-vC*vC*.045),w=vC+(ns(vL.xy*330.)-.5)*1.5;cr=(pow(.5+.5*cos(w*2.4),4.))*e*(1.-pal*.3);sk*=1.-.3*cr*k;sk*=1.-.12*e;}
    float ve=0.;
    vec3 nc=mix(vec3(.40,.205,.15),vec3(.52,.35,.28),smoothstep(.8,1.,vH.y));diffuseColor.rgb=mix(sk*(.93+.14*n3*k),nc,nl);
    pR=mix(.58+.14*n2-.05*pal,.3,nl);pA=.75+.25*smoothstep(-.5,.05,cav);float bH=((n3*.6+n4*.4)*.00009*k-cr*.0005*k)*(1.-nl)+ve*.0009+n1*.0002;`,
    norm: NORM, last: `${DASHL}
    /* light soaking a little way round into the shadow side, as skin does */
    outgoingLight+=diffuseColor.rgb*vec3(1.,.36,.2)*directionalLights[0].color*.026*smoothstep(-.45,.1,dot(normal,directionalLights[0].direction))*smoothstep(.55,.05,dot(normal,directionalLights[0].direction))*uSunK;`
  }), '1.');
  /* what lies between the sun and the seat (roof, trees, buildings) is found on the processor for the soft skin light */
  const lcdMat = t => std({ map: t }, { key: 'lcd', uni: cu, fhead: 'uniform float uLcd;', frag: 'vec3 eC=diffuseColor.rgb;{float sm=ns(vWP.xz*31.+vWP.y*47.);diffuseColor.rgb=vec3(.006)+vec3(.016,.014,.011)*sm;pR=.09+.12*sm;}pA=.55;totalEmissiveRadiance+=eC*uLcd;', last: '{vec3 g=max(outgoingLight-totalEmissiveRadiance,0.);outgoingLight=totalEmissiveRadiance+g/(1.+max(g.r,max(g.g,g.b))*9.);}' /* a bright sky may only ever veil the screen, not cover it */ });
  /* mirrors: a real picture behind on High, else a street drawn from the light of the moment, running away from you */
  const mu = { tMir: { value: null }, uMir: { value: 0 }, uRun: { value: 0 }, uSunC: skyU.sunC };
  const mirMat = patch(new THREE.MeshBasicMaterial({}), {
    key: 'mir', basic: true, uni: mu, vhead: 'attribute vec4 aU;varying vec4 vU;', vert: 'vU=aU;', fhead: `uniform sampler2D tMir;uniform float uMir,uRun;uniform vec3 uSunC;varying vec4 vU;
    vec3 street(vec2 r){vec3 amb=uFogC*.62+uSunC*(1.-uNight)*.035+.004;float ax=abs(r.x)+1e-4;vec3 c=mix(uFogC,mix(uFogC,vec3(.32,.5,.85)*(1.-uNight),.6),smoothstep(0.,.45,r.y));
     float t=(r.x>0.?6.6:7.4)/ax,h=1.35+r.y*t,z=t+uRun,ce=floor(z/8.5)+(r.x>0.?0.:57.),H=4.5+7.*h1(vec2(ce,3.));
     if(r.y<0.&&1.35/-r.y<t){float d=1.35/-r.y,x=r.x*d;c=mix(vec3(.105,.1,.095),vec3(.3,.25,.19),smoothstep(4.2,4.8,abs(x)))*amb*1.5;c+=step(abs(x),.09)*step(.55,fract((d+uRun)/6.))*.5*amb;c=mix(c,uFogC,1.-exp(-d*.018));if(uNight>.4){vec2 g=vec2(x+2.2,d-18.);c+=vec3(1.,.8,.5)*exp(-dot(g,g)*.05)*.12;}}
     else if(h<H){vec3 a=.35+.3*cos(6.28*(h1(vec2(ce,9.))+vec3(0.,.12,.25)));vec2 w=fract(vec2(z/2.6,h/3.1));float gl=step(.25,w.x)*step(w.x,.75)*step(.3,w.y)*step(w.y,.78);a=mix(a,vec3(.06,.07,.08),gl);c=a*amb*(r.x>0.?1.5:1.05);c+=gl*uNight*step(.5,h1(floor(vec2(z/2.6,h/3.1))+ce))*vec3(.5,.33,.15);c=mix(c,uFogC,1.-exp(-t*.02));}
     if(uNight>.4){float d=distance(r*vec2(1.,1.6),vec2(-.16,-.05));c+=vec3(1.,.9,.7)*(smoothstep(.022,.008,d)*3.+.02/(1.+d*d*900.));}return c;}`,
    frag: `vec2 r=vU.xy;vec3 mc=uMir>.5?texture2D(tMir,vU.zw).rgb:street(r);diffuseColor.rgb=mc*.86;`
  });
  /* glass you look through: only the shine */
  const glassMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201, uniforms: { uSky: U.uSky, uSunD: U.uSunD, uSunC: skyU.sunC, uWet: U.uWet },
    vertexShader: 'varying vec3 p,w;void main(){p=position;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `uniform vec3 uSky,uSunD,uSunC;uniform float uWet;varying vec3 p,w;${HASH}void main(){vec3 V=normalize(w-cameraPosition);float a=1e3;for(int i=0;i<2;i++){vec2 c=p.xy-vec2(i==0?-.42:.2,.86);a=min(a,abs(length(c)-.24)-.21);}
     float film=(.35+.65*smoothstep(.0,.035,a))*(.6+.4*ns(p.xy*9.)+.35*ns(p.xy*vec2(60.,22.))),s=pow(max(dot(V,uSunD),0.),6.);float k=(.016+.03*film)*(1.-uWet*.6);gl_FragColor=vec4(uSky*.8+uSunC*(.1+1.1*s),k);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` });

  /* ---------- hands ---------- */
  let HG = null; const PAR = [1, 2, -1, 2, 2, 2, 2, 2, 7, 8, 3, 10, 11, 4, 13, 14, 5, 16, 17, 6, 19, 20];
  const load = async () => { const g = await loadMesh('assets/c/hand.bin'), u = g.userData, Q = a => a.map(q => new THREE.Quaternion(...q)); u.heads = u.heads.map(h => V(...h)); u.C = V(...u.C); for (const k of ['grip', 'rest', 'sq']) u[k] = Q(u[k]); HG = { g, u, L: g, R: null };
    const r = new THREE.BufferGeometry(); for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); for (const k of ['position', 'normal']) { const a = g.attributes[k], b = a.clone(); for (let i = 0; i < a.count; i++) b.setX(i, -a.getX(i)); r.setAttribute(k, b); } const f = a => { const o = a.slice(); for (let i = 0; i < o.length; i += 3) { o[i + 1] = a[i + 2]; o[i + 2] = a[i + 1]; } return new THREE.BufferAttribute(o, 1); };
    HG.ix = { 1: [g.index, new THREE.BufferAttribute(u.raw.l1, 1)], '-1': [f(g.index.array), f(u.raw.l1)] }; HG.R = r; g.setIndex(HG.ix[1][0]); r.setIndex(HG.ix[-1][0]); HG.R.computeBoundingSphere(); };
  const _q = new THREE.Quaternion(), _a = M4(), _b = M4(), _v = V(), _w = V(), ONE = V(1, 1, 1);
  class Hand {
    constructor(side, frame) { this.side = side; this.mat = handMat(side); this.mat.userData.o.uni.uSunK = sunK; this.m = new THREE.Mesh(side > 0 ? HG.L : HG.R, this.mat); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.matrixAutoUpdate = false; this.frame = frame; this.G = Array.from({ length: 22 }, M4); this.twist = 0; this.key = ''; this.S = HG.u; }
    /* k: 0 fingers round the grip, 1 laid over the lever, 2 lever pulled. elbow in the frame's parent space (left-hand version) */
    pose(k, elbow, twist = 0) {
      const u = this.S, F = _a.copy(this.frame); if (twist) F.multiply(_b.makeRotationX(twist)); F.multiply(_b.makeTranslation(-u.C.x, -u.C.y, -u.C.z)); this.L = this.L || M4(); this.L.copy(F); const e = _v.copy(elbow).applyMatrix4(_b.copy(F).invert()).normalize(), r0 = _w.copy(u.heads[0]).normalize(), key = [k, e.x, e.y, e.z].map(v => v.toFixed(3)).join();
      if (this.side < 0) F.premultiply(FLIP).multiply(FLIP); this.m.matrix.copy(F); this.m.matrixWorldNeedsUpdate = true; if (key === this.key) return; this.key = key;
      const arm = new THREE.Quaternion().setFromUnitVectors(r0, e), A = k < 1 ? u.grip : u.rest, B = k < 1 ? u.rest : u.sq, t = k < 1 ? k : k - 1, H = u.heads, G = this.G, U = this.mat.userData.o.uni.uB.value;
      G[2].identity(); G[0].makeRotationFromQuaternion(arm); G[1].copy(G[0]); for (let i = 3; i < 22; i++) { _q.slerpQuaternions(A[i], B[i], t); G[i].makeRotationFromQuaternion(_q); _v.copy(H[i]).applyQuaternion(_q).negate().add(H[i]); G[i].setPosition(_v); G[i].premultiply(G[PAR[i]]); }
      for (let i = 0; i < 22; i++) { U[i].copy(G[i]); if (this.side < 0) U[i].premultiply(FLIP).multiply(FLIP); }
    }
  }
  const sunK = { value: 1 };
  /* frame for a hand: bar point, bar direction (index to little finger), where the fingers point, tip forward by phi */
  const gripFrame = (p, axis, fwd, phi) => { const x = axis.clone().normalize(), z = fwd.clone().sub(x.clone().multiplyScalar(fwd.dot(x))).normalize(), y = z.clone().cross(x); return M4().makeBasis(x, y, z).setPosition(p).multiply(M4().makeRotationX(phi)); };
  return { lod(i) { if (HG && HG.lo !== i) { HG.lo = i; HG.L.setIndex(HG.ix[1][i]); HG.R.setIndex(HG.ix[-1][i]); } }, V, M4, TM, alongY, Kit, cu, ckMat, lcdMat, mu, mirMat, glassMat, load, Hand, gripFrame, sunK, FLIP, HG: () => HG };
})();

/* ---------- the three seats ---------- */
const Ride = (() => {
  const { V, M4, TM, alongY, Kit, cu, ckMat, lcdMat, mu, mirMat, glassMat, Hand, gripFrame, FLIP } = Seat;
  const RUB = { c: '#141416', r: .8, pat: 1 }, BLK = { c: '#17181a', r: .42, pat: 6 }, SAT = { c: '#1b1c1e', r: .34, m: .35, pat: 4 }, CHR = { c: '#c9ccd0', r: .13, m: 1 }, ALU = { c: '#a9adb1', r: .3, m: 1, pat: 4 }, CAB = { c: '#0e0e10', r: .5 }, VIN = { c: '#18181a', pat: 3 }, DEN = { c: '#2a3a58', pat: 5 }, SHIRT = { c: '#617688', pat: 7 };
  const quad = (mat, pts, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || [0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m; };
  /* a mirror glass: rounded outline, slightly domed. at: its face looks along +z of the matrix, up is +y. side +1 left, -1 right, 0 middle */
  const mirror = (w, h, r, at, side, zoom = 1) => {
    const n = 40, P = [0, 0, 0], U = [], I = [], u4 = (x, y) => { const hx = x / w * 2, hy = y / h * 2; U.push((side * .2 - hx * .42) * zoom, hy * .42 * h / w * zoom - .03, clamp(.5 + side * .19 * zoom - hx * .3 * zoom, 0, 1), clamp(.47 + hy * .3 * h / w * 2 * zoom, 0, 1)); }; u4(0, 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283185, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), r) + Math.pow(Math.abs(s), r), -1 / r), x = c * k * w / 2, y = s * k * h / 2; P.push(x, y, 0); u4(x, y); I.push(0, 1 + i, 1 + (i + 1) % n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); g.setIndex(I); g.applyMatrix4(at); const m = new THREE.Mesh(g, mirMat); m.frustumCulled = false; return m;
  };
  const superR = (r, a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), r) + Math.pow(Math.abs(Math.sin(a)), r), -1 / r);
  /* back shell of a mirror */
  const shell = (k, w, h, r, d, at) => { k.grid(6, 32, (u, v) => { const a = v * 6.283185, q = superR(r, a), t = u * 1.5708, s = Math.cos(t), z = Math.sin(t); return [Math.cos(a) * q * (w / 2 + .006) * (u > .99 ? 0 : s), Math.sin(a) * q * (h / 2 + .006) * (u > .99 ? 0 : s), -z * d]; }, { at, wrap: true }); k.grid(2, 32, (u, v) => { const a = v * 6.283185, q = superR(r, a), e = u < .1 ? .006 : u < .9 ? .003 : -.001; return [Math.cos(a) * q * (w / 2 + e), Math.sin(a) * q * (h / 2 + e), u < .1 ? 0 : u < .9 ? .0035 : .001]; }, { at, wrap: true, face: V(0, 0, 1) }); };
  const lookM = (p, to, up = V(0, 1, 0)) => { const z = to.clone().sub(p).normalize(), x = up.clone().cross(z).normalize(); return M4().makeBasis(x, z.clone().cross(x), z).setPosition(p); };
  /* sleeve (closed inside the cuff, so nothing shows through when the bars turn) and thigh, so there is somebody there when you look down */
  const arm = (k, el, sh, r = .053) => { k.set(SHIRT); const d = sh.clone().sub(el), a = el.clone().addScaledVector(d, -.1), n = V(.0, -.012, 0); k.tube([a, el.clone().add(n), el.clone().addScaledVector(d, .5), sh, sh.clone().add(V(-.05, -.02, -.03))], t => { const q = r * (1.02 + .12 * Math.sin(Math.min(1, t * 1.9) * 3) + (t < .035 ? .06 : 0) + .17 * Math.exp(-Math.pow((t - .17) / .11, 2))); return [q, q * .95]; }, { nu: 40, nv: 30, open: true }); k.ball(r * 1.42, TM(sh.x - .012, sh.y - .008, sh.z), { n: 14, sy: .95 }); k.set({ ...SHIRT, c: '#1c2030' }); k.grid(1, 30, (u, v) => { const T = d.clone().normalize(), x = V(0, 1, 0).cross(T).normalize(), y = T.clone().cross(x), c = v * 6.283185, q = r * 1.0 * (u ? .01 : 1); return a.clone().addScaledVector(x, Math.cos(c) * q).addScaledVector(y, Math.sin(c) * q).addScaledVector(T, u * .03).toArray(); }, { wrap: true, face: d.clone().multiplyScalar(-1) }); };
  const thigh = (k, hip, knee, foot, r = .082) => { k.set(DEN); k.tube([hip.clone().add(V(-.01, -.01, -.42)), hip.clone().add(V(-.005, 0, -.2)), hip, hip.clone().lerp(knee, .5).add(V(0, .015, 0)), knee, knee.clone().lerp(foot, .15).add(V(0, 0, .02)), knee.clone().lerp(foot, .6), foot], t => { const e = Math.max(0, (t - .28) / .72), q = e < .5 ? lerp(r * 1.12, r * .82, e * 2) : lerp(r * .82, r * .62, e * 2 - 1); return [q, q]; }, { nu: 46, nv: 20 }); };
  /* chest, back and shoulders, seen when looking down or over a shoulder. x, y, z: middle of the line between the shoulders */
  const torso = (k, x, y, z, lean = .1) => { k.set(SHIRT); const nu = 22; k.grid(nu, 40, (u, v) => { const a = v * 6.283185, t = Math.max(0, (u - .3) / .7), d = Math.min(1, u / .3), top = Math.sin(d * 1.5708), w = top * lerp(.212, .165, smooth(.1, .8, t)), dp = top * lerp(.098, .118, smooth(0, .7, t)), c = Math.cos(a), q = Math.sin(a), f = Math.pow(Math.abs(c), .8) * Math.sign(c); return [x + f * w, y + .055 - (1 - Math.cos(d * 1.5708)) * .085 - t * .46, z + q * dp + t * lean]; }, { wrap: true }); k.set({ ...SHIRT, c: '#5a3a28' }); k.tube([V(x, y + .03, z), V(x, y + .085, z + .005)], .056, { nu: 3, nv: 16 }); };
  /* shirt front, seen only when looking right down */
  const belly = (k, x, y, z) => { k.set(SHIRT); k.ball(.17, TM(x, y, z), { n: 12, sx: 1.05, sy: 1.3, sz: .75 }); };
  /* switch pod with real buttons */
  const pod = (k, GF, s) => {
    const at = m => GF.clone().multiply(m); k.set(BLK); k.box(.052, .042, .040, .009, at(TM(-.102, .001, -.003)), 4); k.set({ c: '#0a0a0b', r: .5 }); k.box(.0015, .043, .041, .0005, at(TM(-.102, .001, -.003)), 1);
    if (s > 0) { k.set({ c: '#c9ccd0', r: .4 }); k.box(.017, .006, .007, .002, at(TM(-.104, .016, -.021, .5)), 2); k.set({ c: '#2a2b2e', r: .5 }); k.box(.02, .009, .006, .002, at(TM(-.103, .004, -.024)), 2); k.set({ c: '#d8a200', r: .45, gl: 3 }); k.lathe([[0, .004], [.0055, .003], [.007, 0], [.007, -.004]], at(TM(-.106, -.010, -.022, -1.5708)), 16); }
    else { k.set({ c: '#b3150f', r: .4 }); k.box(.018, .010, .008, .003, at(TM(-.103, .013, -.022, .35)), 2); k.set({ c: '#1c1d1f', r: .45 }); k.lathe([[0, .004], [.006, .003], [.0075, 0], [.0075, -.004]], at(TM(-.103, -.006, -.023, -1.5708)), 16); }
    k.set({ c: '#e9e9e4', r: .6 }); k.box(.006, .0012, .0006, .0003, at(TM(-.092, .0125, -.0232)), 1); k.set(ALU); for (const z of [-.012, .012]) k.bolt(at(TM(-.102, -.021, z, 3.14159)), .0032);
  };
  /* one side of the bars: grip, bar end, lever perch. returns the lever as its own part */
  const barEnd = (k, GF, s, lever = true) => {
    const at = m => GF.clone().multiply(m), X = TM(0, 0, 0, 0, 0, -1.5708); k.set(RUB); const p = []; for (let i = 0; i <= 26; i++) { const h = -.072 + i / 26 * .142; p.push([.0163 + (i < 2 ? .0035 : i > 24 ? .0028 : i % 4 === 0 ? -.0006 : 0), h]); } k.lathe(p, at(X), 26); k.set({ ...SAT, r: .28 }); k.lathe([[.0148, .070], [.0155, .072], [.0155, .086], [.012, .092], [.005, .093], [.005, .090], [0, .090]], at(X), 22);
    if (!lever) return null; k.set({ ...BLK, r: .36, m: .2, pat: 4 }); k.box(.03, .032, .036, .007, at(TM(-.146, 0, .003)), 4); k.box(.024, .018, .05, .006, at(TM(-.139, -.008, .030)), 3); k.bolt(at(TM(-.134, .002, .046)), .0055); for (const y of [-.01, .01]) k.bolt(at(TM(-.146, y, .022, 1.5708)), .0034);
    const L = new Kit(); L.base = k.base.clone(); L.set({ ...ALU, c: s > 0 ? '#b4b8bc' : '#b4b8bc', r: .26 }); const o = V(-.134, -.010, .046);
    L.tube([V(0, 0, 0), V(.03, -.001, .008), V(.07, -.002, .0065), V(.12, -.002, .004), V(.17, -.002, .005), V(.198, -.002, .011)].map(q => q.applyMatrix4(TM(0, 0, 0))), t => [lerp(.0085, .0048, Math.min(1, t * 2.4)), lerp(.0062, .0068, t)], { nu: 40, nv: 14, at: at(TM(o.x, o.y, o.z)) }); L.ball(.0088, at(TM(o.x + .2, o.y - .002, o.z + .012)), { n: 8 }); L.lathe([[0, .0075], [.0105, .0075], [.0105, -.0075], [0, -.0075]], at(TM(o.x, o.y, o.z)), 18);
    const m = L.mesh(), piv = o.clone().applyMatrix4(k.base.clone().multiply(GF)), ax = V(0, 1, 0).transformDirection(k.base.clone().multiply(GF)); m.geometry.translate(-piv.x, -piv.y, -piv.z); m.position.copy(piv); m.userData = { ax, s }; return m;
  };
  /* dial face, redrawn a few times a second */
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const digit = (c, n, x, y, h, col, ghost) => { const w = h * .52, t = h * .115, S = { a: [x + t * .6, y, w - t * 1.2, t], d: [x + t * .6, y + h - t, w - t * 1.2, t], g: [x + t * .6, y + h / 2 - t / 2, w - t * 1.2, t], f: [x, y + t * .6, t, h / 2 - t * .9], b: [x + w - t, y + t * .6, t, h / 2 - t * .9], e: [x, y + h / 2 + t * .3, t, h / 2 - t * .9], c: [x + w - t, y + h / 2 + t * .3, t, h / 2 - t * .9] }; for (const k in S) { const on = n >= 0 && SEG[n].includes(k); if (!on && !ghost) continue; c.fillStyle = on ? col : ghost; c.fillRect(...S[k]); } };
  const number = (c, v, d, x, y, h, col, ghost, pad) => { const s = String(Math.max(0, Math.round(v))); for (let i = 0; i < d; i++) { const q = s[s.length - d + i]; digit(c, q === undefined ? pad ? 0 : -1 : +q, x + i * h * .68, y, h, col, ghost); } };
  const dial = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { cv, c: cv.getContext('2d'), t, key: '' }; };
  const F = (s, w = 600) => `${w} ${s}px "Anek Tamil",sans-serif`;
  const arrow = (c, x, y, s, d, on) => { c.fillStyle = on ? '#22e05a' : '#17251b'; c.beginPath(); c.moveTo(x + d * s, y); c.lineTo(x, y - s * .8); c.lineTo(x, y - s * .35); c.lineTo(x - d * s * .8, y - s * .35); c.lineTo(x - d * s * .8, y + s * .35); c.lineTo(x, y + s * .35); c.lineTo(x, y + s * .8); c.closePath(); c.fill(); };
  const gauge = (c, x, y, r, a0, a1, n, big, lab, v, col = '#e8ecee', red = 9) => { c.lineCap = 'butt'; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, B = i % big === 0, u = Math.cos(a), w = Math.sin(a), hot = i / n >= red; c.strokeStyle = hot ? '#ff4030' : col; c.lineWidth = B ? r * .028 : r * .014; c.beginPath(); c.moveTo(x + u * r, y + w * r); c.lineTo(x + u * r * (B ? .86 : .92), y + w * r * (B ? .86 : .92)); c.stroke(); if (B) { c.fillStyle = hot ? '#ff6a55' : col; c.font = F(r * .19, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab(i / big), x + u * r * .69, y + w * r * .69); } } const a = a0 + (a1 - a0) * clamp(v, 0, 1); c.strokeStyle = '#ff5a1e'; c.lineWidth = r * .045; c.beginPath(); c.moveTo(x - Math.cos(a) * r * .16, y - Math.sin(a) * r * .16); c.lineTo(x + Math.cos(a) * r * .84, y + Math.sin(a) * r * .84); c.stroke(); c.fillStyle = '#101214'; c.beginPath(); c.arc(x, y, r * .13, 0, 7); c.fill(); };
  const FACE = {
    bike(c, W, H, s) {
      c.fillStyle = '#07090a'; c.fillRect(0, 0, W, H); gauge(c, 178, 172, 140, 2.45, 5.75, 20, 2, i => i, s.rev, '#dfe6e8', .8); c.fillStyle = '#7d888c'; c.font = F(17); c.textAlign = 'center'; c.fillText('×1000 r/min', 190, 262);
      c.fillStyle = '#0d1719'; c.beginPath(); c.roundRect(330, 62, 288, 222, 16); c.fill(); number(c, s.kmh, 3, 356, 84, 116, '#f3fbff', '#132124'); c.fillStyle = '#cfe2e8'; c.font = F(26, 700); c.textAlign = 'left'; c.fillText('km/h', 352, 228); number(c, s.odo, 5, 430, 219, 25, '#a9bfc5', '#132124', true); c.font = F(18); c.fillStyle = '#7f959b'; c.fillText('km', 524, 236);
      for (let i = 0; i < 6; i++) { c.fillStyle = i < s.fuel * 6 ? s.fuel < .17 ? '#ff9a1e' : '#e6f6fb' : '#15262a'; c.fillRect(384 + i * 24, 253, 19, 17); } c.fillStyle = '#e6f6fb'; c.font = F(20, 700); c.fillText('E', 358, 263); c.fillText('F', 534, 263);
      c.fillStyle = s.gear ? '#f3fbff' : '#22e05a'; c.font = F(54, 750); c.textAlign = 'center'; c.fillText(s.gear || 'N', 590, 246); arrow(c, 356, 32, 17, -1, s.l); arrow(c, 592, 32, 17, 1, s.r); c.fillStyle = s.beam ? '#4aa3ff' : '#14202c'; c.beginPath(); c.arc(446, 32, 12, 1.57, 4.71); c.fill(); c.fillRect(452, 21, 17, 3); c.fillRect(452, 30, 17, 3); c.fillRect(452, 39, 17, 3); c.fillStyle = s.gear ? '#17251b' : '#22e05a'; c.font = F(26, 750); c.fillText('N', 510, 34);
    },
    auto(c, W, H, s) {
      c.fillStyle = '#0a0b0b'; c.fillRect(0, 0, W, H); gauge(c, 190, 178, 160, 2.36, 7.07, 16, 2, i => i * 10, s.kmh / 80, '#f0eee2', 9); c.fillStyle = '#a9a692'; c.font = F(20); c.textAlign = 'center'; c.fillText('km/h', 190, 262); c.fillStyle = '#15140f'; c.fillRect(142, 282, 96, 27); number(c, s.odo, 5, 148, 285, 20, '#f0eee2', '', true);
      arrow(c, 420, 60, 24, -1, s.l); arrow(c, 560, 60, 24, 1, s.r); gauge(c, 490, 252, 106, 3.5, 5.92, 4, 2, i => ['E', '½', 'F'][i], s.fuel, '#f0eee2', 9); c.font = F(20); c.fillStyle = '#a9a692'; c.fillText('FUEL', 490, 300); c.fillStyle = s.beam ? '#4aa3ff' : '#14202c'; c.beginPath(); c.arc(490, 60, 13, 0, 7); c.fill();
    },
    car(c, W, H, s) {
      c.fillStyle = '#060708'; c.fillRect(0, 0, W, H); gauge(c, 168, 172, 142, 2.36, 7.07, 14, 2, i => i, s.rev, '#e8ecee', .82); gauge(c, 472, 172, 142, 2.36, 7.07, 18, 2, i => i * 20, s.kmh / 180, '#e8ecee', 9); c.fillStyle = '#8b969a'; c.font = F(17); c.textAlign = 'center'; c.fillText('×1000', 168, 236); c.fillText('km/h', 472, 236);
      number(c, s.kmh, 3, 430, 252, 40, '#f3fbff', ''); arrow(c, 290, 50, 16, -1, s.l); arrow(c, 350, 50, 16, 1, s.r); for (let i = 0; i < 6; i++) { c.fillStyle = i < s.fuel * 6 ? s.fuel < .17 ? '#ff9a1e' : '#dfeef2' : '#17242a'; c.fillRect(312, 262 - i * 15, 16, 11); } c.fillStyle = '#dfeef2'; c.font = F(15, 700); c.fillText('F', 320, 172); c.fillText('E', 320, 288); c.font = F(38, 750); c.fillText(s.sp < -.2 ? 'R' : s.gear || 'N', 320, 120); c.fillStyle = s.beam ? '#4aa3ff' : '#14202c'; c.beginPath(); c.arc(320, 24, 8, 0, 7); c.fill();
    }
  };
  /* a screen quad on a plane: centre, size, facing */
  const face = (d, w, h, at) => { const m = quad(lcdMat(d.t), [[w / 2, -h / 2, 0], [-w / 2, -h / 2, 0], [-w / 2, h / 2, 0], [w / 2, h / 2, 0]].map(p => V(...p).multiply(V(-1, 1, 1)).applyMatrix4(at).toArray())); return m; };

  /* ---- motorbike ---- */
  function bike() {
    const g = new THREE.Group(), st = new THREE.Group(), pv = V(0, .985, .44), T = pv.clone().negate(); st.position.copy(pv); g.add(st);
    const Gi = V(.243, 1.052, .432), Go = V(.372, 1.036, .382), ax = Go.clone().sub(Gi).normalize(), bc = Gi.clone().addScaledVector(ax, .076), GF = gripFrame(bc, ax, V(0, 0, 1), -.14); const k = new Kit(), lv = [];
    k.both(s => {
      k.set({ ...SAT, r: .3 }); k.tube([V(0, 1.012, .474), V(.05, 1.012, .474), V(.095, 1.018, .472), V(.15, 1.052, .455), V(.2, 1.057, .447), Gi.clone().addScaledVector(ax, -.005), Go], .0112, { nu: 44, nv: 14 });
      lv.push(barEnd(k, GF, s)); pod(k, GF, s);
      /* fork cap, clamp and riser */
      k.set({ ...SAT, c: '#2a2c2f' }); k.lathe([[0, .012], [.012, .012], [.019, .009], [.0205, .004], [.0205, -.02]], alongY(V(.088, 1.0, .455), V(0, 1, -.46)), 26); k.set(CHR); k.lathe([[0, .0045], [.0075, .0045], [.009, .002], [.009, 0]], alongY(V(.088, 1.0, .455).add(V(0, .0109, -.005)), V(0, 1, -.46)), 6);
      k.set({ ...SAT, c: '#232427' }); k.box(.034, .044, .040, .007, TM(.045, .998, .472, -.42), 4); for (const z of [-.013, .013]) k.bolt(TM(.045, 1.0195, .463, -.42).multiply(TM(0, 0, z)), .0042);
      k.set({ ...SAT, c: '#1d1e20', r: .3 }); k.tube([V(.088, .985, .46), V(.088, .72, .585)], .0185, { nu: 4, nv: 18 });
      /* mirror stalk from the perch */
      const base = V(-.146, .016, .003).applyMatrix4(GF); k.set({ ...SAT, r: .3 }); k.lathe([[.0085, 0], [.0085, .012], [.006, .014], [.006, .02]], alongY(base, V(.05, 1, 0)), 6); k.tube([base, base.clone().add(V(.006, .05, .006)), base.clone().add(V(.055, .115, .03)), V(.335, 1.232, .488)], .0048, { nu: 26, nv: 10 });
      /* front indicator on a stalk */
      k.set(BLK); k.tube([V(.07, .955, .60), V(.17, .958, .61)], .008, { nv: 10 }); k.box(.062, .034, .04, .013, TM(.2, .958, .61), 4); k.set({ c: '#c65a08', r: .18, gl: s > 0 ? 1 : 2 }); k.box(.05, .024, .03, .011, TM(.2, .958, .626), 4); k.box(.05, .022, .012, .005, TM(.2, .958, .587), 3);
      /* cowl cheek beside the dials */
      k.set({ c: '#0b0c10', r: .16, pat: 2 }); k.grid(12, 10, (u, v) => { const z = lerp(.555, .735, u), y = lerp(1.066 - u * .028, .90, v), b = lerp(.118, .05, u * u); return [b + .012 * Math.sin(v * 3.14) * (1 - u * .5), y - .01 * u, z]; }, { face: V(1, .2, 0) }); k.grid(12, 6, (u, v) => { const z = lerp(.555, .735, u), y = 1.066 - u * .038, b = lerp(.118, .05, u * u); return [b * (1 - v), y + .010 * Math.sin((1 - v) * 1.57 + 1.57) * 0 + .012 * Math.sin(v * 1.5708), z]; }, { face: V(0, 1, 0) });
      /* cables: brake hose or clutch cable, throttle, wiring */
      const a = V(-.158, -.004, .02).applyMatrix4(GF), b2 = V(-.10, -.016, .012).applyMatrix4(GF); k.set({ ...CAB, r: .4 }); if (s > 0) { k.tube([a, a.clone().add(V(-.045, .012, .055)), V(.10, 1.092, .575), V(.03, 1.03, .60), V(.02, .92, .57)], .0036, { nu: 40, nv: 9 }); k.set({ c: '#0c0c0d', r: .7 }); k.tube([a.clone().add(V(.012, -.002, -.01)), a, a.clone().add(V(-.022, .006, .028))], .0062, { nv: 10 }); }
      else { k.tube([a, a.clone().add(V(-.05, .022, .06)), V(.105, 1.105, .585), V(.05, 1.04, .62), V(.045, .9, .60)], .0045, { nu: 40, nv: 9 }); k.set({ ...ALU, c: '#c2a04a' }); k.lathe([[.0068, -.004], [.0068, .012], [.0045, .014], [.0045, .02]], alongY(a, V(-.045, .02, .055)), 10); k.set({ ...CAB, r: .42 }); for (const d of [0, .010]) k.tube([b2.clone().add(V(0, -d, 0)), b2.clone().add(V(-.04, -.012 - d, .04)), V(.115, 1.052 - d, .53), V(.055, 1.0 - d, .55), V(.03, .9, .5)], .0031, { nu: 36, nv: 8 }); }
      k.set({ ...CAB, r: .75 }); k.tube([b2.clone().add(V(.004, 0, .004)), b2.clone().add(V(-.04, -.03, .015)), V(.10, 1.0, .485), V(.03, .955, .5)], .0042, { nu: 30, nv: 8 });
    });
    /* brake fluid bottle on the right */
    k.base = FLIP.clone(); { const at = m => GF.clone().multiply(m); k.set({ ...BLK, r: .3, m: .2 }); k.box(.056, .03, .044, .008, at(TM(-.158, .030, .012, -.12)), 4); k.set({ c: '#1f2023', r: .5, pat: 6 }); k.box(.059, .007, .047, .003, at(TM(-.158, .048, .0098, -.12)), 3); for (const x of [-.02, .02]) k.bolt(at(TM(-.158 + x, .052, .0092, -.12)), .003); k.set({ c: '#d9c98a', r: .1 }); k.lathe([[0, .002], [.0065, .002], [.008, .0005], [.008, -.002]], at(TM(-.158, .027, -.0115, -1.62)), 16); } k.base = M4();
    /* top clamp, lock and key */
    k.set({ ...SAT, c: '#303236', r: .38 }); k.box(.235, .02, .062, .008, TM(0, .974, .462, -.43), 4); k.box(.07, .022, .05, .009, TM(0, .974, .425, -.43), 4); k.set(CHR); k.lathe([[0, .006], [.012, .006], [.0165, .003], [.0175, 0], [.0175, -.004]], TM(0, .988, .455, -.43), 6); k.set(BLK); k.lathe([[.006, .011], [.013, .011], [.0155, .008], [.0155, -.01]], TM(0, .991, .418, -.43), 24);
    k.set({ ...ALU, r: .25 }); k.box(.011, .02, .0022, .0008, TM(0, 1.008, .4105, -.43, .5), 2); k.set({ c: '#141416', r: .45 }); k.box(.022, .024, .0075, .0035, TM(0, 1.027, .4025, -.43, .5), 4); k.set(CHR); k.tube([V(.004, 1.036, .399), V(.013, 1.030, .392), V(.012, 1.016, .392), V(.002, 1.015, .397), V(-.004, 1.026, .402), V(.004, 1.036, .399)], .0009, { nu: 26, nv: 6, open: true }); k.set({ c: '#b3261c', pat: 3, r: .5 }); k.box(.019, .042, .003, .0014, TM(.012, .994, .389, -.2, .4, .16), 3);
    /* dial housing, hood and glass rim */
    const DM = lookM(V(0, 1.092, .548), V(0, 1.5, .02)); k.set(BLK); k.box(.224, .112, .05, .034, DM.clone().multiply(TM(0, 0, -.0285)), 6); k.set({ c: '#0b0b0c', r: .25 }); k.grid(3, 48, (u, v) => { const a = v * 6.283185, r = superR(5, a), e = [.006, .0035, .0005, -.004][Math.round(u * 3)], z = [-.006, .0025, .003, -.001][Math.round(u * 3)]; return [Math.cos(a) * r * (.107 + e), Math.sin(a) * r * (.0535 + e), z]; }, { at: DM, wrap: true, face: V(0, 0, 1) }); k.set(BLK); k.grid(4, 24, (u, v) => { const x = (v - .5) * .226, b = Math.pow(Math.abs(v - .5) * 2, 3); return [x, .061 - b * .012 + u * .004, -.01 + u * .026]; }, { at: DM, face: V(0, 1, 0) });
    /* small smoked screen above the lamp */
    k.set({ c: '#0b0c10', r: .16, pat: 2 }); k.box(.12, .11, .05, .024, TM(0, .985, .70, .16), 5);
    const d = dial(640, 320), scr = face(d, .214, .107, DM); const km = k.mesh(), P = [km, scr, ...lv];
    const mir = [1, -1].map(s => { const at = lookM(V(s * .352, 1.258, .492), V(s * .12, 1.42, -.42)); const kk = new Kit(); kk.set({ ...BLK, r: .36 }); shell(kk, .132, .078, 3, .03, at); const q = mirror(.128, .074, 3, at, s); P.push(kk.mesh()); P.push(q); return q; }); for (const m of P) { if (lv.includes(m)) m.position.add(T); else m.geometry.translate(T.x, T.y, T.z); st.add(m); }
    /* fixed to the frame: tank, seat, legs, sleeves */
    const b = new Kit(), S = [[.335, .835, .055, .10], [.325, .868, .085, .10], [.29, .905, .118, .13], [.22, .932, .148, .17], [.13, .938, .156, .19], [.04, .922, .142, .18], [-.05, .888, .112, .15], [-.12, .856, .086, .12], [-.15, .838, .07, .09]], sec = t => { const x = t * (S.length - 1), i = Math.min(S.length - 2, x | 0), f = x - i, h = (a, b2, c, d2) => .5 * (2 * b2 + (c - a) * f + (2 * a - 5 * b2 + 4 * c - d2) * f * f + (3 * b2 - a - 3 * c + d2) * f * f * f); return S[0].map((_, q) => h(S[Math.max(0, i - 1)][q], S[i][q], S[i + 1][q], S[Math.min(S.length - 1, i + 2)][q])); };
    const tank = (col, a0, a1, off, pat = 2, r = .2) => { b.set({ c: col, r, pat }); b.grid(44, 36, (u, v) => { const [z, y, w, h] = sec(u), a = lerp(a0, a1, v), s = Math.sin(a), c = Math.cos(a), cr = .004 * Math.exp(-(a * a) * 60); return [Math.sign(s) * Math.pow(Math.abs(s), .82) * (w + off), y - h * (1 - Math.sign(c) * Math.pow(Math.abs(c), .72)) + off * c - cr, z]; }, { face: V(0, 1, 0) }); };
    tank('#0b0c10', -2, 2, 0, 2, .14); for (const q of [1, -1]) { tank('#a3150f', q * .80, q * .93, .0007); tank('#c9ccce', q * .955, q * .975, .0008); }
    b.set({ ...BLK, c: '#1a1b1d' }); b.box(.15, .10, .13, .02, TM(0, .845, .375), 4); b.set(CHR); b.lathe([[.030, .0078], [.034, .0085], [.0385, .006], [.0395, -.004]], TM(0, .937, .165, .04), 34); b.set({ ...SAT, c: '#3a3c40', r: .28 }); b.lathe([[0, .0085], [.029, .0085], [.0305, .0075]], TM(0, .937, .165, .04), 34); b.set({ c: '#0c0c0d', r: .4 }); b.box(.022, .002, .013, .001, TM(0, .9462, .165, .04), 2); b.set(CHR); b.lathe([[0, .0015], [.0048, .0015], [.0058, 0]], TM(0, .9465, .151, .04), 16); for (let i = 0; i < 4; i++) b.bolt(TM(Math.cos(i * 1.571 + .78) * .0345, .9445, .165 + Math.sin(i * 1.571 + .78) * .0345, .04), .0026);
    b.set(VIN); b.grid(16, 24, (u, v) => { const z = lerp(-.10, -.62, u), x = (v - .5) * 2, w = lerp(.085, .15, smooth(0, .5, u)); return [x * w, .868 - .03 * Math.sin(u * 2.2) - Math.pow(Math.abs(x), 3.4) * .06 - (u < .05 ? .02 : 0), z]; }, { face: V(0, 1, 0) });
    const EL = V(.375, 1.165, .108), SH = V(.235, 1.235, -.22); b.both(() => { arm(b, EL, SH); thigh(b, V(.12, .86, -.2), V(.245, .83, .235), V(.215, .33, .08)); }); torso(b, 0, 1.225, -.235); b.set(VIN); b.box(.25, .085, .62, .035, TM(0, .872, -.62, .05), 4); b.set({ c: '#0b0c10', r: .16, pat: 2 }); b.box(.17, .075, .34, .03, TM(0, .82, -.95, .14), 4); b.set({ c: '#8e0f0c', r: .2 }); b.box(.13, .05, .03, .012, TM(0, .845, -1.125), 3); b.set(SAT); b.both(() => b.tube([V(.12, .86, -.72), V(.145, .905, -.86), V(.125, .925, -1.06), V(0, .93, -1.12)], .011, { nu: 20, nv: 8 })); g.add(b.mesh());
    const Hs = [1, -1].map(s => { const h = new Hand(s, GF); return h; }); for (const h of Hs) { const w = new THREE.Group(); w.position.copy(T); w.add(h.m); st.add(w); }
    return { g, st, axis: V(0, .908, -.419), pv, lv, Hs, EL, d, face: FACE.bike, mir, eye: V(0, 1.475, -.25), pitch: -.205, fov: 64, dash: V(0, 1.12, .5), max: .27, k: [1, 1] };
  }

  /* ---- auto ---- */
  function auto() {
    const g = new THREE.Group(), st = new THREE.Group(), pv = V(0, .95, .72), T = pv.clone().negate(); st.position.copy(pv); g.add(st); const Y = '#d9a106', K = '#15160f', k = new Kit(), lv = [], Gi = V(.21, 1.022, .672), Go = V(.338, 1.034, .630), ax = Go.clone().sub(Gi).normalize(), bc = Gi.clone().addScaledVector(ax, .076), GF = gripFrame(bc, ax, V(0, 0, 1), -.10);
    k.both(s => { k.set({ ...SAT, r: .32 }); k.tube([V(0, 1.0, .72), V(.07, 1.002, .715), V(.15, 1.014, .69), Gi, Go], .0118, { nu: 30, nv: 12 }); const l = barEnd(k, GF, s, s > 0); if (l) lv.push(l); pod(k, GF, s); k.set({ ...CAB, r: .45 }); const a = V(-.12, -.014, .02).applyMatrix4(GF); k.tube([a, a.clone().add(V(-.04, -.03, .04)), V(.06, .94, .77), V(.03, .82, .76)], .004, { nu: 26, nv: 8 }); });
    k.set({ c: '#23241f', r: .5, pat: 6 }); k.box(.17, .085, .12, .03, TM(0, .99, .735, -.3), 6); k.set({ ...BLK, c: '#20211d' }); k.tube([V(0, .97, .735), V(0, .55, .86)], .032, { nv: 18 });
    for (const m of [k.mesh(), ...lv]) { if (lv.includes(m)) m.position.add(T); else m.geometry.translate(T.x, T.y, T.z); st.add(m); }
    const b = new Kit(), at = (x, y, z, ...r) => TM(x, y, z, ...r);
    /* shelf, face of the dash and the nose panel under the glass */
    b.set({ c: '#1b1d18', r: .55, pat: 6, sh: 0 }); const prof = [[1.045, .985], [1.03, .995], [.90, .985], [.868, .972], [.858, .94], [.862, .84], [.90, .72], [1.0, .5], [1.08, .30]]; b.grid(prof.length - 1, 24, (u, v) => { const p = prof[Math.round(u * (prof.length - 1))], x = (v - .5) * 2; return [x * .60, p[1] - .012 * x * x, p[0] - .05 * x * x]; }, { face: V(0, .6, -1) });
    b.set({ c: Y, r: .3, pat: 2, sh: 0 }); b.box(1.2, .03, .012, .005, at(0, .918, .845), 3); b.set({ c: '#0f100d', r: .6, sh: 0 }); b.box(.30, .10, .012, .012, at(-.38, .845, .852, .06), 3); b.set({ ...CHR, sh: 0 }); b.lathe([[0, .006], [.008, .006], [.009, 0]], at(-.38, .872, .843, -1.5708), 14);
    /* dial pod on the shelf */
    const DM = lookM(V(0, 1.063, .872), V(0, 1.42, .1)); b.set({ ...BLK, sh: 0 }); b.box(.246, .134, .07, .028, DM.clone().multiply(at(0, 0, -.0385)), 6); b.set({ ...CHR, r: .22, sh: 0 }); b.grid(3, 48, (u, v) => { const a = v * 6.283185, r = superR(5, a), e = [.006, .004, .001, -.003][Math.round(u * 3)], z = [-.006, .0025, .003, -.001][Math.round(u * 3)]; return [Math.cos(a) * r * (.114 + e), Math.sin(a) * r * (.057 + e), z]; }, { at: DM, wrap: true, face: V(0, 0, 1) });
    /* trip meter box with red figures */
    const MM = lookM(V(.33, 1.075, .85), V(.06, 1.42, .1)); b.set({ c: '#2b2d2a', r: .5, pat: 6, sh: 0 }); b.box(.17, .095, .07, .010, MM.clone().multiply(at(0, 0, -.037)), 4); b.set({ ...ALU, sh: 0 }); b.box(.03, .05, .03, .004, at(.33, 1.01, .89), 2);
    /* windscreen frame, pillars, header, roof */
    const WB = V(.585, .995, 1.03), WT = V(.545, 1.665, .80), W2 = V(.60, 1.0, .93); b.set({ c: K, r: .4, pat: 6, sh: 0 }); b.both(() => { b.tube([WB, WB.clone().lerp(WT, .5).add(V(.008, 0, .02)), WT], () => [.017, .024], { nu: 14, nv: 12 }); b.set({ c: Y, r: .3, pat: 2, sh: 0 }); b.tube([V(.625, .98, .95), V(.635, .82, .80), V(.64, .74, .45), V(.645, .72, .0)], () => [.016, .05], { nu: 24, nv: 14 }); b.set({ c: K, r: .4, sh: 0 }); b.tube([V(.60, 1.70, .74), V(.625, 1.62, .70), V(.64, 1.30, .58), V(.645, .78, .50)], .0145, { nu: 18, nv: 10 }); b.tube([V(.53, 1.672, .81), V(.60, 1.685, .74), V(.625, 1.69, .2), V(.625, 1.69, -.8)], .016, { nu: 10, nv: 10 }); });
    b.set({ c: K, r: .45, pat: 6, sh: 0 }); b.tube([V(-.585, .995, 1.035), V(0, .998, 1.075), V(.585, .995, 1.035)], () => [.014, .018], { nu: 18, nv: 10 }); b.tube([V(-.56, 1.672, .80), V(0, 1.685, .835), V(.56, 1.672, .80)], () => [.02, .026], { nu: 18, nv: 12 });
    b.set({ c: '#b9ae8e', pat: 7, sh: 0 }); b.grid(18, 24, (u, v) => { const x = (v - .5) * 2, z = lerp(.80, -1.25, u); return [x * .62, 1.685 + .065 * (1 - x * x) * smooth(0, .25, u) - .008 * Math.pow(Math.sin(u * 3.14159 * 3), 8), z]; }, { face: V(0, -1, 0) }); b.set({ c: K, r: .5, sh: 0 }); for (const z of [.2, -.4]) b.tube([V(-.62, 1.68, z), V(-.35, 1.728, z), V(0, 1.742, z), V(.35, 1.728, z), V(.62, 1.68, z)], .011, { nu: 20, nv: 8 });
    /* wiper */
    b.set({ c: '#0c0d0c', r: .4, sh: 0 }); b.tube([V(.02, 1.012, 1.055), V(.10, 1.22, .985), V(.17, 1.39, .925)], .0042, { nv: 8 }); b.tube([V(.075, 1.15, 1.012), V(.23, 1.55, .868)], () => [.0025, .008], { nv: 8 });
    /* marigolds along the top of the glass */
    for (let i = 0; i <= 34; i++) { const x = (i / 34 - .5) * 1.0, sag = Math.abs(Math.sin(i / 34 * 9.42)); b.set({ c: i % 3 ? '#e87b08' : '#f2b40c', r: .9, pat: 3, sh: 0 }); b.ball(.0145 + hash(i) * .003, at(x, 1.655 - sag * .05, .80 + .02 * (1 - x * x * 3)), { n: 5, sy: .8 }); }
    /* side mirrors on stalks, rear view inside */
    const mir = []; b.both(s => { b.set({ ...SAT, sh: 0 }); b.tube([V(.60, 1.10, .985), V(.69, 1.15, .99), V(.715, 1.21, .965)], .006, { nv: 9 }); }); for (const s of [1, -1]) { const m = lookM(V(s * .72, 1.285, .95), V(s * .2, 1.4, .05)); b.set({ ...BLK, sh: 0 }); shell(b, .125, .165, 3, .035, m); const q = mirror(.12, .16, 3, m, s); g.add(q); mir.push(q); }
    /* driver's seat edge, legs, sleeves */
    b.set({ ...VIN, sh: 0 }); b.box(.9, .10, .42, .04, at(0, .62, .05), 4); const EL = V(.335, 1.095, .355), SH = V(.23, 1.15, .06); b.both(() => { arm(b, EL, SH); thigh(b, V(.11, .72, .08), V(.19, .74, .52), V(.18, .26, .62)); }); torso(b, 0, 1.14, .035); b.set({ ...VIN, c: '#5b2f1c', sh: 0 }); b.box(1.16, .15, .46, .05, at(0, .62, -.86), 4); b.box(1.16, .56, .11, .05, at(0, .93, -1.10, -.14), 4); for (const x of [-.36, 0, .36]) { b.set({ c: '#3f1f12', r: .7, sh: 0 }); b.box(.012, .5, .02, .005, at(x, .94, -1.042, -.14), 2); } b.set({ c: '#c9ccd0', r: .2, m: 1, sh: 0 }); b.tube([V(-.585, .88, -.26), V(-.585, 1.03, -.26), V(-.54, 1.10, -.26), V(0, 1.115, -.26), V(.54, 1.10, -.26), V(.585, 1.03, -.26), V(.585, .88, -.26)], .013, { nu: 24, nv: 10 }); b.set({ c: K, r: .5, sh: 0 }); b.box(1.2, .42, .03, .01, at(0, .72, -.26), 2); b.set({ c: '#1b1c1a', r: .8, pat: 3, sh: 0 }); b.both(() => { b.grid(12, 8, (u, v) => { const y = lerp(1.70, .55, u), z = lerp(-.62 - .1 * Math.sin(u * 3.14159), -1.24, v); return [.632 - .02 * u, y, z]; }, { face: V(-1, 0, 0) }); b.grid(12, 8, (u, v) => { const y = lerp(1.70, .55, u), z = lerp(-.62 - .1 * Math.sin(u * 3.14159), -1.24, v); return [.64 - .02 * u, y, z]; }, { face: V(1, 0, 0) }); b.tube([V(.63, 1.69, -.62), V(.62, 1.1, -.72), V(.615, .55, -.62)], .013, { nu: 14, nv: 8 }); b.box(.42, .56, .02, .01, at(.42, 1.42, -1.235), 2); }); b.box(1.26, .16, .02, .008, at(0, 1.66, -1.235), 2); b.box(1.26, .7, .02, .008, at(0, .85, -1.24), 2); b.set({ c: '#23241f', r: .7, pat: 1, sh: 0 }); b.box(1.26, .02, 2.36, .005, at(0, .24, -.08), 2); b.grid(6, 2, (u, v) => [(v - .5) * 1.26, lerp(.90, .235, u), lerp(.90, .99, u)], { face: V(0, 0, -1) });
    const bm = b.mesh(); g.add(bm); const gl = quad(glassMat, [[-.57, 1.0, 1.03], [.57, 1.0, 1.03], [.54, 1.66, .80], [-.54, 1.66, .80]]); gl.renderOrder = 60; g.add(gl);
    const d = dial(640, 320), d2 = dial(256, 128); g.add(face(d, .226, .113, DM), face(d2, .15, .075, MM)); const Hs = [1, -1].map(s => new Hand(s, GF)); for (const h of Hs) { const w = new THREE.Group(); w.position.copy(T); w.add(h.m); st.add(w); }
    return { g, st, axis: V(0, .955, -.296), pv, lv, Hs, EL, d, d2, face: FACE.auto, mir, eye: V(0, 1.40, .08), pitch: -.10, fov: 64, dash: V(0, 1.08, .8), max: .5, k: [1, 0] };
  }

  /* ---- car: right-hand drive ---- */
  function car() {
    const g = new THREE.Group(), st = new THREE.Group(), DX = -.355, pv = V(DX, .765, .445), b = new Kit(), at = TM; st.position.copy(pv); const tilt = M4().makeRotationX(-1.5708 + .43); g.add(st); const DARK = { c: '#1c1d1f', r: .6, pat: 6, sh: 0 }, MID = { c: '#56534c', r: .8, pat: 7, sh: 0 }, RED = '#8e1a14';
    /* wheel, in its own plane: local z faces the driver */
    const wf = lookM(V(0, 0, 0), V(0, .43, -.9)), k = new Kit(), R = .183; k.set({ c: '#151517', pat: 3, sh: 0 }); k.grid(72, 16, (u, v) => { const a = u * 6.283185, c = v * 6.283185, r = .0155 + .0016 * (Math.exp(-Math.pow((Math.abs(Math.sin(a)) - .25) * 6, 2))); return [Math.cos(a) * (R + Math.cos(c) * r), Math.sin(a) * (R + Math.cos(c) * r), Math.sin(c) * r * 1.08, u * 1.15]; }, { at: wf, wrap: true });
    k.set({ ...DARK, pat: 6 }); k.grid(8, 32, (u, v) => { const a = v * 6.283185, q = superR(3, a) * Math.sin(u * 1.5708); return [Math.cos(a) * q * .078, Math.sin(a) * q * .066 - .008, -.012 + .02 * Math.cos(u * 1.5708)]; }, { at: wf, wrap: true }); for (const [x, y, w] of [[1, .012, .017], [-1, .012, .017], [0, -1, .02]]) k.tube([V(x * .055, y === -1 ? -.05 : y * .8, -.012), V(x * .12, y === -1 ? -.12 : y, -.014), V(x * R, y === -1 ? -R : y, 0)], () => [w, .009], { at: wf, nv: 12, up: V(0, 0, 1) }); k.set({ ...ALU, sh: 0 }); k.grid(1, 28, (u, v) => { const a = v * 6.283185; return [Math.cos(a) * (.018 + u * .004), Math.sin(a) * (.018 + u * .004) - .004, .0085]; }, { at: wf, wrap: true, face: V(0, 0, 1) }); st.add(k.mesh());
    b.set(DARK); b.tube([V(DX, .815, .47), V(DX, .76, .60), V(DX, .72, .72)], .042, { nv: 18 }); b.both(() => { }); for (const s of [1, -1]) b.tube([V(DX + s * .03, .80, .515), V(DX + s * .11, .82, .525), V(DX + s * .165, .835, .52)], () => [.0075, .0055], { nv: 10, round: true });
    /* dash */
    const prof = [[1.02, .905], [.98, .925], [.80, .945], [.66, .935], [.615, .915], [.60, .885], [.605, .80], [.62, .70], [.70, .58], [.78, .42]]; b.grid(prof.length - 1, 30, (u, v) => { const p = prof[Math.round(u * (prof.length - 1))], x = (v - .5) * 2; return [x * .74, p[1] - .02 * x * x * x * x, p[0] - (p[0] > .9 ? .13 : .03) * x * x]; }, { face: V(0, .6, -1) });
    b.set({ ...DARK, c: '#29292b', pat: 3 }); b.box(1.42, .012, .012, .005, at(0, .842, .598), 2); b.set({ ...ALU, r: .35, sh: 0 }); b.box(1.40, .006, .006, .002, at(0, .832, .596), 2);
    const DM = lookM(V(DX, .915, .60), V(DX, 1.2, -.06)); const hood = (k, z) => (u, v) => { const a = v * 3.14159, q = superR(3.2, a) * (k + z * .5); return [Math.cos(a) * .148 * q, Math.sin(a) * .084 * q - .012, z === 0 ? .0605 : lerp(.06, -.03, u)]; }; b.set(DARK); b.grid(8, 36, hood(1.05, .00001), { at: DM, face: V(0, 1, 0) }); b.grid(8, 36, hood(1, .00001), { at: DM, face: V(0, -1, 0) }); b.grid(1, 36, (u, v) => hood(u ? 1.05 : 1, 0)(u, v), { at: DM, face: V(0, 0, 1) }); b.box(.31, .024, .10, .009, DM.clone().multiply(at(0, -.078, .012)), 3); b.box(.262, .126, .02, .02, DM.clone().multiply(at(0, -.002, -.016)), 3);
    /* vents, middle stack, glovebox line */
    const vent = (x, y) => { b.set({ c: '#050506', r: .9, sh: 0 }); b.box(.125, .062, .01, .004, at(x, y, .597, .05), 2); b.set({ ...DARK, c: '#2c2d30' }); for (let i = 0; i < 5; i++) b.box(.116, .0035, .012, .0012, at(x, y - .022 + i * .011, .592, .5), 1); b.set({ ...ALU, r: .3, sh: 0 }); b.grid(1, 28, (u, v) => { const a = v * 6.283185, r = superR(6, a), e = u * .004; return [x + Math.cos(a) * r * (.0635 + e), y + Math.sin(a) * r * (.032 + e), .590]; }, { wrap: true, face: V(0, 0, -1) }); };
    vent(-.665, .875); vent(.075, .875); vent(-.07, .875); vent(.655, .875); b.set({ c: '#08090a', r: .08, sh: 0 }); b.box(.20, .105, .012, .008, at(.0, .775, .592, .08), 3); for (let i = 0; i < 3; i++) { b.set({ ...DARK, c: '#232427' }); b.lathe([[0, .022], [.016, .022], [.019, .018], [.021, 0]], at(-.065 + i * .065, .682, .606, -1.45), 24); b.set({ c: '#d8dadb', r: .5, sh: 0 }); b.box(.002, .009, .001, .0004, at(-.065 + i * .065, .690, .583, .12), 1); } b.set({ c: '#0c0c0d', r: .8, sh: 0 }); b.box(.40, .003, .002, .001, at(.45, .80, .598), 1); b.box(.003, .13, .002, .001, at(.25, .735, .60), 1);
    /* bonnet, seen over the dash */
    b.set({ c: RED, r: .2, pat: 2, sh: 1 }); b.grid(20, 28, (u, v) => { const x = (v - .5) * 2, z = lerp(1.0, 1.86, u) - x * x * .10 * u; return [x * lerp(.72, .62, u), .905 - .16 * u * u - .035 * u - .05 * Math.pow(Math.abs(x), 4) + .008 * Math.exp(-Math.pow((Math.abs(x) - .55) * 9, 2)), z]; }, { face: V(0, 1, 0) }); b.set({ c: '#0d0d0e', r: .6, sh: 1 }); b.box(1.36, .012, .07, .005, at(0, .905, 1.03, .1), 2); for (const x of [-.12, .45]) { b.tube([V(x, .918, 1.03), V(x - .34, .935, 1.005)], () => [.009, .005], { nv: 8 }); }
    /* pillars, header, roof lining, doors */
    b.set(MID); b.both(() => { b.tube([V(.735, .90, .96), V(.68, 1.14, .66), V(.60, 1.375, .33), V(.575, 1.415, .22)], () => [.027, .040], { nu: 22, nv: 16 }); b.tube([V(.575, 1.41, .25), V(.60, 1.425, -.2), V(.60, 1.41, -.8)], () => [.03, .035], { nu: 12, nv: 12 }); b.tube([V(.62, 1.40, -.42), V(.70, 1.1, -.45), V(.745, .85, -.46)], () => [.045, .05], { nu: 12, nv: 12 }); });
    b.set({ ...MID, c: '#a39e92' }); b.grid(10, 20, (u, v) => { const x = (v - .5) * 2; return [x * .60, 1.415 + .028 * (1 - x * x) * smooth(0, .3, u), lerp(.24, -1.24, u)]; }, { face: V(0, -1, 0) }); b.set(MID); b.tube([V(-.58, 1.412, .235), V(0, 1.425, .275), V(.58, 1.412, .235)], () => [.022, .018], { nu: 16, nv: 12 });
    for (const s of [1, -1]) { b.set({ ...MID, c: '#8f8a7e' }); b.box(.30, .012, .13, .006, at(s * .30, 1.408, .185, -.12), 3); }
    b.both(() => { b.set(DARK); b.grid(14, 10, (u, v) => { const z = lerp(.92, -1.75, u), q = [[.79, .895], [.77, .905], [.735, .90], [.715, .87], [.71, .78], [.70, .68], [.695, .67], [.695, .60], [.70, .50], [.70, .40], [.70, .3]][Math.round(v * 10)]; return [q[0], q[1], z]; }, { face: V(-1, .5, 0) }); b.set({ ...DARK, c: '#232427', pat: 3 }); b.box(.075, .035, .36, .014, at(.672, .70, .02), 4); b.set({ ...ALU, r: .25, sh: 0 }); b.box(.012, .018, .075, .005, at(.70, .80, .30), 3);
      b.set({ c: '#0b0b0c', r: .5, sh: 0 }); b.box(.012, .02, 2.55, .004, at(.752, .905, -.42), 2); });
    /* mirrors */
    const mir = [], add = (p, to, w, h, r, s, z) => { const m = lookM(p, to), q = mirror(w - .006, h - .006, r, m, s, z); g.add(q); mir.push(q); return m; }; b.set({ ...DARK, r: .4 }); shell(b, .205, .056, 5, .02, add(V(-.045, 1.322, .335), V(DX + .16, 1.27, -.4), .19, .052, 5, 0, 1.1)); b.tube([V(-.045, 1.325, .35), V(-.045, 1.35, .39)], .007, { nv: 8 });
    for (const s of [1, -1]) { b.set({ c: RED, r: .2, pat: 2, sh: 1 }); shell(b, .185, .125, 4, .075, add(V(s * .895, .985, .70), V(s * .55 + DX * .5, 1.1, -.4), .185, .125, 4, s, 1)); b.set({ c: '#0f0f10', r: .5, sh: 0 }); b.box(.12, .03, .05, .01, at(s * .79, .925, .73), 3); }
    /* floor, bulkhead, three pedals */
    b.set({ c: '#1f1f20', r: .95, pat: 7, sh: 0 }); b.box(1.44, .02, 2.8, .005, at(0, .27, -.3), 2); b.grid(6, 2, (u, v) => [(v - .5) * 1.44, lerp(.80, .27, u), lerp(.80, 1.02, u)], { face: V(0, 0, -1) }); b.set({ c: '#101011', r: .7, pat: 3, sh: 0 }); for (const x of [.13, .02, -.10]) { b.box(.055, .06, .012, .005, at(DX + x, .42, .76, .5), 2); b.tube([V(DX + x, .43, .77), V(DX + x, .62, .84)], .007, { nv: 8 }); }
    /* seat edges, legs, sleeves */
    b.set({ c: '#3a3a3e', pat: 7, sh: 0 }); for (const x of [DX, -DX]) { b.box(.50, .13, .5, .05, at(x, .46, .0, .1), 4); } b.box(.48, .62, .13, .06, at(-DX, .78, -.33, .2), 4); b.box(.25, .16, .10, .045, at(-DX, 1.17, -.42, .2), 4); b.set({ ...DARK, c: '#232427' }); b.box(.19, .10, .66, .03, at(0, .42, .1), 4); b.set({ ...VIN, sh: 0 }); b.ball(.027, at(0, .60, .27), {}); b.tube([V(0, .46, .30), V(0, .585, .272)], .009, { nv: 8 });
    for (const s of [1, -1]) { thigh(b, V(DX + s * .1, .56, -.12), V(DX + s * .185, .485, .36), V(DX + s * .14, .27, .66)); } torso(b, DX, 1.045, -.245); b.set({ c: '#3a3a3e', pat: 7, sh: 0 }); b.box(.48, .62, .12, .06, at(DX, .76, -.42, .2), 4); b.box(.25, .16, .10, .045, at(DX, 1.17, -.545, .2), 4); b.box(1.36, .16, .52, .05, at(0, .47, -1.0, .06), 4); b.box(1.36, .60, .13, .06, at(0, .79, -1.30, -.2), 4); for (const x of [.42, -.42]) b.box(.25, .13, .09, .04, at(x, 1.13, -1.40, -.2), 4); b.set({ ...DARK, c: '#232427' }); b.box(1.44, .03, .42, .01, at(0, 1.03, -1.56), 3); b.box(1.40, .7, .03, .01, at(0, .68, -1.42), 2); b.set(MID); b.both(() => { b.tube([V(.60, 1.41, -.8), V(.61, 1.38, -1.2), V(.66, 1.2, -1.52), V(.74, .95, -1.78)], () => [.05, .09], { nu: 22, nv: 14 }); }); b.tube([V(-.6, 1.40, -1.22), V(0, 1.42, -1.27), V(.6, 1.40, -1.22)], () => [.025, .03], { nu: 14, nv: 10 }); b.set({ c: RED, r: .2, pat: 2, sh: 1 }); b.grid(6, 12, (u, v) => { const x = (v - .5) * 2; return [x * .74, .955 + .02 * (1 - x * x) - .03 * u, lerp(-1.76, -2.25, u)]; }, { face: V(0, 1, 0) }); g.add(b.mesh());
    const gl = quad(glassMat, [[-.72, .92, 1.0], [.72, .92, 1.0], [.57, 1.41, .25], [-.57, 1.41, .25]]); gl.renderOrder = 60; g.add(gl);
    const d = dial(640, 320); g.add(face(d, .238, .119, DM));
    /* sleeves: a cuff with the elbow, which follows the forearm, and an upper arm stretched from there to the shoulder */
    const cf = new Kit(); cf.set(SHIRT); cf.tube([V(0, 0, .182), V(0, 0, .20), V(0, 0, .25), V(0, 0, .30)], t => { const q = t < .1 ? .0595 : .057; return [q, q]; }, { nu: 14, nv: 24, open: true }); cf.ball(.0572, at(0, 0, .30), { n: 12 }); cf.set({ ...SHIRT, c: '#1c2030' }); cf.grid(1, 24, (u, v) => { const c = v * 6.283185, q = u ? .001 : .0592; return [Math.cos(c) * q, Math.sin(c) * q, .1822 + u * .012]; }, { wrap: true, face: V(0, 0, -1) });
    const up = new Kit(); up.set(SHIRT); up.tube([V(0, 0, 0), V(0, .004, .35), V(0, .004, .7), V(0, 0, 1)], t => { const q = .0565 + .016 * t; return [q, q]; }, { nu: 16, nv: 24, open: true }); const ball = new Kit(); ball.set(SHIRT); for (const x of [.205, -.205]) ball.ball(.0755, at(DX + x, 1.05, -.235), { n: 14 }); g.add(ball.mesh()); const slv = [1, -1].map(s => { const m = [cf.mesh(), up.mesh()]; for (const q of m) { q.matrixAutoUpdate = true; g.add(q); } return { s, m, sh: V(DX + s * .205, 1.05, -.235) }; });
    /* hands at ten to two; frames are in the wheel's space, the left one is mirrored for the right */
    const a = .42, p = V(Math.cos(a) * R, Math.sin(a) * R, 0).applyMatrix4(wf); p.x = Math.abs(p.x); const tan = V(Math.sin(a), -Math.cos(a), 0).applyMatrix4(wf.clone().setPosition(0, 0, 0)); tan.x = Math.abs(tan.x); const wfN = V(0, -.43, .9).normalize(), GF = gripFrame(p, tan, wfN.clone(), -.55), Hs = [1, -1].map(s => new Hand(s, GF)); for (const h of Hs) { const w = new THREE.Group(); w.add(h.m); st.add(w); }
    return { g, st, axis: V(0, .43, -.9).normalize(), pv, lv: [], Hs, EL: V(DX + .235, .75, .085), ELw: V(.235, .75 - pv.y, .085 - pv.z), d, face: FACE.car, mir, eye: V(DX, 1.205, -.075), pitch: -.10, fov: 62, dash: V(DX, .9, .6), max: .85, k: [0, 0], wheel: 1, slv };
  }
  const make = { bike, auto, car }, made = {};

  /* ---------- running ---------- */
  const S = { on: false, cur: null, kind: '', wob: store.get('motion', !matchMedia('(prefers-reduced-motion:reduce)').matches), fuel: clamp(store.get('fuel', .8), .06, 1), odo: store.get('odo', 12480), trip: 0, gear: 0, clutch: 0, sig: 0, sigT: 0, blink: 0, f: null, vf: 0, r: 0, vr: 0, hf: 0, hr: 0, heave: 0, dive: 0, look: 0, roll: 0, rev: 0, t: 0, shift: 0 };
  const GEARS = { bike: [0, 6, 11, 17, 24, 40], auto: [0, 4, 9, 20], car: [0, 7, 14, 22, 31, 60] };
  /* small bumps of the road itself, by how rough the surface is. BUMPS can hold speed breakers: { x, z, dx, dz (along the road), w (half length), l (half width), h } */
  const rough = (x, z, a) => a ? a * ((hash2(x * .9, z * .9) - .5) * 1.5 + (hash2(x * 3.1 + 40, z * 3.1) - .5) * .5) : 0;
  const hash2 = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash(a * 1.37 + b * 57.31); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  const breaker = (x, z) => { let h = 0; for (const b of window.BUMPS || []) { const dx = x - b.x, dz = z - b.z, a = dx * b.dx + dz * b.dz, l = dx * b.dz - dz * b.dx; if (Math.abs(a) < b.w && Math.abs(l) < b.l) h = Math.max(h, b.h * .5 * (1 + Math.cos(a / b.w * 3.14159))); } return h; };
  const bumpsAt = (x, z) => breaker(x, z);
  function springs(dt, P, amp) {
    const v = Math.abs(P.sp), wb = P.kind === 'bike' ? .64 : P.kind === 'auto' ? 1 : 1.2, one = (s, key) => { const x = P.x + P.fx * wb * s, z = P.z + P.fz * wb * s; return floorAt(x, z, P.y) + rough(x, z, amp) * Math.min(1, v / 3) + breaker(x, z); }, air = P.y > floorAt(P.x, P.z, P.y) + .07;
    let hf = one(1), hr = one(-1); if (Math.abs(hf - P.y) > .5) hf = P.y; if (Math.abs(hr - P.y) > .5) hr = P.y; if (air) hf = hr = P.y - .05; if (S.f === null || Math.abs(S.f - P.y) > .6 || Math.abs(S.r - P.y) > .6) { S.f = S.hf = hf; S.r = S.hr = hr; S.vf = S.vr = 0; }
    const K = P.kind === 'car' ? 150 : 210, C = P.kind === 'car' ? 15 : 13, n = Math.max(1, Math.ceil(dt / .009)), d = dt / n, uf = clamp((hf - S.hf) / dt, -2.2, 2.2), ur = clamp((hr - S.hr) / dt, -2.2, 2.2);
    for (let i = 0; i < n; i++) { const a = (i + 1) / n, tf = lerp(S.hf, hf, a), tr = lerp(S.hr, hr, a); S.vf += ((tf - S.f) * K - (S.vf - uf * .8) * C) * d; S.f += S.vf * d; S.vr += ((tr - S.r) * K - (S.vr - ur * .8) * C) * d; S.r += S.vr * d; } S.hf = hf; S.hr = hr;
    S.f = clamp(S.f, P.y - .16, P.y + .22); S.r = clamp(S.r, P.y - .16, P.y + .22); return { up: clamp((S.f + S.r) / 2 - P.y, -.12, .12), tip: clamp(Math.atan2(S.r - S.f, wb * 2), -.13, .13) };
  }
  const FWD = V(0, 0, 1), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _p = V(), _p2 = V();
  /* mirrors: one small picture looking back, shared by all of them */
  const back = { cam: new THREE.PerspectiveCamera(46, 2, .3, 4000), rt: null, n: 0, far: 130, w: 384, aa: 0 };
  function mirrorShot(P) {
    if (!back.rt) { back.rt = new THREE.WebGLRenderTarget(back.w, back.w / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: back.aa, stencilBuffer: true }); mu.tMir.value = back.rt.texture; }
    const c = back.cam, y = P.kind === 'bike' ? 1.3 : 1.25; c.position.set(P.x - P.fx * (P.kind === 'car' ? 2.1 : 1.3), P.y + y, P.z - P.fz * (P.kind === 'car' ? 2.1 : 1.3)); c.up.set(0, 1, 0); c.lookAt(c.position.x - P.fx * 10, c.position.y - .3, c.position.z - P.fz * 10); c.updateMatrixWorld();
    const off = []; for (const q of chunks.values()) if (q.visible && Math.hypot(q.userData.x - P.x, q.userData.z - P.z) > back.far) { q.visible = false; off.push(q); } S.cur.g.visible = false; const A = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping, up0 = U.uPost.value, ry = W.uRY.value.y; W.uRY.value.y = 0; U.uPost.value = 0; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(back.rt); Mirror.small(true); renderer.render(scene, c); Mirror.small(false); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = A; renderer.toneMapping = tm; U.uPost.value = up0; W.uRY.value.y = ry; for (const q of off) q.visible = true; S.cur.g.visible = true;
  }
  /* runs right before the picture is made */
  const Shot = Post.render; Post.render = function () { if (S.on && S.cur && tier === 'High' && back.n++ % 5 === 0) mirrorShot(P); Shot.call(Post); };
  function seat(kind) { if (!made[kind]) { made[kind] = make[kind](); scene.add(made[kind].g); made[kind].g.visible = false; made[kind].g.traverse(o => { if (o.isMesh) o.castShadow = false; }); } return made[kind]; }
  function signal(d) { S.sig = S.sig === d ? 0 : d; S.sigT = 0; S.blink = 0; S.turned = P.yaw; }
  function update(dt, P, on, thr) {
    const v = Math.abs(P.sp), G = GEARS[P.kind], bk = P.kind === 'bike'; S.t += dt;
    /* gears, revs, fuel, distance: these run whichever view is on */
    let gr = S.gear || 1; if (gr < G.length - 1 && v > G[gr] + .6) gr++; else if (gr > 1 && v < G[gr - 1] - 1) gr--; if (v < .4 && !thr) gr = 0; else if (v < .4) gr = 1; if (gr !== S.gear) { if (gr && S.gear) S.shift = .34; S.gear = gr; } S.shift = Math.max(0, S.shift - dt); const f = gr ? clamp((v - G[gr - 1]) / (G[gr] - G[gr - 1]), 0, 1) : 0; S.rev = lerp(S.rev, clamp(.13 + f * .5 * (gr > 1 ? .75 : 1) + (gr > 1 ? .16 : 0) + thr * .1 - (S.shift > .1 ? .14 : 0), .1, 1), Math.min(1, dt * 9));
    const cl = S.shift > .08 || (v < 1.2 && gr && !thr) ? 1 : 0; S.clutch = lerp(S.clutch, cl, Math.min(1, dt * (cl ? 13 : 7))); S.odo += v * dt / 1000; S.trip += v * dt / 1000; S.fuel -= v * dt / 1000 / 160; if (S.fuel < .05) { S.fuel = 1; toast('Tank filled up'); } if ((S.sv = (S.sv || 0) - dt) < 0) { S.sv = 6; store.set('fuel', +S.fuel.toFixed(4)); store.set('odo', +S.odo.toFixed(2)); }
    if (S.sig) { const a = S.blink; S.blink = (S.blink + dt * 1.45) % 1; if ((a < .5) !== (S.blink < .5) || S.sigT === 0) Snd.tone([a < .5 ? 1900 : 1500], .02, .025, 'square'); S.sigT += dt; let t = P.yaw - S.turned; t = Math.atan2(Math.sin(t), Math.cos(t)) * S.sig; if (t > .9) S.near = 1; if (S.near && Math.abs(P.steer) < .15 || S.sigT > 25) { S.sig = 0; S.near = 0; } }
    const lit = S.sig && S.blink < .5 ? S.sig : 0, nt = U.uNight.value; cu.uGl.value.set(lit > 0 ? 3.5 : 0, lit < 0 ? 3.5 : 0, nt * .5, 0); cu.uLcd.value = lerp(1.1, .42, nt); cu.uDashK.value = nt * .05; mu.uRun.value += P.sp * dt * -1; mu.uMir.value = tier === 'High' ? 1 : 0; S.on = on;
    const lo = tier === 'Low' ? 1 : 0; Seat.lod(lo);
    if (S.cur && (S.kind !== P.kind || !on)) S.cur.g.visible = false; if (!on) { S.f = null; return; } const Z = S.cur = seat(S.kind = P.kind); Z.g.visible = true;
    /* ground under the wheels */
    if ((S.rt = (S.rt || 0) - dt) < 0) { S.rt = .15; const r = nearRoad(P.x, P.z, P.y); S.amp = P.y > .6 ? .006 : !r || r.out > 1.9 ? .05 : [.006, .007, .009, .013, .02, .032][r.e.c] || .02; } S.am = lerp(S.am || 0, S.amp, Math.min(1, dt * 3)); const w = springs(dt, P, S.am), wk = S.wob ? 1 : .35;
    S.dive = lerp(S.dive, clamp((P.acc || 0) * (bk ? -.0052 : -.0034), -.04, .062), Math.min(1, dt * 7)); const buzz = S.wob ? Math.sin(S.t * (60 + S.rev * 90)) * .00045 * (bk ? 1 : P.kind === 'auto' ? 1.5 : .12) * (1.2 - Math.min(1, v / 18)) : 0;
    Z.g.position.set(P.x, P.y + w.up * wk + buzz, P.z); const ln = P.lean * (S.wob ? 1 : .45); S.tilt = (P.pitch || 0) + w.tip * wk + S.dive * wk; Z.g.quaternion.setFromEuler(_e.set(S.tilt, P.yaw, ln));
    /* bars or wheel. At speed a bike is steered by leaning, so the bars barely move */
    const ang = P.steer * Z.max / (Z.wheel ? 1 + v * .035 : 1 + v * .16); S.ang = lerp(S.ang || 0, ang, Math.min(1, dt * 11)); Z.st.quaternion.setFromAxisAngle(Z.axis, S.ang * (Z.wheel ? 1 : 1));
    const br = P.br || 0, L = Z.k[0] ? 1 + S.clutch : 0, R = Z.k[1] ? 1 + br : 0; Z.lv.forEach((m, i) => { const q = i ? br : S.clutch; m.quaternion.setFromAxisAngle(m.userData.ax, (m.userData.s > 0 ? 1 : -1) * q * .105); });
    _qa.copy(Z.st.quaternion).invert(); Z.Hs.forEach((h, i) => { const s = i ? -1 : 1; _p.copy(Z.ELw || Z.EL); if (!Z.ELw) _p.x *= s; else _p.x *= s; if (Z.ELw) _p.applyQuaternion(_qa); else _p.sub(Z.pv).applyQuaternion(_qa).add(Z.pv); _p.x *= s; h.pose(i ? R : L, _p, i && !Z.wheel ? -.16 * (P.th || 0) * (1 - br) : 0); });
    if (Z.slv) for (const { s, m, sh } of Z.slv) { const h = _p.setFromMatrixPosition(Z.Hs[s > 0 ? 0 : 1].m.matrix).applyQuaternion(Z.st.quaternion).add(Z.pv), d = _p2.set(Z.EL.x - Z.pv.x, 0, 0).setX(Z.pv.x + (Z.EL.x - Z.pv.x) * s).setY(Z.EL.y).setZ(Z.EL.z).sub(h).normalize(); m[0].position.copy(h); m[0].quaternion.setFromUnitVectors(FWD, d); m[1].position.copy(h).addScaledVector(d, .30); d.copy(sh).sub(m[1].position); m[1].scale.z = d.length(); m[1].quaternion.setFromUnitVectors(FWD, d.normalize()); }
    cu.uDash.value.copy(Z.dash).applyMatrix4(Z.g.matrixWorld);
    /* dials */
    if ((S.dt = (S.dt || 0) - dt) < 0) { S.dt = tier === 'Low' ? .1 : .045; const s = { rev: S.rev, kmh: Math.round(v * 3.6), odo: S.odo, fuel: S.fuel, gear: S.gear, l: lit > 0, r: lit < 0, beam: U.uHead.value > .3, sp: P.sp }, d = Z.d, key = [s.kmh, s.rev.toFixed(2), s.odo | 0, s.fuel.toFixed(2), s.gear, s.l, s.r, s.beam].join(); if (key !== d.key) { d.key = key; Z.face(d.c, 640, 320, s); d.t.needsUpdate = true; } if (Z.d2) { const e = Z.d2, q = S.trip.toFixed(1); if (q !== e.key) { e.key = q; const c = e.c; c.fillStyle = '#120404'; c.fillRect(0, 0, 256, 128); const n = Math.round(S.trip * 10); number(c, n, 4, 40, 26, 62, '#ff3a22', '#2a0a08', true); c.fillStyle = '#ff3a22'; c.fillRect(158, 82, 7, 7); c.font = F(20, 650); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('TRIP KM', 88, 110); e.t.needsUpdate = true; } } }
  }
  /* the eye. Half the lean, a softened share of the bumps, and a glance into the corner. With movement off it stays level */
  function eye(dt, P, cam, orb, shake) {
    const Z = S.cur, m = S.wob ? 1 : 0, v = Math.abs(P.sp), bk = P.kind === 'bike', asp = cam.aspect; Z.g.updateMatrixWorld(true);
    S.look = lerp(S.look, m * P.steer * Math.min(1, v / 7) * (bk ? .15 : .10), Math.min(1, dt * 3.2)); S.roll = lerp(S.roll, m * P.lean * (bk ? .42 : .2), Math.min(1, dt * 6)); S.hy = lerp(S.hy === undefined || Math.abs(S.hy - P.y) > .6 ? P.y : S.hy, P.y, Math.min(1, dt * 14)); S.hy = clamp(S.hy, P.y - .06, P.y + .06); const up = Z.g.position.y - P.y; S.hu = lerp(S.hu || 0, up * .62 * m, Math.min(1, dt * 16));
    /* tall phone screens need a wider lens, and buttons along the bottom push the picture up */
    const wide = asp < 1.25 ? clamp((1.25 - asp) * 38, 0, 27) : 0, tb = S.pad || 0, fov = Z.fov + wide + (m ? Math.min(13, v * .42) : Math.min(5, v * .16)); cam.fov = lerp(cam.fov, fov, S.fresh ? 1 : Math.min(1, dt * 4)); S.fresh = 0;
    _p.copy(Z.eye); /* the head goes along with the body when it tips, all but the last bit, so the arms never swing away from it */ { const q = S.tilt - clamp(S.tilt, -.03, .03), c = Math.cos(q), n = Math.sin(q), y = _p.y; _p.y = y * c - _p.z * n; _p.z = y * n + _p.z * c; } const ld = -S.dive * .35 * m; _p.z += clamp((P.acc || 0) * -.0022, -.012, .022) * m; const yaw = P.yaw + orb.a + S.look; const ex = _p.x - Math.sin(P.lean) * _p.y * (bk ? .94 : .3) * (m ? 1 : .45) * 1, fx = P.fx, fz = P.fz; cam.position.set(P.x + fz * ex + fx * _p.z, S.hy + S.hu + _p.y * Math.cos(P.lean * .8) + (Math.random() - .5) * shake * .10 * m, P.z - fx * ex + fz * _p.z);
    const pt = Z.pitch - tb * .55 - wide * .0035 - Math.min(orb.b, .78) * .9 + (P.pitch || 0) * -.0 - (P.pitch || 0) * .8 + ld - S.dive * .25 * m; _e.set(clamp(pt, -1.25, .9), yaw + Math.PI, 0); cam.quaternion.setFromEuler(_e); cam.rotateZ(S.roll * -1);
  }
  return { S, update, eye, signal, seat, back, made, FACE, setWob(on) { S.wob = on; store.set('motion', on); } };
})();
