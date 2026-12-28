"""ワールド 1〜8（と 9＝ワープゾーン）のマップの絵を，ゲームが $6000〜 に展開した地形と ROM の絵から組み立てる．
（全メモリが読めない環境で使う静止画．全メモリが読めるときは下画面がその場で描く＝theme/course.js）
タイトルから始めるときにワールド番号（$0727）を書き続けて，そのワールドのマップを出し，地形・色・絵の番号を読む．
1 画面目は，ゲーム画面に写っている所（うろつく敵と小窓を除く）と画素単位で比べて確かめる．
出力: .cache/smb3/maps/w<1〜9>.png，maps.json（幅），.cache/smb3/world<1〜9>.st（各ワールドの開始の状態）．ROM 由来の絵なので git には入れない．
  python3 games/smb3/capture_maps.py"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s3 import Nes3, CACHE, save
import gamelib

OUT = os.path.join(CACHE, "maps"); os.makedirs(OUT, exist_ok=True)
MAP_PAGE = 12            # マップの組み立て表の PRG バンク


def start_world(nes, S, world):
    nes.load_state(S)
    nes.hold("start"); nes.run(5); nes.pad = 0
    for t in range(700):
        nes.poke(0x727, world)
        if t in (400, 420, 440): nes.hold("a")       # 「WORLD n」の小窓を閉じる
        else: nes.pad = 0
        nes.run(1)
    nes.run(60)


def nes_palette(nes):
    """画面全体を1色にして，64 色が実際に何色で出るかを読む"""
    S = nes.save_state(); out = []
    for c in range(64):
        nes.load_state(S)
        for a in range(32): nes.vpoke(0x3F00 + a, c)
        nes.run(1); u, k = np.unique(nes.frame.reshape(-1, 3), axis=0, return_counts=True); out.append(u[k.argmax()])
    nes.load_state(S); return np.array(out, np.uint8)


def render(tiles, page, b0, b1, pal, prg, chr_, rgb):
    """マスの番号の表 → 絵（1マス 16×16）．theme/course.js と同じ組み立て方"""
    H, W = tiles.shape; out = np.zeros((H * 16, W * 16), np.uint8); base = page * 0x2000
    for y in range(H):
        for x in range(W):
            t = int(tiles[y, x]); p = np.array([pal[0]] + [pal[(t >> 6) * 4 + j] for j in (1, 2, 3)], np.uint8)
            for k, (dy, dx) in enumerate(((0, 0), (8, 0), (0, 8), (8, 8))):
                c = prg[base + k * 256 + t]
                out[y * 16 + dy:y * 16 + dy + 8, x * 16 + dx:x * 16 + dx + 8] = p[chr_[(b0 if c < 128 else b1) * 64 + (c & 127)]]
    return rgb[out]


if __name__ == "__main__":
    G = gamelib.game("smb3"); rom = gamelib.rom_bytes(G); prg = gamelib.prg(rom); chr_ = gamelib.chr_tiles(rom)
    nes = Nes3(game="smb3"); nes.run(200); nes.press("start", 5, 60); S = nes.save_state(); rgb = nes_palette(nes); info = {}
    for w in range(9):
        start_world(nes, S, w); save(nes, "world%d" % (w + 1))
        t = np.concatenate(list(nes.peek(0x6000, 0x1B0 * 4).reshape(4, 27, 16)), 1)
        n = max([1] + [s + 1 for s in range(1, 4) if (t[17:26, s * 16:s * 16 + 16] != 2).any()])     # 空きの画面は全部 2 番
        img = np.zeros((192, n * 256, 3), np.uint8); best = 1
        r = nes.ram; im = render(t[16:27, :n * 16], MAP_PAGE, 0x14, int(r[0x71A]), nes.vpeek(0x3F00, 16), prg, chr_, rgb); img[16:192] = im
        for k in range(90):                    # 動く絵が同じ向きになるコマで，ゲーム画面と比べる（画面は 1 画素下にずれて映る）
            nes.run(1); d = (nes.frame[33:177, 16:240] != img[32:176, 16:240]).any(2).mean(); best = min(best, d)
        Image.fromarray(img).save(os.path.join(OUT, "w%d.png" % (w + 1))); info[str(w + 1)] = n * 256
        print("world %d 幅 %d　ゲーム画面と違う画素 %.2f%%（マリオ・うろつく敵・HELP の吹き出しなど）" % (w + 1, n * 256, best * 100))
    json.dump(info, open(os.path.join(OUT, "maps.json"), "w"))
