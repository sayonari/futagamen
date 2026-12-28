"""確認用：主な画面を全部撮る → .cache/<id>/shots/  （先に capture_pal.py と python3 tools/build.py <id>）
実際に動かしたゲームの RAM の値（しりとり・神経衰弱を実際に進めた値の列）を下画面に流す．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from wg import *
import verify_shiritori as vs
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game(GID); PTS = gamelib.points(G)
TURN, TURN2 = 44, 51       # 神経衰弱：自分の番（1枚目・2枚目）の入力待ちの $72


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({G["id"] + "_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot(GID, os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


def wait(nes, states, maxf=4000, seq=None):
    for f in range(maxf):
        if int(nes.ram[0x72]) in states: return True
        nes.run(1)
        if seq is not None and f % 6 == 0: seq.append(vals(nes))
    return False


if __name__ == "__main__":
    nes = Nes(game=GID); nes.run(5)
    # 通常面（開始直後 → 少し進めてワギャナイザーを取った状態）
    load(nes, "start"); seq = [vals(nes)]
    for i in range(700):
        nes.hold(*(["right"] + (["a"] if i % 40 < 22 else []) + (["b"] if i % 16 < 3 else []))); nes.run(1)
        if i % 100 == 99: seq.append(vals(nes))
    nes.pad = 0; print("通常面", {k: seq[-1][k] for k in ("scene", "sub", "stage", "pow", "lv2")})
    go("main_real", "tab=0", [{"v": v} for v in seq])
    dead = dict(seq[-1]); dead["lv2"] -= 1
    go("main_death", "tab=0", [{"v": v} for v in seq] + [{"v": dead}])
    go("record_death", "tab=5", [{"v": v} for v in seq] + [{"v": dead}])
    go("title", "tab=0", [{"v": {"scene": 0}}])
    go("shiri_idle", "tab=1", [{"v": seq[-1]}]); go("shinkei_idle", "tab=2", [{"v": seq[-1]}]); go("num_idle", "tab=3", [{"v": seq[-1]}]); go("jan_idle", "tab=4", [{"v": seq[-1]}])
    for pg in (1, 9, 17): go("zukan_%d" % pg, "tab=5&page=%d" % pg, [{"v": seq[-1]}])
    # しりとり：実際のボス戦の値．通常面 → しりとりへ移ったときのタブの自動切りかえも見る
    for lv in (0, 2):
        load(nes, "mg4_%d" % lv); s = [seq[-1], vals(nes)]
        wait(nes, (vs.PLAYER,), seq=s); nes.run(30); s.append(vals(nes))
        steps = [{"v": v} for v in s]
        for h in (0, 1, 2): go("shiri_lv%d_hint%d" % (lv, h), "tab=0&hint=%d" % h, steps)
        go("shiri_lv%d_tap" % lv, "tab=0&hint=2", steps + [{"tap": [4 + 52 * 3 + 20, 42 + 32 * 2 + 10]}])
        go("shiri_lv%d_btn" % lv, "tab=0&hint=0", steps + [{"tap": [270, 30]}])
        # 自分で1手進めたあと（相手が返したあとの盤面）
        W = __import__("wgdata").words(gamelib.prg(open(G["rom_path"], "rb").read()))
        r = nes.ram; c = vs.candidates(W, [int(x) for x in r[0x570:0x588]], int(r[0xD4]))
        vs.goto(nes, c[0][0]); nes.press("a", 4, 40); wait(nes, (vs.PLAYER,), seq=s); nes.run(30); s.append(vals(nes))
        go("shiri_lv%d_turn2" % lv, "tab=0&hint=2", [{"v": v} for v in s])
    # 神経衰弱：相手が2枚めくる → 自分が2枚（そろう）→ 相手がめくる … を 0.1 秒ごとの値で流す
    load(nes, "start"); nes.poke(0xD3, 2); nes.poke(0x72, 0); nes.poke(0x71, 9); s = [seq[-1]]
    wait(nes, (TURN,), seq=s); nes.run(20); s.append(vals(nes))
    for h in (0, 1, 2): go("shinkei_a_hint%d" % h, "tab=0&hint=%d" % h, [{"v": v} for v in s])
    r = nes.ram; b = [int(x) for x in r[0x570:0x588]]
    i = next(k for k in range(1, 23) if b[k] < 0x80 and b.count(b[k]) == 2); j = max(k for k in range(24) if b[k] == b[i])
    vs.goto(nes, i); nes.press("a", 4, 4); wait(nes, (TURN2,), seq=s); nes.run(20); s.append(vals(nes))
    go("shinkei_b_pick1", "tab=0&hint=1", [{"v": v} for v in s])
    vs.goto(nes, j); nes.press("a", 4, 30); s.append(vals(nes))
    go("shinkei_c_pick2", "tab=0&hint=1", [{"v": v} for v in s])
    wait(nes, (TURN,), seq=s); nes.run(20); s.append(vals(nes))
    go("shinkei_d_matched", "tab=0&hint=2", [{"v": v} for v in s])
    # 自分が外す → 相手の番 → 自分の番
    r = nes.ram; b = [int(x) for x in r[0x570:0x588]]; free = [k for k in range(24) if b[k] < 0x80]
    vs.goto(nes, free[3]); nes.press("a", 4, 4); wait(nes, (TURN2,), seq=s); nes.run(20)
    k2 = next(k for k in free if b[k] != b[free[3]] and k != free[3] and k > 5)
    vs.goto(nes, k2); nes.press("a", 4, 30); s.append(vals(nes)); nes.run(60)
    wait(nes, (TURN,), seq=s); nes.run(20); s.append(vals(nes))
    go("shinkei_e_later_hint1", "tab=0&hint=1", [{"v": v} for v in s])
    go("shinkei_e_later_hint2", "tab=0&hint=2", [{"v": v} for v in s])
    print("盤面", " ".join("%02X" % x for x in nes.ram[0x570:0x588])); nes.screenshot(os.path.join(SH, "shinkei_game.png"), 1)
    # 数字さがし：実際の盤面と「さがす数字」が進んでいく値の列
    load(nes, "num0"); s = [seq[-1], vals(nes)]
    for h in (0, 1, 2): go("num_start_hint%d" % h, "tab=0&hint=%d" % h, [{"v": v} for v in s])
    for _ in range(900): nes.run(1)
    s.append(vals(nes)); print("数字さがし さがす数字", s[-1]["num"], "盤面", [s[-1]["g%d" % i] for i in range(40)])
    go("num_later_hint2", "tab=0&hint=2", [{"v": v} for v in s]); nes.screenshot(os.path.join(SH, "num_game.png"), 1)
    # じゃんけんカード：相手がめくる → 自分がめくる を数回
    load(nes, "jan0"); s = [seq[-1], vals(nes)]
    for rnd in range(4):
        wait(nes, (14,), seq=s); nes.run(20); s.append(vals(nes))
        if rnd == 0:
            for h in (0, 1, 2): go("jan_a_hint%d" % h, "tab=0&hint=%d" % h, [{"v": v} for v in s])
        r = nes.ram; b = [int(x) for x in r[0x570:0x588]]
        k = next(i for i in range(24) if b[i] & 0xE0 and not b[i] & 1 and i >= 6 * rnd)
        vs.goto(nes, k); nes.press("a", 4, 30); s.append(vals(nes))
        if rnd == 0: go("jan_b_picked", "tab=0&hint=2", [{"v": v} for v in s])
        wait(nes, (4, 5, 6, 7), seq=s)
    wait(nes, (14,), seq=s); nes.run(20); s.append(vals(nes))
    go("jan_c_later_hint1", "tab=0&hint=1", [{"v": v} for v in s]); go("jan_c_later_hint2", "tab=0&hint=2", [{"v": v} for v in s])
    print("じゃんけん 盤面", " ".join("%02X" % x for x in nes.ram[0x570:0x588])); nes.screenshot(os.path.join(SH, "jan_game.png"), 1)
