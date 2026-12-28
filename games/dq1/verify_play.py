"""実際のプレイ中の RAM を記録して下画面に流し，動きを確かめる（確認用）．
  1) 戦闘：.cache/dq1/battle.st（スライムベスと戦闘中）から「たたかう」を続けて倒す → ずかんの「であった／たおした」が 1 ずつ増えるか
  2) 散歩：世界地図を歩いてラダトームの町に入る → 足あとが付き，町の名前が出て，町の全体図に切り替わるか
記録は .cache/dq1/*_script.json，画面は .cache/dq1/shots/ に置く．
使い方: python3 games/dq1/verify_play.py"""
import json, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
import capture_tiles as ct
from shot_script import delta

g = gamelib.game("dq1"); pts = gamelib.points(g); C = g["cache"]
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)


def snap(nes):
    ram = nes.ram
    return {"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())}


def run(name, steps, query, taps=()):
    json.dump(steps, open(os.path.join(C, name + "_script.json"), "w"), separators=(",", ":"))
    data = json.dumps(delta(steps) + [{"tap": t} for t in taps], separators=(",", ":"))
    r = shot.shot("dq1", os.path.join(SH, name + ".png"), query, data)
    print(name, len(steps), "段", r)


nes = Nes(game="dq1")
# 1) 戦闘
nes.load_state(pickle.load(open(os.path.join(C, "battle.st"), "rb"))); nes.run(1)
steps = [snap(nes)]; log = []
for i in range(900):
    if i % 30 == 0: nes.hold("a")
    if i % 30 == 4: nes.pad = 0
    nes.poke(0xC5, 15); nes.run(6); s = snap(nes); steps.append(s)
    v = s["v"]; key = (v["bwin"] != 255, v["foe"], v["foe_hp"], v["exp"], v["gold"])
    if not log or log[-1] != key: log.append(key)
    if v["bwin"] == 255 and i > 20: break
print("戦闘の経過（敵の窓あり, 敵番号, 敵HP, 経験値, ゴールド）:", log)
for _ in range(5): nes.run(6); steps.append(snap(nes))
run("live_battle_mid", steps[:40], "tab=0")
run("live_battle_end", steps, "tab=4&sel=1")

# 2) 散歩：城の右隣から町の左隣へ歩き，町へ入る
S = ct.warp_state(nes); nes.load_state(S); nes.run(150)
steps = [snap(nes)]
def walk_to(tx, ty):
    for _ in range(80):
        x, y, m = int(nes.ram[0x3A]), int(nes.ram[0x3B]), int(nes.ram[0x45])
        if (x, y) == (tx, ty) or m != 1: break
        d = "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"
        nes.hold(d)
        for _ in range(3): nes.run(5); steps.append(snap(nes))
        nes.pad = 0
        for _ in range(5): nes.run(6); steps.append(snap(nes))
        if nes.ram[0x60A] != 0xFF:        # 敵が出たら逃げずに倒す（HP を保ちながら）
            for i in range(600):
                if i % 30 == 0: nes.hold("a")
                if i % 30 == 4: nes.pad = 0
                nes.poke(0xC5, 15); nes.run(6); steps.append(snap(nes))
                if nes.ram[0x60A] == 0xFF and i > 20: break
            nes.pad = 0
for p in [(44, 43), (44, 41), (48, 41)]: walk_to(*p)
mid = len(steps)
for _ in range(30): nes.run(6); steps.append(snap(nes))
print("歩いたあと: マップ", int(nes.ram[0x45]), "位置", int(nes.ram[0x3A]), int(nes.ram[0x3B]))
run("live_walk_world", steps[:mid - 12], "tab=0&zoom=0")
run("live_walk_town", steps, "tab=0&zoom=1")
run("live_walk_town_world", steps, "tab=0&zoom=1", taps=[[300, 205]])
