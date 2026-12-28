"""実際に 1-1 を最初から最後まで進め，その間の RAM の値を下画面に流して確かめる（先に tools/build.py kirby）．
  python3 games/kirby/verify_play.py
・広場 → 1-1 に入る：上の帯が LEVEL1-1 になる（最初の部屋の番号から）
・最後の扉の手前で，ストックの UFO を予約 → 扉で UFO になる → ゴール後に UFO が消えても，ストックには入らない（外したのではないから）
・クリアして広場に戻る：「とびら」の 1-1 が緑になる
画像：.cache/kirby/shots/play_*.png（左＝ゲーム，右＝下画面）"""
from test_stock import *


def fly(L, maxf=3600):
    last = None; still = 0
    for i in range(maxf):
        nes.poke(0x5F9, 0x40); L.run(1, "right", "up") if (i % 20) < 12 else L.run(1, "right")
        if i % 30 == 29:
            band = nes.frame[60:170:4, ::4].astype(int); still = still + 1 if last is not None and np.abs(band - last).mean() < 2 else 0; last = band
            if still >= 4: break
    for i in range(240): nes.poke(0x5F9, 0x40); L.run(1)


def door(L):
    """扉に入れる位置を先にさがしてから（下画面には流さない），本番を流す"""
    S = nes.save_state(); r0 = room(nes); t0 = L.t
    for n in (0, -6, -12, -18, -24, -30, -36, -42, -48, 6, 12):
        nes.load_state(S); nes.run(1)
        if n: nes.hold("left" if n < 0 else "right"); nes.run(abs(n)); nes.pad = 0; nes.run(20)
        nes.press("up", 4, 280)
        if room(nes) != r0: break
    nes.load_state(S); nes.run(1)
    if n: L.run(abs(n), "left" if n < 0 else "right"); L.run(20)
    L.run(4, "up"); L.run(280)
    return room(nes) != r0


def pic(L, name, tab):
    out = os.path.join(SH, "_ds.png")
    steps = L.steps + ([{"tap": [53 + 107 * tab, 230]}] if tab else [])
    shotmod.shot(GID, out, "tab=0&store=" + json.dumps(L.store), json.dumps(steps))
    ds = np.array(Image.open(out).convert("RGB").resize((320, 240), Image.NEAREST))
    img = np.zeros((240, 576, 3), np.uint8); img[:, :256] = nes.frame; img[:, 256:] = ds
    Image.fromarray(img).save(os.path.join(SH, "play_%s.png" % name))


load(nes, "hub1"); L = Link([{"a": 0x17, "c": 0}, None, None], "play"); L.run(30)
check(L.dbg["lv"] == 1 and L.dbg["cur"] is None, "広場：レベル %s" % L.dbg["lv"]); pic(L, "1hub", 1)
L.run(14, "left"); L.run(20); L.run(5, "up"); L.run(500)
check(L.dbg["cur"] == {"lv": 1, "room": 0x2B}, "1-1 に入った：控え %s" % L.dbg["cur"]); pic(L, "2stage", 0)
fly(L); check(door(L), "部屋 2C へ"); fly(L); check(door(L), "部屋 2D へ"); fly(L)
L.tap_slot(0); L.run(12); check(L.dbg["resv"] is not None, "UFO を予約：" + L.dbg["msg"])
check(door(L) and nes.ram[0x5E3] == 0x17 and nes.ram[0x5E0] == 0x0D, "ゴールの部屋へ．UFO になった：%s" % state()); pic(L, "3ufo", 0)
for i in range(700): L.run(1, "right", "up") if (i % 20) < 12 else L.run(1, "right")
r = nes.ram
check(room(nes)[0] == 0 and r[0x521] == 1, "クリアして広場へ戻った：$0521=%02X %s" % (r[0x521], state()))
check(L.slots() == [None, None, None], "消えた UFO はストックに入らない：%s（能力 %02X）" % (L.slots(), r[0x5E3]))
check(L.dbg["cur"] is None, "広場に戻ると控えが消える"); pic(L, "4clear", 1)
print("\n結果：%s" % ("すべて OK" if not fails else "NG %d 件" % len(fails)))
