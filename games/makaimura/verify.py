"""魔界村：書き込み（武器の持ち替え）の安全確認と，番地の実測．  python3 games/makaimura/verify.py
1) 持ち替えの3バイト（$553 → $C5 → $53A）を，1コマに1バイトずつ，時機を変えて入れる（投げている最中，ジャンプ中，被弾中，やられている最中，再開の暗転中）
   → そのあともゲームが進み（時間が減る・歩ける），再開後も選んだ武器のままかを見る
2) デモ画面のあいだの値（$94，$CD，$53A）
   python3 games/makaimura/verify.py demo   … 起動して放置し，デモ画面のあいだの値を見る"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ml import *

W = {"dagger": (0x42, 0), "torch": (0x44, 2), "axe": (0x36, 1), "cross": (0x4F, 0)}


def alive(nes):
    """操作できて時間が進むか：右へ 90 コマ歩かせて X が変わり，タイマーの表示が動く"""
    r0 = nes.ram; nes.hold("right"); nes.run(150); nes.pad = 0; r1 = nes.ram
    return (r0[0x5AF] != r1[0x5AF] or r0[0x583] != r1[0x583]) and tuple(r0[0x6F6:0x6FD]) != tuple(r1[0x6F6:0x6FD])


def main():
    nes = nes_at("t1"); st = nes.save_state(); bad = []; n = 0
    # --- 1a) 通常プレイ中：投げた直後・ジャンプ中・被弾中をふくむ 0〜140 コマ目
    for name, (wid, pal) in W.items():
        for t in range(0, 141, 7):
            nes.load_state(st); nes.run(1)
            script = {5: "b", 20: "a", 40: "b"}                    # 5コマ目に投げる，20コマ目にジャンプ，その後は右へ歩いてゾンビに当たる
            ws = [(0x553, pal), (0xC5, wid), (0x53A, wid)]; k = 0
            for f in range(170):
                nes.pad = 0
                if f in script: nes.hold(script[f])
                elif f > 45: nes.hold("right")
                if f >= t and k < 3: nes.poke(*ws[k]); k += 1
                nes.run(1)
            nes.pad = 0; r = nes.ram; n += 1
            ok = r[0x53A] == wid and r[0xC5] == wid and alive(nes)
            if not ok: bad.append((name, t, "%02X" % r[0x53A]))
    print("1a) プレイ中の持ち替え %d 通り：失敗 %s" % (n, bad or "なし"))
    # --- 1b) やられている最中〜再開まで（時間切れで倒れる）．書いたあと再開して，武器と動作を見る
    bad = []; n = 0; kept = 0
    for t in list(range(0, 130, 5)) + list(range(130, 700, 30)):
        nes.load_state(st); nes.poke(0x6F6, 0); nes.poke(0x6FA, 0); nes.poke(0x6FC, 1)
        ws = [(0x553, 2), (0xC5, 0x44), (0x53A, 0x44)]; k = 0
        for f in range(1000):
            if f >= t and k < 3: nes.poke(*ws[k]); k += 1
            nes.run(1)
        r = nes.ram; n += 1
        ok = r[0xCD] == 3 and r[0x53A] in (0x44, 0x40) and r[0x719] == 2 and alive(nes)
        kept += r[0x53A] == 0x44
        if not ok: bad.append((t, "mode %02X w %02X lives %d" % (r[0xCD], r[0x53A], r[0x719])))
    print("1b) やられている最中の書き込み %d 通り：失敗 %s．再開後に たいまつ だったのは %d 通り" % (n, bad or "なし", kept))
    # --- 1c) 持ち替えてからやられる → 再開後も同じ武器か
    nes.load_state(st)
    for a, v in [(0x553, 1), (0xC5, 0x36), (0x53A, 0x36)]: nes.poke(a, v); nes.run(1)
    nes.poke(0x6F6, 0); nes.poke(0x6FA, 0); nes.poke(0x6FC, 1); log = []
    for f in range(900):
        nes.run(1); r = nes.ram; e = (int(r[0xCD]), int(r[0x53A]), int(r[0x719]))
        if not log or log[-1][1] != e: log.append((f, e))
    print("1c) オノに替えてから時間切れ：($CD,$53A,$719) の移り変わり", [(f, "%02X %02X %d" % e) for f, e in log])


def demo():
    nes = nes_at(); log = []
    for f in range(3000):
        nes.run(1); r = nes.ram; e = (int(r[0x94]), int(r[0xCD]), int(r[0x53A]))
        if not log or log[-1][1] != e: log.append((f, e))
    print("2) 起動して放置：($94,$CD,$53A) の移り変わり", [(f, "%02X %02X %02X" % e) for f, e in log][:14])


if __name__ == "__main__":
    if sys.argv[1:] == ["demo"]: demo()
    else: main()
