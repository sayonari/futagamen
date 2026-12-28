"""アイテム 8 種の絵を，ゲームに描かせて切り出す．
アイテムの印（$0450〜$0457）を 1 つずつ $FF にしてゾーン移動を起こすと，ゾーン名の画面に持っているアイテムの絵が並ぶ．
何も持っていないときの画面との差から絵の場所を見つける．
出力: .cache/atlantis/items.png（16×16 を 8 つ横に並べたもの．$0450 から順）"""
from al import *


def intro(nes, S, item):
    nes.load_state(S); nes.run(1)
    if item is not None: nes.poke(0x450 + item, 0xFF)
    nes.poke(0x196, 0x12); nes.poke(0x1C2, 0xFF); nes.run(120)        # 入口 $12（2 番目のゾーン）へ移動 → ゾーン名の画面
    assert nes.ram[0x148] != 0, "ゾーン名の画面になりません"
    return nes.frame.astype(int)


if __name__ == "__main__":
    nes = start_state(); S = nes.save_state()
    base = intro(nes, S, None); sheet = np.zeros((16, 128, 4), np.uint8)
    for k in range(8):
        f = intro(nes, S, k); d = np.abs(f - base).sum(2) > 0
        ys, xs = np.nonzero(d); x0, y0 = xs.min(), ys.min(); w, h = xs.max() - x0 + 1, ys.max() - y0 + 1
        print(k, x0, y0, w, h); assert w <= 16 and h <= 16
        cell = f[y0:y0 + h, x0:x0 + w].astype(np.uint8); oy, ox = (16 - h) // 2, k * 16 + (16 - w) // 2
        sheet[oy:oy + h, ox:ox + w, :3] = cell; sheet[oy:oy + h, ox:ox + w, 3] = (np.abs(cell.astype(int) - base[y0:y0 + h, x0:x0 + w]).sum(2) > 0) * 255
    Image.fromarray(sheet).save(os.path.join(C, "items.png"))
    Image.fromarray(sheet).convert("RGB").resize((128 * 4, 64), Image.NEAREST).save(os.path.join(C, "items_x4.png"))
