"""下画面の主な画面を，実際に走らせた RAM の値で撮って .cache/f1race/shots/ に置く（先に tools/build.py f1race）．
自動運転（capture_circuits.py の auto）で走る．cheat=True のときは残り時間を書き換えて走り続ける．
  python3 games/f1race/shots.py      （数分）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl
from capture_circuits import auto, start


def drive(g, pts, frames, s, cheat=False):
    n = g.n
    for i in range(frames):
        if cheat and i % 4 == 0: n.poke(0x78, 9)
        n.hold(*auto(n)); n.run(1)
        if i % 6 == 0: s.append(gl.vals(n, pts))
    n.pad = 0
    return s


if __name__ == "__main__":
    g = gl.G(); pts = gl.points(); n = g.n
    n.run(200); g.save("title")
    gl.take("01_title", "tab=0", [gl.vals(n, pts)])
    start(g); s = drive(g, pts, 900, [gl.vals(n, pts)]); n.screenshot(os.path.join(gl.CACHE, "shots", "02_game.png"), 1)
    gl.take("02_meter", "tab=0&dt=100", s)
    s = drive(g, pts, 1800, s); gl.take("03_gameover", "tab=0&dt=100", s)
    start(g, 1); s = drive(g, pts, 4300, [gl.vals(n, pts)], True); n.screenshot(os.path.join(gl.CACHE, "shots", "04_game.png"), 1)
    gl.take("04_lap2", "tab=0&dt=100", s)
    s = drive(g, pts, 5200, s, True); n.screenshot(os.path.join(gl.CACHE, "shots", "05_game.png"), 1)
    gl.take("05_goal", "tab=0&dt=100", s); gl.take("06_record", "tab=1&dt=100", s)
    gl.contact()
