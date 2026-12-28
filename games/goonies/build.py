"""グーニーズの素材：フォント，持ち物の絵，全エリアの全体図，隠しアイテム・牢屋・出口の場所の表．
絵と表はどれも手元の ROM から作る（git には入れない）．先に games/goonies/ で次を実行して .cache/goonies/ に絵を作っておく：
  python3 capture_map.py     … map/area1〜9.png と map.json
  python3 capture_items.py   … icons.png と icons.json
隠しアイテムの場所は PRG 内の物体の表から読む（NOTES.md「物体の表」）：
  $D161+ページ … そのページの表の番号．表は $D22B+番号×16 から 8 個×2 バイト（X と高さの番号，種類）
  高さは 種類の区分（$BCA8）→ 区分ごとの開始位置（$BCBE）→ 高さの表（$BCC9）で決まる
  出すために押すボタンは $D082+エリア（奇数周），$D08C+エリア（偶数周）"""
import json, os, shutil
from PIL import Image
import gamelib


def objects(prg, page):
    B = lambda a: prg[a - 0x8000]
    rng = [(B(0xBCA8 + 2 * i), B(0xBCA9 + 2 * i)) for i in range(10)]
    idx = B(0xD161 + page); base = 0xD22B + idx * 16; out = []
    for k in range(8):
        b0, t = B(base + 2 * k), B(base + 2 * k + 1)
        if t == 0xFF: continue
        cls = next((i for i, (lo, hi) in enumerate(rng) if lo <= t < hi), 10)
        out.append((t, b0 & 0xF8, B(0xBCC9 + B(0xBCBE + cls) + (b0 & 7))))
    return out


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    c = g["cache"]; a = os.path.join(theme, "assets")
    for f in ("map/map.json", "icons.png", "icons.json"):
        assert os.path.exists(os.path.join(c, f)), "素材がありません．games/goonies/ で capture_map.py と capture_items.py を実行してください"
    # フォント：CHR の後半 8KB，文字コードがそのままタイル番号（$30〜$5A）
    gamelib.font_png([tiles[512 + 0x30 + i] for i in range(48)], os.path.join(a, "font.png"))
    shutil.copy(os.path.join(c, "icons.png"), os.path.join(a, "icons.png"))
    meta = json.load(open(os.path.join(c, "map", "map.json")))
    os.makedirs(os.path.join(a, "map"))
    data = {"icons": json.load(open(os.path.join(c, "icons.json"))), "areas": {},
            "btn": [list(prg[0x5082:0x508C]), list(prg[0x508C:0x5096])]}
    for n, m in meta.items():
        Image.open(os.path.join(c, "map", "area%s.png" % n)).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(a, "map", "area%s.png" % n), optimize=True)
        spots, cages, exits = [], [], []
        for p in sorted(int(k) for k in m["pages"]):
            px, py = m["pages"][str(p)]
            for t, x, y in objects(prg, p):
                e = [t, p, px + x, py + y - 48]          # 絵の中の位置（上の帯 48 ドットぶんを引く）
                if t < 0x18: spots.append(e)
                elif t < 0x20: cages.append([t - 0x18, p, px + x, py + y - 48])
                elif t in (0x30, 0x31): exits.append(e[1:])
        data["areas"][n] = {"w": m["w"], "h": m["h"], "ph": m["ph"], "front": m["front"], "back": m["back"], "pages": m["pages"],
                            "rooms": m["rooms"], "spots": spots, "cages": cages, "exits": exits}
    with open(os.path.join(a, "data.js"), "w") as f:
        f.write("window.GOONIES_DATA=" + json.dumps(data, separators=(",", ":")) + ";")
