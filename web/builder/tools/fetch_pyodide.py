"""Pyodide の公式配布物から，素材づくりに要るファイルだけを vendor/pyodide/ に取り出す．
  python3 web/builder/tools/fetch_pyodide.py [落としてある pyodide-<版>.tar.bz2]
GitHub Releases の全部入り（約 337MB）を一時フォルダへ取り，中身を印（SHA-256）で確かめてから 7 つだけ残す．"""
import hashlib, io, json, os, shutil, sys, tarfile, tempfile, urllib.request, zipfile
VER = "314.0.8"
URL = "https://github.com/pyodide/pyodide/releases/download/%s/pyodide-%s.tar.bz2" % (VER, VER)
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, "vendor", "pyodide")
# 取り出したファイルの SHA-256（2026-12-28 に取った物．numpy と Pillow は配布物の pyodide-lock.json の値と一致）
SHA = json.load(open(os.path.join(HERE, "tools", "pyodide.sha256.json")))
NOTICE = """This folder contains unmodified files from the official Pyodide %s distribution
(%s),
except pyodide-lock.json, which is reduced to the two packages used here.

- Pyodide: Mozilla Public License 2.0  https://www.mozilla.org/MPL/2.0/   source: https://github.com/pyodide/pyodide
- CPython (pyodide.asm.wasm, python_stdlib.zip): PSF License  https://docs.python.org/3/license.html   source: https://github.com/python/cpython
- numpy: BSD-3-Clause and others (below)   source: https://github.com/numpy/numpy
- Pillow: MIT-CMU (below)   source: https://github.com/python-pillow/Pillow
"""
WHEELS = ("numpy", "pillow")


def sha(b): return hashlib.sha256(b).hexdigest()


def main(src=None):
    tmp = None
    if not src:
        tmp = tempfile.mkdtemp(); src = os.path.join(tmp, "p.tar.bz2"); print("取得中", URL, flush=True); urllib.request.urlretrieve(URL, src)
    got = {}
    with tarfile.open(src, "r|bz2") as t:                      # 展開せずに，要る物だけを読む
        for m in t:
            n = os.path.basename(m.name)
            if m.isfile() and n in SHA or n == "pyodide-lock.json": got[n] = t.extractfile(m).read()
    lock = json.loads(got.pop("pyodide-lock.json"))
    for n, h in SHA.items():
        if n == "pyodide-lock.json": continue
        assert sha(got[n]) == h, "中身が違います: " + n
    for w in WHEELS: assert SHA[lock["packages"][w]["file_name"]] == lock["packages"][w]["sha256"], w
    got["pyodide-lock.json"] = json.dumps({**lock, "packages": {w: lock["packages"][w] for w in WHEELS}}, separators=(",", ":")).encode()      # 使う 2 つだけに縮める
    text = NOTICE % (VER, URL)      # 使用条件の文：numpy と Pillow の分は配布物の中から写す
    for w in WHEELS:
        with zipfile.ZipFile(io.BytesIO(got[lock["packages"][w]["file_name"]])) as z:
            for n in sorted(z.namelist()):
                if ".dist-info/licenses/" in n: text += "\n\n======== %s ========\n\n%s" % (n, z.read(n).decode("utf-8", "replace"))
    got["LICENSES.txt"] = text.encode()
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    for n, b in got.items(): open(os.path.join(OUT, n), "wb").write(b)
    if tmp: shutil.rmtree(tmp)
    for n in sorted(got): print("%9d %s" % (len(got[n]), n))
    print("合計 %.1fMB" % (sum(map(len, got.values())) / 1e6))


if __name__ == "__main__": main(*sys.argv[1:])
