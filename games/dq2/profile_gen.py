"""profile.json を作る（データ点が多いので手書きせず，ここで並べる）．  python3 games/dq2/profile_gen.py"""
import json, os
P = []
def u8(i, a): P.append({"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}})
def u16(i, a): P.append({"id": i, "type": "u16_le", "size": 2, "addresses": {"default": "0x%04X" % a}})
u8("map", 0x31); u8("px", 0x16); u8("py", 0x17); u16("gold", 0x624); u8("crest", 0x112); u8("flags", 0xCF); u8("shipx", 0xD2); u8("shipy", 0xD3)
for c in range(3):
    for k in range(4): u8("n%d_%d" % (c, k), 0x113 + c * 5 + k)          # 名前 4 文字（フォントのタイル番号）
for c in range(3):
    b = 0x62D + 18 * c
    u8("st%d" % c, b); u16("mhp%d" % c, b + 3); u8("mmp%d" % c, b + 5); u16("exl%d" % c, b + 6); u8("exh%d" % c, b + 8)
    u8("str%d" % c, b + 9); u8("agi%d" % c, b + 10); u8("atk%d" % c, b + 11); u8("def%d" % c, b + 12)
    u16("hp%d" % c, b + 14); u8("mp%d" % c, b + 16); u8("lv%d" % c, b + 17)
for k in range(12): u16("it%d" % k, 0x600 + 2 * k)                        # 持ち物 8 個×3 人（2 個ずつ）
u16("spb", 0x618); u16("spf", 0x61A)                                      # 呪文：戦闘用（下位＝サマルトリア，上位＝ムーンブルク）／移動中用
u8("bflag", 0x8E); u8("bank", 0x94)                                       # 戦闘の目印
for g in range(4): u8("gid%d" % g, 0x663 + 11 * g); u8("gn%d" % g, 0x663 + 11 * g + 9)    # 敵のグループ：種類と残りの数
for s in range(8): u16("es%d" % s, 0x691 + 7 * s); u16("eh%d" % s, 0x691 + 7 * s + 2)       # 敵 1 体ごと：（グループ内の番号，グループ）と HP
for r in range(8):
    for k in range(9): u16("w%d_%d" % (r, k), 0x6F8 + 20 * (r + 1) + 1 + 2 * k)             # 会話の枠の中身 8 行×18 列
prof = {"id": "DQ2", "name": "Dragon Quest II - Akuryou no Kamigami (Japan)", "platform": "NES", "gameIds": ["48349B0B"], "dataPoints": P}
# ふっかつのじゅもんを入れる画面（自前アプリだけ）：入れた字 52 個，いまの字の位置，見出しの行と文字盤の1行目（画面の並び．この画面かどうかの見分け），戦いの文（bm）
X = [{"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}} for i, t, n, a in (("bm", "bytes", 352, 0x12220), ("inb", "bytes", 52, 0x663), ("ip", "u8", 1, 0xC6), ("ptit", "bytes", 10, 0x12067), ("pkey", "bytes", 23, 0x12205))]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile.json")
with open(out, "w") as f:
    f.write('{\n  "id": "DQ2",\n  "name": "%s",\n  "platform": "NES",\n  "gameIds": ["48349B0B"],\n  "dataPoints": [\n' % prof["name"])
    f.write(",\n".join('    { "id": "%s", "type": "%s", "size": %d, "addresses": { "default": "%s" } }' % (p["id"], p["type"], p["size"], p["addresses"]["default"]) for p in P))
    f.write("\n  ],\n  \"extPoints\": [\n" + ",\n".join("    " + json.dumps(p) for p in X) + "\n  ]\n}\n")
print(len(P), "点")
