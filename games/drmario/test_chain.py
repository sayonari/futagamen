"""連鎖と同時消しの数え方の試験：ビンのメモリに直接マスを書いて形を作り，カプセルを1つ置いて，下画面（node）の数え方を確かめる．
  python3 games/drmario/test_chain.py
  (a) 2 連鎖：黄色を横に消す → 上に乗っていた青が落ちて青が 4 つ並ぶ    期待：並び 2・連鎖 2
  (b) 同時消し：1つのカプセルで縦と横が同時に消える                      期待：並び 2・連鎖 1
  (c) ウイルス 1 匹を消す                                                  期待：色ごとの数が 1 減る・「あと何個」の表が変わる"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT
import gamelib
g = gamelib.game("drmario"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    assert not r["err"], r["err"]; return r
nes = boot(); st = nes.save_state(); dbg = None; ok = True
def step(pad=()):
    global dbg
    nes.hold(*pad); nes.run(1)
    if nes.frames % 6 == 0:
        r = nes.ram; dbg = ask({"v": gamelib.decode(pts, lambda a, n: r[a:a + n])})["dbg"]
def scenario(name, cellsv, rot, x, c1, c2, exp_lines, exp_chain):
    global ok
    nes.load_state(st)
    for _ in range(600):
        step()
        if nes.ram[0x317] == 0 and nes.ram[0x306] == 15: break
    for _ in range(12): step()
    for (row, col), v in cellsv.items(): nes.poke(0x400 + row * 8 + col, v)
    for a, v in ((0x325, rot), (0x305, x), (0x301, c1), (0x302, c2)): nes.poke(a, v)
    for _ in range(12): step()
    need0 = dbg["an"]["need"]; vir0 = [int(nes.ram[a]) for a in (0x72, 0x73, 0x74)]
    best = (0, 0)
    for i in range(900):
        step(("down",) if nes.ram[0x317] == 0 and i < 200 else ())
        best = max(best, (dbg["turn"]["lines"], dbg["turn"]["chain"]))
        if i > 60 and nes.ram[0x317] == 0: break
    for _ in range(12): step()
    vir1 = [int(nes.ram[a]) for a in (0x72, 0x73, 0x74)]
    good = best == (exp_lines, exp_chain); ok &= good
    print(name, "並び %d 連鎖 %d（期待 %d・%d）" % (best + (exp_lines, exp_chain)), "OK" if good else "NG", " ウイルス", vir0, "→", vir1, " あと何個の表", need0, "→", dbg["an"]["need"])
B, Y, R = 0x82, 0x80, 0x81
scenario("(a) 2連鎖  ", {(15, 0): B, (15, 1): B, (15, 2): B, (15, 3): Y, (15, 4): Y, (15, 5): Y, (14, 3): B}, 0, 6, 0, 0, 2, 2)
# (b) 縦向きの「赤（下）・黄（上）」を列 3 に置く：下半分が行 15 で赤の横 4 つ，上半分が行 14 で黄の横 4 つ（先に置かれた最初のカプセルは消しておく）
scenario("(b) 同時消し", {(15, 0): R, (15, 1): R, (15, 2): R, (14, 0): Y, (14, 1): Y, (14, 2): Y, (15, 3): 0xFF, (15, 4): 0xFF}, 1, 3, 1, 0, 2, 1)
# (c) 赤ウイルス（行 9・列 1）の下に赤を 3 つ（下は支え）
scenario("(c) ウイルス", {(15, 1): Y, (14, 1): B, (13, 1): Y, (12, 1): R, (11, 1): R, (10, 1): R}, 0, 5, 0, 2, 1, 1)
print("全部一致" if ok else "不一致あり"); node.kill(); sys.exit(0 if ok else 1)
