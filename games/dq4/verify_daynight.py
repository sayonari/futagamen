"""昼夜の見分けの検算．世界地図を 1 日ぶん以上往復し，1 歩ごとに
時刻（SRAM 側の $62ED．下画面からは読めない）と，RAM にあるパレットの控え（$05FD，$0600〜$0602．下画面が使う値）を記録して，
パレットが変わった時刻を表示する．敵が出たら倒す（HP は SRAM 側で戻す．確認用の操作）．
使い方: python3 games/dq4/verify_daynight.py"""
import ctypes, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes
import capture_world as cw

nes = Nes(game="dq4"); nes.load_state(cw.warp_state(nes)); nes.run(200)
assert (nes.ram[0x42], nes.ram[0x43]) == (164, 46)
def black(): return (nes.frame.sum(-1) == 0).mean()
def step(d): nes.hold(d); nes.run(16); nes.pad = 0; nes.run(8)
for _ in range(3): step("down")
prev = None; seen = {}; n = 0
for i in range(700):
    step(["left", "right"][i % 2])
    if black() > 0.7:
        nes.run(100)
        if black() > 0.7:
            for k in range(60):
                ctypes.cast(nes.lib.retro_get_memory_data(0), ctypes.POINTER(ctypes.c_uint8))[0xB6] = 27
                nes.press("a", 5, 55)
                if black() < 0.4: break
            nes.press("b", 5, 30); nes.run(30)
        continue
    r = nes.ram
    if ((r[0xEC] + 8) & 255, (r[0xED] + 7) & 255) != (r[0x42], r[0x43]): continue        # 世界地図で立ち止まっているときだけ
    key = (int(r[0x5FD]), int(r[0x600]), int(r[0x601]), int(r[0x602])); t = int(nes.sram[0x2ED])
    if key != prev:
        print("時刻 %3d から  パレット %s  画面の明るさ %d" % (t, ",".join("%d" % v for v in key), nes.frame.mean())); prev = key; n += 1
        if key not in seen: seen[key] = 1; nes.screenshot(os.path.join(cw.C, "shots", "phase_%d.png" % len(seen)), 1)
    if n > 12: break
