"""ロックマン2 解析用の共通部品（撮影・番地探しのスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
CACHE = os.path.join(ROOT, ".cache", "rockman2")
os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)


TAG = __import__("json").load(open(os.path.join(ROOT, "games", "rockman2", "game.json"))).get("tag")      # "us"＝米国版
PAL_TABLE = 0x3D302 if TAG == "us" else 0x3D2FF      # 武器の色の表（build.py と同じ）
_NES = None


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ作り，状態の読み込みで場面を切り替える（作り直すと挙動が乱れる）"""
    global _NES
    if _NES is None:
        _NES = Nes(game="rockman2")
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); nes.run(1)
    return nes


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))


def sheet(frames, path, cols=4, labels=None):
    rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(a).save(os.path.join(CACHE, path))


def diff(a, b, lo=0, hi=0x800):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]


def find(ram, seq):
    n = len(seq)
    return ["%03X" % i for i in range(0x800 - n) if list(ram[i:i + n]) == list(seq)]




def chr_ram(nes, lo=0, hi=0x2000):
    """PPU のパターンテーブル（CHR-RAM）を読む（解析・検証用．セーブステートの中の位置は ROM のファイル名の長さで変わるので使わない．実機の下画面からは読めない）"""
    return nes.vpeek(lo, hi - lo).tobytes()


def weapon_set(prg, bank, page):
    return prg[bank * 0x4000 + (page << 8) - 0x8000:][:256]


def menu_switch(nes, w):
    """ゲーム本来のポーズ画面で武器 w に切り替える（カーソル位置 $FD とページ $FE を直接入れて決定）"""
    nes.press("start", 4, 60)
    nes.poke(0xFD, w + 1 if w <= 5 else w - 5); nes.poke(0xFE, 0 if w <= 5 else 1)
    nes.press("start", 4, 120)


# ステージ選択画面でのカーソル操作（中央から）．番号は $2A の値
SELECT = {0: ("left",), 1: ("up",), 2: ("right",), 3: ("up", "left"), 4: ("up", "right"), 5: ("down",), 6: ("down", "left"), 7: ("down", "right")}


def enter_stage(nes, stage, all_weapons=True):
    """.cache の sel.st（START/PASS WORD の画面）からステージに入り，操作できるようになるまで進める"""
    nes.press("start", 5, 180)
    for b in SELECT[stage]:
        nes.press(b, 5, 20)
    nes.press("start", 5, 120)
    nes.run(700)
    if all_weapons:
        nes.poke(0x9A, 0xFF); nes.poke(0x9B, 7)
    return nes


def to_boss_gate(nes):
    """再開位置 $B0 を 2（ボス前）に固定したまま穴に落ちる等で1回やられ，ボス前の通路から再開する．
    やられ方はステージによるので，呼ぶ側で HP を 0 にできない場合に備え，ここでは「$B0 を固定して待つ」だけ行う"""
    for i in range(900):
        nes.poke(0xB0, 2); nes.run(1)
