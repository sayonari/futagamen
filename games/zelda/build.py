"""ゼルダの伝説1の素材：フォント，道具とリンクの絵，迷宮の背景のタイル，羊皮紙の地図，地上の写真．
上部表示とサブ画面の道具の絵・フォント・地上の写真は，先にゲーム画面から撮っておく（games/zelda/ で実行）：
  python3 capture_overworld.py   … .cache/zelda/overworld.png（数分）
  python3 capture_assets.py      … .cache/zelda/font.png，icons.png，icons.json
リンクの絵と迷宮のタイルは ROM に素のまま入っている（位置は NOTES.md）．羊皮紙の地図は zl_mapart.py が，写真から読んだ地形の並びをもとに描き起こす"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# ヘッダを含む ROM の位置：(先頭のタイル番号, 枚数, 位置)
SPR = 32925                                                   # スプライトの共通の絵（0〜111）
DUN = [(0, 112, 34717), (112, 130, 49451), (242, 14, 36509)]     # 迷宮の背景の絵 256 枚
RGB = {0x29: (136, 216, 0), 0x32: (211, 210, 255), 0x16: (181, 49, 32), 0x27: (234, 158, 34), 0x17: (153, 78, 0)}
PAD = (4, 14, 10)                                             # 地図の紙の余白（マス）：左右，上，下


DUN_US = [(0, 112, 34703), (112, 130, 49451), (242, 14, 36495)]


def tile(rom, off):
    return gamelib.chr_tiles(rom, rom[off:off + 16])[0]


def link(rom, coat, spr=SPR):
    """正面を向いたリンク（16×16）"""
    im = np.zeros((16, 16, 4), np.uint8); pal = [None, RGB[coat], RGB[0x27], RGB[0x17]]
    for k, t in enumerate((8, 9, 10, 11)):
        m = tile(rom, spr + t * 16); y, x = k % 2 * 8, k // 2 * 8
        for v in (1, 2, 3): im[y:y + 8, x:x + 8][m == v] = pal[v] + (255,)
    return im


def terrain(world):
    """地上の写真 → 16×16 画素のマスごとの地形（0 道，1 岩山，2 森，3 水，5 墓地の地面，6 白い岩，7 墓石，8 入口）"""
    h, w = world.shape[:2]; b = world.reshape(h // 16, 16, w // 16, 16, 3).transpose(0, 2, 1, 3, 4).reshape(h // 16, w // 16, 256, 3).astype(np.int32)
    fr = lambda c: (np.abs(b - np.array(c)).sum(-1) < 40).mean(-1)
    brown, blue, green, grey, white, black = [fr(c) for c in ((153, 78, 0), (66, 64, 255), (12, 147, 0), (102, 102, 102), (255, 254, 255), (0, 0, 0))]
    g = np.zeros(b.shape[:2], np.uint8)
    g[brown > .18] = 1; g[green > .12] = 2; g[blue > .4] = 3; g[grey > .45] = 5; g[white > .12] = 6; g[(grey > .2) & (blue > .05) & (blue < .4)] = 7; g[black > .85] = 8
    return g


def parchment(world, a):
    """ふちのちぎれた羊皮紙に描いた全体図 hyrule.png と，迷宮用の白紙 sheet.png．どれも 960×408"""
    import zl_mapart as art
    g = terrain(world); G = np.pad(g, ((PAD[1], PAD[2]), (PAD[0], PAD[0]))); W, H = 960, 408
    kinds = {5: dict(wash=(146, 142, 156), a=.7, soft=.3), 3: dict(wash=(62, 116, 222), coast=1, glyph="wave", a=.88), 1: dict(wash=(190, 108, 40), glyph="peak", edge=.55, a=.76),
             2: dict(wash=(62, 158, 36), glyph="tree", edge=.35, a=.8), 6: dict(wash=(206, 202, 222), glyph="peak", edge=.5, a=.8), 7: dict(glyph="grave"), 8: dict(wash=(40, 22, 12), a=1, soft=.2)}
    new, pap = art.draw(G, W, H, kinds, seed=4)
    edge = art.torn(W, H, seed=9)
    for im, n in ((new, "hyrule"), (pap, "sheet")): art.age(im, edge).save(os.path.join(a, n + ".png"), optimize=True)


def build(g, theme, rom):
    c = g["cache"]; a = os.path.join(theme, "assets"); us = g.get("tag") == "us"      # 米国版は，絵の場所が 14 バイト前へずれる
    for f in ("overworld.png", "font.png", "icons.png", "icons.json"):
        assert os.path.exists(os.path.join(c, f)), "素材がありません．games/zelda/ で capture_overworld.py と capture_assets.py を実行してください"
    # フォント：濁点・半濁点はゲームではマスの左上にあり，文字の右上のマスに置かれる．
    # 共通ライブラリは「真上のマス」に置くので，印をマスの右下へ寄せて文字の右肩に付いて見えるようにする
    font = np.array(Image.open(os.path.join(c, "font.png")))
    for idx in (94, 95):
        r, col = divmod(idx, 16); cell = font[r * 8:r * 8 + 8, col * 8:col * 8 + 8].copy()
        ys, xs = np.nonzero(cell[:, :, 3])
        if not len(ys): continue                                  # 米国版には仮名が無い
        h, w = ys.max() + 1, xs.max() + 1
        new = np.zeros_like(cell); new[8 - h:, 8 - w:] = cell[:h, :w]
        font[r * 8:r * 8 + 8, col * 8:col * 8 + 8] = new
    Image.fromarray(font).save(os.path.join(a, "font.png"), optimize=True)
    # 道具とリンクの絵を1枚にまとめる（余白は切り落とす）
    ic = np.array(Image.open(os.path.join(c, "icons.png")).convert("RGBA")); names = json.load(open(os.path.join(c, "icons.json"))); pics = {}
    for i, n in enumerate(names):
        q = ic[i // 8 * 16:i // 8 * 16 + 16, i % 8 * 16:i % 8 * 16 + 16]; ys, xs = np.nonzero(q[..., 3]); pics[n] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    for k, coat in enumerate((0x29, 0x32, 0x16)): pics["link%d" % k] = link(rom, coat, SPR - 14 if us else SPR)
    sheet = np.zeros((17 * ((len(pics) + 14) // 15), 17 * 15, 4), np.uint8); pos = {}
    for i, (n, q) in enumerate(pics.items()):
        y, x = i // 15 * 17, i % 15 * 17; h, w = q.shape[:2]; sheet[y:y + h, x:x + w] = q; pos[n] = [x, y, w, h]
    Image.fromarray(sheet).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")
    # 迷宮の背景の絵 256 枚（色番号のまま．16×16 枚）
    t = np.concatenate([gamelib.chr_tiles(rom, rom[o:o + n * 16]) for _, n, o in (DUN_US if us else DUN)])
    Image.fromarray(t.reshape(16, 16, 8, 8).transpose(0, 2, 1, 3).reshape(128, 128) * 85).save(os.path.join(a, "dun.png"), optimize=True)
    world = Image.open(os.path.join(c, "overworld.png")).convert("RGB")          # 4096×1408（1画面 256×176）
    parchment(np.asarray(world), a)
    world.resize((2048, 704), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=48).save(os.path.join(a, "map.png"), optimize=True)      # 拡大表示用の写真（1画面 128×88）
