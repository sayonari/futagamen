"""上部表示（LIFE の帯）に出る持ち物の絵を，ゲームに描かせて切り出す．
持ち物の番地を書き換えて場面を描き直させ，何も持っていないときとの差から絵の場所を見つける．
出力: .cache/goonies/icons.png（16×16 を横に並べたもの），icons.json（並び順）"""
import json
from gl import *

ITEMS = [("ear", [(0x49, 0x01)]), ("rain", [(0x49, 0x02)]), ("helmet", [(0x49, 0x04)]), ("fire", [(0x49, 0x08)]),
         ("pack", [(0x49, 0x10)]), ("armor", [(0x49, 0x20)]), ("shoes", [(0x49, 0x40)]),
         ("bomb", [(0x5F3, 1)]), ("sling", [(0x5F2, 50)]), ("key", [(0x5DF, 1)]), ("goonie", [(0x5D6, 1)]), ("diamond", [(0x5D8, 1)])]


def hud(nes, S, pokes):
    nes.load_state(S); nes.run(1)
    for a, v in pokes: nes.poke(a, v)
    nes.poke(0x01, 0); nes.poke(0x00, 4); nes.run(150)
    return nes.frame[:48].astype(int)


if __name__ == "__main__":
    nes = start_state(); S = nes.save_state()
    base = hud(nes, S, [])
    sheet = np.zeros((16, 16 * len(ITEMS), 4), np.uint8)
    for i, (name, pokes) in enumerate(ITEMS):
        f = hud(nes, S, pokes)
        d = np.abs(f - base).sum(2) > 0
        d[:, 216:] = False                      # 右端は時間・点数（数字が変わる）
        ys, xs = np.nonzero(d)
        x0 = xs.min() & ~7; y0 = ys.min() & ~7
        if name == "sling": x1 = x0 + 16         # 右どなりは残り弾数の数字
        else: x1 = min(x0 + 16, (xs.max() | 7) + 1)
        y1 = min(y0 + 16, (ys.max() | 7) + 1)
        cell = f[y0:y1, x0:x1].astype(np.uint8)
        a = np.zeros((16, 16, 4), np.uint8)
        oy = (16 - cell.shape[0]) // 2; ox = (16 - cell.shape[1]) // 2
        a[oy:oy + cell.shape[0], ox:ox + cell.shape[1], :3] = cell
        a[oy:oy + cell.shape[0], ox:ox + cell.shape[1], 3] = (cell.sum(2) > 0) * 255
        sheet[:, i * 16:(i + 1) * 16] = a
        print(name, x0, y0, x1 - x0, y1 - y0)
    Image.fromarray(sheet).save(os.path.join(C, "icons.png"))
    json.dump([n for n, _ in ITEMS], open(os.path.join(C, "icons.json"), "w"))
    Image.fromarray(sheet).convert("RGB").resize((16 * len(ITEMS) * 4, 64), Image.NEAREST).save(os.path.join(C, "icons_x4.png"))
