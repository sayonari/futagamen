"""解析用：URAN の数字の番地さがし（時間で減る数の 1 の位の並びと合う番地）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); hist=[]
for i in range(12):
    n.run(60); hist.append(n.ram)
h=np.array(hist).astype(int); want=[6,5,4,4,3,2,1,1,0,9,8,8]
for a in range(0x800):
    col=h[:,a]
    if list(col&15)==want: print("%03X"%a, [("%02X"%x) for x in col], "next", ["%02X"%x for x in h[-1,a-2:a+3]])
r=hist[-1]
print("zp", " ".join("%02X"%x for x in r[0:0x100]))
