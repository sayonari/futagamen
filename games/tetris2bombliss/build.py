"""テトリス2＋ボンブリスの素材：フォント（英大文字・数字・記号）．
絵は CHR-RAM（ROM 内に 8×8 のまま置かれていない）なので，ゲームを起動して名前登録画面まで進め，そこに並ぶ文字を 8×8 に切り出す．
エミュレータは 1 プロセスに 1 つしか作れないので，別プロセスで動かす（結果は .cache/tetris2bombliss/font_src.npy に残して使い回す）．"""
import os, subprocess, sys
import numpy as np
import gamelib

GRAB = r'''
import sys, numpy as np
sys.path.insert(0, sys.argv[1])
from nesrun import Nes
nes = Nes(game="tetris2bombliss"); nes.run(1300)
for i in range(3):
    nes.hold("start"); nes.run(5); nes.pad = 0; nes.run(242)
np.save(sys.argv[2], nes.frame)
'''
ROWS = [(168, "ABCDEFGHIJKLMNOP"), (184, "QRSTUVWXYZ !?.-/"), (200, "0123456789")]        # 画面上の行の位置と並び（左端 x=64，8 ドットおき）
ORDER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ !?.-/"


def build(g, theme, rom):
    src = os.path.join(g["cache"], "font_src.npy")
    if not os.path.exists(src):
        subprocess.run([sys.executable, "-c", GRAB, os.path.join(gamelib.ROOT, "tools"), src], check=True)
    f = np.load(src).astype(int).sum(axis=2) < 450           # 地（明るい灰色）より暗い画素＝文字（カーソルの乗った A は青）
    glyph = {}
    for y, chars in ROWS:
        for i, ch in enumerate(chars): glyph[ch] = f[y:y + 8, 64 + i * 8:72 + i * 8].astype(np.uint8)
    assert glyph["A"].sum() > 10 and glyph["0"].sum() > 10 and glyph[" "].sum() == 0, "名前登録画面を取れていません"
    gamelib.font_png([glyph[c] for c in ORDER], os.path.join(theme, "assets", "font.png"))
