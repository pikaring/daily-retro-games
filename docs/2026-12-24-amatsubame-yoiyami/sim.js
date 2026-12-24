// アマツバメ：ルールだけの部分。x は右、y は上、z は奥。自機は z=0 の面を動く。
(function (root) {
  const DT = 1 / 60, SPEED = 46, HOVER = 45, AREA = 40;
  const FAR = 340;                                     // 地形と敵が現れる距離
  const RL = 3, RA = 0.6, CAD = 1.1, DMG = 18;
  const XM = 14, Y0 = 1.6, Y1 = 14.5, MAXLOCK = 6;
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // 照準線：自機が端に寄るほど外を向く
  const aim = (p, z) => ({ x: p.x * (1 + z * 0.0125), y: p.y + (p.y - 7) * 0.011 * z });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(seed) {
    return {
      r: rng(seed), t: 0, loop: 0, at: 0, area: 0, phase: 'fly', over: false, score: 0, hp: 100, dist: 0,
      p: { x: 0, y: 7, vx: 0, vy: 0, safe: 0, roll: 0, cool: 0, dir: 1, heat: 0, lockWait: 0 },
      foes: [], waves: [], shots: [], missiles: [], bullets: [], boxes: [], gates: [], rings: [],
      locks: [], id: 1, nextWave: 1.5, nextBox: 1.5, nVolley: 0, volleys: {}, kills: 0, bestVolley: 0, boss: null, events: []
    };
  }
  const rank = s => s.loop * RL + s.area * RA;

  function addWave(s) {
    const r = s.r, form = ['vee', 'ring', 'line', 'grid'][Math.floor(r() * 4)], n = form === 'grid' ? 6 : 4 + Math.floor(r() * 3);
    const w = { id: s.id++, n, left: n, killed: 0, form, t: 0, a: 5 + r() * 7, w: 0.5 + r() * 0.5, ph: r() * 6.28, cy: 8.5 + r() * 2.5, side: r() < 0.5 ? -1 : 1, stay: 8.5 };
    s.waves.push(w);
    for (let i = 0; i < n; i++) s.foes.push({ id: s.id++, kind: 'dart', hp: 2, r: 2.5, x: 0, y: 0, z: FAR, wave: w, i, fire: 0.3 + r() * 1.6, hit: 0 });
  }
  function foePos(e) {
    const w = e.wave, n = w.n, k = e.i - (n - 1) / 2, t = w.t;
    let ox, oy;
    if (w.form === 'vee') { ox = k * 5.6; oy = -Math.abs(k) * 1.8 + 2; }
    else if (w.form === 'ring') { const a = e.i / n * 6.283 + t * 0.9; ox = Math.cos(a) * 7.5; oy = Math.sin(a) * 5; }
    else if (w.form === 'line') { ox = k * 5.4; oy = Math.sin(t * 1.6 + e.i * 0.9) * 3; }
    else { ox = (e.i % 3 - 1) * 6.4; oy = (e.i < 3 ? 2.4 : -2.4); }
    const inn = clamp(t / 2.4, 0, 1), k2 = 1 - (1 - inn) ** 2, out = Math.max(0, t - w.stay);
    e.x = ox + Math.sin(t * w.w + w.ph) * w.a * k2 + w.side * (1 - k2) * 40 - w.side * out * out * 9;
    e.y = Math.max(2, w.cy + oy + Math.sin(t * 0.8 + w.ph) * 1.5) + out * out * 7;
    e.z = FAR + (HOVER + (e.i % 2) * 3 - FAR) * k2 + out * 22;
  }
  function box(s, x, y, w, h, d, z, c, extra) { s.boxes.push({ x, y, z, w, h, d, c, ...extra }); }
  function addScenery(s) {
    const r = s.r, z = FAR, q = r();
    if (q < 0.3) {                                   // くぐれる門
      const x = (r() - 0.5) * 9, h = 12.5 + r() * 1.5;
      box(s, x - 10, h / 2, 2.4, h, 3, z, 1); box(s, x + 10, h / 2, 2.4, h, 3, z, 1); box(s, x, h + 1.2, 22.4, 2.4, 3, z, 2);
      s.gates.push({ x, h, z });
    } else if (s.area === 2 && q < 0.65) {           // 上下に動く梁
      box(s, 0, 7, 40, 1.8, 2, z, 2, { move: 4.6, ph: r() * 6.28 });
    } else {
      const n = 2 + (r() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = -16 + (i + r() * 0.8) * 32 / n, h = s.area === 1 ? 7 + r() * 13 : 4 + r() * 9;
        box(s, x, h / 2, 3.5 + r() * 2.5, h, 4 + r() * 3, z + r() * 14, i % 2);
      }
    }
  }
  function addBoss(s) {
    const core = { id: s.id++, kind: 'core', hp: 46 + s.loop * 14, r: 4, x: 0, y: 10, z: FAR, fire: 4, hit: 0 };
    core.max = core.hp;
    s.boss = { core, t: 0, podsMax: 4 };
    s.foes.push(core);
    for (let i = 0; i < 4; i++) s.foes.push({ id: s.id++, kind: 'pod', hp: 7 + s.loop * 2, r: 2.8, x: 0, y: 0, z: FAR, i, fire: 3 + i * 0.6, hit: 0 });
    s.events.push({ type: 'boss' });
  }

  function hurt(s, n, why) {
    const p = s.p;
    if (p.safe > 0 || s.phase !== 'fly') return;
    s.hp -= n; p.safe = 1.1;
    s.events.push({ type: 'hurt', why });
    if (s.hp <= 0) { s.hp = 0; s.over = true; s.events.push({ type: 'over', x: p.x, y: p.y }); }
  }
  function damage(s, e, n, volley) {
    if (e.dead) return;
    if (e.kind === 'core' && s.foes.some(f => f.kind === 'pod')) { s.events.push({ type: 'ping', x: e.x, y: e.y, z: e.z }); return; }
    e.hp -= n; e.hit = 0.1;
    if (e.hp > 0) { s.events.push({ type: 'hit', x: e.x, y: e.y, z: e.z }); return; }
    e.dead = true; s.kills++;
    let gain = e.kind === 'dart' ? 100 : 500;
    if (volley) { const v = s.volleys[volley]; v.k++; gain *= v.k; s.bestVolley = Math.max(s.bestVolley, v.k); }
    if (e.kind === 'core') {
      gain = 5000 + s.hp * 20; s.phase = 'clear'; s.bullets = [];
      s.events.push({ type: 'clear' });
    }
    s.score += gain;
    s.events.push({ type: 'kill', x: e.x, y: e.y, z: e.z, gain, kind: e.kind, k: volley ? s.volleys[volley].k : 0 });
    if (e.wave) {
      e.wave.killed++;
      if (e.wave.killed === e.wave.n) s.rings.push({ x: clamp(e.x * 0.6, -XM, XM), y: clamp(e.y, 3, 13), z: e.z });
    }
  }
  function shootAt(s, e, spread) {
    const T = Math.max(0.42, e.z / (50 + rank(s) * 7));
    const lead = s.r() < 0.5 ? 0 : T * 0.7;             // 半分は動く先を狙う
    const tx = clamp(s.p.x + s.p.vx * lead, -XM, XM) + (s.r() - 0.5) * spread, ty = clamp(s.p.y + s.p.vy * lead, Y0, Y1) + (s.r() - 0.5) * spread;
    const fan = s.loop === 0 ? [0] : s.loop === 1 ? [0, 5] : s.loop === 2 ? [-5, 0, 5] : [-9, -4.5, 0, 4.5, 9], a = s.r() * 3.14;   // 2周目から同時に撃つ弾が増える
    for (const f of fan) s.bullets.push({ x: e.x, y: e.y, z: e.z, vx: (tx + Math.cos(a) * f - e.x) / T, vy: (ty + Math.sin(a) * f - e.y) / T, vz: -e.z / T });
    s.events.push({ type: 'enemyShot' });
  }

  function step(s, inp) {
    s.events.length = 0;
    if (s.over) return s;
    const p = s.p, r = s.r, dz = SPEED * DT;
    s.t += DT; s.dist += dz;
    // 自機
    const ax = clamp(inp.mx || 0, -1, 1) * 24, ay = clamp(inp.my || 0, -1, 1) * 19;
    p.vx += (ax - p.vx) * 9 * DT; p.vy += (ay - p.vy) * 9 * DT;
    p.x = clamp(p.x + p.vx * DT, -XM, XM); p.y = clamp(p.y + p.vy * DT, Y0, Y1);
    p.safe = Math.max(0, p.safe - DT); p.cool = Math.max(0, p.cool - DT); p.roll = Math.max(0, p.roll - DT);
    if (inp.roll && p.cool <= 0) { p.roll = 0.55; p.cool = 1.6; p.dir = p.vx < 0 ? -1 : 1; s.events.push({ type: 'roll' }); }

    if (s.phase === 'clear') {
      s.at += DT;
    } else {
      s.at += DT;
      if (s.area < 3 && s.at > AREA) {
        s.at = 0; s.area++;
        s.nextWave = 2.5; s.nextBox = 0.3;
        s.events.push({ type: 'area' });
      }
      if (s.area < 3) {
        if ((s.nextWave -= DT) <= 0 && s.at < AREA - 9) { addWave(s); s.nextWave = Math.max(2.8, 5.6 - rank(s) * 0.6); }
        if ((s.nextBox -= DT) <= 0 && s.at < AREA - 7) { addScenery(s); s.nextBox = Math.max(1.5, 2.6 - rank(s) * 0.3); }
      } else if (!s.boss && s.at > 2.5) addBoss(s);
    }

    // 射撃：押していない間は連射、押している間は狙いを付ける
    s.locks = s.locks.filter(l => !l.dead && l.z > 4);
    if (inp.lock && s.phase === 'fly') {
      p.held = true; p.lockWait -= DT;
      if (p.lockWait <= 0 && s.locks.length < MAXLOCK) {
        let best = null, bd = 1e9;
        for (const e of s.foes) {
          if (e.z < 8 || e.z > 95) continue;
          const have = s.locks.filter(l => l === e).length, max = e.kind === 'core' ? (s.foes.some(f => f.kind === 'pod') ? 0 : 6) : e.kind === 'pod' ? 3 : 1;
          if (have >= max) continue;
          const a = aim(p, e.z), d = Math.hypot(a.x - e.x, a.y - e.y);
          if (d < e.r + 2 && d + have < bd) { bd = d + have; best = e; }
        }
        if (best) { s.locks.push(best); p.lockWait = 0.09; s.events.push({ type: 'lock', n: s.locks.length }); }
      }
    } else {
      if (p.held) {
        p.held = false; p.heat = 0.25;
        if (s.locks.length) {
          const v = ++s.nVolley; s.volleys[v] = { k: 0 };
          s.locks.forEach((e, i) => s.missiles.push({ x: p.x, y: p.y, z: 1, px: p.x, py: p.y, e, t: -i * 0.05, T: 0.55, v, a: i / s.locks.length * 6.28 }));
          s.events.push({ type: 'launch', n: s.locks.length }); s.locks = [];
        }
      }
      p.heat -= DT;
      if (p.heat <= 0 && s.phase === 'fly') { p.heat = 0.13; s.shots.push({ x: p.x, y: p.y, z: 2, sx: p.x, sy: p.y }); s.events.push({ type: 'shot' }); }
    }
    const inBox = (x, y, z0, z1) => s.boxes.find(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2 && z1 > b.z - b.d / 2 && z0 < b.z + b.d / 2);
    for (const q of s.shots) {
      const z0 = q.z; q.z += 170 * DT;
      const a = aim({ x: q.sx, y: q.sy }, q.z); q.x = a.x; q.y = a.y;
      const e = s.foes.find(f => !f.dead && f.z > z0 - 1.5 && f.z < q.z + 1.5 && Math.hypot(f.x - q.x, f.y - q.y) < f.r);
      if (e) { damage(s, e, 1); q.dead = true; } else if (q.z > 130 || inBox(q.x, q.y, z0, q.z)) q.dead = true;
    }
    for (const m of s.missiles) {
      m.t += DT;
      if (m.t < 0) { m.px = p.x; m.py = p.y; m.x = p.x; m.y = p.y; continue; }
      const u = Math.min(1, m.t / m.T), e = m.e, bow = Math.sin(u * 3.14) * 7;
      m.x = m.px + (e.x - m.px) * u + Math.cos(m.a) * bow; m.y = m.py + (e.y - m.py) * u + Math.sin(m.a) * bow; m.z = 1 + (e.z - 1) * u * u;
      if (u >= 1) { m.dead = true; damage(s, e, 3, m.v); }
    }

    // 敵
    for (const w of s.waves) w.t += DT;
    if (s.boss) s.boss.t += DT;
    for (const e of s.foes) {
      e.hit = Math.max(0, e.hit - DT);
      if (e.dead) continue;
      if (e.wave) {
        foePos(e);
        if (e.wave.t > e.wave.stay + 3) e.gone = true;
        if (e.wave.t > 2 && e.wave.t < e.wave.stay && (e.fire -= DT) <= 0) { shootAt(s, e, 1.5); e.fire = Math.max(0.9, CAD - rank(s) * 0.25) + r() * 1.4; }
      } else {
        const t = s.boss.t, k = clamp(t / 4, 0, 1), bx = Math.sin(t * 0.45) * 10, by = 9.5 + Math.sin(t * 0.7) * 2, bz = FAR + (52 - FAR) * (1 - (1 - k) ** 2);
        if (e.kind === 'core') {
          e.x = bx; e.y = by; e.z = bz;
          const open = !s.foes.some(f => f.kind === 'pod' && !f.dead);
          if ((e.fire -= DT) <= 0 && t > 4.5) {
            if (open) {
              const weak = e.hp < e.max / 2, n = weak ? 6 : 4, a0 = r() * 6.28;
              shootAt(s, e, 0.5);
              for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, T = 1.15; s.bullets.push({ x: bx, y: by, z: bz, vx: (p.x + Math.cos(a) * 5 - bx) / T, vy: (p.y + Math.sin(a) * 5 - by) / T, vz: -bz / T }); }
              e.fire = Math.max(0.5, (weak ? 1.25 : 1.7) - s.loop * 0.2 - Math.max(0, t - 40) * 0.02);   // 長引くほど激しくなる
            } else e.fire = 1.5;
          }
        } else {
          const a = e.i * 1.571 + t * 0.7; e.x = bx + Math.cos(a) * 11; e.y = Math.max(2.5, by + Math.sin(a) * 6.5); e.z = bz - 2;
          if ((e.fire -= DT) <= 0 && t > 4) { shootAt(s, e, 2); e.fire = Math.max(0.9, CAD - 0.3 - s.loop * 0.3) + r(); }
        }
      }
    }
    // 敵弾
    for (const b of s.bullets) {
      b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
      if (b.back) {
        if (b.e.dead || b.z > 120) b.dead = true;
        else { const T = Math.max(0.05, b.life -= DT); b.vx = (b.e.x - b.x) / T; b.vy = (b.e.y - b.y) / T; b.vz = (b.e.z - b.z) / T; if (T <= 0.05) { damage(s, b.e, 2); b.dead = true; } }
        continue;
      }
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (p.roll > 0 && b.z < 5 && b.z > -2 && d < 4.5) {           // 回転で弾き返す
        const e = s.foes.filter(f => !f.dead && f.z > 5).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
        s.score += 50; s.events.push({ type: 'deflect', x: b.x, y: b.y, z: b.z });
        if (e) { b.back = true; b.e = e; b.life = 0.45; } else b.dead = true;
      } else if (b.z < 0.8 && b.z > -1.2 && d < 1.7) { if (p.safe <= 0) { b.dead = true; hurt(s, DMG + s.loop * 6, 'shot'); } }
      else if (b.z < -8) b.dead = true;
    }
    // 地形
    for (const b of s.boxes) {
      b.z -= dz;
      if (b.move) b.y = 7.2 + Math.sin(s.t * 1.1 + b.ph) * b.move;
      if (Math.abs(b.z) < b.d / 2 + 1 && Math.abs(p.x - b.x) < b.w / 2 + 1.1 && Math.abs(p.y - b.y) < b.h / 2 + 0.6) hurt(s, 18, 'wall');
    }
    for (const g of s.gates) { const z0 = g.z; g.z -= dz; if (z0 > 0 && g.z <= 0 && Math.abs(p.x - g.x) < 8.8 && p.y < g.h) { s.score += 300; s.events.push({ type: 'gate' }); } }
    for (const q of s.rings) { q.z -= dz * 0.8; if (Math.abs(q.z) < 1.5 && Math.hypot(q.x - p.x, q.y - p.y) < 3.6) { q.dead = true; s.hp = Math.min(100, s.hp + 10); s.score += 200; s.events.push({ type: 'ring' }); } }

    const live = o => !o.dead && !o.gone;
    s.foes = s.foes.filter(live); s.shots = s.shots.filter(live); s.missiles = s.missiles.filter(m => live(m) && !m.e.dead && !m.e.gone); s.bullets = s.bullets.filter(live);
    s.boxes = s.boxes.filter(b => b.z > -16); s.gates = s.gates.filter(g => g.z > -2); s.rings = s.rings.filter(q => !q.dead && q.z > -12);
    s.waves = s.waves.filter(w => w.t < w.stay + 3.1);
    return s;
  }
  function next(s) { s.loop++; s.area = 0; s.at = 0; s.phase = 'fly'; s.boss = null; s.foes = []; s.nextWave = 2.5; s.nextBox = 1; s.hp = Math.min(100, s.hp + 30); }

  const api = { create, step, next, aim, DT, SPEED, HOVER, AREA, MAXLOCK, XM, Y0, Y1 };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
