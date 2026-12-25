// 宵闇便：曲と効果音。すべてその場で合成する。
{
  let ac = null, out, music, echo, muted = false, playing = null, step = 0, when = 0;
  try { muted = localStorage.getItem('yoiyami-bin.mute') === '1'; } catch (e) {}
  const hz = n => 440 * 2 ** (n / 12);
  const P = s => s.trim().split(/\s+/).map(v => v === '-' ? null : +v);
  // 半音の番号（0 = A4）。1つ = 8分音符。
  const SONGS = {
    area0: { bpm: 122, bass: [-31, -31, -28, -33, -31, -31, -26, -24], chord: [[-7, -4, 0], [-7, -4, 0], [-4, 0, 3], [-9, -5, -2], [-7, -4, 0], [-7, -4, 0], [-2, 2, 5], [0, 3, 7]], arp: true,
      lead: P('0 - 3 - 5 - - -  7 - 5 - 3 - - -  3 - 5 - 8 - 7 -  5 - - - -2 - - -  0 - 3 - 5 - - -  7 - 10 - 12 - - -  10 - 8 - 7 - 5 -  7 - - - - - - -') },
    area1: { bpm: 104, bass: [-29, -29, -34, -31, -29, -29, -34, -24], chord: [[-5, -2, 2], [-5, -2, 2], [-10, -7, -2], [-7, -3, 0], [-5, -2, 2], [-5, -2, 2], [-10, -7, -2], [0, 3, 7]],
      lead: P('7 - - 5 7 - 10 -  7 - - - 2 - - -  5 - - 2 5 - 7 -  3 - - - 0 - - -  7 - - 5 7 - 10 -  14 - - 12 10 - - -  12 - 10 - 7 - 5 -  7 - - - - - - -') },
    area2: { bpm: 150, bass: [-33, -33, -33, -30, -28, -28, -31, -35], chord: [[-9, -5, -2], [-9, -5, -2], [-9, -6, -2], [-6, -2, 1], [-4, 0, 3], [-4, 0, 3], [-7, -4, 0], [-11, -7, -4]], arp: true,
      lead: P('3 - - 3 - - 5 -  7 - - - 3 - - -  3 - - 3 - - 5 -  10 - - - 6 - - -  8 - - 8 - - 10 -  12 - - - 8 - - -  7 - 5 - 3 - 5 -  1 - - - - - - -') },
    area3: { bpm: 134, bass: [-24, -24, -27, -29, -24, -24, -22, -21], chord: [[0, 3, 7], [0, 3, 7], [-3, 0, 5], [-5, -2, 2], [0, 3, 7], [0, 3, 7], [2, 5, 10], [3, 7, 11]], arp: true,
      lead: P('12 - - - 15 - 14 -  12 - - 10 - - 7 -  9 - - - 12 - 10 -  7 - - - 2 - - -  12 - - - 15 - 17 -  19 - - 17 - - 15 -  14 - 15 - 17 - 22 -  19 - - - - - - -') },
    boss: { bpm: 168, bass: [-24, -24, -23, -23, -24, -24, -21, -20], chord: [[0, 3, 6], [0, 3, 6], [1, 4, 7], [1, 4, 7], [0, 3, 6], [0, 3, 6], [3, 6, 9], [4, 7, 10]],
      lead: P('12 - 11 - 12 - 7 -  6 - - - 3 - - -  13 - 12 - 13 - 8 -  7 - - - 4 - - -  12 - 15 - 12 - 18 -  15 - - - 12 - - -  15 - 18 - 21 - 18 -  22 - - - 20 - - -') },
    title: { bpm: 92, bass: [-24, -28, -31, -26], chord: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]], lead: P('12 - - - 7 - - -  8 - - - 3 - - -  5 - 7 - 8 - - -  10 - - - - - - -'), soft: true }
  };
  function init() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.destination);
        music = ac.createGain(); music.gain.value = 0.55; music.connect(out);
        echo = ac.createDelay(0.5); echo.delayTime.value = 0.17; const fb = ac.createGain(), wet = ac.createGain(), lp = ac.createBiquadFilter();
        fb.gain.value = 0.38; wet.gain.value = 0.35; lp.frequency.value = 2400; echo.connect(lp).connect(fb).connect(echo); lp.connect(wet).connect(out);
        music.connect(echo); setInterval(pump, 60);
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch (e) {}
  }
  function note(dest, type, f, t, len, vol, cut, slide, det = 0) {
    const o = ac.createOscillator(), a = ac.createGain(), l = ac.createBiquadFilter();
    o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    l.frequency.value = cut; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(vol, t + 0.012); a.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(l).connect(a).connect(dest); o.start(t); o.stop(t + len + 0.02);
  }
  let nb = null;
  function hiss(dest, t, len, vol, type, cut, to) {
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
    s.buffer = nb; s.loop = true; f.type = type; f.frequency.setValueAtTime(cut, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(a).connect(dest); s.start(t); s.stop(t + len);
  }
  function pump() {
    if (!playing || ac.state !== 'running') return;
    const S = SONGS[playing], d = 30 / S.bpm;
    if (when < ac.currentTime) when = ac.currentTime + 0.05;
    while (when < ac.currentTime + 0.2) {
      const i = step % S.lead.length, bar = i >> 3, b = i & 7, t = when;
      const n = S.lead[i];
      if (n !== null) { let k = 1; while (k < 6 && S.lead[(i + k) % S.lead.length] === null) k++; for (const q of [-7, 7]) note(music, 'sawtooth', hz(n), t, d * k + 0.1, 0.085, 2600, 0, q); }
      if (b === 0) for (const c of S.chord[bar]) note(music, 'triangle', hz(c), t, d * 7.8, 0.07, 1800);
      if (S.arp) for (const h of [0, 0.5]) note(music, 'square', hz(S.chord[bar][(b * 2 + h * 2) % 3] + 12 + (b & 2 ? 12 : 0)), t + d * h, d * 0.45, 0.022, 3400);
      if (!S.soft) {
        note(music, 'triangle', hz(S.bass[bar] + (b & 1 ? 12 : 0)), t, d * 0.9, 0.24, 900);
        if (b % 4 === 0 || b === 3) note(music, 'sine', 150, t, 0.13, 0.5, 2000, 42);
        if (b === 2 || b === 6) hiss(music, t, 0.14, 0.24, 'bandpass', 1900);
        hiss(music, t, 0.035, b & 1 ? 0.05 : 0.09, 'highpass', 7000);
      } else if (b % 4 === 0) note(music, 'triangle', hz(S.bass[bar] + (b ? 7 : 0)), t, d * 3.6, 0.2, 700);
      step++; when += d;
    }
  }
  const fx = {
    shot: () => note(out, 'square', 1500, ac.currentTime, 0.06, 0.02, 4000, 500),
    hit: () => note(out, 'square', 260, ac.currentTime, 0.05, 0.05, 2500, 160),
    kill: big => { hiss(out, ac.currentTime, big ? 1.6 : 0.35, big ? 0.6 : 0.28, 'lowpass', big ? 2600 : 1700, 90); note(out, 'sine', 160, ac.currentTime, big ? 1 : 0.22, 0.3, 900, 35); },
    hurt: () => { hiss(out, ac.currentTime, 0.3, 0.4, 'lowpass', 1200, 200); note(out, 'sawtooth', 220, ac.currentTime, 0.3, 0.12, 1500, 60); },
    jump: () => note(out, 'square', 320, ac.currentTime, 0.1, 0.035, 2400, 640),
    air: () => note(out, 'square', 480, ac.currentTime, 0.12, 0.04, 3000, 960),
    kick: () => { note(out, 'square', 240, ac.currentTime, 0.08, 0.04, 2400, 520); hiss(out, ac.currentTime, 0.05, 0.12, 'highpass', 3000); },
    dash: () => hiss(out, ac.currentTime, 0.22, 0.2, 'bandpass', 3200, 700),
    fire: () => note(out, 'sawtooth', 700, ac.currentTime, 0.1, 0.03, 2000, 300),
    item: () => [7, 12, 16, 19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.07, 0.3, 0.14, 6000)),
    save: () => [12, 19].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.09, 0.2, 0.11, 6000)),
    door: () => hiss(out, ac.currentTime, 0.4, 0.16, 'bandpass', 500, 2600),
    jam: () => note(out, 'sawtooth', 96, ac.currentTime, 0.16, 0.07, 700, 82),
    steal: () => [9, 6, 3].forEach((n, i) => note(out, 'square', hz(n), ac.currentTime + i * 0.06, 0.1, 0.06, 3000)),
    thud: () => { note(out, 'sine', 110, ac.currentTime, 0.3, 0.4, 600, 40); hiss(out, ac.currentTime, 0.2, 0.25, 'lowpass', 900, 120); },
    alarm: () => [0, 1, 2].forEach(i => note(out, 'sawtooth', 520, ac.currentTime + i * 0.42, 0.34, 0.12, 2200, 390)),
    done: () => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.11, 0.5, 0.14, 6000))
  };
  window.Sound = {
    init, play(name) { if (playing !== name) { playing = name; step = 0; when = 0; } },
    fx(name, v) { if (ac && ac.state === 'running' && !muted) fx[name](v); },
    get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; try { localStorage.setItem('yoiyami-bin.mute', muted ? '1' : '0'); } catch (e) {} },
    hush(on) { if (music) music.gain.value = on ? 0 : 0.55; }
  };
}
