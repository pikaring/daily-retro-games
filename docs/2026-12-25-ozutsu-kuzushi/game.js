// 大筒くずし：進行、入力、背景、演出。
{
  const $ = id => document.getElementById(id), cv = $('c'), W = 256, H = 224, T = R3.TEX, ST = Sim.STAGES;
  R3.init(cv); const g = R3.ctx; g.imageSmoothingEnabled = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const store = (k, v) => { try { localStorage.setItem('ozutsu-kuzushi.' + k, JSON.stringify(v)); } catch (e) {} };
  const load = k => { try { return JSON.parse(localStorage.getItem('ozutsu-kuzushi.' + k)); } catch (e) { return null; } };
  const LOOK = [
    { ground: T.sand, sky: [[106, 184, 232], [190, 228, 240], [255, 224, 176]], song: 's0' },
    { ground: T.moss, sky: [[120, 200, 176], [176, 226, 196], [226, 244, 204]], song: 's1' },
    { ground: T.cobble, sky: [[80, 52, 120], [214, 96, 96], [255, 190, 96]], song: 's2' },
    { ground: T.night, sky: [[10, 10, 44], [24, 26, 82], [52, 50, 120]], song: 's3' }
  ];

  // ---- 背景（空と遠景）。動かない部分は先に描いておく ----
  const HZ = 107;
  function makeBg(i) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const b = c.getContext('2d'), S = LOOK[i].sky;
    const R = (x, y, w, h, col) => { b.fillStyle = col; b.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    for (let y = 0; y < HZ; y++) { const t = y / HZ * 2, k = Math.min(1, Math.floor(t)), f = t - k, band = Math.floor(f * 6) / 6 + ((y & 1) && (f * 6 % 1) > 0.5 ? 1 / 6 : 0), col = S[k].map((v, n) => (v + (S[k + 1][n] - v) * Math.min(1, band)) & 0xf8); R(0, y, W, 1, `rgb(${col})`); }
    const disc = (cx, cy, r, col) => { b.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); b.fillRect(cx - w, cy + y, w * 2, 1); } };
    const hill = (x0, x1, top, col, seed) => { b.fillStyle = col; for (let x = x0; x < x1; x++) { const t = (x - x0) / (x1 - x0), h = Math.sin(t * 3.14) * (HZ - top) * (0.8 + 0.2 * Math.sin(t * 9 + seed)); b.fillRect(x, HZ - Math.round(h), 1, Math.round(h)); } };
    if (i === 0) {
      disc(58, 66, 15, '#fff0b8'); disc(58, 66, 12, '#fffbe0');
      hill(120, 250, 84, '#8ab4d0', 1); hill(-20, 90, 92, '#9cc4dc', 3); hill(170, 280, 96, '#6e9cc0', 5);
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 3 ? '#b8e0f0' : y < HZ + 12 ? '#58a8d8' : '#3888c8');
    } else if (i === 1) {
      for (const [n, col, lo, hi, leaf] of [[26, '#88c0a0', 8, 60, '#9cd0ac'], [18, '#4a9470', 0, 40, '#5aa880'], [11, '#2a6e50', -10, 20, '#34805c']]) for (let k = 0; k < n; k++) {
        const x = Math.round(rnd(k * 7 + n) * W), top = lo + rnd(k + n * 3) * (hi - lo), w = n > 20 ? 2 : n > 12 ? 3 : 5;
        R(x, top, w, HZ + 28 - top, col); for (let y = top + 10; y < HZ + 28; y += 14 + (k % 3) * 3) R(x - 1, y, w + 2, 1, leaf);
        for (let q = 0; q < 5; q++) R(x - 8 + rnd(k * 9 + q) * 16, top - 4 + rnd(k + q * 5) * 22, 5 + w, 2, leaf);
      }
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 4 ? '#4a8a58' : '#3a7448');
    } else if (i === 2) {
      disc(128, 100, 24, '#ffd070'); disc(128, 100, 20, '#fff0a0');
      for (let k = 0; k < 6; k++) R(20 + k * 40 + rnd(k) * 16, 30 + rnd(k + 4) * 44, 30 + rnd(k + 8) * 30, 2, k % 2 ? '#c06088' : '#8a4a90');
      hill(-30, 120, 80, '#5a2e60', 2); hill(150, 300, 74, '#5a2e60', 6);
      const tier = (cx, y, w, col) => { R(cx - w / 2, y, w, 7, col); b.fillStyle = col; for (let k = 0; k < 4; k++) b.fillRect(Math.round(cx - w / 2 - 5 + k), y - 1 - k + 3, Math.round(w + 10 - k * 2), 1); };
      [[212, 88, 34], [212, 77, 26], [212, 67, 18], [212, 59, 10]].forEach(([x, y, w]) => tier(x, y, w, '#3a1c44')); R(195, 95, 34, 14, '#3a1c44');
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, '#3a1c44');
      for (let k = 0; k < 30; k++) { const x = rnd(k * 3) * W, w = 10 + rnd(k + 9) * 14, y = HZ - 6 + rnd(k * 5) * 26; b.fillStyle = '#4c2452'; for (let q = 0; q < 4; q++) b.fillRect(Math.round(x - q), Math.round(y + q), Math.round(w + q * 2), 1); R(x, y + 4, w, 7, '#2e1638'); }
    } else {
      for (let k = 0; k < 70; k++) R(rnd(k) * W, rnd(k + 70) * (HZ - 10), 1, 1, k % 5 ? '#b8c0f0' : '#ffffff');
      disc(204, 36, 14, '#fff8d0'); disc(199, 32, 3, '#e8dcae'); disc(209, 41, 2, '#e8dcae');
      hill(-40, 130, 70, '#161646', 1); hill(120, 300, 80, '#12123c', 4);
      const tier = (cx, y, w) => { R(cx - w / 2, y, w, 11, '#1c1c50'); b.fillStyle = '#0c0c30'; for (let k = 0; k < 5; k++) b.fillRect(Math.round(cx - w / 2 - 8 + k * 1.5), y - 1 - k + 4, Math.round(w + 16 - k * 3), 1); };
      [[70, 92, 64], [70, 76, 50], [70, 61, 36], [70, 47, 22]].forEach(([x, y, w]) => tier(x, y, w)); R(60, 37, 20, 4, '#0c0c30'); R(69, 31, 2, 6, '#ffd870');
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 2 ? '#3a3a88' : '#16204e');
    }
    return c;
  }
  const BG = LOOK.map((_, i) => makeBg(i)), work = document.createElement('canvas'); work.width = W; work.height = H; const wg = work.getContext('2d', { willReadFrequently: true });
  function bgPixels(i, clock, party, off) {
    const t = calm ? 0 : clock, R = (x, y, w, h, col) => { wg.fillStyle = col; wg.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    wg.setTransform(1, 0, 0, 1, 0, 0); wg.fillStyle = `rgb(${LOOK[i].sky[0]})`; wg.fillRect(0, 0, W, H); wg.setTransform(1, 0, 0, 1, 0, off);      // 見下ろす角度に合わせて、遠景を上下にずらす
    wg.drawImage(BG[i], 0, 0);
    if (i === 0) {
      for (let k = 0; k < 5; k++) { const x = (rnd(k) * 340 + t * (3 + k)) % 340 - 60, y = 14 + k * 13; for (const [dx, dy, w] of [[0, 4, 44], [6, 0, 26], [22, 2, 30], [10, 8, 40]]) R(x + dx, y + dy, w, 5, dy === 8 ? '#dcecf4' : '#ffffff'); }
      for (let k = 0; k < 26; k++) if (rnd(k + Math.floor(t * 3 + k * 0.37)) > 0.45) R(rnd(k * 3) * W, HZ + 4 + rnd(k * 7) * 24, 3 + rnd(k) * 6, 1, '#e8f8ff');
    } else if (i === 1) {
      for (let k = 0; k < 14; k++) { const y = (rnd(k) * 150 + t * (14 + k % 5 * 4)) % 150 - 10, x = rnd(k * 5) * W + Math.sin(t * 1.3 + k) * 10; R(x, y, 3, 1, '#c8e8a0'); R(x + 1, y + 1, 2, 1, '#7ab870'); }
      wg.globalAlpha = 0.18; for (let k = 0; k < 4; k++) { wg.fillStyle = '#ffffe0'; wg.beginPath(); const x = 30 + k * 60 + Math.sin(t * 0.3 + k) * 6; wg.moveTo(x, 0); wg.lineTo(x + 16, 0); wg.lineTo(x - 30, 136); wg.lineTo(x - 56, 136); wg.fill(); } wg.globalAlpha = 1;
    } else if (i === 2) {
      for (let k = 0; k < 3; k++) { const x = (rnd(k + 3) * 300 + t * (9 + k * 3)) % 300 - 20, y = 34 + k * 14 + Math.sin(t * 2 + k) * 3, f = Math.sin(t * 9 + k) > 0 ? 1 : -1; R(x, y, 2, 1, '#2a1430'); R(x - 2, y - f, 2, 1, '#2a1430'); R(x + 2, y - f, 2, 1, '#2a1430'); }
      for (let k = 0; k < 30; k++) { const x = rnd(k * 3) * W, w = 10 + rnd(k + 9) * 14, y = HZ - 6 + rnd(k * 5) * 26; if (rnd(k + Math.floor(t * 0.7 + k * 0.3)) > 0.3) R(x + 2 + (k % 3) * 3, y + 6, 2, 2, '#ffd070'); }
    } else {
      for (let k = 0; k < 12; k++) if (Math.sin(t * 3 + k * 2.1) > 0.5) R(rnd(k * 5) * W, rnd(k * 5 + 70) * (HZ - 10), 1, 1, '#ffffff');
      for (let k = 0; k < 12; k++) if (rnd(k + Math.floor(t * 0.5 + k * 0.4)) > 0.35) R(46 + (k % 4) * 13 + (k > 7 ? 6 : 0), 97 - Math.floor(k / 4) * 16, 3, 4, '#ffd870');
      for (let k = 0; k < 10; k++) R(196 + Math.sin(t * 2 + k) * (2 + k), HZ + 4 + k * 2.6, 14 - k, 1, '#c8c890');
    }
    if (party) for (let k = 0; k < 3; k++) {                                            // 花火
      const u = clock / 2.4 + k * 0.37, n = Math.floor(u), f = u - n, cx = 40 + rnd(n * 3 + k) * 176, cy = 20 + rnd(n * 7 + k) * 50, col = ['#ffe070', '#ff8090', '#90e0ff', '#b0ffb0'][(n + k) % 4];
      if (f < 0.12) R(cx, cy + (0.12 - f) * 500, 1, 4, '#ffffff');
      else if (f < 0.9) for (let q = 0; q < 28; q++) { const a = q / 28 * 6.283, r = (f - 0.12) * (q % 2 ? 46 : 30); if (rnd(q + n) > f - 0.2) R(cx + Math.cos(a) * r, cy + Math.sin(a) * r + (f - 0.12) * (f - 0.12) * 30, f < 0.5 ? 2 : 1, f < 0.5 ? 2 : 1, col); }
    }
    return new Uint32Array(wg.getImageData(0, 0, W, H).data.buffer);
  }

  // ---- 状態 ----
  let s = Sim.create(0), mode = 'title', stage = 0, total = 0, retries = 0, shots = 0, clock = 0, bot = null, best = load('best'), intro = 0, endT = 0;
  const aim = { x: 0, y: 3 }; let firing = false, tapFire = 0, recoil = 0, shake = 0, flash = 0, parts = [], booms = [], trail = [], cardT = 0, lastFx = {};
  const keys = {};
  function show(id) { for (const k of ['title', 'result', 'fail', 'end', 'pause']) $(k).hidden = k !== id; }
  function card(a, b) { $('card').innerHTML = `<b>${a}</b><i>${b}</i>`; cardT = 2.2; }
  function begin(n, keep) {
    stage = n; s = Sim.create(n); mode = 'play'; parts = []; booms = []; trail = []; intro = calm ? 0 : 1; aim.x = 0; aim.y = Sim.TY + 1.4; firing = false; endT = 0;
    if (!keep) { total = 0; retries = 0; shots = 0; }
    show(''); Sound.init(); Sound.play(LOOK[n].song); card(ST[n].name, `${n + 1}面　${ST[n].en}`); document.activeElement?.blur();
  }
  function title() { mode = 'title'; stage = 0; s = Sim.create(0); parts = []; booms = []; show('title'); $('best').textContent = best ? `最高記録　${best.score}点　評価 ${best.rank}` : ''; Sound.play('title'); }
  const rankOf = v => v >= 19000 ? "S" : v >= 15000 ? "A" : v >= 11000 ? "B" : "C";
  function fx(name, v, gap = 60) { const now = performance.now(); if (now - (lastFx[name] || 0) < gap) return; lastFx[name] = now; Sound.fx(name, v); }
  function puff(x, y, z, n, col, sp, life = 26, grav = 6) { for (let k = 0; k < n; k++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * 0.8, vz: (Math.random() - 0.3) * sp, l: life * (0.6 + Math.random() * 0.6), m: life, c: col[k % col.length], grav }); }
  const CHIP = { i: ['#ffffff', '#ffe890', '#8a94b8'], k: ['#c8ecff', '#4a8ad0', '#96583a'], w: ['#f0c080', '#c08a4a', '#8a5a30'], s: ['#e0e4f0', '#a0a8c0', '#70788c'], b: ['#ff6a50', '#ffd060', '#402020'], D: ['#ff5a50', '#ffd060', '#fff0e0'] };
  function events() {
    for (const e of s.ev) {
      const k = e[0];
      if (k === 'fire') { fx('fire', 0, 0); recoil = 1; shake = Math.max(shake, 4); flash = 3; puff(Sim.MUZ[0], Sim.MUZ[1], Sim.MUZ[2] - 0.2, 7, ['#ffffff', '#d8d8e0', '#a8a8b8'], 2.4, 30, -1); shots++; }
      else if (k === 'hit') { fx(e[1] === 'i' ? 'clang' : e[1] === 's' || e[1] === 'k' ? 'stone' : 'wood', e[2], e[1] === 'i' ? 120 : 50); if (e[6] || e[2] > 0.5) puff(e[3], e[4], e[5] + 0.2, Math.ceil(e[2] * 6), CHIP[e[1]], 3 + e[2] * 3); if (e[6]) shake = Math.max(shake, 2 + e[2] * 3); }
      else if (k === 'off') { fx('off', 0, 70); }
      else if (k === 'boom') { fx('boom', 0, 0); shake = 12; booms.push({ x: e[1], y: e[2], z: e[3], t: 0 }); puff(e[1], e[2], e[3], 26, ['#ffffff', '#ffe060', '#ff8030', '#603030'], 9, 34); }
      else if (k === 'crack') { fx('stone', 1, 0); fx('pop', 0, 0); shake = Math.max(shake, 5); puff(e[1], e[2], e[3], 12, ['#96583a', '#c8845a', '#5a3424'], 5, 30); puff(e[1], e[2] + 0.1, e[3], 22, ['#ffffff', '#c8ecff', '#6ab0f0', '#4a8ad0'], 4.5, 36, 9); }
      else if (k === 'clang') { fx('clang', 0, 120); puff(e[1], e[2], e[3] + 0.2, 8, ['#ffffff', '#ffe890'], 5, 14); shake = Math.max(shake, 3); }
      else if (k === 'clear') { Sound.fx('clear'); }
      else if (k === 'fail') { Sound.fx('fail'); }
    }
  }
  function input() {
    const sp = 2.6 * Sim.DT * (keys.shift ? 0.4 : 1);
    if (keys.arrowleft || keys.a) aim.x -= sp; if (keys.arrowright || keys.d) aim.x += sp; if (keys.arrowup || keys.w) aim.y += sp; if (keys.arrowdown || keys.s) aim.y -= sp;
    aim.x = Math.max(-3.7, Math.min(3.7, aim.x)); aim.y = Math.max(0.3, Math.min(5.9, aim.y));
    const fire = firing || keys[' '] || keys.z || keys.enter || tapFire > 0; if (tapFire > 0) tapFire = s.cd <= 0 ? 0 : tapFire - 1;      // 短く押した分は、次に撃てるまで覚えておく
    if (fire && s.ballsLeft === 0 && s.phase === 'play') fx('empty', 0, 400);
    return { x: aim.x, y: aim.y, fire };
  }
  function finish() {
    if (s.phase === 'clear') {
      total += s.score;
      if (stage === ST.length - 1) {
        const rank = rankOf(total), order = 'CBAS'; mode = 'end'; Sound.play('end');
        if (!best || total > best.score) { best = { score: total, rank }; store('best', best); }
        $('end').querySelector('dl').innerHTML = `<dt>評価</dt><dd>${rank}</dd><dt>合計</dt><dd>${total}点</dd><dt>撃った弾</dt><dd>${shots}発</dd><dt>やり直した回数</dt><dd>${retries}回</dd>`; show('end');
      } else { mode = 'result'; $('result').querySelector('dl').innerHTML = `<dt>落としたブロック</dt><dd>${s.score - s.bonus}点</dd><dt>残った弾　${s.ballsLeft}発</dt><dd>${s.bonus}点</dd><dt>ここまでの合計</dt><dd>${total}点</dd>`; show('result'); }
    } else { mode = 'fail'; $('left').textContent = `台にブロックが${s.total - s.off}個残っています`; show('fail'); }
  }
  function tick() {
    clock += Sim.DT; if (cardT > 0 && (cardT -= Sim.DT) <= 0) $('card').textContent = '';
    if (mode === 'play') {
      if (intro > 0) intro = Math.max(0, intro - Sim.DT / 1.3);
      Sim.step(s, intro > 0.25 ? null : bot ? bot(s) : input()); events();
      if (s.phase !== 'play' && (endT += Sim.DT) > (s.phase === 'clear' ? 1.6 : 0.9)) finish();
    } else if (mode === 'title' || mode === 'end' || mode === 'result' || mode === 'fail') { Sim.step(s, null); events(); }
    if (mode !== 'pause') {
      if (recoil > 0) recoil = Math.max(0, recoil - 0.07); if (shake > 0) shake--; if (flash > 0) flash--;
      for (const p of parts) { p.x += p.vx * Sim.DT; p.y += p.vy * Sim.DT; p.z += p.vz * Sim.DT; p.vy -= p.grav * Sim.DT; p.l--; } parts = parts.filter(p => p.l > 0 && p.y > 0);
      for (const b of booms) b.t++; booms = booms.filter(b => b.t < 16);
      for (const q of s.balls) trail.push({ x: q.b.position.x, y: q.b.position.y, z: q.b.position.z, l: 9 }); for (const q of trail) q.l--; trail = trail.filter(q => q.l > 0);
    }
  }

  // ---- 描画 ----
  const lantern = x => { R3.box([x, 0.12, -1.2], R3.ID, [0.32, 0.12, 0.32], T.rock); R3.box([x, 0.75, -1.2], R3.ID, [0.11, 0.5, 0.11], T.rock); R3.box([x, 1.47, -1.2], R3.ID, [0.26, 0.22, 0.26], T.lamp, false, stage === 3 || stage === 2); R3.box([x, 1.76, -1.2], R3.ID, [0.4, 0.07, 0.4], T.dark); };
  function draw() {
    const L = LOOK[stage], S = ST[stage], k = intro * intro, orbit = mode === 'title' && !calm ? Math.sin(clock * 0.25) * 1.6 : 0;
    R3.look(orbit + Math.sin(k * 2.4) * 3, 3.2 + k * 1.8, 9.6 + k * 4.5, 0, 2.6, 0);
    R3.begin(bgPixels(stage, clock, mode === 'end', Math.round(R3.horizon() - HZ)));
    R3.ground(L.ground);
    for (const t of S.tables) R3.shadow(t.x + 0.25, t.z - 0.1, t.hx + 0.1, t.hz + 0.25, L.ground);
    lantern(-3.5); lantern(3.5);
    for (const t of S.tables) { R3.box([t.x, 0.08, t.z], R3.ID, [0.55, 0.08, 0.42], T.rock); R3.box([t.x, (t.y - 0.24) / 2 + 0.08, t.z], R3.ID, [0.2, (t.y - 0.24) / 2 - 0.08, 0.2], T.dark); R3.box([t.x, t.y - 0.12, t.z], R3.ID, [t.hx, 0.12, t.hz], T.lacquer, true); }
    for (const e of s.blocks) if (!e.gone) {
      const p = e.b.position, q = e.b.quaternion, P = [p.x, p.y, p.z];
      if (e.t === 'k') {                                                                  // 水瓶
        const u = R3.rot(q, [0, 1, 0]), at = k => [p.x + u[0] * k, p.y + u[1] * k, p.z + u[2] * k];
        R3.tube(at(-0.25), at(0.02), 0.17, 0.27, T.pot); R3.tube(at(0.02), at(0.25), 0.27, 0.2, T.pot, T.water); continue;
      }
      for (const a of e.parts) {
        const m = Math.min(...a.h), long = Math.max(...a.h) > m * 1.4, big = m > Sim.U * 0.6;
        const tex = e.t === 'D' ? { side: T.daruma, front: T.face } : e.t === 'b' ? T.powder : e.t === 's' ? T.ishigaki : e.t === 'i' ? T.plate : long && a.h[1] === m ? T.plank : T.wood;
        R3.box(P, q, a.h, tex, e.t !== 'D' && (long || (big && e.t !== 'w')), false, a.o);
      }
    }
    for (const h of s.shields) { const p = h.b.position; R3.box([p.x, p.y, p.z], R3.ID, [h.hx, h.hy, 0.08], T.shield); R3.box([p.x, p.y + h.hy + 2, p.z], R3.ID, [0.03, 2, 0.03], T.dark); }
    for (const q of s.balls) R3.ball(q.b.position.x, q.b.position.y, q.b.position.z, 0.2);
    if (mode !== 'title') {                                                               // 手前の大筒
      const P = [0, 1.55, 7.75], d = [aim.x - P[0], aim.y + 0.25 - P[1], 0.3 - P[2]], l = Math.hypot(...d), u = d.map(v => v / l), r = recoil * 0.3;
      const at = t => [P[0] + u[0] * (t - r), P[1] + u[1] * (t - r), P[2] + u[2] * (t - r)];
      R3.tube(at(-0.3), at(1.2), 0.33, 0.25, T.iron); R3.tube(at(1.2), at(1.5), 0.3, 0.31, T.gold, T.bore);
    }
    const sx = shake > 0 && !calm ? Math.round((Math.random() - 0.5) * Math.min(6, shake)) : 0, sy = shake > 0 && !calm ? Math.round((Math.random() - 0.5) * Math.min(6, shake)) : 0;
    g.fillStyle = '#1c1420'; if (sx || sy) g.fillRect(0, 0, W, H);
    R3.end(sx, sy);
    const dot = (x, y, z, size, col) => { const q = R3.proj(x, y, z); if (!q) return; const w = Math.max(1, Math.round(size * R3.F * q[2])); g.fillStyle = col; g.fillRect(Math.round(q[0] - w / 2) + sx, Math.round(q[1] - w / 2) + sy, w, w); };
    for (const q of trail) dot(q.x, q.y, q.z, 0.05 + q.l * 0.012, q.l > 5 ? '#ffffff' : '#c8c8d8');
    for (const p of parts) dot(p.x, p.y, p.z, 0.05 + 0.07 * p.l / p.m, p.c);
    for (const b of booms) { const q = R3.proj(b.x, b.y, b.z); if (!q) continue; const r = (6 + b.t * 3.2) * R3.F * q[2] / 30; g.fillStyle = b.t < 3 ? '#ffffff' : b.t < 8 ? '#ffe060' : '#ff8030'; for (let a = 0; a < 40; a++) { const an = a / 40 * 6.283, rr = r * (b.t < 4 ? Math.random() : 1); g.fillRect(Math.round(q[0] + Math.cos(an) * rr), Math.round(q[1] + Math.sin(an) * rr), b.t < 8 ? 3 : 2, b.t < 8 ? 3 : 2); } }
    if (flash > 0 && !calm) { const q = R3.proj(Sim.MUZ[0], Sim.MUZ[1], Sim.MUZ[2]); if (q) { g.fillStyle = flash > 1 ? '#ffffff' : '#ffe060'; for (let a = 0; a < 8; a++) { const an = a / 8 * 6.283; g.fillRect(Math.round(q[0] + Math.cos(an) * flash * 5) - 3, Math.round(q[1] + Math.sin(an) * flash * 4) - 3, 6, 6); } g.fillRect(Math.round(q[0]) - 7, Math.round(q[1]) - 7, 14, 14); } }
    if (mode === 'play' && intro < 0.25 && s.phase === 'play') {                           // 照準
      const q = R3.proj(aim.x, aim.y, 0.3), x = Math.round(q[0]), y = Math.round(q[1]), c = s.ballsLeft ? '#ffffff' : '#8a8a98', p = Math.floor(clock * 6) & 1;
      for (const [dx, dy, w, h] of [[-8 - p, 0, 5, 1], [4 + p, 0, 5, 1], [0, -8 - p, 1, 5], [0, 4 + p, 1, 5]]) { g.fillStyle = '#1c1420'; g.fillRect(x + dx - 1, y + dy - 1, w + 2, h + 2); g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); }
      g.fillStyle = '#ff5040'; g.fillRect(x, y, 1, 1);
    }
    if (mode === 'title') { $('info').textContent = ''; $('ammo').textContent = ''; }
    else { $('info').textContent = `${stage + 1}面　${total + s.score}点`; $('ammo').textContent = `弾 ${s.ballsLeft}　のこり ${s.total - s.off}個`; $('ammo').className = s.ballsLeft <= 3 ? 'low' : ''; }
  }

  // ---- 入力 ----
  const point = e => { const r = cv.getBoundingClientRect(), p = R3.unproj((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H, 0.3); aim.x = p[0]; aim.y = p[1]; };
  cv.addEventListener('pointermove', e => { if (mode === 'play') point(e); });
  cv.addEventListener('pointerdown', e => { if (mode !== 'play' || e.button > 0) return; e.preventDefault(); Sound.init(); point(e); firing = true; tapFire = 24; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { firing = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.repeat) { if (k.startsWith('arrow') || k === ' ') e.preventDefault(); return; }
    if (k === 'p' || k === 'escape') return pause(mode === 'play');
    if (k === 'm') return mute();
    if ((k === 'enter' || k === ' ') && mode !== 'play' && !(document.activeElement instanceof HTMLButtonElement)) { const q = ['title', 'result', 'fail', 'end', 'pause'].map($).find(v => !v.hidden); if (q) { e.preventDefault(); q.querySelector('.go').click(); } return; }
    keys[k] = true; if (k === ' ' || k === 'z' || k === 'enter') { tapFire = 24; Sound.init(); } if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  function pause(on) { if (on && mode === 'play') { mode = 'pause'; show('pause'); Sound.hush(true); } else if (!on && mode === 'pause') { mode = 'play'; show(''); Sound.hush(false); } }
  function mute() { Sound.toggle(); $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; }
  $('start').onclick = () => begin(0); $('next').onclick = () => begin(stage + 1, true); $('retry').onclick = () => { retries++; begin(stage, true); };
  $('quit').onclick = $('home').onclick = title; $('resume').onclick = () => pause(false); $('stop').onclick = () => pause(mode === 'play'); $('mute').onclick = mute;
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; firing = false; pause(true); });
  $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン';

  let acc = 0, prev = performance.now();
  function frame(now) { acc += Math.min(100, now - prev); prev = now; let n = 0; while (acc >= 1000 / 60 && n++ < 3) { tick(); acc -= 1000 / 60; } if (n > 2) acc = 0; draw(); requestAnimationFrame(frame); }
  title(); requestAnimationFrame(frame);
  window.game = { get s() { return s; }, get mode() { return mode; }, get stage() { return stage; }, get total() { return total; }, aim, set bot(f) { bot = f; }, begin, draw, tick };   // 動作確認用
}
