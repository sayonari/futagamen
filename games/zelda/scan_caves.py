"""地上の入口（最初から開いている黒い入口）に全部入ってみて，洞窟の種類を表す RAM の値と中の画面を集める（調査用）．
先に capture_overworld.py を実行しておく．出力: .cache/zelda/caves.png（一覧），caves.json
爆弾・ろうそく・笛・力のうでわで開ける入口は対象外（最初は黒いマスになっていないため）．"""
import json
from zl import *

if __name__ == "__main__":
    world = np.array(Image.open(os.path.join(C, "overworld.png")).convert("RGB"))
    nes = start_state(); S = nes.save_state(); out = []; frames = []
    for R in range(128):
        r, c = divmod(R, 16); scr = world[r * 176:(r + 1) * 176, c * 256:(c + 1) * 256]
        doors = [(tx, ty) for ty in range(10) for tx in range(16) if scr[ty * 16:ty * 16 + 16, tx * 16:tx * 16 + 16].max() == 0]
        for tx, ty in doors:
            for side in "LRUD":
                if goto_screen(nes, S, R, side) is not None: break
            nes.poke(0x70, tx * 16); nes.poke(0x84, 0x3D + (ty + 1) * 16)
            nes.hold("up"); kind = None
            for _ in range(200):
                nes.run(1); m = int(nes.ram[0x12])
                if m == 11: kind = "cave"; break
                if nes.ram[0x10] > 0 and m == 5: kind = "level"; break
            nes.pad = 0
            if not kind: print("%02X (%d,%d) 入れず" % (R, tx, ty)); continue
            nes.run(260)
            ram = nes.ram
            e = {"screen": R, "tx": tx, "ty": ty, "kind": kind, "level": int(ram[0x10]), "room": int(ram[0xEB]),
                 "ram340": [int(v) for v in ram[0x340:0x360]], "ram420": [int(v) for v in ram[0x420:0x440]]}
            out.append(e); frames.append(nes.frame[64:240].copy())
            print("%02X (%d,%d) %s level=%d $350=%02X" % (R, tx, ty, kind, e["level"], ram[0x350]), flush=True)
    json.dump(out, open(os.path.join(C, "caves.json"), "w"))
    np.save(os.path.join(C, "caves.npy"), np.array(frames))
    montage(frames, 6, "caves.png")
