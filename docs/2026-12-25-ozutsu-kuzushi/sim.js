// 大筒くずし：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const C = root.CANNON || require('./cannon.js');
  const DT = 1 / 60, SUB = 2, TY = 1.6, U = 0.5, MUZ = [1.85, 2.65, 6.7], SPEED = 21, G = 9.82;
  // 重さ（一辺 U の立方体あたり）と点。重い順に、鉄 i、水瓶 k、石垣 s、木 w。
  const MASS = { w: 2, r: 3, m: 1.5, s: 4, i: 7, k: 6, b: 0.8, D: 2.2, R: 5, H: 7 }, POINT = { w: 100, r: 150, m: 80, s: 150, i: 250, k: 300, b: 120, D: 2000, R: 200, H: 250 };
  // ピンの強さ。これより大きい力がかかると、ピンが外れる。2つの部材の弱いほうで決まる。
  const PIN = { w: 450, r: 450, m: 200, i: 2000, s: 450 }, JOINT = 'wrmi';

  // 面の勝ち負けは、守りに立つ侍で決まる。侍をすべて倒せば突破。ブロックは、落とせば点になるが、残してよい。
  // 侍は、弾か爆発が当たる、物が強くぶつかる、足場を失って落ちる、転ぶ、のどれかで倒れる。
  const FOE = { hx: 0.13, hy: 0.23, hz: 0.13, mass: 0.6, pts: 500 }, FOES = [3, 4, 5, 6, 6, 8, 8, 10,  4, 5, 5, 6, 7, 8, 8, 10,  4, 5, 6, 6, 7, 8, 9, 10,  5, 6, 6, 8, 8, 9, 10, 12];
  const BLAST = 1.6, BLASTJ = 7, FUSE = 0.6;         // 爆発の届く範囲と強さ。誘爆は、隣り合う火薬箱だけ

  // 部材の道具。x は台の中心からの横の位置、lv は台の上面からの高さ、z は奥行き。
  // rot は傾き [軸, 角度]、pins はピンで留める点、bb は傾けた部材を囲む箱の半分の大きさ。
  function box(out, t, x, lv, z = 0, sx = U, sy = U, sz = U, more) {
    out.push(Object.assign({ t, x, y: lv + sy / 2, z, vol: sx * sy * sz / (U * U * U), parts: [{ o: [0, 0, 0], h: [sx / 2, sy / 2, sz / 2] }] }, more));
  }
  const daru = (out, x, lv, z = 0) => box(out, 'D', x, lv, z, 0.9, 0.9, 0.9);                          // だるま

  // 大岩。丸いので、押されると転がる。ピンでは留めない。
  const rock = (out, x, lv, z = 0, r = 0.3) => out.push({ t: 'R', x, y: lv + r, z, ball: r, vol: 4.19 * r * r * r / (U * U * U), parts: [{ o: [0, 0, 0], h: [r, r, r] }] });
  // 吊り鐘。上の部材（top の高さ）から、長さ len の綱で吊る。撃つと振り子のように揺れて、まわりに当たる。
  const hang = (out, x, top, z = 0, len = 0.3, w = 0.36) => box(out, 'H', x, top - len - w, z, w, w, w, { pins: [[x, top, z]], pinStr: 3000 });
  // 2つの屋根の間に渡す板。両端を屋根の横に留める。
  const span = (out, xa, xb, top, z = 0, d = 0.6) => box(out, 'w', (xa + xb) / 2, top - SLAB, z, xb - xa, SLAB, d);
  // 石を積んだ山。
  const pile = (out, x, rows, z = 0, w = 0.7, d = 1.0) => { for (let r = 0; r < rows; r++) box(out, 's', x, r * 0.4, z, r % 2 ? w - 0.06 : w, 0.4, d); return rows * 0.4; };

  // 櫓（やぐら）を組む。石垣を積み、その上に柱を立てて床板を渡し、階の数だけ重ねる。いちばん上は瓦屋根。
  // 柱と柱の間には、筋交いを入れるか、土壁を塗る。木の部材どうしは、触れている所をピンで留める（create）。
  // o：{ x0 左端の柱の位置, bays 横の部屋の数, deep 奥行きの部屋の数, zc 奥行きの中心, stories 階の数, lv0 立てる高さ, base 石垣の段数,
  //      open 上にまだ載せるので屋根にしない, post(階, 横, 奥) 柱の素材,
  //      face(階, 横)・back(階, 横)・left(階, 奥)・right(階, 奥)：'m' 土壁、1 か -1 筋交い（向き） }
  const BAY = 1.0, POST = 0.2, ROOM = 0.8, SLAB = 0.15, STORY = ROOM + SLAB, EAVE = 0.1, STONE = 0.3, BR = 0.09;
  function brace(out, x, lv, z, dir, plane) {
    const w = BAY - POST - 0.16, h = ROOM - 0.16, len = Math.hypot(w, h), ang = Math.atan2(h, w) * dir, cy = lv + ROOM / 2;
    const ends = plane === 'x' ? [[x - w / 2, cy - h / 2 * dir, z], [x + w / 2, cy + h / 2 * dir, z]] : [[x, cy - h / 2 * dir, z - w / 2], [x, cy + h / 2 * dir, z + w / 2]];
    if (plane === 'x') box(out, 'w', x, cy - BR / 2, z, len, BR, BR, { rot: [[0, 0, 1], ang], pins: ends, bb: [w / 2 + BR, h / 2 + BR, BR / 2] });
    else box(out, 'w', x, cy - BR / 2, z, BR, BR, len, { rot: [[1, 0, 0], -ang], pins: ends, bb: [BR / 2, h / 2 + BR, w / 2 + BR] });
  }
  function tower(out, o) {
    const deep = o.deep || 1, zc = o.zc || 0, z0 = zc - deep * BAY / 2, zf = z0 + deep * BAY, x1 = o.x0 + o.bays * BAY, D = deep * BAY + POST + 2 * EAVE;
    let lv0 = o.lv0 || 0;
    for (let r = 0; r < (o.base || 0); r++) {                           // 石垣。段ごとに継ぎ目をずらして積む
      const a = o.x0 - POST / 2 - EAVE, w = x1 - o.x0 + POST + 2 * EAVE, n = o.bays, cuts = [0];
      if (r % 2) for (let i = 0; i < n; i++) cuts.push((i + 0.5) / n); else for (let i = 1; i < n; i++) cuts.push(i / n);
      cuts.push(1);
      for (let i = 0; i + 1 < cuts.length; i++) box(out, 's', a + w * (cuts[i] + cuts[i + 1]) / 2, lv0, zc, w * (cuts[i + 1] - cuts[i]), STONE, D);
      lv0 += STONE;
    }
    const fill = (k, f, x, z, plane) => {
      const lv = lv0 + f * STORY;
      if (k === 'm') box(out, 'm', x, lv + 0.01, z, plane === 'x' ? BAY - POST - 0.02 : 0.1, ROOM - 0.02, plane === 'x' ? 0.1 : BAY - POST - 0.02);
      else if (k) brace(out, x, lv, z, k, plane);
    };
    for (let f = 0; f < o.stories; f++) {
      const lv = lv0 + f * STORY, roof = f === o.stories - 1 && !o.open, slab = i => o.floor ? o.floor(f, i) : roof ? 'r' : 'w';
      for (let i = 0; i <= o.bays; i++) for (let j = 0; j <= deep; j++) {     // 床のない階の柱は、上の階の柱まで届かせる
        const t = o.post ? o.post(f, i, j) : 'w', on = slab(Math.min(i, o.bays - 1)) || slab(Math.max(i - 1, 0));
        if (t) box(out, t, o.x0 + i * BAY, lv, z0 + j * BAY, POST, on ? ROOM : STORY, POST);
      }
      for (let i = 0; i < o.bays; i++) {                                // 床板は、横の部屋ごとに1枚。柱より少し外まで張り出す
        const a = o.x0 + i * BAY - (i === 0 ? POST / 2 + EAVE : 0), b = o.x0 + (i + 1) * BAY + (i === o.bays - 1 ? POST / 2 + EAVE : 0);
        const t = slab(i);
        if (t) box(out, t, (a + b) / 2, lv + ROOM, zc, b - a, SLAB, D);
        else for (const z of [z0, zf]) box(out, 'w', o.x0 + (i + 0.5) * BAY, lv + ROOM - 0.02, z, BAY - POST, 0.14, 0.14, { thin: true });   // 床のない階は、梁でつなぐ
        if (o.face) fill(o.face(f, i), f, o.x0 + (i + 0.5) * BAY, zf, 'x');
        if (o.back) fill(o.back(f, i), f, o.x0 + (i + 0.5) * BAY, z0, 'x');
      }
      for (let j = 0; j < deep; j++) { if (o.left) fill(o.left(f, j), f, o.x0, z0 + (j + 0.5) * BAY, 'z'); if (o.right) fill(o.right(f, j), f, x1, z0 + (j + 0.5) * BAY, 'z'); }
    }
    return lv0 + o.stories * STORY;
  }

  // 土塀。柱の間に土壁を塗り、瓦をのせる。
  function fence(out, xa, xb, lv, z) {
    for (const x of [xa, xb]) box(out, 'w', x, lv, z, POST, 0.6, POST);
    box(out, 'm', (xa + xb) / 2, lv + 0.01, z, xb - xa - POST - 0.02, 0.58, 0.1);
    box(out, 'r', (xa + xb) / 2, lv + 0.6, z, xb - xa + POST + 0.1, 0.1, 0.36);
  }

  // 守りの一覧。砦から本丸まで。台はどの面も1つ。
  const CASTLE = '松城', CASTLES = ['松城', '赤神城', '東埠頭城', '宵闇城'];
  const table = (hx, hz) => [{ x: 0, y: TY, z: 0, hx, hz }];
  const STAGES = [
    (() => {                                       // 浜の砦：物見櫓。筋交いで固めた高い脚の上に、見張り台と屋根
      const b = [];
      tower(b, { x0: -0.5, bays: 1, stories: 3, floor: f => f === 0 ? 0 : f === 1 ? 'w' : 'r', face: f => f === 0 ? 1 : f === 1 ? -1 : 0, back: f => f === 0 ? -1 : 0, left: f => f === 0 ? 1 : 0, right: f => f === 0 ? -1 : 0 });
      return { name: '浜の砦', balls: 5, par: 2, tables: table(1.0, 0.95), blocks: b, shields: [] };
    })(),
    (() => {                                       // 竹林の砦：鉄の柱の門と、左右の土塀。塀の裏に石の段
      const b = [];
      tower(b, { x0: -0.5, bays: 1, stories: 1, post: () => 'i' });
      fence(b, -1.6, -0.75, 0, 0.5); fence(b, 0.75, 1.6, 0, 0.5);
      box(b, 's', -1.2, 0, -0.25, 0.8, STONE, 0.7); box(b, 's', 1.2, 0, -0.25, 0.8, STONE, 0.7); box(b, 'k', 1.2, STONE, -0.25);
      return { name: '竹林の砦', balls: 6, par: 3, tables: table(1.9, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 峠の関：土壁の長屋。右の端に物見の2階。部屋に火薬箱
      const b = [];
      const lv = tower(b, { x0: -1.5, bays: 3, stories: 1, base: 1, floor: (f, i) => i === 2 ? 'w' : 'r', face: (f, i) => i === 1 ? 0 : 'm', left: () => 'm', right: () => 'm' });
      tower(b, { x0: 0.5, bays: 1, stories: 1, lv0: lv, face: () => -1 });
      box(b, 'b', -1, STONE); box(b, 'b', 1, STONE); box(b, 'k', -0.5, lv);
      return { name: '峠の関', balls: 7, par: 4, tables: table(2.0, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 大手門：櫓門。鉄の柱の門の上に、土壁の渡り櫓。両脇に石垣
      const b = [];
      const lv = tower(b, { x0: -1, bays: 2, stories: 1, open: true, post: () => 'i' });
      const top = tower(b, { x0: -1, bays: 2, stories: 1, lv0: lv, face: () => 'm', left: () => 'm', right: () => 'm' });
      for (const x of [-1.75, 1.75]) for (let r = 0; r < 3; r++) box(b, 's', x + (r % 2 ? 0.04 : -0.04) * Math.sign(x), r * 0.4, 0, 0.7, 0.4, 1.2);
      box(b, 'b', -0.5, lv); box(b, 'k', 0.5, lv); daru(b, 0, top);
      return { name: '大手門', balls: 9, par: 6, tables: table(2.3, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 堀の橋：石垣を2段積んだ左右の櫓に、木の橋を渡す
      const b = [];
      for (const x0 of [-2, 1]) tower(b, { x0, bays: 1, stories: 2, base: 2, face: f => f === 0 ? 'm' : (x0 < 0 ? 1 : -1) });
      box(b, 'w', 0, 2 * STONE + ROOM, 0, 1.6, SLAB, 0.8); box(b, 'b', 0, 2 * STONE + STORY); box(b, 'k', -0.5, 2 * STONE + STORY); box(b, 'k', 0.5, 2 * STONE + STORY);
      return { name: '堀の橋', balls: 7, par: 4, tables: table(2.5, 1.0), blocks: b, shields: [] };
    })(),
    (() => {                                       // 二の丸：二重櫓。広い1階の屋根の上に、細い2階と3階。速い盾が1枚
      const b = [];
      const lv = tower(b, { x0: -1, bays: 2, deep: 2, stories: 1, base: 1, floor: () => 'r', face: (f, i) => i ? -1 : 'm', left: (f, j) => j ? 1 : 0, right: (f, j) => j ? 'm' : 0 });
      tower(b, { x0: -0.5, bays: 1, stories: 2, lv0: lv, face: f => f === 0 ? 'm' : 0, left: f => f ? 1 : 0, right: f => f ? -1 : 0 });
      box(b, 'b', 0.5, STONE, -0.5); box(b, 'k', -0.5, STONE, -0.5);
      return { name: '二の丸', balls: 8, par: 5, tables: table(1.5, 1.5), blocks: b,
        shields: [{ y: TY + 1.9, z: 3.4, amp: 2.3, per: 3.2, ph: 0.6, hx: 0.45, hy: 0.5 }] };
    })(),
    (() => {                                       // 火薬蔵：四方を土壁で塗った蔵。3部屋の2階建て。部屋ごとに火薬箱。盾が2枚
      const b = [];
      tower(b, { x0: -1.5, bays: 3, stories: 2, base: 1, face: (f, i) => f === 0 && i === 1 ? 0 : 'm', back: () => 'm', left: () => 'm', right: () => 'm' });
      box(b, 'b', -1, STONE); box(b, 'b', 1, STONE + STORY); box(b, 'k', 0, STONE + STORY);
      return { name: '火薬蔵', balls: 8, par: 5, tables: table(2.0, 1.0), blocks: b,
        shields: [{ y: TY + 1.0, z: 2.9, amp: 1.9, per: 4.2, ph: 0, hx: 0.5, hy: 0.5 }, { y: TY + 2.2, z: 2.9, amp: 1.9, per: 3.4, ph: 2.1, hx: 0.5, hy: 0.5 }] };
    })(),
    (() => {                                       // 本丸：天守。石垣2段の上に、階ごとに細くなる三重。各階に瓦の屋根。芯の柱は鉄。盾が2枚
      const b = [];
      const l1 = tower(b, { x0: -1.5, bays: 3, deep: 2, stories: 1, base: 2, floor: () => 'r', post: (f, i, j) => (i === 1 || i === 2) && j === 1 ? 'i' : 'w', face: (f, i) => i === 1 ? 0 : 'm', left: (f, j) => j ? 1 : 0, right: (f, j) => j ? -1 : 0 });
      const l2 = tower(b, { x0: -1, bays: 2, stories: 1, lv0: l1, floor: () => 'r', face: (f, i) => i ? -1 : 'm' });
      const l3 = tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: l2, face: () => 'm' });
      box(b, 'b', -1, 2 * STONE, -0.5); box(b, 'b', 0.5, l1); daru(b, 0, l3);
      return { name: '本丸', balls: 10, par: 7, tables: table(2.0, 1.5), blocks: b,
        shields: [{ y: TY + 1.4, z: 3.4, amp: 2.3, per: 4.4, ph: 0, hx: 0.5, hy: 0.5 }, { y: TY + 3.0, z: 3.4, amp: 1.9, per: 3.3, ph: 1.6, hx: 0.5, hy: 0.5 }] };
    })()
  ];

  // ---- 赤神城：山の城。高い石垣と大岩、吊り鐘 ----
  const mk = (name, tab, build, shields = []) => { const b = []; build(b); return { name, balls: 12, par: 8, tables: table(tab[0], tab[1]), blocks: b, shields }; };
  const sh = (y, z, amp, per, ph) => ({ y: TY + y, z, amp, per, ph, hx: 0.5, hy: 0.5 });
  STAGES.push(
    mk('登り口', [2.0, 1.0], b => {                  // 高い石垣の上の小屋に大岩。左右に土塀
      const top = tower(b, { x0: -0.5, bays: 1, stories: 1, base: 3, face: () => 1 });
      rock(b, 0, top); fence(b, -1.7, -0.9, 0, 0.4); fence(b, 0.9, 1.7, 0, 0.4);
    }),
    mk('岩棚', [2.2, 1.0], b => {                    // 高さの違う石の山を、板でつなぐ。山の上に大岩
      const hs = [2, 4, 3].map((n, i) => pile(b, [-1.6, 0, 1.6][i], n));
      box(b, 'w', -1.15, hs[0], 0, 1.5, SLAB, 0.7); box(b, 'w', 1.15, hs[2], 0, 1.5, SLAB, 0.7);
      rock(b, 0, hs[1]); rock(b, -1.6, hs[0] + SLAB, 0, 0.26); box(b, 'k', 1.6, hs[2] + SLAB);
    }),
    mk('赤神大橋', [2.5, 1.0], b => {                // 石垣3段の櫓2つに、長い橋。橋の下に吊り鐘
      for (const x0 of [-2.2, 1.2]) tower(b, { x0, bays: 1, stories: 1, base: 3, face: () => (x0 < 0 ? 1 : -1) });
      const lv = 3 * STONE + ROOM;
      box(b, 'w', -0.5, lv, 0, 1.0, SLAB, 0.8); box(b, 'w', 0.5, lv, 0, 1.0, SLAB, 0.8); box(b, 'i', 0, 0, 0, POST, lv, POST);
      hang(b, -0.5, lv, 0, 0.5); hang(b, 0.5, lv, 0, 0.5); box(b, 'b', 0, lv + SLAB);
    }),
    mk('鐘つき堂', [2.0, 1.0], b => {                // 吹き抜けの高い堂に、長い綱の鐘。両脇に土壁の小屋
      const top = tower(b, { x0: -0.5, bays: 1, stories: 2, base: 2, floor: f => f ? 'r' : 0 });
      hang(b, 0, top - SLAB, 0, 0.75, 0.44);
      for (const x0 of [-1.8, 0.8]) tower(b, { x0, bays: 1, stories: 1, face: () => 'm', left: () => (x0 < 0 ? 'm' : 0), right: () => (x0 < 0 ? 0 : 'm') });
    }),
    mk('兵糧蔵', [1.8, 1.0], b => {                  // 土壁の蔵。屋根に大岩。盾が1枚
      const top = tower(b, { x0: -1, bays: 2, stories: 2, base: 1, face: (f, i) => f === 0 && i === 0 ? 0 : 'm', back: () => 'm', left: () => 'm', right: () => 'm' });
      box(b, 'b', 0.5, STONE); box(b, 'k', -0.5, STONE + STORY); rock(b, 0.6, top); rock(b, -0.6, top, 0, 0.26);
    }, [sh(1.6, 3.2, 2.0, 3.6, 0.4)]),
    mk('二の曲輪', [2.5, 1.0], b => {                // 横に長い櫓の両端に小さな櫓。その間に板を渡して鐘を吊る
      const lv = tower(b, { x0: -2, bays: 4, stories: 1, base: 1, floor: () => 'w', face: (f, i) => i % 2 ? 'm' : (i ? -1 : 1) });
      let top = 0; for (const x0 of [-2, 1]) top = tower(b, { x0, bays: 1, stories: 1, lv0: lv, face: () => 'm' });
      span(b, -0.8, 0.8, top); hang(b, 0, top - SLAB, 0, 0.3); box(b, 'b', -0.5, STONE); box(b, 'k', 0.5, STONE);
    }, [sh(2.2, 3.2, 2.2, 3.8, 1.0)]),
    mk('隠し砦', [1.6, 1.5], b => {                  // 奥行きのある2階建て。芯は鉄。屋根に大岩が2つ。盾が2枚
      const top = tower(b, { x0: -1, bays: 2, deep: 2, stories: 2, base: 2, post: (f, i, j) => i === 1 && j === 1 ? 'i' : 'w', face: (f, i) => f ? 'm' : (i ? -1 : 1), left: (f, j) => j ? 'm' : 0, right: (f, j) => j ? 0 : 'm' });
      rock(b, -0.6, top, 0.5); rock(b, 0.6, top, -0.5); box(b, 'b', -0.5, 2 * STONE, -0.5); box(b, 'b', 0.5, 2 * STONE + STORY, 0.5);
    }, [sh(1.3, 3.4, 1.9, 4.0, 0), sh(2.6, 3.4, 1.9, 3.2, 1.8)]),
    mk('赤神本丸', [2.0, 1.5], b => {                // 石垣3段の上の三重。いちばん上に大岩。2階の軒に鐘
      const l1 = tower(b, { x0: -1.5, bays: 3, deep: 2, stories: 1, base: 3, floor: () => 'r', post: (f, i, j) => (i === 1 || i === 2) && j === 1 ? 'i' : 'w', face: (f, i) => i === 1 ? 0 : 'm', left: (f, j) => j ? -1 : 0, right: (f, j) => j ? 1 : 0 });
      const l2 = tower(b, { x0: -1, bays: 2, stories: 1, lv0: l1, floor: () => 'r', face: (f, i) => i ? 'm' : 1 });
      const l3 = tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: l2, face: () => 'm' });
      rock(b, 0, l3); span(b, 1.2, 2.0, l2); hang(b, 1.78, l2 - SLAB, 0, 0.2, 0.3); span(b, -2.0, -1.2, l2); hang(b, -1.78, l2 - SLAB, 0, 0.2, 0.3);
      box(b, 'b', 1, 3 * STONE, -0.5); box(b, 'b', -0.5, l1);
    }, [sh(1.6, 3.4, 2.3, 4.2, 0), sh(3.2, 3.4, 1.9, 3.1, 1.4)])
  );
  // ---- 東埠頭城：海の城。吊り荷と、水瓶に載せた足場 ----
  STAGES.push(
    mk('船着き場', [2.0, 1.0], b => {                // 桟橋の上に、荷を吊るやぐら
      const lv = tower(b, { x0: -1.5, bays: 3, stories: 1, floor: () => 'w', face: (f, i) => i === 1 ? 0 : (i ? -1 : 1) });
      const top = tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: lv, floor: () => 'w' });
      hang(b, 0, top - SLAB, 0, 0.3); box(b, 'k', -1, 0);
    }),
    mk('荷揚げ場', [2.5, 1.0], b => {                // 2つのやぐらに板を渡し、荷を2つ吊る。下に木箱と火薬箱
      let top = 0; for (const x0 of [-2.2, 1.2]) top = tower(b, { x0, bays: 1, stories: 2, floor: f => f ? 'w' : 0, face: f => f ? 0 : (x0 < 0 ? 1 : -1) });
      span(b, -1.0, 1.0, top, 0, 0.7); hang(b, -0.5, top - SLAB, 0, 0.55); hang(b, 0.5, top - SLAB, 0, 0.3);
      box(b, 'w', -0.25, 0); box(b, 'w', 0.25, 0); box(b, 'b', 0, U);
    }),
    mk('番所', [2.0, 1.0], b => {                    // 水瓶に載せた板の上に、土壁の長屋
      for (const x of [-1.2, 0, 1.2]) box(b, 'k', x, 0);
      box(b, 'w', 0, U, 0, 3.2, SLAB, 0.9);
      const lv = tower(b, { x0: -1, bays: 2, stories: 1, lv0: U + SLAB, floor: (f, i) => i ? 'r' : 'w', face: (f, i) => i ? 'm' : 0, right: () => 'm' });
      tower(b, { x0: -1, bays: 1, stories: 1, lv0: lv, face: () => 1 });
    }),
    mk('水門', [2.3, 1.0], b => {                    // 鉄の柱の門に、土壁の渡り櫓。門の中に荷を吊る
      const lv = tower(b, { x0: -1, bays: 2, stories: 1, open: true, post: () => 'i' });
      const top = tower(b, { x0: -1, bays: 2, stories: 1, lv0: lv, face: () => 'm', left: () => 'm', right: () => 'm' });
      hang(b, -0.5, lv - SLAB, 0, 0.2); hang(b, 0.5, lv - SLAB, 0, 0.2);
      for (const x of [-1.8, 1.8]) pile(b, x, 2, 0, 0.7, 1.2);
      box(b, 'b', 0.5, lv); box(b, 'k', -0.5, lv); rock(b, 0, top, 0, 0.26);
    }),
    mk('灯明台', [2.0, 1.0], b => {                  // 細くて高い台。まわりに土塀。盾が1枚
      tower(b, { x0: -0.5, bays: 1, stories: 3, base: 2, face: f => f === 1 ? 'm' : (f ? 0 : 1), left: f => f === 0 ? -1 : 0, right: f => f === 2 ? 0 : 1 });
      fence(b, -1.8, -0.9, 0, 0.3); fence(b, 0.9, 1.8, 0, 0.3); box(b, 'b', 0, 2 * STONE + STORY); box(b, 'k', -1.35, 0, -0.4); box(b, 'k', 1.35, 0, -0.4);
    }, [sh(2.4, 3.2, 2.0, 3.4, 0.8)]),
    mk('船蔵', [2.0, 1.5], b => {                    // 奥行きのある蔵。前が開いている。屋根に、荷を吊るやぐら。盾が1枚
      const lv = tower(b, { x0: -1.5, bays: 3, deep: 2, stories: 1, floor: (f, i) => i === 1 ? 'w' : 'r', left: () => 'm', right: () => 'm', back: (f, i) => i === 1 ? 0 : 'm' });
      const top = tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: lv, floor: () => 'w' });
      hang(b, 0, top - SLAB, 0, 0.3); box(b, 'k', -1, 0, -0.5); box(b, 'b', 1, 0, -0.5); box(b, 'w', 0, 0, 0.5, 0.7, 0.3, 0.5);
    }, [sh(1.3, 3.4, 2.2, 3.6, 0.3)]),
    mk('潮見櫓', [2.5, 1.0], b => {                  // 3つの櫓を板でつなぎ、板の下に荷を吊る。盾が2枚
      let side = 0; for (const x0 of [-2.3, 1.3]) side = tower(b, { x0, bays: 1, stories: 2, base: 1, face: f => f ? (x0 < 0 ? 1 : -1) : 'm' });
      const mid = tower(b, { x0: -0.5, bays: 1, stories: 2, base: 1, floor: () => 'w', face: f => f ? 0 : 'm' });
      span(b, -1.1, -0.7, side, 0, 0.7); span(b, 0.7, 1.1, side, 0, 0.7);
      tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: mid, face: () => 'm' });
      hang(b, -0.9, side - SLAB, 0, 0.5, 0.3); hang(b, 0.9, side - SLAB, 0, 0.5, 0.3); box(b, 'b', 0, STONE + STORY);
    }, [sh(1.4, 3.2, 2.3, 4.0, 0), sh(2.8, 3.2, 2.0, 3.0, 2.0)]),
    mk('東埠頭本丸', [2.5, 1.5], b => {              // 水瓶に載せた広い板の上の三重。2階の両側に荷を吊る。盾が2枚
      for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-0.5, 0.5]) box(b, x === -0.5 || x === 0.5 ? 's' : 'k', x, 0, z);
      box(b, 'w', 0, U, 0, 3.6, SLAB, 1.6);
      const l1 = tower(b, { x0: -1.5, bays: 3, stories: 1, lv0: U + SLAB, floor: () => 'r', face: (f, i) => i === 1 ? 0 : 'm', left: () => 1, right: () => -1 });
      const l2 = tower(b, { x0: -1, bays: 2, stories: 1, lv0: l1, floor: () => 'r', face: (f, i) => i ? 'm' : 0 });
      tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: l2, face: () => 'm' });
      span(b, 1.2, 2.0, l2); hang(b, 1.78, l2 - SLAB, 0, 0.2, 0.3); span(b, -2.0, -1.2, l2); hang(b, -1.78, l2 - SLAB, 0, 0.2, 0.3);
      box(b, 'b', 0, U + SLAB); box(b, 'b', 0.5, l1);
    }, [sh(1.5, 3.4, 2.4, 4.4, 0), sh(3.0, 3.4, 2.0, 3.3, 1.6)])
  );
  // ---- 宵闇城：最後の城。これまでの仕掛けがすべて出る ----
  STAGES.push(
    mk('外堀の柵', [2.2, 1.2], b => {                // 奥へずらして並べた土塀。裏の石段に大岩
      fence(b, -1.9, -0.9, 0, 0.7); fence(b, -0.5, 0.5, 0, 0.2); fence(b, 0.9, 1.9, 0, 0.7);
      const h = pile(b, 0, 3, -0.6, 1.2, 0.8); rock(b, 0, h, -0.6); pile(b, -1.4, 1, -0.3, 0.8, 0.8); pile(b, 1.4, 1, -0.3, 0.8, 0.8);
    }),
    mk('太鼓櫓', [1.8, 1.0], b => {                  // 3階建て。吹き抜けの2階に太鼓の代わりの鐘
      const top = tower(b, { x0: -0.5, bays: 1, stories: 3, base: 1, floor: f => f === 1 ? 0 : (f ? 'r' : 'w'), face: f => f === 0 ? 'm' : 0, left: f => f === 0 ? 'm' : 0, right: f => f === 0 ? 'm' : 0 });
      hang(b, 0, top - SLAB, 0, 0.8, 0.44); fence(b, -1.6, -0.9, 0, 0.3); fence(b, 0.9, 1.6, 0, 0.3); box(b, 'b', 0, STONE);
    }),
    mk('枡形門', [2.3, 1.5], b => {                  // 手前に鉄の門、左の奥に土壁の櫓。盾が1枚
      const lv = tower(b, { x0: -0.5, bays: 2, zc: 0.6, stories: 1, post: () => 'i', floor: () => 'r' });
      tower(b, { x0: -2, bays: 1, deep: 2, zc: -0.2, stories: 2, base: 1, face: () => 'm', right: (f, j) => j ? 'm' : 0 });
      rock(b, 0.5, lv, 0.6); box(b, 'k', 1.9, 0, -0.6); box(b, 's', 1.2, 0, -0.7, 0.9, STONE, 0.9);
    }, [sh(1.5, 3.6, 2.2, 3.7, 0.5)]),
    mk('狭間の塀', [2.5, 1.0], b => {                // 横に長い2階建ての塀。土壁と筋交いが交互。盾が1枚
      const top = tower(b, { x0: -2, bays: 4, stories: 2, base: 1, face: (f, i) => (f + i) % 2 ? 'm' : ((i % 2) ? -1 : 1), left: () => 'm', right: () => 'm' });
      box(b, 'b', -1.5, STONE); box(b, 'b', 1.5, STONE + STORY); box(b, 'k', 0.5, STONE + STORY); rock(b, -0.5, top);
    }, [sh(1.7, 3.2, 2.3, 3.9, 0.2)]),
    mk('月見櫓', [2.0, 1.0], b => {                  // 水瓶と石に載せた板の上の2階建て。屋根に大岩。盾が2枚
      for (const x of [-1.2, 1.2]) box(b, 'k', x, 0); box(b, 's', 0, 0);
      box(b, 'w', 0, U, 0, 3.0, SLAB, 0.9);
      const top = tower(b, { x0: -1, bays: 2, stories: 2, lv0: U + SLAB, floor: (f, i) => f ? 'r' : 'w', face: (f, i) => f ? (i ? 'm' : 0) : (i ? -1 : 'm') });
      rock(b, -0.5, top); box(b, 'b', 0.5, U + SLAB);
    }, [sh(1.2, 3.2, 2.0, 4.1, 0), sh(2.6, 3.2, 2.0, 3.2, 1.2)]),
    mk('武者走り', [2.5, 1.0], b => {                // 2つの櫓を、上下2本の橋でつなぐ。橋の下に鐘。屋根に大岩。盾が2枚
      let top = 0; for (const x0 of [-2.3, 1.3]) top = tower(b, { x0, bays: 1, stories: 3, base: 1, face: f => f === 1 ? 'm' : (x0 < 0 ? 1 : -1) });
      const mid = STONE + STORY + ROOM;
      box(b, 'w', 0, mid, 0, 2.2, SLAB, 0.7); span(b, -1.1, 1.1, top, 0, 0.7);
      hang(b, 0, top - SLAB, 0, 0.2, 0.3); hang(b, -0.6, mid, 0, 0.5, 0.3); hang(b, 0.6, mid, 0, 0.5, 0.3);
      rock(b, -1.8, top); rock(b, 1.8, top); box(b, 'b', -0.7, mid + SLAB); box(b, 'k', 0.7, mid + SLAB);
    }, [sh(1.4, 3.2, 2.3, 4.2, 0), sh(3.0, 3.2, 2.0, 3.1, 1.7)]),
    mk('小天守', [1.6, 1.5], b => {                  // 奥行きのある3階建て。芯は鉄。吹き抜けに鐘。盾が2枚
      const top = tower(b, { x0: -1, bays: 2, deep: 2, stories: 3, base: 2, post: (f, i, j) => i === 1 && j === 1 ? 'i' : 'w', floor: (f, i) => f === 2 ? 'r' : (f === 1 && i === 0 ? 0 : 'w'),
        face: (f, i) => f === 0 ? 'm' : (f === 2 && i ? 'm' : 0), left: (f, j) => f === 0 || j ? 'm' : 0, right: (f, j) => f === 1 ? 0 : (j ? 1 : -1) });
      hang(b, -0.5, top - SLAB, 0.5, 0.7); box(b, 'b', 0.5, 2 * STONE, 0.5); box(b, 'b', -0.5, 2 * STONE + STORY, -0.5); box(b, 'k', 0.5, 2 * STONE + STORY, 0.5);
    }, [sh(1.6, 3.4, 1.9, 4.0, 0), sh(3.2, 3.4, 1.9, 3.0, 1.5)]),
    mk('大天守', [2.0, 1.5], b => {                  // 石垣2段の上の四重。大岩、鐘、火薬箱、だるま。盾が3枚
      const l1 = tower(b, { x0: -1.5, bays: 3, deep: 2, stories: 1, base: 2, floor: () => 'r', post: (f, i, j) => (i === 1 || i === 2) && j === 1 ? 'i' : 'w', face: (f, i) => i === 1 ? 0 : 'm', left: (f, j) => j ? 1 : 'm', right: (f, j) => j ? -1 : 'm' });
      const l2 = tower(b, { x0: -1.5, bays: 3, stories: 1, lv0: l1, floor: (f, i) => i === 1 ? 'w' : 'r', face: (f, i) => i === 1 ? 'm' : (i ? -1 : 1) });
      const l3 = tower(b, { x0: -1, bays: 2, stories: 1, lv0: l2, floor: () => 'r', face: (f, i) => i ? 0 : 'm' });
      const l4 = tower(b, { x0: -0.5, bays: 1, stories: 1, lv0: l3, face: () => 'm' });
      daru(b, 0, l4); rock(b, -1.2, l2, 0, 0.26); rock(b, 1.2, l2, 0, 0.26); hang(b, 0.5, l3 - SLAB, 0, 0.3); hang(b, -0.5, l2 - SLAB, 0, 0.3);
      box(b, 'b', -1, 2 * STONE, -0.5); box(b, 'b', 1, l1); box(b, 'k', 0, 2 * STONE, 0.5);
    }, [sh(1.2, 3.4, 2.3, 4.6, 0), sh(2.8, 3.4, 2.1, 3.4, 1.6), sh(4.3, 3.4, 1.6, 2.8, 0.7)])
  );
  STAGES.forEach((S, i) => { S.castle = i >> 3; });

  // 侍の立つ場所を決める。ブロックの上か、屋根のある台の上で、まわりが空いている所から、離れ合うように選ぶ。
  function place(S, n) {
    const B = [];                                                   // すべての箱（中心と半分の大きさ）
    for (const q of S.blocks) for (const p of q.parts) B.push({ t: q.rot || q.thin ? 'x' : q.t, c: [q.x + p.o[0], q.y + p.o[1], q.z + p.o[2]], h: q.bb || p.h });
    const T = S.tables[0];
    const free = (x, lv, z) => Math.abs(x - T.x) < T.hx - 0.2 && Math.abs(z - T.z) < T.hz - 0.2 && !B.some(b => Math.abs(b.c[0] - x) < b.h[0] + FOE.hx - 0.01 && Math.abs(b.c[2] - z) < b.h[2] + FOE.hz - 0.01 && Math.abs(b.c[1] - (lv + FOE.hy)) < b.h[1] + FOE.hy - 0.01);
    const roof = (x, lv, z) => B.some(b => Math.abs(b.c[0] - x) < b.h[0] && Math.abs(b.c[2] - z) < b.h[2] && b.c[1] - b.h[1] >= lv + 2 * FOE.hy - 0.01 && b.c[1] - b.h[1] < lv + 1.6);
    const C = [], add = (x, lv, z) => { if (free(x, lv, z) && !C.some(c => Math.abs(c.x - x) < 0.05 && Math.abs(c.lv - lv) < 0.05 && Math.abs(c.z - z) < 0.05)) C.push({ x, lv, z, roof: roof(x, lv, z) }); };
    const cells = h => h > 0.3 ? Math.round(h * 4) : 1;                // 広い面は、0.5 ごとに候補を置く
    for (const b of B) if (!'bDmxRH'.includes(b.t)) { const kx = cells(b.h[0]), kz = cells(b.h[2]); for (let i = 0; i < kx; i++) for (let j = 0; j < kz; j++) add(b.c[0] - b.h[0] + (i + 0.5) * b.h[0] * 2 / kx, b.c[1] + b.h[1], b.c[2] - b.h[2] + (j + 0.5) * b.h[2] * 2 / kz); }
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
    const s = { stage, world, t: 0, cd: 0, phase: 'play', endT: 0, ballsLeft: S.balls, shots: 0, last: 0, score: 0, off: 0, total: S.blocks.length, blocks: [], balls: [], shields: [], chain: 0, calm: 0, emptyT: 0, passT: 0, perfect: false, foes: [], down: 0, hurt: [], ev: [], boom: [], crack: [], crumble: [], joints: [] };
    const ground = new C.Body({ mass: 0, shape: new C.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
    let tabB = null;
    for (const t of S.tables) { const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(t.hx, 0.12, t.hz)), position: new C.Vec3(t.x, t.y - 0.12, t.z) }); world.addBody(b); tabB = b; }
    S.blocks.forEach((q, i) => {
      const b = new C.Body({ mass: MASS[q.t] * q.vol, position: new C.Vec3(q.x, TY + (q.dy || 0) + q.y, q.z), linearDamping: 0.02, angularDamping: 0.06 });
      if (q.ball) b.addShape(new C.Sphere(q.ball)); else for (const p of q.parts) b.addShape(new C.Box(new C.Vec3(p.h[0], p.h[1], p.h[2])), new C.Vec3(p.o[0], p.o[1], p.o[2]));
      if (q.rot) b.quaternion.setFromAxisAngle(new C.Vec3(...q.rot[0]), q.rot[1]);
      b.allowSleep = true; b.sleepSpeedLimit = 0.18; b.sleepTimeLimit = 0.5; world.addBody(b); b.sleep();
      const tab = S.tables.reduce((a, t) => Math.abs(t.x - q.x) < Math.abs(a.x - q.x) ? t : a);
      const e = { b, t: q.t, parts: q.parts, tab, still: 0, rest: 0, jn: 0, off: false, gone: false, ty: TY + (q.dy || 0), id: i, q, p0: b.position.clone(), q0: b.quaternion.clone() }; s.blocks.push(e);
      b.addEventListener('collide', ev => {
        const v = Math.abs(ev.contact.getImpactVelocityAlongNormal()), ball = ev.body.isBall;
        if (q.t === 'b' && !e.gone && (ball ? v > 3 : v > 7) && !s.boom.includes(e)) s.boom.push(e);
        if (q.t === 'k' && !e.gone && (ball ? v > 3 : v > 9) && !s.crack.includes(e)) s.crack.push(e);
        if ((ev.body === ground || (q.t === 'm' && (ball ? v > 3 : v > 6))) && !e.gone && !s.crumble.includes(e)) s.crumble.push(e);
        if (v > 2.2) s.ev.push(['hit', q.t, Math.min(1, v / 14), b.position.x, b.position.y, b.position.z, ball ? 1 : 0]);
      });
    });
    // ピンで留める。木・瓦・土壁・鉄の部材どうしと、それらが石垣や台に触れている所。筋交いは両端。
    const pin = (e, o, P, str) => {
      const W = new C.Vec3(P[0], P[1], P[2]), c = new C.PointToPointConstraint(e.b, e.b.pointToLocalFrame(W), o ? o.b : tabB, (o ? o.b : tabB).pointToLocalFrame(W));
      world.addConstraint(c); s.joints.push({ c, a: e, b: o, str, P }); e.jn++; if (o) o.jn++;
    };
    const lo = e => [0, 1, 2].map(k => [e.b.position.x, e.b.position.y, e.b.position.z][k] - e.parts[0].h[k]), hi = e => [0, 1, 2].map(k => [e.b.position.x, e.b.position.y, e.b.position.z][k] + e.parts[0].h[k]);
    const flat = s.blocks.filter(e => !e.q.rot);
    for (let i = 0; i < flat.length; i++) {
      const a = flat[i], la = lo(a), ha = hi(a);
      if (JOINT.includes(a.t) && Math.abs(la[1] - TY) < 0.03) pin(a, null, [a.b.position.x, TY, a.b.position.z], PIN[a.t]);
      for (let j = i + 1; j < flat.length; j++) {
        const b = flat[j]; if (!(JOINT.includes(a.t) || JOINT.includes(b.t)) || !((JOINT + 's').includes(a.t) && (JOINT + 's').includes(b.t))) continue;
        const lb = lo(b), hb = hi(b), l = [0, 1, 2].map(k => Math.max(la[k], lb[k])), h = [0, 1, 2].map(k => Math.min(ha[k], hb[k])), d = [0, 1, 2].map(k => h[k] - l[k]);
        const k = d.findIndex(v => Math.abs(v) < 0.03); if (k < 0 || d.some((v, n) => n !== k && v < 0.02)) continue;
        pin(a, b, [0, 1, 2].map(n => (l[n] + h[n]) / 2), Math.min(PIN[a.t], PIN[b.t]));
      }
    }
    for (const e of s.blocks) if (e.q.pins) for (const P0 of e.q.pins) {
      const P = [P0[0], TY + P0[1], P0[2]]; let best = null, bd = 1e9;
      for (const o of flat) if (JOINT.includes(o.t)) { const l = lo(o), h = hi(o), d = Math.hypot(...[0, 1, 2].map(k => Math.max(l[k] - P[k], 0, P[k] - h[k]))); if (d < bd) { bd = d; best = o; } }
      if (best && bd < 0.2) pin(e, best, P, e.q.pinStr || PIN.w);
    }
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
    for (let k = 0; k < SUB; k++) {
      s.world.step(DT / SUB);
      for (const j of s.joints) if (!j.cut) {                          // 力がかかりすぎたピンは外れる
        const E = j.c.equations, zz = j.a.b.sleepState === 2 && (!j.b || j.b.b.sleepState === 2), f = zz ? 0 : Math.hypot(E[0].multiplier, E[1].multiplier, E[2].multiplier), dead = j.a.gone || (j.b && j.b.gone);
        if (dead || f > j.str) {
          j.cut = true; s.world.removeConstraint(j.c); j.a.jn--; j.a.b.wakeUp(); if (j.b) { j.b.jn--; j.b.b.wakeUp(); }
          if (!dead) { const p = j.a.b.position; s.ev.push(['snap', j.a.t, p.x, p.y, p.z]); }
        }
        else if (j.b && (j.a.b.sleepState === 2) !== (j.b.b.sleepState === 2)) { const w = j.a.b.sleepState === 2 ? j.b.b : j.a.b; if (w.velocity.lengthSquared() + w.angularVelocity.lengthSquared() > 0.05) (w === j.a.b ? j.b.b : j.a.b).wakeUp(); }
      }
    }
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
    for (const e of s.blocks) if (!e.gone) {                         // 外れて動いた部材は、止まると崩れて消える。侍を隠したままにしない
      const p = e.b.position, q = e.b.quaternion, d = Math.abs(q.x * e.q0.x + q.y * e.q0.y + q.z * e.q0.z + q.w * e.q0.w);
      const moved = Math.hypot(p.x - e.p0.x, p.y - e.p0.y, p.z - e.p0.z) > 0.3 || 2 * Math.acos(Math.min(1, d)) > 0.42;
      const slow = e.b.sleepState === 2 || e.b.velocity.lengthSquared() + e.b.angularVelocity.lengthSquared() * 0.05 < 0.05;
      e.rest = moved && slow ? e.rest + 1 : 0;
      if (e.rest > 36) { if (e.t === 'b') s.boom.push(e); else if (e.t === 'k') s.crack.push(e); else s.crumble.push(e); }
    }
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

  // 足した24面の、手本の発数。弾はそれより3発多い。
  const PARS = [3, 3, 3, 5, 5, 5, 3, 4, 2, 3, 2, 4, 3, 6, 5, 4, 3, 3, 6, 4, 4, 3, 2, 5];
  PARS.forEach((n, i) => { STAGES[8 + i].par = n; STAGES[8 + i].balls = n + 3; });
  const Sim = { CASTLE, CASTLES, FOE, left: s => s.foes.length - s.down, DT, TY, U, MUZ, SPEED, G, STAGES, create, step, digest, blocked, path };
  if (typeof module !== 'undefined') module.exports = Sim; root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
