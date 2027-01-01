"""人物・品物の絵の部品の番号を，動いているゲームの人物の表から写す → sprites.json（数字だけ．絵は入れない．ふだんは使わない）．先に scene.py と bossrig.py"""
import json
from scene import *


def grab(n, x0, y0, x1, y1):
    """画面のわくの中の 8×16 の部品 [x, y, CHR の番地, 向きと色]（左上を 0 に）と色"""
    r = n.ram; o = r[0x200:0x300].reshape(64, 4); L = []
    for y, t, a, x in o.tolist():
        if y >= 0xEF or not (x0 <= x <= x1 and y0 <= y <= y1): continue
        L.append([x, y, int(r[0x7F0 + (t & 1) * 4 + (t >> 6)]) * 1024 + (t & 62) * 16, a & 0xC3])
    if not L: return None
    mx, my = min(q[0] for q in L), min(q[1] for q in L); return {"p": [[q[0] - mx, q[1] - my, q[2], q[3]] for q in L], "c": [int(v) & 63 for v in r[0x7D0:0x7E0]]}


if __name__ == "__main__":
    n = boot(); S = {}
    def clear():
        for i in range(16): n.poke(0x4B8 + i, 0); n.poke(0x528 + i, 0); n.poke(0x30A + i, 0)
    stage(n, 1); base = n.save_state(); r = n.ram; x, y = int(r[0x334]), int(r[0x31A]); S["bill"] = grab(n, x - 20, y - 30, x + 20, y + 24)
    for k, nm in enumerate(("wR", "wM", "wF", "wS", "wL", "wB", "wX")):
        n.load_state(base); n.run(1); clear(); n.poke(0x528, 0); n.poke(0x5A8, k); n.poke(0x4B8, 1); n.poke(0x33E, 150); n.poke(0x324, 90); n.run(6); r = n.ram; ex, ey = int(r[0x33E]), int(r[0x324]); S[nm] = grab(n, ex - 20, ey - 24, ex + 16, ey + 12); n.screenshot(path("c_" + nm)[:-3] + ".png", 1)
    n.load_state(base); n.run(1); clear(); n.poke(0x528, 3); n.poke(0x5A8, 3); n.poke(0x4B8, 1); n.poke(0x33E, 150); n.poke(0x324, 90); n.run(8); r = n.ram; ex, ey = int(r[0x33E]), int(r[0x324]); S["pod"] = grab(n, ex - 14, ey - 16, ex + 8, ey + 6); print("pod", ex, ey)
    get(n, "boss6"); n.run(30); r = n.ram; i = [i for i in range(16) if r[0x528 + i] == 0x13 and r[0x4B8 + i]][0]; ex, ey = int(r[0x33E + i]), int(r[0x324 + i]); S["giant"] = grab(n, ex - 30, ey - 44, ex + 30, ey + 44)
    print({k: (len(v["p"]) if v else None) for k, v in S.items()}); json.dump(S, open(os.path.join(HERE, "sprites.json"), "w"), separators=(",", ":"))
