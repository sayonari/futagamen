"""確認用：エオリスの教会の扉の行き先（ROM の建物の表 PRG $C3FF の 1 バイト）だけを差し替えた ROM を .cache に作り，その建物に入って撮る．
先の町の教会（称号と合言葉をくれる所）へ，そこまで進めずに入るために使った．差し替えた ROM は .cache の中だけに置き，配布しない．
  python3 games/faxanadu/door_patch.py 行き先番号(16進) 出力.png [保存名]"""
import os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/faxanadu")
import gamelib
OFF = 16 + 0xC3FF       # エオリスの建物の表の 3 つめ（教会）の 4 バイト目＝建物の番号＋1
def patched(dest):
    g = gamelib.game("faxanadu"); rom = bytearray(gamelib.rom_bytes(g))
    assert rom[OFF - 3:OFF + 1] == bytes([0x01, 0x00, 0x00, 0x03]), rom[OFF - 3:OFF + 1].hex()
    rom[OFF] = dest
    p = os.path.join(g["cache"], "patched_%02X.nes" % dest); open(p, "wb").write(rom); return p
if __name__ == "__main__":
    from probe import *
    dest = int(sys.argv[1], 16)
    import hashlib
    path = patched(dest); nes = Nes(rom=path)
    raw, fr_ = pickle.load(open(os.path.join(C, "church_door.st"), "rb"))        # 保存状態の先頭にある ROM の SHA-1 を，差し替えた ROM のものに直して読み込む
    raw = raw[:14] + hashlib.sha1(open(path, "rb").read()).hexdigest().upper().encode() + raw[54:]
    nes.load_state((raw, fr_)); nes.run(1)
    nes.hold("up")
    for _ in range(10): nes.poke(0x431, 80); nes.run(1)
    nes.pad = 0; nes.run(140)
    r = nes.ram; print("%02X -> ar%02X sc%02X x%02X y%02X" % (dest, r[0x24], r[0x63], r[0x9E], r[0xA1]))
    Image.fromarray(nes.frame).save(os.path.join(C, sys.argv[2]))
    if len(sys.argv) > 3: save(nes, sys.argv[3])
