"""ロックマン6 解析用の共通部品（撮影・番地探しのスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
GID = "rockman6"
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




N_CHOICE = 12
WNAMES = "P YS WS BA FB PB KC ST CF BT JET POW".split()     # 下画面の選択肢：0〜9＝武器番号 $699，10＝ジェット，11＝パワー（合体 $9B＝1，2）
CHR_OFF = 3415         # セーブステート内の CHR-RAM の位置（ロックマンの絵 256 バイトを ROM から取り，セーブステートから探して実測）
SLOTS = tuple(range(0x3A1, 0x3A8))     # ロックマンの弾などの枠（1〜7．0＝空）

import tables


def chr_ram(nes, lo=0, hi=0x2000):
    """PPU のパターンテーブル（CHR-RAM）をセーブステートから読む（解析・検証用．実機の下画面からは読めない）"""
    return nes.save_state()[0][CHR_OFF + lo:CHR_OFF + hi]


def all_weapons(nes, en=0x1B):
    """武器8つ・ビート・合体2つを全部持たせる（エネルギーは $1B が満タン．$80＝持っていない）"""
    for a in range(0x689, 0x692): nes.poke(a, en)
    nes.poke(0x694, nes.ram[0x694] | 1); nes.poke(0x695, nes.ram[0x695] | 1)
    nes.run(2)


def in_menu(nes): return bool(nes.ram[0x23] & 0x80)


def menu_switch(nes, k):
    """ゲーム本来のポーズ画面で選択肢 k に切り替える（十字キーで動かして A で決める．合体は演出が 8 秒ほどある）"""
    nes.press("start", 5, 60); assert in_menu(nes), "ポーズ画面が開かない"
    if k >= 10 or (k == 0 and nes.ram[0x9B]):
        form = k - 9 if k >= 10 else 0
        for _ in range(3):
            if nes.ram[0x9B] == form: break
            nes.press("right", 4, 12)
        assert nes.ram[0x9B] == form, "合体を選べない"
    else:
        nes.press("down", 4, 12)
        col, row = divmod(k, 5)
        if nes.ram[0x6A2] != col: nes.press("right", 4, 12)
        for _ in range(8):
            if nes.ram[0x6A3] == row: break
            nes.press("down", 4, 12)
        assert nes.ram[0x699] == k, "武器を選べない（%d → %d）" % (k, nes.ram[0x699])
    nes.press("a", 4, 2)
    for i in range(1200):
        nes.run(1)
        if not in_menu(nes): break
    assert not in_menu(nes), "ポーズ画面が閉じない"
    settle(nes)


def settle(nes, lim=300):
    """絵の読み込み待ち行列が空になるまで進める"""
    for i in range(lim):
        r = nes.ram
        if r[0x7F8] == r[0x7F9] and r[0x84] == 0 and i > 2: return
        nes.run(1)
    raise AssertionError("絵の読み込みが終わらない")
