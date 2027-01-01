"""下画面の表示を，本物のゲームと照らす（先に tools/build.py sweethome と，play で作った記録 start・p1・n7 が要る）
  python3 games/sweethome/verify.py map     全部の部屋の絵を，ゲームの画面の並び（名前表）と1マスずつ比べる
  python3 games/sweethome/verify.py item    床の道具：全部の部屋に入って，置かれている物と場所を比べる．取る・置く・取りかえる・使ってなくなる，のあとも比べる
  python3 games/sweethome/verify.py walk    別々の場所へ，下画面の道あんないのとおりに歩かせて着くか
  python3 games/sweethome/verify.py step    手引き：印を順に立てて，段が正しい順に切りかわるか，行き先への道が引けるか
  python3 games/sweethome/verify.py cast    「倒れる人が出る割合」を，終わりまで戦わせて比べる"""
import random, sys
from play import *


def maps():
    import numpy as np, romdata, gamelib
    R = romdata.Rom(gamelib.prg(gamelib.rom_bytes(gamelib.game("sweethome")))); from sim import Sim; s = Sim("start"); tot = same = skip = 0; rooms = 0; ng = {}; bad = []
    for r in sorted(int(k) for k in __import__("json").load(open(os.path.join(H, "layout.json")))["room"]):
        W, Ht = R.size(r); C = R.cells(r); t0 = c0 = 0
        for sy in range(Ht):
            for sx in range(W):
                s.load("start"); s.n.wpoke(0x6104, 1)
                for a in range(0x6312, 0x6320): s.n.wpoke(a, 0xFF)          # 1回だけ出る知らせの文を，出したあとにする
                s.warp(r, min(sx * 16 + 8, W * 16 - 8), sy * 16 + 7, wait=150)
                X = s.m(0xAB) * 256 + s.m(0xAC); Y = s.m(0xAE) * 256 + s.m(0xAF); nt = s.n.vpeek(0x2000, 0x800); fl = [s.m(0x62C2 + k) for k in range(56)]
                win = s.m(0xC8) | s.m(0xB8) | s.m(0x88)
                for ty in range(15):
                    for tx in range(1, 15):
                        cx, cy = (X >> 4) + tx, (Y >> 4) + ty
                        if cx >= W * 16 or cy >= Ht * 16: continue
                        n = int(C[cy, cx]); b = R.bit(n); n = n + 0x1C0 if b >= 0 and fl[b >> 3] >> (b & 7) & 1 else n; t, a = R.meta(n); base = (cx * 16 >> 8 & 1) * 0x400; col = (cx * 16 & 255) >> 3; row = (cy * 16 % 240) >> 3; o = base + row * 32 + col; got = (int(nt[o]), int(nt[o + 32]), int(nt[o + 1]), int(nt[o + 33]))
                        if win and 3 <= tx <= 12 and 9 <= ty <= 13: skip += 1; continue      # 文の窓（横10×縦5マス）に かくれた所は くらべない
                        at = int(nt[base + 0x3C0 + (row >> 2) * 8 + (col >> 2)]) >> ((row & 2) * 2 + (col & 2)) & 3; ok = got == tuple((t + i) & 255 for i in range(4)) and at == a >> 6; t0 += 1; c0 += ok
                        if not ok and len(bad) < 400: bad.append((r, tx, ty, win))
        tot += t0; same += c0; rooms += 1
        if c0 < t0: ng["%02X" % r] = (t0 - c0, t0)
    print("部屋 %d，比べたマス %d，一致 %d（%.2f%%）" % (rooms, tot, same, 100 * same / tot), "ちがい", ng, "文の窓で くらべなかったマス", skip, sorted(set(q[1:] for q in bad))[:60])


def live(r):
    """いまの部屋に ゲームが実際に置いている道具（場所つき）"""
    o = []
    for k in range(6, 27):
        if r.m(0x400 + k) and r.m(0x41B + k) == 0x10 and r.m(0x5E6 + k): x = r.m(0x451 + k) << 8 | r.m(0x46C + k); y = r.m(0x4A2 + k) << 8 | r.m(0x4BD + k); o.append((r.m(0x5E6 + k) & 127, x >> 4, y >> 4))
    return sorted(o)


def shown(r, room): return sorted((q["id"], q["x"], q["y"]) for q in r.js("CO.items().filter(q=>q.who===undefined&&!q.set&&!q.hid&&q.r===%d)" % room))


def items():
    r = R2("sweethome", "lang=ja"); n = ok = 0; rooms = sorted({f[0] for f in (r.load("start") or r.js("SH.floor"))})
    for q in rooms:
        r.load("start"); r.n.wpoke(0x6104, 1); f = [v for v in r.js("SH.floor") if v[0] == q]; x = r.js("SH.room[%d].e[0]" % q); r.warp(q, x[0], x[1] + (1 if x[1] < 4 else -1), wait=150); r.run(30); a, b = live(r), shown(r, q); hid = [v for v in f if v[4]]; n += len(f); ok += len(set(a) & set(b)) + (len(hid) if len(b) + len(hid) == len(f) else 0) if a == b else 0
        if hid: print("  %02X 仕掛けを とくまで 出ない品" % q, [r.js("SH.item[%d]" % v[3]) for v in hid])
        if a != b: print("ちがい %02X" % q, a, b)
    print("床の道具：%d こ のうち 場所まで一致 %d" % (n, ok))
    # 取る・取りかえる・わたす・使う・板 のあと．部屋を出て入りなおしても くらべる
    t = g = 0; rnd = random.Random(3); r.load("p1"); r.run(20); r.boost(9)
    def check(what):
        nonlocal t, g; r.run(12); rm = r.pos()[0]; a, b = live(r), shown(r, rm); inv = sorted(v for i in range(5) for v in r.js("CO.who(%d).slot" % i) if v); all_ = r.js("CO.items().length"); raw = sorted(v for i in range(20) for v in [r.m(0x6255 + i)] if v); t += 1; good = a == b and inv == raw; g += good; print("  %-26s %s 床 %s 手もと %s 全部で %d" % (what, "○" if good else "×", b, inv, all_), flush=True)
    r.at(0x1F, 8, 8); check("一郎の部屋に入る"); r.fetch(50, 0, 1); check("くすりびんを取る"); r.fetch(38, 0, 1); check("ローソクと取りかえる"); r.fetch(50, 1, 1); check("あすかが くすりびん"); r.fetch(0x34, 0, 3); check("ナイフ（武器の枠）")
    r.menu(1); r.run(20); r.rows(0, 1); r.press("a", 5, 30); r.press("down", 5, 10); r.press("a", 5, 40); check("同じ組で こうかん（途中）"); r.press("right", 5, 12); r.press("a", 5, 40); r.talk(); check("同じ組で わたす")
    r.at(0, 32, 41); check("大広間へ出る"); r.at(0x1F, 8, 8); check("もどって 置いた物を見る"); r.use(50); check("くすりびんを使って なくなる"); r.at(0x20, 22, 9); r.fetch(11, 1, 1); check("板を取る"); r.at(0, 36, 33); r.face_to(0, 36, 32) if 0 else None
    r.go({"k": "at", "p": [0, 36, 30], "label": "むこう"}); check("板を わたして こえる"); w = r.js("CO.items().filter(q=>q.set)"); print("  わたした板", w); d = [v for v in w if v["r"] == 0][0]; r.at(0, d["x"], d["y"] - 1); print("  いる所", r.pos()); [r.n.poke(a + r.m(0x6179), 2) for a in (0x55F, 0x595)]; r.take(1, 1); check("わたした板を 拾いなおす（向きだけ書きかえ）"); print("  わたした板", r.js("CO.items().filter(q=>q.set)"))
    r.encounter(3); r.talk(); check("戦いのあと")
    print("操作のあと：%d 回のうち 一致 %d" % (t, g)); print("誤り", r.errs); r.close()


def steps():
    r = R2("sweethome", "lang=ja"); r.load("p1"); r.run(20); r.js("for(const k in SHT.log)delete SHT.log[k]"); ids = r.js("SHT.step.map(s=>s.id)"); bit = lambda n: (0x62C2 + (n >> 3), 1 << (n & 7)); flag = lambda n: (0x6302 + (n >> 3), 1 << (n & 7)); shut = lambda n: (0x6332 + (n >> 3), 1 << (n & 7))
    def orr(q): r.n.wpoke(q[0], r.m(q[0]) | q[1])
    def hold(i): r.n.wpoke([0x625A, 0x625B, 0x625C, 0x625D, 0x625E, 0x625F, 0x6260, 0x6261, 0x6262, 0x6263][hold.k % 10], i); hold.k += 1
    hold.k = 0
    def drop(i):
        for a in range(0x625A, 0x6264):
            if r.m(a) == i: r.n.wpoke(a, 0)
    DO = {"letter": lambda: r.js("SHT.log[0x55]=1"), "dining": lambda: orr(bit(359)), "hammer": lambda: hold(16), "dark": lambda: orr(bit(182)), "blue": lambda: hold(47), "shade": lambda: (orr(flag(3)), orr(bit(160))), "spear": lambda: orr((0x6104, 0x20)), "window": lambda: (orr((0x6107, 0x20)), orr(bit(154))), "gas": lambda: orr((0x6104, 1)), "rope": lambda: (hold(13), hold(39)), "ladder": lambda: (drop(39), r.n.wpoke(0x6149, 1)), "fountain": lambda: (orr(bit(140)), orr((0x6105, 0x80))), "pail": lambda: (r.n.wpoke(0x6127, 1), r.n.wpoke(0x65B7, 1)), "lake": lambda: hold(28), "yama": lambda: r.n.wpoke(0x6118, 4), "dogu": lambda: (r.n.wpoke(0x65B8, 1), hold(33)), "open": lambda: orr(bit(138)), "man": lambda: r.n.wpoke(0x614C, 1), "gem": lambda: orr(flag(51)), "coffin": lambda: hold(40), "read": lambda: (drop(40), r.n.wpoke(0x614D, 1)), "veranda": lambda: (hold(18), orr(bit(378))), "twokey": lambda: hold(26), "rings": lambda: (hold(25), hold(48)), "servant": lambda: (drop(25), drop(48), orr(shut(0x18))), "lady": lambda: orr(flag(43)), "gold": lambda: hold(27), "slide": lambda: (orr((0x6108, 0x80)), orr(bit(260))), "iron": lambda: hold(34), "candle3": lambda: (orr(flag(81)), orr(bit(375))), "four": lambda: [hold(i) for i in (33, 51, 45, 43)]}
    good = way = 0; rt = 0
    for k, i in enumerate(ids):
        r.run(40); now = r.js("SHT.now().id"); to = r.js("SHT.now().to()"); q = r.js("""(()=>{let t=SHT.now().to();if(!t)return null;let f=CO.route(CO.who(0).pos,CO.near(t[0],t[1],t[2]),[0,1,2,3,4],{here:1})||CO.route(CO.who(0).pos,CO.onto(t[0],t[1],t[2]),[0,1,2,3,4],{here:1});return f&&[f.path.length-1,f.need.map(n=>n.why).join()]})()"""); good += now == i; way += bool(q); print("%2d %-9s 表示 %-9s %s 行き先 %s %s 道 %s" % (k + 1, i, now, "○" if now == i else "×", r.js("SHT.room[%d]" % to[0]) if to else "—", to, q), flush=True)
        if i in DO: DO[i]()
    print("段 %d のうち 正しい順 %d，道が引けた %d" % (len(ids), good, way)); r.close()


def walk():
    r = R2("sweethome", "lang=ja"); rnd = random.Random(7); ok = n = 0; G = [("p1", 0x1F, 8, 8), ("p1", 0x20, 20, 8), ("m2", 0x31, 10, 24), ("m2", 0x1B, 6, 3), ("m4", 0x13, 11, 20), ("m7", 0x0F, 20, 12), ("m10", 0x01, 12, 20), ("m10", 0x0E, 9, 8), ("n1", 0x3B, 5, 11), ("n1", 0x35, 14, 8), ("n3", 0x38, 7, 7), ("n3", 0x3C, 6, 6), ("n4", 0x07, 8, 7), ("n7", 0x27, 10, 6), ("n2", 0x43, 8, 8), ("n2", 0x4E, 9, 15)]
    for st, a, x, y in G:
      for t in range(4):      # とちゅうの戦いで だれかが動けなくなったら，くじを変えて やりなおす
        r.load(st); r.run(20 + t * 13); r.boost(9); r.team = r.dbg()["group"]; r.pick = 0; p0 = r.pos(); r.page.evaluate("g=>DS.goal(g)", {"k": "at", "p": [a, x, y], "label": "そこ"}); r.run(12); L = r.dbg()["route"]; f = r.n.frames; q = r.go({"k": "at", "p": [a, x, y], "label": "そこ"}, lim=500); e = r.pos(); wall = not r.js("CO.walkable(CO.cell(%d,%d,%d))" % (a, x, y)); q = q and e[0] == a and abs(e[1] - x) + abs(e[2] - y) == (1 if wall else 0)      # 行き先が壁のマスなら，となりに立てば着いたことにする
        if not q and t < 3 and (not r.alive() or any(r.m(0x6296 + i) or r.m(0x6180 + i) for i in range(5)) or len(r.dbg()["group"]) < len(r.team)): print("  （戦いで 動けない人が出た．やりなおす）"); continue
        n += 1; ok += q; print("%s %s → %s（%s） はじめの表示 %s歩：%s" % (st, p0, r.js("SHT.room[%d]" % a), (x, y), L, "着いた" if q else "× " + str(r.pos())), flush=True); break
    print("道あんない %d 本のうち 着いた %d" % (n, ok)); r.close()


def cast(N=24, only=None):
    r = R2("sweethome", "lang=ja"); n = r.n
    for c, (lv, wp, e, hp) in enumerate(((2, (0x34, 0, 0), 3, 14), (2, (0, 0, 0), 1, 9), (3, (0x34, 0, 0), 4, 30), (6, (0x40, 0, 0), 9, 45), (8, (0x40, 0, 0), 12, 90), (9, (0x40, 0, 0), 13, 130))):
        if only is not None and c not in only: continue
        r.load("p1"); r.run(20); r.boost(lv)
        for i, v in zip((0, 3, 4), wp): n.wpoke(0x6264 + i, v); n.wpoke(0x6194 + i, (hp - 1) & 255); n.wpoke(0x6199 + i, hp - 1 >> 8)
        r.run(20); r.encounter(e); r.run(30); F = r.dbg()["fc"]; s0 = n.save_state(); down = 0; end = 0
        for k in range(N):
            n.load_state(s0); [n.run(1) for _ in range(k * 11 % 997 + 1)]; ph = k * 5 % 12; dead = False
            for j in range(26000):
                n.pad = 1 << 8 if (j + ph) % 12 < 4 else 0; n.run(1)
                if j % 30 == 0:
                    if any(r.m(0x6199 + i) >= 128 for i in (0, 3, 4)): dead = True; break
                    if r.m(0x51) != 0x0A or r.m(0x52) != 3: end += 1; break
            n.pad = 0; down += dead
        print("レベル%d 体力%d → %s　表示 %.0f%%（約%.1f回）／実際 %d回中 %d回 だれかが倒れた＝%.0f%%" % (lv, hp, r.js("SH.foe[%d][0]" % e), F["any"] * 100, F["turns"], N, down, 100 * down / N), flush=True)
    r.close()


def reads():
    """書き置きを しらべ，フレスコを写して，手帳の控えに入るかを数える（そばに部屋うつりして，命令はゲームの窓から）"""
    r = R2("sweethome", "lang=ja"); r.load("n7"); r.run(20)
    L = r.js("(()=>{let o=[];for(let k in SH.room)SH.room[k].o.forEach(e=>{if(e[5]&&['note','blood','paper'].includes(e[0]))o.push([+k,e[1],e[2],e[5]])});return o})()"); ok = 0
    for q in L:
        got = False
        for d, dx, dy in (("up", 0, 1), ("left", 1, 0), ("right", -1, 0), ("down", 0, -1)):
            x, y = q[1] + dx, q[2] + dy; r.load("n7"); r.n.wpoke(0x6104, 0x21); r.warp(q[0], x, y); r.run(20)
            if r.pos() != (q[0], x, y): continue
            r.turn(d); r.look(); r.run(10)
            if r.js("!!SHT.log[%d]" % q[3]): got = True; break
        ok += got; got or print("  書き置き ×", q, flush=True)
    print("書き置き %d/%d" % (ok, len(L)), flush=True); cam, vac = (r.js("SH.item.indexOf('%s')" % n) for n in ("ポラロイド", "ほうき")); ok = 0
    L = r.js("(()=>{let o=[];for(let k in SH.room)SH.room[k].f.forEach(e=>{if(e[0]>=0x30)o.push([+k,e[1],e[2],SH.fres[e[0]-0x30]])});return o})()")
    for q in L:
        got = False
        for dust in (0, 1):
            for dx, dy in ((0, 1), (0, 2), (1, 1), (1, 2), (-1, 1), (0, 0), (1, 0), (0, -1), (1, -1)):
                if got: break
                r.load("n7"); r.n.wpoke(0x6104, 0x21); c = r.m(0x6179); x, y = q[1] + dx, q[2] + dy
                for a, v in ((0x625A, cam), (0x625F, vac), (0x626E, 9), (0x6273, 9)): r.n.wpoke(a + c, v)
                r.warp(q[0], x, y); r.run(20)
                if r.pos() != (q[0], x, y): continue
                r.turn("down" if dy < 0 else "up"); r.menu(4); r.run(70)      # 下の壁の絵は 上から見る
                if r.mode() != 3: continue
                if dust: r.cu(2); r.run(20); r.rows(0, 2, 3); r.press("a", 5, 30); r.run(90); [r.press("a", 5, 40) for _ in range(3)]
                r.cu_use(cam); r.run(40)
                for _ in range(40):
                    if r.mode() != 3: break
                    r.press("a", 5, 45)
                r.run(40); got = bool(r.js("!!SHT.log[%d]" % q[3]))
        ok += got; got or print("  フレスコ ×", q, flush=True)
    print("フレスコ %d/%d" % (ok, len(L))); r.close()


def fall(N=50):
    """落ちてくる物：命令（0 ひだり 1 ふせる 2 みぎ 3 こころ）と 決めるまでの時間ごとに，当たった回数を数える．場面は 番号を書いて出す"""
    from sim import Sim; s = Sim(); hp = lambda: s.m(0x6194) | s.m(0x6199) << 8; rnd = random.Random(4)
    def one(k, delay, seed):
        s.load("m10"); s.w(seed); [s.n.poke(a, v) for a, v in ((0x4A, 0x20), (0x51, 3), (0x52, 0), (0x53, 0), (0x54, 0), (0x55, 0), (0x56, 0))]; s.w(160); s.p("a", 1)
        for _ in range(200):
            if s.m(0x88): break
            s.w(1)
        h = hp()
        for _ in range(14):
            c = s.m(0x89)
            if c == k: break
            s.p("right" if k >> 1 > c >> 1 else "left" if k >> 1 < c >> 1 else "down" if k > c else "up", 5, hold=3)
        while s.m(0x140) < delay and s.m(0x141) == 0: s.w(1)
        s.p("a", 4, hold=3)
        for i in range(700):
            s.w(2); i % 6 == 0 and s.p("a", 2, hold=2)
            if s.m(0x51) != 3: break
        return h - hp()
    for delay, name in ((0, "すぐ"), (90, "1.5秒"), (200, "3.3秒")):
        for k in range(4): R = [one(k, delay, rnd.randrange(1, 240)) for _ in range(N)]; print("落下物 %s 命令%d：%d回中 %d回 当たった（へった体力 %s）" % (name, k, N, sum(x > 0 for x in R), sorted(set(R))), flush=True)


if __name__ == "__main__":
    for a in sys.argv[1:]: {"map": maps, "item": items, "walk": walk, "step": steps, "cast": cast, "read": reads, "fall": fall}[a]()
