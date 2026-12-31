"""スーパーマリオランド2の素材：ブロック（16×16）の絵の組み合わせ表（1 組 128 個×4 枚）24 組を，手元の ROM のバンク 8 の頭から取り出す．面の並びと絵は，遊んでいる間にゲームのメモリから読む"""
import base64, os


def build(g, theme, rom):
    open(os.path.join(theme, "assets", "data.js"), "w").write('window.SML2 = "%s";\n' % base64.b64encode(rom[8 * 0x4000:8 * 0x4000 + 24 * 0x200]).decode())
