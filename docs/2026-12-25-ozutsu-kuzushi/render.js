// 大筒くずし：3Dの描画。奥行きを比べながら1点ずつ塗る。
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
  let F = 380;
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
    wood: tex((x, y) => edge(x, y) ? [92, 54, 30] : x === 1 || y === 1 ? [236, 178, 108] : x === 14 || y === 14 ? [150, 96, 52] : (y === 5 || y === 10) ? [156, 100, 54] : (x === 3 || x === 12) && (y === 3 || y === 12) ? [70, 44, 30] : mix([206, 144, 80], [184, 124, 66], rnd(x * 3 + y * 17))),
    plank: tex((x, y) => y === 0 || y === 15 ? [92, 54, 30] : y === 1 ? [240, 190, 120] : y === 14 ? [150, 96, 52] : x === 0 ? [120, 74, 40] : y === 8 ? [168, 110, 60] : mix([214, 154, 88], [192, 132, 72], rnd(x * 5 + y * 13))),
    stone: tex((x, y) => edge(x, y) ? [58, 62, 80] : x === 1 || y === 1 ? [208, 214, 226] : x === 14 || y === 14 ? [104, 110, 130] : (x + y === 13 && x > 4 && x < 10) || (x === 9 && y > 8 && y < 12) ? [84, 90, 110] : mix([164, 170, 186], [138, 144, 164], rnd(x * 7 + y * 31))),
    ishigaki: tex((x, y) => { const row = y >> 2, o = (row * 5) % 7, seam = y % 4 === 0 || (x + o) % (row % 2 ? 6 : 5) === 0; return seam ? [52, 54, 64] : y % 4 === 1 ? [190, 192, 196] : mix([150, 152, 158], [124, 126, 136], rnd((x + o) * 3 + row * 11 + (y & 1))); }),
    plate: tex((x, y) => edge(x, y) ? [16, 18, 28] : (x === 3 || x === 12) && (y === 3 || y === 12) ? [150, 160, 190] : x === 1 || y === 1 ? [110, 120, 150] : x === 14 || y === 14 ? [28, 30, 44] : x + y === 15 || x + y === 16 ? [70, 78, 104] : mix([56, 62, 84], [46, 50, 70], rnd(x * 3 + y * 7))),
    pot: tex((x, y) => y < 2 ? [60, 34, 24] : y < 6 ? ((x * 3 + y) % 5 < 2 ? [236, 226, 190] : [120, 150, 150]) : y === 6 && x % 3 === 0 ? [236, 226, 190] : mix([150, 86, 50], [128, 70, 42], rnd(x * 5 + y * 3))),
    water: tex((x, y) => (x + y) % 5 === 0 ? [200, 236, 255] : [70, 130, 200]),
    powder: tex((x, y) => edge(x, y) ? [60, 20, 20] : (y > 5 && y < 10) ? ((x + y) % 4 < 2 ? [250, 210, 60] : [40, 30, 30]) : x === 1 || y === 1 ? [255, 130, 110] : mix([214, 56, 48], [186, 40, 40], rnd(x + y * 9))),
    daruma: tex((x, y) => edge(x, y) ? [80, 14, 20] : (x + y) % 8 === 0 ? [250, 200, 70] : x === 1 || y === 1 ? [255, 120, 100] : mix([212, 40, 44], [184, 28, 38], rnd(x * 3 + y * 5))),
    face: tex((x, y) => {
      if (edge(x, y)) return [80, 14, 20]; const dx = x - 7.5, dy = y - 7;
      if (dx * dx / 30 + dy * dy / 22 > 1) return y > 11 && (x + y) % 3 === 0 ? [250, 200, 70] : [206, 38, 44];
      if (y === 4 && Math.abs(dx) > 1 && Math.abs(dx) < 5) return [40, 26, 26];                               // 眉
      if ((y === 6 || y === 7) && (Math.abs(dx) > 1.4 && Math.abs(dx) < 4)) return y === 7 && Math.abs(Math.abs(dx) - 2.5) < 1 ? [30, 24, 30] : [255, 255, 255];
      if (y === 10 && Math.abs(dx) < 3) return [120, 30, 30]; if (y === 9 && Math.abs(dx) > 2 && Math.abs(dx) < 4.6) return [40, 26, 26];   // ひげと口
      return [250, 226, 200];
    }),
    yoroi: tex((x, y) => edge(x, y) ? [20, 22, 50] : y % 4 === 1 ? [236, 186, 70] : x % 5 === 2 ? [70, 90, 170] : mix([44, 58, 124], [34, 44, 100], rnd(x * 7 + y * 3))),
    kabuto: tex((x, y) => edge(x, y) ? [16, 14, 24] : y === 12 ? [236, 186, 70] : mix([52, 46, 66], [40, 36, 52], rnd(x + y * 5))),
    kao: tex((x, y) => {
      if (y < 4) return y === 3 ? [236, 186, 70] : [44, 38, 56];                                               // かぶとのひさし
      if (x < 2 || x > 13) return [44, 38, 56];
      if (y > 11) return [150, 30, 36];                                                                          // 面頬
      if ((y === 6 || y === 7) && (x === 4 || x === 5 || x === 10 || x === 11)) return [24, 20, 28];
      if (y === 5 && ((x > 2 && x < 7) || (x > 8 && x < 13))) return [60, 40, 36];
      return [246, 214, 180];
    }),
    lacquer: tex((x, y) => edge(x, y) ? [250, 200, 80] : x === 1 || y === 1 || x === 14 || y === 14 ? [120, 20, 30] : mix([196, 40, 48], [176, 30, 44], rnd(x * 11 + y * 3))),
    dark: tex((x, y) => y === 0 ? [250, 200, 80] : x % 8 === 0 ? [40, 28, 34] : mix([84, 56, 54], [70, 46, 48], rnd(x + y * 7))),
    rock: tex((x, y) => (y % 8 === 0) || ((x + (y >> 3) * 5) % 9 === 0) ? [70, 72, 84] : mix([146, 148, 156], [124, 126, 138], rnd(x * 13 + y * 7))),
    tsuchi: tex((x, y) => edge(x, y) ? [110, 84, 56] : (x * 7 + y * 13) % 23 === 0 ? [176, 150, 104] : (x * 5 + y * 3) % 31 === 0 ? [250, 240, 214] : mix([236, 220, 184], [222, 204, 166], rnd(x * 9 + y * 5))),
    kawara: tex((x, y) => { const row = y >> 2, o = row % 2 ? 2 : 0, u = (x + o) % 4; return y % 4 === 3 ? [26, 28, 40] : u === 0 ? [40, 44, 60] : y % 4 === 0 && u === 2 ? [150, 158, 184] : mix([92, 98, 124], [78, 84, 108], rnd(x * 3 + row * 7)); }),
    iron: tex((x, y) => y > 13 ? [236, 190, 80] : y === 13 || y % 5 === 0 ? [34, 36, 50] : mix([72, 78, 98], [58, 62, 82], rnd(x * 3 + y))),
    bore: tex(() => [16, 14, 22]),
    gold: tex((x, y) => y === 0 || y === 15 ? [120, 80, 30] : y < 5 ? [255, 236, 150] : mix([236, 190, 80], [214, 164, 60], rnd(x + y * 3))),
    shield: tex((x, y) => edge(x, y) ? [30, 30, 44] : (x === 2 || x === 13) && (y === 2 || y === 13) ? [240, 220, 150] : Math.hypot(x - 7.5, y - 7.5) < 4 && Math.hypot(x - 7.5, y - 7.5) > 2.4 ? [226, 60, 60] : mix([112, 122, 150], [94, 102, 132], rnd(x * 5 + y * 3))),
    lamp: tex((x, y) => edge(x, y) ? [70, 72, 84] : x > 4 && x < 11 && y > 4 && y < 12 ? [255, 220, 130] : [140, 142, 150]),
    sand: tex((x, y) => (x + y * 3) % 16 === 0 ? [214, 184, 132] : mix([240, 214, 160], [228, 200, 146], rnd(x * 3 + y * 11))),
    moss: tex((x, y) => (x * 5 + y * 3) % 13 === 0 ? [70, 110, 56] : mix([112, 150, 78], [98, 136, 70], rnd(x * 7 + y * 5))),
    cobble: tex((x, y) => (y % 8 === 0) || ((x + (y >> 3) * 4) % 8 === 0) ? [96, 64, 70] : mix([196, 136, 110], [176, 116, 100], rnd((x >> 1) * 5 + (y >> 1) * 9))),
    snow: tex((x, y) => (x * 5 + y * 3) % 17 === 0 ? [196, 210, 232] : mix([244, 248, 255], [226, 234, 248], rnd(x * 3 + y * 7))),
    wave: tex((x, y) => (y % 8 === 2 && (x + (y >> 3) * 5) % 8 < 4) ? [170, 214, 244] : mix([44, 110, 176], [36, 96, 160], rnd((x >> 1) + (y >> 1) * 5))),
    night: tex((x, y) => x === 0 || y === 0 ? [30, 34, 70] : (x === 8 && y % 4 < 2) ? [44, 50, 92] : mix([62, 70, 122], [54, 60, 108], rnd(x * 3 + y * 7)))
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
