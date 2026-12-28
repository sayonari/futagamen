"""主な画面を .cache/doraemon/shots/ に撮る＋下画面が出した書き込みをそのままゲームに入れて確かめる．python3 games/doraemon/shots.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dl import *
B = BUTTONS
game = []


def apply(nes, r, n=60, fire=None):
    for a, v in r.get("writes", []): nes.poke(a, v)
    for i in range(n):
        nes.pad = (1 << B[fire]) if fire and i % 6 < 3 else 0; nes.run(1)
    nes.pad = 0; game.append(nes.frame.copy())


take("00_title", "tab=0", vals(nes_at("title")))
# 開拓編：はじめ（武器なし）
nes = nes_at("play0"); v0 = vals(nes); take("01_w1_start", "tab=0", v0)
# 開拓編：強力うちわまで持っている → ショックガンをタッチ → 書き込みをゲームへ
v3 = vals(nes, [(0x7B, 3), (0x84, 2), (0x37, 1)]); own = {"w1own": 3}
take("02_w1_uchiwa", "tab=0", [{"v": v0}, {"v": vals(nes, [(0x7B, 1)])}, {"v": vals(nes, [(0x7B, 2)])}, {"v": v3}])
r = take("03_w1_tap_shock", "tab=0", [{"v": v0}, {"v": v3}, {"tap": [50, 90]}])
apply(nes, r, 30, "b"); print("  → ゲームの $7B =", nes.ram[0x7B], "弾の種類", [int(x) for x in nes.ram[0x41E:0x422]])
# 下げている間に武器を拾った（1→2）ときは，本当の段階へ上げ直す
r = take("04_w1_pickup_fix", "tab=0", [{"v": v0}, {"v": vals(nes, [(0x7B, 2)])}, {"tap": [50, 90]}, {"v": vals(nes, [(0x7B, 1)])}, {"v": vals(nes, [(0x7B, 1)])}, {"v": vals(nes, [(0x7B, 2)])}])
# まだ持っていない武器はタッチしても書かない
take("05_w1_refuse", "tab=0", [{"v": v0}, {"v": vals(nes, [(0x7B, 1)])}, {"tap": [260, 90]}])
# 開拓編：マイク
nes = nes_at("play0"); r = take("06_w1_mic", "tab=0", [{"v": vals(nes)}, {"tap": [260, 190]}]); apply(nes, r, 30); print("  → $24 =", nes.ram[0x24])
# 魔境編
nes = nes_at("w2_3000"); w2 = vals(nes); take("07_w2", "tab=0", w2)
full = vals(nes, [(0x7C, 3), (0x7D, 3), (0x7E, 3), (0x80, 3)]); game.append(nes.frame.copy())
take("08_w2_full", "tab=0", [{"v": w2}, {"v": full}])
r = take("09_w2_tap_shock", "tab=0", [{"v": full}, {"tap": [80, 90]}]); apply(nes, r, 40, "a"); print("  → $7E =", nes.ram[0x7E])
st = vals(nes)
r = take("10_w2_tap_light", "tab=0", [{"v": full}, {"tap": [80, 90]}, {"v": st}, {"tap": [240, 90]}]); apply(nes, {"writes": r["writes"][-1:]}, 40, "a"); print("  → $7E =", nes.ram[0x7E])
r = take("11_w2_recital", "tab=0", [{"v": vals(nes)}, {"tap": [260, 190]}]); apply(nes, {"writes": [w for w in r["writes"] if w[0] == 0x24]}, 110); print("  → 使用ずみ $BA =", nes.ram[0xBA], "敵", ["%02X" % x for x in nes.ram[0x558:0x55F]])
take("12_w2_recital_used", "tab=0", vals(nes))
take("13_w2_no_gian", "tab=0", [{"v": w2}, {"tap": [260, 190]}])
nes = nes_at("w2bosshit"); game.append(nes.frame.copy()); take("14_w2_boss", "tab=0", vals(nes))
# 海底編
nes = nes_at("w3"); a = vals(nes); frames = [{"v": a}]
for k, n in (("right", 500), ("up", 250), ("left", 400), ("up", 200), ("right", 1100)):
    for i in range(n):
        nes.poke(0x2B, 24); nes.pad = 1 << B[k]; nes.run(1)
        if i % 6 == 0: frames.append({"v": vals(nes)})
nes.pad = 0; game.append(nes.frame.copy())
take("15_w3", "tab=0", frames)
take("16_w3_radar", "tab=0", frames + [{"tap": [60, 126]}])
take("17_w3_map", "tab=1", frames + [{"tap": [60, 126]}])
take("18_w3_mic_refuse", "tab=0", frames + [{"tap": [260, 190]}])
nes.poke(0xDF, 0x16); v16 = vals(nes); r = take("19_w3_mic_room22", "tab=0", [{"v": v16}, {"tap": [260, 190]}])
for a_, v_ in r.get("writes", []): nes.poke(a_, v_)
for i in range(260): nes.poke(0x2B, 24); nes.run(1)
game.append(nes.frame.copy()); print("  → ドラミ $D0 =", nes.ram[0xD0]); take("20_w3_dorami", "tab=0", vals(nes))
# すすみ・ヒント・きろく
store = {"w1own": 2, "w1seen": {"0": 1, "3": 1, "4": 1, "1": 1}, "w2area": 2, "w2stash": 0, "w3pos": {}, "w3obj": {}, "clear": [1, 0], "radar": 0, "swaps": 3, "mics": 1,
         "deaths": [2, 5, 0], "reached": 1, "open": {"1:0": 1}, "seen": {}, "lastW": 1}
take("21_progress", "tab=1", w2, store); take("22_hint", "tab=2", w2, store); take("23_record", "tab=3", w2, store)
# やられた回数：実際にやられた場面の値の列（death_w2.json／death_w3.json は verify 前の記録）を流す
for name, state, pre in (("w2", "w2", 2), ("w3", "w3", 2)):
    nes = nes_at(state); nes.poke(0x2B, pre); seqv = []
    for i in range(1400):
        nes.run(1)
        if i % 6 == 0: seqv.append({"v": vals(nes)})
    print(name, "残機", seqv[0]["v"]["lives"], "→", seqv[-1]["v"]["lives"])
    take("24_death_" + name, "tab=3", seqv)
sheet(game, "shots_game.png", 4)
sheet_all(4)
