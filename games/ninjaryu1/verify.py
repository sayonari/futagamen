"""忍者龍剣伝：番地の実測と，忍術の持ち替え（$C9 への書き込み）の安全確認．  python3 games/ninjaryu1/verify.py
1) 忍術4種を使ったときの忍力の減り方（1回に使う忍力）
2) 持ち替えを時機を変えて入れる．(a) 弾が残っていても書く（下画面は止めている場面）(b) 弾が消えてから書く
   → そのあと歩けるか，新しい忍術が使えるか，体力や残機がおかしくならないか
3) ボスの体力（$66）：1-2 のボスの部屋で斬って減るか
4) 時間切れでやられたときの値の動き"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *

ARTS = {0x81: "手裏剣", 0x82: "風車手裏剣", 0x80: "火炎の術", 0x85: "回転斬り"}
A_ART, A_BUSY, A_NP, A_HP, A_BOSS, A_LIVES, A_MODE = 0xC9, 0xC8, 0x64, 0x65, 0x66, 0x76, 0x10
STATE = "lv00"


def use(nes, art):
    """忍術を1回使う操作（回転斬りはジャンプ中に B，ほかは 上＋B）"""
    if ARTS[art] == "回転斬り": nes.press("a", 3, 6); nes.press("b", 3, 1)
    else: nes.hold("up"); nes.run(4); nes.hold("up", "b"); nes.run(4); nes.pad = 0


def alive(nes):
    r0 = nes.ram; nes.hold("right"); nes.run(40); nes.pad = 0; r1 = nes.ram
    return r1[A_MODE] == 1 and r1[A_HP] > 0 and r1[A_LIVES] == r0[A_LIVES] and not (r0[0x80:0x90] == r1[0x80:0x90]).all()


def main():
    nes = nes_at(STATE); st = nes.save_state()
    print("1) 1回に使う忍力:", end=" ")
    for a in ARTS:
        nes.load_state(st); nes.poke(A_ART, a); nes.poke(A_NP, 40); nes.run(3); use(nes, a); nes.run(40)
        print("%s %d" % (ARTS[a], 40 - nes.ram[A_NP]), end="，")
    print()
    for guard in (False, True):
        bad = []; n = 0; odd = []
        for a in ARTS:
            for b in ARTS:
                if a == b: continue
                for t in range(0, 61, 4):
                    nes.load_state(st); nes.poke(A_ART, a); nes.poke(A_NP, 40); nes.run(3); use(nes, a); done = False; maxbusy = 0
                    for f in range(130):
                        if f >= t and not done and (not guard or nes.ram[A_BUSY] == 0): nes.poke(A_ART, b); done = True
                        nes.run(1); maxbusy = max(maxbusy, int(nes.ram[A_BUSY]))
                    n += 1
                    np0 = nes.ram[A_NP]; busy_left = int(nes.ram[A_BUSY])
                    if busy_left: odd.append(("%s→%s" % (ARTS[a], ARTS[b]), t, "busy %02X" % busy_left))
                    nes.poke(A_BUSY, 0) if False else None
                    use(nes, b); nes.run(30); used = np0 - nes.ram[A_NP]
                    ok = done and nes.ram[A_ART] == b and alive(nes) and (used > 0 or busy_left)
                    if not ok: bad.append(("%s→%s" % (ARTS[a], ARTS[b]), t, "done %s used %d" % (done, used)))
        print("2%s) %s：%d 通り，失敗 %d %s／130 コマ後も弾が残った %d %s" % ("b" if guard else "a", "弾が消えてから書く" if guard else "弾が残っていても書く", n, len(bad), bad[:6], len(odd), odd[:6]))
    # 3) ボス
    nes.load_state(st); nes.poke(0x6D, 1); nes.poke(0x6E, 1); nes.poke(A_LIVES, 5); nes.poke(0x63, 1); nes.poke(0x62, 2); nes.run(700)
    log = []
    for f in range(900):
        nes.pad = 0; nes.hold("right") if f % 12 >= 3 else nes.hold("right", "b")
        nes.poke(A_HP, 16); nes.run(1); e = int(nes.ram[A_BOSS])
        if not log or log[-1][1] != e: log.append((f, e))
    nes.screenshot(os.path.join(C, "shots", "boss.png"), 1)
    print("3) 1-2 のボスの部屋で斬る：$66 の移り変わり", log[:20])
    # 4) 時間切れ
    nes.load_state(st); nes.poke(A_ART, 0x81); nes.poke(0x63, 1); nes.poke(0x62, 2); log = []
    for f in range(700):
        nes.run(1); r = nes.ram; e = (int(r[A_MODE]) == 1, int(r[A_LIVES]), "%02X" % r[A_ART], int(r[A_NP]))
        if not log or log[-1][1] != e: log.append((f, e))
    print("4) 手裏剣を持って時間切れ：(プレイ中, 残機, 忍術, 忍力)", log)


if __name__ == "__main__":
    main()
