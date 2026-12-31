"""コロコロカービィの素材：地面のマス（16×16）の組み立て表 5 種類を，手元の ROM から取り出す（1 種類 256 マス×8 バイト：設定と絵の番号が 4 組）．置き場は ROM $3589 の表（番地 2 バイト＋バンク）"""
import base64, os


def build(g, theme, rom):
    T = []
    for k in range(8):
        lo, hi, bank = rom[0x3589 + k * 3:0x3589 + k * 3 + 3]; a = bank * 0x4000 + (hi << 8 | lo) - 0x4000; T.append(base64.b64encode(bytes(rom[a:a + 2048])).decode())
    open(os.path.join(theme, "assets", "meta.js"), "w", encoding="utf-8").write("window.META = [" + ",".join('"%s"' % t for t in T) + "];\n")
