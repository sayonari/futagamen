"""「行った ステージから はじめる」の書き込みを，場面ごとに いろいろな瞬間で試す（shot.py で出した書き込みの列を，そのまま入れる）"""
import re, subprocess, sys; from states import *
import json
W = '[{"v":%s},{"wait":100},{"tap":[80,60]},{"wait":60},{"tap":[80,60]},{"wait":60}]'
out = subprocess.run([sys.executable, os.path.join(R, "tools", "shot.py"), "sailorgb", os.path.join(R, ".cache", "sailorgb", "w.png"), "tab=3", W % '{"fm":3,"life":3,"hp":4,"_ext":1}'], capture_output=True, text=True).stdout; wr = [(int(a, 16), int(v, 16)) for a, v in re.findall(r"\b([0-9A-F]{4})=([0-9A-F]{2})", out)]; print(len(wr), "個"); ng = 0
def mk(name, base, ops=(), pokes=()): n.load(base); n.wr(*pokes); n.go(ops, False) if ops else None; print(name, "FF95", b(0xFF95), "fade", b(0xD0D0)); return n.st()
B = {"歩き": mk("歩き", "s1"), "とんでいる": mk("とぶ", "g0", "a:10:2"), "話": mk("話", "s2", "w:10", [(0xD020, 1), (0xFF95, 4)]), "ポーズ": mk("ポーズ", "g1", "start:5:90"), "番人": mk("番人", "boss2", "w:60"), "ゲームオーバー": mk("終わり", "s0", "w:200", [(0xFF95, 19)])}
for name, s in B.items():
    ok = 0
    for k in range(24):
        st = k % 4; n.n.load_state(s); n.n.run(1 + k * 3)
        if b(0xD0D0) or b(0xFF95) not in (3, 5, 14, 20, 22): ok += 1; continue      # 下画面は断る
        for a, v in wr: n.n.poke(a, st if a == 0xD011 else v)
        n.n.run(100); talk(); n.n.run(60); good = b(0xFF95) == 3 and b(0xD011) == st and b(0xD012) == 0 and b(0xD0B2) == 3 and b(0xD014) == R_.scene(st, 0)[1]; ok += good
        if not good: ng += 1; print("だめ", name, k, b(0xFF95), b(0xD011), b(0xD012))
    print(name, ok, "/ 24"); n.snap()
n.sheet("z", 6); print("失敗", ng)
