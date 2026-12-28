"""かくし壁の検算：迷路の (x=9, y=14) で向き 0（y が増える向き）に立ち，前の壁 (9,15) にぶつかり続ける．
「ちず」のフラグ F20E が立っているときだけ，場所番号が 5（かくしべや）に変わることを確かめる．  先に verify.py を実行しておく（.cache/portopia/maze.st を使う）"""
from pt import *
def trial(with_map):
    load("maze"); nes.poke(0x56, 9); nes.poke(0x57, 14); nes.poke(0x58, 0)
    v = int(nes.ram[0x341]); nes.poke(0x341, v | 0x02 if with_map else v & ~0x02)
    log = []
    for i in range(10):
        nes.press("up", 4, 200); log.append((int(nes.ram[0x8C]), int(nes.ram[0x8D])))
        if nes.ram[0x80] != 6: break
        if len(log) >= 2 and log[-1] == log[-2] == (0, 1): nes.press("a", 4, 120)      # 2 回目で「▼ おとが ちがいますね」が出て A 待ちになる
        if menu_active() and nes.ram[0x6E] == 0xFF: choose("ばしょいどう"); nes.run(120)      # A でコマンドに戻ってしまったら歩く状態に戻す
    print("   $8C,$8D の動き:", log)
    return int(nes.ram[0x80]), i + 1
a = trial(False); b = trial(True); nes.run(200); nes.screenshot(os.path.join(C, "shots", "game_secret_room.png"))
print("ちず なし：10 回ぶつかっても場所番号", a[0]); print("ちず あり：%d 回目で場所番号 %d" % (b[1], b[0]))
print("OK" if a[0] == 6 and b[0] == 5 else "NG")
