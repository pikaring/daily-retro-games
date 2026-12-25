// 大筒くずし：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const C = root.CANNON || require('./cannon.js');
  const DT = 1 / 60, SUB = 2, TY = 1.6, U = 0.5, MUZ = [0, 1.9, 6.3], SPEED = 21, G = 9.82;
  const MASS = { w: 1, s: 3.2, b: 0.8, D: 9 }, POINT = { w: 100, s: 150, b: 120, D: 2000 };

  // 積み方の道具。x は台の中心からの列、y は段。
  const blk = (t, x, y, z = 0, sx = U, sy = U, sz = U) => ({ t, x, y, z, sx, sy, sz });
  function wall(out, t, cols, rows, x0, lv0 = 0, z = 0) { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(blk(typeof t === 'function' ? t(c, r) : t, x0 + c * U, lv0 + r * U + U / 2, z)); }
  function beam(out, t, x, lv, w, z = 0, h = U / 2) { out.push(blk(t, x, lv + h / 2, z, w, h, U)); }

  const STAGES = [
    (() => {                                       // 浜の朝：木の門
      const b = [];
      wall(b, 'w', 1, 3, -0.75); wall(b, 'w', 1, 3, 0.75); beam(b, 'w', 0, 1.5, 2.0);
      wall(b, 'w', 4, 2, -0.75, 1.75); beam(b, 'w', 0, 2.75, 2.0);
      return { name: '浜の朝', en: 'MORNING SHORE', balls: 9, tables: [{ x: 0, y: TY, z: 0, hx: 1.35, hz: 0.55 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 竹林の昼：石の土台と二つの塔
      const b = [];
      wall(b, 's', 5, 1, -1.0); wall(b, 'w', 2, 4, -1.0, 0.5); wall(b, 'w', 2, 4, 0.5, 0.5); beam(b, 'w', 0, 2.5, 2.5);
      wall(b, (c, r) => c === 1 ? 's' : 'w', 3, 2, -0.5, 2.75); beam(b, 'w', 0, 1.0, 1.0, 0, U);
      return { name: '竹林の昼', en: 'BAMBOO NOON', balls: 10, tables: [{ x: 0, y: TY, z: 0, hx: 1.6, hz: 0.6 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 城下の夕：二つの台と火薬樽
      const b = [];
      const L = -1.55, R = 1.55;
      wall(b, (c, r) => r === 0 && c === 1 ? 'b' : 'w', 3, 3, L - 0.5); beam(b, 'w', L, 1.5, 1.5); wall(b, 'w', 2, 2, L - 0.25, 1.75);
      wall(b, 's', 3, 1, R - 0.5); wall(b, (c, r) => c === 1 && r === 1 ? 'b' : 'w', 3, 3, R - 0.5, 0.5); beam(b, 's', R, 2.0, 1.5); wall(b, 'w', 1, 2, R, 2.25);
      for (const q of b) if (q.x > 0) q.dy = 0.7;
      return { name: '城下の夕', en: 'CASTLE TOWN DUSK', balls: 14, tables: [{ x: L, y: TY, z: 0, hx: 1.05, hz: 0.55 }, { x: R, y: TY + 0.7, z: 0, hx: 1.05, hz: 0.55 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 天守の夜：動く盾と大だるま
      const b = [];
      wall(b, 's', 5, 1, -1.0); wall(b, (c, r) => c === 2 && r === 0 ? 'b' : 'w', 5, 2, -1.0, 0.5); beam(b, 'w', 0, 1.5, 2.5);
      wall(b, (c, r) => c === 0 || c === 2 ? 's' : 'w', 3, 2, -0.5, 1.75); beam(b, 'w', 0, 2.75, 1.5);
      b.push(blk('D', 0, 3.0 + 0.45, 0, 0.9, 0.9, 0.9));
      return { name: '天守の夜', en: 'KEEP AT NIGHT', balls: 24, tables: [{ x: 0, y: TY, z: 0, hx: 1.7, hz: 0.65 }], blocks: b,
        shields: [{ y: TY + 0.9, z: 2.6, amp: 1.9, per: 5.2, ph: 0, hx: 0.45, hy: 0.5 }, { y: TY + 2.4, z: 2.6, amp: 1.6, per: 3.9, ph: 1.7, hx: 0.42, hy: 0.45 }] };
    })()
  ];

  function create(stage) {
    const S = STAGES[stage], world = new C.World({ gravity: new C.Vec3(0, -G, 0) });
    world.solver.iterations = 14; world.allowSleep = true; world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.05;
    const s = { stage, world, t: 0, cd: 0, phase: 'play', endT: 0, ballsLeft: S.balls, shots: 0, last: 0, score: 0, off: 0, total: S.blocks.length, blocks: [], balls: [], shields: [], ev: [], boom: [] };
    const ground = new C.Body({ mass: 0, shape: new C.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
    for (const t of S.tables) { const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(t.hx, 0.12, t.hz)), position: new C.Vec3(t.x, t.y - 0.12, t.z) }); world.addBody(b); }
    S.blocks.forEach((q, i) => {
      const b = new C.Body({ mass: MASS[q.t] * (q.sx * q.sy * q.sz) / (U * U * U), shape: new C.Box(new C.Vec3(q.sx / 2, q.sy / 2, q.sz / 2)), position: new C.Vec3(q.x, TY + (q.dy || 0) + q.y, q.z), linearDamping: 0.02, angularDamping: 0.06 });
      b.allowSleep = true; b.sleepSpeedLimit = 0.18; b.sleepTimeLimit = 0.5; world.addBody(b); b.sleep();
      const e = { b, t: q.t, sx: q.sx, sy: q.sy, sz: q.sz, off: false, gone: false, ty: TY + (q.dy || 0), id: i }; s.blocks.push(e);
      b.addEventListener('collide', ev => {
        const v = Math.abs(ev.contact.getImpactVelocityAlongNormal()), ball = ev.body.isBall;
        if (q.t === 'b' && !e.gone && (ball ? v > 3 : v > 7) && !s.boom.includes(e)) s.boom.push(e);
        if (v > 2.2) s.ev.push(['hit', q.t, Math.min(1, v / 14), b.position.x, b.position.y, b.position.z, ball ? 1 : 0]);
      });
    });
    for (const h of S.shields) { const b = new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Box(new C.Vec3(h.hx, h.hy, 0.08)), position: new C.Vec3(0, h.y, h.z) }); world.addBody(b); s.shields.push({ b, ...h }); b.addEventListener('collide', ev => { if (ev.body.isBall) s.ev.push(['clang', b.position.x, b.position.y, b.position.z]); }); }
    moveShields(s);
    return s;
  }
  function moveShields(s) { for (const h of s.shields) { const w = 2 * Math.PI / h.per, a = s.t * DT * w + h.ph; h.b.position.x = Math.sin(a) * h.amp; h.b.velocity.set(Math.cos(a) * h.amp * w, 0, 0); } }

  // inp：{ x, y, fire }。x, y は、台の正面（z = 0 の面）で狙う点。
  function step(s, inp) {
    s.ev.length = 0;
    if (s.phase !== 'play') { s.endT += DT; }
    if (s.cd > 0) s.cd -= DT;
    if (s.phase === 'play' && inp && inp.fire && s.cd <= 0 && s.ballsLeft > 0) {
      const dx = inp.x - MUZ[0], dy = inp.y - MUZ[1], dz = 0.3 - MUZ[2], d = Math.hypot(dx, dy, dz), tt = d / SPEED;
      const b = new C.Body({ mass: 4.5, shape: new C.Sphere(0.2), position: new C.Vec3(MUZ[0], MUZ[1], MUZ[2]), linearDamping: 0.01, angularDamping: 0.3 });
      b.velocity.set(dx / tt, dy / tt + 0.5 * G * tt, dz / tt); b.isBall = true; b.allowSleep = false; s.world.addBody(b);
      s.balls.push({ b, life: 0 }); s.ballsLeft--; s.shots++; s.cd = 0.34; s.last = s.t; s.ev.push(['fire', inp.x, inp.y]);
    }
    moveShields(s);
    for (let k = 0; k < SUB; k++) s.world.step(DT / SUB);
    for (const e of s.boom) if (!e.gone) {                           // 火薬樽がはじける
      const p = e.b.position; e.gone = true; s.world.removeBody(e.b); s.ev.push(['boom', p.x, p.y, p.z]);
      if (!e.off) { e.off = true; s.off++; s.score += POINT.b; }
      for (const o of s.blocks) if (!o.gone) {
        const q = o.b.position, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz) || 0.01;
        if (d < 1.7) { const j = (1 - d / 1.7) * 9 * Math.min(2.5, o.b.mass); o.b.wakeUp(); o.b.applyImpulse(new C.Vec3(dx / d * j, (dy / d + 0.5) * j, (dz / d - 0.35) * j)); }
      }
    }
    s.boom.length = 0;
    for (const e of s.blocks) if (!e.off && !e.gone && e.b.position.y < e.ty - 0.3) { e.off = true; s.off++; s.score += POINT[e.t]; s.ev.push(['off', e.t, e.b.position.x, e.b.position.y, e.b.position.z]); }
    for (const q of s.balls) { q.life += DT; if (q.life > 4.5 || q.b.position.y < -2 || q.b.position.z < -14 || (q.life > 1 && q.b.velocity.lengthSquared() < 0.05)) { s.world.removeBody(q.b); q.dead = true; } }
    s.balls = s.balls.filter(q => !q.dead);
    if (s.phase === 'play') {
      if (s.off === s.total) { s.phase = 'clear'; s.bonus = s.ballsLeft * 300; s.score += s.bonus; s.ev.push(['clear']); }
      else if (s.ballsLeft === 0 && s.balls.length === 0 && (s.t - s.last > 420 || s.blocks.every(e => e.off || e.gone || e.b.sleepState === 2))) { s.phase = 'fail'; s.ev.push(['fail']); }
    }
    s.t++;
  }
  // 状態を数にまとめる（同じ入力で同じ結果になることの確認用）。
  function digest(s) { let h = s.score * 31 + s.off; for (const e of s.blocks) { const p = e.gone ? { x: 9, y: 9, z: 9 } : e.b.position; h = (h * 1.000003 + p.x * 7.1 + p.y * 3.3 + p.z * 1.7) % 1e9; } return Math.round(h * 1e6); }

  const Sim = { DT, TY, U, MUZ, SPEED, G, STAGES, create, step, digest };
  if (typeof module !== 'undefined') module.exports = Sim; root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
