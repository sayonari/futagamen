"""test/gallery.py が残した瞬間の値で，下画面を本物の Chrome で撮り，上の画面と並べる → out/duo1〜6.png，out/desk_*.png"""
import pickle
from desk import *
from PIL import Image
CQ = {1: dict(cq=2, cp=0, bon=110), 2: dict(cq=1, cp=2, h2=20), 3: dict(cq=3, cp=190, lx=120), 4: dict(cq=2, cp=0, bon=60), 5: dict(cq=7, cp=80), 6: dict(cq=1, cp=0x80, h0=44)}
for k in range(1, 7):
    g = pickle.load(open(CACHE + "/gal%d.pkl" % (k - 1), "rb")); key = {1: "裏", 2: "表", 3: "裏", 4: "敵B", 5: "敵B", 6: "敵A"}[k]; q, fr, v = g[key]; v = {a: int(b) for a, b in v.items()}; v.update(sig0=78, sig1=82, sig2=75, sig3=49)
    if not v["cq"]: v.update(cn=90, cr=62, **CQ[k])
    r = shot(CACHE + "/d.png", [{"v": v}] * 26); assert not r["errors"], r["errors"]
    d = Image.open(CACHE + "/d.png").convert("RGB"); im = Image.new("RGB", (768 + 960, 720)); im.paste(Image.fromarray(fr).resize((768, 720), 0), (0, 0)); im.paste(d, (768, 0)); im.save(R + "/out/duo%d.png" % k); print(k, key, v["cq"])
v.update(cq=0, hst=3); shot(R + "/out/desk_mie.png", [{"v": v}] * 6); v.update(hst=0, mode=0, act=2); shot(R + "/out/desk_title.png", [{"v": v}] * 6); v.update(mode=3, act=3, score=262, rank=3, best=10, cues=12, hits=6, laf=4, clr=1); shot(R + "/out/desk_result.png", [{"v": v}] * 6)
