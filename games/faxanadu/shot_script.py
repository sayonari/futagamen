"""記録した RAM の流れ（[{"v":{…}},…]）を下画面に順に流して 1 枚撮る．確認用．
URL が長くなりすぎないよう，前の段から変わった値だけを送る．
使い方: python3 games/faxanadu/shot_script.py <ゲームid> <記録.json> <出力.png> [クエリ] [先頭から何段まで]"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import shot


def delta(steps):
    out, prev = [], {}
    for s in steps:
        if "v" not in s: out.append(s); continue
        d = {k: v for k, v in s["v"].items() if prev.get(k) != v}; prev.update(d)
        out.append({"v": d})
    return out


if __name__ == "__main__":
    a = sys.argv[1:]
    steps = json.load(open(a[1]))
    if len(a) > 4: steps = steps[:int(a[4])]
    data = json.dumps(delta(steps), separators=(",", ":"))
    r = shot.shot(a[0], a[2], a[3] if len(a) > 3 else "", data)
    print(len(steps), "段", len(data), "文字", r)
