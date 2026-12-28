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
  Low: { dpr: 1, post: false, msaa: 0, ao: 0, sh: 0, shadow: 1024, far: false, refl: 0, view: 430, trees: 45, crowd: .6, folk: .42 },
  Medium: { dpr: .9, post: true, msaa: 0, ao: [1, 4], cs: 6, ssr: 0, blur: 0, sh: 1, shadow: 2048, far: true, refl: .34, reflSkip: true, reflFar: 170, view: 620, trees: 75, crowd: .9, folk: .85 },
  High: { dpr: 1.25, post: true, msaa: 0, ao: [1, 5], cs: 7, ssr: 1, blur: 1, sh: 2, shadow: 2048, far: true, refl: .34, reflSkip: true, wetEach: true, reflFar: 200, view: 850, trees: 110, crowd: 1, folk: 1 }
};
let quality = store.get('quality', 'Auto'), tier = PHONE ? 'Low' : 'Medium';
if (TIERS[quality]) tier = quality;
else { const a = store.get('auto', null); if (a && TIERS[a.t] && Date.now() - a.at < 1728e5) tier = a.t; }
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
const img = url => (PHONE && (url = url.replace(/^assets\/([gftvpc])\//, 'assets/small/$1/')), Load.wrap(retry(() => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + url)); i.src = url; }))));
function tex2(i, srgb, wrap = true) { const t = new THREE.Texture(i); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = PHONE ? 2 : 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
/* cut images (or cells of a sheet) into one array texture. Each goes straight to the graphics card: reading the dots back through a canvas took most of two seconds at the start */
function layers(list, size, srgb) {
  const n = list.reduce((a, l) => a + l.c * l.r, 0), t = new THREE.DataArrayTexture(null, size, size, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PHONE ? 2 : 8; t.source.dataReady = false; t.needsUpdate = true;
  renderer.initTexture(t); const g = renderer.getContext(), A = g.TEXTURE_2D_ARRAY; renderer.state.bindTexture(A, renderer.properties.get(t).__webglTexture, g.TEXTURE0); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
  let k = 0, cv = null, c = null; const put = q => g.texSubImage3D(A, 0, 0, 0, k++, size, size, 1, g.RGBA, g.UNSIGNED_BYTE, q);
  for (const { i, c: nc, r } of list) { if (nc * r === 1 && i.width === size && i.height === size) { put(i); continue; } if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = size; c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; } const w = i.width / nc, h = i.height / r; for (let y = 0; y < r; y++) for (let x = 0; x < nc; x++) { c.drawImage(i, x * w, y * h, w, h, 0, 0, size, size); put(cv); } }
  g.generateMipmap(A); return t;
}
/* unpacks gzip where the browser cannot (Safari before 16.4) */
function gunzip(src) {
  let p = 10, bits = 0, nb = 0, out = new Uint8Array(new DataView(src.buffer, src.byteOffset).getUint32(src.length - 4, true)), o = 0; const f = src[3]; if (f & 4) p += 2 + src[p] + src[p + 1] * 256; if (f & 8) while (src[p++]); if (f & 16) while (src[p++]); if (f & 2) p += 2;
  const need = n => { while (nb < n) { bits |= src[p++] << nb; nb += 8; } }, get = n => { if (!n) return 0; need(n); const v = bits & (1 << n) - 1; bits >>>= n; nb -= n; return v; };
  const tree = L => { const c = new Uint16Array(16), s = new Uint16Array(L.length), at = new Uint16Array(16); for (const l of L) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + c[i - 1]; for (let i = 0; i < L.length; i++) if (L[i]) s[at[L[i]]++] = i; return { c, s }; };
  const sym = t => { let c = 0, first = 0, ix = 0; for (let l = 1; l < 16; l++) { c |= get(1); const n = t.c[l]; if (c - n < first) return t.s[ix + c - first]; ix += n; first = first + n << 1; c <<= 1; } throw new Error('bad file'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], OR = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let last = 0; !last;) {
    last = get(1); const k = get(2); if (k === 0) { bits = nb = 0; const n = src[p] + src[p + 1] * 256; p += 4; out.set(src.subarray(p, p + n), o); o += n; p += n; continue; } let lt, dt;
    if (k === 1) { const L = new Uint8Array(288); for (let i = 0; i < 288; i++) L[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; lt = tree(L); dt = tree(new Uint8Array(30).fill(5)); }
    else { const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, C = new Uint8Array(19); for (let i = 0; i < nc; i++) C[OR[i]] = get(3); const ct = tree(C), L = new Uint8Array(nl + nd); for (let i = 0; i < nl + nd;) { const s = sym(ct); if (s < 16) L[i++] = s; else { const v = s === 16 ? L[i - 1] : 0; let r = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); while (r--) L[i++] = v; } } lt = tree(L.subarray(0, nl)); dt = tree(L.subarray(nl)); }
    for (; ;) { const s = sym(lt); if (s < 256) out[o++] = s; else if (s === 256) break; else { const n = LB[s - 257] + get(LE[s - 257]), d = sym(dt), e = DB[d] + get(d < 2 ? 0 : (d >> 1) - 1); for (let i = 0; i < n; i++, o++) out[o] = out[o - e]; } }
  } return out.buffer;
}
const unpack = async r => typeof DecompressionStream === 'undefined' ? gunzip(new Uint8Array(await r.arrayBuffer())) : new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
/* small binary mesh files: gzip( header length, json header, arrays ) */
const loadMesh = url => Load.wrap(retry(async () => {
  const r = await fetch(url); if (!r.ok) throw new Error('Could not load ' + url); const b = await unpack(r), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), g = new THREE.BufferGeometry(); g.userData = h.m; g.userData.raw = {};
  for (const [k, T, size, c, norm, o] of h.a) {
    let a = new (window[T])(b, 4 + n + o, size); if (k === 'index') { g.setIndex(new THREE.BufferAttribute(a, 1)); continue; }
    if (k === 'position') { const p = new Float32Array(size / c * 3), s = h.m.s / 32767, m = h.m.c; for (let i = 0, j = 0; i < size; i += c, j += 3) for (let q = 0; q < 3; q++) p[j + q] = a[i + q] * s + m[q]; g.setAttribute(k, new THREE.BufferAttribute(p, 3)); }
    else if (k[0] === '_') g.userData.raw[k.slice(1)] = a; else g.setAttribute(k, new THREE.BufferAttribute(a, c, !!norm));
  } return g;
}));

/* ---------- shared look: haze, headlights, night, wetness, two shadow maps ---------- */
const U = { uT: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uHP: { value: new THREE.Vector3() }, uHD: { value: new THREE.Vector3(0, 0, 1) }, uHead: { value: 0 }, uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Vector4(.0014, 900, .004, 0) }, uFogC: { value: new THREE.Color() }, uFogS: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uExp: { value: 1 }, uPost: { value: 0 },
  /* light thrown back by the sunlit ground and walls, the colour of a street seen in a reflection, how open the sky is, shadow quality, frame number */
  uBG: { value: new THREE.Color() }, uBW: { value: new THREE.Color() }, uStC: { value: new THREE.Color() }, tSV: { value: null }, uSVm: { value: new THREE.Vector4(0, 0, 0, 0) }, uSh: { value: 0 }, uFr: { value: 0 },
  /* last frame's camera, your vehicle's own movement, last frame's picture (reflections are looked up in it), lamp light on the ground */
  uPVP: { value: new THREE.Matrix4() }, uRig: { value: new THREE.Matrix4() }, tPrev: { value: null }, uSSR: { value: 0 }, uSNr: { value: 0 }, tLm: { value: null },
  /* sky by time of day: the colour of its blue, and the haze (how much at the horizon, how fast it thins upward, glare round the sun) */
  uBl: { value: new THREE.Vector3(.7, .95, 1.3) }, uHz: { value: new THREE.Vector3(.7, 4, .1) } };
/* picture switches. blur is in the menu; the rest are for measuring */
const opts = { blur: store.get('blur', true) };
const T = { G: { value: null }, GN: { value: null }, W: { value: null }, WN: { value: null }, F: { value: null }, FN: { value: null }, FM: { value: null } };
/* the same soft noise read from a small picture: used on Low, where working it out in the surface code cost about a millisecond */
const NOISEP = (() => { const n = 256, d = new Uint8Array(n * n); let s = 9; for (let i = 0; i < n * n; i++) { s = s * 16807 % 2147483647; d[i] = s >> 11 & 255; } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const HASH = `float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}`;
/* air light: the horizon's colour, warmer and brighter toward the sun */
const AIRC = 'vec3 airC(vec3 v){float s=max(dot(v,uSunD),0.);return mix(uFogC,uFogS,s*s*.22+pow(s,7.)*.6);}';
const HAZE = `uniform vec4 uFog;uniform vec3 uFogC,uFogS,uSunD;${AIRC}
//vec3 v){float s=max(dot(v,uSunD),0.);return mix(uFogC,uFogS,s*s*.22+pow(s,7.)*.6);}
vec3 airT(vec3 wp,float l){float dy=(wp.y-cameraPosition.y)*uFog.z,k=abs(dy)>.001?(1.-exp(-dy))/dy:1.;float o=pow(l*uFog.x,1.25+.8*uFog.w)*exp(-max(cameraPosition.y,0.)*uFog.z)*k;return exp(-o*vec3(.78,1.,1.3))*(1.-smoothstep(uFog.y*.7,uFog.y,l));}
vec3 haze(vec3 c,vec3 wp){vec3 d=wp-cameraPosition;float l=length(d);vec3 t=airT(wp,l);return c*t+airC(d/max(l,.001))*(1.-t);}`;
/* how much open sky a point sees: a small map of the streets around, worked out from above. y is height */
const SKYV = `uniform sampler2D tSV;uniform vec4 uSVm;uniform vec3 uBG,uBW,uStC;
float skyV(vec3 p,vec3 n){vec2 u=(p.xz+n.xz*1.3-uSVm.xy)*uSVm.z+.5;vec2 e=abs(u-.5);float m=max(e.x,e.y);if(m>.5||uSVm.w<.5)return .72;vec4 s=textureLod(tSV,u,0.);float y=p.y+max(n.y,0.)*.4,v=y<5.?mix(s.r,s.g,clamp((y-1.)*.25,0.,1.)):mix(s.g,s.b,clamp((y-5.)/9.,0.,1.));v=mix(v,1.,smoothstep(14.,28.,y));
 float H=s.a*51.;v=mix(v,1.,step(1.5,H)*smoothstep(H-1.2,H-.4,p.y)*max(n.y,0.));return mix(v,.72,smoothstep(.42,.5,m));}`;
/* film look: used by the last pass, or straight in the materials on the lowest setting */
const FILM = `
/* a film curve: firm toe, straight middle, soft shoulder. A little of each colour leaks into the others, so strong light goes pale instead of neon */
vec3 film(vec3 c,float hu){c=max(c,0.);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.02),0.);c=mix(c,vec3(l),.02+.3*smoothstep(1.,8.,l));
  /* each colour bent alone makes strong orange yellow. hu puts the middle one back between the other two where it was, which keeps the hue */
  vec3 v=clamp((c*(2.51*c+.032))/(c*(2.43*c+.6)+.137),0.,1.);float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b)),a=max(v.r,max(v.g,v.b)),b=min(v.r,min(v.g,v.b));return mix(v,b+(a-b)*(c-n)/max(m-n,1e-4),hu*smoothstep(0.,.25,(c.r-c.b)/max(m,1e-4)));}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', FILM + '\nvec3 CustomToneMapping(vec3 color){float e=toneMappingExposure,h=floor(e/16.);return film(color*(e-h*16.),h*.1);}');
/* only what can be glossy carries the reflection search; it costs loading time in every material that has it. o.ssr: 1 asks for it, 0 refuses */
const glossy = o => !PHONE && !o.basic && (o.ssr !== undefined ? !!o.ssr : /^(veh|facade|front)$/.test(o.key)), shiny = o => Object.values(TIERS).some(q => q.ssr) && glossy(o);
/* reflections found in the last picture: step along the ray until it goes behind something */
const SSR = `uniform sampler2D tPrev;uniform mat4 uPVP;uniform float uSSR,uSNr;
vec4 ssr(vec3 p,vec3 r,vec3 n){float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFr*5.588238,vec2(.06711056,.00583715)))),t=.12+.14*g,a=0.,hit=0.,hi=0.;p+=n*.03;vec4 p0=uPVP*vec4(p,1.),d0=uPVP*vec4(r,0.);
 for(int i=0;i<13;i++){vec4 c=p0+d0*t;float z=textureLod(tPrev,c.xy/c.w*.5+.5,0.).a,d=c.w-z;float h=step(0.,d)*step(uSNr,z)*step(d,.15+t*.5)*step(.1,c.w)*step(max(abs(c.x),abs(c.y)),c.w)*(1.-hit);hi=mix(hi,t,h);a=mix(t,a,max(h,hit));hit=max(hit,h);t*=1.52;}
 if(hit<.5)return vec4(0.);for(int k=0;k<4;k++){float m=(a+hi)*.5;vec4 c=p0+d0*m;float b=step(textureLod(tPrev,c.xy/c.w*.5+.5,0.).a,c.w);hi=mix(hi,m,b);a=mix(m,a,b);}
 vec4 c=p0+d0*hi;vec2 q=c.xy/c.w*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.08),q)*smoothstep(vec2(1.),vec2(.92),q);return vec4(min(textureLod(tPrev,q,0.).rgb,vec3(12.)),e.x*e.y);}`;
{
  /* one sun shadow, three grades: 0 a cheap even blur (Low), 1 a turning disc of taps (Medium), 2 the same with the edge growing softer the farther the blocker is (High) */
  THREE.ShaderChunk.shadowmap_pars_fragment += `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  #ifndef PSH
  #define PSH 0.
  #define PFR 0.
  #endif
  float shT=0.; /* how steeply the surface runs away from the sun: samples further out allow for it, or low sun leaves a weave on the road */
  float sunSh(sampler2D m,vec2 sz,float bias,vec4 co,float span,float range){vec3 q=co.xyz/co.w;q.z+=bias;if(q.z>1.)return 1.;vec2 tx=1./sz;
   #ifdef PSHQ
   if(PSH>.5){float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+PFR*5.588238,vec2(.06711056,.00583715))))*6.2832,r=1.35*tx.x;vec2 k=vec2(cos(g),sin(g));float st=shT*span/range;
    if(PSH>1.5&&span<100.){float b=0.,n=0.;vec2 o=k*.17/span;for(int i=0;i<6;i++){float d=unpackRGBAToDepth(textureLod(m,q.xy+o,0.));float h=step(d,q.z-length(o)*st);b+=d*h;n+=h;o=mat2(-.7374,-.6755,.6755,-.7374)*o*1.2;}if(n<.5)return 1.;r=clamp((q.z-b/n)*range*.0125/span,.8*tx.x,.42/span);}
    float s=0.;vec2 o=k*r*.25;for(int i=0;i<9;i++){s+=step(q.z-length(o)*st,unpackRGBAToDepth(textureLod(m,q.xy+o,0.)));o=mat2(-.7374,-.6755,.6755,-.7374)*o*1.19;}return s/9.;}
   #endif
   vec2 p=q.xy*sz-.5,i=floor(p),f=p-i;i=(i+.5)*tx;float s=0.;
   vec4 a=vec4(texture2DCompare(m,i+tx*vec2(-1.,0.),q.z),texture2DCompare(m,i,q.z),texture2DCompare(m,i+tx*vec2(1.,0.),q.z),texture2DCompare(m,i+tx*vec2(2.,0.),q.z)),b=vec4(texture2DCompare(m,i+tx*vec2(-1.,1.),q.z),texture2DCompare(m,i+tx,q.z),texture2DCompare(m,i+tx*vec2(1.,1.),q.z),texture2DCompare(m,i+tx*vec2(2.,1.),q.z));
   vec2 c=texture2DCompare(m,i+tx*vec2(0.,-1.),q.z)*vec2(1.-f.x,0.)+texture2DCompare(m,i+tx*vec2(1.,-1.),q.z)*vec2(f.x,0.),d=vec2(texture2DCompare(m,i+tx*vec2(0.,2.),q.z)*(1.-f.x)+texture2DCompare(m,i+tx*vec2(1.,2.),q.z)*f.x,0.);
   float ra=(a.x*(1.-f.x)+a.y+a.z+a.w*f.x)/3.,rb=(b.x*(1.-f.x)+b.y+b.z+b.w*f.x)/3.;return(c.x*(1.-f.y)+ra+rb+d.x*f.y)/3.;}
  #endif`;
  const c = THREE.ShaderChunk.lights_fragment_begin, a = c.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = c.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  THREE.ShaderChunk.lights_fragment_begin = c.slice(0, a) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[0], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){ DirectionalLightShadow D0=directionalLightShadows[0]; vec3 q0=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w; vec2 e0=abs(q0.xy-.5)*2.; float k0=max(e0.x,e0.y), s0=1.;
    if(k0<1.) {float nl=abs(dot(geometryNormal,directionalLights[0].direction));shT=min(sqrt(1.-nl*nl)/max(nl,.05),5.);}s0=sunSh(directionalShadowMap[0],D0.shadowMapSize,D0.shadowBias,vDirectionalShadowCoord[0],84.,419.);
    #if NUM_DIR_LIGHT_SHADOWS > 1
    if(k0>.84){ DirectionalLightShadow D1=directionalLightShadows[1]; s0=mix(s0,sunSh(directionalShadowMap[1],D1.shadowMapSize,D1.shadowBias,vDirectionalShadowCoord[1],660.,999.),smoothstep(.84,.98,k0)); }
    #else
    s0=mix(s0,1.,smoothstep(.8,1.,k0));
    #endif
    directLight.color*=s0; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + c.slice(b);
}
const HASHS = (([a, b]) => `${a}
#if NUM_DIR_LIGHT_SHADOWS < 2 || defined( NZ )
uniform sampler2D tNz;float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(tNz,(i+f+.5)/256.,0.).r;}
#else
float ns(${b}
#endif
`)(HASH.split('float ns('));
U.tNz = { value: NOISEP };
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
    const MT = typeof MATS !== 'undefined'; /* mats.js, if the page has it */
    s.fragmentShader = `${o.nz ? '#define NZ 1\n' : ''}${PHONE ? '' : '#define PSHQ 1\n'}#define PSH uSh
#define PFR uFr
uniform float uSh,uFr;uniform sampler2D tLm;uniform float uPost,uT,uNight,uWet,uHead;uniform vec3 uHP,uHD,uSky;varying vec3 vWP;varying vec3 vWN;${tx.map(k => `uniform sampler2DArray t${k};`).join('')}${HASHS}${HAZE}${SKYV}${shiny(o) ? SSR : ''}
      vec3 headL(vec3 p){vec3 d=p-uHP;float l=length(d);float c=dot(d/l,uHD);return vec3(1.,.9,.72)*uHead*pow(smoothstep(.72,1.,c),2.2)*2.1/(1.+l*l*.004)*smoothstep(80.,20.,l);}
      vec3 streetL(vec3 p,vec3 n){if(uNight<.45)return vec3(0.);vec2 u=(p.xz+n.xz*.8-uSVm.xy)*uSVm.z+.5;vec2 e=abs(u-.5);vec3 l=uSVm.w>.5&&max(e.x,e.y)<.5?textureLod(tLm,u,0.).rgb*smoothstep(12.,5.5,p.y)*(n.y>.5?1.:.5+.5*max(n.y,-.6)):vec3(.98,.77,.53)*.05;if(uWet>.3&&n.y>.9){vec3 d=p-cameraPosition;float h=max(-d.y,.3),r=length(d.xz);vec2 k=p.xz+d.xz/max(r,.1)*min(r*8./h,34.);k=(k-uSVm.xy)*uSVm.z+.5;l+=textureLod(tLm,clamp(k,0.,1.),0.).rgb*uWet*1.3*(.25+smoothstep(4.,40.,r))*(.55+.9*ns(p.xz*2.3));}return smoothstep(.45,1.,uNight)*(l+vec3(.034,.031,.034)+vec3(.070,.052,.036)*(n.y>.5?2.1:1.)*exp(-max(p.y,0.)*.12));}
      ` + (MT ? MATS.head + (tx.includes('W') ? MATS.wall : '') : '') + (o.fhead || '') + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', (o.nocol ? '' : '#include <color_fragment>') + '\nfloat pR=.9,pM=0.,pA=1.;vec3 wn=normalize(vWN);\n' + (o.frag || ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pM;')
      .replace('#include <normal_fragment_maps>', o.norm ? `{${o.norm}\n normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}` : '')
      .replace('#include <aomap_fragment>', o.basic ? 'reflectedLight.indirectDiffuse*=pA;' : `{vec3 bN=normalize((vec4(normal,0.)*viewMatrix).xyz);
        reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*pA*mix(.28,1.,pSV)+RECIPROCAL_PI*material.diffuseColor*pA*(uBG*(.55-.45*bN.y)*(.35+.65*pSV)*exp(-max(vWP.y,0.)*.05)+uBW*(1.-pSV*.8)*(.62-.38*dot(bN,vec3(uSunD.x,0.,uSunD.z))));}
        ${MT && /mWall\(/.test(o.frag || '') ? 'reflectedLight.indirectDiffuse*=mix(mSh,vec3(1.),min(reflectedLight.directDiffuse.g/(reflectedLight.indirectDiffuse.g+1e-4),1.));' : ''}
        reflectedLight.indirectSpecular*=mix(1.,pA,.6);`)
      .replace('#include <lights_fragment_maps>', `float pSV=skyV(vWP,normalize((vec4(normal,0.)*viewMatrix).xyz));
        #if defined( USE_ENVMAP ) && defined( RE_IndirectDiffuse )
        iblIrradiance+=getIBLIrradiance(geometryNormal);
        #endif
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        {vec3 rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz);float hz=(1.-pSV)*.95;radiance+=mix(uStC,getIBLRadiance(geometryViewDir,geometryNormal,material.roughness),smoothstep(hz-.12-material.roughness*.5,hz+.12+material.roughness*.5,rW.y+.1*pSV));}
        #endif` + (MT && !o.basic ? MATS.spec : '') + (glossy(o) ? `
#if NUM_DIR_LIGHTS > 0 && defined( STANDARD )
if(material.roughness<.3){vec3 gH=normalize(geometryViewDir+directionalLights[0].direction);float gl=max(dot(geometryNormal,gH),0.);reflectedLight.directSpecular+=directionalLights[0].color*(pow(gl,2500.)*26.+pow(gl,300.)*.7)*smoothstep(.3,.12,material.roughness)*clamp(dot(reflectedLight.directDiffuse,vec3(40.)),0.,1.);}
#endif
` : '') + (shiny(o) ? `#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if(uSSR>.5&&material.roughness<.34){vec3 rR=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz);vec4 sr=ssr(vWP,rR,normalize(vWN)*sign(dot(vWN,cameraPosition-vWP)));radiance=mix(radiance,sr.rgb,sr.a*smoothstep(.34,.2,material.roughness));}
#endif` : ''))
      .replace('#include <opaque_fragment>', `{vec3 hL=diffuseColor.rgb*headL(vWP);outgoingLight+=hL/(1.+dot(hL,vec3(.33))*mix(2.6,.5,uPost))+diffuseColor.rgb*streetL(vWP,wn)*pA;}${o.last || ''}\noutgoingLight=haze(outgoingLight,vWP);${o.far || ''}outgoingLight=min(outgoingLight,vec3(60.));if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b>=0.))outgoingLight=vec3(0.);\n#include <opaque_fragment>\ngl_FragColor.a=mix(1.,1./gl_FragCoord.w,uPost);`);
  };
  mat.customProgramCacheKey = () => (o.key || 'plain') + tx.length + (glossy(o) ? 's' : ''); return mat;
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
/* numbers that are on the graphics card need no second copy here. keep: lists somebody still reads or changes */
const gone = function () { this.array = null; }, freeUp = (g, keep = [], ix = 0) => { if (!g.boundingSphere) g.computeBoundingSphere(); for (const k in g.attributes) if (!keep.includes(k) && !g.attributes[k].isInstancedBufferAttribute) g.attributes[k].onUpload(gone); if (g.index && !ix) g.index.onUpload(gone); return g; };
/* a phone may take the card away while the game is in the background. What was freed cannot be sent again, so the page starts afresh */
$('view').addEventListener('webglcontextrestored', () => location.reload());
const std = (p, o) => patch(new THREE.MeshStandardMaterial(p), o);

/* ---------- sun and sky ---------- */
const sun = new THREE.DirectionalLight(0xffffff, 2), sun2 = new THREE.DirectionalLight(0xffffff, 0); scene.add(sun, sun.target, sun2, sun2.target);
const SH = 42, SF = 330;
for (const [l, r] of [[sun, SH], [sun2, SF]]) { l.castShadow = true; const c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r === SH ? 420 : 1000; l.shadow.bias = r === SH ? -.0004 : -.0012; l.shadow.normalBias = r === SH ? .035 : .45; l.shadow.radius = 1; }
sun2.shadow.autoUpdate = false;
/* things that move, or are small, stay out of the wide shadow picture, which is only redrawn now and then */
const DYN = [], nearShade = m => { let c = 0; if (m.isInstancedMesh) { const a = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 4), 4); a.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('aVl', a); DYN.push(m); } m.onBeforeShadow = (r, o, cm, sc) => { c = m.count; if (sc !== sun.shadow.camera) m.count = 0; else if (m.sh !== undefined) m.count = m.sh; }; m.onAfterShadow = () => { m.count = c; }; return m; };
const DIM = { Night: .02, Noon: 1.95, Morning: .95, Evening: .42 }, GREY = { Rain: .7, Noon: .7, Morning: .6, Evening: .3 }; /* GREY: how much of the sky picture's blue is taken out of the light it gives. City haze scatters every colour, so shade there is not blue */
const SKY = { Morning: { el: 20, u: .6 }, Noon: { el: 48, u: .595 }, Evening: { el: 6, u: .6 }, Night: { el: 60, u: .601 }, Rain: { el: 48, u: .582 } }, SKYC = {};
/* az is where the sun stands; the picture is turned so its sun is there too */
const skyOff = (k, az) => { const a = az * Math.PI / 180, th = Math.atan2(-Math.cos(a), Math.sin(a)); return SKY[k].u - (th / 6.28319 + .5); };
const WARM = [1.22, 1, .74], pm = new THREE.PMREMGenerator(renderer);
function loadSky(k, az) {
  if (SKYC[k]) return SKYC[k];
  return SKYC[k] = (async () => {
    const [i, b] = await Promise.all([img(`assets/sky/${k}${!PHONE && renderer.capabilities.maxTextureSize >= 8192 ? 6 : ''}.webp`), Load.wrap(retry(() => fetch(`assets/sky/${k}.bin`).then(r => { if (!r.ok) throw new Error('Could not load sky'); return r.arrayBuffer(); })))]); const t = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = false; t.needsUpdate = true;
    const s = new Uint8Array(b), d = new Uint16Array(256 * 128 * 4), H = THREE.DataUtils.toHalfFloat, off = Math.round(skyOff(k, az) * 256), up = new THREE.Color(0, 0, 0); let n = 0;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const q = (y * 256 + ((x + off) % 256 + 256) % 256) * 4, e = Math.pow(2, s[q + 3] - 136), o = ((127 - y) * 256 + x) * 4; const lm = s[q] * .3 + s[q + 1] * .6 + s[q + 2] * .1; for (let c = 0; c < 3; c++) d[o + c] = H((GREY[k] ? s[q + c] * (1 - GREY[k]) + lm * GREY[k] : s[q + c]) * e * (k === 'Evening' ? WARM[c] : 1)); d[o + 3] = H(1); if (y > 40 && y < 62) { up.r += s[q] * e; up.g += s[q + 1] * e; up.b += s[q + 2] * e; n++; } }
    const e = new THREE.DataTexture(d, 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); e.mapping = THREE.EquirectangularReflectionMapping; e.minFilter = e.magFilter = THREE.LinearFilter; e.wrapS = THREE.RepeatWrapping; e.needsUpdate = true; const env = pm.fromEquirectangular(e).texture; e.dispose(); return { t, env, off: skyOff(k, az), hor: up.multiplyScalar(1 / n) };
  })();
}
const skyU = { uPost: U.uPost, uT: U.uT, uBl: U.uBl, uHz: U.uHz, a: { value: null }, b: { value: null }, oa: { value: 0 }, ob: { value: 0 }, k: { value: 1 }, da: { value: 1 }, db: { value: 1 }, uFogC: U.uFogC, uFogS: U.uFogS, uSunD: U.uSunD, uNight: U.uNight, uWet: U.uWet, uFog: U.uFog, sunC: { value: new THREE.Color(0, 0, 0) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D a,b;uniform float uPost,uT,oa,ob,k,da,db,uNight,uWet;uniform vec3 uFogC,uFogS,uSunD,sunC,uBl,uHz;varying vec3 d;${AIRC}${HASH}
  vec3 S(sampler2D t,float o,vec3 v){float u=atan(v.z,v.x)/6.28318531+.5+o;vec2 p=vec2(u,(.5-asin(clamp(max(v.y,.004),-1.,1.))/3.14159265)/.53);vec3 e=pow(textureLod(t,p,0.).rgb,vec3(2.2));return e/max(1.-e,.04);}
  void main(){vec3 v=normalize(d);float s=max(dot(v,uSunD),0.),dr=.02*sin(uT*.0012)*(1.-smoothstep(.75,.97,s)); /* the clouds drift, slowly; the sun in the picture stays put */
  vec3 c=k<1.?mix(S(a,oa+dr,v)*da,S(b,ob+dr,v)*db,k):S(b,ob+dr,v)*db;{float q=dot(c,vec3(.3,.6,.1)),w=smoothstep(.02,.32,(c.b-c.r)/max(c.b,.01));c=mix(c*1.04,vec3(q)*uBl,w*.85*(1.-uNight)*(1.-uWet));c=mix(c,vec3(q)*vec3(1.,1.,.99),uWet*.8);}
  float up=max(v.y,0.);c=mix(c,airC(v),max(exp(-up*26.)*.95,exp(-up*uHz.y)*uHz.x));c+=sunC*(pow(s,6000.)*60.+pow(s,350.)*1.1+pow(s,40.)*.06+pow(s,7.)*uHz.z);
  if(uNight>.5&&v.y>.05){vec2 q=floor(v.xz/(v.y+.3)*210.);c+=step(.9992,h1(q))*.03*h1(q+3.)*smoothstep(.25,.7,v.y);}if(uNight>.5)c+=vec3(.022,.014,.008)*uNight*exp(-up*6.);
  gl_FragColor=vec4(c,1.+uPost*4000.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` })); sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);
/* sun and si: colour and strength of the disk measured in each sky picture (Noon 4.5 against 1.45 from the whole sky). env 1 is the sky as it was photographed.
   Evening is measured at 6 degrees; our sun stands at 15. Shade gets about twice the measured sky light by day: an eye sees into shade, a camera does not. More sky light and less gain than measured, so lit walls stay orange and shade stays blue */
const TIMES = {
  Morning: { sun: [1, .72, .43], si: 8.4, el: 19, az: 95, n: 0, env: 1.45, ex: 1.02, hu: .5, fog: [.68, .61, .54], fs: [2.1, 1.45, .85], fd: .0018, fh: .026, bl: [.7, .96, 1.3], hz: [.72, 4.6, .1], wet: { env: 1.5, ex: 1 } },
  Noon: { sun: [1, .93, .8], si: 10.6, el: 52, az: 150, n: 0, env: 1.12, ex: .7, hu: .6, fog: [.9, .91, .88], fs: [1.4, 1.3, 1.1], fd: .0018, fh: .01, bl: [.42, .92, 1.75], hz: [.86, 3.7, .22], mk: .4, wet: { si: 10.4, env: .8, ex: .82, fog: [1.26, 1.24, 1.16], fs: [1.8, 1.7, 1.5], fd: .0023, mk: 1 } },
  Evening: { sun: [1, .51, .19], si: 10.5, el: 11, az: 262, n: .25, env: 1.05, ex: 1.1, hu: .7, fog: [.62, .41, .27], fs: [2.6, 1.08, .34], fd: .0016, bl: [.86, .84, 1.14], hz: [.7, 5.4, .22], fh: .02, wet: { env: 1, ex: 1.45 } },
  Night: { sun: '#9fb4e8', si: .07, el: 55, az: 120, n: 1, env: .2, ex: 1.7, fog: [.058, .041, .028], fs: [.04, .032, .028], fd: .0017, fh: .012, hz: [.45, 6, 0] }
};
const uHu = { value: 0 }, NOW = {}; let timeName = 'Evening', rainOn = false, rainAmt = 0, skyNow = null, envI = 1;
const skyName = () => rainOn && timeName !== 'Night' ? 'Rain' : timeName;
let snapSky = false;
function setTime(n, instant) { timeName = n; if (instant) { snapSky = true; rainAmt = rainOn ? 1 : 0; stepSky(99); } }
function wantSky() {
  const k = skyName(); if (wantSky.k === k) return wantSky.p; wantSky.k = k; const az = k === 'Rain' ? 150 : TIMES[k].az;
  return wantSky.p = Promise.resolve(loadSky(k, az)).then(s => { if (wantSky.k !== k) return; const first = !skyNow; skyU.a.value = first ? s.t : skyU.b.value; skyU.oa.value = first ? s.off : skyU.ob.value; skyU.da.value = first ? 1 : skyU.db.value; skyU.b.value = s.t; skyU.ob.value = s.off; skyU.db.value = DIM[k] || 1; skyU.k.value = first || snapSky ? 1 : 0; snapSky = false; skyNow = s; scene.environment = s.env; });
}
const _c = new THREE.Color();
function stepSky(dt) {
  wantSky(); uHu.value += ((TIMES[timeName].hu || 0) * (1 - rainAmt) - uHu.value) * Math.min(1, dt * 1.8); const T0 = TIMES[timeName], wt = T0.wet, t = wt && rainAmt > 0 ? { ...T0 } : T0; if (t !== T0) for (const q in wt) t[q] = Array.isArray(wt[q]) ? wt[q].map((v, i) => lerp(T0[q][i], v, rainAmt)) : lerp(T0[q], wt[q], rainAmt); const k = 1 - Math.exp(-dt * 1.8), F = (o, v) => NOW[o] = NOW[o] === undefined ? v : lerp(NOW[o], v, k), C = (o, h) => { const q = Array.isArray(h) ? new THREE.Color(...h) : lin(h); NOW[o] = NOW[o] || q.clone(); return NOW[o].lerp(q, k); };
  rainAmt = clamp(rainAmt + (rainOn ? dt : -dt) * .5, 0, 1); const g = rainAmt, nt = F('n', t.n);
  skyU.k.value = Math.min(1, skyU.k.value + dt * .8); sun.color.copy(C('sun', t.sun)); sun.intensity = F('si', t.si) * (1 - g * .86); sun2.color.copy(sun.color); sun2.intensity = .0001;
  const el = F('el', t.el) * Math.PI / 180, az = F('az', t.az) * Math.PI / 180; U.uSunD.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); skyU.sunC.value.copy(sun.color).multiplyScalar(timeName === 'Night' ? .05 : 1 - g);
  U.uNight.value = Math.max(nt, g * .25); U.uWet.value = g; scene.environmentIntensity = F('env', t.env) * (1 - g * (t.mk ? .56 : .35)); U.uExp.value = renderer.toneMappingExposure = F('ex', t.ex) * (1 + g * .1);
  const grey = nt > .8 ? new THREE.Color(.03, .03, .033) : new THREE.Color(.5, .505, .5); U.uFogC.value.copy(C('fog', t.fog)).lerp(grey, g * .9); U.uFogS.value.copy(C('fs', t.fs)).lerp(grey, g * .95); U.uSky.value.copy(U.uFogC.value); U.uSh.value = (g > .5 || nt > .8) ? 0 : Q.sh;
  U.uFog.value.set(F('fd', t.fd) * (1 + g * (nt > .8 ? 1.6 : .9)), viewR * 1.02, F('fh', t.fh) * (1 - g * .5), F('mk', t.mk || 0) * (1 - g)); { const b = t.bl || [.7, .95, 1.3], h = t.hz; U.uBl.value.set(F('b0', b[0]), F('b1', b[1]), F('b2', b[2])); U.uHz.value.set(F('h0', h[0]), F('h1', h[1]), F('h2', h[2]) * (1 - g)); }
  /* sunlight coming back off warm ground and walls, about half of them lit; what the sky gives them comes on top */
  const day = 1 - Math.min(1, nt * 1.2), S = sun.color, I = sun.intensity, up = I * Math.sin(el), sd = I * Math.cos(el), e = scene.environmentIntensity * (skyNow ? 1 : .5), h = skyNow ? skyNow.hor : S;
  U.uBG.value.setRGB(S.r * .27, S.g * .225, S.b * .165).multiplyScalar(up * (.62 - .24 * U.uFog.value.w)); U.uBW.value.setRGB((S.r * sd * .3 + h.r * e) * .42, (S.g * sd * .3 + h.g * e) * .34, (S.b * sd * .3 + h.b * e) * .27);
  U.uStC.value.copy(U.uBW.value).multiplyScalar(.36).add(_c.copy(U.uBG.value).multiplyScalar(.1)); U.uFr.value = (U.uFr.value + 1) % 64;
}
/* ---------- how open the sky is ---------- */
/* the streets are drawn once from straight above (heights only), then every square metre asks in 8 directions how high its surroundings stand. Redrawn after 40 m */
const Open = (() => {
  const SZ = 256, L = new THREE.DirectionalLight(), c = L.shadow.camera; c.left = c.bottom = -SZ / 2; c.right = c.top = SZ / 2; c.near = 1; c.far = 330; c.updateProjectionMatrix(); L.castShadow = true;
  const rt = new THREE.WebGLRenderTarget(SZ, SZ, { depthBuffer: false, generateMipmaps: false }), u = { H: { value: null }, M: { value: new THREE.Matrix4() }, c: { value: new THREE.Vector2() } };
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `#include <packing>
   varying vec2 v;uniform sampler2D H;uniform mat4 M;uniform vec2 c;float h(vec2 p){vec4 q=M*vec4(p.x,0.,p.y,1.);vec2 u=q.xy/q.w;if(max(abs(u.x-.5),abs(u.y-.5))>.499)return 0.;return max(0.,299.-unpackRGBAToDepth(texture2D(H,u))*329.);}
   void main(){vec2 p=(v-.5)*${SZ}.+c;float h0=h(p);vec3 y=vec3(1.,5.,14.),s=vec3(0.),n=vec3(0.);for(int i=0;i<8;i++){float a=(float(i)+.5)*.7854;vec2 d=vec2(cos(a),sin(a));vec3 e=vec3(0.),o=vec3(0.);for(int j=0;j<7;j++){float r=j==0?1.5:j==1?3.2:j==2?5.5:j==3?9.:j==4?14.:j==5?22.:36.;vec3 k=(vec3(h(p+d*r))-y)/r;e=max(e,k);if(j<5)o=max(o,step(k,vec3(0.))*(1.-r/16.));}s+=1.-e/sqrt(1.+e*e);n+=o;}
    vec3 cv=step(y+.6,vec3(h0));gl_FragColor=vec4(mix(s/8.,n/8.*.42,cv),h0/51.);}` });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(tri, m), qs = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; qs.add(q);
  const O = { x: 1e9, z: 0, want: false, drawn: false, n: 0, mat: m, qs, oc, light: L,
    /* asked every frame; does something only after moving, or when more of the city has loaded */
    tick() { const p = cam.position; if (typeof chunks !== 'undefined' && chunks.size !== O.k) { O.k = chunks.size; O.late = 20; } if (O.late && !--O.late || Math.hypot(p.x - O.x, p.z - O.z) > 40) { O.x = Math.round(p.x); O.z = Math.round(p.z); O.want = true; L.shadow.mapSize.set(512, 512); L.position.set(O.x, 300, O.z); L.target.position.set(O.x, 0, O.z); L.updateMatrixWorld(); L.target.updateMatrixWorld(); } 
      if (O.drawn) { O.drawn = false; u.H.value = L.shadow.map.texture; u.M.value.copy(L.shadow.matrix); u.c.value.set(O.x, O.z); const r = renderer.getRenderTarget(), e = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.render(qs, oc); renderer.setRenderTarget(r); renderer.shadowMap.enabled = e; U.tSV.value = rt.texture; U.uSVm.value.set(O.x, O.z, 1 / SZ, 1); O.n++; lamps(); } } };
  /* pools of light under the street lamps, painted into the same square: warm sodium here, whiter LED there */
  const lrt = new THREE.WebGLRenderTarget(SZ, SZ, { type: renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false }), lg = new THREE.BufferGeometry(); lg.isInstancedBufferGeometry = true; lg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); const LN = 1100, la = new THREE.InstancedBufferAttribute(new Float32Array(LN * 4), 4); lg.setAttribute('l', la);
  const ls = new THREE.Scene(), lq = new THREE.Mesh(lg, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: 5, blendSrc: 201, blendDst: 201, uniforms: { c: u.c }, vertexShader: `attribute vec4 l;uniform vec2 c;varying vec2 v;varying float w,r;void main(){r=l.z;v=position.xy*(r>0.?r:22.);w=l.w;gl_Position=vec4((l.xy-c+v)/${SZ / 2}.,0.,1.);}`, fragmentShader: `varying vec2 v;varying float w,r;void main(){float d=dot(v,v);
    /* r: light falling out of an open shop, r metres wide; w picks tube white, warm bulb or cool LED, and how strong */
    if(r>0.){float k=max(1.-d/(r*r),0.);gl_FragColor=vec4((w<.4?vec3(.86,1.,.90):w<.75?vec3(1.,.80,.52):vec3(.86,.94,1.))*k*k*(.28+.3*fract(w*7.)),1.);return;}
    float k=1.3/pow(1.+d/34.,2.)*smoothstep(484.,250.,d);gl_FragColor=vec4(mix(vec3(1.,.60,.25),vec3(.80,.90,.98)*.95,step(.62,w))*k,1.);}` })); lq.frustumCulled = false; ls.add(lq);
  setInterval(() => { if (O.n && U.uNight.value > .3 && !document.hidden) lamps(); }, 700);
  function lamps() {
    let n = 0; 
    if (typeof Scatter !== 'undefined') for (const [k, hs] of [['lamp', [1.75]], ['lamp2', [-2.2, 2.2]], ['lamp3', [0]], ['lantern', [0]]]) for (const g of Scatter.K[k] || []) { const a = g.parts[0].instanceMatrix.array; for (let i = 0; i < g.c; i++) { const o = i * 16, x = a[o + 12], z = a[o + 14]; if (Math.abs(x - O.x) > 145 || Math.abs(z - O.z) > 145) continue; for (const h of hs) if (n < LN) la.setXYZW(n++, x + a[o + 8] * h, z + a[o + 10] * h, 0, hash(Math.round(x / 90) * 7 + Math.round(z / 90))); } }
    if (typeof chunks !== 'undefined') for (const g of chunks.values()) { const L = g.userData.glow; if (L && Math.abs(g.userData.x - O.x) < 330 && Math.abs(g.userData.z - O.z) < 330) for (let i = 0; i < L.length && n < LN; i += 3) if (Math.abs(L[i] - O.x) < 132 && Math.abs(L[i + 1] - O.z) < 132) la.setXYZW(n++, L[i], L[i + 1], 4.6 + L[i + 2] * 2, L[i + 2]); }
    lg.instanceCount = n; la.needsUpdate = true; const r = renderer.getRenderTarget(), e = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.setRenderTarget(lrt); renderer.render(ls, oc); renderer.setRenderTarget(r); renderer.shadowMap.enabled = e; U.tLm.value = lrt.texture;
  }
  const f = renderer.shadowMap.render; renderer.shadowMap.render = function (l, sc, cm) { if (O.want && sc === scene && cm === cam) { O.want = false; const a = this.needsUpdate, b = this.autoUpdate; this.autoUpdate = true; f.call(this, [L], sc, cm); this.autoUpdate = b; this.needsUpdate = a; O.drawn = true; } f.call(this, l, sc, cm); };
  return O;
})();
/* v: how the eye itself moves. A drop is smeared along its path as the eye sees it, so at speed the rain leans towards you */
const rain = (() => { const n = 5000, p = new Float32Array(n * 6), o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = i < 1600 ? 8 : 22, x = rnd(-q, q), y = rnd(0, 22), z = rnd(-q, q); p.set([x, y, z, x, y, z], i * 6); o[i * 2 + 1] = rnd(.016, .036); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('o', new THREE.BufferAttribute(o, 1)); const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201, uniforms: { uT: U.uT, c: { value: new THREE.Vector3() }, a: { value: 0 }, v: { value: new THREE.Vector3() }, uSky: U.uSky }, vertexShader: 'attribute float o;uniform float uT;uniform vec3 c,v;varying float f;void main(){vec3 p=position,w=vec3(2.6+sin(uT*.31)*1.2,-19.,.9);p.y-=uT*19.;p.x+=uT*2.6;float b=gl_VertexID<3200?8.:22.;p=mod(p-c+b,vec3(b*2.,22.,b*2.))-vec3(b,8.,b);float d=length(p);f=smoothstep(.9,2.6,d)*mix(1.,.5,smoothstep(6.,22.,d))*(o>0.?.35:1.);p-=(w-v)*o;gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.);}', fragmentShader: 'uniform float a;uniform vec3 uSky;varying float f;void main(){gl_FragColor=vec4(uSky*1.12+.02,a*.2*f);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 50; scene.add(m); return m; })();

/* ---------- things that move: where each one stood a frame ago, for steady edges and motion blur. On the lowest setting they get a soft dark patch underneath instead ---------- */
/* a crowd or a stream of traffic is drawn from fixed lists. Empty lists are skipped, and those standing inside the near shadow picture come first, so only they are drawn into it */
const Sorts = [], _fr = new THREE.Frustum(), _fm = new THREE.Matrix4(), _sp = new THREE.Sphere(new THREE.Vector3(), 3), allBack = () => { for (const m of Sorts) { m.count = m.full; m.visible = m.full > 0; } Sorts.length = 0; };
const sortCrowd = m => {
  const n = m.count, on = n > 0; if (m.visible !== on) m.visible = on; if (!on) return; const e = sun.shadow.camera.matrixWorldInverse.elements, A = m.instanceMatrix.array, R = SH + 5; let k = 0, k2 = 0; m.full = n; Sorts.push(m);
  const L = m.lists = m.lists || [m.instanceMatrix, m.instanceColor, ...Object.entries(m.geometry.attributes).filter(([q, a]) => a.isInstancedBufferAttribute && q !== 'aVl').map(q => q[1])].filter(Boolean);
  const cx = cam.position.x, cz = cam.position.z; /* people farther off keep only the soft contact shade */
  const near = i => { const o = i * 16, x = A[o + 12], y = A[o + 13], z = A[o + 14]; if (m.fig && (x - cx) ** 2 + (z - cz) ** 2 > 700) return false; return Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) < R && Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) < R; };
  const swap = (i, k) => { if (i !== k) for (const a of L) { const s = a.itemSize, q = a.array; for (let j = 0; j < s; j++) { const t = q[i * s + j]; q[i * s + j] = q[k * s + j]; q[k * s + j] = t; } a.needsUpdate = true; } };
  { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); _sp.radius = (m.fig ? 1.3 : g.boundingSphere.radius + 1) + Sorts.reach; let c = 0; for (let i = 0; i < n; i++) { const o = i * 16; _sp.center.set(A[o + 12], A[o + 13] + 1, A[o + 14]); if (_fr.intersectsSphere(_sp)) swap(i, c++); } k2 = c; }
  for (let i = 0; i < k2; i++) if (near(i)) swap(i, k++);
  m.count = k2; m.sh = k; m.castShadow = k > 0; m.visible = k2 > 0;
};
/* ground drawn as one piece for the whole city: only the stretch round the player is handed to the card, in the same order as before */
const Near = { L: [], x: 1e9, z: 0, r: 0,
  add(m) { const I = m.geometry.index.array, A = m.geometry.attributes.position.array, B = 96, n = Math.ceil(I.length / B), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (let j = i * B; j < Math.min(I.length, i * B + B); j++) { const x = A[I[j] * 3], z = A[I[j] * 3 + 2]; if (x < a) a = x; if (x > d) d = x; if (z < c) c = z; if (z > e) e = z; } b.set([a, c, d, e], i * 4); } m.geometry.setIndex(new THREE.BufferAttribute(I.slice(), 1).setUsage(THREE.DynamicDrawUsage)); this.L.push([m.geometry, I, b, B]); this.x = 1e9; return m; },
  tick() { const p = cam.position, r = viewR + 130; if (r === this.r && Math.hypot(p.x - this.x, p.z - this.z) < 80) return; this.x = p.x; this.z = p.z; this.r = r;
    for (const [g, I, b, B] of this.L) { const o = g.index; let n = 0; for (let i = 0; i * B < I.length; i++) { const k = i * 4; if (b[k] > p.x + r || b[k + 2] < p.x - r || b[k + 1] > p.z + r || b[k + 3] < p.z - r) continue; const s = I.subarray(i * B, i * B + B); o.array.set(s, n); n += s.length; } g.setDrawRange(0, n); o.clearUpdateRanges(); o.addUpdateRange(0, n); o.needsUpdate = true; } }
};
const Moves = (() => {
  const v = new THREE.Vector3(), G = new Map(); let blob = null;
  const B = 220, mk = () => { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: .45 } }, vertexShader: 'varying vec2 v;varying float f;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);f=smoothstep(55.,30.,-p.z);gl_Position=projectionMatrix*p;gl_Position.z-=.0006*gl_Position.w;}', fragmentShader: 'varying vec2 v;varying float f;uniform float k;void main(){vec2 q=v*v;float r=sqrt(q.x*q.x+q.y*q.y);gl_FragColor=vec4(0.,0.,0.,k*f*smoothstep(1.,.25,r));}' }), B); m.frustumCulled = false; m.renderOrder = 5; m.count = 0; scene.add(m); return m; };
  return { step(post) {
    Near.tick(); for (const g of G.values()) { const t = g.a; g.a = g.b; g.b = t; g.n = g.k; g.k = 0; }
    cam.updateMatrixWorld(); _fr.setFromProjectionMatrix(_fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); { const y = U.uSunD.value.y; Sorts.reach = Math.min(14, 1.8 / Math.max(.05, Math.tan(Math.asin(clamp(y, .05, .999))))); }
    let n = 0; if (!post && opts.noBlob) { if (blob) blob.count = 0; return; } if (!post) blob = blob || mk();
    for (const m of DYN) {
      if (m.instanceMatrix.count > 1) sortCrowd(m); let g = G.get(m.material); if (!g) G.set(m.material, g = { a: [], b: [], n: 0, k: 0 }); if (!m.count || !m.visible) continue; const I = m.instanceMatrix.array, A = m.geometry.attributes.aVl, W = m.matrixWorld; if (m.parent && m.parent.parent) m.updateWorldMatrix(true, false);
      const turn = Math.atan2(W.elements[8], W.elements[10]); m.userData.go = false;
      for (let i = 0; i < m.count; i++) {
        const o = i * 16; v.set(I[o + 12], I[o + 13], I[o + 14]).applyMatrix4(W); const y = Math.atan2(I[o + 8], I[o + 10]) + turn;
        if (post) { const ex = v.x - cam.position.x, ez = v.z - cam.position.z; if (ex * ex + ez * ez > (m.fig ? 400 : tier === 'High' ? 3600 : 2000)) { A.setXYZW(i, 0, 0, 0, 0); continue; } let bd = 9, b = -1; for (let j = 0; j < g.n; j++) { const q = j * 4, dx = g.a[q] - v.x, dz = g.a[q + 2] - v.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = q; } } const c = g.k++ * 4; g.b[c] = v.x; g.b[c + 1] = v.y; g.b[c + 2] = v.z; g.b[c + 3] = y; if (b >= 0) { const dy = g.a[b + 3] - y; const mx = v.x - g.a[b], my = v.y - g.a[b + 1], mz = v.z - g.a[b + 2]; A.setXYZW(i, mx, my, mz, Math.abs(dy) < .3 ? dy : 0); if (Math.abs(mx) + Math.abs(my) + Math.abs(mz) + Math.abs(dy) > .0015) m.userData.go = true; } else A.setXYZW(i, 0, 0, 0, 0); }
        else if (n < B && m.receiveShadow && !m.userData.noBlob) { const bb = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox), dx = v.x - cam.position.x, dz = v.z - cam.position.z; if (dx * dx + dz * dz > 3000) continue; const w = m.fig ? .8 : Math.min(3.4, bb.max.x - bb.min.x) * 1.35 + .15, l = m.fig ? .8 : Math.min(13, bb.max.z - bb.min.z) * 1.12 + .15, c = Math.cos(y), s = Math.sin(y), a = blob.instanceMatrix.array, q = n++ * 16; a[q] = c * w; a[q + 1] = 0; a[q + 2] = -s * w; a[q + 3] = 0; a[q + 4] = 0; a[q + 5] = 1; a[q + 6] = 0; a[q + 7] = 0; a[q + 8] = s * l; a[q + 9] = 0; a[q + 10] = c * l; a[q + 11] = 0; a[q + 12] = v.x; a[q + 13] = v.y + .035; a[q + 14] = v.z; a[q + 15] = 1; }
      }
      if (post && (m.userData.go || m.userData.was)) A.needsUpdate = true; m.userData.was = m.userData.go;
    }
    if (blob) { blob.count = post ? 0 : n; if (n) blob.instanceMatrix.needsUpdate = true; }
  } };
})();

/* ---------- the picture after the scene is drawn ----------
   scene (colour + distance) > motion of moving things and the cockpit (all else is worked out from the camera) > close shade with colour bounce, half size > light pass (close shade, short sun shadows, light in the air)
   > steady edges over time > glow and exposure > motion blur, sharpen, film */
/* stand-ins for what moves: same shape and same vertex code, but they only write how far each dot has moved since the last frame */
const Ghosts = (() => {
  const S = new THREE.Scene(), L = [], mats = new Map(), done = new WeakSet(); S.matrixWorldAutoUpdate = false; const uD = { value: null };
  const mat = (m, rig) => { let g = mats.get(m); if (g) return g; const o = m.userData.o || {}; mats.set(m, g = new THREE.ShaderMaterial({ side: m.side, blending: 0, toneMapped: false, uniforms: { ...U, ...(o.uni || {}), tD: uD },
    vertexShader: `uniform float uT;uniform mat4 uPVP,uRig;varying vec4 gC,gQ;varying vec3 vWP,vWN;${rig ? '' : 'attribute vec4 aVl;'}${o.vhead || ''}
    void main(){vec3 objectNormal=normal;${o.vnorm || ''}\nvec3 transformed=position;${o.vert || ''}\nvec4 w=vec4(transformed,1.),ce=vec4(0.,0.,0.,1.);
    #ifdef USE_INSTANCING
    w=instanceMatrix*w;ce=instanceMatrix*ce;
    #endif
    w=modelMatrix*w;ce=modelMatrix*ce;vWP=w.xyz;vWN=objectNormal;${rig ? 'vec4 b=uRig*w;' : 'vec3 r=w.xyz-ce.xyz;float c=cos(aVl.w),sn=sin(aVl.w);vec4 b=vec4(ce.xyz-aVl.xyz+vec3(r.x*c+r.z*sn,r.y,r.z*c-r.x*sn),1.);'}
    gC=projectionMatrix*viewMatrix*w;gQ=uPVP*b;gl_Position=gC;${rig ? '' : 'if(dot(aVl,aVl)<1e-9)gl_Position=vec4(0.,0.,9.,1.);'}}`,
    fragmentShader: `uniform sampler2D tD;varying vec4 gC,gQ;void main(){if(gC.w>texelFetch(tD,ivec2(gl_FragCoord.xy),0).a*1.03+.04)discard;gl_FragColor=vec4((gC.xy/gC.w-gQ.xy/max(gQ.w,.02))*.5,0.,${/^(mir|lcd)$/.test(o.key) ? '2.' : '1.'});}` })); return g; };
  const add = (m, rig, root) => { const g = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat(m.material, rig), 1) : new THREE.Mesh(m.geometry, mat(m.material, rig)); if (m.isInstancedMesh) g.instanceMatrix = m.instanceMatrix; g.matrixAutoUpdate = g.matrixWorldAutoUpdate = false; g.frustumCulled = false; g.matrixWorld = m.matrixWorld; S.add(g); L.push([m, g, root]); };
  /* everything nearer than 1.35 m is your own vehicle (the last pass counts on that too), so its movement is worked out from the distance in one flat pass. Only its glass, screens and long parts are drawn again */
  const uRO = { value: new THREE.Matrix4() }, uP = { value: new THREE.Vector4() }, _v = new THREE.Vector3(), reach = o => { const A = o.geometry.attributes.position; if (!A || !A.array) return 9; o.updateWorldMatrix(true, false); let f = 0; for (let i = 0; i < A.count; i++) { _v.fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (-_v.z > f) f = -_v.z; } return f; };
  const own = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: 0, toneMapped: false, uniforms: { tD: uD, uRO, uP }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tD;uniform mat4 uRO;uniform vec4 uP;varying vec2 v;void main(){float d=texelFetch(tD,ivec2(gl_FragCoord.xy),0).a;if(d>1.35)discard;vec4 q=uRO*vec4(v*uP.xy*d,-d,1.);gl_FragColor=vec4((v-q.xy/max(q.w,.02))*.5,0.,1.);}' })); own.frustumCulled = false; own.renderOrder = -1; own.matrixWorldAutoUpdate = false; S.add(own);
  return { S, uD, uP, step(seat) {
    for (const m of DYN) if (!done.has(m)) { done.add(m); if (m.material.userData.o) add(m, false, null); }
    if (seat && !done.has(seat)) { done.add(seat); seat.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.material.userData.o && (/^(mir|lcd)$/.test(o.material.userData.o.key) || reach(o) > 1.3)) add(o, true, seat); }); } own.visible = !!seat; if (seat) uRO.value.multiplyMatrices(U.uPVP.value, U.uRig.value).multiply(cam.matrixWorld);
    let n = 0; for (const [m, g, root] of L) { let v = root ? root === seat : true; for (let q = m; v && q; q = q.parent) v = q.visible; if (m.isInstancedMesh) { g.count = m.count; v = v && m.count > 0 && m.userData.go; } g.visible = v; g.geometry = m.geometry; if (v) n++; } return n + (own.visible ? 1 : 0);
  } };
})();
const Post = (() => {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(tri); q.frustumCulled = false; const qs = new THREE.Scene(); qs.add(q);
  const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', all = [], mk = (f, u, d) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: 0, defines: d || {} }); all.push(m); return m; };
  let main, mv, cmp, hist = [], hi = 0, ao1, ao2, hd, bl, air, exT = [], xi = 0, cut = true, fr = 0; const V = () => ({ value: null });
  const D = V(), VT = V(), uRP = { value: new THREE.Matrix4() }, SM = [V(), V()], SX = [0, 1].map(() => ({ value: new THREE.Matrix4() })), P = { value: new THREE.Vector4() }, R = { value: new THREE.Vector2() }, C = V(), A = V(), Bl = V(), H = V(), EX = V(), Fr = U.uFr, uSV = { value: new THREE.Vector4() }, uNr = { value: 0 };
  /* distance from the eye travels in the alpha channel: reading a real depth buffer back is very slow with smooth edges on */
  const DEPTH = 'uniform sampler2D D;uniform vec4 P;float z(vec2 u){return textureLod(D,u,0.).a;}vec3 pos(vec2 u){float d=z(u);return vec3((u*2.-1.)*P.xy*d,-d);}', IGN = 'uniform float uFr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+uFr*5.588238,vec2(.06711056,.00583715))));}';
  const VEL = `uniform sampler2D VT;uniform mat4 uRP;vec3 vel(vec2 u,float d){vec4 k=textureLod(VT,u,0.);if(k.a>.5)return vec3(k.xy,k.a);vec4 q=uRP*vec4((u*2.-1.)*P.xy*d,-d,1.);return vec3(u-(q.xy/max(q.w,.02)*.5+.5),0.);}`;
  /* half-size colour and distance for the close shade. The middle of five points is taken, so hairline seams in the road (a dot wide, wrong distance) do not read as walls */
  const HD = V(), hdM = mk(`varying vec2 v;uniform sampler2D D;uniform vec2 R;float t(float x,float y){return textureLod(D,v+R*vec2(x,y),0.).a;}
  void main(){float a=t(-1.5,-1.5),b=t(1.5,-1.5),c=t(-1.5,1.5),d=t(1.5,1.5),e=t(.5,.5);vec2 p=vec2(min(a,b),max(a,b)),q=vec2(min(c,d),max(c,d));float f=max(p.x,q.x),g=min(p.y,q.y);gl_FragColor=vec4(textureLod(D,v,0.).rgb,max(min(f,g),min(max(f,g),e)));}`, { D, R });
  /* close shade: how much of the half dome over a point is blocked, by finding the horizon in a few directions (GTAO), and the colour of what blocks it */
  const aoM = mk(`varying vec2 v;uniform vec2 R;${DEPTH}${IGN}
  void main(){vec3 p=pos(v);float d=-p.z;if(d>120.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   vec3 a=pos(v+vec2(R.x,0.))-p,b=p-pos(v-vec2(R.x,0.)),c=pos(v+vec2(0.,R.y))-p,e=p-pos(v-vec2(0.,R.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)),V=-normalize(p);
   float g=ign(gl_FragCoord.xy),g2=fract(g*7.13+uFr*.618),rad=d<1.3?.12:1.7,vis=0.;vec2 ru=min(vec2(rad/d)/P.xy*.5,vec2(.2));vec3 gi=vec3(0.);
   if(ru.x<R.x*1.5){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   for(int i=0;i<SL;i++){float w=(float(i)+g)*3.14159/float(SL);vec2 dr=vec2(cos(w),sin(w));vec3 dv=vec3(dr,0.),ax=normalize(cross(dv,V)),t=cross(V,ax),pn=n-ax*dot(n,ax);float pl=length(pn)+1e-4,ga=sign(dot(t,pn))*acos(clamp(dot(pn,V)/pl,-1.,1.));vec2 h=vec2(-1.);
    for(int s=0;s<2;s++){float sg=s==0?-1.:1.,hh=-1.;for(int j=0;j<ST;j++){float k=(float(j)+g2)/float(ST);k=k*k*.94+.06;vec2 u=v+dr*sg*max(ru*k,R*float(j+1));if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;vec4 f=textureLod(D,u,0.);vec3 q=vec3((u*2.-1.)*P.xy*f.a,-f.a)-p;float l=length(q);vec3 qn=q/l;float co=mix(-1.,dot(qn,V),clamp(1.35-l/rad,0.,1.));if(co>hh){gi+=min(f.rgb,vec3(3.))*max(dot(n,qn)-.05,0.)*(co-hh)*clamp(1.2-l/rad,0.,1.);hh=co;}}h[s]=hh;}
    float h0=ga+max(-acos(h.x)-ga,-1.5708),h1=ga+min(acos(h.y)-ga,1.5708);vis+=pl*.25*(cos(ga)*2.+2.*(h0+h1)*sin(ga)-cos(2.*h0-ga)-cos(2.*h1-ga));}
   float f=smoothstep(120.,60.,d);gl_FragColor=vec4(gi/float(SL)*f,mix(1.,clamp(vis/float(SL),0.,1.),f));}`, { D: HD, P, R: { value: new THREE.Vector2() }, uFr: Fr }, { SL: 2, ST: 4 });
  const blM = mk(`varying vec2 v;uniform sampler2D A;uniform vec2 S;${DEPTH}void main(){float c=z(v),w=0.;vec4 s=vec4(0.);for(int i=-2;i<=2;i++){vec2 u=v+S*float(i);float k=exp(-float(i*i)*.22)*max(0.,1.-abs(z(u)-c)/(c*.03+.03));s+=texture2D(A,u)*k;w+=k;}gl_FragColor=w>0.?s/w:vec4(0.,0.,0.,1.);}`, { D, P, A, S: { value: new THREE.Vector2() } });
  /* the light pass. How much of a dot's light is sun and how much is sky is worked out again from the shadow map, the way the surface faces and the openness map.
     Close shade then only dims sky light, the short sun shadows only dim sunlight, and dividing the light out leaves the surface colour that bounced light falls on */
  const G = V(), cpU = { D, P, R, A, G, uFr: Fr, uSV, uAir: { value: 0 }, uNight: U.uNight, uCW: { value: new THREE.Matrix4() }, S0: SM[0], S1: SM[1], M0: SX[0], M1: SX[1], uSunI: { value: 0 }, uSkyI: { value: 1 }, tSV: U.tSV, uSVm: U.uSVm, uBG: U.uBG, uBW: U.uBW, uStC: U.uStC };
  const cpM = mk(`#include <packing>
  varying vec2 v;uniform sampler2D A,G,S0,S1;uniform vec2 R;uniform vec4 uSV;uniform float uAir,uNight,uSunI,uSkyI;uniform mat4 uCW,M0,M1;${DEPTH}${IGN}${SKYV}
  void main(){ivec2 px=ivec2(gl_FragCoord.xy);vec4 m=texelFetch(D,px,0);vec3 c=m.rgb;float d=m.a;
   if(d<120.){vec3 p=vec3((v*2.-1.)*P.xy*d,-d),a=pos(v+vec2(R.x,0.))-p,b=p-pos(v-vec2(R.x,0.)),cc=pos(v+vec2(0.,R.y))-p,ee=p-pos(v-vec2(0.,R.y)),n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(cc.z)<abs(ee.z)?cc:ee)),wp=(uCW*vec4(p,1.)).xyz,wn=mat3(uCW)*n;
    float mx=max(min(abs(a.z),abs(b.z)),min(abs(cc.z),abs(ee.z))),ok=1.-smoothstep(1.,1.6,mx/(.04+.035*d+.0016*d*d)); /* 0 on a soft edge, where the dot blends two distances and shade would speckle */
    float s=0.,nl=max(dot(n,uSV.xyz),0.);if(uSV.w>.01){vec3 q=(M0*vec4(wp+wn*.05,1.)).xyz;vec2 e=abs(q.xy-.5);if(max(e.x,e.y)<.49)s=step(q.z-.0012,unpackRGBAToDepth(textureLod(S0,q.xy,0.)));else{q=(M1*vec4(wp+wn*.5,1.)).xyz;e=abs(q.xy-.5);s=max(e.x,e.y)<.49?step(q.z-.002,unpackRGBAToDepth(textureLod(S1,q.xy,0.))):1.;}}
    float sv=skyV(wp,wn),eS=uSunI*nl*s,eK=uSkyI*mix(.28,1.,sv)*(.7+.3*wn.y)+dot(uBG*(.55-.45*wn.y)*(.35+.65*sv)+uBW*(1.-sv*.8)*.6,vec3(.33)),sk=eK/(eK+eS+1e-4);
   #ifdef AO
    vec4 ao=vec4(0.);float w=0.;for(int i=0;i<4;i++){vec2 u=v+(vec2(i&1,i>>1)*2.-1.)*R;float q=.02+max(0.,1.-abs(z(u)-d)/(d*.03+.03));ao+=textureLod(A,u,0.)*q;w+=q;}ao/=w;
    vec3 al=clamp(c*3.14159/(eK+eS+.02),0.,.8);float day=1.-uNight;vec3 x=al*day,o=vec3(pow(ao.a,1.35)),ob; o=mix(vec3(1.),o,ok);ob=max(o,((o*(2.04*x-.33)+(-4.79*x+.64))*o+(2.76*x+.69))*o);c*=mix(vec3(1.),ob,mix(.75,sk,day))*mix(1.,o.x,.18*(1.-sk));c+=ao.rgb*al*.5*day*ok;
   #endif
   #ifdef CS
    if(uSV.w>.01&&d<50.&&eS>.02&&ok>.5){float L=d<1.3?.07:min(.22+d*.02,.8),j=ign(gl_FragCoord.xy+3.),k=0.;for(int i=0;i<CS;i++){float t=(float(i)+.35+j*.8)/float(CS);t*=mix(t,1.,.4);vec3 q=p+uSV.xyz*L*t;vec2 u=q.xy/(-q.z*P.xy)*.5+.5;float e=-q.z-z(u);if(e>.012+.007*d&&e<.05+L*.45)k=max(k,1.-t*t*.8);}c*=1.-k*uSV.w*(1.-sk)*.88*smoothstep(50.,30.,d);}
   #endif
   }
   if(uAir>.5)c+=textureLod(G,v+(ign(gl_FragCoord.xy+9.)-.5)*R*5.,0.).rgb;
   gl_FragColor=vec4(min(c,vec3(400.)),d);}`, cpU, { CS: 10 });
  /* steady edges: every frame is drawn a fraction of a dot to the side and laid over the ones before, each point fetched from where it was. Old colour that no longer fits the neighbourhood is pulled in */
  const taU = { C, H, VT, R, D, P, uRP, uCut: { value: 1 } };
  const taM = mk(`varying vec2 v;uniform sampler2D C,H;uniform vec2 R;uniform float uCut;${DEPTH}${VEL}
  vec3 Y(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
  vec3 iY(vec3 c){float t=c.x-c.z;c=max(vec3(t+c.y,c.x+c.z,t-c.y),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.0025);}
  vec4 cr(vec2 u){vec2 s=1./R,p=u*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)*R,b=(c+w2/w)*R,e=(c+2.)*R;
   vec4 r=textureLod(H,vec2(b.x,a.y),0.)*w.x*w0.y+textureLod(H,vec2(a.x,b.y),0.)*w0.x*w.y+textureLod(H,b,0.)*w.x*w.y+textureLod(H,vec2(e.x,b.y),0.)*w3.x*w.y+textureLod(H,vec2(b.x,e.y),0.)*w.x*w3.y;return max(r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.);}
  void main(){ivec2 p=ivec2(gl_FragCoord.xy),mx=textureSize(C,0)-1,bp=p;vec4 c0=texelFetch(C,p,0);if(uCut>.5){gl_FragColor=c0;return;}vec3 c=Y(c0.rgb),m=c,s=c*c,lo=c,hi=c;float bd=c0.a;
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;ivec2 q=clamp(p+ivec2(x,y),ivec2(0),mx);vec4 t=texelFetch(C,q,0);vec3 k=Y(t.rgb);m+=k;s+=k*k;lo=min(lo,k);hi=max(hi,k);if(t.a<bd){bd=t.a;bp=q;}}
   vec3 k=vel((vec2(bp)+.5)*R,bd);vec2 u=v-k.xy;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){gl_FragColor=c0;return;}
   float sp=length(k.xy/R);m/=9.;s=sqrt(max(s/9.-m*m,0.));vec3 g=s*mix(1.35,1.,min(sp*.2,1.))+.0008;vec3 h=Y(cr(u).rgb),l=max(lo,m-g),r=min(hi,m+g),ce=(l+r)*.5,ex=(r-l)*.5+1e-5,o=h-ce;vec3 z3=abs(o/ex);float z1=max(z3.x,max(z3.y,z3.z));if(z1>1.)h=ce+o/z1;
   float a=mix(.075,.16,min(sp*.05,1.));if(texelFetch(VT,p,0).a>1.5)a=.45;gl_FragColor=vec4(iY(mix(h,c,a)),c0.a);}`, taU);
  /* only real lights glow: lamps, headlights, lit signs, sun glints. The bar is higher by day so white walls stay out. Alpha: brightness on a log scale for the exposure, the cockpit left out */
  let spare = null; const uRK = { value: 1 }, CRISP = `vec3 crisp(vec2 u){vec2 s=u/R,t=floor(s-.5)+.5,f=s-t,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,p0=(t-1.)*R,p3=(t+2.)*R,pm=(t+d/m)*R;vec4 r=vec4(textureLod(C,vec2(pm.x,p0.y),0.).rgb,1.)*m.x*a.y+vec4(textureLod(C,vec2(p0.x,pm.y),0.).rgb,1.)*a.x*m.y+vec4(textureLod(C,pm,0.).rgb,1.)*m.x*m.y+vec4(textureLod(C,vec2(p3.x,pm.y),0.).rgb,1.)*e.x*m.y+vec4(textureLod(C,vec2(pm.x,p3.y),0.).rgb,1.)*m.x*e.y;return max(r.rgb/r.a,0.);}`, cyM = mk(`varying vec2 v;uniform sampler2D C;uniform vec2 R;${CRISP}void main(){gl_FragColor=vec4(crisp(v),textureLod(C,v,0.).a);}`, { C, R });
  const brM = mk('varying vec2 v;uniform sampler2D C,EX;uniform float e,uNight,uNr;void main(){vec4 t=textureLod(C,v,0.);vec4 x=texelFetch(EX,ivec2(0),0);vec3 c=min(t.rgb*e*x.r,24.);float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(mix(3.,1.5,uNight),mix(9.,4.,uNight),l),t.a<uNr?x.g:log2(dot(min(t.rgb,vec3(6.)),vec3(.2126,.7152,.0722))+.002));}', { C, EX, e: U.uExp, uNight: U.uNight, uNr });
  /* the eye getting used to shade and sun, a little and slowly. x: gain, y: brightness seen */
  const exM = mk('uniform sampler2D B,EX;uniform float k,uNight,uDef;uniform vec3 K;void main(){vec4 p=texelFetch(EX,ivec2(0),0);float a=textureLod(B,vec2(.5),20.).a;float t=clamp(exp2((K.x-a)*.42),K.y,K.z);gl_FragColor=vec4(uDef>.5?t:mix(p.r,t,k),a,0.,1.);}', { B: Bl, EX, k: { value: .02 }, uNight: U.uNight, uDef: { value: 1 }, K: { value: new THREE.Vector3(-1.5, .8, 1.5) } });
  /* light hanging in the air, worked out small: sun shafts past trees and roofs, the headlight and the nearest street lamps */
  const Lp = Array.from({ length: 8 }, () => new THREE.Vector4()), aiU = { D, P, uCM: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector4() }, uSunD: U.uSunD, uSC: { value: new THREE.Color() }, uHP: U.uHP, uHD: U.uHD, uHead: U.uHead, uL: { value: Lp }, uMist: { value: 0 }, uLm: { value: 0 }, uFr: Fr };
  const aiM = mk(`varying vec2 v;uniform mat4 uCM;uniform vec4 uSun,uL[8];uniform vec3 uSunD,uSC,uHP,uHD;uniform float uHead,uMist,uLm;${DEPTH}${IGN}
  void main(){vec3 e=vec3((v*2.-1.)*P.xy,-1.);float el=length(e),far=z(v)*el;vec3 rd=mat3(uCM)*(e/el),ro=uCM[3].xyz,o=vec3(0.);float g=ign(gl_FragCoord.xy);
   if(uSun.z>0.){float k=pow(max(dot(rd,uSunD),0.),uSun.w);if(k>.004){vec2 st=(uSun.xy-v)/22.;float s=0.,w=1.,t=0.;for(int i=0;i<22;i++){vec2 u=v+st*(float(i)+g);s+=smoothstep(900.,2500.,z(clamp(u,.001,.999)))*w;t+=w;w*=.955;}o+=uSC*uSun.z*k*s/t;}}
   if(uHead>.01){float f=min(far,34.),d=f/9.,s=0.;for(int i=0;i<9;i++){vec3 q=ro+rd*d*(float(i)+g)-uHP;float l=length(q),c=dot(q/l,uHD);s+=smoothstep(.9,.995,c)/(1.+l*l*.02);}o+=vec3(1.,.9,.72)*uHead*uMist*s*d*mix(.55,.2,clamp(uMist*14.-.25,0.,1.));}
   if(uLm>.01)for(int i=0;i<8;i++){vec4 L=uL[i];if(L.w<=0.)continue;float t=clamp(dot(L.xyz-ro,rd),0.,far);vec3 q=ro+rd*t-L.xyz;float l=length(q)+.05;o+=vec3(1.,.7,.38)*uLm*L.w*uMist*smoothstep(.25,.98,-q.y/l)/(1.+l*l*.11)*2.6*smoothstep(1.,12.,t);}
   gl_FragColor=vec4(o,1.);}`, aiU); let lampT = 0;
  function airSet() {
    const s = U.uSunD.value, day = 1 - Math.min(1, U.uNight.value * 1.6), low = smooth(.72, .3, s.y), wetA = U.uWet.value; aiU.uCM.value.copy(cam.matrixWorld); const e = _air.copy(s).transformDirection(cam.matrixWorldInverse); const front = e.z < -.05; if (front) { const t = P.value; aiU.uSun.value.x = e.x / -e.z / t.x * .5 + .5; aiU.uSun.value.y = e.y / -e.z / t.y * .5 + .5; }
    aiU.uSun.value.z = front ? day * (1 - wetA) * lerp(.035, .3, low) : 0; aiU.uSun.value.w = lerp(14, 5, low); aiU.uSC.value.copy(sun.color).multiplyScalar(1.1); aiU.uMist.value = .021 + wetA * .009; aiU.uLm.value = smooth(.45, 1, U.uNight.value);
    if (aiU.uLm.value > .01 && --lampT < 0) { lampT = 12; const near = []; for (const [n, hs] of [['lamp', [1.75]], ['lamp2', [-2.2, 2.2]], ['lamp3', [0]]]) for (const k of Scatter.K[n] || []) { const a = k.parts[0].instanceMatrix.array; for (let i = 0; i < k.c; i++) { const o = i * 16, x = a[o + 12], z = a[o + 14], d = (x - cam.position.x) ** 2 + (z - cam.position.z) ** 2; if (d < 8100) for (const h of hs) near.push([d, x + a[o + 8] * h, (n === 'lamp' ? 7.8 : n === 'lamp3' ? 5.3 : 9.25) + a[o + 13], z + a[o + 10] * h]); } } near.sort((p, q) => p[0] - q[0]); Lp.forEach((v, i) => { const q = near[i]; if (q) v.set(q[1], q[2], q[3], smooth(90, 55, Math.sqrt(q[0]))); else v.w = 0; }); }
    return aiU.uSun.value.z > 0 && s.y < .95 || aiU.uLm.value > .01 || U.uHead.value > .01;
  }
  const _air = new THREE.Vector3(), _vp = new THREE.Matrix4(), KEY = { Morning: [-2.3, .8, 1.2], Noon: [-1.85, .84, 1.3], Evening: [-2.36, .82, 1.3], Night: [-4.6, .85, 1.25] };
  /* the last pass. uMB: how far to smear along the motion, uNr: nearer than this is your own vehicle, never smeared */
  const fiM = mk(`varying vec2 v;uniform sampler2D C,B,EX;${DEPTH}${VEL}uniform float uExp,uT,uMB,uNr,uSharp,uRK,uHu;uniform vec2 R;${CRISP}vec3 soft(float l,float r){vec2 o=R*r;return(textureLod(B,v+vec2(o.x,o.y*.4),l).rgb+textureLod(B,v+vec2(-o.x*.4,o.y),l).rgb+textureLod(B,v+vec2(-o.x,-o.y*.4),l).rgb+textureLod(B,v+vec2(o.x*.4,-o.y),l).rgb)*.25;}${HASH}${FILM}
  void main(){vec4 t=textureLod(C,v,0.);vec3 c=t.rgb;float e=uExp*texelFetch(EX,ivec2(0),0).r;vec2 mv=vel(v,t.a).xy*uMB/R;float ml=length(mv);
   if(ml>1.2&&t.a>uNr){mv*=min(1.,26./ml)*R;float j=h1(gl_FragCoord.xy)-.5,w=1.;for(int i=0;i<9;i++){vec4 s=textureLod(C,v+mv*((float(i)+.5+j)/9.-.5),0.);float k=step(t.a*.85,s.a)*step(uNr,s.a);c+=s.rgb*k;w+=k;}c/=w;}
   else{if(uRK<1.)c=crisp(v);vec3 a=textureLod(C,v+vec2(R.x,0.),0.).rgb,b=textureLod(C,v-vec2(R.x,0.),0.).rgb,g=textureLod(C,v+vec2(0.,R.y),0.).rgb,h=textureLod(C,v-vec2(0.,R.y),0.).rgb;a/=1.+a;b/=1.+b;g/=1.+g;h/=1.+h;c/=1.+c;vec3 lo=min(c,min(min(a,b),min(g,h))),hi=max(c,max(max(a,b),max(g,h)));c=clamp(c+(c*4.-a-b-g-h)*(uRK<1.?uSharp*2.1:uSharp),max(lo*.9,0.),min(hi*1.06,.997));c/=1.-c;}
   c=c*e+(soft(1.,3.)*.4+soft(2.6,14.)*.35+soft(4.4,48.)*.25)*.13;
   vec2 q=v-.5;c*=1.-dot(q,q)*.2;c=film(c,uHu);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
   gl_FragColor=vec4(c+(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.012,1.);}`, { C, B: Bl, VT, EX, D, P, uRP, uExp: U.uExp, uT: U.uT, R, uMB: { value: 0 }, uNr, uRK, uHu, uSharp: { value: .16 } });
  const panes = new Map(); /* clear panes in the cockpit are unlit, so at night they are dimmed or they would shine */
  const run = (m, t) => { q.material = m; renderer.setRenderTarget(t); renderer.render(qs, oc); };
  /* rain is laid on last, so the steadying step cannot wipe it out. It checks the distance itself */
  let wetS = null; const rainOver = () => { if (!wetS) { wetS = new THREE.Scene(); const o = rain.material, m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: o.blending, blendSrc: o.blendSrc, blendDst: o.blendDst, uniforms: { ...o.uniforms, C, uRK }, vertexShader: o.vertexShader.replace('void main(){', 'varying float vD;void main(){').replace(/gl_Position=([^;]*);/, 'gl_Position=$1;vD=gl_Position.w;'), fragmentShader: 'uniform sampler2D C;uniform float uRK;varying float vD;' + o.fragmentShader.replace('void main(){', 'void main(){if(texelFetch(C,ivec2(gl_FragCoord.xy*uRK),0).a<vD)discard;') }), l = new THREE.LineSegments(rain.geometry, m); l.frustumCulled = false; wetS.add(l); } renderer.toneMapping = THREE.CustomToneMapping; renderer.autoClear = false; renderer.render(wetS, cam); renderer.autoClear = true; };
  const HAL = (b, i) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; }, J = Array.from({ length: 8 }, (_, i) => [HAL(2, i + 1) - .5, HAL(3, i + 1) - .5]);
  const _cc = new THREE.Color(), pvp = new THREE.Matrix4(), last = { p: new THREE.Vector3(1e9), q: new THREE.Quaternion(), f: 0, t: 0, time: '' }, rig = new THREE.Matrix4(), rigI = new THREE.Matrix4(); let rigOn = null;
  const HF = THREE.HalfFloatType, rtx = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HF, depthBuffer: false, generateMipmaps: false, ...o }), ok = !!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  return {
    ok, get cut() { return cut; }, set cut(v) { cut = v; },
    swap(w, h) {
      if (!main || cut) return false; w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (w === main.width) return true; const old = hist[hi], z = [main, mv, cmp, hist, ao1, ao2, hd, bl, air], k = spare && spare[0].width === w && spare[0].height === h ? spare : [main, mv, cmp, hist, ao1, ao2, hd, bl, air].map(t => { const c = t => { if (!t) return t; const f = main.width / t.width, q = t.clone(); q.setSize(Math.ceil(w / f - .01), Math.ceil(h / f - .01)); return q; }; return Array.isArray(t) ? t.map(c) : c(t); }); if (spare && k !== spare) spare.flat().forEach(t => t && t.dispose());
      [main, mv, cmp, hist, ao1, ao2, hd, bl, air] = k; spare = z; const W = Math.ceil(w / 2), HH = Math.ceil(h / 2); aoM.uniforms.R.value.set(1 / W, 1 / HH); C.value = old.texture; run(cyM, hist[0]); hi = 0; R.value.set(1 / w, 1 / h); uRK.value = w / spare[0].width * uRK.value; return true;
    },
    size(w, h) {
      if (spare) spare.flat().forEach(t => t && t.dispose()); spare = null; uRK.value = 1; for (const t of [main, mv, cmp, ...hist, ao1, ao2, hd, bl, air, ...exT]) if (t) t.dispose(); main = mv = cmp = null; hist = []; exT = []; cut = true; U.tPrev.value = null; if (typeof Mirror !== 'undefined') Mirror.size(w, h); if (!Q.post || !ok) return; w = Math.max(2, w | 0); h = Math.max(2, h | 0);
      main = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: Q.msaa, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false, generateMipmaps: false }); mv = rtx(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      cmp = rtx(w, h); hist = [rtx(w, h), rtx(w, h)]; exT = [0, 1].map(() => rtx(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
      const W = Math.ceil(w / 2), HH = Math.ceil(h / 2); ao1 = rtx(W, HH); ao2 = rtx(W, HH); hd = Q.ao ? rtx(W, HH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null; aoM.uniforms.R.value.set(1 / W, 1 / HH); bl = rtx(Math.ceil(w / 4), Math.ceil(h / 4), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); air = rtx(Math.ceil(w / 4), Math.ceil(h / 4));
      R.value.set(1 / w, 1 / h); aoM.defines.SL = Q.ao[0] || 1; aoM.defines.ST = Q.ao[1] || 3; aoM.needsUpdate = true; if (Q.ao) cpM.defines.AO = 1; else delete cpM.defines.AO; if (Q.cs) cpM.defines.CS = Q.cs; else delete cpM.defines.CS; cpM.needsUpdate = true;
    },
    /* the picture's alpha carries distance, so nothing see-through may write there: glass, glows and decals only touch colour */
    clear() { if (typeof Scatter !== 'undefined') for (const g of Scatter.K.pool || []) g.parts[0].material.visible = false; /* the old flat light squares: the lamp map does their job */ scene.traverse(o => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.type === 'MeshBasicMaterial' && m.transparent && m.opacity < .1 && !panes.has(m)) panes.set(m, m.color.clone()); if (m.transparent && m.blending === 1 || m.blending === 2) { m.blendSrc = 204; m.blendDst = m.blending === 1 ? 205 : 201; m.blendSrcAlpha = 200; m.blendDstAlpha = 201; m.blending = 5; } } }); },
    /* build all shaders side by side before the first frame; one at a time took most of the loading */
    live: false,
    /* with a tier given: builds that tier's shaders in the background while the game goes on in the old one */
    async prep(q) {
      this.clear(); const f = sun2.castShadow, tm = renderer.toneMapping, tmp = q && q.post && ok && !main ? rtx(4, 4) : null, rt = q ? q.post && ok ? main || tmp : null : main || null; if (q) sun2.castShadow = q.far;
      renderer.toneMapping = rt ? THREE.NoToneMapping : THREE.CustomToneMapping; renderer.setRenderTarget(rt);
      const jobs = [renderer.compileAsync(scene, cam)];
      /* the screen passes too, in the state they will run in */
      if (rt && !q) { const sh = renderer.shadowMap.enabled, S = new THREE.Scene(), one = m => { const o = new THREE.Mesh(tri, m); S.add(o); }; renderer.shadowMap.enabled = false; all.filter(m => m !== fiM).forEach(one); renderer.setRenderTarget(cmp); jobs.push(renderer.compileAsync(S, oc)); const F = new THREE.Scene(); F.add(new THREE.Mesh(tri, fiM)); renderer.setRenderTarget(null); jobs.push(renderer.compileAsync(F, oc)); renderer.shadowMap.enabled = sh; }
      const done = Promise.all(jobs); renderer.setRenderTarget(null); if (q) { sun2.castShadow = f; renderer.toneMapping = tm; done.then(() => tmp && tmp.dispose()); }
      await Promise.race([done, new Promise(r => setTimeout(r, 20000))]);
    },
    /* one material that comes along later: true once its shader is ready, so nothing waits for it on the road */
    warm(m, ob) { if (m.warm) return m.warm.ok; const w = m.warm = { ok: false }, tm = renderer.toneMapping, o = ob || new THREE.Mesh(tri, m); o.receiveShadow = true; renderer.toneMapping = main ? THREE.NoToneMapping : THREE.CustomToneMapping; renderer.setRenderTarget(main || null); renderer.compileAsync(o, cam, scene).then(() => { w.ok = true; }); renderer.setRenderTarget(null); renderer.toneMapping = tm; return false; },
    /* sends the pictures to the graphics card one at a time while the shaders are still building */
    async load() {
      const L = new Set(); scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) { for (const v of Object.values(m)) if (v && v.isTexture) L.add(v); const u = renderer.properties.get(m).uniforms; if (u) for (const k in u) { const v = u[k] && u[k].value; if (v && v.isTexture) L.add(v); } } });
      for (const t of L) if (!t.isRenderTargetTexture && t.version > 0 && t.image) { renderer.initTexture(t); await new Promise(r => setTimeout(r)); }
    },
    render() {
      this.live = true; if (finePics.t && !--finePics.t) finePics(tier === 'Low' ? 2 : 8); renderer.info.reset(); Open.tick();
      { const S = sun2.shadow, p = cam.position, jump = Math.hypot(p.x - turn.x, p.z - turn.z) > 4; turn.x = p.x; turn.z = p.z; turn.n++; if (turn.held && Q.far) S.needsUpdate = true; turn.held = false; const wide = Q.far && S.needsUpdate;
        if (!jump && wide && (Open.want || turn.n < 24)) { S.needsUpdate = false; turn.held = true; } else if (wide) turn.n = 0; sun.shadow.autoUpdate = jump || !(Open.want || wide && !turn.held || (U.uWet.value > .5 || U.uNight.value > .8) && turn.n & 1); if (jump) sun.shadow.needsUpdate = true; } U.uSSR.value = 0; Mirror.render(); U.uPost.value = main ? 1 : 0; renderer.toneMapping = main ? THREE.NoToneMapping : THREE.CustomToneMapping; Moves.step(!!main); for (const [m, c] of panes) m.color.copy(c).multiplyScalar(1 - .95 * Math.min(1, U.uNight.value));
      if (!main) { renderer.toneMappingExposure = (U.uExp.value *= 1.1) + 16 * Math.round(uHu.value * 10); /* the hue share rides along in whole sixteens */ renderer.setRenderTarget(null); renderer.render(scene, cam); allBack(); return; }
      const now = U.uT.value, dt = clamp(now - last.t, .001, .1), O = opts; cam.updateMatrixWorld(); const pm0 = cam.projectionMatrix, vp = _vp.multiplyMatrices(pm0, cam.matrixWorldInverse);
      /* a jump (new place, other view, other time of day) starts the memory afresh */
      if (cam.position.distanceTo(last.p) > 4 || cam.quaternion.angleTo(last.q) > .5 || Math.abs(cam.fov - last.f) > 6) cut = true; if (last.time !== timeName + rainOn) { last.time = timeName + rainOn; last.fast = 40; } U.uPVP.value.copy(cut ? vp : pvp);
      const seat = typeof Ride !== 'undefined' && Ride.S.on && Ride.S.cur && Ride.S.cur.g.visible ? Ride.S.cur.g : null; if (seat) { U.uRig.value.copy(rigOn === seat && !cut ? rig : seat.matrixWorld).multiply(rigI.copy(seat.matrixWorld).invert()); rig.copy(seat.matrixWorld); } if (seat && rigOn !== seat) this.clear(); rigOn = seat; uNr.value = seat ? 1.35 : 0;
      const j = J[fr++ % 8], e = pm0.elements, e8 = e[8], e9 = e[9]; e[8] -= j[0] * 2 * R.value.x; e[9] -= j[1] * 2 * R.value.y; U.tPrev.value = hist[hi].texture; U.uSSR.value = Q.ssr && !cut && U.uWet.value < .5 ? 1 : 0; U.uSNr.value = seat ? 1.6 : .3;
      const wet = rain.visible; rain.visible = false; renderer.setRenderTarget(main); renderer.render(scene, cam); rain.visible = wet; e[8] = e8; e[9] = e9; uRP.value.multiplyMatrices(U.uPVP.value, cam.matrixWorld); last.p.copy(cam.position); last.q.copy(cam.quaternion); last.f = cam.fov; last.t = now; U.uSSR.value = 0; U.tPrev.value = null; Ghosts.uP.value.set(Math.tan(cam.fov * Math.PI / 360) * cam.aspect, Math.tan(cam.fov * Math.PI / 360), 0, 0); const nM = O.noGh ? 0 : Ghosts.step(seat);
      const auto = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; const t = Math.tan(cam.fov * Math.PI / 360); P.value.set(t * cam.aspect, t, cam.near, cam.far); D.value = main.texture; VT.value = mv.texture;
      { Ghosts.uD.value = main.texture; renderer.setRenderTarget(mv); renderer.getClearColor(_cc); const ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0); if (nM) renderer.render(Ghosts.S, cam); else renderer.clear(); renderer.setClearColor(_cc, ca); } pvp.copy(vp);
      cpU.uCW.value.copy(cam.matrixWorld); [sun, sun2].forEach((l, i) => { if (l.shadow.map) SM[i].value = l.shadow.map.texture; SX[i].value.copy(l.shadow.matrix); }); cpU.uSunI.value = sun.intensity * (sun.color.r * .3 + sun.color.g * .6 + sun.color.b * .1); cpU.uSkyI.value = scene.environmentIntensity * (skyNow ? (skyNow.hor.r + skyNow.hor.g + skyNow.hor.b) / 3 : .5) * 3.14;
      if (Q.ao && !O.noAO) { run(hdM, hd); HD.value = hd.texture; run(aoM, ao1); A.value = ao1.texture; blM.uniforms.S.value.set(R.value.x * 2, 0); run(blM, ao2); A.value = ao2.texture; blM.uniforms.S.value.set(0, R.value.y * 2); run(blM, ao1); A.value = ao1.texture; }
      const s = _air.copy(U.uSunD.value).transformDirection(cam.matrixWorldInverse); uSV.value.set(s.x, s.y, s.z, O.noCS ? 0 : (1 - U.uWet.value) * (1 - Math.min(1, U.uNight.value * 1.2)));
      const lit = !O.noAir && airSet(); cpU.uAir.value = lit ? 1 : 0; if (lit) { run(aiM, air); G.value = air.texture; }
      run(cpM, cmp); C.value = cmp.texture; H.value = hist[hi].texture; hi ^= 1; taU.uCut.value = cut || O.noTAA ? 1 : 0; run(taM, hist[hi]); C.value = hist[hi].texture;
      EX.value = exT[xi].texture; run(brM, bl); Bl.value = bl.texture; xi ^= 1; const x = exM.uniforms; x.uDef.value = cut || last.fast-- > 0 ? 1 : 0; x.k.value = 1 - Math.exp(-dt * 1.3); x.K.value.set(...(U.uWet.value > .5 ? [-2.5, .88, 1.15] : KEY[timeName])); run(exM, exT[xi]); EX.value = exT[xi].texture;
      fiM.uniforms.uMB.value = O.blur && Q.blur && !cut && (typeof Ride === 'undefined' || Ride.S.wob) ? .15 * Math.min(1.6, .0167 / dt) : 0; run(fiM, null); if (wet) rainOver(); renderer.shadowMap.enabled = auto; cut = false; allBack();
    },
    view(x) { fiM.uniforms.A = A; fiM.fragmentShader = 'uniform sampler2D A;' + fiM.fragmentShader.replace(/\}$/, x + '}'); fiM.needsUpdate = true; }, // tests only: show any value on screen
    /* for tests: reads the exposure gain and the brightness it saw */
    peek() { const b = new Float32Array(4), h = new Uint16Array(4); renderer.readRenderTargetPixels(exT[xi], 0, 0, 1, 1, h); for (let i = 0; i < 4; i++) b[i] = THREE.DataUtils.fromHalfFloat(h[i]); return [...b]; }
  };
})();
const turn = { x: 1e9, z: 0, n: 99, held: false };
let dprK = 1;
function size(soft) { const v = $('view'), w = v.clientWidth || innerWidth, h = v.clientHeight || innerHeight, d = Math.min(devicePixelRatio || 1, Q.dpr) * dprK; if (soft === true && Post.swap(w * d, h * d)) return; renderer.setPixelRatio(d); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); Post.size(w * d, h * d); }
/* going to or from Low needs other shaders. They are built in the background first, so the game does not freeze */
let tierNext = null;
function setTier(n) {
  if (!Post.ok) n = 'Low'; /* no float pictures here: everything has to happen in the materials */
  if (n === tierNext) return; const q = TIERS[n]; tierNext = null; if (!Post.live || q.post === Q.post && q.far === Q.far) return tierNow(n);
  tierNext = n; Post.prep(q).catch(() => {}).then(() => { if (tierNext === n) { tierNext = null; tierNow(n); } });
}
/* ground and wall pictures are read less finely along their length on Low (phones start that way) */
function finePics(k) { const g = renderer.getContext(), X = g.getExtension('EXT_texture_filter_anisotropic'); if (!X || PHONE || finePics.k === k) return; for (const q in T) { const t = T[q].value, w = t && renderer.properties.get(t).__webglTexture; if (!w) return; renderer.state.bindTexture(g.TEXTURE_2D_ARRAY, w); g.texParameteri(g.TEXTURE_2D_ARRAY, X.TEXTURE_MAX_ANISOTROPY_EXT, k); } finePics.k = k; }
finePics.k = 8;
function tierNow(n) { tier = n; finePics.t = 60; if (typeof MATS !== 'undefined') MATS.U.uMQ.value = n === 'Low' ? 0 : 1; Q = TIERS[n]; viewR = Q.view; dprK = 1; sun2.castShadow = Q.far; for (const l of [sun, sun2]) { l.shadow.mapSize.set(Q.shadow, Q.shadow); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } sun2.shadow.needsUpdate = true; size(); }
/* keeps it smooth, only in Auto. Looks at the middle frame time of a short stretch: a little slow means fewer pixels, very slow means a lower level at once.
   Computers start on Medium. If the card is busy for less than half of each frame there, High is tried, once: when that turns out too slow it goes back and stays. So it cannot jump back and forth.
   The level it settled on is remembered for two days */
const Auto = { a: [], g: [], t: 0, wait: 2.5, slow: 0, ms: 0, card: 0, good: 0, up: (() => { const a = store.get('auto', null); return a && Date.now() - a.at < 1728e5 ? 2 : 0; })(), /* up: 0 may try High, 1 trying it, 2 settled */
  settle(t) { this.up = 2; store.set('auto', { t, at: Date.now() }); },
  over: 0, since: 0, fit(card) { const t = performance.now(), k = dprK; if (k !== 1 && k !== .93) return; this.over = k === 1 ? card > 16.1 ? this.over + 1 : 0 : card < 13.3 ? this.over + 1 : 0; if (this.over < 2 || t - this.since < 12000) return; dprK = k === 1 ? .93 : 1; this.over = 0; this.since = t; size(true); },
  tick(raw) {
    if (raw <= 0 || document.hidden) return; if (raw > .25) { if (++this.slow < 4) return; raw = .25; } else this.slow = 0; if ((this.wait -= raw) > 0) return;
    this.a.push(raw * 1000); this.t += raw; if (this.a.length < 24 || this.t < 1.5) return; const mid = a => a.sort((x, y) => x - y)[a.length >> 1], ms = this.ms = mid(this.a), card = this.card = this.g.length > 5 ? mid(this.g) : 0; this.a.length = this.g.length = 0; this.t = 0; if (tierNext) return; if (tier === 'High' && card) this.fit(card); if (quality !== 'Auto') return;
    if (this.up === 1 && tier === 'High') { if (ms > 18.5) { this.settle('Medium'); setTier('Medium'); this.wait = 2.5; return; } if (++this.good > 5) this.settle('High'); return; }
    if (!this.up && tier === 'Medium' && dprK === 1 && !PHONE && P.live && ms < 18.5) { if (card && card < 10 ? ++this.good > 2 : this.good = 0) { this.up = 1; this.good = 0; setTier('High'); this.wait = 3; } return; }
    if (ms <= 21) return; const to = tier === 'High' ? ms > 50 ? 'Low' : ms > 29 || dprK < .8 ? 'Medium' : 0 : tier === 'Medium' ? ms > 33 || dprK < .8 ? 'Low' : 0 : 0;
    if (to) { setTier(to); this.settle(to); } else if (tier !== 'Low' || dprK > .56) { dprK = Math.max(.55, dprK * clamp(Math.sqrt(19 / ms), .7, .88)); size(); } else return; this.wait = 2.5;
  } };
/* how long the card itself works on a frame, asked now and then while Auto is still deciding. Without this Auto stays on Medium */
{ const g = renderer.getContext(), X = g.getExtension('EXT_disjoint_timer_query_webgl2'), O = Post.render; let q = null, wait = false, n = 0;
  if (X) Post.render = function () {
    if (wait && g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE)) { const v = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; if (!g.getParameter(X.GPU_DISJOINT_EXT) && v > .1) Auto.g.push(v); g.deleteQuery(q); q = null; wait = false; }
    if (!(tier === 'High' || quality === 'Auto' && !Auto.up && tier === 'Medium') || wait || ++n % (tier === 'High' ? 7 : 6)) return O.call(this); q = g.createQuery(); g.beginQuery(X.TIME_ELAPSED_EXT, q); O.call(this); g.endQuery(X.TIME_ELAPSED_EXT); wait = true;
  }; }
addEventListener('resize', size);
