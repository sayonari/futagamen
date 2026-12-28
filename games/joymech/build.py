"""ジョイメカファイトの素材を手元の ROM と実測データから dist/ の theme/assets/ に作る．
先に次の2つを実行して .cache/joymech/ にデータを作っておく（どちらも ROM 由来なので git には入れない）:
  python3 games/joymech/capture_moves.py   … moves.json（技の名前と，ゲーム内マニュアルのデモが入れているボタン入力）
  python3 games/joymech/capture_quest.py   … quest.json（クエストのステージごとの相手）
作るもの:
  font.png   数字・英大文字（CHR 11 ページ目）＋ひらがな・カタカナ（CHR 43 ページ目）
  data.js    window.JMF = { robots:[名前…], moves:{名前:[{n:技名, x:[デモに出る説明の文], t:[入力の並び], m:連打}]}, quest:[[ステージ1の相手…], …] }"""
import json, os
import numpy as np
from PIL import Image
import gamelib

LONG = 60        # これ以上押し続けていたら「ため」と表示する（コマ数）


def tokens(seq):
    """デモの入力（[[値, コマ数], …]．値＝方向 1↑ 2↓ 3← 4→ ＋ $80 A ＋ $40 B）から，技を出す所だけを取り出す．
    最初にボタンが押された所から，すき間 2 コマ以内でつながっている方向入力を最大 2 つさかのぼる（それより前は位置合わせ）．"""
    idx = [i for i, s in enumerate(seq) if s[0] & 0xC0]
    if not idx: return [], False
    i = idx[0]; btn = seq[i][0] & 0xC0
    presses = [j for j in idx if seq[j][0] == seq[i][0]]
    mash = len(presses) >= 4 and all(seq[j][1] <= 8 for j in presses[:4])
    out = [{"d": seq[i][0] & 7, "b": btn >> 6, "f": seq[i][1]}]
    j = i - 1
    while j >= 0 and len(out) < 3:
        if seq[j][0] == 0:
            if seq[j][1] > 2: break
            j -= 1; continue
        if seq[j][0] & 0xC0: break
        out.insert(0, {"d": seq[j][0] & 7, "b": 0, "f": seq[j][1], "h": 1 if seq[j][1] >= LONG else 0})
        j -= 1
    return out, mash


def plain(t):
    import unicodedata
    return unicodedata.normalize("NFD", t).replace("\u3099", "").replace("\u309A", "")


# どのロボのデモでも濁点つきで読めなかった語の直し（画面から読むときの取りこぼし）
WORDS = [("すはやく", "すばやく"), ("おしなから", "おしながら"), ("なんとも", "なんども"), ("シャンフ", "ジャンプ"), (" て とんて", " で とんで")]
KEEP = ["おす", "おして", "おしなから", "てき", "シャンフ", "ちゅうい", "むてき"]      # 入力のしかた・使いどころの文に出てくる語（濁点を除いた形）


def canon(mv):
    """画面から読んだ文は，濁点が出る前のコマを拾っていることがある．同じ文（濁点を除いて同じ）のうち濁点がいちばん多いものを正とする"""
    import unicodedata
    best = {}
    for e in mv.values():
        for m in e["moves"]:
            for t in m.get("text", []):
                k = plain(t); n = len(unicodedata.normalize("NFD", t)) - len(k)
                if k not in best or n > best[k][0]: best[k] = (n, t)
    return {k: v[1] for k, v in best.items()}


def lines(msgs, fix):
    """デモに出る文のうち，入力のしかたと使いどころの文だけを残す（技の名前を言うだけの文と，デモの進行の文は捨てる）"""
    out = []
    for m in msgs:
        m = fix.get(plain(m), m)
        for a, b in WORDS: m = m.replace(a, b)
        p = plain(m)
        if p.startswith("それ") or "もういち" in p or "テモ モート" in p: continue
        if p.startswith("これか") or p.rstrip("!").endswith(" た"): continue          # 技の名前を言うだけの文
        if not any(k in p for k in KEEP): continue                                    # かけ声
        if m not in out: out.append(m)
    return out[:3]


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    # フォント：1段目 0〜9，2〜3段目 A〜Z（どちらも色 1 の画素だけ），4〜7段目 ひらがな，8〜11段目 カタカナ
    tl = [tiles[11 * 256 + 0x36 + i] == 1 for i in range(10)] + [np.zeros((8, 8), bool)] * 6
    tl += [tiles[11 * 256 + i] == 1 for i in range(32)] + [tiles[43 * 256 + i] > 0 for i in range(128)]
    a = np.zeros((len(tl) // 16 * 8, 128, 4), np.uint8)
    for n, t in enumerate(tl):
        r, c = divmod(n, 16); a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][t] = 255
    Image.fromarray(a).save(os.path.join(assets, "font.png"), optimize=True)
    # 技表
    src = os.path.join(g["cache"], "moves.json")
    assert os.path.exists(src), "先に python3 games/joymech/capture_moves.py を実行してください"
    mv = json.load(open(src)); robots = []; moves = {}; fix = canon(mv)
    for rid in sorted(mv, key=int):
        e = mv[rid]; robots.append(e["robot"]); lst = []
        for m in e["moves"]:
            t, mash = tokens(m["seq"]); lst.append({"n": m["name"], "x": lines(m.get("text", []), fix), "t": t, "m": 1 if mash else 0})
        moves[e["robot"]] = lst
    quest = []
    qsrc = os.path.join(g["cache"], "quest.json")
    if os.path.exists(qsrc):
        for f in json.load(open(qsrc)):
            while len(quest) <= f["stage"]: quest.append([])
            if f["name"] not in quest[f["stage"]]: quest[f["stage"]].append(f["name"])
    with open(os.path.join(assets, "data.js"), "w") as f:
        f.write("window.JMF=" + json.dumps({"robots": robots, "moves": moves, "quest": quest}, ensure_ascii=False, separators=(",", ":")) + ";")
