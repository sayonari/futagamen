"""素材づくりに要る .py と小物だけを packs/scripts.json（{場所: 中身}）にまとめ，一覧 packs/builds.json を作る．
  python3 web/builder/tools/pack.py
スクリプトは注釈と説明文を落として入れる（元の形は games/ にある）．
入れるもの：build.py と game.json の steps から，読み込みをたどって届く物だけ．ROM 由来の物・手元のパス・試験用の物は入れない（最後に検査する）．"""
import ast, json, os, re, sys, tempfile, zlib
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = os.path.dirname(os.path.dirname(HERE)); OUT = os.path.join(HERE, "packs")
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(R, "tools"))
import gamelib, pack_app
BAD = [("別の場所", r"/Applications/")] + next(ast.literal_eval(n.value) for n in ast.parse(open(os.path.join(R, "tools", "publish.py"), encoding="utf-8").read()).body if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") == "PRIVATE")      # 公開の検査（tools/publish.py）と同じ表


def read(*p): return open(os.path.join(R, *p), encoding="utf-8").read()


def needs(gid, steps):
    """build.py と手順から，同じフォルダの .py をたどる（import と，文字列で名前を挙げて読む物の両方）"""
    d = os.path.join("games", gid); have = {f[:-3] for f in os.listdir(os.path.join(R, d)) if f.endswith(".py")}; todo = ["build"] + [s.split()[0][:-3] for s in steps]; seen = []
    while todo:
        m = todo.pop()
        if m in seen or m == "e2elib" and seen.append(m): continue
        if m not in seen: seen.append(m)
        if m == "e2elib": continue
        for n in ast.walk(ast.parse(read(d, m + ".py"))):
            if isinstance(n, ast.Import): c = [a.name for a in n.names]
            elif isinstance(n, ast.ImportFrom): c = [n.module or ""]
            elif isinstance(n, ast.Constant) and isinstance(n.value, str) and (n.value.endswith(".py") or m == "build" and n.value in ("wg", "wgdata")): c = [n.value.removesuffix(".py")]
            else: continue
            todo += [x for x in c if x in have]
    return seen


def borrow(gid, mods):
    """部品を借りているゲーム（スクリプトの中に名前が出てくる，ほかのゲーム）と，写し（リンク）の元"""
    d = os.path.join(R, "games", gid); out = []
    for m in mods:
        for n in ast.walk(ast.parse(read("games", gid, m + ".py"))):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and n.value != gid and os.path.exists(os.path.join(R, "games", n.value, "game.json")) and "/" not in n.value and n.value and gamelib.game(n.value).get("system", "fc") != "fc": out.append(n.value)
        o = os.path.basename(os.path.dirname(os.path.realpath(os.path.join(d, m + ".py"))))
        if o != gid: out.append(o)
    return sorted(set(out))


def e2elib(src):
    """rockman3〜6 の部品が使うのは nes_at だけ．残り（Chrome を起こす試験の台）は落とす"""
    t = ast.parse(src); f = next(n for n in t.body if isinstance(n, ast.FunctionDef) and n.name == "nes_at")
    return "import os, pickle\nfrom nesrun import Nes, ROOT\n_NES = None\n\n\n" + ast.get_source_segment(src, f) + "\n"


def slim(src):
    """注釈と説明文（docstring）を落とす．動きは変わらない"""
    t = ast.parse(src)
    for n in ast.walk(t):
        if isinstance(n, (ast.Module, ast.FunctionDef, ast.ClassDef)) and n.body and isinstance(n.body[0], ast.Expr) and isinstance(n.body[0].value, ast.Constant) and isinstance(n.body[0].value.value, str): n.body = n.body[1:] or [ast.Pass()]
    return ast.unparse(t) + "\n"


def main():
    pack_app.APP = tempfile.mkdtemp(); os.makedirs(os.path.join(pack_app.APP, "packs")); st = {s["id"]: s for s in json.load(open(os.path.join(R, "docs", "status.json")))}      # entry() の写し先を一時フォルダへ
    z = {"tools/gamelib.py": read("tools", "gamelib.py"), "tools/build.py": pack_app.material(os.path.join(R, "tools", "build.py")).decode(), "tools/retro.py": read("tools", "retro.py"), "tools/usver.py": read("tools", "usver.py"), "tools/nesrun.py": open(os.path.join(HERE, "py", "nesrun.py"), encoding="utf-8").read(), "tools/webctypes.py": open(os.path.join(HERE, "py", "webctypes.py"), encoding="utf-8").read(), "lib/ds.js": ""}      # ds.js は素材ではないので空でよい
    ix = {}
    for gid in gamelib.games():
        d = os.path.join(R, "games", gid); e, g = pack_app.entry(d, gid, st.get(gid, {}))
        if not e["builds"]: continue
        ix[gid] = {"title": e["title"], "crc": g["crc"].upper(), "build": e["build"], "steps": e["steps"] or [], "frames": e["frames"] or 0, "rom": e["rom"], "dist": e["dist"], **({"sys": e["system"]} if "system" in e else {})}
        mods = needs(gid, ix[gid]["steps"]); lend = borrow(gid, mods) if "system" in e else []
        if lend: ix[gid]["lend"] = lend
        for m in mods:
            s = read("games", gid, m + ".py"); z["games/%s/%s.py" % (gid, m)] = e2elib(s) if m == "e2elib" else s
        for v in pack_app.variants(e, gid, pack_app.APP): ix[v["id"]] = {**ix[gid], "title": v["title"], "crc": v["crc"][0], "build": v["build"], "base": gid, "tag": v["tag"]}
        for f in ("game.json", "profile.json", "us.json", "alt.json") + tuple(sorted(f for f in os.listdir(os.path.join(R, "games", gid)) if f.endswith(".json") and f not in ("game.json", "profile.json", "us.json", "alt.json", "status_entry.json") and any(f in open(os.path.join(R, "games", gid, q), encoding="utf-8").read() for q in os.listdir(os.path.join(R, "games", gid)) if q.endswith(".py")))):      # .py が名前を書いている小物は全部（入れ忘れると，端末では動くのにブラウザでは止まる）
            if os.path.exists(os.path.join(d, f)): z["games/%s/%s" % (gid, f)] = read("games", gid, f)
        lits = {n.value for n in ast.walk(ast.parse(read("games", gid, "build.py"))) if isinstance(n, ast.Constant) and isinstance(n.value, str)}
        for f in os.listdir(os.path.join(d, "theme")):                # build がプログラム自体を読んで書きかえるゲーム（ninjaryu2）だけ，その js も
            if f.endswith(".js") and f in lits: z["games/%s/theme/%s" % (gid, f)] = read("games", gid, "theme", f)
    for n in z:
        if n.endswith(".py"): z[n] = slim(z[n])
    for n, s in z.items():
        for k, pat in BAD: m = re.search(pat, s); assert not m, "入れてはいけない物（%s）: %s … %s" % (k, n, m.group())
        assert not re.search(r"(^|/)(shots|verify|test_|ext_test|e2e(?!lib)|probe)", n), n
    os.makedirs(OUT, exist_ok=True); b = json.dumps(dict(sorted(z.items())), ensure_ascii=False, separators=(",", ":")).encode(); open(os.path.join(OUT, "scripts.json"), "wb").write(b)
    json.dump(ix, open(os.path.join(OUT, "builds.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("%d 本，%d ファイル，scripts.json %.0fKB（圧縮すると %.0fKB），builds.json %.0fKB" % (len(ix), len(z), len(b) / 1e3, len(zlib.compress(b, 9)) / 1e3, os.path.getsize(os.path.join(OUT, "builds.json")) / 1e3))
    print("プログラムも入れたゲーム:", sorted({n.split("/")[1] for n in z if "/theme/" in n}))


if __name__ == "__main__": main()
