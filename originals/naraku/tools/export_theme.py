"""下画面の絵（役者・共演者・大一番の相手の小さな姿）と profile.json を作る"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gfx import *
import actor as AC, foes as FO, bosses as BO, acts as AT, house as HO
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rgba(a, pal): o = np.zeros(a.shape + (4,), np.uint8); o[..., :3] = RGB[np.array(pal)[a]]; o[..., 3] = (a > 0) * 255; return o
H = [0, 0x0F, 0x16, 0x20]; im = np.zeros((48 * 2 + 64, 64 * 8, 4), np.uint8)
HN = ["idle0", "walk0", "jump", "slash1", "mie1", "down", "fly0", "mie0"]
for i, k in enumerate(HN): im[0:48, i * 64:i * 64 + 64] = rgba(AC.F[k], H); im[48:96, i * 64:i * 64 + 64] = rgba(AC.F[k], [0, 0x0F, 0x1C, 0x20])
for i, k in enumerate(AT.FOES):
    f = AT.FOES[k]; a = FO.E[f[2][0]]; an = next((n for n, s in AT.ACTSP.items() if k in s["foes"]), 1); p = [0] + (H[1:] if f[3] == 0 else AT.ACTSP[an]["p%d" % f[3]] if f[3] < 3 else [0x0F, 0x27, 0x20]); b = np.zeros((32, 16), np.uint8); b[32 - a.shape[0]:, :a.shape[1]] = a[-32:]; im[96 + 32 * (i // 32):128 + 32 * (i // 32), (i % 32) * 16:(i % 32) * 16 + 16] = rgba(b, p)
Image.fromarray(im).save(R + "/theme/assets/cast.png", optimize=True)
bo = np.zeros((104 * 6, 256, 4), np.uint8)
for n, B in BO.BOSS.items():
    a = B["f"](0).a; m = np.ones(a.shape, bool)
    s = (B.get("sky") or (lambda: Art(256, 104, B["pal"][0][0])))().a; m = a != s
    bo[(n - 1) * 104:n * 104, :, :3] = RGB[a]; bo[(n - 1) * 104:n * 104, :, 3] = m * 255
Image.fromarray(bo).resize((128, 312), Image.NEAREST).save(R + "/theme/assets/boss.png", optimize=True)
F = dict(sig0=0x600, sig1=0x601, sig2=0x602, sig3=0x603, mode=4, act=5, side=6, ph=7, hp=8, hpm=9, heat=10, lv=11, score=(12, 2), ki=14, kim=15, boss=16, bhp=17, bmax=18, hx=19, hy=20, hst=21, clk=22, auto=23, pause=24, tools=25, h0=26, h1=27, h2=28, bon=29, lx=30, snow=31, cq=32, cp=33, cr=34, cn=35, cs=36, res=37, rs=38, shid=39, shs=40, laf=41, call=42, calll=43, cap=44, lang=45, lag=46, rank=47, clr=48, form=49, best=62, cues=63, lrs=64, bx=65, bopen=66, dark=67, hits=68, opt=70, diff=71)
P = []
for k, a in F.items():
    n = 1
    if isinstance(a, tuple): a, n = a
    P.append(dict(id=k, type="u16_le" if n == 2 else "u8", size=n, addresses=dict(default="0x%04X" % (a if a >= 0x600 else 0x600 + a))))
for i in range(6): P += [dict(id="ex%d" % i, type="u8", size=1, addresses=dict(default="0x%04X" % (0x632 + i))), dict(id="et%d" % i, type="u8", size=1, addresses=dict(default="0x%04X" % (0x638 + i)))]
crc = json.load(open(R + "/game.json"))["crc"]
json.dump(dict(id="NRKU", name="奈落の裏方", platform="NES", gameIds=[crc], dataPoints=P), open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
