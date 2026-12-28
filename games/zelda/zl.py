"""ゼルダ1の解析・撮影スクリプトの共通部品．"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "zelda")
os.makedirs(C, exist_ok=True)


def boot():
    """電源投入 → 名前「ア」を登録 → 1番目の記録で開始 → 地上の出発点（画面 $77）で操作できる状態"""
    nes = Nes(game="zelda")
    nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)      # タイトル → 選択 → 名前登録
    nes.press("a", 5, 20)
    for _ in range(3): nes.press("select", 5, 20)                          # 「トウロク オワル」へ
    nes.press("start", 5, 90); nes.press("start", 5, 300)
    assert nes.ram[0x12] == 5 and nes.ram[0xEB] == 0x77, "開始できていません"
    return nes


def start_state():
    """開始直後の状態（.cache/zelda/start.pkl に保存して使い回す）．コアは1プロセスに1つしか作れない"""
    p = os.path.join(C, "start.pkl")
    if os.path.exists(p):
        nes = Nes(game="zelda"); nes.run(5)
        nes.load_state(pickle.load(open(p, "rb"))); nes.run(1)
    else:
        nes = boot(); pickle.dump(nes.save_state(), open(p, "wb"))
    return nes


def montage(frames, cols=4, path=None):
    h, w = frames[0].shape[:2]
    rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * h, cols * w, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); sheet[r * h:(r + 1) * h, c * w:(c + 1) * w] = f
    im = Image.fromarray(sheet)
    if path: im.save(os.path.join(C, path))
    return im


ENTRY = {"L": (-1, 0x70, 0xF0, "right"), "R": (1, 0x70, 0x00, "left"), "U": (16, 0x84, 0x3D, "up"), "D": (-16, 0x84, 0xDD, "down")}


def goto_screen(nes, S, R, side="L"):
    """開始直後の状態 S から，地上の画面 R をゲームに描かせる（となりの画面番号を書いて端から歩いて入る）．
    side: L＝左どなりから右へ歩いて入る（リンクは左端に出る），R＝右から，U＝下の画面から上へ，D＝上の画面から下へ．
    入れなかったら None（迷いの森・迷いの山は決まった向きにしか抜けられない）"""
    d, addr, val, btn = ENTRY[side]
    nes.load_state(S); nes.run(1)
    nes.poke(0xEB, (R + d) & 0x7F)
    if side in "UD": nes.poke(0x70, 0x78)
    nes.poke(addr, val)
    nes.hold(btn); seen7 = False
    for _ in range(400):
        nes.run(1); m = int(nes.ram[0x12])
        if m == 7: seen7 = True
        if m == 5 and seen7: break
    nes.pad = 0
    if not seen7 or nes.ram[0xEB] != R: return None
    return nes.frame.copy()
