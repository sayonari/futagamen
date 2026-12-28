"""自動試験：本物のゲームと下画面のプログラムをつなぎ，本体の持ち物をタッチして使う（全メモリが読める環境）．先に capture_maps.py と tools/build.py smb3．
  python3 games/smb3/test_items.py [回数]
見ること：持ち物からちょうど1つ（使った物）が減る／並びが崩れない／効果が出る／ほかの持ち物・カード・コインが変わらない"""
import random, sys
from live import *
import capture_maps

N = int(sys.argv[1]) if len(sys.argv) > 1 else 6
nes = Nes3(game="smb3"); BOOT = nes.save_state(); bad = 0; total = 0
NAME = {1: "キノコ", 2: "フラワー", 3: "このは", 4: "カエル", 5: "タヌキ", 6: "ハンマースーツ", 7: "雲", 8: "Pのはね", 9: "スター", 10: "いかり", 11: "ハンマー", 12: "ふえ", 13: "オルゴール"}


def check(ok, msg):
    global bad, total
    total += 1
    if not ok: bad += 1; print("  NG", msg)
    return ok


def level_state(where):
    enter(nes, *where); return nes.save_state()


COURSES = {"1-1": (1, 0, 0x40, 0x20), "砦1": (1, 0, 0x60, 0x60), "2-1": (2, 0, 0x40, 0x60), "3-1": (3, 0, 0x40, 0x80), "5-1": (5, 0, 0x20, 0x40)}
for cname, where in COURSES.items():
    S = level_state(where); n0 = total; b0 = bad
    for item in (1, 2, 3, 4, 5, 6, 8, 9):
        for k in range(N):
            rnd = random.Random(item * 100 + k); nes.load_state(S)
            bag = [rnd.randint(1, 13) for _ in range(rnd.randint(1, 27))]; idx = rnd.randrange(len(bag)); bag[idx] = item
            set_inv(nes, bag); set_inv(nes, [7, 7, 7], 1); nes.wpoke(0x7D9C, 2); nes.wpoke(0x7DA2, 33)
            L = Live(nes, every=6, delay=rnd.choice((0, 1, 3, 6)), seed=k + 1)
            L.run(60 + rnd.randrange(12), *rnd.choice(((), ("a",), ("left",))))
            L.tap_cell(idx); L.run(rnd.randrange(8)); L.tap_cell(idx); L.run(75)
            r = nes.ram; want = bag[:idx] + bag[idx + 1:]
            eff = r[0x553] > 0 if item == 9 else r[0xED] == 3 and r[0x56E] == 0xFF if item == 8 else r[0xED] == item
            alive = r[0xF1] == 0 and r[0x70A] != 0
            check(inv(nes) == want and eff or not alive, "%s %s #%d 持ち物 %s→%s（正 %s）姿 %d %s" % (cname, NAME[item], k, bag, inv(nes), want, r[0xED], L.dbg["msg"]))
            check(inv(nes, 1) == [7, 7, 7] and nes.peek(0x7D9C)[0] == 2 and nes.peek(0x7DA2)[0] in (33, 34, 35) and L.dbg["coins"] == nes.peek(0x7DA2)[0], "ほかの値が変わった")
            L.close()
    print("%s：%d 項目中 NG %d" % (cname, total - n0, bad - b0))

# 着替え：前の姿の品物が本体の持ち物に入る．切ってあれば入らない
S = level_state(COURSES["1-1"])
for a, b in ((2, 3), (3, 6), (6, 1), (5, 2)):
    nes.load_state(S); set_inv(nes, [a, b, 9]); L = Live(nes); L.run(66)
    L.tap_cell(0); L.tap_cell(0); L.run(90); L.tap_cell(0); L.tap_cell(0); L.run(100)
    want = [9, a] if b != 1 else [1, 9]           # 変身中にキノコは使えない
    check(sorted(inv(nes)) == sorted(want), "着替え %s→%s 持ち物 %s %s" % (a, b, inv(nes), L.dbg["msg"])); L.close()
# やられている最中・ゲーム側が変身中は書かない
nes.load_state(S); set_inv(nes, [3]); L = Live(nes); L.run(30); nes.poke(0xF1, 1); L.run(12); L.tap_cell(0); L.tap_cell(0); check(not L.log, "やられている最中に書いた"); L.close()
nes.load_state(S); set_inv(nes, [3, 2]); L = Live(nes); L.run(60); nes.poke(0x554, 0x17); nes.poke(0x578, 7); L.run(6); L.tap_cell(0); L.tap_cell(0); L.run(6); check(not L.log, "変身中に書いた"); L.close()

# 通し：マップを歩いて 1-1 に入り，コースで使い，ゴールしてマップへ戻る
# コースで使ったあとマップへ戻り，本体のメニューにもその品物が無いこと（二重に使えない）
load(nes, "map_at1"); set_inv(nes, [3]); L = Live(nes); L.run(66); L.run(5, "a"); L.run(330); L.tap_cell(0); L.tap_cell(0); L.run(80); check(nes.ram[0xED] == 3 and inv(nes) == [], "使えていない")
fly_to(nes, 0xAD0, False); nes.run(120)
while px(nes) > 0xA9C: nes.hold("left"); nes.run(1)
for _ in range(200):
    nes.hold("a"); nes.run(6)
    if nes.ram[0x5F3] & 0x80: break
nes.pad = 0
for _ in range(300):
    L.run(6)
    if nes.ram[0x70A] == 0: break
L.run(200); check(nes.ram[0x70A] == 0 and inv(nes) == [], "マップに戻ったら持ち物が %s" % inv(nes)); r0 = int(nes.ram[0x746])
nes.press("b", 5, 60); f = nes.frame.copy(); nes.press("a", 5, 90); check(nes.ram[0x746] == r0 and inv(nes) == [], "本体のメニューでもう一度使えた")
check(L.dbg["cards"] == [int(x) for x in nes.peek(0x7D9C, 3) if x] and len(L.dbg["cards"]) == 1, "カード"); check(L.dbg["score"] > 0 and L.dbg["save"]["clears"] == 1, "得点・クリア %s %s" % (L.dbg["score"], L.dbg["save"]["clears"]))
print("ゴールのあと：カード", L.dbg["cards"], "得点", L.dbg["score"], "クリア済みの印", nes.peek(0x7D00, 16).tobytes().hex()); L.close(); Image.fromarray(f).save(os.path.join(SH, "test_menu_empty.png"))

# マップ：ゲームのメニューを自動で操作して使う
load(nes, "map_at1"); M = nes.save_state(); n0 = total; b0 = bad
for item in range(1, 14):
    for k in range(max(2, N // 2)):
        rnd = random.Random(item * 77 + k); nes.load_state(M); bag = [rnd.randint(1, 13) for _ in range(rnd.randint(1, 27))]; idx = rnd.randrange(len(bag)); bag[idx] = item
        set_inv(nes, bag); w0 = int(nes.ram[0x727]); L = Live(nes, delay=rnd.choice((0, 2, 5)), seed=k + 1); L.run(80 + rnd.randrange(12)); L.tap_cell(idx); L.tap_cell(idx); L.run(330)
        want = bag[:idx] + bag[idx + 1:]; r = nes.ram
        if item == 11: ok = inv(nes) == bag and r[0x3E6] == 0          # 岩がとなりに無いのでハンマーは使えず，メニューが閉じる
        elif item == 12: ok = r[0x727] == 8 and inv(nes) == want
        elif item in (10, 13): ok = inv(nes) == want
        else: ok = inv(nes) == want and {7: r[0x3F3] == 7, 8: r[0x746] == 3 and r[0x3F3] == 8, 9: r[0x3F2] == 1}.get(item, r[0x746] == item)
        check(ok, "マップ %s #%d %s→%s 姿%d 開%d %s" % (NAME[item], k, bag, inv(nes), r[0x746], r[0x3E6], L.dbg["msg"])); L.close()
print("マップ：%d 項目中 NG %d" % (total - n0, bad - b0))
# 岩のそばでハンマー（ワールド2 の岩．$0077/$0079/$0075 で岩のとなりに立つ）
load(nes, "world2"); [nes.wpoke(0x7F15 + k, 0) for k in range(2, 14)]; nes.poke(0x77, 1); nes.poke(0x79, 0x40); nes.poke(0x75, 0x20); nes.run(20); t0 = nes.peek(0x6000 + 0x110, 0x240).copy()
n0 = total; set_inv(nes, [1, 11]); L = Live(nes); L.run(90); L.tap_cell(1); L.tap_cell(1); L.run(400); chg = int((nes.peek(0x6110, 0x240) != t0).sum())
print("岩のそばのハンマー：持ち物", inv(nes), "地形の変わったマス", chg, L.dbg["msg"]); check(inv(nes) == [1] and chg >= 1, "岩が壊れない"); L.close(); nes.screenshot(os.path.join(SH, "test_hammer.png"), 1)

# 2 人プレイ：ルイージの番では，ルイージの持ち物（$7DA3〜）だけが動く
nes.load_state(BOOT); nes.run(200); nes.press("start", 5, 60); nes.press("select", 5, 30); nes.press("start", 5, 800)
nes.poke(0x79, 0x40); nes.poke(0x75, 0x20); nes.run(20); nes.press("a", 5, 330); nes.poke(0x5EE, 0); nes.poke(0x5EF, 0); nes.poke(0x5F0, 1)      # マリオで 1-1 に入り，時間切れでやられて番を替わる
for _ in range(80):
    nes.run(20)
    if nes.ram[0x70A] == 0: break
nes.run(400); st = int(nes.ram[0x72B]); check(nes.ram[0x726] == 1, "ルイージの番にならない")
set_inv(nes, [1, 1], 0); set_inv(nes, [3, 1], 1); L = Live(nes); L.run(66); L.tap_cell(0); L.tap_cell(0); L.run(330)
check(nes.ram[0x747] == 3 and nes.ram[0x746] == 0 and inv(nes, 1) == [1] and inv(nes, 0) == [1, 1], "マップでルイージが使う"); L.close(); picture(nes, "test_2p_map.png", 2)
# コースの中：2P のボタンは押せないので，1 人プレイの 1-1 で番の印だけをルイージにして確かめる
nes.load_state(S); nes.poke(0x726, 1); nes.run(10)
set_inv(nes, [1, 2, 9], 0); set_inv(nes, [3, 2], 1); L = Live(nes); L.run(60); check(L.dbg["bag"] == [3, 2], "ルイージの持ち物"); L.tap_cell(1); L.tap_cell(1); L.run(70)
check(inv(nes, 0) == [1, 2, 9] and inv(nes, 1) == [3] and nes.ram[0xED] == 2, "2人プレイ"); print("2人プレイ：人数の印 $072B＝%d，番 $0726＝%d，マリオ %s，ルイージ %s，姿 %d" % (st, nes.ram[0x726], inv(nes, 0), inv(nes, 1), nes.ram[0xED])); L.close(); nes.screenshot(os.path.join(SH, "test_2p.png"), 1)

print("合計 %d 項目，NG %d" % (total, bad)); sys.exit(bad > 0)
