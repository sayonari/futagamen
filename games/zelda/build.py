"""ゼルダの伝説1の素材：フォント，道具の絵，地上の全体マップ．
絵は CHR-RAM で ROM から直接は取れないので，先にゲーム画面から撮っておく（games/zelda/ で実行）：
  python3 capture_overworld.py   … .cache/zelda/overworld.png（数分）
  python3 capture_assets.py      … .cache/zelda/font.png，icons.png，icons.json"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib


def build(g, theme, rom):
    c = g["cache"]; a = os.path.join(theme, "assets")
    for f in ("overworld.png", "font.png", "icons.png", "icons.json"):
        assert os.path.exists(os.path.join(c, f)), "素材がありません．games/zelda/ で capture_overworld.py と capture_assets.py を実行してください"
    # フォント：濁点・半濁点はゲームではマスの左上にあり，文字の右上のマスに置かれる．
    # 共通ライブラリは「真上のマス」に置くので，印をマスの右下へ寄せて文字の右肩に付いて見えるようにする
    font = np.array(Image.open(os.path.join(c, "font.png")))
    for idx in (94, 95):
        r, col = divmod(idx, 16); cell = font[r * 8:r * 8 + 8, col * 8:col * 8 + 8].copy()
        ys, xs = np.nonzero(cell[:, :, 3]); h, w = ys.max() + 1, xs.max() + 1
        new = np.zeros_like(cell); new[8 - h:, 8 - w:] = cell[:h, :w]
        font[r * 8:r * 8 + 8, col * 8:col * 8 + 8] = new
    Image.fromarray(font).save(os.path.join(a, "font.png"), optimize=True)
    shutil.copy(os.path.join(c, "icons.png"), os.path.join(a, "icons.png"))
    names = json.load(open(os.path.join(c, "icons.json")))
    with open(os.path.join(a, "icons.js"), "w") as f:
        f.write("window.ZELDA_ICONS=" + json.dumps(names, separators=(",", ":")) + ";")
    world = Image.open(os.path.join(c, "overworld.png")).convert("RGB")          # 4096×1408（1画面 256×176）
    # 拡大表示用（1画面 128×88）と全体表示用（1画面 40×28）
    world.resize((2048, 704), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=48).save(os.path.join(a, "map.png"), optimize=True)
    world.resize((640, 224), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(a, "map_s.png"), optimize=True)
