"""下画面のプログラム（dist の app.js そのもの）をエミュレータにつないで動かす通し試験．先に capture.py と tools/build.py rockman3．
  python3 games/rockman3/e2e.py
ヘッドレスの Chrome が 0.1 秒ごとに /ram.json を読みに来るたびにエミュレータを6コマ進め，/_write で届いた書き込みを1コマに1バイトずつ
メモリへ入れる（games/rockman2/e2e.py と同じ受け渡し）．タッチとボタン操作は「何回目の読み取りか」で指定する．
結果は .cache/rockman3/shots/e2e_*.png（左＝ゲーム画面，右＝下画面）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm3lib import CACHE, GID, ROOT, nes_at, menu_switch, all_weapons, WNAMES, N_WEAPON
from e2elib import run, sheet
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

WEAPON = 0xA0; SLOTS = (0x301, 0x302, 0x303)


def cell(w):
    """view.js の武器の札の真ん中"""
    o = [0, 1, 2, 3, 4, 5, 6, 8, 10, 7, 9, 11]; n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))


def fire(nes):
    """B を2コマ押して，7コマ後と21コマ後の画面を返す"""
    out = []
    nes.hold("b"); nes.run(2); nes.pad = 0; nes.run(7); out.append(nes.frame.copy()); nes.run(14); out.append(nes.frame.copy())
    return out


def main():
    ok = True
    # 1) 全武器：タッチ → 撃つ．同じ場面で「ゲーム本来のポーズ画面で切り替えて撃ったとき」と，撃った後の画面が1画素も違わないかを見る
    for w in range(1, N_WEAPON):
        nes = nes_at("snake"); all_weapons(nes); menu_switch(nes, w); want = fire(nes); en_want = int(nes.ram[0xA2 + w])
        res, writes, log, nes = run(GID, "snake", all_weapons, taps=[(5,) + cell(w)], shots=[4, 12], end=14, weapon_addr=WEAPON, slots=SLOTS)
        r = nes.ram; state = (int(r[0xA0]), int(r[0xEB]), int(r[0x612]), int(r[0x613]), int(r[0xB1]), int(r[0xA1]), int(r[0xB4]))
        got = fire(nes); r = nes.ram
        same = [bool((want[i][24:] == got[i][24:]).all()) for i in range(2)]     # 上の24画素は除く．1枚目はラッシュ3種だけ背景の色の動きの時機がずれる（2枚目で判定）
        good = state[0] == w and same[1] and int(r[0xA2 + w]) == en_want
        ok &= good
        print("武器 %2d %s: 武器番号=%d 絵のバンク=%02X 色=%02X %02X  撃った後の画面がポーズ画面経由と同じ=%s  エネルギー %d（ポーズ画面経由 %d）  書き込み %d バイト %s" %
              (w, WNAMES[w], state[0], state[1], state[2], state[3], same, r[0xA2 + w] & 0x1F, en_want & 0x1F, len(writes), "" if good else "!!"))
        if w in (1, 3, 7, 10): sheet(GID, {k: (res[k][0] if k != 12 else got[0], res[k][1]) for k in res}, "e2e_weapon%02d.png" % w)
    # 2) 弾が残っているあいだは待つ：バスターを撃った直後に HA をタッチ
    watch = lambda nes, n: (n, int(nes.ram[WEAPON]), [int(nes.ram[a]) >> 7 for a in SLOTS])
    res, writes, log, nes = run(GID, "snake", all_weapons, taps=[(11,) + cell(3)], pads=[(9, 10, "b")], shots=[11, 12, 20, 40], end=60, watch=watch, weapon_addr=WEAPON, slots=SLOTS)
    sw = next((n for n, a, v in writes if a == WEAPON), None)
    fired = any(any(l[2]) for l in log if l[0] in (10, 11, 12))
    print("弾が残っているとき: タッチは読み取り 11 回目（そのとき弾あり=%s），武器番号が入ったのは %s 回目，その瞬間に残っていた枠=%s（空なら正しい）" %
          (fired, sw, nes.applied[0][2] if nes.applied else "書かれず"))
    ok &= bool(fired and sw is not None and sw > 11 and nes.applied and not nes.applied[0][2] and nes.ram[WEAPON] == 3)
    sheet(GID, res, "e2e_busy.png")
    # 3) 持っていない武器は選べない（ラッシュコイルだけの状態でタッチ）
    res, writes, log, nes = run(GID, "snake", None, taps=[(5,) + cell(3), (15,) + cell(10)], shots=[8, 18], end=25, weapon_addr=WEAPON, slots=SLOTS)
    print("持っていない武器: 書き込み %d バイト（0 なら正しい） 武器番号=%d" % (len(writes), nes.ram[WEAPON])); ok &= not writes
    sheet(GID, res, "e2e_notowned.png")
    # 4) ラッシュコイルを呼び出したまま別の武器へ：ラッシュが片づいて武器が替わる（ゲームのポーズ画面と同じ）
    watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0x301]) >> 7)
    res, writes, log, nes = run(GID, "snake", all_weapons, taps=[(5,) + cell(7), (60,) + cell(2)], pads=[(20, 21, "b")], shots=[4, 58, 70], end=75, watch=watch, weapon_addr=WEAPON, slots=SLOTS)
    rush_out = any(l[2] for l in log if 30 <= l[0] < 60); r = nes.ram
    print("ラッシュコイル → NE: ラッシュが出ていた=%s，切り替え後の武器番号=%d，ラッシュの枠=%02X（0 なら片づいた）" % (rush_out, r[WEAPON], r[0x301]))
    ok &= bool(rush_out and r[WEAPON] == 2 and not r[0x301] & 0x80)
    sheet(GID, res, "e2e_rush.png")
    # 5) ボス戦：NE に切り替えて撃つ（スネークマンに当たって体力が減るか）．下画面にボスの体力と効く武器が出る
    pads = []
    for k in range(14): pads += [(40 + k * 6, 41 + k * 6, "b")]
    watch = lambda nes, n: (n, int(nes.ram[0xB0]) & 0x1F)
    res, writes, log, nes = run(GID, "boss", all_weapons, taps=[(5,) + cell(2)], pads=pads + [(30, 38, "right")], shots=[4, 30, 80, 130], end=135, watch=watch, weapon_addr=WEAPON, slots=SLOTS)
    hps = sorted(set(l[1] for l in log), reverse=True)
    print("ボス戦で NE: 武器番号=%d ボスの体力の推移 %s" % (nes.ram[WEAPON], hps)); ok &= nes.ram[WEAPON] == 2 and len(hps) > 1
    sheet(GID, res, "e2e_boss.png")
    # 6) 切り替えたあとにやられる → 再開後は P に戻る（色もバンクもゲームが戻す）．もう一度タッチすると切り替わる
    def fall(nes):
        all_weapons(nes)
    watch = lambda nes, n: (n, int(nes.ram[WEAPON]), int(nes.ram[0xAE]), int(nes.ram[0xEB]))
    def drop(nes, n):
        if 20 <= n < 24: nes.poke(0x3C0, 0xF0); nes.poke(0x3E0, 1)
    res, writes, log, nes = run(GID, "snake", fall, taps=[(5,) + cell(10), (150,) + cell(10)], shots=[18, 140, 160], end=165, watch=watch, each=drop, weapon_addr=WEAPON, slots=SLOTS)
    lives = sorted(set(l[2] for l in log)); mid = [l for l in log if l[0] == 140][0]
    print("やられたあと: 残機 %s，再開後（タッチ前）の武器番号=%d バンク=%02X，再タッチ後の武器番号=%d バンク=%02X" % (lives, mid[1], mid[3], nes.ram[WEAPON], nes.ram[0xEB]))
    ok &= len(lives) == 2 and mid[1] == 0 and nes.ram[WEAPON] == 10 and nes.ram[0xEB] == 6
    sheet(GID, res, "e2e_death.png")
    # 7) ゲームのポーズ画面を開いているあいだのタッチは受け付けない
    res, writes, log, nes = run(GID, "snake", all_weapons, taps=[(20,) + cell(4)], pads=[(5, 6, "start")], shots=[19, 25], end=30, weapon_addr=WEAPON, slots=SLOTS)
    print("ポーズ画面の最中のタッチ: 書き込み %d バイト（0 なら正しい）" % len(writes)); ok &= not writes
    sheet(GID, res, "e2e_menu.png")
    # 8) 下画面で切り替えたあとにゲームのポーズ画面を開いて，何も選ばずに閉じる → 武器がそのまま（カーソル位置も書いているため）
    res, writes, log, nes = run(GID, "snake", all_weapons, taps=[(5,) + cell(8)], pads=[(20, 21, "start"), (40, 41, "start")], shots=[30, 68], end=70, weapon_addr=WEAPON, slots=SLOTS)
    print("切り替え後にポーズ画面を開閉: 武器番号=%d（8 なら正しい）" % nes.ram[WEAPON]); ok &= nes.ram[WEAPON] == 8
    sheet(GID, res, "e2e_reopen.png")
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
