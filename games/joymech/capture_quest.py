"""クエストを自動で勝ち進め（相手の体力を書き換える），ステージごとの相手を記録する．
出力: .cache/joymech/quest.json  … [{"stage": $A9, "id": $063F, "name": 相手の名前, "mask": $03D0, "count": $B5}, …]（勝った順）
クエストのステージ1・相手選択画面（qsel．無ければ作る）から始める．  python3 games/joymech/capture_quest.py   （10 分ほど）"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jl
from capture_moves import text


def win(n):
    foe = None
    for i in range(12000):
        r = n.ram
        if r[0xCF] == 3 and r[0xD4] == 12 and r[0x7B] == 0xB3:
            if r[0x629] > 1:
                foe = {"stage": int(r[0xA9]), "id": int(r[0x63F]), "name": text(bytes(r[0x688:0x690])), "me": text(bytes(r[0x588:0x590]))}
                n.poke(0x629, 1); n.poke(0x640, 0)
            n.hold(*(("right", "a") if i % 12 < 4 else ("right",) if i % 12 < 8 else ("b",)))
        else:
            n.pad = 0
            if i % 90 < 6 and i > 300: n.hold("a")
            if r[0xCF] == 1 and r[0x7B] == 0xD0 and i > 600 and foe: break
        n.run(1)
    n.pad = 0; n.run(150)
    if foe: foe["mask"] = int(n.ram[0x3D0]); foe["count"] = int(n.ram[0xB5]); foe["stage_after"] = int(n.ram[0xA9])
    return foe


if __name__ == "__main__":
    jl.ensure("qsel"); n = jl.load("qsel"); log = []
    for k in range(60):
        f = win(n)
        if not f: break
        if not log or (f["stage"], f["name"]) != (log[-1]["stage"], log[-1]["name"]): log.append(f)
        print(k, f, flush=True)
        json.dump(log, open(os.path.join(jl.CACHE, "quest.json"), "w"), ensure_ascii=False, indent=0)
        n.screenshot(os.path.join(jl.CACHE, "quest_last.png"), 1)
