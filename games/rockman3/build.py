"""ロックマン3 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman3/capture.py を実行して .cache/rockman3/assets/（ロックマンの絵・ボスの顔）を作っておく．
  font.png    数字と英大文字（CHR-ROM の 1KB バンク $7C）
  romdata.js  武器ごとの色（$612/$613 に入れる値）とスプライトの絵のバンク番号（$EB），敵ごとのダメージ表，パスワードのマスの表，画面用の色
  rock.png / faces.png  capture.py が作った絵
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib

FONT_BANK = 0x7C       # 1KB バンク番号．タイル 0〜9 が数字，10〜35 が A〜Z
PAL_TABLE = 0x4641     # 武器の色：4バイト×12（先頭3バイトが $611〜$613 に入る）
BANK_TABLE = 0x4634    # 武器の絵のバンク（$EB に入る値）×12
DMG_PTR = 0x3838D      # ダメージ表の場所：下位12バイト，続いて上位12バイト（武器ごと．表はバンク $0A の中に 256 バイトずつ）
PW_TABLE = 0x69B1      # パスワードのマスの表（23バイト）
N_WEAPON = 12
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rmmap, romstage

ITEMS = {0x50: "L", 0x51: "l", 0x52: "W", 0x53: "w", 0x54: "E", 0x55: "1"}      # 物の種類 → 絵の記号．items.py で，取って増えた物を確かめた


def kind(prg):
    """敵は，物の表（バンク0 の $A400＝体力）で体力のある物だけ三角の印にする"""
    return lambda t, s: ITEMS.get(t) or ("e" if t < 0x40 and 0 < prg[0x400 + t] < 28 else None)


def rgb_from_rock(cache, n):
    """武器ごとのロックマンの絵から，色が変わる2か所の画素を拾って画面用の色にする"""
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0 = rock[:, 0:24, :3].astype(int); diff = np.zeros((24, 24), bool)
    for w in range(1, n): diff |= (rock[:, w * 24:w * 24 + 24, :3].astype(int) != a0).any(-1)
    groups = {}
    for y, x in zip(*np.where(diff)): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    return [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(n)]


def build(g, theme, rom):
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    tiles = gamelib.chr_tiles(rom)[FONT_BANK * 64:FONT_BANK * 64 + 36]
    gamelib.font_png(tiles, os.path.join(assets, "font.png"), plane=1)
    assert prg[PAL_TABLE - 1:PAL_TABLE + 3] == bytes([0x0F, 0x0F, 0x2C, 0x11]), "武器の色の表が想定の場所にない"
    assert prg[BANK_TABLE:BANK_TABLE + 4] == bytes([1, 2, 7, 3]), "武器の絵のバンクの表が想定の場所にない"
    data = {"pal": [[prg[PAL_TABLE + 4 * w + 1], prg[PAL_TABLE + 4 * w + 2]] for w in range(N_WEAPON)],
            "bank": list(prg[BANK_TABLE:BANK_TABLE + N_WEAPON])}
    at = DMG_PTR + (0x22 if g.get("tag") == "us" else 0)      # 米国版は 34 バイト後ろ（中身は同じ）
    ptr = [prg[at + w] | prg[at + 12 + w] << 8 for w in range(N_WEAPON)]
    assert all(0xA000 <= p < 0xC000 and p & 0xFF == 0 for p in ptr), "ダメージ表の場所が想定と違う"
    tab = [prg[0x0A * 0x2000 + p - 0xA000:][:256] for p in ptr]
    data["dmg"] = {oid: [tab[w][oid] for w in range(N_WEAPON)] for oid in range(256) if any(tab[w][oid] for w in range(N_WEAPON))}
    t = prg[PW_TABLE:PW_TABLE + 23]
    assert max(t) < 36 and len(set(t[13:])) == 10, "パスワードの表が想定の場所にない"
    data["pw"] = {"a": list(t[0:6]), "b": list(t[6:12]), "w": t[12], "et": list(t[13:23])}
    for f in ("rock.png", "faces.png"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/%s/capture.py を実行してください（%s が無い）" % (g["id"], f)
        shutil.copy(os.path.join(cache, f), assets)
    data["rgb"] = rgb_from_rock(cache, N_WEAPON)
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    rmmap.write(romstage.Stages("rockman3", prg, rom[16 + len(prg):]), range(18), kind(prg), assets)
