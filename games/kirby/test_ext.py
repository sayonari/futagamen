"""自動試験（ext＝全メモリが読み書きできる環境）：本物のゲームと下画面のプログラムをつなぎ，ストックをタッチした瞬間に能力が替わる・しまえることを確かめる．
  python3 games/kirby/test_ext.py [idle|motion|door|damage|other …]     （先に capture_states.py，tools/build.py kirby）
・6 コマごとに値を渡し，下画面の書き込みは 0〜6 コマ遅らせて，1 回ぶんを同じコマに入れる
・「正しく替わった」＝能力・形・回数が合い，待機中の動きの処理（$6291/$627F）と，B を押したときのその移り変わりが，自然に取得したときと同じ
・どの場合も，持っている能力＋ストックの中身の合計が変わらない（二重に増えない・消えない）"""
import json, random, subprocess
from kb import *
import gamelib, shot as shotmod
G = gamelib.game(GID); PTSX = gamelib.points(G, ext=True)
nes = nes_at(); total = bad = 0
CNT = {6: 3, 0x13: 1, 0x14: 1}; FORM = {3: 3, 8: 4, 9: 5, 0x17: 0xD, 0xFF: 0}; NONE = 0xFF
STOCK = [a for a in range(0x18) if a != 0x0A]


def check(ok, msg):
    global total, bad
    total += 1
    if not ok: bad += 1; print("  NG", msg)
    return ok


def think(): return int(nes.peek(0x6291)[0]) << 8 | int(nes.peek(0x627F)[0])
def state(): r = nes.ram; return "能力 %02X 形 %X 回数 %d 動作 %X 旗 %02X 処理 %04X 部屋 %02X 体力 %d" % (r[0x5E3], r[0x5E0], r[0x598], r[0x5E1], r[0x5FB], think(), r[0x55E], r[0x597])


def btrace(n=260, hold=40):
    out = []
    for i in range(n):
        nes.pad = 0
        if i < hold: nes.hold("b")
        nes.run(1); p = think()
        if not out or out[-1] != p: out.append(p)
    nes.pad = 0; return out


ST = {}; REF = {}; IDLE = {}
def natural(a):
    """能力 a を自然な手順（敵を口に入れて飲み込む）で持った状態"""
    if a not in ST:
        load(nes, "mouthful"); nes.poke(0x5E8, CNT.get(a, 0)); nes.poke(0x5E2, a); nes.press("down", 5, 5); nes.run(400)
        ST[a] = nes.save_state(); IDLE[a] = think(); REF[a] = btrace()
    nes.load_state(ST[a]); nes.run(1)


class Link:
    def __init__(self, slots, delay=0, seed=1):
        self.store = {"kirby_ds": {"slots": slots, "seen": {}, "lv": 1, "put": 0, "out": 0, "rooms": {}, "cur": None}}
        self.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "?store=" + json.dumps(self.store), str(seed)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.p.stdout.readline().strip() == "ready"
        self.t = 0; self.delay = delay; self.q = []; self.log = []; self.dbg = None

    def ask(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline()); assert not r["err"], r["err"]
        self.dbg = r["dbg"]
        if r["w"]: self.q.append((self.t + self.delay, r["w"])); self.log.append(r["w"])

    def run(self, n, *b):
        for _ in range(n):
            if self.t % 6 == 0: self.ask({"v": gamelib.read_all(nes, PTSX)})
            for e in [e for e in self.q if e[0] <= self.t]: self.q.remove(e); gamelib.write_all(nes, e[1])
            nes.hold(*b); nes.run(1); self.t += 1
        nes.pad = 0

    def slot(self, i): self.ask({"tap": [54 + i * 105, 140]})
    def store_(self): self.ask({"tap": [279, 80]})
    def slots(self): return [s and s["a"] for s in self.dbg["slots"]]
    def close(self): self.p.stdin.close(); self.p.wait()


def S(a): return None if a is None else {"a": a, "c": CNT.get(a, 0)}
def bag(L): return sorted([a for a in L.slots() if a is not None] + ([int(nes.ram[0x5E3])] if nes.ram[0x5E3] != NONE else []))


def moves():
    """歩けて，跳べること（動けなくなっていないこと）"""
    d = 0; s = set()
    for b in ("right", "left"): f = nes.frame.copy(); nes.hold(b); nes.run(40); nes.pad = 0; nes.run(2); d = max(d, np.abs(nes.frame[:170].astype(int) - f[:170]).mean())      # 位置は画面の動きで見る
    nes.hold("a")
    for _ in range(16): nes.run(1); s.add(int(nes.ram[0x5E1]))
    nes.pad = 0; return d > 0.3 and len(s) > 1


def verify(L, a, tag, trace=True):
    r = nes.ram
    ok = r[0x5E3] == a and r[0x5E0] == FORM.get(a, 2) and r[0x598] == CNT.get(a, 0) and think() == IDLE[a]
    if ok and trace: t = btrace(); ok = t == REF[a]
    return check(ok, "%s → %02X：%s ストック %s「%s」" % (tag, a, state(), L.slots(), L.dbg["msg"]))


def idle():
    print("idle：立っているときに，持っている能力 7 通り × ストックの 23 種")
    for a in STOCK + [NONE]: natural(a)
    for src in (NONE, 0, 6, 3, 8, 9, 0x17):
        for a in STOCK:
            if a == src: continue
            natural(src); L = Link([S(a), None, S(0x0F)], delay=(a + src) % 7, seed=a + 1); L.run(13 + a % 6); L.slot(0); L.run(40)
            check(bag(L) == sorted([x for x in (a, src, 0x0F) if x != NONE]), "中身の合計 %02X→%02X %s" % (src, a, L.slots())); verify(L, a, "%02X" % src); L.close()
        if src == NONE: continue
        natural(src); L = Link([None, S(1), None], delay=2); L.run(20); L.store_(); L.run(40)
        check(L.slots() == [src, 1, None], "しまう %02X：%s" % (src, L.slots())); verify(L, NONE, "しまう %02X" % src); L.close()


MOTION = {"歩き": [("right", 14)], "走り": [("right", 4), ("", 4), ("right", 14)], "跳び始め": [("a", 4)], "跳び": [("a", 16)], "落下": [("a", 25), ("", 14)], "浮き": [("up", 45)], "息はき": [("up", 40), ("", 3), ("b", 6)],
          "しゃがみ": [("down", 12)], "スライディング": [("down", 12), ("down b", 8)], "技の出始め": [("b", 4)], "技の途中": [("b", 26)], "着地": [("a", 6), ("", 26)]}


def motion():
    print("motion：動いている最中・技の最中にタッチ（書く時機も 0〜6 コマずらす）")
    for a in (NONE, 0, 6, 3, 8, 9, 0x17, 0x13, 0x10, 7, 0x12): natural(a)
    for m, seq in MOTION.items():
        b0 = bad; n0 = total
        for k, (src, a) in enumerate([(s, t) for s in (NONE, 0, 6, 0x13, 0x10, 7, 0x12, 3, 8, 9, 0x17) for t in (0, 3, 8, 9, 0x17, 6, NONE) if s != t]):
            natural(src); L = Link([S(a) if a != NONE else None, None, None], delay=k % 7, seed=k + 1); L.run(12 + k % 6)
            for b, n in seq: L.run(n, *b.split())
            cnt = int(nes.ram[0x598]); L.slot(0) if a != NONE else L.store_(); L.run(6, *seq[-1][0].split()); L.run(90 if src not in (0x13, 6) or "技" not in m else 330)
            for _ in range(12):                                   # 浮いているときは浮いたまま替わるので，息をはいて降りてから見る
                if think() == IDLE[a] and nes.ram[0x5E1] == 0: break
                L.run(4, "b") if nes.ram[0x5E1] == 0x0D else None; L.run(60)
            used = src in CNT and "技" in m                        # 回数つきの技は，使い切ると消えるのが正しい
            r = nes.ram
            if a == NONE: ok = r[0x5E3] == NONE and think() == IDLE[NONE]
            else: ok = r[0x5E3] == a and r[0x5E0] == FORM.get(a, 2) and think() == IDLE[a]
            check(ok, "%s %02X→%02X %s ストック %s「%s」" % (m, src, a, state(), L.slots(), L.dbg["msg"]))
            if ok and not used: check(bag(L) == sorted(x for x in (src, a) if x != NONE), "%s %02X→%02X 中身の合計 %s" % (m, src, a, L.slots()))
            if ok and a != NONE and k % 4 == 0 and "技" not in m: t = btrace(); check(t == REF[a], "%s %02X→%02X B の動作 %s" % (m, src, a, [hex(x) for x in t[:6]]))
            L.close()
        print("  %s：%d 項目 NG %d" % (m, total - n0, bad - b0))


def door():
    print("door：扉に入る前後のいろいろな瞬間にタッチ（その場で替わるか，断るか．どちらでも壊れない）")
    for a in (NONE, 0, 3, 8): natural(a)
    for k, t in enumerate(range(0, 300, 5)):
        src, a = ((NONE, 3), (0, 8), (3, 0), (8, NONE))[k % 4]
        load(nes, "door11_0")
        if src != NONE:                                           # 部屋に入るとき渡す能力の口を使って，先に能力を持たせておく（その場で替える書き込みと同じもの）
            L = Link([S(src), None, None]); L.run(13); L.slot(0); L.run(40); L.close()
        r0 = room(nes); L = Link([S(a) if a != NONE else None, None, None], delay=k % 7, seed=k + 1); L.run(12)
        if t < 10: L.slot(0) if a != NONE else L.store_()
        L.run(4, "up")
        if t >= 10: L.run(t - 10); L.slot(0) if a != NONE else L.store_()
        L.run(420 - t); r = nes.ram; cur = int(r[0x5E3])
        check((room(nes) != r0 or t < 20) and cur in (src, a) and think() == IDLE[cur] and bag(L) == sorted(x for x in (src, a) if x != NONE), "扉 %d コマ目 %02X→%02X %s ストック %s「%s」" % (t, src, a, state(), L.slots(), L.dbg["msg"]))
        if room(nes) == r0: print("  （扉 %d コマ目：入るのが取り消された）" % t)      # 扉に入り始めた瞬間に書くと起きる．もう一度上を押せば入れる
        check(moves(), "扉 %d コマ目：動けない %s" % (t, state())); L.close()


def damage():
    print("damage：敵に当たる前後のいろいろな瞬間にタッチ")
    natural(3); natural(0); natural(NONE); natural(8); hits = 0
    # 1-1 の最初の部屋で，すっぴんのまま右へ歩いて最初の敵に当たるコマを調べる
    load(nes, "s11"); hp = int(nes.ram[0x597]); T = 0
    while nes.ram[0x597] == hp and T < 900: nes.hold("right"); nes.run(1); T += 1
    nes.pad = 0; print("  敵に当たるのは %d コマ目" % T)
    for k, dt in enumerate(range(-24, 100, 3)):
        src, a = ((NONE, 3), (0, 8), (3, 0), (8, NONE))[k % 4]
        load(nes, "s11"); L = Link([S(src) if src != NONE else None, None, None])
        if src != NONE: L.run(1); L.slot(0); L.run(29)
        else: L.run(30)
        L.close(); L = Link([S(a) if a != NONE else None, None, None], delay=k % 7, seed=k + 1); n = T - 30 + dt; L.run(n, "right")
        L.slot(0) if a != NONE else L.store_(); L.run(6, "right"); L.run(300); r = nes.ram; cur = int(r[0x5E3]); hits += r[0x597] < hp
        b = bag(L); want = sorted(x for x in (src, a) if x != NONE)
        check(cur in (src, a, NONE) and r[0x5E0] == FORM.get(cur, 2) and think() == IDLE[cur] and all(b.count(x) <= want.count(x) for x in b), "敵 %+d コマ %02X→%02X %s ストック %s「%s」" % (dt, src, a, state(), L.slots(), L.dbg["msg"]))
        check(moves(), "敵 %+d コマ：動けない %s" % (dt, state())); L.close()
    print("  実際にダメージを受けた回数 %d" % hits)


def other():
    print("other：口に入れているとき・吸い込み中・広場・1-2・断る場面・セレクト・達成率")
    for a in (3, 0, 0x17, NONE): natural(a)
    for name, seq in (("mouthful", ()), ("s11", (("b", 20),)), ("hub1", ()), ("s12", ()), ("s11_r4", ())):
        for a in (3, 0, 0x17):
            load(nes, name); L = Link([S(a), None, None], delay=3); L.run(20)
            for b, n in seq: L.run(n, b)
            L.slot(0); L.run(60); check(nes.ram[0x5E3] == a and think() == IDLE[a] and L.slots() == [None] * 3 and nes.ram[0x5E2] == NONE, "%s で %02X %s" % (name, a, state())); check(moves(), "%s：動けない %s" % (name, state())); L.close()
    natural(0); L = Link([None] * 3); L.run(20); L.run(4, "select"); L.run(60); check(L.slots() == [0, None, None] and nes.ram[0x5E3] == NONE and not L.log, "セレクトで外す → ストック %s" % L.slots()); L.close()
    # 断る場面：ポーズ中，スターロッド，スリープ，タイトル
    natural(0); L = Link([S(3), None, None]); L.run(20); L.run(4, "start"); L.run(40); L.slot(0); L.run(20); check(not L.log and L.slots()[0] == 3, "ポーズ中 %s" % L.dbg["msg"]); L.close()
    for a in (0x18, 0x0A):
        natural(a); L = Link([S(3), None, None]); L.run(20); L.slot(0); L.store_(); L.run(20); check(not L.log, "%02X のとき書いた" % a); L.close()
    for name, st in (("hub1", 0), ("s11", 1), ("s11_r4", 1), ("s11_r5", 0), ("s12", 2)):
        load(nes, name); L = Link([None] * 3); L.run(20); check(L.dbg["stage"] == st and L.dbg["lv"] == 1, "%s の扉の番号 %s" % (name, L.dbg["stage"])); L.close()
    load(nes, "hub2"); L = Link([None] * 3); L.run(20); check(L.dbg["lv"] == 2, "レベル2 の広場 %s" % L.dbg["lv"]); L.close()
    load(nes, "s11_r5"); nes.run(300); L = Link([None] * 3); L.run(20); check(L.dbg["pct"] == 1 and L.dbg["files"][0]["pct"] == 1 and L.dbg["files"][0]["cl1"] == 1 and L.dbg["files"][1] is None, "達成率 %s %s" % (L.dbg["pct"], L.dbg["files"][0])); L.close()


if __name__ == "__main__":
    for f in sys.argv[1:] or ["idle", "motion", "door", "damage", "other"]: globals()[f]()
    print("合計 %d 項目，NG %d" % (total, bad)); sys.exit(bad > 0)
