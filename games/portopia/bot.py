"""自動で遊ばせて，RAM の変化（場所 $80，人物の変数 $82〜$8D，フラグ $0340〜）を記録する（番地の確認用）．
  python3 games/portopia/bot.py            … 屋敷まわりを一通り試して変化を表示し，途中の状態を .cache/portopia/ に保存"""
from pt import *
VARS = list(range(0x80, 0x8E))
def state():
    r = nes.ram
    return {"loc": int(r[0x80]), "vars": [int(r[a]) for a in VARS], "F": [f for f in flags(r) if f >= 0x200]}
def show(tag, a, b):
    out = []
    if a["loc"] != b["loc"]: out.append("場所 %d→%d" % (a["loc"], b["loc"]))
    for i, ad in enumerate(VARS[1:], 1):
        if a["vars"][i] != b["vars"][i]: out.append("$%02X %d→%d" % (ad, a["vars"][i], b["vars"][i]))
    for f in b["F"]:
        if f not in a["F"]: out.append("+F%03X" % f)
    for f in a["F"]:
        if f not in b["F"]: out.append("-F%03X" % f)
    if out: print("  %s: %s" % (tag, " ".join(out)))
def at_main(): return nes.ram[0x6E] == 0xFF
def back():
    for _ in range(6):
        wait_menu()
        if at_main(): return
        nes.press("b", 4, 40)
def try_all(cmd, depth=0, path=(), skip=()):
    """コマンド cmd を選び，サブメニューが出たら全部の語を順に試す"""
    back(); s0 = state()
    try: choose(cmd)
    except RuntimeError as e: print("  ", e); return
    wait_menu()
    if at_main(): show(cmd, s0, state()); return
    subs = [x for x in words() if x not in skip]
    for sub in subs:
        back(); s0 = state()
        try:
            choose(cmd); wait_menu()
            if at_main() or sub not in words(): continue
            choose(sub); wait_menu()
            if not at_main():
                subs2 = words()
                for s2 in subs2[:6]:
                    back(); s0 = state(); choose(cmd); wait_menu()
                    if at_main() or sub not in words(): break
                    choose(sub); wait_menu()
                    if at_main() or s2 not in words(): break
                    choose(s2); wait_menu(); back(); show("%s>%s>%s" % (cmd, sub, s2), s0, state())
            else: show("%s>%s" % (cmd, sub), s0, state())
        except RuntimeError as e: print("  ", cmd, sub, e)
    back()
def sweep(cmds=("ひとに きけ", "ひと しらべろ", "ひと さがせ", "なにか しらべろ", "たたけ", "なにか とれ", "もちもの")):
    print("== 場所 %d" % nes.ram[0x80])
    for c in cmds: try_all(c, skip=("むしめがね",))
def go(*ws):
    back(); s0 = state(); do("ばしょいどう", *ws); back(); show("→" + ">".join(ws), s0, state())
if __name__ == "__main__":
    load("menu"); sweep()
    go("やまかわのやしき"); sweep()
    go("やしきの なか"); sweep()
    go("となりの へや"); sweep(); save("b1")
    print(state())
