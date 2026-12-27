// ボットに全3コースを遊ばせて、ルールを確かめる。node bots.test.cjs
const assert = require('assert');
const Sim = require('./sim.js');
const HW = Sim.HW;
// 着地までの時間と距離（傘を使わない場合）
function fall(st) { const fl = st.fin ? Sim.SEA : 0, t = (st.vy + Math.sqrt(st.vy * st.vy + 2 * Sim.G * (st.y - fl))) / Sim.G; return { t, s: st.s + st.v * t }; }
// o：{ follow 水の筋を追う, edge 際を滑る, near すれすれでよける, umb 傘とどぼんを使う, lane 最後に選ぶ着水線 }
function bot(o) {
  return st => {
    const c = st.course, C = Sim.COURSES[c], look = st.s + 2 + st.v * 0.28;
    let tx = 0, btn = false;
    if (o.follow) { const sx = Sim.streakX(c, look), side = st.x >= sx ? 1 : -1; tx = sx + (o.edge ? side * C.sw * 0.8 : 0); }
    const ramp = C.ramps.find(r => r.s > st.s && r.s - st.s < (r.kind === 2 ? 60 : r.kind === 1 ? 12 : 34) && (r.kind !== 2 || r.lane === o.lane) && (r.kind !== 1 || o.follow));
    if (ramp) tx = ramp.x;
    if (!o.follow) for (const r of C.ramps) if (r.kind === 1 && r.s > st.s && r.s - st.s < 16) tx = r.x;      // 蒸気の先に箱があるので、守るだけでも乗る
    const m = o.near ? 1.2 : 1.6;
    for (const b of C.obs) {                                            // 先の障害物が通り道にあれば、近い側へよける
      if (b.s < st.s - 0.5 || b.s - st.s > 4 + st.v * 0.7) continue;
      if (b.h < 0.6 && C.ramps.some(r => r.kind === 1 && b.s - r.s > 0 && b.s - r.s < 10 && Math.abs(st.x - r.x) < r.hw)) continue;   // 蒸気で越える
      const w = b.hw + 0.38 + (o.near ? 0.2 : 0.55);
      if (Math.abs(tx - b.x) < w * m / 1.2 || Math.abs(st.x - b.x) < w) { const side = st.x >= b.x ? 1 : -1, x = b.x + side * w; tx = Math.abs(x) < HW - 0.6 ? x : b.x - side * w; break; }
    }
    if (!o.follow) for (const r of C.rough) if (r.s0 - st.s < 12 && r.s1 > st.s && tx > r.x0 - 0.3 && tx < r.x1 + 0.3) tx = r.x0 <= -HW ? r.x1 + 0.6 : r.x0 - 0.6;
    if (st.air) {
      const f = fall(st);
      if (st.fin) { const ring = C.rings[o.lane]; tx = ring.x; if (o.umb && st.vy < 0) btn = f.s < ring.s - 0.5; }
      else { tx = Sim.streakX(c, f.s); if (o.umb) btn = st.vy < 0 && f.t < 0.12; }       // 筋のまん中へ寄せて、着地の直前に「どぼん」
    }
    return { dir: Math.max(-1, Math.min(1, (tx - st.x) * 3.5 - st.vx * 0.2)), btn };
  };
}
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const BOTS = {
  idle: () => () => ({ dir: 0 }),
  mash: () => { let d = 0, b = false; return st => { if (Math.round(st.t * 60) % 12 === 0) { d = rnd() < 0.5 ? -1 : 1; b = rnd() < 0.5; } return { dir: d, btn: b }; }; },
  safe: () => bot({ lane: 0 }),                                         // 守るだけ：ぶつからないようによけるが、水の筋は追わない
  center: () => bot({ follow: true, lane: 1 }),                         // 筋のまん中だけを滑る
  skilled: () => bot({ follow: true, edge: true, near: true, umb: true, lane: 2 })   // 際を滑り、すれすれでよけ、傘とどぼんを使う
};
function play(name, c, log) { const st = Sim.create(c), f = BOTS[name](); while (st.phase === 'run') { const i = f(st); if (log) log.push(i); Sim.step(st, i); } return st; }
const R = {};
for (const name of Object.keys(BOTS)) {
  seed = 5; R[name] = { clear: 0, score: 0, runs: [] };
  for (let c = 0; c < Sim.COURSES.length; c++) {
    const st = play(name, c), sc = Math.floor(st.score); R[name].runs.push(st); R[name].score += sc; if (st.phase === 'clear') R[name].clear++;
    console.log(name.padEnd(8), Sim.COURSES[c].name, st.phase === 'clear' ? '到着 ' + Sim.rank(c, sc) : st.why === 'time' ? '時間切れ' : 'たらいが壊れた', `${st.t.toFixed(1)}秒`, `${Math.floor(st.s)}/${Sim.COURSES[c].len}m`, `残り ${st.lives}`, `流れ ${st.best}`, `水 ${Math.round(st.wet)}m`, `際 ${Math.round(st.edge)}m`, `すれすれ ${st.nears}`, st.ring ? `輪 ${Sim.LANES[st.ring.n].name} ${st.ring.pts}` : '', `${sc}点`);
  }
}
const rk = (n, c) => Sim.rank(c, Math.floor(R[n].runs[c].score));
// 何もしない、でたらめ：すぐに終わる
assert.strictEqual(R.idle.clear, 0, '何もしないと到着できない'); for (const st of R.idle.runs) assert(st.t < 25, '何もしないとすぐ終わる');
assert(R.mash.clear <= 1 && R.mash.runs.every((st, c) => st.phase !== 'clear' || rk('mash', c) === 'C'), 'でたらめでは、先のコースに到着できない');
// まん中だけは A、際とすれすれを使うと S
assert.strictEqual(R.center.clear, 3, 'まん中だけでも全コース到着'); assert.strictEqual(R.skilled.clear, 3, '上手は全コース到着');
for (let c = 0; c < 3; c++) { assert.strictEqual(rk('skilled', c), 'S', '上手は S'); assert.strictEqual(rk('center', c), 'A', 'まん中だけは A'); assert(!'SA'.includes(rk('safe', c)), '守るだけでは A に届かない'); }
// 最後の跳び：流れが足りないと遠い輪に届かない。傘の使い方で着水点が変わる
{
  const C = Sim.COURSES[2], land = (lv, hold) => { const st = Sim.create(2); st.s = C.end - 20; st.x = Sim.LANES[2].x; st.chain = lv * 1.5; st.level = lv; st.v = Sim.V.water + Sim.V.per * lv; while (st.phase === 'run') Sim.step(st, { dir: (Sim.LANES[2].x - st.x) * 3, btn: hold(st) }); return st; };
  const full = st => st.air && st.vy < 0, aim = st => st.air && st.vy < 0 && fall(st).s < C.rings[2].s - 0.5;
  const a = land(5, () => false), b = land(5, full), d = land(5, aim), e = land(1, full);
  console.log('最後の跳び　傘なし', Math.round(a.s - C.end), 'm　傘あり', Math.round(b.s - C.end), 'm　狙う', Math.round(d.s - C.end), 'm　流れ1で傘', Math.round(e.s - C.end), 'm');
  assert(b.s > a.s + 8, '傘で遠くへ跳べる'); assert(d.ring && d.ring.n === 2, '流れ5なら遠い輪に届く'); assert(!e.ring || e.ring.n !== 2, '流れが低いと遠い輪に届かない');
}
// 同じ入力なら同じ結果
for (let c = 0; c < 3; c++) { const log = [], a = play('skilled', c, log), b = Sim.create(c); let i = 0; while (b.phase === 'run') Sim.step(b, log[i++]); assert.strictEqual(Sim.digest(a), Sim.digest(b)); }
console.log('到着したコースと合計', Object.entries(R).map(([k, v]) => `${k} ${v.clear}コース ${v.score}点`).join('　'));
console.log('ok');
