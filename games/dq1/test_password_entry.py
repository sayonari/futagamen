"""「かわりに書きこむ」の通し試験：本物の下画面（node で dist のプログラム）に，王様が言った本物の呪文を控えさせ，
電源投入 → CONTINUE の画面で書きこませ，再開した所の経験値・ゴールド・装備・かぎ・やくそう・道具が，教わったときと同じかを確かめる．
あわせて，まちがえて入れかけた所からの直し，書きこみ中に止める，合わない画面では何も書かない，も確かめる．
使い方: python3 games/dq1/test_password_entry.py [呪文の数=6]   （先に tools/build.py dq1）"""
import json, os, pickle, random, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
from nesrun import Nes
import capture_tiles as ct

N = int(sys.argv[1]) if len(sys.argv) > 1 else 6
g = gamelib.game("dq1"); PTS = gamelib.points(g, ext=True); nes = Nes(game="dq1"); rnd = random.Random(3); bad = 0
KEEP = {"経験値": (0xBA, 2), "ゴールド": (0xBC, 2), "装備": (0xBE, 1), "かぎ": (0xBF, 1), "やくそう": (0xC0, 1), "道具": (0xC1, 4), "名前": (0xB5, 4)}
BTN = {16: "up", 32: "down", 64: "left", 128: "right", 256: "a", 1: "b"}


class Low:
    def __init__(self, store=None, ext=True):
        self.ext = ext; self.press = [0, 0]
        self.p = subprocess.Popen(["node", os.path.join(g["dir"], "harness.js"), g["theme_dist"], "", "1", json.dumps(store or {})], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert self.p.stdout.readline().strip() == "ready"
    def ask(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline()); assert not r["err"], r["err"]; return r
    def step(self, late=0):
        """6 コマ進めて値を渡し，出てきた書き込みとボタンを，次のコマの頭で（late コマ遅れて）入れる"""
        v = gamelib.read_all(nes, PTS)
        if not self.ext: v = {k: x for k, x in v.items() if k not in ("_ext", "pin")}
        r = self.ask({"v": v}); nes.run(late); gamelib.write_all(nes, r["w"])
        if r["p"]: self.press = list(r["p"][-1])
        for _ in range(6 - late):
            nes.hold(*[n for b, n in BTN.items() if self.press[1] > 0 and self.press[0] & b]); nes.run(1); self.press[1] = max(0, self.press[1] - 1)
        nes.pad = 0; return r
    def store(self): return {k: json.loads(x) for k, x in self.ask({"store": 1})["store"].items()}
    def close(self): self.p.kill()


def keep(): r = nes.ram; return {k: r[a:a + n].tolist() for k, (a, n) in KEEP.items()}


def learn(k):
    """王様に呪文を言わせ，下画面が控えた記録を返す"""
    nes.load_state(pickle.load(open(os.path.join(g["cache"], "king_front.st"), "rb"))); nes.run(1 + k)
    if k:
        exp, gold = rnd.randint(0, 30000), rnd.randint(0, 65535)
        for a, v in ((0xBA, exp & 255), (0xBB, exp >> 8), (0xBC, gold & 255), (0xBD, gold >> 8), (0xBE, rnd.randint(0, 255)), (0xBF, rnd.randint(0, 6)), (0xC0, rnd.randint(0, 6)), (0xC1, rnd.choice([0x21, 0x54, 0x65])), (0xC2, rnd.choice([0, 0x07, 0xE7]))): nes.poke(a, v)
    low = Low(); want = keep(); ct.keys(nes, "a w30 a w30 a w120")
    for i in range(400):
        if i % 40 == 0: low.press = [256, 5]
        low.step(); st = low.store().get("dq1_ds") if i % 10 == 0 and i > 60 else None
        if st and st["pw"]: low.close(); return st, want
    raise SystemExit("呪文が控えられなかった")


def enter(st, prep=(), late=0, stop=False):
    nes.load_state(pickle.load(open(os.path.join(g["cache"], "pwinput.st"), "rb"))); nes.run(5 + rnd.randint(0, 30))
    for k in prep: nes.press(k, 4, 12)
    low = Low({"dq1_ds": st}); [low.step() for _ in range(3)]; r = low.ask({"tap": [100, 172]}); assert not r["w"]; frames = nes.frames; n = 0
    for i in range(700):
        r = low.step(late); n += len(r["w"])
        if stop and i == 30: low.ask({"tap": [100, 172]}); w = [low.step() for _ in range(20)]; low.close(); return not any(x["w"] or x["p"] for x in w), int(nes.ram[0xC7])
        if nes.ram[0x45] == 5 and nes.ram[0xC5] > 0 and i > 40: break
    sec = (nes.frames - frames) / 60
    for _ in range(60): r = low.step(); n2 = len(r["w"]); assert not n2, "再開したあとに書いた"
    low.close(); return nes.ram[0x45] == 5, sec


if not os.path.exists(os.path.join(g["cache"], "pwinput.st")):
    nes.run(300); nes.press("start", 5, 60); nes.press("down", 5, 20); nes.press("start", 5, 90); pickle.dump(nes.save_state(), open(os.path.join(g["cache"], "pwinput.st"), "wb"))
last = None
for k in range(N):
    st, want = learn(k); s = st["pw"][0]["s"]; ok, sec = enter(st, late=k % 4); got = keep(); same = ok and got == want; bad += not same; last = last or (st, want)
    print("%d  %s  書きこみ %.1f 秒（%d コマ遅れ）  再開 %s  %s" % (k, s, sec, k % 4, "できた" if ok else "できない", "中身も一致" if same else "ちがい %s" % {q: (want[q], got[q]) for q in want if want[q] != got[q]}), flush=True)
st, want = last
for name, prep in (("でたらめに3字入れかけた所から", ["right", "a", "down", "a", "right", "a"]), ("カーソルを動かした所から", ["down", "down", "right"])):
    ok, sec = enter(st, prep); same = ok and keep() == want; bad += not same; print(name, "一致" if same else "失敗", "%.1f 秒" % sec)
ok, at = enter(st, stop=True); bad += not ok or not 0 < at < 20; print("途中でさわって止める：", "止まった（%d 字目）" % at if ok else "止まらない")
# ext でない環境：書きこみのボタンは出ず，さわっても何も書かない
nes.load_state(pickle.load(open(os.path.join(g["cache"], "pwinput.st"), "rb"))); low = Low({"dq1_ds": st}, ext=False); [low.step() for _ in range(3)]; a = low.ask({"tap": [100, 172]}); b = [low.step() for _ in range(10)]; low.close()
ng = bool(a["w"] or a["p"] or any(x["w"] or x["p"] for x in b)); bad += ng; print("ext でない環境：", "書いてしまった" if ng else "何も書かない")
# ふつうの場面でさわっても書かない
nes.load_state(pickle.load(open(os.path.join(g["cache"], "world.st"), "rb"))); low = Low({"dq1_ds": st}); low.step(); low.ask({"tap": [224, 226]}); a = low.ask({"tap": [100, 172]}); b = [low.step() for _ in range(10)]; low.close()
ng = bool(a["w"] or a["p"] or any(x["w"] or x["p"] for x in b)); bad += ng; print("地上でさわる：", "書いてしまった" if ng else "何も書かない")
print("失敗", bad); sys.exit(1 if bad else 0)
