"""下画面の撮影（自動操作で実際に遊んだ RAM の値を使う）． python3 games/atom/shots.py
状態 play は「タイトルでスタートを押して 1 面が始まった所」（tools/explore.py で作った .cache/atom/play.st）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); n.run(100); t = vals(n); print("タイトルでの値", t)
n = nes_at("play"); n.run(10); vs = [{"v": vals(n)}]
def bot(k):
    for t in range(k):
        b = ["right"] + (["a"] if t % 9 < 5 else []) + (["b"] if t % 4 == 0 else [])
        n.hold(*b); n.run(6); vs.append({"v": vals(n)})
    n.pad = 0
bot(40); take("01_playing", "tab=0&dt=100", list(vs)); n.screenshot(os.path.join(OUT, "game_play.png"), 1)
bot(70); take("02_after_hit", "tab=0", list(vs)); n.screenshot(os.path.join(OUT, "game_after_hit.png"), 1)   # 敵に当たって組み立て直し
print("敵のあと：アトム %d%d%d%d 博士 %d%d%d%d 面 %d コイン %d" % (*[n.ram[a] for a in (0x99, 0x98, 0x97, 0x96, 0x84, 0x83, 0x82, 0x81, 0x5D)], int(n.ram[0x94]) + int(n.ram[0x95]) * 256))
for a, v in ((0x96, 1), (0x97, 0), (0x98, 0), (0x99, 0)): n.poke(a, v)       # ウランを 1 に書き換え → 時間切れ
for i in range(60): n.run(10); vs.append({"v": vals(n)})
take("03_after_timeout", "tab=0", list(vs)); take("04_record", "tab=1", list(vs))
n.poke(0x94, 37); n.run(5); n.press("start", 5, 40); n.screenshot(os.path.join(OUT, "game_coin37.png"), 1); vs.append({"v": vals(n)})
take("05_coin", "tab=0", list(vs))
take("06_title", "tab=0", t)
sheet_all(3)
