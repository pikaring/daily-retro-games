// 大筒くずし：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const C = root.CANNON || require('./cannon.js');
  const DT = 1 / 60, SUB = 2, TY = 1.6, U = 0.5, MUZ = [0, 1.9, 6.3], SPEED = 21, G = 9.82;
  // 重さ（一辺 U の立方体あたり）と点。重い順に、鉄 i、水瓶 k、石垣 s、木 w。
  const MASS = { w: 1, s: 4, i: 9, k: 6, b: 0.8, D: 2.2 }, POINT = { w: 100, s: 150, i: 250, k: 300, b: 120, D: 2000 };

  // 守りの8割を台から落とし、だるまもすべて落とせば、その面は突破。残りを片づけなくてよい。
  const PASS = 0.8;
  const BLAST = 1.6, BLASTJ = 7, FUSE = 0.6;         // 爆発の届く範囲と強さ。誘爆は、隣り合う火薬箱だけ

  // 積み方の道具。x は台の中心からの横の位置、lv は台の上面からの高さ、z は奥行き。
  // 1個のブロックは、箱をいくつか組み合わせた形。重心を求めて、そこを中心にする。
  function piece(out, t, boxes) {
    let m = 0, c = [0, 0, 0];
    for (const [p, d] of boxes) { const v = d[0] * d[1] * d[2]; m += v; for (let k = 0; k < 3; k++) c[k] += p[k] * v; }
    c = c.map(v => v / m);
    out.push({ t, x: c[0], y: c[1], z: c[2], vol: m / (U * U * U), parts: boxes.map(([p, d]) => ({ o: [p[0] - c[0], p[1] - c[1], p[2] - c[2]], h: [d[0] / 2, d[1] / 2, d[2] / 2] })) });
  }
  const box = (out, t, x, lv, z = 0, sx = U, sy = U, sz = U) => piece(out, t, [[[x, lv + sy / 2, z], [sx, sy, sz]]]);
  function wall(out, t, cols, rows, x0, lv0 = 0, z = 0) { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) box(out, typeof t === 'function' ? t(c, r) : t, x0 + c * U, lv0 + r * U, z); }
  const beam = (out, t, x, lv, w, z = 0, h = U / 2, d = U) => box(out, t, x, lv, z, w, h, d);          // 横に長い板
  const pillar = (out, t, x, lv, h, z = 0) => box(out, t, x, lv, z, U, h, U);                          // 縦に長い柱
  const thick = (out, t, x, lv, z = 0) => box(out, t, x, lv, z, 2 * U, 2 * U, 2 * U);                  // 太い塊
  const daru = (out, x, lv, z = 0) => box(out, 'D', x, lv, z, 0.9, 0.9, 0.9);                          // だるま
  const ell = (out, t, x, lv, dir, z = 0) => piece(out, t, [[[x, lv + U / 2, z], [2 * U, U, U]], [[x + dir * U / 2, lv + U * 1.5, z], [U, U, U]]]);   // L字。dir の側が立つ

  // 積み方の一覧。下の STAGES で、城攻めの順（砦から本丸まで）に並べて名前を付ける。
  const RAW = [
    (() => {                                       // 浜の朝：水瓶を足にした木の門。横一列
      const b = [];
      box(b, 'k', -0.75, 0); box(b, 'k', 0.75, 0); pillar(b, 'w', -0.75, 0.5, 1.0); pillar(b, 'w', 0.75, 0.5, 1.0); thick(b, 'w', 0, 0);
      beam(b, 'w', 0, 1.5, 2.0);
      ell(b, 'w', -0.5, 1.75, -1); ell(b, 'w', 0.5, 1.75, 1); daru(b, 0, 2.25);
      return { name: '浜の朝', balls: 7, par: 3, tables: [{ x: 0, y: TY, z: 0, hx: 1.35, hz: 0.55 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 竹林の昼：石垣の土台。水瓶の上に太い木
      const b = [];
      wall(b, 's', 5, 1, -1.0);
      for (const x of [-1.0, -0.5, 0.5, 1.0]) box(b, 'k', x, 0.5);
      pillar(b, 'w', 0, 0.5, 1.5); thick(b, 'w', -0.75, 1.0); thick(b, 'w', 0.75, 1.0);
      beam(b, 'w', 0, 2.0, 2.5);
      ell(b, 's', -0.5, 2.25, -1); ell(b, 's', 0.5, 2.25, 1); daru(b, 0, 2.75);
      return { name: '竹林の昼', balls: 9, par: 3, tables: [{ x: 0, y: TY, z: 0, hx: 1.6, hz: 0.6 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 峠の茶屋：横に長く、奥行きの浅い台。手前の水瓶を割るか、奥の火薬箱を先に撃つか
      const b = [], F = 0.25, B = -0.25;
      for (const x of [-1.5, -0.5, 0.5, 1.5]) { box(b, 'k', x, 0, F); box(b, 'w', x, 0.5, F); }
      wall(b, (c, r) => c === 3 && r === 0 ? 'b' : 's', 7, 2, -1.5, 0, B);
      beam(b, 'w', 0, 1.0, 3.5, 0, U / 2, 2 * U);
      daru(b, 0, 1.25);
      return { name: '峠の茶屋', balls: 7, par: 4, tables: [{ x: 0, y: TY, z: 0, hx: 1.9, hz: 0.5 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 大手門：一つの台に、左右の櫓。奥にもう一列
      const b = [], L = -1.15, R = 1.15, F = 0.25, B = -0.25, n = () => b.length;
      wall(b, (c, r) => r === 0 && c === 1 ? 'b' : 'w', 3, 2, L - 0.5, 0, F); wall(b, 'w', 3, 2, L - 0.5, 0, B);
      beam(b, 'i', L, 1.0, 1.5, 0, U / 2, 2 * U); thick(b, 'w', L, 1.25); daru(b, L, 2.25);
      wall(b, 's', 3, 1, R - 0.5, 0, F); wall(b, 's', 3, 1, R - 0.5, 0, B);
      box(b, 'k', R - 0.5, 0.5, F); box(b, 'k', R + 0.5, 0.5, F); box(b, 'i', R - 0.5, 1.0, F); box(b, 'i', R + 0.5, 1.0, F); pillar(b, 'w', R - 0.5, 0.5, 1.0, B); pillar(b, 'w', R + 0.5, 0.5, 1.0, B);
      box(b, 'b', R, 0.5, F); box(b, 'w', R, 1.0, F); box(b, 'w', R, 0.5, B); box(b, 'w', R, 1.0, B);
      beam(b, 's', R, 1.5, 1.5, 0, U / 2, 2 * U); daru(b, R, 1.75);
      return { name: '城下の夕', balls: 14, par: 6, tables: [{ x: 0, y: TY, z: 0, hx: 2.2, hz: 0.8 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 朝霧の橋：二つの石垣の塔に、石垣の橋げた。手前の足は水瓶
      const b = [], F = 0.25, B = -0.25;
      for (const x of [-1.25, 1.25]) { box(b, 'k', x, 0, F); wall(b, 's', 1, 2, x, 0.5, F); wall(b, 's', 1, 3, x, 0, B); }
      daru(b, 0, 0); box(b, 'w', 0, 0.9, 0, U, 0.6, U);
      beam(b, 's', 0, 1.5, 3.0, 0, U / 2, 2 * U);
      box(b, 'i', -1.0, 1.75); box(b, 'w', -0.5, 1.75); box(b, 'b', 0, 1.75); box(b, 'w', 0.5, 1.75); box(b, 'i', 1.0, 1.75);
      beam(b, 'w', 0, 2.25, 1.5); daru(b, 0, 2.5);
      return { name: '朝霧の橋', balls: 10, par: 5, tables: [{ x: 0, y: TY, z: 0, hx: 1.7, hz: 0.6 }], blocks: b, shields: [] };
    })(),
    (() => {                                       // 天守の夜：奥へ三列。芯に鉄、動く盾、大だるま
      const b = [], Z = [0.5, 0, -0.5];
      for (const z of Z) wall(b, (c) => c === 2 && z === 0 ? 'i' : 's', 5, 1, -1.0, 0, z);
      wall(b, (c) => c === 2 ? 'b' : 'w', 5, 2, -1.0, 0.5, Z[0]); wall(b, 'w', 5, 2, -1.0, 0.5, Z[2]);
      pillar(b, 'i', -1.0, 0.5, 1.0, 0); pillar(b, 'i', 1.0, 0.5, 1.0, 0); box(b, 'k', -0.5, 0.5, 0); box(b, 'k', 0.5, 0.5, 0); pillar(b, 'w', 0, 0.5, 1.0, 0); box(b, 'w', -0.5, 1.0, 0); box(b, 'w', 0.5, 1.0, 0);
      beam(b, 'w', 0, 1.5, 2.5, 0, U / 2, 3 * U);
      ell(b, 's', -0.5, 1.75, -1); ell(b, 's', 0.5, 1.75, 1);
      daru(b, 0, 2.25);
      return { name: '天守の夜', balls: 16, par: 13, tables: [{ x: 0, y: TY, z: 0, hx: 1.7, hz: 1.05 }], blocks: b,
        shields: [{ y: TY + 0.9, z: 2.9, amp: 1.9, per: 5.2, ph: 0, hx: 0.45, hy: 0.5 }, { y: TY + 2.4, z: 2.9, amp: 1.6, per: 3.9, ph: 1.7, hx: 0.42, hy: 0.45 }] };
    })(),
    (() => {                                       // 二の丸：一つの台に、鉄の屋根の倉と、石垣の塔。速い盾が1枚
      const b = [], L = -1.15, R = 1.2, F = 0.25, B = -0.25, n = () => b.length;
      for (const x of [L - 0.75, L + 0.75]) { box(b, 'k', x, 0, F); box(b, 'w', x, 0.5, F); }
      box(b, 'b', L - 0.25, 0, F); box(b, 'w', L + 0.25, 0, F); box(b, 'w', L - 0.25, 0.5, F); box(b, 'w', L + 0.25, 0.5, F);
      wall(b, (c, r) => c === 2 && r === 0 ? 'b' : 'w', 4, 2, L - 0.75, 0, B);
      beam(b, 'i', L, 1.0, 2.0, 0, U / 2, 2 * U); daru(b, L, 1.25);
      wall(b, 's', 3, 1, R - 0.5, 0, F); wall(b, 's', 3, 1, R - 0.5, 0, B);
      ell(b, 's', R - 0.25, 0.5, -1, F); box(b, 'k', R + 0.5, 0.5, F); box(b, 's', R, 1.0, F); box(b, 's', R + 0.5, 1.0, F);
      ell(b, 's', R + 0.25, 0.5, 1, B); box(b, 's', R - 0.5, 0.5, B); box(b, 's', R - 0.5, 1.0, B); box(b, 's', R, 1.0, B);
      wall(b, 's', 3, 1, R - 0.5, 1.5, F); wall(b, 's', 3, 1, R - 0.5, 1.5, B);
      daru(b, R, 2.0);
      return { name: '港の倉', balls: 12, par: 5, tables: [{ x: 0, y: TY, z: 0, hx: 2.3, hz: 0.8 }], blocks: b,
        shields: [{ y: TY + 1.7, z: 2.9, amp: 2.3, per: 3.2, ph: 0.6, hx: 0.45, hy: 0.5 }] };
    })(),
    (() => {                                       // 花火の蔵：火薬箱だらけの蔵。角の足は水瓶。盾が2枚
      const b = [], F = 0.25, B = -0.25;
      const pick = z => (c, r) => (r === 0 && (c === 0 || c === 4)) ? 'k' : (z === F ? (c === 1 && r === 0) || (c === 3 && r === 1) : (c === 2 && r === 0) || (c === 0 && r === 2) || (c === 4 && r === 2)) ? 'b' : 'w';
      wall(b, pick(F), 5, 3, -1.0, 0, F); wall(b, pick(B), 5, 3, -1.0, 0, B);
      beam(b, 's', 0, 1.5, 2.5, 0, U / 2, 2 * U);
      ell(b, 's', -0.5, 1.75, -1); ell(b, 's', 0.5, 1.75, 1); box(b, 'b', 0, 2.25); daru(b, 0, 2.75);
      return { name: '花火の蔵', balls: 10, par: 4, tables: [{ x: 0, y: TY, z: 0, hx: 1.7, hz: 0.8 }], blocks: b,
        shields: [{ y: TY + 0.8, z: 2.9, amp: 2.0, per: 4.4, ph: 0, hx: 0.45, hy: 0.5 }, { y: TY + 2.3, z: 2.9, amp: 1.7, per: 3.3, ph: 2.1, hx: 0.42, hy: 0.45 }] };
    })()
  ];

  const CASTLE = '松城', FACES = ['浜の砦', '竹林の砦', '峠の関', '大手門', '堀の橋', '二の丸', '火薬蔵', '本丸'];
  const STAGES = [0, 1, 2, 3, 4, 6, 7, 5].map((k, i) => ({ ...RAW[k], name: FACES[i] }));

  function create(stage) {
    const S = STAGES[stage], world = new C.World({ gravity: new C.Vec3(0, -G, 0) });
    world.solver.iterations = 14; world.allowSleep = true; world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.05;
    const s = { stage, world, t: 0, cd: 0, phase: 'play', endT: 0, ballsLeft: S.balls, shots: 0, last: 0, score: 0, off: 0, total: S.blocks.length, blocks: [], balls: [], shields: [], chain: 0, calm: 0, emptyT: 0, passT: 0, need: Math.ceil(S.blocks.length * PASS), perfect: false, ev: [], boom: [], crack: [] };
    const zmax = Math.max(...S.blocks.map(q => q.z));
    const ground = new C.Body({ mass: 0, shape: new C.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
    for (const t of S.tables) { const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(t.hx, 0.12, t.hz)), position: new C.Vec3(t.x, t.y - 0.12, t.z) }); world.addBody(b); }
    S.blocks.forEach((q, i) => {
      const b = new C.Body({ mass: MASS[q.t] * q.vol, position: new C.Vec3(q.x, TY + (q.dy || 0) + q.y, q.z), linearDamping: 0.02, angularDamping: 0.06 });
      for (const p of q.parts) b.addShape(new C.Box(new C.Vec3(p.h[0], p.h[1], p.h[2])), new C.Vec3(p.o[0], p.o[1], p.o[2]));
      b.allowSleep = true; b.sleepSpeedLimit = 0.18; b.sleepTimeLimit = 0.5; world.addBody(b); b.sleep();
      const tab = S.tables.reduce((a, t) => Math.abs(t.x - q.x) < Math.abs(a.x - q.x) ? t : a);
      const e = { b, t: q.t, parts: q.parts, tab, back: q.z < zmax - 0.1, still: 0, off: false, gone: false, ty: TY + (q.dy || 0), id: i }; s.blocks.push(e);
      b.addEventListener('collide', ev => {
        const v = Math.abs(ev.contact.getImpactVelocityAlongNormal()), ball = ev.body.isBall;
        if (q.t === 'b' && !e.gone && (ball ? v > 3 : v > 7) && !s.boom.includes(e)) s.boom.push(e);
        if (q.t === 'k' && !e.gone && (ball ? v > 3 : v > 9) && !s.crack.includes(e)) s.crack.push(e);
        if (v > 2.2) s.ev.push(['hit', q.t, Math.min(1, v / 14), b.position.x, b.position.y, b.position.z, ball ? 1 : 0]);
      });
    });
    for (const h of S.shields) { const b = new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Box(new C.Vec3(h.hx, h.hy, 0.08)), position: new C.Vec3(0, h.y, h.z) }); world.addBody(b); s.shields.push({ b, ...h }); b.addEventListener('collide', ev => { if (ev.body.isBall) s.ev.push(['clang', b.position.x, b.position.y, b.position.z]); }); }
    moveShields(s);
    return s;
  }
  // 落とした点。1発（撃ってから4秒まで）のうちにまとめて落とすと、2個目は1.5倍、3個目は2倍、4個目からは3倍になる。
  function gain(s, e, p) {
    const open = s.shots > 0 && s.t - s.last <= 240; s.chain = open ? s.chain + 1 : 0;
    const n = open ? s.chain : 1, m = n >= 4 ? 3 : n === 3 ? 2 : n === 2 ? 1.5 : 1, pts = Math.floor(POINT[e.t] * m / 10) * 10;
    e.off = true; s.off++; s.score += pts; s.ev.push(['score', pts, p.x, p.y, p.z, n]);
  }
  // 狙った点へ撃つと、盾に当たるか。
  function blocked(s, x, y) {
    const d = Math.hypot(x - MUZ[0], y - MUZ[1], 0.3 - MUZ[2]), tt = d / SPEED;
    for (const h of s.shields) {
      const f = (MUZ[2] - h.z) / (MUZ[2] - 0.3), t = f * tt, bx = MUZ[0] + (x - MUZ[0]) * f, by = MUZ[1] + (y - MUZ[1]) * f + 0.5 * G * t * (tt - t);
      const sx = Math.sin((s.t * DT + t) * 2 * Math.PI / h.per + h.ph) * h.amp;
      if (Math.abs(bx - sx) < h.hx + 0.22 && Math.abs(by - h.y) < h.hy + 0.22) return true;
    }
    return false;
  }
  // 狙った点へ撃った弾の、t 秒後の位置。
  function path(x, y, t) { const dx = x - MUZ[0], dy = y - MUZ[1], dz = 0.3 - MUZ[2], tt = Math.hypot(dx, dy, dz) / SPEED; return [MUZ[0] + dx / tt * t, MUZ[1] + (dy / tt + 0.5 * G * tt) * t - 0.5 * G * t * t, MUZ[2] + dz / tt * t]; }
  function moveShields(s) { for (const h of s.shields) { const w = 2 * Math.PI / h.per, a = s.t * DT * w + h.ph; h.b.position.x = Math.sin(a) * h.amp; h.b.velocity.set(Math.cos(a) * h.amp * w, 0, 0); } }

  // inp：{ x, y, fire }。x, y は、台の正面（z = 0 の面）で狙う点。
  function step(s, inp) {
    s.ev.length = 0;
    if (s.phase !== 'play') { s.endT += DT; }
    if (s.cd > 0) s.cd -= DT;
    if (s.phase === 'play' && inp && inp.fire && s.cd <= 0 && s.ballsLeft > 0) {
      const dx = inp.x - MUZ[0], dy = inp.y - MUZ[1], dz = 0.3 - MUZ[2], d = Math.hypot(dx, dy, dz), tt = d / SPEED;
      const b = new C.Body({ mass: 5.5, shape: new C.Sphere(0.2), position: new C.Vec3(MUZ[0], MUZ[1], MUZ[2]), linearDamping: 0.01, angularDamping: 0.3 });
      b.velocity.set(dx / tt, dy / tt + 0.5 * G * tt, dz / tt); b.isBall = true; b.allowSleep = false; s.world.addBody(b);
      s.balls.push({ b, life: 0 }); s.ballsLeft--; s.shots++; s.cd = 0.34; s.last = s.t; s.chain = 0; s.ev.push(['fire', inp.x, inp.y]);
    }
    moveShields(s);
    for (let k = 0; k < SUB; k++) s.world.step(DT / SUB);
    for (const e of s.blocks) if (e.fuse && !e.gone && --e.fuse === 0 && !s.boom.includes(e)) s.boom.push(e);
    for (const e of s.boom) if (!e.gone) {                           // 火薬樽がはじける
      const p = e.b.position; e.gone = true; s.world.removeBody(e.b); s.ev.push(['boom', p.x, p.y, p.z]);
      if (!e.off) gain(s, e, p);
      for (const o of s.blocks) if (!o.gone) {
        const q = o.b.position, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz) || 0.01;
        if (o.t === 'b' && d < FUSE && !o.fuse) o.fuse = 7 + Math.round(d * 4);          // 近くの火薬箱は、少し遅れて誘爆する
        if (d < BLAST) { const j = (1 - d / BLAST) * BLASTJ * Math.min(1.5, o.b.mass); o.b.wakeUp(); o.b.applyImpulse(new C.Vec3(dx / d * j, (dy / d + 0.5) * j, (dz / d - 0.35) * j)); }
      }
    }
    s.boom.length = 0;
    for (const e of s.crack) if (!e.gone) {                          // 水瓶が割れる
      const p = e.b.position; e.gone = true; s.world.removeBody(e.b); s.ev.push(['crack', p.x, p.y, p.z]);
      if (!e.off) gain(s, e, p);
      for (const o of s.blocks) if (!o.gone) o.b.wakeUp();
    }
    s.crack.length = 0;
    let moving = false;
    for (const e of s.blocks) if (!e.off && !e.gone) {
      const p = e.b.position, slow = e.b.sleepState === 2 || e.b.velocity.lengthSquared() < 0.02;
      if (p.y < e.ty - 0.3) { gain(s, e, p); s.ev.push(['off', e.t, p.x, p.y, p.z]); continue; }
      e.still = slow ? e.still + 1 : 0; if (!slow) moving = true;
      const ox = Math.abs(p.x - e.tab.x) - e.tab.hx, oz = Math.abs(p.z - e.tab.z) - e.tab.hz;
      if (e.still > 30 && (ox > 0 || oz > 0)) {                       // 台から半分より多くはみ出して止まったら、落ちた扱いにして押し出す
        gain(s, e, p); s.ev.push(['off', e.t, p.x, p.y, p.z]); e.b.wakeUp();
        if (ox > oz) e.b.velocity.x = Math.sign(p.x - e.tab.x) * 2.2; else e.b.velocity.z = Math.sign(p.z - e.tab.z) * 2.2;
      }
    }
    s.calm = moving ? 0 : s.calm + 1;
    for (const q of s.balls) { q.life += DT; if (q.life > 4.5 || q.b.position.y < -2 || q.b.position.z < -14 || (q.life > 1 && q.b.velocity.lengthSquared() < 0.05)) { s.world.removeBody(q.b); q.dead = true; } }
    s.balls = s.balls.filter(q => !q.dead);
    if (s.phase === 'play') {
      const passed = s.off >= s.need && s.blocks.every(e => e.t !== 'D' || e.off);
      if (passed) s.passT++;
      if (s.off === s.total || (passed && (s.calm > 50 || s.passT > 200))) {       // 突破。崩れている間は、止まるまで待って数える
        s.phase = 'clear'; s.perfect = s.off === s.total; s.bonus = s.ballsLeft * 300 + (s.perfect ? 1500 : 0); s.score += s.bonus; s.ev.push(['clear']);
      }
      else if (!passed && s.ballsLeft === 0 && s.balls.length === 0) { if (++s.emptyT > 120 || s.calm > 72) { s.phase = 'fail'; s.ev.push(['fail']); } }   // 弾がなくなり、ほぼ止まって1.2秒（長くても2秒）で終わり
    }
    s.t++;
  }
  // 状態を数にまとめる（同じ入力で同じ結果になることの確認用）。
  function digest(s) { let h = s.score * 31 + s.off; for (const e of s.blocks) { const p = e.gone ? { x: 9, y: 9, z: 9 } : e.b.position; h = (h * 1.000003 + p.x * 7.1 + p.y * 3.3 + p.z * 1.7) % 1e9; } return Math.round(h * 1e6); }

  const Sim = { CASTLE, PASS, left: s => Math.max(0, s.need - s.off), daruma: s => s.blocks.filter(e => e.t === 'D' && !e.off).length, DT, TY, U, MUZ, SPEED, G, STAGES, create, step, digest, blocked, path };
  if (typeof module !== 'undefined') module.exports = Sim; root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
