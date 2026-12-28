"""解析用：WATER が大きく動いた瞬間と $34F が変わった瞬間の画面を並べる"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); fr=[]; p=n.ram; prevf=n.frame.copy()
for k in range(500):
    n.run(3); r=n.ram
    dw=int(r[0x345])-int(p[0x345])
    if abs(dw)>8 or r[0x34F]!=p[0x34F] or r[0x34B]!=p[0x34B]:
        print(k*3, "water %d>%d"%(p[0x345],r[0x345]), "34F %d>%d"%(p[0x34F],r[0x34F]), "stage %d>%d"%(p[0x34B],r[0x34B]), [d for d in diff(p,r,0x300,0x360)][:14])
        if len(fr)<12: fr.append(prevf); 
    p=r; prevf=n.frame.copy()
sheet(fr,"events.png",6)
