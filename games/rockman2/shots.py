"""下画面の主な画面を tools/shot.py で撮って .cache/rockman2/shots/ に置く（先に tools/build.py rockman2）．
値は，capture.py などで作った場面（.cache/rockman2/*.st）の実際の RAM から読む．  python3 games/rockman2/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm2lib import CACHE, ROOT, nes_at
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot
from PIL import Image

G = gamelib.game("rockman2"); PTS = gamelib.points(G); OUT = os.path.join(CACHE, "shots")


def values(state, pokes=(), run=2):
    nes = nes_at(state)
    for a, v in pokes: nes.poke(a, v)
    nes.run(run)
    for a, v in pokes: nes.poke(a, v)
    ram = nes.ram
    return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data):
    r = shot.shot("rockman2", os.path.join(OUT, name + ".png"), query + "&fresh=1", json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def main():
    title = values("sel")
    air = values("air")                                   # 武器なしでエアーマン面
    mid = values("air", [(0x9A, 0x5A), (0x9B, 0x02), (0x9E, 9), (0xA2, 20), (0xA7, 2), (0x6C0, 17)])
    boss = values("air_boss_plain", [(0x9A, 0xFD), (0x9B, 0x05), (0x6C1, 19), (0xA9, 3)])
    allw = values("air", [(0x9A, 0xFF), (0x9B, 0x07), (0xA7, 4)])
    take("01_title", "tab=0", title)
    take("02_weapon_none", "tab=0", air)
    take("03_weapon_some", "tab=0", mid)
    take("04_boss", "tab=0", boss)
    take("05_stage", "tab=1", mid)
    take("06_pass", "tab=2", mid)
    take("07_pass_all", "tab=2", allw)
    # タッチ：持っていない武器／持っている武器（M）／弾が残っているとき
    take("08_tap_notowned", "tab=0", [{"v": air}, {"tap": [120, 50]}])
    take("09_tap_metal", "tab=0", [{"v": mid}, {"tap": [280, 95]}] + [{"v": dict(mid, weapon=7)}] * 6)
    busy = dict(mid, o4=0x81)
    take("10_tap_busy", "tab=0", [{"v": busy}, {"tap": [280, 95]}, {"v": busy}, {"v": busy}])
    # 書き込みの確認：下画面が出した書き込み（色・武器番号・絵の最初の1回分）を，そのままの順でエミュレータに入れて撃つ
    r = take("11_tap_metal_long", "tab=0", [{"v": mid}, {"tap": [280, 95]}] + [{"v": dict(mid, weapon=7)}] * 16)
    nes = nes_at("air"); nes.poke(0x9A, 0x5A); nes.poke(0x9B, 2); nes.run(5)
    for a, v in r["writes"]: nes.poke(a, v); nes.run(1)
    nes.run(3)
    for k in range(2): nes.hold("b"); nes.run(3); nes.pad = 0; nes.run(8)
    nes.screenshot(os.path.join(OUT, "12_poke_check.png"), 1)
    from rm2lib import chr_ram, weapon_set
    prg = gamelib.prg(gamelib.rom_bytes(G)); want = weapon_set(prg, 5, 0x98)
    print("12_poke_check: $A9=%d 色=%02X %02X  送った絵（タイル $9C,$9D）が ROM の絵と同じ=%s  弾の枠=%s" %
          (nes.ram[0xA9], nes.ram[0x368], nes.ram[0x369], chr_ram(nes, 0x9C0, 0x9E0) == want[0xC0:0xE0], [hex(x) for x in nes.ram[0x422:0x425]]))
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit() and "poke" not in f)
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))


if __name__ == "__main__":
    main()
