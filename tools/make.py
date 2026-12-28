"""下画面を ROM から組み立てる：game.json の steps（撮影の手順）を順に動かしてから，tools/build.py を呼ぶ．
  python3 tools/make.py <id> [<id> …] [--fast]     --fast … 済んだ手順（.cache/<id>/ に印がある）を飛ばす
Runs the capture steps listed in games/<id>/game.json, then tools/build.py."""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
R = gamelib.ROOT; fast = "--fast" in sys.argv
for gid in [a for a in sys.argv[1:] if not a.startswith("--")]:
    g = gamelib.game(gid)
    if not os.path.exists(g["rom_path"]): raise SystemExit("ROM がありません / ROM not found: roms/%s  (CRC32 %s)" % (g["rom"], g["crc"]))
    gamelib.rom_bytes(g); done = os.path.join(g["cache"], ".steps"); old = open(done).read().split("\n") if fast and os.path.exists(done) else []
    for n, s in enumerate(g.get("steps", [])):
        if s in old: continue
        a = s.split(); print("== %s %d/%d %s" % (gid, n + 1, len(g["steps"]), s), flush=True)
        subprocess.check_call([sys.executable, os.path.join("games", gid, a[0])] + a[1:], cwd=R)
        old.append(s); open(done, "w").write("\n".join(old))
    subprocess.check_call([sys.executable, os.path.join("tools", "build.py"), gid], cwd=R)
