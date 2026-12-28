"""下画面の主な画面を tools/shot.py で撮って .cache/rockman4/shots/ に置く（先に capture.py と tools/build.py rockman4）．
値は capture.py が作った場面（.cache/rockman4/*.st）の実際の RAM から読む．  python3 games/rockman4/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm4lib import CACHE, GID, ROOT, nes_at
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
    start = values("toad")                                 # ラッシュコイルだけでトードマン面
    some = [(0xB3, 0x9C), (0xB4, 0x89), (0xB5, 0x9C), (0xB9, 0x94), (0xBA, 0x9C), (0xBD, 0x80), (0xA9, 0x26), (0xA2, 2), (0xB0, 0x91)]
    mid = values("toad", some)
    allw = [(a, 0x9C) for a in range(0xB1, 0xBE)]
    boss = values("boss", allw + [(0xA9, 0xFD), (0xBF, 0x13)])
    full = values("toad", allw + [(0xA9, 0xFF)])
    charge = dict(start, charge=0x40)
    take("01_title", "tab=0", title)
    take("02_weapon_start", "tab=0", charge)
    take("03_weapon_some", "tab=0", mid)
    take("04_boss", "tab=0", boss)
    take("05_stage", "tab=1", mid)
    take("06_pass", "tab=2", mid)
    take("07_pass_all", "tab=2", full)
    # タッチ：持っていない武器／持っている武器（DR）／弾が残っているとき
    take("08_tap_notowned", "tab=0", [{"v": start}, {"tap": [100, 50]}])
    r = take("09_tap_drill", "tab=0", [{"v": mid}, {"tap": [220, 50]}] + [{"v": dict(mid, weapon=9)}] * 16)
    busy = dict(mid, o1=2)
    take("10_tap_busy", "tab=0", [{"v": busy}, {"tap": [220, 50]}, {"v": busy}, {"v": busy}])
    # 書き込みの確認：下画面が出した書き込み（色・カーソル・武器番号）を，そのままの順でエミュレータに入れて撃つ
    nes = nes_at("toad")
    for a, v in some: nes.poke(a, v)
    nes.run(5)
    for a, v in r["writes"]:
        if a < 0x780: nes.poke(a, v); nes.run(1)
    nes.run(3)
    nes.hold("b"); nes.run(3); nes.pad = 0; nes.run(8)
    nes.screenshot(os.path.join(OUT, "12_poke_check.png"), 1)
    print("12_poke_check: 武器番号=%d 色=%02X %02X カーソル=%02X ゲージ=%02X 弾の枠=%s DR のエネルギー %d→%d" %
          (nes.ram[0xA0], nes.ram[0x612], nes.ram[0x613], nes.ram[0x138], nes.ram[0x131], [hex(x) for x in nes.ram[0x301:0x305]], 0x94 & 0x1F, nes.ram[0xB9] & 0x1F))
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))
    big = Image.new("RGB", (2 * 644, 2 * 484), (60, 60, 60))
    for i, n in enumerate(["03_weapon_some", "04_boss", "05_stage", "06_pass"]):
        big.paste(Image.open(os.path.join(OUT, n + ".png")).convert("RGB").resize((640, 480), Image.NEAREST), ((i % 2) * 644 + 2, (i // 2) * 484 + 2))
    big.save(os.path.join(OUT, "_big.png"))


if __name__ == "__main__":
    main()
