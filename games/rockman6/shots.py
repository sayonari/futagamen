"""下画面の主な画面を tools/shot.py で撮って .cache/rockman6/shots/ に置く（先に capture.py と tools/build.py rockman6）．
値は capture.py が作った場面（.cache/rockman6/*.st）の実際の RAM から読む．  python3 games/rockman6/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm6lib import CACHE, GID, ROOT, nes_at, settle, chr_ram
import tables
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


def cell(k): return (int(4 + (k % 5) * 62.5) + 30, 32 + (k // 5) * 42 + 20)


def main():
    prg = gamelib.prg(gamelib.rom_bytes(G))
    title = values("sel")
    start = values("bliz")                                 # 何も持たずにブリザードマン面
    some = [(0x689, 0x1B), (0x68A, 0x09), (0x68C, 0x14), (0x68D, 0x1B), (0x68F, 0x00), (0x692, 0x06), (0x693, 0x03), (0x694, 0x01), (0x695, 0x01), (0x696, 1), (0x6A1, 2), (0x3E5, 0x11)]
    mid = values("bliz", some)
    allw = [(a, 0x1B) for a in range(0x689, 0x692)] + [(0x694, 0x07), (0x695, 0x07), (0x692, 0x06), (0x693, 0x07)]
    boss = values("boss", [(a, 0x1B) for a in range(0x689, 0x692)] + [(0x693, 0x03), (0x694, 0x01), (0x3ED, 0x13)])
    full = values("bliz", allw + [(0x696, 1)])
    charge = dict(start, charge=0x40)
    take("01_title", "tab=0", title)
    take("02_weapon_start", "tab=0", charge)
    take("03_weapon_some", "tab=0", mid)
    take("04_boss", "tab=0", boss)
    take("05_stage", "tab=1", mid)
    take("06_pass", "tab=2", mid)
    take("07_pass_all", "tab=2", full)
    # タッチ：持っていない武器／持っている武器（FB）／弾が残っているとき／合体（JET）
    take("08_tap_notowned", "tab=0", [{"v": start}, {"tap": list(cell(3))}])
    r = take("09_tap_flame", "tab=0", [{"v": mid}, {"v": mid}, {"v": mid}, {"tap": list(cell(4))}] + [{"v": dict(mid, weapon=4)}] * 4)
    busy = dict(mid, o3=9)
    take("10_tap_busy", "tab=0", [{"v": busy}, {"tap": list(cell(4))}, {"v": busy}, {"v": busy}])
    rj = take("11_tap_jet", "tab=0", [{"v": mid}, {"v": mid}, {"v": mid}, {"tap": list(cell(10))}] + [{"v": dict(mid, form=1)}] * 4)
    # 書き込みの確認：下画面が出した書き込み（色・カーソル・武器番号・絵の組の番号）を，そのままの順でエミュレータに入れて撃つ
    for name, rr, k in (("12_poke_check_fb", r, 4), ("13_poke_check_jet", rj, 10)):
        nes = nes_at("bliz")
        for a, v in some: nes.poke(a, v)
        nes.run(5)
        for a, v in rr["writes"]: nes.poke(a, v); nes.run(1)
        nes.run(3); settle(nes); nes.run(20)
        ok = chr_ram(nes, 0x1000, 0x1800) == tables.expect_chr(prg, k)
        nes.hold("b"); nes.run(3); nes.pad = 0; nes.run(8)
        nes.screenshot(os.path.join(OUT, name + ".png"), 1)
        print("%s: 武器番号=%d 合体=%d 色=%02X %02X カーソル=%s 弾の枠=%s 絵が ROM の表と同じ=%s FB のエネルギー %d→%d" %
              (name, nes.ram[0x699], nes.ram[0x9B], nes.ram[0x372], nes.ram[0x373], bytes(nes.ram[0x6A2:0x6A5]).hex(), bytes(nes.ram[0x3A1:0x3A8]).hex(), ok, 0x14, nes.ram[0x68C]))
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
