"""PRG＋CHR → dist/naraku.nes と game.json"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); prg = open(R + "/build/prg.bin", "rb").read(); ch = open(R + "/build/art.chr", "rb").read(); assert len(prg) == 262144 and len(ch) == 131072, (len(prg), len(ch))
rom = b"NES\x1a" + bytes([16, 16, 0x43, 0]) + bytes(8) + prg + ch; os.makedirs(R + "/dist", exist_ok=True); open(R + "/dist/naraku.nes", "wb").write(rom); crc = "%08X" % zlib.crc32(rom[16:])
g = dict(id="naraku", title="奈落の裏方", rom="dist/naraku.nes", crc=crc, profileId="NRKU", themeId="NarakuDS", original=True); g.update(json.load(open(R + "/tools/info.json"))); json.dump(g, open(R + "/game.json", "w"), ensure_ascii=False, indent=2); print("  dist/naraku.nes %d KB  CRC32 %s" % (len(rom) // 1024, crc))
