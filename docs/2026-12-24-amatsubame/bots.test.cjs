// 単純な遊び方が上手な遊び方に負けることを確かめる。 node bots.test.cjs
const assert = require('assert');
const { execFile } = require('child_process');
const { promisify } = require('util');
const S = require('./sim.js');
let seedR = 1;
const rand = () => { seedR = (seedR * 48271) % 2147483647; return seedR / 2147483647; };
const RUNS = 30, LIMIT = 700;

// react：判断の間隔（秒）。lock：まとめて狙うか。roll：弾を弾き返すか。attack：敵を狙うか。
function pilot({ react, lock, roll, attack, miss = 0, see = 1, blur = 0 }) {
  // see：弾に気づく割合。blur：着弾点の読み違い。弾ごとに決まる。
  const seen = new WeakMap();
  const look = b => { if (!seen.has(b)) seen.set(b, { ok: rand() < see, x: (rand() - 0.5) * blur, y: (rand() - 0.5) * blur }); return seen.get(b); };
  let wait = 0, tx = 0, ty = 7, held = 0, hold = false;
  return s => {
    const p = s.p; let doRoll = false;
    if ((wait -= S.DT) <= 0) {
      wait = react;
      const soon = s.bullets.filter(b => !b.back && b.z > 0 && look(b).ok).map(b => { const T = -b.z / b.vz, q = look(b); return { T, x: b.x + b.vx * T + q.x, y: b.y + b.vy * T + q.y }; }).filter(b => b.T < 0.9);
      const near = s.boxes.filter(b => b.z > -3 && b.z < 52);
      const targets = s.foes.filter(e => e.z < 95 && !s.locks.includes(e) && !(e.kind === 'core' && s.foes.some(f => f.kind === 'pod')));
      let best = 1e9;
      for (let x = -13; x <= 13; x += 2) for (let y = 2; y <= 14; y += 2) {
        let c = Math.hypot(x - p.x, y - p.y) * 0.12;
        for (const b of soon) { const d = Math.hypot(b.x - x, b.y - y); if (d < 3.2) c += (3.2 - d) * 12; }
        for (const b of near) if (Math.abs(x - b.x) < b.w / 2 + 2 && (b.move ? Math.abs(y - (7.2 + Math.sin((s.t + b.z / S.SPEED) * 1.1 + b.ph) * b.move)) < 3 : Math.abs(y - b.y) < b.h / 2 + 1.6)) c += 40;
        for (const q of s.rings) if (q.z < 40) c += Math.min(8, Math.hypot(q.x - x, q.y - y)) * 1.2;
        if (attack && targets.length) { let m = 99; for (const e of targets) { const a = S.aim({ x, y }, e.z); m = Math.min(m, Math.hypot(a.x - e.x, a.y - e.y)); } c += Math.min(12, m) * 0.9; }
        if (c < best) { best = c; tx = x + (rand() - 0.5) * miss; ty = y + (rand() - 0.5) * miss; }
      }
      if (roll && soon.some(b => b.T < 0.32 && Math.hypot(b.x - p.x, b.y - p.y) < 2.4)) doRoll = true;
    }
    if (lock) {
      const any = s.foes.some(e => e.z < 95);
      if (!hold && any) { hold = true; held = 0; }
      if (hold) { held += S.DT; const all = s.foes.filter(e => e.wave && e.z < 95).length; if (s.locks.length >= Math.min(S.MAXLOCK, all || S.MAXLOCK) || held > 2.6) hold = false; }
    }
    return { mx: Math.max(-1, Math.min(1, (tx - p.x) / 2)), my: Math.max(-1, Math.min(1, (ty - p.y) / 2)), lock: hold, roll: doRoll };
  };
}
const bots = {
  idle: () => () => ({}),
  mash: () => { let n = 0; return () => { n++; return { mx: Math.sin(n / 25), my: Math.sin(n / 41), lock: n % 20 < 10, roll: n % 30 === 0 }; }; },
  dodge: () => pilot({ react: 0.1, lock: false, roll: true, attack: false }),
  laser: () => pilot({ react: 0.1, lock: false, roll: true, attack: true }),
  novice: () => pilot({ react: 0.45, lock: true, roll: false, attack: true, miss: 5, see: 0.45, blur: 6 }),
  human: () => pilot({ react: 0.34, lock: true, roll: true, attack: true, miss: 3, see: 0.7, blur: 4 }),
  expert: () => pilot({ react: 0.1, lock: true, roll: true, attack: true })
};
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
function run(name) {
  const time = [], score = [], loops = [], area = [], best = [];
  for (let seed = 1; seed <= RUNS; seed++) {
    const s = S.create(seed * 7919), b = bots[name]();
    let rest = 0;
    while (!s.over && s.t < LIMIT) { S.step(s, b(s)); if (s.phase === 'clear' && (rest += S.DT) > 3) { rest = 0; S.next(s); } }
    time.push(s.t); score.push(s.score); loops.push(s.loop); area.push(s.loop * 4 + s.area + 1); best.push(s.bestVolley);
  }
  return { time: +med(time).toFixed(1), max: +Math.max(...time).toFixed(1), score: med(score), clear1: loops.filter(l => l > 0).length / RUNS, stage: med(area), volley: med(best) };
}
if (process.argv[2]) { console.log(JSON.stringify(run(process.argv[2]))); process.exit(0); }
(async () => {
  const names = Object.keys(bots), out = {}, sh = promisify(execFile);
  const res = await Promise.all(names.map(n => sh(process.execPath, [__filename, n])));
  names.forEach((n, i) => { out[n] = JSON.parse(res[i].stdout); console.log(n.padEnd(7), res[i].stdout.trim()); });
  const a = S.create(5), b = S.create(5);
  for (let i = 0; i < 2000; i++) for (const s of [a, b]) S.step(s, { mx: Math.sin(i / 30), lock: i % 60 < 30 });
  assert.equal(a.score, b.score); assert.equal(a.hp, b.hp);
  assert(out.idle.time < 40, '何もしないと早く終わる');
  assert(out.idle.clear1 === 0 && out.mash.clear1 === 0, '単純な操作ではクリアできない');
  assert(out.dodge.score < out.human.score / 2, '避けるだけでは稼げない');
  assert(out.expert.score > out.laser.score * 1.3, 'まとめて狙う価値がある');
  assert(out.novice.clear1 >= 0.1 && out.novice.clear1 <= 0.8, '不慣れな遊び方では、クリアできることもできないこともある');
  assert(out.expert.time < LIMIT * 0.95, '上手でもいつかは終わる');
  console.log('ok');
})().catch(e => { console.error(e.message); process.exit(1); });
