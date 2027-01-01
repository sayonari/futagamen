"""世界地図の上の「場所」（町・城・洞窟・ほこら・塔など）を，地図の絵から拾い，実際に 1 歩入ってマップ番号を調べる．
capture_tiles.py と同じ方法（戦闘終了の直前に現在地を書き換える）で場所の隣に立ち，1 歩入って $8B（マップ番号）・$9A（種類）・
$88,$89（マップの幅・高さ）を読む．入れなかった場所は map を null にする．
出力: .cache/dq3/places.json（座標は ROM 由来なので git に入れない），.cache/dq3/places_shots.png（入った直後の画面の一覧）
使い方: python3 games/dq3/explore_places.py [under]     under＝下の世界（先に capture_under.py）→ places_under.json"""
import json, os, sys, zlib
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_tiles as ct

C = ct.C
# 絵（16x16 の画素の CRC32）→ (種類, 幅, 高さ)．2 マス以上の絵は左上のマスで代表させる
KIND = {0x2157D148: ("hokora", 1, 1), 0x5CBF170B: ("cave", 1, 1), 0x385BD33B: ("castle", 2, 2), 0x451DA8A2: ("town", 1, 1),
        0xD5718A0F: ("town", 2, 1), 0x5B39DF4C: ("tower", 1, 2), 0xF5A0F415: ("hole", 1, 1), 0x43DF7D5A: ("pyramid", 1, 1)}


def find(name="world"):
    sh = np.array(Image.open(os.path.join(C, name + "_tiles.png")).convert("RGB")); ids = np.load(os.path.join(C, name + "_ids.npy"))
    out = []
    for i in range(int(ids.max()) + 1):
        k = KIND.get(zlib.crc32(sh[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16].tobytes()))
        if not k: continue
        for y, x in np.argwhere(ids == i): out.append({"x": int(x), "y": int(y), "w": k[1], "h": k[2], "kind": k[0]})
    return sorted(out, key=lambda p: (p["y"], p["x"]))


def enter(nes, S, p, view=ct.view):
    cells = [(p["x"] + i, p["y"] + j) for j in range(p["h"] - 1, -1, -1) for i in range(p["w"])]
    for tx, ty in cells:
        for d, dx, dy in (("up", 0, 1), ("down", 0, -1), ("left", 1, 0), ("right", -1, 0)):
            if (tx + dx, ty + dy) in cells: continue
            view(nes, S, tx + dx, ty + dy); nes.hold(d); nes.run(16); nes.pad = 0; nes.run(150)
            r = nes.ram
            if r[0x9A] != 0 and not ct.black(nes):
                return {"map": int(r[0x8B]), "type": int(r[0x9A]), "mw": int(r[0x88]), "mh": int(r[0x89]), "px": int(r[0x30]), "py": int(r[0x31])}, nes.frame.copy()
    return None, None


def explore(name, out, view):
    nes = ct.Nes(game="dq3"); S = ct.ret_state(nes); ps = find(name); shots = []
    for p in ps:
        r, f = enter(nes, S, p, view)
        p.update(r or {"map": None})
        if f is not None: shots.append(f)
        print(p, flush=True)
    json.dump(ps, open(os.path.join(C, out + ".json"), "w"))
    cols = 8; rows = (len(shots) + cols - 1) // cols; sheet = np.zeros((rows * 120, cols * 128, 3), np.uint8)
    for i, f in enumerate(shots): sheet[i // cols * 120:i // cols * 120 + 120, i % cols * 128:i % cols * 128 + 128] = f[::2, ::2]
    Image.fromarray(sheet).save(os.path.join(C, out + "_shots.png"))
    print("場所", len(ps), "入れた", len(shots), "コマ", nes.frames)


if __name__ == "__main__":
    if sys.argv[1:2] == ["under"]: import capture_under; explore("under", "places_under", capture_under.view)
    else: explore("world", "places", ct.view)
