"""端末の中で素材づくりの手順を1つ動かす．tools/・games/ のスクリプトはそのまま（書き換えない）で，違いはここで吸収する．"""
import json, os, resource, runpy, sys, time, warnings


class Out:
    """print を1行ずつ親へ伝える"""
    def __init__(s, sink): s.sink, s.buf = sink, ""
    def write(s, t):
        s.buf += t
        while "\n" in s.buf:
            line, s.buf = s.buf.split("\n", 1)
            if line.strip(): s.sink(line)
        return len(t)
    def flush(s): pass
    def isatty(s): return False


def patch_nes(state):
    """進み具合のために，動かしたコマ数を数える"""
    import nesrun
    def run(self, n=1):
        for _ in range(n):
            self.lib.retro_run(); self.frames += 1; state["frames"] += 1
        state["tick"]()
    nesrun.Nes.run = run


class Resume:
    """済んだ手順と，その時点のファイル一覧を .cache/<id>/.ok.json に残す．途中で落ちた手順の書きかけは，次に始めるとき消す"""
    def __init__(s, cache, key):
        s.dir, s.path = cache, os.path.join(cache, ".ok.json"); s.d = {"key": key, "steps": [], "files": {}}
        try:
            d = json.load(open(s.path))
            if d["key"] == key and all(os.path.getsize(os.path.join(cache, f)) == n for f, n in d["files"].items()): s.d = d      # 1つでも欠けたり大きさが違ったりしたら，最初から
        except (OSError, ValueError, KeyError, AttributeError): pass
    def files(s): return sorted(os.path.relpath(os.path.join(d, f), s.dir) for d, _, fs in os.walk(s.dir) for f in fs if f != ".ok.json")
    def clean(s):
        keep = set(s.d["files"]); n = 0
        for f in s.files():
            if f not in keep: os.remove(os.path.join(s.dir, f)); n += 1
        return n
    def done(s, step):
        s.d["steps"].append(step); s.d["files"] = {f: os.path.getsize(os.path.join(s.dir, f)) for f in s.files()}; t = s.path + ".tmp"
        with open(t, "w") as f: json.dump(s.d, f); f.flush(); os.fsync(f.fileno())
        os.replace(t, s.path)


def run_step(root, gid, step, key, cb):
    root = str(root); step = str(step); gid = str(gid); base, _, tag = gid.rpartition("_")
    if base and not os.path.exists(os.path.join(root, "games", gid)):      # 海外版・別の版の1本（zelda_us，lttp_v10 など）：版ごとの作業場で，日本版と同じ手順を動かす
        sys.path.insert(0, os.path.join(root, "tools")); import usver; sys.path.pop(0); root = usver.workroot(root, base, tag); gid = base
    rs = Resume(os.path.join(root, ".cache", gid), str(key))          # key＝ROM の CRC＋スクリプトの指紋．変わったら最初から
    if step != "BUILD" and step in rs.d["steps"]: return "済みなので飛ばす"
    wiped = 0 if step == "BUILD" else rs.clean()
    os.environ["DS_CORE_PATH"] = "libmesen.so"
    os.makedirs(os.path.join(root, ".cache", gid), exist_ok=True); warnings.simplefilter("ignore")     # 素の状態では .cache/<id>/ が無い
    os.chdir(root); sys.path.insert(0, os.path.join(root, "tools")); sys.dont_write_bytecode = True
    st = {"frames": 0, "last": 0.0, "text": ""}
    def tick(force=False):
        t = time.time()
        if force or t - st["last"] > 0.25: st["last"] = t; cb.progress(st["frames"], st["text"])
    st["tick"] = tick
    log = open(os.path.join(root, ".cache", "log_%s_%s.txt" % (gid, step.replace(" ", "_"))), "w")
    def line(s): st["text"] = s; log.write(s + "\n"); log.flush(); tick()
    old = sys.stdout, sys.stderr; sys.stdout = sys.stderr = Out(line)
    t = time.time(); c = time.process_time()
    try:
        if step == "BUILD":
            import build; build.build(gid)
        else:
            patch_nes(st)
            a = step.split(); p = os.path.join(root, "games", gid, a[0]); sys.argv = [p] + a[1:]; sys.path.insert(0, os.path.dirname(p))
            try: runpy.run_path(p, run_name="__main__")
            except SystemExit as e:
                if e.code: raise RuntimeError("終了コード %s" % e.code)
    except BaseException:
        if step == "BUILD":      # 途中の物が壊れているかもしれないので，次は最初から
            try: os.remove(rs.path)
            except OSError: pass
        import traceback; traceback.print_exc(file=log); log.close(); raise
    finally: sys.stdout, sys.stderr = old
    log.close()
    if step != "BUILD": rs.done(step)
    return ("書きかけ%d個を消した " % wiped if wiped else "") + "%.1f秒 cpu%.1f秒 %dコマ rss%dMB" % (time.time() - t, time.process_time() - c, st["frames"], resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024)
