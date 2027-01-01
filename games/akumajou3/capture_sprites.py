"""下画面で使う人物・品物・ボスの絵の「番号」を，ゲームを動かして写す → sprites.json（組・番号・絵の組・色の番号だけ．絵そのものは入っていない）
先に bossrig.py で boss*.st を作っておく．ボスは .cache/akumajou3/cap.pk・med.pk（fight の途中で見た物）から選ぶ"""
import json
from scene import *
n = boot(); S = n.save_state(); O = {}
def pal(): return n.vpeek(0x3F10, 16).tolist()
def add(name, g, f, b=None, p=None, force=None): O[name] = [g, f, b or n.ram[0x38:0x40].tolist(), p or pal(), force]
base = [0, 1, 8, 0xB, 0x40, 0x45, 0x47, 0x43]
P0 = [15, 8, 38, 55, 15, 15, 34, 52, 15, 15, 19, 37, 15, 15, 22, 37]
for k, nm in enumerate(("trevor", "syfa", "grant", "alucard")):
    n.load_state(S); n.run(1)
    if k: n.poke(0x48, k); start(n, 0, 0, 150); n.press("select", 5, 200); assert n.ram[0x54E] == k
    add(nm, k * 2, 2)
for nm, g, f in (("heart", 0xE, 0xE), ("bigheart", 0xE, 0x10), ("meat", 0xE, 0x1C), ("potion", 0xE, 0x1E), ("rosary", 0xE, 0x20), ("up", 0xE, 0x22), ("bag", 0xE, 0x24), ("two", 0xE, 0x58), ("three", 0xE, 0x5A), ("axe", 0, 0x46), ("boom", 0, 0x42), ("dagger", 0, 0x4E), ("holy", 0, 0x50), ("watch", 0xE, 0x68), ("fire", 0xE, 0x54), ("ice", 0xE, 0x56), ("bolt", 0xE, 0x52), ("whip", 0xE, 0x6A), ("candle", 0xE, 2), ("wall", 0xE, 0x50)): add(nm, g, f, base, P0)
D = pickle.load(open(os.path.join(G["cache"], "cap.pk"), "rb")); M = pickle.load(open(os.path.join(G["cache"], "med.pk"), "rb"))
for nm, o, g, f in (("b1", 1, 0xA, 2), ("b2", 2, 0xA, 0x20), ("b3", 3, 0xA, 0x3A), ("b4", 4, 0xA, 0x56), ("b5", 5, 0xA, 0x74), ("b6", 6, 0xA, 0xA4), ("b7", 7, 0xA, 0xC8), ("b8", 8, 0x10, 0x16), ("b9", 0xE, 0x10, 0x7C), ("wisp", 9, 0x10, 0x74), ("b11", 0xB, 0x16, 0x1A), ("b12", 0xC, 0x10, 0xB0), ("b13", 0xD, 0x10, 0x90)):
    q = next(k for k in D if k[:3] == (o, g, f)); O[nm] = [g, f, [int(v) for v in q[3]], D[q][0], (D[q][1] & 3) if D[q][1] else None]
q = next(k for k in M if k[:3] == (0xA, 0x10, 0x34)); O["b10"] = [0x10, 0x34, list(q[3]), M[q][0], (M[q][1] & 3) if M[q][1] else None]
json.dump(O, open(os.path.join(HERE, "sprites.json"), "w"), separators=(",", ":")); print(len(O))
