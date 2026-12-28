"""4 人パーティーのときの画面の並びを確かめるための撮影（確認用）．
実際のプレイでは 1 人旅までしか進めていないので，保存した状態の RAM に 2〜4 人目の値を書き込んで作る（仮の仲間）．
同じ書き込みでゲーム本体の窓にも 2 人目以降の名前・HP・MP・レベルが出ることは確かめてある（NOTES.md）．
使い方: python3 games/dq3/party_shots.py"""
import json, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib, shot
from nesrun import Nes

P = """7B2=1 7B3=2 7B4=3 760=0x10 761=0x11 762=0x12 764=0x15 765=0x16 768=0x20 769=0x21 76A=0x22 76B=0x23 701=5 702=4 703=3 719=4 71A=2 71B=1
71E=38 726=41 720=9 728=22 722=0 72A=18 730=12 738=14 732=20 73A=20 73F=0x80 741=0x80 743=0 705=14 709=6 70D=3 711=5 715=13 706=5 70A=8 70E=9 712=7 716=6
707=3 70B=9 70F=12 713=8 717=4 747=0xF4 748=1 74A=0x90 74B=1 74D=0x2C 74E=1 774=0x84 775=0xA2 776=0xB8 777=0x65 778=0x65 779=0xFF 77A=0xFF 77B=0xFF
77C=0x80 77D=0xA0 77E=0x58 77F=0x66 780=0xFF 781=0xFF 782=0xFF 783=0xFF 784=0x83 785=0xA0 786=0x77 787=0x65 788=0x68 789=0xFF 78A=0xFF 78B=0xFF
798=0x0F 79B=0x03 79C=0x05 7A4=0x07 7A7=0x01"""
g = gamelib.game("dq3"); pts = gamelib.points(g); C = g["cache"]; SH = os.path.join(C, "shots"); nes = Nes(game="dq3")


def values(name, pokes):
    nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
    for x in pokes.split(): a, v = x.split("="); nes.poke(int(a, 16), int(v, 0))
    ram = nes.ram
    return json.dumps(gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes()), separators=(",", ":"))


m = values("after2", P)
for q in ("tab=1", "tab=2", "tab=3&who=2", "tab=3&who=3", "tab=0&zoom=1&demo=1"):
    print(q, shot.shot("dq3", os.path.join(SH, "party_" + q.replace("&", "_").replace("=", "_") + ".png"), q, m))
print(shot.shot("dq3", os.path.join(SH, "party_battle.png"), "tab=0", values("bt7", P)))
print(shot.shot("dq3", os.path.join(SH, "night.png"), "tab=0&zoom=2&demo=1", values("after2", "6DF=150")))
