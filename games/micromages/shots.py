"""下画面の撮影（でたらめな操作で実際に登ってやられるまでの RAM の値を使う）． python3 games/micromages/shots.py
状態 play0 は「タイトルでスタートを 4 回押して TOWER 1-1 が始まった所」（.cache/micromages/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
def play(seed, lives_end, pokes=()):
    random.seed(seed); n = nes_at("play0"); vs = []
    for a, v in pokes: n.poke(a, v)
    for i in range(4000):
        d = random.choice(["left", "right"]); b = random.choice([["b"], ["a"], ["a", "b"], ["a"]])
        n.hold(d, *b); n.run(random.randint(3, 14)); n.pad = 0; n.run(1); vs.append({"v": vals(n)})
        if n.ram[0x72] <= lives_end: break
    for k in range(60): n.run(6); vs.append({"v": vals(n)})
    return n, vs
n, vs = play(7, 2)
cut = len(vs) - 62
take("01_climbing", "tab=0", vs[:cut])
take("02_after_death", "tab=0", vs)
n.screenshot(os.path.join(OUT, "game_after_death.png"), 1)
n2, vs2 = play(11, 1, [(0x5FA, 0x03), (0x5F5, 0x17), (0x440, 2)])        # 得点 031700，妖精ありに書き換えてから 2 回やられる
take("03_two_deaths", "tab=0", vs + vs2)
take("04_record", "tab=1", vs + vs2)
n2.screenshot(os.path.join(OUT, "game_score_poke.png"), 1)
v = dict(vs[5]["v"]); v.update(lv=7, diff=128, chest=0x12, lives=5)
take("05_other_level_mock", "tab=0", v)
take("06_title", "tab=0", {})
sheet_all(3)
print("最後の値", vs2[-1]["v"])
