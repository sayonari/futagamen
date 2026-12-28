"""忍術の絵をゲーム画面から切り出す．あわせて解析・撮影用の場面（play.st，再開地点 13 か所の area00〜area40.st）を作る．
  → .cache/ninjaryu2/items.png（16x16 を横に5つ：手裏剣・風車手裏剣・火炎の術・火竜の術・火炎車の術）
忍術の絵は，アイテムを自機の位置に置いてゲーム本来の「取る処理」を走らせて出す（$7D を書くだけでは画面上部の絵は変わらない）．
ROM 由来の絵なので git には入れない．  python3 games/ninjaryu2/capture_items.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *

A_TIME, A_LIVES, A_NP = 0xB1, 0xA5, 0xAE

def boot():
    """電源投入 → スタートでオープニングを飛ばす → 1-1 で操作できる状態（時間が進んでいる）"""
    nes = nes_at()
    for i in range(16):
        nes.run(100)
        if i % 2 == 1: nes.press("start", 5, 10)
    a = int(nes.ram[A_TIME]); nes.run(150)
    if int(nes.ram[A_TIME]) == a: nes.press("start", 5, 30)      # ポーズになっていたら解く
    a = int(nes.ram[A_TIME]); nes.run(150); assert int(nes.ram[A_TIME]) != a, "プレイ中になっていない"
    return nes


def give(nes, t, X=7):
    """アイテム t を物体の枠 X に作り，自機の位置に置く（次のコマでゲームが「取った」処理をする）"""
    r = nes.ram
    nes.poke(0x520 + X, 0x20 | t); nes.poke(0x550 + X, r[0x550]); nes.poke(0x580 + X, r[0x580])
    nes.poke(0x4F0 + X, int(r[0x4F0 + X]) & 0xFB); nes.poke(0x48, int(r[0x48]) | (1 << X))


STARTS = [0, 4, 5, 9, 10, 16, 19, 23, 26, 30, 33, 35, 40]      # 再開地点のエリア番号（表 $8240 で自分自身へ戻るエリア）


def warp(nes, st, area, lives=5):
    """エリア番号（$7E）に再開地点を書き，時間切れで1回やられて，そのエリアの最初から始める"""
    nes.load_state(st); nes.poke(0x7E, area); nes.poke(A_LIVES, lives); nes.poke(A_TIME, 1); nes.poke(A_TIME - 1, 1); nes.run(800)
    assert nes.ram[0x7E] == area, "エリア %d へ飛べない" % area


if __name__ == "__main__":
    nes = boot(); save(nes, "play"); st = nes.save_state()
    out = np.zeros((16, 16 * 5, 4), np.uint8)
    for t in range(5):
        nes.load_state(st); give(nes, t); nes.run(8)
        box = nes.frame[25:41, 104:120]
        out[:, t * 16:(t + 1) * 16, :3] = box; out[:, t * 16:(t + 1) * 16, 3] = (box.sum(-1) > 0) * 255
    Image.fromarray(out).save(os.path.join(C, "items.png"))
    Image.fromarray(out).resize((out.shape[1] * 4, 64), Image.NEAREST).save(os.path.join(C, "items_big.png"))
    for a in STARTS:
        warp(nes, st, a); save(nes, "area%02d" % a)
    print("ok")
