// 大筒くずし：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const C = root.CANNON || require('./cannon.js');
  const DT = 1 / 60, SUB = 2, TY = 1.6, U = 0.5, MUZ = [1.85, 2.65, 6.7], SPEED = 21, G = 9.82;
  // 重さ（一辺 U の立方体あたり）と点。重い順に、鉄 i、水瓶 k、石垣 s、木 w。
  const MASS = { w: 1, s: 4, i: 9, k: 6, b: 0.8, D: 2.2 }, POINT = { w: 100, s: 150, i: 250, k: 300, b: 120, D: 2000 };

  // 面の勝ち負けは、守りに立つ侍で決まる。侍をすべて倒せば突破。ブロックは、落とせば点になるが、残してよい。
  // 侍は、弾か爆発が当たる、物が強くぶつかる、足場を失って落ちる、転ぶ、のどれかで倒れる。
  const FOE = { hx: 0.13, hy: 0.23, hz: 0.13, mass: 0.6, pts: 500 }, FOES = [3, 4, 5, 6, 6, 8, 8, 10];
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

  // 櫓（やぐら）を組む。柱を縦横に立て、その上に床板を渡し、階の数だけ重ねる。柱に囲まれた所が部屋になり、侍が立つ。
  // o：{ x0 左端の柱の位置, bays 横の部屋の数, deep 奥行きの部屋の数, zc 奥行きの中心, stories 階の数, lv0 土台の高さ,
  //      post(階, 横の番号, 奥の番号) 柱の素材, floor(階, 横の番号) 床板の素材 }
  const BAY = 1.0, POST = 0.25, ROOM = 0.75, SLAB = 0.25, STORY = ROOM + SLAB;
  function tower(out, o) {
    const deep = o.deep || 1, zc = o.zc || 0, lv0 = o.lv0 || 0, z0 = zc - deep * BAY / 2;
    for (let f = 0; f < o.stories; f++) {
      const lv = lv0 + f * STORY;
      for (let i = 0; i <= o.bays; i++) for (let j = 0; j <= deep; j++) {
        const x = o.x0 + i * BAY, z = z0 + j * BAY, t = o.post ? o.post(f, i, j) : 'w';
        if (t === 'k') { box(out, 'k', x, lv, z); box(out, 'w', x, lv + U, z, U, ROOM - U, U); }          // 水瓶の足
        else if (t) box(out, t, x, lv, z, POST, ROOM, POST);
      }
      for (let i = 0; i < o.bays; i++) {                                // 床板は、横の部屋ごとに1枚。奥行きいっぱいに渡す
        const a = o.x0 + i * BAY - (i === 0 ? POST / 2 : 0), b = o.x0 + (i + 1) * BAY + (i === o.bays - 1 ? POST / 2 : 0);
        box(out, o.floor ? o.floor(f, i) : 'w', (a + b) / 2, lv + ROOM, zc, b - a, SLAB, deep * BAY + POST);
      }
    }
  }

  // 守りの一覧。砦から本丸まで。台はどの面も1つ。
  const CASTLE = '松城';
  const table = (hx, hz) => [{ x: 0, y: TY, z: 0, hx, hz }];
  const STAGES = [
    (() => {                                       // 浜の砦：木の櫓。1部屋の2階建て
      const b = [];
      tower(b, { x0: -0.5, bays: 1, stories: 2 });
      return { name: '浜の砦', balls: 5, par: 2, tables: table(1.2, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 竹林の砦：2部屋の2階建て。1階は石垣の柱で、手前の角は水瓶の足
      const b = [];
      tower(b, { x0: -1, bays: 2, stories: 2, post: (f, i, j) => f === 0 ? (j === 1 && i !== 1 ? 'k' : 's') : 'w', floor: f => f === 0 ? 's' : 'w' });
      return { name: '竹林の砦', balls: 6, par: 3, tables: table(1.6, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 峠の関：横に長い平屋。中央だけ2階。部屋に火薬箱
      const b = [];
      tower(b, { x0: -1.5, bays: 3, stories: 1, post: (f, i) => i === 0 || i === 3 ? 's' : 'w', floor: () => 's' });
      tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: STORY });
      box(b, 'b', -1, 0); box(b, 'b', 1, STORY); thick(b, 'w', -1, STORY);
      return { name: '峠の関', balls: 6, par: 3, tables: table(2.1, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 大手門：1階は鉄の柱の門。2部屋の3階建て
      const b = [];
      tower(b, { x0: -1, bays: 2, stories: 3, post: (f, i, j) => f === 0 ? 'i' : f === 1 ? (i === 1 ? 'w' : 's') : 'w', floor: f => f === 0 ? 's' : 'w' });
      box(b, 'b', -0.5, STORY); box(b, 'k', 0.5, 2 * STORY); daru(b, 0, 3 * STORY);
      return { name: '大手門', balls: 6, par: 3, tables: table(1.6, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 堀の橋：左右の塔に、石垣の橋を渡す
      const b = [];
      for (const x0 of [-2, 1]) tower(b, { x0, bays: 1, stories: 2, post: (f, i, j) => f === 0 && j === 1 && (x0 < 0) === (i === 0) ? 'k' : 's', floor: () => 's' });
      box(b, 's', 0, 2 * STORY, 0, 2.5, SLAB, 0.75); box(b, 'w', -0.5, 2 * STORY + SLAB); box(b, 'w', 0.5, 2 * STORY + SLAB); box(b, 'b', 0, 2 * STORY + SLAB);
      for (const x0 of [-2, 1]) tower(b, { x0, bays: 1, stories: 1, lv0: 2 * STORY + SLAB });
      return { name: '堀の橋', balls: 7, par: 4, tables: table(2.4, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 二の丸：奥へ2部屋。1階は石垣。3階建て。速い盾が1枚
      const b = [];
      tower(b, { x0: -1, bays: 2, deep: 2, stories: 3, post: (f, i, j) => f === 0 ? (j === 2 && i !== 1 ? 'k' : 's') : 'w', floor: f => f === 0 ? 's' : 'w' });
      box(b, 'b', -0.5, STORY, 0.5); box(b, 'b', 0.5, 0, -0.5);
      return { name: '二の丸', balls: 8, par: 5, tables: table(1.6, 1.5), blocks: b,
        shields: [{ y: TY + 1.7, z: 3.4, amp: 2.3, per: 3.2, ph: 0.6, hx: 0.45, hy: 0.5 }] };
    })(),
    (() => {                                       // 火薬蔵：3部屋の3階建て。部屋ごとに火薬箱。盾が2枚
      const b = [];
      tower(b, { x0: -1.5, bays: 3, stories: 3, post: f => f === 0 ? 's' : 'w', floor: f => f === 0 ? 's' : 'w' });
      box(b, 'b', -1, 0, 0.2); box(b, 'b', 1, 0, -0.2); box(b, 'b', 0, STORY, 0.2); box(b, 'b', -1, STORY, -0.2); box(b, 'b', 1, 2 * STORY, 0.2); box(b, 'b', 0, 2 * STORY, -0.2);
      return { name: '火薬蔵', balls: 8, par: 5, tables: table(2.1, 1.0), blocks: b,
        shields: [{ y: TY + 1.0, z: 2.9, amp: 1.9, per: 4.2, ph: 0, hx: 0.5, hy: 0.5 }, { y: TY + 2.4, z: 2.9, amp: 1.9, per: 3.4, ph: 2.1, hx: 0.5, hy: 0.5 }] };
    })(),
    (() => {                                       // 本丸：3部屋、奥へ2部屋の2階建ての上に、天守。芯の柱は鉄。盾が2枚
      const b = [];
      tower(b, { x0: -1.5, bays: 3, deep: 2, stories: 2, post: (f, i, j) => (i === 1 || i === 2) && j === 1 ? 'i' : f === 0 ? (j === 2 && (i === 0 || i === 3) ? 'k' : 's') : 'w', floor: f => f === 0 ? 's' : 'w' });
      tower(b, { x0: -0.5, bays: 1, deep: 2, stories: 1, lv0: 2 * STORY, post: (f, i, j) => j === 1 ? 'i' : 'w' });
      box(b, 'b', -1, 0, -0.5); box(b, 'b', 1, STORY, 0.5); daru(b, 0, 3 * STORY);
      return { name: '本丸', balls: 10, par: 7, tables: table(2.1, 1.5), blocks: b,
        shields: [{ y: TY + 1.0, z: 3.4, amp: 2.3, per: 4.4, ph: 0, hx: 0.5, hy: 0.5 }, { y: TY + 2.6, z: 3.4, amp: 1.9, per: 3.3, ph: 1.6, hx: 0.5, hy: 0.5 }] };
    })()
  ];

  // 侍の立つ場所を決める。ブロックの上か、屋根のある台の上で、まわりが空いている所から、離れ合うように選ぶ。
  function place(S, n) {
    const B = [];                                                   // すべての箱（中心と半分の大きさ）
    for (const q of S.blocks) for (const p of q.parts) B.push({ t: q.t, c: [q.x + p.o[0], q.y + p.o[1], q.z + p.o[2]], h: p.h });
    const T = S.tables[0];
    const free = (x, lv, z) => Math.abs(x - T.x) < T.hx - 0.2 && Math.abs(z - T.z) < T.hz - 0.2 && !B.some(b => Math.abs(b.c[0] - x) < b.h[0] + FOE.hx - 0.01 && Math.abs(b.c[2] - z) < b.h[2] + FOE.hz - 0.01 && Math.abs(b.c[1] - (lv + FOE.hy)) < b.h[1] + FOE.hy - 0.01);
    const roof = (x, lv, z) => B.some(b => Math.abs(b.c[0] - x) < b.h[0] && Math.abs(b.c[2] - z) < b.h[2] && b.c[1] - b.h[1] >= lv + 2 * FOE.hy - 0.01 && b.c[1] - b.h[1] < lv + 1.6);
    const C = [], add = (x, lv, z) => { if (free(x, lv, z) && !C.some(c => Math.abs(c.x - x) < 0.05 && Math.abs(c.lv - lv) < 0.05 && Math.abs(c.z - z) < 0.05)) C.push({ x, lv, z, roof: roof(x, lv, z) }); };
    const cells = h => h > 0.3 ? Math.round(h * 4) : 1;                // 広い面は、0.5 ごとに候補を置く
    for (const b of B) if (b.t !== 'b' && b.t !== 'D') { const kx = cells(b.h[0]), kz = cells(b.h[2]); for (let i = 0; i < kx; i++) for (let j = 0; j < kz; j++) add(b.c[0] - b.h[0] + (i + 0.5) * b.h[0] * 2 / kx, b.c[1] + b.h[1], b.c[2] - b.h[2] + (j + 0.5) * b.h[2] * 2 / kz); }
    for (let z = T.z - T.hz + 0.25; z < T.z + T.hz - 0.2; z += U / 2) for (let x = T.x - T.hx + 0.25; x < T.x + T.hx - 0.2; x += U / 2) if (roof(x, 0, z)) add(x, 0, z);
    C.sort((a, b) => (b.lv - a.lv) || (b.z - a.z) || (a.x - b.x));
    const out = [C[0]];                                             // いちばん高い所から
    while (out.length < n && out.length < C.length) {
      let best = null, bv = -1;
      for (const c of C) if (!out.includes(c)) { const v = Math.min(...out.map(o => Math.hypot(o.x - c.x, (o.lv - c.lv) * 1.4, o.z - c.z))) + (c.roof ? 0.45 : 0); if (v > bv + 1e-9) { bv = v; best = c; } }
      out.push(best);
    }
    return out;
  }
  STAGES.forEach((S, i) => { S.foes = place(S, FOES[i]); });

  function create(stage) {
    const S = STAGES[stage], world = new C.World({ gravity: new C.Vec3(0, -G, 0) });
    world.solver.iterations = 14; world.allowSleep = true; world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.05;
    const s = { stage, world, t: 0, cd: 0, phase: 'play', endT: 0, ballsLeft: S.balls, shots: 0, last: 0, score: 0, off: 0, total: S.blocks.length, blocks: [], balls: [], shields: [], chain: 0, calm: 0, emptyT: 0, passT: 0, perfect: false, foes: [], down: 0, hurt: [], ev: [], boom: [], crack: [], crumble: [] };
    const ground = new C.Body({ mass: 0, shape: new C.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
    for (const t of S.tables) { const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(t.hx, 0.12, t.hz)), position: new C.Vec3(t.x, t.y - 0.12, t.z) }); world.addBody(b); }
    S.blocks.forEach((q, i) => {
      const b = new C.Body({ mass: MASS[q.t] * q.vol, position: new C.Vec3(q.x, TY + (q.dy || 0) + q.y, q.z), linearDamping: 0.02, angularDamping: 0.06 });
      for (const p of q.parts) b.addShape(new C.Box(new C.Vec3(p.h[0], p.h[1], p.h[2])), new C.Vec3(p.o[0], p.o[1], p.o[2]));
      b.allowSleep = true; b.sleepSpeedLimit = 0.18; b.sleepTimeLimit = 0.5; world.addBody(b); b.sleep();
      const tab = S.tables.reduce((a, t) => Math.abs(t.x - q.x) < Math.abs(a.x - q.x) ? t : a);
      const e = { b, t: q.t, parts: q.parts, tab, still: 0, off: false, gone: false, ty: TY + (q.dy || 0), id: i }; s.blocks.push(e);
      b.addEventListener('collide', ev => {
        const v = Math.abs(ev.contact.getImpactVelocityAlongNormal()), ball = ev.body.isBall;
        if (q.t === 'b' && !e.gone && (ball ? v > 3 : v > 7) && !s.boom.includes(e)) s.boom.push(e);
        if (q.t === 'k' && !e.gone && (ball ? v > 3 : v > 9) && !s.crack.includes(e)) s.crack.push(e);
        if (ev.body === ground && !e.gone && !s.crumble.includes(e)) s.crumble.push(e);
        if (v > 2.2) s.ev.push(['hit', q.t, Math.min(1, v / 14), b.position.x, b.position.y, b.position.z, ball ? 1 : 0]);
      });
    });
    S.foes.forEach((q, i) => {
      const b = new C.Body({ mass: FOE.mass, shape: new C.Box(new C.Vec3(FOE.hx, FOE.hy, FOE.hz)), position: new C.Vec3(q.x, TY + q.lv + FOE.hy, q.z), linearDamping: 0.05, angularDamping: 0.2 });
      b.allowSleep = true; b.sleepSpeedLimit = 0.18; b.sleepTimeLimit = 0.5; world.addBody(b); b.sleep();
      const f = { b, y0: TY + q.lv + FOE.hy, down: false, id: i }; s.foes.push(f);
      b.addEventListener('collide', ev => { const v = Math.abs(ev.contact.getImpactVelocityAlongNormal()); if (!f.down && (ev.body.isBall || v > 3.2) && !s.hurt.includes(f)) s.hurt.push(f); });
    });
    for (const h of S.shields) { const b = new C.Body({ mass: 0, type: C.Body.KINEMATIC, shape: new C.Box(new C.Vec3(h.hx, h.hy, 0.08)), position: new C.Vec3(0, h.y, h.z) }); world.addBody(b); s.shields.push({ b, ...h }); b.addEventListener('collide', ev => { if (ev.body.isBall) s.ev.push(['clang', b.position.x, b.position.y, b.position.z]); }); }
    moveShields(s);
    return s;
  }
  // 落とした点。1発（撃ってから4秒まで）のうちにまとめて落とすと、2個目は1.5倍、3個目は2倍、4個目からは3倍になる。
  function points(s, base, p) {
    const open = s.shots > 0 && s.t - s.last <= 240; s.chain = open ? s.chain + 1 : 0;
    const n = open ? s.chain : 1, m = n >= 4 ? 3 : n === 3 ? 2 : n === 2 ? 1.5 : 1, pts = Math.floor(base * m / 10) * 10;
    s.score += pts; s.ev.push(['score', pts, p.x, p.y, p.z, n]);
  }
  function gain(s, e, p) { points(s, POINT[e.t], p); e.off = true; s.off++; }
  function fell(s, f) { const p = f.b.position; f.down = true; s.down++; s.world.removeBody(f.b); s.ev.push(['down', p.x, p.y, p.z, s.foes.length - s.down]); points(s, FOE.pts, p); }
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
  const S0 = s => STAGES[s.stage];
  function step(s, inp) {
    s.ev.length = 0;
    if (s.phase !== 'play') { s.endT += DT; }
    if (s.cd > 0) s.cd -= DT;
    if (s.phase === 'play' && inp && inp.fire && s.cd <= 0 && s.ballsLeft > 0) {
      const dx = inp.x - MUZ[0], dy = inp.y - MUZ[1], dz = 0.3 - MUZ[2], d = Math.hypot(dx, dy, dz), tt = d / SPEED;
      const b = new C.Body({ mass: 3.2, shape: new C.Sphere(0.2), position: new C.Vec3(MUZ[0], MUZ[1], MUZ[2]), linearDamping: 0.01, angularDamping: 0.3 });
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
    for (const e of s.boom) { const p = e.b.position; for (const f of s.foes) if (!f.down && Math.hypot(f.b.position.x - p.x, f.b.position.y - p.y, f.b.position.z - p.z) < BLAST && !s.hurt.includes(f)) s.hurt.push(f); }
    s.boom.length = 0;
    for (const e of s.crack) if (!e.gone) {                          // 水瓶が割れる
      const p = e.b.position; e.gone = true; s.world.removeBody(e.b); s.ev.push(['crack', p.x, p.y, p.z]);
      if (!e.off) gain(s, e, p);
      for (const o of s.blocks) if (!o.gone) o.b.wakeUp();
      for (const f of s.foes) if (!f.down) f.b.wakeUp();
    }
    s.crack.length = 0;
    for (const e of s.crumble) if (!e.gone) {                        // 地面についたブロックは、崩れて消える
      const p = e.b.position; e.gone = true; s.world.removeBody(e.b); s.ev.push(['crumble', e.t, p.x, p.y, p.z]);
      if (!e.off) gain(s, e, p);
      for (const o of s.blocks) if (!o.gone) o.b.wakeUp();
      for (const f of s.foes) if (!f.down) f.b.wakeUp();
    }
    s.crumble.length = 0;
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
    const T0 = S0(s).tables[0], up = new C.Vec3();
    for (const f of s.foes) if (!f.down) {                           // 足場を失って落ちた侍、転んだ侍、台の外へ出た侍も倒れる
      const p = f.b.position; f.b.quaternion.vmult(C.Vec3.UNIT_Y, up);
      if (s.hurt.includes(f) || p.y < f.y0 - 0.28 || up.y < 0.6 || Math.abs(p.x - T0.x) > T0.hx || Math.abs(p.z - T0.z) > T0.hz) fell(s, f);
    }
    s.hurt.length = 0;
    s.calm = moving ? 0 : s.calm + 1;
    for (const q of s.balls) { q.life += DT; if (q.life > 4.5 || q.b.position.y < -2 || q.b.position.z < -14 || (q.life > 1 && q.b.velocity.lengthSquared() < 0.05)) { s.world.removeBody(q.b); q.dead = true; } }
    s.balls = s.balls.filter(q => !q.dead);
    if (s.phase === 'play') {
      const passed = s.down === s.foes.length;
      if (passed) s.passT++;
      if (passed && (s.off === s.total || s.calm > 50 || s.passT > 150)) {          // 突破。崩れている間は、少し待って数える
        s.phase = 'clear'; s.perfect = s.off === s.total; s.bonus = s.ballsLeft * 300 + (s.perfect ? 1500 : 0); s.score += s.bonus; s.ev.push(['clear']);
      }
      else if (!passed && s.ballsLeft === 0 && s.balls.length === 0) { if (++s.emptyT > 120 || s.calm > 72) { s.phase = 'fail'; s.ev.push(['fail']); } }   // 弾がなくなり、ほぼ止まって1.2秒（長くても2秒）で終わり
    }
    s.t++;
  }
  // 状態を数にまとめる（同じ入力で同じ結果になることの確認用）。
  function digest(s) { let h = s.score * 31 + s.off + s.down * 7; for (const e of s.blocks) { const p = e.gone ? { x: 9, y: 9, z: 9 } : e.b.position; h = (h * 1.000003 + p.x * 7.1 + p.y * 3.3 + p.z * 1.7) % 1e9; } return Math.round(h * 1e6); }

  const Sim = { CASTLE, FOE, left: s => s.foes.length - s.down, DT, TY, U, MUZ, SPEED, G, STAGES, create, step, digest, blocked, path };
  if (typeof module !== 'undefined') module.exports = Sim; root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
