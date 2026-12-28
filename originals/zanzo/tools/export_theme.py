#!/usr/bin/env python3
"""本体の絵・地形・敵の出方・番地から，下画面の素材を作る：theme/assets/*.png，theme/data.js，profile.json，game.json，docs/state_block.md"""
import json, os, re, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import gfxlib as G, sprites as SP
os.makedirs('theme/assets', exist_ok=True); os.makedirs('docs', exist_ok=True)
PAL = dict(ship=(0x30, 0x2C, 0x02), hot=(0x30, 0x27, 0x16), mir=(0x34, 0x24, 0x04)); ENE = [(0x30, 0x16, 0x06), (0x30, 0x2A, 0x0A), (0x30, 0x10, 0x00), (0x30, 0x25, 0x05), (0x30, 0x28, 0x08)]


def rgba(a, pal):
    out = np.zeros(a.shape + (4,), np.uint8)
    for i, c in enumerate(pal): out[a == i + 1] = tuple(int(v) for v in G.NESRGB[c]) + (255,)
    return out


# 1 段目：自機 2 残像 1 部品 1，敵弾 2，爆発 4（24x16 のマス）．2〜6 段目：面ごとの色の敵 1〜9（32x32 のマス）
top = [(SP.ship(0), 'ship'), (SP.ship(1), 'ship'), (SP.ship(1), 'mir'), (SP.item_power(0), 'hot')] + [(SP.explosion(k), 'hot') for k in range(4)]
im = np.zeros((16 + 32 * 5, 32 * 9, 4), np.uint8)
for i, (a, p) in enumerate(top): h, w = a.shape; im[:h, i * 32:i * 32 + w] = rgba(a, PAL[p])
EN = [SP.e_drone, SP.e_dart, SP.e_orb, SP.e_turret, lambda k: SP.e_turret(k)[::-1], SP.e_wasp, SP.e_shell, SP.e_heavy, SP.e_mine]
for s, pal in enumerate(ENE):
    for i, f in enumerate(EN):
        a = f(0); h, w = a.shape; y, x = 16 + s * 32 + (32 - h) // 2, i * 32 + (32 - w) // 2; im[y:y + h, x:x + w] = rgba(a, pal)
Image.fromarray(im).save('theme/assets/sprites.png', optimize=True)
# ボスの絵（128x96，黒と地の色は透明）
bo = np.zeros((96, 128 * 5, 4), np.uint8)
for s in range(5):
    a = np.array(Image.open('build/preview/arena%d.png' % (s + 1)).convert('RGB').resize((256, 240), Image.NEAREST))[80:176, 64:192]; bg = a[2, 2] if s == 3 else np.zeros(3)
    bo[:, s * 128:s * 128 + 128, :3] = a; bo[:, s * 128:s * 128 + 128, 3] = (np.abs(a.astype(int) - bg).sum(-1) > 0) * 255
Image.fromarray(bo).save('theme/assets/boss.png', optimize=True)
# 面の写真（128x96）と題字
ph = Image.new('RGB', (128 * 5, 96))
for s in range(5): ph.paste(Image.open('build/preview/stage%d.png' % (s + 1)).convert('RGB').resize((256, 240), Image.NEAREST).crop((32, 40, 224, 184)).resize((128, 96), Image.LANCZOS), (s * 128, 0))
ph.quantize(64).save('theme/assets/stages.png', optimize=True)
t = np.array(Image.open('build/preview/title.png').convert('RGB').resize((256, 240), Image.NEAREST))[26:112, 20:236]; lum = t.max(-1)
from collections import deque                 # まわりの黒と星を外から塗りつぶして抜く
keep = np.zeros(lum.shape, bool); seen = np.zeros(lum.shape, bool); lit = lum > 60
for y0 in range(lit.shape[0]):
    for x0 in range(lit.shape[1]):
        if lit[y0, x0] and not seen[y0, x0]:
            q = deque([(y0, x0)]); seen[y0, x0] = 1; c = []
            while q:
                y, x = q.popleft(); c.append((y, x))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        v, u = y + dy, x + dx
                        if 0 <= v < lit.shape[0] and 0 <= u < lit.shape[1] and lit[v, u] and not seen[v, u]: seen[v, u] = 1; q.append((v, u))
            if len(c) > 60:
                for y, x in c: keep[y, x] = 1
Image.fromarray(np.dstack([t, keep * 255]).astype(np.uint8)).save('theme/assets/logo.png', optimize=True)

# ---- 番地
sym = json.load(open('build/sym.json')); rows = []
for line in open('src/ram.s', encoding='utf-8'):
    m = re.match(r'^((?:sb|cm)_\w+):\s*\.res\s+(\d+)\s*(;.*)?$', line)
    if m: rows.append((m.group(1), int(m.group(2)), (m.group(3) or '').strip('; '), sym[m.group(1)]))
base = sym['sb_magic']; end = max(a + n for _, n, _, a in rows); assert base == 0x700 and end <= 0x800 and sym['cm_beat'] == 0x7D0
rom = open('dist/zanzo.nes', 'rb').read(); crc = '%08X' % zlib.crc32(rom[16:])
ter = json.load(open('build/terrain.json')); sp = json.load(open('build/spawns.json')); ST = []
for t, e in zip(ter, sp):
    ST.append(dict(speed=t['speed'], ceil=t['ceil'], floor=t['floor'], foes=[[round(33 + w * 2 * t['speed'] / 8, 1), k & 127, y, k >> 7] for w, k, y, _ in e]))
js = '// 自動生成（tools/export_theme.py）．番地の並び：名前: [先頭からの位置, バイト数]．面：進む速さ，列ごとの天井と床，敵 [列, 種類, 高さ, 部品を落とすか]\n'
js += 'window.ZD = {"base": %d, "size": %d, "at": %s,\n"stages": [\n%s\n]};\n' % (base, end - base, json.dumps({n: [a - base, s] for n, s, _, a in rows}, separators=(',', ':')), ',\n'.join(json.dumps(s, separators=(',', ':')) for s in ST))
open('theme/data.js', 'w', encoding='utf-8').write(js)
json.dump({"id": "ZANZ", "name": "ZANZO DRIVE", "platform": "NES", "gameIds": [crc], "dataPoints": [{"id": "block", "type": "bytes", "size": end - base, "addresses": {"default": "0x%04X" % base}, "stable": True}]}, open('profile.json', 'w'), ensure_ascii=False, indent=1)
g = dict(id="zanzo", title="ZANZO DRIVE", rom="dist/zanzo.nes", crc=crc, profileId="ZANZ", themeId="ZanzoDS", original=True); g.update(json.load(open('tools/info.json', encoding='utf-8')))
json.dump(g, open('game.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
md = ['# 番地の表（下画面とのやりとり）', '', '`./build.sh` が自動で作る（`tools/export_theme.py`）．本体が正で，下画面が書くのは `cm_` の行と，題名の画面での最高得点（`sb_hiscore`）だけ．', '', '| 番地 | 長さ | 名前 | 中身 |', '|---|---|---|---|'] + ['| `$%04X` | %d | `%s` | %s |' % (a, n, k, d) for k, n, d, a in rows]
open('docs/state_block.md', 'w', encoding='utf-8').write('\n'.join(md) + '\n'); print('  dist/zanzo.nes %d KB  CRC32 %s' % (len(rom) // 1024, crc))
