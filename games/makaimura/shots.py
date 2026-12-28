"""下画面の主な画面を tools/shot.py で撮って .cache/makaimura/shots/ に置く（先に capture_items.py と tools/build.py makaimura）．
値は実際のゲームの RAM から読む．書き込みの確認（下画面が出した書き込みをそのままエミュレータへ入れて投げる）も行う．
  python3 games/makaimura/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ml import *
import gamelib, shot

G = gamelib.game(GID); PTS = gamelib.points(G); OUT = os.path.join(C, "shots")


def vals(nes):
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def take(name, query, data, store=None):
    q = query + ("&store=" + json.dumps({"makaimura_ds": store}) if store else "")
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), q, json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def warp(nes, st, area):
    """再開エリア（$AC）を書き換え，時間切れで1回やられて，そのエリアから再開する"""
    nes.load_state(st); nes.poke(0xAC, area); nes.poke(0x719, 9); nes.poke(0x6F6, 0); nes.poke(0x6FA, 0); nes.poke(0x6FC, 1)
    for i in range(1500):
        nes.run(1); r = nes.ram
        if i > 200 and r[0xCD] == 3 and r[0x53A] and r[0xC2] == area: break
    nes.run(60)


def main():
    nes = nes_at("t1"); st = nes.save_state()
    nes.load_state(st); nes.run(2); play = vals(nes)
    title = dict(play, mode=2, weapon=0)
    # 右へ歩いてゾンビに当たる（鎧が脱げる）までを順に流す
    walk = []; nes.hold("right")
    for i in range(20): nes.run(6); walk.append({"v": vals(nes)})
    nes.pad = 0; naked = vals(nes)
    FRESH = {"deaths": [0] * 7, "seen": {}, "spots": {}, "swaps": 0, "reached": 0, "back": 0}
    take("01_title", "tab=0", title, FRESH)
    take("02_weapon", "tab=0", play, FRESH)
    take("03_naked", "tab=0", [{"v": play}] + walk, FRESH)
    warp(nes, st, 12); s6 = vals(nes)
    take("04_cross_warning", "tab=0", s6, FRESH)
    take("05_cross_ok", "tab=0", dict(s6, weapon=0x4F), FRESH)
    # 地図：ステージ3 の後半から歩いた記録つき（保存データを仮に入れる）
    warp(nes, st, 8); s3 = vals(nes)
    store = {"deaths": [3, 1, 4, 0, 0, 0, 0], "seen": {"s2": {"0,3": 1, "1,3": 1, "2,3": 1, "3,3": 1, "4,3": 1, "4,2": 1, "4,1": 1, "5,1": 1}}, "spots": {"s2": [[700, 950], [1100, 420]]},
             "swaps": 5, "reached": 2, "back": 0}
    take("06_map", "tab=1", s3, store)
    take("07_map_empty", "tab=1", title, FRESH)
    take("08_record", "tab=2", s3, store)
    # タッチ：たいまつ（3番目）へ持ち替え → 書き込みをそのままエミュレータへ
    for i, name in ((1, "dagger"), (2, "torch"), (3, "axe"), (4, "cross")):
        r = take("09_tap_" + name, "tab=0", [{"v": play}, {"tap": [2 + i * 63 + 30, 50]}, {"v": play}], FRESH)
        nes.load_state(st); nes.run(2)
        for a, v in r["writes"]: nes.poke(a, v); nes.run(1)
        nes.press("b", 3, 10); nes.press("b", 3, 12)
        nes.screenshot(os.path.join(OUT, "10_poke_%s.png" % name), 1)
        print("   → $53A=%02X $C5=%02X $553=%02X 弾の種類 $642=%02X" % (nes.ram[0x53A], nes.ram[0xC5], nes.ram[0x553], nes.ram[0x642]))
    take("11_tap_title", "tab=0", [{"v": title}, {"tap": [100, 50]}], FRESH)
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit() and "poke" not in f)
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sh = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sh.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sh.save(os.path.join(OUT, "_all.png"))
    ims = [Image.open(os.path.join(OUT, "10_poke_%s.png" % n)) for n in ("dagger", "torch", "axe", "cross")]
    sh = Image.new("RGB", (4 * 256, 240))
    for i, im in enumerate(ims): sh.paste(im, (i * 256, 0))
    sh.save(os.path.join(OUT, "_poke.png"))


if __name__ == "__main__":
    main()
