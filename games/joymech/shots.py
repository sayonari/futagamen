"""下画面の主な画面を，実際に対戦させた RAM の値で撮って .cache/joymech/shots/ に置く（先に tools/build.py joymech）．
エミュレータを 6 コマずつ進めながら値を読み，その列を下画面へ順に流す．  python3 games/joymech/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jl
import gamelib, shot
from PIL import Image

G = gamelib.game("joymech"); PTS = gamelib.points(G); OUT = os.path.join(jl.CACHE, "shots")


def vals(n):
    ram = n.ram
    return {"v": gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes()), "wait": 1}


def fight(n, frames, steps, cheat=None, mash=True):
    """対戦を frames コマ進める．cheat="win" は相手の，"lose" は自分の体力を書き換えて決着させる"""
    for i in range(frames):
        r = n.ram
        if r[0xCF] == 3 and r[0xD4] == 12 and r[0x7B] == 0xB3 and i > 150:
            if cheat == "win" and r[0x629] > 1: n.poke(0x629, 1); n.poke(0x640, 0)
            if cheat == "lose" and r[0x529] > 1: n.poke(0x529, 1); n.poke(0x540, 0)
        if mash: n.hold(*(("right", "a") if i % 12 < 4 else ("right",) if i % 12 < 8 else ("b",)))
        n.run(1)
        if i % 6 == 0: steps.append(vals(n))
    n.pad = 0


def take(name, query, data):
    r = shot.shot("joymech", os.path.join(OUT, name + ".png"), query, json.dumps(data))
    print(name, (r or {}).get("errors") or "ok", "書き込み", (r or {}).get("writes"))


if __name__ == "__main__":
    jl.ensure("qsel")
    n = jl.load("qsel"); title = [vals(n)]
    take("01_select", "tab=0", title)
    # クエスト：ホノオと対戦
    s = [vals(n)]
    for b, f, a in (("a", 6, 122), ("a", 6, 122), ("a", 6, 122)): jl.step(n, b, f, a); s.append(vals(n))
    fight(n, 1300, s); n.screenshot(os.path.join(OUT, "02_game.png"), 1)
    take("02_fight", "tab=0", s)
    take("03_fight_foe", "tab=0", s + [{"tap": [160, 150]}])
    fight(n, 2500, s, "win")
    take("04_win", "tab=0", s); take("05_stage", "tab=1", s); take("06_record", "tab=2", s); take("07_robots", "tab=3", s)
    take("08_robot_detail", "tab=3", s + [{"tap": [40, 30]}])
    # 続けて負ける場面
    for k in range(12):
        jl.step(n, "a", 6, 150); s.append(vals(n))
        if n.ram[0xCF] == 3 and n.ram[0x7B] == 0xB3 and n.ram[0x529] > 0: break
    fight(n, 2600, s, "lose", mash=False); n.screenshot(os.path.join(OUT, "09_game.png"), 1)
    take("09_lose", "tab=0", s); take("10_record2", "tab=2", s); take("11_stage2", "tab=1", s)
    # 保存データを差し替えて，進んだ状態の画面を確かめる
    store = {"joymech_ds": {"rec": {"スカポン": {"w": 12, "l": 3}, "ホノオ": {"w": 2, "l": 1}}, "foe": {"ダチョーン": {"w": 1, "l": 4}, "タイガー": {"w": 3, "l": 0}},
                            "quest": {"0": ["ホノオ", "タイガー", "ネオ", "センジュ", "サスケ", "アイ", "ジャイアント", "ダチョーン"], "1": ["ザコ", "ジオ"]},
                            "got": {"ザコ": 1, "ジオ": 1, "ダチョーン": 1}, "q": {"stage": 1, "mask": 0xA0, "beat": 2}, "maxHit": 31}}
    q = "store=" + json.dumps(store, ensure_ascii=False)
    import urllib.parse
    take("12_stage_later", "tab=1&store=" + urllib.parse.quote(json.dumps(store, ensure_ascii=False)), [dict(title[0], v=dict(title[0]["v"], mode=1))])
    take("13_robots_later", "tab=3&store=" + urllib.parse.quote(json.dumps(store, ensure_ascii=False)), title)
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))
