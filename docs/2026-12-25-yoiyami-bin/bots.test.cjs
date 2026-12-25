// マップの関門が働くことと、最後まで届けられることを確かめる。 node bots.test.cjs
const assert = require('assert');
const { execFile } = require('child_process');
const { promisify } = require('util');
const S = require('./sim.js');
const T = S.T, K = 4;                                    // K フレームごとに操作を選ぶ
const ACTS = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [1, 1, 0], [-1, 1, 0], [1, 0, 1], [-1, 0, 1]];   // 向き、ジャンプ、ダッシュ

// 敵が正面か真上にいれば撃つ。移動は探索が決める。
function aim(s) {
  const p = s.p, px = p.x + 5, py = p.y + 13; let shoot = false, u = false;
  const see = (x, y, w, h) => { const cx = x + w / 2, cy = y + h / 2; if (Math.abs(cy - py) < h / 2 + 6 && (cx - px) * p.face > 0 && Math.abs(cx - px) < 125) shoot = true; else if (Math.abs(cx - px) < w / 2 + 4 && cy < py && py - cy < 115) shoot = u = true; };
  for (const e of s.en) if (e.hp > 0) see(e.x, e.y, e.w, e.h);
  if (s.boss) see(s.boss.x, s.boss.y, s.boss.w, s.boss.h);
  return { shoot, u };
}
function act(s, a) { for (let i = 0; i < K; i++) { const q = aim(s); S.step(s, { l: a[0] < 0, r: a[0] > 0, jump: !!a[1], dash: !!a[2], shoot: q.shoot, u: q.u }); } }
function key(s) {
  const p = s.p, b = s.boss; let k = (Math.max(0, p.x) >> 2) + (Math.max(0, p.y) >> 2) * 512;
  k = k * 8 + Math.max(0, Math.min(7, Math.round(p.vy / 1.6) + 4));
  k = k * 64 + (p.ground ? 1 : 0) + (p.ad ? 2 : 0) + (p.aj ? 4 : 0) + (p.dashT > 0 ? 8 : 0) + (p.pj ? 16 : 0) + (p.dashCd > 0 || p.pd ? 32 : 0);
  k = k * 4 + s.area; k = k * 2 + (p.kl > 0 ? 1 : 0);
  if (b) k = k * 4096 + b.hp * 64 + ((s.t >> 4) & 63);
  return k;
}
// 目標のマスからの歩数（重力は無視）。探索の道しるべに使う。
function field(area, c0, r0) {
  const a = S.A[area], d = new Int32Array(a.w * a.h).fill(1e6), q = [r0 * a.w + c0]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i], c = k % a.w, r = (k / a.w) | 0; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (r + dr) * a.w + c + dc; if (c + dc < 0 || c + dc >= a.w || r + dr < 0 || r + dr >= a.h || a.g[n] === 1 || d[n] < 1e6) continue; d[n] = d[k] + 1; q.push(n); } }
  return d;
}
class Heap { constructor() { this.a = []; } push(n) { const a = this.a; let i = a.push(n) - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j].f <= n.f) break; a[i] = a[j]; i = j; } a[i] = n; }
  pop() { const a = this.a, top = a[0], n = a.pop(); if (a.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= a.length) break; if (j + 1 < a.length && a[j + 1].f < a[j].f) j++; if (a[j].f >= n.f) break; a[i] = a[j]; i = j; } a[i] = n; } return top; } }

// s0 から goal を満たすまでの操作の列を探す。pen：被弾と情報の減りをどれだけ嫌うか。
function search(s0, goal, pen, cap = 400000) {
  const d = goal.c === undefined ? null : field(goal.area, goal.c, goal.r), a = S.A[goal.area ?? 0];
  const h = s => goal.h ? goal.h(s) : !d || s.area !== goal.area ? 0 : d[Math.floor((s.p.y + 16) / T) * a.w + Math.floor((s.p.x + 5) / T)] * T / 4.2 * 1.6;
  const open = new Heap(), seen = new Set([key(s0)]); open.push({ s: s0, g: 0, f: h(s0), par: null, a: null });
  let n = 0;
  while (open.a.length && n++ < cap) {
    const cur = open.pop();
    if (goal.test(cur.s)) { const path = []; for (let q = cur; q.par; q = q.par) path.push(q.a); return { s: cur.s, path: path.reverse(), n }; }
    for (const ac of ACTS) {
      const s = S.clone(cur.s); act(s, ac);
      if (s.over || s.p.dead > 0) continue;
      const k = key(s); if (seen.has(k)) continue; seen.add(k);
      const g = cur.g + K + pen * ((cur.s.p.hp - s.p.hp) * 60 + (cur.s.data - s.data) * 12);
      open.push({ s, g, f: g + h(s), par: cur, a: ac });
    }
    cur.s = cur.par ? null : cur.s;
  }
  return null;
}
// 行ける場所をすべて調べる（敵なし）。goal に届く状態がなければ true。
function sealed(s0, goal, cap = 4e6) {
  const seen = new Set([key(s0)]), q = [s0];
  for (let i = 0; i < q.length; i++) {
    const cur = q[i]; q[i] = null;
    for (const ac of ACTS) { const s = S.clone(cur); act(s, ac); if (goal(s)) return false; const k = key(s); if (seen.has(k)) continue; seen.add(k); assert(seen.size < cap, '調べきれない'); q.push(s); }
  }
  return true;
}
// ボス戦：0.4秒先まで試し、被弾と情報の減りが少なく、弾を多く当てられる操作を選ぶ。
function duel(s0, pen) {
  let s = s0; const path = [];
  for (let i = 0; i < 3000 && !s.bossDead; i++) {
    let best = null, bv = -1e9;
    for (const ac of ACTS) {
      const q = S.clone(s); act(q, ac); const first = q;
      let z = S.clone(q); for (let k = 0; k < 5 && !z.bossDead; k++) act(z, k < 2 ? ac : ACTS[0]);
      const hp = z.boss ? z.boss.hp : 0, far = z.boss ? Math.abs(z.p.x - z.boss.x) : 90;
      const v = (z.p.dead > 0 || z.over ? -1e6 : 0) - (s.p.hp - z.p.hp) * 400 * (pen + 0.15) - (s.data - z.data) * 60 * (pen + 0.15) + (s.boss.hp - hp) * 25 - Math.abs(far - 90) * 0.3;
      if (v > bv) { bv = v; best = { ac, first }; }
    }
    path.push(best.ac); s = best.first; if (s.over || s.p.dead > 0) return null;
  }
  return s.bossDead ? { s, path } : null;
}
const near = (area, c, r) => ({ area, c, r, test: s => s.area === area && Math.abs(s.p.x + 5 - c * T - 8) < 12 && Math.abs(s.p.y + 16 - r * T - 6) < 14 });
const ROUTE = [
  ['東埠頭を抜ける', { area: 0, c: 94, r: 23, test: s => s.area === 1 }],
  ['ブースターを拾う', { area: 1, c: 67, r: 15, test: s => s.ab.dash }],
  ['東埠頭へ戻る', { area: 1, c: 1, r: 23, test: s => s.area === 0 }],
  ['高架へ上がる', near(0, 75, 14)],
  ['クライムグローブを拾う', { area: 0, c: 46, r: 11, test: s => s.ab.kick }],
  ['旧市街へ', { area: 0, c: 94, r: 23, test: s => s.area === 1 }],
  ['吹き抜けの下へ', near(1, 91, 23)],
  ['大橋へ登る', { area: 1, c: 94, r: 6, test: s => s.area === 2 }],
  ['エアジャンプを拾う', { area: 2, c: 72, r: 21, test: s => s.ab.air }],
  ['橋の上へ戻る', near(2, 39, 13)],
  ['切れ目を越える', near(2, 62, 13)],
  ['回収機と出会う', { area: 2, c: 88, r: 13, test: s => s.arena }],
  ['回収機を倒す', { duel: true }],
  ['赤神へ', { area: 2, c: 110, r: 13, test: s => s.area === 3 }],
  ['足場を渡る', near(3, 26, 26)],
  ['すき間をくぐる', near(3, 33, 26)],
  ['屋上へ登る', near(3, 34, 11)],
  ['依頼人に届ける', { area: 3, c: 6, r: 11, test: s => s.done }]
];
function run(pen) {
  let s = S.create(); const all = [], log = [];
  for (const [name, goal] of ROUTE) {
    const r = goal.duel ? duel(s, pen) : search(s, goal, pen); if (!r) return { fail: name, log };
    all.push(...r.path); s = r.s; log.push(`${name} ${(s.t / 60).toFixed(0)}秒 体力${s.p.hp}/${s.p.max} 情報${s.data.toFixed(0)}%`);
  }
  const v = S.create(); for (const a of all) act(v, a);            // 同じ操作をもう一度流し、同じ結果になることを確かめる
  if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP, JSON.stringify(all));
  return { done: v.done, time: v.t / 60, hits: v.hits, data: v.data, rank: S.rank(v), log, same: v.t === s.t && v.data === s.data };
}
const bare = f => { const s = S.create(); s.noEn = true; s.sealed = true; S.load(s); f(s); return s; };
const JOBS = {
  careful: () => run(1), rush: () => run(0),
  // 関門：装備が足りないと先へ進めない
  gateDash: () => sealed(bare(() => {}), s => s.ab.kick),
  gateKick: () => sealed(bare(s => { s.area = 1; s.ab.dash = true; s.p.x = 18; s.p.y = 24 * T - S.PH; }), s => s.p.x > 93 * T && s.p.y < 7 * T),
  gateAir: () => sealed(bare(s => { s.area = 2; s.ab.dash = s.ab.kick = true; s.got = -1; s.p.x = 18; s.p.y = 14 * T - S.PH; }), s => s.p.x > 59 * T && s.p.y < 14 * T),
  idle: () => { const s = S.create(); for (let i = 0; i < 3600; i++) S.step(s, {}); return { hp: s.p.hp, data: s.data, x: s.p.x }; },
  mash: () => { let z = 7; const rnd = () => (z = z * 48271 % 2147483647) / 2147483647, out = [];
    for (let k = 0; k < 20; k++) { const s = S.create(); let a = {}; for (let i = 0; i < 60 * 240 && !s.done && !s.over; i++) { if (i % 12 === 0) a = { l: rnd() < 0.2, r: rnd() < 0.7, jump: rnd() < 0.5, dash: rnd() < 0.3, shoot: true }; S.step(s, a); } out.push({ area: s.area, done: s.done, over: s.over, deaths: s.deaths, data: s.data }); }
    return out; }
};
if (process.argv[2]) { const t = Date.now(); console.log(JSON.stringify({ r: JOBS[process.argv[2]](), ms: Date.now() - t })); }
else (async () => {
  const names = Object.keys(JOBS), res = {};
  await Promise.all(names.map(async n => { const { stdout } = await promisify(execFile)(process.execPath, ['--max-old-space-size=3000', __filename, n], { maxBuffer: 1 << 26 }); res[n] = JSON.parse(stdout); }));
  for (const n of names) console.log(n, res[n].ms + 'ms', JSON.stringify(n === 'mash' ? { delivered: res[n].r.filter(q => q.done).length, lost: res[n].r.filter(q => q.over).length, farthest: Math.max(...res[n].r.map(q => q.area)) } : { ...res[n].r, log: undefined }));
  for (const l of res.careful.r.log || []) console.log('  ', l);
  for (const g of ['gateDash', 'gateKick', 'gateAir']) assert(res[g].r === true, g + '：装備なしで通れてしまう');
  for (const n of ['careful', 'rush']) { assert(res[n].r.done, n + '：届けられない ' + res[n].r.fail); assert(res[n].r.same, n + '：再現しない'); }
  assert(res.careful.r.data > res.rush.r.data, '慎重に進んでも情報が多く残らない');
  assert(!res.mash.r.some(q => q.done), '連打で届けられてしまう');
  console.log('ok');
})();
