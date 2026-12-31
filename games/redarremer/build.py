"""レッドアリーマー の素材：手元の ROM から，地図の表（バンク 0 の $3C80〜 と，地図の入っているバンク 3・4・5）を取り出す．絵は遊んでいる時の VRAM から作る"""
import base64, json, os


def build(g, theme, rom):
    b = lambda a, z: base64.b64encode(rom[a:z]).decode(); assert rom[0x3C80:0x3C82] == b"\x00\x51"
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.REDARR=" + json.dumps({"head": b(0x3C80, 0x4000), "3": b(0xC000, 0x10000), "4": b(0x10000, 0x14000), "5": b(0x14000, 0x18000)}) + ";\n")
