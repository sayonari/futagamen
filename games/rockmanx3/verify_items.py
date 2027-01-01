"""地図の印の場所に本当に物があり，取ると決まった印が立つかの試験： python3 games/rockmanx3/verify_items.py   先に states.py
  壁ぬけで印の所へ動かして拾わせ，取った印のメモリが，ROM の表の値（印）どおりに変わるかを見る"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
from nesrun import Nes, ROOT
src = open(os.path.join(HERE, "states.py")).read().split('go("w:420 "')[0]; exec(compile(src.split('"""', 2)[2], "states", "exec")); ok = bad = 0
def b(a): return int(n.peek(a)[0])
def spawns(st):      # ROM の置き場所の表（theme/live.js の raw と同じ読み方）
    at = b(0x3CCE4B + st * 2) | b(0x3CCE4B + 1 + st * 2) << 8; col = -1; out = []
    while True:
        c = b(0x3C0000 | at); at += 1
        if c == col: return out
        col = c
        while True:
            p = [b(0x3C0000 | at + i) for i in range(7)]; at += 7; out.append((p[0] & 15, p[3], p[4], p[5] | (p[6] & 31) << 8, p[1] | p[2] << 8))
            if p[6] & 0x80: break
for st in range(1, 9):
    for k, t, bit, x, y in [e for e in spawns(st) if e[:2] in ((0, 5), (0, 11), (0, 23))]:
        a = {5: 0x1FD1, 11: 0x1FD4, 23: 0x1FD7}[t]; load("st%d" % st); fly([(x, y - 24)]); go("w:90 left:6 w:20 right:12 w:20 left:6 w:260"); v = u8(a); good = v & bit == bit; ok += good; bad += not good
        print("ステージ", st, {5: "サブタンク", 11: "ライフアップ", 23: "ライドアーマー"}[t], (x, y), "印 %02X" % bit, "→ %02X" % v, "" if good else "★取れなかった")
print("取れた", ok, "取れなかった", bad)
