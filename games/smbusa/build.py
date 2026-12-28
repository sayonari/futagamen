"""スーパーマリオUSA の素材：4人の立ち絵．先に python3 games/smbusa/capture_chars.py で .cache/smbusa/chars.png を作っておく．
文字は本体フォントを使う（ゲームのフォントは取り出していない）．"""
import json, os, shutil


def build(g, theme, rom):
    src = os.path.join(g["cache"], "chars.png")
    if not os.path.exists(src): raise SystemExit("先に games/smbusa/capture_chars.py を実行してください")
    shutil.copy(src, os.path.join(theme, "assets", "chars.png"))

    # 選択時の $8451 と描画バンク選択 $FE33 の表を手元の ROM から読む．
    p = rom[16:16 + rom[4] * 16384]
    chars = []
    for c in range(4):
        start = 0x143CD + p[0x143C9 + c]
        chars.append({"stats": list(p[start:start + 23]), "palette": list(p[0x14429 + c * 4:0x1442D + c * 4]),
                      "banks": list(p[0x1FE0E + c * 2:0x1FE10 + c * 2])})
    with open(os.path.join(theme, "assets", "switch.js"), "w") as f:
        f.write("window.USA_SWITCH=" + json.dumps(chars) + ";")
