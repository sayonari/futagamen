"""表示の試験：本物のゲームを適当な操作で遊ばせ，0.1 秒ごとに値を下画面（node）へ渡して，読み取りが合っているかを確かめる．
  python3 games/tetrisflash/test_display.py [コマ数=6000] [乱数の種=1] [--dump 名前]
 (1) 次のブロックの色：下画面が読んだ 4 マスの色の内訳＝上画面の NEXT の枠の中の色（画素を黄・緑・赤に分けて 4 マスぶんに丸めたもの）
 (2) 次のブロックの形：下画面が読んだ 4 マスの位置＝上画面の NEXT の枠の中で色のついている 8×8 のマスの位置関係
 (3) 「いまのブロック」＝1 つ前に次だったもの，使ったブロック数＝$0350
 最後に上画面を .cache/tetrisflash/shots/top_名前.png に残す（得点・ラウンドを下画面の値と見比べる用）"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT, C
import gamelib
import numpy as np
def opt(name, default=None): return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
args = [a for a in sys.argv[1:] if not a.startswith("--") and a != opt("--dump")]
N = int(args[0]) if args else 6000; rnd = random.Random(int(args[1]) if len(args) > 1 else 1)
g = gamelib.game("tetrisflash"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    assert not r["err"], r["err"]; return r
REF = np.array([[0xD8, 0xC0, 0x20], [0x40, 0xD0, 0x80], [0xC0, 0x30, 0x20]])        # 黄・緑・赤のおおよその色
def box_cells(frame):
    """NEXT の枠（x 184〜231，y 24〜71）の中で，色のついた 8×8 マスを [x, y, 色] で返す．マスの区切りは色つき画素の左上端から 8 ドットおき"""
    a = frame[24:72, 184:232].astype(int); lit = a.sum(axis=2) > 120
    if not lit.any(): return []
    ys, xs = np.nonzero(lit); x0, y0 = xs.min(), ys.min(); out = []
    for cy in range(y0, a.shape[0], 8):
        for cx in range(x0 - 16, a.shape[1], 8):
            if cx < 0: continue
            m = lit[cy:cy + 8, cx:cx + 8]
            if m.sum() >= 20:
                px = a[cy:cy + 8, cx:cx + 8][m]; d = ((px[:, None, :] - REF[None]) ** 2).sum(axis=2).argmin(axis=1)
                out.append([cx, cy, int(np.bincount(d, minlength=3).argmax())])
    return out
def norm(cells):
    if not cells: return []
    x0 = min(c[0] for c in cells); y0 = min(c[1] for c in cells)
    return sorted([c[0] - x0, c[1] - y0, c[2]] for c in cells)

nes = boot("r1med"); nes.press("a", 3, 40)
key = None; dbg = None; ok_c = ok_s = ng = 0; checked = 0; last = None; prev_next = None; cur_ng = 0; spawns = 0; v = {}
for f in range(N):
    if f % 8 == 0: nes.hold(rnd.choice(["left", "right", "down", "down", "a", "down", "b"]))
    if nes.ram[0x4B] != 7 and f % 40 < 3: nes.hold("start")
    nes.run(1)
    if nes.frames % 6: continue
    r = nes.ram; v = gamelib.decode(pts, lambda a, n: r[a:a + n]); dbg = ask({"v": v})["dbg"]
    if r[0x4B] != 7 or not dbg["next"] or not dbg["sess"]: prev_next = None; last = None; continue
    if dbg["sess"]["pieces"] != int(r[0x350]) and r[0x350]: ng += 1; print("NG 使ったブロック数", dbg["sess"]["pieces"], int(r[0x350]))
    if last is not None and int(r[0x350]) == last + 1:                # ブロックが出た：いまのブロック＝直前まで次だったもの
        spawns += 1
        if prev_next is not None and dbg["cur"] != prev_next: cur_ng += 1; print("NG いまのブロック", dbg["cur"], prev_next)
        settle = 3
    last = int(r[0x350])
    cells = box_cells(nes.frame)
    if len(cells) == 4 and key != cells:                              # 上画面の NEXT と見比べる（描きかえの途中は 4 マスそろわないので飛ばす）
        checked += 1
        a = norm(dbg["next"]); b = norm(cells)
        if sorted(c[2] for c in a) == sorted(c[2] for c in b): ok_c += 1
        if a == b: ok_s += 1
        elif checked - ok_s <= 5: print("ちがい f%d 下画面 %s 上画面 %s" % (nes.frames, a, b))
    prev_next = dbg["next"]

r = nes.ram
os.makedirs(os.path.join(C, "shots"), exist_ok=True)
name = opt("--dump", "test"); nes.screenshot(os.path.join(C, "shots", "top_%s.png" % name), 2)
print("出たブロック", spawns, "／NEXT を上画面と見比べた回数", checked, "色の内訳が一致", ok_c, "形と色が完全一致", ok_s, "／いまのブロックの不一致", cur_ng, "ブロック数の不一致", ng)
print("下画面の値: ラウンド", v["round"] + 1, "スピード", v["speed"], "残り", v["blocks"], "得点", v["sc0"] + v["sc1"] * 256 + v["sc2"] * 65536, "TOP", v["top0"] + v["top1"] * 256 + v["top2"] * 65536, " 集計", json.dumps(dbg["sess"], ensure_ascii=False))
# ラウンドクリアとゲームオーバーの記録：自動操作ではクリアできないので，実プレイの値をもとに作った値を流して確かめる（作りものの値）
v2 = dict(v); v2["mode"] = 7; v2["pieces"] = 41; ask({"v": v2})
v2 = dict(v2); v2["round"] = v["round"] + 1; v2["pieces"] = 0; v2["blocks"] = 10; ask({"v": v2})
v2 = dict(v2); v2["pieces"] = 3; ask({"v": v2}); v2 = dict(v2); v2["mode"] = 2
st = json.loads(ask({"v": v2, "store": True})["store"]["tetrisflash_ds"])
print("作りものの値でのラウンドクリア → 最少記録", st["rd"], "クリア数", st["clears"], "最高ラウンド", st["best"]["round"], "最近のゲーム", st["hist"][:1])
if "--dump" in sys.argv:
    st = ask({"v": v, "store": True})["store"]
    json.dump({"v": v, "store": {k: json.loads(x) for k, x in st.items()}}, open(os.path.join(C, name + ".json"), "w"), separators=(",", ":"))
node.kill()
