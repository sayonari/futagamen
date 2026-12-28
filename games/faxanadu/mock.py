"""保存してある状態（.cache/faxanadu/<名前>.st）の RAM から，下画面に流す値（JSON）を作る．確認用．
使い方: python3 games/faxanadu/mock.py <状態名> [番地=値 …]   例: python3 games/faxanadu/mock.py idle 63E=5"""
import json, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from nesrun import Nes


def values(name, pokes=(), run=1):
    g = gamelib.game("faxanadu"); nes = Nes(game="faxanadu")
    nes.load_state(pickle.load(open(os.path.join(g["cache"], name + ".st"), "rb"))); nes.run(run)
    for a, v in pokes: nes.poke(a, v)
    ram = nes.ram
    return gamelib.decode(gamelib.points(g), lambda a, s: ram[a:a + s].tobytes())


if __name__ == "__main__":
    pk = [(int(a, 16), int(v, 0)) for a, v in (x.split("=") for x in sys.argv[2:])]
    print(json.dumps(values(sys.argv[1], pk), separators=(",", ":")))
