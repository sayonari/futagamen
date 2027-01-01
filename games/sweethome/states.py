"""場面の記録（.cache/sweethome/*.st）を，はじめから作り直す．下画面の道あんないの言うとおりに歩かせて進める．
  python3 games/sweethome/states.py [ここから [ここまで]]      例：states.py m4 m7  （なければ全部．1時間ほど）．最後の戦いは states.py boss（o40 から）
食堂の前（p4）までは手を加えない．m1 から先は boost で レベル・体力・わたした板の丈夫さを足す（試験を早く進めるため）．"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from play import *


def opening(r):
    """題名 → 名前は変えない → 出口がふさがれ，5人が歩けるようになるまで"""
    r.n.lib.retro_reset(); r.run(260); r.press("start", 5, 200)
    for _ in range(400):
        if r.m(0x50) == 1 and r.mode() == 2 and not r.m(0xC8) and not r.m(0xB8) and not r.m(0x30D): break
        if r.m(0x50) != 1: r.press("right", 4, 8)          # 名前は「いいえ」
        r.press("a", 5, 20)
    for _ in range(2): r.press("b", 5, 60)
    return r.mode() == 2


def closeup(r, room, x, y): r.at(room, x, y); r.turn("up"); r.menu(4); r.run(60); return r.mode() == 3
def p1(r): r.swap(0); return r.join(3) and r.join(4) or len(r.dbg()["group"]) == 3
def p3(r): r.face_to(0x1F, 11, 7); r.look(); return r.fetch(38, 0, 1) and r.fetch(50, 0, 2, 59) and r.fetch(11, 1, 1)
def p4(r): return r.at(0x31, 10, 26)
def m1(r): r.boost(6); return r.fetch(16, 0, 1) and r.fetch(0x40, 0, 3)
def m2(r): r.boost(6); return r.fetch(12, 1, 2, 63)
def m2b(r): return r.at(1, 20, 23) and r.at(0x21, 10, 25) and r.fetch(12, 1, 1, 66)
def m3p(r): return r.fetch(11, 1, 2, 28)
def m3(r):
    if not r.at(0x21, 14, 23): return False
    for i in (12, 11):                                      # 板を2まい わたす
        r.turn("right"); r.step("right"); r.turn("right")
        if not r.use(i): return False
        for _ in range(3): r.step("right")
        if len(r.dbg()["group"]) < 3: return False
    return r.fetch(47, 2, 1)
def m4(r): r.boost(6); return r.at(1, 10, 20)
def m5(r): return r.at(0x42, 5, 6)
def m6(r):
    r.turn("up"); r.menu(4); r.run(60); r.cu(0); r.press("a", 5, 60); r.cu_pray(); r.cu_wait(); r.cu(1); r.talk(); return bool(r.m(0x6104) & 0x20)
def m6b(r): r.boost(7); return r.fetch(0x23, 1, 1)
def m7(r):
    if not closeup(r, 0x30, 10, 8): return False
    r.cu_use(0x23); r.cu_pray(); r.cu_wait(40); r.talk(); return bool(r.m(0x6107) & 0x20)
def m8(r): return r.fetch(37, 1, 1)
def m9(r): r.at(0x45, 8, 9); r.turn("up"); r.use(37); r.run(20); r.menu(4); r.run(60); r.talk(); return bool(r.m(0x6104) & 1)
def m10(r): return r.fetch(13, 1, 2)
def n1(r): r.boost(8); return r.fetch(39, 2, 2)
def n2(r): return r.at(2, 43, 20)
def n3(r): r.boost(9); return r.at(6, 8, 10)
def n4(r):
    r.boost(9)
    if not closeup(r, 6, 8, 10): return False
    for _ in range(3): r.cu(0); r.press("a", 5, 60)
    r.cu_wait(80); r.cu(1); r.talk(); return bool(r.m(0x6105) & 0x80)
def n5(r): return r.fetch(19, 0, 2)
def n6(r): closeup(r, 6, 8, 10); r.cu_use(19); r.cu_wait(40); r.cu(1); r.talk(); return bool(r.m(0x6127))
def n7(r): r.at(0x38, 5, 7); r.turn("left"); r.use(19); return bool(r.m(0x65B7))


# ---- 湖から先（レベル18．進み具合の印は 書かない．下画面の道あんないと手引きのとおりに進める） ----
def step_to(r, k): return r.go({"k": "step", "id": k})
def look_at(r, room, x, y):
    """そのマスの方を向いて しらべる → 大写しになれば True"""
    if not r.face_to(room, x, y): return False
    r.menu(4); r.run(70); return r.mode() == 3
def o1(r): r.boost(18); return r.fetch(21, 0, 2, 107) and r.fetch(21, 1, 1, 14) and r.fetch(21, 2, 2, 15)      # まるた3本
def o2(r): return r.fetch(42, 1, 2)                          # まさかり
def o3(r): return r.at(0x10, 9, 20)                          # まるたを3回わたして ボートの前
def o4(r):                                                   # ボートは2人まで：かずおだけで スコップの島へ
    r.give(0, 1, 1, 1); r.at(0x10, 10, 21); r.turn("down"); return r.split() and r.fetch(23, 0, 1)
def o5(r): return step_to(r, "lake")
def o6(r):                                                   # しらべる → スコップ → こころ 28 → しらべる2回
    r.turn("up"); r.menu(4); r.run(70); r.cu(0); r.run(40); r.cu_wait(40); r.cu_use(23); r.cu_wait(40); q = r.border(28, lambda: r.m(0x6107) & 0x0C)
    for _ in range(2): r.cu(0); r.run(40); r.cu_wait(40)
    r.talk(); return q[28] and r.fetch(28, 0, 2)
def o7(r): return r.join(3)
def o8(r): return r.at(0x27, 27, 6)
def o9(r):                                                   # ふしぎな老人：先頭の人だけが 連れていかれる
    wait = lambda n: [(r.run(20), r.m(0xC8) and r.press("a", 5, 10)) for _ in range(n)]
    r.team = None; r.hold("right"); r.run(30); r.n.pad = 0; wait(40)
    for p, n in (((0x38, 7, 3), 8), ((6, 11, 10), 14), ((8, 5, 7), 16), ((0x37, 14, 2), 14), ((0x37, 16, 17), 4)):
        if not r.at(*p): print("  老人", p, r.pos()); return False
        wait(n)
    r.step("down"); wait(50); r.at(2, 45, 14); r.turn("right"); r.menu(2); wait(10); return r.m(0x6118) >= 1
def o10(r):                                                  # あおい像を ふんすいまで おす
    r.team = None; step_to(r, "dogu"); r.at(8, 7, 7)
    for _ in range(9): r.hold("left"); r.run(24); r.n.pad = 0; r.run(10)
    r.run(100); return bool(r.m(0x65B8))
def o11(r): return r.gather(3, 4) and r.pos()[0] == 0x38
def o12(r): return r.fetch(33, 1, 2)
def o13(r): r.boost(18); return step_to(r, "open") and r.use(33) and bool(r.js("CO.bit(138)"))      # 4つの石で どぐう
def o14(r):                                                  # 火の中の男に スコップを ゆずる
    step_to(r, "man"); r.turn("right"); r.menu(2); r.run(20)
    for _ in range(60):
        r.press("a", 5, 20)
        if r.m(0x614C) and r.mode() == 2 and not r.m(0xC8): return True
    return False
def o15(r):                                                  # 水に流されて はぐれる → 板 → ひとりで わたって すいしょうだま → もどって さそう
    return r.gather(3, 4) and r.fetch(11, 0, 1, 37) and r.at(0x28, 20, 4) and r.split() and r.fetch(24, 0, 1) and r.gather(3, 4)
def o16(r): return step_to(r, "gem") and step_to(r, "coffin")
def o17(r):                                                  # ひつぎを 左から あける（カギの場所は そのつど ちがう）
    for x in (22, 23, 24, 25, 26):
        r.at(0x33, x, 25); r.turn("up"); r.menu(4); r.run(70)
        if r.mode() == 3: r.cu(0)
        for _ in range(30):
            r.run(15)
            if r.m(0xC8): r.press("a", 5, 8)
        r.talk(); q = [v for v in r.js("CO.items()") if v["id"] == 40]
        if q and not q[0].get("hid"): print("  カギは", x); return q[0].get("who") is not None or r.fetch(40, 0, 1)
    return False
def o18(r):                                                  # 日記の書斎で にっきのカギ → しらべる
    step_to(r, "read"); r.turn("right"); r.use(40); r.run(40); r.look(); return bool(r.m(0x614D))
def o19(r):                                                  # ピッケル（書斎），ボーガン（がれきの部屋）
    slot = lambda i: [v for v in range(3) if r.dbg()["group"][v] == i][0]
    r.boost(18); return r.fetch(20, slot(3), 2, 137) and r.fetch(18, 0, 1, 105)
def o20(r): return step_to(r, "veranda") and r.at(0x0A, 3, 10)      # 像を おし，ボーガンで わたり，奥の館へ
def o21(r): r.boost(18); return r.fetch(26, 0, 2)            # 2コのカギ（氷は ピッケルを つけて）
def o22(r):                                                  # 金のカギは まだ：ルビーとヒスイ（25・48）は 同じ人が持つ
    r.boost(18); 
    if not r.fetch(48, j=1, p=3): return False
    print("  ルビー", r.pos(), flush=True); r.at(0x2F, 8, 9); r.run(200); r.talk(); ok = r.at(0x2F, 6, 5); r.turn("up")      # 先に 扉の前の老人の話を 聞く（聞くまで 命令の窓が開かない）
    for _ in range(40):
        r.run(20)
        if r.m(0xC8): r.press("a", 5, 10)
        elif r.mode() == 2 and r.m(0x6118) >= 2: break
    print("  書斎", ok, r.pos(), r.m(0x6118), flush=True)
    if not r.fetch(20, j=1, p=4): return False      # 帰りの氷のための ピッケル
    return r.fetch(25, j=2, p=3)
def o23(r):                                                  # 番人：ゆびわを持つ人が先頭で しらべる → ゆびわ2つ → こころ 43
    r.boost(18); step_to(r, "servant"); r.swap(3); r.team = r.dbg()["group"]
    if not r.at(0x2A, 23, 16): return False
    r.turn("up"); r.menu(4); r.run(80); r.cu(0); r.run(60); r.cu_wait(40); r.cu_use(48); r.cu_use(25)
    return r.border(43, lambda: r.js("CO.shut(0x18)"), after=lambda: r.run(120))[43]
def waiting(r, n):
    """話を A で送りながら n×20 コマ 待つ"""
    for _ in range(n):
        r.run(20)
        if r.m(0xC8): r.press("a", 5, 10)
def o24(r):                                                  # 老人が 影を ひきうけてくれる → ふじんの部屋 → 食堂へ とばされる
    for p, n in (((17, 6), 14), ((7, 8), 70)):
        if not r.at(0x2A, *p): return False
        waiting(r, n)
    if not r.at(0x29, 7, 5): return False
    r.hold("down"); r.run(50); r.n.pad = 0; waiting(r, 50); r.talk(); return r.pos()[0] == 0x31
def o25(r): r.boost(18); return r.fetch(49, j=1, p=3, k=102)      # あおいローソク：ねこねずみの部屋
def o26(r): r.boost(18); return r.fetch(49, j=2, p=3, k=156)      # 氷の間 東の島
def o27(r):                                                  # 3体の像に まず2本（ローソクは 1本ずつでも 置ける）
    r.boost(18)
    if not r.at(0x0B, 37, 3): return False
    r.turn("up"); r.menu(4); r.run(80); r.cu(0); r.run(60); r.cu_wait(40); r.cu_use(49); r.cu_use(49); n = r.m(0x6109) & 3; r.cu(1); r.talk(); return n == 2
def o28(r): return r.fetch(27, j=1, p=3) and r.fetch(46, j=2, p=3)      # きんのカギ，かたみのふく
def o29(r): r.boost(18); return r.fetch(36, j=1, p=4, k=39)  # スライド：迷宮の だんろ側
def o30(r): r.boost(18); return r.fetch(36, j=2, p=3, k=30)  # 地下の川べり
def projector(r): r.at(0x22, 15, 23); r.turn("up"); r.menu(4); r.run(80); return r.mode() == 3
def o31(r):                                                  # 映写機に まず2枚
    r.boost(18)
    if not projector(r): return False
    r.cu_use(36); r.cu_use(36); n = r.m(0x6101) & 3; r.cu(1); r.talk(); return n == 2
def o32(r): r.boost(18); return r.fetch(36, j=2, p=3, k=55)  # 赤い毛布の部屋（金のカギ）
def o33(r):                                                  # 3枚目 → こころ 72 → かくし通路
    r.boost(18)
    if not projector(r): return False
    r.cu_use(36); q = r.border(72, lambda: r.m(0x6108) & 0x80, after=lambda: r.run(200)); waiting(r, 20); r.talk(); return q[72]
def all3(r): return r.gather(*[i for i in (0, 3, 4) if i != r.m(0x6179)])
def o34(r): r.boost(18); return all3(r) and r.fetch(34, j=1, p=4)                                    # てつのカギ
def o35(r): r.boost(18); return r.fetch(45, j=1, p=3, k=45) and r.fetch(49, j=2, p=3, k=43)          # しゃしん，あおいローソク
def o36(r):                                                  # 迷宮の流れの手前で わかれる（流れに入ると 組は はぐれる）．かずおが ピッケルを持つ
    r.boost(18)
    if not (r.at(0x15, 38, 30) and r.fetch(20, j=1, p=4, k=39) and r.at(0x15, 37, 18)): return False
    r.swap(0); g = [0] + [r.m(b) for b in (0x616F, 0x6174)]; r.give(0, 2, g.index(4), 1); return r.split() and bool(r.slot([20]))
def o36b(r): r.boost(18); return r.at(0x0C, 6, 5)            # 流れ → 迷宮の奥 → 流れ → 氷 → ひつぎの間
def o36c(r): return r.fetch(43, j=2, p=0) and r.at(0x15, 37, 17) and r.gather(3, 4)
def o37(r):                                                  # 3本目 → ライターで火 → こころ 82
    r.boost(18)
    if not r.at(0x0B, 37, 3): return False
    r.turn("up"); r.menu(4); r.run(80); r.cu_use(49); r.cu_use(5)
    q = r.border(82, lambda: r.js("CO.flag(81)"), after=lambda: r.run(200)); waiting(r, 20); r.talk(); return q[82]
def o38(r): r.boost(18); return r.fetch(51, j=2, p=3)        # にっき（ふじんの部屋を見たあとで 取れる）
def o39(r): r.boost(18); return r.fetch(31, j=1, p=4)        # かっしゃ（足が速くなる）
def abyss(r, goal, end):
    """闇の底を 止まらずに走る．影に さわると ふじんの部屋へ もどされる（stage がやりなおす）"""
    r.team = None
    for _ in range(80):
        if r.dash(goal): break
        if r.mode() == 2 and r.pos()[0] != 0x19: return False
        if r.mode() == 0x0A: r.fight(); r.run(20); r.talk(); r.boost(18); len(r.dbg()["group"]) == 3 or r.pos()[0] != 0x19 or r.gather(3, 4); r.team = None
        elif r.mode() != 2: r.press("a", 5, 15)
    return tuple(r.pos()) == end and len(r.dbg()["group"]) == 3
def at19(x, y): return {"k": "at", "p": [0x19, x, y], "label": "そこ"}, (0x19, x, y)
def o40a(r):                                                 # かっしゃを つけて 入り，1体目の霊の先まで
    r.boost(18); r.use(31)
    if not r.at(0x0B, 37, 2): return False
    r.hold("up"); r.run(60); r.n.pad = 0; r.run(150); return abyss(r, *at19(44, 40))
def o40b(r): r.boost(18); return abyss(r, *at19(27, 30))     # 2体目の先
def o40(r): r.boost(18); return abyss(r, {"k": "step", "id": "last"}, (0x19, 26, 21))      # 3体目の先．最後の戦いの前
def boss(r):                                                 # 最後の戦い：下画面の「封」の手順のとおり．1番ごとに 体力を足す
    def heal():
        for i in range(5):
            if r.m(0x6199 + i) < 128: r.n.wpoke(0x6194 + i, r.m(0x619E + i)); r.n.wpoke(0x6199 + i, r.m(0x61A3 + i))
    who = lambda iid: next(k for k in range(3) if iid in r.js("CO.who(%d).slot" % r.m(0x622C + k)))      # 何番めの人が持っているか
    A = (0,); r.hold("up")
    for _ in range(200):
        r.run(10)
        if r.mode() == 0x0A: break
    r.n.pad = 0
    for k in range(90):
        for _ in range(400):
            if r.asking() or r.mode() != 0x0A or r.m(0x52) == 6: break
            r.press("a", 3, 7)
        if r.m(0x52) == 6 or r.mode() != 0x0A: break
        heal(); g = r.m(0x3E6); c = [A, A, A]; it = {2: 33, 3: 45, 6: 51, 9: 43}.get(g)
        if it: c[who(it)] = (1, it)
        if g in (4, 7, 10): c[0] = (3,)
        t = r.turn_of(*c, lim=400); print("  段", g, c, "→", r.m(0x3E6), (r.m(0x6250) << 8 | r.m(0x6252)) + 1, flush=True)
    r.run(200); return r.m(0x50) == 3      # 3＝結末


ORDER = [p1, p3, p4, m1, m2, m2b, m3p, m3, m4, m5, m6, m6b, m7, m8, m9, m10, n1, n2, n3, n4, n5, n6, n7,
         o1, o2, o3, o4, o5, o6, o7, o8, o9, o10, o11, o12, o13, o14, o15, o16, o17, o18, o19, o20, o21, o22, o23, o24, o25, o26, o27, o28, o29, o30, o31, o32, o33, o34, o35, o36, o36b, o36c, o37, o38, o39, o40a, o40b, o40]
if __name__ == "__main__":
    r = R2("sweethome", "lang=ja")
    if sys.argv[1:] == ["boss"]: r.load("o40"); r.run(20); r.boost(18); print("最後の戦いに 勝って 結末へ", boss(r)); r.save("win"); r.close(); sys.exit()
    N = ["start"] + [f.__name__ for f in ORDER]; k = N.index(sys.argv[1]) if len(sys.argv) > 1 else 0
    if k == 0: print("start", opening(r), flush=True); r.save("start"); r.info("start"); k = 1
    for i in range(k, N.index(sys.argv[2]) + 1 if len(sys.argv) > 2 else len(N)):
        if not r.stage(N[i], ORDER[i - 1], start=N[i - 1], tries=40 if N[i][:3] == "o40" else 5): print("× ここで止まった", N[i]); break
    print("おしまい", r.errs); r.close()
