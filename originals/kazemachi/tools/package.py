import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
prg = open(R + "/build/prg.bin", "rb").read(); ch = open(R + "/build/art.chr", "rb").read(); assert len(prg) == 262144, len(prg); assert len(ch) == 131072
rom = b"NES\x1a" + bytes([16, 16, 0x43, 0x00]) + bytes(8) + prg + ch      # MMC3，横に 2 画面，電池つき RAM
open(R + "/dist/kazemachi.nes", "wb").write(rom); crc = "%08X" % zlib.crc32(rom[16:])
g = dict(id="kazemachi", title="風待ちの砦", rom="dist/kazemachi.nes", crc=crc, profileId="KZMC", themeId="KazemachiDS", original=True)
g.update(json.load(open(R + "/tools/info.json")) if os.path.exists(R + "/tools/info.json") else {})
json.dump(g, open(R + "/game.json", "w"), ensure_ascii=False, indent=2)
print("  dist/kazemachi.nes %d KB  CRC32 %s" % (len(rom) // 1024, crc))
