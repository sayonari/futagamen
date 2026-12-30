"""ロックマン3 解析用の共通部品（撮影・番地探しのスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
GID = "rockman3"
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


TAG = __import__("json").load(open(os.path.join(ROOT, "games", GID, "game.json"))).get("tag")      # "us"＝米国版
N_WEAPON = 12
WNAMES = "P GE NE HA MA TO SN RC SP RM SH RJ".split()
PAL_TABLE = 0x4641     # 武器の色：4バイト×12（先頭3バイトが $611〜$613 に入る．うち後ろ2つが変わる色）
BANK_TABLE = 0x4634    # 武器の絵：スプライト用 CHR バンク（$EB に入る 1KB バンク番号）×12


def all_weapons(nes, en=0x9C):
    for a in range(0xA3, 0xAE): nes.poke(a, en)
    nes.run(2)


def menu_switch(nes, w):
    """ゲーム本来のポーズ画面で武器 w に切り替える（ページ $B4 とカーソル $A1 を直接入れて閉じる）"""
    nes.press("start", 4, 60)
    nes.poke(0xB4, 0 if w < 6 else 6); nes.poke(0xA1, w if w < 6 else w - 6)
    nes.press("start", 4, 150)


def switch_writes(prg, w):
    """下画面が書くのと同じ内容（app.js の doSwitch と同じ順）"""
    p = prg[PAL_TABLE + 4 * w + 1:PAL_TABLE + 4 * w + 3]
    return [(0x612, p[0]), (0x613, p[1]), (0x632, p[0]), (0x633, p[1]), (0x18, 1), (0xEB, prg[BANK_TABLE + w]), (0x1B, 0xFF),
            (0xB4, 0 if w < 6 else 6), (0xA1, w if w < 6 else w - 6), (0xB5, 0), (0xB1, 0x80 | w if w else 0), (0xA0, w)]


PW_TABLE = 0x69B1      # パスワードのマス番号の表（ボスの組4＋ドクロボットの組2 の「片方目」6個，「もう片方」6個，ブレイクマン後1個，E缶 0〜9 の10個）


def pw_model(prg, beat, phase, etank):
    """ゲームのパスワード作成（バンク3 $A8DD〜）と同じ決まり → {マス番号(0〜35): 1 赤 / 2 青}．app.js の pwCells と同じ"""
    a = prg[PW_TABLE:PW_TABLE + 6]; b = prg[PW_TABLE + 6:PW_TABLE + 12]; wily = prg[PW_TABLE + 12]; et = prg[PW_TABLE + 13:PW_TABLE + 23]
    c = {}

    def pair(lo, hi, y):
        if lo and hi: c[a[y]] = 2
        elif lo: c[a[y]] = 1
        elif hi: c[b[y]] = 1
    v = 0xFF if phase else beat
    for i in range(4): pair(v >> (2 * i) & 1, v >> (2 * i + 1) & 1, i)
    if phase:
        v = 0xFF if phase >= 0x12 else beat
        pair(v & 1, v >> 2 & 1, 4); pair(v >> 6 & 1, v >> 7 & 1, 5)
        if phase & 0x80: c[wily] = 1
    c[et[min(9, etank)]] = 1
    return c
