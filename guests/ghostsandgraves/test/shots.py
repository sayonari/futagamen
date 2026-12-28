"""全場面を日英で撮る（out/）：python3 test/shots.py"""
from desk import *
import copy; from PIL import Image
O = os.path.join(R, "out"); t = Two(); n = t.nes; ram = lambda a: int(n.peek(a, 1)[0]); keep = {}
def until(f, k=900):
    for i in range(k):
        if f(): return
        t.step()
    raise RuntimeError("止まった %d %s" % (ram(0x7B), t.st))
cell = lambda k: (t.st["B"]["x"] + (k % t.st["B"]["w"] + .5) * t.st["B"]["c"], t.st["B"]["y"] + (k // t.st["B"]["w"] + .5) * t.st["B"]["c"])
grave = lambda i: (36 + (i % 7) * 41.3, 62 + (i // 7) * 40)
def take(name, more=None, **ch):
    v = dict(t.vals(), **ch); keep[name] = ([{"v": v, "wait": 40}] + (more or []) + [{"v": v, "wait": 60}], n.frame.copy())
until(lambda: ram(0x7B) == 4); t.step(60); take("title"); t.tap(1, 1, 30)
for i in range(14):
    if i in (0, 2, 4, 5, 7, 9, 10, 11, 12): take("learn%02d" % i)
    t.tap(230, 199, 40)
t.step(10); take("map_first"); n.wpoke(0x6000, 6); n.wpoke(0x6001, 23); n.wpoke(0x7A, 1); t.step(20); take("map")
def start(w, l): n.wpoke(0x6000, w); n.wpoke(0x6001, l); t.step(9); t.tap(*grave(l)); until(lambda: ram(0x7B) == 3 and ram(0x7A) == 3); t.step(9)
def quit_(): t.tap(78, 210, 8); t.tap(78, 210, 40); until(lambda: ram(0x7B) == 5); t.step(20)
def play(share, dig=True):
    a = list(n.peek(0x600, ram(0x37) * ram(0x36)));
    if dig: t.tap(50, 164, 200); t.tap(50, 139, 3)
    g = [k for k, v in enumerate(a) if v == 1]
    for k in g[:int(len(g) * share)]:
        if ram(0x66E + k) != 1: t.tap(*cell(k), 4)
    t.step(40)
start(0, 3); take("easy"); play(.5); take("easy2"); quit_()
start(11, 14); play(.55); a = [int(x) for x in n.peek(0x600, 110)]; take("play"); take("hold", [{"tap": [50, 188]}, {"wait": 700}]); 
k = [k for k in range(ram(0x37) * ram(0x36)) if ram(0x66E + k) == 0 and a[k] == 0][:2]; [t.tap(*cell(x), 8) for x in k]; take("wrong", [{"tap": [28, 210]}]); quit_()
start(19, 27 - 7); play(.6); take("big"); quit_()
start(19, 22); play(.4); take("shy"); quit_(); start(19, 25); play(.6, False); take("noshovel"); quit_(); start(0, 27); play(.7); take("race"); play(1, False); until(lambda: ram(0x7B) == 2); t.step(70); take("win", w=4, h=4); t.tap(9, 9, 40); until(lambda: ram(0x7B) == 5)
take("lose", scr=2, ok=0, wait=60, type=4); keep["lose"][0].insert(0, keep["race"][0][0]); keep["win"][0].insert(0, 0); keep["win"][0][0] = {"v": dict(keep["race"][0][0]["v"]), "wait": 30}; take("end", scr=1)
print("撮る場面", list(keep)); only = sys.argv[1:]
for l in ("ja", "en"):
    ims = []
    for name, (d, fr) in keep.items():
        if only and name not in only: continue
        p = os.path.join(O, "%s_%s.png" % (l, name)); shot(p, d, l); ims.append((name, p)); pair(fr, p, os.path.join(O, "pair_%s_%s.png" % (l, name))) if name in ("play", "title", "map", "learn05") else None
    W = 4; s = Image.new("RGB", (484 * W, 364 * ((len(ims) + W - 1) // W)))
    for i, (_, p) in enumerate(ims): s.paste(Image.open(p).convert("RGB").resize((480, 360)), (i % W * 484, i // W * 364))
    s.save(os.path.join(O, "sheet_%s.png" % l))
t.close(); print([k for k in keep])
