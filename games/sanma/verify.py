"""番地の検算と，確認用の画像づくり．  .cache/venv/bin/python games/sanma/verify.py   （先に tools/build.py sanma）
実際に操作した流れ（事務所 → 地図 → おはか → こうすけの話 → ミニゲーム）の RAM を 6 コマごとに記録し，
  1) 場所番号 $1D，バンク $FB，話し手 $3E が予想どおりの値になるか，地図の升目の表（ROM）と位置が合うかを見る
  2) 持ち物のビット（$0409／$040A）を 1 つずつ立てて，ゲームの「もちもの」にその物だけが出るのを画像にする（items_game.png）
  3) 記録を下画面にそのまま流して .cache/sanma/shots/ に画像を作る（_all.png が一覧）
前提：.cache/sanma/s1.st（名前入力のあと，事務所でコマンドを選べる状態）"""
import json
from sn import *
sys.path.insert(0, os.path.join(ROOT, "tools"))
from shot import shot
pts = gamelib.points(gamelib.game(GID)); OUT = os.path.join(C, "shots"); log = []; ok = True
P = prg(); GRID = P[0x1F2CF:0x1F2CF + 56]
def V(): r = nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n].tobytes())
def run(n):
    for _ in range(0, n, 6): nes.run(6); log.append(V())
def press(b, n=5, after=60): nes.hold(b); run(n); nes.pad = 0; run(after)
def check(name, cond, detail=""):
    global ok; ok = ok and bool(cond); print("%s %s %s" % ("OK " if cond else "NG ", name, detail))
def cell(v): return GRID[((v["sy"] + 16) >> 5) * 8 + ((v["sx"] + 4) >> 5)]
nes.run(200); v = V(); check("タイトル：$FB=0", v["bank"] == 0, str(v))
load("s1"); run(60); v = V(); check("事務所：$FB=4，場所 $1D=1，話し手 0（さんま）", (v["bank"], v["place"], v["who"]) == (4, 1, 0), str(v)); nes.screenshot(os.path.join(OUT, "game_office.png"))
press("a", 5, 120); v = V(); check("地図：$FB=1，位置 (132,87)，升目の表のその升＝1（事務所）", (v["bank"], v["sx"], v["sy"], cell(v)) == (1, 0x84, 0x57, 1), str(v) + " 升=%02X" % cell(v))
press("down", 30, 12); press("left", 200, 12); press("right", 60, 12); press("left", 200, 12); press("up", 100, 12); v = V()
check("左へ歩いた先：升目の表のその升＝$21", cell(v) == 0x21, "位置 (%d,%d) 升=%02X" % (v["sx"], v["sy"], cell(v))); nes.screenshot(os.path.join(OUT, "game_map.png")); i_map = len(log)
press("a", 5, 240); v = V(); check("おはか：$FB=4，場所 $1D=$21，話し手 29（こうすけ）", (v["bank"], v["place"], v["who"]) == (4, 0x21, 29), str(v)); nes.screenshot(os.path.join(OUT, "game_grave.png")); i_grave = len(log)
for _ in range(7): press("a", 5, 150)
run(300); v = V(); check("ミニゲーム：$FB=8", v["bank"] == 8, str(v)); nes.screenshot(os.path.join(OUT, "game_mini.png")); run(300); i_mini = len(log)
json.dump(log, open(os.path.join(C, "play_log.json"), "w"))
# --- 持ち物：事務所でカーソルを「もちもの」に合わせ，ビットを 1 つ立てて開く
load("s1"); nes.run(60); nes.press("right", 5, 20); nes.press("down", 5, 20); bag = nes.save_state(); crops = []
nes.press("a", 5, 120); v0 = V(); check("何も持っていない：$0409=$040A=0 で「まだ なんにももっていませんよ」", (v0["inv1"], v0["inv2"]) == (0, 0)); crops.append(Image.fromarray(nes.frame[24:152, 16:256]))
for a in (0x409, 0x40A):
    for bit in range(8):
        nes.load_state(bag); nes.run(1); nes.poke(a, 1 << bit); nes.run(5); A(120); A(120); nes.press("down", 5, 30); A(120); crops.append(Image.fromarray(nes.frame[24:152, 16:256]))
nes.load_state(bag); nes.run(1); nes.poke(0x409, 0x86); nes.poke(0x40A, 0x41); nes.run(5); some = V(); A(120); A(120); nes.press("down", 5, 30); A(120); crops.append(Image.fromarray(nes.frame[24:152, 16:256]))
sh = Image.new("RGB", (240 * 6, 128 * 3))
for i, c in enumerate(crops): sh.paste(c, ((i % 6) * 240, (i // 6) * 128))
sh.save(os.path.join(OUT, "items_game.png")); print("   items_game.png：1 枚め＝なし，2〜17 枚め＝$0409 のビット 0〜7，$040A のビット 0〜7，18 枚め＝$0409=$86，$040A=$41")
# --- 下画面
def S(name, query, data): r = shot(GID, os.path.join(OUT, name + ".png"), query, json.dumps(data)); print(name, r["errors"] if r else r)
steps = [{"v": x, "wait": 1} for x in log]
office = log[5]
S("01_title", "tab=0", {})
S("02_place_map", "tab=0", steps[:i_map]); S("03_map_walk", "tab=3", steps[:i_map])
S("04_place_grave", "tab=0", steps[:i_grave]); S("05_people", "tab=1", steps[:i_grave] + [{"tap": [60, 45]}]); S("06_map_grave", "tab=3", steps[:i_grave])
S("07_items_none", "tab=2", steps[:i_grave])
S("08_items_some", "tab=2", [{"v": office}, {"v": dict(office, inv1=0x02)}, {"v": dict(office, place=0x21, inv1=0x82)}, {"v": dict(office, inv1=0x86, inv2=0x41)}, {"v": dict(office, inv1=0x84, inv2=0x41)}])
S("09_items_all", "tab=2", [{"v": office}, {"v": dict(office, inv1=0xFF, inv2=0xFF)}])
S("10_record_mini", "tab=4", steps[:i_mini]); S("11_place_end", "tab=0", steps)
S("12_map_villa", "tab=3", [{"v": dict(office, bank=4, place=5)}, {"v": dict(office, bank=1, place=5, sx=100, sy=80)}])
S("13_place_many", "tab=0", [{"v": dict(office, place=n)} for n in (1, 0x21, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24, 25, 0x22, 9)])
S("14_map_many", "tab=3", [{"v": dict(office, place=n)} for n in (1, 0x21, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24, 25, 0x22)] + [{"v": dict(office, bank=1, place=1, sx=132, sy=87)}])
names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
al = Image.new("RGB", (5 * 324, ((len(ims) + 4) // 5) * 244), (60, 60, 60))
for i, im in enumerate(ims): al.paste(im, ((i % 5) * 324 + 2, (i // 5) * 244 + 2))
al.save(os.path.join(OUT, "_all.png"))
print("全部 OK" if ok else "NG あり")
