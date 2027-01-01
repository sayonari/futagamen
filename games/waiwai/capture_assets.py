"""下画面で使う絵をゲーム画面から切り出す → .cache/waiwai/（先に capture_states.py）
  faces.png   仲間 8 人の顔（16×16 を横に 8 つ．状態画面から）   icons.png  鍵・弾・ビッグバイパー・ツインビー（16×16×4）
  gear.png    武器 8 つと持ち物 4 つ（16×16×12）
  stages.png  ステージ選択の絵 6 枚（64×64 を横に 6 つ）"""
from ww import *

nes = nes_at("st1"); nes.poke(0x7D8, 0xFF)
for i in range(8): nes.poke(0x7D0 + i, 14)
nes.poke(0x7DB, 1); nes.poke(0x7DC, 1); nes.run(5); nes.press("start", 5, 60); f = nes.frame
faces = np.concatenate([f[24 + 32 * (i // 2):40 + 32 * (i // 2), 8 + 128 * (i % 2):24 + 128 * (i % 2)] for i in range(8)], 1)
Image.fromarray(faces).save(os.path.join(CACHE, "faces.png"))
icons = np.concatenate([f[152:168, 144:160], f[184:200, 144:160], f[184:200, 32:48], f[216:232, 32:48]], 1)
Image.fromarray(icons).save(os.path.join(CACHE, "icons.png"))
load(nes, "st1"); nes.poke(0x7D8, 0xFF); nes.poke(0x7B1, 15); nes.poke(0x7B2, 0xFF); nes.run(5); nes.press("start", 5, 60); g = nes.frame.copy()          # 武器 8 つと，持ち物 4 つ（$07B1 の ビット 1・2・4・8）
Image.fromarray(np.concatenate([g[24 + 32 * (i // 2):40 + 32 * (i // 2), 32 + 128 * (i % 2):48 + 128 * (i % 2)] for i in range(8)] + [g[152:168, x:x + 16] for x in (32, 56, 80, 104)], 1)).save(os.path.join(CACHE, "gear.png"))
load(nes, "sel"); nes.press("down", 5, 30); nes.press("right", 5, 30); nes.press("right", 5, 30); nes.press("right", 5, 30); f = nes.frame   # カーソルを絵の外…には出せないので，あとで枠を塗る
st = []
for k in range(6):
    st.append(f[18 + 80 * (k // 3):82 + 80 * (k // 3), 12 + 80 * (k % 3):76 + 80 * (k % 3)])
Image.fromarray(np.concatenate(st, 1)).save(os.path.join(CACHE, "stages.png"))
Image.fromarray(np.concatenate([np.kron(faces, np.ones((3, 3, 1), np.uint8)), np.zeros((48, 384 - 384, 3), np.uint8)], 1)).save(os.path.join(SH, "faces_big.png"))
Image.fromarray(np.concatenate(st, 1)).save(os.path.join(SH, "stages_big.png")); Image.fromarray(np.kron(icons, np.ones((3, 3, 1), np.uint8))).save(os.path.join(SH, "icons_big.png"))
print("ok")
