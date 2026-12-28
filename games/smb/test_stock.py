"""通し試験：実際のゲームの値を下画面のプログラムに流し，しまう→出すが成り立つかを確かめる．
1) スーパーマリオの状態でフラワーを出して取らせる（→ファイアになり，キノコがストックに入るはず）
2) 下画面をタッチ（→書き込み列が出る）
3) その書き込みを実際のゲームに入れる（→キノコが出現するはず）"""
import json, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from nesrun import Nes
from shot import shot

g = gamelib.game("smb"); pts = gamelib.points(g)
nes = Nes(game="smb"); nes.run(60); nes.press("start", 5, 10); nes.run(200)
def vals():
    ram = nes.ram; return gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())
nes.poke(0x756, 1); nes.poke(0x754, 0)                    # スーパーマリオにする
steps = []
# マリオの少し右にフラワーを置く
for a, v in [(0x1B, 0x2E), (0x39, 1), (0x73, 0), (0x8C, 0x50), (0xBB, 1), (0xD4, 0xB0), (0x23, 0x80), (0x49F, 3), (0x3CA, 0), (0x5D, 0), (0xA5, 0), (0x4B, 1), (0x14, 1)]: nes.poke(a, v)
nes.hold("right")
for i in range(30):
    nes.run(6); steps.append({"v": vals()})
nes.pad = 0
for i in range(15):
    nes.run(6); steps.append({"v": vals()})
print("ゲーム側：status =", nes.ram[0x756], "(2 ならファイア)")
steps.append({"tap": [40, 60]})
out = os.path.join(g["cache"], "shots"); os.makedirs(out, exist_ok=True)
r = shot("smb", os.path.join(out, "test_stock.png"), "tab=0", json.dumps(steps))
print("下画面の書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in r["writes"]), r["errors"])
assert r["writes"] and r["writes"][1] == [0x39, 0], "キノコがストックされていない"
for a, v in r["writes"]: nes.poke(a, v)
nes.run(2); ram = nes.ram
print("出現：flag", ram[0x14], "id %02X" % ram[0x1B], "type", ram[0x39], "y", ram[0xD4])
nes.run(90); nes.screenshot(os.path.join(out, "test_stock_game.png"), 1)
print("90 コマ後：flag", nes.ram[0x14], "y", nes.ram[0xD4], "status", nes.ram[0x756])
