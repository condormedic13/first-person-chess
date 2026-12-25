/* First-person gunfights: 1v1 duels over a capture, and whole armies in All-out war. */
const GUN = {
  p: { gun: 'pistol', hp: 90, speed: 10, dmg: 17, rate: .24, mag: 12, load: 1.0, spread: .008, range: 14 },
  n: { gun: 'shotgun', hp: 115, speed: 11, dmg: 9, rate: .75, mag: 6, load: 1.5, spread: .055, pellets: 8, range: 7, jump: 14.5 },
  b: { gun: 'sniper rifle', hp: 95, speed: 9, dmg: 70, rate: 1.15, mag: 4, load: 1.7, spread: .001, range: 28, zoom: 24 },
  r: { gun: 'rocket launcher', hp: 180, speed: 7, dmg: 65, rate: 1.0, mag: 4, load: 1.8, spread: .004, range: 16, rocket: true },
  q: { gun: 'machine gun', hp: 140, speed: 9.5, dmg: 9, rate: .075, mag: 40, load: 1.6, spread: .024, range: 12, auto: true },
  k: { gun: 'golden pistol', hp: 160, speed: 7.5, dmg: 48, rate: .55, mag: 6, load: 1.6, spread: .003, range: 15 }
};
const AIM = { easy: .34, normal: .22, hard: .12 };   // how far off computer shots can go, in radians; bigger = worse aim
const WAR_FOE = { aim: .6, dmg: 1.25, react: .6 };  // All-out war: enemies compared with your computer teammates
const Shooter = (() => {
  const CX = 2000, group = new THREE.Group(); group.position.x = CX; scene.add(group); group.visible = false;
  const gunCam = new THREE.Mesh(gunGeo.p[0], gunMat); camera.add(gunCam); gunCam.visible = false; gunCam.scale.setScalar(.62);
  const flash = new THREE.PointLight(0xffc060, 0, 18); camera.add(flash); flash.position.set(.3, -.1, -2);
  let F = [], boxes = [], rockets = [], half = 24, me = null, opt = null, clock = 0, over = 0, kick = 0, bob = 0, ads = 0, active = false, foe = null;
  const T = V3(), D = V3(), O = V3();

  const elite = f => opt.war && f.s !== opt.side, aimOf = f => AIM[opt.level] * (elite(f) ? WAR_FOE.aim : 1), warDmg = f => .28 * (elite(f) ? WAR_FOE.dmg : 1);
  function build(war) {
    group.clear(); boxes = []; half = war ? 44 : 23;
    const n = war ? 22 : 12, w = half * 2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 2, w), new THREE.MeshStandardMaterial({ map: checker(n), roughness: .6 }));
    floor.position.y = -1; floor.receiveShadow = true; group.add(floor);
    const P = [];
    const add = (x, z, hx, hz, h, c, crown) => {
      boxes.push({ x, z, hx, hz, h });
      P.push([box(hx * 2, h, hz * 2, x, h / 2, z), c], [box(hx * 2 + .3, .35, hz * 2 + .3, x, h - .17, z), COL.ink]);
      if (crown) for (const a of [-1, 1]) for (const b of [-1, 1]) P.push([box(.8, .8, .8, x + a * (hx - .4), h + .4, z + b * (hz - .4)), c]);
    };
    for (const a of [-1, 1]) {                    // outer walls
      add(a * (half + .5), 0, .5, half + 1, 5, 0xe8c88f); add(0, a * (half + .5), half + 1, .5, 5, 0xe8c88f);
      for (let i = -half + 2; i < half; i += 4) P.push([box(1, 1.2, 1.8, a * (half + .5), 5.6, i), 0xe8c88f], [box(1.8, 1.2, 1, i, 5.6, a * (half + .5)), 0xe8c88f]);
    }
    const C = [0xe0b890, 0x8a4f26, 0x2f8a8c, 0xd99a3a], want = war ? 16 : 5;
    for (let i = 0, tries = 0; i < want && tries < 400; tries++) { // cover, mirrored so that it is fair
      const x = rnd(-half + 5, half - 5), z = rnd(3, half - (war ? 13 : 8)), hx = rnd(1.2, 3), hz = rnd(1.2, 3), h = [1.7, 3.2, 5.4][i % 3];
      if (boxes.some(b => Math.abs(b.x - x) < b.hx + hx + 2.6 && Math.abs(b.z - z) < b.hz + hz + 2.6)) continue;
      if (!war && Math.abs(x) < hx + 1.8 && z > half - 14) continue;
      if (Math.abs(x) < hx + 2.6 && z < hz + 2.6) continue;
      add(x, z, hx, hz, h, C[i % 4], h > 5); add(-x, -z, hx, hz, h, C[(i + 1) % 4], h > 5); i++;
    }
    add(0, 0, 2.4, 1.2, 3.4, 0xfff0d2);
    const m = new THREE.Mesh(merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })); m.castShadow = m.receiveShadow = true; group.add(m);
  }
  function rayBox(o, d, x0, x1, y0, y1, z0, z1) {
    let a = 0, b = 1e9;
    for (const [p, v, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
      if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return 1e9; continue; }
      let t0 = (lo - p) / v, t1 = (hi - p) / v; if (t0 > t1) [t0, t1] = [t1, t0];
      a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) return 1e9;
    }
    return a;
  }
  function wall(o, d) {
    let t = d.y < 0 ? -o.y / d.y : 1e9;
    for (const b of boxes) t = Math.min(t, rayBox(o, d, b.x - b.hx, b.x + b.hx, 0, b.h, b.z - b.hz, b.z + b.hz));
    return t;
  }
  const hitF = (f, o, d) => rayBox(o, d, f.p.x - .95, f.p.x + .95, f.p.y, f.p.y + TALL[f.t], f.p.z - .95, f.p.z + .95);
  const eye = f => V3(f.p.x, f.p.y + EYE[f.t], f.p.z);
  const aimDir = (yaw, pitch) => V3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const world = v => v.clone().setX(v.x + CX);

  function spawn(t, s, x, z) {
    const g = GUN[t], f = { t, s, g, hp: g.hp, max: g.hp, p: V3(x, 0, z), v: V3(), yaw: s ? Math.PI : 0, pitch: 0, cool: rnd(.2, .8), ammo: g.mag, load: 0, ground: true, mesh: pieceMesh(t, s, 'gun'), ai: { strafe: Math.random() < .5 ? 1 : -1, next: 0, seen: 0, ex: 0, ey: 0, tgt: null, look: 0 }, kills: 0 };
    group.add(f.mesh); F.push(f); return f;
  }
  function possess(f) {
    me = f; gunCam.geometry = f.mesh.gun; f.pitch = 0;
    for (const o of F) o.mesh.visible = o !== me;
  }
  function start(o) {
    opt = o; active = true; F = []; rockets = []; clock = -1.3; over = 0; foe = null; build(o.war);
    group.visible = true; gunCam.visible = true; lightArea(CX, 0, o.war ? 60 : 36);
    o.teams.forEach((team, s) => team.forEach((t, i) => {
      const row = Math.floor(i / 8), n = Math.min(8, team.length - row * 8), z = (half - 3 - row * 4.5) * (s ? -1 : 1);
      spawn(t, s, o.war ? (i % 8 - (n - 1) / 2) * 7 : 0, z);
    }));
    const mine = F.filter(f => f.s === o.side);
    possess(o.war && mine.find(f => f.t === o.as) || mine[0]);
    Input.fire = false;
  }
  function stop() { active = false; group.visible = false; gunCam.visible = false; flash.intensity = 0; Input.zoom = false; $('scope').hidden = true; for (const f of F) group.remove(f.mesh); F = []; me = null; }

  function damage(f, d, by) {
    if (f.hp <= 0 || over) return;
    if (by && by !== f && by.s === f.s) return;
    f.hp -= d; f.ai.next = Math.min(f.ai.next, .1); if (by && f !== me && by.s !== f.s) f.ai.tgt = by;
    if (f === me) { HUD.hurt = .8; Snd.hurt(); }
    else if (by === me) { Snd.hit(); HUD.hit = .12; foe = f; }
    if (f.hp > 0) return;
    if (by) by.kills++;
    FX.burst(world(f.p).setY(2), f.s ? COL.red : COL.ivory, 34, 12, .4); Snd.bang();
    const dir = by && by !== f ? f.p.clone().sub(by.p).setY(0).normalize() : V3();
    f.mesh.visible = true; FX.launch(f.mesh, dir.multiplyScalar(10).setY(11));
    const dead = f; F = F.filter(x => x !== f);
    const left = [0, 1].map(s => F.filter(x => x.s === s).length);
    if (opt.war && by) HUD.toast(`${SIDE[by.s]} ${NAME[by.t]} took out the ${SIDE[f.s].toLowerCase()} ${NAME[f.t]}`, 1.3);
    if (!left[0] || !left[1]) { over = 1.6; HUD.toast(left[opt.side] ? 'You win the fight!' : `The ${SIDE[1 - opt.side].toLowerCase()} side wins the fight`, 1.6); (left[opt.side] ? Snd.win : Snd.lose)(); }
    if (dead === me && left[opt.side]) {
      const ally = F.filter(x => x.s === opt.side).sort((a, b) => b.hp / b.max - a.hp / a.max)[0];
      possess(ally); HUD.toast(`You're down. Now you're the ${NAME[ally.t]}`, 1.8);
    }
  }
  function blast(p, by) {
    FX.blast(world(p), 5); Snd.boom(.8);
    for (const f of F.slice()) {
      const c = T.set(f.p.x, f.p.y + 1.6, f.p.z), d = c.distanceTo(p);
      if (d < 5.6) { const k = 1 - Math.max(0, d - 1.4) / 4.2; f.v.y += 7 * k; damage(f, by.g.dmg * k * (f === by ? .4 : 1) * (by === me ? 1 : opt.war ? warDmg(by) : { easy: .5, normal: .8, hard: 1 }[opt.level]), by); }
    }
  }
  function shoot(f) {
    const g = f.g;
    if (f.cool > 0 || f.load > 0) return;
    if (f.ammo <= 0) { reload(f); return; }
    f.ammo--; f.cool = g.rate;
    const mine = f === me, o = eye(f), far = mine ? 1 : clamp(1 - f.p.distanceTo(me.p) / 90, .12, .6); Snd.gun(f.t, far);
    const base = aimDir(f.yaw, f.pitch), right = V3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    const tip = f.mesh.gun.tip, muzzle = mine ? gunCam.position.clone().add(V3(0, .025, -tip * .62)).applyEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ')).add(o)
      : f.p.clone().addScaledVector(right, .98).add(V3(-Math.sin(f.yaw), 0, -Math.cos(f.yaw)).multiplyScalar(.5 + tip * HELD)).setY(f.p.y + EYE[f.t] * .66);
    if (mine) { kick = 1; flash.intensity = 60; f.pitch += { p: .008, n: .03, b: .035, r: .03, q: .003, k: .03 }[f.t]; }
    if (g.rocket) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd36a })); m.position.copy(muzzle); group.add(m);
      let t = Math.min(wall(o, base), 90); for (const x of F) if (x !== f) t = Math.min(t, hitF(x, o, base));
      rockets.push({ m, by: f, v: o.clone().addScaledVector(base, t).sub(muzzle).normalize().multiplyScalar(38), life: 4 }); return;
    }
    for (let i = 0; i < (g.pellets || 1); i++) {
      const sp = g.spread * (f.zoomed ? .3 : mine ? 1 : 2.4), d = base.clone().add(V3(rnd(-sp, sp), rnd(-sp, sp), rnd(-sp, sp))).normalize();
      let t = Math.min(wall(o, d), 160), hit = null;
      for (const x of F) if (x.s !== f.s) { const h = hitF(x, o, d); if (h < t) { t = h; hit = x; } }
      const end = o.clone().addScaledVector(d, t);
      FX.tracer(world(muzzle), world(end));
      if (hit) {
        const head = end.y - hit.p.y > TALL[hit.t] * .72; if (mine && head) HUD.head = .5;
        FX.burst(world(end), hit.s ? COL.red : COL.ivory, 4, 5, .2);
        damage(hit, g.dmg * (head ? 1.6 : 1) * (mine ? 1 : { easy: .45, normal: .7, hard: 1 }[opt.level] * (opt.war && !mine ? warDmg(f) : 1)), f);
      } else if (t < 150) FX.burst(world(end), 0xffe2a0, 3, 4, .14);
    }
  }
  function reload(f) { if (f.load <= 0 && f.ammo < f.g.mag) { f.load = f.g.load; if (f === me) Snd.click(); } }

  function move(f, mx, mz, jump, dt) {            // mx right, mz forward, both relative to where f looks
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw), sp = f.g.speed * (f.zoomed ? .5 : 1), k = 1 - Math.exp(-dt * (f.ground ? 12 : 4));
    f.v.x += ((mx * c - mz * s) * sp - f.v.x) * k; f.v.z += ((-mx * s - mz * c) * sp - f.v.z) * k;
    if (jump && f.ground) { f.v.y = f.g.jump || 10.5; f.ground = false; }
    f.v.y -= 26 * dt; f.p.addScaledVector(f.v, dt);
    let fl = 0; const R = .9;
    for (const b of boxes) {
      const dx = f.p.x - b.x, dz = f.p.z - b.z, ox = b.hx + R - Math.abs(dx), oz = b.hz + R - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (f.p.y >= b.h - .55) { fl = Math.max(fl, b.h); continue; }
      if (ox < oz) f.p.x += Math.sign(dx) * ox; else f.p.z += Math.sign(dz) * oz;
      f.stuck = .25;
    }
    f.p.x = clamp(f.p.x, -half + R, half - R); f.p.z = clamp(f.p.z, -half + R, half - R);
    if (f.p.y <= fl) { f.p.y = fl; if (f.v.y < 0) f.v.y = 0; f.ground = true; } else if (f.p.y > fl + .05) f.ground = false;
  }
  function sees(f, t) { O.copy(eye(f)); D.copy(eye(t)); D.y -= .5; D.sub(O); const l = D.length(); D.divideScalar(l); return wall(O, D) > l; }
  function brain(f, dt) {
    const a = f.ai, skill = { easy: 0, normal: 1, hard: 2 }[opt.level];
    a.look -= dt;
    if (!a.tgt || a.tgt.hp <= 0 || a.look <= 0) {
      a.look = rnd(.4, .8); let best = 1e9;
      for (const x of F) if (x.s !== f.s) { const d = f.p.distanceTo(x.p) + (sees(f, x) ? 0 : 40) + (a.tgt === x ? -6 : 0); if (d < best) { best = d; a.tgt = x; } }
      a.los = a.tgt && sees(f, a.tgt);
    }
    const t = a.tgt; if (!t) return;
    a.next -= dt;
    if (a.next <= 0) { a.next = rnd(.5, 1.5); a.strafe = Math.random() < .5 ? -1 : 1; const e = aimOf(f) * .6; a.ex = rnd(-e, e); a.ey = rnd(-e, e) * .7; a.hop = Math.random() < .25; }
    a.seen = a.los ? a.seen + dt : 0;
    const d = V3(t.p.x - f.p.x, 0, t.p.z - f.p.z), dist = d.length();
    const wy = Math.atan2(-d.x, -d.z) + a.ex, low = f.g.rocket ? .7 : TALL[t.t] * .55, wp = Math.atan2(t.p.y + low - f.p.y - EYE[f.t], dist) + a.ey;
    let dy = ((wy - f.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; const turn = [2.2, 3.6, 6][skill] * dt;
    f.yaw += clamp(dy, -turn, turn); f.pitch += clamp(wp - f.pitch, -turn, turn);
    let mz = a.los ? clamp((dist - Math.max(11, f.g.range)) / 4, -.8, 1) : 1, mx = a.strafe * (a.los ? .75 : .25), jump = a.hop && a.los; if (jump) a.hop = false;
    f.stuck = (f.stuck || 0) - dt;
    if (f.stuck > 0 && !a.los) { mx = a.strafe; mz = .25; if (Math.random() < dt * 2) jump = true; }
    move(f, mx, mz, jump, dt);
    if (a.los && a.seen > [.8, .45, .2][skill] * (elite(f) ? WAR_FOE.react : 1) && Math.abs(dy) < .12 && (f.t !== 'n' || dist < 20)) {
      const y0 = f.yaw, p0 = f.pitch, e = aimOf(f); f.yaw += rnd(-e, e); f.pitch += rnd(-e, e) * .7; shoot(f); f.yaw = y0; f.pitch = p0; if (f.g.rate < .3 && !f.g.auto) f.cool = Math.max(f.cool, .36); if (f.g.auto && Math.random() < .06) f.cool = rnd(.3, .7); }
    if (f.ammo <= 0) reload(f);
  }
  function update(dt) {
    if (!active) return;
    clock += dt;
    if (over > 0 && (over -= dt) <= 0) {
      const w = F.length ? F[0].s : 1 - opt.side, cb = opt.end, kills = me ? me.kills : 0, left = F.length; if (opt.war) { active = false; gunCam.visible = false; $('scope').hidden = true; Input.zoom = false; } else stop(); cb(w, { left, kills }); return;
    }
    const go = clock > 0;
    for (const f of F) {
      f.cool -= dt;
      if (f.load > 0 && (f.load -= dt) <= 0) f.ammo = f.g.mag;
    }
    if (me && me.hp > 0) {
      me.zoomed = Input.zoom || Input.key('ShiftLeft') || Input.key('ShiftRight');
      const z = !me.zoomed ? 1 : me.g.zoom ? .3 : .6;
      me.yaw -= Input.dx * z; me.pitch = clamp(me.pitch - Input.dy * z, -1.45, 1.45);
      const [mx, mz] = Input.axes();
      if (go) { move(me, mx, mz, Input.key('Space') || Input.jump, dt); if (Input.fire || Input.key('Enter')) { shoot(me); } if (Input.key('KeyR')) reload(me); }
    }
    if (go && !over) for (const f of F.slice().sort(() => Math.random() - .5)) if (f !== me && f.hp > 0) brain(f, dt);
    for (let i = rockets.length; i--;) {
      const r = rockets[i], sp = r.v.length(), d = D.copy(r.v).divideScalar(sp), step = sp * dt; r.life -= dt;
      let t = wall(r.m.position, d); for (const f of F) if (f !== r.by) t = Math.min(t, hitF(f, r.m.position, d));
      if (t <= step || r.life <= 0) { const p = r.m.position.clone().addScaledVector(d, Math.min(t, step)); group.remove(r.m); rockets.splice(i, 1); blast(p, r.by); }
      else { r.m.position.addScaledVector(r.v, dt); if (Math.random() < .6) FX.burst(world(r.m.position), 0xfff0d2, 1, 1.5, .3); }
    }
    for (const f of F) { f.mesh.position.copy(f.p); f.mesh.rotation.y = f.yaw; const v = Math.hypot(f.v.x, f.v.z); f.mesh.rotation.z = f.ground && !calm ? Math.sin(clock * 11 + f.p.x) * .012 * v : 0; f.mesh.visible = f !== me; }
    if (me) {
      const v = Math.hypot(me.v.x, me.v.z); bob += v * dt * .9; kick *= Math.exp(-dt * 11); flash.intensity *= Math.exp(-dt * 24);
      camera.position.copy(world(eye(me))); if (!calm) camera.position.y += Math.sin(bob) * .06 * (me.ground ? 1 : 0);
      if (me.hp <= 0) camera.position.y += (1.6 - over) * 4;
      camera.rotation.set(me.pitch, me.yaw, 0);
      const dip = me.load > 0 ? Math.sin(Math.min(1, me.load / me.g.load) * Math.PI) * .5 : 0;
      ads += ((me.zoomed && me.load <= 0 ? 1 : 0) - ads) * Math.min(1, dt * 14); // 1 = gun raised to the eye
      const sway = .012 * (1 - ads), g = gunCam.geometry; if (!g.boundingBox) g.computeBoundingBox();
      gunCam.position.set(.42 * (1 - ads) + Math.cos(bob * .5) * sway, -.34 + (.31 - g.boundingBox.max.y * .62) * ads - dip + Math.sin(bob) * sway, -.95 + kick * .16); gunCam.rotation.set(kick * .16 * (1 - ads * .7) - dip, .03 * (1 - ads), 0);
      const scoped = me.zoomed && !!me.g.zoom;
      gunCam.visible = !scoped && me.hp > 0; $('scope').hidden = !scoped;
      const fov = me.zoomed ? me.g.zoom || 50 : 78; if (Math.abs(camera.fov - fov) > .1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 16); camera.updateProjectionMatrix(); }
    }
  }
  return {
    start, stop, update, get active() { return active; }, get me() { return me; }, get fighters() { return F; }, get opt() { return opt; },
    get foe() { return opt && !opt.war ? F.find(f => f.s !== opt.side) : foe && foe.hp > 0 ? foe : null; }, damage, reload: () => me && reload(me)
  };
})();
