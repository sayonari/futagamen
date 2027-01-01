"""白黒版の地図に付ける色（自分で決めた物．物の番号 → 何でできているか）と，道具の絵の一覧"""
import numpy as np
# 明るい順に 4 色
PAL = {"g": "c8ec80 78c850 2c8038 0c3018", "s": "fcecb0 ecc878 a87030 381c08", "r": "fcd8a0 cc8848 84401c 2c1004", "w": "d0f4ff 6cb8fc 2c70e0 082468", "t": "a0e068 38b040 107838 042c14", "h": "fce0c8 ec6850 982434 28080c",
       "b": "f8f4ec c0b4b4 746878 181424", "p": "fce4b8 dcb078 9c6438 2c1408", "y": "ffffff 78c0fc 3c80e0 143068", "e": "fff8ff fcb0d8 cc4c90 341030", "k": "c0dcb0 88a868 486838 101c08", "u": "e8e0ff a8a0f0 5c50b8 181040"}
MAT = {"y": "00 1C 7C 7D 7E E5 EF", "s": "02 08 AD AE AF B0 B1 B2 B8 CF D0 D1 D2 A0 5F", "g": "03 04 0A 0F 10 11 12 13 14 15 16 17 18 19 1A 30 44 B9 DC 43", "p": "09 0B 78 79 7A 7B 72 73 74 75 76 84 85 86 87 88 89 8A 8B 8C 8D 8E 8F 90 92 D4 D8 DA DB E8 E6 C6",
       "w": "0E 1B 1E 1F D9 E9 EB EC ED EE", "t": "20 21 25 26 27 28 29 2A 5C 82 83 B6 B7 CD CE D3 4F", "h": "40 41 42 52 55 56 57 58 59 5A 5B E2 E7 61", "e": "05 06 07 63 64 65 71 7F A9 AA BF",
       "b": "E0 0C 0D 23 24 45 5E 91 60 62 66 67 68 6A 6B 6C 6E 6F 70 93 94 95 96 97 98 99 9A 9B 9C 9D 9E 9F A2 A3 A4 A5 A6 A7 A8 AB AC B3 BB BC BD BE C0 C2 C3 C4 C5 C8 CA D6 D7 54 51"}
KEYS = list(PAL); LUT = np.full(256, KEYS.index("r")); [LUT.__setitem__(int(o, 16), KEYS.index(k)) for k, v in MAT.items() for o in v.split()]
def rgb(s): return int(s[4:6] + s[2:4] + s[0:2], 16)
COL = np.array([[rgb(c) for c in PAL[k].split()] for k in KEYS])
def ow(c, m, ts):
    q = LUT[m]
    if ts == 0x20: q = np.where(np.isin(m, (0x03, 0x04, 0x44)), KEYS.index("k"), np.where((m >= 0x84) & (m <= 0x92), KEYS.index("t"), q))      # ふしぎの森
    return COL[q, c & 3]
DUN = ["f4e4c8 e06878 882848 200814", "e8ecff 7c94f0 3444a8 0c1040", "fcf4c0 b8c860 5c7c30 182008", "e0fcfc 58c8d8 207898 082838", "f4f0c0 a0b848 587020 141c04", "ffe8f4 e878b0 983070 280820", "f4f4ec a8b4a0 5c6c60 141c18", "ffecb8 f49040 b03818 300804", "f0e4ff b48cf0 6040b0 180c38"]
DC = np.array([[rgb(c) for c in d.split()] for d in DUN])
def room(c, m, k): return DC[k][c & 3]

# 道具の絵：（名前，8×16 の絵の番地÷16（左，右），色）
IP = {"steel": ("f8f8ff", "8098c8", "102040"), "red": ("ffb0a0", "e83030", "400808"), "gold": ("fff0a0", "e8a020", "402000"), "brown": ("f0c080", "a86028", "301000"), "green": ("b0f088", "30a040", "082810"), "blue": ("b0e0ff", "3078f0", "081850"), "pink": ("ffd0e8", "f070a8", "480828"), "white": ("ffffff", "b8b8c8", "202030"), "purple": ("e8c8ff", "9858d8", "281040")}
FLIP = ()
ICON = [("sword", (0x484,), "steel"), ("bomb", (0x480,), "blue"), ("bracelet", (0x482,), "brown"), ("shield", (0x486,), "blue"), ("bow", (0x488,), "gold"), ("hook", (0x48A,), "steel"), ("rod", (0x48C,), "red"), ("boots", (0x498,), "brown"), ("ocarina", (0x490,), "purple"), ("feather", (0x492,), "white"), ("shovel", (0x496,), "steel"), ("powder", (0x48E,), "purple"), ("boom", (0x4A4,), "gold"),
        ("flippers", (0x494,), "blue"), ("medicine", (0x4A0,), "red"), ("tail", (0x4C0,), "gold"), ("angler", (0x4C2,), "blue"), ("face", (0x4C4,), "pink"), ("bird", (0x4C6,), "green"), ("leaf", (0x4CA,), "gold"), ("rupee", (0x4A6,), "blue"), ("shell", (0x49E,), "pink"), ("map", (0x7D0,), "brown"), ("compass", (0x7D2,), "red"), ("slab", (0x7D4,), "green"), ("bkey", (0x7D6,), "gold"), ("key", (0x7DA,), "steel"),
        ("doll", (0x49A, 0x49C), "green"), ("ribbon", (0x440, 0x442), "pink"), ("dogfood", (0x444, 0x446), "red"), ("banana", (0x448, 0x44A), "gold"), ("stick", (0x44C, 0x44E), "brown"), ("honey", (0x450, 0x452), "gold"), ("pine", (0x454, 0x456), "gold"), ("hibis", (0x458, 0x45A), "red"), ("letter", (0x45C, 0x45E), "white"), ("broom", (0x460, 0x462), "brown"), ("hookf", (0x464, 0x466), "steel"), ("necklace", (0x468, 0x46A), "pink"), ("scale", (0x46C, 0x46E), "blue"), ("lens", (0x470, 0x472), "steel"), ("shroom", (0x4AE,), "red")]
TOOL = 48
ICON += [("", (), "red")] * 16
