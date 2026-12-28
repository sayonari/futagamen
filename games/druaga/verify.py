"""番地と迷路生成の確認（プロジェクトのルートで  PYTHONPATH=games/druaga python3 games/druaga/verify.py）．
1階で鍵を取った状態（.cache/druaga/f1key.st）から，階数 $C0 を書き換えて扉に入り，各階の開始時の RAM を集める．
  - $0100〜$017F が mazegen.gen(階) と一致するか（全60階）
  - 各階の開始位置・鍵・扉の位置を .cache/druaga/floors.json に残す"""
import json
from bot import *
import mazegen

_nes = None

def enter(floor):
    """エミュレータは1プロセスに1つだけ作り，状態を読み直して使い回す（2つ目を作ると動かなくなる）"""
    global _nes
    if _nes is None: _nes = boot("f1key")
    nes = _nes
    nes.load_state(pickle.load(open(os.path.join(C, "f1key.st"), "rb"))); nes.pad = 0; nes.run(1); ram = nes.ram
    nes.poke(0xC0, floor - 1)
    door = (int(ram[0xAD]), int(ram[0xAC]))
    for _ in range(600):          # 剣はしまったまま歩く．扉に入った（$BB が 0 になった）ら手を離す
        r = nes.ram
        if not r[0xBB]: break
        p = path(r, cell_px(r), door)
        if p: nes.hold(p[0])
        nes.run(2)
    nes.pad = 0
    for _ in range(1200):
        nes.run(1); r = nes.ram
        if r[0xC0] == floor and r[0xBB]: break
    return nes

if __name__ == "__main__":
    bad = []; info = {}
    for f in range(1, 61):
        nes = enter(f); r = nes.ram
        ok = [int(v) & 15 for v in r[0x100:0x180]] == mazegen.gen(f)
        if not ok: bad.append(f)
        info[f] = dict(floor=int(r[0xC0]), start=obj_cell(r, 0x600), key=obj_cell(r, 0x608), door=(int(r[0xAD]), int(r[0xAC])),
                       player=cell_px(r), time="".join(str((int(v) - 0x60) % 16) for v in r[0xB6:0xBB]), lives=int(r[0xCB]))
        if f in (2, 24, 60): save(nes, "floor%d" % f)
    json.dump(info, open(C + "/floors.json", "w"))
    print("迷路が一致しない階:", bad or "なし")
    print("開始位置≠自機:", [f for f in info if tuple(info[f]["start"]) != tuple(info[f]["player"])] or "なし")
    for f in (1, 2, 24, 59, 60): print(f, info[f])
