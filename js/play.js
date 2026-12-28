/* Something to do in the city, for those who want it: short jobs in rupees, a passport of landmark stamps, bests for each area.
   Nothing here touches the riding. With jobs off in the menu only the passport is left. Loaded before main.js, which calls tick, mini, big, hit and horn.
   For tests, in the console: PLAY.start(), PLAY.pickup(), PLAY.finish(), PLAY.finish(true) for a late one, PLAY.again(), PLAY.state() */
const PLAY = (() => {
  const D = Object.assign({ on: true, cash: 0, done: 0, streak: 0, best: {}, day: {} }, store.get('play', {})), save = () => store.set('play', D);
  let sd = Date.now() % 2147483646 + 1; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647, any = a => a[rn() * a.length | 0];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- who wants what. Lines: English, then Tamil ---------- */
  const PEOPLE_JOBS = [
    { k: 'paati', ic: 0, en: 'Paati', ta: 'பாட்டி', who: ['sari'], pick: ['Slowly, kanna. My knees are older than this road.', 'மெதுவா போப்பா.'], mid: ['You ate properly, no?', 'சாப்பிட்டியா?'], done: ['God bless you, kanna.', 'நல்லா இரு.'] },
    { k: 'student', ic: 0, en: 'Student', ta: 'மாணவர்', who: ['student', 'boy'], pick: ['Anna, exam in ten minutes!', 'அண்ணா, சீக்கிரம்!'], mid: ['Wait. Lesson six is also in the exam?', 'ஐயோ, மறந்துட்டேன்!'], done: ['Thanks, anna! Now pray for me.', 'நன்றி அண்ணா!'] },
    { k: 'office', ic: 0, en: 'Office-goer', ta: 'ஆபீஸ்', who: ['office', 'tunic'], pick: ['Put the meter. No meter? Okay, okay, just go.', 'மீட்டர் போடுங்க.'], mid: ['On the phone: “Two minutes, sir, I have reached.”', 'வந்துட்டே இருக்கேன்.'], done: ['On time! My manager will faint.', 'சூப்பர்!'] },
    { k: 'uncle', ic: 0, en: 'Uncle', ta: 'மாமா', who: ['uncle', 'shirt'], pick: ['I know a shortcut. First you go, then I will tell.', 'நேரா போங்க.'], mid: ['That was the shortcut. You missed it.', 'பரவாயில்லை.'], done: ['Good driving. In my time, even better.', 'ரொம்ப நன்றி!'] },
    { k: 'wedding', ic: 0, en: 'Wedding guest', ta: 'கல்யாணம்', who: ['veshti', 'kurta', 'sari'], pick: ['The muhurtham is starting and I have the ring!', 'சீக்கிரம் போங்க!'], mid: ['If we are late, there will be no payasam.', 'பாயசம் முக்கியம்.'], done: ['Come in, eat and go!', 'சாப்பிட்டுப் போங்க!'] }
  ], PARCEL_JOBS = [
    { k: 'tiffin', ic: 1, box: 0, en: 'Lunch box', ta: 'சாப்பாடு', who: ['sari'], to: ['office'], pick: ['He forgot his lunch. Again. Every day the same story.', 'சாப்பாடு மறந்துட்டார்.'], mid: ['Everybody at the signal can smell the sambar.', 'சாம்பார் வாசனை!'], done: ['Amma’s sambar! You are a hero.', 'அம்மா சமையல்!'] },
    { k: 'flowers', ic: 2, box: 1, en: 'Jasmine', ta: 'மல்லிப்பூ', who: ['sari', 'veshti'], to: ['sari', 'white'], pick: ['Fresh jasmine. The sun is not its friend.', 'பூ வாடிடும், சீக்கிரம்!'], mid: ['Best-smelling bike in Chennai today.', 'நல்ல வாசனை!'], done: ['So fresh! Like I plucked it myself.', 'ரொம்ப நன்றி!'] },
    { k: 'coffee', ic: 3, box: 2, en: 'Filter coffee', ta: 'காபி', who: ['veshti', 'white'], to: ['uncle', 'office'], pick: ['Filter coffee, one metre poured. Not one drop outside!', 'காபி ஆறிடும்!'], mid: ['Potholes and coffee: old enemies.', 'மெதுவா, மெதுவா!'], done: ['Still hot! This is called service.', 'சூடா இருக்கு!'] },
    { k: 'batter', ic: 4, box: 2, en: 'Idli batter', ta: 'இட்லி மாவு', who: ['sari', 'uncle'], to: ['sari', 'tunic'], pick: ['Idli batter. It is rising already. Go!', 'சீக்கிரம் போங்க!'], mid: ['The lid is moving. Do not look at it.', 'ஐயோ!'], done: ['Tomorrow, idli. Tonight, dosa. Thank you!', 'ரொம்ப நன்றி!'] },
    { k: 'medicine', ic: 5, box: 3, en: 'Medicine', ta: 'மருந்து', who: ['white', 'office'], to: ['uncle', 'sari'], pick: ['Tablets for Thatha. He says he is fine. He is not.', 'தாத்தாவுக்கு மருந்து.'], mid: ['Thatha has called the shop three times.', 'வந்துட்டே இருக்கேன்.'], done: ['I told them I am fine! But thank you.', 'நன்றி!'] },
    { k: 'book', ic: 6, box: 3, en: 'Library book', ta: 'புத்தகம்', who: ['student', 'girl'], to: ['tunic', 'office'], pick: ['Due today. The fine is one rupee, the shame is more.', 'சீக்கிரம் போங்க!'], mid: ['It is the last chapter. No peeping.', 'நல்ல புத்தகம்!'], done: ['Returned on time. This has never happened before.', 'சூப்பர்!'] }
  ];
  const OUCH = [['Aiyo! Careful!', 'பாத்துப் போங்க!'], ['That was somebody’s bumper.', 'ஐயோ!'], ['Slow and steady, boss.', 'மெதுவா!']], LATE = ['Late, but you came. That is something.', 'பரவாயில்லை.'];

  /* ---------- finding the way ----------
     Shortest time over the street graph, one way streets respected. Done in small slices so no frame notices. back: towards the start instead of away from it */
  const N = NODES.length, VC = [11, 9.5, 8, 6, 4.5], open = e => !e.out && e.c <= 4 && e.bn !== 'Broken Bridge' && e.len > 0;
  class Search {
    constructor() { this.C = new Float32Array(N); this.L = new Float32Array(N); this.V = new Int32Array(N); this.F = new Int32Array(N); this.g = 0; this.hc = new Float32Array(40000); this.hn = new Int32Array(40000); this.h = 0; this.done = true; }
    push(n, c, l, via) {
      if (this.V[n] === this.g && this.C[n] <= c || this.h > 39990) return; this.V[n] = this.g; this.C[n] = c; this.L[n] = l; this.F[n] = via;
      const H = this.hc, I = this.hn; let i = this.h++; while (i) { const p = i - 1 >> 1; if (H[p] <= c) break; H[i] = H[p]; I[i] = I[p]; i = p; } H[i] = c; I[i] = n;
    }
    begin(back, max) { this.back = back; this.max = max; this.g++; this.h = 0; this.done = false; }
    has(n) { return this.V[n] === this.g; }
    run(ms) {
      const H = this.hc, I = this.hn, t = performance.now(); let q = 0;
      while (this.h) {
        if (!(++q & 63) && performance.now() - t > ms) return false; const c = H[0], n = I[0], lc = H[--this.h], ln = I[this.h]; let i = 0; for (; ;) { let k = i * 2 + 1; if (k >= this.h) break; if (k + 1 < this.h && H[k + 1] < H[k]) k++; if (H[k] >= lc) break; H[i] = H[k]; I[i] = I[k]; i = k; } H[i] = lc; I[i] = ln;
        if (c > this.C[n] || this.L[n] > this.max) continue;
        for (const [e, d] of NODES[n]) { if (!open(e) || e.ow && (this.back ? d > 0 : d < 0)) continue; this.push(d > 0 ? e.b : e.a, c + e.len / VC[e.c] + .8, this.L[n] + e.len, e.i * 2 + (d > 0 ? 1 : 0)); }
      }
      return this.done = true;
    }
  }
  const out = new Search(), way = new Search();   // out: from the rider or the pick-up, to choose places. way: back from the target, to point the way

  /* ---------- places to stop: a clear bit of kerb on the left, at street level, away from corners ---------- */
  const o = {}, stopOk = e => { if (e.sk === undefined) e.sk = open(e) && e.c <= 3 && !e.ring && !e.fly && !e.br && !e.bw && !(e.h && Math.max(...e.h) > .3) && e.len > 26 && e.w >= 4.4 && (e.nm >= 0 || INFN[e.i] >= 0) ? 1 : 0; return e.sk === 1; };
  const KERBS = EDGES.filter(stopOk), HS = typeof humpOf === 'function' ? humpOf : () => 0;
  function spot(e, s, d) {
    along(e, s, o); const dx = o.dx * d, dz = o.dz * d, f = Math.max(.3, e.w / 2 - 1.35), k = e.w / 2 + (e.c < 3 ? .95 : .4); return { e, s, d, dx, dz, x: o.x + dz * f, z: o.z - dx * f, kx: o.x + dz * k, kz: o.z - dx * k, R: clamp(e.w * .8, 6.5, 11), ok: false };
  }
  /* nothing solid where you stop or where they stand, no deck overhead, no other carriageway where the kerb should be, no water */
  function good(p, solids) {
    if (areaAt(p.x, p.z) === 0 || areaAt(p.x, p.z) === 1 || riverY(p.x, p.z) < -.05 || areaAt(p.kx, p.kz) === 0 || Math.abs(p.s - (HS(p.e) || -99)) < 3.5 || p.x < BX[0] + 60 || p.x > BX[2] - 60 || -p.z < BX[1] + 60 || -p.z > BX[3] - 60) return false;
    if (decksAt(p.x, p.z).some(q => q.d < q.hw + 1.5)) return false; const r = nearRoad(p.kx, p.kz, 0, 5, 1); if (r && r.out < .15) return false; if (!solids) return true;
    if (solidAt(p.x, p.z, .9) || solidAt(p.x + p.dx * 1.4, p.z + p.dz * 1.4, .7) || solidAt(p.x - p.dx * 1.4, p.z - p.dz * 1.4, .7)) return false; if (!solidAt(p.kx, p.kz, .34)) return true;
    for (const k of [-.45, .5, -.8]) { const x = p.kx + p.dz * k, z = p.kz - p.dx * k; if (!solidAt(x, z, .34)) { p.kx = x; p.kz = z; return true; } } return false;
  }
  /* the buildings around a far place are not there yet when it is chosen: once they are, it moves along the kerb if something stands in the way */
  function settle(p) {
    if (p.ok || !colliders.has(ckey(p.x, p.z))) return p.ok; for (let i = 0; i < 26; i++) { const s = p.s + (i & 1 ? 1 : -1) * (i + 1 >> 1) * 3; if (s < 11 || s > p.e.len - 11) continue; const q = spot(p.e, s, p.d); if (good(q, true)) { Object.assign(p, q); return p.ok = true; } } return p.ok = p.bad = true;
  }
  /* the nearest stop to every landmark */
  const LS = [], marks = (n = 1e9) => { while (LS.length < LM.length && n--) LS.push(markOf(LM[LS.length])); return LS.filter(Boolean); }, markOf = l => {
    let b = null, bd = l.r + 60; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const G = RG.get(gk(l.x + i * GC, l.z + j * GC)) || []; for (let q = 0; q < G.length; q += 2) { const e = G[q], k = G[q + 1]; if (!stopOk(e)) continue; const s = clamp((e.cum[k] + e.cum[k + 1]) / 2, 13, e.len - 13); along(e, s, o); const h = Math.hypot(o.x - l.x, o.z - l.z); if (h < bd && good(spot(e, s, 1), false)) { bd = h; b = { l, e, s }; } } } return b;
  };
  /* how near counts as riding past. A few stand further from any street than their own circle reaches: theirs is stretched to the nearest one */
  const reach = l => { if (l.pr === undefined) { let d = 1e9; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const L = RG.get(gk(l.x + i * GC, l.z + j * GC)) || []; for (let q = 0; q < L.length; q += 2) { const e = L[q], k = L[q + 1]; if (!open(e)) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, t = clamp(((l.x - ax) * dx + (l.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(l.x - ax - dx * t, l.z - az - dz * t)); } } l.pr = d < 180 ? Math.max(l.r, d + 7) : l.r; } return l.pr; };
  const costTo = (S, e, s) => { let c = 1e9, l = 0, d = 1; if (S.has(e.a)) { c = S.C[e.a] + s / VC[e.c]; l = S.L[e.a] + s; } if (!e.ow && S.has(e.b)) { const q = S.C[e.b] + (e.len - s) / VC[e.c]; if (q < c) { c = q; l = S.L[e.b] + e.len - s; d = -1; } } return { c, l, d }; };
  function from(S, e, s, max) { S.begin(false, max); S.push(e.b, (e.len - s) / VC[e.c], e.len - s, -1); if (!e.ow) S.push(e.a, s / VC[e.c], s, -1); }
  function toward(p) { way.begin(true, 9000); way.push(p.e.a, p.s / VC[p.e.c], p.s, -1); if (!p.e.ow) way.push(p.e.b, (p.e.len - p.s) / VC[p.e.c], p.e.len - p.s, -1); }
  /* seconds for the trip at an easy pace: street speeds well under the limit of the ride, a pause for every real corner, and pulling in and out */
  const easy = (kind, c) => Math.min(VC[c], RIDES[kind].top * .55);
  function par(S, a, b, kind) {
    let t = 7, e = b.e, d = b.d, n = d > 0 ? e.a : e.b; t += (d > 0 ? b.s : e.len - b.s) / easy(kind, e.c); along(e, d > 0 ? 0 : e.len, o); let ux = o.dx * d, uz = o.dz * d;
    for (let i = 0; i < 900; i++) { const v = S.F[n]; let f, g; if (v < 0) { f = a.e; g = n === f.b ? 1 : -1; } else { f = EDGES[v >> 1]; g = v & 1 ? 1 : -1; } along(f, g > 0 ? f.len : 0, o); if (o.dx * g * ux + o.dz * g * uz < .77) t += 2.4; if (v < 0) return t + (g > 0 ? f.len - a.s : a.s) / easy(kind, f.c); t += f.len / easy(kind, f.c); along(f, g > 0 ? 0 : f.len, o); ux = o.dx * g; uz = o.dz * g; n = g > 0 ? f.a : f.b; } return t * 3;
  }
  const slack = () => Math.max(1.4, 2.3 - .09 * D.streak);

  /* ---------- the marker: a kolam on the road, a soft light over it and a round sign you can see from far ---------- */
  const uM = { at: { value: 0 }, col: { value: new THREE.Color('#ffc400') }, ic: { value: new THREE.Vector2() } }, light = 'uniform vec3 uSC,uSky;uniform float uNight,uT,uA;', lit = 'vec3 L=uSC*.3+uSky*.85+uNight*.5;', uni = { uSC: skyU.sunC, uSky: U.uSky, uNight: U.uNight, uT: U.uT, uA: uM.at };
  const kolam = (() => {
    const p = [], k = [], n = [], ix = [], line = (f, m, w) => { const b = p.length / 3; for (let i = 0; i <= m; i++) { const t = i / m * 6.28319, [x, z] = f(t), [x1, z1] = f(t + .004), l = Math.hypot(x1 - x, z1 - z) || 1, a = (z1 - z) / l * w, c = -(x1 - x) / l * w; p.push(x + a, 0, z + c, x - a, 0, z - c); k.push(0, 0, 0, 0); n.push(0, 1, 0, 0, 1, 0); if (i) { const q = b + i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } } };
    const loops = (a, b, m) => t => [a * Math.cos(t) + b * Math.cos((m - 1) * t), a * Math.sin(t) - b * Math.sin((m - 1) * t)];
    line(loops(1.36, .52, 8), 220, .038); line(loops(.62, .36, 4), 90, .034); line(t => [2.12 * Math.cos(t), 2.12 * Math.sin(t)], 64, .03); for (let i = 0; i < 17; i++) { const r = i < 8 ? 1.62 : i < 16 ? 1.02 : 0, a = i < 8 ? i * .7854 : (i + .5) * .7854; line(t => [r * Math.cos(a) + .045 * Math.cos(t), r * Math.sin(a) + .045 * Math.sin(t)], 7, .045); }
    const b = p.length / 3; for (let i = 0; i <= 20; i++) { const t = i / 20 * 6.28319, c = Math.cos(t), s = Math.sin(t); p.push(c * 1.9, .02, s * 1.9, c * 1.45, 6, s * 1.45); k.push(1, 0, 1, 1); n.push(c, 0, s, c, 0, s); if (i) { const q = b + i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { ...uni, uC: uM.col }, vertexShader: 'attribute vec2 aK;varying vec2 k;varying vec3 n,w;void main(){k=aK;n=normal;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: light + 'uniform vec3 uC;varying vec2 k;varying vec3 n,w;void main(){' + lit + `float b=${calm ? '1.' : '.9+.1*sin(uT*3.)'},a=k.x<.5?.94:(1.-k.y)*(1.-k.y)*.34*pow(abs(dot(normalize(w.xz),n.xz)),1.4)*smoothstep(3.,16.,length(w.xz));gl_FragColor=vec4(mix(uC,vec3(1.,.95,.82),k.x<.5?.45:.1)*L*(k.x<.5?1.2:1.35)*b,a*uA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.renderOrder = 38; m.visible = false; scene.add(m); return m;
  })();
  const icons = document.createElement('canvas'); icons.width = 1024; icons.height = 128;
  {
    const c = icons.getContext('2d'), K = '#17150f', Y = '#ffc400', G = '#0b6a3c', W = '#fff8e6'; c.lineCap = c.lineJoin = 'round';
    const L = (w, ...p) => { c.lineWidth = w; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.stroke(); }, A = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c[f ? 'stroke' : 'fill'](); }, B = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
    /* 0 somebody waving, 1 tiffin carrier, 2 jasmine, 3 tumbler and davara, 4 pot, 5 medicine, 6 book, 7 set down here */
    [() => { A(60, 32, 9); L(13, 60, 54, 60, 72); L(7, 54, 74, 51, 94); L(7, 66, 74, 69, 94); L(7, 55, 51, 45, 68); L(7, 65, 51, 80, 44, 84, 27); },
      () => { for (const y of [44, 60, 76]) B(42, y, 44, 14, 4); L(5, 42, 84, 38, 84, 38, 42, 52, 30, 76, 30, 90, 42, 90, 84, 86, 84); },
      () => { for (let i = 0; i < 11; i++) { const t = i / 10 * 3.14; A(64 - 27 * Math.cos(t), 38 + 40 * Math.sin(t), 7.5); } c.fillStyle = '#c8261d'; A(64, 86, 6); },
      () => { c.beginPath(); c.moveTo(48, 34); c.lineTo(80, 34); c.lineTo(74, 72); c.lineTo(54, 72); c.fill(); L(7, 44, 34, 84, 34); c.beginPath(); c.moveTo(38, 74); c.lineTo(90, 74); c.lineTo(82, 92); c.lineTo(46, 92); c.fill(); },
      () => { c.beginPath(); c.ellipse(64, 68, 28, 23, 0, 0, 7); c.fill(); L(8, 47, 41, 81, 41); L(5, 52, 32, 76, 32); }, () => { B(54, 32, 20, 60, 4); B(34, 52, 60, 20, 4); },
      () => { B(38, 32, 52, 60, 5); c.fillStyle = Y; B(50, 42, 30, 6, 2); B(50, 53, 22, 6, 2); c.fillRect(44, 32, 3, 60); }, () => { L(13, 64, 32, 64, 82); L(13, 43, 64, 64, 86, 85, 64); }
    ].forEach((f, i) => { c.save(); c.translate(i * 128, 0); const g = i === 7; c.fillStyle = g ? W : K; c.beginPath(); c.moveTo(48, 104); c.lineTo(80, 104); c.lineTo(64, 126); c.fill(); A(64, 60, 56); c.fillStyle = g ? G : Y; A(64, 60, 49); c.fillStyle = c.strokeStyle = g ? W : K; f(); c.restore(); });
  }
  const board = (() => {
    const t = new THREE.CanvasTexture(icons); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni, map: { value: t }, uI: uM.ic }, vertexShader: `uniform float uT;varying vec2 v;varying float f;void main(){v=position.xy;vec4 p=viewMatrix*modelMatrix*vec4(0.,2.75,0.,1.);float d=-p.z,s=max(.62,d*.021);p.xyz+=viewMatrix[1].xyz*(s*1.02${calm ? '' : '+.07*sin(uT*2.2)'});p.xy+=position.xy*s;f=smoothstep(1.5,4.,d);gl_Position=projectionMatrix*p;}`,
      fragmentShader: light + 'uniform sampler2D map;uniform vec2 uI;varying vec2 v;varying float f;void main(){' + lit + 'vec4 c=texture(map,vec2((uI.x+.5+v.x*.49)/8.,.5+v.y*.49));if(c.a<.02)discard;gl_FragColor=vec4(c.rgb*L*1.1,c.a*f*uA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 41; m.visible = false; scene.add(m); return m;
  })();
  /* what is carried: a steel tiffin carrier, a cane basket of jasmine, a covered steel vessel, a brown paper parcel. It stands by the sender, then rides on the back seat */
  const boxes = [
    m => { for (let i = 0; i < 3; i++) { m.cyl(.105, .105, .095, 0, .05 + i * .102, 0, '#c9ced1', 18, 102); m.cyl(.111, .111, .012, 0, .098 + i * .102, 0, '#9aa1a5', 18, 102); } m.dome(.1, 0, .303, 0, '#c9ced1', .3, 102); for (const s of [-1, 1]) m.box(.012, .36, .024, s * .117, .19, 0, '#aeb4b8', 102); m.box(.25, .012, .03, 0, .375, 0, '#aeb4b8', 102); m.cyl(.014, .014, .1, 0, .388, 0, '#4b2f20', 8, 104, 0, 0, 1.5708); },
    m => { m.cyl(.17, .115, .13, 0, .065, 0, '#a9793f', 18, 104); m.cyl(.18, .18, .022, 0, .135, 0, '#8a5c2c', 18, 104); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = .15 * Math.sqrt(i / 46); m.ball(.021 + .006 * hash(i), Math.cos(a) * r, .15 + .055 * (1 - r / .15), Math.sin(a) * r, i % 9 === 4 ? '#e58a1f' : '#f4f1e4', 0, 0); } for (const s of [-1, 1]) m.box(.05, .012, .24, s * .1, .152, 0, '#3f6b2c', 0, 0, .5, 0); },
    m => { m.cyl(.125, .115, .2, 0, .1, 0, '#c4c9cc', 20, 102); m.cyl(.137, .137, .016, 0, .205, 0, '#dfe3e5', 20, 102); m.dome(.128, 0, .212, 0, '#c4c9cc', .32, 102); m.cyl(.012, .018, .03, 0, .262, 0, '#2a2622', 8); for (const s of [-1, 1]) m.box(.012, .05, .07, s * .132, .15, 0, '#aab0b4', 102); },
    m => { m.box(.3, .17, .23, 0, .085, 0, '#b98d58'); m.box(.304, .174, .014, 0, .086, .03, '#e9e2cf'); m.box(.014, .174, .234, -.05, .086, 0, '#e9e2cf'); m.box(.09, .002, .07, .08, .172, -.05, '#f4f1e8'); }
  ].map(f => { const m = new Maker(); f(m); const g = m.mesh(); g.visible = false; scene.add(g); return g; });
  let load = null, old = null; const carry = (b, on, x, y, z, ry) => { if (b && b === old) old = null; if (load && load !== b) load.visible = false; load = b; if (!b) return; if (on) { const t = bodies[P.kind].userData.tilt; if (b.parent !== t) t.add(b); b.position.set(0, 1.03, -.63); b.rotation.y = 0; } else { if (b.parent !== scene) scene.add(b); b.position.set(x, y, z); b.rotation.y = ry; } b.visible = true; };

  /* the one who waits, the one at the far end and a passenger who has just got down, drawn with the crowd and as solid as anybody else */
  const folk = [0, 1, 2].map(i => ({ who: 300 + i, on: false, st: 'wait', tie: null, x: 0, y: 0, z: 0, yaw: 0, ph: 0, bt: -9, fr: 0, rw: 0, X: 0, Z: 0, r: .2, t: 0 })); let seat = null, now = 0, dtt = 0;
  const stand = (i, wn, x, z, tx, tz) => { const p = folk[i]; Object.assign(p, { on: true, wn, x, z, X: x, Z: z, tx: tx === undefined ? x : tx, tz: tz === undefined ? z : tz, y: floorAt(x, z, .2), gone: 0, t: 0, st: 'wait' }); p.yaw = Math.atan2(P.x - x, P.z - z); return p; };
  function stepFolk(dt) {
    for (const p of folk) if (p.on) {
      p.t += dt; const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.hypot(dx, dz); let a; if (l > .05) { const s = Math.min(l, 1.5 * dt); p.x += dx / l * s; p.z += dz / l * s; a = Math.atan2(dx, dz); p.y = lerp(p.y, floorAt(p.x, p.z, p.y), Math.min(1, dt * 10)); } else { if (p.gone === 1) { p.on = false; continue; } a = Math.atan2(P.x - p.x, P.z - p.z); }
      p.X = p.x; p.Z = p.z; a -= p.yaw; p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); if (p.gone === 2 && (p.t > 9 && !inView(p.x, p.z) || Math.hypot(P.x - p.x, P.z - p.z) > 140)) p.on = false;
    }
  }
  /* they join the crowd just before it is sent to the graphics card */
  { const end = People.end; People.end = function () { if (mode !== 'menu') { for (const p of folk) if (p.on) { People.show(p, now, dtt); if (p.gone !== 1) MEET.near.push(p); } if (seat && P.kind === 'auto' && !inside() && this.rs.autop) this.sit(this.rs.autop[0], _N4.compose(_P.set(P.x, P.y, P.z), _Q.setFromEuler(_E.set((P.pitch || 0) + (P.nod || 0), P.yaw, P.lean)), _S.setScalar(1)), 3, .4); } end.call(this); }; }

  /* ---------- what is going on ---------- */
  let still = 0, st = 'idle', J = null, last = null, cd = 1.6, ign = 0, rodeM = 0, px = 0, pz = 0, hop = false, tries = 0, recent = [], gT = 0, near = 1e9, far0 = 0, moved = 0, sayT = 0, resT = 0, quit = 0, hold = 0, warn = 0, popT = 0, scan = 0, midAt = 0;
  const G = { d: 0, a: 0, on: false }, HUD = new Map(), put = (id, v) => { if (HUD.get(id) !== v) { HUD.set(id, v); $(id).textContent = v; } }, hide = (id, v) => { if (HUD.get(id + '#') !== v) { HUD.set(id + '#', v); $(id).hidden = v; } }, cls = (id, v) => { if (HUD.get(id + '.') !== v) { HUD.set(id + '.', v); $(id).className = v; } };
  const say = (l, t = 4.5) => { put('jen', l[0]); put('jtl', l[1] || ''); cls('jsay', 'on'); sayT = t; }, rs = n => '₹' + n.toLocaleString('en-IN');
  const ring = (f, v = .035, gap = .1, type = 'triangle') => f.forEach((q, i) => Snd.tone([q], .16, v, type, i * gap));
  const areaOf = (x, z) => { let b = null, bd = 1e9; for (const s of STARTS) { const g = s.g = s.g || geo(...s.p), d = Math.hypot(g[0] - x, g[1] - z); if (d < bd) { bd = d; b = s; } } return b; };
  const T = () => J && (st === 'carry' ? J.b : J.a);
  function mark(p, ic, col) { if (!p) { kolam.visible = board.visible = false; return; } kolam.position.set(p.x, .03, p.z); kolam.rotation.y = Math.atan2(p.dx, p.dz); board.position.set(p.x, 0, p.z); uM.ic.value.x = ic; uM.col.value.set(col); uM.at.value = 0; kolam.visible = board.visible = true; }
  function clear(wait) { if (folk[0].on && folk[0].gone !== 2) folk[0].on = false; mark(null); carry(null); seat = null; J = null; st = 'idle'; cd = wait; hide('job', true); G.on = false; out.done = way.done = true; }
  const picture = i => { if (HUD.get('ic') === i) return; HUD.set('ic', i); const c = $('jico').getContext('2d'); c.clearRect(0, 0, 96, 96); c.drawImage(icons, i * 128 + 4, 0, 120, 128, 3, 0, 90, 96); };

  /* choosing: a waiting person within a short ride, preferably ahead, and from there a place a fair way off. Longer trips as you do more */
  let P0 = null, A = null; const band = () => { const n = Math.min(8, D.streak + D.done * .25), k = P.kind === 'auto' ? .8 : 1; return !D.done ? [170, 340] : [(220 + n * 30) * k, (430 + n * 115) * k]; };
  function look() {
    const r = nearRoad(P.x, P.z, P.y, 4, 2); if (!r || r.out > 6 || r.h > .4 || r.e.out || areaAt(P.x, P.z) === 2) { cd = 2; return; } P0 = { e: r.e, s: r.s, x: P.x, z: P.z, fx: P.fx, fz: P.fz }; from(out, r.e, r.s, 520); st = 'seek'; tries = 0;
  }
  function choose(S, lo, hi, ok) { const C = []; for (const e of KERBS) { if (!S.has(e.a) && (e.ow || !S.has(e.b))) continue; const m = Math.min(S.has(e.a) ? S.L[e.a] : 1e9, S.has(e.b) ? S.L[e.b] : 1e9); if (m > hi || m + e.len < lo) continue; const s = 13 + rn() * (e.len - 26), c = costTo(S, e, s); if (c.l < lo || c.l > hi) continue; const w = ok(e, s, c); if (w > 0) C.push([e, s, c, w]); } return C; }
  const take = C => { let t = 0; for (const c of C) t += c[3]; let r = rn() * t; for (let i = 0; i < C.length; i++) if ((r -= C[i][3]) <= 0) return C.splice(i, 1)[0]; return C.pop(); };
  function seekPick() {
    const first = !D.done && !J; for (const [lo, hi, dot] of first ? [[45, 130, .75], [35, 260, .2], [35, 500, -1]] : [[50, 210, .35], [40, 320, -.2], [40, 520, -1]]) {
      const C = choose(out, lo, hi, (e, s) => { along(e, s, o); const dx = o.x - P0.x, dz = o.z - P0.z, l = Math.hypot(dx, dz) || 1, c = (dx * P0.fx + dz * P0.fz) / l; return l < 22 || c < dot || last && Math.hypot(last.b.x - o.x, last.b.z - o.z) < 25 ? 0 : (1.2 + c) * (first ? 60 / l : 1); });
      while (C.length) { const [e, s, c] = take(C), p = spot(e, s, c.d); if (!good(p, false)) continue; if (settle(p) && p.bad) continue; p.l = c.l; A = p; from(out, e, s, band()[1] + 900); st = 'seek2'; return; }
    } cd = 4; st = 'idle';
  }
  const nameAt = p => { const s = streetAt(p.x, p.z); return { en: s.en, ta: s.ta }; };
  function seekDrop() {
    let [lo, hi] = band(), b = null; if (tries > 1) hi *= 1.8;
    const L = marks(0).filter(m => { const c = costTo(out, m.e, m.s); return c.c < 1e9 && c.l > lo && c.l < hi * 1.25 && !recent.includes(m.l.n); });
    if (L.length && rn() < .62) { const m = any(L), c = costTo(out, m.e, m.s); b = spot(m.e, m.s, c.d); b.l = c.l; b.n = { en: m.l.n, ta: m.l.ta }; if (!good(b, false) || Math.hypot(b.x - A.x, b.z - A.z) < lo * .45) b = null; }
    if (!b) { const C = choose(out, lo, hi, e => e.nm >= 0 || INFN[e.i] >= 0 ? [1.6, 1.4, 1.2, .5][e.c] : 0); for (let i = 0; i < 30 && C.length; i++) { const [e, s, c] = take(C), p = spot(e, s, c.d); if (!good(p, false) || Math.hypot(p.x - A.x, p.z - A.z) < lo * .45) continue; p.l = c.l; p.n = nameAt(p); if (i < 12 && recent.includes(p.n.en)) continue; b = p; break; } }
    if (!b) { if (++tries < 4) { from(out, P0.e, P0.s, 520); st = 'seek'; } else { cd = 6; st = 'idle'; } return; }
    const list = P.kind === 'bike' ? PARCEL_JOBS : PEOPLE_JOBS, k = any(list.filter(q => !last || q.k !== last.k.k)); offer(k, A, b, par(out, A, b, P.kind));
  }
  function offer(k, a, b, easyT) {
    const f = 5 * Math.round((25 + b.l * .06) * (P.kind === 'car' ? 1.3 : 1) / 5); J = { k, a, b, par: easyT, limit: Math.ceil(easyT * slack() + 8), fare: f, kind: P.kind, area: areaOf(a.x, a.z), prev: 0 }; st = 'offer'; near = 1e9; far0 = a.l; moved = 0; recent.push(b.n.en); if (recent.length > 5) recent.shift();
    folk[0].on = false; stand(0, any(k.who), a.kx, a.kz); if (k.box !== undefined) carry(boxes[k.box], false, a.kx + a.dx * .42, folk[0].y, a.kz + a.dz * .42, Math.atan2(a.dx, a.dz)); mark(a, k.ic, '#ffc400'); toward(a); G.on = false; gT = 0;
    put('jta', k.ta + (b.n.ta ? ' → ' + b.n.ta : '')); put('jto', k.en + ' to ' + b.n.en); put('jpay', rs(f)); put('jtime', ''); cls('job', ''); picture(k.ic); hide('job', false); ring([660, 880], .026, .12); if (!D.done && !ign) say(['Stop on the kolam beside them. Or just ride on, no hurry.', 'சவாரி காத்திருக்கு']);
  }
  function board1() { st = 'board'; hold = 0; ring([523, 659], .03); const p = folk[0]; if (J.k.box === undefined) { p.tx = P.x + P.fz * .7; p.tz = P.z - P.fx * .7; p.gone = 1; } hide('jres', true); }
  function go() {
    const k = J.k; st = 'carry'; const p = folk[0]; if (k.box === undefined) { p.on = false; seat = k; } else { p.gone = 2; p.t = 0; carry(boxes[k.box], true); }
    J.t = J.limit; J.style = J.hits = J.horns = 0; warn = 0; midAt = J.b.l * .5; settle(J.b); mark(J.b, 7, '#48d683'); toward(J.b); G.on = false; gT = 0; put('jta', J.b.n.ta || k.ta); put('jto', J.b.n.en); cls('job', 'go'); picture(7); hide('job', false); say(k.pick); if (k.box !== undefined) { folk[1].on = false; if (J.b.ok) stand(1, any(k.to), J.b.kx, J.b.kz); }
  }
  function finish() {
    const late = J.t <= 0, k = J.k, x = [], f = late ? 5 * Math.round(J.fare / 10) : J.fare; x.push([late ? 'Half fare, late' : 'Fare', f]);
    if (!late) { const t = Math.round(J.fare * .5 * J.t / J.limit); if (t) x.push(['Quick tip', t]); if (D.streak) x.push(['Streak of ' + (D.streak + 1), Math.round(J.fare * .1 * Math.min(10, D.streak))]); } if (J.style) x.push(['Close shaves', Math.min(20, J.style)]); if (!J.horns) x.push(['No horn. In Chennai!', 5]); if (!J.hits) x.push(['No knocks', 5]); else x.push([J.hits + (J.hits > 1 ? ' knocks' : ' knock'), -Math.min(J.hits * 5, f >> 1)]);
    const sum = x.reduce((a, q) => a + q[1], 0), B = D.best[J.area.id] = D.best[J.area.id] || { pay: 0, streak: 0, n: 0 }, rec = sum > B.pay, pay = Math.max(0, sum - J.prev); D.streak = late ? 0 : D.streak + 1; D.cash += pay; D.done++; B.n++; const was = B.pay; B.pay = Math.max(B.pay, sum); B.streak = Math.max(B.streak, D.streak); save();
    if (k.box === undefined) { const q = J.b, y = stand(2, folk[0].wn, P.x + P.fz * .9, P.z - P.fx * .9, q.kx, q.kz); y.gone = 2; seat = null; } else { carry(boxes[k.box], false, J.b.kx + J.b.dx * .42, floorAt(J.b.kx, J.b.kz, .2), J.b.kz + J.b.dz * .42, 0); folk[1].gone = 2; folk[1].t = 0; }
    say(late ? LATE : k.done, 5); ring(late ? [440, 392] : rec && was ? [659, 784, 988, 1319] : [659, 784, 988], .034, .09);
    $('jsum').textContent = rs(sum); $('jrows').innerHTML = x.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b < 0 ? '−' + rs(-b) : rs(b)}</dd>`).join(''); $('jbest').textContent = (rec ? was ? 'New best in ' + J.area.n + '! It was ' + rs(was) : 'Your first in ' + J.area.n : 'Best in ' + J.area.n + ' ' + rs(B.pay)) + '. Purse ' + rs(D.cash); hide('jres', false); resT = 12;
    J.prev = Math.max(J.prev, sum); last = J; const box = load; load = null; mark(null); J = null; st = 'idle'; cd = 2.4; ign = 0; hide('job', true); G.on = false; if (box) old = box;
  }
  const place = p => { hop = true; P.yaw = P.dir = Math.atan2(p.dx, p.dz); putAt(p.x, p.z); P.yaw = P.dir = camYaw = Math.atan2(p.dx, p.dz); P.fx = Math.sin(P.yaw); P.fz = Math.cos(P.yaw); safe = [P.x, P.z, P.yaw]; };
  /* the same job once more, from the pick-up. Only what beats the earlier result is paid */
  function again() { if (!last || last.kind !== P.kind || mode !== 'ride' || resT <= 0) return; const j = last; resT = 0; hide('jres', true); clear(9); cruise = false; $('fade').className = 'on'; setTimeout(() => { $('fade').className = ''; if (mode !== 'ride' || j.kind !== P.kind) return; J = j; place(j.a); fillTraffic(); stand(0, any(j.k.who), j.a.kx, j.a.kz); go(); $('fade').className = ''; }, 260); }
  function rest() { if (ign >= 3) { st = 'rest'; toast(PHONE ? 'No more offers. Menu, Find a job brings them back' : 'No more offers. J brings them back'); } }
  function skip() {
    if (!D.on) { setOn(true); return; } if (st === 'offer') { ign++; const c = ign >= 3; clear(1); if (c) rest(); return; }
    if (st === 'carry') { if (quit > 0) { say(['Okay, no problem. They will take the bus.', 'பரவாயில்லை.']); D.streak = 0; save(); folk[1].on = false; clear(6); quit = 0; } else { quit = 3; say([PHONE ? 'Tap × again to drop this job.' : 'Press J again to drop this job.', ''], 3); } return; } if (st === 'idle' || st === 'rest') { ign = 0; st = 'idle'; cd = .2; toast('Looking for a job'); }
  }
  function setOn(v) { D.on = v; save(); ign = 0; if (!v) { for (const p of folk) p.on = false; clear(1); hide('jres', true); cls('jsay', ''); if (old) old.visible = false; } else { st = 'idle'; cd = .6; } }

  /* ---------- the way there ---------- */
  function guide() {
    const p = T(), q = Math.hypot(p.x - P.x, p.z - P.z); let tx = p.x, tz = p.z; G.on = false; G.d = q * 1.25;
    if (way.g && q > 20) {
      /* every street under or right beside the rider counts, not only the nearest: at a gap between two carriageways the way on may be the short link across it */
      let best = 1e9; const slow = Math.min(1, Math.abs(P.sp) / 3), cx = Math.floor(P.x / GC), cz = Math.floor(P.z / GC);
      const weigh = (e, s, out, dx, dz) => {
        const h = (dx * P.fx + dz * P.fz) / (Math.hypot(dx, dz) || 1), v = VC[e.c] / 8, off = Math.max(0, out) * 6, go = (c, l, d) => { if (c + off < best) { best = c + off; G.on = true; G.d = l; G.e = e; G.s = s; G.dir = d; } };
        if (e === p.e && (!e.ow || p.s >= s)) { const l = Math.abs(p.s - s); go(l / v, l, 2); } if (way.has(e.b)) go(way.C[e.b] * 8 + (e.len - s) / v + (h < -.3 ? 45 * slow : 0), way.L[e.b] + e.len - s, 1);
        if (way.has(e.a)) { if (!e.ow) go(way.C[e.a] * 8 + s / v + (h > .3 ? 45 * slow : 0), way.L[e.a] + s, -1); /* just past the turning on a one way street: back a few metres beats round the block */ else if (s < 40) go(way.C[e.a] * 8 + s * 2.5 + 25 + (h > .3 ? 30 * slow : 0), way.L[e.a] + s, -1); }
      };
      for (let ring = 0; ring < 2 && !G.on; ring++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const L = RG.get((cx + i) * 4096 + cz + j); if (!L) continue; for (let n = 0; n < L.length; n += 2) {
          const e = L[n], k = L[n + 1]; if (!open(e)) continue; const ax = e.x[k], az = e.z[k], dx = e.x[k + 1] - ax, dz = e.z[k + 1] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((P.x - ax) * dx + (P.z - az) * dz) / l2, 0, 1), out = Math.hypot(P.x - ax - dx * t, P.z - az - dz * t) - e.w / 2; if (out > (ring ? 45 : 2)) continue;
          if (e.h && Math.abs(lerp(e.h[k], e.h[k + 1], t) - P.y) > 1.7 || !e.h && P.y > 1.7) continue; weigh(e, e.cum[k] + t * Math.sqrt(l2), out, dx, dz);
        }
      }
      if (G.on) { const left = Math.min(G.d, 13 + Math.abs(P.sp) * 1.3); walk((x, z, m) => { tx = x; tz = z; return m < left; }, left); }
    }
    const a = Math.atan2(tx - P.x, tz - P.z) - P.yaw; G.a = Math.atan2(Math.sin(a), Math.cos(a));
  }
  /* visits points along the way, in steps, until f says stop */
  function walk(f, max) {
    let e = G.e, s = G.s, d = G.dir, m = 0; const p = T(); if (d === 2) { const g = Math.sign(p.s - s) || 1; for (let u = 0; ; u += 6) { const L = Math.abs(p.s - s); along(e, s + g * Math.min(u, L), o); if (!f(o.x, o.z, Math.min(u, L)) || u >= L) return; } }
    for (let i = 0; i < 300; i++) { const L = d > 0 ? e.len - s : s, step = Math.max(4, L / 12); for (let u = 0; ; u += step) { along(e, d > 0 ? s + Math.min(u, L) : s - Math.min(u, L), o); if (!f(o.x, o.z, m + Math.min(u, L)) || u >= L) break; } m += L; if (m > max) return; const n = d > 0 ? e.b : e.a, v = way.F[n]; if (!way.has(n)) return; if (v < 0) { e = p.e; const g = n === e.a ? 1 : -1, M = g > 0 ? p.s : e.len - p.s; for (let u = 0; ; u += 6) { along(e, g > 0 ? Math.min(u, M) : e.len - Math.min(u, M), o); if (!f(o.x, o.z, m + Math.min(u, M)) || u >= M) return; } } e = EDGES[v >> 1]; d = v & 1 ? -1 : 1; s = d > 0 ? 0 : e.len; }
  }
  function draw(c, X, Y, w, max, dot) {
    const p = T(); if (!p || st === 'board') return; if (G.on) { c.beginPath(); let n = 0; walk((x, z) => { c[n++ ? 'lineTo' : 'moveTo'](X(x), Y(z)); return true; }, max); c.lineWidth = w * 1.9; c.strokeStyle = '#17150f'; c.lineCap = c.lineJoin = 'round'; c.stroke(); c.lineWidth = w; c.strokeStyle = st === 'carry' ? '#48d683' : '#ffc400'; c.stroke(); }
    let x = X(p.x), y = Y(p.z); if (dot < 0) { const a = X(P.x), b = Y(P.z), l = Math.hypot(x - a, y - b), m = 78; if (l > m) { x = a + (x - a) / l * m; y = b + (y - b) / l * m; } dot = -dot; } c.beginPath(); c.arc(x, y, dot, 0, 7); c.fillStyle = st === 'carry' ? '#0b6a3c' : '#ffc400'; c.fill(); c.lineWidth = dot * .42; c.strokeStyle = st === 'carry' ? '#fff' : '#17150f'; c.stroke();
  }

  /* overtaking and squeezing past, ten times a second */
  function shaves() {
    if (Math.abs(P.sp) < 5) return; for (const c of cars) { if (!c.on) continue; const dx = c.x - P.x, dz = c.z - P.z; if (dx > 9 || dx < -9 || dz > 9 || dz < -9 || Math.abs(c.y - P.y) > 1.5) { c.pf = 0; continue; } const f = dx * P.fx + dz * P.fz, e = Math.abs(dx * P.fz - dz * P.fx), al = c.fx * P.fx + c.fz * P.fz, rel = P.sp - c.sp * al, was = c.pf || 0; c.pf = f || .01; if (!(was > 0 && f <= 0) || rel < 2.5 || now < (c.pt || 0) || now - (J.bang || -9) < 1.5) continue; const gap = e - c.hw - P.W / 2; if (gap < 0 || gap > 2.6) continue; c.pt = now + 8; const v = gap < .7 && rel > 4 ? 3 : al > .6 && c.sp > 2 ? 1 : 0; if (!v || J.style >= 20) continue; J.style += v; if (v > 2) ring([1180], .012); if (now > popT) { popT = now + 5; toast(v > 2 ? 'Close shave! +₹3' : 'Clean overtake +₹1'); } }
  }
  const zero = () => { px = P.x; pz = P.z; };
  function tick(dt) {
    now = tGame; dtt = dt; const mv = Math.hypot(P.x - px, P.z - pz); zero();
    if (mv > 60) { rodeM = 0; if (!hop) { for (const p of folk) p.on = false; if (old) old.visible = false; if (st === 'carry') say(['You flew off! They will take the bus.', 'பரவாயில்லை.']); if (st !== 'rest') clear(1.4); resT = 0; hide('jres', true); } } else rodeM += mv; hop = false;
    if (sayT > 0 && (sayT -= dt) <= 0) cls('jsay', ''); if (resT > 0 && (resT -= dt) <= 0) hide('jres', true); if (quit > 0) quit -= dt; if (!D.on) return; stepFolk(dt); if (old && !folk[1].on) { old.visible = false; old = null; }
    if (J && J.kind !== P.kind) { folk[1].on = false; clear(1); return; } if (LS.length < LM.length) { marks(1); return; } if (!way.done) way.run(.5);
    if (st === 'idle') { if ((cd -= dt) <= 0) look(); return; } if (st === 'rest') return; if (st === 'seek' || st === 'seek2') { if (out.run(.6)) st === 'seek' ? seekPick() : seekDrop(); return; }
    if (uM.at.value < 1) uM.at.value = Math.min(1, uM.at.value + dt * 2); const p = T(), dist = Math.hypot(p.x - P.x, p.z - P.z), v = Math.abs(P.sp), here = dist < p.R && Math.abs(P.y) < 1; if (load && load.parent !== scene) load.visible = !inside();
    if (st === 'offer') { moved += mv; if (here && v < 1.3) { still += dt; if (still > 1.6) { still = 0; board1(); return; } } else still = 0; /* a stop at a signal is not a yes */ } else if (st === 'board') { hold += dt; if (hold > .45 && (!folk[0].on || J.k.box !== undefined) || hold > 1.8 || v > 2.2) go(); return; }
    else {
      J.t -= dt; const s = Math.max(0, Math.ceil(J.t)); put('jtime', J.t > 0 ? (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0') : 'Late'); const w = Math.round(clamp(J.t / J.limit, 0, 1) * 50) * 2; if (HUD.get('bar') !== w) { HUD.set('bar', w); $('jbar').style.width = w + '%'; } cls('job', J.t < 10 ? 'go low' : 'go'); if (s < 10 && s !== warn && J.t > 0) { warn = s; Snd.tone([s < 4 ? 990 : 780], .05, .016, 'triangle'); }
      if (!J.b.ok && dist < 420 && settle(J.b)) { mark(J.b, 7, '#48d683'); toward(J.b); } if (J.b.ok && J.k.box !== undefined && !folk[1].on && dist > 45) stand(1, any(J.k.to), J.b.kx, J.b.kz); if (midAt && G.on && G.d < midAt) { midAt = 0; if (sayT <= 0) say(J.k.mid); } if (here && v < 1.3) { if ((hold += dt) > .25) { finish(); return; } } else hold = 0; if ((scan -= dt) < 0) { scan = .1; shaves(); }
    }
    if ((gT -= dt) < 0) {
      gT = .13; guide(); const m = Math.round(G.d / (G.d > 100 ? 10 : 5)) * (G.d > 100 ? 10 : 5); put('jdis', here ? 'Stop here' : m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'); const a = Math.round(-G.a * 57.2958 / 6) * 6; if (HUD.get('arr') !== a) { HUD.set('arr', a); $('jarr').style.transform = `rotate(${a}deg)`; }
      if (st === 'offer') { near = Math.min(near, G.d); if (moved > 260 && G.d > near + 170) { ign++; const c = ign >= 3; clear(18 * ign); if (c) rest(); } }
    }
  }

  /* ---------- the passport ---------- */
  const RANK = [[0, 'Just off the train', 'வணக்கம்'], [5, 'Knows the bus routes', 'சூப்பர்'], [12, 'Gives directions to others', 'சபாஷ்'], [24, 'Knows every tea shop', 'அருமை'], [36, 'Native of the place', 'நம்ம ஊர்'], [1e9]];
  function stamp(l) { D.cash += 20; D.day[l.n] = Date.now(); save(); ring([523, 784], .02, .09); }
  function passport() {
    const n = found.size, R = RANK.filter(r => r[0] <= n).pop(); $('pcount').textContent = n + ' of ' + LM.length + ' stamps. Purse ' + rs(D.cash) + '. ' + D.done + (D.done === 1 ? ' job' : ' jobs') + ' done.'; $('prank').textContent = n >= LM.length ? 'Whole city stamped. Take a bow' : R[1]; $('prankt').textContent = n >= LM.length ? 'நம்ம சென்னை' : R[2];
    $('pbook').innerHTML = STARTS.map(s => { const L = LM.filter(l => areaOf(l.x, l.z) === s), B = D.best[s.id]; return `<section><h3>${esc(s.n)} <span lang="ta">${esc(s.ta)}</span><small>${L.filter(l => found.has(l.n)).length} of ${L.length}</small></h3><p>${B ? 'Best job ' + rs(B.pay) + ', best streak ' + B.streak + ', ' + B.n + ' done' : 'No jobs here yet'}</p><ul>${L.map((l, i) => { const f = found.has(l.n), t = D.day[l.n]; return `<li class="${f ? 'f c' + i % 3 : ''}"><b lang="ta">${esc(l.ta)}</b><span>${esc(l.n)}</span><small>${f ? t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Stamped' : 'Not yet'}</small></li>`; }).join('')}</ul></section>`; }).join('');
  }
  const flush = n => { marks(n); for (let i = 0; i < 400 && (st === 'seek' || st === 'seek2'); i++) if (out.run(1e9)) st === 'seek' ? seekPick() : seekDrop(); if (!way.done) way.run(1e9); };
  const api = {
    /* behind the loading bar: a few offers made and thrown away, so that the first real one is not slow */
    warm() { if (!D.on) return; const s = sd; for (let i = 0; i < 4; i++) { clear(0); look(); flush(3); if (J) guide(); } clear(1.6); for (const p of folk) p.on = false; cls('jsay', ''); sayT = 0; recent = []; sd = s; },
    tick, stamp, reach, passport, again, skip, setOn, get on() { return D.on; }, get data() { return D; }, rode: () => rodeM > 150, find() { ign = 0; if (!D.on) setOn(true); else if (st === 'rest' || st === 'idle') { st = 'idle'; cd = .3; } },
    hit(v) { if (st !== 'carry' || v < 2.5 || now - (J.bang || -9) < 1.2) return; J.bang = now; J.hits++; say(OUCH[J.hits % 3], 2.5); }, horn() { if (st === 'carry') J.horns++; },
    mini(c) { draw(c, x => (x - BX[0]) * MS, z => (z + BX[3]) * MS, 2.6, 620, -5); }, big(c, X, Y) { draw(c, X, Y, 4, 1e5, 8); },
    left: () => D.cash || D.done || found.size ? `Purse ${rs(D.cash)}. ${found.size} of ${LM.length} landmarks stamped.` : '',
    /* for tests */
    seed(n) { sd = n % 2147483646 + 1; }, state: () => ({ st, on: D.on, cash: D.cash, streak: D.streak, done: D.done, left: J && J.t, limit: J && J.limit, par: J && J.par, fare: J && J.fare, what: J && J.k.k, to: J && J.b.n.en, way: G.on ? Math.round(G.d) : null, from: J && [J.a.x, J.a.z], drop: J && [J.b.x, J.b.z] }), get job() { return J; }, get last() { return last; }, guide: G, walk,
    start() { D.on = true; resT = 0; folk[1].on = false; clear(0); look(); flush(); return api.state(); }, pickup() { if (st !== 'offer') api.start(); if (!J) return api.state(); place(J.a); go(); flush(); return api.state(); }, finish(late) { if (st !== 'carry') api.pickup(); if (!J) return api.state(); streamChunks(J.b.x, J.b.z, 3000); settle(J.b); place(J.b); if (late) J.t = 0; finish(); return api.state(); }, marks
  };
  return window.PLAY = api;
})();
