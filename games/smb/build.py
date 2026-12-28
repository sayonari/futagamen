"""スーパーマリオの素材：フォント（数字・英字），アイテムの絵，全コースの全体図．
先に python3 games/smb/capture_levels.py と games/smb/capture_items.py で .cache/smb/ に絵を作っておく．"""
import json, os, shutil
from PIL import Image
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[256 + i] for i in range(48)], os.path.join(theme, "assets", "font.png"))
    shutil.copy(os.path.join(g["cache"], "items.png"), os.path.join(theme, "assets", "items.png"))
    src = os.path.join(g["cache"], "levels"); dst = os.path.join(theme, "assets", "levels"); os.makedirs(dst)
    infos = json.load(open(os.path.join(src, "levels.json")))
    for i in infos:
        Image.open(os.path.join(src, i["file"])).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(dst, i["file"]), optimize=True)
    with open(os.path.join(theme, "assets", "levels.js"), "w") as f:
        f.write("window.SMB_LEVELS=" + json.dumps(infos, separators=(",", ":")) + ";")
