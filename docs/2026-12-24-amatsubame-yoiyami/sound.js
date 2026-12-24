// アマツバメ：曲と効果音。すべてその場で合成する。
{
  let ac = null, out, music, echo, muted = false, playing = null, step = 0, when = 0;
  try { muted = localStorage.getItem('amatsubame-cyber.mute') === '1'; } catch (e) {}
  const hz = n => 440 * 2 ** (n / 12);
  const P = s => s.trim().split(/\s+/).map(v => v === '-' ? null : +v);
  // 半音の番号（0 = A4）。1つ = 8分音符。
  const SONGS = {
    stage: { bpm: 140, bass: [-31, -31, -35, -33, -31, -31, -28, -33], chord: [[-7, -4, 0], [-7, -4, 3], [-11, -7, -4], [-9, -5, -2], [-7, -4, 0], [-7, -4, 3], [-4, 0, 3], [-9, -5, 0]], arp: true,
      lead: P('5 - - - 0 - 3 -  5 - - 8 - - 7 -  8 - - 7 - - 3 -  -2 - - 2 - - 3 -  5 - - - 12 - 10 -  8 - - 12 - - 15 -  15 - - 12 - - 7 -  14 - - - 7 - - -') },
    boss: { bpm: 168, bass: [-24, -24, -23, -23, -24, -24, -21, -20], chord: [[0, 3, 6], [0, 3, 6], [1, 4, 7], [1, 4, 7], [0, 3, 6], [0, 3, 6], [3, 6, 9], [4, 7, 10]],
      lead: P('12 - 11 - 12 - 7 -  6 - - - 3 - - -  13 - 12 - 13 - 8 -  7 - - - 4 - - -  12 - 15 - 12 - 18 -  15 - - - 12 - - -  15 - 18 - 21 - 18 -  22 - - - 20 - - -') },
    title: { bpm: 96, bass: [-24, -28, -26, -24], chord: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 4, 7]], lead: P('7 - - - 12 - - -  8 - - - 3 - - -  5 - - - 10 - 9 -  7 - - - - - - -'), soft: true }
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
    shot: () => note(out, 'square', 1500, ac.currentTime, 0.06, 0.018, 4000, 500),
    lock: n => { note(out, 'square', hz(10 + n * 2), ac.currentTime, 0.07, 0.06, 5000); },
    launch: () => hiss(out, ac.currentTime, 0.4, 0.2, 'bandpass', 500, 3500),
    hit: () => note(out, 'square', 260, ac.currentTime, 0.05, 0.05, 2500, 160),
    ping: () => note(out, 'triangle', 1800, ac.currentTime, 0.12, 0.08, 6000, 1700),
    kill: big => { hiss(out, ac.currentTime, big ? 1.4 : 0.4, big ? 0.6 : 0.3, 'lowpass', big ? 2600 : 1700, 90); note(out, 'sine', 160, ac.currentTime, big ? 1 : 0.25, 0.3, 900, 35); },
    chain: k => note(out, 'square', hz(5 + [0, 2, 4, 7, 9, 12, 14][Math.min(6, k)]), ac.currentTime, 0.14, 0.07, 5000),
    roll: () => hiss(out, ac.currentTime, 0.35, 0.18, 'bandpass', 2800, 600),
    deflect: () => note(out, 'square', 900, ac.currentTime, 0.12, 0.08, 6000, 2200),
    hurt: () => { hiss(out, ac.currentTime, 0.35, 0.45, 'lowpass', 1200, 200); note(out, 'sawtooth', 220, ac.currentTime, 0.3, 0.12, 1500, 60); },
    ring: () => [12, 16, 19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.055, 0.2, 0.14, 6000)),
    gate: () => [19, 24].forEach((n, i) => note(out, 'triangle', hz(n), ac.currentTime + i * 0.07, 0.15, 0.11, 6000)),
    alarm: () => [0, 1, 2].forEach(i => note(out, 'sawtooth', 520, ac.currentTime + i * 0.42, 0.34, 0.12, 2200, 390))
  };
  window.Sound = {
    init, play(name) { if (playing !== name) { playing = name; step = 0; when = 0; } },
    fx(name, v) { if (ac && ac.state === 'running' && !muted) fx[name](v); },
    get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; try { localStorage.setItem('amatsubame-cyber.mute', muted ? '1' : '0'); } catch (e) {} },
    hush(on) { if (music) music.gain.value = on ? 0 : 0.55; }
  };
}
