"""上画面の武器名コマンドから6文字を取り出す．出力は dist のみ．"""
import json, os

def build(g, theme, rom):
    p = rom[16:16 + rom[4] * 16384]
    names = []
    for weapon in range(2, 8):
        off = 0x168A4 + (weapon + 0x18) * 2
        ptr = int.from_bytes(p[off:off + 2], 'little')
        off = 0x16000 + ptr - 0xA000
        assert p[off:off+2] == bytes([0x28,0x27])
        off += 2; tiles = []
        while len(tiles) < 6:
            op = p[off]; off += 1
            if op == 0xFB:
                count, first = p[off:off + 2]; off += 2
                tiles.extend(range(first, first + count))
            else:
                assert op < 0xF9
                tiles.append(op)
        assert len(tiles) == 6
        names.append(tiles)
    with open(os.path.join(theme,'assets','weapons.js'),'w') as f:
        f.write('window.DRACULA_NAMES=' + json.dumps(names) + ';')
