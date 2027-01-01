"""旧版の面不明記録を面1へ誤って移行しないことの回帰試験（合成入力）．"""
import json, subprocess, urllib.parse
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
old = {'deaths': {'0': [2] * 17}, 'far': {}, 'total': 17, 'best': 0,
       'bestStage': 0, 'games': [], 'hist': [], 'stock': 0, 'touch': 0, 'stocked': 0}
p = subprocess.Popen(['node', str(ROOT/'games/parodius/harness.js'),
    str(ROOT/'dist/themes/PARODIUS_ParodiusDS'),
    '?store=' + urllib.parse.quote(json.dumps({'parodius_ds': old}))],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert p.stdout.readline().strip() == 'ready'
v = {'_ext': 1, 'mode': 4, 'sub': 4, 'stage': 0, 'pos': 2, 'lives': 3,
     'auto': 0, 'char': 0, 'gauge': 0, 'eqp': 0, 'mask': 0, 'speed': 0,
     'sc0': 0, 'sc1': 0, 'sc2': 0, 'hi0': 0, 'hi1': 0, 'hi2': 0, 'bell': 0}
def ask(values):
    p.stdin.write(json.dumps({'v': values}) + '\n'); p.stdin.flush()
    r = json.loads(p.stdout.readline()); assert not r['err']; assert not r['w']
    return r['dbg']
try:
    d = ask(v); assert d['deaths'] == {}, d
    d = ask(dict(v, sub=1)); assert d['deaths'] == {'0': 1} and d['total'] == 18, d
    d = ask(dict(v, _ext=0)); assert len(d['deaths']['0']) == 17, d
    print('PASS 旧記録17件を維持し，面別の新しい1件と区別')
finally:
    p.terminate(); p.wait()
