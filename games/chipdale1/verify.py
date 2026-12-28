"""番地の実測．  python3 games/chipdale1/verify.py
1) 花：空中の花の高さ（Y＝$20）を通らせて $5AE が増える．99 個から取ると 100 になり，1UP の星（物体）が出て，取ると残りが 1 増える
2) ゾーン番号 $31：0〜10 を書いて「ZONE x CLEAR!」の表示を並べる（.cache/chipdale1/zone_names.png）
3) クリア済みのビット $38／$39"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def fly(nes, n):
    for _ in range(n): nes.poke(0x440, 0x20); nes.poke(0x510, 0x20); nes.hold("right"); nes.run(1)
    nes.pad = 0


def main():
    nes = nes_at("play"); st = nes.save_state()
    fly(nes, 30); r = nes.ram; print("1) 花 2 つを通過：$5AA〜$5AE = %02X %02X %02X" % (r[0x5AA], r[0x5AC], r[0x5AE]))
    nes.load_state(st); nes.poke(0x5AC, 0x89); nes.poke(0x5AE, 0x89); objs = lambda r: {s for s in range(1, 16) if r[0x4D0 + s] & 0x80}
    o0 = objs(nes.ram); fly(nes, 60); r = nes.ram; new = sorted(objs(r) - o0)
    print("   99 個から：%02X %02X %02X，新しい物体の枠 %s，残り %02X" % (r[0x5AA], r[0x5AC], r[0x5AE], new, r[0x5B6]))
    for _ in range(240):
        r = nes.ram
        if new and r[0x4D0 + new[0]] & 0x80:
            nes.poke(0x440, int(r[0x440 + new[0]])); nes.poke(0x510, int(r[0x440 + new[0]]))
            nes.hold("right") if r[0x4F0] < r[0x4F0 + new[0]] else nes.hold("left")
        nes.run(1)
    print("   星を取ったあとの残り $5B6 = %02X（$83 なら 2 → 3）" % nes.ram[0x5B6])
    crops = []
    for z in range(11):
        nes.load_state(st); nes.poke(0x31, z); nes.poke(0x6D, 1); nes.run(300); crops.append(nes.frame[72:96, 72:184].copy())
    Image.fromarray(np.concatenate(crops, axis=0)).save(os.path.join(C, "zone_names.png"))
    print("2) zone_names.png を目で確認（上から 0，A〜J）")
    nes = nes_at("zoneA"); st = nes.save_state()
    for z in (3, 8, 9, 10):
        nes.load_state(st); nes.poke(0x31, z); nes.poke(0x6D, 1); nes.run(700); r = nes.ram
        print("3) ゾーン番号 %d をクリアあつかい → $38=%02X $39=%02X" % (z, r[0x38], r[0x39]))


if __name__ == "__main__":
    main()
