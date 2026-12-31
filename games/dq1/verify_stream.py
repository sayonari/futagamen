"""宴（日誌・きょうの冒険・ビンゴ・お題・伏せる切り替え）の自動試験：本物の ROM を動かして確かめる．
  python3 tools/build.py dq1 && python3 games/dq1/verify_stream.py   （画面写真は stream_shots.py）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stream_lib import *
import capture_tiles as ct
s = Show("dq1"); nes = s.nes; W = ct.warp_state(nes)


def gold(v): nes.poke(0xBC, v & 255); nes.poke(0xBD, v >> 8)
def town(m, x, y): ct.town_view(nes, W, ct.TOWNS[m][0], ct.TOWNS[m][1], m, x, y); nes.run(1); s.first = True
def battling(): return nes.ram[0x60A] != 0xFF
def fight(limit=2500, hp=None, stop=None):
    """「たたかう」を続けて，戦いが終わるまで"""
    for i in range(limit // 30):
        if hp: nes.poke(0xC5, hp)
        s.run(4, "a"); s.run(26)
        if not battling() or stop and stop(): break
    s.run(60)


print("1. 始まりと，戦い")
s.load("world"); s.run(60); s.check(s.has("冒険の はじまり"), "はじめての起動で日誌が始まる：%s" % s.log())
s.bingo("w3", "k10", "sl5", "slw", "hp1", "hp5", "cln", "one", "crt", "trp", "fle", "wip", "g77", "inn", "buy", "sel", "use", "wrp", "cst")
s.load("battle"); s.run(30); s.check(s.js("!!UT.dbg().battle"), "戦いの途中から始めても分かる"); before = nes.save_state(); fight(hp=15); s.check(s.c("win") == 1 and s.c("kill") == 1, "1 勝，倒した数 1（%s，%s）" % (s.c("win"), s.c("kill")))
s.check(s.c("gin") == int(nes.ram[0xBC]) and s.c("gin") > 0, "稼いだゴールド %d（ゲーム %d）" % (s.c("gin"), nes.ram[0xBC])); s.check(s.has("スライムベスを たおした"), "日誌：はじめて倒した敵")
after = nes.save_state()

print("2. 巻き戻し：同じ戦いをもう一度 → 二重に数えない")
s.load(before); s.run(30); st = s.st(); s.check(st["c"].get("win", 0) == 0 and st["c"].get("kill", 0) == 0 and st["rew"] == 1, "戦いの途中へ戻すと，数も戻る（勝ち %s，時を戻した %s）" % (st["c"].get("win", 0), st["rew"])); s.check(("はじめて スライムベスを たおした", True) in s.log(), "戻った分の日誌は薄く残る")
fight(hp=15); s.check(s.c("win") == 1 and s.c("kill") == 1 and sum(a == "はじめて スライムベスを たおした" and not x for a, x in s.log()) == 1, "もう一度倒して 1 勝・1 ぴき（二重にならない）")

print("3. 保存と再開（アプリを閉じて，続きから）")
s.js("UT.flush()"); store = s.ask(store=1)["store"]; a = nes.save_state(); s.close(); s.open(store=store); s.load(a); s.run(60); st = s.st(); s.check(st["c"]["win"] == 1 and len(st["log"]) >= 3 and st["bingo"]["c"][0] == "w3", "日誌・数・ビンゴが残る")
s.load(before); s.run(30); s.check(s.c("win") == 0, "再開したあとの巻き戻しでも，数が戻る（勝ち %d）" % s.c("win"))

s.load(a); s.run(30); w0 = s.c("win"); s.load("pwinput"); s.run(60); s.check(not s.js("UT.S&&UT.dbg().prev===null") and s.c("win") == w0, "じゅもんを入れる画面では何も数えない"); s.load(a); s.first = False; nes.poke(0xC5, 9); nes.poke(0xBA, max(1, int(nes.ram[0xBA]))); s.run(60); s.check(s.c("win") == w0 and s.c("lv") == 0 and not s.has("あたらしい 冒険を"), "題字の画面を通った続きから：数はそのまま（勝ち %d）" % s.c("win"))
s.load("pwinput"); s.run(60); s.load("king_front"); s.first = False; nes.poke(0xBA, 0); s.run(60); s.check(s.has("あたらしい 冒険を はじめた") and s.c("win") == w0, "はじめからの冒険：日誌に書き，前の数と日誌は残す")

print("4. レベルアップ，むきず，HP1，一撃")
s.load("battle"); s.run(12); nes.poke(0xBA, 6); s.run(12); nes.poke(0xE2, 1); fight(hp=15); s.check(s.has("レベル2に なった") and s.c("lv") == 1, "経験値が 7 をこえてレベル 2（%s）" % s.log()[-3:])
n0 = s.c("lv"); s.run(60); s.check(s.c("lv") == n0, "同じレベルアップを 2 度数えない")
def meet(hp=15):
    """外を歩いて，はじめから敵に会う"""
    nes.load_state(W); ct.setpos(nes, 53, 40); s.first = True; s.run(150)
    for i in range(400):
        s.run(16, "left" if i % 2 else "right"); s.run(8)
        if battling(): break
    s.run(60); nes.poke(0xCC, 60); nes.poke(0xC5, hp); s.run(12); return i
def quick():
    """相手が動く前に，ひと打ちで"""
    for i in range(12):
        s.run(4, "a"); s.run(56)
        if nes.ram[0xE2] > 200 or nes.ram[0xE2] == 0: break
    fight(limit=600)
meet(); quick(); s.check({"cln", "one"} <= set(s.marked()), "むきずで勝つ・一撃でたおす：%s" % s.marked())
meet(1); quick(); s.check("hp1" in s.marked() and "hp5" in s.marked(), "HP1 で勝つ"); h = s.st()["hard"]; s.check(h and h["hp"] == 1, "いちばん苦しかった戦い HP %s/%s" % (h["hp"], h["mhp"]))

print("5. 会心の一撃，まわりこまれる，にげる")
def line(*code): b = nes.peek(0x640, 288).tobytes(); return bytes(code) in b
t = s.lucky("battle", lambda: nes.poke(0xC5, 15), lambda: s.keys("a w60"), lambda: line(0x0F, 0x0B, 0x15, 0x37)); s.check(t >= 0 and s.c("crit") == 1 and "crt" in s.marked(), "会心の一撃（%d 通り目，数 %d）" % (t, s.c("crit")))
t = s.lucky("cavebattle", lambda: None, lambda: s.keys("down a w60"), lambda: line(0x28, 0x35, 0x31, 0x13)); s.check(t >= 0 and s.c("trap") == 1 and "trp" in s.marked(), "まわりこまれる（%d 通り目，数 %d）" % (t, s.c("trap")))
s.load("battle"); s.run(12); s.keys("down a w300"); s.check("fle" in s.marked() and s.c("flee") == 1, "にげる（%d 回）" % s.c("flee"))
s.js("(function(){var b=UT.dbg().st.bingo;b.c[24]='ran';delete b.m[24]})()"); s.keep = lambda: nes.poke(0xC8, 250)      # ちからが敵よりずっと強いと，敵がにげることがある
t = s.lucky("battle", lambda: None, lambda: s.keys("a w60"), lambda: line(0x1F, 0x12, 0x19, 0x15, 0x19)); s.keep = None; s.keys("a w200 a w200"); s.check(t >= 0 and s.c("flee") == 0 and "ran" in s.marked() and not battling(), "敵がにげたときは，にげた数に入れない（%d 通り目）" % t)

print("6. 全滅")
s.load("cavebattle"); nes.poke(0xC5, 1); gold(200); s.run(12)
for k in range(14): s.keys("a w200")
s.check(s.c("wipe") == 1 and s.has("まほうつかいに やられて 全滅した"), "全滅 1 回：%s" % s.log()[-2:]); s.check(nes.ram[0x45] == 5 and int(nes.ram[0xBC]) == 100, "王の間へ戻り，ゴールドが半分"); g0 = s.c("gout"); s.check(g0 == 0, "半分になったゴールドを，使ったお金に数えない"); s.check("wip" in s.marked(), "ビンゴ：全滅")

print("7. 宿屋と店")
town(8, 8, 21); gold(100); nes.poke(0xC5, 5); s.run(30); s.keys("a w30 a w30 right w10 a w200 a w200 a w200 a w400"); s.check(s.c("inn") == 1 and s.has("宿屋に 泊まった") and "inn" in s.marked(), "宿屋（ゴールド %d，HP %d）" % (nes.ram[0xBC], nes.ram[0xC5]))
town(8, 5, 6); gold(300); s.run(30); s.keys("a w30 a w200 a w200 a w200 a w200 a w200 a w200"); s.check(s.c("buy") == 1 and s.has("たけざおを 買った"), "武器を買う：%s" % s.log()[-1:][0][0])
town(8, 23, 25); gold(100); nes.poke(0xC0, 2); s.run(30); s.keys("a w30 a w30 right w10 a w200 down a w200 a w200 a w200 a w200"); s.run(300); s.check(s.c("sell") == 1 and s.c("use") == 0, "売る（やくそう %d，売った %d，使った %d）" % (nes.ram[0xC0], s.c("sell"), s.c("use")))

import numpy as np
a5 = ct.submap(gamelib.rom_bytes(s.g), 5); n0 = s.c("box"), s.c("find"); s.load("s1"); s.run(30); s.keys("b w60 b w60 b w60")      # 王の間の宝箱（タイル 3）を開ける
for y, x in zip(*np.nonzero(a5 == 3)): ct.setpos(nes, int(x), int(y)); s.first = True; s.run(60); s.keys("a w40 right down down down a w200 a w60 b w60"); s.run(300)
s.check(s.c("box") > n0[0] and s.c("find") > n0[1], "宝箱：お金をひろう %d，道具をひろう %d（ゴールド %d，かぎ %d）" % (s.c("box") - n0[0], s.c("find") - n0[1], int(nes.ram[0xBC]), nes.ram[0xBF]))

print("8. 歩く，着く，とぶ")
s.load(W); s.run(150); st0 = s.c("step")
def walk_to(tx, ty):
    for _ in range(80):
        x, y = int(nes.ram[0x3A]), int(nes.ram[0x3B])
        if (x, y) == (tx, ty) or nes.ram[0x45] != 1: return
        s.run(14, "right" if x < tx else "left" if x > tx else "down" if y < ty else "up"); s.run(16)
        if battling(): fight(hp=15)
for p in ((44, 43), (44, 41), (48, 41)): walk_to(*p)
s.run(60); s.check(nes.ram[0x45] == 8 and s.has("ラダトームのまちに 着いた"), "町に着いた：%s" % s.log()[-1:][0][0]); s.check(s.c("step") - st0 >= 6, "歩数 %d" % (s.c("step") - st0))
s.load(W); s.run(150); ct.setpos(nes, 60, 40); s.first = True; nes.poke(0xC1, 0x03); s.run(90); s.keys("a w30 down right a w40 down a w300 b w60"); s.run(300); s.check(s.c("warp") == 1 and "wrp" in s.marked(), "キメラのつばさ：(%d,%d) へ，とんだ %d" % (nes.ram[0x3A], nes.ram[0x3B], s.c("warp"))); s.check("use" in s.marked(), "道具を使う")
gold(177); s.run(30); s.check("g77" in s.marked(), "所持金の末尾 77")

print("9. ビンゴ：列がそろう，印が残る，配り直す")
s.bingo("fle", "wip", "inn", "buy", "sel"); s.js("[0,1,2,3].forEach(function(k){UT.dbg().st.bingo.m[k]=1})"); s.js("UT.play('sell',{g:1})"); s.check(s.js("UT.dbg().st.bingo.l") == 1 and s.has("ビンゴが 1列 そろった！") and s.js("!!UT.dbg().cheer"), "1 列そろって祝う")
ids = s.js("UT.dbg().st.bingo.c"); s.check(len(set(ids)) == 25, "25 マスに重なり無し"); tot = s.js("[0,1,2].map(function(l){return UTD.cells({boss:{},heal:1,metal:[16],foes:[1,2,3,4,5,6,7,8,9].map(function(i){return [i,'x',0]})}).filter(function(c){return c.l===l}).length})"); s.check(sum(tot) >= 40, "マスの数 はじめ・なかば・後半 %s" % tot)
for m in range(3): s.js("UT.deal(%d)" % m); s.check(s.js("UT.dbg().st.bingo.c.length") == 25 and s.js("UT.dbg().st.bingo.c.indexOf(undefined)") < 0, "段階 %d のカードが 25 マス" % m)

print("10. お題")
def odai(i): s.js("(function(){var S=UT.dbg().st;S.odai={i:'%s',n:(S.odai?S.odai.n:0)+1,t:S.clock,p:0,s:'run',c:JSON.parse(JSON.stringify(S.c)),wait:0}})()" % i)
s.load("world"); s.run(60); s.load("battle"); s.run(12); odai("nf1"); nes.poke(0xE2, 1); fight(hp=15); s.check(s.st()["odai"]["s"] == "ok", "にげない → たっせい")
odai("nf3"); s.load("battle"); s.run(12); odai("nf3"); s.keys("down a w300"); s.run(60); s.check(s.st()["odai"]["s"] == "ng", "にげた → しっぱい（%s）" % s.st()["odai"]["s"])
s.load("battle"); s.run(12); odai("ns3"); nes.poke(0xCE, 1); nes.poke(0xC6, 20); nes.poke(0xCB, 20); s.run(12); s.keys("right a w40 a w300"); s.check(s.st()["odai"]["s"] == "ng" and "cst" in [k for k in ("cst",) if s.c("cast")], "じゅもんを使った → しっぱい（MP %d）" % nes.ram[0xC6])
s.load("world"); s.run(60); s.js("UT.dbg().st.odai=null"); s.ask(draw=80); s.tap("tab:5"); s.tap("ut:sub3"); s.check(s.tap("ut:spin"), "まわす"); s.ask(draw=30); mid = s.js("UT.dbg().spin.done"); s.ask(draw=40); s.check(not mid and s.js("UT.dbg().spin.done") and s.st()["odai"]["s"] == "run", "回って止まり，お題が決まる：%s" % s.st()["odai"]["i"])

print("11. 伏せる切り替え")
s.load("world"); s.run(30); s.tap("tab:0"); a = s.texts(); s.check("メルキド" in a, "初めは名前を見せる"); s.tap("tab:5"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); a = s.texts(); s.check("メルキド" not in a and "ラダトームのまち" in a, "まだの場所の名前だけ伏せる")
s.tap("tab:4"); a = s.texts(); s.load("cave"); s.run(60); s.tap("tab:0"); s.check("洞窟の 地図は ふせてあります" in s.texts(), "洞窟の地図を伏せる"); s.tap("tab:5"); s.tap("ut:sub4"); s.tap("ut:set:spoil"); s.tap("tab:0"); s.check("洞窟の 地図は ふせてあります" not in s.texts(), "もどすと見える")
s.js("0"); s.tap("tab:5"); s.tap("ut:sub4"); s.tap("ut:set:pw");
s.load("king_front"); s.run(60); s.keys("a w30 a w30 a w120")
for i in range(60): s.run(10, "a"); s.run(30)
s.tap("tab:3"); a = s.texts(); pw = s.js("JSON.parse(localStorage.getItem('dq1_ds')).pw[0].s"); s.check("ふれている 間だけ 見えます" in a and not any(pw[:5] in q for q in a) and sum(q in pw for q in a if len(q) == 1) < 5, "控えたじゅもん %s… を伏せる" % pw[:2])
s.ask(tap="ut:peek"); a = s.texts(); s.check(sum(q in pw for q in a if len(q) == 1) >= 20, "ふれている間は見える"); s.ask(up=1); a = s.texts(); s.check("ふれている 間だけ 見えます" in a, "指を離すと，また伏せる")
s.done()
