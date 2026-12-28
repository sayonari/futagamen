"""ボンブリス（コンテスト）の表示の試験：1 面の盤面に手を入れて縦棒 1 本で全部爆発させ，下画面（node）が
残りピース・爆弾の数・面クリアの記録を正しく取るかを見る．ホールドが断られることも確かめる．
  python3 games/tetris2bombliss/test_bomb.py"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import boot, ROOT
import gamelib
g = gamelib.game("tetris2bombliss"); pts = gamelib.points(g)
node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
assert node.stdout.readline().strip() == "ready"
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline())
    assert not r["err"], r["err"]; return r
nes = boot("bc"); res = None
def step(pad=()):
    global res
    nes.hold(*pad); nes.run(1)
    if nes.frames % 6 == 0:
        r = nes.ram; res = ask({"v": gamelib.decode(pts, lambda a, n: r[a:a + n]), "store": True})
for _ in range(12): step()
d = res["dbg"]; print("開始時  残りピース", d["bs"]["left"], "小さい爆弾", d["an"]["small"], "大きい爆弾", d["an"]["big"], "ブロック", d["an"]["cells"])
t = ask({"tap": [160, 100]}); print("タッチ → 書き込み", t["w"], t["dbg"]["msg"].replace("\n", ""))
ok = d["bs"]["left"] == 99 and d["an"]["big"] == 1 and d["an"]["cells"] == 22 and not t["w"]
# 最下段の穴を 1 つ埋め，穴の上のふたを外し，縦棒を穴の列に落とす → 最下段がそろって大きい爆弾が爆発
nes.poke(0x3F2 + 6, 0x13); nes.poke(0x320 + 19 * 10 + 3, 0x10)
for a, v in ((0xB9, 1), (0xB7, 0), (0xBF, 0xAF), (0xC1, 0xE3), (0xBB, 0x60), (0xB1, 0xA0)): nes.poke(a, v)
for i in range(500): step(("down",) if i < 60 else ())
st = json.loads(res["store"]["tetris2bombliss_ds"]); d = res["dbg"]
print("爆発後  面クリアの記録", st["bomb"], "クリアした面", st["bombClears"], "（ゲームの結果画面は Score 99）")
ok &= st["bomb"] == {"1": 99} and st["bombClears"] == 1
print("一致" if ok else "不一致あり"); node.kill(); sys.exit(0 if ok else 1)
