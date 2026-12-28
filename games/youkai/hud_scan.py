"""確認用：$03C0〜$03FF の 1 バイトずつに値を書き，HUD（画面の上 96 画素）がどう変わるかを見る．
変わった番地だけを並べて撮る → .cache/youkai/hud_scan.png   python3 games/youkai/hud_scan.py 状態名 値(16進) [開始 終了] [--die]"""
import sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/youkai")
from probe import *
from PIL import ImageDraw
nes = Nes(game="youkai"); load(nes, sys.argv[1]); st = nes.save_state(); v = int(sys.argv[2], 16)
a0, a1 = (int(sys.argv[3], 16), int(sys.argv[4], 16)) if len(sys.argv) > 4 else (0x3C0, 0x400)
DIE = "--die" in sys.argv          # --die：体力を保たず，やられて HUD が描き直されるまで待つ（持ち物の欄はそのときだけ描き直される）
def hud(pokes):
    nes.load_state(st)
    for a, x in pokes: nes.poke(a, x)
    for _ in range(520 if DIE else 40):
        if not DIE:
            nes.poke(0x3C3, 16)
            for a, x in pokes: nes.poke(a, x)
        nes.run(1)
    return nes.frame[:96, :128].copy()
base = hud([]); out = [("base", base)]
for a in range(a0, a1):
    if a == 0x3C3: continue
    h = hud([(a, v)])
    if (h != base).any(): out.append(("%04X" % a, h))
print([n for n, _ in out])
cols = 6; rows = (len(out) + cols - 1) // cols
sh = Image.new("RGB", (cols * 256, rows * 204)); d = ImageDraw.Draw(sh)
for i, (n, h) in enumerate(out):
    sh.paste(Image.fromarray(h).resize((256, 192), Image.NEAREST), ((i % cols) * 256, (i // cols) * 204 + 12)); d.text(((i % cols) * 256 + 2, (i // cols) * 204), n + "=" + sys.argv[2], fill=(255, 255, 0))
sh.save(C + "/hud_scan.png")
