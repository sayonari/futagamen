"""ロックマン4 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman4/capture.py を実行して .cache/rockman4/assets/（ロックマンの絵・ボスの顔・フォント・パスワードの決まり）を作っておく．
  romdata.js  武器ごとの色（$612/$613 に入れる値），武器の絵（スプライト用タイル $90〜$9F の16枚），敵ごとのダメージ表，パスワードの決まり，画面用の色
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import json, os, shutil, sys
import numpy as np
from PIL import Image
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

PAL_TABLE = 0x79B04
N_WEAPON = 14
DMG_BANK0 = 0x20       # ダメージ表：武器 w の表はバンク（$20＋w）の $B700 から 256 バイト（敵番号で引く）
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rmmap, romstage

ITEMS = {0x5A: "L", 0x5B: "l", 0x7A: "W", 0x7B: "w", 0x7C: "1", 0x31: "1", 0x56: "E", 0x32: "E", 0x7D: "S", 0x7E: "S"}      # 物の種類 → 絵の記号（NOTES.md「面の地図の表」）


def kind(prg):
    """敵は，物の表（$703BF＝体力）で体力のある物だけ三角の印にする"""
    return lambda t, s: ITEMS.get(t) or ("e" if t < 0x90 and 0 < prg[0x703BF + t] < 28 else None)


def rgb_from_rock(cache, n):
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0 = rock[:, 0:24, :3].astype(int); diff = np.zeros((24, 24), bool)
    for w in range(1, n): diff |= (rock[:, w * 24:w * 24 + 24, :3].astype(int) != a0).any(-1)
    groups = {}
    for y, x in zip(*np.where(diff)): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    return [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(n)]


def build(g, theme, rom):
    import importlib.util
    spec = importlib.util.spec_from_file_location("rm4tables", os.path.join(g["dir"], "tables.py")); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    assert prg[PAL_TABLE:PAL_TABLE + 4] == bytes([0x0F, 0x2C, 0x11, 0x0F]), "武器の色の表が想定の場所にない"
    data = {"pal": [[prg[PAL_TABLE + 4 * w + 1], prg[PAL_TABLE + 4 * w + 2]] for w in range(N_WEAPON)]}
    sets, tiles = [], []
    for w in range(N_WEAPON):
        t = list(T.weapon_tiles(prg, w))
        if t not in tiles: tiles.append(t)
        sets.append(tiles.index(t))
    data["sets"] = sets; data["tiles"] = tiles
    tab = [prg[(DMG_BANK0 + w) * 0x2000 + 0x1700:][:256] for w in range(N_WEAPON)]
    assert tab[0][0x8D] == 1 and tab[9][0x8D] == 4, "ダメージ表が想定の場所にない"
    data["dmg"] = {oid: [tab[w][oid] for w in range(N_WEAPON)] for oid in range(256) if any(tab[w][oid] for w in range(N_WEAPON))}
    for f in ("rock.png", "faces.png", "font.png", "password.json"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/%s/capture.py を実行してください（%s が無い）" % (g["id"], f)
    for f in ("rock.png", "faces.png", "font.png"): shutil.copy(os.path.join(cache, f), assets)
    data["pw"] = json.load(open(os.path.join(cache, "password.json")))
    data["rgb"] = rgb_from_rock(cache, N_WEAPON)
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    rmmap.write(romstage.Stages("rockman4", prg, rom[16 + len(prg):]), range(16), kind(prg), assets)
