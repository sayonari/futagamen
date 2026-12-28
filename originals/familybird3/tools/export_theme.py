"""下画面が使うデータ（面の台本と番地）と game.json・profile.json を作る"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = {l.split()[2][1:]: int(l.split()[1], 16) for l in open(R + "/build/labels.txt") if l.startswith("al ")}
IO = {l.split("=")[0].strip(): int(l.split("$")[1][:4], 16) for l in open(R + "/src/defs.inc", encoding="utf-8") if "= $01" in l}
prg = open(R + "/build/prg.bin", "rb").read(); b0 = lambda a, n=1: list(prg[a - 0x8000:a - 0x8000 + n]); ST = []
for i in range(5):
    a = p = b0(L["stage_script_lo"] + i)[0] | b0(L["stage_script_hi"] + i)[0] << 8; n = 0
    while True:
        c = b0(p, 6)
        if c[0] == 0: p += 1; break
        n += c[1] if c[0] in (1, 3) else c[1] * (c[3] + c[4]) if c[0] == 2 else 0; p += {1: 2, 2: 6, 3: 4, 4: 3}[c[0]]
    ST.append(dict(a=a, s=b0(a, p - a), n=n))
D = [x - 256 if x > 127 else x for x in b0(L["gate_delta"], 8)]
open(R + "/theme/data.js", "w").write("// tools/export_theme.py が作る（手で直さない）：面の台本（番地，中身，列の数），関門の上下，ゲームへ書く番地\nvar STG = %s;\nvar GDELTA = %s;\nvar AT = %s;\n" % (json.dumps(ST), json.dumps(D), json.dumps({k: v for k, v in IO.items() if k.startswith("tk_")})))
P = [("sig", "io_sig", 4), ("lang", "lang", 1), ("easy", "easy", 1), ("nseq", "io_notes", 1), ("ring", "io_ring", 8), ("gq", "gq", 8), ("gh", "gq_h", 1), ("tr", "trng", 2), ("cf", "tk_flap", 4), ("st", "game_state", 1), ("stage", "stage", 1), ("mode", "play_mode", 1), ("hp", "hearts", 1), ("gauge", "gauge", 1), ("combo", "combo", 1), ("cam", "cam_lo", -2),
     ("py", "py", 1), ("inv", "p_inv", 1), ("dash", "p_dash", 1), ("mt", "main_top", 1), ("mb", "main_bot", 1), ("boss", "boss_on", 1), ("bhp", "boss_hp", 1), ("bid", "boss_id", 1), ("by", "boss_y", 1), ("bx", "boss_x", 1), ("bt", "boss_t", 1), ("br", "boss_row", 1), ("wind", "wind_on", 1), ("gcol", "gen_col", -2), ("gtype", "gen_type", 1), ("gcnt", "gen_cnt", 1),
     ("gk", "gen_k", 1), ("gc", "gen_c", 1), ("ggap", "gen_gap", 1), ("gw", "gen_w", 1), ("gsp", "gen_space", 1), ("gdone", "gen_done", 1), ("gptr", "gen_ptr", -2), ("pic", "story_pic", 1), ("lag", "lag_cnt", 1), ("score", "score", 6), ("rt", "ring_top", 64), ("rb", "ring_bot", 64), ("obj", "o_type", 48)]
pts = [dict(id=i, type="u16_le" if n == -2 else "u8" if n == 1 else "bytes", size=abs(n), addresses=dict(default="0x%04X" % (IO.get(k) or L[k]))) for i, k, n in P]
crc = "%08X" % zlib.crc32(open(R + "/dist/familybird3.nes", "rb").read()[16:]); g = dict(id="familybird3", title="", rom="dist/familybird3.nes", crc=crc, profileId="FBD3", themeId="FamilyBird3DS", original=True); g.update(json.load(open(R + "/tools/info.json")))
assert len(g["highlight"]) <= 40 and all(len(f) <= 25 for f in g["features"]) and len(g["highlightEn"]) <= 80 and all(len(f) <= 38 for f in g["featuresEn"])
json.dump(g, open(R + "/game.json", "w"), ensure_ascii=False, indent=2)
json.dump(dict(id="FBD3", name="FamilyBird 3", platform="NES", gameIds=[crc], dataPoints=pts), open(R + "/profile.json", "w"), ensure_ascii=False, indent=1); print("CRC32", crc, "列の数", [s["n"] for s in ST])
