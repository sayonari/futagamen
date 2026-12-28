"""解析用：$80〜$A7 を 1 つずつ 5 に書き換え，ポーズ（COIN の表示）と解除後の HUD を並べる"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); st=n.save_state(); fr=[]
for a in range(0x80,0xA8):
    n.load_state(st); n.poke(a,5); n.run(5); n.press("start",5,40); f1=n.frame[208:224].copy(); n.press("start",5,60); n.run(60); f2=n.frame[208:224].copy()
    fr.append(np.concatenate([f1,f2],1))
a=np.concatenate(fr,0); Image.fromarray(a).save(os.path.join(C,"digits.png")); print(a.shape)
