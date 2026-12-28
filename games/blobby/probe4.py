"""解析用：味ごとに投げて，ブロビーが何になるかを撮る（上段＝セレクトで選んだとき，下段＝$99 に直接書いたとき）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
fr=[]
for mode in ("select","poke"):
  for idx in range(14):
    n = nes_at("play")
    if mode=="select":
        k=0
        while n.ram[0x99]!=idx and k<14: n.press("select",4,20); k+=1
        if n.ram[0x99]!=idx: fr.append(np.zeros((240,256,3),np.uint8)); continue
    else:
        n.poke(0x99, idx); n.run(20)
    r0=n.ram; n.press("a", 6, 30); n.run(60); f1=n.frame.copy(); n.run(140); f2=n.frame.copy()
    f=f2.copy(); f[0:96]=f1[96:192]   # 上半分に途中の画面を重ねる
    fr.append(f); print(mode, idx, diff(r0,n.ram,0x2B0,0x2E0), "99=%d"%n.ram[0x99])
sheet(fr, "trans.png", 7)
