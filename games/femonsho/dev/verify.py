"""紋章の謎：core.js の計算を，ゲームを実際に動かした値と比べる（states.py で状態を作ってから）
  python3 games/femonsho/dev/verify.py reach        動ける範囲：味方を選んで，ゲームの $7F3800 と全マスを比べる（全部の章）
  python3 games/femonsho/dev/verify.py fight [回数]  戦い：能力・兵種・武器・地形をくじで決めて，味方から／敵から戦わせ，命中・攻撃・必殺・守り・速さ・実際の傷を比べる
  python3 games/femonsho/dev/verify.py foe [章…]     敵の番：攻められた所が，見込みの届く範囲に入っているか，値が合うか
比べるのは dev/verify.cjs（node）．途中の材料は .cache/femonsho/v_*.json"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from states import *
def dump(): return {"u": n.peek(UB, 0xD00).tolist(), "m": n.peek(MP, 0x800).tolist(), "set": b(0x7E07D0), "w": b(0x7E07D1), "h": b(0x7E07D2), "map": b(0x7E07CE), "ch": b(0x7E07DF), "turn": turn()}
def banks():
    for k in (0x83, 0x84, 0x88, 0x8A, 0x8B, 0x8C): open(os.path.join(C, "b%02x.bin" % k), "wb").write(n.peek(k << 16 | 0x8000, 0x8000).tobytes())
def inbattle(f):
    for _ in range(f // 6):
        n.run(6)
        if b(0x6000007) == 28 and b(0x7E0769) != 0xEE: break
    else: return None
    n.run(30); return {"v": n.peek(0x7E075D, 0x50).tolist(), "seq": n.peek(0x7E07B7, 9).tolist()}
MARK = lambda: put(0x7E0767, [0xEE] * 4)
def reach():
    o = []
    for t in range(1, 0x2D):
        load("turn2" if t == 1 else "c%02x" % t); go("b:4 w:60"); st = n.save_state(); al = [i for i in range(32) if unit(i)[1] != 255 and not unit(i)[18] & 1]; random.seed(t); random.shuffle(al)
        for i in al[:3]:
            n.load_state(st); n.run(2); u = unit(i)
            if not goto(u[17], u[16]): continue
            put(0x7F3800, [0xEE] * 8); d = dump(); go("a:4 w:60"); r = n.peek(0x7F3800, 0x800)
            if r[0] == 0xEE and r[1] == 0xEE: continue
            d["i"] = i; d["r"] = r[::2].tolist(); o.append(d)
    return o
def fight(N):
    load("adj")
    for i in range(3, 64):
        if i != 33: remove(i)
    it = [table(0xA6E9 + i * 14, 14) for i in range(0x3C)]; hold = {}
    for i, q in enumerate(it):
        if i in (0x24, 0x25, 0x26, 0x27, 0x28, 0x3A, 0x3B) or q[2] & 0x80: continue
        for c in table(w(0x880000 | 0xA4B1 + 2 * q[12]), 20):
            if c == 255: break
            hold.setdefault(c, []).append(i)
    base = n.save_state(); o = []; CL = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 0x12, 0x13, 0x17, 0x1B, 0x1E, 0x1F]; CE = CL + [0x21, 0x22, 0x25, 0x26, 0x28, 0x29, 0x2A, 0x2B]; random.seed(5); R = random.randint
    for t in range(N):
        n.load_state(base); n.run(1); ca, ce = random.choice(CL), random.choice(CE); wa, we = random.choice(hold.get(ca, [0])), random.choice(hold.get(ce, [0])); foe = t % 3 == 2
        far = it[wa][11] & 3 == 2 or it[wa][11] & 3 == 3 and random.random() < .5; at = random.choice([(23, 6), (25, 4)] if far else [(24, 6), (25, 5)]); st = lambda: dict(hp=R(5, 52), mhp=52, st=R(0, 20), sk=R(0, 20), sp=R(0, 20), df=R(0, 20), rs=R(0, 20))
        setu(0, cls=ca, lk=R(0, 20), wl=20, nm=random.choice([0, 0, 0x10, 5]), **st()); items(0, [(wa, 20)], [(random.choice([0x7D, 0x6D]), 3)] if random.random() < .15 else [])
        setu(33, cls=ce, lk=random.choice([255, 0, 7, 15]), wl=255, a18=0, a1a=3, **st()); items(33, [(we, 20)] if random.random() < .92 else [], [(0x3E, 3)] if random.random() < .05 else [])
        if not far and random.random() < .4: move(0, 25, 7); at = random.choice([(24, 7), (25, 8)])
        move(1, 26, 7) if random.random() < .5 else move(1, 10, 4); move(2, 11, 4); setu(1, nm=1)
        if random.random() < .15: items(1, [(0, 10)], [(0x6B, 2)])
        u = unit(0); move(33, *at); goto(u[17], u[16]); d = dump(); d["foe"] = foe; MARK()
        if foe: endturn(22, 5) if w(MP + (5 * 32 + 22) * 2) < 0x400 else endturn(21, 5); MARK()
        else: go("a:4 w:50 a:4 w:30 a:4 w:24 a:4 w:24 a:4 w:24")
        r = inbattle(900 if foe else 500)
        if r: d["b"] = r; o.append(d)
    return o
def foe(chs):
    o = []
    for t in chs:
        load("turn2" if t == 1 else "c%02x" % t); go("b:4 w:60")
        for i in range(32):
            if unit(i)[1] != 255: setu(i, hp=52, mhp=52)
        for _ in range(4):
            d = dump(); t0 = turn(); d["bat"] = []; f = [(x, y) for y in range(1, d["h"]) for x in range(1, 30) if w(MP + (y * 32 + x) * 2) < 0x400 and abs(x - cur()[0]) + abs(y - cur()[1]) < 6]
            if not f: break
            endturn(*f[0]); MARK()
            for i in range(900):
                n.run(8)
                if i % 4 == 0: n.press("b", 2, 1)
                if b(0x6000007) == 28 and b(0x7E0769) != 0xEE: n.run(20); d["bat"].append({"v": n.peek(0x7E075D, 0x50).tolist()}); MARK()
                if turn() != t0 and b(0x7E07D3) == 0: break
            else: break
            o.append(d); go("b:4 w:60")
    return o
if __name__ == "__main__":
    k = sys.argv[1]; banks(); r = reach() if k == "reach" else fight(int(sys.argv[2]) if len(sys.argv) > 2 else 300) if k == "fight" else foe([int(v, 16) for v in sys.argv[2:]] or [1, 6, 8, 9, 0xB, 0xD, 0xE, 0x10, 0x16, 0x17, 0x1A, 0x1C, 0x20])
    json.dump(r, open(os.path.join(C, "v_%s.json" % k), "w")); subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify.cjs"), C, k])
