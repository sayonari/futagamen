"""番地と仕組みの確認（エミュレータで実際に動かす）． python3 verify.py
 1. シーン2 で歩く：$8F〜$92（自機の位置）が動いた向きに変わるか
 2. 洞窟：入口 0 のすぐ下に自機を置いて上へ歩いて入る → $B4・$AD．洞窟の中でキーワードの場所と出口に自機を置く
    → $B5〜$B7（持っているキーワード）と $0270＋番号（$FF＝済み）の変化
 3. 時間切れ：$85 を 1 にして，残り人数（$87）が減るか
 4. 偽のピラミッド（入口 9）・ピラミッド（入口 10）：入る処理へ直接飛ばして，残り人数とシーンの変化を見る"""
import json
from capture_world import *

PRG = open(os.path.join(ROOT, "roms", "challenger.nes"), "rb").read()[16:16 + 0x8000]
ENT = [(PRG[0x34BE + i] * 32, PRG[0x34C9 + i] * 32) for i in range(11)]


def st(nes, tag):
    r = nes.ram
    print("  %-22s $B4=%02X $4F=%d 位置=(%d,%d) 時間=%d 残り=%d ゲージ=%d 鍵王冠指輪=%d%d%d $AC=%d $AD=%d 洞窟=%s" % (
        tag, r[0xB4], r[0x4F], int(r[0x90]) * 256 + int(r[0x8F]), int(r[0x92]) * 256 + int(r[0x91]), r[0x85], r[0x87], r[0xA9],
        r[0xB5], r[0xB6], r[0xB7], r[0xAC], r[0xAD], " ".join("%02X" % r[0x270 + i] for i in range(10))))


def walk(nes, btn, n):
    nes.hold(btn)
    for _ in range(n): nes.poke(0x85, 99); nes.run(1)
    nes.pad = 0


if __name__ == "__main__":
    nes = scene2_state(); S = nes.save_state(); fr = []
    print("== 1. シーン2 で歩く"); st(nes, "開始")
    for b in ("left", "up", "right", "down"): walk(nes, b, 40); st(nes, b + " を 40 コマ")
    print("== 2. 洞窟（入口 0）")
    x, y = ENT[0]; found = None
    for dy in (40, 48, 56, 64):
        for dx in (0, 8, 16):
            goto(nes, S, x + dx, y + dy, hide=False); walk(nes, "up", 150); nes.run(300)
            if nes.ram[0xB4] >= 0x20: found = (dx, dy); break
        if found: break
    print("  入口の (%d,%d) 下から上へ歩いて入れた" % found if found else "  歩いては入れなかった"); st(nes, "洞窟に入った"); fr.append(nes.frame.copy())
    if found:
        goto(nes, S, x + found[0], y + found[1], hide=False); kind = int(nes.ram[0x270]); walk(nes, "up", 150); nes.run(300)
        # 洞窟の中の物体（$0280 から 16 バイトごと：状態，種類，X 下位・上位，Y 下位・上位）．種類の上位 4 ビットが $D・$E・$F のものがキーワード
        r = nes.ram
        objs = [(int(r[0x281 + k]), int(r[0x282 + k]), int(r[0x284 + k])) for k in range(0, 0x80, 16) if r[0x280 + k]]
        print("  洞窟の中の物体", ["種類%02X (%d,%d)" % o for o in objs])
        for f in range(40):
            for o in objs:
                if o[0] >> 4 >= 0x0D: nes.poke(0x8F, o[1]); nes.poke(0x91, o[2])
            nes.poke(0x85, 99); nes.run(1)
        st(nes, "キーワードに重ねた"); fr.append(nes.frame.copy())
        for f in range(1500):
            if f < 200: nes.poke(0x8F, 0xEC); nes.poke(0x91, 0x70)       # 出口（右上の足場の端）
            nes.run(1)
            if nes.ram[0xB4] == 0x10 and f > 50: break
        nes.run(100); st(nes, "出口に置いた後"); fr.append(nes.frame.copy())
        print("  この洞窟の中身は %d（0 鍵，1 王冠，2 指輪）だった" % kind)
        pickle.dump(nes.save_state(), open(os.path.join(C, "after_cave.pkl"), "wb"))
    print("== 3. 時間切れ")
    nes.load_state(S); st(nes, "前"); nes.poke(0x85, 1)
    for f in range(1200):
        nes.run(1)
        if nes.ram[0x87] != 4: break
    nes.run(200); st(nes, "後（%d コマ）" % f)
    print("== 4. 偽のピラミッド（入口 9，$AC=1）とピラミッド（入口 10，$AC=2）：入る処理（$BC76）へ直接飛ばす")
    for ac, ad in ((1, 9), (2, 10)):
        nes.load_state(S); nes.poke(0xAC, ac); nes.poke(0xAD, ad); nes.poke(0x1FE, 0x75); nes.poke(0x1FF, 0xBC); nes.run(500)
        st(nes, "入口 %d" % ad); fr.append(nes.frame.copy())
    montage(fr, 3, "verify.png")
