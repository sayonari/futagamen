"""自動試験（ext）：いろいろな場所の戦闘（1〜4 ひき，1〜3 グループ）を始めから地図に戻るまで動かし，下画面の読み取りを 6 コマごとにゲームの値と突き合わせる．
最初に実行すると，地図のいろいろな場所へ出て敵に会うまで歩き，状態を .cache/dq4/bz1〜9.st に作る（capture_world.py の warp.st が要る）．
  python3 games/dq4/test_battle.py"""
import random
from live import *
nes = Nes(game="dq4"); ng = n = 0


def word(a): return int(nes.peek(a)[0]) | int(nes.peek(a + 1)[0]) << 8


def make():
    S = pickle.load(open(os.path.join(C, "warp.st"), "rb")); rnd = random.Random(5); k = 0
    while k < 9:
        nes.load_state(S); nes.poke(0x42, rnd.randrange(20, 236)); nes.poke(0x43, rnd.randrange(20, 236)); nes.run(200)
        for a, v in ((0x60B6, 0xE7), (0x60B7, 3), (0x60C1, 0xE7), (0x60C2, 3)): nes.wpoke(a, v)
        moved = 0
        for t in range(150):
            p = (nes.ram[0x42], nes.ram[0x43]); nes.hold(rnd.choice(["left", "right", "up", "down"])); nes.run(16); nes.pad = 0; moved += (nes.ram[0x42], nes.ram[0x43]) != p
            if t == 25 and moved < 3: break
            if nes.peek(0x7200)[0] == 0xFF and t > 3: nes.run(260); k += 1; save(nes, "bz%d" % k); break


if not os.path.exists(os.path.join(C, "bz9.st")): make()
for k in range(1, 10):
    load(nes, "bz%d" % k); H = Harness(); d = H.feed(values(nes)); first = d["battle"]; gold0 = word(0x6157); ex0 = word(0x60C5); foes = {}
    for i in range(8):
        q = 0x7274 + 14 * i
        if word(q + 10): foes[i] = int(nes.peek(0x7206 + (int(nes.peek(q + 13)[0]) & 3))[0])
    ended = None; more = False
    for t in range(9000):
        for i in range(8):                                        # 早く終わるよう，敵の HP を減らしておく（呼ばれて増えた敵も）
            q = 0x7274 + 14 * i
            if ended is None and nes.peek(0x7205)[0] == 0 and nes.peek(q + 6)[0] & 0x80 and word(q + 10) > 5: nes.wpoke(q + 10, 5); nes.wpoke(q + 11, 0)
        nes.wpoke(0x60B6, 200); nes.wpoke(0x60B7, 0); nes.hold("a") if t % 30 < 4 and ended is None else nes.hold(); nes.run(1)
        if t % 6: continue
        d = H.feed(values(nes)); inb = tuple(nes.peek(0x7205, 1)) == (0,)
        if d["battle"]:
            if not inb: ng += 1; print("  NG 終わっているのに戦闘中", k, t); break
            for i in range(8):                                    # 途中で呼ばれて増えた敵
                q = 0x7274 + 14 * i
                if i not in foes and nes.peek(q + 6)[0] & 0x80 and word(q + 10): foes[i] = int(nes.peek(0x7206 + (int(nes.peek(q + 13)[0]) & 3))[0]); more = True
            hp = {i: word(0x7274 + 14 * i + 10) for i in foes}
            if {int(i): v for i, v in d["battle"]["hp"].items() if int(i) in foes or v} != hp: ng += 1; print("  NG HP", k, t, d["battle"]["hp"], hp); break
            last = d["battle"]
        elif inb: ng += 1; print("  NG 戦闘中なのに終わり", k, t); break
        elif ended is None: ended = t
        if ended is not None and t > ended + 120: break
    s = d["save"]; kills = {}; [kills.__setitem__(v, kills.get(v, 0) + 1) for v in foes.values()]
    ok = ended is not None and {int(i): v for i, v in s["kills"].items()} == kills and word(0x6157) - gold0 == last["gold"]
    if ended is None and more: print("  -- 戦闘 %d：敵が仲間を呼び続けて %d コマでは終わらなかった．その間の HP・敵の数の食い違いは無し（図鑑の倒した数 %s）" % (k, t + 1, s["kills"])); H.close(); continue
    n += 1; ng += not ok; print("  %s 戦闘 %d：敵 %s 倒した %s 経験値 %d ゴールド +%d（下画面 %d）" % ("OK" if ok else "NG", k, foes, s["kills"], last["ex"], word(0x6157) - gold0, last["gold"]) + ("（途中で敵が増えた）" if more else "")); H.close()
print("%d 回の戦闘，NG %d" % (n, ng)); sys.exit(ng > 0)
