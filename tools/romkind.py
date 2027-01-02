"""中身だけで ROM の機種を見分ける部品と，同梱を許したファミコン以外の ROM の一覧．検査（publish.py，apk_check.py，web/build.py，guests/check.py）で使う．
名前を変えても見つかるように，拡張子ではなく見出しを見る．ロゴの絵そのものは持たず，指紋だけを持つ"""
import hashlib, re, zlib

# ファミコン以外で同梱してよい ROM は，この3本だけ（ゲームボーイの2本は作者の公式の配布物と SHA-1 が同じ物．dogra は自作で，公開サイトの第 1.0 版と同じ物）．増やすときは guests/README.md の基準で確かめてから，ここにも足す
ALLOW = {"8a8f3c1f21f903ea5a7df8fc8b0a6aa5a602e150": "guests/tobu/tobu.gb", "fe6eef70d48dda741f7ad3b6cc5e753e8cd13239": "guests/tobudx/tobudx.gb", "bf49cc3a2a2d69073cb2cfb39a47e86f4e45d6b9": "originals/dogra/dist/dogra.sfc"}
EXT = re.compile(r"\.(nes|fds|unf|unif|gb|gbc|sgb|sfc|smc|fig|swc)$", re.I)      # ROM の拡張子


def sha1(b): return hashlib.sha1(b).hexdigest()
def allowed(b): return ALLOW.get(sha1(b))
def crc(b, system="fc"): return "%08X" % zlib.crc32(b if system != "fc" else b[16:])      # アプリの台帳の指紋．ファミコンだけ，見出し 16 バイトを除く


def kind(b):
    """nes・gb・sfc．ROM と認められなければ None"""
    if b[:4] == b"NES\x1a": return "nes"
    if len(b) >= 0x8000 and zlib.crc32(b[0x104:0x134]) == 0x46195417: return "gb"      # 実機が起動のときに確かめる，題字の部分の指紋
    for off in (0, 512):      # コピー機の見出しの有無
        for h in (0x7FC0, 0xFFC0, 0x40FFC0):
            x = b[off + h:off + h + 0x40]
            if len(x) == 0x40 and (x[0x1C] | x[0x1D] << 8) ^ (x[0x1E] | x[0x1F] << 8) == 0xFFFF and x[0x15] & 0xE0 == 0x20 and x[0x17] in range(7, 14) and all(c >= 0x20 for c in x[:21]): return "sfc"
    return None
