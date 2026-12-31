"""スーパーマリオランド2DX（色つきの改造版）の素材：マスの絵の組は元のゲームと同じ場所（games/sml2/build.py）．足した物は，面ごとの 絵の番号→色の組（$84000 から 256 バイトずつ），面ごとの背景の色（$98000 から 64 バイトずつ）"""
import base64, os


def build(g, theme, rom):
    b = lambda a, n: base64.b64encode(rom[a:a + n]).decode()
    open(os.path.join(theme, "assets", "data.js"), "w").write('window.SML2 = "%s";\nwindow.SML2X = {a: "%s", p: "%s"};\n' % (b(0x20000, 24 * 0x200), b(0x84000, 0x2000), b(0x98000, 0x800)))
