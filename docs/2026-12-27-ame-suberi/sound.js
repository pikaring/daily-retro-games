// 雨すべり：曲と効果音。すべてその場で合成する。
{
  let ac = null, out, music, echo, muted = false, playing = null, step = 0, when = 0;
  let lv = 5;                                 // 流れ。3 からベース、5 で主旋律と手拍子が入る
  try { muted = localStorage.getItem('ame-suberi.mute') === '1'; } catch (e) {}
  const hz = n => 440 * 2 ** (n / 12);
  const P = s => s.trim().split(/\s+/).map(v => v === '-' ? null : +v);
  // 半音の番号（0 = A4）。1つ = 8分音符。
  const SONGS = {
    c0: { bpm: 112, bass: [-21, -21, -24, -19, -21, -21, -17, -19], chord: [[-9, -5, -2], [-9, -5, -2], [-12, -9, -5], [-7, -4, 0], [-9, -5, -2], [-9, -5, -2], [-5, -2, 2], [-7, -4, 0]], arp: true,
      lead: P('3 - 5 - 7 - 10 -  7 - - - 5 - - -  3 - 0 - 3 - 5 -  7 - - - - - 5 -  3 - 5 - 7 - 10 -  12 - - - 10 - 7 -  5 - 7 - 5 - 3 -  5 - - - - - - -') },
    c1: { bpm: 124, bass: [-24, -24, -19, -22, -24, -24, -17, -19], chord: [[-12, -7, -5], [-12, -7, -5], [-7, -5, 0], [-10, -5, -3], [-12, -7, -5], [-12, -7, -5], [-5, 0, 2], [-7, -5, 0]], arp: true,
      lead: P('0 - 2 5 7 - 5 -  7 - 9 - 7 - - -  5 - 7 9 12 - 9 -  7 - - - 5 - - -  0 - 2 5 7 - 5 -  9 - 12 - 14 - - -  12 - 9 - 7 - 5 -  7 - - - - - - -') },
    c2: { bpm: 142, bass: [-26, -26, -22, -24, -26, -26, -19, -21], chord: [[-2, 1, 5], [-2, 1, 5], [-6, -2, 1], [-4, 0, 3], [-2, 1, 5], [-2, 1, 5], [-7, -2, 1], [-4, 0, 3]], arp: true,
      lead: P('10 - 10 8 10 - 13 -  15 - - - 10 - - -  8 - 8 6 8 - 10 -  13 - - - 8 - - -  10 - 10 8 10 - 13 -  17 - - 15 - - 13 -  15 - 13 - 10 - 8 -  10 - - - - - - -') },
    end: { bpm: 120, bass: [-24, -19, -22, -17], chord: [[0, 5, 9], [5, 9, 12], [2, 7, 10], [7, 12, 14]], arp: true, lead: P('12 - 14 - 17 - 19 -  21 - 19 - 17 - - -  14 - 17 - 19 - 22 -  24 - - - - - - -') },
    title: { bpm: 84, bass: [-21, -24, -19, -17], chord: [[-9, -5, -2], [-12, -9, -5], [-7, -4, 0], [-5, -2, 2]], lead: P('7 - - - 5 - 3 -  5 - - - - - 3 -  7 - 10 - 12 - - -  10 - - - - - - -'), soft: true }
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
      if (n !== null && lv >= 5) { let k = 1; while (k < 6 && S.lead[(i + k) % S.lead.length] === null) k++; for (const q of [-7, 7]) note(music, 'sawtooth', hz(n), t, d * k + 0.1, 0.085, 2600, 0, q); }
      if (b === 0) for (const c of S.chord[bar]) note(music, 'triangle', hz(c), t, d * 7.8, 0.07, 1800);
      if (S.arp) for (const h of [0, 0.5]) note(music, 'square', hz(S.chord[bar][(b * 2 + h * 2) % 3] + 12 + (b & 2 ? 12 : 0)), t + d * h, d * 0.45, 0.022, 3400);
      if (!S.soft) {
        if (lv >= 3) note(music, 'triangle', hz(S.bass[bar] + (b & 1 ? 12 : 0)), t, d * 0.9, 0.24, 900);
        if (b % 4 === 0 || b === 3) note(music, 'sine', 150, t, 0.13, 0.5, 2000, 42);
        if (lv >= 5 && (b === 2 || b === 6)) for (const q of [0, 0.012, 0.026]) hiss(music, t + q, 0.09, 0.2, 'bandpass', 1500);
        hiss(music, t, 0.035, b & 1 ? 0.05 : 0.09, 'highpass', 7000);
      } else if (b % 4 === 0) note(music, 'triangle', hz(S.bass[bar] + (b ? 7 : 0)), t, d * 3.6, 0.2, 700);
      step++; when += d;
    }
  }
  const fx = {
    level: v => [0, 4, 7].forEach((n, i) => note(out, 'triangle', hz(n + v * 2), ac.currentTime + i * 0.05, 0.18, 0.1, 6000)),
    crash: () => { hiss(out, ac.currentTime, 0.4, 0.6, 'lowpass', 2200, 120); note(out, 'square', 140, ac.currentTime, 0.25, 0.2, 900, 50); },
    fall: () => { note(out, 'sawtooth', 600, ac.currentTime, 0.7, 0.14, 2400, 70); hiss(out, ac.currentTime + 0.5, 0.5, 0.5, 'bandpass', 900, 300); },
    jump: v => { note(out, 'square', 240, ac.currentTime, 0.3, 0.1, 3000, v ? 1400 : 900); hiss(out, ac.currentTime, 0.25, 0.25, 'highpass', 3000); },
    land: () => { hiss(out, ac.currentTime, 0.35, 0.5, 'bandpass', 1600, 500); note(out, 'sine', 110, ac.currentTime, 0.15, 0.4, 600, 50); },
    scrape: () => hiss(out, ac.currentTime, 0.12, 0.2, 'bandpass', 3200),
    splash: () => hiss(out, ac.currentTime, 0.1, 0.08, 'highpass', 5000),
    near: v => [0, 5].forEach((n, i) => note(out, 'square', hz(7 + v * 2 + n), ac.currentTime + i * 0.05, 0.12, 0.07, 5000)),
    lamp: () => [12, 19].forEach((n, i) => note(out, 'sine', hz(n), ac.currentTime + i * 0.06, 0.4, 0.12, 8000)),
    open: () => hiss(out, ac.currentTime, 0.22, 0.3, 'bandpass', 700, 2600),
    dobon: () => { note(out, 'sine', 180, ac.currentTime, 0.3, 0.5, 700, 48); hiss(out, ac.currentTime, 0.5, 0.6, 'lowpass', 1800, 300); },
    gust: () => hiss(out, ac.currentTime, 1.6, 0.22, 'bandpass', 500, 1500),
    steam: () => hiss(out, ac.currentTime, 0.4, 0.3, 'highpass', 4200),
    ring: v => { hiss(out, ac.currentTime, 0.9, 0.7, 'lowpass', 2400, 200); [0, 4, 7, 12].slice(0, 2 + v).forEach((n, i) => note(out, 'triangle', hz(n + 5), ac.currentTime + 0.1 + i * 0.07, 0.5, 0.13, 6000)); },
    clear: () => [0, 5, 7, 12, 17, 19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.1, 0.5, 0.14, 6000)),
    fail: () => [7, 5, 2, 0, -5].forEach((n, i) => note(out, 'triangle', hz(n - 12), ac.currentTime + i * 0.16, 0.4, 0.14, 2000))
  };
  // 雨の音。細かい雑音を、ずっと小さく鳴らす。
  let rainG = null;
  function rain(on) {
    if (!ac) return;
    if (!rainG) { hiss(out, ac.currentTime, 0.01, 0.0001, 'highpass', 4000); const s = ac.createBufferSource(), f = ac.createBiquadFilter(); rainG = ac.createGain(); s.buffer = nb; s.loop = true; f.type = 'highpass'; f.frequency.value = 3600; rainG.gain.value = 0; s.connect(f).connect(rainG).connect(out); s.start(); }
    rainG.gain.setTargetAtTime(on === true ? 0.05 : on || 0, ac.currentTime, 0.3);
  }
  window.Sound = {
    init, rain, level(n) { lv = n; }, play(name) { if (playing !== name) { playing = name; step = 0; when = 0; } lv = 5; },
    fx(name, v) { if (ac && ac.state === 'running' && !muted) fx[name](v); },
    get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; try { localStorage.setItem('ame-suberi.mute', muted ? '1' : '0'); } catch (e) {} },
    hush(on) { if (music) music.gain.value = on ? 0 : 0.55; }
  };
}
