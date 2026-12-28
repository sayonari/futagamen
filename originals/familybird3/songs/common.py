# FamilyBird3 の曲ファイルで共通に使う部品（songs/NN_名前.py から import する）
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
from fcm import band

Z16 = "................"


def rep(a, n, last=None):
    """型 a を n 小節ぶん並べる．last があれば最後の1小節だけ差し替える"""
    return a * (n - 1) + (last or a)


def safe_bass(chords, pat):
    """ベースの型 move（根音→5度→オクターブ→7度）は，分母が根音でない分数コード・dim・m7-5・aug・M7（1小節まるごと）では音が外れるので drive に替える"""
    if isinstance(pat, str):
        pat = [pat] * len(chords)
    out = []
    for bar, p in zip(chords, pat):
        if p == 'move':
            cs = [c.split(':')[0] for c in bar.split()]
            bad = any('/' in c or 'dim' in c or 'm7-5' in c or 'aug' in c for c in cs) or (len(cs) == 1 and ('M7' in cs[0] or '6' in cs[0] or 'add9' in cs[0]))
            if bad:
                p = 'drive'
        out.append(p)
    return out


def sec(CH, name, bars, p1=None, p2=None, inner=('cut', 'cut', (11, 10)), bass='eight', drums=None, tr=0, beats=4, binst='tri', bq=7, boct=0, **over):
    """コード進行 CH[name] から内声2声（m1・m2）とベース（三角波）を作ってセクションにする．
    inner = (リズム型, 音色, (音量上, 音量下)) または None（内声なし）．over で m1 m2 tri などを直接差し替えられる"""
    d = dict(bars=bars, transpose=tr, **(drums or {}))
    if inner:
        pat, inst, vol = inner
        d['m1'], d['m2'] = band.inner(CH[name], pat, inst, vol, q=5 if inst in ('cut', 'stab', 'pluck12') else 8, beats=beats)
    if bass:
        d['tri'] = band.bass(CH[name], safe_bass(CH[name], bass), binst, q=bq, beats=beats, octave=boct)
    if beats != 4:
        d['beats'] = beats
        d['steps'] = beats * 4
    if p1:
        d['p1'] = p1
    if p2:
        d['p2'] = p2
    for k, v in over.items():
        if v is None:
            d.pop(k, None)
        else:
            d[k] = v
    return d
