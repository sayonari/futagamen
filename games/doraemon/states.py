"""解析・撮影に使う場面（.cache/doraemon/*.st）を作り直す．python3 games/doraemon/states.py（10 分ほど）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dl import *
B = BUTTONS
nes = nes_at(); nes.run(360); save(nes, "title")
# 開拓編：ふつうにスタートして，タイムマシンの場面が終わるまで待つ
seq(nes, "start:5 w:200 start:5 w:900"); save(nes, "play0")
# 魔境編・海底編：ワールド選択の裏技で始める
nes = start_world(1); nes.run(480); save(nes, "w2")
def fly(n, tag):
    for i in range(n):
        nes.poke(0x2B, 16); nes.pad = (1 << B["a"]) if (i // 4) % 2 else 0
        if (i // 40) % 4 == 1: nes.pad |= 1 << B["up"]
        if (i // 40) % 4 == 3: nes.pad |= 1 << B["down"]
        nes.run(1)
    nes.pad = 0; save(nes, tag)
fly(3000, "w2_3000"); fly(6000, "w2_9000")       # 9000 コマでエリア1のボス（オロロン岩）の前
for i in range(1200):                            # ボスの当たる高さ（$5D が 137〜143）へ動いて撃つ
    nes.poke(0x2B, 16); y = int(nes.ram[0x5D]); nes.pad = (1 << B["a"]) if (i // 4) % 2 else 0
    if y > 141: nes.pad |= 1 << B["up"]
    elif y < 139: nes.pad |= 1 << B["down"]
    nes.run(1)
    if nes.ram[0x558] == 0x11 and nes.ram[0x582] == 12: save(nes, "w2bosshit"); break
nes = start_world(2); nes.run(480); save(nes, "w3")
for k, n in (("right", 500), ("down", 300), ("right", 600), ("up", 200), ("right", 600), ("down", 400), ("left", 300)):
    for i in range(n): nes.poke(0x2B, 24); nes.pad = 1 << B[k]; nes.run(1)
nes.pad = 0; save(nes, "w3b")
