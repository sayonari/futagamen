"""通し試験：本物のゲームを自動操作で動かしながら下画面のプログラム（tools/harness.js）へ値を流し，
(1) 下画面が読んだ 2 羽のマスと「進めるか」の予想を，実際に十字キーを押して動いたかどうかと突き合わせる，
(2) 面クリア・ミスの記録を見る（面番号 $1D・残機 $1E を書いて状況を作る）．
  python3 tools/build.py binaryland && python3 games/binaryland/test_play.py"""
import sys, os, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("play"); rig = dsrig.Rig("?fresh=1"); random.seed(1)
d = rig.step(n, 6); ok = True
names = ["up", "down", "left", "right"]; good = total = 0; bad = []
for k in range(60):
    # マスのまん中にそろうまで待ってから，1 つの向きを 20 コマ押す
    d = rig.step(n, 6)
    dr = random.randrange(4); r = n.ram
    g0 = (int(r[0x502]), int(r[0x503])); m0 = (int(r[0x50A]), int(r[0x50B])); pred = d["mv"][dr]
    n.hold(names[dr]); n.run(20); n.pad = 0; n.run(4); r = n.ram
    g1 = (int(r[0x502]), int(r[0x503])); m1 = (int(r[0x50A]), int(r[0x50B]))
    moved = [abs(g1[0] - g0[0]) + abs(g1[1] - g0[1]) >= 8, abs(m1[0] - m0[0]) + abs(m1[1] - m0[1]) >= 8]
    aligned = all((v - 0) % 16 in (0,) for v in (g0[0], m0[0])) and all(v % 16 == 0 for v in (g0[1], m0[1]))
    if aligned:
        total += 2; good += (moved[0] == pred[0]) + (moved[1] == pred[1])
        if moved != pred: bad.append((names[dr], g0, m0, pred, moved))
    if n.ram[0x1E] != 3: break
print("マスにそろっていた場面での「進めるか」の予想：%d / %d 一致" % (good, total), bad[:5])
ok = ok and total >= 20 and good >= total * 0.9
print("つかまった状態：グリン $0500 =", n.ram[0x500], "マロン $0508 =", n.ram[0x508])
n.screenshot(os.path.join(C, "shots", "game_walk.png"), 1)
# (2) 記録：面番号を 1 つ進めた値／残機を 1 へらした値を流す（実際にゴールしてはいない）
v = dsrig.values(n); t = v["t2"] * 100 + v["t1"] * 10 + v["t0"]
d = rig._io({"v": dict(v, round=v["round"] + 1, t2=9, t1=0, t0=0)})["dbg"]
R = d["save"]["r"].get(str(v["round"])); print("面クリアの記録（仮の値）:", R, "そのときの残りタイム", t); ok = ok and R and R["c"] == 1 and abs(R["t"] - t) <= 10
d = rig._io({"v": dict(v, round=v["round"] + 1, lives=v["lives"] - 1)})["dbg"]
R = d["save"]["r"].get(str(v["round"] + 1)); print("ミスの記録（仮の値）:", R); ok = ok and R and R["m"] == 1
print("書き込み（無いはず）:", rig.log); print("結果:", "すべて OK" if ok and not rig.log else "NG あり"); rig.close()
