"""解析用：操作列を実行し，各段の画面（縮小）と位置を並べる．  python3 games/faxanadu/drive.py 出力.png "操作列" [--load 名前] [--save 名前] [--god]（--god＝HP を書き続けてやられないようにする）
操作列は tools/explore.py と同じ（left:40 w:30 a:10 …．末尾 ! は撮らない．F:n は戦闘で A 連打 n 回ぶん）．各コマの下に 区域・画面番号・位置・HP・ゴールド を出す．"""
import os, pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
from PIL import Image, ImageDraw
C = ".cache/faxanadu"
def main():
    out, script, args = sys.argv[1], sys.argv[2], sys.argv[3:]
    nes = Nes(game="faxanadu")
    if "--load" in args: nes.load_state(pickle.load(open(os.path.join(C, args[args.index("--load") + 1] + ".st"), "rb"))); nes.run(1)
    for a in args:                      # 番地=値 を書く（例 3C1=7）
        if "=" in a: nes.poke(int(a.split("=")[0], 16), int(a.split("=")[1], 0))
    frames = []
    steps = []
    for step in script.split():          # F:n ＝ 戦闘で「たたかう」を n 回（A 連打）
        if step.startswith("F:"): steps += ["a:10!", "w:40!", "a:10!", "w:200!", "a:10!", "w:120"] * int(step[2:])
        else: steps.append(step)
    for step in steps:
        quiet = step.endswith("!"); name, n = step.rstrip("!").split(":"); n = int(n)
        def run(k):
            for _ in range(k):
                if "--god" in args: nes.poke(0x431, 80)
                nes.run(1)
        if name == "w": run(n)
        else: nes.hold(*name.split("+")); run(n); nes.pad = 0; run(2)
        if not quiet:
            r = nes.ram; im = Image.fromarray(nes.frame); d = ImageDraw.Draw(im)
            d.rectangle([0, 228, 255, 239], fill=(0, 0, 0))
            d.text((2, 228), "%s ar%02X sc%02X x%02X y%02X hp%d g%02X%02X%02X" % (step, r[0x24], r[0x63], r[0x9E], r[0xA1], r[0x431], r[0x394], r[0x393], r[0x392]), fill=(255, 255, 0))
            frames.append(np.array(im))
    if "--save" in args: pickle.dump(nes.save_state(), open(os.path.join(C, args[args.index("--save") + 1] + ".st"), "wb"))
    cols = 6; rows = (len(frames) + cols - 1) // cols
    sheet = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames): sheet[(i // cols) * 240:(i // cols) * 240 + 240, (i % cols) * 256:(i % cols) * 256 + 256] = f
    Image.fromarray(sheet).save(os.path.join(C, out)); np.save(os.path.join(C, out + ".ram.npy"), nes.ram)
main()
