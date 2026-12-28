"""確認用：主な画面をまとめて撮る → .cache/mother/shots/sheet1.png（実プレイの RAM と，電池側を書き換えて作った仮の状態）．
  python3 games/mother/shots.py"""
import json, os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
import warp
from PIL import Image
C = ".cache/mother"; S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
g = gamelib.game("mother"); pts = gamelib.points(g); nes = Nes(game="mother")
def load(n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
def vals(pokes=()):
    for a, v in pokes: nes.poke(a, v)
    r = nes.ram; return gamelib.decode(pts, lambda a, s: r[a:a + s].tobytes())
os.system("python3 tools/build.py mother > /dev/null")
out = []
def take(name, q, steps, store=None):
    if store is not None: q += "&store=" + __import__("urllib.parse").parse.quote(json.dumps({"mother_ds": store}))
    p = os.path.join(S, name + ".png"); r = shot.shot("mother", p, q, json.dumps(steps, separators=(",", ":"))); out.append(p)
    if r and r["errors"]: print(name, r["errors"])

# 1) 実プレイ：町（マザーズデイ）の地図 4 段階
load("ow1"); v_town = vals()
for z in range(4): take("map%d" % z, "tab=0&zoom=%d" % z, [{"v": v_town}])
# 2) 実プレイ：家の中（2 階の廊下）．外にいた記録つき
load("g3"); v_home = vals()
take("map_home", "tab=0&zoom=1", [{"v": v_town}, {"v": v_home}])
take("map_home_wide", "tab=0&zoom=3", [{"v": v_town}, {"v": v_home}])
# 3) 実プレイ：つよさ画面を開いたあと（g10）
load("g10"); v_state = vals()
take("party_real", "tab=1", [{"v": v_state}])
# 4) 電池側を書き換えて作った状態：持ち物・PSI・メロディーあり
load("g3")
for i, v in enumerate([1, 2, 71, 60, 65, 10, 85, 113]): warp.poke_sram(nes, 0x7460 + i, v)
for i, v in enumerate([16, 45, 48, 51]): warp.poke_sram(nes, 0x7468 + i, v)
for i, v in enumerate([0x60, 0xF8, 0xFF, 0xFF, 0xFE, 0xFF, 0xFE, 0]): warp.poke_sram(nes, 0x7470 + i, v)
warp.poke_sram(nes, 0x761E, 0x25)
nes.press("b", 10, 90); nes.screenshot(os.path.join(S, "game_state_rich.png"), 1); v_rich = vals()
for s in range(3): take("party_rich%d" % s, "tab=1&sub=%d" % s, [{"v": v_rich}])
take("melody", "tab=4", [{"v": v_rich}])
take("melody_none", "tab=4", [{"v": v_town}])
take("party_none", "tab=1", [{"v": v_town}])
# 5) 実プレイ：戦闘（ランプ）．始まり → 途中 → 勝ったあと
load("g8"); steps = [{"v": v_state}]
for i in range(40):
    nes.run(12)
    if i % 6 == 5: nes.press("a", 8, 2)
    steps.append({"v": vals()})
    if i == 10: take("battle_real", "tab=0", list(steps))
nes.screenshot(os.path.join(S, "game_battle.png"), 1)
take("battle_late", "tab=0", list(steps))
for i in range(90):
    nes.run(15)
    if i % 4 == 3: nes.press("a", 8, 2)
    if i == 70: nes.press("b", 8, 30)
    steps.append({"v": vals()})
take("after_battle_zukan", "tab=3", list(steps))
take("after_battle_party", "tab=1", list(steps))
# 6) 仮の値：3 人と敵 3 体の戦闘
load("g8"); nes.run(30)
pk = []
def put(base, d): pk.extend((base + i, x) for i, x in enumerate(d))
put(0x620, [0xFF, 0x10, 0, 22, 0, 30, 0]); pk += [(0x638, 0x80), (0x639, 0x74)]
put(0x640, [0xFF, 0x80, 0, 0, 0, 0, 0]); pk += [(0x658, 0xC0), (0x659, 0x74)]
put(0x6A0, [0xA2, 0, 0, 40, 0]); pk += [(0x6B8, 0x40), (0x6B9, 0x83)]
put(0x6C0, [0, 0x80, 0, 0, 0]); pk += [(0x6D8, 0x80), (0x6D9, 0x85)]
take("battle_mock3", "tab=0", [{"v": v_rich}, {"v": vals(pk)}])
# 7) ばしょ・ずかん（保存データを差し替え）
st = {"v": 1, "seen": "", "places": {"0": 1, "1": 1, "3": 1, "4": 1, "12": 1}, "chars": {}, "mel": None, "melT": 0,
      "zukan": {str(i): [i % 5 + 1, i % 3] for i in (1, 4, 20, 30, 34, 42, 43, 44, 47, 50, 55, 60, 63, 64, 66, 70)}, "last": None, "out": None}
take("places", "tab=2", [{"v": v_town}], st)
take("zukan", "tab=3", [{"v": v_town}], st)
take("zukan2", "tab=3&page=1", [{"v": v_town}], st)

ims = [Image.open(p).resize((480, 360)) for p in out]; cols = 4; rows = (len(ims) + cols - 1) // cols
sh = Image.new("RGB", (cols * 480, rows * 360))
for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 480, (i // cols) * 360))
sh.save(os.path.join(S, "sheet1.png")); print(len(out), "枚", [os.path.basename(p) for p in out])
