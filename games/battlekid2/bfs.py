"""部屋を自動で歩き回る（解析用）：セーブステートを使った幅優先の探索．
部屋の位置（$31＝横，$30＝縦）が新しくなるたびに状態を .cache/battlekid2/<頭><連番>.st に保存する．やられた（$72 が増えた）枝は捨てる．
  python3 games/battlekid2/bfs.py <起点の状態> <保存名の頭> [上限ノード数] [見つける数]"""
import sys, os, pickle, collections, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
ACTS = ["right:20", "left:20", "right+a:40", "left+a:40", "right+a:12 right:20", "left+a:12 left:20", "a:30", "up:8 w:30", "down:8 w:30", "b:4 w:6 b:4 w:6 b:4 w:6", "a:4 w:20 a:4 w:20 a:4 w:20"]
n = nes_at(sys.argv[1]); cap = int(sys.argv[3]) if len(sys.argv) > 3 else 4000; want = int(sys.argv[4]) if len(sys.argv) > 4 else 99
def room(r): return (int(r[0x31]), int(r[0x30]))
r0 = n.ram; d0 = int(r0[0x72])
rooms = {room(r0): sys.argv[1]}; log = []
q = collections.deque([(n.save_state(), [])]); seen = set(); cnt = 0; found = 0
while q and cnt < cap and found < want:
    st, path = q.popleft()
    for a in ACTS:
        n.load_state(st); n.pad = 0; seq(n, a); r = n.ram; cnt += 1
        if r[0x72] != d0 or r[0x82] == 0: continue
        k = room(r) + (int(r[0x54]) >> 3, int(r[0x56]) >> 3, int(r[0x82]), int(r[0x80]))
        if k in seen: continue
        seen.add(k)
        if room(r) not in rooms:
            n.run(40); r = n.ram
            if r[0x72] != d0 or r[0x82] == 0: continue
            found += 1; nm = "%s%d" % (sys.argv[2], found); save(n, nm); rooms[room(r)] = nm
            print("FOUND", nm, "room %02X,%02X" % room(r), "nodes", cnt, " ".join(path + [a])[-50:], flush=True)
            q.append((n.save_state(), path + [a])); continue
        q.append((st if False else n.save_state(), path + [a]))
print("nodes", cnt, "states", len(seen), "queue", len(q))
