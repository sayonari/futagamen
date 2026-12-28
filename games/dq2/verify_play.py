"""実際のプレイ中の RAM を記録して下画面に流し，動きを確かめる（確認用）．
  1) 戦闘：世界地図を歩いて敵に出会い，「たたかう」を続けて倒す → たたかい画面の HP が減り，ずかんの「であった／たおした」が増えるか
  2) 散歩：世界地図を歩いてローレシアの城に入る → 足あとが付き，城の名前が出て，城の全体図に切り替わるか
  3) 呪文：verify_password.py が保存した流れ（.cache/dq2/pw_script.json）→ 自動で「ふっかつ」に切り替わり，同じ文字列が出るか
記録は .cache/dq2/*_script.json，画面は .cache/dq2/shots/ に置く．
使い方: python3 games/dq2/verify_play.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import warp
import gamelib, shot
from nesrun import Nes
from shot_script import delta

g = gamelib.game("dq2"); pts = gamelib.points(g); C = g["cache"]
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
PARTY = [(0x63F, 0x84), (0x651, 0x84)]          # 3 人そろった状態にする（仲間 2 人の「仲間になっている」印を立てる）


def snap(nes):
    ram = nes.ram
    return {"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())}


def run(name, steps, query, taps=()):
    json.dump(steps, open(os.path.join(C, name + "_script.json"), "w"), separators=(",", ":"))
    st = delta(steps)
    for s in st: s["wait"] = 1
    data = json.dumps(st + [{"tap": t} for t in taps] + [{"v": {}, "wait": 60}], separators=(",", ":"))
    r = shot.shot("dq2", os.path.join(SH, name + ".png"), query, data)
    print(name, len(steps), "段", r and r["errors"])


def battle_on(nes): return nes.ram[0x8E] != 0 and nes.ram[0x94] == 4


if __name__ == "__main__":
    nes = Nes(game="dq2"); S = warp.warp_state(nes)
    # 1) 戦闘
    warp.warp(nes, S, 1, 180, 60, 150, pokes=PARTY)
    steps = [snap(nes)]
    for i in range(400):
        nes.hold("left" if (i // 4) % 2 == 0 else "right"); nes.run(16); nes.pad = 0; nes.run(8); steps.append(snap(nes))
        if battle_on(nes): break
    assert battle_on(nes), "敵に出会わなかった"
    log = []; mid = None
    for i in range(1500):
        if i % 30 == 0: nes.hold("a")
        if i % 30 == 4: nes.pad = 0
        nes.run(6); s = snap(nes); steps.append(s); v = s["v"]
        key = (v["bflag"], v["bank"], [v["gid%d" % k] for k in range(4)], [(v["es%d" % k] & 255, v["eh%d" % k]) for k in range(8) if v["es%d" % k] & 255 != 255], v["hp0"], v["exl0"], v["gold"])
        if not log or log[-1] != key: log.append(key)
        if mid is None and any(v["eh%d" % k] == 0 and v["es%d" % k] & 255 != 255 for k in range(8)): mid = len(steps)
        if not battle_on(nes) and i > 40: break
    nes.screenshot(os.path.join(SH, "live_battle_game.png"), 1)
    print("戦闘の経過（目印，バンク，グループの敵，[(番号,HP)…]，主人公HP，経験値，ゴールド）:")
    for k in log[:3] + log[-3:]: print("  ", k)
    for _ in range(6): nes.run(6); steps.append(snap(nes))
    run("live_battle_mid", steps[:mid or len(steps) // 2], "tab=0")
    run("live_battle_end", steps, "tab=5&sel=%d" % log[0][2][[k for k in range(4) if log[0][2][k] and log[0][2][k] < 83][0]])

    # 2) 散歩：城の南から歩いて城へ入る
    warp.warp(nes, S, 1, 215, 64, 150, pokes=PARTY)
    steps = [snap(nes)]
    for tx, ty in [(215, 60), (214, 60), (214, 59)]:
        for _ in range(40):
            x, y = int(nes.ram[0x16]), int(nes.ram[0x17])
            if nes.ram[0x31] != 1 or (x, y) == (tx, ty): break
            nes.hold("right" if x < tx else "left" if x > tx else "down" if y < ty else "up")
            for _ in range(3): nes.run(6); steps.append(snap(nes))
            nes.pad = 0
            for _ in range(2): nes.run(6); steps.append(snap(nes))
            if battle_on(nes):                       # 敵が出たら倒す
                for i in range(900):
                    if i % 30 == 0: nes.hold("a")
                    if i % 30 == 4: nes.pad = 0
                    nes.run(6); steps.append(snap(nes))
                    if not battle_on(nes) and i > 40: break
                nes.pad = 0
    mid = len(steps)
    for _ in range(40): nes.run(6); steps.append(snap(nes))
    print("歩いたあと: マップ", int(nes.ram[0x31]), "位置", int(nes.ram[0x16]), int(nes.ram[0x17]))
    nes.screenshot(os.path.join(SH, "live_walk_game.png"), 1)
    run("live_walk_world", steps[:mid - 8], "tab=0&zoom=0")
    run("live_walk_town", steps, "tab=0&zoom=1")
    run("live_walk_town_world", steps, "tab=0&zoom=1", taps=[[300, 205]])

    # 3) 呪文
    p = os.path.join(C, "pw_script.json")
    if os.path.exists(p):
        d = json.load(open(p)); print("呪文（RAM から読んだもの）:", d["pw"])
        st = delta(d["steps"])
        for s in st: s["wait"] = 1
        r = shot.shot("dq2", os.path.join(SH, "pw_live.png"), "tab=0", json.dumps(st + [{"v": {}, "wait": 60}], separators=(",", ":")))
        print("pw_live", len(st), "段", r and r["errors"])
