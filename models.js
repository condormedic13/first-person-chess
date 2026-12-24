/* Scene, piece models, effects and sounds, shared by the board game and the shooter. */
const S = 4, LEVEL = 11;                      // size of a square, height between 3D boards
const COL = { ivory: 0xe0b890, red: 0x5a3218, gold: 0xffc531, ink: 0x2b0d12 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SIDE = ['White', 'Black'];
const BIG = 1 / .72;                         // pieces on the board are this much larger than in the shooter
const EYE = { p: 2.5, n: 3.3, b: 3.6, r: 3.2, q: 4.2, k: 4.6 };      // eye height
const TALL = { p: 2.9, n: 3.9, b: 4.7, r: 3.5, q: 5.1, k: 5.8 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf3b98d, 130, 620);
const camera = new THREE.PerspectiveCamera(72, 1, .08, 1500);
camera.rotation.order = 'YXZ'; scene.add(camera);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

scene.add(new THREE.HemisphereLight(0xfff0dc, 0xb0744a, 1.9));
const sun = new THREE.DirectionalLight(0xffdfb0, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);
const SUN = V3(-.62, .62, -.48).normalize();
function lightArea(x, z, r) {
  sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SUN, 120);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 });
  sun.shadow.camera.updateProjectionMatrix(); backdrop.position.set(x, 0, z);
}

/* ---------- geometry helpers ---------- */
function merge(parts) {                        // [[geometry, color], ...] -> one vertex-coloured geometry
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, color] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (g0.type !== 'LatheGeometry' && !g.attributes.normal) g.computeVertexNormals();
    c.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ball = (r, x = 0, y = 0, z = 0, sy = 1) => new THREE.SphereGeometry(r, 20, 14).scale(1, sy, 1).translate(x, y, z);
const tube = (r, len, x, y, z) => new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2).translate(x, y, z);
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 32);
const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .04 });

/* The wooden set: shapes and textures come from chess-set.js. */
const unpack = (b, T) => new T(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
function setGeo(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(unpack(d.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(unpack(d.n, Float32Array), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(unpack(d.u, Float32Array), 2)); g.setIndex(new THREE.BufferAttribute(unpack(d.i, Uint16Array), 1)); return g;
}
const TEX = {}, waits = [];
for (const k in CHESS_SET.tex) waits.push(new Promise((ok, no) => {
  const t = TEX[k] = new THREE.TextureLoader().load(CHESS_SET.tex[k], ok, null, no);
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k !== 'rough' && k !== 'normal') t.colorSpace = THREE.SRGBColorSpace;
}));
const setReady = Promise.all(waits);
const GEO = {}, BOARD = setGeo(CHESS_SET.board);
for (const t in CHESS_SET.pieces) GEO[t] = CHESS_SET.pieces[t].map(setGeo);
const WOOD = ['white', 'black'].map(k => new THREE.MeshStandardMaterial({ map: TEX[k], roughness: .4, side: THREE.DoubleSide }));
const boardMat = new THREE.MeshStandardMaterial({ map: TEX.board, roughnessMap: TEX.rough, normalMap: TEX.normal, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide });

/* Wheels, bumper and headlights that turn a piece into a car. */
const carGeo = [0, 1].map(s => {
  const P = [[box(2.2, .3, 3, 0, .5, 0), s ? 0x7d0f1c : 0xd7a95f], [box(2.3, .22, .25, 0, .5, -1.6), 0xb9c4c4]];
  for (const x of [-1.2, 1.2]) for (const z of [-1.05, 1.05]) P.push([new THREE.CylinderGeometry(.5, .5, .42, 18).rotateZ(Math.PI / 2).translate(x, .5, z), 0x251316], [new THREE.CylinderGeometry(.24, .24, .46, 10).rotateZ(Math.PI / 2).translate(x, .5, z), 0xe9e2d0]);
  for (const x of [-.75, .75]) P.push([ball(.17, x, .75, -1.52), 0xfff2a8]);
  return merge(P);
});
/* Guns from guns.js. A queen gets one of the five machine guns at random; the king's pistol is gold. */
function gunModel(d, gold) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(unpack(d.p, Int16Array), v => v * d.q), raw = unpack(d.c, Uint8Array), col = new Float32Array(raw.length), c = new THREE.Color();
  for (let i = 0; i < raw.length; i += 3) {
    c.setRGB(raw[i] / 255, raw[i + 1] / 255, raw[i + 2] / 255, THREE.SRGBColorSpace);
    if (gold) { const l = .55 + (c.r + c.g + c.b) * 3; c.set(COL.gold).multiplyScalar(Math.min(1.1, l)); } else c.multiplyScalar(1.8);
    c.toArray(col, i);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(unpack(d.n, Int8Array), v => v / 127), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(unpack(d.i, Uint16Array), 1)); g.tip = d.tip; return g;
}
const gunGeo = { p: [gunModel(GUNS.MSR)], n: [gunModel(GUNS.GL1)], b: [gunModel(GUNS.SNIPER1)], r: [gunModel(GUNS.RPG)], q: ['MG1', 'MG2', 'MG3', 'MG4', 'MG5'].map(k => gunModel(GUNS[k])), k: [gunModel(GUNS.MSR, true)] };
const gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }), HELD = 1.35; // HELD: size of a gun carried by a piece

function pieceMesh(t, s, extra, size = 1) {
  const top = new THREE.Group(), g = new THREE.Group(), m = new THREE.Mesh(GEO[t][s], WOOD[s]);
  m.castShadow = m.receiveShadow = true; g.add(m); g.scale.setScalar(size); top.add(g);
  if (extra === 'car') { m.position.y = .45; const c = new THREE.Mesh(carGeo[s], vmat); c.castShadow = true; c.scale.set(.9, 1, .85); g.add(c); }
  if (extra === 'gun') { const w = new THREE.Mesh(gunGeo[t][Math.random() * gunGeo[t].length | 0], gunMat); w.castShadow = true; w.position.set(.98, EYE[t] * .66, -.5); w.scale.setScalar(HELD); g.add(w); top.gun = w.geometry; }
  top.rotation.y = s ? Math.PI : 0;
  return top;
}

/* ---------- surroundings ---------- */
const backdrop = new THREE.Group(); scene.add(backdrop);
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sun;void main(){vec3 n=normalize(d);float h=clamp(n.y,0.,1.);
    vec3 c=mix(vec3(1.,.66,.45),vec3(.98,.79,.6),smoothstep(0.,.14,h));c=mix(c,vec3(.33,.67,.7),smoothstep(.1,.42,h));c=mix(c,vec3(.09,.38,.46),smoothstep(.4,1.,h));
    float s=dot(n,normalize(vec3(sun.x,.2,sun.z)));c+=vec3(1.,.75,.4)*pow(max(s,0.),28.)*.45;c=mix(c,vec3(1.,.96,.8),smoothstep(.9965,.9972,s));gl_FragColor=vec4(c,1.);}`
}));
scene.add(sky);
const sea = new THREE.Mesh(new THREE.CircleGeometry(1100, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f7f88, roughness: .32, metalness: .25 }));
sea.position.y = -9; backdrop.add(sea);
{ // giant pieces standing in the sea, and clouds
  const T = 'rnbqkbnrpkq';
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * 6.28 + .25, d = 190 + (i * 67 % 130), m = new THREE.Mesh(GEO[T[i]][i % 2], WOOD[i % 2]);
    m.position.set(Math.sin(a) * d, -14, Math.cos(a) * d); m.scale.setScalar(13 + i * 5 % 9); m.rotation.y = a; m.rotation.z = i % 3 ? 0 : .16;
    backdrop.add(m);
  }
  const P = [];
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 330 + i * 53 % 200, y = 95 + i * 37 % 90; for (let j = 0; j < 4; j++) P.push([ball(20 - Math.abs(j - 1.5) * 5, Math.sin(a) * d + j * 20 - 30, y, Math.cos(a) * d, .38), 0xffe9d2]); }
  backdrop.add(new THREE.Mesh(merge(P), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .82 })));
}
function checker(n) {                          // n x n squares cut from the model's own board texture
  const c = document.createElement('canvas'), u = Math.max(48, Math.floor(1024 / n)); c.width = c.height = u * n;
  const g = c.getContext('2d'), img = TEX.board.image, w = img.width, q = .401 / 8 * w;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = x % 8, b = y % 8; if ((a + b) % 2 !== (x + y) % 2) a = (a + 1) % 8;
    g.drawImage(img, .0495 * w + a * q + 2, .5495 * w + (7 - b) * q + 2, q - 4, q - 4, x * u, (n - 1 - y) * u, u, u);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- effects ---------- */
const FX = (() => {
  const N = 500, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), N), P = [], M = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), sc = V3();
  mesh.frustumCulled = false; scene.add(mesh);
  for (let i = 0; i < N; i++) { P.push({ life: 0, p: V3(), v: V3() }); mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); mesh.setColorAt(i, c); }
  let next = 0; const bits = [], tr = [], blasts = [];
  const tg = new THREE.BoxGeometry(.07, .07, 1).translate(0, 0, .5), tm = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(tg, tm); m.visible = false; m.life = 0; m.frustumCulled = false; scene.add(m); tr.push(m); }
  let ti = 0;
  const bg = new THREE.SphereGeometry(1, 20, 14);
  function burst(p, color, n = 16, speed = 8, size = .25) {
    for (let i = 0; i < n; i++) {
      const o = P[next]; o.p.copy(p); o.v.set(rnd(-1, 1), rnd(-.2, 1.2), rnd(-1, 1)).multiplyScalar(speed * rnd(.3, 1)); o.life = o.max = rnd(.35, .9); o.size = size * rnd(.5, 1.3);
      mesh.setColorAt(next, c.set(color)); next = (next + 1) % N;
    }
    mesh.instanceColor.needsUpdate = true;
  }
  return {
    burst,
    tracer(a, b) { const m = tr[ti++ % tr.length]; m.position.copy(a); m.lookAt(b); m.scale.z = a.distanceTo(b); m.life = .07; m.visible = true; },
    blast(p, r) {
      const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: .8, depthWrite: false }));
      m.position.copy(p); m.r = r; m.t = 0; scene.add(m); blasts.push(m); burst(p, 0xff7a2a, 36, 15, .45); burst(p, 0x3a2226, 16, 9, .5);
    },
    launch(g, v) { scene.attach(g); bits.push({ g, v, w: V3(rnd(-6, 6), rnd(-3, 3), rnd(-6, 6)), t: 0 }); },  // knocks a piece off the board
    clear() { for (const b of bits) scene.remove(b.g); bits.length = 0; },
    update(dt) {
      let any = false;
      for (let i = 0; i < N; i++) {
        const o = P[i]; if (o.life <= 0) continue; any = true;
        o.life -= dt; o.v.y -= 18 * dt; o.p.addScaledVector(o.v, dt);
        const s = o.life > 0 ? o.size * o.life / o.max : 0;
        mesh.setMatrixAt(i, M.compose(o.p, q, sc.set(s, s, s)));
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
      for (const m of tr) if (m.visible && (m.life -= dt) <= 0) m.visible = false;
      for (let i = blasts.length; i--;) { const m = blasts[i]; m.t += dt * 3; m.scale.setScalar(m.r * Math.min(1, .3 + m.t)); m.material.opacity = .8 * (1 - m.t); if (m.t >= 1) { scene.remove(m); m.material.dispose(); blasts.splice(i, 1); } }
      for (let i = bits.length; i--;) {
        const b = bits[i]; b.t += dt; b.v.y -= 22 * dt; b.g.position.addScaledVector(b.v, dt);
        b.g.rotation.x += b.w.x * dt; b.g.rotation.y += b.w.y * dt; b.g.rotation.z += b.w.z * dt;
        if (b.g.position.y < -9 || b.t > 5) { if (b.g.position.y < -8) { burst(b.g.position.clone().setY(-8.8), 0xdff6f2, 24, 14, .5); Snd.splash(); } scene.remove(b.g); bits.splice(i, 1); }
      }
    }
  };
})();

/* ---------- sound (all synthesised) ---------- */
const Snd = (() => {
  let ac, noise, eng;
  const on = f => (...a) => { if (ac && ac.state === 'running') f(...a); };
  const env = (v, d) => { const g = ac.createGain(); g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0008, ac.currentTime + d); g.connect(ac.destination); return g; };
  const tone = (f, to, d, v, type = 'sine', at = 0) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
  const hiss = (f, d, v, type = 'lowpass') => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, ac.currentTime); b.frequency.exponentialRampToValueAtTime(Math.max(60, f * .2), ac.currentTime + d); s.connect(b).connect(env(v, d)); s.start(0, Math.random()); s.stop(ac.currentTime + d); };
  return {
    start() {
      if (ac) { ac.resume(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    },
    thunk: on(() => { tone(170, 60, .16, .35); hiss(900, .07, .2); }),
    pop: on(() => tone(420, 760, .1, .1, 'triangle')),
    bang: on(() => { hiss(700, .35, .55); tone(120, 40, .3, .5); }),
    boom: on((v = 1) => { hiss(500, .9, .7 * v); tone(90, 28, .8, .6 * v); }),
    splash: on(() => hiss(1800, .5, .16)),
    hit: on(() => tone(900, 600, .07, .16, 'square')),
    hurt: on(() => tone(200, 90, .16, .25, 'sawtooth')),
    gun: on((t, v = 1) => { const [f, d, a] = { p: [2600, .13, .3], n: [1300, .32, .5], b: [3600, .4, .45], r: [600, .45, .5], q: [3000, .07, .22], k: [1700, .35, .5] }[t]; hiss(f, d, a * v); tone(220, 50, d * .7, a * .6 * v, 'triangle'); }),
    click: on(() => hiss(4000, .04, .15, 'highpass')),
    win: on(() => [392, 494, 587, 784].forEach((f, i) => tone(f, f, .4, .16, 'triangle', i * .13))),
    lose: on(() => [392, 330, 262, 196].forEach((f, i) => tone(f, f * .97, .5, .16, 'triangle', i * .18))),
    engine: on(speed => {                       // null stops it
      if (speed == null) { if (eng) { eng.o.stop(); eng = null; } return; }
      if (!eng) { const o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; b.frequency.value = 420; g.gain.value = .05; o.connect(b).connect(g).connect(ac.destination); o.start(); eng = { o }; }
      eng.o.frequency.setTargetAtTime(42 + Math.abs(speed) * 5, ac.currentTime, .05);
    })
  };
})();
