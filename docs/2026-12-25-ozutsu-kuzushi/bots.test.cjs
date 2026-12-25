// 大筒くずし：ボットで遊ばせて、ルールが成り立っているかを確かめる。 node bots.test.cjs
const assert = require('assert');
const Sim = require('./sim.js');
const { DT, MUZ, SPEED } = Sim;

// 盾に当たらずに届くか。
function open(s, x, y) {
  const d = Math.hypot(x - MUZ[0], y - MUZ[1], 0.3 - MUZ[2]), tt = d / SPEED;
  for (const h of s.shields) {
    const f = (MUZ[2] - h.z) / (MUZ[2] - 0.3), t = f * tt, bx = x * f, by = MUZ[1] + (y - MUZ[1]) * f + 0.5 * Sim.G * t * (tt - t);
    const sx = Math.sin((s.t * DT + t) * 2 * Math.PI / h.per + h.ph) * h.amp;
    if (Math.abs(bx - sx) < h.hx + 0.3 && Math.abs(by - h.y) < h.hy + 0.3) return false;
  }
  return true;
}
const live = s => s.blocks.filter(e => !e.off && !e.gone);
const BOTS = {
  idle: () => () => null,
  // 画面の真ん中を撃ち続ける
  mash: () => s => ({ x: 0, y: Sim.TY + 1.2, fire: true }),
  // 積んである範囲を、決まった順にばらばらに撃つ
  spray: () => { let n = 0; return s => { n++; return { x: Math.sin(n * 12.9898) * 2.4, y: Sim.TY + 0.2 + Math.abs(Math.sin(n * 78.233)) * 3.2, fire: true }; }; },
  // いちばん上のブロックから順に、盾のすき間を見て撃つ。崩れている間は待つ
  skilled: () => s => {
    const L = live(s); if (!L.length || s.t - s.last < 42) return null;
    if (L.some(e => e.b.sleepState !== 2 && e.b.velocity.lengthSquared() > 0.6) && s.t - s.last < 150) return null;
    L.sort((a, b) => (b.b.position.y - a.b.position.y) || (a.id - b.id));
    for (const e of L.slice(0, 4)) { const p = e.b.position; if (open(s, p.x, p.y)) return { x: p.x, y: p.y, fire: true }; }
    return null;
  }
};
function play(name, stage, log) {
  const s = Sim.create(stage), bot = BOTS[name](), limit = name === 'idle' ? 600 : 60 * 240; const rec = [];
  while (s.phase === 'play' && s.t < limit) { const i = bot(s); rec.push(i && { ...i }); Sim.step(s, i); }
  for (let k = 0; k < 30; k++) Sim.step(s, null);
  const move = Math.max(...s.blocks.map(e => e.gone ? 9 : Math.hypot(e.b.position.x - Sim.STAGES[stage].blocks[e.id].x, e.b.position.z - Sim.STAGES[stage].blocks[e.id].z)));
  return { phase: s.phase, off: s.off, total: s.total, shots: s.shots, left: s.ballsLeft, score: s.score, sec: Math.round(s.t * DT), move, rec, digest: Sim.digest(s) };
}
const sum = {};
for (const name of Object.keys(BOTS)) {
  sum[name] = { clear: 0, score: 0 };
  for (let st = 0; st < Sim.STAGES.length; st++) {
    const r = play(name, st); if (r.phase === 'clear') sum[name].clear++; sum[name].score += r.score;
    console.log(`${name.padEnd(8)} ${Sim.STAGES[st].name}　${r.phase === 'clear' ? '崩しきった' : r.phase === 'fail' ? '弾切れ' : '続行中'}　落とした数 ${r.off}/${r.total}　撃った数 ${r.shots}　残り ${r.left}　${r.sec}秒　${r.score}点`);
    if (name === 'idle') assert(r.off === 0 && r.move < 0.01, '何もしなければ崩れない');
    if (name === 'skilled') {                                  // 同じ入力をもう一度流して、同じ結果になるか
      const s = Sim.create(st); for (const i of r.rec) Sim.step(s, i); for (let k = 0; k < 30; k++) Sim.step(s, null);
      assert.strictEqual(Sim.digest(s), r.digest, '同じ入力なら同じ結果になる');
      assert(r.phase === 'clear', '上手なら崩しきれる');
    }
    if (name === 'mash' || name === 'spray') assert(r.phase !== 'play' && r.sec < 60, '連打はすぐに終わる');
  }
}
assert(sum.mash.clear < 4 && sum.spray.clear < 4, '連打やでたらめでは全部は崩せない');
assert(sum.skilled.score > sum.spray.score * 1.3 && sum.skilled.score > sum.mash.score * 1.3, '上手な遊び方がはっきり稼ぐ');
console.log('ok');
