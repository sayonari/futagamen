"""星のカービィ スーパーデラックスの確認用の状態を作る： python3 games/kirbysdx/states.py
  .cache/kirbysdx/ に menu（作品をえらぶ所），hk（はるかぜとともに），gc2（洞窟大作戦）を置く"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "kirbysdx"); os.makedirs(C, exist_ok=True); n = Nes(game="kirbysdx")
def go(s):
    for op in s.split(): k, v = op.split(":"); n.run(int(v)) if k == "w" else (n.hold(*k.split("+")), n.run(int(v)), setattr(n, "pad", 0), n.run(2))
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb")); n.screenshot(os.path.join(C, name + "_st.png"), 1)
go("w:1000 start:5 w:250 a:5 w:250"); save("menu"); m = n.save_state()
go("a:5 w:250 a:5 w:250 a:5 w:250 right:5 w:20 a:5 w:300 start:5 w:200 start:5 w:300 start:5 w:300 w:400 right:100"); save("hk"); n.load_state(m)
go("down:5 w:30 right:5 w:30 a:5 w:250 a:5 w:250 a:5 w:300 start:5 w:300 start:5 w:300 start:5 w:300 w:300 start:5 w:60 start:5 w:60 right:60 start:5 w:60 start:5 w:60 a:5 w:60 start:5 w:60"); save("gc2")
