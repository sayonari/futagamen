"""確認用：好きな場所からゲームを始める．
名前を決め終わった直後の状態（.cache/mother/n5.st）で，電池側の「現在地」（$7404〜$7407）を書き換えてからプロローグを流すと，
その場所の地図がふつうに読み込まれて歩ける（解析用の PC でだけできる．2画面目からは電池側は読み書きできない）．
  python3 games/mother/warp.py 区画X 区画Y 出力.png [保存名]   （区画＝64 画素単位．10 進．主人公はそこから右へ 2，下へ 2 区画ほどの所に立つ）"""
import ctypes as C_, os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/mother"


def poke_sram(nes, addr, v):
    ptr = nes.lib.retro_get_memory_data(0)
    C_.cast(ptr, C_.POINTER(C_.c_uint8))[addr - 0x6000] = v


def start_at(nes, cx, cy, fx=0, fy=0):
    nes.load_state(pickle.load(open(os.path.join(C, "n5.st"), "rb"))); nes.run(1)
    for a, v in ((0x7404, fx), (0x7405, cx), (0x7406, fy), (0x7407, cy)): poke_sram(nes, a, v)
    for i in range(12):
        nes.run(300); nes.press("a", 10, 2)
    nes.run(120)
    nes.press("b", 10, 40)       # 開いてしまったコマンド窓を閉じる
    r = nes.ram
    if r[0x19] != cx: nes.run(60)


if __name__ == "__main__":
    cx, cy, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    nes = Nes(game="mother"); start_at(nes, cx, cy)
    fr = [nes.frame.copy()]; pos = []
    r = nes.ram; pos.append("start X%02X%02X Y%02X%02X a%02X" % (r[0x19], r[0x18], r[0x1B], r[0x1A], r[0x14]))
    for d in ("right", "down", "left", "up"):
        nes.hold(d); nes.run(48); nes.pad = 0; nes.run(10); fr.append(nes.frame.copy())
        r = nes.ram; pos.append("%s X%02X%02X Y%02X%02X a%02X" % (d, r[0x19], r[0x18], r[0x1B], r[0x1A], r[0x14]))
    print(" | ".join(pos))
    Image.fromarray(np.hstack(fr)).save(os.path.join(C, out))
    if len(sys.argv) > 4: pickle.dump(nes.save_state(), open(os.path.join(C, sys.argv[4] + ".st"), "wb"))
