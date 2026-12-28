"""通し試験：本物のゲームを動かしながら下画面のプログラム（tools/harness.js）へ値を流す．
(1) えさを食べる：得点・残りのえさが画面と合う（shots/game_play.png），(2) パワーえさ：残り時間が出て 4 匹が「いじけ」になり，時間切れで戻る，
(3) 残りのえさを 1 にして食べる → 面クリアが記録される（面番号 $68 が 0→1），(4) ミス：残機がへり記録される
  python3 tools/build.py pacman && python3 games/pacman/test_play.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("ready"); st = n.save_state(); rig = dsrig.Rig("?fresh=1"); ok = True; fr = []


def check(cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + msg, flush=True); ok = ok and cond


def walk(seq, frames=45):
    d = None
    for s in seq:
        n.hold(s)
        for i in range(frames // 5): d = rig.step(n, 5)
    n.pad = 0
    return d


d = rig.step(n, 6); r = n.ram; s0 = d["score"]; d0 = int(r[0x6A])
check(d["ok"] and r[0x67] == 3 and r[0x68] == 0, "開始：得点 %d，残機 %d，面 %d，えさ %d" % (s0, r[0x67], r[0x68] + 1, d0))
d = walk(["left", "down", "right", "up", "left"]); r = n.ram; fr.append(n.frame.copy())
eaten = d0 - int(r[0x6A])
check(eaten > 0 and d["score"] - s0 == eaten * 10, "えさを %d 個食べた：得点 %d → %d（1 個 10 点），残り %d（画面：shots/game_play.png 1 枚目）" % (eaten, s0, d["score"], r[0x6A]))
# パワーえさ（左下）を食べる
d = walk(["down"]); r = n.ram; fr.append(n.frame.copy())
check(d["power"] >= 5 and d["scared"] == [True] * 4, "パワーえさ：残り時間 %d，いじけ %s（画面：2 枚目で 4 匹が青）" % (d["power"], d["scared"]))
p0 = d["power"]; seen = [p0]
for i in range(120):
    d = rig.step(n, 6)
    if d["power"] != seen[-1]: seen.append(d["power"])
    if d["power"] < 0: break
fr.append(n.frame.copy())
check(seen[-1] == -1 and seen[:-1] == sorted(seen[:-1], reverse=True) and d["scared"] == [False] * 4, "残り時間の移り変わり %s → 切れると「ふつう」に戻る %s" % (seen, d["scared"]))
# 面クリア：残りのえさを 1 にして 1 個食べる
n.load_state(st); rig2 = dsrig.Rig("?fresh=1"); rig, old = rig2, rig; old.close()
d = rig.step(n, 6); n.poke(0x6A, 1); d = walk(["left", "down"])
for i in range(60): d = rig.step(n, 6)
check(n.ram[0x68] == 1 and d["save"]["r"].get("0", {}).get("c") == 1 and n.ram[0x6A] >= 180, "面クリア：面番号 $68 = %d，えさ %d，記録 %s" % (n.ram[0x68], n.ram[0x6A], d["save"]["r"]))
# ミス：放っておく
l0 = int(n.ram[0x67])
for i in range(600):
    d = rig.step(n, 6)
    if n.ram[0x67] < l0: break
for i in range(10): d = rig.step(n, 6)
fr.append(n.frame.copy())
check(n.ram[0x67] == l0 - 1 and d["save"]["miss"] == 1, "ミス：残機 %d → %d，記録 %s" % (l0, n.ram[0x67], d["save"]))
montage(fr, 4, "shots/game_play.png")
print("書き込み（無いはず）:", rig.log); print("結果:", "すべて OK" if ok and not rig.log else "NG あり"); rig.close()
