"""ロックマン5 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman5/capture.py を実行して .cache/rockman5/assets/（ロックマンの絵・ボスの顔）を作っておく．
  font.png    数字と英大文字（CHR-ROM の 1KB バンク $C8．タイル $30〜 が数字，$41〜 が A〜Z）
  romdata.js  武器ごとの色（$612/$613 に入れる値）・スプライトの絵のバンク番号（$ED）・ポーズ画面のカーソル番号，敵ごとのダメージ表，パスワードの表，画面用の色
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import importlib.util, json, os, shutil
import numpy as np
from PIL import Image
import gamelib

FONT_BANK = 0xC8
PAL_TABLE = 0x254B     # 武器の色：4バイト×カーソル番号（先頭3バイトが $611〜$613 に入る）
BANK_TABLE = 0x25F1    # 武器の絵のバンク（$ED に入る値）×カーソル番号
CUR_TABLE = 0x25E1     # カーソル番号 → 武器番号
N_WEAPON = 13
DMG_OFF = 0x0800       # ダメージ表：武器 w の表はバンク w の $A800 から 256 バイト
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rmmap, romstage

ITEMS = {0x80: "E", 0x81: "E", 0x82: "M", 0x83: "1", 0x84: "L", 0x85: "l", 0x86: "W", 0x87: "w"}; ITEMS.update({0x88 + i: "V" for i in range(8)})      # 物の種類 → 絵の記号（NOTES.md「面の地図の表」）


def kind(prg):
    """敵は，物の表（$37C82＝体力）で体力のある物だけ三角の印にする"""
    return lambda t, s: ITEMS.get(t) or ("e" if t < 0x80 and 0 < prg[0x37C82 + t] < 28 else None)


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
    spec = importlib.util.spec_from_file_location("rm5tables", os.path.join(g["dir"], "tables.py")); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    tiles = gamelib.chr_tiles(rom)[FONT_BANK * 64:FONT_BANK * 64 + 0x60]
    gamelib.font_png(list(tiles[0x30:0x3A]) + list(tiles[0x41:0x5B]), os.path.join(assets, "font.png"), plane=1)
    cur2w = list(prg[CUR_TABLE:CUR_TABLE + 15])
    assert cur2w[:7] == [0, 1, 2, 3, 4, 5, 12] and cur2w[8:14] == [6, 7, 8, 9, 10, 11], "カーソルと武器の表が想定の場所にない"
    cur = [cur2w.index(w) for w in range(N_WEAPON)]
    assert prg[PAL_TABLE:PAL_TABLE + 3] == bytes([0x0F, 0x2C, 0x11]), "武器の色の表が想定の場所にない"
    data = {"cur": cur, "pal": [[prg[PAL_TABLE + 4 * c + 1], prg[PAL_TABLE + 4 * c + 2]] for c in cur], "bank": [prg[BANK_TABLE + c] for c in cur]}
    tab = [prg[w * 0x2000 + DMG_OFF:][:256] for w in range(N_WEAPON)]
    assert tab[0][0x69] == 1 and tab[4][0x69] == 4, "ダメージ表が想定の場所にない"
    data["dmg"] = {oid: [tab[w][oid] for w in range(N_WEAPON)] for oid in range(256) if any(tab[w][oid] for w in range(N_WEAPON))}
    data["pw"] = T.pw_tables(prg)
    for f in ("rock.png", "faces.png"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/%s/capture.py を実行してください（%s が無い）" % (g["id"], f)
        shutil.copy(os.path.join(cache, f), assets)
    data["rgb"] = rgb_from_rock(cache, N_WEAPON)
    m = __import__("re").search(rb"\xb9(..)\x05\x6d\x85\x6d", prg, 16); at = 0x3C000 + (m.group(1)[0] | m.group(1)[1] << 8) - 0xC000 + 0x79      # 文字板を取ったときに $6D に立つビット（面ごと）
    data["plate"] = list(prg[at:at + 8]); assert sorted(data["plate"]) == [1, 2, 4, 8, 16, 32, 64, 128], "文字板の表が想定と違う"
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    rmmap.write(romstage.Stages("rockman5", prg, rom[16 + len(prg):]), range(16), kind(prg), assets)
