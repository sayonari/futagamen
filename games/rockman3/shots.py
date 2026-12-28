"""下画面の主な画面を tools/shot.py で撮って .cache/rockman3/shots/ に置く（先に capture.py と tools/build.py rockman3）．
値は capture.py が作った場面（.cache/rockman3/*.st）の実際の RAM から読む．  python3 games/rockman3/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm3lib import CACHE, GID, ROOT, nes_at
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot
from PIL import Image

G = gamelib.game(GID); PTS = gamelib.points(G); OUT = os.path.join(CACHE, "shots")


def values(state, pokes=(), run=2):
    nes = nes_at(state)
    for a, v in pokes: nes.poke(a, v)
    nes.run(run)
    for a, v in pokes: nes.poke(a, v)
    ram = nes.ram
    return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data):
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), query + "&fresh=1", json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def main():
    title = values("sel")
    start = values("snake")                                # ラッシュコイルだけでスネークマン面
    some = [(0xA3, 0x9C), (0xA5, 0x89), (0xA6, 0x94), (0xA8, 0x9C), (0xAA, 0x80), (0xAC, 0x9C), (0x61, 0x2D), (0xAF, 2), (0xA2, 0x91)]
    mid = values("snake", some)
    boss = values("boss", [(a, 0x9C) for a in range(0xA3, 0xAE)] + [(0x61, 0xDF), (0xB0, 0x93)])
    doc = values("snake", [(a, 0x9C) for a in range(0xA3, 0xAE)] + [(0x61, 0x3B), (0x60, 9), (0xAF, 5)])
    take("01_title", "tab=0", title)
    take("02_weapon_start", "tab=0", start)
    take("03_weapon_some", "tab=0", mid)
    take("04_boss", "tab=0", boss)
    take("05_stage", "tab=1", mid)
    take("06_stage_doc", "tab=1", doc)
    take("07_pass", "tab=2", mid)
    take("08_pass_doc", "tab=2", doc)
    # タッチ：持っていない武器／持っている武器（HA）／弾が残っているとき
    take("09_tap_notowned", "tab=0", [{"v": start}, {"tap": [120, 50]}])
    r = take("10_tap_hard", "tab=0", [{"v": mid}, {"tap": [280, 50]}] + [{"v": dict(mid, weapon=3)}] * 3)
    busy = dict(mid, o2=0x80)
    take("11_tap_busy", "tab=0", [{"v": busy}, {"tap": [280, 50]}, {"v": busy}, {"v": busy}])
    # 書き込みの確認：下画面が出した書き込みを，そのままの順でエミュレータに入れて撃つ
    nes = nes_at("snake")
    for a, v in some: nes.poke(a, v)
    nes.run(5)
    for a, v in r["writes"]: nes.poke(a, v); nes.run(1)
    nes.run(3)
    nes.hold("b"); nes.run(3); nes.pad = 0; nes.run(8)
    nes.screenshot(os.path.join(OUT, "12_poke_check.png"), 1)
    print("12_poke_check: 武器番号=%d 色=%02X %02X バンク=%02X 弾の枠=%s HA のエネルギー %d→%d" %
          (nes.ram[0xA0], nes.ram[0x612], nes.ram[0x613], nes.ram[0xEB], [hex(x) for x in nes.ram[0x301:0x304]], 0x89 & 0x1F, nes.ram[0xA5] & 0x1F))
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))


if __name__ == "__main__":
    main()
