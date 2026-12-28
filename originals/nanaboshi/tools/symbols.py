#!/usr/bin/env python3
"""src/main.asm の .rsset/.rs 宣言から RAM 変数のアドレス表 build/symbols.json を作る（テスト用）"""
import re, json, os
R = os.path.join(os.path.dirname(__file__), '..')
sym, cur = {}, 0
for line in open(os.path.join(R, 'src', 'main.asm'), encoding='utf-8'):
    line = line.split(';')[0]
    m = re.match(r'\s*\.rsset\s+\$([0-9A-Fa-f]+)', line)
    if m:
        cur = int(m.group(1), 16); continue
    m = re.match(r'(\w+)\s+\.rs\s+(\d+)', line)
    if m:
        sym[m.group(1)] = cur; cur += int(m.group(2))
json.dump(sym, open(os.path.join(R, 'build', 'symbols.json'), 'w'), indent=0)
