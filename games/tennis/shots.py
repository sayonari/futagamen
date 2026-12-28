"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．python3 games/tennis/shots.py → .cache/tennis/shots/_all.png，_game.png
流れ：レベル 1 で開始 → サーブを打ち続ける（ほとんどフォールトで COM の点になる）→ COM が 1 ゲーム →
（COM が 1 セット・第 2 セット 5-1・40 に書き換えて）→ 試合終了まで．"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = G(); n = g.n
if not g.has("t1"): g.seq("w:150 start:5 w:100 start:5 w:200"); g.save("t1")
F = Feed(g); g.load("t1"); F.run(30); F.shot("01_start", "tab=0")
for i in range(9): F.act("a:5 w:200")
F.shot("02_points", "tab=0")
for i in range(26): F.act("a:5 w:200")
F.tabs("03_game")
for a, v in ((0x54, 0x86), (0x51, 2), (0x50, 1), (0x55, 5), (0x52, 1), (0x59, 3), (0x58, 0)): n.poke(a, v)
F.run(12); F.shot("04_set2", "tab=0")
for i in range(40):
    F.act("a:5 w:200")
    if n.ram[0x55] & 0x80 or n.ram[0x40] != 1: break
F.run(200); print("end", [hex(x) for x in n.ram[0x50:0x5C]], "play", n.ram[0x40])
F.tabs("05_end")
contact2(4)
