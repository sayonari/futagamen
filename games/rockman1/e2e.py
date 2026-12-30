"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に capture.py と tools/build.py rockman1．
  python3 games/rockman1/e2e.py        （7分ほど．引数に番号を並べるとその項目だけ．--every N で書き込みの届く間隔を N コマにして試す）
受け渡しは games/rockman2/e2e.py と同じ（0.1 秒ごとの読み取りのたびに6コマ進め，書き込みは1コマに1バイトずつ入れる）．
待っているあいだに敵に体当たりされると比べられないので，試験中は敵の枠を空にし続ける（rm1lib.calm）．
結果は .cache/rockman1/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm1lib import CACHE, GID, ROOT, nes_at, menu_switch, all_weapons, calm, WNAMES, N_WEAPON, chr_ram, prg, G_BANK, G_PAGE, PAGE_TABLE
from e2elib import run, sheet
sys.path.insert(0, os.path.join(ROOT, "tools"))

WEAPON = 0x5F
EVERY = 1
KW = dict(weapon_addr=WEAPON, slots=(0x60,), nes_factory=nes_at)
FIRST = [0, 4, 8, 3, 9, 0, 0, 1]        # app.js の first の枚数（最初の弾の絵がそろうまでの時間を測るため）


def cell(w): return (4 + (w % 4) * 78 + 30, 32 + (w // 4) * 42 + 20)


def setup(nes): all_weapons(nes); calm(nes); nes.run(1)


def each(nes, n): calm(nes)


def want_tiles(w, stage=0):
    """武器 w の絵16枚（ROM の表から．G はステージごと）"""
    P = prg()
    if w == 6: bank, page = P[G_BANK + stage], P[G_PAGE + stage]
    else: bank, page = 2, P[PAGE_TABLE + w]
    return P[bank * 0x4000 + (page << 8) - 0x8000:][:256]


def page(nes): return chr_ram(nes, 0xE00, 0xF00)


def oam(nes):
    """画面に出ている弾・ゲージ・数字のスプライトの集合（絵の番号 $D0 以上．位置・番号・色の組）．ロックマン本体はまばたきの時機で変わるので除く"""
    r = nes.ram
    return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF and r[0x201 + i] >= 0xD0)


def rock_colors(nes):
    """ロックマンのいる 24x24 に出ている色の集合（画面に実際に出た色．色の控えではなく PPU へ届いたかを見る）．
    まばたきの時機で白目が出たり消えたりするので，120 コマぶんの色を合わせる"""
    out = set()
    for k in range(20):
        calm(nes); nes.run(6)
        r = nes.ram; x = int(r[0x480]) - int(r[0x1A]); y = int(r[0x600])
        out |= set(map(tuple, nes.frame[max(0, y - 12):y + 12, max(0, x - 12):x + 12].reshape(-1, 3).tolist()))
    return sorted(out)


def fire(nes):
    """ロックマンの所に出ている色を集めたあと B を2コマ押して，7コマ後と21コマ後のスプライトの集合，色の控え（$3D0〜$3EF）を返す"""
    out = [rock_colors(nes)]
    calm(nes); nes.hold("b"); nes.run(2); nes.pad = 0; nes.run(7); out.append(oam(nes)); nes.shot = nes.frame.copy(); calm(nes); nes.run(14); out.append(oam(nes))
    out.append(bytes(nes.ram[0x3D0:0x3F0]))
    return out


def sends(writes): return [n for n, a, v in writes if a == 0x5E]


def main():
    ok = True
    args = sys.argv[1:]
    if "--every" in args:                                           # 書き込みが届く間隔（コマ）を変えて試す：e2e.py 10 --every 3
        import e2elib
        i = args.index("--every"); e2elib.EVERY = int(args[i + 1]); del args[i:i + 2]; print("書き込みは %d コマに1個（絵がそろうまでの待ち時間は 1 コマに1個の想定なので，10 以外の項目は時間切れで合わないことがある）" % e2elib.EVERY)
    global EVERY
    EVERY = __import__("e2elib").EVERY
    only = [int(a) for a in args]
    def want(n): return not only or n in only
    if want(1):
        # 1) 全武器：タッチ → 絵の転送が終わるまで待つ → 撃つ．PPU の絵16枚が ROM のその武器の絵と同じか，
        #    色と，撃った後のスプライトが「ゲーム本来の武器選択画面で切り替えて撃ったとき」と同じかを見る
        for w in range(1, N_WEAPON):
            nes = nes_at("cut"); setup(nes); menu_switch(nes, w); calm(nes); nes.run(20)
            assert nes.ram[WEAPON] == w and page(nes) == want_tiles(w), "武器選択画面経由の切り替えが想定と違う"
            ref = fire(nes); en_ref = int(nes.ram[0x6A + w])
            res, writes, log, nes = run(GID, "cut", setup, taps=[(5,) + cell(w)], shots=[4, 12, 218], end=220, each=each, **KW)
            r = nes.ram; same_chr = page(nes) == want_tiles(w); last = writes[-1][0] if writes else 0; sd = sends(writes)
            got = fire(nes); r2 = nes.ram
            same = [ref[i] == got[i] for i in range(4)]
            good = r[WEAPON] == w and same_chr and int(r2[0x6A + w]) == en_ref and all(same)
            ok &= good
            t_first = (sd[FIRST[w] - 1] - 5) / 10 if FIRST[w] and len(sd) >= FIRST[w] else 0
            print("武器 %d %s: 武器番号=%d 色=%02X %02X  絵16枚が ROM と同じ=%s  [ロックマンの色，撃って7コマ後・21コマ後のスプライト，色の控え] が武器選択画面経由と同じ=%s  エネルギー %d（経由 %d）  書き込み %d バイト・送った絵 %d 枚（最初の弾の絵まで %.1f 秒，全部で %.1f 秒）%s" %
                  (w, WNAMES[w], r[WEAPON], r[0x3E1], r[0x3E2], same_chr, same, r2[0x6A + w], en_ref, len(writes), len(sd), t_first, (last - 5) / 10, "" if good else " !!"))
            if w in (2, 3, 4, 7): sheet(GID, {k: (res[k][0] if k != 218 else nes.shot, res[k][1]) for k in res}, "e2e_weapon%02d.png" % w)
        # P へ戻す：色が戻り，絵は送らない
        def to_f(nes): setup(nes); menu_switch(nes, 4); calm(nes)
        nes = nes_at("cut"); setup(nes); nes.run(20); ref = fire(nes)
        res, writes, log, nes = run(GID, "cut", to_f, taps=[(5,) + cell(0)], shots=[4, 28], end=30, each=each, **KW)
        got = fire(nes); same = [ref[i] == got[i] for i in range(4)]
        good = nes.ram[WEAPON] == 0 and all(same) and not sends(writes)
        print("F → P: 武器番号=%d  色とスプライトが最初からの P と同じ=%s  書き込み %d バイト（絵は送らない＝合図 %d 回）%s" % (nes.ram[WEAPON], same, len(writes), len(sends(writes)), "" if good else " !!")); ok &= good
    if want(2):
        # 2) 弾が残っているあいだは待つ：バスターを撃った直後に C をタッチ
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0x60]))
        res, writes, log, nes = run(GID, "cut", setup, taps=[(11,) + cell(1)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch, each=each, **KW)
        sw = next((n for n, a, v in writes if a == WEAPON), None)
        fired = any(l[2] for l in log if l[0] in (10, 11, 12))
        print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間の弾の印 $60=%s（空なら正しい）" %
              (fired, sw, nes.applied[0][2] if nes.applied else "書かれず"))
        ok &= bool(fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[WEAPON] == 1)
        sheet(GID, res, "e2e_busy.png")
    if want(3):
        # 3) 持っていない武器は選べない（武器なしの状態でタッチ）
        res, writes, log, nes = run(GID, "cut", None, taps=[(5,) + cell(7), (15,) + cell(1)], shots=[8, 18], end=25, **KW)
        print("持っていない武器: 書き込み %d バイト（0 なら正しい） 武器番号=%d" % (len(writes), nes.ram[WEAPON])); ok &= not writes
        sheet(GID, res, "e2e_notowned.png")
    if want(4):
        # 4) ボス戦：F に切り替えて撃つ（カットマンに当たって体力が減るか．ダメージ表では F は 3）．G の絵（ステージごと）もここで確かめる
        def hp28(nes, n): nes.poke(0x6A, 28)
        pads = [(60 + k * 5, 61 + k * 5, "b") for k in range(40)] + [(60, 260, "right")]
        watch = lambda nes, n: (n, int(nes.ram[0x6C1]))
        res, writes, log, nes = run(GID, "cut_boss", all_weapons, taps=[(5,) + cell(4)], pads=pads, shots=[4, 60, 120, 255], end=260, watch=watch, each=hp28, **KW)
        hps = sorted(set(l[1] for l in log), reverse=True); steps = sorted(set(a - b for a, b in zip(hps, hps[1:])))
        good = nes.ram[WEAPON] == 4 and len(hps) > 1 and steps == [3] and page(nes) == want_tiles(4)
        print("ボス戦で F: 武器番号=%d 絵16枚が ROM と同じ=%s ボスの体力の推移 %s（1回に減った量 %s．表では 3）%s" % (nes.ram[WEAPON], page(nes) == want_tiles(4), hps, steps, "" if good else " !!")); ok &= good
        sheet(GID, res, "e2e_boss.png")
        nes = nes_at("cut_boss"); all_weapons(nes); menu_switch(nes, 6); ref_page = page(nes); ref_pal = bytes(nes.ram[0x3E0:0x3E4])
        res, writes, log, nes = run(GID, "cut_boss", all_weapons, taps=[(5,) + cell(6)], shots=[215], end=220, each=hp28, **KW)
        good = nes.ram[WEAPON] == 6 and page(nes) == ref_page == want_tiles(6, 0) and bytes(nes.ram[0x3E0:0x3E4]) == ref_pal
        print("ボス部屋で G: 武器番号=%d 絵16枚が武器選択画面経由・ROM（ステージ 0 用）と同じ=%s 色が同じ=%s%s" % (nes.ram[WEAPON], page(nes) == ref_page == want_tiles(6, 0), bytes(nes.ram[0x3E0:0x3E4]) == ref_pal, "" if good else " !!")); ok &= good
    if want(5):
        # 5) 歩いて画面が流れているあいだ（ゲームが転送の口を背景の書き換えに使う）にタッチ：止まるまで絵は送らない．
        #    場面はボス前の通路（カットマン面の開始地点は横に流れない）．同じ操作で「止まってからタッチした場合」と比べて，
        #    (a) 下画面が口へ書いたのは，画面の位置が直前3回の読み取りで変わっていないときだけ
        #    (b) 絵のほかの部分（$0E00〜$0EFF 以外）が1バイトも違わない (c) 最後の画面が，ロックマンのいる所を除いて1点も違わない（背景が壊れていない）
        #    (d) 止まったあと武器の絵16枚がそろう
        def keep(nes, n): calm(nes); nes.poke(0x6A, 28)
        pads = [(1, 60, "right")] + [(k, k + 1, "a") for k in range(6, 60, 7)]
        watch = lambda nes, n: (n, int(nes.ram[0x1A]), int(nes.ram[0x1B]))
        def walk_case(t):
            res, writes, log, nes = run(GID, "cut_gate", all_weapons, taps=[(t,) + cell(2)], pads=pads, shots=[40, 298], end=300, watch=watch, each=keep, **KW)
            pos = {}
            for l in log: pos[l[0]] = l[1:]                       # 各読み取りの最後のコマでの画面の位置
            moved = sum(1 for n in range(2, 60) if pos[n] != pos[n - 1])
            wrong = [n for n, a, v in writes if (0x380 <= a < 0x392 or a == 0x5E) and not (pos[n] == pos[n - 1] == pos[n - 2])]
            return res, nes, moved, wrong
        res, base, moved, wrong = walk_case(80)
        assert moved > 40, "基準の操作で画面が流れていない"
        ref_chr = chr_ram(base); ref_frame = res[298][0]; rb = base.ram; bx = int(rb[0x480]) - int(rb[0x1A]); by = int(rb[0x600])
        assert ref_chr[0xE00:0xF00] == want_tiles(2)
        bad = []
        for t in (5, 12, 20, 33, 47, 55, 58, 61):
            res, nes, moved, wrong = walk_case(t)
            c = chr_ram(nes)
            d = (res[298][0] != ref_frame).any(-1); d[max(0, by - 16):by + 16, max(0, bx - 16):bx + 16] = False
            good = not wrong and c[:0xE00] == ref_chr[:0xE00] and c[0xF00:] == ref_chr[0xF00:] and c[0xE00:0xF00] == want_tiles(2) and nes.ram[WEAPON] == 2 and int(d.sum()) == 0
            if not good: bad.append((t, len(wrong), c[0xE00:0xF00] == want_tiles(2), int(d.sum())))
            if t == 20: sheet(GID, res, "e2e_scroll.png")
        print("歩きながらタッチ: 画面が流れた読み取り %d 回．タッチの時機を8通り変えて，基準と違ったもの=%s（空なら正しい）" % (moved, bad)); ok &= not bad
    if want(6):
        # 6) 切り替えたあとにやられる → 再開後は P（絵もゲームが読み直す）．もう一度タッチすると絵を送り直す
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0xA6]))
        def drop(nes, n):
            calm(nes)
            if 230 <= n < 232: nes.poke(0x600, 0xF0)
        res, writes, log, nes = run(GID, "cut", setup, taps=[(5,) + cell(4), (330,) + cell(4)], shots=[228, 320, 548], end=550, watch=watch, each=drop, **KW)
        lives = sorted(set(l[2] for l in log)); mid = [l for l in log if l[0] == 320][0]; again = len([1 for n, a, v in writes if n >= 330])
        good = len(lives) == 2 and mid[1] == 0 and nes.ram[WEAPON] == 4 and page(nes) == want_tiles(4) and again > 100
        print("やられたあと: 残機 %s，再開後（タッチ前）の武器番号=%d，再タッチで書いたバイト数 %d，武器番号=%d，絵が F と同じ=%s%s" %
              (lives, mid[1], again, nes.ram[WEAPON], page(nes) == want_tiles(4), "" if good else " !!")); ok &= good
        sheet(GID, res, "e2e_death.png")
    if want(7):
        # 7) 転送の途中でゲームの武器選択画面を開いて閉じる（開く時機を8通り）．閉じたあとの絵の全体が「転送が終わってから同じ操作をしたとき」と同じか
        def menu_case(t_open):
            return run(GID, "cut", setup, taps=[(5,) + cell(3)], pads=[(t_open, t_open + 1, "start"), (t_open + 25, t_open + 26, "start")], shots=[t_open + 10, t_open + 60], end=t_open + 64, each=each, **KW)
        ref = menu_case(230); want_chr = chr_ram(ref[3]); bad = []
        assert ref[3].ram[WEAPON] == 3 and ref[3].ram[0x42] == 5
        for t in (9, 12, 15, 18, 22, 27, 40, 77):
            res, writes, log, nes = menu_case(t)
            if not (chr_ram(nes) == want_chr and nes.ram[WEAPON] == 3 and bytes(nes.ram[0x3E0:0x3E4]) == bytes(ref[3].ram[0x3E0:0x3E4])): bad.append(t)
            if t == 18: sheet(GID, res, "e2e_menu.png")
        print("転送中に武器選択画面: 開く時機を8通り変えて，閉じたあとの絵・武器・色が基準と違ったもの=%s（空なら正しい）" % bad); ok &= not bad
    if want(8):
        # 8) ボス前の扉をくぐりながら切り替える（ゲーム自身が転送の口でボスの絵を送る場面）．ボスの絵（$0800〜$0CFF）が壊れないか
        def gate(nes): all_weapons(nes)
        def keep(nes, n):
            if nes.ram[0x3E] == 0 and nes.ram[0x26] == 0: calm(nes)      # 敵を消すのは通路だけ（ボス部屋でやるとロックマンがやられた）
            nes.poke(0x6A, 28)
        pads = [(1, 150, "right")] + [(k, k + 1, "a") for k in range(6, 150, 7)]       # ボス部屋に入ったあとは動かない
        def door_case(taps):
            watch = lambda nes, n: (n, int(nes.ram[0x26]), int(nes.ram[0x3E]))
            return run(GID, "cut_gate", gate, taps=taps, pads=pads, shots=[60, 120, 180, 395], end=400, watch=watch, each=keep, **KW)
        ref = door_case([]); want_chr = chr_ram(ref[3]); bad = []; done = []
        doors = sorted(set(l[0] for l in ref[2] if l[1])); intro = sorted(set(l[0] for l in ref[2] if 1 <= l[2] <= 4))
        assert doors and intro and ref[3].ram[0x3E] >= 5, "基準の操作でボス戦まで進めていない"
        ts = [3, 40, doors[0] - 2, doors[0] + 1, doors[0] + 6, doors[-1] - 3, doors[-1] + 1, intro[0] + 2, intro[-1] - 1, intro[-1] + 4]
        for t in ts:
            res, writes, log, nes = door_case([(t,) + cell(2)])
            c = chr_ram(nes); same = c[:0xE00] == want_chr[:0xE00] and c[0xF00:] == want_chr[0xF00:] and nes.ram[0x3E] >= 5
            sw = nes.ram[WEAPON] == 2
            if sw: done.append(t)
            if not same or (sw and c[0xE00:0xF00] != want_tiles(2)): bad.append(t)
            if t == ts[3]: sheet(GID, res, "e2e_door.png")
        print("扉をくぐりながら切り替え: 扉の動作は読み取り %d〜%d 回目，ボスの登場は %d〜%d 回目．タッチの時機 %s のうち，ボスの絵か武器の絵が基準と違ったもの=%s（空なら正しい）．切り替わったのは %s" %
              (doors[0], doors[-1], intro[0], intro[-1], ts, bad, done))
        ok &= not bad and len(done) >= 5
    if want(9):
        # 9) ほかのステージ（ガッツマン面）：G の絵はステージごとに違う．タッチで送った絵が，武器選択画面経由・ROM の表（ステージ 5 用）と同じか．B も確かめる
        for w in (6, 3):
            nes = nes_at("guts"); setup(nes); menu_switch(nes, w); calm(nes); nes.run(20); ref_page = page(nes); ref = fire(nes)
            res, writes, log, nes = run(GID, "guts", setup, taps=[(5,) + cell(w)], shots=[4, 218], end=220, each=each, **KW)
            same_chr = page(nes) == ref_page == want_tiles(w, 5); got = fire(nes); same = [ref[i] == got[i] for i in range(4)]
            good = nes.ram[WEAPON] == w and same_chr and all(same)
            print("ガッツマン面で %s: 武器番号=%d 絵16枚が武器選択画面経由・ROM と同じ=%s  色とスプライトが同じ=%s%s" % (WNAMES[w], nes.ram[WEAPON], same_chr, same, "" if good else " !!")); ok &= good
            if w == 6: sheet(GID, {k: (res[k][0] if k != 218 else nes.shot, res[k][1]) for k in res}, "e2e_guts.png")
    if want(10):
        # 10) ファイヤーマン面：ゲーム自身が背景の色を約8コマごとに送り直している．こちらの色の合図と重なっても色が壊れないか．
        #     タッチの時機を1回ずつずらして（読み取りは6コマごとなので，8コマ周期のどの位相にも当たる），ロックマンの所の色と，
        #     画面全体に出た色の集合（48コマぶん）が，武器選択画面経由と同じかを見る
        def colors(nes):
            out = set()
            for k in range(48): nes.run(1); out |= set(map(tuple, nes.frame[::2, ::2].reshape(-1, 3).tolist()))
            return out
        nes = nes_at("fire"); setup(nes); menu_switch(nes, 2); calm(nes); nes.run(20); ref = (rock_colors(nes), colors(nes), page(nes))
        bad = []
        for t in range(5, 17):
            res, writes, log, nes = run(GID, "fire", setup, taps=[(t,) + cell(2)], shots=[4, 60], end=62 if t != 8 else 60 + 160 * EVERY, each=each, **KW)
            got = (rock_colors(nes), colors(nes))
            if not (nes.ram[WEAPON] == 2 and got[0] == ref[0] and got[1] == ref[1]): bad.append((t, int(nes.ram[WEAPON]), got[0] == ref[0], got[1] == ref[1]))
            if t == 8:
                if page(nes) != ref[2]: bad.append((t, "絵"))
                sheet(GID, res, "e2e_fire.png")
        print("ファイヤーマン面（背景の色が動く）: タッチの時機を12通り変えて，色か絵が武器選択画面経由と違ったもの=%s（空なら正しい）" % bad); ok &= not bad
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
