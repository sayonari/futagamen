"""しりとりの盤面を実際に表示させ，画面の色と絵柄（CHR）を突き合わせて，パネルの色（属性 0〜3 ごとの 4 色）を調べる．
PPU のパレットは下画面から読めないので，素材づくりのときにエミュレータの画面から拾う．出力: .cache/<id>/pal.json
ついでに確認用の場面（しりとり・神経衰弱・数字さがし・じゃんけんの開始直後）を .cache/<id>/mg*.st に保存する．"""
import json, sys
from wg import *
import wgdata, gamelib

def start_minigame(nes, scene, level):
    """面の開始直後の状態から，ミニゲームの場面へ切り替える（場面番号 $71 を最後に書く）"""
    load(nes, "start"); nes.poke(0xD3, level); nes.poke(0x72, 0); nes.poke(0x71, scene)

def find_panel(frame, pat, x0, y0):
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            reg = frame[y0 + dy:y0 + dy + 24, x0 + dx:x0 + dx + 24]
            m = {}; ok = True
            for v in range(4):
                px = reg[pat == v]
                if len(px) == 0: continue
                if (px != px[0]).any(): ok = False; break
                m[v] = [int(c) for c in px[0]]
            if ok and len(m) >= 2: return dx, dy, m
    return None

if __name__ == "__main__":
    g = gamelib.game(GID); rom = open(g["rom_path"], "rb").read(); prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    G = wgdata.gfx(prg)
    nes = Nes(game=GID); nes.run(480)
    while nes.ram[0x71] != 2: nes.press("start", 5, 115)      # タイトル → マップ → 最初の面（押しすぎるとポーズになる）
    nes.run(600); save(nes, "start")      # 最初の面で操作できる状態
    pal = {}; pos = set()
    for lv in (0, 1, 2, 3, 4):
        start_minigame(nes, 4, lv); nes.run(330); save(nes, "mg4_%d" % lv)
        r = nes.ram
        for i in range(24):
            v = int(r[0x570 + i])
            if v >= 0x80: continue
            f = find_panel(nes.frame, wgdata.pattern(tiles, G[v]), 40 + 32 * (i % 6), 32 + 32 * (i // 6))
            if not f: print("見つからない", lv, i, hex(v)); continue
            pos.add((f[0], f[1])); pal.setdefault(G[v][2], {}).update({str(k): c for k, c in f[2].items()})
    for lv in (0, 1, 2):
        start_minigame(nes, 9, lv); nes.run(900); save(nes, "mg9_%d" % lv)
    start_minigame(nes, 19, 0); nes.run(600); save(nes, "num0")
    start_minigame(nes, 23, 0); nes.run(200); save(nes, "jan0")
    print("ずれ", pos); print(pal)
    json.dump(pal, open(os.path.join(C, "pal.json"), "w"))
