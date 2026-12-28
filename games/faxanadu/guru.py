"""確認用：エオリスの教会（状態 s16）で神父に話しかけ，合言葉が出るまでの画面と毎コマの RAM を記録する．
  python3 games/faxanadu/guru.py [--again] [番地=値 …]   （1 回目は指輪をもらう会話．--again で 2 回目＝合言葉）  → .cache/faxanadu/guru.png，guru_ram.npy"""
import sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/faxanadu")
from probe import *
def talk(nes, pokes=(), presses=14, wait=110):
    """神父の前まで歩いて話しかけ，A で送る．各段の画面と，毎コマの RAM を返す"""
    for a, v in pokes: nes.poke(a, v)
    R = []; fr = []
    def run(n):
        for _ in range(n): nes.run(1); R.append(nes.ram)
    nes.hold("left")
    for i in range(400):
        run(1)
        if nes.ram[0x9E] <= 0x48: break
    nes.pad = 0; run(10); nes.hold("up"); run(10); nes.pad = 0; run(wait); fr.append(nes.frame.copy())
    for i in range(presses):
        nes.hold("a"); run(8); nes.pad = 0; run(wait); fr.append(nes.frame.copy())
    return fr, np.array(R)
if __name__ == "__main__":
    nes = Nes(game="faxanadu"); load(nes, "guru_end" if "--again" in sys.argv else "s16")
    pk = [(int(a, 16), int(v, 0)) for a, v in (x.split("=") for x in sys.argv[1:] if "=" in x)]
    fr, R = talk(nes, pk)
    cols = 5; rows = (len(fr) + cols - 1) // cols
    sh = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(fr): sh[(i // cols) * 240:(i // cols) * 240 + 240, (i % cols) * 256:(i % cols) * 256 + 256] = f
    Image.fromarray(sh).save(C + "/guru.png"); np.save(C + "/guru_ram.npy", R); save(nes, "guru_end2" if "--again" in sys.argv else "guru_end")
