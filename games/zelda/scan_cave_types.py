"""洞窟の種類（$0350）をすべて見るための調査．出発点（画面 $77）の入口の前で画面番号 $EB を書き換えてから入ると，
その画面番号に割り当てられた洞窟が出る（隠し入口の洞窟も見られる）．種類ごとに1枚ずつ画面を並べる．
出力: .cache/zelda/cave_types.png，cave_types.json（{種類: [画面番号…]}）"""
import json
from zl import *

if __name__ == "__main__":
    nes = start_state(); S = nes.save_state(); types = {}; frames = {}
    for X in range(128):
        nes.load_state(S); nes.run(1)
        nes.poke(0xEB, X); nes.poke(0x70, 0x40); nes.poke(0x84, 0x5D)
        nes.poke(0x66D, 255); nes.poke(0x666, 2)          # ルピーと「手紙を見せた」印（薬屋の品ぞろえを出す）
        nes.hold("up"); kind = None
        for _ in range(200):
            nes.run(1); m = int(nes.ram[0x12])
            if m == 11: kind = "cave"; break
            if nes.ram[0x10] > 0 and m == 5: kind = "level"; break
        nes.pad = 0
        if kind != "cave": print("%02X %s level=%d" % (X, kind, nes.ram[0x10])); continue
        nes.run(300); t = "%02X" % nes.ram[0x350]
        types.setdefault(t, []).append("%02X" % X)
        if t not in frames: frames[t] = nes.frame[64:240].copy()
    for t in sorted(types): print(t, " ".join(types[t]))
    json.dump(types, open(os.path.join(C, "cave_types.json"), "w"))
    montage([frames[t] for t in sorted(frames)], 5, "cave_types.png")
