"""解析・撮影で共通に使う部品（エミュレータの起動，操作列の実行，状態の保存，画面の一覧画像）．"""
import os, pickle, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
GID = os.path.basename(HERE)
CACHE = os.path.join(ROOT, ".cache", GID)
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes


class G:
    def __init__(s):
        os.makedirs(os.path.join(CACHE, "shots"), exist_ok=True)
        s.n = Nes(game=GID); s.fr = []

    def seq(s, script, shot=False):
        """"start:5 w:60 a+right:10" のような操作列を実行する（w は待ち）"""
        n = s.n
        for step in script.split():
            name, k = step.split(":"); k = int(k)
            if name == "w": n.run(k)
            else: n.hold(*name.split("+")); n.run(k); n.pad = 0; n.run(2)
            if shot: s.fr.append(n.frame.copy())

    def snap(s): s.fr.append(s.n.frame.copy())

    def mont(s, name, cols=6, scale=1):
        fr = s.fr; s.fr = []
        if not fr: return
        rows = (len(fr) + cols - 1) // cols; sheet = np.zeros((rows * 240, cols * 256, 3), np.uint8)
        for i, f in enumerate(fr):
            r, c = divmod(i, cols); sheet[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f[:240, :256]
        im = Image.fromarray(sheet)
        if scale != 1: im = im.resize((int(im.width * scale), int(im.height * scale)), Image.NEAREST)
        im.save(os.path.join(CACHE, name))

    def save(s, name): pickle.dump(s.n.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))

    def load(s, name): s.n.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); s.n.run(1)

    def has(s, name): return os.path.exists(os.path.join(CACHE, name + ".st"))


# ---- 下画面の撮影（shots.py から使う） ----
def points():
    import gamelib
    return gamelib.points(gamelib.game(GID))


def vals(n, pts, wait=1):
    """いまの RAM から profile.json の値を読み，下画面へ流す 1 ステップにする"""
    import gamelib
    ram = n.ram
    return {"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes()), "wait": wait}


def take(name, query, data):
    import json, shot
    r = shot.shot(GID, os.path.join(CACHE, "shots", name + ".png"), query, json.dumps(data, ensure_ascii=False))
    print(name, (r or {}).get("errors") or "ok", "書き込み", (r or {}).get("writes") or "なし")
    return r


def contact(cols=4):
    """shots/ の番号つきの画像を 1 枚の一覧（_all.png）にまとめる"""
    out = os.path.join(CACHE, "shots")
    names = sorted(f for f in os.listdir(out) if f[:2].isdigit())
    ims = [Image.open(os.path.join(out, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (cols * 324, ((len(ims) + cols - 1) // cols) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * 324 + 2, (i // cols) * 244 + 2))
    sheet.save(os.path.join(out, "_all.png"))
