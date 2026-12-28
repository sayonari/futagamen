"""下画面の主な画面を tools/shot.py で撮って .cache/<id>/shots/ に置く（先に capture_items.py と tools/build.py）．
値は実際のゲームの RAM から読む．  python3 games/ninjaryu1/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
from capture_items import give
import gamelib, shot

G = gamelib.game(GID); PTS = gamelib.points(G); OUT = os.path.join(C, "shots"); KEY = GID + "_ds"


def vals(nes, pokes=()):
    for a, v in pokes: nes.poke(a, v)
    nes.run(2)
    for a, v in pokes: nes.poke(a, v)
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data, store=None):
    q = query + ("&store=" + json.dumps({KEY: store}) if store else "")
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), q, json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def sheet_all():
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit() and "poke" not in f)
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sh = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sh.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sh.save(os.path.join(OUT, "_all.png"))


def main():
    FRESH = {"stock": [], "deaths": [0] * 7, "swaps": 0, "reached": 0, "clears": 0}
    SOME = {"stock": [0, 1], "deaths": [1, 3, 0, 0, 0, 0, 0], "swaps": 4, "reached": 1, "clears": 0}
    ALL = {"stock": [0, 1, 2, 3, 4], "deaths": [1, 3, 2, 5, 9, 14, 21], "swaps": 31, "reached": 6, "clears": 0}
    play = vals(nes_at("play"))
    title = dict(play, mode=0)
    nes = nes_at("area06"); give(nes, 5); nes.run(30); give(nes, 1); nes.run(10)        # 2-2B：剣の強化と火炎の術を取った
    mid = vals(nes, [(0xCD, 23), (0xA7, 9)])
    last = vals(nes_at("area44"), [(0xCD, 55), (0xCE, 80), (0xA7, 3), (0xA8, 11)])
    take("01_title", "tab=0", title, FRESH)
    take("02_start", "tab=0", play, FRESH)
    take("03_stock", "tab=0", mid, SOME)
    take("05_last", "tab=0", last, ALL)
    take("06_stage", "tab=1", mid, SOME)
    take("07_stage_last", "tab=1", last, ALL)
    take("08_record", "tab=2", last, ALL)
    take("09_pickup", "tab=0", [{"v": play}, {"v": dict(play, art=3)}], FRESH)
    # タッチ：持っている忍術（風車手裏剣）へ／持っていない忍術／アイテムの枠が全部ふさがっているとき
    X = lambda i: 2 + i * 64 + 30
    r = take("10_tap_windmill", "tab=0", [{"v": mid}, {"tap": [X(0), 100]}, {"v": mid}], SOME)
    take("11_tap_notowned", "tab=0", [{"v": mid}, {"tap": [X(3), 100]}], SOME)
    full = dict(mid, it0=0x81, it1=0x81, it2=0x81, it3=0x81)
    take("12_tap_full", "tab=0", [{"v": full}, {"tap": [X(0), 100]}], SOME)
    # 書き込みの確認：下画面が出した書き込み（4 バイト）をそのままの順で1コマに1バイトずつ入れ，術を使う
    nes = nes_at("area06"); give(nes, 1); nes.run(10); nes.poke(0xCD, 23); nes.run(3)
    for a, v in r["writes"]: nes.poke(a, v); nes.run(1)
    nes.run(6); nes.hold("up"); nes.run(3); nes.hold("up", "b"); nes.run(4); nes.pad = 0; nes.run(10)
    nes.screenshot(os.path.join(OUT, "15_poke_windmill.png"), 1)
    print("15_poke: 書き込み %d バイト，$9F=%02X 忍力 %d（23 から 10 減っていれば風車手裏剣が出た）" % (len(r["writes"]), nes.ram[0x9F], nes.ram[0xCD]))
    sheet_all()


if __name__ == "__main__":
    main()
