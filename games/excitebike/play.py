"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py excitebike を先に）．  python3 games/excitebike/play.py [en] [a b c]
自動操作：下画面と同じ障害の表は使わず，ターボと，かたむきの直しだけの かんたんな走り"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("excitebike", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abc"] or list("abc")
def m(a): return int(n.ram[a])
def start(mode, track):
    n.lib.retro_reset(); r.run(240)
    for _ in range(mode): r.press("select", 6, 20)
    r.press("start", 6, 120)
    for _ in range(track): r.press("right", 6, 20)
    r.press("start", 6, 60)
def race(frames, until=None, turbo=26):
    for _ in range(frames // 6):
        t = m(0x3B6); r.hold("b" if t < turbo else "a", *(["left"] if m(0xF2) == 0 and n.frames % 40 < 6 else [])) if m(0xF2) not in (1, 2) else r.hold("a" if n.frames // 6 % 2 else "b"); r.run(6)
        if until and until(): return True
    return False


if __name__ == "__main__":
    r.run(260); r.shot("01_title")
    if "a" in part:
        start(0, 0); r.shot("02_ready"); r.save("ready"); r.run(240); race(420); r.shot("03_race"); r.save("race"); print(r.dbg()["third"], r.dbg()["next"]); race(9000, lambda: m(0xF2) == 1); r.shot("04_crash"); race(1500, lambda: r.dbg()["next"] and r.dbg()["next"][0][2] == 6); r.shot("05_arrow"); race(1200, turbo=99, until=lambda: m(0x3E0)); r.shot("06_heat")
        r.tap_id("tab:1"); r.run(6); r.shot("07_map"); r.tap_id("tab:0"); race(12000, lambda: m(0x57) == 1); r.run(30); r.shot("08_lap2"); race(12000, lambda: m(0x41) != 2 or m(0x57) == 0); r.run(30); r.shot("09_goal"); d = r.dbg(); print("タイム", d["race"]["total"], "ラップ", d["race"]["laps"], "3位", d["third"], "記録の点", len(d["save"]["gh"].get("A1", []))); r.run(400); r.shot("10_after")
        start(0, 0); r.run(240); race(1500, turbo=31); r.shot("11_ghost"); r.save("ghost"); print("差", r.dbg()["race"]["di"], "ゴースト", r.dbg()["ghost"])
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("2%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        for t in range(1, 5): start(t & 1, t); r.run(240); race(2400); r.shot("3%d_track" % (t + 1)); r.tap_id("tab:1"); r.run(6); r.shot("4%d_map" % (t + 1)); r.tap_id("tab:0")
        print(r.sheet("sheet_b", scale=.6))
    if "c" in part:
        n.lib.retro_reset(); r.run(1500); r.shot("50_demo"); n.lib.retro_reset(); r.run(240); r.press("select"); r.press("select"); r.press("start"); r.run(200); r.shot("51_design"); print("自作", m(0x41), m(0x42), m(0x3F2)); print(r.sheet("sheet_c", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
