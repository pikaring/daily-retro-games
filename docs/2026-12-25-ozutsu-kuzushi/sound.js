// 大筒くずし：曲と効果音。すべてその場で合成する。
{
  let ac = null, out, music, echo, muted = false, playing = null, step = 0, when = 0;
  try { muted = localStorage.getItem('ozutsu-kuzushi.mute') === '1'; } catch (e) {}
  const hz = n => 440 * 2 ** (n / 12);
  const P = s => s.trim().split(/\s+/).map(v => v === '-' ? null : +v);
  // 半音の番号（0 = A4）。1つ = 8分音符。
  const SONGS = {
    s0: { bpm: 116, bass: [-24, -24, -19, -19, -24, -24, -22, -19], chord: [[-12, -7, -3], [-12, -7, -3], [-7, -3, 2], [-7, -3, 0], [-12, -7, -3], [-12, -7, -3], [-10, -5, -3], [-7, -3, 2]], arp: true,
      lead: P('0 - 2 - 5 - 7 -  9 - 7 - 5 - - -  7 - 9 - 12 - 9 -  7 - - - 5 - - -  0 - 2 - 5 - 7 -  9 - 12 - 14 - - -  12 - 9 - 7 - 5 -  7 - - - - - - -') },
    s1: { bpm: 100, bass: [-26, -26, -21, -24, -26, -26, -19, -24], chord: [[-14, -9, -5], [-14, -9, -5], [-9, -5, -2], [-12, -7, -3], [-14, -9, -5], [-14, -9, -5], [-7, -3, 0], [-12, -7, -3]],
      lead: P('10 - - 7 5 - 3 -  5 - - - -2 - - -  3 - - 5 7 - 10 -  7 - - - - - - -  10 - - 7 5 - 3 -  5 - 7 - 10 - - -  12 - 10 - 7 - 5 -  3 - - - - - - -') },
    s2: { bpm: 132, bass: [-29, -29, -24, -27, -29, -29, -22, -24], chord: [[-5, -2, 2], [-5, -2, 2], [0, 3, 7], [-3, 0, 5], [-5, -2, 2], [-5, -2, 2], [2, 5, 10], [0, 3, 7]], arp: true,
      lead: P('7 - 7 5 7 - 10 -  12 - - - 7 - - -  5 - 5 3 5 - 7 -  10 - - - 5 - - -  7 - 7 5 7 - 10 -  14 - - 12 - - 10 -  12 - 10 - 7 - 5 -  7 - - - - - - -') },
    s3: { bpm: 152, bass: [-24, -24, -23, -23, -24, -24, -19, -17], chord: [[0, 1, 7], [0, 1, 7], [1, 5, 8], [1, 5, 8], [0, 1, 7], [0, 1, 7], [5, 8, 12], [7, 8, 13]], arp: true,
      lead: P('12 - 13 - 12 - 8 -  7 - - - 5 - - -  13 - 12 - 8 - 7 -  5 - - - 1 - - -  12 - 13 - 17 - 13 -  12 - - - 8 - - -  7 - 8 - 12 - 13 -  17 - - - 19 - - -') },
    end: { bpm: 126, bass: [-24, -19, -22, -17], chord: [[0, 5, 9], [5, 9, 12], [2, 7, 10], [7, 12, 14]], arp: true, lead: P('12 - 14 - 17 - 19 -  21 - 19 - 17 - - -  14 - 17 - 19 - 22 -  24 - - - - - - -') },
    title: { bpm: 88, bass: [-24, -22, -19, -17], chord: [[0, 5, 7], [2, 7, 9], [5, 9, 12], [7, 12, 14]], lead: P('12 - - - 9 - 7 -  5 - - - 7 - - -  9 - 12 - 14 - - -  12 - - - - - - -'), soft: true }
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
    fire: () => { hiss(out, ac.currentTime, 0.5, 0.7, 'lowpass', 1800, 80); note(out, 'sine', 120, ac.currentTime, 0.4, 0.6, 700, 30); },
    wood: v => { note(out, 'square', 180 + v * 60, ac.currentTime, 0.07, 0.03 + v * 0.07, 1800, 90); hiss(out, ac.currentTime, 0.06, 0.08 + v * 0.14, 'bandpass', 1400); },
    stone: v => { note(out, 'triangle', 90, ac.currentTime, 0.12, 0.1 + v * 0.3, 900, 50); hiss(out, ac.currentTime, 0.09, 0.08 + v * 0.16, 'highpass', 2600); },
    clang: () => { for (const f of [820, 1230, 1790]) note(out, 'square', f, ac.currentTime, 0.5, 0.035, 5000); },
    off: () => note(out, 'triangle', hz(12 + Math.floor(Math.random() * 3) * 2), ac.currentTime, 0.16, 0.09, 5000),
    boom: () => { hiss(out, ac.currentTime, 1.1, 0.9, 'lowpass', 2600, 60); note(out, 'sine', 90, ac.currentTime, 0.8, 0.7, 600, 26); },
    pick: () => note(out, 'square', 660, ac.currentTime, 0.05, 0.03, 3000),
    empty: () => note(out, 'square', 140, ac.currentTime, 0.1, 0.05, 900, 100),
    clear: () => [0, 5, 7, 12, 17, 19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.1, 0.5, 0.14, 6000)),
    fail: () => [7, 5, 2, 0, -5].forEach((n, i) => note(out, 'triangle', hz(n - 12), ac.currentTime + i * 0.16, 0.4, 0.14, 2000)),
    pop: () => { hiss(out, ac.currentTime, 0.5, 0.3, 'bandpass', 2400, 600); note(out, 'sine', 300, ac.currentTime, 0.2, 0.2, 2000, 80); }
  };
  window.Sound = {
    init, play(name) { if (playing !== name) { playing = name; step = 0; when = 0; } },
    fx(name, v) { if (ac && ac.state === 'running' && !muted) fx[name](v); },
    get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; try { localStorage.setItem('ozutsu-kuzushi.mute', muted ? '1' : '0'); } catch (e) {} },
    hush(on) { if (music) music.gain.value = on ? 0 : 0.55; }
  };
}
