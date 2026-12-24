/* Real look: you ride through Google Street View photos, full screen, on a 3D bike.
   The bike follows the real road map. Photos are queued along the road ahead; each one grows as you ride into it, then fades into the next.
   claude.ai blocks other sites inside a page, so this look only exists on the public site and the local copy. */
const EMBED = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|.+\.github\.io)$/.test(location.hostname);
const latlon = (x, z) => (LAT0 - z / KY).toFixed(6) + ',' + (LON0 + x / KX).toFixed(6);
const Real = { on: false, v: 0, d: 0, path: [], shots: [], want: 0, px: NaN, pz: NaN, lean: 0, held: {}, tap: {} };
{
  const GAP = 12, PHONE = matchMedia("(pointer:coarse)").matches, AHEAD = PHONE ? 5 : 7, LOADING = PHONE ? 4 : 6, SETTLE = 4200, FIRST = 2500, VMAX = 11.5, box = document.getElementById('photos'), o = {}, q = {};
  const compass = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, diff = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
  const nameOf = e => { const n = e.nm >= 0 ? e.nm : INFN[e.i]; return n >= 0 ? CITY.names[n][0] : ''; };

  /* ways out of a junction, with how far each bends: negative is left */
  function exits(seg) {
    const node = seg.d > 0 ? seg.e.b : seg.e.a; along(seg.e, seg.d > 0 ? Math.max(0, seg.e.len - 5) : Math.min(5, seg.e.len), o); const from = compass(o.dx * seg.d, o.dz * seg.d), R = [];
    for (const [f, t] of NODES[node]) { if (f === seg.e || (f.ow && t < 0)) continue; along(f, t > 0 ? Math.min(6, f.len) : Math.max(0, f.len - 6), q); R.push({ e: f, d: t, bend: diff(compass(q.dx * t, q.dz * t), from) }); }
    return R;
  }
  const side = (seg, w) => exits(seg).filter(x => x.bend * w > 32 && x.bend * w < 160 && x.e.c <= 4 && x.e.len > 12).sort((a, b) => a.e.c - b.e.c || Math.abs(Math.abs(a.bend) - 90) - Math.abs(Math.abs(b.bend) - 90))[0];
  function next(seg) {
    if (Real.want) { const t = side(seg, Real.want); if (t) { Real.want = 0; return { ...t, turned: true }; } }
    const nm = nameOf(seg.e), all = exits(seg); if (!all.length) return { e: seg.e, d: -seg.d, turned: true };
    return all.sort((a, b) => cost(a) - cost(b))[0]; function cost(x) { return Math.abs(x.bend) + Math.max(0, x.e.c - seg.e.c) * 25 + (nm && nameOf(x.e) === nm ? -30 : 0) + (x.e.len < 12 ? 5 : 0); }
  }
  const segAt = D => Real.path.find(s => D < s.at + s.e.len) || Real.path[Real.path.length - 1];
  function extend(D) { let g = 0; while (g++ < 60) { const s = Real.path[Real.path.length - 1]; if (s.at + s.e.len > D) break; Real.path.push({ ...next(s), at: s.at + s.e.len }); } }
  function pose(D, r) { extend(D + 1); const s = segAt(D), k = clamp(D - s.at, 0, s.e.len); along(s.e, s.d > 0 ? k : s.e.len - k, r); r.dx *= s.d; r.dz *= s.d; r.e = s.e; return r; }
  const headAt = D => { const a = {}, b = {}; pose(Math.max(0, D - 1), a); pose(D + 7, b); const dx = b.x - a.x, dz = b.z - a.z; return Math.hypot(dx, dz) > 2 ? compass(dx, dz) : compass(a.dx, a.dz); };

  function drop(s) { s.dead = true; clearTimeout(s.t); s.f.remove(); }
  function add(D) {
    const p = pose(D, {}), h = headAt(D), f = document.createElement('iframe'), s = { D, h, f, ready: false }, first = !Real.shots.length; f.title = 'Google Street View'; f.tabIndex = -1;
    f.src = `https://maps.google.com/maps?layer=c&cbll=${latlon(p.x, p.z)}&cbp=12,${Math.round(h) % 360},0,0,0&output=svembed`;
    const ok = () => { s.ready = true; }; f.onload = () => { clearTimeout(s.t); s.t = setTimeout(ok, first ? FIRST : SETTLE); }; s.t = setTimeout(ok, 12000);
    f.style.zIndex = 100000 - Math.round(D); box.append(f); Real.shots.push(s);
  }
  function reset() {
    for (const s of Real.shots) drop(s); Real.shots = []; Real.want = 0; Real.v = 0; const r = nearRoad(P.x, P.z, P.y, 4, 3) || nearRoad(P.x, P.z, null, 5, 9); if (!r) return; along(r.e, r.s, o);
    const d = o.dx * P.fx + o.dz * P.fz >= 0 || r.e.ow ? 1 : -1; Real.path = [{ e: r.e, d, at: 0 }]; Real.d = d > 0 ? r.s : r.e.len - r.s; place(); $('wait').hidden = false;
  }
  function place() { const p = pose(Real.d, o), h = headAt(Real.d) * Math.PI / 180; P.x = Real.px = p.x; P.z = Real.pz = p.z; P.y = p.e.h && p.e.fly ? 5 : 0; P.fx = Math.sin(h); P.fz = -Math.cos(h); P.yaw = P.dir = Math.atan2(P.fx, P.fz); P.sp = Real.v; }
  /* a new turn changes the road ahead: forget everything past the next junction */
  function replan() { const s = segAt(Real.d + 6), i = Real.path.indexOf(s); Real.path.length = i + 1; const end = s.at + s.e.len; Real.shots = Real.shots.filter(k => k.D <= end || (drop(k), false)); }
  function turn(w) { const old = Real.want; Real.want = w; replan(); if (old === w) Real.want = 0; else toast(w < 0 ? 'Turning left at the next street' : 'Turning right at the next street'); extend(Real.d + 90); }
  Real.uturn = () => { const s = segAt(Real.d); if (s.e.ow) { toast('One-way street. Turn at the next junction.'); return; } P.fx = -P.fx; P.fz = -P.fz; reset(); };

  Real.step = (dt, menu) => {
    if (Math.abs(P.x - Real.px) + Math.abs(P.z - Real.pz) > .5 || !Real.path.length) reset(); if (!Real.path.length) return;
    const T = Real.tap; Real.tap = {}; /* keys pressed since the last frame, so quick taps count */
    const on = (...k) => k.some(c => keys[c] || T[c]), go = on('KeyW', 'ArrowUp'), stop = on('KeyS', 'ArrowDown', 'Space'), L = on('KeyA', 'ArrowLeft'), R = on('KeyD', 'ArrowRight');
    if (!menu) { if (L && !Real.held.L) turn(-1); if (R && !Real.held.R) turn(1); if (stop && !Real.held.S && Real.v < .3) Real.uturn(); if (stop) cruise = false; } Real.held = { L, R, S: stop };
    const S = Real.shots, cur = S.filter(s => s.D <= Real.d + .01 && s.ready).pop() || (S[0] && S[0].ready ? S[0] : null);
    /* never ride past the last photo that has arrived */
    let lim = Real.d; for (const s of S) { if (!s.ready) break; lim = s.D + GAP * .92; } const bend = Math.abs(diff(headAt(Real.d + 10), headAt(Real.d)));
    let want = menu || stop ? 0 : go || cruise ? VMAX * (1 - Math.min(.55, bend / 120)) : Math.max(0, Real.v - 2 * dt); want = Math.min(want, Math.max(0, (lim - Real.d) * 1.1));
    const dv = want - Real.v; Real.v += clamp(dv, -(stop ? 11 : 7) * dt, 4.2 * dt); if (Real.v < .02) Real.v = 0; Real.d = Math.min(Real.d + Real.v * dt, Math.max(lim, Real.d));
    place(); thr = clamp(dv, -1, 1);
    /* queue the photos ahead */
    extend(Real.d + 110); const lastD = S.length ? S[S.length - 1].D : null; if (lastD === null) add(Real.d); else if (!menu && S.filter(s => !s.ready).length < LOADING && lastD < Real.d + GAP * AHEAD) add(lastD + GAP);
    if (cur) {
      $('wait').hidden = true;
      for (const s of S) if (s !== cur && s.D < cur.D && !s.out) { s.out = true; s.f.style.opacity = 0; s.kill = .32; }
      for (const s of S) { if (s.out) s.kill -= dt; if (s === cur || s.out) { const k = clamp((Real.d - s.D) / 30, 0, .52), turnX = clamp(diff(headAt(Real.d), s.h), -9, 9) * box.clientWidth / 95 * -1; s.f.style.transform = `translateX(${(turnX * Math.min(1, k * 4)).toFixed(1)}px) scale(${(1.03 / (1 - k)).toFixed(4)})`; } }
      Real.shots = S.filter(s => !(s.out && s.kill <= 0) || (drop(s), false));
    }
    if (!menu) signs(dt); cockpit(dt, bend, menu);
  };
  let signT = 0;
  function signs(dt) {
    if ((signT -= dt) > 0) return; signT = .3; const row = $('turns'); let i = Real.path.indexOf(segAt(Real.d)), txt = ['', ''], dist = 0;
    for (; i < Real.path.length; i++) { const s = Real.path[i]; dist = s.at + s.e.len - Real.d; if (dist > 110) break; const l = side(s, -1), r = side(s, 1); if (l || r) { txt = [l, r].map(x => x ? nameOf(x.e) || 'Side street' : ''); break; } }
    const m = Math.max(0, Math.round(dist / 10) * 10); row.hidden = !txt[0] && !txt[1]; $('tl').hidden = !txt[0]; $('tr').hidden = !txt[1]; $('tl').textContent = '← ' + txt[0]; $('tr').textContent = txt[1] + ' →'; $('td').textContent = m ? m + ' m' : 'Here';
    $('src').href = `https://www.google.com/maps/@?api=1&map_action=map&center=${encodeURIComponent(latlon(P.x, P.z))}&zoom=19&basemap=satellite`;
  }

  /* ---------- the bike you sit on ---------- */
  let R3 = null;
  function buildBike() {
    const cv = $('bike'), r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(58, 1, .05, 10); cm.position.set(0, 1.42, .12); cm.rotation.x = -.16;
    /* a soft street-and-sky picture for the chrome to reflect */
    const e = document.createElement('canvas'); e.width = 1024; e.height = 512; const c = e.getContext('2d'); let g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#6f9fd0'); g.addColorStop(.36, '#dfeaf2'); g.addColorStop(.49, '#fff4df'); g.addColorStop(.5, '#6d675f'); g.addColorStop(.62, '#4c4a48'); g.addColorStop(1, '#2c2b2b'); c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 34) { const h = 30 + (x * 7919 % 71); c.fillStyle = ['#8d7f70', '#a89a86', '#5d6a5a', '#b7a58c', '#4c5b46'][x % 5]; c.fillRect(x, 256 - h, 30, h); } c.filter = 'blur(26px)'; c.fillStyle = '#fff'; c.beginPath(); c.arc(300, 95, 46, 0, 7); c.fill();
    const tx = new THREE.CanvasTexture(e); tx.mapping = THREE.EquirectangularReflectionMapping; tx.encoding = THREE.sRGBEncoding; const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromEquirectangular(tx).texture;
    const sun = new THREE.DirectionalLight('#fff3dc', 1.7); sun.position.set(-1.2, 3, 1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .5, far: 6 }); sun.shadow.bias = -.0006; sc.add(sun);
    const M = (color, metalness, roughness, x) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, ...x }), chrome = M('#e4e6e8', 1, .09), steel = M('#8b8e91', 1, .34), rubber = M('#0b0b0c', 0, .9, { envMapIntensity: .3 }), black = M('#060607', 0, .4, { clearcoat: .6, clearcoatRoughness: .15, envMapIntensity: .55 }), paint = M('#2c0407', .1, .35, { clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .55 }), seat = M('#1d1917', 0, .72), gold = M('#c9a14a', 1, .28);
    const mesh = (geo, m, p, rot, to) => { const k = new THREE.Mesh(geo, m); k.position.set(...p); if (rot) k.rotation.set(...rot); k.castShadow = k.receiveShadow = true; to.add(k); return k; }, V = (...a) => new THREE.Vector3(...a), tube = (pts, rad, m, to) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => V(...a))), 48, rad, 14), m, [0, 0, 0], null, to);
    /* what the mirrors show: a soft view of road and trees behind */
    const mc = document.createElement('canvas'); mc.width = mc.height = 256; const m2 = mc.getContext('2d'); g = m2.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#a9c4dc'); g.addColorStop(.45, '#e6ebea'); g.addColorStop(.5, '#77756f'); g.addColorStop(1, '#4d4b49'); m2.fillStyle = g; m2.fillRect(0, 0, 256, 256); m2.filter = 'blur(5px)';
    m2.fillStyle = '#4d5f3c'; for (const [x, y, k] of [[10, 112, 44], [52, 116, 28], [205, 108, 36], [245, 98, 52], [82, 121, 13], [178, 121, 13]]) { m2.beginPath(); m2.arc(x, y, k, 0, 7); m2.fill(); } m2.fillStyle = '#5b5957'; m2.beginPath(); m2.moveTo(118, 126); m2.lineTo(138, 126); m2.lineTo(250, 256); m2.lineTo(0, 256); m2.fill(); m2.fillStyle = '#e8e4d8'; m2.beginPath(); m2.moveTo(127, 132); m2.lineTo(130, 132); m2.lineTo(140, 256); m2.lineTo(124, 256); m2.fill();
    const mt = new THREE.CanvasTexture(mc); mt.encoding = THREE.sRGBEncoding; const glass = new THREE.MeshBasicMaterial({ map: mt, toneMapped: false });
    const all = new THREE.Group(), bar = new THREE.Group(); sc.add(all); all.add(bar); bar.position.set(0, .98, -.62);
    tube([[-.37, .05, .17], [-.25, .06, .1], [-.13, .05, .02], [0, .035, 0], [.13, .05, .02], [.25, .06, .1], [.37, .05, .17]], .0125, chrome, bar);
    for (const s of [-1, 1]) {
      const h = new THREE.Group(); h.position.set(s * .325, .055, .143); h.rotation.set(0, s * -.52, 0); bar.add(h); const pts = []; for (let i = 0; i <= 44; i++) pts.push(new THREE.Vector2(i === 0 || i === 44 ? .012 : .0195 + (i % 3 === 0 ? -.0022 : 0) + (i > 40 ? .004 : 0), -.062 + i * .124 / 44)); mesh(new THREE.LatheGeometry(pts, 24), rubber, [s * .015, 0, 0], [0, 0, s * -Math.PI / 2], h); mesh(new THREE.SphereGeometry(.017, 20, 14), chrome, [s * .082, 0, 0], null, h);
      mesh(new THREE.CylinderGeometry(.023, .023, .034, 28), black, [s * -.07, 0, 0], [0, 0, Math.PI / 2], h); mesh(new THREE.CylinderGeometry(.006, .006, .012, 16), s < 0 ? gold : M('#b3161a', 0, .4), [s * -.07, .004, .026], [Math.PI / 2, 0, 0], h);
      tube([[s * .245, .055, .08], [s * .3, .05, .07], [s * .37, .046, .105], [s * .41, .044, .135]], .0058, steel, bar);
      tube([[s * .235, .065, .09], [s * .27, .15, .05], [s * .335, .205, .03]], .0052, chrome, bar); const mr = new THREE.Group(); mr.position.set(s * .365, .235, .03); mr.rotation.set(-.05, s * -.3, 0); bar.add(mr); mesh(new THREE.SphereGeometry(.062, 32, 18, 0, 6.3, 0, 1.6), black, [0, 0, 0], [-Math.PI / 2, 0, 0], mr).scale.y = .4; mesh(new THREE.TorusGeometry(.061, .0042, 12, 48), chrome, [0, 0, .001], null, mr); mesh(new THREE.CircleGeometry(.059, 40), glass, [0, 0, .002], null, mr).castShadow = false;
      tube([[s * .22, .05, .07], [s * .16, -.01, -.03], [s * .07, -.09, -.05], [s * .05, -.26, 0]], .0042, rubber, bar);
    }
    /* headlamp shell, clamp and clock */
    const lamp = mesh(new THREE.SphereGeometry(.115, 40, 28), black, [0, -.035, -.1], null, bar); lamp.scale.set(1, .92, 1.15); mesh(new THREE.TorusGeometry(.112, .008, 14, 60), chrome, [0, -.035, -.16], null, bar); mesh(new THREE.BoxGeometry(.15, .014, .04), black, [0, .012, .008], [.2, 0, 0], bar); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.021, .021, .03, 28), steel, [s * .055, .034, .002], [0, 0, Math.PI / 2], bar); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.008, .008, .012, 6), chrome, [s * .055, .058, .004], [.2, 0, 0], bar);
    const dial = document.createElement('canvas'); dial.width = dial.height = 512; const dt = new THREE.CanvasTexture(dial); dt.encoding = THREE.sRGBEncoding; dt.anisotropy = 8; const clock = new THREE.Group(); clock.position.set(0, .083, -.052); clock.rotation.x = -.86; bar.add(clock);
    mesh(new THREE.CylinderGeometry(.062, .05, .05, 48), black, [0, 0, -.027], [Math.PI / 2, 0, 0], clock); mesh(new THREE.TorusGeometry(.061, .0055, 16, 64), chrome, [0, 0, 0], null, clock); const face = mesh(new THREE.CircleGeometry(.0585, 64), new THREE.MeshBasicMaterial({ map: dt, toneMapped: false }), [0, 0, .001], null, clock); face.castShadow = false; mesh(new THREE.CircleGeometry(.0585, 48), M('#ffffff', 0, .02, { transparent: true, opacity: .1 }), [0, 0, .004], null, clock).castShadow = false;
    /* tank and the front of the seat */
    const T = []; for (let i = 0; i <= 40; i++) { const a = i / 40; T.push(new THREE.Vector2(Math.pow(Math.sin(Math.PI * (.04 + a * .94)), .55) * (.15 - a * .045), a * .5)); } const tank = mesh(new THREE.LatheGeometry(T, 64), paint, [0, .9, -.64], [Math.PI / 2, 0, 0], all); tank.scale.set(1, 1, .72); mesh(new THREE.TorusGeometry(.033, .006, 14, 48), chrome, [0, 1.006, -.47], [Math.PI / 2 - .04, 0, 0], all); mesh(new THREE.CylinderGeometry(.031, .033, .014, 40), chrome, [0, 1.009, -.47], [-.04, 0, 0], all);
    for (const s of [-1, 1]) tube([[s * .078, .99, -.57], [s * .1, .978, -.48], [s * .092, .968, -.34], [s * .06, .955, -.22]], .0016, gold, all); mesh(new THREE.SphereGeometry(.16, 32, 20), seat, [0, .8, .12], null, all).scale.set(.85, .5, 1.3);
    R3 = { r, sc, cm, all, bar, dial, dt, shown: -1, w: 0, h: 0, t: 0 };
  }
  function clockFace(v) {
    const c = R3.dial.getContext('2d'); c.setTransform(1, 0, 0, 1, 256, 256); c.fillStyle = '#0d0e10'; c.fillRect(-256, -256, 512, 512); c.strokeStyle = c.fillStyle = '#f1ead6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 42px "Anek Tamil",sans-serif'; const ang = k => (-225 + k / 120 * 270) * Math.PI / 180;
    for (let k = 0; k <= 120; k += 5) { const a = ang(k), big = k % 20 === 0; c.lineWidth = big ? 9 : 4; c.beginPath(); c.moveTo(Math.cos(a) * 236, Math.sin(a) * 236); c.lineTo(Math.cos(a) * (big ? 202 : 216), Math.sin(a) * (big ? 202 : 216)); c.stroke(); if (big) c.fillText(k, Math.cos(a) * 164, Math.sin(a) * 164); }
    c.font = '500 28px "Anek Tamil",sans-serif'; c.fillText('km/h', 0, 92); const a = ang(v); c.strokeStyle = '#e2382b'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(-Math.cos(a) * 36, -Math.sin(a) * 36); c.lineTo(Math.cos(a) * 188, Math.sin(a) * 188); c.stroke(); c.fillStyle = '#25272b'; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); R3.dt.needsUpdate = true;
  }
  function cockpit(dt, bend, menu) {
    if (!R3) buildBike(); const cv = $('bike'), w = cv.clientWidth, h = cv.clientHeight; cv.style.visibility = menu ? 'hidden' : 'visible'; if (menu || !w) return;
    if (w !== R3.w || h !== R3.h) { R3.w = w; R3.h = h; R3.r.setPixelRatio(Math.min(devicePixelRatio, 2)); R3.r.setSize(w, h, false); R3.cm.aspect = w / h; R3.cm.fov = w / h < 1 ? 74 : 58; R3.cm.updateProjectionMatrix(); }
    R3.t += dt; const k = Math.round(Real.v * 3.6); if (k !== R3.shown) { R3.shown = k; clockFace(k); }
    const s = clamp(diff(headAt(Real.d + 7), headAt(Real.d)) / 60, -1, 1) * Math.min(1, Real.v / 2); Real.lean = lerp(Real.lean, s, Math.min(1, dt * 4)); const buzz = (Real.v > .2 ? .0011 : .0005), n = Math.sin(R3.t * 61) * buzz + Math.sin(R3.t * 7.3) * .002 * Math.min(1, Real.v / 6);
    R3.bar.rotation.y = -Real.lean * .3; R3.all.rotation.z = -Real.lean * .16; R3.all.position.set(0, n, 0); box.style.transform = `rotate(${(-Real.lean * 2.2).toFixed(2)}deg) translateY(${(n * 900).toFixed(1)}px)`; R3.r.render(R3.sc, R3.cm);
  }
  Real.set = (on, save) => {
    Real.on = !!on && EMBED; if (save) store.set('look', Real.on ? 'real' : 'toon'); document.body.classList.toggle('real', Real.on); $('realv').hidden = !Real.on; $('look').textContent = Real.on ? 'Cartoon' : 'Real street'; $('look').hidden = !EMBED;
    if (Real.on) { Real.px = NaN; cruise = false; } else { for (const s of Real.shots) drop(s); Real.shots = []; Real.path = []; dropAt(P.x, P.z, P.yaw, 5); streamChunks(P.x, P.z, 500); } hudT = 0;
  };
}
