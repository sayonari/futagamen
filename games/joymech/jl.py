"""ジョイメカファイトの解析・撮影で共通に使う部品．"""
import os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "joymech"
CACHE = os.path.join(ROOT, ".cache", GID)
os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)
_nes = None


def nes():
    global _nes
    if _nes is None: _nes = Nes(game=GID)
    return _nes


def load(name):
    n = nes(); n.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); n.run(1); return n


def save(name):
    pickle.dump(nes().save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))


def step(n, name, frames, after):
    if name: n.hold(name); n.run(frames); n.pad = 0
    n.run(after)


def ensure(name):
    """よく使う場面の状態を，無ければ電源投入から作る．
    vsel＝「1P vs COM」のロボ選択画面／qsel＝クエストのステージ1・相手選択画面"""
    if os.path.exists(os.path.join(CACHE, name + ".st")): return
    n = nes()
    assert n.frames == 0, "ensure() はエミュレータを動かす前に呼ぶ"
    n.run(900)
    if name == "vsel":
        for b, f, a in (("start", 5, 62), ("start", 5, 152), ("down", 6, 32), ("a", 6, 212)): step(n, b, f, a)
    elif name == "qsel":
        for b, f, a in (("start", 5, 62), ("start", 5, 152), ("a", 6, 202), ("start", 5, 122), ("start", 5, 182)): step(n, b, f, a)
    save(name)
