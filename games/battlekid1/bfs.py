"""導入部の先へ進む道を探す（解析用）：セーブステートを使った幅優先の探索．
会話が始まったら A で送り，「会話した回数」を状態の区別に入れる（会話で扉が開くため）．新しい部屋番号（$3C）に入ったら保存して知らせる．
  python3 games/battlekid1/bfs.py <起点の状態> <保存名の頭> [上限ノード数] [既知の部屋番号（16進，カンマ区切り）]"""
import sys, os, pickle, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
ACTS = ["right:20", "left:20", "right+a:40", "left+a:40", "a:30", "up:8 w:30", "down:8 w:30"]
n = nes_at(sys.argv[1]); cap = int(sys.argv[3]) if len(sys.argv) > 3 else 4000
def dark(): return (n.frame[48:].sum(axis=-1) < 30).mean() > 0.9
def key(r, t): return (int(r[0x3C]), int(r[0x69]) >> 3, int(r[0x6A]) >> 3, int(r[0xE5]), t)
r0 = n.ram
seenrooms = set(int(x, 16) for x in (sys.argv[4].split(",") if len(sys.argv) > 4 else [])); seenrooms.add(int(r0[0x3C]))
q = collections.deque([(n.save_state(), [], 0)]); seen = {key(r0, 0)}; cnt = 0; found = 0
while q and cnt < cap:
    st, path, t = q.popleft()
    for a in ACTS:
        n.load_state(st); n.pad = 0; seq(n, a); cnt += 1; t2 = t
        if dark():
            for i in range(120):
                n.press("a", 4, 20)
                if not dark(): break
            n.run(40); t2 = t + 1
            if dark(): continue
        r = n.ram; k = key(r, t2)
        if k in seen: continue
        seen.add(k)
        if t2 != t: print("talk", t2, "room %02X" % r[0x3C], " ".join(path + [a])[-80:], flush=True)
        if int(r[0x3C]) not in seenrooms:
            found += 1; nm = "%s%d" % (sys.argv[2], found); save(n, nm); seenrooms.add(int(r[0x3C]))
            print("FOUND", nm, "3C=%02X talk%d" % (r[0x3C], t2), " ".join(path + [a])[-200:], flush=True)
            continue
        q.append((n.save_state(), path + [a], t2))
print("nodes", cnt, "states", len(seen), "queue", len(q))
