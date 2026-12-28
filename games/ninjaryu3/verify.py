"""忍者龍剣伝III：忍術の持ち替え（アイテムを自機の位置に出してゲームに取らせる）を，動いている最中に行う試験．  python3 games/ninjaryu3/verify.py
下画面のプログラム（dist の app.js）を tools/harness.js でエミュレータにつなぎ，右へ走りながら跳びながらの状態で，時機を変えてタッチする．
値は 6 コマごとに渡し，書き込みは次の 6 コマの間に1コマ1バイトずつ入れる（タッチから書き終わるまで 0.1〜0.2 秒の遅れがある想定）．
見ること：忍術が替わるか／替わるまでのコマ数／取りそこねたアイテムが残らないか（アイテムの枠のフラグ）／体力・残機が変わらないか
あわせて：忍術5種の1回に使う忍力，剣の強化（$A9），アイテムの枠が後で空くか"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib
from capture_items import give
from test_theme import Harness, PTS, KEY

NAMES = ["風車手裏剣", "火炎の術", "火竜の術", "真空斬り", "火炎車の術"]
TAPX = lambda i: 2 + i * 64 + 30


def case(state, target, t_tap, pads):
    nes = nes_at(state); h = Harness(); q = []; hp0 = int(nes.ram[0xA7]); lives0 = int(nes.ram[0xC4])
    store = {KEY: json.dumps({"stock": [0, 1, 2, 3, 4], "deaths": [0] * 7, "swaps": 0, "reached": 0, "clears": 0})}
    h.p.stdin.write(json.dumps({"v": {}, "tap": None}) + "\n"); h.p.stdin.flush(); h.p.stdout.readline()
    done = None; nwrites = 0; mine = set(); mode_at_tap = None
    for n in range(t_tap + 40):
        for k in range(6):
            nes.pad = 0; f = n * 6 + k
            b = [p for p, period, on in pads if f % period < on]
            if b: nes.hold(*b)
            if q: nes.poke(*q.pop(0))
            nes.poke(0xA7, 16)
            nes.run(1)
        ram = nes.ram; v = gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
        if n == 0:                                   # ストックを全部持っている状態にする（忍術の値を順に見せる）
            for a in range(5): h.send({"v": dict(v, art=a)})
        r = h.send({"v": v})
        q += [tuple(w) for w in r["w"]]; nwrites += len(r["w"])
        mine |= {a - 0x4EA for a, v in q if 0x4EA <= a <= 0x4ED and v == 0x81}
        if n == t_tap:
            r = h.send({"tap": [TAPX(target), 100]}); q += [tuple(w) for w in r["w"]]; nwrites += len(r["w"]); mode_at_tap = int(ram[0xB4])
        if n > t_tap and done is None and ram[0x9F] == target: done = n - t_tap
    ram = nes.ram
    mine |= {a - 0x4EA for a, v in q if 0x4EA <= a <= 0x4ED and v == 0x81}
    left = [i for i in mine if (ram[0x4EA + i] & 0x82) == 0x80 and ram[0x3E2 + i] == target]      # 下画面が出したまま取られていないアイテム
    h.p.kill()
    return done, nwrites, left, int(ram[0xC4]) == lives0, mode_at_tap


def main():
    nes = nes_at("play"); st = nes.save_state()
    print("1回に使う忍力:", end=" ")
    for a in range(5):
        nes.load_state(st); nes.poke(0xCD, 60); give(nes, a); nes.run(20)
        nes.hold("up"); nes.run(3); nes.hold("up", "b"); nes.run(4); nes.pad = 0; nes.run(30); print(NAMES[a], 60 - nes.ram[0xCD], end="，")
    print()
    nes.load_state(st); give(nes, 5); nes.run(20); print("剣の強化アイテム（種類 5）を取る：$A9 = %d" % nes.ram[0xA9])
    nes.load_state(st); give(nes, 1); log = []
    for f in range(400):
        if f > 60: nes.hold("right")
        nes.run(1); e = "%02X" % nes.ram[0x4ED]
        if not log or log[-1][1] != e: log.append((f, e))
    nes.pad = 0; print("出したアイテムの枠のフラグ（60 コマ目から右へ歩く）:", log)
    res = []
    for name, state, pads in (("立ち止まり", "area00", []), ("右へ走る", "area00", [("right", 1, 1)]), ("走りながら跳ぶ", "area00", [("right", 1, 1), ("a", 40, 14)]),
                              ("走りながら跳ぶ（2-2B）", "area06", [("right", 1, 1), ("a", 34, 12)]), ("左右に動きながら跳ぶ（4-2A）", "area17", [("right", 60, 30), ("left", 60, 0), ("a", 28, 10)])):
        for t_tap in range(3, 43, 4):
            target = 1 + (t_tap // 4) % 4
            done, nw, left, lives_ok, mode = case(state, target, t_tap, pads)
            res.append((name, t_tap, done, nw, left, lives_ok, mode))
        rs = [r for r in res if r[0] == name]
        acc = [r for r in rs if r[3] > 0]
        print("%s：%d 通り．断った %d（そのときの $B4：%s）．受け付けた %d のうち替わった %d，替わるまでの読み取り回数 %s，取り残し %d，書き込みバイト数 %s" %
              (name, len(rs), len(rs) - len(acc), sorted(set("%02X" % r[6] for r in rs if r[3] == 0)), len(acc), sum(r[2] is not None for r in acc),
               sorted(set(r[2] for r in acc if r[2] is not None)), sum(bool(r[4]) for r in acc), sorted(set(r[3] for r in acc))))
        for r in acc:
            if r[2] is None: print("   替わらなかった：", r)


if __name__ == "__main__":
    main()
