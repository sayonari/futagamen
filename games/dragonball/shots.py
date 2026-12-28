"""下画面の主な画面を撮って .cache/dragonball/shots/ に置く（先に tools/build.py dragonball）．値は実際のゲームの RAM から読む．
場面の状態（.cache/dragonball/*.st）は NOTES.md の「場面の作り方」の手順で作ったもの．  python3 games/dragonball/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dbl import *


def sampler(nes, out, every=12):
    """nes.run を包んで，every コマごとに値を out へためる（0.1〜0.2 秒ごとに値が届く実機のまね）"""
    orig = nes.run; cnt = [0]
    def run(n=1):
        for _ in range(n):
            orig(1); cnt[0] += 1
            if cnt[0] % every == 0: out.append({"v": vals(nes), "wait": 1})   # shot.py は 7.5 秒で打ち切るので，間隔を詰めて流す
    nes.run = run
    return lambda: setattr(nes, "run", orig)


ONLY = set(sys.argv[1:])
_take = take
def take(name, *a, **k):
    if not ONLY or name[:2] in ONLY: return _take(name, *a, **k)


def want(*nn): return not ONLY or any(n in ONLY for n in nn)


def main():
    SOME = {"deaths": [2, 1, 0, 3] + [0] * 10, "reached": 3, "open": {}, "seen": {}, "walk": {}, "marks": {}, "battles": 17, "wins": 9, "best": 4}
    nes = nes_at()
    nes.run(200); take("01_title", "tab=0", vals(nes))
    take("02_start", "tab=0", vals(nes_at("p1")))                 # はじめのカメハウス（体力 12/24）
    take("03_items", "tab=0", vals(nes_at("p21")))                # 如意棒とレーダーを持っている
    take("04_battle_tambourine", "tab=0", vals(nes_at("bt2")))    # タンバリン戦（敵 Lv4 80/80）
    take("05_battle_ukulele", "tab=0", vals(nes_at("w2")))        # ウクレレ戦
    take("06_board_steps", "tab=0", vals(nes_at("m4")))           # 盤：カードを選んだあと（あと 3 歩）
    take("07_legend", "tab=2", vals(nes_at("w2")))
    # 盤を歩く → 地図（m2 からカメハウスの西の道を歩き，ウクレレと戦って西の都に着くまで）
    if want("08", "09"):
        seqv = []; nes = nes_at("m2"); off = sampler(nes, seqv)
        walk(nes, 160, stop=lambda n: n.ram[0x6A] == 0x1E, log=False)
        for _ in range(4): nes.run(12)
        off()
        print("歩きの値の数", len(seqv), "体力", seqv[-1]["v"]["hp"], "けいけん", seqv[-1]["v"]["exp"], "場面 %02X" % seqv[-1]["v"]["bank"])
        take("08_map_walk", "tab=1", seqv)
        take("09_record_walk", "tab=3", seqv)
    # 負け：タンバリン戦で体力が 0 になるまで → きろくが 1 増える
    if want("10", "11"):
        seqv = []; nes = nes_at("bt3"); off = sampler(nes, seqv)
        for _ in range(40):
            tap(nes, "a"); settle(nes, quiet=40)
            if nes.ram[0x30F] == 0: break
        for _ in range(6): tap(nes, "a"); settle(nes, quiet=40)
        off()
        print("負けの値の数", len(seqv), "体力の列", sorted(set(s["v"]["hp"] for s in seqv)))
        take("10_lose_hand", "tab=0", seqv)
        take("11_lose_record", "tab=3", seqv)
    # 勝ち：ウクレレ戦（wb1）で敵の体力が 0 になり経験値が入るまで → かった回数が 1 増える
    if want("14", "15", "16"):
        seqv = []; nes = nes_at("wb1"); off = sampler(nes, seqv); mid = None
        for _ in range(60):
            tap(nes, "a"); settle(nes, quiet=40)
            if mid is None and nes.ram[0x321] & 0x80: mid = len(seqv)
            if nes.ram[0x6A] != 0x53: break
        off()
        print("勝ちの値の数", len(seqv), "敵の体力の列", sorted(set(s["v"]["ehp"] for s in seqv)), "けいけん", seqv[-1]["v"]["exp"])
        take("14_battle_enemy_card", "tab=0", seqv[:mid])
        take("15_win_hand", "tab=0", seqv[:-8])
        take("16_win_record", "tab=3", seqv)
    take("12_record_some", "tab=3", vals(nes_at("w4")), SOME)
    take("13_west_city", "tab=0", vals(nes_at("w4")))
    sheet_all()


if __name__ == "__main__":
    main()
