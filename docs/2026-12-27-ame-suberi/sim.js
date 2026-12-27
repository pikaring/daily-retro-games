// 雨すべり：ルール。描画と音は含めない。同じ入力なら同じ結果になる。
(function (root) {
  const DT = 1 / 60, HW = 3.2, SEG = 40, SW = 0.75, G = 12, LIVES = 3;
  // 速さ（m/秒）。水の筋の上は速く、乾いた格子の上は遅い。水の筋に乗り続けると「流れ」が上がり、さらに速くなる。
  const V = { plain: 16, rough: 9, water: 23, per: 1.8, top: 5 };

  // コース。区間（40m）を並べて作る。f 流れ、g 格子、b 障害物、n 狭い道、j 跳び、F 助走、J 大跳び、e 終わり。
  const COURSES = [
    { name: '雨の屋上', seed: 7, plan: 'fgbjfbgjfbjgbfjfgbfj', mix: 'fbgj', gap: [6, 8], swing: 2.2 },
    { name: '提灯横丁', seed: 23, plan: 'fbnjgbnjbfnjgbnbjfbngbj', mix: 'bngj', gap: [8, 10], swing: 2.8 },
    { name: '高架から東埠頭', seed: 41, plan: 'fnbjbgnjbnbjnbgbjfnbgnbjFFJ', mix: 'bnbj', gap: [9, 12], swing: 3.2 }
  ];
  function build(C) {
    let seed = C.seed; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const kinds = (C.plan + 'e').split('');
    C.segs = []; C.obs = []; C.rough = []; C.ramps = []; C.gaps = []; C.len = kinds.length * SEG - 12; C.limit = Math.round(C.len / 13);
    let xa = 0;
    const lim = x => Math.max(-HW + 1.1, Math.min(HW - 1.1, x));
    kinds.forEach((k, i) => {
      const s0 = i * SEG, straight = 'jJe'.includes(k) || i === 0;
      const xb = straight ? xa : lim(xa + (rnd() * 2 - 1) * C.swing);
      const seg = { k, xa, xb }; C.segs.push(seg);
      const sx = s => { const t = (s - s0) / SEG; return xa + (xb - xa) * (0.5 - 0.5 * Math.cos(Math.PI * t)); };
      const side = () => (rnd() < 0.5 ? -1 : 1);
      const put = (s, x, hw, kind) => { if (Math.abs(x) < HW - hw - 0.1) C.obs.push({ s, x, hw, hd: 0.55, h: kind === 2 ? 1.5 : 0.9, kind }); };
      if (k === 'f' && i > 0) { const d = side(), x = sx(s0 + 22) + d * (2 + rnd() * 0.8); put(s0 + 22, Math.abs(x) < HW - 0.8 ? x : sx(s0 + 22) - d * 2.2, 0.6, i % 3); }
      if (k === 'b') {
        put(s0 + 24, sx(s0 + 24), 0.6, (i + 1) % 3);                                  // 水の筋の上に置く。よけて、すぐ戻る
        const d = side(), x = sx(s0 + 9) + d * 2.1; put(s0 + 9, Math.abs(x) < HW - 0.8 ? x : sx(s0 + 9) - d * 2.1, 0.6, i % 3);
      }
      if (k === 'g') { const c = (xa + xb) / 2, d = c > 0 ? -1 : 1; C.rough.push({ s0: s0 + 8, s1: s0 + 32, x0: d < 0 ? -HW : c + 1.2, x1: d < 0 ? c - 1.2 : HW }); }
      if (k === 'n') for (let s = s0 + 10; s <= s0 + 30; s += 6.6) for (const d of [-1, 1]) put(s, sx(s) + d * 1.95, 0.55, 2);
      if (k === 'j' || k === 'J') {
        const L = k === 'J' ? 17 : C.gap[0] + Math.round(rnd() * (C.gap[1] - C.gap[0]));
        C.ramps.push({ s: s0 + 18, x: xa, hw: k === 'J' ? 1.6 : 1.3, big: k === 'J' }); C.gaps.push({ s0: s0 + 18.5, s1: s0 + 18.5 + L, big: k === 'J' });
      }
      xa = xb;
    });
    C.obs.sort((a, b) => a.s - b.s);
  }
  COURSES.forEach(build);
  function streakX(c, s) { const C = COURSES[c], i = Math.max(0, Math.min(C.segs.length - 1, Math.floor(s / SEG))), g = C.segs[i], t = Math.max(0, Math.min(1, (s - i * SEG) / SEG)); return g.xa + (g.xb - g.xa) * (0.5 - 0.5 * Math.cos(Math.PI * t)); }
  const gapAt = (C, s) => C.gaps.find(g => s > g.s0 && s < g.s1);

  function create(course) {
    return { course, t: 0, s: 0, x: 0, vx: 0, v: 8, y: 0, vy: 0, air: false, lives: LIVES, inv: 0, freeze: 0, chain: 0, off: 0, level: 0, best: 0, score: 0, wet: 0, scr: 0, phase: 'run', why: '', endT: 0, bonus: 0, ev: [] };
  }
  function hurt(st, kind) {
    st.lives--; st.chain = 0; st.level = 0; st.ev.push([kind, st.lives]);
    if (st.lives <= 0) { st.phase = 'out'; st.why = kind; st.ev.push(['out']); return true; }
    return false;
  }
  // inp：{ dir }。-1（左）から 1（右）。
  function step(st, inp) {
    st.ev.length = 0;
    if (st.phase !== 'run') { st.endT += DT; return; }
    const C = COURSES[st.course], dir = Math.max(-1, Math.min(1, (inp && inp.dir) || 0));
    st.t += DT; if (st.inv > 0) st.inv -= DT; if (st.scr > 0) st.scr -= DT;
    if (st.t > C.limit) { st.phase = 'out'; st.why = 'time'; st.ev.push(['out']); return; }
    if (st.freeze > 0) { st.freeze -= DT; return; }
    const rough = !st.air && C.rough.some(r => st.s > r.s0 && st.s < r.s1 && st.x > r.x0 && st.x < r.x1);
    const water = !st.air && !rough && Math.abs(st.x - streakX(st.course, st.s)) < SW;
    if (!st.air) {
      if (water) { st.chain += DT; st.off = 0; st.wet += st.v * DT; st.score += st.v * DT * (1 + st.level); }
      else if ((st.off += DT) > 0.8) st.chain = 0;
      const lv = Math.min(V.top, Math.floor(st.chain / 1.5));
      if (lv > st.level) st.ev.push(['level', lv]); st.level = lv; st.best = Math.max(st.best, lv);
      const target = rough ? V.rough : water ? V.water + V.per * st.level : V.plain;
      if (st.v < target) st.v = Math.min(target, st.v + (water ? 9 : 7) * DT); else st.v = Math.max(target, st.v - (rough ? 18 : 5) * DT);
    }
    const grip = st.air ? 1.2 : rough ? 8 : water ? 4.5 : 6.5;        // 水の上ほど、横に滑る
    st.vx += (dir * 7.5 - st.vx) * grip * DT; st.x += st.vx * DT;
    if (Math.abs(st.x) > HW - 0.45) {                                  // 縁をこすると遅くなる
      st.x = Math.sign(st.x) * (HW - 0.45); st.vx *= -0.3; st.v = Math.max(6, st.v * 0.975); st.chain = 0;
      if (st.scr <= 0) { st.scr = 0.25; st.ev.push(['scrape']); }
    }
    const s0 = st.s; st.s += st.v * DT;
    if (!st.air) for (const r of C.ramps) if (s0 < r.s && st.s >= r.s && Math.abs(st.x - r.x) < r.hw) { st.air = true; st.vy = 6; st.y = 0.01; st.ev.push(['jump', r.big ? 1 : 0]); }
    if (st.air) {
      st.y += st.vy * DT; st.vy -= G * DT;
      if (st.y <= 0) { st.y = 0; st.air = false; if (!gapAt(C, st.s)) st.ev.push(['land']); }
    }
    const g = !st.air && gapAt(C, st.s);
    if (g) {                                                           // 屋根の切れ目に落ちた。切れ目の先からやり直す
      if (hurt(st, 'fall')) return;
      st.s = g.s1 + 2; st.x = streakX(st.course, st.s); st.vx = 0; st.v = 8; st.freeze = 1; st.inv = 1.5; return;
    }
    if (st.inv <= 0) for (const o of C.obs) {
      if (o.s > st.s + 2) break;
      if (Math.abs(st.s - o.s) < o.hd + 0.35 && Math.abs(st.x - o.x) < o.hw + 0.38 && st.y < o.h) {
        if (hurt(st, 'crash')) return;
        st.v = 4; st.vx = (st.x >= o.x ? 1 : -1) * 5; st.inv = 1.2; break;
      }
    }
    if (st.s >= C.len) {
      st.phase = 'clear'; st.bonus = st.lives * 500 + Math.max(0, Math.floor((C.limit - st.t) * 50)); st.score += st.bonus; st.ev.push(['clear']);
    }
  }
  const digest = st => Math.round(st.s * 100 + st.x * 1000 + st.score + st.t * 10) + st.lives * 7 + ':' + st.phase;
  const rank = (c, t) => { const L = COURSES[c].len; return t <= L / 26 ? 'S' : t <= L / 22 ? 'A' : t <= L / 18 ? 'B' : 'C'; };
  const Sim = { DT, HW, SEG, SW, V, LIVES, COURSES, streakX, create, step, digest, rank };
  if (typeof module !== 'undefined') module.exports = Sim; else root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
