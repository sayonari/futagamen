"""道のりの確かめ：下画面が出す道（地形の番号だけから計算）のとおりに，ゲームの主人公を十字ボタンで本当に歩かせ，めざす所へ入れるかを見る．
相手が出たときは，1 歩前の状態に戻って少し待ってから歩き直す
  python3 games/keru/verify_route.py [めざす所…]   （例 v13 h36 k1 c5．省略時は 12 か所）"""
from keru_sim import *
import urllib.parse
from collections import Counter

DIR = {(0, -1): "up", (0, 1): "down", (-1, 0): "left", (1, 0): "right"}
s = Play(); s.quest(); START = s.n.save_state(); good = 0; goals = sys.argv[1:] or "v13 v9 h16 h14 h36 k1 k2 t2 t0 c5 v26 v17".split()
for k in goals:
    f = {str(h): {"pl": {}, "foe": {}, "ev": [], "log": [], "grow": [{"t": 0, "hp": 10, "lv": 1, "w": 0}], "pins": [], "pw": [], "hint": {}, "tgt": k, "born": 0} for h in range(64)}
    s.n.load_state(START); s.low.p.kill(); s.low = Lower("?store=" + urllib.parse.quote(json.dumps({"keru2": {"v": 2, "f": f, "foes": {}, "opt": {"mark": 1, "line": 0}}}))); s.run(24)
    way = s.dbg["way"]; back = bad = 0
    if not way: print(k, "道なし"); continue
    for i in range(len(way) - 1):
        a, b = way[i], way[i + 1]; ok = False
        for t in range(12):
            st = s.n.save_state(); s.n.run(1 + t * 7); s.n.hold(DIR[(b[0] - a[0], b[1] - a[1])])
            for _ in range(40):
                s.n.run(1)
                if (s.r(0x202), s.r(0x203)) != tuple(a) or s.r(0x21) != 2: break
            s.n.pad = 0; s.n.run(20)
            if s.r(0x21) != 2 or s.r(0x24) != 9: ok = i == len(way) - 2       # 建物に入った（最後の 1 歩だけ正しい）
            else: ok = (s.r(0x202), s.r(0x203)) == tuple(b) and not s.text()
            if ok: break
            s.n.load_state(st); back += 1
        if not ok: bad = 1; print("  止まった所", a, "→", b); break
    good += not bad; print(k, "%d 歩" % (len(way) - 1), "着いた" if not bad else "×", "やり直し", back, flush=True)
print("着いた", good, "/", len(goals)); sys.exit(good < len(goals))
