// アマツバメ：256×224 ドットのソフトウェア描画。ポリゴンは単色の陰影、Z バッファ、2 色のディザで描く。
{
  const W = 256, H = 224, F = 205, NEAR = 1.2, HY = 104;
  const zb = new Float32Array(W * H), pix = new Uint32Array(W * H);
  const L = new Float32Array(H), R = new Float32Array(H), ZL = new Float32Array(H), ZR = new Float32Array(H);
  const cam = { x: 0, y: 8, z: -13, c: 1, s: 0 };
  let fog = [0, 0, 0], fogNear = 130, fogFar = 345;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const q5 = v => { v = v < 0 ? 0 : v > 255 ? 255 : v; return (v & 248) | (v >> 5); };          // 15ビットカラー
  const pack = (r, g, b) => (255 << 24 | q5(b) << 16 | q5(g) << 8 | q5(r)) >>> 0;
  const LX = 0.42, LY = 0.78, LZ = -0.46;

  // ワールド座標の凸多角形を描く。glow は陰影とかすみを受けない。
  function poly(pts, col, glow) {
    const n0 = pts.length; let v = [];
    for (let i = 0; i < n0; i++) {
      const x = pts[i][0] - cam.x, y = pts[i][1] - cam.y;
      v.push([x * cam.c - y * cam.s, x * cam.s + y * cam.c, pts[i][2] - cam.z]);
    }
    const a = v[0], b = v[1], c = v[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const m = Math.hypot(nx, ny, nz) || 1; let lit = (nx * LX + ny * LY + nz * LZ) / m;
    if (nx * a[0] + ny * a[1] + nz * a[2] > 0) lit = -lit;
    let far = 0; for (const p of v) far += p[2]; far /= n0;
    if (v.some(p => p[2] < NEAR)) {
      const o = [];
      for (let i = 0; i < v.length; i++) {
        const p = v[i], q = v[(i + 1) % v.length], pi = p[2] >= NEAR, qi = q[2] >= NEAR;
        if (pi) o.push(p);
        if (pi !== qi) { const t = (NEAR - p[2]) / (q[2] - p[2]); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, NEAR]); }
      }
      v = o; if (v.length < 3) return;
    }
    let A, B;
    if (glow) A = B = pack(col[0], col[1], col[2]);
    else {
      const s = 0.56 + 0.56 * Math.max(0, lit), f = Math.max(0, Math.min(1, (far - fogNear) / (fogFar - fogNear)));
      const k = d => { const u = s + d; return pack(...col.map((x, i) => x * u * (1 - f) + fog[i] * f)); };
      A = k(0.035); B = k(-0.035);
    }
    let y0 = H, y1 = -1; const n = v.length, sx = [], sy = [], sz = [];
    for (let i = 0; i < n; i++) { const z = 1 / v[i][2]; sx.push(W / 2 + v[i][0] * F * z); sy.push(HY - v[i][1] * F * z); sz.push(z); }
    const top = Math.max(0, Math.ceil(Math.min(...sy) - 0.5)), bot = Math.min(H - 1, Math.floor(Math.max(...sy) - 0.5));
    if (top > bot) return;
    for (let y = top; y <= bot; y++) { L[y] = 1e9; R[y] = -1e9; }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; let xa = sx[i], ya = sy[i], za = sz[i], xb = sx[j], yb = sy[j], z2 = sz[j];
      if (ya > yb) { [xa, xb] = [xb, xa]; [ya, yb] = [yb, ya];[za, z2] = [z2, za]; }
      y0 = Math.max(0, Math.ceil(ya - 0.5)); y1 = Math.min(H - 1, Math.ceil(yb - 0.5) - 1);
      if (y0 > y1) continue;
      const g = 1 / (yb - ya);
      for (let y = y0; y <= y1; y++) {
        const t = (y + 0.5 - ya) * g, x = xa + (xb - xa) * t, z = za + (z2 - za) * t;
        if (x < L[y]) { L[y] = x; ZL[y] = z; } if (x > R[y]) { R[y] = x; ZR[y] = z; }
      }
    }
    for (let y = top; y <= bot; y++) {
      if (R[y] < L[y]) continue;
      const xa = Math.max(0, Math.ceil(L[y] - 0.5)), xb = Math.min(W - 1, Math.ceil(R[y] - 0.5) - 1), dz = (ZR[y] - ZL[y]) / Math.max(0.001, R[y] - L[y]);
      let z = ZL[y] + (xa + 0.5 - L[y]) * dz, i = y * W + xa;
      for (let x = xa; x <= xb; x++, i++, z += dz) if (z > zb[i]) { zb[i] = z; pix[i] = (x + y) & 1 ? A : B; }
    }
  }
  // 形：{ v: 頂点, f: [[頂点番号...], 色, 光るか] }
  function mesh(m, x, y, z, rx = 0, ry = 0, rz = 0, k = 1, flash) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    const v = m.v.map(([a, b, c]) => {
      a *= k; b *= k; c *= k;
      let t = b * cx - c * sx; c = b * sx + c * cx; b = t;
      t = a * cy + c * sy; c = c * cy - a * sy; a = t;
      t = a * cz - b * sz; b = a * sz + b * cz; a = t;
      return [a + x, b + y, c + z];
    });
    for (const [ids, col, glow] of m.f) poly(ids.map(i => v[i]), flash ? [255, 255, 255] : col, flash || glow);
  }
  function box(x, y, z, w, h, d, col, topc) {
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2, f = z - d / 2, g = z + d / 2;
    poly([[a, c, f], [b, c, f], [b, e, f], [a, e, f]], col);
    if (a > cam.x) poly([[a, c, f], [a, e, f], [a, e, g], [a, c, g]], col); else if (b < cam.x) poly([[b, c, f], [b, e, f], [b, e, g], [b, c, g]], col);
    if (e < cam.y + 6) poly([[a, e, f], [b, e, f], [b, e, g], [a, e, g]], topc || col); if (c > cam.y - 6) poly([[a, c, f], [b, c, f], [b, c, g], [a, c, g]], col);
  }
  // 画面に正対する四角（弾や火花）
  function spark(x, y, z, r, col, ang = 0) {
    const p = [0, 1, 2, 3].map(i => [x + Math.cos(ang + i * 1.5708) * r, y + Math.sin(ang + i * 1.5708) * r, z]);
    poly(p, col, true);
  }
  function project(x, y, z) {
    const a = x - cam.x, b = y - cam.y, c = z - cam.z; if (c < NEAR) return null;
    return [W / 2 + (a * cam.c - b * cam.s) * F / c, HY - (a * cam.s + b * cam.c) * F / c, F / c];
  }

  // 空と地面
  const ridge = new Float32Array(1024);
  for (let i = 0, n = 0, h = 0, e = 7; i < 1024; i++) { if (n-- <= 0) { e = (e * 48271) % 2147483647; n = 5 + e % 11; h = (e >> 5) % 8 === 0 ? 28 + (e >> 9) % 22 : 6 + (e >> 9) % 18; } ridge[i] = n === 0 ? h * 0.6 : h; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  let sky = null, skyKey = '';
  function backdrop(A, dist, t) {
    if (skyKey !== A.name) {
      skyKey = A.name; sky = [];
      const n = 12; for (let i = 0; i <= n; i++) { const u = i / n; sky.push(pack(...A.sky1.map((v, k) => v + (A.sky0[k] - v) * u))); }
      A.packed = { hill: A.hill && pack(...A.hill), hill2: A.hill && pack(...A.hill.map(v => v * 0.85)), g: [], star: pack(255, 255, 255), win: pack(236, 120, 190), win2: pack(84, 214, 232) };
      for (let b = 0; b <= 10; b++) { const f = b / 10; A.packed.g.push([A.g0, A.g1, A.g2, A.g3].map(c => pack(...c.map((v, k) => v * (1 - f) + A.fog[k] * f)))); }
    }
    const P = A.packed, c = cam.c, s = cam.s;
    for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
      const dx = x + 0.5 - W / 2, dy = y + 0.5 - HY, u = dx * c - dy * s, v = dy * c + dx * s, d = BAYER[(y & 3) * 4 + (x & 3)];
      if (v <= 0.6) {
        const h = -v, w = ((u + cam.x * 1.5) * 1.6 | 0) & 1023;
        if (P.hill && h < ridge[w]) { const c1 = w >> 1, r1 = h >> 1; pix[i] = (w & 1) && (r1 & 1) && (c1 * 73 + r1 * 151) % 11 < 3 ? ((c1 * 31 + r1 * 17) % 5 ? P.win : P.win2) : (x + y) & 1 ? P.hill : P.hill2; continue; }
        if (A.stars) { const a = (u + 300 | 0), b = (h | 0); if ((a * 7919 + b * 104729) % 1201 === 0) { pix[i] = P.star; continue; } }
        const k = Math.min(11.99, h / 9 + d); pix[i] = sky[k | 0];
      } else {
        const z = F * (cam.y + 34) / v, wx = u * z / F + cam.x, wz = z + cam.z + dist;
        const f = Math.max(0, Math.min(9.99, (z - fogNear) / (fogFar - fogNear) * 10 + d));
        let q;
        if (A.water) { const m = Math.sin(wx * 0.16 + Math.sin(wz * 0.05) * 2 + t) + Math.sin(wz * 0.24 - t * 1.4); q = m > 1.6 ? 2 : m < -1.5 ? 3 : Math.floor(wz / 24) & 1; }
        else { const a = (((wx + 8.5) % 17) + 17) % 17, b = wz % 24; q = a < 1 || a > 16 ? 2 : b < 1.4 ? 3 : (Math.floor((wx + 8.5) / 17) + Math.floor(wz / 24)) & 1; }
        pix[i] = P.g[f | 0][q];
      }
    }
  }
  function begin(A, x, y, tilt, dist, t) {
    cam.x = x; cam.y = y; cam.c = Math.cos(tilt); cam.s = Math.sin(tilt); fog = A.fog;
    zb.fill(0); backdrop(A, dist, t);
  }
  window.R3 = { W, H, pix, rgb, poly, mesh, box, spark, project, begin };
}
