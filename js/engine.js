/* The renderer: textures, light, haze, shadows, sky, film look and quality levels. No city knowledge in here. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const lin = h => new THREE.Color(h);
const $ = id => document.getElementById(id), esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k, d) { try { const v = localStorage.getItem('chennai-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('chennai-' + k, JSON.stringify(v)); } catch (e) { } } };

/* ---------- quality ---------- */
const PHONE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
const TIERS = {
  Low: { dpr: 1, post: false, msaa: 0, ao: 0, shadow: 1024, far: false, refl: 0, view: 430, trees: 45, crowd: .5 },
  Medium: { dpr: 1, post: true, msaa: 4, ao: 8, shadow: 2048, far: true, refl: .34, reflSkip: true, reflFar: 170, view: 620, trees: 75, crowd: .8 },
  High: { dpr: 1.5, post: true, msaa: 4, ao: 12, shadow: 2048, far: true, refl: .5, reflFar: 260, view: 850, trees: 110, crowd: 1 }
};
let quality = store.get('quality', 'Auto'), tier = PHONE ? 'Low' : 'High';
if (TIERS[quality]) tier = quality;
let Q = TIERS[tier], viewR = Q.view;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, powerPreference: 'high-performance' });
const GPU = (() => { try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch (e) { return ''; } })();
if (quality === 'Auto' && !PHONE && /Intel|SwiftShader|Basic Render|Mali|Adreno|Vega \d |Radeon\(TM\) Graphics/i.test(GPU)) { tier = /SwiftShader|Basic Render|Mali|Adreno/i.test(GPU) ? 'Low' : 'Medium'; Q = TIERS[tier]; viewR = Q.view; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .18, 4000);

/* ---------- loading ---------- */
const Load = { n: 0, t: 0, on: null, step() { this.n++; if (this.on) this.on(this.n / this.t); }, wrap(p) { this.t++; return p.then(v => { this.step(); return v; }); } };
/* a dropped download gets three more tries */
const retry = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n) throw e; await new Promise(r => setTimeout(r, 500 * 2 ** i)); } };
const img = url => Load.wrap(retry(() => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + url)); i.src = url; })));
function tex2(i, srgb, wrap = true) { const t = new THREE.Texture(i); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = PHONE ? 2 : 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
/* cut images (or cells of a sheet) into one array texture */
function layers(list, size, srgb) {
  const n = list.reduce((a, l) => a + l.c * l.r, 0), out = new Uint8Array(size * size * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; let k = 0;
  for (const { i, c: nc, r } of list) { const w = i.width / nc, h = i.height / r; for (let y = 0; y < r; y++) for (let x = 0; x < nc; x++) { c.drawImage(i, x * w, y * h, w, h, 0, 0, size, size); out.set(c.getImageData(0, 0, size, size).data, size * size * 4 * k++); } }
  const t = new THREE.DataArrayTexture(out, size, size, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PHONE ? 2 : 8; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;
}
/* small binary mesh files: gzip( header length, json header, arrays ) */
const loadMesh = url => Load.wrap(retry(async () => {
  const r = await fetch(url); if (!r.ok) throw new Error('Could not load ' + url); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), g = new THREE.BufferGeometry(); g.userData = h.m; g.userData.raw = {};
  for (const [k, T, size, c, norm, o] of h.a) {
    let a = new (window[T])(b, 4 + n + o, size); if (k === 'index') { g.setIndex(new THREE.BufferAttribute(a, 1)); continue; }
    if (k === 'position') { const p = new Float32Array(size / c * 3), s = h.m.s / 32767, m = h.m.c; for (let i = 0, j = 0; i < size; i += c, j += 3) for (let q = 0; q < 3; q++) p[j + q] = a[i + q] * s + m[q]; g.setAttribute(k, new THREE.BufferAttribute(p, 3)); }
    else if (k[0] === '_') g.userData.raw[k.slice(1)] = a; else g.setAttribute(k, new THREE.BufferAttribute(a, c, !!norm));
  } return g;
}));

/* ---------- shared look: haze, headlights, night, wetness, two shadow maps ---------- */
const U = { uT: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uHP: { value: new THREE.Vector3() }, uHD: { value: new THREE.Vector3(0, 0, 1) }, uHead: { value: 0 }, uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Vector4(.0014, 900, .004, 0) }, uFogC: { value: new THREE.Color() }, uFogS: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uExp: { value: 1 }, uPost: { value: 0 } };
const T = { G: { value: null }, GN: { value: null }, W: { value: null }, WN: { value: null }, F: { value: null }, FN: { value: null }, FM: { value: null } };
const HASH = `float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`;
const HAZE = `uniform vec4 uFog;uniform vec3 uFogC,uFogS,uSunD;
vec3 haze(vec3 c,vec3 wp){vec3 d=wp-cameraPosition;float l=length(d);vec3 v=d/max(l,.001);float f=1.-exp(-pow(l*uFog.x,1.3));f*=exp(-max(wp.y,0.)*uFog.z);f=max(f,smoothstep(uFog.y*.72,uFog.y,l));
float s=max(dot(v,uSunD),0.);return mix(c,mix(uFogC,uFogS,pow(s,4.)*.75),f);}`;
/* film look: used by the last pass, or straight in the materials on the lowest setting */
const FILM = `
vec3 agxC(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 film(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
  c=clamp((log2(max(c,1e-6))+12.47393)/(4.026069+12.47393),0.,1.);c=agxC(c);
  float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.32))*1.08;l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.22;
  c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
  return clamp(pow(max(c,0.),vec3(2.2)),0.,1.);}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', FILM + '\nvec3 CustomToneMapping(vec3 color){return film(color*toneMappingExposure);}');
{
  const c = THREE.ShaderChunk.lights_fragment_begin, a = c.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = c.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  THREE.ShaderChunk.lights_fragment_begin = c.slice(0, a) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[0], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){ DirectionalLightShadow D0=directionalLightShadows[0]; vec3 q0=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w; vec2 e0=abs(q0.xy-.5)*2.; float k0=max(e0.x,e0.y), s0=1.;
    if(k0<1.) s0=getShadow(directionalShadowMap[0],D0.shadowMapSize,D0.shadowIntensity,D0.shadowBias,D0.shadowRadius,vDirectionalShadowCoord[0]);
    #if NUM_DIR_LIGHT_SHADOWS > 1
    if(k0>.84){ DirectionalLightShadow D1=directionalLightShadows[1]; s0=mix(s0,getShadow(directionalShadowMap[1],D1.shadowMapSize,D1.shadowIntensity,D1.shadowBias,D1.shadowRadius,vDirectionalShadowCoord[1]),smoothstep(.84,.98,k0)); }
    #else
    s0=mix(s0,1.,smoothstep(.8,1.,k0));
    #endif
    directLight.color*=s0; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + c.slice(b);
}
/* o: vhead, vert, fhead, frag (colour; may set pR rough, pM metal, pA ambient), norm (sets vec3 wn), last, tex [names], basic */
function patch(mat, o = {}) {
  mat.fog = false; mat.userData.o = o; const tx = o.tex || [];
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uni || {}); for (const k of tx) s.uniforms['t' + k] = T[k];
    s.vertexShader = 'uniform float uT;varying vec3 vWP;varying vec3 vWN;' + (o.vhead || '') + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vnorm || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq=vec4(transformed,1.);vec3 wnn=vec3(0.,1.,0.);
        ${o.basic ? '' : 'wnn=objectNormal;'}
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;wnn=mat3(instanceMatrix)*wnn;
        #endif
        vWP=(modelMatrix*wq).xyz;vWN=mat3(modelMatrix)*wnn;`);
    s.fragmentShader = `uniform float uPost,uT,uNight,uWet,uHead;uniform vec3 uHP,uHD,uSky;varying vec3 vWP;varying vec3 vWN;${tx.map(k => `uniform sampler2DArray t${k};`).join('')}${HASH}${HAZE}
      vec3 headL(vec3 p){vec3 d=p-uHP;float l=length(d);float c=dot(d/l,uHD);return vec3(1.,.9,.72)*uHead*pow(smoothstep(.72,1.,c),2.2)*2.1/(1.+l*l*.004)*smoothstep(80.,20.,l);}
      vec3 streetL(vec3 p,vec3 n){return vec3(.98,.77,.53)*smoothstep(.45,1.,uNight)*(.05+.2*exp(-max(p.y,0.)*.16)*(.35+.65*ns(p.xz*.045)))*(.7+.3*n.y);}
      ` + (o.fhead || '') + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', (o.nocol ? '' : '#include <color_fragment>') + '\nfloat pR=.9,pM=0.,pA=1.;vec3 wn=normalize(vWN);\n' + (o.frag || ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pM;')
      .replace('#include <normal_fragment_maps>', o.norm ? `{${o.norm}\n normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}` : '')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=pA;reflectedLight.indirectSpecular*=pA;')
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*(headL(vWP)+streetL(vWP,wn)*pA);${o.last || ''}\noutgoingLight=haze(outgoingLight,vWP);\n#include <opaque_fragment>\ngl_FragColor.a=mix(1.,1./gl_FragCoord.w,uPost);`);
  };
  mat.customProgramCacheKey = () => (o.key || 'plain') + tx.length; return mat;
}
/* sunlight coming through something thin, seen from its shaded side. The shadow is read a little nearer the sun, so the thing does not shade itself */
const THRU = (k, col = 'diffuseColor.rgb', any = 0) => `
#if NUM_DIR_LIGHTS > 0
{ float tS=1.,tB=${any ? '1.' : 'max(-dot(normal,directionalLights[0].direction),0.)'}; if(tB>0.){
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
if(receiveShadow){vec3 q=vDirectionalShadowCoord[0].xyz;vec2 e=abs(q.xy-.5)*2.;if(max(e.x,e.y)<1.)tS=texture2DCompare(directionalShadowMap[0],q.xy,q.z-.0018);
#if NUM_DIR_LIGHT_SHADOWS > 1
else{vec3 r=vDirectionalShadowCoord[1].xyz;vec2 f=abs(r.xy-.5)*2.;if(max(f.x,f.y)<1.)tS=texture2DCompare(directionalShadowMap[1],r.xy,r.z-.002);}
#endif
}
#endif
outgoingLight+=${col}*directionalLights[0].color*tB*tS*${k};}}
#endif
`;
const std = (p, o) => patch(new THREE.MeshStandardMaterial(p), o);

/* ---------- sun and sky ---------- */
const sun = new THREE.DirectionalLight(0xffffff, 2), sun2 = new THREE.DirectionalLight(0xffffff, 0); scene.add(sun, sun.target, sun2, sun2.target);
const SH = 42, SF = 330;
for (const [l, r] of [[sun, SH], [sun2, SF]]) { l.castShadow = true; const c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r === SH ? 420 : 1000; l.shadow.bias = r === SH ? -.0004 : -.0012; l.shadow.normalBias = r === SH ? .035 : .45; l.shadow.radius = 1; }
sun2.shadow.autoUpdate = false;
/* things that move, or are small, stay out of the wide shadow picture, which is only redrawn now and then */
const nearShade = m => { let c = 0; m.onBeforeShadow = (r, o, cm, sc) => { c = m.count; if (sc === sun2.shadow.camera) m.count = 0; }; m.onAfterShadow = () => { m.count = c; }; return m; };
const DIM = { Night: .02 };
const SKY = { Morning: { el: 20, u: .6 }, Noon: { el: 48, u: .595 }, Evening: { el: 6, u: .6 }, Night: { el: 60, u: .601 }, Rain: { el: 48, u: .582 } }, SKYC = {};
/* az is where the sun stands; the picture is turned so its sun is there too */
const skyOff = (k, az) => { const a = az * Math.PI / 180, th = Math.atan2(-Math.cos(a), Math.sin(a)); return SKY[k].u - (th / 6.28319 + .5); };
const WARM = [1.22, 1, .74], pm = new THREE.PMREMGenerator(renderer);
function loadSky(k, az) {
  if (SKYC[k]) return SKYC[k];
  return SKYC[k] = (async () => {
    const [i, b] = await Promise.all([img(`assets/sky/${k}.webp`), Load.wrap(retry(() => fetch(`assets/sky/${k}.bin`).then(r => { if (!r.ok) throw new Error('Could not load sky'); return r.arrayBuffer(); })))]); const t = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = false; t.needsUpdate = true;
    const s = new Uint8Array(b), d = new Uint16Array(256 * 128 * 4), H = THREE.DataUtils.toHalfFloat, off = Math.round(skyOff(k, az) * 256), up = new THREE.Color(0, 0, 0); let n = 0;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const q = (y * 256 + ((x + off) % 256 + 256) % 256) * 4, e = Math.pow(2, s[q + 3] - 136), o = ((127 - y) * 256 + x) * 4; for (let c = 0; c < 3; c++) d[o + c] = H(s[q + c] * e * (k === 'Evening' ? WARM[c] : 1)); d[o + 3] = H(1); if (y > 40 && y < 62) { up.r += s[q] * e; up.g += s[q + 1] * e; up.b += s[q + 2] * e; n++; } }
    const e = new THREE.DataTexture(d, 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); e.mapping = THREE.EquirectangularReflectionMapping; e.minFilter = e.magFilter = THREE.LinearFilter; e.wrapS = THREE.RepeatWrapping; e.needsUpdate = true; const env = pm.fromEquirectangular(e).texture; e.dispose(); return { t, env, off: skyOff(k, az), hor: up.multiplyScalar(1 / n) };
  })();
}
const skyU = { uPost: U.uPost, a: { value: null }, b: { value: null }, oa: { value: 0 }, ob: { value: 0 }, k: { value: 1 }, da: { value: 1 }, db: { value: 1 }, uFogC: U.uFogC, uFogS: U.uFogS, uSunD: U.uSunD, uNight: U.uNight, sunC: { value: new THREE.Color(0, 0, 0) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D a,b;uniform float uPost,oa,ob,k,da,db,uNight;uniform vec3 uFogC,uFogS,uSunD,sunC;varying vec3 d;${HASH}
  vec3 S(sampler2D t,float o,vec3 v){float u=atan(v.z,v.x)/6.28318531+.5+o;vec2 p=vec2(u,(.5-asin(clamp(max(v.y,.004),-1.,1.))/3.14159265)/.53);vec3 e=pow(textureLod(t,p,0.).rgb,vec3(2.2));return e/max(1.-e,.04);}
  void main(){vec3 v=normalize(d);vec3 c=mix(S(a,oa,v)*da,S(b,ob,v)*db,k);{float q=dot(c,vec3(.3,.6,.1)),w=smoothstep(.02,.32,(c.b-c.r)/max(c.b,.01));c=mix(c*1.12,vec3(q)*vec3(.48,.93,1.62)*1.1+vec3(.0,.05,.16),w*.8*(1.-uNight));}float s=max(dot(v,uSunD),0.);
  vec3 h=mix(uFogC,uFogS,pow(s,4.)*.75);c=mix(c,h,max(exp(-max(v.y,0.)*22.)*.93,exp(-max(v.y,0.)*5.)*.42*(1.-uNight)));c+=sunC*pow(s,2600.)*14.;
  if(uNight>.5&&v.y>.05){vec2 q=floor(v.xz/(v.y+.3)*210.);c+=step(.998,h1(q))*.12*h1(q+3.)*smoothstep(.05,.5,v.y);}
  gl_FragColor=vec4(c,1.+uPost*4000.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` })); sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);
const TIMES = {
  Morning: { sun: '#ffc68c', si: 6.2, el: 20, az: 95, n: 0, env: .92, ex: 1.2, fog: [.56, .57, .58], fs: [1.5, 1.1, .7], fd: .0009, gl: 0 },
  Noon: { sun: '#ffe9c8', si: 8, el: 50, az: 150, n: 0, env: 1.1, ex: 1.1, fog: [.46, .6, .78], fs: [.9, .9, .86], fd: .00055, gl: 0 },
  Evening: { sun: '#ffa35a', si: 6.4, el: 15, az: 262, n: .25, env: .72, ex: 1.14, fog: [.56, .47, .44], fs: [1.9, 1.1, .5], fd: .001, gl: .4 },
  Night: { sun: '#9fb4e8', si: .16, el: 55, az: 120, n: 1, env: .2, ex: 1.7, fog: [.05, .04, .036], fs: [.035, .03, .03], fd: .0015, gl: 1 }
};
const NOW = {}; let timeName = 'Evening', rainOn = false, rainAmt = 0, skyNow = null, envI = 1;
const skyName = () => rainOn && timeName !== 'Night' ? 'Rain' : timeName;
function setTime(n, instant) { timeName = n; if (instant) { rainAmt = rainOn ? 1 : 0; stepSky(99); } }
function wantSky() {
  const k = skyName(); if (wantSky.k === k) return wantSky.p; wantSky.k = k; const az = k === 'Rain' ? 150 : TIMES[k].az;
  return wantSky.p = Promise.resolve(loadSky(k, az)).then(s => { if (wantSky.k !== k) return; const first = !skyNow; skyU.a.value = first ? s.t : skyU.b.value; skyU.oa.value = first ? s.off : skyU.ob.value; skyU.da.value = first ? 1 : skyU.db.value; skyU.b.value = s.t; skyU.ob.value = s.off; skyU.db.value = DIM[k] || 1; skyU.k.value = first ? 1 : 0; skyNow = s; scene.environment = s.env; });
}
function stepSky(dt) {
  wantSky(); const t = TIMES[timeName], k = 1 - Math.exp(-dt * 1.8), F = (o, v) => NOW[o] = NOW[o] === undefined ? v : lerp(NOW[o], v, k), C = (o, h) => { const q = Array.isArray(h) ? new THREE.Color(...h) : lin(h); NOW[o] = NOW[o] || q.clone(); return NOW[o].lerp(q, k); };
  rainAmt = clamp(rainAmt + (rainOn ? dt : -dt) * .5, 0, 1); const g = rainAmt, nt = F('n', t.n);
  skyU.k.value = Math.min(1, skyU.k.value + dt * .8); sun.color.copy(C('sun', t.sun)); sun.intensity = F('si', t.si) * (1 - g * .86); sun2.color.copy(sun.color); sun2.intensity = .0001;
  const el = F('el', t.el) * Math.PI / 180, az = F('az', t.az) * Math.PI / 180; U.uSunD.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); skyU.sunC.value.copy(sun.color).multiplyScalar(timeName === 'Night' ? .05 : 1 - g);
  U.uNight.value = Math.max(nt, g * .25); U.uWet.value = g; scene.environmentIntensity = F('env', t.env) * (1 - g * .35); U.uExp.value = renderer.toneMappingExposure = F('ex', t.ex) * (1 + g * .1);
  const grey = nt > .8 ? new THREE.Color(.03, .03, .033) : new THREE.Color(.5, .53, .57); U.uFogC.value.copy(C('fog', t.fog)).lerp(grey, g * .9); U.uFogS.value.copy(C('fs', t.fs)).lerp(grey, g * .95); U.uSky.value.copy(U.uFogC.value);
  U.uFog.value.set(F('fd', t.fd) * (1 + g * .9), viewR * 1.02, .004, 0);
}
const rain = (() => { const n = 5000, p = new Float32Array(n * 6), o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = rnd(-22, 22), y = rnd(0, 22), z = rnd(-22, 22); p.set([x, y, z, x, y, z], i * 6); o[i * 2 + 1] = .45; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('o', new THREE.BufferAttribute(o, 1)); const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201, uniforms: { uT: U.uT, c: { value: new THREE.Vector3() }, a: { value: 0 }, uSky: U.uSky }, vertexShader: 'attribute float o;uniform float uT;uniform vec3 c;void main(){vec3 p=position;p.y-=uT*24.;p.x+=uT*1.5;p=mod(p-c+22.,vec3(44.,22.,44.))-vec3(22.,8.,22.);p.y+=o;gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);}', fragmentShader: 'uniform float a;uniform vec3 uSky;void main(){gl_FragColor=vec4(uSky*1.3+.02,a*.2);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 50; scene.add(m); return m; })();

/* ---------- last pass: contact shade, glow, film ---------- */
const Post = (() => {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(tri); q.frustumCulled = false; const qs = new THREE.Scene(); qs.add(q);
  const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', mk = (f, u, d) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, defines: d || {} });
  let main, ao1, ao2, bl, air; const D = { value: null }, P = { value: new THREE.Vector4() }, R = { value: new THREE.Vector2() }, C = { value: null }, A = { value: null }, B = { value: null };
  /* distance from the eye travels in the alpha channel: reading a real depth buffer back is very slow with smooth edges on */
  const DEPTH = 'uniform sampler2D D;uniform vec4 P;float z(vec2 u){return textureLod(D,u,0.).a;}vec3 pos(vec2 u){float d=z(u);return vec3((u*2.-1.)*P.xy*d,-d);}';
  const aoM = mk(`varying vec2 v;uniform vec2 R;${DEPTH}
  void main(){vec3 p=pos(v);if(-p.z>170.){gl_FragColor=vec4(1.);return;}
   vec3 a=pos(v+vec2(R.x,0.))-p,b=p-pos(v-vec2(R.x,0.)),c=pos(v+vec2(0.,R.y))-p,e=p-pos(v-vec2(0.,R.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
   float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.;float d=-p.z;
   for(int i=0;i<N;i++){float t=(float(i)+.5)/float(N),r=(.12+2.4*t*t),w=g+float(i)*2.39996;vec2 u=v+vec2(cos(w),sin(w))*min(r/d,.35)/P.xy*.5;vec3 s=pos(u)-p;float l=length(s);o+=max(dot(n,s)/(l+.0001)-.06-d*.0006,0.)*smoothstep(r*2.6+.3,r*.8,l);}
   float k=clamp(1.-o/float(N)*2.1,0.,1.);gl_FragColor=vec4(mix(k,1.,smoothstep(90.,170.,d)));}`, { D, P, R }, { N: 12 });
  const blM = mk(`varying vec2 v;uniform sampler2D A;uniform vec2 S;${DEPTH}void main(){float c=z(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+S*float(i)*1.4;float k=exp(-float(i*i)*.12)*max(0.,1.-abs(z(u)-c)/(c*.035+.05));s+=texture2D(A,u).r*k;w+=k;}gl_FragColor=vec4(w>0.?s/w:1.);}`, { D, P, A, S: { value: new THREE.Vector2() } });
  /* only real lights glow: lamps, headlights, lit signs, sun glints. The bar is higher by day so white walls stay out */
  const brM = mk('varying vec2 v;uniform sampler2D C;uniform float e,uNight;void main(){vec3 c=min(texture2D(C,v).rgb*e,24.);float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(mix(5.,1.7,uNight),mix(10.,4.,uNight),l),1.);}', { C, e: U.uExp, uNight: U.uNight });
  /* light hanging in the air, worked out small: sun shafts past trees and roofs, the headlight and the nearest street lamps */
  const G = { value: null }, Lp = Array.from({ length: 8 }, () => new THREE.Vector4()), aiU = { D, P, uCM: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector4() }, uSunD: U.uSunD, uSC: { value: new THREE.Color() }, uHP: U.uHP, uHD: U.uHD, uHead: U.uHead, uL: { value: Lp }, uMist: { value: 0 }, uLm: { value: 0 } };
  const aiM = mk(`varying vec2 v;uniform mat4 uCM;uniform vec4 uSun,uL[8];uniform vec3 uSunD,uSC,uHP,uHD;uniform float uHead,uMist,uLm;${DEPTH}
  void main(){vec3 e=vec3((v*2.-1.)*P.xy,-1.);float el=length(e),far=z(v)*el;vec3 rd=mat3(uCM)*(e/el),ro=uCM[3].xyz,o=vec3(0.);float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   if(uSun.z>0.){float k=pow(max(dot(rd,uSunD),0.),uSun.w);if(k>.004){vec2 st=(uSun.xy-v)/22.;float s=0.,w=1.,t=0.;for(int i=0;i<22;i++){vec2 u=v+st*(float(i)+g);s+=smoothstep(900.,2500.,z(clamp(u,.001,.999)))*w;t+=w;w*=.955;}o+=uSC*uSun.z*k*s/t;}}
   if(uHead>.01){float f=min(far,34.),d=f/9.,s=0.;for(int i=0;i<9;i++){vec3 q=ro+rd*d*(float(i)+g)-uHP;float l=length(q),c=dot(q/l,uHD);s+=smoothstep(.9,.995,c)/(1.+l*l*.02);}o+=vec3(1.,.9,.72)*uHead*uMist*s*d*mix(.55,.2,clamp(uMist*14.-.25,0.,1.));}
   if(uLm>.01)for(int i=0;i<8;i++){vec4 L=uL[i];if(L.w<=0.)continue;float t=clamp(dot(L.xyz-ro,rd),0.,far);vec3 q=ro+rd*t-L.xyz;float l=length(q)+.05;o+=vec3(1.,.8,.56)*uLm*L.w*uMist*smoothstep(.25,.98,-q.y/l)/(1.+l*l*.11)*2.6*smoothstep(1.,12.,t);}
   gl_FragColor=vec4(o,1.);}`, aiU); let lampT = 0;
  function airSet() {
    const s = U.uSunD.value, day = 1 - Math.min(1, U.uNight.value * 1.6), low = smooth(.72, .3, s.y), wetA = U.uWet.value; aiU.uCM.value.copy(cam.matrixWorld); const e = _air.copy(s).transformDirection(cam.matrixWorldInverse); const front = e.z < -.05; if (front) { const t = P.value; aiU.uSun.value.x = e.x / -e.z / t.x * .5 + .5; aiU.uSun.value.y = e.y / -e.z / t.y * .5 + .5; }
    aiU.uSun.value.z = front ? day * (1 - wetA) * lerp(.035, .3, low) : 0; aiU.uSun.value.w = lerp(14, 5, low); aiU.uSC.value.copy(sun.color).multiplyScalar(1.1); aiU.uMist.value = .016 + wetA * .07; aiU.uLm.value = smooth(.45, 1, U.uNight.value);
    if (aiU.uLm.value > .01 && --lampT < 0) { lampT = 12; const near = []; for (const [n, hs] of [['lamp', [1.75]], ['lamp2', [-2.2, 2.2]]]) for (const k of Scatter.K[n] || []) { const a = k.parts[0].instanceMatrix.array; for (let i = 0; i < k.c; i++) { const o = i * 16, x = a[o + 12], z = a[o + 14], d = (x - cam.position.x) ** 2 + (z - cam.position.z) ** 2; if (d < 8100) for (const h of hs) near.push([d, x + a[o + 8] * h, (n === 'lamp' ? 7.8 : 9.25) + a[o + 13], z + a[o + 10] * h]); } } near.sort((p, q) => p[0] - q[0]); Lp.forEach((v, i) => { const q = near[i]; if (q) v.set(q[1], q[2], q[3], smooth(90, 55, Math.sqrt(q[0]))); else v.w = 0; }); }
    return aiU.uSun.value.z > 0 && s.y < .95 || aiU.uLm.value > .01 || U.uHead.value > .01;
  }
  const _air = new THREE.Vector3();
  const fiM = mk(`varying vec2 v;uniform sampler2D C,A,B,G;uniform float uExp,uT,uAir;uniform vec2 R;vec3 soft(float l,float r){vec2 o=R*r;return(textureLod(B,v+vec2(o.x,o.y*.4),l).rgb+textureLod(B,v+vec2(-o.x*.4,o.y),l).rgb+textureLod(B,v+vec2(-o.x,-o.y*.4),l).rgb+textureLod(B,v+vec2(o.x*.4,-o.y),l).rgb)*.25;}${HASH}${FILM}
  void main(){vec3 c=texture2D(C,v).rgb;vec2 j=(vec2(h1(gl_FragCoord.xy),h1(gl_FragCoord.yx+7.))-.5);
   #ifdef AO
   float a=texture2D(A,v).r;c*=mix(vec3(1.),vec3(a)*vec3(1.,.985,.97)+.03*(1.-a),.92);
   #endif
   if(uAir>.5)c+=texture2D(G,v+j*R*5.).rgb;vec3 g=soft(1.,3.)*.4+soft(2.6,14.)*.35+soft(4.4,48.)*.25;c=c*uExp+g*.11;
   vec2 q=v-.5;c*=1.-dot(q,q)*.3;c=film(c);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
   gl_FragColor=vec4(c+(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.018,1.);}`, { C, A, B, G, uAir: { value: 0 }, uExp: U.uExp, uT: U.uT, R });
  const run = (m, t) => { q.material = m; renderer.setRenderTarget(t); renderer.render(qs, oc); };
  return {
    size(w, h) {
      for (const t of [main, ao1, ao2, bl, air]) if (t) t.dispose(); main = null; if (typeof Mirror !== "undefined") Mirror.size(w, h); if (!Q.post) return; w = Math.max(2, w | 0); h = Math.max(2, h | 0);
      main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Q.msaa, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false, generateMipmaps: false });
      const o = { depthBuffer: false, generateMipmaps: false }, W = Math.ceil(w / 2), H = Math.ceil(h / 2); ao1 = new THREE.WebGLRenderTarget(W, H, o); ao2 = new THREE.WebGLRenderTarget(W, H, o); bl = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); air = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
      R.value.set(1 / w, 1 / h); aoM.defines.N = Q.ao || 8; aoM.needsUpdate = true; if (Q.ao) fiM.defines.AO = 1; else delete fiM.defines.AO; fiM.needsUpdate = true;
    },
    /* build all shaders side by side before the first frame; one at a time took most of the loading */
    async prep() {
      renderer.toneMapping = main ? THREE.NoToneMapping : THREE.CustomToneMapping; renderer.setRenderTarget(main || null);
      const done = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null);
      await Promise.race([done, new Promise(r => setTimeout(r, 20000))]);
    },
    render() {
      renderer.info.reset(); Mirror.render(); U.uPost.value = main ? 1 : 0; renderer.toneMapping = main ? THREE.NoToneMapping : THREE.CustomToneMapping;
      if (!main) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
      renderer.setRenderTarget(main); renderer.render(scene, cam); const auto = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; const t = Math.tan(cam.fov * Math.PI / 360); P.value.set(t * cam.aspect, t, cam.near, cam.far); D.value = main.texture;
      if (Q.ao) { run(aoM, ao1); A.value = ao1.texture; blM.uniforms.S.value.set(R.value.x * 2, 0); run(blM, ao2); A.value = ao2.texture; blM.uniforms.S.value.set(0, R.value.y * 2); run(blM, ao1); A.value = ao1.texture; }
      const lit = airSet(); fiM.uniforms.uAir.value = lit ? 1 : 0; if (lit) { run(aiM, air); G.value = air.texture; }
      C.value = main.texture; run(brM, bl); B.value = bl.texture; run(fiM, null); renderer.shadowMap.enabled = auto;
    }
  };
})();
let dprK = 1;
function size() { const v = $('view'), w = v.clientWidth || innerWidth, h = v.clientHeight || innerHeight, d = Math.min(devicePixelRatio || 1, Q.dpr) * dprK; renderer.setPixelRatio(d); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); Post.size(w * d, h * d); }
function setTier(n) { tier = n; Q = TIERS[n]; viewR = Q.view; dprK = 1; sun2.castShadow = Q.far; for (const l of [sun, sun2]) { l.shadow.mapSize.set(Q.shadow, Q.shadow); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } sun2.shadow.needsUpdate = true; size(); }
/* keeps it smooth: first fewer pixels, then a lower tier. Only in Auto */
const Auto = { t: 0, n: 0, wait: 0, tick(raw) { if (raw <= 0 || raw > .25) return; if ((this.wait -= raw) > 0) return; this.t += raw; if (++this.n < 90) return; const ms = this.t / this.n * 1000; this.t = this.n = 0; this.ms = ms; if (quality !== 'Auto' || document.hidden) return; if (ms > 21) { if (dprK > .75) { dprK *= .84; size(); } else if (tier === 'High') setTier('Medium'); else if (tier === 'Medium') setTier('Low'); else if (dprK > .55) { dprK *= .85; size(); } else return; this.wait = 2.5; } } };
addEventListener('resize', size);
