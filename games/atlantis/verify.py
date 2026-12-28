"""番地と仕組みの確認（エミュレータで実際に動かす）． python3 verify.py
 1. 入口番号（$0196）を書き換えて「ゾーン移動」（$01C2=$FF）を起こす → ROM の表どおりのゾーン（$0192）に着くか（全 238 個）
 2. 着いた扉を「開いた扉」に書き換えて上を押す（ゲームの扉に入る処理 $B453 を通す）→ 表の行き先どおりに移るか（全 238 個）
 3. 時間切れ：残り時間（$01D0〜$01D2）を 001 にする → 残り人数（$0194）が減るか
 4. 点数（$01B0〜）・アイテム（$0450〜$0457）を書き換えて画面で見る → .cache/atlantis/verify.png"""
from al import *

PRG = open(os.path.join(ROOT, "roms", "atlantis.nes"), "rb").read()[16:16 + 0x8000]


def doors():
    out = []; i = 0xD5E0 - 0x8000
    while PRG[i] != 0xFF: out.append(tuple(PRG[i:i + 4])); i += 4
    return out, [PRG[0xD9A0 - 0x8000 + k] for k in range(len(out))]


def warp(nes, entry, wait=420):
    """入口 entry へゾーン移動させ，操作できるようになるまで待つ"""
    nes.poke(0x196, entry); nes.poke(0x1C2, 0xFF)
    for f in range(wait):
        nes.run(1)
        if f > 30 and nes.ram[0x148] == 0 and nes.ram[0x1C2] == 0 and nes.ram[0x149] == 0: break
    nes.run(20)


if __name__ == "__main__":
    D, T = doors()
    nes = start_state(); S = nes.save_state(); fr = []
    print("== 1. 入口番号を書き換えたゾーン移動（全 %d 個）" % len(D))
    bad = []
    for e, (z, x, y, dest) in enumerate(D):
        nes.load_state(S); nes.run(1); warp(nes, e); r = nes.ram
        if r[0x192] != z or r[0x196] != e: bad.append((e, z, int(r[0x192]), int(r[0x196])))
    print("  表と違ったもの:", bad if bad else "なし（238 個すべて，着いたゾーンが表の値と一致）")
    print("== 2. 着いた扉に入り直す：着いた扉は閉じた印（$C1）になっているので，開いた扉（$82）に書き換えてから上を押す")
    ok = ng = 0; ngs = []
    for e, (z, x, y, dest) in enumerate(D):
        nes.load_state(S); nes.run(1); warp(nes, e); r = nes.ram
        slot = [k for k in range(0, 16, 4) if r[0x250 + k] == 0xC1]
        if not slot: ng += 1; ngs.append("入口%02X：着いた扉の印が無い" % e); continue
        nes.poke(0x250 + slot[0], 0x82)
        nes.hold("up")
        for f in range(40):
            nes.run(1)
            if nes.ram[0x1C2]: break
        nes.pad = 0
        for f in range(420):
            nes.run(1)
            if f > 30 and nes.ram[0x148] == 0 and nes.ram[0x1C2] == 0: break
        r = nes.ram
        if r[0x196] == dest and r[0x192] == D[dest][0]: ok += 1
        else: ng += 1; ngs.append("入口%02X(ゾーン%d 種類%02X)→入口%02X ゾーン%d（表は入口%02X ゾーン%d）" % (e, z + 1, T[e], r[0x196], r[0x192] + 1, dest, D[dest][0] + 1))
    print("  表どおり %d 個，ちがう %d 個" % (ok, ng)); print("  " + "\n  ".join(ngs[:40]))
    print("== 3. 時間切れ")
    nes.load_state(S); nes.run(1); nes.poke(0x1D0, 0); nes.poke(0x1D1, 0); nes.poke(0x1D2, 1); last = None
    for f in range(900):
        nes.run(1); r = nes.ram; cur = (int(r[0x194]), int(r[0x1C3]) > 0, int(r[0x148]) > 0)
        if cur != last: print("  %4d コマ  残り人数 %d  やられ印($01C3) %s  ゾーン名の画面($0148) %s" % (f, cur[0], cur[1], cur[2])); last = cur
    print("== 4. 画面で見る")
    nes.load_state(S); nes.run(1)
    for k, v in enumerate((1, 2, 3, 4, 5, 6, 7)): nes.poke(0x1B0 + k, v)
    nes.run(30); fr.append(nes.frame.copy())
    for k in range(8):
        nes.load_state(S); nes.run(1); nes.poke(0x450 + k, 0xFF); nes.poke(0x196, 0x12); nes.poke(0x1C2, 0xFF); nes.run(120); fr.append(nes.frame.copy())
    montage(fr, 3, "verify.png")
