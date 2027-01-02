"""ブラウザ版で公開する一式を .cache/web/ に書き出す（中身をそのまま GitHub Pages の play/ に置けばよい）．
  python3 web/build.py [--source https://…（ソースの場所）] [--out 書き出し先]
入れるもの：画面（web/src），下画面のプログラム（packs/），共通の画面の部品（ui/），コア（core/mesen.js・wasm），自作ゲームの ROM と絵，あれば素材づくり（builder/）
入れないもの：市販ソフトの ROM，ROM から取り出した絵・表，手元のパスや名前．最後に全ファイルを調べ，1つでもあれば終了コード 1 で止まる
要：先に core/build_web.sh，python3，node（自作ゲームの見出し絵を撮る）"""
import ast, glob, hashlib, json, os, re, shutil, subprocess, sys, time, zipfile, zlib
W = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(W); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib, pack_app, romkind, usver
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OUT = os.path.abspath(arg("--out", os.path.join(R, ".cache", "web"))); SOURCE = arg("--source", "https://github.com/sayonari/futagamen"); LINK = '<script src="../../link.js"></script>'
UI = ("ui.css", "ui.js", "text.js", "catalog.js", "any.html", "sys.html")


def rules():
    """公開用の言い換え（tools/publish.py の COMMON と HERE）を，動かさずに読み取る"""
    t = ast.parse(open(os.path.join(R, "tools", "publish.py"), encoding="utf-8").read()); got = {}
    for n in t.body:
        if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and n.targets[0].id in ("COMMON", "PRIVATE"): got[n.targets[0].id] = ast.literal_eval(n.value)
        if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and n.targets[0].id == "HERE":
            got["HERE"] = {}
            for k, v in zip(n.value.keys, n.value.values):
                try: got["HERE"][k.value] = ast.literal_eval(v)
                except ValueError: pass
    return got


def main():
    core = os.path.join(R, ".cache", "core", "web")
    miss = [f for f in ("mesen.wasm", "sfc.wasm", "gb.wasm") if not os.path.exists(os.path.join(core, f))]
    if miss: sys.exit("先に core/build_web.sh と core/build_web2.sh を実行してください（無い：%s）" % " ".join(miss))
    if os.path.exists(OUT):      # 前に書き出した物は消さず，名前を変えて残す（要らなくなったら手で捨てる）
        old = "%s-old-%s" % (OUT, time.strftime("%Y%m%d-%H%M%S")); os.rename(OUT, old); print("  前の版は残した：" + old)
    rl = rules(); os.makedirs(os.path.join(OUT, "packs")); st = {s["id"]: s for s in json.load(open(os.path.join(R, "docs", "status.json"), encoding="utf-8"))}
    for f in os.listdir(os.path.join(W, "src")):
        if f != "sw.js" and not f.startswith("."): shutil.copy(os.path.join(W, "src", f), OUT)
    # 下画面のプログラムと対応表：pack_app.py と同じ関数で作る（書き出し先だけ替える）
    pack_app.APP = OUT; ix = []; own = []; os.makedirs(os.path.join(OUT, "roms")); os.makedirs(os.path.join(OUT, "shots"))
    sysof = {}; guests = []; apart = []; found = [(False, os.path.join(R, "originals", d)) for d in pack_app.originals()]; gd = arg("--guests", os.path.join(R, "guests"))
    for d in sorted(os.listdir(gd)) if os.path.isdir(gd) else []:      # ほかの作者の作品（許諾のある物だけが置かれる）
        try: json.load(open(os.path.join(gd, d, "game.json"), encoding="utf-8"))["rom"]; found.append((True, os.path.join(gd, d)))
        except (OSError, ValueError, KeyError): continue
    for guest, p in found:
        d = os.path.basename(p); g = json.load(open(os.path.join(p, "game.json"), encoding="utf-8")); gid = g["id"]
        if guest:
            miss = [k for k in ("author", "license") if not g.get(k)] + ([] if os.path.exists(os.path.join(p, g["rom"])) else ["ROM"]) + ([] if os.path.exists(os.path.join(p, "LICENSE")) or g.get("licenseUrl") else ["LICENSE"])
            if miss: print("  そろっていないので入れない：guests/%s（%s）" % (d, "，".join(miss))); continue
        elif not (os.path.exists(os.path.join(p, "theme", "index.html")) and os.path.exists(os.path.join(p, "profile.json"))): print("  作りかけなので入れない：" + d); continue
        e, _ = pack_app.entry(p, gid, {}, True)
        if guest: guests.append(gid); e["original"] = False; e["guest"] = True
        if not guest and g.get("creditLong"): apart.append(gid)      # 自作でも，条件を別に書いてある物は，ほかの作者の作品と同じ形で見せる
        if guest or gid in apart:
            e["credit"] = {k: g[k] for k in ("author", "creditJa", "creditEn", "creditLong", "creditLongEn", "license", "licenseUrl", "homeUrl", "sourceUrl", "nc", "nd", "warnJa", "warnEn", "version") if g.get(k)}
            tx = [f for f in list(dict.fromkeys(g.get("licenseFiles", []) + sorted(os.listdir(p)))) if os.path.isfile(os.path.join(p, f)) and (f in g.get("licenseFiles", []) or f.upper().startswith(("LICENSE", "SOURCE")))]      # 条件の全文とソースの案内は，一緒に入れて画面から開けるようにする
            for f in tx: os.makedirs(os.path.join(OUT, "credits", gid), exist_ok=True); shutil.copy(os.path.join(p, f), os.path.join(OUT, "credits", gid, f))
            if tx: e["credit"]["texts"] = tx
        rom = open(os.path.join(p, g["rom"]), "rb").read(); y = g.get("system", "fc"); e["crc"] = [romkind.crc(rom, y)]; ix.append(e); own.append(gid); f = gid + (".nes" if y == "fc" else "." + y); sysof[gid] = f; open(os.path.join(OUT, "roms", f), "wb").write(rom)
    taken = {c for e in ix for c in e["crc"]} | set(own)
    for gid in gamelib.games():
        gc = json.load(open(os.path.join(R, "games", gid, "game.json"), encoding="utf-8")).get("crc", "").upper()
        if gid in taken or gc in taken: continue      # 同梱した作品と同じ物は，2つ並べない
        e, g = pack_app.entry(os.path.join(R, "games", gid), gid, st.get(gid, {})); e["caveats"] = [c for c in e.get("caveats", []) if "NOTES.md" not in c and "app.js" not in c]
        if "rom" in e: e["rom"] = gid + "." + e.get("system", "nes")
        ix.append(e); ix += pack_app.variants(e, gid, OUT)
    src = {gid + t: "games/%s/theme/" % gid for gid in gamelib.games() for t in ["", *("_" + x for x in usver.tags(os.path.join(R, "games"), gid))]}
    for d, _, fs in os.walk(os.path.join(OUT, "packs")):
        for f in fs:
            p = os.path.join(d, f); rel = os.path.relpath(p, os.path.join(OUT, "packs")); gid, _, q = rel.partition(os.sep)
            if not re.search(r"\.(js|css|html|json)$", f): continue
            s = open(p, encoding="utf-8").read(); t = s
            for a, c in rl["HERE"].get(src.get(gid, "") + q, []): t = re.sub(a, c, t)
            for a, c in rl["COMMON"] if gid not in apart else []: t = re.sub(a, c, t)      # 原作の文章が入っている物は，言い換えない
            if f == "index.html" and q == f:
                if LINK not in t: t = re.sub(r"<script", lambda m: LINK + m[0], t, count=1)      # いちばん先のプログラムより前
            if t != s: open(p, "w", encoding="utf-8").write(t)
    json.dump(ix, open(os.path.join(OUT, "packs", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # 共通の部品
    os.makedirs(os.path.join(OUT, "ui")); a = os.path.join(R, "android", "app", "src", "main", "assets")
    for f in UI: shutil.copy(os.path.join(a, "ui", f), os.path.join(OUT, "ui"))
    shutil.copy(os.path.join(R, "lib", "automap", "automap.js"), os.path.join(OUT, "ui")); 
    for f in ("any.html", "sys.html"): p = os.path.join(OUT, "ui", f); s = open(p, encoding="utf-8").read(); open(p, "w", encoding="utf-8").write(re.sub(r"(<head[^>]*>)", r'\1<script src="../link.js"></script>', s, count=1))
    shutil.copytree(core, os.path.join(OUT, "core"), ignore=shutil.ignore_patterns(".*")); open(os.path.join(OUT, "licenses.txt"), "w", encoding="utf-8").write(licenses(open(os.path.join(a, "licenses.txt"), encoding="utf-8").read()))
    builder(ix)
    # 自作ゲームの見出し絵（自分たちの絵なので入れてよい）
    noshot = {e["id"] for e in ix if e.get("credit", {}).get("nd")}      # 改変禁止の作品は，切り抜いた絵も飾りに使わない（折り紙の模様を出す）
    for gid in [x for x in own if x not in noshot]: subprocess.run(["node", os.path.join(W, "test", "shot_core.cjs"), os.path.join(OUT, "roms", sysof[gid]), os.path.join(OUT, "shots", gid + ".png"), gid], check=True)
    json.dump({"source": SOURCE, "builder": os.path.isdir(os.path.join(OUT, "builder"))}, open(os.path.join(OUT, "about.json"), "w"))
    # 全ファイルの指紋 → Service Worker
    files = {}
    for d, _, fs in os.walk(OUT):
        for f in fs: p = os.path.join(d, f); files[os.path.relpath(p, OUT).replace(os.sep, "/")] = hashlib.sha256(open(p, "rb").read()).hexdigest()[:16]
    ver = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()[:12]; p = os.path.join(OUT, "index.html"); s = open(p, encoding="utf-8").read().replace("@VER@", ver); open(p, "w", encoding="utf-8").write(s); files["index.html"] = hashlib.sha256(s.encode()).hexdigest()[:16]      # 画面にも版を書いておき，係の版と違えば読み直す
    heavy = ["roms/" + sysof[g] for g in own if os.path.getsize(os.path.join(OUT, "roms", sysof[g])) > 2 << 20]; late = tuple(heavy + ["packs/%s/" % g for g in own if "roms/" + sysof[g] in heavy])      # 大きな物は，はじめに読まない（手の空いたとき，または遊ぶときに読む）
    first = [p for p in sorted(files) if not p.startswith(late or ("//",)) and ("/" not in p or p.startswith(("ui/", "core/", "shots/", "roms/", "packs/index.json")) or any(p.startswith("packs/%s/" % g) for g in own))]
    s = open(os.path.join(W, "src", "sw.js"), encoding="utf-8").read().replace("@VER@", ver).replace("/*FILES*/{}", json.dumps(files, separators=(",", ":"), sort_keys=True)).replace("/*CORE*/[]", json.dumps(first, separators=(",", ":"))); open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(s)
    ng = []
    for f in sorted(glob.glob(os.path.join(OUT, "*.js")) + glob.glob(os.path.join(OUT, "builder", "*.js"))):      # 文法の誤り
        b = open(f, "rb").read(); r = subprocess.run(["node", "--check", "--input-type=" + ("module" if re.search(rb"^(import|export) ", b, re.M) else "commonjs"), "-"], input=b, capture_output=True)
        if r.returncode: ng.append("文法の誤り：%s  %s" % (os.path.basename(f), r.stderr.decode().strip().split("\n")[-3:]))
    ng += check(own, guests, rl, apart); size = lambda q: sum(os.path.getsize(os.path.join(OUT, p)) for p in q) / 1e6
    print("書き出し %d 個，%.1f MB（はじめに読む分 %.1f MB，素材づくり %.1f MB）版 %s → %s\nゲーム %d 本（自作 %d）" % (len(files) + 1, size(files), size(first), size([p for p in files if p.startswith("builder/")]), ver, OUT, len(ix), len(own)))
    print("検査：" + ("合格" if not ng else "不合格 %d 件" % len(ng))); [print("  × " + x) for x in ng[:60]]; sys.exit(1 if ng else 0)


def builder(ix):
    """素材づくり（web/builder/）を写す．部品が足りないときは入れない（共通の下画面だけの版になる）"""
    b = os.path.join(W, "builder"); bj = os.path.join(b, "packs", "builds.json")
    if not os.path.exists(os.path.join(b, "index.js")) or not os.path.exists(os.path.join(b, "vendor", "pyodide", "pyodide.asm.wasm")): print("  素材づくりは入れない（web/builder/vendor が無い．web/builder/tools/fetch_pyodide.py）"); return
    want = {e["id"]: e["build"] for e in ix if e.get("builds")}; same = lambda: os.path.exists(bj) and {k: v["build"] for k, v in json.load(open(bj, encoding="utf-8")).items()} == want
    subprocess.run([sys.executable, os.path.join(b, "tools", "pack.py")], check=True)      # 毎回作る（版の印が同じでも，入れる部品の決まりが変わっていることがある）
    if not same(): print("  注意：素材づくりの一覧（builds.json）と packs/index.json の版の印が合わない")
    shutil.copytree(b, os.path.join(OUT, "builder"), ignore=shutil.ignore_patterns("tools", "test", "*.md", "__pycache__", ".*", "index.html"))


def licenses(s):
    """Android 版の licenses.txt から，ブラウザ版に入っている物だけを選び，ブラウザ版だけの物（Emscripten ほか）を足す"""
    part = re.split(r"\n={60,}\n([^\n]+)\n={60,}\n", s); sec = dict(zip(part[1::2], part[2::2])); drop = ("Chaquopy", "Python 3", "Software included in Python", "OpenSSL", "SQLite", "bzip2", "XZ Utils", "CA certificates", "NumPy", "OpenBLAS", "libgfortran", "Pillow", "libjpeg", "FreeType", "libc++")
    keep = [(k, v.strip("\n")) for k, v in sec.items() if not k.startswith(drop)]; tail = [x for x in keep if x[0].startswith(("Mozilla Public", "GNU"))]; head = [x for x in keep if x not in tail]
    if not any(k.startswith("Mesen") for k, _ in head) or len(tail) < 3: sys.exit("licenses.txt の形が変わった（licenses() を見直す）")
    em = max(glob.glob("/opt/homebrew/Cellar/emscripten/*/libexec") + glob.glob("/usr/local/Cellar/emscripten/*/libexec") + [os.environ.get("EMSDK_LIBEXEC", "")]); add = []
    for name, f in (("Emscripten", "LICENSE"), ("musl", "system/lib/libc/musl/COPYRIGHT"), ("libc++ / libc++abi (LLVM)", "system/lib/libcxx/LICENSE.TXT")):
        if not os.path.exists(os.path.join(em, f)): sys.exit("ライセンスの文が見つからない：" + os.path.join(em, f))
        add.append((name, open(os.path.join(em, f), encoding="utf-8").read().strip("\n")))
    al = head + add + tail; top = """フタガメン（Futagamen） ブラウザ版 ― ライセンス / Licenses

Copyright (C) 2026 大学教員 西村良太／さよなりω（Ryota Nishimura / Sayonari ω）

このソフトはフリーソフトウェアです．Free Software Foundation が発行した GNU 一般公衆利用許諾書（GPL）の第3版，またはそれ以降の版の条件で，再配布と改変ができます．無保証です．全文はこの文書の最後にあります．
ソース一式（Mesen，Supafaust，SameBoy への改変を含む）： %s
無料です．お金を求めることはありません．

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It comes with ABSOLUTELY NO WARRANTY. The full text is at the end of this document. It is free of charge.
Complete source code, including the changes made to Mesen, Supafaust and SameBoy: %s

市販のゲームの ROM や，そこから取り出した絵・音・文字は入っていません．任天堂，そのほかのゲーム会社とは関係ありません．作品名・製品名は各社の商標です．
No commercial game ROMs or assets taken from them are included. Not affiliated with Nintendo or any game publisher. Names are trademarks of their owners.

素材づくりに使う Pyodide（Python，NumPy，Pillow を含む）の条件は builder/vendor/pyodide/LICENSES.txt にあります．
Licenses of Pyodide (with Python, NumPy and Pillow) are in builder/vendor/pyodide/LICENSES.txt.

含まれるもの / Contents
""" % (SOURCE, SOURCE); bar = "=" * 72
    return top + "".join("%2d. %s\n" % (i + 1, k) for i, (k, _) in enumerate(al)) + "".join("\n\n%s\n%s\n%s\n%s\n" % (bar, k, bar, v) for k, v in al)


def check(own, guests, rl, apart=()):
    """市販ソフトに由来する物と，手元の情報が入っていないか"""
    ng = []; crcs = {}; have = set()
    for gid in gamelib.games(): crcs[json.load(open(os.path.join(R, "games", gid, "game.json"), encoding="utf-8")).get("crc", "").upper()] = gid; crcs.update((x["crc"], gid) for x in [*usver.versions(os.path.join(R, "games"), gid)[1], usver.load(os.path.join(R, "games"), gid)] if x)
    real = set(); mine = set()      # mine＝手元の市販 ROM のファイル全体（ファミコン以外）
    if os.path.isdir(os.path.join(R, "roms")):      # 手元の ROM の 16 バイト単位の絵（8x8）そのものが入っていないかは，絵のファイルを一切入れないことで守る
        for f in os.listdir(os.path.join(R, "roms")):
            if f.endswith(".nes"): b = open(os.path.join(R, "roms", f), "rb").read(); real.add(zlib.crc32(b[16:]))
        for f in glob.glob(os.path.join(R, "roms", "*", "*")):
            if os.path.isfile(f) and romkind.EXT.search(f): b = open(f, "rb").read(); romkind.allowed(b) or mine.update((zlib.crc32(b), zlib.crc32(b[512:])))
    for d, _, fs in os.walk(OUT):
        for f in fs:
            p = os.path.join(d, f); q = os.path.relpath(p, OUT).replace(os.sep, "/"); b = open(p, "rb").read(); have.add(q)
            if q.startswith("builder/vendor/"): continue      # Pyodide（ほかの人の配布物そのまま）
            if q == "builder/packs/scripts.zip":
                with zipfile.ZipFile(p) as z:
                    for n in z.namelist():
                        x = z.read(n); t = x.decode("utf-8", "replace")
                        if not re.search(r"\.(py|json|js|txt|html|css)$", n) or b"\0" in x: ng.append("素材づくりに，文字でない物：" + n)
                        for name, pat in rl["PRIVATE"]:
                            m = re.search(pat, t); m and name != "鍵・合言葉" and ng.append("%s：%s の %s  %s" % (name, q, n, m[0][:50]))
                continue
            if len(b) >= 0x8000 and any("%08X" % zlib.crc32(x) in crcs for x in (b, b[512:])): ng.append("市販ソフトの ROM：" + q)
            if (k := romkind.kind(b)) in ("gb", "sfc") or romkind.EXT.search(q) and k != "nes" or mine & {zlib.crc32(b), zlib.crc32(b[512:])}:      # ファミコン以外は，許した2本だけ（名前と中身の両方が合うこと）
                a = romkind.allowed(b)
                if not a or q != "roms/" + os.path.basename(a): ng.append("許していない ROM：" + q)
            elif k == "nes":
                c = zlib.crc32(b[16:])
                if q in ["roms/%s.nes" % g for g in guests]: pass
                elif q not in ["roms/%s.nes" % g for g in own] or c in real or "%08X" % c in crcs: ng.append("ROM らしいファイル：" + q)
            elif re.search(r"\.(png|jpg|gif|webp|wav|ogg|mp3|bin|sav|st|npy|zip|pkl)$", q) and not (q.startswith("shots/") or re.fullmatch(r"icon-[a-z0-9-]+\.png", q) or any(q.startswith("packs/%s/" % g) for g in own)): ng.append("素材らしいファイル：" + q)
            elif re.match(r"packs/(\w+)/assets/", q) and not any(q.startswith("packs/%s/" % g) for g in own): ng.append("素材らしいファイル：" + q)
            try: s = b.decode("utf-8") if b"\0" not in b else None
            except UnicodeDecodeError: s = None
            if s is None:
                if re.search(rb"/Users/|/home/[a-z]|nishimura", b, re.I): ng.append("手元の名前・パス：" + q)
                continue
            if q == "licenses.txt" or q in ("core/mesen.js", "core/sfc.js", "core/gb.js"): s2 = "" if q == "licenses.txt" else re.sub(r"/home/web_user", "", s)
            else: s2 = s.replace(SOURCE, "")
            if q == "packs/index.json": s2 = json.dumps([e for e in json.loads(s) if not e.get("guest") and not e.get("creditLong") and not e.get("credit")], ensure_ascii=False)      # ほかの作者の表示は，作者の書いたとおりに出す
            for name, pat in rl["PRIVATE"]:
                if name == "メールアドレス" and q in ("core/mesen.js", "core/sfc.js", "core/gb.js") or name == "氏名・アカウント" and q in ("credits.js", "ui/text.js") or q.startswith("credits/") or name in ("内輪の語", "氏名・アカウント") and q in ["packs/%s/%s" % (g, f) for g in apart for f in ("data.js", "honbun.js")]: continue      # 作者の表示は，そのための場所にだけ
                for m in re.finditer(pat, s2.replace("はるな先生", "")):      # ゲームの登場人物
                    if name == "鍵・合言葉": continue
                    ng.append("%s：%s:%d  %s" % (name, q, s2.count("\n", 0, m.start()) + 1, m[0][:50])); break
            if not q.startswith(("builder/", "credits/")) and q != "licenses.txt":
                for u in re.findall(r"""(?:src|href)=["'](https?:[^"']+)|(?:fetch|importScripts|import)\(\s*["'](https?:[^"']+)|@import[^;]*(https?:[^;]+)""", s): ng.append("外部の読み込み：%s  %s" % (q, "".join(u)[:60]))
            if q.endswith("index.html") and q.startswith("packs/") and "link.js" not in s: ng.append("link.js が無い：" + q)
    return ng


if __name__ == "__main__": main()
