"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に capture.py と tools/build.py rockman6．
  python3 games/rockman6/e2e.py        （4〜5分．引数に番号を並べるとその項目だけ）
受け渡しは games/rockman4/e2e.py と同じ（0.1 秒ごとの読み取りのたびに6コマ進め，書き込みは1コマに1バイトずつ入れる）．
結果は .cache/rockman6/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm6lib import CACHE, GID, ROOT, nes_at, menu_switch, all_weapons, WNAMES, N_CHOICE, chr_ram, settle, in_menu, SLOTS
import tables
from e2elib import run, sheet
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

WEAPON = 0x699
KW = dict(weapon_addr=WEAPON, slots=SLOTS)
PRG = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
PCS = set(tables.pause_pcs(PRG))


def cell(w):
    """view.js の武器の札の真ん中"""
    o = list(range(12)); n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))


def cur(r): return 9 + int(r[0x9B]) if r[0x9B] else int(r[WEAPON])
def pc(r): return int(r[0x413]) << 8 | int(r[0x42A])
def page(nes): return chr_ram(nes, 0x1000, 0x1800)
def good_chr(nes, k): return page(nes) == tables.expect_chr(PRG, k)
def queue_writes(writes, lo=0, hi=9999): return [n for n, a, v in writes if 0x7F0 <= a <= 0x7F9 and lo <= n < hi]


def oam(nes):
    """画面に出ているスプライトの集合（位置・絵の番号・色の組）"""
    r = nes.ram
    return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF)


def fire(nes):
    """B を2コマ押して，7コマ後と21コマ後のスプライトの集合と，色（$360〜$37F）を返す．
    ナイトクラッシャーの絵の向きはコマ数 $F3 で決まる（基準どうしでも1コマずれると変わる）ので，撃つ前にコマ数をそろえる"""
    out = []
    nes.poke(0xF3, 0); nes.hold("b"); nes.run(2); nes.pad = 0; nes.run(7); out.append(oam(nes)); nes.shot = nes.frame.copy(); nes.run(14); out.append(oam(nes))
    out.append(bytes(nes.ram[0x360:0x380]))
    return out


def reference(k, state="bliz"):
    """ゲーム本来のポーズ画面で k に切り替えて撃ったときの結果"""
    nes = nes_at(state); all_weapons(nes); menu_switch(nes, k); nes.run(40)
    assert cur(nes.ram) == k and good_chr(nes, k), "ポーズ画面経由の切り替えが想定と違う（%d）" % k
    chr_all = chr_ram(nes); r = nes.ram
    st = (int(r[0xAE]), int(r[0x6AB]), bytes(r[0x6A2:0x6A5]))
    return fire(nes), int(nes.ram[0x688 + k]) if k < 10 else 0, chr_all, st


def main():
    ok = True
    only = [int(a) for a in sys.argv[1:]]
    def want(n): return not only or n in only
    if want(1):
        # 1) 全部の選択肢：タッチ → 絵の読み込みが終わるまで待つ → 撃つ．PPU の絵（ロックマンと武器の128枚）が ROM の表どおりか，絵の全体・
        #    撃った後の画面・色・色の組の番号・チャージの上限・カーソルが「ゲーム本来のポーズ画面で切り替えて撃ったとき」と同じかを見る
        for k in range(1, N_CHOICE):
            ref, en_ref, chr_ref, st_ref = reference(k)
            res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(k)], shots=[4, 12, 58], end=60, **KW)
            r = nes.ram; same_chr = good_chr(nes, k); all_chr = chr_ram(nes) == chr_ref; last = writes[-1][0] if writes else 0
            st = (int(r[0xAE]), int(r[0x6AB]), bytes(r[0x6A2:0x6A5]))
            got = fire(nes); r2 = nes.ram
            same = [ref[i] == got[i] for i in range(3)]
            good = cur(r) == k and same_chr and all_chr and (k >= 10 or int(r2[0x688 + k]) == en_ref) and all(same) and st == st_ref
            ok &= good
            print("%2d %-3s: 武器番号=%d 合体=%d 色=%02X %02X  絵128枚が ROM の表と同じ=%s  絵の全体がポーズ画面経由と同じ=%s  撃った後のスプライト（7コマ後・21コマ後）と色が同じ=%s  色の組・チャージ上限・カーソルが同じ=%s  エネルギー %d（ポーズ画面経由 %d）  書き込み %d バイト（最後は読み取り %d 回目）%s" %
                  (k, WNAMES[k], r[WEAPON], r[0x9B], r[0x372], r[0x373], same_chr, all_chr, same, st == st_ref, r2[0x688 + k] if k < 10 else 0, en_ref, len(writes), last, "" if good else " !!"))
            if k in (1, 4, 9, 10, 11): sheet(GID, {i: (res[i][0] if i != 58 else nes.shot, res[i][1]) for i in res}, "e2e_choice%02d.png" % k)
    if want(2):
        # 2) 弾が残っているあいだは待つ：バスターを撃った直後に FB をタッチ
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), [int(nes.ram[a] != 0) for a in SLOTS])
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(11,) + cell(4)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch, **KW)
        sw = next((n for n, a, v in writes if a == WEAPON), None)
        fired = any(any(l[2]) for l in log if l[0] in (10, 11, 12))
        print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間に残っていた枠=%s（空なら正しい），絵=%s" %
              (fired, sw, nes.applied[0][2] if nes.applied else "書かれず", good_chr(nes, 4)))
        ok &= bool(fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[WEAPON] == 4 and good_chr(nes, 4))
        sheet(GID, res, "e2e_busy.png")
    if want(3):
        # 3) 持っていない武器・合体は選べない（何も持っていない状態でタッチ）
        res, writes, log, nes = run(GID, "bliz", None, taps=[(5,) + cell(4), (12,) + cell(9), (19,) + cell(10)], shots=[8, 22], end=28, **KW)
        print("持っていないもの: 書き込み %d バイト（0 なら正しい） 武器番号=%d" % (len(writes), nes.ram[WEAPON])); ok &= not writes
        sheet(GID, res, "e2e_notowned.png")
    if want(4):
        # 4) 出たままになるもの（ビート，プラントバリア）を出したまま別の武器へ：片づいて武器が替わる
        for k, name in ((9, "ビート"), (5, "プラントバリア")):
            watch = lambda nes, n: (n, cur(nes.ram), sum(int(nes.ram[a] != 0) for a in SLOTS))
            res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(k), (70,) + cell(1)], pads=[(50, 51, "b")], shots=[4, 68, 80, 128], end=130, watch=watch, **KW)
            out = max(l[2] for l in log if 60 <= l[0] < 70); r = nes.ram
            got = fire(nes)
            print("%s → YS: 出ていた枠の数=%d，切り替え後の武器番号=%d，残った枠=%s（撃つ前に空なら片づいた），絵=%s，YS を撃てた=%s" %
                  (name, out, r[WEAPON], bytes(r[0x3A1:0x3A8]).hex(), good_chr(nes, 1), nes.ram[0x689] == 0x1A))
            ok &= bool(out and r[WEAPON] == 1 and not any(r[0x3A1:0x3A8]) and good_chr(nes, 1) and nes.ram[0x689] == 0x1A)
            sheet(GID, res, "e2e_keep%d.png" % k)
    if want(5):
        # 5) ボス戦：FB に切り替えて撃つ（ブリザードマンに当たって体力が減るか）．下画面のボス枠の数字（FB 4）と比べる
        pads = [(40 + k * 8, 41 + k * 8, "b") for k in range(14)]
        watch = lambda nes, n: (n, int(nes.ram[0x3ED]))
        def refill(nes, n): nes.poke(0x3E5, 0x1B)
        res, writes, log, nes = run(GID, "boss", all_weapons, taps=[(5,) + cell(4)], pads=pads, shots=[4, 30, 60, 150], end=155, watch=watch, each=refill, **KW)
        hps = [l[1] for l in log]; steps = sorted(set(a - b for a, b in zip(hps, hps[1:]) if a != b and a < 0x80 and b < 0x80))
        print("ボス戦で FB: 武器番号=%d 絵=%s ボスの体力 %d → %d，1回に減った量 %s（表では 4）" % (nes.ram[WEAPON], good_chr(nes, 4), hps[0], min(hps), steps))
        ok &= nes.ram[WEAPON] == 4 and good_chr(nes, 4) and steps == [4]
        sheet(GID, res, "e2e_boss.png")
    if want(6):
        # 6) 歩いて画面が流れているあいだにタッチ：武器番号と色はすぐ替わるが，絵の組は画面が止まるまで行列に入れない．
        #    同じ操作でタッチしなかった場合と比べて，(a) 行列へ書いたのは，その前の2回の読み取りのあいだ画面が動いていないときだけ
        #    (b) ゲーム自身が行列に入れた組の並びが同じ (c) 絵のほかの部分（$1000〜$17FF 以外）が1バイトも違わない (d) 止まったあと武器の絵がそろう
        pads = [(8, 30, "right"), (30, 34, "right", "a"), (34, 52, "right"), (52, 56, "right", "a"), (56, 70, "right")]
        def qlog(nes, n):
            r = nes.ram; return (int(r[0x7F9]), bytes(r[0x7F0:0x7F8]), (int(r[0x56]), int(r[0x57]), int(r[0x58])))
        def game_sets(log, mine=()):
            """行列に入った組の番号の並び（書き込み位置が進んだときの，その枠の中身）から，下画面が入れたものを除く"""
            out = []; last = log[0][0]
            for wr, q, cam in log:
                while last != wr: out.append(q[last]); last = (last + 1) & 7
            for m in mine: out.remove(m)
            return out
        def moving_at(log, n): return len(set(l[2] for l in log[max(0, (n - 2) * 6 - 1):n * 6])) > 1
        def wrote_moving(writes, log):
            """行列への書き込みのうち，それを決めた読み取りとその前2回の読み取りのあいだ（12コマ）に画面が動いていたもの"""
            return [n for n in queue_writes(writes) if moving_at(log, n)]
        base = run(GID, "bliz", all_weapons, taps=[], pads=pads, shots=[150], end=152, watch=qlog, **KW)
        ref_chr = chr_ram(base[3]); ref_sets = game_sets(base[2])
        moved = sum(1 for a, b in zip(base[2], base[2][1:]) if a[2] != b[2])
        bad = []; delay = []
        for t in (5, 12, 20, 33, 47, 61, 68):
            res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(t,) + cell(7)], pads=pads, shots=[t + 4, 150], end=152, watch=qlog, **KW)
            c = chr_ram(nes); q = queue_writes(writes); sw = next(n for n, a, v in writes if a == WEAPON)
            good = (not wrote_moving(writes, log) and game_sets(log, [0x5B]) == ref_sets and c[:0x1000] == ref_chr[:0x1000] and c[0x1800:] == ref_chr[0x1800:]
                    and good_chr(nes, 7) and nes.ram[WEAPON] == 7 and sw <= t + 3)
            delay.append(q[0] - t)
            if not good: bad.append((t, wrote_moving(writes, log), game_sets(log, [0x5B]) == ref_sets, good_chr(nes, 7)))
            if t == 20: sheet(GID, res, "e2e_scroll.png")
        print("歩きながら ST をタッチ: タッチの時機を7通り変えて，基準と違ったもの=%s（空なら正しい）．画面が動いたコマ数 %d，歩行中にゲーム自身が行列に入れた組 %s，タッチから絵の組を入れるまでの読み取り回数 %s" %
              (bad, moved, ["%02X" % s for s in ref_sets], delay)); ok &= not bad and max(delay) > 6
        # 合体は，画面が止まるまで何も書かない
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(50,) + cell(10)], pads=pads, shots=[52, 66, 90, 120], end=122, watch=qlog, **KW)
        first = writes[0][0] if writes else 0
        print("歩きながら JET をタッチ（読み取り 50 回目）: 最初の書き込みは %s 回目（その前に画面が動いていた=%s．タッチのときは動いていた=%s），合体=%d，絵=%s，ゲームが入れた組が同じ=%s" %
              (first, moving_at(log, first), moving_at(log, 50), nes.ram[0x9B], good_chr(nes, 10), game_sets(log, [0x02]) == ref_sets))
        ok &= bool(first > 52 and not moving_at(log, first) and moving_at(log, 50) and nes.ram[0x9B] == 1 and good_chr(nes, 10) and game_sets(log, [0x02]) == ref_sets)
        # 待っても止まらなければあきらめる（5秒）：何も書かない
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(10,) + cell(10)], pads=pads, shots=[12, 66], end=100, watch=qlog, **KW)
        print("歩き続けているあいだの JET: 書き込み %d バイト（0 なら正しい），合体=%d" % (len(writes), nes.ram[0x9B])); ok &= not writes and nes.ram[0x9B] == 0
        sheet(GID, res, "e2e_scroll_jet.png")
    if want(7):
        # 7) 切り替えたあとにやられる → 再開後は P（絵もゲームが戻す）．もう一度タッチすると切り替わる．合体したままやられても同じ
        for k in (6, 11):
            watch = lambda nes, n: (n, cur(nes.ram), int(nes.ram[0xA9]))
            def drop(nes, n):
                if 60 <= n < 67: nes.poke(0x4CB, 0xF4)
            res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(k), (210,) + cell(k)], shots=[58, 200, 270], end=275, watch=watch, each=drop, **KW)
            lives = sorted(set(l[2] for l in log)); mid = [l for l in log if l[0] == 200][0]; again = len([1 for n, a, v in writes if n >= 210])
            print("%s のままやられたあと: 残機 %s，再開後（タッチ前）の選択=%d，再タッチで書いたバイト数 %d，選択=%d，絵=%s" %
                  (WNAMES[k], lives, mid[1], again, cur(nes.ram), good_chr(nes, k)))
            ok &= len(lives) == 2 and mid[1] == 0 and cur(nes.ram) == k and good_chr(nes, k) and again > 5
            sheet(GID, res, "e2e_death%d.png" % k)
    if want(8):
        # 8) 切り替えの直後・絵の読み込みの途中でゲームのポーズ画面を開いて閉じる（開く時機を8通り）．閉じたあとの武器と絵の全体が，
        #    「読み込みが終わってから同じ操作をしたとき」と同じか（ポーズ画面はカーソルから武器番号を決め直すので，カーソルが正しく書けているかも分かる）
        for k in (3, 10):
            def menu_case(t_open):
                return run(GID, "bliz", all_weapons, taps=[(5,) + cell(k)], pads=[(t_open, t_open + 1, "start"), (t_open + 25, t_open + 26, "a")],
                           shots=[t_open + 10, t_open + 60], end=t_open + 64, **KW)
            ref = menu_case(60); want_chr = chr_ram(ref[3]); bad = []
            assert cur(ref[3].ram) == k and good_chr(ref[3], k), "基準が想定と違う"
            for t in (6, 7, 8, 9, 10, 12, 15, 22):
                res, writes, log, nes = menu_case(t)
                if not (chr_ram(nes) == want_chr and cur(nes.ram) == k): bad.append((t, cur(nes.ram)))
                if t == 8: sheet(GID, res, "e2e_menu%d.png" % k)
            print("%s に切り替えた直後にポーズ画面: 開く時機を8通り変えて，閉じたあとの絵か選択が基準と違ったもの=%s（空なら正しい）" % (WNAMES[k], bad)); ok &= not bad
    if want(9):
        # 9) 受け付けない場面：ゲームのポーズ画面の最中，ステージ選択画面，武器入手のデモ，パスワード画面 → 何も書かない
        def held(nes, n):
            for a in range(0x689, 0x692): nes.poke(a, 0x1B)
        out = []
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(20,) + cell(4), (30,) + cell(10)], pads=[(5, 6, "start")], shots=[18, 34], end=36, **KW)
        out.append(("ポーズ画面", len(writes), in_menu(nes))); sheet(GID, res, "e2e_inmenu.png")
        res, writes, log, nes = run(GID, "sel", None, taps=[(5,) + cell(4), (10,) + cell(10)], shots=[12], end=14, each=held, **KW)
        out.append(("ステージ選択", len(writes), True))
        res, writes, log, nes = run(GID, "got", None, taps=[(t,) + cell(4) for t in range(20, 300, 14)], shots=[100, 230, 298], end=300, each=held, **KW)
        out.append(("ボス撃破後〜武器入手デモ〜パスワード画面", len(writes), True)); sheet(GID, res, "e2e_demo.png")
        print("受け付けない場面: %s（書き込み 0 バイトなら正しい）" % ["%s=%d" % (a, b) for a, b, c in out]); ok &= all(b == 0 and c for a, b, c in out)
        # ステージ開始の登場（READY）の最中にタッチ：動けるようになってから書く
        watch = lambda nes, n: (n, pc(nes.ram) in PCS and nes.ram[0x3A0] == 4)
        res, writes, log, nes = run(GID, "sel", None, taps=[(t,) + cell(4) for t in range(30, 140, 9)], pads=[(3, 4, "left"), (6, 7, "up"), (9, 10, "start")],
                                    shots=[60, 139, 190], end=192, watch=watch, each=held, **KW)
        first = writes[0][0] if writes else None; can = next((l[0] for l in log if l[1]), None)
        print("ステージ開始の登場中にタッチし続ける: 最初の書き込みは読み取り %s 回目，動けるようになったのは %s 回目，武器番号=%d，絵=%s" % (first, can, nes.ram[WEAPON], good_chr(nes, 4)))
        ok &= bool(first and can and first >= can and nes.ram[WEAPON] == 4 and good_chr(nes, 4))
        sheet(GID, res, "e2e_ready.png")
    if want(10):
        # 10) 続けて切り替える：JET → POW → YS → P → CF → JET → BT．それぞれ絵の読み込みが終わったところで，絵128枚が ROM の表どおりか
        seq = [10, 11, 1, 0, 8, 10, 9]; marks = {}
        def snap(nes, n):
            if n % 45 == 43: marks[n // 45] = (cur(nes.ram), good_chr(nes, seq[n // 45]) if n // 45 < len(seq) else None)
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5 + 45 * i,) + cell(k) for i, k in enumerate(seq)], shots=[43 + 45 * i for i in range(len(seq))], end=45 * len(seq) + 2, each=snap, **KW)
        got = [marks.get(i) for i in range(len(seq))]
        print("続けて切り替え %s: それぞれの（選択，絵が表どおり）=%s" % ([WNAMES[k] for k in seq], got))
        ok &= all(g == (k, True) for g, k in zip(got, seq))
        sheet(GID, res, "e2e_sequence.png")
    if want(11):
        # 11) チャージの最中（色が点滅している）に切り替える：B を離して弾が消えたあと，色がポーズ画面経由と同じで，点滅の処理（$22）が止まっている
        ref = reference(2)[0][2]
        watch = lambda nes, n: (n, int(nes.ram[0x9E]), int(nes.ram[0x22]))
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(30,) + cell(2)], pads=[(4, 34, "b")], shots=[28, 33, 60], end=75, watch=watch, **KW)
        charged = max(l[1] for l in log if l[0] < 30); r = nes.ram
        print("チャージ中に WS をタッチ: たまっていた量=%02X，武器番号=%d，色がポーズ画面経由と同じ=%s，点滅の処理=%d，絵=%s" %
              (charged, r[WEAPON], bytes(r[0x360:0x380]) == ref, r[0x22], good_chr(nes, 2)))
        ok &= charged >= 0x5A and r[WEAPON] == 2 and bytes(r[0x360:0x380]) == ref and r[0x22] == 0 and good_chr(nes, 2)
        sheet(GID, res, "e2e_charge.png")
    if want(12):
        # 12) 絵の組の行列がゲームの要求とぶつかった場合の入れ直し
        #  (a) 下画面が入れた番号が届かず，別の組（ここでは 0＝素のロックマン）が読まれた場合 → 読み込みのあとの確かめで気づいて入れ直す
        lost = []
        def drop(n, a, v):
            if 0x7F0 <= a <= 0x7F7 and not lost: lost.append((n, a, v)); return True
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(4)], shots=[30, 78], end=80, drop=drop, **KW)
        sends = len([1 for n, a, v in writes if a == 0x7F9])
        print("番号が届かなかった場合: 捨てた書き込み %s，行列に入れた回数 %d（2 なら入れ直した），武器番号=%d，絵=%s" % (["%d回目 $%03X=%02X" % l for l in lost], sends, nes.ram[WEAPON], good_chr(nes, 4)))
        ok &= len(lost) == 1 and sends == 2 and good_chr(nes, 4)
        #  (b) 下画面の組を読み込んでいる最中にゲームが別の組を入れた場合（書き込み位置が想定より進む）→ 念のため入れ直す．ゲームの組も読まれる
        G = 0x19                                   # この面の先のほうでゲームが読む組（開始地点ではまだ読まれていない）
        def later(nes, n):
            if n == 10:
                wr = int(nes.ram[0x7F9]); nes.poke(0x7F0 + wr, G); nes.poke(0x7F9, (wr + 1) & 7)
        base = run(GID, "bliz", all_weapons, taps=[], shots=[78], end=80, each=later, **KW); ref_chr = chr_ram(base[3])
        plain = chr_ram(nes_at("bliz")); assert plain != ref_chr, "試験用の組がすでに読まれている"
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(10)], shots=[30, 78], end=80, each=later, **KW)
        sends = len([1 for n, a, v in writes if a == 0x7F9]); c = chr_ram(nes); other = c[:0x1000] == ref_chr[:0x1000] and c[0x1800:] == ref_chr[0x1800:]
        print("JET の読み込み中にゲームが別の組を入れた場合: 行列に入れた回数 %d（2 なら入れ直した），絵=%s，ゲームが入れた組の絵も読まれた=%s" % (sends, good_chr(nes, 10), other))
        ok &= sends == 2 and good_chr(nes, 10) and other
        #  (c)（参考．防げない場合）下画面が読んでから書くまでのあいだにゲームが同じ枠へ入れた場合：ゲームの組が下画面の組で上書きされる
        def before(nes, n):
            if n == 8:
                wr = int(nes.ram[0x7F9]); nes.poke(0x7F0 + wr, G); nes.poke(0x7F9, (wr + 1) & 7)
        res, writes, log, nes = run(GID, "bliz", all_weapons, taps=[(5,) + cell(4)], shots=[78], end=80, each=before, **KW)
        c = chr_ram(nes); other = c[:0x1000] == ref_chr[:0x1000] and c[0x1800:] == ref_chr[0x1800:]
        print("（参考）読んでから書くまでのあいだにゲームが入れた場合: 武器の絵=%s，ゲームが入れた組の絵が読まれた=%s（False＝ゲームの組が失われる．NOTES.md「残っている危険」）" % (good_chr(nes, 4), other))
        ok &= good_chr(nes, 4)
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
