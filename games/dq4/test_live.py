"""自動試験（ext）：本物のゲームを動かしながら，下画面のプログラムが読み取った値をゲームの値と突き合わせる．
電源投入から始めた状態（.cache/dq4/king.st．無ければ capture_world.py の手順で作る）→ 王の間 → 城下町 → 世界地図で戦闘 N 回 → 夜まで．
  python3 games/dq4/test_live.py [戦闘の回数]"""
import random
from live import *
import capture_world as cw
from PIL import Image

N = int(sys.argv[1]) if len(sys.argv) > 1 else 6
nes = Nes(game="dq4"); H = Harness(); ng = 0; d = {}; shots = []


def check(ok, msg):
    global ng
    print(("  OK " if ok else "  NG ") + msg); ng += not ok


def run(n, *b, every=6):
    global d
    nes.hold(*b)
    for _ in range(n):
        nes.run(1)
        if nes.frames % every == 0: d = H.feed(values(nes))
    nes.pad = 0


def word(a): return int(nes.peek(a)[0]) | int(nes.peek(a + 1)[0]) << 8


if not os.path.exists(os.path.join(C, "king.st")):
    nes.run(200); cw.keys(nes, cw.BOOT); nes.press("b", 5, 40); nes.press("b", 5, 40); save(nes, "king")
load(nes, "king"); run(30)
check(d["loc"] == "sub" and (nes.ram[0x63], nes.ram[0x64]) == (2, 1) and d["live"] == [32, 36], "王の間：場所 %s，地図の大きさ %s" % (d["loc"], d["live"])); picture(nes, "t_king", "tab=0&in=1")
nes.hold("down"); run(16 * 40, "down"); run(60)
check(d["loc"] == "sub" and (nes.ram[0x63], nes.ram[0x64]) == (2, 0) and d["live"] == [38, 41], "城下町：場所 %s，地図の大きさ %s" % (d["loc"], d["live"]))
cw.goto(nes, [(19, 29), (14, 29), (14, 40)]); run(40, "down"); run(200)
check(d["loc"] == "world", "外へ出た：%s" % d["loc"])
kills = {}; seen = {}; rnd = random.Random(3)
for b in range(N):
    t = still = 0
    while not d["battle"] and t < 900:
        p = (nes.ram[0x42], nes.ram[0x43]); run(16, "left" if (t // 6) % 2 else "right"); t += 1
        still = still + 1 if p == (nes.ram[0x42], nes.ram[0x43]) else 0
        if still >= 4 and not d["battle"]: nes.screenshot(os.path.join(SH, "t_stuck.png"), 1); [run(4, k) or run(40) for k in ("a", "b", "b", "b")]; still = 0          # 窓が開いたままで歩けないときは閉じる
        assert nes.ram[0x63] == 2
    check(bool(d["battle"]), "%d 回目の戦闘（%d 歩目）" % (b + 1, t)); run(240)
    g = nes.peek(0x7206, 4); ids = {}
    for k in range(8):
        q = 0x7274 + 14 * k
        if word(q + 10): ids[k] = (int(g[nes.peek(q + 13)[0] & 3]), word(q + 10))
    check({int(k): (d["battle"]["id"][k], d["battle"]["hp"][k]) for k in d["battle"]["id"]} == ids, "敵 %s" % ids)
    if len(shots) < 4: picture(nes, "t_battle%d" % b, "tab=0"); shots.append(nes.frame.copy())
    for i in ids.values(): kills[i[0]] = kills.get(i[0], 0) + 1
    for i in {i[0] for i in ids.values()}: seen[i] = seen.get(i, 0) + 1
    for _ in range(120):                                      # 「こうげき」で勝つまで（HP は試験のために戻す）
        nes.wpoke(0x60B6, 27); run(4, "a"); run(26)
        if not d["battle"]: break
    run(120); run(60)
s = d["save"]
check({int(k): v for k, v in s["kills"].items()} == kills, "倒した数 %s（正 %s）" % (s["kills"], kills)); check({int(k): v for k, v in s["seen"].items()} == seen, "出会った回数 %s" % s["seen"])
r = d["party"][0]
check((r["hp"], r["mhp"], r["lv"], r["ex"]) == (word(0x60B6), word(0x60C1), int(nes.peek(0x60BA)[0]), word(0x60C5)), "ライアン HP %d/%d レベル %d 経験値 %d" % (r["hp"], r["mhp"], r["lv"], r["ex"]))
picture(nes, "t_status", "tab=1"); picture(nes, "t_world", "tab=0"); picture(nes, "t_book", "tab=4", store={"visited": {}, "pins": [], "stepsW": 1, "stepsS": 1, "nights": 0, "seen": s["seen"], "kills": s["kills"], "maxhp": s["maxhp"]})
sh = Image.new("RGB", (256 * max(1, len(shots)), 240)); [sh.paste(Image.fromarray(f), (i * 256, 0)) for i, f in enumerate(shots)]; sh.save(os.path.join(SH, "t_game.png"))
H.close(); print("NG %d" % ng); sys.exit(ng > 0)
