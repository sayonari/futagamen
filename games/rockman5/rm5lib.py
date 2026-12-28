"""ロックマン5 解析用の共通部品（撮影・番地探しのスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
GID = "rockman5"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
CACHE = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2elib


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ作り，状態の読み込みで場面を切り替える（e2elib と同じものを使う）"""
    return e2elib.nes_at(GID, name)


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))


def sheet(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(a).save(os.path.join(CACHE, path))


def diff(a, b, lo=0, hi=0x800, skip=()):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i] and i not in skip]


def find(ram, seq):
    n = len(seq)
    return ["%03X" % i for i in range(0x800 - n) if list(ram[i:i + n]) == list(seq)]




N_WEAPON = 13
WNAMES = "P WW GA CE NB SA PS GH CK SC RC RJ BT".split()
CURSOR = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 6]     # 武器番号 → ポーズ画面のカーソル番号 $50（表 $85E1 の逆）
PAL_TABLE = 0x254B     # 武器の色：4バイト×カーソル番号（先頭3バイトが $611〜$613 に入る．うち後ろ2つが変わる色）
BANK_TABLE = 0x25F1    # 武器の絵：スプライト用 CHR バンク（$ED に入る 1KB バンク番号）×カーソル番号


def all_weapons(nes, en=0x9C):
    for a in range(0xB1, 0xBD): nes.poke(a, en)
    nes.run(2)


def menu_switch(nes, w):
    """ゲーム本来のポーズ画面で武器 w に切り替える．色はカーソルを動かしたときに決まるので，隣のカーソル位置を入れてから十字キーで1つ動かして閉じる"""
    c = CURSOR[w]
    nes.press("start", 5, 90)
    if c in (0, 8): nes.poke(0x50, c + 1); nes.press("up", 4, 20)
    else: nes.poke(0x50, c - 1); nes.press("down", 4, 20)
    assert nes.ram[0x50] == c, "ポーズ画面のカーソルが想定どおりに動かない（%d → %d）" % (c, nes.ram[0x50])
    nes.press("start", 5, 130)


DMG_OFF = 0x0800       # ダメージ表：武器 w の表はバンク w の $A800 から 256 バイト（敵番号で引く．ビット7 は別の印）
FACE_AT = {2: (0, 0), 0: (0, 1), 7: (0, 2), 5: (1, 0), 6: (1, 2), 1: (2, 0), 4: (2, 1), 3: (2, 2)}   # ステージ番号 → 選択画面の(段,列)
MOVES = {(0, 0): ("left", "up"), (0, 1): ("up",), (0, 2): ("right", "up"), (1, 0): ("left",), (1, 2): ("right",), (2, 0): ("left", "down"), (2, 1): ("down",), (2, 2): ("right", "down")}
