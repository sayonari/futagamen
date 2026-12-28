"""ベルのストックの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node）をつなぐ．先に tools/build.py twinbee．
  .cache/venv/bin/python games/twinbee/test_touch.py
・6 コマごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ別のコマに入れる
・ベルは，雲から出た本物のベルの「種類」（$0506）を書き換えて青・白・赤にしたものを自機に取らせる（確認用の作りもの．状態は probe_pick.py が作る bell.st）"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = gamelib.game(GID); pts = gamelib.points(g)
EQ = [0x81, 0x82, 0x85, 0x90, 0x7C7]; SLOT = 0


class Link:
    def __init__(self, nes, query="?fresh=1"):
        self.nes = nes; self.queue = []; self.dbg = None; self.writes = []
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], query], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
        t = self.nes.frames + 1
        for a, v in r["w"]: t += 1; self.queue.append((t, a, v)); self.writes.append((a, v))
        self.dbg = r["dbg"]; return r
    def vals(self): r = self.nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])
    def step(self, n=1, pad=(), pre=None):
        for _ in range(n):
            for q in [q for q in self.queue if q[0] <= self.nes.frames]: self.nes.poke(q[1], q[2]); self.queue.remove(q)
            if pre: pre()
            self.nes.hold(*pad); self.nes.run(1)
            if self.nes.frames % 6 == 0: self.ask({"v": self.vals()})
    def tap(self, x, y): self.ask({"tap": [x, y]})
    def use(self, k): self.tap({"sp": 46, "tw": 122, "ba": 198}[k], 122)
    def auto(self): self.tap(276, 122)
    def close(self): self.node.stdin.close(); self.node.wait()


def eqv(nes): return [int(nes.ram[a]) for a in EQ]


def pick(L, kind):
    """ベルの種類を kind にして自機に取らせる．取れたら True"""
    nes = L.nes
    for f in range(600):
        r = nes.ram
        if not (r[0x400 + SLOT] & 0x80) or r[0x40A + SLOT] != 0x10: L.step(30); return True
        bx, px = int(r[0x403 + SLOT]), int(r[0xC3])
        L.step(1, ("left",) if px > bx + 2 else ("right",) if px < bx - 2 else (), pre=lambda: nes.poke(0x506 + SLOT, kind))
    return False


def main():
    nes = Nes(game=GID); load(nes, "bell"); S = nes.save_state(); ok = True; frames = []
    # 1) ストックを使う ＝ 本物のベルを取るのと同じ値になるか（スピード・ツイン砲・バリア）
    for name, kind, k in (("青（スピード）", 0x1A, "sp"), ("白（ツイン砲）", 0x1B, "tw"), ("赤（バリア）", 0x1C, "ba")):
        nes.load_state(S); nes.run(1); L = Link(nes); pick(L, kind); want = eqv(nes); L.close()
        nes.load_state(S); nes.run(1); L = Link(nes, "?fresh=1&stock=" + json.dumps({"sp": 1, "tw": 1, "ba": 1}).replace('"', "%22")); L.step(12); L.use(k); L.step(24); got = eqv(nes)
        good = want == got and L.dbg["stock"][k] == 0; ok &= good
        print("%s: ベルを取る %s／ストックを使う %s（書き込み %s） %s 「%s」" % (name, want, got, ["%03X=%02X" % w for w in L.writes], "同じ" if good else "!! 違う", L.dbg["msg"]))
        if k == "ba": L.step(20); frames.append(nes.frame.copy())
        # もう付いているときは断る（スピード以外）
        if k != "sp":
            n = len(L.writes); L.ask({"tap": [0, 0]}); L.dbg["stock"]
            L2 = L; L2.use(k); L2.step(12); print("   ストック 0 でもう一度: 書き込み %d バイト「%s」" % (len(L.writes) - n, L.dbg["msg"])); ok &= len(L.writes) == n
        L.close()
    # 2) 「取ったらためる」：取った効果が消えて，ストックが増えるか
    for name, kind, k in (("青", 0x1A, "sp"), ("白", 0x1B, "tw"), ("赤", 0x1C, "ba")):
        nes.load_state(S); nes.run(1); L = Link(nes, "?fresh=1&auto=1"); L.step(12); e0 = eqv(nes); pick(L, kind); L.step(30); e1 = eqv(nes)
        good = e0 == e1 and L.dbg["stock"][k] == 1; ok &= good
        print("ためる %s: 取る前 %s → 取って戻したあと %s，ストック %s  %s" % (name, e0, e1, L.dbg["stock"], "OK" if good else "!! NG"))
        # ためた分を使う
        L.use(k); L.step(24); e2 = eqv(nes); print("   使う: %s  ストック %s" % (e2, L.dbg["stock"])); ok &= e2 != e0 and L.dbg["stock"][k] == 0
        if k == "ba": frames.append(nes.frame.copy())
        L.close()
    # 3 方向を持っているときに白をためる → 3 方向が残るか
    nes.load_state(S); nes.run(1); nes.poke(0x7C7, 1); L = Link(nes, "?fresh=1&auto=1"); L.step(12); pick(L, 0x1B); L.step(30)
    good = nes.ram[0x7C7] == 1 and nes.ram[0x85] == 0 and L.dbg["stock"]["tw"] == 1; ok &= good
    print("3 方向を持って白をためる: $07C7=%d $85=%d ストック %s  %s" % (nes.ram[0x7C7], nes.ram[0x85], L.dbg["stock"], "OK" if good else "!! NG")); L.close()
    # 3) やられてもストックは残る．やられ中は書かない．復活後に使える
    nes.load_state(S); nes.run(1); L = Link(nes, "?fresh=1&auto=1"); L.step(12); pick(L, 0x1A); L.step(20); lives = int(nes.ram[0x80]); died = False; dead_w = -1
    for f in range(6000):
        L.step(1, ("up",) if f % 300 < 200 else ())
        if nes.ram[0x86] and dead_w < 0: L.step(8); n = len(L.writes); L.use("sp"); L.step(12); dead_w = len(L.writes) - n
        if nes.ram[0x80] == lives - 1 and nes.ram[0x84] == 2 and not nes.ram[0x86]: died = True; break
    L.step(30); st = dict(L.dbg["stock"]); sp0 = eqv(nes)[:2]; L.use("sp"); L.step(24); sp1 = eqv(nes)[:2]
    good = died and dead_w == 0 and st["sp"] == 1 and sp1 != sp0 and L.dbg["stock"]["sp"] == 0 and L.dbg["total"] == 1
    print("やられたあと: やられ中のタッチの書き込み %d バイト，復活後のストック %s，使う前 %s → 使ったあと %s，ミスの記録 %d，直前の装備 %s  %s" % (dead_w, st, sp0, sp1, L.dbg["total"], L.dbg["hist"][:1], "OK" if good else "!! NG")); ok &= good
    L.close()
    # 4) タイトルでは書かない
    nes2_state = S; nes.load_state(S); nes.run(1); L = Link(nes, "?fresh=1&stock=" + json.dumps({"sp": 1, "tw": 1, "ba": 1}).replace('"', "%22"))
    v = L.vals(); v["mode"] = 0; L.ask({"v": v}); n = len(L.writes); L.ask({"tap": [46, 122]}); L.ask({"tap": [122, 122]}); L.ask({"tap": [198, 122]})
    print("プレイ外（場面 0 の値を渡して）: 書き込み %d バイト（0 のはず）" % (len(L.writes) - n)); ok &= len(L.writes) == n; L.close()
    montage(frames, "shots/touch_barrier.png", 2)
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
