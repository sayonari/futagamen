"""ブラウザで作った物と Mac で作った物（dist/ か，指定したフォルダ）を，絵は画素，ほかは中身で比べる．
  python3 web/builder/test/compare.py <run.mjs の出力先> [比べる dist/themes の場所] [--md 表の書き出し先]"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = os.path.dirname(os.path.dirname(HERE)); A = sys.argv[1:]; md = A.pop(A.index("--md") + 1) if "--md" in A else None
if md: A.remove("--md")
OUT = A[0]; MAC = A[1] if len(A) > 1 else os.path.join(R, "dist", "themes"); B = json.load(open(os.path.join(HERE, "packs", "builds.json"))); res = {f[:-5]: json.load(open(os.path.join(OUT, "result", f))) for f in os.listdir(os.path.join(OUT, "result"))}
def walk(r): return {os.path.relpath(os.path.join(d, f), r) for d, _, fs in os.walk(r) for f in fs}
def rd(*p): return open(os.path.join(*p), "rb").read()
rows = []; bad = 0
for i in sorted(res, key=lambda i: list(B).index(i)):
    r = res[i]; m = os.path.join(MAC, B[i]["dist"]); w = os.path.join(OUT, i); diff = []
    if not r["ok"]: rows.append((i, "失敗", 0, 0, r)); bad += 1; print(i, "失敗", r["error"]); continue
    th = os.path.join(R, "games", i, "theme"); fm = {f for f in walk(m) if f not in ("ds.js", "vram.js", "theme.json") and not (os.path.exists(os.path.join(th, f)) and rd(th, f) == rd(m, f))}; fw = walk(w); px = 0
    for f in sorted(fm ^ fw): diff.append("%s は%sだけ" % (f, "Mac" if f in fm else "ブラウザ"))
    for f in sorted(fm & fw):
        a, b = rd(m, f), rd(w, f)
        if f.endswith(".png"):
            p, q = (np.array(Image.open(os.path.join(z, f)).convert("RGBA")).astype(int) for z in (m, w)); px += p.shape[0] * p.shape[1]
            if p.shape != q.shape: diff.append("%s 大きさ %s %s" % (f, p.shape, q.shape))
            elif (p != q).any(): diff.append("%s %d/%d画素 最大差%d" % (f, (p != q).any(-1).sum(), p.shape[0] * p.shape[1], abs(p - q).max()))
        elif a != b: diff.append("%s 中身 %d %d バイト" % (f, len(a), len(b)))
    bad += bool(diff); rows.append((i, "ちがう" if diff else "一致", len(fm & fw), px, r))
    if diff: print(i, "ちがう", diff[:12], len(diff))
print("%d 本中 %d 本一致" % (len(rows), len(rows) - bad), " まだ:", [i for i in B if i not in res])
if md:
    with open(md, "w", encoding="utf-8") as f:
        f.write("| ゲーム | 比べた結果 | ファイル数 | 時間 | CPU 時間 | コマ数 | メモリ（仮想） | メモリ（実） |\n|---|---|---|---|---|---|---|---|\n")
        for i, v, n, px, r in rows: f.write("| %s | %s | %d | %.1f秒 | %.1f秒 | %d | %dMB | %dMB |\n" % (i, v, n, r["ms"] / 1000, r.get("cpu", 0), r["stat"]["frames"], r["stat"]["heap"] / 1e6, r.get("rss", 0)) if r["ok"] else "| %s | 失敗 | | | | | | |\n" % i)
