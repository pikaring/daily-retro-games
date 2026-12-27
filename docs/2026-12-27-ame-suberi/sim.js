// 雨すべり：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const DT = 1 / 60, HW = 3.2, SEG = 40, G = 12, LIVES = 3, SEA = -2;
  // 速さ（m/秒）。水の筋の上は速く、乾いた所は遅い。水の筋に乗り続けると「流れ」が上がり、さらに速くなる。
  const V = { plain: 16, rough: 9, dry: 12, water: 23, per: 1.8, top: 5 };
  const EDGE = 0.6, NEAR = 0.4, UMB = 0.45;      // 筋の「際」は外側の2割ずつ。すれすれは 0.4m 以内。傘を開くと落ちる速さが 0.45倍

  // コース。区間（40m）を並べて作る。f 流れ、g 格子、b 障害物、n 狭い道、j 跳び、a ひさし、s 蒸気、F 助走、T 3本に分かれる、Z 海へ跳ぶ、e 終わり。
  const COURSES = [
    { name: '雨の屋上', seed: 7, plan: 'fgbjfbgjfbjgbfjfgbfj', gap: [6, 8], swing: 2.2, sw: 0.95, gust: true, rank: [7800, 6200, 4000] },
    { name: '提灯横丁', seed: 23, plan: 'fbajgsbnjabsnjgbasbjfbnagbj', gap: [8, 10], swing: 2.6, sw: 0.75, rank: [10500, 7600, 5000] },
    { name: '高架から東埠頭', seed: 41, plan: 'fnbjbgnjbnbjnbgbjfnbgnbjFFTZ', gap: [9, 12], swing: 3.0, sw: 0.75, wind: true, rank: [14000, 9500, 6000] }
  ];
  const LANES = [{ x: -2.0, hw: 0.9, vy: 3, d: 27, r: 3, pts: 600, name: '近い輪' }, { x: 0, hw: 0.6, vy: 6, d: 39, r: 2.5, pts: 1500, name: '中の輪' }, { x: 2.3, hw: 0.45, vy: 6, d: 60, r: 1, pts: 4000, name: '遠い輪' }];
  function build(C) {
    let seed = C.seed; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const kinds = C.plan.split(''); if (!C.plan.endsWith('Z')) kinds.push('e');
    C.segs = []; C.obs = []; C.rough = []; C.ramps = []; C.gaps = []; C.awn = []; C.lamps = []; C.extra = []; C.rings = [];
    let xa = 0;
    const lim = x => Math.max(-HW + 1.2, Math.min(HW - 1.2, x));
    kinds.forEach((k, i) => {
      const s0 = i * SEG, straight = 'jJeTZ'.includes(k) || i === 0;
      const wind = C.wind && !'jFTZ'.includes(k) ? [0, 2.5, 0, -2.5][(i >> 1) % 4] : 0, ad = k === 'a' ? (rnd() < 0.5 ? -1 : 1) : 0;
      let xb = straight ? xa : k === 'F' ? xa * 0.3 : lim(xa + (rnd() * 2 - 1) * C.swing);
      if (k === 'F' && kinds[i + 1] === 'T') xb = 0;
      if (ad) xb = -ad * (1.2 + rnd() * 0.6);                           // ひさしの外へ寄る
      if (wind && !straight) xb = lim(xa + Math.sign(wind) * (0.6 + rnd() * 1.6));   // 筋は風下へ流れる
      const seg = { k, xa, xb, wind }; C.segs.push(seg);
      const sx = s => { const t = (s - s0) / SEG; return xa + (xb - xa) * (0.5 - 0.5 * Math.cos(Math.PI * t)); };
      const side = () => (rnd() < 0.5 ? -1 : 1);
      const put = (s, x, hw, kind, h) => { if (Math.abs(x) < HW - hw - 0.1) C.obs.push({ s, x, hw, hd: 0.55, h: h || (kind === 2 ? 1.5 : 0.9), kind }); };
      if (k === 'f' && i > 0) { const d = side(), x = sx(s0 + 22) + d * (2 + rnd() * 0.8); put(s0 + 22, Math.abs(x) < HW - 0.8 ? x : sx(s0 + 22) - d * 2.2, 0.6, i % 3); }
      if (k === 'b') {
        put(s0 + 24, sx(s0 + 24), 0.6, (i + 1) % 3);                    // 水の筋の上に置く。よけて、すぐ戻る
        const d = side(), x = sx(s0 + 9) + d * 2.1; put(s0 + 9, Math.abs(x) < HW - 0.8 ? x : sx(s0 + 9) - d * 2.1, 0.6, i % 3);
      }
      if (k === 'g') { const c = (xa + xb) / 2, d = c > 0 ? -1 : 1; C.rough.push({ s0: s0 + 8, s1: s0 + 32, x0: d < 0 ? -HW : c + 1.3, x1: d < 0 ? c - 1.3 : HW }); }
      if (k === 'n') for (let s = s0 + 10; s <= s0 + 30; s += 6.6) for (const d of [-1, 1]) put(s, sx(s) + d * 1.95, 0.55, 2);
      if (k === 'a') {                                                  // ひさし。下は乾いていて遅いが、曲がりやすい。下に提灯
        const L = 12 + Math.round(rnd() * 8), a0 = s0 + 14;
        C.awn.push({ s0: a0, s1: a0 + L, x0: ad < 0 ? -HW : 0.5, x1: ad < 0 ? -0.5 : HW, d: ad });
        C.lamps.push({ s: a0 + L / 2, x: ad * 1.9 });
      }
      if (k === 's') { C.ramps.push({ s: s0 + 16, x: sx(s0 + 16), hw: 0.8, kind: 1, vy: 5 }); put(s0 + 23, sx(s0 + 23), 0.6, 1, 0.5); }   // 蒸気。小さく跳んで、先の箱を越える
      if (k === 'j') {
        const L = C.gap[0] + Math.round(rnd() * (C.gap[1] - C.gap[0]));
        C.ramps.push({ s: s0 + 18, x: xa, hw: 1.3, kind: 0, vy: 6 }); C.gaps.push({ s0: s0 + 18.5, s1: s0 + 18.5 + L });
      }
      if (k === 'T') for (const n of [0, 2]) C.extra.push({ s0, s1: s0 + SEG + 30, x1: LANES[n].x, sw: n ? 0.42 : 0.75 });
      if (k === 'Z') { C.end = s0 + 30; LANES.forEach((l, n) => { C.ramps.push({ s: C.end, x: l.x, hw: l.hw, kind: 2, vy: l.vy, lane: n }); C.rings.push({ s: C.end + l.d, x: l.x, r: l.r, pts: l.pts }); }); }
      xa = xb;
    });
    C.len = C.end || kinds.length * SEG - 12; C.limit = Math.round(C.len / 13);
    C.obs.sort((a, b) => a.s - b.s);
  }
  COURSES.forEach(build);
  function streakX(c, s) { const C = COURSES[c], i = Math.max(0, Math.min(C.segs.length - 1, Math.floor(s / SEG))), g = C.segs[i], t = Math.max(0, Math.min(1, (s - i * SEG) / SEG)); return g.xa + (g.xb - g.xa) * (0.5 - 0.5 * Math.cos(Math.PI * t)); }
  const extraX = (e, s) => { const t = Math.max(0, Math.min(1, (s - e.s0) / SEG)); return e.x1 * (0.5 - 0.5 * Math.cos(Math.PI * t)); };
  const gapAt = (C, s) => C.gaps.find(g => s > g.s0 && s < g.s1);
  const segAt = (C, s) => C.segs[Math.max(0, Math.min(C.segs.length - 1, Math.floor(s / SEG)))];
  // その場所の路面。0 ふつう、1 水の筋のまん中、2 水の筋の際、3 格子、4 ひさしの下。
  function surface(c, s, x) {
    const C = COURSES[c];
    if (C.rough.some(r => s > r.s0 && s < r.s1 && x > r.x0 && x < r.x1)) return 3;
    if (C.awn.some(a => s > a.s0 && s < a.s1 && x > a.x0 && x < a.x1)) return 4;
    let d = Math.abs(x - streakX(c, s)) / C.sw;
    for (const e of C.extra) if (s > e.s0 && s < e.s1) d = Math.min(d, Math.abs(x - extraX(e, s)) / e.sw);
    return d < EDGE ? 1 : d < 1 ? 2 : 0;
  }
  // 屋上の排気。3秒ごとに1.2秒、横へ吹く。0.6秒前から知らせる。
  function gust(c, t) { if (!COURSES[c].gust || t < 4) return { a: 0, warn: 0 }; const k = t % 3, d = Math.floor(t / 3) % 2 ? 1 : -1; return { a: k >= 0.6 && k < 1.8 ? d * 4 : 0, warn: k < 0.6 ? d : 0 }; }

  function create(course) {
    return { course, t: 0, s: 0, x: 0, vx: 0, v: 8, y: 0, vy: 0, air: false, umb: false, pb: false, dob: false, fin: false, lives: LIVES, inv: 0, freeze: 0, chain: 0, off: 0, level: 0, best: 0, score: 0, wet: 0, edge: 0, near: 0, nears: 0, lamps: 0, scr: 0, surf: 0, ring: null, phase: 'run', why: '', endT: 0, bonus: 0, ev: [] };
  }
  function hurt(st, kind) {
    st.lives--; st.chain = 0; st.level = 0; st.near = 0; st.ev.push([kind, st.lives]);
    if (st.lives <= 0) { st.phase = 'out'; st.why = kind; st.ev.push(['out']); return true; }
    return false;
  }
  function finish(st, C) { st.phase = 'clear'; st.bonus = st.lives * 500 + Math.max(0, Math.floor((C.limit - st.t) * 50)); st.score += st.bonus; st.ev.push(['clear']); }
  // inp：{ dir, btn }。dir は -1（左）から 1（右）。btn は空中でだけ使う（押している間は傘、着地の直前に押すと「どぼん」）。
  function step(st, inp) {
    st.ev.length = 0;
    if (st.phase !== 'run') { st.endT += DT; return; }
    const C = COURSES[st.course], dir = Math.max(-1, Math.min(1, (inp && inp.dir) || 0)), btn = !!(inp && inp.btn);
    st.t += DT; if (st.inv > 0) st.inv -= DT; if (st.scr > 0) st.scr -= DT;
    if (st.t > C.limit) { st.phase = 'out'; st.why = 'time'; st.ev.push(['out']); return; }
    if (st.freeze > 0) { st.freeze -= DT; st.pb = btn; return; }
    const surf = st.air ? -1 : surface(st.course, st.s, st.x), water = surf === 1 || surf === 2; st.surf = surf;
    if (!st.air) {
      if (water) { const m = (1 + st.level) * (surf === 2 ? 2 : 1); st.chain += DT; st.off = 0; st.wet += st.v * DT; if (surf === 2) st.edge += st.v * DT; st.score += st.v * DT * m; }
      else if ((st.off += DT) > 0.8) st.chain = 0;
      const lv = Math.min(V.top, Math.floor(st.chain / 1.5));
      if (lv > st.level) st.ev.push(['level', lv]); st.level = lv; st.best = Math.max(st.best, lv);
      const target = surf === 3 ? V.rough : surf === 4 ? V.dry : water ? V.water + V.per * st.level : V.plain;
      if (st.v < target) st.v = Math.min(target, st.v + (water ? 9 : 7) * DT); else st.v = Math.max(target, st.v - (surf === 3 ? 18 : 5) * DT);
    }
    const grip = st.air ? 1.2 : surf === 3 ? 8 : surf === 4 ? 9 : surf === 2 ? 3.2 : surf === 1 ? 4.5 : 6.5;        // 水の上ほど横に滑る。際はさらに滑る
    st.vx += (dir * 7.5 - st.vx) * grip * DT;
    st.vx += (gust(st.course, st.t).a + segAt(C, st.s).wind) * (st.air ? 0.5 : 1) * DT;                                // 横風
    st.x += st.vx * DT;
    if (Math.abs(st.x) > HW - 0.45 && !st.fin) {                       // 縁をこすると遅くなる
      st.x = Math.sign(st.x) * (HW - 0.45); st.vx *= -0.3; st.v = Math.max(6, st.v * 0.975); st.chain = 0;
      if (st.scr <= 0) { st.scr = 0.25; st.ev.push(['scrape']); }
    }
    const s0 = st.s; st.s += st.v * DT;
    if (!st.air) for (const r of C.ramps) if (s0 < r.s && st.s >= r.s && Math.abs(st.x - r.x) < r.hw) { st.air = true; st.vy = r.vy; st.y = 0.01; st.dob = false; st.fin = r.kind === 2; st.ev.push(['jump', r.kind]); }
    if (!st.air && C.end && st.s >= C.end) { st.air = true; st.fin = true; st.vy = 0; st.y = 0; st.ev.push(['drop']); }   // 板に乗らずに、埠頭の端から落ちる
    if (st.air) {
      st.umb = btn;
      if (btn && !st.pb) { const tl = st.vy < 0 ? (st.y - (st.fin ? SEA : 0)) / -st.vy : 9; if (tl < 0.15) { st.dob = true; st.ev.push(['dobon']); } else st.ev.push(['open']); }
      const k = st.umb && st.vy < 0 ? UMB : 1; st.y += st.vy * k * DT; st.vy -= G * k * DT; if (st.umb) st.v *= 1 - 0.08 * DT;
      if (st.y <= (st.fin ? SEA : 0)) {
        st.air = false; st.umb = false;
        if (st.fin) {                                                    // 海に着水。輪の中心に近いほど点が高い
          st.y = SEA; let best = null;
          C.rings.forEach((r, n) => { const d = Math.hypot(st.s - r.s, st.x - r.x); if (d < r.r && (!best || r.pts > best.pts0)) best = { n, d, pts0: r.pts, pts: Math.round(r.pts * (1 - 0.5 * d / r.r) / 10) * 10 }; });
          st.ring = best; if (best) st.score += best.pts; st.ev.push(['splash', best ? best.n : -1, best ? best.pts : 0]); finish(st, C); return;
        }
        st.y = 0;
        if (!gapAt(C, st.s)) {
          const f = surface(st.course, st.s, st.x);
          if (f === 1) { st.chain = Math.min(V.top * 1.5, (Math.floor(st.chain / 1.5) + 1) * 1.5); st.off = 0; st.ev.push(['land', 2]); }      // 筋のまん中に着地：流れが1つ上がる
          else if (st.dob) { st.off = 0; st.ev.push(['land', 3]); }                                                                 // どぼん：流れを保つ
          else if (f === 2) { st.off = 0; st.ev.push(['land', 1]); }
          else { st.chain = 0; st.ev.push(['land', 0]); }                                                                           // 乾いた所：流れが0になる
        }
      }
    }
    st.pb = btn;
    const g = !st.air && gapAt(C, st.s);
    if (g) {                                                           // 屋根の切れ目に落ちた。切れ目の先からやり直す
      if (hurt(st, 'fall')) return;
      st.s = g.s1 + 2; st.x = streakX(st.course, st.s); st.vx = 0; st.v = 8; st.freeze = 1; st.inv = 1.5; return;
    }
    for (const o of C.obs) {
      if (o.s > st.s + 2) break;
      const gap = Math.abs(st.x - o.x) - (o.hw + 0.38);
      if (st.inv <= 0 && Math.abs(st.s - o.s) < o.hd + 0.35 && gap < 0 && st.y < o.h) {
        if (hurt(st, 'crash')) return;
        st.v = 4; st.vx = (st.x >= o.x ? 1 : -1) * 5; st.inv = 1.2; break;
      }
      if (s0 < o.s + o.hd + 0.35 && st.s >= o.s + o.hd + 0.35 && st.inv <= 0 && gap >= 0 && gap < NEAR && st.y < o.h) {   // すれすれで通った
        st.near++; st.nears++; const p = Math.min(400, 100 * (1 << (st.near - 1))); st.score += p; st.off = Math.max(0, st.off - 0.3); st.ev.push(['near', st.near, p, o.x]);
      }
    }
    for (const l of C.lamps) if (s0 < l.s && st.s >= l.s && Math.abs(st.x - l.x) < 0.7 && !st.air) { st.lamps++; st.score += 150; st.ev.push(['lamp', 150]); }
    if (!C.end && st.s >= C.len) finish(st, C);
  }
  const digest = st => Math.round(st.s * 100 + st.x * 1000 + st.score + st.t * 10) + st.lives * 7 + ':' + st.phase;
  const rank = (c, score) => { const R = COURSES[c].rank; return score >= R[0] ? 'S' : score >= R[1] ? 'A' : score >= R[2] ? 'B' : 'C'; };
  const Sim = { DT, HW, SEG, G, SEA, V, LIVES, LANES, EDGE, COURSES, streakX, extraX, surface, gust, create, step, digest, rank };
  if (typeof module !== 'undefined') module.exports = Sim; else root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
