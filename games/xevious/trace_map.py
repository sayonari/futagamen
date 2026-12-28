"""調査用：ROM の「エリアごとの出現表」を読む処理（$CA03〜）を py65 でそのまま動かし，どの行でどの種類が何バイト使って処理されるかを書き出す．
  .cache/venv/bin/python games/xevious/trace_map.py   → .cache/xevious/map_trace.json（ROM 由来．git に入れない）"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from py65.devices.mpu6502 import MPU
g = gamelib.game("xevious"); prg = gamelib.prg(gamelib.rom_bytes(g))
def w(a): return prg[a - 0x8000] | prg[a - 0x7FFF] << 8
out = {}
for area in range(16):
    m = MPU(); m.memory[0x8000:0x10000] = list(prg)
    ptr = w(0xA8B3 + area * 2); base = prg[ptr - 0x8000]; ptr += 1
    m.memory[0x2A] = ptr & 255; m.memory[0x2B] = ptr >> 8; m.memory[0x90] = area
    ev = []
    for row in range(0xFF, 0, -1):
        m.memory[0x99] = row
        for i in range(0x300, 0x600): m.memory[i] = 0          # 置き場所を毎回空ける（数え漏れを防ぐ）
        m.sp = 0xFD; m.memory[0x1FE] = 0xFF; m.memory[0x1FF] = 0x0F        # 戻り先 $1000（番兵）
        m.pc = 0xCA03; n = 0
        while m.pc != 0x1000 and n < 200000:
            if m.pc == 0xCA3E:
                p = (m.memory[0x2A] | m.memory[0x2B] << 8) + m.y - 2
                ev.append([row, m.x, p, m.memory[p + 2], m.memory[p + 3]])
            m.step(); n += 1
        if n >= 200000: print("area", area + 1, "row %02X 止まらない" % row); break
    out[area] = {"base": base, "ptr": ptr, "ev": ev}
    print("area %2d: %d 件" % (area + 1, len(ev)), " ".join("%02X:%02X@%02X" % (e[0], e[1], e[3]) for e in ev if e[1] in (0x26, 0x28) and e[0] & 1))
json.dump(out, open(os.path.join(g["cache"], "map_trace.json"), "w"))
