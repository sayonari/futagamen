"""宴（日誌・きょうの冒険・ビンゴ・お題・伏せる切り替え）の自動試験：本物の ROM を動かして確かめる．部品は games/dq1/stream_lib.py
  python3 tools/build.py dq4 && python3 games/dq4/verify_stream.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "dq1")); sys.path.insert(0, HERE)
from stream_lib import *
import capture_mons as cm
s = Show("dq4"); nes = s.nes; R = rows("dq4"); S0 = cm.encounter(nes); RY = 0x60B5      # RY：ライアンの記録の先頭．S0：敵が出る少し前


def r8(a): return int(nes.peek(a)[0])
def r16(a): return r8(a) | r8(a + 1) << 8
def w16(a, v): nes.wpoke(a, v & 255); nes.wpoke(a + 1, v >> 8)
def battling(): return r8(0x7205) == 0 and (r8(0x7200) == 0xFF or r8(0x7200) < 8) and r8(0x7206) != 0
def line(t): return bytes(R[c] + 1 for c in t) in nes.vpeek(0x2220, 352).tobytes()
def heal(hp=200, foe=3):
    def f():
        if s.n % 10: return
        for k in range(8):
            o = 0x6001 + 30 * k
            if r16(o + 1): w16(o + 1, hp)
        if battling():
            for k in range(8):
                if r16(0x7274 + 14 * k + 10) > foe: w16(0x7274 + 14 * k + 10, foe)
    return f
def inb(): return s.js("!!UT.dbg().battle")
def fight(limit=9000):
    for _ in range(limit // 30):
        s.run(4, "a"); s.run(26)
        if not inb(): break
    s.run(120)
def meet():
    for i in range(900):
        s.run(16, "left" if i // 6 % 2 else "right"); s.run(4)
        if inb(): s.run(200); return True
def foe(m, n):
    s.load(S0); nes.wpoke(cm.KIND, m); nes.wpoke(cm.NUM, n); [nes.wpoke(cm.KIND + k, 255) or nes.wpoke(cm.NUM + k, 0) for k in range(1, 4)]
def go(path):
    for tx, ty in path:
        for _ in range(60):
            x, y = int(nes.ram[0x44]), int(nes.ram[0x45])
            if (x, y) == (tx, ty): break
            s.run(16, "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"); s.run(8)


print("1. 始まりと，戦い")
s.load("king"); s.run(60); s.check(s.has("冒険の はじまり"), "日誌が始まる：%s" % s.log()); s.bingo("w3", "k10", "crt", "trp", "fle", "wip", "g77", "inn", "buy", "sel", "use", "ngt", "cln", "one", "psn", "joi", "die", "lv1", "ar3", "m3", "cst", "nw1", "cal", "mrn")
s.load("w1"); s.run(60); s.check(meet(), "敵に会った"); before = nes.save_state(); g0 = r16(0x6157); s.keep = heal(27); fight(); s.keep = None; k = s.c("kill"); seen = s.js("(function(){var q=JSON.parse(localStorage.getItem('dq4_ds')).kills,n=0;for(var i in q)n+=q[i];return n})()")
s.check(s.c("win") == 1 and k == seen > 0, "1 勝，倒した数 %d（図鑑の数 %d）" % (k, seen)); s.check(s.c("gin") == r16(0x6157) - g0 > 0, "稼いだゴールド %d（ゲーム %d）" % (s.c("gin"), r16(0x6157) - g0)); s.check(any("を たおした" in a for a, _ in s.log()), "日誌：%s" % s.log()[-1][0])

print("2. 巻き戻し")
s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0 and s.st()["rew"] == 1, "戦いの途中へ戻すと，数も戻る（勝ち %d，倒した %d，時を戻した %d）" % (s.c("win"), s.c("kill"), s.st()["rew"])); s.keep = heal(27); fight(); s.keep = None; s.check(s.c("win") == 1 and s.c("kill") == k, "もう一度勝って 1 勝・%d ひき（二重にならない）" % s.c("kill"))
s.js("UT.flush()"); store = s.ask(store=1)["store"]; a = nes.save_state(); s.close(); s.open(store=store); s.load(a); s.run(60); s.check(s.c("win") == 1 and s.st()["bingo"]["c"][0] == "w3" and s.st()["rew"] == 1, "閉じて続きから：日誌・数・ビンゴが残る"); s.load(before); s.run(30); s.check(s.c("win") == 0 and s.c("kill") == 0, "再開したあとの巻き戻しでも，数が戻る")

print("3. レベルアップ，会心の一撃，まわりこまれる，にげる，仲間を呼ぶ")
s.load("btl0"); s.run(20); w16(RY + 16, 17); s.first = True; s.run(12); s.keep = heal(27); fight(); s.keep = None; s.run(300); s.check(s.has("レベル") and s.c("lv") >= 1, "レベルアップ（経験値 %d）：%s" % (r16(RY + 16), [a for a, x in s.log() if "レベル" in a]))
t = s.lucky("bz9", lambda: None, lambda: s.keys("a w20 a w60"), lambda: line("かいしんの"), 120); s.check(t >= 0 and s.c("crit") >= 1, "会心の一撃（%d 通り目，数 %d）" % (t, s.c("crit")))
t = s.lucky("bz9", lambda: None, lambda: s.keys("down a"), lambda: line("まわりこ")); s.check(t >= 0 and s.c("trap") >= 1, "まわりこまれる（%d 通り目，数 %d）" % (t, s.c("trap")))
s.keep = None; t = s.lucky("bz9", lambda: None, lambda: s.keys("down a w60"), lambda: r8(0x7205) != 0, wait=16); s.check(t >= 0 and s.c("flee") >= 1, "にげる（%d 通り目，%d 回）" % (t, s.c("flee")))
foe(50, 2); s.run(100); s.keep = heal(250, 30)
for _ in range(500):
    s.run(4, "a"); s.run(26)
    if "cal" in s.marked(): break
s.run(120); s.check("cal" in s.marked(), "敵が仲間を呼ぶ"); s.keep = heal(250, 30); s.js("(function(){var b=UT.dbg().st.bingo;b.c[23]='ran';delete b.m[23]})()")
for t in range(8):                                                 # メタルスライム：にげるまで戦う
    foe(92, 1); s.run(100 + t * 7); f0 = s.c("flee")
    for _ in range(160):
        s.run(4, "a"); s.run(26)
        if s.n and not inb() and _ > 12: break
    s.run(60)
    if "ran" in s.marked(): break
s.check("ran" in s.marked() and s.c("flee") == f0, "敵がにげたときは，にげた数に入れない（%d 回目）" % (t + 1)); s.keep = None

print("4. 全滅")
s.load("rpg_bt0"); s.run(60); w16(0x6157, 200); s.run(30); wins = s.c("win"); g0 = s.c("gout")
def weak():
    for k in range(8):
        if r16(0x6001 + 30 * k + 1) > 1: w16(0x6001 + 30 * k + 1, 1)
    for k in range(8):
        if battling() and r8(0x7274 + 14 * k + 6) & 128 and r16(0x7274 + 14 * k + 10): w16(0x7274 + 14 * k + 10, 200)
s.keep = weak
for i in range(700):
    s.run(4, "a"); s.run(26)
    if s.c("wipe"): break
s.keep = None; s.run(100)
for _ in range(30): s.keys("a w60")
s.check(s.c("wipe") == 1 and s.has("全滅した") and s.c("win") == wins, "全滅 1 回：%s" % [a for a, x in s.log()[-6:]]); s.check(s.c("die") == 4, "仲間がたおれた数 %d" % s.c("die")); s.check(s.c("gout") == g0, "減ったゴールド（いま %d）を，使ったお金に数えない" % r16(0x6157))

print("5. 宿屋と店")
s.load("town"); s.run(20); go([(19, 33)]); w16(0x6157, 500); w16(RY + 1, 3); s.run(16, "right"); s.run(20); n0 = s.c("inn"); s.keys("a w30 a w120 a w200 a w200 a w200"); s.check(s.c("inn") == n0 + 1 and s.has("宿屋に 泊まった"), "宿屋（ゴールド %d，HP %d）" % (r16(0x6157), r16(RY + 1)))
s.load("town"); s.run(20); go([(19, 21), (22, 21)]); w16(0x6157, 900); s.run(16, "right"); s.run(20); n0 = s.c("buy"); s.keys("a w30 a w120 a w140 a w140 a w140 a w140"); s.check(s.c("buy") == n0 + 1, "買う（ゴールド %d）" % r16(0x6157))
s.load("town"); s.run(20); go([(19, 21), (22, 21)]); w16(0x6157, 900); s.run(16, "right"); s.run(20); n0 = s.c("sell"); s.keys("a w30 a w120 down w10 a w140 a w140 a w140 a w140 a w140"); s.run(300); s.check(s.c("sell") == n0 + 1, "売る（ゴールド %d）" % r16(0x6157))

print("6. 仲間，どく，夜，歩く，着く")
s.load("town"); s.run(60); st = nes.save_state(); [nes.wpoke(0x610F + i, v) for i, v in enumerate((0x80, 33, 0, 12, 0, 0xC5))]; nes.wpoke(0x616B, 0x89); s.run(90); s.check(s.has("ホイミンが 仲間に なった！"), "仲間が増える（並びの印を書いて作った場面）"); nes.wpoke(RY, 0xA0); s.run(30); s.check("psn" in s.marked(), "どく（状態の印を書いて作った場面）")
s.load("w1"); s.run(30); nes.wpoke(0x62ED, 129); s.run(30); s0 = s.c("step"); n0 = s.c("night")
for i in range(12):
    s.run(16, "left" if i // 2 % 2 else "right"); s.run(16)
    if inb(): s.keep = heal(27); fight(); s.keep = None
s.check(s.c("night") == n0 + 1 and "ngt" in s.marked(), "歩いて夜になる（時刻 %d，歩数 %d）" % (r8(0x62ED), s.c("step") - s0)); s.check(s.c("step") > s0, "歩数を数える"); s.check(s.c("warp") == 0, "歩いただけで，とんだと数えない")
s.load("town"); s.run(30); go([(14, 29), (14, 40)]); s.run(40, "down"); s.run(260); s.js("UT.dbg().st.arr=''"); a = s.js("UT.dbg().prev.pl.key"); n0 = s.c("arr"); s.run(16, "left"); s.run(40); s.run(16, "right"); s.run(300); s.check(a == "w" and s.c("arr") > n0 and s.has("バトランドに 着いた"), "外へ出て，また城に着く：%s" % s.log()[-1][0]); w16(0x6157, 177); s.run(30); s.check("g77" in s.marked(), "所持金の末尾 77"); print("  ビンゴの印：", s.marked())
s.load(st); s.run(30); nes.wpoke(0x615A, 1); s.run(60); s.check(s.has("第二章"), "章が変わると日誌に書く（章の番号を書いて作った場面）：%s" % s.log()[-1][0])

print("7. カード，お題，数え直し")
s.tap("tab:7"); common(s, "UTD.cells({boss:{},heal:1,party:1,night:1,call:1,poison:1,sleep:1,metal:[48],foes:[1,2,3,4,5,6,7,8,9,10,11].map(function(i){return [i,'x',0]})})")
s.load("btl5"); s.run(20); odai(s, "nf1"); s.keep = heal(27); fight(); s.keep = None; s.check(s.st()["odai"]["s"] == "ok", "にげない → たっせい（%s）" % s.st()["odai"]["s"])
s.load("btl5"); s.run(20); odai(s, "nf3"); s.lucky("bz9", lambda: None, lambda: s.keys("down a w60"), lambda: r8(0x7205) != 0, wait=16); s.check(s.st()["odai"]["s"] in ("ng", "run"), "お題は巻き戻しても壊れない（%s）" % s.st()["odai"]["s"])

print("8. 伏せる切り替え")
s.redraw(); s.load("w1"); s.run(30); s.tap("tab:0"); s.check("エンドール" in s.texts(), "初めは名前を見せる"); s.tap("tab:7"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); a = s.texts(); s.check("エンドール" not in a and "バトランド" in a, "まだの場所の名前だけ伏せる"); s.tap("tab:5"); s.check("？" in s.texts(), "まだ会っていない仲間の姿を伏せる")
s.load("town"); nes.poke(0x63, 65); s.run(30); s.tap("tab:0"); s.check("この 地図は ふせてあります" in s.texts(), "洞窟の地図を伏せる（マップの番号を書いて作った場面）"); s.tap("tab:7"); s.tap("ut:sub4"); s.check(not any("じゅもんを ふせる" in q for q in s.texts()), "ふっかつのじゅもんの無い作品では，その切り替えを出さない"); s.tap("ut:set:spoil"); s.tap("tab:0"); s.check("この 地図は ふせてあります" not in s.texts(), "もどすと見える")
s.done()
