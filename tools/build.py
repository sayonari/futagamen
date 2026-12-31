"""端末へ入れる一式を dist/ に組み立てる．  python3 tools/build.py <ゲームid>|all
  dist/themes/<プロファイルid>_<テーマid>/ … 2画面目の表示プログラム（games/<id>/theme ＋ lib/ds.js ＋ assets/）
  dist/profiles/<プロファイルid>.json     … メモリ番地の定義
games/<id>/build.py があれば build(g, theme_dir, rom) を呼び，手元の ROM から素材（フォントや地図）を作らせる．
素材は ROM 由来なので dist/ ごと git 管理外．"""
import importlib.util, os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib


def build(gid, quiet=False):
    g = gamelib.game(gid)
    rom = gamelib.rom_bytes(g)
    theme = g["theme_dist"]
    shutil.rmtree(theme, ignore_errors=True)
    shutil.copytree(os.path.join(g["dir"], "theme"), theme)
    shutil.copy(os.path.join(gamelib.ROOT, "lib", "ds.js"), theme)
    # [multi] スーパーファミコン・ゲームボーイの絵の部品（index.html で読んでいるテーマだけ）
    if 'src="vram.js"' in open(os.path.join(theme, "index.html"), encoding="utf-8").read(): shutil.copy(os.path.join(gamelib.ROOT, "lib", "vram.js"), theme)
    # [/multi]
    os.makedirs(os.path.join(theme, "assets"), exist_ok=True)
    prof = os.path.join(gamelib.ROOT, "dist", "profiles")
    os.makedirs(prof, exist_ok=True)
    shutil.copy(os.path.join(g["dir"], "profile.json"), os.path.join(prof, g["profileId"] + ".json"))
    script = os.path.join(g["dir"], "build.py")
    if os.path.exists(script):
        spec = importlib.util.spec_from_file_location("build_" + gid, script)
        mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
        mod.build(g, theme, rom)
    if not quiet:
        for d, _, fs in os.walk(theme):
            for f in sorted(fs):
                p = os.path.join(d, f); print("%8d  %s" % (os.path.getsize(p), os.path.relpath(p, gamelib.ROOT)))
    return g


if __name__ == "__main__":
    ids = gamelib.games() if sys.argv[1:] == ["all"] else sys.argv[1:]
    if len(ids) == 1:
        print("==", ids[0]); build(ids[0])
    else:
        # ゲームごとに別プロセスで組み立てる（各ゲームの build.py が同じ名前の部品を読み込んでもぶつからないように）
        import subprocess
        ng = []
        for gid in ids:
            r = subprocess.run([sys.executable, os.path.abspath(__file__), gid], capture_output=True, text=True)
            ok = r.returncode == 0
            print("%-18s %s" % (gid, "ok" if ok else "失敗: " + (r.stderr.strip().splitlines() or ["?"])[-1]))
            if not ok: ng.append(gid)
        print("失敗 %d 本" % len(ng), " ".join(ng))
