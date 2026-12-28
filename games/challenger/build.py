"""チャレンジャーの素材：フォント，キーワードの絵，シーン2（地上）の全体マップ，入口 11 か所の位置の表．
絵と表はどれも手元の ROM から作る（git には入れない）．先に games/challenger/ で次を実行して .cache/challenger/ に絵を作っておく：
  python3 capture_world.py   … world.png（数十秒）
  python3 capture_items.py   … keys.png
入口の位置は PRG $B4BE（X）と $B4C9（Y）の 11 個ずつ（32 ドット単位）．0〜8＝洞窟，9＝偽のピラミッド，10＝ピラミッド．
全体マップは横 256〜2559，縦 0〜2559 の範囲（9×10 画面）．横 0〜255 はゲームの世界の外（データの折り返し）なので切り落とす．"""
import json, os, shutil
from PIL import Image
import gamelib

X0, W, H = 256, 2304, 2560


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    c = g["cache"]; a = os.path.join(theme, "assets")
    for f in ("world.png", "keys.png"):
        assert os.path.exists(os.path.join(c, f)), "素材がありません．games/challenger/ で capture_world.py と capture_items.py を実行してください"
    gamelib.font_png([tiles[i] for i in range(36)], os.path.join(a, "font.png"))     # スプライト用の絵の先頭が 0〜9・A〜Z
    shutil.copy(os.path.join(c, "keys.png"), os.path.join(a, "keys.png"))
    world = Image.open(os.path.join(c, "world.png")).convert("RGB").crop((X0, 0, X0 + W, H))
    world.resize((W // 2, H // 2), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(a, "map.png"), optimize=True)      # ちかく用（半分）
    world.resize((W // 8, H // 8), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=48).save(os.path.join(a, "map_s.png"), optimize=True)    # ぜんたい用（1/8）
    ent = [[prg[0x34BE + i] * 32 - X0 + 16, prg[0x34C9 + i] * 32 + 16] for i in range(11)]
    data = {"x0": X0, "w": W, "h": H, "ent": ent}
    with open(os.path.join(a, "data.js"), "w") as f:
        f.write("window.CHALLENGER_DATA=" + json.dumps(data, separators=(",", ":")) + ";")
