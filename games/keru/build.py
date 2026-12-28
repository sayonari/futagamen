"""ケルナグールの素材づくり．すべて ROM のデータから直接作る（エミュレータも，前もっての撮影も要らない）．
  assets/font.png   … 仮名・数字・英字
  assets/map.png    … 全体マップ 2048×2048（ゲームの画面と全画素一致．verify_map.py で確認）／ map_s.png … 1/4 の縮小版
  assets/people.png … 人物 30 人（48×64 ずつ 10 列）／ poses.png … 技の型（64×64 ずつ．1 段目から順に技 1〜26）／ foes.png … 構えの絵 17 色
  assets/data.js    … 場所・持ち物・相手・技・せりふの表（window.KERU）"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import keru_rom as R


def grid(cells, cols):
    h, w = cells[0].shape[:2]; rows = (len(cells) + cols - 1) // cols
    a = np.zeros((rows * h, cols * w, 4), np.uint8)
    for i, c in enumerate(cells): a[i // cols * h:i // cols * h + h, i % cols * w:i % cols * w + w] = c
    return Image.fromarray(a)


def build(g, theme, rom):
    out = os.path.join(theme, "assets"); p = R.prg(rom); tiles = gamelib.chr_tiles(rom)
    # 0〜7 行目：仮名と数字（CHR 先頭の 128 タイル），8〜9 行目：英字 A〜Z（CHR の $22A〜$243）
    gamelib.font_png([tiles[i] for i in list(range(128)) + [0x22A + i for i in range(26)]], os.path.join(out, "font.png"))
    T, O, code, pal = R.world_image(p, tiles)
    im = Image.fromarray(code, "P"); im.putpalette([v for c in pal for v in c] + [0] * (768 - 48)); im.save(os.path.join(out, "map.png"), optimize=True)
    im.convert("RGB").resize((512, 512), Image.BOX).quantize(64).save(os.path.join(out, "map_s.png"), optimize=True)
    d = R.tables(p)
    grid([R.person(p, tiles, i) for i in range(30)], 10).save(os.path.join(out, "people.png"), optimize=True)
    grid([R.pose(p, tiles, n, 0x10) for n in d["pose"]], 9).save(os.path.join(out, "poses.png"), optimize=True)
    grid([R.pose(p, tiles, 1, c) for c in d["cloth"]], 9).save(os.path.join(out, "foes.png"), optimize=True)
    d["terr"] = "".join("%x" % v for v in T.ravel())
    d["obj"] = {"%d,%d" % k: v for k, v in O.items()}
    d["msg"] = R.messages(p)
    with open(os.path.join(out, "data.js"), "w", encoding="utf-8") as f: f.write("window.KERU=" + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";\n")
