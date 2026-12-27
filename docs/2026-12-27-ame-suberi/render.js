// 雨すべり：3Dの描画。奥行きを比べながら1点ずつ塗る。
{
  const W = 224, H = 336, CX = W / 2, CY = H / 2, NS = 12, TS = 64;
  // 画面は W×H の目盛りで扱い、塗るときに S 倍の細かさにする。遅い端末では、S を自動で下げる。
  const STEPS = [3, 2.5, 2, 1.5, 1]; let S = 3, WS = 0, HS = 0, cvs, g, img, buf, zb, xmap, slow = 0, t0 = 0;
  const cam = { p: [0, 2.7, 9.6], t: [0, 2.55, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
  const LIGHT = norm([-0.45, 0.8, 0.5]);
  function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function alloc(s) { S = s; WS = Math.round(W * S); HS = Math.round(H * S); cvs.width = WS; cvs.height = HS; g = cvs.getContext('2d'); img = g.createImageData(WS, HS); buf = new Uint32Array(img.data.buffer); zb = new Float32Array(WS * HS); xmap = new Int32Array(WS); for (let x = 0; x < WS; x++) xmap[x] = Math.min(W - 1, (x / S) | 0); }
  function init(canvas, s) { cvs = canvas; alloc(s || (matchMedia('(pointer: coarse)').matches ? 2.5 : 3)); }
  let F = 280;
  function look(px, py, pz, tx, ty, tz) { cam.p = [px, py, pz]; cam.t = [tx, ty, tz]; cam.f = norm([tx - px, ty - py, tz - pz]); cam.r = norm(cross(cam.f, [0, 1, 0])); cam.u = cross(cam.r, cam.f); }
  // 世界の点 → [画面x, 画面y, 奥行きの逆数]
  function proj(x, y, z) { const dx = x - cam.p[0], dy = y - cam.p[1], dz = z - cam.p[2], zc = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2]; if (zc < 0.3) return null; const k = F / zc; return [CX + (dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2]) * k, CY - (dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2]) * k, 1 / zc]; }
  // 画面の点 → z = pz の面の上の点
  function unproj(sx, sy, pz) { const a = (sx - CX) / F, b = -(sy - CY) / F, d = [cam.f[0] + cam.r[0] * a + cam.u[0] * b, cam.f[1] + cam.r[1] * a + cam.u[1] * b, cam.f[2] + cam.r[2] * a + cam.u[2] * b], t = (pz - cam.p[2]) / d[2]; return [cam.p[0] + d[0] * t, cam.p[1] + d[1] * t]; }

  // ---- 模様 ----
  // fn(x, y) → [r, g, b]。16×16 の升目で決めた色を、境目をなめらかにして 64×64 に広げ、明るさを NS 段階で持つ。
  function tex(fn) {
    const base = [], sum = [0, 0, 0]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y); base.push(c); sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; }
    const up = new Float32Array(TS * TS * 3), sharp = v => Math.max(0, Math.min(1, (v - 0.5) * 2.5 + 0.5));
    for (let Y = 0; Y < TS; Y++) for (let X = 0; X < TS; X++) {
      const fx = (X + 0.5) / 4 - 0.5, fy = (Y + 0.5) / 4 - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sharp(fx - x0), ty = sharp(fy - y0);
      const c = (x, y) => base[(y & 15) * 16 + (x & 15)], a = c(x0, y0), b = c(x0 + 1, y0), d = c(x0, y0 + 1), e = c(x0 + 1, y0 + 1), i = (Y * TS + X) * 3;
      for (let k = 0; k < 3; k++) up[i + k] = (a[k] * (1 - tx) + b[k] * tx) * (1 - ty) + (d[k] * (1 - tx) + e[k] * tx) * ty;
    }
    const t = [], pk = (r, gg, b, k) => (0xff000000 | Math.min(255, b * k) << 16 | Math.min(255, gg * k) << 8 | Math.min(255, r * k)) >>> 0;
    for (let s = 0; s < NS; s++) { const k = 0.42 + 0.66 * s / (NS - 1), a = new Uint32Array(TS * TS); for (let i = 0; i < TS * TS; i++) a[i] = pk(up[i * 3], up[i * 3 + 1], up[i * 3 + 2], k); a.avg = pk(sum[0] / 256, sum[1] / 256, sum[2] / 256, k); t.push(a); }
    return t;
  }
  const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const edge = (x, y) => x === 0 || y === 0 || x === 15 || y === 15;
  const TEX = {
    roof: tex((x, y) => x === 0 || y === 0 ? [70, 80, 96] : (x * 7 + y * 3) % 29 === 0 ? [168, 186, 206] : mix([118, 132, 152], [104, 118, 140], rnd(x * 3 + y * 11))),
    alley: tex((x, y) => (y % 8 === 0) || ((x + (y >> 3) * 4) % 8 === 0) ? [54, 40, 50] : (x * 5 + y * 3) % 23 === 0 ? [214, 150, 96] : mix([122, 92, 96], [104, 78, 86], rnd((x >> 1) * 5 + (y >> 1) * 9))),
    road: tex((x, y) => (x === 7 || x === 8) && y % 8 < 4 ? [200, 200, 170] : (x * 7 + y * 5) % 31 === 0 ? [96, 110, 160] : mix([44, 48, 74], [36, 40, 64], rnd(x * 3 + y * 7))),
    water0: tex((x, y) => (x * 5 + y) % 16 < 2 ? [236, 248, 255] : mix([96, 176, 240], [120, 196, 250], rnd((x >> 2) * 3 + (y >> 1) * 7) * 0.5)),
    water1: tex((x, y) => (x * 5 + y) % 16 < 2 ? [255, 244, 214] : mix([250, 150, 80], [255, 180, 100], rnd((x >> 2) * 3 + (y >> 1) * 7) * 0.5)),
    water2: tex((x, y) => (x * 5 + y) % 16 < 2 ? [255, 255, 255] : mix([70, 200, 250], [150, 170, 255], rnd((x >> 2) * 3 + (y >> 1) * 7) * 0.5)),
    grate: tex((x, y) => x % 4 === 0 || y % 4 === 0 ? [150, 140, 120] : [30, 28, 34]),
    bld0: tex((x, y) => edge(x, y) ? [96, 104, 116] : x % 5 > 1 && y % 6 > 1 && y % 6 < 5 ? [70, 92, 120] : mix([176, 180, 184], [160, 166, 172], rnd(x * 3 + y * 5))),
    bld1: tex((x, y) => y === 0 ? [50, 30, 30] : x % 8 === 0 ? [70, 44, 36] : y % 8 > 2 && y % 8 < 7 && x % 8 > 1 && x % 8 < 7 ? ((x >> 3) + (y >> 3)) % 2 ? [255, 200, 110] : [90, 60, 56] : mix([150, 104, 80], [134, 92, 72], rnd(x + y * 7))),
    bld2: tex((x, y) => edge(x, y) ? [20, 22, 44] : x % 4 > 0 && y % 4 > 1 ? (rnd((x >> 2) * 7 + (y >> 2) * 13) > 0.55 ? [255, 226, 140] : rnd((x >> 2) * 3 + (y >> 2) * 5) > 0.8 ? [120, 230, 255] : [34, 38, 70]) : [26, 28, 54]),
    wall: tex((x, y) => y < 2 ? [210, 214, 222] : x === 0 ? [80, 84, 100] : mix([140, 146, 160], [126, 132, 148], rnd(x * 5 + y * 3))),
    ac: tex((x, y) => edge(x, y) ? [90, 20, 24] : Math.hypot(x - 7.5, y - 7.5) < 5 ? ((x + y) % 3 === 0 ? [60, 20, 24] : [150, 60, 60]) : [214, 66, 58]),
    crate: tex((x, y) => edge(x, y) ? [96, 24, 22] : Math.abs(x - y) < 2 || Math.abs(x - 15 + y) < 2 ? [255, 236, 226] : mix([206, 64, 52], [186, 50, 44], rnd(x * 5 + y * 13))),
    drum: tex((x, y) => y % 6 === 0 ? [90, 20, 24] : y > 6 && y < 10 ? [255, 236, 226] : mix([226, 70, 56], [204, 54, 48], rnd(x + y * 9))),
    chev: tex((x, y) => edge(x, y) ? [255, 255, 255] : ((y - Math.abs(x - 7.5) * 0.9 + 32) % 8) < 3 ? [255, 255, 255] : mix([30, 190, 170], [24, 170, 156], rnd(x * 3 + y * 5))),
    tub: tex((x, y) => y === 3 || y === 11 ? (x % 4 === 2 ? [226, 226, 236] : [70, 60, 60]) : x % 4 === 0 ? [150, 96, 52] : mix([226, 170, 100], [204, 148, 84], rnd(x + y * 3))),
    tubin: tex((x, y) => (x + y) % 5 === 0 ? [220, 240, 255] : [90, 150, 210]),
    coat: tex((x, y) => edge(x, y) ? [170, 120, 20] : y === 8 ? [200, 150, 30] : mix([255, 214, 60], [244, 196, 44], rnd(x * 3 + y * 5))),
    hood: tex((x, y) => edge(x, y) ? [170, 120, 20] : mix([255, 226, 90], [246, 206, 60], rnd(x + y * 7))),
    skin: tex(() => [250, 220, 190]),
    deep: tex((x, y) => (x * 5 + y * 7) % 37 === 0 ? [255, 220, 140] : (x + y * 3) % 11 === 0 ? [60, 90, 150] : [18, 24, 50]),
    gate: tex((x, y) => edge(x, y) ? [120, 20, 30] : mix([226, 60, 50], [200, 44, 44], rnd(x * 11 + y * 3))),
    pink: tex((x, y) => edge(x, y) ? [255, 255, 255] : [255, 90, 190]),
    cyan: tex((x, y) => edge(x, y) ? [255, 255, 255] : [90, 230, 255]),
    lamp: tex((x, y) => y < 2 || y > 13 ? [60, 30, 30] : x % 5 === 0 ? [230, 120, 50] : [255, 190, 90]),
    rpink: tex((x, y) => (x + y) % 3 === 0 ? [160, 60, 140] : [110, 50, 110]),
    rcyan: tex((x, y) => (x + y) % 3 === 0 ? [60, 150, 190] : [50, 100, 150]),
    rlamp: tex((x, y) => (x + y) % 3 === 0 ? [220, 130, 70] : [170, 96, 70]),
    sea: tex((x, y) => (x + y * 5) % 13 === 0 ? [150, 200, 255] : mix([24, 40, 96], [18, 32, 80], rnd(x * 3 + y * 7))),
    awn: tex((x, y) => x % 8 < 4 ? [236, 230, 214] : [56, 78, 140]),
    dry: tex((x, y) => (y % 8 === 0) || ((x + (y >> 3) * 4) % 8 === 0) ? [120, 100, 96] : mix([186, 160, 144], [172, 148, 134], rnd((x >> 1) * 5 + (y >> 1) * 9))),
    vent: tex((x, y) => edge(x, y) ? [230, 240, 250] : x % 3 === 0 ? [150, 160, 176] : [30, 32, 44]),
    umb: tex((x, y) => x % 8 === 0 ? [255, 255, 255] : y > 13 ? [255, 255, 255] : mix([90, 170, 240], [76, 150, 226], rnd(x + y * 3))),
    boot: tex((x, y) => y % 4 === 0 ? [140, 20, 24] : [232, 56, 56]),
    white: tex(() => [255, 255, 255]),
    arrow: tex((x, y) => ((y - Math.abs(x - 7.5) * 0.9 + 32) % 8) < 3 && x > 3 && x < 12 ? [255, 255, 255] : [30, 190, 170]),
    crack: tex(() => [40, 26, 20]),
    foam: tex((x, y) => (x * 5 + y) % 16 < 3 ? [255, 255, 255] : [222, 240, 255]),
    plank: tex((x, y) => y === 0 || x % 8 === 0 ? [60, 40, 36] : mix([150, 110, 84], [130, 94, 72], rnd(x * 5 + y * 13)))
  };

  // ---- 塗る ----
  // bg：W×H の背景。細かさに合わせて引き伸ばす。
  function begin(bg) {
    t0 = performance.now();
    for (let y = 0, last = -1; y < HS; y++) { const sy = Math.min(H - 1, (y / S) | 0), o = y * WS; if (sy === last) buf.copyWithin(o, o - WS, o); else { const r = sy * W; for (let x = 0; x < WS; x++) buf[o + x] = bg[r + xmap[x]]; last = sy; } }
    zb.fill(0);
  }
  // 描き終える。このあと g に描くものは、W×H の目盛りのまま細かく描ける。
  function end(ox = 0, oy = 0) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(img, Math.round(ox * S), Math.round(oy * S)); g.setTransform(S, 0, 0, S, 0, 0);
    slow = performance.now() - t0 > 15 ? slow + 1 : Math.max(0, slow - 2);                  // 塗るのに時間がかかる端末では、細かさを1段下げる
    if (slow > 40) { slow = 0; const i = STEPS.indexOf(S); if (i >= 0 && i < STEPS.length - 1) alloc(STEPS[i + 1]); }
  }
  // 三角形。各点は [x, y, 1/z, u, v]（x, y は W×H の目盛り）。far：遠くでは模様をやめて平均の色にする。
  function tri(a, b, c, t, far) {
    const ax = a[0] * S, ay = a[1] * S, bx = b[0] * S, by = b[1] * S, cx = c[0] * S, cy = c[1] * S;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (area === 0) return;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(WS - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(HS - 1, Math.ceil(Math.max(ay, by, cy)));
    if (x1 < x0 || y1 < y0) return;
    const ia = 1 / area, w0x = (by - cy) * ia, w0y = (cx - bx) * ia, w1x = (cy - ay) * ia, w1y = (ax - cx) * ia;
    const px = x0 + 0.5, py = y0 + 0.5;
    let r0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * ia, r1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * ia;
    const az = a[2], bz = b[2], cz = c[2], au = a[3] * az, av = a[4] * az, bu = b[3] * bz, bv = b[4] * bz, cu = c[3] * cz, cv = c[4] * cz;
    const izx = w0x * (az - cz) + w1x * (bz - cz), ux = w0x * (au - cu) + w1x * (bu - cu), vx = w0x * (av - cv) + w1x * (bv - cv), M = TS - 1, avg = t.avg, E = -1e-6;
    for (let y = y0; y <= y1; y++, r0 += w0y, r1 += w1y) {
      let w0 = r0, w1 = r1, i = y * WS + x0, iz = cz + w0 * (az - cz) + w1 * (bz - cz), uz = cu + w0 * (au - cu) + w1 * (bu - cu), vz = cv + w0 * (av - cv) + w1 * (bv - cv), inside = false;
      for (let x = x0; x <= x1; x++, i++, w0 += w0x, w1 += w1x, iz += izx, uz += ux, vz += vx) {
        if (w0 < E || w1 < E || w0 + w1 > 1 - E) { if (inside) break; continue; }
        inside = true;
        if (iz <= zb[i]) continue;
        zb[i] = iz;
        if (far && iz < 0.045) { buf[i] = avg; continue; }
        buf[i] = t[(((vz / iz) * TS) & M) * TS + (((uz / iz) * TS) & M)];
      }
    }
  }
  // 四角形。p：世界の4点（外から見て左上、右上、右下、左下）。n：面の向き。ur, vr：模様を繰り返す回数。
  function quad(p, n, T, ur = 1, vr = 1, far = false, glow = false) {
    const cx = (p[0][0] + p[2][0]) / 2 - cam.p[0], cy = (p[0][1] + p[2][1]) / 2 - cam.p[1], cz = (p[0][2] + p[2][2]) / 2 - cam.p[2];
    if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) return;                 // 裏を向いている
    const q = []; for (const v of p) { const s = proj(v[0], v[1], v[2]); if (!s) return; q.push(s); }
    const sh = glow ? NS - 1 : Math.max(0, Math.min(NS - 1, Math.round((0.25 + 0.75 * Math.max(0, dot(n, LIGHT))) * (NS - 1)))), t = T[sh];
    const e = 0.999;
    tri([q[0][0], q[0][1], q[0][2], 0, 0], [q[1][0], q[1][1], q[1][2], ur * e, 0], [q[2][0], q[2][1], q[2][2], ur * e, vr * e], t, far);
    tri([q[0][0], q[0][1], q[0][2], 0, 0], [q[2][0], q[2][1], q[2][2], ur * e, vr * e], [q[3][0], q[3][1], q[3][2], 0, vr * e], t, far);
  }
  const qrot = (q, v) => { const x = q.x, y = q.y, z = q.z, w = q.w, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
  const ID = { x: 0, y: 0, z: 0, w: 1 };
  // 箱。pos：中心。q：向き。h：半分の大きさ。T：模様（{ side, top, front } のどれか、または1つ）。
  function box(pos, q, h, T, rep, glow, o) {
    const X = qrot(q, [1, 0, 0]), Y = qrot(q, [0, 1, 0]), Z = qrot(q, [0, 0, 1]);
    if (o) pos = [pos[0] + X[0] * o[0] + Y[0] * o[1] + Z[0] * o[2], pos[1] + X[1] * o[0] + Y[1] * o[1] + Z[1] * o[2], pos[2] + X[2] * o[0] + Y[2] * o[1] + Z[2] * o[2]];
    const P = (a, b, c) => [pos[0] + X[0] * a * h[0] + Y[0] * b * h[1] + Z[0] * c * h[2], pos[1] + X[1] * a * h[0] + Y[1] * b * h[1] + Z[1] * c * h[2], pos[2] + X[2] * a * h[0] + Y[2] * b * h[1] + Z[2] * c * h[2]];
    const neg = v => [-v[0], -v[1], -v[2]], side = T.side || T, top = T.top || side, front = T.front || side;
    const m = Math.min(h[0], h[1], h[2]), rx = rep ? Math.max(1, Math.round(h[0] / m)) : 1, ry = rep ? Math.max(1, Math.round(h[1] / m)) : 1, rz = rep ? Math.max(1, Math.round(h[2] / m)) : 1;
    quad([P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), P(-1, -1, 1)], Z, front, rx, ry, false, glow);
    quad([P(1, 1, -1), P(-1, 1, -1), P(-1, -1, -1), P(1, -1, -1)], neg(Z), side, rx, ry, false, glow);
    quad([P(1, 1, 1), P(1, 1, -1), P(1, -1, -1), P(1, -1, 1)], X, side, rz, ry, false, glow);
    quad([P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1), P(-1, -1, -1)], neg(X), side, rz, ry, false, glow);
    quad([P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], Y, top, rx, rz, false, glow);
    quad([P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1)], neg(Y), top, rx, rz, false, glow);
  }
  // 筒。a から b へ。ra, rb：両端の半径。
  function tube(a, b, ra, rb, T, capT, n = 16) {
    const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, d);
    const ring = (c, r, k) => { const an = k / n * 6.2832; return [c[0] + (s[0] * Math.cos(an) + u[0] * Math.sin(an)) * r, c[1] + (s[1] * Math.cos(an) + u[1] * Math.sin(an)) * r, c[2] + (s[2] * Math.cos(an) + u[2] * Math.sin(an)) * r]; };
    for (let k = 0; k < n; k++) { const an = (k + 0.5) / n * 6.2832, nn = [s[0] * Math.cos(an) + u[0] * Math.sin(an), s[1] * Math.cos(an) + u[1] * Math.sin(an), s[2] * Math.cos(an) + u[2] * Math.sin(an)]; quad([ring(b, rb, k), ring(b, rb, k + 1), ring(a, ra, k + 1), ring(a, ra, k)], nn, T, 1, 1); }
    if (capT) for (let k = 0; k < n; k++) quad([b, ring(b, rb * 0.72, k + 1), ring(b, rb * 0.72, k), b], d, capT);
    if (capT) for (let k = 0; k < n; k++) quad([ring(b, rb, k + 1), ring(b, rb, k), ring(b, rb * 0.72, k), ring(b, rb * 0.72, k + 1)], d, T);
  }
  // 球。col：[r, g, b]。光の当たり方で、なめらかに明るさを変える。
  function ball(x, y, z, r, col = [96, 90, 104], rough = 0) {
    const s = proj(x, y, z); if (!s) return; const R = r * F * s[2] * S, zc = 1 / s[2], sx = s[0] * S, sy = s[1] * S;
    for (let py = Math.max(0, Math.floor(sy - R)); py <= Math.min(HS - 1, Math.ceil(sy + R)); py++) for (let px = Math.max(0, Math.floor(sx - R)); px <= Math.min(WS - 1, Math.ceil(sx + R)); px++) {
      const dx = (px + 0.5 - sx) / R, dy = (py + 0.5 - sy) / R, d2 = dx * dx + dy * dy; if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2), iz = 1 / (zc - nz * r), i = py * WS + px; if (iz <= zb[i]) continue; zb[i] = iz;
      const l = -dx * 0.45 - dy * 0.75 + nz * 0.5, n = rough ? (rnd(Math.floor(dx * 5 + 9) * 7 + Math.floor(dy * 5 + 9) * 13) - 0.5) * rough : 0, k = 0.35 + 0.75 * Math.max(0, l) + n, sp = l > 0.9 && !rough ? (l - 0.9) * 900 : 0;
      buf[i] = (0xff000000 | Math.min(255, col[2] * k + sp) << 16 | Math.min(255, col[1] * k + sp) << 8 | Math.min(255, col[0] * k + sp)) >>> 0;
    }
  }
  // 地面。
  function ground(T, far = -34) { const near = Math.ceil(cam.p[2]); for (let z = far; z < near; z += 2) for (let x = -44; x < 44; x += 4) quad([[x, 0, z], [x + 4, 0, z], [x + 4, 0, z + 2], [x, 0, z + 2]], [0, 1, 0], T, 4, 2, true); }
  function shadow(x, z, hx, hz, T) { const q = [[x - hx, 0.01, z - hz], [x + hx, 0.01, z - hz], [x + hx, 0.01, z + hz], [x - hx, 0.01, z + hz]]; const s = q.map(v => proj(v[0], v[1], v[2])); if (s.some(v => !v)) return; const t = T[0]; tri([s[0][0], s[0][1], s[0][2], 0, 0], [s[1][0], s[1][1], s[1][2], 1, 0], [s[2][0], s[2][1], s[2][2], 1, 1], t); tri([s[0][0], s[0][1], s[0][2], 0, 0], [s[2][0], s[2][1], s[2][2], 1, 1], [s[3][0], s[3][1], s[3][2], 0, 1], t); }
  const horizon = () => { const s = proj(cam.p[0] + cam.f[0] * 1, 0, cam.p[2] - 4000); return s ? s[1] : CY; };
  window.R3 = { W, H, get F() { return F; }, get S() { return S; }, zoom(f) { F = f; }, init, look, proj, unproj, begin, end, quad, box, tube, ball, ground, shadow, horizon, TEX, ID, cam, rot: qrot, depth: (x, y) => zb[Math.min(HS - 1, (y * S) | 0) * WS + Math.min(WS - 1, (x * S) | 0)], get ctx() { return g; } };
}
