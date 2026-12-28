"""棚の通し試験：本物のゲームと本物の下画面プログラム（node）をつなぎ，おとす・しまう・断るを確かめる．先に tools/build.py smb．
  python3 games/smb/test_shelf.py"""
import json, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "..", "rockman2")]
from extrun import Rig
import capture_levels as C
nes = C.boot(); S = nes.save_state(); bad = []
def q(shelf): return "?store=" + json.dumps({"smb_ds": {"shelf": shelf}})
def slot(i): return 40 + i * 79.67, 56
def shelf(rig): return rig.ask_dbg()["shelf"]
def dbg(self): self.node.stdin.write("{}\n"); self.node.stdin.flush(); return json.loads(self.node.stdout.readline())["dbg"]
Rig.ask_dbg = dbg
def rig(sh, status=0, ext=True, query=""):
    nes.load_state(S); nes.pad = 0; nes.run(1)
    if status: nes.poke(0x756, status); nes.poke(0x754, 0)
    return Rig(nes, "smb", ext=ext, query=q(sh) + query)
def check(name, ok, info=""):
    print("%s %s %s" % ("ok " if ok else "!! ", name, info)); bad.append(name) if not ok else None
def nofoes(nes):
    for i in range(5): nes.poke(0x0F + i, 0)

# 1) 4つの棚 × 3種類：おとす → 立っているマリオが取る
for ext in (True, False):
    for i in range(4):
        for t, name in enumerate(("キノコ", "フラワー", "スター")):
            sh = [-1] * 4; sh[i] = t; r = rig(sh, ext=ext); r.run(10); r.tap(*slot(i)); left = shelf(r)[i]; seen = 0; star = 0
            for _ in range(200):
                r.run(1, each=nofoes); a = nes.ram; seen |= int(a[0x14] and a[0x1B] == 0x2E and a[0x39] == t); star = max(star, int(a[0x79F]))
                if a[0x14] and t != 1 and a[0xD4] > 150: d = int(a[0x73]) * 256 + int(a[0x8C]) - int(a[0x6D]) * 256 - int(a[0x86]); nes.pad = 0; r.run(1, *(["right"] if d > 4 else ["left"] if d < -4 else []))
            a = nes.ram; good = seen and left == -1 and a[0x770] == 1 and (star > 0 if t == 2 else a[0x756] == 1)
            check("棚%d %s ext=%s" % (i + 1, name, ext), good, "" if good else str((seen, left, star, a[0x756]))); r.close()
# 2) しまう：スーパーでキノコ，ファイアでフラワー．空きへ順に入り，いっぱいなら弱いものより良いものだけ替わる
for st, t, before, after in ((1, 0, [-1] * 4, [0, -1, -1, -1]), (1, 1, [2, -1, -1, 1], [2, 0, -1, 1]), (2, 1, [0, 2, 1, 0], [1, 2, 1, 0]), (2, 0, [1, 1, 1, 1], [1, 1, 1, 1]), (0, 0, [-1] * 4, [-1] * 4)):
    r = rig(before, st); r.run(8)
    for a, v in [(0x1B, 0x2E), (0x39, t), (0x73, 0), (0x8C, 0x40), (0xBB, 1), (0xD4, 0xB0), (0x23, 0x80), (0x49F, 3), (0x3CA, 0), (0x5D, 0), (0xA5, 0), (0x4B, 1), (0x14, 1)]: nes.poke(a, v)
    r.run(90, "right", each=nofoes); got = shelf(r); check("しまう 状態%d 種類%d %s" % (st, t, before), got == after, str(got)); r.close()
# 3) 断る：からの棚，アイテムが出ている間，題名の画面，やられている間．書き込みが無いこと
r = rig([-1, 0, 0, 0]); r.run(8); n = len(r.log); r.tap(*slot(0)); check("からの棚は書かない", len(r.log) == n)
r.tap(*slot(1)); r.run(7); n = len(r.log); r.tap(*slot(2)); check("出ている間は書かない", len(r.log) == n and shelf(r)[2] == 0); r.close()
r = rig([0] * 4); nes.poke(0x770, 0); r.run(12); n = len(r.log); r.tap(*slot(0)); check("題名の画面では書かない", len(r.log) == n); r.close()
r = rig([0] * 4); nes.poke(0xE, 11); r.run(12); n = len(r.log); r.tap(*slot(0)); check("やられている間は書かない", len(r.log) == n); r.close()
# 4) 走る・跳ぶ・しゃがむ・敵がいる中で，時機をばらばらに 80 回おとす：ゲームが続く
rnd = random.Random(4); ng = 0
for i in range(80):
    r = rig([rnd.randrange(3) for _ in range(4)], rnd.randrange(3)); r.run(rnd.randrange(1, 260), *rnd.choice([(), ("right",), ("right", "b"), ("right", "a")]))
    r.tap(*slot(rnd.randrange(4))); r.run(120, *rnd.choice([(), ("right", "b"), ("a",), ("left",)])); x0 = nes.ram[0x7F8:0x7FB].tolist(); r.run(240); a = nes.ram
    if a[0x770] not in (1, 3) or (a[0x770] == 1 and a[0x772] == 3 and a[0xE] == 8 and a[0x7F8:0x7FB].tolist() == x0 and a[0x776] & 1 == 0): ng += 1; print("  !!", i, a[0x770], a[0x772], a[0xE])
    r.close()
check("ばらばらの時機に 80 回おとしても続く", ng == 0)
# 5) 土管に入る瞬間・出た直後（コースの読み込みと重なる）
ng = 0
for d in range(0, 120, 6):
    r = rig([0, 0, 0, 0], 1)
    nes.poke(0x75F, 0); nes.poke(0x760, 2); nes.poke(0x75C, 1); nes.poke(0x750, 0xC0); nes.poke(0x772, 0); r.run(d); r.tap(*slot(0)); r.run(300); a = nes.ram; ng += not (a[0x770] == 1 and a[0x772] == 3 and a[0x74E] == 2); r.close()
check("コースの読み込みと重なる 20 通り", ng == 0)
print("合わないもの %d" % len(bad)); sys.exit(1 if bad else 0)
