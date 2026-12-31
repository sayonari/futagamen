"""スペースインベーダーの，4つの機種それぞれの始まりの状態を作る（下画面の確認用）： python3 games/invadersfc/states.py  → .cache/invadersfc/s0〜s3.st（アップライト，T.T 白黒，T.T セロハン，T.T カラー），見本の画面 demo.st"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "invadersfc"); os.makedirs(C, exist_ok=True); n = Nes(game="invadersfc"); put = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); b0 = n.save_state()
for k in range(4):
    n.load_state(b0); n.run(900)
    for i in range(3): n.press("start", 5, 200 if i < 2 else 300)
    for i in range(k): n.press("select", 5, 40)
    n.press("start", 5, 300)
    if k == 1: b = n.save_state(); n.run(900); put("demo"); n.load_state(b)
    n.press("l", 8, 60); n.press("start", 8, 500); put("s%d" % k); print(k, "遊んでいるか", n.peek(0x7E0381)[0], "敵", n.peek(0x7E1A39)[0])
