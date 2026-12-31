"""確認用の状態を作る： python3 games/bmgb/states.py bmgb|bmgb2|bmgb3 → .cache/<id>/ に fsel（フリーの曲選び），play（1曲めの途中．ずれずに押す自動演奏）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
G = sys.argv[1] if len(sys.argv) > 1 else "bmgb"; O = os.path.join(ROOT, ".cache", G); os.makedirs(O, exist_ok=True); n = Nes(game=G); put = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
P = {"bmgb": "w900 start60 start120 down20 down20 a150 a120", "bmgb2": "w900 start60 start120 down30 a150 a150", "bmgb3": "w900 start60 start120 down30 a150 a150"}[G]
KEY = {1: "right", 2: "left", 4: "up", 8: "down", 16: "a", 32: "b", 64: "select", 128: "start"}


def play(frames):
    """音符が線に来たら，そのキーを押す（$C200〜$D500 の 20 個が音符．+0 キー，+5 高さ，+$0A 状態）"""
    last = None
    for _ in range(frames):
        m = n.peek(0xD151, 6); k = []
        for p in range(0xC2, 0xD6):
            b = n.peek(p << 8, 0x32)
            if 1 <= b[0] <= 6 and b[0xA] == 2 and not b[0x30] and 0x77 <= b[5] <= 0x7B: k.append(next(KEY[v] for v in KEY if m[b[0] - 1] & v))
        if k and k != last: n.hold(*k); last = k
        else: n.pad = 0; last = last if k else None
        n.run(1)
    n.pad = 0


if __name__ == "__main__":
    for q in P.split():
        k = q.rstrip("0123456789"); w = int(q[len(k):]); n.run(w) if k == "w" else n.press(k, 5, w)
    put("fsel"); n.press("a", 5, 400); play(1800); put("play"); print("GREAT", n.peek(0xC46E)[0], "POOR", n.peek(0xC474)[0])
