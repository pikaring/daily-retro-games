// ボットに全3コースを遊ばせて、ルールを確かめる。node bots.test.cjs
const assert = require('assert');
const Sim = require('./sim.js');
// 上手：水の筋を追い、筋の上の障害物をよけて戻り、踏み切り板に合わせる。
function skilled(follow) {
  return st => {
    const C = Sim.COURSES[st.course], look = st.s + 2 + st.v * 0.28;
    let tx = follow ? Sim.streakX(st.course, look) : 0;
    const ramp = C.ramps.find(r => r.s > st.s && r.s - st.s < 34); if (ramp) tx = ramp.x;
    for (const o of C.obs) {                                           // 先の障害物が通り道にあれば、近い側へよける
      if (o.s < st.s - 0.5 || o.s - st.s > 4 + st.v * 0.7) continue;
      const pass = follow && !ramp ? Sim.streakX(st.course, o.s) : tx, m = o.hw + 0.62;
      if (Math.abs(pass - o.x) < m) { const side = st.x >= o.x ? 1 : -1, x = o.x + side * m; tx = Math.abs(x) < Sim.HW - 0.6 ? x : o.x - side * m; break; }
    }
    if (!follow) for (const r of C.rough) if (r.s0 - st.s < 12 && r.s1 > st.s && tx > r.x0 - 0.3 && tx < r.x1 + 0.3) tx = r.x0 <= -Sim.HW ? r.x1 + 0.6 : r.x0 - 0.6;
    return { dir: Math.max(-1, Math.min(1, (tx - st.x) * 3.5 - st.vx * 0.2)) };
  };
}
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const BOTS = {
  idle: () => () => ({ dir: 0 }),
  mash: () => { let d = 0; return st => { if (Math.round(st.t * 60) % 12 === 0) d = rnd() < 0.5 ? -1 : 1; return { dir: d }; }; },
  safe: () => skilled(false),          // 守るだけ：ぶつからないようによけるが、水の筋は追わない
  skilled: () => skilled(true)
};
function play(bot, c, log) { const st = Sim.create(c), f = BOTS[bot](); while (st.phase === 'run') { const i = f(st); if (log) log.push(i.dir); Sim.step(st, i); } return st; }
const R = {};
for (const bot of Object.keys(BOTS)) {
  seed = 5; R[bot] = { clear: 0, score: 0, time: 0, runs: [] };
  for (let c = 0; c < Sim.COURSES.length; c++) {
    const st = play(bot, c); R[bot].runs.push(st); R[bot].score += Math.floor(st.score); R[bot].time += st.t; if (st.phase === 'clear') R[bot].clear++;
    console.log(bot.padEnd(8), Sim.COURSES[c].name, st.phase === 'clear' ? '到着 ' + Sim.rank(c, st.t) : st.why === 'time' ? '時間切れ' : 'たらいが壊れた', `${st.t.toFixed(1)}秒`, `${Math.floor(st.s)}/${Sim.COURSES[c].len}m`, `残り ${st.lives}`, `流れ ${st.best}`, `水の上 ${Math.round(st.wet)}m`, `${Math.floor(st.score)}点`);
  }
}
// 何もしない、でたらめ：すぐに終わる
assert.strictEqual(R.idle.clear, 0, '何もしないと到着できない'); for (const st of R.idle.runs) assert(st.t < 25, '何もしないとすぐ終わる');
assert(R.mash.clear <= 1 && R.mash.runs.every((st, c) => st.phase !== 'clear' || Sim.rank(c, st.t) === 'C'), 'でたらめでは、先のコースに到着できない');
// 上手：全コース到着。守るだけより、はっきり速く、点も高い
assert.strictEqual(R.skilled.clear, 3, '上手は全コース到着');
assert(R.skilled.score > R.safe.score * 1.5, '上手は守るだけより稼ぐ');
for (let c = 0; c < 3; c++) { assert.strictEqual(Sim.rank(c, R.skilled.runs[c].t), 'S', '上手は S'); assert.notStrictEqual(Sim.rank(c, R.safe.runs[c].t), 'S', '守るだけでは S にならない'); }
// 同じ入力なら同じ結果
for (let c = 0; c < 3; c++) { const log = [], a = play('skilled', c, log), b = Sim.create(c); let i = 0; while (b.phase === 'run') Sim.step(b, { dir: log[i++] }); assert.strictEqual(Sim.digest(a), Sim.digest(b)); }
console.log('到着したコースと合計', Object.entries(R).map(([k, v]) => `${k} ${v.clear}コース ${v.score}点`).join('　'));
console.log('ok');
