"""忍者龍剣伝GB の素材：場面ごとの カメラの動く範囲（バンク 5．面ごとの表の番地は $C074 に入る物と同じ）"""
import json, os
TBL = [0x6707, 0x674F, 0x67D9, 0x684B, 0x68D5]


def build(g, theme, rom):
    b = lambda a: rom[0x10000 + a]; w = lambda a: b(a) | b(a + 1) << 8
    R = [[[b(w(t + r * 6) + j) for j in range(6, 10)] for r in range(23)] for t in TBL]
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.NINJA=" + json.dumps(R, separators=(",", ":")) + ";\n")
