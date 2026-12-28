#!/bin/bash
# 全曲を最後まで（一番むずかしい譜面を指で，ふつうの譜面を4ボタンで，やさしい譜面を自動演奏で）
cd "$(dirname "$0")/.."; for s in 0 1 2 3 4 5 6 7 8 9 10 11; do python3 test/full.py $s 2 touch; python3 test/full.py $s 1 btn4; python3 test/full.py $s 0 auto $((s % 3)); done
