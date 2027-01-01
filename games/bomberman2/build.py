"""ボンバーマンIIの素材：capture_art.py が切り出した絵と，ROM の中に生のまま入っているアイテムの絵（$1A246 から 64 バイトずつ．8 番目の「？」は使われていない．米国版も同じ場所）を1枚に詰める"""
import glob, json, os
import numpy as np
from PIL import Image

KIND = ["remote", "speed", "vest", "invinc", "wallp", "bombp", "ticket", "money"]          # $04E3 の 2〜9


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); s = {os.path.basename(f)[:-4]: np.array(Image.open(f).convert("RGBA")) for f in sorted(glob.glob(os.path.join(g["cache"], "art", "*.png"))) if "._" not in f}
    assert "e15" in s and "soft5" in s, "素材がありません．games/bomberman2/ で capture_art.py を実行してください"
    for i, k in enumerate(KIND):
        q = np.frombuffer(rom[16 + 0x1A246 + (i + (k == "money")) * 64:][:64], np.uint8).reshape(4, 2, 8, 1); b = np.unpackbits(q, axis=3); t = b[:, 0] + b[:, 1] * 2; m = np.vstack([np.hstack([t[0], t[1]]), np.hstack([t[2], t[3]])]); im = np.zeros((16, 16, 4), np.uint8)
        for v, c in ((1, (173, 173, 173)), (2, (255, 254, 255)), (3, (0, 0, 0))): im[m == v] = c + (255,)
        s[k] = im
    x = y = row = 0; P = {}; S = np.zeros((300, 256, 4), np.uint8)
    for n, q in sorted(s.items(), key=lambda k: -k[1].shape[0]):
        h, w = q.shape[:2]
        if x + w > 256: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = q; P[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(P, separators=(",", ":")) + ";")
