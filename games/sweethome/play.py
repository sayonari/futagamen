"""本物のゲームと下画面を，コマ数をそろえてつなぎ，場面ごとの上下の写真を撮る（先に tools/build.py sweethome と states.py）．  python3 games/sweethome/play.py [en] [a b c …]"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "pacman"), H]
from rig import *
import sim
class R2(Rig):
    """sim.Sim と同じ部屋うつりなどを，Rig のコアで使う"""
    def m(s, a, n=1): b = s.n.peek(a, n); return int(b[0]) if n == 1 else b.tobytes()
    def w(s, k): s.run(k); return s
    warp = sim.Sim.warp; pos = sim.Sim.pos
    # ---- 自動で遊ぶ：下画面の道あんないの言うとおりに歩く ----
    pick = 0
    DIR = {(1, 0): "right", (-1, 0): "left", (0, 1): "down", (0, -1): "up"}
    def mode(s): return s.m(0x51)
    def talk(s, lim=60):
        """窓が閉じて歩けるようになるまで A で送る．戦いなら戦う"""
        for _ in range(lim):
            k = s.mode()
            if k == 0x0A: s.fight(); continue
            if k == 3: s.falling(); continue
            if k == 2 and not s.m(0xC8) and not s.m(0xB8) and not s.m(0x30D): return True
            if k == 4 and not s.m(0xC8) and not s.m(0xB8): s.press("b", 5, 20); continue
            s.press("a", 5, 20)
        return False
    def menu(s, i):
        for _ in range(8):
            s.press("a", 5, 24)
            if s.mode() == 4: break
        for _ in range(20):      # カーソルを $89 で確かめてから きめる（ずれると ほかの人に こうたいしてしまう）
            if s.mode() != 4 or s.m(0xC8): break
            if s.m(0x89) == i: s.run(6)
            if s.m(0x89) == i: break
            s.press("down" if s.m(0x89) < i else "up", 4, 10)
        if s.mode() == 4: s.press("a", 5, 30)
    def slot(s, ids):
        """いまの組の中で，その道具を持つ枠（何人め, 何番め）"""
        g = [s.m(0x6179)] + [k for k in s.dbg()["group"] if k != s.m(0x6179)]; c = s.m(0x6179); g = [c]; a = s.m(0x616A + c)
        if a in (1, 2): g.append(s.m(0x616F + c))
        if a == 2: g.append(s.m(0x6174 + c))
        for i, k in enumerate(g):
            for j, b in enumerate((0x6255, 0x625A, 0x625F, 0x6264)):
                if s.m(b + k) in ids: return i, j
        return None
    def cursor(s, i, j):
        for _ in range(i): s.press("right", 5, 10)
        for _ in range(j): s.press("down", 5, 10)
    def rows(s, i, j, n=4):
        """空の枠は飛ばされるので，カーソルの行き先を $89 で確かめながら合わせる"""
        want = i * n + j
        for _ in range(12):
            if s.m(0x89) == want:
                s.run(10)
                if s.m(0x89) == want: return True
            c, r = divmod(s.m(0x89), n); s.press("right" if c < i else "left" if c > i else "down" if r < j else "up", 3, 14)
        return False
    def use(s, *ids):
        q = s.slot(ids)
        if not q: return False
        s.menu(1); s.run(20); ok = s.rows(*q)
        if not ok: s.press("b", 5, 20); s.press("b", 5, 20); s.talk(); return False
        s.press("a", 5, 30); s.press("a", 5, 40); s.talk(); return ok
    def take(s, i, j):
        """正面の床の道具を，何人めの何番めの枠と こうかんする"""
        s.menu(1); s.run(20); s.rows(i, j); s.press("a", 5, 30); s.press("down", 5, 10); s.press("a", 5, 40); s.talk()
    def give(s, i, j, k, l):
        """組の中で，i 人めの j 番めと k 人めの l 番めを こうかんする"""
        s.menu(1); s.run(20); s.rows(i, j); s.press("a", 5, 30); s.press("down", 5, 10); s.press("a", 5, 40); s.run(20); s.rows(k, l); s.press("a", 5, 40); s.talk(); s.run(12)
    def split(s):
        """いまの人だけ 組から はなれる（なかま．前に人がいない時）"""
        s.menu(3); s.talk(); s.run(20); s.team = s.dbg()["group"]; return len(s.team) == 1
    def look(s): s.menu(4); s.run(30); s.talk()
    def turn(s, d): s.hold(d); s.run(3); s.n.pad = 0; s.run(14)
    def step(s, d, lim=40):
        a = s.pos(); s.hold(d)
        for _ in range(lim):
            s.run(2)
            if s.pos() != a or s.mode() != 2 or s.m(0xC8): break
        s.n.pad = 0
        for _ in range(12):
            if s.m(0x5E6 + s.m(0x6179)) >= 128: break
            s.run(1)
        return s.pos() != a
    def fight(s, n=400):
        s.fights = getattr(s, "fights", 0) + 1
        if getattr(s, "log_fight", 1): print("  戦い", s.js("(SH.foe[%d]||[])[0]" % s.m(0x624E)), s.pos(), s.dbg()["group"], flush=True)
        for _ in range(n * 3):      # 心が残っている間は「こころ」で早く終わらせる（毒やのろいを うけにくい）
            if s.mode() != 0x0A: return
            c = s.m(0x6179)
            if s.m(0x6E8) == 1 and s.m(0x6EA) == 3 and s.m(0x88) and s.js("(a=>a.mp-SH.pray[1][a.lv-1])(CO.who(%d))" % c) > 1:  # 足りない量は えらべず，棒が止まったままになる
                for j in range(12):
                    if s.m(0x89) == 3: s.run(4)
                    if s.m(0x89) == 3: break
                    s.press(("up", "right")[j % 2], 3, 9)
                if s.m(0x89) != 3: s.press("a", 5, 10); continue
                s.press("a", 4, 4)
                for _ in range(300):
                    s.run(1)
                    if s.m(0x6D8) >= 100 or s.mode() != 0x0A: break
                s.press("a", 4, 12); continue
            s.press("a", 5, 10)
    def asking(s): return s.mode() == 0x0A and s.m(0x6E8) == 1 and s.m(0x6EA) == 3 and s.m(0x88) != 0
    def command(s, k, item=None, lo=112):
        """戦いの命令を1人分えらぶ：0 たたかう 1 どうぐ（item＝道具の番号） 2 よぶ 3 こころ 4 にげる．こころは 棒が長い時に押す"""
        c = s.m(0x6179); ks = {0: ("up", "left"), 1: ("up", "up", "down"), 2: ("down", "left"), 3: ("up", "right"), 4: ("down", "right")}[k]
        for j in range(40):
            if s.m(0x89) == k: s.run(6)
            if s.m(0x89) == k: break
            s.press(ks[j % len(ks)], 3, 9)
        s.press("a", 4, 8)
        if k == 1:
            s.run(30); want = [s.m(b + c) for b in (0x6255, 0x625A, 0x625F, 0x6264)].index(item)
            for _ in range(20):
                v = s.m(0x89)
                if v == want: s.run(6)
                if s.m(0x89) == want: break
                s.press("down" if v < want else "up", 3, 9)
            s.press("a", 4, 10)
        if k == 3:
            for _ in range(300):
                s.run(1)
                if s.m(0x6D8) >= lo: break
            s.press("a", 4, 10)
        return c
    def turn_of(s, *cmds, lim=900):
        """1番分：命令を順に入れて，つぎの番（または戦いの終わり）まで送る．出た文の番地を返す"""
        seen = []
        for q in cmds:
            for _ in range(200):
                if s.asking() or s.mode() != 0x0A: break
                s.run(4)
            if s.mode() != 0x0A: break
            s.command(*q)
        for _ in range(lim):
            if s.asking() or s.mode() != 0x0A: break
            t = s.m(0xCC) | s.m(0xCD) << 8
            if s.m(0xC8) and (not seen or seen[-1] != t): seen.append(t)
            s.press("a", 3, 7)
        return seen
    def falling(s):
        if 0x20 <= s.m(0x4A) <= 0x25: s.press("down", 4, 4); s.press("a", 5, 20)
        else: s.press("b", 5, 20); s.press("a", 5, 10)
    def kind(s, c): return s.js("CO.kindAt(%d,%d,%d)" % tuple(c))
    def ride(s, lim=900):
        """流れ：下画面の線のとおりに，1コマずつ 上下を入れて 岸に上がるまで乗る"""
        P = [tuple(c) for c in s.js("DS.path()")]; k = P.index(tuple(s.pos())) if tuple(s.pos()) in P else 0; n = k
        while n + 1 < len(P) and (s.kind(P[n + 1]) == 0x1A or n == k): n += 1
        P = P[k:n + 2]; wet = 0
        for _ in range(lim):
            p = tuple(s.pos())
            if s.mode() != 2: break
            f = s.kind(p) == 0x1A; wet |= f
            if wet and not f: break
            i = next((q for q in range(len(P)) if P[q] == p), None)
            if i is None: i = next((q for q in range(len(P)) if P[q][1] == p[1]), None)
            if i is None or i + 1 >= len(P): break
            dx, dy = P[i + 1][1] - p[1], P[i + 1][2] - p[2]; s.n.pad = 0
            if dy < 0: s.n.hold("up")
            elif dy > 0: s.n.hold("down")
            elif not f: s.n.hold("right" if dx > 0 else "left")
            s.run(1)
        s.n.pad = 0
        for _ in range(12):
            if s.m(0x5E6 + s.m(0x6179)) >= 128: break
            s.run(1)
    def dash(s, goal, lim=3000):
        """止まらずに走る（影に追われる所）．下画面の線を 1コマずつ なぞる．同じ部屋の中だけ"""
        s.page.evaluate("g=>DS.goal(g)", goal); s.run(12); P = [tuple(c) for c in s.js("DS.path()")]; rm = s.pos()[0]
        for k in range(lim):
            p = tuple(s.pos())
            if s.mode() != 2 or p[0] != rm: break
            if not P: break
            if p == P[-1]: s.n.pad = 0; s.run(6); return True
            i = P.index(p) if p in P else -1
            if i < 0: s.n.pad = 0; s.run(10); P = [tuple(c) for c in s.js("DS.path()")]; continue
            d = s.DIR.get((P[i + 1][1] - p[1], P[i + 1][2] - p[2])); s.n.pad = 0; s.n.hold(d) if d else None; s.run(1)
        s.n.pad = 0; return False
    def go(s, goal, lim=900, log=True):
        """goal＝下画面に渡す行き先（setGoal と同じ形）．着いたら True"""
        s.js("g=>DS.goal(g)", goal) if False else s.page.evaluate("g=>DS.goal(g)", goal); s.run(12); stuck = 0
        for k in range(lim):
            if s.mode() != 2 or s.m(0xC8): s.talk(); s.run(8)
            s.care(getattr(s, "rate", .3)); d = s.dbg(); T = getattr(s, "team", None)
            if T and d["group"] and len(d["group"]) < len(T) and s.mode() == 2 and not getattr(s, "busy", 0) and s.pick < 4:      # はぐれた人を むかえに行く
                s.busy = 1; s.pick += 1; print("  はぐれた", d["group"], T, s.pos(), s.st(), flush=True)
                for i in T:
                    if i not in s.dbg()["group"] and s.js("CO.who(%d).hp" % i) > 0: ok = s.join(i); print("  むかえ", i, ok, s.pos(), flush=True); s.pick = s.pick if ok else 9
                s.busy = 0; s.page.evaluate("g=>DS.goal(g)", goal); s.run(12); d = s.dbg()
            if s.pick >= 9 and not getattr(s, "busy", 0): return False
            if not d["goal"] or d["route"] is None: s.run(12); d = s.dbg()
            if d["route"] is None: print("  道なし", d["pos"], d["goal"]); return False
            if d["route"] <= 0: return True
            a, b = d["next"][0], d["next"][1]; P = tuple(s.pos())
            if tuple(a) != P: s.run(8); stuck += 1; 
            if stuck > 40: print("  進めない", P, d["next"], d["need"][:2]); return False
            n = d["need"][0] if d["need"] else None
            if n and n[0] == "post" and a[0] == b[0] and abs(a[1] - b[1]) + abs(a[2] - b[2]) > 1:      # くいへ ロープ・ボーガン
                dr = s.DIR[((b[1] > a[1]) - (b[1] < a[1]), (b[2] > a[2]) - (b[2] < a[2]))]; s.turn(dr); u = s.use(*n[1]); s.run(150); log and print("  わたる", n[1], a, "→", s.pos(), u)
                if not u or tuple(s.pos()) == P: stuck += 10
                continue
            if a[0] == b[0] and (s.kind(b) == 0x1A or s.kind(a) == 0x1A) and s.js("CO.flow(%d)" % a[0]): s.ride(); continue
            if a[0] != b[0] or abs(a[1] - b[1]) + abs(a[2] - b[2]) != 1:      # 出入り口：いちばん近い出入り口のマスへ踏みこむ
                e = [q for q in s.page.evaluate("r=>SH.room[r].e", a[0]) if q[2] == b[0] and q[3] == b[1] and q[4] == b[2]]
                if e: b = [a[0], min(e, key=lambda q: abs(q[0] - a[1]) + abs(q[1] - a[2]))[0], min(e, key=lambda q: abs(q[0] - a[1]) + abs(q[1] - a[2]))[1]]
            dr = s.DIR.get((b[1] - a[1], b[2] - a[2]))
            n = d["need"][0] if d["need"] else None
            if n and n[1] and n[2] == [b[0], b[1], b[2]] and not (n[0] == "slide" and not s.slot(n[1])):      # ピッケルが無い時は 流される床でも そのまま歩いてみる
                if n[0] not in ("wear", "slide"): s.turn(dr)
                if tuple(s.pos()) != P: continue
                u = s.use(*n[1]) or s.slot(n[1]) and tuple(s.pos()) == P and (s.run(40) or s.use(*n[1])); log and print("  使う", n[0], n[1], n[2], "→", u)
                if not u: return False
                s.run(20)
            if dr is None and list(a) == list(b):      # 入ってきた出入り口の上にいる：いちど はなれてから 踏みなおす
                if any(s.step(k) for k in ("down", "up", "left", "right")): stuck += 1; continue
            if dr is None: print("  向き不明", a, b); return False
            if not s.step(dr): stuck += 1; s.run(6)
            else: stuck = max(0, stuck - 1)
            if s.pos()[0] != P[0]: s.run(60)
        return False
    # 交代・さそう・床の道具を取る（下画面の道あんないで近づく）
    def swap(s, i):
        if s.m(0x6179) == i: return
        c = s.m(0x6179); L = [k for k in range(5) if k != c and not s.m(0x6296 + k)]; s.menu(0); s.run(20)
        for _ in range(L.index(i)): s.press("down", 5, 10)
        s.press("a", 5, 40); s.run(160); s.talk(); return s.m(0x6179) == i
    def facing(s, p): a = s.pos(); return s.DIR.get((p[1] - a[1], p[2] - a[2]))
    def join(s, i):
        ok = s.go({"k": "who", "i": i}); d = s.facing(s.js("CO.who(%d).pos" % i)); s.turn(d) if d else 0; s.menu(3); s.talk(); return i in s.dbg()["group"]
    def gather(s, *ids):
        """はぐれた人を ひとりずつ さそう"""
        s.team = None
        for _ in range(6):
            for i in ids:
                if i not in s.dbg()["group"]: s.join(i)
        s.team = s.dbg()["group"]; return all(i in s.team for i in ids)
    def fetch(s, iid, i=0, j=1, k=None, p=None):
        """床の道具 iid を取って i 人めの j 番めに（p＝人の番号でもよい．はぐれて さそいなおすと 並びが変わるため）"""
        g = {"k": "item", "id": iid}; k is None or g.update(n=k); q = [v for v in s.js("CO.items().filter(q=>q.id===%d&&q.who===undefined)" % iid) if k is None or v["k"] == k]
        if not q: print("  床に無い", iid); return False
        for _ in range(3):      # 着いた所で話が始まり，動かされることがある
            if not s.go(g): return False
            if any(v["r"] == s.pos()[0] and s.facing([v["r"], v["x"], v["y"]]) for v in q): break
            s.run(30); s.talk()
        d = next((s.facing([v["r"], v["x"], v["y"]]) for v in q if v["r"] == s.pos()[0] and s.facing([v["r"], v["x"], v["y"]])), None); s.turn(d) if d else 0; c = s.m(0x6179); q = [c] + [s.m(b + c) for b in (0x616F, 0x6174)]; i = q.index(p) if p is not None and p in q else i; s.take(i, j); s.run(12); return s.slot([iid]) is not None
    def at(s, r, x, y): return s.go({"k": "at", "p": [r, x, y], "label": "そこ"})
    def face_to(s, r, x, y): ok = s.at(r, x, y); d = s.facing([r, x, y]); d and s.turn(d); return ok
    def st(s): return [(q["hp"], q["lv"], q["st"]) for q in (s.js("CO.who(%d)" % i) for i in range(5))]
    def info(s, t): print(t, s.pos(), s.dbg()["step"], s.st(), "戦い", getattr(s, "fights", 0), flush=True)
    def care(s, rate=.4):
        """組のだれかの体力が少なければ くすりびん"""
        g = s.dbg()["group"]; w = [s.js("CO.who(%d)" % i) for i in g]
        if any(0 < q["hp"] < q["mx"] * rate for q in w) and s.slot([50]) and s.mode() == 2: print("  くすりびん", [q["hp"] for q in w]); s.use(50); return True
    def alive(s): return all(q[0] > 0 for q in s.st())
    def cure(s):
        g = s.dbg()["group"]
        if any(s.js("CO.who(%d).st" % i) for i in g) and s.slot([4, 9]): s.use(4, 9); return True
    def train(s, lv, a, b, lim=120):
        """a と b の間を行き来して，先頭の人がレベル lv になるまで戦う"""
        for k in range(lim):
            if min(s.js("CO.who(%d).lv" % i) for i in s.dbg()["group"]) >= lv: return True
            s.at(*(a if k % 2 else b)); s.cure()
            if not s.alive(): return False
        return False
    def stage(s, name, fn, tries=6, start=None):
        """だれかが倒れたら，前の記録からやり直す（くじが変わるよう，待つコマ数を変える）"""
        from_ = start
        for k in range(tries):
            s.load(from_); s.busy = 0; s.pick = 0; s.run(10 + k * 17); s.team = s.dbg()["group"]; ok = fn(s)
            if ok and s.alive() and s.mode() == 2: s.save(name); s.info("○ " + name); return True
            print("  やり直し", name, k, ok, s.st(), flush=True)
        return False
    def boost(s, lv):
        """試験を早く進めるため，5人のレベルと体力を足す（手を加えた状態になる）"""
        D = s.js("({hp:SH.hp,pm:SH.pm,ex:SH.ex,pu:SH.pray[1]})")
        for i in range(5):
            hp = [150, 100, 120, 100, 100][i] + sum(D["hp"][1:lv]) - 1; mp = D["pm"][lv - 1] - 1; ex = sum(D["ex"][:lv - 1]); nx = sum(D["ex"][:lv])
            for a, v in ((0x61A8, lv - 1), (0x61BC, D["pu"][lv - 1] - 1), (0x6180, 0)): s.n.wpoke(a + i, v)
            for lo, hi, v in ((0x6194, 0x6199, hp), (0x619E, 0x61A3, hp), (0x61C6, 0x61CB, mp), (0x61B2, 0x61B7, mp), (0x61DA, 0x61DF, ex), (0x61D0, 0x61D5, nx)): s.n.wpoke(lo + i, v & 255); s.n.wpoke(hi + i, v >> 8)
            s.n.wpoke(0x6296 + i, 0)
        for k in range(32):      # わたした板を 割れなくする
            if 0 < s.m(0x654A + k) < 16: s.n.wpoke(0x654A + k, 0x7F)
        s.run(12)
    def room_for(s):
        """いまの組の空いている枠（何人め, 何番め）"""
        c = s.m(0x6179); g = [c]; a = s.m(0x616A + c)
        if a in (1, 2): g.append(s.m(0x616F + c))
        if a == 2: g.append(s.m(0x6174 + c))
        for i, k in enumerate(g):
            for j, b in ((1, 0x625A), (2, 0x625F)):
                if not s.m(b + k): return i, j
        return None
    def get(s, iid, k=None, over=None):
        q = s.room_for() or over
        if s.slot([iid]) and iid not in (11, 21, 36, 49, 50): return True
        return q and s.fetch(iid, *q, k=k)
    def pray_at(s, r, x, y, item=None, bar=.95):
        """大写しの仕掛けで，道具を使ってから いのる"""
        s.face_to(r, x, y); s.menu(4); s.run(60)
    # 大写しの窓：0 しらべる 1 もどる 2 どうぐ 3 こころ（たて・よこの順）
    def cu_wait(s, n=60):
        for _ in range(n):
            if s.mode() != 3: return False
            if s.m(0x54) == 1 and s.m(0x88): return True
            s.press("a", 5, 14)
        return False
    def cu(s, k):
        if not s.cu_wait(): return False
        for _ in range(8):
            c = s.m(0x89)
            if c == k: break
            s.press("right" if (k >> 1) > (c >> 1) else "left" if (k >> 1) < (c >> 1) else "down" if k > c else "up", 5, 10)
        s.press("a", 5, 30); return True
    def cu_use(s, *ids):
        q = s.slot(ids)
        if not q or not s.cu(2): return False
        s.run(20); s.rows(*q, 3); s.press("a", 5, 30); s.cu_wait(); return True
    def cu_pray(s, lo=100, hi=118):
        """バー（$06D8）が lo〜hi に来た時に押す．使った量を返す"""
        if not s.cu(3): return None
        for _ in range(900):
            s.run(1)
            if lo <= s.m(0x6D8) <= hi: break
            if s.mode() != 3: return None
        s.hold("a"); s.run(3); s.n.pad = 0; s.run(4); v = s.m(0x6DA); s.run(20); return v, s.m(0x6247 + s.m(0x6179)) + 1
    def border(s, need, ok, after=None):
        """仕掛けの窓から，こころのちからを need−1 と need だけ こめて，開くかを見る．棒は 1コマに 8 ずつ動くので，ちょうどの量は レベル（いちどに使える量）を変えて作る．
        → {量: 結果}．need を こめた後の状態で終わる（レベルは もとに もどす）"""
        st = s.n.save_state(); out = {}; c = s.m(0x6179); P = s.js("SH.pray[1]"); S = {}
        for w in range(6, 21):      # 待つコマ数 → 棒の強さ
            s.n.load_state(st); s.feed(); s.cu(3); s.run(w); s.hold("a"); s.run(3); s.n.pad = 0; s.run(4); S[w] = s.m(0x6DA)
        for want in (need - 1, need):
            out[want] = None
            for lv, w in [(l, w) for l in range(20) for w in S if (P[l] * S[w] >> 7) + 1 == want]:
                s.n.load_state(st); s.feed(); old = s.m(0x61A8 + c), s.m(0x61BC + c); s.n.wpoke(0x61A8 + c, lv); s.n.wpoke(0x61BC + c, P[lv] - 1)
                s.cu(3); s.run(w); s.hold("a"); s.run(3); s.n.pad = 0; s.run(4); v = s.m(0x6247 + c) + 1
                if v != want: continue
                s.run(20); s.cu_wait(40); after and after(); s.run(20); out[want] = bool(ok()); s.n.wpoke(0x61A8 + c, old[0]); s.n.wpoke(0x61BC + c, old[1]); break
        print("  要る心", need, out, flush=True); return out
    def encounter(s, e, wait=560):
        """敵 e と戦う（番号を書いて，戦いの始まりから先はゲームにまかせる）"""
        for a, v in ((0x624E, e),): s.n.wpoke(a, v)
        for a, v in ((0x6EF, [1, 1][0]), (0x53, 0), (0x52, 0), (0x51, 0x0A)): s.n.poke(a, v)
        s.run(wait); return s.mode() == 0x0A
