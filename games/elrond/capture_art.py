"""絵の写し：絵が圧縮されていて ROM から直に取り出せないゲームのために，電源投入から決まった操作で進め，絵のメモリ（PPU $0000〜$1FFF）を .cache/<id>/chr番号.bin に写す．
build.py がこれを使って下画面の絵を組み立てる．  python3 games/<id>/capture_art.py
操作列：w:コマ数＝待つ，start:5＝押す，!番地=値:コマ数＝その間だけ書き込む，dump:番号＝写す"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); GID = os.path.basename(HERE)
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes

STEPS = """w:600 dump:0 start:5 w:60 start:5 w:170 dump:1 w:30 start:5 w:400 !063F=1:1 !0640=1:1 !0641=1:1 !0642=1:1 !0643=1:1 !0644=1:1 !0645=1:1 !0646=1:1 !0078=0:2 w:320 start:5 w:300 dump:2"""


def main():
    out = os.path.join(ROOT, ".cache", GID); os.makedirs(out, exist_ok=True); n = Nes(game=GID); seen = []
    for step in STEPS.split():
        b, k = step.split(":"); n.pad = 0
        if b == "dump":
            d = n.vpeek(0, 0x2000).tobytes(); assert d not in seen and any(d), "場面が進んでいません（写し %s）" % k
            seen.append(d); open(os.path.join(out, "chr%s.bin" % k), "wb").write(d); continue
        if b[0] == "!":
            a, v = b[1:].split("=")
            for _ in range(int(k)): n.wpoke(int(a, 16), int(v, 16)); n.run(1)
            continue
        if b != "w": n.hold(*b.split("+"))
        n.run(int(k))
    print("写し %d 枚，%d コマ" % (len(seen), n.frames))


if __name__ == "__main__": main()
