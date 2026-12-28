"""全場面を日英で撮る（out/）：python3 test/shots.py"""
from desk import *
from netsolve import *
from PIL import Image
O = os.path.join(R, "out"); rom = open(os.path.join(R, G["rom"]), "rb").read(); i0 = rom.index(bytes([0x71, 0x04, 0x25, 0x67, 0x41, 0x32])); BK = {str(l): [rom[i0 + l * 2 - 1] >> 4, rom[i0 + l * 2 - 1] & 15, rom[i0 + l * 2 - 2] >> 4, rom[i0 + l * 2 - 2] & 15] for l in range(1, 50)}
t = Two(store={"lan.book": json.dumps(BK)}); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); gm = lambda: [int(x) for x in n.peek(0x300, 256)]; keep = {}
def until(s, k=2500):
    for i in range(k):
        if t.st and t.st["s"] in s: return
        t.step()
    raise RuntimeError("止まった %s %s" % (s, t.st))
def cell(k): b = t.st["B"]; return b["x"] + ((k & 15) - 1 - b["i0"] + .5) * b["c"], b["y"] + ((k >> 4) - 1 - b["j0"] + .5) * b["c"]
def take(name, pre=(), more=(), store=None, **ch): v = dict(t.vals(), **ch); keep[name] = (list(pre) + [{"v": v, "wait": 40}] + list(more) + [{"v": v, "wait": 60}] * 6, n.frame.copy(), store)
def start(l): until(["title"]); t.step(30); t.tap(25 + (l - 1) % 10 * 29.8, 86 + (l - 1) // 10 * 25); until(["play"]); t.step(9)
def solve_(share=1.0):
    a = gm(); f = solve(a); ks = [k for k in range(256) if a[k]]; ks = ks[:int(len(ks) * share)]
    for z in range(6):
        b = gm()
        for k in ks:
            c = b[k]
            while c != f[k] and ram(0xB7): t.tap(*cell(k), 3); c = CW[c]
        t.step(8)
    t.step(20)
def leave(): t.tap(275, 201, 30); until(["menu"]); t.step(20); t.tap(160, 168, 60); until(["title"])
until(["title"]); t.step(90); take("title", store={"lan.book": {k: v for k, v in BK.items() if int(k) < 18}}); start(1); take("lv1"); solve_(); until(["clear"]); t.step(90); take("clear", pre=[{"v": dict(keep["lv1"][0][0]["v"], map=gm()), "wait": 40}]); t.tap(275, 168, 60); until(["play"]); leave()
start(12); take("play", more=[]); solve_(.6); take("play2"); ks = [k for k in range(256) if gm()[k]][:9]; q = lambda k: {"tap": list(cell(k))}; take("lock", more=[{"tap": [275, 175]}] + [q(k) for k in ks]); t.tap(275, 201, 40); until(["menu"]); t.step(20); take("menu", pre=[{"v": keep["play2"][0][0]["v"], "wait": 30}]); t.tap(160, 168, 60)
start(39); solve_(.5); take("big"); s0 = gm(); 
for _ in range(1500):
    t.step(3); m = gm()
    if m != s0: break
print("勝手に回った？", m != s0); take("stray", pre=[{"v": keep["big"][0][0]["v"], "wait": 40}]); n.wpoke(0xD4, 0); until(["out"]); t.step(90); take("out", pre=[{"v": keep["stray"][0][-1]["v"], "wait": 40}]); t.tap(9, 9, 60)
start(50); solve_(); until(["clear"]); t.step(90); t.tap(9, 9, 200); print(t.st["s"], ram(0xD7)); take("end")
only = sys.argv[1:]
for l in ("ja", "en"):
    ims = []
    for name, (d, fr, st) in keep.items():
        p = os.path.join(O, "%s_%s.png" % (l, name))
        if not only or name in only: shot(p, d, l, st if st else {})
        ims.append(p)
        if name in ("play2", "title", "big", "clear"): pair(fr, p, os.path.join(O, "pair_%s_%s.png" % (l, name)))
    W = 4; s = Image.new("RGB", (484 * W, 364 * ((len(ims) + W - 1) // W)))
    for i, p in enumerate(ims): s.paste(Image.open(p).convert("RGB").resize((480, 360)), (i % W * 484, i // W * 364))
    s.save(os.path.join(O, "sheet_%s.png" % l))
t.close()
