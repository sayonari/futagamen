"""戦いの見込みの計算を，本物の戦いと照らす： python3 games/kaeru/test_fight.py [回数]"""
import os, random, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from states import W
import kaerurom as K, gamelib
r = K.Rom(gamelib.rom_bytes(gamelib.game("kaeru"))); WB = [2, 4, 6, 9]
def fight(p, sp, ar, wp, life, e, first):
    """p 力, sp スピード, ar 盾の番号か 255, wp つるぎの番号, life 体力．first＝先になぐるか → (勝つか, 残り, 相手の残り)"""
    hp, a = e["hp"], max(0, p + (WB[wp - 0x18] if 0x18 <= wp <= 0x1B else 0) - e["df"]); b = max(0, e["pw"] - (ar + 1 if ar < 4 else 0)); me = first
    if a >= hp: return True, life, 0      # さわっただけで はじきとばす
    if not a and not b: return None
    for _ in range(400):
        for _ in range((sp if a else 1) if me else (e["sp"] if b else 1)):
            if me: hp -= a
            else: life -= b
            if hp <= 0: return True, life, 0
            if life <= 0: return False, 0, hp
        me = not me
    return None
if __name__ == "__main__":
    random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1); P = [(a, x, y, o) for a in (0, 1, 11) for (x, y), v in r.rooms(a).items() if r.ok(v) for o in r.parts(a, v[0][2])["ob"] if o[0] == 255 and o[1] in K.FOE and o[2] < 150 and 16 <= o[3] < 110]
    n = W(); ok = ng = skip = blow = 0
    for _ in range(int(sys.argv[1]) if len(sys.argv) > 1 else 30):
        a, x, y, o = random.choice(P); e = r.foe(o[1]); n.load("c3"); p, sp, ar, wp, life = random.randint(0, 6), random.randint(1, 5), random.choice((255, 0, 1, 2, 3)), random.randint(0x18, 0x1B), random.randint(8, 40)
        n.wr((0xCBC9, p), (0xCBCA, sp), (0xCBE3, ar), (0xCBE6, wp), (0xCBF3, wp), (0xCBCC, life), (0xCBCD, 40)); n.to(a, x, y, o[2] & 0xF8, o[3] & 0xF8)
        w = [fight(p, sp, ar, wp, life, e, f) for f in (True, False)]; q = life; got = None; seen = 0
        for t in range(260):
            n.go(("up", "right", "down", "left")[t // 3 & 3] + ":4:6" if not seen else "w:10", 0); m = int(n.n.peek(0xC689)[0]); L = int(n.n.peek(0xCBCC)[0]); s = int(n.n.peek(0xC68B)[0]); act = int(n.n.peek(0xCAAA)[0]) == o[1] and int(n.n.peek(0xCBCF)[0]) >= 0 and int(n.n.peek(0xC687)[0]) > 0
            if act and m in (1, 4, 5): seen = 1
            if seen and s in (1, 2): got = (s == 1, L); break
        if got is None: skip += 1; continue
        hit = any(v and v[0] == got[0] and v[1] == got[1] for v in w); ok += hit; blow += got[1] != q; ng += not hit
        if not hit: print("違う %02X" % o[1], (a, x, y), e, dict(p=p, sp=sp, ar=ar, wp=wp, life=life), "見込み", w, "本物", got)
    print("一致", ok, "違い", ng, "戦いにならず", skip, "／なぐりあった物", blow)
