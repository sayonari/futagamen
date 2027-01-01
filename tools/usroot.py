"""海外版（米国版など）や，日本版の別の版の ROM 用の作業場 .cache/<印>/root を作る．tools・lib はリンク，games/<id> は写しで，game.json の crc・rom と profile の番地だけを games/<id>/us.json の内容に替える．
端末・ブラウザの中でも同じことをする（us.json を game.json に重ねてから，いつもの手順を動かす）ので，ここで通れば同じ結果になる．
  python3 tools/usroot.py [id …]        … 作業場を作る（省略時は us.json のある全部）
  python3 tools/usroot.py --run [id …]  … 続けて steps と build を動かす
  python3 tools/usroot.py --run lttp_v10 ladx_v10 …  … 日本版の別の版（games/<id>/alt.json．形は tools/usver.py）は <id>_<印> で指す．「alt」と書けば，その全部
us.json：{"tag":"us", "crc":"見出しを除く CRC32", "rom":"roms/us/ の中の名前", "titleEn":"米国版の題名", "points":{"番地の id":"0x番地"}（違う分だけ）}
スクリプトの中では gamelib.game(id).get("tag") == "us"，下画面の中では DS.tag === "us" で見分ける．"""
import json, os, shutil, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import retro, romkind, usver
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); G = os.path.join(R, "games")


def ids(alt=False):
    """(id, 印) の一覧．alt=True なら日本版の別の版，そうでなければ米国版"""
    return [(d, t) for d in sorted(os.listdir(G)) if os.path.exists(os.path.join(G, d, "game.json")) for t in usver.tags(G, d) if (t != "us") == alt]


def root(tag): return os.path.join(R, ".cache", tag, "root")


def prepare(tag):
    U = root(tag)
    for d in ("roms", "games", ".cache", "dist"): os.makedirs(os.path.join(U, d), exist_ok=True)
    for s, d in (("tools", "tools"), (".cache/core", ".cache/core")):
        if not os.path.islink(os.path.join(U, d)): os.symlink(os.path.join(R, s), os.path.join(U, d))
    if os.path.islink(os.path.join(U, "lib")): os.remove(os.path.join(U, "lib"))
    shutil.copytree(os.path.join(R, "lib"), os.path.join(U, "lib"), dirs_exist_ok=True)


def make(gid, tag="us"):
    U = root(tag); a, b = os.path.join(G, gid), os.path.join(U, "games", gid); us = usver.load(G, gid, tag)
    shutil.rmtree(b, ignore_errors=True); shutil.copytree(a, b, ignore=shutil.ignore_patterns("__pycache__"))
    j = json.load(open(os.path.join(b, "game.json"))); s = j.get("system", "fc"); src = os.path.join(R, "roms", "us" if tag == "us" else "", us["rom"]); assert romkind.crc(retro.body(open(src, "rb").read(), s), s) == us["crc"], gid
    dst = os.path.join(U, "roms", j["rom"]); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(src, dst); usver.apply(U, gid, tag)


def run(gid, tag="us"):
    U = root(tag); g = json.load(open(os.path.join(U, "games", gid, "game.json"))); os.makedirs(os.path.join(U, ".cache", gid), exist_ok=True); t = time.time()
    for s in g.get("steps", []) + ["BUILD"]:
        c = s.split(); cmd = [sys.executable, os.path.join(U, "tools", "build.py"), gid] if s == "BUILD" else [sys.executable, os.path.join(U, "games", gid, c[0])] + c[1:]
        r = subprocess.run(cmd, capture_output=True, text=True, cwd=U)
        if r.returncode: print("NG", gid, tag, s, "\n".join(r.stderr.strip().splitlines()[-6:]), flush=True); return False
    print("OK", gid, tag, "%.0f秒" % (time.time() - t), flush=True); return True


def which(x):
    """指定 → (id, 印)"""
    if os.path.exists(os.path.join(G, x, "game.json")): return x, "us"
    return tuple(x.rsplit("_", 1))


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--run"]; a = ids(a == ["alt"]) if a in ([], ["alt"]) else [which(x) for x in a]
    for t in sorted({t for _, t in a}): prepare(t)
    for g, t in a: make(g, t)
    if "--run" in sys.argv: sys.exit(0 if all([run(g, t) for g, t in a]) else 1)
