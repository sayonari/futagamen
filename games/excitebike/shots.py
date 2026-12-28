"""下画面の主な画面を，実際に走らせた RAM の値で撮って .cache/excitebike/shots/ に置く（先に tools/build.py excitebike）．
エミュレータを 6 コマずつ進めながら値を読み，その列を下画面へ順に流す（実機と同じく 0.1 秒おきに値が届く想定）．
  python3 games/excitebike/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, capture_tracks as ct
import gamelib, shot
from PIL import Image

G = gamelib.game("excitebike"); PTS = gamelib.points(G); OUT = os.path.join(gl.CACHE, "shots")


def vals(n):
    ram = n.ram
    return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def drive(g, mode, track, frames, btn="a", every=6):
    """レースを始めて frames コマ走り，6 コマおきの値の列を返す"""
    ct.start(g, mode, track); n = g.n; steps = []
    for f in range(frames):
        n.hold(btn); n.run(1)
        if f % every == 0: steps.append({"v": vals(n), "wait": 1})      # shot.py は 7 秒ほどで撮るので，待ちを短くして全部流れるようにする
    n.pad = 0
    return steps


def take(name, query, data):
    r = shot.shot("excitebike", os.path.join(OUT, name + ".png"), query, json.dumps(data))
    print(name, (r or {}).get("errors") or "ok")


if __name__ == "__main__":
    g = gl.G()
    g.load("title") if g.has("title") else None
    title = vals(g.n)
    take("01_title", "tab=0", title)
    s = drive(g, 0, 0, 1500); g.n.screenshot(os.path.join(OUT, "02_game.png"), 1)
    take("02_meter_run", "tab=0", s); take("03_map_run", "tab=1", s)
    s = drive(g, 0, 0, 470, "b"); take("04_meter_hot", "tab=0", s)
    s = drive(g, 0, 0, 560, "b"); take("05_meter_overheat", "tab=0", s)
    s = drive(g, 1, 3, 5200); g.n.screenshot(os.path.join(OUT, "06_game.png"), 1)
    take("06_meter_b4", "tab=0", s); take("07_map_b4", "tab=1", s)
    s = drive(g, 0, 1, 5600); take("08_finish", "tab=0", s); take("09_record", "tab=2", s); take("10_map_done", "tab=1", s)
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sheet = Image.new("RGB", (4 * 324, ((len(ims) + 3) // 4) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 324 + 2, (i // 4) * 244 + 2))
    sheet.save(os.path.join(OUT, "_all.png"))
