"""スーパーマリオブラザーズDX の素材：手元の ROM から，マスの絵の組み合わせ表（12:4000 から 8 バイト×256）と，チャレンジの めざす得点（11:71D4 から 3 バイト×32．10 分の 1）だけを取り出す．絵は遊んでいる時の VRAM から作る"""
import base64, json, os


def build(g, theme, rom):
    t = rom[0x12 * 0x4000:0x12 * 0x4000 + 0x800]; assert t[8:16] == bytes.fromhex("0130013201310133"); p = 0x11 * 0x4000 + 0x31D4
    goal = [int.from_bytes(rom[p + 3 * i:p + 3 * i + 3], "little") * 10 for i in range(32)]; assert goal[0] == 26000
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.SMBDX=" + json.dumps({"cell": base64.b64encode(t).decode(), "goal": goal}) + ";\n")
