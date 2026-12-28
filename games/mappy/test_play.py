"""通し試験：本物のゲームを動かしながら下画面のプログラム（tools/harness.js）へ値を流し，
得点（画面の数字は shots/game_*.png で見比べる）・残機・盗品の数・ミスの記録，レーダーの位置（上の画面のスプライトと突き合わせ）を確かめる．
  python3 tools/build.py mappy && python3 games/mappy/test_play.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("ready"); rig = dsrig.Rig("?fresh=1"); ok = True; fr = []


def check(cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + msg, flush=True); ok = ok and cond


d = rig.step(n, 6); r = n.ram
check(d["ok"] and d["score"] == 0 and r[0x70] == 2 and r[0x7B] == 10 and r[0x77] == 1, "開始：得点 %d，残機 %d，盗品 %d，面 %d（画面：MP 2，R 1）" % (d["score"], r[0x70], r[0x7B], r[0x77]))
# レーダー：マッピーの位置（マス×8）と，上の画面のスクロールを引いた位置にスプライトがあるか
me = [o for o in d["objs"] if o["k"] == 0][0]
check(me["x"] == 0x34 and me["y"] == 0x1A, "マッピーのマス (%d, %d)：屋敷の右寄り・1 階（上の画面でも右下）" % (me["x"], me["y"]))
kinds = sorted(o["k"] for o in d["objs"]); check(kinds == [0, 2, 3, 3, 3], "物体の種類 %s（0＝マッピー，2＝ニャームコ，3＝ミューキーズ×3）" % kinds)
# 右へ歩いてトランポリンで弾む → 得点が入る．その後は放っておいてミスを待つ
n.hold("right")
for i in range(40): d = rig.step(n, 6)
n.pad = 0; fr.append(n.frame.copy()); s1 = d["score"]
check(s1 > 0 and s1 % 10 == 0, "トランポリンで弾んだ後の得点 %d（画面：shots/game_play.png の 1 枚目）" % s1)
check(n.ram[0x70] == 1 and d["save"]["miss"] == 0, "遊びはじめると残機の表示が 2 → %d になる（ミスには数えない：%d）" % (n.ram[0x70], d["save"]["miss"]))
for i in range(400):
    d = rig.step(n, 6)
    if n.ram[0x70] < 1: break
for i in range(10): d = rig.step(n, 6)
fr.append(n.frame.copy())
check(n.ram[0x70] == 0 and d["save"]["miss"] == 1 and d["save"]["r"]["1"]["m"] == 1, "放っておいてミス：残機 1 → %d，記録 %s" % (n.ram[0x70], d["save"]))
# 面クリア（仮の値）：面番号を 1 つ進めた値を流す
v = dsrig.values(n); d = rig._io({"v": dict(v, round=2)})["dbg"]
check(d["save"]["r"]["1"]["c"] == 1 and d["save"]["top"] == 2, "面クリアの記録（面番号だけ進めた仮の値）：%s" % d["save"]["r"])
montage(fr, 2, "shots/game_play.png")
print("書き込み（無いはず）:", rig.log); print("結果:", "すべて OK" if ok and not rig.log else "NG あり"); rig.close()
