"""全場面を日英で撮る（out/）：python3 test/shots.py [場面…]"""
from desk import *
from PIL import Image
O = os.path.join(R, "out"); K = 1.1; t = Two(); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); keep = {}
def until(f, k=6000):
    for i in range(k):
        if t.st and f(): return
        t.step()
    raise RuntimeError("止まった %s %d" % (t.st, ram(0x3C)))
def take(name, **ch): v = dict(t.vals(), **ch); keep[name] = ([{"v": v, "wait": 40}] * 2, n.frame.copy())
def bot(stop, every=75, skip=0):
    last = {}; k = 0; f1 = t.f
    while not stop() and t.f - f1 < 9000:
        if t.st["act"] and max(t.st["free"]) > 0 and not t.st["q"]:
            c = [a for a in t.st["aims"] if a["aim"] and t.f - last.get(a["i"], -999) > every]
            if c:
                a = min(c, key=lambda a: (a["t"] == 0, a["eta"])); last[a["i"]] = t.f; k += 1
                if skip and k % skip == 0: t.step(4); continue
                t.tap(a["aim"][0] * K, a["aim"][1] * K, 9); continue
        t.step()
S = lambda s: (lambda: t.st["s"] == s)
until(S("notice")); t.step(40); take("notice"); t.tap(160, 187, 20); until(S("title")); t.step(60); take("title"); t.tap(80, 139, 60); until(S("talk")); t.step(150); take("talk")
while t.st["s"] == "talk": t.tap(220, 168, 20)
until(lambda: ram(0x3C) == 2); t.step(36); take("first"); f0 = t.f; bot(lambda: t.f - f0 > 700); take("sun1")
bot(lambda: ram(0x3C) == 3); t.step(30); take("reward")
until(lambda: ram(0x3DC) == 1); n.wpoke(0x3DC, 4); n.wpoke(0x3C, 1); t.step(9); f0 = t.f; bot(lambda: t.f - f0 > 500 and ram(0x3C) == 2 and sum(1 for i in range(4) if ram(0x410 + i)) > 0 and len(t.st["aims"]) > 3 and sum(1 for i in range(8) if ram(0x4FE + i) < 18) > 0, 70); take("sun5")
v = t.vals(); b = [i for i in range(4, 20) if v["my"][i]]; mt = list(v["mtype"]); my = list(v["my"]); mx = list(v["mx"]); dx = [list(v["dxh"]), list(v["dxl"])]; tg = list(v["mtgt"])
mt[b[0]] = 1; my[b[0]] = 40; mt[b[1]] = 2; my[b[1]] = 74; mx[b[1]] = 60; dx[0][b[1]] = 0; dx[1][b[1]] = 60; tg[b[1]] = 7; my[b[2]] = 120; take("kinds", mtype=mt, my=my, mx=mx, dxh=dx[0], dxl=dx[1], mtgt=tg); t.tap(301, 200, 20); take("pause"); t.tap(141, 99, 20)
n.wpoke(0x3DB, 3); n.wpoke(0x3DC, 1); n.wpoke(0x3C, 1); t.step(5); f0 = t.f; bot(lambda: ram(0x3C) == 2 and t.f - f0 > 1500 and any(a["t"] for a in t.st["aims"]) and len(t.st["aims"]) > 3, 80, 2); take("wed")
until(lambda: sum(1 for i in range(12) if ram(0x3CC + i) == 0) > 3); t.step(20); take("ruin"); until(lambda: ram(0x3C) == 7 or ram(0x3C) == 3, 9000); n.wpoke(0x3C, 7); t.step(20); take("over"); keep["practice"] = None
until(S("notice"), 9000); t.step(40); t.tap(160, 187, 20); until(S("title")); t.step(20); t.tap(233, 139, 40); until(S("practice")); t.step(20); t.tap(147, 89, 12); take("practice")
only = sys.argv[1:]
for l in ("ja", "en"):
    ims = []
    for name, (d, fr) in keep.items():
        p = os.path.join(O, "%s_%s.png" % (l, name))
        if not only or name in only: shot(p, d, l, {"tw.rec": 214})
        ims.append(p)
        if name in ("sun5", "wed", "title", "talk"): pair(fr, p, os.path.join(O, "pair_%s_%s.png" % (l, name)))
    W = 4; s = Image.new("RGB", (484 * W, 364 * ((len(ims) + W - 1) // W)))
    for i, p in enumerate(ims): s.paste(Image.open(p).convert("RGB").resize((480, 360)), (i % W * 484, i // W * 364))
    s.save(os.path.join(O, "sheet_%s.png" % l))
t.close()
