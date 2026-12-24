// アマツバメ：進行、入力、場面の描画。ルールは sim.js、ポリゴン描画は render.js、音は sound.js。
{
  const $ = id => document.getElementById(id), { W, H, rgb, poly, mesh, box, spark, project } = R3;
  const g = $('c').getContext('2d'), img = g.createImageData(W, H), buf = new Uint32Array(img.data.buffer);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = Object.fromEntries(Object.entries({ white: '#f4f2ee', grey: '#9a9db0', dark: '#3c3f58', orange: '#f0782a', blue: '#3468c8', glass: '#62d4ee', red: '#e03a3c', yellow: '#ffd84a', violet: '#8a58c0', green: '#48c070', pink: '#ff70a0', flame: '#46e2ee', cyan: '#46e2ee', mag: '#ff4fc0', amber: '#ffb45a', steel: '#7c86a0' }).map(([k, v]) => [k, rgb(v)]));

  const AREAS = [
    { name: '東埠頭', en: 'EAST WHARF', set: 'port', hill: '#1a0f30', sky0: '#070518', sky1: '#8a1f74', fog: '#541a58', g0: '#0e0c1a', g1: '#131022', g2: '#ffa24a', g3: '#7a3a5c', b: ['#3b3560', '#2b2850', '#4d4680'], neon: ['#ff4fc0', '#46e2ee', '#ffb45a'] },
    { name: '松城旧市街', en: 'MATSUSHIRO OLD TOWN', set: 'old', water: true, hill: '#20102a', sky0: '#0a0614', sky1: '#b0386a', fog: '#6a2350', g0: '#0c1532', g1: '#101b3c', g2: '#c2508c', g3: '#070c20', b: ['#4a3448', '#382a3e', '#64465c'], neon: ['#ffb45a', '#ff5a5a', '#5adcbe'] },
    { name: '赤神', en: 'AKAGAMI', set: 'aka', hill: '#0c1630', sky0: '#030818', sky1: '#2a4aa0', fog: '#1c3270', g0: '#081020', g1: '#0b1528', g2: '#46e2ee', g3: '#1f6a8c', b: ['#22304e', '#1a263f', '#304468'], neon: ['#46e2ee', '#46e2ee', '#7affc0'] },
    { name: '赤神大橋', en: 'AKAGAMI BRIDGE', set: 'bridge', water: true, hill: '#200a1c', sky0: '#0c0310', sky1: '#c0284c', fog: '#6e1738', g0: '#140c24', g1: '#190f2c', g2: '#e04a78', g3: '#0a0614', b: ['#4c4058', '#3a3046', '#645672'], neon: ['#ff4f6a', '#46e2ee', '#ff4fc0'] }
  ];
  for (const a of AREAS) { a.b = a.b.map(rgb); a.neon = a.neon.map(rgb); for (const k of ['hill', 'sky0', 'sky1', 'fog', 'g0', 'g1', 'g2', 'g3']) a[k] = rgb(a[k]); }

  // ---- 形 ----
  const both = (v, f) => {                     // 右半分から左右対称の形を作る
    const n = v.length;
    return { v: [...v, ...v.map(([x, y, z]) => [-x, y, z])], f: [...f, ...f.map(([i, c, l]) => [i.map(k => k + n), c, l])] };
  };
  const SHIP = both(
    [[0, 0, 4.2], [0.75, 0, 0.6], [0, 0.75, 0.2], [0, -0.45, 0.2], [0.55, 0, -2.1], [0, 0.5, -2.1], [0, -0.3, -2.1],
     [0.5, 0, 1.6], [4.6, -0.35, -2.6], [2.2, -0.1, -1.1], [0.3, 0.1, -2], [1.5, 0.2, -4.3], [0.75, 0, -2.4], [3.4, -0.22, -1.25], [0, 0.42, 2.2], [0.35, 0.3, 1], [0, 0.95, -0.2]],
    [[[0, 1, 2], C.white], [[0, 1, 3], C.grey], [[1, 4, 5, 2], C.white], [[1, 4, 6, 3], C.grey], [[4, 5, 6], C.steel],
     [[7, 13, 9, 4], C.blue], [[13, 8, 9], C.mag, true], [[10, 11, 12], C.mag, true], [[14, 15, 16], C.glass]]);
  const DART = (c, d = C.steel) => both(
    [[0, 0, -2.6], [0.9, 0.1, 0.4], [0, 0.9, 0.5], [0, -0.6, 0.5], [0, 0.1, 2], [2.9, 1.1, 1.6], [2.5, -1.3, 0.9], [0.8, -0.35, -0.6]],
    [[[0, 1, 2], c, true], [[0, 1, 3], d], [[1, 4, 2], c], [[1, 4, 3], C.dark], [[7, 5, 1], c, true], [[7, 6, 1], c, true]]);
  const FOE = { vee: DART([255, 74, 92]), ring: DART(C.mag), line: DART([110, 255, 170]), grid: DART(C.amber) };
  const octa = (r, c1, c2, glow) => ({ v: [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]], f: [[2, 0, 5], [2, 1, 5], [3, 0, 5], [3, 1, 5], [2, 0, 4], [2, 1, 4], [3, 0, 4], [3, 1, 4]].map((i, k) => [i, k % 2 ? c1 : c2, glow]) });
  const POD = { v: [...octa(2.6).v, [0.9, 0.9, -2], [-0.9, 0.9, -2], [-0.9, -0.9, -2], [0.9, -0.9, -2]], f: [...octa(2.6, C.steel, C.violet).f, [[6, 7, 8, 9], C.cyan, true]] };
  const prism = (n, r, z0, z1, c1, c2, cap) => {
    const v = [], f = [];
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832; v.push([Math.cos(a) * r, Math.sin(a) * r * 0.8, z0], [Math.cos(a) * r * 1.25, Math.sin(a) * r, z1]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push([[i * 2, j * 2, j * 2 + 1, i * 2 + 1], i % 2 ? c1 : c2]); }
    f.push([v.map((_, i) => i).filter(i => i % 2 === 0), cap]);
    return { v, f };
  };
  const HULL = prism(8, 5, -4, 5, C.steel, C.dark, C.grey);
  const HORN = both([[4, 1, 2], [4, -1, 2], [10, 5, -3], [5, 0, 5], [4.4, -3, 0], [9, -7, -4]], [[[0, 2, 1], C.mag, true], [[0, 2, 3], C.steel], [[1, 2, 3], C.dark], [[1, 5, 4], C.mag, true], [[1, 5, 3], C.dark]]);
  const EYE = octa(2.5, C.red, C.yellow, true), SHUT = octa(2.3, C.dark, C.steel);
  const RING = { v: [], f: [] };
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; RING.v.push([Math.cos(a) * 2.8, Math.sin(a) * 2.8, 0], [Math.cos(a) * 2, Math.sin(a) * 2, 0]); }
  for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; RING.f.push([[i * 2, j * 2, j * 2 + 1, i * 2 + 1], i % 2 ? C.yellow : C.white, true]); }

  // ---- 状態 ----
  let s, mode = 'title', bits = [], blasts = [], pops = [], shake = 0, hold = 0, clock = 0, tilt = 0, high = 0, area = 0, cardT = 0, wipe = 0;
  try { high = +localStorage.getItem('amatsubame-cyber.high') || 0; } catch (e) {}
  const keys = {}; const touch = { on: false, id: null, last: -1e9 }, mouse = { on: false, lock: false }; let rollEdge = false, btnLock = false;
  const reset = () => { s = Sim.create((Math.random() * 2 ** 32) >>> 0); bits = []; blasts = []; pops = []; shake = hold = 0; rollEdge = false; touch.on = mouse.on = mouse.lock = false; area = 0; };
  const show = id => { for (const p of ['title', 'over', 'clear', 'pause']) $(p).hidden = p !== id; document.body.classList.toggle('playing', !id); $('hud').style.display = id === 'title' ? 'none' : ''; };
  const place = i => { const a = AREAS[i], x = document.createElement('b'), y = document.createElement('i'); x.textContent = a.name; y.textContent = a.en; $('card').replaceChildren(x, y); cardT = 3; };
  const card = (t, sec = 2.6) => { $('card').textContent = t; cardT = sec; };
  function start() {
    Sound.init(); reset(); mode = 'play'; show(''); document.activeElement?.blur(); Sound.hush(false); Sound.play('stage'); place(0);
  }
  function fill(id) {
    const best = s.score > high; if (best) { high = s.score; try { localStorage.setItem('amatsubame-cyber.high', high); } catch (e) {} }
    $('high').textContent = high.toLocaleString();
    const rows = [['スコア', s.score.toLocaleString() + (best ? '（最高記録）' : '')], ['撃墜数', s.kills + '機'], ['同時撃墜の最多', s.bestVolley + '機'], ['到達', `${s.loop + 1}周目 ${AREAS[s.area].name}`]];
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
      if (e.type === 'area') { place(s.area); wipe = 1; if (s.area === 3) Sound.fx('alarm'); }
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
    bits = bits.filter(b => b.t > 0); blasts = blasts.filter(b => b.t < b.T); pops = pops.filter(p => p.t > 0);
  }

  // ---- 描画 ----
  const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
  function digits(str, cx, y, col) {
    const x = Math.round(cx - str.length * 2); y = Math.round(y);
    for (const [ox, oy, c] of [[1, 1, '#14121c'], [0, 0, col]]) { g.fillStyle = c; [...str].forEach((ch, n) => { for (let i = 0; i < 15; i++) if (GLYPH[ch][i] === '1') g.fillRect(x + n * 4 + i % 3 + ox, y + Math.floor(i / 3) + oy, 1, 1); }); }
  }
  function frame2(x, y, r, c) { x = Math.round(x); y = Math.round(y); g.fillStyle = c; const k = Math.max(2, r >> 1); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.fillRect(a < 0 ? x - r : x + r - k + 1, y + b * r, k, 1); g.fillRect(x + a * r, b < 0 ? y - r : y + r - k + 1, 1, k); } }
  function bar(x, y, w, v, c) { g.fillStyle = '#14121c'; g.fillRect(x - 1, y - 1, w + 2, 6); g.fillStyle = '#5a5668'; g.fillRect(x, y, w, 4); g.fillStyle = c; g.fillRect(x, y, Math.round(w * v), 4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x, y, Math.round(w * v), 1); }

  const quad = (x, y, z, w, h, c) => poly([[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]], c, true);
  const flat = (x, y, z, w, d, c) => poly([[x - w, y, z - d], [x + w, y, z - d], [x + w, y, z + d], [x - w, y, z + d]], c, true);
  const CARGO = ['#4a5cc0', '#c03c5c', '#c08a34', '#2c9a8c', '#8a4ab8'].map(rgb), LAMPS = [C.amber, [255, 90, 90], [90, 220, 190]];
  // 足の下の街。進んだ距離から決まるので、同じ所はいつも同じ形になる。自機の高さには屋上が届かない。
  function town(A) {
    const step = 24, base = Math.floor(s.dist / step);
    for (let n = 0; n < 14; n++) {
      const id = base + n, z = id * step - s.dist + 12; if (z < 2) continue;
      const near = z < 170;
      if (A.set === 'bridge') {                                      // 真下を走る橋
        box(0, -15, z, 20, 1.4, step, A.b[1], A.b[1]); for (const q of [-1, 1]) { flat(q * 9.6, -14.2, z, 0.35, 9, C.cyan); if (near) flat(q * 0.6, -14.2, z, 0.2, 9, C.amber); }
        const k = ((id % 5) + 5) % 5, c = [30, 6, -6, -6, 6, 30];
        for (const q of [-1, 1]) {
          if (k === 0) { box(q * 19, -1, z - 12, 3, 66, 3, A.b[0]); for (let y = -8; y < 32; y += 6) quad(q * 19, y, z - 13.6, 1, 0.4, C.mag); quad(q * 19, 31.2, z - 13.6, 1.5, 0.5, C.red); }
          const y0 = c[k], y1 = c[k + 1], a = z - 12, b = z + 12; poly([[q * 19, y0, a], [q * 19, y0 + 0.8, a], [q * 19, y1 + 0.8, b], [q * 19, y1, b]], C.cyan, true);
          if (near) poly([[q * 19 - 0.1, y1, b], [q * 19 + 0.1, y1, b], [q * 10 + 0.1, -14, b], [q * 10 - 0.1, -14, b]], [60, 120, 170], true);
        }
        continue;
      }
      for (let col = -7; col <= 7; col++) {
        let e = Math.abs(id * 7919 + (col + 20) * 104729) * 48271 % 2147483647; const r = k => { e = e * 48271 % 2147483647; return e % k; };
        const ax = Math.abs(col), x = col * 17, w = 11 + r(3), d = 15 + r(4), edge = A.neon[r(3)];
        if (Math.abs(x) > 40 + z * 0.62) continue;
        if (A.set === 'old' && r(4) === 0) continue;                 // 沈んだ区画
        if (A.set === 'port' && r(3) === 0 && ax < 5) { for (let k = 0; k < 3; k++) for (const u of [-1, 1]) if (r(4)) box(x + u * 3, -31 + k * 4, z, 5.6, 3.9, 15, CARGO[r(5)]); continue; }
        const tall = ax > 2 && r(ax > 4 ? 2 : 4) === 0, low = A.set === 'old' ? -26 + r(12) : -21 + r(15), top = tall ? (A.set === 'old' ? 2 : 10) + r(22) : low, h = top + 34, f = z - d / 2 - 0.08;
        box(x, top - h / 2, z, w, h, d, A.b[r(2)], A.b[2]);
        if (near && !tall) { flat(x, top + 0.06, z, w / 2, d / 2, edge); flat(x, top + 0.14, z, w / 2 - 0.4, d / 2 - 0.5, A.b[r(2)]); if (r(2)) { box(x + r(5) - 2, top + 0.9, z + r(5) - 2, 3, 1.6, 3.4, A.b[2]); } else if (r(2)) { flat(x, top + 0.2, z, 1.8, 0.3, edge); flat(x, top + 0.2, z, 0.3, 2.2, edge); } }
        if (tall) { quad(x, top - 0.25, f, w / 2, 0.25, edge); const q = x > 0 ? -1 : 1, sx = x + q * (w / 2 + 0.08); poly([[sx, top - 0.5, z - d / 2], [sx, top, z - d / 2], [sx, top, z + d / 2], [sx, top - 0.5, z + d / 2]], edge, true); if (near && r(2)) { const y = top - 8; quad(x + q * (w / 2 + 1.4), y, f, 1.2, 5, edge); quad(x + q * (w / 2 + 1.4), y, f - 0.06, 0.8, 4.5, A.b[1]); for (let k = -1; k < 2; k++) quad(x + q * (w / 2 + 1.4), y + k * 2.8, f - 0.12, 0.5, 0.8, edge); } }
        if (z < 230) for (let y = top - 2.4; y > Math.max(-30, top - 20); y -= 3.4) for (let k = -1; k < 2; k++) if (r(5) < 2) quad(x + k * w * 0.28, y, f, w * 0.1, 0.7, r(4) ? [236, 176, 110] : edge);
        if (A.set === 'old' && z < 150) for (let k = -1; k < 2; k++) spark(x + 8.5, top + 2 - (k ? 0 : 0.8), z + k * 7, 0.6, LAMPS[(k + 1 + id) % 3], 0.78);
      }
    }
    // 通りの上を行き交う空の車
    if (A.set !== 'bridge') for (let i = 0; i < 44; i++) { const lane = (i % 6) - 3, up = i & 1, L = 320, z = (((i * 57.3 + (up ? 1 : -1) * clock * 26 - s.dist) % L) + L) % L; if (z > 8) { const x = lane * 17 + 8.5 + (up ? 1.3 : -1.3), y = -15 + (i % 3) * 3; quad(x, y, z, 0.8, 0.28, up ? [255, 60, 80] : [220, 244, 255]); if (z < 130) flat(x, y, z + (up ? -2.4 : 2.4), 0.35, 2, up ? [130, 24, 50] : [70, 130, 160]); } }
  }

  function draw() {
    const p = s.p, A = AREAS[s.area], k = calm ? 0 : shake * 0.09;
    R3.begin(A, p.x * 0.72 + (Math.random() - 0.5) * k, 5.4 + p.y * 0.72 + (Math.random() - 0.5) * k, tilt, s.dist, clock);
    for (const b of s.boxes) {
      if (b.z + b.d / 2 < 0) continue;                                // 自機より手前に来た物は、視界をふさぐので描かない
      const y = b.y, f = b.z - b.d / 2 - 0.09, n = A.neon, top = y + b.h / 2;
      if (b.move) { box(b.x, y, b.z, b.w, b.h, b.d, A.b[1], A.b[2]); quad(b.x, y + 0.6, f, 20, 0.16, C.mag); quad(b.x, y - 0.6, f, 20, 0.16, C.mag); for (let x = -16; x <= 16; x += 8) quad(x + Math.sin(clock * 3), y, f, 1.6, 0.22, C.amber); }
      else if (b.w > 20) { box(b.x, y, b.z, b.w, b.h, b.d, A.b[1], A.b[2]); quad(b.x, y, f, b.w * 0.48, 0.55, n[0]); quad(b.x, y, f - 0.05, b.w * 0.47, 0.3, A.b[1]); for (let k = -4; k < 5; k++) quad(b.x + k * 2.2, y, f - 0.1, 0.6, 0.18, (k + Math.floor(clock * 6)) & 1 ? n[0] : C.white); }
      else {                                                         // 下の街から突き出たビル。門の柱も同じ作り
        const post = b.w === 2.4, h = top + 34, c = post ? n[1] : n[b.c ? 0 : 1];
        box(b.x, top - h / 2, b.z, b.w, h, b.d, A.b[b.c], A.b[2]);
        for (const q of [-1, 1]) quad(b.x + q * (b.w / 2 - 0.12), top - h / 2, f, 0.12, h / 2, c);
        quad(b.x, top - 0.15, f, b.w / 2, 0.15, c);
        if (!post) { for (let k = top - 2; k > -14; k -= 2.4) for (const q of [-1, 0, 1]) if ((Math.floor(k * 7) + q * 3 + b.c) % 4) quad(b.x + q * b.w * 0.27, k, f, b.w * 0.09, 0.5, (Math.floor(k) + q) % 5 ? [240, 190, 120] : n[1]); quad(b.x, top + 1.4, b.z, 0.12, 1.4, C.steel); if (Math.floor(clock * 2 + b.c) % 2) quad(b.x, top + 3, b.z, 0.35, 0.35, C.red); }
      }
    }
    town(A);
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
    }
    for (const b of s.bullets) { const c = b.back ? C.glass : Math.floor(clock * 16) % 2 ? C.pink : C.white; spark(b.x, b.y, b.z, 1, c, clock * 9); spark(b.x, b.y, b.z - 0.1, 0.5, C.white, clock * 9); }
    for (const q of s.shots) { const a = Sim.aim({ x: q.sx, y: q.sy }, q.z + 5); for (const o of [-0.9, 0.9]) poly([[q.x + o - 0.16, q.y, q.z], [q.x + o + 0.16, q.y, q.z], [a.x + o * 0.8 + 0.16, a.y, q.z + 5], [a.x + o * 0.8 - 0.16, a.y, q.z + 5]].map((v, i) => i > 1 ? [v[0], v[1] + 0.25, v[2]] : v), C.cyan, true); }
    for (const m of s.missiles) if (m.t > 0) { const k = Math.min(1, 0.2 + m.z / 25); spark(m.x, m.y, m.z, 0.8 * k, C.white, clock * 20); m.trail = [[m.x, m.y, m.z], ...(m.trail || [])].slice(0, 9); m.trail.forEach((q, i) => { if (i % 2) spark(q[0], q[1], q[2], (0.65 - i * 0.05) * k, i < 4 ? C.glass : C.blue, i); }); }
    if (mode !== 'over') {
      const bank = -p.vx * 0.026 + (p.roll > 0 ? -p.dir * (1 - p.roll / 0.55) * 12.566 : 0), pit = -p.vy * 0.018;
      if (p.safe <= 0 || mode !== 'play' || Math.floor(clock * 20) % 2) {
        mesh(SHIP, p.x, p.y, 0, pit - 0.06, p.vx * 0.012, bank);
        const fl = 1 + Math.sin(clock * 70) * 0.3; for (const c of [[0.42, C.flame], [0.2, C.white]]) spark(p.x, p.y + 0.1, -2.5 - (c[0] < 0.3 ? 0.2 : 0), c[0] * fl, c[1], clock * 10);
      }
    }
    for (const b of blasts) { const u = b.t / b.T, r = b.r * Math.sqrt(u); spark(b.x, b.y, b.z - 1, r, u < 0.35 ? C.white : u < 0.7 ? C.yellow : C.orange, b.z + clock * 4); if (u < 0.75) spark(b.x, b.y, b.z - 1.2, r * 0.75, u < 0.5 ? C.yellow : C.red, 0.8 - clock * 4); }
    for (const b of bits) { const q = i => [b.x + Math.cos(b.a + i * 2.1) * b.r, b.y + Math.sin(b.a + i * 2.1) * b.r, b.z + Math.sin(b.a * 1.3 + i) * b.r]; poly([q(0), q(1), q(2)], b.c); }
    buf.set(R3.pix); g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(190,206,240,.3)'; g.lineWidth = 1; g.beginPath();      // 雨
    for (let i = 0; i < 40; i++) { const t = calm ? 0 : clock, y = (i * 53.7 + t * (300 + i % 5 * 50)) % (H + 30) - 20, x = ((i * 97.3 - y * 0.28 - p.vx * 0.6 * (y / H)) % W + W) % W, l = 5 + i % 4 * 3; g.moveTo(x, y); g.lineTo(x - l * 0.28, y + l); } g.stroke();

    // 照準・表示
    if (mode === 'play') {
      const held = locking();
      for (const [z, r] of [[20, 9], [Sim.HOVER, 6]]) { const a = Sim.aim(p, z), q = project(a.x, a.y, z); if (q) frame2(q[0], q[1], held ? r + 2 : r, held ? '#ff4fc0' : '#46e2ee'); }
    }
    const seen = new Map(); for (const e of s.locks) seen.set(e, (seen.get(e) || 0) + 1);
    for (const [e, n] of seen) { const q = project(e.x, e.y, e.z); if (q) { const r = Math.max(6, Math.round(q[2] * e.r)); frame2(q[0], q[1], r + (Math.floor(clock * 14) % 2), '#ffe04a'); if (n > 1) digits(String(n), q[0] + r + 5, q[1] - 3, '#ffe04a'); } }
    for (const q of pops) { const a = project(q.x, q.y, q.z); if (a) digits(q.s, a[0], a[1], '#fff6c8'); }
    if (mode !== 'title') {
      bar(8, 212, 84, s.hp / 100, s.hp < 30 ? (Math.floor(clock * 6) % 2 ? '#ff5a5a' : '#ffb0a0') : '#46e2ee');
      for (let i = 0; i < 6; i++) { g.fillStyle = '#14121c'; g.fillRect(199 + i * 8, 210, 7, 7); g.fillStyle = i < s.locks.length ? '#ffe04a' : '#5a5668'; g.fillRect(200 + i * 8, 211, 5, 5); }
      const c = s.foes.find(e => e.kind === 'core'); if (c) bar(98, 14, 60, c.hp / c.max, '#ff4fc0');
    }
    if (wipe > 0 && !calm) { g.fillStyle = '#14121c'; const h = Math.round(Math.sin(wipe * 3.14) * 34); g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
    $('score').textContent = s.score.toLocaleString();
    $('info').textContent = `${s.loop + 1}周目 ${AREAS[s.area].name}`;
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
  $('next').onclick = () => { Sim.next(s); mode = 'play'; show(''); Sound.play('stage'); place(0); document.activeElement?.blur(); };
  const label = () => { $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; };
  $('mute').onclick = () => { Sound.init(); Sound.toggle(); label(); $('mute').blur(); };
  $('stop').onclick = () => { pause(mode === 'play'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  $('high').textContent = high.toLocaleString(); label(); reset(); show('title'); requestAnimationFrame(t => { last = t; frame(t); });
  window.game = { get s() { return s; }, get mode() { return mode; }, draw, get touch() { return touch; } };   // 動作確認用
}
