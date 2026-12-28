"""番地の検算と，確認用の画像づくり．  .cache/venv/bin/python games/tomato/verify.py   （先に tools/build.py tomato）
  1) 行ける 7 か所を「いどう」だけで総当たりし，RAM の「向き → 行き先」の一覧（$0536〜／$0543〜）と，実際に着いた場所番号 $0534 が全部合うかを見る
  2) 持ち物の一覧（$04EE＝個数，$04EF〜＝番号）に番号を入れて，ゲームの「もちもの」の表示で確かめる（game_items.png）
  3) 実際に歩いた記録を下画面にそのまま流して .cache/tomato/shots/ に画像を作る（_all.png が一覧）
前提：.cache/tomato/yotsu.st（ホウレン草原のよつかど に立っている状態）"""
import json
from tm import *
sys.path.insert(0, os.path.join(ROOT, "tools"))
from shot import shot
pts = gamelib.points(gamelib.game(GID)); OUT = os.path.join(C, "shots"); log = []; ok = True
WORD = {2: "すすむ", 5: "ひだり", 9: "みぎ", 10: "もどる"}
def V(): r = nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n].tobytes())
def run(n):
    for _ in range(0, n, 6): nes.run(6); log.append(V())
def press(b, n=5, after=20): nes.hold(b); run(n); nes.pad = 0; run(after)
def exits(): v = V(); return [(v["mw%d" % i], v["md%d" % i]) for i in range(v["mcnt"])] if v["mcnt"] == v["dcnt"] and 0 < v["mcnt"] < 7 else None
def go(word):
    """「いどう」を開き，向きの語（番号）を選んで移動する．戻り値＝(開いたときの一覧, 着いた場所)"""
    press("a", 5, 60); ex = exits(); i = [w for w, d in ex].index(word)
    for _ in range(i % 3): press("right")
    for _ in range(i // 3): press("down")
    assert nes.ram[0x2EF] == i
    press("a", 5, 260); return ex, V()["loc"]
def check(name, cond, detail=""):
    global ok; ok = ok and bool(cond); print("%s %s %s" % ("OK " if cond else "NG ", name, detail))
nes.run(200); v = V(); check("タイトル：場所 0・持ち物 0 個（下画面は「始まっていない」とみなす）", (v["loc"], v["icnt"]) == (0, 0), str({k: v[k] for k in ("loc", "chap", "icnt", "coins")}))
load("yotsu"); run(30); v = V(); check("よつかど：場所 3，章 $03C7=0，持ち物 1 個（番号 0＝キンカ），キンカ 3", (v["loc"], v["chap"], v["icnt"], v["it0"], v["coins"]) == (3, 0, 1, 0, 3))
nes.screenshot(os.path.join(OUT, "game_yotsu.png"))
# --- 1) 歩く：みぎ→すすむ→もどる→もどる→ひだり→もどる→すすむ→もどる→もどる→もどる→すすむ→すすむ
seen = {}; bad = []
for w in (9, 2, 10, 10, 5, 10, 2, 10, 10, 10, 2, 2):
    a = V()["loc"]; ex, b = go(w); seen[a] = ex
    want = dict(ex)[w]
    if want != b: bad.append((a, w, want, b))
    print("   場所 %2d で %s → 場所 %2d　（一覧：%s）" % (a, WORD[w], b, "，".join("%s→%d" % (WORD.get(x, x), d) for x, d in ex)))
    if b == 14: nes.screenshot(os.path.join(OUT, "game_14.png"))
    if b == 0: nes.screenshot(os.path.join(OUT, "game_0.png"))
check("一覧の行き先と，実際に着いた場所が全部同じ（12 回）", not bad, str(bad))
check("よつかど の一覧＝ひだり→4，すすむ→6，みぎ→8，もどる→1", seen.get(3) == [(5, 4), (2, 6), (9, 8), (10, 1)], str(seen.get(3)))
i_walk = len(log)
# --- 2) 持ち物
press("a", 5, 60); st = nes.save_state(); walked = V()
nes.poke(0x4EE, 5)
for i, k in enumerate((0, 3, 4, 8, 16)): nes.poke(0x4EF + i, k)
nes.poke(0x3E0, 7); run(6); items = V()
press("b", 5, 40); press("right")
for i in range(5): press("down")
press("a", 5, 200); nes.screenshot(os.path.join(OUT, "game_items.png")); print("   持ち物を キンカ(7)・マッチ・かぎ・うきわ・つうこうしょう にした「もちもの」の画面：game_items.png（目で確認）")
def S(name, query, data): r = shot(GID, os.path.join(OUT, name + ".png"), query, json.dumps(data)); print(name, r["errors"] if r else r)
steps = [{"v": x, "wait": 1} for x in log[:i_walk]]
S("01_title", "tab=0", {}); S("02_map_first", "tab=0", steps[:40]); S("03_map_walk", "tab=0", steps)
S("04_map_sel", "tab=0", steps + [{"tap": [30, 80]}]); S("05_map_mark", "tab=0", steps + [{"tap": [30, 80]}, {"tap": [280, 158]}, {"tap": [280, 158]}])
S("06_items_start", "tab=1", steps); S("07_items_some", "tab=1", steps + [{"v": items, "wait": 1}]); S("08_record", "tab=2", steps)
ch2 = dict(walked, chap=1, loc=3, mcnt=2, dcnt=2, mw0=2, mw1=10, md0=5, md1=1)
S("09_other_chapter", "tab=0", steps + [{"v": dict(ch2, mcnt=0), "wait": 1}] * 4 + [{"v": ch2, "wait": 1}] * 2)
names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
al = Image.new("RGB", (5 * 324, ((len(ims) + 4) // 5) * 244), (60, 60, 60))
for i, im in enumerate(ims): al.paste(im, ((i % 5) * 324 + 2, (i // 5) * 244 + 2))
al.save(os.path.join(OUT, "_all.png"))
print("全部 OK" if ok else "NG あり")
