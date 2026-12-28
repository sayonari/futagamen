"""解析・撮影スクリプトの共通部品（キャラクターものアクション 12 本で同じ中身．ゲームの id はフォルダ名から決まる）．"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = os.path.basename(HERE)
C = os.path.join(ROOT, ".cache", GID)
OUT = os.path.join(C, "shots")
os.makedirs(OUT, exist_ok=True)
_NES = None


def nes_at(name=None):
    """エミュレータは1プロセスに1つだけ．状態（.cache/<id>/<名前>.st）の読み込みで場面を切り替える"""
    global _NES
    if _NES is None:
        _NES = Nes(game=GID); _NES.run(5)
    nes = _NES; nes.pad = 0
    if name:
        nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
    return nes


def save(nes, name):
    pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))


def sheet(frames, path, cols=4):
    rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f[:240, :256]
    Image.fromarray(a).save(os.path.join(C, path))


def diff(a, b, lo=0, hi=0x800):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]


def seq(nes, script, shots=None):
    """"w:60 start:5 right+a:20" の形の操作列を実行する．shots（リスト）を渡すと各段の画面をためる"""
    for step in script.split():
        name, n = step.split(":"); n = int(n)
        if name == "w": nes.run(n)
        else: nes.hold(*name.split("+")); nes.run(n); nes.pad = 0; nes.run(2)
        if shots is not None: shots.append(nes.frame.copy())


def vals(nes, pokes=()):
    """いまの RAM を profile.json の id の辞書にする（pokes は先に書き込む番地と値）"""
    import gamelib
    for a, v in pokes: nes.poke(a, v)
    if pokes:
        nes.run(2)
        for a, v in pokes: nes.poke(a, v)
    ram = nes.ram
    return gamelib.decode(gamelib.points(gamelib.game(GID)), lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data, store=None):
    """下画面を1枚撮る（data は値の辞書か，[{"v":…},{"tap":[x,y]}] の列）．書き込みがあれば表示して返す"""
    import shot
    q = query + ("&store=" + json.dumps({GID + "_ds": store}) if store else "")
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), q, json.dumps(data)) or {}
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in r.get("writes", [])), r.get("errors") or "")
    return r


def sheet_all(cols=4):
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sh = Image.new("RGB", (cols * 324, ((len(ims) + cols - 1) // cols) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 324 + 2, (i // cols) * 244 + 2))
    sh.save(os.path.join(OUT, "_all.png"))


def probe(nes, st, old, new, box=(0, 240, 0, 256), frames=12, lo=0, hi=0x800, keep=False):
    """値が old の番地を1つずつ new に書き換え，frames コマ後に画面の box（y0,y1,x0,x1）が変わる番地を返す（番地探し用）．
    keep=True は毎コマ書き続ける"""
    nes.load_state(st); nes.run(frames); base = nes.frame[box[0]:box[1], box[2]:box[3]].copy()
    nes.load_state(st); ram = nes.ram; out = []
    for a in range(lo, hi):
        if old is not None and ram[a] != old: continue
        nes.load_state(st)
        for _ in range(frames if keep else 1): nes.poke(a, new); nes.run(1)
        if not keep: nes.run(frames - 1)
        d = int((nes.frame[box[0]:box[1], box[2]:box[3]] != base).any(axis=-1).sum())
        if d: out.append((a, d))
    return out
