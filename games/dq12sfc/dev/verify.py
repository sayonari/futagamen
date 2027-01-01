"""出る敵の組が正しいか：いろいろな所で実際に戦いになるまで歩き，出た敵が下画面の表（data.js）に入っているかを見る： python3 games/dq12sfc/dev/verify.py"""
from states import *
import glob, json
D = json.loads(open(glob.glob(os.path.join(R, "dist", "themes", "DQ12SFC_*", "assets", "data.js"))[0], encoding="utf-8").read()[len("window.DQ="):-2])
def table():
    m, x, y = pos(); sea = rd(0xEEE) >= 0x40
    if m == 0x22: z = D["wz"][0][(y >> 4) * 8 + (x >> 4)]
    elif m == 0x21: z = D["wz"][2 if sea else 1][(y >> 4) * 16 + (x >> 4)]
    elif m == 0x92: z = D["rz"][((y >> 4) + 1) * 7 + (x >> 4) + 1]
    else: z = D["maps"][str(m)]["z"]
    return z, set() if z == 255 else set(D["z2"][z] if two() else D["z1"][z])
ok = ng = no = 0
for st, L in (("i_start", [(0x22, 41, 40), (0x22, 98, 30), (0x22, 14, 30), (0x22, 110, 80), (0x22, 30, 100), (0x22, 70, 101), (0x19, 7, 30), (0x15, 21, 21), (0x17, 37, 38), (0x0A, 14, 25), (0x0D, 7, 6), (0x10, 23, 10)]), ("ii_start", [(0x21, 217, 61), (0x21, 170, 20), (0x21, 127, 88), (0x21, 100, 60), (0x21, 17, 74), (0x21, 218, 142), (0x21, 72, 135), (0x3F, 25, 2), (0x44, 20, 4), (0x4A, 17, 13), (0x53, 10, 20), (0x62, 9, 9), (0x92, 41, 54), (0x94, 6, 18)])):
    for m, x, y in L:
        for s in range(3):
            load(st); (ii_late if two() else i_late)(); wr(0xC81, 0, 0); goto(m, x, y); wr(0xC87, 0); f = fight(s + 1, 250)
            if not f: no += 1; continue
            z, t = table(); f = {v + 40 * two() for v in f}; good = f <= t; ok += good; ng += not good; print("%02X" % m, pos()[1:], "組 %02X ゲーム %02X" % (z, rd(0xEEE)), sorted(f), good, flush=True)
print("合う", ok, "合わない", ng, "出なかった", no)
