"""解析用：MOXY・時間・TROLLS SILENCED の番地を書き換えて HUD を見る．タイトルとプレイ中で値が違う番地（場面）も探す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n=nes_at(); tit=[]
for k in range(3): n.run(100); tit.append(n.ram)
n = nes_at("play"); st=n.save_state(); strips=[]; pl=[]
def hud():
    for i in range(4):
        if n.frame[16:24,8:40].max()>100: break
        n.run(1)
    return n.frame[10:30].copy()
for a,v in ((None,0),(0x491,12),(0xA4,12),(0xA6,12),(0x491,2),(0x634,0x25),(0x635,3),(0x633,3),(0x699,5),(0x69A,5),(0x69B,1)):
    n.load_state(st)
    if a: n.poke(a,v)
    n.run(20); strips.append(hud()); print(a and "%03X"%a, v, "→ 491=%d A4=%d A6=%d"%(n.ram[0x491],n.ram[0xA4],n.ram[0xA6]))
a=np.concatenate(strips,0); Image.fromarray(a).resize((768,a.shape[0]*3),Image.NEAREST).save(os.path.join(C,"hudpoke.png"))
n.load_state(st)
for k in range(30): n.hold("right" if (k//3)%2 else "left"); n.run(7); pl.append(n.ram)
n.pad=0
dl=nes_at("later"); dlg=[]
for k in range(5): dl.run(20); dlg.append(dl.ram)
tit=np.array(tit); pl=np.array(pl); dlg=np.array(dlg)
for a in range(0x800):
    if len(set(pl[:,a]))==1 and len(set(tit[:,a]))==1 and pl[0,a]!=tit[0,a] and len(set(dlg[:,a]))==1 and abs(int(pl[0,a])-int(tit[0,a]))<12:
        print("%03X play=%02X title=%02X dialog=%02X"%(a,pl[0,a],tit[0,a],dlg[0,a]))
