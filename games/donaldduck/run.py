"""共通：みのむし を連打で走りきる（状態の読み込みは mino_wait だけ使う）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
def t16(r): return int(r[0x448]) + int(r[0x449]) * 256
def race(n, on_step=None, maxk=1400):
    n.run(120); last=None; same=0
    for k in range(maxk):
        n.hold("a") if k%2==0 else n.hold(); n.run(3)
        if on_step: on_step(k)
        t=t16(n.ram); same = same+1 if t==last else 0; last=t
        if same>40: break
    n.pad=0; return k
if __name__=="__main__":
    n = nes_at("mino_wait"); fr=[]; r0=n.ram
    k=race(n, lambda k: fr.append(n.frame.copy()) if k%100==99 else None); print("k",k,"t",t16(n.ram)); r1=n.ram
    for i in range(18):
        n.run(50); fr.append(n.frame.copy())
        if i in (5,11): n.press("a",5,5)
    r2=n.ram
    print([d for d in diff(r1,r2,0,0x100)][:60]); print([d for d in diff(r1,r2,0x400,0x500)][:60])
    sheet(fr[-24:],"result.png",6)
