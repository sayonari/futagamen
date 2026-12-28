"""PRG の一部を逆アセンブルして表示する（py65 が要るので .cache/venv/bin/python で動かす）．
使い方: .cache/venv/bin/python tools/dis.py <ゲームid> <PRG内の位置(16進)> <CPU番地(16進)> <行数> [読み込む長さ(16進,既定2000)]
  例（マッパー0・PRG 32KB）: dis.py smb 0 8000 40 8000   … PRG 全体を $8000 に置いて先頭から
  例（8KB バンク切替の 3 番バンクを $A000 に）: dis.py keru 6000 A000 40
PRG 内の位置＝バンク番号×バンクの大きさ．固定バンクを同時に見たいときは python から dis() を使う．"""
import os, sys
from py65.devices.mpu6502 import MPU
from py65.disassembler import Disassembler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib


def dis(prg, off, addr, n, size=0x2000, extra=()):
    """extra: [(PRG内の位置, CPU番地, 長さ)] を追加で配置（固定バンクなど）"""
    mpu = MPU()
    for o, a, s in list(extra) + [(off, addr & ~(size - 1) if size & (size - 1) == 0 else addr, size)]:
        chunk = prg[o:o + s]; mpu.memory[a:a + len(chunk)] = list(chunk)
    d = Disassembler(mpu); pc = addr; out = []
    for _ in range(n):
        length, text = d.instruction_at(pc)
        raw = " ".join("%02X" % mpu.memory[pc + i] for i in range(length))
        out.append("%04X  %-9s %s" % (pc, raw, text)); pc += length
    return "\n".join(out)


if __name__ == "__main__":
    a = sys.argv[1:]
    g = gamelib.game(a[0]); prg = gamelib.prg(gamelib.rom_bytes(g))
    size = int(a[4], 16) if len(a) > 4 else 0x2000
    off = int(a[1], 16); addr = int(a[2], 16)
    # 指定位置を含むバンクを，CPU 番地が合うように置く
    base_off = off & ~(size - 1); base_addr = (addr - (off - base_off))
    mpu_extra = []
    print(dis(prg, base_off, addr, int(a[3]), size) if base_addr == (addr & ~(size - 1)) else dis(prg, off, addr, int(a[3]), size))
