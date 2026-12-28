"""指の役：いまの様子を見て，下画面のどこにさわるかを決める（残像を弾の来る所・弱点のそばへ飛ばし，たまったら起爆）"""
from zd import *
K = .70
SX = lambda x: round(11 + max(24, min(236, x)) * K, 1)
SY = lambda y: round(57 + (max(40, min(224, y)) - 24) * K, 1)
def pick(g, wait=-9):
    on, ch, cd = g.rd("m_on"), g.rd("m_charge"), g.rd("m_cd"); boss = g.rd("boss_on") == 1; px = g.rd("px"); mx, my = g.rd("mx"), g.rd("my"); wx, wy = g.rd("bo_wx"), g.rd("bo_wy")
    b = [(g.rd("b_x", i), g.rd("b_y", i)) for i in range(NB) if g.rd("b_t", i)]
    if not on and not cd:
        if boss and g.rd("bo_ph") == 1: return "put", [SX(wx - 34), SY(wy)]
        if len(b) >= 2: return "put", [SX(max(px + 40, sum(q[0] for q in b) / len(b))), SY(sum(q[1] for q in b) / len(b))]
    elif on and (ch >= 7 or g.rd("m_t") < 25 or boss and ch >= 4 and g.rd("bo_vul") and abs(mx - wx) < 24 + 6 * ch): return "blast", [260, 180]
    elif on and b and wait < -4: q = min(b, key=lambda q: abs(q[0] - mx) + abs(q[1] - my)); return "move", [SX(q[0]), SY(q[1])]
