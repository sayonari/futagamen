"""下画面が使うデータ（曲名・譜面・番地の表）と game.json・profile.json を作る"""
import importlib.util, json, os, sys, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYM = json.load(open(R + "/build/symbols.json")); M = json.load(open(R + "/build/songs.json"))["songs"]
JA = ["スターライト・セブン", "ディスク・ドライバー", "トルコ・ローラー", "カノン星雲", "山の魔王ラッシュ", "はじけてプリズム", "ねこぜのメトロノーム", "ゼロ秒フライト", "金曜日のレイヤード", "あしたはスキップ", "黒曜のカウントダウン", "きらきらシーケンサー"]
EN = ["Starlight Seven", "Disc Driver", "Turkish Roller", "Canon Nebula", "Mountain Rush", "Hajikete Prism", "Nekoze Metronome", "Zero-Second Flight", "Friday Layered", "Skip Tomorrow", "Obsidian Countdown", "Twinkle Sequencer"]
FROM = {2: "モーツァルト", 3: "パッヘルベル", 4: "グリーグ"}
fs = sorted(f for f in os.listdir(R + "/songs") if f.startswith("s") and f.endswith(".py") and not f.startswith("s0_")); assert len(fs) == len(M) == len(JA)
sys.path.insert(0, R + "/songs"); out = []
for i, (f, m) in enumerate(zip(fs, M)):
    sp = importlib.util.spec_from_file_location("s%d" % i, R + "/songs/" + f); mod = importlib.util.module_from_spec(sp); sp.loader.exec_module(mod); S = mod.SONG; ch = []
    for c in m["charts"]:
        a, p = [], 0
        for x in c:
            if x["typ"] in (0, 1, 2, 3, 5, 7, 8): a += [x["f"] - p, x["typ"] * 8 + x["lane"], x["len"] if x["typ"] == 1 else 0]; p = x["f"]
        ch.append(a)
    out.append(dict(j=JA[i], e=EN[i], by=FROM.get(i, ""), bpm=S["bpm"], lv=list(S["levels"]), st=S["stage"], end=m["end"], ch=ch))
A = {k: SYM[k] for k in ("tk_held", "tk_dir", "tk_tdir", "tk_ofs", "tk_cnt", "tk_act", "tk_song", "tk_diff", "tk_speed", "tk_adj", "tk_mode")}
open(R + "/theme/data.js", "w").write("// tools/export_theme.py が作る（手で直さない）：曲名，譜面（前の音からのフレーム数，種類*8+鍵，長さ の並び），ゲームへ書く番地\nvar SONGS = %s;\nvar AT = %s;\n" % (json.dumps(out, ensure_ascii=False, separators=(",", ":")), json.dumps(A)))
P = [("sig", "io_sig", 4), ("scene", "io_scene", 1), ("lag", "io_lag", 1), ("seq", "io_seq", 1), ("ring", "io_ring", 16), ("f", "song_f", -2), ("end", "end_f", -2), ("song", "sel_song", 1), ("diff", "sel_diff", 1), ("speed", "sel_speed", 1), ("adj", "sel_ofs", 1),
     ("mode", "sel_mode", 1), ("auto", "autoplay", 1), ("gauge", "gauge", 1), ("level", "snd_level", 1), ("jam", "jam_on", 1), ("pts", "pts", -2), ("notes", "total_notes", -2), ("lanes", "lanes_now", 1), ("hold", "holding", 8), ("num", "score", 24), ("cnt", "tk_cnt", 8)]
pts = [dict(id=i, type="u16_le" if n == -2 else "u8" if n == 1 else "bytes", size=abs(n), addresses=dict(default="0x%04X" % SYM[k])) for i, k, n in P]
crc = "%08X" % zlib.crc32(open(R + "/dist/nanaboshi.nes", "rb").read()[16:]); g = dict(id="nanaboshi", title="NANABOSHI SESSION", rom="dist/nanaboshi.nes", crc=crc, profileId="NBSS", themeId="NanaboshiDS", original=True); g.update(json.load(open(R + "/tools/info.json")))
assert len(g["highlight"]) <= 40 and all(len(f) <= 25 for f in g["features"]) and len(g["highlightEn"]) <= 80 and all(len(f) <= 38 for f in g["featuresEn"])
json.dump(g, open(R + "/game.json", "w"), ensure_ascii=False, indent=2)
json.dump(dict(id="NBSS", name="NANABOSHI SESSION", platform="NES", gameIds=[crc], dataPoints=pts), open(R + "/profile.json", "w"), ensure_ascii=False, indent=1); print("CRC32", crc, "data.js", os.path.getsize(R + "/theme/data.js"))
