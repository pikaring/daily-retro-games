// 宵闇便：描画、音、入力。
{
  const $ = id => document.getElementById(id), W = 256, H = 224, T = Sim.T, A = Sim.A;
  const g = $('c').getContext('2d'); g.imageSmoothingEnabled = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const LOOK = [
    { en: 'EAST WHARF', sky: ['#070b24', '#12305c', '#2a6a86'], far: '#0c1838', mid: '#12254c', win: ['#3ef0e0', '#ffe08a'], wall: '#17274a', wall2: '#1f3560', edge: '#3ef0e0', neon: '#ff5fb0', haz: '#1c8fc4' },
    { en: 'MATSUSHIRO OLD TOWN', sky: ['#160a2a', '#47184a', '#a23c4c'], far: '#1e0e36', mid: '#2c1440', win: ['#ffb45a', '#ff6a5a'], wall: '#352038', wall2: '#472a46', edge: '#ffb45a', neon: '#ff5a4a', haz: '#b04a8a' },
    { en: 'AKAGAMI BRIDGE', sky: ['#050716', '#221650', '#5a2c8c'], far: '#110b2e', mid: '#1b1444', win: ['#c08aff', '#6ad0ff'], wall: '#211a44', wall2: '#2d2458', edge: '#c08aff', neon: '#46e2ee', haz: '#1c8fc4' },
    { en: 'AKAGAMI', sky: ['#10040c', '#4a0a28', '#b2223c'], far: '#28081a', mid: '#3a0c22', win: ['#ffd24a', '#ff4a6a'], wall: '#32101e', wall2: '#46182a', edge: '#ff3a6a', neon: '#ffd24a', haz: '#ff4a6a' }
  ];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  // ---- 背景と地形は、地区ごとに一度だけ描いておく ----
  const ART = A.map((a, i) => {
    const L = LOOK[i];
    const [sky, sg] = cnv(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = y / H * 2, k = Math.min(1, Math.floor(v)), f = v - k; sg.fillStyle = L.sky[f * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? k + 1 : k]; sg.fillRect(x, y, 1, 1); }
    for (let n = 0; n < 40; n++) { sg.fillStyle = '#ffffff'; sg.globalAlpha = 0.25 + rnd(n + i) * 0.5; sg.fillRect(Math.floor(rnd(n * 3 + i) * W), Math.floor(rnd(n * 7 + i) * 90), 1, 1); } sg.globalAlpha = 1;
    const city = (h, col, lo, hi, seed, lit) => {
      const [c, q] = cnv(512, h); let x = 0, n = seed;
      while (x < 512) {
        const w = 12 + Math.floor(rnd(n++) * 22), t = lo + Math.floor(rnd(n++) * (hi - lo)), y = h - t; q.fillStyle = col; q.fillRect(x, y, w, t);
        if (i === 1 && rnd(n) > 0.4) { q.fillRect(x - 3, y, w + 6, 2); q.fillRect(x - 2, y + 14, w + 4, 2); }                 // 瓦屋根のひさし
        if (rnd(n++) > 0.6) q.fillRect(x + (w >> 1), y - 8, 1, 8);
        for (let wy = y + 4; wy < h - 2; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (rnd(n++) < lit) { q.fillStyle = L.win[rnd(n) > 0.7 ? 1 : 0]; q.globalAlpha = 0.35 + rnd(n + 1) * 0.5; q.fillRect(wx, wy, 2, 2); q.globalAlpha = 1; q.fillStyle = col; }
        if (lit > 0.3 && rnd(n++) > 0.55) { q.fillStyle = L.neon; q.fillRect(x + 2, y + 8, 2, Math.min(24, t - 12)); q.fillStyle = col; }
        x += w + (rnd(n++) > 0.7 ? 3 : 0);
      }
      return [c, q];
    };
    const [far, fq] = city(260, L.far, 40, 120, i * 100 + 1, 0.22);
    if (i === 0) for (const cx of [90, 330]) { fq.fillStyle = L.far; fq.fillRect(cx, 90, 4, 170); fq.fillRect(cx - 50, 96, 110, 3); for (let k = 0; k < 50; k++) fq.fillRect(cx - k, 90 + Math.floor(k * 0.12), 1, 1); fq.fillRect(cx + 56, 99, 1, 40); fq.fillStyle = '#ff5a5a'; fq.fillRect(cx + 1, 88, 2, 2); }   // クレーン
    if (i === 2) for (const cx of [128, 384]) { fq.fillStyle = L.far; fq.fillRect(cx - 4, 60, 3, 200); fq.fillRect(cx + 4, 60, 3, 200); fq.fillRect(cx - 4, 80, 11, 3); fq.fillRect(cx - 4, 120, 11, 3); for (let k = -128; k < 128; k++) fq.fillRect(cx + k, 62 + Math.floor(k * k / 128), 1, 1); fq.fillStyle = '#ff5a5a'; fq.fillRect(cx, 57, 2, 2); }   // 吊り橋の塔
    if (i === 3) { fq.fillStyle = L.far; for (let k = 0; k < 200; k++) fq.fillRect(250 - (k >> 4), 60 + k, 14 + (k >> 3), 1); fq.fillRect(256, 30, 2, 30); fq.fillStyle = L.win[0]; for (let k = 70; k < 250; k += 9) fq.fillRect(252, k, 10, 1); }   // 赤神の塔
    const [mid] = city(440, L.mid, 70, 190, i * 100 + 50, 0.42);
    const [map, mg] = cnv(a.w * T, a.h * T);
    const sol = (c, r) => c < 0 || r < 0 || c >= a.w || r >= a.h || a.g[r * a.w + c] === 1;
    for (let r = 0; r < a.h; r++) for (let c = 0; c < a.w; c++) {
      if (!sol(c, r)) continue;
      const x = c * T, y = r * T, h = rnd(c * 31 + r * 17 + i * 7), inner = sol(c - 1, r) && sol(c + 1, r) && sol(c, r - 1) && sol(c, r + 1);
      mg.fillStyle = L.wall; mg.fillRect(x, y, T, T);
      if (h > 0.45) { mg.fillStyle = L.wall2; mg.fillRect(x + 1, y + 1, 14, 14); }
      if (i === 2) { if (inner) { mg.fillStyle = L.wall2; for (let k = 0; k < T; k++) { mg.fillRect(x + k, y + ((c + r) & 1 ? k : 15 - k), 1, 2); } mg.fillRect(x, y, T, 1); } }
      else if (inner && h > 0.74) { mg.fillStyle = L.win[h > 0.9 ? 1 : 0]; mg.globalAlpha = 0.75; mg.fillRect(x + 3, y + 5, 3, 4); mg.fillRect(x + 10, y + 5, 3, 4); mg.globalAlpha = 1; }
      else if (inner && h < 0.2) { mg.fillStyle = '#05050c'; mg.fillRect(x + 3, y + 5, 3, 4); mg.fillRect(x + 10, y + 5, 3, 4); }
      if (!sol(c, r + 1)) { mg.fillStyle = '#04040a'; mg.fillRect(x, y + 14, T, 2); }
      mg.fillStyle = L.edge; mg.globalAlpha = 0.45;
      if (!sol(c - 1, r)) mg.fillRect(x, y, 1, T); if (!sol(c + 1, r)) mg.fillRect(x + 15, y, 1, T);
      mg.globalAlpha = 1;
      if (!sol(c, r - 1)) {
        mg.fillStyle = L.edge; mg.fillRect(x, y, T, 2); mg.fillStyle = '#04040a'; mg.fillRect(x, y + 2, T, 1);
        const k = rnd(c * 13 + r * 5 + i);                           // 屋上の小物
        if (r > 1 && !sol(c, r - 2) && a.g[(r - 1) * a.w + c] === 0) {
          if (k > 0.9) { mg.fillStyle = L.wall2; mg.fillRect(x + 7, y - 9, 1, 9); mg.fillStyle = '#ff5a5a'; mg.fillRect(x + 6, y - 10, 3, 2); }
          else if (k > 0.8) { mg.fillStyle = L.wall2; mg.fillRect(x + 3, y - 5, 9, 5); mg.fillStyle = L.wall; mg.fillRect(x + 5, y - 3, 5, 1); }
          else if (k < 0.07) { mg.fillStyle = L.neon; mg.fillRect(x + 6, y - 7, 4, 5); mg.fillStyle = '#fff2c0'; mg.fillRect(x + 7, y - 6, 2, 3); }
        }
      }
    }
    return { sky, far, mid, map };
  });

  // ---- 状態 ----
  let bot = null, s = Sim.create(), mode = 'title', clock = 0, cam = { x: 0, y: 0 }, parts = [], ghosts = [], shake = 0, cardT = 0, toastT = 0, song = '', jamT = 0;
  const keys = {}, pad = {}, mouse = {}, tap = {};
  const load = k => { try { return JSON.parse(localStorage.getItem('yoiyami-bin.' + k)); } catch (e) { return null; } };
  const store = (k, v) => { try { localStorage.setItem('yoiyami-bin.' + k, JSON.stringify(v)); } catch (e) {} };
  let saved = load('save'), best = load('best');
  const mmss = t => `${Math.floor(t / 3600)}分${String(Math.floor(t / 60) % 60).padStart(2, '0')}秒`;
  function show(id) { for (const k of ['title', 'over', 'clear', 'pause']) $(k).hidden = k !== id; document.body.classList.toggle('playing', id === ''); }
  function card(b, i, cls = '') { $('card').className = cls; $('card').innerHTML = ''; const x = document.createElement('b'); x.textContent = b; const y = document.createElement(cls ? 'span' : 'i'); y.textContent = i; $('card').append(x, y); cardT = cls ? 4.2 : 2.6; }
  function toast(t) { $('toast').textContent = t; toastT = 2.6; }
  function music() { const n = mode === 'title' ? 'title' : s.arena ? 'boss' : 'area' + s.area; if (n !== song) { song = n; Sound.play(n); } }
  function begin(from) {
    s = Sim.create();
    if (from) { Object.assign(s, { area: from.area, got: from.got, data: from.data, t: from.t, hits: from.hits, deaths: from.deaths, bossDead: from.bossDead, st: { ...from.st }, ab: { ...from.ab } }); Object.assign(s.p, { x: from.st.x, y: from.st.y, sx: from.st.x, sy: from.st.y, max: from.max, hp: from.max }); Sim.load(s); }
    mode = 'play'; parts = []; ghosts = []; show(''); Sound.init(); music(); snap(); card(A[s.area].name, LOOK[s.area].en); document.activeElement?.blur();
  }
  function keep() { saved = { area: s.area, got: s.got, data: s.data, t: s.t, hits: s.hits, deaths: s.deaths, bossDead: s.bossDead, st: s.st, ab: s.ab, max: s.p.max }; store('save', saved); }
  function title() {
    mode = 'title'; s = Sim.create(); snap(); show('title'); $('cont').hidden = !saved; music();
    $('best').textContent = best ? `これまでの最高：評価 ${best.rank}　情報 ${best.data}%　${mmss(best.t)}` : '';
  }
  const ITEMS = { dash: ['ブースター', 'ダッシュが使えます。低いすき間をくぐり、敵と弾をすり抜けます'], kick: ['クライムグローブ', '空中で壁に触れてジャンプすると、壁を蹴って登れます'], air: ['エアジャンプ', '空中でもう一度ジャンプできます'], tank: ['体力タンク', '体力の上限が1つ増えました'] };
  function burst(x, y, n, c, sp = 2) { for (let i = 0; i < n; i++) { const a = rnd(clock * 60 + i * 7.3) * 6.28, v = (0.3 + rnd(i * 3.1 + clock)) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, l: 14 + (i % 10), c }); } }
  function events() {
    const p = s.p, px = p.x + 5, py = p.y + 10;
    for (const e of s.ev) {
      const [k, a, b] = e.split(':');
      if (k === 'item') { Sound.fx('item'); card(...ITEMS[a], 'item'); burst(px, py, 20, '#ffe04a'); }
      else if (k === 'kill') { Sound.fx('kill'); burst(+a, +b, 16, '#ffb45a'); burst(+a, +b, 8, '#ffffff', 1); }
      else if (k === 'bossdie') { Sound.fx('kill', true); for (let i = 0; i < 5; i++) burst(+a + i * 6 - 12, +b + (i % 2) * 8 - 4, 22, i % 2 ? '#ffb45a' : '#ffffff', 3.4); shake = 30; toast('出口が開きました'); }
      else if (k === 'save') { Sound.fx('save'); keep(); toast('公衆端末に記録しました'); }
      else if (k === 'area') { Sound.fx('door'); snap(); card(A[s.area].name, LOOK[s.area].en); }
      else if (k === 'back') { snap(); toast('公衆端末からやり直します　情報 −10%'); }
      else if (k === 'boss') { Sound.fx('alarm'); card('回収機', 'RETRIEVER'); }
      else if (k === 'steal') { Sound.fx('steal'); toast('情報を抜き取られました　−4%'); }
      else if (k === 'hurt') { Sound.fx('hurt'); shake = 10; burst(px, py, 8, '#ff5a5a', 1.5); }
      else if (k === 'die') burst(px, py, 30, '#e8f4ff', 3);
      else if (k === 'done') { Sound.fx('done'); finish(); }
      else if (k === 'baim') Sound.fx('alarm');
      else if (Sound && ['shot', 'hit', 'jump', 'air', 'kick', 'dash', 'fire', 'thud'].includes(k)) { Sound.fx(k); if (k === 'thud') shake = 14; if (k === 'kick' || k === 'air') burst(px, p.y + 20, 5, '#c8d8ff', 1); }
    }
    if (s.jam && (jamT -= 1) <= 0) { Sound.fx('jam'); jamT = 12; }
    if (p.dashT > 0 && s.t % 2 === 0) ghosts.push({ x: p.x, y: p.y, f: p.face, l: 10 });
  }
  function finish() {
    mode = 'clear'; const rank = Sim.rank(s), data = Math.floor(s.data), order = 'CBAS';
    if (!best || order.indexOf(rank) > order.indexOf(best.rank) || rank === best.rank && (data > best.data || data === best.data && s.t < best.t)) { best = { rank, data, t: s.t }; store('best', best); }
    saved = null; try { localStorage.removeItem('yoiyami-bin.save'); } catch (e) {}
    $('clear').querySelector('dl').innerHTML = `<dt>評価</dt><dd>${rank}</dd><dt>届いた情報</dt><dd>${data}%</dd><dt>かかった時間</dt><dd>${mmss(s.t)}</dd><dt>やり直した回数</dt><dd>${s.deaths}回</dd>`;
    show('clear');
  }
  function input() {
    const on = k => keys[k] || tap[k];                             // 1フレームより短く押したキーも拾う
    const v = { l: on('arrowleft') || on('a') || pad.l, r: on('arrowright') || on('d') || pad.r, u: on('arrowup') || on('w'), jump: on('z') || on(' ') || pad.jump || tap.jump, dash: on('c') || on('shift') || on('k') || pad.dash || mouse.dash || tap.dash, shoot: on('x') || on('j') || pad.shoot || mouse.shoot || tap.shoot };
    for (const k in tap) tap[k] = false; return v;
  }
  function tick() {
    clock += Sim.DT; if (cardT > 0 && (cardT -= Sim.DT) <= 0) $('card').textContent = ''; if (toastT > 0 && (toastT -= Sim.DT) <= 0) $('toast').textContent = '';
    if (mode === 'play') { Sim.step(s, bot ? bot(s) : input()); events(); music(); if (s.over && mode === 'play') { mode = 'over'; $('again').hidden = !saved; show('over'); } }
    for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += 0.08; q.l--; } parts = parts.filter(q => q.l > 0);
    for (const q of ghosts) q.l--; ghosts = ghosts.filter(q => q.l > 0);
    if (shake > 0) shake--;
    const a = A[s.area], p = s.p, tx = p.x + 5 - W / 2 + p.face * 18, ty = p.y + 10 - H * 0.56;
    cam.x += (tx - cam.x) * 0.14; cam.y += (ty - cam.y) * 0.14; clampCam(a);
  }
  function clampCam(a) { cam.x = Math.max(s.arena ? 83 * T : 0, Math.min(a.w * T - W, cam.x)); cam.y = Math.max(0, Math.min(a.h * T - H, cam.y)); }
  function snap() { const p = s.p; cam.x = p.x + 5 - W / 2; cam.y = p.y + 10 - H * 0.56; clampCam(A[s.area]); }

  // ---- 描画 ----
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function human(x, y, face, o) {              // o：服、差し色、目、脚の形、荷物
    const f = face, bx = x + 1;
    if (o.dash) { R(x - 2, y + 11, 14, 6, o.coat); R(x + (f > 0 ? 9 : -3), y + 9, 5, 5, o.head); R(x + (f > 0 ? 11 : -2), y + 11, 2, 1, o.eye); R(x - 2, y + 17, 14, 2, o.leg); if (o.bag) R(x + (f > 0 ? 0 : 7), y + 9, 4, 3, o.bag); return; }
    const step = o.air ? 2 : o.run ? Math.floor(x / 5) & 1 : -1;
    if (step === 2) { R(bx + 1, y + 14, 3, 4, o.leg); R(bx + 5, y + 13, 3, 4, o.leg); }
    else if (step === 1) { R(bx, y + 14, 3, 6, o.leg); R(bx + 5, y + 14, 3, 4, o.leg); }
    else if (step === 0) { R(bx + 1, y + 14, 3, 4, o.leg); R(bx + 5, y + 14, 3, 6, o.leg); }
    else { R(bx + 1, y + 14, 3, 6, o.leg); R(bx + 5, y + 14, 3, 6, o.leg); }
    R(bx, y + 6, 8, 9, o.coat); R(bx + (f > 0 ? 5 : 0), y + 8, 3, 2, o.trim);
    if (o.bag) { R(bx + (f > 0 ? -2 : 7), y + 8, 3, 5, o.bag); if (Math.floor(clock * 6) & 1) R(bx + (f > 0 ? -1 : 8), y + 9, 1, 1, '#ffffff'); }
    R(bx + 1, y, 6, 6, o.head); R(bx + 1, y, 6, 2, o.hair); R(bx + (f > 0 ? 4 : 1), y + 3, 3, 1, o.eye);
    if (o.scarf) { const n = o.run || o.air ? 6 : 3; for (let k = 0; k < n; k++) R(bx + (f > 0 ? -1 - k : 8 + k), y + 6 + (k > 2 ? ((k + Math.floor(clock * 10)) & 1) : 0), 1, 2, o.scarf); }
  }
  function ring(cx, cy, r, c, n = 40) { g.fillStyle = c; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + clock * 0.8; g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1); } }
  function draw() {
    const i = s.area, a = A[i], L = LOOK[i], art = ART[i], p = s.p;
    const sx = shake > 0 && !calm ? Math.round((rnd(clock * 99) - 0.5) * 4) : 0, cx = Math.round(cam.x) + sx, cy = Math.round(cam.y), maxY = a.h * T - H;
    g.drawImage(art.sky, 0, 0);
    for (const [im, k, ky, h] of [[art.far, 0.18, 0.12, 260], [art.mid, 0.45, 0.3, 440]]) { const ox = -Math.floor(cx * k) % 512, oy = H - h + Math.round((maxY - cy) * ky) + (h === 260 ? -18 : 60); g.drawImage(im, ox, oy); g.drawImage(im, ox + 512, oy); }
    g.fillStyle = L.sky[1]; g.globalAlpha = 0.38; g.fillRect(0, 0, W, H); g.fillStyle = L.sky[2]; g.globalAlpha = 0.2; g.fillRect(0, 150, W, 74); g.globalAlpha = 1;      // 遠くのもや
    g.drawImage(art.map, -cx, -cy);
    const c0 = Math.floor(cx / T), r0 = Math.floor(cy / T);
    for (let r = r0; r <= r0 + 14; r++) for (let c = c0; c <= c0 + 16; c++) {
      if (c < 0 || r < 0 || c >= a.w || r >= a.h) continue; const v = a.g[r * a.w + c], x = c * T - cx, y = r * T - cy;
      if (v === 2) { R(x, y + 3, T, 13, '#060a1c'); g.globalAlpha = 0.6; R(x, y + 3, T, 13, L.haz); g.globalAlpha = 1; for (let k = 0; k < 4; k++) R(x + ((k * 5 + Math.floor(clock * 8)) & 15), y + 3 + (k & 1), 3, 1, '#d8f6ff'); }
      else if (v >= 10) { const shut = Sim.tile(s, c, r) === 1; R(x, y, T, T, shut ? '#3a0a14' : '#0a1420'); for (let k = 0; k < 4; k++) R(x + 2 + k * 4, y + ((k * 5 + Math.floor(clock * (shut ? 0 : 14))) & 15), 2, 5, shut ? '#ff3a4a' : L.neon); }
      else if (s.arena && i === 2 && c === 83 && r < 14 && r > 0) { R(x + 5, y, 6, T, '#3a0a14'); R(x + 7, y + ((r * 5 + Math.floor(clock * 20)) & 15), 2, 4, '#ff3a4a'); }
    }
    for (const e of a.ents) {
      const x = e.c * T - cx, y = e.r * T - cy; if (x < -20 || x > W + 4 || y < -30 || y > H + 4) continue;
      if (e.k === 'c') { const on = s.st.area === i && s.st.x === e.c * T + 3; R(x + 3, y + 2, 10, 14, '#20284a'); R(x + 4, y + 3, 8, 6, on ? '#7af0c0' : '#3a78a0'); R(x + 5, y + 4 + (Math.floor(clock * 4) % 3), 6, 1, '#ffffff'); R(x + 7, y - 4, 1, 6, '#8a93b8'); R(x + 6, y - 6, 3, 2, on && Math.floor(clock * 3) & 1 ? '#7af0c0' : '#506080'); R(x + 5, y + 11, 6, 1, '#8a93b8'); }
      else if (e.id !== undefined) { if (s.got >> e.id & 1) continue; const b = Math.round(Math.sin(clock * 3 + e.c) * 2), tank = e.k === 'T', col = tank ? '#ff6a8a' : '#ffe04a'; g.globalAlpha = 0.25; R(x + 1, y - 1 + b, 14, 14, col); g.globalAlpha = 1; R(x + 3, y + 1 + b, 10, 10, '#14121c'); R(x + 4, y + 2 + b, 8, 8, col);
        g.fillStyle = '#14121c'; const q = (dx, dy, w, h) => g.fillRect(x + 4 + dx, y + 2 + b + dy, w, h);
        if (tank) { q(3, 1, 2, 6); q(1, 3, 6, 2); } else if (e.k === 'D') { q(1, 2, 2, 1); q(2, 3, 2, 2); q(1, 5, 2, 1); q(4, 2, 2, 1); q(5, 3, 2, 2); q(4, 5, 2, 1); } else if (e.k === 'K') { q(1, 1, 2, 6); q(5, 4, 2, 1); q(4, 5, 2, 1); q(3, 3, 2, 1); q(4, 2, 2, 1); } else { q(3, 1, 2, 2); q(2, 3, 4, 1); q(1, 5, 2, 2); q(5, 5, 2, 2); } }
      else if (e.k === 'G') { R(x - 9, y - 22, 2, 38, '#506080'); R(x - 12, y - 24, 8, 3, '#ffe08a'); g.globalAlpha = 0.18; R(x - 20, y - 22, 24, 38, '#ffe08a'); g.globalAlpha = 1; human(x + 3, y - 4, 1, { coat: '#b8a078', trim: '#8a7250', head: '#f2c9a0', hair: '#3a3040', eye: '#14121c', leg: '#3a3040' }); R(x, y - 10, 16, 2, '#c2306e'); R(x + 2, y - 12, 12, 2, '#c2306e'); R(x + 8, y - 8, 1, 8, '#8a93b8'); }
    }
    // 敵
    for (const e of s.en) {
      if (e.hp <= 0) continue; const x = Math.round(e.x) - cx, y = Math.round(e.y) - cy; if (x < -70 || x > W + 60 || y < -70 || y > H + 60) continue; const wh = e.fl > 0;
      if (e.k === 'd') { R(x, y + 3, 12, 6, wh ? '#fff' : '#8a93b8'); R(x + 2, y + 2, 8, 1, '#c8d0e8'); R(x + (Math.floor(clock * 30) & 1 ? 0 : 2), y, Math.floor(clock * 30) & 1 ? 12 : 8, 1, '#e8f4ff'); R(x + (e.dir > 0 ? 8 : 2), y + 5, 2, 2, '#ff3a4a'); g.globalAlpha = 0.3; R(x + 3, y + 10, 6, 4, '#ff3a4a'); g.globalAlpha = 1; }
      else if (e.k === 't') { R(x, y + 7, 12, 5, wh ? '#fff' : '#5a6488'); R(x + 2, y + 2, 8, 6, wh ? '#fff' : '#8a93b8'); const an = Math.atan2(p.y + 10 - e.y - 4, p.x + 5 - e.x - 6); for (let k = 2; k < 8; k++) R(x + 5 + Math.cos(an) * k, y + 4 + Math.sin(an) * k, 2, 2, '#c8d0e8'); R(x + 5, y + 4, 2, 2, e.t % 110 > 90 ? '#fff' : '#ff3a4a'); }
      else if (e.k === 'j') { const ccx = x + 6, ccy = y + 6, inside = Math.hypot(p.x + 5 - e.x - 6, p.y + 10 - e.y - 6) < Sim.JAM; ring(ccx, ccy, Sim.JAM, inside ? '#ffffff' : '#ff6ab0', 44); ring(ccx, ccy, Sim.JAM * (0.3 + (clock * 0.9 % 0.7)), '#ff6ab0', 20); R(x + 2, y + 2, 8, 8, wh ? '#fff' : '#a02478'); R(x + 4, y, 4, 12, wh ? '#fff' : '#c2306e'); R(x, y + 4, 12, 4, wh ? '#fff' : '#c2306e'); R(x + 5, y + 5, 2, 2, Math.floor(clock * 8) & 1 ? '#fff' : '#ffb0e0'); R(x + 5, y - 4, 1, 4, '#ffb0e0'); }
      else if (e.k === 'r') human(x, y - 2, e.dir, { coat: wh ? '#fff' : '#3a3050', trim: '#5a4a78', head: wh ? '#fff' : '#2a2238', hair: '#14121c', eye: '#ff3a4a', leg: '#1c1830', run: true });
    }
    const b = s.boss;
    if (b) {
      const x = Math.round(b.x) - cx, y = Math.round(b.y) - cy, wh = b.fl > 0, warn = b.st === 'aim' && Math.floor(clock * 14) & 1, f = b.dir, body = wh ? '#fff' : warn ? '#ff8a5a' : '#6a7298';
      if (b.r > 0) { ring(x + 14, y + 13, b.r, '#ff6ab0', 70); ring(x + 14, y + 13, b.r * 0.6, '#ffb0e0', 40); }
      const leg = b.st === 'charge' ? Math.floor(clock * 20) & 1 : 0;
      R(x + 2, y + 18 - leg, 7, 8 + leg, '#3a4060'); R(x + 19, y + 17 + leg, 7, 9 - leg, '#3a4060'); R(x, y + 5, 28, 14, body); R(x + 2, y + 7, 24, 3, '#8a93b8'); R(x + (f > 0 ? 16 : 2), y, 10, 8, body); R(x + (f > 0 ? 21 : 3), y + 2, 4, 3, '#ff3a4a');
      R(x + 11, y + 11, 6, 5, Math.floor(clock * 6) & 1 ? '#ffe04a' : '#ff8a3a'); R(x + (f > 0 ? 26 : -4), y + 9, 6, 3, '#8a93b8'); R(x + (f > 0 ? -2 : 26), y + 2, 4, 2, '#c8d0e8'); R(x + (f > 0 ? -2 : 29), y - 5, 1, 8, '#c8d0e8');
      R(88, 12, 80, 4, '#14121c'); R(89, 13, Math.round(78 * b.hp / 60), 2, '#ff3a6a');
    }
    for (const q of ghosts) { g.globalAlpha = q.l / 20; R(q.x - cx - 2, q.y - cy + 11, 14, 7, '#3ef0e0'); g.globalAlpha = 1; }
    if (p.dead <= 0 && !(p.inv > 0 && s.t & 2) && mode !== 'over')
      human(Math.round(p.x) - cx, Math.round(p.y) - cy, p.face, { coat: '#e8f4ff', trim: '#3ef0e0', head: '#f2c9a0', hair: '#28407a', eye: '#14121c', leg: '#28407a', bag: '#ffb020', scarf: '#ff4f7a', run: p.ground && Math.abs(p.vx) > 0.5, air: !p.ground, dash: p.dashT > 0 });
    if (p.slide) R(p.x - cx + (p.slide > 0 ? 10 : -1), p.y - cy + 4 + (s.t & 7), 1, 3, '#c8d8ff');
    for (const q of s.shots) { R(q.x - cx, q.y - cy, q.vx ? 5 : 3, q.vx ? 3 : 5, '#3ef0e0'); R(q.x - cx + 1, q.y - cy + 1, q.vx ? 3 : 1, q.vx ? 1 : 3, '#ffffff'); }
    for (const q of s.bul) { R(q.x - cx - 1, q.y - cy - 1, 6, 6, '#ff5a2a'); R(q.x - cx, q.y - cy, 4, 4, '#ffd24a'); R(q.x - cx + 1, q.y - cy + 1, 2, 2, '#ffffff'); }
    for (const q of parts) R(q.x - cx, q.y - cy, q.l > 8 ? 2 : 1, q.l > 8 ? 2 : 1, q.c);
    g.fillStyle = '#b8d0ff'; g.globalAlpha = 0.4;                      // 雨
    for (let k = 0; k < 46; k++) { const t = calm ? 0 : clock, x = (rnd(k) * 300 + t * (60 + rnd(k + 9) * 30) * -0.3 - cx * 0.6) % 280, y = (rnd(k + 50) * H + t * (300 + rnd(k + 5) * 160)) % H; g.fillRect(Math.round(x < 0 ? x + 280 : x), Math.round(y), 1, 5); }
    g.globalAlpha = 1;
    if (s.jam && Math.floor(clock * 20) % 3 === 0 && !calm) { g.fillStyle = '#ff6ab0'; g.globalAlpha = 0.3; for (let k = 0; k < 6; k++) g.fillRect(0, Math.floor(rnd(clock * 50 + k) * H), W, 1); g.globalAlpha = 1; }
    if (mode !== 'title') {
      for (let k = 0; k < p.max; k++) { R(6 + k * 8, 6, 7, 7, '#14121c'); R(7 + k * 8, 7, 5, 5, k < p.hp ? '#7af0c0' : '#3a3e58'); }
      R(6, 16, 62, 5, '#14121c'); R(7, 17, Math.round(60 * s.data / 100), 3, s.jam && Math.floor(clock * 10) & 1 ? '#ffffff' : s.data < 30 ? '#ff5a5a' : '#ffb020');
      [['dash', '#3ef0e0'], ['kick', '#c08aff'], ['air', '#ffe04a']].forEach(([k, c], n) => { R(6 + n * 8, 24, 7, 4, '#14121c'); R(7 + n * 8, 25, 5, 2, s.ab[k] ? c : '#3a3e58'); });
      $('info').innerHTML = ''; const t = document.createElement('span'); t.textContent = `情報 ${Math.floor(s.data)}%`; if (s.jam) t.className = 'jam'; $('info').append(A[i].name + '　', t);
    } else $('info').textContent = '';
  }

  let last = 0, acc = 0;
  function frame(now) {
    acc = Math.min(0.1, acc + (now - last) / 1000); last = now;
    if (mode !== 'pause') { while (acc >= Sim.DT) { tick(); acc -= Sim.DT; } draw(); } else acc = 0;
    requestAnimationFrame(frame);
  }

  // ---- 入力 ----
  const clearInput = () => { for (const o of [keys, pad, mouse, tap]) for (const k in o) o[k] = false; };
  function pause(on) {
    if (on && mode === 'play') { mode = 'pause'; clearInput(); show('pause'); Sound.hush(true); }
    else if (!on && mode === 'pause') { mode = 'play'; show(''); Sound.hush(false); document.activeElement?.blur(); }
  }
  const GAME = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', 'z', 'x', 'c', 'j', 'k', 'shift', ' '];
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (mode === 'play' && GAME.includes(k)) { e.preventDefault(); keys[k] = tap[k] = true; return; }
    if (e.repeat) return;
    if (k === 'p' || k === 'escape') pause(mode === 'play');
    else if (k === 'm') $('mute').click();
    else if ((k === 'enter' || k === ' ') && !(document.activeElement instanceof HTMLButtonElement)) { const q = ['title', 'over', 'clear', 'pause'].map($).find(v => !v.hidden); if (q) { e.preventDefault(); [...q.querySelectorAll('.go,.alt')].find(v => !v.hidden).click(); } }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', clearInput);
  // マウス：左ボタンでショット、右ボタンでダッシュ。キーボードと同時に使える。
  let touched = 0;
  addEventListener('mousedown', e => { if (mode !== 'play' || e.target.closest('button') || performance.now() - touched < 800) return; e.preventDefault(); if (e.button === 0) mouse.shoot = tap.shoot = true; else if (e.button === 2) mouse.dash = tap.dash = true; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.shoot = false; else if (e.button === 2) mouse.dash = false; });
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touched = performance.now(); });
  for (const [id, k] of [['bL', 'l'], ['bR', 'r'], ['bJump', 'jump'], ['bDash', 'dash'], ['bShoot', 'shoot']]) {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} if (mode === 'play') pad[k] = tap[k] = true; });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { pad[k] = false; });
  }
  addEventListener('contextmenu', e => e.preventDefault());
  $('start').onclick = $('restart').onclick = () => begin(null);
  $('cont').onclick = $('again').onclick = () => begin(saved);
  $('home').onclick = title; $('resume').onclick = () => pause(false);
  const label = () => { $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; };
  $('mute').onclick = () => { Sound.init(); Sound.toggle(); label(); $('mute').blur(); };
  $('stop').onclick = () => { pause(mode === 'play'); $('stop').blur(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  label(); title(); requestAnimationFrame(t => { last = t; frame(t); });
  window.game = { get s() { return s; }, get mode() { return mode; }, set bot(f) { bot = f; }, draw, snap, tick };   // 動作確認用
}
