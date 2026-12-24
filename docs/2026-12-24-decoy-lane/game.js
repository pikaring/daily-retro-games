// おとりレーン：描画・音・入力。ルールは sim.js にある。
{
  const $ = id => document.getElementById(id);
  const g = $('c').getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = { ink: '#2b2333', road: '#4d4860', road2: '#454056', sand: '#e9b65c', sand2: '#d79c45', cream: '#fff3d1', red: '#d8322f', teal: '#177e76', white: '#ffffff', glass: '#8fd0d8', beam: '#ff3d8b', chrome: '#c3cad6', green: '#4f7d3a' };
  const PAINT = ['#2f6fb0', '#e07a2c', '#8a4f9e', '#d9c23a'];
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  // ---- 車の絵 ----
  function drawCar(cx, cy, kind, color) {
    const L = Sim.LEN[kind] || 20, x = Math.round(cx) - 7, y = Math.round(cy - L / 2);
    const r = (a, b, w, h, c) => px(x + a, y + b, w, h, c);
    r(1, 2, 14, L, 'rgba(43,35,51,.45)');
    r(-1, 3, 2, 5, C.ink); r(13, 3, 2, 5, C.ink); r(-1, L - 8, 2, 5, C.ink); r(13, L - 8, 2, 5, C.ink);
    if (kind === 'mirror') {
      r(1, 0, 12, 7, C.teal); r(2, 2, 10, 3, C.glass);
      r(0, 8, 14, L - 8, C.chrome); r(1, 9, 12, L - 10, C.white);
      for (let i = 0; i < 11; i++) r(1 + i, L - 5 - i, 3, 2, C.glass);
      r(0, L - 2, 3, 2, C.red); r(11, L - 2, 3, 2, C.red);
    } else if (kind === 'ambulance') {
      r(0, 0, 14, L, C.white); r(2, 3, 10, 4, C.glass);
      r(0, 8, 14, 2, C.red); r(6, 12, 2, 8, C.red); r(3, 15, 8, 2, C.red);
      r(0, L - 2, 3, 2, C.red); r(11, L - 2, 3, 2, C.red);
    } else if (kind === 'van') {
      r(0, 0, 14, L, PAINT[color]); r(2, 2, 10, 4, C.glass); r(1, 8, 12, L - 10, C.cream); r(1, 13, 12, 1, PAINT[color]); r(1, 18, 12, 1, PAINT[color]);
      r(0, L - 2, 3, 2, C.red); r(11, L - 2, 3, 2, C.red);
    } else {
      const b = kind === 'player' ? C.red : PAINT[color];
      r(1, 0, 12, L, b); r(0, 2, 14, L - 4, b);
      r(2, 5, 10, 4, C.glass); r(2, 14, 10, 2, C.glass); r(3, 9, 8, 5, b);
      if (kind === 'player') { r(5, 0, 1, 20, C.white); r(8, 0, 1, 20, C.white); r(0, 19, 14, 2, C.ink); }
      r(1, L - 1, 3, 1, C.red); r(10, L - 1, 3, 1, C.red);
      r(1, 0, 3, 1, C.cream); r(10, 0, 3, 1, C.cream);
    }
  }

  // ---- 数字（3x5） ----
  const GLYPH = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', '+': '000010111010000', '-': '000000111000000' };
  function digits(str, cx, y, k, c) {
    let x = Math.round(cx - str.length * 2 * k);
    for (const pass of [[-1, C.ink, 0], [1, C.ink, 0], [0, C.ink, -1], [0, C.ink, 1], [1, C.ink, 1], [0, c, 0]]) {
      let q = x;
      for (const ch of str) {
        const m = GLYPH[ch];
        for (let i = 0; i < 15; i++) if (m[i] === '1') px(q + (i % 3) * k + pass[0], y + Math.floor(i / 3) * k + pass[2], k, k, pass[1]);
        q += 4 * k;
      }
    }
  }

  // ---- 音 ----
  let ac = null, muted = false;
  try { muted = localStorage.getItem('decoy-lane.mute') === '1'; } catch (e) {}
  function audio() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) {}
  }
  function tone(type, f0, f1, len, vol, at = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len);
  }
  function noise(len, vol, cut) {
    if (!ac || muted) return;
    const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < n; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v * (1 - i / n) ** 2; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = cut; a.gain.value = vol; s.buffer = b;
    s.connect(f).connect(a).connect(ac.destination); s.start();
  }

  // ---- 状態 ----
  let s, mode = 'title', demo = true, parts = [], pops = [], stop = 0, shake = 0, scroll = 0, high = 0;
  const input = { left: false, right: false };
  try { high = +localStorage.getItem('decoy-lane.high') || 0; } catch (e) {}
  const reset = () => { s = Sim.create((Math.random() * 2 ** 32) >>> 0); parts = []; pops = []; stop = 0; shake = 0; input.left = input.right = false; };

  function burst(x, y, n, cols) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = 20 + Math.random() * 80;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 20, t: 0.3 + Math.random() * 0.4, k: 2 + Math.floor(Math.random() * 4), c: cols[i % cols.length] });
    }
  }
  function show(id) { for (const p of ['title', 'over', 'pause']) $(p).hidden = p !== id; }
  function start() { audio(); reset(); demo = false; mode = 'play'; show(''); tone('square', 330, 660, 0.12, 0.05); document.activeElement?.blur(); }
  function finish() {
    mode = 'over';
    const best = s.score > high;
    if (best) { high = s.score; try { localStorage.setItem('decoy-lane.high', high); } catch (e) {} }
    $('why').textContent = { fuel: '燃料切れ', laser: 'レーザーに当たりました', crash: '車に衝突しました' }[s.reason];
    $('r1').textContent = s.score.toLocaleString() + (best ? '（最高記録）' : '');
    $('r2').textContent = s.best + '台';
    $('r3').textContent = Math.floor(s.t) + '秒';
    tone('square', 330, 80, 0.7, 0.07);
    setTimeout(() => { if (mode === 'over') { s.drone.phase = 'follow'; show('over'); } }, 700);
  }

  function react(list) {
    for (const e of list) {
      if (e.type === 'move') tone('square', 520, 760, 0.05, 0.03);
      if (e.type === 'lock') { tone('square', 980, 980, 0.07, 0.05); tone('square', 980, 980, 0.07, 0.05, 0.14); }
      if (e.type === 'crash') burst(e.x, e.y, 22, [C.cream, C.red, C.ink]);
      if (e.type === 'hurt') { if (!demo) { shake = 8; stop = 10; } noise(0.4, 0.25, 900); }
      if (e.type === 'fire') {
        tone('sawtooth', 1400, 120, 0.28, 0.07); noise(0.25 + e.k * 0.08, 0.1 + Math.min(0.2, e.k * 0.05), 1200 + e.k * 300);
        for (const h of e.hit) burst(h.x, h.y, 14, [C.cream, C.beam, '#ff9d3c', C.ink]);
        stop = Math.min(9, e.k * 2); shake = Math.min(9, e.k * 1.6);
        const ty = e.hit.length ? Math.max(24, Math.min(...e.hit.map(h => h.y))) : 0;
        if (e.gain) pops.push({ x: e.x, y: ty, t: 1, s: String(e.gain), k: e.k > 3 ? 3 : 2, c: C.cream });
        if (e.amb) { pops.push({ x: e.x, y: Math.max(24, ty), t: 1.2, s: '-' + 15 * e.amb, k: 3, c: '#ff5b4d' }); tone('square', 200, 90, 0.4, 0.08); }
        else for (let i = 0; i < Math.min(6, e.k); i++) tone('square', 440 * 1.19 ** i, 440 * 1.19 ** i, 0.08, 0.045, 0.05 + i * 0.06);
      }
    }
  }

  // タイトルの裏で流れる見本：狙いが付いたら隣へよける
  function demoInput() {
    s.player.safe = 1; s.shields = 3; s.fuel = 100;
    const d = s.drone, p = s.player.lane, on = d.phase === 'lock' && d.lane === p && d.time < 0.25;
    const free = i => i >= 0 && i < 5 && !s.cars.some(c => c.lane === i && Math.abs(c.y - Sim.PY) < 44);
    const r = free(p + 1), l = free(p - 1), near = s.cars.some(c => c.lane === p && c.y < Sim.PY && Sim.PY - c.y < 40);
    if (on || (near && s.t % 0.2 < 0.017)) return { right: r && (!l || p < 2), left: l && !(r && p < 2) };
    return {};
  }

  function tick() {
    if (stop > 0) { stop--; return; }
    if (mode === 'play' || demo) {
      Sim.step(s, demo ? demoInput() : input);
      input.left = input.right = false;
      react(s.events);
      if (s.over && mode === 'play') finish();
    }
    const v = s.over ? 0 : Sim.speed(s) * 2.2;
    scroll = (scroll + v * Sim.DT) % 960;
    for (const p of parts) { p.x += p.vx * Sim.DT; p.y += p.vy * Sim.DT; p.t -= Sim.DT; }
    parts = parts.filter(p => p.t > 0);
    for (const p of pops) { p.t -= Sim.DT; p.y -= 12 * Sim.DT; }
    pops = pops.filter(p => p.t > 0);
    shake *= 0.86;
  }

  // ---- 描画 ----
  function draw(now) {
    const { W, H, ROAD, LW, LANES, PY, DY } = Sim, RW = LW * LANES;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (shake > 0.5 && !calm) g.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
    px(-8, -8, W + 16, H + 16, C.sand);
    for (let i = 0; i < 12; i++) {                      // 道ばたの砂とサボテン
      const y = (i * 80 + scroll) % 960 - 40, left = i % 2;
      if (y > H + 20) continue;
      const x = left ? 5 + (i * 7) % 9 : ROAD + RW + 7 + (i * 5) % 8;
      if (i % 3 === 0) { px(x, y, 4, 16, C.green); px(x - 3, y + 4, 3, 2, C.green); px(x - 3, y + 1, 2, 4, C.green); px(x + 4, y + 7, 3, 2, C.green); px(x + 5, y + 4, 2, 4, C.green); px(x + 1, y, 1, 16, '#7fae55'); }
      else { px(x - 2, y, 9, 2, C.sand2); px(x, y + 3, 5, 1, C.sand2); }
    }
    px(ROAD - 3, -8, RW + 6, H + 16, C.cream);
    px(ROAD - 1, -8, RW + 2, H + 16, C.road);
    for (let y = (scroll % 48) - 48; y < H; y += 48) px(ROAD, y, RW, 1, C.road2);
    for (let i = 1; i < LANES; i++) for (let y = (scroll % 24) - 24; y < H; y += 24) px(ROAD + i * LW - 1, y, 2, 10, '#8d86a3');

    const d = s.drone, lx = ROAD + d.lane * LW;
    if (d.phase === 'lock') {
      const on = calm || Math.floor(now / 70) % 2;
      px(lx + 1, -8, LW - 2, DY + 8, 'rgba(216,50,47,.38)');
      if (on) for (let y = DY - 8; y > 0; y -= 10) px(lx + LW / 2 - 1, y - 5, 2, 5, '#ff5b4d');
    }
    for (const c of s.cars) drawCar(c.x, c.y, c.kind, c.color);
    if (d.phase === 'beam' && s.beam) {
      const w = Math.max(4, Math.round(20 * Math.min(1, d.time / 0.14))), x = s.beam.x, top = Math.round(s.beam.top) - (s.beam.row === null ? 8 : 0);
      if (s.beam.row !== null) { px(ROAD, s.beam.row - w / 2, RW, w, C.beam); px(ROAD, s.beam.row - w / 4, RW, w / 2, C.white); }
      px(x - w / 2, top, w, DY - top, C.beam); px(x - w / 4, top, w / 2, DY - top, C.white);
    }
    const p = s.player;
    if (!(s.over && !demo) && (demo || p.safe <= 0 || Math.floor(now / 60) % 2)) {
      drawCar(p.x, PY, 'player', 0);
      if (Math.floor(now / 50) % 2) px(p.x - 1, PY + 11, 3, 3, C.sand);
    }
    // ドローン
    const dx = Math.round(d.x), dy = DY + 3 + (calm ? 0 : Math.round(Math.sin(now / 160)));
    px(dx - 9, dy + 5, 20, 7, 'rgba(43,35,51,.4)');
    px(dx - 10, dy - 1, 20, 2, C.ink); px(dx - 5, dy - 5, 10, 10, C.ink); px(dx - 4, dy - 4, 8, 7, C.teal);
    px(dx - 2, dy - 4, 4, 4, d.phase === 'follow' ? C.cream : '#ff5b4d');
    const sp = Math.floor(now / 40) % 2 ? 9 : 5;
    for (const q of [-10, 10]) px(dx + q - (sp >> 1), dy - 3, sp, 1, C.cream);

    for (const q of parts) px(q.x, q.y, q.k, q.k, q.c);
    for (const q of pops) digits(q.s, Math.max(30, Math.min(W - 30, q.x)), Math.round(q.y), q.k, q.c);
  }
  function hud() {
    $('score').textContent = (demo ? 0 : s.score).toLocaleString();
    $('high').textContent = high.toLocaleString();
    $('lives').textContent = demo ? 3 : s.shields;
    const f = demo ? 100 : s.fuel;
    $('bar').style.transform = `scaleX(${f / 100})`;
    $('fuel').className = f < 25 ? 'low' : '';
  }

  let last = 0, acc = 0;
  function frame(now) {
    acc = Math.min(0.1, acc + (now - last) / 1000); last = now;
    if (mode !== 'pause') while (acc >= Sim.DT) { tick(); acc -= Sim.DT; } else acc = 0;
    draw(now); hud();
    requestAnimationFrame(frame);
  }

  // ---- 入力 ----
  function pause(on) {
    if (on && mode === 'play') { mode = 'pause'; show('pause'); }
    else if (!on && mode === 'pause') { mode = 'play'; show(''); document.activeElement?.blur(); }
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') {
      e.preventDefault();
      if (!e.repeat && mode === 'play') input[k === 'arrowleft' || k === 'a' ? 'left' : 'right'] = true;
    } else if (e.repeat) return;
    else if (k === 'p' || k === 'escape') pause(mode === 'play');
    else if (k === 'm') $('mute').click();
    else if ((k === ' ' || k === 'enter') && !(document.activeElement instanceof HTMLButtonElement)) {
      e.preventDefault();
      if (mode === 'title' || (mode === 'over' && !$('over').hidden)) start(); else if (mode === 'pause') pause(false);
    }
  });
  addEventListener('pointerdown', e => {
    if (mode !== 'play' || e.target.closest('button')) return;
    e.preventDefault();
    const b = $('stage').getBoundingClientRect();
    input[e.clientX < b.left + b.width / 2 ? 'left' : 'right'] = true;
  });
  $('start').onclick = start; $('again').onclick = start; $('resume').onclick = () => pause(false);
  const label = () => { $('mute').textContent = muted ? '音 オフ' : '音 オン'; $('mute').setAttribute('aria-pressed', muted); };
  $('mute').onclick = () => { muted = !muted; label(); try { localStorage.setItem('decoy-lane.mute', muted ? '1' : '0'); } catch (e) {} $('mute').blur(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

  for (const c of document.querySelectorAll('[data-kind]')) {
    g.clearRect(0, 0, 180, 240); drawCar(8, 16, c.dataset.kind, 0);
    c.getContext('2d').drawImage(g.canvas, 0, 0, 16, 32, 0, 0, 16, 32);
  }
  label(); reset(); requestAnimationFrame(t => { last = t; frame(t); });
  window.game = { get s() { return s; }, get mode() { return mode; }, input };   // 動作確認用
}
