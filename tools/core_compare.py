"""改造版コアと元のコアが同じ動きをするかの照合．全ゲームで同じボタン列を与え，画面と RAM の要約値を比べる
  python3 tools/core_compare.py [コマ数]"""
import hashlib, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if sys.argv[1:2] == ["--one"]:
    from nesrun import Nes
    nes = Nes(game=sys.argv[2]); rnd = random.Random(1); h = hashlib.sha1()
    for k in range(int(sys.argv[3]) // 20):
        nes.pad = rnd.choice([0, 8, 1 << 7, 1 << 8, 1 << 8 | 1 << 7, 1, 1 << 6, 1 << 5]); nes.run(20)
        h.update(nes.ram.tobytes()); h.update(nes.frame.tobytes())
    print(h.hexdigest(), flush=True); os._exit(0)
import gamelib, nesrun
from concurrent.futures import ThreadPoolExecutor
N = sys.argv[1] if len(sys.argv) > 1 else "1800"
def one(gid):
    out = []
    for core in (nesrun.OLD_CORE, nesrun.DS_CORE):
        r = subprocess.run([sys.executable, __file__, "--one", gid, N], capture_output=True, text=True, env=dict(os.environ, DS_CORE_PATH=core))
        out.append(r.stdout.strip().split("\n")[-1] or "ERR " + r.stderr[-80:])
    return gid, out[0] == out[1] and not out[0].startswith("ERR"), out
res = list(ThreadPoolExecutor(6).map(one, gamelib.games()))
ng = [r for r in res if not r[1]]
print("一致 %d / %d" % (len(res) - len(ng), len(res)))
for r in ng: print(r)
