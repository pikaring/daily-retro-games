// 雨すべり：画面、音、操作。ルールは sim.js。
{
  const $ = id => document.getElementById(id), cv = $('c'), W = R3.W, H = R3.H, T = R3.TEX, CS = Sim.COURSES, HW = Sim.HW;
  const g2 = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { localStorage.setItem('ame-suberi.' + k, JSON.stringify(v)); } catch (e) {} };
  const load = k => { try { return JSON.parse(localStorage.getItem('ame-suberi.' + k)); } catch (e) { return null; } };
  R3.init(cv);

  // コースごとの見た目。
  const LOOK = [
    { road: T.roof, water: T.water0, bld: T.bld0, sky: ['#8a98ac', '#b8c2cc', '#d8dcdc'], haze: '#5a6678', far: '#707c8e', lit: '#e8e4c0', song: 'c0' },
    { road: T.alley, water: T.water1, bld: T.bld1, sky: ['#3a2a50', '#a04a50', '#f09a5a'], haze: '#2a1e30', far: '#4a2e44', lit: '#ffc870', song: 'c1' },
    { road: T.road, water: T.water2, bld: T.bld2, sky: ['#0c0e28', '#1c1e4a', '#3a2a66'], haze: '#0a0c1c', far: '#181a3a', lit: '#ffe08a', song: 'c2' }
  ];
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  // 背景。空と、遠くの街。地平線の位置は、カメラの向きから決める。
  R3.zoom(280); R3.look(0, 2.7, 5.4, 0, 0.7, -9);
  const HZ = Math.round(R3.horizon());
  const BG = LOOK.map((L, c) => {
    const o = document.createElement('canvas'); o.width = W; o.height = H; const b = o.getContext('2d');
    const col = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    for (let y = 0; y < HZ; y++) { const t = y / HZ * 2, k = Math.min(1, Math.floor(t)), f = Math.floor((t - k) * 6) / 6, A = col(L.sky[k]), B = col(L.sky[k + 1]); b.fillStyle = `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`; b.fillRect(0, y, W, 1); }
    for (let x = 0; x < W;) {                                          // 遠くの建物
      const w = 8 + Math.floor(hash(x + c * 50) * 14), h = 10 + Math.floor(hash(x * 3 + c * 9) * (c === 2 ? 52 : 30));
      b.fillStyle = L.far; b.fillRect(x, HZ - h, w - 1, h);
      b.fillStyle = L.lit; for (let yy = HZ - h + 3; yy < HZ - 2; yy += 4) for (let xx = x + 2; xx < x + w - 3; xx += 3) if (hash(xx * 7 + yy * 13 + c) > (c === 0 ? 0.9 : 0.55)) b.fillRect(xx, yy, 1, 2);
      x += w;
    }
    if (c === 1) { b.fillStyle = '#ffd890'; b.beginPath(); b.arc(W * 0.7, HZ - 46, 11, 0, 7); b.fill(); }
    b.fillStyle = L.haze; b.fillRect(0, HZ, W, H - HZ);
    return new Uint32Array(b.getImageData(0, 0, W, H).data.buffer.slice(0));
  });

  let mode = 'title', course = 0, st = Sim.create(0), clock = 0, intro = 0, paused = false, total = 0, retries = 0, shake = 0, lift = 0, flash = 0, tipT = 0;
  let parts = [], drops = [], runs = [];
  const best = load('best') || null, recs = load('rec') || [];
  for (let i = 0; i < 46; i++) drops.push({ x: Math.random() * W, y: Math.random() * H, v: 5 + Math.random() * 4 });
  const keys = {}, ptr = { on: false, x: 0 };

  function show(id) { for (const k of ['title', 'result', 'fail', 'end', 'pause']) $(k).hidden = k !== id; }
  const fmt = t => t.toFixed(1) + '秒';
  function begin(c, again) {
    course = c; st = Sim.create(c); mode = 'run'; intro = 1.4; parts = []; lift = 0; show(null); paused = false; ptr.on = false;
    const C = CS[c]; $('card').innerHTML = `<i>${c + 1}/${CS.length}</i><b>${C.name}</b>${C.len}m　S の目安 ${Math.floor(C.len / 26)}秒`;
    $('tip').textContent = again ? '' : c === 0 ? '水の筋に乗ると速くなります' : c === 1 ? '道が狭くなります' : '最後の大跳びは、速さが足りないと届きません'; tipT = 4;
    Sound.play(LOOK[c].song); Sound.rain(true);
  }
  function title() { mode = 'title'; course = 0; st = Sim.create(0); total = 0; retries = 0; runs = []; show('title'); $('card').textContent = ''; $('tip').textContent = ''; $('best').textContent = best ? `最高記録　${best.score}点　評価 ${best.rank}` : ''; Sound.play('title'); Sound.rain(false); }
  const overall = () => { const p = runs.reduce((a, r) => a + 'CBAS'.indexOf(r.rank), 0) / runs.length; return p >= 2.6 ? 'S' : p >= 1.8 ? 'A' : p >= 1 ? 'B' : 'C'; };
  function finish() {
    $('tip').textContent = ''; const C = CS[course], rank = Sim.rank(course, st.t), sc = Math.floor(st.score); total += sc; runs[course] = { rank, t: st.t };
    const r = recs[course], isNew = !r || st.t < r.t; if (isNew) { recs[course] = { t: +st.t.toFixed(1), rank }; store('rec', recs); }
    const rows = [[`${C.name}の評価`, rank], ['時間', fmt(st.t) + (isNew ? '　新記録' : `　最速 ${fmt(r.t)}`)], ['水の上を滑った長さ', `${Math.round(st.wet)}m`], ['流れの最高', `${st.best}`], ['残ったたらい', `${st.lives}　${st.lives * 500}点`], ['このコースの点', `${sc}点`], ['ここまでの合計', `${total}点`]];
    if (course < CS.length - 1) { mode = 'result'; show('result'); $('result').querySelector('dl').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); }
    else {
      mode = 'end'; show('end'); const rk = overall(); Sound.play('end');
      const all = [[`${C.name}の評価`, `${rank}　${fmt(st.t)}`], ['やり直し', `${retries}回`], ['合計', `${total}点`], ['全体の評価', rk]];
      $('end').querySelector('dl').innerHTML = all.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
      if (!best || total > best.score) { best && (best.score = total, best.rank = rk); store('best', { score: total, rank: rk }); }
    }
    Sound.rain(false);
  }
  function failed() { $('tip').textContent = ''; mode = 'fail'; show('fail'); $('why').textContent = st.why === 'time' ? '時間切れです' : 'たらいが壊れました'; $('left').textContent = `残り ${Math.max(0, Math.ceil(CS[course].len - st.s))}m でした`; Sound.rain(false); }
  const retry = () => { retries++; begin(course, true); };
  function pause(on) { if (mode !== 'run' && !paused) return; paused = on; $('pause').hidden = !on; Sound.hush(on); Sound.rain(!on && mode === 'run'); $('stop').textContent = on ? '再開' : '一時停止'; }

  // ---- 操作 ----
  let botF = null;
  function dir() {
    if (botF) return botF(st).dir;
    const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    if (k) return k;
    if (ptr.on) return Math.max(-1, Math.min(1, (ptr.x - st.x) * 2.2 - st.vx * 0.12));
    return 0;
  }
  const point = e => { const r = cv.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width - 0.5) * 2 * HW * 1.15; };
  const scr = $('screen');
  scr.addEventListener('pointerdown', e => { Sound.init(); if (e.target.closest('button')) return; point(e); ptr.on = true; e.preventDefault(); });
  scr.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || ptr.on) { point(e); if (e.pointerType === 'mouse') ptr.on = true; } });
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') ptr.on = false; });
  addEventListener('pointercancel', () => { ptr.on = false; });
  scr.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.on = false; });
  scr.addEventListener('contextmenu', e => e.preventDefault());
  const press = id => { const b = $(id); if (b && !b.closest('[hidden]')) { b.click(); return true; } return false; };
  addEventListener('keydown', e => {
    if (e.repeat) return; Sound.init(); keys[e.code] = true;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') ptr.on = false;
    if (e.code === 'KeyM') $('mute').click();
    else if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused);
    else if (e.code === 'KeyR' && (mode === 'run' || mode === 'fail') && !paused) retry();
    else if (e.code === 'Enter' || e.code === 'Space') { if (press('resume') || press('start') || press('next') || press('retry') || press('home')) e.preventDefault(); }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'run') pause(true); });
  $('start').onclick = () => { Sound.init(); total = 0; retries = 0; runs = []; begin(0); };
  $('next').onclick = () => begin(course + 1);
  $('retry').onclick = retry; $('quit').onclick = title; $('home').onclick = title; $('resume').onclick = () => pause(false);
  $('stop').onclick = () => pause(!paused);
  const muteText = () => { $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; };
  $('mute').onclick = () => { Sound.init(); Sound.toggle(); muteText(); }; muteText();

  // ---- 進める ----
  let lastFx = {};
  function fx(name, v, gap = 60) { const now = performance.now(); if (now - (lastFx[name] || 0) < gap) return; lastFx[name] = now; Sound.fx(name, v); }
  function puff(x, y, z, n, col, sp, life = 22) { for (let k = 0; k < n; k++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * 0.7, vz: Math.random() * sp * 0.6, l: life * (0.6 + Math.random() * 0.6), c: col[k % col.length] }); }
  const WCOL = [['#ffffff', '#c8e8ff', '#8ac0f0'], ['#fff0d0', '#ffc880', '#ff9a60'], ['#ffffff', '#ff9ae0', '#7ae0ff']];
  function tick() {
    clock += Sim.DT;
    if (mode === 'title') { st.s = 4 + (clock * 10) % 72; st.x = Math.sin(clock * 0.7) * 1.2; st.vx = Math.cos(clock * 0.7) * 0.8; return; }
    if (paused) return;
    if (tipT > 0 && (tipT -= Sim.DT) <= 0) $('tip').textContent = '';
    if (mode === 'run') {
      if (intro > 0) { intro -= Sim.DT; if (intro <= 0) $('card').textContent = ''; return; }
      Sim.step(st, { dir: dir() });
      const z = -st.s;
      for (const e of st.ev) {
        const k = e[0];
        if (k === 'level') { fx('level', e[1], 0); flash = 8; }
        else if (k === 'crash') { fx('crash', 0, 0); shake = 12; puff(st.x, 0.5, z, 16, ['#ffffff', '#ffd060', '#c08a4a'], 6); }
        else if (k === 'fall') { fx('fall', 0, 0); shake = 8; }
        else if (k === 'jump') { fx('jump', e[1], 0); puff(st.x, 0.8, z, 10, WCOL[course], 4); }
        else if (k === 'land') { fx('land', 0, 0); shake = 5; puff(st.x, 0.1, z, 18, WCOL[course], 6); }
        else if (k === 'scrape') { fx('scrape', 0, 0); shake = Math.max(shake, 3); puff(st.x + Math.sign(st.x) * 0.4, 0.3, z, 4, ['#ffe890', '#ffffff'], 3, 12); }
        else if (k === 'clear') { Sound.fx('clear'); }
        else if (k === 'out') { Sound.fx('fail'); }
      }
      const onWater = !st.air && st.freeze <= 0 && Math.abs(st.x - Sim.streakX(course, st.s)) < Sim.SW;
      if (onWater) { puff(st.x - 0.35, 0.1, z + 0.3, 1, WCOL[course], 2.5, 14); puff(st.x + 0.35, 0.1, z + 0.3, 1 + (st.level > 2 ? 1 : 0), WCOL[course], 2.5, 14); fx('splash', 0, 150); }
      const C = CS[course], ramp = C.ramps.find(r => st.s > r.s - 3 && st.s <= r.s && Math.abs(st.x - r.x) < r.hw);
      lift = ramp && !st.air ? (st.s - ramp.s + 3) / 3 * 0.7 : st.air ? Math.max(0, lift - 0.5 * Sim.DT) : 0;
      if (st.phase === 'clear') { st.v *= 0.95; st.s += st.v * Sim.DT; }      // 門をくぐって止まる
      if (st.phase !== 'run' && st.endT > 1.1) { if (st.phase === 'clear') finish(); else failed(); }
    }
    for (const p of parts) { p.x += p.vx * Sim.DT; p.y += p.vy * Sim.DT; p.z += p.vz * Sim.DT; p.vy -= 9 * Sim.DT; p.l--; } parts = parts.filter(p => p.l > 0 && p.y > -0.2);
    if (shake > 0) shake--; if (flash > 0) flash--;
  }

  // ---- 描画 ----
  const UP = [0, 1, 0];
  function draw() {
    const L = LOOK[course], C = CS[course], ps = st.s, vy = st.y + lift, k = mode === 'run' ? Math.max(0, intro) : 0;
    const sh = calm ? 0 : shake, jx = sh ? (Math.random() - 0.5) * sh * 0.02 : 0, jy = sh ? (Math.random() - 0.5) * sh * 0.02 : 0;
    R3.zoom(calm ? 280 : 300 - Math.max(0, st.v - 12) * 3.2);
    const back = 5.4 + k * 3, camS = ps - back;
    R3.look(st.x * 0.72 + jx, 2.7 + vy * 0.45 + k * 1.6 + jy, -camS, st.x * 0.86, 0.7 + vy * 0.35, -(ps + 9));
    R3.begin(BG[course]);
    const near = camS + 0.8, end = C.segs.length * Sim.SEG;
    const flat = (a, b, x0, x1, y, tex, ur, far, glow) => R3.quad([[x0, y, -b], [x1, y, -b], [x1, y, -a], [x0, y, -a]], UP, tex, ur, 2, far, glow);
    for (let a0 = Math.floor(near / 4) * 4; a0 < ps + 96 && a0 < end; a0 += 4) {
      // 道。屋根の切れ目は塗らない
      let parts2 = [[Math.max(a0, near), a0 + 4]];
      for (const g of C.gaps) parts2 = parts2.flatMap(([a, b]) => g.s1 <= a || g.s0 >= b ? [[a, b]] : [[a, Math.min(b, g.s0)], [Math.max(a, g.s1), b]].filter(([p, q]) => q - p > 0.01));
      for (const [a, b] of parts2) {
        if (b <= a) continue;
        flat(a, b, -HW, HW, 0, L.road, 4, true);
        const xa = Sim.streakX(course, a), xb = Sim.streakX(course, b);
        R3.quad([[xb - Sim.SW, 0.04, -b], [xb + Sim.SW, 0.04, -b], [xa + Sim.SW, 0.04, -a], [xa - Sim.SW, 0.04, -a]], UP, L.water, 1, 2, false, true);
        R3.quad([[-HW, 0.5, -a], [-HW, 0.5, -b], [-HW, 0, -b], [-HW, 0, -a]], [1, 0, 0], T.wall, 2, 1);
        R3.quad([[HW, 0.5, -b], [HW, 0.5, -a], [HW, 0, -a], [HW, 0, -b]], [-1, 0, 0], T.wall, 2, 1);
        for (const r of C.rough) { const p = Math.max(a, r.s0), q = Math.min(b, r.s1); if (q > p) flat(p, q, r.x0, r.x1, 0.03, T.grate, Math.max(1, Math.round((r.x1 - r.x0) / 1.2)), false); }
      }
    }
    for (const g of C.gaps) if (g.s1 > near && g.s0 < ps + 96) {         // 切れ目の下と、向こう岸の壁
      const a = Math.max(g.s0 - 1, near);
      flat(a, g.s1 + 1, -14, 14, -7, g.big ? T.sea : T.deep, 8, true);
      R3.quad([[-HW, 0, -g.s1], [HW, 0, -g.s1], [HW, -7, -g.s1], [-HW, -7, -g.s1]], [0, 0, 1], L.bld, 3, 3);
    }
    for (const r of C.ramps) if (r.s - 3 > near && r.s < ps + 96) {      // 踏み切り板
      R3.quad([[r.x - r.hw, 0.7, -r.s], [r.x + r.hw, 0.7, -r.s], [r.x + r.hw, 0.02, -(r.s - 3)], [r.x - r.hw, 0.02, -(r.s - 3)]], [0, 0.97, 0.23], T.chev, 2, 2, false, true);
      for (const d of [-1, 1]) { const x = r.x + d * r.hw; R3.quad([[x, 0.7, -r.s], [x, 0.02, -(r.s - 3)], [x, 0, -r.s], [x, 0, -r.s]], [d, 0, 0], T.plank); }
    }
    for (const o of C.obs) if (o.s > near + 0.7 && o.s < ps + 96) R3.box([o.x, o.h / 2, -o.s], R3.ID, [o.hw, o.h / 2, o.hd], o.kind === 0 ? T.ac : o.kind === 1 ? T.crate : T.drum);
    // 両わきの建物と明かり
    for (let i = Math.floor(near / 12); i * 12 < ps + 96 && i * 12 < end; i++) for (const d of [-1, 1]) {
      const a = Math.max(i * 12 + 0.3, near), b = i * 12 + 11.7; if (b - a < 1) continue;
      const gap = C.gaps.find(g => g.s0 < b && g.s1 > a); if (gap && course !== 1) continue;
      const pier = course === 2 && i * 12 > C.len - 130, h = course === 0 ? -1.5 + hash(i * 7 + d) * 2.4 : 3 + hash(i * 7 + d) * (course === 2 ? 7 : 3.5);
      if (pier) { flat(a - 0.3, b + 0.3, d < 0 ? -16 : HW + 0.1, d < 0 ? -HW - 0.1 : 16, -2.5, T.sea, 4, true); continue; }
      const w = 2.6, x = d * (HW + 0.3 + w + (course === 0 ? 1.2 : 0));
      R3.box([x, (h - 8) / 2, -(a + b) / 2], R3.ID, [w, (h + 8) / 2, (b - a) / 2], L.bld, true);
      if (course > 0 && b - a > 6 && hash(i * 3 + d * 5) < 0.7) {
        const pink = hash(i + d) < 0.5, s = i * 12 + 6, sx = d * (HW + 0.22);
        R3.box([sx, 2.3, -s], R3.ID, [0.08, course === 1 ? 0.35 : 0.6, course === 1 ? 0.3 : 1.1], course === 1 ? T.lamp : pink ? T.pink : T.cyan, false, true);
        flat(s - 1.6, s + 1.6, d < 0 ? -HW + 0.05 : HW - 1.5, d < 0 ? -HW + 1.5 : HW - 0.05, 0.02, course === 1 ? T.rlamp : pink ? T.rpink : T.rcyan, 1, false, true);   // ぬれた道に映る明かり
      }
    }
    if (course === 1) for (let i = Math.ceil((near + 1) / 16); i * 16 < ps + 96 && i * 16 < end; i++) for (const x of [-2, 0, 2]) R3.box([x, 3.5 - Math.abs(x) * 0.12, -i * 16], R3.ID, [0.16, 0.2, 0.16], T.lamp, false, true);   // 道をまたぐ提灯
    if (C.len > near + 1 && C.len < ps + 96) {                            // 到着の門
      for (const d of [-1, 1]) R3.box([d * (HW - 0.2), 1.8, -C.len], R3.ID, [0.16, 1.8, 0.16], T.gate);
      R3.box([0, 3.7, -C.len], R3.ID, [HW + 0.3, 0.16, 0.2], T.gate); R3.box([0, 3.1, -C.len], R3.ID, [HW - 0.3, 0.1, 0.12], T.lamp, false, true);
    }
    // たらいと子ども
    const blink = st.inv > 0 && Math.floor(clock * 20) % 2 === 0;
    if (st.freeze <= 0 && !blink && !(st.phase === 'out' && st.why !== 'time')) {
      const an = -st.vx * 0.045, q = { x: 0, y: 0, z: Math.sin(an / 2), w: Math.cos(an / 2) }, px = st.x, py = vy, pz = -ps;
      const up = R3.rot(q, [0, 1, 0]), at = h => [px + up[0] * h, py + up[1] * h, pz];
      R3.tube(at(0.04), at(0.4), 0.4, 0.5, T.tub, T.tubin, 10);
      R3.box(at(0.56), q, [0.2, 0.2, 0.17], T.coat); R3.box(at(0.9), q, [0.16, 0.15, 0.16], T.hood); R3.box(at(1.08), q, [0.09, 0.05, 0.09], T.hood);
      R3.box([px - 0.24 * up[1], py + 0.5, pz - 0.05], q, [0.06, 0.06, 0.14], T.skin); R3.box([px + 0.24 * up[1], py + 0.5, pz - 0.05], q, [0.06, 0.06, 0.14], T.skin);
    }
    R3.end();
    for (const p of parts) { const s = R3.proj(p.x, p.y, p.z); if (!s) continue; const w = s[2] > 0.12 ? 2 : 1; g2.fillStyle = p.c; g2.fillRect(Math.round(s[0]), Math.round(s[1]), w, w); }
    // 雨。速いほど、斜めに流れる
    const slant = mode === 'run' ? Math.min(3, st.v / 9) : 1.2, n = calm ? 16 : drops.length;
    g2.fillStyle = course === 0 ? 'rgba(255,255,255,.5)' : 'rgba(200,220,255,.45)';
    for (let i = 0; i < n; i++) {
      const d = drops[i]; if (!paused) { d.y += d.v; d.x += (d.x - W / 2) * 0.012 * slant; if (d.y > H || d.x < -4 || d.x > W + 4) { d.y = -8; d.x = Math.random() * W; } }
      const dx = (d.x - W / 2) * 0.03 * slant; g2.fillRect(Math.round(d.x), Math.round(d.y), 1, 4); g2.fillRect(Math.round(d.x + dx), Math.round(d.y + 4), 1, 3);
    }
    if (flash > 0 && !calm) { g2.fillStyle = `rgba(255,255,255,${flash * 0.03})`; g2.fillRect(0, 0, W, H); }
    if (mode === 'run' && st.level >= 3 && !calm) { g2.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < st.level * 2; i++) { const x = Math.random() < 0.5 ? Math.random() * 30 : W - Math.random() * 30, y = Math.random() * H; g2.fillRect(Math.round(x), Math.round(y), 1, 10 + st.level * 3); } }
    if (mode !== 'title') {
      $('info').textContent = `残り ${Math.max(0, Math.ceil(C.len - st.s))}m　${st.t.toFixed(1)}秒`;
      $('ammo').textContent = `たらい ${'●'.repeat(st.lives)}${'○'.repeat(Sim.LIVES - st.lives)}　流れ ${st.level}`; $('ammo').className = st.lives === 1 ? 'low' : '';
    } else { $('info').textContent = ''; $('ammo').textContent = ''; }
  }

  let acc = 0, last = performance.now();
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= Sim.DT) { tick(); acc -= Sim.DT; }
    draw(); requestAnimationFrame(frame);
  }
  window.game = { begin, get st() { return st; }, get mode() { return mode; }, get course() { return course; }, set bot(f) { botF = f; } };
  title(); requestAnimationFrame(frame);
}
