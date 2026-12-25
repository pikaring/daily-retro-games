// 宵闇便：キャラクターの絵。関節ごとに体を組み立て、小さな画面に描いてから輪郭線を付ける。
{
  const BW = 72, BH = 56, OX = 36, OY = 46, buf = new Uint8Array(BW * BH);
  let rot = 0, rcx = 0, rcy = 0;
  const clear = () => { buf.fill(0); rot = 0; };
  function P(x, y, c) {
    if (rot) { const dx = x - rcx, dy = y - rcy, cs = Math.cos(rot), sn = Math.sin(rot); x = rcx + dx * cs - dy * sn; y = rcy + dx * sn + dy * cs; }
    const ix = Math.round(x) + OX, iy = Math.round(y) + OY; if (ix >= 0 && iy >= 0 && ix < BW && iy < BH) buf[iy * BW + ix] = c;
  }
  function rect(x0, y0, x1, y1, c) { const st = rot ? 0.5 : 1; for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) P(x, y, c); }
  function dab(x, y, w, c) { const h = (w - 1) / 2; rect(x - h, y - h, x + h, y + h, c); }
  // 太さ w の線を、下向きを 0 とした角度 a で引く。先端の位置を返す。
  function limb(x, y, a, len, w, c, hi) {
    const sx = Math.sin(a), sy = Math.cos(a);
    for (let t = 0; t <= len; t += 0.5) dab(x + sx * t, y + sy * t, w, c);
    if (hi) for (let t = 0.5; t <= len - 0.5; t += 0.5) P(x + sx * t + sy * 0.6, y + sy * t - sx * 0.6, hi);
    return [x + sx * len, y + sy * len];
  }
  // 面を、上と前を明るく、下と後ろを暗く塗る。
  function sbox(x0, y0, x1, y1, li, mid, dk) { rect(x0, y0, x1, y1, mid); rect(x0 + 1, y0, x1 - 1, y0, li); rect(x1, y0 + 1, x1, y1 - 1, li); rect(x0 + 1, y1, x1 - 1, y1, dk); rect(x0, y0 + 1, x0, y1 - 1, dk); P(x0, y0, 0); P(x1, y0, 0); P(x0, y1, 0); P(x1, y1, 0); }
  function outline() { for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) { const i = y * BW + x; if (!buf[i] && (buf[i - 1] | buf[i + 1] | buf[i - BW] | buf[i + BW]) & 127 && (buf[i - 1] !== 15 && buf[i - 1] || buf[i + 1] !== 15 && buf[i + 1] || buf[i - BW] !== 15 && buf[i - BW] || buf[i + BW] !== 15 && buf[i + BW])) buf[i] = 15; } }
  function blit(g, X, Y, flip, pal, flash, k = 1) {
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const c = buf[y * BW + x]; if (!c) continue; g.fillStyle = flash && c !== 15 ? '#ffffff' : pal[c]; g.fillRect(X + (flip ? -(x - OX) - 1 : x - OX) * k, Y + (y - OY) * k, k, k); }
  }

  const FEMALE = [[-2, 1], [-2, 2], [-2, 3], [-2, 3], [-2, 2], [-1, 1], [-1, 1], [-2, 1], [-2, 2], [-2, 2]];
  const BULKY = [[-3, 2], [-3, 3], [-3, 3], [-3, 3], [-3, 2], [-3, 2], [-2, 2], [-3, 2], [-3, 2], [-3, 2]];
  // po：関節の角度。st：体つきと持ち物。
  function puppet(po, st, clock) {
    clear();
    const hy = -13 + (po.drop || 0), lean = po.lean || 0; rot = po.rot || 0; rcx = 0; rcy = hy;
    const shx = lean * 9, shy = hy - 9;
    // 奥の腕と脚
    let e = limb(shx - 1, shy + 1, po.ub, 4.5, 2, 14); e = limb(e[0], e[1], po.ub + po.eb, 4, 2, 14); dab(e[0], e[1], 2, 5);
    let k = limb(-1, hy, po.tb, 6.5, 3, 14), f = limb(k[0], k[1], po.tb - po.bb, 4.5, 3, 14); f = limb(f[0], f[1], po.tb - po.bb, 2.5, 3, 5); dab(f[0] + 1.5, f[1], 2, 5);
    if (st.bag) { rect(-5, hy - 5, -3, hy - 1, 11); rect(-5, hy - 5, -5, hy - 1, 13); if (Math.floor(clock * 5) & 1) P(-4, hy - 3, 12); }
    // 胴
    const rows = st.female ? FEMALE : BULKY, n = st.coat ? 16 : 10;
    for (let r = 0; r < n; r++) {
      const [b, fr] = rows[Math.min(r, 9)], y = shy + r, xo = Math.round(lean * (9 - Math.min(r, 9)));
      rect(xo + b - (r > 9 ? 1 : 0), y, xo + fr + (r > 9 ? 1 : 0), y, 2); P(xo + fr + (r > 9 ? 1 : 0), y, 1); P(xo + b - (r > 9 ? 1 : 0), y, 3);
      if (st.female) { if (r > 0) P(xo, y, 4); if (r === 7) rect(xo + b, y, xo + fr, y, 5); if (r === 2) P(xo + fr, y, 12); }
      else if (st.coat) { if (r === 6) rect(xo + b, y, xo + fr, y, 3); }
      else { if (r === 1 || r === 2) rect(xo, y, xo + fr - 1, y, 1); if (r === 7) rect(xo + b, y, xo + fr, y, 5); }
    }
    if (st.bag) for (let r = 0; r < 8; r++) P(Math.round(lean * (9 - r)) + 2 - Math.floor(r * 0.6), shy + 1 + r, 13);     // たすき掛けのベルト
    // 手前の脚
    k = limb(1, hy, po.tf, 6.5, 3, 2, st.female ? 4 : 1); dab(k[0], k[1], 3, st.female ? 5 : 3); f = limb(k[0], k[1], po.tf - po.bf, 4.5, 3, 2, 1); f = limb(f[0], f[1], po.tf - po.bf, 2.5, 3, 5); dab(f[0] + 1.5, f[1], 2, 5);
    if (st.coat) rect(-3, hy + 1, 3, hy + 6, 2), rect(3, hy + 1, 3, hy + 6, 1), rect(-3, hy + 1, -3, hy + 6, 3);
    // 頭
    const hx = Math.round(shx + lean * 3), ny = shy - 1;
    if (st.helmet) {
      rect(hx - 2, ny - 7, hx + 2, ny - 7, 1); rect(hx - 3, ny - 6, hx + 3, ny - 2, 2); rect(hx - 3, ny - 6, hx - 3, ny - 2, 3); rect(hx - 2, ny - 1, hx + 1, ny - 1, 3);
      rect(hx, ny - 5, hx + 3, ny - 4, 4); P(hx + 3, ny - 5, 12); P(hx - 1, ny - 6, 1);
    } else if (st.fullface) {
      rect(hx - 2, ny - 8, hx + 2, ny - 8, 5); rect(hx - 3, ny - 7, hx + 3, ny - 2, 5); rect(hx - 2, ny - 1, hx + 2, ny - 1, 5);
      rect(hx - 2, ny - 8, hx + 1, ny - 8, 13); P(hx - 3, ny - 6, 13); P(hx - 3, ny - 5, 13); P(hx - 1, ny - 7, 1); P(hx, ny - 7, 12);
      rect(hx, ny - 6, hx + 3, ny - 4, 10); rect(hx, ny - 4, hx + 3, ny - 4, 16); P(hx + 2, ny - 6, 12); P(hx + 3, ny - 6, 12); P(hx + 3, ny - 5, 12);   // 鏡のようなシールド
      rect(hx - 3, ny - 2, hx + 3, ny - 2, 4); P(hx + 1, ny - 1, 13);
    } else {
      rect(hx - 1, ny, hx, ny, 7);
      rect(hx - 1, ny - 5, hx + 2, ny - 1, 6); P(hx + 2, ny - 1, 0); P(hx - 1, ny - 1, 7); P(hx + 1, ny - 4, 15); P(hx + 1, ny - 2, 4);
      if (st.hat) { rect(hx - 2, ny - 8, hx + 2, ny - 6, 8); rect(hx - 4, ny - 5, hx + 4, ny - 5, 8); rect(hx - 2, ny - 6, hx + 2, ny - 6, 3); }
      else {
        rect(hx - 2, ny - 7, hx + 1, ny - 7, 8); rect(hx - 3, ny - 6, hx + 2, ny - 6, 8); rect(hx - 3, ny - 5, hx, ny - 5, 8); rect(hx - 3, ny - 4, hx - 1, ny - 4, 8); rect(hx - 3, ny - 3, hx - 2, ny - 1, 8);
        P(hx - 1, ny - 7, 9); P(hx, ny - 6, 9); P(hx - 2, ny - 5, 9); P(hx + 1, ny - 6, 9);
      }
    }
    if (st.tail) {                                                                                                    // 後ろで結んだ髪
      const sw = po.tail ?? 0.3, up = po.tailUp ?? 1, ty = st.fullface ? ny - 2 : ny - 4;
      for (let i = 0; i < 9; i++) { const w = Math.sin(clock * 9 + i * 0.9) * (i * 0.16); dab(hx - 3 - i * sw - (i > 5 ? 0.5 : 0), ty + i * up * 0.9 + w, i < 6 ? 2 : 1, i % 3 === 1 ? 9 : 8); }
    }
    // 手前の腕
    e = limb(shx, shy + 1, po.uf, 4.5, 2, 2, 1); const fa = po.uf + po.ef; e = limb(e[0], e[1], fa, 4, 2, 1); dab(e[0], e[1], 2, 5);
    if (st.gun) { const g2 = limb(e[0], e[1], fa, 3.5, 2, 13); P(g2[0], g2[1], 10); P(e[0] - Math.cos(fa) * 1.5, e[1] + Math.sin(fa) * 1.5, 13); }
    if (st.carry) { rect(e[0] - 1, e[1] - 6, e[0] + 5, e[1] + 1, 5); rect(e[0], e[1] - 7, e[0] + 4, e[1] - 7, 13); rect(e[0] + 2, e[1] - 4, e[0] + 5, e[1] - 2, 10); P(e[0] + 5, e[1] - 4, 12); rect(e[0] - 1, e[1] + 1, e[0] + 5, e[1] + 1, 4); }   // 外したヘルメット
    rot = 0; outline();
  }
  const HERO = { 1: '#8e98c8', 2: '#3c3e58', 3: '#22222e', 4: '#e8305a', 5: '#17171f', 6: '#f6cfa8', 7: '#d89a78', 8: '#9a3cc0', 9: '#e08af4', 10: '#3ef0e0', 11: '#ffb020', 12: '#ffffff', 13: '#5c6088', 14: '#2a2a3c', 15: '#0c0b18', 16: '#1a8a9a' };
  const CHASER = { 1: '#7a70a0', 2: '#4c4270', 3: '#2e2848', 4: '#ff3a4a', 5: '#14121c', 12: '#ffffff', 13: '#14121c', 14: '#2a2444', 15: '#0c0b18' };
  const CLIENT = { 1: '#e0c8a0', 2: '#b8a078', 3: '#8a7250', 4: '#c06a5a', 5: '#3a3040', 6: '#f6cfa8', 7: '#d89a78', 8: '#3a3040', 12: '#ffffff', 13: '#3a3040', 14: '#6a5840', 15: '#0c0b18' };
  const run = (ph, amp = 0.9) => { const s1 = Math.sin(ph), c1 = Math.cos(ph); return { tf: s1 * amp, bf: 0.2 + Math.max(0, c1) * 1.1, tb: -s1 * amp, bb: 0.2 + Math.max(0, -c1) * 1.1, uf: -s1 * 0.8, ef: 1.0, ub: s1 * 0.8, eb: 1.0, lean: 0.16, drop: Math.abs(c1) > 0.7 ? 1 : 0, tail: 1, tailUp: 0.25 }; };
  let hero = function (g, X, Y, face, o, clock, k = 1) {
    let po;
    if (o.dash) po = { rot: -1.2, drop: 8, tf: 0.3, bf: 0.1, tb: -0.15, bb: 0.6, uf: 0.9, ef: 0.4, ub: -0.4, eb: 0.3, tail: 0.2, tailUp: -0.9 };
    else if (o.hurt) po = { lean: -0.25, tf: 0.5, bf: 0.2, tb: -0.4, bb: 0.6, uf: -0.9, ef: -0.4, ub: -1.5, eb: -0.2, tail: -0.6, tailUp: 0.6 };
    else if (o.slide) po = { lean: 0.05, tf: 0.9, bf: 1.3, tb: 0.3, bb: 0.9, uf: 2.2, ef: 0.5, ub: 1.7, eb: 0.5, tail: 0.3, tailUp: -0.8 };
    else if (o.air) po = o.vy < 0 ? { lean: 0.06, tf: 1.1, bf: 1.5, tb: -0.1, bb: 0.6, uf: 2.5, ef: 0.2, ub: -0.9, eb: 0.4, tail: 0.5, tailUp: 0.9 } : { lean: 0.02, tf: 0.5, bf: 0.7, tb: -0.5, bb: 0.5, uf: 2.0, ef: 0.5, ub: -1.9, eb: -0.3, tail: 0.4, tailUp: -0.9 };
    else if (o.run) po = run(o.x * 0.17);
    else { const d = Math.sin(clock * 2.6) > 0.3 ? 1 : 0; po = { tf: 0.14 + d * 0.12, bf: 0.14 + d * 0.3, tb: -0.2 - d * 0.1, bb: 0.1 + d * 0.3, uf: 0.2, ef: 0.5, ub: -0.25, eb: 0.3, drop: d, tail: 0.3, tailUp: 1 }; }
    if (o.reach) { po.uf = 2.7; po.ef = 0.9; po.ub = 2.4; po.eb = 1.0; }
    if (o.bare) { po.uf = 0.5; po.ef = 1.3; po.tail = 1.05; po.tailUp = 0.12; }
    if (o.shoot && !o.dash) { po.uf = o.up ? 3.0 : 1.5; po.ef = 0.1; po.ub = o.up ? 0.4 : 1.0; po.eb = 0.9; }
    puppet(po, { female: true, bag: true, gun: !o.bare && !o.reach, tail: true, fullface: !o.bare, carry: o.bare }, clock); blit(g, X, Y, face < 0, HERO, false, k);
  }
  let chaser = function (g, X, Y, dir, x, flash, clock) { const po = run(x * 0.2, 0.8); po.uf = 1.3; po.ef = 0.2; po.lean = 0.25; puppet(po, { helmet: true }, clock); blit(g, X, Y, dir < 0, CHASER, flash); }
  let client = function (g, X, Y, clock) {
    puppet({ tf: 0.08, bf: 0, tb: -0.08, bb: 0, uf: 1.9, ef: 0.9, ub: -0.1, eb: 0.2 }, { coat: true, hat: true }, clock); blit(g, X, Y, false, CLIENT);
    g.fillStyle = '#8a93b8'; g.fillRect(X + 5, Y - 44, 1, 20);
    for (let r = 0; r < 6; r++) { const w = 6 + r * 3; g.fillStyle = r < 2 ? '#e84a7a' : r < 4 ? '#c2306e' : '#8a1e50'; g.fillRect(X + 5 - w, Y - 46 + r, w * 2 + 1, 1); } g.fillStyle = '#0c0b18'; g.fillRect(X - 16, Y - 40, 43, 1);
  }

  // 機械の敵は、文字で描いた絵を使う。
  const INK = { a: '#dfe5f6', b: '#98a2c6', c: '#5a6488', d: '#343a5c', k: '#14121c', r: '#ff3a4a', w: '#ffffff', y: '#ffd24a', o: '#ff8a3a', m: '#ff8ac4', n: '#d23a80', p: '#7a1848', e: '#3ef0e0' };
  const art = rows => rows.map(r => [...r]);
  function paint(g, a, x, y, flip, flash) { for (let r = 0; r < a.length; r++) for (let c = 0; c < a[r].length; c++) { const ch = a[r][c]; if (ch === '.') continue; g.fillStyle = flash && ch !== 'k' ? '#ffffff' : INK[ch]; g.fillRect(x + (flip ? a[r].length - 1 - c : c), y + r, 1, 1); } }
  const DRONE = art([
    '..kkkkkkkkkkkk..', '.kaaaaaaaaaaaak.', 'kabbbbbbbbbbbbck', 'kabkkkkbbbbccbck', 'kbkrrwrkbbbbbbck', 'kbkrrrrkbbdddbck', 'kbbkkkkbbbbbbbck', '.kccccccccccccck', '..kkdkkkkkkdkkk.', '...kdk.yy.kdk...', '...kk..oo..kk...', '................']);
  const TURRET = art([
    '....kkkkkk....', '...kaaaaaak...', '..kabbbbbbck..', '.kabbkkkkbbck.', '.kabkrrwrkbck.', '.kabkrrrrkbck.', '.kcbbkkkkbcck.', '..kccccccckk..', '..kkabbbbckk..', '.kaabbbbbbcck.', '.kabbcbbcbbck.', 'kabbbbbbbbbbck', 'kbbdbbbddbbbdk', 'kkkkkkkkkkkkkk']);
  const JAMMER = art([
    '......kk......', '.....kwmk.....', '..k..kmnk..k..', '.kpk.kmnk.kpk.', 'kpnmkkmnkknnpk', '.kmnnmnnnnnpk.', 'kmnnwwwnnnnnpk', 'kmnwwwwnnnnnpk', 'kmnnwwnnnnnppk', '.kmnnnnnnnppk.', 'kpnnkknpkknppk', '.kpk.knpk.kpk.', '..k..knpk..k..', '.....kkkk.....']);
  let drone = function (g, x, y, dir, clock, flash) { paint(g, DRONE, x, y, dir > 0, flash); const f = Math.floor(clock * 30) & 1; g.fillStyle = '#e8f4ff'; g.fillRect(x + (f ? -2 : 2), y - 2, f ? 20 : 12, 1); g.fillStyle = '#8a93b8'; g.fillRect(x + 7, y - 1, 2, 1); g.globalAlpha = 0.25; g.fillStyle = '#ff8a3a'; g.fillRect(x + 4, y + 12, 8, 3); g.globalAlpha = 1; }
  let turret = function (g, x, y, an, hot, flash) { for (let k = 3; k < 11; k++) { const bx = Math.round(x + 6 + Math.cos(an) * k), by = Math.round(y + 4 + Math.sin(an) * k); g.fillStyle = '#14121c'; g.fillRect(bx - 1, by - 1, 4, 4); } for (let k = 3; k < 11; k++) { const bx = Math.round(x + 6 + Math.cos(an) * k), by = Math.round(y + 4 + Math.sin(an) * k); g.fillStyle = k > 8 ? (hot ? '#ffffff' : '#dfe5f6') : '#98a2c6'; g.fillRect(bx, by, 2, 2); } paint(g, TURRET, x, y, false, flash); }
  let jammer = function (g, x, y, clock, flash) { paint(g, JAMMER, x, y + Math.round(Math.sin(clock * 4)), false, flash); }
  const MECH = { 1: '#dfe5f6', 2: '#98a2c6', 3: '#5a6488', 4: '#343a5c', 5: '#ff3a4a', 6: '#ffffff', 7: '#ffd24a', 8: '#ff8a3a', 9: '#ff6ab0', 15: '#0c0b18' }, HOT = { ...MECH, 2: '#ffb088', 1: '#ffe0c8' };
  let boss = function (g, x, y, b, clock) {            // x, y：当たり判定の左上
    clear();
    const walk = b.st === 'charge' ? clock * 18 : 0, s1 = Math.sin(walk), aim = b.st === 'aim', jam = b.st === 'jam', bob = b.st === 'charge' ? Math.round(Math.abs(s1)) : aim ? 1 : 0;
    for (const [hx, ph, tone] of [[-8, 3.14, 4], [8, 0, 3]]) { const a = Math.sin(walk + ph) * 0.6; const k = limb(hx, -13 + bob, a + 0.35, 6, 5, tone, tone === 3 ? 2 : 0); const f = limb(k[0], k[1], a - 0.45, 6, 4, tone, tone === 3 ? 2 : 0); rect(f[0] - 3, f[1], f[0] + 5, f[1] + 1, 4); rect(f[0] - 2, f[1] - 1, f[0] + 4, f[1] - 1, tone); }
    const t = -33 + bob;
    limb(-11, t + 4, 3.14, 5, 2, 3); for (let r = 0; r < 7; r++) { P(-16 + Math.abs(r - 3), t - 5 + r, jam ? 9 : 1); P(-15 + Math.abs(r - 3), t - 5 + r, jam ? 6 : 2); } P(-12, t - 2, jam ? 6 : 5);   // 妨害波を出す皿
    sbox(-16, t + 4, 12, t + 21, 1, 2, 3); rect(-9, t + 6, -9, t + 19, 3); rect(-15, t + 13, 11, t + 13, 3); for (const rx of [-13, -6, 9]) P(rx, t + 6, 1), P(rx, t + 19, 4);
    rect(-5, t + 7, 3, t + 12, 4); rect(-4, t + 8, 2, t + 11, Math.floor(clock * 6) & 1 ? 7 : 8); rect(-2, t + 9, 0, t + 10, 6);                         // 炉心
    sbox(6, t + 7, 17, t + 18, 1, 2, 3); rect(10, t + 10, 16, t + 13, 4); rect(11, t + 11, 15, t + 12, 5); P(15, t + 11, 6); rect(8, t + 16, 15, t + 16, 3);          // 頭
    const e = limb(10, t + 20, aim ? 1.9 : 1.0, 7, 3, 2, 1), ca = aim ? 1.9 : 1.0; limb(e[0], e[1], ca + 0.7, 4, 1, 1); limb(e[0], e[1], ca - 0.7, 4, 1, 1); dab(e[0], e[1], 3, 3);  // 情報をつかむ腕
    outline(); blit(g, x + 18, y + 34, b.dir < 0, aim && Math.floor(clock * 14) & 1 ? HOT : MECH, b.fl > 0);
  }
  // 素顔の大きな絵（face.png、144×96）。髪の右側だけ、行ごとに少しずらして風になびかせる。
  const FACE = new Image(); FACE.src = 'face.png';
  function face(g, X, Y, clock) {
    if (!FACE.complete || !FACE.naturalWidth) return;
    g.drawImage(FACE, 0, 0, 82, 96, X, Y, 82, 96);
    for (let y = 0; y < 96; y++) { const k = Math.min(1, y < 70 ? 1 : (80 - y) / 10); g.drawImage(FACE, 82, y, 62, 1, X + 82 + (k > 0 ? Math.round(Math.sin(y * 0.33 - clock * 5) * 0.8 * k) : 0), Y + y, 62, 1); }
  }
  // 描いてもらった絵（chars.png）。読み込めたら、上の組み立て式の絵の代わりに使う。
  const SHEET = new Image(); let WHITE = null;
  SHEET.onload = () => { WHITE = document.createElement('canvas'); WHITE.width = SHEET.width; WHITE.height = SHEET.height; const w = WHITE.getContext('2d'); w.drawImage(SHEET, 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#fff'; w.fillRect(0, 0, WHITE.width, WHITE.height); };
  SHEET.src = 'chars.png';
  const ready = () => WHITE && window.CHARS;
  // n のコマを、基準点（足元）が X, Y に来るように描く。
  function put(g, n, X, Y, flip, flash) {
    const [sx, sy, w, h, ax, ay] = CHARS[n], im = flash ? WHITE : SHEET;
    if (!flip) return g.drawImage(im, sx, sy, w, h, X - ax, Y - ay, w, h);
    g.save(); g.translate(X + 1, Y); g.scale(-1, 1); g.drawImage(im, sx, sy, w, h, -ax, -ay, w, h); g.restore();
  }
  const old = { hero, chaser, client, drone, turret, jammer, boss };
  hero = function (g, X, Y, face, o, clock) {
    if (!ready()) return old.hero(g, X, Y, face, o, clock);
    const n = o.dash ? 'h_slide' : o.hurt ? 'h_hurt' : o.slide ? 'h_wall' : o.air ? (o.vy < 0 ? 'h_rise' : 'h_fall') : o.reach ? 'h_off0' : o.bare ? 'h_off2' : o.shoot && o.up ? 'h_aimup' : o.run ? 'h_run' + (Math.floor(Math.abs(o.x) / 6) % 6) : o.shoot ? 'h_aim' : 'h_stand';
    put(g, n, X, Y, face < 0);
  };
  chaser = function (g, X, Y, dir, x, flash, clock) { if (!ready()) return old.chaser(g, X, Y, dir, x, flash, clock); put(g, 'c_run' + (Math.floor(Math.abs(x) / 7) % 4), X, Y, dir < 0, flash); };
  client = function (g, X, Y, clock) { if (!ready()) return old.client(g, X, Y, clock); put(g, 'client', X, Y); };
  drone = function (g, x, y, dir, clock, flash) { if (!ready()) return old.drone(g, x, y, dir, clock, flash); put(g, 'e_drone', x + 8, y + 14, dir < 0, flash); };
  turret = function (g, x, y, an, hot, flash) {
    if (!ready()) return old.turret(g, x, y, an, hot, flash);
    const left = Math.cos(an) < 0; put(g, 'e_turret', x + 7, y + 14, left, flash);
    if (hot) { g.fillStyle = '#ffffff'; g.fillRect(x + (left ? -7 : 18), y + 5, 3, 3); g.fillStyle = '#ff3a4a'; g.fillRect(x + (left ? -8 : 17), y + 6, 5, 1); }
  };
  jammer = function (g, x, y, clock, flash) { if (!ready()) return old.jammer(g, x, y, clock, flash); put(g, 'e_jammer', x + 7, y + 15 + Math.round(Math.sin(clock * 4)), false, flash); };
  boss = function (g, x, y, b, clock) {
    if (!ready()) return old.boss(g, x, y, b, clock);
    put(g, b.st === 'aim' ? 'b_2' : b.st === 'charge' && Math.floor(clock * 8) & 1 ? 'b_1' : 'b_0', x + 18, y + 34, b.dir < 0, b.fl > 0);
  };
  const pic = src => { const im = new Image(); im.src = src; return im; };
  const PICS = { title: pic('title.png'), clear: pic('clear.png'), cutin: pic('cutin.png') };
  // 1枚絵を描く。まだ読み込めていなければ false を返す。
  function picture(g, n, x, y) { const im = PICS[n]; if (!im.complete || !im.naturalWidth) return false; g.drawImage(im, x, y); return true; }
  window.Sprites = { face, picture, hero: (...a) => hero(...a), chaser: (...a) => chaser(...a), client: (...a) => client(...a), drone: (...a) => drone(...a), turret: (...a) => turret(...a), jammer: (...a) => jammer(...a), boss: (...a) => boss(...a) };
}
