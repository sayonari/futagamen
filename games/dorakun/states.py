"""確認用の途中保存を .cache/dorakun/ に作る：t0（題名） a（ステージ 1） s<面><場所>（引数に 12 31 80 のように書く．面を読みこむ場面へ書きかえて飛ぶ．確認用） pw（ゲームオーバーから こんだて の画面）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("dorakun"); n.go("w:600", False); n.save("t0"); n.go("start:5:60 start:5:60 start:5:120 a:5:120 a:5:120 a:5:120 a:5:120 start:5:120 right:60:10 right:60:10", False); n.save("a")
for q in sys.argv[1:]:
    n.load("a"); n.wr((0xC8C1, int(q[0])), (0xC8C2, int(q[1])), (0xC9C0, 4), (0xC9C1, 0)); n.go("w:150", False); n.save("s" + q)
    n.wr((0xC8C3, 0), (0xC8C4, 1), (0xC9C0, 7), (0xC9C1, 0)); n.go("w:400 down:8:20 a:8:150", False); n.save("pw_s" + q)
