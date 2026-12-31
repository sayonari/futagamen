"""確認用の途中保存を .cache/redarremer/ に作る：t0（題名） a（はじめの部屋で話の途中） b（話の続き） c（さいしょの面）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("redarremer"); n.go("w:300 start:5:60 start:5:60", False); n.save("t0"); n = N("redarremer")
n.go("w:200 w:200 w:200 start:5:60 start:5:60 start:5:120 a:5:120 a:5:120 a:5:120 a:5:120 start:5:120 right:60:10 a:10:20 b:10:20 right:60:10 right:60:10", False); n.save("a")
n.go("8*a:5:60 down:60:10 left:40:10 down:60:60 a:5:60 right:60:20 down:90:30 left:90:30 up:60:30", False); n.save("b")
n.go("a:5:60 a:5:60 a:5:60 b:5:60 down:40:10 down:60:60 down:90:90 a:5:60 down:90:60 w:260", False); n.save("c")
