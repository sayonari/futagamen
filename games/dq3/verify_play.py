"""実際のプレイ中の RAM を記録して下画面に流し，動きを確かめる（確認用）．
  1) 戦闘：世界地図（.cache/dq3/world.st）を上下に歩いて敵を出し，「たたかう」を続けて倒す（HP は書き込みで保つ）．3 回目だけ「にげる」を選ぶ．
     ・画面が戦闘（ほぼ真っ黒）かどうかと，戦闘判定に使う $32＝$FD が食い違う標本の数を数える
     ・記録を下画面に流し，ずかんの「であった／たおした」が実際の戦闘と合うかを見る
  2) 散歩：アリアハンの西から東へ歩いて町に入る → 足あとが付き，町が「いった ばしょ」になり，中の自動地図に切り替わるか
記録は .cache/dq3/*_script.json，画面は .cache/dq3/shots/ に置く．
使い方: python3 games/dq3/verify_play.py"""
import json, os, pickle, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
import capture_tiles as ct
from shot_script import delta

g = gamelib.game("dq3"); pts = gamelib.points(g); C = g["cache"]
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
nes = Nes(game="dq3")
steps, lab = [], []


def snap():
    ram = nes.ram
    steps.append({"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())}); lab.append(int(ct.black(nes)))


def tick(n=1):
    for _ in range(n):
        nes.poke(0x71C, 20); nes.poke(0x71D, 0); nes.run(6); snap()


def run(name, st, query, taps=()):
    json.dump(st, open(os.path.join(C, name + "_script.json"), "w"), separators=(",", ":"))
    d = delta(st)
    for x in d: x["wait"] = 1                    # 段が多いので，1 段ごとの待ちを短くする（既定の 20 ミリ秒だと撮影の制限時間を超える）
    data = json.dumps(d + [{"tap": t} for t in taps], separators=(",", ":"))
    r = shot.shot("dq3", os.path.join(SH, name + ".png"), query, data)
    print(name, len(st), "段", r)


# 1) 戦闘
nes.load_state(pickle.load(open(os.path.join(C, "world.st"), "rb"))); nes.run(1); snap()
fights = []; mid = None
for i in range(4000):
    if len(fights) >= 4: break
    nes.hold("up" if (i // 3) % 2 == 0 else "down"); tick(3); nes.pad = 0; tick(3)
    if not ct.black(nes): continue
    tick(45); v = steps[-1]["v"]                                   # 敵が出そろうまで待つ
    f = {"groups": [(v["gm%d" % k], v["gc%d" % k]) for k in range(4) if v["gm%d" % k] != 255 and v["gc%d" % k]], "exp0": v["ex0"], "flee": len(fights) == 2}
    if f["flee"]:                                                  # にげる：コマンドの 3 つ目
        for k in ("down", "down", "a"): nes.hold(k); tick(1); nes.pad = 0; tick(3)
    if len(fights) == 1 and mid is None: mid = len(steps)
    for j in range(400):
        nes.hold("a"); tick(1); nes.pad = 0; tick(5)
        if not ct.black(nes): break
    tick(12); v = steps[-1]["v"]; f["gain"] = v["ex0"] - f["exp0"]; fights.append(f)
    print("戦闘", len(fights), f)
L = np.array(lab); F = np.array([s["v"]["bf"] == 0xFD for s in steps]).astype(int)
ed = np.nonzero(np.diff(L) != 0)[0]; mis = np.nonzero(L != F)[0]
far = [int(m) for m in mis if np.abs(ed - m).min() > 15]
print("標本 %d（うち戦闘の画面 %d）．$32=$FD と画面の食い違い %d（切り替わりの前後 1.5 秒より離れたもの %d）" % (len(L), int(L.sum()), len(mis), len(far)))
thin = steps[::3] + steps[-1:]                 # 下画面へは 18 コマおき（0.3 秒おき）に間引いて流す
if mid: run("live_battle_mid", steps[:mid + 60][::3], "tab=0")
run("live_battle_end", thin, "tab=4&sel=0")
run("live_status", thin, "tab=1")
run("live_spells", thin, "tab=3")

# 2) 散歩：アリアハン（172〜173, 217〜218）の北西から歩いて入る
S = ct.ret_state(nes); ct.view(nes, S, 169, 215); steps, lab = [], []; snap()
for tx, ty in ((169, 218), (172, 218)):
    for i in range(12):
        x, y = int(nes.ram[0x2A]), int(nes.ram[0x2B])
        if (x, y) == (tx, ty) or nes.ram[0x9A] != 0: break
        nes.hold("right" if x < tx else "left" if x > tx else "down" if y < ty else "up"); tick(3); nes.pad = 0; tick(4)
        if ct.black(nes) and nes.ram[0x32] == 0xFD:
            for j in range(400):
                nes.hold("a"); tick(1); nes.pad = 0; tick(5)
                if not ct.black(nes): break
w = len(steps); tick(20)
for d in ("right",) * 5 + ("up",) * 3:
    nes.hold(d); tick(3); nes.pad = 0; tick(3)
print("歩いたあと: $9A", int(nes.ram[0x9A]), "マップ", int(nes.ram[0x8B]), "位置", int(nes.ram[0x30]), int(nes.ram[0x31]), "世界", int(nes.ram[0x2A]), int(nes.ram[0x2B]))
run("live_walk_world", steps[:w - 6], "tab=0&zoom=0")
run("live_walk_town", steps, "tab=0")
run("live_walk_town_world", steps, "tab=0", taps=[[300, 205]])
