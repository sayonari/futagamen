"""旋律と速さが，別の版（songs.json）と同じか：check_melody.py 前の版の songs.json．題名で組にして，キー音の時刻・音色・高さ・長さと，曲の長さ・拍の位置を照合"""
import json, sys
from common import META as N
O = json.load(open(sys.argv[1])); ok = True; od = {s['title']: s for s in O['songs']}
def ev(M, s, d):
    inv = {v['id']: k for k, v in M['inst'].items()}; r = []
    for x in s['charts'][d]:
        if x['typ'] in (7, 8): continue
        k, v = s['kstab'][x['snd']]; r.append((x['f'], inv[k] if k < 64 else k, v, x['len'] if k < 128 else 0, x['typ'] == 4))
    return sorted(r, key=str)
for s in N['songs']:
    o = od[s['title']]; same = [ev(O, o, d) == ev(N, s, d) for d in range(3)]; t = s['end'] == o['end'] and s['marks'] == o['marks']; b = [k for k in ('tri', 'dmc') if [x[:2] for x in s['backing'][k]] != [x[:2] for x in o['backing'][k]]]
    if not all(same): print([ (a,b) for a,b in zip(ev(O,o,2),ev(N,s,2)) if a!=b][:3])
    ok &= all(same) and t; print('OK' if all(same) and t else 'NG', s['title'], '旋律', same, '速さ・長さ', t, '低音・DPCM の違い', b or 'なし')
print('RESULT', 'PASS' if ok else 'FAIL'); sys.exit(not ok)
