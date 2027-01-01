"""ロックマンX の確認用の状態を作る： python3 games/rockmanx/states.py
  .cache/rockmanx/ に title（題名）・st0（はじめのハイウェイ．はじめからの操作）・st1〜st12（各ステージの頭）・r4（武器が全部ある工場）・pause（中断メニュー）・sel（ステージ選択）・dead（たおれた直後）を置く
  st1〜st12・r4・sel は**作った状態**：始める瞬間に $7E1F7A（ステージの番号）を書きかえ，持ち物を書いた物．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "rockmanx"); os.makedirs(C, exist_ok=True); n = Nes(game="rockmanx")
def go(s):
    for op in s.split():
        k, _, v = op.partition(":")
        if k != "w": n.hold(*k.split("+"))
        n.run(int(v)); n.pad = 0
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(name): n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
def w(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x)
go("w:900 start:5 w:200"); save("title"); go("start:5 w:100"); save("menu")
for k in range(13):
    load("menu"); n.hold("start")
    for i in range(700 if k in (0, 9, 10, 11, 12) else 1400):
        n.run(1)
        if i == 5: n.pad = 0
        if i < 200: w(0x7E1F7A, k)
        if i == 200 and k: w(0x7E1F9B, 4)
    save("st%d" % k); print("ステージ", k, "場面", n.peek(0x7E00D1, 3).tobytes().hex(), "体力", n.peek(0x7E0BCF)[0] & 127)
load("st4"); w(0x7E1F9A, 32); w(0x7E0BCF, 28); w(0x7E1F83, 0x8E, 0x87, 0x80, 0x8E); w(0x7E1F99, 0xFF); w(0x7E1F9C, 0x5A); w(0x7E1F80, 5)
for i in range(8): w(0x7E1F87 + i * 2, 0, 0xDC)
go("w:20 start:5 w:80 start:5 w:80"); save("r4"); go("start:5 w:80"); save("pause")
load("st4"); w(0x7E1F87, 0, 0xDC, 0, 0, 0, 0, 0, 0xDC); w(0x7E1F96, 0xDC); go("w:5 start:5 w:80"); w(0x7E1ED2, 9); go("w:5 start:5 w:600 start:5 w:500"); save("sel"); print("ステージ選択", n.peek(0x7E00D1, 3).tobytes().hex())
load("st0")
for i in range(40):
    w(0x7E0BCF, 1); go("right+b:30 right:20")
    if not n.peek(0x7E0BCF)[0] & 127: break
go("w:20"); save("dead"); print("たおれた", n.peek(0x7E0BCF)[0], n.peek(0x7E00D1, 3).tobytes().hex())
