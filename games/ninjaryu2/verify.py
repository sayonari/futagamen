"""忍者龍剣伝II：忍術の持ち替え（build.py の art_writes が作る書き込み）が，ゲーム本来の「アイテムを取る処理」と同じ結果になるかを確かめる．
  python3 games/ninjaryu2/verify.py
基準：アイテムを自機の位置に置いて，ゲーム自身に取らせる（capture_items.give）．
試験：同じ場面で，書き込みを1コマに1バイトずつ入れる．
どちらも 60 コマ後に術を使い，さらに 40 コマ後の RAM（物体の表 $0460〜$05FF と忍術まわり）と画面を比べる．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib, importlib.util
from capture_items import give, A_NP, A_TIME, A_LIVES

G = gamelib.game(GID); PRG = gamelib.prg(gamelib.rom_bytes(G))
spec = importlib.util.spec_from_file_location("b", os.path.join(G["dir"], "build.py")); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
WR = B.art_writes(PRG)
NAMES = ["手裏剣", "風車手裏剣", "火炎の術", "火竜の術", "火炎車の術"]
A_ART = 0x7D
SKIP = set(range(0x200, 0x300)) | {0x48, 0x4F7, 0x527, 0x557, 0x587, 0x4DF} | set(range(0x478, 0x4C0))
# ↑ 画面用の表，基準で置いたアイテム（枠7）の分，動きの残りコマ数・台本の位置・絵の番号（書き込みは基準より十数コマ遅れて終わるので，動きの進み具合がずれる）


def use(nes):
    nes.hold("up"); nes.run(3); nes.hold("up", "b"); nes.run(4); nes.pad = 0


def run_case(nes, st, a, natural, start=0, before=None):
    nes.load_state(st); nes.poke(A_NP, 60)
    if before is not None: give(nes, before); nes.run(20)
    ws = list(WR[a])
    for f in range(60):
        if natural:
            if f == start: give(nes, a)
        elif f >= start and ws: nes.poke(*ws.pop(0))
        nes.run(1)
    snap0 = nes.ram
    use(nes); nes.run(40)
    return snap0, nes.ram, nes.frame.copy()


def main():
    nes = nes_at("play"); st = nes.save_state(); bad = []; n = 0; shots = []; pics = 0
    for before in (None, 0, 1, 2, 3, 4):
        for a in range(5):
            if a == before: continue
            n0, n1, nf = run_case(nes, st, a, True, before=before)
            w0, w1, wf = run_case(nes, st, a, False, before=before)
            # 術を使う前の時点：物体の表と忍術まわりが同じか（得点と効果音は基準だけ変わるので見ない）
            keys = [i for i in list(range(0x460, 0x600)) + [0x7D, 0xC0, 0x49, 0xAE] if i not in SKIP]
            d0 = [("%03X" % i, "%02X" % n0[i], "%02X" % w0[i]) for i in keys if n0[i] != w0[i]]
            d1 = [("%03X" % i, "%02X" % n1[i], "%02X" % w1[i]) for i in keys if n1[i] != w1[i]]
            same_pic = bool((nf[48:] == wf[48:]).all())
            n += 1
            pics += same_pic
            if d0 or d1: bad.append((before, a, d0[:6], d1[:6], same_pic))
            if before is None: shots += [nf, wf]
    print("基準（ゲームが取る）と書き込みの比較 %d 通り：RAM の違い %d，術を使って 40 コマ後の画面まで同じ %d（残りは動きのコマのずれだけ）" % (n, len(bad), pics))
    for b in bad[:12]: print("  ", b)
    sheet(shots, "shots/verify_arts.png", 4)
    print("1回に使う忍力:", end=" ")
    for a in range(5):
        nes.load_state(st); nes.poke(A_NP, 60); give(nes, a); nes.run(20); use(nes); nes.run(30); print(NAMES[a], 60 - nes.ram[A_NP], end="，")
    print()


if __name__ == "__main__":
    main()
