"""ロックマン（1作目）解析用の共通部品（撮影・番地探し・試験のスクリプトから使う）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "rockman1"
CACHE = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)
_NES = None


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ作り，状態の読み込みで場面を切り替える"""
    global _NES
    if _NES is None:
        _NES = Nes(game=GID)
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); nes.run(1)
    return nes


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))


def sheet(frames, path, cols=4):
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


MENU_POS = [0, 5, 4, 1, 6, 2, 3, 7]      # 武器番号 → 武器選択画面での上からの位置（PRG $1B505 の表と同じ並び．実測）
WNAMES = ["P", "C", "I", "B", "F", "E", "G", "M"]
N_WEAPON = 8
_PRG = None
TAG = __import__("json").load(open(os.path.join(ROOT, "games", GID, "game.json"))).get("tag")      # "us"＝米国版
PAGE_TABLE, G_PAGE, G_BANK = (0x1B39F, 0x1B2E1, 0x1B2EC) if TAG == "us" else (0x1B397, 0x1B2D9, 0x1B2E4)      # 武器の絵の場所の表（build.py と同じ）


def prg():
    global _PRG
    if _PRG is None:
        import gamelib
        _PRG = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
    return _PRG


ANCHOR = 0x1100   # PRG 内の位置．ここから 256 バイトがロックマン自身の絵で，ステージ中はいつも PPU の $0100〜$01FF に入っている（実測）


def chr_ram(nes, lo=0, hi=0x2000):
    """PPU のパターンテーブル（CHR-RAM）をセーブステートから読む（解析・検証用．実機の下画面からは読めない）．
    セーブステートは音の状態によって途中の長さが変わる（効果音やボス曲の間は位置がずれた）ので，固定の位置では読まず，
    いつも PPU に入っているロックマン自身の絵（PRG $1100 からの 256 バイト）を目印に探す．ふだんの位置は 3389"""
    st = nes.save_state()[0]
    o = st.find(prg()[ANCHOR:ANCHOR + 256])
    assert o >= 0, "セーブステートから CHR-RAM を見つけられない（ステージの外？）"
    o -= 0x100
    return st[o + lo:o + hi]


def all_weapons(nes):
    nes.poke(0x5D, nes.ram[0x5D] | 0xFE); nes.run(2)


def menu_switch(nes, w):
    """ゲーム本来の武器選択画面（START）で武器 w に切り替える．いまの武器からカーソルを下へ動かして決定"""
    cur = MENU_POS[int(nes.ram[0x5F])]
    nes.press("start", 4, 60)
    for k in range((MENU_POS[w] - cur) % 8): nes.press("down", 3, 10)
    nes.press("start", 4, 90)


def calm(nes):
    """敵を画面から消す（試験用．敵の枠 $10〜$1F の縦位置を「空き」の印 $F8 にする）．待っているあいだに体当たりされて場面が変わるのを防ぐ"""
    for i in range(0x10, 0x20): nes.poke(0x600 + i, 0xF8)


def to_boss(nes):
    """カットマン面の開始地点から：落下でやられ，再開位置 $AB を $18（ボス前）に固定して通路から再開（状態 A）→ 右へ進んでボス戦の開始（状態 B）まで．
    戻り値は (状態A, 状態B)．呼んだあと nes は状態 B"""
    for t in range(520):
        if t < 10: nes.poke(0x600, 0xF0)
        nes.poke(0xAB, 0x18); nes.run(1)
    assert nes.ram[0x460] == 0x14, "ボス前から再開できなかった"
    nes.run(60)
    a = nes.save_state()
    for t in range(1500):
        nes.hold("right") if t % 40 < 36 else nes.hold("right", "a")
        nes.poke(0x6A, 28); nes.run(1)
        if nes.ram[0x6C1] == 28: break
    nes.pad = 0; nes.run(60)
    assert nes.ram[0x6C1] == 28 and nes.ram[0x3E] >= 5, "ボス戦まで進めなかった"
    return a, nes.save_state()
