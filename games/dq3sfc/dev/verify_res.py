"""呪文の効き方の確かめ： python3 games/dq3sfc/dev/verify_res.py　勇者ひとりで戦いに入り，敵の番号だけを書きかえて（効きは番号から ROM を引く）メラを当て（HP は本来の最大値．多いと丸められて数え違える），敵が動く前に HP が減った回数を数える"""
import json, os, sys
sys.argv = sys.argv[:1]
import states as S
n = S.n; t = open(os.path.join(S.R, "dist/themes/DQ3SFC_Dq3SfcDS/assets/data.js"), encoding="utf-8").read(); D = json.loads(t[10:t.rindex("}") + 1])
S.base(S.LATE[:1], 500, (14,)); S.warp(52, (244, 259)); assert S.fight(2); S.wr(S.CH + 12, 250, 255, 250, 250, 250); S.save("x_res")
st = n.save_state()
for v in (0, 1, 2, 3):
    ids = [i for i in range(1, 159) if D["mons"][i] and D["mons"][i][9][0] == str(v) and D["mons"][i][1] >= 20][:8]; hit = tot = 0; dm = []
    for i in ids:
        for k in range(12):
            n.load_state(st); n.run(1 + 7 * k)
            for e in range(1, 9):
                if S.r16(0x7E2030 + 37 * e + 25): S.w16(0x7E2030 + 37 * e + 25, i); S.w16(0x7E2030 + 37 * e + 27, i); S.w16(0x7E2030 + 37 * e, D["mons"][i][1])
            S.w16(0x7E2000, i); b = [S.r16(0x7E2030 + 37 * e) for e in range(1, 9)]; S.go("down:5:20 a:5:30 a:5:30 a:5:30 w:130"); a = [S.r16(0x7E2030 + 37 * e) for e in range(1, 9)]; tot += 1; hit += a != b; dm += [x - y for x, y in zip(b, a) if x != y]
    print("値", v, [D["mons"][i][0] for i in ids], "効いた", hit, "/", tot, "ダメージ", sorted(dm))
