"""下画面の主な画面を撮り（.cache/mightybombjack/shots/），番地を実測する．先に tools/build.py mightybombjack．
  .cache/venv/bin/python games/mightybombjack/shots.py
ROM は Rev 1（そのまま起動する）．結果は標準出力に出る（NOTES.md の「確かめ方」の元）．"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mbl import *
import gamelib, shot

G = gamelib.game(GID); PTS = gamelib.points(G); OUT = os.path.join(C, "shots"); KEY = "mightybombjack_ds"


def vals(nes):
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data, store=None):
    q = query + ("&store=" + json.dumps({KEY: store}) if store else "")
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), q, json.dumps(data))
    print(name, "書き込み:", (r or {}).get("writes"), (r or {}).get("errors") or "")
    return r


def brief(v):
    return "部屋%02X 場面%d コイン%d 段階%d タイム%02X 残機%d 拷問残り%02X ボム%d/%d" % (v["room"], v["mode"], v["coins"], v["power"], v["time"], v["lives"], v["tleft"], v["bombs"], v["fire"])


def main():
    nes = nes_at(); nes.run(240); title = vals(nes); print("タイトル画面の値", title)
    nes.press("start", 5, 60); nes.run(240); nes.press("start", 5, 60); nes.run(200); save(nes, "play"); st = nes.save_state()
    play = vals(nes); print("開始直後の値", play)
    FRESH = {"deaths": 0, "maxCoins": 0, "maxTime": 0, "powerUps": 0, "nearMiss": 0}
    # --- 実測 1：コインを 5 枚にして B を3回 → 段階が上がり，コインが減る．そのあと A（ジャンプ）で残り回数が減る
    seq = [{"v": play}]; frames = []
    nes.poke(0x3E2, 5); nes.run(5); log = []
    for k in range(3):
        nes.press("b", 4, 40); v = vals(nes); seq.append({"v": v}); log.append((v["power"], v["jumps"], v["coins"])); frames.append(nes.frame.copy())
    print("B を3回：（段階，$03E1，コイン）", log); p3 = vals(nes)
    for k in range(7):
        nes.press("a", 4, 30); v = vals(nes); seq.append({"v": v}); log.append((v["power"], v["jumps"], v["coins"]))
    print("A を7回：", log[3:]); p2 = vals(nes); frames.append(nes.frame.copy())
    # --- 実測 2：画面上部の表示（T＝$A4 の BCD，M＝$03E2）
    nes.load_state(st); nes.poke(0x3E2, 9); nes.poke(0xA4, 0x95); nes.run(80); warn = vals(nes); frames.append(nes.frame.copy())
    print("コイン 9・タイム $95 を書いたあとの値", brief(warn))
    # --- 実測 3：時間切れで残機が減る
    nes.load_state(st); nes.poke(0xA4, 1); dead = [{"v": vals(nes)}]
    for i in range(40): nes.run(6); dead.append({"v": vals(nes)})
    print("時間切れ：残機 %d → %d" % (dead[0]["v"]["lives"], dead[-1]["v"]["lives"]))
    # --- 実測 4：オレンジ（2段階）にして右へ歩く → 画面が進むと部屋番号 $03BF が 01→02→03，宝箱から出たコインを取ると 1 枚ふえる
    nes.load_state(st); nes.poke(0x3E2, 5); nes.press("b", 4, 40); nes.press("b", 4, 40); walk = []; lastb = ""
    for i in range(10):
        nes.hold("right"); nes.run(30)
        if i in (3, 7): nes.hold("right", "a"); nes.run(6)
        v = vals(nes); walk.append({"v": v}); b = "部屋%02X コイン%d" % (v["room"], v["coins"])
        if b != lastb: print("  歩く", i, b); lastb = b
    pre = nes.save_state(); frames.append(nes.frame.copy())
    for i in range(6):
        nes.hold("right"); nes.run(30); v = vals(nes); walk.append({"v": v}); b = "部屋%02X コイン%d" % (v["room"], v["coins"])
        if b != lastb: print("  歩く", i + 10, b); lastb = b
    # --- 実測 5：コイン 9 枚で 10 枚めを取る → 拷問部屋（場面 7 →部屋 $AC）．$0319 は 49 から，ジャンプで減る
    nes.load_state(pre); nes.poke(0x3E2, 9); tor = []; lastb = ""
    for i in range(1200):
        if i < 120: nes.hold("right")
        elif i > 500 and i % 30 < 4: nes.hold("a")
        else: nes.pad = 0
        nes.run(1)
        if i % 6 == 0:
            v = vals(nes); tor.append({"v": v}); b = "部屋%02X 場面%d コイン%d 拷問残り%02X" % (v["room"], v["mode"], v["coins"], v["tleft"])
            if b != lastb: print("  拷問", i, b); lastb = b
        if i in (60, 420, 1199): frames.append(nes.frame.copy())
    tv = vals(nes)
    # --- 実測 6：王家の間 1（部屋 $90 を書いて読み込ませる）でボムを取ると $AF（うち火つきは $AE）がふえる
    nes.load_state(st); nes.poke(0x3BF, 0x90); nes.poke(0x44, 3); nes.run(200); pal = [{"v": vals(nes)}]; random.seed(3); lastb = ""; best = pal[0]["v"]
    frames.append(nes.frame.copy())
    for i in range(48):
        b = random.choice([("right",), ("left",), ("right", "a"), ("left", "a"), ("a",), ("up", "a", "right"), ("up", "a", "left")])
        nes.hold(*b); nes.run(random.randint(5, 25)); v = vals(nes); pal.append({"v": v})
        if v["room"] == 0x90 and v["bombs"] >= best["bombs"]: best = v
        s = "部屋%02X ボム%d 火つき%d" % (v["room"], v["bombs"], v["fire"])
        if s != lastb: print("  王家の間", i, s); lastb = s
    # --- 実測 7：部屋 $06（ラウンド1の通路の最後）から右へ進むと，つながりの表どおり王家の間 $90 に入るか
    nes.load_state(st); nes.poke(0x3BF, 6); nes.poke(0x44, 3); nes.run(200); lastb = ""
    for i in range(60):
        nes.hold("right", "a") if i % 3 == 0 else nes.hold("right"); nes.run(20); v = vals(nes); s = "部屋%02X 場面%d" % (v["room"], v["mode"])
        if s != lastb: print("  部屋06から右へ", i, s); lastb = s
        if v["room"] == 0x90 and v["mode"] == 5: break
    frames.append(nes.frame.copy()); door = vals(nes)
    sheet(frames, "shots/verify_game.png", 5)
    take("01_title", "tab=0", title, FRESH)
    take("02_start", "tab=0", play, FRESH)
    take("03_power3", "tab=0", p3, FRESH)
    take("04_power2", "tab=0", p2, FRESH)
    take("05_warning", "tab=0", warn, FRESH)
    take("06_caution", "tab=0", dict(play, coins=7, time=0x82), FRESH)
    take("07_round_walk", "tab=1", walk, FRESH)
    take("08_torture_power", "tab=0", tor, FRESH)
    take("09_torture_round", "tab=1", tor, FRESH)
    take("10_palace", "tab=1", pal[:pal.index({"v": best}) + 1], FRESH)
    take("11_round_title", "tab=1", title, FRESH)
    take("12_record_after_play", "tab=2", seq + dead + walk + tor + pal, FRESH)
    take("13_round_last", "tab=1", dict(play, room=0xA1), {"palaces": list(range(16)), "sides": [0xA8, 0xA9], "torture": 2, "maxRound": 17})
    take("14_side_room", "tab=1", dict(play, room=0xA8), FRESH)
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sh = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sh.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sh.save(os.path.join(OUT, "_all.png"))


if __name__ == "__main__":
    main()
