"""フラッピーの素材（どれも手元の ROM から dist に作る．git には入れない）：
  assets/font.png    … 背景用パターン表のタイル $40〜$7F（＝文字コード $20〜$5F．ゲームは「文字コード＋$20」をタイル番号にしている）
  assets/keywords.js … キーワードの表（PRG $B99C〜，5 文字×40．k 番目＝面 5k+1〜5k+5．verify_keyword.py で確認）"""
import json, os
import gamelib


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    bg = tiles[256:]
    gamelib.font_png([bg[0x40 + i] for i in range(64)], os.path.join(theme, "assets", "font.png"))
    kw = [prg[0x399C + 5 * k:0x39A1 + 5 * k].decode("ascii") for k in range(40)]
    assert all(len(w) == 5 and w.isalnum() for w in kw), kw
    open(os.path.join(theme, "assets", "keywords.js"), "w").write("window.FLAPPY_KEYWORDS = %s;\n" % json.dumps(kw))
