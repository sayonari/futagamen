"""素材：フォント（数字と英大文字）と，金塊の絵柄 20 種（assets/patterns.js）．どちらも手元の ROM から作る（git には入れない）．
絵柄データ：PRG $C008 から 20 個の番地（絵柄番号 $86 の順）．各データは 2 バイトずつで $FF 終わり．
  1 バイト目の上位4ビット … $8=横向きの金塊，$C=縦向きの金塊，$B=横向きの別の絵，$F=縦向きの別の絵（ゴムのわなと推定．未確認）
  1 バイト目の下位4ビット＋2バイト目 … 画面のマス目（横32）での位置（$2000 からの番地）
出力：window.CLU_PATTERNS = [ [[種類0〜3, 列, 行], …], … ]   種類 0=横の金塊 1=縦の金塊 2=横のわな 3=縦のわな"""
import json, os
import gamelib

TILES = list(range(0x100, 0x124))
KIND = {0x80: 0, 0xC0: 1, 0xB0: 2, 0xF0: 3}


def patterns(prg):
    out = []
    for i in range(20):
        o = (prg[8 + i * 2] | (prg[9 + i * 2] << 8)) - 0xC000; pat = []
        while prg[o] != 0xFF:
            a = ((prg[o] & 0x0F) << 8) | prg[o + 1]
            pat.append([KIND[prg[o] & 0xF0], a % 32, a // 32]); o += 2
        out.append(pat)
    return out


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[i] for i in TILES], os.path.join(theme, "assets", "font.png"), plane=1)   # 字は色1，地は色3
    open(os.path.join(theme, "assets", "patterns.js"), "w").write("window.CLU_PATTERNS=" + json.dumps(patterns(gamelib.prg(rom)), separators=(",", ":")) + ";\n")
