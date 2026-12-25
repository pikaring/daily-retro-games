// 宵闇便：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const T = 16, PW = 10, PH = 26, DT = 1 / 60;
  // タイル：0 空き、1 壁と床、2 水や電流、10+n 出入口 n
  function mk(name, w, h) { return { name, w, h, g: new Uint8Array(w * h), ents: [] }; }
  function box(a, x0, y0, x1, y1, v = 1) { for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) a.g[r * a.w + c] = v; }
  function frame(a, ground) { box(a, 0, 0, a.w - 1, 0); box(a, 0, 0, 0, a.h - 1); box(a, a.w - 1, 0, a.w - 1, a.h - 1); box(a, 0, ground, a.w - 1, a.h - 1); }
  function pit(a, c0, c1, r) { box(a, c0, r, c1, r + 1, 0); box(a, c0, r + 2, c1, r + 2, 2); }
  const put = (a, k, c, r) => a.ents.push({ k, c, r });
  const many = (a, s) => s.trim().split(/\s+/).forEach(q => { const [k, c, r] = q.split(','); put(a, k, +c, +r); });

  const A = [];
  { // 0 東埠頭
    const a = mk('東埠頭', 96, 28); frame(a, 24); box(a, 95, 22, 95, 23, 11);
    pit(a, 20, 22, 24); pit(a, 50, 52, 24);
    box(a, 12, 21, 15, 23); box(a, 28, 22, 33, 23); box(a, 30, 20, 33, 21); box(a, 40, 21, 43, 23);
    box(a, 66, 21, 69, 23); box(a, 70, 18, 73, 23); box(a, 74, 15, 77, 23); box(a, 78, 18, 81, 23); box(a, 82, 21, 85, 23);
    box(a, 42, 12, 71, 13); box(a, 60, 1, 62, 10);                // 高架と、ダッシュでくぐる壁
    box(a, 8, 18, 10, 18);
    many(a, 'c,6,23 T,9,17 K,46,11 d,17,20 d,36,19 t,31,19 r,46,23 d,56,20 j,63,20 t,72,17 d,67,9 r,52,11 c,88,23');
    A.push(a);
  }
  { // 1 松城旧市街
    const a = mk('松城旧市街', 96, 28); frame(a, 24); box(a, 0, 22, 0, 23, 11);
    pit(a, 34, 36, 24);
    box(a, 14, 21, 19, 23); box(a, 22, 19, 27, 23); box(a, 30, 21, 33, 23); box(a, 38, 22, 45, 23);
    box(a, 48, 20, 53, 23); box(a, 56, 18, 61, 23); box(a, 64, 16, 69, 23);
    box(a, 72, 20, 80, 23); box(a, 74, 22, 79, 23, 0); box(a, 72, 23, 73, 23, 0);   // ダッシュでくぐる蔵
    box(a, 89, 3, 95, 3); box(a, 89, 3, 89, 20); box(a, 93, 7, 94, 27); box(a, 95, 5, 95, 6, 12);   // 壁キックで登る吹き抜け
    many(a, 'c,8,23 D,67,15 T,78,23 r,12,23 d,24,15 t,31,20 r,41,21 j,50,16 d,58,14 t,60,17 r,84,23 d,86,18 d,91,12 c,83,23');
    A.push(a);
  }
  { // 2 赤神大橋
    const a = mk('赤神大橋', 112, 28); box(a, 0, 0, 111, 0); box(a, 0, 0, 0, 27); box(a, 111, 0, 111, 27);
    box(a, 0, 14, 29, 27); box(a, 76, 14, 111, 27); box(a, 30, 14, 75, 15); box(a, 30, 22, 75, 27);
    box(a, 48, 14, 58, 15, 0);                                   // 空中ジャンプがないと越えられない切れ目
    box(a, 34, 14, 36, 15, 0); box(a, 33, 16, 33, 19); box(a, 37, 16, 37, 19);
    box(a, 0, 12, 0, 13, 12); box(a, 111, 12, 111, 13, 13);
    many(a, 'c,4,13 d,14,10 r,20,13 t,26,13 d,42,10 T,31,21 j,44,19 d,60,19 r,66,21 J,72,21 c,62,13 r,68,13 j,72,10 c,80,13');
    A.push(a);
  }
  { // 3 赤神
    const a = mk('赤神', 40, 42); frame(a, 40); box(a, 0, 38, 0, 39, 13);
    box(a, 8, 35, 11, 35); box(a, 16, 31, 19, 31); box(a, 24, 27, 39, 28);
    box(a, 1, 18, 39, 19); box(a, 36, 18, 38, 19, 0); box(a, 30, 20, 31, 25);
    box(a, 35, 12, 35, 19); box(a, 1, 12, 35, 13);
    many(a, 'c,3,39 d,13,32 d,21,28 t,27,26 j,34,23 r,28,11 j,22,8 r,17,11 d,12,7 G,6,11');
    A.push(a);
  }
  // 装備とタンクに通し番号を振る
  const ITEM = { D: 'dash', K: 'kick', J: 'air', T: 'tank' }; let nItem = 0;
  for (const a of A) for (const e of a.ents) if (ITEM[e.k]) e.id = nItem++;
  const SIZE = { d: [16, 12], t: [14, 14], j: [14, 14], r: [10, 24] }, HP = { d: 2, t: 3, j: 4, r: 2 };
  const ARENA0 = 84 * T, ARENA1 = 111 * T, JAM = 52;

  function tile(s, c, r) {
    const a = A[s.area]; if (c < 0 || r < 0 || c >= a.w || r >= a.h) return 1;
    const v = a.g[r * a.w + c];
    if (v >= 10) return s.sealed || (v === 13 && !s.bossDead) ? 1 : v;
    if (s.arena && s.area === 2 && c === 83 && r < 14) return 1;
    return v;
  }
  function hit(s, x, y, w, h) {
    const c1 = Math.floor((x + w - 0.001) / T), r1 = Math.floor((y + h - 0.001) / T);
    for (let r = Math.floor(y / T); r <= r1; r++) for (let c = Math.floor(x / T); c <= c1; c++) if (tile(s, c, r) === 1) return true;
    return false;
  }
  function touch(s, x, y, w, h, f) {
    const c1 = Math.floor((x + w - 0.001) / T), r1 = Math.floor((y + h - 0.001) / T);
    for (let r = Math.floor(y / T); r <= r1; r++) for (let c = Math.floor(x / T); c <= c1; c++) { const v = tile(s, c, r); if (f(v)) return v; }
    return 0;
  }
  // 箱を動かす。壁に当たった向きを返す。
  function move(s, o, w, h, oy) {
    let wall = 0;
    o.x += o.vx;
    if (hit(s, o.x, o.y + oy, w, h)) { if (o.vx > 0) { o.x = Math.floor((o.x + w) / T) * T - w; wall = 1; } else { o.x = Math.floor(o.x / T) * T + T; wall = -1; } o.vx = 0; }
    o.y += o.vy;
    if (hit(s, o.x, o.y + oy, w, h)) { if (o.vy > 0) o.y = Math.floor((o.y + oy + h) / T) * T - h - oy; else o.y = Math.floor((o.y + oy) / T) * T + T - oy; o.vy = 0; }
    return wall;
  }
  const over = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

  function load(s) {
    s.en = []; s.bul = []; s.shots = []; s.boss = null; s.arena = false;
    if (s.noEn) return;
    for (const e of A[s.area].ents) if (SIZE[e.k]) {
      const [w, h] = SIZE[e.k]; const x = e.c * T + (T - w) / 2, y = e.r * T + T - h - (e.k === 'd' || e.k === 'j' ? 3 : 0);
      s.en.push({ k: e.k, x, y, ox: x, oy: y, w, h, hp: HP[e.k], dir: e.c % 2 ? 1 : -1, t: (e.c * 37) % 100, vx: 0, vy: 0, fl: 0 });
    }
  }
  function create() {
    const s = { t: 0, area: 0, ab: { dash: false, kick: false, air: false }, got: 0, data: 100, hits: 0, deaths: 0, bossDead: false, arena: false, done: false, over: false, jam: false,
      p: { x: 3 * T, y: 24 * T - PH, vx: 0, vy: 0, face: 1, ground: true, hp: 5, max: 5, dashT: 0, dashDir: 1, dashCd: 0, ad: true, aj: true, kl: 0, lock: 0, inv: 0, jb: 0, coy: 0, pj: false, pd: false, cd: 0, dead: 0, sx: 3 * T, sy: 24 * T - PH, slide: 0, up: false },
      st: { area: 0, x: 6 * T + 3, y: 24 * T - PH, on: false }, en: [], bul: [], shots: [], boss: null, ev: [] };
    load(s); return s;
  }
  function clone(s) {
    return { ...s, ab: { ...s.ab }, p: { ...s.p }, st: { ...s.st }, en: s.en.map(e => ({ ...e })), bul: s.bul.map(e => ({ ...e })), shots: s.shots.map(e => ({ ...e })), boss: s.boss && { ...s.boss }, ev: [] };
  }
  function hurt(s, d, fromX) {
    const p = s.p; if (p.inv > 0 || p.dashT > 0 || p.dead > 0) return false;
    p.hp -= d; s.hits++; s.data -= 1; p.inv = 70; p.lock = 12; p.kl = 12; p.vx = (p.x + PW / 2 < fromX ? -1 : 1) * 1.6; p.vy = -2.4; s.ev.push('hurt');
    if (p.hp <= 0) { p.dead = 70; s.deaths++; s.ev.push('die'); }
    return true;
  }
  function travel(s, id) {
    const to = A.findIndex((a, i) => i !== s.area && a.g.includes(10 + id)), a = A[to], i = a.g.lastIndexOf(10 + id), c = i % a.w, r = (i / a.w) | 0, p = s.p;
    s.area = to; p.x = c === 0 ? T + 2 : c * T - PW - 2; p.y = (r + 1) * T - PH; p.vx = p.vy = 0; p.dashT = 0; p.sx = p.x; p.sy = p.y; load(s); s.ev.push('area');
  }
  function respawn(s) {
    const p = s.p; s.data -= 10; if (s.data <= 0) { s.data = 0; s.over = true; return; }
    s.area = s.st.area; p.x = s.st.x; p.y = s.st.y; p.vx = p.vy = 0; p.hp = p.max; p.inv = 90; p.dashT = 0; p.lock = 0; p.kl = 0; p.sx = p.x; p.sy = p.y; load(s); s.ev.push('back');
  }

  function step(s, inp) {
    s.ev = []; if (s.done || s.over) return;
    s.t++; s.jam = false;
    const p = s.p, ab = s.ab;
    if (p.dead > 0) { if (--p.dead === 0) respawn(s); return; }
    const jp = inp.jump && !p.pj, dp = inp.dash && !p.pd; p.pj = !!inp.jump; p.pd = !!inp.dash; p.up = !!inp.u;
    let dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (p.lock > 0) { p.lock--; dir = 0; }
    if (p.inv > 0) p.inv--; if (p.dashCd > 0) p.dashCd--; if (p.cd > 0) p.cd--;
    if (jp) p.jb = 6; else if (p.jb > 0) p.jb--;
    if (dir && p.dashT <= 0 && p.kl <= 0) p.face = dir;
    if (dp && ab.dash && p.dashT <= 0 && p.dashCd <= 0 && p.lock <= 0 && (p.ground || p.ad)) {
      p.dashT = 12; p.dashDir = dir || p.face; p.face = p.dashDir; if (!p.ground) p.ad = false; p.dashCd = 30; p.kl = 0; s.ev.push('dash');
    }
    p.slide = 0;
    if (p.dashT > 0) {
      const stand = !hit(s, p.x, p.y, PW, PH);
      p.vx = p.dashDir * 4.2; p.vy = 0; p.dashT--;
      if (p.dashT <= 0 && !stand) p.dashT = 1;                     // 低いすき間の中では立てないので、抜けるまで滑る
      if (p.jb > 0 && p.ground && stand) p.dashT = 0;
    }
    if (p.dashT <= 0) {
      if (p.kl > 0) p.kl--; else p.vx = dir * 1.7;
      p.vy = Math.min(6, p.vy + 0.28);
      const wall = p.ground ? 0 : hit(s, p.x + 1, p.y + 2, PW, PH - 4) ? 1 : hit(s, p.x - 1, p.y + 2, PW, PH - 4) ? -1 : 0;
      if (wall && ab.kick && dir === wall && p.vy > 1.1) { p.vy = 1.1; p.slide = wall; }
      if (p.jb > 0 && (p.ground || p.coy > 0)) { p.vy = -5.6; p.jb = 0; p.coy = 0; s.ev.push('jump'); }
      else if (jp && wall && ab.kick) { p.vy = -5.2; p.vx = -wall * 2.4; p.kl = 9; p.face = -wall; p.jb = 0; s.ev.push('kick'); }
      else if (jp && ab.air && p.aj && !p.ground && p.coy <= 0) { p.vy = -5.6; p.aj = false; p.jb = 0; s.ev.push('air'); }
      if (!inp.jump && p.vy < -2) p.vy = -2;
    }
    const oy = p.dashT > 0 ? PH - 12 : 0, w = move(s, p, PW, PH - oy, oy);
    if (w && p.dashT > 0 && hit(s, p.x, p.y, PW, PH)) p.dashDir = -p.dashDir;
    p.ground = p.vy >= 0 && hit(s, p.x, p.y + PH, PW, 1);
    if (p.ground) {
      p.ad = p.aj = true; p.coy = 6;
      const r = Math.floor((p.y + PH) / T); if (tile(s, Math.floor(p.x / T), r) === 1 && tile(s, Math.floor((p.x + PW - 1) / T), r) === 1 && p.dashT <= 0) { p.sx = p.x; p.sy = p.y; }
    } else if (p.coy > 0) p.coy--;
    if (touch(s, p.x, p.y + oy, PW, PH - oy, v => v === 2)) { const d = p.inv; p.inv = 0; p.dashT = 0; hurt(s, 1, p.x); p.inv = Math.max(d, p.inv); p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; p.kl = 0; p.lock = 20; }
    const door = touch(s, p.x, p.y + oy, PW, PH - oy, v => v >= 10); if (door) { travel(s, door - 10); return; }

    // 置いてある物
    for (const e of A[s.area].ents) {
      const ex = e.c * T, ey = e.r * T;
      if (!over(p.x, p.y, PW, PH, ex, ey, T, T)) continue;
      if (e.id !== undefined && !(s.got >> e.id & 1)) {
        s.got |= 1 << e.id; const k = ITEM[e.k];
        if (k === 'tank') { p.max++; p.hp = p.max; } else ab[k] = true; s.ev.push('item:' + k);
      } else if (e.k === 'c') {
        if (!s.st.on || s.st.area !== s.area || s.st.x !== ex + 3 || p.hp < p.max) { s.st = { area: s.area, x: ex + 3, y: ey + T - PH, on: true }; p.hp = p.max; s.ev.push('save'); }
      } else if (e.k === 'G') { s.done = true; s.ev.push('done'); return; }
    }
    // ショット
    if (inp.shoot && p.cd <= 0 && s.shots.length < 3 && p.dashT <= 0) {
      p.cd = 9; s.shots.push(inp.u ? { x: p.x + PW / 2 - 1, y: p.y - 2, vx: 0, vy: -5, l: 22 } : { x: p.x + PW / 2 + p.face * 8 - 2, y: p.y + 6, vx: p.face * 5, vy: 0, l: 22 }); s.ev.push('shot');
    }
    for (const q of s.shots) {
      q.x += q.vx; q.y += q.vy; q.l--; const w2 = q.vx ? 5 : 3, h2 = q.vx ? 3 : 5;
      if (hit(s, q.x, q.y, w2, h2)) { q.l = 0; continue; }
      for (const e of s.en) if (e.hp > 0 && over(q.x, q.y, w2, h2, e.x, e.y, e.w, e.h)) { e.hp--; e.fl = 6; q.l = 0; s.ev.push(e.hp > 0 ? 'hit' : 'kill:' + (e.x + e.w / 2 | 0) + ':' + (e.y + e.h / 2 | 0)); break; }
      const b = s.boss; if (q.l > 0 && b && over(q.x, q.y, w2, h2, b.x, b.y, b.w, b.h)) { b.hp--; b.fl = 6; q.l = 0; s.ev.push('hit'); }
    }
    s.shots = s.shots.filter(q => q.l > 0);
    foes(s); bossStep(s);
    for (const q of s.bul) {
      q.x += q.vx; q.y += q.vy; q.l--;
      if (hit(s, q.x, q.y, 4, 4)) q.l = 0; else if (over(q.x, q.y, 4, 4, p.x, p.y + oy, PW, PH - oy) && hurt(s, 1, q.x)) q.l = 0;
    }
    s.bul = s.bul.filter(q => q.l > 0);
    if (s.data <= 0) { s.data = 0; s.over = true; }
  }
  function fire(s, x, y, tx, ty, sp, turn = 0) {
    const a = Math.atan2(ty - y, tx - x) + turn; s.bul.push({ x: x - 2, y: y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 150 }); s.ev.push('fire');
  }
  function foes(s) {
    const p = s.p, px = p.x + PW / 2, py = p.y + PH / 2, oy = p.dashT > 0 ? PH - 12 : 0;
    for (const e of s.en) {
      if (e.hp <= 0) continue; if (e.fl > 0) e.fl--;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, dx = px - ex, dy = py - ey;
      if (Math.abs(dx) > 230 || Math.abs(dy) > 170) continue;
      e.t++;
      if (e.k === 'd') {
        e.x += e.dir * 0.6; e.y = e.oy + Math.sin(e.t * 0.05) * 9;
        if (Math.abs(e.x - e.ox) > 52 || hit(s, e.x, e.y, e.w, e.h)) { e.dir = -e.dir; e.x += e.dir * 1.2; }
      } else if (e.k === 't') {
        if (e.t % 110 === 0 && Math.hypot(dx, dy) < 170) fire(s, ex, ey - 2, px, py, 1.6);
      } else if (e.k === 'j') {
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 4) { const nx = e.x + dx / d * 0.3, ny = e.y + dy / d * 0.3; if (Math.hypot(nx - e.ox, ny - e.oy) < 64) { e.x = nx; e.y = ny; } }
        if (d < JAM) { s.data -= 0.05; s.jam = true; }
      } else if (e.k === 'r') {
        const chase = Math.abs(dx) < 110 && Math.abs(dy) < 40, g = hit(s, e.x, e.y + e.h, e.w, 1);
        if (chase) { e.dir = dx > 0 ? 1 : -1; e.vx = e.dir * 1.5; }
        else { if (g && !hit(s, e.x + e.dir * 8, e.y + e.h, e.w, 1)) e.dir = -e.dir; e.vx = e.dir * 0.5; }
        e.vy = Math.min(6, e.vy + 0.28);
        const w = move(s, e, e.w, e.h, 0);
        if (w) { if (chase && g) e.vy = -4.6; else if (!chase) e.dir = -e.dir; }
        if (touch(s, e.x, e.y, e.w, e.h, v => v === 2)) { e.hp = 0; continue; }
      }
      if (over(e.x, e.y, e.w, e.h, p.x, p.y + oy, PW, PH - oy) && hurt(s, 1, ex) && e.k === 'r') { s.data -= 4; s.ev.push('steal'); }
    }
  }
  // ボス：回収機。突進、連射、妨害波を順に出す。
  function bossStep(s) {
    const p = s.p;
    if (s.area !== 2 || s.bossDead || s.noEn) return;
    if (!s.arena) { if (p.x > 87 * T && p.y < 14 * T) { s.arena = true; s.boss = { x: 104 * T, y: 14 * T - 34, w: 36, h: 34, hp: 60, st: 'idle', t: 50, dir: -1, n: 0, r: 0, fl: 0 }; s.ev.push('boss'); } return; }
    const b = s.boss, px = p.x + PW / 2, py = p.y + PH / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, mad = b.hp <= 30, oy = p.dashT > 0 ? PH - 12 : 0;
    if (b.fl > 0) b.fl--;
    if (b.hp <= 0) { s.bossDead = true; s.arena = false; s.boss = null; s.bul = []; s.ev.push('bossdie:' + (bx | 0) + ':' + (by | 0)); return; }
    b.t--; b.r = 0;
    if (b.st === 'idle') {
      b.dir = px < bx ? -1 : 1;
      if (b.t <= 0) { b.st = ['aim', 'volley', 'aim', 'jam'][b.n++ % 4]; b.t = b.st === 'aim' ? 34 : b.st === 'volley' ? (mad ? 70 : 42) : 80; s.ev.push('b' + b.st); }
    } else if (b.st === 'aim') { if (b.t <= 0) b.st = 'charge'; }
    else if (b.st === 'charge') {
      b.x += b.dir * (mad ? 3.9 : 3.2);
      if (b.x <= ARENA0 || b.x + b.w >= ARENA1) { b.x = Math.max(ARENA0, Math.min(ARENA1 - b.w, b.x)); b.st = 'idle'; b.t = mad ? 26 : 44; s.ev.push('thud'); }
    } else if (b.st === 'volley') {
      if (b.t % 14 === 0) fire(s, bx + b.dir * 14, by - 8, px, py, 2, ((b.t / 14) % 3 - 1) * 0.16);
      if (b.t <= 0) { b.st = 'idle'; b.t = mad ? 26 : 44; }
    } else if (b.st === 'jam') {
      b.r = Math.min(84, (80 - b.t) * 2.4);
      if (Math.hypot(px - bx, py - by) < b.r) { s.data -= mad ? 0.16 : 0.12; s.jam = true; }
      if (b.t <= 0) { b.st = 'idle'; b.t = mad ? 26 : 44; }
    }
    if (over(b.x, b.y, b.w, b.h, p.x, p.y + oy, PW, PH - oy)) hurt(s, 2, bx);
  }
  // 評価：届いた情報の割合と、かかった時間で決める。
  function rank(s) { const m = s.t / 3600; return s.data >= 85 && m < 8 ? 'S' : s.data >= 70 ? 'A' : s.data >= 45 ? 'B' : 'C'; }

  root.Sim = { T, PW, PH, DT, A, ITEM, JAM, ARENA0, create, clone, step, load, tile, hit, rank, nItem };
  if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
