"""全体マップの確かめ：build.py が ROM から組んだ地図と，ゲームに実際に描かせた画面を画素ごとに比べる（主人公のまわりと窓を除く）
  python3 games/keru/verify_map.py [か所の数]"""
import random
from keru_sim import *
from PIL import Image

N = int(sys.argv[1]) if len(sys.argv) > 1 else 20
pic = np.array(Image.open(os.path.join(G["theme_dist"], "assets", "map.png")).convert("RGB"))
s = Play(); s.quest(); s.enter(42, 42); st = s.n.save_state(); random.seed(1); bad = skip = 0
for t in range(N):
    s.n.load_state(st); s.run(6); x, y = random.randint(8, 119), random.randint(8, 119); s.poke(0x202, x, y)
    for _ in range(10):
        s.press("a", 4, 70)
        if s.r(0x21) == 2 and s.r(0x24) == 9: break
    s.run(40); s.press("b", 4, 60)
    if s.text(): print("相手が出たので とばす"); skip += 1; continue
    f = s.n.frame; x, y = s.r(0x202), s.r(0x203); m = pic[y * 16 - 112:y * 16 + 128, x * 16 - 120:x * 16 + 136].astype(int)
    d = (np.abs(f.astype(int) - m).max(-1) > 8); d[:8] = d[232:] = False; d[100:132, 112:144] = False; n = int(d.sum()); bad += n > 0; print((x, y), "ちがう画素", n)
    if n: Image.fromarray(f).save(os.path.join(CACHE, "map_ng.png"))
print("一致", N - skip - bad, "/", N - skip)
