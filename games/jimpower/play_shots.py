"""確認用：場面から自動操作（右へ進みながら，とぶ・うつ をくり返す）で動かし，0.1 秒ごとの RAM の値を下画面に流して撮る．
  python3 games/<id>/play_shots.py 出力名 場面 コマ数 [タブ数=2] [うつボタン=b] [とぶボタン=a]
  →  .cache/<id>/shots/出力名.png（左＝最後のゲーム画面，右＝各タブ）"""
import json, os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); GID = os.path.basename(HERE); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot, gamelib
from nesrun import Nes
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); C = g["cache"]; S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
out, st, n = sys.argv[1], sys.argv[2], int(sys.argv[3]); tabs = int(sys.argv[4]) if len(sys.argv) > 4 else 2
fire = sys.argv[5] if len(sys.argv) > 5 else "b"; jump = sys.argv[6] if len(sys.argv) > 6 else "a"
nes = Nes(game=GID); nes.load_state(pickle.load(open(os.path.join(C, st + ".st"), "rb"))); nes.run(1); steps = []
for f in range(n):
    nes.hold(*(["right"] + ([jump] if f % 50 < 20 else []) + ([fire] if f % 8 < 4 else []))); nes.run(1)
    if f % 6 == 5:
        r = nes.ram; steps.append({"v": gamelib.decode(pts, lambda a, k: r[a:a + k]), "wait": 1})
nes.pad = 0; steps.append({"v": steps[-1]["v"], "wait": 200}); print("最後の値", steps[-1]["v"])
ims = []
for t in range(tabs):
    p = os.path.join(S, "_%s_t%d.png" % (out, t)); res = shot.shot(GID, p, "tab=%d&dt=100" % t, json.dumps(steps))
    if res and res["errors"]: print(res["errors"])
    if res and res["writes"]: print("書き込み", res["writes"])
    ims.append(Image.open(p).convert("RGB"))
w, h = ims[0].size; sheet = Image.new("RGB", (384 + w * tabs // 2, h // 2)); sheet.paste(Image.fromarray(nes.frame).resize((384, 360), Image.NEAREST), (0, 0))
for i, im in enumerate(ims): sheet.paste(im.resize((w // 2, h // 2), Image.LANCZOS), (384 + i * w // 2, 0))
sheet.save(os.path.join(S, out + ".png")); print(os.path.join(S, out + ".png"))
