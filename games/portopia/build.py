"""ポートピア連続殺人事件の素材：フォント（背景用パターン表の $00〜$5F．数字・ひらがな・一部のカタカナ）と，ROM の表から作る data.js．
data.js（dist の assets/ に置く．ROM 由来なので git に入れない）：
  maze  … 地下迷路の壁（PRG $FC68 から 2 バイト×32 行．上位ビットが x=0．1＝壁）
  words … メニューに出る語（PRG $C117 から 9 バイトずつ）
  move / look / take … 場所番号ごとの「ばしょいどう」「なにか しらべろ」「なにか とれ」のメニュー表（［語番号，条件1，条件2］．条件の意味は NOTES.md）"""
import json, os, unicodedata
import gamelib

CH = ("0123456789あいうえおか" "きくけこさしすせそたちつてとなに" "ぬねのはひふへほまみむめもやゆよ" "らりるれろわをんッロハカウゃゅょ"
      "っべイスタナフホマヤラー゛゜、。" "　■!?・…▶▼ヒ#※Aトアンリ")
# 場所番号 → メニュー表の番地（コマンド処理 $D38D〜，$D62E〜，$D6BF〜 の分岐から読み取ったもの）
MOVE = {1: 0xC5D3, 2: 0xC5FC, 3: 0xC620, 4: 0xC630, 7: 0xC63B, 8: 0xC65F, 9: 0xC688, 10: 0xC6AC, 11: 0xC6B7, 12: 0xC6C2, 13: 0xC6CD, 14: 0xC6D8, 15: 0xC6DE}
LOOK = {1: 0xC8C0, 2: 0xC8D0, 3: 0xC8EA, 4: 0xC909, 5: 0xC928, 6: 0xCB0B, 7: 0xC948, 8: 0xC980, 9: 0xC995, 10: 0xC9A5, 11: 0xC9B5, 12: 0xC9CA, 13: 0xC9DA, 14: 0xC9F4, 15: 0xCA04}
TAKE = {1: 0xCA19, 2: 0xCA24, 3: 0xCA39, 4: 0xCA49, 5: 0xCA54, 7: 0xCA5A, 8: 0xCA65, 9: 0xCA70, 10: 0xCA7B, 11: 0xCA86, 12: 0xCA96, 13: 0xCAA1, 14: 0xCAB1, 15: 0xCABC}


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[0x100 + i] for i in range(0x60)], os.path.join(theme, "assets", "font.png"))
    b = lambda a: prg[a - 0x8000]

    def word(n):
        s = "".join(CH[c] if c < 0x60 else " " for c in prg[0xC117 - 0x8000 + n * 9 + 1:0xC117 - 0x8000 + n * 9 + 9])
        return unicodedata.normalize("NFC", s.replace("゛", "゙").replace("゜", "゚")).strip()

    def menu(a):
        out = []
        while b(a) != 0xFF: out.append([b(a), b(a + 1), b(a + 2)]); a += 5
        return out
    data = {"maze": [b(0xFC68 + 2 * y) << 8 | b(0xFC69 + 2 * y) for y in range(32)],
            "words": [word(n) for n in range(0x67)],
            "move": {k: menu(a) for k, a in MOVE.items()}, "look": {k: menu(a) for k, a in LOOK.items()}, "take": {k: menu(a) for k, a in TAKE.items()}}
    open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8").write("window.PORTOPIA_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
