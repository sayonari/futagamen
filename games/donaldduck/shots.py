"""下画面の撮影（みのむし を自動の連打で 2 回走った RAM の値を使う）． python3 games/donaldduck/shots.py
状態 mino_wait・title・gsel は probe1.py が作る"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from run import t16
vs = [{"v": vals(nes_at("title"))}, {"v": vals(nes_at("gsel"))}]
take("01_menu", "tab=0", list(vs))
n = nes_at("mino_wait"); n.run(120)
def race(step, shot=None):
    last = None; same = 0
    for k in range(1600):
        n.hold("a") if k % step == 0 else n.hold(); n.run(3); vs.append({"v": vals(n)})
        if shot and k == 300: take(shot, "tab=0", list(vs)); n.screenshot(os.path.join(OUT, "game_race.png"), 1)
        t = t16(n.ram); same = same + 1 if t == last else 0; last = t
        if same > 40: break
    n.pad = 0
    for i in range(20): n.run(10); vs.append({"v": vals(n)})
    return last
t1 = race(3, "02_racing"); n.screenshot(os.path.join(OUT, "game_result1.png"), 1); print("1 回目：残り", t1, "→ かかった", (500 - t1) / 10)
take("03_result1", "tab=0", list(vs))
n.press("a", 5, 5)                      # TRY AGAIN → YES
for i in range(60): n.run(10); vs.append({"v": vals(n)})
t2 = race(2, "04_racing_with_best"); n.screenshot(os.path.join(OUT, "game_result2.png"), 1); print("2 回目：残り", t2, "→ かかった", (500 - t2) / 10)
take("05_result2", "tab=0", list(vs)); take("06_record", "tab=1", list(vs))
vs.append({"v": vals(nes_at("ev2"))}); take("07_untimed_event", "tab=0", list(vs))
sheet_all(3)
