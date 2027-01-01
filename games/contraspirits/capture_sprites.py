"""主人公などの絵の部品が ROM のどこにあるかを，動いているゲームの人物の表から探す → sprites.json（番地の数字だけ．ふだんは使わない）．先に states.py と bossrig.py"""
import json, re
from states import *
import romdata


def grab(n, R, S, x0, y0, x1, y1):
    """わくの中の 8×8 の部品 [x, y, ROM の位置か「圧縮の番地, 位置」, しるし] と色"""
    o = n.peek(0x3000000, 544); v = n.peek(0x1000000, 0x10000).tobytes(); reg = int(n.peek(0x6000001)[0]); base = (reg & 7) << 14; gap = ((reg >> 3 & 3) + 1) << 13; big = (16, 32, 64, 32)[min(3, reg >> 5)] if reg >> 5 < 3 else 32; sm = 16 if reg >> 5 >= 3 else 8; L = []; miss = 0
    for i in range(128):
        h = int(o[512 + i // 4]) >> (i % 4 * 2) & 3; x = int(o[i * 4]) - 256 * (h & 1); y, t, a = (int(q) for q in o[i * 4 + 1:i * 4 + 4]); w_ = big if h & 2 else sm
        if y >= 224 or not (x0 <= x <= x1 and y0 <= y <= y1): continue
        for r in range(w_ // 8):
            for c in range(w_ // 8):
                k = (t & 0xF0) + (r << 4) & 0xF0 | (t + c) & 15; p = (base + (gap if a & 1 else 0) + k * 32) & 0xFFFF; d = v[p:p + 32]
                if not any(d): continue
                q = R.find(d); z = None
                if q < 0:
                    for s, b in S.items():
                        j = b.find(d)
                        if j >= 0 and j % 32 == 0: z = [s, j]; break
                if q < 0 and z is None: miss += 1; continue
                L.append([x + (w_ - 8 - c * 8 if a & 64 else c * 8), y + (w_ - 8 - r * 8 if a & 128 else r * 8), q if q >= 0 else z, a & 0xCE])
    if not L: return None
    mx, my = min(q[0] for q in L), min(q[1] for q in L); print(len(L), "見つからない", miss); return {"p": [[q[0] - mx, q[1] - my, q[2], q[3]] for q in L], "c": [int(q) for q in n.peek(0x2000000, 512).view("<u2")[128:]]}


if __name__ == "__main__":
    n = boot(); R = gamelib.rom_bytes(G); S = {}; A = [int(m, 16) for m in re.findall(r"(?:gfx|packed)_([0-9A-F]{6})", open(os.path.join(ROOT, ".cache", "c3list.txt")).read())] if os.path.exists(os.path.join(ROOT, ".cache", "c3list.txt")) else []
    for a in A: S[a] = romdata.unpack(R, romdata.off(a))
    o = {}; get(n, "st1"); x, y = w(n, 0x20A), w(n, 0x20E); o["hero"] = grab(n, R, S, x - 24, y - 60, x + 40, y + 2)
    for nm, st, wait, box in (("climber", "boss3_8", 2, (96, 70, 168, 184)), ("robot", "boss3_25", 30, (90, 50, 175, 215)), ("snake", "s4_14", 2, (90, 0, 240, 210)), ("rope", "s4_21", 300, (0, 130, 84, 205))):
        if not os.path.exists(path(st)): continue
        get(n, st)
        for _ in range(wait): god(n); n.run(1)
        q = grab(n, R, S, *box); n.screenshot(path("c_" + nm)[:-3] + ".png", 1)
        if q: o[nm] = q
    json.dump({k: v for k, v in o.items() if v}, open(os.path.join(HERE, "sprites.json"), "w"), separators=(",", ":"))
