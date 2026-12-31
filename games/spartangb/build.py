"""スパルタンX（ゲームボーイ）の素材：2×2 のマスの絵の番号（バンク 1 の $72DC から．左上，左下，右上，右下）"""
import base64, os


def build(g, theme, rom): open(os.path.join(theme, "assets", "data.js"), "w").write('window.SPARTAN="%s";\n' % base64.b64encode(rom[0x72DC:0x72DC + 1024]).decode())
