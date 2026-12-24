// 単純な遊び方が上手な遊び方に負けることを確かめる。 node bots.test.cjs
const assert = require('assert');
const { execFile } = require('child_process');
const { promisify } = require('util');
const S = require('./sim.js');
const RUNS = 60, LIMIT = 600;

// レーン i の、t 秒後の自車の位置に車がいるか
function blocked(s, i, t, pad) {
  const v = S.speed(s) * s.lanes[i].v;
  return s.cars.some(c => c.lane === i && Math.abs(c.y + v * t - S.PY) < c.len / 2 + 8 + pad);
}
// t 秒後にレーン i を撃たせたときに燃える数（救急車が混じれば負の値）
function value(s, i, t, kinds) {
  const at = c => c.y + S.speed(s) * s.lanes[c.lane].v * t;
  const col = s.cars.filter(c => c.lane === i && at(c) < S.DY).sort((a, b) => b.y - a.y);
  if (!kinds) return col.length;
  const m = col.find(c => c.kind === 'mirror' && at(c) < S.PY);
  let hit = m ? col.filter(c => at(c) >= at(m)) : col;
  if (m) hit = [...new Set([...hit, ...s.cars.filter(c => Math.abs(at(c) - at(m)) < c.len / 2 + 8)])];
  return hit.some(c => c.kind === 'ambulance') ? -3 : hit.length;
}
const go = (s, to) => ({ left: to < s.player.lane, right: to > s.player.lane });

// react：判断の間隔（秒）。horizon：先読みの長さ（秒）。bait：車の多いレーンを撃たせにいくか。
function planner({ react, horizon, bait, kinds, pad }) {
  let wait = 0;
  const H = react;
  return s => {
    wait -= S.DT;
    if (wait > 0) return {};
    const d = s.drone, n = Math.round(horizon / H), memo = new Map();
    const lockAt = d.phase === 'follow' ? d.time : -1;
    const fireAt = d.phase === 'follow' ? d.time + S.lockTime(s) : d.phase === 'lock' ? d.time : 0;
    const endAt = d.phase === 'beam' ? d.time : fireAt + 0.22;
    const search = (k, lane, target) => {
      if (k >= n) return [0, lane];
      const key = k * 100 + lane * 10 + target + 1;
      if (memo.has(key)) return memo.get(key);
      const t = k * H;
      let best = [-1e9, lane];
      for (const to of [lane, lane - 1, lane + 1]) {
        if (to < 0 || to >= S.LANES) continue;
        let g = to === lane ? 0 : -0.05, tg = target;
        if ([0.06, H * 0.5, H].some(q => blocked(s, to, t + q, pad))) g -= 60 / (1 + t);
        if (tg < 0 && t + H > lockAt) { tg = to; if (bait) { const q = value(s, to, fireAt, kinds); g += q < 0 ? -4 : q * q; } }
        if (tg === to && t + H >= fireAt - 0.14 && t <= endAt) g -= 60 / (1 + t);
        const v = g + search(k + 1, to, tg)[0];
        if (v > best[0]) best = [v, to];
      }
      memo.set(key, best);
      return best;
    };
    const to = search(0, s.player.lane, d.phase === 'follow' ? -1 : d.lane)[1];
    wait = react;
    return go(s, to);
  };
}
const bots = {
  idle: () => () => ({}),
  mash: () => { let n = 0, right = true; return s => { if (++n % 12) return {}; if (s.player.lane === 4) right = false; if (s.player.lane === 0) right = true; return { left: !right, right }; }; },
  dodge: () => planner({ react: 0.14, horizon: 2.4, bait: false, pad: 3 }),
  human: () => planner({ react: 0.32, horizon: 1.4, bait: true, kinds: true, pad: 5 }),
  blind: () => planner({ react: 0.14, horizon: 2.4, bait: true, kinds: false, pad: 3 }),
  expert: () => planner({ react: 0.14, horizon: 2.4, bait: true, kinds: true, pad: 3 })
};
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
function run(name) {
  const time = [], score = [], ks = [], why = {};
  for (let seed = 1; seed <= RUNS; seed++) {
    const s = S.create(seed * 7919), b = bots[name]();
    while (!s.over && s.t < LIMIT) S.step(s, b(s));
    time.push(s.t); score.push(s.score); ks.push(s.burned / Math.max(1, s.shots));
    why[s.reason || 'limit'] = (why[s.reason || 'limit'] || 0) + 1;
  }
  return { time: med(time), max: Math.max(...time), score: med(score), perShot: +med(ks).toFixed(2), why };
}
if (process.argv[2]) { console.log(JSON.stringify(run(process.argv[2]))); process.exit(0); }

// ボットごとに別プロセスで並列に走らせる
(async () => {
const run1 = promisify(execFile);
const names = Object.keys(bots), out = {};
const res = await Promise.all(names.map(n => run1(process.execPath, [__filename, n])));
names.forEach((n, i) => { out[n] = JSON.parse(res[i].stdout); console.log(n.padEnd(7), res[i].stdout.trim()); });
const a = S.create(5), b = S.create(5);
for (let i = 0; i < 1200; i++) { S.step(a, { right: i % 50 === 0 }); S.step(b, { right: i % 50 === 0 }); }
assert.equal(a.score, b.score); assert.equal(a.fuel, b.fuel);
assert(out.idle.time < 15, '何もしないとすぐ終わる');
assert(out.mash.score < out.human.score / 3, '連打では稼げない');
assert(out.dodge.score < out.human.score / 2, '避けるだけでは稼げない');
assert(out.expert.score > out.human.score, '判断が速いほど稼げる');
assert(out.expert.score > out.blind.score, '車種を見分ける価値がある');
assert(out.expert.max < LIMIT, '上手でもいつかは終わる');
console.log('ok');
})().catch(e => { console.error(e.message); process.exit(1); });
