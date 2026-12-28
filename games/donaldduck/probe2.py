"""解析用：みのむし を連打で走り，画面の残り時間（46.1, 43.8, …）と合う番地を探す．状態の読み込みはこのゲームでは mino_wait 以外あてにならないので 1 回の実行で通す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("mino_wait"); fr=[]; hist=[]
n.run(120)
for k in range(611):
    n.hold("a") if k%2==0 else n.hold(); n.run(3)
    if k%47==46: hist.append(n.ram)
h=np.array(hist).astype(int); T=[461,438,414,391,367,344,320,297,273,250,226,203,181]
tenth=[t%10 for t in T]; ones=[t//10%10 for t in T]; tens=[t//100 for t in T]
for a in range(0x800):
    col=list(h[:,a]); lo=[c&15 for c in col]; hi=[c>>4 for c in col]
    for name,w in (("tenth",tenth),("ones",ones),("tens",tens)):
        if lo==w: print(name,"lo %03X"%a, ["%02X"%c for c in col])
        if hi==w and name!="tens": print(name,"hi %03X"%a, ["%02X"%c for c in col])
print("differing addrs:", sum(1 for a in range(0x800) if len(set(h[:,a]))>1))
for a in range(0x800):
    col=h[:,a]
    if len(set(col))>=10: print("%03X"%a, list(map(int,col)))
