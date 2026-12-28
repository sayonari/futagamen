"""番地と仕組みの確認（エミュレータで実際に動かす）． python3 verify.py
 1. 隠しアイテム：ROM の表の場所の下に立ち，表のボタンを押すと出るか（エリア 1・2・4・5．出たら $A4/$A5 のビットが立つ）
 2. やられたとき：時間切れにして，残り人数（$46）とモード（$00）の移り変わりを見る
 3. 出口：鍵を 3 本にして出口の前で上を押し，次のエリアへ移るときの値の移り変わりを見る
 4. デモ：タイトルで放置したときの $00・$03"""
import json
from gl import *
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import objects

PRG = gamelib.prg(open(os.path.join(ROOT, "roms", "goonies.nes"), "rb").read())
BTN = {0x80: "a", 0x40: "b", 0x08: "up", 0x04: "down", 0x02: "left", 0x01: "right"}


def goto(nes, S, page):
    nes.load_state(S); nes.run(1); nes.poke(0x80, page); nes.poke(0x81, 0); nes.poke(0x01, 0); nes.poke(0x00, 4); nes.run(200)


def try_spot(nes, S, page, t, x, y, buttons):
    """場所 (x,y) の下に自機を置いてボタンを押す．出たら (置いた Y, 何コマ目) を返す"""
    goto(nes, S, page); st = nes.save_state()
    grp = 0xA4 + (t >> 3); bit = 1 << (t & 7)
    for py in range(y, min(y + 0x50, 0xD8), 4):
        nes.load_state(st); nes.run(1)
        for f in range(12):
            nes.poke(0x471, x); nes.poke(0x461, py); nes.poke(0xA0, 23)
            nes.hold(*buttons); nes.run(1)
            if nes.ram[grp] & bit: nes.pad = 0; return py, f
        nes.pad = 0
    return None


if __name__ == "__main__":
    nes = start_state(); S = nes.save_state()
    print("== 1. 隠しアイテム")
    for area, pages in ((1, (0x6A, 0x6B, 0x6C)), (2, (0x15, 0x17)), (4, (0x2D, 0x39)), (5, (0x34, 0x49))):
        mask = PRG[0x5082 + area]; btn = [n for b, n in BTN.items() if mask & b]
        for p in pages:
            for t, x, y in objects(PRG, p):
                if t >= 0x18: continue
                r = try_spot(nes, S, p, t, x, y, btn)
                wrong = try_spot(nes, S, p, t, x, y, ["select"]) if r else None      # 関係ないボタンでは出ないこと
                print("エリア%d ページ%02X 種類%02X (%02X,%02X) ボタン%s → %s ／ 別のボタンでは %s" % (area, p, t, x, y, "+".join(btn), "出た（自機Y=%02X）" % r[0] if r else "出ない", "出た！" if wrong else "出ない"))
    print("== 2. 時間切れでやられる")
    nes.load_state(S); nes.run(1); nes.poke(0x90, 0x01); nes.poke(0x91, 0); last = None
    for f in range(900):
        nes.run(1); r = nes.ram; cur = (int(r[0]), int(r[0x46]), int(r[0xA3]))
        if cur != last: print("  %4d コマ  モード %d  残り %d  エリア %d  時間 %02X%02X" % (f, cur[0], cur[1], cur[2], r[0x91], r[0x90])); last = cur
    print("== 3. 出口（鍵 3 本）")
    nes.load_state(S); nes.run(1); nes.poke(0x5DF, 3); last = None
    for f in range(1500):
        if f < 400: nes.poke(0x471, 0x5C); nes.poke(0x461, 0x96) if f < 5 else None; nes.hold("up")
        else: nes.pad = 0
        nes.run(1); r = nes.ram; cur = (int(r[0]), int(r[0xA3]), int(r[0x80]), int(r[0x5DF]), int(r[0x337]))
        if cur != last: print("  %4d コマ  モード %d  エリア %d  ページ %02X  鍵 %d  $0337=%d  時間 %02X%02X" % (f, cur[0], cur[1], cur[2], cur[3], cur[4], r[0x91], r[0x90])); last = cur
    nes.screenshot(os.path.join(C, "verify_exit.png"), 1)
