"""下画面が使うデータ（曲名・譜面・番地の表）と game.json・profile.json を作る"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYM = json.load(open(R + "/build/symbols.json")); M = json.load(open(R + "/build/songs.json"))["songs"]
NAME = {  # 曲のファイルの頭: (日本語, 英語, 原曲の作曲者)
    "s1": ("スターライト・セブン", "Starlight Seven", ""), "s2": ("ディスク・ドライバー", "Disc Driver", ""), "s3": ("トルコ・ローラー", "Turkish Roller", "モーツァルト"), "s4": ("カノン星雲", "Canon Nebula", "パッヘルベル"),
    "s5": ("山の魔王ラッシュ", "Mountain Rush", "グリーグ"), "s6": ("はじけてプリズム", "Hajikete Prism", ""), "s7": ("ねこぜのメトロノーム", "Nekoze Metronome", ""), "s8": ("ゼロ秒フライト", "Zero-Second Flight", ""),
    "s9": ("金曜日のレイヤード", "Friday Layered", ""), "sa": ("あしたはスキップ", "Skip Tomorrow", ""), "sb": ("黒曜のカウントダウン", "Obsidian Countdown", ""), "sc": ("きらきらシーケンサー", "Twinkle Sequencer", "")}
assert sorted(m["file"] for m in M) == sorted(NAME)
# ge = SHINE 1つで NORI がたまる量（songc.py の STAR_FULL と同じ計算）．id は自己ベストの保存の名前に使うので，曲の並びを変えても記録は残る
out = [dict(id=m["file"], j=NAME[m["file"]][0], e=NAME[m["file"]][1], by=NAME[m["file"]][2], lv=m["lv"], end=m["end"], sec=m["stars"], f1=m["first"], nm=m["parts"], ge=[round(63 / (0.4 * sum(x["typ"] in (0, 1, 5) for x in c)), 4) for c in m["charts"]]) for m in M]
A = {k: SYM[k] for k in ("tk_tog", "tk_act", "tk_song", "tk_diff", "tk_speed", "tk_adj", "tk_mode")}
open(R + "/theme/data.js", "w").write("// tools/export_theme.py が作る（手で直さない）：曲の一覧と，ゲームへ書く番地\nvar SONGS = %s;\nvar AT = %s;\n" % (json.dumps(out, ensure_ascii=False, separators=(",", ":")), json.dumps(A)))
P = [("sig", "io_sig", 4), ("scene", "io_scene", 1), ("lag", "io_lag", 1), ("seq", "io_seq", 1), ("ring", "io_ring", 16), ("f", "song_f", -2), ("end", "end_f", -2), ("song", "sel_song", 1), ("diff", "sel_diff", 1), ("speed", "sel_speed", 1), ("adj", "sel_ofs", 1),
     ("mode", "sel_mode", 1), ("auto", "autoplay", 1), ("gauge", "gauge", 1), ("gaugef", "gauge_f", 1), ("jam", "jam_on", 1), ("pts", "pts", -2), ("notes", "total_notes", -2), ("lanes", "lanes_now", 1), ("hold", "holding", 5), ("num", "score", 24),
     ("snd", "io_snd", 8), ("note", "io_note", 1), ("sect", "io_sect", 1), ("star", "io_star", 1), ("beat", "io_beat", 1), ("part", "io_part", 1), ("pcnt", "io_pcnt", 7), ("tog", "tk_tog", 1)]
pts = [dict(id=i, type="u16_le" if n == -2 else "u8" if n == 1 else "bytes", size=abs(n), addresses=dict(default="0x%04X" % SYM[k])) for i, k, n in P]
crc = "%08X" % zlib.crc32(open(R + "/dist/nanaboshi.nes", "rb").read()[16:]); g = dict(id="nanaboshi", title="NANABOSHI SESSION", rom="dist/nanaboshi.nes", crc=crc, profileId="NBSS", themeId="NanaboshiDS", original=True); g.update(json.load(open(R + "/tools/info.json")))
assert len(g["highlight"]) <= 40 and all(len(f) <= 25 for f in g["features"]) and len(g["highlightEn"]) <= 80 and all(len(f) <= 38 for f in g["featuresEn"])
json.dump(g, open(R + "/game.json", "w"), ensure_ascii=False, indent=2)
json.dump(dict(id="NBSS", name="NANABOSHI SESSION", platform="NES", gameIds=[crc], dataPoints=pts), open(R + "/profile.json", "w"), ensure_ascii=False, indent=1); print("CRC32", crc, "data.js", os.path.getsize(R + "/theme/data.js"))
