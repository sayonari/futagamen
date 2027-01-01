"""出る敵の表の確かめ： python3 games/dq3sfc/dev/verify_enc.py　各地で実際に戦いになるまで歩き，出た敵が表（$C8B605・$C8BDFD）の中にあるか，$7E98AF と区画が合うかを見る"""
import json, os, random, sys
sys.argv = sys.argv[:1]
import states as S
n = S.n; t = open(os.path.join(S.R, "dist/themes/DQ3SFC_Dq3SfcDS/assets/data.js"), encoding="utf-8").read(); D = json.loads(t[10:t.rindex("}") + 1]); ok = ng = 0; day = {}
PL = [("レーベの近く", 52, (320, 385), 0), ("ロマリア", 52, (104, 177), 0), ("イシス", 52, (72, 235), 0), ("ダーマ", 52, (244, 259), 0), ("サマンオサ", 52, (430, 309), 0), ("テドン", 52, (84, 381), 0), ("ラダトーム", 53, (224, 223), 1), ("リムルダール", 53, (340, 281), 1), ("ナジミの塔", 290, None, 0), ("ピラミッド", 323, None, 0), ("ネクロゴンド", 224, None, 0), ("地底の湖", 214, None, 0), ("バラモス城", 170, None, 0), ("ゾーマの城", 203, None, 1), ("ガルナの塔", 297, None, 0)]
for nm, m, at, low in PL:
    for clock in (0x30, 0xA0):
        for seed in (1, 2):
            S.base(S.LATE, 500, (29,) if low else (14,)); S.wr(0x7E352C, clock)
            if low: S.flag(0x3545, 4)
            if not S.warp(m, at): continue
            z = int(n.peek(0x7E98AF)[0]); random.seed(seed); zs = set()
            for _ in range(400):
                S.go(random.choice(("left", "right", "up", "down")) + ":30:2")
                if S.r16(0x7E99F9) != m and n.peek(0x7E99D9)[0] != 5: break
                if at: zs = {D["wz"][(16 if low else 0) + ((S.r16(0x7EC765) >> 5) & 15)][(S.r16(0x7EC725) >> 5) & 15]} if n.peek(0x7E99D9)[0] != 5 else zs
                else: zs = {z}
                if n.peek(0x7E99D9)[0] == 5: S.go("w:120"); break
            if n.peek(0x7E99D9)[0] != 5: continue
            ids = [int(v) for v in n.peek(0x7E2000, 8)[::2] if v]; x, y = S.r16(0x7EC725) >> 5, S.r16(0x7EC765) >> 5; q = D["wz"][(16 if low else 0) + (y & 15)][x & 15] if at else z; T = D["zone"][q]; good = all(i in T[0] for i in ids); nt = [i for i in ids if i in T[1]]; ok += good; ng += not good
            print("○" if good else "×", nm, "夜" if clock > 0x90 else "昼", "組", q, [D["mons"][i][0] if D["mons"][i] else i for i in ids], "夜だけの敵" if nt else "", "" if not nt or clock > 0x90 else "★昼に出た")
print("合った", ok, "合わない", ng)
