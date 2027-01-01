"""ファイナルファンタジーIII の素材を，手元の ROM の表から作る（撮影はしない）．
  w0〜w4.png … 世界の地図（浮遊大陸は 1 マス 4 点，ほかは 3 点）  art.png・art.js … ジョブの絵（kit.js の K.spr）と，window.F3＝{text: 文字の表, map: 場所の名前, item, mon, job, ent: 世界の入口, tre: 宝箱の中身, cost: ジョブの性質}
  町と洞窟の地図は，遊んでいる間に下画面がメモリから組み立てる（theme/app.js）"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import romdata, gamelib


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); P = gamelib.prg(rom); R = romdata.Rom(P); ent = {}
    for w in (0, 2, 3, 4):
        M = R.world(w); T = R.worldtiles(w); n, z = (128, 4) if w == 0 else (256, 3); S = np.stack([np.asarray(Image.fromarray(t).resize((z, z), Image.BOX)) for t in T]); o = S[M[:n, :n]].transpose(0, 2, 1, 3, 4).reshape(n * z, n * z, 3)
        Image.fromarray(o).quantize(64, dither=0).save(os.path.join(a, "w%d.png" % w), optimize=True); ent[w] = R.entrances(w)
    # 歩く人（ジョブ 22 と，カエル・こびと）．下を向いた1枚
    s = np.zeros((16, 24 * 17, 4), np.uint8); pos = {}; pal = R.at(0, 0x9690, 26 * 4)
    for j in range(24):
        t = romdata.tiles(R.at(14, 0x8000 + j * 0x100, 0x40)); r = s[:, j * 17:j * 17 + 16]; pos["j%d" % j] = [j * 17, 0, 16, 16]
        for q in range(4):        # 上の段と下の段で，色が2つずつ違う
            c = romdata.RGB[np.array([0x0F, 0x0F] + list(pal[j * 4 + (q >> 1) * 2:j * 4 + (q >> 1) * 2 + 2])) & 63]; z = r[(q >> 1) * 8:(q >> 1) * 8 + 8, (q & 1) * 8:(q & 1) * 8 + 8]; z[..., :3] = c[t[q]]; z[..., 3] = (t[q] > 0) * 255
    Image.fromarray(s).save(os.path.join(a, "art.png"), optimize=True)
    D = {"text": {str(k): v for k, v in romdata.TEXT.items()}, "map": [R.title(m) for m in range(512)], "mapid": [P[0x4000 + m * 16 + 2] for m in range(512)], "item": [R.str(0x400 + i) for i in range(200)], "mon": [R.str(0x520 + i) for i in range(232)], "job": [R.str(0x1E2 + i) for i in range(22)], "ent": ent, "tre": [list(R.at(1, 0x9C00, 256)), list(R.at(1, 0x9D00, 256))], "cost": [R.at(57, 0xA000 + j * 8, 1)[0] for j in range(22)], "minlv": [R.at(57, 0xA001 + j * 8, 1)[0] for j in range(22)]}
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.F3=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";")
