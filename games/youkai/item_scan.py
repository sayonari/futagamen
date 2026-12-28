"""確認用：$03DF〜$03FF 全部に 0 でない値を書くと持ち物の欄に絵が全部出る．そこから 1 バイトずつ 0 に戻して，どの絵が消えるかを見る
→ .cache/youkai/item_scan.png（番地ごとの持ち物の欄）   python3 games/youkai/item_scan.py"""
import sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/youkai")
from probe import *
from PIL import ImageDraw
nes = Nes(game="youkai"); load(nes, "p5"); st = nes.save_state(); out = []
def t(name, skip, val=1):
    nes.load_state(st)
    for a in range(0x3DF, 0x400):
        nes.poke(a, 0 if a == skip else val)
    for i in range(200): nes.poke(0x3C3, 16); nes.run(1)
    out.append((name, nes.frame[52:96, :128].copy()))
t("all=1", None)
for a in range(0x3DF, 0x400): t("%04X=0" % a, a)
cols = 6; rows = (len(out) + cols - 1) // cols
sh = Image.new("RGB", (cols * 256, rows * 100)); d = ImageDraw.Draw(sh)
for i, (n, h) in enumerate(out):
    sh.paste(Image.fromarray(h).resize((256, 88), Image.NEAREST), ((i % cols) * 256, (i // cols) * 100 + 12)); d.text(((i % cols) * 256 + 2, (i // cols) * 100), n, fill=(255, 255, 0))
sh.save(C + "/item_scan.png")
