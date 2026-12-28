"""下画面の英語辞書（games/<id>/theme/en.js）の訳し漏れを調べる
  python3 tools/i18n.py list <id>    … app.js などに書かれた日本語の文（とくにコメントを除いた文字列）を一覧にする
  python3 tools/i18n.py check <id>…  … 辞書で訳せない文を数える（組み立てる文は {} や # の形で当たるかまでは見ない．実際に描かせて漏れを見るのは shot.py の ?lang=en）
  python3 tools/i18n.py all          … 全ゲームの訳し具合"""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
JP = re.compile(r"[぀-ヿ㐀-鿿]")


def strings(gid):
    d = os.path.join(gamelib.ROOT, "games", gid, "theme"); out = []
    for f in sorted(os.listdir(d)):
        if not f.endswith(".js") or f in ("en.js", "ds.js"): continue
        s = open(os.path.join(d, f), encoding="utf-8").read(); i = 0; n = len(s)
        while i < n:                                     # 文字列とコメントだけを見分ける簡単な読み取り
            c = s[i]
            if s.startswith("//", i): i = s.find("\n", i); i = n if i < 0 else i; continue
            if s.startswith("/*", i): i = s.find("*/", i) + 2; continue
            if c == "/" and re.search(r"[=(,:!&|?{};\n]\s*$", s[max(0, i - 20):i] or "\n"):
                m = re.compile(r"/(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+/[a-z]*").match(s, i)
                if m: i = m.end(); continue
            if c in "\"'`":
                j = i + 1
                while j < n and s[j] != c: j += 2 if s[j] == "\\" else 1
                t = s[i + 1:j]
                if JP.search(t): out.append(t.replace("\\n", "\n").replace('\\"', '"'))
                i = j + 1; continue
            i += 1
    return list(dict.fromkeys(out))


def dic(gid):
    p = os.path.join(gamelib.ROOT, "games", gid, "theme", "en.js")
    if not os.path.exists(p): return None
    r = subprocess.run(["node", "-e", "globalThis.window=globalThis;(0,eval)(require('fs').readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(window.DS_EN))", p], capture_output=True, text=True)
    if r.returncode: raise SystemExit(gid + " の en.js が壊れています: " + r.stderr[-300:])
    return json.loads(r.stdout)


def left(gid):
    d = dic(gid)
    if d is None: return None
    keys = " ".join(d)
    return [s for s in strings(gid) if re.sub(r"\d+", "#", s.strip()) not in d and s.strip() not in d and s.strip() not in keys]


if __name__ == "__main__":
    k = sys.argv[1]
    if k == "list": [print(json.dumps(s, ensure_ascii=False)) for s in strings(sys.argv[2])]
    elif k == "check":
        for g in sys.argv[2:]:
            l = left(g); print(g, "辞書なし" if l is None else "漏れ %d / %d" % (len(l), len(strings(g)))); [print("   ", json.dumps(x, ensure_ascii=False)) for x in (l or [])[:60]]
    else:
        for g in gamelib.games():
            if os.path.exists(os.path.join(gamelib.ROOT, "games", g, "theme", "app.js")): l = left(g); n = len(strings(g)); print("%-16s %4d 文  %s" % (g, n, "辞書なし" if l is None else "漏れ %d" % len(l)))
