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

  let mode = 'title', course = 0, st = Sim.create(0), clock = 0, intro = 0, paused = false, total = 0, retries = 0, shake = 0, lift = 0, edgeT = 0, tipT = 0;
  let parts = [], drops = [], runs = [], waves = [], puddles = [], zoom = 280, camSide = 0, slow = 0, spl = 0, flipT = 0, warned = 0, slosh = 0, sloshV = 0, airTip = false, lastLv = -1;
  const best = load('best') || null, recs = load('rec') || [];
  for (let i = 0; i < 46; i++) drops.push({ x: Math.random() * W, y: Math.random() * H, v: 5 + Math.random() * 4 });
  const keys = {}, ptr = { on: false, id: null, ox: 0, base: 0, tgt: 0, hold: 0 }, held = new Set();

  function show(id) { for (const k of ['title', 'result', 'fail', 'end', 'pause']) $(k).hidden = k !== id; }
  const fmt = t => t.toFixed(1) + '秒', num = n => Math.floor(n).toLocaleString('ja-JP');
  function pop(text) { const e = $('pop'); e.textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  function begin(c, again) {
    course = c; st = Sim.create(c); mode = 'run'; intro = 1.4; parts = []; waves = []; puddles = []; lift = 0; camSide = 0; slow = 0; flipT = 0; warned = 0; lastLv = -1; show(null); paused = false;
    ptr.on = false; ptr.id = null; ptr.tgt = 0; ptr.hold = 0; held.clear(); $('pop').textContent = '';
    const C = CS[c]; $('card').innerHTML = `<i>${c + 1}/${CS.length}</i><b>${C.name}</b>${C.len}m　S の目安 ${num(C.rank[0])}点`;
    $('tip').textContent = again ? '' : c === 0 ? '水の筋の端をすべると、点が2倍になります' : c === 1 ? 'ひさしの下は遅いけれど、曲がりやすくなります' : '最後は、3本の水の筋から着水する輪を選びます'; tipT = 5;
    Sound.play(LOOK[c].song); Sound.level(0); Sound.rain(true);
  }
  function title() { mode = 'title'; course = 0; st = Sim.create(0); total = 0; retries = 0; runs = []; waves = []; show('title'); $('card').textContent = ''; $('tip').textContent = ''; $('pop').textContent = ''; $('best').textContent = best ? `最高記録　${num(best.score)}点　評価 ${best.rank}` : ''; Sound.play('title'); Sound.rain(false); }
  const overall = () => { const p = runs.reduce((a, r) => a + 'CBAS'.indexOf(r.rank), 0) / runs.length; return p >= 2.6 ? 'S' : p >= 1.8 ? 'A' : p >= 1 ? 'B' : 'C'; };
  const seq = rows => rows.map(([a, b, cls], i) => `<dt style="--i:${i}">${a}</dt><dd style="--i:${i}"${cls ? ` class="${cls}"` : ''}>${b}</dd>`).join('');
  function finish() {
    $('tip').textContent = ''; const C = CS[course], sc = Math.floor(st.score), rank = Sim.rank(course, sc); total += sc; runs[course] = { rank, sc };
    const r = recs[course], isNew = !r || r.sc == null || sc > r.sc; if (isNew) { recs[course] = { sc, rank }; store('rec', recs); }
    const rows = [['タイム', fmt(st.t)], ['最高の流れ', `${st.best}`], ['すれすれ', `${st.nears}回`]];
    if (C.end) rows.push(['着水', st.ring ? `${Sim.LANES[st.ring.n].name}　${num(st.ring.pts)}点` : '輪の外']);
    rows.push(['点', `${num(sc)}点${isNew ? '　新記録' : ''}`], ['評価', rank, 'rank']);
    flipT = 0.01;
    if (course < CS.length - 1) { mode = 'result'; show('result'); const d = $('result').querySelector('dl'); d.className = 'seq'; d.innerHTML = seq(rows); }
    else {
      mode = 'end'; show('end'); const rk = overall(); Sound.play('end');
      rows.push(['3コースの合計', `${num(total)}点`], ['全体の評価', rk, 'rank']);
      const d = $('end').querySelector('dl'); d.className = 'seq'; d.innerHTML = seq(rows);
      if (!best || total > best.score) { best && (best.score = total, best.rank = rk); store('best', { score: total, rank: rk }); }
    }
    Sound.rain(0.02);
  }
  function failed() { $('tip').textContent = ''; mode = 'fail'; show('fail'); $('why').textContent = st.why === 'time' ? '時間切れです' : 'たらいが壊れました'; $('left').textContent = `残り ${Math.max(0, Math.ceil(CS[course].len - st.s))}m でした`; Sound.rain(false); }
  const retry = () => { retries++; begin(course, true); };
  function pause(on) { if (mode !== 'run' && !paused) return; paused = on; $('pause').hidden = !on; Sound.hush(on); Sound.rain(!on && mode === 'run'); $('stop').textContent = on ? '再開' : '一時停止'; }

  // ---- 操作 ----
  // キー：左右。マウス：カーソルの位置へ寄る。タッチ：指を置いた所からの動きで、目標の位置を動かす（離しても目標は残る）。
  // 画面の下4分の1は、左右を押し続けても動く。傘：スペースキー、マウスのボタン、跳んでいる間のタッチ。
  let botF = null;
  function input() {
    if (botF) { const i = botF(st); return { dir: i.dir || 0, btn: !!i.btn }; }
    const btn = !!(keys.Space || keys.ArrowUp || keys.KeyW || held.size);
    const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    if (k) return { dir: k, btn };
    if (ptr.hold) return { dir: ptr.hold, btn };
    if (ptr.on) return { dir: Math.max(-1, Math.min(1, (ptr.tgt - st.x) * 2.2 - st.vx * 0.12)), btn };
    return { dir: 0, btn };
  }
  const scr = document.querySelector('main'), span = 2 * HW * 1.15, lim = x => Math.max(-HW, Math.min(HW, x));
  scr.addEventListener('pointerdown', e => {
    Sound.init(); if (e.target.closest('button')) return; e.preventDefault();
    const r = cv.getBoundingClientRect();
    if (e.pointerType === 'mouse') { held.add(e.pointerId); ptr.tgt = ((e.clientX - r.left) / r.width - 0.5) * span; ptr.on = true; return; }
    if (mode === 'run' && st.air) held.add(e.pointerId);
    if (ptr.id === null) {
      ptr.id = e.pointerId; ptr.ox = e.clientX; ptr.base = ptr.on ? ptr.tgt : st.x; ptr.tgt = ptr.base; ptr.on = true;
      ptr.hold = e.clientY > r.top + r.height * 0.75 ? (e.clientX < r.left + r.width / 2 ? -1 : 1) : 0;
    }
  });
  scr.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    if (e.pointerType === 'mouse') { ptr.tgt = ((e.clientX - r.left) / r.width - 0.5) * span; ptr.on = true; return; }
    if (e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.ox; if (Math.abs(dx) > 8) ptr.hold = 0;
    if (!ptr.hold) ptr.tgt = lim(ptr.base + dx / r.width * span * 1.4);          // 指 1px で、目標は 1.4px 分動く
  });
  const lift2 = e => { held.delete(e.pointerId); if (e.pointerId === ptr.id) { ptr.id = null; if (ptr.hold) { ptr.hold = 0; ptr.tgt = st.x; } } };
  addEventListener('pointerup', lift2); addEventListener('pointercancel', lift2);
  scr.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ptr.on = false; held.delete(e.pointerId); } });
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
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; held.clear(); if (mode === 'run') pause(true); });
  $('start').onclick = () => { Sound.init(); total = 0; retries = 0; runs = []; begin(0); };
  $('next').onclick = () => begin(course + 1);
  $('retry').onclick = retry; $('quit').onclick = title; $('home').onclick = title; $('resume').onclick = () => pause(false);
  $('stop').onclick = () => pause(!paused);
  const muteText = () => { $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; };
  $('mute').onclick = () => { Sound.init(); Sound.toggle(); muteText(); }; muteText();

  // ---- 進める ----
  let lastFx = {};
  function fx(name, v, gap = 60) { const now = performance.now(); if (now - (lastFx[name] || 0) < gap) return; lastFx[name] = now; Sound.fx(name, v); }
  function puff(x, y, z, n, col, sp, life = 22, up = 0.7) { for (let k = 0; k < n; k++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * up, vz: Math.random() * sp * 0.6, l: life * (0.6 + Math.random() * 0.6), c: col[k % col.length] }); }
  const WCOL = [['#ffffff', '#c8e8ff', '#8ac0f0'], ['#fff0d0', '#ffc880', '#ff9a60'], ['#ffffff', '#ff9ae0', '#7ae0ff']], STEAM = ['#ffffff', '#e0e8f0', '#c0ccd8'];
  function tick() {
    clock += Sim.DT;
    if (mode === 'title') { st.s = 4 + (clock * 10) % 72; st.x = Math.sin(clock * 0.7) * 1.2; st.vx = Math.cos(clock * 0.7) * 0.8; return; }
    if (paused) return;
    if (tipT > 0 && (tipT -= Sim.DT) <= 0) $('tip').textContent = '';
    if (flipT > 0) flipT += Sim.DT;
    const C = CS[course];
    if (mode === 'run') {
      if (intro > 0) { intro -= Sim.DT; if (intro <= 0) $('card').textContent = ''; return; }
      const lv0 = st.level;
      Sim.step(st, input());
      const z = -st.s;
      for (const e of st.ev) {
        const k = e[0];
        if (k === 'level') { fx('level', e[1], 0); edgeT = 9; }
        else if (k === 'crash') { fx('crash', 0, 0); shake = 12; puff(st.x, 0.5, z, 16, ['#ffffff', '#ff8a70', '#c04a3a'], 6); }
        else if (k === 'fall') { fx('fall', 0, 0); shake = 8; }
        else if (k === 'jump') {
          fx(e[1] === 1 ? 'steam' : 'jump', e[1], 0); puff(st.x, 0.8, z, 10, e[1] === 1 ? STEAM : WCOL[course], 4);
          if (!airTip) { airTip = true; $('tip').textContent = matchMedia('(pointer:coarse)').matches ? '跳んでいる間に画面を押すと、傘がひらきます' : '跳んでいる間にスペースキーを押すと、傘がひらきます'; tipT = 5; }
        }
        else if (k === 'open') fx('open', 0, 0);
        else if (k === 'dobon') fx('dobon', 0, 0);
        else if (k === 'land') {
          fx('land', 0, 0); shake = 5; puff(st.x, 0.1, z, e[1] === 3 ? 40 : 18, WCOL[course], e[1] === 3 ? 9 : 6);
          if (e[1] === 3) { pop('どぼん　流れそのまま'); puddles.push({ s: st.s, x: st.x, l: 60 }); } else if (e[1] === 2) pop('筋のまん中　流れ +1'); else if (e[1] === 0 && lv0 > 0) pop('乾いた所　流れ 0');
        }
        else if (k === 'near') { fx('near', e[1], 0); pop(`しぶき　+${e[2]}`); puff((st.x + e[3]) / 2, 0.3, z, 14, WCOL[course], 5); }
        else if (k === 'lamp') { fx('lamp', 0, 0); pop(`提灯　+${e[1]}`); }
        else if (k === 'scrape') { fx('scrape', 0, 0); shake = Math.max(shake, 3); puff(st.x + Math.sign(st.x) * 0.4, 0.3, z, 4, ['#ffe890', '#ffffff'], 3, 12); }
        else if (k === 'splash') {
          fx('ring', e[1] + 1, 0); slow = 0.4; shake = 6; puff(st.x, Sim.SEA + 0.1, z, 60, WCOL[course], 10, 40, 1.3);
          pop(e[1] >= 0 ? `${Sim.LANES[e[1]].name}　+${num(e[2])}` : '輪の外');
        }
        else if (k === 'clear') { Sound.fx('clear'); for (let i = 0; i < 3; i++) waves.push({ x: st.x, y: st.y + 0.03, s: st.s + 1, t: -i * 0.25 }); }
        else if (k === 'out') Sound.fx('fail');
      }
      if (st.level !== lastLv) { lastLv = st.level; Sound.level(st.level); }
      const onWater = !st.air && st.freeze <= 0 && (st.surf === 1 || st.surf === 2) && st.phase === 'run';
      if (onWater) {                                                    // 水しぶき。流れ 1 で毎秒25個、流れ 5 で毎秒90個
        spl += (25 + Math.max(0, st.level - 1) * 16.25) / 60;
        while (spl >= 1) { spl--; puff(st.x + (Math.random() < 0.5 ? -0.4 : 0.4), 0.1, z + 0.3, 1, st.surf === 2 ? ['#ffffff'] : WCOL[course], 2.5 + st.level * 0.5, 14); }
        fx('splash', 0, 150);
      }
      const gu = Sim.gust(course, st.t);
      if (gu.warn && !warned) { fx('gust', 0, 0); pop(gu.warn > 0 ? '横風　→' : '横風　←'); }
      warned = gu.warn;
      if (gu.warn || gu.a) { const d = gu.warn || Math.sign(gu.a); if (Math.random() < 0.5) parts.push({ x: -d * HW, y: 0.6 + Math.random(), z: z - 4 - Math.random() * 14, vx: d * (5 + Math.random() * 4), vy: 0.6, vz: -st.v * 0.6, l: 26, c: STEAM[parts.length % 3], g: 0 }); }
      for (const r of C.ramps) if (r.kind === 1 && r.s > st.s - 2 && r.s < st.s + 60 && Math.random() < 0.5) parts.push({ x: r.x + (Math.random() - 0.5) * r.hw, y: 0.1, z: -r.s + 0.6, vx: 0, vy: 3 + Math.random() * 2, vz: 0, l: 22, c: STEAM[parts.length % 3], g: 0 });
      const ramp = C.ramps.find(r => r.kind !== 1 && st.s > r.s - 3 && st.s <= r.s && Math.abs(st.x - r.x) < r.hw);
      lift = ramp && !st.air ? (st.s - ramp.s + 3) / 3 * (ramp.vy >= 6 ? 0.7 : 0.4) : st.air ? Math.max(0, lift - 0.5 * Sim.DT) : 0;
      if (st.phase === 'clear') { st.v *= C.end ? 0.9 : 0.95; st.s += st.v * Sim.DT; }      // 門をくぐって止まる
      if (st.phase !== 'run' && st.endT > (C.end ? 1.6 : 1.1)) { if (st.phase === 'clear') finish(); else failed(); }
    }
    if (flipT > 0.6 && flipT < 1.8) puff(st.x + (Math.random() - 0.5) * 0.6, st.y + 1.5, -st.s + 0.3, 2, WCOL[course], 1.5, 30, 0.1);   // たらいの水を切る
    sloshV += (-st.vx * 0.02 - slosh) * 40 * Sim.DT; sloshV *= 0.94; slosh = Math.max(-0.105, Math.min(0.105, slosh + sloshV * Sim.DT));   // たらいの中の水。最大6度
    for (const p of parts) { p.x += p.vx * Sim.DT; p.y += p.vy * Sim.DT; p.z += p.vz * Sim.DT; p.vy -= (p.g == null ? 9 : p.g) * Sim.DT; p.l--; } parts = parts.filter(p => p.l > 0 && p.y > Sim.SEA - 0.2);
    for (const w of waves) w.t += Sim.DT; waves = waves.filter(w => w.t < 2.2);
    for (const p of puddles) p.l--; puddles = puddles.filter(p => p.l > 0);
    if (shake > 0) shake--; if (edgeT > 0) edgeT--;
  }

  // ---- 描画 ----
  const UP = [0, 1, 0], zq = a => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }), xq = a => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });
  const YEL = [255, 214, 60], SKIN = [250, 220, 190];
  // たらいと子ども。後ろから見る。曲がると体が反対へ傾き、腕が開く。
  function hero(px, py, pz, vx, o) {
    const tq = zq(-vx * 0.02), an = Math.max(-0.314, Math.min(0.314, vx * 0.045)), kq = zq(an), tu = R3.rot(tq, [0, 1, 0]), tr = R3.rot(tq, [1, 0, 0]);
    const T0 = (h, r = 0, f = 0) => [px + tu[0] * h + tr[0] * r, py + tu[1] * h + tr[1] * r, pz + f];
    const K = (x, y, z = 0) => { const v = R3.rot(kq, [x, y - 0.3, z]); return [px + v[0], py + 0.3 + v[1], pz + v[2]]; };
    if (o.wake) for (const d of [-1, 1]) R3.quad([[px + d * 0.3 - 0.04, 0.05, pz + 0.5], [px + d * 0.3 + 0.04, 0.05, pz + 0.5], [px + d * 0.5 + 0.05, 0.05, pz + 4.6], [px + d * 0.5 - 0.05, 0.05, pz + 4.6]], UP, T.white, 1, 1, false, true);
    R3.tube(T0(0.04), T0(0.44), 0.42, 0.55, T.tub, T.plank, 16);
    const wq = zq(slosh), wu = R3.rot(wq, [0, 1, 0]), wc = T0(0.455);
    R3.tube(wc, [wc[0] + wu[0] * 0.02, wc[1] + wu[1] * 0.02, wc[2]], 0.36, 0.36, T.tubin, T.tubin, 12);                 // 中で揺れる水
    for (let i = 0; i < Sim.LIVES - o.lives; i++) R3.box(T0(0.24, i ? 0.2 : -0.16, 0.47), zq(i ? 0.35 : -0.4), [0.014, 0.15, 0.01], T.crack);   // 傷むたびに、ひびが1本
    for (const d of [-1, 1]) R3.box(K(d * 0.11, 0.56, 0.24), kq, [0.075, 0.1, 0.03], T.boot);                           // 長靴の裏
    R3.box(K(0, 0.78), kq, [0.21, 0.24, 0.15], T.coat);
    R3.ball(...K(0, 1.2), 0.23, YEL); R3.ball(...K(0, 1.42), 0.08, YEL);                                                // 雨合羽のフード
    const open = Math.min(1, Math.abs(vx) / 6);
    for (const d of [-1, 1]) {
      const out = d * Math.sign(an || 1) < 0 ? open : 0, hand = o.umb && d > 0 ? K(0.3, 1.0) : T0(0.47 + out * 0.3, d * (0.52 + out * 0.2));
      R3.tube(K(d * 0.2, 0.92), hand, 0.06, 0.05, T.coat, null, 6); R3.ball(hand[0], hand[1], hand[2], 0.075, SKIN);
    }
    if (o.umb) { R3.tube(K(0.3, 0.95), K(0.3, 1.95), 0.02, 0.02, T.crack, null, 5); R3.tube(K(0.3, 1.66), K(0.3, 1.96), 0.85, 0.05, T.umb, null, 14); }
  }
  // 着いたあと。たらいをひっくり返して、水を切る。
  function flip(px, py, pz) {
    const k = Math.min(1, flipT / 0.6), tip = Math.sin(Math.min(1, Math.max(0, (flipT - 0.6) / 0.5)) * Math.PI) * 0.5;
    if (py < -0.5) R3.box([px, py - 0.06, pz], R3.ID, [0.8, 0.06, 0.6], T.plank);
    for (const d of [-1, 1]) R3.box([px + d * 0.11, py + 0.12, pz], R3.ID, [0.08, 0.12, 0.1], T.boot);
    R3.box([px, py + 0.5, pz], R3.ID, [0.21, 0.27, 0.15], T.coat);
    R3.ball(px, py + 0.98, pz, 0.23, YEL); R3.ball(px, py + 1.2, pz, 0.08, YEL);
    const h = py + 0.5 + k * 0.95, q = xq(tip), u = R3.rot(q, [0, 1, 0]), a = [px, h, pz + 0.05], b = [px + u[0] * 0.4, h + u[1] * 0.4, pz + 0.05 + u[2] * 0.4];
    for (const d of [-1, 1]) { R3.tube([px + d * 0.2, py + 0.7, pz], [px + d * 0.42, h + 0.05, pz + 0.05], 0.06, 0.05, T.coat, null, 6); R3.ball(px + d * 0.42, h + 0.05, pz + 0.05, 0.075, SKIN); }
    if (k < 1) R3.tube(a, b, 0.42, 0.55, T.tub, T.tubin, 16); else R3.tube(a, b, 0.55, 0.42, T.tub, T.tub, 16);          // 持ち上げてから、ひっくり返す
  }
  function draw() {
    const L = LOOK[course], C = CS[course], ps = st.s, done = mode === 'result' || mode === 'end', float = mode === 'run' && st.level >= 5 && !st.air && st.phase === 'run' ? 0.1 + Math.sin(clock * 9) * 0.02 : 0;
    const vy = st.y + lift + float, k = mode === 'run' ? Math.max(0, intro) : 0;
    const sh = calm ? 0 : shake, jx = sh ? (Math.random() - 0.5) * sh * 0.02 : 0, jy = sh ? (Math.random() - 0.5) * sh * 0.02 : 0;
    const lvZ = mode === 'run' && !calm ? 280 - Math.max(0, st.level - 1) / 4 * 57 : 280; zoom += (lvZ - zoom) * 0.06; R3.zoom(zoom);   // 流れ 1 で画角62度、流れ 5 で74度
    camSide += ((st.fin && !done ? (st.x > 0.5 ? -3.2 : 3.2) : 0) - camSide) * (done ? 0.12 : 0.05);                                                              // 最後の跳びは、少し横から見る
    const back = 5.4 + k * 3 + (done ? 2.4 : 0) + (st.fin ? Math.min(2.5, Math.max(0, -st.y) * 1.2) : 0), camS = ps - back;
    R3.look(st.x * 0.72 + jx + camSide, 2.7 + vy * 0.45 + k * 1.6 + jy, -camS, st.x * 0.86, 0.7 + vy * (st.fin ? 0.9 : 0.35) - (done ? (C.end ? 6.4 : 4.6) : 0), -(ps + (st.fin ? 5 : 9)));
    R3.begin(BG[course]);
    const near = camS + 0.8, end = C.end || C.segs.length * Sim.SEG;
    const flat = (a, b, x0, x1, y, tex, ur, far, glow) => R3.quad([[x0, y, -b], [x1, y, -b], [x1, y, -a], [x0, y, -a]], UP, tex, ur, 2, far, glow);
    const strip = (a, b, xa, xb, w, y, tex) => R3.quad([[xb - w, y, -b], [xb + w, y, -b], [xa + w, y, -a], [xa - w, y, -a]], UP, tex, 1, 2, false, true);
    for (let a0 = Math.floor(near / 4) * 4; a0 < ps + 96 && a0 < end; a0 += 4) {
      // 道。屋根の切れ目は塗らない
      let parts2 = [[Math.max(a0, near), Math.min(a0 + 4, end)]];
      for (const g of C.gaps) parts2 = parts2.flatMap(([a, b]) => g.s1 <= a || g.s0 >= b ? [[a, b]] : [[a, Math.min(b, g.s0)], [Math.max(a, g.s1), b]].filter(([p, q]) => q - p > 0.01));
      for (const [a, b] of parts2) {
        if (b <= a) continue;
        flat(a, b, -HW, HW, 0, L.road, 4, true);
        for (const w of C.awn) { const p = Math.max(a, w.s0), q = Math.min(b, w.s1); if (q > p) flat(p, q, w.x0, w.x1, 0.02, T.dry, 2, false); }
        const xa = Sim.streakX(course, a), xb = Sim.streakX(course, b), sw = C.sw;
        strip(a, b, xa, xb, sw, 0.04, T.foam); strip(a, b, xa, xb, sw * Sim.EDGE, 0.05, L.water);                        // 水の筋。白い端が「際」
        for (const e of C.extra) if (b > e.s0 && a < e.s1) { const ea = Sim.extraX(e, a), eb = Sim.extraX(e, b); strip(a, b, ea, eb, e.sw, 0.04, T.foam); strip(a, b, ea, eb, e.sw * Sim.EDGE, 0.05, L.water); }
        R3.quad([[-HW, 0.5, -a], [-HW, 0.5, -b], [-HW, 0, -b], [-HW, 0, -a]], [1, 0, 0], T.wall, 2, 1);
        R3.quad([[HW, 0.5, -b], [HW, 0.5, -a], [HW, 0, -a], [HW, 0, -b]], [-1, 0, 0], T.wall, 2, 1);
        for (const r of C.rough) { const p = Math.max(a, r.s0), q = Math.min(b, r.s1); if (q > p) flat(p, q, r.x0, r.x1, 0.03, T.grate, Math.max(1, Math.round((r.x1 - r.x0) / 1.2)), false); }
        for (const w of C.awn) { const p = Math.max(a, w.s0), q = Math.min(b, w.s1); if (q > p) flat(p, q, w.x0, w.x1, 3.3, T.awn, 3, false); }   // ひさし
      }
    }
    for (const p of puddles) if (p.s - 2 > near) flat(p.s - 2, p.s + 2, p.x - 2, p.x + 2, 0.045, L.water, 2, false, true);        // どぼんの水たまり
    for (const g of C.gaps) if (g.s1 > near && g.s0 < ps + 96) {         // 切れ目の下と、向こう岸の壁
      const a = Math.max(g.s0 - 1, near);
      flat(a, g.s1 + 1, -14, 14, -7, T.deep, 8, true);
      R3.quad([[-HW, 0, -g.s1], [HW, 0, -g.s1], [HW, -7, -g.s1], [-HW, -7, -g.s1]], [0, 0, 1], L.bld, 3, 3);
    }
    if (C.end && C.end < ps + 96) for (let a = Math.max(C.end, Math.floor(near / 4) * 4); a < ps + 110; a += 4) for (let x = -32; x < 32; x += 8) flat(Math.max(a, near), a + 4, x, x + 8, Sim.SEA, T.sea, 2, true);   // 埠頭の先の海
    for (const w of C.awn) if (w.s1 > near + 1 && w.s0 < ps + 96) { const x = w.d * HW; for (const s of [w.s0 + 0.2, w.s1 - 0.2]) if (s > near + 0.5) R3.box([x, 1.65, -s], R3.ID, [0.08, 1.65, 0.08], T.plank); }
    for (const l of C.lamps) if (l.s > near + 0.5 && l.s < ps + 96) { R3.box([l.x, 2.4, -l.s], R3.ID, [0.22, 0.3, 0.22], T.lamp, false, true); flat(l.s - 1.2, l.s + 1.2, l.x - 0.7, l.x + 0.7, 0.03, T.rlamp, 1, false, true); }
    for (const r of C.ramps) if (r.s - 3 > near && r.s < ps + 96) {
      if (r.kind === 1) { flat(r.s - 1.4, r.s + 0.3, r.x - r.hw, r.x + r.hw, 0.035, T.vent, 2, false); continue; }       // 蒸気の吹き出し口
      const h = r.vy >= 6 ? 0.7 : 0.4;                                    // 跳び板。青緑に白い矢印
      R3.quad([[r.x - r.hw, h, -r.s], [r.x + r.hw, h, -r.s], [r.x + r.hw, 0.02, -(r.s - 3)], [r.x - r.hw, 0.02, -(r.s - 3)]], [0, 0.97, 0.23], T.chev, 2, 2, false, true);
      for (const d of [-1, 1]) { const x = r.x + d * r.hw; R3.quad([[x, h, -r.s], [x, 0.02, -(r.s - 3)], [x, 0, -r.s], [x, 0, -r.s]], [d, 0, 0], T.white); }
      if (r.s - 9 > near) flat(r.s - 9, r.s - 3.2, r.x - r.hw * 0.6, r.x + r.hw * 0.6, 0.055, T.arrow, 1, false, true);
    }
    for (const o of C.obs) if (o.s > near + 0.7 && o.s < ps + 96) R3.box([o.x, o.h / 2, -o.s], R3.ID, [o.hw, o.h / 2, o.hd], o.kind === 0 ? T.ac : o.kind === 1 ? T.crate : T.drum);
    // 両わきの建物と明かり
    for (let i = Math.floor(near / 12); i * 12 < ps + 96 && i * 12 < end; i++) for (const d of [-1, 1]) {
      const a = Math.max(i * 12 + 0.3, near), b = i * 12 + 11.7; if (b - a < 1) continue;
      const gap = C.gaps.find(g => g.s0 < b && g.s1 > a); if (gap && course !== 1) continue;
      const pier = course === 2 && i * 12 > C.len - 130, h = course === 0 ? -1.5 + hash(i * 7 + d) * 2.4 : 3 + hash(i * 7 + d) * (course === 2 ? 7 : 3.5);
      if (pier) { flat(a - 0.3, b + 0.3, d < 0 ? -40 : HW + 0.1, d < 0 ? -HW - 0.1 : 40, Sim.SEA, T.sea, 10, true); continue; }
      const w = 2.6, x = d * (HW + 0.3 + w + (course === 0 ? 1.2 : 0));
      R3.box([x, (h - 8) / 2, -(a + b) / 2], R3.ID, [w, (h + 8) / 2, (b - a) / 2], L.bld, true);
      if (course === 0 && b - a > 6 && h > -0.4) R3.box([d * (HW + 0.9), 0.5, -(i * 12 + 6)], R3.ID, [0.5, 0.5, 0.7], T.vent);       // 室外機
      if (course > 0 && b - a > 6 && hash(i * 3 + d * 5) < 0.7) {
        const pink = hash(i + d) < 0.5, s = i * 12 + 6, sx = d * (HW + 0.22);
        R3.box([sx, 2.3, -s], R3.ID, [0.08, course === 1 ? 0.35 : 0.6, course === 1 ? 0.3 : 1.1], course === 1 ? T.lamp : pink ? T.pink : T.cyan, false, true);
        flat(s - 1.6, s + 1.6, d < 0 ? -HW + 0.05 : HW - 1.5, d < 0 ? -HW + 1.5 : HW - 0.05, 0.02, course === 1 ? T.rlamp : pink ? T.rpink : T.rcyan, 1, false, true);   // ぬれた道に映る明かり
      }
    }
    if (course === 1) for (let i = Math.ceil((near + 1) / 16); i * 16 < ps + 96 && i * 16 < end; i++) for (const x of [-2, 0, 2]) R3.box([x, 3.9 - Math.abs(x) * 0.12, -i * 16], R3.ID, [0.16, 0.2, 0.16], T.lamp, false, true);   // 道をまたぐ提灯
    if (!C.end && C.len > near + 1 && C.len < ps + 96) {                  // 到着の門
      for (const d of [-1, 1]) R3.box([d * (HW - 0.2), 1.8, -C.len], R3.ID, [0.16, 1.8, 0.16], T.gate);
      R3.box([0, 3.7, -C.len], R3.ID, [HW + 0.3, 0.16, 0.2], T.gate); R3.box([0, 3.1, -C.len], R3.ID, [HW - 0.3, 0.1, 0.12], T.lamp, false, true);
    }
    const blink = st.inv > 0 && Math.floor(clock * 20) % 2 === 0;
    if (done && flipT > 0) flip(st.x, st.y, -ps);
    else if (st.freeze <= 0 && !blink && !(st.phase === 'out' && st.why !== 'time')) hero(st.x, vy, -ps, st.vx, { lives: st.lives, umb: st.umb, wake: float > 0 });
    R3.end();
    // 着水の輪と、広がる波
    const circle = (x, y, s, r, col, lw) => { g2.strokeStyle = col; g2.lineWidth = lw; g2.beginPath(); let ok = true; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, q = R3.proj(x + Math.cos(a) * r, y, -(s + Math.sin(a) * r)); if (!q) { ok = false; break; } i ? g2.lineTo(q[0], q[1]) : g2.moveTo(q[0], q[1]); } if (ok) g2.stroke(); };
    if (C.end && C.end < ps + 96) C.rings.forEach((r, n) => { const c = ['#ffffff', '#ffe08a', '#ff9ae0'][n]; circle(r.x, Sim.SEA + 0.03, r.s, r.r, c, 1.4); circle(r.x, Sim.SEA + 0.03, r.s, r.r * 0.45, c, 0.8); });
    for (const w of waves) if (w.t > 0) circle(w.x, w.y, w.s, 0.6 + w.t * 3.2, `rgba(255,255,255,${Math.max(0, 1 - w.t / 2.2)})`, 1.6);
    for (const p of parts) { const s = R3.proj(p.x, p.y, p.z); if (!s) continue; const w = s[2] > 0.12 ? 1.6 : 0.9; g2.fillStyle = p.c; g2.fillRect(s[0], s[1], w, w); }
    // 雨。速いほど、斜めに流れる。着いたあとは弱まる
    const slant = mode === 'run' ? Math.min(3, st.v / 9) : 1.2, n = Math.round((calm ? 16 : drops.length) * (done ? Math.max(0.3, 1 - flipT * 0.4) : 1));
    g2.fillStyle = course === 0 ? 'rgba(255,255,255,.5)' : 'rgba(200,220,255,.45)';
    for (let i = 0; i < n; i++) {
      const d = drops[i]; if (!paused) { d.y += d.v; d.x += (d.x - W / 2) * 0.012 * slant; if (d.y > H || d.x < -4 || d.x > W + 4) { d.y = -8; d.x = Math.random() * W; } }
      const dx = (d.x - W / 2) * 0.03 * slant; g2.fillRect(d.x, d.y, 0.6, 4); g2.fillRect(d.x + dx, d.y + 4, 0.6, 3);
    }
    const wind = mode === 'run' ? Math.sign(Sim.gust(course, st.t).a) || Math.sign(C.segs[Math.max(0, Math.min(C.segs.length - 1, Math.floor(ps / Sim.SEG)))].wind) : 0;
    if (wind && !calm) { g2.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 7; i++) { const y = 60 + hash(i * 9 + Math.floor(clock * 3)) * 220, x = ((clock * 260 * wind + i * 53) % (W + 60) + W + 60) % (W + 60) - 30; g2.fillRect(x, y, 22, 0.8); } }   // 横風
    if (edgeT > 0 && !calm) { g2.fillStyle = `rgba(255,255,255,${edgeT / 9})`; g2.fillRect(0, 0, 3, H); g2.fillRect(W - 3, 0, 3, H); }             // 流れが上がった瞬間、画面の端に白い線
    if (mode === 'run' && st.level >= 3 && !calm) { g2.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < st.level * 2; i++) { const x = Math.random() < 0.5 ? Math.random() * 30 : W - Math.random() * 30, y = Math.random() * H; g2.fillRect(x, y, 0.7, 10 + st.level * 3); } }
    if (mode !== 'title') {
      $('info').textContent = `残り ${Math.max(0, Math.ceil(C.len - st.s))}m　${num(st.score)}点`;
      $('ammo').textContent = `たらい ${'●'.repeat(st.lives)}${'○'.repeat(Sim.LIVES - st.lives)}　流れ ${st.level}`; $('ammo').className = st.lives === 1 ? 'low' : '';
    } else { $('info').textContent = ''; $('ammo').textContent = ''; }
  }

  let acc = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (slow > 0) slow -= dt;
    acc += dt * (slow > 0 ? 0.6 : 1);                                   // 着水の瞬間だけ、時間が遅くなる
    while (acc >= Sim.DT) { tick(); acc -= Sim.DT; }
    draw(); requestAnimationFrame(frame);
  }
  window.game = { begin, get st() { return st; }, get mode() { return mode; }, get course() { return course; }, set bot(f) { botF = f; }, ptr };
  title(); requestAnimationFrame(frame);
}
