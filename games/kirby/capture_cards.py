"""能力カードの絵（画面下のステータス欄に出るもの）を 26 枚撮る → .cache/kirby/cards.png（32×40 を横に 26 枚．0〜24＝能力，25＝ノーマル）
$05E3 を書き換えるとステータス欄のカードだけが描き直される（能力そのものは変わらない）ことを使う．先に kb の s11.st が要る（capture_states.py）．"""
from kb import *
X0, Y0, W, H = 152, 184, 32, 40
nes = nes_at("s11"); nes.run(30); S = nes.save_state(); out = np.zeros((H, W * 26, 3), np.uint8)
for i, v in enumerate(list(range(25)) + [0xFF]):
    nes.load_state(S); nes.run(1); nes.poke(0x5E3, v); nes.run(40)
    out[:, i * W:(i + 1) * W] = nes.frame[Y0:Y0 + H, X0:X0 + W]
Image.fromarray(out).save(os.path.join(CACHE, "cards.png"))
Image.fromarray(out).resize((W * 26 * 2, H * 2), Image.NEAREST).save(os.path.join(SH, "cards_big.png"))
print("cards.png", out.shape)
