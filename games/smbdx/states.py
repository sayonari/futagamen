"""確認用の途中保存を .cache/smbdx/ に作る：menu（ファイル選択） t1（1-1） big（スーパーマリオ） lv<n>（オリジナルのコース n の始め）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("smbdx"); n.go("w:300 w:200 start:5:90 start:5:90 a:5:90", False); n.save("menu"); n.go("3*a:5:90 w:100", False); n.save("t1"); n.wr((0xC1C6, 1)); n.go("w:30", False); n.save("big")
for lv in [int(a) for a in sys.argv[1:]]: n.load("menu"); n.go("a:5:150", False); n.wr((0xC163, lv), (0xC162, lv)); n.go("a:5:250", False); n.save("lv%d" % lv)
