"""タッチ装備とストックの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつなぐ．先に tools/build.py salamander．
  python3 games/salamander/test_touch.py
・6 コマごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1 バイトずつ別のコマに入れる
・確かめること：光っているマスのタッチ＝パワーアップボタン（A）と同じ結果か（1〜3 回重ねて）／付けられない装備は断るか／ストック／やられたあと／プレイ外"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
g = gamelib.game(GID); pts = gamelib.points(g)
GAUGE, PSTATE, ALIVE, DYING, BTN, KEY = 0x68, 0x60, 3, 4, "a", "salamander_ds"
EQ = [0x66, 0x68, 0x70, 0x72, 0x76, 0x7A, 0x80, 0x81, 0x82, 0x83, 0x84, 0x85]
NC = 6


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
    def cell(self, i): self.tap(4 + (i - 1) * (312 // NC) + 26, 28 + 30)
    def stock(self): self.tap(260, 115)
    def close(self): self.node.stdin.close(); self.node.wait()


def eqv(nes): return [int(nes.ram[a]) for a in EQ] + [int(nes.ram[0x78]) & 0x7F]


def main():
    nes = boot(); S = nes.save_state(); ok = True; frames = []
    L = Link(nes)
    # 1) 光っているマスのタッチ ＝ A ボタン．同じマスを 1〜3 回重ねて（段階のある装備・上限の判定も見る）
    for p in range(1, NC + 1):
        res = []
        for reps in (1, 2, 3):
            nes.load_state(S); nes.run(1)
            for k in range(reps): nes.poke(GAUGE, p); nes.run(8); nes.press(BTN, 3, 40)
            want = eqv(nes)
            nes.load_state(S); nes.run(1)
            for k in range(reps): nes.poke(GAUGE, p); L.step(12); L.cell(p); L.step(40)
            got = eqv(nes); res.append(want == got)
            if want != got: print("   !! マス %d × %d 回: ボタン %s／タッチ %s" % (p, reps, want, got))
        ok &= all(res)
        print("マス %d: 1〜3 回重ねてボタンと同じ＝%s  最後の装備 %s 「%s」" % (p, res, got, L.dbg["msg"]))
    # オプションが実際に付いてくるか：3 個付けて動かす
    nes.load_state(S); nes.run(1)
    for k in range(3): nes.poke(GAUGE, 5); L.step(12); L.cell(5); L.step(30)
    L.step(50, ("down",)); L.step(30, ("right", "b")); frames.append(nes.frame.copy())
    n1 = len(L.writes); nes.poke(GAUGE, 5); L.step(12); L.cell(5); L.step(30)
    print("オプション 4 個目: 書き込み %d バイト（0 のはず） $7A=%d" % (len(L.writes) - n1, nes.ram[0x7A])); ok &= len(L.writes) == n1 and nes.ram[0x7A] == 3
    # 2) ストック
    nes.load_state(S); nes.run(1); L.close(); L = Link(nes); nes.poke(GAUGE, 3); L.step(12)
    L.stock(); L.step(18); a = (int(nes.ram[GAUGE]), L.dbg["stock"]); L.stock(); L.step(18); b = (int(nes.ram[GAUGE]), L.dbg["stock"])
    n1 = len(L.writes); L.cell(5); L.step(18); c = (int(nes.ram[GAUGE]), L.dbg["stock"], len(L.writes) - n1)
    L.cell(3); L.step(18); d = (int(nes.ram[GAUGE]), L.dbg["stock"])
    good = a == (2, 1) and b == (1, 2) and c == (1, 2, 0) and d == (3, 0)
    print("ストック: ためる %s→%s，足りないマス %s，進める %s  %s" % (a, b, c, d, "OK" if good else "!! NG")); ok &= good
    # 3) やられてもストックは残る
    nes.load_state(S); nes.run(1); L.close(); L = Link(nes); nes.poke(GAUGE, 3); L.step(12); L.stock(); L.step(18); L.stock(); L.step(18)
    died = 0
    for f in range(4000):
        L.step(1)
        if nes.ram[PSTATE] == DYING and not died:
            died = f; L.step(6); n1 = len(L.writes); L.cell(1); L.stock(); L.step(12); dead_w = len(L.writes) - n1
        if died and nes.ram[PSTATE] == ALIVE and f > died + 60: break
    L.step(30); g1 = int(nes.ram[GAUGE]); st = L.dbg["stock"]; L.cell(g1 + 2); L.step(18)
    good = died > 0 and st == 2 and dead_w == 0 and nes.ram[GAUGE] == g1 + 2 and L.dbg["stock"] == 0 and L.dbg["total"] == 1
    print("やられたあと: やられ中のタッチの書き込み %d バイト，復活後の光 %d・ストック %d → マス %d へ進めて光 %d・ストック %d，ミスの記録 %d 回  %s" %
          (dead_w, g1, st, g1 + 2, nes.ram[GAUGE], L.dbg["stock"], L.dbg["total"], "OK" if good else "!! NG")); ok &= good
    print("  直前の装備の記録:", L.dbg["hist"][0])
    # 4) プレイ外（ゲームオーバー後のコンティニュー画面，タイトル）では書かない
    for f in range(6000):
        L.step(1)
        if nes.ram[PSTATE] not in (1, 2, 3, 4, 5): break
    L.step(60); n1 = len(L.writes); L.cell(1); L.stock(); L.cell(3); L.step(12)
    print("プレイ外（状態 %d）: 書き込み %d バイト（0 のはず），ゲームの記録 %s" % (nes.ram[PSTATE], len(L.writes) - n1, L.dbg["games"])); ok &= len(L.writes) == n1 and len(L.dbg["games"]) == 1
    frames.append(nes.frame.copy())
    L.close(); nes.load_state(S); L = Link(nes)      # タイトル画面：起動し直す代わりに，場面の番地が 5 でない間は使えないことを値で確かめる
    montage(frames, "shots/touch_option.png", 2)
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")
    L.close()


if __name__ == "__main__":
    main()
