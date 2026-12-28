"""確認用：door_patch.py で建物の表の 1 バイト（会話の番号と見た）を n に差し替え，教会に入り，経験値 1000 を書いて神父に話しかける．
称号（$0437）が上がれば「称号と合言葉をくれる神父」．  python3 games/faxanadu/find_guru.py n(16進) [出力.png]"""
import hashlib, os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/faxanadu")
from probe import *
import door_patch, guru
n = int(sys.argv[1], 16)
path = door_patch.patched(n); nes = Nes(rom=path)
raw, f_ = pickle.load(open(os.path.join(C, "church_door.st"), "rb"))
raw = raw[:14] + hashlib.sha1(open(path, "rb").read()).hexdigest().upper().encode() + raw[54:]
nes.load_state((raw, f_)); nes.run(1)
nes.hold("up"); nes.run(10); nes.pad = 0; nes.run(140)
fr, R = guru.talk(nes, [(0x390, 0xE8), (0x391, 0x03)], presses=int(sys.argv[3]) if len(sys.argv) > 3 else 6)
print("%02X rank %d sc%02X" % (n, nes.ram[0x437], nes.ram[0x63]))
if len(sys.argv) > 2:
    cols = 5; rows = (len(fr) + cols - 1) // cols
    sh = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(fr): sh[(i // cols) * 240:(i // cols) * 240 + 240, (i % cols) * 256:(i % cols) * 256 + 256] = f
    Image.fromarray(sh).save(os.path.join(C, sys.argv[2])); np.save(os.path.join(C, "guru_ram.npy"), R); save(nes, "guru_pw")
os.remove(path)
