"""実際のプレイ中の RAM を記録して下画面に流し，動きを確かめる（確認用）．
電源投入から：王の間 → バトランドの町を歩いて外へ → 世界地図を夜になるまで往復（敵が出たら「こうげき」で倒す）．
あわせて，毎コマの位置から数えた歩数・世界地図／町の中の判定（画面の明るさではなく位置の規則）・
夜になった時点の時刻（$62ED．SRAM 側）を表示し，下画面の表示と見比べられるようにする．
記録は .cache/dq4/*_script.json，画面は .cache/dq4/shots/ に置く．
使い方: python3 games/dq4/verify_play.py"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
import capture_world as cw
from shot_script import delta

g = gamelib.game("dq4"); pts = gamelib.points(g); C = g["cache"]
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
nes = Nes(game="dq4"); steps = []; true = {"w": 0, "s": 0}; prev = [None]


def tick(n=1, every=6):
    """n コマ進める．毎コマの位置から本当の歩数を数え，6 コマごと（戦闘中は 30 コマごと）に下画面へ送る値を記録する"""
    for _ in range(n):
        nes.run(1); r = nes.ram
        hx, hy = (int(r[0xEC]) + 8) & 255, (int(r[0xED]) + 7) & 255
        w = (hx, hy) == (r[0x42], r[0x43]); s = (hx, hy) == (r[0x44], r[0x45])
        if w != s:
            cur = ("w", int(r[0x42]), int(r[0x43])) if w else ("s%d_%d" % (r[0x63], r[0x64]), int(r[0x44]), int(r[0x45]))
            p = prev[0]
            if p and p[0] == cur[0] and abs(p[1] - cur[1]) + abs(p[2] - cur[2]) == 1: true["w" if w else "s"] += 1
            prev[0] = cur
        if nes.frames % every == 0:
            steps.append({"v": gamelib.decode(pts, lambda a, n: r[a:a + n].tobytes())})


def run(name, upto, query, taps=()):
    seq = [dict(d, wait=1) for d in delta(steps[:upto])] + [{"wait": 300}] + [{"tap": t} for t in taps]       # 1 段 1 ミリ秒で流す
    data = json.dumps(seq, separators=(",", ":"))
    r = shot.shot("dq4", os.path.join(SH, name + ".png"), query, data)
    print(name, upto, "段", len(data), "文字", r)


def heal():
    """確認を最後まで続けるため，ライアンの HP を SRAM 側（$60B6）で 27 に戻す（確認用の操作．下画面の機能ではない）"""
    import ctypes
    ctypes.cast(nes.lib.retro_get_memory_data(0), ctypes.POINTER(ctypes.c_uint8))[0xB6] = 27


def black(): return (nes.frame.sum(-1) == 0).mean()


cw.to_town(nes)                      # ここまでは記録しない（王の間 → 町の通り）
tick(30)
def walk(d, n=1):
    for _ in range(n): nes.hold(d); tick(16); nes.pad = 0; tick(4)
def goto(path):
    for tx, ty in path:
        for _ in range(60):
            x, y = cw.pos(nes)
            if (x, y) == (tx, ty): break
            walk("right" if x < tx else "left" if x > tx else "down" if y < ty else "up")
goto([(14, 29), (14, 40)])
m_town = len(steps); t_town = dict(true)
nes.hold("down"); tick(21); nes.pad = 0; tick(200)
assert (nes.ram[0x42], nes.ram[0x43]) == (164, 46), "世界地図に出ていない"
m_out = len(steps)
night = None; battles = 0
walk("down", 3)                      # 城のマスから離れる（踏むと町に入ってしまう）
for i in range(400):
    walk(["left", "right"][i % 2]); tick(2)
    if black() > 0.7:
        tick(100, 30)
        if black() > 0.7:
            battles += 1
            for k in range(60):
                heal(); nes.hold("a"); tick(5, 30); nes.pad = 0; tick(55, 30)
                if black() < 0.4: break
            nes.hold("b"); tick(5, 30); nes.pad = 0; tick(30, 30)
    pal = nes.ram[0x600:0x603].tobytes()
    if pal == bytes([0x0C, 0x1C, 0x0C]) and night is None:
        night = len(steps) + 6; print("夜のパレットになった：時刻 $62ED =", int(nes.sram[0x2ED]), " 世界地図の歩数", true["w"])
        nes.screenshot(os.path.join(SH, "live_night_game.png"), 1)
        tick(60); break
print("町を出るまでの本当の歩数（町の中）", t_town["s"], " 全体：世界地図", true["w"], " 町の中", true["s"], " 戦闘", battles, "回")
json.dump(steps, open(os.path.join(C, "play_script.json"), "w"), separators=(",", ":"))
run("live_town", m_town, "tab=0")
run("live_world", m_out + 60, "tab=0&zoom=0")
run("live_night", len(steps), "tab=0&zoom=1")
run("live_record", len(steps), "tab=1")
run("live_pin", len(steps), "tab=2", taps=[[70, 190], [160, 229]])
