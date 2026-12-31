"""操作列を実行して画面を並べた一覧画像を作る（解析用）．
使い方: python3 tools/explore.py <ゲームid> out.png "start:5 w:60 a:5 w:120 ..."  [--load st] [--save st]
  画像・状態は .cache/<ゲームid>/ に置く（keru だけは .cache/ 直下）
  ボタン名:押すフレーム数 / w:待ちフレーム数 / 各ステップ後に1枚撮る / 末尾 ! を付けたステップは撮らない
"""
import os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nesrun import Nes, ROOT

def montage(frames, cols=6):
    rows = (len(frames) + cols - 1) // cols
    H, W = max(f.shape[0] for f in frames), max(f.shape[1] for f in frames)      # ファミコン 240×256，スーパーファミコン 224×256（場面により横 512），ゲームボーイ 144×160
    sheet = np.zeros((rows * H, cols * W, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols)
        sheet[r*H:r*H+f.shape[0], c*W:c*W+f.shape[1]] = f
    return Image.fromarray(sheet)

def main():
    gid, out, script = sys.argv[1], sys.argv[2], sys.argv[3]
    args = sys.argv[4:]
    C = os.path.join(ROOT, ".cache") if gid == "keru" else os.path.join(ROOT, ".cache", gid)
    os.makedirs(C, exist_ok=True)
    nes = Nes(game=gid)
    if "--load" in args:
        nes.load_state(pickle.load(open(os.path.join(C, args[args.index("--load")+1] + ".st"), "rb")))
        nes.run(1)
    else:
        nes.run(200)
    frames = []
    for step in script.split():
        quiet = step.endswith("!")
        step = step.rstrip("!")
        name, n = step.split(":")
        n = int(n)
        if name == "w":
            nes.run(n)
        else:
            nes.hold(*name.split("+")); nes.run(n); nes.pad = 0; nes.run(2)
        if not quiet:
            frames.append(nes.frame.copy())
    if "--save" in args:
        pickle.dump(nes.save_state(), open(os.path.join(C, args[args.index("--save")+1] + ".st"), "wb"))
    montage(frames).save(os.path.join(C, out))
    np.save(os.path.join(C, out + ".ram.npy"), nes.ram)
    print(len(frames), "frames", "f=", nes.frames)

main()
