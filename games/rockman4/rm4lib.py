"""ロックマン4 解析用の共通部品（撮影・番地探しのスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
GID = "rockman4"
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




N_WEAPON = 14
WNAMES = "P RC RJ RM TO WI BA DI RI DR DU PH BR SK".split()
CURSOR = [0, 10, 12, 11, 2, 13, 14, 8, 5, 3, 6, 4, 1, 9]     # 武器番号 → ポーズ画面のカーソル番号 $138（表 $9B71 の逆）
PAL_TABLE = 0x79B04    # 武器の色：4バイト×14（先頭3バイトが $631〜$633 に入る．うち後ろ2つが変わる色）
CHR_OFF = 3406         # セーブステート内の CHR-RAM の位置（武器 BR の絵が $1900 に入った状態で ROM の絵を探して実測）
PW_PAIRS = [(4, 12), (5, 6), (7, 13), (8, 10), (9, 11)]      # パスワードで1つの点にまとめられる2個組（武器番号）


from tables import weapon_tiles


def chr_ram(nes, lo=0, hi=0x2000):
    """PPU のパターンテーブル（CHR-RAM）をセーブステートから読む（解析・検証用．実機の下画面からは読めない）"""
    return nes.save_state()[0][CHR_OFF + lo:CHR_OFF + hi]


def all_weapons(nes, en=0x9C):
    for a in range(0xB1, 0xBE): nes.poke(a, en)
    nes.run(2)


def menu_switch(nes, w):
    """ゲーム本来のポーズ画面で武器 w に切り替える（カーソル $138 を直接入れて閉じる）"""
    nes.press("start", 5, 90)
    nes.poke(0x138, CURSOR[w])
    nes.press("start", 5, 130)
