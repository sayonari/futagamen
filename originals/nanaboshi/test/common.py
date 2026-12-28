"""テスト共通: nesemu の起動，入力スクリプト生成，シンボル読み込み"""
import os, json, subprocess, wave, struct
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ROM = os.path.join(R, 'build', 'nanaboshi.nes')
EMU = os.path.join(R, 'build', 'nesemu')
OUT = os.path.join(R, 'test', 'out')
os.makedirs(OUT, exist_ok=True)
SYM = json.load(open(os.path.join(R, 'build', 'symbols.json')))
META = json.load(open(os.path.join(R, 'build', 'songs.json')))
# パッドのビット（nesemu の入力スクリプト）: bit0=A 1=B 2=Select 3=Start 4=Up 5=Down 6=Left 7=Right
P1 = dict(A=1, B=2, SELECT=4, START=8, UP=16, DOWN=32, LEFT=64, RIGHT=128)
# レーン → (パッド番号, ビット)
LANE = {0: (1, P1['UP']), 1: (1, P1['LEFT']), 2: (1, P1['B']), 3: (1, P1['A']),
        4: (2, P1['LEFT']), 5: (2, P1['UP']), 6: (2, P1['B']), 7: (2, P1['A'])}
SCR_DOWN = (1, P1['DOWN'])
PLAY_START = 400         # この入力手順で START を押すフレーム


def nav(song=0, diff=0, speed=0, auto=True):
    """タイトル→選曲→開始までの入力列 [(frame, scanline, p1, p2)]"""
    ev = [(60, P1['START'], 0)]
    f = 100
    for _ in range(song):
        ev.append((f, P1['DOWN'], 0)); f += 12
    for _ in range(diff):
        ev.append((f, P1['LEFT'], 0)); f += 12
    for _ in range(speed):
        ev.append((f, P1['B'], 0)); f += 12
    ev.append((f, 0, P1['A'])); f += 12          # 鍵7：自動演奏（はじめは4ボタン）
    if not auto:
        ev.append((f, 0, P1['A'])); f += 12      # もう一度：7鍵
    assert f < PLAY_START
    ev.append((PLAY_START, P1['START'], 0))
    out = []
    for fr, a, b in ev:
        out.append((fr, 241, a, b))
        out.append((fr + 5, 241, 0, 0))
    return out


def write_script(path, events):
    events = sorted(events)
    with open(path, 'w') as f:
        for fr, sl, a, b in events:
            f.write('%d %d %02x %02x\n' % (fr, sl, a, b))


def run(args, check=True):
    r = subprocess.run([EMU, ROM] + [str(a) for a in args], capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit('nesemu failed (%d): %s' % (r.returncode, r.stderr[-2000:]))
    return r.stdout + r.stderr


def stats(text):
    d = {}
    for line in text.splitlines():
        for part in line.replace(':', ' ').split('  '):
            pass
        if ':' in line:
            k, v = line.split(':', 1)
            d[k.strip()] = v.strip()
    return d


def read_wav(path):
    import numpy as np
    w = wave.open(path)
    n = w.getnframes()
    a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    return a, w.getframerate()


def ppm_to_png(ppm, png, scale=2):
    from PIL import Image
    im = Image.open(ppm)
    if scale != 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    im.save(png)
