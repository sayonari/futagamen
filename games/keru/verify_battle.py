"""対戦の計算の確かめ．チンネンとの対戦で，距離・向き・ワザ・ちから・まもりを書きかえて A を押し，
 (1) ゲームが始めた動作（$35）と 下画面の「いま出るワザ」，(2) 当たったか・へった体力と 下画面の「とどく」・点数 を比べる
  python3 games/keru/verify_battle.py [回数]"""
import random
from keru_sim import *

N = int(sys.argv[1]) if len(sys.argv) > 1 else 200; random.seed(2)
s = Play(); s.quest(); s.enter(59, 7)
while s.sc != "battle": s.press("a", 4, 50)
s.run(150); st = s.n.save_state(); mv = [0, 0]; hit = [0, 0]; pt = [0, 0]; miss = []
for t in range(N):
    s.n.load_state(st); s.n.run(1); how = random.choice([0, 0, 1, 2]); P, Df = random.randrange(8), random.randrange(8)
    s.poke(0x3D, random.choice([0, random.randrange(256), 255]), random.choice([0, random.randrange(64), 63]), random.choice([random.randrange(256), 255])); s.poke(0x39, P << 5 | random.randrange(4)); s.poke(0x59, Df << 2); s.poke(0x4C, 200, 0); s.poke(0x6C, 0xE0, 3)
    ax = random.randint(80, 160); d = random.randint(-34, 64); fc = random.choice([0, 0x40]); bx = ax + d if fc else ax - d
    if not 45 <= bx <= 210: continue
    def foe():
        s.poke(0x53, bx); [s.poke(a, 0) for a in (0x55, 0x5C, 0x62, 0x14, 0x17)]; s.poke(0x58, 0x40 if bx < ax else 0); s.poke(0x5B, 0x40 if bx < ax else 0)
    dn = {1: ["up"], 2: ["down"]}.get(how, [])
    if dn: s.n.hold(*dn)
    for _ in range(4): s.poke(0x33, ax); s.poke(0x38, fc); s.poke(0x3B, fc); foe(); s.n.run(1)
    v = gamelib.read_all(s.n, PTS); v["ax"], v["bx"] = ax, bx; h = s.low.go({"v": v})["dbg"]["hit"][how]; s.poke(0x33, ax); s.n.hold("a", *dn); act = dmg = 0; hp = s.w(0x6C)
    for f in range(34):
        foe(); s.n.run(1); act = act or s.r(0x35)
        if f == 3: s.n.pad = 0
        if s.w(0x6C) < hp: dmg = hp - s.w(0x6C); break
    mv[act == h[0]] += 1
    if act != h[0]: miss.append((how, d, h[0], act)); continue
    if act in (2, 3, 5, 11, 13): continue             # 動きながら当てるワザは「とどく」の計算の対象にしていない
    if h[1] and not h[2]: continue                    # まもりで 0 点になる
    hit[(dmg > 0) == (h[1] > 0)] += 1
    if dmg and h[1]: pt[dmg == h[2]] += 1
print("出るワザ 一致 %d / %d" % (mv[1], sum(mv)), "ちがい（出し方，距離，計算，ゲーム）", miss[:8]); print("とどく 一致 %d / %d" % (hit[1], sum(hit))); print("点数 一致 %d / %d" % (pt[1], sum(pt)))
