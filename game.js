/* Board game, input, menus and HUD. */
const $ = id => document.getElementById(id);

/* ---------- modes and rules ---------- */
const BASE = { move: 'walk', fight: 'plain', board: 'flat', size: 8, tempo: 'turns', win: 'wipe', armyIvory: 'classic', armyRed: 'classic', foe: 'bot', level: 'normal', clock: 30,
  boom: false, turncoat: false, superKing: false, wildPawns: false, rage: false, shuffle: false, map: true, war: false, start: 'q' };
const MODES = [
  ['walk', 'First-person classic', 'Real chess rules, seen through the eyes of your pieces.', { win: 'mate' }],
  ['drive', 'Drive', 'Pieces are cars. Drive to a legal square and ram what you capture.', { move: 'drive', win: 'points' }],
  ['guns', 'Shooter', 'Every capture is a gunfight. The attacker can lose. The king can die.', { fight: 'guns' }],
  ['three', '3D chess', 'Three stacked glass boards. Pieces also move up and down.', { board: '3d', win: 'king' }],
  ['rush', 'No turns', 'Everyone moves at once. Each piece rests 4 seconds after a move.', { tempo: 'real', win: 'king' }],
  ['war', 'All-out war', 'Both armies in one shooter battle. Die and you become the next piece.', { war: true, fight: 'guns' }],
  ['boom', 'Boom', 'A capture blows up everything next to it, except pawns.', { boom: true, win: 'king' }],
  ['turncoat', 'Turncoat', 'Captured pieces join your army. Kings just die.', { turncoat: true, rage: true }],
  ['chaos', 'Chaos', 'Cars, guns, random armies, two moves a turn.', { move: 'drive', fight: 'guns', tempo: 'double', armyIvory: 'random', armyRed: 'random', wildPawns: true, superKing: true }]
];
const ARMY = [['classic', 'Classic'], ['queens', 'All queens'], ['cavalry', 'All knights'], ['towers', 'All rooks'], ['bishops', 'All bishops'], ['horde', 'Pawn horde'], ['random', 'Random']];
const FIELDS = [
  ['foe', 'Play against', [['bot', 'Computer'], ['friend', 'Friend, same screen']]], ['level', 'Computer skill', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']]],
  ['win', 'How the game ends', [['mate', 'Checkmate'], ['king', 'King is killed'], ['wipe', 'Last army standing'], ['points', 'First to 20 points']]],
  ['tempo', 'Turns', [['turns', 'One move each'], ['double', 'Two moves each'], ['real', 'No turns']]],
  ['move', 'Getting around', [['walk', 'Point and go'], ['drive', 'Drive a car']]], ['fight', 'Captures', [['plain', 'Normal'], ['guns', 'Gunfight']]],
  ['board', 'Board', [['flat', 'Flat'], ['3d', '3 levels']]], ['size', 'Board size', [[6, '6 × 6'], [8, '8 × 8'], [10, '10 × 10']]],
  ['armyIvory', 'White army', ARMY], ['armyRed', 'Black army', ARMY], ['clock', 'Drive clock', [[15, '15 seconds'], [30, '30 seconds'], [0, 'No limit']]]
];
const TOGGLES = [['shuffle', 'Shuffled back row', ''], ['boom', 'Exploding captures', 'Everything next to a capture goes too, except pawns.'], ['turncoat', 'Captured pieces switch sides', ''],
  ['superKing', 'Super king', 'Kings move like queens.'], ['wildPawns', 'Wild pawns', 'Pawns also step sideways and back.'], ['rage', 'Avenge the king', "Once your king dies, your pawns move like kings."], ['map', 'Show the board map', 'Turn it off to play by sight only.']];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('fpchess.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('fpchess.' + k, JSON.stringify(v)); } catch { } } };

let mode = 'walk', R = { ...BASE, ...MODES[0][3] };
{ const s = store.get('setup'); if (s && MODES.some(m => m[0] === s.mode)) { mode = s.mode; for (const k in BASE) if (s.R && typeof s.R[k] === typeof BASE[k]) R[k] = s.R[k]; } }
$('modes').innerHTML = MODES.map(m => `<button data-m="${m[0]}"><b>${m[1]}</b><span>${m[2]}</span></button>`).join('');
$('rules').innerHTML = FIELDS.map(([k, l, o]) => `<label>${l}<select id="r-${k}">${o.map(x => `<option value="${x[0]}">${x[1]}</option>`).join('')}</select></label>`).join('')
  + TOGGLES.map(([k, l, d]) => `<label class="tog"><input type="checkbox" id="r-${k}"><span>${l}<small>${d}</small></span></label>`).join('');
$('startB').innerHTML = [...'pnbrqk'].map(t => `<button data-t="${t}">${NAME[t][0].toUpperCase() + NAME[t].slice(1)}</button>`).join('');
if (!GUN[R.start]) R.start = 'q';
const mateOK = r => r.fight === 'plain' && r.tempo === 'turns' && !r.boom && !r.turncoat;
function showSetup() {
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === mode);
  for (const [k] of FIELDS) $('r-' + k).value = R[k];
  for (const [k] of TOGGLES) $('r-' + k).checked = R[k];
  $('note').textContent = R.war ? 'All-out war uses the armies and computer skill. The other rules are for board games.'
    : R.win === 'mate' && !mateOK(R) ? "Checkmate doesn't work with gunfights, explosions, switching sides or extra moves, so this game ends when a king is killed."
    : R.foe === 'friend' && R.tempo === 'real' ? 'With a friend on one screen you take turns, so No turns becomes one move each.'
    : R.foe === 'friend' && R.fight === 'guns' ? 'In gunfights the player making the capture shoots, and the computer defends.' : '';
  $('start').hidden = !R.war; $('startT').textContent = `Start as the ${NAME[R.start]}, with a ${GUN[R.start].gun}`;
  for (const b of $('startB').children) b.setAttribute('aria-pressed', b.dataset.t === R.start);
  store.set('setup', { mode, R });
}
$('modes').onclick = e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; R = { ...BASE, foe: R.foe, level: R.level, map: R.map, start: R.start, ...MODES.find(m => m[0] === mode)[3] }; showSetup(); b.scrollIntoView({ block: 'nearest' }); };
$('startB').onclick = e => { const b = e.target.closest('button'); if (b) { R.start = b.dataset.t; showSetup(); } };
$('rules').onchange = e => { const k = e.target.id.slice(2); R[k] = e.target.type === 'checkbox' ? e.target.checked : typeof BASE[k] === 'number' ? +e.target.value : e.target.value; showSetup(); };

/* ---------- input ---------- */
const Input = {
  down: new Set(), dx: 0, dy: 0, fire: false, zoom: false, jump: false, brake: false, lift: 0, sx: 0, sy: 0, touch: matchMedia('(pointer:coarse)').matches, locked: false, worked: false, cur: null,
  key(c) { return this.down.has(c); },
  axes() {
    const k = c => this.down.has(c) ? 1 : 0;
    return [clamp(k('KeyD') - k('KeyA') + this.sx, -1, 1), clamp(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + this.sy, -1, 1)];
  },
  lock() { if (this.touch || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { } },
  unlock() { this.free = true; if (document.pointerLockElement) document.exitPointerLock(); },
  reset() { this.down.clear(); this.fire = this.zoom = this.jump = this.brake = false; this.lift = this.sx = this.sy = 0; }
};
document.addEventListener('pointerlockchange', () => {
  Input.locked = document.pointerLockElement === canvas;
  if (Input.locked) { Input.worked = true; Input.free = false; } else if (!Input.free && G.on && !G.paused) pause();
});
const LOOK = .0023;
let ptr = null, stick = null;
canvas.addEventListener('pointerdown', e => {
  if (!G.on || G.paused) return;
  Snd.start(); canvas.focus({ preventScroll: true });
  if (e.pointerType === 'touch') {
    Input.touch = true; showPads();
    if (!stick && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .35 && (Shooter.active || G.st && G.R.move === 'drive')) {
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
      const s = document.createElement('div'); s.id = 'stick'; s.innerHTML = '<i></i>'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('hud').append(s); return;
    }
  } else {
    if (Input.locked) { if (e.button === 2) Input.zoom = true; else if (e.button === 0) { if (Shooter.active) Input.fire = true; else act(null); } return; }
    if (Input.worked && !$('map').classList.contains('big')) { Input.lock(); return; }
    Input.lock();
    if (Shooter.active) { if (e.button === 2) Input.zoom = true; else Input.fire = true; }
  }
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
  try { canvas.setPointerCapture(e.pointerId); } catch { }
});
addEventListener('pointermove', e => {
  if (Input.locked) { Input.dx += clamp(e.movementX, -300, 300) * LOOK; Input.dy += clamp(e.movementY, -300, 300) * LOOK; return; }
  if (e.pointerType === 'mouse') Input.cur = [e.clientX, e.clientY];
  if (stick && e.pointerId === stick.id) {
    const x = clamp((e.clientX - stick.x) / 48, -1, 1), y = clamp((e.clientY - stick.y) / 48, -1, 1);
    Input.sx = Math.abs(x) < .15 ? 0 : x; Input.sy = Math.abs(y) < .15 ? 0 : -y; $('stick').firstChild.style.transform = `translate(${x * 33}px,${y * 33}px)`; return;
  }
  if (ptr && e.pointerId === ptr.id) {
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.far += Math.abs(dx) + Math.abs(dy);
    const k = e.pointerType === 'touch' ? .006 : .004; Input.dx += dx * k * (Shooter.active ? 1 : -1); Input.dy += dy * k * (Shooter.active ? 1 : -1);
  }
});
function release(e) {
  if (stick && e.pointerId === stick.id) { const tap = performance.now() - stick.t < 220 && !Input.sx && !Input.sy; $('stick').remove(); Input.sx = Input.sy = 0; if (tap && !Shooter.active && e.type === 'pointerup') act([stick.x, stick.y]); stick = null; return; }
  if (e.pointerType !== 'touch') { if (e.button === 2) Input.zoom = false; else Input.fire = false; }
  if (ptr && e.pointerId === ptr.id) { if (ptr.far < 9 && !Shooter.active && e.type === 'pointerup' && !Input.locked) act([ptr.x, ptr.y]); ptr = null; }
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { if (G.on && !Shooter.active) cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('keydown', e => {
  if (!G.on || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat && !G.over) G.paused ? resume() : pause(); return; }
  if (G.paused || (e.target.closest && e.target.closest('button,select'))) return;
  if (/^(Arrow|Space|Tab|Enter)/.test(e.code)) e.preventDefault();
  if (!e.repeat) {
    if (e.code === 'KeyV') G.third = !G.third;
    if (!Shooter.active) {
      if (e.code === 'KeyE' || e.code === 'Tab') cycle(e.shiftKey ? -1 : 1);
      if (e.code === 'KeyQ') cycle(-1);
      if (e.code === 'Enter' || (e.code === 'Space' && !G.car && G.R.move !== 'drive')) act(null);
      if (e.code === 'KeyU') undo();
      if (e.code === 'KeyM') bigMap(!$('map').classList.contains('big'));
      if (e.code === 'KeyR' && G.car) carHome();
    }
  }
  Input.down.add(e.code);
});
addEventListener('keyup', e => Input.down.delete(e.code));
addEventListener('blur', () => { Input.reset(); if (G.on && !G.paused && !G.over) pause(); });

function showPads() {
  const p = $('pads'); p.hidden = !Input.touch; if (p.hidden) return;
  const kind = Shooter.active ? 'gun' : G.R.move === 'drive' ? 'drive' + G.R.board : 'walk'; if (p.dataset.k === kind) return; p.dataset.k = kind;
  const B = { gun: [['Fire', 'fire', 20, 150, 88], ['Jump', 'jump', 124, 114], ['Reload', 'reload', 20, 80], ['Aim', 'zoom', 124, 178]], drive: [['Brake', 'brake', 20, 262, 88], ['Next', 'next', 20, 200], ['Prev', 'prev', 92, 200]], walk: [['Next', 'next', 20, 200], ['Prev', 'prev', 92, 200]] };
  const L = [...B[kind.startsWith('gun') ? 'gun' : kind.startsWith('drive') ? 'drive' : 'walk']];
  if (kind === 'drive3d') L.push(['Up', 'up', 120, 330], ['Down', 'dn', 120, 262]);
  if (!kind.startsWith('gun') && G.R.map) { const up = kind !== 'drive3d' && G.R.board !== '3d', w = map.offsetWidth + 14, h = map.offsetHeight + 24; for (const b of L) if (up) b[3] += h - 200; else { b[2] += w; b[3] -= 128; } }
  p.innerHTML = L.map(b => `<button data-a="${b[1]}" style="right:${b[2]}px;bottom:${b[3]}px;${b[4] ? `width:${b[4]}px;height:${b[1] === 'fire' ? 88 : 56}px` : ''}">${b[0]}</button>`).join('');
}
for (const ev of ['pointerdown', 'pointerup', 'pointercancel']) $('pads').addEventListener(ev, e => {
  const a = e.target.dataset.a, on = ev === 'pointerdown'; if (!a) return; e.preventDefault();
  if (a === 'fire' || a === 'jump' || a === 'brake') Input[a] = on; if (a === 'up' || a === 'dn') Input.lift = on ? (a === 'up' ? 1 : -1) : 0;
  if (on) { if (a === 'zoom') Input.zoom = !Input.zoom; if (a === 'reload') Shooter.reload(); if (a === 'prev') cycle(-1); if (a === 'next') cycle(1); }
});

/* ---------- HUD ---------- */
const HUD = {
  hurt: 0, hit: 0, head: 0, tt: 0, last: {},
  toast(s, t = 2) { $('toast').textContent = s; $('toast').style.opacity = 1; this.tt = t; },
  set(id, s) { if (this.last[id] !== s) { this.last[id] = s; $(id).textContent = s; } },
  spot(c) { $('aim').style.left = c ? c[0] + 'px' : '50%'; $('aim').style.top = c ? c[1] + 'px' : '50%'; },
  update(dt) {
    if (this.tt > 0 && (this.tt -= dt) <= 0) $('toast').style.opacity = 0;
    this.hurt = Math.max(0, this.hurt - dt * 2); $('hurt').style.opacity = this.hurt; this.hit -= dt; this.head -= dt;
    const gun = Shooter.active; $('hp').hidden = !gun; $('map').hidden = gun || !G.R.map || !G.st;
    showPads();
    if (gun) {
      const f = Shooter.me, o = Shooter.foe, F = Shooter.fighters; if (!f) return;
      this.set('turn', Shooter.opt.war ? 'All-out war' : 'Gunfight');
      this.set('info', Shooter.opt.war ? `White ${F.filter(x => !x.s).length} left, Black ${F.filter(x => x.s).length} left` : 'Winner keeps the square');
      this.set('name', `${NAME[f.t][0].toUpperCase() + NAME[f.t].slice(1)}, ${f.g.gun}`);
      $('hp').firstChild.style.width = Math.max(0, f.hp / f.max * 100) + '%';
      this.set('keys', (f.load > 0 ? 'Reloading' : `${f.ammo} of ${f.g.mag} rounds`) + (Input.touch ? '. Drag left to move, right to look' : '. WASD to move, click to fire, hold Shift to aim, Space to jump, R to reload'));
      $('keys').style.display = 'block';
      this.set('foe', o ? `${SIDE[o.s]} ${NAME[o.t]}: ${Math.max(0, Math.ceil(o.hp))} health` : '');
      this.spot(null); this.set('aim', this.head > 0 ? 'Headshot' : ''); $('cross').className = this.hit > 0 ? 'hit' : ''; $("cross").hidden = false; return;
    }
    $('keys').style.display = ''; this.set('foe', '');
    if (!G.st) return;
    const v = views.get(G.id), real = G.R.tempo === 'real';
    this.set('turn', G.over ? 'Game over' : real ? 'No turns' : G.phase === 'human' ? (G.R.foe === 'friend' ? `${SIDE[G.st.turn]} to move` : 'Your move') : G.st.turn === G.side && G.R.foe === 'bot' ? 'Moving' : `${SIDE[G.st.turn]} is moving`);
    const bits = []; if (G.check) bits.push('Your king is under attack!');
    if (G.R.win === 'points') bits.push(`White ${G.st.pts[0]}, Black ${G.st.pts[1]}. First to 20`); else bits.push(`White ${G.n[0]} pieces, Black ${G.n[1]} pieces`);
    if (G.R.tempo === 'double' && G.phase === 'human') bits.push(G.half ? 'second move' : 'first move of two');
    if (G.car && G.R.clock && G.car.left) bits.push(`${Math.ceil(G.car.time)} seconds left`);
    this.set('info', bits.join('. '));
    if (v) {
      const wait = real ? Math.max(0, (G.cd.get(G.id) || 0) - G.time) : 0;
      this.set('name', `You are the ${NAME[v.p.t]}` + (wait ? `, resting ${wait.toFixed(1)}s` : ''));
      const drive = G.R.move === 'drive';
      this.set('keys', drive ? `W/S gas and reverse, A/D steer, Space brake. ${G.R.board === '3d' ? 'F up, C down. ' : ''}Stop on a lit square or ram a lit enemy. Q/E swap piece, R restart, V view`
        : `Click a lit square to go there, or one of your pieces to become it. Q/E swap piece, M big map, V view${G.H.length ? ', U undo' : ''}`);
    }
    const a = G.aim; $('cross').className = a ? 'hit' : ''; $('cross').hidden = !Input.locked && !Input.touch && !!Input.cur && !G.car;
    let s = '';
    if (a && a.m) { const q = a.m.e != null ? a.m.e : a.m.t, o = G.st.b[q]; s = (o ? `Take the ${NAME[o.t]}, ` : a.m.c ? 'Castle, ' : 'Go to ') + Engine.name(G.st, a.m.t); } else if (a) s = `Become the ${NAME[a.p.t]}`;
    this.set('aim', s); this.spot(!Input.locked && !Input.touch && !G.car ? Input.cur : null);
  }
};

/* ---------- board world ---------- */
const board = new THREE.Group(); scene.add(board);
const views = new Map(), marks = new THREE.Group(); scene.add(marks);
let G = { on: false, R: BASE, H: [], n: [0, 0], cd: new Map(), time: 0 };
const qx = q => { const [x, y, z] = Engine.xyz(G.st, q), c = (G.st.W - 1) / 2; return V3((x - c) * S, z * LEVEL, -(y - c) * S); };

function buildBoard(st) {
  board.clear(); const w = st.W * S, half = w / 2;
  const base = new THREE.Mesh(BOARD, boardMat); base.scale.set(st.W / 8, 1, st.W / 8); base.receiveShadow = base.castShadow = true;
  if (st.W !== 8) { const top = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: checker(st.W), roughness: .5 })); top.position.y = .02; top.receiveShadow = true; board.add(top); }
  const P = [[box(w * 1.25 + 3, 5, w * 1.25 + 3, 0, -7.1, 0), 0xe0b77a], [box(w * 1.25 + 4, .6, w * 1.25 + 4, 0, -4.85, 0), 0xfff0d2]];
  if (st.L > 1) for (const a of [-1, 1]) for (const b of [-1, 1]) P.push([new THREE.CylinderGeometry(.45, .6, LEVEL * 2 + 1, 16).translate(a * (half + 1.4), LEVEL + .3, b * (half + 1.4)), 0x6b3f1c], [ball(.9, a * (half + 1.4), LEVEL * 2 + 1, b * (half + 1.4)), COL.red]);
  const rim = new THREE.Mesh(merge(P), vmat); rim.receiveShadow = true; board.add(base, rim);
  for (let z = 1; z < st.L; z++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, .16, w), new THREE.MeshStandardMaterial({ map: checker(st.W), transparent: true, opacity: .55, roughness: .15, depthWrite: false }));
    m.position.y = z * LEVEL - .1; board.add(m);
    const f = [[-1, 0], [1, 0]].flatMap(([a]) => [[box(.4, .4, w + .8, a * (half + .2), z * LEVEL - .1, 0), COL.gold], [box(w + .8, .4, .4, 0, z * LEVEL - .1, a * (half + .2)), COL.gold]]);
    board.add(new THREE.Mesh(merge(f), vmat));
  }
}
function addView(p, q, delay = 0) {
  const g = pieceMesh(p.t, p.s, G.R.move === 'drive' ? 'car' : G.R.fight === 'guns' ? 'gun' : '', BIG); g.position.copy(qx(q)); board.add(g);
  const v = { p, q, g, tw: null, grow: delay ? -delay : 1 }; if (delay) g.scale.setScalar(.001); views.set(p.id, v); return v;
}
function rebuild() { for (const v of views.values()) board.remove(v.g); views.clear(); FX.clear(); G.st.b.forEach((p, q) => p && addView(p, q)); }
/* Compares the board before and after a move and animates the difference. */
function sync(before, m, quick) {
  const after = new Map(); G.st.b.forEach((p, q) => p && after.set(p.id, [p, q]));
  const mover = before[m.f], mv = views.get(mover.id), to = qx(m.t), dist = mv.g.position.distanceTo(to);
  const dur = m.fail ? .15 : quick ? .18 : clamp(dist / 20, .4, 1.1);
  const dir = to.clone().sub(mv.g.position).setY(0); if (dir.lengthSq() < .1) dir.set(0, 0, mover.s ? 1 : -1); dir.normalize();
  before.forEach((p, q) => {
    if (!p) return; const v = views.get(p.id), a = after.get(p.id);
    if (!a || a[0].s !== p.s) {
      views.delete(p.id);
      const self = p.id === mover.id; if (self && !m.fail) v.tw = { a: v.g.position.clone(), b: to, t: 0, d: dur, arc: p.t === 'n' ? 8 : 0 }, dying.push(v);
      later(self && !m.fail ? dur + .02 : dur * .8, () => {
        const i = dying.indexOf(v); if (i >= 0) dying.splice(i, 1);
        const at = v.g.position.clone(); FX.burst(at.clone().setY(at.y + 1.5), p.s ? COL.red : COL.ivory, 22, 10, .32); Snd.bang();
        const out = G.R.boom && !m.fail ? at.clone().sub(to).setY(0).normalize() : dir.clone(); v.g.visible = true;
        FX.launch(v.g, out.multiplyScalar(rnd(17, 24)).setY(rnd(12, 17)));
      });
      if (a) addView(a[0], a[1], dur + .7);
    } else if (a[1] !== q || a[0].t !== p.t) {
      const b = qx(a[1]); v.tw = { a: v.g.position.clone(), b, t: 0, d: dur, arc: p.t === 'n' && !quick ? 8 : 0, r0: v.g.rotation.y, r1: p.s ? Math.PI : 0, end: a[0].t !== p.t ? () => { board.remove(v.g); views.delete(p.id); addView(a[0], a[1]); FX.burst(b.clone().setY(b.y + 3), COL.gold, 40, 12, .35); Snd.win(); } : null };
      v.q = a[1]; v.p = a[0];
    } else v.p = a[0];
  });
  if (G.R.boom && !m.fail && !after.has(mover.id)) later(dur, () => { FX.blast(to.clone().setY(to.y + 1), 8); Snd.boom(); });
  return dur;
}
const dying = []; let timers = [];
const later = (t, f) => timers.push([t, f]);

const goldM = new THREE.MeshBasicMaterial({ color: 0xffd44a, transparent: true, opacity: .85 }), hotM = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: .95 }), whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff });
const ringG = new THREE.RingGeometry(.75, 1.15, 32).rotateX(-Math.PI / 2), capG = new THREE.RingGeometry(1.65, 1.97, 36).rotateX(-Math.PI / 2), pinG = new THREE.ConeGeometry(.42, .9, 4).rotateX(Math.PI);
function targets() {
  marks.clear(); G.moves = [];
  if (!G.st || G.over || !(G.phase === 'human' || G.R.tempo === 'real')) return;
  const v = views.get(G.id); if (!v) return;
  const all = Engine.legal(G.st, G.R.tempo === 'real' ? G.side : G.st.turn); G.can = new Set(all.map(m => G.st.b[m.f].id));
  G.moves = all.filter(m => m.f === v.q);
  for (const m of G.moves) {
    const cap = m.e != null || G.st.b[m.t], o = new THREE.Group(), r = new THREE.Mesh(cap ? capG : ringG, cap ? hotM : goldM); r.position.y = .07; o.add(r);
    const occ = G.st.b[m.t], pin = new THREE.Mesh(pinG, cap ? hotM : goldM); pin.position.y = occ ? BIG * TALL[occ.t] + 1.1 : .95; pin.scale.setScalar(occ ? 1.3 : .7); o.add(pin); o.pin = pin; o.mats = [r.material, pin.material]; o.ring = r;
    o.position.copy(qx(m.t)); o.m = m; marks.add(o);
  }
  drawMap();
}

/* ---------- game flow ---------- */
function newGame(saved) {
  const r = { ...(saved ? saved.R : R) };
  if (!r.war) { if (r.foe === 'friend' && r.tempo === 'real') r.tempo = 'turns'; if (r.win === 'mate' && !mateOK(r)) r.win = 'king'; }
  Shooter.stop(); FX.clear(); timers = []; dying.length = 0; marks.clear(); for (const v of views.values()) board.remove(v.g); views.clear(); Snd.engine(null);
  G = { on: true, R: r, st: null, H: [], n: [0, 0], cd: new Map(), time: 0, side: 0, phase: 'wait', half: 0, third: false, yaw: 0, pitch: -.16, off: 0, keys: [], tok: Math.random(), swap: 1, botT: 2.5, fails: 0 };
  camera.fov = 72; camera.updateProjectionMatrix(); $('menu').hidden = true; $('dlg').hidden = true; $('hud').hidden = false; bigMap(false, true); Input.reset(); Input.free = false; ptr = null; Snd.start(); Input.lock(); canvas.focus({ preventScroll: true });
  if (r.war) {
    const team = a => { const o = [...Engine.BACK[8]]; if (r.shuffle) o.sort(() => Math.random() - .5); return [...Array(8).fill('p'), ...Engine.backRank(8, a, o)]; };
    const mine = team(r.armyIvory); if (!mine.includes(r.start)) mine[mine.indexOf('p')] = r.start; // armies without the chosen piece trade a pawn for it
    HUD.toast('Wipe out the black army', 2.5);
    Shooter.start({ war: true, teams: [mine, team(r.armyRed)], side: 0, as: r.start, level: r.level, end: (w, i) => over({ w, why: w === 0 ? `${i.left} of your pieces made it.` : `${i.left} black pieces were still standing.` }) }); return;
  }
  G.st = Engine.create(r); if (saved) { Object.assign(G.st, saved.st); G.st.R = r; G.half = saved.half || 0; }
  buildBoard(G.st); rebuild(); lightArea(0, 0, G.st.W * S * .85); G.n = [0, 1].map(s => Engine.count(G.st, s));
  if (r.tempo === 'real') { G.phase = 'live'; become(front(0)); HUD.toast('No turns. Go!', 2); } else begin(true);
}
const front = s => { const l = [...views.values()].filter(v => v.p.s === s), mid = (G.st.W - 1) / 2; return (l.filter(v => v.p.t === 'p').sort((a, b) => Math.abs(a.q % G.st.W - mid) - Math.abs(b.q % G.st.W - mid))[0] || l[0] || {}).p?.id; };
const facing = () => G.side ? Math.PI : 0;
function become(id, keep) {
  if (id == null || !views.has(id)) return; endCar(); G.id = id; G.swap = 0; if (!keep) { G.yaw = facing(); G.pitch = -.16; } targets();
}
function cycle(d) {
  if (G.paused || !(G.phase === 'human' || G.phase === 'live') || (G.car && G.car.left)) return;
  const l = [...views.values()].filter(v => v.p.s === G.side && (!G.can || G.can.has(v.p.id))).sort((a, b) => a.q - b.q); if (!l.length) return;
  let i = l.findIndex(v => v.p.id === G.id); i = i < 0 ? 0 : (i + d + l.length) % l.length; Snd.pop(); become(l[i].p.id, true);
}
function begin(first) {
  const s = G.st.turn, end = finish(); if (end) return;
  G.check = false; const human = G.R.foe === 'friend' || s === 0;
  if (human) {
    if (G.side !== s || first) { G.side = s; G.id = null; if (G.R.foe === 'friend' && !first) HUD.toast(`${SIDE[s]}'s turn`, 1.6); }
    G.phase = 'human'; const ms = Engine.legal(G.st, s);
    if (!ms.length) { HUD.toast('No moves, so the turn passes', 1.6); G.phase = 'wait'; later(1.4, () => next(true)); return; }
    G.can = new Set(ms.map(m => G.st.b[m.f].id)); const cur = views.get(G.id);
    if (!cur || cur.p.s !== s) become(front(s)); else targets();
    if (!G.moves.length) become([...G.can].includes(front(s)) ? front(s) : [...G.can][0]);
    if (Engine.count(G.st, s) && Engine.inCheck(G.st, s)) { G.check = true; HUD.toast('Check! Your king is under attack', 1.8); }
    if (first) HUD.toast(G.R.move === 'drive' ? (Input.touch ? 'Drag the left side of the screen to drive' : 'Look where you want to go, then press W to drive') : Input.touch ? 'Tap a lit square to go there' : 'Look at a lit square and click to go there', 3.5);
  } else {
    G.phase = 'bot'; targets(); const tok = G.tok; const ms = Engine.legal(G.st, s);
    if (!ms.length) { later(.8, () => next(true)); return; }
    Engine.think(G.st, s, G.R.level, ms).then(m => { if (tok === G.tok && G.phase === 'bot') later(.35, () => play(m)); });
  }
}
function finish() {
  const r = Engine.result(G.st, G.st.turn) || (G.R.win === 'mate' && G.keys.filter(k => k === G.keys[G.keys.length - 1]).length > 2 ? { w: -1, why: 'The same position came up three times.' } : null);
  if (r) over(r); return !!r;
}
function next(pass) {
  if (G.over) return; G.half = pass ? 0 : G.half + 1;
  if (G.half >= (G.R.tempo === 'double' ? 2 : 1)) { G.half = 0; G.st.turn = 1 - G.st.turn; }
  G.keys.push(Engine.key(G.st, G.st.turn)); if (finish()) return; save(); begin();
}
/* Starts a move. Captures go through a gunfight first when that rule is on. */
function play(m, quick) {
  const p = G.st.b[m.f], v = G.st.b[m.e != null ? m.e : m.t]; marks.clear(); G.moves = [];
  if (G.phase === 'human' && G.R.tempo === 'turns') { G.H.push({ st: Engine.clone(G.st), keys: G.keys.slice() }); }
  if (v && G.R.fight === 'guns') {
    G.phase = 'duel'; endCar(true); if (!$('map').hidden) bigMap(false); const side = G.R.foe === 'friend' ? p.s : 0, mine = side === p.s ? p : v, his = mine === p ? v : p;
    HUD.toast(`${mine === p ? 'You attack' : "You're attacked"}! Your ${NAME[mine.t]} against the ${NAME[his.t]}`, 1.8); board.visible = false;
    const teams = [[], []]; teams[p.s].push(p.t); teams[v.s].push(v.t);
    Shooter.start({ teams, side, level: G.R.level, end: w => { board.visible = true; camera.fov = 72; camera.updateProjectionMatrix(); lightArea(0, 0, G.st.W * S * .85); G.swap = 1; commit(w === p.s ? m : { ...m, fail: true }, false); } });
    return;
  }
  commit(m, quick);
}
function commit(m, quick) {
  const real = G.R.tempo === 'real', before = G.st.b.slice(), p = before[m.f], kd = G.st.kd.slice(), vic = before[m.e != null ? m.e : m.t]; G.phase = real ? 'live' : 'anim';
  G.last = [m.f, m.t]; Engine.make(G.st, m); const d = sync(before, m, quick); G.n = [0, 1].map(s => Engine.count(G.st, s));
  if (real) G.cd.set(p.id, G.time + 4 + d);
  if (p.s === G.side && !m.fail && G.st.b[m.t]) G.id = p.id;
  later(d, () => { if (!m.fail && !vic) Snd.thunk(); });
  if (p.s !== G.side || G.R.foe === 'friend') HUD.toast(m.fail ? `The ${NAME[p.t]} lost the fight` : `${SIDE[p.s]} ${NAME[p.t]} ${vic ? `takes ${NAME[vic.t]} on` : 'to'} ${Engine.name(G.st, m.t)}`, 1.5);
  const dead = [0, 1].filter(s => G.st.kd[s] && !kd[s]);
  if (dead.length && (G.R.win === 'wipe' || G.R.win === 'points')) later(d + .1, () => HUD.toast(`The ${SIDE[dead[0]].toLowerCase()} king is dead. ${G.R.rage ? 'The pawns want revenge!' : 'The game goes on!'}`, 2.6));
  drawMap();
  const mine = views.get(G.id);
  if (!mine || mine.p.s !== G.side) { if (G.car) endCar(); later(d + .5, () => { const c = views.get(G.id); if ((!c || c.p.s !== G.side) && !G.over && G.n[G.side]) { const id = front(G.side); become(id); if (!dead.length) HUD.toast(`You got knocked off. Now you're a ${NAME[views.get(id).p.t]}`, 1.8); } }); }
  if (real) { later(d + .3, () => { if (!G.over) finish(); }); targets(); save(); }
  else later(d + (vic ? .75 : .3) + (dead.length ? 1 : 0), () => next());
}
function undo() {
  if (!G.H.length || G.phase !== 'human' || G.over || G.R.tempo !== 'turns') return;
  const h = G.H.pop(); G.st = h.st; G.keys = h.keys; G.half = 0; endCar(); timers = []; rebuild(); G.n = [0, 1].map(s => Engine.count(G.st, s)); G.swap = 1; HUD.toast('Move taken back', 1); begin(); save();
}
function over(r) {
  G.over = true; G.phase = 'over'; endCar(); marks.clear(); store.set('game', null); const tok = G.tok, win = G.R.foe === 'friend' ? r.w >= 0 : r.w === 0;
  if (r.w >= 0) (win ? Snd.win : Snd.lose)();
  setTimeout(() => { if (tok !== G.tok) return; G.paused = true; Input.unlock(); dialog(r.w < 0 ? 'Draw' : G.R.foe === 'friend' && !G.R.war ? `${SIDE[r.w]} wins` : win ? 'You win' : 'You lose', r.why, [['Play again', () => newGame()], ['Back to menu', menu]]); }, 1500);
}
function save() { if (G.st && !G.over) store.set('game', { R: G.R, half: G.half, st: { b: G.st.b, turn: G.st.turn, ep: G.st.ep, kd: G.st.kd, pts: G.st.pts, quiet: G.st.quiet } }); }

/* ---------- aiming ---------- */
const ray = new THREE.Raycaster(), tmp = V3();
function aimAt(xy) {
  if (G.car && G.car.left) return null; if (!(G.phase === 'human' || G.phase === 'live')) return null;
  ray.setFromCamera(xy ? new THREE.Vector2(xy[0] / innerWidth * 2 - 1, 1 - xy[1] / innerHeight * 2) : new THREE.Vector2(0, 0), camera);
  const { origin: o, direction: d } = ray.ray; let best = null, ba = .13;
  const test = (x, y, z, r) => { tmp.set(x, y, z).sub(o); const l = tmp.length(), a = Math.max(0, tmp.angleTo(d) - r * Math.atan(1 / l)); return a; };
  for (const k of marks.children) { const p = k.position, occ = G.st.b[k.m.t], a = Math.min(test(p.x, p.y + .2, p.z, .9), occ ? test(p.x, p.y + BIG * TALL[occ.t] * .6, p.z, 1.1) : 9) + p.distanceTo(o) * 1e-5; if (a < ba) { ba = a; best = { m: k.m, k }; } }
  if (ba > .012) for (const v of views.values()) if (v.p.s === G.side && v.p.id !== G.id) { const p = v.g.position, a = test(p.x, p.y + BIG * TALL[v.p.t] * .6, p.z, 1) + .015; if (a < ba && a < .06) { ba = a; best = { p: v.p }; } }
  return best;
}
function act(xy) {
  if (G.paused || G.over) return; const a = aimAt(xy); if (!a) return;
  if (a.p) { Snd.pop(); become(a.p.id, true); return; }
  if (G.R.move === 'drive') { HUD.toast(Input.touch ? 'Drive there! Drag the left side of the screen' : 'Drive there! W is the gas', 1.4); return; }
  go(a.m);
}
function go(m, quick) {
  if (G.R.tempo === 'real' && (G.cd.get(G.st.b[m.f].id) || 0) > G.time) { HUD.toast('This piece is still resting', 1); return false; }
  play(m, quick); return true;
}

/* ---------- driving ---------- */
function startCar(v) { G.car = { v, home: v.g.position.clone(), yaw: G.yaw, sp: 0, vy: 0, time: G.R.clock, left: false, still: 0, bump: 0, lean: 0, idle: 9 }; }
function endCar(keep) { if (!G.car) return; const c = G.car; G.car = null; Snd.engine(null); if (keep !== true) { const v = views.get(c.v.p.id); if (v && !v.tw) { v.g.position.copy(qx(v.q)); v.g.rotation.set(0, v.p.s ? Math.PI : 0, 0); } } }
function carHome() { const c = G.car; if (!c) return; c.v.g.position.copy(c.home); c.sp = c.vy = 0; c.yaw = facing(); G.off = 0; }
function drive(dt) {
  if (G.R.move !== 'drive' || !(G.phase === 'human' || G.phase === 'live')) return;
  const [mx, mz] = Input.axes(), hover = G.R.board === '3d', lift = (Input.key('KeyF') ? 1 : 0) - (Input.key('KeyC') ? 1 : 0) + Input.lift, v = views.get(G.id); if (!v || v.tw) return;
  if (!G.car) { if ((!mz && !lift) || !G.moves.length) return; if ((G.cd.get(G.id) || 0) > G.time) { HUD.toast('This piece is still resting', .6); return; } startCar(v); }
  const c = G.car, p = v.g.position, brake = Input.key('Space') || Input.brake;
  c.sp += mz * (mz * c.sp < 0 ? 44 : 20) * dt; c.sp *= Math.exp(-dt * (brake ? 5 : mz ? .35 : 1.1)); if (brake) c.sp -= Math.sign(c.sp) * Math.min(Math.abs(c.sp), 9 * dt); c.sp = clamp(c.sp, -9, 24);
  const turn = -mx * clamp(c.sp / 6, -1, 1) * 2.5 * dt; c.yaw += turn; c.lean += (mx * c.sp * .006 - c.lean) * Math.min(1, dt * 6);
  p.x -= Math.sin(c.yaw) * c.sp * dt; p.z -= Math.cos(c.yaw) * c.sp * dt;
  const knight = v.p.t === 'n', half = G.st.W * S / 2 * 1.2; let near = false;
  for (const o of views.values()) {
    if (o === v) continue; const dx = p.x - o.g.position.x, dz = p.z - o.g.position.z, d = Math.hypot(dx, dz);
    if (hover ? Math.abs(p.y - o.g.position.y) > 6 : false) continue;
    const m = o.p.s !== v.p.s && G.moves.find(k => (k.e != null ? k.e : k.t) === o.q);
    if (d < 5 && !m) near = true;
    if (d > 2.7) continue;
    if (m) { FX.burst(p.clone().setY(p.y + 1), 0xffe2a0, 24, 12, .3); park(m); return; }
    if (knight) continue;
    const n = d || 1; p.x += dx / n * (2.7 - d); p.z += dz / n * (2.7 - d);
    if (Math.abs(c.sp) > 3) { Snd.thunk(); if (!calm) c.bump = .25; FX.burst(p.clone().setY(p.y + 1), 0xffe2a0, 6, 6, .2); } c.sp *= -.35;
  }
  if (hover) { c.vy += (lift * 12 - c.vy) * Math.min(1, dt * 6); p.y = clamp(p.y + c.vy * dt, 0, LEVEL * 2 + 3); }
  else if (Math.abs(p.x) > half + .6 || Math.abs(p.z) > half + .6) { c.vy -= 30 * dt; p.y += c.vy * dt; if (p.y < -9) { FX.burst(p.clone().setY(-8.5), 0xdff6f2, 40, 16, .6); Snd.splash(); HUD.toast('Splash! Back to your square', 1.4); carHome(); } }
  else { const h = knight && near ? 8.4 : 0; p.y += (h - p.y) * Math.min(1, dt * (h ? 5 : 4)); c.vy = 0; }
  v.g.rotation.set(0, c.yaw, -c.lean, 'YXZ'); Snd.engine(c.sp);
  if (p.distanceTo(c.home) > 2.2) c.left = true;
  if (c.left && G.R.clock && (c.time -= dt) <= 0) { HUD.toast('Out of time. Turn lost!', 1.6); endCar(); if (G.R.tempo === 'real') { G.cd.set(v.p.id, G.time + 4); targets(); } else { marks.clear(); G.phase = 'wait'; later(1, () => next()); } return; }
  const spot = G.moves.find(m => { const q = qx(m.t); return m.e == null && !G.st.b[m.t] && Math.hypot(p.x - q.x, p.z - q.z) < 1.75 && Math.abs(p.y - q.y) < (hover ? 4 : 9); });
  c.still = spot && Math.abs(c.sp) < 2.6 ? c.still + dt : 0;
  if (spot && !G.moves.some(m => m.e === undefined && m.t === spot.t && G.st.b[m.t]) && c.still > .3) park(spot);
}
function park(m) { G.yaw = G.car.yaw; endCar(true); go(m, true); }

/* ---------- map ---------- */
const map = $('map'), mc = map.getContext('2d'), GLYPH = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
function bigMap(on, quiet) { if (on && (!G.R.map || !G.st)) return; map.classList.toggle('big', on); if (on) Input.unlock(); else if (!quiet && G.on && !G.paused) Input.lock(); drawMap(); }
const cells = () => { const st = G.st, big = map.classList.contains('big'), row = big && st.L > 1 && innerWidth > innerHeight, gap = 6, nx = row ? st.L : 1, ny = row ? 1 : st.L;
  const room = big ? Math.min((innerWidth * .9 - gap * nx) / (st.W * nx), (innerHeight * .82 - gap * ny) / (st.W * ny)) : Math.min(innerWidth * .4, 190) / st.W * (st.L > 1 ? .62 : 1); return { u: Math.floor(room), row, gap, nx, ny }; };
function cellXY(q, C) { const st = G.st; let [x, y, z] = Engine.xyz(st, q); if (G.side) { x = st.W - 1 - x; y = st.W - 1 - y; } const w = st.W * C.u + C.gap; return [x * C.u + (C.row ? z * w : 0), (st.W - 1 - y) * C.u + (C.row ? 0 : (st.L - 1 - z) * w)]; }
function drawMap() {
  if (!G.st || !G.R.map) return; const st = G.st, C = cells(), u = C.u, k = Math.min(devicePixelRatio, 2), w = C.nx * (st.W * u + C.gap) - C.gap, h = C.ny * (st.W * u + C.gap) - C.gap;
  map.width = w * k; map.height = h * k; map.style.width = w + 6 + 'px'; map.style.height = h + 6 + 'px'; mc.scale(k, k); mc.textAlign = 'center'; mc.textBaseline = 'middle'; mc.font = `${u * .86}px "Segoe UI Symbol","Noto Sans Symbols2","DejaVu Sans","Apple Symbols",sans-serif`;
  const to = new Map((G.moves || []).map(m => [m.t, m]));
  for (let q = 0; q < st.b.length; q++) {
    const [x, y] = cellXY(q, C), [a, b] = Engine.xyz(st, q), p = st.b[q]; mc.fillStyle = (a + b) % 2 ? '#a8703c' : '#2a1a10'; mc.fillRect(x, y, u, u);
    if (G.last && G.last.includes(q)) { mc.fillStyle = '#ffc53188'; mc.fillRect(x, y, u, u); }
    if (p && p.id === G.id) { mc.fillStyle = '#ffc531'; mc.fillRect(x, y, u, u); }
    if (to.has(q)) { mc.fillStyle = p || to.get(q).e != null ? '#ff5a1f' : '#ffe27a'; if (p) { mc.fillRect(x, y, u, u); } else { mc.beginPath(); mc.arc(x + u / 2, y + u / 2, u * .2, 0, 7); mc.fill(); } }
    if (p) { const g = GLYPH[p.t] + '\uFE0E'; mc.lineWidth = Math.max(1.5, u * .1); mc.strokeStyle = p.s ? '#f6dfc0' : '#2b0d12'; mc.fillStyle = p.s ? '#3b1f0e' : '#ffeed6'; mc.lineJoin = 'round'; mc.strokeText(g, x + u / 2, y + u * .54); mc.fillText(g, x + u / 2, y + u * .54); }
  }
}
map.addEventListener('click', e => {
  if (G.paused || !(G.phase === 'human' || G.phase === 'live')) return; const r = map.getBoundingClientRect(), C = cells(), x = e.clientX - r.left - 3, y = e.clientY - r.top - 3;
  const q = G.st.b.findIndex((_, i) => { const [a, b] = cellXY(i, C); return x >= a && x < a + C.u && y >= b && y < b + C.u; }); if (q < 0) return;
  const p = G.st.b[q], m = G.moves.find(k => k.t === q);
  if (p && p.s === G.side) { if (G.car && G.car.left) return; Snd.pop(); become(p.id, true); }
  else if (m) { if (G.R.move === 'drive') HUD.toast(Input.touch ? 'Drive there! Drag the left side of the screen' : 'Drive there! W is the gas', 1.4); else { if (map.classList.contains('big')) bigMap(false); go(m); } }
});

/* ---------- dialogs ---------- */
function dialog(t, p, acts) { $('dt').textContent = t; $('dp').textContent = p; $('dn').replaceChildren(...acts.map(([l, f]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = f; return b; })); $('dlg').hidden = false; $('dn').firstChild.focus(); }
function pause() {
  if (G.paused || G.over || !G.on) return; G.paused = true; Input.reset(); Snd.engine(null); if (document.pointerLockElement) Input.unlock();
  dialog('Paused', G.st ? 'Your game is saved after every move.' : 'The battle is waiting.', [['Resume', resume], ...(G.st && G.H.length && G.phase === 'human' ? [['Take back a move', () => { resume(); undo(); }]] : []), ['Restart', () => newGame()], ['Back to menu', menu]]);
}
function resume() { if (!G.paused || G.over) return; $('dlg').hidden = true; G.paused = false; Input.free = false; Input.lock(); canvas.focus({ preventScroll: true }); }
function menu() {
  Shooter.stop(); endCar(); Input.unlock(); G.on = false; G.tok = 0; timers = []; marks.clear(); FX.clear(); $('dlg').hidden = true; $('hud').hidden = true; $('menu').hidden = false; board.visible = true; scenery(); showSetup(); $('cont').hidden = !store.get('game');
}
function scenery() { // the view behind the menu: a pawn's look at the enemy
  for (const v of views.values()) board.remove(v.g); views.clear(); dying.length = 0;
  G = { ...G, on: false, R: { ...BASE }, side: 0, id: null }; G.st = Engine.create({ ...BASE }); const b = G.st.b;
  b[28] = b[12]; b[12] = null; b[36] = b[52]; b[52] = null; b[21] = b[6]; b[6] = null; b[42] = b[57]; b[57] = null;
  buildBoard(G.st); rebuild(); G.st = null; lightArea(0, 0, 28); camera.fov = 60; camera.updateProjectionMatrix();
}
$('pauseB').onclick = pause; $('play').onclick = () => newGame(); $('cont').onclick = () => { const s = store.get('game'); if (s && s.st && Array.isArray(s.st.b)) newGame(s); };
addEventListener('resize', drawMap);

/* ---------- frame ---------- */
const camP = V3(); let lastT = performance.now(), mt = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (!G.paused || G.over) step(dt); Input.dx = Input.dy = 0; sky.position.copy(camera.position); renderer.render(scene, camera);
}
function step(dt) {
  FX.update(dt);
  const run = timers; timers = []; for (const t of run) { if ((t[0] -= dt) > 0) timers.push(t); else t[1](); }
  for (const v of [...views.values(), ...dying]) {
    if (v.grow < 1) { v.grow = Math.min(1, v.grow + dt * 2); v.g.scale.setScalar(Math.max(.001, v.grow)); }
    const w = v.tw; if (!w) continue; w.t += dt; const k = Math.min(1, w.t / w.d), e = k * k * (3 - 2 * k);
    v.g.position.lerpVectors(w.a, w.b, e); v.g.position.y += Math.sin(k * Math.PI) * w.arc; if (w.r1 != null) { let d = (w.r1 - w.r0) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; v.g.rotation.set(0, w.r0 + d * e, 0); }
    if (k >= 1) { v.tw = null; if (w.end) w.end(); }
  }
  if (!G.on) { mt += calm ? 0 : dt; const wide = innerWidth > 820; camera.position.set(wide ? -4 : Math.sin(mt * .12), 5.6, wide ? 12.6 : 12.4); camera.rotation.set(wide ? .02 : -.4, (wide ? .33 : 0) + Math.sin(mt * .16) * .06, 0); return; }
  G.time += dt;
  if (Shooter.active) { Shooter.update(dt); HUD.update(dt); return; }
  if (!G.st) { HUD.update(dt); return; }
  if (G.phase === 'live' && !G.over && !G.think && (G.botT -= dt) <= 0) {
    const tok = G.tok, ms = Engine.legal(G.st, 1).filter(m => (G.cd.get(G.st.b[m.f].id) || 0) <= G.time); G.botT = { easy: 3.6, normal: 2.1, hard: 1.2 }[G.R.level] * rnd(.7, 1.3);
    if (ms.length) { G.think = true; Engine.think(G.st, 1, G.R.level === 'hard' ? 'normal' : G.R.level, ms).then(m => { if (tok !== G.tok) return; G.think = false; if (G.phase !== 'live' || !m) return; const ok = Engine.gen(G.st, 1).find(k => k.f === m.f && k.t === m.t); if (ok) play(ok); }); }
  }
  const turnK = (Input.key('ArrowLeft') ? 1 : 0) - (Input.key('ArrowRight') ? 1 : 0), drv = G.R.move === 'drive';
  if (G.car) { const m = Input.dx || Input.dy; G.off -= Input.dx; G.pitch = clamp(G.pitch - Input.dy, -1.2, 1); G.car.idle = m ? 0 : G.car.idle + dt; if (G.car.idle > .7) { G.off *= Math.exp(-dt * 3); G.pitch += (-.16 - G.pitch) * Math.min(1, dt * 2); } if (turnK) G.car.yaw += turnK * 2 * dt; }
  else { G.yaw += turnK * 2 * dt - Input.dx; G.pitch = clamp(G.pitch - Input.dy + (drv ? 0 : ((Input.key('ArrowUp') ? 1 : 0) - (Input.key('ArrowDown') ? 1 : 0)) * 1.4 * dt), -1.5, 1.4); G.off = 0; }
  drive(dt);
  const v = views.get(G.id), yaw = G.car ? G.car.yaw + G.off : G.yaw; G.swap += dt;
  if (v) {
    camP.copy(v.g.position); camP.y += BIG * EYE[v.p.t] + (drv ? .9 : .8);
    if (G.third) camP.add(V3(Math.sin(yaw) * 12, 3.6, Math.cos(yaw) * 12)); else if (!drv) camP.add(V3(-Math.sin(yaw) * .3, 0, -Math.cos(yaw) * .3));
    camera.position.lerp(camP, G.swap < .5 ? 1 - Math.exp(-dt * 13) : 1); for (const o of views.values()) o.g.visible = o !== v || G.third || G.swap < .12;
    if (G.car && G.car.bump > 0) { G.car.bump -= dt; camera.position.x += rnd(-.2, .2) * G.car.bump * 4; camera.position.y += rnd(-.2, .2) * G.car.bump * 4; }
  }
  camera.rotation.set(G.pitch - (G.third ? .12 : 0), yaw, G.car && !calm ? -G.car.lean * .6 : 0);
  const fov = 72 + (G.car && !calm ? Math.abs(G.car.sp) * .6 : 0); if (Math.abs(fov - camera.fov) > .1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); G.aim = aimAt(Input.locked || Input.touch ? null : Input.cur);
  const t = G.time * 3; for (const k of marks.children) { const hot = G.aim && G.aim.k === k; k.ring.material = hot ? whiteM : k.mats[0]; k.pin.material = hot ? whiteM : k.mats[1]; k.scale.set(hot ? 1.2 : 1, 1, hot ? 1.2 : 1); k.pin.rotation.y = t * .6; }
  HUD.update(dt);
}
showSetup();
setReady.then(() => { scenery(); $('cont').hidden = !store.get('game'); $('play').disabled = false; $('play').textContent = 'Play'; requestAnimationFrame(frame); }, () => { $('play').textContent = 'The chess set did not load. Refresh to retry'; });
