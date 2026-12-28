"""下画面の自動試験（先に python3 tools/build.py meikyuu）
  python3 games/meikyuu/test_theme.py
1. 素材の表：扉・隠し物・店の数と位置の筋が通っているか（ROM だけで分かること）
2. 電源投入から最初の部屋へ歩いて入り，下画面が受け取る升目が ROM から組み立てた物と一致するか
3. 番人の部屋・見せない設定・言葉・拡張なし（EmuLnk）の環境で落ちないか．書き込みが無いか"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [os.path.join(R, "tools"), os.path.dirname(os.path.abspath(__file__))]
import numpy as np
import gamelib, mkrom
from nesrun import Nes

g = gamelib.game("meikyuu"); D = json.loads(open(os.path.join(g["theme_dist"], "assets", "map.js"), encoding="utf-8").read()[10:-2]); rom = mkrom.Rom(gamelib.rom_bytes(g))
assert len(D["rooms"]) == 21 and len(D["outer"]) == 21 and len(D["shops"]) == 15 and D["boss"][1:] == [14, 17, 20, 40, 48, 56, 64]
for k, d in D["rooms"].items():
    m = np.frombuffer(bytes.fromhex(d["map"]), np.uint8).reshape(30, 32)
    for x, y, n in d["coin"] + d["honey"]: assert 0x18 <= m[y, x] <= 0x1F and n <= 4
    if int(k) < 9:
        assert d["exit"] and d["music"] and len(d["key"]) == 2
        if d["shop"]: assert [o for o in d["out"] if o[0] == d["shop"][0] and o[1] == d["shop"][1] and o[5]], "店の扉の先が店でない"
print("1 ok：部屋 21，外の扉 21，店 15，番人 7")


class Panel:
    def __init__(self, q):
        self.p = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"], q], cwd=R, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert self.p.stdout.readline().strip() == "ready"

    def __call__(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline()); assert not r["err"], r["err"]; assert not r["w"], "書き込みがある"; return r

    def close(self): self.p.stdin.close(); self.p.wait()


pts = gamelib.points(g, ext=True); n = Nes(game="meikyuu"); P = Panel("?lang=en"); val = lambda: gamelib.read_all(n, pts)
sc = lambda r: r["dbg"]["sc"]
n.run(200); assert sc(P({"v": val()})) == "title"
n.press("start", 5, 60)
while n.ram[0x8A] != 1 or not n.ram[1] & 0x10: n.run(1)
n.run(30); assert sc(P({"v": val()})) == "out"
for t in range(80):                          # 1 階の左の扉（升目 5, 28）へ歩いて，上を押す
    x = int(n.ram[0x4B]) + 256 * int(n.ram[0x4C]); d = 80 - x
    if abs(d) <= 2: n.run(10); n.press("up", 10, 200)
    else: n.hold("right" if d > 0 else "left"); n.run(max(1, min(12, abs(d) // 3))); n.pad = 0; n.run(6)
    if n.ram[0x87]: break
v = val(); assert v["room"] == 1 and sc(P({"v": v})) == "room"
b = np.unpackbits(np.array(v["bits"], np.uint8).reshape(30, 4), axis=1); a = np.array(v["map"], np.uint8).reshape(30, 16); m = np.zeros((30, 32), np.uint8); m[:, ::2] = a >> 4; m[:, 1::2] = a & 15
assert ((m | b << 4) == rom.room_map(1)).all(); print("2 ok：歩いて部屋 1 に入り，升目 960 個が一致")
q = {}
for t in range(4):
    for h in (240, 275, 262): P({"tap": [h, 196]}); P({"tap": [40 + 80 * t, 226]})
    for y in range(20, 210, 14):
        for x in range(12, 316, 22): P({"tap": [x, y]})
        P({"v": v})
base = dict(v)
for o in ({"boss": 1}, {"boss": 1, "i0": 1, "i3": 1}, {"boss": 7, "cryb": 2}, {"shop": 1, "shopId": 0}, {"shop": 1, "shopId": 14}, {"shop": 1, "shopId": 99}, {"song": 1, "pal1": 0x19}, {"song": 1}, {"room": 15}, {"room": 21, "truth": 21}, {"room": 25}, {"room": 26}, {"room": 0, "out": 1}, {"room": 3}, {"lmax": 0}):
    for t in range(4): P({"tap": [40 + 80 * t, 226]}); r = P({"v": dict(base, **o)})
miss = r["missing"]; assert not miss, "英語の辞書に無い文：%s" % miss
P.close(); P = Panel(""); old = {p[0]: v.get(p[0], 0) for p in gamelib.points(g)}; old["_ext"] = 0
for k in list(range(0, 26)):
    for t in range(4): P({"tap": [40 + 80 * t, 226]}); P({"v": dict(old, room=k, out=int(k == 0))})
P.close(); print("3 ok：全場面・全タブ・タッチ・英語・拡張なしで，落ちず，書き込みも無い")
