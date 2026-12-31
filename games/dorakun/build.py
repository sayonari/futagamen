"""ぼくドラキュラくん の素材：手元の ROM から，部屋の並び（バンク 15）と 32×32 のかたまりの組み合わせ（バンク 5），パスワードの料理の名前（0C:4CFC），わざの名前の絵（6:7D42）と，使えるわざの表（0:36D0）を取り出す"""
import base64, json, os
KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"


def build(g, theme, rom):
    b = lambda k: base64.b64encode(rom[k * 0x4000:(k + 1) * 0x4000]).decode(); q = 12 * 0x4000 + 0xCFC; w = ["".join(KANA[c - 0xA0] for c in rom[q + 4 * i:q + 4 * i + 4]) for i in range(22)]; assert w[4] == "とんかつ"
    m = []
    for s in range(1, 9): p = rom[0x36D0 + 2 * s] | rom[0x36D1 + 2 * s] << 8; m.append(list(rom[p:p + 8]))
    n = []
    for k in range(8):
        a = bytearray()
        for i in range(4): t = rom[0x36B0 + 4 * k + i]; a += bytes(16) if t == 255 else rom[6 * 0x4000 + 0x3D42 + t * 16:][:16]
        n.append(base64.b64encode(a).decode())
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.DORAKUN=" + json.dumps({"room": b(15), "block": b(5), "word": w, "mask": m, "name": n}, ensure_ascii=False) + ";\n")
