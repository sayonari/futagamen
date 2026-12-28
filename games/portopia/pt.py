"""ポートピアの解析用の共通部品．  from pt import *
  nes … エミュレータ／load(名前)・save(名前) … .cache/portopia/名前.st
  A(待ち) … A を押して待つ／pick(行) … メニューの行（0 始まり）を選ぶ／go(行) … ばしょいどう→行
  diff(a, b) … 違う番地の一覧／shot(名前) … 画面を保存"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import numpy as np
from PIL import Image
from nesrun import Nes
GID = os.path.basename(HERE)
C = os.path.join(ROOT, ".cache", GID); os.makedirs(os.path.join(C, "shots"), exist_ok=True)
nes = Nes(game=GID)
frames = []

def load(name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
def save(name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def snap(): frames.append(nes.frame.copy())
def A(wait=150, b="a"): nes.press(b, 5, wait)
def pick(row, wait=200):
    for _ in range(row): nes.press("down", 4, 8)
    A(wait)
def diff(a, b, lo=0, hi=0x800): return [(i, int(a[i]), int(b[i])) for i in range(lo, hi) if a[i] != b[i]]
def fmt(d): return " ".join("%03X:%02X>%02X" % x for x in d)
def sheet(name, cols=6):
    rows = (len(frames) + cols - 1) // cols
    s = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r*240:(r+1)*240, c*256:(c+1)*256] = f
    p = os.path.join(C, name + ".png"); Image.fromarray(s).save(p); frames.clear(); return p

# ---- メニューを語で選ぶ自動操作（$59〜＝今のメニューの語番号，$6C＝項目数−1，$6F＝カーソル，$70＝コマンドのページ，$6E＝$FF ならコマンドメニュー）----
import script as _sc
def words(): r = nes.ram; n = r[0x6C] + 1; return [_sc.WORDS[r[0x59 + i]] for i in range(n)]
def menu_active():
    """メニュー待ちの間は，カーソルの点滅で $44 が $56（▶）と $FF を行き来する"""
    seen = set()
    for _ in range(48): nes.run(1); seen.add(int(nes.ram[0x44]))
    return seen == {0x56, 0xFF}
def wait_menu(maxA=40, log=None):
    """メニュー待ちになるまで A で文を送る"""
    for _ in range(maxA):
        nes.run(50)
        if menu_active(): return True
        if log is not None: log.append(nes.frame.copy())
        nes.press("a", 4, 30)
    return False
def choose(word, log=None):
    """今のメニューから語を選ぶ．コマンドメニューは 2 ページ（B で切り替え）"""
    if not wait_menu(log=log): raise RuntimeError("メニューになりません")
    r = nes.ram
    if r[0x6E] == 0xFF:                       # コマンドメニュー
        idx = _sc.WORDS.index(word); page, pos = divmod(idx, 7)
        if r[0x70] != page: nes.press("b", 4, 40)
    else:
        ws = words()
        if word not in ws: raise RuntimeError("%s がメニューにありません: %s" % (word, ws))
        pos = ws.index(word)
    for _ in range(20):
        c = nes.ram[0x6F]
        if c == pos: break
        nes.press("down" if c < pos else "up", 3, 12)
    nes.press("a", 4, 60)
def do(*ws, log=None):
    for x in ws: choose(x, log)
    wait_menu(log=log)
def flags(r=None):
    r = nes.ram if r is None else r
    return [n for n in range(0x240) if r[0x300 + (n >> 3)] & (0x80 >> (n & 7))]
