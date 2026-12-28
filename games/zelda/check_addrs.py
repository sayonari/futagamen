"""番地の追加確認（調査用）：コンパス・レベル9の地図とコンパス・盾・爆弾の上限・記録2番目の番号とやられた回数．
出力: .cache/zelda/check_addrs.png（上部表示を並べたもの）と数値"""
from zl import *


def enter(nes, S, X, pokes):
    """出発点の洞窟の入口で画面番号を X に書き換えて入る（迷宮の入口がある画面番号なら迷宮に入る）"""
    nes.load_state(S); nes.run(1)
    for a, v in pokes.items(): nes.poke(a, v)
    nes.poke(0xEB, X); nes.poke(0x70, 0x40); nes.poke(0x84, 0x5D); nes.hold("up"); nes.run(300); nes.pad = 0
    return nes.frame[:64].copy(), int(nes.ram[0x10])


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["slot"]:
        # 2番目の記録に名前を登録して始め，やられるまで待つ → $16 と $0631 を見る
        nes = Nes(game="zelda"); nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)
        nes.press("select", 5, 20); nes.press("a", 5, 20)
        for _ in range(2): nes.press("select", 5, 20)
        nes.press("start", 5, 90); nes.screenshot(os.path.join(C, "slot_a.png"), 1)
        nes.press("select", 5, 20) if nes.ram[0x16] != 1 else None
        nes.screenshot(os.path.join(C, "slot_b.png"), 1)
        nes.press("start", 5, 300)
        print("開始後: mode=%d 画面=%02X $16=%d  $62D-62F=%s $630-632=%s" % (nes.ram[0x12], nes.ram[0xEB], nes.ram[0x16], list(nes.ram[0x62D:0x630]), list(nes.ram[0x630:0x633])))
        # 迷宮1のコウモリの部屋でやられる
        nes.poke(0xEB, 0x36); nes.poke(0x70, 0xF0); nes.hold("right"); nes.run(300)
        nes.poke(0x70, 0x70); nes.poke(0x84, 0x7D); nes.poke(0x394, 0); nes.hold("up"); nes.run(300)
        nes.poke(0x70, 0x28); nes.poke(0x84, 0x8D); nes.poke(0x394, 0); nes.hold("left"); nes.run(300); nes.pad = 0
        print("迷宮: level=%d 部屋=%02X" % (nes.ram[0x10], nes.ram[0xEB]))
        nes.poke(0x66F, 0x20); nes.poke(0x670, 1); nes.poke(0x70, 0x78)
        for _ in range(6000):
            nes.run(1)
            if nes.ram[0x12] == 8: break
        print("やられた後: mode=%d $16=%d $630-632=%s" % (nes.ram[0x12], nes.ram[0x16], list(nes.ram[0x630:0x633])))
        sys.exit()
    nes = start_state(); S = nes.save_state(); fr = []
    for name, X, pk in [("L1 何も無し", 0x37, {}), ("L1 地図 $668", 0x37, {0x668: 1}), ("L1 コンパス $667", 0x37, {0x667: 1}), ("L2 地図は bit1", 0x3C, {0x668: 2}),
                        ("L9 何も無し", 0x05, {}), ("L9 地図 $66A", 0x05, {0x66A: 1}), ("L9 コンパス $669", 0x05, {0x669: 1}), ("L9 に $668=FF", 0x05, {0x668: 0xFF})]:
        f, lv = enter(nes, S, X, pk); fr.append(f); print(name, "→ level", lv)
    # 盾：リンクの絵が変わるか（下向きで立っている絵の差）
    nes.load_state(S); nes.run(10); a = nes.frame[64:].copy(); nes.poke(0x676, 1); nes.run(10); b = nes.frame[64:].copy()
    print("盾 $676=1 で変わった画素数", int((a != b).any(-1).sum()))
    # 爆弾の上限：$67C=8 のとき，爆弾を買っても 8 を超えないかは店が要るので，ここでは初期値だけ
    print("爆弾の上限 $67C の初期値", nes.ram[0x67C])
    montage(fr, 4, "check_addrs.png")
