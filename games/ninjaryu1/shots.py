"""下画面の主な画面を tools/shot.py で撮って .cache/<id>/shots/ に置く（先に capture_items.py と tools/build.py）．
値は実際のゲームの RAM から読む．  python3 games/ninjaryu1/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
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
    FRESH = {"stock": [], "deaths": [0] * 6, "swaps": 0, "reached": 0, "clears": 0}
    SOME = {"stock": [0x81, 0x80], "deaths": [1, 3, 0, 0, 0, 0], "swaps": 4, "reached": 1, "clears": 0}
    ALL = {"stock": [0x81, 0x82, 0x80, 0x85], "deaths": [1, 3, 2, 5, 9, 14], "swaps": 31, "reached": 5, "clears": 0}
    play = vals(nes_at("play"))
    title = dict(play, mode=0)
    mid = vals(nes_at("lv03"), [(0xC9, 0x81), (0x64, 23), (0x65, 9)])
    fw = vals(nes_at("lv03"), [(0xC9, 0x84), (0x64, 23)])
    last = vals(nes_at("lv19"), [(0xC9, 0x85), (0x64, 40), (0x65, 3), (0x66, 11)])
    take("01_title", "tab=0", title, FRESH)
    take("02_start", "tab=0", play, FRESH)
    take("03_stock", "tab=0", mid, SOME)
    take("04_firewheel", "tab=0", fw, SOME)
    take("05_last_warning", "tab=0", last, ALL)
    take("06_stage", "tab=1", mid, SOME)
    take("07_stage_last", "tab=1", last, ALL)
    take("08_record", "tab=2", last, ALL)
    # 入手 → ストック（忍術なし → 手裏剣を取った値を流す）
    take("09_pickup", "tab=0", [{"v": play}, {"v": dict(play, art=0x82)}], FRESH)
    # タッチ：持っている忍術（火炎の術）へ／持っていない忍術／術の弾が残っているとき
    r = take("10_tap_fire", "tab=0", [{"v": mid}, {"tap": [2 + 2 * 79 + 40, 100]}, {"v": mid}], SOME)
    take("11_tap_notowned", "tab=0", [{"v": mid}, {"tap": [2 + 3 * 79 + 40, 100]}], SOME)
    busy = dict(mid, busy=4)
    take("12_tap_busy", "tab=0", [{"v": busy}, {"tap": [2 + 2 * 79 + 40, 100]}, {"v": busy}, {"v": busy}], SOME)
    take("13_tap_busy_then_free", "tab=0", [{"v": busy}, {"tap": [2 + 2 * 79 + 40, 100]}, {"v": busy}, {"v": mid}, {"v": mid}], SOME)
    take("14_tap_firewheel", "tab=0", [{"v": fw}, {"tap": [2 + 2 * 79 + 40, 100]}], SOME)
    # 書き込みの確認：下画面が出した書き込みをそのままエミュレータへ入れ，術を使う
    nes = nes_at("lv03"); nes.poke(0xC9, 0x81); nes.poke(0x64, 23); nes.run(3)
    for a, v in r["writes"]: nes.poke(a, v)
    nes.run(3); nes.hold("up"); nes.run(4); nes.hold("up", "b"); nes.run(4); nes.pad = 0; nes.run(12)
    nes.screenshot(os.path.join(OUT, "15_poke_fire.png"), 1)
    print("15_poke: $C9=%02X 忍力 %d（23 から 5 減っていれば火炎の術が出た） $C8=%02X" % (nes.ram[0xC9], nes.ram[0x64], nes.ram[0xC8]))
    sheet_all()


if __name__ == "__main__":
    main()
