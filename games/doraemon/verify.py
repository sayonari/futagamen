"""書き込み機能の安全確認と，番地の確かめ（NOTES.md の「確かめた方法」の元）．
python3 games/doraemon/verify.py  （.cache/doraemon/ に play0.st，w2.st，w2_3000.st，w3.st，w3b.st が要る．作り方は states.py）"""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dl import *
B = BUTTONS
random.seed(1)


def alive(nes, n=120):
    """ゲームが動き続けているか（コマ数え $16 が進み，ワールドのバンクのまま）"""
    a = int(nes.ram[0x16]); w = int(nes.ram[0x17]) & 3; nes.run(n // 2); b = int(nes.ram[0x16]); nes.run(n // 2)
    return a != b and (int(nes.ram[0x17]) & 3) == w


# 1. 開拓編：撃ちながら武器の段階（$7B）を 1〜3 にでたらめに書き換える
bad = 0
for trial in range(40):
    nes = nes_at("play0"); nes.poke(0x7B, 3); nes.poke(0x84, random.randrange(4)); hp = int(nes.ram[0x2B]); lv = int(nes.ram[0x2A])
    for i in range(240):
        if i % random.choice((3, 5, 7, 11)) == 0: nes.poke(0x7B, random.randrange(1, 4))
        nes.pad = (1 << B["b"] if i % 4 < 2 else 0) | (1 << B[random.choice(("up", "down", "left", "right"))] if i % 30 < 20 else 0)
        nes.run(1)
    nes.pad = 0; r = nes.ram
    ok = alive(nes) and r[0x2A] == lv and r[0x2B] <= hp and 1 <= r[0x7B] <= 3 and all(v in (0, 1, 2, 3, 0x80) or v >= 0x80 for v in r[0x41E:0x426])
    bad += not ok
print("1. 開拓編 武器の書き換え 40 通り：おかしくなった回数", bad)

# 2. 魔境編：撃ちながらスモールライト（$7E）を 0⇔3 にでたらめに切り替える
bad = 0
for trial in range(30):
    nes = nes_at("w2_3000"); lv = int(nes.ram[0x2A]); v = 3
    for i in range(300):
        if i % random.choice((3, 5, 7, 13)) == 0: v = 3 - v; nes.poke(0x7E, v)
        nes.poke(0x2B, 16); nes.pad = (1 << B["a"] if i % 4 < 2 else 0) | (1 << B[random.choice(("up", "down", "left", "right"))] if i % 30 < 20 else 0)
        nes.run(1)
    nes.pad = 0; r = nes.ram
    ok = alive(nes) and r[0x2A] == lv and r[0x7E] in (0, 3)
    bad += not ok
print("2. 魔境編 スモールライトの出し入れ 30 通り：おかしくなった回数", bad)

# 3. マイクの代わり（$24）
for gian, used in ((0, 0), (3, 0), (3, 1)):
    nes = nes_at("w2_3000"); nes.poke(0x7C, gian); nes.poke(0xBA, used); nes.run(20)
    before = sum(1 for v in nes.ram[0x558:0x55F] if 0 < v < 0x70)
    nes.poke(0x24, 140)
    boom = 0
    for i in range(160):
        nes.poke(0x2B, 16); nes.run(1); boom = max(boom, sum(1 for v in nes.ram[0x558:0x55F] if v >= 0x78))
    print("3. 魔境編 マイク：ジャイアン", gian, "使用済み", used, "→ 画面の敵", before, "体のうち爆発", boom, "／使用済みフラグ $BA =", nes.ram[0xBA], "／$24 の残り", nes.ram[0x24], "／動いている", alive(nes))
nes = nes_at("play0"); nes.poke(0x24, 120); nes.run(150); print("3. 開拓編 マイク：$24 の残り", nes.ram[0x24], "動いている", alive(nes))
nes = nes_at("w3"); nes.poke(0xDF, 0x16); nes.poke(0x24, 90)
for i in range(100): nes.poke(0x2B, 24); nes.run(1)
print("3. 海底編 マイク（部屋番号を $16 に書き換えて代用）：ドラミのフラグ $D0 =", nes.ram[0xD0], "／道具 4 つの部屋", ["%02X" % nes.ram[0x6B0 + i] for i in range(13) if 0x18 <= nes.ram[0x6BD + i] <= 0x1B])
nes = nes_at("w3"); nes.poke(0x24, 90)
for i in range(100): nes.poke(0x2B, 24); nes.run(1)
print("3. 海底編 マイク（部屋 0）：$D0 =", nes.ram[0xD0], "動いている", alive(nes))

# 4. 海底編：部屋の切り替わりと座標（自動地図の向きの判定）
nes = nes_at("w3"); last = None; log = []
def go(k, n):
    global last
    for i in range(n):
        nes.poke(0x2B, 24); r = nes.ram; cur = (int(r[0xDF]), int(r[0x8C]), int(r[0x8D]))
        if last and cur[0] != last[0]: log.append("%s %02X(%d,%d)→%02X(%d,%d)" % ((k,) + last + cur))
        last = cur; nes.pad = 1 << B[k]; nes.run(1)
go("right", 500); go("up", 250); go("left", 400); go("up", 200); go("right", 1700); go("down", 500); go("right", 300); go("down", 400); go("left", 200); go("down", 300)
print("4. 海底編 部屋の移動：", log)
