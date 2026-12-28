"""忍術の絵（画面上部の忍術の枠）をゲーム画面から切り出す → .cache/ninjaryu1/items.png（16x16 を横に5つ：手裏剣・風車手裏剣・火炎の術・回転斬り・火炎車）
あわせて，解析・撮影に使う場面を作る：play.st（1-1 の開始直後），lv00〜lv19.st（各ステージの開始直後）．
ROM 由来の絵なので git には入れない．  python3 games/ninjaryu1/capture_items.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *

ARTS = [0x81, 0x82, 0x80, 0x85, 0x84]


def boot():
    """電源投入 → スタートでオープニングを飛ばす → 1-1 で操作できる状態"""
    nes = nes_at(); nes.run(250)
    for i in range(12):
        nes.press("start", 5, 90)
        r = nes.ram
        if r[0x10] == 1 and r[0x65] == 16: break
    nes.run(120)
    if nes.ram[0x1E]: nes.press("start", 5, 30)       # ポーズになっていたら解く
    assert nes.ram[0x10] == 1 and nes.ram[0x1E] == 0
    return nes


def warp(nes, st, level, lives=5):
    """ステージ番号（$6D）を書き換え，時間切れで1回やられて，そのステージの最初から始める"""
    nes.load_state(st); nes.poke(0x6D, level); nes.poke(0x6E, 0); nes.poke(0x76, lives); nes.poke(0x63, 1); nes.poke(0x62, 2); nes.run(700)
    assert nes.ram[0x10] == 1 and nes.ram[0x6D] == level


if __name__ == "__main__":
    nes = boot(); save(nes, "play"); st = nes.save_state()
    out = np.zeros((16, 16 * len(ARTS), 4), np.uint8)
    for i, v in enumerate(ARTS):
        nes.load_state(st); nes.poke(0xC9, v); nes.run(4)
        box = nes.frame[32:48, 104:120]
        out[:, i * 16:(i + 1) * 16, :3] = box; out[:, i * 16:(i + 1) * 16, 3] = (box.sum(-1) > 0) * 255
    Image.fromarray(out).save(os.path.join(C, "items.png"))
    Image.fromarray(out).resize((out.shape[1] * 4, 64), Image.NEAREST).save(os.path.join(C, "items_big.png"))
    for lv in range(20):
        warp(nes, st, lv); save(nes, "lv%02d" % lv)
    print("ok")
