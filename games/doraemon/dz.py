"""逆アセンブルの補助：python dz.py <バンク(32KB 単位)> <CPU番地> <行数> ／ find <バンク> <16進の並び>"""
import sys, os, re
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib, dis as D
g = gamelib.game("doraemon"); prg = gamelib.prg(gamelib.rom_bytes(g))
if sys.argv[1] == "find":
    pat = bytes.fromhex(sys.argv[3]); b = int(sys.argv[2]); p = prg[b * 0x8000:(b + 1) * 0x8000]
    print(" ".join("%04X" % (m.start() + 0x8000) for m in re.finditer(re.escape(pat), p)))
else:
    b = int(sys.argv[1]); a = int(sys.argv[2], 16)
    print(D.dis(prg, b * 0x8000, a, int(sys.argv[3]), 0x8000))
