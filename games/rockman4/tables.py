"""ロックマン4 の ROM 内の表の引き方（build.py と解析スクリプトの両方から使う．エミュレータは要らない）．"""
SET_TABLE = 0x28 * 0x2000 + 0x1800   # 絵の組の表（バンク $28 の $B800＝下位，$B870＝上位）．武器 w の組は番号 $30＋w


def weapon_tiles(prg, w):
    """武器 w の絵16枚（256 バイト）．ゲームの読み込み処理 $DA05 と同じ表の引き方：[バンク, 256バイト単位の数, 元の上位, PPU の上位]"""
    p = prg[SET_TABLE + 0x30 + w] | prg[SET_TABLE + 0x70 + 0x30 + w] << 8
    o = 0x28 * 0x2000 + p - 0xA000
    assert prg[o] >= 0x80, "絵の組の表が想定と違う"
    bank, n, src, ppu = prg[o + 1:o + 5]
    assert n == 1 and ppu == 0x19 and prg[o + 5] >= 0x80, "絵の組の表が想定と違う"
    return prg[bank * 0x2000 + (src << 8) - 0x8000:][:256]
