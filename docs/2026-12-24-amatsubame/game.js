// アマツバメ：進行、入力、場面の描画。ルールは sim.js、ポリゴン描画は render.js、音は sound.js。
{
  const $ = id => document.getElementById(id), { W, H, rgb, poly, mesh, box, spark, project } = R3;
  const g = $('c').getContext('2d'), img = g.createImageData(W, H), buf = new Uint32Array(img.data.buffer);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = Object.fromEntries(Object.entries({ white: '#f4f2ee', grey: '#9a9db0', dark: '#3c3f58', orange: '#f0782a', blue: '#3468c8', glass: '#62d4ee', red: '#e03a3c', yellow: '#ffd84a', violet: '#8a58c0', green: '#48c070', pink: '#ff70a0', flame: '#ffb030', steel: '#7c86a0' }).map(([k, v]) => [k, rgb(v)]));

  const AREAS = [
    { name: '海上都市', kind: 'sea', sky0: rgb('#2f63c0'), sky1: rgb('#ffe2b0'), fog: rgb('#f3dcb8'), hill: rgb('#a9b4cf'), g0: rgb('#1f7a92'), g1: rgb('#256f8a'), g2: rgb('#d8f4ee'), b: ['#e8dcc6', '#b9c4d8', '#e07a4a'] },
    { name: '夕焼け渓谷', kind: 'sand', sky0: rgb('#4c2f78'), sky1: rgb('#ff9a58'), fog: rgb('#ee9468'), hill: rgb('#a0506a'), g0: rgb('#b0603c'), g1: rgb('#a25636'), g2: rgb('#e8a868'), b: ['#b8643e', '#96503c', '#d89a5c'] },
    { name: '空中要塞', kind: 'metal', stars: true, sky0: rgb('#0c1020'), sky1: rgb('#3e6a72'), fog: rgb('#35585f'), g0: rgb('#3d4a58'), g1: rgb('#465566'), g2: rgb('#7fc4b0'), b: ['#74808e', '#5c6876', '#d8a83c'] },
    { name: '要塞中枢', kind: 'metal', stars: true, sky0: rgb('#1c0a18'), sky1: rgb('#8a3038'), fog: rgb('#6e2a34'), g0: rgb('#4a3440'), g1: rgb('#543c48'), g2: rgb('#e08a50'), b: ['#74808e', '#5c6876', '#d8a83c'] }
  ];
  for (const a of AREAS) a.b = a.b.map(rgb);

  // ---- 形 ----
  const both = (v, f) => {                     // 右半分から左右対称の形を作る
    const n = v.length;
    return { v: [...v, ...v.map(([x, y, z]) => [-x, y, z])], f: [...f, ...f.map(([i, c, l]) => [i.map(k => k + n), c, l])] };
  };
  const SHIP = both(
    [[0, 0, 4.2], [0.75, 0, 0.6], [0, 0.75, 0.2], [0, -0.45, 0.2], [0.55, 0, -2.1], [0, 0.5, -2.1], [0, -0.3, -2.1],
     [0.5, 0, 1.6], [4.6, -0.35, -2.6], [2.2, -0.1, -1.1], [0.3, 0.1, -2], [1.5, 0.2, -4.3], [0.75, 0, -2.4], [3.4, -0.22, -1.25], [0, 0.42, 2.2], [0.35, 0.3, 1], [0, 0.95, -0.2]],
    [[[0, 1, 2], C.white], [[0, 1, 3], C.grey], [[1, 4, 5, 2], C.white], [[1, 4, 6, 3], C.grey], [[4, 5, 6], C.steel],
     [[7, 13, 9, 4], C.blue], [[13, 8, 9], C.orange], [[10, 11, 12], C.orange], [[14, 15, 16], C.glass]]);
  const DART = c => both(
    [[0, 0, -2.6], [0.9, 0.1, 0.4], [0, 0.9, 0.5], [0, -0.6, 0.5], [0, 0.1, 2], [2.9, 0.9, 1.6], [2.4, -1.2, 0.9], [0.8, 0, -0.4]],
    [[[0, 1, 2], c], [[0, 1, 3], C.grey], [[1, 4, 2], c], [[1, 4, 3], C.steel], [[7, 5, 1], C.yellow], [[7, 6, 1], c]]);
  const FOE = { vee: DART(C.red), ring: DART(C.violet), line: DART(C.green), grid: DART(C.pink) };
  const octa = (r, c1, c2, glow) => ({ v: [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]], f: [[2, 0, 5], [2, 1, 5], [3, 0, 5], [3, 1, 5], [2, 0, 4], [2, 1, 4], [3, 0, 4], [3, 1, 4]].map((i, k) => [i, k % 2 ? c1 : c2, glow]) });
  const POD = { v: [...octa(2.6).v, [0.9, 0.9, -2], [-0.9, 0.9, -2], [-0.9, -0.9, -2], [0.9, -0.9, -2]], f: [...octa(2.6, C.steel, C.orange).f, [[6, 7, 8, 9], C.yellow, true]] };
  const prism = (n, r, z0, z1, c1, c2, cap) => {
    const v = [], f = [];
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832; v.push([Math.cos(a) * r, Math.sin(a) * r * 0.8, z0], [Math.cos(a) * r * 1.25, Math.sin(a) * r, z1]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([[i * 2, j * 2, j * 2 + 1, i * 2 + 1], i % 2 ? c1 : c2]); }
    f.push([v.map((_, i) => i).filter(i => i % 2 === 0), cap]);
    return { v, f };
  };
  const HULL = prism(8, 5, -4, 5, C.steel, C.dark, C.grey);
  const HORN = both([[4, 1, 2], [4, -1, 2], [10, 5, -3], [5, 0, 5], [4.4, -3, 0], [9, -7, -4]], [[[0, 2, 1], C.orange], [[0, 2, 3], C.grey], [[1, 2, 3], C.dark], [[1, 5, 4], C.orange], [[1, 5, 3], C.dark]]);
  const EYE = octa(2.5, C.red, C.yellow, true), SHUT = octa(2.3, C.dark, C.steel);
  const RING = { v: [], f: [] };
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; RING.v.push([Math.cos(a) * 2.8, Math.sin(a) * 2.8, 0], [Math.cos(a) * 2, Math.sin(a) * 2, 0]); }
  for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; RING.f.push([[i * 2, j * 2, j * 2 + 1, i * 2 + 1], i % 2 ? C.yellow : C.white, true]); }

  // ---- 状態 ----
  let s, mode = 'title', bits = [], blasts = [], pops = [], shake = 0, hold = 0, clock = 0, tilt = 0, high = 0, area = 0, cardT = 0, wipe = 0;
  try { high = +localStorage.getItem('amatsubame.high') || 0; } catch (e) {}
  const keys = {}; const touch = { on: false, id: null, last: -1e9 }, mouse = { on: false, lock: false }; let rollEdge = false, btnLock = false;
  const reset = () => { s = Sim.create((Math.random() * 2 ** 32) >>> 0); bits = []; blasts = []; pops = []; shake = hold = 0; rollEdge = false; touch.on = mouse.on = mouse.lock = false; area = 0; };
  const show = id => { for (const p of ['title', 'over', 'clear', 'pause']) $(p).hidden = p !== id; document.body.classList.toggle('playing', !id); $('hud').style.display = id === 'title' ? 'none' : ''; };
  const card = (t, sec = 2.6) => { $('card').textContent = t; cardT = sec; };
  function start() {
    Sound.init(); reset(); mode = 'play'; show(''); document.activeElement?.blur(); Sound.hush(false); Sound.play('stage'); card(`エリア1　${AREAS[0].name}`);
  }
  function fill(id) {
    const best = s.score > high; if (best) { high = s.score; try { localStorage.setItem('amatsubame.high', high); } catch (e) {} }
    $('high').textContent = high.toLocaleString();
    const rows = [['スコア', s.score.toLocaleString() + (best ? '（最高記録）' : '')], ['撃墜数', s.kills + '機'], ['同時撃墜の最多', s.bestVolley + '機'], ['到達', `${s.loop + 1}周目 エリア${s.area + 1}`]];
    $(id).querySelector('dl').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
    show(id);
  }
  function blast(x, y, z, n, big, cols) {
    blasts.push({ x, y, z, t: 0, T: big ? 0.9 : 0.38, r: big ? 9 : 3.4 });
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14, v = (big ? 26 : 15) * (0.4 + Math.random()); bits.push({ x, y, z, vx: Math.cos(a) * Math.sin(b) * v, vy: Math.sin(a) * Math.sin(b) * v + 4, vz: Math.cos(b) * v - 10, a: Math.random() * 6, w: Math.random() * 14 - 7, r: 0.5 + Math.random() * (big ? 1.8 : 0.9), t: 0.5 + Math.random() * (big ? 1.3 : 0.5), c: cols[i % cols.length] }); }
  }
  function react(list) {
    for (const e of list) {
      if (['shot', 'ping', 'roll', 'gate', 'deflect', 'hit'].includes(e.type)) Sound.fx(e.type);
      if (e.type === 'lock') Sound.fx('lock', e.n);
      if (e.type === 'launch') Sound.fx('launch');
      if (e.type === 'hit' || e.type === 'ping' || e.type === 'deflect') blasts.push({ x: e.x, y: e.y, z: e.z - 2, t: 0, T: 0.12, r: 1.4 });
      if (e.type === 'kill') {
        const big = e.kind !== 'dart'; Sound.fx('kill', big); if (e.k) Sound.fx('chain', e.k);
        blast(e.x, e.y, e.z, e.kind === 'core' ? 60 : big ? 24 : 11, big, [C.orange, C.grey, C.dark, C.yellow]);
        pops.push({ x: e.x, y: e.y + 3, z: e.z, t: 0.9, s: String(e.gain) }); shake = Math.max(shake, e.kind === 'core' ? 9 : big ? 5 : 1.5);
      }
      if (e.type === 'gate') pops.push({ x: s.p.x, y: s.p.y + 3, z: 2, t: 0.8, s: '300' });
      if (e.type === 'ring') { Sound.fx('ring'); pops.push({ x: s.p.x, y: s.p.y + 3, z: 2, t: 0.8, s: '200' }); }
      if (e.type === 'hurt') { Sound.fx('hurt'); shake = 7; hold = 4; }
      if (e.type === 'area') { card(s.area < 3 ? `エリア${s.area + 1}　${AREAS[s.area].name}` : '警告　敵の中枢が接近中'); wipe = 1; if (s.area === 3) Sound.fx('alarm'); }
      if (e.type === 'boss') Sound.play('boss');
      if (e.type === 'clear') { for (let i = 0; i < 5; i++) setTimeout(() => { if (mode === 'clear') { const q = [Math.random() * 16 - 8, 5 + Math.random() * 10]; blast(q[0], q[1], 48, 14, true, [C.orange, C.yellow, C.grey]); Sound.fx('kill', true); } }, 250 + i * 330); mode = 'clear'; setTimeout(() => { if (mode === 'clear') { Sound.play('title'); fill('clear'); } }, 2600); }
      if (e.type === 'over') { mode = 'over'; blast(e.x, e.y, 0, 40, true, [C.white, C.blue, C.orange]); Sound.fx('kill', true); Sound.play(null); setTimeout(() => { if (mode === 'over') fill('over'); }, 1500); }
    }
  }
  const locking = () => !!(keys.z || keys[' '] || keys.j || btnLock || mouse.lock);
  function controls() {
    let mx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), my = (keys.arrowup || keys.w ? 1 : 0) - (keys.arrowdown || keys.s ? 1 : 0);
    if (!mx && !my && mouse.on) { mx = (mouse.tx - s.p.x) / 1.6; my = (mouse.ty - s.p.y) / 1.6; }
    if (touch.on) { mx = (touch.tx - s.p.x) / 1.6; my = (touch.ty - s.p.y) / 1.6; }
    const r = rollEdge; rollEdge = false;
    return { mx, my, lock: locking(), roll: r };
  }
  // タイトルの裏で流れる見本の操縦
  function demo() { const p = s.p; s.hp = 100; p.safe = 1; const e = s.foes.filter(f => f.wave && !s.locks.includes(f))[0]; const n = s.foes.length, tx = e ? e.x / 1.5 : Math.sin(clock) * 6, ty = e ? 7 + (e.y - 7) / 1.4 : 7; if (s.area > 0) reset(); return { mx: (tx - p.x) / 3, my: (ty - p.y) / 3, lock: n > 0 && s.locks.length < Math.min(6, n) && clock % 4 < 3.7 }; }

  function tick() {
    clock += Sim.DT;
    if (hold > 0) { hold--; return; }
    if (mode === 'play' || mode === 'title') { Sim.step(s, mode === 'title' ? demo() : controls()); react(s.events); }
    else if (mode === 'clear' || mode === 'over') { s.dist += Sim.SPEED * Sim.DT; for (const b of s.boxes) b.z -= Sim.SPEED * Sim.DT; s.boxes = s.boxes.filter(b => b.z > -16); if (mode === 'clear') { s.p.x *= 0.97; s.p.y += (8 - s.p.y) * 0.03; } }
    tilt += ((calm ? 0 : s.p.vx * 0.006) - tilt) * 0.12; shake *= 0.88; cardT -= Sim.DT; if (cardT <= 0 && $('card').textContent) $('card').textContent = '';
    wipe = Math.max(0, wipe - Sim.DT * 1.4);
    for (const b of bits) { b.x += b.vx * Sim.DT; b.y += b.vy * Sim.DT; b.z += b.vz * Sim.DT; b.vy -= 22 * Sim.DT; b.a += b.w * Sim.DT; b.t -= Sim.DT; }
    for (const b of blasts) b.t += Sim.DT; for (const p of pops) { p.t -= Sim.DT; p.y += 3 * Sim.DT; }
    bits = bits.filter(b => b.t > 0 && b.y > 0); blasts = blasts.filter(b => b.t < b.T); pops = pops.filter(p => p.t > 0);
  }

  // ---- 描画 ----
  const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
  function digits(str, cx, y, col) {
    const x = Math.round(cx - str.length * 2); y = Math.round(y);
    for (const [ox, oy, c] of [[1, 1, '#14121c'], [0, 0, col]]) { g.fillStyle = c; [...str].forEach((ch, n) => { for (let i = 0; i < 15; i++) if (GLYPH[ch][i] === '1') g.fillRect(x + n * 4 + i % 3 + ox, y + Math.floor(i / 3) + oy, 1, 1); }); }
  }
  function frame2(x, y, r, c) { x = Math.round(x); y = Math.round(y); g.fillStyle = c; const k = Math.max(2, r >> 1); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.fillRect(a < 0 ? x - r : x + r - k + 1, y + b * r, k, 1); g.fillRect(x + a * r, b < 0 ? y - r : y + r - k + 1, 1, k); } }
  function bar(x, y, w, v, c) { g.fillStyle = '#14121c'; g.fillRect(x - 1, y - 1, w + 2, 6); g.fillStyle = '#5a5668'; g.fillRect(x, y, w, 4); g.fillStyle = c; g.fillRect(x, y, Math.round(w * v), 4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x, y, Math.round(w * v), 1); }

  function draw() {
    const p = s.p, A = AREAS[s.area], k = calm ? 0 : shake * 0.09;
    R3.begin(A, p.x * 0.72 + (Math.random() - 0.5) * k, 5.4 + p.y * 0.72 + (Math.random() - 0.5) * k, tilt, s.dist, clock);
    for (const b of s.boxes) {
      if (b.z + b.d / 2 < 0) continue;                                // 自機より手前に来た物は、視界をふさぐので描かない
      const c = A.b[b.c], y = b.y;
      box(b.x, y, b.z, b.w, b.h, b.d, c, A.b[2]);
      if (b.z > 6 && b.h > 5 && b.w < 8 && s.area !== 1) {           // 窓・装甲の帯
        const f = b.z - b.d / 2 - 0.06, w = b.w * 0.36, col = s.area === 0 ? [70, 110, 160] : [120, 230, 190];
        for (let h = y - b.h / 2 + 2; h < y + b.h / 2 - 1.2; h += 2.6) poly([[b.x - w, h, f], [b.x + w, h, f], [b.x + w, h + 1, f], [b.x - w, h + 1, f]], col, b.z < 90 && s.area > 1);
      } else if (s.area === 1 && b.w < 8 && b.y < 11) {               // 岩の頂
        const y1 = y + b.h / 2, w = b.w / 2, d = b.d / 2, t = [b.x + w * 0.2, y1 + 3, b.z];
        for (const q of [[-w, -d, w, -d], [w, -d, w, d], [-w, d, -w, -d]]) poly([[b.x + q[0], y1, b.z + q[1]], [b.x + q[2], y1, b.z + q[3]], t], A.b[2]);
      }
    }
    if (s.area === 2) for (let i = 0; i < 15; i++) { const z = 344 - ((s.dist + i * 24) % 360); for (const q of [-1, 1]) { box(q * 27, 7, z, 5, 14, 12, A.b[1], A.b[0]); box(q * 24.3, 4 + (i % 3) * 3, z, 0.6, 1, 9, C.yellow); } }
    for (const q of s.rings) mesh(RING, q.x, q.y, q.z, 0, clock * 3, 0);
    for (const e of s.foes) {
      const hit = e.hit > 0.04;
      if (e.kind === 'dart') mesh(FOE[e.wave.form], e.x, e.y, e.z, 0, 0, Math.sin(clock * 2 + e.i) * 0.35, 1.6, hit);
      else if (e.kind === 'pod') mesh(POD, e.x, e.y, e.z, 0, 0, clock * 2 + e.i, 1, hit);
      else {
        const open = !s.foes.some(f => f.kind === 'pod');
        mesh(HULL, e.x, e.y, e.z, 0, 0, clock * 0.4, 1.15, hit); mesh(HORN, e.x, e.y, e.z, 0, 0, Math.sin(clock) * 0.12, 1.25);
        mesh(open ? EYE : SHUT, e.x, e.y, e.z - 4.4, clock, clock * 1.4, 0, open ? 1 + Math.sin(clock * 9) * 0.1 : 1, hit);
      }
      if (e.z < 110) poly([[e.x - 2, 0.05, e.z - 1], [e.x + 2, 0.05, e.z - 1], [e.x, 0.05, e.z + 2]], A.g0.map(v => v * 0.55), true);
    }
    for (const b of s.bullets) { const c = b.back ? C.glass : Math.floor(clock * 16) % 2 ? C.pink : C.white; spark(b.x, b.y, b.z, 1, c, clock * 9); spark(b.x, b.y, b.z - 0.1, 0.5, C.white, clock * 9); }
    for (const q of s.shots) { const a = Sim.aim({ x: q.sx, y: q.sy }, q.z + 5); for (const o of [-0.9, 0.9]) poly([[q.x + o - 0.16, q.y, q.z], [q.x + o + 0.16, q.y, q.z], [a.x + o * 0.8 + 0.16, a.y, q.z + 5], [a.x + o * 0.8 - 0.16, a.y, q.z + 5]].map((v, i) => i > 1 ? [v[0], v[1] + 0.25, v[2]] : v), C.yellow, true); }
    for (const m of s.missiles) if (m.t > 0) { const k = Math.min(1, 0.2 + m.z / 25); spark(m.x, m.y, m.z, 0.8 * k, C.white, clock * 20); m.trail = [[m.x, m.y, m.z], ...(m.trail || [])].slice(0, 9); m.trail.forEach((q, i) => { if (i % 2) spark(q[0], q[1], q[2], (0.65 - i * 0.05) * k, i < 4 ? C.glass : C.blue, i); }); }
    if (mode !== 'over') {
      const bank = -p.vx * 0.026 + (p.roll > 0 ? -p.dir * (1 - p.roll / 0.55) * 12.566 : 0), pit = -p.vy * 0.018;
      if (p.safe <= 0 || mode !== 'play' || Math.floor(clock * 20) % 2) {
        mesh(SHIP, p.x, p.y, 0, pit - 0.06, p.vx * 0.012, bank);
        const fl = 1 + Math.sin(clock * 70) * 0.3; for (const c of [[0.42, C.flame], [0.2, C.white]]) spark(p.x, p.y + 0.1, -2.5 - (c[0] < 0.3 ? 0.2 : 0), c[0] * fl, c[1], clock * 10);
      }
      poly([[p.x - 3, 0.05, -2], [p.x + 3, 0.05, -2], [p.x, 0.05, 3]], A.g0.map(v => v * 0.5), true);
    }
    for (const b of blasts) { const u = b.t / b.T, r = b.r * Math.sqrt(u); spark(b.x, b.y, b.z - 1, r, u < 0.35 ? C.white : u < 0.7 ? C.yellow : C.orange, b.z + clock * 4); if (u < 0.75) spark(b.x, b.y, b.z - 1.2, r * 0.75, u < 0.5 ? C.yellow : C.red, 0.8 - clock * 4); }
    for (const b of bits) { const q = i => [b.x + Math.cos(b.a + i * 2.1) * b.r, b.y + Math.sin(b.a + i * 2.1) * b.r, b.z + Math.sin(b.a * 1.3 + i) * b.r]; poly([q(0), q(1), q(2)], b.c); }
    buf.set(R3.pix); g.putImageData(img, 0, 0);

    // 照準・表示
    if (mode === 'play') {
      const held = locking();
      for (const [z, r] of [[20, 9], [Sim.HOVER, 6]]) { const a = Sim.aim(p, z), q = project(a.x, a.y, z); if (q) frame2(q[0], q[1], held ? r + 2 : r, held ? '#ff5a5a' : '#8cff9a'); }
    }
    const seen = new Map(); for (const e of s.locks) seen.set(e, (seen.get(e) || 0) + 1);
    for (const [e, n] of seen) { const q = project(e.x, e.y, e.z); if (q) { const r = Math.max(6, Math.round(q[2] * e.r)); frame2(q[0], q[1], r + (Math.floor(clock * 14) % 2), '#ffe04a'); if (n > 1) digits(String(n), q[0] + r + 5, q[1] - 3, '#ffe04a'); } }
    for (const q of pops) { const a = project(q.x, q.y, q.z); if (a) digits(q.s, a[0], a[1], '#fff6c8'); }
    if (mode !== 'title') {
      bar(8, 212, 84, s.hp / 100, s.hp < 30 ? (Math.floor(clock * 6) % 2 ? '#ff5a5a' : '#ffb0a0') : '#58d878');
      for (let i = 0; i < 6; i++) { g.fillStyle = '#14121c'; g.fillRect(199 + i * 8, 210, 7, 7); g.fillStyle = i < s.locks.length ? '#ffe04a' : '#5a5668'; g.fillRect(200 + i * 8, 211, 5, 5); }
      const c = s.foes.find(e => e.kind === 'core'); if (c) bar(98, 14, 60, c.hp / c.max, '#ff7a4a');
    }
    if (wipe > 0 && !calm) { g.fillStyle = '#14121c'; const h = Math.round(Math.sin(wipe * 3.14) * 34); g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
    $('score').textContent = s.score.toLocaleString();
    $('info').textContent = `${s.loop + 1}周目 エリア${s.area + 1}`;
  }

  let last = 0, acc = 0;
  function frame(now) {
    acc = Math.min(0.1, acc + (now - last) / 1000); last = now;
    if (mode !== 'pause') { while (acc >= Sim.DT) { tick(); acc -= Sim.DT; } draw(); } else acc = 0;
    requestAnimationFrame(frame);
  }

  // ---- 入力 ----
  function pause(on) {
    if (on && mode === 'play') { mode = 'pause'; for (const k in keys) keys[k] = false; btnLock = mouse.lock = mouse.on = false; touch.on = false; show('pause'); Sound.hush(true); }
    else if (!on && mode === 'pause') { mode = 'play'; show(''); Sound.hush(false); document.activeElement?.blur(); }
  }
  const GAME = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', 'z', 'j', 'x', 'k', ' '];
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (mode === 'play' && GAME.includes(k)) { e.preventDefault(); if ((k === 'x' || k === 'k') && !e.repeat) rollEdge = true; keys[k] = true; if (k.startsWith('arrow') || 'adws'.includes(k)) mouse.on = false; return; }
    if (e.repeat) return;
    if (k === 'p' || k === 'escape') pause(mode === 'play');
    else if (k === 'm') $('mute').click();
    else if ((k === 'enter' || k === ' ') && !(document.activeElement instanceof HTMLButtonElement)) {
      const b = ['title', 'over', 'clear', 'pause'].map($).find(q => !q.hidden); if (b) { e.preventDefault(); b.querySelector('.go').click(); }
    }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; btnLock = mouse.lock = false; });
  // マウス：動かすだけで移動、左ボタンでロックオン、右ボタンで回転。キーボードと同時に使える。
  addEventListener('mousemove', e => {
    if (mode !== 'play' || touch.on || !(e.movementX || e.movementY)) return;
    const b = $('screen').getBoundingClientRect(), u = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width - 0.5) / 0.36)), v = Math.max(0, Math.min(1, ((e.clientY - b.top) / b.height - 0.18) / 0.62));
    mouse.on = true; mouse.tx = u * Sim.XM; mouse.ty = Sim.Y1 + (Sim.Y0 - Sim.Y1) * v;
  });
  addEventListener('mousedown', e => {
    if (mode !== 'play' || e.target.closest('button') || performance.now() - touch.last < 800) return;
    e.preventDefault(); if (e.button === 0) mouse.lock = true; else if (e.button === 2) rollEdge = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.lock = false; });
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    touch.last = performance.now();
    if (mode !== 'play' || e.target.closest('button') || touch.on && touch.id !== null) return;
    touch.on = true; touch.id = e.pointerId; touch.x = e.clientX; touch.y = e.clientY; touch.tx = s.p.x; touch.ty = s.p.y;
  });
  addEventListener('pointermove', e => {
    if (!touch.on || e.pointerId !== touch.id) return;
    const u = 46 / $('screen').clientWidth;                         // 画面の6割ほどの指の動きで端から端まで届く
    touch.tx = Math.max(-Sim.XM, Math.min(Sim.XM, touch.tx + (e.clientX - touch.x) * u)); touch.ty = Math.max(Sim.Y0, Math.min(Sim.Y1, touch.ty - (e.clientY - touch.y) * u));
    touch.x = e.clientX; touch.y = e.clientY;
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === touch.id) { touch.last = performance.now(); touch.on = false; touch.id = null; } });
  $('bLock').addEventListener('pointerdown', e => { e.preventDefault(); $('bLock').setPointerCapture(e.pointerId); if (mode === 'play') btnLock = true; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('bLock').addEventListener(t, () => { btnLock = false; });
  $('bRoll').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') rollEdge = true; });
  addEventListener('contextmenu', e => e.preventDefault());
  $('start').onclick = start; $('again').onclick = start; $('resume').onclick = () => pause(false);
  $('next').onclick = () => { Sim.next(s); mode = 'play'; show(''); Sound.play('stage'); card(`${s.loop + 1}周目　${AREAS[0].name}`); document.activeElement?.blur(); };
  const label = () => { $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; };
  $('mute').onclick = () => { Sound.init(); Sound.toggle(); label(); $('mute').blur(); };
  $('stop').onclick = () => { pause(mode === 'play'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  $('high').textContent = high.toLocaleString(); label(); reset(); show('title'); requestAnimationFrame(t => { last = t; frame(t); });
  window.game = { get s() { return s; }, get mode() { return mode; }, draw, get touch() { return touch; } };   // 動作確認用
}
