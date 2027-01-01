"""上下をつないで通しで確かめる：python3 test/play.py [出力フォルダ]．面えらび，先回りの線が当たるか（人はでたらめに動かし，つかまらないよう残り人数を足す），クリア，ゲームオーバー，全面クリア"""
from desk import *
import random, pickle; random.seed(2)
O = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "out"); os.makedirs(O, exist_ok=True); t = Two(store={"ch.reach": "4"}); n = t.nes; B = 0x29; ram = lambda a: int(n.peek(a)[0]); keep = {}; DIR = {0x40: (-1, 0), 0x80: (1, 0), 0x10: (0, -1), 0x20: (0, 1)}
def until(f, k=1500):
    for i in range(k):
        if t.st and f(): return
        t.step()
    raise RuntimeError("止まった %s" % t.st)
def keepit(k): keep[k] = (t.vals(), n.frame.copy(), dict(t.store))
pos = lambda i: (int.from_bytes(n.peek(B + 50 + i * 2, 2).tobytes(), "little"), int.from_bytes(n.peek(B + 58 + i * 2, 2).tobytes(), "little"))
t.step(150); until(lambda: t.st["s"] == "title"); keepit("title"); hit = [0, 0, 0]
for l in range(5):
    until(lambda: t.st["s"] == "title"); t.step(60); t.tap(8 + l * 61.5 + 25, 100); until(lambda: t.st["s"] == "intro"); t.step(20); 
    if l == 3: keepit("intro")
    until(lambda: t.st["s"] == "play"); assert ram(B + 92) == l, ram(B + 92); until(lambda: ram(B + 6) == 0); keepit("lv%d" % (l + 1)); pr = {}; best = None
    for step in range(260):
        m = n.peek(0x32B, 208); x, y = (v >> 8 for v in pos(0)); c = [b for b, (dx, dy) in ((6, (-1, 0)), (7, (1, 0)), (4, (0, -1)), (5, (0, 1))) if m[(y + dy - 2) * 16 + x + dx] != 0x40]; t.pad = 1 << random.choice(c)
        for _ in range(4):
            before = {i: [q for q in t.st["route"][i - 1]["p"]] for i in range(1, ram(B + 49))}; sure = {i: t.st["route"][i - 1]["sure"] for i in before}; t.step(2)
            for i, p in before.items():      # 1つ先のマスに着いたとき，次のマスが当たっていたか
                a = pos(i); cell = [a[0] / 256, a[1] / 256]; d = n.peek(B + 66 + i)[0]; cnt = int.from_bytes(n.peek(B + 70 + i * 2, 2).tobytes(), "little")
                if i in pr and cnt > 200 and pr[i][0] == [round(cell[0]), round(cell[1])] and pr[i][2]:
                    dx, dy = DIR[int(d)]; hit[1] += 1; hit[0] += [pr[i][0][0] + dx, pr[i][0][1] + dy] == pr[i][1]; pr.pop(i); continue
                if len(p) > 1: pr[i] = (p[0], p[1], sure[i] or len(p) > 2)
        if ram(B + 94): t.pad = 0; until(lambda: ram(B + 6) == 0 and not ram(B + 94) and t.st["s"] == "play" or t.st["s"] == "over"); 
        if t.st["s"] == "over": break
        if ram(B + 93) < 3: n.wpoke(B + 93, 4)
        if step == 60 or (t.st["near"] < 5 and l == 3 and "near" not in keep): keepit("near" if t.st["near"] < 5 else "mid%d" % (l + 1))
        pr = {} if ram(B + 6) else pr
    t.pad = 0; until(lambda: ram(B + 6) == 0 and not ram(B + 94)); n.wpoke(B + 91, ram(B + 90)); t.step(20); print("面", l + 1, "追っ手", ram(B + 49) - 1, "宝石", ram(B + 90), "クリア", t.st["res"], "当たり", hit); keepit("clear%d" % (l + 1))
    if l < 4: n.wpoke(B + 93, 1); until(lambda: t.st["s"] == "play" and ram(B + 92) == l + 1 and ram(B + 6) == 0); until(lambda: t.st["s"] == "over", 6000); assert ram(B + 93) == 0; t.step(60); keepit("over"); t.tap(160, 210, 60)
    else: until(lambda: t.st["s"] == "over"); t.step(80); print("全面クリア 残り人数", ram(B + 93), [hex(int(x)) for x in n.vpeek(0x2186, 4)]); keepit("done"); t.tap(160, 210, 60); until(lambda: t.st["s"] == "title"); keepit("title2")
print("訳し残し", t.miss, "書いた番地", sorted(hex(a) for a in t.wrote)); pickle.dump(keep, open(os.path.join(O, "keep.pkl"), "wb")); t.close()
