#!/usr/bin/env python3
"""宵闇便：art/ の絵を、ゲームで使う大きさと形に直す。

  python3 tools/yoiyami-art.py

art/*.png（緑の背景、拡大したドット絵）から、次のファイルを作る。
  chars.png  キャラクターのコマを1枚に並べた絵（背景は透明）
  chars.js   各コマの位置と、足元の基準点
  title.png, clear.png, cutin.png  1枚絵（256×224、256×224、256×96）
"""
import json, os
from collections import deque
from PIL import Image

D = os.path.join(os.path.dirname(__file__), '..', 'docs', '2026-12-25-yoiyami-bin')
A = os.path.join(D, 'art')


def key(im):
    """緑を透明にする。"""
    im = im.convert('RGBA'); px = im.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r, g, b, _ = px[x, y]
            if g > 130 and g > r * 1.5 and g > b * 1.5: px[x, y] = (0, 0, 0, 0)
            elif g > max(r, b): px[x, y] = (r, max(r, b), b, 255)      # 縁に残った緑を消す
    return im


def biggest(im, keep=1):
    """つながった塊のうち、大きいものだけを残す（火花、土煙、電波の線を消す）。"""
    w, h = im.size; px = im.load(); seen = bytearray(w * h); comps = []
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0 * w + x0] or not px[x0, y0][3]: continue
            q = deque([(x0, y0)]); seen[y0 * w + x0] = 1; c = []
            while q:
                x, y = q.popleft(); c.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny][3]: seen[ny * w + nx] = 1; q.append((nx, ny))
            comps.append(c)
    comps.sort(key=len, reverse=True)
    for c in comps[keep:]:
        for x, y in c: px[x, y] = (0, 0, 0, 0)
    return im


def wipe(im, fn):
    px = im.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            if px[x, y][3] and fn(x, y, px[x, y]): px[x, y] = (0, 0, 0, 0)
    return im


def shrink(im, f):
    """透明を保ったまま縮める。"""
    w, h = max(1, round(im.size[0] * f)), max(1, round(im.size[1] * f))
    r, g, b, a = im.split()
    pm = Image.merge('RGB', [Image.composite(c, Image.new('L', im.size, 0), a) for c in (r, g, b)]).resize((w, h), Image.BOX)
    al = a.resize((w, h), Image.BOX); out = Image.new('RGBA', (w, h)); po = out.load(); pp = pm.load(); pa = al.load()
    for y in range(h):
        for x in range(w):
            k = pa[x, y]
            if k >= 128: po[x, y] = tuple(min(255, round(v * 255 / k)) for v in pp[x, y]) + (255,)
    return out


def cells(name, cols, rows=1):
    im = key(Image.open(os.path.join(A, name))); cw, ch = im.size[0] // cols, im.size[1] // rows
    return [im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)) for r in range(rows) for c in range(cols)], cw


def height(im): b = im.getbbox(); return b[3] - b[1]

frames = {}


def rim(im, lift, edge):
    """暗い背景でも見えるように、色を少し持ち上げて、外側に1ドットの縁を付ける。"""
    w, h = im.size; out = Image.new('RGBA', (w + 2, h + 2)); out.paste(im, (1, 1)); px = out.load(); src = out.copy().load()
    for y in range(h + 2):
        for x in range(w + 2):
            r, g, b, a = src[x, y]
            if a: px[x, y] = tuple(min(255, round(l + v * (255 - l) / 255)) for v, l in zip((r, g, b), lift)) + (255,)
            elif any(0 <= x + dx < w + 2 and 0 <= y + dy < h + 2 and src[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = edge + (255,)
    return out


def add(name, im, f, anchor='mid'):
    im = shrink(im, f); b = im.getbbox(); im = im.crop(b)
    if name[0] == 'h': im = rim(im, (12, 13, 28), (74, 84, 136)).crop((0, 0, im.size[0] + 2, im.size[1] + 1))    # 足元には縁を付けない
    elif name[0] == 'c': im = rim(im, (20, 10, 30), (12, 11, 24)).crop((0, 0, im.size[0] + 2, im.size[1] + 1))
    w, h = im.size; px = im.load()
    if anchor == 'mid':     # 腰のあたりの行で、左右の真ん中を探す
        xs = sorted(x for y in range(int(h * 0.45), int(h * 0.7) + 1) for x in range(w) if y < h and px[x, y][3])
        ax = xs[len(xs) // 2] if xs else w // 2
    else: ax = round(w * anchor)
    frames[name] = (im, ax, h)


# 主人公。立った姿が 31 ドットになるように、シートごとに縮尺を決める。
po, _ = cells('hero-poses.png', 4, 2)
po[3] = biggest(wipe(po[3], lambda x, y, c: c[0] > 120 and c[2] < 140))                 # 火花
po[6] = wipe(po[6], lambda x, y, c: x >= 152)                                            # 壁
po[7] = biggest(wipe(po[7], lambda x, y, c: c[0] > 150 and c[1] > 140 and c[2] > 110))   # 土煙
f = 31 / height(po[0])
for n, im in zip(['stand', 'aim', 'aimup', 'hurt', 'rise', 'fall', 'wall', 'slide'], po): add('h_' + n, biggest(im), f)
run, _ = cells('hero-run.png', 6)
for i, im in enumerate(run): add('h_run%d' % i, biggest(im), f * 0.78)     # 走りのシートは人物が大きく描かれている
off, _ = cells('hero-helmet-off.png', 3); f2 = 31 / height(off[2])
for i, im in enumerate(off): add('h_off%d' % i, biggest(im), f2)
# 追っ手
ch, _ = cells('chaser-run.png', 4); f3 = 30 / max(height(c) for c in ch)
for i, im in enumerate(ch): add('c_run%d' % i, biggest(im), f3)
# 依頼人（街灯も入れる）
cl, _ = cells('client.png', 1); add('client', cl[0], 46 / height(cl[0]), 0.62)
# 敵
en, _ = cells('enemies.png', 3); en[2] = biggest(wipe(en[2], lambda x, y, c: x >= 150))
for n, im in zip(['drone', 'turret', 'jammer'], en): add('e_' + n, biggest(im, 2 if n == 'drone' else 1), 0.8 / 8, 0.5)
# 回収機
bo, _ = cells('boss.png', 3)
for i, im in enumerate(bo): add('b_%d' % i, biggest(im), 0.86 / 6)

# 1枚に並べる
W = 256; x = y = rowh = 0; pos = {}
for n, (im, ax, ay) in frames.items():
    if x + im.size[0] + 1 > W: x = 0; y += rowh + 1; rowh = 0
    pos[n] = (x, y); x += im.size[0] + 1; rowh = max(rowh, im.size[1])
sheet = Image.new('RGBA', (W, y + rowh))
for n, (im, ax, ay) in frames.items(): sheet.paste(im, pos[n])
sheet.save(os.path.join(D, 'chars.png'), optimize=True)
meta = {n: [pos[n][0], pos[n][1], im.size[0], im.size[1], ax, ay] for n, (im, ax, ay) in frames.items()}
open(os.path.join(D, 'chars.js'), 'w').write('// tools/yoiyami-art.py が作る。各コマの [x, y, 幅, 高さ, 基準点x, 基準点y]。\nwindow.CHARS = ' + json.dumps(meta, separators=(',', ':')) + ';\n')

# 1枚絵
for src, dst, size in [('title.png', 'title.png', (256, 224)), ('clear.png', 'clear.png', (256, 224)), ('boss-cutin.png', 'cutin.png', (256, 96))]:
    Image.open(os.path.join(A, src)).convert('RGB').resize(size, Image.BOX).quantize(96, dither=Image.NONE).save(os.path.join(D, dst), optimize=True)
print(sheet.size, {n: v[2:] for n, v in meta.items()})
