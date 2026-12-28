"""profile.json を書き出す（u8 と u16_le だけ）．  python3 games/mother/gen_profile.py"""
import json, os
P = []
def u8(i, a): P.append({"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}})
def u16(i, a): P.append({"id": i, "type": "u16_le", "size": 2, "addresses": {"default": "0x%04X" % a}})
u16("x", 0x18); u16("y", 0x1A)          # 画面の左上の位置（4 で割ると画素．上位バイト＝区画）
u8("area", 0x14)                         # いまいる区域の番号
u8("chr0", 0xF0); u8("chr2", 0xF2)       # 絵のバンク（戦闘中は $78／$7C）
for i in range(0x40): u8("m%02X" % i, 0x600 + i)          # 戦闘中＝味方 1・2 人目の枠／つよさ画面を開いたあと＝その人のデータの写し
for s in (2, 3):                                         # 戦闘中の味方 3・4 人目（状態，HP，PP，だれか）
    for o in (0, 1, 3, 4, 5, 6, 0x18, 0x19): u8("p%d_%02X" % (s, o), 0x600 + 0x20 * s + o)
for e in range(4):                                       # 戦闘中の敵 4 体（生死，状態，HP，種類）
    for o in (0, 1, 3, 4, 0x18, 0x19): u8("e%d_%02X" % (e, o), 0x680 + 0x20 * e + o)
for i in range(8): u8("mel%d" % i, 0x6F0 + i)              # つよさ画面の MELODY 欄の 8 文字（$70＝まだ，$77＝おぼえた）
prof = {"id": "MOTHER", "name": "Mother (Japan)", "platform": "NES", "gameIds": ["20CC079D"], "dataPoints": P,
        # 自前アプリ（全メモリを読める環境）だけで届く：電池側の正本
        "extPoints": [{"id": "sv", "type": "bytes", "size": 0x220, "addresses": {"default": "0x7400"}},      # 現在地・仲間の並び・お金・7 人ぶんのデータ
                      {"id": "melb", "type": "u8", "size": 1, "addresses": {"default": "0x761E"}}]}          # メロディー（ビット0 から，つよさ画面の左から順）
here = os.path.dirname(os.path.abspath(__file__))
s = json.dumps(prof, ensure_ascii=False, indent=2)
import re
s = re.sub(r'\{\s*"id": "([^"]+)",\s*"type": "([^"]+)",\s*"size": (\d+),\s*"addresses": \{\s*"default": "([^"]+)"\s*\}\s*\}', r'{ "id": "\1", "type": "\2", "size": \3, "addresses": { "default": "\4" } }', s)
open(os.path.join(here, "profile.json"), "w").write(s + "\n")
print(len(P), "点")
