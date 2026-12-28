"""下画面の絵（生き物の刺繍札）と profile.json を作る"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from gfx import *
import sprites as SP
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PM = dict(sheep=1, fish=2, bird=1, beetle=2, jelly=1, fox=1, pinw=2, frog=1, hog=2, moth=1, bat=1, snail=2, wisp=1, swift=2)
PAL = {0: ["3a2a22", "b8382a", "f9dcae"], 1: ["24455a", "5fb3c8", "ffffff"], 2: ["4a2a18", "e08a2c", "fbe6a0"]}


def rgba(a, pal, edge="fff8e6"):
    """縁に白い糸をまわした 18x18"""
    o = np.zeros((18, 18, 4), np.uint8); m = np.zeros((18, 18), bool); m[1:17, 1:17] = a > 0; e = np.zeros_like(m)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): e |= np.roll(np.roll(m, dy, 0), dx, 1)
    h = lambda s: [int(s[i:i + 2], 16) for i in (0, 2, 4)] + [255]
    o[e] = h(edge)
    for k in (1, 2, 3): q = np.zeros((18, 18), bool); q[1:17, 1:17] = a == k; o[q] = h(PAL[pal][k - 1])
    return o


def main():
    im = np.zeros((36, 18 * 16, 4), np.uint8)
    for i, k in enumerate(SP.ORDER):
        for f in range(2): im[f * 18:f * 18 + 18, i * 18:i * 18 + 18] = rgba(SP.E[k][f], PM[k])
    im[:18, 14 * 18:15 * 18] = rgba(SP.HERO[0][7:23], 0)
    Image.fromarray(im).save(R + "/theme/assets/creatures.png", optimize=True)
    F = dict(sig0=0x600, sig1=0x601, sig2=0x602, sig3=0x603, mode=0x604, stage=0x605, en=0x606, enmax=0x607, town=0x608, hp=0x609, chain=0x60A, best=0x60B, score=0x60C, left=0x60E, total=0x60F, boss=0x610, bhp=0x611, bmax=0x612, px=0x613, wind=0x614, clock=0x615, sub=0x616, cards=0x617, auto=0x618, pause=0x619, rank=0x61A, clear=0x61B, lag=0x61C, tens=0x61D, kills=0x61E, cev=0x61F, cpk=0x620, put=0x621, card=0x622, bopen=0x623, page=0x624, leak=0x625, lang=0x626, diff=0x627, saved=0x628, hpmax=0x629, seq=0x6A0, ack=0x6A5, ans=0x6A6, heart=0x6A7)
    P = [dict(id=k, type="u16_le" if k == "score" else "u8", size=2 if k == "score" else 1, addresses=dict(default="0x%04X" % a)) for k, a in F.items()]
    for i in range(12):
        for j, k in enumerate(("eta", "lane", "kind", "count", "mod", "token")): P.append(dict(id="q%d_%s" % (i, k), type="u8", size=1, addresses=dict(default="0x%04X" % (0x640 + i * 6 + j))))
    for i in range(8):
        for j, k in enumerate(("lo", "hi", "chain", "flag")): P.append(dict(id="r%d_%s" % (i, k), type="u8", size=1, addresses=dict(default="0x%04X" % (0x6B0 + i * 4 + j))))
    crc = json.load(open(R + "/game.json"))["crc"]
    json.dump(dict(id="KZMC", name="風待ちの砦", platform="NES", gameIds=[crc], dataPoints=P), open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)


main()
