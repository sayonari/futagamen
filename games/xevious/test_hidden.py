"""隠れキャラの実測：無敵（$EE に 0 を書き続ける．確認用）でエリアを進み，隠れた地上物（種類 $36＝ソル，$38＝スペシャルフラッグ）が出たら
自機を合わせてブラスターを落とし，出現・得点・残機の変化を記録する．
  .cache/venv/bin/python games/xevious/test_hidden.py [エリア数]   → .cache/xevious/shots/hidden_*.png"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
NA = int(sys.argv[1]) if len(sys.argv) > 1 else 3
nes = boot(0)
def score(r): return int("".join(str(int(x) & 15) for x in r[0x80:0x87])) * 10
prev = nes.ram.astype(int); shots = []; evs = []
for f in range(4200 * NA):
    r = nes.ram.astype(int); pad = []
    tgt = None
    for s in range(0, 0x80, 8):
        if r[0x300 + s] in (0x36, 0x38, 0x3C, 0x3E) and r[0x301 + s] == 0: tgt = s; break
    if tgt is not None:
        ox, oy, px, py = r[0x303 + tgt], r[0x302 + tgt], r[0x23], r[0x24]
        if px < ox - 1: pad.append("right")
        elif px > ox + 1: pad.append("left")
        if r[0x300 + tgt] == 0x3E:                       # 出た旗は重なって取る
            if py > oy + 2: pad.append("up")
            elif py < oy - 2: pad.append("down")
        else:
            want = oy + 0x40                              # 照準（自機の上）を物に合わせる
            if py > want + 2 and py > 0x60: pad.append("up")
            elif py < want - 2 and py < 0xD0: pad.append("down")
            on = r[0x2E] or (r[0x300 + tgt] == 0x38 and 0 <= (oy - py + 0x4B) & 255 < 0x17 and abs(ox - px) < 4)     # 旗は照準が反応しない（$D749 で照準の印を元に戻している）ので，同じ条件を自分で計算
            if on and f % 8 < 3: pad.append("a")     # A＝ブラスター
    else:
        if f % 4 < 2: pad.append("b")                    # B＝ザッパー
        if r[0x24] < 0xB0: pad.append("down")
    nes.hold(*pad); nes.poke(0xEE, 0); nes.run(1); r2 = nes.ram.astype(int)
    for s in range(0, 0x80, 8):
        a, b = prev[0x300 + s], r2[0x300 + s]
        if a != b and (a in (0x36, 0x38, 0x3A, 0x3C, 0x3E) or b in (0x36, 0x38)):
            e = "エリア %d 行 $%02X：種類 $%02X→$%02X  x=$%02X y=$%02X  得点 %+d  残り %d→%d" % (r2[0x90] + 1, r2[0x99], a, b, r2[0x303 + s], r2[0x302 + s], score(r2) - score(prev), prev[0x8D], r2[0x8D])
            evs.append(e); print(e)
            if b in (0x3A, 0x3E) or (a, b) == (0x3C, 0x10): nes.run(20); shots.append(nes.frame.copy())
    if r2[0x8D] != prev[0x8D]: print("  残り %d→%d（エリア %d 行 $%02X）" % (prev[0x8D], r2[0x8D], r2[0x90] + 1, r2[0x99])); nes.run(2); shots.append(nes.frame.copy())
    prev = nes.ram.astype(int)
if shots: montage(shots[:16], "shots/hidden_events.png", 4)
