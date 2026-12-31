"""いろいろなコースの状態を作る（下画面の確認用）： python3 games/yoshi/states.py <コース番号（$021A，16進．1-1＝00，2-1＝0C）> …  → .cache/yoshi/L<番号>.st
はじめの話をとばして最初のコースに入り，コース番号と場面の番号を書いて，ゲーム自身に読みこませる（素材づくりや下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "yoshi"); os.makedirs(C, exist_ok=True); n = Nes(game="yoshi"); mode = lambda: int(n.peek(0x7E0118)[0])
n.run(800); n.press("start", 5, 200); n.press("start", 5, 200); n.press("a", 5, 300)
for i in range(200):
    n.press("start", 5, 20); n.press("a", 5, 30)
    if mode() == 0x0F and i > 40: break
if n.peek(0x7E0B10)[0]: n.press("start", 5, 100)
base = n.save_state()
for a in sys.argv[1:]:
    n.load_state(base); k = int(a, 16)
    for ad, v in ((0x7E021A, k), (0x7E021B, 0), (0x7E038C, 0), (0x7E038D, 0), (0x7E0119, 0), (0x7E0118, 0x0B)): n.poke(ad, v)
    for i in range(900):
        n.run(1)
        if i > 30 and mode() == 0x0F: break
    n.run(160); print(a, mode() == 0x0F); pickle.dump(n.save_state(), open(os.path.join(C, "L%02X.st" % k), "wb")); n.screenshot(os.path.join(C, "L%02X.png" % k), 1)
