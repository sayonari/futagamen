"""下画面の全タブを，実際にゲームを動かした RAM の値で撮って1枚にまとめる（確認用．各ゲーム共通の中身）．
  python3 games/<id>/shots.py 出力名 [tabs=3] [q=追加クエリ] [store=JSON] 手順…
    st:名前                 … .cache/<id>/名前.st の時点の値を1回流す
    run:名前:コマ数[:ボタン] … 名前.st から指定コマ数だけ動かし，6コマ（0.1 秒）ごとの値を流す（ボタンは right+a のように．押しっぱなし）
    poke:番地=値            … 以後の run の開始時に RAM へ書く（16進）
    set:{"id":値}           … 直前の値に上書きして1回流す（仮の値）
  →  .cache/<id>/shots/出力名.png   値の届く間隔は ?dt=100（0.1 秒）として記録帳の時計を進める"""
import json, os, pickle, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); GID = os.path.basename(HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot, gamelib
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); C = g["cache"]
S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
out = sys.argv[1]; tabs = 3; q = ""; store = None; steps = []; nes = None; pokes = []; last = {}
def vals():
    r = nes.ram
    return gamelib.decode(pts, lambda a, n: r[a:a + n])
def need():
    global nes
    if nes is None:
        from nesrun import Nes
        nes = Nes(game=GID)
for arg in sys.argv[2:]:
    if arg.startswith("tabs="): tabs = int(arg[5:]); continue
    if arg.startswith("q="): q = "&" + arg[2:]; continue
    if arg.startswith("store="): store = arg[6:]; continue
    kind, rest = arg.split(":", 1)
    if kind == "st":
        need(); nes.load_state(pickle.load(open(os.path.join(C, rest + ".st"), "rb"))); nes.run(2); last = vals(); steps.append({"v": last})
    elif kind == "poke":
        a, v = rest.split("="); pokes.append((int(a, 16), int(v, 16)))
    elif kind == "run":
        p = rest.split(":"); need()
        nes.load_state(pickle.load(open(os.path.join(C, p[0] + ".st"), "rb"))); nes.run(1)
        for a, v in pokes: nes.poke(a, v)
        pokes = []
        if len(p) > 2 and p[2]: nes.hold(*p[2].split("+"))
        for i in range(int(p[1]) // 6):
            nes.run(6); last = vals(); steps.append({"v": last, "wait": 1})
        nes.pad = 0
        if len(p) > 3: pickle.dump(nes.save_state(), open(os.path.join(C, p[3] + ".st"), "wb"))
    elif kind == "set":
        last = dict(last); last.update(json.loads(rest)); steps.append({"v": last})
steps.append({"v": last, "wait": 200})
def one(t):
    p = os.path.join(S, "_%s_t%d.png" % (out, t))
    query = "tab=%d&dt=100%s" % (t, q)
    if store: query += "&store=" + urllib.parse.quote(store)
    res = shot.shot(GID, p, query, json.dumps(steps))
    if res and res["errors"]: print(res["errors"])
    if res and res["writes"]: print("書き込み:", " ".join("%04X=%02X" % (x, y) for x, y in res["writes"]))
    return Image.open(p).convert("RGB")
import concurrent.futures                     # タブごとに同時に撮る（機械が混んでいると1枚に数十秒かかるため）
with concurrent.futures.ThreadPoolExecutor(tabs) as ex: ims = list(ex.map(one, range(tabs)))
w, h = ims[0].size; k = 2
gw = 384 if nes is not None else 0          # 左端に，最後の時点のゲーム画面も並べる（見比べ用）
sheet = Image.new("RGB", (gw + w * tabs // k, h // k))
if gw: sheet.paste(Image.fromarray(nes.frame).resize((384, 360), Image.NEAREST), (0, 0))
for i, im in enumerate(ims): sheet.paste(im.resize((w // k, h // k), Image.LANCZOS), (gw + i * w // k, 0))
sheet.save(os.path.join(S, out + ".png")); print(os.path.join(S, out + ".png"), len(steps), "steps")
