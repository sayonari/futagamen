"""エキサイトバイクの素材：フォント（数字・英大文字．CHR の背景用ページの先頭）と，全 5 コースの全体図．
先に python3 games/excitebike/capture_tracks.py で .cache/excitebike/tracks/ に絵と位置の表を作っておく．"""
import json, os
from PIL import Image
import gamelib


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    gamelib.font_png([tiles[256 + i] for i in range(48)], os.path.join(assets, "font.png"), plane=3)     # 字は色 3（地は色 2）
    src = os.path.join(g["cache"], "tracks")
    assert os.path.exists(os.path.join(src, "tracks.json")), "先に python3 games/excitebike/capture_tracks.py を実行してください"
    infos = json.load(open(os.path.join(src, "tracks.json")))
    for i in infos:
        Image.open(os.path.join(src, i["file"])).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(assets, i["file"]), optimize=True)
    keep = [{"track": i["track"], "lap": i["lap"], "width": i["width"], "file": i["file"], "ed": i["ed"], "h": 152} for i in infos]
    with open(os.path.join(assets, "tracks.js"), "w") as f:
        f.write("window.EB_TRACKS=" + json.dumps(keep, separators=(",", ":")) + ";")
