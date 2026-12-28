"""「かわりに書きこむ」の通し試験：本物の下画面（node で dist のプログラム）に，王様が言った本物の呪文を控えさせ，
電源投入 → CONTINUE の画面で書きこませ，再開した所の経験値・ゴールド・持ち物・紋章・仲間が，教わったときと同じかを確かめる．
あわせて，まちがえて入れかけた所からの直し，書きこみ中に止める，合わない画面では何も書かない，も確かめる．
使い方: python3 games/dq2/test_password_entry.py [呪文の数=6]   （先に tools/build.py dq2）"""
import json, os, pickle, random, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
from nesrun import Nes
import warp, verify_password as vp

N = int(sys.argv[1]) if len(sys.argv) > 1 else 6
g = gamelib.game("dq2"); PTS = gamelib.points(g, ext=True); nes = Nes(game="dq2"); rnd = random.Random(3); bad = 0
KEEP = {"ゴールド": (0x624, 2), "経験値1": (0x633, 3), "経験値2": (0x645, 3), "経験値3": (0x657, 3), "持ち物": (0x600, 24), "紋章": (0x112, 1), "名前": (0x113, 4), "仲間": (0x63F, 1), "仲間2": (0x651, 1)}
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
        if not self.ext: v = {k: x for k, x in v.items() if k not in ("_ext", "inb", "ip", "ptit", "pkey")}
        r = self.ask({"v": v}); nes.run(late); gamelib.write_all(nes, r["w"])
        if r["p"]: self.press = list(r["p"][-1])
        for _ in range(6 - late):
            nes.hold(*[n for b, n in BTN.items() if self.press[1] > 0 and self.press[0] & b]); nes.run(1); self.press[1] = max(0, self.press[1] - 1)
        nes.pad = 0; return r
    def store(self): return {k: json.loads(x) for k, x in self.ask({"store": 1})["store"].items()}
    def close(self): self.p.kill()


def keep(): r = nes.ram; return {k: r[a:a + n].tolist() for k, (a, n) in KEEP.items()}


def learn(k):
    """サマルトリアの王様に呪文を言わせ，下画面が控えた記録を返す（verify_password.py と同じ 4 通り．5 通り目からは，でたらめな値）"""
    nes.load_state(pickle.load(open(os.path.join(g["cache"], "samal_king.st"), "rb"))); nes.run(1 + k)
    # 2 番（52 文字）は，仲間の持ち物をやくそうにする：verify_password.py の持ち物の組はでたらめなので，王様が言った呪文でもゲームが「ちがいます」と受け付けない（手で打っても同じ）
    pk = [x for x in vp.CASES[2] if not 0x608 <= x[0] < 0x618] + [(0x608 + i, 0x3C) for i in range(16)] if k == 2 else vp.CASES[k] if k < len(vp.CASES) else [(0x63F, 0x84), (0x651, 0x84 if k & 1 else 0), (0x624, rnd.randint(0, 255)), (0x625, rnd.randint(0, 255)), (0x112, rnd.randint(0, 31)), (0x633, rnd.randint(0, 255)), (0x634, rnd.randint(0, 255)), (0x635, rnd.randint(0, 3)), (0x645, rnd.randint(0, 255)), (0x646, rnd.randint(0, 255))] + [(0x600 + i, rnd.choice([0x3C, 0x3B, 0x21, 0x06, 0x35])) for i in range(8)]
    for a, v in pk: nes.poke(a, v)
    low = Low(); want = keep(); nes.press("a", 4, 30); nes.press("a", 4, 30)
    for i in range(420):
        if i % 9 == 0: low.press = [256, 5]
        low.step(); st = low.store().get("dq2_ds") if i % 10 == 0 and i > 30 else None
        if st and st["pw"] and i > 200: low.close(); return st, want
    raise SystemExit("呪文が控えられなかった")


def start(st, prep=()):
    nes.load_state(pickle.load(open(PI, "rb"))); nes.run(5 + rnd.randint(0, 30))
    for k in prep: nes.press(k, 4, 12)
    low = Low({"dq2_ds": st}); [low.step() for _ in range(3)]; return low


def enter(st, prep=(), late=0, stop=False):
    low = start(st, prep); r = low.ask({"tap": [100, 180]}); assert not r["w"]; f0 = nes.frames; ln = len(st["pw"][0]["s"]); done = None
    for i in range(900):
        low.step(late)
        if stop and i == 20: low.ask({"tap": [100, 180]}); w = [low.step() for _ in range(20)]; low.close(); return not any(x["w"] or x["p"] for x in w), int(nes.ram[0xC6])
        if nes.ram[0x31] == 6 and nes.ram[0x94] == 6 and nes.ram[0x16] and i > 60 and not (nes.vpeek(0x2067, 10) == [37, 56, 15, 27, 34, 21, 58, 44, 55, 54]).all(): done = nes.frames; break
    sec = (nes.frames - f0) / 60
    for _ in range(60): r = low.step(); assert not r["w"], "再開したあとに書いた"
    low.close(); return done is not None, sec


PI = os.path.join(g["cache"], "pwinput.st")
if not os.path.exists(PI):
    nes.run(200); nes.press("start", 5, 62); nes.press("down", 5, 30); nes.press("start", 5, 90); pickle.dump(nes.save_state(), open(PI, "wb"))
last = None
for k in range(N):
    st, want = learn(k); s = st["pw"][0]["s"]; ok, sec = enter(st, late=k % 4); got = keep(); diff = {q: (want[q], got[q]) for q in want if want[q] != got[q]}; same = ok and not diff; bad += not same; last = (st, want) if same else last
    print("%d  %d 文字  書きこみ %.1f 秒（%d コマ遅れ）  再開 %s  %s" % (k, len(s), sec, k % 4, "できた" if ok else "できない", "中身も一致" if same else "ちがい %s" % diff), flush=True)
st, want = last
for name, prep in (("でたらめに3字入れかけた所から", ["right", "a", "down", "a", "right", "a"]), ("カーソルを動かした所から", ["down", "down", "right"]), ("位置をもどした所から", ["a", "right", "a", "left", "left", "down", "down", "a"])):
    ok, sec = enter(st, prep); same = ok and keep() == want; bad += not same; print(name, "一致" if same else "失敗", "%.1f 秒" % sec, flush=True)
ok, at = enter(st, stop=True); bad += not ok or not 0 < at < 52; print("途中でさわって止める：", "止まった（%d 字目）" % at if ok else "止まらない")
# ext でない環境：書きこみのボタンは出ず，さわっても何も書かない
nes.load_state(pickle.load(open(PI, "rb"))); low = Low({"dq2_ds": st}, ext=False); [low.step() for _ in range(3)]; low.ask({"tap": [240, 226]}); a = low.ask({"tap": [100, 180]}); b = [low.step() for _ in range(10)]; low.close()
ng = bool(a["w"] or a["p"] or any(x["w"] or x["p"] for x in b)); bad += ng; print("ext でない環境：", "書いてしまった" if ng else "何も書かない")
# ふつうの場面（地上・名前を入れる画面・戦闘）でさわっても書かない
nes.load_state(pickle.load(open(PI, "rb")));
for name, load in (("地上", lambda: nes.load_state(pickle.load(open(os.path.join(g["cache"], "tr_a.st"), "rb")))), ("戦闘", lambda: nes.load_state(pickle.load(open(os.path.join(g["cache"], "battle1.st"), "rb")))), ("名前を入れる画面", None)):
    if load: load()
    else:
        nes.lib.retro_reset(); nes.run(200); nes.press("start", 5, 62); nes.press("start", 5, 90); nes.screenshot(os.path.join(g["cache"], "nameinput.png"))
    low = Low({"dq2_ds": st}); low.step(); low.ask({"tap": [240, 226]}); a = low.ask({"tap": [100, 180]}); b = [low.step() for _ in range(10)]; low.close()
    ng = bool(a["w"] or a["p"] or any(x["w"] or x["p"] for x in b)); bad += ng; print(name + "でさわる：", "書いてしまった" if ng else "何も書かない")
print("失敗", bad); sys.exit(1 if bad else 0)
