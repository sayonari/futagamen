"""タッチ装備とストックの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつなぐ．先に tools/build.py gradius．
  python3 games/gradius/test_touch.py
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ別のコマに入れる
・確かめること：光っているマスのタッチ＝B ボタンと同じ結果になるか／付いている装備は断るか／ストックの出し入れ／やられてもストックが残るか／動かせないときは書かないか"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = gamelib.game(GID); pts = gamelib.points(g)
EQ = [0x40, 0x41, 0x42, 0x44, 0x45, 0x46]


class Link:
    def __init__(self, nes, query="?fresh=1"):
        self.nes = nes; self.queue = []; self.dbg = None; self.writes = []
        self.node = subprocess.Popen(["node", os.path.join(g["dir"], "harness.js"), g["theme_dist"], query], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
        t = self.nes.frames + 1
        for a, v in r["w"]: t += 1; self.queue.append((t, a, v)); self.writes.append((a, v))
        self.dbg = r["dbg"]; return r
    def step(self, n=1, pad=()):
        for _ in range(n):
            for q in [q for q in self.queue if q[0] <= self.nes.frames]: self.nes.poke(q[1], q[2]); self.queue.remove(q)
            self.nes.hold(*pad); self.nes.run(1)
            if self.nes.frames % 6 == 0:
                r = self.nes.ram; self.ask({"v": gamelib.decode(pts, lambda a, n: r[a:a + n])})
    def tap(self, x, y): self.ask({"tap": [x, y]})
    def cell(self, i): self.tap(4 + (i - 1) * 52 + 26, 28 + 30)
    def stock(self): self.tap(260, 115)
    def close(self): self.node.stdin.close(); self.node.wait()


def eqv(nes): return [int(nes.ram[a]) for a in EQ]


def main():
    nes = boot(); S = nes.save_state(); ok = True; frames = []
    L = Link(nes)
    # 1) 光っているマスのタッチ ＝ B ボタン（6 つとも．装備の番地 $40〜$46 が同じになるか）
    for p in range(1, 7):
        nes.load_state(S); nes.run(1); nes.poke(0x42, p); nes.run(2); nes.press("b", 3, 20); want = eqv(nes)
        nes.load_state(S); nes.run(1); nes.poke(0x42, p); L.step(12); L.cell(p); L.step(24); got = eqv(nes)
        good = want == got; ok &= good
        print("マス %d: B ボタン %s／タッチ %s  %s  「%s」" % (p, want, got, "同じ" if good else "!! 違う", L.dbg["msg"]))
    # 2) スピードは重ねて付く．オプションは 2 個まで．付いている装備は断る（書き込みなし）
    nes.load_state(S); nes.run(1)
    for k in range(3): nes.poke(0x42, 1); L.step(12); L.cell(1); L.step(18)
    for k in range(3): nes.poke(0x42, 5); L.step(12); L.cell(5); L.step(18)
    n0 = len(L.writes); nes.poke(0x42, 2); L.step(12); L.cell(2); L.step(18); n1 = len(L.writes)
    nes.poke(0x42, 2); L.step(12); L.cell(2); L.step(18); n2 = len(L.writes)
    r = nes.ram; good = r[0x40] == 3 and r[0x45] == 2 and r[0x41] == 1 and n2 == n1 and r[0x42] == 2
    print("重ねがけ: 速さ %d（3 のはず） オプション %d（2 のはず．3 回目は断る） ミサイル 2 回目の書き込み %d バイト（0 のはず） ゲージ %d（2 のまま）  %s" % (r[0x40], r[0x45], n2 - n1, r[0x42], "OK" if good else "!! NG")); ok &= good
    # オプションが実際に付いてくるか：動かして画面を残す
    L.step(60, ("up",)); L.step(40, ("down", "right")); frames.append(nes.frame.copy())
    # 3) ストック：光 3 → ためる×2 → 光 1・ストック 2．マス 5 は足りない（書かない）．マス 3 へ進める → 光 3・ストック 0
    nes.load_state(S); nes.run(1); L.close(); L = Link(nes); nes.poke(0x42, 3); L.step(12)
    L.stock(); L.step(18); a = (int(nes.ram[0x42]), L.dbg["stock"]); L.stock(); L.step(18); b = (int(nes.ram[0x42]), L.dbg["stock"])
    n1 = len(L.writes); L.cell(5); L.step(18); c = (int(nes.ram[0x42]), L.dbg["stock"], len(L.writes) - n1)
    L.cell(3); L.step(18); d = (int(nes.ram[0x42]), L.dbg["stock"])
    good = a == (2, 1) and b == (1, 2) and c == (1, 2, 0) and d == (3, 0)
    print("ストック: ためる %s→%s，足りないマス %s，進める %s  %s" % (a, b, c, d, "OK" if good else "!! NG")); ok &= good
    L.cell(3); L.step(18); print("  進めた先でタッチ: 武器 $44=%d（2＝ダブルのはず） ゲージ %d" % (nes.ram[0x44], nes.ram[0x42])); ok &= nes.ram[0x44] == 2
    # 4) やられてもストックは残る：ストック 2 → やられる（何もしないと約 690 コマでぶつかる）→ 復活後に使う
    nes.load_state(S); nes.run(1); L.close(); L = Link(nes); nes.poke(0x42, 3); L.step(12); L.stock(); L.step(18); L.stock(); L.step(18)
    died = 0
    for f in range(1400):
        L.step(1)
        if nes.ram[0x100] == 2 and not died:
            died = f; L.step(6); n1 = len(L.writes); L.cell(1); L.stock(); L.step(12); dead_w = len(L.writes) - n1      # やられ中（下画面が知ったあと）のタッチは書かない
        if died and nes.ram[0x100] == 1 and f > died + 200: break
    g1 = int(nes.ram[0x42]); st = L.dbg["stock"]; L.cell(g1 + 2); L.step(18)
    good = died > 0 and st == 2 and dead_w == 0 and nes.ram[0x42] == g1 + 2 and L.dbg["stock"] == 0 and L.dbg["total"] == 1
    print("やられたあと: やられ中のタッチの書き込み %d バイト，復活後の光 %d・ストック %d → マス %d へ進めて光 %d・ストック %d，ミスの記録 %d 回  %s" %
          (dead_w, g1, st, g1 + 2, nes.ram[0x42], L.dbg["stock"], L.dbg["total"], "OK" if good else "!! NG")); ok &= good
    h = L.dbg["hist"][0]; print("  直前の装備の記録:", h)
    ok &= h["e"]["g"] == 1 and h["st"] == 0
    # 5) タイトル画面では書かない
    L.close(); nes.load_state(S)
    L = Link(nes)
    for f in range(4000):
        L.step(1)
        if nes.ram[0] != 5: break
    L.step(30); n1 = len(L.writes); L.cell(1); L.stock(); L.cell(3); L.step(12)
    print("プレイ外（$00=%d）: 書き込み %d バイト（0 のはず），ゲームの記録 %s" % (nes.ram[0], len(L.writes) - n1, L.dbg["games"])); ok &= len(L.writes) == n1 and len(L.dbg["games"]) == 1
    montage(frames, "shots/touch_option.png", 1)
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
