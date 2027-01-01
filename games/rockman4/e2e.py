"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に capture.py と tools/build.py rockman4．
  python3 games/rockman4/e2e.py        （5分ほど．引数に番号を並べるとその項目だけ）
受け渡しは games/rockman2/e2e.py と同じ（0.1 秒ごとの読み取りのたびに6コマ進め，書き込みは1コマに1バイトずつ入れる）．
結果は .cache/rockman4/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm4lib import CACHE, GID, ROOT, nes_at, menu_switch, all_weapons, WNAMES, N_WEAPON, chr_ram, weapon_tiles
from e2elib import run, sheet
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

WEAPON = 0xA0; SLOTS = (0x301, 0x302, 0x303, 0x304)
ORDER = [0, 12, 4, 9, 11, 8, 10, 7, 13, 1, 3, 2, 5, 6]
KW = dict(weapon_addr=WEAPON, slots=SLOTS)


def cell(w):
    """view.js の武器の札の真ん中"""
    o = [0, 12, 4, 9, 11, 8, 10, 7, 13, 1, 3, 2, 5, 6]; n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))


def oam(nes):
    """画面に出ているスプライトの集合（位置・絵の番号・色の組）．背景の雨の動きは時機で変わるので，画面そのものではなくこれで比べる"""
    r = nes.ram
    return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF)


def fire(nes):
    """B を2コマ押して，7コマ後と21コマ後のスプライトの集合と，色（$610〜$61F）を返す"""
    out = []
    nes.hold("b"); nes.run(2); nes.pad = 0; nes.run(7); out.append(oam(nes)); nes.shot = nes.frame.copy(); nes.run(14); out.append(oam(nes))
    out.append(bytes(nes.ram[0x610:0x620]))
    return out


def page(nes): return chr_ram(nes, 0x1900, 0x1A00)


def main():
    prg = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID))); ok = True
    only = [int(a) for a in sys.argv[1:]]
    def want(n): return not only or n in only
    if want(1):
        # 1) 全武器：タッチ → 絵の転送が終わるまで待つ → 撃つ．PPU の絵16枚が ROM のその武器の絵と同じか，
        #    撃った後の画面が「ゲーム本来のポーズ画面で切り替えて撃ったとき」と同じかを見る
        for w in range(1, N_WEAPON):
            nes = nes_at("toad"); all_weapons(nes); menu_switch(nes, w)
            assert nes.ram[WEAPON] == w and page(nes) == weapon_tiles(prg, w), "ポーズ画面経由の切り替えが想定と違う"
            ref = fire(nes); en_ref = int(nes.ram[0xB0 + w])
            res, writes, log, nes = run(GID, "toad", all_weapons, taps=[(5,) + cell(w)], shots=[4, 12, 178], end=180, **KW)
            r = nes.ram; same_chr = page(nes) == weapon_tiles(prg, w); last = writes[-1][0] if writes else 0
            got = fire(nes); r2 = nes.ram
            same = [ref[i] == got[i] for i in range(3)]
            good = r[WEAPON] == w and same_chr and int(r2[0xB0 + w]) == en_ref and all(same)
            ok &= good
            print("武器 %2d %s: 武器番号=%d 色=%02X %02X  絵16枚が ROM と同じ=%s  撃った後のスプライト（7コマ後・21コマ後）と色がポーズ画面経由と同じ=%s  エネルギー %d（ポーズ画面経由 %d）  書き込み %d バイト（最後は読み取り %d 回目）%s" %
                  (w, WNAMES[w], r[WEAPON], r[0x612], r[0x613], same_chr, same, r2[0xB0 + w] & 0x1F, en_ref & 0x1F, len(writes), last, "" if good else " !!"))
            if w in (4, 9, 1, 13): sheet(GID, {k: (res[k][0] if k != 178 else nes.shot, res[k][1]) for k in res}, "e2e_weapon%02d.png" % w)
    if want(2):
        # 2) 弾が残っているあいだは待つ：バスターを撃った直後に DR をタッチ
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), [int(nes.ram[a] != 0) for a in SLOTS])
        res, writes, log, nes = run(GID, "toad", all_weapons, taps=[(11,) + cell(9)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch, **KW)
        sw = next((n for n, a, v in writes if a == WEAPON), None)
        fired = any(any(l[2]) for l in log if l[0] in (10, 11, 12))
        print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間に残っていた枠=%s（空なら正しい）" %
              (fired, sw, nes.applied[0][2] if nes.applied else "書かれず"))
        ok &= bool(fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[WEAPON] == 9)
        sheet(GID, res, "e2e_busy.png")
    if want(3):
        # 3) 持っていない武器は選べない（ラッシュコイルだけの状態でタッチ）
        res, writes, log, nes = run(GID, "toad", None, taps=[(5,) + cell(9), (15,) + cell(13)], shots=[8, 18], end=25, **KW)
        print("持っていない武器: 書き込み %d バイト（0 なら正しい） 武器番号=%d" % (len(writes), nes.ram[WEAPON])); ok &= not writes
        sheet(GID, res, "e2e_notowned.png")
    if want(4):
        # 4) ラッシュコイルを呼び出したまま別の武器へ：ラッシュが片づいて武器が替わる
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0x304]))
        res, writes, log, nes = run(GID, "toad", all_weapons, taps=[(5,) + cell(1), (190,) + cell(8)], pads=[(160, 161, "b")], shots=[4, 188, 200, 258], end=260, watch=watch, **KW)
        rush_out = any(l[2] for l in log if 170 <= l[0] < 190); r = nes.ram
        print("ラッシュコイル → RI: ラッシュが出ていた=%s，切り替え後の武器番号=%d，ラッシュの枠=%02X（0 なら片づいた）" % (rush_out, r[WEAPON], r[0x304]))
        ok &= bool(rush_out and r[WEAPON] == 8 and r[0x304] == 0)
        sheet(GID, res, "e2e_rush.png")
    if want(5):
        # 5) ボス戦：DR に切り替えて撃つ（トードマンに当たって体力が減るか）．ボス部屋は画面が流れないので絵も送られる
        pads = [(100 + k * 8, 101 + k * 8, "b") for k in range(12)]
        watch = lambda nes, n: (n, int(nes.ram[0xBF]))
        def face(nes, n):
            nes.poke(0xB0, 0x9C)
        res, writes, log, nes = run(GID, "boss", all_weapons, taps=[(5,) + cell(9)], pads=pads, shots=[4, 60, 110, 190], end=195, watch=watch, each=face, **KW)
        hps = sorted(set(l[1] for l in log), reverse=True)
        print("ボス戦で DR: 武器番号=%d 絵16枚が ROM と同じ=%s ボスの体力の推移 %s" % (nes.ram[WEAPON], page(nes) == weapon_tiles(prg, 9), hps))
        ok &= nes.ram[WEAPON] == 9 and len(hps) > 1 and page(nes) == weapon_tiles(prg, 9)
        sheet(GID, res, "e2e_boss.png")
    if want(6):
        # 6) 歩いて画面が流れているあいだ（ゲームが転送の口を背景の書き換えに使う）にタッチ：止まるまで絵は送らない．
        #    同じ操作でタッチしなかった場合と比べて，(a) 流れている最中に下画面が口へ1バイトも書いていない (b) ゲーム自身が口から送った背景の中身が全く同じ
        #    (c) 絵のほかの部分（$1900〜$19FF 以外）が1バイトも違わない (d) 止まったあと武器の絵16枚がそろう
        pads = [(8, 70, "right")]
        def records(b):
            """転送の口の中身のうち，実際に送られる部分（終わりの印まで）だけを取り出す"""
            i = 0
            while i < len(b) - 3 and b[i] < 0x80: i += 4 + b[i + 2]
            return bytes(b[:i + 1])
        watch = lambda nes, n: (n, records(nes.ram[0x780:0x7C0])) if nes.ram[0x19] or nes.ram[0x1A] else None
        base = run(GID, "toad", all_weapons, taps=[], pads=pads, shots=[150], end=152, watch=watch, **KW)
        def uniq(log, lim=999):
            """送られた中身の並び（同じ中身が2コマ続けて見えたら1回と数える：色の更新と重なるとゲームは転送を1コマ遅らせる）"""
            out = []
            for l in log:
                if l and l[0] < lim and (not out or out[-1] != l[1]): out.append(l[1])
            return out
        ref_chr = chr_ram(base[3]); ref_sent = uniq(base[2])
        bad = []
        for t in (5, 12, 20, 33, 47, 61, 68):
            res, writes, log, nes = run(GID, "toad", all_weapons, taps=[(t,) + cell(10)], pads=pads, shots=[40, 150], end=152, watch=watch, **KW)
            c = chr_ram(nes); moving = [n for n, a, v in writes if 0x780 <= a < 0x7B0 and 10 <= n < 70]
            sent = uniq(log, 72)
            good = (not moving and sent == ref_sent[:len(sent)] and len(sent) >= 40 and c[:0x1900] == ref_chr[:0x1900] and c[0x1A00:] == ref_chr[0x1A00:]
                    and c[0x1900:0x1A00] == weapon_tiles(prg, 10) and nes.ram[WEAPON] == 10)
            if not good: bad.append((t, len(moving), sent == ref_sent[:len(sent)], c[0x1900:0x1A00] == weapon_tiles(prg, 10)))
            if t == 20: sheet(GID, res, "e2e_scroll.png")
        print("歩きながらタッチ: タッチの時機を7通り変えて，基準と違ったもの=%s（空なら正しい）．ゲーム自身が歩行中に口から送った回数 %d" % (bad, len(ref_sent))); ok &= not bad
    if want(7):
        # 7) 切り替えたあとにやられる → 再開後は P（絵もゲームが戻す）．もう一度タッチすると絵を送り直す
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0xA1]))
        def drop(nes, n):
            if 150 <= n < 157: nes.poke(0x378, 0xF4)
        res, writes, log, nes = run(GID, "toad", all_weapons, taps=[(5,) + cell(7), (300,) + cell(7)], shots=[148, 290, 440], end=445, watch=watch, each=drop, **KW)
        lives = sorted(set(l[2] for l in log)); mid = [l for l in log if l[0] == 290][0]; again = len([1 for n, a, v in writes if n >= 300])
        print("やられたあと: 残機 %s，再開後（タッチ前）の武器番号=%d，再タッチで書いたバイト数 %d，武器番号=%d，絵が DI と同じ=%s" %
              (lives, mid[1], again, nes.ram[WEAPON], page(nes) == weapon_tiles(prg, 7)))
        ok &= len(lives) == 2 and mid[1] == 0 and nes.ram[WEAPON] == 7 and page(nes) == weapon_tiles(prg, 7) and again > 100
        sheet(GID, res, "e2e_death.png")
    if want(8):
        # 8) 転送の途中でゲームのポーズ画面を開いて閉じる（開く時機を8通り）．閉じたあとの絵の全体が「転送が終わってから同じ操作をしたとき」と同じか
        def menu_case(t_open):
            return run(GID, "toad", all_weapons, taps=[(5,) + cell(11)], pads=[(t_open, t_open + 1, "start"), (t_open + 25, t_open + 26, "start")], shots=[t_open + 10, t_open + 60], end=t_open + 64, **KW)
        ref = menu_case(190); want_chr = chr_ram(ref[3]); bad = []
        for t in (9, 12, 15, 18, 22, 27, 40, 77):
            res, writes, log, nes = menu_case(t)
            if not (chr_ram(nes) == want_chr and nes.ram[WEAPON] == 11): bad.append(t)
            if t == 18: sheet(GID, res, "e2e_menu.png")
        print("転送中にポーズ画面: 開く時機を8通り変えて，閉じたあとの絵か武器が基準と違ったもの=%s（空なら正しい）" % bad); ok &= not bad
    if want(9):
        # 9) レインフラッシュの最中は書かない（ゲームのポーズ画面も開かない）．終わるのを待ってから切り替わる
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0x13A]))
        res, writes, log, nes = run(GID, "toad", lambda nes: (all_weapons(nes), menu_switch(nes, 4)), taps=[(8,) + cell(9)], pads=[(4, 5, "b")], shots=[9, 40], end=44, watch=watch, **KW)
        rained = any(l[2] for l in log); during = [l for l in log if l[1] == 9 and l[2]]
        first = next((l[0] for l in log if l[1] == 9), None)
        print("レインフラッシュの最中のタッチ（読み取り 8 回目）: 雨が出た=%s，雨の最中に武器が替わったコマ数=%d（0 なら正しい），替わったのは読み取り %s 回目" % (rained, len(during), first))
        ok &= rained and not during and nes.ram[WEAPON] == 9
        sheet(GID, res, "e2e_rain.png")
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
