"""下画面からの注文（$07D0〜）が効くか：python3 test/box.py 出力.png"""
from zd import *
from PIL import Image
g = Game(1); im = []; ok = []
def go(n, keys=[]): [g.step(keys) for _ in range(n)]
def chk(name, c): ok.append(bool(c)); print("○" if c else "×", name)
go(60); g.wr("cm_beat", 180); g.wr("cm_diff", 3); go(3); chk("題名で難しさ＝HARD", g.rd("diff") == 2)
g.wr("cm_diff", 1); go(2); chk("EASY", g.rd("diff") == 0); g.wr("cm_beat", 180); g.wr("cm_start", 3); go(60); chk("3 面から出撃", g.rd("gstate") == 2 and g.rd("stage") == 2 and g.rd("dbg_stage") == 0)
g.wr("cm_beat", 180); g.wr("cm_auto", 1); s = g.rd("sb_shots"); go(30); chk("自動で撃つ", g.rd("sb_shots") > s)
g.wr("cm_tx", 180); g.wr("cm_ty", 80); g.wr("cm_put", g.rd("cm_put") + 1); go(2); chk("残像を出す", g.rd("m_on") == 1); x0 = g.rd("mx"); go(5); chk("動く途中", x0 < g.rd("mx") < 180); im.append(g.n.frame.copy()); go(60); chk("指した所に着く", (g.rd("mx"), g.rd("my")) == (180, 80)); im.append(g.n.frame.copy())
g.wr("cm_beat", 180); g.wr("cm_blast", g.rd("cm_blast") + 1); go(8); chk("起爆", g.rd("m_on") == 0 and g.rd("m_cd") > 0 and g.rd("sb_blasts") == 1); im.append(g.n.frame.copy())
g.wr("cm_pause", g.rd("cm_pause") + 1); go(6); chk("ひとやすみ", g.rd("sb_paused") == 1); g.wr("cm_pause", g.rd("cm_pause") + 1); go(6); chk("つづける", g.rd("sb_paused") == 0)
go(90); g.wr("cm_beat", 0); s = g.rd("mx"); g.step(["b"]); go(20); chk("B で置いた残像は動かない", g.rd("m_on") == 1 and g.rd("mx") == g.rd("px") and g.rd("cm_tx") == 0)
go(300); s = g.rd("sb_shots"); go(30); chk("心拍が切れたら自動で撃たない", g.rd("sb_shots") == s)
W = Image.new("RGB", (512 * 3, 480)); [W.paste(Image.fromarray(a).resize((512, 480), 0), (i * 512, 0)) for i, a in enumerate(im)]; W.save(sys.argv[1]); print("すべて通過" if all(ok) else "失敗あり"); sys.exit(not all(ok))
