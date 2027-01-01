"""面の地図の素材を theme/assets に書く（ロックマン3〜6 で同じ物を置く）．tiles.png＝面ごとに 256×256 のマスの絵を縦に並べた物，map.js＝window.RM_MAP"""
import json, os
import numpy as np
from PIL import Image


def write(S, stages, kind, assets):
    """kind(種類, 面) → 置く絵の記号（E M 1 L l W w V S e）か None"""
    st, ys, sheet, y = [], [], [], 0; same = {}
    for s in stages:
        q = S.stage(s); key = q["tiles"].tobytes()
        if key not in same: same[key] = y; sheet.append(q["tiles"]); y += 256
        ys.append(same[key]); u, o = {}, []
        for m in q["scr"]:
            t = "" if m is None else "".join(chr(256 + int(v)) for v in np.asarray(m).ravel()); o.append(u.setdefault(t, len(u)))
        ob = [[e[0], e[1], e[2], kind(e[3], s)] for e in q["obj"] if e[0] < len(q["pos"]) and kind(e[3], s)]
        st.append({"s": list(u), "o": o, "p": [[int(p[0]), int(p[1])] for p in q["pos"]], "b": ob, "e": q["end"], "x": q.get("other")})
    Image.fromarray(np.vstack(sheet)).quantize(64, dither=0).save(os.path.join(assets, "tiles.png"), optimize=True)
    with open(os.path.join(assets, "map.js"), "w", encoding="utf-8") as f: f.write("window.RM_MAP=" + json.dumps({"y": ys, "st": st}, ensure_ascii=False, separators=(",", ":")) + ";")
