"""ミロンの迷宮組曲の素材（手元の ROM から）：部屋ごとの かくれた物の升目，道具の絵"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import milon

ICON = [0x88, 0x8A, 0x8C, 0x8E, 0xA8, 0xAA, 0xAC, 0xAE, 0xC8, 0xCA, 0xCC, 0xCE]      # 道具 0〜11 の絵（店の画面の番号）


def build(g, theme, rom):
    R = milon.Rom(rom); H = []
    for k in range(14):
        m, honey, bee, note = R.hidden(k); d = R.doors(k); H.append({"m": m, "honey": honey, "bee": bee, "note": note, "key": R.key(k) if k < 7 else None, "door": [[c, [y for y, t in l if t != "0B"][0] if any(t != "0B" for y, t in l) else l[0][0], i] for c, l, i in d]})
    s = milon.unpack(rom, 0x8000 + (R.w(2, 0x4012) & 0x3FFF))[0]; ic = []
    for t in ICON: b = bytearray(); [b.extend(s[((t >> 4) - 8 + j) * 128 + ((t & 15) - 8 + i) * 16:][:16]) for j in range(2) for i in range(2)]; ic.append(base64.b64encode(b).decode())
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.MILON=" + json.dumps({"hid": H, "castle": R.castle(), "icon": ic}, separators=(",", ":")) + ";\n")
