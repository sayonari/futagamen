"""旅のできごとを本物のゲームで起こし，ゲームの値と下画面の記録（場所・聞いた話・おつかい・絵巻・図鑑）を確かめる．移動だけは座標の書きかえ
  python3 games/keru/verify_play.py [waza|temple|castle|body|field …]   （省略時は全部．1 組 1〜3 分）"""
from keru_sim import *

s = Play(); s.quest(); ck = s.ck; it = lambda: s.item; START = s.n.save_state(); P3D, P3E, P3F = 0x3D, 0x3E, 0x3F
def give(i): s.poke(0x76, i); s.poke(0x73, 0); s.run(12)
def cave(x, y): s.enter(x, y); s.leave()
def foe(n): return s.file["foe"].get(n) or {}
def new(f=0xFF):
    s.n.load_state(START); s.poke(P3F, f); s.run(30)
def chain(name, steps, a, b):
    """steps：[(すること, その後に持っているはずの物)]"""
    good = True
    for fn, want in steps:
        fn(); good &= want is None or it() == want
    ck("ワザ " + name, good and s.r(a) & b)
H, S, V = (lambda i: lambda: s.house(i)), (lambda i, f=None: lambda: s.spot(i, f)), (lambda v, d=13: lambda: s.shop(v, d))
def waza():
    new(); give(0); chain("センプウキャク", [(H(34), 14), (V(23), 2), (S(4), 3), (H(26), 13), (S(0), 12), (H(34), 0)], P3D, 2)
    chain("ニキキャク", [(V(32, 19), 22), (V(31, 19), 21), (S(5), 20), (H(41), 0)], P3D, 1)
    chain("ハイレンキャク", [(lambda: cave(9, 43), 30), (V(12), 31), (V(15), 33), (V(17), 34), (V(19), 35), (V(21), 37), (H(38), 0)], P3D, 16)
    chain("ヒエンキャク", [(H(44), 1), (V(1), 9), (H(44), 1), (V(14), 53), (H(44), 1), (V(30), 7), (H(44), 1), (V(29), 52), (H(44), None), (H(14), 4), (H(44), 0)], P3E, 16)
    chain("テンシンキャク", [(S(8), 32), (H(35), 0)], P3E, 8)
    chain("トウキャク", [(lambda: cave(113, 40), None), (V(11), 5), (V(24), 29), (S(7), 28), (lambda: cave(113, 40), 0)], P3D, 8)
    chain("シンキャク", [(V(3), 26), (V(0), 27), (H(2), 0)], P3D, 4)
    give(1); chain("レンキャク", [(S(9, 8), 0), (H(5), 49), (V(26), 48), (V(20), 47), (H(32), 0)], P3D, 128)
    give(0); chain("うしろひじうち", [(H(11), 25), (lambda: (s.warp(87, 25), s.run(40), s.house(9)), 24), (H(11), 0), (S(6), 23), (H(9), 0)], P3E, 1)
    chain("コウシュ", [(H(28), None), (S(12), 8), (H(28), 0)], P3E, 2)
    def genjo(): s.enter(*TB["house"][36]); s.press("a", 4, 120); s.press("b", 4, 120); s.leave()
    chain("ずつき", [(genjo, 66), (lambda: cave(29, 79), 0)], P3E, 4)
    give(1); chain("カンジ", [(V(32), 59), (V(29, 19), 58), (H(27), 57), (V(8), 56), (H(27), 55), (V(6), 54), (H(3), 0)], P3D, 32)
    def cane():
        s.town(31, 13); s.press("a", 4, 100); [s.press("b", 4, 110) for _ in range(4)]; s.talked(); s.out()
    give(1); chain("レンダ", [(cane, 42), (H(33), 41), (H(30), 40), (H(17), 39), (V(27), 38), (H(0), 0)], P3D, 64)
    def pork(): s.enter(*TB["house"][42]); [s.press(b, 4, 120) for b in "aabab"]; s.leave()
    give(1); chain("うしろげだんげり", [(pork, 64), (H(40), 0)], P3E, 32)
    ck("大ワザ 14 が全部そろった", s.r(P3D) == 255 and s.r(P3E) == 63); f = s.file
    ck("絵巻に 14 のワザ", sum(e["k"] == "w" for e in f["ev"]) == 14); ck("おつかいの記録", len(f["log"]) >= 50); ck("聞いた話が 家ごとに", all(f["pl"]["h%d" % i]["m"] for i in (34, 26, 41, 38, 44, 2, 32))); ck("店を書きとめ", f["pl"]["v23"]["s"].get("8"))
def temple():
    new(0); s.boost()
    for (x, y), ns in (((59, 7), "チンネン サロネン カンクネン"), ((86, 33), "ウンケイ リケイ ブンケイ"), ((12, 64), "ロースー マーボー テンシン"), ((73, 84), "チョウヒ カンウ チョウウン")):
        for n in ns.split():
            s.enter(x, y); b = s.fight(); s.leave(); ck(n + " に勝った", foe(n).get("w") == 1 and b["g"] > 0)
    ck("基本ワザ 12", s.r(P3F) == 255)
    s.town(0, 10); s.fight(weak=True); s.talked(); s.out(); ck("村の ケンシ キジョウ", foe("キジョウ").get("w") == 1); give(49); s.shop(3, 7); ck("長者が買いとる", it() == 1)
    s.boost(0, 12); s.town(1, 10); s.fight(lose=True); s.talked(); s.out(); ck("負けも書きとめる ブンレツ", foe("ブンレツ").get("l") == 1); s.boost(); give(0)
    s.town(26, 25); s.talked(); ck("合言葉を聞いた印", any(e["k"] for e in s.file["pw"])); s.poke(0x70, 28); s.run(150); s.fight(weak=True); s.talked(); ck("おちゃやで勝って おかね", it() == 1 or s.r(0x2C) != 2); s.poke(0x70, 22); s.run(150); s.fight(weak=True); s.talked(); ck("道場 ハクカイ", foe("ハクカイ").get("w") == 1)
    give(0); s.poke(0x70, 4); s.run(150); s.fight(weak=True)
    for _ in range(12):
        if s.sc == "field": break
        s.press("a", 4, 120)
    ck("うまやの フリーチケット", s.r(0x72) == 1 and foe("わかいもん").get("w") == 1)
def castle():
    new(); s.poke(P3E, 2); s.boost()
    for i, (it_, nm) in enumerate(((1, "センペイ"), (60, "オウテイ"), (50, "ロクテン"), (69, "ウンテイ"), (72, "トウゴウ"), (17, "リドウシ"), (0, "キョウイ"))):
        give(it_)
        if i == 6: s.shop(23, 19); s.spot(13)
        x, y = TB["gate"][i + 1]; s.enter(x, y)
        for _ in range(4):
            if s.sc == "battle" or s.sc == "field" and s.r(0x203) <= y: break
            s.press("a", 4, 110)
        s.run(20)
        for _ in range(2):
            if s.sc == "field": s.press("up", 25, 150)
        s.fight(weak=True); s.leave(); ck("%s に勝って くらい %d" % (nm, i + 1), foe(nm).get("w") == 1 and s.r(0x39) >> 2 & 7 == i + 1)
def body():
    new(); P = lambda: s.r(0x39) >> 5; s.poke(0x4E, 100, 0); cave(31, 110); ck("体力 250", s.r(0x4E) == 250)
    give(1); s.shop(2); s.house(18); ck("タオのミ 1", P() == 1); s.house(6); ck("タオのミ 2", P() == 2); cave(44, 70); ck("タオのミ 3", P() == 3); s.spot(20); ck("タオのミ 4", P() == 4); give(0); s.shop(4); ck("タオのミ 5", P() == 5)
    s.warp(*TB["spot"][21]); s.press("a", 4, 120); [s.press("b", 4, 120) for _ in range(9)]; ck("タオのミ 6", P() == 6); s.run(60); s.spot(19); s.spot(19) if P() < 7 else 0; ck("タオのミ 7", P() == 7)
    s.spot(14); ck("すばやさ 1", s.r(0x39) & 3 == 1); s.spot(15); ck("すばやさ 2", s.r(0x39) & 3 == 2); give(1); s.shop(22); s.house(12); ck("フエ", it() == 68); s.spot(16); ck("すばやさ 3", s.r(0x39) & 3 == 3)
    s.warp(*TB["spot"][17]); [s.press("a", 4, 110) for _ in range(14)]; ck("ジャンプ 1", s.r(0x47) == 1); [s.press("b", 4, 60) for _ in range(3)]; s.leave(); s.house(25); ck("ジャンプ 2", s.r(0x47) == 2); s.spot(18); ck("ジャンプ 3", s.r(0x47) == 3)
    s.poke(0x4E, 0xE7, 3); s.run(12); s.house(16); ck("キントウン", s.r(0xA3) == 1); ck("絵巻に のった", sum(e["k"] in "psjk" for e in s.file["ev"]) >= 14)
def field():
    new(); T = R.terrain(PRG); s.boost(7, 200); c = [(x, y) for y in range(60, 120) for x in range(4, 120) if all(T[y, x + d] == 10 for d in range(-3, 4))]; x, y = c[len(c) // 2]
    for lose in (False, True):
        give(9); s.warp(x, y); a = s.w(0x4E)
        for k in range(300):
            s.press("left" if k % 4 < 2 else "right", 16, 4)
            if s.text() or s.sc != "field": break
        if lose: s.poke(0x4C, 1, 0)
        s.fight(lose=lose, weak=not lose); [s.press("a", 4, 90) for _ in range(6)]; s.leave()
        if not lose: ck("さんぞくに勝つと 体力 %d→%d" % (a, s.w(0x4E)), s.w(0x4E) > a and foe("さんぞく").get("w") == 1)
        else: ck("負けると 持ち物を取られて わがやへ", (s.r(0x202), s.r(0x203)) == (42, 42) and it() == 1 and foe("さんぞく").get("l") == 1)
ck("手帳が開く", s.file and s.file["grow"][0]["hp"] == 10)
for k in sys.argv[1:] or ["waza", "temple", "castle", "body", "field"]: print("==", k); globals()[k](); json.dump(s.file, open(os.path.join(CACHE, "play_%s.json" % k), "w"), ensure_ascii=False); pickle.dump(s.n.save_state(), open(os.path.join(CACHE, "play_%s.st" % k), "wb"))
sys.exit(not s.done())
