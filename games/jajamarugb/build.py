"""おいらじゃじゃ丸！世界大冒険 の素材：場面ごとの マスの並びと，マスの絵の番号（どちらも ROM のバンク 4）"""
import base64, os


def build(g, theme, rom): open(os.path.join(theme, "assets", "data.js"), "w").write('window.JAJA="%s";\n' % base64.b64encode(rom[0x10000:0x14000]).decode())
