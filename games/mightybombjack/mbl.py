"""マイティボンジャックの解析・撮影スクリプトの共通部品．
この ROM は確認環境のエミュレータ（Mesen の libretro コア）では起動時のコピー防止チェック（$8016〜$802A）を抜けられない（NOTES.md）．
そこで，セーブステートの中のプログラムカウンタ（98 バイト目からの2バイト）を $802C（チェックの直後）に書きかえてから読み込み直して起動する．
ROM もゲームのメモリも書きかえていない（エミュレータの CPU の状態だけ）．解析用であり，実機でこの ROM が起動するかどうかとは別の話．"""
import os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "mightybombjack"
C = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
_NES = None
PC_OFFSET = 98          # セーブステート内のプログラムカウンタの位置（チェックの輪の中の番地が入っている唯一の場所として特定）


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ．name を指定すると .cache/mightybombjack/<名前>.st を読み込む．指定なしなら起動チェックを飛ばして起動した直後"""
    global _NES
    if _NES is None:
        _NES = Nes(game=GID); _NES.run(30)
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
    else:
        nes.run(60)
        assert (nes.ram != 0).sum() > 50, "起動できない"
    return nes


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))


def sheet(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(a).save(os.path.join(C, path))


def diff(a, b, lo=0, hi=0x800):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]
