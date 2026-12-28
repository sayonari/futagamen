"""下画面の主な画面を，実際に走らせた RAM の値で撮って .cache/machrider/shots/ に置く（先に tools/build.py machrider）．
  python3 games/machrider/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl


def start(g, mode):
    """タイトルから mode（0 FIGHTING，1 ENDURANCE，2 SOLO）で走り始める"""
    if not g.has("title"): g.n.run(240); g.save("title")
    g.load("title")
    for _ in range(mode): g.seq("select:5 w:20")
    g.seq("start:5 w:200 a:5 w:400")


def drive(g, pts, frames, ups=()):
    n = g.n; s = []
    for i in range(frames):
        b = ["a"]
        if i in ups: b.append("up")
        n.hold(*b); n.run(1)
        if i % 6 == 0: s.append(gl.vals(n, pts))
    n.pad = 0
    return s


if __name__ == "__main__":
    g = gl.G(); pts = gl.points(); n = g.n
    n.run(240); g.save("title")
    gl.take("01_title", "tab=0", [gl.vals(n, pts)])
    start(g, 0); s = [gl.vals(n, pts)] + drive(g, pts, 900, (200, 500)); n.screenshot(os.path.join(gl.CACHE, "shots", "02_game.png"), 1)
    gl.take("02_fighting", "tab=0&dt=100", s)
    s += drive(g, pts, 1500); gl.take("03_fighting_later", "tab=0&dt=100", s); gl.take("04_record", "tab=1&dt=100", s)
    start(g, 1); s = [gl.vals(n, pts)] + drive(g, pts, 1500, (200,)); n.screenshot(os.path.join(gl.CACHE, "shots", "05_game.png"), 1)
    gl.take("05_endurance", "tab=0&dt=100", s); gl.take("06_record2", "tab=1&dt=100", s)
    start(g, 2); s = [gl.vals(n, pts)] + drive(g, pts, 600); gl.take("07_solo", "tab=0&dt=100", s)
    gl.contact()
