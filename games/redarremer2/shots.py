"""下画面の主な画面を撮り（.cache/redarremer2/shots/），番地をゲームのメニューで確かめる．先に tools/build.py redarremer2．
  python3 games/redarremer2/shots.py
場面：電源投入 → スタート →「スタート」を選ぶ → 王様の話を A で送る → 王の間で動ける状態（start.st）
確かめ方：番地を書き換えてからゲームのメニュー「つよさ」「まりょく」を開き，表示がどう変わるかを見る（verify_*.png）"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ral import *
import gamelib, shot

G = gamelib.game(GID); PTS = gamelib.points(G); OUT = os.path.join(C, "shots"); KEY = "redarremer2_ds"


boot0 = None


def vals0(nes):
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def boot():
    global boot0
    nes = nes_at(); nes.run(300); boot0 = nes.save_state(); nes.press("start", 5, 60); nes.run(60); nes.press("a", 5, 60)
    for i in range(30): nes.press("a", 5, 70)
    assert nes.ram[0x36] == 3 and nes.ram[0x40] == 2
    save(nes, "start"); return nes


def vals(nes, pokes=()):
    for a, v in pokes: nes.poke(a, v)
    nes.run(2)
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


def menu(nes, st, i, pokes=()):
    """ゲームのメニューを開く（0 つよさ，1 どうぐ，2 まりょく）"""
    nes.load_state(st); nes.run(2)
    for a, v in pokes: nes.poke(a, v)
    nes.press("start", 5, 30)
    for k in range(i): nes.press("down", 4, 10)
    nes.press("a", 5, 45); return nes.frame.copy()


def take(name, query, data, store=None):
    q = query + ("&store=" + json.dumps({KEY: store}) if store else "")
    r = shot.shot(GID, os.path.join(OUT, name + ".png"), q, json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def warp(nes, st, n, wait=300):
    """出口番号 $EB に n を書いて場面を切り替える（ゲームが出口に触れたときと同じ処理 $E398〜 が走る）"""
    nes.load_state(st); nes.run(2); nes.poke(0xEB, n); nes.run(wait); return nes


def main():
    nes = boot(); st = nes.save_state()
    FRESH = {"deaths": 0, "swaps": 0, "got": [], "pw": []}
    SOME = {"deaths": 7, "swaps": 12, "got": [0, 1, 2], "pw": []}
    start = vals(nes)
    title = dict(start, hpmax=0, hp=0, owned=0, lives=0)
    nes.load_state(st); mid = vals(nes, [(0x64, 0x07), (0x37, 2), (0x36, 6), (0x38, 4), (0x63, 2), (0x39, 3), (0x7D, 1), (0x7E, 0x25), (0x583, 1), (0x584, 5), (0x585, 9), (0x58B, 14), (0x58C, 17)])
    nes.load_state(st); low = vals(nes, [(0x64, 0x1F), (0x37, 4), (0x36, 8), (0x38, 1), (0x63, 4), (0x40, 5)])
    take("01_title", "tab=0", title, FRESH)
    take("02_start", "tab=0", start, FRESH)
    take("03_magic", "tab=0", mid, SOME)
    take("04_low_life", "tab=0", low, SOME)
    take("05_status", "tab=1", mid, SOME)
    take("06_record", "tab=3", mid, SOME)
    take("07_got", "tab=0", [{"v": start}, {"v": dict(start, owned=3)}], FRESH)
    r = take("08_tap_buster", "tab=0", [{"v": mid}, {"tap": [160, 25 + 31 + 15]}, {"v": dict(mid, magic=1)}], SOME)
    take("09_tap_notowned", "tab=0", [{"v": mid}, {"tap": [160, 25 + 4 * 31 + 15]}], SOME)
    take("10_tap_title", "tab=0", [{"v": title}, {"tap": [160, 40]}], FRESH)
    take("11_items", "tab=2", mid, SOME)
    take("12_items_empty", "tab=2", start, FRESH)
    # --- 番地の確認（ゲームのメニューの表示で）
    fr = [menu(nes, st, 0), menu(nes, st, 2),
          menu(nes, st, 2, [(0x64, 0x1F)]), menu(nes, st, 2, [(0x64, 0x15)]),
          menu(nes, st, 0, [(0x36, 6), (0x38, 2), (0x63, 2), (0x39, 5)])]
    # 下画面の書き込み（バスターへ）をそのまま入れてから「つよさ」を開く．魔法は3つ持っていることにしておく
    nes.load_state(st); nes.poke(0x64, 0x07); nes.poke(0x37, 2); nes.run(3)
    for a, v in r["writes"]: nes.poke(a, v)
    nes.run(3); nes.press("start", 5, 30); nes.press("a", 5, 45); fr.append(nes.frame.copy())
    print("書き込みのあと：$37 = %d（1 ならバスター）" % nes.ram[0x37])
    # ジャンプ $7D，たましい $7E，道具 $0583〜，装備 $058B〜：書いてからメニューを開く
    fr += [menu(nes, st, 0, [(0x7D, 2), (0x7E, 0x37), (0x58B, 14), (0x58C, 17), (0x58D, 19)]),
           menu(nes, st, 1, [(0x583 + i, 1 + i) for i in range(8)]), menu(nes, st, 1, [(0x583 + i, 9 + i) for i in range(8)]),
           menu(nes, st, 1, [(0x583 + i, 17 + i) for i in range(4)])]
    sheet(fr, "shots/verify_menu.png", 5)

    # ===== アクション面（出口番号 $EB を書いて入る） =====
    af = []
    nes = warp(nes, st, 3); save(nes, "act"); act = nes.save_state(); a0 = vals(nes); af.append(nes.frame.copy())
    print("アクション面（出口 3）：場所 $40=%02X ライフ %d/%d 飛行 $3B=%02X" % (a0["room"], a0["hp"], a0["hpmax"], a0["fly"]))
    # 飛行ゲージ：ジャンプ → 空中で A → 浮いている間 $3B が減り，着地で $5F に戻る
    nes.hold("a"); nes.run(12); nes.pad = 0; nes.run(6); nes.hold("a"); nes.run(3); nes.pad = 0; fly = []; log = []
    for i in range(110):
        nes.run(1); v = vals0(nes); fly.append({"v": v})
        if i % 10 == 0: log.append("%02X" % v["fly"])
        if i == 30: af.append(nes.frame.copy()); flymid = v
    print("飛行中の $3B（10コマごと）：", " ".join(log))
    take("13_fly_magic", "tab=0", flymid, SOME); take("14_fly_status", "tab=1", flymid, SOME)
    # 魔法を持ち替えて撃つ：下画面のタッチが出した書き込みを入れてから B．弾の種類（$0301〜）は 魔法番号＋2
    for m in range(5):
        nes.load_state(act); nes.run(2); nes.poke(0x64, 0x1F); nes.poke(0x37, (m + 1) % 5); nes.run(3); cur = vals0(nes)
        rr = shot.shot(GID, os.path.join(OUT, "tmp.png"), "tab=0", json.dumps([{"v": cur}, {"tap": [160, 25 + m * 31 + 15]}]))
        for a, v in rr["writes"]: nes.poke(a, v)
        nes.run(2); nes.hold("b"); nes.run(4); nes.pad = 0; nes.run(8); ram = nes.ram
        print("  魔法 %d をタッチ → 書き込み %s → B → 弾の枠 $0301〜03 = %s" % (m, rr["writes"], " ".join("%02X" % x for x in ram[0x301:0x304])))
        af.append(nes.frame.copy())
    os.remove(os.path.join(OUT, "tmp.png"))
    # ダメージ：出口 4 の面は放っておくと敵に当たる → $38 が 3→2→1→0
    nes.load_state(st); nes.run(2); nes.poke(0xEB, 4); last = None; dmg = []
    for i in range(300):
        nes.run(1); v = vals0(nes)
        if i % 6 == 0: dmg.append({"v": v})
        if v["hp"] != last: print("  出口 4 の面 %d コマめ：ライフ %d/%d" % (i, v["hp"], v["hpmax"])); last = v["hp"]; af.append(nes.frame.copy()); low1 = v if v["hp"] == 1 else None
    take("15_damage", "tab=0", dmg[:42], SOME)
    # ボス：出口 1 の面．自機の高さ（$0364）を頭の高さに固定して撃つ → 枠 5 の体力 $041D が 120 から 1 ずつ減る
    nes = warp(nes, st, 1); bs = [{"v": vals0(nes)}]; last = None; af.append(nes.frame.copy())
    for i in range(700):
        b = ["right"] if i < 3 else []
        if i % 10 < 3: b.append("b")
        nes.hold(*b); nes.poke(0x364, 0x40); nes.poke(0x38, 3); nes.run(1); v = vals0(nes)
        if i % 10 == 0: bs.append({"v": v})
        if v["b5"] != last: print("  ボス %d コマめ：$041D = %d" % (i, v["b5"])); last = v["b5"]
    af.append(nes.frame.copy()); nes.pad = 0
    take("16_boss", "tab=1", bs, SOME)
    for n in (2, 0x0A, 0x0B, 0x25):
        nes = warp(nes, st, n); v = vals0(nes); print("  出口 %02X の面：場所 %02X 体力の並び（枠 4〜11） %s" % (n, v["room"], [v["b%d" % i] for i in range(4, 12)]))
    sheet(af, "shots/verify_action.png", 5)
    # ===== あくまのすうじ：タイトルの入力画面で数字を変える → $0590〜 にそのまま入る =====
    nes.load_state(boot0); nes.run(1); nes.press("start", 5, 60); nes.run(60); nes.press("down", 5, 20); nes.press("a", 5, 90)
    for k in ["up", "up", "up", "right", "up", "right", "down", "right", "right", "up", "up"]: nes.press(k, 5, 20)
    pv = vals0(nes); print("入力画面：$0590〜 =", [pv["p%d" % i] for i in range(16)]); nes.screenshot(os.path.join(OUT, "verify_password_entry.png"), 1)
    take("17_pw_typing", "tab=2", dict(title, **{k: pv[k] for k in pv if k[0] == "p"}), FRESH)
    issued = dict(mid, **{"p%d" % i: d for i, d in enumerate([3, 1, 9, 0, 2, 0, 0, 0, 0, 0, 4, 0, 1, 0, 2, 0xFF])})
    take("18_pw_issued_mock", "tab=2", [{"v": mid}, {"v": issued}], FRESH)
    names = sorted(f for f in os.listdir(OUT) if f[:2].isdigit())
    ims = [Image.open(os.path.join(OUT, f)).convert("RGB").resize((320, 240), Image.NEAREST) for f in names]
    sh = Image.new("RGB", (5 * 324, ((len(ims) + 4) // 5) * 244), (60, 60, 60))
    for i, im in enumerate(ims): sh.paste(im, ((i % 5) * 324 + 2, (i // 5) * 244 + 2))
    sh.save(os.path.join(OUT, "_all.png"))


if __name__ == "__main__":
    main()
