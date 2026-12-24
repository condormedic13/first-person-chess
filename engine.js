/* Chess rules and computer opponent. Works on any board W x W x L (L levels = 3D chess).
   Pieces are never mutated: {id, t:type, s:side, m:has moved}. Side 0 = White, 1 = Black. */
const Engine = (() => {
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 5 };
  const CP = { p: 100, n: 310, b: 330, r: 500, q: 900 };

  const all = [];
  for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (x || y || z) all.push([x, y, z]);
  const nz = d => d.filter(Boolean).length;
  const jumps = [];
  for (let z = -2; z < 3; z++) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++)
    if ([x, y, z].map(Math.abs).sort().join('') === '012') jumps.push([x, y, z]);
  const pick = (list, L) => L > 1 ? list : list.filter(d => !d[2]);
  const DIRS = {};
  for (const L of [1, 3]) DIRS[L] = {
    r: pick(all.filter(d => nz(d) === 1), L), b: pick(all.filter(d => nz(d) === 2), L),
    q: pick(all, L), k: pick(all, L), n: pick(jumps, L)
  };

  const sqOf = (st, x, y, z) => x < 0 || y < 0 || z < 0 || x >= st.W || y >= st.W || z >= st.L ? -1 : x + st.W * (y + st.W * z);
  const xyz = (st, q) => [q % st.W, Math.floor(q / st.W) % st.W, Math.floor(q / (st.W * st.W))];
  const name = (st, q) => { const [x, y, z] = xyz(st, q); return 'abcdefghij'[x] + (y + 1) + (st.L > 1 ? ' on level ' + (z + 1) : ''); };

  const BACK = { 6: 'rnqknr', 8: 'rnbqkbnr', 10: 'rnbbqkbbnr' };
  function backRank(W, army, order) {
    let a = order.slice();
    const fill = { queens: 'q', cavalry: 'n', towers: 'r', bishops: 'b', horde: 'p' }[army];
    if (fill) a = a.map(t => t === 'k' ? t : fill);
    if (army === 'random') a = a.map(t => t === 'k' ? t : 'pnbrqnbr'[Math.random() * 8 | 0]);
    return a;
  }
  function shuffle(a) { for (let i = a.length; i-- > 1;) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function create(R) {
    const W = R.size, L = R.board === '3d' ? 3 : 1;
    const st = { W, L, R, b: Array(W * W * L).fill(null), turn: 0, ep: null, kd: [0, 0], pts: [0, 0], quiet: 0 };
    let id = 1;
    const order = [...BACK[W]];
    if (R.shuffle) shuffle(order);
    for (const s of [0, 1]) {
      const army = s ? R.armyRed : R.armyIvory, z = s ? L - 1 : 0, rank = r => s ? W - 1 - r : r;
      backRank(W, army, order).forEach((t, x) => { st.b[sqOf(st, x, rank(0), z)] = { id: id++, t, s, m: 0 }; });
      const rows = army === 'horde' && W > 6 ? 2 : 1;
      for (let r = 1; r <= rows; r++) for (let x = 0; x < W; x++) st.b[sqOf(st, x, rank(r), z)] = { id: id++, t: 'p', s, m: 0 };
    }
    return st;
  }
  const clone = st => ({ ...st, b: st.b.slice(), kd: st.kd.slice(), pts: st.pts.slice() });

  /* Moves: {f:from, t:to, e:square of the en passant victim, c:[rookFrom, rookTo]} */
  function gen(st, side, capsOnly) {
    const { b, W, L, R } = st, D = DIRS[L], out = [];
    for (let f = 0; f < b.length; f++) {
      const p = b[f];
      if (!p || p.s !== side) continue;
      const [x, y, z] = xyz(st, f);
      let t = p.t;
      if (t === 'p' && !(R.rage && st.kd[side])) {
        const F = side ? -1 : 1;
        if (!capsOnly) {
          const q = sqOf(st, x, y + F, z);
          if (q >= 0 && !b[q]) {
            out.push({ f, t: q });
            const q2 = sqOf(st, x, y + 2 * F, z);
            if (!p.m && q2 >= 0 && !b[q2]) out.push({ f, t: q2, d: q });
          }
          const more = [];
          if (L > 1) more.push([0, 0, 1], [0, 0, -1]);
          if (R.wildPawns) more.push([0, -F, 0], [1, 0, 0], [-1, 0, 0]);
          for (const d of more) { const n = sqOf(st, x + d[0], y + d[1], z + d[2]); if (n >= 0 && !b[n]) out.push({ f, t: n }); }
        }
        const caps = [[1, F, 0], [-1, F, 0]];
        if (L > 1) caps.push([0, F, 1], [0, F, -1]);
        if (R.wildPawns) caps.push([1, -F, 0], [-1, -F, 0]);
        for (const d of caps) {
          const n = sqOf(st, x + d[0], y + d[1], z + d[2]);
          if (n < 0) continue;
          if (b[n]) { if (b[n].s !== side) out.push({ f, t: n }); }
          else if (st.ep && st.ep.q === n && b[st.ep.v] && b[st.ep.v].s !== side) out.push({ f, t: n, e: st.ep.v });
        }
        continue;
      }
      if (t === 'p') t = 'k';
      const slide = t === 'r' || t === 'b' || t === 'q' || (p.t === 'k' && R.superKing);
      for (const d of D[t]) {
        let X = x, Y = y, Z = z;
        do {
          X += d[0]; Y += d[1]; Z += d[2];
          const n = sqOf(st, X, Y, Z);
          if (n < 0) break;
          if (b[n]) { if (b[n].s !== side) out.push({ f, t: n }); break; }
          if (!capsOnly) out.push({ f, t: n });
        } while (slide);
      }
      if (p.t === 'k' && !p.m && !capsOnly && L === 1 && W === 8 && x === 4) {
        for (const [rx, step] of [[7, 1], [0, -1]]) {
          const rq = sqOf(st, rx, y, 0), r = b[rq];
          if (!r || r.t !== 'r' || r.s !== side || r.m) continue;
          let ok = true;
          for (let i = 4 + step; i !== rx; i += step) if (b[sqOf(st, i, y, 0)]) ok = false;
          if (ok) out.push({ f, t: f + 2 * step, c: [rq, f + step] });
        }
      }
    }
    return out;
  }

  /* Plays a move and returns what is needed to take it back. m.fail = the attacker lost the gunfight. */
  function make(st, m) {
    const { b, R } = st, log = [], u = { log, ep: st.ep, kd: st.kd, pts: st.pts, quiet: st.quiet };
    st.kd = st.kd.slice(); st.pts = st.pts.slice();
    const set = (q, v) => { log.push([q, b[q]]); b[q] = v; };
    const lose = (v, convert) => {
      st.pts[1 - v.s] += VAL[v.t];
      if (v.t === 'k') st.kd[v.s] = 1;
      else if (convert && R.turncoat) {
        const s = 1 - v.s, z = s ? st.L - 1 : 0;
        for (const r of v.t === 'p' ? [1, 0] : [0, 1]) for (let x = 0; x < st.W; x++) {
          const q = sqOf(st, x, s ? st.W - 1 - r : r, z);
          if (!b[q]) { set(q, { id: v.id, t: v.t, s, m: 1 }); return; }
        }
      }
    };
    const p = b[m.f], vq = m.e != null ? m.e : m.t, v = b[vq];
    st.quiet = v || p.t === 'p' ? 0 : st.quiet + 1;
    st.ep = null;
    if (m.fail) { set(m.f, null); lose(p, true); return u; }
    if (v) set(vq, null);
    set(m.f, null);
    const [, y] = xyz(st, m.t);
    const up = p.t === 'p' && y === (p.s ? 0 : st.W - 1);
    set(m.t, { id: p.id, t: up ? 'q' : p.t, s: p.s, m: 1 });
    if (m.c) { const r = b[m.c[0]]; set(m.c[0], null); set(m.c[1], { ...r, m: 1 }); }
    if (m.d != null && st.L === 1) st.ep = { q: m.d, v: m.t };
    if (v) {
      lose(v, true);
      if (R.boom) {
        const [x, y, z] = xyz(st, m.t);
        const me = b[m.t]; set(m.t, null); lose(me);
        for (const d of DIRS[st.L].k) {
          const n = sqOf(st, x + d[0], y + d[1], z + d[2]);
          if (n >= 0 && b[n] && b[n].t !== 'p') { const o = b[n]; set(n, null); lose(o); }
        }
      }
    }
    return u;
  }
  function undo(st, u) {
    for (let i = u.log.length; i--;) st.b[u.log[i][0]] = u.log[i][1];
    st.ep = u.ep; st.kd = u.kd; st.pts = u.pts; st.quiet = u.quiet;
  }

  function attacked(st, q, by) { return gen(st, by, true).some(m => m.t === q); }
  function inCheck(st, side) {
    const q = st.b.findIndex(p => p && p.t === 'k' && p.s === side);
    return q >= 0 && attacked(st, q, 1 - side);
  }
  function legal(st, side) {
    const ms = gen(st, side);
    if (st.R.win !== 'mate') return ms;
    return ms.filter(m => {
      if (m.c) {
        if (inCheck(st, side)) return false;
        const u = make(st, { f: m.f, t: m.c[1] }), bad = inCheck(st, side);
        undo(st, u);
        if (bad) return false;
      }
      const u = make(st, m), ok = !inCheck(st, side);
      undo(st, u);
      return ok;
    });
  }

  const count = (st, s) => st.b.reduce((n, p) => n + (p && p.s === s ? 1 : 0), 0);
  const material = (st, s) => st.b.reduce((n, p) => n + (p && p.s === s ? VAL[p.t] : 0), 0);
  /* null while the game goes on, otherwise {w: winner or -1, why} */
  function result(st, side) {
    const N = ['White', 'Black'], win = st.R.win, a = count(st, 0), c = count(st, 1);
    if (!a && !c) return { w: -1, why: 'Both armies are gone.' };
    if (!a || !c) return { w: a ? 0 : 1, why: `The ${N[a ? 1 : 0]} army is wiped out.` };
    if (win === 'mate' || win === 'king') {
      if (st.kd[0] && st.kd[1]) return { w: -1, why: 'Both kings went down together.' };
      if (st.kd[0] || st.kd[1]) return { w: st.kd[0] ? 1 : 0, why: `The ${N[st.kd[0] ? 0 : 1]} king is dead.` };
    }
    if (win === 'mate' && !legal(st, side).length)
      return inCheck(st, side) ? { w: 1 - side, why: 'Checkmate.' } : { w: -1, why: 'Stalemate: no legal move left.' };
    if (win === 'points' && Math.max(...st.pts) >= 20) {
      const w = st.pts[0] === st.pts[1] ? -1 : st.pts[0] > st.pts[1] ? 0 : 1;
      return { w, why: `${st.pts[0]} points to ${st.pts[1]}.` };
    }
    if (st.quiet >= 100) {
      if (win === 'mate') return { w: -1, why: 'Fifty moves each with no capture or pawn move.' };
      const d = material(st, 0) - material(st, 1);
      return { w: d ? (d > 0 ? 0 : 1) : -1, why: 'Fifty quiet moves each, so the stronger army wins.' };
    }
    return null;
  }

  function evaluate(st, side) {
    const { b, W, R } = st, K = R.win === 'mate' || R.win === 'king' ? 20000 : 400, c = (W - 1) / 2;
    let e = 0;
    for (let q = 0; q < b.length; q++) {
      const p = b[q];
      if (!p) continue;
      const x = q % W, y = Math.floor(q / W) % W, mid = W - Math.abs(x - c) - Math.abs(y - c);
      let v = p.t === 'k' ? K - (K > 999 ? mid * 4 : 0) : CP[p.t];
      if (p.t === 'p') v += (p.s ? W - 1 - y : y) * 7 + mid * 2;
      else if (p.t !== 'k') v += mid * (p.t === 'q' ? 2 : 7);
      e += p.s === side ? v : -v;
    }
    return e;
  }
  const gain = (st, m) => { const v = st.b[m.e != null ? m.e : m.t]; return v ? VAL[v.t] * 10 - VAL[st.b[m.f].t] + 100 : 0; };
  const sorted = (st, ms) => ms.map(m => [gain(st, m), m]).sort((a, b) => b[0] - a[0]).map(a => a[1]);
  function search(st, side, depth, a, b, q) {
    const vital = st.R.win === 'mate' || st.R.win === 'king';
    if (vital && st.kd[side]) return -30000 - depth;
    if (vital && st.kd[1 - side]) return 30000 + depth;
    if (depth <= 0) {
      const s = evaluate(st, side);
      if (q <= 0 || s >= b) return s;
      if (s > a) a = s;
    }
    const ms = sorted(st, gen(st, side, depth <= 0));
    if (!ms.length) return evaluate(st, side);
    let best = depth <= 0 ? a : -1e9;
    for (const m of ms) {
      const u = make(st, m), v = -search(st, 1 - side, depth - 1, -b, -a, depth <= 0 ? q - 1 : q);
      undo(st, u);
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= b) break;
    }
    return best;
  }
  /* Thinks in small slices so the picture keeps moving. */
  async function think(live, side, level, allowed) {
    const st = clone(live), ms = sorted(st, allowed);
    if (!ms.length) return null;
    const depth = { easy: 1, normal: 2, hard: 3 }[level], noise = { easy: 130, normal: 22, hard: 5 }[level];
    let best = null, bv = -1e9, slice = performance.now(), end = slice + 2500;
    for (const m of ms) {
      const u = make(st, m);
      const late = performance.now() > end;
      const v = -search(st, 1 - side, late ? 1 : depth - 1, -1e9, 1e9 > -bv + 300 ? -bv + 300 : 1e9, level === 'easy' ? 0 : 3) + Math.random() * noise;
      undo(st, u);
      if (v > bv) { bv = v; best = m; }
      if (performance.now() - slice > 10) { await new Promise(r => setTimeout(r, 0)); slice = performance.now(); }
    }
    return best;
  }
  const key = (st, side) => side + '|' + (st.ep ? st.ep.q : '') + st.b.map(p => p ? (p.s ? p.t : p.t.toUpperCase()) + ('kr'.includes(p.t) ? p.m : '') : '.').join('');
  return { VAL, create, clone, gen, make, undo, legal, inCheck, result, think, xyz, sqOf, name, count, key, backRank, BACK };
})();
if (typeof module !== 'undefined') module.exports = Engine;
