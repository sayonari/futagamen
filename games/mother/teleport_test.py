"""町の名前と場所の確認：PSI「テレポーテーション」の行き先8つを実際に選んで飛び，着いた所の区画を読む（電池側に PSI と行ったことのある印を入れる）．
  python3 games/mother/teleport_test.py   → .cache/mother/shots/teleport.png と，行き先ごとの区画"""
import os, pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/mother"; NAMES = ["マイホーム", "マザーズデイ", "サンクスギビング", "レインディア", "ハロウィーン", "スノーマン", "イースター", "バレンタイン"]
nes = Nes(game="mother"); fr = []
sys.path.insert(0, "games/mother"); import warp
def start():
    """広い砂漠のまん中から始める（助走して飛ぶ技なので，ぶつかる物の無い所が要る）"""
    f = os.path.join(C, "desert.st")
    if not os.path.exists(f): warp.start_at(nes, 130, 70); pickle.dump(nes.save_state(), open(f, "wb"))
    nes.load_state(pickle.load(open(f, "rb"))); nes.run(1)
only = [int(a) for a in sys.argv[1:]] or range(8)
for n in only:
    name = NAMES[n]; start()
    for i in range(8): nes.wpoke(0x7470 + i, 0xFF)
    for i in range(0x7600, 0x7640): nes.wpoke(i, 0xFF)
    for a, v in ((0x761F, 0), (0x7454, 99), (0x7456, 99), (0x7445, 99)): nes.wpoke(a, v)
    nes.press("a", 10, 50)
    for b in ["down", "down", "a", "down", "right", "a"] + ["down"] * (n // 2) + ["right"] * (n % 2): nes.press(b, 10, 60)
    fr.append(nes.frame.copy()); nes.press("a", 10, 20)
    r = nes.ram; x0, y0 = int(r[0x19]), int(r[0x1B]); ok = False
    for t in range(1600):                       # 輪を描いて走る
        nes.hold(("right", "down", "left", "up")[t // 24 % 4]); nes.run(1); r = nes.ram
        if abs(int(r[0x19]) - x0) > 15 or abs(int(r[0x1B]) - y0) > 15: ok = True; break
    nes.pad = 0; nes.run(400)
    r = nes.ram; X, Y = (int(r[0x18]) | int(r[0x19]) << 8) / 4 + 136, (int(r[0x1A]) | int(r[0x1B]) << 8) / 4 + 112
    print("%s 飛べた=%s 区画 X%d Y%d 区域 %d" % (name, ok, X // 64, Y // 64, r[0x14])); fr.append(nes.frame.copy())
Image.fromarray(np.vstack([np.hstack(fr[i:i + 4]) for i in range(0, len(fr), 4)])).save(os.path.join(C, "shots", "teleport.png"))
