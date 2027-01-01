"""確認用の途中保存を作る（.cache/dqmterry/）： nice -n 15 python3 games/dqmterry/dev/states.py
はじめから，スラぼうを つれて たびだちのとびらへ入る所（t_house, t_ranch, t_gate1）までは，ボタンだけで進めた通し．
そのあとは，とびらと階の番号をメモリに書いて次の階へ落とし，なかまや持ち物も書いて用意する（作った状態．通しではない）"""
import os, pickle, random, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), os.path.dirname(H)]
from nesrun import Nes
import dqm, gamelib
C = os.path.join(R, ".cache", "dqmterry"); os.makedirs(C, exist_ok=True); n = Nes(game="dqmterry"); ROM = dqm.Rom(gamelib.rom_bytes(gamelib.game("dqmterry"))); P = lambda a, k=1: n.peek(a, k)
def go(t):
    for op in t.split():
        k, op = op.split("*") if "*" in op else (1, op); f = op.split(":")
        for _ in range(int(k)):
            if f[0] == "w": n.run(int(f[1]))
            else: n.hold(*f[0].split("+")); n.run(int(f[1])); n.pad = 0; n.run(int(f[2]) if len(f) > 2 else 1)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); print("保存", k, "とびら", int(P(0xC935)[0]), "階", int(P(0xC939)[0]) + 1, "中" if P(0xC969)[0] else "町", "戦い" if P(0xC88A)[0] == 2 else "", flush=True)
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def wr(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x & 255)
def warp(g, f, st="t_gate1"):
    """とびら g（0 から）の f 階へ：次の階へ落ちる印を立てる（04:6BB9 と同じ）"""
    load(st); r = ROM.b(0x1670A6 + 8 * g, 8); wr(0xC936, r[0], r[1], r[2]); wr(0xC93A, r[3], r[4], r[7]); wr(0xC935, g); wr(0xC939, f - 2); wr(0xC96C, 1); wr(0xC96D, 0); wr(0xC96E, 0x80); wr(0xC8EB, int(P(0xC8EB)[0]) | 0x20); wr(0xC905, 0); n.run(320)
def fight(seed=2):
    random.seed(seed)
    for _ in range(400):
        go(random.choice(("left", "right", "up", "down")) + ":17:2")
        if P(0xC88A)[0] == 2: go("w:280"); return True
IN = {v: k for k, v in dqm.CH.items()}
def mate(slot, sp, name, sex, lv, plus=0, know=(), flag=1, st=None):
    r = ROM.b(0x034461 + 43 * sp, 43); w = lambda v: [v & 255, v >> 8]; nm = [IN[c] for c in __import__("unicodedata").normalize("NFD", name)][:8]; g = [int(lv * (2 + r[9 + k]) / 9) + 6 for k in range(6)]; hp, mp, at, df, ag, wi = st or g; hp = hp * 2 + 10
    ex = int.from_bytes(ROM.b(0x1341E6 + 297 * r[2] + 3 * (lv - 1), 3), "little") + 5; b = [flag] + nm + [0xF0] * (8 - len(nm)) + [sp, r[0], sex] + [0x6E, 0x86, 0x9C] + [0xF0] * 5 + [0, 255, 255] + [0xF0] * 8; b += [0] * (0x29 - len(b)); b += (list(know) + [255] * 8)[:8] + (list(r[6:9]) + [255] * 25)[:25]; b += [0] * (0x4B - len(b)) + [lv, min(99, r[1] + 2 * plus), ex & 255, ex >> 8 & 255, ex >> 16] + w(max(1, hp * 3 // 4)) + w(hp) + w(mp * 2 // 3) + w(mp) + w(at) + w(df) + w(ag) + w(wi) + w(20) + [plus, 0]
    wr(0xCAC1 + 149 * slot, *b); a = 0xCA94 + (sp >> 3); wr(a, int(P(a)[0]) | 0x80 >> (sp & 7))
def ranch(late=False):
    L = [(8, "スラぼう", 0, 18, 0, (3, 114)), (45, "ドラさん", 1, 15, 1, (92, 106)), (78, "ドラアイ", 0, 13, 0, (21,)), (55, "かめきち", 1, 12, 0, ()), (30, "コドラ", 0, 11, 0, (92,)), (20, "キッズ", 1, 14, 2, (92, 106, 140)), (70, "ピッピ", 0, 10, 0, ()), (106, "シード", 1, 10, 0, ()), (133, "ベビー", 0, 16, 0, (0, 21)), (163, "ゾンビ", 1, 12, 0, ()), (183, "マド", 0, 11, 0, ()), (111, "イモ", 1, 9, 0, ()), (1, "ぶち", 1, 12, 0, ())]
    if late: L = [(20 + 24, "しんりゅう", 0, 62, 12, (2, 5, 47, 50, 95, 99, 100, 135)), (18, "キング", 1, 55, 9, (17, 36, 40, 45, 102)), (189, "マシン", 0, 48, 7, (71, 80, 81, 86)), (68, "パンサー", 1, 38, 5, (60, 62)), (131, "アーク", 0, 41, 6, (6, 7, 8)), (103, "マイ", 1, 36, 3, ()), (39, "コアトル", 0, 44, 8, (95,)), (15, "キンスラ", 1, 40, 4, (45, 46)), (202, "ハーゴン", 0, 50, 10, (0, 1, 2, 19)), (41, "やまた", 1, 46, 8, (94, 95)), (170, "ワイト", 0, 37, 2, ()), (198, "ゴルゴ", 1, 42, 4, ())]
    for i, m in enumerate(L): mate(i, *m, flag=2 if i < 3 else 1)
    wr(0xCA8D, 3, 0, 1, 2); wr(0xCA4B, 0x10, 0x27, 0); wr(0xCA51, *([21, 21, 19, 1, 1, 1, 7, 29, 30, 30, 23, 15] + [255] * 8))
if __name__ == "__main__":
    go("w:1600 start:5:120 start:5:120"); save("t_title"); go("6*a:5:120 96*a:5:55 w:300 left:30:20 down:30:20 right:30:20"); save("t_house")
    go("up:30:20 w:600 a:5:60 down:60:20 48*a:5:70 6*b:5:60 left:16:10 up:64:10 right:48:10 up:40:10 a:5:60 a:5:60 a:5:60 a:5:200 48*a:5:90 6*b:5:60 right:16:10 up:12:10 a:5:90 a:5:90 b:5:90 down:32:10 right:24:10 down:40:10 left:16:10 27*a:5:110")
    go("left:16:20 5*a:5:90 up:16:10 a:5:90 right:16:20 right:60:30 w:120 26*a:5:110 160*a:5:80 up:18:10 right:80:10 up:30:10 a:5:90 114*a:5:90"); go("5*up:60:4 a:5:90 102*a:5:90")            # 居間のタンスから タイジュの国へ，王さまと話す
    go("2*down:60:10 right:24:10 down:50:10 right:20:10 up:20:30 right:20:60 w:100 left:36:10 up:20:20 44*a:5:90 down:5:40 2*a:5:90 a:5:90 2*a:5:120 3*b:5:60 down:60:20 down:40:20 w:60 down:5:30 down:5:40 3*a:5:120 3*b:5:60 down:50:20 left:20:10 down:30:20 down:40:60"); save("t_ranch")      # 牧場で スラぼうを つれ出す
    go("up:14:10 right:36:10 up:20:20 up:20:90 down:20:20 left:30:20"); go("up:20:10 5*up:60:10 a:5:100 36*a:5:100 up:20:10 60*a:5:100 5*b:5:60 5*down:60:10 down:40:100 right:32:10 up:20:120 up:20:10 left:24:10 down:6:10 left:14:60 w:100 up:40:20"); save("t_hall")
    go("down:16:10 left:34:20 up:40:160 up:18:10 right:50:20 up:60:100 up:60:60 up:60:60 left:150:10 up:80:10 right:130:10 right:20:200 w:300"); save("t_gate1"); assert P(0xC969)[0], "とびらへ入れなかった"
    for nm, g, f, late, bt in (("t_g1", 1, 4, 0, 0), ("t_b8", 8, 11, 0, 1), ("t_boss6", 6, 8, 0, 0), ("t_b25", 25, 25, 1, 1), ("t_g31", 31, 85, 1, 0), ("t_b18", 18, 12, 1, 1)):
        warp(g, f); ranch(late); n.run(10)
        if bt: print("戦い", fight(g + 5))
        save(nm)
    load("t_ranch"); ranch(); save("t_town"); load("t_ranch"); ranch(True); save("t_late")
