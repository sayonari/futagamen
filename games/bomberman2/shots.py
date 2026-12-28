"""下画面の主な画面を tools/shot.py で撮って .cache/bomberman2/shots/ に置く（先に tools/build.py bomberman2）．
値は実際のゲームの RAM から読む（面番号 $3D/$3E を書いて各面を始めた場面）．  python3 games/bomberman2/shots.py"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
import dsrig
n = nes(); load("play"); st = n.save_state()


def start(area, stage, extra=()):
    n.load_state(st); n.poke(0x3D, area); n.poke(0x3E, stage)
    for k in range(200):
        n.run(10)
        if n.ram[0x31] == 1 and n.ram[0x8E] == 1: break
    for a, v in extra: n.poke(a, v)
    n.run(30); v = dsrig.values(n)
    return [{"v": dict(v, play=0)}, {"v": v}]      # 面の開始（play 0→1）を通して，出口の控えを取らせる


n.load_state(st); n.run(1); title = dsrig.values(n)
s11 = start(0, 0); s52 = start(4, 1, [(0x85, 2), (0x82, 3), (0x9F, 1), (0xA1, 1)]); s21 = start(1, 0)
n.screenshot(os.path.join(C, "shots", "game_2-1.png"), 1)
REC = {"bomberman2_ds": {"hide": False, "bricks": 213, "deaths": 7, "pw": [{"p": "AAAAAAAA", "k": "1-1", "s": 0}, {"p": "BBBBBBBB", "k": "2-3", "s": 48200}],
       "rec": {"1-1": {"clear": 3, "best": 152, "deaths": 1, "bricks": 40, "pts": 2400}, "1-2": {"clear": 1, "best": 97, "deaths": 2, "bricks": 22, "pts": 1800},
               "1-3": {"clear": 0, "best": -1, "deaths": 4, "bricks": 12, "pts": 0}}}}
q = "&store=" + __import__("urllib.parse").parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_status_1-1", "tab=0", s11)
T("03_map_1-1", "tab=1", s11)
T("04_map_hidden", "tab=1&hide=1", s11)
T("05_map_reveal", "tab=1&hide=1", s11 + [{"tap": [240, 186]}])
T("06_map_wide_5-2", "tab=1", s52)
T("07_status_5-2", "tab=0", s52)
T("08_map_2-1", "tab=1", s21)
T("09_map_midjoin", "tab=1", s11[1]["v"])
T("10_record", "tab=2" + q, s11, fresh=False)
T("11_pass", "tab=3" + q, s11, fresh=False)
T("12_pass_empty", "tab=3", s11)
dsrig.sheet(["01_title", "02_status_1-1", "03_map_1-1", "04_map_hidden", "05_map_reveal", "06_map_wide_5-2"], "sheet1")
dsrig.sheet(["07_status_5-2", "08_map_2-1", "09_map_midjoin", "10_record", "11_pass", "12_pass_empty"], "sheet2")
