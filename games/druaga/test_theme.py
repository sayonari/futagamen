"""下画面を画面なしで動かし，全60階 × ヒント3段階 × タブ4つ × 日英 × ext の有無で，エラーと訳し漏れが無いこと，ゲームへ何も書かないこと，宝箱までの数え方を見る
  python3 tools/build.py druaga && python3 games/druaga/test_theme.py"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
g = gamelib.game("druaga"); ng = 0; n = 0; miss = set()
B = dict(floor=1, lives=2, t0=0x61, t1=0x65, t2=0x60, t3=0x60, t4=0x60, key=0, chest=0, taken=0, play=1, xh=1, xl=2, y=0xB0, sxh=0, sxl=0xF9, sy=0xB0, kxh=0, kxl=0xB1, ky=0x98, dc=5, dr=6, mat=0)
B.update({"i%d" % i: 0 for i in range(1, 59)}); X = dict(ura=0, kn=0, bs=0, bw=0, mg=0, st=0, br=0, sec=0, cor=0, **{"k%d" % i: 0 for i in range(8)})
for lang in ("ja", "en"):
    for lv in (0, 1, 2):
        p = subprocess.Popen(["node", os.path.join(R, "tools/harness.js"), g["theme_dist"], "?lang=%s&lv=%d" % (lang, lv)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); p.stdout.readline()
        def send(**m):
            global ng, n
            p.stdin.write(json.dumps(m) + "\n"); p.stdin.flush(); r = json.loads(p.stdout.readline()); n += 1
            if r["err"] or r["w"]: ng += 1; print("だめ", lang, lv, m if "tap" in m else m["v"]["floor"], r["err"], r["w"])
            miss.update(r.get("missing") or []); return r
        for tab in range(4):
            send(v=B); send(tap=[40 + tab * 80, 228])
            for f in range(0, 61):
                for ext in (0, 1):
                    for o in ({}, {"key": 1}, {"chest": 1}, {"taken": 56}, {"kn": 3, "k0": 0x21, "k1": 0x29, "k2": 1, "st": 1, "cor": 5, "sec": 4}, {"ura": 1}, {"i%d" % i: 1 for i in range(1, 59)}):
                        if tab and o and not ext: continue
                        send(v={**B, **(X if ext else {k: 0 for k in X}), **o, "floor": f, "_ext": ext})
            for x in range(20, 320, 60):
                for y in range(10, 210, 22): send(tap=[x, y])
        p.stdin.close(); p.wait()
print("回数", n, "だめ", ng, "訳し漏れ", len(miss)); [print("  ", json.dumps(m, ensure_ascii=False)) for m in sorted(miss)]
sys.exit(1 if ng or miss else 0)
