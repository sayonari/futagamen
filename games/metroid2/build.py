"""メトロイドII の素材．どれも手元の ROM から作る（dist/ にだけ置く）
  assets/data.js … 面・扉・敵の場所・マスの表・絵（ROM のその部分．下画面の中で world.js が地図に組み立てる）
  assets/pic.png … メトロイドの絵と道具の絵"""
import base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import m2rom as M
from m2rom import at, tiles

SPR = [(0xA0, (8, 0x59BC), "metroid"), (0xA4, (8, 0x59BC), "alpha"), (0xB0, (8, 0x5DBC), "gamma"), (0xB3, (8, 0x61BC), "zeta"), (0xBF, (8, 0x65BC), "omega"), (0xA5, (8, 0x59BC), "egg")]
PAL = {"metroid": ("d8ffb0", "ff6070", "207038"), "alpha": ("fff0a0", "f08830", "602010"), "gamma": ("ffd0e8", "e84888", "501038"), "zeta": ("c8f0ff", "3890e0", "102858"), "omega": ("e8d0ff", "9050d8", "281048"), "egg": ("e8ffc0", "60c050", "184820")}
ITEM = ["plasma", "ice", "wave", "spazer", "bomb", "screw", "varia", "hijump", "space", "spider", "spring", "ball", "missile"]
IP = {"plasma": ("ffe0f0", "f060a0", "501030"), "ice": ("e0f8ff", "50a8f0", "102860"), "wave": ("f0e0ff", "a060e8", "301060"), "spazer": ("fff0b0", "f0a020", "502800"), "bomb": ("fff8d0", "f08040", "401808"), "screw": ("d8ffd8", "40b868", "083818"), "varia": ("ffe8b0", "f07028", "481800"), "hijump": ("f8ffb8", "88c030", "284008"), "space": ("e8f0ff", "6890e8", "182858"), "spider": ("ffd8d8", "e85050", "400810"), "spring": ("e0fff8", "30b8a8", "083838"), "ball": ("ffffff", "c8b070", "403010"), "missile": ("ffe8e0", "e04838", "401010")}


def build(g, theme, rom):
    r = M.Rom(rom); out = os.path.join(theme, "assets"); b64 = lambda b, a, z: base64.b64encode(bytes(rom[at(b, a):at(b, a) + z - a])).decode()
    D = ['"%d":[%d,"%s"]' % (k, a, b64(b, a, z)) for k, b, a, z in [(b, b, 0x4000, 0x8000) for b in range(9, 16)] + [(3, 3, 0x42E0, 0x6260), (5, 5, 0x42E5, 0x55C0), (7, 7, 0x4000, 0x7790), (8, 8, 0x4000, 0x8000)]]
    open(os.path.join(out, "data.js"), "w").write("window.M2D={" + ",".join(D) + "};\n"); sheet = np.zeros((128, 256, 4), np.uint8); P = {}
    def put(q, pal, x, y):
        for v in (1, 2, 3): sheet[y:y + q.shape[0], x:x + q.shape[1]][q == v] = [int(pal[v - 1][i:i + 2], 16) for i in (0, 2, 4)] + [255]
    x = 0
    for i, gfx, n in SPR: q = r.sprite(i, gfx); put(q, PAL[n], x, 0); P[n] = [x, 0, q.shape[1], q.shape[0]]; x += q.shape[1] + 2
    t = tiles(rom[at(7, 0x7790):][:0x400])
    for k, n in enumerate(ITEM): q = np.block([[t[k * 4], t[k * 4 + 1]], [t[k * 4 + 2], t[k * 4 + 3]]]); X, Y = k % 14 * 18, 96; put(q, IP[n], X, Y); P[n] = [X, Y, 16, 16]
    Image.fromarray(sheet).save(os.path.join(out, "pic.png"), optimize=True); open(os.path.join(out, "data.js"), "a").write("window.M2P=" + str(P).replace("'", '"') + ";\n")
    f = tiles(rom[at(6, 0x4D20):][:0xA0]); import gamelib; gamelib.font_png([q != q[7, 7] for q in f], os.path.join(out, "font.png"))      # 数字（画面の下の帯の字）
