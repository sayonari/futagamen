"""guests/ の中身を機械で確かめる．
  python3 guests/check.py        … 全作品．1つでも合わなければ終了コード 1
  python3 guests/check.py --nc   … 有料で配る人が外すべき作品の名前だけを出す"""
import json, os, re, sys, zlib
G = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(G, "..", "tools"))
import romkind
NEED = "id title titleEn rom crc guest author year kind kana highlight features highlightEn featuresEn creditJa creditEn creditLong license licenseUrl homeUrl sourceUrl commit changed map checked licenseFiles".split()
KINDS = {"act", "stg", "puz", "rpg", "adv", "spo", "fgt", "etc"}      # android/app/src/main/assets/ui/text.js と同じ
EMPTY_OK = {"commit"}      # 版の印が無く，どのコミットの物か分からない作品は空


def check(i):
    d, bad = os.path.join(G, i), []; g = json.load(open(os.path.join(d, "game.json"), encoding="utf-8"))
    bad += ["項目が無い：" + k for k in NEED if k not in g or g[k] in ("", None, []) and k not in EMPTY_OK]
    if bad: return g, bad
    if g["id"] != i: bad.append("id とフォルダの名前が違う")
    rom = os.path.join(d, g["rom"])
    if not os.path.exists(rom): bad.append("ROM が無い")
    else:
        b = open(rom, "rb").read(); c = "%08X" % zlib.crc32(b)
        if c != g["crc"]: bad.append("crc が違う：%s（正しくは %s）" % (c, g["crc"]))
        s = g.get("system", "fc"); k = romkind.kind(b)
        if k != {"fc": "nes"}.get(s, s): bad.append("機種が違う：system は %s，中身は %s" % (s, k))
        if s != "fc" and romkind.allowed(b) != "guests/%s/%s" % (i, g["rom"]): bad.append("tools/romkind.py の ALLOW に無い ROM")
        if s != "fc" and g.get("romSha1") != romkind.sha1(b): bad.append("romSha1 が違う")
    for x in os.listdir(d):      # 名前を変えて紛れた物も，中身で見つける
        q = os.path.join(d, x)
        if x != g["rom"] and os.path.isfile(q) and (romkind.EXT.search(x) or romkind.kind(open(q, "rb").read())): bad.append("game.json に無い ROM：" + x)
    if g["guest"] is not True or g["changed"] is not False: bad.append("guest は true，changed は false")
    if g["kind"] not in KINDS: bad.append("kind が既存の分類に無い：" + g["kind"])
    if g["map"] not in ("good", "ok", "none"): bad.append("map が good / ok / none でない")
    if len(g["highlight"]) > 28: bad.append("highlight が 28 字を越える")
    if len(g["features"]) > 5 or len(g["featuresEn"]) != len(g["features"]): bad.append("features の数")
    if len(g["creditJa"]) > 60 or len(g["creditEn"]) > 70: bad.append("credit が長い")
    for k in ("licenseUrl", "homeUrl", "sourceUrl"):
        if not g[k].startswith("https://"): bad.append(k + " が URL でない")
    if g["commit"] and not re.fullmatch("[0-9a-f]{40}", g["commit"]): bad.append("commit は 40 桁")
    for f in g["licenseFiles"]:
        if not os.path.exists(os.path.join(d, f)) or os.path.getsize(os.path.join(d, f)) < 200: bad.append("条件の文が無い：" + f)
    if not any(f.startswith("LICENSE") for f in g["licenseFiles"]): bad.append("LICENSE が無い")
    if "GPL" in g["license"] and not os.path.exists(os.path.join(d, "SOURCE.md")): bad.append("GPL なのに SOURCE.md が無い")
    if "-NC" in g["license"] and g.get("nc") is not True: bad.append("nc: true が無い")
    if "-ND" in g["license"] and g.get("nd") is not True: bad.append("nd: true が無い")
    if g.get("nc") and "非営利" not in g["creditJa"]: bad.append("creditJa に「非営利」が無い")
    for k in ("highlight", "features", "creditLong", "warnJa"):
        if re.search("[、。]", str(g.get(k, ""))): bad.append(k + " の句読点")
    return g, bad


def main():
    ids = sorted(x for x in os.listdir(G) if os.path.exists(os.path.join(G, x, "game.json")))
    if "--nc" in sys.argv: print("\n".join(i for i in ids if json.load(open(os.path.join(G, i, "game.json"), encoding="utf-8")).get("nc"))); return 0
    ng = 0; cred = {c["id"]: c for c in json.load(open(os.path.join(G, "credits.json"), encoding="utf-8"))}; md = open(os.path.join(G, "CREDITS.md"), encoding="utf-8").read(); crcs = {}
    for x in sorted(os.listdir(G)):
        if os.path.isdir(os.path.join(G, x)) and x not in ids and not x.startswith(("_", ".")): print("NG", x, "game.json が無い"); ng += 1
    for i in ids:
        g, bad = check(i)
        c = cred.get(i)
        if not c or any(c.get(k) != g.get(k) for k in ("crc", "license", "creditJa", "creditEn", "creditLong", "nc", "nd")): bad.append("credits.json と合わない")
        if g.get("titleEn", "?") not in md: bad.append("CREDITS.md に無い")
        if g.get("crc") in crcs: bad.append("同じ ROM が " + crcs[g["crc"]] + " にもある")
        crcs[g.get("crc")] = i; ng += bool(bad); print("NG" if bad else "OK", i, " / ".join(bad))
    for i in set(cred) - set(ids): print("NG", i, "credits.json にだけ残っている"); ng += 1
    print("%d 本中，合わない物 %d" % (len(ids), ng)); return 1 if ng else 0


if __name__ == "__main__": sys.exit(main())
