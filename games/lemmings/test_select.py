"""通し試験：本物のゲームと下画面のプログラム（tools/harness.js）をつなぎ，タッチで職業を選ぶ．書き込みは 1 コマに 1 個ずつ入れる（いちばん遅い想定）．
(1) 8 種それぞれ：タッチ後の $E4 と，上の画面の選択わく（下の帯の絵）が，ゲーム自身の操作（B＋左右）で同じ職業を選んだときと 1 ドットも違わないこと
(2) 面 1 でディガーをタッチ → A でレミングに付けると穴を掘り，残り数がへること（職業が本当に切りかわっている）
(3) 面の外（結果の画面）ではタッチしても書き込まないこと
  python3 tools/build.py lemmings && python3 games/lemmings/test_select.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("play"); st = n.save_state(); ok = True


def check(cond, msg):
    global ok
    print(("OK  " if cond else "NG  ") + msg, flush=True); ok = ok and cond


def btn(i): return (3 + (i % 4) * 79 + 39, 33 + (i // 4) * 89 + 40)


# ゲーム自身の操作で選んだときの下の帯（お手本）
ref = {}
for k in range(14):
    r = n.ram
    if r[0xE4] <= 7: ref[int(r[0xE4])] = n.frame[198:224].copy()
    n.hold("b", "right"); n.run(6); n.pad = 0; n.run(14)
n.hold("b", "left"); n.run(6); n.pad = 0; n.run(14)
for k in range(14):
    r = n.ram
    if r[0xE4] == 0: ref[0] = n.frame[198:224].copy(); break
    n.hold("b", "left"); n.run(6); n.pad = 0; n.run(14)
fr = []
for i in (7, 3, 0, 5, 1, 6, 2, 4):
    n.load_state(st); rig = dsrig.Rig("?fresh=1")
    for k in range(5): rig.step(n, 6)
    rig.tap(*btn(i))
    for k in range(4): rig.step(n, 6)
    same = int((n.frame[198:224, :, :] != ref[i]).any(axis=2).sum())
    # 数字（時間で変わらない）だけの帯なので，丸ごと比べる
    check(n.ram[0xE4] == i and same == 0 and len(rig.log) == 9 and not rig.pending, "職業 %d をタッチ：$E4=%d，わくの絵の違い %d ドット，書き込み %d 個（最後が %02X=%d）" % (i, n.ram[0xE4], same, len(rig.log), rig.log[-1][0], rig.log[-1][1]))
    fr.append(n.frame.copy()); rig.close()
montage(fr, 4, "shots/select_game.png")
# (2) ディガーを選んで実際に使う
n.load_state(st); rig = dsrig.Rig("?fresh=1")
for k in range(5): rig.step(n, 6)
c0 = int(n.ram[0xBC]); rig.tap(*btn(7))
for k in range(3): rig.step(n, 6)
n.hold("up"); n.run(10); n.pad = 0
for t in range(120):
    if t % 2 == 0: n.hold("a")
    d = rig.step(n, 4); n.pad = 0
check(n.ram[0xBC] < c0 and n.ram[0xE4] == 7, "ディガーを付けた：残り %d → %d（$E4=%d）" % (c0, n.ram[0xBC], n.ram[0xE4]))
n.screenshot(os.path.join(C, "shots", "game_dig.png"), 1)
# (3) 面の外（結果の画面）ではタッチしても書き込まない
for t in range(260):
    if t % 2 == 0: n.hold("a")
    d = rig.step(n, 4); n.pad = 0
    if n.ram[0x200] != 0xB0: break
for k in range(10): d = rig.step(n, 6)
before = len(rig.log); rig.tap(*btn(2)); d = rig.step(n, 6)
check(n.ram[0x200] != 0xB0 and len(rig.log) == before and d["play"] is False, "結果の画面：$0200=%d，書き込みは増えない（%d 個のまま）" % (n.ram[0x200], before))
n.screenshot(os.path.join(C, "shots", "game_result.png"), 1)
# 次の面へ進むとクリアが付く
for t in range(200):
    if t % 20 == 0: n.hold("a")
    d = rig.step(n, 4); n.pad = 0
    if n.ram[0x89] == 1 and n.ram[0x200] == 0xB0: break
for k in range(5): d = rig.step(n, 6)
check(n.ram[0x89] == 1 and d["save"]["r"].get("0", {}).get("c") == 1 and d["save"]["top"] == 2, "次の面へ：面番号 $89=%d，記録 %s" % (n.ram[0x89], d["save"]))
rig.close()
print("結果:", "すべて OK" if ok else "NG あり")
