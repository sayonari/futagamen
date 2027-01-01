"""ロックマン6 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman6/capture.py を実行して .cache/rockman6/assets/（ロックマンの絵・ボスの顔・フォント）を作っておく．
  romdata.js  選択肢12個（武器10＋ジェット＋パワー）ごとの 合体の番号・武器番号・絵の組の番号・色，絵の組の送り先，
              ポーズ画面を開ける再開番地，ボスのダメージ表，パスワードの表，画面用の色
番地（PRG 内の位置）は tables.py と NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import importlib.util, json, os, shutil
import numpy as np
from PIL import Image
import gamelib

N_CHOICE = 12
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rmmap, romstage6
ITEMS = {0x1D: "E", 0x37: "1", 0x39: "L", 0x38: "l", 0x4A: "W", 0x49: "w"}      # 物の種類 → 絵の記号（処理を読んだ．NOTES.md「面の地図の表」）


def rgb_from_rock(cache, n):
    """武器（色だけが違う n 個）の絵から，変わる色2つを拾う"""
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0 = rock[:, 0:24, :3].astype(int); diff = np.zeros((24, 24), bool)
    for w in range(1, n): diff |= (rock[:, w * 24:w * 24 + 24, :3].astype(int) != a0).any(-1)
    groups = {}
    for y, x in zip(*np.where(diff)): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    return [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(n)]


def build(g, theme, rom):
    spec = importlib.util.spec_from_file_location("rm6tables", os.path.join(g["dir"], "tables.py")); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    ch = [T.choice(prg, k) for k in range(N_CHOICE)]
    assert ch[0]["sets"] == [0] and ch[0]["pal"] == [0x2C, 0x11] and ch[0]["palId"] == 9 and ch[10]["form"] == 1 and ch[11]["form"] == 2, "武器の表が想定の場所にない"
    sets = {}
    for c in ch:
        for s in c["sets"]:
            ppu, n, data = T.chr_set(prg, s)
            sets[s] = {"end": ppu + n * 16, "bank": (prg[T.B37 + s * 4 + 3] & 0x7E) >> 1}
    dmg = T.boss_damage(prg)
    assert dmg[0][4] == 4 and dmg[3][2] == 4 and dmg[7][6] == 4, "ボスのダメージ表が想定と違う"
    # app.js に書いてある表（倒した印，入手する武器，文字板）が ROM の表と同じか
    assert T.stage_flags(prg) == [[0, 1], [1, 1], [3, 1], [2, 1], [1, 2], [0, 2], [3, 2], [2, 2]], "倒した印の表が想定と違う"
    assert T.stage_weapons(prg) == [3, 2, 5, 4, 1, 7, 6, 8] and T.plate_bytes(prg) == [0, 1, 3, 2], "入手する武器・文字板の表が想定と違う"
    data = {"ch": ch, "sets": sets, "pcs": T.pause_pcs(prg), "dmg": dmg, "pw": T.pw_tables(prg)}
    # 自前アプリ用：PPU $1000〜$17FF に入れる絵そのもの．body＝合体ごとの $1000〜$16FF，top＝選択肢ごとの $1700〜$17FF（武器の絵はここだけに入る）
    pages = [T.expect_chr(prg, k) for k in range(N_CHOICE)]
    data["body"] = [list(pages[k][:0x700]) for k in (0, 10, 11)]; data["top"] = [list(p[0x700:]) for p in pages]
    assert all(pages[k][:0x700] == pages[0][:0x700] for k in range(10)), "武器の絵が $1700〜 の外にもある"
    for f in ("rock.png", "faces.png", "font.png"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/%s/capture.py を実行してください（%s が無い）" % (g["id"], f)
        shutil.copy(os.path.join(cache, f), assets)
    data["rgb"] = rgb_from_rock(cache, 10) + [["#d83828", "#f0f0f8"], ["#c02818", "#f8a838"]]
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    rmmap.write(romstage6.Stages6(prg, T), range(16), lambda t, s: ITEMS.get(t), assets)
