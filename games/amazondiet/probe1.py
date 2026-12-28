"""解析用：何もせずに走らせ，WATER のしずくの数（画面から数える）と合う番地を探す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); hist=[]; cnt=[]
def drops(f):
    row=f[216:224,56:180].max(axis=(0,2))>80; return int((np.diff(row.astype(int))==1).sum()+(1 if row[0] else 0))
for k in range(165):
    n.run(10); hist.append(n.ram); cnt.append(drops(n.frame))
h=np.array(hist).astype(int); c=np.array(cnt)
for a in range(0x800):
    col=h[:,a]
    if len(set(col))>=3 and np.std(col)>0 and abs(np.corrcoef(col,c)[0,1])>0.93: print("corr %03X %.3f"%(a,np.corrcoef(col,c)[0,1]), list(map(int,col[::8])))
print(list(c[::8]))
for a in range(0x800):
    col=h[:,a]
    if col[30]==1 and col[100]==2 and len(set(col))==2: print("stage? %03X"%a)
    if col[30]==0 and col[100]==1 and len(set(col))==2: print("stage0? %03X"%a)
