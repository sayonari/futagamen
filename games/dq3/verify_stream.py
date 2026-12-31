"""宴（日誌・きょうの冒険・ビンゴ・お題・伏せる切り替え）の自動試験：本物の ROM を動かして確かめる．部品は games/dq1/stream_lib.py
  python3 tools/build.py dq3 && python3 games/dq3/verify_stream.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
import capture_mons as cm
s = Show("dq3"); nes = s.nes; R = rows("dq3"); S0 = cm.encounter(nes)      # S0：敵が出た瞬間


def w16(a, v): nes.poke(a, v & 255); nes.poke(a + 1, v >> 8)
def r16(a): return int(nes.ram[a]) | int(nes.ram[a + 1]) << 8
def battling(): return nes.ram[0x32] == 0xFD
def line(t): return bytes(R[c] for c in t) in nes.vpeek(0x2220, 352).tobytes()
def heal(n=4, hp=200):
    def f():
        for k in range(n):
            if r16(0x71C + 2 * k): w16(0x71C + 2 * k, hp)
        for k in range(8):
            if r16(0x500 + 2 * k) > 3: w16(0x500 + 2 * k, 3)
    return f
def fight(limit=9000):
    for _ in range(limit // 30):
        s.run(4, "a"); s.run(26)
        if not battling(): break
    s.run(120)
def meet():
    for i in range(500):
        s.run(16, "up" if i // 3 % 2 == 0 else "down"); s.run(16)
        if battling(): s.run(60); return True
def foe(m, n):
    s.load(S0); nes.poke(0x56D, m); nes.poke(0x571, n); [nes.poke(0x56D + k, 255) or nes.poke(0x571 + k, 0) for k in range(1, 4)]
def go(path):
    for tx, ty in path:
        for _ in range(60):
            x, y = int(nes.ram[0x30]), int(nes.ram[0x31])
            if (x, y) == (tx, ty): break
            s.run(16, "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"); s.run(8)


print("1. 始まりと，戦い")
s.load("world"); s.run(60); s.check(s.has("冒険の はじまり") or s.has("冒険の書を ひらいた"), "日誌が始まる：%s" % s.log()); s.bingo("w3", "k10", "crt", "trp", "fle", "wip", "g77", "inn", "buy", "sel", "use", "ngt", "cln", "one", "psn", "joi", "die", "lv1", "ar3", "m3", "cst", "nw1", "cal", "ngw")
s.check(meet(), "敵に会った"); before = nes.save_state(); g0 = r16(0x7AC); s.keep = heal(1); fight(); s.keep = None; k = s.c("kill"); seen = s.js("(function(){var q=JSON.parse(localStorage.getItem('dq3_ds')).kills,n=0;for(var i in q)n+=q[i];return n})()")
s.check(s.c("win") == 1 and k == seen > 0, "1 勝，倒した数 %d（図鑑の数 %d）" % (k, seen)); s.check(s.c("gin") == r16(0x7AC) - g0 > 0, "稼いだゴールド %d（ゲーム %d）" % (s.c("gin"), r16(0x7AC) - g0)); s.check(any("を たおした" in a for a, _ in s.log()), "日誌：%s" % s.log()[-1][0])

print("2. 巻き戻し")
s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0 and s.st()["rew"] == 1, "戦いの途中へ戻すと，数も戻る"); s.keep = heal(1); fight(); s.keep = None; s.check(s.c("win") == 1 and s.c("kill") == k, "もう一度勝って 1 勝・%d ひき（二重にならない）" % s.c("kill"))
s.js("UT.flush()"); store = s.ask(store=1)["store"]; a = nes.save_state(); s.close(); s.open(store=store); s.load(a); s.run(60); s.check(s.c("win") == 1 and s.st()["bingo"]["c"][0] == "w3" and s.st()["rew"] == 1, "閉じて続きから：日誌・数・ビンゴが残る"); s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0, "再開したあとの巻き戻しでも，数が戻る")

print("3. レベルアップ，会心の一撃，まわりこまれる，にげる，仲間を呼ぶ")
s.load(before); nes.poke(0x744, 28); s.keep = heal(1); fight(); s.keep = None; s.run(300); s.check(s.has("レベル") and s.c("lv") >= 1, "レベルアップ：%s" % [a for a, x in s.log() if "レベル" in a])
def hp200(): w16(0x71C, 200)
t = s.lucky("bt3", hp200, lambda: s.keys("a w10 a w60"), lambda: line("かいしんの"), 90); s.check(t >= 0 and s.c("crit") >= 1, "会心の一撃（%d 通り目，数 %d）" % (t, s.c("crit")))
t = s.lucky("bt3", hp200, lambda: s.keys("b w20 down a w60"), lambda: line("まわりこ"), 30); s.check(t >= 0 and s.c("trap") >= 1, "まわりこまれる（%d 通り目，数 %d）" % (t, s.c("trap")))
t = s.lucky("bt3", hp200, lambda: s.keys("b w20 down a w60"), lambda: line("にけたした") and not line("まわりこ") and not battling()); s.check(t >= 0 and s.c("flee") >= 1, "にげる（%d 通り目，%d 回）" % (t, s.c("flee")))
foe(64, 2); s.keep = lambda: [w16(0x71C, 250), nes.poke(0x73D, 0x80)] and [w16(0x500 + 2 * k, max(20, r16(0x500 + 2 * k))) for k in range(8) if nes.ram[0x531 + 2 * k] & 128]; s.run(100)
for _ in range(700):
    s.run(4, "a"); s.run(26)
    if int(nes.ram[0x535]) & 128: break
s.run(60); k0 = s.c("kill"); n = sum(1 for k in range(8) if nes.ram[0x531 + 2 * k] & 128); s.check(n >= 3 and "cal" in s.marked(), "敵が仲間を呼ぶ（いま %d ひき）" % n); s.keep = lambda: [w16(0x71C, 250), nes.poke(0x73D, 0x80), nes.poke(0x704, 255)] and [w16(0x500 + 2 * k, min(2, r16(0x500 + 2 * k))) for k in range(8) if nes.ram[0x531 + 2 * k] & 128]; w0 = s.c("win"); fight(20000); s.keep = None; s.check(s.c("win") == w0 + 1 and s.c("kill") - k0 >= n, "呼ばれた敵も倒した数に入る（%d）" % (s.c("kill") - k0))

s.js("(function(){var b=UT.dbg().st.bingo;b.c[23]='ran';delete b.m[23]})()")
for t in range(8):                                                 # メタルスライム：にげるまで戦う
    foe(49, 1); s.keep = lambda: [w16(0x71C, 250)] and [w16(0x500, 4) if nes.ram[0x531] & 128 else 0]; s.run(100 + t * 7); f0 = s.c("flee")
    for _ in range(160):
        s.run(4, "a"); s.run(26)
        if not battling(): break
    s.run(60)
    if "ran" in s.marked(): break
s.check("ran" in s.marked() and s.c("flee") == f0, "敵がにげたときは，にげた数に入れない（%d 回目）" % (t + 1)); s.keep = None

print("4. 全滅")
s.load("rpg_party_battle"); s.run(30); nes.poke(0x7AC, 200); s.run(30); wins = s.c("win"); g0 = s.c("gout"); s.keep = lambda: [w16(0x71C + 2 * k, min(1, r16(0x71C + 2 * k))) for k in range(4)]
for i in range(500):
    s.run(4, "a"); s.run(26)
    if s.c("wipe"): break
s.keep = None; s.run(100)
for _ in range(30): s.keys("a w60")
s.check(s.c("wipe") == 1 and s.has("全滅した") and s.c("win") == wins, "全滅 1 回：%s" % [a for a, x in s.log()[-6:]]); s.check(s.c("die") == 4, "仲間がたおれた数 %d" % s.c("die")); s.check(s.c("gout") == g0, "半分になったゴールド（%d）を，使ったお金に数えない" % r16(0x7AC))

print("5. 宿屋と店"); P = [(9, 33), (6, 33), (6, 29)]
s.load("ext_right"); s.run(20); s.keys("b w20 b w20"); go(P + [(13, 29), (13, 34)]); w16(0x7AC, 500); w16(0x71C, 3); s.run(16, "left"); s.run(20); n0 = s.c("inn"); s.keys("a w30 a w120 a w200 a w200 a w200"); s.check(s.c("inn") == n0 + 1 and s.has("宿屋に 泊まった"), "宿屋（ゴールド %d，HP %d）" % (r16(0x7AC), r16(0x71C)))
s.load("ext_right"); s.run(20); s.keys("b w20 b w20"); go(P + [(10, 29), (10, 28)]); w16(0x7AC, 900); s.run(16, "up"); s.run(20); n0 = s.c("buy"), s.c("sell"); s.keys("a w30 a w120 a w140 a w140 a w140"); s.check(s.c("buy") == n0[0] + 1, "買う（ゴールド %d）" % r16(0x7AC))
s.load("ext_right"); s.run(20); s.keys("b w20 b w20"); go(P + [(10, 29), (10, 28)]); w16(0x7AC, 900); s.run(16, "up"); s.run(20); n0 = s.c("sell"); s.keys("a w30 a w120 down w10 a w140 a w140 a w140 a w140"); s.run(300); s.check(s.c("sell") == n0 + 1, "売る（ゴールド %d）" % r16(0x7AC))

print("6. 仲間，どく，じゅもん，夜，歩く，着く")
s.load("ext_play"); s.run(60); nes.poke(0x7B4, 0xFF); s.first = True; s.run(60); nes.poke(0x7B4, 3); s.run(60); s.check(s.has("スミスが 仲間に なった！"), "仲間が増える（並びの印を書いて作った場面）"); nes.poke(0x73D, 0xA0); s.run(30); s.check("psn" in s.marked(), "どく（状態の印を書いて作った場面）")
s.load("world"); s.run(30); nes.poke(0x6DF, 118); s.run(12); s0 = s.c("step")
for i in range(8):
    s.run(16, "up" if i // 2 % 2 == 0 else "down"); s.run(16)
    if battling(): s.keep = heal(1); fight(); s.keep = None
s.check(nes.ram[0x6DF] > 120 and s.c("night") == 1 and "ngt" in s.marked(), "歩いて夜になる（時刻 %d，歩数 %d）" % (nes.ram[0x6DF], s.c("step") - s0)); s.check(s.c("step") > s0, "歩数を数える")
import capture_tiles as ct
S = ct.ret_state(nes); ct.view(nes, S, 171, 218); s.first = True; s.run(60); s.js("UT.dbg().st.arr=''")
for _ in range(6):
    if nes.ram[0x9A]: break
    s.run(16, "right"); s.run(16)
    if battling(): s.keep = heal(1); fight(); s.keep = None
s.run(200); s.check(nes.ram[0x9A] != 0 and s.has("アリアハンに 着いた"), "町に着いた：%s" % s.log()[-1][0])
s.check(s.c("warp") == 0, "歩いただけで，とんだと数えない"); w16(0x7AC, 177); s.run(30); s.check("g77" in s.marked(), "所持金の末尾 77"); print("  ビンゴの印：", s.marked())

print("7. カード，お題，数え直し")
s.tap("tab:6"); common(s, "UTD.cells({boss:{},heal:1,party:1,night:1,call:1,poison:1,sleep:1,metal:[48],foes:[1,2,3,4,5,6,7,8,9,10,11].map(function(i){return [i,'x',0]})})")
s.load("bt4"); s.run(20); odai(s, "nf1"); s.keep = heal(1); fight(); s.keep = None; s.check(s.st()["odai"]["s"] == "ok", "にげない → たっせい（%s）" % s.st()["odai"]["s"])
s.load("bt7"); s.run(20); odai(s, "ns3"); n0 = s.c("cast"); m0 = r16(0x72C); s.keep = hp200; s.keys("b w20 down a w40 a w40 a w60 a w60"); s.run(600); s.keep = None; s.check(s.c("cast") == n0 + 1 and s.st()["odai"]["s"] == "ng", "じゅもんを使うと しっぱい（MP %d → %d，数 %d）" % (m0, r16(0x72C), s.c("cast") - n0))

print("8. 伏せる切り替え")
s.redraw(); s.load("world"); s.run(30); s.tap("tab:0"); s.check("レーベ" in s.texts(), "初めは名前を見せる"); s.tap("tab:6"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); a = s.texts(); s.check("レーベ" not in a and "アリアハン" in a, "まだの場所の名前だけ伏せる"); s.tap("tab:4"); s.check("？" in s.texts(), "図鑑")
s.load("tr_tower"); s.run(60); s.tap("tab:0"); s.check("この 地図は ふせてあります" in s.texts(), "塔の地図を伏せる（マップ %d）" % nes.ram[0x8B]); s.tap("tab:6"); s.tap("ut:sub4"); s.check(not any("じゅもんを ふせる" in q for q in s.texts()), "ふっかつのじゅもんの無い作品では，その切り替えを出さない"); s.tap("ut:set:spoil"); s.tap("tab:0"); s.check("この 地図は ふせてあります" not in s.texts(), "もどすと見える")
s.done()
