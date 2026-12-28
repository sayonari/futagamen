"""解析用：PRG を検索・逆アセンブルする小道具（.cache/venv/bin/python で動かす）．マッパー2（UxROM）用：
16KB バンク 0〜6 が $8000〜$BFFF に切り替わり，最後のバンク 7 が $C000〜$FFFF に固定．
  dz.py find 855F                バイト列を探す（バンク番号と番地つき）
  dz.py dis <バンク> <番地> <行数>   そのバンクを $8000 に，固定バンクを $C000 に置いて逆アセンブル
  dz.py hex <PRG内位置> <長さ>"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
GID = os.path.basename(os.path.dirname(os.path.abspath(__file__)))
prg = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
NB = len(prg) // 0x4000


def where(o):
    b = o // 0x4000
    return "b%X:%04X(prg %05X)" % (b, (0xC000 if b == NB - 1 else 0x8000) + o % 0x4000, o)


if __name__ == "__main__":
    if sys.argv[1] == "find":
        pat = bytes.fromhex(sys.argv[2]); o = -1
        while True:
            o = prg.find(pat, o + 1)
            if o < 0: break
            print(where(o), prg[max(0, o - 6):o + len(pat) + 8].hex())
    elif sys.argv[1] == "dis":
        import dis as D
        b = int(sys.argv[2], 16); addr = int(sys.argv[3], 16); n = int(sys.argv[4])
        if addr >= 0xC000: print(D.dis(prg, (NB - 1) * 0x4000, addr, n, 0x4000))
        else: print(D.dis(prg, b * 0x4000, addr, n, 0x4000, extra=[((NB - 1) * 0x4000, 0xC000, 0x4000)]))
    elif sys.argv[1] == "hex":
        o = int(sys.argv[2], 16); n = int(sys.argv[3], 16)
        for i in range(0, n, 16): print("%05X " % (o + i), prg[o + i:o + i + 16].hex(" "))
