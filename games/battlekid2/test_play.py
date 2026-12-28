"""通し試験：本物のゲームを動かしながら下画面のプログラム（tools/harness.js）に値を流し，地図・やられた回数・パスワードの控えを確かめる．
  python3 tools/build.py battlekid2 && python3 games/battlekid2/test_play.py   （先に .cache/battlekid2/ の状態 s1 r1〜r4 が要る．作り方は NOTES.md）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
rig = dsrig.Rig(); ok = True; allv = []
def check(cond, msg):
    global ok; print(("OK  " if cond else "NG  ") + msg); ok = ok and cond
def feed(n):
    allv.append({"v": dsrig.values(n)}); return rig.feed(n)
# 1) 部屋を順に歩く（探索で保存した状態を順に読む．どれも本物のプレイの RAM）
for nm in ["s1", "r1", "r2", "r3"]:
    n = nes_at(nm)
    for i in range(4): n.run(6); d = feed(n)
rooms = d["save"]["rooms"]
check(len(rooms) == 4 and rooms.get("0,50", {}).get("c") == 2 and rooms.get("1,50", {}).get("c") == 2,
      "歩いた部屋 %d（答え 4）．つながり %s（0-48 と 0-50 は扉でつながるので線は引かれない）" % (len(rooms), {k: v["c"] for k, v in rooms.items()}))
# 2) 部屋 2-50 で敵に当たってやられる → ゲームオーバー → コンティニュー
n.hold("right")
for i in range(60): n.run(6); d = feed(n)
n.pad = 0
G = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.#!?"; pw = "".join(G[v - 16] for v in n.ram[0x3F6:0x400])
n.screenshot(os.path.join(OUT, "game_over.png"), 1)
check(d["save"]["pw"] and d["save"]["pw"][0]["p"] == pw, "パスワードの控え %s／RAM $03F6〜 %s（画面：shots/game_over.png）" % (d["save"]["pw"], pw))
n.press("start", 5, 10)
for i in range(30): n.run(6); d = feed(n)
check(d["save"]["rooms"]["2,50"]["d"] == 1 and d["save"]["deaths"][0] == 1 and n.ram[0x72] == 1, "やられた回数：部屋 2-50 に %d，合計 %d，ゲームの数え $72＝%d" % (d["save"]["rooms"]["2,50"]["d"], d["save"]["deaths"][0], n.ram[0x72]))
# 3) もう一度 同じ部屋でやられる（コンティニュー後は最初の部屋から．状態 r3 を読み直して数だけ引き継ぐ）
n = nes_at("r3"); n.poke(0x72, 1)
for i in range(4): n.run(6); d = feed(n)
n.hold("right")
for i in range(60): n.run(6); d = feed(n)
n.pad = 0; n.press("start", 5, 10)
for i in range(30): n.run(6); d = feed(n)
check(d["save"]["rooms"]["2,50"]["d"] == 2 and n.ram[0x72] == 2, "2回目：部屋 2-50 に %d，ゲームの数え $72＝%d" % (d["save"]["rooms"]["2,50"]["d"], n.ram[0x72]))
print("書き込み（無いはず）:", rig.log); print("結果:", "すべて OK" if ok and not rig.log else "NG あり"); rig.close()
import json; json.dump(allv, open(os.path.join(C, "play_vals.json"), "w"))
