"""確認用の状態を作る： python3 games/spygb/states.py → .cache/spygb/ に msel（任務えらび），g0（ステルスジェット 1 の始まり），boat（スピードボート 1．部屋 12）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "spygb"); os.makedirs(O, exist_ok=True); n = Nes(game="spygb"); save = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def go(s):
    for q in s.split(): k, a, w = q.split(":"); n.hold(*k.split("+")); n.run(int(a)); n.pad = 0; n.run(int(w))
n.run(620); go("start:5:120 start:5:120 a:5:120 a:5:180 start:5:180 a:5:180 right:60:30 a:5:120 right+a:30:60 a:5:120 a:5:200"); save("msel"); b = n.save_state()
go("a:5:120 a:5:120 a:5:120 a:5:120 a:5:150"); save("g0"); print("部屋", [n.peek(0x05001A09 + i * 16)[0] for i in range(14)])
n.load_state(b); go("down:5:40 a:5:120 a:5:200 a:5:200 a:5:200 a:5:200 a:5:150"); save("boat"); print("部屋", [n.peek(0x05001A09 + i * 16)[0] for i in range(14)])
