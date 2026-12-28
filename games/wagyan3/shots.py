"""確認用：主な画面を全部撮る → .cache/<id>/shots/  （先に capture_pal.py と python3 tools/build.py <id>）
実際に動かしたゲームの RAM の値（通常面・しりとり・神経衰弱・数字さがしを実際に進めた値の列）を下画面に流す．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from wg import *
import verify_shiritori as vs, wgdata
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game(GID); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({G["id"] + "_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot(GID, os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


def run(nes, n, seq, every=6):
    for f in range(n):
        nes.run(1)
        if f % every == 0: seq.append(vals(nes))


def wait(nes, cond, seq, maxf=3000, press=True):
    for f in range(maxf):
        if cond(nes.ram): return True
        if press and f % 20 == 0: nes.press("a", 2, 0)
        else: nes.run(1)
        if f % 6 == 0: seq.append(vals(nes))
    return False


def shinkei_turn(r): return r[0x61] == 5 and r[0x94] == 1


if __name__ == "__main__":
    W = wgdata.words(gamelib.prg(open(G["rom_path"], "rb").read()))
    nes = Nes2(game=GID); nes.run(5)
    # 通常面：開始直後 → 進めて Pow を取る → 声を出さずに進めてやられる
    load(nes, "start"); seq = [vals(nes)]
    for i in range(700):
        nes.hold(*(["right"] + (["a"] if i % 40 < 22 else []) + (["b"] if i % 16 < 3 else []))); nes.run(1)
        if i % 100 == 99: seq.append(vals(nes))
    print("通常面", {k: seq[-1][k] for k in ("scene", "sub", "lives", "pow", "cleared")}); nes.screenshot(os.path.join(SH, "main_game.png"), 1)
    go("main_real", "tab=0", [{"v": v} for v in seq])
    for i in range(1500):
        nes.hold(*(["right"] + (["a"] if i % 50 < 10 else []))); nes.run(1)
        if i % 30 == 0: seq.append(vals(nes))
        if nes.ram[0x132] < 2 and nes.ram[0x61] == 2: break
    nes.pad = 0; nes.run(30); seq.append(vals(nes)); print("やられた後", {k: seq[-1][k] for k in ("scene", "sub", "lives", "pow", "cleared")}); nes.screenshot(os.path.join(SH, "main_game_death.png"), 1)
    go("main_death", "tab=0", [{"v": v} for v in seq]); go("record_death", "tab=4", [{"v": v} for v in seq])
    go("title", "tab=0", [{"v": {"scene": 1}}])
    base = seq[0]
    go("shiri_idle", "tab=1", [{"v": base}]); go("shinkei_idle", "tab=2", [{"v": base}]); go("num_idle", "tab=3", [{"v": base}])
    for pg in (1, 8, 15): go("zukan_%d" % pg, "tab=4&page=%d" % pg, [{"v": base}])
    # しりとり：実際のボス戦の値．通常面 → しりとりへ移ったときのタブの自動切りかえも見る
    for name in ("shiri_00", "shiri_28"):
        load(nes, name); s = [base, vals(nes)]
        vs.wait_turn(nes, hook=lambda f: s.append(vals(nes)) if f % 6 == 0 else None); nes.run(30); s.append(vals(nes))
        nes.screenshot(os.path.join(SH, name + "_game.png"), 1)
        steps = [{"v": v} for v in s]
        for h in (0, 1, 2): go("%s_hint%d" % (name, h), "tab=0&hint=%d" % h, steps)
        go(name + "_tap", "tab=0&hint=2", steps + [{"tap": [4 + 52 * 3 + 20, 42 + 32 * 2 + 10]}])
        go(name + "_btn", "tab=0&hint=0", steps + [{"tap": [270, 30]}])
        r = nes.ram; c = vs.candidates(W, [int(x) for x in r[0x400:0x418]], int(r[0xC0])); c = [x for x in c if x[2]["l"] != 0x2D] or c
        vs.goto(nes, c[0][0]); nes.press("a", 4, 40); s.append(vals(nes))
        vs.wait_turn(nes, hook=lambda f: s.append(vals(nes)) if f % 6 == 0 else None); nes.run(30); s.append(vals(nes))
        nes.screenshot(os.path.join(SH, name + "_game2.png"), 1)
        go(name + "_turn2", "tab=0&hint=2", [{"v": v} for v in s])
    # 神経衰弱：相手が2枚めくる → 自分がそろえる → 自分が外す → 相手の番 …
    load(nes, "shinkei_35"); s = [base, vals(nes)]
    wait(nes, shinkei_turn, s); nes.run(20); s.append(vals(nes)); nes.screenshot(os.path.join(SH, "shinkei_game_a.png"), 1)
    for h in (0, 1, 2): go("shinkei_a_hint%d" % h, "tab=0&hint=%d" % h, [{"v": v} for v in s])
    r = nes.ram; b = [int(x) for x in r[0x400:0x418]]
    i = next(k for k in range(24) if b[k] < 0x48 and b.count(b[k]) == 2); j = max(k for k in range(24) if b[k] == b[i])
    vs.goto(nes, i); nes.press("a", 4, 20); s.append(vals(nes)); wait(nes, shinkei_turn, s, press=False); nes.run(20); s.append(vals(nes))
    go("shinkei_b_pick1", "tab=0&hint=1", [{"v": v} for v in s])
    vs.goto(nes, j); nes.press("a", 4, 30); s.append(vals(nes)); nes.screenshot(os.path.join(SH, "shinkei_game_c.png"), 1)
    go("shinkei_c_pick2", "tab=0&hint=1", [{"v": v} for v in s])
    run(nes, 200, s); wait(nes, shinkei_turn, s); nes.run(20); s.append(vals(nes)); nes.screenshot(os.path.join(SH, "shinkei_game_d.png"), 1)
    print("そろえた後 盤面", " ".join("%02X" % x for x in nes.ram[0x400:0x418])); print("　　　　　 記憶", " ".join("%02X" % x for x in nes.ram[0x4C0:0x4D8]))
    go("shinkei_d_matched", "tab=0&hint=2", [{"v": v} for v in s])
    r = nes.ram; b = [int(x) for x in r[0x400:0x418]]; free = [k for k in range(24) if b[k] < 0x48]
    k1 = free[3]; k2 = next(k for k in free if b[k] != b[k1] and k > 5)
    vs.goto(nes, k1); nes.press("a", 4, 20); wait(nes, shinkei_turn, s, press=False); nes.run(20)
    vs.goto(nes, k2); nes.press("a", 4, 30); s.append(vals(nes)); run(nes, 200, s)
    wait(nes, shinkei_turn, s); nes.run(20); s.append(vals(nes)); nes.screenshot(os.path.join(SH, "shinkei_game_e.png"), 1)
    print("外した後 盤面", " ".join("%02X" % x for x in nes.ram[0x400:0x418])); print("　　　　 記憶", " ".join("%02X" % x for x in nes.ram[0x4C0:0x4D8]))
    go("shinkei_e_later_hint1", "tab=0&hint=1", [{"v": v} for v in s]); go("shinkei_e_later_hint2", "tab=0&hint=2", [{"v": v} for v in s])
    # 数字さがし：実際の盤面と「さがす数字」が進んでいく値の列
    load(nes, "num_04"); s = [base, vals(nes)]
    wait(nes, lambda r: r[0x61] == 5, s, press=False); nes.run(30); s.append(vals(nes)); nes.screenshot(os.path.join(SH, "num_game_a.png"), 1)
    for h in (0, 1, 2): go("num_start_hint%d" % h, "tab=0&hint=%d" % h, [{"v": v} for v in s])
    run(nes, 700, s); nes.screenshot(os.path.join(SH, "num_game_b.png"), 1)
    print("数字さがし さがす数字", s[-1]["num"] + 1, "盤面", [s[-1]["g%d" % i] + 1 for i in range(40)])
    go("num_later_hint2", "tab=0&hint=2", [{"v": v} for v in s])
    # たいせんモード（2人対戦）：しりとりと数字さがしの開始直後
    load(nes, "vs_shiri"); s = [base, vals(nes)]; nes.press("a", 4, 30); nes.press2("a", 4, 30); run(nes, 400, s); nes.screenshot(os.path.join(SH, "vs_shiri_game.png"), 1)
    go("vs_shiri", "tab=0&hint=2", [{"v": v} for v in s])
    load(nes, "vs_num"); s = [base, vals(nes)]; nes.press("a", 4, 30); nes.press2("a", 4, 30); run(nes, 500, s); nes.screenshot(os.path.join(SH, "vs_num_game.png"), 1)
    go("vs_num", "tab=0&hint=2", [{"v": v} for v in s])
