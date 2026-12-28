"""コマンド処理の本体（$D34E〜）を，後ろにデータが付く呼び出し（$D86A＝スクリプト実行，$D850＝メニュー表示，$DA1B＝加算）を考慮して逆アセンブルする（解析用）"""
import sys
from script import *
from py65.devices.mpu6502 import MPU
from py65.disassembler import Disassembler
m = MPU(); m.memory[0x8000:0x10000] = list(PRG); d = Disassembler(m)
def flow(a, end, brief=True):
    while a < end:
        l, t = d.instruction_at(a)
        if t == "JSR $d86a":
            s = w(a + 3); print("%04X  RUN %04X: %s" % (a, s, " ; ".join(x[5:][:60 if brief else 999] for x in script(s, 8)))); a += 5
        elif t == "JSR $d850":
            s = w(a + 3); print("%04X  MENU %04X: %s" % (a, s, ", ".join("%s[%s]>%04X" % e for e in menu(s)))); a += 5
        elif t == "JSR $da1b":
            print("%04X  ADD $%02X += %d" % (a, b(a + 3), b(a + 4))); a += 5
        else:
            print("%04X  %s" % (a, t)); a += l
if __name__ == "__main__":
    flow(int(sys.argv[1], 16), int(sys.argv[2], 16), len(sys.argv) < 4)
