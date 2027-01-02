#!/bin/bash
# 全曲 × 3つの難しさを最後まで：ボタン（流れる速さを変えながら）とおてほん．下画面の触る入力は「むずかしい」だけ．1つずつ順に流す
set -e; cd "$(dirname "$0")/.."; N=$(python3 -c "import json;print(len(json.load(open('build/songs.json'))['songs']))")
for ((s = ${1:-0}; s < N; s++)); do for d in 0 1 2; do python3 test/full.py $s $d pad $(((s + d) % 3)); python3 test/full.py $s $d auto $(((s + d + 1) % 3)); done; python3 test/full.py $s 2 touch; done
