"""アプリ（android/）に入れるものを組み立てる．
  python3 tools/pack_app.py            … dist/app/packs/（配布してよいもの：下画面のプログラムと番地の表．原作由来の素材は入れない）"""
import json, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, romkind, usver
R = gamelib.ROOT; APP = os.path.join(R, "dist", "app")


def originals(top="originals"):
    """同梱する作品のフォルダ名．originals＝自作，guests＝再配布が許されたほかの作者の作品"""
    out = []
    for d in sorted(os.listdir(os.path.join(R, top))) if os.path.isdir(os.path.join(R, top)) else []:
        j = os.path.join(R, top, d, "game.json")
        try: ok = os.path.exists(os.path.join(R, top, d, json.load(open(j))["rom"]))      # 作りかけ（ROM がまだ無い）は入れない
        except (OSError, ValueError, KeyError): ok = False
        if ok: out.append(d)
    return out


def material(path):
    """素材づくりの版に使う中身．tools/ の [multi] の印の間（スーパーファミコン・ゲームボーイの分）を除く＝ファミコンの素材を，機種を足しただけで作り直させない"""
    return re.sub(rb"^[ \t]*# \[multi\].*?# \[/multi\]\n", b"", open(path, "rb").read(), flags=re.S | re.M)


CAV = json.load(open(os.path.join(R, "docs", "caveats.json"), encoding="utf-8"))      # 「まだできないこと」．game.json に書くと素材の作り直しが起きるので，文だけを分けてある
BLURB = json.load(open(os.path.join(R, "docs", "blurb.json"), encoding="utf-8"))      # 紹介の画面に入りきらない長い説明の，短い版（node web/test/appfit.cjs で測る）


def entry(d, gid, st, original=False):
    g = {**CAV.get(gid, {}), **json.load(open(os.path.join(d, "game.json")))}; e = {"id": gid, "title": g["title"], "crc": [g["crc"].upper()] if g.get("crc") else [], "original": original}
    for k in ("highlight", "features", "caveats", "caveatsEn", "writes", "kana", "kind", "titleEn", "highlightEn", "featuresEn", "guest", "author", "creditJa", "creditEn", "warnJa", "warnEn", "nc", "map", "panelFeatures", "panelFeaturesEn"):
        if k in st: e[k] = st[k]
        elif k in g: e[k] = g[k]
    e.update(BLURB.get(gid, {}))
    if g.get("system", "fc") != "fc": e["system"] = g["system"]
    prof, th = os.path.join(d, "profile.json"), os.path.join(d, "theme")
    e["theme"] = os.path.exists(prof) and os.path.exists(os.path.join(th, "app.js"))
    assert e["theme"] or not os.path.exists(os.path.join(th, "index.html")), gid + "：下画面の本体は theme/app.js という名前にする（ほかの名前だと，汎用の画面になってしまう）"
    if e["theme"]:
        p = json.load(open(prof)); e["crc"] += sorted({c.upper() for c in p.get("gameIds", [])} - set(e["crc"]))      # 先頭は game.json の ROM（2つの指紋の ROM を両方持っている人には，こちらを使う）
        e["points"] = [[q["id"], int(q["addresses"]["default"], 16), q["size"], q["type"]] for q in p["dataPoints"] + p.get("extPoints", [])]
        t = json.load(open(os.path.join(th, "theme.json"))) if os.path.exists(os.path.join(th, "theme.json")) else {}
        if "interval" in t: e["interval"] = t["interval"]
        dst = os.path.join(APP, "packs", gid); shutil.copytree(th, dst, ignore=shutil.ignore_patterns("__pycache__", "theme.json", ".DS_Store")); shutil.copy(os.path.join(R, "lib", "ds.js"), dst)
        if 'src="vram.js"' in open(os.path.join(dst, "index.html"), encoding="utf-8").read(): shutil.copy(os.path.join(R, "lib", "vram.js"), dst)
    e["builds"] = e["theme"] and not original and os.path.exists(os.path.join(d, "build.py"))
    if e["builds"]:      # 素材づくりの版：そのゲームの素材を左右するものだけの指紋（変わったゲームだけ，端末で作り直す）
        import glob, hashlib
        h = hashlib.sha1(); fs = [f for f in sorted(glob.glob(os.path.join(d, "*.py")) + [os.path.join(d, "game.json")]) if not re.match(r"(shots|verify|test_|ext_test|e2e)", os.path.basename(f))]
        if re.search(r"app\.js|theme/|\.js", open(os.path.join(d, "build.py")).read()): fs += sorted(glob.glob(os.path.join(th, "*.js")))      # build がプログラム自体を組み立てるゲーム
        for f in fs: h.update(material(f))
        for x in ("nesrun.py", "gamelib.py", "build.py"): h.update(material(os.path.join(R, "tools", x)))
        if "system" in e: h.update(open(os.path.join(R, "tools", "retro.py"), "rb").read())
        e["build"] = h.hexdigest()[:12]
    if e["builds"]: e["steps"] = g.get("steps", []); e["frames"] = g.get("frames", 0); e["rom"] = g["rom"]; e["dist"] = "%s_%s" % (g["profileId"], g["themeId"])
    return e, g



def variants(e, gid, out):
    """同じ本の別の版（米国版＝us.json，日本版の 1.0・Rev 1 など＝alt.json）の ROM 用の1本ずつを，基準の版の組み立て済みの1本 e から作る（下画面のプログラムは同じ物の写し．頭に版の印を付ける）"""
    import hashlib
    d = os.path.join(R, "games", gid); games = os.path.join(R, "games"); out_ = []; top, alts = usver.versions(games, gid)
    if not e["theme"]: return []
    src = re.sub(r", tag=(US|tag)(?=\))", "", material(os.path.join(R, "tools", "usver.py")).decode())      # 米国版の素材の版を，usver.py に別の版の部品を足す前と同じに保つ
    if alts: e["vers"] = [[x["label"], x["labelEn"]] for x in [top] + alts]      # 動く版の名前（紹介の画面に出す）
    for us in [x for x in (usver.load(games, gid), *alts) if x]:
        assert re.fullmatch(r"[a-z0-9]+", us["tag"]), gid; v = json.loads(json.dumps(e)); vid = "%s_%s" % (gid, us["tag"]); p = usver.profile(json.load(open(os.path.join(d, "profile.json"), encoding="utf-8")), us); alt = us in alts
        v.update(id=vid, base=gid, tag=us["tag"], crc=[us["crc"]], title=us.get("title") or e["title"] + "（%s）" % (us["label"] if alt else "米国版"), titleEn=(us.get("titleEn") or e.get("titleEn", "") and "%s (%s)" % (e["titleEn"], us["labelEn"])) if alt else us["titleEn"] + " (US)", points=[[q["id"], int(q["addresses"]["default"], 16), q["size"], q["type"]] for q in p["dataPoints"] + p.get("extPoints", [])])
        if alt: v["ver"] = [us["label"], us["labelEn"]]
        else: v.pop("vers", None)
        for k in ("caveats", "caveatsEn"):
            if us.get(k): v[k] = us[k] + v.get(k, [])
        if e.get("builds"): v["build"] = hashlib.sha1((e["build"] + json.dumps(us, sort_keys=True) + src).encode()).hexdigest()[:12]
        dst = os.path.join(out, "packs", vid); shutil.copytree(os.path.join(out, "packs", gid), dst); q = os.path.join(dst, "ds.js"); s = open(q, encoding="utf-8").read(); open(q, "w", encoding="utf-8").write(usver.DS_HEAD % us["tag"] + s); out_.append(v)
    return out_


def check_crc(ix):
    """同じ ROM を2本が名乗ると，アプリの台帳では後の1本だけに登録され，もう1本が「未登録」になる．組み立ての時点で止める"""
    by = {}
    for e in ix:
        for c in e["crc"]: by.setdefault(c, []).append(e["id"])
    bad = {c: v for c, v in by.items() if len(v) > 1}
    if bad: sys.exit("同じ CRC を複数のゲームが名乗っている：%s" % bad)


def main():
    shutil.rmtree(APP, ignore_errors=True); os.makedirs(os.path.join(APP, "packs")); st = {s["id"]: s for s in json.load(open(os.path.join(R, "docs", "status.json")))}
    os.makedirs(os.path.join(APP, "ui")); shutil.copy(os.path.join(R, "lib", "automap", "automap.js"), os.path.join(APP, "ui"))      # 自動地図の下画面
    ix = []
    apart = []      # 自作のうち，フタガメン（GPLv3）とは条件の違う別の作品
    for gid in originals():
        d = gid; gid = json.load(open(os.path.join(R, "originals", d, "game.json")))["id"]
        e, g = entry(os.path.join(R, "originals", d), gid, {}, True); ix.append(e); os.makedirs(os.path.join(APP, "roms"), exist_ok=True)
        rom = os.path.join(R, "originals", d, g["rom"]); shutil.copy(rom, os.path.join(APP, "roms", gid + (".nes" if g.get("system", "fc") == "fc" else "." + g["system"]))); rb = open(rom, "rb").read()
        assert g.get("system", "fc") == "fc" or romkind.allowed(rb) and romkind.crc(rb, g["system"]) == g["crc"] and e["crc"] == [g["crc"]], gid + "：ROM と game.json・profile.json の版が違う"
        if g.get("creditLong"): apart.append((os.path.join(R, "originals", d), g))
    more = ["\n\n\nほかの作者の作品 / Games by other authors\n別々の作品を，それぞれの条件のまま，並べて収録しています．非営利の条件の作品は，有料で配るときは外してください．\nSeparate works, included unchanged under their own licenses. Remove the non-commercial ones if you charge money.\n"]
    for d in originals("guests"):      # ほかの作者の作品：1バイトも変えず，条件の全文も一緒に入れる
        p = os.path.join(R, "guests", d); gid = json.load(open(os.path.join(p, "game.json")))["id"]; e, g = entry(p, gid, {}); ix.append(e); rom = os.path.join(p, g["rom"]); rb = open(rom, "rb").read(); s = g.get("system", "fc"); assert romkind.crc(rb, "all") == g["crc"], gid; e["crc"] = [romkind.crc(rb, s)]      # guests の crc はファイル全体．アプリは，ファミコンだけ見出し 16 バイトを除いた中身の指紋
        assert s == "fc" and romkind.kind(rb) == "nes" or romkind.allowed(rb), gid + "：同梱を許した ROM ではない（tools/romkind.py の ALLOW）"
        os.makedirs(os.path.join(APP, "roms"), exist_ok=True)
        assert g.get("guest") and g.get("creditJa") and g.get("creditEn"), gid; shutil.copy(rom, os.path.join(APP, "roms", gid + (".nes" if s == "fc" else "." + s)))
        more.append("\n\n" + "=" * 60 + "\n%s\n%s\n%s\n%s\n%s\n" % (g["titleEn"], g["creditLong"], g["creditLongEn"], g.get("homeUrl", ""), "変更なしで収録 / Included unchanged"))
        for f in sorted(os.listdir(p)):      # 条件の全文．GPLv3 の本文はアプリの分と同じなので，1つにまとめる
            if not f.startswith(("LICENSE", "SOURCE", "THIRD-PARTY")): continue
            x = open(os.path.join(p, f), encoding="utf-8").read(); more.append("\n---- %s ----\n" % f + ("（GNU GPL version 3．全文は，このページの上のほうにあります / full text: see above）\n" if re.search(r"GNU GENERAL PUBLIC LICENSE\s+Version 3", x[:400]) else x))
    if apart: more.append("\n\n\n条件の違う自作の作品 / Original works under separate terms\n")
    for p, g in apart: more.append("\n\n" + "=" * 60 + "\n%s\n\n%s" % (g["titleEn"], open(os.path.join(p, "LICENSE"), encoding="utf-8").read()))
    open(os.path.join(APP, "guests.txt"), "w", encoding="utf-8").write("".join(more))
    for gid in gamelib.games():
        e, g = entry(os.path.join(R, "games", gid), gid, st.get(gid, {})); ix.append(e); ix += variants(e, gid, APP)
    # 端末の中へ広げるスクリプト一式の指紋（1つでも変われば広げ直す．素材を作り直すかどうかは，ゲームごとの build で決まる）
    import glob, hashlib
    h = hashlib.sha1()
    for p in sorted(glob.glob(os.path.join(R, "games", "*", "*.py")) + glob.glob(os.path.join(R, "games", "*", "*.json")) + glob.glob(os.path.join(R, "games", "*", "theme", "**", "*"), recursive=True) + [os.path.join(R, "lib", "ds.js")] + [os.path.join(R, "tools", x) for x in ("nesrun.py", "retro.py", "gamelib.py", "build.py", "usver.py")]):
        if os.path.isfile(p): h.update(os.path.relpath(p, R).encode()); h.update(open(p, "rb").read())
    open(os.path.join(APP, "packs", "version.txt"), "w").write(h.hexdigest()[:12])
    check_crc(ix)
    json.dump(ix, open(os.path.join(APP, "packs", "index.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("対応 %d 本（下画面あり %d）" % (len(ix), sum(e["theme"] for e in ix)))


if __name__ == "__main__":
    main()
