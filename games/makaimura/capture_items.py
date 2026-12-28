"""武器5種の絵（画面下の持ち物表示）と，アーサー（鎧あり）の絵をゲーム画面から切り出す．
  → .cache/makaimura/items.png（24x16 を横に5つ：槍・短剣・たいまつ・斧・十字架），arthur.png（32x40）
ROM 由来の絵なので git には入れない．  python3 games/makaimura/capture_items.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ml import *

WEAPONS = [(0x40, 0), (0x42, 0), (0x44, 2), (0x36, 1), (0x4F, 0)]     # ($53A の値, $553 の色)


def boot():
    nes = nes_at(); nes.run(200); nes.press("start", 5, 60); nes.run(200); nes.press("start", 5, 60); nes.run(800)
    save(nes, "t1"); return nes


def cut(f, x0, y0, w, h):
    """黒い空の上に出した絵を切り出す（黒は透明にする）"""
    box = f[y0:y0 + h, x0:x0 + w]; a = np.zeros((h, w, 4), np.uint8)
    a[..., :3] = box; a[..., 3] = (box.sum(-1) > 0) * 255
    return a


if __name__ == "__main__":
    nes = boot(); st = nes.save_state()
    out = np.zeros((16, 24 * 5, 4), np.uint8)
    for i, (w, pal) in enumerate(WEAPONS):
        nes.load_state(st); nes.poke(0x553, pal); nes.poke(0xC5, w); nes.poke(0x53A, w)
        for k in range(6):                       # 持ち物表示（枠 $18）を黒い空の位置へ動かす
            nes.poke(0x521, 0x68); nes.poke(0x56C, 0x30); nes.poke(0x53A, w); nes.run(1)
        out[:, i * 24:(i + 1) * 24] = cut(nes.frame, 0x30 - 12, 0x68 - 10, 24, 16)
    Image.fromarray(out).save(os.path.join(C, "items.png"))
    Image.fromarray(out).resize((out.shape[1] * 4, 64), Image.NEAREST).save(os.path.join(C, "items_big.png"))
    # アーサー（鎧あり）：ジャンプの頂点（背景が黒い空）
    nes.load_state(st); nes.run(3); nes.press("a", 4, 0); best = None
    for k in range(40):
        nes.run(1); r = nes.ram
        if best is None or r[0x599] < best[0]: best = (int(r[0x599]), nes.frame.copy(), int(r[0x5AF]))
    y, f, x = best
    Image.fromarray(cut(f, x - 16, y - 24, 32, 40)).save(os.path.join(C, "arthur.png"))
    print("ok")
