// 大筒くずし：進行、入力、背景、演出。
{
  const $ = id => document.getElementById(id), cv = $('c'), W = R3.W, H = R3.H, T = R3.TEX, ST = Sim.STAGES;
  R3.init(cv); const g = R3.ctx; 
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const store = (k, v) => { try { localStorage.setItem('ozutsu-kuzushi.' + k, JSON.stringify(v)); } catch (e) {} };
  const load = k => { try { return JSON.parse(localStorage.getItem('ozutsu-kuzushi.' + k)); } catch (e) { return null; } };
  const LOOK = [
    { bg: 0, ground: T.sand, sky: [[106, 184, 232], [190, 228, 240], [255, 224, 176]], song: 's0' },                    // 浜の砦：朝の浜
    { bg: 1, ground: T.moss, sky: [[120, 200, 176], [176, 226, 196], [226, 244, 204]], song: 's1' },                    // 竹林の砦：昼の竹林
    { bg: 1, ground: T.sand, sky: [[236, 150, 90], [250, 200, 130], [255, 236, 180]], song: 's1' },                     // 峠の関：夕方の竹林
    { bg: 2, glow: true, ground: T.cobble, sky: [[80, 52, 120], [214, 96, 96], [255, 190, 96]], song: 's2' },           // 大手門：夕暮れの城下
    { bg: 0, ground: T.moss, sky: [[170, 200, 220], [214, 228, 232], [250, 240, 220]], song: 's0' },                    // 堀の橋：朝霧
    { bg: 0, glow: true, ground: T.cobble, sky: [[70, 60, 130], [200, 120, 150], [255, 200, 160]], song: 's2' },        // 二の丸：明け方
    { bg: 2, glow: true, party: true, ground: T.night, sky: [[14, 10, 50], [50, 30, 90], [120, 60, 110]], song: 's3' }, // 火薬蔵：夜。遠くで火の手
    { bg: 3, glow: true, ground: T.night, sky: [[10, 10, 44], [24, 26, 82], [52, 50, 120]], song: 's3' },               // 本丸：月夜の天守
    // 赤神城：山の城。秋の山から、雪の本丸へ
    { bg: 1, ground: T.moss, sky: [[110, 170, 220], [200, 220, 220], [250, 230, 190]], song: 's0' },
    { bg: 1, ground: T.sand, sky: [[226, 130, 70], [246, 180, 110], [255, 226, 170]], song: 's1' },
    { bg: 0, ground: T.moss, sky: [[150, 190, 226], [210, 226, 236], [250, 244, 226]], song: 's0' },
    { bg: 2, glow: true, ground: T.cobble, sky: [[96, 60, 110], [220, 110, 90], [255, 200, 110]], song: 's2' },
    { bg: 0, ground: T.snow, sky: [[150, 170, 200], [200, 210, 226], [236, 240, 246]], song: 's1' },
    { bg: 0, ground: T.snow, sky: [[120, 140, 190], [180, 190, 220], [230, 226, 236]], song: 's2' },
    { bg: 3, glow: true, ground: T.snow, sky: [[20, 24, 70], [50, 56, 120], [110, 110, 170]], song: 's3' },
    { bg: 3, glow: true, ground: T.snow, sky: [[12, 14, 50], [30, 34, 96], [70, 76, 150]], song: 's3' },
    // 東埠頭城：海の上の城
    { bg: 0, ground: T.wave, sky: [[96, 180, 236], [180, 226, 244], [255, 236, 190]], song: 's0' },
    { bg: 0, ground: T.wave, sky: [[70, 160, 230], [150, 210, 240], [226, 244, 250]], song: 's1' },
    { bg: 0, ground: T.wave, sky: [[120, 190, 226], [210, 230, 226], [255, 240, 200]], song: 's0' },
    { bg: 0, ground: T.wave, sky: [[240, 140, 80], [250, 190, 120], [255, 230, 170]], song: 's2' },
    { bg: 2, glow: true, ground: T.wave, sky: [[90, 56, 120], [226, 100, 90], [255, 196, 100]], song: 's2' },
    { bg: 0, glow: true, ground: T.wave, sky: [[60, 60, 130], [170, 110, 150], [250, 190, 160]], song: 's1' },
    { bg: 3, glow: true, ground: T.wave, sky: [[16, 20, 60], [40, 50, 110], [90, 90, 160]], song: 's3' },
    { bg: 3, glow: true, party: true, ground: T.wave, sky: [[10, 12, 46], [26, 30, 90], [60, 60, 130]], song: 's3' },
    // 宵闇城：夜の城
    { bg: 2, glow: true, ground: T.cobble, sky: [[70, 44, 110], [190, 80, 100], [250, 170, 90]], song: 's1' },
    { bg: 2, glow: true, ground: T.cobble, sky: [[50, 36, 100], [150, 60, 110], [226, 130, 100]], song: 's2' },
    { bg: 2, glow: true, ground: T.night, sky: [[30, 24, 80], [100, 44, 110], [190, 90, 110]], song: 's2' },
    { bg: 3, glow: true, ground: T.night, sky: [[20, 18, 64], [60, 36, 100], [130, 60, 110]], song: 's1' },
    { bg: 3, glow: true, ground: T.night, sky: [[12, 12, 50], [36, 30, 90], [80, 50, 120]], song: 's2' },
    { bg: 2, glow: true, party: true, ground: T.night, sky: [[16, 10, 50], [56, 30, 90], [130, 60, 110]], song: 's3' },
    { bg: 3, glow: true, ground: T.night, sky: [[8, 8, 40], [20, 22, 76], [46, 44, 110]], song: 's3' },
    { bg: 3, glow: true, party: true, ground: T.night, sky: [[6, 6, 34], [16, 16, 64], [40, 36, 100]], song: 's3' }
  ];
  // 面の前の口上。who：'g' は城主、'p' は砲手。
  const BOSS = '城主　鬼瓦玄蕃', ME = '砲手';
  const TALK = [
    [['g', '松城を攻めるとは、身の程知らずよ。'], ['g', '浜の砦から本丸まで、守りは八つ。どの櫓にも、わしの侍を置いてある。'], ['g', '侍をすべて倒さねば、先へは進めぬぞ。'], ['p', '櫓ごと崩せば、まとめて落ちます。'], ['g', 'ならば崩してみせい！']],
    [['g', '浜の砦は小手調べ。竹林の砦は、石垣の柱で組んである。']],
    [['g', '峠の関は横に長いぞ。弾が足りるかな。']],
    [['g', 'ここが大手門じゃ。鉄で固めた。帰るなら今のうちよ。'], ['p', '重いものほど、足もとを抜けばよく落ちる。']],
    [['g', '堀の橋を落とされては困る。……いや、落とせるものか。']],
    [['g', '二の丸には盾を出した。弾など、はね返してくれる。']],
    [['g', '火薬蔵には近づくな！　近づくなと言うておる！']],
    [['g', 'よくぞ本丸まで来た。ここの侍は十人。柱は鉄じゃ。'], ['p', 'では、足もとから崩します。'], ['g', 'ぐぬぬ……盾を出せい！']],
    [['g', '松城は落ちたが、わしは赤神城へ移ったぞ。'], ['g', '山の城は、石垣が高い。屋根には大岩を載せてある。'], ['p', '岩は、押せば転がります。'], ['g', '……余計なことに気づくでない！']],
    [['g', '岩棚の石は、ただ積んだだけじゃ。板は留めてあるがな。']],
    [['g', '赤神大橋じゃ。橋の下の鐘には触るなよ。'], ['p', '吊ってある物は、撃てば揺れます。']],
    [['g', '鐘つき堂の鐘は大きいぞ。綱も長い。']],
    [['g', '兵糧蔵は四方が土壁じゃ。盾も出した。']],
    [['g', '二の曲輪は横に長い。端から端まで、弾が足りるかな。']],
    [['g', '隠し砦をよく見つけたな。芯の柱は鉄じゃ。']],
    [['g', '赤神の本丸は、石垣が三段。てっぺんの岩は、わしの自慢じゃ。'], ['p', 'では、その岩から落とします。'], ['g', 'やめい！']],
    [['g', '赤神城も落ちたか……。だが、東埠頭城は海の上じゃ。'], ['g', '荷を吊るやぐらを、いくつも建ててある。'], ['p', '吊り荷は、振れば当たります。'], ['g', 'ぐぬ……。']],
    [['g', '荷揚げ場には、荷を2つ吊ってある。下の火薬箱には近づくな。']],
    [['g', '番所は、水瓶の上に板を渡して建てた。うまい工夫じゃろう。'], ['p', '瓶は、当たれば割れます。'], ['g', '……しまった。']],
    [['g', '水門は鉄の柱じゃ。門の中にも荷を吊った。']],
    [['g', '灯明台は細くて高い。倒せるものなら倒してみよ。']],
    [['g', '船蔵は奥が深いぞ。奥の侍まで届くかな。']],
    [['g', '潮見櫓は3つ並べて、板でつないである。盾は2枚じゃ。']],
    [['g', '東埠頭の本丸も、水瓶の上に建てた。'], ['p', 'また瓶ですか。'], ['g', '石も混ぜてある！　今度は崩れぬ！']],
    [['g', '城を3つも落とされるとは……。残るは宵闇城だけじゃ。'], ['g', 'ここには、岩も鐘も盾も、すべて置いた。'], ['p', '全部、使わせてもらいます。'], ['g', '使うな！']],
    [['g', '太鼓櫓の太鼓は、鐘で代用した。細かいことは気にするな。']],
    [['g', '枡形門じゃ。門を抜けても、横から櫓がにらんでおる。']],
    [['g', '狭間の塀は2階建て。土壁の裏に侍がおるぞ。']],
    [['g', '月見櫓も、水瓶に載せた。……いや、言うでない。']],
    [['g', '武者走りは橋が2本。上も下も侍じゃ。']],
    [['g', '小天守まで来たか。ここを抜かれると、もう後がない。']],
    [['g', 'ここが宵闇城の大天守。四重の天守に、侍は十二人。盾は3枚じゃ。'], ['p', '長い城攻めでした。'], ['g', 'まだ終わっておらぬ！　かかれい！']]
  ];
  const LASTS = ['見事……。松城は、そなたのものじゃ。', '赤神城まで落とすとは……。山を下りるぞ。', '海の城も落ちたか……。舟を出せい。', '参った。四つの城は、すべてそなたのものじゃ。'];
  // 城ごとの、全体の評価 S の点。A は S の 0.75倍、B は 0.5倍。
  const RANK = [100000, 90000, 110000, 135000], CN = Sim.CASTLES;

  // ---- 背景（空と遠景）。動かない部分は先に描いておく ----
  const HZ = 107;
  function makeBg(n) {
    const i = LOOK[n].bg, c = document.createElement('canvas'); c.width = W; c.height = H; const b = c.getContext('2d'), S = LOOK[n].sky;
    const R = (x, y, w, h, col) => { b.fillStyle = col; b.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    for (let y = 0; y < HZ; y++) { const t = y / HZ * 2, k = Math.min(1, Math.floor(t)), f = t - k, band = Math.floor(f * 6) / 6 + ((y & 1) && (f * 6 % 1) > 0.5 ? 1 / 6 : 0), col = S[k].map((v, n) => (v + (S[k + 1][n] - v) * Math.min(1, band)) & 0xf8); R(0, y, W, 1, `rgb(${col})`); }
    const disc = (cx, cy, r, col) => { b.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); b.fillRect(cx - w, cy + y, w * 2, 1); } };
    const hill = (x0, x1, top, col, seed) => { b.fillStyle = col; for (let x = x0; x < x1; x++) { const t = (x - x0) / (x1 - x0), h = Math.sin(t * 3.14) * (HZ - top) * (0.8 + 0.2 * Math.sin(t * 9 + seed)); b.fillRect(x, HZ - Math.round(h), 1, Math.round(h)); } };
    if (i === 0) {
      disc(58, 66, 15, '#fff0b8'); disc(58, 66, 12, '#fffbe0');
      hill(120, 250, 84, '#8ab4d0', 1); hill(-20, 90, 92, '#9cc4dc', 3); hill(170, 280, 96, '#6e9cc0', 5);
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 3 ? '#b8e0f0' : y < HZ + 12 ? '#58a8d8' : '#3888c8');
    } else if (i === 1) {
      for (const [n, col, lo, hi, leaf] of [[26, '#88c0a0', 8, 60, '#9cd0ac'], [18, '#4a9470', 0, 40, '#5aa880'], [11, '#2a6e50', -10, 20, '#34805c']]) for (let k = 0; k < n; k++) {
        const x = Math.round(rnd(k * 7 + n) * W), top = lo + rnd(k + n * 3) * (hi - lo), w = n > 20 ? 2 : n > 12 ? 3 : 5;
        R(x, top, w, HZ + 28 - top, col); for (let y = top + 10; y < HZ + 28; y += 14 + (k % 3) * 3) R(x - 1, y, w + 2, 1, leaf);
        for (let q = 0; q < 5; q++) R(x - 8 + rnd(k * 9 + q) * 16, top - 4 + rnd(k + q * 5) * 22, 5 + w, 2, leaf);
      }
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 4 ? '#4a8a58' : '#3a7448');
    } else if (i === 2) {
      disc(128, 100, 24, '#ffd070'); disc(128, 100, 20, '#fff0a0');
      for (let k = 0; k < 6; k++) R(20 + k * 40 + rnd(k) * 16, 30 + rnd(k + 4) * 44, 30 + rnd(k + 8) * 30, 2, k % 2 ? '#c06088' : '#8a4a90');
      hill(-30, 120, 80, '#5a2e60', 2); hill(150, 300, 74, '#5a2e60', 6);
      const tier = (cx, y, w, col) => { R(cx - w / 2, y, w, 7, col); b.fillStyle = col; for (let k = 0; k < 4; k++) b.fillRect(Math.round(cx - w / 2 - 5 + k), y - 1 - k + 3, Math.round(w + 10 - k * 2), 1); };
      [[212, 88, 34], [212, 77, 26], [212, 67, 18], [212, 59, 10]].forEach(([x, y, w]) => tier(x, y, w, '#3a1c44')); R(195, 95, 34, 14, '#3a1c44');
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, '#3a1c44');
      for (let k = 0; k < 30; k++) { const x = rnd(k * 3) * W, w = 10 + rnd(k + 9) * 14, y = HZ - 6 + rnd(k * 5) * 26; b.fillStyle = '#4c2452'; for (let q = 0; q < 4; q++) b.fillRect(Math.round(x - q), Math.round(y + q), Math.round(w + q * 2), 1); R(x, y + 4, w, 7, '#2e1638'); }
    } else {
      for (let k = 0; k < 70; k++) R(rnd(k) * W, rnd(k + 70) * (HZ - 10), 1, 1, k % 5 ? '#b8c0f0' : '#ffffff');
      disc(204, 36, 14, '#fff8d0'); disc(199, 32, 3, '#e8dcae'); disc(209, 41, 2, '#e8dcae');
      hill(-40, 130, 70, '#161646', 1); hill(120, 300, 80, '#12123c', 4);
      const tier = (cx, y, w) => { R(cx - w / 2, y, w, 11, '#1c1c50'); b.fillStyle = '#0c0c30'; for (let k = 0; k < 5; k++) b.fillRect(Math.round(cx - w / 2 - 8 + k * 1.5), y - 1 - k + 4, Math.round(w + 16 - k * 3), 1); };
      [[70, 92, 64], [70, 76, 50], [70, 61, 36], [70, 47, 22]].forEach(([x, y, w]) => tier(x, y, w)); R(60, 37, 20, 4, '#0c0c30'); R(69, 31, 2, 6, '#ffd870');
      for (let y = HZ; y < 136; y++) R(0, y, W, 1, y < HZ + 2 ? '#3a3a88' : '#16204e');
    }
    return c;
  }
  const BG = LOOK.map((_, i) => makeBg(i)), work = document.createElement('canvas'); work.width = W; work.height = H; const wg = work.getContext('2d', { willReadFrequently: true });
  function bgPixels(n, clock, party, off) {
    const i = LOOK[n].bg;
    const t = calm ? 0 : clock, R = (x, y, w, h, col) => { wg.fillStyle = col; wg.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    wg.setTransform(1, 0, 0, 1, 0, 0); wg.fillStyle = `rgb(${LOOK[n].sky[0]})`; wg.fillRect(0, 0, W, H); wg.setTransform(1, 0, 0, 1, 0, off);      // 見下ろす角度に合わせて、遠景を上下にずらす
    wg.drawImage(BG[n], 0, 0);
    if (i === 0) {
      for (let k = 0; k < 5; k++) { const x = (rnd(k) * 340 + t * (3 + k)) % 340 - 60, y = 14 + k * 13; for (const [dx, dy, w] of [[0, 4, 44], [6, 0, 26], [22, 2, 30], [10, 8, 40]]) R(x + dx, y + dy, w, 5, dy === 8 ? '#dcecf4' : '#ffffff'); }
      for (let k = 0; k < 26; k++) if (rnd(k + Math.floor(t * 3 + k * 0.37)) > 0.45) R(rnd(k * 3) * W, HZ + 4 + rnd(k * 7) * 24, 3 + rnd(k) * 6, 1, '#e8f8ff');
    } else if (i === 1) {
      for (let k = 0; k < 14; k++) { const y = (rnd(k) * 150 + t * (14 + k % 5 * 4)) % 150 - 10, x = rnd(k * 5) * W + Math.sin(t * 1.3 + k) * 10; R(x, y, 3, 1, '#c8e8a0'); R(x + 1, y + 1, 2, 1, '#7ab870'); }
      wg.globalAlpha = 0.18; for (let k = 0; k < 4; k++) { wg.fillStyle = '#ffffe0'; wg.beginPath(); const x = 30 + k * 60 + Math.sin(t * 0.3 + k) * 6; wg.moveTo(x, 0); wg.lineTo(x + 16, 0); wg.lineTo(x - 30, 136); wg.lineTo(x - 56, 136); wg.fill(); } wg.globalAlpha = 1;
    } else if (i === 2) {
      for (let k = 0; k < 3; k++) { const x = (rnd(k + 3) * 300 + t * (9 + k * 3)) % 300 - 20, y = 34 + k * 14 + Math.sin(t * 2 + k) * 3, f = Math.sin(t * 9 + k) > 0 ? 1 : -1; R(x, y, 2, 1, '#2a1430'); R(x - 2, y - f, 2, 1, '#2a1430'); R(x + 2, y - f, 2, 1, '#2a1430'); }
      for (let k = 0; k < 30; k++) { const x = rnd(k * 3) * W, w = 10 + rnd(k + 9) * 14, y = HZ - 6 + rnd(k * 5) * 26; if (rnd(k + Math.floor(t * 0.7 + k * 0.3)) > 0.3) R(x + 2 + (k % 3) * 3, y + 6, 2, 2, '#ffd070'); }
    } else {
      for (let k = 0; k < 12; k++) if (Math.sin(t * 3 + k * 2.1) > 0.5) R(rnd(k * 5) * W, rnd(k * 5 + 70) * (HZ - 10), 1, 1, '#ffffff');
      for (let k = 0; k < 12; k++) if (rnd(k + Math.floor(t * 0.5 + k * 0.4)) > 0.35) R(46 + (k % 4) * 13 + (k > 7 ? 6 : 0), 97 - Math.floor(k / 4) * 16, 3, 4, '#ffd870');
      for (let k = 0; k < 10; k++) R(196 + Math.sin(t * 2 + k) * (2 + k), HZ + 4 + k * 2.6, 14 - k, 1, '#c8c890');
    }
    if (party) for (let k = 0; k < 3; k++) {                                            // 花火
      const u = clock / 2.4 + k * 0.37, n = Math.floor(u), f = u - n, cx = 40 + rnd(n * 3 + k) * 176, cy = 20 + rnd(n * 7 + k) * 50, col = ['#ffe070', '#ff8090', '#90e0ff', '#b0ffb0'][(n + k) % 4];
      if (f < 0.12) R(cx, cy + (0.12 - f) * 500, 1, 4, '#ffffff');
      else if (f < 0.9) for (let q = 0; q < 28; q++) { const a = q / 28 * 6.283, r = (f - 0.12) * (q % 2 ? 46 : 30); if (rnd(q + n) > f - 0.2) R(cx + Math.cos(a) * r, cy + Math.sin(a) * r + (f - 0.12) * (f - 0.12) * 30, f < 0.5 ? 2 : 1, f < 0.5 ? 2 : 1, col); }
    }
    return new Uint32Array(wg.getImageData(0, 0, W, H).data.buffer);
  }

  // ---- 口上の顔。城主は兜と面頬、砲手は陣笠 ----
  function face(who) {
    const c = document.createElement('canvas'); c.width = c.height = 32; const b = c.getContext('2d'), R = (x, y, w, h, col) => { b.fillStyle = col; b.fillRect(x, y, w, h); };
    const sym = (x, y, w, h, col) => { R(x, y, w, h, col); R(32 - x - w, y, w, h, col); };
    if (who === 'g') {
      R(0, 0, 32, 32, '#2a1430'); R(0, 22, 32, 10, '#3a1c44');
      for (let k = 0; k < 9; k++) sym(4 + k, 1 + Math.round(k * k * 0.12), 2, 2, '#ffd060');           // 前立て（三日月）
      for (let k = 0; k < 6; k++) sym(4 + k, 3 + Math.round(k * k * 0.12), 1, 1, '#c08a30');
      R(9, 8, 14, 3, '#30303c'); R(7, 10, 18, 4, '#22222c'); R(8, 9, 16, 1, '#5a5a70'); R(14, 6, 4, 3, '#ffd060'); R(15, 7, 2, 1, '#c03030');
      sym(4, 13, 4, 7, '#22222c'); sym(3, 15, 2, 6, '#b02828'); sym(5, 14, 1, 6, '#ffd060');           // しころ
      R(9, 14, 14, 4, '#e0b890'); R(9, 14, 14, 1, '#a07858'); sym(10, 15, 4, 1, '#1c1420'); sym(11, 16, 2, 1, '#ffffff'); sym(12, 16, 1, 1, '#c03030'); sym(10, 14, 5, 1, '#3a2a2a');
      R(8, 18, 16, 6, '#7a1c20'); R(9, 18, 14, 1, '#b02828'); R(14, 17, 4, 3, '#901c20'); sym(11, 20, 3, 1, '#f0f0f0'); R(12, 22, 8, 1, '#1c1420'); for (let x = 12; x < 20; x += 2) R(x, 21, 1, 1, '#f0f0f0');   // 面頬
      sym(10, 23, 2, 3, '#c8c8d0'); R(13, 24, 6, 4, '#c8c8d0');                                     // ひげ
      sym(0, 25, 9, 7, '#b02828'); sym(0, 25, 9, 1, '#ffd060'); sym(1, 28, 8, 1, '#ffd060'); R(9, 27, 14, 5, '#22222c'); R(14, 28, 4, 4, '#ffd060');
    } else {
      R(0, 0, 32, 32, '#16304a'); R(0, 22, 32, 10, '#1e4060');
      for (let k = 0; k < 7; k++) R(15 - k * 2, 4 + k, 2 + k * 4, 1, k < 2 ? '#e8d8a0' : '#c0a860'); R(3, 11, 26, 1, '#7a6430'); R(15, 3, 2, 1, '#e8d8a0');     // 陣笠
      R(10, 12, 12, 9, '#e8c098'); R(10, 12, 12, 2, '#a07858'); sym(12, 15, 2, 1, '#1c1420'); R(14, 19, 4, 1, '#904838'); R(15, 16, 2, 2, '#d0a078'); sym(9, 13, 1, 6, '#2a2a34');
      R(12, 21, 8, 2, '#e8c098'); sym(2, 24, 12, 8, '#2a4a7a'); R(12, 23, 8, 9, '#f0f0f0'); R(15, 23, 2, 9, '#2a4a7a'); sym(3, 24, 10, 1, '#5a8ac0');
    }
    return c.toDataURL();
  }
  const FACE = { g: face('g'), p: face('p') };

  // ---- 状態 ----
  let s = Sim.create(0), mode = 'title', stage = 0, total = 0, retries = 0, shots = 0, clock = 0, bot = null, intro = 0, endT = 0;
  const bests = load('bests') || [load('best')];
  const aim = { x: 0, y: 3 }; let firing = false, tapFire = 0, recoil = 0, shake = 0, flash = 0, parts = [], booms = [], trail = [], cardT = 0, lastFx = {}, freeze = 0, white = 0, pops = [], combo = null, hover = '';
  const HEAD = { side: T.kabuto, front: T.kao };
  const recs = load('rec') || [], NAME = { w: '木・ピンで留めてある', s: '石垣・重い', i: '鉄・とても重い', k: '水瓶・当たると割れる', m: '土壁・当たると崩れる', r: '瓦屋根・重い', R: '大岩・押すと転がる', H: '吊り鐘・撃つと揺れる', b: '火薬箱・爆発する', D: 'だるま・2,000点' }, touch = matchMedia('(pointer: coarse)').matches;
  const keys = {};
  function show(id) { for (const k of ['title', 'result', 'fail', 'end', 'pause', 'talk']) $(k).hidden = k !== id; }
  let talkQ = [], talkN = 0, seen = -1;
  function say() { const [who, txt] = talkQ[0]; $('who').textContent = who === 'g' ? BOSS : ME; $('line').textContent = txt; $('face').src = FACE[who]; $('talk').className = 'panel ' + who; }
  // 面に入る。初めて入る面では、先に口上を出す。
  function enter(n, keep) { if (n > seen && !bot) { seen = n; talkQ = TALK[n].slice(); talkN = n; stage = n; s = Sim.create(n); if (!keep) { total = 0; retries = 0; shots = 0; } parts = []; booms = []; pops = []; mode = 'talk'; show('talk'); say(); Sound.init(); Sound.play(LOOK[n].song); } else begin(n, keep); }
  function nextLine() { talkQ.shift(); if (talkQ.length) say(); else begin(talkN, true); }
  function card(a, b) { $('card').innerHTML = `<b>${a}</b><i>${b}</i>`; cardT = 2.2; }
  function begin(n, keep) {
    stage = n; s = Sim.create(n); mode = 'play'; parts = []; booms = []; trail = []; pops = []; combo = null; freeze = 0; intro = calm ? 0 : 1; aim.x = 0; aim.y = Sim.TY + 1.4; firing = false; endT = 0;
    if (!keep) { total = 0; retries = 0; shots = 0; }
    show(''); Sound.init(); Sound.play(LOOK[n].song); card(ST[n].name, `${CN[n >> 3]} ${n % 8 + 1}/8　目標 ${ST[n].par}発` + (recs[n] ? `　最少 ${recs[n].shots}発` : '')); document.activeElement?.blur();
  }
  function title() {
    mode = 'title'; seen = -1; stage = 0; s = Sim.create(0); parts = []; booms = []; show('title'); Sound.play('title');
    $('castles').innerHTML = CN.map((n, c) => `<button class="${c ? 'alt' : 'go'}" ${c ? '' : 'id="start" '}type="button" data-c="${c}">${n}<small>${bests[c] ? `${bests[c].score}点　評価 ${bests[c].rank}` : c ? '　' : 'はじめはここから'}</small></button>`).join('');
  }
  const retry = () => { retries++; begin(stage, true); };
  const rankOf = (v, c) => v >= RANK[c] ? 'S' : v >= RANK[c] * 0.75 ? 'A' : v >= RANK[c] * 0.5 ? 'B' : 'C';
  function fx(name, v, gap = 60) { const now = performance.now(); if (now - (lastFx[name] || 0) < gap) return; lastFx[name] = now; Sound.fx(name, v); }
  function puff(x, y, z, n, col, sp, life = 26, grav = 6) { for (let k = 0; k < n; k++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * 0.8, vz: (Math.random() - 0.3) * sp, l: life * (0.6 + Math.random() * 0.6), m: life, c: col[k % col.length], grav }); }
  const CHIP = { i: ['#ffffff', '#ffe890', '#8a94b8'], k: ['#c8ecff', '#4a8ad0', '#96583a'], w: ['#f0c080', '#c08a4a', '#8a5a30'], s: ['#e0e4f0', '#a0a8c0', '#70788c'], b: ['#ff6a50', '#ffd060', '#402020'], m: ['#f0e0b8', '#d8c090', '#a08050'], R: ['#e0e4f0', '#a0a8c0', '#70788c'], H: ['#ffffff', '#ffe890', '#8a94b8'], r: ['#9098b8', '#5a6280', '#282c3c'], D: ['#ff5a50', '#ffd060', '#fff0e0'] };
  function events() {
    for (const e of s.ev) {
      const k = e[0];
      if (k === 'fire') { fx('fire', 0, 0); recoil = 1; shake = Math.max(shake, 4); flash = 3; puff(Sim.MUZ[0], Sim.MUZ[1], Sim.MUZ[2] - 0.2, 7, ['#ffffff', '#d8d8e0', '#a8a8b8'], 2.4, 30, -1); shots++; }
      else if (k === 'hit') { fx(e[1] === 'i' || e[1] === 'H' ? 'clang' : e[1] === 's' || e[1] === 'R' || e[1] === 'k' ? 'stone' : 'wood', e[2], e[1] === 'i' ? 120 : 50); if (e[6] || e[2] > 0.5) puff(e[3], e[4], e[5] + 0.2, Math.ceil(e[2] * 6), CHIP[e[1]], 3 + e[2] * 3); if (e[6]) shake = Math.max(shake, 2 + e[2] * 3); }
      else if (k === 'off') { fx('off', 0, 70); }
      else if (k === 'snap') { fx('wood', 0.25, 45); puff(e[2], e[3], e[4], 3, CHIP[e[1]] || CHIP.w, 2.2, 16); }
      else if (k === 'crumble') { fx(e[1] === 'w' ? 'wood' : 'stone', 0.5, 50); puff(e[2], 0.15, e[4], 12, CHIP[e[1]], 3.2, 24); puff(e[2], 0.1, e[4], 6, ['#e8e0d0', '#b8b0a0'], 1.6, 34, 1); }
      else if (k === 'score') { pops.push({ x: e[2], y: Math.max(0.4, e[3]) + 0.3, z: e[4], pts: e[1], n: e[5], l: 48 }); if (e[5] >= 3) { combo = { n: e[5], l: 60 }; fx('pick', 0, 200); } }
      else if (k === 'boom') { fx('boom', 0, 0); shake = 18; freeze = 4; white = 3; booms.push({ x: e[1], y: e[2], z: e[3], t: 0 }); puff(e[1], e[2], e[3], 44, ['#ffffff', '#ffe060', '#ff8030', '#ff4020', '#603030'], 13, 40); puff(e[1], e[2], e[3], 16, ['#ffffff', '#ffe890', '#90e0ff', '#ff90c0'], 7, 70, 2.5); puff(e[1], e[2] + 0.2, e[3], 14, ['#50464a', '#787078', '#a8a0a8'], 2.5, 80, -0.8); }
      else if (k === 'crack') { freeze = 4; fx('stone', 1, 0); fx('pop', 0, 0); shake = Math.max(shake, 5); puff(e[1], e[2], e[3], 12, ['#96583a', '#c8845a', '#5a3424'], 5, 30); puff(e[1], e[2] + 0.1, e[3], 22, ['#ffffff', '#c8ecff', '#6ab0f0', '#4a8ad0'], 4.5, 36, 9); }
      else if (k === 'down') { fx('pop', 0, 60); shake = Math.max(shake, 4); puff(e[1], e[2], e[3], 14, ['#ffffff', '#ffe890', '#6a8ae0', '#2c3a7c'], 4.5, 26); }
      else if (k === 'clang') { fx('clang', 0, 120); puff(e[1], e[2], e[3] + 0.2, 8, ['#ffffff', '#ffe890'], 5, 14); shake = Math.max(shake, 3); }
      else if (k === 'clear') { Sound.fx('clear'); }
      else if (k === 'fail') { Sound.fx('fail'); }
    }
  }
  function input() {
    const sp = 2.6 * Sim.DT * (keys.shift ? 0.4 : 1);
    if (keys.arrowleft || keys.a) aim.x -= sp; if (keys.arrowright || keys.d) aim.x += sp; if (keys.arrowup || keys.w) aim.y += sp; if (keys.arrowdown || keys.s) aim.y -= sp;
    aim.x = Math.max(-3.7, Math.min(3.7, aim.x)); aim.y = Math.max(0.3, Math.min(6.8, aim.y));
    const fire = firing || keys[' '] || keys.z || keys.enter || tapFire > 0; if (tapFire > 0) tapFire = s.cd <= 0 ? 0 : tapFire - 1;      // 短く押した分は、次に撃てるまで覚えておく
    if (fire && s.ballsLeft === 0 && s.phase === 'play') fx('empty', 0, 400);
    return { x: aim.x, y: aim.y, fire };
  }
  const stageRank = (shots, par) => shots <= par ? 'S' : shots <= par + 2 ? 'A' : shots <= par + 5 ? 'B' : 'C';
  const NOTE = '<p class="note">面の評価　S：目標以内　A：2発多い　B：5発多い</p>';
  function finish() {
    if (s.phase === 'clear') {
      const par = ST[stage].par, rk = stageRank(s.shots, par), old = recs[stage];
      recs[stage] = { shots: old ? Math.min(old.shots, s.shots) : s.shots, score: old ? Math.max(old.score, s.score) : s.score }; store('rec', recs);
      const rows = `<dt>${ST[stage].name}の評価</dt><dd>${rk}</dd><dt>撃った弾（目標 ${par}発）</dt><dd>${s.shots}発</dd><dt>落とした点</dt><dd>${s.score - s.bonus}点</dd><dt>残った弾　${s.ballsLeft}発</dt><dd>${s.ballsLeft * 300}点</dd>${s.perfect ? '<dt>全崩し</dt><dd>1500点</dd>' : ''}<dt>この面の記録</dt><dd>最少 ${recs[stage].shots}発　最高 ${recs[stage].score}点</dd>`;
      total += s.score;
      if (stage % 8 === 7) {
        const clean = retries === 0, c = stage >> 3; if (clean) total += 1000;
        const rank = rankOf(total, c); mode = 'end'; Sound.play('end');
        if (!bests[c] || total > bests[c].score) { bests[c] = { score: total, rank }; store('bests', bests); }
        $('endh').textContent = `${CN[c]}を落としました`; $('home').textContent = c < CN.length - 1 ? `次の城　${CN[c + 1]}へ` : 'タイトルへ';
        $('end').querySelector('dl').innerHTML = `<dt>${ST[stage].name}の評価</dt><dd>${rk}（${s.shots}発）</dd><dt>やり直し</dt><dd>${clean ? 'なし　+1000点' : `${retries}回`}</dd><dt>合計</dt><dd>${total}点</dd><dt>全体の評価</dt><dd>${rank}</dd>`; $('lastline').textContent = `${BOSS}「${LASTS[c]}」`; show('end');
      } else { mode = 'result'; $('result').querySelector('dl').innerHTML = rows + `<dt>ここまでの合計</dt><dd>${total}点</dd>`; if (!$('result').querySelector('.note')) $('result').querySelector('dl').insertAdjacentHTML('afterend', NOTE); show('result'); }
    } else { mode = 'fail'; $('left').textContent = `侍が${Sim.left(s)}人残っています`; show('fail'); }
  }
  function tick() {
    clock += Sim.DT; if (cardT > 0 && (cardT -= Sim.DT) <= 0) $('card').textContent = '';
    if (mode === 'play') {
      if (intro > 0) intro = Math.max(0, intro - Sim.DT / 1.3);
      if (freeze > 0 && !bot) freeze--;                                              // 爆発と水瓶が割れた瞬間は、少しだけ止める
      else { Sim.step(s, intro > 0.25 ? null : bot ? bot(s) : input()); events(); }
      if (s.phase !== 'play' && (endT += Sim.DT) > (s.phase === 'clear' ? 1.6 : 0.3)) finish();
    } else if (mode === 'title' || mode === 'end' || mode === 'result' || mode === 'fail' || mode === 'talk') { Sim.step(s, null); events(); }
    if (mode !== 'pause') {
      if (recoil > 0) recoil = Math.max(0, recoil - 0.07); if (shake > 0) shake--; if (flash > 0) flash--;
      for (const p of parts) { p.x += p.vx * Sim.DT; p.y += p.vy * Sim.DT; p.z += p.vz * Sim.DT; p.vy -= p.grav * Sim.DT; p.l--; } parts = parts.filter(p => p.l > 0 && p.y > 0);
      for (const q of pops) q.l--; pops = pops.filter(q => q.l > 0); if (combo && --combo.l <= 0) combo = null;
      for (const b of booms) b.t++; booms = booms.filter(b => b.t < 22); if (white > 0) white--;
      for (const q of s.balls) trail.push({ x: q.b.position.x, y: q.b.position.y, z: q.b.position.z, l: 9 }); for (const q of trail) q.l--; trail = trail.filter(q => q.l > 0);
    }
  }

  // ---- 描画 ----
  const lantern = x => { R3.box([x, 0.12, -1.2], R3.ID, [0.32, 0.12, 0.32], T.rock); R3.box([x, 0.75, -1.2], R3.ID, [0.11, 0.5, 0.11], T.rock); R3.box([x, 1.47, -1.2], R3.ID, [0.26, 0.22, 0.26], T.lamp, false, !!LOOK[stage].glow); R3.box([x, 1.76, -1.2], R3.ID, [0.4, 0.07, 0.4], T.dark); };
  // 面ごとの見え方。櫓と台が画面に入る、いちばん大きい拡大率と、視線の高さを決める。
  const VIEW = ST.map(S => {
    const pts = []; for (const t of S.tables) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([t.x + sx * t.hx, t.y - 0.24, t.z + sz * t.hz]);
    for (const q of S.blocks) for (const a of q.parts) for (let i = 0; i < 8; i++) pts.push([q.x + a.o[0] + (i & 1 ? 1 : -1) * a.h[0], Sim.TY + (q.dy || 0) + q.y + a.o[1] + (i & 2 ? 1 : -1) * a.h[1], q.z + a.o[2] + (i & 4 ? 1 : -1) * a.h[2]]);
    for (const f of S.foes) pts.push([f.x, Sim.TY + f.lv + 0.75, f.z]);
    let f = 380, y = 2.5;
    for (let n = 0; n < 6; n++) {
      R3.zoom(f); R3.look(2.6, 6.2, 9.8, 0.1, y, 0.4);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = R3.proj(p[0], p[1], p[2]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      f = Math.min(900, f * Math.min((W - 14) / (x1 - x0), (H * 0.56) / (y1 - y0)));
      y -= ((y0 + y1) / 2 - H * 0.49) / f * 11 * 0.8;
    }
    return { f, y };
  });
  function draw() {
    const L = LOOK[stage], S = ST[stage], k = intro * intro, orbit = mode === 'title' && !calm ? Math.sin(clock * 0.25) * 1.6 : 0;
    const V = VIEW[stage]; R3.zoom(V.f);
    R3.look(2.6 + orbit + Math.sin(k * 2.4) * 3, 6.2 + k * 1.8, 9.8 + k * 4.5, 0.1, V.y, 0.4);   // 大筒の後ろの、斜め上から見る。面ごとに、櫓が画面いっぱいに入る大きさにする
    R3.begin(bgPixels(stage, clock, mode === 'end' || LOOK[stage].party, Math.round(R3.horizon() - HZ)));
    R3.ground(L.ground);
    for (const t of S.tables) R3.shadow(t.x + 0.25, t.z - 0.1, t.hx + 0.1, t.hz + 0.25, L.ground);
    lantern(-3.5); lantern(3.5);
    for (const t of S.tables) { R3.box([t.x, 0.08, t.z], R3.ID, [0.55, 0.08, 0.42], T.rock); R3.box([t.x, (t.y - 0.24) / 2 + 0.08, t.z], R3.ID, [0.2, (t.y - 0.24) / 2 - 0.08, 0.2], T.dark); R3.box([t.x, t.y - 0.12, t.z], R3.ID, [t.hx, 0.12, t.hz], T.lacquer, true); }
    for (const e of s.blocks) if (!e.gone) {
      const p = e.b.position, q = e.b.quaternion, P = [p.x, p.y, p.z];
      if (e.t === 'R') { R3.ball(p.x, p.y, p.z, e.q.ball, [150, 156, 176], 0.14); continue; }      // 大岩
      if (e.t === 'H') {                                                                  // 吊り鐘と綱
        const u = R3.rot(q, [0, 1, 0]), w = e.parts[0].h[0], at = k => [p.x + u[0] * k, p.y + u[1] * k, p.z + u[2] * k];
        R3.tube(at(-w), at(w * 0.5), w * 1.05, w * 0.8, T.gold); R3.tube(at(w * 0.5), at(w), w * 0.8, w * 0.3, T.gold, T.iron);
        const j = s.joints.find(j => j.a === e && !j.cut); if (j) { const o = j.b ? j.b.b : null, P = o ? o.pointToWorldFrame(j.c.pivotB) : { x: j.P[0], y: j.P[1], z: j.P[2] }; R3.tube(at(w), [P.x, P.y, P.z], 0.025, 0.025, T.dark, null, 5); }
        continue;
      }
      if (e.t === 'k') {                                                                  // 水瓶
        const u = R3.rot(q, [0, 1, 0]), at = k => [p.x + u[0] * k, p.y + u[1] * k, p.z + u[2] * k];
        R3.tube(at(-0.25), at(0.02), 0.17, 0.27, T.pot); R3.tube(at(0.02), at(0.25), 0.27, 0.2, T.pot, T.water); continue;
      }
      for (const a of e.parts) {
        const m = Math.min(...a.h), long = Math.max(...a.h) > m * 1.4, big = m > Sim.U * 0.6;
        const tex = e.t === 'D' ? { side: T.daruma, front: T.face } : e.t === 'b' ? T.powder : e.t === 's' ? T.ishigaki : e.t === 'i' ? T.plate : e.t === 'm' ? T.tsuchi : e.t === 'r' ? T.kawara : long && a.h[1] === m ? T.plank : T.wood;
        R3.box(P, q, a.h, tex, e.t !== 'D' && (long || (big && e.t !== 'w')), false, a.o);
      }
    }
    for (const f of s.foes) if (!f.down) {                                              // 侍：よろいの胴、顔、かぶと
      const p = f.b.position, q = f.b.quaternion, P = [p.x, p.y, p.z];
      R3.box(P, q, [0.13, 0.13, 0.13], T.yoroi, false, false, [0, -0.1, 0]); R3.box(P, q, [0.1, 0.085, 0.1], HEAD, false, false, [0, 0.115, 0]);
      R3.box(P, q, [0.14, 0.02, 0.14], T.kabuto, false, false, [0, 0.21, 0]); R3.box(P, q, [0.03, 0.05, 0.02], T.gold, false, false, [0, 0.27, 0.09]);
    }
    for (const h of s.shields) { const p = h.b.position; R3.box([p.x, p.y, p.z], R3.ID, [h.hx, h.hy, 0.08], T.shield); R3.box([p.x, p.y + h.hy + 2, p.z], R3.ID, [0.03, 2, 0.03], T.dark); }
    for (const q of s.balls) R3.ball(q.b.position.x, q.b.position.y, q.b.position.z, 0.2);
    if (mode !== 'title') {                                                               // 手前の大筒
      const c = R3.cam, cd = 5 * R3.F / 380, cu = (H * 0.5) / R3.F * cd, P = [0, 1, 2].map(i => c.p[i] + c.f[i] * cd - c.u[i] * cu), d = [aim.x - P[0], aim.y + 0.25 - P[1], 0.3 - P[2]], l = Math.hypot(...d), u = d.map(v => v / l), r = recoil * 0.3;
      const at = t => [P[0] + u[0] * (t - r), P[1] + u[1] * (t - r), P[2] + u[2] * (t - r)];
      R3.tube(at(-0.2), at(0.62), 0.31, 0.25, T.iron); R3.tube(at(0.62), at(0.85), 0.3, 0.31, T.gold, T.bore);   // 櫓に重ならないように、砲口だけを見せる
    }
    const sx = shake > 0 && !calm ? Math.round((Math.random() - 0.5) * Math.min(6, shake)) : 0, sy = shake > 0 && !calm ? Math.round((Math.random() - 0.5) * Math.min(6, shake)) : 0;
    g.fillStyle = '#1c1420'; if (sx || sy) g.fillRect(0, 0, W, H);
    R3.end(sx, sy);
    const dot = (x, y, z, size, col) => { const q = R3.proj(x, y, z); if (!q) return; const w = Math.max(1, Math.round(size * R3.F * q[2])); g.fillStyle = col; g.fillRect(Math.round(q[0] - w / 2) + sx, Math.round(q[1] - w / 2) + sy, w, w); };
    for (const q of trail) dot(q.x, q.y, q.z, 0.05 + q.l * 0.012, q.l > 5 ? '#ffffff' : '#c8c8d8');
    for (const p of parts) dot(p.x, p.y, p.z, 0.05 + 0.07 * p.l / p.m, p.c);
    for (const b of booms) {                                                               // 爆発：火の玉と、広がる輪
      const q = R3.proj(b.x, b.y, b.z); if (!q) continue; const k = R3.F * q[2] / 30;
      if (b.t < 9) { const r = (10 + b.t * 3) * k; g.fillStyle = b.t < 3 ? '#ffffff' : b.t < 6 ? '#ffe060' : '#ff8030'; for (let y = -r; y <= r; y += 2) { const w = Math.sqrt(r * r - y * y) * (0.8 + 0.2 * Math.sin(y * 1.7 + b.t)); g.fillRect(Math.round(q[0] - w), Math.round(q[1] + y), Math.round(w * 2), 2); } }
      const r = (8 + b.t * 5) * k, n = 56; g.fillStyle = b.t < 6 ? '#ffffff' : b.t < 13 ? '#ffe060' : '#ff8030';
      for (let a = 0; a < n; a++) { if (b.t > 12 && (a + b.t) % 3 === 0) continue; const an = a / n * 6.283; g.fillRect(Math.round(q[0] + Math.cos(an) * r), Math.round(q[1] + Math.sin(an) * r * 0.8), b.t < 10 ? 3 : 2, b.t < 10 ? 3 : 2); }
    }
    if (white > 0 && !calm) { g.fillStyle = `rgba(255,255,255,${white * 0.22})`; g.fillRect(0, 0, W, H); }
    if (flash > 0 && !calm) { const q = R3.proj(Sim.MUZ[0], Sim.MUZ[1], Sim.MUZ[2]); if (q) { g.fillStyle = flash > 1 ? '#ffffff' : '#ffe060'; for (let a = 0; a < 8; a++) { const an = a / 8 * 6.283; g.fillRect(Math.round(q[0] + Math.cos(an) * flash * 5) - 3, Math.round(q[1] + Math.sin(an) * flash * 4) - 3, 6, 6); } g.fillRect(Math.round(q[0]) - 7, Math.round(q[1]) - 7, 14, 14); } }
    if (mode === 'play' && s.phase === 'play') for (const f of s.foes) if (!f.down) {        // 残っている侍の頭の上に、印を出す。物の陰にいても見える
      const p = f.b.position, v = R3.proj(p.x, p.y + 0.42 + (calm ? 0 : Math.sin(clock * 5 + f.id) * 0.03), p.z); if (!v) continue;
      const x = Math.round(v[0]) + sx, y = Math.round(v[1]) + sy;
      g.fillStyle = '#2a0a10'; g.fillRect(x - 3, y - 3, 7, 2); g.fillRect(x - 2, y - 1, 5, 2); g.fillRect(x - 1, y + 1, 3, 2);
      g.fillStyle = '#ff5048'; g.fillRect(x - 2, y - 2, 5, 1); g.fillRect(x - 1, y - 1, 3, 1); g.fillRect(x, y, 1, 2);
    }
    for (const q of pops) {                                                                // 落とした点
      const v = R3.proj(q.x, q.y + (48 - q.l) * 0.012, q.z); if (!v) continue;
      const x = Math.max(14, Math.min(W - 14, Math.round(v[0]))), y = Math.max(16, Math.round(v[1])), txt = '+' + q.pts;
      g.font = '10px DotGothic16, monospace'; g.textAlign = 'center'; g.fillStyle = '#1c1420'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) g.fillText(txt, x + dx, y + dy);
      g.fillStyle = q.n >= 4 ? '#ff9a60' : q.n >= 2 ? '#ffe04a' : '#ffffff'; g.fillText(txt, x, y);
    }
    if (combo) { const txt = `${combo.n}個崩し！`, y = Math.round(H * 0.6) - Math.min(6, (60 - combo.l)); g.font = '14px DotGothic16, monospace'; g.textAlign = 'center'; g.fillStyle = '#1c1420'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) g.fillText(txt, W / 2 + dx, y + dy); g.fillStyle = combo.n >= 4 ? '#ff9a60' : '#ffe04a'; g.fillText(txt, W / 2, y); }
    hover = '';
    if (mode === 'play' && intro < 0.25 && s.phase === 'play') {                           // 照準
      const q = R3.proj(aim.x, aim.y, 0.3), x = Math.round(q[0]), y = Math.round(q[1]), stop = Sim.blocked(s, aim.x, aim.y), c = !s.ballsLeft ? '#8a8a98' : stop ? '#ff5040' : '#ffffff', p = Math.floor(clock * 6) & 1;
      if (s.ballsLeft) for (let k = 0, t = 0.07; t <= 0.4; t += 0.011, k++) {             // 弾道のはじめの0.4秒ぶん
        const w = Sim.path(aim.x, aim.y, t), v = R3.proj(w[0], w[1], w[2]); if (!v) break;
        const vx = Math.round(v[0]), vy = Math.round(v[1]); if (vx < 0 || vy < 0 || vx >= W || vy >= H) break;
        if (stop && w[2] < 2.9) break; if (w[2] < 1.4 && v[2] < R3.depth(vx, vy) - 0.0015) break;
        if (k % 2 === 0) { g.fillStyle = stop ? '#ff5040' : 'rgba(255,255,255,.75)'; g.fillRect(vx, vy, 1, 1); }
      }
      for (const [dx, dy, w, h] of [[-8 - p, 0, 5, 1], [4 + p, 0, 5, 1], [0, -8 - p, 1, 5], [0, 4 + p, 1, 5]]) { g.fillStyle = '#1c1420'; g.fillRect(x + dx - 1, y + dy - 1, w + 2, h + 2); g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); }
      g.fillStyle = '#ff5040'; g.fillRect(x, y, 1, 1);
      let bestZ = 0;                                                                        // 照準の先にあるブロックの素材
      for (const e of s.blocks) if (!e.gone && !e.off) for (const a of e.parts) { const w = R3.rot(e.b.quaternion, a.o), v = R3.proj(e.b.position.x + w[0], e.b.position.y + w[1], e.b.position.z + w[2] + a.h[2]); if (v && v[2] > bestZ && Math.abs(v[0] - q[0]) < a.h[0] * R3.F * v[2] && Math.abs(v[1] - q[1]) < a.h[1] * R3.F * v[2]) { bestZ = v[2]; hover = NAME[e.t]; } }
      if (!s.ballsLeft && s.phase !== 'clear') hover = touch ? '弾切れ　タップでやり直し' : '弾切れ　クリックかスペースでやり直し';
      else if (stop) hover = '盾に当たります';
    }
    if ($('tip').textContent !== hover) $('tip').textContent = hover;
    if (mode === 'title') { $('info').textContent = ''; $('ammo').textContent = ''; }
    else { $('info').textContent = `${ST[stage].name}　${total + s.score}点`; $('ammo').textContent = `弾 ${s.ballsLeft}　侍 ${s.down}/${s.foes.length}`; $('ammo').className = s.ballsLeft <= 3 ? 'low' : ''; }
  }

  // ---- 入力 ----
  const point = e => { const r = cv.getBoundingClientRect(), p = R3.unproj((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H, 0.3); aim.x = p[0]; aim.y = p[1]; };
  cv.addEventListener('pointermove', e => { if (mode === 'play') point(e); });
  const empty = () => mode === 'play' && s.phase !== 'clear' && s.ballsLeft === 0 && s.t - s.last > 30;       // 弾切れのあとは、結果を待たずにやり直せる
  cv.addEventListener('pointerdown', e => { if (mode !== 'play' || e.button > 0) return; e.preventDefault(); Sound.init(); if (empty()) return retry(); point(e); firing = true; tapFire = 24; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { firing = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.repeat) { if (k.startsWith('arrow') || k === ' ') e.preventDefault(); return; }
    if (k === 'p' || k === 'escape') return pause(mode === 'play');
    if (k === 'm') return mute();
    if ((k === 'enter' || k === ' ') && mode !== 'play' && !(document.activeElement instanceof HTMLButtonElement)) { const q = ['title', 'result', 'fail', 'end', 'pause', 'talk'].map($).find(v => !v.hidden); if (q) { e.preventDefault(); q.querySelector('.go').click(); } return; }
    if (mode === 'play' && (k === 'r' || ((k === ' ' || k === 'z' || k === 'enter') && empty()))) { e.preventDefault(); return retry(); }
    keys[k] = true; if (k === ' ' || k === 'z' || k === 'enter') { tapFire = 24; Sound.init(); } if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  function pause(on) { if (on && mode === 'play') { mode = 'pause'; show('pause'); Sound.hush(true); } else if (!on && mode === 'pause') { mode = 'play'; show(''); Sound.hush(false); } }
  function mute() { Sound.toggle(); $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン'; }
  $('castles').onclick = e => { const b = e.target.closest('button'); if (b) enter(+b.dataset.c * 8); }; $('next').onclick = () => enter(stage + 1, true); $('talk').onclick = nextLine; $('retry').onclick = retry;
  $('quit').onclick = title; $('home').onclick = () => { const c = stage >> 3; if (c < CN.length - 1) enter((c + 1) * 8); else title(); }; $('resume').onclick = () => pause(false); $('stop').onclick = () => pause(mode === 'play'); $('mute').onclick = mute;
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; firing = false; pause(true); });
  $('mute').textContent = Sound.muted ? '音 オフ' : '音 オン';

  let acc = 0, prev = performance.now();
  function frame(now) { acc += Math.min(100, now - prev); prev = now; let n = 0; while (acc >= 1000 / 60 && n++ < 3) { tick(); acc -= 1000 / 60; } if (n > 2) acc = 0; draw(); requestAnimationFrame(frame); }
  title(); requestAnimationFrame(frame);
  window.game = { get s() { return s; }, get mode() { return mode; }, get stage() { return stage; }, get total() { return total; }, aim, set bot(f) { bot = f; }, begin, draw, tick };   // 動作確認用
}
