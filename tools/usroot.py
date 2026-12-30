"""海外版（米国版など）の ROM 用の作業場 .cache/us/root を作る．tools・lib はリンク，games/<id> は写しで，game.json の crc・rom と profile の番地だけを games/<id>/us.json の内容に替える．
端末・ブラウザの中でも同じことをする（us.json を game.json に重ねてから，いつもの手順を動かす）ので，ここで通れば同じ結果になる．
  python3 tools/usroot.py [id …]        … 作業場を作る（省略時は us.json のある全部）
  python3 tools/usroot.py --run [id …]  … 続けて steps と build を動かす
us.json：{"tag":"us", "crc":"見出しを除く CRC32", "rom":"roms/us/ の中の名前", "titleEn":"米国版の題名", "points":{"番地の id":"0x番地"}（違う分だけ）}
スクリプトの中では gamelib.game(id).get("tag") == "us"，下画面の中では DS.tag === "us" で見分ける．"""
import json, os, shutil, subprocess, sys, time, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import usver
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); U = os.path.join(R, ".cache", "us", "root")


def ids(): return sorted(d for d in os.listdir(os.path.join(R, "games")) if os.path.exists(os.path.join(R, "games", d, "us.json")))


def make(gid):
    a, b = os.path.join(R, "games", gid), os.path.join(U, "games", gid); us = json.load(open(os.path.join(a, "us.json")))
    shutil.rmtree(b, ignore_errors=True); shutil.copytree(a, b, ignore=shutil.ignore_patterns("__pycache__"))
    j = json.load(open(os.path.join(b, "game.json"))); src = os.path.join(R, "roms", "us", us["rom"]); assert "%08X" % zlib.crc32(open(src, "rb").read()[16:]) == us["crc"], gid
    shutil.copy(src, os.path.join(U, "roms", j["rom"])); usver.apply(U, gid)


def run(gid):
    g = json.load(open(os.path.join(U, "games", gid, "game.json"))); os.makedirs(os.path.join(U, ".cache", gid), exist_ok=True); t = time.time()
    for s in g.get("steps", []) + ["BUILD"]:
        c = s.split(); cmd = [sys.executable, os.path.join(U, "tools", "build.py"), gid] if s == "BUILD" else [sys.executable, os.path.join(U, "games", gid, c[0])] + c[1:]
        r = subprocess.run(cmd, capture_output=True, text=True, cwd=U)
        if r.returncode: print("NG", gid, s, "\n".join(r.stderr.strip().splitlines()[-6:]), flush=True); return False
    print("OK", gid, "%.0f秒" % (time.time() - t), flush=True); return True


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--run"] or ids()
    for d in ("roms", "games", ".cache", "dist"): os.makedirs(os.path.join(U, d), exist_ok=True)
    for s, d in (("tools", "tools"), (".cache/core", ".cache/core")):
        if not os.path.islink(os.path.join(U, d)): os.symlink(os.path.join(R, s), os.path.join(U, d))
    if os.path.islink(os.path.join(U, "lib")): os.remove(os.path.join(U, "lib"))
    shutil.copytree(os.path.join(R, "lib"), os.path.join(U, "lib"), dirs_exist_ok=True)
    for g in a: make(g)
    if "--run" in sys.argv: sys.exit(0 if all([run(g) for g in a]) else 1)
