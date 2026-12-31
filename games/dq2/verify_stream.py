"""宴（日誌・きょうの冒険・ビンゴ・お題・伏せる切り替え）の自動試験：本物の ROM を動かして確かめる．部品は games/dq1/stream_lib.py
  python3 tools/build.py dq2 && python3 games/dq2/verify_stream.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
import warp
s = Show("dq2"); nes = s.nes; W = warp.warp_state(nes); PARTY = [(0x63F, 0x84), (0x651, 0x84)]; R = rows("dq2")


def w16(a, v): nes.poke(a, v & 255); nes.poke(a + 1, v >> 8)
def r16(a): return int(nes.ram[a]) | int(nes.ram[a + 1]) << 8
def battling(): return nes.ram[0x8E] != 0 and nes.ram[0x94] == 4
def line(t): return bytes(R[c] for c in t) in nes.vpeek(0x2220, 352).tobytes()
def strong(hp=None):
    def f():
        if battling():
            for c in range(3): nes.poke(0x638 + 18 * c, 200)
        if hp:
            for c in range(3): w16(0x63B + 18 * c, hp)
    return f
def fight(limit=6000):
    for _ in range(limit // 30):
        s.run(4, "a"); s.run(26)
        if not battling(): break
    s.run(90)
def go(m, x, y, f=150, pokes=PARTY): warp.warp(nes, W, m, x, y, f, pokes=pokes); s.first = True; s.run(60)
def meet():
    for i in range(500):
        s.run(16, "left" if i // 4 % 2 == 0 else "right"); s.run(8)
        if battling(): return True


print("1. 始まりと，戦い")
go(1, 180, 60); s.check(s.has("冒険の はじまり"), "日誌が始まる：%s" % s.log()); s.bingo("w3", "k10", "crt", "trp", "fle", "wip", "g77", "inn", "buy", "sel", "use", "wrp", "cln", "one", "psn", "joi", "die", "lv1", "ar3", "m3", "cst", "nw1", "mix", "ddg")
s.check(meet(), "敵に会った"); before = nes.save_state(); s.keep = strong(28); fight(); s.keep = None; k = s.c("kill"); seen = s.js("(function(){var q=JSON.parse(localStorage.getItem('dq2_ds')).kills,n=0;for(var i in q)n+=q[i];return n})()")
s.check(s.c("win") == 1 and k == seen > 0, "1 勝，倒した数 %d（図鑑の数 %d）" % (k, seen)); s.check(s.c("gin") == r16(0x624) > 0, "稼いだゴールド %d（ゲーム %d）" % (s.c("gin"), r16(0x624))); s.check(any("を たおした" in a for a, _ in s.log()), "日誌：%s" % s.log()[-1][0])

print("2. 巻き戻し")
s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0 and s.st()["rew"] == 1, "戦いの途中へ戻すと，数も戻る"); s.keep = strong(28); fight(); s.keep = None; s.check(s.c("win") == 1 and s.c("kill") == k, "もう一度勝って 1 勝・%d ひき（二重にならない）" % s.c("kill"))
s.js("UT.flush()"); store = s.ask(store=1)["store"]; a = nes.save_state(); s.close(); s.open(store=store); s.load(a); s.run(60); s.check(s.c("win") == 1 and s.st()["bingo"]["c"][0] == "w3" and s.st()["rew"] == 1, "閉じて続きから：日誌・数・ビンゴが残る"); s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0, "再開したあとの巻き戻しでも，数が戻る")

print("3. レベルアップ，MP，会心の一撃，まわりこまれる，にげる")
nes.poke(0x633, 11); nes.poke(0x645, 0); s.first = True; s.keep = strong(28); fight(); s.keep = None; s.run(200); s.check(s.c("lv") >= 1 and s.has("レベル2に なった"), "レベルアップ：%s" % [a for a, x in s.log() if "レベル" in a])
t = s.lucky("battle1", lambda: [w16(0x63B + 18 * c, 200) for c in range(3)], lambda: s.keys("a w10 a w10 a w10 a w10 a w10 a w10 a w10"), lambda: line("かいしんの"), 40); s.check(t >= 0 and s.c("crit") >= 1, "会心の一撃（%d 通り目，数 %d）" % (t, s.c("crit")))
t = s.lucky("rpg_bt8", lambda: None, lambda: s.keys("down a w60"), lambda: line("まわりこ")); s.check(t >= 0 and s.c("trap") == 1, "まわりこまれる（%d 通り目，数 %d）" % (t, s.c("trap")))
t = s.lucky("rpg_bt8", lambda: None, lambda: s.keys("down a w60"), lambda: line("にけたした") and not line("まわりこ") and not battling()); f0 = s.c("flee"); s.check(t >= 0 and f0 >= 1, "にげる（%d 通り目，%d 回）" % (t, f0))

import capture_mons as cm
S0 = cm.encounter(nes); s.js("(function(){var b=UT.dbg().st.bingo;b.c[23]='ran';delete b.m[23]})()")
def foe(m, n): s.load(S0); [nes.poke(cm.KIND + 11 * g, m if g == 0 else 0xFF) or nes.poke(cm.NUM + 11 * g, n if g == 0 else 0) for g in range(4)]
def tough():
    if s.n % 20: return
    for c in range(3): r16(0x63B + 18 * c) and w16(0x63B + 18 * c, 200)
    if battling() and nes.ram[0x692] < 4: w16(0x693, 5)
for t in range(10):                                                # はぐれメタル：にげるまで戦う（メタルスライムは，試した範囲ではにげなかった）
    foe(66, 1); s.keep = tough; s.run(200 + t * 7); f0 = s.c("flee")
    for _ in range(200):
        s.run(4, "a"); s.run(26)
        if not battling(): break
    s.run(60)
    if "ran" in s.marked(): break
s.check("ran" in s.marked() and s.c("flee") == f0 and not s.c("k66"), "敵がにげたときは，にげた数にも倒した数にも入れない（%d 回目）" % (t + 1)); s.keep = None

print("4. 全滅")
go(1, 180, 60); w16(0x624, 300); s.run(30); meet(); s.run(200); wins = s.c("win"); s.keep = lambda: [w16(0x63B + 18 * c, min(1, r16(0x63B + 18 * c))) for c in range(3)]
for i in range(400):
    s.run(4, "a"); s.run(26)
    if s.c("wipe"): break
s.keep = None; s.run(100)
for _ in range(30): s.keys("a w60")
s.check(s.c("wipe") == 1 and s.has("全滅した") and s.c("win") == wins, "全滅 1 回：%s" % [a for a, x in s.log()[-4:]]); s.check(s.c("die") == 3 and s.has("トンヌラが たおれた"), "仲間がたおれた数 %d" % s.c("die")); s.check(s.c("gout") == 0 and r16(0x624) == 150, "半分になったゴールド（%d）を，使ったお金に数えない（%d）" % (r16(0x624), s.c("gout")))

print("5. 宿屋と店")
go(5, 17, 15); w16(0x624, 500); w16(0x63B, 5); s.run(20); s.run(16, "right"); s.run(20); s.keys("a w30 a w100 a w200 a w200 a w200 a w200"); s.check(s.c("inn") == 1 and s.has("宿屋に 泊まった"), "宿屋（ゴールド %d，HP %d）" % (r16(0x624), r16(0x63B)))
go(5, 6, 5); w16(0x624, 900); s.run(20); s.run(16, "up"); s.run(20); s.keys("a w30 a w100 a w140 a w140 a w140 a w200"); s.check(s.c("buy") == 1 and s.has("こんぼうを 買った"), "買う：%s" % s.log()[-1][0])

go(5, 6, 19); w16(0x624, 500); nes.poke(0x601, 60); s.run(20); s.run(16, "left"); s.run(20); s.keys("a w30 a w120 down w20 a w140 a w140 down a w140 a w140 a w140"); s.run(300); s.check(s.c("sell") == 1, "売る（ゴールド %d）" % r16(0x624))

print("6. どく，仲間，歩く，着く，とぶ")
go(1, 215, 64, pokes=[]); s.run(60); nes.poke(0x63F, 0x84); s.run(60); s.check(s.has("トンヌラが 仲間に なった！") and "joi" in s.marked(), "仲間が増える（印を書いて作った場面）"); nes.poke(0x62D, int(nes.ram[0x62D]) | 0x20); s.run(30); s.check("psn" in s.marked(), "どく（状態の印を書いて作った場面）"); nes.poke(0x62D, int(nes.ram[0x62D]) & ~0x20); s0 = s.c("step")
for tx, ty in [(215, 60), (214, 60), (214, 59)]:
    for _ in range(40):
        x, y = int(nes.ram[0x16]), int(nes.ram[0x17])
        if nes.ram[0x31] != 1 or (x, y) == (tx, ty): break
        s.run(18, "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"); s.run(12)
        if battling(): s.keep = strong(28); fight(); s.keep = None
s.run(200); s.check(nes.ram[0x31] == 3 and s.has("ローレシアのしろに 着いた"), "城に着いた：%s" % s.log()[-1][0]); s.check(s.c("step") - s0 >= 5, "歩数 %d" % (s.c("step") - s0))
go(1, 180, 60, pokes=[]); s.run(30); nes.poke(0x601, 53); s.run(30); s.keys("a w30 right down a w40"); s.keys("down a w40 a w60 a w400"); s.run(200); s.check(s.c("warp") == 1, "キメラのつばさ：(%d,%d) へ，とんだ %d" % (nes.ram[0x16], nes.ram[0x17], s.c("warp")))
w16(0x624, 177); s.run(30); s.check("g77" in s.marked(), "所持金の末尾 77"); print("  ビンゴの印：", s.marked())

print("7. カード，お題，数え直し")
s.tap("tab:6"); common(s, "UTD.cells({boss:{},heal:1,party:1,poison:1,sleep:1,metal:[48],foes:[1,2,3,4,5,6,7,8,9,10,11].map(function(i){return [i,'x',0]})})")
s.load("rpg_bt8"); s.run(12); odai(s, "ns3"); n0 = s.c("cast"); m0 = int(nes.ram[0x64F]); s.keys("a w30 a w60 down a w40 a w40 a w40 a w40 a w40 a w40"); s.run(900); print("  トンヌラの MP %d → %d" % (m0, nes.ram[0x64F])); s.check(s.c("cast") > n0 and s.st()["odai"]["s"] == "ng", "味方が じゅもんを使うと しっぱい（数 %d → %d）" % (n0, s.c("cast")))

print("8. 伏せる切り替え")
s.redraw(); go(1, 200, 56); s.tap("tab:0"); s.check("ムーンペタ" in s.texts(), "初めは名前を見せる"); s.tap("tab:6"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); a = s.texts(); s.check("ムーンペタ" not in a and "ローレシアのしろ" in a, "まだの場所の名前だけ伏せる"); s.tap("tab:1"); s.tap("guide"); a = s.texts(); s.check("手がかりは ふせてあります" in a and not any("大灯台" in q for q in a), "紋章のてびきの手がかりを伏せる"); s.tap("guide")
go(44, 5, 5); s.tap("tab:0"); s.check("この 地図は ふせてあります" in s.texts(), "洞窟の地図を伏せる"); s.tap("tab:6"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); s.check("この 地図は ふせてあります" not in s.texts(), "もどすと見える"); s.tap("tab:6"); s.tap("ut:sub4"); s.tap("ut:set:pw")
s.load("samal_king"); s.run(30); s.keys("a w30 a w60")
for _ in range(40): s.run(10, "a"); s.run(30)
s.tap("tab:4"); pw = s.js("(JSON.parse(localStorage.getItem('dq2_ds')).pw[0]||{s:''}).s"); a = s.texts(); s.check(len(pw) >= 18 and "ふれている 間だけ 見えます" in a and not any(pw[:3] in q for q in a), "控えたじゅもん（%d 文字）を伏せる" % len(pw)); s.ask(tap="ut:peek"); a = s.texts(); s.check(sum(q in pw for q in a if len(q) == 1) >= len(pw), "ふれている間は見える"); s.ask(up=1); s.check("ふれている 間だけ 見えます" in s.texts(), "指を離すと，また伏せる")
s.done()
