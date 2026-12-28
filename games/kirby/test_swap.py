"""検証：汎用の形（$05E0＝2）の能力どうしを $05E3（と回数 $0598）の書き換えだけで入れ替えても，自然に取得したときと同じ動作になるか．
  python3 games/kirby/test_swap.py          … 立っているとき（下画面が書く条件）に書く：19×18 組すべて
  python3 games/kirby/test_swap.py busy     … 能力を使っている最中（B を押して 3・25 コマ目）にあえて書く：なぜ「使用中は書かない」のかの確認
能力 a を自然な手順（口に入れて飲み込む）で持たせ，b に書き換えたあと B を押して，カービィの脚本の番地（$6291/$627F．解析専用の読み取り）の
移り変わりを，b を自然に取得したときと比べる．"""
import sys
from kb import *
GEN = [0, 1, 2, 4, 5, 6, 7, 0xB, 0xC, 0xD, 0xE, 0xF, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16]
CNT = {6: 3, 0x13: 1, 0x14: 1}
BUSY = "busy" in sys.argv
nes = nes_at()


def ptr(): w = wram(nes); return (int(w[0x291]) << 8) | int(w[0x27F])


def trace(n=300, hold=40):
    out = []
    for i in range(n):
        nes.pad = 0
        if i < hold: nes.hold("b")
        nes.run(1); p = ptr()
        if not out or out[-1] != p: out.append(p)
    nes.pad = 0
    return out


def idle_rule():
    """下画面が「その場の入れ替え」を書く条件（app.js の step と同じ）"""
    r = nes.ram
    return r[0x51E] == 1 and r[0x5E0] == 2 and (r[0x5FB] & 0x84) == 4 and r[0x5E1] in (0, 1)


ST = {}; ref = {}
for a in GEN:
    load(nes, "mouthful"); nes.poke(0x5E8, CNT.get(a, 0)); nes.poke(0x5E2, a); nes.press("down", 5, 5); nes.run(400)
    ST[a] = nes.save_state(); ref[a] = trace()
bad = []; done = 0; skipped = 0
for a in GEN:
    for b in GEN:
        if a == b: continue
        for t in ((3, 25) if BUSY else (0,)):
            nes.load_state(ST[a]); nes.run(1)
            if t: nes.hold("b"); nes.run(t)
            rule = idle_rule()
            if not BUSY: assert rule
            nes.poke(0x598, CNT.get(b, 0)); nes.poke(0x5E3, b)
            if t:
                nes.run(40 - t); nes.pad = 0
                for i in range(900):
                    nes.run(1)
                    if ptr() in (0xB31A, 0xA79B) and i > 30: break
            else: nes.run(12)
            r = nes.ram; done += 1
            if r[0x5E3] != b or r[0x5E0] != 2: bad.append((a, b, t, rule, "能力 %02X 形 %02X になった" % (r[0x5E3], r[0x5E0])))
            elif trace() != ref[b]: bad.append((a, b, t, rule, "動作が違う"))
print("試した組: %d，食い違い: %d（うち下画面の条件を満たしていたもの: %d）" % (done, len(bad), sum(1 for x in bad if x[3])))
if BUSY:
    froms = sorted(set(x[0] for x in bad)); print("  食い違いが出た元の能力: " + " ".join("%02X" % x for x in froms))
    for x in bad[:12]: print("  例 %02X→%02X  %2d コマ目  条件 %s  %s" % x)
else:
    for x in bad: print("  %02X→%02X  %s" % (x[0], x[1], x[4]))
