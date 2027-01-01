"""上のゲームと下画面をつなぐ台．guests/ghostsandgraves/test の desk.py と bench.js を，作品を選べるようにして使う（lib/ds.js の DS.hit / tap を使う下画面むけ）
  from two import load;  D = load("jeznes");  t = D["Two"]();  t.nes（上），t.st（下の DS.st()），t.tap(x, y)，key(t, "a")"""
import os, re, sys
R0 = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")); GG = os.path.join(R0, "guests", "ghostsandgraves", "test"); BTN = dict(b=0, select=2, start=3, up=4, down=5, left=6, right=7, a=8)
def load(gid):
    os.chdir(R0); s = open(os.path.join(GG, "bench.js"), encoding="utf-8").read(); s = s.replace("cv = canvas();", "cv = canvas(); cv.addEventListener = (k, f) => { (L[k] = L[k] || []).push(f); };"); assert "push(f); };" in s
    q = os.path.join(R0, ".cache", "guest_bench.js"); os.makedirs(os.path.dirname(q), exist_ok=True); open(q, "w", encoding="utf-8").write(s); d = open(os.path.join(GG, "desk.py"), encoding="utf-8").read()
    d = d.replace('os.path.join(H, "bench.js")', repr(q)); d = re.sub(r"R = os\.path\.dirname\(H\);", lambda m: "R = %r;" % os.path.join(R0, "guests", gid), d, count=1); ns = {"__file__": os.path.join(GG, "desk.py")}; exec(compile(d, "desk", "exec"), ns); return ns
def key(t, b, hold=3, after=26):
    t.pad = sum(1 << BTN[x] for x in b.split("+")); t.step(hold); t.pad = 0; t.step(after)
