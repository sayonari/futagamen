"""下画面の場面を全部撮る：python3 test/desk_all.py 出力.png [en]"""
import desk, copy
from zd import *
from PIL import Image
en = "en" in sys.argv; g = Game(1); AT = {k: a - 0x700 for k, a in SYM.items() if k.startswith(("sb_", "cm_"))}; Q = ("lang=en&" if en else "") + 'store=%7B%22zanzo.used%22%3AUSED%2C%22zanzo.auto%22%3Atrue%2C%22zanzo.rec%22%3A%7B%22hi%22%3A%5B0%2C7%2C6%2C0%2C4%2C0%5D%2C%22reach%22%3A3%2C%22clear%22%3A%5B1%2C0%2C0%5D%7D%7D'
while not (g.rd("gstate") == 2 and g.rd("nearp", 1) > 100 and g.rd("sb_n_bullet") > 2 and g.rd("m_on")): g.step()
base = desk.live(g)
def mk(**k):
    v = copy.deepcopy(base)
    for n, x in k.items():
        for i, y in enumerate(x if isinstance(x, list) else [x]): v["block"][AT["sb_" + n] + i] = y
    return v
log = dict(st_done=15, st_kills=[45, 52, 57, 60, 0], st_deaths=[0, 1, 0, 2, 0], st_time=[36, 41, 33, 39, 0], shots=[200, 9], hits=[120, 5], absorb=[92, 0], cancels=[48, 0], maxcombo=31, score=[0, 5, 4, 2, 8, 0], stage=3)
S = [("title", [mk(gstate=0)], "true"), ("demo", [mk(m_on=0, m_cd=0)], "false"), ("map", [base], "true"), ("max", [mk(m_on=1, m_charge=8, mx=150, my=110, m_t=100, lives=5)], "true"),
     ("boss", [mk(gstate=4, stage=3, boss_on=1, bo_x=112, bo_y=66, wx=168, wy=132, bo_vul=1, bo_ph=1, bo_hp=44, bo_hpmax=130, m_on=1, m_charge=6, mx=140, my=120, etype=[0] * 10)], "true"), ("pause", [mk(paused=1)], "true"),
     ("result", [mk(gstate=5, boss_on=2, **log)], "true"), ("over", [mk(gstate=6, **log)], "true"), ("end", [mk(gstate=7, **dict(log, st_done=31, st_kills=[45, 52, 57, 60, 66], st_time=[36, 41, 33, 39, 47], stage=5))], "true")]
W = Image.new("RGB", (960 * 3, 720 * 3))
for i, (n, st, u) in enumerate(S):
    f = OUT + "/desk_%s%s.png" % ("en_" if en else "", n); r = desk.shot(f, [{"v": x, "wait": 80} for x in st for _ in range(16)], Q.replace("USED", u)); print(n, r and r["errors"]); W.paste(Image.open(f).convert("RGB"), (i % 3 * 960, i // 3 * 720))
W.resize((1920, 1440), Image.LANCZOS).save(sys.argv[1])
