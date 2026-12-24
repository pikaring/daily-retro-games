// おとりレーン：ルールだけの部分。描画も音も持たない。ブラウザと Node の両方で動く。
(function (root) {
  const W = 180, H = 240, LANES = 5, LW = 26, ROAD = 25, PY = 178, DY = 222, DT = 1 / 60;
  const laneX = i => ROAD + LW * (i + 0.5);
  const LEN = { car: 20, van: 24, mirror: 32, ambulance: 24 };

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    const r = rng(seed);
    const s = {
      r, t: 0, score: 0, fuel: 100, shields: 3, over: false, reason: '',
      player: { lane: 2, x: laneX(2), safe: 0 },
      drone: { x: laneX(2), lane: 2, phase: 'follow', time: 2.8 },
      cars: [], lanes: [], events: [], best: 0, burned: 0, shots: 0
    };
    for (let i = 0; i < LANES; i++) {
      s.lanes.push({ v: 1, target: 0.85 + r() * 0.3, change: 2 + r() * 4, gap: 10 + r() * 90, left: 1 + Math.floor(r() * 3) });
    }
    return s;
  }

  const level = s => s.t / 30;                       // 30秒で1段階
  const speed = s => Math.min(92, 48 + level(s) * 7);
  const lockTime = s => Math.max(0.36, 0.62 - level(s) * 0.05);
  const drain = s => 5.4 + level(s) * 0.8;
  const fuelFor = k => 2 * k * k;
  const scoreFor = k => 100 * k * k;

  function spawn(s, i) {
    const l = s.lanes[i], q = s.r(), lv = level(s);
    let kind = 'car';
    if (lv > 0.5 && q < 0.09) kind = 'mirror';
    else if (lv > 1 && q < 0.09 + Math.min(0.1, lv * 0.03)) kind = 'ambulance';
    else if (q > 0.78) kind = 'van';
    s.cars.push({ kind, lane: i, x: laneX(i), y: -LEN[kind] / 2 - 2, len: LEN[kind], color: Math.floor(s.r() * 4), burn: false });
    l.left--;
    if (l.left > 0) l.gap = LEN[kind] + 6 + s.r() * 6;
    else {
      l.left = 1 + Math.floor(s.r() * s.r() * 7);
      l.gap = LEN[kind] + 100 + s.r() * Math.max(80, 170 - lv * 12);
    }
  }

  function hurt(s, reason) {
    if (s.player.safe > 0 || s.over) return;
    s.shields--;
    s.player.safe = 1.6;
    s.events.push({ type: 'hurt', reason, x: s.player.x, y: PY });
    if (s.shields <= 0) { s.over = true; s.reason = reason; }
  }

  function fire(s) {
    const lane = s.drone.lane, col = s.cars.filter(c => c.lane === lane && c.y < DY && c.y > -c.len / 2).sort((a, b) => b.y - a.y);
    // ミラー車は光を通さず、真横に曲げる。手前のミラー車だけが効く。
    const mirror = col.find(c => c.kind === 'mirror' && c.y < PY);
    const top = mirror ? mirror.y : 0;
    const hit = new Set(col.filter(c => c.y >= top));
    if (mirror) for (const c of s.cars) if (Math.abs(c.y - mirror.y) < c.len / 2 + 8) hit.add(c);
    let k = 0, amb = 0;
    for (const c of hit) {
      c.burn = true;
      if (c.kind === 'ambulance') amb++; else k++;
    }
    s.cars = s.cars.filter(c => !c.burn);
    s.shots++;
    const gain = amb ? 0 : scoreFor(k);
    s.score += gain;
    s.fuel = Math.max(0, Math.min(100, s.fuel + (amb ? -15 * amb : fuelFor(k))));
    if (!amb) { s.burned += k; s.best = Math.max(s.best, k); }
    s.beam = { x: laneX(lane), lane, top, row: mirror ? mirror.y : null };
    s.events.push({ type: 'fire', k, amb, gain, x: laneX(lane), top, row: s.beam.row, hit: [...hit].map(c => ({ x: c.x, y: c.y, kind: c.kind })) });
  }

  function step(s, input) {
    s.events.length = 0;
    if (s.over) return s;
    s.t += DT;
    const p = s.player, d = s.drone;
    if (input.left && p.lane > 0) { p.lane--; s.events.push({ type: 'move' }); }
    if (input.right && p.lane < LANES - 1) { p.lane++; s.events.push({ type: 'move' }); }
    const px = laneX(p.lane), m = 220 * DT;
    p.x += Math.max(-m, Math.min(m, px - p.x));
    if (p.safe > 0) p.safe -= DT;

    const v = speed(s);
    for (let i = 0; i < LANES; i++) {
      const l = s.lanes[i];
      l.change -= DT;
      if (l.change <= 0) { l.change = 3 + s.r() * 5; l.target = 0.85 + s.r() * 0.3; }
      l.v += (l.target - l.v) * DT;
      l.gap -= v * l.v * DT;
      if (l.gap <= 0) spawn(s, i);
    }
    for (const c of s.cars) c.y += v * s.lanes[c.lane].v * DT;
    s.cars = s.cars.filter(c => c.y < H + 24);
    for (const c of s.cars) {
      if (Math.abs(c.x - p.x) < 13 && Math.abs(c.y - PY) < c.len / 2 + 8 && p.safe <= 0) {
        c.burn = true;
        s.events.push({ type: 'crash', x: c.x, y: c.y });
        hurt(s, 'crash');
      }
    }
    s.cars = s.cars.filter(c => !c.burn);

    d.time -= DT;
    if (d.phase === 'follow') {
      d.x += (p.x - d.x) * Math.min(1, 9 * DT);
      if (d.time <= 0) {
        // 予告が出た瞬間に、自車がいるレーンへ狙いが固定される。
        d.lane = p.lane; d.x = laneX(d.lane); d.phase = 'lock'; d.time = lockTime(s);
        s.events.push({ type: 'lock' });
      }
    } else if (d.phase === 'lock') {
      if (d.time <= 0) { d.phase = 'beam'; d.time = 0.22; fire(s); }
    } else if (d.phase === 'beam') {
      if (d.time <= 0) { d.phase = 'follow'; d.time = Math.max(0.95, 1.5 - level(s) * 0.08); s.beam = null; }
    }
    if (d.phase === 'beam' && Math.abs(p.x - laneX(d.lane)) < 12) hurt(s, 'laser');

    if (!s.over) {
      s.fuel -= drain(s) * DT;
      if (s.fuel <= 0) { s.fuel = 0; s.over = true; s.reason = 'fuel'; }
    }
    if (s.over) s.events.push({ type: 'over' });
    return s;
  }

  const api = { W, H, LANES, LW, ROAD, PY, DY, DT, LEN, laneX, create, step, level, speed, lockTime, scoreFor };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
