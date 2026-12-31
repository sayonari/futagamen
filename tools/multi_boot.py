"""お気に入りの SFC・GB を全部 Mac で起動し，題名の画面まで行くか・1コマの時間・音・途中保存・メモリの読み書きを調べる
  python3 tools/multi_boot.py [sfc|gb] [名前の一部]  → .cache/multi/boot/<機種>/<CRC>.png（6 枚並べ）と .cache/multi/boot/<機種>.json"""
import json, os, pickle, subprocess, sys, time, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from nesrun import Nes, ROOT
OUT = os.path.join(ROOT, ".cache", "multi", "boot")


def one(sysname, name):
    import retro
    from PIL import Image
    p = os.path.join(ROOT, "roms", sysname, name); fav = json.load(open(os.path.join(ROOT, "roms", "favorites.json")))[sysname][name]; r = {"name": name, "fav": fav}
    r["crc"] = "%08X" % zlib.crc32(retro.body(open(p, "rb").read(), sysname)); r["crcOk"] = r["crc"] == fav["crc"]
    t = time.time(); nes = Nes(rom=p); r["loadMs"] = round((time.time() - t) * 1000); nes.sound = []; shots, ms = [], []
    def run(n):
        for _ in range(n): a = time.perf_counter(); nes.run(1); ms.append((time.perf_counter() - a) * 1000)
    def snap(): shots.append(nes.frame.copy())
    run(300); snap(); run(400); snap(); run(500); snap()                      # 触らずに 20 秒
    for k in range(3):
        nes.hold("start"); run(6); nes.pad = 0; run(75); nes.hold("a"); run(6); nes.pad = 0; run(150); snap()      # START と A を3回
    s = np.concatenate(nes.sound); r["sound"] = int(np.abs(s.astype(int)).max()); nes.sound = None
    m = np.array(ms[60:]); r.update(ms=round(float(m.mean()), 3), p99=round(float(np.percentile(m, 99)), 3), size="%dx%d" % shots[-1].shape[1::-1])
    # 途中保存：保存 → 進める → 戻す → 同じだけ進めて，同じ絵と同じ RAM になるか
    st = nes.save_state(); nes.run(90); a = nes.frame.copy(), nes.ram; nes.load_state(st); nes.run(90); r["state"] = bool(np.array_equal(a[0], nes.frame) and np.array_equal(a[1], nes.ram)); r["stateKB"] = len(st[0]) // 1024
    base = 0x7E0000 if sysname == "sfc" else 0xC000; old = nes.peek(base + 0x100)[0]; r["poke"] = bool(nes.poke(base + 0x100, old ^ 0x5A) and nes.peek(base + 0x100)[0] == old ^ 0x5A); r["sramKB"] = len(nes.sram) / 1024; r["vram"] = int((nes.vram > 0).sum()); r["battery"] = nes.lib.retro_get_memory_size(0) / 1024
    h, w = max(x.shape[0] for x in shots), max(x.shape[1] for x in shots); im = Image.new("RGB", (w * 3, h * 2))
    for i, x in enumerate(shots): im.paste(Image.fromarray(x), (i % 3 * w, i // 3 * h))
    r["blank"] = [bool(x.std() < 2) for x in shots]; r["changes"] = len({x.tobytes() for x in shots}); im.save(os.path.join(OUT, sysname, r["crc"] + ".png")); return r


if __name__ == "__main__":
    if sys.argv[1] == "-1": print("RESULT" + json.dumps(one(*sys.argv[2:4]), ensure_ascii=False)); sys.exit()
    for sysname in ([sys.argv[1]] if len(sys.argv) > 1 else ["sfc", "gb"]):
        os.makedirs(os.path.join(OUT, sysname), exist_ok=True); names = sorted(json.load(open(os.path.join(ROOT, "roms", "favorites.json")))[sysname]); res = []
        for n in names:
            if len(sys.argv) > 2 and sys.argv[2] not in n: continue
            try: q = subprocess.run([sys.executable, os.path.abspath(__file__), "-1", sysname, n], capture_output=True, text=True, timeout=300)
            except subprocess.TimeoutExpired: res.append({"name": n, "err": "時間切れ"}); print("NG", n); continue
            l = [x for x in q.stdout.split("\n") if x.startswith("RESULT")]; r = json.loads(l[0][6:]) if l else {"name": n, "err": "終了 %d %s" % (q.returncode, (q.stderr.strip().split("\n") or [""])[-1][:200])}
            res.append(r); print(n[:44], {k: v for k, v in r.items() if k not in ("name", "fav")}, flush=True)
        if len(sys.argv) <= 2: json.dump(res, open(os.path.join(OUT, sysname + ".json"), "w"), ensure_ascii=False, indent=1)
