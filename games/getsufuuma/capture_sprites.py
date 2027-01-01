"""下画面で使う絵の「番号」を，ゲームを動かして写す → sprites.json（CHR の絵の通し番号・ずれ・向き・色の番号だけ．絵そのものは入っていない）
ボスは .cache/getsufuuma/bossf0〜2.st（bossrig.py が作る）から写す"""
import json
import numpy as np
from scene import *
from nesrun import Nes
rom_ = gamelib.rom_bytes(G); C = rom_[16 + len(gamelib.prg(rom_)):]; IDX = {}
for i in range(len(C) // 16 - 1, -1, -1): IDX[C[i * 16:i * 16 + 16]] = i
O = {}


def oam(n, name, box=None, skip=()):
    """人物の表から，box＝(x0, y0, x1, y1) の中の部品を写す"""
    o = n.ram[0x200:0x300].reshape(64, 4).astype(int); vr = n.vpeek(0, 0x2000).tobytes(); pal = n.vpeek(0x3F10, 16).tolist(); P = []
    for i, (y, t, a, x) in enumerate(o):
        if y >= 0xEF or i in skip or box and not (box[0] <= x <= box[2] and box[1] <= y <= box[3]): continue
        b = (t & 1) * 0x1000 + (t & 0xFE) * 16; P.append([int(v) for v in (x, y + 1, IDX[vr[b:b + 16]], IDX[vr[b + 16:b + 32]], a & 0xC3)])
    if not P: print("無い", name); return
    x0, y0 = min(p[0] for p in P), min(p[1] for p in P); O[name] = {"p": [[p[0] - x0, p[1] - y0] + p[2:] for p in P], "c": pal}


def shot(n, name, x, y, w, h):
    """画面の x, y（8 ドット単位）の背景の絵を，色と形から CHR の番号にもどす"""
    f = n.frame; pal = [0x0F, 0x30, 0x16, 0x12]; cols = {}; P = []
    for v in range(h):
        for u in range(w):
            q = f[y + v * 8:y + v * 8 + 8, x + u * 8:x + u * 8 + 8].astype(int); k = np.zeros((8, 8), int)
            for yy in range(8):
                for xx in range(8): r, g, b = q[yy, xx]; k[yy, xx] = 0 if r + g + b < 60 else 1 if min(r, g, b) > 200 else 2 if r > b else 3
            d = np.packbits((k & 1).astype(np.uint8), axis=1).tobytes() + np.packbits((k >> 1).astype(np.uint8), axis=1).tobytes()
            if k.any(): P.append([u * 8, v * 8, int(IDX.get(d, -1))])
    for p in P:                                 # 色の読みちがいがあっても，16×16 の並び（左上・左下・右上・右下）から分かる
        if p[2] < 0 and P[0][2] >= 0: p[2] = P[0][2] + p[0] // 8 * 2 + p[1] // 8
    if any(p[2] < 0 for p in P): print("見つからない", name, P)
    O[name] = {"b": P, "c": pal}


if __name__ == "__main__":
    n = boot(); S = n.save_state(); oam(n, "hero")
    event(n, [v for v in R0.events() if v[2] == 0 and v[3] == 0 and v[4] == 1][0], 400); oam(n, "fuma", (110, 130, 146, 190))
    put(n, (0x7D9, 255), (0x7DA, 255)); n.run(5); n.press("start", 5, 40)
    for i in range(7):
        n.press("b", 5, 10)
        for _ in range(80):
            n.run(1)
            if n.frame[24:40, 112:128].max() > 99: break
        n.run(4); shot(n, "w%d" % i, 112, 24, 2, 2); print(i, n.ram[0x7C6], len(O["w%d" % i]["b"]))
    for i in range(7):
        n.press("a", 5, 10)
        for _ in range(80):
            n.run(1)
            if n.frame[24:40, 144:160].max() > 99: break
        n.run(4); shot(n, "i%d" % i, 144, 24, 2, 2)
    n.load_state(S); n.run(1); put(n, (0x7EF, 1)); event(n, [v for v in R0.events() if v[2] == 3][0], 250); shot(n, "sword", 200, 24, 2, 2); shot(n, "doll", 168, 16, 1, 1); shot(n, "fu", 200, 16, 1, 1)
    for k in range(3):
        n.load_state(S); n.run(1); event(n, [v for v in R0.events() if v[2] == (4, 4, 3)[k]][(0, 5, 0)[k]], 250); oam(n, ("old", "bone", "shop")[k], (80, 70, 176, 170))
    # 面ごとの背景の色（番号だけ）→ pals.json
    pals = {}; ev = [v for v in R0.events() if v[2] == 0]
    for f, d in sorted({(e[3], e[4] & 31) for e in ev}): e = next(e for e in ev if (e[3], e[4] & 31) == (f, d)); n.load_state(S); n.run(1); event(n, [*e[:4], d, e[5]], 300); pals["%d.%d" % (f, d)] = n.vpeek(0x3F00, 16).tolist()
    for k in range(3):      # 三途の川
        b, ob = R0.maze(k); x, y = [(o[0], o[1]) for o in ob if o[2] == 7][0]; d, dx, dy = next((i, *v) for i, v in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))) if b[y - v[1]][x - v[0]] == 0); n.load_state(S); n.run(1); maze(n, k, x - dx, y - dy, d, 250); n.hold("up")
        for _ in range(400):
            n.run(1)
            if n.ram[0xF7] != 1: break
        n.pad = 0; n.run(250); pals["0.%d" % (12 + k)] = n.vpeek(0x3F00, 16).tolist()
    json.dump(pals, open(os.path.join(HERE, "pals.json"), "w"), separators=(",", ":"))
    f = os.path.join(HERE, "sprites.json"); O = {**(json.load(open(f)) if os.path.exists(f) else {}), **O}; json.dump(O, open(f, "w"), separators=(",", ":")); print(len(O), list(O))
