"""下画面の主な画面を tools/shot.py で撮って .cache/rockman1/shots/ に置く（先に capture.py と tools/build.py rockman1）．
値は，capture.py が作った場面（.cache/rockman1/*.st）の実際の RAM から読む．  python3 games/rockman1/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm1lib import CACHE, ROOT, GID, nes_at, chr_ram, prg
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


def take(name, query, data, fresh=True):
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), query + ("&fresh=1" if fresh else ""), json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def cell(w): return (4 + (w % 4) * 78 + 30, 32 + (w // 4) * 42 + 20)


SCORE = [(0x72 + i, d) for i, d in enumerate([0, 0, 5, 3, 2, 1, 0])]          # 0123500
SOME = [(0x5D, 0x70), (0x6B, 20), (0x6C, 9), (0x6E, 15), (0x6A, 17)] + SCORE   # C・I・F を持っている


def main():
    title = values("sel")
    cut = values("cut")                                   # 武器なしでカットマン面
    mid = values("cut", SOME)
    boss = values("cut_boss", [(0x5D, 0xFE), (0x6C1, 19), (0x6A, 22), (0x70, 12)] + SCORE)
    allw = values("cut", [(0x5D, 0xFE)] + SCORE)
    take("01_title", "tab=0", title)
    take("02_weapon_none", "tab=0", cut)
    take("03_weapon_some", "tab=0", mid)
    take("04_boss", "tab=0", boss)
    take("05_stage", "tab=1", mid)
    take("06_stage_all", "tab=1", allw)
    store = {"rockman1_ds": {"deaths": {"0": 2, "4": 5, "6": 1}, "total": 8, "switches": 37, "best": 482300, "last": 96400,
                             "top": [{"s": 482300, "st": 7}, {"s": 251000, "st": 6}, {"s": 96400, "st": 4}]}}
    take("07_record", "tab=2&store=" + json.dumps(store, separators=(",", ":")), mid, fresh=False)
    take("08_record_fresh", "tab=2", cut)
    take("09_stage_saved", "tab=1&store=" + json.dumps(store, separators=(",", ":")), mid, fresh=False)
    # 残機 0 でやられてゲームオーバー → やり直して得点が 0 に戻る：ミスが1つ増え，それまでの得点が「前回」と「上位」に入る
    last = dict(mid, lives=0); over = dict(mid, lives=255, bank=4); again = dict(title, **{"sc%d" % i: 0 for i in range(7)})
    take("15_record_gameover", "tab=2", [{"v": last}, {"v": last}, {"v": over}, {"v": over}, {"v": again}, {"v": again}])
    # タッチ：持っていない武器（B）／持っている武器（F）／弾が残っているとき
    take("10_tap_notowned", "tab=0", [{"v": mid}, {"tap": list(cell(3))}])
    P = prg(); pal = [P[0x1D485 + 2 * 4], P[0x1D486 + 2 * 4]]
    after = dict(mid, weapon=4, pal1=pal[0], pal2=pal[1])
    take("11_tap_fire", "tab=0", [{"v": mid}, {"tap": list(cell(4))}] + [{"v": after}] * 6)
    busy = dict(mid, shot=0xC0)
    take("12_tap_busy", "tab=0", [{"v": busy}, {"tap": list(cell(4))}, {"v": busy}, {"v": busy}])
    # 書き込みの確認：下画面が出した書き込み（色・合図・武器番号・絵の最初の1枚）を，そのままの順でエミュレータに入れて撃つ．
    # 下画面は転送の口へ書いた中身を読み戻してから合図を書くので，仮の値の側でも「書いたものが読める」ようにしておく
    tile0 = list(P[2 * 0x4000 + 0x1000:2 * 0x4000 + 0x1010])       # F の絵（バンク2 $9000）の1枚目
    want = [0x0E, 0x00] + tile0; buf = [mid["buf%d" % i] for i in range(18)]; seq = [{"v": mid}, {"tap": list(cell(4))}, {"v": after}, {"v": after}]
    for step in range(12):
        todo = [i for i in list(range(2, 18)) + [0, 1] if buf[i] != want[i]][:3]
        for i in todo: buf[i] = want[i]
        seq.append({"v": dict(after, **{"buf%d" % i: buf[i] for i in range(18)})})
    r = take("13_tap_fire_long", "tab=0", seq)
    nes = nes_at("cut"); nes.poke(0x5D, 0x70); nes.run(5)
    for a, v in r["writes"]: nes.poke(a, v); nes.run(1)
    nes.run(3); got = chr_ram(nes, 0xE00, 0xE10)
    for k in range(2): nes.hold("b"); nes.run(3); nes.pad = 0; nes.run(8)
    nes.screenshot(os.path.join(OUT, "14_poke_check.png"), 1)
    q = nes.ram
    print("14_poke_check: $5F=%d 色=%02X %02X  合図まで出た=%s  送った絵（タイル $E0）が ROM の絵と同じ=%s  $60=%02X エネルギー=%d" %
          (q[0x5F], q[0x3E1], q[0x3E2], any(a == 0x5E for a, v in r["writes"]), got == bytes(tile0), q[0x60], q[0x6E]))
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit() and "poke" not in f)
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))


if __name__ == "__main__":
    main()
