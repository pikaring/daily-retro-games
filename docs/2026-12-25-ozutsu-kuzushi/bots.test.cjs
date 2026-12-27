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
// 1発ごとに、いちばん点が伸びる狙いを探して求めた手順（面ごとの、狙う点の並び）。
const PLAN = [[[-0.5,2],[-0.25,2.5]],[[1.25,2.25],[-1.25,2.25]],[[0.5,4],[-1,2.25],[0.875,2.125],[1.5,2.25]],[[-1,3],[1,3],[-1,2],[1.75,2.25],[1,2],[-1.75,1.75]],[[-1,3.5],[2,3.5],[1.75,2]],[[-0.5,4.25],[1,2.25],[-0.875,2.125],[0.5,2.25]],[[1,3],[1,3],[-0.75,3.125],[-1,2.25],[0,2.75]],[[0.5,3.5],[1,3.5],[0.5,2.5],[1.5,2.5],[-1,3],[-1.375,2.375],[1,3]],[[-0.5,3],[1,2],[-1,2]],[[1.625,3.625],[0,3],[-1,2.5]],[[-2.125,3.625],[1.75,3.25],[-1.25,3]],[[-0.5,2.75],[1,1.875],[1.25,2.5],[-1.75,2],[0,2.25]],[[-1,3.25],[0.5,2.25],[-1,3.25],[-0.5,2.75],[0.5,2.75]],[[1.875,3.125],[-2,3.25],[-1,2.25],[2,2.25],[-1.5,2.75]],[[-0.5,2.5],[0.5,3.5],[-1,3.5]],[[-0.5,3.75],[-0.5,5.625],[1,3],[1,3.75]],[[-1,2.5],[1.5,2]],[[1.75,2.5],[-2.25,3],[0.25,1.75]],[[-1,3.5],[0,1.75]],[[0.5,3],[-1,2],[-0.75,2.25],[1,2]],[[-0.5,3.5],[1.25,1.75],[-1.25,2]],[[1,1.75],[0,3.5],[-1.5,2],[1,2.5],[-0.25,2],[-1,1.75]],[[0,3],[-1.75,2.25],[0.5,4.25],[2.25,2.25],[0.5,2.25]],[[0.5,3.5],[-1.5,2.75],[0.5,2.75],[1.5,1.75]],[[1,2],[-1,2],[0,2.25]],[[0.5,3.25],[0,2.25],[1,2]],[[-1.5,3.125],[-1.5,2.75],[-0.75,2.25],[1.5,2],[-1,2.25],[2,1.75]],[[1.5,3],[-2,2.25],[-2,3.25],[0.5,3]],[[-0.5,4],[-1.25,1.75],[0.25,1.875],[1.25,1.75]],[[-2.25,3.125],[1.75,3.25],[1.75,1.75]],[[0,2.5],[0,4.5]],[[1,3.5],[0,6.5],[-0.875,5.25],[1.5,3.5],[-0.5,2.5]]];
const ready = s => { const L = live(s); if (!L.length || (s.shots && s.t - s.last < 42)) return false; return !(s.shots && L.some(e => e.b.sleepState !== 2 && e.b.velocity.lengthSquared() > 0.6) && s.t - s.last < 150); };
const live = s => s.blocks.filter(e => !e.off && !e.gone);
const BOTS = {
  idle: () => () => null,
  // 画面の真ん中を撃ち続ける
  mash: () => s => ({ x: 0, y: Sim.TY + 1.2, fire: true }),
  // 積んである範囲を、決まった順にばらばらに撃つ
  spray: () => { let n = 0; return s => { n++; return { x: Math.sin(n * 12.9898) * 2.4, y: Sim.TY + 0.2 + Math.abs(Math.sin(n * 78.233)) * 3.2, fire: true }; }; },
  // 探して求めた手順を再生する
  chain: st => s => { const c = PLAN[st][s.shots]; return c && ready(s) && !Sim.blocked(s, c[0], c[1]) ? { x: c[0], y: c[1], fire: true } : null; },
  // 残っている侍を、高い所から順に直接狙う。盾のすき間を見て撃ち、崩れている間は待つ
  skilled: () => s => {
    if (!ready(s)) return null;
    const L = s.foes.filter(f => !f.down).sort((a, b) => (b.b.position.y - a.b.position.y) || (a.id - b.id));
    for (const f of L) { const p = f.b.position; if (open(s, p.x, p.y)) return { x: p.x, y: p.y, fire: true }; }
    return null;
  }
};
function play(name, stage, log) {
  const s = Sim.create(stage), bot = BOTS[name](stage), limit = name === 'idle' ? 600 : 60 * 240; const rec = [];
  while (s.phase === 'play' && s.t < limit) { const i = bot(s); rec.push(i && { ...i }); Sim.step(s, i); }
  for (let k = 0; k < 30; k++) Sim.step(s, null);
  const move = Math.max(...s.blocks.map(e => e.gone ? 9 : Math.hypot(e.b.position.x - Sim.STAGES[stage].blocks[e.id].x, e.b.position.z - Sim.STAGES[stage].blocks[e.id].z)));
  return { phase: s.phase, off: s.off, total: s.total, down: s.down, foes: s.foes.length, shots: s.shots, left: s.ballsLeft, score: s.score, sec: Math.round(s.t * DT), move, rec, digest: Sim.digest(s) };
}
// 手順の再生と「何もしない」は全32面で確かめる。連打、でたらめ、1人ずつ狙うボットは時間がかかるので、ふだんは松城の8面だけ。ALL=1 で全部。
const sum = {}, N = Sim.STAGES.length, CN = Sim.CASTLES.length, S = [100000, 90000, 110000, 135000];   // 城ごとの評価 S の基準（game.js の RANK と同じ）
for (const name of (process.env.ONLY ? [process.env.ONLY] : Object.keys(BOTS))) {
  const n = process.env.ALL || name === 'chain' || name === 'idle' ? N : 8;
  sum[name] = { n, clear: Array(CN).fill(0), score: Array(CN).fill(0) };
  for (let st = 0; st < n; st++) {
    const r = play(name, st), c = st >> 3; if (r.phase === 'clear') sum[name].clear[c]++; sum[name].score[c] += r.score;
    console.log(`${name.padEnd(8)} ${Sim.CASTLES[c]} ${Sim.STAGES[st].name}　${r.phase === 'clear' ? '突破' : r.phase === 'fail' ? '弾切れ' : '続行中'}　侍 ${r.down}/${r.foes}　落とした数 ${r.off}/${r.total}　撃った数 ${r.shots}　残り ${r.left}　${r.sec}秒　${r.score}点`);
    if (name === 'idle') assert(r.off === 0 && r.down === 0 && r.move < 0.04, '何もしなければ崩れない');
    if (name === 'skilled' || (name === 'chain' && (st < 8 || st % 8 === 7))) {                                  // 同じ入力をもう一度流して、同じ結果になるか
      const s = Sim.create(st); for (const i of r.rec) Sim.step(s, i); for (let k = 0; k < 30; k++) Sim.step(s, null);
      assert.strictEqual(Sim.digest(s), r.digest, '同じ入力なら同じ結果になる');
    }
    if (name === 'chain') { assert(r.phase === 'clear', 'まとめて倒す手順なら突破できる'); assert(r.shots <= Sim.STAGES[st].par, '手本の発数で突破できる'); }
    if (name === 'mash' || name === 'spray') assert(r.phase !== 'play' && r.sec < 60, '連打はすぐに終わる');
  }
}
if (!process.env.ONLY) for (let c = 0; c < CN; c++) {
  assert(sum.chain.score[c] + 1000 >= S[c], 'まとめて倒すと S に届く');
  if (c * 8 >= sum.skilled.n) continue;
  assert(sum.mash.clear[c] < 8 && sum.spray.clear[c] < 8 && sum.skilled.clear[c] < 8, '連打、でたらめ、1人ずつ狙うだけでは、全部は突破できない');
  for (const k of ['skilled', 'spray', 'mash']) assert(sum.chain.score[c] > sum[k].score[c] * 1.3, 'まとめて倒すほうが、はっきり稼ぐ');
  assert(sum.skilled.score[c] < S[c], '1人ずつ狙うだけでは S に届かない');
}
for (const k of Object.keys(sum)) console.log(`${k.padEnd(8)} 城ごとの突破した面 ${sum[k].clear.slice(0, sum[k].n >> 3).join(' ')}　点 ${sum[k].score.slice(0, sum[k].n >> 3).join(' ')}`);
console.log('ok');
