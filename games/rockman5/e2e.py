"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に capture.py と tools/build.py rockman5．
  python3 games/rockman5/e2e.py        （2分ほど）
受け渡しは games/rockman2/e2e.py と同じ（0.1 秒ごとの読み取りのたびに6コマ進め，書き込みは1コマに1バイトずつ入れる）．
結果は .cache/rockman5/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm5lib import CACHE, GID, ROOT, nes_at, menu_switch, all_weapons, WNAMES, N_WEAPON, CURSOR, BANK_TABLE
from e2elib import run, sheet
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

WEAPON = 0x32; SLOTS = (0x301, 0x302, 0x303, 0x304, 0x305)
KW = dict(weapon_addr=WEAPON, slots=SLOTS)


def cell(w):
    """view.js の武器の札の真ん中"""
    o = list(range(13)); n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))


def oam(nes):
    """画面に出ているスプライトの集合（位置・絵の番号・色の組）"""
    r = nes.ram
    return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF)


def fire(nes):
    """B を2コマ押して，7コマ後と21コマ後のスプライトの集合と，色（$610〜$61F）・スプライトの絵のバンク（$EC〜$EF）を返す"""
    out = []
    nes.hold("b"); nes.run(2); nes.pad = 0; nes.run(7); out.append(oam(nes)); nes.shot = nes.frame.copy(); nes.run(14); out.append(oam(nes))
    out.append(bytes(nes.ram[0x610:0x620]) + bytes(nes.ram[0xEC:0xF0]))
    return out


def main():
    prg = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID))); ok = True
    # 1) 全武器：タッチ → 撃つ．撃ったあとのスプライトの集合・色・絵のバンクが「ゲーム本来のポーズ画面で切り替えて撃ったとき」と同じかを見る
    for w in range(1, N_WEAPON):
        nes = nes_at("stone"); all_weapons(nes); menu_switch(nes, w); assert nes.ram[WEAPON] == w
        ref = fire(nes); en_ref = int(nes.ram[0xB0 + w])
        res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(5,) + cell(w)], shots=[4, 12, 22], end=24, **KW)
        r = nes.ram; st = (int(r[WEAPON]), int(r[0xED]), int(r[0x612]), int(r[0x613]))
        got = fire(nes); r2 = nes.ram
        same = [ref[i] == got[i] for i in range(3)]
        good = st[0] == w and st[1] == prg[BANK_TABLE + CURSOR[w]] and int(r2[0xB0 + w]) == en_ref and all(same)
        ok &= good
        print("武器 %2d %s: 武器番号=%d 絵のバンク=%02X 色=%02X %02X  撃った後のスプライト（7コマ後・21コマ後）と色・バンクがポーズ画面経由と同じ=%s  エネルギー %d（ポーズ画面経由 %d）  書き込み %d バイト%s" %
              (w, WNAMES[w], st[0], st[1], st[2], st[3], same, r2[0xB0 + w] & 0x1F, en_ref & 0x1F, len(writes), "" if good else " !!"))
        if w in (2, 6, 10, 12): sheet(GID, {k: (res[k][0] if k != 22 else nes.shot, res[k][1]) for k in res}, "e2e_weapon%02d.png" % w)
    # 2) 弾が残っているあいだは待つ：バスターを撃った直後に PS をタッチ
    watch = lambda nes, n: (n, int(nes.ram[WEAPON]), [int(nes.ram[a] != 0) for a in SLOTS])
    res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(11,) + cell(6)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch, **KW)
    sw = next((n for n, a, v in writes if a == WEAPON), None)
    fired = any(any(l[2]) for l in log if l[0] in (10, 11, 12))
    print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間に残っていた枠=%s（空なら正しい）" %
          (fired, sw, nes.applied[0][2] if nes.applied else "書かれず"))
    ok &= bool(fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[WEAPON] == 6)
    sheet(GID, res, "e2e_busy.png")
    # 3) 持っていない武器は選べない（ラッシュコイルだけの状態でタッチ）
    res, writes, log, nes = run(GID, "stone", None, taps=[(5,) + cell(6), (15,) + cell(12)], shots=[8, 18], end=25, **KW)
    print("持っていない武器: 書き込み %d バイト（0 なら正しい） 武器番号=%d" % (len(writes), nes.ram[WEAPON])); ok &= not writes
    sheet(GID, res, "e2e_notowned.png")
    # 4) ラッシュコイル／ビートを呼び出したまま別の武器へ：連れが片づいて武器が替わる
    for w, slot, name in ((10, 0x304, "ラッシュコイル"), (12, 0x301, "ビート")):
        watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[slot]))
        res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(5,) + cell(w), (60,) + cell(2)], pads=[(20, 21, "b")], shots=[4, 58, 70], end=75, watch=watch, **KW)
        out = any(l[2] for l in log if 40 <= l[0] < 60); r = nes.ram
        print("%s → GA: 連れが出ていた=%s，切り替え後の武器番号=%d，連れの枠=%02X（0 なら片づいた）" % (name, out, r[WEAPON], r[slot]))
        ok &= bool(out and r[WEAPON] == 2 and r[slot] == 0)
        sheet(GID, res, "e2e_mate%02d.png" % w)
    # 5) ボス戦：NB に切り替えて撃つ（ストーンマンに当たって体力が減るか）．下画面にボスの体力と効く武器が出る
    pads = [(30 + k * 7, 31 + k * 7, "b") for k in range(16)] + [(26, 29, "right")]
    watch = lambda nes, n: (n, int(nes.ram[0x458]))
    def keep(nes, n): nes.poke(0xB0, 0x9C)
    res, writes, log, nes = run(GID, "boss", all_weapons, taps=[(5,) + cell(4)], pads=pads, shots=[4, 30, 80, 140], end=145, watch=watch, each=keep, **KW)
    hps = sorted(set(l[1] for l in log), reverse=True)
    print("ボス戦で NB: 武器番号=%d ボスの体力の推移 %s" % (nes.ram[WEAPON], hps)); ok &= nes.ram[WEAPON] == 4 and len(hps) > 1
    sheet(GID, res, "e2e_boss.png")
    # 6) 切り替えたあとにやられる → 再開後は P に戻る．もう一度タッチすると切り替わる
    watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0xBF]), int(nes.ram[0xED]))
    def drop(nes, n):
        if 20 <= n < 27: nes.poke(0x378, 0xF4)
    res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(5,) + cell(9), (170,) + cell(9)], shots=[18, 160, 180], end=185, watch=watch, each=drop, **KW)
    lives = sorted(set(l[2] for l in log)); mid = [l for l in log if l[0] == 160][0]
    print("やられたあと: 残機 %s，再開後（タッチ前）の武器番号=%d バンク=%02X，再タッチ後の武器番号=%d バンク=%02X" % (lives, mid[1], mid[3], nes.ram[WEAPON], nes.ram[0xED]))
    ok &= len(lives) == 2 and mid[1] == 0 and nes.ram[WEAPON] == 9 and nes.ram[0xED] == prg[BANK_TABLE + CURSOR[9]]
    sheet(GID, res, "e2e_death.png")
    # 7) ゲームのポーズ画面を開いているあいだのタッチは受け付けない
    res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(22,) + cell(4)], pads=[(5, 6, "start")], shots=[21, 27], end=30, **KW)
    print("ポーズ画面の最中のタッチ: 書き込み %d バイト（0 なら正しい）" % len(writes)); ok &= not writes
    sheet(GID, res, "e2e_menu.png")
    # 8) 下画面で切り替えたあとにゲームのポーズ画面を開いて，何も選ばずに閉じる → 武器がそのまま（カーソル位置も書いているため）
    res, writes, log, nes = run(GID, "stone", all_weapons, taps=[(5,) + cell(7)], pads=[(20, 21, "start"), (45, 46, "start")], shots=[35, 78], end=80, **KW)
    print("切り替え後にポーズ画面を開閉: 武器番号=%d（7 なら正しい）" % nes.ram[WEAPON]); ok &= nes.ram[WEAPON] == 7
    sheet(GID, res, "e2e_reopen.png")
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
