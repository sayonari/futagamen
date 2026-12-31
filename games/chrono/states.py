"""クロノ・トリガーの確認用の状態を作る： python3 games/chrono/states.py [場所番号,横,縦（16進） …]
  何も付けなければ，はじめから家・町・世界の地図・ガルディアの森まで進めて .cache/chrono/ に置く（house，ow3，fo1，fo2）
  場所番号を付けると，森の入口の行き先（$7E7E00 の表）をその場所に書きかえて入り，L<番号>.st を作る（地図の確認用．話の順番は考えない．下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "chrono"); os.makedirs(C, exist_ok=True); n = Nes(game="chrono")
def go(s):
    for op in s.split():
        k, v = op.split(":")
        if k == "w": n.run(int(v))
        elif k == "rep":
            for _ in range(int(v)): n.press("a", 5, 100)
        else: n.hold(*k.split("+")); n.run(int(v)); n.pad = 0; n.run(2)
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(name): n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
if len(sys.argv) == 1:
    go("w:600 start:5 w:400 start:5 w:200 a:5 w:300 a:5 w:60 start:5 w:200 start:5 w:200 w:3500 rep:35"); save("house")
    print("場所 %02X" % n.peek(0x7E0100)[0], "．続き（家を出て森へ）は NOTES.md の操作の列で")
else:
    load("ow3"); go("left:6"); s0 = n.save_state(); t = n.peek(0x7E7E00, 512).tobytes(); at = t.find(bytes.fromhex("91110e1300132d"))
    for a in sys.argv[1:]:
        L, x, y = [int(q, 16) for q in (a.split(",") + ["20", "20"])[:3]]; n.load_state(s0)
        for i, v in enumerate((L & 255, L >> 8, x, y)): n.poke(0x7E7E00 + at + 3 + i, v)
        go("up:10 a:5 w:400"); save("L%X" % L); n.screenshot(os.path.join(C, "L%X.png" % L), 1); print(a, n.peek(0x7E0100, 4).tobytes().hex())
