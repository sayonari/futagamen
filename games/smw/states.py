"""いろいろなコースの状態を作る（下画面の確認用）： python3 games/smw/states.py <コース番号（$13BF，16進）> …  → .cache/smw/c<番号>.st
世界の地図でコースに入るとき，ゲームは $7ED000 の表からコース番号を引く．その表をその番号で埋めてから入る（素材づくりや下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "smw"); n = Nes(game="smw"); mode = lambda: int(n.peek(0x7E0100)[0]); os.makedirs(C, exist_ok=True)
def until(m, lim=1500):
    for _ in range(lim):
        n.run(1)
        if mode() == m: return True
    return False
n.run(700); n.press("start", 5, 100); n.press("a", 5, 100); n.press("a", 5, 300)
while mode() != 0x0E: n.press("a", 5, 120)
n.run(150); pickle.dump(n.save_state(), open(os.path.join(C, "ow.st"), "wb")); n.press("right", 8, 90); ow = n.save_state()
for a in sys.argv[1:]:
    n.load_state(ow); k = int(a, 16)
    for i in range(0x800): n.poke(0x7ED000 + i, k)
    n.press("a", 5, 10); ok = until(0x14)
    for _ in range(3):      # 城・おばけ屋敷の入口の場面は，抜けるまで待つ
        n.run(200)
        if n.peek(0x7E005D)[0] < 2: until(0x14)
    print(a, ok, "番号 %02X 画面 %d 縦 %d" % (n.peek(0x7E13BF)[0], n.peek(0x7E005D)[0], n.peek(0x7E005B)[0] & 1)); pickle.dump(n.save_state(), open(os.path.join(C, "c%s.st" % a), "wb")); n.screenshot(os.path.join(C, "c%s.png" % a), 1)
