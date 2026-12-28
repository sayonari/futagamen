"""MOTHER の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png           … CHR の最後の 4KB（字形 256 枚）
  assets/z2/<行>_<列>.png   … 世界（256×256 区画）を 1/2 に縮めた絵．1024 画素（32 区画）ずつに分け，何も無い所は作らない
  assets/z4/<行>_<列>.png   … 1/4 に縮めた絵．1024 画素（64 区画）ずつ
  assets/world_s.png        … 1/16（1 区画＝4 画素．1024×1024）
  assets/world_a.png        … 全体図（1 区画＝0.75 画素．192×192）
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
    ws = Image.fromarray(z4).resize((1024, 1024), Image.BOX)
    ws.convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "world_s.png"), optimize=True)
    ws.resize((192, 192), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "world_a.png"), optimize=True)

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
