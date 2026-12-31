"""上を飛んで右へ進み，右端で扉を探して入る動きをくり返して，部屋ごとの状態を作る（下画面の確認用）： python3 games/kirbygb/states.py [部屋の数]
→ .cache/kirbygb/r<番号>.st．体力は減らないようにする（確認用だけ．下画面はこの書き込みをしない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import numpy as np
from nesrun import Nes, ROOT
from PIL import Image
C = os.path.join(ROOT, ".cache", "kirbygb"); os.makedirs(C, exist_ok=True); n = Nes(game="kirbygb"); shots = []; k = 0; room = None; b = lambda a: int(n.peek(a)[0]); want = int(sys.argv[1]) if len(sys.argv) > 1 else 6
n.run(700); n.press("start", 5, 60); n.press("start", 5, 300)
def key(): return (b(0xD03B), b(0xD03F), b(0xD040), zhash(n.peek(0xC100, 0x500)))
def zhash(x): import zlib; return zlib.crc32(x[: b(0xD03F) * b(0xD040)].tobytes())
def cam(): return (b(0xD051) - 1) * 16 + (b(0xFF43) & 15)
def seen():
    global room, k
    n.poke(0xD086, 6); s = key()
    if s == room or not s[1]: return False
    n.pad = 0; n.run(90); s = key(); room = s; k += 1; pickle.dump(n.save_state(), open(os.path.join(C, "r%d.st" % k), "wb")); shots.append(n.frame.copy()); print("r%d" % k, "面 %d 幅 %d 高さ %d カメラ %d" % (s[0], s[1], s[2], cam()), flush=True); return True
seen()
still = 0
while k < want and n.frames < 60000:
    c = cam(); n.hold("right", "up"); n.run(24); n.hold("right"); n.run(4)
    if seen(): continue
    still = still + 1 if cam() == c else 0
    if still > 4:
        still = 0
        for t in range(90):      # 進まなくなったら：息をはいて下り，上を押しながら左右に歩く
            n.hold("b"); n.run(3); n.pad = 0; n.run(18 if t % 12 == 0 else 2); n.hold("left" if t // 15 % 2 else "right"); n.run(7); n.pad = 0; n.run(2); n.hold("up"); n.run(3); n.pad = 0; n.run(2)
            if seen(): break
        else: print("出口が見つからない"); break
if shots: Image.fromarray(np.hstack(shots)).save(os.path.join(C, "p.png"))
