"""profile.json を作る（番地の並びが規則的なので，手で並べずにここから書き出す）．使い方: python3 games/dq3/gen_profile.py"""
import json, os
P = []
def u8(i, a): P.append((i, "u8", 1, a))
def u16(i, a): P.append((i, "u16_le", 2, a))
u8("wx", 0x2A); u8("wy", 0x2B); u8("px", 0x30); u8("py", 0x31); u8("mw", 0x88); u8("mh", 0x89); u8("map", 0x8B); u8("area", 0x9A); u8("under", 0x2F)
u8("time", 0x6DF); u8("night", 0x6E0); u8("bf", 0x32); u8("mus", 0xB6)
u16("gold", 0x7AC); u8("goldh", 0x7AE)
for k in range(4):
    u8("pt%d" % k, 0x7B1 + k)
for i in range(4):
    for n, a in (("lv", 0x700), ("str", 0x704), ("agi", 0x708), ("int", 0x70C), ("luk", 0x710), ("vit", 0x714), ("cls", 0x718)): u8("%s%d" % (n, i), a + i)
    for n, a in (("hp", 0x71C), ("mhp", 0x724), ("mp", 0x72C), ("mmp", 0x734), ("st", 0x73C)): u16("%s%d" % (n, i), a + 2 * i)
    u16("ex%d" % i, 0x744 + 3 * i); u8("exh%d" % i, 0x746 + 3 * i)
    for k in range(2): u16("nm%d_%d" % (i, k), 0x75C + 4 * i + 2 * k)
    for k in range(4): u16("it%d_%d" % (i, k), 0x76C + 8 * i + 2 * k)
    for k in range(4): u16("sp%d_%d" % (i, k), 0x78C + 8 * i + 2 * k)
for k in range(8):
    u16("eh%d" % k, 0x500 + 2 * k); u8("es%d" % k, 0x531 + 2 * k)
for k in range(4):
    u8("gm%d" % k, 0x56D + k); u8("gc%d" % k, 0x571 + k)
prof = {"id": "DQ3", "name": "Dragon Quest III - Soshite Densetsu e... (Japan) (Rev B)", "platform": "NES", "gameIds": ["869501CA"],
        "dataPoints": [{"id": i, "type": t, "size": s, "addresses": {"default": "0x%04X" % a}} for i, t, s, a in P]}
prof["extPoints"] = [{"id":"nextExp","type":"bytes","size":12,"addresses":{"default":"0x6A3F"}}] + [
    {"id": i, "type": "bytes", "size": s, "addresses": {"default": "0x%04X" % a}} for i, s, a in      # 戦いの文（bm）と，町・洞窟の中の地図（NOTES.md）
    (("bm", 352, 0x12220), ("mt", 3072, 0x7400), ("mch", 128, 0x7200), ("mat", 32, 0x7300), ("chr", 4096, 0x11000), ("pal", 16, 0x13F00))]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile.json")
with open(out, "w") as f:
    lines = ["{"]
    for key in ["id", "name", "platform", "gameIds"]:
        lines.append("  " + json.dumps(key) + ": " + json.dumps(prof[key], ensure_ascii=False) + ",")
    for key in ["dataPoints", "extPoints"]:
        lines.append("  " + json.dumps(key) + ": [")
        lines.append(",\n".join("    " + json.dumps(p, ensure_ascii=False) for p in prof[key]))
        lines.append("  ]" + ("," if key == "dataPoints" else ""))
    f.write("\n".join(lines) + "\n}\n")
print(len(P), "個")
