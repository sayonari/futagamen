"""下画面で使う顔の絵を切り出す → .cache/waiwai2/faces.png（32×32 を横に 6 つ：リックル，ゴエモン，ウパ，ビル，フウマ，シモン）．先に capture_states.py"""
from w2 import *

nes = nes_at("teamsel"); nes.press("a", 5, 170); f = nes.frame; rick = f[136:168, 112:144].copy()      # START を押すと出るリックルの顔
load(nes, "csel"); f = nes.frame
cut = lambda x, y: f[y:y + 32, x:x + 32]
faces = np.concatenate([rick, cut(64, 40), cut(128, 40), cut(128, 88), cut(192, 88), cut(192, 40)], 1)
Image.fromarray(faces).save(os.path.join(CACHE, "faces.png"))
Image.fromarray(np.kron(faces, np.ones((2, 2, 1), np.uint8))).save(os.path.join(SH, "faces_big.png")); print("ok", faces.shape)
