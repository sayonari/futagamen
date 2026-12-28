"""MOTHER の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png           … CHR の最後の 4KB（字形 256 枚）
  assets/z2/<行>_<列>.png   … 世界（256×256 区画）を 1/2 に縮めた絵．1024 画素（32 区画）ずつに分け，何も無い所は作らない
  assets/z4/<行>_<列>.png   … 1/4 に縮めた絵．1024 画素（64 区画）ずつ
  assets/atlas.png          … ロードマップの1枚（600×540．外の世界だけ．区画 X 16〜255，Y 40〜255）
  assets/art.png，art.js    … 敵 113 体（monsters.py が ROM の表から組み立てる）と，なかまの正面の姿
  assets/data.js            … 敵の表，道具・PSI の名前，区域の表，文字コード表，作った地図の一覧
地図の形式は maps.py．絵はすべて ROM のデータから直接組み立てる（ゲームを動かして撮ることはしない）．"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ENEMY_BANK, NAME_BANK = 22, 0       # 敵の表（32 バイトずつ）と，敵の名前（0 区切り）がある PRG の 8KB バンク
NAMES_CHR = 0x17A01                 # CHR の中：道具・行き先・PSI の名前の並び（0 区切り．番号＝並び順）
PSI_BASE = 151                      # 名前の並びの中で PSI が始まる番号（PSI のビット 1 番＝152 番「テレパシー」）
DEST = (142, 151)                   # 行き先の名前（マイホーム〜サンタクロース）


def save_png(img, path, colors=64):
    Image.fromarray(img).convert("P", palette=Image.ADAPTIVE, colors=colors).save(path, optimize=True)


OUTDOOR = (1, 2, 18, 22)             # 外にあたる区域（地上，雪の町，山，マジカント）．theme/app.js と同じ
# なかまの正面の姿：8×8 の絵 4 枚の番号（CHR の 1KB バンク 96 からの通し）と，頭・体の色の組．仲間の並びを入れ替えて歩かせ，画面のスプライトと照合した
FACE = {"h0": ((2, 3, 18, 19), 0, 2), "h1": ((10, 11, 26, 27), 1, 1), "h2": ((34, 35, 50, 51), 0, 0), "h3": ((66, 67, 82, 83), 0, 0), "h4": ((10, 11, 26, 27), 0, 1)}
FACEPAL = ((15, 22, 55), (15, 36, 55), (15, 18, 55))


def atlas(z4, area, A):
    """外の世界だけを残して縮め，ほかは紙の色にする．陸のふちに，印刷の線を引く"""
    im = np.asarray(Image.fromarray(z4[640:, 256:]).resize((600, 540), Image.LANCZOS), np.float32)
    m = np.kron(np.isin(area, OUTDOOR)[10:, 4:].astype(np.uint8), np.ones((10, 10), np.uint8)); e = np.pad(m, 1); edge = (m == 1) & ((e[:-2, 1:-1] == 0) | (e[2:, 1:-1] == 0) | (e[1:-1, :-2] == 0) | (e[1:-1, 2:] == 0))
    im = 255 - (255 - im) * np.array([.92, .9, .96], np.float32); R = np.random.RandomState(3); paper = np.array([246, 236, 208], np.float32) + (R.rand(540, 600, 1) - .5) * 9
    out = np.where(m[..., None] > 0, im * (.97 + R.rand(540, 600, 1) * .05), paper); out[edge] = (110, 120, 130)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(A, "atlas.png"), optimize=True)


def pictures(prg, chr_, tiles, A):
    import maps, monsters
    pals = monsters.palettes(prg); pics = {}
    for i in range(0x80):
        r = prg[monsters.TAB + i * 32:monsters.TAB + i * 32 + 32]
        if r[0x18] | r[0x19] and 0x20 <= r[0x1F] < 0x40: pics["m%d" % i] = monsters.picture(prg, chr_, i, pals)
    for n, (t, h, b) in FACE.items():
        p = np.zeros((16, 16, 4), np.uint8)
        for k, q in enumerate(t):
            for v in (1, 2, 3): p[k // 2 * 8:k // 2 * 8 + 8, k % 2 * 8:k % 2 * 8 + 8][tiles[96 * 64 + q] == v] = tuple(int(c) for c in maps.NESRGB[FACEPAL[h if k < 2 else b][v - 1]]) + (255,)
        pics[n] = p
    W, x, y, rh, pos = 512, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(A, "art.png"), optimize=True)
    with open(os.path.join(A, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def build(g, theme, rom):
    import maps, mtext
    A = os.path.join(theme, "assets")
    for d in ("z2", "z4"): os.makedirs(os.path.join(A, d), exist_ok=True)
    prg = gamelib.prg(rom); chr_ = rom[16 + len(prg):]
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png(list(tiles[0x7C * 64:0x80 * 64]), os.path.join(A, "font.png"))

    # ---- 地図 ----
    W = maps.World(rom)
    area = np.zeros((64, 64), np.uint8)
    for sy in range(64):
        for sx in range(64): area[sy, sx] = W.sector(sx * 4, sy * 4)[0] & 0x3F
    area[:8] = 0                                    # 上の 32 行はどの区域にも属さない（地図ではないデータ）
    z2 = []; z4 = np.zeros((4096, 4096, 3), np.uint8)
    for ty in range(8):
        for tx in range(8):
            if not area[ty * 8:ty * 8 + 8, tx * 8:tx * 8 + 8].any(): continue
            full = np.zeros((2048, 2048, 3), np.uint8)
            for j in range(32):
                for i in range(32):
                    cx, cy = tx * 32 + i, ty * 32 + j
                    if area[cy >> 2, cx >> 2]: full[j * 64:j * 64 + 64, i * 64:i * 64 + 64] = W.cell_img(cx, cy)
            im = Image.fromarray(full)
            half = np.array(im.resize((1024, 1024), Image.BOX))
            save_png(half, os.path.join(A, "z2", "%d_%d.png" % (ty, tx))); z2.append(ty * 8 + tx)
            z4[ty * 512:ty * 512 + 512, tx * 512:tx * 512 + 512] = np.array(im.resize((512, 512), Image.BOX))
    for r in range(4):
        for c in range(4): save_png(z4[r * 1024:(r + 1) * 1024, c * 1024:(c + 1) * 1024], os.path.join(A, "z4", "%d_%d.png" % (r, c)))
    atlas(z4, area, A); pictures(prg, chr_, tiles, A)

    # ---- 表 ----
    names = [mtext.dec(s) for s in chr_[NAMES_CHR:NAMES_CHR + 0xC00].split(b"\0")]
    assert names[1] == "でかぶくろ" and names[143] == "マザーズデイ" and names[152] == "テレパシー", names[:4]
    items = names[:142]
    psi = names[PSI_BASE:PSI_BASE + 64]
    nb = prg[NAME_BANK * 0x2000:(NAME_BANK + 1) * 0x2000]; eb = prg[ENEMY_BANK * 0x2000:]
    enemies = []
    for i in range(0x80):
        r = eb[i * 32:i * 32 + 32]; p = (r[0x18] | r[0x19] << 8) - 0x8000
        nm = mtext.dec(nb[p:p + 16]) if 0 < p < 0x2A5 else ""
        w = lambda o: (r[o] | r[o + 1] << 8)
        enemies.append([nm, w(3) & 0x3FF, w(7) & 0x3FF, w(9) & 0x3FF, w(0x1A), w(0x1C)] if nm else None)
    assert enemies[0x43][:2] == ["でんきスタンド", 6], enemies[0x43]
    ch = [mtext.CH.get(i, "") for i in range(256)]
    js = {"enemies": enemies, "items": items, "psi": psi, "dest": names[DEST[0]:DEST[1]], "ch": ch, "z2": z2,
          "area": "".join("%02X" % v for v in area.flatten())}
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as f:
        f.write("window.MOTHER_DATA=" + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";")
