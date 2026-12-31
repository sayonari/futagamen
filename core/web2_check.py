"""ブラウザ用のコアが，Mac 用のコアと同じ動きをするか：python3 core/web2_check.py [id…] [--frames 3600]
同じ ROM に同じ操作を入れ，300 コマごとに絵と本体 RAM の指紋を比べる．何も書かなければ games/ のスーファミ・ゲームボーイ全部"""
import json, os, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "tools"))
G = lambda i: json.load(open(os.path.join(R, "games", i, "game.json"), encoding="utf-8"))


def mac(rom, sy, N):
    import numpy as np
    from nesrun import Nes
    nes = Nes(rom=rom); out = []; W, H = (256, 240) if sy == "sfc" else (160, 144)
    for i in range(1, N + 1):
        nes.pad = 8 if i % 120 < 6 else 256 if 60 <= i % 120 < 66 else 0; nes.lib.retro_run()
        if i % 300: continue
        f = np.asarray(nes.frame)[..., :3].astype(np.uint16); h, w = f.shape[:2]
        if w == 512: f = (f[:, ::2] + f[:, 1::2]) // 2; w = 256
        if h > H: f = f[::2]; h = f.shape[0]
        o = np.zeros((H, W, 4), np.uint8); o[..., 3] = 255; y, x = (H - h) // 2, (W - w) // 2; o[y:y + h, x:x + w, :3] = f
        m = nes.peek(*((0x7E0000, 0x20000) if sy == "sfc" else (0xC000, 0x2000))); out.append([zlib.crc32(o.tobytes()), zlib.crc32(m.tobytes())])
    print("@@" + json.dumps(out))


def one(i):
    g = G(i); rom = os.path.join(R, "roms", g["rom"]); a = subprocess.run(["node", os.path.join(R, "core", "web2_test.cjs"), g["system"], rom, str(N)], capture_output=True, text=True); b = subprocess.run([sys.executable, __file__, "--mac", rom, g["system"], str(N)], capture_output=True, text=True)
    try: a = json.loads(a.stdout.strip().split("\n")[-1])
    except ValueError: return i, None, "ブラウザ用が止まった " + a.stderr[-200:]
    if not a["ok"]: return i, a, "読み込めない"
    try: b = json.loads(b.stdout.split("@@")[1])
    except IndexError: return i, a, "Mac 用が止まった " + b.stderr[-200:]
    p = sum(x[0] == y[0] for x, y in zip(a["pics"], b)); m = sum(x[1] == y[1] for x, y in zip(a["pics"], b)); return i, a, "絵 %d/%d　RAM %d/%d" % (p, len(b), m, len(b)) + ("" if p == m == len(b) else "　★違い") + ("" if a["state"] else "　★途中保存")


if __name__ == "__main__":
    if "--mac" in sys.argv: mac(sys.argv[2], sys.argv[3], int(sys.argv[4])); sys.exit()
    N = int(sys.argv[sys.argv.index("--frames") + 1]) if "--frames" in sys.argv else 3600; ids = [x for x in sys.argv[1:] if not x.startswith("--") and not x.isdigit()] or sorted((i for i in os.listdir(os.path.join(R, "games")) if os.path.exists(os.path.join(R, "games", i, "game.json")) and G(i).get("system", "fc") != "fc"), key=lambda i: G(i)["system"])
    ng = 0
    with ThreadPoolExecutor(4) as ex:
        for i, a, s in ex.map(one, ids): ng += "★" in s or "止ま" in s or "ない" in s; print("%-12s %s　%s" % (i, "平均 %.2fms 99%% %.2fms 最大 %.1fms" % (a["ms"], a["p99"], a["max"]) if a and a.get("ms") else "", s), flush=True)
    print("全部 %d 本，違い %d 本" % (len(ids), ng)); sys.exit(1 if ng else 0)
