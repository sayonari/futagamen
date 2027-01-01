"""コナミ ワイワイワールドの素材：顔・武器・持ち物・行き先の絵と，6 つのステージの部屋の絵（capture_*.py がゲーム自身から作る）．
部屋のつながり・出入り口・品・壁は ROM の表から読む（wwmap.py．数だけ）"""
import importlib.util, json, os, shutil
import numpy as np
from PIL import Image
import gamelib


def build(g, theme, rom):
    here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location("wwmap", os.path.join(here, "wwmap.py")); w = importlib.util.module_from_spec(sp); sp.loader.exec_module(w)
    a = os.path.join(theme, "assets"); c = g["cache"]; R = w.Rom(gamelib.prg(rom)); P = {}; S = np.zeros((100, 400, 4), np.uint8)
    def put(n, im, x, y): h, v = im.shape[:2]; S[y:y + h, x:x + v, :3] = im; S[y:y + h, x:x + v, 3] = 255; P[n] = [x, y, v, h]
    F, I, G, T = (np.array(Image.open(os.path.join(c, n + ".png")).convert("RGB")) for n in ("faces", "icons", "gear", "stages"))
    for i in range(8): put("f%d" % i, F[:, i * 16:i * 16 + 16], i * 17, 0); put("w%d" % i, G[:, i * 16:i * 16 + 16], i * 17, 17)
    for i, n in enumerate(("key", "ammo", "viper", "twin")): put(n, I[:, i * 16:i * 16 + 16], 136 + i * 17, 0)
    for i, n in enumerate(("armor1", "armor2", "armor4", "armor8")): put(n, G[:, 128 + i * 16:144 + i * 16], 136 + i * 17, 17)
    for i in range(6): put("s%d" % i, T[:, i * 64:i * 64 + 64], i * 65, 35)
    Image.fromarray(S).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(P, separators=(",", ":")) + ";")
    D = []
    for s, k in enumerate(w.ROOMS):
        room = []; ims = [Image.open(os.path.join(c, "rooms", "%d_%d.png" % (s, r))) for r in range(k)]; A = Image.new("RGB", (max(i.width for i in ims), 192 * k))
        for r, i in enumerate(ims): A.paste(i.convert("RGB"), (0, 192 * r)); room.append({"w": i.width, "link": [l for l in R.links(s, r) if l[3] < 9 and not (l[3] < 4 and l[4] >= k)], "item": R.items(s, r), "grid": ["".join("#" if v == 12 else "%" if v == 13 else "." for v in row) for row in R.solid(s, r)]})
        A.quantize(64, dither=Image.Dither.NONE).save(os.path.join(a, "r%d.png" % s), optimize=True); D.append(room)
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.WW=" + json.dumps({"room": D, "jail": w.JAIL, "boss": w.BOSS, "start": w.START}, separators=(",", ":")) + ";")
